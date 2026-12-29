// What townspeople wear in the ages 3 to 7. The person stays a 'man', 'woman' or 'child' everywhere (moves, work, feasts); only the shape and the colours that are drawn change.
// wear_now(c): tells the campaign that is seen · wear_of(owner): 0 (as in the ages 1 and 2) or 3 to 6 · worn(kind, look): the name of the shape · second(look, seed): trousers, skirt or jacket
// town_folk(S, name, helpers): cuts it (called by folk() in folk_wear.js) · dress_of(wear): the first colours. New clothes for an age need a row in DYES and a piece in the switch, nothing else.
import { body, head, hair, wrap, cuff, skirtW } from './folk_mesh.js';
import { era_for } from './late_things.js';
import { tint } from './fx.js';
const W = '#ffffff',
  WORK = 40, // piece only on who holds a tool of a builder or a smith (folk_paint.js)
  HOE = 11,
  LOOK = (a, b = a) => 64 + a * 8 + b,
  BEARD = (a, b = a) => 128 + a * 8 + b,
  T = (...l) => l.map((c) => tint(c));
// first: coat, dress, shirt; second: waistcoat, skirt, jacket
const DYES = {
  3: [
    T('#5a4c42', '#465068', '#70443c', '#4a5c4e', '#745c46', '#584e62', '#646464', '#86694e'),
    T('#6a2f2c', '#30405c', '#8a7a58', '#2f3a34', '#4a3448', '#5a4a34'),
  ],
  4: [
    T('#7a6a56', '#5a6a78', '#8a5a48', '#6a7358', '#7a7470', '#94795a', '#58607a', '#a0705c'),
    T('#a8483c', '#3f5f7c', '#c2a468', '#4f6f58', '#7c4f66', '#d0c4ac'),
  ],
  5: [
    T('#d8453a', '#f0efe8', '#2f78c4', '#f0b32c', '#3fa060', '#e878a0', '#24b0b0', '#f0efe8', '#8a58b8', '#ee7a2c'),
    T('#2c3e66', '#c43a34', '#2f8a78', '#e8c23c', '#3c3c44', '#d86a9a'),
  ],
  6: [T('#e6e8e6', '#a9c6de', '#dcc9a4', '#a8ccb4', '#c4b2da', '#e0b4a8', '#8fb0cc'), T('#e8ecec', '#7f9cb4', '#6f86a0', '#b4a890')],
};
let camp = null;
export const wear_now = (c) => (camp = c);
export const wear_of = (owner) => {
  const e = era_for(camp, owner);
  return e < 2 ? 0 : Math.min(6, e + 1);
};
const NAME = {};
for (const k of ['man', 'woman', 'child']) NAME[k] = [0, 0, 0, 3, 4, 5, 6].map((w) => (w ? k + '@' + w : k));
export const worn = (kind, look) => (look?.wear && NAME[kind] ? NAME[kind][look.wear] : kind);
export const second = (look, seed) => {
  const l = DYES[look.wear][1];
  return l[Math.floor(((seed * 91.7) % 1) * l.length)];
};
export const dress_of = (wear) => DYES[wear]?.[0];

