// The great works of the modern, future and space ages, the World Net, the Sky Ladder and the five parts of the colony ship, stage by stage. How a work is written down: great_1_4.js.
// The shapes are curved sheets, rings and lofts of kits/great_bits.js; their windows, water, light and hulls are the surfaces 16 to 34 of kits/build_modern.js.
//   GREAT57[id]              what wonders.js draws. Besides the works and the projects: ship_hull ship_life ship_sleep ship_drive ship_map, the yards of the colony ship
//   SHIP_PARTS               part id of a7_space.js -> its yard above
//   ship_stack(at, x, y, z)  the finished ship in one piece, SHIP_HIGH tall, ready to fly: at(shape, x, y, z, turn)
import { G } from '../kit.js';
import { PI, H, IRON, GOLD, tree } from '../kits/build_gunpowder.js';
import { C1, C2, pond, ROCK, Big, works, plate, footing, ring, statue, basin, jet, crag, mastOf, surf, tube, torus, ball, loft, oct, gon, limb, sized } from '../kits/great_bits.js'; // prettier-ignore
const { sin, cos, abs, max, min, round } = Math,
  PAVE = '#b9b4a8|23|0.7',
  PALEP = '#d9d6cc|23|0.7',
  CONC = '#b1ada3|23|0.45',
  WHITE = '#d2d3ce|30',
  TILE = '#d8d2c4|23|0.8',
  STEELW = '#c9cfd2|9',
  BLUE = '#2b5f86|16',
  DEEP = '#1c2b3a|16',
  WARM = '#c08a55|1',
  GOLDH = '#d6a94e|30',
  LIGHT = '#8ff0e0|21',
  LIGHTW = '#ffe2ae|21',
  LIGHTB = '#a9b8ff|21',
  AMBER = '#ffb347|21',
  RED = '#ff5a3c|21',
  SOLAR = '#1a2b4a|22|1.4',
  LEAVES = ['#5f8a3e|7', '#6f9a48|7', '#4f7a3c|7', '#86a24a|7'],
  two = (f) => {
    for (const s of [-1, 1]) f(s);
  },
  // how much of a thing stands at stage s, when it begins at a and is whole at e
  part = (s, a, e) => min(1, max(0, (s - a + 1) / (e - a + 1))),
  near = (b, n, far) => (b.far ? far : n),
  tuft = (b, x, y, z, r, i = 0) =>
    b.lathe(x, y, z, [[r * 0.6, 0], [r, r * 0.5], [r * 0.7, r * 1.1], [0, r * 1.35]], near(b, 6, 4), LEAVES[abs(i) % 4], { flat: false, soft: 1 }), // prettier-ignore
  wood = (b, x, y, z, h, i = 0) => b.at(x, y, z, i, () => tree(b, 0, 0, h, LEAVES[abs(i) % 4])),
  // a car, a boat: small things that tell how large the rest is
  car = (b, x, y, z, ry, m) =>
    b.far
      ? 0
      : b.at(x, y, z, ry, () => {
          b.box(0, 0.06, 0, 0.42, 0.18, 0.95, m);
          b.box(0, 0.24, -0.06, 0.36, 0.15, 0.5, '#1c2b3a|16', { in: 0.04 });
        }),
  boat = (b, x, y, z, ry, k = 1, m = WHITE) =>
    b.at(x, y, z, ry, () => {
      loft(b, [[[0, 0, 1.3 * k], [0.36 * k, 0, 0.3 * k], [0.3 * k, 0, -1 * k], [-0.3 * k, 0, -1 * k], [-0.36 * k, 0, 0.3 * k]], [[0, 0.4 * k, 1.5 * k], [0.44 * k, 0.34 * k, 0.3 * k], [0.38 * k, 0.32 * k, -1.05 * k], [-0.38 * k, 0.32 * k, -1.05 * k], [-0.44 * k, 0.34 * k, 0.3 * k]]], m); // prettier-ignore
      if (!b.far) b.box(0, 0.33 * k, -0.25 * k, 0.42 * k, 0.26 * k, 0.8 * k, DEEP, { in: 0.05 });
    }),
  lampPole = (b, x, y, z, h = 1.7) => {
    if (b.far) return;
    b.bar([x, y, z], [x, y + h, z], 0.06, STEELW);
    b.box(x, y + h, z, 0.3, 0.05, 0.12, LIGHTW);
  };
export const GREAT57 = {};
const add = (id, W) => (GREAT57[id] = works(id, { sides: [], ...W }));
const SITE = (w, d, y = 'gw_girders') => [[y, 1.2 - w / 2, d / 2 - 1.2, H], ['gw_bricks', w / 2 - 1.8, d / 2 - 0.9, 0.1], ['gw_hut', w / 2 - 1.8, 1.4 - d / 2, 0]]; // prettier-ignore

// ================================================================ House on the Water. 22 x 18 x 17: seven tiled shells over a stepped quay, glass in their mouths, two halls and a small one
// a shell: t runs from its back to its lip, q from the foot to the ridge. The halves meet in a point like two hands
const sheller = (L, W, h, lean) => (t, q, k) => {
  const w = (W / 2) * (0.22 + 0.78 * t ** 0.62),
    y = h * (0.12 + 0.88 * t ** 0.7);
  return [k * w * (1 - q ** 1.61), y * q, L * t + lean * q * t * t];
};
function shell(b, x, z, ry, L, W, h, lean, st, y0 = 2) {
  if (st < 0) return;
  const P = sheller(L, W, h, lean),
    across = (t, u) => (u < 0.5 ? P(t, u * 2, -1) : P(t, 2 - u * 2, 1));
  b.at(x, y0, z, ry, () => {
    const lip = (t, r, m) => tube(b, Array.from({ length: 13 }, (_, i) => across(t, i / 12)), r, 5, m, { n: 16, fv: 6, fu: 3 }); // prettier-ignore
    if (st < 1) {
      for (const t of near(b, [0.25, 0.5, 0.75, 1], [0.4, 1])) lip(t, 0.17, '#b9a486|4');
      tube(b, [0.05, 0.3, 0.55, 0.8, 1].map((t) => P(t, 1, 1)), 0.2, 5, '#b9a486|4', { n: 8 }); // prettier-ignore
      return;
    }
    surf(b, (u, v) => across(max(0.012, v), 1 - u), 22, 8, TILE, { fu: 10, fv: 3 });
    surf(b, (u, v) => { const p = across(0.02 + v * 0.97, u); return [p[0] * 0.95, p[1] * 0.96, p[2]]; }, 18, 4, WARM, { fu: 8, fv: 1 }); // prettier-ignore
    // the thick rim of the lip, and the ribs that show on it
    surf(b, (u, v) => { const p = across(1, u); return [p[0] * (1 - v * 0.05), p[1] * (1 - v * 0.04), p[2] + 0.02]; }, 22, 1, '#d8cfb8|4', { fu: 10, fv: 1 }); // prettier-ignore
    if (st < 2) return;
    // glass, set back under the lip, falling outwards in folds
    surf(b, (u, v) => { const q = P(0.86, v, 1), s = 2 * u - 1; return [q[0] * s * 0.94, q[1] * 0.95, q[2] - 0.1 + (1 - v) * 0.9 * (1 - s * s)]; }, 8, 6, '#2d4c5c|16', { pu: 9, pv: 7, fu: 4, fv: 3 }); // prettier-ignore
    if (!b.far) for (const u of [0.25, 0.5, 0.75]) tube(b, [0, 0.33, 0.66, 0.96].map((v) => { const q = P(0.86, v, 1), s = 2 * u - 1; return [q[0] * s * 0.94, q[1] * 0.95, q[2] + (1 - v) * 0.9 * (1 - s * s)]; }), 0.07, 4, WARM, { n: 5 }); // prettier-ignore
  });
}
add('opera', {
  full: 17.2,
  tops: [0, 0, 1, 2, 9, 14, 17, 17, 17, 17],
  crane: [[-9.6, -7.4, 0.2, 0.6, 'gw_towercrane', 1.05, 3, 7], [9.8, -6.6, 0.2, -0.7, 'gw_towercrane', 0.85, 4, 8]], // prettier-ignore
  yard: SITE(22, 18),
  parts: [
    // the quay and its great stairs
    [
      2,
      3,
      (b, s) => {
        plate(b, 22.4, 18.2, '#9c968a|23|0.6', 0.3);
        if (s < 3) {
          footing(b, 20, 14.5, 1);
          for (let i = 0; i < near(b, 12, 6); i++) b.box(-9 + (i % 6) * 3.6, 0.3, i < 6 ? -4 : 2, 0.7, 0.9, 0.7, CONC);
          return;
        }
        const c = '#d9c7b2|23|0.6';
        for (let i = 0; i < near(b, 7, 3); i++) {
          const n = near(b, 7, 3),
            y = 0.3 + (1.7 * i) / n;
          b.box(0, y, -0.9 - 0.28 * i * (7 / n) + 0.3, 20.8 - 0.2 * i, 1.7 / n, 16.2 - 0.62 * i * (7 / n), c, { f: 'fblrt' });
        }
        b.at(0, 0, -8.7, PI, () => b.plate(0, 0.5, 18, 1.2, '#2d4c5c|18', 0.35, { uv: [[0, 0], [16, 0], [16, 1], [0, 1]] })); // prettier-ignore
      },
    ],
    // the great hall
    [
      4,
      8,
      (b, s) => {
        const g = s > 7 ? 2 : 1;
        shell(b, -4.7, -4.6, 0.06, 7.4, 11.4, 14.9, 1.7, min(g, s - 4));
        shell(b, -4.6, 0.2, 0.06, 5.6, 9.4, 9.6, 1.5, min(g, s - 5));
        shell(b, -4.7, -3.6, PI + 0.06, 4.0, 8.4, 8.6, 1.0, min(g, s - 6));
      },
    ],
    // the smaller hall and the guest house
    [
      5,
      9,
      (b, s) => {
        const g = s > 8 ? 2 : 1;
        shell(b, 5.5, -4.3, -0.1, 6.2, 8.6, 11.2, 1.4, min(g, s - 5));
        shell(b, 5.6, -0.4, -0.1, 4.8, 7.0, 7.0, 1.2, min(g, s - 6));
        shell(b, 5.4, -3.4, PI - 0.1, 3.6, 6.4, 6.4, 0.8, min(g, s - 6));
        shell(b, 8.8, 4.6, 0.5, 2.6, 3.4, 3.6, 0.5, min(g, s - 8));
      },
    ],
    [
      9,
      9,
      (b) => {
        for (const [x, z, r, k] of [[-9.6, 8.7, 1.2, 1], [-5.5, 8.9, 1.8, 0.8], [7.2, 8.9, 1.4, 1.1]]) boat(b, x, 0.1, z, r, k, x < -9 ? C1 : WHITE); // prettier-ignore
        for (let i = 0; i < near(b, 6, 3); i++) {
          const x = -9.6 + i * (19.2 / near(b, 5, 2));
          lampPole(b, x, 0.3, 7.7);
          wood(b, x * 1.03, 0.3, -8.2, 1.7, i);
        }
        two((k) => {
          b.bar([k * 0.7, 2, 6.0], [k * 0.7, 6.6, 6.0], 0.09, STEELW);
          b.poly([[k * 0.7 + 0.05, 4.0, 6.0], [k * 0.7 + 1.0, 4.2, 6.1], [k * 0.7 + 1.0, 6.3, 6.1], [k * 0.7 + 0.05, 6.5, 6.0]], k > 0 ? C1 : C2); // prettier-ignore
          b.poly([[k * 0.7 + 0.05, 6.5, 6.0], [k * 0.7 + 1.0, 6.3, 6.1], [k * 0.7 + 1.0, 4.2, 6.1], [k * 0.7 + 0.05, 4.0, 6.0]], k > 0 ? C1 : C2); // prettier-ignore
        });
        // sails of cloth over the tables on the quay
        for (let i = 0; i < 7; i++) { const x = -7.4 + i * 2.1, y = 2.5 + (i % 2) * 0.3; b.bar([x, 0.3, 6.6], [x, y + 0.2, 6.6], 0.08, STEELW); b.lathe(x, y - 0.35, 6.6, [[1.15, 0], [0, 0.62]], 4, i % 3 ? '#efe7d4|6' : i % 2 ? C1 : C2); } // prettier-ignore
        for (let i = 0; i < near(b, 14, 0); i++) b.box(((i * 7) % 19) - 9, 1.0, 6.9 + (i % 3) * 0.3, 0.16, 0.42, 0.14, i % 3 ? '#3c4a5c|6' : C1);
      },
    ],
  ],
  lamps: () => [[-4.6, 4, 5.2, 2.6], [5.6, 3.6, 4, 2.2], [-9, 2, 7.7], [9, 2, 7.7], [0, 2.4, 6.4, 1.4]], // prettier-ignore
  flags: [[6.6, 9.6, -6.6, 2, 1.5]],
});

// ================================================================ Hall of Nations. 20 x 14 x 38: a curved tower between two walls of white stone, a round hall with a hollow roof, a globe and the flags of all peoples
const lensAt = (y, k = 1, w = 10.6, d = 4.4) => {
  const n = 6,
    o = [];
  for (const q of [1, -1]) for (let i = 0; i < n; i++) {
    const u = (i / n) * 2 - 1; // front from left to right, back again
    o.push([q * u * (w / 2) * k, y, q * (d / 2 - 1.15 + 1.15 * (1 - u * u)) * k]);
  } // prettier-ignore
  // corners of the ends
  o.splice(6, 0, [(w / 2) * k, y, (d / 2 - 1.15) * k]);
  o.push([(-w / 2) * k, y, (1.15 - d / 2) * k]);
  return o;
};
add('worldhall', {
  full: 38,
  tops: [0, 0, 1, 6, 13, 20, 27, 33, 35.5, 38],
  crane: [[4.4, -4.6, 0.2, -1.2, 'gw_towercrane', 1.5, 3, 5], [-3.2, -3.1, 'top', 0.7, 'gw_towercrane', 0.7, 4, 8]], // prettier-ignore
  yard: SITE(20, 14),
  parts: [
    [
      2,
      8,
      (b, s) => {
        const Y = [0, 0, 1, 6, 13, 20, 27, 33.5, 35.5][s],
          F = 1.12;
        plate(b, 20.4, 14.4, PALEP, 0.22);
        if (s === 2) {
          b.at(-3.2, 0, -3.1, 0, () => footing(b, 11.4, 5.2, 0.8));
          b.at(4.6, 0, 2.2, 0, () => b.lathe(0, 0.2, 0, [[4.9, 0], [4.9, 0.5], [4.2, 0.5], [4.2, 0]], 20, CONC, { flat: false })); // prettier-ignore
          return;
        }
        b.at(-3.2, 0.2, -3.1, 0, () => {
          const top = s === 8 ? Y : max(3.4, Y - 5.5),
            n = max(1, round((top - 3) / F));
          // open ground floor on pillars, then glass between the two stone walls
          for (let i = 0; i < near(b, 7, 3); i++) for (const z of [-1.3, 1.3]) b.box((i / near(b, 6, 2) - 0.5) * 9, 0, z, 0.32, 3, 0.32, '#dcdcd4|0');
          b.box(0, 0, 0, 7.4, 2.9, 1.9, '#2d4c5c|20|0.8');
          loft(b, [lensAt(3), lensAt(top)], '#27506a|16', { win: [1.15, n], top: '#8d8f8c|25', no: (i) => i === 6 || i === 13 });
          // a garden for all, half way up
          if (top > 24) { loft(b, [lensAt(19.4, 1.01), lensAt(21.6, 1.01)], '#e9e4d6|0', { top: 0, no: (i) => i % 2 === 1 || i === 6 }); loft(b, [lensAt(19.3, 1.05), lensAt(19.7, 1.05)], '#e9e4d6|23', {}); if (!b.far) for (let i = 0; i < 7; i++) tuft(b, -4 + i * 1.33, 19.7, 2.15 - abs(i - 3) * 0.12, 0.42, i); } // prettier-ignore
          if (!b.far) for (let y = 3; y < top; y += F * 2) loft(b, [lensAt(y - 0.06, 1.006), lensAt(y + 0.12, 1.006)], '#dfe3e2|0', { top: 0, no: (i) => i === 6 || i === 13 }); // prettier-ignore
          two((k) => b.box(k * 5.45, 0, 0, 0.55, min(Y, top + 2.2), 3.4, '#e9e4d6|23|0.9'));
          if (s < 8) {
            // the frame goes ahead of the glass
            for (let i = 0; i < near(b, 6, 3); i++) for (const z of [-1.6, 1.6]) b.bar([(i / near(b, 5, 2) - 0.5) * 9.4, top - 0.2, z], [(i / near(b, 5, 2) - 0.5) * 9.4, Y, z], 0.2, '#8f4a36|9'); // prettier-ignore
            for (let y = top + F; y <= Y + 0.05; y += near(b, F, F * 2.2))
              loft(b, [lensAt(y - 0.12, 0.94), lensAt(y, 0.94)], '#aba69a|4', { bot: 1 });
          } else {
            b.box(0, Y - 0.1, 0, 7.2, 1.0, 2.0, '#cfd3d2|24');
            if (!b.far) for (let i = 0; i < 5; i++) b.cyl(-2.8 + i * 1.4, Y + 0.9, 0, 0.35, 0.35, 0.3, 8, '#8c9496|9');
          }
        });
      },
    ],
    // the round hall
    [
      4,
      8,
      (b, s) =>
        b.at(4.6, 0.2, 2.2, 0, () => {
          const R = 4.7,
            h = (a) => 3.4 + 1.1 * cos(a - 0.4); // its wall is higher on one side
          if (s < 6) {
            const n = near(b, 16, 8);
            for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI; b.bar([sin(a) * R, 0, cos(a) * R], [sin(a) * R, h(a) * (s < 5 ? 0.6 : 1), cos(a) * R], 0.3, CONC); } // prettier-ignore
            if (s === 5) tube(b, Array.from({ length: 17 }, (_, i) => [sin((i / 16) * 2 * PI) * R, h((i / 16) * 2 * PI), cos((i / 16) * 2 * PI) * R]), 0.2, 5, CONC, { n: 24, fv: 10 }); // prettier-ignore
            return;
          }
          surf(b, (u, v) => { const a = u * 2 * PI, r = R * (1 + 0.06 * v * v); return [sin(a) * r, h(a) * v, cos(a) * r]; }, 32, 3, '#ece8da|23|0.8', { fu: 14, fv: 1 }); // prettier-ignore
          surf(b, (u, v) => { const a = -0.75 + u * 2.2, r = R * 1.045; return [sin(a) * r, 0.4 + v * 2.6, cos(a) * r]; }, 12, 1, '#2d4c5c|19', { pu: 13, pv: 1, fu: 6 }); // prettier-ignore
          if (s < 7) return b.lathe(0, 2.6, 0, [[R, 0], [0, -0.5]], 24, '#7c7468|25', { flat: false }); // prettier-ignore
          // the roof hangs like a cloth between its rim and the dome
          surf(b, (u, v) => { const a = u * 2 * PI, r = R * 1.06 * (1 - v * 0.72); return [sin(a) * r, h(a) * (1 - v) + (2.7 + 0.9 * v) * v - sin(v * PI) * 0.5, cos(a) * r]; }, 32, 6, '#c9ccc6|24|0.9', { fu: 14, fv: 2 }); // prettier-ignore
          if (s > 7) { ball(b, 0, 3.3, 0, 1.5, '#7f9d92|9', 16, { v0: 0.5 }); b.cyl(0, 4.7, 0, 0.2, 0.05, 0.9, 6, GOLD); } // prettier-ignore
        }),
    ],
    // the globe in its pool, and the flags
    [
      9,
      9,
      (b) => {
        b.at(-5.6, 0.2, 4.1, 0, () => {
          basin(b, 0, 0, 2.0, 0, '#e4dfd2|4', 1, 24);
          b.cyl(0, 0.2, 0, 0.5, 0.2, 0.9, 8, '#e4dfd2|4');
          b.at(0, 2.7, 0, 0.3, () => {
            for (let i = 0; i < near(b, 4, 2); i++) b.at(0, 0, 0, (i * PI) / near(b, 4, 2), () => torus(b, 1.55, 0.05, 0, GOLD, 24, 4, { fv: 3 }), H); // prettier-ignore
            for (const q of near(b, [-0.5, 0, 0.5], [0])) torus(b, 1.55 * cos(q), 0.05, 1.55 * sin(q), GOLD, 24, 4, { fv: 3 }); // prettier-ignore
            ball(b, 0, 0, 0, 1.15, '#35688a|9', 12);
          }, 0, 0.4); // prettier-ignore
          if (!b.far) ring(6, (x, z) => jet(b, x * 1.6, 0.25, z * 1.6, 0.8, 0.07));
        });
        const cl = ['#b8392f|6', '#e4e0d2|6', '#2f5f9a|6', '#e0b13a|6', '#3c7a4c|6', C1, '#d9762f|6', C2],
          n = near(b, 17, 9);
        for (let i = 0; i < n; i++) {
          const x = -9.6 + (i / (n - 1)) * 19.2,
            c = cl[(i * 3) % 8];
          b.bar([x, 0.2, 6.7], [x, 3.9, 6.7], 0.07, STEELW);
          for (const f of [0, 1]) { const q = [[x + 0.04, 3.0, 6.7], [x + 0.95, 2.9, 6.82], [x + 0.95, 3.7, 6.82], [x + 0.04, 3.85, 6.7]]; b.poly(f ? q.reverse() : q, c); } // prettier-ignore
        }
        // the wreath on the tower
        b.at(-3.2, 36.4, -3.1, 0, () => {
          b.at(0, 0, 0, 0, () => torus(b, 1.15, 0.13, 0, GOLD, 20, 5), H);
          ball(b, 0, 0, 0, 0.55, LIGHTB, 10);
        });
        for (let i = 0; i < near(b, 5, 2); i++) wood(b, 9.4, 0.2, -6 + i * near(b, 1.5, 4), 1.9, i);
        car(b, 2, 0.22, 6.2, H, C1);
      },
    ],
  ],
  lamps: () => [[-3.2, 2, 0.5, 2.2], [4.6, 2, 7, 1.8], [-5.6, 1, 5.6, 1.4], [-3.2, 37, -3.1, 2.4], [8, 2, -4]], // prettier-ignore
  flags: [[37.4, -7.9, -3.1, 1, 1.6]],
});

