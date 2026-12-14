// Ember Banner — a turn-based tactics campaign in three battles.
// State machine, turn flow, combat resolution and animation sequencing.

import { BATTLES, CLASSES, HEROES } from './config.js';
import { dangerTiles, key, movementRange, terrainAt, unitAt } from './board.js';
import { combatForecast, healForecast, planEnemyMove, targetsFrom } from './combat.js';
import { makeRng } from './random.js';
import { isMuted, setMuted, sfx } from './audio.js';
import { draw } from './render.js';
import { attachInput } from './input.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const rng = makeRng(seed);

export const state = {
  screen: 'title',            // title | howto | battle
  paused: false,
  phase: 'player',            // player | enemy | over
  battleIdx: 0,
  map: BATTLES[0].map,
  units: [],
  turn: 1,
  selected: null,
  inspected: null,
  moveTiles: null,
  pending: null,              // { unit, fromX, fromY, moved } after moving, before acting
  targets: { foes: [], allies: [] },
  forecast: null,             // { attacker, defender, data } or { heal, target, amount }
  cursor: { x: 1, y: 4 },
  hover: null,
  log: [],
  score: 0,
  kills: 0,
  losses: 0,
  result: null,               // { won, campaign, title, lines }
  banner: null,               // { text, sub, t, dur, color }
  fx: [],
  anims: [],
  busy: false,
  dangerOn: false,
  danger: new Set(),
  shake: 0,
  time: 0,
  frozen: false,
  best: Number(localStorage.getItem('ember-banner-best') || 0),
  heroes: {},                 // persistent campaign record per hero id
};

let uid = 1;
function makeUnit(side, cls, x, y, heroDef = null) {
  const c = CLASSES[cls];
  const rec = heroDef ? state.heroes[heroDef.id] : null;
  const level = rec ? rec.level : 1;
  const bonus = level - 1;
  return {
    uid: uid++, side, cls,
    id: heroDef ? heroDef.id : cls + '-' + uid,
    name: heroDef ? heroDef.name : c.name,
    color: heroDef ? heroDef.color : '#ff7a6b',
    x, y, rx: x, ry: y,
    maxHp: c.hp + bonus * 3,
    hp: c.hp + bonus * 3,
    atk: c.atk + bonus, def: c.def + Math.floor(bonus / 2),
    move: c.move, minR: c.minR, maxR: c.maxR,
    weapon: c.weapon, magic: !!c.magic, healer: !!c.healer, boss: !!c.boss,
    level, exp: rec ? rec.exp : 0,
    acted: false, movedTiles: 0, flash: 0, dead: false,
  };
}

export function logLine(text, color = '#cfd8e6') {
  state.log.unshift({ text, color });
  state.log = state.log.slice(0, 7);
}

function banner(text, sub, color = '#ffd98a', dur = 1.6) {
  state.banner = { text, sub, color, t: 0, dur };
}

function fxText(x, y, text, color, big = false) {
  state.fx.push({ kind: 'text', x, y, text, color, big, t: 0, dur: 1.15 });
}
function fxBurst(x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, sp = 0.6 + rng() * 1.8;
    state.fx.push({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.6,
                    color, t: 0, dur: 0.55 + rng() * 0.4 });
  }
}

// ---- animation queue -------------------------------------------------------
function animate(dur, update, done) {
  return new Promise((resolve) => {
    state.anims.push({ dur, t: 0, update, done: () => { if (done) done(); resolve(); } });
  });
}
const wait = (dur) => animate(dur, () => {});
const ease = (k) => k * k * (3 - 2 * k);

async function animateMove(unit, path) {
  if (path.length < 2) return;
  sfx.move();
  for (let i = 1; i < path.length; i++) {
    const [x0, y0] = path[i - 1], [x1, y1] = path[i];
    await animate(0.13, (k) => {
      unit.rx = x0 + (x1 - x0) * ease(k);
      unit.ry = y0 + (y1 - y0) * ease(k) - Math.sin(k * Math.PI) * 0.12;
    });
  }
  unit.rx = unit.x; unit.ry = unit.y;
}

