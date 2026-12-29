// The small trades of the modern, future and space ages. One shop of its age for all, and on its roof ONE big sign of what it makes, so that a bakery
// is a bakery from as far as one sees the street. A new trade = one line in TRADES and, if it needs one, a sign in SIGNS.
// Ids: modern_t_NAME, future_t_NAME, space_t_NAME (NAME = the building of the rules).
import { S, lister, mix, dim, rgb, door, entry, tree, bed, lampost, ground, cham, houseRoof, stack } from '../kits/build_modern.js';
import { pod, glowRing } from '../kits/build_future.js';
import { KITS_MORE } from './more.js';
const PI = Math.PI,
  { sin, cos } = Math;
const GOLD = '#d99a3c',
  CRUST = '#b8702c',
  CREAM = '#f0e6cc',
  MEAT = '#b8483a',
  BONE = '#efe8d6',
  STEEL = '#aeb8bd',
  IRON = '#4b545a',
  WOOD = '#8a5c36',
  PALE = '#d8b27c',
  BRASS = '#d8a83c';
// pull what f draws longer or flatter
const pull = (b, x, y, z, f) => {
  const o = b.M;
  b.M = o.clone();
  b.M.multiply(o.clone().makeScale(x, y, z));
  f(b);
  b.M = o;
};
const tilt = (b, x, y, z, rx, rz, f) => b.at(x, y, z, 0, f, rx, rz);
// a line of many rods through points
const cord = (b, pts, r, c, m = 0, n = 6) => {
  for (let i = 0; i + 1 < pts.length; i++) b.rod(pts[i], pts[i + 1], r, c, m, n, r, i + 2 === pts.length);
};
const round = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

