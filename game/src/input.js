// Mouse, touch and keyboard input. Everything funnels into the same actions
// the buttons call, so keyboard-only play can do all of it.

import { TILE, VIEW_H, VIEW_W } from './config.js';
import { boardOrigin, buttonsFor } from './render.js';

export function attachInput(canvas, state, actions) {
  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW_W, rect.height / VIEW_H);
    const ox = (rect.width - VIEW_W * scale) / 2;
    const oy = (rect.height - VIEW_H * scale) / 2;
    return {
      x: (event.clientX - rect.left - ox) / scale,
      y: (event.clientY - rect.top - oy) / scale,
    };
  }
  function tileAt(point) {
    const origin = boardOrigin(state);
    const x = Math.floor((point.x - origin.x) / TILE);
    const y = Math.floor((point.y - origin.y) / TILE);
    if (x < 0 || y < 0 || x >= state.map[0].length || y >= state.map.length) return null;
    return { x, y };
  }
  function pressButton(id) {
    if (id === 'start' || id === 'restart') actions.newCampaign();
    else if (id === 'howto' || id === 'help') actions.showHowto();
    else if (id === 'back') {
      if (state.started && state.units.length && !state.result) state.screen = 'battle';
      else actions.showTitle();
    }
    else if (id === 'title') actions.showTitle();
    else if (id === 'resume' || id === 'pause') actions.togglePause();
    else if (id === 'advance') actions.advanceResult();
    else if (id === 'end') actions.endPlayerPhase();
    else if (id === 'wait') actions.playerWait();
    else if (id === 'undo') actions.undoMove();
    else if (id === 'danger') actions.toggleDanger();
  }

  canvas.addEventListener('pointermove', (event) => {
    const tile = tileAt(toLogical(event));
    if (tile) actions.hoverTile(tile.x, tile.y);
  });
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const point = toLogical(event);
    for (const b of buttonsFor(state)) {
      if (!b.disabled && point.x >= b.x && point.x <= b.x + b.w &&
          point.y >= b.y && point.y <= b.y + b.h) {
        pressButton(b.id);
        return;
      }
    }
    const tile = tileAt(point);
    if (tile) {
      actions.hoverTile(tile.x, tile.y);
      actions.activateTile(tile.x, tile.y);
    }
  });

  window.addEventListener('keydown', (event) => {
    const k = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) {
      event.preventDefault();
    }
    if (k === 'm') { actions.toggleMute(); return; }
    if (state.screen === 'title') {
      if (k === 'enter' || k === ' ') actions.newCampaign();
      else if (k === 'h') actions.showHowto();
      return;
    }
    if (state.screen === 'howto') {
      if (k === 'escape' || k === 'enter' || k === 'h') {
        // back to wherever help was opened from
        if (state.units.length && state.phase !== 'over' && state.turn > 0 && state.started) {
          state.screen = 'battle';
        } else actions.showTitle();
      }
      return;
    }
    if (state.result) {
      if (k === 'enter' || k === ' ') actions.advanceResult();
      return;
    }
    if (k === 'p' || (k === 'escape' && state.paused)) { actions.togglePause(); return; }
    if (state.paused) return;
    if (k === 'h') { state.started = true; actions.showHowto(); return; }

    const maxX = state.map[0].length - 1, maxY = state.map.length - 1;
    const move = (dx, dy) => {
      state.cursor.x = Math.max(0, Math.min(maxX, state.cursor.x + dx));
      state.cursor.y = Math.max(0, Math.min(maxY, state.cursor.y + dy));
      actions.hoverTile(state.cursor.x, state.cursor.y);
    };
    if (k === 'arrowleft' || k === 'a') move(-1, 0);
    else if (k === 'arrowright' || k === 'd') {
      // D is danger zone; arrows still move. WASD: 'd' conflicts, so danger wins
      // only when no hero is selected; otherwise it moves the cursor.
      if (state.selected || state.pending) move(1, 0);
      else actions.toggleDanger();
    }
    else if (k === 'arrowup' || k === 'w') move(0, -1);
    else if (k === 'arrowdown' || k === 's') move(0, 1);
    else if (k === 'enter') actions.activateTile(state.cursor.x, state.cursor.y);
    else if (k === 'tab') actions.cycleUnit();
    else if (k === ' ') actions.playerWait();
    else if (k === 'e') actions.endPlayerPhase();
    else if (k === 'z') actions.undoMove();
    else if (k === 'escape') {
      if (state.pending) actions.undoMove();
      else actions.clearSelection();
    }
  });
}
