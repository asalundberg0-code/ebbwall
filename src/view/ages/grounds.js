// The large grounds of the later ages, made for their real size in the rules: the stadium, the wind farm, the airfield and the refinery.
// Ids: modern_ future_ space_ + stadium | wind | field | refinery; modern_field4 = the first airfield, with propeller planes.
import { S, lister, mix, dim, door, entry, tree, lampost, ground, ngon, houseRoof, stack, tanks, mast } from '../kits/build_modern.js';
import { glowRing } from '../kits/build_future.js';
import { KITS_MORE } from './more.js';
const PI = Math.PI,
  { sin, cos } = Math;
const land = (s) => dim(s.reg === 'desert' ? '#c8a878' : s.reg === 'north' ? '#7d8a68' : s.reg === 'plains' ? '#93964f' : '#69894a', 0.66);

// ---------------------------------------------------------------- the stadium, 16 x 14
const pull = (b, x, y, z, f) => {
  const o = b.M;
  b.M = o.clone();
  b.M.multiply(o.clone().makeScale(x, y, z));
  f(b);
  b.M = o;
};
function stadium(b, s) {
  const late = s.late,
    n = 28;
  ground(b, s, 16, 14, late ? S.hull : S.slab);
  pull(b, 1, 1, 0.86, (q) => {
    // outside: a high wall with arches, a band of the kingdom, the lip
    q.lathe([[7.1, 0], [7.35, 3.4]], n, late ? s.white : s.wall, late ? S.ribbon : S.arch, 0, 0, 0, { nu: 44, nv: 3 }); // prettier-ignore
    q.lathe([[7.42, 0], [7.46, 0.4]], n, s.c1, 0, 0, 3.4, 0); // prettier-ignore
    q.lathe([[7.46, 3.8], [6.9, 3.85]], n, s.white, late ? S.hull : S.plaster); // prettier-ignore
    // five rings of seats in the colours of the kingdom
    for (let i = 0; i < 5; i++) {
      const r = 6.9 - i * 0.52,
        y = 3.75 - i * 0.68;
      q.lathe([[r, y], [r - 0.52, y - 0.58]], n, i % 2 ? s.c2 : i === 2 ? s.white : s.c1, 0, 0, 0, 0); // prettier-ignore
      q.lathe([[r - 0.5, y - 0.56], [r - 0.56, y - 0.7]], n, s.white, S.plaster); // prettier-ignore
    }
    q.cyl(4.36, 4.36, 0.03, n, '#5f9440', S.plain, 0, 0.07, 0);
    // the roof: a white ring that leaves the middle open
    if (s.age !== 'space') {
      q.lathe([[5.3, 4.9], [6.6, 5.25], [7.7, 4.55]].reverse(), n, late ? s.white : '#a5a59c', late ? S.hull : S.ribs, 0, 0, 0, { sm: 0 }); // prettier-ignore
      q.lathe(
        [
          [7.72, 4.42],
          [7.74, 4.62],
        ],
        n,
        s.c1,
        late ? S.hull : S.cloth,
      );
      q.lathe([[7.68, 4.45], [5.3, 4.8]].reverse(), n, dim(s.white, 0.7), S.plaster); // prettier-ignore
      q.ring(5.3, 0.09, n, late ? s.glow : s.c1, late ? S.neon : S.metal, 0, 4.9, 0, { k: 3 });
    } else {
      q.lathe([[7.4, 3.9], [6.7, 5.6], [5.2, 6.7]], n, s.glass, S.fins, 0, 0, 0, { sm: 1, nu: 40, nv: 4 }); // prettier-ignore
      q.lathe([[5.1, 6.62], [6.55, 5.5], [7.2, 3.95]], n, mix(s.glass, s.white, 0.55), S.hull, 0, 0, 0, { sm: 1 }); // prettier-ignore
      q.ring(5.2, 0.16, n, s.glow, S.neon, 0, 6.7, 0, { k: 3 });
    }
  });
  if (s.age !== 'space')
    for (let i = 0; i < 14; i++) {
      const a = ((i + 0.5) / 14) * 2 * PI;
      b.rod([sin(a) * 7.5, 0, cos(a) * 7.5 * 0.86], [sin(a) * 7.55, 4.65, cos(a) * 7.55 * 0.86], 0.09, s.white, late ? S.hull : S.metal, 4);
    }
  // the grass with its lines
  const g = ['#5f9440', '#6fa64a'];
  for (let i = 0; i < 6; i++) b.box(0.95, 0.06, 3.9, g[i % 2], late ? S.plain : S.plain, -2.375 + i * 0.95, 0.12, 0);
  for (const [x, z, w, d] of [[0, 1.85, 5.6, 0.07], [0, -1.85, 5.6, 0.07], [-2.77, 0, 0.07, 3.7], [2.77, 0, 0.07, 3.7], [0, 0, 0.07, 3.7]]) b.box(w, 0.02, d, '#f2f2ea', 0, x, 0.18, z); // prettier-ignore
  b.ring(0.62, 0.04, 14, '#f2f2ea', 0, 0, 0.19, 0, { k: 3 });
  if (s.age === 'modern')
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      // prettier-ignore
      b.rod([x * 6.9, 0, z * 5.9], [x * 6.7, 8.2, z * 5.7], 0.13, s.steel, S.metal, 5);
      b.at(x * 6.7, 8.2, z * 5.7, Math.atan2(-x, -z), (q) => q.box(1.5, 0.85, 0.14, '#fff3cf', S.neon, 0, -0.2, 0.06), 0.35);
      b.lamp(x * 6.4, 8, z * 5.4, 1.6);
    }
  else {
    // the screens float over the grass
    b.cyl(1.05, 0.95, 0.8, 12, s.glow, S.show, 0, 4.2, 0, { top: s.white, us: 0.8 });
    glowRing(b, s, 1.25, 0, 4.1, 0, 0.06, 18);
    for (const x of [-4, 4]) b.lamp(x, 4, 0, 1.6);
  }
  b.at(0, 0, 6.1, 0, (q) => {
    q.box(4.2, 2.6, 0.9, late ? s.white : s.base[0], late ? S.hull : S.plaster, 0, 0, 0);
    entry(q, s, 0, 0.46, 3.2, 1.5);
    q.box(2.9, 0.5, 0.08, s.late ? s.glow : s.c2, s.late ? S.neon : 0, 0, 1.95, 0.46);
  });
  for (const x of [-7.3, 7.3]) for (const z of [-6.3, 6.3]) tree(b, s, x, z, 1.2);
}