// Every sign stands on y = 0, looks to +z, is about 1.7 wide and 1.6 high
const SIGNS = {
  pretzel(b) {
    // one rope: from the left foot over the crossing round the two bows to the right foot
    const half = [[0.52, 0.24, 0.16], [0.3, 0.42, 0.14], [0.06, 0.66, 0.1], [-0.2, 0.92, 0.04], [-0.42, 1.2, 0], [-0.68, 1.3, 0], [-0.9, 1.08, 0], [-0.88, 0.72, 0], [-0.66, 0.38, 0], [-0.34, 0.16, 0], [0, 0.1, 0]]; // prettier-ignore
    const p = [...half, ...half.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, -z * 0.4])]; // prettier-ignore
    cord(b, p, 0.13, CRUST);
    for (const i of [4, 5, 7, 9, 11, 13, 15, 16]) b.box(0.08, 0.08, 0.06, CREAM, 0, p[i][0], p[i][1] - 0.04, p[i][2] + 0.12);
  },
  milk(b, s) {
    b.lathe([[0.4, 0], [0.42, 0.08], [0.42, 0.9], [0.2, 1.22], [0.2, 1.46], [0, 1.47]], 14, '#f2f1ea', 0, -0.36, 0, 0); // prettier-ignore
    b.lathe(
      [
        [0.425, 0],
        [0.425, 0.32],
      ],
      14,
      '#4f8fc0',
      0,
      -0.36,
      0.34,
      0,
    );
    b.cyl(0.24, 0.22, 0.16, 12, '#4f8fc0', 0, -0.36, 1.44, 0);
    // a wedge of cheese
    b.at(0.52, 0, 0.1, 0, (q) => {
      q.pr([[-0.45, 0.4], [0.5, 0.4], [0.5, -0.35]], 0, 0.62, '#e8b83a', 0, { top: '#f0c850' }); // prettier-ignore
      for (const [x, y, r] of [[-0.05, 0.2, 0.1], [0.25, 0.4, 0.12], [0.33, 0.14, 0.07]]) tilt(q, x, y, 0.4, PI / 2, 0, (e) => e.cyl(r, r, 0.015, 8, '#a87820', 0)); // prettier-ignore
    });
  },
  beer(b) {
    b.lathe([[0.5, 0], [0.52, 0.1], [0.46, 0.2], [0.5, 1.08]], 12, '#e09a24', 0, -0.12, 0, 0); // prettier-ignore
    for (const y of [0.02, 0.98]) b.cyl(0.55, 0.55, 0.12, 12, '#f0dca0', 0, -0.12, y, 0);
    for (const [x, z, r] of [[-0.4, 0.1, 0.28], [0.12, 0.2, 0.3], [-0.12, -0.2, 0.32], [0.16, -0.18, 0.26]]) b.ball(r, 8, 4, '#fbf7ea', 0, x, 1.22, z); // prettier-ignore
    cord(b, round(8, (t) => [0.36 + sin(t * PI) * 0.5, 0.92 - t * 0.66, 0]), 0.08, '#f0dca0'); // prettier-ignore
  },
  wine(b) {
    b.lathe([[0.42, 0], [0.4, 0.05], [0.07, 0.12], [0.06, 0.66], [0.38, 0.9], [0.5, 1.2]], 14, '#cfe0e4', 0, 0.36, 0, 0); // prettier-ignore
    b.lathe(
      [
        [0.51, 0],
        [0.46, 0.34],
      ],
      14,
      '#8c2440',
      0,
      0.36,
      1.2,
      0,
    );
    b.cyl(0.46, 0.46, 0.02, 12, '#b03454', 0, 0.36, 1.5, 0);
    b.lathe([[0.27, 0], [0.28, 0.86], [0.1, 1.12], [0.1, 1.5], [0, 1.52]], 12, '#2f5a40', 0, -0.44, 0, 0); // prettier-ignore
    b.lathe(
      [
        [0.287, 0],
        [0.287, 0.4],
      ],
      12,
      CREAM,
      0,
      -0.44,
      0.24,
      0,
    );
  },
  fish(b) {
    const c = '#4f9ab8';
    b.at(0, 0.78, 0, 0, (q) => {
      pull(q, 1, 1.25, 0.6, (e) => e.at(0, 0, 0, 0, (g) => g.lathe([[0.06, -0.98], [0.3, -0.7], [0.42, -0.25], [0.36, 0.25], [0.14, 0.72], [0.1, 0.86]], 12, c, 0, 0, 0, 0, { sm: 1 }), 0, -PI / 2)); // prettier-ignore
      for (const u of [1, -1]) q.sheet([0.78, 0, 0], [1.2, u * 0.52, 0.05], [1.04, u * 0.12, 0.05], [0.9, 0, 0], dim(c, 0.8), 0);
      q.sheet([-0.35, 0.46, 0], [0.4, 0.36, 0], [0.42, 0.62, 0], [-0.12, 0.8, 0], dim(c, 0.8), 0);
      q.ball(0.1, 8, 4, '#f4f2ea', 0, -0.66, 0.12, 0.2);
      q.ball(0.055, 6, 3, '#1c2226', 0, -0.68, 0.12, 0.29);
      for (const x of [-0.34, -0.1, 0.14]) q.box(0.05, 0.42, 0.02, '#cfe6ea', 0, x, -0.2, 0.26 - Math.abs(x) * 0.1);
    });
    b.cyl(0.07, 0.07, 0.5, 6, STEEL, S.metal, 0, 0, 0);
  },
  ham(b) {
    tilt(b, -0.3, 0.62, 0, 0, -1.05, (q) => {
      q.lathe([[0.34, -0.32], [0.56, -0.08], [0.56, 0.24], [0.36, 0.7], [0.15, 0.98]], 14, MEAT, 0, 0, 0, 0, { sm: 1 }); // prettier-ignore
      q.cyl(0.35, 0.4, 0.05, 14, '#f0c8b0', 0, 0, -0.35, 0);
      q.cyl(0.11, 0.1, 0.03, 8, BONE, 0, 0, -0.37, 0);
      q.cyl(0.08, 0.08, 0.45, 8, BONE, 0, 0, 0.92, 0);
      for (const x of [-0.09, 0.09]) q.ball(0.12, 8, 4, BONE, 0, x, 1.4, 0);
    });
  },
  sausage(b, s) {
    for (const x of [-0.85, 0.85]) b.rod([x, 0, 0], [x, 1.6, 0], 0.07, s.late ? STEEL : WOOD, 0, 6);
    b.rod([-0.95, 1.52, 0], [0.95, 1.52, 0], 0.07, s.late ? STEEL : WOOD, 0, 6);
    for (let i = 0; i < 4; i++) {
      const x = -0.57 + i * 0.38;
      b.lathe([[0.05, 0], [0.16, 0.16], [0.17, 0.75], [0.05, 0.95]], 8, i % 2 ? '#8f3426' : '#a8482c', 0, x, 0.42, 0, { sm: 1 }); // prettier-ignore
      b.cyl(0.03, 0.03, 0.18, 5, CREAM, 0, x, 1.35, 0);
    }
  },
  antlers(b) {
    const h = '#d9c4a0',
      f = '#8c5c38';
    tilt(b, 0, 0.12, 0.1, 0.25, 0, (q) => {
      pull(q, 1, 1, 0.8, (e) => e.lathe([[0.1, 0], [0.17, 0.12], [0.3, 0.6], [0.22, 0.84], [0, 0.9]], 10, f, 0, 0, 0, 0, { sm: 1 })); // prettier-ignore
      q.ball(0.12, 8, 4, '#2a211c', 0, 0, 0.08, 0.1);
      for (const u of [1, -1]) {
        q.ball(0.05, 6, 3, '#1c1a18', 0, u * 0.2, 0.52, 0.17);
        q.sheet([u * 0.2, 0.68, 0], [u * 0.56, 0.72, 0], [u * 0.5, 0.88, 0], [u * 0.2, 0.8, 0], dim(f, 0.8), 0);
        cord(q, [[u * 0.12, 0.8, 0], [u * 0.42, 1.08, 0], [u * 0.78, 1.2, 0.05], [u * 0.95, 1.62, 0.1]], 0.07, h, 0, 5); // prettier-ignore
        for (const [x, y, X, Y] of [[0.42, 1.08, 0.36, 1.5], [0.68, 1.17, 0.66, 1.62]]) q.rod([u * x, y, 0], [u * X, Y, 0.06], 0.065, h, 0, 5, 0.02); // prettier-ignore
      }
    });
  },
  wheat(b) {
    for (const [x, r, h] of [
      [0, 0, 1.7],
      [-0.46, 0.3, 1.36],
      [0.46, -0.3, 1.36],
    ])
      // prettier-ignore
      tilt(b, x * 0.4, 0, 0, 0, r, (q) => {
        q.cyl(0.05, 0.04, h - 0.4, 5, '#c79a3c', 0);
        for (let i = 0; i < 4; i++)
          for (const u of [1, -1])
            tilt(q, u * 0.13, h - 0.95 + i * 0.22, 0, 0, -u * 0.5, (e) => e.lathe([[0, 0], [0.11, 0.14], [0, 0.34]], 6, i % 2 ? '#e8b840' : '#d9a430', 0)); // prettier-ignore
        q.lathe([[0, 0], [0.11, 0.14], [0, 0.4]], 6, '#f0c850', 0, 0, h - 0.12, 0); // prettier-ignore
      });
  },
  sack(b) {
    b.lathe([[0.42, 0], [0.6, 0.2], [0.58, 0.65], [0.24, 1.05], [0.17, 1.12], [0.34, 1.36]], 12, '#c9a873', S.cloth, 0, 0, 0, { sm: 1 }); // prettier-ignore
    b.cyl(0.21, 0.21, 0.1, 10, '#a8412f', 0, 0, 1.05, 0);
    b.at(0, 0.18, 0.5, 0, (q) => {
      q.box(0.05, 0.55, 0.03, '#7a5524', 0, 0, 0, 0.09);
      for (let i = 0; i < 3; i++) for (const u of [1, -1]) q.rod([0, 0.2 + i * 0.15, 0.1], [u * 0.17, 0.34 + i * 0.15, 0.07], 0.045, '#7a5524', 0, 4);
    });
  },
  crates(b, s) {
    for (const [x, y, z, c] of [
      [-0.45, 0, 0, s.c1],
      [0.45, 0, 0, PALE],
      [0, 0.82, 0, s.c2],
    ]) {
      // prettier-ignore
      b.box(0.8, 0.78, 0.8, c, S.wood, x, y, z);
      for (const u of [-0.34, 0.34]) b.box(0.1, 0.8, 0.84, dim(rgb('#8a6a44'), 0.8), S.wood, x + u, y, z);
    }
  },
  blade(b) {
    tilt(b, 0.3, 0.86, 0.35, PI / 2, 0, (q) => {
      q.cyl(0.6, 0.6, 0.07, 16, '#d3dadd', S.metal, 0, 0, 0);
      for (let i = 0; i < 14; i++) q.at(0, 0, 0, (i / 14) * 2 * PI, (e) => e.pr([[0.13, 0.76], [0.15, 0.57], [-0.13, 0.57]], 0, 0.07, '#d3dadd', S.metal)); // prettier-ignore
      q.cyl(0.16, 0.16, 0.14, 8, '#b8402f', 0, 0, 0, 0);
    });
    for (const [x, y, z] of [[-0.66, 0.3, 0.28], [-0.1, 0.3, 0.1], [-0.44, 0.84, 0.2]]) tilt(b, x, y, z, PI / 2, 0, (q) => { q.cyl(0.29, 0.29, 0.95, 10, WOOD, S.wood, 0, -0.5, 0); q.cyl(0.25, 0.25, 0.02, 10, PALE, 0, 0, 0.45, 0); q.cyl(0.12, 0.12, 0.03, 8, '#b88a52', 0, 0, 0.45, 0); }); // prettier-ignore
  },
  anvil(b) {
    b.box(0.95, 0.2, 0.55, IRON, S.metal, 0, 0, 0);
    b.box(0.45, 0.3, 0.36, IRON, S.metal, 0, 0.2, 0);
    b.box(1.1, 0.34, 0.5, '#66727a', S.metal, 0.1, 0.5, 0);
    tilt(b, -0.44, 0.7, 0, 0, PI / 2, (q) => q.cyl(0.2, 0.02, 0.6, 8, '#66727a', S.metal));
    b.box(0.5, 0.05, 0.22, '#ff8a3a', S.neon, 0.1, 0.84, 0);
    tilt(b, 0.35, 0.95, 0.05, 0, -0.7, (q) => { q.cyl(0.07, 0.07, 1.0, 6, WOOD, S.wood); q.box(0.62, 0.3, 0.3, STEEL, S.metal, 0, 0.8, 0); }); // prettier-ignore
  },
  horseshoe(b) {
    const p = round(16, (t) => { const a = PI * (1.5 + 0.17 + t * 1.66); return [cos(a) * 0.72 * (1 - 0.1 * Math.abs(t * 2 - 1)), 0.86 + sin(a) * -0.76, 0]; }).map(([x, y, z]) => [x, 1.72 - y, z]); // prettier-ignore
    for (let i = 0; i + 1 < p.length; i++) {
      const [x, y] = p[i],
        [X, Y] = p[i + 1];
      tilt(b, (x + X) / 2, (y + Y) / 2, 0, 0, Math.atan2(Y - y, X - x), (q) =>
        q.box(Math.hypot(X - x, Y - y) + 0.08, 0.32, 0.2, BRASS, S.metal, 0, -0.16, 0),
      );
    }
    for (const i of [3, 5, 11, 13]) b.box(0.09, 0.13, 0.03, '#33291c', 0, p[i][0], p[i][1] - 0.06, 0.11);
  },
  book(b, s) {
    tilt(b, 0, 0.62, 0, 0.95, 0, (q) => {
      for (const u of [1, -1]) tilt(q, u * 0.46, 0, 0, 0, u * 0.24, (e) => { e.box(0.98, 0.09, 1.25, s.c1, 0, 0, -0.06, 0); e.box(0.88, 0.14, 1.12, '#f4efdf', 0, 0, 0.03, 0); for (let i = 0; i < 4; i++) e.box(0.62, 0.012, 0.07, '#5a6470', 0, 0, 0.172, -0.36 + i * 0.24); }); // prettier-ignore
    });
    b.box(0.5, 0.3, 0.4, s.trim, S.wood, 0, 0, -0.1);
  },
  gear(b, s) {
    for (const [x, y, r, n, c] of [
      [-0.28, 0.72, 0.56, 10, s.late ? STEEL : '#c06a34'],
      [0.62, 1.12, 0.32, 8, BRASS],
    ])
      // prettier-ignore
      tilt(b, x, y, 0, PI / 2, 0, (q) => {
        q.cyl(r, r, 0.2, 14, c, S.metal, 0, -0.1, 0);
        for (let i = 0; i < n; i++) q.at(0, 0, 0, (i / n) * 2 * PI, (e) => e.box(r * 0.34, 0.2, r * 0.36, c, S.metal, 0, -0.1, r * 1.08));
        q.cyl(r * 0.36, r * 0.36, 0.24, 10, IRON, 0, 0, -0.1, 0);
      });
  },
  shells(b) {
    for (const [x, h] of [
      [-0.62, 1.15],
      [0, 1.6],
      [0.62, 1.15],
    ]) {
      // prettier-ignore
      b.cyl(0.27, 0.27, h * 0.55, 12, BRASS, S.metal, x, 0, 0);
      b.lathe([[0.25, 0], [0.24, h * 0.14], [0.13, h * 0.34], [0, h * 0.45]], 12, '#a83a2c', 0, x, h * 0.55, 0, { sm: 1 }); // prettier-ignore
    }
  },
  ingots(b) {
    const one = (x, y) => b.loft([[-0.27, 0.62], [0.27, 0.62], [0.27, -0.62], [-0.27, -0.62]], [[y, 1, 1, 0, x, 0], [y + 0.42, 0.72, 0.86, 0, x, 0]], y > 0.5 ? '#ff9a3c' : '#c8d2d6', y > 0.5 ? S.neon : S.metal); // prettier-ignore
    for (const x of [-0.62, 0, 0.62]) one(x, 0);
    for (const x of [-0.31, 0.31]) one(x, 0.44);
    one(0, 0.88);
  },
  stones(b, s) {
    for (const [x, y, z, w] of [[-0.5, 0, 0, 0.92], [0.5, 0, 0.05, 0.9], [-0.05, 0.56, 0, 0.95]]) b.box(w, 0.54, 0.8, y ? '#d8cfbd' : '#c4baa6', S.stone, x, y, z); // prettier-ignore
    for (const u of [1, -1])
      tilt(b, u * 0.45, 0.2, 0.5, 0, u * 0.62, (q) => { q.cyl(0.05, 0.05, 1.5, 6, WOOD, S.wood); cord(q, [[-0.46, 1.24, 0], [-0.2, 1.42, 0], [0.2, 1.42, 0], [0.46, 1.24, 0]], 0.08, IRON, S.metal, 5); }); // prettier-ignore
  },
  coins(b) {
    for (const [x, z, n] of [[-0.55, 0.1, 4], [0.02, -0.25, 6], [0.1, 0.42, 2]]) for (let i = 0; i < n; i++) b.cyl(0.36, 0.36, 0.13, 12, i % 2 ? '#c8922c' : '#ecc04a', S.metal, x + (i % 2) * 0.04, i * 0.14, z); // prettier-ignore
    tilt(b, 0.66, 0.44, 0.1, PI / 2, 0, (q) => { q.cyl(0.44, 0.44, 0.14, 14, '#ecc04a', S.metal, 0, -0.07, 0); q.cyl(0.3, 0.3, 0.02, 12, '#b8802a', 0, 0, 0.07, 0); }); // prettier-ignore
  },
};

