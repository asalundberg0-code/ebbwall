// Who works where, why people have no work, and how more people come. Looks only: every number is one that city.js uses itself
// (sums() and grow_of() are the real sums, moved() is what the order "jobs" does to a place, and test/work.mjs holds them together).
//   work_table(c, pl)     one place, or all of them with pl = 'all': { people, bar: [{id, text, n}], trades: [{id, name, n, max, shut, makes, each, notes, plus, minus, set}], idle, sleep, why: [sentences] }
//   people_story(c, pl)   { now, room, change, day, rows, holds: [{id, ok, text, show?, build?}], stop, say }
//   builds_for(c, pl)     workplaces worth building there, best first: [{ kind, place, jobs, text, cost, lack, cmd }]
import { n_many } from './leaf.js';
import { Defs } from './defs.js';
import { stands, needs, count, grow_of, suits, LOOKS, fresh, FRESH } from './city.js';
import { rests, ahead, FOOD_TRADES } from './food.js';
import { builders } from './upgrade.js';
import { jobs_in, work_share, learning } from './research.js';
import { work_hands } from './wonders.js';
import { sums, with_one, fits, tenth, sign, flow_all, HALF_DAY, now_row } from './explain.js';
import { joined, linked, extras, VILLAGE } from './realm.js';
import { ground } from './steward.js';
import { seat_id } from './seat.js';

const C = Defs.CITY,
  T = C.trade,
  H = Defs.HOUSE,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const some = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const both = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));
export const house = (k) => H[k].name.toLowerCase();
export const lived = (c) => c.mine().filter((q) => q.kind !== 'site'); // places where people live
const an = (w) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;

// ---------------------------------------------------------------- limits, plus and minus
export const limit = (pl, j) => Math.min(j.max, pl.want?.[j.id] ?? j.max);
export const shut = (pl, j) => j.max - limit(pl, j);
// who keeps those jobs shut: 'you', or 'steward' when the council says that this is not your doing
export const who_set = (c, pl, id) => (c.council?.hold && !c.council.hold[`jobs:${pl.id}:${id}`] ? 'steward' : 'you');
// what plus and minus change in a place: the same as the order "jobs" in campaign.js
export function moved(c, pl, j, n) {
  const lim = pl.want[j.id] ?? j.max,
    want = { ...pl.want, [j.id]: clamp((rests(j.id, c.season) ? lim : n > 0 ? j.n : Math.min(j.n, lim)) + n, 0, j.max) },
    order = [...pl.order];
  if (n > 0) {
    order.splice(order.indexOf(j.id), 1);
    order.unshift(j.id);
    if (want[j.id] >= j.max) delete want[j.id];
  }
  return { want, order };
}
// people in the trade t after plus or minus, and where they come from or go to
function click(c, pl, s, a, j, n) {
  const lim = limit(pl, j),
    rest = rests(j.id, c.season),
    b = house(j.id);
  if (n > 0 && (rest ? lim : j.n) >= j.max)
    return { ok: false, text: `Every job here is ${rest ? 'open' : 'taken'}. One more ${b} has jobs for ${jobs_in(c, j.id)}.` };
  if (n < 0 && (rest ? lim : j.n) <= 0) return { ok: false, text: 'Nobody works here.' };
  if (rest) return { ok: true, text: n > 0 ? '1 more starts here in spring' : '1 fewer starts here in spring' };
  const o = sums(c, pl, s, moved(c, pl, j, n)),
    at = (L, id) => L.find((x) => x.id === id)?.n || 0;
  if (at(o.jobs, j.id) === at(a.jobs, j.id)) return { ok: false, text: 'Nobody here can take this job.' };
  const other = a.jobs.find((x) => x.id !== j.id && at(o.jobs, x.id) !== x.n);
  if (other) return { ok: true, text: `${n > 0 ? 'Takes 1 from the' : '1 goes to the'} ${other.name.toLowerCase()}` };
  return { ok: true, text: n > 0 ? 'Takes 1 person without work' : '1 goes back to being without work' };
}

