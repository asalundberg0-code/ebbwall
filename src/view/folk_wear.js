// What everybody wears and holds. folk(kind, q) gives the whole man for one closeness (0 far, 1 middle, 2 near); 'kit_...' are thin coats over any man: the lords' ways of dressing and better arms.
import * as THREE from 'three';
import { part, lathe, rod, free } from './models.js';
import { Skin, body, head, hair, beard, shell, wrap, cuff, hand, HAND, J0, CH, HH, ss, clamp, mixf } from './folk_mesh.js';
import { LOOKS, FIRST, ageFolk, firstPart } from './army_ages.js';
import { town_folk } from './folk_ages.js';
const PI = Math.PI,
  H = PI / 2,
  box = (a, b, c) => new THREE.BoxGeometry(a, b, c),
  cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n),
  cone = (a, h, n) => new THREE.ConeGeometry(a, h, n),
  sph = (r, a, b) => new THREE.SphereGeometry(r, a, b),
  hash = (i) => {
    const s = Math.sin(i * 127.1 + 11.7) * 43758.5453;
    return s - Math.floor(s);
  };
const STEEL = '#858d94',
  DARK = '#3f4349',
  BRIGHT = '#a9b2b8',
  GOLD = '#c39a3c',
  LEA = '#6e4a2e',
  LEA2 = '#46301f',
  LINEN = '#e6dcc6',
  STRAW = '#cdab68',
  WOOD = '#6b4a2d',
  MAIL = '#8a9196',
  FUR = '#6b5236',
  W = '#ffffff';
// the 8 looks of a head (by seed), and the 8 of a beard
const LOOK = (a, b = a) => 64 + a * 8 + b,
  BEARD = (a, b = a) => 128 + a * 8 + b;
const N = (q) => [6, 10, 13, 18][q];
// ---- things for the head. Rings: [y, half width, front, back, x, z]
const ring = (S, L, o = {}) =>
  S.loft(
    L.map((r) => [r[0], r[1], r[2] ?? r[1], r[3] ?? r[2] ?? r[1], 0, r[4] ?? -0.004]),
    o.n || N(S.q),
    { w: () => [1, 0, 0, 0], more: 0, ...o },
  );
const brimHat = (S, only, c, m, r, y, top, k = 1) => {
  S.use(1, 0, c, m, { only });
  ring(
    S,
    [
      [y + 0.004, 0.041 * k, 0.045 * k, 0.053 * k],
      [y - 0.004, r, r, r * 1.04],
      [y - 0.001, r * 1.005, r * 1.005, r * 1.045],
      [y + 0.008, 0.0425 * k, 0.0465 * k, 0.0545 * k],
      [y + 0.01, 0.041 * k, 0.045 * k, 0.053 * k],
      [y + top * 0.62, 0.035 * k, 0.039 * k, 0.046 * k],
      [y + top * 0.95, 0.022 * k, 0.026 * k, 0.032 * k],
      [y + top, 0.0005],
    ],
    { wave: S.q ? (t, Y, v) => 0.035 * Math.sin(t * 3 + 1) * (v > 0.1 && v < 0.5 ? 1 : 0) : null, ao: (x, Y, z, i, j) => (j < 2 ? 0.55 : 1) },
  );
};
const win = (lo, hi, a) => (h) => {
  const c = (lo + hi) / 2,
    u = (h - c) / ((hi - lo) / 2);
  return Math.abs(u) >= 1 ? 0 : a * Math.sqrt(1 - u * u * u * u);
};
const mailCoif = (S, only = 0, role = 0, c = MAIL, m = 11) => {
  S.use(1, role, c, m, { only });
  shell(S, { h0: -0.12, off: (t, h) => 0.0055 + 0.0025 * ss(0.3, -0.1, h), open: win(0.03, 0.74, 0.8), inside: true });
  if (S.q)
    S.loft(
      [
        [0.622, 0.088, 0.062, 0.066],
        [0.64, 0.068, 0.048, 0.056],
        [0.66, 0.044, 0.038, 0.044],
        [0.69, 0.036, 0.037, 0.04, 0, -0.003],
      ],
      N(S.q),
      { w: (x, y) => [ss(0.65, 0.7, y) * 0.6, 0, 0, 0], more: 0, ao: () => 0.85 },
    );
};
const linenCoif = (S, only) => {
  S.use(1, 5, W, 3, { only });
  shell(S, { h0: 0.04, off: 0.0052, open: win(-0.1, 0.75, 0.98), inside: true });
};
const hoodUp = (S, only, role = 1, c = W, m = 6, tail = 1, wid = 0.86) => {
  S.use(1, role, c, m, { only, fold: 2 });
  shell(S, {
    h0: -0.16,
    off: (t, h) => 0.0105 + 0.006 * ss(0.5, -0.1, h) + 0.006 * ss(0.66, 0.92, h) + 0.0015 * Math.sin(t * 5),
    open: win(-0.12, 0.76, wid),
    inside: true,
    bend: (p, t, h) => {
      const b = Math.max(0, -Math.cos(t)) * ss(0.35, 0.85, h) * tail;
      return [p[0] * (1 - 0.25 * b), p[1] + 0.004 * b, p[2] - 0.03 * b];
    },
  });
  hoodCape(S, only, role, c, m);
};
const hoodCape = (S, only, role = 1, c = W, m = 6, low = 0.575, wide = 1) => {
  S.use(14, role, c, m, { only, fold: 2 });
  S.loft(
    [
      [low, 0.146 * wide, 0.09 * wide, 0.092 * wide],
      [low + 0.038, 0.137 * wide, 0.08 * wide, 0.082 * wide],
      [0.64, 0.112, 0.066, 0.072],
      [0.658, 0.082, 0.054, 0.062],
      [0.674, 0.046, 0.043, 0.05],
      [0.69, 0.04, 0.04, 0.046, 0, -0.002],
    ],
    N(S.q) + (S.q > 2 ? 6 : S.q > 1 ? 4 : 0),
    { w: () => [0, 0, 0, 0], more: S.q > 2 ? 1 : 0, wave: S.q ? (t, y) => 0.045 * ss(0.655, low, y) * Math.sin(t * 8 + 1) : null, ao: (x, y) => 0.9 },
  );
};
const hoodDown = (S, only, role = 1, c = W, m = 6) => {
  hoodCape(S, only, role, c, m);
  if (S.q) {
    S.use(14, role, c, m, { only, fold: 2 });
    S.ball(0, 0.652, -0.058, 0.05, 0.026, 0.026, S.q > 1 ? 12 : 7, S.q > 1 ? 6 : 4, { w: () => [0, 0, 0, 0] });
  }
};
const kettle = (S, only = 0, c = STEEL) => brimHat(S, only, c, 9, 0.082, 0.762, 0.062);
const bowl = (S, only = 0, c = STEEL, top = 0.056, y = 0.757) => {
  S.use(1, 0, c, 9, { only });
  ring(S, [
    [y - 0.002, 0.04, 0.044, 0.052],
    [y + 0.002, 0.0435, 0.0475, 0.0555],
    [y + 0.009, 0.0435, 0.0475, 0.0555],
    [y + 0.01, 0.0415, 0.0455, 0.0535],
    [y + top * 0.6, 0.0335, 0.037, 0.043],
    [y + top * 0.88, 0.018, 0.021, 0.025],
    [y + top, 0.0005],
  ]);
};
const nasal = (S, only = 0, c = STEEL) => {
  if (S.q) {
    S.use(1, 0, c, 9, { only });
    S.tube(
      [
        [0, 0.768, 0.0445, 0.005, 0.0022],
        [0, 0.745, 0.05, 0.0045, 0.002],
        [0, 0.722, 0.052, 0.005, 0.0018],
      ],
      4,
      { w: () => [1, 0, 0, 0], up: [0, 0, 1] },
    );
  }
};
const slit = (S, y, h, r, a, c = '#0b0909', only = 0) => {
  if (S.q) {
    S.use(1, 0, c, 0, { only });
    S.loft(
      [
        [y - h, r[0], r[1], r[2], 0, -0.004],
        [y + h, r[0], r[1], r[2], 0, -0.004],
      ],
      [2, 5, 8, 10][S.q],
      { arc: [-a, a], w: () => [1, 0, 0, 0], more: 0 },
    );
  }
};
const greatHelm = (S, c = STEEL, trim = GOLD) => {
  S.use(1, 0, c, 9);
  ring(S, [
    [0.668, 0.044, 0.05, 0.05],
    [0.672, 0.047, 0.055, 0.053],
    [0.7, 0.0485, 0.0565, 0.0545],
    [0.752, 0.048, 0.056, 0.0555],
    [0.757, 0.0465, 0.054, 0.054],
    [0.792, 0.043, 0.049, 0.05],
    [0.806, 0.036, 0.041, 0.042],
    [0.812, 0.0005],
  ]);
  slit(S, 0.7475, 0.0026, [0.0486, 0.0567, 0.056], 0.95);
  if (S.q) {
    S.use(1, 0, trim, 9);
    ring(
      S,
      [
        [0.7525, 0.0488, 0.0569, 0.0562],
        [0.7585, 0.0486, 0.0566, 0.056],
      ],
      { arc: [-1.5, 1.5], n: S.q > 1 ? 10 : 5 },
    );
    S.tube(
      [
        [0, 0.672, 0.0515, 0.0032, 0.002],
        [0, 0.7, 0.0528, 0.0032, 0.002],
        [0, 0.752, 0.0524, 0.0032, 0.002],
        [0, 0.792, 0.0455, 0.0032, 0.002],
      ],
      4,
      { w: () => [1, 0, 0, 0], up: [0, 0, 1] },
    );
  }
  if (S.q > 1) {
    S.use(1, 0, '#0b0909', 0);
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? 1 : -1;
      S.ball(s * (0.012 + 0.007 * ((i >> 1) % 2)), 0.722 - 0.01 * (i >> 1), 0.0512 - 0.0012 * (i >> 1), 0.0018, 0.0018, 0.001, 5, 3, {
        w: () => [1, 0, 0, 0],
      });
    }
  }
};
const visor = (S, c = STEEL) => {
  S.use(1, 0, c, 9);
  shell(S, { h0: -0.06, off: 0.0095 });
  ring(
    S,
    [
      [0.69, 0.0385, 0.044, 0.02],
      [0.712, 0.0425, 0.066, 0.02],
      [0.735, 0.0425, 0.063, 0.02],
      [0.752, 0.043, 0.055, 0.02],
    ],
    { arc: [-1.5, 1.5], n: [3, 7, 9, 12][S.q] },
  );
  slit(S, 0.7545, 0.0028, [0.0455, 0.0525, 0.055], 0.95);
};
const crest = (S, role, c, x0, z0, L, o = {}) => {
  S.use(1, role, c, 10, o);
  S.tube(L, S.q > 1 ? 7 : 4, { w: () => [1, 0, 0, 0], up: [1, 0, 0] });
};
const plume = (S, role, c, o = {}, k = 1) =>
  crest(
    S,
    role,
    c,
    0,
    0,
    [
      [0, 0.808, -0.012, 0.006],
      [0, 0.838, -0.028, 0.014 * k],
      [0, 0.848, -0.055, 0.019 * k],
      [0, 0.832, -0.085, 0.017 * k],
      [0, 0.8, -0.105, 0.01 * k],
      [0, 0.775, -0.112, 0.002],
    ],
    o,
  );
