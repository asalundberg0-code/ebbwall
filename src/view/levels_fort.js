// Walls, towers and gates at level 2 and 3, and the building site that stands round anything that is being improved. Drawn on top of what compose() in pieces.js makes, whose floors and walks stay as they are.
// 2 = buttresses with pale caps, a pale course of stone, shields. 3 = galleries of timber under a roof, small towers at the corners, a roof over the gate.
import * as THREE from 'three';
import { G, ST, TI, RF, CL, CL2, X, IR, b, slot, prism, lat, R, spin } from './kit.js';
import { rod, cy, bx, orb, part, C, turn } from './models.js';
import { tall } from './levels.js';
import { FIELD } from './food.js';
import { stronger } from './levels_strong.js';
import { craneAt } from './crew.js';
const PI = Math.PI,
  H = PI / 2,
  box = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl = (a, c, h, n = 8, o) => new THREE.CylinderGeometry(a, c, h, n, 1, o),
  con = (r, h, n) => new THREE.ConeGeometry(r, h, n),
  GOLD = '#f0be3c|0',
  PALE = 1.75,
  CREAM = '#e6dcc0|6',
  own = (l) => l.map((g) => slot(g, 0));
const gold = (x, y, z, s = 1) => [
    X(cyl(0.02 * s, 0.035 * s, 0.34 * s, 5), IR, [x, y + 0.13 * s, z]),
    slot(orb(0.085 * s, GOLD, x, y + 0.32 * s, z, 1, 6, 4), 0),
  ],
  beam = (p, q, w, k = 0.8) => slot(rod(p, q, w, '#ffffff|1'), 2, k);
const roundRoof = (r, y, h, n = 12) =>
  RF(
    lat(n, [
      [r * 0.9, y - 0.05],
      [r, y],
      [r * 0.66, y + h * 0.34],
      [r * 0.24, y + h * 0.76],
      [0, y + h],
    ]),
    1,
  );
