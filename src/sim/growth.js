// How a place grows old and new: its size (tiers), houses that turn modern by themselves, the old heart that stays, and the order `modernize`
// for everything else. Details: docs/full/world.md 6.1 to 6.3. What a modern building does more of stands in upgrade.js (BY_ERA).
// Ages count 1 to 7 outside; here era = age - 1. piece.era = the age a building is of, piece.keep_old = it never goes past era 1.
// Kept on a place: pl.tier_top (the largest it was), pl.renew (share of the next house), pl.modern [{id, to, t}] (what the player had made new).
import { Defs } from './defs.js';
import { ERA, SKIN } from './eras.js';
import { G } from './world.js';
import { Over } from './over.js';
import { stands, flows, caps } from './city.js';
import { busy, refresh, forget, gain_of, kind_of, is_fort, era_of, heart_gold, house_limit, PULL, HOUSES, TIERS, tier_of } from './upgrade.js';
import { on_slot } from './slots.js';
import { add_news, new_words } from './news.js';
import { save_key } from './save.js';

// These stand in upgrade.js, because city.js needs them and this file needs save.js, which needs city.js.
export { era_of, heart_gold, house_limit, PULL, HOUSES, TIERS, tier_of };

const C = Defs.CITY,
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  no = (why) => ({ ok: false, why, cost: {}, rows: [] }),
  some = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// ---------------------------------------------------------------- the old heart
export const HEART = 16; // tiles round the first keep
const keep_of = (c, pl) => c.land.pieces.get(c.land.places.get(pl.id)?.keep);
// keep_old: true = the old town, it may still reach the second age · 2 = your own word, it stays exactly as it is
const limit = (q, era) => q.keep_old === 2 ? Math.min(q.era || 0, era) : (q.kind === 'keep' || q.keep_old ? Math.min(1, era) : era);
const wonder = (q) => q.kind === 'house' && !!Defs.HOUSE[q.sub].wonder;
const swap = (c, q, change) => {
  const n = Object.assign(q.copy(), change).fit();
  c.land.pieces.set(q.id, n);
  return n;
};
const in_heart = (q, k) => q === k || (!q.dead && q.kind !== 'trap' && !wonder(q) && (q.era || 0) <= 1 && dist(q.p, k.p) <= HEART);
// The age a piece here can be brought to. What is about to become the old town counts as the old town already.
const goal = (c, pl, era) => {
  const k = keep_of(c, pl);
  return (q) => (era && k && !k.keep_old && q.keep_old !== 2 && in_heart(q, k) ? 1 : limit(q, era));
};
// Once, when the first new age begins: what stands round the keep is the old town from now on. The keep itself carries the mark that this is done.
function mark_heart(c, pl) {
  const k = keep_of(c, pl);
  if (!k || k.keep_old) return false;
  for (const q of c.land.of_place(pl.id))
    if (in_heart(q, k) && q.keep_old !== 2) swap(c, q, { keep_old: true });
  return true;
}
// ---------------------------------------------------------------- houses, by themselves
const homes_left = (c, pl, era) =>
  c.land.at_place(pl.id).filter((q) => q.sub === 'house' && q.kind === 'house' && q.sound() && !q.job && (q.era || 0) < limit(q, era));