// ---------------------------------------------------------------- what a trade makes in a day
const ROWS = {
  farm: ['Farms'],
  mill: ['Mills'],
  bakery: ['Bakeries'],
  pasture: ['Pastures'],
  hunter: ['Hunters'],
  butcher: ['Butchers'],
  fisher: ['Fishing huts'],
  orchard: ['Orchards'],
  dairy: ['Dairies'],
  woodcutter: ['Woodcutters'],
  quarry: ['Quarries'],
  mine: ['Mines'],
  market: ['Markets', 'Your people buy at the market', 'Villages come to trade', 'Friendly lords trade with you'],
};
const UNIT = { hopfield: 'hops', brewery: 'mugs of beer', smokehouse: 'smoked meals', scriptorium: 'learning' };
function makes(c, pl, a, R, j) {
  // [unit, amount a day]
  const i = a.kitchen?.in || {},
    mood = (t) => a.why.filter((x) => t.includes(x.text)).reduce((n, x) => n + x.n, 0);
  if (ROWS[j.id]) {
    const g = T[j.id].good || 'food';
    return [g, (R[g] || []).filter((r) => ROWS[j.id].includes(r.text)).reduce((n, r) => n + r.n, 0)];
  }
  if (j.id === 'hopfield') return ['hops', i.hopfield || 0];
  if (j.id === 'brewery') return ['mugs of beer', a.kitchen ? a.kitchen.beer + a.kitchen.drink * (pl.larder?.beer > 0 || i.brewery > 0 ? 1 : 0) : 0];
  if (j.id === 'smokehouse') return ['smoked meals', i.smokehouse || 0];
  if (j.id === 'tavern') return ['mood', mood(['The tavern', 'Beer in the tavern'])];
  if (j.id === 'chapel') return ['mood', mood(['The chapel', 'The new chapel'])];
  if (j.id === 'scriptorium') {
    const L = [];
    learning(c, L);
    return ['learning', L.filter((x) => x.place === pl.id && /script/i.test(x.text)).reduce((n, x) => n + x.n, 0)];
  }
  return ['', 0];
}
export const makes_words = (t) =>
  t.unit === ''
    ? 'Soldiers are ready sooner'
    : t.unit === 'mood'
      ? t.where
        ? 'Lifts the mood'
        : `Mood ${sign(t.amount)}`
      : `${tenth(t.amount)} ${t.unit}`;

