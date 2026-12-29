// What makes a face: a plain small object that goes into a save as it is. No page, no clock, no chance of its own: the same seed gives the same person.
// { v:1, n:[16 numbers 0..1], hm, hf, beard, iris, mark, s }   Age, mood, clothes and sickness are not in here: the painter (src/ui/faces.js) gets them each time.
export const N = {
  width: 0,
  length: 1,
  jaw: 2,
  chin: 3,
  cheek: 4,
  brow: 5,
  eyes: 6,
  gap: 7,
  nose: 8,
  hook: 9,
  wide: 10,
  lips: 11,
  skin: 12,
  tone: 13,
  curl: 14,
  build: 15,
};
export const NUMBERS = Object.keys(N);
export const HAIR = { m: ['crop', 'bowl', 'back', 'long', 'curls', 'locks'], f: ['braids', 'loose', 'wreath', 'parted', 'curls', 'locks'] };
export const BEARD = ['none', 'stubble', 'short', 'full', 'long', 'moustache', 'goatee', 'fork'];
export const EYES = ['grey', 'blue', 'green', 'hazel', 'brown', 'dark'];
export const MARKS = ['', 'mole', 'scar', 'freckles', 'crooked', 'gap', 'port'];

const mix32 = (h) => {
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
};
// any plain value to a whole number: the order of the keys of an object does not matter
export function hash(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return mix32(((Math.floor(v) ^ Math.floor((v % 1) * 1e9)) + 0x9e3779b9) | 0);
  if (v && typeof v === 'object') {
    let h = 17;
    for (const k of Object.keys(v).sort()) h = mix32((Math.imul(h, 31) + hash(k) + hash(v[k])) | 0);
    return h;
  }
  const s = String(v);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return mix32(h | 0);
}
const rng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const clip = (x) => Math.round(Math.max(0, Math.min(1, x)) * 1000) / 1000;
// spread: more in the middle than a flat chance, but strong features are common enough that people differ
const spread = (r) => {
  const a = r(),
    b = r();
  return clip(r() < 0.45 ? a : 0.5 + (a + b - 1) * 0.62);
};
const one = (r, l, w) => {
  let t = 0;
  for (const x of w) t += x;
  t *= r();
  for (let i = 0; i < l.length; i++) if ((t -= w[i]) < 0) return l[i];
  return l[l.length - 1];
};

// hair colour (tone): 0 black .. .35 brown .. .6 fair .. .78 flaxen .. .8 to 1 red. Skin: 0 pale .. 1 dark; most people of this land are pale to olive.
function make(r) {
  const n = NUMBERS.map(() => spread(r)),
    dark = r();
  n[N.skin] = clip(dark < 0.72 ? r() * 0.42 : dark < 0.9 ? 0.4 + r() * 0.28 : 0.68 + r() * 0.32);
  n[N.tone] = clip(n[N.skin] > 0.62 ? r() * 0.16 : r() < 0.15 ? 0.8 + r() * 0.2 : Math.pow(r(), 0.85) * 0.78);
  n[N.curl] = clip(n[N.skin] > 0.68 ? 0.55 + r() * 0.45 : r() < 0.5 ? r() * 0.3 : r());
  return {
    v: 1,
    n,
    hm: Math.floor(r() * 6),
    hf: Math.floor(r() * 6),
    beard: one(r, BEARD, [3.4, 2, 2.6, 2.4, 1, 1.6, 1.2, 0.5]),
    iris: eyes_for(r, n[N.skin]),
    mark: one(r, MARKS, [5, 0.8, 0.7, 1.2, 0.8, 0.5, 0.25]),
    s: Math.floor(r() * 1000),
  };
}
const eyes_for = (r, skin) => one(r, EYES, skin > 0.62 ? [0, 0, 0.1, 0.5, 2, 4] : skin > 0.4 ? [0.5, 0.5, 1, 2, 3, 2] : [2, 2.4, 1.3, 1.6, 2, 0.6]);

