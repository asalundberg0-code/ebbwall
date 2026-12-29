// Painted city districts as they are seen: joined row houses, squares, works, towers. Rules: src/sim/districts.js. Ground: street.js. Only drawn, nothing here can be clicked.
//   new Blocks(scene)   parts: Map(id -> part), drawn by stage.refilling like every piece     step(stage, c, ms, all) -> true when stage must refill
//   show(stage)         the ground follows how far each square is drawn; after every sight()  clear()
//   plan(o, x) -> [[model, x, z, angle, sx, sy, sz, what]] what stands on one block, from its middle. Pure: the same block always looks the same
// The skyline: x.heat (0 at the edge .. 1 in the middle of the city) and x.tier (size of the city) choose how high a block is built.
import { block_at, block_rev, blocks_for_view } from '../sim/districts.js';
import { TIERS, tier_of } from '../sim/upgrade.js';
import { G } from '../sim/world.js';
import { KITS, facts, model } from './ages/models_of.js';
import { KIT as CITY } from './kits/city_bits.js';
import { idx } from './kit.js';
import { S, lister, tree } from './kits/build_modern.js';
import { Street, has_tile } from './street.js';

const PI = Math.PI,
  H = PI / 2,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  hs = (a, b = 0) => {
    const s = Math.sin(a * 127.1 + b * 311.7 + 3.1) * 43758.5453;
    return s - Math.floor(s);
  };

// ---------------------------------------------------------------- small things of the street. Ids modern_st_..., and cb_... for the furniture of city_bits.js
const BITS = {},
  B = lister('modern', BITS);
for (const [i, h] of [1.5, 2.1, 1.8].entries()) B('st_tree' + i, 'Street tree', 1, 1, h, (b, s) => tree(b, s, 0, 0, h));
B('st_lamp1', 'Lantern', 0.3, 0.3, 1.4, (b) => {
  b.box(0.14, 0.12, 0.14, '#4a4742', S.stone);
  b.box(0.05, 1.05, 0.05, '#2c2a29', S.metal, 0, 0.1, 0);
  b.box(0.17, 0.2, 0.17, '#ffcf7a', S.neon, 0, 1.12, 0);
  b.cyl(0.15, 0, 0.12, 4, '#2c2a29', S.metal, 0, 1.32, 0);
});
B('st_lamp3', 'Street lamp', 0.7, 0.2, 1.7, (b) => {
  b.box(0.12, 0.2, 0.12, '#3b3f42', S.metal);
  b.box(0.05, 1.45, 0.05, '#3b3f42', S.metal, 0, 0.15, 0);
  b.box(0.5, 0.04, 0.05, '#3b3f42', S.metal, 0, 1.58, 0.0);
  for (const x of [-0.24, 0.24]) b.box(0.13, 0.13, 0.13, '#ffe0a0', S.neon, x, 1.44, 0);
});
B('st_lamp4', 'Street light', 0.8, 0.2, 2, (b) => {
  b.box(0.06, 1.95, 0.06, '#80878c', S.metal);
  b.box(0.06, 0.05, 0.6, '#80878c', S.metal, 0, 1.92, -0.27);
  b.box(0.12, 0.04, 0.26, '#fff0cc', S.neon, 0, 1.88, -0.5);
});
B('st_lamp5', 'Light mast', 0.3, 0.3, 1.8, (b, s) => {
  b.box(0.1, 1.7, 0.1, '#c9d0d3', S.hull);
  b.box(0.11, 0.9, 0.04, s.glow, S.neon, 0, 0.7, 0.045);
  b.box(0.11, 0.9, 0.04, s.glow, S.neon, 0, 0.7, -0.045);
});
B('st_hedge', 'Hedge', 1.6, 0.4, 0.45, (b) => b.box(1.6, 0.42, 0.36, '#4a6638', S.leaf, 0, 0, 0));
B('st_foot', 'Footing', 1, 1, 1, (b, s) => b.box(1, 1, 1, s.base[0], s.base[1], 0, 0, 0));
B('st_bridge', 'Sky bridge', 4.4, 0.9, 1, (b, s) => {
  b.box(4.4, 0.16, 0.9, s.white, S.plaster, 0, 0, 0);
  b.box(4.4, 0.6, 0.8, s.glass, S.glass, 0, 0.16, 0, { pw: 0.55, fh: 0.6 });
  b.box(4.4, 0.12, 0.9, s.white, S.plaster, 0, 0.76, 0);
});
B('st_site', 'Building site', 2.7, 2.7, 1.7, (b, s) => {
  const w = '#9a7850';
  for (const x of [-1.2, 0, 1.2]) for (const z of [-1.2, 1.2]) b.box(0.08, 1.7, 0.08, w, S.wood, x, 0, z);
  for (const z of [-1.2, 1.2]) for (const y of [0.75, 1.45]) b.box(2.6, 0.06, 0.22, w, S.wood, 0, y, z);
  for (const x of [-1.2, 1.2]) b.box(0.22, 0.06, 2.6, w, S.wood, x, 0.75, 0);
  b.box(2.2, 0.55, 2.2, s.wall, S.stone, 0, 0, 0);
  b.box(0.8, 0.4, 0.5, '#a5563f', S.stone, 0.4, 0.55, 0.3);
});
B('st_pegs', 'Marked ground', 5.6, 5.6, 0.7, (b) => {
  const w = '#a8845a';
  for (const x of [-2.6, 0, 2.6]) for (const z of [-2.6, 2.6]) b.box(0.09, 0.6, 0.09, w, S.wood, x, 0, z);
  for (const z of [-2.6, 2.6]) b.box(5.2, 0.03, 0.03, '#e6dfc8', S.cloth, 0, 0.48, z);
  for (const x of [-2.6, 2.6]) b.box(0.03, 0.03, 5.2, '#e6dfc8', S.cloth, x, 0.48, 0);
  for (let i = 0; i < 4; i++) b.box(1.5, 0.12, 0.3, w, S.wood, -0.9 + (i % 2) * 0.12, 0.12 * i, 0.9);
  b.box(0.9, 0.5, 0.6, '#b0a08a', S.stone, 1, 0, -0.8);
  b.box(0.5, 0.3, 0.5, '#a5563f', S.stone, 1.1, 0.5, -0.8);
});
// a small thing has no plainer form: with next to no triangles its far picture would be empty
for (const e of Object.values(BITS)) {
  const make = e.make;
  e.make = function (...a) {
    const m = make.apply(this, a);
    return { ...m, far: m.body.clone() };
  };
}
Object.assign(KITS, BITS);
for (const id in CITY) KITS['cb_' + id] = CITY[id];

