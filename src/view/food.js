// The food chains as one sees them: ten buildings, the plants of the year, the people who carry goods from one to the next, and the sign over a building that stands still.
// Buildings are shapes of the kit like all others (no material of their own). Plants have one shape for each part of the year: the name ends in the stage, see grow().
import * as THREE from 'three';
import { G, IR, DK, GL, auto, slot } from './kit.js';
import { old, barrel, crate, wheel, sack, lamp } from './city.js';
import { part, house, bx, cy, lie, rod, put, turn, lathe, win, door, chimney, clump, memo, C, M, orb } from './models.js';
import { Props } from './fx.js';
import { U } from './gl.js';
import { flows_seen, grown } from '../sim/food.js';
const PI = Math.PI,
  H = PI / 2,
  box = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl = (a, b, h, n = 8, o) => new THREE.CylinderGeometry(a, b, h, n, 1, o),
  con = (r, h, n) => new THREE.ConeGeometry(r, h, n),
  ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d),
  frac = (x) => x - Math.floor(x),
  hsh = (a, b) => frac(Math.sin(a * 127.1 + b * 311.7) * 43758.5453),
  raw = (l) => l.map((g) => (g.attributes.sl ? g : slot(g, 0)));
const W = '#f1ece0|3',
  SW = '#b8ae98|4',
  SD = '#8f897d|4',
  RT = '#a5583c|5',
  TH = '#b59355|2',
  SH = '#7a4a2c|1',
  LOG = '#6d4b2e|12',
  CUT = '#c79a63|1',
  DARK = '#4c3626|1',
  MEAT = '#a83c30|0',
  FAT = '#ecd9c0|0',
  FISH = '#9fb8c4|9',
  GOLD = '#e0a63a|0',
  CHEESE = '#e8b53c|0',
  LEAF = '#5b8246|7';
export const FOOD = ['bakery', 'pasture', 'hunter', 'butcher', 'smokehouse', 'fisher', 'orchard', 'dairy', 'hopfield', 'brewery'],
  FIELD = new Set(['farm', 'pasture', 'orchard', 'hopfield']),
  GROWS = new Set(['orchard', 'hopfield']);

// ---- the year. S runs 0..4 from spring. o: 0 bare, 1 blossom, 2 green, 3 fruit. h: 0 cut, 1 low, 2 tall, 3 ripe
export const year = { key: '22', o: 2, h: 2, c: null };
export const grow = (S) => {
  year.o = S < 0.15 ? 0 : S < 0.95 ? 1 : S < 1.9 ? 2 : S < 2.75 ? 3 : 0;
  year.h = S < 0.3 ? 0 : S < 1.1 ? 1 : S < 1.95 ? 2 : S < 2.55 ? 3 : 0;
  const k = '' + year.o + year.h,
    was = year.key;
  year.key = k;
  return k !== was;
};
// how big the trees of an orchard are, 0..1: young ones are small. The stage tells which campaign it is
export const age = (c, q) => {
  const p = c?.places?.get(q.place);
  return p && q.id && p.planted?.[q.id] !== undefined ? grown(c, p, q.id) : 1;
};

// ---- shapes
const fish = (l, c = FISH) =>
  part(
    lathe(
      [
        [0, -l * 0.5],
        [l * 0.15, -l * 0.2],
        [l * 0.17, 0],
        [l * 0.06, l * 0.3],
        [l * 0.17, l * 0.5],
        [0, l * 0.45],
      ],
      6,
      { oval: 0.5 },
    ),
    c,
  );
const hang = (x, y, z, l, c) =>
  fish(l, c)
    .rotateZ(PI)
    .translate(x, y - l * 0.5, z);
const cheeseG = (r, h, c = CHEESE) => part(cyl(r, r, h, 12), c);
const loaf = (x, y, z, s, c, r = 0) => part(new THREE.SphereGeometry(0.13 * s, 7, 5), c, [x, y, z], [0, r, 0], [0.8, 0.72, 1.35]);
const post = (x, z, h, w = 0.1) => bx(w, h, w, C.beam, x, 0, z);
// a sign on an arm that sticks out over the street
const arm = (x, y, z) => [rod([x, y, z - 0.15], [x, y, z + 0.62], 0.06, C.beam), rod([x, y - 0.34, z], [x, y, z + 0.36], 0.04, C.beam)];
const tree = (s) => {
  const a = [part(cyl(0.075, 0.13, 0.95, 7), LOG, [0, 0.42, 0], [0.04, 0, 0.05])],
    c = [0, '#e6b4bf|7', '#5a7536|7', '#6b7a34|7'][s];
  for (let i = 0; i < 5; i++) {
    const q = i * 1.26 + 0.3;
    a.push(rod([0, 0.72, 0], [Math.sin(q) * 0.46, 1.28 + 0.12 * (i % 2), Math.cos(q) * 0.46], 0.055, LOG, 5));
    if (!s)
      for (const k of [-0.5, 0.5])
        a.push(
          rod([Math.sin(q) * 0.4, 1.2, Math.cos(q) * 0.4], [Math.sin(q + k) * 0.74, 1.62 + 0.1 * (i % 3), Math.cos(q + k) * 0.74], 0.03, LOG, 4),
        );
  }
  if (!s) return raw(a);
  const o = { n: 12, d: 1, lf: 0.13, mid: [0, 1.2, 0] };
  a.push(...clump(0.56, c, 0, 1.62, 0, o));
  for (let i = 0; i < 4; i++) {
    const q = i * 1.57 + 0.5;
    a.push(...clump(0.4, s === 1 && i % 2 ? '#ecd3d6|7' : c, Math.sin(q) * 0.44, 1.36 + 0.1 * (i % 2), Math.cos(q) * 0.44, { ...o, n: 8, d: 0 }));
  }
  if (s === 1)
    for (let i = 0; i < 16; i++) {
      const q = i * 2.4,
        e = 0.1 + (i % 5) * 0.19,
        w = Math.sqrt(1 - e * e) * 0.78;
      a.push(part(ico(0.07), '#f3e6e6|0', [Math.sin(q) * w, 1.34 + e * 0.75, Math.cos(q) * w]));
      a.push(part(box(0.09, 0.015, 0.09), '#f7dfe3|0', [Math.sin(q * 1.7) * 0.8 * e * 1.5, 0.02, Math.cos(q * 1.7) * 0.9 * e * 1.4], [0, q, 0]));
    }
  if (s === 3)
    for (let i = 0; i < 15; i++) {
      const q = i * 2.4,
        e = (i % 5) * 0.17,
        w = Math.sqrt(1 - e * e) * 0.8;
      a.push(part(ico(0.095), i % 4 ? '#c8301c|0' : '#e8a03a|0', [Math.sin(q) * w, 1.2 + e * 0.82, Math.cos(q) * w]));
    }
  return raw(a);
};
const hop = (s) => {
  const a = [rod([0, -0.1, 0], [0.03, 2.35, 0], 0.075, LOG, 6), bx(1.26, 0.025, 0.025, C.rope, 0.62, 2.22, 0)];
  if (!s) {
    a.push(part(con(0.16, 0.12, 6), '#5a3d27|8', [0, 0.03, 0]));
    return raw(a);
  }
  const c = ['', '#7d9648|7', '#4f6e33|7', '#768a42|7'][s],
    top = [0, 0.75, 2.1, 2.1][s],
    n = [0, 2, 5, 5][s];
  for (let i = 0; i < n; i++) {
    const y = 0.16 + ((top - 0.2) * i) / Math.max(1, n - 1);
    a.push(
      ...clump(s === 1 ? 0.17 : 0.19 + 0.05 * (i / n), c, 0.05 * Math.sin(i * 2), y, 0.05 * Math.cos(i * 2), {
        n: 5,
        d: 0,
        s: [1, 1.25, 1],
        lf: 0.13,
        mid: [0, 1, 0],
      }),
    );
  }
  if (s > 1) a.push(...clump(0.13, c, 0.62, 2.12, 0, { n: 6, d: 0, s: [2.6, 0.8, 1], lf: 0.11 }));
  if (s === 3)
    for (let i = 0; i < 13; i++) {
      const q = i * 2.4,
        y = 0.42 + i * 0.135;
      a.push(part(ico(0.075), '#d3e07a|0', [Math.sin(q) * 0.22, y, Math.cos(q) * 0.22], [0, q, 0], [1, 1.45, 1]));
    }
  return raw(a);
};
// a small half-timbered house with its long side to the street, shared by three trades
const shop = (a, o) =>
  put(
    a,
    house({
      w: o.d,
      h: o.h,
      d: o.w,
      rh: o.rh,
      wall: o.wall || W,
      roof: o.roof || RT,
      foot: SW,
      frame: o.frame ?? 1,
      posts: 5,
      ov: 0.2,
      oz: 0.16,
      sag: 0.05,
    }),
    o.x || 0,
    0,
    o.z || 0,
    H,
  );