export const house_price = (era) => ({ wood: Math.ceil(8 * ERA.mat[era]), stone: Math.ceil(8 * ERA.mat[era]) });
// A store that is small must not stop them for ever: half of what it can hold is enough.
const reserve = (pl, era) => Math.max(house_price(era).wood, Math.min(60 * ERA.mat[era], (pl.cap?.goods || 0) / 2));
// Why no house turns modern just now, in one sentence. '' = nothing in the way, or nothing to do.
export function house_wait(c, pl) {
  const L = pl.owner === 'you' ? homes_left(c, pl, era_of(c, pl.owner)) : [];
  if (!L.length) return '';
  if (busy(c, pl)) return 'Old houses wait for peace.';
  if (pl.mood <= 50) return `Old houses are made new when the mood is above 50. It is ${Math.round(pl.mood)}.`;
  const need = Math.ceil(reserve(pl, L.reduce((n, q) => Math.min(n, q.era || 0), 6) + 1)),
    k = ['wood', 'stone'].find((g) => pl.store[g] < need);
  return k ? `Old houses are made new when you have ${need} ${k}. You have ${Math.floor(pl.store[k])}.` : '';
}
// The newest street first, from its middle outwards.
function next_house(L) {
  const oldest = L.reduce((n, q) => Math.min(n, q.era || 0), 6);
  L = L.filter((q) => (q.era || 0) === oldest);
  const last = L.reduce((a, q) => (q.id > a.id ? q : a)),
    street = L.filter((q) => dist(q.p, last.p) < 12);
  const mid = { x: 0, y: 0 };
  for (const q of street) {
    mid.x += q.p.x / street.length;
    mid.y += q.p.y / street.length;
  }
  return street.reduce((a, q) => (dist(q.p, mid) < dist(a.p, mid) - 1e-9 ? q : a));
}
function houses(c, pl, era, dt, most) {
  const L = homes_left(c, pl, era);
  if (!L.length) {
    delete pl.renew;
    return 0;
  }
  const all = c.land.at_place(pl.id).reduce((n, q) => n + (q.kind === 'house' && q.sub === 'house' && !q.dead ? 1 : 0), 0),
    mine = pl.owner === 'you';
  pl.renew = Math.min(2, (pl.renew || 0) + ((1 + all / 12) * dt) / C.day);
  let n = 0;
  while (pl.renew >= 1 && n < most && L.length) {
    const q = next_house(L),
      to = (q.era || 0) + 1,
      price = house_price(to),
      S = pl.store;
    if (mine) {
      const need = reserve(pl, to);
      if (pl.mood <= 50 || S.wood < need || S.stone < need) break;
      for (const k in price) S[k] -= price[k];
    }
    pl.renew--;
    n++;
    forget(c.land, new Set([q.id]), true);
    const now = swap(c, q, { era: to });
    if (to < limit(now, era)) L[L.indexOf(q)] = now;
    else L.splice(L.indexOf(q), 1);
  }
  return n;
}

// The first morning of an age: one more building of this place is new, a gift of the quiet years ({do:'age', what:'dawn'}, ages.js). Homes and small work
// places, the nearest to `at` first, so that the change stands together where the camera lands. The building, or null.
const GIFT = new Set(['house', 'market', 'tavern', 'smithy', 'bakery', 'mill', 'granary', 'storehouse', 'scriptorium', 'chapel', 'butcher', 'bell', 'brewery', 'weaver', 'mason', 'farm']);
const gifts = (c, pl, era) => {
  const top = goal(c, pl, era);
  return c.land.at_place(pl.id).filter((q) => q.kind === 'house' && GIFT.has(q.sub) && q.sound() && !q.job && !pl.modern?.some((x) => x.id === q.id) && (q.era || 0) < top(q));
};
// where most of them stand close together: { x, y }. Writes nothing
export function dawn_spot(c, pl) {
  const L = gifts(c, pl, era_of(c, pl.owner)).filter((q) => q.sub !== 'farm'), // a field shows little, and lies outside
    worth = (q) => L.reduce((n, o) => n + (dist(o.p, q.p) < 12 ? (o.sub === 'house' ? 1.5 : 1) : 0), 0) - dist(q.p, pl.p) / 60;
  let best = null,
    b = 0;
  for (const q of L) {
    const v = worth(q);
    if (!best || v > b) (best = q), (b = v);
  }
  return best ? { x: best.p.x, y: best.p.y } : { x: pl.p.x, y: pl.p.y };
}
export function dawn_house(c, pl, at = pl.p) {
  const era = era_of(c, pl.owner);
  if (!era || busy(c, pl)) return null;
  mark_heart(c, pl);
  const L = gifts(c, pl, era);
  if (!L.length) return null;
  const q = L.reduce((a, o) => (dist(o.p, at) < dist(a.p, at) - 1e-9 ? o : a));
  forget(c.land, new Set([q.id]), true);
  const now = swap(c, q, { era: limit(q, era) });
  refresh(c, pl);
  c._stands.delete(pl.id);
  c.land._touch(false);
  return now;
}

// ---------------------------------------------------------------- everything else, by order
const TWO = 2, // so many are made new at once
  EACH = 0.25 * C.day; // seconds for one
