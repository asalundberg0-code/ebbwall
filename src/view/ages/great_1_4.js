// The great works of the gunpowder, industrial and world war ages, and the huge projects of the first four ages, stage by stage. wonders.js draws them; the tools are in kits/great_bits.js.
// GREAT14[id] = {
//   parts: [[from, to, fn(b, s), last?]]   a part shows from stage `from` on; it changes until `to` and then stays, until `last` (9 if not given)
//   tops [stage 0..9], full                how high the scaffolds stand, how high the finished work is
//   sides [[x, z, turn, bays, from, to]]   scaffolds, as in wonders.js · crane [[x, z, y | 'top', turn, shape, size, from, to]]
//   yard [[shape, x, z, turn]]             what lies about while it grows · eco 0..3 leaves small things out
//   lamps(stage), smoke(stage), flags      [x, y, z, strength], [x, y, z, strength], [y, x, z, pole, size] of the finished work
// }
// Stages: 1 pegs (wonders.js draws them), 2 footings, 3 to 8 it grows, 9 finished. Each must be clearly larger than the one before, near and far: test/great_look.mjs.
import { PI, H, IRON, DARK, GOLD, BRASS, GLASS, LAMP, COAL, arc, win, panes, door, row, dome, crown, gableTop, clock, barrel, crate, sack, wheel, lampPost, cannon, tree, chimney, dormer, gear, awning, finial } from '../kits/build_gunpowder.js'; // prettier-ignore
import { vault, stack } from '../kits/build_industrial.js';
import { C1, C2, pond, WATER, FOAM, ROCK, PALE, OAK, LEAD, HEDGE, STONE, TRIM, look, works, sides, wall, shell, plate, footing, arcade, box4, cornice, pilasters, colonnade, pillar, rail, hips, hipFrame, ringRoof, ringFrame, rafters, gabled, ring, statue, hedge, topiary, basin, jet, crag, steel, loco, coach, track, biplane, hole, openings, mastOf } from '../kits/great_bits.js'; // prettier-ignore

const E = look('empire'),
  P = look('plains'),
  I = look('inventors'),
  BRICK = '#a4573f|4|2.4',
  SLATE = '#4d6076|5',
  PAVE = '#b3a88f|4',
  SAND = '#cdb88a|8',
  SOIL = '#6f5a3c|8',
  STEELC = '#6d3f35|9',
  CONC = '#b4b0a4|3',
  MOLTEN = '#ffb040|11',
  WHITE = '#e9ecea|9',
  FLOWERS = ['#c8483a|7', '#e2b23c|7', '#d98ab0|7', '#7a5aa8|7'],
  flip = (k, l) => (k > 0 ? l : [...l].reverse()), // corners of a mirrored shape, so that it still looks outwards
  two = (f) => {
    for (const s of [-1, 1]) f(s);
  };
export const GREAT14 = {};
const add = (id, W) => (GREAT14[id] = works(id, W));

// ================================================================ The Exchange. 16 x 14: a court with arches on two floors, a tower with a clock over the gate
const EX = { w: 15.2, d: 13, cw: 7.6, cd: 5.6, e: 1.85 };
add('exchange', {
  full: 14.4,
  tops: [0, 0, 0.7, 1.9, 3.0, 4.6, 5.8, 7.6, 9, 14],
  sides: [
    [-4.8, 6.65, 0, 2, 0, 5.6],
    [4.8, 6.65, 0, 2, 0, 5.6],
    [0, -6.65, PI, 5, 0, 5.6],
    [-7.75, 0, -H, 4, 0, 5.6],
    [7.75, 0, H, 4, 0, 5.6],
    [0, 7.6, 0, 1, 5.6, 9],
  ],
  crane: [[0, 0, 0, 0.6]],
  parts: [
    // the walls round the court
    [
      2,
      6,
      (b, s) => {
        plate(b, 15.8, 13.8, PAVE);
        if (s === 2) {
          footing(b, EX.w, EX.d, 0.9);
          footing(b, EX.cw + 0.6, EX.cd + 0.6, 0.8, 0.4);
          return;
        }
        const raw = s < 6;
        // first floor: shops behind open arches in front, windows on the other sides
        const h1 = s === 3 ? 1.8 : 2.8;
        sides(b, EX.w, EX.d, (W, q) => {
          const w = q === 'l' || q === 'r' ? W - 0.9 : W;
          if (s === 3) return wall(b, w, 0, h1, 0.45, STONE, { rag: 0.8 });
          if (q === 'f') two((k) => arcade(b, 6, 4, 0, h1, 0.45, STONE, { x: k * 4.6, key: TRIM, ends: 1 }));
          else {
            wall(b, w, 0, h1, 0.45, STONE);
            openings(b, E, w, q === 'b' ? 9 : 7, 0.9, 0.62, 1.25, { raw, a: 1, e: 0.09 });
          }
          b.box(0, 0, 0.05, W + 0.1, 0.4, 0.12, '#a89e8a|4', { f: 'ft' });
        });
        // the shops' back wall, dark enough that the arches look deep
        if (s > 3) b.box(0, 0, 5.1, 15, 2.6, 0.2, '#8d7a5e|3', { f: 'fb' });
        // arches round the court
        sides(b, EX.cw, EX.cd, (W, q) =>
          b.at(0, 0, -0.45, PI, () => {
            const n = q === 'l' || q === 'r' ? 4 : 6;
            if (s === 3) for (let i = 0; i <= n; i++) pillar(b, (i / n - 0.5) * W, 0, 0.2, 0.17, 2, TRIM, 0.6);
            else arcade(b, W, n, 0, h1, 0.4, TRIM, { pier: 0.16 });
          }),
        );
        if (s === 3) return;
        // floors over the shops
        b.sweep(box4((EX.w + EX.cw) / 2, (EX.d + EX.cd) / 2), [[EX.e, 2.8], [-EX.e, 2.8]], s < 6 ? PALE : PAVE, { loop: 1 }); // prettier-ignore
        if (s === 4) return;
        const h2 = s === 5 ? 1.5 : 2.6;
        sides(b, EX.w, EX.d, (W, q) => {
          const w = q === 'l' || q === 'r' ? W - 0.9 : W,
            n = q === 'f' || q === 'b' ? 11 : 9;
          wall(b, w, 2.8, h2, 0.45, BRICK, { rag: raw ? 0.6 : 0 });
          b.box(0, 2.72, 0.05, W + 0.1, 0.18, 0.16, TRIM, { f: 'ftu' });
          if (s > 5) {
            openings(b, E, w - 0.6, n, 3.35, 0.6, 1.35, { a: 0, hood: 2, e: 0.08, no: (i) => q === 'f' && i > 3 && i < 7 });
            pilasters(b, W, n, 2.9, 2.45, TRIM, 0.2);
          } else openings(b, E, w - 0.6, n, 3.35, 0.55, 0.7, { raw: 1 });
        });
        sides(b, EX.cw, EX.cd, (W, q) =>
          b.at(0, 0, -0.45, PI, () => {
            wall(b, W, 2.8, h2, 0.35, '#d9cba9|3', { rag: raw ? 0.5 : 0 });
            if (s > 5) openings(b, E, W, q === 'l' || q === 'r' ? 4 : 6, 3.3, 0.5, 1.2, { a: 1 });
          }),
        );
        if (s > 5) cornice(b, EX.w, EX.d, 5.3, 0.9);
      },
    ],
    [7, 7, (b) => ringFrame(b, (EX.w + EX.cw) / 2, (EX.d + EX.cd) / 2, EX.e, 5.6, 2), 7],
    [
      8,
      8,
      (b) => {
        ringRoof(b, (EX.w + EX.cw) / 2, (EX.d + EX.cd) / 2, EX.e, 5.7, 2, SLATE);
        if (b.far) return;
        sides(b, EX.w, EX.d, (W, q) => {
          for (let i = -2; i <= 2; i++) if (q !== 'f' || i) dormer(b, E, i * 2.4, 6.0, -0.35, 0.72, 0.85, { d: 0.9, wall: TRIM, m: SLATE });
        });
        for (const [x, z] of [[-5.7, -3], [5.7, -3], [-5.7, 3], [5.7, 3]]) chimney(b, x, 6.8, z, 1.7, { pots: 2, w: 0.42, d: 0.7 }); // prettier-ignore
      },
    ],
    // the gate tower
    [
      3,
      9,
      (b, s) =>
        b.at(0, 0, 5.3, 0, () => {
          const w = 3.3,
            h = [0, 0, 0, 1.9, 3.4, 4.9, 6.6, 8.4, 9.6, 9.6][s];
          if (s < 4) {
            two((k) => b.box(k * 1.25, 0, 0, 0.8, h, 3.1, STONE));
            return;
          }
          // a way right through
          for (const z of [1.55, -1.1]) b.at(0, 0, z, 0, () => arcade(b, w, 1, 0, 3.4, 0.45, STONE, { pier: 0.75, head: 0.55, key: TRIM }));
          two((k) => b.box(k * 1.42, 0, 0, 0.46, 3.4, 2.2, STONE, { f: 'lr' }));
          two((k) => pillar(b, k * 1.35, 0, 1.75, 0.19, 3.3));
          b.box(0, 3.3, 1.72, 3.5, 0.3, 0.6, TRIM);
          if (s < 5) return;
          shell(b, w, 3.1, 3.4, h - 3.4, 0.5, BRICK, { rag: s < 8 ? 0.7 : 0 });
          if (!b.far)
            for (const [x, z] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) b.box((x * (w - 0.1)) / 2, 3.4, (z * 3) / 2, 0.42, h - 3.9, 0.42, TRIM, { f: 'fblr' }); // prettier-ignore
          sides(b, w, 3.1, () => {
            win(b, E, 0, 3.95, 0.9, s < 6 ? 0.8 : 1.6, { a: 1, hood: 1, e: 0.12 });
            if (s > 6) clock(b, 7.5, 0.78, 0.04);
          });
          if (s < 8) return;
          cornice(b, w, 3.1, 9.3, 0.9);
          if (s === 8) {
            mastOf(b, 0, 9.6, 0, 0.9, 0.7, 1.9, 2, PALE);
            hipFrame(b, 2.6, 2.4, 11.4, [[0, 0], [1.1, 1.2]], { step: 1 }); // prettier-ignore
            return;
          }
          b.lathe(0, 9.7, 0, [[1.9, 0], [1.72, 0.3], [1.25, 0.65]], 8, LEAD, { flat: true }); // prettier-ignore
          ring(8, (x, z, q) => pillar(b, x * 1.0, 10.2, z * 1.0, 0.1, 1.5), PI / 8);
          b.lathe(0, 11.7, 0, [[1.3, 0], [1.3, 0.16], [1.12, 0.2], [0.98, 0.65], [0.6, 1.15], [0.16, 1.5], [0.12, 1.9]], 8, '#5f9484|9', { flat: false, soft: 1 }); // prettier-ignore
          b.lathe(0, 10.35, 0, [[0.1, 0.9], [0.42, 0.15], [0.55, 0]].reverse(), 8, BRASS, { flat: false }); // prettier-ignore
          // a golden ship turns in the wind
          b.bar([0, 13.4, 0], [0, 14.4, 0], 0.07, GOLD);
          b.slab([[-0.5, 14], [0.42, 14], [0.62, 14.22], [0.1, 14.16], [0.1, 14.6], [-0.3, 14.2], [-0.62, 14.24]], -0.04, 0.04, GOLD); // prettier-ignore
        }),
    ],
    // the life of the court
    [
      9,
      9,
      (b) => {
        for (let i = 0; i < 4; i++) awning(b, E, (i < 2 ? -1 : 1) * (3.1 + (i % 2) * 3), 2.35, 1.25, 7.15 - 6.5, { m: i % 2 ? C2 : C1 });
        if (b.far) return;
        b.at(0, 0.14, 0, 0, () => {
          b.lathe(0, 0, 0, [[1.0, 0], [1.0, 0.16], [0.6, 0.18], [0.6, 0.36]], 8, STONE, { flat: true }); // prettier-ignore
          statue(b, 0, 0.36, 0, 1.25, GOLD, 0, 1);
          for (const [x, z, k] of [
            [-2.4, -1.2, 0],
            [2.3, -1.3, 1],
            [-2.3, 1.2, 1],
            [2.4, 1.3, 0],
          ]) {
            // prettier-ignore
            two((q) => b.bar([x + q * 0.6, 0, z], [x + q * 0.6, 1.25, z], 0.07, OAK));
            b.at(x, 0, z, 0, () => {
              hips(b, 1.7, 1.2, 1.2, [[0, 0], [0.58, 0.45]], k ? C1 : C2); // prettier-ignore
              b.box(0, 0, 0, 1.3, 0.5, 0.6, '#8f7150|1');
              for (let i = 0; i < 3; i++) sack(b, -0.4 + i * 0.4, 0.5, 0, 0.13);
            });
          }
          barrel(b, -3.2, 0, 2.1);
          crate(b, 3.2, 0, 2, 0.4, 0.4);
          crate(b, 3.1, 0.34, 2, 0.3, 0.1);
        });
      },
    ],
  ],
  lamps: () => [[-1.9, 2.4, 7.6, 1.4], [1.9, 2.4, 7.6, 1.4], [0, 10.9, 5.3, 2.2], [-3, 2, 0], [3, 2, 0]], // prettier-ignore
  smoke: () => [[-5.7, 8.8, -3, 0.4], [5.7, 8.8, 3, 0.4]], // prettier-ignore
  flags: [[7.4, -7, 5.9, 1.4, 1.2], [7.4, 7, 5.9, 1.4, 1.2]], // prettier-ignore
});

// ================================================================ Palace of a Hundred Windows. 26 x 16: a long house, two wings and a court of honour behind a golden fence
const SUNW = '#efe3c6|4|1.5',
  MANS = [[0, 0], [0.55, 1.35], [0.75, 1.5], [1.9, 1.95]], // prettier-ignore
  sunWing = (b, s, w, d, n, m, o = {}) => {
    const raw = s < 6,
      h1 = s === 3 ? 1.6 : 2.7,
      h2 = s === 5 ? 1.4 : 2.7;
    const each = (y, h, rag, f) =>
      sides(
        b,
        w,
        d,
        (W, q) => {
          wall(b, q === 'l' || q === 'r' ? W - 0.8 : W, y, h, 0.4, SUNW, { rag });
          f?.(W, q === 'l' || q === 'r' ? m : n, q);
        },
        o.sides,
      );
    each(0, h1, s === 3 ? 0.8 : 0, (W, k) => s > 3 && openings(b, E, W - 0.4, k, 0.55, 0.72, 1.7, { a: 1, raw, e: 0.1 }));
    if (s > 3) sides(b, w, d, (W) => b.box(0, 0, 0.06, W + 0.12, 0.42, 0.14, '#b6ab92|4', { f: 'ft' }), o.sides);
    if (s < 5) return;
    each(2.7, h2, raw ? 0.5 : 0, (W, k) => {
      b.box(0, 2.6, 0.06, W + 0.12, 0.2, 0.16, TRIM, { f: 'ftu' });
      openings(b, E, W - 0.4, k, 3.15, 0.66, raw ? 0.8 : 1.65, { a: 0, raw, hood: 2, e: 0.1 });
      if (!raw) pilasters(b, W, k, 2.8, 2.55, TRIM, 0.2);
    });
    if (s > 5) cornice(b, w, d, 5.3, 0.9);
  };
add('sunpalace', {
  full: 14.6,
  tops: [0, 0, 0.7, 1.8, 2.9, 4.4, 5.8, 7.8, 9, 14],
  sides: [
    [0, -8.0, PI, 9, 0, 5.6],
    [-12.8, 1, -H, 5, 0, 5.6],
    [12.8, 1, H, 5, 0, 5.6],
    [-5.6, -2.4, 0, 2, 0, 5.6],
    [5.6, -2.4, 0, 2, 0, 5.6],
    [0, -1.2, 0, 3, 0, 8],
  ],
  crane: [[-4, 2.6, 0, 2.2], [4.6, 3.6, 0, -2]], // prettier-ignore
  parts: [
    [
      2,
      6,
      (b, s) => {
        plate(b, 25.8, 15.8, SAND, 0.1);
        plate(b, 25.4, 6, PAVE, 0.22, 0, -4.9);
        if (s === 2) {
          b.at(0, 0, -5.1, 0, () => footing(b, 24.6, 5, 0.8));
          two((k) => b.at(k * 10.2, 0, 1.6, 0, () => footing(b, 4.4, 9, 0.7)));
          b.at(0, 0, -4.8, 0, () => footing(b, 7.4, 6.4, 1.1, 0.8));
          return;
        }
        b.at(0, 0.2, -5.1, 0, () => sunWing(b, s, 24.6, 4.8, 17, 3));
        two((k) => b.at(k * 10.2, 0.2, 1.6, 0, () => sunWing(b, s, 4.2, 8.6, 3, 6, { sides: 'flr' })));
      },
    ],
    // the middle: taller, with a square dome
    [
      3,
      9,
      (b, s) =>
        b.at(0, 0.2, -4.8, 0, () => {
          const w = 7.2,
            d = 6.4,
            h = [0, 0, 0, 2, 3.6, 5.6, 7.6, 7.6, 7.6, 7.6][s],
            raw = s < 6;
          shell(b, w, d, 0, h, 0.5, SUNW, { rag: raw ? 0.6 : 0 });
          if (s < 4) return;
          sides(b, w, d, (W, q) => {
            const f = q === 'f' || q === 'b';
            openings(b, E, W - 0.8, f ? 5 : 3, 0.4, 0.85, 2.1, { a: 1, raw, e: 0.12 });
            if (h > 4) openings(b, E, W - 0.8, f ? 5 : 3, 3.2, 0.8, h > 6 ? 2.2 : 1.3, { a: 1, raw, e: 0.12, hood: 1 });
            if (raw) return;
            openings(b, E, W - 0.8, f ? 5 : 3, 6.1, 0.6, 0.7, { a: 0, e: 0.09 });
            b.box(0, 2.85, 0.08, W + 0.1, 0.2, 0.2, TRIM, { f: 'ftu' });
            if (f) for (let i = 0; i <= 5; i++) pillar(b, (i / 5 - 0.5) * (W - 0.5), 3.05, 0.22, 0.15, 2.75);
            if (f) b.box(0, 5.8, 0.2, W + 0.1, 0.24, 0.5, TRIM, { f: 'flrtu' });
          });
          if (s < 6) return;
          cornice(b, w, d, 7.4, 1.1);
          const D = [[0, 0], [0.28, 1.0], [0.85, 2.2], [1.7, 3.2], [2.5, 3.7]]; // prettier-ignore
          if (s === 7) hipFrame(b, w, d, 7.8, D, { step: 1.5 });
          if (s < 8) return;
          hips(b, w - 0.1, d - 0.1, 7.8, D, SLATE, { top: LEAD });
          sides(b, w, d, () => {
            if (b.far) return;
            // a round window in a golden frame on every side of the dome
            b.at(0, 8.0, 0.02, 0, () => dormer(b, E, 0, 0, 0, 1.3, 1.5, { d: 1.6, wall: TRIM, m: LEAD, win: { a: 1 } }));
          });
          if (s < 9) return;
          for (const i of D.keys())
            if (i < 4 && !b.far)
              for (const [x, z] of [
                [1, 1],
                [1, -1],
                [-1, 1],
                [-1, -1],
              ]) {
                // prettier-ignore
                const [j, h2] = D[i + 1];
                b.bar([x * (w / 2 - D[i][0]), 7.85 + D[i][1], z * (d / 2 - D[i][0])], [x * (w / 2 - j), 7.85 + h2, z * (d / 2 - j)], 0.2, GOLD);
              }
          b.at(0, 11.5, 0, 0, () => {
            b.box(0, 0, 0, 2.5, 0.14, 1.7, GOLD);
            ring(6, (x, z) => pillar(b, x * 0.62, 0.1, z * 0.62, 0.09, 1.1));
            b.lathe(0, 1.2, 0, [[0.88, 0], [0.8, 0.16], [0.7, 0.55], [0.3, 0.95], [0, 1.15]], 10, GOLD, { flat: false, soft: 1 }); // prettier-ignore
            // the sun
            b.lathe(0, 2.3, 0, [[0, 0], [0.22, 0.2], [0, 0.42]], 8, GOLD, { flat: false, soft: 1 }); // prettier-ignore
            if (!b.far) for (let i = 0; i < 8; i++) b.bar([0, 2.5, 0], [Math.cos(i * 0.785) * 0.55, 2.5 + Math.sin(i * 0.785) * 0.55, 0], 0.07, GOLD);
          });
          // the sign over the doors: two figures lean on a golden shield
          b.at(0, 7.9, 3.3, 0, () => {
            clock(b, 0.62, 0.62, 0.1);
            b.slab(arc(0, 0.62, 1.7, 0.86, 1, 8), -0.2, 0.06, GOLD);
            two((k) => statue(b, k * 1.1, -0.3, 0, 1.0, TRIM, k * 0.6, 1));
          });
        }),
    ],
    [
      7,
      7,
      (b) => {
        b.at(0, 0.2, -5.1, 0, () => two((k) => b.at(k * 7.95, 0, 0, 0, () => hipFrame(b, 8.6, 4.8, 5.7, MANS, { step: 1.45 }))));
        two((k) => b.at(k * 10.2, 0.2, 1.6, 0, () => hipFrame(b, 4.2, 8.6, 5.7, MANS, { step: 1.45 })));
      },
      7,
    ],
    [
      8,
      8,
      (b) => {
        const R = (w, d) => {
          hips(b, w, d, 5.7, MANS, SLATE, { mats: [SLATE, LEAD, LEAD] });
          sides(b, w, d, (W, q) => {
            const n = Math.round(W / 2.1);
            if (!b.far)
              for (let i = 0; i < n; i++)
                dormer(b, E, ((i + 0.5) / n - 0.5) * W, 5.85, -0.12, 0.66, 0.8, { d: 0.75, wall: TRIM, m: LEAD, win: { a: 1 } });
          });
        };
        b.at(0, 0.2, -5.1, 0, () => {
          two((k) => b.at(k * 7.95, 0, 0, 0, () => R(8.6, 4.8)));
          two((k) => chimney(b, k * 5.2, 7.2, 0, 1.5, { w: 0.5, d: 1.1, pots: 3, m: SUNW }));
          two((k) => chimney(b, k * 10.4, 7.2, 0, 1.5, { w: 0.5, d: 1.1, pots: 3, m: SUNW }));
        });
        two((k) => b.at(k * 10.2, 0.2, 1.6, 0, () => R(4.2, 8.6)));
      },
    ],
    [
      9,
      9,
      (b) => {
        // the fence with its gate, beds and two fountains in the court
        b.at(0, 0.1, 6.9, 0, () => {
          two((k) => {
            b.box(k * 4.9, 0, 0, 6.2, 0.4, 0.3, TRIM);
            if (!b.far) for (let i = 0; i < 17; i++) b.bar([k * (1.95 + i * 0.37), 0.4, 0], [k * (1.95 + i * 0.37), 1.5, 0], 0.05, GOLD);
            b.box(k * 4.9, 1.3, 0, 6.2, 0.08, 0.08, GOLD);
            b.box(k * 1.6, 0, 0, 0.7, 2.1, 0.7, TRIM);
            b.lathe(k * 1.6, 2.1, 0, [[0.42, 0], [0.42, 0.1], [0.15, 0.2], [0.3, 0.5], [0, 0.85]], 8, GOLD, { flat: false }); // prettier-ignore
          });
          b.slab(arc(0, 1.7, 2.6, 1.3, 1, 8), -0.05, 0.05, GOLD);
        });
        two((k) => {
          basin(b, k * 4.3, 2.6, 1.5, 0.1);
          jet(b, k * 4.3, 0.3, 2.6, 1.7);
          for (const [x, z] of [[2.1, 0.1], [6.5, 0.1], [2.1, 5.1], [6.5, 5.1]]) topiary(b, k * x, z, 1.5, 0, 0.1); // prettier-ignore
          if (!b.far) hedge(b, box4(5.4, 6, k * 4.3, 2.6), 0.3, 0.42, HEDGE, { loop: 1 });
        });
        // figures on the cornice
        if (!b.far)
          for (let i = 0; i < 6; i++) two((k) => statue(b, k * 8.4 + (k * (i % 3) - k) * 1.2, 5.75, i < 3 ? 5.8 : -7.4, 0.7, TRIM, i < 3 ? 0 : PI, i % 2)); // prettier-ignore
        two((k) => pillar(b, k * 3.1, 0.2, -1.2, 0.12, 0.6, GOLD));
      },
    ],
  ],
  lamps: () => [[-1.6, 2.4, 6.9, 1.4], [1.6, 2.4, 6.9, 1.4], [-3, 2.4, -1, 1.3], [3, 2.4, -1, 1.3], [-7.8, 2, 2], [7.8, 2, 2]], // prettier-ignore
  flags: [[7.4, -10.2, 1.6, 1.8, 1.2], [7.4, 10.2, 1.6, 1.8, 1.2]], // prettier-ignore
  smoke: () => [[-5.2, 9.1, -5.1, 0.4], [10.4, 9.1, -5.1, 0.4]], // prettier-ignore
  eco: 1,
});