// ================================================================ The Great Ring. 40 x 40, 4 high: a ring of magnets in the ground, grass over it, and the hall of the great wheel in the middle
const RR = 18.2;
const arcOf = (b, r0, r1, y0, y1, m, a0, a1, n = 60, o = {}) =>
  surf(b, (u, v) => { const a = a0 + (a1 - a0) * u; return [sin(a) * (r0 + (r1 - r0) * v), y0 + (y1 - y0) * v, cos(a) * (r0 + (r1 - r0) * v)]; }, n, 1, m, { fu: max(6, round(n / 3)), fv: 1, ...o }); // prettier-ignore
add('ring', {
  full: 5.6,
  reach: [40, 40],
  tops: [0, 0, 0.6, 1.4, 1.6, 2, 3.4, 4.6, 5.2, 5.6],
  crane: [[-5.4, -5, 0.1, 2.6, 'gw_towercrane', 0.8, 2, 7], [5.6, 5.2, 0.1, 0.4, 'gw_towercrane', 0.7, 3, 8]], // prettier-ignore
  yard: SITE(14, 14),
  parts: [
    // the trench, the magnets in it, the grass over them. A piece in front stays open under glass
    [
      2,
      7,
      (b, s) => {
        const done = part(s, 5, 7) * 2 * PI - 0.0001, // how far round it is covered
          gap = 0.2,
          E = '#7a6242|8';
        if (s < 7) {
          arcOf(b, RR + 1.3, RR - 1.3, 0.05, 0.05, s < 3 ? '#4a3a28|8' : '#8f8b82|23|0.6', gap, 2 * PI + gap);
          // earth from the trench, thrown up on both sides
          for (const [r, w, h] of [
            [RR + 1.9, 0.8, s < 3 ? 0.55 : 0.95],
            [RR - 1.9, 0.8, s < 3 ? 0.4 : 0.75],
          ]) {
            // prettier-ignore
            arcOf(b, r + w, r, -0.6, h, E, 0, 2 * PI, 48);
            arcOf(b, r, r - w, h, -0.6, E, 0, 2 * PI, 48);
          }
          if (s > 2) two((k) => { const r = RR + k * 1.3; arcOf(b, r, r, 0, 1.2, CONC, 0, 2 * PI, 48, { both: 1 }); }); // prettier-ignore
        }
        if (s > 3) {
          // blue magnets, silver joints
          const to = s === 4 ? PI : 2 * PI,
            a0 = s === 7 ? -gap : 0,
            a1 = s === 7 ? gap : to,
            n = s === 7 ? 5 : near(b, round(to * 7), round(to * 2.4));
          for (let i = 0; i < n; i++) {
            const A = a0 + ((a1 - a0) * i) / n,
              B = a0 + ((a1 - a0) * (i + 0.86)) / n;
            torus(b, RR, 0.46, 0.72, i % 6 === 3 ? '#c8702c|9' : '#2f64a8|9', 3, 8, { a0: A, a1: B, fu: 2, fv: 4 });
          }
          torus(b, RR, 0.2, 0.72, '#c3cacc|9', 60, 5, { a0, a1, fu: 20 });
        }
        if (s > 4) {
          const A = gap,
            B = s === 7 ? 2 * PI - gap : max(gap + 0.5, done),
            sec = [[2.5, -1.6], [2.0, 0.15], [1.1, 0.95], [0, 1.25], [-1.1, 0.95], [-2.0, 0.15], [-2.5, -1.6]]; // prettier-ignore
          for (let i = 0; i < 6; i++) arcOf(b, RR + sec[i][0], RR + sec[i + 1][0], sec[i][1], sec[i + 1][1], i === 0 || i === 5 ? '#6d6a3c|8' : '#61803c|8', A, B, 64); // prettier-ignore
          for (const a of s === 7 ? [A, B] : [B, A]) b.at(sin(a) * RR, 0, cos(a) * RR, a + (a === A ? -H : H), () => b.poly(sec.map(([x, y]) => [a === A ? x : -x, y, 0]).sort((p, q) => q[0] - p[0]).reverse(), CONC)); // prettier-ignore
        }
        if (s === 7) {
          two((k) => arcOf(b, RR + k * 1.5, RR + k * 1.4, 0, 1.25, '#3a6c84|16', -gap, gap, 8, { pu: 10, pv: 1, both: 1 }));
          arcOf(b, RR + 1.7, RR - 1.7, 0.08, 0.08, '#a9a599|23|0.6', -gap, gap, 8);
        }
      },
    ],
    // the hall of the wheel
    [
      2,
      8,
      (b, s) => {
        plate(b, 14, 14, PAVE, 0.12);
        if (s < 3) return b.lathe(0, 0.1, 0, [[5.6, 0], [5.6, 0.5], [4.8, 0.5], [4.8, 0]], 24, CONC, { flat: false }); // prettier-ignore
        const hi = [0, 0, 0, 1.0, 1.5, 2.0, 2.4, 2.4, 2.4][s];
        surf(b, (u, v) => [sin(u * 2 * PI) * 5.5, 0.1 + v * hi, cos(u * 2 * PI) * 5.5], 32, 1, s < 6 ? CONC : '#2f5872|19', { pu: 34, pv: 1, fu: 14, both: s < 6 ? 1 : 0 }); // prettier-ignore
        // the great wheel: rings of iron, copper and light, seen through the open front
        const wheel = (y, z, k) =>
          b.at(0, y, z, 0, () => {
            const T = [[2.35, '#a8332b|9'], [1.95, '#d8a23c|9'], [1.5, '#3c6ea5|9'], [1.05, '#b9bec0|9'], [0.62, '#c8702c|9']]; // prettier-ignore
            T.slice(0, k).forEach(([r, m], j) => {
              b.at(0, 0, j * 0.14, 0, () => b.lathe(0, 0, 0, [[r, -0.5], [r, 0], [r - 0.4, 0.12]], near(b, 24, 12), m, { flat: false }), H); // prettier-ignore
              if (!b.far) for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI + j * 0.13; b.at(0, 0, 0, 0, () => b.box(0, r - 0.33, j * 0.14 + 0.14, 0.12, 0.24, 0.1, IRON), 0, a); } // prettier-ignore
            });
            if (k > 4) ball(b, 0, 0, 0.75, 0.3, LIGHT, 8);
          });
        if (s > 4) wheel(2.6, 5.75, s - 3);
        if (s > 4) { b.box(0, 0.1, 5.3, 5.6, 0.5, 1.5, CONC); two((k) => limb(b, [k * 2.8, 0.1, 5.4], [k * 2.1, 4.4, 5.4], [0.7, 0.9], [0.4, 0.6], '#d7d9d6|30')); } // prettier-ignore
        if (s > 6) {
          // a low roof of grass, and a dome over the shaft
          b.lathe(
            0,
            hi,
            0,
            [
              [6.2, 0],
              [6.25, 0.3],
              [5.6, 0.42],
            ],
            32,
            WHITE,
            { flat: false },
          );
          b.lathe(0, hi + 0.42, 0, [[5.6, 0], [4, 0.42], [2.4, 0.6]], 28, '#61803c|8', { flat: false, soft: 1 }); // prettier-ignore
        }
        if (s > 7) { surf(b, (u, v) => { const a = u * 2 * PI, q = v * H; return [sin(a) * cos(q) * 2.5, hi + 0.95 + sin(q) * 1.9, cos(a) * cos(q) * 2.5]; }, 20, 5, '#336680|16', { pu: 20, pv: 5, fu: 10, fv: 2 }); torus(b, 2.5, 0.12, hi + 1, WHITE, 24, 5); } // prettier-ignore
      },
    ],
    // huts over the shafts, ways of light to the ring
    [
      8,
      9,
      (b, s) => {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * 2 * PI + PI / 8;
          b.at(sin(a) * RR, 0.95, cos(a) * RR, a, () => {
            b.box(0, -0.4, 0, 2.0, 0.9, 1.7, WHITE);
            loft(b, [oct(1.8, 1.5, 0.1, 0.5), oct(0.7, 0.5, 0.05, 1.7)], '#336680|16', { win: [2, 2], top: WHITE });
            if (s > 8) b.bar([0, 1.7, 0], [0, 3.0, 0], 0.08, STEELW);
          });
        }
        if (s < 9) return;
        for (let i = 0; i < 4; i++)
          b.at(0, 0, 0, (i / 4) * 2 * PI + PI / 4, () => {
            b.box(0, 0.02, 11.4, 1.3, 0.12, 9.4, PAVE, { f: 'lrt' });
            if (!b.far) for (let j = 0; j < 5; j++) two((k) => b.box(k * 0.75, 0.05, 7.6 + j * 1.9, 0.1, 0.3, 0.1, LIGHTW));
          });
        for (let i = 0; i < near(b, 14, 6); i++) { const a = i * 2.4, r = 9 + ((i * 5) % 6); wood(b, sin(a) * r, 0, cos(a) * r, 1.8 + (i % 3) * 0.3, i); } // prettier-ignore
      },
    ],
  ],
  lamps: () => [[0, 2.6, 7.4, 2.4], [0, 3.6, 0, 2], ...[0, 1, 2, 3].map((i) => [sin(i * H + PI / 4) * RR, 1.8, cos(i * H + PI / 4) * RR, 1.2])], // prettier-ignore
  flags: [[5.0, -5.6, 3.2, 3, 1.3]],
});

// ================================================================ The Strait Bridge. 60 x 5 x 26 on a foot of 14 x 6: one great needle carries the whole road on its cables
const deckY = (x) => 6.4 - 5.4 * (abs(x) / 30) ** 2.2;
add('span', {
  full: 26.4,
  reach: [60, 6],
  tops: [0, 0, 1, 9, 17, 26, 26, 26, 26, 26],
  crane: [[-4.6, 0.6, 0.6, 1.2, 'gw_towercrane', 1.5, 3, 5], [5, -0.4, 0.6, -1.4, 'gw_derrick', 1.1, 2, 7]], // prettier-ignore
  yard: SITE(14, 6),
  parts: [
    // the needle: two legs that part, take the road between them and meet high above it
    [
      2,
      5,
      (b, s) => {
        b.box(0, -3, 0, 13.6, 3.3, 5.8, '#8f8a7e|4');
        loft(b, [oct(12.6, 5.6, 1.6, 0.3), oct(11.6, 5.2, 1.6, 1.1)], CONC, {});
        if (s < 3) return void two((k) => b.box(k * 1.2, 1, 0, 0.9, 0.9, 3.8, '#8f4a36|9'));
        const top = [0, 0, 0, 9, 17, 26.4][s];
        const z = (y) => (y < 7 ? 1.7 + (y / 7) * 1.35 : max(0, 3.05 * (1 - (y - 7) / 10.5) ** 0.85 || 0)),
          ys = [1, 4, 7, 9, 11, 13, 15, 16.6].filter((y) => y < top);
        two((k) => {
          const L = ys.map((y) => { const w = 2.3 - y * 0.055, d = 1.0; return oct(w, d, 0.24, y, 0, k * z(y)); }); // prettier-ignore
          if (L.length > 1) loft(b, L, '#ddd9cd|23|0.6', { bent: 1 });
        });
        if (top > 16.5) loft(b, [oct(1.45, 1.9, 0.3, 16.2), oct(1.3, 1.5, 0.28, top > 20 ? 23 : 17), ...(top > 20 ? [oct(0.5, 0.6, 0.1, 26.4)] : [])], '#e6e2d6|23|0.6'); // prettier-ignore
        if (top > 9) b.box(0, 5.2, 0, 1.6, 0.8, 5.4, CONC);
        if (s < 5) two((k) => b.box(0, ys.at(-1) - 0.4, k * z(ys.at(-1)), 2.6, 1.1, 1.6, '#b98a3a|9')); // the mould climbs with it
      },
    ],
    // the road grows from the needle to both sides, each piece hung up before the next
    [
      5,
      8,
      (b, s) => {
        const X = [0, 0, 0, 0, 0, 8, 16, 24, 30][s],
          n = near(b, round(X / 1.5), max(2, round(X / 5)));
        two((k) => {
          const at = (u) => k * u * X,
            line = (z, dy) => (u, v) => { const x = -X + 2 * X * u; return [x, deckY(x) + dy, z]; }; // prettier-ignore
          if (k < 0) {
            const F = (z0, y0, z1, y1, m, o) => surf(b, (u, v) => { const x = -X + 2 * X * u; return [x, deckY(x) + y0 + (y1 - y0) * v, z0 + (z1 - z0) * v]; }, 2 * n, 1, m, { fu: 2 * n, fv: 1, ...o }); // prettier-ignore
            F(1.9, 0, -1.9, 0, '#4b4d4e|25');
            F(1.9, 0.14, 1.2, 0.14, '#a5a298|23');
            F(-1.2, 0.14, -1.9, 0.14, '#a5a298|23');
            F(2.3, -0.2, 2.3, 0.26, '#d9d5c8|0');
            F(-2.3, 0.26, -2.3, -0.2, '#d9d5c8|0');
            F(2.3, 0.26, 1.9, 0.26, '#d9d5c8|0');
            F(-1.9, 0.26, -2.3, 0.26, '#d9d5c8|0');
            F(0.8, -1.0, 2.3, -0.2, '#a9aca9|23');
            F(-2.3, -0.2, -0.8, -1.0, '#a9aca9|23');
            F(-0.8, -1.0, 0.8, -1.0, '#8d908d|23');
            if (!b.far) F(0.05, 0.02, -0.05, 0.02, '#e9e2c8|0');
          }
          // cables like the strings of a harp
          const c = near(b, 11, 5);
          for (let i = 0; i < c; i++) {
            const u = 4 + ((i + 1) / c) * 24.5;
            if (u > X) continue;
            two((q) => b.bar([k * 0.3, 17.4 + ((i + 1) / c) * 6.6, q * 0.45], [k * u, deckY(u) + 0.3, q * 2.1], near(b, 0.075, 0.13), '#eef0ec|9'));
          }
          if (s < 8) { b.box(at(1), deckY(X) + 0.25, 0, 1.6, 0.4, 4.9, '#b98a3a|9'); b.bar([at(1), deckY(X) + 0.6, 0], [at(1.0) + k * 1.4, deckY(X) + 2, 0], 0.25, '#b98a3a|9'); } // prettier-ignore
        });
      },
    ],
    // where the road comes down
    [
      8,
      9,
      (b, s) => {
        two((k) => {
          b.box(k * 22.5, -4, 0, 1.0, deckY(22.5) + 3.1, 2.6, CONC, { in: 0.05 });
          b.box(k * 29.8, -3, 0, 1.6, 3.9, 5.2, '#8f8a7e|4');
          if (s > 8) for (const z of [-2.15, 2.15]) for (let i = 0; i < near(b, 6, 2); i++) { const x = k * (5 + i * near(b, 4.4, 14)); b.bar([x, deckY(x) + 0.2, z], [x, deckY(x) + 1.8, z], 0.07, STEELW); b.box(x, deckY(x) + 1.8, z * 0.9, 0.2, 0.07, 0.5, LIGHTW); } // prettier-ignore
        });
        if (s < 9) return;
        // gates where the road comes to land
        two((k) => {
          for (const z of [-2.5, 2.5]) limb(b, [k * 29.3, 0, z], [k * 28.6, 5.6, z * 0.86], [1.1, 0.7], [0.6, 0.5], '#e6e2d6|23|0.6');
          b.box(k * 28.6, 5.2, 0, 0.8, 0.7, 4.9, '#e6e2d6|23|0.6');
          b.at(k * 29.05, 5.25, 0, k * H, () => b.plate(0, 0, 3.4, 0.55, k > 0 ? C1 : C2));
        });
        for (let i = 0; i < 11; i++) { const x = -26 + i * 5.1 + (i % 3); b.at(x, deckY(x), 0, 0, () => car(b, 0, 0.02, i % 2 ? 0.6 : -0.6, i % 2 ? H : -H, ['#c23b2e|9', '#e5e5e0|9', '#2d4f7c|9', '#d9a531|9'][i % 4])); } // prettier-ignore
        for (const y of [18.6, 25.4]) b.box(0, y, 0, 1.75, 0.16, 1.75, RED);
      },
    ],
  ],
  lamps: () => [[0, 26, 0, 3], [0, 8, 2.6, 1.6], [0, 8, -2.6, 1.6], [-18, 5.6, 0, 1.4], [18, 5.6, 0, 1.4], [0, 2, 3.2, 1.6]], // prettier-ignore
  flags: [[2.4, -5.2, 2.2, 2.2, 1.4], [2.4, 5.2, 2.2, 2.2, 1.4]], // prettier-ignore
});

