import type {
  AmmoType,
  BotDifficulty,
  BotState,
  Combatant,
  Inventory,
  LootItem,
  MatchState,
  PlayerInput,
  Rarity,
  SafeZonePhase,
  Vec2,
  VehicleKind,
  VehicleState,
  WeaponDefinition,
  WeaponId,
} from './types';

export const MAP_W = 1800;
export const MAP_H = 1100;
export const RARITY_COLORS: Record<Rarity, number> = {
  common: 0xb6c0d1,
  advanced: 0x68d8a5,
  rare: 0x60a7ff,
  legendary: 0xffc857,
};

export const WEAPONS: Record<WeaponId, WeaponDefinition> = {
  sidearm: { id: 'sidearm', name: 'M-9 SIDEARM', shortName: 'M-9', ammoType: 'light', damage: 18, fireInterval: 0.27, range: 360, magazine: 12, reloadTime: 1.15, spread: 0.035, color: 0xd9e4f5 },
  machinePistol: { id: 'machinePistol', name: 'VIPER MACHINE PISTOL', shortName: 'VIPER', ammoType: 'light', damage: 12, fireInterval: 0.1, range: 300, magazine: 20, reloadTime: 1.45, spread: 0.09, color: 0x9dd6d0 },
  smg: { id: 'smg', name: 'KITE-9 SMG', shortName: 'KITE-9', ammoType: 'light', damage: 15, fireInterval: 0.095, range: 340, magazine: 30, reloadTime: 1.6, spread: 0.075, color: 0x51e0d7 },
  assaultRifle: { id: 'assaultRifle', name: 'RAVEN ASSAULT RIFLE', shortName: 'RAVEN', ammoType: 'medium', damage: 26, fireInterval: 0.14, range: 520, magazine: 30, reloadTime: 1.8, spread: 0.045, color: 0xf0c15a },
  burstRifle: { id: 'burstRifle', name: 'B-3 BURST RIFLE', shortName: 'B-3', ammoType: 'medium', damage: 34, fireInterval: 0.34, range: 560, magazine: 24, reloadTime: 1.85, spread: 0.04, color: 0x8bb4ff },
  dmr: { id: 'dmr', name: 'ORBIT DESIGNATED RIFLE', shortName: 'ORBIT', ammoType: 'heavy', damage: 46, fireInterval: 0.55, range: 720, magazine: 12, reloadTime: 2.1, spread: 0.025, color: 0xc993ff },
  sniper: { id: 'sniper', name: 'LONGSIGHT 7', shortName: 'LONGSIGHT', ammoType: 'heavy', damage: 90, fireInterval: 1.15, range: 1000, magazine: 5, reloadTime: 2.5, spread: 0.012, color: 0xffd166 },
  shotgun: { id: 'shotgun', name: 'BREACH-12 SHOTGUN', shortName: 'BREACH-12', ammoType: 'shell', damage: 14, fireInterval: 0.85, range: 240, magazine: 6, reloadTime: 2, spread: 0.18, pellets: 8, color: 0xff8b72 },
  lmg: { id: 'lmg', name: 'TITAN LIGHT MG', shortName: 'TITAN', ammoType: 'medium', damage: 22, fireInterval: 0.11, range: 480, magazine: 60, reloadTime: 2.8, spread: 0.095, color: 0xff6f8a },
  heavyRifle: { id: 'heavyRifle', name: 'ATLAS HEAVY RIFLE', shortName: 'ATLAS', ammoType: 'heavy', damage: 62, fireInterval: 0.8, range: 650, magazine: 10, reloadTime: 2.4, spread: 0.04, color: 0xff9c62 },
  grenadeLauncher: { id: 'grenadeLauncher', name: 'SPARK GRENADE LAUNCHER', shortName: 'SPARK', ammoType: 'explosive', damage: 70, fireInterval: 1.35, range: 520, magazine: 1, reloadTime: 2.2, spread: 0.02, color: 0xffcc44 },
};

const AMMO_NAMES: Record<AmmoType, string> = { light: '9mm', medium: '5.56', heavy: '7.62', shell: 'SHELL', explosive: '40mm' };
const BOT_PROFILES: Record<BotDifficulty, { accuracy: number; sight: number; courage: number; speed: number }> = {
  rookie: { accuracy: 0.28, sight: 235, courage: 0.4, speed: 82 },
  operator: { accuracy: 0.5, sight: 350, courage: 0.68, speed: 94 },
  elite: { accuracy: 0.72, sight: 465, courage: 0.9, speed: 106 },
};