// ================================================================ The Great Arsenal. 22 x 16: three long halls with open fronts, a hull growing in the middle one, a sea gate with two towers
const AR = [-7.1, 0, 7.1],
  AH = '#9d5138|4|2.4',
  hullAt = (b, s) => {
    // a ship on its slip, bow to the front: keel, ribs, then planks
    const L = 9.6,
      sec = (u) => [Math.sin(Math.min(1, (1 - u) * 2.4) * H) * 1.55 + 0.04, 0.45 + 0.5 * u * u, 2.6 + 0.9 * u * u + 0.5 * (1 - u) ** 3],
      Z = (u) => -5.6 + u * L;
    b.bar([0, 0.42, Z(0)], [0, 0.9, Z(1)], 0.24, OAK);
    const n = b.far ? 4 : 11;
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        [w, y0, y1] = sec(u);
      two((k) => {
        b.bar([0, y0, Z(u)], [k * w * 0.8, y0 + 0.5, Z(u)], 0.13, PALE);
        b.bar([k * w * 0.8, y0 + 0.5, Z(u)], [k * w, (y0 + y1) / 2, Z(u)], 0.12, PALE);
        b.bar([k * w, (y0 + y1) / 2, Z(u)], [k * w * 0.94, y1 + (s < 8 ? 0.25 : 0), Z(u)], 0.12, PALE);
      });
    }
    if (s < 8) return;
    for (let i = 0; i < n; i++) {
      const u = i / n,
        v = (i + 1) / n,
        A = sec(u),
        B = sec(v),
        top = s > 8 ? 4 : 2;
      two((k) => {
        const R = ([w, y0, y1], z, q) => [[0, y0], [k * w * 0.84, y0 + 0.45], [k * (w + 0.06), (y0 + y1) / 2], [k * (w * 0.94 + 0.06), y1 - 0.4], [k * (w * 0.94 + 0.05), y1]].map((p) => [p[0], p[1], z])[q]; // prettier-ignore
        for (let q = 0; q < top; q++) {
          const l = [R(A, Z(u), q), R(B, Z(v), q), R(B, Z(v), q + 1), R(A, Z(u), q + 1)];
          b.poly(k > 0 ? l.reverse() : l, q === 3 ? C1.replace('|6', '|1') : q === 2 ? '#b98a4c|1' : '#6e4a2e|1');
        }
        if (s > 8) b.poly(k > 0 ? [[0, A[2] - 0.35, Z(u)], [k * A[0] * 0.94, A[2] - 0.35, Z(u)], [k * B[0] * 0.94, B[2] - 0.35, Z(v)], [0, B[2] - 0.35, Z(v)]].reverse() : [[0, A[2] - 0.35, Z(u)], [k * A[0] * 0.94, A[2] - 0.35, Z(u)], [k * B[0] * 0.94, B[2] - 0.35, Z(v)], [0, B[2] - 0.35, Z(v)]], '#b99763|1'); // prettier-ignore
      });
    }
  };
add('arsenal', {
  full: 14,
  tops: [0, 0, 0.7, 1.8, 3.0, 4.6, 5.4, 7.6, 8, 14],
  sides: [
    [-10.95, -3, -H, 4, 0, 4.6],
    [10.95, -3, H, 4, 0, 4.6],
    [-7.1, -8.05, PI, 2, 0, 4.6],
    [7.1, -8.05, PI, 2, 0, 4.6],
    [-7.1, 2.0, 0, 2, 2, 7],
    [7.1, 2.0, 0, 2, 2, 7],
  ],
  crane: [[-3.4, 4.2, 0, 2.6]], // prettier-ignore
  parts: [
    [
      2,
      8,
      (b, s) => {
        plate(b, 21.8, 15.8, PAVE, 0.1);
        if (s === 2) {
          for (const x of AR) b.at(x, 0, -3, 0, () => footing(b, 7, 9.4, 0.8));
          b.at(0, 0, 6.9, 0, () => footing(b, 21, 1, 0.9, 0.35));
          return;
        }
        const h = [0, 0, 0, 1.8, 3.1, 4.6, 4.6, 4.6, 4.6][s];
        for (const x of AR)
          b.at(x, 0, -3, 0, () => {
            b.at(0, 0, 0, 0, () => {
              const L = x < 0 ? 'lb' : x > 0 ? 'rb' : 'lrb';
              sides(
                b,
                7.05,
                9.4,
                (W, q) => {
                  wall(b, q === 'b' ? W : W - 0.5, 0, h, 0.5, AH, { rag: s < 6 ? 0.7 : 0 });
                  if (s < 4 || (!x && q !== 'b')) return;
                  openings(b, P, W - 1, q === 'b' ? 3 : 5, 1.3, 0.9, 1.7, { a: 1, raw: s < 6, cols: 2 });
                  if (s > 5) pilasters(b, W, q === 'b' ? 3 : 5, 0, 4.5, '#b9a98c|4', 0.36);
                },
                L,
              );
            });
            // the great open arch in front
            b.at(0, 0, 4.7, 0, () => {
              if (s < 5) two((k) => wall(b, 0.9, 0, h, 0.7, STONE, { x: k * 3.05 }));
              else arcade(b, 7.05, 1, 0, 5.2, 0.7, AH, { pier: 0.75, head: 0.55, key: STONE, n: 10 });
              if (s > 5) two((k) => b.box(k * 3.12, 0, 0.1, 0.62, 5.1, 0.24, STONE, { f: 'flrt' }));
            });
            if (s === 6 && !b.far) for (let i = 0; i < 4; i++) b.bar([-3.4, 4.6, -4 + i * 2.6], [3.4, 4.6, -4 + i * 2.6], 0.2, PALE);
            if (s === 7) b.at(0, 0, 0, H, () => rafters(b, 9.2, 7, 4.65, 2.7, 1.3));
          });
        // the wall of the yard and the sea gate
        const y = [0, 0, 0, 0.9, 1.5, 2.1, 2.1, 2.1, 2.1][s];
        b.at(0, 0, 7.3, 0, () => two((k) => {
          wall(b, 7.4, 0, y, 0.5, STONE, { x: k * 7.1, rag: s < 5 ? 0.4 : 0 });
          if (s > 5 && !b.far) for (let i = 0; i < 9; i++) b.box(k * (3.8 + i * 0.83), y, -0.25, 0.44, 0.42, 0.5, STONE);
        })); // prettier-ignore
        two((k) => b.at(k * 10.65, 0, 4.6, k * H, () => wall(b, 5.6, 0, y, 0.4, STONE, { rag: s < 5 ? 0.4 : 0 })));
      },
    ],
    [
      8,
      8,
      (b) => {
        for (const x of AR)
          b.at(x, 0, -3, 0, () => {
            b.at(0, 0, 0, H, () => gabled(b, 9.3, 7.05, 4.7, 2.7, '#a5583c|5', AH, { ov: 0.1 }));
            b.at(0, 0, 4.7, 0, () => {
              gableTop(b, P, 7.05, 5.1, 2.5, AH, { form: 'step', n: 5, z: 0.08 });
              b.poly(Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * 2 * PI) * 0.62, 6.15 + Math.sin((i / 12) * 2 * PI) * 0.62, 0.1]), TRIM); // prettier-ignore
              b.poly(Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * 2 * PI) * 0.46, 6.15 + Math.sin((i / 12) * 2 * PI) * 0.46, 0.12]), GLASS, { uv: Array.from({ length: 12 }, (_, i) => [0.5 + Math.cos((i / 12) * 2 * PI) * 0.45, 0.5 + Math.sin((i / 12) * 2 * PI) * 0.45]) }); // prettier-ignore
            });
            // a lantern along the ridge lets the smoke out
            b.box(0, 7.0, -1, 1.1, 0.75, 5, '#8a6a48|1', { f: 'fblr' });
            b.at(0, 0, -1, H, () => gabled(b, 5, 1.1, 7.75, 0.4, '#a5583c|5', null, { ov: 0.25 }));
            two((k) => b.at(k * 0.55, 0, -1, k * H, () => row(b, P, 4.8, 5, 7.15, 0.6, 0.42, { a: 0, sill: 0 })));
          });
      },
    ],
    [4, 9, (b, s) => b.at(0, 0, 0.6, 0, () => hullAt(b, s))],
    // the gate towers and the tall bell tower behind
    [
      4,
      9,
      (b, s) => {
        const h = [0, 0, 0, 0, 1.8, 3, 4.6, 5.6, 5.6, 5.6][s];
        two((k) =>
          b.at(k * 2.55, 0, 6.6, 0, () => {
            b.lathe(0, 0, 0, [[1.28, 0], [1.05, 0.7], [1.0, h], [0.7, h]], 14, STONE, { flat: false }); // prettier-ignore
            if (s < 7) return;
            b.lathe(0, h, 0, [[1.0, -0.5], [1.28, -0.12], [1.28, 0.42], [1.02, 0.42], [1.02, 0]], 14, TRIM, { flat: false }); // prettier-ignore
            if (!b.far) for (const y of [2, 3.8]) b.at(0, 0, 0.98, 0, () => win(b, P, 0, y, 0.3, 0.62, { a: 1 }));
            if (s > 7) b.lathe(0, h + 0.4, 0, [[1.12, 0], [0.92, 0.35], [0.4, 1.0], [0.12, 1.5], [0, 2.0]], 12, SLATE, { flat: false, soft: 1 }); // prettier-ignore
            // a stone lion before each tower
            if (s > 8 && !b.far) b.at(k * 0.7, 0, 1.0, -k * 0.2, () => {
              b.box(0, 0, 0, 0.62, 0.5, 1.1, '#b5aa94|4');
              b.box(0, 0.5, -0.05, 0.34, 0.4, 0.85, TRIM, { in: 0.05 });
              b.lathe(0, 0.8, 0.36, [[0.1, 0], [0.24, 0.12], [0.2, 0.4], [0, 0.5]], 7, TRIM, { flat: false, soft: 1 });
              two((q) => b.bar([q * 0.12, 0.75, 0.3], [q * 0.14, 0.5, 0.56], 0.1, TRIM));
            }); // prettier-ignore
          }),
        );
        if (s > 6) {
          b.at(0, 0, 7.05, 0, () => {
            b.box(0, 3.1, -0.5, 3.3, 0.9, 0.7, STONE);
            b.slab([[-1.65, 4], [1.65, 4], [0, 5]], -0.8, -0.18, TRIM); // prettier-ignore
            b.lathe(0, 4.15, -0.16, [[0, 0], [0.24, 0.24], [0, 0.48]], 8, GOLD, { flat: false }); // prettier-ignore
          });
        }
        const t = [0, 0, 0, 0, 1.6, 3.4, 5.4, 7.4, 8.8, 8.8][s],
          up = s > 8 ? 1.9 : 0; // the bell floor comes last
        b.at(-9.4, 0, 5.4, 0, () => {
          shell(b, 2.0, 2.0, 0, t, 0.4, AH, { rag: s < 8 ? 0.5 : 0 });
          if (s < 8) return;
          sides(b, 2, 2, () => {
            win(b, P, 0, 3.4, 0.5, 1.1, { a: 1 });
            clock(b, up ? 7.4 : 6.1, up ? 0.7 : 0.56, 0.04);
            if (!up) b.poly(arc(0, 7.2, 0.95, 1.35, 1, 6).map((p) => [...p, 0.02]), DARK); // prettier-ignore
          });
          cornice(b, 2, 2, 8.6, 0.8);
          if (s === 8)
            hipFrame(b, 2.2, 2.2, 9, [[0, 0], [1.05, 1.6]], { step: 1 }); // prettier-ignore
          else {
            sides(b, 2, 2, () => arcade(b, 2, 1, 8.9, 1.9, 0.3, AH, { pier: 0.4, head: 0.4, key: TRIM }));
            b.lathe(0, 9.2, 0, [[0.5, 0], [0.4, 0.3], [0.28, 0.75], [0, 0.95]], 8, BRASS, { flat: false }); // prettier-ignore
            cornice(b, 2, 2, 8.9 + up, 0.8);
            hips(b, 2.3, 2.3, 9.3 + up, [[0, 0], [0.35, 0.5], [1.12, 2.4]], SLATE); // prettier-ignore
            finial(b, E, 0, 11.5 + up, 0, 1.4);
          }
        });
      },
    ],
    // guns in rows, balls in heaps, anchors, a boring mill
    [
      9,
      9,
      (b) => {
        for (let i = 0; i < 5; i++) {
          cannon(b, 5.2 + i * 1.15, 0.1, 5.0, 0, 1.05, { m: i % 2 ? BRASS : IRON });
          cannon(b, -7.4 + i * 1.15, 0.1, 3.4, 0, 1.05, { m: i % 2 ? IRON : BRASS });
        }
        if (b.far) return;
        for (const [x, z] of [[4, 3.4], [6, 3.1], [8.2, 3.2], [-4.4, 5.4], [-6, 5.5]]) // prettier-ignore
          for (let j = 0; j < 3; j++)
            for (let i = 0; i < 3 - j; i++)
              for (let q = 0; q < 3 - j; q++) b.lathe(x + (i + j / 2) * 0.27, 0.1 + j * 0.2, z + (q + j / 2) * 0.27, [[0, 0], [0.14, 0.14], [0, 0.28]], 6, '#3c4145|9', { flat: false, soft: 1 }); // prettier-ignore
        for (const x of [-8.9, 8.9]) {
          // prettier-ignore
          b.bar([x, 0.2, -0.2], [x, 0.2, 1.5], 0.1, IRON);
          b.bar([x - 0.6, 0.2, 1.1], [x, 0.2, 1.55], 0.12, IRON);
          b.bar([x + 0.6, 0.2, 1.1], [x, 0.2, 1.55], 0.12, IRON);
        }
        // light of the fires in the side halls
        two((k) => b.box(k * 7.1, 0.1, -6.6, 2.2, 1.8, 1.2, '#7b6a5c|4'));
        two((k) => b.box(k * 7.1, 0.4, -5.97, 1.2, 0.9, 0.05, '#ff8a35|11', { f: 'f' }));
        crate(b, 3.9, 0.1, 6.0, 0.5, 0.3);
        barrel(b, 4.6, 0.1, 6.2);
        barrel(b, 4.9, 0.1, 5.9);
      },
    ],
  ],
  lamps: () => [[-2.5, 3.2, 7.9, 1.4], [2.5, 3.2, 7.9, 1.4], [-7.1, 1.4, -4.6, 2.2], [7.1, 1.4, -4.6, 2.2], [0, 2.6, 5.4, 1]], // prettier-ignore
  smoke: () => [[-7.1, 8.2, -3, 0.8], [7.1, 8.2, -3, 0.8]], // prettier-ignore
  flags: [[7.7, -2.55, 6.6, 1.2, 1.1], [7.7, 2.55, 6.6, 1.2, 1.1]], // prettier-ignore
});

// ================================================================ The Grand Gardens. 24 x 24: a long glasshouse on a terrace, water in the middle, beds, walks and clipped trees
const BED = [[-6.4, 0.9], [6.4, 0.9], [-6.4, 7.7], [6.4, 7.7]], // prettier-ignore
  curl = (r, n = 9, k = 1, a = 0) => Array.from({ length: n }, (_, i) => [Math.cos(a + (i / (n - 1)) * 4.4 * k) * r * (1 - (i / n) * 0.72), Math.sin(a + (i / (n - 1)) * 4.4 * k) * r * (1 - (i / n) * 0.72)]); // prettier-ignore
