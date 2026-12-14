// Staged scenes for screenshots: ?shot=cover|title|enemy|victory&seed=1
// Each stages a real, reachable game state, then freezes animation so the
// render is stable. The cover shows the whole game at a glance: grid,
// movement range, attack targets, forecast, turn order and the enemy force.

export function applyShot(state, shot, api) {
  api.newCampaign();
  state.frozen = true;
  const byId = (id) => state.units.find((u) => u.id === id);
  const foe = (cls, n = 0) => state.units.filter((u) => u.side === 'enemy' && u.cls === cls)[n];
  const place = (u, x, y, hp) => {
    u.x = x; u.y = y; u.rx = x; u.ry = y;
    if (hp) u.hp = hp;
  };

  if (shot === 'title') {
    state.screen = 'title';
    state.banner = null;
    return;
  }

  if (shot === 'victory') {
    // Campaign won at the Ember Keep.
    api.startBattle(2);
    state.frozen = true;
    state.turn = 9;
    state.score = 2840;
    state.kills = 24;
    state.losses = 1;
    state.best = 2840;
    for (const u of state.units) {
      if (u.side === 'enemy') u.hp = 0;
      if (u.side === 'player') { u.level = 3; u.hp = Math.round(u.maxHp * 0.8); }
    }
    place(byId('bram'), 6, 4); place(byId('sella'), 5, 5);
    place(byId('wren'), 4, 6); place(byId('odo'), 7, 5); place(byId('mira'), 6, 6);
    state.phase = 'over';
    state.banner = null;
    state.result = {
      won: true, campaign: true, title: 'The Ember Keep is yours',
      lines: [
        'Cleared in 9 turns (par 12)',
        'Battle bonus 500 · Speed +240 · Survivors +168',
        'Score 2840 · Foes felled 24 · Heroes fallen 1',
        'Best campaign score 2840',
      ],
    };
    return;
  }

  // Mid-battle at the ford, turn 3: the company has crossed and engaged.
  state.turn = 3;
  state.score = 340;
  state.kills = 2;
  place(byId('bram'), 8, 4, 21);
  place(byId('sella'), 7, 6, 19);
  place(byId('wren'), 7, 3, 19);
  place(byId('odo'), 5, 5, 14);
  place(byId('mira'), 6, 5, 20);
  byId('bram').level = 2; byId('bram').exp = 35;
  byId('wren').exp = 62;
  place(foe('grunt', 0), 9, 3, 13);
  place(foe('grunt', 1), 10, 5, 22);
  place(foe('bowman'), 11, 4, 17);
  place(foe('raider'), 9, 6, 11);
  place(foe('grunt', 2), 9, 2, 22);
  place(foe('shaman'), 8, 1, 16);
  byId('odo').acted = true;
  state.log = [];
  api.logLine('Rout the raiding party. Select a hero to move.', '#ffd98a');
  api.logLine('Sella charges Raider for 11 (critical!).', '#a8e6b0');
  api.logLine('Shaman hits Odo for 8.', '#ffab9e');
  api.logLine('Bram hits Grunt for 9.', '#a8e6b0');
  api.logLine('Mira mends Bram for 12 HP.', '#a8ffc9');
  state.banner = null;
  state.cursor = { x: 7, y: 3 };

  if (shot === 'enemy') {
    state.phase = 'enemy';
    state.inspected = foe('raider');
    state.cursor = { x: 9, y: 6 };
    state.banner = { text: 'Enemy Phase', sub: 'Turn 3 — the foe moves',
                     color: '#ff9a8a', t: 0.5, dur: 1.6 };
    state.fx = [
      { kind: 'text', x: 8, y: 3.4, text: '-7', color: '#ff8a7a', big: false, t: 0.25, dur: 1.15 },
      { kind: 'text', x: 9, y: 5.4, text: 'CRIT -11', color: '#ffd166', big: true, t: 0.4, dur: 1.15 },
    ];
    return;
  }

  // cover: Wren the archer selected — blue movement range, red targets,
  // forecast against the shaman.
  api.selectUnit(byId('wren'));
  api.hoverTile(8, 1);
  state.cursor = { x: 8, y: 1 };
}