function random(seed: { value: number }, min = 0, max = 1) {
  seed.value = (seed.value * 1664525 + 1013904223) >>> 0;
  return min + (seed.value / 4294967296) * (max - min);
}

function distance(a: Vec2, b: Vec2) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function rarityFor(seed: { value: number }) {
  const roll = random(seed);
  return roll > 0.965 ? 'legendary' : roll > 0.82 ? 'rare' : roll > 0.55 ? 'advanced' : 'common';
}

function createInventory(weaponId: WeaponId = 'sidearm'): Inventory {
  const weapon = WEAPONS[weaponId];
  return {
    weaponId,
    ammo: weapon.magazine,
    reserveAmmo: { light: weaponId === 'sidearm' ? 24 : 0 },
    helmet: 0,
    vest: 0,
    backpack: 1,
    heals: 0,
    medkits: 0,
    boosts: 0,
    grenades: 0,
    capacity: 12,
    attachments: [],
  };
}

function createCombatant(id: string, name: string, x: number, y: number, isBot: boolean, difficulty?: BotDifficulty): Combatant {
  return {
    id, name, x, y, angle: 0, hp: 100, maxHp: 100, alive: true, isBot, difficulty, botState: isBot ? 'loot' : undefined,
    vehicleId: null, inventory: createInventory(), kills: 0, hitFlash: 0, fireCooldown: 0, reloadTimer: 0, healTimer: 0, thinkTimer: 0, noiseTimer: 0,
  };
}

function makeLoot(seed: { value: number }, id: string, x: number, y: number, kind: LootItem['kind'], name: string, rarity: Rarity, extra: Partial<LootItem> = {}): LootItem {
  return { id, kind, name, rarity, x, y, quantity: 1, collected: false, ...extra };
}

function safePoint(state: { river: { x: number; width: number }; bridges: MatchState['bridges']; obstacles: MatchState['obstacles'] }, seed: { value: number }, preferLand = true): Vec2 {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const point = { x: random(seed, 90, MAP_W - 90), y: random(seed, 90, MAP_H - 90) };
    if (preferLand && isWater(state, point.x, point.y)) continue;
    if (state.obstacles.some((obstacle) => point.x > obstacle.x - 25 && point.x < obstacle.x + obstacle.width + 25 && point.y > obstacle.y - 25 && point.y < obstacle.y + obstacle.height + 25)) continue;
    return point;
  }
  return { x: 240, y: 240 };
}

function isWater(state: Pick<MatchState, 'river' | 'bridges'>, x: number, y: number) {
  const insideRiver = x > state.river.x && x < state.river.x + state.river.width;
  const onBridge = state.bridges.some((bridge) => x > bridge.x && x < bridge.x + bridge.width && y > bridge.y && y < bridge.y + bridge.height);
  return insideRiver && !onBridge;
}

function buildPhases(): SafeZonePhase[] {
  const points = [
    { center: { x: 900, y: 550 }, radius: 790 },
    { center: { x: 730, y: 470 }, radius: 610 },
    { center: { x: 1120, y: 680 }, radius: 430 },
    { center: { x: 1040, y: 370 }, radius: 270 },
    { center: { x: 880, y: 560 }, radius: 115 },
  ];
  return points.slice(0, -1).map((from, index) => ({ start: index * 65, end: (index + 1) * 65, from, to: points[index + 1] }));
}