const awn = (a, x, y, z, w, d, c1, c2, n = 7) => {
  for (let i = 0; i < n; i++)
    a.push(
      part(box(w / n + 0.005, 0.05, d), i % 2 ? c2 : c1, [x - w / 2 + ((i + 0.5) * w) / n, y, z], [0.42, 0, 0]),
      part(box(w / n, 0.14, 0.03), i % 2 ? c2 : c1, [x - w / 2 + ((i + 0.5) * w) / n, y - d * 0.21 - 0.07, z + d * 0.455]),
    );
};
Object.assign(G, {
  c_bakery: () => {
    const a = old('bakery', 1, 0, 1.62, 0, 0);
    const b = [...arm(-0.9, 2.05, 0.75)];
    for (const [x, y, r] of [
      [-0.12, 0, 0.15],
      [0.12, 0, 0.15],
    ])
      b.push(part(new THREE.TorusGeometry(r, 0.055, 6, 12), '#c07a30|0', [-0.9, 1.72 + y, 1.22 + x], [0, H, 0]));
    b.push(
      part(new THREE.TorusGeometry(0.2, 0.055, 6, 10, PI), '#c07a30|0', [-0.9, 1.62, 1.22], [PI, H, 0]),
      rod([-0.9, 2.03, 1.22], [-0.9, 1.86, 1.22], 0.02, IR),
    );
    return [...a, ...raw(b)];
  },
  c_butcher: () => {
    const a = [];
    shop(a, { w: 3.2, h: 1.15, d: 1.75, rh: 1.05, z: -0.5, wall: '#e6cfae|3' });
    const f = 0.39;
    a.push(bx(1.75, 0.86, 0.06, DK, -0.45, 0.16, f));
    for (const s of [-1.35, 0.45]) a.push(post(s, 1.28, 1.2));
    a.push(bx(1.95, 0.09, 0.09, C.beam, -0.45, 1.16, 1.28));
    awn(a, -0.45, 1.36, 0.92, 2.05, 1.0, '#7a2420|6', '#d9a08a|6', 6);
    a.push(bx(1.7, 0.4, 0.42, C.wood, -0.45, 0, 1.02), bx(1.8, 0.07, 0.52, CUT, -0.45, 0.4, 1.02)); // meat on the block and on hooks
    for (let i = 0; i < 5; i++) {
      const x = -1.12 + i * 0.34;
      if (i % 2)
        a.push(
          part(
            lathe(
              [
                [0, -0.34],
                [0.1, -0.26],
                [0.13, -0.08],
                [0.07, 0.12],
                [0.03, 0.22],
                [0, 0.22],
              ],
              7,
              { oval: 0.7 },
            ),
            MEAT,
            [x, 0.88, 1.2],
          ),
          part(cyl(0.03, 0.03, 0.1, 5), FAT, [x, 1.1, 1.2]),
        );
      else
        a.push(
          part(box(0.2, 0.5, 0.1), '#b9483a|0', [x, 0.84, 1.2], [0, 0.1, 0]),
          part(box(0.21, 0.1, 0.11), FAT, [x, 1.04, 1.2], [0, 0.1, 0]),
          part(box(0.05, 0.46, 0.115), FAT, [x + 0.05, 0.82, 1.205], [0, 0.1, 0]),
        );
    }
    for (let i = 0; i < 4; i++)
      a.push(part(new THREE.SphereGeometry(0.12, 7, 5), i % 2 ? '#c65a48|0' : MEAT, [-1.1 + i * 0.42, 0.53, 1.0], [0, i, 0], [1.2, 0.6, 0.9]));
    door(a, 1.05, 0, f + 0.01, { w: 0.42, h: 0.76, c: SH });
    win(a, 1.05, 1.32, f + 0.02, { w: 0.28, h: 0.3, glow: 1 });
    win(a, 1.61, 0.5, -0.4, { w: 0.3, h: 0.34, glow: 1 }, H);
    win(a, -1.61, 0.5, -0.4, { w: 0.3, h: 0.34, glow: 1 }, -H);
    chimney(a, 1.1, -0.8, 1.4, 2.75, 0.28, SW);
    a.push(
      cy(0.24, 0.28, 0.44, 9, CUT, 1.35, 0, 1.12),
      rod([1.35, 0.42, 1.12], [1.52, 0.8, 1.22], 0.04, C.wood),
      part(box(0.05, 0.16, 0.26), '#98a2a9|9', [1.36, 0.5, 1.12], [0, 0.3, 0.2]),
    ); // a ham as big as a man over the stall
    a.push(
      part(
        lathe(
          [
            [0, -0.44],
            [0.22, -0.36],
            [0.33, -0.12],
            [0.26, 0.14],
            [0.1, 0.34],
            [0.07, 0.4],
            [0, 0.4],
          ],
          11,
          { oval: 0.55 },
        ),
        '#b04a3a|0',
        [-0.45, 1.98, 0.62],
        [0, 0, 0.95],
      ),
      part(
        lathe(
          [
            [0, -0.46],
            [0.17, -0.42],
            [0.25, -0.33],
            [0.23, -0.3],
            [0, -0.32],
          ],
          11,
          { oval: 0.57 },
        ),
        FAT,
        [-0.45, 1.98, 0.62],
        [0, 0, 0.95],
      ),
      part(cyl(0.045, 0.045, 0.34, 6), FAT, [-0.86, 2.27, 0.62], [0, 0, 0.95]),
      part(new THREE.SphereGeometry(0.09, 7, 5), FAT, [-1.0, 2.37, 0.62]),
      post(-0.45, 0.62, 1.75, 0.06),
    );
    return auto(a);
  },
  c_smoke: () => {
    const a = [];
    put(
      a,
      house({ w: 1.75, h: 1.95, d: 1.75, rh: 1.15, wall: '#5b412d|1', roof: '#6a5440|5', foot: SD, posts: 3, ov: 0.24, oz: 0.2, sag: 0.04 }),
      -0.75,
      0,
      -0.3,
    );
    put(
      a,
      house({ w: 0.52, h: 0.34, d: 1.0, rh: 0.3, wall: DARK, roof: '#6a5440|5', foot: 0, frame: 0, ov: 0.14, oz: 0.12, sag: 0 }),
      -0.75,
      2.95,
      -0.3,
    );
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) a.push(part(box(0.03, 0.05, 0.86), '#14100d|0', [-0.75 + s * 0.275, 3.02 + i * 0.1, -0.3]));
    a.push(bx(0.62, 1.12, 0.08, DARK, -0.75, 0.02, 0.6), bx(0.5, 1.0, 0.1, '#7a4a2c|1', -0.75, 0.04, 0.61));
    for (const y of [0.3, 0.8]) a.push(bx(0.44, 0.05, 0.12, IR, -0.75, y, 0.62));
    for (const y of [1.35, 1.62]) a.push(bx(0.7, 0.1, 0.05, '#ff8a2a|11', -0.75, y, 0.6));
    win(a, 0.13, 0.7, -0.3, { w: 0.24, h: 0.3, glow: 1 }, H);
    win(a, -1.63, 0.7, -0.3, { w: 0.24, h: 0.3, glow: 1 }, -H);
    // the rack beside it: hams and fish in the smoke, and wood for the fire
    for (const x of [0.42, 1.78])
      for (const z of [-0.75, 0.35]) a.push(rod([x, 0, z], [x + (x > 1 ? -0.06 : 0.06), 1.5, z * 0.3 - 0.1], 0.075, C.beam));
    for (const [y, z] of [
      [1.42, -0.14],
      [0.95, 0.12],
      [0.95, -0.42],
    ]) {
      a.push(rod([0.38, y, z], [1.82, y, z], 0.05, C.beam));
      for (let i = 0; i < 6; i++)
        a.push(
          i % 3 === 1 && y > 1
            ? part(
                lathe(
                  [
                    [0, -0.36],
                    [0.11, -0.26],
                    [0.13, -0.1],
                    [0.05, 0.08],
                    [0, 0.1],
                  ],
                  7,
                  { oval: 0.7 },
                ),
                '#7d3420|0',
                [0.54 + i * 0.225, y - 0.1, z],
              )
            : hang(0.54 + i * 0.225, y - 0.03, z, 0.4, i % 2 ? '#b9853e|9' : '#94602c|9'),
        );
    }
    for (let i = 0; i < 9; i++)
      a.push(
        part(
          cyl(0.085, 0.085, 0.62, 6),
          i % 2 ? LOG : CUT,
          [0.62 + (i % 4) * 0.18 + (i > 3 ? 0.09 : 0) + (i > 6 ? 0.09 : 0), 0.09 + (i > 3 ? 0.15 : 0) + (i > 6 ? 0.15 : 0), 1.05],
          [H, 0, 0],
        ),
      );
    return raw(auto(a));
  },
  c_hunter: () => {
    const a = [];
    for (let i = 0; i < 7; i++)
      for (const s of [-1, 1]) {
        a.push(
          part(cyl(0.1, 0.1, 2.35, 7), LOG, [-0.65, 0.1 + i * 0.18, -0.35 + s * 0.82], [0, 0, H]),
          part(cyl(0.1, 0.1, 1.95, 7), LOG, [-0.65 + s * 1.0, 0.19 + i * 0.18, -0.35], [H, 0, 0]),
        );
      }
    a.push(bx(1.9, 1.25, 1.55, DARK, -0.65, 0.02, -0.35));
    put(
      a,
      house({ w: 1.75, h: 0.02, d: 2.1, rh: 1.05, wall: '#7a5a3c|1', roof: TH, foot: 0, frame: 0, ov: 0.34, oz: 0.26, sag: 0.1 }),
      -0.65,
      1.28,
      -0.35,
      H,
    );
    door(a, -0.65, 0.02, 0.52, { w: 0.44, h: 0.78, c: SH });
    win(a, -1.25, 0.5, 0.52, { w: 0.26, h: 0.26, glow: 1 });
    win(a, 0.0, 0.5, 0.52, { w: 0.26, h: 0.26, glow: 1 });
    chimney(a, -1.3, -0.7, 1.4, 2.75, 0.32, SD);
    // antlers over the door, big enough to see
    a.push(part(new THREE.SphereGeometry(0.12, 7, 6), '#cdb48c|0', [-0.65, 1.18, 0.66], [0, 0, 0], [0.8, 1.2, 0.8]));
    for (const s of [-1, 1]) {
      const P = [
        [0.05, 1.26],
        [0.3, 1.42],
        [0.42, 1.72],
        [0.36, 1.98],
      ];
      for (let i = 0; i < 3; i++)
        a.push(rod([-0.65 + s * P[i][0], P[i][1], 0.7], [-0.65 + s * P[i + 1][0], P[i + 1][1], 0.72], 0.055, '#e2cfa6|0', 5));
      a.push(
        rod([-0.65 + s * 0.3, 1.42, 0.7], [-0.65 + s * 0.22, 1.68, 0.78], 0.045, '#e2cfa6|0', 5),
        rod([-0.65 + s * 0.42, 1.72, 0.72], [-0.65 + s * 0.6, 1.86, 0.78], 0.045, '#e2cfa6|0', 5),
      );
    }
    // a hide on a frame, and a deer on the pole
    for (const x of [0.72, 1.72]) a.push(rod([x, 0, 0.95], [x, 1.32, 0.72], 0.07, C.beam));
    a.push(rod([0.66, 1.26, 0.73], [1.78, 1.26, 0.73], 0.06, C.beam), rod([0.66, 0.16, 0.92], [1.78, 0.16, 0.92], 0.06, C.beam));
    {
      const s = new THREE.Shape(
        [
          [-0.3, -0.42],
          [-0.42, -0.5],
          [-0.36, -0.2],
          [-0.3, 0.18],
          [-0.44, 0.44],
          [-0.18, 0.4],
          [0, 0.52],
          [0.18, 0.4],
          [0.44, 0.44],
          [0.3, 0.18],
          [0.36, -0.2],
          [0.42, -0.5],
          [0.3, -0.42],
          [0, -0.5],
        ].map((p) => new THREE.Vector2(...p)),
      );
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false });
      a.push(part(g, '#c08a55|6', [1.22, 0.72, 0.8], [-0.17, 0, 0]));
    }
    for (const x of [0.55, 1.85]) for (const s of [-1, 1]) a.push(rod([x, 0, -0.75 + s * 0.28], [x, 1.22, -0.75], 0.065, C.beam));
    a.push(
      rod([0.42, 1.18, -0.75], [1.98, 1.18, -0.75], 0.06, C.beam),
      part(
        lathe(
          [
            [0, -0.46],
            [0.12, -0.4],
            [0.17, -0.15],
            [0.15, 0.15],
            [0.17, 0.34],
            [0, 0.42],
          ],
          8,
        ),
        '#9a6238|0',
        [1.2, 0.8, -0.75],
        [0, 0, H],
      ),
    );
    for (const x of [0.86, 1.5]) for (const s of [-1, 1]) a.push(rod([x, 0.82, -0.75 + s * 0.05], [x + s * 0.05, 1.2, -0.75], 0.04, '#8a5530|0'));
    a.push(part(new THREE.SphereGeometry(0.11, 7, 5), '#9a6238|0', [1.72, 0.66, -0.72], [0, 0, 0], [1.3, 0.8, 0.8]));
    for (let i = 0; i < 3; i++) a.push(rod([0.42 + i * 0.09, 0, 0.62], [0.4 + i * 0.09, 0.95, 0.55], 0.022, CUT));
    return auto(a);
  },
  c_fisher: () => {
    const a = old('fishery', 1, 0, 1.8, 0, 0.06),
      b = [];
    for (let i = 0; i < 7; i++) b.push(bx(0.26, 0.07, 0.95, i % 2 ? C.wood : CUT, -0.9 + i * 0.3, 0.2, 1.75));
    for (const x of [-0.95, 0.0, 0.95]) b.push(cy(0.07, 0.08, 0.75, 7, LOG, x, -0.35, 2.12));
    for (const x of [-1.62, -0.98]) b.push(rod([x, 0.2, 1.4], [x, 1.95, 1.2], 0.07, C.beam));
    b.push(rod([-1.7, 1.85, 1.22], [-0.9, 1.85, 1.22], 0.06, C.beam));
    for (let i = 0; i < 4; i++) b.push(hang(-1.55 + i * 0.17, 1.82, 1.23, 0.5, i % 2 ? FISH : '#c3d3d8|9'));
    return [...a, ...raw(b)];
  },
  c_boat: () =>
    raw([
      part(
        lathe(
          [
            [0, 0],
            [0.2, 0.04],
            [0.36, 0.18],
            [0.42, 0.36],
            [0.36, 0.36],
            [0.28, 0.18],
            [0, 0.1],
          ],
          14,
        ),
        C.wood,
        [0, 0, 0],
        [0, 0, 0],
        [0.85, 1, 2.1],
      ),
      bx(0.6, 0.05, 0.18, CUT, 0, 0.24, 0.15),
      bx(0.56, 0.05, 0.16, CUT, 0, 0.24, -0.4),
      rod([-0.5, 0.36, -0.3], [0.55, 0.4, 0.55], 0.035, CUT),
    ]),
  c_dairy: () => {
    const a = [];
    shop(a, { w: 3.3, h: 1.0, d: 1.7, rh: 1.05, x: -0.1, z: -0.5, wall: '#fbf7ec|3', roof: TH, frame: 0 });
    const f = 0.36;
    door(a, -1.15, 0, f, { w: 0.44, h: 0.76, c: '#4f86a0|1' });
    for (const x of [-0.45, 1.05]) win(a, x, 0.42, f, { w: 0.32, h: 0.32, glow: 1, shut: '#4f86a0|1' });
    win(a, 1.56, 0.42, -0.5, { w: 0.3, h: 0.32, glow: 1, shut: '#4f86a0|1' }, H);
    win(a, -1.76, 0.42, -0.5, { w: 0.3, h: 0.32, glow: 1, shut: '#4f86a0|1' }, -H);
    chimney(a, -1.1, -0.8, 1.2, 2.55, 0.28, W);
    // the shelf of cheeses under its own little roof: yellow wheels, seen from far
    for (const x of [-0.3, 1.62]) a.push(post(x, 0.66, 1.42), post(x, 1.18, 1.2));
    a.push(part(box(2.25, 0.08, 0.95), TH, [0.66, 1.44, 0.9], [0.38, 0, 0]));
    for (const y of [0.3, 0.8]) a.push(bx(2.0, 0.06, 0.56, CUT, 0.66, y, 0.92));
    for (let i = 0; i < 5; i++) {
      a.push(part(cyl(0.2, 0.2, 0.15, 12), i % 2 ? CHEESE : '#f0c85a|0', [-0.1 + i * 0.38, 0.44, 0.94]));
      if (i < 4) a.push(part(cyl(0.2, 0.2, 0.15, 12), i % 3 ? '#f0c85a|0' : '#d99a34|0', [0.04 + i * 0.4, 0.94, 0.94]));
      if (i % 2) a.push(part(cyl(0.19, 0.19, 0.14, 12), '#e6ae3a|0', [-0.1 + i * 0.38, 0.59, 0.94]));
    }
    a.push(
      part(cyl(0.34, 0.34, 0.22, 14), CHEESE, [0.66, 1.86, 0.62], [H, 0, 0]),
      part(cyl(0.35, 0.35, 0.05, 14), '#c8862a|0', [0.66, 1.86, 0.62], [H, 0, 0]),
    ); // milk churns
    for (const [x, z, s] of [
      [-1.62, 0.88, 1],
      [-1.25, 1.12, 0.95],
      [-0.85, 0.92, 0.85],
    ])
      a.push(
        part(
          lathe(
            [
              [0, 0],
              [0.17 * s, 0],
              [0.19 * s, 0.08],
              [0.17 * s, 0.42 * s],
              [0.09 * s, 0.54 * s],
              [0.11 * s, 0.64 * s],
              [0, 0.65 * s],
            ],
            10,
          ),
          '#b9c3c6|9',
          [x, 0, z],
        ),
      );
    a.push(cy(0.13, 0.17, 0.5, 9, C.wood, 1.72, 0, 0.35), rod([1.72, 0.4, 0.35], [1.72, 0.95, 0.35], 0.035, CUT));
    return auto(a);
  },
  c_brewery: () => {
    const a = old('brewery', 1, 0, 1.62, 0, 0).map((g) => g.translate(-0.32, 0, 0)),
      b = []; // the copper pan, grown so that one sees it from the street's end
    b.push(
      part(
        lathe(
          [
            [0.6, 0],
            [0.66, 0.1],
            [0.6, 0.22],
          ],
          12,
        ),
        SD,
        [1.42, 0, 0.1],
      ),
      part(
        lathe(
          [
            [0.42, 0.18],
            [0.6, 0.4],
            [0.62, 0.7],
            [0.46, 0.98],
            [0.2, 1.16],
            [0.12, 1.5],
            [0.1, 1.52],
            [0, 1.52],
          ],
          16,
        ),
        '#a85a30|9',
        [1.42, 0, 0.1],
      ),
      part(cyl(0.63, 0.63, 0.05, 16), '#6e3a1e|9', [1.42, 0.7, 0.1]),
      rod([1.42, 1.48, 0.1], [0.92, 1.36, 0.1], 0.09, '#a85a30|9', 7),
      bx(0.34, 0.16, 0.05, '#ff9a3a|11', 1.42, 0.04, 0.75),
    );
    b.push(
      ...arm(-1.5, 1.75, 0.3),
      part(
        lathe(
          [
            [0, -0.24],
            [0.17, -0.24],
            [0.19, 0.06],
            [0.17, 0.12],
            [0, 0.12],
          ],
          10,
        ),
        C.wood,
        [-1.5, 1.44, 0.78],
      ),
      part(ico(0.17, 1), '#f8f0dc|0', [-1.5, 1.6, 0.78], [0, 0, 0], [1.1, 0.6, 1.1]),
      part(new THREE.TorusGeometry(0.1, 0.03, 5, 10), C.wood, [-1.5, 1.4, 0.98], [0, H, 0]),
    );
    return [...a, ...raw(b)];
  },
  c_orch0: () => tree(0),
  c_orch1: () => tree(1),
  c_orch2: () => tree(2),
  c_orch3: () => tree(3),
  c_hop0: () => hop(0),
  c_hop1: () => hop(1),
  c_hop2: () => hop(2),
  c_hop3: () => hop(3),
  c_ladder: () => {
    const a = [rod([-0.2, 0, 0.4], [-0.1, 1.7, 0], 0.05, CUT), rod([0.2, 0, 0.4], [0.1, 1.7, 0], 0.05, CUT)];
    for (let i = 1; i < 7; i++) {
      const t = i / 7;
      a.push(rod([-0.2 + 0.1 * t, 1.7 * t, 0.4 - 0.4 * t], [0.2 - 0.1 * t, 1.7 * t, 0.4 - 0.4 * t], 0.035, CUT));
    }
    return raw(a);
  },
  c_apples: () => {
    const a = [];
    for (const [x, z] of [
      [0, 0],
      [0.48, 0.1],
      [0.2, 0.46],
    ]) {
      a.push(bx(0.4, 0.26, 0.36, CUT, x, 0, z, x));
      for (let i = 0; i < 7; i++)
        a.push(part(ico(0.075), i % 3 ? '#c8301c|0' : '#dd9a34|0', [x + Math.sin(i * 2.4) * 0.11, 0.29, z + Math.cos(i * 2.4) * 0.1]));
    }
    return raw(a);
  },
  c_shelter: () => {
    const a = [];
    for (const x of [-0.85, 0.85]) a.push(post(x, 0.45, 1.0), post(x, -0.45, 0.8));
    a.push(
      bx(1.75, 0.72, 0.07, C.wood, 0, 0.05, -0.48),
      bx(0.07, 0.72, 0.9, C.wood, -0.86, 0.05, 0),
      part(box(2.1, 0.12, 1.35), TH, [0, 1.02, 0.02], [-0.2, 0, 0]),
      part(orbG(0.42), '#cfa552|2', [0.2, 0.1, -0.15], [0, 0, 0], [1.4, 0.8, 0.8]),
    );
    return auto(a);
  },
  c_trough: () =>
    raw([
      bx(1.1, 0.24, 0.42, C.wood, 0, 0.05, 0),
      bx(0.98, 0.04, 0.3, '#69a9b8|0', 0, 0.26, 0),
      bx(0.1, 0.12, 0.46, C.beam, -0.38, 0, 0),
      bx(0.1, 0.12, 0.46, C.beam, 0.38, 0, 0),
    ]),
});
function orbG(r) {
  return new THREE.SphereGeometry(r, 9, 6);
}

