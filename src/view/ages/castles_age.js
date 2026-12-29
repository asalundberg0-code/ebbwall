// Walls, towers and gates of the later ages, on the same lines and at the same height as the old ones, so that every rule of a siege stays as it is.
//   o = { look, h, e or k, model } from pieces.js
//   castle(q, A, o)  dresses a wall, tower or gate with piece.era 1 to 6; false = era 0, the old picture of pieces.js is the right one
//   cap(q, A, o)     the roof of a tower as this land builds it, in the first age
// Two parts everywhere: a body that stretches with the height (drawn 2.6 high) and a crown that does not. Pieces of 2 tiles in length.
import { H, PI, IRON, STEEL, DARK, GRASS, EARTH, GLASS, crown, arc, fence } from '../kits/build_gunpowder.js';
import { put_in } from './works.js';
const T = 2.6,
  CONC = '#a5a296|3',
  CONC2 = '#8d8b80|3',
  BAG = '#b8a577|6',
  PANEL = '#b9bcb6|3',
  SLATE = '#4d565c|9',
  HULL = '#c3c8ca|9',
  HULL2 = '#8f999e|9',
  LINE = '#58d8e8|21',
  WARM = '#ffd98a|21';
const wallOf = (S) => ({ desert: S.plaster, north: S.stone, mountain: S.stone, empire: S.ashlar })[S.id] || S.brick;
// what each age is made of: shaft, foot, trim, floor
const STUFF = [
  null,
  (S) => [S.ashlar, S.stone, S.trim, EARTH],
  (S) => [wallOf(S), S.stone, S.trim, '#8f8778|4'],
  () => [CONC, CONC2, CONC2, '#8d8878|8'],
  () => [PANEL, CONC2, SLATE, '#7d8286|4'],
  () => [SLATE, '#363d42|9', HULL2, '#59636a|9'],
  () => [HULL, HULL2, '#d9b45a|9', '#9aa3a7|9'],
];
// how far the foot stands out: low thick walls against cannon, thin plates later
const FOOT = [0, 0.95, 0.8, 0.66, 0.6, 0.62, 0.72];
const side = (b, pts, m, len = 2) => pts.forEach(([a, c]) => b.poly([[-len / 2, a[1], a[0]], [len / 2, a[1], a[0]], [len / 2, c[1], c[0]], [-len / 2, c[1], c[0]]], m)); // prettier-ignore
const line = (l) => l.slice(1).map((c, i) => [l[i], c]);

