// The homes of the first age in each land, so that you know the region by its roofs before you read a name. Three levels, ids me_home1 .. me_home3, ground 3 x 3.
//   frost: long log houses under steep roofs, horns on the gables · stone: thick stone, slate held down with rocks · horse: round tents, then round halls · star: mud cubes with a roof to sleep on, a dome
//   crown: framed houses with thatch, then tile · ember: brick and frame, terraces, tall chimneys · fen: houses on posts with wide mossy roofs · sea: white walls, a roof like a turned boat
import { H, PI, win, door, frame, roof, chimney, barrel, crate, sack, logs, fence, dome } from '../kits/build_gunpowder.js';
import { put_in, hut, THATCH, OAK, PALE } from './works.js';
const FELT = ['#d8cdb4|6', '#cdbf9f|6', '#bfae8c|6'],
  TURF = '#59663a|2',
  LOG = '#76553a|12';
const circle = (n, r, a0 = 0) => Array.from({ length: n }, (_, i) => [Math.sin(a0 + (i / n) * 2 * PI) * r, Math.cos(a0 + (i / n) * 2 * PI) * r]);
const clutter = (b, S, k, x = 1.2, z = 1.25) => {
  if (k % 3 === 0) (barrel(b, x, 0, z, 0.15, 0.36), b.far || crate(b, x - 0.38, 0, z + 0.05, 0.28, 0.3));
  else if (k % 3 === 1) logs(b, x - 0.1, z, 3, 0.8);
  else (sack(b, x, 0, z, 0.16), b.far || sack(b, x - 0.32, 0, z + 0.04, 0.14));
};
// ---------------------------------------------------------------- frost
function frost(b, S, k, lv) {
  const w = 2.9,
    d = [2.5, 2.7, 2.8][lv],
    h = [0.62, 0.95, 1.15][lv],
    up = lv === 2 ? 0.85 : 0,
    rise = [1.75, 1.95, 1.9][lv],
    y = h + up,
    m = LOG.split('|')[0] + '|1';
  // the gable looks at the street
  b.box(0, 0, 0, w - 0.35, y, d, m, { f: 'fblr' });
  b.box(0, 0, 0, w - 0.2, 0.18, d + 0.12, S.stone);
  if (!b.far) for (const s of [-1, 1]) for (let i = 0; i < Math.round(y / 0.24); i++) b.at((s * (w - 0.42)) / 2, 0.24 + i * 0.24, d / 2 + 0.1, 0, () => b.cyl(0, 0, -0.1, 0.09, 0.09, 0.2, 5, '#a98258|1'), H); // prettier-ignore
  b.at(
    0,
    0,
    0,
    -H,
    () =>
    roof(b, lv === 0 ? TURF : k % 2 ? '#5b4e42|5' : S.roof, { w: d, d: w - 0.35, y, prof: [[0, 0], [(w - 0.35) / 2, rise]], open: 'lr', ov: 0.32, wall: m, barge: '#c9b48c|1' }), // prettier-ignore
  );
  // crossed boards at both ends of the ridge
  for (const z of [d / 2 + 0.3, -d / 2 - 0.3])
    for (const s of [-1, 1]) b.bar([s * 0.34, y + rise - 0.42, z], [-s * 0.26, y + rise + 0.42, z], 0.08, '#c9b48c|1');
  b.at(0, 0, d / 2, 0, () => {
    door(b, S, lv === 2 ? 0 : -0.45, 0.46, 0.78, { hood: lv > 0, m: ['#7c3a2c|1', '#40617a|1', '#6b4327|1'][k % 3] });
    if (lv < 2) win(b, S, 0.55, 0.42, 0.3, 0.32, { a: 0 });
    else for (const x of [-0.82, 0.82]) win(b, S, x, 0.42, 0.32, 0.4, { a: 0 });
    if (up) for (const x of [-0.7, 0, 0.7]) win(b, S, x, h + 0.2, 0.3, 0.42, { a: 0 });
    win(b, S, 0, y + 0.42, 0.28, 0.36, { a: 0 });
  });
  chimney(b, 0.1, y + rise * 0.7, -d * 0.22, rise * 0.3 + 0.45, { m: S.stone, w: 0.34, pots: 1 });
  logs(b, -1.35, -0.2, 4, 1.2, H);
  if (k % 2 === 0) clutter(b, S, k);
}
// ---------------------------------------------------------------- stone
function stone(b, S, k, lv) {
  const h = [0.98, 1.1, 1.2][lv];
  hut(b, S, 0, 0, 2.85, 2.6, {
    h,
    up: lv ? [0, 0.85, 1.1][lv] : 0,
    wall: S.stone,
    wall2: lv === 1 ? S.timber : S.stone,
    jet: 0,
    pitch: 0.62,
    rm: S.roof,
  });
  if (lv) {
    // a gallery of wood under the eaves
    const y = h + 0.02;
    b.box(0, y, 1.5, 2.7, 0.07, 0.42, OAK, { f: 'fblrtu' });
    if (!b.far) b.at(0, y, 0, 0, () => fence(b, [[-1.33, 1.68], [1.33, 1.68]], 0.42, OAK, 0.3)); // prettier-ignore
  }
  const n = b.far ? 0 : 5 - b.eco;
  for (let i = 0; i < n; i++) b.lathe(-1.1 + i * 0.52, h + [0.35, 1.2, 1.45][lv] + (i % 2) * 0.16, 0.95 - (i % 2) * 0.24, [[0.12, 0], [0.09, 0.09], [0, 0.12]], 5, S.stone); // prettier-ignore
  b.box(1.3, 0, 1.55, 0.7, 0.32, 0.16, S.stone);
  clutter(b, S, k, -1.15, 1.55);
}
// ---------------------------------------------------------------- horse
function tent(b, S, x, z, r, h, k, o = {}) {
  const f = FELT[k % 3],
    n = b.far ? 8 : 16;
  b.lathe(x, 0, z, [[r, 0], [r * 1.03, h * 0.45], [r * 0.98, h]], n, o.wall || f, { flat: false }); // prettier-ignore
  b.lathe(x, h, z, [[r * 1.08, -0.06], [r * 0.62, r * 0.42], [r * 0.2, r * 0.66]], n, o.top || f, { flat: false }); // prettier-ignore
  b.lathe(x, h + r * 0.64, z, [[r * 0.24, 0], [r * 0.24, 0.1], [0, 0.16]], b.far ? 6 : 10, OAK, { flat: true }); // prettier-ignore
  // the bands of the clan
  b.lathe(x, h * 0.72, z, [[r * 1.035, 0], [r * 1.025, 0.15]], n, S.c1, { flat: false }); // prettier-ignore
  if (!b.far) {
    b.lathe(x, 0.12, z, [[r * 1.02, 0], [r * 1.03, 0.07]], n, OAK, { flat: false }); // prettier-ignore
    for (const [X, Z] of circle(6 - b.eco, r, 0.5))
      b.bar([x + X * 1.09, h - 0.05, z + Z * 1.09], [x + X * 0.24, h + r * 0.66, z + Z * 0.24], 0.035, '#8a6a44|1');
  }
  b.at(x, 0, z + r * 0.96, 0, () => {
    b.box(0, 0, 0, 0.62, h * 0.92, 0.16, OAK);
    b.plate(0, 0.05, 0.42, h * 0.76, ['#a8432c|1', '#3f6a6a|1', '#8a5a2c|1'][k % 3], 0.09);
    if (!b.far) b.box(0, 0.78 * h, 0.12, 0.76, 0.07, 0.3, OAK, { f: 'fblrtu' });
  });
  b.puff(x, h + r * 0.75, z, 0.35);
}
function steppe(b, S, k, lv) {
  if (lv === 0) {
    tent(b, S, 0, -0.1, 1.22, 0.85, k);
    if (k % 2) logs(b, 1.2, 1.1, 2, 0.7);
    else clutter(b, S, k, 1.15, 1.2);
    return;
  }
  if (lv === 1) {
    tent(b, S, -0.3, -0.25, 1.15, 1.0, k + 1, { wall: PALE, top: THATCH });
    tent(b, S, 0.95, 0.75, 0.62, 0.66, k);
    fence(b, [[-1.4, 1.35], [-0.6, 1.35]], 0.42, PALE, 0.4); // prettier-ignore
    clutter(b, S, k, -1.2, 1.1);
    return;
  }
  // a round hall of wood on a stone foot, its roof in two steps
  const n = b.far ? 8 : 12;
  b.lathe(0, 0, -0.05, [[1.42, 0], [1.38, 0.22]], n, S.stone, { flat: true }); // prettier-ignore
  b.lathe(0, 0.2, -0.05, [[1.3, 0], [1.3, 1.15]], n, S.plaster, { flat: true }); // prettier-ignore
  if (!b.far) for (const [x, z] of circle(n, 1.3, PI / n)) b.box(x, 0.2, z - 0.05, 0.1, 1.15, 0.1, S.timber, { f: 'fblr' });
  b.lathe(0, 1.32, -0.05, [[1.62, -0.05], [0.72, 0.72]], n, S.roof, { flat: true }); // prettier-ignore
  b.lathe(0, 1.98, -0.05, [[0.72, 0], [0.72, 0.42]], n, S.timber, { flat: true }); // prettier-ignore
  b.lathe(0, 2.38, -0.05, [[0.98, -0.04], [0.1, 0.85], [0, 0.95]], n, S.roof, { flat: true }); // prettier-ignore
  b.lathe(0, 1.14, -0.05, [[1.33, 0], [1.33, 0.16]], n, S.c1, { flat: true }); // prettier-ignore
  b.at(0, 0, 1.22, 0, () => door(b, S, 0, 0.5, 0.88, { hood: 1 }));
  for (const q of [0.75, -0.75, 2.2, -2.2]) b.at(Math.sin(q) * 1.27, 0, -0.05 + Math.cos(q) * 1.27, q, () => win(b, S, 0, 0.62, 0.3, 0.4, { a: 0 }));
  b.puff(0, 3.3, 0, 0.45);
}
// ---------------------------------------------------------------- star
function desert(b, S, k, lv) {
  const m = S.plaster,
    m2 = ['#c39a68|3', '#d3bd94|3', '#b98d60|3'][k % 3],
    box = (x, z, w, d, h, c) => {
      b.box(x, 0, z, w, h, d, c, { f: 'fblr', in: 0.05 });
      b.box(x, h - 0.12, z, w - 0.32, 0.02, d - 0.32, '#a98c62|3', { f: 't' });
      for (const s of [-1, 1])
        (b.box(x + s * (w / 2 - 0.12), h - 0.02, z, 0.14, 0.16, d - 0.1, c), b.box(x, h - 0.02, z + s * (d / 2 - 0.12), w - 0.1, 0.16, 0.14, c));
      if (!b.far && b.eco < 2) for (let i = 0; i < 4; i++) b.box(x - w / 2 + ((i + 0.5) / 4) * w, h - 0.3, z + d / 2 + 0.06, 0.08, 0.08, 0.2, OAK);
    };
  const h = [1.05, 1.2, 1.3][lv];
  box(-0.1, -0.15, 2.6, 2.4, h, m);
  if (lv > 0) (box(k % 2 ? -0.6 : 0.5, -0.45, 1.5, 1.6, h + 0.95, m2), b.at(k % 2 ? -0.6 : 0.5, 0, 0.34, 0, () => win(b, S, 0, h + 0.3, 0.3, 0.4)));
  if (lv > 1) (box(k % 2 ? 0.85 : -0.95, -0.5, 1.0, 1.3, h + 0.5, m), dome(b, S, k % 2 ? -0.6 : 0.5, h + 0.98, -0.45, 0.62, { n: b.far ? 8 : 14 }));
  b.at(-0.1, 0, 1.02, 0, () => {
    door(b, S, k % 2 ? 0.5 : -0.5, 0.46, 0.8, { m: ['#3f7a86|1', '#7a4a2a|1', '#5a6f8a|1'][k % 3] });
    win(b, S, k % 2 ? -0.5 : 0.5, 0.45, 0.3, 0.34);
  });
  // stairs to the roof where one sleeps in summer, and a cloth against the sun
  const n = b.far ? 2 : 5;
  for (let i = 0; i < n; i++) b.box(1.33, 0, 1.0 - ((i + 0.5) * 1.7) / n, 0.34, ((i + 1) * h) / n, 1.7 / n, m2, { f: 'flrt' });
  if (lv < 2) {
    const x = lv ? (k % 2 ? 0.6 : -0.85) : -0.5;
    b.box(x, h + 0.72, 0.2, 1.05, 0.03, 0.95, S.c1);
    for (const [q, r] of [[-0.48, 0.6], [0.48, 0.6], [-0.48, -0.2], [0.48, -0.2]]) b.bar([x + q, h - 0.05, r], [x + q, h + 0.72, r], 0.05, OAK); // prettier-ignore
  }
  b.lathe(-1.15, 0, 1.3, [[0.1, 0], [0.2, 0.18], [0.1, 0.36], [0.13, 0.42]], 7, '#a8623a|0'); // prettier-ignore
  if (!b.far) b.lathe(-0.8, 0, 1.38, [[0.08, 0], [0.15, 0.14], [0.08, 0.27], [0.1, 0.31]], 7, '#8f5030|0'); // prettier-ignore
}
// ---------------------------------------------------------------- crown, ember
// the other three sides of a framed house: beams from the foot to the eaves, small windows, a cross beam over them. floors = [[from, height], ..]
const beams =
  (S, floors, n = 3) =>
  (b, W) => {
    for (const [y, h] of floors) {
      if (!b.far) frame(b, W, y, h, OAK, n);
      for (const x of [-W / 4, W / 4]) win(b, S, x, y + 0.36, 0.28, 0.34, { a: 0 });
    }
    const [y, h] = floors.at(-1);
    if (!b.far) b.box(0, y + h, 0.03, W, 0.09, 0.07, OAK, { f: 'flrtu' });
  };
