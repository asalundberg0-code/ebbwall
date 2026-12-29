// The twelve sieges, the endless ones after them, and any army you ask for.
import { Defs } from './defs.js';
import { makeRng } from './world.js';
import { row_of, battle_row, LIKE } from './units.js';

const N = Math.PI,
  E = Math.PI / 2,
  S = 0,
  W = -Math.PI / 2; // where they come from: 0 is south (+y)

// Numbers of Defs that the balance tests wanted different. Table > key > field. Read through Armies.row() only.
const TUNE = {
  UNIT: {
    lord: {
      name: 'Your lord',
      help: 'Fights beside the reserve and keeps it steady.',
      team: 0,
      cost: {},
      hp: 260,
      speed: 1.6,
      run: 2.7,
      dmg: 20,
      every: 1.2,
      range: 0,
      reach: 1.1,
      melee: 20,
      armour: 0.55,
      nerve: 1,
    },
    archer: { dmg: 11, axe: 1.5 },
    spear: { axe: 2.5 },
    swords: { axe: 4 },
    mason: { axe: 5 },
    // only in the campaign's battles
    knight: {
      name: 'Knight',
      help: 'Rides twice as fast as men walk. The charge breaks men in the open, not set spears, marsh or walls.',
      team: 0,
      cost: { food: 10, iron: 8, gold: 30 },
      hp: 130,
      speed: 3.2,
      run: 5.4,
      dmg: 20,
      every: 1.3,
      range: 0,
      reach: 1.3,
      melee: 20,
      armour: 0.5,
      nerve: 0.8,
      axe: 3,
      horse: 1,
    },
    hero_ysolt: {
      name: 'Ysolt the captain',
      help: 'Men near her hold their nerve and hit harder.',
      team: 0,
      cost: {},
      hp: 180,
      speed: 1.7,
      run: 2.9,
      dmg: 14,
      every: 1.2,
      range: 0,
      reach: 1.2,
      melee: 14,
      armour: 0.55,
      nerve: 1,
      axe: 6,
    },
    hero_bram: {
      name: 'Bram the builder',
      help: 'Engines near him roll and hit faster, and are mended. In a castle he shores up walls.',
      team: 0,
      cost: {},
      hp: 300,
      speed: 1.6,
      run: 2.7,
      dmg: 22,
      every: 1.4,
      range: 0,
      reach: 1.1,
      melee: 22,
      armour: 0.45,
      nerve: 1,
      axe: 14,
    },
    hero_wren: {
      name: 'Wren the scout',
      help: 'Your archers near her see farther, and night and mist do not hinder them.',
      team: 0,
      cost: {},
      hp: 230,
      speed: 1.9,
      run: 3.3,
      dmg: 14,
      every: 2,
      range: 15,
      reach: 1,
      melee: 14,
      armour: 0.35,
      nerve: 1,
      axe: 3,
    },
  },
  ARM: { crossbow: { dmg: 42, every: 7, pierce: 2 } },
  ENGINE: { tower: { speed: 0.8, hp: 1000 } },
};

const REWARD = [
  { stone: 170, wood: 120, gold: 100 },
  { stone: 180, wood: 130, gold: 110 },
  { stone: 200, wood: 140, gold: 120 },
  { stone: 220, wood: 150, gold: 130 },
  { stone: 240, wood: 160, gold: 140 },
  { stone: 260, wood: 170, gold: 150 },
  { stone: 290, wood: 190, gold: 170 },
  { stone: 320, wood: 210, gold: 190 },
  { stone: 340, wood: 220, gold: 200 },
  { stone: 370, wood: 240, gold: 220 },
  { stone: 400, wood: 260, gold: 240 },
  { stone: 600, wood: 400, gold: 400 },
];

