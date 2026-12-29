// The buildings of a city: shapes made by code, and which of them a piece shows. Levels 1 hut, 2 timber house, 3 stone house. Many looks of each, plus things in the yard, so that no street looks copied.
import * as THREE from 'three';
import { G, ST, RK, TI, RF, CL, CL2, X, IR, DK, GL, b, b0, auto, prism, jr, rn, lat, arch, slot } from './kit.js';
import { arts } from './arts.js';
import { part, house, bx, cy, lie, rod, put, turn, lathe, win, door, chimney, C, orb, building, millSails } from './models.js';
import { food, year, age } from './food.js';
import { levels } from './levels.js';
import { wonder_kind, wonder_look } from './wonders.js';
import { scriptorium } from './scriptorium.js';
const PI = Math.PI,
  H = PI / 2,
  box = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl = (a, b, h, n = 8, o) => new THREE.CylinderGeometry(a, b, h, n, 1, o),
  con = (r, h, n) => new THREE.ConeGeometry(r, h, n),
  hsh = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
// a finished model of the first game, made larger, its roofs and timber coloured by the owner. wash = walls take the house's own colour
function old(type, lv, v, k, wash, dy = 0) {
  const g = building(type, lv, v).clone();
  for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'mt'].includes(a)) g.deleteAttribute(a);
  g.scale(k, k, k);
  g.translate(0, dy, 0);
  const U = g.attributes.uv.array,
    m = g.attributes.mt.array,
    c = g.attributes.color.array,
    n = m.length,
    sl = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    if (m[i] !== 11) {
      U[i * 2] *= k;
      U[i * 2 + 1] *= k;
    }
    const L = c[i * 3] * 0.3 + c[i * 3 + 1] * 0.59 + c[i * 3 + 2] * 0.11;
    let s = 0,
      q = 1;
    if (m[i] === 5 || m[i] === 2) {
      s = 3;
      q = Math.min(1.2, Math.max(0.75, L / 0.25));
    } else if (m[i] === 3 && wash) {
      s = 4;
      q = 1;
    }
    if (s) {
      sl[i * 3 + 2] = s;
      for (let j = 0; j < 3; j++) c[i * 3 + j] = q;
    }
  }
  g.setAttribute('sl', new THREE.BufferAttribute(sl, 3));
  return [g];
}
const wash = (l) => {
  for (const g of l) {
    const m = g.attributes.mt.array[0];
    if (m === 3) {
      const s = g.attributes.sl.array,
        c = g.attributes.color.array;
      for (let i = 0; i < s.length; i += 3) s[i + 2] = 4;
      c.fill(1);
    }
  }
  return l;
};
const W = '#f1ece0|3',
  SW = '#b8ae98|4',
  SG = '#a9a294|4',
  SD = '#8f897d|4',
  RT = '#a5583c|5',
  TH = '#b59355|2',
  SH = '#7a4a2c|1';