// face(7), face('Agnes'), or face({nose:.9, hook:1, hair..}) : a seed, or the numbers you care about (the others come from o.seed)
export function face(seed = 0, more) {
  if (is_face(seed) && !more) return seed;
  if (seed && typeof seed === 'object' && !is_face(seed) && Number.isInteger(seed.skin) && Number.isInteger(seed.cut)) return from_marks(seed);
  if (
    seed &&
    typeof seed === 'object' &&
    !is_face(seed) &&
    NUMBERS.some((k) => k in seed) &&
    ('from' in seed || Object.values(seed).some((v) => typeof v === 'number' && v % 1))
  ) {
    more = seed;
    seed = seed.from ?? hash(seed);
  }
  const f = is_face(seed) ? { ...seed, n: [...seed.n] } : make(rng(hash(seed)));
  for (const k in more || {})
    if (k in N) f.n[N[k]] = clip(+more[k] || 0);
    else if (['hm', 'hf', 'beard', 'iris', 'mark', 's'].includes(k)) f[k] = more[k];
  return f;
}
// the short list of marks that the rules of people used before: {skin 0-3, hair 0-5, eyes 0-3, nose 0-4, jaw 0-3, brow 0-2, cut, beard, mark, seed}
const from_marks = (m) => {
  const f = make(rng(hash(m.seed || 0))),
    w = [f.n[N.nose], f.n[N.jaw], f.n[N.brow]],
    put = (k, i, of, own) => {
      f.n[N[k]] = clip(((+i || 0) + 0.2 + 0.6 * own) / of);
    };
  put('nose', m.nose, 5, w[0]);
  put('hook', ((+m.nose || 0) * 2) % 5, 5, w[1]);
  put('jaw', m.jaw, 4, w[1]);
  put('brow', m.brow, 3, w[2]);
  f.n[N.skin] = [0.08, 0.24, 0.5, 0.85][m.skin] ?? 0.2;
  f.n[N.tone] = [0.04, 0.24, 0.42, 0.6, 0.76, 0.92][m.hair] ?? 0.3;
  f.iris = ['blue', 'grey', 'green', 'brown'][m.eyes] || 'brown';
  f.hm = f.hf = (+m.cut || 0) % 6;
  f.beard = ['none', 'stubble', 'short', 'full', 'moustache'][m.beard] || 'none';
  f.mark = ['', 'mole', 'scar', 'freckles', 'crooked'][m.mark] || '';
  return f;
};
export const is_face = (f) => !!f && typeof f === 'object' && Array.isArray(f.n) && f.n.length === NUMBERS.length && f.n.every(Number.isFinite);

// The nth child of two people. Each feature comes mostly from one of them, so that you can say "her father's nose". The same parents and n give the same child.
export function child_face(a, b, n = 0) {
  a = face(a ?? 1);
  b = b ? face(b) : make(rng(hash(a) ^ 0x51f15e));
  const r = rng(mix32(hash(a) ^ Math.imul(hash(b), 3) ^ Math.imul(n + 1, 0x9e3779b1)));
  const f = { v: 1, n: [], hm: 0, hf: 0, beard: '', iris: '', mark: '', s: Math.floor(r() * 1000) };
  // the strongest feature of each parent goes on more often than not: that is what people notice
  const strong = (p) =>
      p.n
        .map((v, i) => [Math.abs(v - 0.5), i])
        .filter((x) => x[1] < 12)
        .sort((x, y) => y[0] - x[0])
        .slice(0, 3)
        .map((x) => x[1]),
    sa = strong(a),
    sb = strong(b);
  for (let i = 0; i < NUMBERS.length; i++) {
    let t = r() < 0.5 ? 0.1 + r() * 0.12 : 0.78 + r() * 0.12;
    if (sa.includes(i) && !sb.includes(i) && r() < 0.7) t = 0.08;
    else if (sb.includes(i) && !sa.includes(i) && r() < 0.7) t = 0.92;
    if (i === N.skin) t = 0.3 + r() * 0.4;
    f.n[i] = clip(a.n[i] + (b.n[i] - a.n[i]) * t + (r() - 0.5) * (i === N.skin ? 0.04 : 0.1));
  }
  // hair: dark wins more often; red hides in fair people and comes back
  const x = a.n[N.tone],
    y = b.n[N.tone],
    lo = Math.min(x, y),
    hi = Math.max(x, y);
  f.n[N.tone] = clip(hi > 0.8 && lo > 0.8 ? 0.82 + r() * 0.16 : (r() < 0.62 ? lo : hi) + (r() - 0.5) * 0.08);
  if (f.n[N.tone] > 0.78 && hi < 0.79) f.n[N.tone] = 0.76;
  for (const k of ['hm', 'hf', 'beard']) f[k] = (r() < 0.5 ? a : b)[k];
  const dark = EYES.indexOf(a.iris) > EYES.indexOf(b.iris) ? a : b;
  f.iris = r() < 0.6 ? dark.iris : (dark === a ? b : a).iris;
  const born = (m) => (m === 'scar' ? '' : m);
  f.mark = r() < 0.45 ? born((r() < 0.5 ? a : b).mark) : r() < 0.15 ? 'freckles' : '';
  return f;
}
// A near relation of one person: a brother, a sister, a cousin
export const kin_face = (a, n = 0) => child_face(a, make(rng(hash(a) ^ Math.imul(n + 7, 0x2545f491))), n);