// ---- pieces
const HEADW = { w: () => [1, 0, 0, 0] };
// rings of a hat: k = how wide
const flat_cap = (K, S, only, role, c, k = 1) => {
  S.use(1, role, c, 6, { only });
  K.ring(S, [
    [0.768, 0.044 * k, 0.05 * k, 0.056 * k],
    [0.771, 0.054 * k, 0.073 * k, 0.06 * k],
    [0.784, 0.056 * k, 0.066 * k, 0.064 * k],
    [0.797, 0.044 * k, 0.046 * k, 0.054 * k],
    [0.802, 0.0005],
  ]);
};
const helmet = (K, S, k = 1) => {
  S.use(1, 0, '#ffd21f', 0, { only: WORK });
  K.ring(S, [
    [0.764, 0.056 * k, 0.064 * k, 0.066 * k],
    [0.768, 0.06 * k, 0.078 * k, 0.068 * k],
    [0.774, 0.057 * k, 0.066 * k, 0.066 * k],
    [0.8, 0.05 * k, 0.055 * k, 0.061 * k],
    [0.82, 0.028 * k, 0.031 * k, 0.035 * k],
    [0.827, 0.0005],
  ]);
};
const vest = (S, B) => {
  S.use(0, 0, '#ff7a1c', 3, { only: WORK });
  wrap(S, B, 0.4, 0.628, 0.012);
  S.use(0, 0, '#f4ff9a', 0, { only: WORK });
  wrap(S, B, 0.488, 0.518, 0.0145, { rows: 1 });
};
// an open jacket: round the back, sleeves too where the arms are bare
const jacket = (S, B, only, role, c, low, sleeves) => {
  S.use(0, role, c, 6, { only, fold: 1 });
  wrap(S, B, low, 0.636, (t, y) => 0.006 + 0.004 * Math.max(0, (0.44 - y) * 10), { arc: [0.36, 2 * Math.PI - 0.36], n: [7, 10, 14, 18][S.q] });
  if (sleeves)
    for (const s of [-1, 1]) {
      S.use(s > 0 ? 2 : 3, role, c, 6, { only });
      cuff(S, 0, s, [
        [0.39, 0.021, 0.023],
        [0.45, 0.0245, 0.026],
        [0.51, 0.0265, 0.028],
        [0.59, 0.031, 0.034],
        [0.636, 0.0265, 0.03],
        [0.654, 0.001],
      ]);
    }
};
const skirt = (S, only, role, c, y, wide) => {
  S.use(0, role, c, 3, { only, fold: 1 });
  S.loft(
    [
      [y, 0.108 + wide, 0.088 + wide, 0.092 + wide],
      [(y + 0.45) / 2, 0.108 + wide * 0.5, 0.084 + wide * 0.4, 0.089 + wide * 0.4],
      [0.45, 0.1, 0.075, 0.081],
      [0.485, 0.09, 0.067, 0.071],
    ],
    [7, 10, 14, 18][S.q],
    { w: skirtW, more: 0, e: 2.25, ao: (x, h) => 0.8 + 0.2 * Math.min(1, Math.max(0, (h - 0.2) * 5)) },
  );
};
const trousers = (S, only, role, c) => {
  for (const s of [-1, 1]) {
    S.use(s > 0 ? 4 : 5, role, c, 3, { only });
    cuff(S, 1, s, [
      [0.045, 0.031, 0.034, 0.034],
      [0.13, 0.0325, 0.034, 0.038],
      [0.22, 0.034, 0.038, 0.036],
      [0.32, 0.042, 0.045, 0.046],
      [0.4, 0.046, 0.05, 0.052],
    ].filter((r, i) => S.q || !(i % 2)));
  }
};
// the light on the clothes of the last ages: round the breast
const stripe = (S, B) => {
  S.use(0, 0, '#5fe6ff', 7);
  wrap(S, B, 0.553, 0.577, 0.0055, { rows: 1, ao: () => 1 });
  for (const s of [-1, 1]) {
    S.use(s > 0 ? 2 : 3, 0, '#5fe6ff', 7);
    cuff(S, 0, s, [
      [0.553, 0.0285, 0.032],
      [0.577, 0.0295, 0.033],
    ]);
  }
};
const SHOE = [0, '#241d1a', 5],
  C1 = [1, W, 6],
  C2 = [2, W, 3],
  DARK = [0, '#4c4a50', 3],
  JEANS = [0, '#5d7ba4', 3],
  SKIN = [3, W, 13];
