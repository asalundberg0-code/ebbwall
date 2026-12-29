// More strength one can see from afar at level 2 and 3: a sloping foot of dark stone (2), a parapet that stands out on corbels, corner turrets and an outwork over the gate (3).
// Drawn on top of levels_fort.js; stronger(q, A, c) is called at the end of its fort(). Rules, walks and floors stay as they are.
import * as THREE from 'three';
import { G, ST, TI, RF, X, IR, b, prism, lat, R, spin } from './kit.js';
const PI = Math.PI,
  H = PI / 2,
  PALE = 1.75,
  DARK = 0.34,
  MID = 0.92;
Object.assign(G, {
  // walls, one tile wide: y 0 = the ground (plinth) or the walk (mach)
  t_plinth: () => [
    prism(
      ST,
      [
        [0.45, -1],
        [1.02, -1],
        [0.92, 0.1],
        [0.6, 1.22],
        [0.45, 1.22],
      ],
      1.0,
      DARK,
    ),
    b(ST, 1, 0.13, 0.24, PALE, 0, 1.18, 0.52),
  ],
  t_mach: () => {
    const a = [b(ST, 1, 0.52, 0.17, MID, 0, -0.16, 0.86), b(ST, 1, 0.09, 0.44, DARK, 0, -0.2, 0.7), b(ST, 1, 0.12, 0.3, PALE, 0, 0.34, 0.86)];
    for (const x of [-0.36, 0, 0.36])
      a.push(
        prism(
          ST,
          [
            [0.45, -0.95],
            [0.56, -0.88],
            [0.92, -0.34],
            [0.92, -0.18],
            [0.45, -0.18],
          ],
          0.15,
          PALE * 0.86,
        ).translate(x, 0, 0),
      );
    return a;
  },
  t_tooth: () => [b(ST, 0.44, 0.4, 0.19, MID, 0, 0.44, 0.86), b(ST, 0.52, 0.09, 0.3, PALE, 0, 0.83, 0.86)],
  // towers of N sides, e = half the width
  t_tfoot: (N, e) => [
    ST(
      lat(N, [
        [R(N, e + 0.62), -1],
        [R(N, e + 0.52), 0.1],
        [R(N, e + 0.16), 1.62],
        [R(N, e - 0.02), 1.66],
      ]),
      DARK,
      [0, 0, 0],
      [0, spin(N), 0],
    ),
    ST(
      lat(N, [
        [R(N, e - 0.02), 1.6],
        [R(N, e + 0.26), 1.62],
        [R(N, e + 0.26), 1.78],
        [R(N, e - 0.02), 1.84],
      ]),
      PALE,
      [0, 0, 0],
      [0, spin(N), 0],
    ),
  ],
  t_tring: (N, e) => {
    const a = [
      ST(
        lat(N, [
          [R(N, e + 0.02), -0.86],
          [R(N, e + 0.33), -0.36],
          [R(N, e + 0.38), -0.3],
          [R(N, e + 0.38), 0.08],
          [R(N, e + 0.02), 0.08],
        ]),
        DARK * 1.1,
        [0, 0, 0],
        [0, spin(N), 0],
      ),
      ST(
        lat(N, [
          [R(N, e + 0.02), 0.05],
          [R(N, e + 0.46), 0.06],
          [R(N, e + 0.46), 0.2],
          [R(N, e + 0.02), 0.2],
        ]),
        PALE,
        [0, 0, 0],
        [0, spin(N), 0],
      ),
    ];
    const n = N === 4 ? 4 : N === 8 ? 8 : 14,
      m = N === 4 ? Math.max(3, Math.round((e * 2) / 0.62)) : N === 8 ? 2 : 1;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const q = (i / n) * 2 * PI,
          z = N === 4 ? e : N === 8 ? e * 1.05 * Math.cos(PI / 8) : e,
          x = m > 1 ? ((j + 0.5) / m - 0.5) * (N === 4 ? e * 2 : z * 0.76) : 0;
        const g = prism(
          ST,
          [
            [-0.02, -1.0],
            [0.1, -0.94],
            [0.42, -0.36],
            [0.42, -0.02],
            [-0.02, -0.02],
          ],
          0.17,
          PALE * 0.9,
        );
        g.translate(x, 0, z);
        g.rotateY(q);
        a.push(g);
      }
    return a;
  },
  // gates: the feet of round towers, and a stone box on corbels over the way in (2), later with a roof (3). y 0 = the top of the gate
  t_gfoot: () => [
    ST(
      lat(26, [
        [1.52, -1],
        [1.44, 0.1],
        [1.13, 1.5],
        [0.96, 1.54],
      ]),
      DARK,
    ),
    ST(
      lat(26, [
        [0.96, 1.48],
        [1.22, 1.5],
        [1.22, 1.66],
        [0.96, 1.72],
      ]),
      PALE,
    ),
  ],
  t_brat: () => {
    const a = [b(ST, 1.32, 0.92, 0.12, MID, 0, 0.1, 0.5), b(ST, 1.5, 0.13, 0.62, PALE, 0, 0.98, 0.24), b(ST, 1.32, 0.1, 0.56, DARK, 0, 0.04, 0.24)];
    for (const x of [-0.6, 0.6]) a.push(b(ST, 0.12, 0.92, 0.5, MID, x, 0.1, 0.22));
    for (const x of [-0.56, -0.19, 0.19, 0.56])
      a.push(
        prism(
          ST,
          [
            [-0.05, -0.52],
            [0.08, -0.46],
            [0.54, 0.0],
            [0.54, 0.06],
            [-0.05, 0.06],
          ],
          0.15,
          PALE * 0.9,
        ).translate(x, 0, 0),
      );
    for (const x of [-0.34, 0, 0.34]) a.push(X(new THREE.BoxGeometry(0.09, 0.46, 0.03), '#17110c|0', [x, 0.56, 0.565]));
    return a;
  },
  t_bratr: () => [
    RF(
      lat(4, [
        [1.12, 1.06],
        [1.14, 1.12],
        [0.52, 1.72],
        [0, 2.3],
      ]),
      1,
      [0, 0, 0.24],
      [0, PI / 4, 0],
      [1, 1, 0.52],
    ),
    X(new THREE.CylinderGeometry(0.02, 0.035, 0.42, 5), IR, [0, 2.45, 0.24]),
    X(new THREE.SphereGeometry(0.09, 7, 5), '#e6b53c|9', [0, 2.68, 0.24]),
  ],
  t_studs: () => {
    const a = [];
    for (const y of [0.42, 1.02, 1.62]) a.push(X(new THREE.BoxGeometry(0.86, 0.1, 0.05), IR, [0, y, 0.0]));
    return a;
  },
});
// c: { n, crown, N, e, id, k, z }, the same as fort() is given
export function stronger(q, A, c) {
  const lv = q.level,
    h = q.h;
  if (q.kind === 'wall') {
    if (q.mat === 'wood') return;
    const w = q.w,
      n = c.n,
      k = w / n;
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * w;
      A('t_plinth', x, 0, 0, 0, k, Math.min(1.15, h / 2.7), 1);
      if (lv > 2 && !c.hoard?.(x)) {
        A('t_mach', x, h, 0, 0, k);
        if (q.top !== 'plain' && i % 2 === 0) A('t_tooth', x + k * 0.5, h, 0);
      }
    }
    return;
  }
  if (q.kind === 'tower') {
    A('t_tfoot:' + c.id, 0, 0, 0, 0, 1, Math.min(1.3, h / 5), 1);
    if (lv < 3) return;
    if (q.roof !== 'hoarding') {
      A('t_tring:' + c.id, 0, h, 0);
      return;
    }
    if (h < 5) return;
    for (let i = 0; i < 4; i++) {
      const a = i * H + PI / 4,
        r = c.N === 4 ? c.e * Math.SQRT2 : c.e;
      A('u_ttur', Math.sin(a) * r, h - 2.72, Math.cos(a) * r, a, 1, 0.86, 1);
    }
    return;
  }
  if (q.kind === 'gate') {
    const twin = q.sub === 'twin',
      { k, z } = c,
      d = q.d;
    if (twin) {
      for (const x of [-1.58, 1.58]) A('t_gfoot', x * k, 0, (d / 2 - 0.98) * 0.72, 0, k, Math.min(1.2, h / 3.4), 1);
    }
    A('t_brat', 0, h - (twin ? 0.02 : 0.1), z - (twin ? 0.02 : -0.04), 0, twin ? 0.78 * k : k);
    if (lv > 2 && twin) A('t_bratr', 0, h - 0.02, z - 0.02, 0, 0.78 * k);
  }
}