// ---------------------------------------------------------------- the wind farm, 12 x 8
function wind(b, s) {
  b.box(11.9, 0.06, 7.9, land(s), S.leaf);
  b.box(11.6, 0.03, 0.5, s.pave, S.tar, 0, 0.06, 3.0);
  const P = [[-3.9, 0.9, 7], [0, -2, 7.6], [3.9, 0.9, 7]]; // prettier-ignore
  P.forEach(([x, z, h], i) => {
    b.box(0.4, 0.03, 2.6 - z + 0.4, s.pave, S.tar, x, 0.06, (z + 3) / 2);
    b.cyl(0.62, 0.55, 0.22, 10, '#b9b6ac', S.plaster, x, 0, z);
    if (s.age === 'modern') {
      b.lathe([[0.25, 0.2], [0.13, h - 0.1]], 9, '#eef0ee', S.metal, x, 0, z, { sm: 1 }); // prettier-ignore
      b.box(0.36, 0.36, 0.95, '#eef0ee', S.metal, x, h - 0.16, z);
      b.box(0.37, 0.12, 0.6, s.c1, 0, x, h - 0.02, z - 0.1);
      b.part('rotor' + i, 'rotor', [x, h, z + 0.62], 'z', (q) => {
        q.at(0, 0, 0, 0, (e) => e.lathe([[0.2, -0.12], [0.17, 0.08], [0, 0.26]], 8, '#eef0ee', S.metal), PI / 2); // prettier-ignore
        for (let k = 0; k < 3; k++)
          q.at(0, 0, 0, 0, (e) => {
            e.loft([[-0.12, 0.035], [0.16, 0.035], [0.16, -0.035], [-0.12, -0.035]], [[0.12, 0.7, 1], [0.6, 1.25, 1], [2.75, 0.35, 0.5]], '#f4f5f3', S.metal, { keep: 1 }); // prettier-ignore
            e.box(0.16, 0.26, 0.05, '#c8432f', 0, 0.02, 2.32, 0);
          }, 0, (k * 2 * PI) / 3 + i * 0.5); // prettier-ignore
      });
    } else {
      // a hoop of light on a mast, the wheel turns in it
      const R = s.age === 'future' ? 1.75 : 1.6;
      b.lathe([[0.3, 0.2], [0.12, 2.2], [0.16, h - 1.2 - R]], 10, s.white, S.hull, x, 0, z, { sm: 1 }); // prettier-ignore
      b.at(x, h - 1.2, z, 0, (q) => { q.lathe([[R + 0.02, -0.3], [R + 0.2, 0], [R + 0.04, 0.32], [R - 0.06, 0], [R + 0.02, -0.3]], 24, s.white, S.hull); q.ring(R + 0.05, 0.06, 24, s.glow, S.neon, 0, 0.34, 0, { k: 3 }); }, PI / 2); // prettier-ignore
      b.part('rotor' + i, 'rotor', [x, h - 1.2, z], 'z', (q) => {
        const n = s.age === 'future' ? 5 : 7;
        q.at(0, 0, 0, 0, (e) => e.lathe([[0.22, -0.2], [0.26, 0], [0, 0.34]], 10, s.c1, S.hull), PI / 2); // prettier-ignore
        for (let k = 0; k < n; k++) q.at(0, 0, 0, 0, (e) => e.loft([[-0.2, 0.04], [0.2, 0.04], [0.2, -0.04], [-0.2, -0.04]], [[0.2, 0.5, 1, 0.5], [R - 0.12, 1, 0.6, 0.1]], '#e6ecec', S.hull), 0, (k / n) * 2 * PI); // prettier-ignore
      });
    }
    b.lamp(x, h, z + 0.7, 0.3);
  });
  // where the power is gathered
  b.box(1.7, 1.0, 1.2, s.wall, s.late ? S.hull : S.plaster, 3.6, 0.05, -2.6);
  if (s.late) b.box(1.72, 0.06, 1.22, s.glow, S.neon, 3.6, 0.8, -2.6);
  else houseRoof(b, s, 1.7, 1.2, 1.05, 3.6, -2.6, 0);
  door(b, s, 3.3, -1.98, 0.36, 0.7);
  for (let i = 0; i < 3; i++) {
    b.box(0.5, 0.7, 0.5, s.steel, S.ribs, 1.5 + i * 0.62, 0.05, -3.2);
    b.cyl(0.05, 0.05, 0.3, 5, '#a86a4a', 0, 1.5 + i * 0.62, 0.75, -3.2);
  }
  // sheep do not mind
  if (!s.late) for (const [x, z] of [[-2.2, 1.9], [-1.5, 2.2], [-5.0, -1.7], [2.0, 1.8], [-4.4, -2.2]]) { b.box(0.24, 0.2, 0.4, '#efeadd', S.cloth, x, 0.16, z); b.box(0.12, 0.14, 0.14, '#3a332e', 0, x, 0.24, z + 0.25); } // prettier-ignore
  for (const [x, z] of [[-5.4, -3.3], [-4.7, -3.5], [5.5, 2.2]]) tree(b, s, x, z, 1.1); // prettier-ignore
}

