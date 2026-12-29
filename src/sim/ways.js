// Roads, rails, highways and bridges that you or a king order: docs/full/world.md 5.
// c.ways = [{ id, kind, a, b: places at its ends ('' = open country), pts: its bends [{x, y}], len, p: built 0..1, hp 0..1, owner, lv,
//   gaps: [{ s: tiles from the start, left: seconds until it is mended, paid }], up: null | { kind, p }  (a better one is being laid over it),
//   paid: what it cost, until it is done, stop: true = nobody works on it, seek: { n }  (a king's surveyors are still looking for the line; no pts yet) }]
// Everything else follows from this list: the ground (layer 'way' of land.lay), the points in the road net, which rail runs. Nothing of that is saved.
//
// way_look(c, cmd, by)      what the order would do. With cmd.look it searches 1,000 tiles a call and answers {ok:false, wait:true} until it knows:
//                           a page asks again at each picture. Without `look` it searches to the end at once.
//                           A railway with cmd.stations: the stations that are missing at its ends are in the price and are built by the same order (r.stations = their places).
// first_line(c, by)         no railway of theirs yet. first_pair(c) = { from, to } the shortest one, or null
// c.play.train              { t, way }: when your first train left and on which line. The scene of it is ui/moments.js
// way_hit(c, id, p, dmg)    harm to a way near p (dmg 1 = enough). At 0 a gap of 6 tiles opens. Returns true when it did.
// way_at(c, p, r)           the way nearest to p, or null
// joined_by(c, a, b, kind)  do roads lead from place a to place b through land of a's owner? kind: '' road or better, 'fast' rail or highway, 'rail' the floating train too, or a name
// runs(c, w)                '' while a way is of no use, else 'all' or the owner whose trains run on it
import { Defs } from './defs.js';
import { ERA } from './eras.js';
import { G } from './world.js';
import { LineSearch } from './seek.js';
import { clear_by, of_place } from './walls.js';
import { nearby, buckets, RIDE } from './roadnet.js';
import { count } from './city.js';
import { opened, needs_text, fx } from './ages.js';
import { need_key, take_key } from './goods.js';
import { row_of } from './units.js';
import { on_slot, show } from './slots.js';
import { save_key } from './save.js';
import { add_news } from './news.js';
import { ferries_of } from './waters.js';
import { known_place } from './fog.js';
import { rel } from './power/relations.js';
import { at_war } from './power/wars.js';
import { seat } from './seat.js';

const DAY = Defs.CITY.day,
  SLICE = 1000, // tiles a search looks at in one step
  SPACE = 3, // tiles between two points of a way in the road net
  BENDS = 40,
  GAP = 6, // tiles
  MEND = { days: 0.5, stone: 20 },
  TUNNEL = 8, // times the price
  STEEP = 0.2, // no rail climbs more than 1 in 5: there it goes through the hill
  MOST = 160, // ways in the whole land
  WALK = 1.6; // tiles a second, men on open ground
const V = (x, y) => ({ x, y }),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  no = (why) => ({ ok: false, why, cost: {}, rows: [] });

// speed: times that of men on open ground · motor: the same for wheels · price: for one tile in the first age · whole: for all of it · day: tiles built a day
// net: what a tile counts when somebody looks for the quickest way, 1 = a tile of the roads the land began with · men: one train carries so many
export const WAYS = {
  track: { name: 'Track', words: 'What villages have.', speed: 1.4, order: false },
  road: {
    name: 'Road',
    words: 'Twice as fast as open ground.',
    speed: 2,
    price: { stone: 1 },
    day: 40,
    ground: G.ROAD,
    rank: 1,
    net: 0.7,
    better: 'paved',
  },
  paved: {
    ...{ name: 'Paved road', words: 'Men and carts go faster still.', speed: 2.6, price: { stone: 2, gold: 1 }, day: 45 },
    ...{ ground: G.PAVED, rank: 3, net: 0.54, better: 'highway' },
  },
  highway: {
    ...{ name: 'Highway', words: 'Trucks and tanks race along it. So do those of your enemies.', speed: 2.6, motor: 6 },
    ...{ price: { stone: 3, gold: 1, oil: 0.1 }, day: 90, ground: G.HIGHWAY, rank: 4, net: 0.54, net_motor: 0.23 },
  },
  rail: {
    ...{ name: 'Railway', words: 'Trains carry men and goods. A station at both ends, and both places yours.', speed: 8, men: 60 },
    ...{ price: { stone: 2, wood: 1, steel: 0.5 }, day: 60, ground: G.RAIL, rank: 5, net: 0.18, train: true, better: 'maglev' },
  },
  maglev: {
    ...{ name: 'Floating train', words: 'Laid over a railway. Twice as fast.', speed: 16, men: 200, over: 'rail' },
    ...{ price: { aluminium: 0.4, rare: 0.1 }, day: 110, ground: G.RAIL, rank: 5, net: 0.09, train: true },
  },
  bridge: {
    ...{ name: 'Bridge', words: 'Over a strait, instead of the ferry. Everybody can use it, and blow it up.', speed: 2 },
    ...{ whole: { stone: 900, steel: 300 }, whole_age: 3, days: 2, ground: G.BRIDGE, rank: 2, net: 0.7 },
  },
  dyke: { name: 'Dike', words: 'Keeps a flood out. Draw it along a river or a shore.', price: { stone: 2 }, day: 30, ground: -1, rank: 0 },
};
const KEY_GOLD = 3; // a king pays gold instead of goods: so much for one of a key good
add_news({ way: { w: 1, cat: 'mine', bad: 2, warn: 1, good: 1 }, their_way: { w: 1, cat: 'kings' } });

// ---------------------------------------------------------------- places at the ends
const age_of = (c, who) => c.age_of(who),
  end = (c, id) => (id && c.places.get(id)) || null,
  name_of = (c, w) => {
    const a = end(c, w.a),
      b = end(c, w.b);
    return a && b ? `from ${a.name} to ${b.name}` : a || b ? `at ${(a || b).name}` : 'you have drawn';
  },
  at_of = (c, pl) => c.land.places.get(pl.id)?.at || pl.p,
  home_id = (c, id) => (id === c.land.me ? 'home' : id),
  made = (land) => land._made || land.base;
// Kings build theirs with the line. Not asked of stands(): that writes into the save when it is asked first (yields), and a preview may not.
function has_station(c, pl) {
  if (pl.owner !== 'you' || pl.base?.station) return true;
  const L = c.land,
    M = (L._stations ||= { at: -1, has: new Map() });
  if (M.at !== L.plan_rev) {
    M.at = L.plan_rev;
    M.has.clear();
  }
  if (!M.has.has(pl.id)) {
    let yes = false;
    for (const q of of_place(L, pl.id)) yes ||= !q.dead && q.place === pl.id && q.kind === 'house' && q.sub === 'station';
    M.has.set(pl.id, yes);
  }
  return M.has.get(pl.id);
}
const whole = (w) => w.p >= 1 && !w.gaps.length;
export function runs(c, w) {
  if (!w.pts || w.p < 1) return '';
  if (!WAYS[w.kind].train) return 'all';
  if (w.gaps.length) return '';
  const a = end(c, w.a),
    b = end(c, w.b);
  return a && b && a.owner && a.owner === b.owner && has_station(c, a) && has_station(c, b) ? a.owner : '';
}