async function animateStrike(attacker, defender) {
  const dx = defender.x - attacker.x, dy = defender.y - attacker.y;
  const dist = Math.max(1, Math.abs(dx) + Math.abs(dy));
  if (dist === 1) {
    await animate(0.16, (k) => {
      const s = Math.sin(k * Math.PI) * 0.42;
      attacker.rx = attacker.x + (dx / dist) * s;
      attacker.ry = attacker.y + (dy / dist) * s;
    });
    attacker.rx = attacker.x; attacker.ry = attacker.y;
  } else {
    state.fx.push({ kind: 'projectile', x0: attacker.x, y0: attacker.y,
                    x1: defender.x, y1: defender.y,
                    color: attacker.magic ? '#ffb35c' : '#e8eef7', t: 0, dur: 0.34 });
    await wait(0.36);
  }
}

// ---- campaign flow ---------------------------------------------------------
export function newCampaign() {
  state.heroes = {};
  for (const h of HEROES) state.heroes[h.id] = { level: 1, exp: 0, hpFrac: 1 };
  state.score = 0; state.kills = 0; state.losses = 0;
  startBattle(0);
}

export function startBattle(idx) {
  const battle = BATTLES[idx];
  state.battleIdx = idx;
  state.map = battle.map;
  state.turn = 1;
  state.phase = 'player';
  state.screen = 'battle';
  state.started = true;
  state.paused = false;
  state.result = null;
  state.selected = null; state.inspected = null;
  state.moveTiles = null; state.pending = null;
  state.targets = { foes: [], allies: [] };
  state.forecast = null;
  state.log = [];
  state.units = [];
  HEROES.forEach((h, i) => {
    const [x, y] = battle.heroes[i];
    const u = makeUnit('player', h.cls, x, y, h);
    const rec = state.heroes[h.id];
    if (rec) u.hp = Math.max(1, Math.round(u.maxHp * Math.min(1, rec.hpFrac + 0.5)));
    state.units.push(u);
  });
  for (const f of battle.foes) state.units.push(makeUnit('enemy', f.cls, f.x, f.y));
  state.cursor = { x: battle.heroes[0][0], y: battle.heroes[0][1] };
  refreshDanger();
  banner(battle.name, battle.objective + '  ·  Turn 1 — Player Phase');
  logLine(battle.objective + '. Select a hero to move.', '#ffd98a');
  const el = document.getElementById('status');
  if (el) el.textContent = battle.name + '. ' + battle.objective;
}

function saveHeroes() {
  for (const u of state.units) {
    if (u.side !== 'player') continue;
    state.heroes[u.id] = {
      level: u.level, exp: u.exp,
      hpFrac: u.hp > 0 ? u.hp / u.maxHp : 0.5,
    };
  }
}

function refreshDanger() {
  state.danger = state.dangerOn ? dangerTiles(state.map, state.units, 'player') : new Set();
}