// ---------------------------------------------------------------- one place, or all
export function work_table(c, pl = 'all', light = false) {
  // light: without what plus and minus would do
  if (typeof pl === 'string') {
    if (pl !== 'all') pl = c.places.get(pl);
    else return all_table(c);
  }
  const s = stands(c, pl),
    R = {},
    a = sums(c, pl, s, null, c.season, R),
    total = Math.floor(pl.people),
    small = pl.kind === 'village';
  const working = a.jobs.reduce((n, j) => n + j.n, 0),
    build = builders(pl),
    wonder = work_hands(c, pl),
    teach = pl.queue.length,
    free = Math.min(a.idle, total - working);
  // the queue can hold more than there are hands: never more than are left
  let left = Math.max(0, total - working - free);
  const part = (n) => {
    const k = Math.min(left, Math.max(0, Math.round(n)));
    left -= k;
    return k;
  };
  const busy = part(build + wonder),
    school = part(teach),
    kids = part(small ? extras(pl) - Math.floor(extras(pl) * work_share(c)) : left);
  const sleep = Math.min(
    free,
    a.jobs.reduce((n, j) => n + (rests(j.id, c.season) ? limit(pl, j) : 0), 0),
  );
  const bar = [
    { id: 'work', text: 'Working', n: working },
    { id: 'idle', text: 'Without work', n: free - sleep },
    { id: 'sleep', text: 'Wait for spring', n: sleep },
    { id: 'build', text: 'Building', n: busy },
    { id: 'teach', text: 'Teach new soldiers', n: school },
    { id: 'kids', text: 'Children and old people', n: kids },
    { id: 'old', text: 'Live off the old village fields', n: left },
  ].filter((x) => x.n > 0 || x.id === 'work' || x.id === 'idle');
  const halt = {};
  for (const id in pl.halt || {}) {
    const q = c.land.pieces.get(+id);
    if (q && !/^No (hands|workers)/.test(pl.halt[id].why)) (halt[q.sub] ||= []).push(pl.halt[id]);
  }
  const trades = a.jobs.map((j) => {
    let [unit, amount] = makes(c, pl, a, R, j);
    if (FRESH[unit]) amount *= 1 + FRESH[unit] * fresh(c, pl);
    const rest = rests(j.id, c.season),
      off = shut(pl, j),
      notes = [];
    if (rest) notes.push('Rests in winter. Its people do other work and come back in spring.');
    if (off)
      notes.push(
        `${some(off, 'job is', 'jobs are')} shut: ${who_set(c, pl, j.id) === 'you' ? 'you set' : 'your steward set'} ${limit(pl, j)} of ${j.max}.`,
      );
    const empty = rest ? 0 : limit(pl, j) - j.n;
    if (empty > 0) notes.push(`${some(empty, 'job is', 'jobs are')} empty: nobody is free to come.`);
    for (const x of new Map((halt[j.id] || []).map((x) => [x.why, x])).values())
      notes.push(`${/ full/.test(x.why) ? '' : 'Stands still. '}${x.why}. ${x.need}.`);
    if (j.n > 0 && unit && Math.abs(amount) < 0.05 && !rest && !notes.length)
      notes.push(
        j.id === 'brewery' && pl.larder?.beer >= C.beer.cap - 2 ? 'Makes nothing just now: the cellars are full of beer.' : 'Makes nothing just now.',
      );
    return {
      id: j.id,
      name: j.name,
      n: j.n,
      max: j.max,
      limit: limit(pl, j),
      shut: off,
      set: off ? who_set(c, pl, j.id) : '',
      rest,
      unit,
      amount,
      each: j.n && unit !== 'mood' ? amount / j.n : 0,
      notes,
      plus: light ? null : click(c, pl, s, a, j, 1),
      minus: light ? null : click(c, pl, s, a, j, -1),
    };
  });
  const o = {
    id: pl.id,
    name: pl.name,
    people: total,
    men: count(pl.garrison),
    bar,
    trades,
    working,
    idle: free - sleep,
    sleep,
    share: Math.round(work_share(c) * 100),
  };
  o.why = why_idle(c, o, [pl]);
  return o;
}
function all_table(c) {
  const g = all_steps(c);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}