const comb = (S, role, c, o = {}) =>
  crest(
    S,
    role,
    c,
    0,
    0,
    [
      [0, 0.795, 0.044, 0.003, 0.006],
      [0, 0.832, 0.022, 0.007, 0.012],
      [0, 0.843, -0.006, 0.008, 0.015],
      [0, 0.832, -0.036, 0.007, 0.013],
      [0, 0.8, -0.058, 0.004, 0.008],
      [0, 0.775, -0.064, 0.002, 0.003],
    ],
    o,
  );
const crown = (S, c = GOLD, y = 0.77, r = [0.0455, 0.0495, 0.0575], only = 0) => {
  S.use(1, 0, c, 9, { only });
  const m = S.q > 1 ? 24 : S.q ? 12 : 6;
  S.grid(
    m,
    1,
    (i, j) => {
      const t = (i / m) * 2 * PI;
      return [Math.sin(t) * r[0], y + (j ? 0.012 + (i % 3 === 0 ? 0.018 : 0) : 0), -0.004 + Math.cos(t) * (Math.cos(t) > 0 ? r[1] : r[2])];
    },
    { close: true, inside: true, w: () => [1, 0, 0, 0], uv: () => [0, 0] },
  );
};
// ---- things for the body
const cloak = (S, role, c, m, len, o = {}) => {
  const q = S.q,
    nx = [4, 8, 12, 16][q],
    ny = [2, 4, 6, 8][q],
    wd = o.wide || 1;
  S.use(13, role, c, m, { only: o.only || 0, fold: 1 });
  S.grid(
    nx,
    ny,
    (i, j) => {
      const v = Math.pow(j / ny, 1.25),
        y0 = 0.668 - len * (1 - Math.pow(1 - j / ny, 1.0)),
        V = 1 - j / ny,
        vv = 1 - V;
      const u = (i / nx) * 2 - 1,
        d = 1 - vv;
      const k = 1 - d,
        A = mixf(2.05, 1.3, ss(0, 0.45, k)),
        a = u * A,
        rx = (0.045 + 0.082 * ss(0, 0.13, k) + 0.03 * k) * wd,
        rz = 0.048 + 0.03 * ss(0, 0.16, k) + 0.045 * k;
      const f = 1 + 0.1 * ss(0.1, 0.5, k) * Math.sin(a * 6.5 + 0.6) + 0.05 * k * Math.sin(a * 13);
      return [-Math.sin(a) * rx * f, 0.668 - len * k - 0.028 * ss(0, 0.13, k) * Math.abs(Math.sin(a)) * (1 - k), -Math.cos(a) * rz * f - 0.004];
    },
    {
      flip: false,
      inside: q > 0,
      w: (x, y, z, i, j) => [ss(0.02, 1, j / ny), Math.abs((i / nx) * 2 - 1), 0, 0],
      ao: (x, y, z, i, j) => 0.8 + 0.2 * Math.cos(((i / nx) * 2 - 1) * 1.3),
    },
  );
  if (q && o.clasp !== 0) {
    S.use(14, 0, GOLD, 9);
    for (const s of [-1, 1]) S.ball(s * 0.03, 0.655, 0.04, 0.007, 0.007, 0.004, 6, 4, { w: () => [0, 0, 0, 0] });
  }
};
const apron = (S, B, role, c, m, o = {}) => {
  S.use(0, role, c, m, { only: o.only || 0, fold: 2 });
  wrap(S, B, o.y0 ?? 0.21, 0.485, (t, y) => 0.004 + 0.0075 * ss(0.44, 0.3, y), {
    arc: [-0.95, 0.95],
    taper: (y) => 0.75 + 0.35 * ss(0.45, 0.25, y),
    rows: S.q > 1 ? 9 : S.q ? 6 : 2,
  });
  if (o.bib) {
    S.use(0, role, c, m, { only: o.only || 0 });
    wrap(S, B, 0.478, 0.59, 0.0045, { arc: [-0.52, 0.52], taper: (y) => 1 - 0.25 * ss(0.5, 0.6, y) });
  }
};
const tabard = (S, B, role, c, m, o = {}) => {
  for (const back of [0, 1]) {
    S.use(0, role, c, m, { only: o.only || 0, fold: 1 });
    wrap(S, B, o.y0 ?? 0.235, 0.65, (t, y) => 0.0055 + 0.002 * ss(0.4, 0.3, y), {
      arc: [PI * back - 0.8, PI * back + 0.8],
      taper: (y) => 1 - 0.45 * ss(0.59, 0.65, y),
    });
  }
};
const plate = (S, B, c = STEEL, o = {}) => {
  S.use(0, o.role || 0, c, 9, { only: o.only || 0 });
  wrap(
    S,
    B,
    0.468,
    0.64,
    (t, y) =>
      0.0065 + 0.0075 * ss(0.47, 0.56, y) * (1 - ss(0.6, 0.64, y)) + (Math.cos(t) > 0 ? 0.006 * Math.exp(-t * t * 16) * ss(0.47, 0.55, y) : 0),
    { rows: S.q > 1 ? 8 : S.q ? 4 : 2, ao: () => 0.95 },
  );
  if (o.tassets !== 0 && S.q) {
    S.use(0, o.role || 0, c, 9, { only: o.only || 0 });
    for (let i = 0; i < (S.q > 1 ? 3 : 2); i++)
      wrap(S, B, 0.452 - 0.026 * i - 0.02, 0.455 - 0.026 * i + 0.004, (t, y) => 0.0125 - (y - (0.44 - 0.026 * i)) * 0.1, {
        rows: 1,
        ao: () => 0.85 + 0.05 * i,
      });
  }
};
const pauldron = (S, c, o = {}) => {
  for (const s of [-1, 1]) {
    const k = o.k || 1;
    S.use(s > 0 ? 2 : 3, o.role || 0, c, 9, { only: o.only || 0 });
    cuff(
      S,
      0,
      s,
      [
        [0.588, 0.0365 * k],
        [0.592, 0.0385 * k],
        [0.618, 0.04 * k],
        [0.622, 0.0375 * k],
        [0.626, 0.0395 * k],
        [0.648, 0.035 * k],
        [0.664, 0.02 * k],
        [0.67, 0.0005],
      ].filter((r, i) => S.q > 1 || [0, 3, 5, 7].includes(i)),
      { dx: -0.004 },
    );
    if (S.q && o.elbow !== 0) {
      S.use(s > 0 ? 2 : 3, o.role || 0, c, 9, { only: o.only || 0 });
      cuff(S, 0, s, [
        [0.478, 0.0235],
        [0.486, 0.0275],
        [0.5, 0.029],
        [0.514, 0.0275],
        [0.522, 0.024],
      ]);
    }
  }
};
const greaves = (S, c, o = {}) => {
  if (S.q)
    for (const s of [-1, 1]) {
      S.use(s > 0 ? 4 : 5, 0, c, 9, { only: o.only || 0 });
      cuff(S, 1, s, [
        [0.05, 0.0255, 0.0275, 0.027],
        [0.09, 0.0265, 0.0285, 0.03],
        [0.145, 0.029, 0.03, 0.035],
        [0.196, 0.0275, 0.03, 0.029],
      ]);
      cuff(S, 1, s, [
        [0.198, 0.029, 0.033, 0.026],
        [0.212, 0.032, 0.038, 0.026],
        [0.232, 0.0325, 0.039, 0.026],
        [0.25, 0.0315, 0.035, 0.029],
      ]);
      if (o.thigh)
        cuff(S, 1, s, [
          [0.252, 0.0335, 0.0365, 0.035],
          [0.3, 0.037, 0.04, 0.04],
          [0.345, 0.039, 0.042, 0.043],
        ]);
    }
};
const mantle = (S, c, o = {}) => {
  S.use(14, o.role || 0, c, 10, { only: o.only || 0, fold: 0 });
  S.loft(
    [
      [0.56, 0.142, 0.092, 0.094],
      [0.572, 0.156, 0.104, 0.106],
      [0.61, 0.148, 0.096, 0.1],
      [0.648, 0.094, 0.07, 0.076],
      [0.668, 0.054, 0.05, 0.058],
      [0.674, 0.044, 0.042, 0.05],
    ],
    N(S.q) + (S.q > 2 ? 10 : S.q > 1 ? 6 : 2),
    {
      w: () => [0, 0, 0, 0],
      more: S.q > 2 ? 1 : 0,
      wave: (t, y) => (S.q ? (0.05 * Math.sin(t * 11) + 0.04 * Math.sin(t * 23 + y * 90)) * ss(0.675, 0.6, y) : 0),
    },
  );
};
const scarf = (S, role = 2, c = W, o = {}) => {
  S.use(14, role, c, 6, { only: o.only || 0, fold: 2 });
  S.loft(
    [
      [0.64, 0.064, 0.05, 0.054],
      [0.65, 0.066, 0.054, 0.056],
      [0.668, 0.05, 0.05, 0.05],
      [0.68, 0.04, 0.042, 0.044],
    ],
    N(S.q),
    { w: () => [0, 0, 0, 0], more: 0 },
  );
};
const strap = (S, role, c, m, s = 1, o = {}) => {
  if (S.q) {
    const R = under().R,
      n = S.q > 1 ? 12 : 6,
      w = o.w || 0.01;
    S.use(14, role, c, m, { only: o.only || 0 });
    for (const f of [1, -1])
      S.grid(
        n,
        1,
        (i, j) => {
          const u = i / n,
            x0 = s * mixf(-0.066, 0.088, u),
            dy = (j ? 1 : -1) * w * 0.72,
            dx = dy * s * 0.95,
            y = mixf(0.66, 0.47, u) + dy,
            x = x0 + dx;
          let k = 0;
          while (k < R.length - 2 && R[k + 1][0] < y) k++;
          const A = R[k],
            B = R[k + 1],
            t = clamp((y - A[0]) / (B[0] - A[0]), 0, 1),
            a = mixf(A[1], B[1], t) + (o.off || 0),
            d = mixf(f > 0 ? A[2] : A[3], f > 0 ? B[2] : B[3], t) + (o.off || 0);
          return [x, y, f * (d * Math.pow(Math.max(0.02, 1 - Math.pow(Math.min(1, Math.abs(x) / a), 2.25)), 0.444) + 0.0035)];
        },
        { flip: f > 0 !== s > 0, w: () => [0, 0, 0, 0], uv: (x, y) => [x + 1, y] },
      );
  }
};
// the shirt that shows at the throat, with its lace
const neck = (S, B, c, round) => {
  S.use(0, 0, c, 3);
  wrap(S, B, round ? 0.632 : 0.598, 0.68, 0.0022, {
    arc: [-0.85, 0.85],
    taper: (y) => (round ? ss(0.632, 0.664, y) * 0.95 : ss(0.594, 0.672, y) * 0.4),
    rows: S.q > 1 ? 6 : 3,
  });
  if (S.q > 1) {
    S.use(14, 0, c, 3);
    S.loft(
      [
        [0.671, 0.035, 0.03, 0.0355],
        [0.684, 0.0325, 0.029, 0.034],
        [0.688, 0.03, 0.0265, 0.0315],
      ],
      N(S.q),
      { w: () => [0, 0, 0, 0], more: 0 },
    );
    if (!round) {
      S.use(0, 0, LEA2, 5);
      for (let i = 0; i < 3; i++) {
        const y = 0.612 + 0.014 * i,
          x = 0.003 + 0.004 * i;
        S.tube(
          [
            [-x - 0.003, y, 0.0655 - 0.0065 * i - i * i * 0.0035, 0.0014],
            [x + 0.003, y + 0.005, 0.066 - 0.007 * i - i * i * 0.0035, 0.0014],
          ],
          4,
          { w: () => [0, 0, 0, 0] },
        );
      }
    }
  }
};
const pouch = (S) => {
  if (S.q > 1) {
    S.use(0, 0, LEA, 5);
    S.ball(-0.088, 0.432, 0.032, 0.013, 0.022, 0.018, 8, 5, { w: () => [0.12, 0, 0, 0], e: 3 });
  }
};
const quiver = (S, c = LEA) => {
  const g = (x) => S.geo(x, 14);
  g(part(cyl(0.03, 0.022, 0.23, S.q > 1 ? 10 : S.q ? 6 : 4), c + '|5', [-0.04, 0.525, -0.098], [-0.1, 0, 0.38]));
  if (S.q)
    for (let i = 0; i < (S.q > 1 ? 6 : 3); i++)
      g(
        part(
          box(0.004, 0.055, 0.014),
          i % 2 ? '#e9e2d2|3' : '#a83c2c|3',
          [-0.088 - 0.01 * (i % 3) + 0.012, 0.655 + 0.004 * (i % 2), -0.11 + (i % 2) * 0.018],
          [0, i, 0.38],
        ),
      );
};
// ---- things for the hands
const [GX, GY, GZ] = HAND,
  RX = -GX;