function checkBattleEnd() {
  const heroesAlive = state.units.some((u) => u.side === 'player' && u.hp > 0);
  const foesAlive = state.units.some((u) => u.side === 'enemy' && u.hp > 0);
  const boss = state.units.find((u) => u.boss);
  const bossDown = boss && boss.hp <= 0;
  if (heroesAlive && foesAlive && !bossDown) return false;
  state.phase = 'over';
  state.selected = null; state.moveTiles = null; state.pending = null;
  state.targets = { foes: [], allies: [] }; state.forecast = null;
  saveHeroes();
  const battle = BATTLES[state.battleIdx];
  if (!heroesAlive) {
    sfx.defeat();
    state.result = { won: false, campaign: false, title: 'The banner falls',
      lines: ['Your company is routed on turn ' + state.turn + '.',
              'Score ' + state.score + ' · Foes felled ' + state.kills] };
  } else {
    const parBonus = Math.max(0, (battle.par - state.turn + 1)) * 60;
    const hpBonus = state.units.filter((u) => u.side === 'player')
      .reduce((s, u) => s + Math.max(0, u.hp), 0) * 2;
    state.score += 500 + parBonus + hpBonus;
    const last = state.battleIdx === BATTLES.length - 1;
    sfx.victory();
    if (last && state.score > state.best) {
      state.best = state.score;
      localStorage.setItem('ember-banner-best', String(state.best));
    }
    state.result = {
      won: true, campaign: last,
      title: last ? 'The Ember Keep is yours' : battle.name.split('—')[1].trim() + ' — won',
      lines: [
        'Cleared in ' + state.turn + ' turns (par ' + battle.par + ')',
        'Battle bonus 500 · Speed +' + parBonus + ' · Survivors +' + hpBonus,
        'Score ' + state.score + ' · Foes felled ' + state.kills +
          ' · Heroes fallen ' + state.losses,
        last ? 'Best campaign score ' + state.best : 'Wounded heroes recover half their strength.',
      ],
    };
  }
  return true;
}

// ---- experience ------------------------------------------------------------
function gainExp(unit, amount) {
  if (unit.side !== 'player' || unit.hp <= 0) return;
  unit.exp += amount;
  while (unit.exp >= 100) {
    unit.exp -= 100;
    unit.level += 1;
    unit.maxHp += 3; unit.hp = Math.min(unit.maxHp, unit.hp + 6);
    unit.atk += 1;
    if (unit.level % 2 === 0) unit.def += 1;
    fxText(unit.x, unit.y - 0.6, 'LEVEL UP!', '#ffd98a', true);
    fxBurst(unit.x, unit.y, '#ffd98a', 20);
    sfx.levelup();
    logLine(unit.name + ' reaches level ' + unit.level + '!', '#ffd98a');
  }
}

// ---- combat resolution -----------------------------------------------------
async function resolveStrike(attacker, defender, moved) {
  const f = combatForecast(state.map, attacker, attacker.x, attacker.y, moved, defender).strike;
  if (attacker.weapon === 'bow') sfx.bow();
  else if (attacker.magic) sfx.magic();
  else sfx.sword();
  await animateStrike(attacker, defender);
  const roll = rng() * 100;
  if (roll >= f.hit) {
    fxText(defender.x, defender.y - 0.5, 'MISS', '#b9c6da');
    sfx.miss();
    logLine(attacker.name + ' misses ' + defender.name + '.');
    gainExp(attacker, 6);
    return false;
  }
  const crit = rng() * 100 < f.crit;
  const damage = crit ? Math.ceil(f.damage * 1.5) : f.damage;
  defender.hp = Math.max(0, defender.hp - damage);
  defender.flash = 0.35;
  state.shake = crit ? 0.35 : 0.18;
  fxText(defender.x, defender.y - 0.5, (crit ? 'CRIT ' : '') + '-' + damage,
         crit ? '#ffd166' : '#ff8a7a', crit);
  fxBurst(defender.x, defender.y, crit ? '#ffd166' : '#ff7a6b', crit ? 22 : 13);
  if (crit) sfx.crit(); else sfx.hurt();
  logLine(attacker.name + (f.charge ? ' charges' : '') + ' hits ' + defender.name +
          ' for ' + damage + (crit ? ' (critical!)' : '') + '.',
          attacker.side === 'player' ? '#a8e6b0' : '#ffab9e');
  if (defender.hp <= 0) {
    defender.dead = true;
    fxBurst(defender.x, defender.y, '#e8eef7', 26);
    sfx.death();
    logLine(defender.name + ' falls!', '#ffd98a');
    if (defender.side === 'enemy') { state.kills += 1; state.score += defender.boss ? 400 : 100; }
    else state.losses += 1;
    gainExp(attacker, defender.boss ? 80 : 42);
  } else {
    gainExp(attacker, 14);
  }
  await wait(0.34);
  return true;
}

