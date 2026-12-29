// What the kings and their marshals wear, age by age, and the marks by which you know a kingdom at a glance. The faces themselves are in sim/face.js (king, marshal).
// Fields: hat, cut, pr (HATS, CUT, THING in faces.js) · a, b cloth, h hat · hair: forces a style · eyes: brass round dark patch lens · rings 1|2 · paint: stripe burn star tears chin, in ink
// collar: fur at the neck · medals · rank: gold chain · arch: one brow up · face: the mood he wears when nothing else is said · mane: colour of the hair · x: added to the numbers of pose(), the caricature
const HOUSE = {
  // long braids, a red stripe over the cheekbones, a horse tail
  horse: {
    bg: ['#dba63f', '#6a3412'],
    a: '#6b2b1a',
    b: '#d29a34',
    h: '#5a2416',
    paint: 'stripe',
    ink: '#a01f12',
    face: 'proud',
    x: { CB: 0.35, W: 0.05 },
  },
  // as broad as a gate, broken nose, everything square
  stone: {
    bg: ['#97a8bd', '#38455a'],
    a: '#4d5a6c',
    b: '#e4dfd2',
    h: '#39424f',
    face: 'cool',
    x: { JW: 0.09, NK: 0.09, W: 0.07, NW: 0.25, EX: 0.012 },
  },
  // gold rings, curls, one brow up: she knows your price
  sea: { bg: ['#4fa9c8', '#134a62'], a: '#efe2c2', b: '#1f7697', h: '#17617f', rings: 1, face: 'sly', arch: 0.045, x: { MW: 0.03, MC: 0.02 } },
  // the heron: thin, long, pale, half closed eyes
  fen: {
    bg: ['#6fa077', '#1b3324'],
    a: '#41603f',
    b: '#cbbf8f',
    h: '#35553a',
    face: 'cool',
    x: { NP: 0.1, NL: -0.05, NH: 0.03, W: -0.04, LIDU: -0.012, HOL: 0.35 },
  },
  // red hair, an old burn down one side, brows like a hedge
  ember: {
    mane: '#7e3013',
    bg: ['#c2441d', '#2c0a06'],
    a: '#2a2326',
    b: '#b23a1e',
    h: '#231c1f',
    paint: 'burn',
    face: 'angry',
    x: { BR: 0.35, BTH: 0.014, NW: 0.2, LIDU: 0.014 },
  },
  // a gold star on the brow and a brass eye
  star: {
    bg: ['#8371c9', '#281f55'],
    a: '#47398a',
    b: '#e7c96a',
    h: '#4f3f9c',
    paint: 'star',
    ink: '#f2c64a',
    face: 'proud',
    x: { NK: -0.03, SKH: 0.03 },
  },
  // white hair, two blue lines through the eyes, fur
  frost: {
    bg: ['#c9e1ea', '#587687'],
    a: '#33404f',
    b: '#a9c9d6',
    h: '#4a5c6d',
    paint: 'tears',
    ink: '#2c67a8',
    collar: 1,
    face: 'cool',
    mane: '#d8ceb0',
    x: { GREY: 0.35 },
  },
  // gold on gold, a raised chin, a small smile
  crown: { bg: ['#ecc955', '#8b5a12'], a: '#7b1e3a', b: '#d9b23c', h: '#7b1e3a', face: 'proud', arch: 0.03, x: { CZ: 0.05, CY: -0.03, MW: -0.02 } },
};
// what everybody wears in an age, if the row of the king says nothing else
const AGE = [
  { cut: 'fur', gild: 1 },
  { cut: 'coat', gild: 1 },
  { cut: 'uniform', gild: 1 },
  { cut: 'uniform', medals: 1 },
  { cut: 'suit' },
  { cut: 'tech' },
  { cut: 'space' },
];
const KINGS = {
  horse: [
    { hat: 'plume', cut: 'gown', pr: 'bow', b: '#f4e7c9' },
    { hat: 'tricorne', cut: 'plate', feather: 1, pr: 'sword' },
    { hat: 'straw', h: '#5a2416', feather: 2, a: '#8a2f1a' },
    { hat: 'peaked', a: '#7a5a2a', h: '#6b4a20', x: { BTH: 0.01 } },
    { a: '#7a3a22', h: '#5f2a18', hair: 'loose', rings: 1, x: { GREY: 0.6 } },
    { hair: 'hawk', a: '#3a2420', ink: '#ff7a2c' },
    { hat: 'headset', a: '#d9b98a', ink: '#ff8a2c', hair: 'braids' },
  ],
  stone: [
    { hat: 'teeth', cut: 'mail', pr: 'hammer', rank: 1, x: { GREY: 0.6 } },
    { cut: 'ruff', hat: 'coif', face: 'cross' },
    { hat: 'tall', cut: 'coat', a: '#2f3742', h: '#20262e', x: { GREY: 0.9 } },
    { hat: 'peaked', x: { GREY: 0.35 } },
    { hair: 'bald', a: '#39424f', h: '#39424f', b: '#7d2320', x: { MOU: 0.05 } },
    { hair: 'crop', a: '#5b6675', ink: '#bfe0ff' },
    { hair: 'bald', a: '#c9ced4', b: '#4d5a6c', ink: '#cfe8ff', x: { GREY: 1 } },
  ],
  sea: [
    { hat: 'turban', cut: 'gown', pr: 'purse', rank: 1, rings: 2, hair: 'crop', a: '#1f7697', b: '#efe2c2', h: '#e2b04a' },
    { hat: 'feather', cut: 'ruff', a: '#1f7697', b: '#efe2c2', feather: 2 },
    { cut: 'coat', eyes: 'round', a: '#1b5f7c', b: '#efe2c2', hair: 'wreath', x: { GREY: 0.6 } },
    { hat: 'peaked', h: '#f0ead8', a: '#f0ead8', b: '#17617f' },
    { eyes: 'dark', a: '#1b6480', h: '#17536b', b: '#e2b04a', face: 'glad', hair: 'loose' },
    { a: '#1a4f68', b: '#efe2c2', ink: '#4fe0ff', hair: 'crop', rings: 2 },
    { a: '#f0ead8', b: '#1f7697', ink: '#5fe6ff', x: { GREY: 1 } },
  ],
  fen: [
    { hat: 'hood', cut: 'shawl', pr: 'herbs', feather: 2, a: '#5a6b40', x: { GREY: 1 } },
    { hat: 'straw', h: '#1f2a20', cut: 'cowl', a: '#2f4a34', x: { GREY: 0.3 } },
    { cut: 'coat', a: '#2f5a3c', b: '#8a9a5a' },
    { hat: 'beret', h: '#2f4a30', a: '#5a6640', b: '#33452c', x: { STUB: 0.2 } },
    { eyes: 'round', a: '#4a5a3a', h: '#3c4a30', b: '#a8763a', hair: 'bowl', x: { GREY: 1 } },
    { hat: 'hood', a: '#2a4634', b: '#1f3226', ink: '#7dffa0' },
    { a: '#a9b98a', b: '#33553a', ink: '#8dffb0' },
  ],
  ember: [
    { hair: 'back', cut: 'fur', pr: 'axe', a: '#3a1512', soot: 1, face: 'gloating', rank: 1, x: { BRL: -0.05 } },
    { hat: 'tricorne', cut: 'coat', eyes: 'patch', a: '#8a2414', b: '#2a2326', paint: '', rings: 1, face: 'sly' },
    { hat: 'goggles', hair: 'bald', collar: 1, soot: 1, x: { MOU: 0.05, MW: 0.02 } },
    { hat: 'peaked', h: '#1d181b', a: '#1f1a1d', b: '#9c2614', face: 'cool', x: { HOL: 0.2 } },
    { eyes: 'dark', a: '#1c1719', h: '#120f10', b: '#b8261a', hair: 'back', rank: 1, face: 'gloating' },
    { hair: 'hawk', a: '#1c1719', b: '#5a1a10', ink: '#ff4a1c', rings: 1, face: 'cross' },
    { hair: 'bald', eyes: 'lens', a: '#3a2a2a', b: '#a3301a', ink: '#ff3a18', x: { GREY: 0.55 } },
  ],
  star: [
    { hat: 'turban', cut: 'gown', pr: 'dividers', eyes: 'brass', rank: 1, x: { GREY: 0.35 } },
    { hat: 'turban', h: '#d9b85a', cut: 'ruff', eyes: 'brass', rings: 1 },
    { cut: 'coat', eyes: 'round', x: { GREY: 1, HR: 0.12 } },
    { hat: 'beret', eyes: 'brass', rings: 1 },
    { eyes: 'round', a: '#3b2f74', h: '#2e245c', hair: 'crop' },
    { hair: 'bald', eyes: 'lens', a: '#2e245c', b: '#6a59b8', ink: '#ffd34a', rings: 1 },
    { hat: 'turban', eyes: 'lens', a: '#6a59b8', b: '#2e245c', ink: '#ffd34a', x: { GREY: 1 } },
  ],
  frost: [
    { hat: 'bear', cut: 'mail', pr: 'axe', collar: 0, hair: 'braids' },
    { hat: 'fur', cut: 'plate' },
    { cut: 'coat', a: '#3d5568', x: { GREY: 1 }, hair: 'wreath' },
    { hat: 'fur', a: '#4a5c6d', h: '#2c3844', face: 'cross' },
    { a: '#33404f', h: '#28323e', b: '#7fb0c9', hair: 'bowl' },
    { hair: 'bald', a: '#3f5364', b: '#d5e6ee', ink: '#9fe4ff', collar: 0, x: { GREY: 0.7 } },
    { hair: 'hawk', a: '#dfeaf0', b: '#4f7f9f', ink: '#9fe4ff', collar: 0 },
  ],
  crown: [
    { hat: 'wheat', cut: 'ermine', pr: 'sceptre', gild: 2, face: 'gloating' },
    { cut: 'ruff', hair: 'tower', hat: 'crown', gild: 2, face: 'cool', x: { GREY: 1 } },
    { hat: 'crown', rank: 1, medals: 1, a: '#a0213c', x: { FAT: 0.3 } },
    { hat: 'circlet', cut: 'fur', rank: 1, medals: 0, rings: 2, face: 'cool', x: { GREY: 1 } },
    { a: '#e9e0c8', h: '#d8caa4', b: '#8a1d3c', face: 'gloating' },
    { a: '#f0e8d4', b: '#7b1e3a', ink: '#ffdc6a', hat: 'circlet', hair: 'loose', rings: 1 },
    { hat: 'wheat', a: '#f0e8d4', b: '#7b1e3a', ink: '#ffdc6a' },
  ],
};
// a marshal: a soldier of his age in the colours of his king; helmets for men and women alike
const MARSHALS = [
  { hat: 'helm', cut: 'mail', pr: 'sword' },
  { hat: 'tricorne', cut: 'plate', pr: 'sword' },
  { hat: 'peaked', cut: 'uniform' },
  { hat: 'peaked', cut: 'uniform', medals: 1 },
  { hat: 'beret', cut: 'uniform', medals: 1 },
  { hat: 'headset', cut: 'tech' },
  { hat: 'headset', cut: 'space' },
];
const made = {};
// 'king:ember:3' or 'marshal:ember:3' -> the clothes, in the shape pose() reads; anything else: null
export function king_dress(job) {
  const m = /^(king|marshal):(\w+):([1-7])$/.exec(job);
  if (!m || !HOUSE[m[2]]) return null;
  return (made[job] ??= (() => {
    const H = HOUSE[m[2]],
      n = m[3] - 1;
    if (m[1] === 'marshal')
      return { ...H, hat: 'none', pr: 'none', paint: '', rings: 0, collar: m[2] === 'frost' && n < 5, ...MARSHALS[n], x: {}, face: 'proud' };
    const K = KINGS[m[2]][n];
    return { hat: 'none', pr: 'none', ...AGE[n], ...H, ...K, x: { ...H.x, ...K.x } };
  })());
}