export const tools = (S) => {
  const q = S.q,
    near = q > 1,
    mid = q > 0,
    R = (g, role = 0, only = 0, o) => g && S.geo(g, 11, role, only, o),
    L = (g, role = 0, only = 0, o) => g && S.geo(g, 10, role, only, o);
  const staff = (y0, y1, r, c = WOOD) => part(cyl(r * 0.88, r, y1 - y0, near ? 8 : mid ? 5 : 3), c + '|1', [RX, GY + (y0 + y1) / 2, GZ]),
    tip = (y, l, w, c = STEEL, k = 0.42) => {
      if (!mid) return part(cone(w, l, 4), c + '|9', [RX, GY + y + l / 2, GZ], [0, PI / 4, 0], [1, 1, 0.5]);
      const f = free(),
        V = (a, b, d, e) => [RX + a, GY + y + b, GZ + d, a * 4, b * 4];
      const Z = w * k;
      for (const s of [1, -1])
        for (const m of [1, -1]) {
          const A = V(0, l, 0),
            B = V(m * w, l * 0.32, 0),
            C = V(0, l * 0.3, s * Z),
            D = V(m * w * 0.25, 0, 0),
            E = V(0, 0, s * Z * 0.7);
          const t = (a, b, c) => (s * m > 0 ? f.tri(a, b, c) : f.tri(a, c, b));
          t(C, B, A);
          t(E, D, B);
          t(E, B, C);
        }
      return part(f.done(), c + '|9');
    };
  const socket = (y, r = 0.013, c = STEEL) => part(cyl(r * 0.85, r * 1.15, 0.055, near ? 8 : 4), c + '|9', [RX, GY + y, GZ]);
  const blade = (l, w, c = BRIGHT, only = 0, role = 0) => {
    const f = free(),
      V = (a, b, d) => [RX + a, GY + 0.035 + b, GZ + d, a * 4, b * 4],
      t = w * 0.2;
    for (const s of [1, -1])
      for (const m of [1, -1]) {
        const A0 = V(m * t * 0 + 0, 0, s * t),
          B0 = V(0, 0, s * t),
          E0 = V(0, 0, m * w),
          A1 = V(s * t, 0, 0),
          E1 = V(0, 0, m * w * 0.72),
          C = V(s * t, 0, 0),
          D = V(s * t * 0.8, l * 0.88, 0),
          F = V(0, l * 0.88, m * w * 0.72),
          T = V(0, l, 0);
        const q3 = (a, b, c) => (s * m < 0 ? f.tri(a, b, c) : f.tri(a, c, b));
        q3(C, E0, F);
        q3(C, F, D);
        q3(D, F, T);
      }
    R(part(f.done(), c + '|9'), role, only);
  };
  const hilt = (g = 1, c = GOLD, only = 0) => {
    if (!mid) return;
    R(
      part(
        near ? cyl(0.0055, 0.0055, 0.095 * g, 6) : box(0.011, 0.011, 0.095 * g),
        c + '|9',
        [RX, GY + 0.034, GZ],
        near ? [H, 0, 0] : [0, 0, 0],
        near ? [1, 1, 1.3] : [1, 1, 1],
      ),
      0,
      only,
    );
    if (near) {
      R(part(cyl(0.0075, 0.0082, 0.062 * g, 7), LEA2 + '|5', [RX, GY - 0.004 * g, GZ]));
      R(part(sph(0.0115, 8, 6), c + '|9', [RX, GY - 0.04 * g, GZ], [0, 0, 0], [0.7, 1, 1]));
    }
  };
  const sword = (l, w, g = 1, c) => {
    blade(l, w, c);
    hilt(g);
  };
  const axe = (y, s, only = 0, c = STEEL) => {
    const f = free(),
      o = [
        [0, 0.04],
        [0.045, 0.055],
        [0.092, 0.088],
        [0.112, 0.035],
        [0.11, -0.03],
        [0.085, -0.075],
        [0.04, -0.03],
        [0, -0.03],
      ];
    for (const k of [1, -1])
      for (let i = 1; i < o.length - 1; i++) {
        const v = (j) => {
          const e = j > 1 && j < 6 ? 0.0012 : 0.01;
          return [RX + k * (e + 0.0), GY + y + o[j][1] * s, GZ + o[j][0] * s, o[j][0], o[j][1]];
        };
        k > 0 ? f.tri(v(0), v(i), v(i + 1)) : f.tri(v(0), v(i + 1), v(i));
      }
    for (let i = 1; i < o.length - 1; i++) {
      const a = o[i],
        b = o[i + 1],
        e = (j) => (j > 1 && j < 6 ? 0.0012 : 0.01),
        P = (p, x) => [RX + x, GY + y + p[1] * s, GZ + p[0] * s, 0, 0];
      f.quad(P(a, e(i)), P(a, -e(i)), P(b, -e(i + 1)), P(b, e(i + 1)));
    }
    R(part(f.done(), c + '|9'), 0, only);
  };
  const shield = (out, o = {}) => {
    const x = GX + (o.x ?? 0.022),
      y = GY + (o.y ?? 0.03),
      z = GZ + (o.z ?? 0.03),
      yaw = o.yaw ?? 0.3,
      curve = o.curve ?? 0.035;
    const f = free(2),
      B = free(1),
      m = out.length;
    let x0 = 9,
      x1 = -9,
      y0 = 9,
      y1 = -9;
    for (const p of out) {
      x0 = Math.min(x0, p[0]);
      x1 = Math.max(x1, p[0]);
      y0 = Math.min(y0, p[1]);
      y1 = Math.max(y1, p[1]);
    }
    const cx = (x0 + x1) / 2,
      cy = (y0 + y1) / 2,
      V = (p, k = 1, b = 0) => {
        const X = cx + (p[0] - cx) * k,
          Y = cy + (p[1] - cy) * k,
          e = (X - cx) / (x1 - cx);
        return [X, Y, curve * (1 - e * e) - b, (X - x0) / (x1 - x0), 1 - (Y - y0) / (y1 - y0)];
      };
    const T = 0.012;
    for (let i = 0; i < m; i++) {
      const a = out[i],
        b = out[(i + 1) % m];
      f.tri(V([cx, cy]), V(b, 0.55), V(a, 0.55));
      f.quad(V(a, 0.55), V(b, 0.55), V(b), V(a));
      B.tri(V([cx, cy], 1, T), V(a, 0.55, T), V(b, 0.55, T));
      B.quad(V(b, 0.55, T), V(a, 0.55, T), V(a, 1, T), V(b, 1, T));
    }
    L(part(f.done(), W + '|5', [x, y, z], [0, yaw, 0]), o.plain ? 1 : 6);
    L(part(B.done(), '#7a5836|1', [x, y, z], [0, yaw, 0]));
    if (mid) {
      const r = free(1),
        e = 0.007;
      for (let i = 0; i < m; i++) {
        const a = out[i],
          b = out[(i + 1) % m];
        r.quad(V(a, 0.982, -e), V(b, 0.982, -e), V(b, 1.015, -e * 0.4), V(a, 1.015, -e * 0.4));
        r.quad(V(a, 1.015, -e * 0.4), V(b, 1.015, -e * 0.4), V(b, 1.015, T + 0.002), V(a, 1.015, T + 0.002));
      }
      L(part(r.done(), (o.rim || STEEL) + '|9', [x, y, z], [0, yaw, 0]));
    }
    if (o.boss && mid)
      L(
        part(
          near ? new THREE.SphereGeometry(0.034, 12, 6, 0, 2 * PI, 0, H) : cone(0.034, 0.03, 6),
          STEEL + '|9',
          [x + Math.sin(yaw) * curve, y, z + Math.cos(yaw) * curve],
          [H, 0, -yaw],
        ),
      );
    if (near) L(part(box(0.05, 0.014, 0.014), LEA + '|5', [GX, GY, GZ]));
  };
  const oval = (rx, ry) => {
      const m = near ? 24 : mid ? 12 : 7;
      return Array.from({ length: m }, (_, i) => {
        const a = (-i / m) * 2 * PI;
        return [Math.cos(a) * rx, Math.sin(a) * ry];
      });
    },
    heater = (w, h) => {
      const n = near ? 6 : mid ? 4 : 2,
        l = [[-w, h * 0.5], ...(near ? [[0, h * 0.53]] : []), [w, h * 0.5]];
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        l.push([w * (1 - t * t * (0.75 + 0.25 * t)), h * 0.5 - h * (0.32 + 0.68 * t)]);
      }
      for (let i = n - 1; i > 0; i--) {
        const t = i / n;
        l.push([-w * (1 - t * t * (0.75 + 0.25 * t)), h * 0.5 - h * (0.32 + 0.68 * t)]);
      }
      return l;
    };
  const bow = (rx, ry, c = '#7d5230') => {
    const m = near ? 14 : mid ? 8 : 4,
      P = [];
    for (let i = 0; i <= m; i++) {
      const v = (i / m) * 2 - 1,
        a = v * 1.12,
        e = ss(0.82, 1, Math.abs(v)) * 0.022;
      P.push([
        GX,
        GY + (Math.sin(a) / Math.sin(1.12)) * ry,
        GZ + ((Math.cos(a) - 1) / (1 - Math.cos(1.12))) * rx + e,
        (mid ? 0.0088 : 0.013) * (1.15 - 0.65 * Math.abs(v)),
        (mid ? 0.0078 : 0.013) * (1.15 - 0.55 * Math.abs(v)),
      ]);
    }
    S.use(10, 0, c, 1);
    S.tube(P, near ? 6 : 4, { up: [1, 0, 0], w: () => [1, 1, 0, 0] });
    if (near) {
      S.use(10, 0, LEA2, 5);
      S.tube(
        [
          [GX, GY - 0.03, GZ - 0.0005, 0.0112],
          [GX, GY + 0.03, GZ - 0.0005, 0.0112],
        ],
        7,
        { w: () => [1, 1, 0, 0] },
      );
    }
    if (mid) {
      S.use(10, 0, '#e8dfc8', 3);
      const a = P[0],
        b = P[m];
      for (const e of [a, b])
        S.grid(
          3,
          1,
          (i, j) => {
            const t = (i / 3) * 2 * PI,
              r = 0.0019,
              mdl = [a[0], (a[1] + b[1]) / 2, a[2]];
            const p = j ? mdl : e;
            return [p[0] + Math.sin(t) * r, p[1], p[2] + Math.cos(t) * r];
          },
          { close: true, inside: true, w: (x, y, z, i, j) => [1, 1, j ? 1 : 0, 0] },
        );
    }
  };
  const arrow = (l = 0.36) => {
    if (!mid) return;
    R(part(cyl(0.0028, 0.0028, l, near ? 5 : 3), '#c9ab78|1', [RX, GY + l / 2, GZ]));
    R(part(cone(0.006, 0.022, 4), DARK + '|9', [RX, GY + l + 0.01, GZ]));
    if (near)
      for (const a of [0, 2.09, 4.19])
        R(part(box(0.0012, 0.045, 0.01), '#e8e2d2|3', [RX + Math.sin(a) * 0.006, GY + 0.045, GZ + Math.cos(a) * 0.006], [0, a, 0]));
  };
  const pennon = (y0, y1, len, role = 2) => {
    const n = near ? 6 : mid ? 3 : 1,
      f = free(),
      P = (i, j) => {
        const u = i / n;
        return [RX + 0.012 * Math.sin(u * 7) * u, GY + mixf(j ? y1 : y0, (y0 + y1) / 2, u * 0.96), GZ - 0.008 - len * u, u, j];
      };
    for (const s of [0, 1])
      for (let i = 0; i < n; i++) {
        const a = P(i, 0),
          b = P(i + 1, 0),
          c = P(i + 1, 1),
          d = P(i, 1);
        s ? f.quad(a, b, c, d) : f.quad(d, c, b, a);
      }
    R(part(f.done(), W + '|6'), role);
  };
  return { R, L, staff, tip, socket, blade, hilt, sword, axe, shield, oval, heater, bow, arrow, pennon, near, mid };
};

