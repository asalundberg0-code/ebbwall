// The Scriptorium: 1 a long room with tall windows and drying sheets, 2 a stone hall with a gallery, 3 the School (a clock turret, benches under a tree) or the Copy house (two gables, chests of books, a cart).
import * as THREE from 'three';
import { G, auto, CL, CL2, slot, arch } from './kit.js';
import { part, house, bx, cy, rod, put, win, door, chimney, C, orb, lathe, clump } from './models.js';
const PI = Math.PI,
  H = PI / 2,
  box = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl = (a, c, h, n = 8) => new THREE.CylinderGeometry(a, c, h, n, 1),
  W = '#f1ece0|3',
  LS = '#d9d0bb|4',
  SW = '#b8ae98|4',
  RT = '#a5583c|5',
  GL = '#ffc65a|11',
  PAPER = '#f6efdc|0',
  WD = '#7a5636|1',
  GOLD = '#e8b63c|9',
  BK = ['#8a3a2e|0', '#355f7a|0', '#5d7a3a|0', '#7a4a7a|0', '#b8862f|0'];
const au = (l) => [...auto(l.filter((g) => !g.attributes.sl)), ...l.filter((g) => g.attributes.sl)],
  own = (g) => slot(g, 0);
const hall = (a, o) =>
  put(
    a,
    house({
      w: o.d,
      h: o.h,
      d: o.w,
      rh: o.rh,
      wall: o.wall || W,
      roof: RT,
      foot: SW,
      frame: o.frame ?? 1,
      posts: o.posts || 5,
      ov: 0.18,
      oz: 0.14,
      sag: 0.02,
    }),
    o.x || 0,
    o.y || 0,
    o.z || 0,
    H,
  );
const gab = (a, o) =>
  put(
    a,
    house({ w: o.w, h: o.h, d: o.d, rh: o.rh, wall: o.wall || W, roof: RT, foot: SW, frame: o.frame ?? 1, posts: 3, ov: 0.14, oz: 0.12, sag: 0.01 }),
    o.x,
    o.y || 0,
    o.z,
  );
const tall1 = (a, x, y, z, w = 0.42, h = 1.1, r = 0) =>
  put(
    a,
    [
      part(arch(w + 0.16, h + 0.1, 0.07, 7), LS, [0, -0.04, -0.03]),
      part(arch(w, h, 0.09, 7), GL, [0, 0, -0.03]),
      bx(0.04, h * 0.92, 0.05, C.beam, 0, 0, 0.07),
      bx(w, 0.04, 0.05, C.beam, 0, h * 0.45, 0.07),
      bx(w + 0.24, 0.07, 0.16, LS, 0, -0.08, 0.02),
    ],
    x,
    y,
    z,
    r,
  );
const open = (a, x, y, z, s = 1, r = 0) =>
  put(
    a,
    [
      own(part(box(0.4 * s, 0.05 * s, 0.52 * s), PAPER, [-0.2 * s, 0, 0], [0, 0, 0.22])),
      own(part(box(0.4 * s, 0.05 * s, 0.52 * s), PAPER, [0.2 * s, 0, 0], [0, 0, -0.22])),
      own(part(box(0.86 * s, 0.03 * s, 0.58 * s), BK[0], [0, -0.07 * s, 0])),
    ],
    x,
    y,
    z,
    r,
  );
const sign = (a, x, y, z) => {
  a.push(rod([x, y + 0.42, z - 0.5], [x, y + 0.42, z + 0.08], 0.05, C.beam));
  put(
    a,
    [
      own(part(box(0.06, 0.44, 0.3), PAPER, [0, 0, -0.16], [0, 0.2, 0])),
      own(part(box(0.06, 0.44, 0.3), PAPER, [0, 0, 0.16], [0, -0.2, 0])),
      own(bx(0.05, 0.5, 0.05, BK[0], 0, -0.25, 0)),
    ],
    x,
    y + 0.08,
    z + 0.02,
    0,
  );
};
const sheets = (a, x, z, w) => {
  for (const s of [-1, 1]) a.push(bx(0.07, 1.35, 0.07, C.beam, x + (s * w) / 2, 0, z));
  a.push(rod([x - w / 2, 1.3, z], [x + w / 2, 1.3, z], 0.03, C.rope));
  const n = Math.round(w / 0.34);
  for (let i = 0; i < n; i++)
    a.push(
      own(part(box(0.25, 0.36, 0.02), i % 3 === 1 ? '#efe0b8|0' : PAPER, [x - w / 2 + ((i + 0.5) * w) / n, 1.1, z], [i % 2 ? 0.1 : -0.08, 0, 0])),
    );
};
const desk = (a, x, z, r = 0) =>
  put(
    a,
    [
      bx(0.07, 0.55, 0.07, C.beam, -0.28, 0, 0),
      bx(0.07, 0.55, 0.07, C.beam, 0.28, 0, 0),
      part(box(0.75, 0.05, 0.5), WD, [0, 0.62, 0], [0.42, 0, 0]),
      own(part(box(0.36, 0.02, 0.28), PAPER, [0, 0.67, 0.0], [0.42, 0, 0])),
      own(orb(0.05, '#2a2420|0', 0.3, 0.76, -0.12, 1, 5, 4)),
      bx(0.6, 0.05, 0.22, WD, 0, 0.32, 0.52),
      bx(0.05, 0.32, 0.05, C.beam, -0.24, 0, 0.52),
      bx(0.05, 0.32, 0.05, C.beam, 0.24, 0, 0.52),
    ],
    x,
    0,
    z,
    r,
  );
