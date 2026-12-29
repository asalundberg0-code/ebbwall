// Painted districts and what a city is for (docs/full/world.md 6.4 and 6.7). The land has a fixed grid of blocks of 8 x 8 tiles; the player picks
// a kind and drags over blocks, the blocks build themselves. The outer ring of a block is street, the inner 6 x 6 are lots.
// c.districts = [{ id, place, kind, makes, born, run, blocks: [b], fill: [0..1], era: [0..6], took: [16 hex letters], up: [0|1], at: [when painted] }]
//   took = which of its 64 tiles the block has ('' = all): that hangs on what stood there on the day it was painted, so it is kept
//   up   = the lots have been built on once: from then on they are houses (fill from RISE on) or rubble (below)
//   run  = how well its works go, 0 and up: hands, power, neighbours, inventions. goods.js multiplies steel, chips and comforts by it
// On a place: pl.role, pl.no_paint (blocks you cleared by hand), pl.paint_at (when it was last built here), pl.role_at, pl.renew_b (share of the next new block)
// The ground follows from the list: lay_blocks() writes it after a load. No block is a piece, so none costs a search.
import { n_many } from './leaf.js';
import { Defs } from './defs.js';
import { ERA, AGE_K } from './eras.js';
import { G } from './world.js';
import { stands, jobs_of } from './city.js';
import { busy, era_of, TIERS, tier_of } from './upgrade.js';
import { fx, opened, needs_text } from './ages.js';
import { COMFORTS } from './goods_table.js';
import { work_share } from './research.js';
import { at_war } from './power/wars.js';
import { mode_of } from './council/jobs.js';
import { on_slot, part_of } from './slots.js'; // the council's gate only by part_of: importing it closes a circle while loading
import { add_news } from './news.js';
import { perk } from './power/kingdoms.js';

const C = Defs.CITY,
  SIDE = 8,
  RISE = 0.25, // from here on there are houses on the lots
  LEAST = 20, // free lots a block must have
  TURN = 110, // blocks looked at in one turn
  ALL = 'ffffffffffffffff',
  TIGHT = 'Too little room here.';
const no = (why) => ({ ok: false, why, cost: {}, rows: [] }),
  r4 = (x) => Math.round(x * 1e4) / 1e4,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  blocks_ = (n) => `${n} ${n === 1 ? 'block' : 'blocks'}`;

// ---------------------------------------------------------------- tables
// price: of one block in the first age. jobs: hands of a full block. hands: it is built only while hands are free. look: names by era
export const BLOCKS = {
  homes: {
    name: 'Homes',
    does: 'Homes for many people.',
    price: { stone: 20, wood: 30, gold: 10 },
    jobs: 4,
    look: ['', 'Rows', 'Row houses', 'Apartments', 'Slabs', 'Green towers', 'Spires'],
  },
  works: {
    name: 'Works',
    does: 'Makes what you choose.',
    price: { stone: 30, wood: 20, iron: 6, gold: 20 },
    jobs: 40,
    hands: true,
    look: ['', 'Workshops', 'Chimneys', 'Halls', 'Boxes', 'Glass halls', 'Fabs'],
  },
  market: {
    name: 'Market',
    does: 'Gold, more with many homes nearby.',
    price: { stone: 20, wood: 25, gold: 25 },
    jobs: 30,
    hands: true,
    look: ['', 'Shops', 'Arcades', 'Stores', 'Offices', 'Towers', 'Towers'],
  },
  learning: {
    name: 'Learning',
    does: 'Learning, more beside a garden.',
    price: { stone: 35, wood: 20, gold: 30 },
    jobs: 20,
    hands: true,
    look: ['', 'Colleges', 'Institutes', 'Labs', 'Campus', 'Domes', 'Domes'],
  },
  green: {
    name: 'Gardens',
    does: 'Good mood and clean air.',
    price: { stone: 5, wood: 10, gold: 10 },
    jobs: 2,
    look: ['', 'Gardens', 'Parks', 'Parks', 'Parks', 'Forests', 'Sky gardens'],
  },
  port: {
    name: 'Port',
    does: 'More sea trade, ships are built faster. It must touch the sea.',
    price: { stone: 30, wood: 40, gold: 20 },
    jobs: 24,
    hands: true,
    look: ['', 'Wharves', 'Docks', 'Cranes', 'Containers', 'Auto cranes', 'Pads'],
  },
  fort: {
    name: 'Fort',
    does: 'Beds for 14 soldiers, guns on the roof.',
    price: { stone: 45, wood: 10, iron: 8, gold: 20 },
    jobs: 6,
    look: ['', 'Batteries', 'Barracks', 'Bunkers', 'Base', 'Shield posts', 'Shield posts'],
  },
};
// What a works district can make. needs: one of these must be open
export const MAKES = {
  build: { name: 'Wood and stone', needs: ['works'] },
  arms: { name: 'Arms: soldiers are ready sooner', needs: ['works'] },
  comfort: { name: 'Things for the shops', needs: Object.keys(COMFORTS).filter((k) => COMFORTS[k].from === 'works') },
  steel: { name: 'Steel', needs: ['steelworks'] },
  chips: { name: 'Chips', needs: ['chipworks'] },
};
// What a city is for. aims: of ten blocks. work: what idle hands are given first
export const ROLES = {
  grow: { name: 'Grow', does: 'Many homes and gardens.', aims: { homes: 5, green: 2, market: 2, learning: 1 }, work: 'market' },
  feed: { name: 'Feed', does: 'New farms first. Never builds on rich ground.', aims: { homes: 3, green: 1 }, work: '' },
  make: { name: 'Make', does: 'Works, away from the homes.', aims: { works: 5, homes: 3, green: 1, market: 1 }, work: 'works' },
  trade: { name: 'Trade', does: 'Markets and a port.', aims: { market: 4, homes: 3, port: 2, green: 1 }, work: 'market' },
  learn: { name: 'Learn', does: 'Schools beside gardens.', aims: { learning: 4, homes: 3, green: 2, market: 1 }, work: 'learning' },
  fort: { name: 'Guard', does: 'Beds, weapons, and keeps everything inside its walls in war.', aims: { fort: 3, homes: 4, works: 2, green: 1 }, work: 'works' },
};
const GIVES = {
  build: 14, // wood, and as much stone
  gold: 9,
  shop: 0.06, // gold from each person who lives near
  shops: 3, // so many market blocks can live from one person
  learn: 6,
  mood: 0.6,
  mood_most: 9,
  smog: 1.5,
  smog_most: 10,
  beds: 14,
  drill: 0.04,
  port: 0.08,
  dock: 0.1,
};
const FAR = { smog: 12, shop: 24 }; // tiles between the edges of two blocks

// ---------------------------------------------------------------- the grid
const wide = (land) => land.N / SIDE,
  col = (land, b) => b % wide(land),
  row = (land, b) => Math.floor(b / wide(land));
export const block_at = (land, p) => Math.floor((p.y + land.HALF) / SIDE) * wide(land) + Math.floor((p.x + land.HALF) / SIDE);
export const block_mid = (land, b) => ({ x: col(land, b) * SIDE + SIDE / 2 - land.HALF, y: row(land, b) * SIDE + SIDE / 2 - land.HALF });
const tile_of = (land, b, k) => (row(land, b) * SIDE + (k >> 3)) * land.N + col(land, b) * SIDE + (k & 7);
const is_lot = (k) => (k & 7) > 0 && (k & 7) < 7 && k >> 3 > 0 && k >> 3 < 7;
const has_tile = (took, k) => !took || (parseInt(took[k >> 2], 16) >> (k & 3)) & 1;
const letters = (bits) => {
  let s = '';
  for (let i = 0; i < 64; i += 4) s += (bits[i] | (bits[i + 1] << 1) | (bits[i + 2] << 2) | (bits[i + 3] << 3)).toString(16);
  return s === ALL ? '' : s;
};
// tiles between the edges of two blocks that lie b - a apart
const gap = (land, a, b) => Math.max(0, Math.hypot(col(land, a) - col(land, b), row(land, a) - row(land, b)) - 1) * SIDE;
const touch = (land, a, b) => a !== b && Math.abs(col(land, a) - col(land, b)) < 2 && Math.abs(row(land, a) - row(land, b)) < 2;