add('gardens', {
  full: 8.6,
  tops: [0, 0, 0.6, 1.4, 2.8, 4.2, 5.2, 6.6, 7, 8.6],
  sides: [
    [0, -8.35, 0, 6, 1, 5],
    [0, -11.8, PI, 7, 0, 5],
  ],
  crane: [[-4.8, -6.3, 1, 1.2]],
  yard: [['c_wblocks', 4, -3.4, 0.3], ['c_wtimber', -9.6, -3.4, 0.2], ['c_wlodge', 9.6, 4.3, -0.4]], // prettier-ignore
  parts: [
    // the ground: beds, walks, terrace
    [
      2,
      5,
      (b, s) => {
        plate(b, 23.8, 23.8, SAND, 0.08);
        for (const [x, z] of BED) {
          b.box(x, 0, z, 8.6, s < 5 ? 0.2 : 0.16, 5.9, s < 5 ? SOIL : '#6f8f3f|7');
          if (s < 5 && !b.far) for (let i = 0; i < 4; i++) b.box(x - 3 + i * 2, 0.2, z, 0.9, 0.16, 5.2, '#5d4a30|8', { in: 0.2 });
        }
        // terrace
        const h = s === 2 ? 0.35 : 1;
        b.box(0, 0, -9, 23.2, h, 5.4, s < 4 ? SOIL : PAVE);
        if (s > 2) {
          b.at(0, 0, -6.3, 0, () => {
            two((k) => wall(b, 8.6, 0, s === 3 ? 0.9 : 1.1, 0.4, STONE, { x: k * 7.3, rag: s === 3 ? 0.4 : 0 }));
            if (s > 3) for (let i = 0; i < 6; i++) b.box(0, 0, 0.1 + i * 0.32, 5.8 - i * 0.05, 1 - i * 0.16, 0.34, TRIM, { f: 'flrt' });
          });
        }
        // the hollow for the water
        if (s === 2)
          b.lathe(0, 0.08, 4.3, [[4, 0], [3.6, 0.3], [3.1, 0.02], [0, 0.01]], 14, SOIL, { flat: false }); // prettier-ignore
        else basin(b, 0, 4.3, s === 3 ? 2.9 : 3.1, 0.08, s === 3 ? '#a89e8a|4' : TRIM, 0, 20);
      },
    ],
    // the glasshouse
    [
      3,
      8,
      (b, s) =>
        b.at(0, 1, -10, 0, () => {
          const w = 17.6,
            d = 3,
            h = [0, 0, 0, 0.6, 1.9, 3.1, 3.5, 3.5, 3.5][s];
          b.box(0, 0, 0, w + 0.4, 0.2, d + 0.4, TRIM);
          if (s < 5) {
            b.at(0, 0, d / 2, 0, () => {
              for (let i = 0; i <= 11; i++) b.box((i / 11 - 0.5) * (w - 0.5), 0.2, -0.25, 0.5, h, 0.5, STONE);
            });
            shell(b, w, d, 0.2, h, 0.4, BRICK, { sides: 'blr', rag: 0.4 });
          } else {
            b.at(0, 0.2, d / 2, 0, () => arcade(b, w, 11, 0, h, 0.4, STONE, { pier: 0.25, head: 0.42, key: TRIM, ends: 1 }));
            shell(b, w, d, 0.2, h, 0.4, BRICK, { sides: 'blr' });
            if (s > 6) b.at(0, 0.2, d / 2 - 0.2, 0, () => row(b, E, w, 11, 0.05, 1.05, 2.8, { a: 1, e: 0.02, sill: 0 }));
          }
          if (s > 5) cornice(b, w, d, 3.6, 0.8);
          if (s === 7) b.at(0, 0, 0, 0, () => hipFrame(b, w, d, 3.95, [[0, 0], [0.5, 0.95], [1.4, 1.4]], { step: 1.5 })); // prettier-ignore
          if (s > 7) hips(b, w, d, 3.95, [[0, 0], [0.45, 0.95], [1.4, 1.4]], '#5f9484|9'); // prettier-ignore
          // the middle room with its glass dome
          b.at(0, 0, 0.5, 0, () => {
            const H1 = [0, 0, 0, 0.8, 2.3, 3.6, 4.4, 4.4, 4.4][s];
            for (let i = 0; i < 8; i++) {
              const q = ((i + 0.5) / 8) * 2 * PI;
              b.box(Math.sin(q) * 2.2, 0.2, Math.cos(q) * 2.2, 0.5, H1, 0.5, STONE);
            }
            if (s < 6) return;
            b.lathe(0, 0.2 + H1, 0, [[2.35, -0.3], [2.6, 0], [2.6, 0.18], [2.3, 0.24]], 16, TRIM, { flat: false }); // prettier-ignore
            if (s > 6) ring(8, (x, z, q) => b.at(x * 2.16, 0.2, z * 2.16, q, () => win(b, E, 0, 0.1, 1.2, 3.7, { a: 1, e: 0.03, sill: 0 })));
            const D = (i, n = 5) => [Math.cos((i / n) * H) * 2.25, 4.8 + Math.sin((i / n) * H) * 2.1];
            if (s > 6)
              for (let i = 0; i < 12; i++)
                for (let j = 0; j < 4; j++) {
                  const q = (i / 12) * 2 * PI,
                    [r0, y0] = D(j),
                    [r1, y1] = D(j + 1);
                  if (!b.far || i % 3 === 0) b.bar([Math.sin(q) * r0, y0, Math.cos(q) * r0], [Math.sin(q) * r1, y1, Math.cos(q) * r1], 0.08, WHITE);
                }
            if (s > 7) {
              const n = b.far ? 6 : 12;
              for (let i = 0; i < n; i++)
                for (let j = 0; j < 4; j++) {
                  const q = (i / n) * 2 * PI,
                    v = ((i + 1) / n) * 2 * PI,
                    [r0, y0] = D(j),
                    [r1, y1] = D(j + 1),
                    A = (a, r, y) => [Math.sin(a) * r * 0.99, y, Math.cos(a) * r * 0.99];
                  panes(b, A(q, r0, y0), A(v, r0, y0), A(v, r1, y1), A(q, r1, y1), 1, 1);
                }
              b.lathe(0, 6.75, 0, [[0.75, 0], [0.75, 0.2], [0.3, 0.45], [0.1, 0.6], [0, 0.95]], 10, GOLD, { flat: false }); // prettier-ignore
            }
          });
        }),
    ],
    // hedges and trees grow with the years
    [
      5,
      9,
      (b, s) => {
        const g = [0, 0, 0, 0, 0, 0.25, 0.5, 0.75, 0.95, 1.3][s];
        for (const [x, z] of BED)
          b.at(x, 0.12, z, 0, () => {
            hedge(b, box4(8.2, 5.5), 0.42, 0.3 + 0.45 * g, HEDGE, { loop: 1 });
            if (b.far) return;
            two((k) =>
              two((q) => b.at(k * 2.1, 0, q * 1.15, 0, () => {
                hedge(b, curl(1.15, 9, k * q, k > 0 ? 0 : PI), 0.26, 0.16 + 0.26 * g, '#58803a|7');
              })),
            ); // prettier-ignore
            topiary(b, 0, 0, 0.8 + 1.5 * g, x < 0 ? 2 : 1);
            for (const [u, v] of [[-3.7, -2.4], [3.7, -2.4], [-3.7, 2.4], [3.7, 2.4]]) topiary(b, u, v, 0.6 + 1.2 * g); // prettier-ignore
          });
        // the rows of trees at both sides
        two((k) => {
          for (let i = 0; i < 7; i++) {
            const h = 0.9 + 2.9 * g;
            b.cyl(k * 11.3, 0, -4.6 + i * 2.5, 0.1, 0.07, h * 0.5, 5, '#6e5138|12', { cap: 0 });
            const w = 0.36 + 0.62 * g;
            b.lathe(k * 11.3, h * 0.36, -4.6 + i * 2.5, [[w * 0.55, 0], [w, h * 0.14], [w * 1.02, h * 0.36], [w * 0.66, h * 0.55], [0, h * 0.64]], b.far ? 5 : 8, i % 2 ? '#5d7f38|7' : HEDGE, { flat: false, soft: 1 }); // prettier-ignore
          }
        });
        // walks under leaves
        if (s > 5)
          two((k) =>
            b.at(k * 9.2, 0, -2.6 - 1.6, 0, () => {
              const n = 6;
              for (let i = 0; i < n; i++)
                b.at(0, 0, i * 0.55 - 1.4, 0, () => {
                  const p = arc(0, 0, 1.7, 2.5, 1, 6).slice(1);
                  p.push([-0.85, 0]);
                  for (let j = 0; j < p.length - 1; j++) b.bar([...p[j], 0], [...p[j + 1], 0], 0.09, s > 6 ? HEDGE : PALE);
                });
              if (s > 6) vault(b, 1.8, 3.2, 1.6, 0.95, '#6c8f42|7', { ends: [], n: 6 });
            }),
          );
      },
    ],
    // stone: the fountain, figures, rails
    [
      6,
      9,
      (b, s) => {
        b.at(0, 0.08, 4.3, 0, () => {
          b.lathe(0, 0, 0, [[0.9, 0], [0.55, 0.3], [0.32, 1.0], [0.4, 1.15], [1.5, 1.45], [1.55, 1.6], [0.2, 1.5]], 14, TRIM, { flat: false }); // prettier-ignore
          if (s > 6) b.lathe(0, 1.4, 0, [[0.3, 0], [0.18, 0.8], [0.8, 1.05], [0.85, 1.18], [0.1, 1.1]], 12, TRIM, { flat: false }); // prettier-ignore
          if (s > 7) {
            statue(b, 0, 2.2, 0, 1.15, GOLD, 0, 1);
            ring(4, (x, z, q) => b.at(x * 2.3, 0.1, z * 2.3, q, () => {
              // a sea horse rears in each quarter
              b.bar([0, 0.1, 0], [0, 0.6, 0.12], 0.34, GOLD, { cap: 1 });
              b.bar([0, 0.55, 0.05], [0, 1.0, 0.25], 0.22, GOLD, { cap: 1 });
              b.bar([0, 1.0, 0.2], [0, 0.88, 0.5], 0.15, GOLD, { cap: 1 });
            }), PI / 4); // prettier-ignore
          }
          if (s < 9) return;
          b.lathe(0, 0.26, 0, [[3.05, 0], [0, 0.01]], 20, WATER, { flat: false }); // prettier-ignore
          jet(b, 0, 3.2, 0, 1.6, 0.13);
          b.lathe(0, 0.3, 0, [[1.75, 0], [1.62, 0.8], [1.5, 1.25]], 14, FOAM, { flat: false }); // prettier-ignore
          if (b.far) return;
          b.ch.pop();
          for (let i = 0; i < 14; i++) {
            const q = (i / 14) * 2 * PI, c = Math.cos(q), n = Math.sin(q); // prettier-ignore
            b.bar([c * 1.52, 1.52, n * 1.52], [c * 1.78, 0.9, n * 1.78], 0.09, FOAM);
            b.bar([c * 1.78, 0.9, n * 1.78], [c * 1.86, 0.26, n * 1.86], 0.11, FOAM);
          }
          ring(8, (x, z) => {
            b.bar([x * 2.9, 0.3, z * 2.9], [x * 2.3, 1.15, z * 2.3], 0.07, FOAM);
            b.bar([x * 2.3, 1.15, z * 2.3], [x * 1.6, 0.4, z * 1.6], 0.08, FOAM);
          }, 0.2); // prettier-ignore
        });
        b.at(0, 1, -6.4, 0, () => two((k) => b.at(k * 7.3, 0, 0, 0, () => rail(b, 8.6, 0.05))));
        if (s < 8) return;
        two((k) => {
          for (const [x, z, p] of [[3.3, -5.4, 0], [2, 9.6, 1], [2, -1.4, 0]]) statue(b, k * x, 0.08, z, 1.25, TRIM, 0, p); // prettier-ignore
          // two small round temples close the walks
          b.at(k * 9.2, 0.08, 11.0 - 0.4, 0, () => {
            b.lathe(0, 0, 0, [[1.15, 0], [1.15, 0.2], [0, 0.2]], 12, TRIM, { flat: true }); // prettier-ignore
            ring(6, (x, z) => pillar(b, x * 0.86, 0.2, z * 0.86, 0.1, 1.7));
            b.lathe(0, 1.9, 0, [[1.12, 0], [1.12, 0.22], [0.98, 0.26], [0.86, 0.62], [0.5, 0.95], [0, 1.1]], 12, s > 8 ? GOLD : '#5f9484|9', { flat: false }); // prettier-ignore
          });
        });
      },
    ],
    // flowers and two small basins
    [
      9,
      9,
      (b) => {
        for (const [i, [x, z]] of BED.entries())
          b.at(x, 0.14, z, 0, () => {
            if (b.far) return b.box(0, 0, 0, 6.5, 0.12, 4, FLOWERS[i % 4]);
            two((k) => {
              for (const [q, r] of [[-1.15, 0.36], [1.15, 0.36]]) b.lathe(k * 2.1, 0, q, [[r * 1.5, 0], [r, 0.26], [0, 0.32]], 8, FLOWERS[(i + (q > 0 ? 1 : 2)) % 4], { flat: false }); // prettier-ignore
              hedge(b, [[k * 0.8, -2.1], [k * 3.4, -2.1]], 0.36, 0.24, FLOWERS[i % 4]); // prettier-ignore
              hedge(b, [[k * 0.8, 2.1], [k * 3.4, 2.1]], 0.36, 0.24, FLOWERS[(i + 3) % 4]); // prettier-ignore
            });
          });
        two((k) => {
          basin(b, k * 6.4, 4.3, 0.55, 0.08, TRIM, 1, 10);
          jet(b, k * 6.4, 0.3, 4.3, 1.3, 0.07);
        });
        if (!b.far) two((k) => { for (let i = 0; i < 5; i++) { b.box(k * (2.2 + i * 1.6), 1, -7.4, 0.42, 0.36, 0.42, '#a8643e|4'); topiary(b, k * (2.2 + i * 1.6), -7.4, 1.15, 1, 1.3); } }); // prettier-ignore
      },
    ],
  ],
  lamps: () => [[0, 3.2, -8.4, 2.4], [-5, 2.6, -8.2, 1.5], [5, 2.6, -8.2, 1.5], [-9.2, 1.6, 10.6, 1], [9.2, 1.6, 10.6, 1], [0, 1.2, 6.6, 1]], // prettier-ignore
  flags: [[5.4, -8.6, -10, 1.3, 1.1], [5.4, 8.6, -10, 1.3, 1.1]], // prettier-ignore
  eco: 1,
});

// ================================================================ The Iron Tower. 12 x 12, 46 high: four legs of lattice that lean together, three platforms, a lamp on top
const RED = '#8c5f48|9',
  leg = (y) => (y < 11 ? 4.75 - (y / 11) * 1.95 : 2.8 - ((y - 11) / 10) * 1.35), // the middle of a leg, from the axis
  thick = (y) => (y < 11 ? 1.05 - (y / 11) * 0.3 : 0.75 - ((y - 11) / 10) * 0.2),
  LEGY = [1.1, 3.6, 6.0, 8.4, 10.7, 13.2, 15.8, 18.4, 21],
  up = (y) => 1.95 * Math.pow(1 - (y - 21) / 26, 1.15) + 0.28, // half the width of the mast above
  legs = (b, i0, i1) => {
    for (const [x, z] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ])
      // prettier-ignore
      for (let i = i0; i < i1; i++) {
        if (b.far) {
          // far away a leg is one beam
          const e = Math.min(i + 2, i1);
          b.bar([x * leg(LEGY[i]), LEGY[i], z * leg(LEGY[i])], [x * leg(LEGY[e]), LEGY[e], z * leg(LEGY[e])], thick(LEGY[i]) * 1.35, RED);
          b.ch.at(-1).area += 40;
          i = e - 1;
          continue;
        }
        const y0 = LEGY[i],
          y1 = LEGY[i + 1],
          P = (y, a, c) => [x * leg(y) + a * thick(y), y, z * leg(y) + c * thick(y)],
          Q = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; // prettier-ignore
        for (let k = 0; k < 4; k++) {
          const A = Q[k],
            B = Q[(k + 1) % 4];
          b.bar(P(y0, ...A), P(y1, ...A), 0.2, RED);
          b.bar(P(y0, ...A), P(y1, ...B), 0.1, RED);
          b.bar(P(y0, ...B), P(y1, ...A), 0.1, RED);
          b.bar(P(y1, ...A), P(y1, ...B), 0.12, RED);
        }
      }
  },
  deck = (b, y, e, h = 0.5) => {
    b.box(0, y - h, 0, e * 2, h, e * 2, RED, { f: 'fblru' });
    b.box(0, y, 0, e * 2 + 0.7, 0.16, e * 2 + 0.7, '#a3735a|9', { f: 'fblrtu' });
    if (b.far) return;
    sides(b, e * 2 + 0.6, e * 2 + 0.6, (W) => {
      const n = Math.round(W / 0.75);
      b.box(0, y + 0.62, 0, W, 0.07, 0.07, RED, { f: 'fbt' });
      for (let i = 0; i < n; i++) b.bar([((i + 0.5) / n - 0.5) * W, y + 0.1, 0], [((i + 0.5) / n - 0.5) * W, y + 0.62, 0], 0.05, RED);
      b.at(0, 0, -0.34, 0, () => {
        const m = Math.round(W / 1.1);
        for (let i = 0; i < m; i++) b.poly(arc(((i + 0.5) / m - 0.5) * W * 0.92, y - h + 0.06, (W / m) * 0.6, h * 0.8, 1, 5).map((p) => [...p, 0.02]), '#d9b25a|9'); // prettier-ignore
      });
    });
  };
add('irontower', {
  full: 47.5,
  tops: [0, 0, 1, 4, 9, 15, 21, 29, 38, 46],
  sides: [
    [-4.4, 6.3, 0, 1, 0, 8],
    [4.4, 6.3, 0, 1, 0, 8],
    [-4.4, -6.3, PI, 1, 0, 8],
    [4.4, -6.3, PI, 1, 0, 8],
  ],
  crane: [[0, 0, 0, 0.7, 'gw_derrick', 1, 2, 4], [0, 0, 11.4, 2.2, 'gw_derrick', 0.75, 5, 5], [0, 0, 21.4, 2.2, 'gw_derrick', 0.6, 6, 6]], // prettier-ignore
  yard: [['gw_girders', 0, 5.2, H], ['gw_girders', 0, -5.2, H], ['gw_hut', -5.0, 0, H]], // prettier-ignore
  parts: [
    [
      2,
      5,
      (b, s) => {
        plate(b, 11.9, 11.9, PAVE, 0.1);
        for (const [x, z] of [
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ])
          // prettier-ignore
          b.at(x * 4.72, 0, z * 4.72, 0, () => {
            b.box(0, 0, 0, 2.5, s === 2 ? 0.7 : 1.0, 2.5, STONE, { in: 0.16 });
            if (s > 2) b.box(0, 1, 0, 2.3, 0.2, 2.3, TRIM);
          });
        if (s === 2) return;
        legs(b, 0, s === 3 ? 1 : 3); // the wooden props below go away when the platform holds the legs
        if (s === 3) for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (const q of [-0.7, 0.7]) b.bar([x * 2.1 + q * 0.2, 0, z * 2.1 - q], [x * 4, 3.4, z * 4 - q * 0.6], 0.14, PALE); // prettier-ignore
        if (s === 4) for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.bar([x * 1.6, 0, z * 1.6], [x * 3.1, 8, z * 3.1], 0.22, PALE); // prettier-ignore
      },
    ],
    [
      5,
      5,
      (b) => {
        legs(b, 3, 4);
        deck(b, 11.2, 3.6, 0.6);
        // an arch between the legs, wide and light
        sides(b, 9.4, 9.4, () =>
          b.at(0, 0, -0.1, 0, () => {
            const n = b.far ? 5 : 12,
              A = (i, r) => {
                const q = PI * (0.06 + (0.88 * i) / n);
                return [-Math.cos(q) * r, 2.2 + Math.sin(q) * r * 1.62, -Math.sin(q) * 1.35];
              };
            for (let i = 0; i < n; i++) {
              b.bar(A(i, 3.4), A(i + 1, 3.4), 0.18, RED);
              if (b.far) continue;
              b.bar(A(i, 3.85), A(i + 1, 3.85), 0.13, RED);
              b.bar(A(i, 3.4), A(i + 1, 3.85), 0.07, '#d9b25a|9');
              b.bar(A(i, 3.85), A(i + 1, 3.4), 0.07, '#d9b25a|9');
            }
          }),
        );
      },
    ],
    [
      5,
      6,
      (b, s) => {
        legs(b, 4, s === 5 ? 6 : 8);
        if (s > 5) deck(b, 21.2, 2.35, 0.5);
      },
    ],
    [
      7,
      9,
      (b, s) => {
        const top = [0, 0, 0, 0, 0, 0, 0, 30, 38.5, 43][s],
          n = b.far ? 3 : Math.round((top - 21.3) / 2.3);
        for (let i = 0; i < n; i++) {
          const y0 = 21.3 + ((top - 21.3) * i) / n,
            y1 = 21.3 + ((top - 21.3) * (i + 1)) / n,
            e = up(y0),
            g = up(y1);
          sides(b, 0, 0, () => {
            b.bar([-e, y0, e], [-g, y1, g], b.far ? 0.4 : 0.22, RED);
            if (b.far) return;
            b.bar([-e, y0, e], [g, y1, g], 0.1, RED);
            b.bar([e, y0, e], [-g, y1, g], 0.1, RED);
            b.bar([-g, y1, g], [g, y1, g], 0.12, RED);
          });
        }
        b.box(0, 21.3, 0, 0.7, top - 21.6, 0.7, '#75503e|9', { f: 'fblr' }); // the lift
        if (s < 9) {
          mastOf(b, 0, top - 0.4, 0, 0.3, 0.2, 2.6, 2, PALE);
          b.bar([0, top + 2, 0], [2.6, top + 2.6, 0], 0.14, PALE);
          b.bar([2.5, top + 2.6, 0], [2.5, top - 1.2, 0], 0.04, IRON);
          return;
        }
        deck(b, 41, 1.0, 0.4);
        b.box(0, 41.2, 0, 1.7, 1.2, 1.7, '#75503e|9');
        sides(b, 1.7, 1.7, () => row(b, I, 1.6, 3, 41.5, 0.36, 0.6, { a: 1, sill: 0 }));
        b.lathe(0, 42.4, 0, [[1.15, 0], [1.05, 0.2], [0.55, 0.75], [0.5, 0.9]], 8, GOLD, { flat: false }); // prettier-ignore
        b.lathe(0, 43.2, 0, [[0.5, 0], [0.5, 1.0]], 8, LAMP, { flat: false }); // prettier-ignore
        b.lathe(0, 44.2, 0, [[0.62, 0], [0.4, 0.4], [0.08, 0.6], [0.06, 1.8]], 8, GOLD, { flat: false }); // prettier-ignore
        // four stone houses at the feet, trees between
        two((k) => {
          b.at(k * 4.9, 0.1, 0, k * H, () => {
            b.box(0, 0, 0, 3.2, 1.5, 1.3, STONE);
            b.at(0, 0, 0.65, 0, () => {
              row(b, I, 3, 4, 0.35, 0.4, 0.8, { a: 1 });
              awning(b, I, 0, 1.4, 1.4, 0.5);
            });
            hips(b, 3.4, 1.5, 1.5, [[0, 0], [0.6, 0.55]], '#5f9484|9'); // prettier-ignore
          });
          tree(b, k * 2.4, 5.3, 1.7);
          tree(b, k * 2.4, -5.3, 1.7);
          lampPost(b, I, k * 1.3, 5.5, 1.5);
        });
      },
    ],
  ],
  lamps: (s) => (s > 8 ? [[0, 43.8, 0, 6], [-3, 12, 3.8, 2], [3, 12, 3.8, 2], [-3, 12, -3.8, 2], [3, 12, -3.8, 2], [-1.3, 1.8, 5.5, 1.2], [1.3, 1.8, 5.5, 1.2]] : []), // prettier-ignore
  flags: [[45.6, 0, 0, 1.6, 1.8]], // prettier-ignore
});

// ================================================================ The Crystal Hall. 28 x 14: iron painted blue and white, glass between, a round cross hall high enough for trees
const CW = 27,
  CD = 12.6,
  IRONB = '#5b86a0|9',
  // a half round of glass with spokes, over the end of a hall
  fanOf = (b, w, y, h, m, n = b.far ? 5 : 10) => {
    const A = (i, r = 1) => [Math.cos((i / n) * PI) * (w / 2 - 0.05) * r, y + Math.sin((i / n) * PI) * h * r, 0];
    for (let i = 0; i < n; i++) panes(b, A(i, 0.02), A(i, 1), A(i + 1, 1), A(i + 1, 0.02), 1, 1);
    if (b.far) return;
    for (let i = 1; i < 6; i++) b.bar([0, y, 0.04], [...A((i * n) / 6, 0.98).slice(0, 2), 0.04], 0.09, m);
    for (let i = 0; i < n; i++) b.bar([...A(i, 0.5).slice(0, 2), 0.04], [...A(i + 1, 0.5).slice(0, 2), 0.04], 0.07, m);
  },
  tier = (b, s, w, d, y, h, n, m, from, glassAt) => {
    // columns and girders, then glass between
    sides(b, w, d, (W, q) => {
      const k = q === 'f' || q === 'b' ? n : m,
        part = s === from ? 0.62 : 1;
      if (!b.far || s < glassAt)
        for (let i = 0; i <= (b.far ? Math.min(k, 8) : k); i++)
          b.box((i / (b.far ? Math.min(k, 8) : k) - 0.5) * (W - 0.18), y, -0.02, 0.18, h * part, 0.2, WHITE, { f: 'fblrt' });
      if (part < 1) return;
      b.box(0, y + h - 0.28, 0, W + 0.1, 0.28, 0.26, IRONB, { f: 'fbtu' });
      if (s < glassAt) {
        if (!b.far) for (let i = 0; i < k; i += 2) b.bar([(i / k - 0.5) * W, y, 0], [((i + 1) / k - 0.5) * W, y + h - 0.2, 0], 0.06, IRON);
        return;
      }
      panes(b, [-W / 2, y, -0.03], [W / 2, y, -0.03], [W / 2, y + h - 0.2, -0.03], [-W / 2, y + h - 0.2, -0.03], k * (b.eco ? 1 : 2), 2);
      if (!b.far) {
        b.box(0, y, 0.03, W, 0.35, 0.1, IRONB, { f: 'ft' });
        // small brackets under the girder make every bay an arch
        for (let i = 0; i < k; i++)
          two((g) => {
            const x = ((i + 0.5) / k - 0.5) * W + (g * W) / k / 2;
            b.poly(flip(g, [[x - g * 0.55, y + h - 0.28, 0.06], [x, y + h - 0.95, 0.06], [x, y + h - 0.28, 0.06]]), WHITE); // prettier-ignore
          });
      }
    });
  };