// ================================================================ The World Net, one of its five hubs. 6 x 6 x 10: a dark core that turns as it rises, white fins, a listening ball on top
add('mindnet', {
  full: 10.6,
  tops: [0, 0, 0.8, 2, 3.6, 5, 6.6, 7.2, 8.4, 10.4],
  crane: [[-2.3, -2.2, 0.1, 0.8, 'gw_towercrane', 0.62, 2, 8]],
  yard: [['gw_girders', 2.4, 2.5, H]],
  parts: [
    [
      2,
      7,
      (b, s) => {
        plate(b, 6, 6, PAVE, 0.12);
        b.lathe(0, 0.1, 0, [[2.5, 0], [2.4, 0.4], [2.0, 0.42]], 6, CONC, {}); // prettier-ignore
        if (s < 3) return void ring(6, (x, z) => b.bar([x * 1.5, 0.4, z * 1.5], [x * 1.5, 1.2, z * 1.5], 0.12, '#8f4a36|9'));
        const h = [0, 0, 0, 1.6, 3.2, 4.8, 6.4, 6.4][s],
          R = (y) => gon(6, 1.55 - y * 0.08, 0.5 + y, y * 0.16),
          n = near(b, max(2, round(h * 1.4)), max(1, round(h / 2)));
        loft(
          b,
          Array.from({ length: n + 1 }, (_, i) => R((i / n) * h)),
          DEEP,
          { win: [2, round(h * 1.6)], bent: 1, top: '#3a4046|25' },
        );
        for (let y = 1.2; y < h; y += near(b, 1.05, 2.1)) loft(b, [R(y - 0.04), R(y + 0.05)].map((l) => l.map(([x, q, z]) => [x * 1.025, q, z * 1.025])), y < 4 ? LIGHT : LIGHTB, { bent: 1, top: 0 }); // prettier-ignore
        if (s < 7) ring(6, (x, z, a, i) => { const [p] = [R(h)[i]]; b.bar(p, [p[0] * 0.98, p[1] + 0.9, p[2] * 0.98], 0.08, '#8f4a36|9'); }); // prettier-ignore
        // six fins hold it
        const f = part(s, 5, 7);
        if (s > 4) ring(6, (x, z, a) => { const r = (y) => 2.45 - 0.75 * sin(min(1, y / 7) * H); tube(b, Array.from({ length: 6 }, (_, i) => { const y = (i / 5) * 7 * f; return [x * r(y), 0.4 + y, z * r(y)]; }), (t) => 0.15 - t * 0.05, 5, WHITE, { n: 8, fv: 3, fu: 3 }); }, PI / 6); // prettier-ignore
      },
    ],
    [
      8,
      9,
      (b, s) => {
        b.lathe(
          0,
          6.9,
          0,
          [
            [1.2, 0],
            [1.75, 0.3],
            [1.65, 0.5],
            [0.4, 0.6],
            [0.24, 1.2],
          ],
          18,
          WHITE,
          { flat: false },
        );
        torus(b, 1.72, 0.06, 7.24, LIGHT, 24, 4);
        ball(b, 0, 8.7, 0, 0.82, '#e9ebe6|28', 14);
        if (s < 9) return;
        b.bar([0, 9.4, 0], [0, 10.5, 0], 0.09, STEELW);
        b.box(0, 10.45, 0, 0.16, 0.16, 0.16, RED);
        for (let i = 0; i < 3; i++) b.at(0, 7.5, 0, i * 2.09 + 0.5, () => b.at(0, 0, 1.35, 0, () => b.lathe(0, 0, 0, [[0.08, -0.1], [0.42, 0.16], [0.4, 0.16], [0, 0.0]], 12, '#dfe2df|9', { flat: false }), 0.9)); // prettier-ignore
        // cables run out to the other hubs under the street
        for (let i = 0; i < 4; i++) b.at(0, 0, 0, i * H + PI / 4, () => { b.box(0, 0.12, 2.7, 0.5, 0.05, 1.7, LIGHT, { f: 'tlr' }); b.box(0, 0.1, 3.5, 0.9, 0.7, 0.6, WHITE, { in: 0.1 }); }); // prettier-ignore
        for (const [x, z] of [[2.5, 0.4], [-2.5, -0.2], [0.3, 2.6]]) tuft(b, x, 0.12, z, 0.36, 1); // prettier-ignore
      },
    ],
  ],
  lamps: () => [[0, 2, 2.4, 1.6], [0, 7.4, 1.8, 1.8], [2.2, 1.4, -1.6]], // prettier-ignore
  flags: [[1.0, -2.6, 2.6, 2.4, 0.9]],
});

// ================================================================ The Seed Vault. 18 x 14 x 10: a blade of concrete that comes out of a hill, light in its face, seed gardens under glass before it
add('ark', {
  full: 11.6,
  tops: [0, 0, 0.8, 2.4, 4.6, 6.5, 8.6, 10, 11.4, 11.6],
  crane: [[-5.6, 3.6, 0.2, 1.4, 'gw_towercrane', 0.95, 2, 7], [5.4, 4.6, 0.2, -2.4, 'gw_derrick', 0.9, 2, 6]], // prettier-ignore
  yard: SITE(18, 14),
  parts: [
    // the hill, first cut open, then closed again over the halls
    [
      2,
      7,
      (b, s) => {
        plate(b, 18.2, 14.2, '#8d8a7c|8', 0.08);
        const h = [0, 0, 1.6, 2.6, 4.2, 5.6, 7.2, 8.6][s];
        two((k) => crag(b, k * 5.7, -3.3, 6.8, 7.2, h * (k > 0 ? 0.8 : 1), 3 + k, ROCK, { n: 11 }));
        crag(b, 0, -4.9, 9, 4.6, h * (s < 6 ? 0.8 : 1.1), 8, '#7d776b|10', { n: 11 });
        if (s > 5) {
          // earth and grass lie on it again
          crag(b, -5.5, -3.5, 6.4, 6.0, h * 0.62, 21, '#64793f|8', { n: 11, flat: 1 });
          crag(b, 5.6, -3.6, 6.4, 6.0, h * 0.5, 25, '#6d8145|8', { n: 11, flat: 1 });
        }
      },
    ],
    // the blade
    [
      3,
      8,
      (b, s) => {
        const t = part(s, 3, 7),
          top = 1.2 + 10.1 * t;
        if (s < 5) {
          two((k) => b.box(k * 1.75, 0, -0.4, 0.6, top, 6.4, CONC));
          b.box(0, 0, -3, 3, top * 0.8, 0.5, CONC);
          if (s > 3)
            for (let i = 0; i < near(b, 5, 3); i++)
              b.bar([-1.7 + i * near(b, 0.85, 1.7), top, 2.4], [-1.7 + i * near(b, 0.85, 1.7), top + 1.3, 2.4], 0.1, '#8f4a36|9');
          return;
        }
        // tall and narrow in front, low and wide where it goes into the hill
        const w0 = 2.15,
          w1 = 1.45;
        loft(b, [
          [[-w0, 0, 3.6], [w0, 0, 3.6], [w0 + 0.6, 0, -4.4], [-w0 - 0.6, 0, -4.4]],
          [[-w1, top, 2.8], [w1, top, 2.8], [w0 + 0.1, top * 0.52, -4.4], [-w0 - 0.1, top * 0.52, -4.4]],
        ], '#c4c1b7|23|0.55', { no: (i) => i === 0, bent: 1 }); // prettier-ignore
        if (s < 7) { for (let y = 0.4; y < top - 0.6; y += near(b, 1.2, 2.6)) b.bar([-w0 * 0.92, y, 3.55 - y * 0.075], [w0 * 0.92, y, 3.55 - y * 0.075], 0.14, '#8f4a36|9'); return; } // prettier-ignore
        // splinters of mirror and light over the door
        const F = (x, y) => { const v = y / top, w = w0 + (w1 - w0) * v; return [x * w * 0.94, y, 3.62 - 0.8 * v]; }; // prettier-ignore
        const nx = near(b, 4, 2), ny = near(b, 9, 4); // prettier-ignore
        for (let j = 0; j < ny; j++)
          for (let i = 0; i < nx; i++) {
            const J = (i, j) => [((i + (i > 0 && i < nx ? sin(i * 5.1 + j * 2.7) * 0.3 : 0)) / nx) * 2 - 1, 2.9 + ((j + (j > 0 && j < ny ? sin(i * 3.3 + j * 1.9) * 0.3 : 0)) / ny) * (top - 3.1)], // prettier-ignore
              q = [J(i, j), J(i + 1, j), J(i + 1, j + 1), J(i, j + 1)].map(([x, y]) => F(x, y)),
              m = (k) =>
                s < 8 ? ['#8fa9b0|9', '#6d8790|9'][k % 2] : ['#7fe3d6|21', '#2b6f7a|16', '#bfe9e2|9', '#4fb5b0|21', '#e4f3ee|9', '#2f8a94|9'][k % 6];
            b.poly([q[0], q[1], q[2]], m(i * 5 + j * 3));
            b.poly([q[0], q[2], q[3]], m(i * 5 + j * 3 + 2));
          }
        b.at(0, 0, 3.62, 0, () => {
          b.plate(0, 0, 4.3, 2.95, '#aaa79d|23|0.55', 0.01);
          b.plate(0, 0, 2.5, 2.5, '#2b3034|30', 0.03);
          if (s > 7) { b.plate(0, 0, 1.1, 1.9, LIGHTW, 0.06); b.box(0, 2.6, 0.25, 3.6, 0.22, 0.9, CONC); } // prettier-ignore
        });
      },
    ],
    // glass houses for the seedlings, beds, a road for the carts
    [
      7,
      9,
      (b, s) => {
        const D = (x, z, r, on) => {
          b.lathe(
            x,
            0.05,
            z,
            [
              [r + 0.25, 0],
              [r + 0.2, 0.4],
              [r - 0.05, 0.45],
            ],
            16,
            CONC,
            { flat: false },
          );
          if (!on)
            return void ring(near(b, 8, 5), (a, c) =>
              b.bar([x + a * r, 0.4, z + c * r], [x + a * r * 0.72, r * 0.75, z + c * r * 0.72], 0.1, STEELW),
            );
          b.lathe(
            x,
            0.4,
            z,
            [
              [r - 0.05, 0],
              [0, 0.03],
            ],
            12,
            '#4a3a28|8',
            { flat: false },
          );
          surf(b, (u, v) => { const a = u * 2 * PI, q = v * H * 0.985; return [x + sin(a) * cos(q) * r, 0.42 + sin(q) * r * 0.9, z + cos(a) * cos(q) * r]; }, 14, 5, '#33705f|16', { pu: 14, pv: 5, fu: 7, fv: 3 }); // prettier-ignore
          torus(b, r, 0.07, 0.5, WHITE, 18, 4);
          b.at(x, 0.42 + r * 0.9, z, 0, () => b.cyl(0, 0, 0, 0.25, 0.18, 0.2, 6, WHITE));
        };
        D(-6.0, 3.4, 2.1, s > 7);
        D(6.2, 3.8, 1.7, s > 7);
        D(3.6, 5.4, 1.1, s > 8);
        if (s > 7) {
          b.box(0, 0.05, 5.4, 2.6, 0.1, 3.2, PAVE, { f: 'lrt' });
          for (let j = 0; j < 4; j++) for (let i = 0; i < near(b, 5, 1); i++) b.box(-6.4 + (b.far ? 2 : i) * 1.0, 0.1, 5.85 + j * 0.27, b.far ? 4.4 : 0.85, 0.2, 0.16, LEAVES[(i + j) % 4]); // prettier-ignore
        }
        if (s < 9) return;
        for (const [x, z, h, i] of [[-7.6, -5.6, 2.2, 0], [-4.2, -5.9, 1.9, 1], [7.9, -5.6, 2.3, 2], [8.2, 0.6, 2.3, 3], [-8.2, 0.4, 2.4, 1], [-6.4, -6.5, 2.6, 2], [3.2, -6.4, 2.4, 1]]) wood(b, x, 0, z, h, i); // prettier-ignore
        for (const [x, z] of [
          [-1.7, 6.6],
          [1.7, 6.6],
          [-1.7, 4.6],
          [1.7, 4.6],
        ])
          b.box(x, 0.1, z, 0.16, 0.9, 0.16, LIGHT);
        b.at(0.5, 0.12, 6.1, 0.1, () => { b.box(0, 0.1, 0, 0.8, 0.5, 1.4, WHITE, { in: 0.08 }); b.box(0, 0.6, -0.1, 0.6, 0.35, 0.8, '#6b8f3d|7', { in: 0.1 }); }); // prettier-ignore
        torus(b, 0.6, 0.07, 0, GOLD, 12, 4, { fu: 6 });
        b.at(0, 11.1, 2.3, 0, () => b.bar([0, 0, 0], [0, 0.55, 0], 0.1, STEELW));
      },
    ],
  ],
  lamps: () => [[0, 2, 4.6, 2.4], [0, 8, 4, 2.4], [-6, 1.6, 3.4, 1.8], [6.2, 1.4, 3.8, 1.6]], // prettier-ignore
  flags: [[2.6, -2.9, 4.4, 2.4, 1.3], [2.6, 2.9, 4.4, 2.4, 1.3]], // prettier-ignore
});

// ================================================================ The Hanging City. 26 x 26 x 52: two arches that cross, and from their crown hang four round gardens with houses, water falling from one to the next
const legR = (y) => 15.4 * cos((min(1, y / 48.6) ** 1.0 * PI) / 2) ** 0.72,
  FLOOR = [[34.5, 5.2], [26, 7.4], [17, 9.4], [8, 7.0]]; // prettier-ignore