// Which tiles a block would get: { took, lots, why }. A lot has free walkable ground on all sides, so nobody is ever shut in by it.
// gone: ids of old houses that would be pulled down first
function room_in(c, pl, b, gone = null) {
  const w = c.land,
    n = wide(w),
    i = col(w, b),
    j = row(w, b);
  if (!Number.isInteger(b) || b < 0 || b >= n * n || !i || !j || i === n - 1 || j === n - 1) return { why: 'Too close to the edge of the land.' };
  const x0 = i * SIDE - w.HALF,
    y0 = j * SIDE - w.HALF,
    full = new Set();
  for (const q of w._around(x0 - 1, y0 - 1, x0 + SIDE + 1, y0 + SIDE + 1)) if (!gone?.has(q.id)) for (const t of q.tiles()) full.add(t);
  const bits = new Array(64).fill(0);
  let lots = 0,
    theirs = 0,
    lo = Infinity,
    hi = -Infinity;
  for (let k = 0; k < 64; k++) {
    const t = tile_of(w, b, k),
      g = w.ground[t];
    if (w.zone(t) !== pl.id) {
      theirs++;
      continue;
    }
    if (full.has(t) || (g !== G.GRASS && g !== G.DIRT) || w.square?.has(t)) continue;
    if (is_lot(k)) {
      let shut = false;
      for (const o of [-w.N - 1, -w.N, -w.N + 1, -1, 1, w.N - 1, w.N, w.N + 1])
        if (full.has(t + o) || !(Defs.SPEED[w.ground[t + o]][0] > 0)) shut = true;
      if (shut) continue;
      lots++;
      const h = w.hmap[((t / w.N) | 0) * (w.N + 1) + (t % w.N)];
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
    bits[k] = 1;
  }
  const why =
    theirs > 32 ? `This is not the land of ${pl.name}.` : lots < LEAST ? TIGHT : hi - lo > 4 ? 'The hill is too steep here.' : '';
  return { why, lots, took: letters(bits) };
}
// The buildings of the first age that stand in the way on these blocks
function old_on(c, pl, blocks) {
  const w = c.land,
    out = new Set();
  for (const b of blocks) {
    const x0 = col(w, b) * SIDE - w.HALF,
      y0 = row(w, b) * SIDE - w.HALF;
    for (const q of w._around(x0, y0, x0 + SIDE, y0 + SIDE))
      if (q.place === pl.id && q.kind === 'house' && !q.job && Defs.HOUSE[q.sub] && (Defs.HOUSE[q.sub].age || 1) < 2 && !out.has(q.id))
        // with the edge around it: a lot needs free ground on all sides
        for (const t of q.tiles()) {
          const x = (t % w.N) - w.HALF - x0,
            y = Math.floor(t / w.N) - w.HALF - y0;
          if (x >= -1 && y >= -1 && x <= SIDE && y <= SIDE) {
            out.add(q.id);
            break;
          }
        }
  }
  return out;
}
// Where this kind could be painted now, the nearest to p first; 'old' = only if old homes go. For the marks of the brush (paint.js)
export function room_near(c, pl, kind, p, most = 150) {
  const w = c.land,
    n = wide(w),
    m = block_at(w, p),
    out = [];
  for (let r = 0; r < 16 && out.length < most; r++)
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r || out.length >= most) continue;
        const x = col(w, m) + i,
          b = m + j * n + i;
        if (x < 1 || x > n - 2 || b < n || b >= n * (n - 1) || at(c, b) || far_off(w, pl, b) > reach_of(pl)) continue;
        if (kind === 'port' && !by_sea(w, b)) continue;
        const why = room_in(c, pl, b).why;
        if (!why) out.push({ b, old: 0 });
        else if (why === TIGHT) {
          const O = old_on(c, pl, [b]);
          if (O.size && !room_in(c, pl, b, O).why) out.push({ b, old: 1 });
        }
      }
  return out;
}
function by_sea(land, b) {
  const x = col(land, b) * SIDE,
    y = row(land, b) * SIDE;
  for (let j = Math.max(0, y - 2); j < Math.min(land.N, y + SIDE + 2); j++)
    for (let i = Math.max(0, x - 2); i < Math.min(land.N, x + SIDE + 2); i++) if (land.ground[j * land.N + i] === G.SEA) return true;
  return false;
}
function by_rail(land, b) {
  const x = col(land, b) * SIDE,
    y = row(land, b) * SIDE;
  for (let j = Math.max(0, y - 2); j < Math.min(land.N, y + SIDE + 2); j++)
    for (let i = Math.max(0, x - 2); i < Math.min(land.N, x + SIDE + 2); i++) if (land.ground[j * land.N + i] === G.RAIL) return true;
  return false;
}

// ---------------------------------------------------------------- ground
const lots_kind = (D, i) => (!D.up[i] ? -1 : D.fill[i] >= RISE ? G.BLOCK : G.FILLED);
function tiles_of(land, D, i, out, streets = true, lots = true, gone = false) {
  for (let k = 0; k < 64; k++) {
    if (!has_tile(D.took[i], k)) continue;
    const lot = is_lot(k);
    if (lot ? lots : streets) out.push(tile_of(land, D.blocks[i], k), gone ? -1 : lot ? lots_kind(D, i) : G.PAVED);
  }
  return out;
}
function put(c, list) {
  if (!list.length) return;
  const out = c.land.lay('block', list);
  if (out.length) c.land._nav?.patch?.(out);
}
// Trees on these tiles go. Not after a load: the save knows the trees.
function fell(c, list) {
  const w = c.land,
    L = new Set();
  for (let i = 0; i < list.length; i += 2)
    if (list[i + 1] >= 0)
      for (const id of w._treeTiles?.get(list[i]) || []) {
        const q = w.spots[id];
        if (q.g >= 25) L.add(q);
      }
  if (L.size) w._cut_down([...L]);
  return L.size > 0;
}
// The finder of blocks lies on the land, because a fight knows only the land.
function index(c) {
  const M = (c.land._blocks = new Map());
  for (const D of c.districts || []) D.blocks.forEach((b, i) => M.set(b, [D, i]));
  bump(c);
}
const bump = (c) => (c._blocks = { rev: (c._blocks?.rev || 0) + 1, sum: new Map() });
export const block_rev = (c) => c._blocks?.rev || 0; // another number when any block looks different
export function lay_blocks(c) {
  const list = [];
  for (const D of c.districts || []) for (let i = 0; i < D.blocks.length; i++) tiles_of(c.land, D, i, list);
  if (list.length) c.land.lay('block', list);
  index(c);
}
// `tiles` of towns.js: two hex letters a row, the left tile in the lowest bit -> took
const took_of = (tiles) => {
  let s = '';
  for (let i = 0; i < 16; i += 2) s += tiles[i + 1] + tiles[i];
  return s;
};
// the tiles that are in both, null when no lot is left
function both(a, b) {
  const bits = [];
  for (let k = 0; k < 64; k++) bits.push(has_tile(a, k) && has_tile(b, k) ? 1 : 0);
  return bits.some((x, k) => x && is_lot(k)) ? letters(bits) : null;
}
// One block of towns.js { b, kind, makes, era, tiles } on the land, into the district of its kind. false = no room is left there.
function set_block(c, pl, x, fill, list) {
  const now = at(c, x.b) ? {} : room_in(c, pl, x.b),
    took = now.took === undefined ? null : both(took_of(x.tiles), now.took);
  if (took === null) return false;
  let D = c.districts.find((q) => q.place === pl.id && q.kind === x.kind && q.makes === x.makes);
  if (!D) {
    D = {
      ...{ id: 1 + c.districts.reduce((m, q) => Math.max(m, q.id), 0), place: pl.id, kind: x.kind, makes: x.makes, born: Math.round(c.t), run: 0 },
      ...{ blocks: [], fill: [], era: [], took: [], up: [], at: [] },
    };
    c.districts.push(D);
  }
  const i = D.blocks.push(x.b) - 1;
  D.fill.push(fill);
  D.era.push(x.era);
  D.took.push(took);
  D.up.push(fill >= RISE ? 1 : 0);
  D.at.push(-UNDO); // old already
  tiles_of(c.land, D, i, list);
  return true;
}
// The blocks of a town that has become real wait in pl.to_lay and come onto the land n at a time; before a storm all at once.
// Its trees go first, in a step of their own: that looks through all trees of the land once.
const LAY = 3;
export function lay_town(c, pl, n = LAY) {
  if (!pl.to_lay) return;
  const list = [],
    under = [];
  for (const x of pl.to_lay) {
    const took = took_of(x.tiles);
    for (let k = 0; k < 64; k++) if (has_tile(took, k)) under.push(tile_of(c.land, x.b, k), 0);
  }
  if (fell(c, under) && n === LAY) return;
  for (const x of pl.to_lay.splice(0, n)) set_block(c, pl, x, x.fill, list);
  if (!pl.to_lay.length) delete pl.to_lay;
  put(c, list);
  index(c);
}
const at = (c, b) => c.land._blocks?.get(b);
const mine_ = (c, pl) => (c.districts || []).filter((D) => D.place === pl.id);
const count = (L) => L.reduce((n, D) => n + D.blocks.length, 0);

