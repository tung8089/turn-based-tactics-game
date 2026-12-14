// Canvas rendering: dusk battlefield, hand-drawn units, HUD and screens.

import { BATTLES, CLASSES, HEROES, TERRAIN, TILE, VIEW_H, VIEW_W } from './config.js';
import { attackTiles, key, movementRange } from './board.js';

export const PANEL_X = 856;

export function boardOrigin(state) {
  const w = state.map[0].length, h = state.map.length;
  return {
    x: 36 + ((14 - w) * TILE) / 2,
    y: 92 + ((10 - h) * TILE) / 2,
    w: w * TILE, h: h * TILE,
  };
}

export function buttonsFor(state) {
  const b = [];
  if (state.screen === 'title') {
    b.push({ id: 'start', x: 490, y: 470, w: 300, h: 56, label: 'Begin the Campaign' });
    b.push({ id: 'howto', x: 490, y: 540, w: 300, h: 48, label: 'How to Play' });
    return b;
  }
  if (state.screen === 'howto') {
    b.push({ id: 'back', x: 490, y: 624, w: 300, h: 50, label: 'Back' });
    return b;
  }
  if (state.result) {
    b.push({ id: 'advance', x: 490, y: 500, w: 300, h: 56,
             label: state.result.won ? (state.result.campaign ? 'Return to Title' : 'Next Battle') : 'Retry Battle' });
    b.push({ id: 'title', x: 490, y: 568, w: 300, h: 46, label: 'Abandon Campaign' });
    return b;
  }
  if (state.paused) {
    b.push({ id: 'resume', x: 490, y: 330, w: 300, h: 52, label: 'Resume' });
    b.push({ id: 'restart', x: 490, y: 396, w: 300, h: 52, label: 'Restart Campaign' });
    b.push({ id: 'title', x: 490, y: 462, w: 300, h: 52, label: 'Quit to Title' });
    return b;
  }
  const y = 604;
  b.push({ id: 'end', x: PANEL_X, y, w: 188, h: 52, label: 'End Turn  (E)',
           disabled: state.phase !== 'player' || state.busy });
  b.push({ id: 'wait', x: PANEL_X + 200, y, w: 188, h: 52, label: 'Wait  (Space)',
           disabled: !(state.selected || state.pending) || state.busy });
  b.push({ id: 'undo', x: PANEL_X, y: y + 62, w: 92, h: 40, label: 'Undo (Z)',
           disabled: !state.pending || state.busy });
  b.push({ id: 'danger', x: PANEL_X + 100, y: y + 62, w: 92, h: 40,
           label: state.dangerOn ? 'Danger: On' : 'Danger (D)' });
  b.push({ id: 'help', x: PANEL_X + 200, y: y + 62, w: 92, h: 40, label: 'Help (H)' });
  b.push({ id: 'pause', x: PANEL_X + 300, y: y + 62, w: 88, h: 40, label: 'Pause (P)' });
  return b;
}

const FONT = '"Segoe UI", system-ui, sans-serif';
function text(ctx, s, x, y, size, color, align = 'left', weight = 600) {
  ctx.font = weight + ' ' + size + 'px ' + FONT;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function panel(ctx, x, y, w, h, fill = 'rgba(18,22,36,0.92)', stroke = '#3a4666') {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke();
}
function bar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0) {
    ctx.beginPath(); ctx.roundRect(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2); ctx.fill();
  }
}