const crown = (b, S, k, lv) => {
  const f = k % 2 ? 1 : -1;
  hut(b, S, 0, 0, 2.85, 2.6, {
    h: 1.1,
    up: [0, 0.9, 1.05][lv],
    wall: lv === 2 ? S.ashlar : S.plaster,
    wall2: S.plaster,
    door: f * 0.1,
    rm: lv === 0 ? THATCH : S.roof,
    ...(lv < 2 && { side: beams(S, lv ? [[0.02, 1.06], [1.12, 0.86]] : [[0.02, 1.06]]), back: beams(S, lv ? [[0.02, 1.06], [1.12, 0.86]] : [[0.02, 1.06]], 4) }), // prettier-ignore
    pitch: [0.95, 0.85, 0.8][lv],
    dormers: lv === 2 ? 2 : 0,
    roof: lv === 1 && k % 3 === 1 ? 'front' : 'along',
    front: (b, W) => {
      if (lv < 2) (b.box(0, 0, 0.03, W, 0.22, 0.06, S.stone, { f: 'ft' }), frame(b, W, 0.2, 0.9, OAK, 3));
      door(b, S, f * 0.1, 0.44, 0.8, { a: 1, hood: lv > 0 });
      for (const x of [-0.95, 0.95]) win(b, S, x, 0.42, 0.36, 0.4, { a: lv === 2 ? 1 : 0, s: 1, box: k % 2 });
      if (lv === 1) frame(b, W, 1.1, 0.9, OAK, 4);
      if (lv) for (const x of [-0.8, 0, 0.8]) win(b, S, x, 1.32, 0.34, 0.46, { a: lv === 2 ? 1 : 0, s: 1 });
    },
  });
  clutter(b, S, k, 1.15 * -f, 1.5);
};
const ember = (b, S, k, lv) => {
  const f = k % 2 ? 1 : -1,
    pot = S.brick;
  hut(b, S, 0, 0.1, 2.85, 2.5, {
    h: 1.15,
    up: [0, 1.0, 1.1][lv],
    wall: lv === 0 ? S.plaster : S.brick,
    ...(!lv && { side: beams(S, [[0.02, 1.1]]), back: beams(S, [[0.02, 1.1]], 4) }), // prettier-ignore
    wall2: lv === 1 ? S.plaster : S.brick,
    jet: lv === 1 ? 1 : 0,
    rm: S.roof,
    roof: lv === 2 ? 'front' : 'along',
    pitch: 0.7,
    chim: 0,
    front: (b, W) => {
      const o = lv === 1 ? 0.18 : 0;
      if (lv === 0) frame(b, W, 0.05, 1.08, OAK, 4);
      // a wide arch: everybody here has a workshop below
      b.at(
        -f * 0.6,
        0,
        0,
        0,
        () => (
          b.plate(0, 0.04, 0.95, 0.82, '#2b221c|0', 0.03),
          b.far || (b.box(0, 0.4, 0.12, 0.95, 0.07, 0.24, PALE, { f: 'fblrtu' }), b.light(0, 0.6, 0.2, 0.5))
        ),
      );
      door(b, S, f * 0.75, 0.42, 0.82, {});
      if (lv) for (const x of [-0.85, 0, 0.85]) b.at(0, 0, o, 0, () => win(b, S, x, 1.4, 0.36, 0.52, { s: 1 }));
      if (lv === 1) b.at(0, 0, o, 0, () => frame(b, W, 1.15, 1.0, OAK, 3));
    },
  });
  // the tall chimney of this land, with fire below it
  const x = f * 1.12,
    h = [2.5, 3.5, 4.1][lv];
  b.box(x, 0, -0.95, 0.62, h * 0.55, 0.62, pot, { in: 0.08 });
  b.cyl(x, h * 0.5, -0.95, 0.2, 0.15, h * 0.5, 8, pot);
  b.lathe(x, h - 0.12, -0.95, [[0.2, 0], [0.22, 0.1], [0.13, 0.16]], 8, '#2f8f86|0'); // prettier-ignore
  b.puff(x, h + 0.15, -0.95, 0.6);
  clutter(b, S, k, -f * 1.2, 1.5);
};
// ---------------------------------------------------------------- fen
function fen(b, S, k, lv) {
  const y = [0.5, 0.55, 0.6][lv],
    h = [0.85, 0.95, 1.05][lv],
    up = lv === 2 ? 0.85 : 0,
    w = 2.3,
    d = 1.95,
    m = lv ? S.plaster : '#6d5238|1';
  for (const x of [-1.15, 0, 1.15]) for (const z of [-1.1, 1.15]) b.box(x, 0, z, 0.13, y, 0.13, OAK, { f: 'fblr' });
  b.box(0, y, 0.05, 2.75, 0.1, 2.6, PALE, { f: 'fblrtu' });
  b.box(0, y + 0.08, -0.2, w, h, d, m, { f: 'fblr' });
  if (up) b.box(0, y + 0.08 + h, -0.12, w + 0.12, up, d + 0.24, S.timber, { f: 'fblru' });
  const Y = y + 0.08 + h + up;
  // the roof comes down far over the walls, thick and green
  roof(b, lv === 2 ? S.roof : '#5f5a35|2', { w: w + 0.1, d: d + (up ? 0.3 : 0), y: Y, prof: [[-0.0, 0], [0.42, 0.62], [(d + (up ? 0.3 : 0)) / 2, 1.5]], open: 'lr', ov: 0.42, wall: up ? S.timber : m, barge: OAK, t: 0.13 }); // prettier-ignore
  b.at(0, y + 0.08, d / 2 - 0.2, 0, () => {
    if (lv) frame(b, w, 0, h, OAK, 3);
    door(b, S, k % 2 ? 0.45 : -0.45, 0.44, 0.72, { steps: 0 });
    win(b, S, k % 2 ? -0.5 : 0.5, 0.3, 0.32, 0.34, { a: 0, box: 1 });
    if (up) for (const x of [-0.6, 0.6]) win(b, S, x, h + 0.22, 0.32, 0.4, { a: 0, e: 0.2 });
  });
  if (!b.far) {
    // a ladder of planks, a rail, reeds and a net
    for (let i = 0; i < 4; i++) b.box(k % 2 ? 0.45 : -0.45, 0, 1.38 + i * 0.1, 0.5, y - i * (y / 4), 0.1, PALE, { f: 'flrt' });
    const s = k % 2 ? -1 : 1;
    b.at(0, y + 0.1, 0, 0, () => fence(b, [[s * 0.15, 1.28], [s * 1.33, 1.28], [s * 1.33, -1.1]], 0.36, OAK, 0.45)); // prettier-ignore
    for (const [x, z] of [[-1.38, 1.3], [-1.45, 0.95], [1.42, -1.25]]) b.cyl(x, 0, z, 0.1, 0.02, 0.75, 5, '#8a9450|7'); // prettier-ignore
  }
  chimney(b, k % 2 ? -0.7 : 0.7, Y + 0.7, -0.2, 1.05, { m: S.stone, w: 0.26, pots: 1, smoke: 0.35 });
}
// ---------------------------------------------------------------- sea
function sea(b, S, k, lv) {
  const wash = ['#ddd6c4|3', '#d8c6a4|3', '#b4c6c6|3'][k % 3],
    w = 2.75,
    d = 2.3,
    h = [0.95, 1.1, 1.15][lv],
    up = [0, 0.85, 1.05][lv],
    y = h + up;
  b.box(0, 0, -0.1, w, h, d, lv ? S.stone : wash, { f: 'fblr' });
  if (up) b.box(0, h, -0.1, w, up, d, wash, { f: 'fblr' });
  b.box(0, 0, -0.1, w + 0.08, 0.2, d + 0.08, S.stone);
  // a boat turned upside down: the ridge bends up at bow and stern
  const n = b.far ? 3 : 7,
    R = (i) => {
      const t = (i / n) * 2 - 1;
      return { x: t * (w / 2 + 0.22), y: y + 1.02 + 0.34 * t * t, e: y - 0.04 + 0.12 * t * t, z: (d / 2 + 0.24) * (1 - 0.1 * t ** 4) };
    },
    m = lv === 2 ? S.roof : k % 2 ? '#6f6a5c|1' : '#8a7458|1';
  for (let i = 0; i < n; i++) {
    const a = R(i),
      c = R(i + 1);
    for (const s of [1, -1]) {
      const lo = [[a.x, a.e, s * a.z - 0.1], [c.x, c.e, s * c.z - 0.1]], // prettier-ignore
        mi = [[a.x, a.e + (a.y - a.e) * 0.62, s * a.z * 0.66 - 0.1], [c.x, c.e + (c.y - c.e) * 0.62, s * c.z * 0.66 - 0.1]], // prettier-ignore
        hi = [[a.x, a.y, -0.1], [c.x, c.y, -0.1]], // prettier-ignore
        q = (p, r) => b.poly(s > 0 ? [p[0], p[1], r[1], r[0]] : [p[1], p[0], r[0], r[1]], m, { rot: lv === 2 ? 0 : 1, j: 0.02 });
      q(lo, mi);
      q(mi, hi);
    }
  }
  for (const s of [-1, 1]) {
    const a = R(s > 0 ? n : 0),
      X = (s * w) / 2,
      p = [[X, y, d / 2 - 0.1], [X, y, -d / 2 - 0.1], [X, a.e + (a.y - a.e) * 0.62, -a.z * 0.62 - 0.1], [X, a.y - 0.02, -0.1], [X, a.e + (a.y - a.e) * 0.62, a.z * 0.62 - 0.1]]; // prettier-ignore
    b.poly(s > 0 ? p : [...p].reverse(), wash);
    b.bar([a.x, a.y - 0.12, -0.1], [a.x + s * 0.16, a.y + 0.36, -0.1], 0.09, OAK);
  }
  b.at(0, 0, d / 2 - 0.1, 0, () => {
    const f = k % 2 ? 1 : -1;
    door(b, S, f * 0.55, 0.44, 0.8, { m: ['#2f6f8a|1', '#a04a34|1', '#3f7a6a|1'][k % 3] });
    win(b, S, -f * 0.55, 0.42, 0.36, 0.36, { a: 0, s: 1 });
    if (up) for (const x of [-0.75, 0, 0.75]) win(b, S, x, h + 0.24, 0.32, 0.42, { a: 0, s: 1 });
  });
  chimney(b, 0.75, y + 0.72, -0.45, 0.9, { m: S.stone, w: 0.28, pots: 1, smoke: 0.35 });
  if (k % 3 === 1 && !b.far) {
    // the net to dry
    for (const x of [-1.3, -0.4]) b.bar([x, 0, 1.45], [x, 0.85, 1.45], 0.05, OAK);
    b.box(-0.85, 0.22, 1.45, 0.85, 0.58, 0.03, '#9a8f6c|6');
  } else clutter(b, S, k, 1.15, 1.35);
}
const HOW = { north: frost, mountain: stone, plains: steppe, desert, empire: crown, inventors: ember, forest: fen, coast: sea };
const home = (lv) => (b, S, k) => HOW[S.id](b, S, k, lv);
// in a row: only where the houses have straight sides (tents, mud cubes, log houses and houses on posts stand alone in every town)
const ROWS = new Set(['mountain', 'empire', 'inventors', 'coast']),
  in_row = (f, kind) => (b, S, k) => {
    b.row = ROWS.has(S.id) ? kind : null;
    f(b, S, k);
    b.row = null;
  };
for (const kind of ['mid', 'endl', 'endr'])
  put_in({
    ['me_home1_' + kind]: ['Hut', 'build', [3, 3, 2.8], in_row(home(0), kind)],
    ['me_home2_' + kind]: ['House', 'build', [3, 3, 3.6], in_row(home(1), kind)],
    ['me_home3_' + kind]: ['Great house', 'build', [3, 3, 4.4], in_row(home(2), kind)],
  });
put_in({
  me_home1: ['Hut', 'build', [3, 3, 2.8], home(0)],
  me_home2: ['House', 'build', [3, 3, 3.6], home(1)],
  me_home3: ['Great house', 'build', [3, 3, 4.4], home(2)],
});
