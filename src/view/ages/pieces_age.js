// Which model a building wears: by what it is, by its age (piece.era, 0 = medieval), its level and the region it stands in. Data first, one small drawer after it.
//   aged(q, at, h, look)  true = drawn. at = put a shape, h = lamps, smoke (pieces.js). false = the medieval picture of city.js is the right one
//   skin_of(q, look)      { id, v } the model, or null
import { late_thing } from '../late_things.js';
import { Defs } from '../../sim/defs.js';
import { KITS, model, facts } from './models_of.js';

// a building by age 1 to 7: 0 = the old picture of city.js, [a, b, c] = by level
const same = (...l) => l,
  trade = (id) => ['modern', 'future', 'space'].map((a) => `${a}_t_${id}`), // trades_5_7.js: a shop with one big sign of what it makes
  ground = (id, first) => [...Array(4).fill(first || `modern_${id}`), `modern_${id}`, `future_${id}`, `space_${id}`]; // grounds.js
export const SKINS = {
  house: [['me_home1', 'me_home2', 'me_home3'], ['gp_house1', 'gp_house2', 'gp_house4'], ['in_house1', 'in_house2', 'in_house3'], ['ww_house2', 'ww_house4', 'ww_house5'], ['modern_home2', 'modern_home1', 'modern_home3'], ['future_home2', 'future_home1', 'future_home3'], ['space_home2', 'space_home1', 'space_home3']], // prettier-ignore
  mill: same(0, 'gp_mill', 'i_mill', 'ww_mill', ...trade('mill')),
  bakery: same(0, 'g_bake', 'i_bake', 'ww_shop', ...trade('bakery')),
  woodcutter: same(0, 'g_saw', 'i_saw', 'i_saw', ...trade('woodcutter')),
  quarry: same(0, 'g_quarry', 'i_quarry', 'ww_mine', ...trade('quarry')),
  mine: same(0, 'gp_mine', 'in_mine', 'ww_mine', 'modern_mine', 'future_mine', 'space_mine'),
  market: same(0, 'g_market', 'i_market', 'ww_market', 'modern_market', 'future_market', 'space_market'),
  tavern: same(0, 'gp_inn', 'in_inn', 'ww_inn', ...trade('tavern')),
  chapel: same(0, 'gp_church', 'in_church', 'ww_church', 'modern_worship1', 'future_worship1', 'space_worship1'),
  scriptorium: same(0, 'gp_school', 'in_school', 'ww_school', ...trade('scriptorium')),
  granary: same(0, 'gp_granary', 'in_granary', 'ww_silo', ...trade('granary')),
  storehouse: same(0, 'gp_warehouse', 'in_warehouse', 'ww_warehouse', ...trade('storehouse')),
  smithy: same(0, 'g_smith', 'i_smith', 'i_smith', ...trade('smithy')),
  barracks: same(0, 'g_barracks', 'i_barracks', 'ww_barracks', 'modern_barracks', 'future_barracks', 'space_barracks'),
  stable: same(0, 'g_stable', 'i_stable', 'ww_hangar', ...trade('stable')),
  watchtower: same(0, 'g_signal', 'i_telegraph', 'modern_guardtower', 'modern_guardtower', 'future_guardtower', 'space_guardtower'),
  well: same(0, 'g_pump', 'i_water', 'i_water', ...trade('well')),
  hunter: same(0, 0, 'i_hunter', 'i_hunter', ...trade('hunter')),
  butcher: same(0, 0, 'i_butcher', 'i_butcher', ...trade('butcher')),
  smokehouse: same(0, 0, 'i_smoke', 'i_smoke', ...trade('smokehouse')),
  fisher: same(0, 0, 'i_fisher', 'i_fisher', ...trade('fisher')),
  dairy: same(0, 0, 'i_dairy', 'i_dairy', ...trade('dairy')),
  brewery: same(0, 0, 'i_brew', 'i_brew', ...trade('brewery')),
  // from here on: buildings that came with an age. One name = the same in every age after
  garden: ['me_garden', 'me_garden', 'me_garden', 'me_garden', 'modern_greenhouse', 'future_greenhouse', 'space_greenhouse'],
  workshop: ['me_workshop', 'gp_workshop', 'in_workshop', 'ww_workshop', ...trade('workshop')],
  quay: ['dock_medieval', 'dock_gunpowder', 'dock_industrial', 'dock_worldwar', 'dock_modern', 'dock_future', 'dock_space'],
  shipyard: ['yard_medieval', 'yard_gunpowder', 'yard_industrial', 'yard_worldwar', 'yard_modern', 'yard_future', 'yard_space'],
  court: ['me_court', 'gp_townhall', 'in_townhall', 'ww_townhall', 'modern_townhall', 'future_townhall', 'space_townhall'],
  shelter: ['me_shelter', 'me_shelter', 'me_shelter', 'ww_bunker', 'modern_bunker', 'future_bunker', 'space_bunker'],
  stud: ground('stud', 'me_stud'),
  depot: ['me_depot', 'gp_warehouse', 'in_warehouse', 'ww_warehouse', ...trade('depot')],
  bank: ['gp_bank', 'gp_bank', 'in_bank', 'ww_bank', 'modern_bank', 'future_bank', 'space_bank'],
  company: ['g_company'],
  powdermill: ['g_powder'],
  gunfoundry: ['gp_foundry', 'gp_foundry', 'in_foundry', 'ww_foundry', ...trade('gunfoundry')],
  bastion: ['gp_bastion'],
  observatory: ['gp_observatory'],
  nitre: ['g_nitre'],
  scrap: ['g_scrap'],
  playhouse: ['g_play'],
  coalplant: ['in_power'],
  station: ['in_station', 'in_station', 'in_station', 'ww_station', 'modern_station', 'future_station', 'space_station'],
  steelworks: ['in_foundry', 'in_foundry', 'in_foundry', 'ww_foundry', ...trade('steelworks')],
  stockhouse: ['in_bank'],
  infirmary: ['in_hospital', 'in_hospital', 'in_hospital', 'ww_hospital', 'modern_hospital', 'future_hospital', 'space_hospital'],
  telegraph_office: ['i_wire'],
  redoubt: ['in_battery'],
  firehouse: ['i_fire'],
  kiln: ['i_kiln'],
  airfield: ground('field', 'modern_field4'),
  refinery: ground('refinery'),
  oilplant: ['ww_power'],
  tankworks: ['ww_factory'],
  bunker: ['ww_gun_bunker'],
  aaguns: ['ww_flak'],
  radar: ground('radar'),
  coal_oil: ['in_gasworks'],
  broadcast: ['ww_great_tower'],
  airport: ['modern_airport', 'modern_airport', 'modern_airport', 'modern_airport', 'modern_airport', 'future_airport', 'space_airport'],
  reactor: ['modern_nuclear'],
  chipworks: ['modern_lab'],
  silo: ['modern_silo', 'modern_silo', 'modern_silo', 'modern_silo', 'modern_silo', 'future_silo', 'space_silo'],
  shield: ['modern_airdefence'],
  stadium: ground('stadium'),
  hightech: ['modern_university'],
  wind: ground('wind'),
  recycle: ['modern_containers'],
  fusion: ['future_fusion'],
  robotworks: ['future_factory'],
  drone_nest: ['future_radar'],
  mindlab: ['future_lab'],
  cyberhall: ['future_office1'],
  weather_mast: ['future_guardtower'],
  launchpad: ['space_launchpad'],
  seawater: ['future_foodplant'],
  spire: ['space_home4'],
  skydock: ['space_airport'],
  seawell: ['space_mine'],
  skylance: ['space_airdefence'],
  citydome: ['space_dome'],
  dropbase: ['space_base'],
  academy2: ['space_university'],
};
// Great works and huge projects wear these until their own pictures (wonders.js, great_1_4.js, great_5_7.js) know them
export const GREAT = {
  great_bell: 'gp_great_dome',
  exchange: 'gp_great_foundry',
  sunpalace: 'gp_university',
  arsenal: 'gp_great_foundry',
  gardens: 'me_garden',
  irontower: 'in_great_terminus',
  crystal: 'in_great_glass',
  grandline: 'in_great_terminus',
  museum: 'in_university',
  engine: 'in_power',
  dam: 'ww_great_dam',
  unknown: 'ww_church',
  skyscraper: 'modern_office3',
  aeroworks: 'ww_great_airship',
  valley: 'modern_nuclear',
  opera: 'modern_opera',
  worldhall: 'modern_needle',
  ring: 'modern_radar',
  span: 'modern_grid',
  mindnet: 'modern_lab',
  ark: 'future_greenhouse',
  skygarden: 'future_garden',
  oracle: 'future_worship2',
  guardian: 'space_airdefence',
  halo: 'future_halo',
  memory: 'space_orrery',
  starport: 'space_launchcity',
  sunmirror: 'space_solar',
  colony: 'space_colonyship',
};
// buildings of an age stand in the look of that age at least
const own_era = (q) => Math.max(q.era || 0, (Defs.HOUSE[q.sub]?.age || 1) - 1);
export function skin_of(q, look) {
  if (GREAT[q.sub]) return { id: GREAT[q.sub], v: 0, k: 3 };
  const row = SKINS[q.sub];
  if (!row || (look && !look.region && !own_era(q) && q.sub === 'house')) return null; // the old valley keeps its old houses
  const e = Math.min(6, own_era(q));
  let id = row[Math.min(e, row.length - 1)];
  if (Array.isArray(id)) id = id[Math.max(0, Math.min(2, (q.level || 1) - 1))];
  if (!id) return null;
  const n = ((q.lot || Math.floor((q.p.x * 7 + q.p.y * 13) * 2)) % 3 + 3) % 3; // prettier-ignore
  return { id, v: KITS[id].kind === 'house' ? n : 0 };
}
// ---- houses that touch become a row. The first four ages have a shape for each place in it (id_mid, id_endl, id_endr, id_corner), later houses have straight sides.
//   row_house({ era, level, region, lot, l, r, corner }) -> { name, k }: the shape (kit.js shape(name), KitSet.add) and its size on a plot of 3 x 3; front +z.
//   l, r = the same house stands against the left or the right side; corner = the row turns, its streets are at +z and +x
export function row_house({ era = 0, level = 1, region, lot = 0, l, r, corner }) {
  const s = SKINS.house[Math.max(0, Math.min(6, era))][Math.max(0, Math.min(2, level - 1))],
    kind = corner && KITS[s + '_corner'] ? '_corner' : l && r ? '_mid' : r ? '_endl' : l ? '_endr' : '',
    id = KITS[s + kind] ? s + kind : s;
  return { name: model(id, { region }, ((lot % 3) + 3) % 3), k: 3 / KITS[id].size.w };
}
// who stands against whom: rows_of(world, pieces) -> Map(piece id -> 1 left + 2 right), made once for each change of the world
const NEXT = new WeakMap();
export function rows_of(w) {
  let o = NEXT.get(w);
  if (o?.rev === w.rev) return o.m;
  o = { rev: w.rev, m: new Map() };
  NEXT.set(w, o);
  const at = new Map(),
    key = (x, y) => Math.round(x) * 8192 + Math.round(y);
  for (const q of w.pieces.values()) if (q.sub === 'house' && !q.dead && !q.building) at.set(key(q.p.x, q.p.y), q);
  for (const q of at.values()) {
    const c = Math.cos(q.angle),
      s = Math.sin(q.angle);
    let n = 0;
    for (const u of [-1, 1]) {
      const x = q.p.x + u * q.w * c,
        y = q.p.y - u * q.w * s;
      find: for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const e = at.get(key(x + i, y + j));
          if (!e || e === q || (e.era || 0) !== (q.era || 0) || (e.level || 1) !== (q.level || 1) || Math.hypot(e.p.x - x, e.p.y - y) > 0.3) continue;
          if (Math.cos(e.angle - q.angle) < 0.995) continue;
          n += u < 0 ? 1 : 2;
          break find;
        }
    }
    if (n) o.m.set(q.id, n);
  }
  return o.m;
}
export function aged(q, at, h, look, row = 0) {
  const s = skin_of(q, look);
  if (!s) return false;
  if (row && q.sub === 'house') {
    const kind = row > 2 ? '_mid' : row > 1 ? '_endl' : '_endr';
    if (KITS[s.id + kind]) s.id += kind;
    s.k = 9;
  }
  const { id, v } = s,
    { w, d } = KITS[id].size,
    shore = /^(dock|yard)_/.test(id),
    // a model is made for a ground of its own: a little larger or smaller, never pulled out of shape
    k = shore ? Math.min(1, q.w / w) : s.k === 9 ? q.w / w : Math.min(s.k || 1.25, q.w / w, q.d / d),
    z = shore ? q.d / 2 - 1.6 * k : 0,
    name = model(id, look, v);
  at(name, 0, 0, z, 0, k, k, k);
  const f = facts(name);
  for (const [x, y, Z, n] of f.lights) h.lamp(x * k, y * k, Z * k + z, n);
  for (const t of f.turn) h.sails.push([t.at[0] * k, t.at[1] * k, t.at[2] * k + z, t.k, k, t]);
  for (const [x, y, Z, n] of f.smoke) h.smoke.push([x * k, y * k, Z * k + z, n]);
  return true;
}

// Fields stay fields; the shed at their corner is of its age. fields(q, at, look) = the same `at` with other barns
const BARN = ['', 'g_barn', 'i_barn', 'i_barn', 'm_barn', 'f_barn', 'f_barn'],
  SHEDS = new Set(['p_shed', 'c_shelter']),
  BIG = new Set(['c_farm2', 'c_farm3a', 'c_farm3b']),
  OX = new Set(['c_wagon', 'c_haywagon']);
export const fields = (q, at, look) => {
  const id = BARN[Math.min(6, q.era || 0)];
  if (!id) return at;
  const e = Math.min(6, q.era || 0);
  let n = 0;
  return (k, x, y, z, r = 0, ...more) => {
    if (SHEDS.has(k)) return at(model(id, look, 0), x, 0, z, r);
    if (e > 1 && BIG.has(k)) return at(model(id, look, 0), x, 0, z, r, 1.45, 1.45, 1.45); // the large farm too
    if (e > 2 && k === 'c_plough') return;
    const t = late_thing(OX.has(k) ? 'p_cart' : k, e, 2 * n++, look);
    if (t) at(OX.has(k) && t === 'p_cart' ? k : t, x, y, z, r, ...(t === k || OX.has(k) ? more : []));
  };
};