const garden = (b, y, r, st, seed) => {
  // a plate like a shell, its light underneath, earth on top
  const n = 22;
  if (st < 1) {
    torus(b, r, 0.24, y, WHITE, n, 5);
    for (let i = 0; i < near(b, 10, 6); i++) { const a = (i / near(b, 10, 6)) * 2 * PI; b.bar([0, y - 0.9, 0], [sin(a) * r, y, cos(a) * r], 0.17, STEELW); } // prettier-ignore
    return;
  }
  b.lathe(0, y - 1.5, 0, [[0.9, 0], [r * 0.55, 0.45], [r * 0.93, 1.1], [r + 0.15, 1.55], [r + 0.1, 1.95], [r - 0.2, 1.95]], n, WHITE, { flat: false, soft: 1 }); // prettier-ignore
  torus(b, r * 0.9, 0.09, y - 0.55, LIGHT, n, 4);
  b.lathe(
    0,
    y + 0.3,
    0,
    [
      [r - 0.15, 0],
      [r * 0.5, 0.12],
      [0, 0.16],
    ],
    n,
    '#63803c|8',
    { flat: false },
  );
  if (st < 2) return;
  const m = near(b, round(r * 1.1), round(r * 0.7)),
    HW = ['#f2f1ea|17|1.5', '#e6d9c2|17|1.5', '#dfe6e6|17|1.5'];
  for (let i = 0; i < m; i++) {
    const a = seed + (i / m) * 2 * PI,
      R = r * (i % 2 ? 0.72 : 0.5),
      h = 1.3 + ((i * 7 + seed * 3) % 4) * 0.55;
    b.at(sin(a) * R, y + 0.32, cos(a) * R, a, () => {
      b.box(0, 0, 0, 1.7, h, 1.35, HW[(i + round(seed)) % 3]);
      b.box(0, h, 0, 1.85, 0.12, 1.5, i % 3 ? '#5f8a3e|7' : '#c9744a|5');
      if (!b.far && i % 2) { b.box(0.35, h + 0.1, -0.1, 0.8, 0.8, 0.8, HW[i % 3]); b.box(0.35, h + 0.9, -0.1, 0.95, 0.1, 0.95, '#6f9a48|7'); } // prettier-ignore
    });
  }
  // trees at the rim, green that hangs down over it
  const t = near(b, round(r * 1.7), round(r * 0.9));
  for (let i = 0; i < t; i++) {
    const a = seed + 0.3 + (i / t) * 2 * PI;
    if (i % 3) tuft(b, sin(a) * r * 0.9, y + 0.3, cos(a) * r * 0.9, 0.42 + (i % 4) * 0.08, i);
    else wood(b, sin(a) * r * 0.86, y + 0.3, cos(a) * r * 0.86, 1.8, i);
    if (i % 2 || (!b.far && i % 5 === 4)) continue;
    const l = 1 + ((i * 5) % 7) * 0.32,
      w = 0.8 + ((i * 3) % 4) * 0.2;
    b.at(sin(a) * (r + 0.2), y + 0.42, cos(a) * (r + 0.2), a, () => loft(b, [[[-w * 0.2, -l, -0.02], [w * 0.2, -l, -0.02], [0, -l, -0.2]], [[-w / 2, -l * 0.35, 0.06], [w / 2, -l * 0.35, 0.06], [0, -l * 0.35, -0.2]], [[-w / 2, 0, 0], [w / 2, 0, 0], [0, 0, -0.3]]], LEAVES[(i >> 1) % 4])); // prettier-ignore
  }
};
add('skygarden', {
  full: 52,
  tops: [0, 0, 1, 14, 30, 48, 49, 49, 50, 52],
  crane: [[-3, -3.4, 0.2, 0.8, 'gw_towercrane', 1.6, 3, 4], [0, 0, 47.6, 0.6, 'gw_towercrane', 0.6, 5, 7]], // prettier-ignore
  yard: SITE(26, 26),
  parts: [
    [
      2,
      5,
      (b, s) => {
        plate(b, 26, 26, PALEP, 0.16);
        const top = [0, 0, 1.4, 15, 31, 48.6][s],
          n = near(b, max(2, round(top / 3.4)), max(2, round(top / 7)));
        for (let i = 0; i < 4; i++) {
          const a = PI / 4 + i * H;
          b.at(0, 0, 0, a, () => {
            const P = Array.from({ length: n + 1 }, (_, j) => { const y = 0.1 + (top - 0.1) * (j / n) ** (s === 5 ? 0.7 : 1); return [0, y, legR(y)]; }); // prettier-ignore
            loft(b, [oct(4.6, 3.6, 0.9, 0, 0, 15.4), oct(3.4, 2.6, 0.7, 1.3, 0, 15.2)], CONC, {});
            if (s < 3) return;
            tube(b, P, (t) => 1.25 - 0.62 * ((t * top) / 48.6), 9, WHITE, { n: n * 2, fv: n, pu: 4, pv: top / 2 });
            // ivy climbs up its back, a line of light on its inside
            if (s > 3) tube(b, P.map(([x, y, z]) => [x, y, z - (1.2 - 0.6 * (y / 48.6))]), 0.12, 4, LIGHT, { n, fv: n }); // prettier-ignore
            if (!b.far && s > 3) for (let j = 0; j < n * 1.3; j++) { const y = 2 + j * 2.1; if (y < top - 3 && y < 40) tuft(b, (j % 2 ? 0.55 : -0.5) * (1 - y / 60), y, legR(y) + 0.75 - y * 0.008, 0.8 - y * 0.007, j); } // prettier-ignore
          });
        }
        if (s === 5) {
          ball(b, 0, 48.2, 0, 1.7, WHITE, 16, { high: 0.8 });
          torus(b, 2.3, 0.22, 48.2, LIGHT, 24, 5);
        }
      },
    ],
    // the stalk with its lifts, and the two upper gardens
    [
      6,
      8,
      (b, s) => {
        const lo = s < 7 ? 24 : 0.2;
        b.cyl(0, lo, 0, 0.75, 0.75, 47 - lo, 10, '#2f6a74|19|1.2', { cap: 0, flat: false });
        garden(b, ...FLOOR[0], s - 5, 1.1);
        garden(b, ...FLOOR[1], s - 6, 2.3);
      },
    ],
    [
      7,
      9,
      (b, s) => {
        garden(b, ...FLOOR[2], s - 7, 3.2);
        garden(b, ...FLOOR[3], s - 7, 4.7);
        // the ropes they hang on
        FLOOR.forEach(([y, r], j) => {
          const n = near(b, 12, 8);
          for (let i = 0; i < n; i++) {
            const a = (i / n) * 2 * PI + (j % 2 ? 0 : PI / n),
              [u, R] = j ? FLOOR[j - 1] : [47.6, 1.2];
            b.bar([sin(a) * r * 0.97, y + 0.3, cos(a) * r * 0.97], [sin(a) * R * 0.95, u - 0.2, cos(a) * R * 0.95], near(b, 0.07, 0.12), STEELW);
          }
        });
      },
    ],
    // water that falls from garden to garden into the pool, the park below
    [
      9,
      9,
      (b) => {
        const fall = (a, y0, r0, y1) => {
          b.at(sin(a) * r0, 0, cos(a) * r0, a, () => {
            surf(b, (u, v) => { const q = 1 - v; return [(u - 0.5) * (0.8 + q * 0.5), y1 + (y0 - y1) * v, 0.15 + 0.7 * q ** 0.5 + sin(u * 9 + v * 14) * 0.04]; }, 4, 7, '#a9d4dc|31', { both: 1, fu: 2, fv: 3 }); // prettier-ignore
            if (!b.far)
              for (let i = 0; i < 4; i++) tuft(b, (i - 1.5) * 0.35, y1 - 0.1, 0.9 + (i % 2) * 0.3, 0.28, 0) ?? (b.ch.at(-1).c = [0.8, 0.88, 0.88]);
          });
        };
        fall(0.5, 34.8, 5.3, 26.5);
        fall(2.6, 26.4, 7.5, 17.6);
        fall(-1.2, 17.4, 9.5, 0.5);
        b.lathe(
          0,
          0.12,
          0,
          [
            [11.4, 0],
            [11.3, 0.34],
            [10.8, 0.34],
            [10.8, 0.1],
          ],
          36,
          '#d9d6cc|0',
          { flat: false },
        );
        pond(
          b,
          gon(near(b, 18, 14), 10.8, 0).map(([x, , z]) => [x, z]),
          0.3,
          0.8,
          40,
        );
        b.lathe(
          0,
          0.1,
          0,
          [
            [3.2, 0],
            [3.2, 0.4],
            [0, 0.5],
          ],
          20,
          PALEP,
          { flat: false },
        );
        for (let i = 0; i < 2; i++) b.at(0, 0, 0, i * PI, () => b.box(0, 0.3, 7.6, 1.8, 0.2, 9.4, PALEP));
        for (let i = 0; i < 4; i++) for (let j = 0; j < near(b, 3, 2); j++) b.at(0, 0, 0, i * H, () => wood(b, -5 + j * near(b, 5, 10), 0.15, 12.1, 2.6, i + j)); // prettier-ignore
        b.bar([0, 49, 0], [0, 52, 0], 0.16, STEELW);
        for (const [x, y, z] of [[5.5, 30.6, 4], [-7, 22, 3], [2, 39.6, -6]]) b.at(x, y, z, x, () => { b.box(0, 0, 0, 0.5, 0.35, 1.1, WHITE, { in: 0.08 }); b.box(0, -0.06, 0, 0.3, 0.06, 0.8, LIGHT, { f: 'fblru' }); }); // prettier-ignore
      },
    ],
  ],
  lamps: () => [[0, 48.4, 2.4, 3], ...FLOOR.map(([y, r], i) => [sin(i * 2) * r * 0.5, y + 2.4, cos(i * 2) * r * 0.5, 2]), [6, 2, 10], [-6, 2, 10]], // prettier-ignore
  flags: [[51.8, 0, 0, 0.2, 2]],
});

// ================================================================ The Oracle. 16 x 16 x 24: seven black blades open like a flower round an eye that hangs in the air
const blade = (b, t, on) => {
  const P = (v) => { const y = 24 * v; return [y, 6.1 + 1.9 * sin(min(1, v * 1.25) * PI * 0.8) - 5.6 * max(0, v - 0.32) ** 1.6 * 1.3]; }, // prettier-ignore
    W = (v) => 1.1 * (1 - v) ** 0.6 * (0.8 + 0.7 * sin(v * PI)) + 0.06,
    n = near(b, 12, 5),
    R = Array.from({ length: n + 1 }, (_, i) => {
      const v = (i / n) * t,
        [y, r] = P(v),
        w = W(v),
        d = 0.5 * (1 - v * 0.7);
      return [[-w, y, r], [0, y, r + d], [w, y, r], [0.12, y, r - d * 0.7], [-0.12, y, r - d * 0.7]]; // prettier-ignore
    });
  loft(b, R, '#15181d|30', { no: (i) => i === 3, bent: 1 });
  loft(b, R, on ? LIGHT : '#3c464a|9', { no: (i) => i !== 3, top: 0, bent: 1 });
};
add('oracle', {
  full: 24,
  tops: [0, 0, 1, 4, 9, 15, 20, 24, 24, 24],
  crane: [[-3, 0, 0.6, 0.9, 'gw_towercrane', 1.25, 3, 6], [2.6, 1, 0.6, -2, 'gw_derrick', 0.9, 2, 5]], // prettier-ignore
  yard: SITE(16, 16),
  parts: [
    [
      2,
      7,
      (b, s) => {
        for (let i = 0; i < 4; i++) b.lathe(0, i * 0.2 - (i ? 0 : 0.8), 0, [[8.1 - i * 0.42, 0], [8.1 - i * 0.42, i ? 0.2 : 1], [7.6 - i * 0.42, i ? 0.2 : 1]], 42, i % 2 ? '#a3a6a6|23' : '#d5d6d2|23', { flat: false }); // prettier-ignore
        b.lathe(
          0,
          0.78,
          0,
          [
            [6.8, 0],
            [0, 0.02],
          ],
          32,
          '#8c9092|23',
          { flat: false },
        );
        const t = [0, 0, 0.03, 0.17, 0.38, 0.62, 0.84, 1][s];
        for (let i = 0; i < 7; i++) b.at(0, 0.5, 0, (i / 7) * 2 * PI + PI / 7, () => { blade(b, t * (0.98 + (i % 2) * 0.02), s > 6); if (s < 7 && s > 2) { const v = t * 24; b.box(0, v - 0.6, 6.4 + sin(v / 9) * 1.2 - max(0, v - 10) * 0.28, 1.9, 0.8, 1.3, '#d8dbd9|9'); } }); // prettier-ignore
      },
    ],
    // the eye
    [
      7,
      9,
      (b, s) => {
        b.lathe(
          0,
          0.8,
          0,
          [
            [3.6, 0],
            [3.5, 0.3],
            [3.0, 0.3],
            [3.0, 0.1],
          ],
          28,
          '#202428|30',
          { flat: false },
        );
        pond(
          b,
          gon(near(b, 20, 10), 3, 0).map(([x, , z]) => [x, z]),
          0.95,
          0.4,
          14,
        );
        b.cyl(0, 0.9, 0, 0.8, 0.45, 1.6, 10, '#202428|30');
        if (s < 8) { ring(5, (x, z) => b.bar([x * 0.4, 2.4, z * 0.4], [x * 2.2, 10.5, z * 2.2], 0.12, STEELW)); torus(b, 2.5, 0.14, 10.8, STEELW, 20, 5); return; } // prettier-ignore
        ball(b, 0, 11, 0, 2.5, '#1a2a38|16', 20, { pu: 26, pv: 12 });
        ball(b, 0, 11, 0.95, 1.75, LIGHTB, 14);
        ball(b, 0, 11, 1.9, 0.95, '#0c0f14|30', 12);
        b.cyl(0, 2.4, 0, 0.16, 0.16, 6.2, 6, LIGHT, { cap: 0 });
        if (s < 9) return;
        for (const [r, x, z] of [[3.5, 0.35, 0.2], [4.1, -0.5, 0.45], [3.0, 1.25, 0.1]]) b.at(0, 11, 0, 0, () => torus(b, r, 0.11, 0, GOLDH, 34, 5), x, z); // prettier-ignore
        // small eyes on the way round it, stones to sit on
        ring(7, (x, z, a, i) => { ball(b, x * 4.6, 7.4 + (i % 3) * 3, z * 4.6, 0.26, i % 2 ? LIGHT : WHITE, 8, { fu: 4, fv: 2 }); b.at(x * 6.9, 0.7, z * 6.9, a, () => b.box(0, 0, 0, 1.0, 0.34, 0.4, '#202428|30')); }); // prettier-ignore
        for (let i = 0; i < 7; i++) b.at(0, 0.82, 0, (i / 7) * 2 * PI + PI / 7, () => b.box(0, 0, 4.7, 0.14, 0.03, 2.2, LIGHT, { f: 't' }));
      },
    ],
  ],
  lamps: () => [[0, 11, 3.2, 3.6], [0, 2, 0, 2], [0, 22, 0, 1.6], [5, 2, 5, 1.2], [-5, 2, 5, 1.2]], // prettier-ignore
  flags: [[2.4, -3.6, 7.2, 2, 1.2], [2.4, 3.6, 7.2, 2, 1.2]], // prettier-ignore
});

// ================================================================ The Guardian. 9 x 9 x 34: he strides over his gate, a shield on one arm, a lantern on his staff
const AR = '#dfe0da|30', // plates
  DK = '#3a434a|30', // what moves under them
  JO = '#8c979c|9';
