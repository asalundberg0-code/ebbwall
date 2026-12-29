import { RULES, lady } from './marches.js';
// Why a number is what it is, and what a thing would do before it is built. Nothing in here changes the campaign.
// The reasons are the parts that city.js writes down while it does the real sums (flows, mood_of, grow_of), so they cannot drift.
//   explain(c, what, pl) -> {what, title, unit, now, why: [{text, n}], head, go, tips: [{text, show?}]}   the rows add up to now
//   effects(c, kind, p, pl) -> [{text, n?, good?}]    about(c, piece) -> {rows: [{text, v, bar?, good?}], tips}
// A new system adds its row where its sum is done: note(R, 'food', 'Fishing huts', n). The screens need no change.
import { beside } from './walls.js';
import { add_benefits, base, benefit, extra, gain_of, builders, horses, level_rows, milling, output, service, spoil, watch } from './upgrade.js';
import { arm_of } from './forts.js';
import { Defs } from './defs.js';
import { frost } from './difficulty.js';
import { GOODS, n_many } from './leaf.js';
import { stands, flows, jobs_of, mood_of, aim_of, grow_of, caps, last_days, pace, beds, count, needs, plural, suits, pay_rate, trade_of } from './city.js';
import { ahead, ahead_steps, halt_of, rests, eats, ration, table_mood, kinds, grown, CHAIN, FOOD_TRADES, FIELDS, GOOD_KINDS, EAT, WORD, list } from './food.js';
import { alone, LOOKS } from './city.js';
import { jobs_in, work_share, farm_day, buy_price, learning, learn_rate, rooms_more } from './research.js';
import { is_wonder, work_hands, WONDERS, STEP as WSTEP, stage_of, firm, whole_of, time_left } from './wonders.js';

import { power } from './lords.js';
import { works } from './quick.js';
import { Piece } from './piece.js';
import { explain_person, folk_pace } from './people.js';
import { VILLAGE, joined, linked, extras, halves, built, room_for, may_stand } from './realm.js';
import { seat, seat_id } from './seat.js';
import { own_beds } from './muster.js';
import { perk } from './power/kingdoms.js';

const C = Defs.CITY,
  T = C.trade,
  H = Defs.HOUSE,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  num = (v) => (Number.isFinite(v) ? v : 0);
// a number as a player reads it: 941, 4,480, 44.9k, 312k
export const short_num = (n) => {
  const a = Math.abs(n);
  return a < 1000 ? String(tenth(n)) : a < 10000 ? Math.round(n).toLocaleString('en-US') : `${a < 1e5 ? tenth(n / 1000) : Math.round(n / 1000)}k`;
};
export const tenth = (n) => {
  const v = Math.round(num(n) * 10) / 10;
  return Math.abs(v) >= 100 ? Math.round(v) : v || 0;
};
export const sign = (n) => {
  const v = tenth(n);
  return (v > 0 ? '+' : '') + v;
};
const some = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const men = (k, n) => (n === 1 ? (Defs.UNIT[k]?.name || 'Knight').toLowerCase() : plural(k).replace(/man$/, 'men'));
// the player has asked for fewer hands in a trade than it has places
const held = (pl, id, max) => (pl.want[id] ?? max) < max;
const big = (pl) => pl.kind !== 'village' && pl.kind !== 'site',
  small = (pl) => pl.kind === 'village',
  camp = (pl) => pl.kind === 'site';
// one building more of this kind could stand in this place
export const fits = (c, pl, kind) =>
  may_stand(pl, kind) && !(room_for(pl) && built(c, pl) >= room_for(pl)) && !(camp(pl) && kind !== 'barracks' && !c.land.keep(pl.id));
const able_tips = (c, pl, L) => L.filter((x) => x && !(x.show?.build && !fits(c, pl, x.show.build)));
// the other places that eat and build from the same stores
const mates = (c, pl) => (joined(c, pl) ? linked(c).filter((q) => q.id !== pl.id) : []);
const none = () => Object.fromEntries(GOODS.map((k) => [k, 0]));
// a day of all places together that share the common stores (a place cut off by a siege lives on its own)
export function flow_all(c) {
  const f = none();
  for (const q of linked(c)) for (const k of GOODS) f[k] += num(q.flow?.[k]);
  return f;
}
// how many days the food lasts at the pace of today: the common store as a whole, or the store of a place that is cut off
export function lasts(c, pl) {
  if (!joined(c, pl) || linked(c).length < 2) return pl.food_days;
  const f = flow_all(c).food;
  return f >= 0 ? 99 : pl.store.food / -f;
}
// what villages and camps have made and no cart has brought in yet
export function on_the_way(c) {
  const f = none();
  for (const q of linked(c)) if (q.yard) for (const k of GOODS) f[k] += num(q.yard[k]);
  return f;
}
// a village or a camp with walls that one can walk past: they count for nothing
export function gap(c, pl) {
  if (big(pl) || !c.land.wide_open) return false;
  const key = c.land.plan_rev,
    M = (c._gaps ||= new Map()),
    o = M.get(pl.id);
  if (o?.key === key) return o.v;
  let v = false;
  for (const q of c.land.pieces.values())
    if (!q.dead && q.place === pl.id && q.kind === 'wall') {
      v = !!c.land.wide_open(pl.id);
      break;
    }
  M.set(pl.id, { key, v });
  return v;
}
export const GAP = 'The walls have a gap: they do not protect it.';
export const WHAT = [...GOODS, 'people', 'homes', 'mood', 'work', 'soldiers', 'beds', 'strength', 'lord'];

// ---------------------------------------------------------------- history: [half days gone, food, gold, people, mood, soldiers]
export const HIST = 240,
  HALF_DAY = C.day / 2;
export const now_row = (c) => {
  const h = seat(c);
  return [
    Math.round((c.t / HALF_DAY) * 10) / 10,
    Math.round(h.store.food),
    Math.round(h.store.gold),
    Math.floor(h.people),
    Math.round(h.mood),
    c.soldiers(),
  ];
};
export function record(c) {
  const h = seat(c),
    L = (h.hist ||= []);
  if (L.length && c.t % HALF_DAY > 0.01) return;
  L.push(now_row(c));
  if (L.length > HIST) L.splice(0, L.length - HIST);
  for (const q of yours(c))
    if (!camp(q)) {
      const P = (q.pop ||= []);
      P.push([Math.round(c.t / HALF_DAY), Math.floor(q.people)]);
      if (P.length > 7) P.shift();
    } // people of the last three days, for work.js
}
// the season at a time in half days: 0..3
export const season_at = (half) => Math.floor(Math.floor((half * HALF_DAY + (C.start_hour / 24) * C.day) / C.day) / C.season) % 4;
// where one season becomes the next between two times, in half days
export function season_cuts(a, b) {
  const out = [],
    off = (C.start_hour / 24) * C.day,
    len = C.season * C.day;
  for (let k = Math.floor((a * HALF_DAY + off) / len) + 1; ; k++) {
    const v = (k * len - off) / HALF_DAY;
    if (v >= b) return out;
    if (v > a) out.push(v);
  }
}
export const day_at = (half) => Math.floor((half * HALF_DAY + (C.start_hour / 24) * C.day) / C.day) + 1;

// ---------------------------------------------------------------- the sums again, for the place as it is or as it would be
// s = what stands there (stands() or a changed copy), more = what else is different ({tax: 1})
export function sums(c, pl, s = stands(c, pl), more = null, season = c.season, R = null) {
  const q = Object.assign(Object.create(pl), more),
    o = flows(c, q, s, R, season);
  q.jobs = o.jobs;
  q.idle = o.idle;
  q.room = o.room;
  q.cap = caps(pl, s);
  q.food_days = last_days(q, o.f, o.men);
  const why = pl.kind === 'site' ? [] : mood_of(c, q, s, o.men);
  return {
    f: o.f,
    jobs: q.jobs || [],
    idle: q.idle || 0,
    room: q.room || 0,
    cap: q.cap,
    days: q.food_days,
    why,
    mood: aim_of(why),
    beds: beds(c, pl, s),
    kitchen: o.kitchen,
    eat: o.eat,
  };
}
// the same place with one building more; y = how well its ground suits it. What is built now is of the age you live in (s.era).
export function with_one(s, kind, y = 1) {
  const q = { kind: 'house', sub: kind, level: 1, era: s.era || 0 },
    n = output(q),
    o = {
      ...s,
      up: { ...s.up },
      n: { ...s.n, [kind]: (s.n[kind] || 0) + 1 },
      good: { ...s.good, [kind]: (s.good[kind] || 0) + y * n },
      work: { ...s.work, [kind]: (s.work?.[kind] || 0) + n },
    };
  if (q.era > 1 && kind !== 'house' && trade_of(kind)) o.mod = { ...s.mod, [kind]: (s.mod?.[kind] || 0) + n };
  add_benefits(o, q);
  if (kind === 'house') {
    o.homes++;
    o.rooms += q.era ? gain_of(q, 'rooms') : C.house[1];
  }
  return o;
}

// Rounded so that what you read adds up: tenths for goods, whole numbers for the rest.
function even(rows, now, step) {
  const L = rows.map((r) => ({ text: r.text, raw: r.n / step, n: Math.round(r.n / step) }));
  let left = Math.round(now / step) - L.reduce((a, r) => a + r.n, 0);
  while (left && L.length) {
    const g = Math.sign(left),
      r = L.reduce((a, b) => ((b.raw - b.n) * g > (a.raw - a.n) * g ? b : a));
    r.n += g;
    left -= g;
  }
  const tidy = (n) => (step === 1 ? n : Math.round(n) / 10);
  return { now: tidy(Math.round(now / step)) || 0, why: L.filter((r) => r.n).map((r) => ({ text: r.text, n: tidy(r.n) })) };
}
function pack(what, title, unit, rows, now, more, step = 0.1) {
  const same = new Map();
  for (const r of rows) same.set(r.text, (same.get(r.text) || 0) + r.n);
  const L = [...same].map(([text, n]) => ({ text, n })),
    sum = L.reduce((a, r) => a + r.n, 0);
  return {
    what,
    title,
    unit,
    ...even(L, num(now), step),
    off: Math.abs(sum - now),
    head: '',
    go: '',
    ...more,
    tips: (more.tips || []).filter(Boolean).slice(0, 2),
  };
}

const NAME = { food: 'Food', wood: 'Wood', stone: 'Stone', iron: 'Iron', gold: 'Gold' };
export function explain(c, what, pl = seat(c)) {
  if (what === 'lord') return lord(c, typeof pl === 'string' ? c.lords.get(pl) : pl);
  if (what === 'person') return explain_person(c, pl);
  if (GOODS.includes(what)) return pl === 'all' ? common(c, what) : good(c, what, pl);
  if (pl === 'all') pl = seat(c);
  return { people, homes, mood, work, soldiers, beds: beds_, strength }[what]?.(c, pl) || null;
}