// ---------------------------------------------------------------- the airfield, 26 x 8
const prop = (b, s, x, z, ry, c) =>
  b.at(x, 0, z, ry, (q) => {
    q.at(0, 0.5, 0, 0, (e) => e.lathe([[0.03, -1.15], [0.17, -0.3], [0.21, 0.5], [0.15, 0.8], [0, 0.86]], 7, c, S.metal, 0, 0, 0, { sm: 1 }), PI / 2 - 0.08); // prettier-ignore
    q.box(2.5, 0.05, 0.5, c, S.metal, 0, 0.44, 0.25);
    for (const u of [-0.85, 0.85]) q.box(0.3, 0.015, 0.3, s.c2, 0, u, 0.49, 0.25);
    q.box(0.9, 0.04, 0.3, c, S.metal, 0, 0.62, -0.98);
    q.box(0.05, 0.42, 0.34, s.c1, 0, 0, 0.6, -1.0);
    q.box(0.2, 0.16, 0.36, '#2a3338', S.metal, 0, 0.66, 0.1);
    q.box(0.9, 0.07, 0.03, '#33291f', 0, 0, 0.42, 0.88);
    for (const u of [-0.3, 0.3]) q.box(0.07, 0.24, 0.2, '#26282a', 0, u, 0.06, 0.4);
  });