add('crystal', {
  sky: 1, // some panes hold the light of the sky, so that it shines by day
  full: 14.5,
  tops: [0, 0, 0.6, 2.2, 3.4, 6.4, 8.6, 9, 12.4, 13],
  sides: [
    [-9, 7.0, 0, 3, 0, 3],
    [9, 7.0, 0, 3, 0, 3],
    [-3.9, 5.4, -H, 1, 3, 9],
    [3.9, 5.4, H, 1, 3, 9],
  ],
  crane: [[-9.6, 0.4, 0.2, 0.5, 'gw_derrick', 0.85, 2, 4], [9.6, 0.4, 0.2, -0.5, 'gw_derrick', 1, 2, 5], [0, 0, 0.2, 0.3, 'gw_derrick', 1.15, 4, 6]], // prettier-ignore
  yard: [['gw_girders', -12.4, 7.4, H], ['gw_girders', 12.2, 7.4, H]], // prettier-ignore
  parts: [
    [
      2,
      7,
      (b, s) => {
        plate(b, 27.8, 13.8, PAVE, 0.16);
        b.box(0, 0.16, 0, CW - 0.4, 0.06, CD - 0.4, '#9a6f45|1', { f: 't' });
        if (s === 2) {
          sides(b, CW, CD, (W) => {
            wall(b, W, 0.1, 0.45, 0.4, BRICK, { rag: 0.1 });
            const n = Math.round(W / 1.9);
            for (let i = 0; i <= n; i++) b.box((i / n - 0.5) * (W - 0.3), 0.5, -0.15, 0.34, 0.5, 0.34, IRON);
          });
          return;
        }
        tier(b, s, CW, CD, 0.2, 3, 14, 6, 3, 7);
      },
    ],
    [
      4,
      8,
      (b, s) => {
        // the upper floor stands back; a flat iron roof between
        const g = s > 6;
        two((k) => {
          b.at(k * 8.6, 0, 0, 0, () => tier(b, s, 9.8, 7.4, 3.2, 3, 5, 4, 4, 8));
          if (s > 4) b.at(k * 8.6, 0, 0, 0, () => sides(b, 9.8, CD, (W) => {
            for (let i = 0; i <= (b.far ? 2 : 6); i++) b.bar([(i / (b.far ? 2 : 6) - 0.5) * W, 3.2, 0], [(i / (b.far ? 2 : 6) - 0.5) * W, 3.5, -2.6], 0.12, IRONB);
          }, 'fb')); // prettier-ignore
          if (g)
            two((q) => {
              const x0 = k * 8.6 - 4.9,
                x1 = k * 8.6 + 4.9,
                A = [q > 0 ? x0 : x1, 3.2, q * 6.3],
                B = [q > 0 ? x1 : x0, 3.2, q * 6.3],
                C = [B[0], 3.6, q * 3.7],
                D = [A[0], 3.6, q * 3.7];
              panes(b, A, B, C, D, 5, 1);
              if (!b.far) for (let i = 0; i <= 5; i++) b.bar([x0 + i * 1.96, 3.24, q * 6.3], [x0 + i * 1.96, 3.64, q * 3.7], 0.08, WHITE);
            });
        });
      },
    ],
    // round roofs over the long halls
    [
      6,
      8,
      (b, s) =>
        two((k) =>
          b.at(k * 8.6, 0, 0, H, () => {
            if (s < 8) {
              const n = 6;
              for (let j = 0; j <= (b.far ? 2 : n); j++)
                for (let i = 0; i < 8; i++) {
                  const z = (j / (b.far ? 2 : n) - 0.5) * 9.7,
                    A = (i) => [-Math.cos((i / 8) * PI) * 3.6, 6.2 + Math.sin((i / 8) * PI) * 2.2, z];
                  b.bar(A(i), A(i + 1), 0.13, WHITE);
                }
            } else {
              vault(b, 7.3, 9.7, 6.2, 2.2, GLASS, { glass: 1, g0: 0, n: 7, pane: 1.7, rib: WHITE, ribs: 5, rw: 0.1, ends: [] });
              b.at(0, 0, k * 4.83, k > 0 ? 0 : PI, () => fanOf(b, 7.3, 6.2, 2.2, IRONB));
            }
          }),
        ),
    ],
    // the cross hall
    [
      5,
      8,
      (b, s) => {
        const W = 7.4,
          D = CD + 0.7,
          Y = s === 5 ? 5.4 : 8.3;
        two((k) => {
          for (let i = 0; i <= (b.far ? 2 : 5); i++) b.box((k * W) / 2, 0.2, (i / (b.far ? 2 : 5) - 0.5) * (D - 0.2), 0.28, Y, 0.28, WHITE);
          if (s > 5) for (const y of [3.2, 6.2, 8.3]) b.box((k * W) / 2, y - 0.14, 0, 0.3, 0.28, D, IRONB);
          if (s > 7) b.at((k * W) / 2, 0, 0, k * H, () => panes(b, [-D / 2, 6.3, 0], [D / 2, 6.3, 0], [D / 2, 8.3, 0], [-D / 2, 8.3, 0], 6, 1));
          if (s > 6)
            b.at(0, 0, (k * D) / 2, k > 0 ? 0 : PI, () => {
              panes(b, [-W / 2, 3.4, -0.04], [W / 2, 3.4, -0.04], [W / 2, 8.3, -0.04], [-W / 2, 8.3, -0.04], 6, 3);
              for (let i = 1; i < 6; i++) b.box((i / 6 - 0.5) * W, 3.4, 0, 0.12, 4.9, 0.12, WHITE, { f: 'flr' });
              for (const y of [3.2, 5, 6.7, 8.2]) b.box(0, y, 0.02, W, 0.18, 0.16, IRONB, { f: 'ftu' });
            });
        });
        if (s === 5) return;
        if (s < 8) {
          const n = b.far ? 2 : 6;
          for (let j = 0; j <= n; j++)
            for (let i = 0; i < 10; i++) {
              const z = (j / n - 0.5) * D,
                A = (i) => [-Math.cos((i / 10) * PI) * 3.7, 8.4 + Math.sin((i / 10) * PI) * 3.7, z];
              b.bar(A(i), A(i + 1), 0.17, WHITE);
            }
          for (const i of [2, 5, 8]) b.bar([-Math.cos((i / 10) * PI) * 3.7, 8.4 + Math.sin((i / 10) * PI) * 3.7, -D / 2], [-Math.cos((i / 10) * PI) * 3.7, 8.4 + Math.sin((i / 10) * PI) * 3.7, D / 2], 0.13, IRONB); // prettier-ignore
        } else {
          vault(b, W, D, 8.4, 3.75, GLASS, { glass: 1, g0: 0, n: 10, pane: 1.4, rib: WHITE, ribs: 7, rw: 0.13, ends: [] });
          two((k) => b.at(0, 0, (k * D) / 2, k > 0 ? 0 : PI, () => fanOf(b, W, 8.4, 3.75, WHITE)));
          // the sides of the cross hall above the low roofs
          two((k) => two((q) => b.at((k * W) / 2, 0, q * 5.2, k * H, () => panes(b, [-1.5, 3.3, 0], [1.5, 3.3, 0], [1.5, 6.3, 0], [-1.5, 6.3, 0], 2, 2)))); // prettier-ignore
        }
      },
    ],
    [
      9,
      9,
      (b) => {
        // crests along the roofs, entrances, trees that show through, fountains in front
        // raised lights along the ridges, and crests of gold on them
        vault(b, 2.6, 13.2, 12.35, 0.9, GLASS, { glass: 1, g0: 0, n: 6, pane: 2.2, rib: WHITE, ribs: 6, rw: 0.1, ends: [] });
        two((k) => b.box(k * 1.3, 11.5, 0, 0.12, 0.9, 13.2, IRONB, { f: 'lr' }));
        two((k) => b.at(0, 0, k * 6.6, k > 0 ? 0 : PI, () => {
          b.poly(arc(0, 11.6, 2.6, 1.65, 1, 6).map((p) => [...p, 0]), WHITE); // prettier-ignore
          b.lathe(0, 12.9, -0.2, [[0.2, 0], [0.08, 0.4], [0.24, 0.7], [0, 1.6]], 6, GOLD, { flat: false }); // prettier-ignore
        })); // prettier-ignore
        b.box(0, 13.2, 0, 0.14, 0.3, 13, GOLD);
        two((k) => {
          b.at(0, 0.16, k * 6.7, k > 0 ? 0 : PI, () => {
            for (let i = 0; i < 3; i++) b.box(0, 0, 0.35 - i * 0.1, 5.4 - i * 0.4, 0.12 * (i + 1), 0.9 - i * 0.2, TRIM, { f: 'flrt' });
            for (let i = 0; i < 3; i++) {
              b.poly(arc((i - 1) * 1.9, 0.3, 1.5, 2.6, 1, 6).map((p) => [...p, 0.1]), GOLD); // prettier-ignore
              b.poly(arc((i - 1) * 1.9, 0.3, 1.2, 2.4, 1, 6).map((p) => [...p, 0.13]), i === 1 ? '#5a3a28|1' : GLASS); // prettier-ignore
            }
          });
          if (b.far) return;
          b.box(k * 8.6, 8.35, 0, 9.7, 0.18, 0.14, GOLD);
          for (let i = 0; i < 6; i++) statue(b, k * (4.6 + i * 1.7), 0.16, 6.75, 0.85, i % 2 ? BRASS : TRIM, 0, i % 3);
          tree(b, k * 1.9, 1.2, 5.2, '#5d8a3e|7');
          for (const x of [5.4, 8.6, 11.8]) b.lathe(k * x, 6.35, 3.6, [[0.2, 0], [0.05, 0.3], [0.04, 1.2]], 5, GOLD, { flat: false }); // prettier-ignore
        });
        basin(b, 0, 2.6, 1.2, 0.2, '#c5dfe6|11', 1, 12);
        jet(b, 0, 0.5, 2.6, 2.6);
      },
    ],
  ],
  lamps: () => [[0, 5, 5.8, 2.4], [-8, 3, 5.4, 1.8], [8, 3, 5.4, 1.8], [-8, 3, -5.4, 1.6], [8, 3, -5.4, 1.6], [0, 9, 0, 2.6]], // prettier-ignore
  flags: [[6.3, -13.3, 3.6, 1.3, 1], [6.3, 13.3, 3.6, 1.3, 1], [6.3, -13.3, -3.6, 1.3, 1], [6.3, 13.3, -3.6, 1.3, 1]], // prettier-ignore
  eco: 1,
});

// ================================================================ Grand Terminus. 26 x 18: a stone front with a great round window and a clock tower, behind it two halls of iron over the rails
const shedRib = (b, x, z, w, y, h, m = '#5a3f38|9', t = 0.18) => {
  const n = b.far ? 4 : 9,
    A = (i, k = 1) => [x - Math.cos((i / n) * PI) * (w / 2) * k, y + Math.sin((i / n) * PI) * h * k, z];
  for (let i = 0; i < n; i++) {
    b.bar(A(i), A(i + 1), t, m);
    if (!b.far) {
      b.bar(A(i, 0.9), A(i + 1, 0.9), t * 0.55, m);
      b.bar(A(i, 0.9), A(i + 1), t * 0.4, m);
    }
  }
};
add('grandline', {
  full: 17.4,
  tops: [0, 0, 0.7, 2.0, 3.8, 5.6, 7.6, 9.4, 10, 17],
  sides: [
    [-8.6, 8.75, 0, 3, 0, 5.6],
    [0, 8.95, 0, 3, 2, 9.4],
    [10.4, 9.1, 0, 1, 0, 14],
    [-12.95, 5.6, -H, 2, 0, 5.6],
  ],
  crane: [[-6.2, -2, 0.1, 2.6, 'gw_derrick', 1.05, 2, 6], [6.2, -4, 0.1, 0.4, 'gw_derrick', 1.05, 2, 6]], // prettier-ignore
  yard: [['gw_girders', -11.6, -7.4, 0], ['gw_bricks', 11.6, -7.6, 0.2], ['gw_hut', 11.3, -4.6, -H]], // prettier-ignore
  parts: [
    // rails and platforms
    [
      2,
      4,
      (b, s) => {
        plate(b, 25.8, 17.8, s < 4 ? SOIL : '#8f8778|4', 0.08);
        if (s === 2) {
          b.at(0, 0, 6, 0, () => footing(b, 25, 4.4, 0.9));
          for (let i = 0; i < 6; i++) two((k) => b.box(k * 12.2, 0, -8 + i * 2.2, 0.9, 0.6, 0.9, STONE));
          return;
        }
        for (const x of [-9.6, -5.4, 2.6, 6.8]) track(b, x + 0.6, -2.6, 12.4, 0, 0.08);
        for (const x of [-7, 0, 9.4]) b.box(x, 0.08, -2.6, x ? 1.9 : 2.3, 0.45, 12.2, PAVE);
      },
    ],
    // the front house
    [
      3,
      8,
      (b, s) =>
        b.at(0, 0, 6, 0, () => {
          const h = [0, 0, 0, 1.8, 3.6, 5.4, 5.4, 5.4, 5.4][s],
            raw = s < 6;
          two((k) =>
            b.at(k > 0 ? 6.95 : -8.4, 0, 0, 0, () => {
              const w = k > 0 ? 5.1 : 8.2,
                m = k > 0 ? 3 : 5;
              shell(b, w, 4.2, 0, h, 0.45, BRICK, { rag: raw ? 0.7 : 0 });
              if (s < 4) return;
              sides(b, w, 4.2, (W, q) => {
                if (q === (k > 0 ? 'l' : 'r')) return;
                const n = q === 'f' || q === 'b' ? m : 2;
                openings(b, I, W - 0.4, n, 0.5, 0.95, 1.9, { a: 1, raw, e: 0.13, hood: 1 });
                b.box(0, 2.85, 0.05, W + 0.1, 0.24, 0.14, TRIM, { f: 'ftu' });
                if (h > 4) openings(b, I, W - 0.4, n, 3.4, 0.8, raw ? 0.9 : 1.3, { a: 0, raw, e: 0.1, cols: 2 });
                if (!raw) pilasters(b, W, n, 0.1, 5.1, STONE, 0.3);
              });
              if (!raw) cornice(b, w, 4.2, 5.4, 0.9);
              if (s === 7) hipFrame(b, w, 4.2, 5.75, [[0, 0], [0.5, 1.2], [1.6, 1.6]], { step: 1.4 }); // prettier-ignore
            }),
          );
          // the middle with its gate as high as a church
          const H2 = [0, 0, 0, 2.2, 4.2, 6.0, 8.6, 8.6, 8.6][s];
          b.at(0, 0, 0.2, 0, () => {
            const w = 8.8,
              d = 4.8;
            if (s < 6) {
              two((k) => b.box(k * 3.95, 0, 0, 0.9, H2, d, STONE));
              for (const x of [-1.25, 1.25]) b.box(x, 0, 2.1, 0.55, Math.min(H2, 3), 0.6, STONE);
              if (s === 5) b.at(0, 0, 2.2, 0, () => shedRib(b, 0, 0, 7, 3.4, 3.5, PALE, 0.2));
            } else
              for (const z of [2.4, -1.9])
                b.at(0, 0, z, 0, () => arcade(b, w, 1, 0, H2, 0.5, STONE, { shut: s > 7, pier: 0.95, head: 0.9, key: TRIM, n: 14 }));
            if (s < 6) return;
            two((k) => b.box((k * w) / 2 - k * 0.2, 0, 0, 0.4, H2, d - 0.6, STONE, { f: 'lr' }));
            two((k) => b.at(k * 3.95, 0, 2.42, 0, () => {
              pillar(b, -0.22, 0.6, 0.16, 0.17, 6.6);
              pillar(b, 0.26, 0.6, 0.16, 0.17, 6.6);
              b.box(0, 0, 0.12, 1.1, 0.6, 0.6, '#a89e8a|4');
              b.box(0, 7.2, 0.12, 1.1, 0.3, 0.6, TRIM);
            })); // prettier-ignore
            cornice(b, w, d, 8.5, 1.2);
            if (s === 7) b.at(0, 0, 0, H, () => rafters(b, d, w, 9, 1.4, 1.2));
          });
        }),
    ],
    // ribs over the rails, one after another, then skin and glass
    [
      5,
      8,
      (b, s) =>
        two((k) => {
          const w = 11.6,
            n = b.far ? 5 : 7,
            L = 12.4,
            upto = s === 5 ? 0.45 : 1;
          for (let j = 0; j <= n; j++) {
            if (j / n > upto) continue;
            const z = 3.6 - (j / n) * L;
            shedRib(b, k * 6.1, z, w, 3.2, 5, '#5a3f38|9', 0.2);
            for (const x of [0.3, 11.9]) b.lathe(k * x, 0.1, z, [[0.24, 0], [0.12, 0.35], [0.12, 2.9], [0.26, 3.2]], 6, '#5a3f38|9', { flat: false }); // prettier-ignore
          }
          if (s < 7) return;
          b.at(k * 6.1, 0, -2.6, 0, () => {
            const g = s > 7;
            if (g) vault(b, w, L, 3.2, 5.1, LEAD, { glass: 1, g0: 3, n: 10, pane: 1.3, rib: '#5a3f38|9', ribs: 7, rw: 0.1, ends: [] });
            else vault(b, w, L * 0.99, 3.2, 5.05, PALE, { n: 8, ends: [] });
            // the open end, glazed above the trains
            if (g)
              b.at(0, 0, -L / 2, PI, () => {
                const A = (i) => [-Math.cos((i / 8) * PI) * (w / 2 - 0.1), 3.2 + Math.sin((i / 8) * PI) * 5, 0];
                for (let i = 1; i < 7; i++) if (i !== 0) panes(b, [A(i)[0], 4.6, 0], [A(i + 1)[0], 4.6, 0], A(i + 1), A(i), 1, 2);
                b.box(0, 4.45, 0, w - 1.1, 0.22, 0.2, '#5a3f38|9');
              });
          });
        }),
    ],
    [
      8,
      8,
      (b) =>
        b.at(0, 0, 6, 0, () => {
          two((k) => b.at(k > 0 ? 6.95 : -8.4, 0, 0, 0, () => {
            hips(b, k > 0 ? 5.1 : 8.2, 4.2, 5.75, [[0, 0], [0.45, 1.2], [1.6, 1.6]], '#5c7f72|5', { mats: ['#5c7f72|5', LEAD] });
            const n = k > 0 ? 2 : 4;
            if (!b.far) for (let i = 0; i < n; i++) b.at(0, 0, 0, 0, () => dormer(b, I, (i - (n - 1) / 2) * 1.9, 5.85, 2.02, 0.8, 0.9, { d: 0.7, wall: TRIM, m: LEAD, win: { a: 1 } }));
          })); // prettier-ignore
          b.at(0, 0, 0.2, H, () => gabled(b, 4.9, 8.8, 9, 1.5, '#5c7f72|5', STONE, { ov: 0.1 }));
          // the round window
          b.at(0, 0, b.far ? 2.68 : 2.3, 0, () => {
            const n = b.far ? 6 : 12,
              A = (i, r) => [Math.cos((i / n) * PI) * r, 4.25 + Math.sin((i / n) * PI) * r * 0.98, 0];
            for (let i = 0; i < n; i++) b.poly([A(i, 0.9), A(i, 3.42), A(i + 1, 3.42), A(i + 1, 0.9)], GLASS, { uv: [[0.1, 0.1], [0.1, 0.9], [0.9, 0.9], [0.9, 0.1]] }); // prettier-ignore
            if (!b.far) for (let i = 1; i < n; i++) b.bar(A(i, 0.9), A(i, 3.4), 0.11, TRIM);
            b.box(0, 3.95, 0, 6.9, 0.3, 0.3, TRIM);
            clock(b, 4.95, 0.85, 0.08);
            for (const x of [-2.2, 0, 2.2]) {
              b.plate(x, 0, 1.6, 2.7, '#5a3a28|1', 0.0);
              b.plate(x, 2.8, 1.6, 0.9, GLASS, 0.0);
            }
            for (const x of [-3.2, -1.1, 1.1, 3.2]) b.box(x, 0, 0.05, 0.42, 3.95, 0.3, STONE, { f: 'flr' });
          });
        }),
    ],
    // the clock tower
    [
      5,
      9,
      (b, s) =>
        b.at(10.9, 0, 6.8, 0, () => {
          const h = [0, 0, 0, 0, 0, 6.8, 8.6, 10.6, 12.2, 12.2][s],
            w = 2.9;
          shell(b, w, w, 0, h, 0.45, BRICK, { rag: s < 8 ? 0.6 : 0 });
          for (const [x, z] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) b.box((x * w) / 2, 0, (z * w) / 2, 0.5, h - 0.7, 0.5, STONE); // prettier-ignore
          sides(b, w, w, () => {
            for (const y of [1, 3.6, 6.2]) if (y + 1.6 < h) win(b, I, 0, y, 0.7, 1.5, { a: 1, e: 0.1 });
            if (s > 7) clock(b, 10.6, 1.0, 0.06);
          });
          if (s < 8) return;
          cornice(b, w, w, 12, 1);
          if (s === 8)
            hipFrame(b, 3.1, 3.1, 12.4, [[0, 0], [0.4, 1.2], [1.5, 3]], { step: 1.1 }); // prettier-ignore
          else {
            hips(b, 3.2, 3.2, 12.4, [[0, 0], [0.3, 0.9], [0.8, 1.7], [1.6, 4.2]], '#5c7f72|5'); // prettier-ignore
            for (const [x, z] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) b.lathe(x * 1.45, 12.3, z * 1.45, [[0.26, 0], [0.22, 0.7], [0, 1.6]], 6, STONE); // prettier-ignore
            finial(b, I, 0, 16.4, 0, 1.6);
          }
        }),
    ],
    // trains, people's things, figures over the gate
    [
      9,
      9,
      (b) => {
        loco(b, -9.0, 0.2, -7.4, PI, '#2f5148|9', 1.15);
        for (let i = 0; i < 2; i++) coach(b, -9.0, 0.2, -4.2 + i * 3.1, 0, C1, 1.1);
        loco(b, 7.4, 0.2, -7.2, PI, '#6e2f2a|9', 1.15);
        coach(b, 7.4, 0.2, -4, 0, C2, 1.1);
        b.at(0, 9.2, 8.2, 0, () => {
          statue(b, 0, 0.9, 0, 1.6, GOLD, 0, 1);
          two((k) => statue(b, k * 3.9, -0.1, 0.1, 1.15, TRIM, k * 0.3, 0));
          if (!b.far) two((k) => b.at(k * 0.75, 1.3, 0, k * 0.5, () => wheel(b, 0, 0, 0, 0.5, 0.1, GOLD, { n: 12, sp: 3 })));
        });
        if (b.far) return;
        for (let i = 0; i < 4; i++) two((k) => lampPost(b, I, k * (2.1 + i * 2.5), 8.75, 1.4));
        for (const [x, z] of [[0.3, 0.8], [-0.4, -2], [0.2, -5.4]]) { crate(b, x, 0.53, z, 0.4, x); b.box(x + 0.5, 0.53, z, 0.3, 0.35, 0.5, '#7a4a30|1'); } // prettier-ignore
      },
    ],
  ],
  lamps: () => [[0, 3.2, 9, 2], [-4.6, 1.5, 9, 1], [4.6, 1.5, 9, 1], [10.9, 10.6, 8.6, 1.8], [-6, 3.4, -8.6, 2.2], [6, 3.4, -8.6, 2.2]], // prettier-ignore
  smoke: () => [[-9, 1.9, -8.4, 0.9], [7.4, 1.9, -8.2, 0.9]], // prettier-ignore
  flags: [[7.3, -8.4, 6, 1.6, 1.3], [7.3, 6.9, 6, 1.6, 1.2]], // prettier-ignore
  eco: 2,
});