// ---- the kings (docs/full/power.md 2.5, 2.6)
// HOUSE: what runs in the family, so that you know the kingdom by the face. KINGS: the seven rulers, age 1..7: [sex, years, what is his own]. Clothes and paint: src/ui/king_look.js
const HOUSE = {
  horse:
    'width:.6 length:.45 jaw:.6 chin:.55 cheek:1 brow:.5 eyes:.4 gap:.62 nose:.45 hook:.4 wide:.6 lips:.6 skin:.5 tone:.05 curl:.1 build:.4 iris:brown hm:3 hf:0',
  stone:
    'width:1 length:.25 jaw:1 chin:.85 cheek:.3 brow:1 eyes:.15 gap:.5 nose:.7 hook:.12 wide:1 lips:.15 skin:.2 tone:.3 curl:.25 build:1 iris:grey mark:crooked hm:0 hf:2',
  sea: 'width:.45 length:.5 jaw:.35 chin:.5 cheek:.75 brow:.4 eyes:.85 gap:.5 nose:.55 hook:.5 wide:.35 lips:1 skin:.45 tone:.12 curl:.9 build:.5 iris:green hm:4 hf:4',
  fen: 'width:.05 length:1 jaw:.15 chin:.3 cheek:.8 brow:.3 eyes:.55 gap:.3 nose:1 hook:1 wide:.05 lips:.2 skin:.03 tone:.42 curl:.15 build:.05 iris:green hm:3 hf:1',
  ember:
    'width:.9 length:.4 jaw:.95 chin:.65 cheek:.6 brow:1 eyes:.15 gap:.25 nose:.4 hook:.55 wide:1 lips:.5 skin:.34 tone:.96 curl:.6 build:.85 iris:hazel hm:2 hf:4',
  star: 'width:.25 length:.85 jaw:.35 chin:.6 cheek:.9 brow:.35 eyes:.75 gap:.5 nose:.6 hook:.7 wide:.35 lips:.6 skin:.86 tone:.02 curl:.9 build:.15 iris:dark hm:0 hf:4',
  frost:
    'width:.5 length:.75 jaw:.75 chin:.75 cheek:.85 brow:.6 eyes:.4 gap:.6 nose:.4 hook:.15 wide:.3 lips:.2 skin:0 tone:.78 curl:.08 build:.6 iris:blue hm:2 hf:0',
  crown:
    'width:.55 length:.55 jaw:.45 chin:.95 cheek:.45 brow:.15 eyes:.6 gap:.5 nose:.35 hook:.05 wide:.2 lips:.85 skin:.08 tone:.72 curl:.9 build:.5 iris:blue mark:mole hm:4 hf:4',
};
const KINGS = {
  horse: [
    ['f', 34, 's:2'],
    ['m', 47, 's:9 beard:moustache width:.75 build:.6'],
    ['f', 27, 's:4 width:.45 eyes:.7 lips:.8 hf:1'],
    ['m', 63, 's:7 beard:goatee width:.35 length:.7 eyes:.2'],
    ['f', 52, 's:12 width:.85 build:.8 jaw:.8 hf:3'],
    ['m', 30, 's:5 beard:stubble length:.6 nose:.7 hook:.7'],
    ['f', 41, 's:16 mark:scar length:.7 build:.2'],
  ],
  stone: [
    ['m', 58, 's:3 beard:long'],
    ['f', 49, 's:8 beard:none tone:.4'],
    ['m', 66, 's:21 beard:full build:.8 length:.5 nose:1'],
    ['f', 55, 's:14 tone:.2 width:.8 cheek:.7'],
    ['m', 44, 's:11 beard:moustache tone:.1'],
    ['f', 37, 's:6 tone:.5 width:.8 length:.4 eyes:.35'],
    ['m', 72, 's:15 beard:fork nose:.9'],
  ],
  sea: [
    ['f', 47, 's:6'],
    ['m', 38, 's:13 beard:goatee width:.3 length:.65'],
    ['f', 59, 's:10 width:.8 build:.9 hf:2'],
    ['m', 51, 's:5 beard:short width:.6 jaw:.6 nose:.75'],
    ['f', 33, 's:18 width:.3 cheek:.95 hf:1 curl:.4'],
    ['m', 26, 's:17 beard:none hm:5 eyes:1'],
    ['f', 64, 's:22 width:.35 cheek:.95 hf:3 curl:.3'],
  ],
  fen: [
    ['f', 66, 's:4'],
    ['m', 52, 's:11 beard:fork'],
    ['f', 35, 's:8 tone:.88 lips:.45 mark:freckles'],
    ['m', 47, 's:19 beard:stubble hm:0 jaw:.35'],
    ['f', 74, 's:12 hf:3'],
    ['m', 31, 's:23 beard:none tone:.1 hm:5'],
    ['f', 23, 's:14 tone:.62 nose:.8 hook:.7 eyes:.95 mark:freckles hf:0'],
  ],
  ember: [
    ['m', 41, 's:17 beard:full'],
    ['f', 29, 's:4 width:.55 lips:.8 eyes:.45 build:.5'],
    ['m', 57, 's:21 beard:moustache width:1 build:1'],
    ['f', 45, 's:10 width:.4 length:.8 cheek:.95 lips:.25 build:.2 hf:3 curl:.1'],
    ['m', 49, 's:25 beard:goatee width:.7 length:.6 curl:.05'],
    ['f', 26, 's:12 width:.5 cheek:.85 eyes:.4 build:.35'],
    ['m', 63, 's:7 beard:long tone:.92 cheek:.9'],
  ],
  star: [
    ['m', 52, 's:9 beard:short'],
    ['f', 40, 's:6 lips:.8 width:.4'],
    ['m', 61, 's:15 beard:goatee hm:0 length:.95'],
    ['f', 35, 's:20 skin:.7 width:.5 lips:.8 hf:4'],
    ['m', 39, 's:3 beard:none width:.5 length:.6 wide:.6 jaw:.6'],
    ['f', 29, 's:14 skin:.95 eyes:1 cheek:1'],
    ['m', 76, 's:23 beard:long skin:.75'],
  ],
  frost: [
    ['f', 39, 's:8'],
    ['m', 55, 's:13 beard:long width:.7 build:.9'],
    ['f', 63, 's:4 hf:2 length:.9'],
    ['m', 34, 's:7 beard:stubble mark:scar'],
    ['f', 46, 's:18 hf:3 width:.7 jaw:.9'],
    ['m', 59, 's:21 beard:full width:.8 build:.9 brow:.95'],
    ['f', 27, 's:10 width:.35 eyes:.6 cheek:.95'],
  ],
  crown: [
    ['m', 29, 's:5 beard:none'],
    ['f', 44, 's:16 width:.35 length:.75'],
    ['m', 58, 's:9 beard:moustache width:1 build:1 chin:.6'],
    ['f', 68, 's:12 width:.4 build:.3 hf:3 curl:.5'],
    ['m', 51, 's:19 beard:none width:.7 jaw:.7 hm:2 curl:.1'],
    ['f', 32, 's:14 width:.35 cheek:.8 hf:1 curl:.3'],
    ['m', 47, 's:7 beard:short tone:.68 jaw:.7'],
  ],
};
const words = (t) =>
  Object.fromEntries(
    t.split(' ').map((q) => {
      const [k, v] = q.split(':');
      return [k, Number.isNaN(+v) ? v : +v];
    }),
  );