const LIST = [
  ['The hungry road', 'A band of raiders with axes. They chop at wood and rush through gaps.', [N + 0.3], [['raider', 14, 0]]],
  [
    'Behind the planks',
    'Bowmen walk behind big shields and shoot at the men on your walls.',
    [E],
    [
      ['raider', 14, 0],
      ['bowman', 12, 0],
      ['shield', 3, 0],
    ],
  ],
  [
    'Rungs',
    'They bring ladders. Low and normal walls can be climbed, high ones cannot.',
    [N - 0.5],
    [
      ['footman', 19, 0],
      ['raider', 8, 0],
      ['ladder', 3, 0],
      ['captain', 1, 0],
    ],
  ],
  [
    'The knock at the gate',
    'A ram on wheels, made for your gate. Marsh and fire slow it.',
    [S + 0.4],
    [
      ['footman', 21, 0],
      ['crew', 8, 0],
      ['bowman', 8, 0],
      ['ram', 1, 0],
      ['captain', 1, 0],
    ],
  ],
  [
    'Torches on the hill',
    'They come at night. Your archers see little without a beacon.',
    [W],
    [
      ['raider', 24, 0],
      ['footman', 20, 0],
      ['bowman', 10, 0],
      ['ladder', 5, 0],
      ['captain', 1, 0],
    ],
    'night',
  ],
  [
    'Two drums',
    'Two armies at once, from two sides.',
    [N, S - 0.5],
    [
      ['footman', 26, 0],
      ['ladder', 4, 0],
      ['bowman', 10, 0],
      ['captain', 1, 0],
      ['raider', 18, 1],
      ['footman', 10, 1],
      ['crew', 8, 1],
      ['ram', 1, 1],
    ],
  ],
  [
    'Bundles and iron',
    'Diggers fill your moat with bundles, and armored men walk over it.',
    [E + 0.4],
    [
      ['armoured', 28, 0],
      ['footman', 32, 0],
      ['digger', 14, 0],
      ['ladder', 5, 0],
      ['ram', 1, 0],
      ['crew', 8, 0],
      ['bowman', 12, 0],
      ['shield', 3, 0],
      ['captain', 1, 0],
    ],
  ],
  [
    'Falling stones',
    'Three stone throwers break walls from far off.',
    [N + 0.6, E],
    [
      ['footman', 40, 0],
      ['thrower', 3, 0],
      ['crew', 14, 0],
      ['bowman', 18, 0],
      ['shield', 3, 0],
      ['captain', 1, 0],
      ['armoured', 30, 1],
      ['raider', 18, 1],
      ['digger', 8, 1],
      ['ladder', 4, 1],
    ],
  ],
  [
    'Gray morning',
    'Mist and rain. Nobody sees far and tar will not light.',
    [W - 0.4, S],
    [
      ['footman', 34, 0],
      ['raider', 20, 0],
      ['ladder', 6, 0],
      ['digger', 8, 0],
      ['captain', 1, 0],
      ['armoured', 20, 1],
      ['ram', 2, 1],
      ['crew', 14, 1],
      ['digger', 6, 1],
    ],
    'rain mist',
  ],
  [
    'The walking house',
    'A siege tower as high as your tallest wall. Soft ground stops it.',
    [E - 0.3],
    [
      ['footman', 44, 0],
      ['armoured', 26, 0],
      ['tower', 2, 0],
      ['crew', 24, 0],
      ['digger', 12, 0],
      ['bowman', 20, 0],
      ['shield', 4, 0],
      ['ladder', 4, 0],
      ['captain', 1, 0],
    ],
  ],
  [
    'Every tool they own',
    'Rams, ladders, towers and throwers, all in the dark.',
    [N, W + 0.3],
    [
      ['footman', 38, 0],
      ['armoured', 18, 0],
      ['long_ladder', 5, 0],
      ['thrower', 2, 0],
      ['crew', 18, 0],
      ['bowman', 18, 0],
      ['digger', 10, 0],
      ['captain', 1, 0],
      ['raider', 30, 1],
      ['armoured', 16, 1],
      ['ram', 2, 1],
      ['tower', 1, 1],
      ['crew', 20, 1],
      ['digger', 8, 1],
    ],
    'night',
  ],
  [
    'The Red Lord',
    'He comes himself, with his guard, every tool, attacking from three sides at once.',
    [N + 0.2, E + 0.3, W - 0.3],
    [
      ['redlord', 1, 0],
      ['guard', 22, 0],
      ['footman', 34, 0],
      ['ram', 2, 0],
      ['thrower', 3, 0],
      ['crew', 26, 0],
      ['digger', 12, 0],
      ['bowman', 18, 0],
      ['shield', 3, 0],
      ['armoured', 22, 1],
      ['footman', 18, 1],
      ['tower', 1, 1],
      ['long_ladder', 3, 1],
      ['crew', 10, 1],
      ['digger', 8, 1],
      ['captain', 1, 1],
      ['raider', 34, 2],
      ['footman', 14, 2],
      ['ladder', 6, 2],
      ['digger', 8, 2],
      ['captain', 1, 2],
    ],
  ],
];

// What the full game wants to know of a soldier beside his numbers. In a battle these are columns of numbers (u_role, u_body, ...), a word is its place in
// the list, and the order never changes. What a kind is stands in units.js.
export const ROLE_IDS = ['line', 'shot', 'assault', 'shock', 'hunter', 'pierce', 'raider', 'scout', 'engineer', 'gun', 'siege', 'sky'],
  BODY_IDS = ['foot', 'horse', 'gun', 'steel'],
  WEAP_IDS = ['', 'blade', 'ball', 'burst', 'bolt', 'beam', 'shell', 'flame'], // '' = the arrows, bolts and blades of the old battle
  TRICK_IDS = ['', 'horse', 'stone', 'sea', 'wild', 'iron', 'fire', 'craft', 'vow'];
const RAD = [0.35, 0.6, 0.9, 1.5]; // tiles from the middle to the edge, by body

const cache = new Map(),
  old_kind = (k) => !!(Defs.UNIT[k] || TUNE.UNIT[k]); // one of the 23 (and the lord), who keep their rows in defs.js and here