// ---- what a building shows. at(shape,x,y,z,turn,sx,sy,sz,{roof}) h.smoke.push([x,y,z,k,1]): the 1 says "only while they work"
const edge = (q, at, s, k0) => {
  const w = q.w / 2 - 0.08,
    d = q.d / 2 - 0.08;
  for (let i = 0; i < Math.round(q.w); i++) {
    const x = -w + 0.5 + (i * (2 * w - 1)) / (q.w - 1);
    at(k0, x, 0, -d, 0, 1.02);
    if (Math.abs(x) > 0.9) at(k0, x, 0, d, 0, 1.02);
  }
  for (let i = 0; i < Math.round(q.d); i++) {
    const z = -d + 0.5 + (i * (2 * d - 1)) / (q.d - 1);
    at(k0, -w, 0, z, H, 1.02);
    at(k0, w, 0, z, H, 1.02);
  }
  return [w, d];
};
export function food(q, at, h, s) {
  switch (q.sub) {
    case 'bakery':
      at('c_bakery', 0, 0, 0, 0, 1, 1, 1, { roof: 8 });
      h.smoke.push([0.84, 3.05, -0.68, 0.55, 1]);
      h.lamp(0.8, 0.6, 0.95, 1.0);
      at('p_wood', 1.55, 0, -0.9, 0, 0.9);
      return 1;
    case 'butcher':
      at('c_butcher', 0, 0, 0, 0, 1, 1, 1, { roof: s(3) < 0.5 ? 12 : 8 });
      h.lamp(1.4, 1.0, 0.6, 0.7);
      return 1;
    case 'smokehouse':
      at('c_smoke', 0, 0, 0);
      for (const [x, z, k] of [
        [-0.75, 0.1, 0.75],
        [-0.75, -0.7, 0.65],
      ])
        h.smoke.push([x, 3.35, z, k, 1]);
      h.lamp(-0.75, 0.9, 0.85, 0.6);
      return 1;
    case 'hunter':
      at('c_hunter', 0, 0, 0, 0, 1, 1, 1, { roof: 11 });
      h.smoke.push([-1.3, 2.85, -0.7, 0.25]);
      h.lamp(-0.1, 1.0, 0.8, 0.6);
      return 1;
    case 'quay': // a fisher's hut until the quay has a picture of its own
    case 'fisher': {
      const k = h.turn || 0,
        C1 = [1, 0, -1, 0][k],
        S1 = [0, 1, 0, -1][k],
        T = (x, z) => [C1 * x + S1 * z, -S1 * x + C1 * z],
        [a, b] = T(0, -0.15),
        [e, g] = T(1.15, 1.45),
        [l, m] = T(-1.6, 1.6);
      at('c_fisher', a, 0, b, k * H, 1, 1, 1, { roof: 9 });
      at('c_boat', e, 0.02, g, 0.9 + k * H);
      h.lamp(l, 1.4, m, 0.7);
      return 1;
    }
    case 'dairy':
      at('c_dairy', 0, 0, 0, 0, 1, 1, 1, { roof: s(3) < 0.5 ? 11 : 10 });
      h.smoke.push([-1.1, 2.65, -0.8, 0.22]);
      h.lamp(-1.5, 1.0, 0.6, 0.6);
      return 1;
    case 'brewery':
      at('c_brewery', 0, 0, 0, 0, 1, 1, 1, { roof: 10 });
      h.smoke.push([-1.29, 2.9, -0.68, 0.6, 1]);
      h.smoke.push([1.42, 1.6, 0.1, 0.35, 1]);
      h.lamp(1.42, 0.3, 1.0, 0.8);
      return 1;
    case 'pasture': {
      if (q.dead) return 1;
      const [w, d] = edge(q, at, s, s(1) < 0.35 ? 'p_hedge' : 'p_fence');
      at('c_shelter', -w + 1.25, 0, -d + 0.85, 0, 1, 1, 1, { roof: 11 });
      at('c_trough', w - 1.1, 0, -d + 0.7, 0.1);
      at('p_hay', w - 0.8, 0, d - 0.9, 0, 0.85, 0.85, 0.85);
      return 1;
    }
    case 'orchard': {
      if (q.dead) return 1;
      const [w, d] = edge(q, at, s, 'p_fence'),
        old1 = age(year.c, q);
      let n = 0;
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 4; i++) {
          const x = (i - 1.5) * 1.62 + (s(n + 20) - 0.5) * 0.22,
            z = (j - 1) * 1.42 + (s(n + 40) - 0.5) * 0.2;
          if (n++ === 8) continue;
          const k = (0.84 + 0.22 * s(n + 60)) * (0.42 + 0.58 * old1);
          at('c_orch' + year.o, x, 0, z, s(n + 80) * 6.28, k, k * (0.94 + 0.12 * s(n + 9)), k);
        }
      at('c_ladder', -0.55, 0, 0.55, 0.5);
      if (year.o === 3 && old1 > 0.3) at('c_apples', -w + 0.55, 0, d - 0.95, 0.2);
      else at('p_crate', -w + 0.7, 0, d - 0.7, 0.3);
      return 1;
    }
    case 'hopfield': {
      if (q.dead) return 1;
      const w = q.w / 2 - 0.75,
        d = q.d / 2 - 0.75;
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 5; i++) {
          const x = -w + (i * 2 * w) / 4 - 0.1,
            z = -d + (j * 2 * d) / 3;
          at('c_hop' + year.h, x, 0, z, 0, i < 4 ? (2 * w) / 4 / 1.25 : 0.35, 0.92 + 0.14 * s(i * 7 + j), i < 4 ? 1 : 0.9);
        }
      for (const x of [-w - 0.45, w + 0.45]) for (let j = 0; j < 4; j++) at('p_fence', x, 0, -1.8 + j * 1.2, H, 1.05);
      if (year.h === 0) at('p_wood', 0, 0, d + 0.45, 0.1, 1.3);
      else if (year.h === 3) at('p_crate', w - 0.2, 0, d + 0.5, 0.3);
      return 1;
    }
  }
  return 0;
}