// the table of all places, twelve in a slice
export function* all_steps(c) {
  const L = [];
  for (const q of lived(c)) {
    L.push(work_table(c, q, true));
    if (L.length % 12 === 0) yield;
  }
  const M = new Map(),
    B = new Map();
  for (const x of L) {
    for (const b of x.bar) {
      const o = B.get(b.id) || { ...b, n: 0 };
      o.n += b.n;
      B.set(b.id, o);
    }
    for (const t of x.trades) {
      const o = M.get(t.id) || {
        id: t.id,
        name: t.name,
        n: 0,
        max: 0,
        limit: 0,
        shut: 0,
        set: '',
        rest: t.rest,
        unit: t.unit,
        amount: 0,
        each: 0,
        notes: [],
        where: [],
      };
      for (const k of ['n', 'max', 'limit', 'shut', 'amount']) o[k] += t[k];
      o.where.push({ id: x.id, name: x.name, n: t.n, max: t.max, shut: t.shut, set: t.set });
      if (t.set) o.set = t.set;
      for (const n of t.notes)
        if (t.rest && /^Rests/.test(n)) {
          if (!o.notes.includes(n)) o.notes.unshift(n);
        } else o.notes.push(`${x.name}: ${n.charAt(0).toLowerCase()}${n.slice(1)}`);
      M.set(t.id, o);
    }
  }
  const order = [...new Set([...L.flatMap((x) => x.trades.map((t) => t.id))])],
    sum = (k) => L.reduce((n, x) => n + x[k], 0),
    ids = ['work', 'idle', 'sleep', 'build', 'teach', 'kids', 'old'];
  const trades = order.map((k) => M.get(k));
  for (const t of trades) t.each = t.n && t.unit !== 'mood' ? t.amount / t.n : 0;
  const o = {
    id: 'all',
    name: 'All your places',
    people: sum('people'),
    men: c.soldiers(),
    bar: ids.map((k) => B.get(k)).filter(Boolean),
    trades,
    working: sum('working'),
    idle: sum('idle'),
    sleep: sum('sleep'),
    share: Math.round(work_share(c) * 100),
    places: L.map((x) => ({ id: x.id, name: x.name, people: x.people, idle: x.idle, working: x.working })),
  };
  o.why = why_idle(c, o, lived(c));
  return o;
}
// people without work, and the exact reasons
function why_idle(c, o, P) {
  const out = [],
    shuts = o.trades.filter((t) => t.shut && !t.rest),
    n = shuts.reduce((a, t) => a + t.shut, 0),
    awake = o.trades.filter((t) => !t.rest),
    open = awake.reduce((a, t) => a + t.limit, 0),
    full = awake.reduce((a, t) => a + t.n, 0),
    all = o.id === 'all';
  if (!o.idle) {
    out.push(o.sleep ? 'Everybody has work, or waits for spring.' : 'Everybody who can work has work.');
    if (open > full) out.push(`${some(open - full, 'job is', 'jobs are')} still empty: more people would fill them.`);
  } else {
    out.push(`${some(o.idle, 'person has', 'people have')} no work.`);
    if (n) {
      const mine = shuts.some((t) => t.set === 'you');
      out.push(
        `${some(n, 'job is', 'jobs are')} shut by limits ${mine ? 'you' : 'your steward'} set: ${both(shuts.map((t) => `${t.shut} for ${t.name.toLowerCase()}`))}.`,
      );
    }
    out.push(
      full >= open
        ? `${n ? 'All other jobs' : 'All jobs'} are full: ${full} of ${open}. New workplaces give work.`
        : `${some(open - full, 'job is', 'jobs are')} empty in other places. People only work where they live.`,
    );
    if (all) {
      const L = o.places
        .filter((x) => x.idle)
        .sort((a, b) => b.idle - a.idle)
        .slice(0, 4);
      if (L.length > 1) out.push(`Most of them live in ${both(L.map((x) => `${x.name} (${x.idle})`))}.`);
    }
  }
  if (o.sleep) out.push(`${some(o.sleep, 'person waits', 'people wait')} for spring: the fields and mills rest in winter.`);
  if (o.idle || o.sleep)
    out.push(`Without work each gathers ${c.season < 3 ? `${C.forage} food and ` : ''}${C.gather} wood a day, and eats a full meal.`);
  return out;
}

