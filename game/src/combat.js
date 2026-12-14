// Combat maths and the enemy AI's plan for its phase.

import { BASE_HIT, CRIT_CHANCE, HEAL_AMOUNT } from './config.js';
import { attackTiles, key, movementRange, terrainAt, unitAt } from './board.js';
import { clamp, manhattan } from './random.js';

// What one strike from `attacker` (standing at ax,ay, having moved `moved`
// tiles) would do to `defender`. Pure: used for forecasts and real strikes.
export function strikeForecast(map, attacker, ax, ay, moved, defender) {
  const ground = terrainAt(map, defender.x, defender.y);
  let atk = attacker.atk;
  if (attacker.cls === 'cavalier' || attacker.cls === 'raider') {
    if (moved >= 3) atk += 3;                       // charge
  }
  const terrainDef = attacker.magic ? 0 : (ground ? ground.def : 0);
  const damage = Math.max(1, atk - defender.def - terrainDef);
  const hit = clamp(BASE_HIT - (ground ? ground.evade : 0), 30, 100);
  return { damage, hit, crit: CRIT_CHANCE, charge: atk > attacker.atk };
}

export function canCounter(map, defender, attacker) {
  const d = manhattan(defender.x, defender.y, attacker.x, attacker.y);
  if (d < defender.minR || d > defender.maxR) return false;
  return attackTiles(map, defender, defender.x, defender.y)
    .some((t) => t.x === attacker.x && t.y === attacker.y);
}

// Full forecast shown before the player commits: strike + possible counter.
export function combatForecast(map, attacker, ax, ay, moved, defender) {
  const strike = strikeForecast(map, attacker, ax, ay, moved, defender);
  let counter = null;
  if (defender.hp > strike.damage) {
    const ghost = { ...attacker, x: ax, y: ay };
    if (canCounter(map, defender, ghost)) {
      counter = strikeForecast(map, defender, defender.x, defender.y, 0, ghost);
    }
  }
  return { strike, counter, lethal: defender.hp <= strike.damage };
}

export function healForecast(target) {
  return Math.min(HEAL_AMOUNT, target.maxHp - target.hp);
}

// ---- enemy AI -------------------------------------------------------------
// For one enemy, score every (destination, target) pair it can reach and pick
// the best: kills first, then expected damage, preferring soft targets and
// defensive ground, and never walking into a counter it cannot survive for
// a scratch. With no target in reach it advances on the nearest hero.
export function planEnemyMove(map, units, enemy) {
  const heroes = units.filter((u) => u.side === 'player' && u.hp > 0);
  if (!heroes.length) return null;
  const range = movementRange(map, units, enemy);
  let best = null;

  for (const tile of range.values()) {
    const ground = terrainAt(map, tile.x, tile.y);
    const groundBonus = (ground ? ground.def * 1.6 + ground.evade * 0.05 : 0);
    for (const hero of heroes) {
      const d = manhattan(tile.x, tile.y, hero.x, hero.y);
      if (d < enemy.minR || d > enemy.maxR) continue;
      if (!attackTiles(map, enemy, tile.x, tile.y).some((t) => t.x === hero.x && t.y === hero.y)) continue;
      const f = combatForecast(map, enemy, tile.x, tile.y, tile.path.length - 1, hero);
      let score = f.strike.damage * (f.strike.hit / 100) * 10;
      if (f.lethal) score += 400;
      score += (1 - hero.hp / hero.maxHp) * 60;          // finish the wounded
      if (hero.cls === 'cleric') score += 45;            // hunt the healer
      if (hero.cls === 'mage' || hero.cls === 'archer') score += 25;
      if (f.counter) {
        score -= f.counter.damage * (f.counter.hit / 100) * 6;
        if (enemy.hp <= f.counter.damage) score -= 260;  // suicidal trade
      }
      score += groundBonus;
      if (!best || score > best.score) {
        best = { score, dest: tile, target: hero, kind: 'attack' };
      }
    }
  }
  if (best) return best;

  // No attack in reach: advance toward the nearest hero, keeping to cover.
  const nearest = heroes.reduce((a, b) =>
    manhattan(enemy.x, enemy.y, a.x, a.y) <= manhattan(enemy.x, enemy.y, b.x, b.y) ? a : b);
  if (manhattan(enemy.x, enemy.y, nearest.x, nearest.y) > 9 && enemy.cls !== 'raider') {
    return { score: 0, dest: range.get(key(enemy.x, enemy.y)), target: null, kind: 'hold' };
  }
  let advance = null;
  for (const tile of range.values()) {
    const ground = terrainAt(map, tile.x, tile.y);
    const dist = Math.min(...heroes.map((h) => manhattan(tile.x, tile.y, h.x, h.y)));
    const score = -dist * 10 + (ground ? ground.def * 2 + ground.evade * 0.06 : 0);
    if (!advance || score > advance.score) advance = { score, dest: tile, target: null, kind: 'advance' };
  }
  return advance;
}

// Tiles `unit` could strike/heal from (x,y): red for foes, green for allies.
export function targetsFrom(map, units, unit, x, y) {
  const tiles = attackTiles(map, unit, x, y);
  const foes = [], allies = [];
  for (const t of tiles) {
    const occ = unitAt(units, t.x, t.y);
    if (!occ || occ === unit) continue;
    if (occ.side !== unit.side) foes.push(occ);
    else if (unit.healer && occ.hp < occ.maxHp) allies.push(occ);
  }
  if (unit.healer && unit.hp < unit.maxHp) allies.push(unit);
  return { foes, allies };
}