// ---- timber houses: a narrow ground floor, a wider one on beam ends above it
const timber = (v) => {
  const o = [
      { w: 2.1, d: 2.2, h1: 0.95, h2: 0.85, rh: 1.25, turn: 0, dor: 0, ch: [0.72, -0.6] },
      { w: 1.9, d: 2.3, h1: 0.95, h2: 0.8, rh: 1.15, turn: 1, dor: 1, ch: [-0.7, -0.5] },
      { w: 2.35, d: 1.9, h1: 0.9, h2: 0.7, rh: 1.05, turn: 1, dor: 2, ch: [0.8, -0.35], lean: 1 },
      { w: 1.75, d: 2.4, h1: 1.0, h2: 1.05, rh: 1.35, turn: 0, dor: 0, ch: [-0.58, -0.7], oriel: 1 },
      { w: 2.0, d: 2.1, h1: 0.95, h2: 0.8, rh: 1.3, turn: 0, dor: 0, ch: [0.6, -0.6], wing: 1 },
    ][v],
    a = [],
    { w, d, h1, h2, rh } = o,
    z0 = -0.08,
    f = z0 + d / 2;
  a.push(bx(w - 0.02, h1, d - 0.02, o.lean || v === 3 ? SW : W, 0, 0, z0), bx(w + 0.1, 0.26, d + 0.1, SW, 0, -0.1, z0));
  for (const s of [-1, 1]) {
    a.push(bx(0.11, h1, 0.11, C.beam, s * (w / 2 - 0.03), 0, f - 0.03), bx(0.11, h1, 0.11, C.beam, s * (w / 2 - 0.03), 0, z0 - d / 2 + 0.03));
    if (v !== 3) for (const z of [-0.5, 0.1]) a.push(bx(0.05, h1, 0.08, C.beam, (s * w) / 2, 0, z0 + z));
  }
  if (v !== 3) a.push(bx(w, 0.08, 0.05, C.beam, 0, 0.42, f));
  const n = Math.round(w / 0.34);
  for (let i = 0; i < n; i++)
    for (const z of [f + 0.05, z0 - d / 2 - 0.05]) a.push(bx(0.09, 0.09, 0.26, C.beam, ((i + 0.5) * w) / n - w / 2, h1 - 0.09, z));
  a.push(bx(w + 0.24, 0.09, d + 0.24, C.beam, 0, h1, z0));
  const W2 = o.turn ? d + 0.2 : w + 0.2,
    D2 = o.turn ? w + 0.2 : d + 0.2;
  put(a, house({ w: W2, h: h2, d: D2, rh, wall: W, roof: RT, foot: 0, posts: 5, ov: 0.2, oz: 0.18, sag: 0.06 }), 0, h1 + 0.09, z0, o.turn ? H : 0);
  const F = f + 0.12,
    y2 = h1 + 0.09 + h2 * 0.3;
  const dx = [-0.45, 0.5, 0.45, 0.32, -0.35][v];
  door(a, dx, 0, f + 0.01, { w: 0.42, h: 0.72, c: [SH, '#3f6a5c|1', '#6d3b2c|1', '#41506b|1', '#7a5a34|1'][v] });
  win(a, -dx * 1.0, 0.42, f + 0.01, { w: 0.34, h: 0.34, glow: 1, shut: ['#3f6a5c|1', '#8a4a34|1', '#4f6a46|1', '#8a6a34|1', '#55607a|1'][v] });
  const m = o.w > 2.2 ? 3 : 2;
  for (let i = 0; i < m; i++) win(a, (i - (m - 1) / 2) * (w * 0.46), y2, F, { w: 0.3, h: 0.36, glow: 1, shut: i % 2 ? 0 : SH });
  if (!o.turn) {
    win(a, 0, h1 + h2 + 0.34, F, { w: 0.24, h: 0.3, glow: 1 });
  }
  for (const s of [-1, 1]) {
    win(a, s * (w / 2 + 0.01), 0.44, z0 + 0.45, { w: 0.26, h: 0.3, glow: 1 }, s * H);
    for (const z of [-0.45, 0.35]) win(a, s * (w / 2 + 0.12), y2, z0 + z, { w: 0.26, h: 0.34, glow: 1 }, s * H);
  }
  win(a, 0.2, y2, z0 - d / 2 - 0.12, { w: 0.3, h: 0.32, glow: 1 }, PI);
  if (o.dor)
    for (const x of o.dor > 1 ? [-0.55, 0.55] : [0]) {
      const y = h1 + h2 + 0.22;
      put(a, house({ w: 0.56, h: 0.34, d: 0.8, rh: 0.36, wall: W, roof: RT, foot: 0, frame: 0, ov: 0.09, oz: 0.08, sag: 0.01 }), x, y, z0 + w * 0.3);
      win(a, x, y + 0.05, z0 + w * 0.3 + 0.41, { w: 0.24, h: 0.24, glow: 1 });
    }
  if (o.lean) {
    a.push(bx(0.7, 0.72, 1.3, C.wood, -w / 2 - 0.32, 0, -0.35), part(box(0.95, 0.09, 1.55), RT, [-w / 2 - 0.38, 0.94, -0.35], [0, 0, 0.42]));
    door(a, -w / 2 - 0.34, 0, 0.31, { w: 0.32, h: 0.56, c: SH });
  }
  if (o.oriel) {
    a.push(
      bx(0.72, 0.62, 0.26, W, 0, h1 + 0.24, F + 0.1),
      bx(0.8, 0.08, 0.32, C.beam, 0, h1 + 0.18, F + 0.1),
      part(box(0.86, 0.07, 0.44), RT, [0, h1 + 0.96, F + 0.12], [0.5, 0, 0]),
    );
    win(a, 0, h1 + 0.36, F + 0.24, { w: 0.44, h: 0.36, glow: 1 });
  }
  if (o.wing) put(a, house({ w: 0.9, h: 0.75, d: 1.3, rh: 0.6, wall: W, roof: RT, foot: SW, posts: 3, ov: 0.12, oz: 0.1 }), 0.75, 0, 0.25, H);
  chimney(a, o.ch[0], o.ch[1], h1 + 0.3, h1 + h2 + rh * 0.92 + 0.55, 0.26, v % 2 ? '#a5583c|4' : SW);
  return wash(auto(a));
};
// ---- stone houses of the well-to-do
const stoneH = (v) => {
  const o = [
      { w: 2.2, d: 2.2, h: 2.1, rh: 1.3, step: 1, s: SW },
      { w: 2.5, d: 2.0, h: 1.9, rh: 1.05, turn: 1, dor: 2, s: '#c2b393|4' },
      { w: 1.9, d: 2.4, h: 2.7, rh: 1.35, step: 0, s: SG, tur: 1 },
      { w: 2.4, d: 2.2, h: 2.2, rh: 1.1, turn: 1, dor: 1, s: SW, arc: 1 },
      { w: 2.1, d: 2.3, h: 2.3, rh: 1.4, s: '#b9a98c|4', mix: 1 },
    ][v],
    a = [],
    { w, d, h, rh, s } = o,
    z0 = -0.06,
    f = z0 + d / 2,
    h1 = 1.05;
  if (o.mix) {
    a.push(bx(w, h1, d, s, 0, 0, z0));
    put(a, house({ w: w + 0.12, h: h - h1, d: d + 0.12, rh, wall: W, roof: RT, foot: 0, posts: 5, ov: 0.18, oz: 0.16 }), 0, h1, z0);
  } else
    put(
      a,
      house({
        w: o.turn ? d : w,
        h,
        d: o.turn ? w : d,
        rh,
        wall: s,
        roof: RT,
        foot: 0,
        frame: 0,
        ov: o.step ? 0.06 : 0.16,
        oz: o.step ? -0.06 : 0.14,
        sag: 0.03,
      }),
      0,
      0,
      z0,
      o.turn ? H : 0,
    );
  a.push(bx(w + 0.14, 0.34, d + 0.14, SD, 0, -0.1, z0), bx(w + 0.08, 0.09, d + 0.08, '#cfc4aa|4', 0, h1, z0));
  for (const x of [-1, 1])
    for (const z of [f, z0 - d / 2])
      for (let i = 0; i < (o.mix ? 4 : Math.floor(h / 0.27)); i++)
        a.push(bx(i % 2 ? 0.32 : 0.2, 0.22, 0.08, '#cfc4aa|4', x * (w / 2 - (i % 2 ? 0.12 : 0.06)), 0.24 + i * 0.27, z));
  if (o.step)
    for (const z of [f - 0.02, z0 - d / 2 + 0.02])
      for (let i = 0; i < 5; i++) {
        const t = (i + 1) / 5;
        a.push(
          bx((w + 0.18) * (1 - t) + 0.34, rh / 5 + 0.04, 0.24, s, 0, h + (rh * i) / 5 - 0.02, z),
          ...[-1, 1].map((k) => bx(0.3, 0.06, 0.32, '#cfc4aa|4', k * (((w + 0.18) * (1 - t)) / 2 + 0.06), h + (rh * (i + 1)) / 5, z)),
        );
      }
  const dx = [0, -0.6, 0.42, 0.0, -0.4][v];
  if (o.arc)
    for (const x of [-0.72, 0, 0.72]) {
      a.push(
        part(arch(0.52, 0.86, 0.08, 8), x ? '#ffc65a|11' : DK, [x, 0.02, f - 0.03]),
        part(arch(0.64, 0.94, 0.05, 8), '#cfc4aa|4', [x, 0, f - 0.035]),
      );
    }
  else {
    a.push(
      part(arch(0.66, 0.98, 0.08, 10), '#cfc4aa|4', [dx, 0, f - 0.03]),
      part(arch(0.46, 0.84, 0.1, 10), ['#5a2f22|1', '#2f4a5a|1', '#4a5a34|1'][v % 3], [dx, 0.02, f - 0.02]),
    );
    for (const x of dx ? [-dx] : [-0.7, 0.7]) win(a, x, 0.4, f + 0.01, { w: 0.32, h: 0.42, glow: 1, shut: v % 2 ? 0 : '#4f6a5c|1' });
  }
  a.push(bx(0.8, 0.1, 0.34, SD, o.arc ? 0 : dx, -0.02, f + 0.16));
  const n = o.w > 2.3 ? 4 : 3;
  for (let i = 0; i < n; i++) {
    const x = ((i - (n - 1) / 2) * (w - 0.5)) / (n - 1);
    win(a, x, h1 + 0.3, f + (o.mix ? 0.07 : 0.01), {
      w: 0.26,
      h: 0.46,
      glow: 1,
      shut: i % 2 ? 0 : ['#8a4a34|1', '#4f6a5c|1', '#41506b|1', '#7a5a34|1', '#6d3b2c|1'][v],
    });
    if (h > 2.5) win(a, x * 0.8, h1 + 1.05, f + 0.01, { w: 0.22, h: 0.36, glow: 1 });
  }
  if (!o.turn) win(a, 0, h + 0.28, f + (o.mix ? 0.07 : 0.02), { w: 0.26, h: 0.4, glow: 1 });
  for (const k of [-1, 1])
    for (const z of [-0.5, 0.4])
      for (const y of [0.42, h1 + 0.3]) win(a, k * (w / 2 + (o.mix && y > 1 ? 0.07 : 0.01)), y, z0 + z, { w: 0.24, h: 0.38, glow: 1 }, k * H);
  win(a, 0, h1 + 0.3, z0 - d / 2 - (o.mix ? 0.07 : 0.01), { w: 0.3, h: 0.4, glow: 1 }, PI);
  if (o.dor)
    for (const x of o.dor > 1 ? [-0.66, 0.66] : [0]) {
      put(
        a,
        house({ w: 0.54, h: 0.4, d: 0.8, rh: 0.38, wall: s, roof: RT, foot: 0, frame: 0, ov: 0.08, oz: 0.08, sag: 0 }),
        x,
        h + 0.1,
        z0 + d * 0.27,
      );
      win(a, x, h + 0.18, z0 + d * 0.27 + 0.41, { w: 0.24, h: 0.28, glow: 1 });
    }
  if (o.tur) {
    a.push(
      part(
        lathe(
          [
            [0.0, 1.0],
            [0.3, 1.35],
            [0.42, 1.7],
            [0.42, h + 0.5],
            [0.5, h + 0.56],
          ],
          12,
        ),
        s,
        [-w / 2 + 0.05, 0, f - 0.05],
      ),
      part(
        lathe(
          [
            [0.58, h + 0.5],
            [0.36, h + 1.0],
            [0.12, h + 1.7],
            [0, h + 1.95],
          ],
          12,
        ),
        RT,
        [-w / 2 + 0.05, 0, f - 0.05],
      ),
    );
    for (const q of [-0.6, 0.5]) win(a, -w / 2 + 0.05 + Math.sin(q) * 0.41, 2.0, f - 0.05 + Math.cos(q) * 0.41, { w: 0.18, h: 0.4, glow: 1 }, q);
  }
  chimney(a, w / 2 - 0.32, z0 - 0.5, h - 0.2, h + rh * 0.9 + 0.55, 0.28, s);
  if (v % 2) chimney(a, -w / 2 + 0.32, z0 - 0.4, h - 0.2, h + rh * 0.9 + 0.45, 0.26, s);
  return wash(auto(a));
};
const hut = () => {
  const a = [
    part(
      lathe(
        [
          [1.0, -0.1],
          [0.98, 0.1],
          [0.96, 0.72],
        ],
        14,
      ),
      '#c9ae82|3',
    ),
    part(
      lathe(
        [
          [1.22, 0.62],
          [1.16, 0.7],
          [0.72, 1.25],
          [0.26, 1.72],
          [0, 1.86],
        ],
        14,
      ),
      TH,
    ),
  ];
  for (let i = 0; i < 9; i++) {
    const q = (i / 9) * 6.28 + 0.35;
    a.push(rod([Math.sin(q) * 0.98, 0, Math.cos(q) * 0.98], [Math.sin(q) * 0.98, 0.72, Math.cos(q) * 0.98], 0.06, C.beam));
  }
  door(a, 0, 0, 0.98, { w: 0.38, h: 0.62, c: SH });
  win(a, 0.98, 0.34, 0, { w: 0.2, h: 0.2, glow: 1 }, H);
  win(a, -0.98, 0.34, 0, { w: 0.2, h: 0.2, glow: 1 }, -H);
  return auto(a);
};
const longhut = () => {
  const a = house({ w: 1.55, h: 0.62, d: 2.5, rh: 1.05, wall: '#c4a87a|3', roof: TH, ov: 0.3, oz: 0.22, sag: 0.12, posts: 5 }),
    B = [];
  put(B, a, 0, 0, -0.1, H);
  door(B, -0.3, 0, 0.7, { w: 0.38, h: 0.56, c: SH });
  win(B, 0.55, 0.26, 0.7, { w: 0.24, h: 0.22, glow: 1 });
  return auto(B);
};
const barrel = (x, y, z, s = 1) => [
  part(
    lathe(
      [
        [0.13 * s, 0],
        [0.17 * s, 0.12 * s],
        [0.17 * s, 0.26 * s],
        [0.13 * s, 0.38 * s],
        [0, 0.38 * s],
      ],
      9,
    ),
    C.wood,
    [x, y, z],
  ),
  part(cyl(0.172 * s, 0.172 * s, 0.03 * s, 9), IR, [x, y + 0.1 * s, z]),
  part(cyl(0.172 * s, 0.172 * s, 0.03 * s, 9), IR, [x, y + 0.28 * s, z]),
];
const crate = (x, y, z, s = 0.36) => [bx(s, s * 0.8, s, C.wood, x, y, z, jr(0.5)), bx(s * 1.04, s * 0.1, s * 1.04, C.beam, x, y + s * 0.7, z)];
const wheel = (x, y, z, r, ax = 0) => {
  const l = [part(new THREE.TorusGeometry(r, 0.03, 5, 14), C.beam), part(cyl(0.05, 0.05, 0.12, 7), C.beam, [0, 0, 0], [H, 0, 0])];
  for (let i = 0; i < 4; i++) l.push(part(box(0.03, r * 2, 0.03), C.wood, [0, 0, 0], [0, 0, (i * PI) / 4]));
  if (ax) turn(l, 0, H);
  return l.map((g) => g.translate(x, y, z));
};
const lamp = (x, y, z) => [part(box(0.1, 0.15, 0.1), GL, [x, y, z]), part(con(0.09, 0.09, 4), IR, [x, y + 0.12, z], [0, PI / 4, 0])];
const sack = (x, y, z, c = '#cdb98c|6') => orb(0.15, c, x, y + 0.11, z, [1, 0.95, 0.85], 7, 5);
Object.assign(G, {
  hut0: () => old('cottage', 1, 0, 1.72, 1),
  hut1: () => old('cottage', 1, 1, 1.72, 1),
  hut2: () => old('cottage', 1, 2, 1.72, 1),
  hut3: () => hut(),
  hut4: () => longhut(),
  tim0: () => timber(0),
  tim1: () => timber(1),
  tim2: () => timber(2),
  tim3: () => timber(3),
  tim4: () => timber(4),
  tim5: () => old('cottage', 2, 0, 1.72, 1),
  tim6: () => old('cottage', 2, 1, 1.72, 1),
  tim7: () => old('cottage', 2, 2, 1.72, 1),
  sto0: () => stoneH(0),
  sto1: () => stoneH(1),
  sto2: () => stoneH(2),
  sto3: () => stoneH(3),
  sto4: () => stoneH(4),
  sto5: () => old('cottage', 3, 0, 1.72, 1),
  sto6: () => old('cottage', 3, 1, 1.72, 1),
  sto7: () => old('cottage', 3, 2, 1.72, 1),
  c_mill: () => [
    ST(
      lathe(
        [
          [1.42, -0.6],
          [1.36, 0.1],
          [1.22, 0.95],
          [1.3, 0.98],
          [1.3, 1.08],
          [1.18, 1.1],
        ],
        16,
      ),
      1,
    ),
    ...old('mill', 1, 0, 1.62, 0, 1.0),
    TI(box(0.5, 0.12, 1.1), 0.9, [0, 0.98, 1.3]),
  ],
  c_sails: () => {
    const g = millSails().clone();
    for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'mt'].includes(a)) g.deleteAttribute(a);
    g.scale(1.75, 1.75, 1.75);
    g.rotateY(H);
    return [slot(g, 0)];
  },
  c_wood: () => [
    ...old('wood', 1, 0, 1.62, 0).map((g) => g.translate(-0.35, 0, 0)),
    ...[0, 1, 2, 3, 4, 5].map((i) =>
      TI(
        cyl(0.13, 0.14, 2.0, 8),
        0.85 + 0.1 * (i % 3),
        [1.45 + (i % 3) * 0.27 - (i > 2 ? -0.13 : 0) * (i < 5 ? 1 : 2) - 0.3, 0.14 + (i > 2 ? 0.23 : 0) + (i > 4 ? 0.0 : 0), -0.1],
        [H, 0, 0],
      ),
    ),
  ],
  c_quarry: () => {
    const a = old('quarry', 1, 0, 1.9, 0).map((g) => g.translate(0.5, 0, 0.05));
    const big = (x, z, s, h) => {
      const g = box(s, h, s * 0.8),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++)
        p.setXYZ(
          i,
          p.getX(i) * (0.85 + 0.3 * hsh(p.getX(i) * 3 + x, p.getY(i) * 5)),
          p.getY(i),
          p.getZ(i) * (0.85 + 0.3 * hsh(p.getZ(i) * 3 + z, p.getY(i) * 7)),
        );
      a.push(RK(g, 0.62 + rn() * 0.2, [x, h / 2 - 0.2, z], [0, jr(0.3), 0]));
    };
    big(-1.6, -1.2, 1.3, 1.7);
    big(-0.8, -1.5, 1.2, 1.25);
    big(-1.9, -0.2, 1.0, 0.9);
    for (let i = 0; i < 7; i++)
      a.push(
        ST(box(0.4, 0.28, 0.3), 1 + jr(0.2), [-1.7 + (i % 3) * 0.46, 0.14 + (i > 4 ? 0.28 : 0), 1.1 + (((i / 3) | 0) % 2) * 0.4], [0, jr(0.2), 0]),
      );
    return a;
  },
  c_mine: () => {
    const a = [];
    for (const [x, z, r, h] of [
      [0, -0.9, 1.75, 1.7],
      [-1.1, -0.5, 1.0, 1.1],
      [1.15, -0.6, 1.05, 1.25],
      [0.2, -1.4, 1.2, 2.1],
    ]) {
      const g = new THREE.IcosahedronGeometry(1, 1),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const k = 0.8 + 0.4 * hsh(Math.round(p.getX(i) * 7) + x * 3, Math.round(p.getY(i) * 7) + Math.round(p.getZ(i) * 7) * 3);
        p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
      }
      a.push(RK(g, x ? 0.58 : 0.5, [x, 0.1, z], [0, x, 0], [r, h, r]));
    }
    a.push(X(box(1.0, 1.2, 0.5), '#0d0907|0', [0, 0.6, 0.62]));
    for (const s of [-1, 1]) a.push(b(TI, 0.18, 1.35, 0.2, 0.8, s * 0.6, 0, 0.86), b(TI, 0.14, 1.3, 0.16, 0.7, s * 0.56, 0, 0.35));
    a.push(b(TI, 1.65, 0.2, 0.24, 0.9, 0, 1.3, 0.86), b(TI, 1.5, 0.08, 0.8, 0.8, 0, 1.5, 0.6));
    for (const s of [-1, 1]) a.push(X(box(0.05, 0.04, 1.7), IR, [s * 0.24, 0.07, 1.35]));
    for (let i = 0; i < 5; i++) a.push(b(TI, 0.8, 0.05, 0.12, 0.7, 0, 0.01, 0.7 + i * 0.32));
    a.push(
      X(box(0.66, 0.4, 0.8), '#4b4038|1', [0, 0.42, 1.45]),
      RK(new THREE.IcosahedronGeometry(0.34, 1), 0.42, [0, 0.6, 1.45], [0, 0, 0], [1, 0.55, 1.1]),
    );
    for (const s of [-1, 1]) for (const z of [1.2, 1.7]) a.push(X(cyl(0.11, 0.11, 0.05, 9), IR, [s * 0.3, 0.18, z], [0, 0, H]));
    for (let i = 0; i < 9; i++)
      a.push(
        X(
          new THREE.IcosahedronGeometry(0.17 + rn() * 0.1, 0),
          i % 3 ? '#7a4632|10' : '#4f4a4c|10',
          [1.25 + jr(0.7), 0.12 + (i > 5 ? 0.2 : 0), 1.25 + jr(0.7)],
          [rn() * 3, rn() * 3, 0],
        ),
      );
    a.push(
      ...lamp(-0.6, 1.12, 1.02).map((g) => slot(g, 0)),
      ...barrelsS([
        [-1.35, 0, 1.1],
        [-1.6, 0, 1.45],
      ]),
    );
    return a;
  },
  c_smithy: () => {
    const a = [];
    put(a, house({ w: 2.0, h: 1.1, d: 1.9, rh: 1.0, wall: SG, roof: RT, foot: SD, frame: 0, ov: 0.18, oz: 0.14 }), -0.85, 0, -0.25, H);
    door(a, -1.2, 0, 0.77, { w: 0.44, h: 0.74, c: SH });
    win(a, -0.5, 0.42, 0.77, { w: 0.34, h: 0.34, glow: 1 });
    win(a, -1.81, 0.45, -0.2, { w: 0.3, h: 0.3, glow: 1 }, -H);
    for (const x of [0.35, 1.75]) for (const z of [-0.95, 0.95]) a.push(bx(0.13, 1.35, 0.13, C.beam, x, 0, z));
    a.push(
      bx(1.7, 0.12, 0.12, C.beam, 1.05, 1.32, 0.95),
      bx(1.7, 0.12, 0.12, C.beam, 1.05, 1.32, -0.95),
      part(box(1.9, 0.1, 1.35), RT, [1.05, 1.72, 0.58], [0.52, 0, 0]),
      part(box(1.9, 0.1, 1.35), RT, [1.05, 1.72, -0.58], [-0.52, 0, 0]),
    );
    a.push(bx(0.95, 0.62, 0.75, SD, 1.1, 0, -0.62), bx(0.62, 0.1, 0.42, '#ff8a2a|11', 1.1, 0.6, -0.55), bx(1.05, 0.95, 0.14, SD, 1.1, 0.6, -0.95));
    chimney(a, 1.1, -0.85, 1.3, 3.0, 0.42, SD);
    a.push(
      cy(0.17, 0.2, 0.34, 8, C.wood, 0.95, 0, 0.3),
      bx(0.2, 0.12, 0.42, IR, 0.95, 0.36, 0.3),
      part(con(0.09, 0.24, 6), IR, [0.95, 0.42, 0.6], [H, 0, 0]),
      ...barrel(1.6, 0, 0.55),
      bx(0.7, 0.36, 0.3, C.wood, 0.35, 0, 1.15),
      bx(0.6, 0.03, 0.22, '#2b4a52|9', 0.35, 0.33, 1.15),
    );
    for (let i = 0; i < 4; i++) a.push(rod([0.12 + i * 0.15, 0, 1.32], [0.12 + i * 0.15, 1.0, 1.02], 0.03, i % 2 ? C.wood : IR));
    a.push(rod([-0.05, 1.35, 0.78], [-0.05, 1.35, 1.35], 0.05, IR), bx(0.03, 0.34, 0.42, '#2f2a28|9', -0.05, 0.92, 1.12));
    return auto(a);
  },
  c_tavern: () => old('inn', 1, 0, 1.95, 0).map((g) => g.translate(-0.15, 0, -0.25)),
  c_chapel: () => {
    const a = old('chapel', 1, 0, 2.15, 0);
    a.forEach((g) => g.translate(0.15, 0, -0.35));
    return a;
  },
  c_granary: () => old('granary', 1, 0, 1.85, 0),
  c_store: () => {
    const a = [];
    put(
      a,
      house({ w: 2.7, h: 1.35, d: 4.1, rh: 1.35, wall: '#8a6846|1', roof: RT, foot: SW, ov: 0.24, oz: 0.2, sag: 0.07, posts: 7 }),
      0,
      0,
      -0.3,
      H,
    );
    a.push(bx(1.35, 1.25, 0.1, C.beam, 0, 0, 1.07), bx(1.1, 1.12, 0.1, '#1c130d|0', 0, 0, 1.1));
    for (const s of [-1, 1]) a.push(part(box(0.62, 1.12, 0.07), C.wood, [s * 0.86, 0.58, 1.28], [0, s * 0.9, 0]));
    for (const x of [-1.4, 1.4]) win(a, x, 0.62, 1.07, { w: 0.32, h: 0.3, glow: 1 });
    put(a, house({ w: 0.8, h: 0.5, d: 0.9, rh: 0.45, wall: '#8a6846|1', roof: RT, foot: 0, frame: 0, ov: 0.1, oz: 0.1 }), 0, 1.55, 0.7);
    a.push(
      bx(0.44, 0.42, 0.05, '#1c130d|0', 0, 1.62, 1.17),
      rod([0, 2.35, 0.9], [0, 2.32, 1.6], 0.08, C.beam),
      rod([0, 2.3, 1.5], [0, 1.0, 1.5], 0.02, C.rope),
      bx(0.4, 0.34, 0.4, C.wood, 0, 0.72, 1.5),
    );
    return [
      ...auto(a),
      ...barrelsS([
        [-1.7, 0, 1.45],
        [-1.35, 0, 1.6],
        [1.55, 0, 1.4],
      ]),
      ...[
        [-2.0, 0, 1.5],
        [1.95, 0, 1.5],
        [1.95, 0.3, 1.5],
      ]
        .flatMap(([x, y, z]) => crate(x, y, z))
        .map((g) => slot(g, 0)),
      ...[
        [0.95, 0, 1.6],
        [1.15, 0, 1.45],
      ].map((q) => slot(sack(...q), 0)),
    ];
  },
  c_stable: () => old('stable', 1, 0, 1.75, 0).map((g) => g.translate(0, 0, 0.05)),
  c_watch: () => {
    const a = [ST(box(1.7, 1.6, 1.7), 1, [0, 0.4, 0]), ST(box(1.84, 0.12, 1.84), 1.1, [0, 1.2, 0]), ST(box(1.95, 0.8, 1.95), 0.9, [0, -0.2, 0])];
    for (const x of [-1, 1]) for (const z of [-1, 1]) a.push(slot(rod([x * 0.72, 1.2, z * 0.72], [x * 0.6, 5.5, z * 0.6], 0.16, C.beam), 0));
    for (let l = 0; l < 3; l++)
      for (let q = 0; q < 4; q++) {
        const y = 1.3 + l * 1.4,
          e = 0.7 - 0.035 * l,
          g = [
            rod([-e, y, e], [e, y + 1.3, e], 0.08, C.beam),
            rod([e, y, e], [-e, y + 1.3, e], 0.08, C.beam),
            rod([-e, y + 1.35, e], [e, y + 1.35, e], 0.1, C.beam),
          ];
        turn(g, 0, q * H);
        a.push(...g.map((z) => slot(z, 0)));
      }
    a.push(TI(box(2.1, 0.12, 2.1), 1, [0, 5.5, 0]));
    for (let q = 0; q < 4; q++) {
      const g = [
        TI(box(2.0, 0.6, 0.07), 0.95, [0, 5.9, 1.0]),
        TI(box(0.1, 1.7, 0.1), 0.8, [1.0, 6.3, 1.0]),
        TI(box(2.1, 0.09, 0.1), 0.8, [0, 7.1, 1.0]),
      ];
      for (const z of g) {
        z.rotateY(q * H);
        a.push(z);
      }
    }
    a.push(
      RF(
        lathe(
          [
            [1.75, 7.08],
            [1.62, 7.14],
            [0.8, 7.95],
            [0, 8.75],
          ],
          4,
        ),
        1,
        [0, 0, 0],
        [0, PI / 4, 0],
      ),
      TI(box(0.07, 6.2, 0.07), 0.8, [-0.25, 2.9, 1.08], [-0.05, 0, 0]),
      TI(box(0.07, 6.2, 0.07), 0.8, [0.25, 2.9, 1.08], [-0.05, 0, 0]),
    );
    for (let i = 0; i < 14; i++) a.push(TI(box(0.5, 0.05, 0.05), 1.1, [0, 0.3 + i * 0.42, 1.22 - i * 0.021]));
    a.push(X(box(0.22, 0.34, 0.05), DK, [0, 0.7, 0.86]));
    return a;
  },
  c_hall: () => {
    const a = [];
    put(a, house({ w: 3.3, h: 1.55, d: 5.2, rh: 1.9, wall: W, roof: TH, foot: SW, ov: 0.38, oz: 0.42, sag: 0.05, posts: 8 }), 0, 0, -0.2);
    a.push(bx(3.5, 0.55, 5.4, SW, 0, -0.2, -0.2));
    const f = 2.41;
    a.push(part(arch(1.2, 1.5, 0.1, 10), C.beam, [0, 0.05, f]), part(arch(0.98, 1.36, 0.12, 10), '#5a2f22|1', [0, 0.06, f + 0.02]));
    for (const x of [-1.15, 1.15]) win(a, x, 0.7, f, { w: 0.34, h: 0.5, glow: 1 });
    win(a, 0, 2.0, f, { w: 0.5, h: 0.6, glow: 1 });
    for (const s of [-1, 1]) {
      for (const z of [-2, -1, 0, 1]) win(a, s * 1.66, 0.7, z, { w: 0.34, h: 0.46, glow: 1 }, s * H);
      a.push(rod([s * 2.2, 1.35, 2.75], [s * -0.18, 4.1, 2.75], 0.14, C.beam));
      for (const x of [0.95]) a.push(bx(0.16, 1.5, 0.16, C.beam, s * x, 0, 3.05));
    }
    a.push(part(box(2.4, 0.12, 1.0), TH, [0, 1.62, 2.85], [0.3, 0, 0]), bx(2.2, 0.12, 0.8, SD, 0, -0.02, 2.95));
    chimney(a, 0.0, -1.6, 2.6, 4.3, 0.42, SD);
    return auto(a);
  },
  // ---- things in a yard
  p_barrel: () => [...barrel(0, 0, 0), ...barrel(0.36, 0, 0.08, 0.9)].map((g) => slot(g, 0)),
  p_wood: () => {
    const a = [];
    for (let i = 0; i < 9; i++)
      a.push(
        TI(
          cyl(0.075, 0.075, 0.62, 6),
          0.9 + 0.3 * rn(),
          [(i % 4) * 0.155 - 0.24 + (i > 3 ? 0.08 : 0) + (i > 6 ? 0.08 : 0), 0.08 + (i > 3 ? 0.13 : 0) + (i > 6 ? 0.13 : 0), 0],
          [H, 0, 0],
        ),
      );
    return a;
  },
  p_crate: () => [...crate(0, 0, 0), ...crate(0.34, 0, 0.12, 0.3), ...crate(0.05, 0.3, 0.02, 0.28)].map((g) => slot(g, 0)),
  p_cart: () =>
    [
      ...[
        bx(0.8, 0.08, 1.3, C.wood, 0, 0.36, 0),
        bx(0.05, 0.28, 1.3, C.wood, -0.4, 0.4, 0),
        bx(0.05, 0.28, 1.3, C.wood, 0.4, 0.4, 0),
        bx(0.8, 0.28, 0.05, C.wood, 0, 0.4, -0.64),
        rod([-0.3, 0.36, 0.6], [-0.28, 0.1, 1.6], 0.06, C.beam),
        rod([0.3, 0.36, 0.6], [0.28, 0.1, 1.6], 0.06, C.beam),
      ],
      ...wheel(-0.52, 0.34, -0.05, 0.34, 1),
      ...wheel(0.52, 0.34, -0.05, 0.34, 1),
      part(orbG(0.5), '#c9a24b|2', [0, 0.5, -0.05], [0, 0, 0], [0.75, 0.55, 1.15]),
    ].map((g) => slot(g, 0)),
  p_fence: () => [
    b(TI, 0.07, 0.52, 0.07, 0.8, -0.5, -0.05, 0),
    b(TI, 0.07, 0.52, 0.07, 0.8, 0, -0.05, 0),
    TI(box(1.04, 0.06, 0.04), 1.1, [0, 0.18, 0.02]),
    TI(box(1.04, 0.06, 0.04), 1.05, [0, 0.37, 0.02]),
  ],
  p_hedge: () => {
    const a = [];
    for (let i = 0; i < 6; i++)
      a.push(
        X(
          new THREE.IcosahedronGeometry(0.25, 0),
          ['#48632c|7', '#58753a|7', '#3f5828|7'][i % 3],
          [(i - 2.5) * 0.18 + jr(0.05), 0.16 + jr(0.06), jr(0.1)],
          [rn() * 3, rn() * 3, 0],
          [1, 0.95, 0.85],
        ),
      );
    return a;
  },
  p_hay: () => [
    X(
      lathe(
        [
          [0.55, -0.05],
          [0.62, 0.15],
          [0.52, 0.55],
          [0.26, 0.92],
          [0, 1.06],
        ],
        11,
      ),
      '#cfa552|2',
    ),
    X(cyl(0.03, 0.03, 0.5, 5), C.bark, [0, 1.15, 0]),
  ],
  p_garden: () => {
    const a = [X(box(1.05, 0.1, 0.72), '#5a3d27|8', [0, 0.0, 0])];
    for (let i = 0; i < 4; i++)
      a.push(b(TI, i < 2 ? 1.12 : 0.06, 0.13, i < 2 ? 0.06 : 0.78, 1, i < 2 ? 0 : (i - 2.5) * 1.1, -0.03, i < 2 ? (i - 0.5) * 0.76 : 0));
    for (let i = 0; i < 10; i++) {
      const x = -0.4 + (i % 5) * 0.2,
        z = i > 4 ? 0.18 : -0.18;
      a.push(
        X(
          new THREE.IcosahedronGeometry(0.085, 0),
          ['#6b8f3c|7', '#8aa84a|7', '#5d8038|7'][i % 3],
          [x, 0.1, z],
          [rn() * 3, rn() * 3, 0],
          [1.1, 0.8, 1.1],
        ),
      );
      if (i % 3 === 0) a.push(X(new THREE.IcosahedronGeometry(0.035, 0), ['#d8553a|0', '#e8c04a|0', '#c86aa0|0'][(i % 4) % 3], [x + 0.03, 0.19, z]));
    }
    return a;
  },
  p_line: () => {
    const a = [
      b(TI, 0.07, 1.15, 0.07, 0.9, -0.8, -0.05, 0),
      b(TI, 0.07, 1.15, 0.07, 0.9, 0.8, -0.05, 0),
      X(box(1.6, 0.015, 0.015), C.rope, [0, 1.05, 0]),
    ];
    for (const [x, w, h, c] of [
      [-0.5, 0.34, 0.5, '#efe6d2|6'],
      [-0.1, 0.28, 0.38, '#c96a4a|6'],
      [0.25, 0.26, 0.46, '#7fa0b8|6'],
      [0.56, 0.22, 0.36, '#e8d9b0|6'],
    ])
      a.push(X(box(w, h, 0.02), c, [x, 1.05 - h / 2, 0], [jr(0.1), 0, 0]));
    return a;
  },
  p_bench: () => [b(TI, 0.9, 0.06, 0.26, 1, 0, 0.27, 0), b(TI, 0.08, 0.28, 0.22, 0.8, -0.34, 0, 0), b(TI, 0.08, 0.28, 0.22, 0.8, 0.34, 0, 0)],
  p_shed: () => {
    const a = house({ w: 0.9, h: 0.6, d: 0.8, rh: 0.42, wall: '#8a6846|1', roof: TH, ov: 0.12, oz: 0.1, foot: 0, frame: 0 });
    door(a, 0, 0, 0.41, { w: 0.34, h: 0.5, c: SH });
    return auto(a);
  },
  p_scare: () => [
    b(TI, 0.06, 1.25, 0.06, 0.8, 0, -0.05, 0),
    TI(box(0.9, 0.05, 0.05), 0.9, [0, 0.88, 0]),
    X(box(0.38, 0.46, 0.12), '#8a5a3c|6', [0, 0.72, 0.02]),
    X(new THREE.SphereGeometry(0.13, 8, 6), '#d8b46a|2', [0, 1.18, 0]),
    X(con(0.24, 0.2, 9), '#a9803c|2', [0, 1.34, 0]),
  ],
  p_lamp: () => [b(TI, 0.09, 1.5, 0.09, 0.8, 0, 0, 0), TI(box(0.4, 0.06, 0.06), 0.8, [0.16, 1.46, 0]), ...lamp(0.32, 1.28, 0).map((g) => slot(g, 0))],
  p_well: () => G.well(),
  p_tent: () => {
    const s = new THREE.Shape(
        [
          [-0.85, 0],
          [0.85, 0],
          [0, 1.15],
        ].map((p) => new THREE.Vector2(...p)),
      ),
      g = new THREE.ExtrudeGeometry(s, { depth: 1.7, bevelEnabled: false });
    g.translate(0, 0, -0.85);
    return [
      CL2(g, 1.0),
      CL(box(0.06, 0.06, 1.9), 1, [0, 1.16, 0]),
      X(box(0.42, 0.75, 0.03), DK, [0, 0.34, 0.86], [0, 0, 0]),
      b(TI, 0.06, 1.4, 0.06, 0.8, 0, 0, 0.9),
      b(TI, 0.06, 1.4, 0.06, 0.8, 0, 0, -0.9),
    ];
  },
  p_round: () => [
    CL2(
      lathe(
        [
          [1.05, 0],
          [1.0, 1.05],
        ],
        12,
      ),
      1,
    ),
    CL(
      lathe(
        [
          [1.18, 1.0],
          [1.12, 1.08],
          [0.5, 1.6],
          [0, 2.0],
        ],
        12,
      ),
      1,
    ),
    X(cyl(0.03, 0.03, 0.7, 5), IR, [0, 2.25, 0]),
    X(box(0.5, 0.9, 0.05), DK, [0, 0.45, 1.02]),
  ],
  p_fire: () => {
    const a = [];
    for (let i = 0; i < 7; i++)
      a.push(RK(new THREE.IcosahedronGeometry(0.13, 0), 0.7, [Math.sin(i * 0.9) * 0.36, 0.04, Math.cos(i * 0.9) * 0.36], [rn(), rn(), 0]));
    for (let i = 0; i < 4; i++) a.push(TI(cyl(0.05, 0.05, 0.6, 5), 0.4, [0, 0.12, 0], [H - 0.3, i * 0.8, 0]));
    return a;
  },
});
function orbG(r) {
  return new THREE.SphereGeometry(r, 9, 6);
}
function barrelsS(l) {
  return l.flatMap((q) => barrel(...q)).map((g) => slot(g, 0));
}
const R = { straw: 11, clay: 8, slate: 9, moss: 10, plum: 12 };
export const CITY_SHAPES = [
  'hut0',
  'hut1',
  'hut2',
  'hut3',
  'hut4',
  'house0',
  'house1',
  'house2',
  'house3',
  ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => ['tim' + i, 'sto' + i]),
  ...Object.keys(G).filter((k) => /^(c|p|a)_/.test(k)),
];
// what a building shows. A = put a shape (name, x, y, z, turn, size, extra); s = its own number 0..1
export function city(q, A, h) {
  const S = h.seed,
    s = (k) => hsh(S * 91 + k * 7.3, k * 3.1 + S * 13),
    at = (k, ...l) => A(k, ...l),
    lv = Math.max(1, Math.min(3, q.level || 1)),
    pick = (l, k) => l[Math.floor(s(k) * l.length * 0.9999)],
    sd = q.lot ? hsh(q.lot, 3.7) : S;
  const roofs = h.roofs,
    smoke = h.smoke;
  if (wonder_kind(q.sub)) return wonder_look(q, at, h);
  if (!q.dead) arts(q, at, h);
  if (q.sub === 'scriptorium' && !q.dead) return scriptorium(q, at, h);
  if (lv > 1 && !q.dead && q.sub !== 'house' && levels(q, at, h, s, { o: year.o, h: year.h, age: age(year.c, q) })) return 1;
  switch (q.sub) {
    case 'house': {
      const l =
          lv === 1
            ? ['hut0', 'house1', 'hut1', 'hut3', 'hut2', 'house0', 'hut4', 'house2']
            : lv === 2
              ? ['tim0', 'tim5', 'tim1', 'tim6', 'tim2', 'house3', 'tim3', 'tim7', 'tim4']
              : ['sto0', 'sto5', 'sto1', 'sto6', 'sto2', 'sto7', 'sto3', 'sto4'],
        k = l[Math.floor(sd * l.length * 0.9999)];
      const o = {
        roof: lv === 1 ? R.straw : lv === 2 ? pick([...roofs, R.moss, roofs[0], R.straw], 2) : pick([...roofs, roofs[0], R.slate], 2),
        c1: 26 + Math.floor(s(4) * 5.999),
        noise: 0.86 + 0.28 * s(5),
      };
      const z = 0.94 + 0.12 * s(6);
      at(k, (s(7) - 0.5) * 0.16, 0, (s(8) - 0.5) * 0.16, (s(9) - 0.5) * 0.1, z, 0.94 + 0.14 * s(10), z, o);
      smoke.push([(s(7) - 0.5) * 0.3 + (s(11) < 0.5 ? -0.5 : 0.5), lv === 1 ? 2.25 : lv === 2 ? 3.3 : 3.9, -0.5, 0.3 + 0.1 * lv]);
      const L = [
        ['p_barrel', 1.25, 0.95],
        ['p_wood', -1.3, 0.2],
        ['p_crate', 1.2, -0.4],
        ['p_garden', -0.85, 1.32],
        ['p_bench', 0.75, 1.42],
        ['p_wood', 1.32, 0.1],
        ['p_garden', 0.8, 1.34],
      ];
      const a = pick(L, 12),
        b1 = pick(L, 13);
      at(a[0], a[1], 0, a[2], s(14) * 0.5 + (a[0] === 'p_wood' ? H : 0), 0.85, 0.85, 0.85);
      if (s(15) < 0.5 && b1[0] !== a[0] && Math.abs(b1[1] - a[1]) > 0.9) at(b1[0], b1[1], 0, b1[2], s(16) * 0.4, 0.85, 0.85, 0.85);
      if (lv === 1 && s(17) < 0.3) at('p_line', 0, 0, -1.42, 0, 0.9);
      return 1;
    }
    case 'farm': {
      const w = q.w / 2 - 0.08,
        d = q.d / 2 - 0.08;
      if (q.dead) return 1;
      const hd = s(1) < 0.45,
        k = hd ? 'p_hedge' : 'p_fence';
      for (let i = 0; i < Math.round(q.w); i++) {
        const x = -w + 0.5 + (i * (2 * w - 1)) / (q.w - 1);
        if (s(20 + i) > 0.1) at(k, x, 0, -d, 0, 1.02);
        if (Math.abs(x) > 0.9 && s(40 + i) > 0.08) at(k, x, 0, d, 0, 1.02);
      }
      for (let i = 0; i < Math.round(q.d); i++) {
        const z = -d + 0.5 + (i * (2 * d - 1)) / (q.d - 1);
        if (s(60 + i) > 0.12) at(k, -w, 0, z, H, 1.02);
        if (s(80 + i) > 0.12) at(k, w, 0, z, H, 1.02);
      }
      at('p_shed', -w + 0.75, 0, -d + 0.75, s(3) < 0.5 ? 0 : H);
      at('p_scare', (s(4) - 0.5) * 3, 0, (s(5) - 0.5) * 2, s(6) * 6);
      if (s(7) < 0.7) at('p_hay', w - 0.75, 0, -d + 0.75, 0, 0.9, 0.9, 0.9);
      if (s(8) < 0.4) at('p_cart', w - 0.8, 0, d - 1.0, 0.4);
      return 1;
    }
    case 'mill':
      at('c_mill', 0, 0, 0);
      h.sails.push([0, 2.62 + 1.0, 1.3]);
      at('p_crate', -1.2, 0, 1.1, 0.4, 0.9, 0.9, 0.9);
      return 1;
    case 'woodcutter':
      at('c_wood', 0, 0, 0);
      smoke.push([-0.3, 1.4, -0.3, 0.2]);
      return 1;
    case 'bell':
      at('c_bell', 0, 0, 0);
      h.sails.push([0, 3.8, 0, 'c_belling']);
      return 1;
    case 'quarry':
      at('c_quarry', 0, 0, 0);
      return 1;
    case 'mine':
      at('c_mine', 0, 0, 0);
      h.lamp(-0.6, 1.15, 1.1, 0.6);
      return 1;
    case 'smithy':
      at('c_smithy', 0, 0, 0);
      smoke.push([1.1, 3.15, -0.85, 0.75]);
      h.lamp(1.1, 0.95, -0.2, 1.5);
      h.lamp(1.1, 0.9, 0.9, 0.8);
      return 1;
    case 'tavern':
      at('c_tavern', 0, 0, 0, 0, 1, 1, 1, { roof: pick([12, 8], 3) });
      smoke.push([-1.42, 4.4, -1.2, 0.45]);
      h.lamp(0, 1.0, 0.75, 0.9);
      at('p_barrel', 2.0, 0, -1.2);
      at('p_bench', 1.7, 0, 1.55, H);
      return 1;
    case 'chapel':
      at('c_chapel', 0, 0, 0, 0, 1, 1, 1, { roof: 9 });
      h.lamp(0.4, 1.2, 1.75, 0.6);
      return 1;
    case 'granary':
      at('c_granary', 0, 0, 0);
      at('p_hay', 1.45, 0, 1.3, 0, 0.8, 0.8, 0.8);
      return 1;
    case 'storehouse':
      at('c_store', 0, 0, 0);
      return 1;
    case 'stable':
      at('c_stable', 0, 0, 0);
      at('p_hay', 2.35, 0, 1.2);
      at('p_cart', -2.35, 0, 0.9, 0.3);
      return 1;
    case 'watchtower':
      at('c_watch', 0, 0, 0);
      h.lamp(0.8, 6.3, 1.1, 0.9);
      h.flag(8.55, 0, 0, 0.9, 0.9);
      return 1;
    case 'hall':
      at('c_hall', 0, 0, 0, 0, 1, 1, 1, { roof: R.straw });
      smoke.push([0, 4.5, -1.8, 0.5]);
      h.lamp(-0.95, 1.3, 3.2, 0.9);
      h.lamp(0.95, 1.3, 3.2, 0.7);
      h.flag(3.2, 0, 2.55, 1.6, 1.1);
      h.cloth(-1.2, 1.45, 2.62, 0.5, 0.95);
      h.cloth(1.2, 1.45, 2.62, 0.5, 0.95);
      return 1;
  }
  return food(q, at, h, s);
}
export { old, barrel, crate, wheel, lamp, sack };