// ---------------------------------------------------------------- what to build so that people have work
const lacks = (S, cost) => {
  const o = {};
  for (const k in cost) if ((S[k] || 0) < cost[k]) o[k] = Math.ceil(cost[k] - S[k]);
  return Object.keys(o).length ? o : null;
};
// the food one more building brings in a day over the whole year, for this place alone: the others make the same with it or without it
export function food_base(c, pl, s = stands(c, pl)) {
  const me = joined(c, pl) ? Object.assign(Object.create(pl), { store: { ...pl.store } }) : pl;
  return { me, s, made: ahead(c, me, s).made };
}
export const food_more = (c, b, kind, y = 1) => ahead(c, b.me, with_one(b.s, kind, y)).made - b.made;
export const build_cmd = (pl, kind, p) => ({ do: 'build', place: pl.id, cmd: { do: 'house', kind, p, angle: 0 } });
const danger = (c, pl) => !!pl.siege || c.danger_near(pl);
export function builds_for(c, pl, most = 3) {
  if (typeof pl === 'string') {
    if (pl !== 'all') pl = c.places.get(pl);
    else
      return lived(c)
        .map((q) => [q, work_table(c, q).idle])
        .filter((x) => x[1] > 1)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .flatMap(([q, n], i) => builds_for(c, q, 2).map((b) => ({ ...b, v: b.v - i * 0.01 })))
        .sort((a, b) => b.v - a.v)
        .slice(0, most);
  }
  if (danger(c, pl)) return [];
  const s = stands(c, pl),
    a = sums(c, pl, s),
    S = pl.store,
    short = (joined(c, pl) ? flow_all(c).food : a.f.food) < 0,
    first = needs(c, pl),
    out = [],
    base = food_base(c, pl, s);
  for (const kind of Object.keys(T)) {
    if (!fits(c, pl, kind)) continue;
    const p = ground(c, pl, kind);
    if (!p) continue;
    const y = LOOKS.has(kind) ? suits(c, kind, p) : 1,
      b = sums(c, pl, with_one(s, kind, y)),
      jobs = jobs_in(c, kind),
      food = FOOD_TRADES.includes(kind) ? food_more(c, base, kind, y) : 0,
      g = T[kind].good,
      more = g && g !== 'food' ? b.f[g] - a.f[g] : 0,
      mood = b.mood - a.mood,
      gets = [];
    if (food > 0.5) gets.push(`about +${Math.round(food)} food a day over the year`);
    if (more > 0.5) gets.push(`+${Math.round(more)} ${g} a day`);
    if (mood > 0) gets.push(`mood +${mood}`);
    if (!gets.length) continue;
    const spare = g && g !== 'gold' && g !== 'food' && S[g] > a.cap.goods * 0.8; // what overflows is no gain
    const v =
      food * C.price.food[0] * (short ? 4 : 1) +
      (spare ? 0 : more * (g === 'gold' ? 1 : C.price[g]?.[1] || 0)) +
      mood * 2 +
      jobs +
      (first.includes(kind) ? 6 - Math.min(5, first.indexOf(kind)) : 0);
    out.push({
      kind,
      place: pl.id,
      jobs,
      v,
      text: `${H[kind].name} in ${pl.name}: work for ${jobs}, ${gets.slice(0, 2).join(', ')}.`,
      cost: H[kind].cost,
      lack: lacks(S, H[kind].cost),
      p,
      cmd: build_cmd(pl, kind, p),
    });
  }
  out.sort((x, y) => !!x.lack - !!y.lack || y.v - x.v);
  const good = [];
  for (const b of out) {
    if (!b.lack && !c.preview(b.cmd).ok) continue;
    good.push(b);
    if (good.length >= most) break;
  }
  return good;
}
// one house more, for a place whose homes are full
export function house_for(c, pl) {
  if (danger(c, pl) || !fits(c, pl, 'house')) return null;
  const p = ground(c, pl, 'house');
  return p
    ? {
        kind: 'house',
        place: pl.id,
        text: `Build ${an(house('house'))} in ${pl.name}: homes for ${C.house[1]}`,
        cost: H.house.cost,
        lack: lacks(pl.store, H.house.cost),
        cmd: build_cmd(pl, 'house', p),
      }
    : null;
}