// The count ahead over all places costs time and is asked for again and again: kept until the next step of the clock or the next order.
const YEARS = new WeakMap();
// While a list is thought out in slices (problems.js) the year it has reckoned holds for all its questions: { 'all' or a place: the answer of ahead() }
const THOUGHT = new WeakMap();
export const year_thought = (c, on) => void (on ? THOUGHT.set(c, on) : THOUGHT.delete(c));
export function* year_steps(c, pl, days) {
  const M = THOUGHT.get(c),
    k = joined(c, pl) ? 'all' : pl.id;
  if (!pl.larder || !M || M.has(k)) return;
  const v = yield* ahead_steps(c, pl, undefined, days);
  M.set(k, v);
}
function year_of(c, pl, days, made = false) {
  const all = joined(c, pl),
    key = [
      all ? 'all' : pl.id,
      days,
      c.n,
      c.t,
      c.land.rev,
      ...(all ? linked(c) : [pl]).map(
        (q) => `${q.id === pl.id ? pl.rations : q.rations}${q.id}${Math.round(q.people * 10)}${count(q.garrison)}${JSON.stringify(q.want || 0)}`,
      ),
      JSON.stringify(pl.larder),
    ].join('|');
  let M = YEARS.get(c);
  if (!M || M.at !== c.n) YEARS.set(c, (M = { at: c.n, k: new Map() }));
  if (!M.k.has(key)) M.k.set(key, THOUGHT.get(c)?.get(all ? 'all' : pl.id) || ahead(c, pl, undefined, days));
  return made ? M.k.get(key).made : M.k.get(key).days.map((x) => ({ ...x }));
}
// what is made in a day, taken over the year that food_ahead() looks at
export const food_year = (c, pl) => (pl.larder ? year_of(c, pl, C.season * 4, true) : sums(c, pl).f.food);
// How much of a food store is left at the end of each of the next days, if nothing else changes.
export function food_ahead(c, pl, days = 12) {
  if (pl.larder) {
    const L = year_of(c, pl, days),
      i = L.findIndex((x) => x.left <= 0.5);
    if (i >= 0) {
      L.length = i + 1;
      L[i].left = 0;
    }
    return L;
  }
  const out = [],
    f = [0, 1, 2, 3].map((i) => flows(c, pl, stands(c, pl), null, i).f.food),
    t = c.t / C.day + C.start_hour / 24;
  let v = pl.store.food;
  for (let i = 1; i <= days; i++) {
    const day = Math.floor(t + i - 0.5),
      S = Math.floor(day / C.season) % 4;
    v = Math.max(0, Math.min(Math.max(v, pl.cap.food || 0), v + f[S]));
    out.push({ day: i, season: S, left: v });
    if (v <= 0) break;
  }
  return out;
}
const when = (n) => (n < 0.75 ? 'in half a day' : n < 1.5 ? 'in a day' : `in ${Math.round(n)} days`);
function good(c, k, pl) {
  const R = {},
    s = stands(c, pl),
    a = sums(c, pl, s, null, c.season, R),
    have = Math.floor(num(pl.store[k])),
    cap = k === 'food' ? a.cap.food : a.cap.goods;
  const rows = (R[k] || []).map((r) => ({ text: r.text.replace(' from 1 people', ' from 1 person'), n: r.n })),
    n = a.f[k],
    M = mates(c, pl),
    rest = M.reduce((x, q) => x + num(q.flow?.[k]), 0),
    wait = Math.floor(num(pl.yard?.[k]));
  const go = `${M.length ? `Your other places ${Math.abs(rest) < 0.05 ? 'change nothing' : rest > 0 ? `add ${tenth(rest)}` : `use up ${tenth(-rest)}`}: ${sign(n + rest)} a day together. ` : ''}${where(c, k, camp(pl) ? seat(c) : pl, n + rest, have, cap)}${wait > 0 ? ` ${wait} more wait${wait === 1 ? 's' : ''} here for a cart.` : ''}`;
  return pack(k, `${NAME[k]} in ${pl.name}`, 'a day', rows, n, {
    head: `${M.length ? `All your places share one storehouse: ${have}` : pl.siege ? `Cut off, with a storehouse of its own: ${have}` : `You have ${have}`}${k === 'gold' ? '' : `, with room for ${Math.round(cap)}`}.`,
    go,
    tips: good_tips(c, k, pl, s, a),
    ...(k === 'food' && !camp(pl) && { larder: larder(pl, s) }),
  });
}
// how long a store lasts when it changes by n a day
function where(c, k, pl, n, have, cap) {
  if (k === 'food') {
    const L = food_ahead(c, pl),
      end = L.find((x) => x.left <= 0);
    return end
      ? n < 0 && end.day <= 1
        ? 'At this pace it is gone within a day.'
        : n >= 0
          ? `${end.season === c.season ? 'It grows now, but not for long' : `It is enough until ${C.seasons[end.season]}`}. I${when(end.day).slice(1)} it runs out.`
          : `At this pace it runs out ${when(end.day)}, in ${C.seasons[end.season]}.`
      : 'At this pace it lasts through the whole year ahead.';
  }
  let go;
  if (n > 0.05)
    go =
      k === 'gold'
        ? `In a day you have about ${Math.floor(have + n)}.`
        : have >= cap - 1
          ? 'The storehouse is full. What comes in now is lost.'
          : (cap - have) / n < 30
            ? `The storehouse is full ${when((cap - have) / n)}.`
            : 'It grows slowly.';
  else if (n < -0.05)
    go = have < 1 ? 'There is nothing left.' : have / -n < 30 ? `At this pace it is gone ${when(have / -n)}.` : 'It shrinks slowly.';
  else go = 'It stays as it is.';
  return go;
}
// The common store and all who fill it and use it: the same reasons, added up over your places. by = what each place adds.
const ALIKE = [
  [/ tax from \d+ (people|person)$/, 'Taxes'],
  [/^Wages of \d+ soldiers? here$/, 'Wages of soldiers in your places'],
  [/^Wages of \d+ soldiers? in your armies$/, 'Wages of your armies'],
  [/^The workers(, at half speed.*| here)$/, 'Your camps'],
  [/^(The village|The village fields|Better fields and mills|What they are best at)$/, 'Your villages'],
  [/^The workers pay them here$/, 'Camps pay their own guards'],
  [/^Many soldiers want more pay/, 'Many soldiers want more pay'],
  [/^Not calm: they work at/, 'Places that are not calm yet'],
  [/^Not enough power/, 'Machines that wait for power'],
];
const alike = (t) => {
  for (const [r, w] of ALIKE) if (r.test(t)) return w;
  return t;
};
function common(c, k) {
  const L = linked(c),
    one = L.find((q) => q.id === seat_id(c)) || L.find(big) || L[0];
  if (L.length < 2) return good(c, k, one || seat(c));
  const rows = [],
    by = [],
    have = Math.floor(num(c.vault.store[k])),
    cap = k === 'food' ? one.cap.food : one.cap.goods,
    off = [...c.places.values()].filter((q) => q.owner === 'you' && !joined(c, q)),
    w = Math.floor(on_the_way(c)[k]),
    s = stands(c, one);
  let n = 0;
  for (const q of L) {
    const R = {},
      a = sums(c, q, stands(c, q), null, c.season, R);
    for (const r of R[k] || []) rows.push({ text: alike(r.text), n: r.n });
    n += a.f[k];
    by.push({ text: q.id, n: a.f[k] });
  }
  const each = even(by, n, 0.1).why.map((x) => ({ id: x.text, name: c.places.get(x.text).name, n: x.n }));
  return pack(k, `${NAME[k]} of all your places`, 'a day', rows, n, {
    head: `One storehouse for ${L.length} places: ${have}${k === 'gold' ? '' : `, with room for ${Math.round(cap)}`}.${off.length ? ` Cut off from it: ${list(off.map((q) => q.name))}.` : ''}`,
    go: `${where(c, k, one, n, have, cap)}${w > 0 ? ` ${w} more wait${w === 1 ? 's' : ''} in villages and camps for a cart.` : ''}`,
    tips: good_tips(c, k, one, s, sums(c, one, s)),
    by: each.sort((a, b) => Math.abs(b.n) - Math.abs(a.n)),
    ...(k === 'food' && { larder: larder(one, s) }),
  });
}
// what lies in the larder, most first; hops and beer after what fills somebody
export function larder(pl, s) {
  const L = pl.larder;
  if (!L) return [];
  return [
    ...EAT.filter((k) => L[k] >= 0.5)
      .sort((a, b) => L[b] - L[a])
      .map((k) => ({ kind: k, name: C.food[k].name, n: Math.floor(L[k] + 0.5), spoils: (C.food[k].spoils || 0) * (s ? spoil(s) : 1) })),
    ...['hops', 'beer']
      .filter((k) => L[k] >= 0.5)
      .map((k) => ({ kind: k, name: k === 'hops' ? 'Hops' : 'Beer', n: Math.floor(L[k] + 0.5), spoils: 0, drink: true })),
  ];
}
// the three rations in numbers: meals a day, mood, and how long the food lasts
export function rations(c, pl) {
  if (!big(pl)) return [];
  const s = stands(c, pl),
    now = sums(c, pl, s),
    at = pl.rations ?? 1;
  return C.rations.map((q, i) => {
    const o = i === at ? now : sums(c, pl, s, { rations: i }),
      v = Object.assign(Object.create(pl), { rations: i }),
      end = food_ahead(c, v).find((x) => x.left <= 0),
      m = Math.round(o.mood - now.mood);
    return {
      level: i,
      name: q.name,
      on: i === at,
      eat: Math.round(o.eat),
      mood: q.mood,
      days: end ? end.day : 99,
      text: `${q.name}: ${Math.round(o.eat)} meals a day${i === at ? '' : `, mood ${m ? sign(m) : 'the same'}`}. ${end ? `The food runs out ${when(end.day)}, in ${C.seasons[end.season]}.` : 'The food lasts the year ahead.'}`,
    };
  });
}
const YEAR = [0, 1, 2, 3];
const good_tips = (c, k, pl, s, a) => able_tips(c, pl, good_tips_(c, k, pl, s, a));
function good_tips_(c, k, pl, s, a) {
  const out = [],
    S = pl.store,
    n = a.f[k];
  if (pl.siege) return [{ text: 'Enemies are all around. Drive them off and work goes on.' }];
  if (camp(pl))
    return [
      count(pl.garrison) < 3 && { text: 'Three soldiers here make it work at full speed.' },
      !c.land.keep(pl.id) && { text: 'A barracks makes it a guarded camp. Then walls and towers can follow.', show: { build: 'barracks' } },
    ];
  if (small(pl) && pl.mood < 55 && ['food', 'wood', 'gold', pl.craft].includes(k))
    out.push({ text: `Happier people make more: their mood is ${Math.round(pl.mood)}, and up to 63 counts.`, show: { why: 'mood' } });
  if (k !== 'gold' && k !== 'food' && S[k] >= a.cap.goods - 1) out.push({ text: 'A storehouse: room for 400 more.', show: { build: 'storehouse' } });
  if (k === 'food' && n > 0 && S.food >= a.cap.food - 1) out.push({ text: 'A granary: room for 500 more.', show: { build: 'granary' } });
  if (k === 'food' && pl.halt) {
    const seen = new Set();
    for (const [id, x] of Object.entries(pl.halt)) {
      const q = c.land.pieces.get(+id);
      if (q && FOOD_TRADES.includes(q.sub) && !/full/.test(x.why) && !seen.has(q.sub) && seen.size < 1) {
        seen.add(q.sub);
        out.push({ text: `${H[q.sub].name}: ${x.why.charAt(0).toLowerCase() + x.why.slice(1)}. ${x.need}.`, show: x.show });
      }
    }
  }
  const j = a.jobs.find((x) => x.id === { food: 'farm', wood: 'woodcutter', stone: 'quarry', iron: 'mine', gold: 'market' }[k]);
  if (j && k === 'food' && c.season === 3 && held(pl, 'farm', j.max))
    out.push({
      text: `Farmers are set to ${pl.want.farm} of ${j.max}, so most fields stay empty. Press plus for them now, and they start in spring.`,
      show: { place: 1 },
    });
  if (j && j.n < j.max && !(k === 'food' && c.season === 3))
    out.push(
      a.idle > 0
        ? {
            text: `${some(j.max - j.n, 'place')} for ${j.name.toLowerCase()} ${j.max - j.n === 1 ? 'is' : 'are'} empty and ${some(a.idle, 'person has', 'people have')} no work. Press plus.`,
            show: { place: 1 },
          }
        : {
            text: `${some(j.max - j.n, 'place')} for ${j.name.toLowerCase()} ${j.max - j.n === 1 ? 'is' : 'are'} empty. More people would fill them.`,
            show: { build: 'house' },
          },
    );
  // what one building more would really bring, over a whole year where the season matters
  // counted for this place alone: the others make the same with it or without it
  const me = k === 'food' && joined(c, pl) ? Object.assign(Object.create(pl), { store: { ...pl.store } }) : pl,
    base = k === 'food' ? ahead(c, me, s).made : 0,
    best = { food: FOOD_TRADES, wood: ['woodcutter'], stone: ['quarry'], iron: ['mine'], gold: ['market'] }[k]
      .map((b) => {
        if (!fits(c, pl, b)) return [b, 0];
        if ((b === 'fisher' && !s.n.fisher) || (b === 'hunter' && s.n.hunter > 1)) return [b, 0]; // these hang on the land: no promise from here
        const w = with_one(s, b),
          more = k === 'food' ? ahead(c, me, w).made - base : sums(c, pl, w).f[k] - n;
        return [b, more];
      })
      .filter((x) => x[1] > 0.5)
      .sort((x, y) => y[1] - x[1]);
  for (const [b, more] of best)
    out.push({
      text: `One more ${H[b].name.toLowerCase()}: about +${Math.round(more)} a day${k === 'food' ? ' over the year' : ''}.`,
      show: { build: b },
    });
  if (k === 'food' && a.days < 3 && big(pl) && (pl.rations ?? 1) > 0) {
    const t = rations(c, pl)[(pl.rations ?? 1) - 1];
    out.splice(1, 0, { text: `${t.text}`.replace(':', ' rations:'), show: { place: 1 } });
  }
  if (k === 'gold' && pl.tax < 3 && n < 5) {
    const up = sums(c, pl, s, { tax: pl.tax + 1 });
    out.push({ text: `${C.tax[pl.tax + 1].name} tax: ${sign(up.f.gold - n)} gold a day, mood ${sign(up.mood - a.mood)}.`, show: { place: 1 } });
  }
  if (k === 'gold' && n < 0) out.push({ text: 'Fewer soldiers cost less.', show: { tab: 'soldiers' } });
  if (k !== 'gold' && s.n.market && S[k] < 60)
    out.push({ text: `Buy some at the market: ${Math.round(buy_price(c, k) * 100) / 100} gold for one.`, show: { market: 1 } });
  if (k === 'iron' && !best.length && !s.n.market) out.push({ text: 'A market sells iron.', show: { build: 'market' } });
  return out;
}