const FIRST = ['farm', 'mill', 'bakery', 'pasture', 'woodcutter', 'quarry', 'mine', 'market']; // with "all": bread first
const rank = (q) => (FIRST.indexOf(q.sub) + FIRST.length + 1) % (FIRST.length + 1);
const old_ones = (c, pl, era, kind) => {
  const at = new Set((pl.modern || []).map((x) => x.id)),
    to = goal(c, pl, era);
  return c.land
    .at_place(pl.id)
    .filter(
      (q) =>
        !q.dead &&
        q.kind !== 'trap' &&
        q.sub !== 'house' &&
        !wonder(q) &&
        !at.has(q.id) &&
        (q.era || 0) < to(q) &&
        (kind === 'all' ? q.kind === 'house' : kind === 'wall' ? is_fort(q) : kind_of(q) === kind),
    );
};
// What can be made new here: { n, houses, kinds: {farm: 3, ...} }. Walls, towers and gates count as `wall`.
export function old_buildings(c, pl) {
  const era = era_of(c, pl.owner),
    o = { n: 0, houses: 0, kinds: {} };
  if (!era || pl.kind === 'site') return o;
  o.houses = homes_left(c, pl, era).length;
  for (const q of [...old_ones(c, pl, era, 'all'), ...old_ones(c, pl, era, 'wall'), ...old_ones(c, pl, era, 'keep')]) {
    const k = is_fort(q) ? 'wall' : kind_of(q);
    o.kinds[k] = (o.kinds[k] || 0) + 1;
    o.n++;
  }
  return o;
}
export const era_name = (kind, era) => SKIN[kind]?.[era] || Defs.HOUSE[kind]?.name || kind[0].toUpperCase() + kind.slice(1);
const GOODS = ['stone', 'wood', 'gold'];
function price_of(q, era) {
  let v = Object.assign(q.copy(), { era: 0, level: 1 }).value();
  if (q.kind === 'keep' && q.stage < 2) v = { stone: 120, wood: 60, gold: 30 }; // nobody paid for a small keep: what land.js takes for mending one
  return {
    stone: Math.ceil((v.stone * ERA.mat[era]) / 2),
    wood: Math.ceil((v.wood * ERA.mat[era]) / 2),
    gold: Math.ceil((v.gold * ERA.cost[era]) / 2),
  };
}
// What it costs to make these new, without the long look at what it brings: { n, can (as many as the store pays for now), cost of all }
export function old_price(c, pl, kinds = ['all', 'wall', 'keep']) {
  const era = era_of(c, pl.owner),
    o = { n: 0, can: 0, hurt: 0, cost: { stone: 0, wood: 0, gold: 0 } }; // hurt: these must be mended first and are not in the price
  if (!era || pl.kind === 'site') return o;
  const top = goal(c, pl, era);
  for (const kind of kinds)
    for (const q of old_ones(c, pl, era, kind)) {
      if (!q.sound()) {
        o.hurt++;
        continue;
      }
      const b = price_of(q, top(q));
      o.n++;
      for (const k of GOODS) o.cost[k] += b[k];
      if (GOODS.every((k) => o.cost[k] <= pl.store[k])) o.can++;
    }
  return o;
}
// one building: 'old' (can be made new), 'busy' (is being made new), 'kept' (stays as it is), '' = nothing to say
export function old_state(c, q) {
  const pl = c.places.get(q.place),
    era = pl && era_of(c, pl.owner);
  if (!era || q.dead || q.kind === 'trap' || wonder(q)) return '';
  if (pl.modern?.some((x) => x.id === q.id)) return 'busy';
  if (q.keep_old && q.kind !== 'keep') return 'kept';
  return (q.era || 0) < goal(c, pl, era)(q) ? 'old' : '';
}
// A day of the place with other pieces, the mean of the four seasons, with today's people. Changes nothing.
function a_day(c, pl, pieces) {
  const land = Object.assign(Object.create(c.land), { pieces }),
    copy = Object.assign(Object.create(c), { land, _stands: new Map() }),
    p = { ...pl, yields: { ...pl.yields } },
    s = stands(copy, p),
    o = { food: 0, wood: 0, stone: 0, iron: 0, gold: 0 };
  for (let i = 0; i < 4; i++) {
    const f = flows(copy, p, s, null, i).f;
    for (const k in o) o[k] += f[k] / 4;
  }
  const cap = caps(p, s);
  return { ...o, space: cap.food, room: cap.goods };
}
const ROWS = {
  food: 'Food a day',
  wood: 'Wood a day',
  stone: 'Stone a day',
  iron: 'Iron a day',
  gold: 'Gold a day',
  learn: 'Learning a day',
  serves: 'People served',
  space: 'Room for food',
  room: 'Room for each good',
};
export function modernize_preview(c, cmd = {}, by = 'you', pl = c?.places?.get(cmd.place)) {
  if (!c?.places) return no('');
  if (!pl || pl.owner !== by) return no('Choose a place of your own.');
  const era = era_of(c, by),
    one = cmd.id === undefined ? null : c.land.pieces.get(cmd.id), // {id}: this building alone
    kind = one ? (is_fort(one) ? 'wall' : kind_of(one)) : cmd.kind;
  if (cmd.id !== undefined && one?.place !== pl.id) return no('Choose a building of your own.');
  if (!era) return no('This comes with the next age.');
  if (pl.kind === 'site') return no('Nothing here can be made new.');
  if (kind === 'house') return no(house_wait(c, pl) || 'Houses upgrade on their own.');
  if (typeof kind !== 'string' || !(kind === 'all' || ['wall', 'tower', 'gate', 'keep'].includes(kind) || Object.hasOwn(Defs.HOUSE, kind)))
    return no('Choose a kind of building.');
  const all = old_ones(c, pl, era, kind).filter((q) => !one || q.id === one.id).sort((a, b) => rank(a) - rank(b) || a.id - b.id),
    list = all.filter((q) => q.sound());
  if (!all.length)
    return no(
      pl.modern?.length
        ? 'The builders are at it already.'
        : kind === 'all'
          ? 'Everything here is new, or belongs to the old town.'
          : 'None of these are old.',
    );
  if (!list.length) return no('Mend them first.');
  if (busy(c, pl)) return no('Wait until the siege is over.');
  // as many as the store can pay for, one after another; one stays in, to say what is missing
  // a king pays all in gold, at the price of the market, as he does for improvements
  const top = goal(c, pl, era),
    mine = by === 'you',
    S = mine ? pl.store : c.lords.get(by);
  if (!S) return no('Choose a place of your own.');
  const bills = list.map((q) => {
      const b = price_of(q, top(q));
      return mine ? b : { stone: 0, wood: 0, gold: Math.ceil(b.gold + b.stone * C.price.stone[0] + b.wood * C.price.wood[0]) };
    }),
    cost = { stone: 0, wood: 0, gold: 0 },
    of = list.length;
  let n = 0;
  while (n < of && GOODS.every((k) => !bills[n][k] || cost[k] + bills[n][k] <= S[k])) {
    for (const k of GOODS) cost[k] += bills[n][k];
    n++;
  }
  if (!n) {
    const lack = GOODS.find((k) => bills[0][k] > S[k]);
    return { ...no(`You need ${bills[0][lack]} ${lack} for the first one. You have ${Math.floor(S[lack])}.`), cost: bills[0], n: 0, of };
  }
  list.length = n;
  const wait = (pl.modern || []).reduce((t, x) => t + EACH - x.t, 0),
    time = (Math.ceil(n / TWO) * EACH) / C.day,
    days = time + wait / TWO / C.day,
    rows = [];
  if (mine) {
    const over = new Over(c.land),
      sum = { learn: 0, serves: 0 };
    for (const q of list) {
      const to = Object.assign(q.copy(), { era: top(q) });
      over.set(q.id, to);
      for (const k in sum) sum[k] += gain_of(to, k) - gain_of(q, k);
    }
    const a = a_day(c, pl, new Over(c.land)),
      b = a_day(c, pl, over);
    for (const k in ROWS) {
      const d = Math.round(k in sum ? sum[k] : b[k] - a[k]);
      if (d) rows.push({ id: k, text: ROWS[k], n: d });
    }
    rows.sort((x, y) => Math.abs(y.n) - Math.abs(x.n));
  }
  const what = one ? (is_fort(one) ? 'New and stronger' : era_name(kind, top(one))) : kind === 'all' ? some(n, 'building') : kind === 'wall' ? some(n, 'piece of wall', 'pieces of wall') : `${n} x ${era_name(kind, era)}`;
  return {
    ok: true,
    cost,
    rows,
    n,
    of,
    days,
    detail: { rows, n, of, days }, // what c.preview() hands on
    why: `${n < of ? `You can pay for ${n} of ${of} now. ` : ''}${what}, ready in ${Math.round(days * 10) / 10} days. Work goes on meanwhile.${mine && !rows.length ? ' It looks new and does the same as before.' : ''}`,
    act: () => {
      for (const k of GOODS) if (cost[k]) S[k] -= cost[k];
      (pl.modern ||= []).push(...list.map((q) => ({ id: q.id, to: top(q), t: 0 })));
      return { n };
    },
  };
}
// All that is being made new here, at once: gold for what is left of the time, as much again as it cost. { n, gold, act }
export function rush_new(c, pl) {
  const L = (pl.modern || []).filter((x) => c.land.pieces.get(x.id)?.sound() && !c.land.pieces.get(x.id).job),
    worth = (b) => b.gold + (b.stone * C.price.stone[0] + b.wood * C.price.wood[0]) * ERA.cost[era_of(c, pl.owner)];
  return {
    n: L.length,
    gold: L.reduce((n, x) => n + worth(price_of(c.land.pieces.get(x.id), x.to)) * Math.max(0, 1 - x.t / EACH), 0),
    act: () => {
      for (const x of L) x.t = EACH;
      for (let i = 0; i < L.length && pl.modern?.length && works(c, pl, 0, L.length); i++);
    },
  };
}
function works(c, pl, dt, most) {
  const done = [],
    L = pl.modern.filter((x) => c.land.pieces.get(x.id) && !c.land.pieces.get(x.id).dead);
  let at = 0;
  for (const x of L) {
    const q = c.land.pieces.get(x.id);
    if (!q.sound() || q.job) continue; // it waits for the masons, or for the builders who improve it
    x.t += dt;
    if (x.t >= EACH - 1e-6 && done.length < most) done.push(x);
    if (++at === TWO) break;
  }
  if (!done.length && L.length === pl.modern.length) return 0;
  forget(c.land, new Set(done.map((x) => x.id)), true);
  for (const x of done) {
    const q = c.land.pieces.get(x.id);
    swap(c, q, { era: Math.max(q.era || 0, x.to) });
  }
  const left = L.filter((x) => !done.includes(x));
  if (left.length) pl.modern = left;
  else {
    delete pl.modern;
    if (pl.owner === 'you' && done.length) {
      const text = new_words(c, [`The new buildings at ${pl.name} are ready.`, `More new buildings stand at ${pl.name}.`]);
      c.tell('modern', text, pl.p, 'good', 1);
    }
  }
  refresh(c, pl);
  return done.length;
}

