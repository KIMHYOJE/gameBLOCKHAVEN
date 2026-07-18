import './styles.css';

type Terrain = 'grass' | 'sand' | 'water';
type Resource = 'wood' | 'stone' | 'berry' | 'plank' | 'torch';
type AvatarColor = 'sun' | 'moss' | 'sky' | 'berry';

interface Tile { terrain: Terrain; height: number; resource: 'tree' | 'rock' | 'berry' | null; built: Resource | null; }
interface Enemy { x: number; y: number; hp: number; wobble: number; }
interface WorldState {
  seed: number; player: { x: number; y: number }; tiles: Tile[][]; enemies: Enemy[];
  inventory: Record<Resource, number>; selected: Resource; health: number; hunger: number;
  placed: number; mined: number; day: number; startedAt: number; lastTick: number; lastSpawn: number; lastDamage: number;
}
interface Profile { nickname: string; avatar: AvatarColor; }

const WIDTH = 20;
const HEIGHT = 14;
const TILE_W = 62;
const TILE_H = 32;
const PROFILE_KEY = 'mosscraft-profile-v1';
const WORLD_KEY = 'mosscraft-world-v1';
const RESOURCE_INFO: Record<Resource, { label: string; icon: string; color: string }> = {
  wood: { label: '나무', icon: '▥', color: '#bd8051' }, stone: { label: '돌', icon: '◆', color: '#aab4b1' }, berry: { label: '열매', icon: '●', color: '#e7839b' }, plank: { label: '판자', icon: '▤', color: '#dcad63' }, torch: { label: '횃불', icon: '†', color: '#f4b95d' },
};

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const canvas = $('#world-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const loginScreen = $('#login-screen');
const gameScreen = $('#game-screen');
const loginForm = $('#login-form') as HTMLFormElement;
const nicknameInput = $('#nickname-input') as HTMLInputElement;
const toast = $('#toast');
let profile: Profile | null = readJson<Profile>(PROFILE_KEY);
let world: WorldState;
let toastTimer = 0;
let lastHudUpdate = 0;

function readJson<T>(key: string): T | null { try { const value = localStorage.getItem(key); return value ? JSON.parse(value) as T : null; } catch { return null; } }
function saveJson(key: string, value: unknown) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { showToast('저장 공간이 부족합니다.'); } }
function showToast(message: string) { toast.textContent = message; toast.classList.add('visible'); window.clearTimeout(toastTimer); toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 2200); }
function hash(x: number, y: number, seed: number) { const n = Math.sin(x * 17.23 + y * 51.77 + seed * .0003) * 43758.5453; return n - Math.floor(n); }

function createWorld(seed = Number(`${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}${String(new Date().getDate()).padStart(2, '0')}`)): WorldState {
  const tiles: Tile[][] = [];
  for (let y = 0; y < HEIGHT; y += 1) {
    const row: Tile[] = [];
    for (let x = 0; x < WIDTH; x += 1) {
      const noise = hash(x, y, seed); const edge = x < 2 || y < 2 || x > WIDTH - 3 || y > HEIGHT - 3;
      const terrain: Terrain = edge && noise > .18 ? 'water' : edge || noise > .9 ? 'sand' : 'grass';
      const resource = terrain === 'grass' && noise > .77 ? (noise > .92 ? 'rock' : noise > .85 ? 'berry' : 'tree') : null;
      row.push({ terrain, height: terrain === 'water' ? 0 : noise > .94 ? 1 : 0, resource, built: null });
    }
    tiles.push(row);
  }
  tiles[7][10] = { terrain: 'grass', height: 1, resource: null, built: null };
  return { seed, player: { x: 10, y: 7 }, tiles, enemies: [], inventory: { wood: 2, stone: 1, berry: 3, plank: 0, torch: 0 }, selected: 'wood', health: 100, hunger: 100, placed: 0, mined: 0, day: 1, startedAt: Date.now(), lastTick: Date.now(), lastSpawn: Date.now(), lastDamage: 0 };
}