async function resolveCombat(attacker, defender, moved) {
  await resolveStrike(attacker, defender, moved);
  if (defender.hp > 0 && attacker.hp > 0) {
    const { counter } = combatForecast(state.map, attacker, attacker.x, attacker.y, moved, defender);
    if (counter) {
      logLine(defender.name + ' counterattacks!');
      await resolveStrike(defender, attacker, 0);
    }
  }
  refreshDanger();
}

// ---- player actions --------------------------------------------------------
export function selectUnit(unit) {
  state.selected = unit;
  state.inspected = null;
  state.forecast = null;
  state.moveTiles = movementRange(state.map, state.units, unit);
  state.targets = targetsFrom(state.map, state.units, unit, unit.x, unit.y);
  sfx.select();
}

export function clearSelection() {
  state.selected = null;
  state.moveTiles = null;
  state.targets = { foes: [], allies: [] };
  state.forecast = null;
}

function finishUnit(unit) {
  unit.acted = true;
  state.pending = null;
  clearSelection();
  refreshDanger();
  if (checkBattleEnd()) return;
  const remaining = state.units.filter((u) => u.side === 'player' && u.hp > 0 && !u.acted);
  if (!remaining.length) {
    logLine('All heroes have acted.', '#ffd98a');
  } else {
    state.cursor = { x: remaining[0].x, y: remaining[0].y };
  }
}

async function moveSelectedTo(tile) {
  const unit = state.selected;
  const fromX = unit.x, fromY = unit.y;
  const moved = tile.path.length - 1;
  state.busy = true;
  state.moveTiles = null;
  unit.x = tile.x; unit.y = tile.y;
  await animateMove(unit, tile.path);
  unit.movedTiles = moved;
  state.pending = { unit, fromX, fromY, moved };
  state.targets = targetsFrom(state.map, state.units, unit, unit.x, unit.y);
  state.busy = false;
  const ground = terrainAt(state.map, unit.x, unit.y);
  if (ground) logLine(unit.name + ' moves to ' + ground.name.toLowerCase() +
    (state.targets.foes.length ? ' — choose a target, or Wait.' : ' — Wait to end the turn.'));
}

export async function playerAttack(defender) {
  const unit = state.pending ? state.pending.unit : state.selected;
  if (!unit || state.busy) return;
  const moved = state.pending ? state.pending.moved : 0;
  state.busy = true;
  state.forecast = null;
  await resolveCombat(unit, defender, moved);
  state.busy = false;
  finishUnit(unit);
}

export async function playerHeal(target) {
  const unit = state.pending ? state.pending.unit : state.selected;
  if (!unit || state.busy) return;
  state.busy = true;
  state.forecast = null;
  const amount = healForecast(target);
  sfx.heal();
  fxBurst(target.x, target.y, '#a8ffc9', 18);
  fxText(target.x, target.y - 0.5, '+' + amount, '#a8ffc9', true);
  target.hp = Math.min(target.maxHp, target.hp + amount);
  logLine(unit.name + ' mends ' + target.name + ' for ' + amount + ' HP.', '#a8ffc9');
  gainExp(unit, 18);
  await wait(0.45);
  state.busy = false;
  finishUnit(unit);
}

export function playerWait() {
  const unit = state.pending ? state.pending.unit : state.selected;
  if (!unit || state.busy) return;
  logLine(unit.name + ' waits.');
  finishUnit(unit);
}

export async function undoMove() {
  if (!state.pending || state.busy) return;
  const { unit, fromX, fromY } = state.pending;
  state.pending = null;
  state.busy = true;
  unit.x = fromX; unit.y = fromY;
  await animate(0.18, (k) => { unit.rx = unit.rx + (fromX - unit.rx) * k; unit.ry = unit.ry + (fromY - unit.ry) * k; });
  unit.rx = fromX; unit.ry = fromY;
  state.busy = false;
  selectUnit(unit);
  logLine(unit.name + ' takes the move back.');
}