const jet = (b, s, x, z, ry, c) =>
  b.at(x, 0, z, ry, (q) => {
    q.at(0, 0.5, 0, 0, (e) => e.lathe([[0.16, -1.2], [0.2, -0.2], [0.17, 0.6], [0, 1.4]], 7, c, s.late ? S.hull : S.metal, 0, 0, 0, { sm: 1 }), PI / 2); // prettier-ignore
    q.pr([[-1.15, -0.75], [1.15, -0.75], [1.15, -0.95], [-1.15, -0.95]].map(([a, d]) => [a, d]), 0.44, 0.05, c, S.metal); // prettier-ignore
    q.pr([[0, 0.7], [1.15, -0.75], [-1.15, -0.75]], 0.45, 0.05, c, s.late ? S.hull : S.metal); // prettier-ignore
    for (const u of [-0.7, 0.7]) q.box(0.26, 0.015, 0.26, s.c1, 0, u, 0.5, -0.6);
    for (const u of [-0.2, 0.2]) q.box(0.04, 0.42, 0.36, s.c1, 0, u, 0.6, -1.0);
    q.box(0.17, 0.12, 0.5, '#243038', S.metal, 0, 0.62, 0.45);
    if (s.late) q.box(0.3, 0.06, 0.04, s.glow, S.neon, 0, 0.47, -1.2);
    else for (const u of [-0.3, 0.3]) q.box(0.07, 0.36, 0.16, '#26282a', 0, u, 0.06, -0.3);
  });