// a fishing hut turns its landing to the side with the most water: 0..3 quarter turns. Its ground is square, so nothing else changes
export const seaward = (q, w) => {
  if (q.sub !== 'fisher') return 0;
  const N = w.N,
    HF = w.HALF;
  let best = 0,
    bs = 0;
  for (let k = 0; k < 4; k++) {
    const a = (q.angle || 0) + k * H,
      s = Math.sin(a),
      c = Math.cos(a);
    let n = 0;
    for (let v = 2.5; v < 9; v++)
      for (let u = -3; u <= 3; u++) {
        const i = Math.floor(q.p.x + c * u + s * v + HF),
          j = Math.floor(q.p.y - s * u + c * v + HF),
          t = i < 0 || j < 0 || i >= N || j >= N ? 0 : w.ground[j * N + i];
        if (t === 3 || t === 5) n += 1 / v;
      }
    if (n > bs + 0.01) {
      bs = n;
      best = k;
    }
  }
  return best;
};

// ---- where people of these trades stand. Returns 1 if the building was one of ours
export function foodSpots(q, add, L, pair, sea) {
  const f = q.angle || 0,
    d = q.d / 2,
    w = q.w / 2;
  switch (q.sub) {
    case 'bakery':
      add(L(q, 0.75, d + 0.45), { pose: 5, face: f + PI, sub: 'food', w: 3 });
      add(L(q, -0.8, d + 0.6), { pose: 4, give: 4, face: f + PI, sub: 'shop', w: 2 });
      return 1;
    case 'butcher':
      add(L(q, 1.35, d + 0.5), { pose: 2, item: 3, face: f + PI, sub: 'food', w: 3 });
      add(L(q, -0.5, d + 0.6), { pose: 4, give: 4, face: f + PI, sub: 'shop', w: 2 });
      return 1;
    case 'smokehouse':
      add(L(q, 1.0, d + 0.5), { pose: 2, item: 3, face: f + PI, sub: 'food', w: 3 });
      return 1;
    case 'hunter':
      add(L(q, 1.2, d + 0.5), { pose: 2, item: 2, face: f + PI, sub: 'food', w: 2.5 });
      return 1;
    case 'fisher':
      add(L(q, 0.4, d + 0.6), { pose: 6, face: f + PI, sub: 'food', w: 3 });
      add(L(q, -1.2, d + 0.6), { pose: 4, face: f + PI, sub: 'food', w: 1.5 });
      return 1;
    case 'dairy':
      add(L(q, -1.2, d + 0.55), { pose: 6, face: f + PI, sub: 'food', w: 2.5 });
      add(L(q, 0.7, d + 0.55), { pose: 4, give: 4, face: f + PI, sub: 'shop', w: 2 });
      return 1;
    case 'brewery':
      add(L(q, 1.3, d + 0.5), { pose: 6, face: f + PI, sub: 'food', w: 2.5 });
      pair(L(q, -0.6, d + 0.9), f, { sub: 'fun', late: 1, w: 1.4 });
      return 1;
    case 'pasture':
      add(L(q, w - 1.1, -d + 1.5), { pose: 4, item: 8, give: 8, face: f + PI, sub: 'food', w: 3 });
      add(L(q, -0.6, 0.4), { pose: 4, face: f, sub: 'food', w: 1.5 });
      return 1;
    case 'orchard':
    case 'hopfield':
      if (sea < 3)
        for (const [u, v] of [
          [-0.8, 0.72],
          [1.6, -0.7],
        ])
          add(L(q, u, v), sea === 2 ? { pose: 3, give: 4, face: f + u, sub: 'food', w: 4 } : { pose: 1, item: 1, face: f + u, sub: 'food', w: 2.5 });
      return 1;
  }
  return 0;
}
export function foodBeasts(mine, put, L) {
  for (const q of mine)
    if (q.sub === 'pasture' && !q.dead) {
      const h = (k) => hsh(q.id, k);
      for (let i = 0; i < 5; i++) put('sheep', L(q, -1.3 + (h(i) - 0.5) * 2.2, 0.5 + (h(i + 9) - 0.5) * 1.6), 1.5, 0.95 + 0.15 * h(i), h(i + 20));
      for (let i = 0; i < 3; i++) put('cow', L(q, 1.5 + (h(i + 30) - 0.5) * 1.8, (i - 1) * 0.9), 1.4, 1, h(i + 40));
    }
}

