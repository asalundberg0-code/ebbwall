// Holding what you took: how a place is ruled, what calms it, how far your word reaches, and what happens when it has had enough.
// docs/full/world.md 9; the numbers of calm itself are in power/realms.js, calm_step.
//   world_calm(c, pl)            rows of the land and the city for calm_step, points a day
//   reach(c, owner)              how many places his word reaches from his seat: { n, of, beyond: [ids], cap, used, rows, text }
//   days_to_calm(c, pl, change)  days until calm 60 as it is held now, or with change; Infinity = never
//   hold_mood(c, pl)             what statues do to the mood, for world_mood
//   {do:'rule', place | region, how, guards, feast, food, free, statue, road, governor} or {.., as_last: true, leave?: n}
//       one order for everything you can do for a taken place. region: 'all' = wherever they wait for your word.
//       What you did last stands in c.play.hold_as; as_last does the same again, leaves out what cannot be had, and says so in `left`.
// On a place: gov = { by, own } its governor, bought / fed_t / feast_t / hard_t = when you last did that, freed = 1, hold_ask = rule_t when its letter came,
//       bombed = { by, n, t } and smog are set by those who do such things.
import { n_many } from './leaf.js';
import { Defs } from './defs.js';
import { count, stands, mood_of, aim_of, take_food, flows, grow_of } from './city.js';
import { power, feel_add } from './lords.js';
import { wonder_of } from './wonders.js';
import { ERA, cost_of_age } from './eras.js';
import { REGIONS } from './lands.js';
import { goods_known, name_of } from './goods.js';
import { fx_rows } from './ages.js';
import { RIDE } from './roadnet.js'; // joined_by of ways.js, see there
import { joined } from './realm.js';
import { TABLE } from './feast.js';
import { vet_move } from './war.js';
import { JOBS8, is_open } from './council/jobs.js';
import { KINGDOMS, kingdom_of } from './power/kingdoms.js';
import { calm_step, seat_of, strain, CALM } from './power/realms.js';
import { ruler } from './people.js';
import { on_slot, part_of } from './slots.js';
import { add_ask, ask_player } from './decide.js';
import { seat, seat_id } from './seat.js';
const REBELS = () => part_of('rebels.js'); // not imported: it stands in a circle of imports with this file