// ---------------------------------------------------------------- streets
// Roads as the land was made, inside a place, turn to paving at tier 2 and stay so. c.streets = the ids; the ground follows from them after a load.
const REACH = 24;
function pave(c, id) {
  const w = c.land,
    q = w.places.get(id);
  if (!q || G.PAVED === undefined || !w.lay) return [];
  const made = w._made || w.base,
    out = [],
    r = Math.max(REACH, q.r || 0),
    x = Math.floor(q.p.x + w.HALF),
    y = Math.floor(q.p.y + w.HALF);
  for (let j = Math.max(0, y - r); j <= Math.min(w.N - 1, y + r); j++)
    for (let i = Math.max(0, x - r); i <= Math.min(w.N - 1, x + r); i++)
      if (made[j * w.N + i] === G.ROAD && Math.hypot(i - x, j - y) <= r) out.push(j * w.N + i, G.PAVED);
  return out.length ? w.lay('block', out) : [];
}
export function main_streets(c, pl) {
  if (!c?.full || !pl || tier_of(pl) < 2 || (c.streets ||= []).includes(pl.id)) return [];
  c.streets.push(pl.id);
  return pave(c, pl.id);
}
save_key('streets', { fresh: () => [], lay: (c) => (c.streets || []).forEach((id) => pave(c, id)) });