const joint = (b, p, r, m = JO) => ball(b, ...p, r, m, 10, { fu: 6, fv: 3 });
add('guardian', {
  reach: [11, 9], // his arms
  full: 35.6,
  tops: [0, 0, 1.4, 6, 12, 17, 24, 28, 33, 34],
  crane: [[-3.4, -3.3, 0.5, 0.9, 'gw_towercrane', 1.7, 3, 6], [3.3, -3.4, 0.5, -0.8, 'gw_towercrane', 2.2, 4, 8]], // prettier-ignore
  yard: SITE(9, 9),
  parts: [
    // the ground he stands on, and his legs
    [
      2,
      5,
      (b, s) => {
        loft(b, [oct(9.8, 9.8, 0.9, -0.8), oct(9.8, 9.8, 0.9, 0.4), oct(9.5, 9.5, 0.9, 0.5), oct(9.3, 9.3, 0.9, 1.0)], CONC, { top: PALEP });
        if (s < 3) return two((k) => torus(b, 1.3, 0.2, 1.1, STEELW, 14, 5) ?? b.box(k * 2, 1, k, 1.4, 0.4, 2, DK));
        two((k) => {
          const f = k > 0 ? 1.5 : -1.3, // the left leg goes ahead
            A = [k * 2.0, 2.3, f - 0.3],
            K = [k * 2.05, 8.7, f * 0.6 + 1.0],
            T = [k * 1.45, 15.6, 0.1];
          // foot
          loft(b, [oct(2.5, 4.4, 0.6, 1.0, A[0], f + 0.5), oct(2.3, 4.0, 0.6, 1.7, A[0], f + 0.4), oct(1.5, 1.9, 0.4, 2.8, A[0], f - 0.3)], AR);
          b.box(A[0], 1.0, f + 2.5, 1.5, 0.45, 0.7, DK);
          joint(b, A, 0.75);
          const h = s === 3 ? 0.55 : 1;
          limb(b, A, A.map((v, i) => v + (K[i] - v) * h), [1.1, 1.1], [1.1, 1.1], DK, {}); // prettier-ignore
          if (s < 4) return;
          limb(b, [A[0], 3.0, A[2] + 0.12], [K[0], 7.9, K[2] + 0.1], [1.55, 1.7], [2.1, 2.2], AR, { mid: 0.62 });
          b.box((A[0] + K[0]) / 2, 4.4, (A[2] + K[2]) / 2 + 1.06, 0.7, 2.6, 0.24, C1, { in: 0.06 });
          joint(b, K, 1.05);
          if (s < 5) return;
          limb(b, [K[0], 8.2, K[2] + 0.75], [K[0], 9.9, K[2] + 0.72], [1.5, 0.7], [1.1, 0.5], GOLDH);
          limb(b, K, T, [1.4, 1.4], [1.5, 1.5], DK, {});
          limb(b, K.map((v, i) => v + (T[i] - v) * 0.12), K.map((v, i) => v + (T[i] - v) * 0.92), [1.9, 2.0], [2.5, 2.7], AR, { mid: 0.6 }); // prettier-ignore
        });
        if (s > 4) loft(b, [oct(3.0, 2.2, 0.6, 14.6), oct(5.0, 3.2, 0.9, 16.0), oct(4.2, 2.8, 0.8, 17.2)], DK);
      },
    ],
    // body and head
    [
      6,
      8,
      (b, s) => {
        loft(b, [oct(3.0, 2.3, 0.6, 16.6), oct(2.9, 2.2, 0.6, 19.4)], DK, {});
        if (!b.far) for (let i = 0; i < 3; i++) loft(b, [oct(3.3, 2.6, 0.7, 17.3 + i * 0.7), oct(3.2, 2.5, 0.7, 17.8 + i * 0.7)], JO, { bot: 1 });
        // skirt of plates over the hips
        for (const [x, z, a] of [[0, 1.6, 0], [2.5, 0.2, H], [-2.5, 0.2, -H], [0, -1.5, PI]]) b.at(x, 0, z, a, () => limb(b, [0, 16.9, 0.1], [0, 14.2, 0.65], [1.8, 0.3], [2.3, 0.3], abs(x) < 1 ? C1 : AR)); // prettier-ignore
        if (s < 7) { b.bar([0, 19, 0], [0, 23.5, 0], 0.9, JO); two((k) => b.bar([k * 0.6, 19.2, 0], [k * 2.6, 23.4, 0], 0.35, JO)); b.bar([-3.2, 23.4, 0], [3.2, 23.4, 0], 0.6, JO); return; } // prettier-ignore
        // the chest: two plates that meet in a keel, a light between them
        loft(b, [oct(3.5, 2.8, 0.8, 19.2), oct(6.0, 4.0, 1.2, 22.2), oct(6.2, 3.7, 1.3, 24.4), oct(3.4, 2.4, 0.8, 25.6)], AR);
        two((k) => b.poly(k > 0 ? [[0.35, 20.4, 2.0], [2.6, 21.6, 2.2], [2.5, 24.2, 2.0], [0.35, 24.0, 2.35]] : [[-2.6, 21.6, 2.2], [-0.35, 20.4, 2.0], [-0.35, 24.0, 2.35], [-2.5, 24.2, 2.0]], C1)); // prettier-ignore
        b.at(0, 22.4, 2.05, 0, () => { b.lathe(0, 0, 0, [[0.95, -0.2], [0.95, 0.35], [0.6, 0.4]], 12, GOLDH, { flat: false }); ball(b, 0, 0.35, 0, 0.6, LIGHT, 10, { high: 0.5 }); }, H); // prettier-ignore
        b.box(0, 20.6, -2.2, 3.4, 4.2, 1.2, DK, { in: 0.3 });
        two((k) => b.cyl(k * 1.0, 24.4, -2.3, 0.45, 0.6, 1.1, 8, JO));
        if (s < 8) return;
        // the head: a helmet with a crest, one long eye
        b.cyl(0, 25.3, 0, 0.8, 0.7, 1.0, 8, DK);
        loft(
          b,
          [oct(1.5, 1.9, 0.4, 25.9, 0, 0.2), oct(2.2, 2.6, 0.6, 26.9, 0, 0.15), oct(2.2, 2.6, 0.6, 28.2, 0, 0), oct(1.2, 1.6, 0.4, 29.1, 0, -0.1)],
          AR,
        );
        b.box(0, 27.15, 1.36, 1.7, 0.36, 0.2, LIGHT);
        b.box(0, 26.0, 1.2, 0.8, 0.9, 0.5, GOLDH, { in: 0.12 });
        two((k) => limb(b, [k * 1.15, 27.2, 0], [k * 1.35, 29.0, -0.5], [0.3, 1.0], [0.16, 0.4], GOLDH));
        loft(b, [[[-0.14, 28.3, 1.3], [0.14, 28.3, 1.3], [0.14, 27.4, -1.9], [-0.14, 27.4, -1.9]], [[-0.08, 30.6, 0.5], [0.08, 30.6, 0.5], [0.08, 29.0, -2.3], [-0.08, 29.0, -2.3]]], C2, {}); // prettier-ignore
      },
    ],
    // arms, shield, staff
    [
      7,
      9,
      (b, s) => {
        const L = { s: [3.8, 23.4, 0], e: [4.7, 18.9, 0.9], h: [4.2, 16.0, 3.2] },
          Rr = { s: [-3.8, 23.4, 0], e: [-4.9, 19.4, 0.6], h: [-4.5, 18.6, 3.4] };
        for (const A of [L, Rr]) {
          const k = A.s[0] > 0 ? 1 : -1;
          joint(b, A.s, 1.2);
          if (s < 8) { b.bar(A.s, A.e, 0.7, JO); continue; } // prettier-ignore
          limb(b, A.s, A.e, [1.2, 1.2], [1.0, 1.0], DK, {});
          limb(b, A.s.map((v, i) => v + (A.e[i] - v) * 0.3), A.s.map((v, i) => v + (A.e[i] - v) * 0.85), [1.7, 1.7], [1.5, 1.5], AR, {}); // prettier-ignore
          joint(b, A.e, 0.85);
          limb(b, A.e, A.h, [1.2, 1.2], [0.9, 0.9], DK, { front: [0, 1, 0] });
          limb(b, A.e.map((v, i) => v + (A.h[i] - v) * 0.2), A.e.map((v, i) => v + (A.h[i] - v) * 0.85), [1.7, 1.7], [1.35, 1.35], AR, { front: [0, 1, 0] }); // prettier-ignore
          b.box(A.h[0], A.h[1] - 0.55, A.h[2] + 0.1, 1.1, 1.1, 1.1, DK, { in: 0.12 });
          // shoulder plates like the roof of a tower
          b.at(A.s[0] + k * 0.35, A.s[1] - 0.2, 0, 0, () => { loft(b, [oct(2.9, 3.7, 0.9, 0), oct(2.6, 3.3, 0.8, 1.3), oct(1.1, 1.6, 0.4, 2.2)], AR, { bot: 1 }); loft(b, [oct(3.0, 3.8, 0.9, 0.05), oct(2.95, 3.7, 0.9, 0.45)], C1, { top: 0 }); }, 0, -k * 0.28); // prettier-ignore
        }
        if (s < 9) return;
        // the shield: a wall that he carries, the arms of the kingdom on it
        b.at(4.1, 11.4, 4.35, 0.12, () => {
          const O = [[-1.9, 8.0], [1.9, 8.0], [2.05, 3.4], [0, -2.6], [-2.05, 3.4]], // prettier-ignore
            S = (k, z) => O.map(([x, y]) => [x * k, 3 + (y - 3) * k, z]).reverse().map(([x, y, z]) => [x, y, z]); // prettier-ignore
          const f = (k, z) => { const p = S(k, z); return p.reverse(); }; // prettier-ignore
          const out = [f(1, 0), f(1, 0.35), f(0.86, 0.5)];
          for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) { const q = (i + 1) % 5; b.poly([out[j][q], out[j][i], out[j + 1][i], out[j + 1][q]].reverse(), j ? GOLDH : AR); b.poly([out[j][q], out[j][i], out[j + 1][i], out[j + 1][q]], j ? GOLDH : AR); } // prettier-ignore
          for (const l of [f(0.86, 0.5), f(1, 0).reverse()]) { b.poly(l, C1); b.poly([...l].reverse(), C1); } // prettier-ignore
          b.box(0, -1.0, 0.45, 0.5, 8.2, 0.16, C2);
          b.box(0, 4.6, 0.45, 3.2, 0.5, 0.16, C2);
          b.at(0, 4.85, 0.6, 0, () => ball(b, 0, 0, 0, 0.75, LIGHT, 10, { high: 0.5 }), H);
        });
        // the staff and its lantern
        const [x, , z] = Rr.h;
        b.cyl(x, 1.0, z + 0.1, 0.2, 0.17, 31, 7, DK);
        for (const y of [3, 12, 17.4, 21, 27]) b.cyl(x, y, z + 0.1, 0.3, 0.3, 0.5, 8, GOLDH);
        b.lathe(x, 31, z + 0.1, [[0.3, 0], [0.95, 0.4], [0.9, 0.55], [0.2, 0.56]], 8, GOLDH, {}); // prettier-ignore
        b.cyl(x, 31.5, z + 0.1, 0.55, 0.55, 2.2, 8, AMBER);
        ring(4, (c, d) => b.bar([x + c * 0.8, 31.5, z + 0.1 + d * 0.8], [x + c * 0.7, 33.8, z + 0.1 + d * 0.7], 0.12, GOLDH));
        b.lathe(x, 33.7, z + 0.1, [[1.0, 0], [0.7, 0.4], [0.12, 1.1], [0, 1.9]], 8, GOLDH, {}); // prettier-ignore
        // his cloak
        surf(b, (u, v) => { const q = 1 - v; return [(u - 0.5) * (4.4 + q * 2.2) + q * 0.4, 24.6 - q * 13.5, -2.9 - q * 1.1 - sin(u * PI * 5) * 0.22 * (0.4 + q)]; }, 14, 5, C1, { both: 1, fu: 5, fv: 2 }); // prettier-ignore
        two((k) => b.box(k * 2.6, 0.95, 3.4, 0.5, 0.5, 0.5, LIGHTW));
      },
    ],
  ],
  lamps: () => [[-4.5, 32.6, 3.5, 4], [0, 22.4, 3, 2.4], [0, 27.4, 1.8, 1.8], [2.6, 1.6, 4.2], [-2.6, 1.6, 4.2]], // prettier-ignore
  flags: [[2.2, -4, -4, 2, 1.1]],
});

// ================================================================ The Sky Ladder. 20 x 20 x 200, on the open sea: an island on legs, an anchor, four threads up into the clouds, and a town at the top
const SKY = 188;
const thread = (b, y0, y1, r = 0.9) => {
  const n = near(b, 1, 1);
  for (let i = 0; i < 4; i++) { const a = PI / 4 + i * H; for (let j = 0; j < n; j++) b.bar([sin(a) * r, y0, cos(a) * r], [sin(a) * r, y1, cos(a) * r], near(b, 0.16, 0.3), '#c9d3d6|9'); } // prettier-ignore
  b.bar([0, y0, 0], [0, y1, 0], near(b, 0.2, 0.34), LIGHT);
  if (!b.far) for (let y = y0 + 6; y < y1 - 2; y += 9) torus(b, r + 0.1, 0.1, y, WHITE, 8, 4);
};
const climber = (b, y, m = C1) => {
  b.lathe(0, y, 0, [[1.1, 0], [1.9, 0.7], [1.9, 2.5], [1.2, 3.3], [1.0, 3.3]], 12, WHITE, { flat: false }); // prettier-ignore
  b.lathe(
    0,
    y + 1.0,
    0,
    [
      [1.94, 0],
      [1.94, 0.7],
    ],
    12,
    '#2f6a74|18|1.4',
    { flat: false },
  );
  b.lathe(
    0,
    y + 2.0,
    0,
    [
      [1.95, 0],
      [1.95, 0.25],
    ],
    12,
    m,
    { flat: false },
  );
};
add('skyladder', {
  full: 200,
  reach: [20, 23], // stairs and boats
  sea: 1, // stands on the water, not on the ground under it
  tops: [0, 0, 1.6, 4, 9, 16, 24, 26, 26, 200],
  crane: [[-7, -6.4, 3.2, 0.8, 'gw_towercrane', 1.3, 3, 8], [7, -6, 3.2, -0.9, 'gw_towercrane', 0.9, 4, 7]], // prettier-ignore
  yard: [['gw_girders', -6.4, 6.6, H]],
  parts: [
    // the island
    [
      2,
      4,
      (b, s) => {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * 2 * PI + PI / 6,
            x = sin(a) * 8.3,
            z = cos(a) * 8.3;
          b.cyl(x, -5, z, 1.3, 1.2, s < 3 ? 6.6 : 7.4, 10, '#c9a13a|30', {});
          b.cyl(x, 0.2, z, 1.42, 1.42, 0.5, 10, '#8a4a35|30', {});
        }
        for (let i = 0; i < 6; i++) { const p = (j) => { const a = (j / 6) * 2 * PI + PI / 6; return [sin(a) * 8.3, 1.4, cos(a) * 8.3]; }; b.bar(p(i), p(i + 1), 0.5, STEELW); if (!b.far) b.bar(p(i), [p(i + 1)[0], -1, p(i + 1)[2]], 0.25, STEELW); } // prettier-ignore
        if (s < 3) return;
        loft(b, [gon(6, 10.1, 2.2, PI / 6), gon(6, 10.4, 2.7, PI / 6), gon(6, 10.4, 3.2, PI / 6)], '#a9afae|30', { bot: '#7d8587|24', top: PAVE });
        if (s < 4) return;
        // sheds, tanks, a place for flyers, stairs to the water
        b.at(-5.4, 3.2, 3.6, 0.5, () => { b.box(0, 0, 0, 3.2, 2.4, 2.2, '#e8e8e2|17|1.1'); b.box(0, 2.4, 0, 3.4, 0.16, 2.4, SOLAR); }); // prettier-ignore
        b.at(5.6, 3.2, 3.4, -0.5, () => { b.box(0, 0, 0, 2.6, 3.4, 2.2, '#dfe6e6|18|1.0'); b.box(0, 3.4, 0, 2.8, 0.16, 2.4, WHITE); }); // prettier-ignore
        for (let i = 0; i < 3; i++) b.cyl(4.2 + i * 1.5, 3.2, -4.6 + i * 1.1, 0.7, 0.7, 1.8, 10, WHITE, {});
        b.cyl(-5.4, 3.2, -4.4, 2.0, 2.0, 0.3, 14, '#4a5054|25', {});
        torus(b, 1.7, 0.07, 3.55, AMBER, 18, 4);
        for (let i = 0; i < near(b, 8, 0); i++) b.box(-1.4 - i * 0.02, 2.9 - i * 0.36, 8.9 + i * 0.32, 1.6, 0.1, 0.34, STEELW);
        b.box(0, -0.1, 10.0, 4.6, 0.35, 1.3, '#8d908d|23');
      },
    ],
    // the anchor: a cone of ribs that holds the threads
    [
      5,
      7,
      (b, s) => {
        const h = [0, 0, 0, 0, 0, 12, 21, 22][s];
        b.lathe(
          0,
          3.2,
          0,
          [
            [4.4, 0],
            [4.3, 1.3],
            [3.6, 1.6],
            [3.4, 1.6],
          ],
          20,
          '#c4c9c8|30',
          { flat: false },
        );
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * 2 * PI,
            r = (y) => 1.3 + 2.9 * (1 - y / 22) ** 2.2;
          tube(b, Array.from({ length: 6 }, (_, j) => { const y = (j / 5) * h; return [sin(a) * r(y), 4.4 + y, cos(a) * r(y)]; }), (t) => 0.42 - 0.2 * t, 5, WHITE, { n: 9, fv: 3 }); // prettier-ignore
        }
        for (let y = 3; y < h; y += near(b, 3, 6)) torus(b, 1.3 + 2.9 * (1 - y / 22) ** 2.2, 0.16, 4.4 + y, y % 2 ? LIGHT : STEELW, 20, 4);
        if (s > 6) { b.lathe(0, 25.6, 0, [[1.5, 0], [2.7, 0.7], [2.6, 1.2], [1.2, 1.4]], 18, WHITE, { flat: false }); torus(b, 2.72, 0.12, 26.3, LIGHT, 22, 4); } // prettier-ignore
      },
    ],
    // the thread comes down out of the sky
    [
      7,
      8,
      (b, s) => {
        thread(b, s < 8 ? 96 : 26, SKY);
        // the weight that keeps it tight: at first a bare ball
        b.lathe(
          0,
          SKY - 1,
          0,
          [
            [1.4, 0],
            [4.2, 1.4],
            [4.4, 2.6],
            [1.6, 3.8],
          ],
          20,
          '#c4c9c8|30',
          { flat: false },
        );
        torus(b, 4.45, 0.16, SKY + 1, LIGHT, 28, 4);
        if (s < 8) { b.at(0, 94, 0, 0, () => { b.lathe(0, 0, 0, [[0, 0], [0.9, 1.0], [1.0, 2.2], [0.7, 2.6]], 10, C1, { flat: false }); b.box(0, -0.4, 0, 0.3, 0.4, 0.3, AMBER); }); return; } // prettier-ignore
        climber(b, 31);
      },
    ],
    // the town in the sky, and those who climb to it
    [
      9,
      9,
      (b) => {
        climber(b, 62, C2);
        climber(b, 104);
        climber(b, 143, C2);
        b.at(0, SKY, 0, 0, () => {
          // rings of houses, green inside, a dome over the market
          const hub = [[1.6, 2.6], [5.4, 3.4], [5.8, 4.2], [5.2, 5.0], [0, 5.1]]; // prettier-ignore
          b.lathe(0, 0, 0, hub, 26, WHITE, { flat: false });
          b.lathe(
            0,
            3.45,
            0,
            [
              [5.86, 0],
              [5.86, 0.6],
            ],
            26,
            '#2f6a74|19|1.3',
            { flat: false },
          );
          b.lathe(
            0,
            5.05,
            0,
            [
              [4.9, 0],
              [0, 0.1],
            ],
            20,
            '#63803c|8',
            { flat: false },
          );
          surf(b, (u, v) => { const a = u * 2 * PI, q = v * H * 0.98; return [sin(a) * cos(q) * 4.6, 5.1 + sin(q) * 3.4, cos(a) * cos(q) * 4.6]; }, 18, 6, '#33706f|16', { pu: 18, pv: 6, fu: 9, fv: 3 }); // prettier-ignore
          torus(b, 9.2, 0.85, 4.2, WHITE, 44, 8, { pu: 44, pv: 4, high: 1.15 });
          torus(b, 10.02, 0.14, 4.2, LIGHT, 44, 4);
          for (let i = 0; i < 6; i++) b.at(0, 4.2, 0, (i / 6) * 2 * PI, () => b.box(0, -0.25, 7.2, 0.7, 0.5, 3.2, '#c4c9c8|18|1.4'));
          const n = near(b, 18, 9);
          for (let i = 0; i < n; i++) b.at(0, 0, 0, (i / n) * 2 * PI + 0.17, () => { const h = 1.3 + ((i * 5) % 4) * 0.7; b.box(0, 5.0, 9.2, 1.3, h, 1.1, ['#f2f1ea|17|1.5', '#dfe6e6|18|1.4', '#e6d9c2|17|1.5'][i % 3]); b.box(0, 5 + h, 9.2, 1.4, 0.12, 1.2, i % 2 ? '#5f8a3e|7' : SOLAR); }); // prettier-ignore
          for (let i = 0; i < 3; i++) b.at(0, 0, 0, (i / 3) * 2 * PI + 0.5, () => { b.bar([0, 2.4, 4.6], [0, 0.6, 8.6], 0.25, STEELW); b.at(0, 0.2, 8.9, 0, () => b.lathe(0, -1.4, 0, [[0.2, 0], [0.62, 0.6], [0.62, 1.8], [0.1, 3.0]], 9, i ? WHITE : C1, { flat: false })); }); // prettier-ignore
          b.bar([0, 8.4, 0], [0, 12, 0], 0.22, STEELW);
          b.box(0, 11.9, 0, 0.5, 0.5, 0.5, RED);
        });
        // boats at the island
        for (const [x, z, r, m] of [[-3.2, 10.2, H, C1], [3.4, 10.3, -1.4, WHITE]]) boat(b, x, 0, z, r, 1, m); // prettier-ignore
      },
    ],
  ],
  lamps: (s) => (s > 6 ? [[0, 26.6, 2.8, 3], [0, SKY + 1, 4.6, 4], [4, 5, 5, 1.6], [-4, 5, 5, 1.6]] : [[4, 5, 5, 1.6]]), // prettier-ignore
  flags: [[3.2, 0, 9.4, 2.4, 1.6], [SKY + 11.8, 0, 0, 0.1, 2.6]], // prettier-ignore
});