function people(c, pl) {
  const R = {},
    n = grow_of(c, pl, 1, R).reduce((a, b) => a + b, 0),
    room = Math.round(pl.room),
    have = Math.floor(pl.people),
    rows = R.grow || [];
  const head = `${n_many(have, 'person', 'people')}, with homes for ${room}.`;
  if (camp(pl)) return pack('people', `People of ${pl.name}`, 'a day', [], 0, { head: 'Nobody lives here.', go: 'Only workers come here by day.' });
  if (small(pl))
    for (const r of rows)
      r.text =
        { 'People hear of your city': 'People hear of your village', 'A bigger city draws more': 'A bigger village draws more' }[r.text] || r.text;
  const go =
    n > 0
      ? `All homes are full ${when((room - have) / n)}.`
      : n < 0
        ? 'People are leaving.'
        : have >= room
          ? 'Nobody else can come: every home is full.'
          : pl.siege
            ? 'Nobody comes while enemies are all around.'
            : pl.mood <= 40
              ? `Nobody comes: the mood is ${Math.round(pl.mood)}, and it takes more than 40.`
              : pl.hungry >= 0.05
                ? 'Nobody comes to a hungry place.'
                : pl.food_days <= 0.6
                  ? 'Nobody comes: the food is nearly gone.'
                  : 'Nobody comes just now.';
  const tips = [
    have >= room - 8 && { text: 'A house: homes for 5 more, later 8 and 12.', show: { build: 'house' } },
    ...(pl.mood < 60 ? mood_tips(c, pl) : []),
    pl.food_days < 2.5 && { text: 'More food. Hungry people leave.', show: { why: 'food' } },
  ];
  return pack('people', `People of ${pl.name}`, 'a day', rows, n, {
    head: small(pl) && have > VILLAGE ? `${head} The ${have - VILLAGE} beyond the first ${VILLAGE} work, eat and pay tax as in a city.` : head,
    go,
    tips: able_tips(c, pl, tips),
  });
}

function homes(c, pl) {
  const s = stands(c, pl),
    have = Math.floor(pl.people);
  if (camp(pl)) return pack('homes', `Homes in ${pl.name}`, 'homes', [], 0, { head: 'Nobody lives here.' }, 1);
  const was = pl.old?.house || 0,
    more = Math.max(0, s.homes - was),
    own = VILLAGE + s.rooms - was * C.house[1],
    grew = own - VILLAGE - more * C.house[1];
  const rows = small(pl)
      ? [
          { text: 'The village as it always was', n: VILLAGE },
          { text: `${some(more, 'new house')}, ${C.house[1]} people each at first`, n: more * C.house[1] },
          { text: grew < 0 ? 'Old houses that are gone' : 'Houses that got bigger', n: grew },
        ].filter((r) => r.n)
      : [
          { text: pl.id === seat_id(c) ? 'In and around the keep' : 'Inside the walls', n: C.keep_room },
          ...[1, 2, 3].map((i) => ({
            text: `${some(s.lv[i], ['', 'small house', 'good house', 'stone house'][i])}, ${C.house[i]} people each`,
            n: s.lv[i] * C.house[i],
          })),
          { text: 'Modern houses hold more', n: s.rooms - [1, 2, 3].reduce((n, i) => n + s.lv[i] * (C.house[i] + rooms_more(c, i)), 0) },
          { text: 'Upper floors that lean out', n: (s.lv[2] + s.lv[3]) * rooms_more(c, 2) },
        ].filter((r) => r.n),
    room = small(pl) ? own : C.keep_room + s.rooms;
  const S = pl.store,
    up = s.lv[1]
      ? pl.mood <= 54
        ? `Small houses get bigger when the mood is above 54. It is ${Math.round(pl.mood)}.`
        : S.wood <= 60
          ? `Small houses get bigger when you have more than 60 wood. You have ${Math.floor(S.wood)}.`
          : 'Small houses are getting bigger, one after another.'
      : s.lv[2]
        ? pl.mood <= 64
          ? `Good houses turn to stone when the mood is above 64. It is ${Math.round(pl.mood)}.`
          : pl.people <= 110
            ? 'Good houses turn to stone when more than 110 people live here.'
            : S.stone <= 90 || S.wood <= 60
              ? 'Good houses turn to stone when you have more than 90 stone and 60 wood.'
              : 'Good houses are turning to stone, one after another.'
        : '';
  return pack(
    'homes',
    `Homes in ${pl.name}`,
    'can live here',
    rows,
    room,
    {
      head: `${n_many(have, 'person lives', 'people live')} here, so ${have > room ? `${have - room} have no home` : `${room - have} more can come`}.`,
      go: up,
      tips: able_tips(c, pl, [{ text: 'A house: homes for 5 more, later 8 and 12.', show: { build: 'house' } }]),
    },
    1,
  );
}

function mood(c, pl) {
  const live = pl.aim === undefined || !pl.why?.length,
    why = live ? sums(c, pl).why : pl.why,
    to = pl.kind === 'site' ? 0 : aim_of(why),
    now = Math.round(num(pl.mood));
  if (pl.kind === 'site') return pack('mood', `Mood in ${pl.name}`, '', [], 0, { head: 'Nobody lives here.' }, 1);
  const sum = 50 + why.reduce((a, x) => a + x.n, 0),
    rows = [{ text: 'Everybody begins at', n: 50 }, ...why];
  if (sum !== to) rows.push({ text: sum > to ? 'It cannot be above 100' : 'It cannot be below 0', n: to - sum });
  if (now !== to) rows.push({ text: to > now ? 'Still to come: mood moves slowly' : 'Still to go: mood moves slowly', n: now - to });
  const go = Math.abs(to - now) < 1 ? 'It stays where it is.' : `It is on its way ${to > now ? 'up' : 'down'} to ${Math.round(to)}.`;
  return pack(
    'mood',
    `Mood in ${pl.name}`,
    'of 100',
    rows,
    now,
    {
      head:
        now > 40 ? 'Above 40 new people come. Above 54 houses get bigger.' : now < 25 ? 'Below 25 people leave.' : 'Above 40 new people would come.',
      go,
      tips: mood_tips(c, pl),
    },
    1,
  );
}
function mood_tips(c, pl) {
  const s = stands(c, pl),
    a = sums(c, pl, s),
    out = [];
  if (big(pl) && pl.larder) {
    const more = GOOD_KINDS.filter((k) => !((pl.ate?.[k] || 0) >= 0.05)),
      v = table_mood(pl, { ...pl.ate, [more[0]]: 0.1 }) - table_mood(pl),
      next = {
        bread: s.n.mill ? 'bakery' : 'mill',
        meat: 'pasture',
        fish: 'fisher',
        fruit: 'orchard',
        cheese: s.n.pasture ? 'dairy' : 'pasture',
        smoked: 'smokehouse',
      };
    if (more.length && v >= 0.5 && !(more[0] === 'fish'))
      out.push([v, { text: `One more kind of food, ${WORD[more[0]]}: mood +${Math.max(1, Math.round(v))}.`, show: { build: next[more[0]] } }]);
    if ((pl.rations ?? 1) === 0) out.push([20, { text: 'Normal rations: mood +10.', show: { place: 1 } }]);
  }
  if (small(pl)) out.push([4, { text: 'A gift of 20 gold cheers them for some days.', show: { place: 1 } }]);
  for (const b of ['tavern', 'chapel', 'well', 'house']) {
    if (!fits(c, pl, b)) continue;
    const m = sums(c, pl, with_one(s, b)).mood - a.mood;
    if (m > 0) out.push([m, { text: `One ${s.n[b] ? 'more ' : ''}${H[b].name.toLowerCase()}: mood +${m}.`, show: { build: b } }]);
  }
  if (pl.tax > 0) {
    const q = sums(c, pl, s, { tax: pl.tax - 1 }),
      m = q.mood - a.mood;
    if (m > 0)
      out.push([
        m - 1.5,
        {
          text: `${C.tax[pl.tax - 1].name === 'None' ? 'No' : C.tax[pl.tax - 1].name} tax: mood +${m}, ${sign(q.f.gold - a.f.gold)} gold a day.`,
          show: { place: 1 },
        },
      ]);
  }
  if (a.days < 2.5 || pl.hungry > 0.05) out.push([30, { text: 'More food. Nothing weighs more than hunger.', show: { why: 'food' } }]);
  return out.sort((x, y) => y[0] - x[0]).map((x) => x[1]);
}