// ---------------------------------------------------------------- every ten seconds, for all places
function feast(c, pl) {
  const t = tier_of(pl);
  if (pl.tier_top === undefined) pl.tier_top = t; // it was this large when it became yours
  if (t <= pl.tier_top) return;
  pl.tier_top = t;
  pl.joy = Math.min(20, (pl.joy || 0) + 6);
  pl.joy_why = 'A feast for the growing town';
  c.tell('tier', TIERS[t].line(pl.name), pl.p, 'good', 2);
}
const MOST = 12; // pieces changed in one step, over the whole land; the rest keeps its share and comes next time
export function age_houses(c, dt = 10) {
  if (!c?.full) return;
  const P = c._list(),
    from = Math.floor(c.n / 200) % P.length;
  let left = MOST,
    paved = false,
    changed = false;
  for (let i = 0; i < P.length; i++) {
    const pl = P[(from + i) % P.length];
    if (!pl.owner || pl.kind === 'site') continue;
    if (pl.owner === 'you') {
      feast(c, pl);
      if (!paved && tier_of(pl) > 1 && !c.streets?.includes(pl.id)) {
        main_streets(c, pl);
        paved = true;
      }
    }
    const era = era_of(c, pl.owner);
    if (!era || (left <= 0 && !pl.modern) || busy(c, pl) || !c.land.at_place(pl.id).length) continue;
    if (left > 0 && mark_heart(c, pl)) changed = true;
    if (pl.modern) left -= works(c, pl, dt, left); // work goes on in every place, also when no more can be finished in this step
    const n = left > 0 ? houses(c, pl, era, dt, left) : 0;
    if (n) {
      left -= n;
      changed = true;
      c._stands.delete(pl.id);
      if (pl.owner === 'you') c.count.better += n;
    }
  }
  if (changed) c.land._touch(false);
}
on_slot('age_houses', age_houses);
add_news({ tier: { w: 2 }, modern: { w: 1, grp: 'build' } });