// ================================================================ The Halo. 22 x 22 x 60: three swans' necks hold a ring of light high over the seat of the realm
const neckR = (v) => 9.6 - 7.4 * sin(v ** 0.85 * PI) ** 1.2 * (1 - v * 0.15);
add('halo', {
  full: 60,
  tops: [0, 0, 1, 12, 26, 40, 50, 52, 54, 60],
  crane: [[0, 0, 0.6, 0.9, 'gw_towercrane', 1.9, 3, 5], [5, 4, 0.4, -2, 'gw_towercrane', 1, 2, 4]], // prettier-ignore
  yard: SITE(22, 22),
  parts: [
    [
      2,
      6,
      (b, s) => {
        for (let i = 0; i < 3; i++) b.lathe(0, i * 0.22 - (i ? 0 : 0.8), 0, [[11 - i * 0.5, 0], [11 - i * 0.5, i ? 0.22 : 1.02], [10.4 - i * 0.5, i ? 0.22 : 1.02]], 42, i % 2 ? '#b9b7c4|23' : '#e4e1ec|23', { flat: false }); // prettier-ignore
        b.lathe(
          0,
          0.66,
          0,
          [
            [9.5, 0],
            [0, 0.02],
          ],
          32,
          '#d5d2de|23',
          { flat: false },
        );
        const t = [0, 0, 0, 0.23, 0.5, 0.77, 1][s];
        for (let i = 0; i < 3; i++)
          b.at(0, 0.6, 0, (i / 3) * 2 * PI + PI / 3, () => {
            loft(b, [oct(3.4, 3.0, 0.9, 0, 0, 9.4), oct(2.4, 2.2, 0.7, 1.4, 0, 9.3)], WHITE);
            if (s < 3) return;
            const n = near(b, 14, 7),
              P = Array.from({ length: n + 1 }, (_, j) => { const v = (j / n) * t; return [sin(v * PI) * 1.6, 0.4 + v * 49.6, neckR(v)]; }); // prettier-ignore
            tube(b, P, (u) => { const v = u * t; return 1.15 - 0.95 * sin(min(1, v * 1.1) * PI) ** 0.7 * 0.55; }, 9, WHITE, { n: round(n * 1.6), fv: n, pu: 4, pv: 22 * t }); // prettier-ignore
            tube(b, P.map(([x, y, z], j) => [x, y, z + 1.12 - 0.95 * sin(min(1, (j / n) * t * 1.1) * PI) ** 0.7 * 0.55]), 0.13, 4, s > 5 ? LIGHTB : GOLDH, { n: n * 2, fv: n }); // prettier-ignore
            if (s > 5) ball(b, 0, 50, 9.6, 1.2, GOLDH, 12);
          });
      },
    ],
    // the ring itself, set down in thirds
    [
      6,
      8,
      (b, s) => {
        const k = s < 7 ? 1 : 3;
        for (let i = 0; i < k; i++) {
          const a = (i / 3) * 2 * PI + PI / 3 - PI / 3,
            o = s < 7 ? { a0: a, a1: a + (2 * PI) / 3 } : { a0: a, a1: a + (2 * PI) / 3 };
          torus(b, 10.4, 0.85, 51.6, WHITE, 16, 9, { ...o, high: 0.8, pu: 14, pv: 3, fu: 7, fv: 4 });
          if (s > 7) { torus(b, 9.62, 0.3, 51.6, LIGHTB, 16, 5, { ...o, fu: 7 }); torus(b, 10.4, 0.4, 52.2, LIGHTB, 16, 5, { ...o, fu: 7 }); } // prettier-ignore
        }
        if (s < 7) torus(b, 10.4, 0.25, 51.6, STEELW, 40, 5);
      },
    ],
    // a temple of glass under it, and what turns inside the ring
    [
      7,
      9,
      (b, s) => {
        for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI; tube(b, Array.from({ length: 6 }, (_, j) => { const q = (j / 5) * H; return [sin(a) * cos(q) * 4.6, 0.7 + sin(q) * 5.2, cos(a) * cos(q) * 4.6]; }), 0.18, 4, GOLDH, { n: 8, fv: 3, fu: 3 }); } // prettier-ignore
        if (s < 8) return;
        surf(b, (u, v) => { const a = u * 2 * PI, q = v * H * 0.98; return [sin(a) * cos(q) * 4.5, 0.7 + sin(q) * 5.1, cos(a) * cos(q) * 4.5]; }, 24, 7, '#3c4a80|16', { pu: 24, pv: 7, fu: 12, fv: 3 }); // prettier-ignore
        b.at(0, 0, 0, 0, () => { b.box(0, 0.6, 4.4, 2.4, 3.0, 1.4, WHITE, { in: 0.15 }); b.at(0, 0.6, 5.12, 0, () => b.plate(0, 0, 1.4, 2.2, LIGHTW)); }); // prettier-ignore
        if (s < 9) return;
        b.at(0, 51.6, 0, 0.4, () => { torus(b, 7.6, 0.24, 0, GOLDH, 44, 6); for (let i = 0; i < near(b, 12, 6); i++) b.at(0, 0, 0, (i / near(b, 12, 6)) * 2 * PI, () => ball(b, 0, 0, 7.6, 0.42, i % 3 ? WHITE : LIGHTB, 8, { fu: 4, fv: 2 })); }, 0.38); // prettier-ignore
        b.at(0, 51.6, 0, 2.2, () => torus(b, 5.0, 0.2, 0, LIGHTB, 36, 5), -0.5);
        // rays: a crown that points up
        const n = near(b, 24, 12);
        for (let i = 0; i < n; i++) b.at(0, 52, 0, (i / n) * 2 * PI, () => { const h = i % 4 ? (i % 2 ? 2.2 : 3.6) : 8; loft(b, [[[-0.34, 0, 10.7], [0.34, 0, 10.7], [0, 0, 10.1]], [[-0.04, h, 11.2 + h * 0.03], [0.04, h, 11.2 + h * 0.03], [0, h, 11.1 + h * 0.03]]], i % 4 ? WHITE : GOLDH); }); // prettier-ignore
        for (let i = 0; i < 9; i++) if (i % 3) b.at(0, 0, 0, (i / 9) * 2 * PI, () => { wood(b, 0, 0.6, 8.2, 2.2, i); b.box(1.6, 0.6, 7.9, 0.9, 0.4, 0.4, WHITE); }); // prettier-ignore
        for (const [a, y] of [[0.4, 30], [2.6, 36], [4.4, 22]]) b.at(sin(a) * 7.6, y, cos(a) * 7.6, a + H, () => { b.lathe(0, 0, 0, [[0, 0], [0.8, 0.3], [0.7, 0.6], [0.3, 0.9], [0, 0.95]], 10, C1, { flat: false }); torus(b, 0.8, 0.06, 0.32, LIGHT, 12, 3, { fu: 6 }); }); // prettier-ignore
      },
    ],
  ],
  lamps: () => [[0, 51.6, 10, 5], [8.7, 51.6, -5, 5], [-8.7, 51.6, -5, 5], [0, 3, 6, 2.4], [0, 4, 0, 3]], // prettier-ignore
  flags: [[2.6, -3, 9.2, 2.2, 1.4], [2.6, 3, 9.2, 2.2, 1.4]], // prettier-ignore
});

// ================================================================ The Hall of Memory. 24 x 18 x 18: a road that winds up in seven turns' worth of years, and a long wall with the seven ages in it
const MX = -5.0;
const coil = (b, t0, t1, st) => {
  const N = 3.1,
    R = (t) => 4.3 + 2.5 * t,
    Y = (t) => 1.0 + 13.4 * t,
    n = round((t1 - t0) * 96);
  const S = (ra, ya, rb, yb, m, o) =>
    surf(b, (u, v) => { const t = t0 + (t1 - t0) * u, a = t * N * 2 * PI, r = R(t) + ra + (rb - ra) * v; return [sin(a) * r, Y(t) + ya + (yb - ya) * v, cos(a) * r]; }, n, 1, m, { fu: max(6, round(n / 2.6)), fv: 1, ...o }); // prettier-ignore
  S(0, 0, 0.35, 2.7, '#d4d0d8|23|0.7'); // the band, leaning out
  S(0.35, 2.7, 0.05, 2.7, '#ffffff|0');
  S(0.05, 2.7, -0.3, 0.6, '#d9d5de|0');
  S(-0.3, 0.6, -2.4, 0.6, '#c9c4d2|23|0.7'); // the way
  S(-1.2, -0.05, 0, 0, '#b9b4c4|0'); // seen from below
  if (st > 1) { surf(b, (u, v) => { const t = t0 + (t1 - t0) * u, a = t * N * 2 * PI, x = R(t) - 1.1; return [sin(a) * x, Y(t) + 0.6 + v * max(0.02, min(3.9, 15.1 - Y(t))), cos(a) * x]; }, n, 1, '#3c4a80|16', { pu: n * 0.7, pv: 2, fu: max(6, round(n / 2.6)), fv: 1 }); { const a = N * 2 * PI, e = (o, y) => [sin(a) * (R(1) + o), Y(1) + y, cos(a) * (R(1) + o)]; b.poly([e(0, 0), e(0.35, 2.7), e(0.05, 2.7), e(-0.3, 0.6), e(-0.4, 0)], WHITE); b.poly([e(0, 0), e(0.35, 2.7), e(0.05, 2.7), e(-0.3, 0.6), e(-0.4, 0)].reverse(), WHITE); } S(-0.02, 0.1, 0.02, 0.32, GOLDH); } // prettier-ignore
};
const AGES = [
  (b) => { b.box(0, 0, 0, 0.9, 1.5, 0.9, '#cfc4ab|4'); for (const x of [-0.33, 0.33]) for (const z of [-0.33, 0.33]) b.box(x, 1.5, z, 0.24, 0.24, 0.24, '#cfc4ab|4'); }, // prettier-ignore
  (b) => { b.box(0, 0.25, 0, 0.5, 0.2, 1.2, WARM); b.at(0, 0.6, -0.4, 0, () => b.lathe(0, 0, 0, [[0.2, 0], [0.16, 0.7], [0.18, 1.2], [0, 1.2]], 8, GOLD, { flat: false }), H - 0.35); two((k) => b.at(k * 0.32, 0.32, 0, H, () => b.lathe(0, 0, 0, [[0.32, -0.04], [0.32, 0.04]], 10, IRON, {}), H)); }, // prettier-ignore
  (b) => { b.cyl(0, 0, 0, 0.34, 0.24, 1.9, 8, '#a4573f|4|2.4'); b.box(0.5, 0, 0.1, 0.5, 0.8, 0.8, '#a4573f|4|2.4'); }, // prettier-ignore
  (b) => { b.at(0, 1.0, 0, 0, () => { b.at(0, 0, -0.8, 0, () => b.lathe(0, 0, 0, [[0.04, 0], [0.18, 0.7], [0.18, 1.2], [0, 1.4]], 7, '#6b7a55|9', { flat: false }), H); b.box(0, 0.1, 0.2, 2.0, 0.05, 0.36, '#6b7a55|9'); }, 0, 0.3); b.cyl(0, 0, 0, 0.06, 0.06, 0.9, 5, IRON); }, // prettier-ignore
  (b) => { b.box(0, 0, 0, 0.7, 2.1, 0.6, BLUE + '|2'); b.box(0, 2.1, 0, 0.1, 0.5, 0.1, STEELW); }, // prettier-ignore
  (b) => { loft(b, [oct(0.5, 0.4, 0.1, 0), oct(0.8, 0.5, 0.14, 1.0), oct(0.4, 0.4, 0.1, 1.3)], AR); b.box(0, 1.35, 0, 0.36, 0.36, 0.36, AR); b.box(0, 1.5, 0.18, 0.26, 0.08, 0.04, LIGHT); }, // prettier-ignore
  (b) => { b.lathe(0, 0.2, 0, [[0.2, 0], [0.34, 0.5], [0.3, 1.3], [0, 2.1]], 9, WHITE, { flat: false }); for (let i = 0; i < 3; i++) b.at(0, 0, 0, i * 2.09, () => b.box(0, 0, 0.42, 0.06, 0.7, 0.3, C1)); }, // prettier-ignore
];
add('memory', {
  full: 18,
  tops: [0, 0, 1, 4.5, 8, 11.5, 15.4, 16, 17, 18],
  crane: [[MX, 0, 0.6, 1.0, 'gw_towercrane', 1.25, 3, 6], [9.8, -5.6, 0.2, -0.8, 'gw_towercrane', 0.9, 4, 8]], // prettier-ignore
  yard: SITE(24, 18),
  parts: [
    [
      2,
      7,
      (b, s) => {
        plate(b, 24.4, 18.2, '#b4b0bc|23|0.7', 0.16);
        b.at(MX, 0, 0, 0, () => {
          b.lathe(
            0,
            0.1,
            0,
            [
              [5.4, 0],
              [5.3, 0.5],
              [4.6, 0.52],
              [4.2, 0.9],
            ],
            32,
            '#bdb8c8|23',
            { flat: false },
          );
          if (s < 3) return;
          coil(b, 0, [0, 0, 0, 0.26, 0.5, 0.74, 1, 1][s], s > 6 ? 2 : 1);
          if (s < 7) b.cyl(0, 0.5, 0, 1.4, 1.4, [0, 0, 0, 5, 8.4, 11.6, 15.4][s], 12, CONC, {});
        });
      },
    ],
    // the wall of the seven ages
    [
      4,
      9,
      (b, s) =>
        b.at(6.6, 0.16, -2.6, 0, () => {
          const L = 10.2,
            h = s < 5 ? 2.2 : s < 6 ? 3.6 : 5;
          b.box(0, 0, -1.6, L, h, 0.6, '#e4e0ec|23|0.7');
          for (let i = 0; i <= 7; i++)
            b.box((i / 7 - 0.5) * L, 0, -0.5, 0.3, h * (0.8 + (i / 7) * 0.2 + (s > 6 ? 0.1 + (i / 7) * 0.6 : 0)), 2.2, '#d4d0d8|23|0.7');
          if (s < 7) return;
          // the roof climbs with the years
          b.poly([[-L / 2 - 0.3, 4.5, 1.0], [L / 2 + 0.3, 7.9, 1.0], [L / 2 + 0.3, 7.9, -2.1], [-L / 2 - 0.3, 4.5, -2.1]], '#7a8a52|8'); // prettier-ignore
          b.poly([[-L / 2 - 0.3, 4.2, 1.0], [L / 2 + 0.3, 7.6, 1.0], [L / 2 + 0.3, 7.9, 1.0], [-L / 2 - 0.3, 4.5, 1.0]], WHITE); // prettier-ignore
          b.poly([[L / 2 + 0.3, 7.6, -2.1], [-L / 2 - 0.3, 4.2, -2.1], [-L / 2 - 0.3, 4.5, -2.1], [L / 2 + 0.3, 7.9, -2.1]], WHITE); // prettier-ignore
          b.poly([[-L / 2 - 0.3, 4.2, -2.1], [L / 2 + 0.3, 7.6, -2.1], [L / 2 + 0.3, 7.6, 1.0], [-L / 2 - 0.3, 4.2, 1.0]], '#d9d5de|0'); // prettier-ignore
          b.box(-L / 2, 0, -0.5, 0.3, 4.4, 2.4, WHITE);
          b.box(L / 2, 0, -0.5, 0.3, 7.6, 2.4, WHITE);
          if (s < 8) return;
          AGES.forEach((f, i) => b.at(((i + 0.5) / 7 - 0.5) * L, 0, 0.2, 0, () => { b.box(0, 0, 0, 1.0, 0.7, 1.0, '#8f8a9e|23'); b.at(0, 0.7, 0, 0.3, () => f(b)); if (!b.far) b.box(0, 3.2 + i * 0.45, -1.25, 0.7, 0.1, 0.1, LIGHTW); })); // prettier-ignore
        }),
    ],
    // the dome over the well of light, the long pool, stones with the names
    [
      7,
      9,
      (b, s) => {
        b.at(MX, 0, 0, 0, () => {
          b.cyl(0, 0.5, 0, 1.0, 1.0, 15, 10, s > 7 ? LIGHTW : CONC, { cap: 0 });
          torus(b, 5.75, 0.16, 15.6, WHITE, 30, 5);
          ring(near(b, 12, 7), (x, z) => tube(b, [0, 0.33, 0.66, 1].map((v) => { const q = v * H; return [x * 5.85 * cos(q), 15.6 + sin(q) * 2.2, z * 5.85 * cos(q)]; }), 0.1, 4, WHITE, { n: 6, fv: 3, fu: 3 })); // prettier-ignore
          if (s > 7) surf(b, (u, v) => { const a = u * 2 * PI, q = v * H * 0.98; return [sin(a) * cos(q) * 5.75, 15.6 + sin(q) * 2.15, cos(a) * cos(q) * 5.75]; }, 24, 4, '#4a5a92|16', { pu: 24, pv: 4, fu: 12, fv: 2 }); // prettier-ignore
          if (s > 8) b.cyl(0, 17.6, 0, 0.3, 0.06, 1.0, 8, GOLDH);
        });
        if (s < 9) return;
        b.box(6.4, 0.05, 4.2, 10.2, 0.4, 3.4, '#8f8a9e|23', { f: 'fblr' });
        pond(b, [[1.5, 5.7], [11.3, 5.7], [11.3, 2.7], [1.5, 2.7]], 0.38, H, 20); // prettier-ignore
        for (let i = 0; i < 7; i++) { const x = 2.2 + i * 1.4; b.box(x, 0.3, 4.2, 0.22, 1.2 + i * 0.22, 0.9, i % 2 ? '#2b2f3c|30' : '#d4d0d8|23'); if (!b.far) b.box(x + 0.125, 0.8, 4.2, 0.03, 0.5 + i * 0.1, 0.5, GOLDH); } // prettier-ignore
        for (let i = 0; i < near(b, 6, 3); i++) wood(b, 2.4 + i * near(b, 1.8, 4), 0.16, 7.8, 2, i);
        for (const [x, z] of [[-11.2, 7.6], [-11.2, -7.6], [-1.4, -8]]) wood(b, x, 0.16, z, 2.4, 2); // prettier-ignore
        two((k) => statue(b, MX + k * 1.8, 0.16, 7.6, 1.5, '#efecf2|0', 0, k > 0 ? 1 : 2));
        b.box(MX, 0.16, 6.9, 2.2, 0.5, 2.0, '#bdb8c8|23');
      },
    ],
  ],
  lamps: () => [[MX, 17, 0, 3.4], [MX, 3, 7.4, 2], [3, 3, -1, 1.6], [7, 3.6, -1, 1.6], [11, 4, -1, 1.6]], // prettier-ignore
  flags: [[3.2, -9.6, 7.6, 3, 1.4], [3.2, -0.6, 7.6, 3, 1.4]], // prettier-ignore
});