function body(e) {
  return (b, S) => {
    const [m, foot, trim] = STUFF[e](S),
      f = FOOT[e];
    // outer face, leaning back; the inner face; both ends
    side(b, line([[f, -1], [f - 0.05, 0.35]]), foot); // prettier-ignore
    side(b, line([[f - 0.05, 0.35], [0.52, T]]), m); // prettier-ignore
    side(b, line([[-0.5, T], [-0.52, -1]]), e < 3 ? S.stone : m); // prettier-ignore
    for (const s of [1, -1]) {
      const p = [[s, -1, f], [s, 0.35, f - 0.05], [s, T, 0.52], [s, T, -0.5], [s, -1, -0.52]]; // prettier-ignore
      b.poly(s > 0 ? [...p] : p.reverse(), m);
    }
    if (e === 1) {
      // earth behind the stone, grown over
      side(b, line([[-0.5, 1.5], [-1.15, -0.6]]), GRASS); // prettier-ignore
      if (!b.far) for (const y of [0.42, 1.55]) b.bar([-1, y, f - 0.03 - (y - 0.35) * 0.17], [1, y, f - 0.03 - (y - 0.35) * 0.17], 0.09, trim);
    }
    if (b.far) return;
    const Z = (y) => f - 0.05 - ((y - 0.35) / (T - 0.35)) * (f - 0.57);
    if (e === 2)
      for (const [w, h, y, c, o] of [[1.25, 1.35, 0.45, S.trim, 0.02], [0.98, 1.18, 0.5, m, 0.035], [0.44, 0.34, 0.85, DARK, 0.05]]) // prettier-ignore
        b.poly(arc(0, y, w, h, y > 0.8 ? 0 : 1).map((p) => [p[0], p[1], Z(p[1]) + o]), c); // prettier-ignore
    if (e === 3) {
      b.poly([[-0.42, 1.1, Z(1.1) + 0.02], [0.42, 1.1, Z(1.1) + 0.02], [0.42, 1.38, Z(1.38) + 0.02], [-0.42, 1.38, Z(1.38) + 0.02]], DARK); // prettier-ignore
      b.box(0, 1.4, Z(1.4) - 0.02, 1.1, 0.12, 0.22, CONC2);
      for (const y of [0.8, 1.9]) b.bar([-1, y, Z(y)], [1, y, Z(y)], 0.03, CONC2);
    }
    if (e === 4) for (const x of [-0.98, 0]) b.bar([x, 0.35, Z(0.35) + 0.01], [x, T, Z(T) + 0.01], 0.09, SLATE);
    if (e === 5)
      (b.bar([-1, 1.75, Z(1.75) + 0.01], [1, 1.75, Z(1.75) + 0.01], 0.06, LINE), b.bar([-0.98, 0.35, Z(0.35)], [-0.98, T, Z(T)], 0.16, '#363d42|9'));
    if (e === 6)
      (b.bar([-1, 0.9, Z(0.9) + 0.01], [1, 0.9, Z(0.9) + 0.01], 0.07, WARM), b.bar([-1, 1.95, Z(1.95) + 0.01], [1, 1.95, Z(1.95) + 0.01], 0.2, S.c1));
  };
}
// the breastwork along the walk; y = 0 is the walk
function rim(b, S, e, len, z = 0.52) {
  const [m, , trim] = STUFF[e](S),
    n = Math.max(1, Math.round(len / 2));
  if (e === 1) {
    b.box(0, -0.16, z + 0.02, len, 0.16, 0.24, trim);
    for (let i = 0; i < n * 2; i++)
      if (i % 2 === 0) b.box(((i + 0.5) / (n * 2) - 0.5) * len, 0, z - 0.12, (len / n / 2) * 1.35, 0.72, 0.4, m, { in: 0.03 });
    b.box(0, 0, z - 0.12, len, 0.38, 0.36, m);
    if (!b.far)
      for (let i = 0; i < n * 2; i++)
        if (i % 2 === 0) b.box(((i + 0.5) / (n * 2) - 0.5) * len, 0.7, z - 0.12, (len / n / 2) * 1.25, 0.1, 0.36, GRASS, { in: 0.08 });
  } else if (e === 2) {
    b.box(0, -0.2, z + 0.03, len, 0.2, 0.2, trim);
    b.box(0, 0, z - 0.1, len, 0.46, 0.3, m);
    b.box(0, 0.46, z - 0.1, len, 0.09, 0.4, trim);
    if (!b.far) for (let i = 0; i < n; i++) b.box(((i + 0.5) / n - 0.5) * len, 0.55, z - 0.1, 0.62, 0.28, 0.3, m, { in: 0.03 });
  } else if (e === 3) {
    b.box(0, 0, z - 0.08, len, 0.34, 0.26, m);
    for (let i = 0; i < n * 2; i++) b.box(((i + 0.5) / (n * 2) - 0.5) * len, 0.32, z - 0.1, (len / n / 2) * 0.94, 0.17, 0.36, BAG, { in: 0.05 });
    if (!b.far)
      for (let i = 0; i < n * 2; i += 2) b.box(((i + 1) / (n * 2) - 0.5) * len, 0.48, z - 0.1, (len / n / 2) * 0.9, 0.16, 0.32, BAG, { in: 0.05 });
  } else if (e === 4) {
    b.box(0, 0, z - 0.06, len, 0.55, 0.14, m);
    b.box(0, 0.55, z - 0.06, len, 0.07, 0.2, SLATE);
    if (!b.far)
      for (const x of [-0.5, 0.5])
        (b.bar([x * len * 0.96, 0.6, z - 0.06], [x * len * 0.96, 1.0, z + 0.16], 0.05, SLATE),
          b.bar([-len / 2, 0.8 + x * 0.3, z + 0.05 + x * 0.12], [len / 2, 0.8 + x * 0.3, z + 0.05 + x * 0.12], 0.025, STEEL));
  } else {
    b.box(0, -0.1, z + 0.01, len, 0.14, 0.2, e > 5 ? trim : HULL2);
    b.box(0, 0.04, z - 0.04, len, 0.5, 0.1, e > 5 ? HULL : SLATE);
    b.box(0, 0.54, z - 0.04, len, 0.06, 0.13, e > 5 ? HULL2 : '#363d42|9');
    b.box(0, 0.44, z + 0.015, len, 0.05, 0.02, e > 5 ? WARM : LINE, { f: 'f' });
  }
}
const top = (e) => (b, S) => {
  const [, , trim, floor] = STUFF[e](S);
  b.box(0, -0.05, 0, 2, 0.05, 1.04, floor, { f: 't' });
  rim(b, S, e, 2);
  b.box(0, -0.06, -0.46, 2, 0.12, 0.1, trim);
  if (e > 1 && !b.far) b.at(0, 0, 0, 0, () => fence(b, [[-1, -0.47], [1, -0.47]], 0.5, e > 4 ? HULL2 : IRON, 1, { p: 0.04, w: 0.03 })); // prettier-ignore
};
// ---- towers: half width 1 (scaled by the shape of the piece); round, or square
const ring = (b, y, pr, n, m, o = {}) => b.lathe(0, y, 0, pr, n, m, { flat: n < 9, ...o });
const shaft = (e, sq) => (b, S) => {
  const [m, foot, trim] = STUFF[e](S),
    n = sq ? 4 : b.far ? 8 : 16,
    k = sq ? Math.SQRT2 : 1,
    f = 1 + (FOOT[e] - 0.5) * 0.55;
  ring(b, 0, [[f * k, -1], [(f - 0.04) * k, 0.35]], n, foot); // prettier-ignore
  ring(b, 0, [[(f - 0.04) * k, 0.35], [k, T]], n, m); // prettier-ignore
  if (b.far) return;
  const at = (i, y) => (sq ? 1 : Math.cos(0.15)) * (f - 0.04 - ((y - 0.35) / (T - 0.35)) * (f - 1.04)) + 0.015;
  for (let i = 0; i < 4; i++)
    b.at(0, 0, 0, i * H, () => {
      if (e < 3)
        for (const y of [0.85, 1.75]) (b.plate(0, y, 0.2, 0.34, trim, at(i, y) + 0.005), b.plate(0, y + 0.03, 0.09, 0.28, DARK, at(i, y) + 0.015));
      else if (e === 3) for (const y of [0.9, 1.8]) b.plate(0, y, 0.72, 0.13, DARK, at(i, y));
      else if (e === 4) b.plate(0, 1.55, 0.8, 0.42, GLASS, at(i, 1.55));
      else for (const x of [-0.45, 0.45]) b.plate(x, 0.6, 0.07, 1.6, e > 5 ? WARM : LINE, at(i, 0.6) - (sq ? 0 : 0.1));
    });
  if (e === 6) ring(b, 1.95, [[k * 1.025, 0], [k * 1.02, 0.16]], n, S.c1); // prettier-ignore
};
const head = (e, sq) => (b, S) => {
  const [m, , trim, floor] = STUFF[e](S),
    n = sq ? 4 : b.far ? 8 : 16,
    k = sq ? Math.SQRT2 : 1,
    r = 1.14 * k,
    i = 0.94 * k,
    h = [0, 0.42, 0.4, 0.34, 0.5, 0.42, 0.42][e];
  ring(b, 0, [[k, -0.34], [r, -0.08], [r, h], [i, h], [i, 0]], n, m); // prettier-ignore
  ring(b, 0, [[k * 1.01, -0.36], [k * 1.05, -0.26]], n, trim); // prettier-ignore
  ring(b, 0, [[i, 0.02], [0, 0.021]], n, floor); // prettier-ignore
  if (e > 4) (ring(b, h - 0.1, [[r * 1.012, 0], [r * 1.012, 0.07]], n, e > 5 ? WARM : LINE), ring(b, h, [[r, 0], [i, 0.03]], n, trim)); // prettier-ignore
  else ring(b, h, [[r * 1.02, 0], [r * 1.02, 0.07], [i, 0.07]], n, e === 1 ? GRASS : trim); // prettier-ignore
  if (b.far) return;
  const c = sq ? 8 : 10;
  if (e < 4)
    for (let j = 0; j < c; j++) {
      if (sq) b.at(0, 0, 0, Math.floor(j / 2) * H, () => b.box(j % 2 ? 0.52 : -0.52, h, 1.04, 0.5, 0.3, 0.2, e === 3 ? BAG : m, { in: 0.03 }));
      else b.at(0, 0, 0, (j / c) * 2 * PI, () => b.box(0, h, 1.04, 0.36, 0.3, 0.2, e === 3 ? BAG : m, { in: 0.03 }));
    }
};
// ---- roofs of towers: a low bell, an iron lantern, a steel hood, glass, a field of light, a dish
const hat = (e, sq) => (b, S) => {
  const n = sq ? 4 : b.far ? 8 : 14,
    k = sq ? Math.SQRT2 : 1,
    m = [0, S.dome, S.dome, '#5b6256|9', SLATE, '#363d42|9', HULL][e];
  if (e < 5)
    for (let i = 0; i < 4; i++)
      b.at(0, 0, 0, i * H + (sq ? PI / 4 : 0), () => b.box(0, 0.1, 0.92 * k, 0.12, 1.3, 0.12, e < 3 ? S.trim : IRON, { f: 'fblr' }));
  const y = 1.4;
  if (e < 3) (ring(b, y, [[1.2 * k, 0], [1.08 * k, 0.12], [0.78 * k, 0.55], [0.34 * k, 0.9], [0.28 * k, 1.1]], n, m, { soft: 1 }), ring(b, y + 1.1, [[0.24, 0], [0.24, 0.4]], 8, GLASS), ring(b, y + 1.5, [[0.36, 0], [0, 0.55]], 8, m)); // prettier-ignore
  else if (e === 3) ring(b, y, [[1.25 * k, 0], [1.15 * k, 0.12], [0, 0.42]], n, m); // prettier-ignore
  else if (e === 4) (ring(b, 0.55, [[0.9 * k, 0], [1.0 * k, 0.85]], n, GLASS), ring(b, y, [[1.22 * k, 0], [1.22 * k, 0.14], [0, 0.2]], n, m)); // prettier-ignore
  else if (e === 5) (ring(b, 0.4, [[0.55, 0], [0.42, 1.2], [0.16, 1.7], [0.05, 2.9], [0, 2.9]], b.far ? 6 : 10, HULL2, { flat: false }), ring(b, 1.7, [[0.8, 0], [0.86, 0.06], [0.8, 0.12]], b.far ? 8 : 16, LINE)); // prettier-ignore
  else (ring(b, 0.35, [[0.95, 0], [0.9, 0.45], [0.62, 0.85], [0, 1.05]], b.far ? 8 : 16, HULL, { flat: false }), ring(b, 0.42, [[0.97, 0], [0.96, 0.14]], b.far ? 8 : 16, WARM)); // prettier-ignore
  if (e < 5) b.light(0, 1, 0, 0.8);
};
// ---- gates: 4 wide, the way through as wide and high as the old one, so the leaves and the bridge fit
const door_way = (e) => (b, S) => {
  const [m, foot, trim] = STUFF[e](S),
    d = 2.2,
    h = 3.2;
  for (const s of [-1, 1]) {
    b.box(s * 1.5, -1, 0, 1.06, h + 1, d, m, { f: 'fblr' });
    b.box(s * 1.52, -1, 0, 1.16, 1.45, d + 0.16, foot);
  }
  b.box(0, 2.3, 0, 1.98, h - 2.3, d, m, { f: 'fbu' });
  for (const [z, q] of [
    [d / 2, 0],
    [-d / 2, PI],
  ])
    // prettier-ignore
    b.at(0, 0, z, q, () => {
      if (e < 3) {
        // the round of the arch
        for (const s of [-1, 1]) b.poly((s > 0 ? [[0.97, 1.45], [0.97, 2.32], [0, 2.32], [0.5, 2.27], [0.84, 1.94]] : [[-0.97, 1.45], [-0.84, 1.94], [-0.5, 2.27], [0, 2.32], [-0.97, 2.32]]).map((p) => [...p, 0]), m); // prettier-ignore
        if (!b.far) for (let i = 0; i < 9; i++) { const t = ((i + 0.5) / 9) * PI; b.at(0, 0, 0, 0, () => b.box(Math.cos(t) * 1.08, 1.45 + Math.sin(t) * 1.0 - 0.12, 0.03, 0.26, 0.26, 0.12, trim)); } // prettier-ignore
        if (!b.far) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.box(s * 1.1, 0.06 + i * 0.36, 0.03, i % 2 ? 0.26 : 0.34, 0.28, 0.1, trim);
      } else {
        for (const s of [-1, 1]) b.box(s * 1.05, 0, 0.03, 0.14, 2.34, 0.1, trim);
        b.box(0, 2.3, 0.03, 2.24, 0.14, 0.12, trim);
        if (e < 5) for (const x of [-0.8, -0.27, 0.27, 0.8]) b.box(x, 2.44, 0.04, 0.27, 0.12, 0.06, x * 4 % 2 > 0 ? '#e0b030|0' : DARK);
        else b.box(0, 2.5, 0.05, 1.9, 0.07, 0.05, e > 5 ? WARM : LINE);
      }
      b.box(0, h - 0.5, 0.05, 4.06, 0.13, 0.14, trim);
      b.plate(0, 2.55, 0.42, 0.5, S.c1, 0.09);
      b.light(0, 2.1, 0.3, 0.6);
    });
};
const lid = (e) => (b, S) => {
  const [, , , floor] = STUFF[e](S);
  b.box(0, -0.02, 0, 4.1, 0.04, 2.3, floor, { f: 't' });
  for (const [z, q] of [[1.1, 0], [-1.1, PI]]) b.at(0, 0, z, q, () => rim(b, S, e, 4.1, 0.1)); // prettier-ignore
  for (const q of [H, -H]) b.at(q > 0 ? 2.05 : -2.05, 0, 0, q, () => rim(b, S, e, 2.2, 0.02));
};
const butt = (e) => (b, S) => {
  const [m, foot, trim] = STUFF[e](S),
    f = FOOT[e];
  b.box(0, -1, f - 0.12, 0.5, 1.5, 0.5, foot);
  b.poly([[-0.2, 0.4, f + 0.12], [0.2, 0.4, f + 0.12], [0.2, T - 0.3, 0.6], [-0.2, T - 0.3, 0.6]], m); // prettier-ignore
  for (const s of [1, -1]) { const p = [[s * 0.2, 0.4, f + 0.12], [s * 0.2, 0.4, 0.4], [s * 0.2, T - 0.3, 0.4], [s * 0.2, T - 0.3, 0.6]]; b.poly(s > 0 ? p : p.reverse(), m); } // prettier-ignore
  b.box(0, T - 0.34, 0.45, 0.5, 0.16, 0.42, trim);
};
const belt = (e, sq) => (b, S) => {
  const [m, , trim] = STUFF[e](S),
    k = sq ? Math.SQRT2 : 1;
  ring(b, 0, [[k, -0.2], [k * 1.13, 0], [k * 1.13, 0.22], [k, 0.34]], sq ? 4 : b.far ? 8 : 16, e > 3 ? trim : m); // prettier-ignore
};
const K = {};
for (let e = 1; e < 7; e++) {
  K['cw_wall' + e] = ['Wall', 'wall', [2, 2, 2.6], body(e)];
  K['cw_top' + e] = ['Wall walk', 'wall', [2, 1.2, 1], top(e)];
  K['cw_gate' + e] = ['Gate', 'wall', [4, 2.4, 3.2], door_way(e)];
  K['cw_lid' + e] = ['Gate top', 'wall', [4, 2.4, 1], lid(e)];
  K['cw_butt' + e] = ['Buttress', 'wall', [0.5, 2, 2.6], butt(e)];
  for (const sq of [0, 1]) {
    K[`cw_band${e}${sq}`] = ['Tower band', 'wall', [2.3, 2.3, 0.4], belt(e, sq)];
    K[`cw_shaft${e}${sq}`] = ['Tower', 'wall', [2, 2, 2.6], shaft(e, sq)];
    K[`cw_head${e}${sq}`] = ['Tower top', 'wall', [2.3, 2.3, 1], head(e, sq)];
    K[`cw_hat${e}${sq}`] = ['Tower roof', 'wall', [2.4, 2.4, 3], hat(e, sq)];
  }
}
// the roofs of the first age, half width 1
for (const sq of [0, 1])
  K['cw_cap0' + sq] = [
    'Tower roof',
    'wall',
    [2.4, 2.4, 4],
    (b, S) => crown(b, S, 0, 0, 0, 1.06, { n: sq ? 4 : b.far ? 8 : 12, cornice: 0, k: 0.78, m: S.roof }),
  ];