export const KING_IDS = Object.keys(HOUSE);
const era_of = (n) => Math.max(1, Math.min(7, Math.round(n) || 1));
// king('ember', 3) -> { face, sex, age, job } of the third ruler. The rules may keep the face in the save; job tells the painter kingdom and age.
export function king(id, era = 1) {
  if (!HOUSE[id]) return null;
  const n = era_of(era),
    [sex, age, own] = KINGS[id][n - 1];
  return { face: face(id + n, { mark: '', beard: 'none', ...words(HOUSE[id]), ...words(own) }), sex, age, job: `king:${id}:${n}` };
}
// marshal('ember', 3, seed) -> the same shape: a soldier of that people, half of the looks of the house, the rest his own
export function marshal(id, era = 1, seed = 0) {
  if (!HOUSE[id]) return null;
  const n = era_of(era),
    h = words(HOUSE[id]),
    f = face(hash(`${id}/${n}/${seed}`)),
    r = rng(hash(f));
  for (const k of NUMBERS) f.n[N[k]] = clip(mixed(f.n[N[k]], h[k], k === 'skin' || k === 'tone' || k === 'curl' ? 0.8 : 0.45));
  f.iris = h.iris;
  f.mark = r() < 0.4 ? 'scar' : f.mark;
  return { face: f, sex: r() < 0.35 ? 'f' : 'm', age: Math.round(30 + r() * 32), job: `marshal:${id}:${n}` };
}
const mixed = (a, b, t) => a + (b - a) * t;
// How a king looks at you. o: like -100..100, fear 0..100, won: he has just beaten or robbed you
export const king_mood = ({ like = 0, fear = 0, won = false } = {}) =>
  won ? 'gloating' : fear > 65 ? 'afraid' : like < -30 ? 'cross' : like < 20 ? 'cool' : 'warm';