// ================================================================ Museum of the World. 24 x 16: steps, eight columns, a dome; before it the great things of every conquered people
const MU = '#dcd3bf|4|1.5';
add('museum', {
  full: 15.8,
  tops: [0, 0, 1.0, 2.6, 4.2, 6.0, 7.2, 9.6, 13, 15.6],
  sides: [
    [-8.2, 4.3, 0, 3, 1, 6.6],
    [8.2, 4.3, 0, 3, 1, 6.6],
    [0, -7.65, PI, 6, 0, 6.6],
    [-11.75, -1.8, -H, 4, 0, 6.6],
    [11.75, -1.8, H, 4, 0, 6.6],
  ],
  crane: [[-4.8, 6.4, 0, 2.8, 'gw_derrick', 1, 2, 7], [0, -1.6, 1, 0.5, 'gw_derrick', 1.35, 5, 7]], // prettier-ignore
  yard: [['gw_bricks', 9.6, 7, 0.1], ['c_wblocks', 6, 6.7, 0.3], ['gw_hut', -10, 6.8, 0]], // prettier-ignore
  parts: [
    [
      2,
      6,
      (b, s) => {
        plate(b, 23.8, 15.8, PAVE, 0.1);
        const h = [0, 0, 0, 1.4, 3.0, 4.4, 5.4][s],
          raw = s < 6;
        if (s === 2) {
          b.at(0, 0, -1.8, 0, () => footing(b, 23, 11, 1.1, 0.8));
          b.at(0, 0, -1.8, 0, () => footing(b, 8, 11, 1, 0.8));
          return;
        }
        // the base
        b.at(0, 0, -1.8, 0, () => {
          b.box(0, 0, 0, 23.2, 1.05, 11.4, STONE, { in: 0.08 });
          b.box(0, 1.05, 0, 23.3, 0.12, 11.5, TRIM);
        });
        two((k) =>
          b.at(k * 7.9, 1.15, -1.8, 0, () => {
            const w = 7.2,
              d = 10.8;
            shell(b, w, d, 0, h, 0.5, MU, { rag: raw ? 0.7 : 0 });
            if (s < 5) return;
            sides(b, w, d, (W, q) => {
              if (q === (k > 0 ? 'l' : 'r')) return;
              const n = q === 'l' || q === 'r' ? 6 : 4;
              if (raw) return openings(b, E, W - 0.5, n, 0.8, 0.8, 2.6, { raw });
              // niches with figures between half columns
              for (let i = 0; i < n; i++) {
                const x = ((i + 0.5) / n - 0.5) * (W - 0.5);
                if (i % 2 || b.far) win(b, E, x, 0.8, 0.85, 2.7, { a: 1, hood: 1, e: 0.12 });
                else {
                  b.poly(arc(x, 0.7, 1.05, 2.9, 1, 6).map((p) => [...p, 0.02]), '#a3957c|3'); // prettier-ignore
                  statue(b, x, 0.7, 0.16, 1.25, TRIM, 0, i % 3);
                }
              }
              for (let i = 0; i <= n; i++) pillar(b, (i / n - 0.5) * (W - 0.4), 0, 0.12, 0.2, 4.6);
              b.box(0, 4.6, 0.12, W + 0.3, 0.8, 0.5, MU, { f: 'flrtu' });
              // a band of small reliefs
              if (!b.far)
                for (let i = 0; i < n * 3; i++)
                  b.box(((i + 0.5) / (n * 3) - 0.5) * W, 4.85, 0.39, 0.3, 0.32, 0.05, i % 2 ? GOLD : TRIM, { f: 'flrt' });
            });
            if (s > 5) cornice(b, w + 0.4, d + 0.4, 5.4, 1);
          }),
        );
        // the middle block
        b.at(0, 1.15, -2.4, 0, () => {
          const H2 = [0, 0, 0, 1.6, 3.4, 5.2, 6.4][s];
          shell(b, 8.7, 9.6, 0, H2, 0.6, MU, { rag: raw ? 0.6 : 0 });
          if (s > 4) b.at(0, 0, 4.8, 0, () => door(b, E, 0, 1.8, 3.6, { a: 1, steps: 0 }));
          if (s > 5) cornice(b, 8.7, 9.6, 6.3, 1);
          // the back looks on a garden: tall windows, half columns, a doorway with a gable
          if (s > 5)
            b.at(0, 0, -4.8, PI, () => {
              for (let i = 0; i < 5; i++) if (i !== 2) win(b, E, (i - 2) * 1.62, 1.1, 0.9, 3.6, { a: 1, hood: 1, e: 0.12 });
              for (let i = 0; i < 6; i++) pillar(b, (i - 2.5) * 1.62, 0, 0.14, 0.22, 5.4);
              door(b, E, 0, 1.1, 2.7, { a: 1, steps: 0 });
              if (!b.far) for (let i = 0; i < 13; i++) b.box((i - 6) * 0.62, 5.6, 0.06, 0.3, 0.32, 0.08, i % 2 ? GOLD : TRIM, { f: 'flrt' });
            });
        });
      },
    ],
    // steps and columns
    [
      3,
      7,
      (b, s) =>
        b.at(0, 0, 3.4, 0, () => {
          const n = s < 5 ? 3 : 8;
          for (let i = 0; i < n; i++)
            b.box(0, 0, 0.7 + (n - i) * (2.6 / n) * 0.5, 9.6, (1.15 * (i + 1)) / n, (n - i) * (2.6 / n), TRIM, { f: 'flrt' });
          two((k) => b.box(k * 5.3, 0, 1.5, 1, 1.3, 3.2, STONE));
          b.box(0, 0, -0.2, 9.8, 1.15, 2.4, STONE);
          const part = [0, 0, 0, 0.25, 0.55, 0.9, 1, 1][s];
          for (let i = 0; i < 8; i++) pillar(b, (i / 7 - 0.5) * 8.4, 1.15, 0.4, 0.33, 5.2, TRIM, part);
          if (s < 6) return;
          b.box(0, 6.35, -0.1, 9.4, 0.7, 1.9, MU);
          if (s === 7) {
            b.slab([[-4.9, 7.05], [4.9, 7.05], [0, 9.1]], -1.0, 0.85, MU, {}); // prettier-ignore
            two((k) => b.bar([k * 5.0, 7.1, -0.05], [0, 9.2, -0.05], 2.2, TRIM, { h: 0.16 }));
          }
        }),
    ],
    // drum and dome
    [
      7,
      9,
      (b, s) =>
        b.at(0, 7.9, -2.4, 0, () => {
          b.box(0, 0, 0, 7.6, 0.5, 7.6, MU);
          const h = s === 7 ? 1.4 : 2.4;
          b.lathe(0, 0.5, 0, [[3.1, 0], [3.1, h], [2.7, h]], 20, MU, { flat: false }); // prettier-ignore
          ring(12, (x, z, q) => {
            pillar(b, x * 3.25, 0.5, z * 3.25, 0.15, h);
            if (!b.far && s > 7)
              b.at(Math.sin(q + 0.26) * 3.08, 0.5, Math.cos(q + 0.26) * 3.08, q + 0.26, () => win(b, E, 0, 0.5, 0.6, 1.4, { a: 1 }));
          });
          if (s === 7) return;
          b.lathe(0, 2.9, 0, [[3.1, 0], [3.5, 0.1], [3.5, 0.3], [3.15, 0.36]], 20, TRIM, { flat: false }); // prettier-ignore
          if (s === 8) {
            const n = b.far ? 6 : 14;
            ring(n, (x, z) => {
              for (let j = 0; j < 4; j++) {
                const A = (i) => [x * Math.cos((i / 4) * H) * 3.05, 3.2 + Math.sin((i / 4) * H) * 3, z * Math.cos((i / 4) * H) * 3.05];
                b.bar(A(j), A(j + 1), 0.15, PALE);
              }
            });
            return;
          }
          dome(b, { ...E, dome: '#6ba08f|9', trim: GOLD }, 0, 3.2, 0, 3.1, { n: 20, ribs: 10, rib: '#89b8a8|9', lantern: 1, k: 1.0, form: 'round' });
        }),
    ],
    [
      8,
      8,
      (b) => {
        two((k) =>
          b.at(k * 7.9, 1.15, -1.8, 0, () => {
            b.at(0, 0.3, 0, 0, () => sides(b, 7.4, 11, (W) => rail(b, W, 5.5, TRIM, { step: 0.75 })));
            // long roof lights over the rooms
            b.box(0, 5.4, 0, 6.6, 0.1, 10.2, LEAD, { f: 't' });
            two((q) => panes(b, [q * 1.5, 5.5, q * -4.4], [q * 1.5, 5.5, q * 4.4], [0, 6.5, q * 4.4], [0, 6.5, q * -4.4], 7, 1));
            two((q) => b.poly(flip(q, [[-1.5, 5.5, q * 4.4], [1.5, 5.5, q * 4.4], [0, 6.5, q * 4.4]]), WHITE)); // prettier-ignore
          }),
        );
        b.at(0, 1.15, -2.4, 0, () => b.box(0, 6.7, 0, 8.4, 0.12, 9.3, LEAD, { f: 't' }));
      },
    ],
    // what the peoples left: a needle of stone, a winged bull, a carved post, a great bell, a stone head
    [
      9,
      9,
      (b) => {
        b.at(-9.2, 0.1, 6.0, 0, () => {
          b.box(0, 0, 0, 1.3, 0.6, 1.3, STONE);
          b.lathe(0, 0.6, 0, [[0.48, 0], [0.32, 4.2], [0, 4.8]], 4, '#c08a6c|4', { flat: true }); // prettier-ignore
          b.lathe(0, 4.75, 0, [[0.36, 0], [0, 0.7]], 4, GOLD, { flat: true }); // prettier-ignore
        });
        b.at(9.2, 0.1, 6.0, 0, () => {
          b.box(0, 0, 0, 1.2, 0.6, 1.2, STONE);
          for (let i = 0; i < 4; i++) {
            b.box(0, 0.6 + i * 0.95, 0, 0.66, 0.95, 0.6, ['#a5432f|1', '#3f7d78|1', '#d3a437|1', '#7a4a30|1'][i], { in: 0.05 });
            if (!b.far) {
              b.box(0, 0.85 + i * 0.95, 0.36, 0.2, 0.34, 0.24, '#e9dfc6|1');
              two((k) => b.box(k * 0.18, 1.2 + i * 0.95, 0.31, 0.14, 0.12, 0.06, '#e9dfc6|0'));
              if (i % 2) two((k) => b.slab(flip(k, [[0, 0], [0.9, 0.35], [0.8, 0.6], [0, 0.4]].map((p) => [k * (0.3 + p[0]), 1.0 + i * 0.95 + p[1]])), -0.05, 0.05, '#c9713a|1')); // prettier-ignore
            }
          }
        });
        two((k) =>
          b.at(k * 5.3, 1.3, 4.7, 0, () => {
            // winged bulls at the stairs
            b.box(0, 0, -0.1, 0.62, 0.9, 1.5, '#c9b48a|4', { in: 0.06 });
            b.box(0, 0.85, 0.5, 0.5, 0.75, 0.5, '#c9b48a|4', { in: 0.05 });
            b.lathe(0, 1.55, 0.55, [[0.2, 0], [0.24, 0.3], [0.3, 0.4], [0.24, 0.62], [0, 0.66]], 7, GOLD, { flat: false }); // prettier-ignore
            if (!b.far) two((q) => b.at(q * 0.34, 0.75, -0.1, q * H, () => b.slab(flip(-q, [[-0.5, 0], [0.7, 0.1], [0.9, 0.75], [0.3, 0.6], [-0.4, 0.3]].map((p) => [p[0] * -q, p[1]])), 0, 0.08, '#d8c8a2|4'))); // prettier-ignore
          }),
        );
        b.at(-3.6, 0.1, 7.2, 0, () => {
          for (const x of [-0.75, 0.75]) b.bar([x, 0, 0], [x * 0.9, 1.7, 0], 0.15, '#8a3a2e|1');
          b.box(0, 1.65, 0, 2.2, 0.2, 0.3, '#8a3a2e|1');
          b.lathe(0, 0.45, 0, [[0.6, 0], [0.45, 0.35], [0.38, 0.8], [0.15, 1.1], [0, 1.2]], 10, '#6f9c86|9', { flat: false, soft: 1 }); // prettier-ignore
        });
        b.at(3.6, 0.1, 7.1, 0.0, () => {
          b.box(0, 0, 0, 1.2, 1.6, 1.0, '#7f7b72|10', { in: 0.14 });
          b.box(0, 0.98, 0.5, 0.96, 0.18, 0.2, '#6f6b62|10');
          b.box(0, 0.5, 0.52, 0.24, 0.55, 0.26, '#7f7b72|10', { in: 0.04 });
          b.box(0, 0.24, 0.5, 0.56, 0.12, 0.12, '#6f6b62|10');
          b.box(0, 1.55, 0, 0.8, 0.4, 0.8, '#a5583c|10');
        });
        if (b.far) return;
        b.lathe(0, 7.55, 4.29, [[0.5, 0], [0, 0.03]], 10, GOLD); // prettier-ignore
        b.at(0, 7.1, 4.3, 0, () => {
          for (const [x, k, p] of [[0, 1.25, 1], [-1.2, 0.95, 0], [1.2, 0.95, 0], [-2.2, 0.62, 2], [2.2, 0.62, 2]]) statue(b, x, -0.1, 0.1, k, GOLD, 0, p); // prettier-ignore
        });
      },
    ],
  ],
  lamps: () => [[-2.4, 3.4, 5.2, 1.8], [2.4, 3.4, 5.2, 1.8], [-8, 3, 4.6, 1.3], [8, 3, 4.6, 1.3], [0, 14.6, -2.4, 2.4]], // prettier-ignore
  flags: [[7.2, -7.9, -1.8, 2, 1.4], [7.2, 7.9, -1.8, 2, 1.4]], // prettier-ignore
  eco: 1,
});

// ================================================================ The Great Dam. 34 x 10: cast in blocks between two cliffs, a lake behind, water over the middle, a power house at its foot
const DN = 13,
  DX = (i) => -12.6 + (i * 25.2) / DN,
  DZ = (x) => -1.4 - 1.5 * (1 - (x / 12.6) ** 2),
  dface = (y) => 4.3 - 3.5 * Math.pow(Math.max(0, y) / 12, 0.72),
  dblock = (b, i, h, m = CONC) => {
    const x0 = DX(i) + 0.02,
      x1 = DX(i + 1) - 0.02,
      ys = [0.25, 0.5, 0.75, 1].map((k) => k * h);
    b.sweep([[x0, DZ(x0)], [x1, DZ(x1)]], [[dface(0) + 0.1, -0.7], [dface(0), 0], ...ys.map((y) => [dface(y), y]), [-1.2, h], [-1.5, -0.7]], m, { j: 0.05 }); // prettier-ignore
  },
  spill = (i) => i > 4 && i < 8;
add('dam', {
  full: 17,
  tops: [0, 0, 1, 3.6, 6.2, 8.6, 10.6, 12.6, 16, 17],
  sides: [
    [-6.4, 3.0, 0, 3, 0, 5],
    [6.4, 3.0, 0, 3, 0, 5],
  ],
  crane: [[-10.4, 3.7, 0, 1.1, 'gw_towercrane', 1.05, 2, 7], [9.8, 3.8, 0, -1.2, 'gw_towercrane', 1.2, 3, 8]], // prettier-ignore
  yard: [['gw_hut', -1.4, 4.4, 0], ['gw_girders', 3.2, 4.3, H]], // prettier-ignore
  parts: [
    [
      2,
      2,
      (b) => {
        // the cliffs were always there
        for (const [x, z, w, d, h, n] of [
          [-14, -1.2, 6, 7, 13.4, 1],
          [14, -1.1, 6, 7, 14.2, 5],
          [-14.9, 2.5, 4.6, 4.8, 8.4, 3],
          [14.9, 2.7, 4.6, 4.6, 6.8, 8],
          [-14.6, -3.0, 4, 3.6, 10.6, 2],
          [14.6, -3.1, 4, 3.6, 11, 6],
        ]) {
          // prettier-ignore
          crag(b, x, z, w, d, h, n, ROCK, { flat: 1 });
          if (!b.far) crag(b, x, z, w * 0.62, d * 0.62, h + 0.35, n + 20, '#76834c|7', { flat: 1, y: h - 0.6, n: 7 }); // grass on top
        }
        // the old bed of the river behind the wall
        for (const [x, w, h, n] of [[-9, 8, 2.4, 11], [-2, 8, 1.8, 12], [5, 8, 2, 13], [10.6, 6, 2.6, 14]]) crag(b, x, -4.6, w, 2.6, h, n, '#7f7a6a|10', { flat: 1, n: 7 }); // prettier-ignore
        plate(b, 27, 9, '#8a7a5c|8', 0.06, 0, 0.4);
        if (!b.far) for (const [x, y, z, h] of [[-15, 13.5, -1.2, 1.9], [-13.6, 13.4, -2.8, 1.4], [14.9, 14.3, -0.6, 1.8], [13.8, 14.2, -2.6, 1.3], [-15, 8.5, 2.6, 1.5], [15, 6.9, 2.9, 1.6]]) b.at(x, y, z, 0, () => tree(b, 0, 0, h)); // prettier-ignore
      },
    ],
    [
      2,
      8,
      (b, s) => {
        const top = [0, 0, 0.9, 2.9, 5.3, 7.6, 9.8, 12, 12][s];
        for (let i = 0; i < DN; i++) {
          const h = s < 7 ? top + (i % 2 ? 0.9 : -0.5) + (spill(i) && s > 5 ? -1.2 : 0) : spill(i) ? 10 : 12;
          dblock(b, i, Math.max(0.5, Math.min(12, h)), i % 2 ? CONC : '#aaa69a|3');
          for (const c of b.ch.slice(-2)) c.area += 60; // the wall stays whole, far away too
          // boards round the block that is being cast
          if (s < 7 && i % 2 && !b.far) {
            const x = (DX(i) + DX(i + 1)) / 2;
            b.box(x, h - 0.3, DZ(x) + dface(h) + 0.04, 1.9, 0.75, 0.08, PALE);
            b.box(x, h - 0.3, DZ(x) - 1.24, 1.9, 0.75, 0.08, PALE);
          }
        }
        if (s < 7) return;
        // the road on top
        for (let i = 0; i < DN; i++) {
          const x0 = DX(i),
            x1 = DX(i + 1);
          for (const q of [0.75, -1.15]) b.bar([x0, 12.5, DZ(x0) + q], [x1, 12.5, DZ(x1) + q], 0.16, TRIM, { h: 0.5 });
          if (spill(i)) b.bar([x0, 12.0, DZ(x0) - 0.2], [x1, 12.0, DZ(x1) - 0.2], 2.0, CONC, { h: 0.4 });
        }
        for (let i = 5; i < 9; i++) b.box(DX(i), 9.6, DZ(DX(i)) + 0.1, 0.5, 2.6, 2.6, CONC);
        if (s < 8) return;
        for (let i = 5; i < 8; i++) {
          const x = (DX(i) + DX(i + 1)) / 2;
          b.box(x, 9.95, DZ(x) - 0.9, 1.5, 1.6, 0.16, '#7d3f33|9');
        }
      },
    ],
    // the towers in the lake and the power house
    [
      6,
      9,
      (b, s) => {
        const h = [0, 0, 0, 0, 0, 0, 11, 12.6, 15, 15][s];
        two((k) =>
          b.at(k * 6.2, 0, DZ(6.2) - 1.0, 0, () => {
            b.lathe(0, 6, 0, [[1.15, 0], [1.15, h - 6]], 8, CONC, { flat: true }); // prettier-ignore
            b.lathe(0, h, 0, [[1.15, 0], [0, 0.01]], 8, TRIM, { flat: true }); // prettier-ignore
            if (s < 8) return;
            if (!b.far) ring(8, (x, z, q) => b.at(x * 1.07, 12.4, z * 1.07, q, () => b.plate(0, 0, 0.34, 1.9, GLASS, 0.02)), PI / 8);
            b.lathe(0, 15, 0, [[1.15, 0], [1.45, 0.2], [1.45, 0.42], [1.0, 0.5], [0.85, 0.95], [0, 1.25]], 8, s > 8 ? '#6ba08f|9' : TRIM, { flat: true }); // prettier-ignore
            if (s > 8)
              b.lathe(
                0,
                16.1,
                0,
                [
                  [0.12, 0],
                  [0, 1],
                ],
                5,
                GOLD,
              );
          }),
        );
        const H1 = [0, 0, 0, 0, 0, 0, 1.2, 2.6, 3.4, 3.4][s];
        two((k) =>
          b.at(k * 7.2, 0, 3.55, 0, () => {
            shell(b, 7.6, 2.5, 0, H1, 0.3, CONC, { rag: s < 8 ? 0.4 : 0 });
            if (s < 8) return;
            b.at(0, 0, 1.25, 0, () => {
              for (let i = 0; i < 7; i++) {
                b.plate((i - 3) * 1.05, 0.7, 0.62, 2.1, GLASS, 0.02, { uv: [[0, 0], [1, 0], [1, 2], [0, 2]] }); // prettier-ignore
                b.box((i - 3.5) * 1.05, 0, 0.08, 0.26, 3.5, 0.2, TRIM, { f: 'flrt' });
              }
              b.box(3.68, 0, 0.08, 0.26, 3.5, 0.2, TRIM, { f: 'flrt' });
            });
            b.box(0, 3.4, 0, 7.9, 0.22, 2.8, TRIM);
            b.box(0, 3.6, 0, 6.4, 0.5, 1.4, CONC);
            // pipes down the wall
            for (const x of [-2.6, 0, 2.6]) b.bar([x, 8.4, -4.9 + dface(8.4) + 0.2], [x, 3.4, -4.9 + dface(3.4) + 0.4], 0.62, '#5f6b70|9');
          }),
        );
      },
    ],
    // the lake is full
    [
      9,
      9,
      (b) => {
        // the hills that hold the lake
        for (const [x, z, w, h, n] of [[-9.6, -4.95, 7.6, 11.4, 11], [-3.4, -5.0, 8, 10.9, 12], [3.4, -5.0, 8, 11.2, 13], [9.8, -4.95, 7.4, 11.6, 14]]) crag(b, x, z, w, 1.5, h, n, '#857e6b|10', { flat: 1, n: 8 }); // prettier-ignore
        pond(b, [[-13.2, -2.0], [-8, -3.1], [0, -3.6], [8, -3.1], [13.2, -2.0], [12, -5.4], [-12, -5.4]], 10.6, H); // prettier-ignore
        pond(b, [[-3.4, 5.4], [3.4, 5.4], [3.2, 0.6], [-3.2, 0.6]], 0.14, 0, 18); // prettier-ignore
        for (let i = 5; i < 8; i++) {
          const x = (DX(i) + DX(i + 1)) / 2,
            z = DZ(x),
            Y = [10.5, 9.6, 7.5, 5, 2.4, 0.3],
            n = b.far ? 1 : 3;
          for (let q = 0; q < n; q++) {
            const w = 1.4 / n,
              u = x + (q - (n - 1) / 2) * w,
              p = Y.map((y, j) => [y, z + (j ? dface(Math.min(10, y)) : -0.3) + 0.12 + (j === 5 ? 0.9 : 0) + ((q + i) % 2) * 0.07]);
            for (let j = 0; j < 5; j++) b.poly([[u - w / 2, p[j + 1][0], p[j + 1][1]], [u + w / 2, p[j + 1][0], p[j + 1][1]], [u + w / 2, p[j][0], p[j][1]], [u - w / 2, p[j][0], p[j][1]]], (j + q) % 2 ? FOAM : '#cfe2e6|0'); // prettier-ignore
          }
          for (const [u, v, w, h, n] of [[0, 5.3, 1.9, 0.85, i], [0.5, 6.1, 1.3, 0.5, i + 4], [-0.5, 6.2, 1.1, 0.42, i + 9]]) crag(b, x + u, z + v, w, w * 0.8, h, n, FOAM, { n: 7, y: 0 }); // prettier-ignore
        }
        // two figures of bronze guard the road, a mast carries the wires away
        two((k) => {
          statue(b, k * 2.9, 12.2, DZ(2.9) + 1.0, 1.9, '#7f9a86|9', 0, 1);
          b.at(k * 11.6, 0, 3.6, 0, () => {
            mastOf(b, 0, 0, 0, 0.5, 0.16, 6.4, 4, '#87898a|9');
            for (const y of [5, 6]) b.bar([-1.1, y, 0], [1.1, y, 0], 0.09, '#87898a|9');
          });
          if (!b.far)
            for (let i = 0; i < 4; i++)
              b.bar([k * (4.4 + i * 2.2), 12.6, DZ(4.4 + i * 2.2) + 0.75], [k * (4.4 + i * 2.2), 13.6, DZ(4.4 + i * 2.2) + 0.75], 0.08, IRON);
        });
      },
    ],
  ],
  lamps: (s) => (s > 8 ? [[-6.2, 13.6, -4, 2], [6.2, 13.6, -4, 2], [-7.2, 2, 5.4, 2], [7.2, 2, 5.4, 2], [-4.4, 13.7, -2, 1], [4.4, 13.7, -2, 1], [0, 13, -2, 1]] : []), // prettier-ignore
  flags: [[12.5, 0, -2.2, 2.4, 1.7]], // prettier-ignore
});