// ---- the trades and the ranks
const C1 = [1, W, 6],
  C2 = [2, W, 6],
  HOSE = [5, W, 3],
  BOOT = [0, LEA2, 5],
  BELT = [0, LEA2, 5],
  SKINNY = [3, W, 13];
const men = { coat: C1, sleeve: C1, hose: HOSE, boot: BOOT, belt: BELT, hem: 0.235 };
const DRESS = {
  man: { ...men, trim: [1, '#b8b0a0', 6], trimH: 0.012 },
  woman: { ...men, sex: 'f', hem: 0.03, flare: 0.03, bootTop: 0.09, belt: [0, LEA, 5] },
  child: { ...men, sex: 'c', hem: 0.25, bootTop: 0.1, boot: [0, LEA, 5] },
  archer: { ...men, hem: 0.265, cuff: [0, LEA, 5], trim: C2 },
  bowman: { ...men, hem: 0.265, cuff: [0, LEA, 5], coat: [1, W, 4], sleeve: [5, W, 3] },
  spear: { ...men, coat: [1, W, 4], sleeve: [1, W, 4], hem: 0.25, cuff: [0, LEA, 5], trim: C2, loose: 0.007 },
  footman: { ...men, coat: [1, W, 4], sleeve: [0, MAIL, 11], hem: 0.235, cuff: [0, LEA, 5], trim: C2 },
  swords: {
    ...men,
    big: 1.1,
    arm: 1.14,
    sleeve: [0, MAIL, 11],
    hose: [0, MAIL, 11],
    hem: 0.17,
    glove: [0, MAIL, 11],
    trim: C2,
    trimH: 0.02,
    loose: 0.006,
  },
  mason: { ...men, coat: [0, LINEN, 3], sleeve: [0, LINEN, 3], hem: 0.235, bare: 0.46, arm: 1.1 },
  lord: {
    ...men,
    big: 1.08,
    arm: 1.1,
    sleeve: [0, MAIL, 11],
    hose: [0, MAIL, 11],
    hem: 0.135,
    glove: [0, LEA2, 5],
    trim: [0, GOLD, 9],
    trimH: 0.012,
    loose: 0.006,
    flare: 0.02,
  },
  raider: { ...men, big: 1.06, arm: 1.18, coat: C1, sleeve: [3, W, 13], bare: 0.645, hem: 0.27, trim: [0, '#b0905f', 10] },
  armoured: {
    ...men,
    big: 1.1,
    arm: 1.16,
    sleeve: [0, DARK, 9],
    hose: [0, MAIL, 11],
    boot: [0, DARK, 9],
    hem: 0.255,
    glove: [0, DARK, 9],
    trim: C2,
    loose: 0.004,
  },
  crew: { ...men, coat: [0, '#8a6f4c', 6], sleeve: C1, hem: 0.265, bare: 0.47 },
  digger: { ...men, coat: [0, '#7b6a4c', 6], sleeve: C1, hem: 0.26 },
  captain: { ...men, big: 1.07, arm: 1.1, coat: [1, W, 4], sleeve: [0, MAIL, 11], hem: 0.19, cuff: [0, DARK, 9], trim: C2, glove: [0, LEA2, 5] },
  guard: {
    ...men,
    big: 1.1,
    arm: 1.14,
    sleeve: [0, '#2d2b2f', 9],
    hose: [0, '#4b4c50', 11],
    boot: [0, '#2d2b2f', 9],
    hem: 0.165,
    glove: [0, '#2d2b2f', 9],
    trim: C2,
    loose: 0.004,
  },
  redlord: {
    ...men,
    big: 1.14,
    arm: 1.22,
    sleeve: [0, '#2a262b', 9],
    hose: [0, '#3b383d', 11],
    boot: [0, '#2a262b', 9],
    hem: 0.13,
    glove: [0, '#2a262b', 9],
    trim: [0, GOLD, 9],
    trimH: 0.012,
    loose: 0.005,
  },
  knight: {
    ...men,
    big: 1.08,
    arm: 1.1,
    sleeve: [0, MAIL, 11],
    hose: [0, MAIL, 11],
    boot: [0, DARK, 9],
    hem: 0.23,
    glove: [0, STEEL, 9],
    trim: C2,
    loose: 0.006,
  },
  hero_ysolt: {
    ...men,
    sex: 'f',
    big: 1.06,
    arm: 1.12,
    sleeve: [0, MAIL, 11],
    hose: [0, DARK, 5],
    hem: 0.215,
    glove: [0, LEA2, 5],
    trim: [0, '#c9ced2', 9],
    trimH: 0.012,
    loose: 0.006,
  },
  hero_bram: { ...men, big: 1.14, arm: 1.34, coat: [0, '#a5793f', 6], sleeve: [0, '#a5793f', 6], bare: 0.5, hem: 0.225, pad: 0.008 },
  hero_wren: { ...men, hem: 0.285, coat: [1, W, 6], cuff: [0, LEA, 5] },
  crossbow: { ...men, big: 1.05, arm: 1.08, coat: [1, W, 4], sleeve: [0, MAIL, 11], hem: 0.215, cuff: [0, LEA, 5], trim: C2, loose: 0.006 },
  pike: { ...men, arm: 1.12, sleeve: [2, W, 6], hem: 0.275, loose: 0.016, tight: 0, trim: C2 },
  rider: { ...men, coat: [0, '#7d5636', 5], sleeve: C1, hem: 0.265, cuff: [0, LEA2, 5], bootTop: 0.185 },
  scout: { ...men, coat: [0, '#6d6845', 6], sleeve: [0, '#6d6845', 6], hem: 0.25, cuff: [0, LEA2, 5], bootTop: 0.175 },
  sapper: { ...men, coat: [0, '#a08a62', 6], sleeve: [0, '#a08a62', 6], hem: 0.255, cuff: [0, LEA, 5] },
};
const beards = (k) =>
  [['stubble', 0]].slice(1).concat([
    ['short', BEARD(3, 4)],
    ['full', BEARD(5, 6)],
    ['long', BEARD(7)],
    ['mous', BEARD(2)],
  ]);