// ---- goods on the move: people with a load in their arms, and handcarts for what is heavy
const tray = (...l) => M([bx(0.44, 0.12, 0.34, C.wood, 0, 0, 0), ...l.flat()]),
  some = (n, f) => Array.from({ length: n }, (_, i) => f(i, Math.sin(i * 2.4) * 0.11, Math.cos(i * 2.4) * 0.08)).flat(),
  sk = (x, z, c) => orb(0.17, c, x, 0.17, z, [1, 1, 0.85], 7, 5),
  kegG = (x, z) => barrel(x, 0.02, z, 0.85);
const LOADS = {
  grain: () =>
    M(
      some(5, (i) =>
        part(
          lathe(
            [
              [0.05, -0.24],
              [0.05, 0],
              [0.12, 0.16],
              [0.05, 0.28],
              [0, 0.28],
            ],
            7,
          ),
          i % 2 ? '#e2b84e|2' : '#d2a53e|2',
          [(i - 2) * 0.085, 0.14 + 0.05 * (i % 2), 0],
          [1.35, 0.15 * (i - 2), 0],
        ),
      ),
    ),
  flour: () => M([sk(-0.13, 0, '#f3ecd8|6'), sk(0.14, 0.03, '#e8dfc6|6'), orb(0.15, '#f6f0e0|6', 0, 0.38, 0, [1.1, 0.8, 0.9], 7, 5)]),
  bread: () => tray(some(7, (i, x, z) => loaf(x, 0.17 + (i > 4 ? 0.09 : 0), z, 0.9, ['#c98436|0', '#dca04c|0', '#b0702c|0'][i % 3], i))),
  meat: () =>
    tray(
      some(4, (i, x, z) => part(new THREE.SphereGeometry(0.13, 7, 5), i % 2 ? MEAT : '#c65a48|0', [x, 0.17, z], [0, i, 0], [1.1, 0.7, 0.8])),
      part(cyl(0.025, 0.025, 0.2, 5), FAT, [0.2, 0.2, 0], [0, 0, 1]),
    ),
  smoked: () =>
    tray(
      some(5, (i, x, z) =>
        fish(0.42, i % 2 ? '#a9702f|9' : '#84501f|9')
          .rotateX(H)
          .translate((i - 2) * 0.08, 0.17 + (i % 2) * 0.04, 0),
      ),
    ),
  fish: () =>
    tray(
      some(6, (i, x, z) =>
        fish(0.42, i % 2 ? FISH : '#c9d8dc|9')
          .rotateX(H)
          .translate((i - 2.5) * 0.075, 0.17 + (i % 2) * 0.05, 0),
      ),
    ),
  fruit: () => tray(some(12, (i, x, z) => part(ico(0.068), i % 4 ? '#c8301c|0' : '#e0a03a|0', [x * 1.4, 0.16 + (i > 7 ? 0.08 : 0), z * 1.4]))),
  cheese: () =>
    M([
      cheeseG(0.21, 0.13).translate(0, 0.08, 0),
      cheeseG(0.2, 0.13, '#f0c85a|0').translate(0.03, 0.21, 0),
      cheeseG(0.17, 0.12, '#d99a34|0').translate(-0.02, 0.33, 0),
    ]),
  hops: () =>
    M([orb(0.24, '#93a452|6', 0, 0.22, 0, [1.2, 1, 0.9], 8, 6), ...some(7, (i, x, z) => part(ico(0.06), '#c9d874|0', [x * 1.3, 0.43, z * 1.3]))]),
  beer: () => M([...kegG(-0.0, 0)]),
  milk: () =>
    M(
      [
        [-0.13, 0],
        [0.15, 0.03],
      ].map(([x, z]) =>
        part(
          lathe(
            [
              [0, 0],
              [0.12, 0],
              [0.13, 0.06],
              [0.12, 0.28],
              [0.06, 0.36],
              [0.08, 0.43],
              [0, 0.44],
            ],
            9,
          ),
          '#c2ccd0|9',
          [x, 0, z],
        ),
      ),
    ),
};
const HEAVY = new Set(['grain', 'flour', 'hops', 'beer', 'fruit', 'milk']),
  LIKE = { smoked: 'smoked', plain: 'grain', wheat: 'grain', apples: 'fruit', ale: 'beer' };