const field = (old) => (b, s) => {
  const L = s.late,
    zr = 1.95;
  b.box(25.9, 0.04, 7.9, land(s), S.leaf);
  // the long way: 25 tiles, with its numbers and its broken line
  b.box(25.4, 0.05, 3.0, old ? '#7c7a70' : '#5b5e60', S.tar, 0, 0.03, zr);
  for (let i = 0; i < 9; i++) b.box(1.3, 0.02, 0.12, '#efeee4', 0, -9.6 + i * 2.4, 0.08, zr);
  for (const u of [-1, 1]) {
    for (let i = 0; i < 5; i++) b.box(0.9, 0.02, 0.2, '#efeee4', 0, u * 11.9, 0.08, zr - 0.96 + i * 0.48);
    b.box(25.2, 0.03, 0.07, L ? s.glow : '#efeee4', L ? S.neon : 0, 0, 0.08, zr + u * 1.38);
  }
  for (let i = 0; i < 7; i++) b.lamp(-12 + i * 4, 0.3, zr + 1.5, 0.35);
  // the place in front of the sheds
  b.box(19, 0.05, 1.5, s.pave, L ? S.hull : S.slab, -0.6, 0.03, -0.2);
  b.box(8, 0.03, 3.6, s.pave, L ? S.hull : S.slab, 7.4, 0.03, -1.7);
  // three round sheds
  for (let i = 0; i < 3; i++) {
    const x = -9.6 + i * 4.7,
      z = -2.35,
      c = L ? s.white : i % 2 ? s.walls[1] : s.wall;
    b.vault(4.3, 2.9, 2.5, 9, 0.35, old ? '#7d8a80' : mix(s.rc, s.steel, 0.4), L ? S.hull : S.ribs, {
      x,
      z,
      ends: [c, L ? S.hull : S.plaster],
      pw: 1,
      fh: 1,
    });
    b.box(4.3, 0.36, 2.9, c, L ? S.hull : S.plaster, x, 0, z);
    b.box(3.1, 1.75, 0.05, '#20272b', 0, x, 0.04, z + 1.46);
    for (const u of [-1, 1]) b.box(0.75, 1.75, 0.06, L ? s.c1 : dim(s.c1, 0.9), S.ribs, x + u * 1.5, 0.04, z + 1.5, { pw: 0.5, fh: 1 });
    if (L) b.vault(4.36, 0.08, 2.54, 9, 0.35, s.glow, S.neon, { x, z: z + 1.44 });
    else b.box(0.9, 0.42, 0.05, s.c2, 0, x, 2.02, z + 1.47);
    b.lamp(x, 1.9, z + 1.9, 0.8);
  }
  // the tower
  const T = [4.4, -2.5];
  if (L) {
    b.lathe([[0.9, 0], [0.42, 1.2], [0.38, 4]], 12, s.white, S.hull, T[0], 0, T[1], { sm: 1 }); // prettier-ignore
    b.lathe([[0.4, 0], [1.25, 0.5], [1.35, 1.2]], 14, s.glass, S.fins, T[0], 4, T[1], { nu: 20 }); // prettier-ignore
    b.dome(1.4, 0.4, 14, 2, s.white, S.hull, T[0], 5.2, T[1]);
    glowRing(b, s, 1.4, T[0], 5.2, T[1], 0.06, 18);
  } else {
    b.box(2.6, 1.7, 2.2, s.wall, s.win, T[0], 0, T[1], { pw: 0.65, fh: 0.85 });
    b.box(2.7, 0.12, 2.3, s.trim, S.plaster, T[0], 1.7, T[1]);
    b.box(1.35, 2.3, 1.35, s.walls[1], S.plaster, T[0], 1.8, T[1]);
    b.at(T[0], 0, T[1], 0, (q) => q.loft(ngon(1.05, 8, 1.05, 0.5), [[4.1, 0.85], [5.1, 1.1]], s.glass, S.fins, { pw: 0.5, fh: 1, top: 0 })); // prettier-ignore
    b.box(2.1, 0.14, 2.1, s.white, S.plaster, T[0], 5.1, T[1]);
    door(b, s, T[0], T[1] + 1.1, 0.46, 0.8);
  }
  mast(b, s, T[0], L ? 5.6 : 5.24, T[1], 1.3, 0.045);
  // fuel, wind sack
  tanks(b, s, 2, 10.6, -3.1, 0.6, 1.1, s.white, 1.35);
  b.rod([12.4, 0, -0.2], [12.4, 2.1, -0.2], 0.04, s.steel, S.metal);
  b.at(12.4, 2, -0.2, 0, (q) => q.cyl(0.2, 0.1, 1.0, 7, '#e8702f', S.cloth), 0, 1.4);
  const M = old ? prop : jet,
    c = old ? ['#7f8a58', '#a08a58', '#8b979c'] : L ? [s.white, s.white, s.c1] : ['#aab4b8', '#98a4aa', '#aab4b8'];
  [[6.8, -1.5, 0.35], [9.1, -1.0, 0.2], [-7.2, zr, PI / 2]].forEach(([x, z, r], i) => M(b, s, x, z, r, c[i])); // prettier-ignore
};