put_in(K);

export function castle(q, A, o) {
  const e = Math.min(6, q.era || 0),
    { look, h, model } = o,
    lv = q.level || 1;
  if (!e || q.dead) return false;
  const M = (id) => model(id, look, 0);
  if (q.kind === 'wall') {
    if (q.mat === 'wood') return false;
    const n = Math.max(1, Math.round(q.w / 2)),
      k = q.w / n / 2;
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * q.w;
      A(M('cw_wall' + e), x, 0, 0, 0, k * 1.01, h / T, 1);
      A(M('cw_top' + e), x, h, 0, 0, k, 1, 1);
      // a better wall stands on buttresses: one in two pieces, then at each
      if (lv > 1 && (lv > 2 || i % 2 === 0) && n > 1) A(M('cw_butt' + e), x - k, 0, 0, 0, 1, h / T, 1);
    }
    return true;
  }
  if (q.kind === 'tower') {
    const s = q.shape === 'square' || q.shape === 'wide' ? 1 : 0,
      r = o.e;
    A(M(`cw_shaft${e}${s}`), 0, 0, 0, 0, r, h / T, r);
    A(M(`cw_head${e}${s}`), 0, h, 0, 0, r, 1, r);
    for (let i = 1; i < lv; i++) A(M(`cw_band${e}${s}`), 0, h * (i > 1 ? 0.32 : 0.66), 0, 0, r, 1, r);
    if (q.roof !== 'open' && q.roof !== 'hoarding') A(M(`cw_hat${e}${s}`), 0, h, 0, 0, r, 1, r);
    return true;
  }
  if (q.kind === 'gate') {
    A(M('cw_gate' + e), 0, 0, 0, 0, o.k, h / 3.2, q.d / 2.2);
    A(M('cw_lid' + e), 0, h, 0, 0, o.k, 1, q.d / 2.2);
    return true;
  }
  return false;
}
export function cap(q, A, { look, e, h, model }) {
  if (!look.region || !look.folk || (q.roof !== 'cone' && q.roof !== 'pyramid')) return false;
  const s = q.shape === 'square' || q.shape === 'wide' ? 1 : 0;
  A(model('cw_cap0' + s, look, 0), 0, h + 0.55, 0, 0, e + 0.12, e, e + 0.12);
  return true;
}
// where the flag of a tower of era 1 to 6 stands on its roof
export const hatTip = (q) => (q.roof === 'hoarding' ? 0.1 : [0, 3.0, 3.0, 1.7, 1.5, 3.1, 1.3][Math.min(6, q.era)]);