// ================================================================ Tomb of the Unknown. 14 x 14: four open arches over a plain stone and a flame that never goes out
const TW = '#e2ddd0|4|1.5';
add('unknown', {
  full: 10.4,
  tops: [0, 0, 0.6, 1.6, 3.6, 5.2, 6.8, 8.2, 9.6, 10],
  sides: [
    [-2.9, 3.75, 0, 1, 1, 8],
    [2.9, 3.75, 0, 1, 1, 8],
    [-2.9, -3.75, PI, 1, 1, 8],
    [2.9, -3.75, PI, 1, 1, 8],
  ],
  crane: [[-5.2, 0.4, 0.4, 1.5, 'gw_derrick', 1, 2, 8]],
  yard: [['c_wblocks', 5.4, 5.6, 0.3], ['c_wblocks', 5.6, -4.8, 1.2], ['gw_hut', -5.0, 5.8, 0]], // prettier-ignore
  parts: [
    [
      2,
      4,
      (b, s) => {
        plate(b, 13.8, 13.8, PAVE, 0.1);
        if (s === 2) {
          footing(b, 11, 11, 0.8, 0.35);
          two((x) => two((z) => b.at(x * 2.7, 0, z * 2.7, 0, () => footing(b, 2.3, 2.3, 0.9, 0.35))));
          return;
        }
        for (let i = 0; i < (s === 3 ? 3 : 6); i++) b.box(0, 0.1 + i * 0.19, 0, 12.4 - i * 0.62, 0.19, 12.4 - i * 0.62, i % 2 ? TW : TRIM);
      },
    ],
    [
      3,
      9,
      (b, s) =>
        b.at(0, s === 3 ? 0.6 : 1.24, 0, 0, () => {
          const w = 7.2,
            h = [0, 0, 0, 0.9, 2.5, 4.1, 6.2, 6.2, 6.2, 6.2][s];
          if (s < 6) {
            two((x) => two((z) => b.at(x * 2.7, 0, z * 2.7, 0, () => {
              b.box(0, 0, 0, 1.8, h, 1.8, TW);
              b.box(0, 0, 0, 2.05, 0.4, 2.05, STONE);
            }))); // prettier-ignore
            if (s === 5) sides(b, w, w, () => b.at(0, 0, -0.9, 0, () => { for (const z of [-0.6, 0.6]) for (let i = 0; i < 6; i++) { const A = (i) => [Math.cos((i / 6) * PI) * 1.75, 3.3 + Math.sin((i / 6) * PI) * 1.75, z]; b.bar(A(i), A(i + 1), 0.16, PALE); if (i) b.bar(A(i), [0, 3.3, z], 0.08, PALE); } b.bar([-1.6, 0, 0], [-1.6, 3.3, 0], 0.18, PALE); b.bar([1.6, 0, 0], [1.6, 3.3, 0], 0.18, PALE); })); // prettier-ignore
            return;
          }
          sides(b, w, w, (W, q) => {
            const v = q === 'l' || q === 'r' ? 0.02 : 0;
            b.at(0, 0, -v, 0, () => arcade(b, W - v, 1, 0, h, 1.8, TW, { pier: 1.85, head: 1.0, key: TRIM, n: 10 }));
            two((k) => {
              pillar(b, k * 2.05, 0.35, 0.22, 0.2, 5.0);
              pillar(b, k * 3.35, 0.35, 0.22, 0.2, 5.0);
              b.box(k * 2.7, 0, 0.2, 2.1, 0.36, 0.7, STONE);
              b.box(k * 2.7, 5.35, 0.16, 2.0, 0.26, 0.66, TRIM);
              // a wreath in stone over each pair
              if (!b.far) {
                const n = 9;
                for (let i = 0; i < n; i++) b.bar([k * 2.7 + Math.cos((i / n) * 2 * PI) * 0.4, 3.6 + Math.sin((i / n) * 2 * PI) * 0.4, 0.08], [k * 2.7 + Math.cos(((i + 1) / n) * 2 * PI) * 0.4, 3.6 + Math.sin(((i + 1) / n) * 2 * PI) * 0.4, 0.08], 0.17, '#a9a08c|4'); // prettier-ignore
              }
            });
          });
          cornice(b, w + 0.2, w + 0.2, 6.1, 1.2);
          if (s < 7) return;
          const t = s === 7 ? 0.7 : 1.5;
          b.box(0, 6.4, 0, w + 0.1, 0.12, w + 0.1, STONE, { f: 't' });
          b.box(0, 6.5, 0, w - 0.6, t + 0.1, w - 0.6, TW);
          if (s < 8) return;
          sides(b, w - 0.6, w - 0.6, () => {
            b.plate(0, 6.85, 4.4, 1.0, '#cfc7b4|4', 0.03);
            if (!b.far) for (let i = 0; i < 9; i++) b.plate((i - 4) * 0.42, 7.1, 0.22, 0.5, i % 3 === 1 ? GOLD : '#a59a83|4', 0.05);
          });
          cornice(b, w - 0.6, w - 0.6, 8.0, 0.7);
          if (s === 8) return hipFrame(b, 4.8, 4.8, 8.3, [[0, 0], [1.2, 0.9], [2.2, 1.1]], { step: 1.2 }); // prettier-ignore
          hips(b, 5.2, 5.2, 8.28, [[0, 0], [0, 0.25], [0.5, 0.25], [0.5, 0.5], [1.0, 0.5], [1.0, 0.75], [1.5, 0.75]], TRIM); // prettier-ignore
        }),
    ],
    [
      9,
      9,
      (b) => {
        b.at(0, 1.24, 0, 0, () => {
          // the stone, a helmet on it, the flame before it
          b.box(0, 0, -0.5, 1.7, 0.3, 2.6, STONE);
          b.box(0, 0.3, -0.5, 1.35, 0.75, 2.2, '#4a4b4d|4', { in: 0.08 });
          b.lathe(0, 1.05, -0.7, [[0.36, 0], [0.24, 0.05], [0.22, 0.22], [0, 0.34]], 9, '#5d6350|9', { flat: false, soft: 1 }); // prettier-ignore
          b.lathe(0, 0, 1.7, [[0.5, 0], [0.32, 0.3], [0.62, 0.62], [0.62, 0.72], [0.2, 0.66]], 10, '#5b4a34|9', { flat: false }); // prettier-ignore
          b.lathe(0, 0.66, 1.7, [[0.3, 0], [0.34, 0.25], [0.14, 0.7], [0, 1.05]], 7, MOLTEN, { flat: false, soft: 1 }); // prettier-ignore
          // four bronze soldiers with bowed heads
          two((x) => two((z) => statue(b, x * 4.7, -0.14, z * 4.7, 1.75, '#6d7d6c|9', z > 0 ? x * 0.4 : PI - x * 0.4, 2)));
          b.at(0, 9.0, 0, 0, () => {
            statue(b, 0, 0, 0, 0.9, GOLD, 0, 1);
          });
        });
        // flowers of all peoples along the steps
        for (let i = 0; i < 9; i++)
          for (const q of [0, 1, 2, 3])
            b.at(0, 0, 0, q * H, () => {
              if (b.far) return i === 4 && b.box(0, 0.1, 6.35, 8, 0.2, 0.4, FLOWERS[q]);
              // wreaths of leaves with flowers in the owner's colours and others
              b.lathe((i - 4) * 1.15, 0.1, 6.45, [[0.42, 0], [0.4, 0.12], [0.24, 0.16], [0.2, 0.02]], 9, HEDGE, { flat: false }); // prettier-ignore
              for (let j = 0; j < 4; j++)
                b.box(
                  (i - 4) * 1.15 + Math.cos(j * 1.57 + i) * 0.31,
                  0.22,
                  6.45 + Math.sin(j * 1.57 + i) * 0.31,
                  0.15,
                  0.1,
                  0.15,
                  FLOWERS[(i + q + (j & 1)) % 4],
                  { f: 'fblrt', rot: 1 },
                );
            });
      },
    ],
  ],
  lamps: (s) => (s > 8 ? [[0, 2.7, 1.7, 3.2], [-5.6, 1.4, 5.6, 0.9], [5.6, 1.4, 5.6, 0.9]] : []), // prettier-ignore
  smoke: (s) => (s > 8 ? [[0, 3.2, 1.7, 0.15]] : []),
  flags: [[0.1, -6.4, 6.4, 5.4, 1.6], [0.1, 6.4, 6.4, 5.4, 1.6], [0.1, -6.4, -6.4, 5.4, 1.6], [0.1, 6.4, -6.4, 5.4, 1.6]], // prettier-ignore
});

// ================================================================ The First Skyscraper. 12 x 12, 58 high: the steel runs ahead, the stone climbs after it, step after step
const TIER = [[11, 0, 14], [9, 14, 26], [7, 26, 37], [5, 37, 46], [3.4, 46, 51]], // prettier-ignore
  SKY = '#cdbf9f|3',
  clad = (b, i, y1) => {
    const [w, y0, yt] = TIER[i],
      h = Math.min(y1, yt) - y0,
      n = [7, 6, 5, 4, 3][i],
      full = y1 >= yt;
    if (h <= 0) return;
    b.box(0, y0, 0, w - 0.5, h, w - 0.5, '#5d564b|3', { f: full ? 'fblrt' : 'fblr' });
    sides(b, w, w, () => {
      const W = w - 0.7,
        e = i ? 0 : 3.2, // the ground floor is a hall of stone
        F = Math.max(1, Math.round((h - e) / 1.15));
      if (b.far) return b.plate(0, y0 + e, W, h - e, GLASS, -0.2, { uv: [[0, 0], [n, 0], [n, F], [0, F]] }); // prettier-ignore
      for (let k = 0; k < n; k++) {
        const x = ((k + 0.5) / n - 0.5) * W;
        b.poly([[x - (W / n) * 0.33, y0 + e, -0.18], [x + (W / n) * 0.33, y0 + e, -0.18], [x + (W / n) * 0.33, y0 + h, -0.18], [x - (W / n) * 0.33, y0 + h, -0.18]], GLASS, { uv: [[0, 0], [1, 0], [1, F], [0, F]] }); // prettier-ignore
        for (let f = 1; f < F; f += 1 + (b.eco > 1 ? 1 : 0))
          b.box(x, y0 + e + ((h - e) * f) / F - 0.14, -0.15, (W / n) * 0.68, 0.3, 0.06, '#8c6a4c|3', { f: 'f' });
      }
      for (let k = 0; k <= n; k++) {
        const x = (k / n - 0.5) * W,
          z = k === 0 || k === n ? 0.1 : k % 2 ? -0.02 : 0.06;
        b.box(x, y0, z - 0.2, k === 0 || k === n ? 0.62 : 0.34, h + (full ? (k === 0 || k === n ? 0.5 : 0.9) : 0), 0.44, SKY, { f: 'flrt' });
        if (full && i < 4) b.box(x, y0 + h + 0.35, z - 0.08, 0.2, 0.7, 0.3, GOLD, { f: 'flrt' });
      }
      if (full) b.box(0, y0 + h - 0.7, 0, W + 0.4, 0.5, 0.16, '#a08a68|3', { f: 'ft' });
    });
  },
  frameOf = (b, a, c) => {
    for (const [i, [w, y0, y1]] of TIER.entries()) {
      const p = Math.max(a, y0),
        q = Math.min(c, y1);
      if (q - p > 0.5) steel(b, w - 0.6, w - 0.6, p, q, [5, 4, 3, 3, 2][i], [5, 4, 3, 3, 2][i], 2.3, STEELC, 0.2);
    }
  };
const FR = [0, 0, 0, 7, 16, 26, 35, 43, 51], // how high the steel stands at each stage, and the stone
  CLD = [0, 0, 0, 0, 7, 16, 26, 36, 46];
add('skyscraper', {
  full: 59,
  tops: [0, 0, 0.8, 7, 16, 26, 35, 43, 51, 58],
  sides: [],
  crane: [[-4.4, -4.4, 0.2, 0.8, 'gw_derrick', 0.9, 2, 3], [0, 0, 'top', 0.7, 'gw_derrick', 0.62, 4, 8]], // prettier-ignore
  yard: [['gw_girders', 5.1, 5.4, H], ['gw_hut', -4.6, 5.3, 0]], // prettier-ignore
  parts: [
    [
      2,
      2,
      (b) => {
        plate(b, 11.9, 11.9, PAVE, 0.12);
        two((x) => two((z) => { b.box(x * 5.1, 0.12, z * 5.1, 1.2, 0.8, 1.2, CONC); b.box(x * 1.8, 0.12, z * 5.1, 1.0, 0.7, 1, CONC); b.box(x * 5.1, 0.12, z * 1.8, 1, 0.7, 1, CONC); })); // prettier-ignore
        for (let i = 0; i < 5; i++) b.box((i - 2) * 2, 0.12, 0, 0.3, 0.35, 9.4, STEELC);
      },
      3,
    ],
    ...[3, 4, 5, 6, 7, 8].map((k) => [k, k, (b, s) => frameOf(b, CLD[s], FR[s]), k]),
    [4, 5, (b, s) => clad(b, 0, s === 4 ? 7 : 14)],
    [5, 6, (b, s) => clad(b, 1, s === 5 ? 16 : 26)],
    [7, 7, (b) => clad(b, 2, 37)],
    [8, 8, (b) => clad(b, 3, 46)],
    [
      9,
      9,
      (b) => {
        clad(b, 4, 51);
        // the crown: rings of steel rays, a needle
        for (let i = 0; i < 4; i++) {
          const w = 3.1 - i * 0.62,
            y = 51 + i * 0.95;
          b.box(0, y, 0, w, 0.95, w, '#c9ced0|9', { in: 0.12 });
          sides(b, w, w, () => {
            b.poly(arc(0, y + 0.05, w * 0.7, 0.85, 1, 6).map((p) => [...p, 0.03]), LAMP); // prettier-ignore
          });
        }
        b.lathe(0, 54.7, 0, [[0.42, 0], [0.3, 0.5], [0.12, 0.9], [0.05, 4]], 8, '#c9ced0|9', { flat: false }); // prettier-ignore
        // eagles look out from the first steps
        for (const [w, y] of [[11, 14], [9, 26]]) // prettier-ignore
          two((x) => two((z) => b.at((x * w) / 2 - x * 0.2, y + 0.1, (z * w) / 2 - z * 0.2, Math.atan2(x, z), () => {
            b.bar([0, 0, -0.3], [0, 0.55, 1.35], 0.62, '#c9ced0|9', { cap: 1 });
            b.bar([0, 0.6, 1.2], [0, 0.4, 1.75], 0.34, '#c9ced0|9', { cap: 1 });
            if (!b.far) two((k) => b.poly(flip(k, [[k * 0.25, 0, 0.1], [k * 1.35, 1.1, -0.5], [k * 0.25, 0.75, 0.7]]), '#c9ced0|9')); // prettier-ignore
          }))); // prettier-ignore
        // the doors
        sides(b, 11, 11, (W, q) => {
          b.box(0, 0, 0.12, 4.4, 3.5, 0.3, '#4b463e|4', { f: 'flrt' });
          for (let i = 0; i < 3; i++) b.plate((i - 1) * 1.25, 0.1, 0.95, 2.6, GLASS, 0.29, { uv: [[0, 0], [1, 0], [1, 2], [0, 2]] }); // prettier-ignore
          for (let i = 0; i < 5; i++) b.bar([0, 2.7, 0.32], [(i - 2) * 0.95, 3.6 - Math.abs(i - 2) * 0.14, 0.32], 0.1, GOLD);
          b.box(0, 3.5, 0.4, 5, 0.26, 1.1, GOLD);
          if (q !== 'b') two((k) => lampPost(b, I, k * 2.7, 0.3, 1.7));
        });
      },
    ],
  ],
  lamps: (s) => (s > 8 ? [[0, 53, 0, 5], [0, 3, 6.4, 2.4], [6.4, 3, 0, 1.6], [-6.4, 3, 0, 1.6], [0, 27, 4.4, 2], [0, 15, 5.4, 2]] : s > 3 ? [[0, FR[s], 0, 1.4]] : []), // prettier-ignore
  flags: [[14.4, -4.9, 4.9, 2, 1.5], [14.4, 4.9, 4.9, 2, 1.5]], // prettier-ignore
  eco: 2,
});

// ================================================================ The Flying Yards. 30 x 16: two round halls wide enough for an airship, a tower that watches the sky, planes on the grass
const HANG = 11.8,
  ribAt = (b, z, m, t) => shedRib(b, 0, z, HANG, 2.6, 6.2, m, t);
add('aeroworks', {
  full: 13.6,
  tops: [0, 0, 0.6, 2.6, 5.6, 7.8, 8.8, 9, 11, 13.4],
  sides: [
    [-14.7, -1.8, -H, 4, 0, 3],
    [14.7, -1.8, H, 4, 0, 3],
    [0, 4.7, 0, 1, 0, 9],
  ],
  crane: [[-4.0, 5.6, 0, 2.6, 'gw_derrick', 1.15, 3, 7], [10.4, 5.4, 0, 2.8, 'gw_derrick', 1.15, 3, 6]], // prettier-ignore
  yard: [['gw_girders', 4, 6.4, H], ['gw_bricks', -11, 6.6, 0.1], ['gw_hut', 13, 6.6, 0]], // prettier-ignore
  parts: [
    [
      2,
      4,
      (b, s) => {
        plate(b, 29.8, 15.8, '#9d998c|3', 0.08);
        two((k) => b.at(k * 8.7, 0, -1.8, 0, () => {
          if (s === 2) return footing(b, HANG, 11, 0.9);
          const h = s === 3 ? 1.6 : 2.6;
          shell(b, HANG + 0.4, 11, 0, h, 0.5, CONC, { sides: 'lrb', rag: s === 3 ? 0.5 : 0 });
          if (s === 4) sides(b, HANG + 0.4, 11, (W) => { row(b, I, W - 1, 5, 1.0, 1.3, 0.9, { a: 0, cols: 2 }); pilasters(b, W, 5, 0, 2.6, CONC, 0.5); }, 'lr'); // prettier-ignore
        })); // prettier-ignore
      },
    ],
    // the ribs go up from the back to the front
    [
      4,
      6,
      (b, s) =>
        two((k) => b.at(k * 8.7, 0, -1.8, 0, () => {
          const n = b.far ? 3 : 7,
            upto = [0, 0, 0, 0, 0.32, 0.7, 1][s];
          for (let j = 0; j <= n; j++) if (j / n <= upto + 0.01) ribAt(b, -5.3 + (j / n) * 10.6, '#7d868a|9', 0.24);
          for (const i of [2, 4.5, 7]) b.bar([-Math.cos((i / 9) * PI) * 5.8, 2.6 + Math.sin((i / 9) * PI) * 6.1, -5.3], [-Math.cos((i / 9) * PI) * 5.8, 2.6 + Math.sin((i / 9) * PI) * 6.1, -5.3 + upto * 10.6], 0.13, '#7d868a|9'); // prettier-ignore
        })), // prettier-ignore
    ],
    [
      6,
      8,
      (b, s) =>
        two((k) => b.at(k * 8.7, 0, -1.8 - (s < 8 ? (s === 6 ? 2.9 : 1.4) : 0), 0, () => {
          const L = s === 6 ? 5 : s === 7 ? 8 : 10.8;
          vault(b, HANG + 0.2, L, 2.6, 6.35, s > 7 ? '#8c9aa0|9|0.6' : '#a3aaac|9', { n: 12, glass: s > 7, g0: 5, pane: 1.8, rib: '#6f787c|9', ribs: b.eco ? 5 : 7, rw: 0.12, ends: [-1], end: CONC });
          if (s < 8) return;
          // the back wall: a round light, ribs of concrete and a row of windows
          b.at(0, 0, -5.42, PI, () => {
            const n = b.far ? 6 : 12;
            for (let i = 0; i < n; i++) {
              const A = (j) => [Math.cos((j / n) * 2 * PI) * 1.7, 5.6 + Math.sin((j / n) * 2 * PI) * 1.7, 0.05];
              panes(b, [0, 5.6, 0.05], A(i), A(i + 1), [0, 5.6, 0.05], 1, 1);
            }
            if (!b.far) for (let i = 0; i < 6; i++) b.bar([0, 5.6, 0.08], [Math.cos((i / 3) * PI) * 1.72, 5.6 + Math.sin((i / 3) * PI) * 1.72, 0.08], 0.1, '#6f787c|9');
            two((q) => {
              b.box(q * 2.5, 0, 0.12, 0.5, 7.6, 0.4, CONC, { f: 'flrtu' });
              b.box(q * 4.6, 0, 0.12, 0.5, 5.6, 0.4, CONC, { f: 'flrtu' });
            });
            b.at(0, 0, 0.02, 0, () => row(b, I, HANG - 1, 5, 0.8, 1.3, 1.2, { a: 0, cols: 2 }));
            b.box(0, 2.5, 0.08, HANG, 0.24, 0.2, TRIM, { f: 'flrtu' });
          });
          b.at(0, 0, 5.4, 0, () => {
            // the front over the doors: a fan of glass, the name board, the doors pushed aside
            const n = b.far ? 5 : 10,
              A = (i, r) => [-Math.cos((i / n) * PI) * 5.8 * r, 2.6 + Math.sin((i / n) * PI) * 6.25 * r, 0];
            for (let i = 0; i < n; i++) b.poly([A(i, 0.8), A(i + 1, 0.8), A(i + 1, 1.02), A(i, 1.02)], CONC); // prettier-ignore
            for (let i = 1; i < n - 1; i++) panes(b, [A(i, 0.8)[0], 5, -0.05], [A(i + 1, 0.8)[0], 5, -0.05], A(i + 1, 0.8), A(i, 0.8), 1, 1);
            b.box(0, 4.55, 0.02, 10, 0.55, 0.3, C1.replace('|6', '|9'));
            two((q) => {
              for (let i = 0; i < 2; i++) b.box(q * (5.3 - i * 1.2), 0.1, 0.18 + i * 0.16, 1.5, 4.5, 0.12, i ? '#7f8b86|9' : '#93a09a|9');
            });
          });
        })), // prettier-ignore
    ],
    // the tower between the halls
    [
      3,
      9,
      (b, s) =>
        b.at(0, 0, 1.6, 0, () => {
          const h = [0, 0, 0, 1.6, 3.2, 5.4, 7.4, 9, 9.4, 9.4][s];
          b.at(0, 0, -3.4, 0, () => {
            shell(b, 5.2, 5.4, 0, Math.min(h, 4.6), 0.4, CONC, { rag: s < 6 ? 0.5 : 0 });
            if (s > 5) b.box(0, 4.5, 0, 5.3, 0.2, 5.5, TRIM);
          });
          b.box(0, 0, 0, 3.6, h, 3.6, SKY, { f: 'fblr' });
          if (s < 8) b.box(0, h - 0.02, 0, 3.6, 0.04, 3.6, CONC, { f: 't' });
          if (!b.far) two((x) => two((z) => b.lathe(x * 1.62, 0, z * 1.62, [[0.36, 0], [0.36, h]], 10, SKY, { flat: false }))); // prettier-ignore
          b.at(0, 0, 1.8, 0, () => {
            if (s > 3) for (const x of [-0.8, 0, 0.8]) b.plate(x, 3, 0.45, Math.max(0.2, h - 4.2), GLASS, 0.03, { uv: [[0, 0], [1, 0], [1, 5], [0, 5]] }); // prettier-ignore
            if (s > 6) {
              b.box(0, 0, 0.2, 2.8, 2.7, 0.4, TRIM, { f: 'flrt' });
              b.plate(0, 0.1, 1.9, 2.2, GLASS, 0.42);
              b.box(0, 2.5, 0.8, 3.4, 0.22, 1.6, TRIM);
            }
          });
          if (s < 8) return;
          b.box(0, 9.4, 0, 4.5, 0.3, 4.5, TRIM);
          b.lathe(0, 9.7, 0, [[1.75, 0], [2.05, 1.35]], 10, GLASS, { flat: true }); // prettier-ignore
          b.lathe(0, 11.05, 0, [[2.3, 0], [2.3, 0.2], [1.2, 0.5], [0, 0.6]], 10, TRIM, { flat: true }); // prettier-ignore
          if (s < 9) return;
          b.cyl(0, 11.6, 0, 0.07, 0.04, 2, 5, IRON);
          for (const y of [12.3, 12.9]) b.bar([-0.6, y, 0], [0.6, y, 0], 0.05, IRON);
          b.at(1.5, 11.4, 1.3, 0.5, () => {
            // a wind bag
            b.bar([0, 0, 0], [0, 1.3, 0], 0.06, WHITE);
            b.at(0, 1.2, 0, 0, () => b.lathe(0, 0, 0, [[0.2, 0], [0.16, 0.6], [0.09, 1.2]], 7, '#d8683a|6', { flat: false }), H); // prettier-ignore
          });
          b.at(0, 4.9, 1.86, 0, () => {
            // golden wings over the door
            two((k) => { for (let i = 0; i < 3; i++) b.slab(flip(k, [[0.1, i * 0.24], [1.15 - i * 0.12, 0.42 + i * 0.3], [1.75 - i * 0.26, 0.95 + i * 0.26], [0.95, 0.72 + i * 0.26], [0.1, 0.55 + i * 0.2]].map((p) => [k * p[0], p[1]])), i * 0.05, 0.08 + (2 - i) * 0.06, i % 2 ? BRASS : GOLD); }); // prettier-ignore
            b.lathe(0, 0, 0, [[0, 0], [0.34, 0.4], [0, 1]], 8, GOLD, { flat: false, soft: 1 }); // prettier-ignore
          });
        }),
    ],
    // an airship looks out of one hall, planes stand before the other
    [
      9,
      9,
      (b) => {
        b.at(-8.7, 2.75, -4.6, 0, () => {
          b.lathe(0, 0, 0, [[0.1, 0], [0.75, 0.9], [1.4, 2.4], [1.85, 4.6], [1.95, 6.6], [1.75, 8.6], [1.3, 10.1], [0.75, 11], [0.3, 11.35], [0, 11.45]], b.far ? 8 : 16, '#cfd3cf|6', { flat: false, soft: 1 }); // prettier-ignore
        }, H); // prettier-ignore
        if (!b.far) for (const [z, r] of [[0, 1.88], [2, 1.98], [4, 1.8], [5.4, 1.36]]) b.at(-8.7, 2.75, z, 0, () => b.lathe(0, 0, 0, [[r, 0], [r - 0.02, 0.24]], 16, C1, { flat: false }), H); // prettier-ignore
        b.box(-8.7, 0.25, 1.6, 0.8, 0.7, 3, '#7a8388|9', { in: 0.12 });
        biplane(b, 5.8, 0.1, 5.8, 0.25, C1, 1.05);
        biplane(b, 10.4, 0.1, 5.4, -0.15, C2, 1.05);
        biplane(b, 8.6, 0.1, -0.6, 0.1, C1, 1.05);
        if (b.far) return;
        for (const x of [3.2, 13.6]) for (let i = 0; i < 3; i++) barrel(b, x + i * 0.35, 0.1, 7.0, 0.16, 0.42);
        for (let i = 0; i < 6; i++) b.box(-13 + i * 5.2, 0.08, 7.5, 2.6, 0.02, 0.2, WHITE, { f: 't' });
      },
    ],
  ],
  lamps: (s) => (s > 8 ? [[0, 10.6, 1.6, 3.4], [-8.7, 3, 4.8, 2], [8.7, 3, 4.8, 2.2], [0, 2.6, 4.4, 1.4]] : []), // prettier-ignore
  flags: [[8.9, -8.7, 3.4, 1.5, 1.4], [8.9, 8.7, 3.4, 1.5, 1.4]], // prettier-ignore
  eco: 1,
});