// ---- enemy phase -----------------------------------------------------------
export async function endPlayerPhase() {
  if (state.phase !== 'player' || state.busy) return;
  clearSelection();
  state.pending = null;
  state.phase = 'enemy';
  state.busy = true;
  banner('Enemy Phase', 'Turn ' + state.turn + ' — the foe moves', '#ff9a8a', 1.2);
  sfx.enemyPhase();
  await wait(0.85);
  const foes = state.units.filter((u) => u.side === 'enemy' && u.hp > 0)
    .sort((a, b) => (b.boss ? 1 : 0) - (a.boss ? 1 : 0));
  for (const foe of foes) {
    if (foe.hp <= 0 || state.phase === 'over') continue;
    if (!state.units.some((u) => u.side === 'player' && u.hp > 0)) break;
    const plan = planEnemyMove(state.map, state.units, foe);
    if (!plan || !plan.dest) continue;
    state.inspected = foe;
    state.cursor = { x: foe.x, y: foe.y };
    if (plan.dest.x !== foe.x || plan.dest.y !== foe.y) {
      foe.x = plan.dest.x; foe.y = plan.dest.y;
      await animateMove(foe, plan.dest.path);
      foe.movedTiles = plan.dest.path.length - 1;
    }
    if (plan.kind === 'attack' && plan.target && plan.target.hp > 0) {
      await resolveCombat(foe, plan.target, foe.movedTiles);
    }
    foe.acted = true;
    if (checkBattleEnd()) { state.busy = false; return; }
    await wait(0.16);
  }
  state.inspected = null;
  state.busy = false;
  if (checkBattleEnd()) return;
  // New player turn: forts mend, everyone refreshes.
  state.turn += 1;
  state.phase = 'player';
  for (const u of state.units) {
    u.acted = false; u.movedTiles = 0;
    if (u.hp > 0) {
      const ground = terrainAt(state.map, u.x, u.y);
      if (ground && ground.heal && u.hp < u.maxHp) {
        const amount = Math.min(ground.heal, u.maxHp - u.hp);
        u.hp += amount;
        fxText(u.x, u.y - 0.5, '+' + amount, '#a8ffc9');
        logLine(u.name + ' recovers ' + amount + ' HP on the fort.', '#a8ffc9');
      }
    }
  }
  refreshDanger();
  banner('Player Phase', 'Turn ' + state.turn + ' — your move', '#ffd98a', 1.2);
  sfx.phase();
  const first = state.units.find((u) => u.side === 'player' && u.hp > 0);
  if (first) state.cursor = { x: first.x, y: first.y };
}

// ---- tile interaction (mouse, touch and keyboard share this) ---------------
export function activateTile(x, y) {
  if (state.screen !== 'battle' || state.paused || state.busy || state.phase !== 'player') return;
  state.cursor = { x, y };
  const occ = unitAt(state.units, x, y);

  if (state.pending) {
    const unit = state.pending.unit;
    if (occ && state.targets.foes.includes(occ)) { playerAttack(occ); return; }
    if (occ && state.targets.allies.includes(occ)) { playerHeal(occ); return; }
    if (occ === unit) { playerWait(); return; }
    sfx.deny();
    logLine('Choose a highlighted target, Wait (Space), or Undo (Z).', '#ffab9e');
    return;
  }

  if (state.selected) {
    const unit = state.selected;
    if (occ && state.targets.foes.includes(occ)) { playerAttack(occ); return; }
    if (occ && state.targets.allies.includes(occ)) { playerHeal(occ); return; }
    const tile = state.moveTiles && state.moveTiles.get(key(x, y));
    if (tile && (x !== unit.x || y !== unit.y)) { moveSelectedTo(tile); return; }
    if (occ === unit) { playerWait(); return; }
  }

  if (occ && occ.side === 'player' && !occ.acted) { selectUnit(occ); return; }
  if (occ) {
    state.inspected = occ;
    clearSelection();
    sfx.select();
    return;
  }
  clearSelection();
  state.inspected = null;
}