function work(c, pl) {
  if (camp(pl)) return pack('work', `Work in ${pl.name}`, 'without work', [], 0, { head: 'Workers come here by day. They live elsewhere.' }, 1);
  const s = stands(c, pl),
    a = sums(c, pl, s),
    more = Math.floor(extras(pl)),
    spare = Defs.REALM.village.spare,
    share = work_share(c),
    part = `${share > C.workers + 1e-9 ? `${Math.round(share * 100)} in 100` : '7 in 10'} of`,
    able = small(pl) ? Math.floor((extras(pl) + spare / C.workers) * share) : Math.floor(pl.people * share),
    wonder = work_hands(c, pl);
  const rows = small(pl)
    ? [{ text: more ? `${part} ${some(more, 'new person', 'new people')}, and ${spare} from the village` : 'Hands the village can spare', n: able }]
    : [{ text: `Old enough to work: ${part} ${Math.floor(pl.people)}`, n: able }];
  if (builders(pl)) rows.push({ text: 'Builders at work', n: -builders(pl) });
  if (wonder) rows.push({ text: 'Building the great work', n: -wonder });
  if (pl.queue.length) rows.push({ text: 'Teaching new soldiers', n: -pl.queue.length });
  for (const j of a.jobs) rows.push({ text: `${j.name} (${j.n} of ${n_many(j.max, 'place')})`, n: -j.n });
  const sum = rows.reduce((x, r) => x + r.n, 0);
  if (sum !== a.idle) rows.push({ text: small(pl) && sum > a.idle ? 'Stay with the old village fields' : 'Nobody is left over', n: a.idle - sum });
  const free = a.jobs.reduce((x, j) => x + (rests(j.id, c.season) ? 0 : j.max - j.n), 0),
    want = needs(c, pl).filter((b) => T[b] && may_stand(pl, b))[0],
    tips = [];
  if (a.idle > 0 && free > 0) tips.push({ text: `${some(free, 'place is', 'places are')} empty. Give them hands with plus.`, show: { place: 1 } });
  if (a.idle > 2)
    tips.push({
      text: `A ${H[want || 'woodcutter'].name.toLowerCase()} gives work to ${T[want || 'woodcutter'].jobs}.`,
      show: { build: want || 'woodcutter' },
    });
  if (!a.idle && free > 0)
    tips.push({ text: `${some(free, 'place is', 'places are')} empty. More homes bring more hands.`, show: { build: 'house' } });
  return pack(
    'work',
    `Work in ${pl.name}`,
    'without work',
    rows,
    a.idle,
    {
      head: a.idle
        ? `Without work, each gathers ${c.season < 3 ? `${C.forage} food and ` : ''}${C.gather} wood a day.`
        : small(pl)
          ? 'The old village works its own fields. What you build takes the hands counted here.'
          : 'Everybody has work.',
      go: c.season === 3 && a.jobs.some((j) => j.id === 'farm') ? 'Farmers, millers and fruit pickers have no work in winter.' : '',
      tips: able_tips(c, pl, tips),
    },
    1,
  );
}

const yours = (c) => [...c.places.values()].filter((q) => q.owner === 'you');
// ---------------------------------------------------------------- everything you own
// what is wrong in a place of yours, worst first: [{bad, text}]
export function trouble(c, pl) {
  const L = [],
    put = (bad, text) => L.push({ bad, text }),
    n = count(pl.garrison),
    home = pl.id === seat_id(c),
    live = !camp(pl);
  if (pl.siege) put(100, 'Surrounded and cut off from your storehouse');
  else if (c.danger_near(pl)) put(90, 'Enemies are near');
  else
    for (const a of c.armies.values())
      if (
        a.owner !== 'you' &&
        a.order?.place === pl.id &&
        ['storm', 'surround', 'raid', 'siege'].includes(a.order.do) &&
        (a.seen || a.warned === pl.id) &&
        c.hostile(a.owner, 'you')
      ) {
        put(85, 'Enemies are coming');
        break;
      }
  if (live && pl.hungry > 0.05) put(80, 'People are hungry');
  else if (live && pl.siege && pl.food_days < 2) put(78, `Food for ${pl.food_days < 1 ? 'less than a day' : some(Math.floor(pl.food_days), 'day')}`);
  if (live && pl.unrest > 0.45) put(70, pl.rule === 'local' ? 'The headman talks to your enemies' : 'Close to revolt');
  if (live && !home && pl.rule === '') put(60, 'Waiting to hear how you will rule');
  if (live && pl.mood < 25) put(55, 'So unhappy that people leave');
  else if (live && pl.mood < 38 && pl.unrest <= 0.45) put(40, 'People are unhappy');
  if (live && pl.cold) put(54, 'No firewood');
  if (gap(c, pl)) put(35, GAP.slice(0, -1));
  if (camp(pl) && n < 3) put(30, n ? `Half speed: only ${some(n, 'soldier')} of 3` : 'Half speed: no soldiers, it needs 3');
  else if (!n) put(20, 'No guards');
  return L.sort((a, b) => b.bad - a.bad);
}
// one row for each place, trouble first, and what all of them hold together. The goods of the rows add up to flow.
export function everything(c) {
  const RANK = { home: 0, castle: 1, ruin: 2, village: 3, site: 4 },
    flow = none(),
    sum = flow_all(c),
    cart = on_the_way(c);
  const rows = yours(c).map((pl) => {
    const T = trouble(c, pl);
    return {
      id: pl.id,
      name: pl.name,
      kind: pl.kind,
      p: pl.p,
      people: camp(pl) ? undefined : Math.floor(pl.people),
      room: Math.round(pl.room || 0),
      men: count(pl.garrison),
      built: room_for(pl) ? [built(c, pl), room_for(pl)] : undefined,
      joined: joined(c, pl),
      flow: {},
      trouble: T.map((x) => x.text),
      bad: T[0]?.bad || 0,
    };
  });
  for (const k of GOODS) {
    const J = rows.filter((r) => r.joined),
      e = even(
        J.map((r) => ({ text: r.id, n: num(c.places.get(r.id).flow?.[k]) })),
        sum[k],
        0.1,
      ),
      by = new Map(e.why.map((x) => [x.text, x.n]));
    flow[k] = e.now;
    for (const r of rows) r.flow[k] = r.joined ? by.get(r.id) || 0 : tenth(c.places.get(r.id).flow?.[k]);
  }
  rows.sort((a, b) => b.bad - a.bad || RANK[a.kind] - RANK[b.kind] || (a.name < b.name ? -1 : 1));
  const one = linked(c).find((q) => !camp(q)) || seat(c);
  return {
    rows,
    flow,
    store: c.vault?.store || one.store,
    cap: one.cap,
    cart,
    people: rows.reduce((n, r) => n + (r.people || 0), 0),
    men: c.soldiers(),
    away: c.soldiers() - rows.reduce((n, r) => n + r.men, 0),
    cut: rows.filter((r) => !r.joined).map((r) => r.name),
  };
}
function soldiers(c) {
  const rows = [],
    pay = pay_rate(c);
  let cost = 0;
  const put = (text, u) => {
    const n = count(u);
    if (!n) return;
    rows.push({ text, n });
    for (const k in u) cost += u[k] * (C.wage[k] || 0) * pay;
  };
  for (const q of yours(c)) put(q.name, q.garrison);
  for (const a of c.armies.values()) if (a.owner === 'you') put(a.name, a.units);
  const n = c.soldiers(),
    free = c.room_left(),
    wait = yours(c).reduce((x, q) => x + q.queue.reduce((y, j) => y + j.n, 0), 0);
  return pack(
    'soldiers',
    'Your soldiers',
    'soldiers',
    rows,
    n,
    {
      head: `They eat ${n * C.eats} food and cost ${tenth(cost)} gold a day.`,
      go: `${wait ? `${wait} more are in training. ` : ''}${free > 0 ? `${some(free, 'bed is', 'beds are')} free.` : 'No bed is free.'}`,
      tips: [
        free < 6 && { text: 'A barracks: 12 more beds.', show: { build: 'barracks' } },
        { text: free > 0 ? 'Raise more in Soldiers.' : 'See who you have.', show: { tab: 'soldiers' } },
      ],
    },
    1,
  );
}
function beds_(c) {
  const rows = [];
  for (const q of yours(c)) {
    const b = beds(c, q);
    rows.push({ text: `Beds in ${q.name}`, n: b });
    if (own_beds(c, q)) rows.push({ text: `Men of ${q.name} in their own houses`, n: own_beds(c, q) });
  }
  const n = c.soldiers(),
    wait = yours(c).reduce((x, q) => x + q.queue.reduce((y, j) => y + j.n, 0), 0);
  rows.push({ text: 'Your soldiers', n: -n });
  if (wait) rows.push({ text: 'In training', n: -wait });
  return pack(
    'beds',
    'Beds for soldiers',
    'beds free',
    rows,
    c.room_left(),
    { head: 'Every soldier needs a bed, also those on the march.', tips: [{ text: 'A barracks: 12 more beds.', show: { build: 'barracks' } }] },
    1,
  );
}

// ---------------------------------------------------------------- how strong a place is
function force(c, pl) {
  const u = { ...pl.garrison },
    rows = [];
  let h = pl.hero,
    near = 0;
  for (const k in pl.garrison) rows.push({ text: `${pl.garrison[k]} ${men(k, pl.garrison[k])}`, n: power({ [k]: pl.garrison[k] }) });
  for (const a of c.armies.values())
    if (a.owner === pl.owner && a.owner && !a.fight && beside(c.land, pl, a.p)) {
      for (const k in a.units) u[k] = (u[k] || 0) + a.units[k];
      near += power(a.units);
      h ||= a.hero;
    }
  if (near) rows.push({ text: 'Your army close by', n: near });
  const levy = c.levy_of(pl);
  if (levy) {
    rows.push({ text: `${levy} townspeople with arms`, n: levy });
    u.spear = (u.spear || 0) + levy;
  }
  const plain = power(u),
    hero = h && c.heroes.get(h),
    all = power(u, {}, hero);
  if (all > plain) rows.push({ text: `${hero.name} leads them`, n: all - plain });
  return { rows, u, hero, all };
}
function strength(c, pl) {
  const { rows, all } = force(c, pl),
    v = c.wall_of(pl),
    w = works(c.land, pl.id),
    now = c.strength_at(pl);
  if (v > 1) rows.push({ text: `The walls make them ${tenth(v)} times as strong`, n: all * (v - 1) });
  const wl = Math.round(w.len),
    mine = pl.owner === 'you',
    tips =
      mine && camp(pl) && !c.land.keep(pl.id)
        ? [
            fits(c, pl, 'barracks') && { text: 'A barracks first. Then you can put walls, towers and gates around it.', show: { build: 'barracks' } },
            { text: 'Or send soldiers there to stay.' },
          ]
        : mine && gap(c, pl)
          ? [{ text: `${GAP} Close the ring and put a gate in.`, show: { tab: 'walls' } }, { text: 'More soldiers.' }]
          : mine
            ? [
                wl < 25
                  ? { text: `Walls only count starting at 25 tiles. You have ${wl}.`, show: { tab: 'walls' } }
                  : w.high < 2.5
                    ? { text: 'Higher walls. Ladders reach these.', show: { tab: 'walls' } }
                    : w.towers < 16
                      ? { text: 'One tower more: a tenth stronger.', show: { tab: 'towers' } }
                      : null,
                { text: 'More soldiers.', show: { tab: 'soldiers' } },
              ]
            : [];
  let foe = null;
  if (mine) for (const a of c.armies.values()) if (a.seen && a.order?.place === pl.id && c.hostile(a.owner, 'you')) foe = a;
  return pack(
    'strength',
    `Strength of ${pl.name}`,
    'foot soldiers in the open',
    rows,
    now,
    {
      head: `It holds like ${Math.round(now)} foot soldiers in the open would.`,
      go: foe
        ? `${c.who(foe.owner)} comes with ${Math.round(power(foe.units))}.`
        : wl >= 25
          ? `${wl} tiles of wall, ${some(w.towers, 'tower')}.`
          : gap(c, pl)
            ? GAP
            : 'It has no walls worth the name.',
      tips,
    },
    1,
  );
}

