import './styles.css';
import type Phaser from 'phaser';
import { createGame, getScene } from './game';
import { trackFirebaseEvent } from './firebase';
import type { HudState, RunConfig, RunResult } from './types';

let game: Phaser.Game;
let lastResult: RunResult | null = null;
const seed = Number(`${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}${String(new Date().getDate()).padStart(2, '0')}`);

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const menuPanel = $('#menu-panel');
const hud = $('#hud');
const resultCard = $('#result-card');
const pauseCard = $('#pause-card');
const gameShell = $('.game-shell') as HTMLElement;
const fullscreenButton = $('#fullscreen-button');

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
}

function updateHud(state: HudState) {
  $('#hud-time').textContent = formatTime(state.time);
  $('#hud-alive').textContent = String(state.alive).padStart(2, '0');
  $('#hud-kills').textContent = String(state.kills).padStart(2, '0');
  $('#hud-hp').textContent = `${state.hp} / ${state.maxHp}`;
  $('#hud-armor').textContent = `VEST ${state.armor} · HELM ${state.helmet}`;
  $('#hud-weapon').textContent = state.weapon;
  $('#hud-ammo').textContent = state.ammo;
  $('#hud-zone').textContent = `${state.zoneLabel} · ${state.zoneRadius}M`;
  $('#hud-vehicle').textContent = state.inVehicle;
  $('#hud-inventory').textContent = state.inventory.join('  ');
  $('#hud-message').textContent = state.message;
  $('#hud-hp-bar').style.width = `${Math.max(0, state.hp / state.maxHp) * 100}%`;
  $('#hud-alive').classList.toggle('danger', state.alive <= 5);
}

function openRun() {
  const config: RunConfig = { modeId: 'battle-royale', characterId: 'ranger', seed: seed + Math.floor(Math.random() * 1000) };
  void trackFirebaseEvent('match_started', { mode: config.modeId, seed: config.seed });
  menuPanel.classList.add('hidden');
  resultCard.classList.add('hidden');
  hud.classList.remove('hidden');
  getScene(game).startRun(config);
}

function showResult(result: RunResult) {
  lastResult = result;
  void trackFirebaseEvent('match_completed', { placement: result.placement, kills: result.kills, won: result.won, score: result.score });
  hud.classList.add('hidden');
  pauseCard.classList.add('hidden');
  resultCard.classList.remove('hidden');
  $('#result-title').textContent = result.won ? 'LAST OPERATOR STANDING' : 'SIGNAL LOST // MATCH COMPLETE';
  $('#result-score').textContent = result.score.toLocaleString('en-US');
  $('#result-placement').textContent = `#${result.placement}`;
  $('#result-kills').textContent = String(result.kills);
  $('#result-time').textContent = formatTime(result.elapsedMs / 1000);
  $('#result-status').textContent = result.won ? 'VICTORY' : 'EXTRACTION FAILED';
}

function bindUi() {
  $('#start-button').addEventListener('click', openRun);
  $('#retry-button').addEventListener('click', openRun);
  $('#menu-button').addEventListener('click', () => { resultCard.classList.add('hidden'); menuPanel.classList.remove('hidden'); });
  $('#pause-button').addEventListener('click', () => getScene(game).togglePause());
  $('#resume-button').addEventListener('click', () => getScene(game).togglePause());
  fullscreenButton.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement === gameShell) await document.exitFullscreen();
      else await gameShell.requestFullscreen();
    } catch {
      fullscreenButton.textContent = 'FULLSCREEN UNSUPPORTED';
    }
  });
  document.addEventListener('fullscreenchange', () => {
    fullscreenButton.textContent = document.fullscreenElement === gameShell ? 'EXIT FULLSCREEN' : 'FULLSCREEN';
  });
  $('#sound-toggle').addEventListener('click', (event) => {
    const button = event.currentTarget as HTMLButtonElement;
    button.classList.toggle('muted');
    button.textContent = button.classList.contains('muted') ? 'SFX OFF' : 'SFX ON';
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !menuPanel.classList.contains('hidden') && document.activeElement?.tagName !== 'BUTTON') openRun();
  });
}

game = createGame($('#game-container'), { onHud: updateHud, onFinished: showResult, onPaused: (paused) => pauseCard.classList.toggle('hidden', !paused) });
$('#seed-label').textContent = `DAILY SEED // ${String(seed).slice(-4)}`;
bindUi();

void lastResult;