export function createBattle(seedValue: number): MatchState {
  const seed = { value: seedValue || 20260718 };
  const river = { x: 825, width: 155 };
  const bridges = [
    { x: 790, y: 170, width: 225, height: 58 },
    { x: 790, y: 510, width: 225, height: 58 },
    { x: 790, y: 850, width: 225, height: 58 },
  ];
  const docks = [{ x: 760, y: 320 }, { x: 1040, y: 735 }, { x: 760, y: 760 }, { x: 1040, y: 330 }];
  const obstacles: MatchState['obstacles'] = [
    { x: 150, y: 150, width: 190, height: 130, type: 'building' }, { x: 390, y: 190, width: 150, height: 105, type: 'building' },
    { x: 1220, y: 130, width: 220, height: 140, type: 'building' }, { x: 1480, y: 320, width: 160, height: 180, type: 'building' },
    { x: 120, y: 650, width: 210, height: 150, type: 'building' }, { x: 410, y: 780, width: 180, height: 120, type: 'building' },
    { x: 1250, y: 790, width: 220, height: 145, type: 'building' }, { x: 1510, y: 700, width: 170, height: 110, type: 'building' },
  ];
  for (let i = 0; i < 30; i += 1) {
    const point = safePoint({ river, bridges, obstacles }, seed);
    obstacles.push({ x: point.x, y: point.y, width: random(seed, 24, 62), height: random(seed, 18, 45), type: i % 3 === 0 ? 'crate' : 'cover' });
  }

  const combatants: Combatant[] = [createCombatant('player', 'YOU', 260, 515, false)];
  const difficulties: BotDifficulty[] = ['rookie', 'rookie', 'rookie', 'rookie', 'rookie', 'rookie', 'rookie', 'operator', 'operator', 'operator', 'operator', 'operator', 'operator', 'operator', 'operator', 'elite', 'elite', 'elite', 'elite', 'elite'];
  difficulties.forEach((difficulty, index) => {
    let point = safePoint({ river, bridges, obstacles }, seed);
    for (let attempt = 0; attempt < 45 && combatants.some((combatant) => distance(combatant, point) < 170); attempt += 1) {
      point = safePoint({ river, bridges, obstacles }, seed);
    }
    combatants.push(createCombatant(`bot-${index + 1}`, `UNIT ${String(index + 1).padStart(2, '0')}`, point.x, point.y, true, difficulty));
  });

  const loot: LootItem[] = [];
  const weaponIds = Object.keys(WEAPONS) as WeaponId[];
  for (let i = 0; i < 92; i += 1) {
    const point = safePoint({ river, bridges, obstacles }, seed);
    const rarity = rarityFor(seed);
    const roll = random(seed);
    if (roll < 0.3) {
      const weaponId = weaponIds[Math.floor(random(seed, 0, weaponIds.length))];
      loot.push(makeLoot(seed, `loot-${i}`, point.x, point.y, 'weapon', WEAPONS[weaponId].name, rarity, { weaponId }));
    } else if (roll < 0.54) {
      const ammoType = (['light', 'medium', 'heavy', 'shell', 'explosive'] as AmmoType[])[Math.floor(random(seed, 0, 5))];
      loot.push(makeLoot(seed, `loot-${i}`, point.x, point.y, 'ammo', `${AMMO_NAMES[ammoType]} AMMO`, rarity, { value: 12 + Math.round(random(seed, 0, 28)), name: `${AMMO_NAMES[ammoType]} AMMO`, weaponId: undefined }));
      (loot[loot.length - 1] as LootItem & { ammoType?: AmmoType }).ammoType = ammoType;
    } else if (roll < 0.68) loot.push(makeLoot(seed, `loot-${i}`, point.x, point.y, 'vest', `ARMOR PLATE // LV.${Math.max(1, Math.min(4, Math.ceil(random(seed, 1, 4))))}`, rarity, { value: Math.max(1, Math.min(4, Math.ceil(random(seed, 1, 4)))) }));
    else if (roll < 0.77) loot.push(makeLoot(seed, `loot-${i}`, point.x, point.y, 'helmet', `TACTICAL HELMET // LV.${Math.max(1, Math.min(4, Math.ceil(random(seed, 1, 4))))}`, rarity, { value: Math.max(1, Math.min(4, Math.ceil(random(seed, 1, 4)))) }));
    else if (roll < 0.84) loot.push(makeLoot(seed, `loot-${i}`, point.x, point.y, 'backpack', 'FIELD PACK', rarity, { value: Math.max(1, Math.min(4, Math.ceil(random(seed, 1, 4)))) }));
    else if (roll < 0.94) loot.push(makeLoot(seed, `loot-${i}`, point.x, point.y, 'heal', random(seed) > 0.7 ? 'MED KIT' : 'BANDAGE', rarity, { value: random(seed) > 0.7 ? 2 : 1 }));
    else if (roll < 0.975) loot.push(makeLoot(seed, `loot-${i}`, point.x, point.y, 'attachment', random(seed) > 0.5 ? 'RED DOT SIGHT' : 'EXTENDED MAG', rarity, { value: 1 }));
    else loot.push(makeLoot(seed, `loot-${i}`, point.x, point.y, random(seed) > 0.5 ? 'throwable' : 'boost', random(seed) > 0.5 ? 'SMOKE / FRAG' : 'ADRENALINE', rarity, { value: 1 }));
  }

  const vehicles: VehicleState[] = [
    { id: 'car-1', kind: 'car', x: 470, y: 430, angle: 0.2, health: 100, fuel: 100, occupiedBy: null, destroyed: false },
    { id: 'car-2', kind: 'car', x: 1360, y: 560, angle: 3.1, health: 100, fuel: 100, occupiedBy: null, destroyed: false },
    { id: 'car-3', kind: 'car', x: 370, y: 940, angle: -0.2, health: 100, fuel: 100, occupiedBy: null, destroyed: false },
    { id: 'boat-1', kind: 'boat', x: 900, y: 335, angle: Math.PI / 2, health: 100, fuel: 100, occupiedBy: null, destroyed: false },
    { id: 'boat-2', kind: 'boat', x: 900, y: 740, angle: Math.PI / 2, health: 100, fuel: 100, occupiedBy: null, destroyed: false },
  ];
  const supplyDrops = [
    { id: 'drop-1', x: 620, y: 330, opened: false, contents: [makeLoot(seed, 'drop-1-a', 0, 0, 'weapon', WEAPONS.sniper.name, 'legendary', { weaponId: 'sniper' }), makeLoot(seed, 'drop-1-b', 0, 0, 'vest', 'ARMOR PLATE // LV.4', 'legendary', { value: 4 }), makeLoot(seed, 'drop-1-c', 0, 0, 'heal', 'MED KIT', 'rare', { value: 2 })] },
    { id: 'drop-2', x: 1190, y: 720, opened: false, contents: [makeLoot(seed, 'drop-2-a', 0, 0, 'weapon', WEAPONS.heavyRifle.name, 'legendary', { weaponId: 'heavyRifle' }), makeLoot(seed, 'drop-2-b', 0, 0, 'backpack', 'FIELD PACK // LV.4', 'rare', { value: 4 })] },
  ];
  const zonePhases = buildPhases();
  return {
    seed: seedValue || 20260718, elapsed: 0, duration: 300, playerId: 'player', combatants, loot, vehicles, supplyDrops, zonePhases,
    zone: { center: { x: 900, y: 550 }, radius: 790, phase: 0, damage: 3 }, river, bridges, docks, obstacles, winnerId: null, gameOver: false, message: 'DROP ZONE READY', messageTimer: 3,
  };
}