function loadWorld() {
  const saved = profile ? readJson<WorldState>(`${WORLD_KEY}:${profile.nickname}`) : null;
  world = saved && saved.tiles?.length === HEIGHT ? saved : createWorld();
  world.enemies ??= [];
  world.lastTick = performance.now();
  world.lastSpawn ??= Date.now();
  world.lastDamage ??= 0;
}
function saveWorld(message = '월드를 저장했습니다.') { if (!profile) return; saveJson(`${WORLD_KEY}:${profile.nickname}`, world); $('#save-state').textContent = 'SAVED JUST NOW'; showToast(message); window.setTimeout(() => { $('#save-state').textContent = 'AUTO SAVED'; }, 1700); }
function setProfile(next: Profile) { profile = next; saveJson(PROFILE_KEY, next); $('#session-name').textContent = next.nickname.toUpperCase(); $('#session-avatar').className = `avatar avatar-${next.avatar}`; $('#session-chip').classList.remove('hidden'); }
function enterWorld() { if (!profile) return; loadWorld(); loginScreen.classList.add('hidden'); gameScreen.classList.remove('hidden'); renderInventory(); updateHud(); showToast(`${profile.nickname}님, 해가 지기 전에 준비하세요.`); }
function logout() { saveWorld(); profile = null; localStorage.removeItem(PROFILE_KEY); gameScreen.classList.add('hidden'); loginScreen.classList.remove('hidden'); $('#session-chip').classList.add('hidden'); nicknameInput.value = ''; nicknameInput.focus(); }

function renderInventory() {
  $('#inventory').innerHTML = (Object.keys(RESOURCE_INFO) as Resource[]).map((resource, index) => `
    <button class="inventory-slot ${world.selected === resource ? 'selected' : ''}" data-resource="${resource}" type="button"><span class="slot-key">${index + 1}</span><i style="--item-color:${RESOURCE_INFO[resource].color}">${RESOURCE_INFO[resource].icon}</i><strong>${world.inventory[resource]}</strong><small>${RESOURCE_INFO[resource].label}</small></button>
  `).join('');
  $('#inventory').querySelectorAll<HTMLButtonElement>('.inventory-slot').forEach((button) => button.addEventListener('click', () => { world.selected = button.dataset.resource as Resource; renderInventory(); showToast(`${RESOURCE_INFO[world.selected].label} 선택`); }));
}

function updateHud() {
  $('#health-value').textContent = String(Math.round(world.health)); $('#hunger-value').textContent = String(Math.round(world.hunger));
  $('#health-fill').style.width = `${Math.max(0, world.health)}%`; $('#hunger-fill').style.width = `${Math.max(0, world.hunger)}%`;
  $('#placed-count')?.setAttribute('data-value', String(world.placed));
  const mission = Math.min(3, world.placed); $('#mission-count').textContent = `${mission} / 3`; $('#mission-fill').style.width = `${mission / 3 * 100}%`;
  if (mission >= 3) { $('#mission-title').textContent = '첫 번째 쉼터 완성'; $('#mission-copy').textContent = '밤이 와도 괜찮습니다. 이제 탐험을 시작하세요.'; }
  const danger = world.enemies.length > 0; $('#danger-label').textContent = danger ? 'DANGER' : 'SAFE'; $('#danger-label').classList.toggle('danger', danger);
  $('#survival-tip').textContent = world.hunger < 35 ? '열매를 먹어 허기를 회복하세요.' : danger ? '슬라임이 가까워요. J로 공격하세요.' : '해가 지기 전에 나무를 모으세요.';
}

function project(x: number, y: number, height = 0) { return { x: canvas.width / 2 + (x - y) * TILE_W / 2, y: 111 + (x + y) * TILE_H / 2 - height * 15 }; }
function diamond(x: number, y: number, color: string) { ctx.beginPath(); ctx.moveTo(x, y - TILE_H / 2); ctx.lineTo(x + TILE_W / 2, y); ctx.lineTo(x, y + TILE_H / 2); ctx.lineTo(x - TILE_W / 2, y); ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = 'rgba(21,52,52,.52)'; ctx.stroke(); }
function colors(terrain: Terrain) { return ({ grass: ['#79b66c', '#50855b'], sand: ['#e3bd6d', '#b78c53'], water: ['#5cb6ca', '#3b8ba3'] })[terrain]; }