// ---------------------------------------------------------------- how more people come
const DAYS = 3;
// how many more or fewer than some days ago: [change, days], or null when nobody has counted yet
export function lately(c, pl) {
  const now = c.t / HALF_DAY,
    have = Math.floor(pl.people);
  let L = (pl.pop || []).filter((x) => x[0] >= now - DAYS * 2 - 1.01 && x[0] <= now - 0.9);
  if (!L.length && pl.id === seat_id(c))
    L = (pl.hist || []).filter((x) => x[0] >= now - DAYS * 2 - 1.01 && x[0] <= now - 0.9 && x[0] < now_row(c)[0]).map((x) => [x[0], x[3]]);
  return L.length ? [have - L[0][1], Math.max(0.5, Math.round(now - L[0][0]) / 2)] : null;
}
const span = (d) => (d === 0.5 ? 'half a day' : d === 1 ? 'day' : `${n_many(d, 'day')}`);
export function people_story(c, pl = 'all') {
  if (typeof pl === 'string') {
    if (pl !== 'all') pl = c.places.get(pl);
    else return all_story(c);
  }
  const R = {},
    now = Math.floor(pl.people),
    room = Math.round(pl.room),
    free = Math.max(0, room - now),
    raw = grow_of(c, pl, 1, R).reduce((a, b) => a + b, 0),
    day = raw > 0 ? Math.min(raw, free) : raw,
    change = lately(c, pl),
    mood = Math.round(pl.mood);
  const holds = [
      { id: 'siege', ok: !pl.siege, text: pl.siege ? 'Enemies are all around: nobody can come in.' : 'The roads are open.', show: { place: pl.id } },
      {
        id: 'food',
        ok: pl.hungry < 0.05 && pl.food_days > 0.6,
        text:
          pl.hungry >= 0.05
            ? 'People are hungry. Nobody comes to a hungry place.'
            : pl.food_days <= 0.6
              ? 'The food is nearly gone, so nobody comes.'
              : pl.food_days >= 99
                ? 'There is enough food.'
                : `Food for ${tenth(pl.food_days)} days at today's pace. You need over half a day’s food.`,
        show: { why: 'food' },
      },
      {
        id: 'mood',
        ok: pl.mood > 40,
        text:
          pl.mood > 40
            ? `The mood is ${mood}. Above 40, people come, and the higher it is, the more.`
            : `The mood is ${mood}. New people come only above 40${pl.mood < 25 ? ', and below 25 they leave' : ''}.`,
        show: { why: 'mood' },
      },
      {
        id: 'room',
        ok: pl.people < pl.room,
        text: free
          ? `${some(free, 'home place is', 'home places are')} free: ${n_many(now, 'person', 'people')}, room for ${room}.`
          : `Every home is full: ${n_many(now, 'person', 'people')}, room for ${room}. Nobody new can come.`,
        show: { build: 'house' },
        build: true,
      },
    ].filter((x) => x.id !== 'siege' || !x.ok),
    stop = holds.find((x) => !x.ok) || null;
  const say = stop
    ? stop.text
    : day > 0
      ? `About ${Math.max(1, Math.round(day))} more ${Math.round(day) <= 1 ? 'comes' : 'come'} in the next day${raw > free ? ', then every home is full' : ''}.`
      : day < 0
        ? `About ${Math.round(-day)} leave every day.`
        : 'Nobody comes just now.';
  return {
    id: pl.id,
    name: pl.name,
    now,
    room,
    free,
    change,
    lately: change
      ? change[0]
        ? `${Math.abs(change[0])} ${change[0] > 0 ? 'more' : 'fewer'} people than ${change[1] === 1 ? 'a day' : span(change[1])} ago`
        : `As many people as ${change[1] === 1 ? 'a day' : span(change[1])} ago`
      : 'The counting has just begun',
    day,
    rows: (R.grow || []).map((r) => ({ text: r.text, n: r.n })),
    holds,
    stop,
    say,
  };
}
function all_story(c) {
  const L = lived(c).map((q) => people_story(c, q)),
    sum = (k) => L.reduce((n, x) => n + x[k], 0),
    known = L.filter((x) => x.change),
    change = known.length === L.length && L.length ? [known.reduce((n, x) => n + x.change[0], 0), Math.min(...known.map((x) => x.change[1]))] : null,
    stuck = L.filter((x) => x.stop),
    by = {};
  for (const x of stuck) (by[x.stop.id] ||= []).push(x.name);
  const WHY = { siege: 'surrounded by enemies', food: 'too little food', mood: 'the mood is too low', room: 'every home is full' };
  return {
    id: 'all',
    name: 'All your places',
    now: sum('now'),
    room: sum('room'),
    free: sum('free'),
    change,
    lately: change
      ? change[0]
        ? `${Math.abs(change[0])} ${change[0] > 0 ? 'more' : 'fewer'} people than ${change[1] === 1 ? 'a day' : span(change[1])} ago`
        : `As many people as ${change[1] === 1 ? 'a day' : span(change[1])} ago`
      : 'The counting has just begun',
    day: sum('day'),
    rows: [],
    places: L,
    holds: Object.entries(by).map(([id, N]) => ({ id, ok: false, text: `${both(N)}: ${WHY[id]}.` })),
    stop: null,
    say: `About ${Math.round(Math.abs(sum('day')))} ${sum('day') < 0 ? 'leave' : 'more come'} in the next day.`,
  };
}