function aliveCombatants(state: MatchState) {
  return state.combatants.filter((combatant) => combatant.alive);
}

function nearest<T extends { x: number; y: number }>(origin: Vec2, values: T[]) {
  return values.slice().sort((a, b) => distance(origin, a) - distance(origin, b))[0] ?? null;
}

function isBlocked(state: MatchState, x: number, y: number, vehicle: VehicleKind | null = null) {
  if (x < 28 || x > MAP_W - 28 || y < 28 || y > MAP_H - 28) return true;
  if (isWater(state, x, y) && vehicle !== 'boat') return true;
  return state.obstacles.some((obstacle) => x > obstacle.x - 18 && x < obstacle.x + obstacle.width + 18 && y > obstacle.y - 18 && y < obstacle.y + obstacle.height + 18);
}

function moveCombatant(state: MatchState, combatant: Combatant, dx: number, dy: number, speed: number, dt: number) {
  const length = Math.hypot(dx, dy) || 1;
  const vehicle = combatant.vehicleId ? state.vehicles.find((item) => item.id === combatant.vehicleId) : null;
  const nextX = combatant.x + (dx / length) * speed * dt;
  const nextY = combatant.y + (dy / length) * speed * dt;
  if (!isBlocked(state, nextX, nextY, vehicle?.kind ?? null)) {
    combatant.x = nextX;
    combatant.y = nextY;
    if (vehicle) { vehicle.x = nextX; vehicle.y = nextY; vehicle.angle = Math.atan2(dy, dx); }
  }
}

function setMessage(state: MatchState, message: string) {
  state.message = message;
  state.messageTimer = 2.2;
}

function beginReload(combatant: Combatant) {
  const weapon = WEAPONS[combatant.inventory.weaponId];
  if (combatant.reloadTimer > 0 || combatant.inventory.ammo >= weapon.magazine) return;
  const reserve = combatant.inventory.reserveAmmo[weapon.ammoType] ?? 0;
  if (reserve <= 0) return;
  combatant.reloadTimer = weapon.reloadTime;
}