// slow: gives the Skin itself, to be cut with step(ms)
export function folk(kind, q, slow) {
  const S = new Skin(q);
  S.slow = slow;
  if (kind === 'kit_item') {
    hold(S, 'item');
    return S.done();
  }
  if (kind.startsWith('kit_gear_')) {
    gear(S, kind.slice(9));
    return S.done();
  }
  if (kind.startsWith('kit_')) {
    kit(S, kind.slice(4));
    return S.done();
  }
  const first = FIRST[kind] && kind,
    help = { ring, brimHat, hoodUp, hoodCape, win, crest, plume, comb, cloak, apron, plate, mantle, scarf, strap, quiver, beards, tools };
  if (kind.includes('@')) return town_folk(S, kind, help);
  if (LOOKS[kind]) {
    ageFolk(S, kind, help);
    return S.done();
  }
  if (first) kind = FIRST[kind].like;
  const D = DRESS[kind] || DRESS.man,
    B = body(S, D),
    mid = q > 0,
    near = q > 1;
  let hd = { face: 'm', k: 1.05, beard: beards() };
  switch (kind) {
    case 'man':
      head(S, hd);
      hair(S, 'short', { ...hd, hairOnly: LOOK(0, 3), under: 1 });
      hair(S, 'bowl', { ...hd, hairOnly: LOOK(4) });
      hair(S, 'short', { ...hd, hairOnly: LOOK(5), under: 2 });
      hair(S, 'long', { ...hd, hairOnly: LOOK(6) });
      if (mid) hair(S, 'bald', { ...hd, hairOnly: LOOK(7) });
      brimHat(S, LOOK(0, 3), STRAW, 14, 0.103, 0.768, 0.054, 1.06);
      hoodUp(S, LOOK(5), 5);
      if (mid) hoodDown(S, LOOK(6, 7), 5);
      S.use(1, 5, W, 6, { only: LOOK(4), fold: 2 });
      ring(
        S,
        [
          [0.766, 0.043, 0.047, 0.055],
          [0.772, 0.052, 0.054, 0.062],
          [0.786, 0.054, 0.055, 0.066],
          [0.805, 0.04, 0.04, 0.055],
          [0.812, 0.0005],
        ],
        { wave: mid ? (t) => 0.05 * Math.sin(t * 2 + 1) : null },
      );
      {
        if (mid) neck(S, B, '#a99d84', 0);
        S.use(0, 5, '#d8ccb8', 6, { only: 5 });
        wrap(S, B, 0.285, 0.636, (t, y) => 0.0045 + 0.004 * ss(0.44, 0.3, y) + 0.0075 * ss(0.575, 0.625, y) * Math.pow(Math.abs(Math.sin(t)), 3), {
          arc: [0.16, 2 * PI - 0.16],
          n: near ? 18 : mid ? 10 : 6,
          rows: near ? 10 : mid ? 6 : 2,
        });
        apron(S, B, 0, '#7a5a3c', 5, { only: LOOK(3), y0: 0.23, bib: 1 });
        if (mid) pouch(S);
      }
      break;
    case 'woman':
      hd = { face: 'f', k: 1.03 };
      head(S, hd);
      hair(S, 'bun', { ...hd, hairOnly: LOOK(0, 3), under: 2 });
      hair(S, 'braids', { ...hd, hairOnly: LOOK(4, 6), under: 1 });
      hair(S, 'long', { ...hd, hairOnly: LOOK(7) });
      S.use(1, 0, '#e4dcc8', 3, { only: LOOK(0, 1), fold: 2 });
      shell(S, { face: 'f', k: 1.03, h0: -0.3, off: (t, h) => 0.0085 + 0.01 * ss(0.4, -0.3, h), open: win(-0.75, 0.78, 1.12), inside: true });
      S.use(1, 5, W, 3, { only: LOOK(2, 3), fold: 2 });
      shell(S, {
        face: 'f',
        k: 1.03,
        h0: 0.22,
        off: (t, h) => 0.0095 + 0.004 * Math.max(0, -Math.cos(t)) * ss(0.6, 0.3, h),
        open: win(-0.3, 0.77, 1.25),
        inside: true,
      });
      if (mid) {
        S.use(1, 5, W, 3, { only: LOOK(2, 3) });
        S.ball(0, 0.722, -0.06, 0.012, 0.02, 0.01, 7, 5, { w: () => [1, 0, 0, 0] });
      }
      brimHat(S, LOOK(4, 6), STRAW, 14, 0.102, 0.768, 0.046, 1.05);
      if (mid) neck(S, B, '#bdb29a', 1);
      apron(S, B, 0, '#ddd4be', 3, { only: 3, y0: 0.085 });
      {
        S.use(0, 5, W, 6, { only: 4 });
        wrap(S, B, 0.462, 0.625, 0.0035, { taper: () => 1 });
        S.use(14, 0, '#e4dcc8', 3, { only: 5, fold: 2 });
        S.loft(
          mid
            ? [
                [0.58, 0.132, 0.088, 0.088],
                [0.612, 0.123, 0.083, 0.085],
                [0.634, 0.104, 0.072, 0.076],
                [0.652, 0.074, 0.055, 0.062],
                [0.667, 0.043, 0.041, 0.047],
              ]
            : [
                [0.58, 0.134, 0.092, 0.092],
                [0.63, 0.112, 0.078, 0.08],
                [0.664, 0.045, 0.043, 0.049],
              ],
          N(q),
          { w: () => [0, 0, 0, 0], more: 0 },
        );
      }
      break;
    case 'child':
      hd = { face: 'c', k: 1.34 };
      head(S, hd);
      hair(S, 'bowl', { ...hd, hairOnly: LOOK(0) });
      hair(S, 'short', { ...hd, hairOnly: LOOK(1, 2), under: 1 });
      hair(S, 'bowl', { ...hd, hairOnly: LOOK(3) });
      hair(S, 'braids', { ...hd, hairOnly: LOOK(4, 5) });
      hair(S, 'long', { ...hd, hairOnly: LOOK(6, 7) });
      S.use(1, 5, W, 6, { only: LOOK(1, 2) });
      shell(S, { face: 'c', k: 1.34, h0: 0.72, off: 0.0105 });
      break;
    case 'archer':
      head(S, { ...hd, hair: 'short', under: 2, hairOnly: LOOK(0, 4) });
      hair(S, 'bowl', { ...hd, hairOnly: LOOK(5, 7) });
      hoodUp(S, LOOK(0, 4));
      hoodDown(S, LOOK(5, 7));
      if (mid) {
        crest(
          S,
          2,
          W,
          0,
          0,
          [
            [0.04, 0.785, -0.01, 0.002],
            [0.05, 0.815, -0.03, 0.006, 0.0015],
            [0.056, 0.835, -0.06, 0.005, 0.0015],
            [0.058, 0.845, -0.085, 0.0008],
          ],
          { only: LOOK(0, 4) },
        );
        strap(S, 0, LEA2, 5, 1);
      }
      quiver(S);
      break;
    case 'bowman':
      head(S, { ...hd, hair: 'short', under: 1 });
      hoodCape(S, 0, 1, W, 6);
      hoodUp(S, LOOK(0, 3));
      brimHat(S, LOOK(4, 7), '#41382c', 5, 0.066, 0.766, 0.05, 1.08);
      quiver(S, '#5a3f28');
      break;
    case 'spear':
      head(S, { ...hd, covered: 1 });
      mailCoif(S);
      kettle(S);
      hoodCape(S, 0, 1, W, 6, 0.6, 0.92);
      break;
    case 'swords':
      greatHelm(S);
      comb(S, 2, W);
      hoodCape(S, 0, 1, W, 6, 0.6, 0.9);
      pauldron(S, STEEL, { k: 1.02 });
      greaves(S, STEEL);
      cloak(S, 1, W, 6, 0.42, { only: 1 });
      break;
    case 'mason':
      head(S, { ...hd, hair: 'short', under: 2 });
      linenCoif(S, LOOK(0, 4));
      brimHat(S, LOOK(5, 7), '#8d7b5a', 14, 0.09, 0.768, 0.05, 1.06);
      apron(S, B, 0, LEA, 5, { y0: 0.22, bib: 1 });
      break;
    case 'lord':
      hd = { ...hd, beard: [['full', 0]] };
      head(S, { ...hd, covered: 1 });
      mailCoif(S);
      bowl(S);
      crown(S);
      plate(S, B, BRIGHT);
      pauldron(S, GOLD);
      greaves(S, STEEL, { thigh: 1 });
      cloak(S, 2, W, 6, 0.56);
      mantle(S, '#e6dfd0');
      break;
    case 'raider':
      head(S, {
        ...hd,
        beard: [
          ['long', BEARD(0, 3)],
          ['fork', BEARD(4, 7)],
        ],
      });
      hair(S, 'long', { ...hd, hairOnly: 1 });
      if (mid) hair(S, 'bald', { ...hd, hairOnly: 2 });
      crest(
        S,
        4,
        W,
        0,
        0,
        [
          [0, 0.79, 0.03, 0.005, 0.01],
          [0, 0.822, 0.01, 0.006, 0.014],
          [0, 0.826, -0.02, 0.006, 0.014],
          [0, 0.8, -0.05, 0.006, 0.012],
          [0, 0.74, -0.062, 0.004, 0.006],
        ],
        { only: 2 },
      );
      mantle(S, '#a9835a');
      strap(S, 0, LEA2, 5, 1);
      for (const s of [-1, 1])
        if (mid) {
          S.use(s > 0 ? 2 : 3, 0, LEA2, 5);
          cuff(S, 0, s, [
            [0.395, 0.0195],
            [0.445, 0.0235],
            [0.462, 0.0225],
          ]);
        }
      break;
    case 'footman':
      head(S, { ...hd, covered: 1 });
      mailCoif(S);
      bowl(S, 1, STEEL, 0.07);
      nasal(S, 1);
      kettle(S, 2, '#7d858b');
      if (mid) {
        hoodCape(S, 3, 5, W, 6, 0.59, 0.95);
        S.geo(part(cyl(0.03, 0.03, 0.21, near ? 10 : 6), '#8b7654|6', [0, 0.6, -0.1], [0, 0, H - 0.25]), 14, 0, 4);
        strap(S, 0, LEA2, 5, -1, { only: 4 });
      }
      break;
    case 'armoured':
      visor(S);
      plume(S, 1, W);
      plate(S, B, STEEL);
      pauldron(S, STEEL, { k: 1.08 });
      greaves(S, STEEL, { thigh: 1 });
      break;
    case 'crew':
      head(S, { ...hd, hair: 'short', under: 1 });
      S.use(1, 0, LEA, 5, { only: 1 });
      shell(S, { h0: 0.6, off: 0.0085 });
      hoodUp(S, 2);
      apron(S, B, 0, LEA2, 5, { y0: 0.25, bib: 1 });
      scarf(S, 1);
      break;
    case 'digger':
      head(S, { ...hd, hair: 'short', under: 2 });
      hoodUp(S, 0);
      break;
    case 'captain':
      head(S, { ...hd, covered: 1 });
      mailCoif(S);
      bowl(S, 0, STEEL, 0.062);
      nasal(S);
      comb(S, 1, W);
      plate(S, B, STEEL, { tassets: 0 });
      pauldron(S, STEEL);
      cloak(S, 1, W, 6, 0.46);
      greaves(S, STEEL);
      break;
    case 'guard': {
      const K = '#35333a';
      greatHelm(S, K);
      for (const s of [-1, 1])
        crest(
          S,
          0,
          GOLD,
          0,
          0,
          [
            [s * 0.04, 0.795, -0.005, 0.009],
            [s * 0.062, 0.815, -0.004, 0.008],
            [s * 0.078, 0.845, 0.002, 0.005],
            [s * 0.08, 0.875, 0.01, 0.0008],
          ].map((p) => p),
          {},
        );
      plate(S, B, K);
      pauldron(S, K, { k: 1.1 });
      greaves(S, K, { thigh: 1 });
      cloak(S, 1, W, 6, 0.46);
      break;
    }
    case 'redlord': {
      const K = '#2c282e';
      greatHelm(S, K);
      if (mid) slit(S, 0.7475, 0.0032, [0.049, 0.0571, 0.056], 0.95, '#ff5a28');
      crown(S, GOLD, 0.782, [0.046, 0.052, 0.053]);
      plate(S, B, K);
      pauldron(S, K, { k: 1.22 });
      greaves(S, K, { thigh: 1 });
      if (mid) {
        S.use(0, 0, GOLD, 9);
        wrap(S, B, 0.56, 0.568, 0.0165, { rows: 1 });
      }
      for (const s of [-1, 1]) {
        S.use(s > 0 ? 2 : 3, 0, GOLD, 9);
        S.tube(
          [
            [s * 0.118, 0.655, 0, 0.012],
            [s * 0.15, 0.69, 0, 0.008],
            [s * 0.165, 0.735, 0, 0.0008],
          ],
          5,
          { w: () => [0, 1, 0, 0] },
        );
      }
      cloak(S, 1, W, 6, 0.57, { wide: 1.1 });
      mantle(S, '#2b2220');
      break;
    }
    case 'knight':
      greatHelm(S, BRIGHT);
      plume(S, 2, W, {}, 1.25);
      hoodCape(S, 0, 0, MAIL, 11, 0.6, 0.9);
      pauldron(S, STEEL);
      greaves(S, STEEL, { thigh: 1 });
      cloak(S, 1, W, 6, 0.42);
      break;
    case 'hero_ysolt': {
      hd = { face: 'f', k: 1.03 };
      const RED = [0.4, 0.085, 0.028];
      head(S, hd);
      hair(S, 'long', hd);
      hair(S, 'braids', hd);
      S.later(() => {
        for (let i = 0; i < S.n; i++)
          if (S.X[i * 4 + 1] === 4) {
            S.X[i * 4 + 1] = 0;
            S.C[i * 4] = RED[0];
            S.C[i * 4 + 1] = RED[1];
            S.C[i * 4 + 2] = RED[2];
          }
      });
      crown(S, '#d3d9dd', 0.772, [0.0455, 0.049, 0.057]);
      if (mid)
        for (const s of [-1, 1])
          for (let i = 0; i < 3; i++)
            S.geo(
              part(
                box(0.004, 0.05 - 0.01 * i, 0.022),
                BRIGHT + '|9',
                [s * (0.047 + 0.003 * i), 0.8 + 0.01 * i, -0.01 - 0.018 * i],
                [-0.5 - 0.2 * i, 0, s * -0.15],
              ),
              1,
              0,
              0,
              { w: () => [1, 0, 0, 0] },
            );
      plate(S, B, BRIGHT);
      pauldron(S, BRIGHT);
      S.use(0, 2, W, 6);
      if (mid) wrap(S, B, 0.5, 0.625, 0.016, { arc: [-0.16, 0.16] });
      cloak(S, 0, '#e9e3d6', 6, 0.58);
      greaves(S, STEEL);
      break;
    }
    case 'hero_bram': {
      head(S, { ...hd, beard: [['long', 0]], hair: 'short', under: 1, k: 1.07 });
      S.later(() => {
        for (let i = 0; i < S.n; i++)
          if (S.X[i * 4 + 1] === 4) {
            S.X[i * 4 + 1] = 0;
            S.C[i * 4] = 0.52;
            S.C[i * 4 + 1] = 0.5;
            S.C[i * 4 + 2] = 0.46;
          }
      });
      S.use(1, 0, '#5a3a22', 5);
      shell(S, { h0: 0.7, off: 0.01 });
      apron(S, B, 0, '#4a2f1b', 5, { y0: 0.2, bib: 1 });
      scarf(S, 2);
      if (mid) {
        S.geo(part(cyl(0.04, 0.04, 0.28, near ? 12 : 6), '#b39363|6', [0, 0.59, -0.115], [0, 0, H - 0.2]), 14);
        strap(S, 0, LEA2, 5, 1);
      }
      break;
    }
    case 'hero_wren':
      head(S, { ...hd, face: 'f', k: 1.03, beard: null, hair: 'long' });
      hoodUp(S, 0, 0, '#3d4a3a');
      quiver(S);
      cloak(S, 0, '#3a4636', 6, 0.42);
      if (mid)
        for (const s of [-1, 0, 1])
          crest(
            S,
            s ? 0 : 2,
            s ? '#e8e2d2' : W,
            0,
            0,
            [
              [0.036, 0.785, -0.01, 0.002],
              [0.048 + s * 0.006, 0.83, -0.03, 0.008, 0.0016],
              [0.056 + s * 0.01, 0.875, -0.06, 0.007, 0.0016],
              [0.06 + s * 0.014, 0.905, -0.1, 0.0008],
            ],
            {},
          );
      break;
    case 'crossbow': {
      head(S, { ...hd, covered: 1 });
      mailCoif(S);
      bowl(S, 0, STEEL, 0.052);
      S.use(1, 2, W, 6);
      if (mid)
        ring(S, [
          [0.757, 0.0445, 0.0485, 0.0565],
          [0.764, 0.045, 0.049, 0.057],
          [0.77, 0.0425, 0.0465, 0.0545],
        ]);
      if (mid) {
        S.geo(part(box(0.045, 0.1, 0.03), LEA2 + '|5', [0.096, 0.415, 0.03], [0, 0.3, -0.06]), 14);
        if (near) for (let i = 0; i < 4; i++) S.geo(part(box(0.005, 0.04, 0.008), '#d9c79a|3', [0.084 + i * 0.008, 0.478, 0.033]), 14);
      }
      const f = free(2),
        W1 = 0.155,
        y0 = 0.205,
        y1 = 0.7,
        z = -0.135,
        K = mid ? 8 : 4,
        at = (i, v, b) => {
          const u = (i / K) * 2 - 1,
            rib = Math.max(0, 1 - Math.abs(u) * 3.2) * 0.028;
          return [u * W1, y0 + (y1 - y0) * v, z - 0.03 * (1 - u * u) - rib + b, (1 - u) / 2, 1 - v];
        };
      for (let i = 0; i < K; i++) f.quad(at(i, 0, 0), at(i, 1, 0), at(i + 1, 1, 0), at(i + 1, 0, 0));
      S.geo(part(f.done(), W + '|5'), 14, 6);
      const G = free(1);
      for (let i = 0; i < K; i++) G.quad(at(i, 0, 0.016), at(i + 1, 0, 0.016), at(i + 1, 1, 0.016), at(i, 1, 0.016));
      S.geo(part(G.done(), WOOD + '|1'), 14);
      if (mid) for (const y of [y0, y1]) S.geo(part(box(W1 * 2.02, 0.014, 0.03), DARK + '|9', [0, y, z - 0.012]), 14);
      break;
    }
    case 'pike':
      head(S, {
        ...hd,
        covered: 1,
        beard: [
          ['mous', BEARD(0, 3)],
          ['short', BEARD(4, 5)],
        ],
      });
      S.use(1, 0, BRIGHT, 9);
      ring(
        S,
        [
          [0.766, 0.044, 0.048, 0.056],
          [0.757, 0.062, 0.082, 0.09],
          [0.761, 0.063, 0.083, 0.091],
          [0.772, 0.045, 0.049, 0.057],
          [0.805, 0.034, 0.04, 0.045],
          [0.826, 0.016, 0.026, 0.028],
          [0.832, 0.0005],
        ],
        { ao: (x, y, z, i, j) => (j < 2 ? 0.6 : 1) },
      );
      if (mid) {
        S.use(1, 0, BRIGHT, 9);
        S.tube(
          [
            [0, 0.79, 0.04, 0.002, 0.004],
            [0, 0.835, 0.02, 0.0025, 0.012],
            [0, 0.845, -0.004, 0.0025, 0.014],
            [0, 0.83, -0.03, 0.0025, 0.012],
            [0, 0.79, -0.052, 0.002, 0.004],
          ],
          4,
          { up: [1, 0, 0], w: () => [1, 0, 0, 0] },
        );
        crest(S, 2, W, 0, 0, [
          [0, 0.79, -0.052, 0.004],
          [0, 0.812, -0.072, 0.01],
          [0, 0.8, -0.102, 0.012],
          [0, 0.77, -0.122, 0.007],
          [0, 0.75, -0.126, 0.001],
        ]);
      }
      plate(S, B, BRIGHT);
      scarf(S, 2);
      S.use(0, 2, W, 6, { fold: 1 });
      wrap(S, B, 0.268, 0.3, 0.004, { rows: 1 });
      break;
    case 'rider':
      head(S, { ...hd, covered: 1 });
      mailCoif(S);
      bowl(S, 0, STEEL, 0.066);
      if (mid) {
        S.use(1, 0, GOLD, 9);
        S.tube(
          [
            [0, 0.815, -0.006, 0.008],
            [0, 0.84, -0.01, 0.005],
          ],
          6,
          { w: () => [1, 0, 0, 0] },
        );
      }
      crest(S, 2, W, 0, 0, [
        [0, 0.838, -0.012, 0.005],
        [0, 0.85, -0.035, 0.011],
        [0, 0.825, -0.07, 0.013],
        [0, 0.77, -0.09, 0.01],
        [0, 0.715, -0.095, 0.002],
      ]);
      cloak(S, 1, W, 6, 0.32);
      S.use(0, 2, W, 6);
      strap(S, 2, W, 6, 1, { w: 0.016 });
      break;
    case 'scout':
      head(S, { ...hd, hair: 'short', under: 2 });
      hoodUp(S, 0, 0, '#4c5636', 6, 1.5);
      cloak(S, 0, '#4a5234', 6, 0.36);
      strap(S, 1, W, 6, -1, { w: 0.014, off: 0.004 });
      if (mid) {
        S.geo(part(new THREE.TorusGeometry(0.036, 0.01, 5, 10, PI * 1.2), '#e4d3ae|0', [-0.095, 0.42, 0.045], [0, 0.6, -0.4]), 14);
      }
      quiver(S, '#5a3f28');
      break;
    case 'sapper':
      head(S, {
        ...hd,
        hair: 'short',
        under: 2,
        beard: [
          ['short', BEARD(0, 3)],
          ['full', BEARD(4, 7)],
        ],
      });
      S.use(1, 0, '#5a3820', 5);
      shell(S, { h0: 0.1, off: 0.0095, open: win(-0.3, 0.72, 1.05), inside: true });
      if (mid) {
        S.use(1, 0, '#8b6a3c', 5);
        ring(S, [
          [0.764, 0.048, 0.052, 0.061],
          [0.771, 0.0485, 0.0525, 0.0615],
          [0.777, 0.0465, 0.0505, 0.0595],
        ]);
      }
      apron(S, B, 0, '#4b3120', 5, { y0: 0.23, bib: 1 });
      scarf(S, 1);
      S.geo(part(cyl(0.042, 0.042, 0.19, near ? 12 : 6), '#80603a|1', [-0.01, 0.56, -0.112], [0, 0, H]), 14);
      if (mid) {
        for (const x of [-0.06, 0.05]) S.geo(part(cyl(0.0445, 0.0445, 0.014, near ? 12 : 6), DARK + '|9', [x, 0.56, -0.112], [0, 0, H]), 14);
        S.geo(part(new THREE.TorusGeometry(0.046, 0.012, 5, 10), '#c6ad7c|2', [0.088, 0.42, -0.035], [0, 0.9, 0]), 14);
        strap(S, 0, LEA2, 5, 1);
      }
      break;
  }
  hold(S, kind);
  if (first) firstPart(S, first, B, help);
  return S.done();
}

