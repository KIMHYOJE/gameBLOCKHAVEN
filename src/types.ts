export type Rarity = 'common' | 'advanced' | 'rare' | 'legendary';
export type ModeId = 'battle-royale';
export type WeaponId =
  | 'sidearm'
  | 'machinePistol'
  | 'smg'
  | 'assaultRifle'
  | 'burstRifle'
  | 'dmr'
  | 'sniper'
  | 'shotgun'
  | 'lmg'
  | 'heavyRifle'
  | 'grenadeLauncher';
export type AmmoType = 'light' | 'medium' | 'heavy' | 'shell' | 'explosive';
export type LootKind = 'weapon' | 'ammo' | 'helmet' | 'vest' | 'backpack' | 'heal' | 'boost' | 'throwable' | 'attachment';
export type VehicleKind = 'car' | 'boat';
export type BotDifficulty = 'rookie' | 'operator' | 'elite';
export type BotState = 'loot' | 'rotate' | 'hunt' | 'fight' | 'heal' | 'retreat' | 'drive' | 'dead';

export interface Vec2 {
  x: number;
  y: number;
}

export interface WeaponDefinition {
  id: WeaponId;
  name: string;
  shortName: string;
  ammoType: AmmoType;
  damage: number;
  fireInterval: number;
  range: number;
  magazine: number;
  reloadTime: number;
  spread: number;
  pellets?: number;
  color: number;
}

export interface LootItem {
  id: string;
  kind: LootKind;
  name: string;
  rarity: Rarity;
  x: number;
  y: number;
  quantity: number;
  weaponId?: WeaponId;
  value?: number;
  collected: boolean;
}

export interface Inventory {
  weaponId: WeaponId;
  ammo: number;
  reserveAmmo: Partial<Record<AmmoType, number>>;
  helmet: number;
  vest: number;
  backpack: number;
  heals: number;
  medkits: number;
  boosts: number;
  grenades: number;
  capacity: number;
  attachments: string[];
}

export interface VehicleState {
  id: string;
  kind: VehicleKind;
  x: number;
  y: number;
  angle: number;
  health: number;
  fuel: number;
  occupiedBy: string | null;
  destroyed: boolean;
}

export interface SafeZonePhase {
  start: number;
  end: number;
  from: { center: Vec2; radius: number };
  to: { center: Vec2; radius: number };
}

export interface Combatant {
  id: string;
  name: string;
  x: number;
  y: number;
  angle: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  isBot: boolean;
  difficulty?: BotDifficulty;
  botState?: BotState;
  targetId?: string;
  vehicleId: string | null;
  inventory: Inventory;
  kills: number;
  hitFlash: number;
  fireCooldown: number;
  reloadTimer: number;
  healTimer: number;
  thinkTimer: number;
  noiseTimer: number;
}

export interface MatchState {
  seed: number;
  elapsed: number;
  duration: number;
  playerId: string;
  combatants: Combatant[];
  loot: LootItem[];
  vehicles: VehicleState[];
  supplyDrops: Array<{ id: string; x: number; y: number; opened: boolean; contents: LootItem[] }>;
  zonePhases: SafeZonePhase[];
  zone: { center: Vec2; radius: number; phase: number; damage: number };
  river: { x: number; width: number };
  bridges: Array<{ x: number; y: number; width: number; height: number }>;
  docks: Vec2[];
  obstacles: Array<{ x: number; y: number; width: number; height: number; type: 'building' | 'cover' | 'crate' }>;
  winnerId: string | null;
  gameOver: boolean;
  message: string;
  messageTimer: number;
}

export interface PlayerInput {
  moveX: number;
  moveY: number;
  aim: Vec2;
  firing: boolean;
  reload: boolean;
  interact: boolean;
  useHeal: boolean;
  useBoost: boolean;
  throwGrenade: boolean;
  enterVehicle: boolean;
}

export interface HudState {
  time: number;
  alive: number;
  kills: number;
  hp: number;
  maxHp: number;
  armor: number;
  helmet: number;
  weapon: string;
  ammo: string;
  zoneLabel: string;
  zoneRadius: number;
  inVehicle: string;
  inventory: string[];
  message: string;
}

export interface RunConfig {
  modeId: 'battle-royale';
  characterId: 'ranger';
  seed: number;
}

export interface RunResult {
  modeId: 'battle-royale';
  characterId: 'ranger';
  score: number;
  bestCombo: number;
  objective: number;
  elapsedMs: number;
  seed: number;
  inputReplay: InputReplayEvent[];
  placement: number;
  kills: number;
  won: boolean;
}

export interface InputReplayEvent {
  t: number;
  action: string;
  pressed: boolean;
}

export interface LeaderboardEntry {
  nickname: string;
  score: number;
  characterId: string;
  modeId: string;
  createdAt: string;
}
