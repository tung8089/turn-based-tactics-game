// Grid maths: terrain, Dijkstra movement ranges, paths, attack ranges, line of sight.

import { TERRAIN } from './config.js';
import { manhattan } from './random.js';

export const key = (x, y) => x + ',' + y;

export function terrainAt(map, x, y) {
  if (y < 0 || y >= map.length || x < 0 || x >= map[0].length) return null;
  return TERRAIN[map[y][x]] || TERRAIN['.'];
}

export function unitAt(units, x, y) {
  return units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Every tile `unit` can end its move on, with the cheapest path to each.
// Allies may be passed through but not stopped on; enemies block entirely.
export function movementRange(map, units, unit) {
  const w = map[0].length, h = map.length;
  const cost = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [[0, unit.x, unit.y]];
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [c, x, y] = queue.shift();
    if (c > cost.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const t = terrainAt(map, nx, ny);
      if (!t || t.cost > 10) continue;
      const occ = unitAt(units, nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const nc = c + t.cost;
      if (nc > unit.move) continue;
      if (nc < (cost.get(key(nx, ny)) ?? Infinity)) {
        cost.set(key(nx, ny), nc);
        prev.set(key(nx, ny), [x, y]);
        queue.push([nc, nx, ny]);
      }
    }
  }
  const tiles = new Map();
  for (const [k, c] of cost) {
    const [x, y] = k.split(',').map(Number);
    const occ = unitAt(units, x, y);
    if (occ && occ !== unit) continue;          // cannot stop on anyone
    const path = [];
    let cur = [x, y];
    while (cur) { path.unshift(cur); cur = prev.get(key(cur[0], cur[1])); }
    tiles.set(k, { x, y, cost: c, path });
  }
  return tiles;
}

// Tiles a unit standing at (x,y) could attack: range band, walls block sight.
export function attackTiles(map, unit, x, y) {
  const out = [];
  for (let ty = 0; ty < map.length; ty++) {
    for (let tx = 0; tx < map[0].length; tx++) {
      const d = manhattan(x, y, tx, ty);
      if (d < unit.minR || d > unit.maxR) continue;
      if (d > 1 && !lineOfSight(map, x, y, tx, ty)) continue;
      out.push({ x: tx, y: ty });
    }
  }
  return out;
}

// Bresenham sight line; only walls block, endpoints never do.
export function lineOfSight(map, x0, y0, x1, y1) {
  let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, x = x0, y = y0;
  for (;;) {
    if (!(x === x0 && y === y0) && !(x === x1 && y === y1)) {
      const t = terrainAt(map, x, y);
      if (t && t.blocks) return false;
    }
    if (x === x1 && y === y1) return true;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}

// Danger zone: every tile any living enemy could attack next phase.
export function dangerTiles(map, units, side) {
  const danger = new Set();
  for (const u of units) {
    if (u.hp <= 0 || u.side === side) continue;
    for (const tile of movementRange(map, units, u).values()) {
      for (const a of attackTiles(map, u, tile.x, tile.y)) danger.add(key(a.x, a.y));
    }
  }
  return danger;
}