function lord(c, l) {
  const rows = l.why.map((x) => ({ ...x })),
    sum = rows.reduce((a, x) => a + x.n, 0),
    n = Math.round(num(l.feel));
  if (sum !== n) rows.push({ text: 'It goes no further than 100', n: n - sum });
  const go =
    l.truce > c.t
      ? `Your truce holds for ${Math.ceil((l.truce - c.t) / C.day)} days.`
      : l.at_war
        ? 'You are at war.'
        : n < -28
          ? 'Below -28 he looks for a reason to attack.'.replace('he', lady(l) ? 'she' : 'he')
          : n < 28
            ? `At 28 ${lady(l) ? 'she' : 'he'} would send men to help you.`
            : 'Would help you in a war.';
  return pack(
    'lord',
    l.name,
    'of 100',
    rows,
    n,
    { head: l.line, go, tips: [{ text: l.at_war ? 'Ask for peace. Gold helps.' : 'A gift warms them for a while.' }] },
    1,
  );
}

// ---------------------------------------------------------------- before you build
const S_NAME = (i) => C.seasons[i];
// what changes in goods, hands and mood when s becomes w
function change(c, pl, kind, y) {
  const s = stands(c, pl),
    w = with_one(s, kind, y),
    a = sums(c, pl, s),
    b = sums(c, pl, w),
    t = T[kind] && { ...T[kind], jobs: jobs_in(c, kind) },
    out = [],
    put = (text, good, n) => out.push({ text, n, good }),
    d = (k) => b.f[k] - a.f[k];
  const jn = (o, id) => o.jobs.find((x) => x.id === id)?.n || 0,
    got = t ? jn(b, kind) - jn(a, kind) : 0,
    winter = rests(kind, c.season);
  if (kind === 'farm' || kind === 'orchard') {
    const e = YEAR.map((i) => flows(c, pl, w, null, i).f.food - flows(c, pl, s, null, i).f.food),
      say = (i) => (Math.round(e[i]) ? `${sign(Math.round(e[i]))} in ${S_NAME(i)}` : `none in ${S_NAME(i)}`);
    const other = [2, 3, 0].filter((i) => i !== c.season).slice(0, 2);
    put(`${Math.round(e[c.season]) ? sign(Math.round(e[c.season])) : 'No'} food a day now, ${other.map(say).join(', ')}`, e[2] > 0.5, e[c.season]);
  } else if (FOOD_TRADES.includes(kind)) {
    const now = Math.round(b.kitchen.made - a.kitchen.made),
      year = Math.round(ahead(c, pl, w).made - ahead(c, pl, s).made);
    if (kind === 'smokehouse') put('Adds no extra food, but smoked food never spoils');
    else put(`${now ? sign(now) : 'No'} meals a day now, about ${year ? sign(year) : 'none'} over the year`, year > 0.5, year);
  } else if (['woodcutter', 'quarry', 'mine', 'market'].includes(kind)) {
    const k = t.good;
    put(`${Math.round(d(k)) ? sign(Math.round(d(k))) : 'No'} ${k} a day`, d(k) > 0.5, d(k));
  }
  if (CHAIN[kind]) chain_words(c, pl, kind, s, a, b, put);
  const main = FOOD_TRADES.includes(kind) ? 'food' : t?.good;
  if (t) {
    const left = a.jobs.filter((x) => x.id !== kind && jn(b, x.id) < x.n).map((x) => `${x.n - jn(b, x.id)} ${x.name.toLowerCase()}`);
    if (winter && held(pl, kind, (s.n[kind] || 0) * t.jobs))
      put(`Stays empty: you set ${t.name.toLowerCase()} to ${pl.want[kind]}. Press plus for them in spring`, false);
    else if (winter) put(`Needs ${some(t.jobs, 'worker')} from spring on`);
    else if (got >= t.jobs)
      put(
        `${some(t.jobs, 'worker')}, ${left.length ? `taken from ${list(left)}` : small(pl) && a.idle < t.jobs ? 'the village has hands to spare' : `you have ${a.idle} free`}`,
        !left.length,
      );
    else if (got > 0) put(`Needs ${some(t.jobs, 'worker')}, only ${got} can come`, false);
    else if (a.idle > 0) put('You chose fewer hands for this work: press plus in the panel of the place', false);
    else put(`Needs ${some(t.jobs, 'worker')}, and nobody is free: it waits for more people`, false);
    if (!winter) for (const k of GOODS) if (k !== main && Math.abs(d(k)) >= 1.5) put(`${sign(Math.round(d(k)))} ${k} a day`, d(k) > 0, d(k));
  }
  const m = b.mood - a.mood;
  if (m) put(`Mood ${sign(m)}`, m > 0, m);
  const cap = main === 'food' ? a.cap.food : a.cap.goods;
  if (main && main !== 'gold' && pl.store[main] >= cap * 0.97) put(`Your storehouse of ${main} is full (${Math.round(cap)}): more is lost`, false);
  return { out, s, a, b, m };
}
// what a step of a chain finds before and after it, in the numbers of today
function chain_words(c, pl, kind, s, a, b, put) {
  const i = a.kitchen.in,
    n = (v) => Math.round(v),
    L = pl.larder || {},
    m = s.n,
    has = (k) => m[k] > 0,
    stock = (v) => (v >= 1 ? ` and ${n(v)} in store` : ''),
    late = c.season === 3 ? ' (mills rest in winter)' : '';
  if (kind === 'farm')
    put(
      has('mill')
        ? `Your mills make ${tenth(milling(s) * 100)}% more meals of its grain`
        : 'People eat its grain as porridge. A mill makes 40% more of it',
    );
  if (kind === 'mill')
    put(
      has('farm')
        ? `Grinds up to ${T.mill.day} grain a day, what 4 farms bring at harvest. Your farms bring ${n(i.farm)} now${stock(L.grain)}`
        : 'Needs grain: build a farm first',
      has('farm') ? undefined : false,
    );
  if (kind === 'bakery')
    put(
      has('mill')
        ? `Bakes up to ${T.bakery.day} flour a day. Your mills give ${n(i.mill * (1 + milling(s)))} now${stock(L.flour)}${late}`
        : 'Needs flour: build a mill first',
      has('mill') ? undefined : false,
    );
  if (kind === 'pasture') {
    put(has('butcher') ? `Your butcher makes ${tenth(extra(s, 'butcher') * 100)}% more of its meat` : 'A butcher would make 60% more of its meat');
    put(has('dairy') ? 'Your dairy makes cheese of its milk' : 'Its milk goes to waste until you build a dairy');
  }
  if (kind === 'hunter')
    put(has('butcher') ? `Your butcher makes ${tenth(extra(s, 'butcher') * 100)}% more of the game` : 'A butcher would make 60% more of the game');
  if (kind === 'butcher')
    put(
      has('pasture') || has('hunter')
        ? `Works on up to ${T.butcher.day} a day. ${n(i.pasture + i.hunter)} come in now`
        : "Needs animals or game: build a pasture or a hunter's hut first",
      has('pasture') || has('hunter') ? undefined : false,
    );
  if (kind === 'dairy')
    put(
      has('pasture') ? `Takes up to ${T.dairy.day} milk a day. Your pastures give ${n(i.milk)} now` : 'Needs milk: build a pasture first',
      has('pasture') ? undefined : false,
    );
  if (kind === 'smokehouse') {
    const f = i.pasture + i.hunter + i.butcher * extra(s, 'butcher') + i.fisher;
    put(
      f > 0.5
        ? `Smokes up to ${T.smokehouse.day} a day: half of the ${n(f)} fresh meat and fish that come in, and what would go bad`
        : "Needs fresh meat or fish: build a pasture, a hunter's hut or a fishing hut first",
      f > 0.5 ? undefined : false,
    );
    put('Burns 1 wood for 10 meals');
  }
  if (kind === 'orchard') put(`Gives 10% at first and full crops after a year. The numbers are for grown trees`);
  if (kind === 'hopfield')
    put(
      has('brewery')
        ? `${T.hopfield.season[1]} hops a day in summer, ${T.hopfield.season[2]} in autumn, for your brewery`
        : 'You can’t eat hops: a brewery turns them into beer',
      has('brewery') ? true : undefined,
    );
  if (kind === 'brewery') {
    put(
      has('hopfield')
        ? `One load of hops makes ${T.brewery.beer} mugs of beer. Your fields give ${n(i.hopfield)} hops a day now${stock(L.hops)}`
        : 'Needs hops: build a hop field first',
      has('hopfield') ? undefined : false,
    );
    put(has('tavern') ? `Beer in the tavern: mood up to +${C.beer.mood}` : 'People drink it in a tavern: you have none', has('tavern'));
  }
  const g = { bakery: 'bread', pasture: 'meat', hunter: 'meat', fisher: 'fish', orchard: 'fruit', dairy: 'cheese', smokehouse: 'smoked' }[kind],
    ready = !(CHAIN[kind].from && !CHAIN[kind].from.some(has));
  if (g && ready && !((pl.ate?.[g] || 0) >= 0.05)) {
    const v = Math.round(table_mood(pl, { ...pl.ate, [g]: 0.1 }) - table_mood(pl));
    if (v > 0) put(`${cap1(WORD[g])} on the table, a new kind of food: mood up to +${v}`, true);
  }
}
const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const EXTRA = {
  scriptorium: (c, pl, o) => {
    const n = o.s.n.scriptorium || 0,
      d = 9 * (n ? 0.5 : 1);
    return [
      { text: `+${tenth(d)} learning a day when its scribes are there`, good: true, n: d * 3 },
      n ? { text: 'You have one here: the second finds fewer who can read', good: false } : null,
    ];
  },
  house: (c, pl, o) => [
    { text: `Homes for ${C.house[1]} more: ${Math.floor(pl.people)} people, homes for ${o.a.room}`, good: true, n: C.house[1] },
    { text: pl.mood > 54 ? 'Gets bigger by itself: 8, later 12' : `Gets bigger when the mood is above 54 (now ${Math.round(pl.mood)})` },
  ],
  well: (c, pl, o) => [
    o.s.n.well ? { text: 'You have a well: a second one adds no mood', good: false } : null,
    { text: `Fires within ${H.well.douse} tiles go out sooner` },
  ],
  market: (c, pl, o) => (o.s.n.market ? [] : [{ text: 'You can buy and sell here', good: true }]),
  tavern: (c, pl, o) => serves('tavern', pl, o),
  chapel: (c, pl, o) => [...serves('chapel', pl, o), o.s.n.chapel ? null : { text: 'Grief after a war fades faster', good: true }],
  granary: (c, pl, o) => [
    {
      text: `Room for food ${o.a.cap.food}, then ${o.b.cap.food}. You have ${Math.floor(pl.store.food)}`,
      good: pl.store.food > o.a.cap.food * 0.6,
      n: C.cap.granary,
    },
  ],
  storehouse: (c, pl, o) => [
    {
      text: `Room ${o.a.cap.goods}, then ${o.b.cap.goods}, for wood, stone and iron each`,
      good: Math.max(pl.store.wood, pl.store.stone, pl.store.iron) > o.a.cap.goods * 0.6,
      n: C.cap.storehouse,
    },
  ],
  barracks: (c, pl, o) => {
    const w = with_one(o.s, 'barracks'),
      x = pace(o.s, 'spear')[0],
      y = pace(w, 'spear')[0],
      more = beds(c, pl, w) - beds(c, pl, o.s);
    return [
      more > 0 && { text: `${n_many(more, 'more bed')}: ${Math.max(0, c.room_left())} are free now`, good: true, n: more },
      ...(camp(pl)
        ? [
            {
              text: c.land.keep(pl.id) ? 'This camp has its heart already' : 'The heart of a guarded camp: walls, towers and gates can follow',
              good: !c.land.keep(pl.id),
            },
          ]
        : []),
      small(pl) && !o.s.n.barracks && { text: 'You can then raise soldiers in this village', good: true },
      !camp(pl) && {
        text: y > x ? `Soldiers are ready ${tenth(y)} times as fast as without any (now ${tenth(x)})` : 'Training gets no faster with more than 6',
        good: y > x,
      },
    ];
  },
  smithy: (c, pl, o) =>
    o.s.n.smithy
      ? [{ text: 'You have a smithy: one more changes nothing', good: false }]
      : [
          { text: 'Most soldiers ready 1.5 times as fast, swords, knights and crossbows 2 times', good: true },
          { text: 'Makes better weapons and armor: see Soldiers', good: true },
          { text: 'Soldiers cost 15% less gold and half the iron', good: true },
        ],
  stable: (c, pl) => [
    { text: `Room for 8 more horses, for knights and light riders: ${yours(c).reduce((n, q) => n + horses(stands(c, q)), 0)} now`, good: true, n: 8 },
    { text: `Each knight costs ${C.raise.knight.gold} gold and ${C.raise.knight.iron} iron` },
  ],
  yard: (c, pl, o) =>
    o.s.n.yard
      ? [{ text: "You have a mason's yard: one more changes nothing", good: false }]
      : [{ text: 'Mending costs a quarter less and goes 1.5 times as fast', good: true }],
  bell: (c, pl, o) =>
    o.s.n.bell
      ? [{ text: 'You have a bell: one more rings no louder', good: false }]
      : [
          {
            text: `When enemies storm, ${c.levy_of(pl) > 1 ? `${Math.round(c.levy_of(pl) * 1.25)} people take up arms, not ${c.levy_of(pl)}` : 'a quarter more people take up arms'}`,
            good: true,
          },
          { text: 'Raiders find two fifths less to carry off', good: true },
        ],
  watchtower: (c, pl, o) =>
    o.s.n.watchtower
      ? [{ text: 'You have a watchtower: one more sees no farther', good: false }]
      : [{ text: `Sees armies ${pl.rim + 54} tiles away, not ${pl.rim + 24}`, good: true, n: 30 }],
};
function serves(k, pl, o) {
  const n = Math.max(1, Math.floor(pl.people)),
    had = service(o.s, k);
  return [{ text: had >= n ? `You already serve all ${n_many(n, 'person', 'people')}` : `Serves ${T[k].serves} more: ${had} of your ${n_many(n, 'person', 'people')} now`, good: had < n }];
}