// ---------------------------------------------------------------- what they give
// list: [{ b, kind, makes, era, f }]. All sums of a place in one go, with every hand at work. bonus: block -> its neighbours' share
function add_up(c, pl, list) {
  const w = c.land,
    s = stands(c, pl),
    old = C.keep_room + s.rooms, // who does not live in a block lives in the middle
    by = (k) => list.filter((x) => x.kind === k),
    homes = by('homes'),
    works = by('works'),
    market = by('market'),
    green = by('green'),
    ports = by('port'),
    o = { n: {}, makes: {}, jobs: 0, rooms: 0, build: 0, gold: 0, shop: 0, learn: 0, green: 0, smog: 0, beds: 0, bonus: new Map() };
  for (const x of list) {
    o.n[x.kind] = (o.n[x.kind] || 0) + x.f;
    o.jobs += BLOCKS[x.kind].jobs * x.f;
  }
  for (const x of homes) o.rooms += ERA.block[x.era] * x.f;
  for (const x of works) {
    const near = ports.some((q) => q.f && touch(w, q.b, x.b)) || by_rail(w, x.b),
      more = near ? 1.2 : 1;
    o.bonus.set(x.b, more);
    o.makes[x.makes] = (o.makes[x.makes] || 0) + x.f;
    if (x.makes === 'build') o.build += GIVES.build * x.f * ERA.rate[x.era] * more;
    if (x.era >= 2 && x.era <= 4 && homes.some((q) => q.f && gap(w, q.b, x.b) <= FAR.smog)) o.smog += GIVES.smog * x.f;
  }
  for (const x of market) o.gold += GIVES.gold * x.f * ERA.cost[x.era] * (homes.some((q) => q.f && touch(w, q.b, x.b)) ? 1.15 : 1);
  if (market.length) {
    const all = old + o.rooms,
      mid = block_at(w, pl.p),
      shops = (b) =>
        Math.min(
          GIVES.shops,
          market.reduce((n, q) => n + (gap(w, q.b, b) <= FAR.shop ? q.f : 0), 0),
        );
    o.shop = shops(mid) * (old / all);
    for (const x of homes) if (x.f) o.shop += (shops(x.b) * ERA.block[x.era] * x.f) / all;
  }
  for (const x of by('learning')) o.learn += GIVES.learn * x.f * ERA.learn[x.era] * (green.some((q) => q.f && touch(w, q.b, x.b)) ? 1.15 : 1);
  o.green = Math.min(GIVES.mood_most, GIVES.mood * (o.n.green || 0));
  o.smog = Math.min(GIVES.smog_most, Math.max(0, o.smog - (o.n.green || 0)));
  o.beds = Math.floor(GIVES.beds * (o.n.fort || 0));
  return o;
}
const works_now = (D, i) => (D.up[i] && D.fill[i] >= RISE ? D.fill[i] : 0);
const list_of = (L, full = false) =>
  L.flatMap((D) => D.blocks.map((b, i) => ({ b, kind: D.kind, makes: D.makes, era: D.era[i], f: full ? 1 : works_now(D, i) })));
// Kept until a block, a building or the ground changes (rooms: a preview asks with other houses). null when there is nothing painted here.
export function block_sums(c, pl) {
  if (!c.full || !c.districts?.length) return null;
  const M = (c._blocks || bump(c), c._blocks.sum),
    key = `${c.land.plan_rev}/${c.land.ground_rev}/${stands(c, pl).rooms}`,
    was = M.get(pl.id);
  if (was && was.key === key) return was.o;
  const L = mine_(c, pl),
    o = L.length ? add_up(c, pl, list_of(L)) : null;
  M.set(pl.id, { key, o });
  return o;
}
const more_of = (c, kind) => 1 + (fx(c, `rate.${kind}`) + fx(c, 'rate.all')) / 100;
const power_of = (pl) => pl.power?.part ?? 1; // worldsum.js

// The parts of the city sums, called by worldsum.js. hands = who works in the blocks, out of `left` that nobody else needs.
export function block_hands(c, pl, left) {
  const o = pl.owner === 'you' && block_sums(c, pl);
  return o ? clamp(Math.round(o.jobs), 0, Math.max(0, Math.floor(left))) : 0;
}
const staff = (o, hands) => (o.jobs > 0.5 ? Math.min(1, hands / o.jobs) : 1);
export function block_flow(c, pl, x, R, note) {
  const f = {},
    o = pl.owner === 'you' && block_sums(c, pl);
  if (!o) return f;
  const k = staff(o, x.hands || 0) * x.out;
  const give = (g, n, text) => {
    if (!n) return;
    f[g] = (f[g] || 0) + n;
    note(R, g, text, n);
  };
  const build = o.build * k * more_of(c, 'works') * power_of(pl);
  give('wood', build, 'Works districts');
  give('stone', build * perk(c, pl.owner, 'mine'), 'Works districts');
  const m = k * more_of(c, 'market') * perk(c, pl.owner, 'trade');
  give('gold', o.gold * m, 'Market districts');
  give('gold', o.shop * pl.people * GIVES.shop * m, 'People who live near them buy there');
  return f;
}
export function block_mood(c, pl) {
  const o = pl.owner === 'you' && block_sums(c, pl),
    out = [];
  if (o?.green) out.push({ text: 'Gardens and parks', n: o.green });
  if (o?.smog) out.push({ text: 'Smoke of the works over the homes', n: -o.smog });
  return out;
}
// The blocks of a king are only how his city looks: they give him nothing.
const yours = (c, pl) => (pl.owner === 'you' ? block_sums(c, pl) : null);
export const block_rooms = (c, pl) => Math.floor(yours(c, pl)?.rooms || 0);
export const block_beds = (c, pl) => yours(c, pl)?.beds || 0;
export const block_drill = (c, pl) => 1 + Math.min(1, GIVES.drill * (yours(c, pl)?.makes.arms || 0));
// for fleets and sea trade: shares on top, 0.08 = 8% more
export function block_port(c, pl) {
  const n = (yours(c, pl)?.n.port || 0) * more_of(c, 'port');
  return { trade: n * GIVES.port, ships: n * GIVES.dock };
}
export function block_learn(c, put_row) {
  if (!c.districts?.length) return 0;
  for (const pl of c._list()) {
    const o = pl.owner === 'you' && pl.kind !== 'site' && block_sums(c, pl);
    if (o?.learn)
      put_row(`Learning districts of ${pl.name}`, o.learn * staff(o, hands_now(c, pl).blocks) * (pl.siege ? 0.5 : 1) * more_of(c, 'learning'), pl.id);
  }
  return 0;
}
const hands_now = (c, pl) => jobs_of(c, pl, stands(c, pl));

// ---------------------------------------------------------------- prices
const GOODS = ['stone', 'wood', 'iron', 'gold'];
function price_of(c, kind, era, by, share = 1) {
  const p = BLOCKS[kind].price,
    k = share * Math.max(0.1, 1 + fx(c, 'price.build', by) / 100),
    o = {};
  for (const g of GOODS) if (p[g]) o[g] = Math.ceil(p[g] * (g === 'gold' ? ERA.cost : ERA.mat)[era] * k);
  if (by === 'you') return o;
  let gold = o.gold; // a king pays all in gold, at the price of the market
  for (const g in o) if (g !== 'gold') gold += o[g] * (C.price[g]?.[0] || 1);
  return { gold: Math.ceil(gold) };
}
const store_of = (c, pl) => (pl.owner === 'you' ? pl.store : c.lords.get(pl.owner));
const text_price = (o) =>
  GOODS.filter((g) => o[g])
    .map((g) => `${o[g]} ${g}`)
    .join(', ');