const barrow = () => {
  const a = [bx(0.72, 0.06, 0.86, C.wood, 0, 0.36, 0)];
  for (const s of [-1, 1])
    a.push(
      bx(0.05, 0.2, 0.86, C.wood, s * 0.36, 0.4, 0),
      rod([s * 0.3, 0.38, -0.4], [s * 0.24, 0.52, -1.02], 0.05, C.beam),
      ...wheel(s * 0.44, 0.25, 0.1, 0.25, 1),
    );
  a.push(
    bx(0.72, 0.2, 0.05, C.wood, 0, 0.4, 0.42),
    bx(0.06, 0.34, 0.06, C.beam, 0.28, 0.02, -0.36),
    bx(0.06, 0.34, 0.06, C.beam, -0.28, 0.02, -0.36),
  );
  return M(a);
};
// the sign: a board on a chain with a mark that says "nothing happens here"
const signG = () =>
  M([
    bx(0.86, 0.86, 0.07, '#4a2f1a|1', 0, -0.43, 0),
    bx(0.74, 0.74, 0.09, '#f0c14a|0', 0, -0.37, 0),
    bx(0.14, 0.36, 0.12, '#5a1f12|0', 0, -0.1, 0),
    part(cyl(0.085, 0.085, 0.12, 8), '#5a1f12|0', [0, -0.23, 0], [H, 0, 0]),
    part(con(0.16, 0.22, 4), '#4a2f1a|1', [0, -0.54, 0], [PI, PI / 4, 0]),
  ]);