// ---------------------------------------------------------------- its shape: worked out once from the bends
const shapes = new WeakMap(); // pts -> { land, nodes: [{x, y, t, s}], tiles, at: how far along each tile is, len }
function shape(c, w) {
  const L = c.land;
  let o = shapes.get(w.pts);
  if (o?.made === made(L)) return o;
  const nodes = [],
    tiles = [],
    at = [],
    seen = new Set();
  let s = 0;
  const put = (x, y) => nodes.push({ x, y, t: L.tile(V(x, y)), s });
  put(w.pts[0].x, w.pts[0].y);
  for (let i = 1; i < w.pts.length; i++) {
    const a = w.pts[i - 1],
      b = w.pts[i],
      l = dist(a, b),
      n = Math.max(1, Math.ceil(l / SPACE)),
      s0 = s;
    for (let k = 1; k <= n; k++) {
      s = s0 + (l * k) / n;
      put(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n);
    }
  }
  const add = (t, d) => {
    if (t >= 0 && !seen.has(t)) {
      seen.add(t);
      tiles.push(t);
      at.push(d);
    }
    return true;
  };
  add(nodes[0].t, 0);
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1],
      b = nodes[i],
      n = Math.ceil(dist(a, b) * 2);
    // every tile somebody touches who goes along the middle, then two tiles wide
    clear_by(L, a, b, (t) => add(t, a.s));
    clear_by(L, b, a, (t) => add(t, a.s));
    for (let k = 0; k <= n; k++)
      for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5]) add(L.tile(V(a.x + ((b.x - a.x) * k) / n + x, a.y + ((b.y - a.y) * k) / n + y)), a.s);
  }
  shapes.set(w.pts, (o = { made: made(L), nodes, tiles, at, len: s }));
  return o;
}
const in_gap = (w, s) => w.gaps.some((g) => s >= g.s - GAP / 2 && s <= g.s + GAP / 2);
// What this way makes of the tile, -1 = nothing. Only the land as it was made counts, never what was built since: so a load finds the same.
function ground_for(land, w, t, s) {
  if (w.p <= 0 || s > w.p * w.len + 1e-6 || in_gap(w, s)) return -1;
  const W = WAYS[w.up && w.up.p > 0 && s <= w.up.p * w.len ? w.up.kind : w.kind],
    m = made(land)[t];
  if (W.ground < 0) return -1;
  if (m === G.SEA) return w.kind === 'bridge' ? G.BRIDGE : -1;
  if (m === G.RIVER) return W.train ? G.RAIL : G.BRIDGE;
  if (m === G.ROCK) return W.train ? G.RAIL : -1;
  if (m === G.BRIDGE || m === G.WALL || m === G.MOAT) return -1;
  if (w.kind === 'bridge') return m === G.ROAD ? -1 : G.ROAD;
  return m === G.ROAD && W.ground === G.ROAD ? -1 : W.ground;
}

// ---------------------------------------------------------------- onto the land
// land._ways = { c, list: how many are in it, on: tile -> [[way, how far along], ...] }
function tie(c) {
  const L = c.land;
  if (L._ways?.c === c) return L._ways;
  const M = (L._ways = { c, on: new Map() });
  L.way_sig = () => sig(c);
  L.built_ways = (net) => into_net(c, net);
  for (const w of c.ways) if (w.pts) index(c, w);
  return M;
}
function index(c, w) {
  const on = c.land._ways.on,
    S = shape(c, w);
  S.tiles.forEach((t, i) => (on.has(t) ? on.get(t).push([w, S.at[i]]) : on.set(t, [[w, S.at[i]]])));
}
function unindex(c, w) {
  const on = c.land._ways.on;
  for (const t of shape(c, w).tiles) {
    const l = on.get(t).filter((x) => x[0] !== w);
    l.length ? on.set(t, l) : on.delete(t);
  }
}
// The ground of these tiles anew: where ways cross the better one lies on top, whichever was built first.
function relay(c, tiles) {
  const L = c.land,
    on = tie(c).on,
    list = [];
  for (const t of tiles) {
    let g = -1,
      top = -1;
    for (const [w, s] of on.get(t) || []) {
      const k = ground_for(L, w, t, s),
        r = WAYS[w.kind].rank;
      if (k >= 0 && (r > top || (r === top && k > g))) {
        g = k;
        top = r;
      }
    }
    list.push(t, g);
  }
  const out = L.lay('way', list);
  if (out.length) L._nav?.patch(out);
  return out;
}
const tiles_from = (c, w, a, b) => {
  const S = shape(c, w);
  return S.tiles.filter((t, i) => S.at[i] >= a - 1e-6 && S.at[i] <= b + 1e-6);
};
// All of them, after a load and before the ground that was saved is read.
export function lay_ways(c) {
  if (!c.full || !c.land?.earth) return;
  c.land._ways = null;
  relay(c, tie(c).on.keys());
}
save_key('ways', {
  fresh: () => [],
  // what a search has found so far counts only while the ground is as it was
  pack: (v, c) =>
    (v || []).map((w) => {
      const h = w.seek && hunts.get(w);
      return h && h.rev !== rev(c) ? { ...w, seek: { n: 0, times: w.seek.times + 1 } } : w;
    }),
});

// ---------------------------------------------------------------- in the road net
// One line that changes when anything about the ways that run does.
function sig(c) {
  let s = '';
  for (const w of c.ways)
    if (w.p >= 1) {
      s += w.id + w.kind[0] + runs(c, w);
      for (const g of w.gaps) s += '!' + g.s;
      s += ' ';
    }
  return s;
}
function into_net(c, net) {
  const now = sig(c);
  if (net.sig === now) return;
  net.sig = now;
  const L = c.land,
    list = [],
    more = [];
  let at = net.made.n;
  for (const w of c.ways) {
    const by = runs(c, w),
      W = WAYS[w.kind];
    if (!by || !W.net) continue;
    const S = shape(c, w),
      pts = S.nodes.map((q, i) => ({
        x: q.x,
        y: q.y,
        t: q.t,
        gap: i > 0 && w.gaps.some((g) => q.s >= g.s - GAP / 2 && S.nodes[i - 1].s <= g.s + GAP / 2),
      })),
      to = [],
      near = (p, r) =>
        nearby(L._lanes, p, r)
          .filter((k) => dist(net.net[k], p) < r)
          .sort((i, j) => dist(net.net[i], p) - dist(net.net[j], p) || i - j);
    pts.forEach((p, i) => {
      const last = i === 0 || i === pts.length - 1;
      if (last) for (const k of near(p, 14).slice(0, 1)) to.push([i, k]);
      if (!W.train) for (const k of near(p, 1.6)) to.push([i, k]);
    });
    list.push({ rate: { foot: W.net, motor: W.net_motor || W.net, by: W.train ? by : '', train: !!W.train }, pts, to, ends: !!W.train });
    // from open country one can step onto a road anywhere, but into a train only at a station
    if (!W.train) pts.forEach((p, i) => (more[at + i] = p));
    at += pts.length;
  }
  net.set_ways(list);
  net.more = more.length ? buckets(more) : null;
}