// ---------------------------------------------------------------- limits
export function block_limit(pl) {
  const t = Math.max(tier_of(pl), pl.tier_top || 0);
  return pl.kind === 'site' ? 0 : TIERS[t].blocks;
}
const reach_of = (pl) => 40 + 8 * Math.max(tier_of(pl), pl.tier_top || 0);
const far_off = (land, pl, b) => {
  const m = block_mid(land, b);
  return Math.hypot(m.x - pl.p.x, m.y - pl.p.y);
};
const city_from = () => TIERS.find((t) => t.blocks).from;
// What brings this place to a city of 300, the most pressing thing first: { text, go } and a city of yours that is one already, or null.
// always: also for a castle that may have blocks before it has 300 people
export function to_city(c, pl, always = false) {
  if ((block_limit(pl) && !always) || pl.kind === 'site') return null;
  const free = Math.floor(pl.room - pl.people),
    beds = Math.ceil(city_from() - pl.room),
    big = c.mine().filter((q) => block_limit(q)).sort((a, b) => b.people - a.people || (a.id < b.id ? -1 : 1))[0] || null,
    x = pl.siege
      ? { text: 'Nobody comes while enemies stand around it.' }
      : pl.hungry > 0.05 || pl.food_days < 1
        ? { text: 'Nobody new comes while food is short. Build farms.', go: 'build:food' }
        : pl.mood <= 40
          ? { text: `Nobody new comes at a mood of ${Math.round(pl.mood)}. It takes more than 40.` }
          : beds > 0
            ? { text: `${free < 5 ? 'Every bed is taken. ' : ''}It has beds for ${Math.floor(pl.room)}: build homes for ${beds} more, and people come by themselves.`, go: 'build:homes' }
            : { text: 'There are beds enough: people come by themselves, faster in a good mood.' };
  return { ...x, need: city_from(), have: Math.floor(pl.people), big };
}
// '' = this kind may be painted here now
function shut(c, pl, by, kind, makes) {
  if (pl.kind === 'site') return 'Nobody lives here. Districts belong in a city.';
  if (!era_of(c, by)) return 'Districts come with the next age.';
  const miss = needs_text(c, kind, by);
  if (miss) return miss;
  if (kind === 'works') {
    const M = Object.hasOwn(MAKES, makes || '') && MAKES[makes];
    if (!M) return 'Choose what the works should make.';
    if (!M.needs.some((k) => opened(c, k, by))) return needs_text(c, M.needs[0], by);
  }
  if (!block_limit(pl)) return `Districts need a city of ${city_from()} people. ${pl.name} has ${Math.floor(pl.people)}.`;
  if (busy(c, pl)) return 'Wait until the siege is over.';
  return '';
}