export function hoverTile(x, y) {
  state.hover = { x, y };
  state.forecast = null;
  if (state.screen !== 'battle' || state.busy || state.phase !== 'player') return;
  const unit = state.pending ? state.pending.unit : state.selected;
  if (!unit) return;
  const occ = unitAt(state.units, x, y);
  if (!occ) return;
  if (state.targets.foes.includes(occ)) {
    const moved = state.pending ? state.pending.moved : 0;
    state.forecast = { kind: 'attack', attacker: unit, defender: occ,
                       data: combatForecast(state.map, unit, unit.x, unit.y, moved, occ) };
  } else if (state.targets.allies.includes(occ)) {
    state.forecast = { kind: 'heal', attacker: unit, defender: occ, amount: healForecast(occ) };
  }
}

export function cycleUnit() {
  if (state.phase !== 'player' || state.busy || state.pending) return;
  const ready = state.units.filter((u) => u.side === 'player' && u.hp > 0 && !u.acted);
  if (!ready.length) return;
  const i = state.selected ? ready.indexOf(state.selected) : -1;
  const next = ready[(i + 1) % ready.length];
  state.cursor = { x: next.x, y: next.y };
  selectUnit(next);
}

export function toggleDanger() {
  state.dangerOn = !state.dangerOn;
  refreshDanger();
  logLine(state.dangerOn ? 'Enemy danger zone shown (red).' : 'Danger zone hidden.');
}

export function toggleMute() {
  setMuted(!isMuted());
  return isMuted();
}

export function advanceResult() {
  if (!state.result) return;
  if (state.result.won && !state.result.campaign) startBattle(state.battleIdx + 1);
  else if (state.result.won && state.result.campaign) { state.screen = 'title'; state.result = null; }
  else startBattle(state.battleIdx);   // retry the lost battle, heroes restored
}

// ---- main loop -------------------------------------------------------------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = 1280 * dpr;
  canvas.height = 720 * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.frozen) {
    state.time += dt;
    if (state.banner) {
      state.banner.t += dt;
      if (state.banner.t > state.banner.dur) state.banner = null;
    }
    state.shake = Math.max(0, state.shake - dt);
    for (const u of state.units) u.flash = Math.max(0, u.flash - dt);
    for (const fx of state.fx) fx.t += dt;
    state.fx = state.fx.filter((fx) => fx.t < fx.dur);
    const anim = state.anims[0];
    if (anim) {
      anim.t += dt;
      anim.update(Math.min(1, anim.t / anim.dur));
      if (anim.t >= anim.dur) { state.anims.shift(); anim.done(); }
    }
  }
  draw(ctx, state);
  requestAnimationFrame(frame);
}

attachInput(canvas, state, {
  activateTile, hoverTile, cycleUnit, endPlayerPhase, playerWait, undoMove,
  toggleDanger, toggleMute, newCampaign, advanceResult, clearSelection,
  showHowto: () => { state.screen = 'howto'; },
  showTitle: () => { state.screen = 'title'; state.paused = false; },
  togglePause: () => { if (state.screen === 'battle' && !state.result) state.paused = !state.paused; },
});

// Staged scenes for screenshots (?shot=cover|title|enemy|victory&seed=1).
const shot = params.get('shot');
if (shot) applyShot(state, shot, { newCampaign, startBattle, selectUnit, hoverTile, logLine });
else { startBattle(0); state.screen = 'title'; state.started = false; state.banner = null; }

window.__game = { state, newCampaign, startBattle, activateTile, hoverTile,
                  endPlayerPhase, playerWait, undoMove, cycleUnit, advanceResult };
requestAnimationFrame(frame);