// does this building work now? pl.halt tells which stand still (one whose goods find no room still works); no hands is no work either
export const idle = (pl, q) =>
  !!((pl.halt?.[q.id] && !/store( of \w+)? is full/.test(pl.halt[q.id].why)) || (pl.jobs || []).some((j) => j.id === q.sub && !j.n));

// made through memo: it leaves the row of chance numbers as it was, so the stones of a siege keep their grain
export class Carriers {
  constructor(scene) {
    this.cart = new Props(scene, memo('foodcart', barrow), 24);
    this.sign = new Props(scene, memo('foodsign', signG), 60, 0);
    this.load = {};
    for (const g in LOADS) this.load[g] = new Props(scene, memo('foodload' + g, LOADS[g]), 24);
    this.L = new Map();
    this.t = 0;
  }
  clear(K) {
    for (const l of this.L.values()) for (const p of l.men) K?.drop(p.i);
    this.L.clear();
    this.end();
  }
  end() {
    this.cart.end();
    this.sign.end();
    for (const g in this.load) this.load[g].end();
  }
  // P: the people of the land. Called once a picture, after they moved and before they are drawn
  draw(P, c, dt, o) {
    this.t += dt;
    const K = P.crowd,
      w = c.land;
    for (const [id, l] of this.L)
      if (!P.towns.has(id)) {
        for (const p of l.men) K.drop(p.i);
        this.L.delete(id);
      }
    for (const T of P.towns.values()) {
      if (!T.spots) continue;
      let l = this.L.get(T.id);
      if (!l) this.L.set(T.id, (l = { men: [], flows: [], at: 0, fresh: 1 }));
      const pl = T.pl;
      if (this.t >= l.at) {
        l.at = this.t + 1.5;
        l.flows = (flows_seen(c, pl) || [])
          .filter((f) => f.share > 0 && LOADS[LIKE[f.good] || f.good] && w.pieces.get(f.from) && w.pieces.get(f.to))
          .sort((a, b) => b.share - a.share);
        if (l.at > 0)
          l.halt = Object.keys(pl.halt || {})
            .filter((k) => pl.halt[k])
            .map(Number);
      }
      const rest = o.night || o.siege(T),
        want = rest ? 0 : Math.min(o.far > 75 ? 5 : 12, Math.ceil(l.flows.length * 1.3));
      while (l.men.length < want && (l.fresh || Math.random() < dt * 2)) {
        const f = this.pick(l);
        if (!f || !this.start(P, T, l, f, l.fresh)) break;
      }
      l.fresh = 0;
      for (let k = l.men.length - 1; k >= 0; k--)
        if (!this.step(P, T, l.men[k], w, dt, rest)) {
          K.drop(l.men[k].i);
          l.men.splice(k, 1);
        }
      if (o.mine(pl) && !o.siege(T))
        for (const id of l.halt || []) {
          const q = w.pieces.get(id);
          if (!q || q.dead) continue;
          const s = Math.min(2.2, 0.75 + o.far * 0.012);
          this.sign.at(
            q.p.x,
            w.height(q.p) + (FIELD.has(q.sub) ? 1.9 : q.h + 1.7) + s * 0.5 + 0.07 * Math.sin(this.t * 2 + id),
            q.p.y,
            0,
            o.yaw,
            0,
            s,
            0,
            0.5,
            0.35,
          );
        }
    }
    this.end();
  }
  // the flow with the fewest people on it for its share
  pick(l) {
    let b = null,
      v = 1e9;
    for (const f of l.flows) {
      const n = l.men.filter((p) => p.from === f.from && p.to === f.to && p.good === f.good).length,
        k = (n + 0.5) / Math.min(1, 0.3 + f.share);
      if (k < v && n < 2) {
        v = k;
        b = f;
      }
    }
    return b;
  }
  gate(T, q) {
    const a = q.angle || 0,
      d = q.d / 2 + 0.75;
    return T.open({ x: q.p.x + Math.sin(a) * d, y: q.p.y + Math.cos(a) * d });
  }
  start(P, T, l, f, any) {
    const w = T.P.c.land,
      A = w.pieces.get(f.from),
      B = w.pieces.get(f.to);
    if (!A || !B) return false;
    const a = this.gate(T, A),
      b = this.gate(T, B);
    if (!a || !b) return false;
    let p0 = a;
    if (any) {
      const k = Math.random() * 0.8;
      p0 = T.open({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }) || a;
    }
    const K = P.crowd,
      i = K.take(l.men.length % 3 === 1 ? 'woman' : 'man', p0.x, w.height(p0), p0.y, 0);
    if (i < 0) return false;
    K.who[i] = P.plain(T.pl.owner, w);
    const v = 0.8 + 0.4 * Math.random();
    K.tone.set([0.24 * v, 0.13 * v, 0.07 * v], i * 3);
    l.men.push({
      i,
      x: p0.x,
      y: p0.y,
      vx: 0,
      vy: 0,
      yaw: 0,
      a,
      b,
      back: 0,
      wait: 0,
      from: f.from,
      to: f.to,
      good: f.good,
      cart: HEAVY.has(LIKE[f.good] || f.good),
    });
    return true;
  }
  step(P, T, p, w, dt, rest) {
    const K = P.crowd,
      g = p.back ? p.a : p.b,
      D = Math.hypot(g.x - p.x, g.y - p.y);
    let vx = 0,
      vy = 0;
    if (p.wait > 0) {
      p.wait -= dt;
      if (p.wait <= 0) {
        if (p.back || rest) return false;
        p.back = 1;
      }
    } else if (D < 0.4) p.wait = 1.6;
    else {
      let tx = g.x,
        ty = g.y;
      if (D > 1.3) {
        const cell = T.cell(g.x, g.y),
          F = cell < 0 ? null : T.way(cell);
        if (!F) {
          tx = p.x;
          ty = p.y;
        } else {
          const c = T.cell(p.x, p.y);
          if (c < 0 || F[c] === 65535) return false;
          let b = F[c],
            bi = -1;
          const W = T.W,
            x = c % W,
            y = (c / W) | 0;
          for (let dy = -1; dy < 2; dy++)
            for (let dx = -1; dx < 2; dx++) {
              const X = x + dx,
                Y = y + dy;
              if ((!dx && !dy) || X < 0 || Y < 0 || X >= W || Y >= T.H) continue;
              if (dx && dy && !(T.mask[y * W + X] && T.mask[Y * W + x])) continue;
              const n = Y * W + X,
                v = F[n] + (dx && dy ? 0.4 : 0);
              if (F[n] !== 65535 && v < b) {
                b = v;
                bi = n;
              }
            }
          if (bi >= 0) {
            tx = (bi % W) + T.x0 - T.hf + 0.5;
            ty = ((bi / W) | 0) + T.y0 - T.hf + 0.5;
          }
        }
      }
      const l = Math.hypot(tx - p.x, ty - p.y),
        v = l < 0.03 ? 0 : p.cart ? 0.95 : 1.1,
        k = Math.min(1, dt * (p.cart ? 3.5 : 6));
      p.vx += ((l ? (tx - p.x) / l : 0) * v - p.vx) * k;
      p.vy += ((l ? (ty - p.y) / l : 0) * v - p.vy) * k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      vx = p.vx;
      vy = p.vy;
    }
    const sp = Math.hypot(vx, vy);
    if (sp > 0.15) {
      const d = Math.atan2(vx, vy) - p.yaw;
      p.yaw += (d - Math.round(d / 6.2832) * 6.2832) * Math.min(1, dt * 5);
    }
    const i = p.i,
      h = w.height({ x: p.x, y: p.y });
    K.face[i] = p.yaw;
    K.act[i] = sp > 0.15 ? 1 : 0;
    K.item[i] = 0;
    const full = !p.back;
    K.pose[i] = p.cart || full ? 6 : 0;
    K.set(i, p.x, h, p.y, dt ? vx : 0, dt ? vy : 0);
    const s = Math.sin(p.yaw),
      c = Math.cos(p.yaw),
      L = this.load[LIKE[p.good] || p.good];
    if (p.cart) {
      const x = p.x + s * 1.28,
        z = p.y + c * 1.28,
        y = w.height({ x, y: z });
      this.cart.at(x, y, z, -Math.atan2(y - h, 1.28), p.yaw, 0, 1);
      if (full) L.at(x, y + 0.4, z, 0, p.yaw, 0, 1.35);
    } else if (full) L.at(p.x + s * 0.36, h + 0.42, p.y + c * 0.36, 0, p.yaw, 0, 0.95);
    return true;
  }
}

