// Painted portraits of the people of the game. face() and child_face() give the numbers (src/sim/face.js); draw() paints them at any age, in any mood, dress and state.
// Pictures are painted once on the graphics chip and kept as bitmaps. warm() at the title screen gets the painter ready, so that the first picture is quick too.
import { N, face, child_face, kin_face, known, king, marshal, king_mood, KING_IDS, is_face, hash } from '../sim/face.js';
import { Defs } from '../sim/defs.js';
import { NAMES, COLS, VERT, SCULPT, PAINT } from './face_paint.js';
import { king_dress } from './king_look.js';
import { framed, view_of } from './house_art.js';
import { draw_sign } from './icons.js';
export { face, child_face, kin_face, known, king, marshal, king_mood, KING_IDS, is_face };

const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  mix = (a, b, t) => a + (b - a) * t,
  ss = (a, b, x) => {
    const t = cl((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
const curve = (p, x) => {
  if (x <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) if (x <= p[i][0]) return mix(p[i - 1][1], p[i][1], (x - p[i - 1][0]) / (p[i][0] - p[i - 1][0]));
  return p.at(-1)[1];
};
const hex = (h) => {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => (v / 255) ** 2);
  },
  ramp = (l, t) => curve3(l, t),
  curve3 = (l, t) =>
    [0, 1, 2].map((i) =>
      curve(
        l.map(([x, c]) => [x, c[i]]),
        t,
      ),
    );
const times = (c, k) => c.map((v, i) => v * (k.length ? k[i] : k)),
  blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const SKINS = [
  [0, hex('#e8bda0')],
  [0.25, hex('#dcaa86')],
  [0.45, hex('#bd8f6e')],
  [0.68, hex('#8a6047')],
  [1, hex('#513a2e')],
];
const HAIRS = [
  [0, hex('#1d1512')],
  [0.2, hex('#38241a')],
  [0.4, hex('#5f3c22')],
  [0.6, hex('#96683a')],
  [0.78, hex('#c39b5e')],
  [0.8, hex('#5f3223')],
  [0.9, hex('#7c4830')],
  [1, hex('#966644')],
];
const IRIS = { grey: '#8b9396', blue: '#66859c', green: '#76875f', hazel: '#96753c', brown: '#6d421f', dark: '#3b2114' };

// ---------------------------------------------------------------- dress. hat, cl (cut), pr (thing in the hand), a and b (cloth), h (hat), bg (two colours behind)
export const HATS = {
  none: 0,
  coif: 1,
  wimple: 2,
  hood: 3,
  straw: 4,
  chaperon: 5,
  crown: 6,
  helm: 7,
  fur: 8,
  feather: 9,
  kerchief: 10,
  circlet: 11,
  wreath: 12,
  cap: 13,
  leather: 14,
  winged: 15,
  tricorne: 16,
  tall: 17,
  peaked: 18,
  beret: 19,
  turban: 20,
  bear: 21,
  plume: 22,
  teeth: 23,
  wheat: 24,
  headset: 26,
  goggles: 27,
};
const CUT = {
    tunic: 0,
    gown: 1,
    fur: 2,
    apron: 3,
    mail: 4,
    cowl: 5,
    plate: 6,
    shawl: 7,
    swaddle: 8,
    ermine: 9,
    coat: 10,
    uniform: 11,
    suit: 12,
    tech: 13,
    space: 14,
    ruff: 15,
  },
  THING = {
    none: 0,
    keys: 1,
    hammer: 2,
    sword: 3,
    book: 4,
    mug: 5,
    herbs: 6,
    dividers: 7,
    bow: 8,
    purse: 9,
    sceptre: 10,
    axe: 11,
    quiver: 12,
    wheat: 13,
  };
const OUT = {
  steward: { hat: 'cap', cut: 'gown', pr: 'keys', a: '#24485a', b: '#c8a24a', h: '#1d2b38', bg: ['#6c6a4c', '#2e3026'] },
  captain: { hat: 'helm', cut: 'mail', pr: 'sword', a: '#9c2a22', b: '#d6b04c', h: '#777777', bg: ['#7a6d58', '#332a22'] },
  smith: { hat: 'leather', cut: 'apron', pr: 'hammer', a: '#a8793c', b: '#5b3b22', h: '#5b3a20', bg: ['#8a4a26', '#2b1a14'], soot: 1 },
  priest: { hat: 'none', cut: 'cowl', pr: 'book', a: '#3d342e', b: '#cabb98', h: '#3d342e', bg: ['#7b7d70', '#37392f'], tonsure: 1, she: 'wimple' },
  brewer: {
    hat: 'kerchief',
    cut: 'apron',
    pr: 'mug',
    a: '#6f8142',
    b: '#d8c48c',
    h: '#e0cf9f',
    bg: ['#a07a3a', '#3d2a16'],
    he: 'cap',
    hh: '#8c5a2c',
  },
  healer: { hat: 'kerchief', cut: 'shawl', pr: 'herbs', a: '#7690a0', b: '#d9cdb0', h: '#e6dec8', bg: ['#66754f', '#28301f'], he: 'coif' },
  builder: { hat: 'straw', cut: 'tunic', pr: 'dividers', a: '#b4562a', b: '#e0c081', h: '#cfa85a', bg: ['#8f8a78', '#3f3c34'] },
  huntsman: { hat: 'feather', cut: 'tunic', pr: 'bow', a: '#3b5a2c', b: '#c0522a', h: '#2f4a26', bg: ['#8a7a45', '#2c2c18'], feather: 1 },
  merchant: { hat: 'chaperon', cut: 'fur', pr: 'purse', a: '#6a2c55', b: '#d5a740', h: '#7c1f3a', bg: ['#54706c', '#1f2d2c'] },
  reeve: { hat: 'straw', cut: 'shawl', pr: 'wheat', a: '#7d6a34', b: '#a9553a', h: '#6b5230', bg: ['#93814a', '#34301a'] },
  ruler: { hat: 'crown', cut: 'ermine', pr: 'sceptre', a: '#9e2b2b', b: '#26406e', h: '#d9a631', bg: ['#7d2a20', '#3a120e'], gild: 2 },
  consort: { hat: 'circlet', cut: 'gown', pr: 'none', a: '#26406e', b: '#d9b45a', h: '#d9a631', bg: ['#7d2a20', '#3a120e'], gild: 1 },
  heir: { hat: 'circlet', cut: 'fur', pr: 'none', a: '#9e2b2b', b: '#d9a631', h: '#d9a631', bg: ['#26406e', '#101c33'], gild: 1 },
  kin: { hat: 'none', cut: 'gown', pr: 'none', a: '#8c3a3a', b: '#d9b45a', h: '#3a3040', bg: ['#5d6b62', '#252c28'] },
  folk: { hat: 'none', cut: 'tunic', pr: 'none', a: '#8a6a44', b: '#c9b080', h: '#8a6a44', bg: ['#7d7355', '#332d20'] },
  crag: { hat: 'fur', cut: 'fur', pr: 'none', a: '#46546c', b: '#d9d2c0', h: '#39445a', bg: ['#8a92a0', '#2c323e'], gild: 1, rank: 1 },
  vale: {
    hat: 'chaperon',
    cut: 'gown',
    pr: 'none',
    a: '#c7962e',
    b: '#7a1f1a',
    h: '#7a1f1a',
    bg: ['#8fa2a8', '#35474e'],
    gild: 1,
    rank: 1,
    feather: 2,
    face: 'glad',
  },
  mere: { hat: 'chaperon', cut: 'fur', pr: 'purse', a: '#5d86a6', b: '#e3dcc6', h: '#2c4a66', bg: ['#7f97a3', '#26343f'], gild: 1, face: 'glad' },
  holt: { hat: 'hood', cut: 'shawl', pr: 'bow', a: '#4a5b34', b: '#cc6a27', h: '#3b4a2a', bg: ['#77804f', '#262c18'], face: 'proud' },
  tor: { hat: 'helm', cut: 'mail', pr: 'axe', a: '#3a3638', b: '#c8a24a', h: '#777777', bg: ['#83807c', '#2b2a2c'], rank: 1 },
  ysolt: { hat: 'winged', cut: 'plate', pr: 'sword', a: '#9e2b2b', b: '#d9d2c0', h: '#c9ced2', bg: ['#8a7a5c', '#3a3024'] },
  bram: { hat: 'leather', cut: 'apron', pr: 'quiver', a: '#a5793f', b: '#d9a631', h: '#5a3a22', bg: ['#83806e', '#36332a'] },
  wren: { hat: 'hood', cut: 'tunic', pr: 'bow', a: '#5a5136', b: '#e8e2d2', h: '#3d4a3a', bg: ['#5f7486', '#1c2733'], feather: 2 },
};
const ALIAS = {
  trader: 'merchant',
  'master builder': 'builder',
  master_builder: 'builder',
  mason: 'builder',
  hunter: 'huntsman',
  guard: 'captain',
  hero_ysolt: 'ysolt',
  hero_bram: 'bram',
  hero_wren: 'wren',
  spouse: 'consort',
  wife: 'consort',
  husband: 'consort',
  lord: 'ruler',
  lady: 'ruler',
  child: 'kin',
  sibling: 'kin',
  cousin: 'kin',
  family: 'kin',
  fenwick: 'king:fen:1',
  fen: 'king:fen:1',
  ember: 'king:ember:1',
};
export const JOBS_DRAWN = Object.keys(OUT);
const DYES = ['#8a6a44', '#6f7a4a', '#5a7186', '#a2603a', '#7a4a52', '#4f6a5c', '#a88c4e', '#6d5f77', '#94473a', '#587078'];
const SILKS = [
  ['#8c3a3a', '#d9b45a'],
  ['#2f4a6e', '#cdb98a'],
  ['#4a5b34', '#d0a24a'],
  ['#6a3f63', '#c9b27a'],
  ['#3f6466', '#d9c08a'],
  ['#a8762e', '#5a2a22'],
  ['#54483f', '#b98a4a'],
];
const BACKS = [
  ['#7d7355', '#332d20'],
  ['#6f7f74', '#28332f'],
  ['#8a6a4a', '#36241a'],
  ['#77808a', '#2b3138'],
  ['#86744a', '#32290f'],
  ['#6b6250', '#2a2119'],
];
const SEASON = { spring: [0.96, 1.1, 0.92], summer: [1.1, 1.03, 0.82], autumn: [1.12, 0.92, 0.74], winter: [0.86, 0.98, 1.16] };

// moods: inner and outer brow, lids, mouth curve, open mouth, one side, look aside and down, nod, tilt
const M0 = { bin: 0, bout: 0, up: 0, lo: 0, mc: 0, mo: 0, ma: 0, gx: 0, gy: 0, pit: 0, rol: 0, by: 0 };
const MOODS = {
  calm: {},
  glad: { bin: 0.012, bout: 0.014, up: -0.012, lo: 0.016, mc: 0.062, mo: 0, pit: -0.02, rol: 0.04 },
  merry: { bin: 0.022, bout: 0.026, up: -0.018, lo: 0.022, mc: 0.085, mo: 0.022, pit: -0.05, rol: 0.06 },
  proud: { bin: 0.012, bout: 0.036, up: -0.022, lo: -0.002, mc: 0.014, pit: -0.13, gy: -0.1, rol: -0.02 },
  worried: { bin: 0.066, bout: -0.034, up: 0.012, lo: -0.004, mc: -0.04, gx: -0.05, pit: 0.05, rol: 0.05 },
  angry: { bin: -0.07, bout: 0.026, up: -0.018, lo: 0.014, mc: -0.05, pit: 0.09, gy: 0.06 },
  grieving: { bin: 0.074, bout: -0.052, up: -0.036, lo: 0.004, mc: -0.066, gy: -0.26, gx: -0.1, pit: 0.17, rol: 0.09 },
  sly: { bin: -0.028, bout: 0.03, up: -0.028, lo: 0.018, mc: 0.026, ma: 0.034, gx: 0.3, pit: 0.05, rol: -0.05 },
  afraid: { bin: 0.075, bout: 0.0, up: 0.03, lo: 0.006, mc: -0.03, mo: 0.02 },
  // the five faces of a king
  warm: { bin: 0.026, bout: 0.004, up: -0.014, lo: 0.022, mc: 0.085, mo: 0, pit: -0.02, rol: 0.05 },
  cool: { bin: -0.012, bout: 0.02, up: -0.03, lo: 0.004, mc: -0.024, gx: 0.26, pit: -0.08 },
  cross: { bin: -0.085, bout: 0.05, up: -0.016, lo: 0.018, mc: -0.075, pit: 0.12, gy: 0.08 },
  gloating: { bin: -0.03, bout: 0.045, up: -0.026, lo: 0.026, mc: 0.11, mo: 0.03, ma: 0.03, pit: -0.11, gy: -0.1, rol: -0.06, by: 0.05 },
};
const MOOD_ALIAS = {
  happy: 'glad',
  content: 'glad',
  sad: 'grieving',
  grief: 'grieving',
  fear: 'afraid',
  bitter: 'angry',
  cunning: 'sly',
  uneasy: 'worried',
  '': 'calm',
};
export const MOOD_NAMES = Object.keys(MOODS);
// a word, or the 0..100 of the rules of people with the traits of the person
export function mood_of(m, traits = []) {
  if (typeof m === 'string') {
    m = MOOD_ALIAS[m] ?? m;
    return MOODS[m] ? m : 'calm';
  }
  if (!Number.isFinite(m)) return 'calm';
  const t = (k) => traits.includes?.(k);
  if (m <= 1 && m > 0) m *= 100;
  return m < 22
    ? t('gloomy') || t('kind')
      ? 'grieving'
      : 'angry'
    : m < 40
      ? t('hot') || t('hard')
        ? 'angry'
        : 'worried'
      : t('proud')
        ? 'proud'
        : t('greedy') || (t('clever') && m < 60)
          ? 'sly'
          : m >= 78
            ? t('merry')
              ? 'merry'
              : 'glad'
            : m >= 62 || t('merry')
              ? 'glad'
              : 'calm';
}

// ---------------------------------------------------------------- the person now: every number the painter needs
export function pose(f, o = {}) {
  f = face(f);
  const g = (k) => f.n[N[k]],
    v = (k) => (f.n[N[k]] - 0.5) * 2,
    sd = (k) => {
      const x = Math.sin(f.s * 12.9898 + k * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
  const age = cl(Number.isFinite(+o.age) ? +o.age : 35, 0, 110),
    she = /^(f|w|g)/i.test(o.sex || 'm') ? 1 : 0,
    he = 1 - she,
    size = o.size || 96,
    small = size <= 64;
  const kid = curve(
      [
        [0, 1],
        [2, 0.9],
        [6, 0.64],
        [10, 0.42],
        [14, 0.2],
        [18, 0],
      ],
      age,
    ),
    old = curve(
      [
        [28, 0],
        [36, 0.13],
        [45, 0.36],
        [55, 0.51],
        [65, 0.66],
        [75, 0.86],
        [85, 1],
      ],
      age,
    ),
    teen = ss(10, 18, age),
    man = he * teen,
    K = (t) => 1 - kid * t;
  let job = String(o.job || '');
  job = ALIAS[job] ?? job;
  const royal = king_dress(job);
  if (!OUT[job] && !royal) job = o.rank === 'ruler' ? 'ruler' : o.rank && o.rank !== 'folk' ? 'kin' : 'folk';
  if (o.rank === 'ruler' && !K_LORD[job] && !royal) job = 'ruler';
  let out = { ...(royal || OUT[job]) };
  if (age < 14 && !K_LORD[job] && !royal)
    out = {
      ...OUT[o.rank === 'ruler' ? 'heir' : o.rank && o.rank !== 'folk' ? 'kin' : 'folk'],
      ...(o.rank === 'heir' || o.rank === 'ruler' ? { hat: 'circlet', gild: 1 } : {}),
    };
  if (job === 'folk' || job === 'kin') {
    const d = Math.floor(sd(3) * DYES.length);
    if (job === 'folk') {
      const old_enough = age >= 27;
      out.a = DYES[d];
      out.b = DYES[(d + 3) % DYES.length];
      out.h = DYES[(d + 6) % DYES.length];
      out.bg = BACKS[Math.floor(sd(16) * BACKS.length)];
      out.cut = she ? (sd(4) < 0.5 ? 'shawl' : 'tunic') : sd(4) < 0.3 ? 'shawl' : 'tunic';
      out.hat =
        age < 14
          ? 'none'
          : she
            ? ['kerchief', 'none', old_enough ? 'wimple' : 'none', 'kerchief', 'none'][Math.floor(sd(5) * 5)]
            : ['none', 'coif', 'hood', 'none', 'straw'][Math.floor(sd(5) * 5)];
    }
  }
  if (job === 'kin')
    out.bg = [
      ['#5d6b62', '#252c28'],
      ['#6b5a4c', '#2b211a'],
      ['#56657a', '#20283a'],
      ['#6f6440', '#2c2714'],
      ['#6a4e4a', '#2c1a18'],
    ][Math.floor(sd(16) * 5)];
  if (job === 'kin' && age >= 3) {
    const [a, b] = SILKS[Math.floor(sd(17) * SILKS.length)];
    out.a = a;
    out.b = b;
    out.cut = age < 14 ? 'gown' : ['gown', 'gown', 'fur', 'gown'][Math.floor(sd(18) * 4)];
    out.hat = she && age > 24 && sd(19) < 0.4 ? 'wimple' : he && age > 14 && sd(19) < 0.3 ? 'cap' : 'none';
    out.h = she ? '#e2d6bc' : b;
  }
  if (she && out.she) out.hat = out.she;
  if (he && out.he) {
    out.hat = out.he;
    out.h = out.hh || out.h;
  }
  const dye = (k) => (!k ? '' : k[0] === '#' ? k : Defs.LOOKS.colours[k] || ''),
    L = { c1: dye(o.look?.c1), c2: dye(o.look?.c2) };
  if (L.c1 && (out.gild === 2 || job === 'heir' || job === 'consort' || job === 'captain')) {
    if (job === 'consort') {
      out.a = L.c2 || out.a;
      out.b = L.c1;
    } else {
      out.a = L.c1;
      out.b = L.c2 || out.b;
    }
  }
  if (o.hat) out.hat = o.hat;
  const noble = (!!o.rank && o.rank !== 'folk') || !!out.gild;
  if (age < 3) out = { ...out, hat: age < 1.2 ? 'coif' : out.hat === 'circlet' ? 'none' : out.hat, cut: 'swaddle', pr: 'none' };
  const mood = MOODS[mood_of(o.mood ?? out.face ?? 'calm', o.traits)],
    ill = o.ill ? (typeof o.ill === 'number' ? cl(o.ill) : 1) : 0,
    dead = !!o.dead,
    stone = dead && o.dead !== 'faded',
    wound = o.wound || o.wounded ? 1 : 0;
  const X = { ...M0, ...mood };
  if (royal) X.up += 0.008;
  if (royal) for (const k of ['bin', 'bout', 'up', 'mc', 'mo']) X[k] *= 1.3; // a king is read from across the room
  if (ill) {
    X.up -= 0.022;
    X.mc -= 0.014;
    X.bin += 0.02;
    X.pit += 0.05;
    X.rol += 0.05;
  }
  if (dead) Object.assign(X, M0);
  const u = {},
    C = {};
  const len = v('length'),
    W = v('width');
  // where he looks: half to one side, the light is on his left
  const turn = f.s % 2 ? 1 : -1;
  u.yaw = turn * (0.2 + 0.32 * sd(1));
  if (stone) u.yaw = turn * 0.3;
  u.byaw = turn > 0 ? 0.62 : -0.5;
  u.yaw -= u.byaw;
  u.pitch = X.pit + 0.1 * old * (age > 60 ? 1 : 0.4) + 0.04 * kid;
  u.roll = X.rol * turn + 0.05 * (sd(2) - 0.5);
  u.seed = sd(9) * 10;
  // bones
  u.SKW = 1 + 0.05 * W + 0.03 * kid;
  u.SKH = 1 + 0.03 * len + 0.02 * kid;
  u.W = mix(1 + 0.15 * W + 0.03 * man - 0.055 * she, 1.1 + 0.05 * W, kid * 0.8);
  u.JW = mix(0.485 + 0.095 * v('jaw') + 0.045 * man - 0.075 * she, 0.4 + 0.02 * v('jaw'), kid * 0.85);
  u.JY = mix(-0.6 - 0.05 * len - 0.03 * v('jaw'), -0.48, kid);
  const face_len = 0.09 * len + 0.03 * man - 0.035 * she;
  u.CY = mix(-1.06 - 1.25 * face_len - 0.035 * v('chin'), -0.84, kid * 0.95);
  u.CZ = mix(0.6 + 0.095 * v('chin') + 0.015 * man, 0.5, kid * 0.8);
  u.CR = mix(0.15 + 0.032 * v('jaw') + 0.022 * man - 0.034 * she, 0.135, kid * 0.7);
  u.CB = (g('cheek') * 0.9 - 0.1) * K(0.95);
  u.FAT = mix((g('build') - 0.5) * 1.9 + 0.1 - old * 0.45 + 0.12 * she, 1.15, ss(0.12, 0.8, kid));
  u.HOL = cl((0.55 - g('build')) * 0.9 + (g('cheek') - 0.5) * 0.5 + old * 0.55 + ill * 0.55 - 0.1) * K(1);
  u.BR = (0.1 + 0.75 * g('brow') * (0.45 + 0.55 * man) + 0.12 * old) * K(0.95);
  // eyes
  u.EX = mix(0.315 + 0.03 * v('gap'), 0.325, kid * 0.6);
  u.EY = mix(0.0, -0.13, kid);
  u.ES = mix(1.06 + 0.13 * v('eyes') + 0.08 * she - 0.02 * man, 1.3 + 0.06 * v('eyes'), kid) - 0.05 * old;
  u.ET = 0.02 + 0.09 * (sd(6) - 0.4) - 0.07 * old;
  const sl = 0.5 + 0.5 * sd(7);
  u.LIDU =
    cl(0.074 + 0.012 * v('eyes') * 0.8 - 0.006 * man + 0.014 * kid - 0.012 * old + 0.022 * (sd(23) - 0.6) * teen, 0.04, 0.11) * (1 + X.up / 0.079);
  u.LIDL = cl(0.043 - X.lo + 0.004 * kid, 0.012, 0.07);
  if (dead) {
    u.LIDU = stone ? 0.0 : 0.05;
    u.LIDL = stone ? 0.006 : 0.035;
  }
  u.GX = -(u.yaw + u.byaw) * (sd(24) < 0.25 && !small ? 0.35 : 0.95) + X.gx * turn * -1;
  u.GY = X.gy - 0.04 + 0.6 * u.pitch * 0;
  // nose
  u.NL = mix(-0.405 - 0.095 * v('nose') - 0.25 * face_len - 0.035 * old + 0.04 * she, -0.37, kid * 0.95);
  u.NP = mix(1.03 + 0.095 * g('nose') + 0.045 * g('hook') + 0.015 * man - 0.035 * she + 0.02 * old, 0.93, kid * 0.95);
  u.NW = mix(0.02 + 1.05 * g('wide') * (0.48 + 0.52 * man) + 0.12 * old, 0.25 + 0.3 * g('wide'), kid * 0.6);
  u.NH = 0.095 * (g('hook') - 0.45) * (1 - 0.35 * she) * K(0.95);
  u.NR = mix(0.088 - 0.014 * she + 0.022 * g('wide') + 0.008 * man + 0.01 * old, 0.074, kid);
  u.NU = mix(0.035 - 0.075 * g('hook') - 0.03 * old + 0.012 * she, 0.06, kid * 0.95);
  // mouth
  u.MY = mix(-0.735 - 0.7 * face_len - 0.03 * v('nose'), -0.6, kid * 0.97);
  u.MW = mix(0.235 + 0.028 * W + 0.02 * g('lips') + 0.012 * man + 0.012 * old, 0.185, kid * 0.85);
  u.LU = mix(0.08 + 0.85 * g('lips') + 0.3 * she, 0.75, kid * 0.7) * (1 - 0.6 * old);
  u.LL = mix(0.16 + 0.8 * g('lips') + 0.26 * she, 0.85, kid * 0.7) * (1 - 0.5 * old);
  u.MC = X.mc + 0.012 - 0.03 * old + 0.026 * (sd(22) - 0.5) + 0.008 * kid;
  u.MO = X.mo;
  u.MA = X.ma * turn + 0.012 * (sd(8) - 0.5);
  u.EAR = mix(0.94 + 0.14 * sd(10) + 0.05 * man, 0.92, kid);
  u.NK = mix(0.375 + 0.085 * g('build') * (0.6 + 0.4 * man) + 0.075 * man - 0.03 * she - 0.03 * old, 0.27, kid);
  u.SH = mix(0.9 + 0.16 * g('build') + 0.14 * man - 0.05 * she - 0.08 * old, 0.4, ss(0, 1, kid * 1.02));
  if (f.mark === 'crooked') {
    u.NH += 0.05;
    u.MA += 0.02;
  }
  // brows
  const r1 = sd(20) - 0.5,
    r2 = sd(21) - 0.5,
    r3 = sd(22) - 0.5;
  u.BIN = X.bin + 0.03 * r1 - 0.012 * man;
  u.BOUT = X.bout - 0.02 * old + 0.035 * r2 + 0.008 * she;
  u.BTH = (0.033 + 0.026 * g('brow')) * (1 - 0.18 * she) * K(0.55) * (1 + 0.25 * man * old);
  Object.assign(u, {
    OLD: old,
    KID: kid,
    ILL: ill,
    WOUND: wound,
    MARK: { mole: 1, scar: age > 16 ? 2 : 0, freckles: 3, crooked: 4, gap: 5, port: 6 }[f.mark] || 0,
    SEX: she,
    STONE: stone ? 1 : 0,
    FADE: dead && !stone ? 1 : 0,
    GILD: dead ? 0 : out.gild || 0,
    SOOT: out.soot ? 1 : 0,
    CLOSE: 0,
    RANKG: out.rank || (o.rank === 'ruler' && 0) || 0,
    TEAR: (MOOD_ALIAS[o.mood] ?? o.mood) === 'grieving' && !dead ? 1 : 0,
    SWEAT: ill,
    BUILD: g('build'),
    PSIDE: turn,
    FEATH: out.feather || 0,
    BUP: mix(0.26, 0.42, kid) - 0.06 * old,
    EYEW: dead ? 0 : { none: 0, brass: 1, round: 2, dark: 3, patch: 4, lens: 5 }[out.eyes] || 0,
    EARR: dead ? 0 : out.rings || 0,
    PNT: dead ? 0 : { stripe: 1, tears: 2, burn: 3, star: 4, chin: 5 }[out.paint] || 0,
    FURC: out.collar ? 1 : 0,
    MED: out.medals && !dead ? 1 : 0,
    BASY: X.by + (out.arch || 0),
  });
  // hair
  const curl = g('curl'),
    grey = cl(ss(38 + 22 * sd(11), 66 + 14 * sd(11), age) * 1.15);
  let hs = she ? ['braids', 'loose', 'wreath', 'parted', 'curls', 'locks'][f.hf % 6] : ['crop', 'bowl', 'back', 'long', 'curls', 'locks'][f.hm % 6];
  if (out.hair) hs = out.hair;
  const thin = (out.hair ? 0 : he) * ss(26, 70, age) * cl(sd(12) * 1.7 - 0.35);
  let H = { HT: 0.07, HL: 0.66, HR: 0.02, HS: 1, HW: 0.1, HC: curl > 0.55 ? curl : curl * 0.3, HF: 0, HB: 0, HP: 0, HN: 0 };
  if (hs === 'crop') Object.assign(H, { HT: 0.055, HL: 0.68, HR: 0.05 + 0.08 * sd(13) });
  if (hs === 'bowl') Object.assign(H, { HT: 0.13, HF: 0.85, HL: 0.62 });
  if (hs === 'back') Object.assign(H, { HT: 0.1, HP: 1, HL: 0.7, HR: 0.1, HS: -0.45, HW: 0.1 });
  if (hs === 'long') Object.assign(H, { HT: 0.1, HS: -1.3 - 0.3 * sd(14), HW: 0.22, HL: 0.66 });
  if (hs === 'curls') Object.assign(H, { HT: 0.17, HC: Math.max(curl, 0.75), HL: 0.62, HS: she ? -0.95 : 0.0, HW: 0.38 });
  if (hs === 'locks') Object.assign(H, { HT: 0.12, HS: -0.62, HW: 0.26, HF: 0.35, HL: 0.64, HC: Math.max(H.HC, 0.3) });
  if (hs === 'braids') Object.assign(H, { HT: 0.07, HP: 0.6, HN: 1, HL: 0.7, HR: 0.04 });
  if (hs === 'loose') Object.assign(H, { HT: 0.1, HS: -2.0, HW: 0.34, HL: 0.68 });
  if (hs === 'wreath') Object.assign(H, { HT: 0.07, HP: 0.8, HN: 3, HL: 0.68 });
  if (hs === 'parted') Object.assign(H, { HT: 0.09, HS: -0.9, HW: 0.3, HL: 0.72, HP: 0.3 });
  if (hs === 'hawk') Object.assign(H, { HT: 0.3, HF: -1, HL: 0.86, HR: 0.1 });
  if (hs === 'bald') Object.assign(H, { HT: 0, HS: 1 });
  if (hs === 'tower') Object.assign(H, { HT: 0.34, HP: 0.8, HL: 0.76, HS: -1.5, HW: 0.26, HC: 0.55 });
  if (she && age < 14 && hs === 'wreath') H.HN = 1;
  if (age < 4) {
    H = { ...H, HT: mix(0.028, 0.07, age / 4), HS: age < 2 ? 1 : Math.max(H.HS, -0.4), HN: 0, HL: 0.72, HR: 0.05, HC: Math.max(H.HC, 0.35), HF: 0 };
  }
  H.HL -= 0.1 * kid;
  H.HL += 0.05 * old * he;
  H.HR += 0.16 * thin;
  H.HT *= 1 - 0.35 * thin - 0.15 * old;
  if (thin > 0.62) {
    H.HB = mix(0.45, 1.02, (thin - 0.62) / 0.38);
    H.HL += 0.1;
  }
  if (out.tonsure && he) {
    H.HB = Math.max(H.HB, 0.62);
    H.HL = 0.66;
    H.HS = 1;
    H.HP = 0;
    H.HT = 0.09;
    H.HN = 0;
  }
  const hat = HATS[out.hat] ?? 0;
  if (hat >= 23) {
    H.HT = Math.min(H.HT, out.hair === 'tower' ? 0.2 : 0.12);
    if (hat === 26) u.EAR = 0.05;
  } else if (hat) {
    H.HT = Math.min(H.HT, 0.055);
    H.HB = 0;
    H.HF = 0;
    if ([1, 2, 3, 7, 10, 14, 21].includes(hat)) u.EAR *= [10, 14].includes(hat) ? 1 : 0.05;
    if (hat === 1 || hat === 14) H.HT = 0.004;
    if (hat === 10) H.HT = Math.min(H.HT, 0.05);
    if ([1, 2, 3, 7, 21].includes(hat)) {
      H.HN = hat === 3 || hat === 21 ? (H.HN === 1 ? 2 : 0) : H.HN === 1 && hat !== 2 && hat !== 7 ? 1 : 0;
      H.HS = 1;
      H.HW = 0.05;
      if (hat === 2 || hat === 7) H.HT = 0.0;
    }
    if (H.HN === 3 && hat && hat !== 11) {
      H.HN = 0;
      if (![1, 2, 3, 7].includes(hat)) {
        H.HS = -1.5;
        H.HW = 0.2;
      }
    }
    if (hat === 5) H.HS = Math.max(H.HS, -0.6);
  }
  Object.assign(u, H, { HG: hat, CL: CUT[out.cut] ?? 0, PR: small || o.plain || dead || age < 14 ? 0 : THING[out.pr] || 0, GREY: grey });
  if (u.EAR < 0.2 && [1, 2, 3, 7, 21].includes(hat)) u.EARR = 0;
  if (out.x) for (const k in out.x) if (k !== 'GREY') u[k] += out.x[k] * (k === 'GX' ? turn : 1);
  if (out.x?.GREY !== undefined) u.GREY = out.x.GREY;
  // beard
  const grown = he * ss(16, 23, age),
    bd = o.beard ?? f.beard;
  u.STUB = 0;
  u.BRD = 0;
  u.BRL = 0;
  u.MOU = 0;
  u.BRF = 0;
  if (grown > 0.05 && !(age < 3)) {
    const G = grown;
    const b = {
      none: [0.12, 0, 0, 0, 0],
      stubble: [0.95, 0, 0, 0, 0],
      short: [0.85, 0.074, 0, 0.05, 0],
      full: [0.85, 0.105, 0.12, 0.08, 0],
      long: [0.85, 0.11, 0.62, 0.09, 0],
      moustache: [0.35, 0, 0, 0.1, 0],
      goatee: [0.35, 0.08, 0.1, 0.07, 1],
      fork: [0.8, 0.1, 0.42, 0.08, 2],
    }[bd] || [0, 0, 0, 0, 0];
    u.STUB = b[0] * G;
    u.BRD = b[1] * G;
    u.BRL = b[2] * G;
    u.MOU = b[3] * G;
    u.BRF = b[4];
    if (age < 23) {
      u.BRL = 0;
      u.BRD *= 0.5;
    }
    if (u.BRD < 0.05) u.BRD = u.BRL = 0;
  }
  // colours
  let skin = ramp(SKINS, g('skin'));
  if (kid > 0.3) skin = blend(skin, times(skin, [1.05, 1.03, 1.02]), kid);
  skin = blend(skin, times(skin, [0.95, 0.92, 0.86]), old * 0.6);
  const fair = 1 - g('skin');
  C.skinC = skin;
  let hair = out.mane ? hex(out.mane) : ramp(HAIRS, g('tone'));
  if (kid > 0.25 && g('tone') > 0.25 && g('tone') < 0.79) hair = blend(hair, HAIRS[4][1], kid * 0.55);
  C.hairC = hair;
  C.browC = blend(times(hair, 0.42), [0.36, 0.34, 0.32], grey * 0.75);
  C.irisC = hex(IRIS[f.iris] || IRIS.brown);
  C.lipC = times(blend(skin, [0.52, 0.1, 0.08], 0.4 + 0.2 * she * (1 - 0.7 * old) * teen), [1 - 0.12 * ill, 1 - 0.02 * ill, 1 + 0.1 * ill]);
  if (ill) C.lipC = blend(C.lipC, [0.3, 0.2, 0.21], 0.5 * ill);
  const dull = (h, k = 0.22) => {
    const c = hex(h),
      l = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15;
    return c.map((v) => mix(v, l, k) * 0.88);
  };
  C.clA = dull(out.a);
  C.clB = dull(out.b, 0.12);
  C.hatC = dull(out.h);
  const t = SEASON[o.season] || [1, 1, 1];
  C.bgA = times(hex(out.bg[0]), t);
  C.bgB = times(hex(out.bg[1]), t);
  C.pntC = hex(out.ink || '#ffffff');
  if (dead) {
    C.bgA = hex('#6d6a5e');
    C.bgB = hex('#2f2d28');
  }
  // the frame of the picture: small ones come close to the face; a child stands lower in it
  const big = ss(64, 200, size),
    tall =
      hat === 3 || hat === 6 || hat === 4 || hat === 9 || hat === 15 || hat === 8 || (hat >= 16 && hat <= 24 && hat !== 19 && hat !== 23)
        ? hat === 17 || hat === 22
          ? 0.5
          : 0.22
        : out.hair === 'tower' || out.hair === 'hawk'
          ? 0.2
          : 0;
  u.zoom = mix(3.42, 4.35, big) + tall + 0.35 * kid * (1 - big * 0.3) - (age < 3 ? 0.15 : 0);
  u.cx = 0;
  u.cy = mix(-0.12, -0.52, big) + tall * 0.5 - 0.03 * kid;
  if (u.HN > 0.5 && u.HN < 2.5) u.cy -= 0.04;
  return { u, C, size, dead };
}
const K_LORD = { crag: 1, vale: 1, mere: 1, holt: 1, tor: 1, ysolt: 1, bram: 1, wren: 1 };

// ---------------------------------------------------------------- the painter on the graphics chip
// Closes over nothing: the same text runs in a worker (normal play, so that no picture is painted inside a frame) and on the page (sheets, tests, no worker).
// blank(w, h) gives a canvas of the place it runs in. paint({U, C, px, W, S, P}) -> a canvas of px, or null when the chip was lost.
function painter(src, blank) {
  const TILE = 8,
    c = blank(64, 64),
    g = c.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    }),
    z = { ready: false, bad: '', lost: false, w: 0 };
  if (!g) {
    z.bad = 'no webgl2';
    return z;
  }
  const ext = g.getExtension('KHR_parallel_shader_compile'),
    shader = (t, s) => {
      const h = g.createShader(t);
      g.shaderSource(h, s);
      g.compileShader(h);
      return h;
    },
    vs = shader(g.VERTEX_SHADER, src.VERT),
    mk = (s) => {
      const p = g.createProgram(),
        fs = shader(g.FRAGMENT_SHADER, s);
      g.attachShader(p, vs);
      g.attachShader(p, fs);
      g.bindAttribLocation(p, 0, 'a');
      g.linkProgram(p);
      return { p, fs, u: {} };
    },
    a = mk(src.SCULPT),
    b = mk(src.PAINT);
  c.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    z.lost = true;
  });
  z.done = () => !ext || [a.p, b.p].every((p) => g.getProgramParameter(p, ext.COMPLETION_STATUS_KHR));
  z.finish = () => {
    for (const q of [a, b]) {
      if (!g.getProgramParameter(q.p, g.LINK_STATUS)) {
        z.bad = g.getShaderInfoLog(q.fs) || g.getProgramInfoLog(q.p) || 'context lost';
        return;
      }
      for (const n of ['U', 'C', 'R', 'A', 'D', 'P', 'Z', 'PRE']) q.u[n] = g.getUniformLocation(q.p, n);
    }
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    z.t = [g.createTexture(), g.createTexture()];
    z.f = g.createFramebuffer();
    z.pf = g.createFramebuffer();
    z.pt = g.createTexture();
    z.ready = true;
  };
  z.rest = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); // waits until the chip is done
  z.lose = () => g.getExtension('WEBGL_lose_context')?.loseContext();
  z.paint = (j) => {
    if (z.lost || g.isContextLost()) return null;
    const { S, W, px } = j;
    if (z.w !== S) {
      z.w = S;
      const lv = Math.floor(Math.log2(S)) + 1;
      for (let i = 0; i < 2; i++) {
        g.deleteTexture(z.t[i]);
        z.t[i] = g.createTexture();
        g.activeTexture(g.TEXTURE0 + i);
        g.bindTexture(g.TEXTURE_2D, z.t[i]);
        g.texStorage2D(g.TEXTURE_2D, lv, g.RGBA8, S, S);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      }
      z.pw = Math.ceil(S / TILE);
      g.deleteTexture(z.pt);
      z.pt = g.createTexture();
      g.activeTexture(g.TEXTURE2);
      g.bindTexture(g.TEXTURE_2D, z.pt);
      g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, z.pw, z.pw);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST);
      g.bindFramebuffer(g.FRAMEBUFFER, z.pf);
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, z.pt, 0);
      g.bindFramebuffer(g.FRAMEBUFFER, z.f);
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, z.t[0], 0);
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT1, g.TEXTURE_2D, z.t[1], 0);
    }
    const set = (q, w) => {
      g.useProgram(q.p);
      g.uniform4fv(q.u.U, j.U);
      g.uniform3fv(q.u.C, j.C);
      g.uniform2f(q.u.R, w, w);
      g.viewport(0, 0, w, w);
    };
    // first a coarse look at how far away the model is, tile by tile, then the model itself
    g.activeTexture(g.TEXTURE2);
    g.bindTexture(g.TEXTURE_2D, null);
    g.bindFramebuffer(g.FRAMEBUFFER, z.pf);
    set(a, S);
    g.uniform1i(a.u.Z, 2);
    g.uniform2f(a.u.PRE, 1, TILE);
    g.uniform2f(a.u.R, S / TILE, S / TILE);
    g.viewport(0, 0, z.pw, z.pw);
    g.drawArrays(g.TRIANGLES, 0, 3);
    g.bindTexture(g.TEXTURE_2D, z.pt);
    g.bindFramebuffer(g.FRAMEBUFFER, z.f);
    g.drawBuffers([g.COLOR_ATTACHMENT0, g.COLOR_ATTACHMENT1]);
    set(a, S);
    g.uniform2f(a.u.PRE, 0, TILE);
    g.drawArrays(g.TRIANGLES, 0, 3);
    for (let i = 0; i < 2; i++) {
      g.activeTexture(g.TEXTURE0 + i);
      g.bindTexture(g.TEXTURE_2D, z.t[i]);
      g.generateMipmap(g.TEXTURE_2D);
    }
    if (c.width !== W) c.width = c.height = W;
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    set(b, W);
    g.uniform1i(b.u.A, 0);
    g.uniform1i(b.u.D, 1);
    g.uniform4f(b.u.P, ...j.P);
    g.drawArrays(g.TRIANGLES, 0, 3);
    const o = blank(px, px),
      x = o.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(c, 0, 0, W, W, 0, 0, px, px);
    return g.isContextLost() ? null : o;
  };
  return z;
}
const SRC = { VERT, SCULPT, PAINT },
  blank = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