// kind = 'farm' or a tool {do:'wall', mat, h, top} | {do:'tower' ...} | {do:'gate', style} | {do:'trap', kind} | {do:'paint', g} | {do:'raise', kind}
// p = where (or null: on good ground). at = {pieces, gone}: what would really stand there, from a preview.
export function effects(c, kind, p, pl = seat(c), at = null) {
  if (typeof kind === 'object') {
    if (kind.do !== 'house') return arms(c, kind, pl, at);
    kind = kind.kind;
  }
  if (!H[kind] || !may_stand(pl, kind)) return [];
  const y = p && LOOKS.has(kind) ? suits(c, kind, p) * (T[kind].apart ? alone(c, kind, p, stands(c, pl).ids[kind]) : 1) : 1,
    o = change(c, pl, kind, y),
    out = [...o.out, ...(EXTRA[kind]?.(c, pl, o) || []).filter(Boolean)];
  if (p && y < 0.7 && ['woodcutter', 'quarry', 'mine', 'hunter', 'fisher'].includes(kind))
    out.push({
      text:
        kind === 'hunter'
          ? `Little game: ${Math.round(y * 100)} of 100`
          : kind === 'fisher'
            ? `Little water: ${Math.round(y * 100)} of 100`
            : `Poor ground: only ${Math.round(y * 100)} of 100`,
      good: false,
    });
  else if (p && y > 1.05) out.push({ text: `Rich ground: ${Math.round(y * 100)} of 100`, good: true });
  if (pl.siege) out.push({ text: 'Little work gets done while enemies are around', good: false });
  return out;
}
function piece_of(t, pl) {
  // one of what the tool makes; ten tiles of a wall
  const q = new Piece(),
    v = (x, y) => ({ x, y });
  q.place = pl.id;
  if (t.do === 'wall') Object.assign(q, { kind: 'wall', mat: t.mat, h: Defs.WALL_H[t.h]?.h ?? t.h, top: t.top, a: v(0, 0), b: v(10, 0) });
  else if (t.do === 'tower') Object.assign(q, { kind: 'tower', shape: t.shape, h: t.h, roof: t.roof, arm: t.arm });
  else if (t.do === 'gate') Object.assign(q, { kind: 'gate', sub: t.style, a: v(0, 0), b: v(4, 0) });
  else if (t.do === 'trap') Object.assign(q, { kind: 'trap', sub: t.kind });
  else return null;
  q.hp = q.hp_max = 1;
  return q.fit();
}
function stronger(c, pl, more, gone = []) {
  // [before, after]
  const { all } = force(c, pl),
    off = new Set(gone),
    L = [...c.land.pieces.values()].filter((q) => q.place === pl.id && !off.has(q.id)).concat(more);
  return [c.strength_at(pl), all * c.worth_of(works({ pieces: { values: () => L } }, pl.id)), works({ pieces: { values: () => L } }, pl.id)];
}
const secs = (n) => (n < 90 ? some(Math.max(1, Math.round(n)), 'second') : `${Math.round(n / 60)} minutes`);
const ram_time = (q) => {
  const E = Defs.ENGINE.ram,
    soft = q.kind === 'wall' ? Defs.WALL[q.mat].ram : q.kind === 'tower' ? Defs.TOWER[q.shape].blunt : q.kind === 'keep' ? 0.8 : 1;
  return Math.ceil(q.hp / (E.dmg * soft)) * E.every;
};
const climbs = (h) => {
  const E = Defs.ENGINE;
  return h <= E.ladder.climb
    ? 'Every ladder reaches the top'
    : h <= E.long_ladder.climb
      ? 'Only long ladders and siege towers reach the top'
      : h <= E.tower.climb
        ? 'Only siege towers reach the top'
        : 'Nothing they have reaches the top';
};
const reach = (q) => {
  const A = Defs.ARM[arm_of(q)],
    r = q.arm === 'archers' || !A.dmg ? Defs.UNIT.archer.range + 1 : A.range;
  return Math.round(r + q.h * Defs.HEIGHT_REACH);
};
const places = (q) => Math.max(0, Defs.TOWER[q.shape].places + Defs.ROOF[q.roof].places);
const WORKS = {
  oil: (put) => {
    const D = Defs.TRAP.oil;
    put(`Hangs over a gate within ${D.gate} tiles, one for each`);
    put(`Hurts everybody before it for about ${D.dmg}, again after ${D.every} seconds`, true);
    put(`Needs a man at the gate and ${D.wood} wood each time`);
  },
  stakes: (put) => {
    const D = Defs.TRAP.stakes;
    put(`Stops horses dead and hurts them for ${D.dmg}`, true);
    put('Men on foot only go a quarter slower');
    put(`Worn out after ${D.uses} horses`);
  },
  ditch: (put) => {
    const D = Defs.TRAP.ditch;
    put(`${D.w} tiles long. Slows anyone crossing by 40%`, true);
    put(`Lit once, it burns ${D.burn} seconds for ${D.dmg} a second`, true);
    put('Never in rain. Turn it with R before you place it');
  },
};
function arms(c, t, pl, at) {
  const out = [],
    put = (text, good, n) => out.push({ text, good, n });
  if (t.do === 'raise') return raise(c, t.kind, pl);
  if (t.do === 'paint') {
    const marsh = t.g === 'marsh' || t.g === 4;
    if (t.g === 'clear' || t.g === 0) return [];
    put(marsh ? 'Soldiers go at half speed here, heavy things at a quarter' : 'Nobody crosses until diggers fill it in', true);
    put('It helps in fights you watch, not in those you hear of');
    return out;
  }
  const L = at?.pieces?.length ? at.pieces : [piece_of(t, pl)].filter(Boolean),
    q = L.find((x) => x.kind === t.do);
  if (!q) return out;
  let [was, will, w] = stronger(c, pl, L, at?.gone);
  if (!big(pl) && t.do !== 'trap' && (gap(c, pl) || !works(c.land, pl.id).len)) {
    will = was;
    put('Walls here protect nobody until the ring is closed and has a gate');
  }
  if (t.do !== 'gate') {
    if (w.len < 25 && t.do !== 'trap') out.length || put(`Walls count from 25 tiles on: ${Math.round(w.len)} with this`);
    else if (w.len >= 25 && !out.length) {
      const d = Math.round(will) - Math.round(was);
      put(
        d
          ? `Strength of ${pl.name} ${Math.round(was)}, then ${Math.round(will)}`
          : `Strength of ${pl.name} stays ${Math.round(was)}: it counts how high and thick walls are, not how long`,
        d ? d > 0 : undefined,
        d,
      );
    }
  }
  if (t.do === 'wall') {
    put(climbs(q.h), q.h > Defs.ENGINE.ladder.climb);
    put(
      `${q.mat === 'wood' ? 'Axes and fire get through it' : 'Axes hardly scratch it'}. A ram needs ${secs(ram_time(q) * Math.min(1, 4 / Math.max(1, q.w)))}`,
      q.mat !== 'wood',
    );
  } else if (t.do === 'tower') {
    const A = Defs.ARM[arm_of(q)];
    if (A.dmg && q.arm !== 'archers') put(`Reaches ${reach(q)} tiles, needs ${A.crew} men`, true);
    put(`Room for ${some(places(q), 'archer')}, who shoot ${Math.round(Defs.UNIT.archer.range + 1 + q.h * Defs.HEIGHT_REACH)} tiles away`, true);
    put(`A ram needs ${secs(ram_time(q))}`);
    const n = count(pl.garrison);
    if (n < (A.crew || 1)) put(`Only ${some(n, 'soldier')} here to man it`, false);
  } else if (t.do === 'gate') {
    put('Your people and armies pass, enemies do not', true);
    put(`A ram needs ${secs(ram_time(q))}. Room for ${Defs.GATE[q.sub].places} men above it`);
  } else if (t.do === 'trap' && WORKS[q.sub]) WORKS[q.sub](put);
  else if (t.do === 'trap') {
    const D = Defs.TRAP[q.sub];
    put(`Hurts for ${D.dmg}${q.sub === 'tar' ? ' a second, and never in rain' : ''}. ${D.uses === 1 ? 'Works once' : `Works ${D.uses} times`}`, true);
  }
  return out;
}
function raise(c, k, pl) {
  const u = C.raise[k];
  if (!u) return [];
  const s = stands(c, pl),
    [a, b] = pace(s, k),
    pay = (C.wage[k] || 0) * pay_rate(c),
    { u: men, hero, all } = force(c, pl),
    more = (power({ ...men, [k]: (men[k] || 0) + 1 }, {}, hero) - all) * c.wall_of(pl);
  const d = c.dear(k),
    out = [
      { text: `Each eats ${C.eats} food and costs ${tenth(pay)} gold a day`, n: -pay },
      { text: `Ready in ${secs(C.raise_time[k] / a / b / folk_pace(c, pl))}` },
      { text: `Strength of ${pl.name} ${sign(more)}`, n: more, good: true },
    ];
  if (d > 1.15) out.push({ text: `You have so many that the price is ${tenth(d)} times as high`, good: false });
  return out;
}

