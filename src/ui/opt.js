// Words, prices and colours read from the tables, for the screens.
import * as D from '../sim/defs.js';
import { Piece } from '../sim/piece.js';
import { icon } from './icons.js';
export const Defs = D.Defs ?? D.default ?? D;
export const RES = ['stone', 'wood', 'gold'];
const ORDER = [
  'redlord',
  'guard',
  'captain',
  'raider',
  'bowman',
  'footman',
  'armoured',
  'digger',
  'crew',
  'shield',
  'ladder',
  'long_ladder',
  'ram',
  'tower',
  'thrower',
];
const MANY = {
  raider: 'raiders',
  bowman: 'bowmen',
  footman: 'footmen',
  armoured: 'armored men',
  guard: 'Red Guards',
  digger: 'diggers',
  crew: 'siege crew',
  captain: 'captains',
  redlord: 'the Red Lord',
  shield: 'big shields',
  ladder: 'ladders',
  long_ladder: 'long ladders',
  ram: 'rams',
  tower: 'siege towers',
  thrower: 'stone throwers',
  archer: 'archers',
  spear: 'spearmen',
  swords: 'swordsmen',
  mason: 'masons',
  knight: 'knights',
  crossbow: 'crossbowmen',
  pike: 'pikemen',
  rider: 'light riders',
  scout: 'scouts',
  sapper: 'sappers',
  hero_ysolt: 'Ysolt',
  hero_bram: 'Bram',
  hero_wren: 'Wren',
};
export const PIC = {
  raider: 'hammer',
  bowman: 'archer',
  footman: 'spear',
  armoured: 'shield',
  guard: 'swords',
  digger: 'moat',
  crew: 'men',
  captain: 'flag',
  redlord: 'skull',
  shield: 'wall',
  ladder: 'ladder',
  long_ladder: 'ladder',
  ram: 'ram',
  tower: 'siegetower',
  thrower: 'thrower',
  archer: 'archer',
  spear: 'spear',
  swords: 'swords',
  mason: 'mason',
  knight: 'knight',
  hero_ysolt: 'ysolt',
  hero_bram: 'bram',
  hero_wren: 'wren',
};
const DOT = icon('no such picture', 9);
for (const [k, alt] of [
  ['crossbow', 'crossbow'],
  ['pike', 'spear'],
  ['rider', 'knight'],
  ['scout', 'watchtower'],
  ['sapper', 'moat'],
])
  PIC[k] = icon(k + 'man', 9) !== DOT ? k + 'man' : k !== 'crossbow' && icon(k, 9) !== DOT ? k : icon(alt, 9) !== DOT ? alt : 'men';
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const colour = (table, key) => {
  const v = Defs.LOOKS[table]?.[key];
  let c = v && typeof v === 'object' ? (v.col ?? v.color) : v;
  if (typeof c === 'number') c = '#' + c.toString(16).padStart(6, '0');
  if (c && c[0] !== '#') c = '#' + c;
  return c || '#8a7a60';
};
export const lookName = (table, key) => {
  const v = Defs.LOOKS[table][key];
  return v && v.name ? v.name : cap(key);
};
export const many = (k, n) => (n === 1 && k !== 'redlord' ? ((Defs.UNIT[k] ?? Defs.ENGINE[k])?.name?.toLowerCase() ?? k) : (MANY[k] ?? k));
export const side = (a) =>
  ['south', 'southeast', 'east', 'northeast', 'north', 'northwest', 'west', 'southwest'][((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
export const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));
export const sides = (army) => list([...new Set((army.from || []).map((a) => 'the ' + side(a)))]);
export const parts = (army) => {
  const t = {};
  for (const q of army.parts || []) t[q.kind] = (t[q.kind] || 0) + q.count;
  return ORDER.filter((k) => t[k]).map((k) => [k, t[k]]);
};
export const men = (army) => (army.parts || []).reduce((n, q) => n + (Defs.UNIT[q.kind] ? q.count : 0), 0);
export const sky = (a) =>
  a.night && a.rain
    ? 'at night, in the rain'
    : a.night
      ? 'at night'
      : a.rain && a.mist
        ? 'in mist and rain'
        : a.rain
          ? 'in the rain'
          : a.mist
            ? 'in mist'
            : 'by day';
export const light = (a) => (a.night ? 'night' : a.rain ? 'rain' : a.mist ? 'mist' : 'day');
export const skyIcon = (a) => ({ night: 'moon', rain: 'rain', mist: 'mist', day: 'sun' })[light(a)];
export function cost(c = {}) {
  const a = [],
    b = [];
  for (const k of ['stone', 'wood', 'iron', 'food', 'gold']) {
    const n = Math.round(c[k] || 0);
    if (n > 0) a.push(`${n} ${k}`);
    else if (n < 0) b.push(`${-n} ${k}`);
  }
  if (!a.length && !b.length) return 'Free';
  return (a.length ? a.join(', ') : '') + (b.length ? (a.length ? '. Gives back ' : 'Gives back ') + b.join(', ') : '');
}
// the same as parts of a line; each part turns red when the store cannot pay it (see poor)
export function costEl(c = {}) {
  const e = document.createElement('span'),
    L = ['stone', 'wood', 'iron', 'food', 'gold'].filter((k) => Math.round(c[k] || 0) > 0);
  if (!L.length || L.length < Object.values(c).filter((n) => Math.round(n)).length) {
    e.textContent = cost(c);
    return e;
  }
  L.forEach((k, i) => {
    const s = document.createElement('span');
    s.dataset.need = k;
    s.dataset.n = Math.round(c[k]);
    s.textContent = `${Math.round(c[k])} ${k}`;
    e.append(i ? ', ' : '', s);
  });
  return e;
}
export function poor(root, store) {
  for (const s of root.querySelectorAll('[data-need]')) s.classList.toggle('poor', !!store && (store[s.dataset.need] || 0) < +s.dataset.n);
}
// price of ten tiles of wall, or one of anything else, as the tool is set now
export function price(t) {
  const p = new Piece();
  switch (t.do) {
    case 'wall':
      Object.assign(p, { kind: 'wall', mat: t.mat, h: Defs.WALL_H[t.h].h, top: t.top, a: { x: 0, y: 0 }, b: { x: 10, y: 0 } });
      break;
    case 'tower':
      Object.assign(p, { kind: 'tower', shape: t.shape, h: t.h, roof: t.roof, arm: t.arm });
      break;
    case 'gate':
      Object.assign(p, { kind: 'gate', sub: t.style, a: { x: 0, y: 0 }, b: { x: 4, y: 0 } });
      break;
    case 'trap':
    case 'house':
      Object.assign(p, { kind: t.do, sub: t.kind });
      break;
    case 'paint':
      return Defs.PAINT[t.g]?.cost ?? {};
    default:
      return {};
  }
  p.fit();
  return p.value();
}
export const nameOf = (p) =>
  ({
    wall: () => Defs.WALL[p.mat].name,
    tower: () => Defs.TOWER[p.shape].name,
    gate: () => Defs.GATE[p.sub].name,
    keep: () => Defs.KEEP.stages[p.stage - 1].name,
    trap: () => Defs.TRAP[p.sub].name,
    house: () => Defs.HOUSE[p.sub].name,
  })[p.kind]();