// ---------------------------------------------------------------- the refinery, 10 x 8
function refinery(b, s) {
  const L = s.late,
    m = L ? S.hull : S.metal,
    pipe = L ? s.white : '#c3c9ca';
  ground(b, s, 9.9, 7.9, L ? S.hull : S.tar, L ? s.pave : '#8b877c');
  // three columns with their landings
  for (const [x, z, h, r] of [
    [-3.3, -2.2, 6.2, 0.55],
    [-1.9, -2.4, 5.0, 0.45],
    [-0.7, -2.2, 4.0, 0.4],
  ]) {
    // prettier-ignore
    b.cyl(r * 1.4, r * 1.3, 0.35, 10, s.base[0], S.plaster, x, 0, z);
    b.cyl(r, r, h - 0.4, 12, pipe, m, x, 0.35, z, { top: 0 });
    b.dome(r, r * 0.6, 12, 2, pipe, m, x, h - 0.05, z);
    for (let i = 1; i < 4; i++) {
      const y = (h * i) / 4 + 0.3;
      b.cyl(r * 1.55, r * 1.55, 0.08, 10, L ? s.glow : '#c8582f', L ? S.neon : S.metal, x, y, z);
    }
    b.rod([x + r, h - 0.2, z + 0.1], [x + r + 0.25, 0.4, z + 0.3], 0.09, L ? s.glow : '#a4684a', L ? S.neon : S.metal, 5);
    b.lamp(x, h * 0.6, z + r + 0.4, 0.6);
  }
  // two balls on legs
  for (const x of [1.5, 3.7]) {
    b.ball(0.98, 14, 7, x < 2 ? s.white : mix(s.c2, s.white, L ? 0.5 : 0.35), m, x, 1.45, -2.5);
    b.cyl(1.0, 1.0, 0.09, 14, L ? s.glow : s.steel, L ? S.neon : S.metal, x, 1.4, -2.5, { top: 0 });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * PI; b.rod([x + sin(a) * 0.95, 0, -2.5 + cos(a) * 0.95], [x + sin(a) * 0.85, 1.35, -2.5 + cos(a) * 0.85], 0.06, s.steel, S.metal, 4); } // prettier-ignore
  }
  // wide oil tanks in front
  for (const [x, z, r] of [
    [3.3, 0.6, 1.25],
    [1.0, 1.9, 0.95],
    [3.5, 2.9, 0.9],
  ]) {
    // prettier-ignore
    b.cyl(r, r, 1.15, 16, L ? s.white : '#e2ded2', L ? S.hull : S.ribs, x, 0, z, { top: 0 });
    b.lathe([[r * 1.02, 0], [r * 1.02, 0.09], [0, 0.26]], 16, L ? s.white : '#cfcabb', m, x, 1.15, z); // prettier-ignore
    b.cyl(r * 1.015, r * 1.015, 0.24, 16, s.c1, 0, x, 0.72, z, { top: 0 });
  }
  // the pipe bridge
  for (const x of [-4.2, -2.4, -0.6]) for (const z of [-0.75, -0.25]) b.box(0.1, 1.4, 0.1, s.steel, S.metal, x, 0, z);
  const C = L ? [s.white, s.glow, s.white] : ['#b8bfc0', '#c8582f', '#d8a83c'];
  C.forEach((c, i) => b.rod([-4.5, 1.5, -0.8 + i * 0.27], [2.2, 1.5, -0.8 + i * 0.27], 0.09, c, L && i === 1 ? S.neon : S.metal, 5));
  b.rod([2.2, 1.5, -0.55], [2.6, 0.9, 0.2], 0.09, C[0], S.metal, 5);
  // the oven and the house of the watch
  b.box(2.2, 1.6, 1.5, s.wall, L ? S.hull : S.plaster, -3.5, 0, 0.9);
  b.box(2.3, 0.12, 1.6, s.trim, S.metal, -3.5, 1.6, 0.9);
  stack(b, s, -4.0, 0.9, 4.6, 0.2);
  b.box(2.6, 1.2, 1.3, s.walls[1], s.win, -2.4, 0, 2.9, { pw: 0.65, fh: 1.2 });
  houseRoof(b, s, 2.6, 1.3, 1.2, -2.4, 2.9, 0);
  door(b, s, -2.4, 3.56, 0.42, 0.75);
  // the flame that never goes out
  const F = [4.4, -0.9];
  b.rod([F[0], 0, F[1]], [F[0], 5.6, F[1]], 0.1, pipe, m, 6);
  for (const [x, z] of [[-0.45, 0.3], [0.2, 0.55], [0.1, -0.6]]) b.rod([F[0] + x, 0, F[1] + z], [F[0], 3.6, F[1]], 0.035, s.steel, S.metal, 3); // prettier-ignore
  b.lathe([[0.1, 0], [0.26, 0.28], [0.17, 0.62], [0, 1.1]], 7, L ? '#7fd8ff' : '#ff9a2c', S.neon, F[0], 5.6, F[1], { sm: 1 }); // prettier-ignore
  b.lamp(F[0], 6.3, F[1], 2);
  lampost(b, s, -0.4, 3.6);
}