// ---------------------------------------------------------------- orders
const ROWS = [
  ['rooms', 'Homes for people'],
  ['jobs', 'Work for people'],
  ['build', 'Wood and stone a day, each'],
  ['gold', 'Gold a day'],
  ['learn', 'Learning a day'],
  ['mood', 'Mood'],
  ['beds', 'Beds for soldiers'],
];
const seen = (o, pl) => ({ ...o, gold: o.gold + o.shop * pl.people * GIVES.shop, mood: o.green - o.smog });
function paint(c, pl, by, kind, makes, cmd, D = null) {
  const why = shut(c, pl, by, kind, makes);
  if (why) return no(why);
  const era = era_of(c, by),
    asked = [...new Set(D ? cmd.add : cmd.blocks)];
  if (!asked.length || asked.length > TURN || !asked.every(Number.isInteger)) return no('Drag over the ground you want.');
  const L = mine_(c, pl),
    free = block_limit(pl) - count(L),
    next = TIERS.find((t) => t.blocks > block_limit(pl));
  // blocks of another kind stand there: would it go in their place?
  const offer = () => {
    const way = !cmd.turn && !cmd.old && by === 'you' && asked.some((b) => other(c, pl, b, kind, makes)) && paint(c, pl, by, kind, makes, { ...cmd, turn: 1 }, D);
    return way?.ok ? { old: { n: way.detail.turned, blocks: way.detail.n, list: way.detail.blocks, cost: way.cost, why: way.why, turn: 1 } } : null;
  };
  if (free <= 0 && !cmd.turn) {
    const more = offer();
    if (more) return { ...no(`${pl.name} has all its ${blocks_(block_limit(pl))}.`), detail: { rows: [], n: 0, blocks: [], bad: asked.map((b) => ({ b, why: '' })), ...more } };
  }
  if (free <= 0 && !asked.some((b) => cmd.turn && other(c, pl, b, kind, makes)))
    return no(`${pl.name} has all its ${blocks_(block_limit(pl))}.${next ? ` With ${n_many(next.from, 'person', 'people')} there is room for ${next.blocks}.` : ''}`);
  const S = store_of(c, pl),
    one = price_of(c, kind, era, by),
    bad = [],
    good = [],
    old = cmd.old ? old_on(c, pl, asked) : null; // the old homes there go first
  if (cmd.old && !old.size) return no('No old buildings stand here.');
  for (const b of asked) {
    const was = cmd.turn && other(c, pl, b, kind, makes);
    if (was && (kind !== 'port' || by_sea(c.land, b))) good.push({ b, took: was[0].took[was[1]], from: was[0] });
    else if (at(c, b)) bad.push({ b, why: 'There is a district here already.' });
    else if (good.filter((x) => !x.from).length >= free) bad.push({ b, why: `Room for ${blocks_(free)} more, not for all of these.` });
    else if (far_off(c.land, pl, b) > reach_of(pl)) bad.push({ b, why: `Too far from the middle of ${pl.name}.` });
    else {
      const r = room_in(c, pl, b, old),
        w = r.why || (kind === 'port' && !by_sea(c.land, b) ? 'A port must touch the sea.' : '');
      if (w) bad.push({ b, why: w });
      else good.push({ b, took: r.took });
    }
  }
  if (!good.length) {
    // nothing fits because old houses stand there: would it without them?
    const way = !cmd.old && by === 'you' && bad.some((x) => x.why === TIGHT) && paint(c, pl, by, kind, makes, { ...cmd, old: 1 }, D);
    return { ...no(bad[0].why), detail: { rows: [], n: 0, blocks: [], bad, ...(way?.ok ? { old: { n: way.detail.old_n, blocks: way.detail.n, list: way.detail.blocks, cost: way.cost, why: way.why } } : offer()) } };
  }
  let n = good.length;
  for (const g in one) n = Math.min(n, Math.floor((S?.[g] || 0) / one[g]));
  if (n < 1) {
    const g = Object.keys(one).find((k) => one[k] > (S?.[k] || 0));
    return { ...no(`A block takes ${one[g]} ${g}. You have ${Math.floor(S?.[g] || 0)}.`), cost: one, detail: { rows: [], n: 0, blocks: [], bad } };
  }
  for (const x of good.splice(n)) bad.push({ b: x.b, why: 'You cannot pay for this one now.' });
  const cost = Object.fromEntries(Object.entries(one).map(([g, v]) => [g, v * n]));
  // only what stands on the blocks that are painted is pulled down
  const ids = cmd.old ? [...old_on(c, pl, good.map((x) => x.b))] : [],
    sell = ids.length ? { do: 'sell', ids } : null,
    sold = sell && c.land_do(pl, sell, true);
  if (sold && !sold.ok) return no(sold.why);
  // blocks of another kind make room: half of their price comes back
  const gone = new Map();
  for (const x of good) if (x.from) gone.set(x.from, [...(gone.get(x.from) || []), x.b]);
  const turned = good.filter((x) => x.from).length;
  for (const [D0, list] of gone) {
    const back = back_for(c, pl, D0, list);
    for (const g in back) cost[g] = (cost[g] || 0) - back[g];
  }
  // what changes when all that is painted is full, neighbours and all
  const was = list_of(L, true),
    stay = was.filter((x) => !good.some((y) => y.from && y.b === x.b)),
    A = seen(add_up(c, pl, was), pl),
    B = seen(add_up(c, pl, [...stay, ...good.map((x) => ({ b: x.b, kind, makes, era, f: 1 }))]), pl),
    rows = [];
  for (const [k, text] of ROWS) {
    const v = Math.round((B[k] - A[k]) * 10) / 10;
    if (v) rows.push({ id: k, text, n: v });
  }
  const smoke = B.smog - A.smog,
    line = [`${blocks_(n)}: ${kind === 'works' ? MAKES[makes].name.toLowerCase() : BLOCKS[kind].name.toLowerCase()}.`];
  if (smoke > 0.05) line.push(`Works and homes are close: mood ${-Math.round(smoke * 10) / 10}.`);
  else if (kind === 'homes') line.push(`Homes for ${Math.round(B.rooms - A.rooms)} people.`);
  if (turned) {
    const by_kind = {};
    for (const [D0, list] of gone) by_kind[D0.kind] = (by_kind[D0.kind] || 0) + list.length;
    const lost = Math.round((A.gold - B.gold) * 10) / 10;
    line.push(`${Object.keys(by_kind).map((k) => `${by_kind[k]} ${ONE[k]}${by_kind[k] > 1 ? 's' : ''}`).join(' and ')} ${turned > 1 ? 'go' : 'goes'}${lost > 0 ? `: ${lost} gold less a day` : ''}.`); // prettier-ignore
  }
  if (sell) {
    const room = sell.ids.reduce((s, id) => s + (Defs.HOUSE[c.land.pieces.get(id).sub]?.room || 0), 0);
    const by_name = {};
    for (const id of sell.ids) {
      const t = Defs.HOUSE[c.land.pieces.get(id).sub].name;
      by_name[t] = (by_name[t] || 0) + 1;
    }
    const names = Object.keys(by_name).map((t) => (by_name[t] > 1 ? `${t} (${by_name[t]})` : t));
    line.push(`These go: ${names.join(', ')}${room ? `, with room for ${n_many(room, 'person', 'people')}` : ''}.`);
    for (const g in sold.cost) if (sold.cost[g]) cost[g] = (cost[g] || 0) + sold.cost[g]; // half of their price comes back
  }
  if (bad.length) line.push(`Not all of it: ${bad[0].why}`);
  return {
    ok: true,
    cost,
    rows,
    why: line.join(' '),
    detail: { rows, n, blocks: good.map((x) => x.b), bad, old_n: sell?.ids.length || 0, turned },
    act: () => {
      if (sell) {
        const r = c.land_do(pl, sell);
        if (r.ok) for (const x of good) x.took = room_in(c, pl, x.b).took || x.took;
        for (const g in cost) S[g] -= cost[g] - (r.ok ? sold.cost[g] || 0 : 0); // what comes back lies in the store already
      } else for (const g in cost) S[g] -= cost[g];
      for (const [D0, list] of gone) drop(c, D0, list);
      if (!D) {
        D = {
          id: 1 + (c.districts || []).reduce((m, x) => Math.max(m, x.id), 0),
          place: pl.id,
          kind,
          makes: kind === 'works' ? makes : '',
          born: Math.round(c.t),
          run: 0,
        };
        Object.assign(D, { blocks: [], fill: [], era: [], took: [], up: [], at: [] });
        (c.districts ||= []).push(D);
      }
      if (!count(L)) pl.paint_at = c.t;
      const list = [];
      for (const x of good) {
        D.blocks.push(x.b);
        D.fill.push(0);
        D.era.push(era);
        D.took.push(x.took);
        D.up.push(0);
        D.at.push(c.t);
        tiles_of(c.land, D, D.blocks.length - 1, list);
      }
      if (!cmd.hand && pl.no_paint) pl.no_paint = pl.no_paint.filter((b) => !D.blocks.includes(b));
      put(c, list);
      fell(c, list);
      index(c);
      return { id: D.id };
    },
  };
}
// a block of this place that is something else than what is asked for: [district, i]
const other = (c, pl, b, kind, makes) => {
  const x = at(c, b);
  return x && x[0].place === pl.id && (x[0].kind !== kind || (kind === 'works' && x[0].makes !== makes)) ? x : null;
};
function drop(c, D, out) {
  const list = [];
  for (const b of out) {
    const i = D.blocks.indexOf(b);
    tiles_of(c.land, D, i, list, true, true, true);
    for (const k of ['blocks', 'fill', 'era', 'took', 'up', 'at']) D[k]?.splice(i, 1);
  }
  if (!D.blocks.length) c.districts.splice(c.districts.indexOf(D), 1);
  put(c, list);
  index(c);
}
// Painted a moment ago and not finished yet: a slip of the hand, everything comes back. Later half of it.
const UNDO = 30; // seconds
const just_now = (c, D, i) => c.t - (D.at?.[i] ?? -UNDO) < UNDO && D.fill[i] < 1;
function back_for(c, pl, D, list) {
  const cost = {};
  for (const b of list) {
    const i = D.blocks.indexOf(b);
    if (D.up[i] && D.fill[i] < RISE) continue; // rubble
    const p = price_of(c, D.kind, D.era[i], pl.owner, just_now(c, D, i) ? 1 : 0.5);
    for (const g in p) cost[g] = (cost[g] || 0) + Math.floor(p[g]);
  }
  return cost;
}
function give_back(c, pl, cost) {
  const S = store_of(c, pl);
  for (const g in cost) S[g] += cost[g];
}
export const DISTRICT_ops = {
  weight: { district: 2, role: 2 },
  // { place, kind, blocks, makes? } or { id, add | clear | makes }
  district(c, cmd, by, pl) {
    if (!c.full) return no('');
    if (cmd.id === undefined) {
      if (!pl || pl.owner !== by) return no('Choose a place of your own.');
      if (!Object.hasOwn(BLOCKS, cmd.kind || '')) return no('Choose a kind of district.');
      return Array.isArray(cmd.blocks) ? paint(c, pl, by, cmd.kind, cmd.makes || 'build', cmd) : no('Drag over the ground you want.');
    }
    const D = (c.districts || []).find((x) => x.id === cmd.id);
    pl = D && c.places.get(D.place);
    if (!pl || pl.owner !== by) return no('That district is not yours.');
    if (busy(c, pl)) return no('Wait until the siege is over.');
    if (Array.isArray(cmd.add)) return paint(c, pl, by, D.kind, D.makes, cmd, D);
    if (Array.isArray(cmd.clear)) {
      const list = [...new Set(cmd.clear)].filter((b) => D.blocks.includes(b));
      if (!list.length) return no('Nothing of this district lies there.');
      const back = back_for(c, pl, D, list),
        young = list.filter((b) => just_now(c, D, D.blocks.indexOf(b))).length,
        share = young === list.length ? 'All of it' : young ? 'Full refund for new blocks, half for older ones' : 'Half',
        cost = Object.fromEntries(Object.entries(back).map(([g, v]) => [g, -v]));
      return {
        ok: true,
        cost,
        rows: [],
        why: `${blocks_(list.length)} pulled down.${text_price(back) ? ` ${share} comes back: ${text_price(back)}.` : ''}`,
        detail: { rows: [], n: list.length, blocks: list, bad: [] },
        act: () => {
          give_back(c, pl, back);
          if (!cmd.hand) pl.no_paint = [...(pl.no_paint || []), ...list].slice(-TURN);
          drop(c, D, list);
        },
      };
    }
    if (cmd.makes !== undefined) {
      if (D.kind !== 'works') return no('Only works can make something else.');
      if (cmd.makes === D.makes) return no('It makes that already.');
      const why = shut(c, pl, by, 'works', cmd.makes);
      if (why) return no(why);
      return {
        ok: true,
        cost: {},
        rows: [],
        why: `From now on: ${MAKES[cmd.makes].name.toLowerCase()}.`,
        act: () => {
          D.makes = cmd.makes;
          bump(c);
        },
      };
    }
    return no('Nobody knows that order.');
  },
  role(c, cmd, by, pl) {
    if (!c.full || !pl || pl.owner !== by) return no('Choose a place of your own.');
    if (cmd.role !== '' && !Object.hasOwn(ROLES, cmd.role || '')) return no('Choose what the city is for.');
    if (pl.kind === 'site') return no('Nobody lives here.');
    if ((pl.role || '') === cmd.role) return no('That is what it is for already.');
    const R = ROLES[cmd.role],
      them = R && by === 'you' && mode_of(c, 'build', pl.id) === 'me';
    return {
      ok: true,
      cost: {},
      rows: [],
      why: !R
        ? 'You paint here yourself.'
        : `${R.name}. ${R.does}${them ? ' Nobody paints for you until you check Building on the council page.' : ''}`,
      act: () => void (pl.role = cmd.role),
    };
  },
};