function finishReload(combatant: Combatant) {
  const weapon = WEAPONS[combatant.inventory.weaponId];
  const reserve = combatant.inventory.reserveAmmo[weapon.ammoType] ?? 0;
  const needed = weapon.magazine - combatant.inventory.ammo;
  const loaded = Math.min(needed, reserve);
  combatant.inventory.ammo += loaded;
  combatant.inventory.reserveAmmo[weapon.ammoType] = reserve - loaded;
}

function hitTarget(state: MatchState, shooter: Combatant, aim: Vec2, definition: WeaponDefinition, accuracy = 1) {
  const direction = { x: Math.cos(shooter.angle), y: Math.sin(shooter.angle) };
  const candidates = aliveCombatants(state).filter((target) => target.id !== shooter.id).map((target) => {
    const relative = { x: target.x - shooter.x, y: target.y - shooter.y };
    const along = relative.x * direction.x + relative.y * direction.y;
    const side = Math.abs(relative.x * direction.y - relative.y * direction.x);
    return { target, along, side };
  }).filter((item) => item.along > 0 && item.along < definition.range && item.side < 18 + definition.spread * item.along).sort((a, b) => a.along - b.along);
  const selected = candidates[0]?.target;
  if (!selected) return 0;
  const spreadPenalty = Math.max(0.55, accuracy);
  const damage = definition.damage * spreadPenalty * (definition.pellets ?? 1);
  selected.hp -= Math.round(damage);
  selected.hitFlash = 0.18;
  if (selected.hp <= 0) {
    selected.hp = 0;
    selected.alive = false;
    if (selected.vehicleId) {
      const vehicle = state.vehicles.find((item) => item.id === selected.vehicleId);
      if (vehicle) vehicle.occupiedBy = null;
    }
    shooter.kills += 1;
    setMessage(state, `${shooter.name} ELIMINATED ${selected.name}`);
  }
  return Math.round(damage);
}

function fireAt(state: MatchState, shooter: Combatant, aim: Vec2, dt: number, accuracy = 1) {
  const weapon = WEAPONS[shooter.inventory.weaponId];
  shooter.fireCooldown = Math.max(0, shooter.fireCooldown - dt);
  if (shooter.reloadTimer > 0 || shooter.fireCooldown > 0) return;
  if (shooter.inventory.ammo <= 0) { beginReload(shooter); return; }
  shooter.inventory.ammo -= 1;
  shooter.fireCooldown = weapon.fireInterval;
  shooter.noiseTimer = 3;
  hitTarget(state, shooter, aim, weapon, accuracy);
}

function collectItem(state: MatchState, combatant: Combatant) {
  const item = nearest({ x: combatant.x, y: combatant.y }, state.loot.filter((loot) => !loot.collected));
  if (!item || distance(combatant, item) > 38) return false;
  item.collected = true;
  const inventory = combatant.inventory;
  if (item.kind === 'weapon' && item.weaponId) {
    const old = inventory.weaponId;
    inventory.weaponId = item.weaponId;
    inventory.ammo = WEAPONS[item.weaponId].magazine;
    inventory.reserveAmmo[WEAPONS[item.weaponId].ammoType] = (inventory.reserveAmmo[WEAPONS[item.weaponId].ammoType] ?? 0) + 30;
    if (!combatant.isBot) setMessage(state, `EQUIPPED ${WEAPONS[item.weaponId].shortName} // DROPPED ${WEAPONS[old].shortName}`);
  } else if (item.kind === 'ammo') {
    const ammoType = item.name.startsWith('9') ? 'light' : item.name.startsWith('5') ? 'medium' : item.name.startsWith('7') ? 'heavy' : item.name.startsWith('SHELL') ? 'shell' : 'explosive';
    inventory.reserveAmmo[ammoType] = (inventory.reserveAmmo[ammoType] ?? 0) + (item.value ?? 20);
    if (!combatant.isBot) setMessage(state, `AMMO +${item.value ?? 20}`);
  } else if (item.kind === 'helmet') inventory.helmet = Math.max(inventory.helmet, item.value ?? 1);
  else if (item.kind === 'vest') inventory.vest = Math.max(inventory.vest, item.value ?? 1);
  else if (item.kind === 'backpack') { inventory.backpack = Math.max(inventory.backpack, item.value ?? 1); inventory.capacity = 10 + inventory.backpack * 6; }
  else if (item.kind === 'heal') { if ((item.value ?? 1) > 1) inventory.medkits += 1; else inventory.heals += 1; }
  else if (item.kind === 'boost') inventory.boosts += 1;
  else if (item.kind === 'throwable') inventory.grenades += 1;
  else if (item.kind === 'attachment') { if (!inventory.attachments.includes(item.name)) inventory.attachments.push(item.name); if (!combatant.isBot) setMessage(state, `ATTACHMENT READY // ${item.name}`); }
  return true;
}