Object.assign(G, {
  // ---- walls, one tile wide, walk at y 0 unless said otherwise
  u_butt: () => [
    prism(
      ST,
      [
        [0.45, -1],
        [1.22, -1],
        [1.14, 0.6],
        [0.98, 1.3],
        [0.94, 2.95],
        [0.45, 2.95],
      ],
      0.62,
      1.02,
    ),
  ],
  u_buttc: () => [
    ST(
      lat(4, [
        [0.6, 0],
        [0.6, 0.12],
        [0, 0.46],
      ]),
      PALE,
      [0, 0, 0.7],
      [0, PI / 4, 0],
      [1, 1, 0.8],
    ),
  ],
  u_band: () => [b(ST, 1, 0.15, 0.14, PALE, 0, -0.07, 0.53)],
  u_cap: () => [b(ST, 0.7, 0.1, 0.46, PALE, 0, 0, 0)],
  u_cope: () => [b(ST, 1, 0.12, 0.36, PALE, 0, 0.06, 0.53)],
  u_hoard: () => {
    const a = [
      b(TI, 1, 0.1, 0.86, 0.8, 0, -0.46, 0.86),
      b(TI, 1, 0.5, 0.07, 1.05, 0, -0.4, 1.26),
      b(TI, 1, 0.26, 0.07, 1.05, 0, 0.38, 1.26),
      b(TI, 1, 0.07, 0.12, 0.7, 0, 0.08, 1.27),
      b(TI, 1, 0.07, 0.12, 0.7, 0, 0.33, 1.27),
      prism(
        RF,
        [
          [1.52, 0.86],
          [0.98, 1.24],
          [0.1, 1.62],
          [0.1, 1.74],
          [0.98, 1.37],
          [1.52, 0.98],
        ],
        1.03,
        1,
      ),
      beam([-0.44, 1.52, 0.14], [0.44, 1.52, 0.14], 0.1),
    ];
    for (const x of [-0.44, 0.44])
      a.push(
        b(TI, 0.11, 1.4, 0.11, 0.72, x, -0.46, 1.24),
        b(TI, 0.11, 1.55, 0.11, 0.72, x, 0, 0.34),
        beam([x, -1.25, 0.56], [x, -0.44, 1.2], 0.1, 0.7),
      );
    a.push(
      CL(cyl(0.17, 0.17, 0.05, 10), 1, [0, -0.14, 1.31], [H, 0, 0]),
      slot(part(cyl(0.06, 0.06, 0.08, 6), '#e6b53c|9', [0, -0.14, 1.33], [H, 0, 0]), 0),
    );
    return a;
  },
  u_shield: () => [
    CL(cyl(0.24, 0.24, 0.06, 10), 1, [0, 0, 0.04], [H, 0, 0]),
    CL2(box(0.1, 0.44, 0.07), 1, [0, 0, 0.05]),
    slot(part(cyl(0.08, 0.08, 0.1, 6), '#e6b53c|9', [0, 0, 0.06], [H, 0, 0]), 0),
  ],
  u_foot: () => [
    prism(
      ST,
      [
        [0.05, -1],
        [0.72, -1],
        [0.62, 0.1],
        [0.48, 0.86],
        [0.36, 1],
        [0.05, 1],
      ],
      1.0,
      1,
    ),
    b(ST, 1, 0.08, 0.36, PALE, 0, 0.94, 0.27),
  ],
  u_post: () => [TI(cyl(0.2, 0.23, 1, 8), 0.72, [0, 0.5, 0.3])],
  u_postc: () => [
    TI(con(0.27, 0.42, 8), 0.6, [0, 0.2, 0.3]),
    X(cyl(0.225, 0.225, 0.1, 8), IR, [0, -0.16, 0.3]),
    X(cyl(0.225, 0.225, 0.1, 8), IR, [0, -0.62, 0.3]),
  ],
  u_iron: () => [X(box(1, 0.09, 0.05), IR, [0, 0, 0.325])],
  // ---- where walls meet: a cap of pale stone, later a roof on four posts
  u_pcap: () => [
    ST(
      lat(12, [
        [0.6, -0.02],
        [0.74, 0.02],
        [0.74, 0.13],
        [0.66, 0.16],
        [0, 0.16],
      ]),
      PALE,
    ),
  ],
  u_proof: () => {
    const a = [];
    for (let i = 0; i < 4; i++) {
      const q = i * H + PI / 4;
      a.push(b(TI, 0.12, 1.5, 0.12, 0.75, Math.sin(q) * 0.52, 0, Math.cos(q) * 0.52));
    }
    a.push(
      roundRoof(1.02, 1.42, 1.45),
      TI(
        lat(
          12,
          [
            [0, 1.44],
            [0.9, 1.4],
          ].reverse(),
        ),
        0.5,
      ),
      ...gold(0, 2.8, 0, 1.2),
    );
    return a;
  },
  // ---- towers of N sides, e = half width. y 0 = the ground (butt), the band's own height, or the floor on top
  v_tbutt: (N, e) => {
    const a = [],
      n = N === 4 ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const q = N === 4 ? i * H + PI / 4 : (i / n) * 2 * PI + 0.3,
        r = (N === 4 ? e * Math.SQRT2 : R(N, e)) - 0.1,
        p = [
          prism(
            ST,
            [
              [0, -1],
              [0.78, -1],
              [0.7, 0.5],
              [0.46, 1.9],
              [0.4, 2.7],
              [0, 2.7],
            ],
            N === 4 ? 0.86 : 0.66,
            1.0,
          ),
          prism(
            ST,
            [
              [0, 2.66],
              [0.52, 2.66],
              [0.52, 2.78],
              [0, 3.25],
            ],
            N === 4 ? 0.96 : 0.76,
            PALE,
          ),
        ];
      for (const g of p) {
        g.translate(0, 0, r);
        g.rotateY(q);
        a.push(g);
      }
    }
    return a;
  },
  v_tband: (N, e) => [
    ST(
      lat(N, [
        [R(N, e - 0.02), 0],
        [R(N, e + 0.13), 0.04],
        [R(N, e + 0.13), 0.2],
        [R(N, e - 0.02), 0.25],
      ]),
      PALE,
      [0, 0, 0],
      [0, spin(N), 0],
    ),
  ],
  v_tlip: (N, e) => [
    ST(
      lat(N, [
        [R(N, e + 0.02), 0.33],
        [R(N, e + 0.31), 0.33],
        [R(N, e + 0.31), 0.43],
        [R(N, e + 0.02), 0.43],
      ]),
      PALE,
      [0, 0, 0],
      [0, spin(N), 0],
    ),
  ],
  u_ttur: () => [
    ST(
      lat(10, [
        [0, -1.75],
        [0.12, -1.5],
        [0.4, -0.75],
        [0.42, -0.55],
        [0.42, 1.25],
        [0.5, 1.32],
        [0.5, 1.42],
      ]),
      1.05,
    ),
    ST(
      lat(10, [
        [0.41, -0.05],
        [0.48, -0.02],
        [0.48, 0.08],
        [0.41, 0.11],
      ]),
      PALE,
    ),
    roundRoof(0.62, 1.4, 1.35, 10),
    ...gold(0, 2.7, 0, 1),
    ...[-0.8, 0, 0.8].map((q) => X(box(0.1, 0.42, 0.05), '#ffc65a|11', [Math.sin(q) * 0.41, 0.72, Math.cos(q) * 0.41], [0, q, 0])),
  ],
  u_dorm: () => [
    b(ST, 0.74, 0.62, 0.7, 1.1, 0, 0, 0),
    prism(
      ST,
      [
        [-0.37, 0.62],
        [0.37, 0.62],
        [0, 1.05],
      ],
      0.05,
      1.1,
    )
      .rotateY(H)
      .translate(0, 0, 0.33),
    ...[-1, 1].map((k) => RF(box(0.62, 0.08, 1.0), 1, [k * 0.23, 0.88, -0.05], [0, 0, -k * 0.86])),
    X(box(0.3, 0.36, 0.05), '#ffc65a|11', [0, 0.36, 0.35]),
    ...gold(0, 1.05, 0.4, 0.9),
  ],
  u_cupola: () => [
    TI(cyl(0.34, 0.42, 0.62, 8), 0.8, [0, 0.2, 0]),
    ...[0, 1, 2, 3].map((i) => X(box(0.18, 0.26, 0.04), '#ffc65a|11', [Math.sin(i * H) * 0.37, 0.26, Math.cos(i * H) * 0.37], [0, i * H, 0])),
    roundRoof(0.56, 0.52, 0.85, 8),
    ...gold(0, 1.32, 0, 1.3),
  ],
  // ---- gates, floor at y 0
  u_pin: () => [
    b(ST, 0.52, 1.0, 0.52, 1.05, 0, -0.06, 0),
    b(ST, 0.64, 0.12, 0.64, PALE, 0, 0.92, 0),
    ST(
      lat(4, [
        [0.42, 1.04],
        [0, 1.55],
      ]),
      PALE,
      [0, 0, 0],
      [0, PI / 4, 0],
    ),
    ...gold(0, 1.48, 0, 1),
  ],
  u_arms: () => {
    const s = new THREE.Shape(
        [
          [-0.42, 0.4],
          [0.42, 0.4],
          [0.42, -0.05],
          [0.24, -0.36],
          [0, -0.54],
          [-0.24, -0.36],
          [-0.42, -0.05],
        ].map((p) => new THREE.Vector2(...p)),
      ),
      g = (k) => {
        const o = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false });
        o.scale(k, k, 1);
        return o;
      };
    return [
      ST(g(1.25), PALE, [0, 0, -0.02]),
      CL(g(1), 1, [0, 0, 0.03]),
      CL2(box(0.2, 0.86, 0.1), 1, [0, -0.03, 0.07]),
      slot(part(cyl(0.13, 0.13, 0.12, 8), '#e6b53c|9', [0, 0.05, 0.09], [H, 0, 0]), 0),
    ];
  },
  v_gtur: (h) => [
    ST(
      lat(14, [
        [0.8, -1],
        [0.76, 0.1],
        [0.58, 1.0],
        [0.56, 1.05],
        [0.56, h + 0.55],
        [0.7, h + 0.72],
        [0.7, h + 0.95],
      ]),
      1.04,
    ),
    ST(
      lat(14, [
        [0.55, h * 0.5],
        [0.65, h * 0.5 + 0.04],
        [0.65, h * 0.5 + 0.18],
        [0.55, h * 0.5 + 0.22],
      ]),
      PALE,
    ),
    ST(
      lat(14, [
        [0.69, h + 0.9],
        [0.76, h + 0.92],
        [0.76, h + 1.02],
        [0.6, h + 1.02],
      ]),
      PALE,
    ),
    roundRoof(0.92, h + 1.0, 1.75, 14),
    ...gold(0, h + 2.7, 0, 1.4),
    ...[-0.6, 0.6].flatMap((q) =>
      [h * 0.36, h * 0.72].map((y) => X(box(0.13, 0.52, 0.05), '#ffc65a|11', [Math.sin(q) * 0.56, y + 0.4, Math.cos(q) * 0.56], [0, q, 0])),
    ),
  ],
  u_ghouse: () => {
    const a = [];
    for (const x of [-1, 1]) for (const z of [-0.8, 0.8]) a.push(b(TI, 0.15, 1.45, 0.15, 0.75, x, 0, z));
    a.push(
      b(TI, 2.3, 0.12, 0.14, 0.75, 0, 1.4, 0.8),
      b(TI, 2.3, 0.12, 0.14, 0.75, 0, 1.4, -0.8),
      b(TI, 2.05, 0.42, 0.06, 1, 0, 0.4, 0.84),
      prism(
        RF,
        [
          [1.1, 1.42],
          [0.55, 1.86],
          [0, 2.45],
          [-0.55, 1.86],
          [-1.1, 1.42],
          [-1.1, 1.54],
          [-0.55, 1.98],
          [0, 2.6],
          [0.55, 1.98],
          [1.1, 1.54],
        ].reverse(),
        2.6,
        1,
      ),
      ...gold(-1.2, 2.5, 0, 1.2),
      ...gold(1.2, 2.5, 0, 1.2),
    );
    return a;
  },
  u_groof: () => {
    const a = [];
    for (let i = 0; i < 6; i++) {
      const q = (i / 6) * 2 * PI + 0.5;
      a.push(b(TI, 0.13, 1.0, 0.13, 0.75, Math.sin(q) * 0.86, 0.6, Math.cos(q) * 1.25));
    }
    a.push(
      RF(
        lat(16, [
          [1.1, 1.52],
          [1.24, 1.55],
          [0.84, 2.25],
          [0.34, 3.15],
          [0, 3.75],
        ]),
        1,
        [0, 0, 0],
        [0, 0, 0],
        [1, 1, 1.36],
      ),
      TI(
        lat(
          16,
          [
            [0, 1.56],
            [1.15, 1.52],
          ].reverse(),
        ),
        0.5,
        [0, 0, 0],
        [0, 0, 0],
        [1, 1, 1.36],
      ),
      ...gold(0, 3.68, 0, 1.6),
    );
    return a;
  },
  // ---- the building site: one bay of scaffold (1.25 wide and high), its planks, a cloth, a ladder, heaps, two men
  u_bay: () => [
    beam([-0.625, 0, 0], [-0.625, 1.3, 0], 0.075, 1.9),
    beam([0.625, 0, 0], [0.625, 1.3, 0], 0.075, 1.9),
    beam([-0.625, 0, 0.55], [-0.625, 1.3, 0.55], 0.075, 1.9),
    beam([0.625, 0, 0.55], [0.625, 1.3, 0.55], 0.075, 1.9),
    b(TI, 1.32, 0.06, 0.24, 2.3, 0, 1.16, 0.13),
    b(TI, 1.32, 0.06, 0.24, 2.1, 0, 1.16, 0.41),
    beam([-0.625, 0.05, 0.58], [0.625, 1.2, 0.58], 0.06, 1.8),
    beam([-0.625, 0.72, 0.56], [0.625, 0.72, 0.56], 0.06, 1.8),
  ],
  u_tarp: () => [X(box(1.2, 1.12, 0.03), CREAM, [0, 0.62, 0.62]), X(box(1.2, 0.1, 0.04), '#c9b98c|6', [0, 1.16, 0.62])],
  u_ladder: () => {
    const a = [beam([-0.2, 0, 0.55], [-0.16, 2.7, 0], 0.07, 2.3), beam([0.2, 0, 0.55], [0.16, 2.7, 0], 0.07, 2.3)];
    for (let i = 1; i < 9; i++) {
      const t = i / 9;
      a.push(beam([-0.2 + 0.04 * t, 2.7 * t, 0.55 - 0.55 * t], [0.2 - 0.04 * t, 2.7 * t, 0.55 - 0.55 * t], 0.05, 2.3));
    }
    return a;
  },
  u_stones: () => {
    const a = [];
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 4 - j; i++)
        for (let k = 0; k < 2; k++)
          a.push(
            ST(
              box(0.38, 0.24, 0.28),
              1.05 + 0.12 * ((i + k + j) % 3),
              [(i + j * 0.5) * 0.41 - 0.62, 0.12 + j * 0.24, k * 0.32 - 0.16],
              [0, 0.09 * (((i * 2 + k) % 3) - 1), 0],
            ),
          );
    return a;
  },
  u_timber: () => {
    const a = [];
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 4 - j; i++)
        a.push(TI(box(0.16, 0.14, 1.7), 1.7 + 0.4 * ((i + j) % 2), [(i + j * 0.5) * 0.2 - 0.3, 0.08 + j * 0.15, 0], [0, 0.03 * ((i % 3) - 1), 0]));
    for (const z of [-0.6, 0.6]) a.push(b(TI, 0.9, 0.05, 0.1, 0.7, 0, -0.02, z));
    return a;
  },
  u_block: () => [ST(box(1, 1, 0.24), 1.25, [0, 0.5, 0])],
  u_mason: () =>
    own([
      part(
        lat(8, [
          [0.15, 0.0],
          [0.13, 0.26],
          [0.17, 0.3],
          [0.15, 0.62],
          [0.06, 0.68],
          [0, 0.68],
        ]),
        '#5b7186|0',
      ),
      part(new THREE.SphereGeometry(0.1, 7, 5), '#d9a57c|0', [0, 0.78, 0]),
      part(
        lat(8, [
          [0.13, 0.82],
          [0.09, 0.9],
          [0, 0.93],
        ]),
        '#c9a45a|0',
      ),
      rod([0.13, 0.58, 0.02], [0.34, 0.62, 0.2], 0.07, '#5b7186|0'),
      rod([-0.13, 0.58, 0.02], [-0.2, 0.4, 0.2], 0.07, '#5b7186|0'),
      rod([0.32, 0.52, 0.2], [0.38, 0.88, 0.24], 0.035, '#c79a63|1'),
      part(box(0.16, 0.09, 0.09), '#5a6066|9', [0.39, 0.9, 0.24]),
    ]),
});
// ---- what is added to a wall, a tower or a gate. c: { crown, sides (places of the merlons), k, z, w }
export const covers = (q, i, n) => q.level > 2 && q.top === 'battlements' && n >= 3 && (i % 4 === 1 || i % 4 === 2) && i < n;
export function fort(q, A, c) {
  const lv = q.level,
    h = q.h;
  if (!(lv > 1) || q.dead) return;
  stronger(q, A, c);
  if (q.kind === 'wall') {
    const w = q.w,
      n = c.n,
      k = w / n,
      st = q.mat !== 'wood',
      m = Math.max(1, Math.round(w / 2));
    const zz = st ? 0 : -0.36;
    if (st) {
      for (let i = 0; i < n; i++) A('u_band', ((i + 0.5) / n - 0.5) * w, h * 0.74, 0, 0, k);
      if (w > 1.5)
        for (let i = 0; i < m; i++) {
          const x = ((i + 0.5) / m - 0.5) * w;
          if (q.top === 'roofed') A('u_butt', x, 0, 0, 0, 1, (h - 0.35) / 2.95, 1);
          else {
            A('u_butt', x, 0, 0, 0, 1, (h + 0.42) / 2.95, 1);
            if (!(lv > 2 && c.hoard(x))) A('u_buttc', x, h + 0.42, 0);
          }
        }
    } else {
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * w;
        A('u_foot', x, 0, 0, 0, k, h * (lv > 2 ? 0.56 : 0.34), 1);
        if (lv > 2) A('u_iron', x, h * 0.8, 0, 0, k);
      }
      for (let i = 0; i <= m; i++) {
        const x = (i / m - 0.5) * (w - 0.4),
          H1 = h + (q.top === 'plain' ? 0.75 : q.top === 'roofed' ? 0.55 : 1.1);
        A('u_post', x, -0.5, 0, 0, 1, H1 + 0.5, 1);
        A('u_postc', x, H1, 0);
      }
    }
    if (st && q.top === 'battlements' && c.crown === 'square')
      for (let i = 0; i < n; i++) if (!covers(q, i, n)) A('u_cap', ((i + 0.5) / n - 0.5) * w, h + 0.93, 0.52, 0, k);
    if (lv > 2) {
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * w;
        if (covers(q, i, n)) A('u_hoard', x, h, zz, 0, k);
        if (q.top === 'roofed' && n >= 3 && (n < 6 ? i === n >> 1 : i % 4 === 1))
          A('u_dorm', n < 6 ? 0 : x + k * 0.5, h + (st ? 1.18 : 1.1), st ? 0.42 : 0, 0, 1.05);
        if (q.top !== 'battlements') {
          if (st && q.top === 'plain') A('u_cope', x, h, 0, 0, k);
          if (i % 2 === 0)
            A('u_shield', x + k * 0.5, h + (st ? 0.1 : q.top === 'roofed' ? 0.36 + 0.16 : -0.42), st ? 0.95 : q.top === 'roofed' ? 0.3 : 0.34);
        }
      }
    }
  }
  if (q.kind === 'tower') {
    const { N, e, id } = c;
    A('v_tbutt:' + id, 0, 0, 0);
    A('v_tband:' + id, 0, Math.round(h * 0.4 * 4) / 4 + 0.12, 0);
    A('v_tband:' + id, 0, h - 1.05, 0);
    if (q.roof !== 'hoarding') {
      A('v_tlip:' + id, 0, h, 0);
      for (let i = 0; i < 4; i++) {
        const a = i * H,
          r = (N === 8 ? e * 1.05 * Math.cos(PI / 8) : e) + 0.27;
        A('u_shield', Math.sin(a) * r, h + 0.05, Math.cos(a) * r, a, 1.25, 1.25, 1);
      }
    } else if (lv < 3) A('u_dorm', 0, h + 1.42 + (e + 0.95) * 0.12, (e + 0.95) * 0.62, 0, 1.25);
    if (lv > 2) {
      if (q.roof === 'hoarding') {
        A('u_cupola', 0, h + 1.42 + (e + 0.95) * 0.72 - 0.45, 0, 0, 1.7);
        for (let i = 0; i < 4; i++) {
          const a = i * H,
            r = (e + 0.95) * 0.62;
          A('u_dorm', Math.sin(a) * r, h + 1.42 + (e + 0.95) * 0.12, Math.cos(a) * r, a, 1.25);
        }
      } else
        for (let i = 0; i < 4; i++) {
          const a = i * H + PI / 4,
            r = N === 4 ? (e + 0.16) * Math.SQRT2 : e + 0.3;
          A('u_ttur', Math.sin(a) * r, h, Math.cos(a) * r, a);
        }
    }
  }
  if (q.kind === 'gate') {
    const { k, z } = c,
      d = q.d;
    A('u_arms', 0, h - 0.62, z + (q.sub === 'twin' ? 0.1 : 0.26), 0, q.sub === 'twin' ? 0.8 : 1.1, q.sub === 'twin' ? 0.8 : 1.1, 1);
    if (q.sub === 'twin') {
      for (const x of [-1.58, 1.58]) {
        A('v_tband:26:0.98', x * k, h * 0.5 + 0.02, (d / 2 - 0.98) * 0.72, 0, k, 1, 1);
        A('v_tband:26:1.1', x * k, h + 0.62, (d / 2 - 0.98) * 0.72, 0, k, 1, 1);
        if (lv > 2) A('u_groof', x * k, h + 0.35, 0, 0, k);
      }
      if (lv > 2) A('u_ghouse', 0, h, 0, 0, 0.72 * k, 1, 0.9);
      return;
    }
    for (const x of [-1.72, 1.72]) {
      if (lv < 3) A('u_pin', x * k, h, z - 0.05);
      else A('v_gtur:' + h, x * k, 0, z - 0.12);
      A('u_pin', x * k, h, -z + 0.12);
    }
    if (lv > 2) A('u_ghouse', 0, h, -0.05, 0, 1.04 * k, 1, Math.min(1.2, d / 2.5));
  }
}
export const fortTop = (q) =>
  q.level > 2
    ? q.kind === 'tower'
      ? q.roof === 'open'
        ? 3.2
        : q.roof === 'hoarding'
          ? 1.42 + (q.w / 2 + 0.95) * 0.72 + 2.0
          : 0
      : q.kind === 'gate'
        ? q.sub === 'twin'
          ? 4.2
          : 2.9
        : q.top === 'battlements'
          ? 1.4
          : 0
    : 0;