// ================================================================ The Great Bell. 11 x 11: a pit, a mould, fire, the pour, and then a tower for the bell that came out of it
const BP = [[1.75, 0], [1.68, 0.16], [1.4, 0.62], [1.12, 1.3], [0.98, 2.0], [0.82, 2.35], [0.3, 2.6], [0, 2.62]], // prettier-ignore
  BELLM = '#b98638|9',
  bigBell = (b, x, y, z, k = 1) => {
    b.lathe(x, y, z, BP.map((p) => p.map((v) => v * k)), b.far ? 8 : 16, BELLM, { flat: false, soft: 1 }); // prettier-ignore
    if (b.far) return;
    b.lathe(x, y + 0.55 * k, z, [[1.5 * k, 0], [1.42 * k, 0.12 * k]], 16, GOLD, { flat: false }); // prettier-ignore
    b.lathe(x, y + 1.7 * k, z, [[1.1 * k, 0], [1.06 * k, 0.1 * k]], 16, GOLD, { flat: false }); // prettier-ignore
    for (const s of [-1, 1]) b.bar([x + s * 0.24 * k, y + 2.55 * k, z], [x, y + 2.95 * k, z], 0.16 * k, BELLM, { cap: 1 });
    b.lathe(x, y - 0.2 * k, z, [[0, 0], [0.26 * k, 0.2 * k], [0.08 * k, 0.6 * k], [0.06 * k, 1.8 * k]], 7, IRON, { flat: false }); // prettier-ignore
  },
  BT = (y) => 6.4 - y * 0.055, // the tower draws in a little as it goes up
  furnace = (b, x, z, ry, hot) =>
    b.at(x, 0.1, z, ry, () => {
      b.lathe(0, 0, 0, [[1.05, 0], [0.98, 1.2], [0.6, 2.1], [0.42, 2.4], [0.38, 3.6], [0.28, 3.6]], b.far ? 6 : 11, '#9a6248|4|2.4', { flat: false }); // prettier-ignore
      for (const y of b.far ? [] : [0.5, 1.2]) b.lathe(0, y, 0, [[1.08 - y * 0.06, 0], [1.05 - y * 0.06, 0.12]], 11, IRON, { flat: false }); // prettier-ignore
      b.box(0, 0, 0.92, 0.95, 1.05, 0.4, STONE, { in: 0.06 });
      b.plate(0, 0.1, 0.52, 0.62, hot ? MOLTEN : DARK, 1.13);
    });
add('great_bell', {
  full: 25,
  tops: [0, 0, 1, 2, 2, 2, 7, 12, 18, 24],
  sides: [
    [0, 3.65, 0, 2, 4.6, 16],
    [0, -3.65, PI, 2, 2.6, 16],
    [-3.65, 0, -H, 2, 2.6, 16],
    [3.65, 0, H, 2, 2.6, 16],
  ],
  crane: [[0, -0.6, 'top', 0.7, 'c_wcrane', 0.9, 6, 8]], // prettier-ignore
  yard: [],
  parts: [
    [
      2,
      5,
      (b, s) => {
        plate(b, 10.8, 10.8, SAND, 0.08);
        // the pit, its rim of boards, the earth thrown up round it
        ring(b.far ? 6 : 11, (x, z, q, i) => {
          if (i % 11 === 0 || i % 11 === 1) return;
          crag(b, x * 4.35, z * 4.35, 2.7, 1.5 + Math.abs(z) * 0.6, 0.55 + (i % 3) * 0.16 + s * 0.06, i + 3, SOIL, { n: 7, flat: 1 });
        });
        b.lathe(0, 0, 0, [[3.1, 0], [3.0, 0.42], [2.72, 0.42], [2.7, 0.1], [0, 0.09]], 14, OAK, { flat: true }); // prettier-ignore
        b.lathe(0, 0.12, 0, [[2.7, 0], [0, 0.005]], 14, '#3d2f20|8', { flat: false }); // prettier-ignore
        // three legs and a pulley over the pit
        const Y = 4.4 + (s - 2) * 0.55;
        ring(3, (x, z) => b.bar([x * 3.3, 0, z * 3.3], [x * 0.15, Y, z * 0.15], 0.22, OAK), 0.5);
        b.bar([0, Y, 0], [0, s === 2 ? 0.7 : 3.4, 0], 0.06, PALE);
        if (s === 2) {
          b.lathe(0, 0.35, 0, [[0.32, 0], [0.42, 0.5]], 8, PALE, { flat: true }); // prettier-ignore
          b.lathe(-3.6, 0.1, 2.7, [[0.5, 0], [0.5, 1.1]], 8, OAK, { flat: true }); // prettier-ignore
          b.bar([-4.5, 0.8, 2.7], [-2.7, 0.8, 2.7], 0.12, PALE);
          return;
        }
        // the core of clay, then the mould over it, bound with iron
        if (s === 3)
          b.lathe(0, 0.1, 0, BP.map(([r, y]) => [r * 0.9, y * 0.95]), b.far ? 8 : 14, '#b0764e|3', { flat: false }); // prettier-ignore
        else {
          b.lathe(0, 0.1, 0, [[2.15, 0], [2.1, 0.6], [1.7, 1.7], [1.35, 2.7], [0.55, 3.15], [0.5, 3.5], [0.3, 3.5]], b.far ? 8 : 14, '#8d5f42|3', { flat: false }); // prettier-ignore
          if (!b.far) for (const [y, r] of [[0.5, 2.18], [1.2, 1.95], [1.95, 1.66], [2.6, 1.42]]) b.lathe(0, y, 0, [[r, 0], [r - 0.03, 0.13]], 14, IRON, { flat: false }); // prettier-ignore
        }
        if (s > 3) {
          furnace(b, -3.7, -3.6, 0.8, s > 4);
          furnace(b, 3.7, -3.6, -0.8, s > 4);
          if (s > 4) furnace(b, 0, -4.4, 0, 1);
          // gutters from the ovens to the mouth of the mould
          for (const [x, z] of s > 4
            ? [
                [-3.1, -2.9],
                [3.1, -2.9],
                [0, -3.5],
              ]
            : [
                [-3.1, -2.9],
                [3.1, -2.9],
              ]) {
            // prettier-ignore
            b.bar([x, 3.75 - 0.15, z], [x * 0.1, 3.5, z * 0.1], 0.5, '#7b5a45|4', { h: 0.16 });
            if (s > 4) b.bar([x, 3.8, z], [x * 0.05, 3.7, z * 0.05], 0.26, MOLTEN, { h: 0.08 });
            if (!b.far) for (const u of [0.45, 0.85]) b.bar([x * u, 0.3, z * u], [x * u, 3.5, z * u], 0.13, OAK);
          }
          if (s > 4) {
            two((x) => two((z) => b.bar([x * 4.6, 0, z * 4.6], [x * 4.6, 6.4, z * 4.6], 0.3, OAK)));
            two((k) => {
              b.bar([-4.9, 6.4, k * 4.6], [4.9, 6.4, k * 4.6], 0.3, OAK);
              b.bar([k * 4.6, 6.4, -4.9], [k * 4.6, 6.4, 4.9], 0.3, OAK);
            });
            hips(b, 10.2, 10.2, 6.5, [[0, 0], [3.4, 1.9]], '#8a6a4a|1'); // prettier-ignore
            two((x) => two((z) => b.box(x * 1.4, 8.3, z * 1.4, 0.22, 0.9, 0.22, OAK)));
            hips(b, 4, 4, 9.1, [[0, 0], [1.9, 1.1]], '#8a6a4a|1'); // prettier-ignore
          }
          if (s > 4) b.lathe(0, 3.55, 0, [[0.44, 0], [0.3, 0.3], [0, 0.36]], 8, MOLTEN, { flat: false }); // prettier-ignore
        }
        if (b.far) return;
        for (let i = 0; i < 5; i++) b.box(3.4 + (i % 3) * 0.5, 0.1 + (i > 2 ? 0.26 : 0), 3.5, 0.44, 0.24, 0.8, s > 3 ? BRASS : '#b0764e|3');
      },
      5,
    ],
    // the tower
    [
      6,
      9,
      (b, s) => {
        const h = [0, 0, 0, 0, 0, 0, 7.5, 14.5, 14.5, 14.5][s];
        plate(b, 10.8, 10.8, PAVE, 0.12);
        b.box(0, 0.1, 0, 7.6, 0.5, 7.6, STONE);
        for (const [y0, y1] of [
          [0.6, 7.5],
          [7.5, 14.5],
        ]) {
          // prettier-ignore
          if (y0 >= h) continue;
          const w = BT(y0);
          sides(b, w, w, (W, q) => {
            if (q === 'f' && y0 < 1) arcade(b, W, 1, y0, 4.2, 0.9, STONE, { pier: 2, head: 0.9, kind: 2, key: TRIM });
            const y = q === 'f' && y0 < 1 ? 4.8 : y0;
            wall(b, q === 'l' || q === 'r' ? W - 1.8 : W, y, y1 - y, 0.9, STONE, { rag: s < 8 && y1 === h ? 0.9 : 0 });
            // buttresses at the corners, step by step thinner
            two((k) => {
              b.box(k * (W / 2 - 0.45), y0, 0.35, 0.9, (y1 - y0) * 0.62, 0.7, STONE, { in: 0.03 });
              b.box(k * (W / 2 - 0.45), y0 + (y1 - y0) * 0.6, 0.18, 0.8, (y1 - y0) * 0.36, 0.36, STONE, { in: 0.03 });
            });
            if (y0 > 1) {
              win(b, P, 0, 9, 1.1, 3.4, { a: 2, hood: 1, e: 0.16 });
              if (!b.far) for (const x of [-1.6, 1.6]) b.poly(arc(x, 8.7, 0.9, 4, 2, 6).map((p) => [...p, 0.03]), '#a3957c|4'); // prettier-ignore
            } else if (q !== 'f') win(b, P, 0, 2.4, 0.7, 2.4, { a: 2, hood: 1, e: 0.12 });
            else b.poly(arc(0, 0.6, 2.2, 3.1, 2, 7).map((p) => [...p, -0.7]), '#5a3a28|1'); // prettier-ignore
          });
          if (y1 < h || s > 7) cornice(b, BT(y1) + 0.1, BT(y1) + 0.1, y1 - 0.4, 1.0, TRIM);
        }
        if (s === 6) bigBell(b, 4.3, 0.75, 4.2, 0.62);
        if (s === 7) bigBell(b, 0, 11.4, 4.9, 0.62);
        if (s === 7) b.bar([0, 13.2, 4.9], [0, 15.6, 4.9], 0.08, PALE);
      },
    ],
    // the open floor where it hangs, then the spire
    [
      8,
      9,
      (b, s) => {
        const w = BT(15);
        two((x) => two((z) => {
          b.box(x * (w / 2 - 0.5), 14.5, z * (w / 2 - 0.5), 1.0, 4.4, 1.0, STONE);
          if (s > 8) b.lathe(x * (w / 2 - 0.4), 19.6, z * (w / 2 - 0.4), [[0.5, 0], [0.42, 0.9], [0, 2.4]], 4, STONE, { flat: true }); // prettier-ignore
        })); // prettier-ignore
        sides(b, w, w, () => {
          b.at(0, 0, 0, 0, () => arcade(b, w - 1.8, 1, 14.5, 4.4, 0.6, STONE, { pier: 0.12, head: 0.35, kind: 2, key: TRIM, n: 10 }));
          b.at(0, 0, -0.1, 0, () => rail(b, w - 2, 14.5));
        });
        bigBell(b, 0, 15.3, 0, 0.92);
        b.bar([-2.4, 18.1, 0], [2.4, 18.1, 0], 0.4, OAK);
        cornice(b, w, w, 18.8, 1.3);
        const D = [[0, 0], [0.35, 0.7], [1.3, 3.0], [2.75, 6.4]]; // prettier-ignore
        if (s === 8)
          hipFrame(b, w, w, 19.3, D.slice(0, 3), { step: 1.2, t: 0.2 }); // prettier-ignore
        else {
          hips(b, w + 0.1, w + 0.1, 19.3, D, SLATE);
          sides(b, w, w, () => dormer(b, P, 0, 19.7, -0.35, 0.9, 1.0, { d: 0.9, wall: TRIM, m: SLATE }));
          finial(b, P, 0, 25.4, 0, 1.8);
          if (!b.far) two((k) => lampPost(b, P, k * 2.4, 4.8, 1.6));
        }
      },
    ],
  ],
  lamps: (s) => (s > 8 ? [[0, 16.2, 2.4, 2.4], [-2.4, 1.8, 4.8, 1.3], [2.4, 1.8, 4.8, 1.3]] : s === 5 ? [[0, 4, 0, 4], [-3.3, 0.8, -2.8, 2.4], [3.3, 0.8, -2.8, 2.4]] : s === 4 ? [[-3, 0.8, -2.6, 1.2], [3, 0.8, -2.6, 1.2]] : []), // prettier-ignore
  smoke: (s) => (s === 4 || s === 5 ? [[-3.7, 3.9, -3.6, s - 3.4], [3.7, 3.9, -3.6, s - 3.4], ...(s > 4 ? [[0, 3.9, -4.4, 1.4], [0, 4.2, 0, 0.8]] : [])] : []), // prettier-ignore
  flags: [[14.6, -3.2, 3.2, 1.6, 1.3], [14.6, 3.2, 3.2, 1.6, 1.3]], // prettier-ignore
});

// ================================================================ The First Engine. 14 x 12: a shaft that floods, and the machine that empties it
const headgear = (b, h, m, t = 0.3) => {
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.bar([x * 1.6, 0, z * 1.6], [x * 0.55, h, z * 0.55], t, m); // prettier-ignore
  const n = b.far ? 1 : Math.max(2, Math.round(h / 2.2));
  for (let i = 1; i <= n; i++) {
    const u = i / n,
      e = 1.6 - 1.05 * u,
      g = 1.6 - (1.05 * (i - 1)) / n,
      y = h * u,
      y0 = (h * (i - 1)) / n;
    sides(b, 0, 0, () => {
      b.bar([-e, y, e], [e, y, e], t * 0.7, m);
      if (!b.far) b.bar([-g, y0, g], [e, y, e], t * 0.45, m);
    });
  }
};
add('engine', {
  full: 17,
  tops: [0, 0, 1, 4, 6, 8, 9, 12, 14, 16.5],
  sides: [
    [0.4, -2.65, PI, 2, 0, 9],
    [2.75, 0, H, 1, 0, 9],
  ],
  crane: [[-1.2, 4.4, 0, 2.4, 'c_wcrane', 0.85, 4, 7]],
  yard: [['gw_bricks', 5.4, 4.8, 0.2], ['c_wtimber', -5.6, 4.6, 0.1]], // prettier-ignore
  parts: [
    [
      2,
      9,
      (b, s) => {
        plate(b, 13.8, 11.8, s > 7 ? PAVE : SOIL, 0.08);
        // the shaft on the left with what stands over it
        b.at(-4.4, 0, 0, 0, () => {
          b.lathe(0, 0, 0, [[1.35, 0], [1.3, 0.55], [1.0, 0.55], [1.0, 0.1], [0, 0.09]], 12, STONE, { flat: false }); // prettier-ignore
          b.lathe(0, 0.12, 0, [[1, 0], [0, 0.004]], 12, s > 8 ? '#17130f|0' : WATER, { flat: false }); // prettier-ignore
          const h = [0, 0, 2.6, 4.6, 6.2, 7.2, 8.2, 9.2, 10, 10.4][s];
          if (s < 4) {
            // men and a horse did it so far: a windlass
            two((k) => { b.bar([k * 1.5, 0, 0.6], [k * 1.4, h * 0.7, 0], 0.18, OAK); b.bar([k * 1.5, 0, -0.6], [k * 1.4, h * 0.7, 0], 0.18, OAK); }); // prettier-ignore
            b.bar([-1.7, h * 0.68, 0], [1.7, h * 0.68, 0], 0.34, PALE);
          }
          if (s > 2) headgear(b, h, s > 5 ? '#6d4a36|1' : PALE);
          if (s > 4) {
            two((k) => wheel(b, k * 0.3, h + 0.1, 0, 0.85, 0.12, IRON, { ry: H, n: b.far ? 6 : 12, sp: 4 }));
            b.bar([0, h, 0.8], [0, 0.2, 0.3], 0.05, IRON);
          }
          if (s > 7) {
            two((x) => two((z) => b.bar([x * 0.6, h - 0.1, z * 0.6], [x * 1.05, h + 1.15, z * 1.05], 0.16, OAK)));
            hips(b, 2.6, 2.6, h + 1.1, [[0, 0], [1.2, 0.8]], SLATE); // prettier-ignore
          }
        });
        // heaps of what came out of the hill
        crag(b, -4.9, 4.2, 3.2 + s * 0.12, 2.4, 0.6 + s * 0.17, 5, COAL, { n: 8 });
        if (s === 2) b.at(0.6, 0, 0, 0, () => footing(b, 4.6, 4.8, 0.9));
      },
    ],
    // the house of the engine: tall, thick, one end open for the beam
    [
      3,
      8,
      (b, s) =>
        b.at(0.6, 0, 0, 0, () => {
          const h = [0, 0, 0, 2.2, 4.4, 6.4, 8, 8, 8][s],
            w = 4,
            d = 4.8,
            raw = s < 6;
          b.box(0, 0, 0, w + 0.4, 0.5, d + 0.4, STONE);
          sides(b, w, d, (W, q) => {
            const H1 = q === 'l' ? Math.min(h, 5.6) : h;
            wall(b, q === 'l' || q === 'r' ? W - 1.2 : W, 0.4, H1 - 0.4, 0.6, BRICK, { rag: raw ? 0.7 : 0 });
            if (h > 3) openings(b, I, W - 1, q === 'l' ? 1 : 2, 1, 0.75, 1.9, { a: 1, raw, e: 0.14, hood: 1 });
            if (h > 5 && q !== 'l') openings(b, I, W - 1, 2, 4.6, 0.75, raw ? 1.2 : 2, { a: 1, raw, e: 0.14, hood: 1 });
            if (h > 4) b.box(0, 3.7, 0.06, W + 0.12, 0.28, 0.16, TRIM, { f: 'ftu' });
          });
          if (!b.far)
            two((x) => two((z) => b.box((x * w) / 2, 0.4, (z * d) / 2, 0.5, (x < 0 ? Math.min(h, 5.6) : h) - 1, 0.5, STONE, { f: 'fblr' })));
          if (s === 7) b.at(0, 0, 0, H, () => rafters(b, d, w, 8, 2, 1.2));
          if (s > 7) {
            b.at(0, 0, 0, H, () => gabled(b, d, w, 8, 2, SLATE, BRICK, { ov: 0.4 }));
            two((k) => b.at(0, 0, (k * d) / 2, k > 0 ? 0 : PI, () => { clock(b, 8.85, 0.5, 0.04); })); // prettier-ignore
          }
        }),
    ],
    // the great beam rocks over the wall, its rod goes down the shaft; a wheel of iron beside the house
    [
      6,
      9,
      (b, s) => {
        const y = 6.6,
          t = 0.16;
        for (const z of [-0.3, 0.3])
          b.at(0, 0, z, 0, () => b.slab([[-4.8, y - t * 4.4], [-1.5, y - 0.75], [1.8, y + t * 2 - 0.35], [1.8, y + t * 2 + 0.15], [-1.5, y + 0.6], [-4.8, y - t * 4.4 + 0.5]], -0.1, 0.1, '#46606b|9')); // prettier-ignore
        b.at(-1.5, y - 0.1, 0, 0, () => b.at(0, 0, -0.7, 0, () => b.lathe(0, 0, 0, [[0.24, 0], [0.24, 1.4], [0, 1.41]], 8, BRASS, { flat: false }), H)); // prettier-ignore
        b.box(-1.5, 5.4, 0, 0.6, 0.9, 1.8, STONE);
        b.bar([-4.6, y - 0.6, 0], [-4.4, 0.2, 0], 0.24, OAK);
        if (s < 7) return;
        b.at(0.9, 0, 3.3, 0, () => {
          wheel(b, 0, 2.3, 0, 2.1, 0.3, '#7d3228|9', { n: b.far ? 8 : 20, sp: 6 });
          two((k) => b.box(k * 0.62, 0, 0.0, 0.42, 2.2, 0.9, STONE, { in: 0.06 }));
          b.bar([-0.8, 2.3, 0], [0.8, 2.3, 0], 0.22, BRASS);
          b.bar([0.5, 2.9, 0.3], [-1.6, 5.6, 0.2], 0.2, '#46606b|9');
        });
      },
    ],
    // boilers and the chimney
    [
      5,
      9,
      (b, s) => {
        const h = [0, 0, 0, 0, 0, 4, 7, 11, 14, 15.6][s];
        stack(b, 5.2, -3.6, 1.05, h, '#a5583f|4|2.4', { foot: 2.6, n: b.far ? 6 : 14, rings: s > 7 ? 3 : 0 });
        if (s < 6) return;
        for (const z of s > 6 ? [-0.6, 1.5] : [-0.6]) {
          b.box(4.7, 0, z, 3.0, 0.8, 1.7, '#9a5a45|4|2.4');
          b.at(3.2, 1.35, z, H, () => b.lathe(0, 0, 0, [[0, 0], [0.7, 0.1], [0.82, 0.3], [0.82, 2.8], [0.7, 3.0], [0, 3.1]], b.far ? 6 : 12, '#4a5358|9', { flat: false }), H); // prettier-ignore
          if (!b.far) for (const x of [3.8, 4.7, 5.6]) b.at(x, 1.35, z, H, () => b.lathe(0, 0, 0, [[0.85, 0], [0.85, 0.09]], 12, BRASS, { flat: false }), H); // prettier-ignore
          b.bar([4.7, 2.1, z], [4.7, 3.4, z], 0.24, BRASS);
          b.bar([4.7, 3.4, z], [2.4, 3.4, z], 0.24, BRASS);
          b.plate(3.9, 0.12, 0.6, 0.5, MOLTEN, z + 0.86);
        }
        if (s < 8) return;
        // a light roof on iron posts
        for (const x of [3.2, 6.3]) for (const z of [-1.7, 2.6]) b.bar([x, 0, z], [x, 4.2, z], 0.16, IRON);
        b.at(4.75, 0, 0.45, H, () => gabled(b, 4.7, 3.4, 4.2, 0.9, '#7b8589|9', '#7b8589|9', { ov: 0.3 }));
      },
    ],
    // clear water runs away in a stone channel
    [
      9,
      9,
      (b) => {
        b.bar([-4.4, 1.6, 1.0], [-1.6, 1.4, 5.0], 0.6, OAK, { h: 0.12 });
        b.bar([-4.4, 1.68, 1.0], [-1.6, 1.48, 5.0], 0.4, WATER, { h: 0.06 });
        for (const u of [0.3, 0.8]) b.bar([-4.4 + 2.8 * u, 0, 1 + 4 * u], [-4.4 + 2.8 * u, 1.5, 1 + 4 * u], 0.14, OAK);
        basin(b, -1.2, 5.0, 0.62, 0.08, STONE, 1, 10);
        b.bar([-1.6, 1.45, 5.0], [-1.3, 0.35, 5.0], 0.3, FOAM);
        if (b.far) return;
        two((k) => lampPost(b, I, 1 + k * 1.8, 5.5, 1.6));
        for (let i = 0; i < 3; i++) crate(b, 5.2 + i * 0.5, 0.08, 4.9, 0.42, i);
        statue(b, 3.4, 0.08, 5.2, 1.25, BRASS, 0, 0);
      },
    ],
  ],
  lamps: (s) => (s > 5 ? [[4, 0.6, 1.4, 2], [0.6, 2, 2.9, 1.4], ...(s > 8 ? [[-0.8, 1.7, 5.5, 1.1], [2.8, 1.7, 5.5, 1.1]] : [])] : []), // prettier-ignore
  smoke: (s) => (s > 6 ? [[5.2, [0, 0, 0, 0, 0, 4, 7, 11, 14, 15.8][s], -3.6, s > 8 ? 2.4 : 1.2]] : []),
  flags: [[10, 0.6, 2.2, 1.4, 1.2]], // prettier-ignore
});

