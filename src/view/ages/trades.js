// Work places of the gunpowder and industrial ages on the small grounds of the game (the kits are drawn for larger ones). Ids g_... and i_..., size = the ground in defs.js.
// Each one has one thing that tells it from the others from far above: the dome of the oven, the saw, the still, the three smoke vents.
import { H, PI, IRON, STEEL, DARK, BRASS, COAL, LAMP, GLASS, win, door, row, band, roof, parapet, top, chimney, gear, clock, barrel, crate, sack, heap, logs, wheel, lampPost, fence, awning, sign, banner, flag, cannon, block, arc } from '../kits/build_gunpowder.js'; // prettier-ignore
import { stack, saw, vault, mast } from '../kits/build_industrial.js';
import { put_in, hut, shed, OAK, PALE, HAY } from './works.js';
const RED = '#97392b|1',
  GREEN = '#2f5148|9',
  COPPER = '#b5683c|9',
  SLAG = '#6b6157|8',
  PAVE = '#8f8778|4',
  WHITE = '#e4dfd2|3',
  CREAM = '#dccfae|3';
const wall1 = (S) => ({ desert: S.plaster, mountain: S.stone, empire: S.ashlar, north: S.timber })[S.id] || S.brick,
  wall2 = (S) => ({ desert: S.plaster, mountain: S.stone, empire: S.ashlar })[S.id] || S.brick;
const floor = (b, w, d, m = PAVE, x = 0, z = 0) => b.box(x, 0, z, w, 0.04, d, m, { f: 'fblrt' });
const bars = (b, l) => l.forEach(([p, q, w, m]) => b.bar(p, q, w, m));
// a wide arched door for carts
const gate = (b, S, x, w, h, m, a = 1) => {
  b.poly(arc(x, 0, w + 0.18, h + 0.1, a).map((p) => [...p, 0.02]), S.trim); // prettier-ignore
  b.poly(arc(x, 0, w, h, a).map((p) => [...p, 0.035]), m); // prettier-ignore
};
// a brick shop floor of the industrial age: w x d, windows all round, roof: saw | vault | gable | flat, one stack
function works(b, S, x, z, w, d, h, o = {}) {
  const m = o.m || wall2(S);
  b.at(x, 0, z, o.ry || 0, () => {
    b.box(0, 0, 0, w, h, d, m, { f: 'fblr' });
    b.box(0, 0, 0, w + 0.08, 0.2, d + 0.08, S.stone);
    if (o.roof === 'vault') b.at(0, 0, 0, H, () => vault(b, d, w, h, o.rise || d * 0.36, '#8b979c|9|0.6', { rib: IRON, ribs: 3, end: m }));
    else if (o.roof === 'gable') top(b, S, w, d, h, m, { form: 'gable', pitch: 0.55, ov: 0.12, m: o.rm || S.roof });
    else if (o.roof === 'flat') parapet(b, S, w, d, h, m, { h: 0.3 });
    else saw(b, S, w, d, h, o.n || Math.max(2, Math.round(w / 1.3)), o.rise || 0.6, m, { roof: o.rm });
    for (const [q, D, W] of [[PI, d / 2, w], [H, w / 2, d], [-H, w / 2, d]]) // prettier-ignore
      b.at(0, 0, 0, q, () => b.at(0, 0, D, 0, () => row(b, S, W, Math.max(1, Math.round(W / 1.1)), h * 0.32, 0.5, h * 0.42, { a: 1, cols: 2 })));
    b.at(0, 0, d / 2, 0, () => {
      band(b, w, h - 0.12, S.trim, 0.1, 0.08);
      o.front?.(b);
    });
  });
}
const cart = (b, x, z, ry, m, load) =>
  b.at(x, 0, z, ry, () => {
    b.box(0, 0.3, 0, 0.62, 0.3, 1.0, m, { f: 'fblrtu' });
    if (load) b.box(0, 0.6, 0, 0.5, 0.14, 0.86, load, { in: 0.08 });
    for (const s of [-1, 1]) wheel(b, s * 0.36, 0.26, 0, 0.26, 0.06, OAK, { ry: H });
    if (!b.far) for (const s of [-0.2, 0.2]) b.bar([s, 0.36, 0.5], [s, 0.2, 1.05], 0.045, OAK);
  });
const planks = (b, x, z, n = 4, ry = 0) => b.at(x, 0, z, ry, () => { for (let i = 0; i < n; i++) b.box((i % 2) * 0.04, i * 0.13, 0, 0.62, 0.09, 1.5, i % 2 ? '#c49a62|1' : '#b2874f|1', { f: 'fblrt' }); }); // prettier-ignore
const ingots = (b, x, z) => { for (let i = 0; i < 3; i++) b.box(x + i * 0.17, 0, z, 0.13, 0.12, 0.5, STEEL); }; // prettier-ignore

