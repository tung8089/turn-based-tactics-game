// Ember Banner — classes, terrain and the three battles of the campaign.

export const TILE = 56;              // board tile size in logical pixels
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const BOARD_X = 36;
export const BOARD_Y = 92;

export const TERRAIN = {
  '.': { name: 'Plain',  cost: 1, def: 0, evade: 0,  blocks: false },
  'F': { name: 'Forest', cost: 2, def: 2, evade: 20, blocks: false },
  'H': { name: 'Hill',   cost: 2, def: 1, evade: 10, blocks: false },
  '+': { name: 'Fort',   cost: 1, def: 3, evade: 20, blocks: false, heal: 4 },
  '=': { name: 'Bridge', cost: 1, def: 0, evade: 0,  blocks: false },
  '~': { name: 'River',  cost: 99, def: 0, evade: 0, blocks: false },
  '#': { name: 'Wall',   cost: 99, def: 0, evade: 0, blocks: true },
};

export const CLASSES = {
  knight:  { name: 'Knight',   hp: 28, atk: 10, def: 4, move: 4, minR: 1, maxR: 1, weapon: 'sword',
             blurb: 'Armoured anchor. Holds forts and chokes.' },
  cavalier:{ name: 'Cavalier', hp: 24, atk: 9,  def: 2, move: 6, minR: 1, maxR: 1, weapon: 'lance',
             blurb: 'Charge: +3 damage after moving 3+ tiles.' },
  archer:  { name: 'Archer',   hp: 19, atk: 9,  def: 1, move: 4, minR: 2, maxR: 3, weapon: 'bow',
             blurb: 'Shoots 2-3 tiles. Cannot counter up close.' },
  mage:    { name: 'Mage',     hp: 17, atk: 12, def: 0, move: 3, minR: 1, maxR: 2, weapon: 'tome', magic: true,
             blurb: 'Ember magic ignores terrain defence.' },
  cleric:  { name: 'Cleric',   hp: 20, atk: 5,  def: 1, move: 4, minR: 1, maxR: 1, weapon: 'staff', healer: true,
             blurb: 'Mend an ally for 12 HP instead of attacking.' },
  grunt:   { name: 'Grunt',    hp: 22, atk: 8,  def: 2, move: 4, minR: 1, maxR: 1, weapon: 'axe' },
  raider:  { name: 'Raider',   hp: 20, atk: 9,  def: 1, move: 6, minR: 1, maxR: 1, weapon: 'lance' },
  bowman:  { name: 'Bowman',   hp: 17, atk: 8,  def: 0, move: 4, minR: 2, maxR: 3, weapon: 'bow' },
  shaman:  { name: 'Shaman',   hp: 16, atk: 11, def: 0, move: 3, minR: 1, maxR: 2, weapon: 'tome', magic: true },
  brute:   { name: 'Brute',    hp: 34, atk: 12, def: 3, move: 3, minR: 1, maxR: 1, weapon: 'axe' },
  warlord: { name: 'Warlord',  hp: 42, atk: 13, def: 4, move: 4, minR: 1, maxR: 1, weapon: 'sword', boss: true },
};

export const HEROES = [
  { id: 'bram',  name: 'Bram',  cls: 'knight',   color: '#e8b64c' },
  { id: 'sella', name: 'Sella', cls: 'cavalier', color: '#7fd4a8' },
  { id: 'wren',  name: 'Wren',  cls: 'archer',   color: '#8ecbff' },
  { id: 'odo',   name: 'Odo',   cls: 'mage',     color: '#ff9a5c' },
  { id: 'mira',  name: 'Mira',  cls: 'cleric',   color: '#f2e6ff' },
];

const foes = (...list) => list.map(([cls, x, y]) => ({ cls, x, y }));

export const BATTLES = [
  {
    name: 'Battle I — The Ford at Dusk',
    objective: 'Rout the raiding party',
    par: 8,
    map: [
      '....FF......',
      '..F....~~.F.',
      '.....H.~~...',
      '.FF....==.F.',
      '....F..~~...',
      '..+....~~.H.',
      '....FF.~~...',
      '.F.....~~.F.',
      '....F...~~..',
    ],
    heroes: [[1, 4], [1, 2], [0, 5], [0, 3], [1, 6]],
    foes: foes(['grunt', 9, 3], ['grunt', 10, 5], ['bowman', 11, 4],
               ['raider', 9, 6], ['grunt', 9, 2], ['shaman', 11, 2]),
  },
  {
    name: 'Battle II — Ruins of the Old Watch',
    objective: 'Rout the garrison',
    par: 10,
    map: [
      '...##....FF...',
      '.F.##..F......',
      '....#....##.F.',
      '..F....F.##...',
      '.....++.......',
      '.H...++...H...',
      '....F....F....',
      '..F...##....F.',
      '......##..F...',
      '.F..........H.',
    ],
    heroes: [[1, 4], [2, 6], [0, 3], [1, 8], [0, 5]],
    foes: foes(['grunt', 11, 4], ['grunt', 10, 6], ['bowman', 12, 3],
               ['brute', 11, 5], ['raider', 9, 8], ['shaman', 12, 6],
               ['bowman', 10, 1], ['grunt', 12, 8]),
  },
  {
    name: 'Battle III — The Ember Keep',
    objective: 'Defeat Warlord Vask',
    par: 12,
    map: [
      '....FF....FF..',
      '.F....##......',
      '...F..##..F...',
      '......++......',
      '..H...++...H..',
      '....F....F....',
      '.F....~~....F.',
      '......==......',
      '...F..~~..F...',
      '..+...~~...+..',
    ],
    heroes: [[2, 8], [4, 9], [1, 7], [3, 9], [2, 9]],
    foes: foes(['warlord', 6, 3], ['brute', 5, 4], ['grunt', 8, 4],
               ['shaman', 4, 2], ['shaman', 9, 2], ['bowman', 3, 4],
               ['bowman', 10, 4], ['raider', 2, 5], ['raider', 11, 5],
               ['grunt', 6, 5]),
  },
];

export const HEAL_AMOUNT = 12;
export const CRIT_CHANCE = 10;
export const BASE_HIT = 92;