// ---- terrain ---------------------------------------------------------------
const GROUND = ['#3d5a3a', '#365233'];
function drawTile(ctx, state, tx, ty, px, py) {
  const ch = state.map[ty][tx];
  const t = state.time;
  ctx.fillStyle = GROUND[(tx + ty) % 2];
  ctx.fillRect(px, py, TILE, TILE);
  // deterministic speckle so the field is not flat
  ctx.fillStyle = 'rgba(255,235,190,0.05)';
  const s = ((tx * 73856093) ^ (ty * 19349663)) >>> 0;
  ctx.fillRect(px + 6 + (s % 40), py + 8 + ((s >> 6) % 38), 3, 3);
  ctx.fillRect(px + 10 + ((s >> 11) % 34), py + 12 + ((s >> 17) % 30), 2, 2);

  if (ch === '~') {
    ctx.fillStyle = '#274b73'; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(150,205,255,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const yy = py + 12 + i * 16;
      const off = Math.sin(t * 1.6 + tx + i * 2) * 4;
      ctx.beginPath();
      ctx.moveTo(px + 6 + off, yy);
      ctx.quadraticCurveTo(px + 18 + off, yy - 5, px + 30 + off, yy);
      ctx.quadraticCurveTo(px + 42 + off, yy + 5, px + 50 + off, yy);
      ctx.stroke();
    }
  } else if (ch === '=') {
    ctx.fillStyle = '#274b73'; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#8a6a45';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 3, py + 4 + i * 13, TILE - 6, 9);
    ctx.fillStyle = '#6e5436';
    ctx.fillRect(px + 3, py + 2, 5, TILE - 4); ctx.fillRect(px + TILE - 8, py + 2, 5, TILE - 4);
  } else if (ch === 'F') {
    for (const [ox, oy, r] of [[16, 34, 13], [38, 30, 15], [27, 16, 12]]) {
      ctx.fillStyle = '#5a4230'; ctx.fillRect(px + ox - 2, py + oy, 4, 10);
      ctx.fillStyle = '#22492c';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - r * 1.7);
      ctx.lineTo(px + ox - r, py + oy + 4);
      ctx.lineTo(px + ox + r, py + oy + 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2e5f3a';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - r * 1.7);
      ctx.lineTo(px + ox - r * 0.55, py + oy - r * 0.4);
      ctx.lineTo(px + ox + r * 0.55, py + oy - r * 0.4);
      ctx.closePath(); ctx.fill();
    }
  } else if (ch === 'H') {
    ctx.fillStyle = '#6d7a52';
    ctx.beginPath(); ctx.ellipse(px + 28, py + 40, 24, 13, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#7f8c60';
    ctx.beginPath(); ctx.ellipse(px + 28, py + 34, 16, 10, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(240,240,210,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(px + 28, py + 42, 20, 9, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  } else if (ch === '#') {
    ctx.fillStyle = '#4a4f5e'; ctx.fillRect(px + 2, py + 6, TILE - 4, TILE - 10);
    ctx.fillStyle = '#5b6172';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 4 + i * 13, py + 2, 10, 10);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 2, py + 6, TILE - 4, TILE - 10);
    ctx.beginPath();
    ctx.moveTo(px + 2, py + 24); ctx.lineTo(px + TILE - 2, py + 24);
    ctx.moveTo(px + 2, py + 40); ctx.lineTo(px + TILE - 2, py + 40);
    ctx.moveTo(px + 18, py + 6); ctx.lineTo(px + 18, py + 24);
    ctx.moveTo(px + 38, py + 24); ctx.lineTo(px + 38, py + 40);
    ctx.stroke();
  } else if (ch === '+') {
    ctx.fillStyle = '#7a7264'; ctx.fillRect(px + 4, py + 4, TILE - 8, TILE - 8);
    ctx.strokeStyle = '#5c5546'; ctx.lineWidth = 3;
    ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
    ctx.fillStyle = '#8d8471';
    ctx.fillRect(px + 12, py + 12, TILE - 24, TILE - 24);
    // banner pole
    ctx.fillStyle = '#4c3a28'; ctx.fillRect(px + 26, py + 8, 3, 22);
    ctx.fillStyle = '#d98a3d';
    ctx.beginPath();
    ctx.moveTo(px + 29, py + 8); ctx.lineTo(px + 44, py + 13); ctx.lineTo(px + 29, py + 18);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(10,14,10,0.25)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// ---- units -----------------------------------------------------------------
function drawUnit(ctx, state, u, origin) {
  const cx = origin.x + (u.rx + 0.5) * TILE;
  const cy = origin.y + (u.ry + 0.5) * TILE;
  const bob = u.hp > 0 && !u.acted ? Math.sin(state.time * 2.4 + u.uid * 1.7) * 1.6 : 0;
  const scale = u.boss ? 1.28 : u.cls === 'brute' ? 1.14 : 1;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(scale, scale);
  if (u.hp <= 0) ctx.globalAlpha = 0.35;
  // shadow + side ring
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 20, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = u.side === 'player' ? '#ffd98a' : '#ff7a6b';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, 20, 17, 6, 0, 0, Math.PI * 2); ctx.stroke();

  const cloak = u.side === 'player' ? u.color : (u.boss ? '#7a1f2b' : '#8a3b34');
  const dark = u.side === 'player' ? '#2c3550' : '#3a2027';
  if (u.cls === 'cavalier' || u.cls === 'raider') {
    // horse
    ctx.fillStyle = u.side === 'player' ? '#9a7a55' : '#5e4a3a';
    ctx.beginPath(); ctx.ellipse(0, 10, 19, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(16, 0, 8, 6, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = u.side === 'player' ? '#9a7a55' : '#5e4a3a'; ctx.lineWidth = 4;
    for (const lx of [-13, -6, 8, 14]) {
      ctx.beginPath(); ctx.moveTo(lx, 15); ctx.lineTo(lx + (lx < 0 ? -2 : 2), 24); ctx.stroke();
    }
    ctx.strokeStyle = '#3d2c1c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-18, 6); ctx.quadraticCurveTo(-25, 14, -22, 22); ctx.stroke();
  }
  // cloak / body
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(-11, 20); ctx.quadraticCurveTo(-13, -2, -6, -8);
  ctx.lineTo(6, -8); ctx.quadraticCurveTo(13, -2, 11, 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-6, -8); ctx.lineTo(6, -8); ctx.lineTo(4, 6); ctx.lineTo(-4, 6);
  ctx.closePath(); ctx.fill();
  // head
  ctx.fillStyle = u.side === 'player' ? '#f0c8a0' : '#c9a189';
  ctx.beginPath(); ctx.arc(0, -14, 7.5, 0, Math.PI * 2); ctx.fill();

  // class gear
  ctx.lineWidth = 3; ctx.lineCap = 'round';
  if (u.weapon === 'sword') {
    ctx.strokeStyle = '#dfe7f2';
    ctx.beginPath(); ctx.moveTo(10, 2); ctx.lineTo(20, -14); ctx.stroke();
    ctx.strokeStyle = '#8a6a45';
    ctx.beginPath(); ctx.moveTo(7, 5); ctx.lineTo(11, 0); ctx.stroke();
    if (u.cls === 'knight' || u.boss) {
      ctx.fillStyle = '#aeb9cc';
      ctx.beginPath(); ctx.arc(0, -15, 8, Math.PI, 0); ctx.fill();
      ctx.fillStyle = u.boss ? '#2b2b33' : '#d98a3d';
      ctx.fillRect(-1.5, -27, 3, 7);
      ctx.fillStyle = cloak;
      ctx.beginPath();
      ctx.moveTo(-16, -4); ctx.lineTo(-8, -4); ctx.lineTo(-8, 10);
      ctx.quadraticCurveTo(-12, 16, -16, 10); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 1.6; ctx.stroke();
    }
  } else if (u.weapon === 'lance') {
    ctx.strokeStyle = '#c9a86a';
    ctx.beginPath(); ctx.moveTo(8, 8); ctx.lineTo(22, -18); ctx.stroke();
    ctx.fillStyle = '#dfe7f2';
    ctx.beginPath(); ctx.moveTo(22, -18); ctx.lineTo(17, -13); ctx.lineTo(24, -11); ctx.closePath(); ctx.fill();
  } else if (u.weapon === 'bow') {
    ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(12, -4, 13, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,240,0.8)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(12 + Math.cos(-1.25) * 13, -4 + Math.sin(-1.25) * 13);
    ctx.lineTo(12 + Math.cos(1.25) * 13, -4 + Math.sin(1.25) * 13);
    ctx.stroke();
    ctx.fillStyle = '#5f7a4a';
    ctx.beginPath(); ctx.arc(0, -16, 8, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  } else if (u.weapon === 'axe') {
    ctx.strokeStyle = '#8a6a45';
    ctx.beginPath(); ctx.moveTo(9, 8); ctx.lineTo(17, -12); ctx.stroke();
    ctx.fillStyle = '#c7d0de';
    ctx.beginPath();
    ctx.moveTo(17, -14); ctx.quadraticCurveTo(27, -10, 24, 0);
    ctx.quadraticCurveTo(19, -3, 15, -4); ctx.closePath(); ctx.fill();
  } else if (u.weapon === 'tome' || u.weapon === 'staff') {
    ctx.strokeStyle = '#6e5436';
    ctx.beginPath(); ctx.moveTo(11, 16); ctx.lineTo(15, -16); ctx.stroke();
    const orb = u.healer ? '#a8ffc9' : '#ffb35c';
    const glow = 0.75 + Math.sin(state.time * 4 + u.uid) * 0.25;
    ctx.fillStyle = orb; ctx.globalAlpha *= glow;
    ctx.beginPath(); ctx.arc(15, -19, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = u.hp <= 0 ? 0.35 : 1;
    if (u.healer) {
      ctx.fillStyle = '#f2e6ff';
      ctx.beginPath(); ctx.arc(0, -15, 8.5, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    } else {
      ctx.fillStyle = '#4a3566';
      ctx.beginPath();
      ctx.moveTo(-9, -17); ctx.lineTo(9, -17); ctx.lineTo(1, -31);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(-11, -18, 22, 3);
    }
  }
  if (u.boss) {
    ctx.fillStyle = '#ffd166';
    for (const ox of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.moveTo(ox - 3, -24); ctx.lineTo(ox, -31); ctx.lineTo(ox + 3, -24);
      ctx.closePath(); ctx.fill();
    }
  }
  if (u.flash > 0) {
    ctx.globalAlpha = Math.min(0.75, u.flash * 2);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -2, 20, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // name + HP above the unit
  const topY = origin.y + u.ry * TILE;
  if (u.hp > 0) {
    const label = u.side === 'player' ? u.name : (u.boss ? 'VASK' : '');
    if (label) {
      ctx.font = '700 11px ' + FONT;
      const w = ctx.measureText(label).width + 10;
      ctx.fillStyle = 'rgba(10,13,24,0.72)';
      ctx.beginPath(); ctx.roundRect(cx - w / 2, topY - 17, w, 14, 4); ctx.fill();
      text(ctx, label, cx, topY - 9.5, 11, u.side === 'player' ? '#ffe9bd' : '#ffb3a6', 'center', 700);
    }
    bar(ctx, cx - 20, topY - 2, 40, 6, u.hp / u.maxHp,
        u.hp / u.maxHp > 0.5 ? '#7dd87d' : u.hp / u.maxHp > 0.25 ? '#ffd166' : '#ff7a6b');
    text(ctx, String(u.hp), cx + 25, topY + 1.5, 11, '#ffffff', 'left', 700);
    if (u.acted && u.side === 'player') {
      ctx.fillStyle = 'rgba(10,13,24,0.45)';
      ctx.beginPath(); ctx.arc(cx + 19, cy - 20, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#a8e6b0'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx + 15, cy - 20); ctx.lineTo(cx + 18, cy - 16.5); ctx.lineTo(cx + 23.5, cy - 24);
      ctx.stroke();
    }
  }
}

// ---- board + overlays ------------------------------------------------------
function tileRect(origin, x, y) {
  return [origin.x + x * TILE, origin.y + y * TILE];
}
function overlay(ctx, origin, x, y, fill, stroke) {
  const [px, py] = tileRect(origin, x, y);
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2); }
  if (stroke) {
    ctx.strokeStyle = stroke; ctx.lineWidth = 2.5;
    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
  }
}

function drawBoard(ctx, state) {
  const origin = boardOrigin(state);
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 14 : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 10 : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  // frame
  ctx.fillStyle = '#141a2c';
  ctx.beginPath(); ctx.roundRect(origin.x - 10, origin.y - 10, origin.w + 20, origin.h + 20, 14); ctx.fill();
  ctx.strokeStyle = '#3a4666'; ctx.lineWidth = 2; ctx.stroke();

  for (let y = 0; y < state.map.length; y++) {
    for (let x = 0; x < state.map[0].length; x++) {
      const [px, py] = tileRect(origin, x, y);
      drawTile(ctx, state, x, y, px, py);
    }
  }

  if (state.dangerOn) {
    for (const k of state.danger) {
      const [x, y] = k.split(',').map(Number);
      overlay(ctx, origin, x, y, 'rgba(255,70,60,0.20)', null);
    }
  }
  // inspected enemy: its whole threat (move + attack) in violet
  if (state.inspected && state.inspected.side === 'enemy' && state.inspected.hp > 0) {
    const foe = state.inspected;
    const reach = new Set();
    for (const tile of movementRange(state.map, state.units, foe).values()) {
      overlay(ctx, origin, tile.x, tile.y, 'rgba(170,120,255,0.16)', null);
      for (const a of attackTiles(state.map, foe, tile.x, tile.y)) reach.add(key(a.x, a.y));
    }
    for (const k of reach) {
      const [x, y] = k.split(',').map(Number);
      overlay(ctx, origin, x, y, null, 'rgba(190,140,255,0.55)');
    }
  }
  // selected hero movement range (blue) and attack reach from here (red edge)
  if (state.moveTiles && state.selected) {
    for (const tile of state.moveTiles.values()) {
      overlay(ctx, origin, tile.x, tile.y, 'rgba(80,160,255,0.34)', 'rgba(140,200,255,0.75)');
    }
    for (const a of attackTiles(state.map, state.selected, state.selected.x, state.selected.y)) {
      overlay(ctx, origin, a.x, a.y, null, 'rgba(255,110,90,0.8)');
    }
  }
  // hover path preview
  if (state.moveTiles && state.hover && state.selected) {
    const tile = state.moveTiles.get(key(state.hover.x, state.hover.y));
    if (tile && tile.path.length > 1) {
      ctx.strokeStyle = '#ffe9bd'; ctx.lineWidth = 4; ctx.lineJoin = 'round';
      ctx.beginPath();
      tile.path.forEach(([x, y], i) => {
        const cx = origin.x + (x + 0.5) * TILE, cy = origin.y + (y + 0.5) * TILE;
        if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
      });
      ctx.stroke();
      for (const [x, y] of tile.path.slice(1)) {
        ctx.fillStyle = '#ffe9bd';
        ctx.beginPath();
        ctx.arc(origin.x + (x + 0.5) * TILE, origin.y + (y + 0.5) * TILE, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // targets
  const pulse = 0.55 + Math.sin(state.time * 5) * 0.3;
  for (const foe of state.targets.foes) {
    overlay(ctx, origin, foe.x, foe.y, 'rgba(255,60,50,' + (0.22 + pulse * 0.15) + ')', '#ff6b5c');
  }
  for (const ally of state.targets.allies) {
    overlay(ctx, origin, ally.x, ally.y, 'rgba(90,255,160,0.22)', '#7dffb0');
  }
  // cursor
  if (state.screen === 'battle' && !state.result) {
    const [px, py] = tileRect(origin, state.cursor.x, state.cursor.y);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    const L = 14;
    for (const [cx, cy, dx, dy] of [[px, py, 1, 1], [px + TILE, py, -1, 1],
                                    [px, py + TILE, 1, -1], [px + TILE, py + TILE, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * L);
      ctx.stroke();
    }
  }
  const sorted = [...state.units].sort((a, b) => a.ry - b.ry);
  for (const u of sorted) drawUnit(ctx, state, u, origin);
  // selected ring
  const focus = state.pending ? state.pending.unit : state.selected;
  if (focus && focus.hp > 0) {
    const cx = origin.x + (focus.rx + 0.5) * TILE;
    const cy = origin.y + (focus.ry + 0.5) * TILE;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.lineDashOffset = -state.time * 22;
    ctx.beginPath(); ctx.arc(cx, cy + 4, 27, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  // fx
  for (const fx of state.fx) {
    const k = fx.t / fx.dur;
    if (fx.kind === 'text') {
      const cx = origin.x + (fx.x + 0.5) * TILE;
      const cy = origin.y + (fx.y + 0.5) * TILE - k * 42;
      ctx.globalAlpha = 1 - k * k;
      ctx.font = '800 ' + (fx.big ? 27 : 20) + 'px ' + FONT;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,10,18,0.85)';
      ctx.strokeText(fx.text, cx, cy);
      ctx.fillStyle = fx.color;
      ctx.fillText(fx.text, cx, cy);
      ctx.globalAlpha = 1;
    } else if (fx.kind === 'spark') {
      const cx = origin.x + (fx.x + 0.5 + fx.vx * fx.t) * TILE;
      const cy = origin.y + (fx.y + 0.5 + fx.vy * fx.t + fx.t * fx.t * 2.2) * TILE;
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = fx.color;
      ctx.beginPath(); ctx.arc(cx, cy, 3.2 * (1 - k) + 1, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    } else if (fx.kind === 'projectile') {
      const x = fx.x0 + (fx.x1 - fx.x0) * k;
      const y = fx.y0 + (fx.y1 - fx.y0) * k - Math.sin(k * Math.PI) * 0.55;
      const cx = origin.x + (x + 0.5) * TILE;
      const cy = origin.y + (y + 0.5) * TILE - 14;
      ctx.fillStyle = fx.color;
      ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.45;
      ctx.beginPath(); ctx.arc(cx, cy, 11, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

// ---- top strip: title, turn order, phase -----------------------------------
function drawTopStrip(ctx, state) {
  panel(ctx, 24, 12, 808, 68);
  text(ctx, 'EMBER BANNER', 44, 34, 21, '#ffd98a', 'left', 800);
  const battle = BATTLES[state.battleIdx];
  text(ctx, battle.name, 44, 60, 13.5, '#aebad2');

  text(ctx, 'TURN ORDER', 330, 26, 11, '#8fa0bd', 'left', 700);
  let x = 330;
  const heroes = state.units.filter((u) => u.side === 'player');
  const foes = state.units.filter((u) => u.side === 'enemy' && u.hp > 0);
  const chip = (u, active) => {
    ctx.beginPath(); ctx.arc(x + 13, 52, 13, 0, Math.PI * 2);
    ctx.fillStyle = u.hp <= 0 ? '#333a4d' : (u.side === 'player' ? u.color : '#8a3b34');
    ctx.fill();
    ctx.strokeStyle = active ? '#ffffff' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = active ? 2.5 : 1.2; ctx.stroke();
    text(ctx, u.name[0], x + 13, 53, 13, u.hp <= 0 ? '#77819a' : '#141a2c', 'center', 800);
    if (u.acted && u.hp > 0) {
      ctx.fillStyle = 'rgba(10,13,24,0.55)';
      ctx.beginPath(); ctx.arc(x + 13, 52, 13, 0, Math.PI * 2); ctx.fill();
    }
    x += 31;
  };
  for (const h of heroes) chip(h, state.phase === 'player' && !h.acted && h.hp > 0);
  text(ctx, '›', x + 4, 52, 20, '#8fa0bd', 'center', 800);
  x += 20;
  for (const f of foes.slice(0, 8)) chip(f, state.phase === 'enemy');
  if (foes.length > 8) text(ctx, '+' + (foes.length - 8), x + 8, 52, 13, '#ffab9e', 'left', 700);

  const phaseText = state.phase === 'player' ? 'PLAYER PHASE'
    : state.phase === 'enemy' ? 'ENEMY PHASE' : 'BATTLE OVER';
  text(ctx, 'Turn ' + state.turn, 812, 30, 17, '#ffffff', 'right', 800);
  text(ctx, phaseText, 812, 56, 13,
       state.phase === 'player' ? '#a8e6b0' : '#ffab9e', 'right', 800);
}

// ---- right panel -----------------------------------------------------------
function unitCard(ctx, state, u, x, y, w) {
  const c = CLASSES[u.cls];
  panel(ctx, x, y, w, 150, 'rgba(24,30,50,0.95)',
        u.side === 'player' ? '#8a6f3a' : '#7a4038');
  ctx.beginPath(); ctx.arc(x + 30, y + 32, 19, 0, Math.PI * 2);
  ctx.fillStyle = u.side === 'player' ? u.color : '#8a3b34'; ctx.fill();
  text(ctx, u.name[0], x + 30, y + 33, 19, '#141a2c', 'center', 800);
  text(ctx, u.name + (u.boss ? ' the Warlord' : ''), x + 58, y + 24, 19, '#ffffff', 'left', 800);
  text(ctx, c.name + (u.side === 'player' ? ' · Level ' + u.level : '') +
       (u.acted && u.hp > 0 ? ' · acted' : ''), x + 58, y + 46, 13.5, '#aebad2');
  bar(ctx, x + 16, y + 66, w - 110, 13, u.hp / u.maxHp,
      u.hp / u.maxHp > 0.5 ? '#7dd87d' : u.hp / u.maxHp > 0.25 ? '#ffd166' : '#ff7a6b');
  text(ctx, 'HP ' + u.hp + '/' + u.maxHp, x + w - 16, y + 73, 14, '#ffffff', 'right', 700);
  const range = u.minR === u.maxR ? String(u.maxR) : u.minR + '-' + u.maxR;
  const stats = [
    ['ATK', u.atk], ['DEF', u.def], ['MOVE', u.move], ['RANGE', range],
  ];
  stats.forEach(([label, v], i) => {
    const sx = x + 16 + i * ((w - 32) / 4);
    text(ctx, label, sx, y + 96, 11, '#8fa0bd', 'left', 700);
    text(ctx, String(v), sx, y + 116, 18, '#ffe9bd', 'left', 800);
  });
  const ground = TERRAIN[state.map[u.y][u.x]];
  const groundLine = ground
    ? 'On ' + ground.name + (ground.def ? ' · +' + ground.def + ' DEF' : '') +
      (ground.evade ? ' · ' + ground.evade + '% evade' : '') +
      (ground.heal ? ' · heals ' + ground.heal + '/turn' : '')
    : '';
  const blurb = u.side === 'player' && c.blurb ? c.blurb.split('.')[0] + '.' : groundLine;
  text(ctx, blurb, x + 16, y + 138, 12, '#aebad2');
  if (u.side === 'player') {
    bar(ctx, x + w - 92, y + 133, 76, 7, u.exp / 100, '#ffd98a');
    text(ctx, 'EXP', x + w - 100, y + 137, 10, '#8fa0bd', 'right', 700);
  }
}

function drawPanel(ctx, state) {
  const x = PANEL_X, w = VIEW_W - PANEL_X - 36;
  const battle = BATTLES[state.battleIdx];
  panel(ctx, x, 12, w, 68);
  text(ctx, 'Objective: ' + battle.objective, x + 16, 32, 15, '#ffe9bd', 'left', 700);
  const foesLeft = state.units.filter((u) => u.side === 'enemy' && u.hp > 0).length;
  text(ctx, 'Foes left ' + foesLeft + ' · Par ' + battle.par + ' turns · Score ' + state.score,
       x + 16, 58, 13.5, '#aebad2');

  const focus = state.pending ? state.pending.unit : (state.selected || state.inspected);
  if (focus) unitCard(ctx, state, focus, x, 92, w);
  else {
    panel(ctx, x, 92, w, 150);
    text(ctx, 'Select a hero', x + 16, 122, 18, '#ffffff', 'left', 800);
    const lines = [
      'Blue tiles: where they can move.',
      'Red outline: attack range from here.',
      'Click an enemy to inspect its threat.',
      'Tab cycles heroes · D shows danger zone.',
    ];
    lines.forEach((s, i) => text(ctx, s, x + 16, 152 + i * 22, 13.5, '#aebad2'));
  }

  // forecast / prompt box
  panel(ctx, x, 254, w, 118, 'rgba(18,22,36,0.92)',
        state.forecast ? '#c9a44c' : '#3a4666');
  if (state.forecast && state.forecast.kind === 'attack') {
    const { attacker, defender, data } = state.forecast;
    text(ctx, 'COMBAT FORECAST', x + 16, 274, 11.5, '#c9a44c', 'left', 800);
    text(ctx, attacker.name + '  →  ' + defender.name, x + 16, 298, 16, '#ffffff', 'left', 800);
    text(ctx, 'Damage ' + data.strike.damage + (data.strike.charge ? ' (charge!)' : '') +
         ' · Hit ' + data.strike.hit + '% · Crit ' + data.strike.crit + '%',
         x + 16, 324, 14, '#a8e6b0');
    if (data.lethal) text(ctx, 'Lethal — ' + defender.name + ' would fall.', x + 16, 348, 14, '#ffd166', 'left', 700);
    else if (data.counter) {
      text(ctx, 'Counter: ' + data.counter.damage + ' dmg · ' + data.counter.hit + '% hit',
           x + 16, 348, 14, '#ffab9e');
    } else text(ctx, 'No counterattack.', x + 16, 348, 14, '#aebad2');
  } else if (state.forecast && state.forecast.kind === 'heal') {
    text(ctx, 'MEND', x + 16, 274, 11.5, '#7dffb0', 'left', 800);
    text(ctx, state.forecast.attacker.name + '  →  ' + state.forecast.defender.name,
         x + 16, 298, 16, '#ffffff', 'left', 800);
    text(ctx, 'Restores ' + state.forecast.amount + ' HP.', x + 16, 326, 14, '#a8ffc9');
  } else if (state.pending) {
    text(ctx, state.pending.unit.name + ' has moved', x + 16, 280, 16, '#ffffff', 'left', 800);
    const lines = state.targets.foes.length || state.targets.allies.length
      ? ['Click a highlighted target to act', '(hover first for the forecast),',
         'Space to Wait, Z to undo the move.']
      : ['No target in range.', 'Space to Wait, Z to undo the move.'];
    lines.forEach((s, i) => text(ctx, s, x + 16, 308 + i * 22, 13.5, '#aebad2'));
  } else if (state.selected) {
    text(ctx, state.selected.name + ' — choose a blue tile', x + 16, 280, 16, '#ffffff', 'left', 800);
    const lines = ['or click a red-outlined foe to strike', 'from here. Hover a foe for forecast.'];
    lines.forEach((s, i) => text(ctx, s, x + 16, 308 + i * 22, 13.5, '#aebad2'));
  } else if (state.phase === 'enemy') {
    text(ctx, 'Enemy phase…', x + 16, 280, 16, '#ffab9e', 'left', 800);
    text(ctx, 'Watch the red rings: they strike', x + 16, 308, 13.5, '#aebad2');
    text(ctx, 'the wounded and hunt your cleric.', x + 16, 330, 13.5, '#aebad2');
  } else {
    text(ctx, 'Your move', x + 16, 280, 16, '#ffffff', 'left', 800);
    const ready = state.units.filter((u) => u.side === 'player' && u.hp > 0 && !u.acted).length;
    text(ctx, ready + ' hero' + (ready === 1 ? '' : 'es') + ' ready to act.', x + 16, 308, 13.5, '#aebad2');
    text(ctx, 'End Turn (E) when everyone is done.', x + 16, 330, 13.5, '#aebad2');
  }

  // battle log
  panel(ctx, x, 384, w, 208);
  text(ctx, 'BATTLE LOG', x + 16, 404, 11.5, '#8fa0bd', 'left', 800);
  state.log.forEach((entry, i) => {
    ctx.globalAlpha = 1 - i * 0.11;
    text(ctx, entry.text, x + 16, 430 + i * 23, 13, entry.color);
  });
  ctx.globalAlpha = 1;
}

function drawButtons(ctx, state) {
  for (const b of buttonsFor(state)) {
    const primary = b.id === 'start' || b.id === 'end' || b.id === 'advance' || b.id === 'resume';
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10);
    ctx.fillStyle = b.disabled ? 'rgba(40,47,68,0.7)'
      : primary ? '#c9862f' : 'rgba(34,42,66,0.95)';
    ctx.fill();
    ctx.strokeStyle = b.disabled ? '#39435e' : primary ? '#ffd98a' : '#54638a';
    ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.h > 48 ? 17 : 13.5,
         b.disabled ? '#77819a' : primary ? '#1d1503' : '#e6ecf7', 'center', 800);
  }
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const b = state.banner;
  const k = b.t / b.dur;
  const alpha = k < 0.18 ? k / 0.18 : k > 0.78 ? (1 - k) / 0.22 : 1;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const w = 640;
  panel(ctx, (VIEW_W - w) / 2, 268, w, 104, 'rgba(12,15,27,0.88)', b.color);
  text(ctx, b.text, VIEW_W / 2, 302, 34, b.color, 'center', 800);
  if (b.sub) text(ctx, b.sub, VIEW_W / 2, 340, 16, '#e6ecf7', 'center', 600);
  ctx.globalAlpha = 1;
}

// ---- screens ---------------------------------------------------------------
function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8,10,20,0.74)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'EMBER BANNER', VIEW_W / 2, 128, 76, '#ffd98a', 'center', 800);
  text(ctx, 'A turn-based tactics campaign in three battles', VIEW_W / 2, 182, 21, '#e6ecf7', 'center', 600);
  text(ctx, 'Five heroes. Grid movement, attack ranges, counterattacks — and an enemy that plans its phase.',
       VIEW_W / 2, 216, 15.5, '#aebad2', 'center', 600);
  // hero roster
  const w = 196, gap = 14, x0 = (VIEW_W - (w * 5 + gap * 4)) / 2;
  HEROES.forEach((h, i) => {
    const x = x0 + i * (w + gap), y = 252;
    panel(ctx, x, y, w, 168, 'rgba(18,22,36,0.94)', '#8a6f3a');
    ctx.beginPath(); ctx.arc(x + w / 2, y + 40, 24, 0, Math.PI * 2);
    ctx.fillStyle = h.color; ctx.fill();
    text(ctx, h.name[0], x + w / 2, y + 41, 24, '#141a2c', 'center', 800);
    const c = CLASSES[h.cls];
    text(ctx, h.name, x + w / 2, y + 82, 19, '#ffffff', 'center', 800);
    text(ctx, c.name + ' · HP ' + c.hp + ' · ATK ' + c.atk, x + w / 2, y + 106, 12.5, '#aebad2', 'center');
    text(ctx, 'Move ' + c.move + ' · Range ' + (c.minR === c.maxR ? c.maxR : c.minR + '-' + c.maxR),
         x + w / 2, y + 126, 12.5, '#aebad2', 'center');
    const short = { knight: 'Armoured anchor', cavalier: 'Charge: +3 damage',
      archer: 'Shoots 2-3 tiles', mage: 'Ignores terrain DEF', cleric: 'Mends allies +12' };
    text(ctx, short[h.cls], x + w / 2, y + 148, 11.5, '#8fa0bd', 'center');
  });
  if (state.best > 0) {
    text(ctx, 'Best campaign score: ' + state.best, VIEW_W / 2, 448, 15, '#ffd98a', 'center', 700);
  }
  text(ctx, 'Mouse / touch, or arrows + Enter · Tab cycles heroes · E ends turn · D danger zone · M mute',
       VIEW_W / 2, 682, 13.5, '#8fa0bd', 'center');
}

function drawHowto(ctx, state) {
  ctx.fillStyle = 'rgba(8,10,20,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 290, 56, 700, 548, 'rgba(16,20,34,0.97)', '#8a6f3a');
  text(ctx, 'How to Play', VIEW_W / 2, 100, 36, '#ffd98a', 'center', 800);
  const lines = [
    ['Your phase', 'Each hero moves once and acts once, in any order. Blue tiles are movement (forest and hills cost 2, rivers and walls block). Then strike a highlighted foe, mend an ally, or Wait. Z undoes a move before you act.'],
    ['Combat', 'Hover a foe for the forecast: damage, hit chance, crits and the counterattack. Forests, hills and forts grant defence and evasion; forts also heal each turn. Archers shoot 2-3 tiles and cannot counter up close. A cavalier charging 3+ tiles hits for +3. Ember magic ignores terrain defence.'],
    ['Enemy phase', 'The foe plans every move: it finishes the wounded, hunts your cleric, avoids suicidal counters and holds defensive ground. Press D to see its whole danger zone, or click any enemy to inspect its threat.'],
    ['Campaign', 'Three battles, ending at the Ember Keep: defeat Warlord Vask. Heroes gain EXP and level up; the wounded recover half their strength between battles. Score rewards speed (par turns), survivors and kills.'],
    ['Keys', 'Arrows/WASD cursor · Enter select/confirm · Tab next hero · Space wait · E end turn · Z undo · D danger · H help · P pause · M mute · Esc cancel.'],
  ];
  let y = 146;
  for (const [head, body] of lines) {
    text(ctx, head, 340, y, 16, '#ffe9bd', 'left', 800);
    // simple word wrap
    const words = body.split(' ');
    let line = '', ly = y + 24;
    for (const word of words) {
      if (ctx.measureText(line + word).width > 560 && line) {
        ctx.font = '600 13.5px ' + FONT;
        text(ctx, line, 340, ly, 13.5, '#cfd8e6');
        ly += 19; line = '';
      }
      line += word + ' ';
    }
    if (line) { text(ctx, line, 340, ly, 13.5, '#cfd8e6'); ly += 19; }
    y = ly + 14;
  }
}

function drawResult(ctx, state) {
  ctx.fillStyle = 'rgba(8,10,20,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 340, 168, 600, 300, 'rgba(16,20,34,0.97)',
        state.result.won ? '#c9a44c' : '#7a4038');
  text(ctx, state.result.won ? 'VICTORY' : 'DEFEAT', VIEW_W / 2, 222, 20,
       state.result.won ? '#ffd166' : '#ff8a7a', 'center', 800);
  text(ctx, state.result.title, VIEW_W / 2, 266, 34, '#ffffff', 'center', 800);
  state.result.lines.forEach((s, i) => {
    text(ctx, s, VIEW_W / 2, 316 + i * 30, 16, '#cfd8e6', 'center');
  });
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8,10,20,0.7)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'Paused', VIEW_W / 2, 268, 44, '#ffd98a', 'center', 800);
}

export function draw(ctx, state) {
  // dusk backdrop
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#1b2340');
  grad.addColorStop(0.55, '#232036');
  grad.addColorStop(1, '#171425');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(255,190,110,0.10)';
  ctx.beginPath(); ctx.arc(1130, 90, 150, 0, Math.PI * 2); ctx.fill();

  drawTopStrip(ctx, state);
  drawBoard(ctx, state);
  drawPanel(ctx, state);
  if (state.screen === 'battle' && !state.paused && !state.result) drawButtons(ctx, state);
  drawBanner(ctx, state);
  if (state.screen === 'title') { drawTitle(ctx, state); drawButtons(ctx, state); }
  if (state.screen === 'howto') { drawHowto(ctx, state); drawButtons(ctx, state); }
  if (state.paused) { drawPause(ctx); drawButtons(ctx, state); }
  if (state.result) { drawResult(ctx, state); drawButtons(ctx, state); }
}