// ---------------------------------------------------------------- what stands already
export function about(c, q) {
  const pl = c.places.get(q.place),
    rows = [],
    tips = [],
    put = (text, v, more) => rows.push({ text, v: String(v), ...more });
  if (!pl) return { rows, tips };
  rows.push(...level_rows(q));
  if (q.kind === 'wall' || q.kind === 'tower' || q.kind === 'gate' || q.kind === 'keep') {
    put('Health', `${Math.round(q.hp)} of ${Math.round(q.hp_max)}`, { good: q.sound() ? undefined : false });
    put('Height', `${tenth(q.h)}, about ${Math.round(q.h * 2)} meters`);
    if (q.kind === 'wall') {
      put('Ladders', climbs(q.h).replace(' reach the top', '').replace(' reaches the top', ''));
      put('Axes', q.mat === 'wood' ? 'get through it' : 'hardly scratch it', { good: q.mat !== 'wood' });
      if (q.h <= Defs.ENGINE.ladder.climb) tips.push({ text: 'High walls stop ordinary ladders.' });
      if (q.mat === 'wood') tips.push({ text: 'Stone does not burn.' });
    }
    if (q.kind === 'tower') {
      const A = Defs.ARM[arm_of(q)];
      put('Archers', `${places(q)}, reach ${Math.round(Defs.UNIT.archer.range + 1 + q.h * Defs.HEIGHT_REACH)} tiles`);
      if (A.dmg && q.arm !== 'archers') put(A.name, `reaches ${reach(q)} tiles, ${A.crew} men`);
    }
    if (q.kind === 'gate') put('Men above it', Defs.GATE[q.sub].places);
    put('A ram needs', secs(ram_time(q)));
    if (q.kind === 'keep') put('Beds', Defs.KEEP.stages[q.stage - 1].room);
    if (!q.sound())
      tips.unshift({
        text: pl.mending ? 'Masons are on their way.' : 'Repair the walls using the button there.',
        show: pl.mending ? null : { place: 1 },
      });
    return { rows, tips: tips.slice(0, 2) };
  }
  if (q.kind !== 'house') return { rows, tips };
  if (is_wonder(q.sub)) {
    const W = c.wonders.find((w) => w.id === q.id);
    if (!W) return { rows, tips };
    if (W.done) {
      put('It stands', firm(c, W) ? 'and gives you all it can' : 'badly damaged, and gives nothing', { good: firm(c, W) });
      if (!q.sound()) tips.push({ text: 'Repair it using the button there.', show: { place: 1 } });
      return { rows, tips };
    }
    const need = whole_of(c, W.kind),
      t = time_left(c, W);
    put(WSTEP[stage_of(W.p)], `${Math.floor(W.p * 100)} of 100`, { bar: W.p });
    for (const g in need) put(NAME[g], `${Math.min(need[g], Math.round(W.got[g]))} of ${need[g]} brought`, { bar: clamp(W.got[g] / need[g], 0, 1) });
    if (W.wait) put('Now', W.wait, { good: false });
    else if (Number.isFinite(t)) put('Ready in', `about ${tenth(t / C.day)} days`);
    return { rows, tips };
  }
  const all = stands(c, pl),
    ids = small(pl) ? [...(all.ids[q.sub] || [])].sort((x, y) => x - y) : [];
  if (ids.indexOf(q.id) >= 0 && ids.indexOf(q.id) < (pl.old?.[q.sub] || 0)) {
    if (q.sub !== 'house') put('Works for', 'the village: carts bring what is left');
    return { rows, tips };
  }
  const k = q.sub,
    R = {},
    s = small(pl) ? halves(pl, all)[1] : all,
    a = sums(c, pl, all, null, c.season, R),
    t = T[k],
    n = s.n[k] || 1,
    j = a.jobs.find((x) => x.id === k),
    y = pl.yields[q.id] ?? 1;
  const row = (g, text) => (R[g] || []).filter((r) => r.text === text).reduce((x, r) => x + r.n, 0),
    mine = (v) => (v * output(q)) / (s.good[k] || n);
  const stop = halt_of(c, pl, q);
  if (stop) {
    put(stop.rest ? 'Now' : 'Stands still', stop.why, { good: stop.rest ? undefined : false });
    if (!stop.rest) tips.push({ text: `${stop.need}.`, show: stop.show || null });
  }
  if (CHAIN[k] && k !== 'farm' && k !== 'mill') chain_rows(c, pl, q, k, s, a, n, y, put, tips);
  else if (k === 'farm' || k === 'woodcutter' || k === 'quarry' || k === 'mine') {
    const made = row(t.good, { farm: 'Farms', woodcutter: 'Woodcutters', quarry: 'Quarries', mine: 'Mines' }[k]),
      v = s.good[k] ? (made * y * output(q)) / s.good[k] : 0;
    put('Makes now', `${tenth(v)} ${t.good} a day`, { good: v > 0 });
    if (k === 'farm')
      put(
        'In autumn',
        `${tenth(farm_day(c, 2) * y * output(q) * ((f) => (f ? f.n / Math.max(1, f.max) : 0))(jobs_of(c, pl, s, 2).seen.farm))} a day`,
      );
    put(k === 'woodcutter' ? 'Trees near it' : 'Ground', `${Math.round(y * 100)} of 100`, { bar: y / 1.5, good: y >= 0.7 });
    if (k === 'woodcutter' && y < 0.6) tips.push({ text: 'The trees are thin here. Build in thicker woods.', show: { build: k } });
    else if (y < 0.7) tips.push({ text: 'Another one on better ground makes more.', show: { build: k } });
    if (k === 'farm' && c.season === 3 && j && held(pl, 'farm', j.max))
      tips.push({ text: `Farmers are set to ${pl.want.farm} of ${j.max}. Press plus for them now, and they start in spring.`, show: { place: 1 } });
    else if (k === 'farm' && c.season === 3) tips.push({ text: 'Nothing grows in winter. Its farmers do other work.' });
    if (k === 'farm' && n > (s.n.mill || 0) * T.mill.farms)
      tips.push({ text: `${n_many(n - (s.n.mill || 0) * T.mill.farms, 'farm has', 'farms have')} no mill. With one they give 40% more.`, show: { build: 'mill' } });
  } else if (k === 'mill') {
    put('Takes', 'grain');
    put('Makes', 'flour');
    put('Grinds now', `${tenth(mine(a.kitchen.in.mill))} of ${T.mill.day * output(q)} grain a day`, {
      bar: mine(a.kitchen.in.mill) / (T.mill.day * output(q)),
    });
    put('Adds now', `${tenth(mine(a.kitchen.in.mill) * (T.mill.more + gain_of(q, 'more') / 100))} meals a day`);
    put('Serves', `${Math.min(s.n.farm || 0, n * T.mill.farms)} of your ${some(s.n.farm || 0, 'farm')}`);
    if (n * T.mill.farms > (s.n.farm || 0)) tips.push({ text: 'It could serve more farms.', show: { build: 'farm' } });
  } else if (k === 'market') {
    put('Earns now', `${tenth(mine(a.f.gold - sums(c, pl, { ...s, n: { ...s.n, market: 0 } }).f.gold))} gold a day`);
    tips.push({ text: 'More people, villages and friendly lords bring more trade.' });
  } else if (k === 'tavern' || k === 'chapel') {
    const m = pl.why?.find((x) => x.text === `The ${k}`)?.n || 0,
      need = Math.floor(pl.people),
      can = j ? Math.floor((j.n / j.max) * service(s, k)) : 0;
    put('Mood now', sign(m), { good: m > 0 });
    put('Serves', `${Math.min(need, can)} of ${n_many(need, 'person', 'people')}`, { bar: Math.min(1, can / Math.max(1, need)) });
    if (k === 'tavern' && pl.larder) {
      const b = pl.larder.beer;
      put('Beer', b > 0.5 ? `${Math.floor(b)} mugs, mood ${sign(pl.why?.find((x) => x.text === 'Beer in the tavern')?.n || 0)}` : 'none', {
        good: b > 0.5 ? true : undefined,
      });
      if (b <= 0.5)
        tips.push({
          text: s.n.brewery
            ? 'No beer now. The brewery needs hops.'
            : s.n.hopfield
              ? 'A brewery makes beer: mood up to +6.'
              : 'Beer lifts the mood by 6 more: a hop field first, then a brewery.',
          show: { build: s.n.hopfield && !s.n.brewery ? 'brewery' : 'hopfield' },
        });
    }
    if (can < need) tips.push({ text: `One more ${k} would serve ${T[k].serves} more.`, show: { build: k } });
  } else if (k === 'house') {
    const lv = q.level || 1;
    put('Homes for', `${C.house[lv]} people`);
    if (lv < 3) put('Next', lv === 1 ? 'a good house for 8' : 'a stone house for 12');
    const e = homes(c, pl);
    if (lv < 3 && e.go)
      tips.push({ text: lv === 1 || !s.lv[1] ? e.go : `Needs mood above 64 (now ${Math.round(pl.mood)}), 110 people, 90 stone and 60 wood.` });
  } else if (k === 'granary' || k === 'storehouse') {
    const cap = k === 'granary' ? a.cap.food : a.cap.goods,
      L = k === 'granary' ? ['food'] : ['wood', 'stone', 'iron'];
    put('Room it adds', benefit(q, k === 'granary' ? 'food' : 'goods'));
    for (const g of L) put(NAME[g], `${Math.floor(pl.store[g])} of ${cap}`, { bar: clamp(pl.store[g] / cap, 0, 1) });
    if (L.some((g) => pl.store[g] >= cap * 0.95)) tips.push({ text: 'Nearly full. One more would help.', show: { build: k } });
  } else if (k === 'barracks') {
    put('Beds', Math.floor(benefit(q, 'beds')));
    put('Beds free in all', Math.max(0, c.room_left()));
    put('Training', `${tenth(pace(s, 'spear')[0])} times as fast`);
    if (!camp(pl)) tips.push({ text: 'Raise soldiers.', show: { tab: 'soldiers' } });
  } else if (k === 'smithy') {
    put('Training', `${pace(s, 'spear')[1]} times as fast, heavy arms ${pace(s, 'swords')[1]} times`);
    put('Price', '15% less gold, half the iron');
  } else if (k === 'scriptorium') {
    const L = [];
    learning(c, L);
    const r = L.find((x) => x.place === pl.id && /script/i.test(x.text));
    put('Learning now', `${tenth((r?.n || 0) / n)} a day`, { good: !!r });
    put('Your kingdom learns', `${tenth(learn_rate(c))} a day`);
    tips.push({ text: 'Press R to see what your scholars study.' });
  } else if (k === 'stable') put('Room for', `${n_many(benefit(q, 'horses'), 'horse')}`);
  else if (k === 'well') {
    put('Mood now', sign(pl.why?.find((x) => x.text === 'Clean water')?.n || 0));
    put('Puts out fires', `within ${benefit(q, 'radius')} tiles`);
  } else if (k === 'yard') put('Mending', `a quarter cheaper, ${1 + (s.up?.mend || 0) / 100} times as fast`);
  else if (k === 'watchtower') put('Sees armies', `${pl.rim + watch(s)} tiles away`);
  if (camp(pl) && k === 'barracks') {
    put('Heart of the camp', 'yes');
    if (gap(c, pl)) tips.unshift({ text: GAP, show: { tab: 'walls' } });
  }
  if (j && t) {
    put('Jobs filled', k === 'smithy' || n === 1 ? `${j.n} of ${j.max}` : `${j.n} of ${j.max} in all ${n}`, {
      bar: j.max ? j.n / j.max : 0,
      good: j.n >= j.max || rests(k, c.season),
    });
    if (!stop && j.n < j.max && !rests(k, c.season))
      tips.unshift(
        a.idle
          ? { text: 'Press + to add workers here.', show: { place: 1 } }
          : { text: 'More homes bring more hands.', show: { build: 'house' } },
      );
  }
  return { rows, tips: able_tips(c, pl, tips).slice(0, 2) };
}