// ---------------------------------------------------------------- what stands where, by age (1 gunpowder .. 6 space)
const AGE = ['gp', 'gp', 'in', 'ww', 'modern', 'future', 'space'],
  A3 = (o) => ['', o.gp, o.in, o.ww, o.modern, o.future, o.space];
// one building in the middle of the block: small, usual, large. Its size is fitted to the lots, but never by more than FIT
const FIT = 0.62;
const ONE = {
  works: {
    build: A3({ gp: ['gp_workshop', 'gp_warehouse'], in: ['in_workshop', 'in_factory'], ww: ['ww_workshop', 'ww_factory'], modern: ['modern_warehouse', 'modern_factory'], future: ['future_warehouse', 'future_factory'], space: ['space_warehouse', 'space_factory'] }),
    arms: A3({ gp: ['gp_armoury', 'gp_foundry'], in: ['in_armoury', 'in_foundry'], ww: ['ww_armoury', 'ww_factory'], modern: ['modern_hangar', 'modern_factory'], future: ['future_hangar', 'future_factory'], space: ['space_hangar', 'space_factory'] }),
    comfort: A3({ gp: ['gp_workshop', 'gp_warehouse'], in: ['in_warehouse', 'in_factory'], ww: ['ww_warehouse', 'ww_workshop'], modern: ['modern_warehouse', 'modern_foodplant'], future: ['future_warehouse', 'future_foodplant'], space: ['space_warehouse', 'space_foodplant'] }),
    steel: A3({ gp: ['gp_foundry'], in: ['in_foundry', 'in_power'], ww: ['ww_foundry', 'ww_power'], modern: ['modern_factory'], future: ['future_factory'], space: ['space_factory'] }),
    chips: A3({ gp: ['gp_workshop'], in: ['in_workshop'], ww: ['ww_workshop'], modern: ['modern_lab'], future: ['future_lab'], space: ['space_lab'] }),
  },
  market: A3({ gp: ['gp_inn', 'gp_market', 'gp_bank'], in: ['in_market', 'in_bank', 'in_inn'], ww: ['ww_market', 'ww_bank', 'ww_inn'], modern: ['modern_office1', 'modern_office2', 'modern_office3'], future: ['future_office1', 'future_office2', 'future_office3'], space: ['space_office1', 'space_office2', 'space_office3'] }),
  learning: A3({ gp: ['gp_school', 'gp_university'], in: ['in_school', 'in_university'], ww: ['ww_school', 'ww_university'], modern: ['modern_lab', 'modern_lab'], future: ['future_lab', 'future_worship2'], space: ['space_lab', 'space_worship2'] }),
  fort: A3({ gp: ['gp_barracks', 'gun_gunpowder'], in: ['in_barracks', 'in_battery'], ww: ['ww_gun_bunker', 'ww_flak'], modern: ['modern_airdefence', 'modern_bunker'], future: ['future_airdefence', 'future_bunker'], space: ['space_airdefence', 'space_bunker'] }),
}; // prettier-ignore
const STALL = ['', 'cb_stall', 'cb_kiosk', 'cb_shelter', 'cb_phone', 'cb_holo', 'cb_pod'],
  SEAT = ['', 'cb_casks', 'cb_bench', 'cb_postbox', 'cb_planter', 'cb_orchid', 'cb_dish'],
  LAMP = ['', 'modern_st_lamp1', 'modern_st_lamp3', 'modern_st_lamp3', 'modern_st_lamp4', 'modern_st_lamp5', 'modern_st_lamp5'],
  GUARD = ['', 'cb_pikes', 'cb_shot', 'cb_sandbags', 'cb_barrier', 'cb_charge', 'cb_scope'];

