import Phaser from 'phaser';
import { MAP_H, MAP_W, RARITY_COLORS, WEAPONS, createBattle, getHud, getPlacement, stepBattle } from './battle';
import type { HudState, InputReplayEvent, PlayerInput, RunConfig, RunResult } from './types';

const W = 1280;
const H = 720;
const COLORS = { bg: 0x071018, land: 0x24382e, landAlt: 0x2c4433, water: 0x1d6682, waterLine: 0x5ac9d9, road: 0x5c5a4f, roadLine: 0xd3bd75, white: 0xf2f4ff, cyan: 0x63e4df, pink: 0xff5f8f, red: 0xff6b6b, yellow: 0xffd166, black: 0x071018, crate: 0xb7834a };

export interface GameCallbacks {
  onHud: (hud: HudState) => void;
  onFinished: (result: RunResult) => void;
  onPaused: (paused: boolean) => void;
}

class BattleRoyaleScene extends Phaser.Scene {
  private callbacks: GameCallbacks;
  private state = createBattle(20260718);
  private running = false;
  private pausedByUser = false;
  private mapGraphics!: Phaser.GameObjects.Graphics;
  private entityGraphics!: Phaser.GameObjects.Graphics;
  private effectsGraphics!: Phaser.GameObjects.Graphics;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private pointer!: Phaser.Input.Pointer;
  private replay: InputReplayEvent[] = [];
  private lastFinish = false;
  private elapsedSinceStart = 0;

  constructor(callbacks: GameCallbacks) {
    super('BattleRoyaleScene');
    this.callbacks = callbacks;
  }

  create() {
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,E,R,F,H,B,G,P,SPACE,UP,DOWN,LEFT,RIGHT') as unknown as Record<string, Phaser.Input.Keyboard.Key>;
    this.pointer = this.input.activePointer;
    this.mapGraphics = this.add.graphics().setDepth(0);
    this.effectsGraphics = this.add.graphics().setDepth(4);
    this.entityGraphics = this.add.graphics().setDepth(6);
    this.input.keyboard?.on('keydown-ESC', () => this.togglePause());
    this.drawMap();
  }

  startRun(config: RunConfig) {
    this.state = createBattle(config.seed);
    this.running = true;
    this.pausedByUser = false;
    this.lastFinish = false;
    this.elapsedSinceStart = 0;
    this.replay = [];
    this.drawMap();
    this.cameras.main.setBounds(0, 0, MAP_W, MAP_H);
    this.cameras.main.centerOn(this.state.combatants[0].x, this.state.combatants[0].y);
    this.callbacks.onPaused(false);
    this.emitHud();
  }

  update(_: number, delta: number) {
    if (!this.running || this.pausedByUser) return;
    const dt = Math.min(delta / 1000, 0.04);
    this.elapsedSinceStart += dt;
    const input = this.readInput();
    stepBattle(this.state, input, dt);
    const player = this.state.combatants.find((combatant) => combatant.id === this.state.playerId);
    if (player) this.cameras.main.centerOn(player.x, player.y);
    this.renderEntities();
    this.emitHud();
    if (this.state.gameOver && !this.lastFinish) this.finishRun();
  }

  togglePause() {
    if (!this.running || this.state.gameOver) return;
    this.pausedByUser = !this.pausedByUser;
    this.callbacks.onPaused(this.pausedByUser);
  }

  private readInput(): PlayerInput {
    let moveX = 0;
    let moveY = 0;
    if (this.isDown('A', 'LEFT')) moveX -= 1;
    if (this.isDown('D', 'RIGHT')) moveX += 1;
    if (this.isDown('W', 'UP')) moveY -= 1;
    if (this.isDown('S', 'DOWN')) moveY += 1;
    const aim = { x: this.pointer.worldX, y: this.pointer.worldY };
    const reload = Phaser.Input.Keyboard.JustDown(this.keys.R);
    const interact = Phaser.Input.Keyboard.JustDown(this.keys.E) || Phaser.Input.Keyboard.JustDown(this.keys.F);
    const useHeal = Phaser.Input.Keyboard.JustDown(this.keys.H);
    const useBoost = Phaser.Input.Keyboard.JustDown(this.keys.B);
    const throwGrenade = Phaser.Input.Keyboard.JustDown(this.keys.G);
    if (reload) this.record('reload', true);
    if (interact) this.record('interact', true);
    if (useHeal) this.record('heal', true);
    if (useBoost) this.record('boost', true);
    if (throwGrenade) this.record('grenade', true);
    return { moveX, moveY, aim, firing: this.pointer.leftButtonDown(), reload, interact, useHeal, useBoost, throwGrenade, enterVehicle: interact };
  }