// name: [title, sign, plot w, d, what stands behind: chimney 1, tank 2, vents 3, nothing 0]
const TRADES = {
  bakery: ['Bakery', 'pretzel', 4, 3, 1],
  mill: ['Flour works', 'wheat', 3, 3, 2],
  butcher: ['Butcher', 'ham', 4, 3, 0],
  smokehouse: ['Smokehouse', 'sausage', 4, 3, 3],
  dairy: ['Dairy', 'milk', 4, 3, 2],
  brewery: ['Brewery', 'beer', 4, 3, 2],
  tavern: ['Tavern', 'wine', 5, 4, 0],
  fisher: ['Fish hall', 'fish', 4, 4, 0],
  hunter: ['Hunting lodge', 'antlers', 4, 3, 0],
  granary: ['Granary', 'sack', 4, 4, 2],
  storehouse: ['Storehouse', 'crates', 5, 4, 0],
  woodcutter: ['Timber yard', 'blade', 4, 3, 0],
  quarry: ['Stone works', 'stones', 5, 4, 0],
  smithy: ['Armorer', 'anvil', 4, 3, 1],
  stable: ['Riding hall', 'horseshoe', 6, 4, 0],
  scriptorium: ['Library', 'book', 5, 4, 0],
  workshop: ['Machine shop', 'gear', 5, 4, 3],
  gunfoundry: ['Gun works', 'shells', 7, 6, 1],
  steelworks: ['Steelworks', 'ingots', 10, 8, 1],
  depot: ['Trade house', 'coins', 5, 4, 0],
};
// the back of the house: what smokes or stores
function behind(b, s, what, x, z, h) {
  if (what === 1) stack(b, s, x, z, h + 1.5, 0.17);
  if (what === 2) {
    b.cyl(0.42, 0.42, h + 0.7, 10, s.white, s.late ? S.hull : S.ribs, x, 0, z, { top: 0 });
    b.dome(0.42, 0.3, 10, 2, mix(s.c2, s.white, 0.4), S.metal, x, h + 0.7, z);
  }
  if (what === 3)
    for (const i of [-0.4, 0, 0.4]) {
      b.cyl(0.11, 0.11, 0.7, 6, s.steel, S.metal, x - 0.2 + i, h, z);
      b.cyl(0.2, 0.05, 0.16, 6, s.dark, S.metal, x - 0.2 + i, h + 0.76, z);
      if (!i) b.puff(x - 0.2, h + 1, z, 0.6);
    }
}
function shop(b, s, k, [, sign, W, D, what]) {
  const w = W - 0.3,
    d = D - 0.3,
    big = Math.min(1.5, Math.max(1, Math.min(W / 4, D / 3) ** 0.75)), // the sign grows with the house
    zb = -d / 2 + d * 0.23,
    zf = d * 0.12,
    hb = 1.35 * big,
    hf = 0.95 * big,
    bx = w / 2 - 0.5;
  ground(b, s, W - 0.05, D - 0.05, s.late ? S.hull : S.slab);
  if (s.age === 'modern') {
    b.box(w, hb, d * 0.46, s.wall, s.win, 0, 0, zb, { pw: 0.62, fh: hb / Math.round(hb / 0.68) });
    houseRoof(b, s, w, d * 0.46, hb, 0, zb);
    b.box(w * 0.94, hf, d * 0.44, s.walls[(k + 1) % 3], S.plaster, 0, 0, zf, { top: s.pave, tm: S.slab });
    b.box(w * 0.86, hf * 0.72, 0.06, s.white, S.shop, 0, 0.06, zf + d * 0.22, { pw: 0.45, fh: hf * 0.72 });
    b.box(w * 0.98, 0.16, d * 0.46, s.c1, S.metal, 0, hf - 0.08, zf);
    b.box(w * 0.9, 0.05, 0.4, s.c2, S.cloth, 0, hf * 0.8, zf + d * 0.22 + 0.2);
    behind(b, s, what, bx, zb - d * 0.05, hb);
    b.at(0, hf + 0.08, zf, 0, (q) => pull(q, big, big, big, (e) => SIGNS[sign](e, s)));
  } else if (s.age === 'future') {
    pod(b, s, w, hb * 1.15, d * 0.5, 0, 0, zb, s.wall, s.win);
    b.pr(cham(w * 0.86, d * 0.38, 0.3).map((p) => [p[0], p[1] + zb]), hb * 1.15, 0.1, s.tint, S.hull); // prettier-ignore
    b.pr(cham(w * 0.96, d * 0.52, 0.3).map((p) => [p[0], p[1] + zf]), 0.05, hf * 0.8, s.white, S.shop, { pw: 0.45, fh: hf * 0.8, top: 0 }); // prettier-ignore
    b.pr(cham(w, d * 0.58, 0.34).map((p) => [p[0], p[1] + zf]), hf * 0.85, 0.14, s.c1, S.hull); // prettier-ignore
    b.pr(cham(w * 1.01, d * 0.59, 0.34).map((p) => [p[0], p[1] + zf]), hf * 0.78, 0.07, s.glow, S.neon, { top: 0 }); // prettier-ignore
    behind(b, s, what, bx, zb, hb * 1.1);
    b.cyl(0.95 * big, 0.95 * big, 0.08, 16, s.white, S.hull, 0, hf + 0.03, zf);
    b.at(0, hf + 0.12, zf, 0, (q) => pull(q, big, big, big, (e) => SIGNS[sign](e, s)));
  } else {
    b.vault(w, d * 0.56, hb * 1.25, 9, 0.05, s.tint, S.hull, { x: 0, z: zb, ends: [s.white, S.hull], pw: 1.2, fh: 1 });
    b.vault(w * 1.02, 0.1, hb * 1.28, 9, 0.05, s.glow, S.neon, { x: 0, z: zb - 0.02 });
    b.cyl(1.25 * big, 1.12 * big, hf * 0.75, 16, s.white, S.shop, 0, 0.05, zf, { top: 0, nu: 14 });
    b.lathe([[1.15 * big, 0], [1.32 * big, 0.08], [1.25 * big, 0.2], [0, 0.22]], 18, s.c1, S.hull, 0, hf * 0.8, zf); // prettier-ignore
    for (const u of [1, -1]) if (w > 3.4) (b.cyl(0.36, 0.34, hf * 0.8, 10, s.c1, S.hull, u * (w / 2 - 0.45), 0.05, zf + 0.25, { top: 0 }), b.dome(0.36, 0.34, 10, 2, s.glass, S.fins, u * (w / 2 - 0.45), hf * 0.8 + 0.05, zf + 0.25)); // prettier-ignore
    behind(b, s, what, bx, zb, hb * 0.8);
    // the sign hovers in a ring of light
    glowRing(b, s, 0.92 * big, 0, hf + 0.2, zf, 0.06, 18);
    b.at(0, hf + 0.42, zf, 0, (q) => pull(q, big, big, big, (e) => SIGNS[sign](e, s)));
  }
  b.lamp(0, hf * 0.7, d / 2 + 0.2, 0.8);
  if (W > 4.5) (lampost(b, s, -w / 2 + 0.15, d / 2 - 0.05, 1), bed(b, s, 0.8, 0.3, w / 2 - 0.5, d / 2 - 0.05));
}
for (const age of ['modern', 'future', 'space']) {
  const L = lister(age, KITS_MORE);
  for (const [id, t] of Object.entries(TRADES)) {
    const big = Math.min(1.5, Math.max(1, Math.min(t[2] / 4, t[3] / 3) ** 0.75));
    L('t_' + id, t[0], t[2], t[3], 3.4 * big, (b, s, k) => shop(b, s, k, t));
  }
  // water: a white mushroom, a glass bowl on three fins, a sphere of water that hangs in the air
  L('t_well', 'Water tower', 2, 2, 5.4, (b, s) => {
    ground(b, s, 1.9, 1.9, s.late ? S.hull : S.slab);
    const W = '#3fa0c8';
    if (age === 'modern') {
      b.lathe([[0.45, 0], [0.24, 0.6], [0.2, 2.6], [0.5, 3.1], [0.92, 3.5], [0.95, 4], [0.6, 4.5], [0, 4.65]], 14, s.white, S.metal, 0, 0, 0, { sm: 1 }); // prettier-ignore
      b.cyl(0.965, 0.965, 0.26, 14, s.c1, 0, 0, 3.6, 0, { top: 0 });
    } else if (age === 'future') {
      for (let i = 0; i < 3; i++) { const a = (i / 3) * 2 * PI; b.line([[sin(a) * 0.85, 0, cos(a) * 0.85], [sin(a) * 0.4, 1.7, cos(a) * 0.4], [sin(a) * 0.78, 3.3, cos(a) * 0.78]], 0.1, s.white, S.hull, 5); } // prettier-ignore
      b.lathe([[0.2, 2.5], [0.75, 2.85], [0.95, 3.5]], 16, s.white, S.hull, 0, 0, 0, { sm: 1 }); // prettier-ignore
      b.cyl(0.86, 0.86, 0.75, 16, W, S.glass, 0, 3.5, 0, { nu: 12, top: '#7fd0e4', tm: S.water });
      b.cyl(0.98, 0.98, 0.09, 16, s.glow, S.neon, 0, 3.46, 0, { top: 0 });
      b.dome(0.9, 0.3, 16, 2, s.white, S.hull, 0, 4.25, 0);
      b.cyl(0.07, 0.07, 2.5, 6, W, S.neon, 0, 0.05, 0);
    } else {
      b.lathe([[0.9, 0.05], [0.8, 0.3], [0.45, 0.45], [0, 0.46]], 16, s.white, S.hull); // prettier-ignore
      b.cyl(0.09, 0.03, 2.2, 6, '#8fe0ff', S.neon, 0, 0.45, 0);
      b.ball(0.86, 16, 8, W, S.water, 0, 3.4, 0);
      glowRing(b, s, 1.02, 0, 3.4, 0, 0.05, 20);
      b.at(0, 3.4, 0, 0, (q) => q.ring(0.98, 0.045, 20, s.white, S.hull, 0, 0, 0, { k: 3 }), 0.9);
    }
    b.lamp(0, 3, 1, 0.5);
  });
}