// how high this block is built, 0 .. 4
export const storeys = (o, x) => clamp(Math.floor(x.heat * 2.7 + (x.tier - 2) * 0.55 + hs(o.b, 5) * 0.9 - 0.2), 0, 4);
// a house of a street: which of the shapes of a row (solo, _mid, _endl, _endr, _corner). Names as in SKINS (ages/pieces_age.js)
const house = (era, lv, kind) => {
  const id = `${AGE[era]}_house${lv + 1}`;
  return KITS[id + kind] ? id + kind : id;
};

// is the ground round this spot (from the middle of the block) part of the block?
const room = (took, X, Z, r) => {
  if (!took) return true;
  for (const a of [-r, 0, r])
    for (const b of [-r, 0, r]) {
      const i = Math.floor(X + a + 4),
        j = Math.floor(Z + b + 4);
      if (i < 0 || j < 0 || i > 7 || j > 7 || !has_tile(took, j * 8 + i)) return false;
    }
  return true;
};
export function plan(o, x) {
  const out = [],
    small = [],
    { era, kind } = o,
    r = (n) => hs(o.b, n),
    look = { region: o.region },
    lv = storeys(o, x),
    v = (n) => Math.floor(r(n) * 3),
    turn = Math.floor(r(1) * 4) * H,
    // in the frame of the block, turned by a quarter so that no two blocks are alike
    at =
      (l, a) =>
      (id, X, Z, ang = 0, k = 1, ky = k, kz = k, n = 0) => {
        const c = Math.cos(a),
          s = Math.sin(a);
        l.push([model(id, look, n), c * X + s * Z, -s * X + c * Z, ang + a, k, ky, kz, id]);
      },
    put = at(out, turn),
    can = (X, Z, d) => room(o.took, Math.cos(turn) * X + Math.sin(turn) * Z, -Math.sin(turn) * X + Math.cos(turn) * Z, d),
    bit = at(small, 0),
    fir = (X, Z, n) => bit('modern_st_tree' + v(n), X, Z, r(n + 1) * 6, 0.8 + r(n + 2) * 0.45, undefined, undefined, v(n + 3)),
    // where one large building finds no room, small ones stand in what is left
    fit = (id, X = 0, Z = 0, a = 0, w = 5.9, d = 5.9, up = 1) => {
      const z = KITS[id].size,
        k = Math.max(FIT, Math.min(1.18, w / z.w, d / z.d));
      if (can(X, Z, Math.min(z.w, z.d) * k * 0.42)) return put(id, X, Z, a, k, k * up, undefined, KITS[id].kind === 'house' ? v(9) : 0);
      const l = era > 3 ? AGE[era] + '_home2' : kind === 'market' ? AGE[era] + '_shop' : house(era, Math.min(lv, 2), ''),
        q = KITS[l].size;
      for (let i = 0; i < 4; i++) {
        const X = i % 2 ? 1.5 : -1.5,
          Z = i > 1 ? 1.5 : -1.5;
        if (can(X, Z, 1.26)) put(l, X, Z, i > 1 ? 0 : PI, 2.95 / q.w, Math.min(1, 3.3 / q.w), 2.95 / q.d, v(i + 50));
        else if (can(X, Z, 0.5)) put(era > 1 ? 'modern_st_tree2' : 'modern_st_tree1', X, Z, i, 1, 1, 1, i % 3);
      }
      if (kind === 'market') for (let i = 0; i < 3; i++) bit(STALL[era], (i - 1) * 1.7, r(i + 60) * 2 - 1, r(i) * 6, 0.8);
    };
  // two rows back to back, a yard between them. Every house knows whether another stands against its sides
  const rows = (name, n, deep) => {
      const w = 6 / n,
        place = (s, i) => [(s ? -1 : 1) * ((i + 0.5) * w - 3), (s ? -1 : 1) * (3 - deep / 2)],
        here = (s, i) => i >= 0 && i < n && can(...place(s, i), Math.min(w, deep) * 0.42);
      for (const s of [0, PI])
        for (let i = 0; i < n; i++) {
          if (!here(s, i)) continue;
          const a = here(s, i - 1),
            b = here(s, i + 1),
            id = name(a && b ? '_mid' : b ? '_endl' : a ? '_endr' : '', i + (s ? n : 0)),
            z = KITS[id].size;
          put(id, ...place(s, i), s, w / z.w, Math.min(1, (w / z.w) * 1.15), deep / z.d, v(20 + i + (s ? n : 0)));
        }
      if (deep < 2.6) for (const X of [-1.8, 0.2, 2]) if (r(X * 7 + 30) < 0.6) at(small, turn)('modern_st_tree1', X, 0, X, 0.62, undefined, undefined, 1); // prettier-ignore
    },
    // four houses round the corners: the block is closed. open, or where one finds no room: the other three turn round a small square
    ring = (name, open) => {
      const spin = (X, Z, i) => [Math.cos(i * H) * X + Math.sin(i * H) * Z, -Math.sin(i * H) * X + Math.cos(i * H) * Z],
        gone = [0, 1, 2, 3].filter((i) => (open && !i) || !can(...spin(1.5, 1.5, i), 1.26)),
        g = gone[0];
      if (!gone.length) for (let i = 0; i < 4; i++) put(name('_corner', i), ...spin(1.5, 1.5, i), i * H, 1, 1, 1, v(20 + i));
      else if (gone.length < 2) {
        put(name('_endl', 1), ...spin(1.5, -1.5, g), PI + g * H, 1, 1, 1, v(21));
        put(name('_corner', 2), ...spin(-1.5, -1.5, g), PI + g * H, 1, 1, 1, v(22));
        put(name('_endr', 3), ...spin(-1.5, 1.5, g), g * H - H, 1, 1, 1, v(23));
        const q = at(small, turn);
        q(era < 2 ? 'cb_well' : 'cb_fountain', ...spin(1.4, 1.4, g), 0, 1);
        for (const [X, Z] of [[2.6, 0.5], [0.5, 2.6], [2.6, 2.6]]) q('modern_st_tree0', ...spin(X, Z, g), X, 0.9, undefined, undefined, v(X * 3 + Z)); // prettier-ignore
      } else for (let i = 0; i < 4; i++) if (!gone.includes(i)) put(name('', i), ...spin(1.5, 1.5, i), i * H, 1, 1, 1, v(20 + i));
    };

  if (kind === 'homes' && era < 4) {
    const base = era === 1 ? clamp(lv, 0, 4) : lv,
      name = (k, i) => house(era, clamp(base + (r(40 + i) < 0.25 ? -1 : 0), 0, 4), k),
      m = r(2);
    if (m < 0.42) rows(name, r(3) < 0.55 ? 2 : 3, 2.35);
    else ring(name, m > 0.8);
  } else if (kind === 'homes') {
    const a = AGE[era];
    if (lv < 1) rows(() => a + '_home2', 2, 2.8);
    else if (lv < 2) rows((k, i) => a + (i % 2 ? '_home1' : '_home2'), 2, 2.8);
    else if (lv < 3) fit(a + (r(2) < 0.5 ? '_home3' : '_home5'), 0, 0, 0, 6, 6);
    else fit(a + '_home4', 0, 0, 0, 5.7, 5.7, lv > 3 ? 1.3 : 0.85 + r(4) * 0.3);
    if (lv >= 2) for (const [X, Z] of [[-2.7, -2.7], [2.7, -2.7], [-2.7, 2.7], [2.7, 2.7]]) if (r(X + Z * 3) < 0.75) fir(X, Z, 70 + X + Z * 2); // prettier-ignore
  } else if (kind === 'market') {
    if (era < 4) {
      const shop = (k) => (KITS[AGE[era] + '_shop' + k] ? AGE[era] + '_shop' + k : AGE[era] + '_shop');
      if (lv > 1 && r(2) < 0.5) fit(ONE.market[era][Math.floor(r(3) * 3)]);
      else if (r(2) < 0.75) ring((k) => shop(k), true);
      else rows((k) => shop(k), 2, 2.2);
      for (const [X, Z] of [[3.4, 1.6], [-3.4, -1.6]]) bit(STALL[era], X, Z, X > 0 ? H : -H, 0.62); // prettier-ignore
    } else {
      const l = ONE.market[era];
      if (lv < 1) rows(() => AGE[era] + '_shops', 1, 2.9);
      else if (lv < 3) fit(l[0], 0, 0, 0, 6, 6, lv > 1 ? 1.5 : 1);
      else fit(l[lv > 3 && x.tier > 3 ? 2 : 1], 0, 0, 0, 6, 6, 0.9 + r(4) * 0.25);
      for (const [X, Z] of [[2.7, 2.7], [-2.7, -2.7]]) bit(STALL[era], X, Z, r(X) * 6, 0.7); // prettier-ignore
    }
  } else if (kind === 'works') {
    const l = (ONE.works[o.makes] || ONE.works.build)[era],
      id = l[Math.min(l.length - 1, r(2) < 0.35 + lv * 0.15 ? 1 : 0)],
      z = KITS[id].size;
    const left = 6 - z.d * Math.max(FIT, Math.min(1.18, 5.9 / z.w)); // room for a yard before or behind it
    fit(id, 0, left > 1.4 ? left / 2 - 0.1 : 0, 0, 5.9, 5.9);
    if (left > 1.4)
      for (const X of [-2.2, -0.6, 1.2]) put(era < 2 ? 'cb_casks' : era < 3 ? 'cb_coal' : era < 4 ? 'cb_fuel' : era < 5 ? 'cb_container' : 'cb_sort', X, -2.35, r(X) < 0.5 ? 0 : H * 2, 0.8); // prettier-ignore
  } else if (kind === 'learning') {
    const l = ONE.learning[era];
    fit(l[lv > 1 ? 1 : 0], 0, -0.4, 0, 5.4, 4.9);
    for (const [X, Z] of [[-2.6, 2.7], [2.6, 2.7], [0, 2.8]]) if (X || r(8) < 0.4) at(small, turn)('modern_st_tree1', X, Z, r(X) * 6, 0.8, undefined, undefined, 1); // prettier-ignore
    at(small, turn)(era > 3 ? SEAT[era] : era > 1 ? 'cb_bench' : 'cb_sundial', 1.2, 2.6, 0, 0.8);
  } else if (kind === 'green') {
    const n = era > 4 ? 15 : 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * PI + r(i) * 0.5,
        d = i % 3 === 0 ? 2.75 : 2.3 + r(i + 20) * 0.7;
      if (Math.min(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))) * d > 0.5)
        fir(clamp(Math.sin(a) * d * 1.15, -2.9, 2.9), clamp(Math.cos(a) * d * 1.15, -2.9, 2.9), 80 + i * 4);
    }
    const pond = (((Math.floor(o.x / 8) + Math.floor(o.y / 8) * 3) % 2) + 2) % 2 === 0;
    if (era > 4 && !pond) fit(AGE[era] + '_greenhouse', 0, 0, 0, 3.7, 3.7);
    else if (!pond) bit(era < 3 ? 'cb_fountain' : era < 4 ? 'cb_clock' : 'cb_fountain', 0, 0, turn, era < 3 ? 1.25 : 1.1);
    for (const s of [-1, 1]) bit(era < 5 ? 'cb_bench' : SEAT[era], s * 1.15, s * 2.1, s > 0 ? PI : 0, 0.7);
    if (era < 4) for (const s of [-1, 1]) bit('modern_st_hedge', s * 1.55, 2.85, 0, 1), bit('modern_st_hedge', s * 1.55, -2.85, 0, 1); // prettier-ignore
  } else if (kind === 'port') {
    const a = x.sea ?? turn,
      p = at(out, a),
      q = at(small, a),
      age = ['', 'gunpowder', 'industrial', 'worldwar', 'modern', 'future', 'space'][era],
      cr = KITS['crane_' + age].size,
      k = Math.min(1, 5.8 / cr.d);
    p('crane_' + age, Math.min(1.75, 3 - (cr.w * k) / 2), 2.9 - (cr.d * k) / 2, 0, k);
    const w = AGE[era] + '_warehouse',
      z = KITS[w].size,
      kw = Math.max(0.55, Math.min(1, 3.5 / z.d, 3.9 / z.w));
    p(w, -1.25, -1.3, 0, kw);
    if (era > 3) p(AGE[era] + '_containers', -1.3, 1.9, r(3) < 0.5 ? 0 : PI, 0.62);
    else for (const X of [-2.3, -1.1, 0]) q(X < -2 ? 'cb_casks' : 'cb_cart', X, 1.9 + r(X) * 0.5, r(X + 9) * 6, 0.9); // prettier-ignore
  } else if (kind === 'fort') {
    const l = ONE.fort[era],
      id = l[r(2) < 0.5 ? 0 : 1];
    fit(id, 0, 0, 0, 5.6, 5.6);
    for (const [X, Z] of [[-2.5, 2.6], [2.5, 2.6], [2.6, -2.5], [-2.6, -2.5]]) at(small, turn)(GUARD[era], X, Z, 0, 0.75); // prettier-ignore
  }
  // the street itself
  for (let i = 0; i < 4; i++) {
    const c = Math.cos(i * H),
      s = Math.sin(i * H);
    bit(LAMP[era], s * 3.18, c * 3.18, i * H + PI, 1);
    // trees line the streets of a great city
    if (x.tier > 2 && kind !== 'green' && kind !== 'port') for (const t of [-2, 2]) if (r(i * 9 + t) < 0.62) bit('modern_st_tree0', s * 3.24 + c * t, c * 3.24 - s * t, i + t, 0.6 + r(i + t) * 0.12, undefined, undefined, i % 3); // prettier-ignore
  }
  if (kind !== 'green' && r(12) < 0.5) bit(SEAT[era], 3.2, -1.1, H, 0.55);
  if (kind !== 'green' && r(13) < 0.4) bit(SEAT[era], -3.2, 1.2, -H, 0.55);
  return { big: out, small, lv };
}
// a tower to which a bridge can lead
const tower = (o, x) => (o.kind === 'homes' || o.kind === 'market') && o.era > 4 && x.tier > 4 && o.fill >= 1 && storeys(o, x) > 2;