// Four full learning blocks teach like a science park. What is missing there, and where they could go: on free ground first, then in place of the blocks that cost least to lose.
// { laid, full, of, free: [b], turn: [b], kinds: [kind of each in turn] }, or null where nobody can paint learning now
export const SCHOOL_BLOCKS = 4;
const ONE = { homes: 'homes block', works: 'works block', market: 'market block', learning: 'learning block', green: 'garden block', port: 'port block', fort: 'fort block' };
export const block_word = (kind, n = 1) => (n > 1 ? `${n} ${ONE[kind]}s` : `a ${ONE[kind]}`);
const HURTS = { steel: 90, chips: 90, arms: 20, comfort: 20 };
const ways = new WeakMap();
// another word when a building or a block of this place comes or goes: what was found out about its ground is kept until then
export function ground_key(c, pl) {
  let n = 0,
    top = 0;
  for (const q of c.land.of_place(pl.id)) {
    n++;
    if (q.id > top) top = q.id;
  }
  return [n, top, mine_(c, pl).map((D) => D.kind + D.blocks.join('.')).join()].join('/');
}
export function learn_way(c, pl) {
  if (pl.owner !== 'you' || shut(c, pl, 'you', 'learning')) return null;
  const M = ways.get(c) || ways.set(c, new Map()).get(c),
    folk = Math.round(pl.people / 100) * 100,
    L = mine_(c, pl),
    // all that the choice below looks at: a word kept too long would choose another block than the same game after a load
    key = [ground_key(c, pl), block_limit(pl), folk, stands(c, pl).rooms, L.map((D) => [D.fill.filter((f) => f >= 1).length, D.makes, D.era.join('.'), D.kind === 'works' ? D.blocks.map((b) => +by_rail(c.land, b)).join('') : ''])].join(),
    was = M.get(pl.id);
  if (was?.key === key) return was.o;
  const S = L.filter((D) => D.kind === 'learning'),
    o = { laid: count(S), full: S.reduce((n, D) => n + D.fill.filter((f) => f >= 1).length, 0), of: SCHOOL_BLOCKS, free: [], turn: [], kinds: [] };
  let short = o.of - o.laid;
  const left = Math.min(short, block_limit(pl) - count(L));
  if (left > 0) o.free = room_near(c, pl, 'learning', pl.p, 1e4).filter((x) => !x.old).slice(0, left).map((x) => x.b); // prettier-ignore
  short -= o.free.length;
  if (short > 0) {
    const all = list_of(L, true),
      worth = (list) => {
        const v = add_up(c, pl, list);
        let n = v.gold + v.shop * folk * GIVES.shop + v.build + v.rooms + v.beds * 4 + (v.green - v.smog) * 12;
        for (const k in v.makes) n += (HURTS[k] || 0) * v.makes[k];
        return n;
      },
      now = worth(all);
    const out = all
      .filter((x) => x.kind !== 'learning' && x.kind !== 'port')
      .map((x) => ({ b: x.b, kind: x.kind, v: now - worth(all.filter((y) => y !== x)) }))
      .sort((a, b) => a.v - b.v || a.b - b.b)
      .slice(0, short);
    o.turn = out.map((x) => x.b);
    o.kinds = out.map((x) => x.kind);
  }
  M.set(pl.id, { key, o });
  return o;
}
// The order a question was asked about, for exactly the blocks it named: with more in the store by now it would take more of them
export const as_asked = (cmd, list) => ({ ...cmd, [cmd.add ? 'add' : 'blocks']: [...list] });
// The order for the next of them (all = for as many as are missing), or null
export function learn_order(c, pl, all = false) {
  const W = learn_way(c, pl);
  if (!W) return null;
  const list = W.free.length ? W.free : W.turn;
  if (!list.length) return null;
  return { do: 'district', place: pl.id, kind: 'learning', blocks: all ? [...list] : [list[0]], ...(!W.free.length && { turn: 1 }) };
}