  private drawMap() {
    this.mapGraphics.clear();
    this.mapGraphics.fillStyle(COLORS.bg, 1).fillRect(0, 0, MAP_W, MAP_H);
    this.mapGraphics.fillStyle(COLORS.land, 1).fillRect(30, 30, MAP_W - 60, MAP_H - 60);
    for (let x = 50; x < MAP_W - 30; x += 92) {
      this.mapGraphics.lineStyle(1, COLORS.landAlt, 0.35);
      this.mapGraphics.lineBetween(x, 30, x, MAP_H - 30);
    }
    for (let y = 50; y < MAP_H - 30; y += 92) {
      this.mapGraphics.lineStyle(1, COLORS.landAlt, 0.35);
      this.mapGraphics.lineBetween(30, y, MAP_W - 30, y);
    }
    this.mapGraphics.fillStyle(COLORS.water, 1).fillRect(this.state.river.x, 0, this.state.river.width, MAP_H);
    this.mapGraphics.lineStyle(3, COLORS.waterLine, 0.32);
    for (let y = 0; y < MAP_H; y += 38) this.mapGraphics.lineBetween(this.state.river.x + 18, y, this.state.river.x + 70, y + 18);
    this.state.bridges.forEach((bridge) => {
      this.mapGraphics.fillStyle(COLORS.road, 1).fillRect(bridge.x, bridge.y, bridge.width, bridge.height);
      this.mapGraphics.lineStyle(2, COLORS.roadLine, 0.75).lineBetween(bridge.x, bridge.y + bridge.height / 2, bridge.x + bridge.width, bridge.y + bridge.height / 2);
    });
    this.mapGraphics.lineStyle(14, COLORS.road, 0.65);
    this.mapGraphics.lineBetween(70, 430, 780, 430); this.mapGraphics.lineBetween(1020, 430, 1730, 430);
    this.mapGraphics.lineBetween(280, 70, 280, 1030); this.mapGraphics.lineBetween(1500, 70, 1500, 1030);
    this.state.obstacles.forEach((obstacle) => {
      if (obstacle.type === 'building') {
        this.mapGraphics.fillStyle(0x1a2730, 1).fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
        this.mapGraphics.lineStyle(2, 0x6b8c83, 0.8).strokeRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
        this.mapGraphics.fillStyle(0xa6c8b4, 0.3);
        for (let x = obstacle.x + 18; x < obstacle.x + obstacle.width - 10; x += 30) this.mapGraphics.fillRect(x, obstacle.y + 16, 9, 5);
      } else {
        this.mapGraphics.fillStyle(obstacle.type === 'crate' ? COLORS.crate : 0x71806f, 1).fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
        this.mapGraphics.lineStyle(1, 0xd9d0a2, 0.55).strokeRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
      }
    });
    this.state.docks.forEach((dock) => {
      this.mapGraphics.fillStyle(0xb48c5e, 1).fillRect(dock.x - 32, dock.y - 8, 64, 16);
      this.mapGraphics.fillStyle(COLORS.white, 0.65).fillCircle(dock.x, dock.y, 4);
    });
  }