// ---------------------------------------------------------------- how fast
const wheels = (k) => {
  const r = row_of(k);
  return !!r && (r.age >= 5 || (r.age === 4 && r.body !== 'foot')); // from the fifth age on everybody rides in trucks
};
export const all_wheels = (units) => {
  let any = false;
  for (const k in units)
    if (units[k] > 0) {
      if (!wheels(k)) return false;
      any = true;
    }
  return any;
};
// For c.way(from, to, owner, mode)
export const mode_of_army = (c, a) => (c.full && all_wheels(a.units) ? 'motor' : '');
export const mode_of_cart = (c, owner) => (c.full && age_of(c, owner) >= 4 ? 'motor' : '');
// The rail somebody rides on who is at p and goes on to `next`, or null.
function ride(c, owner, p, next) {
  const on = c.land._ways?.on;
  if (!on || !next) return null;
  const l = on.get(c.land.tile(p));
  if (!l) return null;
  for (const [w] of l) if (WAYS[w.kind].train && on.get(c.land.tile(next))?.some((x) => x[0] === w) && runs(c, w) === owner) return w;
  return null;
}
const PACE = { [G.DIRT]: WAYS.track.speed, [G.ROAD]: 2, [G.BRIDGE]: 2, [G.PAVED]: WAYS.paved.speed, [G.MARSH]: 0.6, [G.FERRY]: 0.35, [G.SEA]: 0.35 };
const more = (c, key, owner) => 1 + (fx(c, key, owner) || 0) / 100;
const highway = (c, owner, motor) => (motor ? WAYS.highway.motor * more(c, 'speed.highway', owner) : WAYS.highway.speed);
function train(c, w, owner, men) {
  // more men than one train holds wait for the next: a seventh slower for each more, never below half
  const more_men = c.wonders?.some((x) => x.kind === 'grandline' && x.done && x.owner === owner) ? 2 : 1,
    n = Math.max(1, Math.ceil(men / ((age_of(c, owner) >= 5 ? 200 : WAYS[w.kind].men) * more_men))); // nobody aboard is no faster than one train
  return WAYS[w.kind].speed * more(c, 'speed.rail', owner) * Math.max(0.5, 1 - (n - 1) / 7);
}
// How many times faster than on open ground an army goes where it is now (campaign.speed_of). a.path[0] says whether it rides on.
export function ground_pace(c, a, g = c.land.ground_at(a.p)) {
  const w = ride(c, a.owner, a.p, a.path?.[0]);
  if (w) return train(c, w, a.owner, count(a.units));
  return g === G.HIGHWAY ? highway(c, a.owner, all_wheels(a.units)) : (PACE[g] ?? 1);
}
// Its speed is reckoned once a second; what a train does in a second is too much for that, so also whenever the ground is another.
export function step_pace(c, a) {
  if (a.sea) return;
  const w = ride(c, a.owner, a.p, a.path[0]),
    on = w ? 100 + w.id * 16 + WAYS[w.kind].rank : c.land.ground_at(a.p); // the same line made better is another pace
  if (on === a.on) return;
  a.on = on;
  a.speed = c.speed_of(a);
}
// A cart's own speed is that on a road.
export function cart_pace(c, k) {
  const L = c.land;
  if (!c.full || !L._ways) return 1;
  const w = ride(c, k.owner, k.p, k.path[0]);
  if (w) return train(c, w, k.owner, 0) / WAYS.road.speed;
  const g = L.ground_at(k.p);
  return g === G.PAVED ? WAYS.paved.speed / 2 : g === G.HIGHWAY ? highway(c, k.owner, age_of(c, k.owner) >= 4) / 2 : 1;
}
export const on_train = (c, k) => !!(c.full && c.land._ways && ride(c, k.owner, k.p, k.path?.[0]));
// Bread comes farther by rail: 1.6 when a line of this place, or one joined to it by rail, passes the army.
export function rail_reach(c, pl, a) {
  if (!c.full || !c.ways?.some((w) => WAYS[w.kind].train && runs(c, w) === a.owner)) return 1;
  for (const w of c.ways)
    if (WAYS[w.kind].train && runs(c, w) === a.owner && shape(c, w).nodes.some((q) => dist(q, a.p) < 24))
      if (w.a === pl.id || w.b === pl.id || joined_by(c, pl.id, w.a, 'train')) return 1.6;
  return 1;
}

// ---------------------------------------------------------------- who is joined with whom
export const ways_of = (c, owner = '') => c.ways.filter((w) => !owner || w.owner === owner);
export function way_at(c, p, r = 3) {
  let best = null;
  for (const w of c.ways) {
    if (!w.pts) continue;
    for (const q of shape(c, w).nodes) {
      const d = dist(q, p);
      if (d < r) {
        r = d;
        best = w;
      }
    }
  }
  return best;
}
// Is there a finished dyke within r tiles?
export const dyke_near = (c, p, r = 8) =>
  c.ways.some((w) => w.kind === 'dyke' && w.pts && shape(c, w).nodes.some((q) => q.s <= w.p * w.len && !in_gap(w, q.s) && dist(q, p) <= r));
export function joined_by(c, a, b, kind = '') {
  if (a === b) return true;
  const L = c.land,
    A = c.places.get(a),
    fits = (k) => {
      if (k === 'dyke') return false;
      if (kind === 'fast') return k !== 'road' && k !== 'paved' && k !== 'bridge';
      if (kind === 'train' || kind === 'rail') return !!WAYS[k].train;
      return !kind || k === kind;
    };
  if (!A || !c.places.has(b)) return false;
  const next = new Map(),
    old = fits('road') ? old_links(c, L.roads || []) : next,
    link = (x, y) => {
      next.has(x) ? next.get(x).push(y) : next.set(x, [y]);
      next.has(y) ? next.get(y).push(x) : next.set(y, [x]);
    };
  for (const w of c.ways || []) if (w.a && w.b && fits(w.kind) && whole(w) && runs(c, w)) link(w.a, w.b);
  const seen = new Set([a]),
    todo = [a];
  for (const x of todo)
    for (const from of old === next ? [next] : [old, next])
      for (const y of from.get(x) || []) {
        if (y === b) return true;
        if (seen.has(y)) continue;
        const o = c.places.get(y);
        if (!o || (o.owner && o.owner !== A.owner)) continue;
        seen.add(y);
        todo.push(y);
      }
  return false;
}
// place -> the places the roads of the old land lead to; asked for every place of a realm in its turn, and these roads never change
const links = new WeakMap(); // the list of roads -> { n, me, to }
function old_links(c, roads) {
  let o = links.get(roads);
  if (!o || o.n !== roads.length || o.me !== c.land.me) {
    links.set(roads, (o = { n: roads.length, me: c.land.me, to: new Map() }));
    const put = (x, y) => (o.to.has(x) ? o.to.get(x).push(y) : o.to.set(x, [y]));
    for (const r of roads)
      if (r.a !== r.b && (r.kind || 'road') === 'road') {
        const a = home_id(c, r.a),
          b = home_id(c, r.b);
        put(a, b);
        put(b, a);
      }
  }
  return o.to;
}

// ---------------------------------------------------------------- finding the line
const rev = (c) => c.land.plan_rev + '/' + c.land.ground_rev,
  EASY = new Set([G.ROAD, G.DIRT, G.BRIDGE, G.PAVED, G.HIGHWAY]),
  SHUT = new Set([G.SEA, G.WALL, G.MOAT, G.RUNWAY, G.FERRY]);