// ================================================================ The Star Harbour. 30 x 20 x 40: a mast with a crown of docks, ships lie at its arms and stand on its pads
// a ship of the sky, nose up, h high
const liner = (b, h, m = WHITE, c = C1) => {
  const r = h * 0.13;
  b.lathe(0, h * 0.09, 0, [[r * 0.7, 0], [r * 0.96, h * 0.07], [r, h * 0.42], [r * 0.82, h * 0.66], [r * 0.4, h * 0.84], [0, h * 0.91]], 14, m, { flat: false, soft: 1 }); // prettier-ignore
  b.lathe(
    0,
    h * 0.2,
    0,
    [
      [r * 1.02, 0],
      [r * 1.03, h * 0.05],
    ],
    14,
    c,
    { flat: false },
  );
  b.lathe(
    0,
    h * 0.62,
    0,
    [
      [r * 0.88, 0],
      [r * 0.8, h * 0.05],
    ],
    14,
    '#2f4a80|18|1.2',
    { flat: false },
  );
  b.lathe(
    0,
    0,
    0,
    [
      [r * 0.62, 0],
      [r * 0.4, h * 0.1],
    ],
    10,
    IRON,
    { flat: false },
  );
  for (let i = 0; i < 3; i++) b.at(0, 0, 0, i * 2.094 + 0.5, () => loft(b, [[[-0.07, 0, r * 2.1], [0.07, 0, r * 2.1], [0.07, h * 0.05, r * 0.7], [-0.07, h * 0.05, r * 0.7]], [[-0.05, h * 0.16, r * 1.9], [0.05, h * 0.16, r * 1.9], [0.05, h * 0.38, r * 0.95], [-0.05, h * 0.38, r * 0.95]]], c)); // prettier-ignore
};
const TX = -7;
add('starport', {
  full: 40,
  tops: [0, 0, 1, 9, 18, 27, 32, 34, 36, 40],
  crane: [[-12.6, -7.4, 0.2, 0.7, 'gw_towercrane', 1.9, 3, 8], [6, -7.6, 0.2, 0.2, 'gw_towercrane', 1, 3, 7]], // prettier-ignore
  yard: SITE(30, 20),
  parts: [
    [
      2,
      6,
      (b, s) => {
        plate(b, 30.4, 20.2, '#96959f|23|0.5', 0.16);
        // two pads with rings of light
        for (const [x, z] of [[3.6, 4.2], [11, 1.6]]) b.at(x, 0.1, z, 0, () => { b.lathe(0, 0, 0, [[3.4, 0], [3.2, 0.5], [2.2, 0.5], [1.9, 0.2], [0, 0.18]], 24, '#8b8b96|23', { flat: false }); if (s > 4) { torus(b, 2.7, 0.08, 0.55, AMBER, 24, 4); ring(4, (c, d) => b.bar([c * 2.5, 0.4, d * 2.5], [c * 1.5, 1.5, d * 1.5], 0.24, STEELW), PI / 4); } }); // prettier-ignore
        const h = [0, 0, 1, 9, 18, 27, 32][s];
        b.at(TX, 0, -1.5, 0, () => {
          b.lathe(
            0,
            0.1,
            0,
            [
              [5.6, 0],
              [5.4, 1.0],
              [4.2, 1.2],
            ],
            28,
            '#cfcdd8|23',
            { flat: false },
          );
          if (s < 3) return;
          surf(b, (u, v) => { const a = u * 2 * PI, r = 1.5 + 2.6 * (1 - v * (h / 32)) ** 3; return [sin(a) * r, 1 + v * (h - 1), cos(a) * r]; }, 18, near(b, max(4, round(h / 2.4)), 5), WHITE, { pu: 10, pv: h / 1.6, fu: 8, fv: max(2, round(h / 8)) }); // prettier-ignore
          for (let i = 0; i < 3; i++) b.at(0, 0, 0, (i / 3) * 2 * PI + 0.5, () => surf(b, (u, v) => { const r = 1.6 + 2.6 * (1 - v * (h / 32)) ** 3, a = (u - 0.5) * 0.5; return [sin(a) * r, 1 + v * (h - 1), cos(a) * r]; }, 2, near(b, max(4, round(h / 2.4)), 5), '#2f4a80|19', { pu: 2, pv: h, fu: 1, fv: max(2, round(h / 8)) })); // prettier-ignore
          if (s < 6) ring(6, (x, z) => b.bar([x * 1.5, h - 0.2, z * 1.5], [x * 1.4, h + 1.8, z * 1.4], 0.16, '#c9a13a|9'));
        });
      },
    ],
    // the crown of docks, the arms
    [
      6,
      9,
      (b, s) =>
        b.at(TX, 0, -1.5, 0, () => {
          b.lathe(
            0,
            30,
            0,
            [
              [1.6, 0],
              [4.4, 1.6],
              [5.0, 2.4],
              [5.0, 3.6],
              [4.2, 4.3],
              [0, 4.5],
            ],
            28,
            WHITE,
            { flat: false },
          );
          if (s > 6) { b.lathe(0, 32.45, 0, [[5.06, 0], [5.06, 1.05]], 28, '#2f4a80|19|1.2', { flat: false }); torus(b, 5.05, 0.1, 33.7, LIGHTB, 30, 4); } // prettier-ignore
          for (const [y, a, L, k] of [
            [24.6, H + 0.1, 9, 6],
            [16.2, H - 0.25, 7.6, 7],
            [20.4, -2.0, 5.4, 8],
          ]) {
            if (s < k) continue;
            b.at(0, y, 0, a, () => {
              b.box(0, -0.3, L / 2 + 0.6, 1.1, 0.9, L, '#c4c4d0|18|1.1');
              b.box(0, 0.6, L / 2 + 0.6, 1.25, 0.12, L, WHITE);
              b.bar([0, -3, 1.4], [0, -0.3, L * 0.7], 0.4, STEELW);
              torus(b, 1.6, 0.2, 0, STEELW, 14, 5, { fu: 8 });
              if (s < 9) return;
              // a freighter lies at the arm, its nose outwards
              b.at(0, 1.9, L * 0.5 + (y > 24 ? 1 : -0.6), 0, () => {
                const q = y > 24 ? 1.25 : 0.9;
                loft(b, [oct(1.6 * q, 1.3 * q, 0.4 * q, 0), oct(2.2 * q, 1.7 * q, 0.5 * q, 1.2 * q), oct(2.2 * q, 1.7 * q, 0.5 * q, 6.4 * q), oct(1.2 * q, 0.9 * q, 0.3 * q, 8.6 * q)].map((l) => l.map(([x, v, z]) => [x, -z * 1 + 0.4, v - 3.8 * q])), y > 24 ? C1 : WHITE, { bot: 1 }); // prettier-ignore
                for (let i = 0; i < 3; i++) b.box(0, -0.55 * q, (-1.9 + i * 1.9) * q, 2.5 * q, 1.9 * q, 0.3, '#4a5058|30');
                b.box(0, 1.1 * q, 2.6 * q, 1.0 * q, 0.6 * q, 1.4 * q, '#2f4a80|18|1.2', { in: 0.15 });
                two((e) =>
                  b.at(
                    e * 0.7 * q,
                    0.3,
                    -4.2 * q,
                    0,
                    () =>
                      b.lathe(
                        0,
                        0,
                        0,
                        [
                          [0.5 * q, -0.4],
                          [0.3 * q, 0.5],
                        ],
                        9,
                        IRON,
                        { flat: false },
                      ),
                    H,
                  ),
                );
              });
            });
          }
          if (s > 7) { b.cyl(0, 34.4, 0, 0.9, 0.5, 2.2, 10, WHITE); b.at(0, 36.2, 0, 0, () => ring(3, (x, z, a) => b.at(x * 1.3, 0, z * 1.3, a, () => b.lathe(0, 0, 0, [[0.1, -0.15], [0.8, 0.35], [0.76, 0.35], [0, 0.0]], 12, '#e0dfe8|9', { flat: false }), 0.8))); } // prettier-ignore
          if (s > 8) { b.bar([0, 36, 0], [0, 40, 0], 0.2, STEELW); b.box(0, 39.7, 0, 0.4, 0.4, 0.4, RED); } // prettier-ignore
        }),
    ],
    // the halls behind, ships on the pads
    [
      5,
      9,
      (b, s) => {
        for (let i = 0; i < 3; i++) {
          const x = 1.6 + i * 4.7,
            on = s - i * 0.6 > 6;
          b.at(x, 0.1, -6.6, 0, () => {
            if (!on) return void [-2, 0, 2].forEach((z) => tube(b, Array.from({ length: 7 }, (_, j) => [-cos((j / 6) * PI) * 2.1, sin((j / 6) * PI) * 3.0, z]), 0.16, 4, '#c9a13a|9', { n: 9, fv: 4, fu: 3 })); // prettier-ignore
            surf(b, (u, v) => { const q = (1 - v) * PI; return [cos(q) * -2.2, sin(q) * 3.1, 2.5 - u * 5.2]; }, 1, 10, i % 2 ? '#d5d4df|24|0.8' : WHITE, { fu: 1, fv: 5, both: 1 }); // prettier-ignore
            const D = Array.from({ length: near(b, 11, 6) }, (_, j) => { const q = (j / near(b, 10, 5)) * PI; return [cos(q) * 2.1, sin(q) * 3.0, 0]; }); // prettier-ignore
            b.at(0, 0, 2.2, 0, () => b.poly(D, '#3a4152|30'));
            b.at(0, 0, 2.25, 0, () => b.plate(0, 0, 2.6, 1.9, s > 8 ? LIGHTW : '#1f242c|30', 0.03));
            b.at(0, 0, -2.6, PI, () => b.poly(D, '#8b8b96|30'));
          });
        }
        if (s < 8) return;
        b.at(3.6, 0.6, 4.2, 0, () => liner(b, 13));
        // a tower of girders with a bridge to the ship
        mastOf(b, 6.6, 0.4, 6.6, 0.55, 0.55, 11, 8, '#c4c4d0|9');
        b.bar([6.4, 8.4, 6.4], [4.6, 8.4, 5.1], 0.5, WHITE);
        if (s < 9) return;
        b.at(11, 0.6, 1.6, 0.6, () => liner(b, 9.4, C2, WHITE));
        for (let i = 0; i < near(b, 9, 3); i++)
          b.box(
            -3.4 + (i % 3) * 0.95,
            0.16 + (i > 5 ? 0.75 : 0),
            7.4 + (i % 2) * 0.9,
            0.85,
            0.75,
            0.8,
            ['#c0563a|24', C1, '#d9a531|24', '#4a7f7c|24'][i % 4],
          );
        b.at(-13, 0.1, 6.6, 0, () => { b.box(0, 0, 0, 3.0, 1.6, 3.4, '#2f4a80|16'); b.box(0, 1.6, 0, 3.6, 0.2, 4.0, WHITE); }); // prettier-ignore
        for (let i = 0; i < near(b, 10, 4); i++) b.box(-10 + i * near(b, 1.2, 4), 0.14, 9.3, 0.5, 0.06, 0.16, LIGHTB, { f: 't' });
      },
    ],
  ],
  lamps: () => [[TX, 33, 4, 4.4], [3.6, 2, 7.6, 2], [11, 2, 5, 2], [6, 3, -3.6, 2.4], [TX, 2.4, 4.6, 2.2], [TX, 39.8, -1.5, 2]], // prettier-ignore
  flags: [[2.6, -13.8, 8.8, 2.4, 1.6], [2.6, 14, 8.8, 2.4, 1.6]], // prettier-ignore
});

// ================================================================ The Sun Mirror. 18 x 18 x 30: a bowl of golden tiles on a turning ring; it gives the fields a second sun
add('sunmirror', {
  reach: [21, 21], // the bowl hangs over
  full: 29,
  tops: [0, 0, 1, 3, 8, 14, 20, 26, 28, 29],
  crane: [[-6.6, -6, 0.2, 0.8, 'gw_towercrane', 1.5, 3, 8], [6.8, -5.4, 0.2, -0.8, 'gw_derrick', 1.1, 2, 6]], // prettier-ignore
  yard: SITE(18, 18),
  parts: [
    [
      2,
      5,
      (b, s) => {
        plate(b, 18.2, 18.2, '#c5bfae|23|0.6', 0.14);
        b.lathe(
          0,
          0.1,
          0,
          [
            [6.4, 0],
            [6.4, 0.5],
            [5.6, 0.5],
            [5.6, 0.1],
          ],
          36,
          CONC,
          { flat: false },
        );
        if (s < 3) return;
        torus(b, 6.0, 0.14, 0.72, '#c9cfd2|9', 40, 4);
        // the carriage
        for (let i = 0; i < 6; i++) b.at(0, 0, 0, (i / 6) * 2 * PI, () => { b.box(0, 0.6, 6.0, 1.3, 0.7, 0.9, i % 2 ? '#c9a13a|30' : '#8b8f94|30'); b.bar([0, 1.1, 6], [0, 1.6, 0], 0.55, WHITE); }); // prettier-ignore
        b.cyl(0, 0.2, 0, 2.2, 1.9, 2.2, 14, WHITE);
        if (s < 4) return;
        // the fork that carries the bowl
        const h = s < 5 ? 0.55 : 1;
        two((k) => {
          limb(b, [k * 3.2, 1.2, -1.6], [k * (3.2 + 0.9 * h), 1.2 + 13.4 * h, -1.6], [1.6, 2.6], [1.0, 1.5], WHITE, { cut: 0.3 });
          limb(b, [k * 3.4, 1.2, 3.6], [k * (3.4 + 0.6 * h), 1.2 + 12.2 * h, 3.6 - 4.6 * h], [0.7, 0.7], [0.5, 0.5], STEELW);
          limb(b, [k * 3.4, 1.2, -5.2], [k * (3.4 + 0.6 * h), 1.2 + 12.2 * h, -5.2 + 3.2 * h], [0.7, 0.7], [0.5, 0.5], STEELW);
        });
        b.bar([-3.8, 4.4, -1.6], [3.8, 4.4, -1.6], 0.6, '#c9a13a|9');
        if (s > 4) two((k) => b.at(k * 4.1, 14.8, -1.6, 0, () => b.at(0, 0, 0, 0, () => b.lathe(0, -0.8, 0, [[1.2, 0], [1.3, 0.3], [1.3, 1.3], [1.2, 1.6], [0, 1.6]], 12, '#c9a13a|30', { flat: false }), 0, H))); // prettier-ignore
      },
    ],
    // the bowl: ribs, then ring by ring its tiles
    [
      6,
      9,
      (b, s) =>
        b.at(0, 15.6, -0.6, 0, () => {
          // the axis of the bowl is y; it leans to the front
          const Rm = 10.2,
            Y = (r) => (r * r) / 26,
            K = near(b, 12, 6);
          for (let i = 0; i < K; i++) b.at(0, 0, 0, (i / K) * 2 * PI, () => tube(b, [0, 0.3, 0.6, 1].map((v) => [0, Y(v * Rm) - 0.55 - (1 - v) * 0.9, v * Rm]), 0.2, 4, WHITE, { n: 5, fv: 3, fu: 3 })); // prettier-ignore
          for (const r of near(b, [3.4, 6.8, 10.1], [5, 10.1])) torus(b, r, 0.18, Y(r) - 0.5, STEELW, 28, 5);
          b.lathe(0, -2.2, 0, [[0.6, 0], [1.6, 0.5], [1.5, 1.6]], 12, '#c9a13a|30', { flat: false });
          if (s < 7) return;
          const a = near(b, 1.42, 2.6), // side of a tile
            to = [0, 0, 0, 0, 0, 0, 0, 5.6, 9.6, 9.6][s];
          for (let q = -6; q <= 6; q++)
            for (let p = -6; p <= 6; p++) {
              const x = a * 1.5 * q,
                z = a * Math.sqrt(3) * (p + q / 2),
                r = Math.hypot(x, z);
              if (r > to) continue;
              const pts = Array.from({ length: 6 }, (_, i) => { const e = -(i / 6) * 2 * PI + H, X = x + cos(e) * a * 0.95, Z = z + sin(e) * a * 0.95; return [X, Y(Math.hypot(X, Z)), Z]; }), // prettier-ignore
                m = (q * 5 + p * 3 + 60) % 7;
              b.poly(pts, m === 0 ? '#ffe9a8|21' : m < 4 ? '#e8bd55|16|0.4' : '#f0d68c|30');
              b.poly([...pts].reverse(), '#b9b4a4|30');
            }
          if (s < 9) return;
          // the eye that gathers the light, and petals round the rim
          for (let i = 0; i < 3; i++) b.at(0, 0, 0, i * 2.094, () => b.bar([0, Y(9), 9], [0, 8.4, 0.6], 0.2, WHITE));
          ball(b, 0, 8.6, 0, 1.15, '#ffd66b|21', 14);
          torus(b, 1.6, 0.16, 8.6, GOLDH, 18, 5);
          for (let i = 0; i < near(b, 18, 12); i++) b.at(0, 0, 0, (i / near(b, 18, 12)) * 2 * PI, () => { const p = [[-0.95, Y(10), 10], [0.95, Y(10), 10], [0, Y(11) + 0.3, 11.1]]; b.poly(p, GOLDH); b.poly([...p].reverse(), GOLDH); }); // prettier-ignore
        }, 0.72), // prettier-ignore
    ],
    // the first fields it makes warm
    [
      8,
      9,
      (b, s) => {
        for (const [x, z, k] of [
          [-7.4, 5.6, 0],
          [7.4, 5.6, 1],
          [0, 7.9, 2],
          [-7.7, -1.5, 3],
          [7.7, -1.5, 1],
        ]) {
          // prettier-ignore
          if (s < 9 && k > 1) continue;
          const w = k === 2 ? 5 : 2.6,
            d = k === 2 ? 1.7 : 4;
          b.box(x, 0.1, z, w, 0.35, d, '#8d8470|23');
          b.box(x, 0.4, z, w - 0.3, 0.1, d - 0.3, '#5a4330|8', { f: 't' });
          const n = near(b, 5, 2);
          for (let i = 0; i < n; i++)
            b.box(
              x + ((i + 0.5) / n - 0.5) * (w - 0.4),
              0.45,
              z,
              ((w - 0.4) / n) * 0.62,
              0.45 + (i % 2) * 0.12,
              d - 0.5,
              ['#d9b044|7', '#7fa03e|7', '#d8604a|7', '#c9c04a|7'][(k + (i >> 1)) % 4],
              { in: 0.06 },
            );
        }
        if (s < 9) return;
        b.at(-3.4, 0.14, 7.6, 0, () => { b.box(-1.4, 0, 0, 1.4, 1.5, 1.6, '#e8e4d8|17|1.4'); b.box(-1.4, 1.5, 0, 1.7, 0.14, 1.9, SOLAR); }); // prettier-ignore
      },
    ],
  ],
  lamps: () => [[0, 22, 5.2, 6], [0, 2, 7, 1.8], [-4.4, 14.8, -1, 1.4], [4.4, 14.8, -1, 1.4]], // prettier-ignore
  flags: [[2.6, -8.4, 8.4, 2.4, 1.4], [2.6, 8.4, 8.4, 2.4, 1.4]], // prettier-ignore
});