  private renderEntities() {
    this.entityGraphics.clear();
    this.effectsGraphics.clear();
    const player = this.state.combatants.find((combatant) => combatant.id === this.state.playerId);
    if (player) {
      this.effectsGraphics.lineStyle(4, COLORS.cyan, 0.68).strokeCircle(this.state.zone.center.x, this.state.zone.center.y, this.state.zone.radius);
      this.effectsGraphics.fillStyle(0x63e4df, 0.04).fillCircle(this.state.zone.center.x, this.state.zone.center.y, this.state.zone.radius);
    }
    this.state.supplyDrops.forEach((drop) => {
      if (!drop.opened) {
        this.entityGraphics.lineStyle(2, COLORS.yellow, 0.65).strokeCircle(drop.x, drop.y, 30 + Math.sin(this.state.elapsed * 4) * 4);
        this.entityGraphics.fillStyle(COLORS.crate, 1).fillRect(drop.x - 14, drop.y - 12, 28, 24);
        this.entityGraphics.lineStyle(2, COLORS.yellow, 1).lineBetween(drop.x - 14, drop.y, drop.x + 14, drop.y);
      }
    });
    this.state.loot.filter((item) => !item.collected).forEach((item) => {
      const color = RARITY_COLORS[item.rarity];
      this.entityGraphics.fillStyle(color, 1).fillRect(item.x - 6, item.y - 6, 12, 12);
      this.entityGraphics.lineStyle(1, COLORS.white, 0.9).strokeRect(item.x - 6, item.y - 6, 12, 12);
    });
    this.state.vehicles.filter((vehicle) => !vehicle.destroyed).forEach((vehicle) => {
      const color = vehicle.kind === 'boat' ? 0xd99f68 : 0x8f9ba4;
      this.entityGraphics.save();
      this.entityGraphics.translateCanvas(vehicle.x, vehicle.y);
      this.entityGraphics.rotateCanvas(vehicle.angle);
      this.entityGraphics.fillStyle(color, 1).fillRoundedRect(-24, -11, 48, 22, 5);
      this.entityGraphics.fillStyle(0x23313a, 1).fillRect(-7, -8, 16, 16);
      this.entityGraphics.restore();
      this.entityGraphics.lineStyle(2, vehicle.health < 35 ? COLORS.red : COLORS.white, 0.65).strokeRect(vehicle.x - 22, vehicle.y - 20, 44, 3);
      this.entityGraphics.fillStyle(vehicle.health < 35 ? COLORS.red : 0x65e9a4, 1).fillRect(vehicle.x - 22, vehicle.y - 20, 44 * (vehicle.health / 100), 3);
    });
    this.state.combatants.filter((combatant) => combatant.alive).forEach((combatant) => {
      const isPlayer = combatant.id === this.state.playerId;
      const color = isPlayer ? COLORS.cyan : combatant.difficulty === 'elite' ? COLORS.pink : combatant.difficulty === 'operator' ? COLORS.yellow : 0xc67b7b;
      this.entityGraphics.fillStyle(0x061018, 0.5).fillCircle(combatant.x, combatant.y + 5, 16);
      this.entityGraphics.fillStyle(color, 1).fillCircle(combatant.x, combatant.y, isPlayer ? 13 : 10);
      this.entityGraphics.lineStyle(2, COLORS.white, 0.9).lineBetween(combatant.x, combatant.y, combatant.x + Math.cos(combatant.angle) * 20, combatant.y + Math.sin(combatant.angle) * 20);
      this.entityGraphics.fillStyle(0x2a1018, 1).fillRect(combatant.x - 18, combatant.y - 23, 36, 4);
      this.entityGraphics.fillStyle(combatant.hp > 50 ? 0x65e9a4 : COLORS.red, 1).fillRect(combatant.x - 18, combatant.y - 23, 36 * combatant.hp / combatant.maxHp, 4);
      if (combatant.hitFlash > 0) this.entityGraphics.lineStyle(3, COLORS.white, combatant.hitFlash * 5).strokeCircle(combatant.x, combatant.y, 18);
    });
  }

  private getPlayerObject() {
    return this.add.zone(this.state.combatants[0].x, this.state.combatants[0].y, 1, 1);
  }

  private emitHud() {
    this.callbacks.onHud(getHud(this.state));
  }

  private finishRun() {
    if (this.lastFinish) return;
    this.lastFinish = true;
    this.running = false;
    const player = this.state.combatants.find((combatant) => combatant.id === this.state.playerId)!;
    const placement = getPlacement(this.state);
    this.callbacks.onFinished({ modeId: 'battle-royale', characterId: 'ranger', score: player.kills * 850 + Math.max(0, 22 - placement) * 120, bestCombo: 1, objective: player.kills, elapsedMs: Math.round(this.elapsedSinceStart * 1000), seed: this.state.seed, inputReplay: this.replay, placement, kills: player.kills, won: this.state.winnerId === player.id });
  }

  private isDown(...names: string[]) {
    return names.some((name) => this.keys[name]?.isDown);
  }

  private record(action: string, pressed: boolean) {
    this.replay.push({ t: Math.round(this.elapsedSinceStart * 1000), action, pressed });
  }
}

export function createGame(parent: HTMLElement, callbacks: GameCallbacks) {
  return new Phaser.Game({ type: Phaser.CANVAS, width: W, height: H, parent, backgroundColor: '#071018', pixelArt: false, antialias: true, render: { antialias: true }, scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH, width: W, height: H }, scene: new BattleRoyaleScene(callbacks) });
}

export function getScene(game: Phaser.Game) {
  return game.scene.getScene('BattleRoyaleScene') as BattleRoyaleScene;
}