// ---- now and then one hears them, softly and only from close by: a cow or a sheep, the bakery's bell in the morning, the brewery's bubbling. sound = the game's Sound
let quiet = 12;
export function foodSound(sound, c, cam, dt) {
  if ((quiet -= dt) > 0) return;
  quiet = 4;
  const f = cam.focus,
    d = cam.dist,
    h = c.hour || 0;
  if (!f || d > 44 || h < 5.8 || h > 20) return;
  const L = [];
  for (const q of c.land.pieces.values()) {
    if (q.dead || (q.sub !== 'pasture' && q.sub !== 'bakery' && q.sub !== 'brewery')) continue;
    const r = Math.hypot(q.p.x - f.x, q.p.y - f.y);
    if (r > 17 || (q.sub === 'bakery' && h > 10)) continue;
    const p = c.places.get(q.place);
    if (p?.siege || (p && idle(p, q))) continue;
    L.push([q, r]);
  }
  if (!L.length) return;
  const [q, r] = L[Math.floor(Math.random() * L.length)],
    v = (1 - r / 22) * (1 - d / 70),
    a = Math.atan2(q.p.x - f.x, q.p.y - f.y) - (cam.yaw || 0),
    n = q.sub === 'bakery' ? 'bakebell' : q.sub === 'brewery' ? 'bubble' : Math.random() < 0.45 ? 'moo' : 'baa';
  if (sound.play(n, { moo: 0.2, baa: 0.15, bakebell: 0.13, bubble: 0.16 }[n] * v, 0.92 + 0.16 * Math.random(), Math.sin(a) * Math.min(1, r / 12)))
    quiet = 22 + Math.random() * 34;
}