let G = null, // the painter on the page
  W = null, // the painter in the worker: { w, ready, wait: [resolve], list: [what is ordered], jobs: Map(n -> key), n }
  page_only = false;
const on_page = () => {
  if (G?.lost) G = null;
  if (!G) G = painter(SRC, blank);
  if (!G.ready && !G.bad) {
    G.finish();
    if (G.bad && !G.lost) console.error('faces: ' + G.bad);
  }
  return G;
};
// one picture at a time, so that the chip has room for the game between two of them
function give() {
  if (!W?.ready || W.jobs.size || !W.list.length) return;
  const [k, f, o] = W.list.shift();
  W.jobs.set(++W.n, { k });
  W.w.postMessage({ n: W.n, ...job_of(f, o) });
}
function hire() {
  if (page_only || W || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return;
  try {
    const url = URL.createObjectURL(
        new Blob(
          [
            `const F=${painter.toString()};let P;const make=(w,h)=>new OffscreenCanvas(w,h);
onmessage=async e=>{const m=e.data;if(m.src){P=F(m.src,make);while(!P.bad&&!P.done())await new Promise(r=>setTimeout(r,30));if(!P.bad)P.finish();postMessage({ready:P.ready,bad:P.bad});return}
let b=null;try{const c=P.paint(m);if(c)P.rest();b=c&&c.transferToImageBitmap()}catch{}postMessage({n:m.n,b},b?[b]:[])}`,
          ],
          { type: 'text/javascript' },
        ),
      ),
      z = { w: new Worker(url), ready: false, wait: [], list: [], jobs: new Map(), n: 0 };
    W = z;
    z.w.onerror = () => fire(z);
    z.w.onmessage = ({ data: m }) => {
      if (m.ready !== undefined) {
        URL.revokeObjectURL(url);
        if (!m.ready) return fire(z);
        z.ready = true;
        z.wait.forEach((f) => f(true));
        z.wait = [];
        give();
        return;
      }
      const j = z.jobs.get(m.n);
      z.jobs.delete(m.n);
      if (!m.b) return fire(z, j);
      const c = blank(m.b.width, m.b.height);
      c.getContext('2d').drawImage(m.b, 0, 0);
      m.b.close();
      if (j && ORDERED.has(j.k)) {
        ORDERED.delete(j.k);
        keep(j.k, c);
      }
      setTimeout(give, 4);
    };
    z.w.postMessage({ src: SRC });
  } catch {
    W = null;
    page_only = true;
  }
}
// the worker cannot paint: from here on the page does it itself, as before
function fire(z) {
  if (W !== z) return;
  z.w.terminate();
  W = null;
  page_only = true;
  ORDERED.clear();
  z.wait.forEach((f) => f(false));
}
// Ready the painter without a stop. Call it once early (the title screen). Resolves true, or false where there is no graphics chip to paint with.
// here: paint on the page itself, for sheets and tests that want every picture at once.
export async function warm(here = false) {
  if (here) {
    page_only = true;
    W?.w.terminate();
    W = null;
  }
  hire();
  if (W && (W.ready || (await new Promise((f) => W.wait.push(f))))) return true;
  if (!G) G = painter(SRC, blank);
  while (!G.bad && !G.ready && !G.done()) await new Promise((r) => setTimeout(r, 30));
  const z = on_page();
  if (z.ready) z.paint(job_of(face(1), { size: 24, px: 1 }));
  return !!z.ready;
}
export const painter_state = () => ({ ready: !!(W?.ready || G?.ready), bad: G?.bad || '', where: W ? 'worker' : 'page', busy: ORDERED.size });
// everything the painter needs to know, in plain numbers
function job_of(f, o) {
  const { u, C, size } = pose(f, o),
    px = Math.round(size * (o.px || 2)),
    W = Math.min(1024, px <= 150 ? px * 2 : px),
    S = o.sculpt || Math.round((W <= 300 ? W : W * 0.6) / 8) * 8,
    U = new Float32Array(Math.ceil(NAMES.length / 4) * 4),
    K = new Float32Array(COLS.length * 3),
    big = cl((size - 48) / 200);
  NAMES.forEach((n, i) => {
    if (!Number.isFinite(u[n])) throw new Error('faces: ' + n + ' is ' + u[n]);
    U[i] = u[n];
  });
  COLS.forEach((n, i) => K.set(C[n], i * 3));
  const P = [o.raw ? 9 : mix(0.8, 0.62, big), o.raw ? 0 : mix(0.65, 0.9, big), Math.max(0, Math.log2(S / W)), size > 150 ? 1 : 0];
  return { U, C: K, px, W, S, P };
}
// pictures already painted, the least used go first
const KEEP = new Map(),
  ORDERED = new Set(); // what the worker is painting
let kept = 0;
const ROOM = 40e6;
function keep(k, c) {
  KEEP.set(k, c);
  kept += c.width * c.width * 4;
  for (const [q, d] of KEEP) {
    if (kept < ROOM || q === k) break;
    KEEP.delete(q);
    kept -= d.width * d.width * 4;
  }
}
const key_of = (f, o) =>
  JSON.stringify([
    f,
    o.age === undefined ? 35 : o.age < 20 ? Math.round(o.age * 2) / 2 : Math.round(o.age),
    o.sex,
    o.job,
    mood_of(o.mood ?? -1 / 0, o.traits),
    o.mood === undefined,
    !!o.ill && (+o.ill || 1),
    o.dead ? (o.dead === 'faded' ? 2 : 1) : 0,
    o.rank,
    o.season,
    o.size || 96,
    o.px || 2,
    !!(o.wound || o.wounded),
    o.look?.c1,
    o.look?.c2,
    o.hat,
    o.beard,
    o.plain,
    o.raw,
    o.sculpt,
  ]);
// The picture. With the worker at work it is there only when it was ordered before (order(), painted()); otherwise a plain silhouette comes back now and the painting is ordered.
export function portrait(f, o = {}) {
  const k = key_of(f, o),
    c = KEEP.get(k);
  if (c) {
    KEEP.delete(k);
    KEEP.set(k, c);
    return c;
  }
  const size = o.size || 96,
    px = o.px || 2;
  if (!page_only) {
    order(f, o);
    if (W) return plain(Math.round(size * px));
  }
  const z = on_page(),
    d = z.ready ? z.paint(job_of(f, { ...o, size, px })) : null;
  if (!d) return plain(Math.round(size * px));
  keep(k, d);
  return d;
}
// order(face, o) -> true when the picture is ready to be taken with portrait(); else it is being painted, away from the frame
export function order(f, o = {}) {
  const k = key_of(f, o);
  if (KEEP.has(k)) return true;
  hire();
  if (!W) return true; // the page paints at once
  if (!ORDERED.has(k)) {
    ORDERED.add(k);
    W.list.push([k, f, { ...o, size: o.size || 96, px: o.px || 2 }]);
    give();
  }
  return false;
}
// the same question for framed(null, person, o)
export const painted = (p, o = {}) => order(p.face ?? p.id, { ...(o.view || view_of(p, o)), size: o.size || 96, px: o.px || 2 });
export const forget = () => {
  KEEP.clear();
  ORDERED.clear();
  if (W) W.list = [];
  kept = 0;
};
// gives the chip's memory back; the painter starts again by itself
export const lose = () => {
  G?.lose?.();
  G = null;
  W?.w.terminate();
  W = null;
  ORDERED.clear();
};
// where there is no graphics chip: a quiet dark head on a panel, never an error
function plain(px) {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const x = c.getContext('2d');
  x.fillStyle = '#5b4a33';
  x.fillRect(0, 0, px, px);
  x.fillStyle = '#2c2013';
  x.beginPath();
  x.ellipse(px * 0.5, px * 0.42, px * 0.17, px * 0.23, 0, 0, 7);
  x.ellipse(px * 0.5, px * 1.05, px * 0.4, px * 0.38, 0, 0, 7);
  x.fill();
  return c;
}
export function draw(ctx, f, o = {}) {
  const s = o.size || 96,
    c = portrait(f, o);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(c, o.x || 0, o.y || 0, s, s);
  return c;
}
export { frame, framed, view_of, tree, tree_layout, arms, arms_of } from './house_art.js';

// ---------------------------------------------------------------- kings and marshals on the page
// person_of('ember', { era, mood, name, face, age, marshal: seed }) -> a person for framed(), painted() and Pics
export function person_of(id, o = {}) {
  const k = o.marshal === undefined ? king(id, o.era) : marshal(id, o.era, o.marshal);
  return {
    id: `${id}${o.era || 1}${o.marshal ?? ''}`,
    name: o.name,
    sex: o.sex || k.sex,
    age: o.age ?? k.age,
    face: o.face || k.face,
    job: k.job,
    mood: o.mood,
  };
}
// Order the rulers now living, so that no page has to wait for them: list of person_of(), sizes as the page shows them. Call it at load and when an age turns.
export function paint_ahead(list, sizes = [64, 128], px = 2) {
  for (const size of sizes) for (const p of list) painted(p, { size, px });
}
// The portrait of a king with a rim in his colours and his sign in the corner. look: KINGDOMS[id].look. A canvas for the page, size x size
export function king_pic(p, look, o = {}) {
  const S = o.size || 96,
    px = o.px || 2,
    c = framed(null, p, { ...o, size: S, px }),
    x = c.getContext('2d'),
    r = S * 0.15,
    X = S - r * 1.12,
    Y = S - r * 1.12;
  x.save();
  x.setTransform(px, 0, 0, px, 0, 0);
  x.lineWidth = S * 0.022;
  x.strokeStyle = look.hex[0];
  x.strokeRect(S * 0.05, S * 0.05, S * 0.9, S * 0.9);
  x.beginPath();
  x.arc(X, Y, r, 0, 7);
  x.fillStyle = look.hex[0];
  x.fill();
  x.lineWidth = S * 0.022;
  x.strokeStyle = '#2a1708';
  x.stroke();
  x.fillStyle = look.hex[1];
  draw_sign(x, look.sign, X, Y, r * 0.72);
  x.restore();
  return c;
}