// ================================================================ The Line Across the Continent. A stretch of 30 x 9 along x: pegs, a bank, rails, a cutting, a bridge, the golden nail
const bridgeOf = (b, s) => {
  // an iron arch over a stream between two towers of stone
  const n = b.far ? 5 : 10,
    A = (i, z, r = 1) => [-Math.cos((i / n) * PI) * 6.2, 2.1 + Math.sin((i / n) * PI) * 5.2 * r, z],
    upto = s === 7 ? 0.5 : 1;
  two((k) => {
    const z = k * 1.35;
    for (let i = 0; i < n; i++) {
      if (upto < 1 && i > n * 0.3 && i < n * 0.65) continue;
      b.bar(A(i, z), A(i + 1, z), 0.34, STEELC);
      if (b.far) continue;
      b.bar(A(i, z, 0.84), A(i + 1, z, 0.84), 0.2, STEELC);
      b.bar(A(i, z, 0.84), A(i + 1, z), 0.1, STEELC);
      if (i) b.bar(A(i, z), [A(i, z)[0], 2.1, z], 0.12, STEELC);
    }
  });
  if (upto === 1 && !b.far) for (const i of [4, 5, 6]) b.bar(A(i, -1.35), A(i, 1.35), 0.14, STEELC);
  b.box(0, 1.85, 0, upto < 1 ? 5 : 12.6, 0.3, 2.9, STEELC);
};
add('crossline', {
  full: 9.4,
  tops: [0, 0, 1, 1.2, 2, 3, 5, 7, 8, 9],
  sides: [],
  crane: [[-4.8, 3.2, 0, 1.2, 'gw_derrick', 0.9, 5, 7]],
  yard: [['gw_girders', 10.6, 3.6, 0], ['c_wtimber', -11, 3.4, 0.1], ['gw_hut', 13, -3, 0]], // prettier-ignore
  parts: [
    // the stream and its banks, the earth of the line
    [
      2,
      6,
      (b, s) => {
        two((k) => {
          const L = 8.6,
            h = [0, 0, 0.35, 1.0, 1.55, 1.9, 2][s];
          b.at(k * 10.6, 0, 0, 0, () => {
            b.sweep([[-L / 2, 0], [L / 2, 0]], [[2.9, -0.5], [1.5, h], [-1.5, h], [-2.9, -0.5]], s > 3 ? '#6c7c44|7' : SOIL, { caps: 1 }); // prettier-ignore
            b.box(0, h - 0.04, 0, L, 0.1, 2.7, '#8a8272|10', { f: 'fblrt' });
          });
        });
        // the stream winds: an uneven edge, with a strip of wet sand round it
        for (const [g, y, m] of [
          [0.55, 0.07, '#a8936a|8'],
          [0, 0.11, WATER],
        ]) {
          const L = [[-4.2, 4.5], [-4.9, 2.4], [-4.5, 0.4], [-5.0, -1.8], [-4.0, -4.5]], R = [[3.9, 4.5], [4.8, 2.2], [4.4, 0.2], [4.9, -2.1], [4.3, -4.5]]; // prettier-ignore
          if (!g) pond(b, [...R, ...L.reverse()], y, 0.1, 26);
          else for (let i = 0; i < 4; i++) b.poly([[L[i][0] - g, y, L[i][1]], [R[i][0] + g, y, R[i][1]], [R[i + 1][0] + g, y, R[i + 1][1]], [L[i + 1][0] - g, y, L[i + 1][1]]], m); // prettier-ignore
        }
        for (const [x, z, k] of [[-5.4, 3.4, 1], [5.3, 3.2, 2], [-5, -3.6, 3], [5.4, -3.5, 4]]) crag(b, x, z, 2.2, 2, 0.8, k, ROCK, { n: 7 }); // prettier-ignore
        if (s < 4) {
          for (let i = 0; i < 6; i++) b.bar([-13 + i * 5.2, 0, 1.8], [-13 + i * 5.2, 2.2, 1.8], 0.09, i % 2 ? '#c8483a|1' : WHITE);
          for (const x of s === 2 ? [-8] : [-8.6, -6.4, 7, 9.2]) b.at(x, 0, 3.6, 0, () => { b.poly([[-0.9, 0, 0.9], [0.9, 0, 0.9], [0, 1.6, 0]], '#d9cfb4|6'); b.poly([[0.9, 0, 0.9], [0.9, 0, -0.9], [0, 1.6, 0]], '#cbbf9f|6'); b.poly([[-0.9, 0, -0.9], [-0.9, 0, 0.9], [0, 1.6, 0]], '#cbbf9f|6'); }); // prettier-ignore
          if (s > 2)
            for (let i = 0; i < 6; i++)
              crag(b, -13.4 + i * 1.5 + (i > 2 ? 17 : 0), -3.6, 1.7, 1.4, 0.7 + (i % 3) * 0.25, i + 30, i % 2 ? '#8a8272|10' : SOIL, {
                flat: 1,
                n: 7,
              }); // stone and earth for the bank
        }
      },
    ],
    [
      4,
      9,
      (b, s) => {
        const y = Math.min(2, [0, 0, 0, 0, 1.55, 1.9, 2, 2, 2, 2][s]) + 0.05;
        if (s < 8) two((k) => track(b, k * (s === 4 ? 12.4 : 10.6), 0, s === 4 ? 5 : 8.6, H, y));
        else track(b, 0, 0, 29.6, H, y + 0.08);
        if (s < 9) {
          loco(b, -12.4, y + 0.12, 0, H, '#3a4a40|9', 1.0);
          b.box(-14.4, y + 0.3, 0, 1.5, 0.5, 0.8, OAK);
        }
      },
    ],
    // towers of stone at both banks
    [
      5,
      9,
      (b, s) => {
        const h = [0, 0, 0, 0, 0, 2.6, 5, 6.6, 7.4, 7.4][s];
        two((k) =>
          b.at(k * 6.6, 0, 0, 0, () => {
            two((z) => {
              b.box(0, -0.5, z * 2.1, 1.9, h + 0.5, 1.3, STONE, { in: 0.08 });
              if (s > 7) {
                b.box(0, h, z * 2.1, 2.1, 0.3, 1.5, TRIM);
                b.at(0, 0, z * 2.1, 0, () => hips(b, 2.0, 1.4, h + 0.3, [[0, 0], [0.68, 1.1]], SLATE)); // prettier-ignore
              }
            });
            b.box(0, -0.5, 0, 1.8, 2.4, 3, STONE);
            if (s > 6) b.at(0, 0, 0, H, () => { two((q) => b.at(0, 0, q * 0.9, q > 0 ? 0 : PI, () => arcade(b, 3, 1, 1.9, h - 1.9, 0.4, STONE, { pier: 0.2, head: 0.7, key: TRIM, n: 9 }))); }); // prettier-ignore
          }),
        );
      },
    ],
    [6, 6, (b) => { for (let i = 0; i < (b.far ? 3 : 6); i++) { const x = -5 + i * (b.far ? 5 : 2); two((k) => b.bar([x, 0, k * 1.8], [x, 2, k * 0.9], 0.2, PALE)); b.bar([x, 1.95, -1.3], [x, 1.95, 1.3], 0.2, PALE); if (!b.far) b.bar([x, 0.3, 1.7], [x, 1.8, -1], 0.12, OAK); } b.box(0, 2, 0, 11.6, 0.12, 2.6, PALE); }, 7], // prettier-ignore
    [7, 8, (b, s) => bridgeOf(b, s)],
    [
      9,
      9,
      (b) => {
        // the long train crosses, on the bank a figure lifts the golden nail
        loco(b, 6.6, 2.15, 0, H, '#7a2f2a|9', 1.15);
        for (let i = 0; i < (b.far ? 2 : 5); i++) coach(b, 3.4 - i * 3.0, 2.15, 0, H, i % 2 ? C2 : C1, 1.1);
        b.at(10.8, 0, 3.2, 0, () => {
          for (let i = 0; i < 3; i++) b.box(0, i * 0.3, 0, 2.6 - i * 0.6, 0.3, 2.2 - i * 0.6, TRIM);
          b.box(0, 0.9, 0, 0.9, 1.6, 0.9, STONE, { in: 0.08 });
          b.lathe(0, 2.5, 0, [[0.06, 0], [0.2, 2.2], [0.42, 2.3], [0.42, 2.5], [0, 2.6]], 6, GOLD, { flat: true }); // prettier-ignore
        });
        b.at(-10.8, 0, 3.4, 0, () => {
          b.box(0, 0, 0, 3.4, 1.7, 1.6, BRICK);
          b.at(0, 0, 0.8, 0, () => { row(b, I, 3.2, 3, 0.4, 0.6, 1, { a: 1 }); awning(b, I, 0, 1.55, 3.2, 0.7); }); // prettier-ignore
          gabled(b, 3.4, 1.6, 1.7, 0.8, SLATE, BRICK);
        });
        if (b.far) return;
        for (const [x, z] of [[-13.6, 3.2], [13.6, 3.4], [-13.4, -3.4], [9, -3.6], [12.4, -3.7]]) tree(b, x, z, 2.2); // prettier-ignore
        for (let i = 0; i < 4; i++) { const x = [-13.4, -7.6, 7.8, 13.6][i]; b.bar([x, 1, -1.9], [x, 5.2, -1.9], 0.13, OAK); b.bar([x, 4.9, -2.4], [x, 4.9, -1.4], 0.09, OAK); } // prettier-ignore
      },
    ],
  ],
  lamps: (s) => (s > 8 ? [[8.4, 3.1, 0, 2], [-10.8, 1.8, 4.6, 1.2], [10.8, 3, 4.2, 1.2]] : []), // prettier-ignore
  smoke: (s) => (s > 3 ? [s > 8 ? [7.6, 4.0, 0, 1.6] : [-11.5, 3.3, 0, 1]] : []),
  flags: [[8.3, -6.6, 2.1, 1.2, 1.2], [8.3, 6.6, 2.1, 1.2, 1.2]], // prettier-ignore
});

// ================================================================ The Silent Valley. 18 x 16: a fence, huts, a pile of black bricks, a light nobody has seen before
const BLUE = '#8fe6ff|11';
add('valley', {
  full: 12.5,
  tops: [0, 0, 1, 2.2, 3.4, 5, 6.4, 7.8, 9.4, 12],
  sides: [
    [0, 2.85, 0, 3, 0, 7],
    [-4.75, -1.2, -H, 2, 0, 7],
  ],
  crane: [[6.6, 3.2, 0, -2.2, 'gw_towercrane', 0.8, 4, 8]],
  yard: [['gw_bricks', 1.4, 5.4, 0.1], ['gw_girders', -1.6, 5.4, H]], // prettier-ignore
  parts: [
    [
      2,
      4,
      (b, s) => {
        plate(b, 17.8, 15.8, s < 4 ? SAND : '#a39f92|3', 0.08);
        // the fence, a gate, watchtowers in the corners
        sides(b, 17.4, 15.4, (W, q) => {
          const n = b.far ? 4 : Math.round(W / 1.5);
          for (let i = 0; i <= n; i++) {
            const x = (i / n - 0.5) * W;
            if (q === 'f' && Math.abs(x) < 1.6) continue;
            b.bar([x, 0, 0], [x, 1.8, 0], 0.09, '#8d8f8c|9');
            if (!b.far) b.bar([x, 1.8, 0], [x, 2.1, 0.25], 0.07, '#8d8f8c|9');
          }
          for (const y of b.far ? [1.7] : [0.6, 1.2, 1.75])
            for (const k of q === 'f' ? [-1, 1] : [0]) b.bar([k ? k * 1.7 : -W / 2, y, 0], [k ? (k * W) / 2 : W / 2, y, 0], 0.035, '#8d8f8c|9');
        });
        two((k) =>
          b.at(k * 7.9, 0, k * 6.9, 0, () => {
            for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.bar([x * 0.75, 0, z * 0.75], [x * 0.5, 3.6, z * 0.5], 0.15, OAK); // prettier-ignore
            if (s < 3) return;
            b.box(0, 3.5, 0, 1.5, 0.9, 1.5, PALE);
            hips(b, 2, 2, 4.9, [[0, 0], [0.9, 0.6]], '#6d7478|9'); // prettier-ignore
            two((x) => two((z) => b.bar([x * 0.65, 4.3, z * 0.65], [x * 0.65, 5, z * 0.65], 0.09, OAK)));
          }),
        );
        if (s === 2) b.at(0, 0, -1.4, 0, () => footing(b, 9, 7.6, 0.9));
      },
    ],
    // rows of huts for people who may not say what they do
    [
      3,
      5,
      (b, s) => {
        const L = s === 3 ? [[-6.7, 3.6]] : s === 4 ? [[-6.7, 3.6], [-6.7, 0.6]] : [[-6.7, 3.6], [-6.7, 0.6], [-6.7, -2.4], [-6.7, -5.4]]; // prettier-ignore
        for (const [x, z] of L)
          b.at(x, 0.08, z, 0, () => {
            b.box(0, 0, 0, 2.9, 1.5, 1.9, '#b8a27c|1');
            for (let i = 0; i < 2; i++) b.at(0, 0, i ? -0.95 : 0.95, i ? PI : 0, () => row(b, I, 2.8, 4, 0.6, 0.4, 0.5, { a: 0, cols: 1 }));
            b.at(0, 0, 0, H, () => vault(b, 2.0, 3.0, 1.5, 0.65, '#6f7d68|9', { ends: [-1, 1], end: '#b8a27c|1', n: 6 }));
          });
      },
    ],
    // the pile: black bricks laid layer on layer, a first glow
    [
      3,
      6,
      (b, s) =>
        b.at(0, 0.08, -1.4, 0, () => {
          const n = [0, 0, 0, 3, 5, 8, 9][s];
          b.box(0, 0, 0, 8.6, 0.3, 7.2, CONC);
          for (let i = 0; i < n; i++) {
            const e = 5 - Math.abs(i - 3.5) * 0.3;
            b.box(0, 0.3 + i * 0.5, 0, e, 0.46, e * 0.85, i % 2 ? '#2c2e31|4' : '#36383c|4');
          }
          if (!b.far && s < 6) for (const x of [-2.9, 2.9]) for (const z of [-2.6, 2.6]) b.bar([x, 0, z], [x, 1 + n * 0.55, z], 0.16, PALE);
          if (!b.far && s < 6) for (const z of [-2.6, 2.6]) b.bar([-2.9, 0.9 + n * 0.55, z], [2.9, 0.9 + n * 0.55, z], 0.16, PALE);
          if (s < 5) return;
          b.at(0, 0, 2.05, 0, () => {
            for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) b.plate((i - 1.5) * 1.0, 1.1 + j * 1.0, 0.34, 0.34, BLUE, 0.1);
          });
          for (let i = 0; i < 3; i++) b.bar([(i - 1) * 1.2, 0.3 + n * 0.5, 0], [(i - 1) * 1.2, 1.6 + n * 0.5, 0], 0.16, '#c9ced0|9');
        }),
      6,
    ],
    // the hall of concrete closes round it
    [
      5,
      9,
      (b, s) =>
        b.at(0, 0.08, -1.4, 0, () => {
          const h = [0, 0, 0, 0, 0, 1.6, 4.4, 6.8, 7, 7][s],
            w = 9,
            d = 8;
          sides(b, w, d, (W, q) => {
            const V = q === 'l' || q === 'r' ? W - 0.9 : W;
            if (q === 'f' && s < 8) two((k) => wall(b, 2.2, 0, h, 0.45, CONC, { x: k * 3.4, rag: 0.4 }));
            else wall(b, V, 0, h, 0.45, CONC, { rag: s < 8 ? 0.4 : 0 });
            // deep ribs of concrete, a long window high up
            for (let i = 0; i <= 5; i++)
              if (q !== 'f' || s > 7 || Math.abs(i - 2.5) > 1.6)
                if (q !== 'f' || Math.abs(i - 2.5) > 0.6) b.box((i / 5 - 0.5) * (W - 0.4), 0, 0.2, 0.42, h, 0.5, CONC, { in: 0.03 });
            if (s < 8) return;
            for (let i = 0; i < 5; i++) if (q !== 'f' || i === 0 || i === 4) b.plate(((i + 0.5) / 5 - 0.5) * (W - 0.4), 5.0, 1.0, 1.1, GLASS, 0.03, { uv: [[0, 0], [2, 0], [2, 1], [0, 1]] }); // prettier-ignore
            if (q !== 'f') return;
            // a tall slit in the front lets the blue light out
            b.plate(0, 0.1, 3.0, 5.9, '#3c4145|9', 0.03);
            for (const x of [-1, 0, 1]) b.plate(x, 0.6, 0.42, 5.0, s > 8 ? BLUE : DARK, 0.06, { uv: [[0, 0], [1, 0], [1, 4], [0, 4]] }); // prettier-ignore
            b.box(0, 6.0, 0.4, 3.8, 0.3, 1.0, CONC);
          });
          if (s === 7)
            for (let i = 0; i < (b.far ? 2 : 6); i++)
              b.bar([-4.5, 6.9, -3.6 + i * (b.far ? 7 : 1.45)], [4.5, 6.9, -3.6 + i * (b.far ? 7 : 1.45)], 0.24, STEELC);
          if (s < 8) return;
          vault(b, w + 0.3, d, 7, 1.7, '#9aa09b|9', { n: 10, ends: [-1, 1], end: CONC });
        }),
    ],
    // stacks, round towers for the cooling water, tanks
    [
      7,
      9,
      (b, s) => {
        const h = [0, 0, 0, 0, 0, 0, 0, 4.6, 8, 11.8][s];
        two((k) => stack(b, 6.7 + k * 0.9, -5.6, 0.5, h, WHITE, { foot: 0, n: b.far ? 5 : 12, rings: s > 8 ? 4 : 0 }));
        if (s < 8) return;
        b.lathe(6.8, 0, -0.6, [[1.75, 0], [1.4, 1.6], [1.2, 3.2], [1.28, 4.4], [1.36, s > 8 ? 5.4 : 4.5], [1.2, s > 8 ? 5.4 : 4.5]], b.far ? 8 : 16, CONC, { flat: false }); // prettier-ignore
        if (!b.far) ring(16, (x, z) => b.bar([6.8 + x * 1.9, 0, -0.6 + z * 1.9], [6.8 + x * 1.62, 0.8, -0.6 + z * 1.62], 0.1, CONC));
      },
    ],
    [
      9,
      9,
      (b) => {
        // a ball of steel, pipes, a stone with one line for those who worked here
        b.lathe(6.7, 0.5, 4.3, [[0, 0], [0.95, 0.35], [1.5, 1.5], [0.95, 2.65], [0, 3]], b.far ? 7 : 14, WHITE, { flat: false, soft: 1 }); // prettier-ignore
        for (let i = 0; i < 6; i++) { const q = i * 1.047; b.bar([6.7 + Math.cos(q) * 1.5, 0, 4.3 + Math.sin(q) * 1.5], [6.7 + Math.cos(q) * 1.42, 2, 4.3 + Math.sin(q) * 1.42], 0.12, '#87898a|9'); } // prettier-ignore
        b.bar([5.3, 2, 4.0], [4.4, 2, 1.8], 0.3, '#87898a|9');
        b.bar([5.6, 1.2, -1.2], [4.4, 1.2, -1.6], 0.36, '#87898a|9');
        b.box(0, 0, 5.6, 2.2, 0.3, 1.2, STONE);
        b.box(0, 0.3, 5.5, 1.6, 1.7, 0.4, '#4a4b4d|4', { in: 0.05 });
        b.lathe(0, 1.0, 5.72, [[0.36, 0], [0, 0.05]], 10, GOLD); // prettier-ignore
        if (b.far) return;
        for (const x of [-3.2, 3.2]) { tree(b, x, 5.4, 1.9, '#5b7a45|7'); lampPost(b, I, x * 0.55, 6.6, 1.6); } // prettier-ignore
        for (let i = 0; i < 3; i++) sack(b, -3 + i * 0.4, 0.08, 3.4, 0.16);
      },
    ],
  ],
  lamps: (s) => (s > 8 ? [[0, 3.4, 3.4, 4], [-7.9, 4.6, -6.9, 1.8], [7.9, 4.6, 6.9, 1.8], [1.8, 1.6, 6.6, 1]] : s > 4 && s < 8 ? [[0, 3, 1.4, 2.2]] : [[7.9, 4.6, 6.9, 1.2]]), // prettier-ignore
  smoke: (s) => (s > 8 ? [[6.8, 5.4, -0.6, 2.2], [7.6, 12, -5.6, 0.6]] : []), // prettier-ignore
  flags: [[2.1, -1.9, 7.6, 2.2, 1.3], [2.1, 1.9, 7.6, 2.2, 1.3]], // prettier-ignore
});