const C = Defs.CITY,
  DAY = C.day,
  YEAR = DAY * C.season * 4,
  AGAIN = 6 * DAY, // gifts, feasts and food work once in so long
  MOST = 8, // all rows of world_calm together, up or down
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  list = (L) => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`),
  no = (why) => ({ ok: false, why });

// ---------------------------------------------------------------- what calms a place
const realm_of = (c, owner) => (owner === 'you' ? c.me : owner);
const gov_of = (pl) => (pl.gov && pl.gov.by === pl.owner && pl.rule !== '' ? pl.gov : null);
// somebody of yours sits there: one of their own people, or your council runs the city
export const governed = (c, pl) => !!gov_of(pl) || (pl.owner === 'you' && Object.values(c.council?.city?.[pl.id] || {}).includes('do'));

// While one realm's places are gone through (calm_all of realms.js) its goods and how far its word reaches are the same for all of them.
let same = null;
export const calm_same = (on) => void (same = on ? {} : null);
const known_to = (c, id) => (same ? (same.goods ||= goods_known(c, id)) : goods_known(c, id));
const beyond_of = (c, id) => (same ? (same.beyond ||= new Set(reach(c, id).beyond)) : new Set(reach(c, id).beyond));
export function world_calm(c, pl) {
  const id = pl.owner,
    rows = [],
    put = (text, n) => n && rows.push({ text, n });
  if (!id || pl.kind === 'site') return rows;
  const realm = realm_of(c, id),
    R = REGIONS[pl.region],
    seat = seat_of(c, id),
    n = stands(c, pl).n;
  if (pl.folk_of === realm) put('Your own people'.replace('Your', id === 'you' ? 'Your' : 'His'), 4);
  if (pl.rule === 'local') put('Their own ways are kept', 2);
  if (gov_of(pl)?.own) put('A governor from their own people', 3);
  if (seat && seat.id !== pl.id && (RIDE.joined_by(c, pl.id, seat.id, 'rail') || RIDE.joined_by(c, pl.id, seat.id, 'highway')))
    put('A fast route to your capital', 1);
  if (R) {
    const known = known_to(c, id),
      food = R.foods.filter((g) => known.includes(g)),
      goods = R.goods.filter((g) => known.includes(g)),
      say = (L) => list(L.map((g) => name_of(g).toLowerCase()));
    put(`Food they love: ${say(food)}`, food.length);
    put(`Things they love: ${say(goods)}`, goods.length);
  }
  const own = ['garden', 'workshop', 'chapel'].filter((k) => n[k]);
  put(`Built in their own style: ${list(own)}`, own.length * 0.5);
  for (const s of pl.statues || []) {
    if (s.king === realm) pl.folk_of !== realm && put('A statue of a foreign ruler', -1);
    else if (s.king === pl.folk_of) put('A statue of their old king', 2);
  }
  for (const r of fx_rows(c, 'calm', id, pl)) put(r.text, r.n / 10);
  if (pl.blockade) put('Enemy ships close the harbor', -8);
  if (beyond_of(c, id).has(pl.id)) put('Your word does not reach here'.replace('Your', id === 'you' ? 'Your' : 'His'), -3);
  const B = pl.bombed;
  if (B && B.by === id && c.t < B.t + YEAR) put('They remember the bombs', (-B.n / 5) * (1 - (c.t - B.t) / YEAR));
  if (id !== 'you' && REBELS()?.heart_on(c, pl)) put('They want you back', -4);
  if (pl.smog) put('Smoke in every street', -1);
  if (pl.power?.need > 0 && pl.power.make < pl.power.need) put('Not enough power', -1);
  if (id === 'you' && pl.room > 0 && pl.people > pl.room + 1) put('Families without a home', -1);
  const sum = rows.reduce((a, r) => a + r.n, 0);
  put(sum > 0 ? 'More than this takes time' : 'They have grown used to the rest', clamp(sum, -MOST, MOST) - sum);
  return rows;
}
// The statue of an enemy king annoys your own people, one of you pleases them.
export function hold_mood(c, pl) {
  if (!c.full || pl.owner !== 'you' || pl.kind === 'site') return [];
  const out = [];
  if (pl.folk_of === c.me && pl.statues?.some((s) => s.king === c.me)) out.push({ text: 'Your statue on the square', n: 2 });
  if (pl.id === seat_of(c, 'you')?.id) {
    const n = c._list().filter((q) => q.owner === 'you' && q.statues?.some((s) => s.king !== c.me)).length;
    if (n) out.push({ text: n > 1 ? 'Statues of enemy kings' : 'A statue of an enemy king', n: -n });
  }
  return out;
}

// ---------------------------------------------------------------- how far your word reaches
// From the seat outward: a castle or a city counts one, a village a half. The region of a governor in a castle does not count at all.
export function reach(c, owner = 'you') {
  const far = fx_rows(c, 'reach', owner),
    era = c.age_of(owner) - 1,
    cap = 12 + 6 * era + far.reduce((a, r) => a + r.n, 0),
    M = (c._reach ||= new Map()); // asked for every place in its turn; the key holds all it depends on
  let key = cap;
  for (const q of c._list()) key = (Math.imul(key, 31) + (q.owner === owner ? (q.kind === 'castle' && governed(c, q) ? 2 : 1) : 0)) | 0;
  key += '|' + seat_of(c, owner)?.id;
  if (M.get(owner)?.key !== key) M.set(owner, { key, r: reach_now(c, owner, cap, far, era) });
  return M.get(owner).r;
}
function reach_now(c, owner, cap, far, era) {
  const seat = seat_of(c, owner),
    mine = c._list().filter((q) => q.owner === owner && q.kind !== 'site'),
    rows = [{ text: era ? 'Riders and letters, in this age' : 'Riders and letters', n: 12 + 6 * era }, ...far],
    beyond = [];
  let used = 0;
  if (seat && mine.reduce((n, q) => n + (q.kind === 'village' ? 0.5 : 1), 0) > cap) {
    const free = new Set(mine.filter((q) => q.kind === 'castle' && governed(c, q)).map((q) => q.region)),
      way = new Map(mine.map((q) => [q.id, q === seat ? 0 : (c.land.road_len?.(seat.id, q.id) ?? dist(seat.p, q.p))])),
      L = mine.filter((q) => !free.has(q.region)).sort((a, b) => way.get(a.id) - way.get(b.id) || (a.id < b.id ? -1 : 1));
    for (const q of L) {
      const w = q.kind === 'village' ? 0.5 : 1;
      if (beyond.length || used + w > cap) beyond.push(q.id);
      else used += w;
    }
  } else for (const q of mine) used += q.kind === 'village' ? 0.5 : 1;
  const n = mine.length - beyond.length;
  return {
    n,
    of: mine.length,
    beyond,
    cap,
    used,
    rows,
    text:
      mine.length === 1
        ? 'Your word reaches your one place.'
        : `Your word reaches ${n === mine.length ? `all ${n}` : `${n} of ${mine.length}`} places.`,
  };
}

// ---------------------------------------------------------------- how long until they are calm
// change = what would be different: { rule, joy, calm (points at once), garrison, statues, gov, road }. Changes nothing.
export function calm_plan(c, pl, change = {}) {
  const { calm = 0, joy = 0, road = false, ...more } = change,
    q = { ...pl, ...more, stir: 0 },
    st = strain(c, pl.owner),
    extra = road ? 2 : 0,
    at = (mood) => calm_step(c, { ...q, mood }, 0, st).n + extra,
    low = at(Math.min(pl.mood, 54)),
    high = at(Math.max(pl.mood, 55)),
    STEP = 1 / 8;
  let v = clamp((pl.calm ?? 100) + calm, 0, 100),
    mood = pl.mood,
    j = Math.min(20, (pl.joy || 0) + joy),
    g = pl.grief || 0,
    d = 0;
  // moods go to what they would be without feast and mourning, and these fade
  const base = pl.owner === 'you' ? aim_sum(mood_of(c, { ...q, joy: 0, grief: 0 }, stands(c, pl), count(q.garrison))) : mood;
  while (v < CALM.safe && d < 40) {
    const aim = pl.owner === 'you' ? clamp(base + (j > 1 ? j : 0) - (g > 1 ? Math.min(25, g) : 0), 0, 100) : mood;
    mood += clamp(aim - mood, -45 * STEP, 32 * STEP);
    const n = mood >= 55 ? high : low;
    // mourning ends: only a mood that stays low without it holds them down for ever
    if (n <= 0 && ((aim < 55 && base < 55) || high <= 0)) return { days: Infinity, n, calm: v };
    v = Math.max(0, v + n * STEP);
    j *= 0.84 ** STEP;
    g *= 0.86 ** STEP;
    d += STEP;
  }
  return { days: v < CALM.safe ? Infinity : d, n: mood >= 55 ? high : low, calm: v };
}
const aim_sum = (w) => w.reduce((a, x) => a + x.n, 50);
export const days_to_calm = (c, pl, change = {}) => ((pl.calm ?? 100) >= CALM.safe ? 0 : calm_plan(c, pl, change).days);
// What this does to one place, in numbers: where its mood goes, who comes or leaves, its gold, and how long until it is calm
function brings(c, pl, change, d) {
  const { calm = 0, joy = 0, road: _road, ...more } = change,
    s = stands(c, pl),
    q = { ...pl, ...more, calm: clamp((pl.calm ?? 100) + calm, 0, 100), joy: Math.min(20, (pl.joy || 0) + joy) },
    mood = Math.round(aim_of(mood_of(c, q, s, count(q.garrison)))),
    n = Math.round(grow_of(c, { ...q, mood }, 1).reduce((a, x) => a + x, 0)),
    gold = Math.round(flows(c, q, s).f.gold),
    folk = n <= -1 ? `: ${n_many(-n, 'person leaves', 'people leave')} a day` : n >= 1 ? `: ${n_many(n, 'person comes', 'people come')} a day` : '';
  return `Mood goes to ${mood}${folk}. Gold ${gold > 0 ? '+' : ''}${gold} a day.${d === 0 ? '' : ' ' + in_days(d)}`;
}
const in_days = (d) =>
  d === 0
    ? 'Calm already.'
    : d === Infinity
      ? 'Held like this they never calm down.'
      : `Calm in about ${d < 1.25 ? 'a day' : `${Math.round(d * 2) / 2} days`}.`;

// Places ruled hard, or badly, rise in the end. A local in charge may change sides.
export function unrest_step(c, pl, dt) {
  if (c.full) return; // calm_step in power/realms.js
  if (pl.owner !== 'you' || pl.id === seat_id(c) || pl.kind === 'site' || pl.siege) return;
  if (wonder_of(c, 'palace')) {
    pl.unrest = 0;
    pl.warned = false;
    return;
  }
  const d = dt / C.day,
    men = count(pl.garrison);
  if (pl.rule === 'local') {
    const pull = [...c.lords.values()].find((l) => l.alive && l.at_war && l.id === pl.first);
    if (pl.mood < 38 || (pull && men < 4)) pl.unrest += d * 0.22;
    else pl.unrest = Math.max(0, pl.unrest - d * 0.3);
  } else if (pl.mood < 28 && men * 4 < pl.people) pl.unrest += d * (pl.rule === 'hard' ? 0.55 : 0.35);
  else pl.unrest = Math.max(0, pl.unrest - d * 0.35);
  if (pl.unrest > 0.45 && !pl.warned) {
    pl.warned = true;
    c.tell(
      'warn',
      pl.rule === 'local'
        ? `The headman of ${pl.name} talks to your enemies. Send soldiers or a gift.`
        : `${pl.name} is close to revolt. More soldiers, lower taxes or kinder rule would calm it.`,
      pl.p,
      'warn',
    );
  }
  if (pl.unrest < 0.2) pl.warned = false;
  if (pl.unrest < 1) return;
  pl.unrest = 0.3;
  if (pl.rule === 'local') {
    const to = c.lords.get(pl.first)?.alive ? pl.first : '';
    c.tell('revolt', `${pl.name} has gone over to ${to ? c.who(to) : 'nobody but itself'}. Your headman opened the gate.`, pl.p, 'bad');
    c._lose(pl, to);
    return;
  }
  const rebels = { spear: Math.round(pl.people * 0.22), archer: Math.round(pl.people * 0.1) };
  if (power(rebels) * c.range(0.7, 1.3) > power(pl.garrison) * 1.25) {
    c.tell('revolt', `${pl.name} rose against you and threw your soldiers out.`, pl.p, 'bad');
    c._lose(pl, '');
  } else {
    pl.grief += 12;
    pl.unrest = 0;
    pl.people = Math.max(10, pl.people - 4);
    for (const k in pl.garrison) pl.garrison[k] = Math.floor(pl.garrison[k] * 0.8);
    c.tell('revolt', `${pl.name} rose against you. Your soldiers put it down.`, pl.p, 'bad');
  }
}
// ---------------------------------------------------------------- the first word after taking a place
// A letter only for a castle, a capital or the first place of a region; the others wait on their card and in one line of news.
export function camp_step(c) {
  REBELS()?.rebels_step(c);
  const wait = c._list().filter((q) => q.owner === 'you' && q.kind !== 'site' && q.rule === '' && q !== seat_of(c, 'you') && q.hold_ask !== q.rule_t);
  const quiet = [];
  for (const pl of wait) {
    const first = !c._list().some((q) => q !== pl && q.owner === 'you' && q.kind !== 'site' && q.region === pl.region);
    if (pl.kind !== 'castle' && !first) quiet.push(pl);
    else if (letter(c, pl)) pl.hold_ask = pl.rule_t;
  }
  if (!quiet.length) return;
  for (const pl of quiet) pl.hold_ask = pl.rule_t;
  const one = quiet.length === 1;
  c.tell(
    'rule',
    `${one ? quiet[0].name : `${n_many(quiet.length, 'place')}`} ${one ? 'waits' : 'wait'} to hear how you will rule.${c.play.hold_as ? ' You can hold them all the same way as last time.'.replace('them all', one ? 'it' : 'them all') : ''}`,
    quiet[0].p,
    '',
    1,
  );
}
function letter(c, pl) {
  const last = c.play.hold_as,
    opt = (id, text, cmd) => {
      const r = c.preview({ do: 'rule', place: pl.id, ...cmd, hand: 'answer' });
      return { id, text, help: r.ok ? r.why : r.why || '', cost: r.cost, cmd: { do: 'rule', place: pl.id, ...cmd } };
    },
    ways = Object.keys(HOW).filter((h) => !last || h !== last.how);
  return ask_player(c, {
    kind: 'hold',
    text: `${pl.name} is yours. How will you hold it?`,
    p: pl.p,
    size: pl.kind === 'castle' ? 2 : 1,
    x: { place: pl.id },
    options: [
      ...(last ? [opt('last', last.how ? `As last time: ${HOW[last.how].name.toLowerCase()}` : 'Same rule as last time', { as_last: true })] : []),
      ...ways.map((h) => opt(h, HOW[h].name, { how: h })),
    ].slice(0, 3),
  });
}
add_ask('hold', {
  never: true,
  late: () => {}, // nothing is done that you did not press; the card of the place still asks
  gone: (c, q) => {
    const pl = c.places.get(q.x.place);
    return pl?.owner !== 'you' || pl.rule !== '';
  },
});
on_slot('camp_step', camp_step);

// ---------------------------------------------------------------- orders
const HOW = {
  buy: { name: 'Win them over with gifts', did: (n) => `Gifts are handed out in ${n}. They settle down.`, kind: 'good' },
  local: { name: 'Leave it to one of their own', did: (n) => `A headman of their own runs ${n} for you.`, kind: 'good' },
  hard: { name: 'Rule hard', did: (n) => `${n} is ruled hard. More gold, and hate in every window.`, kind: '' },
};
const GIFT = { gold: 100, calm: 15 },
  FED = { food: 40, calm: 6 },
  FREED = 10,
  SETTLE = 2 * DAY, // so long what you add to a place still belongs to how you hold it
  STATUE = { stone: 60, gold: 80 };
// what a feast eats, in steps: people come and go. {do:'rule', feast, feast_at: the food that was said on the button}
const STEP = 5;
export const feast_food = (pl, i) => STEP * Math.ceil((TABLE[i].food * (pl.people || 28)) / STEP);
const PARTS = ['how', 'guards', 'feast', 'food', 'free', 'statue', 'road', 'governor'];
const FOOT = 'militia spear footman pike archer bowman crossbow swords armoured'.split(' '); // who stays first; all others after them
const foot_first = (u) => Object.keys(u).sort((a, b) => ((FOOT.indexOf(a) + 99) % 99) - ((FOOT.indexOf(b) + 99) % 99) || (a < b ? -1 : 1));
export const guards_for = (pl) => Math.ceil((pl.people || 28) / 12); // so many keep the streets quiet

// The army of yours that stands before this place, the largest first.
const army_at = (c, pl, id) =>
  [...c.armies.values()]
    .filter((a) => a.owner === pl.owner && !a.fight && !a.sea && (!id || a.id === id) && dist(a.p, pl.p) < (pl.rim || 13) + 14)
    .sort((a, b) => count(b.units) - count(a.units) || a.id - b.id)[0] || null;
// n men, foot first or last
function pick_men(u, n, last = false) {
  const out = {},
    K = foot_first(u);
  for (const k of last ? K.reverse() : K) {
    const m = Math.min(n, u[k] || 0);
    if (m > 0) out[k] = m;
    n -= m;
  }
  return out;
}
const plus = (u, x, f = 1) => {
  const o = { ...u };
  for (const k in x) if (!(o[k] = (o[k] || 0) + f * x[k])) delete o[k];
  return o;
};
function shift(from, to, a, b, men) {
  vet_move(from, to, men);
  from[a] = plus(from[a], men, -1);
  to[b] = plus(to[b], men);
}

// Everything of T for one place. { bad } = the first thing that cannot be had, with the word why; soft = leave that out and go on.
//   { cost, change (for calm_plan), acts, parts, left }
function hold_one(c, pl, T, purse, soft, many = false) {
  const k = cost_of_age(c.age_of('you')),
    mat = ERA.mat[c.age_of('you') - 1],
    X = { cost: {}, change: { calm: 0, joy: 0 }, acts: [], parts: [], left: [], bad: '' };
  let rule = pl.rule;
  const part = (what, text, f) => {
    if (X.bad) return;
    const r = f();
    if (!r) return;
    let why = r.why || '';
    const short = !why;
    for (const g in r.cost || {}) if (!why && purse[g] < r.cost[g]) why = `It takes ${r.cost[g]} ${g} and you have ${Math.floor(purse[g])}.`;
    if (why) {
      if (soft && (what !== 'how' || (many && !short))) X.left.push({ what, text, why });
      else X.bad = why;
      return;
    }
    for (const g in r.cost || {}) {
      purse[g] -= r.cost[g];
      X.cost[g] = (X.cost[g] || 0) + r.cost[g];
    }
    const { calm = 0, joy = 0, ...more } = r.change || {};
    X.change.calm += calm;
    X.change.joy += joy;
    Object.assign(X.change, more);
    X.parts.push({ what, text: r.text || text, cost: r.cost || {} });
    X.acts.push(r.act);
  };
  if (T.how && !(T.how === pl.rule && (soft || Object.keys(T).length > 1)))
    part('how', HOW[T.how].name, () => {
      if (T.how === pl.rule) return no('That is how it is ruled now.');
      if (T.how === 'hard' && c.t - (pl.hard_t ?? -1e9) < AGAIN) return no('They know your soldiers by now. Fear does not work twice so soon.');
      if (T.how === 'buy' && c.t - (pl.bought ?? -1e9) < AGAIN) return no('They have had their gifts. More would not calm them now.');
      const fresh = pl.rule === '';
      rule = T.how;
      return {
        cost: T.how === 'buy' ? { gold: Math.round(GIFT.gold * k) } : {},
        change: { rule, ...(T.how === 'buy' && { calm: GIFT.calm }), ...((fresh || rule === 'hard') && { gov: null }) },
        act: () => {
          if (fresh || T.how === 'hard') delete pl.gov;
          pl.rule = T.how;
          pl.rule_t = c.t;
          if (T.how === 'hard') pl.hard_t = c.t;
          if (T.how !== 'buy') return;
          pl.bought = c.t;
          pl.calm = Math.min(100, pl.calm + GIFT.calm);
        },
      };
    });
  if (T.guards !== undefined || T.guard_k)
    part('guards', 'Guards', () => {
      const a = army_at(c, pl, T.army),
        have = count(pl.garrison);
      let n = T.guards ?? Math.ceil(T.guard_k * guards_for(pl));
      if (T.guards === undefined && have >= n) return null;
      if (n === have) return soft ? null : no(`${n_many(have, 'man stands', 'men stand')} there already.`);
      if (!a) return no(`No army of yours stands at ${pl.name}.`);
      const free = Math.max(0, count(a.units) - 1); // somebody has to carry the banner on
      if (T.guards === undefined) n = Math.min(n, have + free);
      if (n > have + free) return no(`${a.name} can leave ${n_many(free, 'man', 'men')} at most.`);
      if (n === have) return no(`${a.name} has nobody to spare.`);
      const men = n > have ? pick_men(a.units, n - have) : pick_men(pl.garrison, have - n, true),
        go = count(a.units) - (n - have);
      return {
        text: `${n} stay/stays, ${go} go on`,
        change: { garrison: plus(pl.garrison, men, n > have ? 1 : -1) },
        act: () => {
          if (n > have) shift(a, pl, 'units', 'garrison', men);
          else shift(pl, a, 'garrison', 'units', men);
          a.speed = c.speed_of(a);
        },
      };
    });
  if (T.feast !== undefined)
    part('feast', `A feast: ${TABLE[T.feast].name.toLowerCase()}`, () => {
      if (c.t - (pl.feast_t ?? -1e9) < AGAIN) return no('They had a feast only days ago.');
      const F = TABLE[T.feast],
        now = feast_food(pl, T.feast),
        food = now - T.feast_at === STEP ? T.feast_at : now; // the price that stood on the button, when it has moved by one step since
      return {
        cost: { food, gold: Math.round(F.gold * k) },
        change: { joy: F.joy },
        act: () => {
          pl.feast_t = c.t;
          pl.joy = Math.min(20, pl.joy + F.joy);
          pl.joy_why = 'The feast';
        },
      };
    });
  if (T.food)
    part('food', 'Send food', () => {
      if (c.t - (pl.fed_t ?? -1e9) < AGAIN) return no('The last food you sent is not eaten yet.');
      return {
        cost: { food: Math.round(FED.food * mat) },
        change: { calm: FED.calm },
        act: () => {
          pl.fed_t = c.t;
          pl.calm = Math.min(100, pl.calm + FED.calm);
        },
      };
    });
  if (T.free)
    part('free', 'Let their prisoners go home', () => {
      const r = c._plan({ do: 'prisoners', lord: pl.folk_of, how: 'release' });
      if (!r.ok) return r;
      const all = c._list().filter((q) => q.owner === 'you' && q.folk_of === pl.folk_of && !q.freed && q.kind !== 'site');
      return {
        change: { calm: pl.freed ? 0 : FREED },
        act: () => {
          r.act();
          // every family there has somebody who came home
          for (const q of all) {
            q.freed = 1;
            q.calm = Math.min(100, q.calm + FREED);
          }
        },
      };
    });
  if (T.statue && !(soft && T.statue === 'king' && !Object.hasOwn(KINGDOMS, pl.id)))
    part('statue', T.statue === 'king' ? 'A statue of their old king' : 'Your statue', () => statue(c, pl, T.statue, k, mat));
  if (T.road)
    part('road', 'A road to your capital', () => {
      const seat = seat_of(c, 'you');
      if (!seat || seat === pl) return soft ? null : no('You rule from here.');
      if (RIDE.joined_by(c, pl.id, seat.id)) return soft ? null : no('A road runs to your capital already.');
      const len = (q) => c.land.road_len?.(pl.id, q.id) ?? dist(q.p, pl.p),
        from = c
          ._list()
          .filter((q) => q !== pl && q.owner === 'you' && q.kind !== 'site' && (q === seat || RIDE.joined_by(c, q.id, seat.id)))
          .sort((a, b) => len(a) - len(b) || (a.id < b.id ? -1 : 1))[0],
        r = c._plan({ do: 'way', kind: 'road', from: from.id, to: pl.id });
      if (!r.ok) return no(r.why === 'Nobody knows that order.' ? 'No road can be built there yet.' : r.why);
      return { text: `A road from ${from.name}`, cost: r.cost || {}, change: { road: true }, act: () => void r.act(), paid: true };
    });
  if (T.governor)
    part('governor', { own: 'A governor from their own people', yours: 'A governor from your council', none: 'No governor' }[T.governor], () => {
      if (T.governor === 'none') {
        if (!governed(c, pl)) return no('Nobody governs there.');
        return { change: { gov: null }, act: () => (delete pl.gov, rows(c, pl, false)) };
      }
      if (pl.kind !== 'castle') return no('A governor needs a castle or a capital to sit in.');
      if (rule === '') return no('First say how you will rule.');
      if (T.governor === 'own') {
        if (rule === 'hard') return no('None of them will serve a hard hand.');
        if (pl.folk_of === c.me) return no('They are your own people already.');
        if (gov_of(pl)?.own) return soft ? null : no('One of their own governs there already.');
      } else {
        if (!open_rows(c).length) return no('Nobody on your council can take this yet. Your word must reach the place first.');
        if (governed(c, pl) && !gov_of(pl)) return soft ? null : no('Your council governs there already.');
      }
      const gov = T.governor === 'own' ? { by: 'you', own: 1 } : null;
      return {
        change: { gov },
        act: () => {
          if (gov) pl.gov = gov;
          else delete pl.gov;
          rows(c, pl, !gov); // the council works here only when it was asked to
        },
      };
    });
  return X;
}
// the rows of the council for one city, those that are open
const open_rows = (c) => JOBS8.filter((j) => j.city && is_open(c, j.id)).map((j) => j.id);
function rows(c, pl, on) {
  for (const job of open_rows(c)) c._plan({ do: 'row', job, place: pl.id, ...(on ? { mode: 'do' } : { same: true }) }).act?.();
}
function statue(c, pl, of, k, mat) {
  const king = of === 'king' ? pl.id : c.me,
    old = c.lords.get(king);
  if (of === 'king') {
    if (!Object.hasOwn(KINGDOMS, pl.id)) return no('A statue of their king can only stand in his capital.');
    if (!old || (old.alive && old.state !== 'fallen')) return no(`${old?.name || 'He'} still rules. Statues are for kings who have fallen.`);
  }
  if (pl.statues.some((s) => s.king === king)) return no('It stands there already.');
  const who = of === 'king' ? old.name : ruler(c)?.name || kingdom_of(c, 'you').name,
    one = { king, who, t: Math.round(c.t) };
  return {
    text: `A statue of ${who}`,
    cost: { stone: Math.round(STATUE.stone * mat), gold: Math.round(STATUE.gold * k) },
    change: { statues: [...pl.statues, one] },
    act: () => {
      pl.statues = [...pl.statues, one];
    },
  };
}
// '' or what is wrong with the words of the order
function odd(T, cmd) {
  if (T.how !== undefined && !Object.hasOwn(HOW, T.how)) return 'Hard, buy or local?';
  if (T.guards !== undefined && !(Number.isInteger(T.guards) && T.guards >= 0)) return 'How many men should stay?';
  if (T.feast !== undefined && !Object.hasOwn(TABLE, T.feast)) return 'Soup, a good table, or everything you have?';
  if (T.statue !== undefined && !['king', 'you'].includes(T.statue)) return 'A statue of their king, or of you?';
  if (T.governor !== undefined && !['own', 'yours', 'none'].includes(T.governor)) return 'One of their own, or one of your council?';
  if (cmd.leave !== undefined && !(Number.isInteger(cmd.leave) && cmd.leave >= 0)) return 'How many men should stay?';
  return '';
}
function rule_full(c, cmd, by, pl) {
  if (by !== 'you') return no('Kings rule their places in their own way.');
  const T = {};
  for (const k of PARTS) if (cmd[k] !== undefined && cmd[k] !== false) T[k] = cmd[k];
  const wrong = odd(T, cmd),
    soft = !!cmd.as_last,
    seat = seat_of(c, 'you'),
    last = c.play.hold_as;
  if (wrong) return no(wrong);
  if (soft) {
    if (!last) return no('Say once how you will rule. After that it can be done again with one press.');
    for (const k of PARTS) if (last[k] !== undefined) T[k] ??= last[k];
    if (last.guard_k && T.guards === undefined) T.guard_k = last.guard_k;
  }
  if (cmd.leave !== undefined) T.guards = cmd.leave;
  if (cmd.army) T.army = cmd.army;
  if (pl && Number.isInteger(cmd.feast_at)) T.feast_at = cmd.feast_at;
  if (!PARTS.some((k) => T[k] !== undefined)) return no('Hard, buy or local?');
  let L;
  if (pl) {
    if (pl.owner !== 'you') return no(`${pl.name} is not yours.`);
    if (pl === seat || pl.kind === 'site') return no('This place needs no ruler but you.');
    if (pl.siege || c.fights.some((f) => f.place === pl.id)) return no('Not while enemies are at the gate.');
    L = [pl];
  } else {
    if (cmd.region !== 'all' && !Object.hasOwn(REGIONS, cmd.region ?? '')) return no('Choose a place first.');
    if (T.guards !== undefined) return no('Guards are placed one city at a time.');
    const mine = c._list().filter((q) => q.owner === 'you' && q !== seat && q.kind !== 'site' && (cmd.region === 'all' || q.region === cmd.region)),
      name = cmd.region === 'all' ? 'your land' : REGIONS[cmd.region].name;
    if (!mine.length) return no(`You hold no place in ${name}.`);
    // as the last one, and everywhere at once: only those that wait for your word
    L = mine.filter(
      (q) =>
        !q.siege &&
        !c.fights.some((f) => f.place === q.id) &&
        (soft || cmd.region === 'all' ? q.rule === '' : q.rule !== T.how || Object.keys(T).length > 1),
    );
    if (!L.length) return no(soft || cmd.region === 'all' ? `Nobody in ${name} waits for your word.` : 'That is how they are ruled now.');
  }
  const from = joined(c, L[0]) ? L[0] : seat,
    purse = { ...from.store },
    cost = {},
    done = [],
    freed = new Set(); // whose people go home already: once is enough
  for (const q of L) {
    const X = hold_one(c, q, freed.has(q.folk_of) ? { ...T, free: undefined } : T, purse, soft || L.length > 1, L.length > 1);
    if (X.bad)
      return {
        ...no(L.length > 1 ? `Your gold is enough for ${done.length} of ${L.length} places. Leaving them to one of their own costs nothing.` : X.bad),
        cost: X.cost,
      };
    for (const g in X.cost) cost[g] = (cost[g] || 0) + X.cost[g];
    done.push({ pl: q, X });
    if (X.parts.some((p) => p.what === 'free')) freed.add(q.folk_of);
  }
  delete T.free; // no part of `as the last one`
  const some = done.filter((d) => d.X.parts.length);
  if (!some.length) return no(done[0].X.left[0]?.why || 'All of that is done already.');
  const seen = done.map(({ pl: q, X }) => ({ place: q.id, name: q.name, days: days_to_calm(c, q, X.change), parts: X.parts, left: X.left })),
    slow = Math.max(...seen.map((s) => s.days)),
    one = L.length === 1,
    was = one ? days_to_calm(c, L[0]) : 0;
  return {
    ok: true,
    cost,
    why: one ? (T.how ? brings(c, L[0], done[0].X.change, slow) : slow || (L[0].mood ?? 50) >= 40 ? in_days(slow) : 'Unhappy, but they will not rise.') : `${L.length} places. ${in_days(slow).replace('Calm in', 'All calm in')}`,
    detail: {
      days: Number.isFinite(slow) ? slow : null,
      ...(one && { was: Number.isFinite(was) ? was : null, parts: seen[0].parts, left: seen[0].left, rows: after(c, L[0], done[0].X.change) }),
      ...(!one && { places: seen.map((s) => ({ ...s, days: Number.isFinite(s.days) ? s.days : null })) }),
    },
    act: () => {
      pay(c, from, cost, done);
      for (const { X } of done) for (const f of X.acts) f();
      if (cmd.hand !== 'council' && !soft) keep_last(c, L.at(-1), T);
      else if (soft && c.play.hold_as) c.play.hold_as.place = L.at(-1).id;
      const ruled = some.filter((d) => d.X.parts.some((p) => p.what === 'how')),
        H = HOW[T.how];
      if (ruled.length && T.how === 'hard') for (const l of c.lords.values()) feel_add(c, l.id, 'hard', 'You rule hard', -4);
      if (ruled.length)
        c.tell(
          'rule',
          H.did(ruled.length > 1 ? `${n_many(ruled.length, 'place')}` : ruled[0].pl.name).replace(/places is/, 'places are'),
          ruled[0].pl.p,
          H.kind,
        );
    },
  };
}
// a road takes its own price when it is ordered
function pay(c, from, cost, done) {
  const road = {};
  for (const { X } of done) for (const p of X.parts) if (p.what === 'road') for (const g in p.cost) road[g] = (road[g] || 0) + p.cost[g];
  for (const g in cost) {
    const n = cost[g] - (road[g] || 0);
    if (!(n > 0)) continue;
    if (g === 'food') take_food(c, from, n);
    else from.store[g] -= n;
  }
}
// What a day brings when all this is done, for the card.
function after(c, pl, change) {
  const { calm: _calm, joy: _joy, road, ...more } = change,
    rows = calm_step(c, { ...pl, ...more }).rows;
  return road ? [...rows, { text: 'A road to your capital', n: 2 }] : rows;
}
// The first word about a place begins a new "last one", what you add to the same place in the next two days belongs to it.
function keep_last(c, pl, T) {
  const P = c.play,
    { army: _army, guards, free: _free, food: _food, governor: _gov, ...keep } = T,
    more = { ...keep, ...(guards !== undefined && { guard_k: Math.round((guards / guards_for(pl)) * 100) / 100 }) };
  if (P.hold_as?.place === pl.id && !(c.t - pl.rule_t > SETTLE)) Object.assign(P.hold_as, more);
  else if (T.how && P.hold_as?.place !== pl.id) P.hold_as = { place: pl.id, ...more };
}

export const HOLD_ops = {
  weight: { statue: 1, talk_camp: 2, uprising: 3 },
  talk_camp: (c, cmd, by) => REBELS().talk_camp(c, cmd, by),
  uprising: (c, cmd, by, pl) => REBELS().uprising(c, cmd, by, pl),
  rule: (c, cmd, by, pl) => (c.full ? rule_full(c, cmd, by, pl) : rule_old(c, cmd, by, pl)),
  // {place, of: 'king' | 'you'}
  statue(c, cmd, by, pl) {
    if (!c.full || by !== 'you') return no('Statues are for rulers of the whole land.');
    if (!pl || pl.owner !== 'you') return no(pl ? `${pl.name} is not yours.` : 'Choose a place first.');
    if (pl.kind === 'site') return no('Nobody lives here to see it. Choose a village or a city.');
    if (!['king', 'you'].includes(cmd.of)) return no('A statue of their king, or of you?');
    if (pl.siege) return no('Not while enemies are at the gate.');
    const age = c.age_of('you'),
      r = statue(c, pl, cmd.of, cost_of_age(age), ERA.mat[age - 1]);
    if (r.why) return r;
    const poor = c._pay(pl, r.cost);
    if (poor) return { ...poor, cost: r.cost };
    const days = days_to_calm(c, pl, r.change);
    return {
      ok: true,
      cost: r.cost,
      why: (pl.calm ?? 100) < CALM.safe ? in_days(days) : '',
      detail: { days: Number.isFinite(days) ? days : null },
      act: () => {
        for (const g in r.cost) pl.store[g] -= r.cost[g];
        r.act();
        if (c.play.hold_as?.place === pl.id && c.t - pl.rule_t < SETTLE) c.play.hold_as.statue = cmd.of;
        c.tell('rule', `${r.text} stands in the square of ${pl.name}.`, pl.p, 'good');
      },
    };
  },
};
function rule_old(c, cmd, by, pl) {
  if (!pl) return no('Choose a place first.');
  if (pl.owner !== by) return no(`${pl.name} is not yours.`);
  if (pl.id === seat_id(c) || pl.kind === 'site') return no('This place needs no ruler but you.');
  if (!['hard', 'buy', 'local'].includes(cmd.how)) return no('Hard, buy or local?');
  if (cmd.how === pl.rule) return no('That is how it is ruled now.');
  const cost = cmd.how === 'buy' ? { gold: pl.kind === 'village' ? 45 : 160 } : {},
    from = pl.store.gold >= (cost.gold || 0) ? pl : seat(c);
  return (
    (cost.gold && c._pay(from, cost)) || {
      ok: true,
      cost,
      act: () => {
        if (cost.gold) from.store.gold -= cost.gold;
        pl.rule = cmd.how;
        pl.rule_t = c.t;
        pl.unrest = 0;
        if (cmd.how === 'buy') {
          pl.joy = 16;
          pl.joy_why = 'Your gifts';
          pl.mood = Math.max(pl.mood, 50);
        }
        if (cmd.how === 'local') pl.mood = Math.max(pl.mood, 46);
        if (cmd.how === 'hard') for (const l of c.lords.values()) feel_add(c, l.id, 'hard', 'You rule hard', -4);
        c.tell(
          'rule',
          {
            hard: `${pl.name} is ruled hard. More gold, and hate in every window.`,
            buy: `Gifts are handed out in ${pl.name}. They settle down.`,
            local: `A headman of their own runs ${pl.name} for you.`,
          }[cmd.how],
          pl.p,
          cmd.how === 'hard' ? '' : 'good',
        );
      },
    }
  );
}

// ---------------------------------------------------------------- a test player: holds every new place with one order, and helps those that will not calm down. true = he gave an order
const TASTE = { raider: 'hard', gambler: 'hard', turtle: 'local', idle: '' };
export function bot_hold(c, style = 'steady') {
  if (!c.full || TASTE[style] === '') return false;
  const seat = seat_of(c, 'you'),
    does = (cmd) => c.do(cmd).ok,
    mine = c._list().filter((q) => q.owner === 'you' && q.kind !== 'site' && q !== seat && !q.siege);
  if (mine.some((q) => q.rule === '')) {
    if (c.play.hold_as && does({ do: 'rule', region: 'all', as_last: true })) return true;
    const pl = mine.find((q) => q.rule === ''),
      how = TASTE[style] || (seat.store.gold > 260 ? 'buy' : 'local');
    return does({ do: 'rule', place: pl.id, how }) || does({ do: 'rule', place: pl.id, how: 'local' });
  }
  const far = new Set(reach(c, 'you').beyond);
  for (const q of mine) {
    if (q.eve && ['gold', 'ways'].some((offer) => does({ do: 'talk_camp', place: q.id, offer }))) return true;
    if (
      q.kind === 'castle' &&
      !governed(c, q) &&
      (far.has(q.id) || q.calm < CALM.safe) &&
      q.rule !== 'hard' &&
      does({ do: 'rule', place: q.id, governor: 'own' })
    )
      return true;
    if (q.calm >= CALM.safe || days_to_calm(c, q) < 4) continue;
    if (q.rule === 'hard' && c.t - q.rule_t > 2 * DAY && does({ do: 'rule', place: q.id, how: 'local' })) return true;
    if (c.prisoners.some((P) => P.lord === q.folk_of) && does({ do: 'rule', place: q.id, free: true })) return true;
    if (c.t - (q.fed_t ?? -1e9) > AGAIN && seat.store.food > 300 && does({ do: 'rule', place: q.id, food: true })) return true;
    if (c.t - (q.feast_t ?? -1e9) > AGAIN && seat.store.gold > 200 && does({ do: 'rule', place: q.id, feast: 1 })) return true;
  }
  return false;
}