// ---- builders at work. f = how far they are, 0..1; f<0: only the first stones lie there, the crew has not come yet
export function site(q, A, f, sails) {
  craneAt(q, A, sails, f);
  const heap = (x, z, r) => {
    A('u_stones', x, 0, z, r, 1, f < 0 ? 1 : Math.max(0.45, 1 - f * 0.5), 1, { d: 0 });
  };
  const field = q.kind === 'house' && FIELD.has(q.sub);
  let w = q.w,
    d = q.d,
    x0 = 0,
    z0 = 0,
    h = q.h + 0.8;
  if (field) {
    x0 = -q.w / 2 + 1.9;
    z0 = -q.d / 2 + 1.35;
    w = 3.2;
    d = 2.1;
    h = 2.8;
  }
  if (q.kind === 'house') {
    const t = Object.assign(Object.create(q), { level: (q.level || 1) + 1, path: q.job?.[0] || q.path });
    h = field ? 2.9 : Math.max(h, tall(t) * 0.86);
  }
  if (q.kind === 'tower') {
    w = d = q.w + 0.5;
    h = q.h + 1.2;
  }
  if (q.kind === 'gate') h = q.h + 1.2;
  if (q.kind === 'wall') h = q.h + 0.9;
  if (q.kind === 'wall') heap(-w * 0.25, -1.25, 0.1);
  else heap(x0 + w / 2 - 0.55, z0 + d / 2 + 0.75, 0.15);
  if (f < 0) return;
  A(
    'u_timber',
    q.kind === 'wall' ? w * 0.28 : x0 - w / 2 + 0.75,
    0,
    q.kind === 'wall' ? -1.2 : z0 + d / 2 + 0.75,
    H + 0.1,
    1,
    Math.max(0.4, 1 - f * 0.55),
    1,
    { d: 0 },
  );
  const L = Math.max(1, Math.round(h / 1.25)),
    up = Math.min(L, 1 + Math.floor(f * L * 1.15)),
    sides =
      q.kind === 'wall'
        ? [[0, w, 0.95]]
        : q.kind === 'gate'
          ? [
              [0, w, d / 2 + 0.32],
              [2, w, d / 2 + 0.32],
            ]
          : [
              [0, w, d / 2 + 0.12],
              [1, d, w / 2 + 0.12],
              [2, w, d / 2 + 0.12],
              [3, d, w / 2 + 0.12],
            ];
  let nth = 0;
  for (const [s, len, off] of sides) {
    const n = Math.max(1, Math.round(len / 1.25)),
      k = len / n / 1.25,
      a = s * H;
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n - 0.5) * len,
        X1 = x0 + Math.cos(a) * u + Math.sin(a) * off,
        Z1 = z0 - Math.sin(a) * u + Math.cos(a) * off,
        door = (s === 0 && q.kind !== 'wall' && Math.abs(u) < 0.7) || (q.kind === 'gate' && Math.abs(u) < 1.1);
      for (let l = 0; l < up; l++) {
        if (l < (q.kind === 'gate' ? 2 : 1) && door) continue;
        if (l === up - 1 && up < L && (i * 7 + s * 3 + q.id) % 3 === 0) continue;
        A('u_bay', X1, l * 1.25, Z1, a, k, 1, 1, { d: 0, top: h });
        if ((nth++ * 5 + (q.id || 0)) % 4 === 0 && l > 0) A('u_tarp', X1, l * 1.25, Z1, a, k, 1, 1, { d: 0, top: h });
      }
    }
  }
  // the new stone that rises behind the scaffold
  if (q.kind === 'house') {
    const y = Math.max(0.25, f * Math.min(q.h, h * 0.55));
    for (const [x, z, a, l] of [
      [0, d / 2 - 0.02, 0, w],
      [0, -d / 2 + 0.02, 0, w],
      [w / 2 - 0.02, 0, H, d],
      [-w / 2 + 0.02, 0, H, d],
    ])
      if (!(a === 0 && z > 0)) A('u_block', x0 + x, 0, z0 + z, a, l, y, 1);
      else for (const s of [-1, 1]) A('u_block', x0 + s * (l / 4 + 0.3), 0, z0 + z, 0, l / 2 - 0.6, y, 1);
    if (f >= 0.6 && !field) {
      const n = Math.max(2, Math.round((w / 0.9) * Math.min(1, (f - 0.45) * 2))),
        y1 = h - 1.25;
      for (let i = 0; i < n; i++)
        A('t_rafter', x0 - w / 2 + (w * (i + 0.5)) / Math.max(2, Math.round(w / 0.9)), y1, z0, 0, 1, 1.5, d + 0.2, { d: 0, top: h });
      if (f > 0.8) A('t_ridge', x0, y1 + 0.84, z0, 0, w, 1, 1, { d: 0, top: h });
    }
  }
  const top = (up - 1) * 1.25 + 1.22;
  if (q.kind === 'wall') {
    A('u_ladder', w * 0.36, 0, 1.5, 0, 1, Math.min(1.5, Math.max(0.5, top / 2.7)), 1, { d: 0, top: h });
  } else {
    A('u_ladder', x0 + w * 0.3, 0, z0 + d / 2 + (q.kind === 'gate' ? 0.92 : 0.72), 0, 1, Math.min(2.2, Math.max(0.5, top / 2.7)), 1, {
      d: 0,
      top: h,
    });
  }
}
// the step of the work a piece shows: '' none, -1 waiting, 0..8
export const siteStep = (q, look) => (!q.job || q.dead ? '' : q.job[1] < 0 ? -1 : Math.floor(look(q).building * 8.999));
// all shapes of this file that need no size, for making them ahead
export const FORT_SHAPES = Object.keys(G).filter((k) => k !== 'u_mason' && /^(u|t)_/.test(k) && !/^t_t(foot|ring)/.test(k));