// What a tile costs a road or a rail; 0 = never. steep and hard: rails only, through the hill.
function tolls(land, rail) {
  const { N, ground, hmap } = land,
    M = N + 1,
    block = land.ways()._block,
    old = made(land);
  const steep = (t) => {
    const x = t % N,
      y = (t / N) | 0,
      h = (i, j) => hmap[Math.min(N, Math.max(0, j)) * M + Math.min(N, Math.max(0, i))];
    return Math.hypot(h(x + 3, y) - h(x - 2, y), h(x, y + 3) - h(x, y - 2)) / 5;
  };
  const tunnel = (t) => rail && old[t] !== G.SEA && (old[t] === G.ROCK || steep(t) > STEEP);
  return {
    tunnel,
    price(t) {
      const g = ground[t],
        x = t % N,
        y = (t / N) | 0;
      if ((block[t] && land.pieces.get(block[t])?.kind !== 'gate') || SHUT.has(g) || x < 3 || y < 3 || x > N - 4 || y > N - 4) return 0;
      if (old[t] === G.SEA) return g === G.BRIDGE ? 1 : 0; // over a bridge that was built, not over ice
      if (tunnel(t)) return TUNNEL;
      if (g === G.ROCK) return 0;
      if (g === G.RIVER) return 12;
      if (g === G.RAIL || g === G.BLOCK) return 3;
      if (EASY.has(g)) return rail ? 4 : 0.5; // a rail lies beside the road and leaves it alone
      return (g === G.MARSH ? 3 : 1) + 4 * steep(t);
    },
  };
}
// One line that is being looked for. run(n) goes on until n is reached, counted from the beginning: a tile looked at is 1, a bend 500.
// So n alone says how far it is, however it was cut. pts: undefined = still at it, null = there is none, else its bends.
const TRY = [
  [1.15, 30], // so much dearer than the cheapest way a straight stretch may be, and so many tiles long
  [1.6, 45],
  [9, 60],
];
// Where a road to this place begins: its own end of the roads, or the nearest free point of a road when a house stands there now.
function start_of(c, pl) {
  const L = c.land,
    at = at_of(c, pl),
    block = L.ways()._block,
    net = L._roads().net;
  if (!block[L.tile(at)]) return at;
  let best = at,
    bd = Infinity;
  for (const k of nearby(L._lanes, at, 40)) {
    const d = dist(net[k], at);
    if (d < bd && !block[net[k].t]) {
      bd = d;
      best = V(net[k].x, net[k].y);
    }
  }
  return best;
}
class Hunt {
  constructor(c, kind, a, b) {
    const L = c.land;
    this.land = L;
    this.A = start_of(c, a);
    this.B = start_of(c, b);
    this.rev = rev(c);
    this.T = tolls(L, !!WAYS[kind].train);
    this.S = new LineSearch(L.N, L.tile(this.A), L.tile(this.B), this.T.price, 0.5);
    this.n = 0;
    this.pts = undefined;
  }
  run(until = Infinity) {
    while (this.pts === undefined && this.n < until) {
      if (this.S.way === undefined) {
        this.S.run(until);
        this.n = Math.max(this.S.n, this.n);
        if (this.S.way === null) this.pts = null;
        else if (this.S.way) this.tiles();
      } else {
        this.n += 500;
        this.bend();
      }
    }
    return this;
  }
  tiles() {
    const way = this.S.way,
      { land, A, B, T } = this,
      P = (this.P = way.map((t) => land.centre(t)));
    P[0] = V(A.x, A.y);
    P[P.length - 1] = V(B.x, B.y);
    this.sum = [0];
    for (let i = 1; i < P.length; i++)
      this.sum.push(this.sum[i - 1] + ((T.price(way[i - 1]) || 1) + (T.price(way[i]) || 1)) * 0.5 * dist(P[i - 1], P[i]));
    this.ends = new Set([way[0], way.at(-1)]);
    this.go = 0;
    this.i = 0;
    this.out = [P[0]];
  }
  // from the last bend as far as a straight stretch goes
  bend() {
    const { P, sum, land, out, i } = this,
      [loose, far] = TRY[this.go];
    let best = i + 1,
      n = 0,
      v = 0;
    const step = (t) => {
      const p = t >= 0 ? this.T.price(t) || (this.ends.has(t) ? 1 : 0) : 0;
      n++;
      v += p;
      return p > 0;
    };
    for (let j = i + 2, miss = 0; j < P.length && j <= i + far && miss < 10; j++) {
      n = v = 0;
      if (clear_by(land, P[i], P[j], step) && clear_by(land, P[j], P[i], step) && (v / n) * dist(P[i], P[j]) <= (sum[j] - sum[i]) * loose + 1) {
        best = j;
        miss = 0;
      } else miss++;
    }
    if (best < P.length) out.push(P[best]);
    this.i = best;
    if (best >= P.length - 1) this.pts = out.map((p) => V(Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100));
    else if (out.length >= BENDS) {
      if (++this.go === TRY.length) this.pts = null;
      this.i = 0;
      this.out = [P[0]];
    }
  }
}
// -> { pts, len, units: tiles to pay for } or null
const line_of = (c, h) => (h.pts ? measure(c, h.pts, h.T) : null);
function measure(c, pts, T = null) {
  const o = shape(c, { pts });
  let units = o.len;
  if (T) for (let i = 1; i < o.nodes.length; i++) if (T.tunnel(o.nodes[i].t)) units += (TUNNEL - 1) * (o.nodes[i].s - o.nodes[i - 1].s);
  return { pts, len: o.len, units };
}
// Lines that were asked for: only remembered, never saved. The same answer whenever it is asked.
function plan_of(c, kind, a, b, slice) {
  const M = (c.land._way_plans ||= new Map()),
    key = `${WAYS[kind].train ? 'rail' : 'road'} ${a.id} ${b.id}`;
  let o = M.get(key);
  if (!o || o.h.rev !== rev(c)) {
    if (M.size > 30) M.clear();
    M.set(key, (o = { h: new Hunt(c, kind, a, b) }));
  }
  if (o.line === undefined) {
    o.h.run(slice ? o.h.n + SLICE : Infinity);
    if (o.h.pts === undefined) return undefined;
    o.line = line_of(c, o.h);
  }
  return o.line;
}