// ---------------------------------------------------------------- the stud farm, 8 x 6: white rails, a green ring to run in, a round hall
const horse = (b, x, z, ry, c) =>
  b.at(x, 0, z, ry, (q) => {
    q.box(0.24, 0.26, 0.72, c, 0, 0, 0.36, 0);
    q.at(0, 0.56, 0.34, 0, (e) => e.box(0.14, 0.42, 0.18, c, 0, 0, 0, 0), 0.5);
    q.box(0.13, 0.15, 0.34, c, 0, 0, 0.86, 0.6);
    q.box(0.05, 0.3, 0.1, '#2c211a', 0, 0, 0.34, -0.42);
    for (const u of [-0.08, 0.08]) for (const v of [-0.28, 0.28]) q.box(0.07, 0.38, 0.08, dim(c, 0.8), 0, u, 0, v);
  });
function stud(b, s) {
  const L = s.late;
  b.box(7.9, 0.05, 5.9, land(s), S.leaf);
  b.box(7.4, 0.03, 3.5, '#a88a5c', S.tar, 0, 0.05, 1.05);
  b.box(5.2, 0.03, 1.5, land(s), S.leaf, 0, 0.08, 1.05);
  // the rails
  const w = L ? s.white : '#e9e6da',
    run = (x0, z0, x1, z1, n) => {
      for (let i = 0; i <= n; i++) b.box(0.09, 0.62, 0.09, w, L ? S.hull : S.wood, x0 + ((x1 - x0) * i) / n, 0, z0 + ((z1 - z0) * i) / n);
      for (const y of [0.3, 0.55]) b.rod([x0, y, z0], [x1, y, z1], 0.035, L && y > 0.5 ? s.glow : w, L && y > 0.5 ? S.neon : 0, 4);
    };
  run(-3.8, 2.85, 3.8, 2.85, 6);
  run(-3.8, -0.7, -3.8, 2.85, 3);
  run(3.8, -0.7, 3.8, 2.85, 3);
  // the hall
  const c = L ? s.tint : s.rc;
  if (s.age === 'space')
    for (const x of [-2.3, 0, 2.3]) { b.dome(1.25, 1.5, 12, 4, x ? s.wall : c, S.hull, x, 0.35, -1.75); b.cyl(1.27, 1.27, 0.35, 12, s.white, S.hull, x, 0, -1.75, { top: 0 }); glowRing(b, s, 1.27, x, 0.38, -1.75, 0.04, 14); b.box(0.8, 0.95, 0.4, '#20272b', 0, x, 0, -0.68); } // prettier-ignore
  else {
    b.box(7.2, 1.25, 1.9, s.wall, L ? S.hull : S.plaster, 0, 0, -1.8);
    b.at(0, 0, -1.8, PI / 2, (q) =>
      q.vault(2.2, 7.4, 0.95, 8, 1.2, c, L ? S.hull : S.ribs, { ends: [s.wall, L ? S.hull : S.plaster], pw: 1, fh: 1 }),
    );
    for (let i = 0; i < 5; i++) { b.box(0.8, 0.95, 0.05, '#2a211b', 0, -2.7 + i * 1.35, 0.03, -0.85); b.box(0.8, 0.42, 0.07, i % 2 ? s.c1 : s.c2, S.wood, -2.7 + i * 1.35, 0.03, -0.83); } // prettier-ignore
    if (L) b.box(7.22, 0.06, 0.06, s.glow, S.neon, 0, 1.16, -0.84);
  }
  [[-1.9, 0.0, 1.4, '#7a4a2c'], [0.7, 2.1, -1.5, '#c9a878'], [2.9, 1.2, 0.3, '#3a2c24'], [-2.9, 1.5, 2.9, '#a8a49a']].forEach((h) => horse(b, ...h)); // prettier-ignore
  b.box(0.9, 0.24, 0.36, L ? s.white : '#8a6a48', L ? S.hull : S.wood, 2.2, 0.05, -0.3, { top: '#4f9ab8', tm: S.water });
}

for (const age of ['modern', 'future', 'space']) {
  const M = lister(age, KITS_MORE);
  M('stadium', 'Stadium', 16, 14, 9, stadium, { big: 1 });
  M('wind', 'Wind farm', 12, 8, 10.6, wind);
  M('field', 'Airfield', 26, 8, 7, field(0));
  M('stud', 'Stud farm', 8, 6, 3.4, stud);
  M('refinery', 'Refinery', 10, 8, 7, refinery);
}
lister('modern', KITS_MORE)('field4', 'First airfield', 26, 8, 7, field(1));