function drawTile(x: number, y: number, tile: Tile) {
  const pos = project(x, y, tile.height); const shade = colors(tile.terrain);
  if (tile.height > 0) { ctx.fillStyle = shade[1]; ctx.beginPath(); ctx.moveTo(pos.x - TILE_W / 2, pos.y); ctx.lineTo(pos.x, pos.y + TILE_H / 2); ctx.lineTo(pos.x, pos.y + TILE_H / 2 + tile.height * 15); ctx.lineTo(pos.x - TILE_W / 2, pos.y + tile.height * 15); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(pos.x, pos.y + TILE_H / 2); ctx.lineTo(pos.x + TILE_W / 2, pos.y); ctx.lineTo(pos.x + TILE_W / 2, pos.y + tile.height * 15); ctx.lineTo(pos.x, pos.y + TILE_H / 2 + tile.height * 15); ctx.closePath(); ctx.fill(); }
  diamond(pos.x, pos.y, shade[0]);
  if (tile.built) drawBuilt(pos.x, pos.y - tile.height * 15, tile.built);
  if (tile.resource === 'tree') { ctx.fillStyle = '#684532'; ctx.fillRect(pos.x - 4, pos.y - 26, 8, 26); ctx.fillStyle = '#2d7653'; ctx.beginPath(); ctx.arc(pos.x, pos.y - 35, 17, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#53a363'; ctx.beginPath(); ctx.arc(pos.x - 9, pos.y - 39, 10, 0, Math.PI * 2); ctx.fill(); }
  if (tile.resource === 'rock') { ctx.fillStyle = '#77868b'; ctx.beginPath(); ctx.moveTo(pos.x - 15, pos.y - 4); ctx.lineTo(pos.x - 6, pos.y - 19); ctx.lineTo(pos.x + 11, pos.y - 16); ctx.lineTo(pos.x + 15, pos.y - 4); ctx.closePath(); ctx.fill(); }
  if (tile.resource === 'berry') { ctx.fillStyle = '#367d54'; ctx.beginPath(); ctx.arc(pos.x, pos.y - 13, 14, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#e7839b'; ctx.beginPath(); ctx.arc(pos.x - 7, pos.y - 14, 3, 0, Math.PI * 2); ctx.arc(pos.x + 4, pos.y - 18, 3, 0, Math.PI * 2); ctx.fill(); }
}
function drawBuilt(x: number, y: number, built: Resource) { const color = built === 'stone' ? '#aab2ad' : built === 'torch' ? '#efab52' : built === 'plank' ? '#d7a35e' : '#b8794d'; ctx.fillStyle = color; ctx.fillRect(x - 12, y - 22, 24, 22); ctx.fillStyle = 'rgba(255,255,255,.17)'; ctx.fillRect(x - 9, y - 18, 7, 4); if (built === 'torch') { ctx.fillStyle = '#ffd272'; ctx.beginPath(); ctx.arc(x, y - 31, 7, 0, Math.PI * 2); ctx.fill(); } }

function drawPlayer() { const pos = project(world.player.x, world.player.y, world.tiles[world.player.y][world.player.x].height); ctx.fillStyle = 'rgba(20,34,35,.3)'; ctx.beginPath(); ctx.ellipse(pos.x, pos.y + 5, 17, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#e7bd97'; ctx.fillRect(pos.x - 8, pos.y - 34, 16, 15); ctx.fillStyle = profile?.avatar === 'berry' ? '#df7396' : profile?.avatar === 'sky' ? '#6bc1d4' : profile?.avatar === 'moss' ? '#aaca68' : '#e5a753'; ctx.fillRect(pos.x - 11, pos.y - 19, 22, 19); ctx.fillStyle = '#273334'; ctx.fillRect(pos.x - 6, pos.y - 29, 3, 3); ctx.fillRect(pos.x + 4, pos.y - 29, 3, 3); }
function drawEnemy(enemy: Enemy, now: number) { const pos = project(enemy.x, enemy.y, world.tiles[enemy.y][enemy.x].height); const bob = Math.sin(now / 160 + enemy.wobble) * 2; ctx.fillStyle = 'rgba(20,34,35,.3)'; ctx.beginPath(); ctx.ellipse(pos.x, pos.y + 3, 16, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#9b78c7'; ctx.fillRect(pos.x - 13, pos.y - 23 + bob, 26, 21); ctx.fillStyle = '#e8d5ff'; ctx.fillRect(pos.x - 7, pos.y - 17 + bob, 4, 4); ctx.fillRect(pos.x + 4, pos.y - 17 + bob, 4, 4); }

function isNight(now: number) { return ((now - world.startedAt) / 70000) % 1 > .58; }
function drawWorld(now: number) {
  const phase = ((now - world.startedAt) / 70000) % 1; const night = phase > .58; const daylight = Math.max(0, Math.round(50 + Math.sin(phase * Math.PI * 2) * 46));
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height); sky.addColorStop(0, night ? '#18243b' : '#8bc8c0'); sky.addColorStop(1, night ? '#101822' : '#d2bd73'); ctx.fillStyle = sky; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = night ? '#dbe7ff' : '#f4c96f'; ctx.beginPath(); ctx.arc(night ? 820 : 105, night ? 73 : 77, 25, 0, Math.PI * 2); ctx.fill();
  if (night) { ctx.fillStyle = 'rgba(255,255,255,.65)'; for (let i = 0; i < 20; i += 1) { const sx = (i * 83) % canvas.width; const sy = 28 + (i * 41) % 130; ctx.fillRect(sx, sy, 2, 2); } }
  for (let sum = 0; sum <= WIDTH + HEIGHT - 2; sum += 1) for (let y = 0; y < HEIGHT; y += 1) { const x = sum - y; if (x >= 0 && x < WIDTH) drawTile(x, y, world.tiles[y][x]); }
  for (const enemy of world.enemies) drawEnemy(enemy, now); drawPlayer();
  $('#world-time').textContent = night ? 'NIGHTFALL' : 'DAYLIGHT'; $('#cycle-value').textContent = `${daylight}%`; $('#cycle-fill').style.width = `${daylight}%`; $('#day-label').textContent = `DAY ${String(world.day).padStart(2, '0')}`;
  if (now - lastHudUpdate > 250) { updateHud(); lastHudUpdate = now; }
  updateSurvival(now, night); requestAnimationFrame(drawWorld);
}

function updateSurvival(now: number, night: boolean) {
  const seconds = Math.min(2, (now - world.lastTick) / 1000); if (seconds < .8) return; world.lastTick = now; world.hunger = Math.max(0, world.hunger - seconds * .9); if (world.hunger <= 0) world.health = Math.max(0, world.health - seconds * 2);
  const currentDay = Math.floor((now - world.startedAt) / 70000) + 1; if (currentDay > world.day) { world.day = currentDay; showToast(`DAY ${world.day}: 새로운 아침이 밝았습니다.`); }
  if (!night) { world.enemies = []; return; }
  if (now - world.lastSpawn > 8500 && world.enemies.length < 4) { const side = Math.floor(Math.random() * 4); world.enemies.push({ x: side === 0 ? 2 : side === 1 ? WIDTH - 3 : 4 + Math.floor(Math.random() * 12), y: side === 2 ? 2 : side === 3 ? HEIGHT - 3 : 4 + Math.floor(Math.random() * 7), hp: 1, wobble: Math.random() * 5 }); world.lastSpawn = now; showToast('밤의 슬라임이 섬에 나타났습니다.'); }
  if (now - world.lastDamage > 1200) for (const enemy of world.enemies) if (Math.abs(enemy.x - world.player.x) + Math.abs(enemy.y - world.player.y) <= 1) { world.health = Math.max(0, world.health - 8); world.lastDamage = now; showToast('슬라임에게 공격받았습니다!'); }
  if (world.health <= 0) { world.health = 55; world.hunger = 55; world.player = { x: 10, y: 7 }; world.enemies = []; showToast('쓰러졌지만 광장에서 다시 일어났습니다.'); }
}

function tileFromEvent(event: MouseEvent) { const rect = canvas.getBoundingClientRect(); const px = (event.clientX - rect.left) * canvas.width / rect.width; const py = (event.clientY - rect.top) * canvas.height / rect.height; const dx = (px - canvas.width / 2) / (TILE_W / 2); const dy = (py - 111) / (TILE_H / 2); const x = Math.round((dx + dy) / 2); const y = Math.round((dy - dx) / 2); return x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT ? { x, y } : null; }
function reachable(x: number, y: number) { return Math.abs(x - world.player.x) + Math.abs(y - world.player.y) <= 4; }
function place(x: number, y: number) { if (!reachable(x, y)) { showToast('너무 멀어요. 가까이 이동하세요.'); return; } const tile = world.tiles[y][x]; if (tile.terrain === 'water' || world.selected === 'berry') { showToast('이곳에는 놓을 수 없는 아이템입니다.'); return; } if (world.inventory[world.selected] <= 0) { showToast('가방에 아이템이 없습니다.'); return; } tile.built = world.selected; tile.resource = null; world.inventory[world.selected] -= 1; world.placed += 1; renderInventory(); updateHud(); showToast(`${RESOURCE_INFO[world.selected].label}을(를) 놓았습니다.`); }
function gather(x: number, y: number) { if (!reachable(x, y)) { showToast('조금 더 가까이 가세요.'); return; } const tile = world.tiles[y][x]; if (tile.resource) { const reward: Resource = tile.resource === 'tree' ? 'wood' : tile.resource === 'rock' ? 'stone' : 'berry'; world.inventory[reward] += 1; tile.resource = null; world.mined += 1; renderInventory(); showToast(`${RESOURCE_INFO[reward].label} +1`); return; } if (tile.built) { world.inventory[tile.built] += 1; tile.built = null; world.mined += 1; renderInventory(); showToast('놓았던 블록을 회수했습니다.'); return; } showToast('여기에는 캘 자원이 없습니다.'); }
function move(dx: number, dy: number) { const x = Math.max(0, Math.min(WIDTH - 1, world.player.x + dx)); const y = Math.max(0, Math.min(HEIGHT - 1, world.player.y + dy)); if (world.tiles[y][x].terrain === 'water') { showToast('물이 깊어서 건널 수 없습니다.'); return; } world.player = { x, y }; }
function attack() { const target = world.enemies.find((enemy) => Math.abs(enemy.x - world.player.x) + Math.abs(enemy.y - world.player.y) <= 2); if (!target) { showToast('공격할 대상이 없습니다.'); return; } world.enemies = world.enemies.filter((enemy) => enemy !== target); world.inventory.stone += 1; renderInventory(); showToast('슬라임을 처치했습니다. 돌 +1'); }
function craft(kind: 'plank' | 'torch' | 'berry') { if (kind === 'berry') { if (world.inventory.berry <= 0) { showToast('먹을 열매가 없습니다.'); return; } world.inventory.berry -= 1; world.hunger = Math.min(100, world.hunger + 25); renderInventory(); updateHud(); showToast('열매를 먹었습니다. 허기 +25'); return; } if (kind === 'plank' && world.inventory.wood >= 1) { world.inventory.wood -= 1; world.inventory.plank += 4; } else if (kind === 'torch' && world.inventory.wood >= 1 && world.inventory.stone >= 1) { world.inventory.wood -= 1; world.inventory.stone -= 1; world.inventory.torch += 3; } else { showToast('재료가 부족합니다.'); return; } renderInventory(); showToast(kind === 'plank' ? '나무 판자 ×4 제작' : '횃불 ×3 제작'); }

loginForm.addEventListener('submit', (event) => { event.preventDefault(); const nickname = nicknameInput.value.trim(); if (nickname.length < 2) { showToast('닉네임을 2자 이상 입력해주세요.'); return; } setProfile({ nickname, avatar: 'sun' }); enterWorld(); });
$('#logout-button').addEventListener('click', logout); $('#save-button').addEventListener('click', () => saveWorld());
$('#new-world-button').addEventListener('click', () => { if (!window.confirm('현재 섬을 저장하고 새 섬을 만들까요?')) return; saveWorld(); world = createWorld(); renderInventory(); updateHud(); showToast('새로운 섬이 생성되었습니다.'); });
document.querySelectorAll<HTMLButtonElement>('.craft-button').forEach((button) => button.addEventListener('click', () => craft(button.dataset.craft as 'plank' | 'torch' | 'berry')));
canvas.addEventListener('click', (event) => { const tile = tileFromEvent(event); if (tile) place(tile.x, tile.y); }); canvas.addEventListener('contextmenu', (event) => { event.preventDefault(); const tile = tileFromEvent(event); if (tile) gather(tile.x, tile.y); });
document.addEventListener('keydown', (event) => { if (event.ctrlKey && event.key.toLowerCase() === 's') { event.preventDefault(); saveWorld(); return; } if (gameScreen.classList.contains('hidden')) return; const key = event.key.toLowerCase(); const movement: Record<string, [number, number]> = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] }; if (movement[key]) { event.preventDefault(); move(...movement[key]); } if (/^[1-5]$/.test(key)) { const item = (Object.keys(RESOURCE_INFO) as Resource[])[Number(key) - 1]; if (item) { world.selected = item; renderInventory(); } } if (key === 'j') attack(); if (key === 'q') craft('plank'); if (key === 'e') craft('torch'); if (event.code === 'Space') { event.preventDefault(); craft('berry'); } });

world = createWorld(); if (profile) { setProfile(profile); enterWorld(); } else { nicknameInput.focus(); } requestAnimationFrame(drawWorld);