// one block for a small picture (small.js, the brush): rows for KitSet.add round the point o
export function block_rows(s, o, look) {
  const L = idx(look),
    P = plan({ b: s.b ?? 11, x: 4, y: 4, fill: 1, makes: 'build', region: look.region, ...s }, { heat: s.heat ?? 0.45, tier: 2, sea: 0 });
  return [...P.big, ...P.small].map(([k, X, Z, a, sx, sy, sz]) => [k, [o.x + X, o.y, o.z + Z, a, sx, sy, sz, 0, L.stone, L.timber, L.roof, 0, o.x, o.z, o.y, 9, 0, hs(X, Z), L.c1, L.c2]]); // prettier-ignore
}

// ---------------------------------------------------------------- the drawer
const REACH = [16, 16, 22, 34, 50, 66]; // from the middle of a city to its low edge, by its size
const TINT = {
  honey: [0.33, 0.27, 0.18],
  grey: [0.25, 0.25, 0.25],
  white: [0.38, 0.37, 0.34],
  red: [0.32, 0.215, 0.17],
  dark: [0.19, 0.19, 0.205],
};
export class Blocks {
  constructor(scene) {
    this.street = new Street(scene);
    this.parts = new Map();
    this.known = new Set(); // models whose lamps and smoke are known
    this.clear();
  }
  clear() {
    this.parts.clear();
    this.street.clear();
    this.keys = new Map(); // b -> what it was drawn from
    this.todo = [];
    this.c = null;
    this.rev = -1;
    this.t = 0;
  }
  // what has to be drawn anew? Looked at after every change of the blocks, and now and then for owners and the size of cities
  look(S, c) {
    const land = c.land,
      list = blocks_for_view(c, { x: S.cam.focus.x, y: S.cam.focus.y }),
      here = new Map(list.map((o) => [o.b, o])),
      town = new Map(),
      todo = [];
    const many = new Map(); // a king's city is as large as its blocks say: nobody counts its people
    const inner = new Map(); // where walls keep the middle free, the city is highest right outside them
    for (const o of list) {
      many.set(o.place, (many.get(o.place) || 0) + 1);
      const m = c.places.get(o.place).p;
      inner.set(o.place, Math.min(inner.get(o.place) ?? 1e9, Math.hypot(o.x - m.x, o.y - m.y)));
    }
    for (const o of list) {
      let t = town.get(o.place);
      if (!t) {
        const pl = c.places.get(o.place),
          l = S.look_of({ place: o.place });
        t = {
          tier: Math.max(
            tier_of(pl),
            pl.tier_top || 0,
            TIERS.findIndex((T) => T.blocks >= many.get(o.place)),
          ),
          p: pl.p,
          look: l,
          from: inner.get(o.place) > 24 ? inner.get(o.place) : 0,
          key: [l.c1, l.c2, l.stone, l.roof, l.region].join(),
        };
        town.set(o.place, t);
      }
      const heat = (e) => clamp(1 - (Math.hypot(e.x - t.p.x, e.y - t.p.y) - t.from) / REACH[t.tier], 0, 1),
        side = (dx, dy) => here.get(block_at(land, { x: o.x + dx, y: o.y + dy })),
        n = [side(-8, 0), side(8, 0), side(0, -8), side(0, 8)],
        near = n.reduce((a, e, i) => a | (e && e.place === o.place ? 1 << i : 0), 0),
        x = { heat: heat(o), tier: t.tier },
        me = tower(o, x),
        link = (e) => !!e && e.place === o.place && me && e.era === o.era && tower(e, { heat: heat(e), tier: t.tier }),
        q = Math.floor(o.fill * 8 + 1e-6),
        // the ground under it: digging changes it
        up = [[-3, -3], [3, -3], [0, 0], [-3, 3], [3, 3]].map(([a, b]) => land.height({ x: o.x + a, y: o.y + b }).toFixed(1)); // prettier-ignore
      x.r = link(n[1]);
      x.d = link(n[3]);
      const key = [o.kind, o.makes, o.era, q, o.up, o.rubble, o.took, near, t.tier, t.key, x.r, x.d, up].join('/');
      if (this.keys.get(o.b)?.key !== key) todo.push({ o, x, near, key, look: t.look, q });
    }
    const f = S.cam.focus;
    this.todo = todo.sort((a, b) => (a.o.x - f.x) ** 2 + (a.o.y - f.y) ** 2 - (b.o.x - f.x) ** 2 - (b.o.y - f.y) ** 2);
    let gone = false;
    for (const b of [...this.keys.keys()])
      if (!here.has(b)) {
        this.keys.delete(b);
        this.parts.delete('b' + b);
        this.parts.delete('s' + b);
        this.street.drop(b);
        gone = true;
      }
    return gone;
  }
  step(S, c, ms, all) {
    if (this.c !== c) {
      this.clear();
      this.c = c;
    }
    if (!c.full || (!c.districts?.length && !this.keys.size && !c.land.earth)) return false;
    let ch = false;
    const rev = block_rev(c);
    if (rev !== this.rev || --this.t < 0 || all) {
      this.rev = rev;
      this.t = 90;
      ch = this.look(S, c);
    }
    if (!this.todo.length) return ch;
    const t = performance.now();
    let n = 0;
    do {
      const w = this.todo[0];
      if (!all && this.meet(w)) return ch; // a new model is work enough for one picture
      this.todo.shift();
      this.build(S, c, w);
      n++;
    } while (this.todo.length && (all || performance.now() - t < ms));
    // what is ready is shown in bundles: filling the lists of the whole land is work too
    this.wait = (this.wait || 0) + 1;
    if (ch || !this.todo.length || this.wait > 9) {
      this.wait = 0;
      return true;
    }
    return false;
  }
  // models of this block that have never been made: one of them now
  meet(w) {
    if (w.q < 2 || w.o.rubble) return false;
    w.plan ??= plan(w.o, this.sea(w));
    for (const p of w.plan.big)
      if (!this.known.has(p[0])) {
        this.known.add(p[0]);
        facts(p[0]);
        return true;
      }
    return false;
  }
  sea(w) {
    if (w.o.kind === 'port' && w.x.sea === undefined) {
      const l = this.c.land;
      w.x.sea = null;
      let best = 0;
      for (let i = 0; i < 4; i++) {
        let n = 0;
        const s = Math.round(Math.sin(i * H)),
          c = Math.round(Math.cos(i * H));
        for (let d = 4; d < 12; d++) for (let e = -3; e <= 3; e++) {
          const X = Math.floor(w.o.x + s * d + c * e + l.HALF), Y = Math.floor(w.o.y + c * d - s * e + l.HALF);
          if (X >= 0 && Y >= 0 && X < l.N && Y < l.N && l.ground[Y * l.N + X] === G.SEA) n += 12 - d;
        } // prettier-ignore
        if (n > best) ((best = n), (w.x.sea = i * H));
      }
      w.x.sea ??= 0;
    }
    return w.x;
  }
  build(S, c, w) {
    const { o, x, near, look, q } = w,
      land = c.land,
      L = idx(look),
      sq = S.square({ x: o.x, y: o.y }),
      P = w.plan || plan(o, this.sea(w)),
      was = this.keys.get(o.b),
      rows = [new Map(), new Map()],
      smoke = [],
      low = (X, Z) => land.height({ x: o.x + X, y: o.y + Z }),
      stage = o.rubble ? 2 : q < 2 ? 0 : 1,
      n = P.big.length,
      ready = stage !== 1 ? 0 : o.fill >= 1 ? n : Math.max(1, Math.floor(n * o.fill)),
      free = (X, Z, r) => room(o.took, X, Z, r),
      row = (m, k, X, Z, y, a, sx, sy, sz, top, d = 0) => {
        let l = m.get(k);
        if (!l) m.set(k, (l = []));
        l.push(o.x + X, y, o.y + Z, a, sx, sy, sz, 0, L.stone, L.timber, L.roof, d, o.x + X, o.y + Z, y, top, 0, hs(o.b, X * 3 + Z), L.c1, L.c2);
      },
      reg = { region: o.region };
    // a house on a slope stands on a footing of stone
    const stand = (X, Z, w2, d2, a) => {
      const f = Math.abs(Math.cos(a)) > 0.7,
        hx = (f ? w2 : d2) / 2 - 0.1,
        hz = (f ? d2 : w2) / 2 - 0.1,
        h = [low(X - hx, Z - hz), low(X + hx, Z - hz), low(X - hx, Z + hz), low(X + hx, Z + hz), low(X, Z)],
        a0 = Math.min(...h),
        a1 = Math.max(...h);
      if (a1 - a0 < 0.12) return a1;
      const y = a0 + (a1 - a0) * 0.7;
      row(rows[0], model('modern_st_foot', reg, 0), X, Z, a0 - 0.15, 0, hx * 2 + 0.24, y - a0 + 0.17, hz * 2 + 0.24, 1);
      return y;
    };
    if (stage === 0) row(rows[0], model('modern_st_pegs', reg, 0), 0, 0, low(0, 0), 0, 1, 1, 1, 1);
    P.big.forEach(([k, X, Z, a, sx, sy, sz, id], i) => {
      if (stage === 0) return;
      const s = KITS[id].size,
        w2 = s.w * sx,
        d2 = s.d * sz;
      if (stage === 2) {
        const y = low(X, Z);
        row(rows[0], hs(o.b, i) < 0.6 ? 'rubs' : 'rubw', X, Z, y, a + i, w2 / 1.9, 1.1, d2 / 1.9, 1, 0.9);
        if (n < 3) for (const u of [-1.7, 1.7]) row(rows[0], u > 0 ? 'rubs' : 'rubw', X + u, Z - u * 0.6, y, i, 1.5, 1.3, 1.5, 1, 0.9);
        return;
      }
      if (!free(X, Z, Math.min(w2, d2) * 0.42)) {
        if (free(X, Z, 0.2)) row(rows[1], model('modern_st_tree2', reg, i % 3), X, Z, low(X, Z), i, 1, 1, 1, 2);
        return;
      }
      if (i < ready) {
        const y = stand(X, Z, w2, d2, a);
        row(rows[0], k, X, Z, y, a, sx, sy, sz, s.h * sy);
        if (i % 3 === 0 && smoke.length < 2 && this.known.has(k))
          for (const [u, v, e, m] of facts(k).smoke.slice(0, 1)) {
            const C = Math.cos(a),
              D = Math.sin(a);
            smoke.push({ x: o.x + X + C * u * sx + D * e * sz, y: y + v * sy, z: o.y + Z - D * u * sx + C * e * sz, k: m, w: 0 });
          }
      } else if (i === ready) row(rows[0], model('modern_st_site', reg, 0), X, Z, low(X, Z), a, w2 / 2.8, 1 + Math.min(1.2, s.h / 12), d2 / 2.8, 2);
    });
    if (stage === 1) {
      for (const [k, X, Z, a, sx, sy, sz] of P.small) if (free(X, Z, 0.1)) row(rows[1], k, X, Z, low(X, Z), a, sx, sy, sz, 2);
      for (const [yes, X, Z, a] of [[x.r, 4, 0, 0], [x.d, 0, 4, H]]) if (yes) row(rows[0], model('modern_st_bridge', reg, 0), X, Z, low(0, 0) + 8 + Math.floor(hs(o.b, 77 + X) * 3) * 1.6, a, 1.05, 1, 1, 14); // prettier-ignore
    }
    const pack = (m, more) => ({
      rows: [...m].map(([k, r]) => [k, Float32Array.from(r)]),
      torches: [],
      cloths: [],
      glow: [],
      smoke: [],
      sails: [],
      sq,
      ...more,
    });
    this.parts.set('b' + o.b, pack(rows[0], { smoke }));
    this.parts.set('s' + o.b, pack(rows[1], { near: true })); // lamps, benches, trees of the street: only from near by
    this.street.set(
      o.b,
      { took: o.took, era: o.era, kind: o.kind, stage, near, tint: TINT[look.stone] || TINT.honey, x0: o.x - 4, y0: o.y - 4 },
      S.land,
    );
    if (was && was.ready !== undefined && ready > was.ready && S.cam?.dist < 90)
      for (const [, X, Z, a, sx, , sz, id] of P.big.slice(was.ready, ready)) {
        const s = KITS[id].size;
        (S.puffs ??= []).push({ x: o.x + X, y: low(X, Z), z: o.y + Z, w: s.w * sx, d: s.d * sz, h: Math.min(4, s.h), a, t: S.t });
      }
    this.keys.set(o.b, { key: w.key, ready, sq });
    this.street.key = '';
  }
  show(S) {
    if (!this.keys.size) return;
    const sq = S.land.squares;
    this.street.show((b) => sq[this.keys.get(b)?.sq]?.now ?? -1);
  }
}