function openSupplyDrop(state: MatchState, combatant: Combatant) {
  const drop = state.supplyDrops.find((item) => !item.opened && distance(combatant, item) < 52);
  if (!drop) return false;
  drop.opened = true;
  drop.contents.forEach((item, index) => {
    state.loot.push({ ...item, id: `${drop.id}-${index}`, x: drop.x + (index - 1) * 28, y: drop.y + 30, collected: false });
  });
  if (!combatant.isBot) setMessage(state, 'SUPPLY DROP OPEN // HIGH VALUE GEAR');
  return true;
}

function toggleVehicle(state: MatchState, combatant: Combatant) {
  if (combatant.vehicleId) {
    const vehicle = state.vehicles.find((item) => item.id === combatant.vehicleId);
    if (vehicle) { vehicle.occupiedBy = null; combatant.x += 34; combatant.vehicleId = null; }
    setMessage(state, 'DISMOUNTED');
    return true;
  }
  const vehicle = nearest({ x: combatant.x, y: combatant.y }, state.vehicles.filter((item) => !item.destroyed && !item.occupiedBy && distance(combatant, item) < 58));
  if (!vehicle) return false;
  combatant.vehicleId = vehicle.id;
  vehicle.occupiedBy = combatant.id;
  combatant.x = vehicle.x;
  combatant.y = vehicle.y;
  setMessage(state, `${vehicle.kind === 'boat' ? 'BOAT' : 'VEHICLE'} // READY`);
  return true;
}

function useHeal(state: MatchState, combatant: Combatant, boost = false) {
  if (combatant.healTimer > 0 || combatant.hp >= combatant.maxHp) return;
  if (boost && combatant.inventory.boosts > 0) { combatant.inventory.boosts -= 1; combatant.healTimer = 1.3; return; }
  if (!boost && (combatant.inventory.heals > 0 || combatant.inventory.medkits > 0)) {
    const medkit = combatant.inventory.medkits > 0;
    if (medkit) combatant.inventory.medkits -= 1; else combatant.inventory.heals -= 1;
    combatant.healTimer = medkit ? 2.4 : 1.1;
  }
}

function throwGrenade(state: MatchState, combatant: Combatant, target: Vec2) {
  if (combatant.inventory.grenades <= 0 || combatant.healTimer > 0) return;
  combatant.inventory.grenades -= 1;
  combatant.noiseTimer = 2;
  state.combatants.filter((candidate) => candidate.alive && candidate.id !== combatant.id && distance(candidate, target) < 95).forEach((candidate) => {
    candidate.hp -= 58;
    candidate.hitFlash = 0.25;
    if (candidate.hp <= 0) { candidate.hp = 0; candidate.alive = false; combatant.kills += 1; }
  });
  if (!combatant.isBot) setMessage(state, 'GRENADE DEPLOYED');
}

function updateZone(state: MatchState, dt: number) {
  state.elapsed += dt;
  state.zonePhases.forEach((phase, index) => {
    if (state.elapsed >= phase.start && state.elapsed < phase.end) {
      const t = (state.elapsed - phase.start) / (phase.end - phase.start);
      state.zone.phase = index;
      state.zone.center.x = phase.from.center.x + (phase.to.center.x - phase.from.center.x) * t;
      state.zone.center.y = phase.from.center.y + (phase.to.center.y - phase.from.center.y) * t;
      state.zone.radius = phase.from.radius + (phase.to.radius - phase.from.radius) * t;
    }
  });
  const last = state.zonePhases[state.zonePhases.length - 1];
  if (last && state.elapsed >= last.end) { state.zone.center = { ...last.to.center }; state.zone.radius = last.to.radius; state.zone.phase = state.zonePhases.length; }
  state.zone.damage = 3 + state.zone.phase * 2;
}