export class Armies {
  static TUNE = TUNE;
  static row(table, key) {
    const k = table + key;
    let r = cache.get(k);
    if (!r) {
      const later = table === 'UNIT' && !old_kind(key) && battle_row(key); // ages 2 to 7 and the special kinds: units.js
      cache.set(k, (r = later || { ...(Defs[table][key] || {}), ...((TUNE[table] || {})[key] || {}) }));
    }
    return r;
  }
  // The old kind whose habits he has (LIKE in units.js), or his own name.
  static like(k) {
    const r = old_kind(k) ? null : row_of(k);
    return r ? (r.age === 1 ? r.base : LIKE[r.role === 'hunter' && r.body !== 'foot' ? '' : r.role]) || k : k;
  }
  // {role, body, weap, splash, min, rad, heads, trick, hero, idle} as numbers, for the columns of a battle.
  static fight(k) {
    const r = row_of(k) || {},
      old = old_kind(k), // he fights by the tables of the old battle
      at = (L, w) => Math.max(0, L.indexOf(w)),
      body = at(BODY_IDS, r.body);
    return {
      role: at(ROLE_IDS, r.role),
      body,
      weap: old ? 0 : at(WEAP_IDS, r.weapon),
      splash: r.splash || 0,
      min: r.min || 0,
      rad: r.rad || RAD[body],
      heads: r.crew || 1,
      trick: at(TRICK_IDS, r.kit),
      hero: k.startsWith('hero_') ? 1 : 0, // led off the field when badly hurt
      idle: k === 'mason' || k === 'crew' ? 1 : 0, // does not count as somebody who still fights
    };
  }
  static is_unit(k) {
    return old_kind(k) || !!row_of(k);
  }
  static reward(n) {
    return { ...REWARD[Math.max(0, Math.min(11, n - 1))] };
  }
  static _a(n, name, line, from, parts, sky = '') {
    return {
      n,
      name,
      line,
      night: sky.includes('night'),
      rain: sky.includes('rain'),
      mist: sky.includes('mist'),
      from,
      parts: parts.map((q) => ({ kind: q[0], count: q[1], at: q[2] })),
      reward: Armies.reward(n),
    };
  }
  static siege(n) {
    return n <= 12 ? Armies._a(Math.max(1, n), ...LIST[Math.max(1, n) - 1]) : Armies._endless(n);
  }
  static _endless(n) {
    const r = makeRng(n * 7919 + 17),
      R = (a, b) => a + (b - a) * r(),
      I = (k) => Math.floor(r() * k);
    const m = 1 + 0.12 * (n - 12),
      sides = 1 + I(3),
      from = [],
      a0 = r() * Math.PI * 2;
    for (let i = 0; i < sides; i++) {
      const a = a0 + (i * Math.PI * 2) / sides + R(-0.4, 0.4);
      from.push(Math.atan2(Math.sin(a), Math.cos(a)));
    }
    const sky = ['', '', 'night', 'rain', 'mist', 'rain mist', 'night rain'][I(7)],
      parts = [];
    let room = 380;
    for (let i = 0; i < sides; i++) {
      const q = m / sides;
      parts.push([i === 0 && n % 6 === 0 ? 'redlord' : 'captain', 1, i]);
      for (const [k, c, v] of [
        ['footman', 62, 0.3],
        ['armoured', 46, 0.3],
        ['raider', 40, 0.5],
        ['guard', 24, 0.5],
        ['bowman', 34, 0.3],
        ['digger', 22, 0.1],
        ['crew', 46, 0],
      ]) {
        const x = Math.round(Math.min(q * c * R(1 - v, 1 + v), room * 0.3));
        room = Math.max(room - x, 20);
        if (x > 0) parts.push([k, x, i]);
      }
      parts.push([['ladder', 'long_ladder'][I(2)], 2 + I(5), i]);
      for (const e of ['ram', 'tower', 'thrower', 'shield']) {
        const c = I(e === 'shield' ? 4 : 3);
        if (c > 0) parts.push([e, c, i]);
      }
    }
    const names = ['The long revenge', 'Red banners again', "The cousins' war", 'No rest', 'Drums in the valley', 'The sworn hundred'];
    const out = Armies._a(
      n,
      names[n % names.length],
      `Bigger than the last, from ${['one side', 'two sides', 'three sides'][sides - 1]}.`,
      from,
      parts,
      sky,
    );
    out.reward = { stone: Math.round(420 * m), wood: Math.round(280 * m), gold: Math.round(260 * m) };
    return out;
  }
  // Any army: parts as [{kind, count, at}] or {kind: count}. opts: name, line, night, rain, mist, from.
  static custom(parts, opts = {}) {
    const ps = Array.isArray(parts)
      ? parts.map((q) => [q.kind, q.count, q.at || 0])
      : Object.keys(parts)
          .filter((k) => parts[k] > 0)
          .map((k) => [k, parts[k], 0]);
    const out = Armies._a(0, opts.name || 'Your own army', opts.line || 'You asked for them.', opts.from || [N], ps);
    for (const k of ['night', 'rain', 'mist']) out[k] = !!opts[k];
    out.reward = { stone: 0, wood: 0, gold: 0 };
    return out;
  }
  static count(army) {
    let c = 0;
    for (const q of army.parts) if (Armies.is_unit(q.kind)) c += q.count;
    return c;
  }
}