// ---------------------------------------------------------------- building, by itself
const spare = (people) => Math.max(20, people * 0.1); // so many empty homes are enough
const state_of = (c, pl) => ({ room: pl.room, people: pl.people, free: pl.owner === 'you' ? hands_now(c, pl).idle : Infinity });
// Why this block is not being built, '' = it is.
function waits(c, pl, D, i, st) {
  if (pl.owner !== 'you') return '';
  const B = BLOCKS[D.kind];
  if (D.kind === 'homes') {
    const empty = Math.floor(st.room - st.people);
    if (empty > spare(st.people)) return `Waits: there is room for ${n_many(empty, 'more person', 'more people')} already.`;
    if (pl.hungry > 0.05 || pl.food_days < 1) return 'Waits: there is no food for more people.';
  }
  if (B.hands && st.free < 1) return `Waits: no free hands. ${Math.ceil((B.jobs * (1 - D.fill[i])) / work_share(c))} more people would fill it.`;
  if (D.kind === 'works' && D.era[i] > 1 && pl.power?.need > 2 * pl.power.make) return 'Waits: there is not enough power.';
  return '';
}
// For the card of a district: { name, look, n, fill, why, run }
export function district_info(c, id) {
  const D = (c.districts || []).find((x) => x.id === id),
    pl = D && c.places.get(D.place);
  if (!pl) return null;
  const i = D.fill.findIndex((f) => f < 1),
    era = Math.max(...D.era),
    fill = D.fill.reduce((a, f) => a + f, 0) / D.fill.length,
    why = i < 0 ? '' : busy(c, pl) ? 'Waits until the siege is over.' : waits(c, pl, D, i, state_of(c, pl));
  return { id, kind: D.kind, makes: D.makes, name: BLOCKS[D.kind].name, look: BLOCKS[D.kind].look[era], n: D.blocks.length, fill, why, run: D.run };
}
function build(c, pl, L, d) {
  const mid = [];
  for (const D of L)
    for (let i = 0; i < D.blocks.length; i++) if (D.fill[i] < 1) mid.push({ D, b: D.blocks[i], r: far_off(c.land, pl, D.blocks[i]) });
  if (!mid.length) return false;
  mid.sort((a, b) => a.r - b.r || a.b - b.b);
  const st = state_of(c, pl),
    era = era_of(c, pl.owner),
    done = new Set();
  let work = (pl.owner === 'you' ? (1 + pl.people / 400) * 0.25 : 0.5 + count(L) / 16) * d * (1 + fx(c, 'rate.fill', pl.owner) / 100),
    any = false;
  const list = [];
  for (const { D, b } of mid) {
    if (work < 1e-4) break;
    const i = D.blocks.indexOf(b),
      B = BLOCKS[D.kind];
    if (i < 0 || waits(c, pl, D, i, st)) continue;
    if (!D.fill[i] && !just_now(c, D, i)) D.era[i] = Math.max(D.era[i], era); // while it can be taken back it stays at the age that was paid for
    let n = Math.min(work, 1 - D.fill[i]);
    if (B.hands) n = Math.min(n, st.free / B.jobs);
    const to = Math.min(1, r4(D.fill[i] + n));
    if (to === D.fill[i]) continue;
    if (to >= RISE && D.fill[i] < RISE) {
      if (!D.up[i]) {
        // somebody may have built here since: what is taken now is what was painted and is still free
        const now = room_in(c, pl, b),
          bits = [];
        for (let k = 0; k < 64; k++) bits.push(has_tile(D.took[i], k) && (!is_lot(k) || (now.took !== undefined && has_tile(now.took, k))) ? 1 : 0);
        if (!bits.some((x, k) => x && is_lot(k))) {
          if (pl.owner !== 'you') pl.no_paint = [...(pl.no_paint || []), b].slice(-TURN);
          else {
            give_back(c, pl, back_for(c, pl, D, [b]));
            c.tell('district', `No room is left for a block at ${pl.name}. Half its price comes back.`, block_mid(c.land, b), '', 1);
          }
          drop(c, D, [b]);
          any = true;
          continue;
        }
        D.took[i] = letters(bits);
        D.up[i] = 1;
      }
      D.fill[i] = to;
      tiles_of(c.land, D, i, list, false);
    } else D.fill[i] = to;
    work -= n;
    st.free -= n * B.jobs;
    if (D.kind === 'homes') st.room += n * ERA.block[D.era[i]];
    any = true;
    if (to === 1) done.add(D);
  }
  put(c, list);
  fell(c, list);
  if (pl.owner === 'you')
    for (const D of done)
      if (D.blocks.length && D.fill.every((f) => f === 1))
        c.tell(
          'district',
          `The new ${BLOCKS[D.kind].look[D.era[0]].toLowerCase()} at ${pl.name} are ready.`,
          block_mid(c.land, D.blocks[0]),
          'good',
          1,
        );
  return any;
}
// One block a day for every ten, the oldest first, for half its price; a quarter of the stores is never touched.
function renew(c, pl, L, d) {
  const era = era_of(c, pl.owner);
  let old = null;
  for (const D of L)
    for (let i = 0; i < D.blocks.length; i++) if (D.era[i] < era && D.fill[i] >= RISE && (!old || D.era[i] < old.D.era[old.i])) old = { D, i };
  if (!old) {
    delete pl.renew_b;
    return false;
  }
  pl.renew_b = Math.min(1, r4((pl.renew_b || 0) + (count(L) / 10) * d));
  if (pl.renew_b < 1) return false;
  const { D, i } = old;
  if (pl.owner === 'you') {
    const p = price_of(c, D.kind, D.era[i] + 1, 'you', 0.5),
      S = pl.store;
    for (const g in p) if (S[g] - p[g] < (g === 'gold' ? p[g] : pl.cap.goods * 0.25)) return false;
    for (const g in p) S[g] -= p[g];
  }
  pl.renew_b = 0;
  D.era[i]++;
  return true;
}
function run_all(c, pl, L) {
  const o = block_sums(c, pl);
  if (!o) return;
  const k = staff(o, hands_now(c, pl).blocks) * more_of(c, 'works') * power_of(pl);
  for (const D of L) if (D.kind === 'works') D.run = r4((k * D.blocks.reduce((n, b) => n + (o.bonus.get(b) || 1), 0)) / D.blocks.length);
}
// A real town of a king grows toward what its age and level say (towns.js), a block at a time, and pays nothing. Nobody asks for towns that are not real.
function king_grow(c, pl, L) {
  const open = L.reduce((n, D) => n + D.fill.reduce((m, f) => m + (f < RISE ? 1 : 0), 0), 0),
    want = part_of('towns.js').town_plan(c, pl);
  if (open || count(L) >= want.length) return false;
  const x = want.find((q) => !at(c, q.b) && !pl.no_paint?.includes(q.b));
  if (!x) return false;
  const list = [];
  if (!set_block(c, pl, x, 0, list)) {
    pl.no_paint = [...(pl.no_paint || []), x.b].slice(-TURN);
    return false;
  }
  put(c, list);
  fell(c, list);
  index(c);
  return true;
}
// Every ten seconds: the places that waited longest, until TURN blocks have been looked at. What they missed comes with their next turn.
export function district_step(c, dt = 10) {
  if (!c.full) return;
  const fresh = c._list().find((pl) => pl.to_lay);
  if (fresh) return lay_town(c, fresh); // that is enough for one step
  const by = new Map();
  for (const D of c.districts || []) (by.get(D.place) || by.set(D.place, []).get(D.place)).push(D);
  const P = c._list().filter((pl) => pl.owner && (by.has(pl.id) || (pl.owner === 'you' ? pl.role : pl.town && pl.kind === 'castle')));
  if (!P.length) return;
  P.sort((a, b) => (a.paint_at || 0) - (b.paint_at || 0) || (a.id < b.id ? -1 : 1));
  let left = TURN,
    grows = 1, // one city of a king a turn gets a new block
    looks = 1; // one city a turn thinks about what to paint next
  for (const pl of P) {
    const L = by.get(pl.id) || [];
    if (count(L) > left) break;
    left -= count(L);
    const d = (c.t - (pl.paint_at ?? c.t - dt)) / C.day;
    pl.paint_at = c.t;
    if (busy(c, pl)) continue;
    if (grows && pl.owner !== 'you' && king_grow(c, pl, L)) grows--;
    if (L.length) {
      const a = build(c, pl, L, d),
        b = renew(c, pl, L, d);
      if (a || b) bump(c);
      if (pl.owner === 'you')
        run_all(
          c,
          pl,
          L.filter((D) => D.blocks.length),
        );
    }
    if (looks && pl.role && pl.owner === 'you' && c.t - (pl.role_at ?? -99) >= 30 && mode_of(c, 'build', pl.id) !== 'me') {
      looks--;
      pl.role_at = c.t;
      role_act(c, pl);
    }
  }
}
on_slot('district_step', district_step);
add_news({ district: { w: 1, grp: 'build' } });

// ---------------------------------------------------------------- what a city is for
const says = {
  homes: 'Homes are short.',
  green: 'People are not happy enough.',
  works: 'Many have no work.',
  market: 'Many have no work.',
  learning: 'Many have no work.',
  port: 'Many have no work.',
};
// The best block for a kind: near the middle, beside what suits it. -1 = none
function site_for(c, pl, role, kind, L) {
  const w = c.land,
    n = wide(w),
    r = reach_of(pl),
    m = block_at(w, pl.p),
    k = Math.ceil(r / SIDE),
    have = list_of(L),
    of = (q) => have.filter((x) => x.kind === q).map((x) => x.b),
    homes = of('homes'),
    works = of('works'),
    green = of('green'),
    ports = of('port'),
    near = (T, b) => T.some((x) => touch(w, x, b)),
    smoky = (T, b) => T.some((x) => gap(w, x, b) <= FAR.smog),
    war = role === 'fort' && [...c.lords.values()].some((l) => l.alive !== false && at_war(c, 'you', l.id)),
    skip = new Set(pl.no_paint || []),
    out = [];
  for (let j = Math.max(1, row(w, m) - k); j <= Math.min(n - 2, row(w, m) + k); j++)
    for (let i = Math.max(1, col(w, m) - k); i <= Math.min(n - 2, col(w, m) + k); i++) {
      const b = j * n + i,
        far = far_off(w, pl, b);
      if (far > (war ? pl.rim : r) || at(c, b) || skip.has(b)) continue;
      let v = far;
      if (kind === 'homes') v += (smoky(works, b) ? (role === 'grow' ? 1e6 : 200) : 0) - (near(of('market'), b) ? 6 : 0);
      if (kind === 'works') v += (smoky(homes, b) ? (role === 'grow' ? 1e6 : 200) : 0) - (near(ports, b) || by_rail(w, b) ? 30 : 0) - far * 1.5;
      if (kind === 'market') v -= near(homes, b) ? 12 : 0;
      if (kind === 'learning') v -= near(green, b) ? 12 : 0;
      if (kind === 'green') v -= near(of('learning'), b) || smoky(works, b) ? 12 : 0;
      if (kind === 'fort') v -= far * 1.5;
      if (role === 'feed' && w.yield_at('farm', block_mid(w, b)) > 1.05) continue;
      if (v < 1e5) out.push([v, b]);
    }
  out.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let tries = 60;
  for (const [, b] of out) {
    if (kind === 'port' && !by_sea(w, b)) continue;
    if (!tries--) break;
    if (!room_in(c, pl, b).why) return b;
  }
  return -1;
}
function makes_for(c, role, L) {
  if (role === 'fort') return 'arms';
  let best = 'build',
    least = Infinity;
  for (const k of ['build', 'comfort', 'steel', 'chips']) {
    if (!MAKES[k].needs.some((x) => opened(c, x))) continue;
    const n = count(L.filter((D) => D.makes === k));
    if (n < least) {
      best = k;
      least = n;
    }
  }
  return best;
}
// What it does next and why: { kind, blocks, makes, why, order } with the order to give, or { kind: '', blocks: [], why } while it waits.
function next_for(c, pl, role) {
  const R = ROLES[role],
    rest = (why) => ({ kind: '', blocks: [], why, order: null });
  if (!R || pl.owner !== 'you') return null;
  if (busy(c, pl)) return rest('Waits until the siege is over.');
  const era = era_of(c, 'you');
  if (role === 'feed' && era && !pl.modern) {
    const order = { do: 'modernize', place: pl.id, kind: 'farm' };
    if (c.preview(order).ok) return { kind: '', blocks: [], why: 'Old farms are made new first.', order };
  }
  const closed = shut(c, pl, 'you', 'homes');
  if (closed) return rest(closed);
  const L = mine_(c, pl),
    n = count(L),
    most = block_limit(pl),
    st = state_of(c, pl);
  if (n >= most) return rest(`All ${blocks_(most)} are painted.`);
  const stuck = new Set();
  for (const D of L)
    for (let i = 0; i < D.blocks.length; i++)
      if (D.fill[i] <= 0.8) {
        if (!waits(c, pl, D, i, st)) return rest(`${BLOCKS[D.kind].name} are being built first.`);
        stuck.add(D.kind);
      }
  const have = {},
    want = [],
    idle = st.free > pl.people * 0.1;
  for (const D of L) have[D.kind] = (have[D.kind] || 0) + D.blocks.length;
  const missing = (k) => (R.aims[k] / 10) * (n + 1) - (have[k] || 0);
  if (st.room - st.people <= spare(st.people)) want.push(['homes', says.homes]);
  if (idle && R.work) want.push([R.work, says[R.work]]);
  if (pl.mood < 50) want.push(['green', says.green]);
  for (const k of Object.keys(R.aims).sort((a, b) => missing(b) - missing(a)))
    if (missing(k) > 0 && k !== 'homes' && (!BLOCKS[k].hands || idle))
      want.push([k, `A city like this needs more: ${BLOCKS[k].name.toLowerCase()}.`]);
  let why = 'Homes, work and mood are in balance.';
  for (const [kind, text] of want) {
    if (stuck.has(kind)) continue;
    const makes = kind === 'works' ? makes_for(c, role, L) : undefined;
    const off = shut(c, pl, 'you', kind, makes);
    if (off) {
      why = off;
      continue;
    }
    const p = price_of(c, kind, era, 'you'),
      g = Object.keys(p).find((k) => pl.store[k] < 3 * p[k]);
    if (g) return rest(`${text} It waits until your storehouse holds ${3 * p[g]} ${g}.`);
    const b = site_for(c, pl, role, kind, L);
    if (b < 0) {
      why = `No good place is left for ${BLOCKS[kind].name.toLowerCase()}.`;
      continue;
    }
    const order = { do: 'district', place: pl.id, kind, blocks: [b], ...(makes && { makes }) };
    return { kind, blocks: [b], makes, why: text, order };
  }
  return rest(why);
}
export const role_next = (c, pl) => next_for(c, pl, pl.role);
function role_act(c, pl) {
  const x = role_next(c, pl);
  if (!x?.order) return;
  const what = x.kind ? BLOCKS[x.kind].name.toLowerCase() : 'farms';
  part_of('council/gate.js').act_for(c, 'build', x.order, {
    aim: 'role',
    key: `role:${pl.id}:${x.kind || 'farm'}`,
    text: x.why,
    say: x.kind ? `Painted a new block in ${pl.name}: ${what}` : `Made the farms of ${pl.name} new`,
    ask: x.kind ? `Paint a new block in ${pl.name}: ${what}?` : `Make the farms of ${pl.name} new?`,
  });
}

