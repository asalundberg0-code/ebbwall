// Buildings of the first ages that the kits do not have: the new ones of the medieval age. Same tools and same shape as src/view/kits/build_gunpowder.js,
// drawn by region: walls, roofs and ornaments come from style(). Ids me_...
import { H, IRON, DARK, EARTH, GRASS, kitOf, lot, win, door, frame, roof, top, chimney, shapeOf, barrel, crate, sack, heap, logs, wheel, fence, tree, sign, banner, column } from '../kits/build_gunpowder.js'; // prettier-ignore
export const KIT = {};
const HAY = '#b89a52|2',
  THATCH = '#8f7b56|2',
  OAK = '#6e4c31|1',
  PALE = '#9a7850|1',
  SOIL = '#5a4630|8';
// what the poor and the rich build with in the first age
export const poor = (S) => ({ desert: S.plaster, north: S.timber, mountain: S.stone, coast: S.stone, empire: S.stone })[S.id] || S.plaster;
export const rich = (S) => ({ desert: S.plaster, north: S.timber })[S.id] || S.stone;
export const cover = (S) =>
  S.id === 'desert' ? undefined : S.id === 'north' ? '#6c6f4c|2' : S.id === 'mountain' || S.id === 'coast' || S.id === 'empire' ? S.roof : THATCH;
const framed = (S) => S.upper === 'frame' || S.id === 'forest' || S.id === 'plains' || S.id === 'inventors';
export { HAY, THATCH, OAK, PALE, SOIL };