// ---------------------------------------------------------------- orders
export const GROWTH_ops = {
  weight: { modernize: 2, keep_old: 1 },
  modernize: (c, cmd, by, pl) => modernize_preview(c, cmd, by, pl || undefined),
  keep_old(c, cmd, by) {
    const q = c.land.pieces.get(cmd.id),
      pl = q && c.places.get(q.place),
      on = cmd.on !== false;
    if (!pl || pl.owner !== by || q.dead || q.kind === 'trap' || wonder(q)) return no('Choose a building of your own.');
    if (q.kind === 'keep') return no('The old keep always stays as it is.');
    if (!!q.keep_old === on) return no(on ? 'It is kept as it is already.' : 'It may be made new already.');
    if (busy(c, pl)) return no('Wait until the siege is over.');
    if (on && pl.modern?.some((x) => x.id === q.id)) return no('It is paid for and being made new right now.');
    return {
      ok: true,
      cost: {},
      rows: [],
      why: on ? 'It stays as it is, whatever the age.' : q.sub === 'house' ? 'It will be made new like the other houses.' : 'It can be made new now.',
      act: () => {
        swap(c, q, { keep_old: on && 2 });
        forget(c.land, new Set([q.id]), true);
        c.land._touch(false);
      },
    };
  },
};

// What a test player does here: makes old work places new, the hungry trades first, and never spends more than half the store. True = gave an order.
export function bot_growth(c, style = 'steady') {
  if (!c?.full || style === 'idle' || !era_of(c)) return false;
  for (const pl of c._list()) {
    if (pl.owner !== 'you' || pl.kind === 'site' || pl.modern || pl.siege) continue;
    const old = old_buildings(c, pl).kinds,
      kinds = Object.keys(old).sort((a, b) => ((FIRST.indexOf(a) + 99) % 99) - ((FIRST.indexOf(b) + 99) % 99));
    for (const kind of kinds) {
      if (style === 'turtle' ? kind !== 'wall' : kind === 'wall' && style !== 'builder') continue;
      const cmd = { do: 'modernize', place: pl.id, kind },
        r = modernize_preview(c, cmd);
      if (r.ok && GOODS.every((k) => r.cost[k] <= pl.store[k] / 2) && c.do(cmd).ok) return true;
    }
  }
  return false;
}