const CUT = {
  man: {
    3: { coat: C1, sleeve: C1, hose: DARK, boot: SHOE, hem: 0.17, leg: 1.12, flare: 0.008 },
    4: { coat: C1, sleeve: C1, hose: [0, '#6a6258', 3], boot: SHOE, hem: 0.33, leg: 1.2 },
    5: { coat: [1, W, 3], sleeve: [1, W, 3], bare: 0.545, hose: JEANS, boot: [0, '#e8e4dc', 5], bootTop: 0.05, hem: 0.372, leg: 1.18 },
    6: { coat: [1, W, 3], sleeve: [1, W, 3], hose: [0, '#c4ced6', 3], boot: [0, '#e8eaea', 5], bootTop: 0.07, hem: 0.35, leg: 1.06, tight: 1 },
  },
  woman: {
    3: { coat: C1, sleeve: C1, hose: DARK, boot: SHOE, bootTop: 0.09, hem: 0.03, flare: 0.036 },
    4: { coat: [1, W, 3], sleeve: [1, W, 3], bare: 0.47, hose: SKIN, boot: SHOE, bootTop: 0.05, hem: 0.2, flare: 0.022, belt: [0, '#3a2c26', 5] },
    5: { coat: [1, W, 3], sleeve: [1, W, 3], bare: 0.56, hose: SKIN, boot: [0, '#e8e4dc', 5], bootTop: 0.05, hem: 0.38 },
    6: { coat: [1, W, 3], sleeve: [1, W, 3], hose: [0, '#c4ced6', 3], boot: [0, '#e8eaea', 5], bootTop: 0.08, hem: 0.345, flare: 0.006, tight: 1 },
  },
};
export function town_folk(S, name, K) {
  const [kind, a] = name.split('@'),
    w = +a,
    f = kind === 'woman',
    c = kind === 'child',
    D = c ? { ...CUT.man[w], sex: 'c', ...(w < 5 ? { hem: 0.3, hose: w === 3 ? DARK : SKIN } : {}) } : { ...CUT[kind][w], ...(f ? { sex: 'f' } : {}) },
    B = body(S, D),
    hd = c ? { face: 'c', k: 1.34 } : f ? { face: 'f', k: 1.03 } : { face: 'm', k: 1.05, beard: w < 5 ? K.beards() : [['short', BEARD(4)], ['full', BEARD(6)]] },
    H = (s, a, b, under) => hair(S, s, { ...hd, hairOnly: LOOK(a, b), ...(under ? { under } : {}) });
  head(S, hd);
  if (c) {
    H('short', 0, 2, w < 5 ? 1 : 0);
    H('bowl', 3, 4);
    H('braids', 5, 6);
    H('long', 7, 7);
    if (w < 5) flat_cap(K, S, LOOK(0, 2), 0, w === 3 ? '#4a4440' : '#7a6a56', 1.24);
    if (w === 6) stripe(S, B);
    return S.done();
  }
  if (f) {
    if (w < 5) {
      H('bun', 0, 4, 1);
      H('bowl', 5, 6);
      H('braids', 7, 7);
    } else {
      H('long', 0, 3);
      H('bun', 4, 5);
      H('bowl', 6, 7);
    }
  } else {
    H('short', 0, 5, w < 5 ? 1 : 0);
    H(w < 5 ? 'bowl' : 'long', 6, 6);
    H('bald', 7, 7);
  }
  if (w === 3) {
    if (f) {
      skirt(S, 5, 2, W, 0.034, 0.038);
      K.brimHat(S, LOOK(0, 2), '#3a3230', 6, 0.08, 0.77, 0.038, 1.04);
      S.use(1, 0, '#e4dcc8', 3, { only: LOOK(3, 4) });
      K.ring(S, [
        [0.755, 0.046, 0.046, 0.06],
        [0.77, 0.054, 0.056, 0.066],
        [0.795, 0.046, 0.046, 0.058],
        [0.812, 0.0005],
      ]);
      K.apron(S, B, 0, '#e2dccc', 3, { only: LOOK(5, 6), y0: 0.085 });
    } else {
      // waistcoat and shirt in the open coat
      S.use(0, 2, W, 6, { only: LOOK(0, 5) });
      wrap(S, B, 0.4, 0.6, 0.005, { arc: [-0.62, 0.62] });
      S.use(0, 0, '#ece6d8', 3);
      wrap(S, B, 0.585, 0.645, 0.006, { arc: [-0.34, 0.34], rows: 1 });
      K.brimHat(S, LOOK(0, 2), '#2c2828', 6, 0.066, 0.77, 0.05, 1.08);
      flat_cap(K, S, LOOK(3, 5), 0, '#4a4440');
      K.brimHat(S, HOE, '#cdab68', 14, 0.103, 0.77, 0.056, 1.12);
    }
  } else if (w === 4) {
    if (f) {
      S.use(1, 2, W, 6, { only: LOOK(0, 2) });
      K.ring(S, [
        [0.752, 0.052, 0.058, 0.064],
        [0.764, 0.05, 0.054, 0.062],
        [0.795, 0.045, 0.048, 0.056],
        [0.813, 0.0005],
      ]);
      jacket(S, B, 5, 2, W, 0.36, 1);
    } else {
      S.use(0, 0, '#ece6d8', 3);
      wrap(S, B, 0.53, 0.645, 0.005, { arc: [-0.36, 0.36], rows: 2 });
      flat_cap(K, S, LOOK(0, 4), 0, '#8a7a62');
      K.brimHat(S, HOE, '#cdab68', 14, 0.1, 0.77, 0.056, 1.14);
    }
  } else if (w === 5) {
    if (f) {
      skirt(S, 6, 2, W, 0.265, 0.018);
      trousers(S, 5, 0, '#5d7ba4');
    }
    jacket(S, B, LOOK(0, f ? 1 : 2), 2, W, 0.36, 1);
  } else {
    if (f) skirt(S, 6, 2, W, 0.25, 0.012);
    stripe(S, B);
  }
  if (w > 3) {
    vest(S, B);
    helmet(K, S, f ? 1 : 1.04);
  }
  return S.done();
}