// one house w x d of the first age at x z: walls of the region, its roof, a door and windows in front. o: h, wall, rm, lv, door, big (cart door), chim, frame
export function hut(b, S, x, z, w, d, o = {}) {
  if (b.row) w = 3; // a house of a row reaches its neighbours
  const h = o.h ?? 1.15,
    wall = o.wall || poor(S),
    st = [{ h, m: wall }];
  if (o.up) st.push({ h: o.up, m: o.wall2 || (S.id === 'desert' ? S.plaster : S.upper === 'planks' || S.id === 'north' ? S.timber : S.plaster) });
  b.at(x, o.y || 0, z, o.ry || 0, () =>
    lot(b, S, b.row || 'solo', {
      w,
      d,
      st,
      jet: o.up && o.jet !== 0 && S.upper === 'frame' ? 0.18 : 0,
      pitch: o.pitch ?? Math.max(S.pitch, S.form === 'flat' ? 0.4 : 0.75),
      form: o.form || (S.form === 'flat' ? undefined : 'gable'),
      roof: o.roof,
      rm: o.rm || cover(S),
      pots: 1,
      cd: 0.34,
      chim: o.chim ?? 1,
      smoke: o.smoke,
      dormers: o.dormers,
      side: o.side,
      back: o.back,
      front: (b, W) => {
        if (wall !== S.stone && S.id !== 'desert') b.box(0, 0, 0.03, W, 0.2, 0.06, S.stone, { f: 'ft' });
        if (framed(S) && wall === S.plaster) frame(b, W, 0.2, h - 0.2, S.timber, Math.max(2, Math.round(W)));
        if (o.up && S.upper === 'frame') b.at(0, 0, o.jet !== 0 ? 0.18 : 0, 0, () => frame(b, W, h, o.up, S.timber, Math.max(2, Math.round(W))));
        if (o.front) return o.front(b, W);
        const D = o.door ?? 0;
        door(b, S, D, 0.42, 0.78, { a: S.arch === 2 ? 2 : 0 });
        const n = Math.max(1, Math.round(W / 1.3));
        for (let i = 0; i < n; i++) {
          const q = ((i + 0.5) / n - 0.5) * W;
          if (Math.abs(q - D) > 0.5) win(b, S, q, 0.42, 0.32, 0.4, { s: 1, a: 0 });
          if (o.up) win(b, S, q, h + 0.26, 0.32, 0.42, { s: 1, a: 0, e: S.upper === 'frame' && o.jet !== 0 ? 0.2 : 0.04 });
        }
      },
    }),
  );
}
// a roof on posts: open sheds, stalls and stables
export function shed(b, S, x, z, w, d, h, o = {}) {
  b.at(x, 0, z, o.ry || 0, () => {
    const n = Math.max(1, Math.round(w / 1.6)),
      p = o.post || S.timber;
    for (let i = 0; i <= n; i++)
      for (const q of o.back === 0 ? [1] : [-1, 1]) b.box((i / n - 0.5) * (w - 0.14), 0, q * (d / 2 - 0.08), 0.11, h, 0.11, p, { f: 'fblr' });
    if (o.wall) {
      b.box(0, 0, -d / 2 + 0.05, w, h, 0.08, o.wall, { f: 'fb' });
      if (o.ends) for (const q of [-1, 1]) b.box(q * (w / 2 - 0.04), 0, 0, 0.08, h, d, o.wall, { f: 'lr' });
    }
    b.box(0, h - 0.1, d / 2 - 0.08, w, 0.1, 0.1, p, { f: 'fbu' });
    if (S.form === 'flat') b.box(0, h, 0, w + 0.2, 0.12, d + 0.2, o.rm || '#a8875a|1', { f: 'fblrtu' });
    else {
      const s = shapeOf(S, d, { form: 'gable', pitch: o.pitch ?? Math.max(0.55, S.pitch * 0.85) });
      roof(b, o.rm || cover(S), { w, d, y: h, prof: s.prof, open: 'lr', ov: 0.16, wall: o.gable || OAK, barge: S.timber });
    }
  });
}
const post = (b, S, x, z, h, m) => b.box(x, 0, z, 0.1, h, 0.1, m || S.timber, { f: 'fblrt' });
// green things in rows: a bed of earth with plants on it
const bed = (b, x, z, w, d, m, h = 0.16, step = 0.34) => {
  b.box(x, 0, z, w, 0.09, d, SOIL, { f: 'fblrt', in: 0.03 });
  if (b.far) return b.box(x, 0.09, z, w - 0.12, h * 0.8, d - 0.12, m, { in: 0.05 });
  const n = Math.max(2, Math.round(w / step / (1 + b.eco * 0.35)));
  for (let i = 0; i < n; i++) b.lathe(x + ((i + 0.5) / n - 0.5) * (w - 0.1), 0.07, z, [[0, 0], [d * 0.34, h * 0.35], [d * 0.26, h * 0.8], [0, h]], 5, m, { flat: false, soft: 1 }); // prettier-ignore
};
const pen = (b, S, x0, z0, x1, z1, h = 0.55, gate) => {
  const m = S.id === 'desert' ? '#b99b72|3' : PALE,
    P = [[x0, z1], [x0, z0], [x1, z0], [x1, z1]]; // prettier-ignore
  if (S.id === 'mountain' || S.id === 'desert' || S.id === 'coast') {
    const w = S.id === 'desert' ? S.plaster : S.stone;
    b.box(x0, 0, (z0 + z1) / 2, 0.16, h * 0.8, z1 - z0, w);
    b.box(x1, 0, (z0 + z1) / 2, 0.16, h * 0.8, z1 - z0, w);
    b.box((x0 + x1) / 2, 0, z0, x1 - x0, h * 0.8, 0.16, w);
    const g = gate ?? 0;
    b.box((x0 + g - 0.5) / 2, 0, z1, g - 0.5 - x0, h * 0.8, 0.16, w);
    b.box((x1 + g + 0.5) / 2, 0, z1, x1 - g - 0.5, h * 0.8, 0.16, w);
    return;
  }
  fence(b, P, h, m, 0.6);
  const g = gate ?? 0;
  fence(b, [[x0, z1], [g - 0.5, z1]], h, m, 0.6); // prettier-ignore
  fence(b, [[g + 0.5, z1], [x1, z1]], h, m, 0.6); // prettier-ignore
};
const LEAF = { desert: '#8a9450|7', north: '#66784a|7', forest: '#4f7a38|7', coast: '#7f9450|7' };
const green = (S) => LEAF[S.id] || '#5f8a3e|7';
// ---------------------------------------------------------------- the new buildings of the medieval age
const garden = (b, S, k) => {
  const g = green(S);
  b.box(0, 0, 0, 6.8, 0.05, 4.8, '#75643f|8', { f: 't' });
  pen(b, S, -3.35, -2.35, 3.35, 2.35, 0.5, 1.1);
  const rows = [g, '#7fa04a|7', '#a8552f|7', '#8aa65c|7', '#b8963c|7'];
  for (let i = 0; i < 4; i++) bed(b, -1.55, -1.55 + i * 0.95, 2.9, 0.5, rows[(i + k) % 5], 0.2 + (i % 2) * 0.1);
  for (let i = 0; i < 2; i++) bed(b, 1.0, 0.15 + i * 0.95, 1.5, 0.5, rows[(i + 2 + k) % 5], 0.3);
  hut(b, S, 2.1, -1.35, 1.7, 1.4, { h: 0.85, chim: 0, front: (b) => door(b, S, 0, 0.42, 0.68, { steps: 0 }) });
  tree(b, 0.55, -1.45, 1.7, g);
  tree(b, 2.75, 0.55, 1.35, '#88a04a|7');
  // beans on poles
  if (!b.far)
    for (let i = 0; i < 3; i++) b.at(2.45, 0, 1.5 - i * 0.02, 0, () => { b.bar([-0.35 + i * 0.35, 0, 0.18], [-0.35 + i * 0.35, 1, 0], 0.03, PALE); b.bar([-0.35 + i * 0.35, 0, -0.18], [-0.35 + i * 0.35, 1, 0], 0.03, PALE); b.box(-0.35 + i * 0.35, 0.15, 0, 0.16, 0.7, 0.2, g, { in: 0.05 }); }); // prettier-ignore
  barrel(b, 1.05, 0, -0.75, 0.17, 0.4);
  if (!b.far) (sack(b, 1.2, 0, -1.9), crate(b, 1.0, 0, -1.25, 0.26, 0.3));
};
const workshop = (b, S, k) => {
  hut(b, S, -0.75, -0.45, 3.2, 2.8, { h: 1.2, up: 0.95, door: -0.9, wall: rich(S), pitch: undefined });
  shed(b, S, 1.65, -0.2, 1.6, 2.3, 1.15, { wall: S.id === 'desert' ? S.plaster : OAK });
  // the bench under the roof, and what is made there
  b.box(1.65, 0.42, -0.35, 1.2, 0.08, 0.5, PALE, { f: 'fblrtu' });
  if (!b.far) {
    for (const x of [-0.5, 0.5]) b.box(1.65 + x, 0, -0.35, 0.08, 0.42, 0.36, OAK, { f: 'fblr' });
    b.box(1.4, 0.5, -0.35, 0.3, 0.16, 0.24, S.c2);
    b.lathe(1.85, 0.5, -0.35, [[0.09, 0], [0.14, 0.1], [0.07, 0.22]], 7, '#a8623a|0'); // prettier-ignore
  }
  // cloth hung out to dry in the kingdom's colours
  for (const x of [-2.1, 0.7]) post(b, S, x, 1.65, 1.15);
  b.bar([-2.1, 1.1, 1.65], [0.7, 1.1, 1.65], 0.03, '#d8caa4|6');
  [S.c1, '#e6dcc4|6', S.c2, S.c1].slice(0, b.far ? 2 : 4).forEach((m, i) => b.box(-1.75 + i * 0.68, 0.42, 1.65, 0.5, 0.68, 0.03, m));
  barrel(b, 1.2, 0, 1.45);
  barrel(b, 1.55, 0, 1.6);
  crate(b, 2.1, 0, 1.45, 0.36, 0.2);
  if (!b.far) (crate(b, 2.08, 0.31, 1.45, 0.26, 0.6), sign(b, S, -1.9, 1.62, S.c2));
};
const court = (b, S) => {
  const m = rich(S);
  // a raised hall over an open arcade: the judge upstairs, the market of quarrels below
  hut(b, S, -0.35, -0.4, 4.2, 3.2, {
    h: 1.25,
    up: 1.35,
    wall: m,
    wall2: m,
    jet: 0,
    rm: S.id === 'desert' ? undefined : S.roof,
    chim: 0,
    front: (b, W) => {
      const n = b.far ? 3 : 4;
      for (let i = 0; i < n; i++) b.plate(((i + 0.5) / n - 0.5) * W, 0.05, (W / n) * 0.62, 0.95, DARK, 0.02);
      if (!b.far) for (let i = 0; i <= n; i++) column(b, S, (i / n - 0.5) * (W - 0.24), 0, 0.12, 0.1, 1.15);
      b.box(0, 1.18, 0.09, W + 0.1, 0.12, 0.22, S.trim, { f: 'ftlru' });
      for (let i = 0; i < 3; i++) win(b, S, (i - 1) * 1.3, 1.6, 0.46, 0.76, { a: S.arch || 1 });
      banner(b, S, -0.65, 2.5, 0.34, 0.75);
      banner(b, S, 0.65, 2.5, 0.34, 0.75);
    },
  });
  // stairs outside, up to the door of the hall
  for (let i = 0; i < (b.far ? 2 : 7); i++) {
    const n = b.far ? 2 : 7;
    b.box(2.35, 0, 1.55 - ((i + 0.5) * 2.4) / n, 1.0, ((i + 1) * 1.25) / n, 2.4 / n, S.stone, { f: 'flrt' });
  }
  b.box(2.35, 0, -1.3, 1.0, 1.25, 0.95, S.stone, { f: 'fblrt' });
  shed(b, S, 2.35, -1.3, 1.0, 0.95, 2.15, { pitch: 0.7, rm: S.roof });
  b.at(1.76, 0, -1.3, H, () => door(b, S, 0, 0.5, 0.9, { steps: 0 }));
  // the stone where the law is read
  b.box(-1.9, 0, 1.9, 0.9, 0.22, 0.8, S.stone);
  b.box(-1.9, 0.22, 1.9, 0.5, 0.2, 0.44, S.stone);
  b.box(-1.9, 0.42, 1.9, 0.14, 1.1, 0.14, S.stone, { in: 0.02 });
  b.box(-1.9, 1.5, 1.9, 0.3, 0.3, 0.3, S.c2, { in: 0.08 });
};
const shelter = (b, S) => {
  // a long vault under a bank of earth with grass on it: a door of heavy stone, air pipes, stores beside it
  const g = S.id === 'desert' ? '#a98f5e|8' : S.id === 'north' ? '#6f7a52|8' : GRASS;
  b.lathe(0, 0, -0.35, [[1.85, 0], [1.62, 0.55], [1.05, 1.12], [0, 1.4]], b.far ? 8 : 14, g, { flat: false, soft: 1 }); // prettier-ignore
  b.box(0, 0, 0.85, 1.9, 1.35, 1.0, S.stone, { in: 0.05 });
  b.box(0, 1.35, 0.85, 2.05, 0.14, 1.1, S.id === 'desert' ? S.plaster : S.stone);
  b.at(0, 0, 1.36, 0, () => {
    door(b, S, 0, 0.72, 0.95, { a: S.arch || 1, lamp: 1 });
    b.poly([[-0.2, 1.5, 0.02], [0.2, 1.5, 0.02], [0.2, 1.78, 0.02], [0, 1.95, 0.02], [-0.2, 1.78, 0.02]], S.c1); // prettier-ignore
  });
  for (const [x, z, h] of [[-0.7, -0.8, 1.5], [0.75, -0.6, 1.45]]) { b.cyl(x, 0.6, z, 0.12, 0.1, h - 0.6 + 0.35, 7, S.stone); b.cyl(x, h + 0.35, z, 0.18, 0.02, 0.18, 7, S.id === 'desert' ? S.plaster : S.roof); } // prettier-ignore
  logs(b, -1.5, 1.35, 3, 0.8, H);
  barrel(b, 1.35, 0, 1.3, 0.17, 0.42);
  barrel(b, 1.65, 0, 1.05, 0.17, 0.42);
  if (!b.far) (sack(b, 1.3, 0, 1.7, 0.17), sack(b, 1.6, 0, 1.55, 0.15));
};
const horse = (b, x, z, ry, m) =>
  b.at(x, 0, z, ry, () => {
    b.box(0, 0.42, 0, 0.26, 0.3, 0.72, m, { in: 0.03, f: 'fblrtu' });
    b.bar([0, 0.6, 0.3], [0, 0.98, 0.52], 0.16, m);
    b.bar([0, 0.98, 0.45], [0, 0.86, 0.78], 0.13, m);
    if (!b.far) for (const X of [-0.08, 0.08]) for (const Z of [-0.28, 0.28]) b.bar([X, 0, Z], [X, 0.46, Z], 0.07, m);
    b.bar([0, 0.68, -0.36], [0, 0.3, -0.5], 0.07, DARK);
  });