function updateCombatantTimers(state: MatchState, combatant: Combatant, dt: number) {
  combatant.fireCooldown = Math.max(0, combatant.fireCooldown - dt);
  combatant.hitFlash = Math.max(0, combatant.hitFlash - dt);
  combatant.noiseTimer = Math.max(0, combatant.noiseTimer - dt);
  if (combatant.reloadTimer > 0) {
    combatant.reloadTimer = Math.max(0, combatant.reloadTimer - dt);
    if (combatant.reloadTimer === 0) finishReload(combatant);
  }
  if (combatant.healTimer > 0) {
    combatant.healTimer = Math.max(0, combatant.healTimer - dt);
    if (combatant.healTimer === 0) combatant.hp = Math.min(combatant.maxHp, combatant.hp + (combatant.inventory.medkits < 2 ? 24 : 48));
  }
  if (combatant.alive && distance(combatant, state.zone.center) > state.zone.radius) combatant.hp -= state.zone.damage * dt;
  if (combatant.hp <= 0 && combatant.alive) { combatant.hp = 0; combatant.alive = false; combatant.botState = 'dead'; setMessage(state, `${combatant.name} LOST TO THE ZONE`); }
}

function updateBot(state: MatchState, bot: Combatant, dt: number) {
  if (!bot.alive || !bot.difficulty) return;
  const profile = BOT_PROFILES[bot.difficulty];
  bot.thinkTimer -= dt;
  const enemies = aliveCombatants(state).filter((candidate) => candidate.id !== bot.id);
  const visible = enemies.filter((enemy) => distance(bot, enemy) < profile.sight);
  if (bot.thinkTimer <= 0) {
    bot.thinkTimer = 0.22 + (1 - profile.courage) * 0.45;
    const target = nearest(bot, visible);
    bot.targetId = target?.id;
    const outside = distance(bot, state.zone.center) > state.zone.radius - 45;
    const lowHealth = bot.hp < 42 && (bot.inventory.heals > 0 || bot.inventory.medkits > 0);
    if (lowHealth && !target) bot.botState = 'heal';
    else if (outside) bot.botState = 'rotate';
    else if (target) bot.botState = 'fight';
    else if (bot.inventory.weaponId === 'sidearm' || (bot.inventory.ammo < 4 && (bot.inventory.reserveAmmo.medium ?? 0) < 10)) bot.botState = 'loot';
    else bot.botState = 'rotate';
  }

  const target = bot.targetId ? state.combatants.find((candidate) => candidate.id === bot.targetId && candidate.alive) : null;
  if (bot.botState === 'fight' && target) {
    bot.angle = Math.atan2(target.y - bot.y, target.x - bot.x);
    const range = distance(bot, target);
    if (range < 105 && profile.courage < 0.55) moveCombatant(state, bot, bot.x - target.x, bot.y - target.y, profile.speed, dt);
    else if (range > 310) moveCombatant(state, bot, target.x - bot.x, target.y - bot.y, profile.speed, dt);
    fireAt(state, bot, target, dt, profile.accuracy);
  } else if (bot.botState === 'heal') {
    useHeal(state, bot, bot.hp > 25 && bot.inventory.boosts > 0);
  } else {
    const loot = nearest(bot, state.loot.filter((item) => !item.collected && (item.kind === 'weapon' || item.kind === 'ammo' || item.kind === 'heal')));
    const destination = bot.botState === 'rotate' ? state.zone.center : loot ? loot : { x: state.zone.center.x + Math.sin(state.elapsed + bot.x) * 180, y: state.zone.center.y + Math.cos(state.elapsed + bot.y) * 180 };
    bot.angle = Math.atan2(destination.y - bot.y, destination.x - bot.x);
    moveCombatant(state, bot, destination.x - bot.x, destination.y - bot.y, profile.speed, dt);
    if (loot && distance(bot, loot) < 42) collectItem(state, bot);
    if (distance(bot, state.zone.center) > state.zone.radius + 80) bot.botState = 'rotate';
  }
  if (!bot.vehicleId && distance(bot, state.zone.center) > 520) {
    const vehicle = nearest(bot, state.vehicles.filter((item) => !item.destroyed && !item.occupiedBy && item.kind === 'car' && distance(bot, item) < 220));
    if (vehicle && distance(bot, vehicle) < 48) toggleVehicle(state, bot);
  }
  if (bot.vehicleId) {
    const vehicle = state.vehicles.find((item) => item.id === bot.vehicleId);
    if (vehicle) {
      const destination = state.zone.center;
      moveCombatant(state, bot, destination.x - bot.x, destination.y - bot.y, vehicle.kind === 'boat' ? 145 : 175, dt);
      vehicle.fuel = Math.max(0, vehicle.fuel - dt * 0.8);
      if (vehicle.fuel <= 0 || distance(bot, state.zone.center) < state.zone.radius * 0.55) toggleVehicle(state, bot);
    }
  }
}