const books = (a, x, y, z, n = 4, r = 0) => {
  const l = [];
  for (let i = 0; i < n; i++) l.push(own(bx(0.36 - 0.02 * (i % 2), 0.075, 0.26, BK[(i * 3 + n) % 5], 0.02 * ((i % 3) - 1), i * 0.08, 0, i * 0.25)));
  put(a, l, x, y, z, r);
};
const chest = (a, x, z, r = 0) =>
  put(
    a,
    [
      bx(0.75, 0.36, 0.44, WD, 0, 0, 0),
      bx(0.8, 0.06, 0.48, C.iron, 0, 0.12, 0),
      part(box(0.78, 0.06, 0.46), WD, [0, 0.56, -0.22], [-1.2, 0, 0]),
      ...[0, 1, 2, 3].map((i) => own(bx(0.14, 0.1, 0.32, BK[i], -0.24 + i * 0.16, 0.34, 0))),
    ],
    x,
    0,
    z,
    r,
  );
Object.assign(G, {
  c_script: () => {
    const a = [];
    hall(a, { w: 3.9, d: 2.3, h: 1.75, rh: 1.25, z: -0.55 });
    for (const x of [-1.35, -0.55, 1.35]) tall1(a, x, 0.62, 0.62);
    for (const x of [-1.2, -0.2, 0.8]) tall1(a, x, 0.62, -1.72, 0.42, 1.05, PI);
    door(a, 0.45, 0, 0.62, { w: 0.5, h: 1.05 });
    sign(a, 0.95, 1.45, 0.98);
    chimney(a, 1.35, -0.95, 1.7, 3.35, 0.3);
    sheets(a, -1.45, 1.45, 1.6);
    desk(a, 0.0, 1.45, 0.3);
    books(a, 1.6, 0, 1.15, 5, 0.4);
    a.push(bx(1.0, 0.1, 0.5, SW, 0.45, -0.02, 0.95));
    return au(a);
  },
  c_script2: () => {
    const a = [];
    hall(a, { w: 4.3, d: 2.5, h: 2.7, rh: 1.5, z: -0.55, wall: LS, frame: 0 });
    for (const x of [-1.65, -0.95, 1.15, 1.75]) tall1(a, x, 0.55, 0.72, 0.4, 1.0);
    for (const x of [-1.6, -0.8, 0, 0.8, 1.6]) {
      tall1(a, x, 1.75, 0.72, 0.36, 0.75);
      tall1(a, x, 1.2, -1.82, 0.42, 1.15, PI);
    }
    gab(a, { x: 0.1, z: 0.55, w: 1.3, d: 1.0, h: 1.65, rh: 0.8 });
    door(a, 0.1, 0, 1.06, { w: 0.55, h: 1.1 });
    sign(a, 1.0, 1.5, 1.06);
    chimney(a, -1.7, -0.95, 2.6, 4.6, 0.34);
    sheets(a, -1.6, 1.55, 1.4);
    desk(a, 1.35, 1.5, -0.2);
    books(a, 1.95, 0, 1.0, 6, 0.4);
    a.push(bx(1.2, 0.12, 0.5, SW, 0.1, -0.02, 1.35));
    open(a, 0.1, 2.62, 1.08, 0.5);
    return au(a);
  },
  // the School: a hall with a clock turret and a row of learners' benches under a tree
  c_script3a: () => {
    const a = [];
    hall(a, { w: 4.4, d: 2.2, h: 2.8, rh: 1.6, z: -0.8, wall: LS, frame: 0 });
    gab(a, { x: -1.35, z: 0.0, w: 1.5, d: 2.6, h: 2.8, rh: 1.3, wall: LS, frame: 0 });
    for (const y of [0.55, 1.75]) {
      tall1(a, -1.35, y, 1.31, 0.5, 0.95);
      for (const x of [0, 0.75, 1.5]) tall1(a, x, y, 0.31, 0.42, 0.9);
      for (const x of [-1.5, -0.5, 0.5, 1.5]) tall1(a, x, y, -1.91, 0.42, 0.9, PI);
    }
    door(a, -0.3, 0, 0.31, { w: 0.5, h: 1.1 });
    a.push(
      bx(0.95, 2.4, 0.95, LS, 0.35, 3.6, -0.8),
      bx(1.12, 0.14, 1.12, LS, 0.35, 5.85, -0.8),
      part(new THREE.ConeGeometry(0.88, 1.9, 4), RT, [0.35, 6.9, -0.8], [0, PI / 4, 0]),
      own(orb(0.11, GOLD, 0.35, 7.9, -0.8, 1, 7, 5)),
    );
    for (const [x, z, r] of [
      [0.35, -0.32, 0],
      [0.83, -0.8, H],
      [-0.13, -0.8, -H],
    ])
      put(
        a,
        [
          own(part(cyl(0.34, 0.34, 0.05, 16), GOLD, [0, 0, 0], [H, 0, 0])),
          own(part(cyl(0.29, 0.29, 0.08, 16), PAPER, [0, 0, 0], [H, 0, 0])),
          own(bx(0.04, 0.22, 0.04, '#2a2420|0', 0, 0, 0.04)),
          own(bx(0.17, 0.04, 0.04, '#2a2420|0', 0.07, -0.02, 0.04)),
        ],
        x,
        5.2,
        z,
        r,
      );
    for (let j = 0; j < 2; j++)
      for (const x of [0.35, 1.15])
        a.push(
          bx(0.68, 0.05, 0.2, WD, x, 0.3, 1.0 + j * 0.5),
          bx(0.05, 0.3, 0.16, C.beam, x - 0.26, 0, 1.0 + j * 0.5),
          bx(0.05, 0.3, 0.16, C.beam, x + 0.26, 0, 1.0 + j * 0.5),
        );
    a.push(rod([1.95, 0, 1.2], [1.95, 1.5, 1.1], 0.16, C.bark), ...clump(0.72, '#5f8a3c|7', 1.95, 2.0, 1.1, { n: 12 }));
    open(a, -1.35, 3.05, 1.36, 0.6);
    return au(a);
  },
  // the Copy house: two gables of dressed stone, chests of finished books, sheets over the whole yard
  c_script3b: () => {
    const a = [];
    hall(a, { w: 4.4, d: 2.2, h: 2.6, rh: 1.3, z: -0.85, wall: LS, frame: 0 });
    for (const x of [-1.25, 1.25]) {
      gab(a, { x, z: -0.1, w: 1.75, d: 2.3, h: 2.7, rh: 1.5 });
      tall1(a, x - 0.38, 0.6, 1.06, 0.42, 1.0);
      tall1(a, x + 0.38, 0.6, 1.06, 0.42, 1.0);
      tall1(a, x, 1.9, 1.06, 0.6, 1.0);
      own(orb(0.1, GOLD, x, 4.3, 1.1, 1, 6, 5));
      a.push(own(orb(0.1, GOLD, x, 4.35, 1.12, 1, 6, 5)));
    }
    for (const x of [-1.5, -0.5, 0.5, 1.5]) tall1(a, x, 1.3, -1.96, 0.42, 1.05, PI);
    part;
    a.push(part(arch(0.95, 1.6, 0.12, 10), LS, [0, 0, 0.26]), part(arch(0.7, 1.4, 0.16, 10), '#5a3020|1', [0, 0.02, 0.26]));
    for (const x of [-1.9, 1.9]) chimney(a, x, -1.2, 2.5, 4.6, 0.3);
    sheets(a, -1.3, 1.6, 1.9);
    chest(a, 0.55, 1.35, 0.1);
    chest(a, 1.5, 1.5, -0.2);
    books(a, 2.05, 0, 1.2, 6, 0.3);
    open(a, 0, 2.35, 0.34, 0.7);
    return au(a);
  },
});
// level 1, 2 and the two of 3
export function scriptorium(q, at, h) {
  const lv = q.level || 1,
    k = lv < 2 ? 'c_script' : lv < 3 ? 'c_script2' : q.path === 'copy' ? 'c_script3b' : 'c_script3a';
  at(k, 0, 0, 0, 0, 1, 1, 1, { roof: lv < 2 ? 8 : lv < 3 ? 9 : q.path === 'copy' ? 12 : 13 });
  h.smoke.push(
    lv < 2 ? [1.35, 3.45, -0.95, 0.3] : lv < 3 ? [-1.7, 4.7, -0.95, 0.35] : q.path === 'copy' ? [-1.9, 4.7, -1.2, 0.35] : [1.7, 4.0, -1.0, 0.0],
  );
  h.lamp(lv < 2 ? 0.95 : lv < 3 ? 1.0 : q.path === 'copy' ? 0 : -0.3, 1.3, 1.1, 0.8);
  if (lv > 2 && q.path !== 'copy') h.flag(7.95, 0.35, -0.8, 0.8, 0.8);
  return 1;
}