function hold(S, kind) {
  const T = tools(S),
    { R, L, staff, tip, socket, blade, hilt, sword, axe, shield, oval, heater, bow, arrow, pennon, near, mid } = T;
  switch (kind) {
    case 'archer':
      bow(0.075, 0.34);
      arrow();
      break;
    case 'bowman':
      bow(0.07, 0.27, '#6a4426');
      arrow(0.33);
      break;
    case 'hero_wren':
      bow(0.085, 0.4, '#8a5a30');
      arrow(0.38);
      break;
    case 'spear':
      R(staff(-0.42, 0.86, 0.0092));
      if (mid) R(socket(0.86));
      R(tip(0.86, 0.135, 0.022));
      pennon(0.8, 0.66, 0.15);
      shield(oval(0.146, 0.225));
      break;
    case 'footman':
      R(staff(-0.42, 0.78, 0.0092));
      if (mid) R(socket(0.78));
      R(tip(0.78, 0.125, 0.021));
      shield(oval(0.18, 0.18));
      break;
    case 'swords':
      sword(0.4, 0.019, 1);
      shield(heater(0.15, 0.385));
      break;
    case 'captain':
      sword(0.42, 0.02, 1.05);
      shield(oval(0.162, 0.162), { rim: GOLD });
      break;
    case 'lord':
      sword(0.47, 0.021, 1.15);
      shield(heater(0.148, 0.375), { rim: GOLD });
      break;
    case 'hero_ysolt':
      sword(0.48, 0.02, 1.15);
      shield(oval(0.17, 0.17), { rim: BRIGHT });
      break;
    case 'redlord':
      blade(0.66, 0.029, '#b9bfc4');
      hilt(1.7);
      if (mid) R(part(cyl(0.01, 0.011, 0.13, 7), LEA2 + '|5', [RX, GY - 0.03, GZ]));
      break;
    case 'raider':
      R(staff(-0.14, 0.33, 0.0105));
      axe(0.28, 1.0);
      shield(oval(0.133, 0.133), { rim: DARK });
      break;
    case 'armoured':
      R(staff(-0.32, 0.56, 0.0115));
      axe(0.5, 1.15);
      R(tip(0.56, 0.12, 0.014));
      R(part(cone(0.014, 0.075, 4), STEEL + '|9', [RX, GY + 0.5, GZ - 0.04], [-H, 0, 0]));
      break;
    case 'mason':
      R(staff(-0.06, 0.17, 0.0095));
      R(part(box(0.034, 0.036, 0.08), STEEL + '|9', [RX, GY + 0.165, GZ]));
      break;
    case 'crew':
      R(staff(-0.08, 0.24, 0.0105));
      R(part(cyl(0.028, 0.028, 0.09, near ? 10 : 5), '#7d5a38|1', [RX, GY + 0.24, GZ], [H, 0, 0]));
      break;
    case 'hero_bram':
      R(staff(-0.24, 0.48, 0.0135));
      R(part(box(0.07, 0.075, 0.165), '#7d858b|9', [RX, GY + 0.48, GZ]));
      if (mid) R(part(box(0.076, 0.03, 0.04), GOLD + '|9', [RX, GY + 0.48, GZ]));
      break;
    case 'digger':
      {
        const nb = near ? 13 : mid ? 8 : 3;
        for (let i = 0; i < nb; i++) {
          const a = i * 2.4,
            r = Math.sqrt(i / nb) * 0.082;
          S.geo(
            part(
              cyl(mid ? 0.014 : 0.04, mid ? 0.018 : 0.045, 0.5 + 0.1 * hash(i), mid ? 5 : 4),
              i % 3 ? '#7c5c38|12' : '#5f6b34|7',
              [(hash(i + 9) - 0.5) * 0.08, 0.6 + Math.sin(a) * r, -0.15 + Math.cos(a) * r],
              [(hash(i + 4) - 0.5) * 0.14, 0, H + (hash(i) - 0.5) * 0.16],
            ),
            13,
            0,
            0,
            { w: () => [0, 0, 0, 0] },
          );
        }
        if (mid)
          for (const s of [-1, 1])
            S.geo(part(cyl(0.098, 0.098, 0.016, 10), '#c6ad7c|2', [s * 0.13, 0.6, -0.15], [0, 0, H]), 13, 0, 0, { w: () => [0, 0, 0, 0] });
      }
      R(staff(-0.24, 0.42, 0.01));
      R(part(box(0.075, 0.105, 0.008), STEEL + '|9', [RX, GY + 0.46, GZ]));
      break;
    case 'guard':
      R(staff(-0.38, 0.7, 0.0115, '#2a1c16'));
      R(tip(0.8, 0.17, 0.016));
      axe(0.72, 1.25);
      shield(
        [
          [-0.146, 0.265],
          [0, 0.31],
          [0.146, 0.265],
          [0.146, -0.195],
          [0, -0.31],
          [-0.146, -0.195],
        ],
        { rim: DARK },
      );
      break;
    case 'knight':
      R(staff(-0.42, 1.05, 0.0125, '#7a5836'));
      R(tip(1.05, 0.125, 0.017));
      if (mid) R(part(cone(0.036, 0.07, near ? 12 : 6), W + '|9', [RX, GY + 0.075, GZ], [PI, 0, 0]), 1);
      pennon(1.02, 0.86, 0.22);
      shield(heater(0.138, 0.35));
      break;
    case 'crossbow': {
      S.geo(part(box(0.02, 0.36, 0.028), '#7d5230|1', [RX, GY + 0.08, GZ]), 11);
      const t = [RX, GY + 0.235, GZ - 0.014],
        m = near ? 5 : mid ? 3 : 2;
      for (const s of [-1, 1]) {
        S.use(11, 0, '#4a5056', 9);
        S.tube(
          Array.from({ length: m + 1 }, (_, i) => {
            const k = i / m;
            return [t[0] + s * 0.15 * k, t[1] - 0.06 * k * k, t[2], (mid ? 0.0085 : 0.014) * (1.25 - 0.6 * k)];
          }),
          near ? 6 : 4,
          { w: () => [1, 1, 0, 0] },
        );
        if (mid) R(rod([t[0] + s * 0.15, t[1] - 0.06, t[2]], [RX, GY + 0.095, GZ - 0.018], 0.0024, '#e6dcc2|3', 3));
      }
      if (near) {
        R(part(new THREE.TorusGeometry(0.022, 0.004, 5, 10), STEEL + '|9', [RX, GY + 0.28, GZ]));
        R(part(box(0.005, 0.005, 0.055), DARK + '|9', [RX, GY - 0.02, GZ + 0.025]));
      }
      break;
    }
    case 'pike':
      R(staff(-0.55, 1.75, mid ? 0.0098 : 0.013, '#8a6440'));
      if (mid) R(socket(1.75, 0.014));
      R(tip(1.76, 0.15, 0.016, BRIGHT));
      break;
    case 'rider': {
      const n0 = S.n;
      R(staff(-0.34, 0.66, 0.0085), 0, 1);
      R(tip(0.66, 0.12, 0.019), 0, 1);
      blade(0.37, 0.018, BRIGHT, 2);
      if (mid) hilt(0.95, GOLD, 2);
      shield(oval(0.122, 0.122));
      break;
    }
    case 'scout':
      blade(0.24, 0.014, BRIGHT);
      hilt(0.75);
      break;
    case 'sapper':
      R(staff(-0.24, 0.32, 0.0098));
      R(part(box(0.082, 0.125, 0.008), '#9aa4ab|9', [RX, GY + 0.385, GZ]));
      L(part(cyl(0.0105, 0.0085, 0.27, near ? 7 : 4), WOOD + '|1', [GX, GY + 0.08, GZ]));
      L(part(cyl(0.02, 0.014, 0.065, mid ? 8 : 4), '#2a211b|0', [GX, GY + 0.225, GZ]));
      break;
    case 'item': {
      const B = (x, y, z, c, p, r) => part(box(x, y, z), c, p, r),
        F = (g, only, role = 0) => g && S.geo(g, 14, role, only);
      R(staff(-0.36, 0.48, 0.0085), 0, 11);
      R(B(0.075, 0.055, 0.007, '#50565b|9', [RX, GY + 0.47, GZ + 0.045], [1.15, 0, 0]), 0, 11);
      R(staff(-0.05, 0.16, 0.0085), 0, 12);
      R(B(0.03, 0.032, 0.075, STEEL + '|9', [RX, GY + 0.155, GZ]), 0, 12);
      R(staff(-0.1, 0.27, 0.0092), 0, 13);
      axe(0.24, 0.78, 13);
      if (mid) {
        F(
          part(
            lathe(
              [
                [0, 0.395],
                [0.07, 0.397],
                [0.092, 0.462],
                [0.087, 0.464],
                [0.07, 0.415],
                [0, 0.42],
              ],
              near ? 14 : 8,
            ),
            '#a07a44|2',
            [0, 0, 0.175],
          ),
          14,
        );
        if (near) F(part(new THREE.TorusGeometry(0.088, 0.006, 5, 14), '#8a6636|2', [0, 0.462, 0.175], [H, 0, 0]), 14);
        for (let i = 0; i < (near ? 9 : 6); i++) {
          const r = i < 6 ? 0.05 : 0.02,
            a = i * 1.05;
          F(
            part(sph(0.0235, near ? 8 : 5, near ? 6 : 3), i % 3 === 1 ? '#a83a24|0' : i % 3 ? '#b98a34|0' : '#7c8c3a|0', [
              Math.sin(a) * r,
              0.452 + (i < 6 ? 0 : 0.016),
              0.175 + Math.cos(a) * r,
            ]),
            14,
          );
        }
      } else F(B(0.16, 0.075, 0.16, '#a07a44|2', [0, 0.43, 0.175]), 14);
      S.use(14, 0, '#b9a57e', 6, { only: 15, fold: 2 });
      S.tube(
        [
          [-0.075, 0.585, -0.155, 0.018],
          [-0.08, 0.625, -0.135, 0.06, 0.05],
          [-0.085, 0.69, -0.05, 0.072, 0.056],
          [-0.085, 0.712, 0.03, 0.06, 0.048],
          [-0.082, 0.69, 0.085, 0.022, 0.018],
        ],
        near ? 12 : mid ? 8 : 4,
        { w: () => [0, 0, 0, 0] },
      );
      for (let i = 0; i < (mid ? 7 : 3); i++)
        F(
          part(
            cone(mid ? 0.028 : 0.045, 0.42, mid ? 5 : 3),
            i % 2 ? '#8f7848|2' : '#7d6838|2',
            [-0.085 - 0.022 * Math.sin(i * 2), 0.69 + 0.012 * (i % 3), 0.02 + 0.02 * Math.cos(i * 2)],
            [H - 0.25 + 0.07 * i, 0, 0.1 * ((i % 3) - 1)],
          ),
          16,
        );
      F(part(cyl(0.043, 0.048, 0.74, near ? 12 : mid ? 8 : 4), '#6d4b2e|12', [-0.092, 0.708, 0.02], [H - 0.06, 0, 0]), 17);
      if (mid) F(part(cyl(0.039, 0.039, 0.746, near ? 12 : 8), '#c79a63|1', [-0.092, 0.708, 0.02], [H - 0.06, 0, 0]), 17);
      const pail = (x, y, z) =>
        part(
          lathe(
            [
              [0, 0.0],
              [0.04, 0.0],
              [0.052, 0.095],
              [0.047, 0.095],
              [0.04, 0.07],
              [0, 0.07],
            ],
            near ? 12 : mid ? 8 : 5,
          ),
          '#7d5533|1',
          [x, y, z],
        );
      R(pail(RX, GY - 0.135, GZ), 0, 18);
      if (near) {
        R(part(new THREE.TorusGeometry(0.047, 0.0025, 4, 10, PI), DARK + '|9', [RX, GY - 0.042, GZ]), 0, 18);
      }
      R(staff(-0.3, 0.46, 0.0078, '#8a6a42'), 0, 19);
      R(part(cone(0.05, 0.17, near ? 10 : 5), '#b79048|2', [RX, GY - 0.36, GZ]), 0, 19);
      F(part(cyl(0.012, 0.012, 0.7, 6), '#8a6a42|1', [0, 0.684, -0.05], [0, 0, H]), 20);
      for (const s of [-1, 1]) {
        F(pail(s * 0.335, 0.245, -0.045), 20);
        if (mid) F(B(0.004, 0.34, 0.004, '#5a4632|1', [s * 0.335, 0.51, -0.045]), 20);
      }
      S.geo(
        part(
          lathe(
            [
              [0, 0.8],
              [0.036, 0.8],
              [0.07, 0.868],
              [0.062, 0.93],
              [0.032, 0.965],
              [0.04, 0.985],
              [0, 0.985],
            ],
            near ? 14 : mid ? 9 : 5,
          ),
          '#86452c|0',
        ),
        1,
        0,
        21,
        { w: () => [1, 0, 0, 0] },
      );
      R(part(cyl(0.022, 0.025, 0.056, near ? 10 : 5), '#8a6238|1', [RX, GY + 0.012, GZ + 0.018]), 0, 22);
      if (mid) R(part(cyl(0.019, 0.019, 0.012, near ? 10 : 5), '#f1e6c8|0', [RX, GY + 0.04, GZ + 0.018]), 0, 22);
      S.use(14, 0, '#e8e0ce', 3, { only: 23, fold: 2 });
      S.grid(
        mid ? 6 : 2,
        mid ? 5 : 2,
        (i, j) => {
          const n = mid ? 6 : 2,
            m = mid ? 5 : 2,
            u = (i / n) * 2 - 1,
            v = j / m;
          return [u * 0.125, 0.3 + 0.15 * v, 0.15 + 0.018 * Math.sin(u * 7) * (1 - v) + 0.012 * v];
        },
        { inside: true, w: () => [0, 0, 0, 0] },
      );
      S.use(14, 0, '#e8e0ce', 3, { only: 23, fold: 2 });
      S.tube(
        [
          [-0.125, 0.452, 0.155, 0.018],
          [0, 0.462, 0.165, 0.024],
          [0.125, 0.452, 0.155, 0.018],
        ],
        mid ? 7 : 4,
        { w: () => [0, 0, 0, 0] },
      );
      break;
    }
  }
}