function movePlayer(state: MatchState, player: Combatant, input: PlayerInput, dt: number) {
  player.angle = Math.atan2(input.aim.y - player.y, input.aim.x - player.x);
  const vehicle = player.vehicleId ? state.vehicles.find((item) => item.id === player.vehicleId) : null;
  const speed = vehicle ? vehicle.kind === 'boat' ? 170 : 210 : 130;
  moveCombatant(state, player, input.moveX, input.moveY, speed, dt);
  if (vehicle) {
    vehicle.fuel = Math.max(0, vehicle.fuel - Math.hypot(input.moveX, input.moveY) * dt * 1.2);
    if (vehicle.fuel <= 0) toggleVehicle(state, player);
  }
}

export function stepBattle(state: MatchState, input: PlayerInput, dt: number) {
  if (state.gameOver) return;
  updateZone(state, dt);
  state.messageTimer = Math.max(0, state.messageTimer - dt);
  const player = state.combatants.find((combatant) => combatant.id === state.playerId)!;
  state.combatants.forEach((combatant) => updateCombatantTimers(state, combatant, dt));
  if (player.alive) {
    movePlayer(state, player, input, dt);
    if (input.reload) beginReload(player);
    if (input.firing) fireAt(state, player, input.aim, dt);
    if (input.interact) { if (!openSupplyDrop(state, player)) { collectItem(state, player); toggleVehicle(state, player); } }
    if (input.useHeal) useHeal(state, player);
    if (input.useBoost) useHeal(state, player, true);
    if (input.throwGrenade) throwGrenade(state, player, input.aim);
  }
  state.combatants.filter((combatant) => combatant.isBot).forEach((bot) => { updateBot(state, bot, dt); if (bot.alive) collectItem(state, bot); });
  state.vehicles.forEach((vehicle) => { if (vehicle.health <= 0) { vehicle.health = 0; vehicle.destroyed = true; vehicle.occupiedBy = null; } });
  const alive = aliveCombatants(state);
  if (alive.length <= 1 || state.elapsed >= state.duration || !player.alive) {
    state.gameOver = true;
    state.winnerId = alive[0]?.id ?? null;
    if (!state.winnerId) state.winnerId = state.combatants.slice().sort((a, b) => b.hp - a.hp)[0]?.id ?? null;
  }
}

export function getHud(state: MatchState): import('./types').HudState {
  const player = state.combatants.find((combatant) => combatant.id === state.playerId)!;
  const weapon = WEAPONS[player.inventory.weaponId];
  return {
    time: Math.max(0, state.duration - state.elapsed), alive: aliveCombatants(state).length, kills: player.kills, hp: Math.ceil(player.hp), maxHp: player.maxHp,
    armor: player.inventory.vest, helmet: player.inventory.helmet, weapon: weapon.shortName, ammo: `${player.inventory.ammo} / ${player.inventory.reserveAmmo[weapon.ammoType] ?? 0}`,
    zoneLabel: state.zone.phase >= state.zonePhases.length ? 'FINAL ZONE' : `ZONE PHASE ${state.zone.phase + 1}`, zoneRadius: Math.round(state.zone.radius),
    inVehicle: player.vehicleId ? state.vehicles.find((vehicle) => vehicle.id === player.vehicleId)?.kind.toUpperCase() ?? 'ON BOARD' : 'ON FOOT',
    inventory: [`H${player.inventory.helmet}`, `A${player.inventory.vest}`, `B${player.inventory.backpack}`, `KIT ${player.inventory.heals + player.inventory.medkits}`, `G ${player.inventory.grenades}`], message: state.messageTimer > 0 ? state.message : '',
  };
}

export function getPlacement(state: MatchState) {
  const player = state.combatants.find((combatant) => combatant.id === state.playerId)!;
  return 1 + state.combatants.filter((combatant) => combatant.alive && combatant.id !== player.id).length + (player.alive ? 0 : 1);
}