// ================================================================ The Colony Ship. Five parts from five regions, each in its yard of 14 x 12 x 18. All are round, 4 to the rim, so that they stand one on another
const SR = 4; // radius where two parts meet
const collar = (b, y, m = GOLDH) => b.lathe(0, y, 0, [[SR, 0], [SR + 0.18, 0.12], [SR + 0.18, 0.4], [SR, 0.52]], 28, m, { flat: false }); // prettier-ignore
// where the next part will stand
const deck = (b, y) => { b.lathe(0, y, 0, [[SR - 0.02, 0], [2.6, 0.02], [2.6, 0.14], [2.2, 0.14], [2.2, 0.02], [0, 0.03]], 24, '#4a5160|30', { flat: false }); ring(near(b, 8, 4), (x, z) => b.box(x * 3.2, y, z * 3.2, 0.3, 0.14, 0.3, GOLDH)); }; // prettier-ignore
// parts draw from y = 0 up to their height; k 0 bare ribs, 1 half clad, 2 whole
let rise = 1; // how much of the ribs stands
const skeleton = (b, h, R0 = () => SR, n = 12) => {
  const R = (v) => R0(v * rise);
  h *= rise;
  for (let i = 0; i < near(b, n, 7); i++) { const a = (i / near(b, n, 7)) * 2 * PI; tube(b, [0, 0.25, 0.5, 0.75, 1].map((v) => [sin(a) * R(v), v * h, cos(a) * R(v)]), 0.13, 4, '#c9a13a|9', { n: 5, fv: 3, fu: 3 }); } // prettier-ignore
  for (let i = 0; i <= near(b, 4, 2); i++) { const v = i / near(b, 4, 2); torus(b, max(0.3, R(v)), 0.16, v * h, STEELW, 24, 4); } // prettier-ignore
};
const PARTS = {
  // the stern: tanks, a frame, five bells
  drive: [11, (b, k) => {
    if (k < 1) { skeleton(b, 11, (v) => SR * (0.55 + 0.45 * v)); b.cyl(0, 3, 0, 1.2, 1.2, 6, 10, STEELW); return; } // prettier-ignore
    const bell = (x, z, r, h) => { b.lathe(x, 0, z, [[r, 0], [r * 0.86, h * 0.3], [r * 0.42, h * 0.8], [r * 0.5, h]], 16, '#6a5a50|9', { flat: false, soft: 1 }); surf(b, (u, v) => { const a = -u * 2 * PI, q = r * (0.97 - 0.5 * v); return [x + sin(a) * q, 0.02 + v * h * 0.6, z + cos(a) * q]; }, 12, 1, k > 1 ? '#7fb4ff|21' : IRON, { fu: 6 }); }; // prettier-ignore
    bell(0, 0, 1.55, 3.6);
    if (k > 1) ring(4, (x, z) => bell(x * 2.7, z * 2.7, 1.0, 2.8), PI / 4);
    b.lathe(0, 3.0, 0, [[1.4, 0], [3.7, 0.5], [3.7, 1.2], [2.0, 1.5]], 24, WHITE, { flat: false });
    ring(near(b, 6, 6), (x, z, a, i) => ball(b, x * 2.45, 6.2, z * 2.45, 1.45, i % 2 ? '#d9d6e0|30' : GOLDH, 12));
    b.cyl(0, 4.4, 0, 1.3, 1.3, 5, 10, IRON);
    ring(6, (x, z) => b.bar([x * 3.5, 3.9, z * 3.5], [x * 3.85, 9, z * 3.85], 0.26, STEELW), PI / 6);
    b.lathe(0, 8.4, 0, [[2.0, 0], [SR, 0.8], [SR, 2.1], [3.7, 2.1]], 28, WHITE, { flat: false });
    collar(b, 10.45);
    deck(b, 10.6);
    // fins that shed the heat
    if (k > 1) for (let i = 0; i < 4; i++) b.at(0, 0, 0, i * H, () => { const p = [[0, 4.2, 3.6], [0, 5.0, 6.4], [0, 9.0, 6.0], [0, 9.8, 3.9]]; b.poly(p, '#a8432f|24'); b.poly([...p].reverse(), '#a8432f|24'); b.bar(p[1], p[2], 0.16, LIGHT); }); // prettier-ignore
  }],
  // the sleepers: rows of small lit berths, blue as ice
  sleep: [8, (b, k) => {
    if (k < 1) return skeleton(b, 8);
    b.cyl(0, 0.1, 0, 3.0, 3.0, 7.7, 20, '#23304a|30', { flat: false });
    const rows = near(b, b.eco ? 4 : 5, 3), n = near(b, b.eco ? 11 : 16, 9), top = k > 1 ? rows : Math.ceil(rows / 2); // prettier-ignore
    for (let j = 0; j < top; j++)
      for (let i = 0; i < n; i++)
        b.at(0, 0.95 + ((j + 0.5) / rows) * 6.2, 0, ((i + (j % 2) / 2) / n) * 2 * PI, () => {
          const r = near(b, b.eco ? 0.95 : 0.72, 1.2);
          b.at(0, 0, 3.0, 0, () => { b.lathe(0, 0, 0, [[r, 0], [r, 0.75], [r * 0.7, 0.95]], 6, '#e4e8f0|30', {}); b.lathe(0, 0.95, 0, [[r * 0.7, 0], [0, 0.08]], 6, (i * 7 + j * 3) % 5 ? '#9fd4ff|21' : '#ffe2ae|21', {}); }, H); // prettier-ignore
        });
    collar(b, -0.02);
    collar(b, 7.45);
    if (k > 1) torus(b, 4.05, 0.14, 7.0, LIGHT, 32, 4);
  }],
  // the great hull: long plates, a belt of windows, holds with their doors open
  hull: [12, (b, k) => {
    if (k < 1) return skeleton(b, 12, (v) => SR + 0.5 * sin(v * PI));
    const R = (v) => SR + 0.55 * sin(v * PI) ** 0.6,
      gap = (i) => (k > 1 ? false : i % 8 > 4);
    surf(b, (u, v) => [sin(u * 2 * PI) * R(v), v * 12, cos(u * 2 * PI) * R(v)], 32, 6, WHITE, { pu: 16, pv: 8, fu: 16, fv: 3, no: b.far ? (i) => gap(i * 2) : gap }); // prettier-ignore
    if (k < 2) skeleton(b, 12, (v) => R(v) - 0.25);
    surf(b, (u, v) => [sin(u * 2 * PI) * (R(0.74) + 0.04), 8.3 + v * 1.1, cos(u * 2 * PI) * (R(0.74) + 0.04)], 32, 1, '#2f4a80|18', { pu: 44, pv: 1, fu: 16, no: gap });
    if (k > 1) {
      for (let i = 0; i < 3; i++) b.at(0, 0, 0, (i / 3) * 2 * PI, () => {
        // the shield of the realm on every side, and doors
        b.at(0, 4.6, R(0.4) + 0.05, 0, () => { b.box(0, -2.4, -0.25, 3.0, 4.8, 0.5, '#c4c9d2|30', { in: 0.1 }); b.plate(0, -1.8, 2.0, 3.6, C1, 0.27); b.plate(0, -0.35, 2.0, 0.6, C2, 0.29); }); // prettier-ignore
        b.at(0, 0, 0, PI / 3, () => { b.box(0, 1.2, R(0.3), 1.0, 9.6, 0.5, '#8b92a0|30'); for (let j = 0; j < near(b, 5, 2); j++) b.box(0, 2 + j * near(b, 1.9, 5), R(0.3) + 0.3, 0.6, 0.16, 0.12, AMBER); }); // prettier-ignore
      }); // prettier-ignore
    }
    collar(b, -0.02);
    collar(b, 11.5);
    deck(b, 11.7);
  }],
  // life: gardens under glass, a wheel that turns round them and gives them weight
  life: [9, (b, k) => {
    if (k < 1) { skeleton(b, 9, (v) => SR - 0.9 * sin(v * PI)); return; } // prettier-ignore
    for (let j = 0; j < 3; j++) {
      const y = 0.6 + j * 2.6;
      b.lathe(0, y, 0, [[3.5, -0.2], [3.7, 0], [3.7, 0.3], [0, 0.32]], 24, WHITE, { flat: false });
      b.lathe(0, y + 0.32, 0, [[3.5, 0], [0, 0.1]], 16, '#5a7d3a|8', { flat: false });
      for (let i = 0; i < near(b, 9, 4); i++) { const a = i * 2.4 + j, r = 1.4 + (i % 3) * 0.8; tuft(b, sin(a) * r, y + 0.3, cos(a) * r, 0.62 + (i % 2) * 0.3, i); } // prettier-ignore
    }
    b.cyl(0, 0, 0, 0.6, 0.6, 9, 8, LIGHTW, { cap: 0 });
    for (let i = 0; i < near(b, 12, 6); i++) { const a = (i / near(b, 12, 6)) * 2 * PI; b.bar([sin(a) * 3.75, 0.3, cos(a) * 3.75], [sin(a) * 3.75, 8.6, cos(a) * 3.75], 0.16, GOLDH); } // prettier-ignore
    collar(b, -0.02);
    collar(b, 8.45);
    deck(b, 8.5);
    if (k > 1) {
      torus(b, 5.75, 0.62, 4.6, WHITE, 40, 8, { high: 1.5, pu: 30, pv: 4 });
      torus(b, 6.32, 0.1, 4.6, LIGHT, 40, 4);
      for (let i = 0; i < 6; i++) b.at(0, 4.6, 0, (i / 6) * 2 * PI + 0.26, () => b.box(0, -0.25, 4.5, 0.5, 0.5, 1.7, STEELW));
    }
  }],
  // the map: the bridge and the star chart in its glass, the nose of the ship
  map: [9.6, (b, k) => {
    const R = (v) => SR * (1 - v ** 2.4) ** 0.62;
    if (k < 1) return skeleton(b, 9.2, (v) => max(0.4, R(v * 0.98)));
    const e = k > 1 ? 1 : 0.45;
    surf(b, (u, v) => { const q = v * e * 0.995; return [sin(u * 2 * PI) * R(q), q * 9.2, cos(u * 2 * PI) * R(q)]; }, 28, near(b, 9, 4), WHITE, { pu: 14, pv: 7 * e, fu: 14, fv: 4 }); // prettier-ignore
    if (k < 2) skeleton(b, 9.2, (v) => max(0.3, R(v * 0.98) - 0.2));
    collar(b, -0.02);
    if (k < 2) return;
    // two belts of glass: the bridge looks ahead, the chart room to all sides
    for (const [y0, y1, m] of [[2.2, 3.5, '#2f4a80|19'], [5.6, 6.4, '#2f4a80|18']]) surf(b, (u, v) => { const y = y0 + (y1 - y0) * v, r = R(y / 9.2) + 0.06; return [sin(u * 2 * PI) * r, y, cos(u * 2 * PI) * r]; }, 28, 1, m, { pu: 36, pv: 1, fu: 14 }); // prettier-ignore
    // an open globe of stars on the brow
    b.at(0, 4.6, 3.5, 0, () => { b.lathe(0, 0, 0, [[1.35, -0.6], [1.35, 0.3], [1.05, 0.4]], 14, GOLDH, { flat: false }); ball(b, 0, 0.4, 0, 1.0, '#a9b8ff|21', 12, { high: 0.7 }); }, 1.2); // prettier-ignore
    two((s) => b.at(s * 3.7, 1.5, -0.8, 0, () => { b.bar([0, 0, 0], [s * 1.3, 1.0, 0], 0.24, STEELW); b.at(s * 1.5, 1.2, 0, 0, () => b.lathe(0, 0, 0, [[0.1, -0.2], [1.1, 0.45], [1.05, 0.45], [0, 0.0]], 14, '#e0dfe8|9', { flat: false }), 0.5, -s * 0.6); })); // prettier-ignore
    b.cyl(0, 9.1, 0, 0.14, 0.05, 0.6, 6, RED);
  }],
}; // prettier-ignore
export const SHIP_PARTS = Object.fromEntries(['hull', 'life', 'sleep', 'drive', 'map'].map((k) => [k, 'ship_' + k]));
const ORDER = ['drive', 'sleep', 'hull', 'life', 'map'];
const pure = (name, fn, cap) => {
  const make = (far) => { const b = new Big(far, name.length * 7, 0); fn(b); return b.list(far ? cap : 1e9); }; // prettier-ignore
  G[name] = () => make(false);
  G[name + '_far'] = () => make(true);
};
for (const k of ORDER) pure('gw_part_' + k, (b) => PARTS[k][1](b, 2), 420);
export const SHIP_HIGH = ORDER.reduce((a, k) => a + PARTS[k][0], 0);
export function ship_stack(at, x = 0, y = 0, z = 0, turn = 0) {
  for (const k of ORDER) {
    at('gw_part_' + k, x, y, z, turn);
    y += PARTS[k][0];
  }
}
// a small ship of all five parts for the yards of the kings, who build theirs in one place
const whole = (b, n) => ORDER.slice(0, n).reduce((y, k) => (b.at(0, y, 0, 0, () => PARTS[k][1](b, 2)), y + PARTS[k][0]), 0);
// the yard: a pit with rails, two towers with arms that open when the part is done, small machines
function yard(id, tint, fill, h, more = {}) {
  add(id, {
    ground: [14, 12],
    full: 18.4,
    tops: [0, 0, 0.8, 7, 12, 15, 17, 18, 18, 18.4],
    crane: [[-5.8, -4.6, 0.2, 0.9, 'gw_towercrane', 1.15, 2, 8]],
    yard: SITE(14, 12),
    parts: [
      [
        2,
        5,
        (b, s) => {
          plate(b, 14.2, 12.2, '#96959f|23|0.6', 0.16);
          b.lathe(
            0,
            0.12,
            0,
            [
              [5.2, 0],
              [5.0, 0.55],
              [4.3, 0.6],
              [4.2, 0.3],
              [0, 0.28],
            ],
            28,
            '#8b8b96|23',
            { flat: false },
          );
          if (s < 3) return;
          torus(b, 4.75, 0.1, 0.72, tint, 32, 4);
          ring(4, (x, z, a) => b.at(x * 3.4, 0.4, z * 3.4, a, () => limb(b, [0, 0, 0.6], [0, 1.3, 0], [0.9, 0.9], [0.6, 0.5], '#c9a13a|30')), PI / 4);
          const H1 = [0, 0, 0, 6.6, 12, 16][s];
          for (const k of [-1, 1]) {
            mastOf(b, k * 6.1, 0.16, -1.2, 0.6, 0.6, H1, round(H1 / 1.4), k > 0 ? '#dcdce4|9' : '#c9a13a|9');
            if (s > 4) { b.box(k * 6.1, H1 + 0.1, -1.2, 1.7, 0.3, 1.7, WHITE); b.box(k * 6.1, H1 + 0.4, -1.2, 0.8, 0.7, 0.8, DEEP); b.box(k * 6.1, 1.2, -1.2, 0.9, 1.4, 0.9, C1); } // prettier-ignore
          }
        },
      ],
      [5, 8, (b, s) => b.at(0, 1.6, 0, 0, () => { rise = s < 6 ? 0.62 : 1; fill(b, s < 7 ? 0 : s - 6, s); rise = 1; })], // prettier-ignore
      [
        6,
        9,
        (b, s) => {
          // arms to the part; when it is done they swing away
          const L = [0, 0, 0, 0, 0, 0, 3, 2, 2, 1][s],
            top = min(15.6, h + 0.4);
          for (const k of [-1, 1])
            for (const y of near(b, [0.32, 0.62, 0.95], [0.5, 0.95]))
              b.at(k * 6.1, y * top + 0.5, -1.2, s > 8 ? k * 0.7 : 0, () => { b.box(-k * 0.95, 0, 0, 1.5, 0.2, 0.8, WHITE); if (L > 1) b.box(-k * 1.8, 0.02, 0, 0.5, 0.16, 0.5, '#c9a13a|9'); if (!b.far) b.box(-k * 0.95, 0.2, 0.36, 1.5, 0.3, 0.05, STEELW); }); // prettier-ignore
          if (s > 7) { b.at(-5.4, 0.16, 4.4, 0.2, () => { b.box(0, 0, 0, 2.4, 1.7, 1.8, '#e8e8f0|18|1.1'); b.box(0, 1.7, 0, 2.6, 0.14, 2.0, SOLAR); }); b.box(4.9, 0.1, 5.2, 3.6, 0.1, 1.2, tint, { f: 'lrt' }); } // prettier-ignore
          if (s < 9) return;
          two((k) => { b.bar([k * 6.1, 16.9, -1.2], [k * 6.1, 18.4, -1.2], 0.12, STEELW); b.box(k * 6.1, 18.2, -1.2, 0.3, 0.3, 0.3, RED); }); // prettier-ignore
          for (let i = 0; i < near(b, 6, 2); i++)
            b.box(3.4 + (i % 3) * 0.95, 0.16 + (i > 2 ? 0.8 : 0), 4.9, 0.85, 0.75, 0.8, [C2, '#c0563a|24', C1, '#4a7f7c|24'][i % 4]);
          for (let i = 0; i < 5; i++) b.box(-2.6 + i * 1.3, 0.2, 5.6, 0.18, 0.55, 0.18, LIGHTW);
          b.at(-3.0, 0.16, 5.3, 0.6, () => { limb(b, [0, 0.2, 0], [0, 1.1, 0], [0.5, 0.4], [0.7, 0.45], AR); b.box(0, 1.15, 0, 0.34, 0.3, 0.34, AR); b.box(0, 1.25, 0.17, 0.26, 0.09, 0.05, LIGHT); }); // prettier-ignore
        },
      ],
    ],
    lamps: () => [[0, 2, 5.4, 2], [6.1, 17, 0, 2.4], [-6.1, 17, 0, 2.4], [0, h * 0.6 + 1.6, 4.8, 2.6]], // prettier-ignore
    flags: [[2.6, 6.6, 5.4, 2.4, 1.3]],
    ...more,
  });
}
for (const [k, tint] of [['hull', AMBER], ['life', '#9fe06a|21'], ['sleep', '#9fd4ff|21'], ['drive', '#ff8a4c|21'], ['map', LIGHTB]]) yard('ship_' + k, tint, PARTS[k][1], PARTS[k][0] + 1.6); // prettier-ignore
yard('colony', LIGHTB, (b, k, s) => { b.lathe(0, -1.35, 0, [[2.6, 0], [2.2, 0.9], [1.7, 1.0], [1.5, 0.7], [0, 0.6]], 14, CONC, { flat: false }); ring(4, (x, z) => b.bar([x * 2.1, -0.5, z * 2.1], [x * 1.15, 1.1, z * 1.15], 0.22, '#c9a13a|9'), PI / 4); sized(b, 0.31, () => (k < 1 ? skeleton(b, SHIP_HIGH * (s < 6 ? 0.6 : 0.9), (v) => SR * (1 - v * 0.2)) : whole(b, k < 2 ? 3 : 5))); }, SHIP_HIGH * 0.31 + 1.6, { eco: 2 }); // prettier-ignore