// ---------------------------------------------------------------- prices
const up = (x) => Math.max(1, Math.ceil(x - 1e-9));
export function price_way(c, kind, units, by = 'you') {
  const W = WAYS[kind],
    e = age_of(c, by) - 1,
    cost = {},
    from = W.whole || W.price;
  for (const k in from) {
    const n = from[k] * (W.whole ? 1 : units);
    if (k === 'gold') cost[k] = up(n * ERA.cost[e]);
    else if (k === 'stone' || k === 'wood') cost[k] = up((n * ERA.mat[e]) / (W.whole ? ERA.mat[W.whole_age - 1] : 1));
    else cost[k] = up(n);
  }
  return cost;
}
// what a king pays for the same: gold out of what he keeps for building
const in_gold = (c, cost, by) => {
  let n = 0;
  for (const k in cost) n += cost[k] * (k === 'gold' ? 1 : k === 'stone' ? 0.4 : k === 'wood' ? 0.25 : KEY_GOLD * ERA.cost[age_of(c, by) - 1]);
  return Math.ceil(n);
};
function can_pay(c, cost, by) {
  if (by === 'you') return need_key(c, cost, 1, by).why;
  const l = c.lords.get(by);
  return (l?.purse?.build ?? l?.gold ?? 0) >= in_gold(c, cost, by) ? '' : 'There is not enough gold for that.';
}
function pay(c, cost, by) {
  if (by === 'you') return take_key(c, cost, 1, by);
  const l = c.lords.get(by),
    n = in_gold(c, cost, by);
  if (l.purse) l.purse.build = Math.max(0, l.purse.build - n);
  l.gold = Math.max(0, l.gold - n);
  return true;
}
const days_of = (kind, len) => WAYS[kind].days || len / WAYS[kind].day;
const clock = (s) => (s < 100 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min${Math.round(s % 60) ? ` ${Math.round(s % 60)} s` : ''}`);
function walk_time(c, pts, by) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i],
      n = Math.max(1, Math.ceil(dist(a, b) / 4));
    for (let k = 0; k < n; k++) {
      const p = V(a.x + ((b.x - a.x) * (k + 0.5)) / n, a.y + ((b.y - a.y) * (k + 0.5)) / n);
      s += dist(a, b) / n / (WALK * ground_pace(c, { owner: by, p, units: {}, path: [b] }));
    }
  }
  return s;
}

// ---------------------------------------------------------------- the order
const castles = (c, by) => c._list().reduce((n, q) => n + (q.owner === by && q.kind !== 'village' && q.kind !== 'site' ? 1 : 0), 0);
const busy = (c, by) => c.ways.filter((w) => w.owner === by && (w.p < 1 || w.up)).length;
function too_many(c, by) {
  const most = Math.max(1, Math.ceil(castles(c, by) * 1.5));
  if (busy(c, by) >= most)
    return `Your crews are at work on ${busy(c, by)} already. ${most === 1 ? 'One' : most} at a time is all you have people for.`;
  return c.ways.length >= MOST ? 'There are as many roads in the land as it can bear.' : '';
}
const line_kind = (k) => typeof k === 'string' && Object.hasOwn(WAYS, k) && WAYS[k].order !== false;
const known = (c, pl, by) => by !== 'you' || pl.owner === 'you' || known_place(c, pl.id);
const between = (c, a, b, fits) => c.ways.find((w) => ((w.a === a && w.b === b) || (w.a === b && w.b === a)) && fits(w));

export const first_line = (c, by = 'you') => !(c.ways || []).some((w) => w.owner === by && WAYS[w.kind].train);
// The places a first railway could join: your seat and the nearest place of yours on the same land
export function first_pair(c) {
  const a = seat(c),
    M = c.land.mass,
    t = (q) => c.land.tile(at_of(c, q));
  if (!a || a.owner !== 'you' || a.siege) return null;
  const b = c
    .mine()
    .filter((q) => q.id !== a.id && q.kind !== 'site' && q.kind !== 'ruin' && !q.siege && (!M || M[t(q)] === M[t(a)]))
    .sort((p, q) => dist(p.p, a.p) - dist(q.p, a.p) || (p.id < q.id ? -1 : 1))[0];
  return b ? { from: a.id, to: b.id } : null;
}
// Where the station of this place would stand, and what it costs: { p, cost } or { why }
const spots = new WeakMap(); // place -> { rev, p }: looking for ground is dear
function station_at(c, pl) {
  let o = spots.get(pl);
  if (o?.rev !== c.land.plan_rev) spots.set(pl, (o = { rev: c.land.plan_rev, p: c.spot(pl, 'station', { near: at_of(c, pl), inner: 5, outer: 50, tries: 160 }) }));
  if (!o.p) return { why: `No room for a railway station in ${pl.name}. Take something down there first.` };
  const cmd = { do: 'build', place: pl.id, cmd: { do: 'house', kind: 'station', p: o.p, angle: 0 } },
    r = c.preview(cmd);
  return r.ok || /^Not enough [a-z ]+:/.test(r.why || '') ? { cmd, cost: r.cost || {} } : { why: `${pl.name}: ${r.why}` };
}
export function way_look(c, cmd, by = 'you') {
  if (!c.full || !c.land.earth) return no('No roads can be laid in this land.');
  tie(c);
  if (cmd.id !== undefined) return change(c, cmd, by);
  const kind = cmd.kind;
  if (!line_kind(kind)) return no('What should be built?');
  const W = WAYS[kind];
  if (!opened(c, kind, by)) return no(needs_text(c, kind, by));
  const a = c.places.get(cmd.from),
    b = c.places.get(cmd.to);
  let line = null,
    ends = ['', ''],
    need = []; // stations that this order builds too
  if (Array.isArray(cmd.pts)) {
    if (W.train || kind === 'bridge')
      return no(kind === 'bridge' ? 'Choose the two places on either side of the strait.' : 'A railway goes from one place to another. Choose both.');
    const r = drawn(c, kind, cmd.pts, by);
    if (r.why) return no(r.why);
    line = r.line;
    ends = r.ends;
  } else {
    if (kind === 'dyke') return no('Draw the dike along a river or a shore.');
    if (!a || !b || a === b) return no('Choose two places.');
    if (a.owner !== by) return no(`${a.name} is not yours. Begin at a place of yours.`);
    if (!known(c, b, by)) return no('You do not know that place yet.');
    if (W.train && b.owner !== by) return no(`Trains need a station at both ends, and ${b.name} is not yours.`);
    if (by === 'you' && b.owner && b.owner !== 'you' && c.hostile('you', b.owner)) return no(`You are at war with the people of ${b.name}.`);
    if (W.train)
      for (const q of [a, b])
        if (!has_station(c, q)) {
          if (!cmd.stations || W.over || by !== 'you') return no(`${q.name} needs a railway station first.`);
          const s = station_at(c, q);
          if (s.why) return no(s.why);
          need.push({ ...s, id: q.id });
        }
    ends = [a.id, b.id];
    const there = between(c, a.id, b.id, (w) =>
      W.train ? WAYS[w.kind].train : kind === 'bridge' ? w.kind === 'bridge' : !WAYS[w.kind].train && w.kind !== 'bridge',
    );
    if (there) {
      if (there.kind !== kind && WAYS[there.kind].rank <= W.rank) return change(c, { id: there.id, what: 'better', to: kind }, by);
      return no(
        `${there.p < 1 ? 'They are building that already' : 'That is there already'}: ${WAYS[there.kind].name.toLowerCase()} ${name_of(c, there)}.`,
      );
    }
    if (W.over) return no('It is laid over a railway. Build the railway first.');
    if (kind === 'bridge') {
      const f = ferries_of(c.land).find((x) => {
        const p = home_id(c, x.a),
          q = home_id(c, x.b);
        return (p === a.id && q === b.id) || (p === b.id && q === a.id);
      });
      if (!f) return no(`No ferry goes from ${a.name} to ${b.name}. A bridge takes the place of a ferry.`);
      const pts = [f.p, f.q].map((p) => V(p.x, p.y));
      line = measure(c, home_id(c, f.a) === a.id ? pts : pts.reverse());
    } else {
      const M = c.land.mass,
        t = (q) => c.land.tile(at_of(c, q));
      if (M && M[t(a)] !== M[t(b)] && !c.ways.some((w) => w.kind === 'bridge' && whole(w)))
        return no('Water lies between them. Build a bridge over the strait first.');
      line = plan_of(c, kind, a, b, !!cmd.look);
      if (line === undefined) return { ...no('Looking for the best line.'), wait: true };
      if (!line) return no(`There is no way for it from ${a.name} to ${b.name}: rock, water or walls lie between.`);
    }
  }
  const cost = price_way(c, kind, line.units, by),
    days = days_of(kind, line.len),
    rails = { ...cost };
  for (const s of need) for (const k in s.cost) cost[k] = (cost[k] || 0) + Math.ceil(s.cost[k] - 1e-6);
  const out = { cost, rails, stations: need.map((s) => s.id), builds: need.map((s) => s.cmd), line: line.pts, len: line.len, days, rows: [], text: '' };
  if (a && b && W.speed) {
    const old = c.land.road_path(at_of(c, a), at_of(c, b), by),
      was = old.length ? walk_time(c, old, by) : 0,
      is = line.len / (WALK * W.speed);
    out.time = { was, is };
    out.text = `${a.name} to ${b.name}: ${clock(is)}${was > is ? ` instead of ${clock(was)}` : ''} for your army`;
    if (was) out.rows.push({ text: 'The march now, seconds', n: Math.round(was) });
    out.rows.push({ text: 'The march then, seconds', n: Math.round(is) });
  }
  const why = too_many(c, by) || can_pay(c, cost, by);
  return why ? { ...no(why), ...out, ok: false, why } : { ok: true, why: '', ...out, ends };
}
// A line drawn by hand
function drawn(c, kind, P, by) {
  const L = c.land,
    bad = (why) => ({ why });
  if (P.length < 2 || P.length > BENDS || P.some((p) => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || L.tile(p) < 0))
    return bad(`Draw a line with ${BENDS} bends at most.`);
  const pts = P.map((p) => V(Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100)),
    line = measure(c, pts);
  if (line.len < 6) return bad('That is too short.');
  if (line.len > 400) return bad('That is too long. Build it in two parts.');
  const T = tolls(L, false),
    S = shape(c, line),
    dyke = kind === 'dyke';
  let wet = 0;
  for (let i = 0; i < S.nodes.length; i++) {
    const q = S.nodes[i];
    if (dyke) {
      const g = made(L)[q.t];
      if (g === G.SEA || g === G.RIVER) return bad('A dike stands beside the water, not in it.');
      if (water_near(L, q)) wet++;
    } else if (i && !(clear_by(L, S.nodes[i - 1], q, (t) => T.price(t) > 0) && clear_by(L, q, S.nodes[i - 1], (t) => T.price(t) > 0)))
      return bad('Something is in the way: water, rock, a wall or a house.');
  }
  if (dyke && wet < S.nodes.length / 2) return bad('A dike must run along a river or a shore.');
  const near = (p) => c._list().reduce((o, q) => (dist(at_of(c, q), p) < Math.min(o ? dist(at_of(c, o), p) : 18, 18) ? q : o), null),
    ends = [near(pts[0]), near(pts.at(-1))],
    mid = L.place_at(pts[pts.length >> 1]);
  if (![...ends, c.places.get(mid?.id)].some((q) => q?.owner === by)) return bad('Begin near a place of yours.');
  return { line, ends: ends.map((q) => q?.id || '') };
}
function water_near(L, p) {
  for (let y = -8; y <= 8; y += 2)
    for (let x = -8; x <= 8; x += 2) {
      const t = L.tile(V(p.x + x, p.y + y)),
        g = t < 0 ? 0 : made(L)[t];
      if (g === G.SEA || g === G.RIVER) return true;
    }
  return false;
}
// {id, what: 'better' (to?) | 'mend' | 'stop' | 'remove' | 'cut'}
const next_kind = (c, w, by) => {
  let k = WAYS[w.kind].better,
    best = '';
  for (; k; k = WAYS[k].better) if (opened(c, k, by)) best = k;
  return best;
};
function change(c, cmd, by) {
  const w = c.ways.find((x) => x.id === cmd.id);
  if (!w || !w.pts) return no('That way is gone.');
  const W = WAYS[w.kind],
    name = `${W.name} ${name_of(c, w)}`,
    out = { way: w.id, rows: [], text: name };
  if (cmd.what === 'cut') {
    // either side may, when its men stand there
    const near = [...c.armies.values()].some(
      (a) => a.owner === by && !a.sea && !a.fight && count(a.units) > 3 && shape(c, w).nodes.some((q) => dist(q, a.p) < 8),
    );
    if (!near) return no('An army of yours must stand beside it.');
    return { ok: true, why: '', cost: {}, ...out };
  }
  if (w.owner !== by) return no('That is not yours.');
  if (cmd.what === 'stop') return w.p < 1 || w.up ? { ok: true, why: '', cost: {}, ...out } : no('Nobody is working on it.');
  if (cmd.what === 'remove') return { ok: true, why: '', cost: {}, ...out };
  if (cmd.what === 'mend') {
    if (!w.gaps.some((g) => !g.paid)) return no(w.gaps.length ? 'They are mending it already.' : 'Nothing is broken.');
    const cost = { stone: up(MEND.stone * ERA.mat[age_of(c, by) - 1] * w.gaps.filter((g) => !g.paid).length) },
      why = can_pay(c, cost, by);
    return { ...out, ok: !why, why, cost, days: MEND.days };
  }
  if (cmd.what !== 'better') return no('What should be done with it?');
  if (w.p < 1 || w.up) return no('They are still building it.');
  const to = cmd.to && line_kind(cmd.to) ? cmd.to : next_kind(c, w, by);
  if (!to) return no(W.better ? needs_text(c, W.better, by) : 'It cannot be made better.');
  if (!opened(c, to, by)) return no(needs_text(c, to, by));
  if (
    to === w.kind ||
    !!WAYS[to].train !== !!W.train ||
    !WAYS[to].price ||
    WAYS[to].rank < W.rank ||
    w.kind === 'bridge' ||
    w.kind === 'dyke' ||
    w.kind === 'maglev'
  )
    return no('It cannot be made into that.');
  const cost = price_way(c, to, w.len, by),
    why = too_many(c, by) || can_pay(c, cost, by),
    s = (k) => w.len / (WALK * WAYS[k].speed);
  out.rows.push({ text: 'The march now, seconds', n: Math.round(s(w.kind)) }, { text: 'The march then, seconds', n: Math.round(s(to)) });
  return { ...out, ok: !why, why, cost, days: days_of(to, w.len), to, line: w.pts, len: w.len };
}
function begin(c, kind, r, by) {
  const w = {
    ...{ id: c.next++, kind, a: r.ends[0], b: r.ends[1], pts: r.line, len: r.len, p: 0, hp: 1, owner: by, lv: 1, gaps: [], up: null, paid: r.cost },
  };
  c.ways.push(w);
  index(c, w);
  return w;
}
function act(c, cmd, r, by) {
  if (cmd.id === undefined && r.to) cmd = { id: r.way, what: 'better' }; // a better road over the old one between the same two places
  if (cmd.id === undefined) {
    for (const x of r.builds || []) c.do(x);
    if (r.builds?.length) {
      // the stations stand now: the line goes round them
      const l = plan_of(c, cmd.kind, c.places.get(cmd.from), c.places.get(cmd.to), false);
      if (l) r = { ...r, line: l.pts, len: l.len };
    }
    r = { ...r, cost: r.rails || r.cost };
    pay(c, r.cost, by);
    return { id: begin(c, cmd.kind, r, by).id };
  }
  const w = c.ways.find((x) => x.id === cmd.id);
  if (cmd.what === 'cut') {
    const a = [...c.armies.values()].find(
      (x) => x.owner === by && !x.sea && !x.fight && count(x.units) > 3 && shape(c, w).nodes.some((q) => dist(q, x.p) < 8),
    );
    way_hit(c, w.id, a.p, 1);
  } else if (cmd.what === 'stop') w.stop = !w.stop;
  else if (cmd.what === 'mend') {
    pay(c, r.cost, by);
    for (const g of w.gaps) g.paid = 1;
  } else if (cmd.what === 'better') {
    pay(c, r.cost, by);
    w.up = { kind: r.to, p: 0 };
  } else if (cmd.what === 'remove') drop(c, w);
  return { id: w.id };
}
// Taken away: what was not laid yet comes back to the stores.
function drop(c, w) {
  const S = c.vault?.store;
  if (w.owner === 'you' && w.p < 1 && w.paid && S)
    for (const k in w.paid) {
      const n = Math.floor(w.paid[k] * (1 - w.p));
      if (k in S) S[k] += n;
      else c.vault.keys[k] = (c.vault.keys[k] || 0) + n;
    }
  const tiles = shape(c, w).tiles,
    riders = on_it(c, w);
  unindex(c, w);
  c.ways.splice(c.ways.indexOf(w), 1);
  relay(c, tiles);
  turn_back(c, riders);
}
export const WAYS_ops = {
  weight: { way: 2 },
  way(c, cmd, by) {
    const r = way_look(c, cmd, by),
      { ok, why, cost, ...detail } = r;
    if (!ok) return { ok, why, cost, detail };
    // a better kind where one lies already: way_look answers for that one, so that one is made better
    const what = cmd.id === undefined && r.way !== undefined ? { ...cmd, id: r.way, what: 'better' } : cmd;
    return { ok, why, cost, detail, act: () => act(c, what, r, by) };
  },
};

// ---------------------------------------------------------------- harm
// Who is on it or means to go along it
function on_it(c, w) {
  if (!w.pts) return [];
  const on = tie(c).on,
    has = (p) => on.get(c.land.tile(p))?.some((x) => x[0] === w),
    out = [];
  for (const M of [c.armies, c.carts]) for (const a of M.values()) if (a.path.length && !a.path[0].to && a.path.some(has)) out.push(a);
  return out;
}
// They look for another way at once, the first of them in the next step (roads.js).
function turn_back(c, list) {
  if (list.length) c.redo ||= [];
  for (const a of list) {
    a.lost_way = 1;
    if (!c.redo.includes(a.id)) c.redo.push(a.id);
  }
}
export function way_hit(c, id, p, dmg = 1) {
  const w = c.ways.find((x) => x.id === id);
  if (!w?.pts || w.p <= 0) return false;
  tie(c);
  w.hp = Math.max(0, w.hp - dmg);
  if (w.hp > 1e-9) return false;
  w.hp = 1;
  const S = shape(c, w);
  let s = 0,
    bd = Infinity;
  for (const q of S.nodes) {
    const d = dist(q, p);
    if (q.s <= w.p * w.len && d < bd) {
      bd = d;
      s = q.s;
    }
  }
  if (in_gap(w, s) || w.gaps.length >= 12) return false; // cut in twelve places: there is no more to break, and nothing is mended for free
  const riders = on_it(c, w);
  w.gaps.push({ s: Math.round(s * 100) / 100, left: MEND.days * DAY, paid: 0 });
  relay(c, tiles_from(c, w, s - GAP, s + GAP));
  if (w.p >= 1) turn_back(c, riders);
  show(c, 'wreck', p.x, p.y, 0, w.id);
  if (w.owner === 'you')
    c.tell('way', `${WAYS[w.kind].name} ${name_of(c, w)} is cut.${WAYS[w.kind].train ? ' No train runs until it is mended.' : ''}`, p, 'bad');
  return true;
}

// ---------------------------------------------------------------- every ten seconds
function build(c, w, dt) {
  const was = w.p * w.len;
  w.p = Math.min(1, w.p + dt / DAY / days_of(w.kind, w.len));
  if (w.p > 1 - 1e-9) w.p = 1;
  clear_trees(c, relay(c, tiles_from(c, w, was, w.p * w.len)));
  if (w.p < 1) return;
  delete w.paid;
  finished(c, w);
}
function better(c, w, dt) {
  const was = w.up.p * w.len;
  w.up.p = Math.min(1, w.up.p + dt / DAY / days_of(w.up.kind, w.len));
  if (w.up.p > 1 - 1e-9) w.up.p = 1;
  if (w.up.p >= 1) {
    w.kind = w.up.kind;
    w.up = null;
    w.lv++;
    relay(c, shape(c, w).tiles);
    finished(c, w);
  } else relay(c, tiles_from(c, w, was, w.up.p * w.len));
}
function finished(c, w) {
  const m = w.pts[w.pts.length >> 1];
  show(c, 'way_up', m.x, m.y, 0, w.id);
  if (w.owner === 'you')
    c.tell(
      'way',
      `${WAYS[w.kind].name} ${name_of(c, w)} is ready.${WAYS[w.kind].train && !runs(c, w) ? ' No train runs yet: both places must be yours and have a station.' : ''}`,
      m,
      'good',
    );
  if (w.owner === 'you' && c.play && !c.play.train) first_train(c);
}
function clear_trees(c, tiles) {
  const L = c.land,
    cut = [];
  for (const t of tiles) for (const i of L._treeTiles?.get(t) || []) if (L.spots[i].g > 0) cut.push(L.spots[i]);
  if (cut.length === 1) L._cut_down([cut[0]]);
  else L._cut_down(cut);
}
function mend(c, w, dt) {
  let done = false;
  for (const g of w.gaps) {
    const q = shape(c, w).nodes.reduce((o, n) => (Math.abs(n.s - g.s) < Math.abs(o.s - g.s) ? n : o));
    if ([...c.armies.values()].some((a) => dist(a.p, q) < 12 && c.hostile(a.owner, w.owner))) continue; // nobody works beside the enemy
    if (!g.paid) {
      const cost = { stone: up(MEND.stone * ERA.mat[age_of(c, w.owner || 'you') - 1]) },
        near = [w.a, w.b].some((id) => end(c, id)?.owner === w.owner && !end(c, id).siege);
      if (!near || can_pay(c, cost, w.owner)) continue;
      pay(c, cost, w.owner);
      g.paid = 1;
    }
    g.left -= dt;
    if (g.left <= 0) done = true;
  }
  if (!done) return;
  w.gaps = w.gaps.filter((g) => g.left > 0);
  relay(c, shape(c, w).tiles);
  if (!w.gaps.length && w.owner === 'you') c.tell('way', `${WAYS[w.kind].name} ${name_of(c, w)} is mended.`, w.pts[w.pts.length >> 1], 'good');
}
function one_way(c, w, dt) {
  if (!w?.pts) return;
  const a = end(c, w.a),
    b = end(c, w.b);
  if (a && b && a.owner && a.owner === b.owner && a.owner !== w.owner) (w.owner = a.owner), (w.paid = null); // who holds both ends has it; what the other one paid does not come back to him
  if (w.owner !== 'you' && !c.lords.get(w.owner)) return;
  if (w.project && (w.laid || 0) < w.p * w.len) {
    // the line of a huge project: projects.js says how far it is, here it comes onto the ground
    w.gaps ||= [];
    if (!c.land._ways.on.get(shape(c, w).tiles[0])?.some((x) => x[0] === w)) index(c, w);
    clear_trees(c, relay(c, tiles_from(c, w, w.laid || 0, w.p * w.len)));
    w.laid = w.p * w.len;
  }
  if (w.gaps.length) mend(c, w, dt);
  if (w.project && w.p < 1) return;
  if (w.stop || a?.siege || b?.siege) return;
  if (w.p < 1) build(c, w, dt);
  else if (w.up) better(c, w, dt);
}
const ROUND = 200; // steps between two turns
// one = true: the ways themselves have their turn in way_seek, one in each step, so that many of them never make one long step
function first_train(c, quiet = false) {
  const w = c.ways.find((x) => x.p >= 1 && WAYS[x.kind].train && runs(c, x) === 'you');
  if (!w) return;
  c.play.train = { t: quiet ? 0 : c.t, way: w.id };
  if (!quiet) c.tell('way', `The first train leaves ${end(c, w.a).name} for ${end(c, w.b).name}. Everybody has come to look.`, end(c, w.a).p, 'good', 2);
}
export function way_step(c, dt = 10, one = false) {
  if (!c.full || !c.land?.earth) return;
  tie(c);
  if (!one) for (const w of c.ways.slice()) one_way(c, w, dt);
  if (c.play && !c.play.train) first_train(c);
  raiders(c);
  kings(c);
}
on_slot('way_step', (c, dt) => way_step(c, dt, true));
// Raiders who come to a rail tear it up.
function raiders(c) {
  const on = c.land._ways.on;
  if (!on.size) return;
  for (const a of c.armies.values()) {
    if (a.sea || a.fight || a.order?.do !== 'raid' || count(a.units) < 4) continue;
    let hit = null;
    for (let y = -4; y <= 4 && !hit; y++)
      for (let x = -4; x <= 4 && !hit; x++)
        for (const [w] of on.get(c.land.tile(V(a.p.x + x, a.p.y + y))) || [])
          if (WAYS[w.kind].train && w.p >= 1 && !w.gaps.length && c.hostile(a.owner, w.owner)) hit = w;
    if (hit) way_hit(c, hit.id, a.p, 0.5);
  }
}

// ---------------------------------------------------------------- kings build too, one at a time
const hunts = new WeakMap(); // way without a line -> its search
function best_kind(c, by, train) {
  for (const k of train ? ['rail'] : ['highway', 'paved', 'road']) if (opened(c, k, by)) return k;
  return '';
}
function kings(c) {
  const ids = [...c.lords.keys()],
    l = c.lords.get(ids[Math.floor(c.n / 200) % ids.length]);
  if (!l || l.alive === false || l.state === 'exile' || l.state === 'fallen' || busy(c, l.id) || c.ways.length >= MOST - 30) return;
  const mine = c._list().filter((q) => q.owner === l.id && q.kind !== 'site'),
    seat = mine.find((q) => home_id(c, l.id) === q.id) || mine.find((q) => q.kind !== 'village');
  if (!seat || seat.siege) return;
  const rich = (k, len) => (l.purse?.build ?? l.gold) > 1.3 * in_gold(c, price_way(c, k, len, l.id), l.id),
    by_far = (q) => dist(q.p, seat.p),
    same = (q) => !c.land.mass || c.land.mass[c.land.tile(at_of(c, q))] === c.land.mass[c.land.tile(at_of(c, seat))],
    ask = (kind, a, b) => {
      if (!kind || !rich(kind, dist(a.p, b.p) * 1.3)) return false;
      const there = between(c, a.id, b.id, (w) => !WAYS[w.kind].train === !WAYS[kind].train);
      if (there) {
        if (there.owner !== l.id || WAYS[there.kind].rank >= WAYS[kind].rank) return false;
        return c.do({ do: 'way', id: there.id, what: 'better', to: kind, by: l.id }).ok;
      }
      c.ways.push({
        id: c.next++,
        kind,
        a: a.id,
        b: b.id,
        pts: null,
        len: 0,
        p: 0,
        hp: 1,
        owner: l.id,
        lv: 1,
        gaps: [],
        up: null,
        seek: { n: 0, times: 0 },
      });
      return true;
    };
  // from the capital to his castles, with the best he knows
  const to = mine.filter((q) => q !== seat && q.kind !== 'village' && same(q)).sort((a, b) => by_far(a) - by_far(b) || (a.id < b.id ? -1 : 1));
  for (const q of to) {
    const k = best_kind(c, l.id, false);
    if ((k !== 'road' || !joined_by(c, seat.id, q.id)) && ask(k, seat, q)) return;
    if (ask(best_kind(c, l.id, true), seat, q)) return;
  }
  // then toward you, when he means no good
  const war = at_war(c, l.id, 'you');
  if (!war && !((rel(c, l.id, 'you')?.feel || 0) < -30 && rel(c, l.id, 'you')?.met)) return;
  let pick = null,
    bd = 170;
  for (const a of mine)
    if (same(a) && a.kind !== 'village')
      for (const b of c._list())
        if (b.owner === 'you' && b.kind !== 'site' && same(b) && dist(a.p, b.p) < bd) {
          bd = dist(a.p, b.p);
          pick = [a, b];
        }
  if (!pick || between(c, pick[0].id, pick[1].id, (w) => !WAYS[w.kind].train)) return;
  if (ask(best_kind(c, l.id, false), ...pick) && rel(c, l.id, 'you')?.met)
    c.tell('their_way', `${l.name} is building a road from ${pick[0].name} toward ${pick[1].name}.`, pick[0].p, 'warn');
}
// Just opened: a search that was under way stands on the ground as it is now, so that a change in the very next step starts it again, as in the game that was saved.
export function ways_opened(c) {
  if (c.full && c.play && !c.play.train && c.land?.earth) first_train(c, true); // a save from before this was kept: its trains have long been running
  for (const w of c.ways || []) if (w.seek) hunts.set(w, { rev: rev(c) });
}
// Once a step: one of the ways is built or mended on. And the first who waits for a line gets one slice. A save keeps how far it was, and after a load it runs there in one go.
export function way_seek(c) {
  if (!c.ways?.length || !c.land.earth) return;
  tie(c);
  one_way(c, c.ways[c.n % ROUND], ROUND / 20);
  const w = c.ways.find((x) => x.seek);
  if (!w) return;
  const a = end(c, w.a),
    b = end(c, w.b),
    gone = () => void c.ways.splice(c.ways.indexOf(w), 1);
  if (!a || !b || a.owner !== w.owner) return gone();
  let h = hunts.get(w);
  if (h && h.rev !== rev(c)) {
    // the ground is another: from the beginning
    w.seek.times++;
    w.seek.n = 0;
    h = null;
  }
  if (w.seek.times > 8) return gone();
  if (!h?.run) {
    hunts.set(w, (h = new Hunt(c, w.kind, a, b)));
    h.run(w.seek.n);
  }
  h.run((w.seek.n += SLICE));
  if (h.pts === undefined) return;
  hunts.delete(w);
  const line = line_of(c, h),
    cost = line && price_way(c, w.kind, line.units, w.owner);
  if (!line || can_pay(c, cost, w.owner)) return gone();
  pay(c, cost, w.owner);
  delete w.seek;
  w.pts = line.pts;
  w.len = line.len;
  w.paid = cost;
  index(c, w);
}

// ---------------------------------------------------------------- what a sensible player does
export function bot_ways(c, style = 'steady') {
  if (!c.full || !c.land.earth || too_many(c, 'you')) return;
  const seat = c.places.get(c.play?.seat || 'home');
  if (!seat || seat.owner !== 'you' || seat.siege) return;
  const S = c.vault?.store || seat.store,
    room = style === 'builder' ? 1.5 : 3, // so many times the price must lie in the stores
    to = c
      .mine()
      .filter((q) => q !== seat && q.kind !== 'site' && !q.siege && dist(q.p, seat.p) < 260)
      .sort((a, b) => dist(a.p, seat.p) - dist(b.p, seat.p));
  for (const kind of ['road', 'paved', 'rail', 'maglev', 'highway'])
    for (const q of to) {
      if (!opened(c, kind, 'you')) break;
      if (kind === 'road' && joined_by(c, seat.id, q.id)) continue;
      if (kind === 'paved' && q.kind === 'village') continue;
      const guess = price_way(c, kind, dist(q.p, seat.p) * 1.3);
      if (Object.keys(guess).some((k) => k in S && S[k] < guess[k] * room)) continue;
      const cmd = { do: 'way', kind, from: seat.id, to: q.id };
      if (between(c, seat.id, q.id, (w) => w.kind === kind || w.p < 1 || w.up)) continue;
      const r = c.do(cmd);
      if (r.ok) return r;
      if (/railway station/.test(r.why)) break;
    }
}
Object.assign(RIDE, { PACE, lay_ways, joined_by, ways_of, way_hit, way_seek, mode_of_army, mode_of_cart, rail_reach });