// ---- better arms from the smithy, worn over the same man: 11 good, 12 best. A thin body gives the surface they lie on
const under = (big = 1.08) => ({
  R: [
    [0.31, 0.099, 0.076, 0.082],
    [0.405, 0.088, 0.071, 0.076],
    [0.44, 0.084, 0.067, 0.071],
    [0.485, 0.079, 0.0635, 0.0595],
    [0.53, 0.088, 0.068, 0.062],
    [0.575, 0.099, 0.073, 0.066],
    [0.61, 0.101, 0.068, 0.066],
    [0.634, 0.0915, 0.0545, 0.06],
    [0.652, 0.063, 0.041, 0.049],
    [0.666, 0.0385, 0.033, 0.037],
  ],
  wave: null,
  nT: N(2),
});
function gear(S, what) {
  const B = { ...under(), nT: N(S.q) },
    T = tools(S),
    mid = S.q > 0;
  if (what === 'arm') {
    S.use(0, 0, STEEL, 9, { only: 11 });
    wrap(S, B, 0.5, 0.6, (t, y) => 0.0125 + 0.004 * Math.exp(-t * t * 8), { arc: [-0.95, 0.95] });
    pauldron(S, STEEL, { only: 11, k: 1.08, elbow: 0 });
    plate(S, { ...B, R: B.R.map((r) => [r[0], r[1] + 0.004, r[2] + 0.005, r[3] + 0.004]) }, BRIGHT, { only: 12, tassets: 0 });
    pauldron(S, BRIGHT, { only: 12, k: 1.18, elbow: 0 });
    if (mid) {
      S.use(0, 0, GOLD, 9, { only: 12 });
      wrap(S, B, 0.545, 0.552, 0.0225, { rows: 1 });
    }
    return;
  }
  const at = (y, s) => {
    T.R(T.tip(y, 0.15 * s, 0.024 * s, BRIGHT), 0, s > 1.2 ? 12 : 11);
    if (mid) T.R(part(box(0.007, 0.01, 0.07 * s), (s > 1.2 ? GOLD : STEEL) + '|9', [RX, GY + y - 0.012, GZ]), 0, s > 1.2 ? 12 : 11);
  };
  if (what === 'spear') {
    at(0.8, 1.15);
    at(0.8, 1.45);
  } else if (what === 'pike') {
    at(1.75, 1.15);
    at(1.75, 1.45);
  } else if (what === 'lance') {
    at(1.03, 1.1);
    at(1.03, 1.4);
  } else if (what === 'sword') {
    T.blade(0.45, 0.0225, BRIGHT, 11);
    T.blade(0.5, 0.026, BRIGHT, 12);
    if (mid) T.hilt(1.3, GOLD, 12);
  } else if (what === 'bow')
    for (const only of [11, 12])
      for (const s of [-1, 1])
        T.L(
          part(box(0.016, only === 12 ? 0.08 : 0.045, 0.016), (only === 12 ? GOLD : DARK) + '|9', [GX, GY + s * 0.2, GZ - 0.03], [s * -0.55, 0, 0]),
          0,
          only,
        );
  else
    for (const only of [11, 12])
      for (const s of [-1, 1])
        T.R(
          part(
            box(only === 12 ? 0.105 : 0.05, 0.016, 0.018),
            (only === 12 ? GOLD : BRIGHT) + '|9',
            [RX + s * 0.078, GY + 0.215, GZ - 0.014],
            [0, 0, s * -0.38],
          ),
          0,
          only,
        );
}
// ---- what the men of each lord wear over everything else, so that you know them before you read the flag
function kit(S, style) {
  const q = S.q,
    mid = q > 0,
    near = q > 1,
    F = (g, limb = 14, only = 0, w) => g && S.geo(g, limb, 0, only, { w: w || (() => (limb === 1 ? [1, 0, 0, 0] : [0, 0, 0, 0])) }),
    B = { ...under(), nT: N(q) };
  if (style === 'fen') {
    const m = near ? 22 : mid ? 13 : 7,
      c = ['#a8955a', '#857f45', '#6d7038'];
    for (let k = 0; k < (near ? 2 : 1); k++)
      for (let i = 0; i < m; i++) {
        const a = ((i + k * 0.5) / m) * 2 * PI,
          r = 0.118 - 0.03 * k;
        F(
          part(
            cone(near ? 0.016 : 0.024, 0.16 + 0.03 * hash(i), mid ? 4 : 3),
            c[(i + k) % 3] + '|2',
            [Math.sin(a) * r, 0.57 + 0.045 * k - 0.02 * (i % 2), Math.cos(a) * r * 0.68],
            [Math.cos(a) * -0.42 + PI, 0, Math.sin(a) * 0.42],
            [1, 1, 0.6],
          ),
        );
      }
    S.use(14, 0, '#7d7a3c', 14);
    S.loft(
      [
        [0.625, 0.092, 0.066, 0.07],
        [0.65, 0.066, 0.054, 0.058],
        [0.672, 0.044, 0.044, 0.05],
      ],
      N(q),
      { w: () => [0, 0, 0, 0], more: 0 },
    );
    brimHat(S, 0, '#a9964f', 14, 0.1, 0.762, 0.085, 1.12);
    for (let i = 0; i < (mid ? 4 : 2); i++)
      (F(part(cyl(0.004, 0.006, 0.4, 4), '#7f8a3a|2', [0.07 - i * 0.025, 0.72, -0.098], [-0.12 + i * 0.03, 0, -0.24 + i * 0.09]), 14),
        F(
          part(
            cyl(0.011, 0.011, 0.07, mid ? 6 : 3),
            '#4a2f1b|2',
            [0.115 - i * 0.036, 0.9 - 0.02 * i, -0.12],
            [-0.12 + i * 0.03, 0, -0.24 + i * 0.09],
          ),
          14,
        ));
  } else if (style === 'crag') {
    mantle(S, '#8d8a86');
    S.use(1, 0, '#6c727a', 9);
    ring(S, [
      [0.676, 0.052, 0.058, 0.06],
      [0.72, 0.055, 0.064, 0.063],
      [0.775, 0.054, 0.062, 0.062],
      [0.805, 0.05, 0.056, 0.058],
      [0.808, 0.0005],
    ]);
    slit(S, 0.7475, 0.0032, [0.0565, 0.0655, 0.063], 0.85);
    if (mid) {
      S.use(1, 0, '#4d525a', 9);
      S.tube(
        [
          [0, 0.68, 0.056, 0.01, 0.003],
          [0, 0.735, 0.0605, 0.009, 0.003],
          [0, 0.8, 0.053, 0.009, 0.003],
        ],
        4,
        { w: () => [1, 0, 0, 0], up: [0, 0, 1] },
      );
    }
    pauldron(S, '#5f656d', { k: 1.3, elbow: 0 });
    S.use(0, 0, '#6c727a', 9);
    wrap(S, B, 0.47, 0.61, 0.0165, { arc: [-0.95, 0.95] });
  } else if (style === 'vale') {
    S.use(1, 0, '#c9a03c', 9);
    ring(S, [
      [0.77, 0.048, 0.052, 0.061],
      [0.777, 0.049, 0.053, 0.062],
      [0.786, 0.0475, 0.0515, 0.06],
    ]);
    for (const s of [-1, 0, 1])
      crest(S, s ? 1 : 2, W, 0, 0, [
        [s * 0.012, 0.8, -0.02, 0.004],
        [s * 0.02, 0.855, -0.036, 0.013, 0.004],
        [s * 0.026, 0.905, -0.075, 0.014, 0.004],
        [s * 0.03, 0.925, -0.12, 0.008, 0.003],
        [s * 0.032, 0.915, -0.145, 0.001],
      ]);
    cloak(S, 1, W, 6, 0.34, { clasp: 0 });
    strap(S, 2, W, 6, 1, { w: 0.017 });
    if (mid) F(part(new THREE.TorusGeometry(0.036, 0.011, 5, 10, PI * 1.2), '#e4d3ae|0', [-0.09, 0.42, 0.055], [0, 0.6, -0.4]));
  } else {
    S.use(1, 0, '#2a2224', 9);
    shell(S, { h0: -0.02, off: 0.0105 });
    if (mid) {
      for (const s of [-1, 1]) F(part(box(0.014, 0.0065, 0.006), '#ff8a2c|0', [s * 0.0165, 0.747, 0.051], [0, s * 0.35, s * 0.2]), 1);
    }
    for (let i = 0; i < (mid ? 5 : 3); i++) {
      const v = i / (mid ? 4 : 2);
      F(
        part(
          cone(0.017, 0.09 + 0.05 * Math.sin(v * PI), mid ? 5 : 4),
          i % 2 ? '#ffb02a|0' : '#ff6a14|0',
          [0, 0.832 + 0.02 * Math.sin(v * PI), 0.038 - 0.09 * v],
          [0.35 - 1.1 * v, 0, 0],
          [0.5, 1, 1],
        ),
        1,
      );
    }
    mantle(S, '#2b2021');
    strap(S, 0, '#5a3020', 5, 1);
    strap(S, 0, '#5a3020', 5, -1);
    F(part(cyl(0.03, 0.026, 0.08, mid ? 8 : 4), '#7a3a1c|0', [0.095, 0.405, -0.035]));
  }
}