// ---------------------------------------------------------------- war
// A shell or a bomb on block b, dmg = harm to houses (a lot holds 120). -> { id, place, kind, fill, fell: it became rubble now } or null
export function block_hit(c, b, dmg) {
  const x = at(c, b);
  if (!x || !(dmg > 0)) return null;
  const [D, i] = x,
    was = D.fill[i];
  D.fill[i] = Math.max(0, r4(was - dmg / (36 * 120 * AGE_K ** D.era[i])));
  const fell_now = !!D.up[i] && was >= RISE && D.fill[i] < RISE;
  if (fell_now) put(c, tiles_of(c.land, D, i, [], false));
  bump(c);
  return { id: D.id, place: D.place, kind: D.kind, fill: D.fill[i], fell: fell_now };
}
const as_seen = (land, D, i) => {
  const m = block_mid(land, D.blocks[i]);
  return {
    ...{ b: D.blocks[i], id: D.id, place: D.place, kind: D.kind, makes: D.makes, era: D.era[i], fill: D.fill[i], took: D.took[i] },
    ...{ x: m.x, y: m.y, up: !!D.up[i] && D.fill[i] >= RISE, rubble: !!D.up[i] && D.fill[i] < RISE },
  };
};
// Blocks that touch a box of the land: { x0, y0, x1, y1 } in tiles from the middle
export function blocks_in(land, box) {
  const out = [];
  for (const [b, [D, i]] of land._blocks || []) {
    const m = block_mid(land, b);
    if (m.x + 4 > box.x0 && m.x - 4 < box.x1 && m.y + 4 > box.y0 && m.y - 4 < box.y1) out.push(as_seen(land, D, i));
  }
  return out;
}
// What an untouched town (towns.js) would have on the ground: the same tiles that it gets when it becomes real
function took_now(land, x) {
  const all = took_of(x.tiles),
    bits = [];
  let lots = 0;
  for (let k = 0; k < 64; k++) {
    const t = tile_of(land, x.b, k),
      on = has_tile(all, k) && (land.ground[t] === G.GRASS || land.ground[t] === G.DIRT);
    bits.push(on ? 1 : 0);
    if (on && is_lot(k)) lots++;
  }
  return lots ? letters(bits) : null;
}
// Writes the blocks of an untouched town on a copy of the ground: a forecast (scry.js) walks round them like the storm will
export function ground_with(land, blocks, ground) {
  for (const x of blocks) {
    const took = took_now(land, x);
    if (took !== null)
      for (let k = 0; k < 64; k++) if (has_tile(took, k)) ground[tile_of(land, x.b, k)] = is_lot(k) && x.fill >= RISE ? G.BLOCK : G.PAVED;
  }
}
const SEEN = 300, // tiles from the eye: as far as places.js draws towns nobody has touched
  DRAWN = 160, // so many blocks round the eye at most, yours and theirs; of the towns nobody has touched the outer ones go first
  CLOSE = 160, // and within this of one town ...
  THERE = 110; // ... so many
// All blocks as the drawer needs them. Ask again when block_rev(c) is another number, and now and then for the towns round `eye` {x, y} that are only a plan.
export function blocks_for_view(c, eye = null) {
  const out = [];
  for (const D of c.districts || []) {
    const region = c.places.get(D.place)?.region || '';
    for (let i = 0; i < D.blocks.length; i++) out.push({ ...as_seen(c.land, D, i), region });
  }
  if (!eye || !c.full || !c.land.earth) return out;
  const land = c.land,
    off = (p, q = eye) => Math.hypot(p.x - q.x, p.y - q.y);
  let all = DRAWN - out.filter((x) => off(x) < SEEN).length;
  const L = [...c.places.values()].filter((pl) => pl.kind === 'castle' && (!pl.town || pl.to_lay) && pl.id !== 'home' && off(pl.p) < SEEN);
  L.sort((a, b) => off(a.p) - off(b.p));
  for (const pl of L) {
    let room = Math.min(all, THERE - out.filter((x) => off(x, pl.p) < CLOSE).length);
    for (const x of pl.to_lay || part_of('towns.js').town_of(c, pl).blocks) {
      const took = room > 0 && !land._blocks?.has(x.b) ? took_now(land, x) : null;
      if (took === null) continue;
      room--;
      all--;
      const m = block_mid(land, x.b);
      out.push({
        ...{ b: x.b, id: 0, place: pl.id, kind: x.kind, makes: x.makes, era: x.era, fill: x.fill, took, x: m.x, y: m.y },
        ...{ up: x.fill >= RISE, rubble: false, region: pl.region || '' },
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------- test players
// Paints like somebody who looks at the city now and then: one block where it is needed most. True = gave an order.
const LIKES = { builder: 'grow', steady: 'grow', gambler: 'trade', diplomat: 'trade', raider: 'make', turtle: 'fort', delegator: 'grow' };
export function bot_districts(c, style = 'steady') {
  if (!c?.full || !LIKES[style] || !era_of(c)) return false;
  for (const pl of c._list()) {
    if (pl.owner !== 'you' || !block_limit(pl) || pl.siege) continue;
    if (style === 'delegator') {
      if (!pl.role && c.do({ do: 'role', place: pl.id, role: LIKES[style] }).ok) return true;
      if (mode_of(c, 'build', pl.id) !== 'me') continue;
    }
    const x = next_for(c, pl, LIKES[style]);
    if (x?.order && c.do(x.order).ok) return true;
  }
  return false;
}