const stud = (b, S) => {
  b.box(0, 0, 0.9, 7.6, 0.05, 3.6, EARTH, { f: 't' });
  // the long stable, open to the yard
  shed(b, S, -0.9, -1.9, 5.6, 1.9, 1.35, { wall: S.id === 'desert' ? S.plaster : OAK, ends: 1 });
  for (let i = 0; i < (b.far ? 0 : 4); i++) b.box(-3.0 + i * 1.4, 0, -1.7, 0.07, 0.85, 1.4, OAK, { f: 'lrt' });
  hut(b, S, 2.85, -1.75, 2.0, 2.2, { h: 1.2, up: 0.85, wall: rich(S) });
  pen(b, S, -3.8, -0.75, 3.8, 2.8, 0.62, 2.2);
  horse(b, -2.2, 0.6, 0.7, '#6b4327|6');
  horse(b, -0.6, 1.6, -1.2, '#4a382c|6');
  if (!b.far) horse(b, 0.9, 0.4, 2.4, '#b59a78|6');
  heap(b, -3.1, -0.2, 0.55, 0.75, HAY, 9);
  b.box(1.6, 0, 2.35, 1.3, 0.3, 0.42, OAK, { f: 'fblr' });
  b.box(1.6, 0.24, 2.35, 1.2, 0.02, 0.34, '#3f6474|9', { f: 't' });
};
const depot = (b, S) => {
  // thick walls, small high windows, one iron door
  const m = S.id === 'north' ? S.stone : rich(S);
  b.box(0, 0, -0.35, 4.1, 0.3, 3.1, S.stone, { in: 0.08 });
  b.box(0, 0.25, -0.35, 3.8, 2.0, 2.8, m, { f: 'fblr', in: 0.05 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(x * 1.8, 0, -0.35 + z * 1.3, 0.5, 1.75, 0.5, S.stone, { in: 0.07 });
  b.box(0, 2.18, -0.35, 3.95, 0.14, 2.95, S.trim, { f: 'fblrtu' });
  b.at(0, 0, -0.35, 0, () =>
    top(b, S, 3.8, 2.8, 2.3, m, { form: S.form === 'flat' ? 'flat' : 'hip', m: S.id === 'desert' ? undefined : S.roof, crenel: 1 }),
  );
  b.at(0, 0, 1.07, 0, () => {
    door(b, S, 0, 0.86, 1.15, { a: S.arch || 1, m: IRON, steps: 2 });
    for (const x of [-1.2, 1.2])
      (b.plate(x, 1.35, 0.26, 0.42, DARK, 0.02), b.far || (b.plate(x, 1.35, 0.04, 0.42, IRON, 0.04), b.plate(x, 1.53, 0.26, 0.04, IRON, 0.04)));
    banner(b, S, -0.75, 1.9, 0.3, 0.7);
    banner(b, S, 0.75, 1.9, 0.3, 0.7);
  });
  crate(b, -1.9, 0, 1.55, 0.42, 0.1);
  crate(b, -1.4, 0, 1.6, 0.34, 0.4);
  barrel(b, 1.75, 0, 1.5, 0.17, 0.42);
  if (!b.far) (crate(b, -1.85, 0.36, 1.55, 0.3, 0.5), wheel(b, 2.2, 0.3, 1.2, 0.3, 0.07, OAK, { ry: H }));
};
export const put_in = (o) => kitOf('medieval', KIT, o);
put_in({
  me_garden: ['Kitchen garden', 'build', [6.9, 4.9, 1.9], garden],
  me_workshop: ['Workshop', 'build', [5, 4, 3.6], workshop],
  me_court: ['Court house', 'build', [6, 5, 4.4], court],
  me_shelter: ['Shelter', 'build', [4, 4, 2.2], shelter],
  me_stud: ['Stud farm', 'build', [8, 6, 3], stud],
  me_depot: ['Strong house', 'build', [5, 4, 3.4], depot],
});

// A ruler on the square: v 0 = a king in bronze, 1 = the king from here, in the stone of the land. Two and a half tiles high
put_in({
  me_statue: ['Statue', 'house', [1.4, 1.4, 2.7], (b, S, k) => {
    const m = k ? '#d9d2c0|4' : '#8a6a35|9',
      n = b.far ? 5 : 9;
    b.box(0, 0, 0, 1.3, 0.16, 1.3, S.stone);
    b.box(0, 0.16, 0, 0.95, 0.72, 0.95, S.ashlar, { in: 0.05 });
    b.box(0, 0.86, 0, 1.02, 0.1, 1.02, S.trim, { f: 'fblrtu' });
    b.at(0, 0, 0.47, 0, () => b.plate(0, 0.38, 0.42, 0.32, S.c1, 0.02));
    // cloak, chest, head, crown
    b.lathe(0, 0.96, 0, [[0.3, 0], [0.31, 0.08], [0.2, 0.6], [0.17, 0.82], [0.27, 1.12], [0.24, 1.24], [0.08, 1.33]], n, m, { flat: false });
    b.lathe(0, 2.27, 0, [[0.07, 0], [0.14, 0.08], [0.14, 0.2], [0, 0.29]], n, m, { flat: false });
    b.lathe(0, 2.48, 0, [[0.13, 0], [0.17, 0.12]], n, '#e0b040|9', { flat: true });
    if (b.far) return;
    for (const l of [[[0.25, 2.14, 0], [0.42, 1.8, 0.1], 0.13], [[0.42, 1.8, 0.1], [0.4, 2.02, 0.34], 0.11], [[-0.25, 2.14, 0], [-0.36, 1.78, 0.12], 0.13], [[-0.36, 1.78, 0.12], [-0.1, 1.68, 0.3], 0.11], [[0.4, 1.0, 0.36], [0.4, 2.62, 0.36], 0.05]]) b.bar(l[0], l[1], l[2], m);
    b.lathe(0.4, 2.6, 0.36, [[0, 0], [0.08, 0.08], [0, 0.22]], 6, '#e0b040|9');
  }], // prettier-ignore
});