// the sheet of a step in a food chain: what it takes, what it makes, how much today
function chain_rows(c, pl, q, k, s, a, n, y, put, tips) {
  const i = a.kitchen.in,
    X = CHAIN[k],
    t = { ...T[k], day: T[k].day * output(q), more: T[k].more + gain_of(q, 'more') / 100, beer: T[k].beer + gain_of(q, 'more') / 100 },
    share = output(q) / (s.good[k] || n),
    one = (v) => tenth(v * share),
    field = i[k] * y * share * (t.apart ? alone(c, k, q.p, s.ids[k], q.id) : 1),
    tip = (text, b) => tips.push({ text, show: { build: b } });
  if (X.takes) put('Takes', X.takes);
  put('Makes', X.makes);
  if (k === 'bakery') {
    put('Bakes now', `${one(i.bakery)} of ${t.day} flour a day`, { bar: (i.bakery * share) / t.day });
    put('Adds now', `${one(i.bakery * t.more)} meals a day`);
  } else if (k === 'butcher') {
    put('Works on now', `${one(i.butcher)} of ${t.day} a day`, { bar: (i.butcher * share) / t.day });
    put('Adds now', `${one(i.butcher * t.more)} meals a day`);
    if (i.butcher && i.butcher < n * t.day * 0.5) tip('It could work on more: another pasture.', 'pasture');
  } else if (k === 'dairy') {
    put('Takes now', `${one(i.dairy)} of ${t.day} milk a day`, { bar: (i.dairy * share) / t.day });
    put('Gives now', `${one(i.dairy * (1 + t.more))} cheese a day`);
    if (i.dairy && i.dairy < n * t.day * 0.5) tip('It could take the milk of more pastures.', 'pasture');
  } else if (k === 'smokehouse') {
    put('Smokes now', `${one(i.smokehouse)} of ${t.day} a day`, { bar: (i.smokehouse * share) / t.day });
    put('Burns', `${one(a.kitchen.wood)} wood a day`);
    put('Smoked in store', Math.floor(pl.larder?.smoked || 0));
  } else if (k === 'brewery') {
    put('Brews now', `${n_many(one(i.brewery * t.beer), 'mug')} a day`);
    put('Beer in store', `${Math.floor(pl.larder?.beer || 0)} of ${C.beer.cap}`, { bar: (pl.larder?.beer || 0) / C.beer.cap });
    if (!s.n.tavern) tip('People drink it in a tavern.', 'tavern');
  } else {
    put(
      'Gives now',
      k === 'pasture'
        ? `${tenth(field)} meat and ${tenth(s.good.pasture ? i.milk * y * share : 0)} milk a day`
        : `${tenth(field)} ${k === 'hopfield' ? 'hops' : 'meals'} a day`,
      { good: field > 0 ? true : undefined },
    );
    if (k === 'orchard') {
      const g = grown(c, pl, q.id);
      put('Trees grown', `${Math.round(g * 100)} of 100`, { bar: g, good: true });
      put('In autumn', `${tenth(farm_day(c, 2) * y * output(q) * g)} meals a day`);
    }
    if (k === 'hunter' || k === 'fisher') {
      const w = alone(c, k, q.p, s.ids[k], q.id);
      put(k === 'hunter' ? 'Woods near it' : 'Water near it', `${Math.round(y * 100)} of 100`, { bar: y / 1.2, good: y >= 0.6 });
      if (w < 1) put('Shares it with', some(Math.round((1 / w - 1) / 0.6), 'other hut'));
    } else put('Ground', `${Math.round(y * 100)} of 100`, { bar: y / 1.5, good: y >= 0.7 });
    if ((k === 'pasture' || k === 'hunter') && !s.n.butcher)
      tip(`A butcher makes 60% more of ${k === 'hunter' ? 'the game' : 'the meat'}.`, 'butcher');
    if (k === 'pasture' && !s.n.dairy) tip('Its milk goes to waste. A dairy makes cheese of it.', 'dairy');
    if (k === 'hopfield' && !s.n.brewery) tip('A brewery makes beer of the hops.', 'brewery');
    if (k === 'fisher' && !s.n.smokehouse) tip('Fresh fish goes bad in days. A smokehouse makes it keep.', 'smokehouse');
  }
}

// ---------------------------------------------------------------- the goal, with the reason and the number
const SAY = {
  wood: (c) => `The storehouse of wood changes by ${sign(all_day(c, 'wood'))} a day. One more in thick trees adds up to ${T.woodcutter.day}.`,
  farm: (c) => {
    const h = seat(c);
    return `${Math.floor(h.people)} people and ${n_many(count(h.garrison), 'soldier')} eat ${Math.floor(h.people) + count(h.garrison)} food a day at home. Today the storehouse changes by ${sign(all_day(c, 'food'))}.`;
  },
  bread: (c) => {
    const n = stands(c, seat(c)).n;
    return `Step ${n.mill ? (n.bakery ? 3 : 2) : 1} of 3. ${!n.farm ? 'A farm first: it grows the grain.' : !n.mill ? 'A mill grinds the grain of your farms into flour: 40% more meals.' : !n.bakery ? 'A bakery makes the flour into bread: another quarter more, and better cheer.' : 'Wait for the first loaves. If they do not come, click the bakery: it says why.'}`;
  },
  table: (c) => {
    const pl = seat(c),
      k = kinds(pl);
    return `On the table now: ${k.length ? list(k.map((x) => WORD[x])) : 'only plain meals'}. Try a pasture or a hunter's hut for meat, an orchard for fruit, a dairy for cheese. It counts once it is 1 in 20 meals.`;
  },
  homes: (c) =>
    `${Math.floor(seat(c).people)} people live here, with homes for ${at_home(c).room}. Each house has room for 5, and new people move in by themselves.`,
  stone: () => `A quarry on good rock cuts ${T.quarry.day} stone a day. Walls, wells and chapels need it.`,
  well: () => 'Clean water lifts the mood by 3. Without a well, a city of more than 80 people loses 7.',
  market: () => `It earns ${T.market.day} gold a day and more with every person and village. There you can also buy and sell.`,
  men20: (c) => `You have ${c.soldiers()} soldiers and ${Math.max(0, c.room_left())} free beds. Each eats 1 food and costs 0.3 to 0.4 gold a day.`,
  wall: () => 'Leave no gap, and put a gate in. Walls begin to count at 25 tiles, and a ring of 40 fits around the keep.',
  village: () => 'March out with more strength than stands on its walls, or bring gifts until their trust reaches 45 out of 100 and ask them to join.',
  barracks: (c) => `12 more beds. You have ${Math.max(0, c.room_left())} free now. Soldiers are also ready 1.5 times as fast.`,
  winter: (c) => {
    const h = seat(c),
      n = Math.max(0, Math.round(-all_day(c, 'food', 3) * C.season)),
      w = Math.max(
        0,
        Math.round((joined(c, h) ? linked(c) : [h]).reduce((x, q) => x + (camp(q) ? 0 : extras(q)), 0) * C.winter_wood * frost(c) * (c.full ? perk(c, 'you', 'cold') : 1) * C.season),
      );
    return `Winter lasts 3 days and fields rest. With what comes in even then, your places together need about ${n} food in store and ${w} wood. You have ${Math.floor(h.store.food)} and ${Math.floor(h.store.wood)}.`;
  },
  cheer: () => 'A tavern lifts the mood by up to 10 and serves 80 people. A chapel lifts it by up to 8 and serves 120.',
  men70: (c) => `You have ${c.soldiers()} soldiers and ${Math.max(0, c.room_left())} free beds. A barracks has 12 beds, a village adds a few.`,
  site: () => 'March there with a few soldiers. Three who stay make it work at full speed, and carts bring what they make to your storehouse.',
  villages3: (c) =>
    `You hold ${c.mine('village').length}. Bring gifts until one trusts you with 45 of 100, or march out with more strength than it has.`,
  villages5: (c) =>
    `You hold ${c.mine('village').length}. Bring gifts until one trusts you with 45 of 100, or march out with more strength than it has.`,
  castle: (c) => weakest(c),
  castle2: (c) => weakest(c),
  keep: () => {
    const K = Defs.KEEP.stages[1];
    return `Click your keep, then Build it up. It costs ${K.cost.stone} stone, ${K.cost.wood} wood and ${K.cost.gold} gold and gives ${K.room - Defs.KEEP.stages[0].room} more beds.`;
  },
  streets: (c) => {
    const h = seat(c);
    return `A house turns to stone by itself when the mood is above 64 (now ${Math.round(h.mood)}), more than 110 people live here (now ${Math.floor(h.people)}) and 90 stone and 60 wood are in store.`;
  },
  knights: () =>
    'One stable has room for 8 horses, knights and riders together. Each knight costs 38 gold, 8 iron and 10 food. A smithy halves the iron.',
  ready: (c) =>
    `You hold ${Math.round(num(c.share) * 100)} of every 100 fields. At ${RULES.leaguePercent} the lords still standing join against you.`,
  win: (c) => `You hold ${num(c.held?.castles)} of ${n_many(c.held.of, 'castle')}. Take them all, or win the last war.`,
};
function weakest(c) {
  let best = null,
    v = 1e9;
  for (const q of c.places.values())
    if (q.kind === 'castle' && q.owner !== 'you') {
      const s = c.strength_at(q);
      if (s < v) {
        v = s;
        best = q;
      }
    }
  if (!best) return 'You hold every castle.';
  let mine = 0;
  for (const q of yours(c)) mine += power(q.garrison);
  for (const a of c.armies.values()) if (a.owner === 'you') mine += power(a.units);
  return `The weakest is ${best.name}: it fights like ${Math.round(v)} foot soldiers in the open. All your soldiers together count for ${Math.round(mine)}. Ladders, rams and hunger help.`;
}
// every kind of soldier you have, wherever they are
export function army_table(c) {
  const u = {},
    pay = pay_rate(c),
    add = (o) => {
      for (const k in o) if (o[k]) u[k] = (u[k] || 0) + o[k];
    };
  for (const q of yours(c)) add(q.garrison);
  for (const a of c.armies.values()) if (a.owner === 'you') add(a.units);
  return Object.keys(u).map((k) => ({
    kind: k,
    n: u[k],
    power: Math.round(power({ [k]: u[k] })),
    food: tenth(u[k] * C.eats),
    gold: tenth(u[k] * (C.wage[k] || 0) * pay),
  }));
}
export const wall_tiles = (c, pl) => {
  const w = works(c.land, pl.id);
  return { len: Math.round(w.len), towers: w.towers };
};
const at_home = (c) => sums(c, seat(c));
// a day of the store at home: of all places that share it
const all_day = (c, k, season = c.season) => {
  const h = seat(c);
  return (joined(c, h) ? linked(c) : [h]).reduce((x, q) => x + sums(c, q, undefined, null, season).f[k], 0);
};
export function goal_words(c) {
  const G = c.goal;
  if (!G) return '';
  if (/^people/.test(G.id)) {
    const e = explain(c, 'people');
    return `${e.head} ${e.now > 0 ? `About ${Math.max(1, Math.round(e.now))} arrive each day. ` : ''}${e.go}`;
  }
  return SAY[G.id]?.(c) || G.help || '';
}