put_in({
  // ================================================================ gunpowder
  g_quarry: ['Deep quarry', 'build', [5, 4, 3.4], (b, S, k) => {
    const c = S.stone, d = S.id === 'desert' ? '#c9a878|4' : c;
    for (const [x, z, w, D, h] of [[-0.3, -1.45, 4.2, 0.9, 1.5], [-1.7, -0.75, 1.4, 1.1, 1.0], [0.4, -0.85, 2.0, 0.7, 0.75], [-2.0, 0.35, 0.9, 1.3, 0.5]]) b.box(x, 0, z, w, h, D, x > 0 ? c : d, { in: 0.09 });
    b.box(1.75, 0, -1.4, 0.9, 1.1, 0.95, d, { in: 0.12 });
    // the great crane with its tread wheel
    bars(b, [[[0.9, 0, 0.9], [1.5, 2.9, 0.15], 0.13, OAK], [[2.1, 0, 0.9], [1.5, 2.9, 0.15], 0.13, OAK], [[1.5, 0, -0.55], [1.5, 2.9, 0.15], 0.13, OAK], [[1.5, 2.9, 0.15], [-0.15, 3.2, 0.5], 0.12, OAK], [[-0.1, 3.2, 0.5], [-0.1, 1.05, 0.5], 0.03, '#cbb98c|6']]);
    wheel(b, 1.5, 0.85, 0.35, 0.72, 0.34, PALE, { sp: 3, ry: H });
    b.box(-0.1, 0.6, 0.5, 0.62, 0.42, 0.5, '#ddd6c6|4');
    for (const [x, z, s] of [[-0.9, 1.2, 0.55], [-0.25, 1.45, 0.42], [-1.55, 1.5, 0.45], [2.0, 1.55, 0.4]]) b.box(x, 0, z, s, s * 0.7, s * 0.8, '#d8d0bf|4');
    if (!b.far) cart(b, 0.65, 1.45, 1.3, OAK, '#d8d0bf|4');
  }], // prettier-ignore
  g_saw: ['Sawyer', 'build', [4, 3, 2.9], (b, S) => {
    shed(b, S, -0.55, -0.35, 2.7, 2.0, 1.35, { wall: S.id === 'desert' ? S.plaster : OAK, pitch: 0.7 });
    logs(b, -0.55, -0.1, 1, 2.3);
    b.box(-0.55, 0.42, -0.1, 0.05, 1.1, 0.6, STEEL);
    bars(b, [[[-0.85, 0, -0.1], [-0.85, 0.5, -0.1], 0.1, OAK], [[-0.2, 0, -0.1], [-0.2, 0.5, -0.1], 0.1, OAK]]);
    logs(b, 1.45, -0.7, 4, 1.35, H);
    planks(b, 1.35, 0.8, 5);
    planks(b, 0.5, 1.05, 3, H);
    heap(b, -1.5, 1.05, 0.42, 0.34, '#d0a86a|2', 7);
  }], // prettier-ignore
  g_bake: ['Bakehouse', 'build', [4, 3, 3.6], (b, S, k) => {
    hut(b, S, -0.5, -0.1, 2.7, 2.5, { h: 1.15, up: 0.85, wall: wall1(S), jet: 0, rm: S.roof, front: (b, W) => {
      door(b, S, -0.75, 0.44, 0.82);
      b.plate(0.45, 0.42, 1.0, 0.5, '#3a2a1e|0', 0.03);
      if (!b.far) for (let i = 0; i < 4; i++) b.lathe(0.12 + i * 0.22, 0.42, 0.14, [[0.09, 0], [0.1, 0.05], [0, 0.11]], 6, '#c98f4a|0');
      b.box(0.45, 0.36, 0.14, 1.1, 0.06, 0.3, PALE, { f: 'fblrtu' });
      awning(b, S, 0.45, 1.2, 1.25, 0.55);
      for (const x of [-0.7, 0.1, 0.9]) win(b, S, x, 1.42, 0.32, 0.42, { a: 0, s: 1 });
    } });
    // the oven stands outside, a dome as large as a hut
    b.cyl(1.35, 0, -0.35, 0.72, 0.68, 0.55, 10, S.stone, { cap: 0 });
    b.lathe(1.35, 0.55, -0.35, [[0.7, 0], [0.62, 0.3], [0.4, 0.56], [0, 0.68]], 12, S.id === 'desert' ? S.plaster : '#a8623f|4|2.4', { flat: false });
    b.at(1.35, 0, 0.33, 0, () => (b.plate(0, 0.34, 0.4, 0.34, '#1c1310|0', 0.03), b.far || b.plate(0, 0.36, 0.26, 0.18, LAMP, 0.045)));
    b.light(1.35, 0.55, 0.6, 0.7);
    chimney(b, 1.35, 1.0, -0.75, 1.25, { w: 0.32, smoke: 0.9 });
    logs(b, 1.45, 1.05, 3, 0.7);
    if (!b.far) sack(b, -1.75, 0, 1.35, 0.17);
  }], // prettier-ignore
  g_smith: ['Gunsmith', 'build', [4, 3, 3.8], (b, S) => {
    hut(b, S, -0.75, -0.2, 2.2, 2.4, { h: 1.15, up: 0.8, wall: wall1(S), jet: 0, rm: S.roof, chim: 0 });
    shed(b, S, 1.05, -0.2, 1.6, 2.2, 1.3, { wall: wall1(S), rm: S.roof, pitch: 0.6 });
    // the fire
    b.box(1.35, 0, -0.75, 0.75, 0.55, 0.7, S.brick);
    b.box(1.35, 0.55, -0.75, 0.5, 0.05, 0.45, '#ff9a3c|11');
    b.light(1.35, 0.8, -0.5, 1.3);
    b.box(1.35, 0.95, -1.0, 0.6, 1.5, 0.5, S.brick, { in: 0.08 });
    chimney(b, 1.35, 2.3, -1.0, 1.0, { w: 0.36, smoke: 1.1 });
    b.cyl(0.75, 0, 0.45, 0.17, 0.15, 0.32, 7, OAK);
    b.box(0.75, 0.32, 0.45, 0.42, 0.14, 0.16, IRON);
    cannon(b, 0.95, 0, 1.35, H + 0.25, 0.75);
    if (!b.far) for (let i = 0; i < 5; i++) b.lathe(-1.7 + (i % 3) * 0.2, i > 2 ? 0.15 : 0, 1.3 + (i > 2 ? 0.05 : 0), [[0.05, 0], [0.1, 0.09], [0, 0.19]], 6, IRON, { flat: false });
    sign(b, S, -0.2, 1.7, IRON);
  }], // prettier-ignore
  g_stable: ['Stable', 'build', [6, 4, 3.2], (b, S) => {
    const m = wall1(S);
    floor(b, 5.8, 3.8, '#8b7452|8');
    b.at(-1.55, 0, -0.75, 0, () => (b.box(0, 0, 0, 2.7, 1.35, 2.1, m, { f: 'fblr' }), top(b, S, 2.7, 2.1, 1.35, m, {})));
    b.at(1.55, 0, -0.75, 0, () => (b.box(0, 0, 0, 2.7, 1.35, 2.1, m, { f: 'fblr' }), top(b, S, 2.7, 2.1, 1.35, m, {})));
    b.box(0, 0, -0.65, 1.1, 2.0, 2.2, m, { f: 'fblr' });
    b.at(0, 0, -0.65, 0, () => top(b, S, 1.1, 2.2, 2.0, m, { form: S.form === 'flat' ? 'flat' : 'gable' }));
    b.at(0, 0, 0.45, 0, () => (gate(b, S, 0, 0.8, 1.3, DARK), b.lathe(0, 1.62, 0.02, [[0.0, 0], [0.16, 0.16], [0, 0.32]], 4, S.c2)));
    for (const s of [-1, 1]) b.at(s * 1.65, 0, 0.3, 0, () => { for (const x of [-0.65, 0.35]) (b.plate(x, 0.02, 0.55, 0.95, OAK, 0.03), b.plate(x, 0.5, 0.55, 0.42, DARK, 0.04)); }); // half doors
    heap(b, -2.4, 1.1, 0.5, 0.7, HAY, 9);
    cart(b, 1.6, 1.25, 1.1, OAK, HAY);
    b.box(-0.8, 0, 1.45, 1.0, 0.3, 0.4, S.stone);
    b.box(-0.8, 0.27, 1.45, 0.8, 0.04, 0.26, '#3f6474|9', { f: 't' });
  }], // prettier-ignore
  g_barracks: ['Barracks', 'build', [5, 3, 3.8], (b, S) => {
    const m = wall1(S);
    b.at(0, 0, -0.25, 0, () => {
      block(b, S, 0, 0, 4.8, 2.1, 2, 1.0, m, { nf: 6, nb: 5, ns: 2, quoin: 1, win: { s: 0 }, skip: (i) => i === 2 || i === 3, top: S.form === 'flat' ? { crenel: 1 } : { form: 'hip', pitch: 0.62 } });
      b.box(0, 0, 0.2, 1.15, 2.35, 2.1, m, { f: 'fblr' });
      b.at(0, 0, 0.2, 0, () => top(b, S, 1.15, 2.1, 2.35, m, { form: S.form === 'flat' ? 'flat' : 'gable', pitch: 0.7 }));
      b.at(0, 0, 1.25, 0, () => (gate(b, S, 0, 0.7, 1.1, S.door), banner(b, S, 0, 2.25, 0.42, 0.8)));
    });
    for (const x of [-1.9, 1.9]) cannon(b, x, 0, 1.2, 0, 0.6);
    flag(b, S, 1.15, 0, 1.2, 2.9, 0.75);
  }], // prettier-ignore
  g_market: ['Exchange', 'build', [5, 4, 4.4], (b, S) => {
    // an open hall on arches below, the room of the merchants above, a small clock tower
    const m = wall1(S), n = b.far ? 3 : 4;
    floor(b, 4.8, 3.8);
    b.box(0, 0, -0.2, 3.9, 1.2, 2.3, '#4a3a2c|0', { f: 'fblr' });
    b.box(0, 1.2, -0.2, 4.3, 1.05, 2.75, m, { f: 'fblru' });
    for (const [W, D, q] of [[4.3, 1.375, 0], [4.3, 1.375, PI], [2.75, 2.15, H], [2.75, 2.15, -H]]) b.at(0, 0, -0.2, q, () => b.at(0, 0, D, 0, () => {
      const N = W > 3 ? n : 3;
      for (let i = 0; i <= N; i++) b.box((i / N - 0.5) * (W - 0.22), 0, -0.1, 0.2, 1.22, 0.2, S.trim, { f: 'fblr' });
      band(b, W, 1.16, S.trim, 0.1, 0.1);
      row(b, S, W, N, 1.5, 0.4, 0.55, { a: 1 });
    }));
    b.at(0, 0, -0.2, 0, () => top(b, S, 4.3, 2.75, 2.25, m, { form: S.form === 'flat' ? 'flat' : 'hip', pitch: 0.6 }));
    b.box(0, 2.6, -0.2, 0.62, 1.05, 0.62, m, { f: 'fblr' });
    if (!b.far) b.at(0, 0, 0.12, 0, () => clock(b, 3.3, 0.2));
    b.lathe(0, 3.65, -0.2, [[0.5, 0], [0.42, 0.2], [0, 0.75]], 8, S.dome, { soft: 1 });
    for (const [x, m] of [[-1.6, S.c1], [1.5, S.c2]]) b.at(x, 0, 1.25, 0, () => { awning(b, S, 0, 1.0, 1.1, 0.55, { m }); b.box(0, 0.3, 0.3, 1.0, 0.1, 0.4, PALE, { f: 'fblrtu' }); });
    barrel(b, 0, 0, 1.6); crate(b, 0.4, 0, 1.62, 0.32, 0.3);
  }], // prettier-ignore
  g_pump: ['Pump', 'build', [2, 2, 2.4], (b, S) => {
    b.cyl(0, 0, 0, 0.95, 0.92, 0.12, 8, S.stone);
    b.box(0, 0.1, 0.32, 1.1, 0.42, 0.6, S.ashlar);
    b.box(0, 0.44, 0.34, 0.88, 0.03, 0.4, '#3f6f80|9', { f: 't' });
    b.box(0, 0.1, -0.2, 0.42, 1.35, 0.42, S.ashlar, { in: 0.05 });
    b.lathe(0, 1.45, -0.2, [[0.32, 0], [0.26, 0.12], [0, 0.5]], 4, S.dome, { flat: true });
    b.bar([0, 0.95, 0.0], [0, 0.85, 0.3], 0.07, BRASS);
    b.bar([0.2, 1.2, -0.2], [0.72, 0.8, -0.2], 0.05, IRON);
    if (!b.far) b.cyl(0.62, 0.1, 0.5, 0.1, 0.13, 0.24, 7, OAK);
  }], // prettier-ignore
  g_signal: ['Signal tower', 'build', [2, 2, 8.2], (b, S) => {
    const m = wall1(S);
    b.lathe(0, 0, 0, [[0.98, 0], [0.84, 0.5], [0.68, 5.2]], b.far ? 8 : 12, m, { flat: b.far });
    b.lathe(0, 0, 0, [[1.0, 0], [0.92, 0.35]], 12, S.stone, { flat: false });
    for (const y of [1.8, 3.5]) b.lathe(0, y, 0, [[0.84 - y * 0.03, 0], [0.84 - y * 0.03, 0.12]], 12, S.trim, { flat: false });
    b.lathe(0, 5.1, 0, [[0.7, 0], [1.0, 0.25], [1.0, 0.36], [0, 0.36]], 12, S.trim, { flat: false });
    b.at(0, 5.45, 0, 0, () => fence(b, Array.from({ length: 9 }, (_, i) => [Math.cos((i / 8) * 2 * PI) * 0.92, Math.sin((i / 8) * 2 * PI) * 0.92]), 0.36, IRON, 0.6, { p: 0.04, w: 0.03 }));
    b.lathe(0, 5.45, 0, [[0.5, 0], [0.5, 0.85]], 8, GLASS, { flat: true });
    b.lathe(0, 6.3, 0, [[0.66, 0], [0.5, 0.25], [0, 0.7]], 8, S.dome, { soft: 1 });
    b.light(0, 5.9, 0, 1.6);
    b.at(0, 0, 0.84, 0, () => door(b, S, 0, 0.44, 0.8, {}));
    for (const y of [2.3, 3.9]) for (const q of [0, 2.1, -2.1]) b.at(0, 0, 0, q, () => b.plate(0, y, 0.2, 0.42, DARK, 0.86 - y * 0.032));
    flag(b, S, 0, 6.9, 0, 1.2, 0.8);
  }], // prettier-ignore
  g_powder: ['Powder mill', 'build', [5, 5, 3.4], (b, S) => {
    floor(b, 4.8, 4.8, '#7d7a58|8');
    // thick walls on three sides, a light roof: when it blows up, it goes upwards
    for (const [x, z, w, d] of [[0, -1.9, 4.4, 0.6], [-1.95, -0.5, 0.6, 2.6], [1.95, -0.5, 0.6, 2.6]]) b.box(x, 0, z, w, 1.5, d, S.stone, { in: 0.1 });
    b.box(0, 0, -0.55, 2.7, 1.15, 1.9, wall1(S), { f: 'fblr' });
    b.at(0, 0, -0.55, 0, () => roof(b, '#9a7850|1', { w: 2.7, d: 1.9, y: 1.15, prof: [[0, 0], [0.95, 0.75]], open: 'lr', ov: 0.3, wall: '#9a7850|1', barge: OAK }));
    b.at(0, 0, 0.4, 0, () => (door(b, S, -0.6, 0.5, 0.85, { m: '#a8432c|1' }), b.poly([[0.35, 0.45, 0.03], [1.0, 0.45, 0.03], [0.675, 1.0, 0.03]], '#d9a13a|0')));
    for (let i = 0; i < 6; i++) barrel(b, -1.2 + (i % 3) * 0.36, i > 2 ? 0.4 : 0, 1.45, 0.17, 0.4);
    // the wheel in its brook
    b.box(1.35, 0.01, 1.4, 1.5, 0.04, 1.8, '#44707f|9', { f: 't' });
    b.part('wheel', 'wheel', [1.35, 0.75, 1.0], 'x', (p) => p.at(0, 0, 0, H, () => { wheel(p, 0, 0, 0, 0.85, 0.42, OAK, { sp: 4 }); }));
    b.box(1.85, 0, 1.0, 0.16, 0.85, 0.3, S.stone);
  }], // prettier-ignore
  g_nitre: ['Niter beds', 'build', [6, 5, 2.4], (b, S) => {
    floor(b, 5.8, 4.8, '#7a6748|8');
    for (const z of [-1.45, 0.25]) {
      shed(b, S, -0.75, z, 4.0, 1.35, 0.85, { pitch: 0.55, rm: S.id === 'desert' ? '#b0905c|2' : '#8f7b56|2' });
      b.box(-0.75, 0, z, 3.6, 0.5, 0.95, '#57452f|8', { in: 0.22 });
      b.box(-0.75, 0.47, z, 3.0, 0.05, 0.45, '#dcd8c8|3', { f: 'fblrt', in: 0.04 });
    }
    hut(b, S, 2.05, -1.2, 1.5, 1.9, { h: 1.05, wall: wall1(S), smoke: 0.9 });
    // the kettle over the fire
    b.cyl(2.05, 0, 0.75, 0.5, 0.5, 0.35, 8, S.stone);
    b.lathe(2.05, 0.35, 0.75, [[0.3, 0], [0.5, 0.22], [0.46, 0.42], [0, 0.4]], 10, COPPER, { flat: false });
    b.puff(2.05, 0.9, 0.75, 0.7);
    for (const [x, z] of [[-2.2, 1.75], [-1.75, 1.8], [-1.95, 1.4], [1.1, 1.8]]) barrel(b, x, 0, z, 0.18, 0.42);
    heap(b, 0, 1.75, 0.6, 0.42, '#e2ded0|3', 9);
  }], // prettier-ignore
  g_scrap: ['Scrap yard', 'build', [6, 5, 3.2], (b, S) => {
    floor(b, 5.8, 4.8, '#6f6350|8');
    fence(b, [[-2.8, 2.3], [-2.8, -2.3], [2.8, -2.3], [2.8, 2.3]], 0.8, OAK, 0.4, { p: 0.1 });
    fence(b, [[-2.8, 2.3], [-0.6, 2.3]], 0.8, OAK, 0.4, { p: 0.1 });
    hut(b, S, -1.75, -1.35, 1.8, 1.6, { h: 1.05, wall: OAK });
    for (const [x, z, r, h, m] of [[0.6, -1.3, 0.95, 0.8, '#6a4a38|9'], [1.95, -1.15, 0.7, 0.6, '#4c5054|9'], [1.7, 0.6, 0.75, 0.55, '#7a5a40|9']]) heap(b, x, z, r, h, m, 8);
    cannon(b, -1.5, 0.05, 0.75, 0.7, 0.7, {});
    if (!b.far) { wheel(b, 0.5, 0.75, -0.75, 0.42, 0.08, IRON); wheel(b, 2.35, 0.4, 0.1, 0.38, 0.08, OAK, { ry: 0.6 }); gear(b, 0.34, 0.1, 9, STEEL); bars(b, [[[1.0, 0.4, -1.5], [1.7, 1.2, -1.7], 0.07, STEEL], [[2.0, 0.3, -1.0], [2.5, 1.0, -0.8], 0.06, IRON], [[1.4, 0.2, 0.6], [1.0, 0.9, 1.1], 0.06, STEEL]]); }
    bars(b, [[[-0.1, 0, 0.9], [-0.1, 2.6, 0.9], 0.13, OAK], [[-0.1, 2.5, 0.9], [1.35, 2.9, 0.75], 0.1, OAK], [[-0.1, 1.6, 0.9], [0.8, 2.72, 0.8], 0.07, OAK], [[1.3, 2.88, 0.75], [1.3, 1.2, 0.75], 0.03, IRON]]);
    b.box(1.3, 0.95, 0.75, 0.4, 0.28, 0.3, IRON);
  }], // prettier-ignore
  g_play: ['Playhouse', 'build', [6, 6, 4.8], (b, S) => {
    // the round house of wood with its open court, a flag up when they play
    const n = b.far ? 8 : 12, m = S.id === 'desert' ? S.plaster : S.id === 'north' ? S.timber : S.plaster;
    b.lathe(0, 0, 0, [[2.75, 0], [2.7, 0.35]], n, S.stone, { flat: true });
    b.lathe(0, 0.35, 0, [[2.62, 0], [2.62, 2.75]], n, m, { flat: true });
    b.lathe(0, 0.1, 0, [[1.5, 3.0], [1.5, 0]], n, '#7a5a3c|1', { flat: true });
    b.lathe(0, 0, 0, [[1.55, 0.06], [0, 0.07]], n, '#a08a62|8', { flat: true });
    b.lathe(0, 3.05, 0, [[2.92, -0.05], [2.05, 0.85], [1.35, 0.15]], n, S.id === 'desert' ? S.roof : '#8f7b56|2', { flat: true });
    if (!b.far) for (let i = 0; i < n; i++) { const q = ((i + 0.5) / n) * 2 * PI, r = 2.62 * Math.cos(PI / n); b.at(0, 0, 0, q, () => { if (i) (win(b, S, 0, 2.05, 0.34, 0.5, { a: 0, e: r + 0.02 }), b.at(0, 0, r, 0, () => { win(b, S, 0, 2.05, 0.34, 0.5, { a: 0 }); win(b, S, 0, 0.95, 0.34, 0.5, { a: 0 }); })); }); const c = ((i) / n) * 2 * PI; b.box(Math.sin(c) * 2.6, 0.3, Math.cos(c) * 2.6, 0.13, 2.8, 0.13, OAK, { f: 'fblr' }); }
    b.at(0, 0, 2.55, 0, () => { b.box(0, 0, 0.1, 1.5, 1.7, 0.5, m, { f: 'flr' }); b.at(0, 1.7, 0.1, H, () => roof(b, S.roof, { w: 0.6, d: 1.5, y: 0, prof: [[0, 0], [0.75, 0.6]], open: 'r', ov: 0.15, wall: m })); b.at(0, 0, 0.35, 0, () => { gate(b, S, 0, 0.8, 1.2, '#6b2a24|1'); banner(b, S, -0.6, 1.6, 0.26, 0.7); banner(b, S, 0.6, 1.6, 0.26, 0.7, { m: S.c2 }); }); });
    // the tiring house looks over the ring
    b.box(0, 2.9, -1.75, 1.5, 1.1, 1.1, m, { f: 'fblr' });
    b.at(0, 0, -1.75, 0, () => roof(b, S.roof, { w: 1.5, d: 1.1, y: 4.0, prof: [[0, 0], [0.55, 0.5]], open: 'lr', ov: 0.16, wall: m }));
    flag(b, S, 0, 4.4, -1.75, 1.3, 0.85);
  }], // prettier-ignore
  g_company: ['Trading company', 'build', [7, 5, 5.6], (b, S) => {
    const m = wall1(S);
    floor(b, 6.8, 4.8);
    block(b, S, 0, -0.7, 5.4, 2.6, 3, 1.0, m, { nf: 7, nb: 6, ns: 3, quoin: 1, win: { s: 1 }, skip: (i) => i === 3, top: S.form === 'flat' ? {} : { form: 'hip', pitch: 0.7 } });
    b.at(0, 0, 0.6, 0, () => { b.box(0, 0, 0.12, 1.6, 3.35, 0.3, S.ashlar, { f: 'flrt' }); b.poly([[-0.95, 3.3, 0.3], [0.95, 3.3, 0.3], [0, 3.95, 0.3]], S.ashlar); b.at(0, 0, 0.28, 0, () => { door(b, S, 0, 0.62, 1.0, { a: 1, lamp: 1, steps: 3 }); for (const y of [1.35, 2.35]) win(b, S, 0, y, 0.55, 0.65, { a: 1 }); }); });
    // the globe on the roof: they trade with all of it
    b.cyl(0, 4.0, -0.7, 0.3, 0.2, 0.55, 8, S.trim);
    b.lathe(0, 4.5, -0.7, [[0.05, 0], [0.42, 0.2], [0.52, 0.5], [0.42, 0.8], [0, 1.0]], 12, '#3f7a8a|9', { flat: false });
    b.lathe(0, 4.95, -0.7, [[0.55, 0], [0.55, 0.07]], 12, BRASS, { flat: false });
    for (const s of [-1, 1]) { b.box(s * 3.0, 0, -0.9, 0.75, 1.7, 1.9, m, { f: 'fblr' }); b.at(s * 3.0, 0, -0.9, 0, () => top(b, S, 0.75, 1.9, 1.7, m, {})); }
    for (const [x, z] of [[-2.4, 1.3], [-2.0, 1.55], [-2.55, 1.8], [2.2, 1.4]]) crate(b, x, 0, z, 0.42, x + z);
    for (const [x, z] of [[1.6, 1.7], [1.95, 1.85], [2.65, 1.7]]) barrel(b, x, 0, z, 0.18, 0.42);
    flag(b, S, -1.3, 3.6, -0.7, 1.9, 0.9); flag(b, S, 1.3, 3.6, -0.7, 1.9, 0.9);
  }], // prettier-ignore
  // small barns for the corner of a field
  g_barn: ['Barn', 'build', [1.7, 1.7, 2], (b, S) => {
    hut(b, S, 0, 0, 1.65, 1.5, { h: 0.9, wall: wall1(S), chim: 0, pitch: 0.85, rm: S.id === 'desert' ? undefined : S.roof, front: (b) => gate(b, S, 0, 0.75, 0.72, OAK, 0) });
  }], // prettier-ignore
  // water of the later ages: a white globe on a stem; a bowl that takes it out of the air
  m_water: ['Water tower', 'build', [2, 2, 5], (b, S) => {
    b.cyl(0, 0, 0, 0.8, 0.8, 0.1, 10, '#a9a7a0|4');
    b.lathe(0, 0.1, 0, [[0.42, 0], [0.24, 0.5], [0.2, 2.6], [0.45, 3.0]], b.far ? 6 : 12, '#d2d4d0|9', { flat: false });
    b.lathe(0, 3.0, 0, [[0.45, 0], [0.86, 0.4], [0.95, 0.85], [0.75, 1.35], [0.3, 1.65], [0, 1.7]], b.far ? 7 : 14, '#d2d4d0|9', { flat: false });
    b.lathe(0, 3.72, 0, [[0.955, 0], [0.955, 0.24]], b.far ? 7 : 14, S.c1, { flat: false });
    b.at(0, 0, 0.42, 0, () => b.plate(0, 0.1, 0.3, 0.6, DARK, 0.0));
  }], // prettier-ignore
  f_water: ['Dew tower', 'build', [2, 2, 5], (b, S) => {
    b.cyl(0, 0, 0, 0.9, 0.9, 0.12, b.far ? 6 : 12, '#8f999e|9');
    b.cyl(0, 0.12, 0, 0.72, 0.72, 0.03, b.far ? 6 : 12, '#4fa3b8|9');
    for (let i = 0; i < 3; i++) { const a = (i / 3) * 2 * PI; b.bar([Math.sin(a) * 0.75, 0.1, Math.cos(a) * 0.75], [Math.sin(a) * 0.4, 3.4, Math.cos(a) * 0.4], 0.09, '#8f999e|9'); }
    b.lathe(0, 3.2, 0, [[0.1, 0], [0.6, 0.2], [0.95, 0.75]], b.far ? 7 : 14, '#b4babc|9', { flat: false });
    b.lathe(0, 3.9, 0, [[0.95, 0.05], [0.2, -0.35], [0, -0.4]], b.far ? 7 : 14, '#4fa3b8|9', { flat: false });
    b.cyl(0, 0.15, 0, 0.05, 0.05, 3.1, 5, '#58d8e8|21');
  }], // prettier-ignore
  // later: a steel barn with its silo, a glass one that grows by itself
  m_barn: ['Steel barn', 'build', [1.9, 1.7, 2.6], (b, S) => {
    b.at(-0.25, 0, 0, 0, () => { b.box(0, 0, 0, 1.25, 0.85, 1.4, S.id === 'north' ? '#8c3f34|9' : '#b9beb9|9', { f: 'fblr' }); b.at(0, 0, 0, 0, () => vault(b, 1.35, 1.5, 0.85, 0.42, '#8b979c|9|0.6', { end: '#b9beb9|9' })); b.at(0, 0, 0.7, 0, () => b.plate(0, 0, 0.8, 0.72, '#4d565c|9', 0.02)); });
    b.lathe(0.68, 0, -0.35, [[0.26, 0], [0.26, 1.7], [0.14, 1.95], [0, 2.0]], b.far ? 6 : 10, '#c9cdcb|9', { flat: false });
  }], // prettier-ignore
  f_barn: ['Growing house', 'build', [1.9, 1.7, 3], (b, S) => {
    b.lathe(-0.1, 0, 0, [[0.75, 0], [0.75, 0.3]], b.far ? 6 : 12, '#59636a|9');
    for (const [y, r] of [[0.3, 0.66], [1.05, 0.56], [1.75, 0.44]]) { b.lathe(-0.1, y, 0, [[r, 0], [r, 0.55]], b.far ? 6 : 12, '#8fc8cc|9'); b.lathe(-0.1, y + 0.55, 0, [[r + 0.08, 0], [r + 0.08, 0.12], [0, 0.16]], b.far ? 6 : 12, '#7ea64a|7'); }
    b.lathe(-0.1, 2.45, 0, [[0.2, 0], [0, 0.4]], 6, S.c1);
  }], // prettier-ignore
  // ================================================================ industrial
  i_quarry: ['Cement works', 'build', [5, 4, 5], (b, S) => {
    floor(b, 4.8, 3.8, '#a29d92|8');
    works(b, S, -1.1, -0.9, 2.3, 1.7, 1.35, { n: 2, front: (b) => gate(b, S, 0, 0.8, 0.95, GREEN) });
    // two bottle kilns, white with dust
    for (const [x, z, h] of [[0.95, -0.85, 3.4], [1.95, 0.25, 2.9]]) { b.lathe(x, 0, z, [[0.72, 0], [0.74, h * 0.28], [0.5, h * 0.6], [0.27, h * 0.95], [0.3, h]], b.far ? 7 : 11, '#cfc6b4|4|2', { flat: false }); b.lathe(x, h * 0.3, z, [[0.75, 0], [0.74, 0.1]], 11, IRON, { flat: false }); b.at(x, 0, z + 0.72, 0, () => b.plate(0, 0, 0.45, 0.5, '#2a211b|0', 0.03)); b.puff(x, h + 0.1, z, 1.1); }
    bars(b, [[[-0.2, 1.3, -0.4], [0.8, 2.5, -0.7], 0.16, IRON]]);
    for (const [x, z, r] of [[-1.7, 0.95, 0.62], [-0.65, 1.3, 0.5], [0.35, 1.25, 0.4]]) heap(b, x, z, r, r * 0.75, '#c9c2b4|3', 8);
    if (!b.far) (sack(b, 1.2, 0, 1.5, 0.17), sack(b, 1.5, 0, 1.55, 0.17), sack(b, 1.35, 0.2, 1.52, 0.16));
  }], // prettier-ignore
  i_saw: ['Sawmill', 'build', [4, 3, 4.2], (b, S) => {
    floor(b, 3.8, 2.8, '#9a7f58|8');
    works(b, S, -0.75, -0.45, 2.3, 1.8, 1.3, { roof: 'gable', rm: '#8b979c|9|0.6', front: (b) => gate(b, S, 0.2, 1.3, 1.02, '#2a211b|0') });
    stack(b, -1.65, -1.15, 0.24, 3.9, S.brick, { foot: 0 });
    // the round blade
    b.at(-0.55, 0.5, 0.95, 0, () => gear(b, 0.42, 0.04, 14, STEEL));
    b.box(-0.55, 0, 0.95, 1.7, 0.46, 0.36, OAK);
    logs(b, 1.3, -0.75, 4, 1.3, H);
    planks(b, 1.4, 0.75, 6);
    planks(b, 0.65, 0.95, 3);
    heap(b, -1.55, 1.05, 0.34, 0.36, '#d6b071|2', 7);
  }], // prettier-ignore
  i_bake: ['Bread factory', 'build', [4, 3, 4.4], (b, S) => {
    works(b, S, -0.35, -0.3, 3.1, 2.1, 1.95, { n: 3, front: (b) => { gate(b, S, -0.95, 0.75, 1.0, GREEN); for (const x of [0.1, 1.0]) win(b, S, x, 0.35, 0.6, 0.72, { a: 1, cols: 2 }); b.box(0.15, 1.32, 0.06, 2.3, 0.36, 0.06, CREAM); if (!b.far) for (let i = 0; i < 6; i++) b.plate(-0.75 + i * 0.36, 1.41, 0.2, 0.18, '#7a3a26|0', 0.1); } });
    stack(b, 1.5, -0.95, 0.27, 4.2, S.brick, { foot: 0 }); stack(b, 1.55, -0.25, 0.22, 3.5, S.brick, { foot: 0, smoke: 0.9 });
    b.at(1.0, 0, 1.1, -H + 0.2, () => { b.box(0, 0.28, 0, 0.58, 0.7, 1.0, S.c1.split('|')[0] + '|1'); b.box(0, 0.98, 0, 0.66, 0.06, 1.1, CREAM); for (const s of [-1, 1]) for (const z of [-0.3, 0.3]) wheel(b, s * 0.33, 0.22, z, 0.22, 0.05, IRON, { ry: H }); });
    if (!b.far) for (let i = 0; i < 3; i++) sack(b, -1.75 + i * 0.28, 0, 1.15, 0.16);
  }], // prettier-ignore
  i_smith: ['Machine shop', 'build', [4, 3, 4], (b, S) => {
    works(b, S, -0.3, -0.35, 3.2, 2.0, 1.45, { n: 3, front: (b) => { gate(b, S, -0.9, 0.95, 1.12, '#241a14|0'); b.plate(-0.9, 0.05, 0.5, 0.35, '#ff9a3c|11', 0.05); for (const x of [0.25, 1.1]) win(b, S, x, 0.42, 0.6, 0.7, { a: 1, cols: 2 }); b.at(0.65, 1.62, 0.1, 0, () => gear(b, 0.34, 0.1, 10, BRASS, { hub: IRON })); } });
    b.light(-1.2, 0.6, 0.9, 1.1);
    stack(b, 1.5, -0.95, 0.26, 3.9, S.brick, { foot: 0 });
    b.part('flywheel', 'wheel', [1.62, 0.6, 0.35], 'x', (p) => p.at(0, 0, 0, H, () => wheel(p, 0, 0, 0, 0.52, 0.1, '#8c2f26|9', { n: 12, sp: 3 })));
    ingots(b, -1.7, 1.15); cannon(b, 0.6, 0, 1.2, H, 0.6);
    crate(b, 1.45, 0, 1.2, 0.36, 0.2);
  }], // prettier-ignore
  i_mill: ['Steam mill', 'build', [3, 3, 5.2], (b, S) => {
    const m = wall2(S);
    block(b, S, -0.25, -0.2, 2.1, 2.2, 3, 0.95, m, { nf: 3, nb: 2, ns: 2, win: { a: 1 }, skip: (i) => i === 1, top: { form: S.form === 'flat' ? 'flat' : 'gable', pitch: 0.75 } });
    b.at(-0.25, 0, 0.9, 0, () => { door(b, S, 0, 0.6, 0.9, { a: 1 }); b.box(0, 2.95, 0.3, 0.5, 0.45, 0.7, OAK, { f: 'fblrtu' }); b.bar([0, 2.95, 0.5], [0, 1.2, 0.5], 0.03, '#cbb98c|6'); sack(b, 0, 1.0, 0.5, 0.16); });
    stack(b, 1.15, -0.85, 0.25, 5.1, S.brick, { foot: 1 });
    b.box(1.15, 0, 0.2, 0.55, 0.8, 1.1, IRON, { in: 0.05 });
    for (const [x, z] of [[-1.05, 1.2], [-0.75, 1.3], [0.75, 1.25]]) sack(b, x, 0, z, 0.17);
  }], // prettier-ignore
  i_butcher: ['Butcher', 'build', [4, 3, 3.6], (b, S) => {
    works(b, S, -0.3, -0.25, 3.0, 2.1, 1.75, { roof: 'gable', front: (b) => { b.box(-0.35, 0.32, 0.03, 1.7, 0.8, 0.05, WHITE, { f: 'f' }); b.plate(-0.35, 0.42, 1.5, 0.6, DARK, 0.07); if (!b.far) for (let i = 0; i < 4; i++) b.lathe(-0.95 + i * 0.4, 0.52, 0.16, [[0.03, 0], [0.11, 0.12], [0.04, 0.36]], 6, i % 2 ? '#a8432f|0' : '#c98a72|0', { flat: false }); awning(b, S, -0.35, 1.35, 1.9, 0.6, { m: '#a8322a|6' }); door(b, S, 1.05, 0.46, 0.88, {}); } });
    chimney(b, 0.8, 2.0, -0.9, 1.3, { smoke: 0.7 });
    b.box(1.6, 0, -0.35, 0.62, 1.1, 1.5, WHITE); b.box(1.6, 1.1, -0.35, 0.72, 0.08, 1.6, STEEL);
    cart(b, 0.75, 1.12, H, RED, null); barrel(b, -1.7, 0, 1.2);
  }], // prettier-ignore
  i_smoke: ['Smokehouse', 'build', [4, 3, 3.8], (b, S) => {
    works(b, S, 0, -0.3, 3.2, 1.9, 1.25, { roof: 'gable', rm: '#5a5650|9|0.6', front: (b) => { for (const x of [-1.05, 0, 1.05]) gate(b, S, x, 0.6, 0.9, '#3a2c22|1'); } });
    // three vents in a row
    for (const x of [-1.05, 0, 1.05]) { b.box(x, 1.6, -0.3, 0.5, 1.15, 0.5, S.brick, { f: 'fblr', in: 0.03 }); b.box(x, 2.75, -0.3, 0.42, 0.18, 0.42, DARK, { f: 'fblr' }); b.lathe(x, 2.93, -0.3, [[0.42, 0], [0, 0.34]], 4, IRON, { flat: true }); b.puff(x, 3.1, -0.3, 0.8); }
    logs(b, 1.5, 1.05, 4, 0.8); barrel(b, -1.55, 0, 1.1); barrel(b, -1.2, 0, 1.2);
  }], // prettier-ignore
  i_dairy: ['Dairy', 'build', [4, 3, 3.4], (b, S) => {
    works(b, S, -0.4, -0.3, 2.9, 2.0, 1.45, { m: S.id === 'desert' ? S.plaster : WHITE, roof: 'gable', front: (b) => { gate(b, S, -0.8, 0.7, 0.95, '#3f6f8a|1'); for (const x of [0.1, 0.9]) win(b, S, x, 0.42, 0.5, 0.62, { a: 1 }); } });
    b.lathe(1.45, 0, -0.6, [[0.42, 0], [0.42, 1.7], [0.3, 1.95], [0, 2.05]], 10, STEEL, { flat: false });
    chimney(b, 0.5, 1.9, -0.8, 1.0, { smoke: 0.6 });
    for (let i = 0; i < (b.far ? 2 : 6); i++) b.lathe(0.75 + (i % 3) * 0.3, 0, 0.95 + (i > 2 ? 0.32 : 0), [[0.11, 0], [0.12, 0.24], [0.06, 0.32], [0.08, 0.4], [0, 0.4]], 7, '#b8c0c2|9', { flat: false });
    cart(b, -1.3, 1.15, H, '#3f6f8a|1', '#b8c0c2|9');
  }], // prettier-ignore
  i_brew: ['Brewery', 'build', [4, 3, 4.6], (b, S) => {
    works(b, S, -0.75, -0.3, 2.2, 2.1, 2.2, { roof: 'gable', front: (b) => { gate(b, S, -0.4, 0.8, 1.05, GREEN); win(b, S, 0.55, 0.42, 0.45, 0.6, { a: 1 }); for (const x of [-0.6, 0, 0.6]) win(b, S, x, 1.35, 0.4, 0.55, { a: 1 }); } });
    // copper kettles behind a lower wall
    b.box(1.1, 0, -0.3, 1.5, 0.95, 1.9, wall2(S), { f: 'fblrt' });
    for (const [x, z] of [[0.85, 0.1], [1.4, -0.65]]) { b.lathe(x, 0.95, z, [[0.44, 0], [0.46, 0.25], [0.3, 0.55], [0.09, 0.7], [0.08, 1.15], [0, 1.15]], 11, COPPER, { flat: false }); b.puff(x, 2.2, z, 0.5); }
    stack(b, -1.7, -1.1, 0.24, 4.5, S.brick, { foot: 0 });
    for (const [x, y, z] of [[0.6, 0, 1.1], [0.98, 0, 1.12], [1.36, 0, 1.08], [0.79, 0.36, 1.1], [1.17, 0.36, 1.1]]) barrel(b, x, y, z, 0.19, 0.38);
  }], // prettier-ignore
  i_hunter: ["Hunter's lodge", 'build', [4, 3, 3.4], (b, S) => {
    hut(b, S, -0.35, -0.2, 2.9, 2.2, { h: 1.15, up: 0.75, wall: wall2(S), wall2: S.timber, jet: 0, rm: S.roof, front: (b, W) => { door(b, S, 0, 0.5, 0.86, { hood: 1, lamp: 1 }); for (const x of [-0.95, 0.95]) (win(b, S, x, 0.42, 0.4, 0.5, { s: 1 }), win(b, S, x, 1.35, 0.36, 0.42, {})); bars(b, [[[0, 1.3, 0.08], [-0.34, 1.75, 0.12], 0.05, '#d8cba8|0'], [[0, 1.3, 0.08], [0.34, 1.75, 0.12], 0.05, '#d8cba8|0'], [[-0.2, 1.55, 0.1], [-0.42, 1.52, 0.12], 0.04, '#d8cba8|0'], [[0.2, 1.55, 0.1], [0.42, 1.52, 0.12], 0.04, '#d8cba8|0']]); } });
    shed(b, S, 1.6, -0.3, 0.7, 1.9, 1.05, { wall: OAK });
    logs(b, 1.5, 1.0, 3, 0.8);
    bars(b, [[[-1.8, 0, 1.2], [-1.8, 0.95, 1.2], 0.06, OAK], [[-0.95, 0, 1.2], [-0.95, 0.95, 1.2], 0.06, OAK], [[-1.8, 0.9, 1.2], [-0.95, 0.9, 1.2], 0.05, OAK]]);
    b.box(-1.38, 0.3, 1.2, 0.6, 0.55, 0.03, '#8a5f3c|6');
  }], // prettier-ignore
  i_fisher: ['Fish hall', 'build', [4, 4, 3], (b, S) => {
    floor(b, 3.8, 3.8, PAVE);
    works(b, S, -0.35, -0.75, 2.9, 2.0, 1.35, { roof: 'vault', front: (b) => { for (const x of [-0.85, 0.05]) gate(b, S, x, 0.72, 0.98, '#3f6a78|1'); win(b, S, 0.95, 0.42, 0.45, 0.6, { a: 1 }); } });
    // fish in boxes on ice, nets on a frame
    for (let i = 0; i < (b.far ? 2 : 5); i++) { b.box(-1.4 + i * 0.5, 0, 0.85, 0.42, 0.2, 0.55, PALE); b.box(-1.4 + i * 0.5, 0.17, 0.85, 0.34, 0.06, 0.46, i % 2 ? '#a9bcc4|9' : '#e4ecec|0'); }
    bars(b, [[[1.45, 0, -1.4], [1.45, 1.5, -1.4], 0.08, OAK], [[1.45, 0, 0.5], [1.45, 1.5, 0.5], 0.08, OAK], [[1.45, 1.45, -1.4], [1.45, 1.45, 0.5], 0.06, OAK]]);
    b.box(1.45, 0.4, -0.45, 0.03, 1.05, 1.7, '#8d8668|6');
    chimney(b, -1.45, 1.4, -1.4, 1.3, { smoke: 0.7 });
    for (const [x, z] of [[1.35, 1.35], [1.0, 1.5], [-1.55, 1.55]]) barrel(b, x, 0, z, 0.18, 0.4);
  }], // prettier-ignore
  i_stable: ['Horse depot', 'build', [6, 4, 3.8], (b, S) => {
    floor(b, 5.8, 3.8);
    works(b, S, 0, -0.7, 5.5, 2.2, 1.65, { roof: 'gable', rm: '#8b979c|9|0.6', front: (b) => { for (let i = 0; i < 5; i++) if (i !== 2) gate(b, S, -2.2 + i * 1.1, 0.7, 1.05, GREEN); } });
    const m = wall2(S);
    b.box(0, 0, -0.55, 1.35, 2.5, 2.2, m, { f: 'fblr' });
    b.at(0, 0, -0.55, 0, () => top(b, S, 1.35, 2.2, 2.5, m, { form: S.form === 'flat' ? 'flat' : 'gable', pitch: 0.7 }));
    b.at(0, 0, 0.55, 0, () => { gate(b, S, 0, 0.9, 1.45, '#2a211b|0'); clock(b, 2.15, 0.24); });
    cart(b, -1.7, 1.2, H, '#8c2f26|1', '#cbbd96|6'); cart(b, 1.75, 1.2, H + 0.2, '#2f5148|1', HAY);
    lampPost(b, S, 0.85, 1.6, 1.25);
  }], // prettier-ignore
  i_barracks: ['Drill hall', 'build', [5, 3, 4], (b, S) => {
    const m = wall2(S);
    works(b, S, 0, -0.25, 3.9, 2.2, 1.7, { roof: 'vault', rise: 0.85, front: (b) => { gate(b, S, 0, 0.95, 1.2, S.door); for (const x of [-1.25, 1.25]) win(b, S, x, 0.55, 0.55, 0.75, { a: 1, cols: 2 }); banner(b, S, -0.72, 1.6, 0.28, 0.75); banner(b, S, 0.72, 1.6, 0.28, 0.75); } });
    for (const s of [-1, 1]) { b.lathe(s * 2.05, 0, 0.7, [[0.44, 0], [0.4, 2.45], [0.5, 2.5], [0.5, 2.85], [0, 2.86]], b.far ? 6 : 8, m, { flat: true }); if (!b.far) for (let i = 0; i < 4; i++) b.at(s * 2.05, 0, 0.7, (i * PI) / 2 + PI / 4, () => b.box(0, 2.82, 0.4, 0.3, 0.2, 0.14, m)); b.at(s * 2.05, 0, 1.1, 0, () => b.plate(0, 1.3, 0.12, 0.5, DARK, 0.02)); }
    flag(b, S, -2.05, 2.85, 0.7, 1.4, 0.75);
    for (const x of [-1.3, 1.3]) cannon(b, x, 0, 1.08, 0, 0.42);
  }], // prettier-ignore
  i_market: ['Department store', 'build', [5, 4, 5], (b, S) => {
    const m = S.id === 'desert' ? S.plaster : S.ashlar;
    floor(b, 4.8, 3.8);
    b.box(0, 0, -0.2, 4.4, 2.9, 3.0, m, { f: 'fblr' });
    for (const [W, D, q, n] of [[4.4, 1.5, 0, 5], [4.4, 1.5, PI, 4], [3.0, 2.2, H, 3], [3.0, 2.2, -H, 3]]) b.at(0, 0, -0.2, q, () => b.at(0, 0, D, 0, () => {
      if (q === 0 || !b.far) for (let i = 0; i < n; i++) if (q || i !== 2) b.plate(((i + 0.5) / n - 0.5) * W, 0.12, (W / n) * 0.8, 0.86, GLASS, 0.03);
      row(b, S, W, n, 1.3, 0.55, 0.6, { cols: 2, a: 1 }); row(b, S, W, n, 2.12, 0.5, 0.5, { cols: 2 });
      band(b, W, 1.06, S.trim, 0.1, 0.1); band(b, W, 2.74, S.trim, 0.16, 0.14);
      if (!q) { door(b, S, 0, 0.62, 0.92, { a: 1 }); awning(b, S, -1.35, 1.12, 1.55, 0.6); awning(b, S, 1.35, 1.12, 1.55, 0.6); }
    }));
    parapet(b, S, 4.4, 3.0, 2.9, m, { h: 0.24 });
    // a glass dome over the stairs
    b.at(0, 0, -0.2, 0, () => { b.box(0, 2.9, 0, 2.4, 0.35, 1.7, S.trim); b.lathe(0, 3.25, 0, [[0.85, 0], [0.75, 0.42], [0.45, 0.78], [0, 0.92]], 10, GLASS, { flat: true }); b.lathe(0, 4.1, 0, [[0.16, 0], [0.1, 0.3], [0, 0.45]], 6, BRASS, { flat: false }); });
    b.light(0, 0.8, 1.6, 0.8);
    lampPost(b, S, -1.9, 1.65); lampPost(b, S, 1.9, 1.65);
    flag(b, S, -1.9, 3.1, 1.05, 1.1, 0.6); flag(b, S, 1.9, 3.1, 1.05, 1.1, 0.6);
  }], // prettier-ignore
  i_water: ['Water tower', 'build', [2, 2, 5], (b, S) => {
    b.box(0, 0, 0, 1.7, 0.16, 1.7, S.stone);
    mast(b, 0, 0.12, 0, 0.7, 0.56, 2.7, 2, IRON, 0.09);
    b.cyl(0, 0.1, 0, 0.1, 0.1, 2.9, 6, STEEL);
    b.lathe(0, 2.75, 0, [[0.2, 0], [0.78, 0.2], [0.82, 0.3], [0.82, 1.4], [0.9, 1.42]], b.far ? 8 : 12, '#7d4a36|9', { flat: false });
    for (const y of [3.35, 3.85]) b.lathe(0, y, 0, [[0.84, 0], [0.84, 0.07]], 12, IRON, { flat: false });
    b.lathe(0, 4.15, 0, [[0.94, 0], [0.4, 0.42], [0, 0.6]], 12, S.dome, { flat: false });
    b.box(0.55, 0.14, 0.75, 0.4, 0.35, 0.3, S.stone); b.bar([0, 1.0, 0], [0.55, 0.9, 0.62], 0.08, STEEL);
  }], // prettier-ignore
  i_telegraph: ['Telegraph', 'build', [2, 2, 8.4], (b, S) => {
    const m = wall2(S);
    b.box(0, 0, 0, 1.75, 1.35, 1.75, m, { f: 'fblr' });
    top(b, S, 1.75, 1.75, 1.35, m, { form: S.form === 'flat' ? 'flat' : 'hip', pitch: 0.5 });
    b.at(0, 0, 0.875, 0, () => { door(b, S, -0.35, 0.42, 0.82, { lamp: 1 }); win(b, S, 0.4, 0.5, 0.36, 0.5, { a: 1 }); });
    mast(b, 0, 1.4, 0, 0.42, 0.12, 5.6, 5, IRON, 0.07);
    for (const [y, w] of [[4.9, 1.5], [5.6, 1.25], [6.3, 0.95]]) { b.box(0, y, 0, w, 0.09, 0.1, OAK, { f: 'fblrtu' }); if (!b.far) for (let i = 0; i < 4; i++) b.cyl(((i + 0.5) / 4 - 0.5) * w, y + 0.09, 0, 0.045, 0.03, 0.13, 5, '#e6e2d6|0'); }
    b.lathe(0, 7.0, 0, [[0.2, 0], [0.2, 0.3], [0, 0.5]], 6, LAMP, { flat: true }); b.light(0, 7.2, 0, 1.2);
    flag(b, S, 0, 7.4, 0, 0.9, 0.6);
  }], // prettier-ignore
  i_wire: ['Telegraph office', 'build', [4, 4, 5], (b, S) => {
    const m = wall2(S);
    floor(b, 3.8, 3.8);
    block(b, S, 0, -0.4, 3.2, 2.5, 2, 1.1, m, { nf: 3, nb: 3, ns: 2, quoin: 1, win: { a: 1 }, skip: (i) => i === 1, top: { form: 'flat' } });
    b.at(0, 0, 0.85, 0, () => { door(b, S, 0, 0.62, 0.98, { a: 1, lamp: 1, hood: 1 }); if (!b.far) clock(b, 1.75, 0.26); });
    // a wood of poles on the roof
    for (const [x, z, h] of [[-1.1, -1.1, 1.7], [0, -0.9, 2.4], [1.1, -1.1, 1.7]]) { b.bar([x, 2.2, z], [x, 2.2 + h, z], 0.09, OAK); for (const y of [0.35, 0.65]) b.box(x, 2.2 + h - y, z, 0.9, 0.07, 0.07, OAK, { f: 'fblrtu' }); if (!b.far) for (const q of [-0.36, 0.36]) b.cyl(x + q, 2.2 + h - 0.28, z, 0.045, 0.03, 0.13, 5, '#e6e2d6|0'); }
    if (!b.far) bars(b, [[[-1.1, 3.6, -1.1], [0, 4.0, -0.9], 0.02, IRON], [[0, 4.0, -0.9], [1.1, 3.6, -1.1], 0.02, IRON]]);
    lampPost(b, S, 1.5, 1.5); b.cyl(-1.45, 0, 1.5, 0.16, 0.16, 0.62, 8, '#a8322a|0');
  }], // prettier-ignore
  i_fire: ['Fire station', 'build', [5, 5, 6], (b, S) => {
    const m = wall2(S);
    floor(b, 4.8, 4.8);
    block(b, S, -0.55, -0.6, 3.4, 2.9, 2, 1.15, m, { nf: 0, nb: 3, ns: 3, quoin: 1, win: { a: 1 }, top: { form: S.form === 'flat' ? 'flat' : 'hip', pitch: 0.5 } });
    b.at(-0.55, 0, 0.85, 0, () => { for (const x of [-0.85, 0.85]) gate(b, S, x, 1.15, 1.05, '#b0322a|1'); row(b, S, 3.4, 3, 1.4, 0.42, 0.6, { a: 1 }); band(b, 3.4, 1.2, S.trim, 0.1, 0.08); });
    // the hose tower with its bell
    b.box(1.75, 0, -0.9, 1.05, 4.2, 1.05, m, { f: 'fblr', in: 0.05 });
    b.box(1.75, 4.2, -0.9, 1.15, 0.1, 1.15, S.trim, { f: 'fblrtu' });
    for (const x of [-0.4, 0.4]) for (const z of [-0.4, 0.4]) b.box(1.75 + x, 4.3, -0.9 + z, 0.12, 0.6, 0.12, m, { f: 'fblr' });
    b.lathe(1.75, 4.4, -0.9, [[0.24, 0], [0.18, 0.2], [0.1, 0.42], [0, 0.44]], 8, BRASS, { flat: false });
    b.lathe(1.75, 4.9, -0.9, [[0.85, 0], [0, 0.75]], 4, S.roof, { flat: true });
    for (const y of [1.6, 2.8]) b.at(1.75, 0, -0.38, 0, () => win(b, S, 0, y, 0.26, 0.6, { a: 1 }));
    // the engine stands ready
    b.at(-0.9, 0, 1.75, H, () => { b.box(0, 0.3, 0, 0.5, 0.26, 1.4, '#b0322a|9'); b.lathe(0, 0.55, -0.3, [[0.24, 0], [0.24, 0.5], [0.1, 0.62], [0.1, 0.85], [0, 0.85]], 9, BRASS, { flat: false }); for (const s of [-1, 1]) for (const z of [-0.45, 0.45]) wheel(b, s * 0.32, 0.27, z, 0.27, 0.06, '#7a2a22|9', { ry: H }); });
    lampPost(b, S, 1.75, 1.7);
  }], // prettier-ignore
  i_kiln: ['Charcoal kilns', 'build', [6, 5, 3.4], (b, S) => {
    floor(b, 5.8, 4.8, SLAG);
    for (const x of [-1.85, 0, 1.85]) { b.lathe(x, 0, -1.05, [[0.88, 0], [0.9, 0.7], [0.66, 1.35], [0.24, 1.7], [0.24, 1.95]], b.far ? 7 : 11, S.id === 'desert' ? S.plaster : S.brick, { flat: false }); b.lathe(x, 0.7, -1.05, [[0.92, 0], [0.9, 0.09]], 11, IRON, { flat: false }); b.at(x, 0, -0.17, 0, () => { b.plate(0, 0, 0.52, 0.66, '#1c1512|0', 0.04); b.plate(0, 0.02, 0.34, 0.24, '#ff8a34|11', 0.055); }); b.light(x, 0.4, 0.1, 0.7); b.puff(x, 2.1, -1.05, 1.0); }
    logs(b, -2.1, 1.15, 5, 1.2); logs(b, -0.6, 1.5, 4, 1.2);
    heap(b, 1.0, 1.35, 0.72, 0.6, COAL, 9); cart(b, 2.25, 1.1, 0.4, OAK, COAL);
  }], // prettier-ignore
  i_barn: ['Steam barn', 'build', [1.9, 1.7, 2.6], (b, S) => {
    works(b, S, -0.2, -0.1, 1.35, 1.35, 0.95, { roof: 'gable', front: (b) => gate(b, S, 0, 0.7, 0.72, '#8c2f26|1', 0) });
    b.at(0.72, 0, 0.1, 0, () => { b.at(0, 0.42, 0, 0, () => b.cyl(0, -0.45, 0, 0.2, 0.2, 0.9, 8, GREEN), H); b.cyl(0, 0.55, 0.32, 0.06, 0.09, 0.7, 6, IRON); for (const s of [-1, 1]) (wheel(b, s * 0.24, 0.3, -0.25, 0.3, 0.07, '#8c2f26|9', { ry: H }), wheel(b, s * 0.22, 0.17, 0.32, 0.17, 0.06, '#8c2f26|9', { ry: H })); b.puff(0, 1.35, 0.32, 0.6); });
  }], // prettier-ignore
});