// People the land already knows. known('crag') -> {face, sex, age, job}; for a kingdom its ruler of that age
const K = {
  crag: {
    sex: 'm',
    age: 56,
    job: 'crag',
    f: {
      from: 'aldous',
      width: 0.15,
      length: 0.95,
      jaw: 0.55,
      chin: 0.8,
      cheek: 0.95,
      brow: 0.8,
      eyes: 0.25,
      gap: 0.35,
      nose: 0.8,
      hook: 0.85,
      wide: 0.2,
      lips: 0.08,
      skin: 0.12,
      tone: 0.1,
      curl: 0.05,
      build: 0.3,
      iris: 'grey',
      hm: 2,
      beard: 'goatee',
    },
  },
  vale: {
    sex: 'm',
    age: 34,
    job: 'vale',
    f: {
      from: 'rowan',
      width: 0.6,
      length: 0.45,
      jaw: 0.75,
      chin: 0.7,
      cheek: 0.45,
      brow: 0.45,
      eyes: 0.75,
      gap: 0.55,
      nose: 0.45,
      hook: 0.3,
      wide: 0.4,
      lips: 0.65,
      skin: 0.28,
      tone: 0.62,
      curl: 0.6,
      build: 0.6,
      iris: 'blue',
      hm: 5,
      beard: 'moustache',
    },
  },
  mere: {
    sex: 'f',
    age: 54,
    job: 'mere',
    f: {
      from: 'beatrice',
      width: 0.65,
      length: 0.5,
      jaw: 0.5,
      chin: 0.45,
      cheek: 0.5,
      brow: 0.35,
      eyes: 0.5,
      gap: 0.55,
      nose: 0.5,
      hook: 0.35,
      wide: 0.5,
      lips: 0.4,
      skin: 0.2,
      tone: 0.55,
      curl: 0.3,
      build: 0.65,
      iris: 'grey',
    },
  },
  holt: {
    sex: 'f',
    age: 39,
    job: 'holt',
    f: {
      from: 'hester',
      width: 0.3,
      length: 0.6,
      jaw: 0.45,
      chin: 0.5,
      cheek: 0.8,
      brow: 0.5,
      eyes: 0.7,
      gap: 0.5,
      nose: 0.45,
      hook: 0.3,
      wide: 0.3,
      lips: 0.45,
      skin: 0.35,
      tone: 0.25,
      curl: 0.4,
      build: 0.3,
      iris: 'brown',
      hf: 0,
      mark: 'freckles',
    },
  },
  tor: {
    sex: 'm',
    age: 48,
    job: 'tor',
    f: {
      from: 'dunstan',
      width: 0.8,
      length: 0.6,
      jaw: 0.9,
      chin: 0.75,
      cheek: 0.45,
      brow: 0.85,
      eyes: 0.35,
      gap: 0.45,
      nose: 0.65,
      hook: 0.3,
      wide: 0.7,
      lips: 0.25,
      skin: 0.3,
      tone: 0.15,
      curl: 0.3,
      build: 0.95,
      iris: 'dark',
      hm: 5,
      beard: 'full',
    },
  },
  ysolt: {
    sex: 'f',
    age: 31,
    job: 'ysolt',
    f: {
      from: 'ysolt',
      width: 0.45,
      length: 0.6,
      jaw: 0.7,
      chin: 0.6,
      cheek: 0.8,
      brow: 0.6,
      eyes: 0.6,
      gap: 0.5,
      nose: 0.55,
      hook: 0.45,
      wide: 0.35,
      lips: 0.55,
      skin: 0.14,
      tone: 0.95,
      curl: 0.35,
      build: 0.6,
      iris: 'grey',
      hf: 0,
      mark: 'freckles',
    },
  },
  bram: {
    sex: 'm',
    age: 58,
    job: 'bram',
    f: {
      from: 'bram',
      width: 0.85,
      length: 0.45,
      jaw: 0.7,
      chin: 0.5,
      cheek: 0.4,
      brow: 0.8,
      eyes: 0.45,
      gap: 0.6,
      nose: 0.6,
      hook: 0.4,
      wide: 0.95,
      lips: 0.45,
      skin: 0.35,
      tone: 0.3,
      curl: 0.4,
      build: 1,
      s: 22,
      iris: 'brown',
      hm: 0,
      beard: 'long',
    },
  },
  wren: {
    sex: 'f',
    age: 22,
    job: 'wren',
    f: {
      from: 'wren',
      width: 0.35,
      length: 0.3,
      jaw: 0.3,
      chin: 0.35,
      cheek: 0.65,
      brow: 0.55,
      eyes: 0.85,
      gap: 0.7,
      nose: 0.25,
      hook: 0.2,
      wide: 0.45,
      lips: 0.6,
      skin: 0.55,
      tone: 0.06,
      curl: 0.5,
      build: 0.2,
      iris: 'dark',
      hf: 5,
      mark: 'mole',
    },
  },
};
export const KNOWN = [...KING_IDS, ...Object.keys(K)];
export function known(id, era = 1) {
  if (HOUSE[id]) return king(id, era);
  const k = K[id];
  if (!k) return null;
  const { from, ...rest } = k.f;
  return { face: face(from, { mark: '', ...rest }), sex: k.sex, age: k.age, job: k.job };
}
