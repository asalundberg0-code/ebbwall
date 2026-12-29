// What is worth doing next: always three aims, one for the next age, one for your cities, one for the world. docs/full/play.md 7.3.
//   add_aims({ id: { group: 'age'|'city'|'world', age: [from, to], w, text(c, x), why(c, x), when(c) -> x | null, still(c, x), at(c, x), of(c, x),
//              hot(c, x), pay: good, go(c, x), p(c, x) } })
//     when: plain data the aim is about, or null when it makes no sense now. still: false = it has become impossible, another one takes its place.
//     hot: true = it matters right now. x.m0 is what `deeds` stood at when the aim began.
//   aims_now(c)   for the line at the top, the most urgent first: [{ group, id, text, why, at, of, go, p, pay, hot }]
import { n_many } from './leaf.js';
import { Defs } from './defs.js';
import { on_slot } from './slots.js';
import { beat } from './pace.js';
import { count, stands } from './city.js';
import { kinds } from './food.js';
import { totals } from './realm.js';
import { TECH, has, path_to } from './research.js';
import { WONDERS, building } from './wonders.js';
import { age_door } from './ages.js';
import { ERA } from './eras.js';
import { KEYS } from './goods_table.js';
import { harbour_of, dock_spot } from './waters.js';
import { rel, allies } from './power/relations.js';
import { at_war } from './power/wars.js';
import { strength } from './power/realms.js';
import { known_place } from './fog.js';
import { purse } from './seat.js';

const C = Defs.CITY,
  GROUPS = ['age', 'city', 'world'],
  PAUSE = 30; // seconds between an aim that is done and the next of its group

// var: other files may bring aims while this one is still being loaded
export var AIMS = AIMS || {};
export function add_aims(rows) {
  AIMS ||= {};
  for (const id in rows) {
    if (AIMS[id]) throw new Error(`add_aims: ${id} is there already`);
    AIMS[id] = { w: 1, age: [1, 7], ...rows[id] };
  }
}

// ---------------------------------------------------------------- small questions
const P = (c, id) => c.places.get(id),
  seat = (c) => P(c, c.play.seat) || P(c, 'home'),
  mine = (c) => c._list().filter((q) => q.owner === 'you'),
  cities = (c) => mine(c).filter((q) => q.kind !== 'site'),
  biggest = (c) => cities(c).reduce((a, b) => (b.people > a.people ? b : a), seat(c)),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  near = (c, ok) => {
    const s = seat(c);
    let best = null;
    for (const q of c._list()) if (q.owner !== 'you' && known_place(c, q.id) && ok(q) && (!best || dist(q.p, s.p) < dist(best.p, s.p))) best = q;
    return best;
  },
  met = (c) => [...c.lords.values()].filter((l) => l.alive && rel(c, 'you', l.id).met),
  men = (c) => {
    let n = 0;
    for (const q of mine(c)) n += count(q.garrison);
    for (const a of c.armies.values()) if (a.owner === 'you') n += count(a.units);
    return n;
  },
  above = (list, v) => list.find((n) => n > v * 1.1),
  yours = (c, x) => (P(c, x.id)?.owner === 'you' ? 1 : 0),
  name = (c, x) => P(c, x.id)?.name || 'it',
  spot = (c, x) => P(c, x.id)?.p || null;

// ---------------------------------------------------------------- the steps to the next age, read from age_door
add_aims({
  key: {
    group: 'age',
    w: 9,
    when(c) {
      const miss = age_door(c).rows[0]?.miss || [];
      if (!miss.length) return null;
      const id = miss.map((k) => [k, path_to(c, k).length]).sort((a, b) => a[1] - b[1])[0];
      return { id: id[0], n: id[1] };
    },
    text: (c, x) => `Learn ${low(TECH[x.id].name)}`,
    why: (c, x) => (x.n > 1 ? `The next age needs it. ${n_many(x.n, 'invention')} lead there.` : 'The next age needs it.'),
    at: (c, x) => x.n - path_to(c, x.id).length,
    of: (c, x) => x.n,
    go: (c, x) => 'learn:' + x.id,
  },
  known: {
    group: 'age',
    w: 5,
    when(c) {
      const r = age_door(c).rows[1];
      if (r) return r.n < r.of ? { n: Math.min(r.of, r.n + 3) } : null;
      return c.research && c.age === 1 && c.research.done.length < 14 ? { n: Math.min(14, c.research.done.length + 3) } : null; // before ages.js is there
    },
    text: (c, x) => `Know ${n_many(x.n, 'invention')} of this age`,
    why: () => 'Each one makes your people better at something, and enough of them open the next age.',
    at: (c) => age_door(c).rows[1]?.n ?? c.research.done.length,
    of: (c, x) => x.n,
    go: () => 'learn',
  },
  project: {
    group: 'age',
    w: 7,
    when(c) {
      const [a, , r] = age_door(c).rows;
      return r && a.n >= a.of && r.n < r.of ? { n: r.n + 1 } : null;
    },
    text: (c, x) => (x.n === 1 ? `Begin the huge project: ${age_door(c).rows[2]?.text}` : `${age_door(c).rows[2]?.text}: step ${x.n} of 5`),
    why: () => 'No kingdom enters the next age without it.',
    at: (c, x) => ((age_door(c).rows[2]?.n || 0) >= x.n ? 1 : 0),
    of: () => 1,
    go: () => 'project',
  },
  door: {
    group: 'age',
    w: 9,
    when: (c) => (age_door(c).ok ? { age: c.age } : null),
    text: () => 'Open the next age',
    why: () => 'All is ready. New soldiers, new buildings, new dangers.',
    at: (c, x) => (c.age > x.age ? 1 : 0),
    of: () => 1,
    hot: () => true,
    go: () => 'age',
  },
  ship: {
    group: 'age',
    age: [7, 7],
    w: 5,
    when(c) {
      const n = Object.keys(c.ship.parts).length;
      return n < 5 ? { n: n + 1 } : null;
    },
    text: (c, x) => `Colony ship: part ${x.n} of 5`,
    why: () => 'Five parts from five regions. Then your people leave for another world.',
    at: (c, x) => (Object.keys(c.ship.parts).length >= x.n ? 1 : 0),
    of: () => 1,
    go: () => 'ship',
  },
});

// ---------------------------------------------------------------- your cities
const SIZE = [60, 100, 160, 250, 400, 600, 1000, 1700, 3000, 5000, 8000, 12000, 20000, 30000];
const HAS = (kind) => (c) => cities(c).some((q) => stands(c, q).n[kind]);
const BUILD = (id, kind, words, why, o = {}) => ({
  [id]: {
    group: 'city',
    w: 1.5,
    when: (c) => (HAS(kind)(c) || (o.need && !o.need(c)) ? null : {}),
    text: () => words,
    why: () => why,
    at: (c) => (HAS(kind)(c) ? 1 : 0),
    of: () => 1,
    go: () => 'build:' + kind,
    ...o,
  },
});
const roofs = (c, x) => P(c, x.id).people < (P(c, x.id).room || 0) - 2;
add_aims({
  people: {
    group: 'city',
    w: 2,
    again: 1,
    when(c) {
      const q = biggest(c),
        n = above(SIZE, q.people);
      return n ? { id: q.id, n } : null;
    },
    still: (c, x) => yours(c, x),
    text: (c, x) => `Grow ${name(c, x)} to ${n_many(x.n, 'person', 'people')}`,
    why: (c, x) => (roofs(c, x) ? 'Homes stand empty. Food and good cheer bring people into them.' : 'Homes, food and good cheer bring people. People bring everything else.'),
    at: (c, x) => Math.floor(P(c, x.id).people),
    of: (c, x) => x.n,
    go: (c, x) => (roofs(c, x) ? `why:people:${x.id}` : `at:${x.id}:build:house`), // never more homes while homes stand empty
    p: spot,
  },
  roof: {
    group: 'city',
    w: 3,
    again: 1,
    when(c) {
      const q = cities(c).find((s) => s.room > 0 && s.people > s.room - 2);
      return q ? { id: q.id, n: Math.round(Math.max(q.people, q.room) + 12 * ERA.grow[c.age - 1]) } : null;
    },
    still: (c, x) => yours(c, x),
    text: (c, x) => `Make room for ${n_many(x.n, 'person', 'people')} in ${name(c, x)}`,
    why: () => 'Every bed is taken. Nobody new comes to a town without a free roof.',
    at: (c, x) => Math.floor(P(c, x.id).room),
    of: (c, x) => x.n,
    go: (c, x) => `at:${x.id}:build:house`,
    p: spot,
  },
  store: {
    group: 'city',
    w: 4,
    again: 1,
    when: (c) => ((c.season === 1 || c.season === 2) && seat(c).food_days < 6 ? { n: 9, year: c.year } : null),
    still: (c, x) => c.year === x.year,
    hot: (c) => c.season === 2,
    text: (c, x) => `Food for ${n_many(x.n, 'day')} before winter`,
    why: () => 'Nothing grows in winter. Harvest, buy, or eat less for a while.',
    at: (c) => Math.min(9, Math.floor(seat(c).food_days)),
    of: (c, x) => x.n,
    go: () => 'build:farm',
    p: (c) => seat(c).p,
  },
  mood: {
    group: 'city',
    w: 3,
    again: 1,
    when(c) {
      const q = cities(c).reduce((a, b) => (b.mood < a.mood ? b : a), seat(c));
      return q.mood < 52 ? { id: q.id } : null;
    },
    still: (c, x) => yours(c, x),
    text: (c, x) => `Cheer up the people of ${name(c, x)}`,
    why: () => 'Mood 60 is enough. Happy towns grow, sad ones empty out and rebel.',
    at: (c, x) => Math.round(P(c, x.id).mood),
    of: () => 60,
    go: (c, x) => 'place:' + x.id,
    p: spot,
  },
  foods: {
    group: 'city',
    w: 2,
    when: (c) => (kinds(seat(c)).length < 3 ? {} : null),
    text: () => 'Three good kinds of food on the table',
    why: () => 'Bread, meat, fish, fruit, cheese: many kinds make people glad.',
    at: (c) => kinds(seat(c)).length,
    of: () => 3,
    go: () => 'build:food',
    p: (c) => seat(c).p,
  },
  bread: {
    group: 'city',
    age: [1, 2],
    w: 3,
    when: (c) => (HAS('bakery')(c) && HAS('mill')(c) ? null : {}),
    text: () => 'Bake your first bread: farm, mill, bakery',
    why: () => 'Grain becomes flour, flour becomes bread. Each step feeds more.',
    at: (c) => ['farm', 'mill', 'bakery'].filter((k) => HAS(k)(c)).length,
    of: () => 3,
    go: (c) => 'build:' + (['farm', 'mill', 'bakery'].find((k) => !HAS(k)(c)) || 'bakery'),
  },
  second: {
    group: 'city',
    w: 2,
    again: 1,
    when(c) {
      const q = cities(c)
          .filter((s) => s !== biggest(c))
          .sort((a, b) => b.people - a.people)[0],
        n = q && above([60, 100, 250, 600, 1500, 5000], q.people);
      return n ? { id: q.id, n } : null;
    },
    still: (c, x) => yours(c, x),
    text: (c, x) => `Make ${name(c, x)} your second city: ${n_many(x.n, 'person', 'people')}`,
    why: () => 'One big city is one big target. Build there too.',
    at: (c, x) => Math.floor(P(c, x.id).people),
    of: (c, x) => x.n,
    go: (c, x) => 'place:' + x.id,
    p: spot,
  },
  ...BUILD('well', 'well', 'Dig a well', 'Clean water keeps fever small and puts out fires.', { age: [1, 2] }),
  ...BUILD('market', 'market', 'Open a market', 'It earns gold, and there you buy what you lack.', { age: [1, 2], w: 3 }),
  ...BUILD('barracks', 'barracks', 'Build a barracks', 'Beds for more soldiers, and they are ready sooner.', { age: [1, 3] }),
  ...BUILD('school', 'scriptorium', 'Build a house of learning', 'More learning a day, and the next age comes sooner.', { w: 3 }),
  ...BUILD('chapel', 'chapel', 'Build a chapel', 'It comforts people when things go wrong.', { age: [1, 3] }),
  harbour: {
    group: 'city',
    w: 2,
    when(c) {
      const q = cities(c).find((s) => !harbour_of(c, s) && dock_spot(c, s));
      return q && Defs.HOUSE.quay && !cities(c).some((s) => harbour_of(c, s)) ? { id: q.id } : null;
    },
    still: (c, x) => yours(c, x),
    text: (c, x) => `Build a dock at ${name(c, x)}`,
    why: () => 'With a harbor the whole coast is your road.',
    at: (c, x) => (harbour_of(c, P(c, x.id)) ? 1 : 0),
    of: () => 1,
    go: (c, x) => `at:${x.id}:build:quay`,
    p: spot,
  },
  great: {
    group: 'city',
    w: 2,
    again: 1,
    when: (c) =>
      seat(c).people > 90 &&
      !building(c) &&
      Object.keys(WONDERS).some((k) => WONDERS[k].needs.every((n) => has(c, n)) && !c.wonders.some((W) => W.kind === k))
        ? { n: works(c) + 1 }
        : null,
    text: (c, x) => (x.n === 1 ? 'Finish your first great work' : 'Finish another great work'),
    why: () => 'It helps forever, and every king will hear of it.',
    at: (c, x) => (works(c) >= x.n ? 1 : 0),
    of: () => 1,
    go: () => 'build:great',
  },
});
const works = (c) => c.wonders.filter((W) => W.done && P(c, W.place)?.owner === 'you').length;

// ---------------------------------------------------------------- the world
const wins = (c, x, ok) => c.reports.some((r) => r.won && r.t > x.t0 && ok(r));
const TAKE = (id, w, ok, text, why, o = {}) => ({
  [id]: {
    group: 'world',
    w,
    again: 1,
    when(c) {
      const q = near(c, (s) => ok(c, s));
      return q ? { id: q.id, by: q.owner } : null;
    },
    text: (c, x) => text(name(c, x), c, x),
    why: (c, x) => why(c, x),
    at: yours,
    of: () => 1,
    go: (c, x) => 'place:' + x.id,
    p: spot,
    ...o,
  },
});
// what a place is, whoever holds it: another king's own land comes later than what nobody rules
const open = (c, q) => !c.lords.has(q.owner);
add_aims({
  men: {
    group: 'world',
    w: 2,
    again: 1,
    when(c) {
      const n = above([20, 40, 70, 120, 200, 350, 600, 1000, 2000, 4000, 8000, 16000], men(c));
      return n ? { n } : null;
    },
    text: (c, x) => `Have ${n_many(x.n, 'soldier')}`,
    why: () => 'Kings count your men before they are polite.',
    at: men,
    of: (c, x) => x.n,
    go: () => 'army',
  },
  ...TAKE(
    'village',
    4,
    (c, q) => q.kind === 'village' && open(c, q),
    (n) => `Win ${n}: march in, or earn their trust`,
    () => 'A village sends food, gold and a few soldiers.',
  ),
  ...TAKE(
    'ground',
    4,
    (c, q) => q.kind === 'site' && open(c, q),
    (n) => `Hold ${n}`,
    () => 'Leave a few soldiers there, and carts bring its goods home.',
  ),
  ...TAKE(
    'fort',
    3,
    (c, q) => q.kind === 'ruin' && open(c, q),
    (n) => `Take the old walls of ${n}`,
    () => 'Nobody rules there. The walls can stand again.',
  ),
  ...TAKE(
    'castle',
    2,
    (c, q) => q.kind === 'castle' && men(c) >= 50 && !(c.lords.get(q.owner)?.seat === q.id),
    (n) => `Take ${n}`,
    (c, x) =>
      x.by && c.lords.has(x.by) ? `It belongs to ${c.who(x.by)}. Scout first, then plan.` : 'Walls, and no king behind them. Scout first, then plan.',
    { big: 1 },
  ),
  ...TAKE(
    'capital',
    1,
    (c, q) =>
      (q.kind === 'capital' || c.lords.get(q.owner)?.seat === q.id || (q.kind === 'castle' && q.owner === q.id)) &&
      c.lords.has(q.owner) &&
      men(c) >= 120,
    (n, c, x) => `Take ${n}, the capital of ${c.who(x.by)}`,
    () => 'One of the eight crowns lies there.',
    { big: 1 },
  ),
  back: {
    group: 'world',
    w: 8,
    again: 1,
    when(c) {
      const q = near(c, (s) => s.first === 'you' || c.play.aimed.n['lost:' + s.id]);
      return q ? { id: q.id, by: q.owner } : null;
    },
    hot: () => true,
    text: (c, x) => `Take ${name(c, x)} back`,
    why: () => 'It was yours. The people there still have your banner in a drawer.',
    at: yours,
    of: () => 1,
    big: 1,
    go: (c, x) => 'place:' + x.id,
    p: spot,
  },
  free: {
    group: 'world',
    w: 9,
    again: 1,
    when(c) {
      const q = mine(c).find((s) => s.siege);
      return q ? { id: q.id } : null;
    },
    still: yours,
    hot: () => true,
    text: (c, x) => `Break the ring around ${name(c, x)}`,
    why: () => 'Nothing goes in or out. Attack them from behind before the food is gone.',
    at: (c, x) => (P(c, x.id).siege ? 0 : 1),
    of: () => 1,
    big: 1,
    go: (c, x) => 'place:' + x.id,
    p: spot,
  },
  robbers: {
    group: 'world',
    age: [1, 3],
    w: 5,
    again: 1,
    when(c) {
      const a = [...c.armies.values()].find((q) => q.owner === 'robbers' && dist(q.p, seat(c).p) < 160);
      return a ? { a: a.id } : null;
    },
    hot: () => true,
    text: () => 'Drive the robbers off the road',
    why: () => 'No cart is safe there. They keep what they took in a chest.',
    at: (c, x) => (wins(c, x, (r) => r.foe === 'robbers') ? 1 : 0),
    of: () => 1,
    still: (c, x) => c.armies.has(x.a) || wins(c, x, (r) => r.foe === 'robbers'),
    go: (c, x) => 'army:' + x.a,
    p: (c, x) => c.armies.get(x.a)?.p || null,
  },
  few: {
    group: 'world',
    w: 1.5,
    again: 1,
    when: (c) => (c.count.won > 2 && [...c.lords.keys()].some((id) => at_war(c, 'you', id)) ? {} : null),
    still: (c) => [...c.lords.keys()].some((id) => at_war(c, 'you', id)),
    text: () => 'Win a fight against more men than you have',
    why: () => 'Walls, a wood to hide in, the right soldiers: songs are made of this.',
    at: (c, x) => (wins(c, x, (r) => r.had[1] > r.had[0]) ? 1 : 0),
    of: () => 1,
    big: 1,
    go: () => 'army',
  },
  meet: {
    group: 'world',
    w: 3,
    again: 1,
    when(c) {
      const n = met(c).length,
        all = [...c.lords.values()].filter((l) => l.alive).length;
      return c.t > 600 && n < all ? { n: n + 1 } : null;
    },
    still: (c, x) => [...c.lords.values()].filter((l) => l.alive).length >= x.n,
    text: (c, x) => (x.n === 1 ? 'Find another kingdom' : `Know ${n_many(x.n, 'other king')}`),
    why: () => 'Send scouts and traders out. Whom you know, you can trade with, or fool.',
    at: (c) => met(c).length,
    of: (c, x) => x.n,
    go: () => 'world',
  },
  friend: {
    group: 'world',
    w: 2,
    again: 1,
    when: (c) => (met(c).length && !allies(c, 'you').length ? {} : null),
    still: (c) => met(c).length > 0,
    text: () => 'Make a king your ally',
    why: () => 'He comes when you are attacked, and expects the same.',
    at: (c) => Math.min(1, allies(c, 'you').length),
    of: () => 1,
    go: () => 'kings',
  },
  corner: {
    group: 'world',
    w: 1.5,
    when(c) {
      const S = c._list().filter((q) => q.kind === 'site' && KEYS[q.good] && known_place(c, q.id)),
        G = {};
      for (const q of S) (G[q.good] ||= []).push(q);
      const best = Object.entries(G)
        .filter(([, L]) => L.length > 1 && L.some((q) => q.owner === 'you') && L.some((q) => q.owner !== 'you'))
        .sort((a, b) => a[1].length - b[1].length)[0];
      return best ? { good: best[0], n: best[1].length } : null;
    },
    text: (c, x) => `Own all the ${low(KEYS[x.good].name)} we know of`,
    why: () => 'Who has all of it names the price.',
    at: (c, x) => mine(c).filter((q) => q.kind === 'site' && q.good === x.good).length,
    of: (c, x) => x.n,
    big: 1,
    go: () => 'world',
  },
});

const low = (s) => s.charAt(0).toLowerCase() + s.slice(1);

// ---------------------------------------------------------------- pay
// Half a day of gold, or goods of the same worth, from those who wanted it. Twice as much for deeds against a stronger king.
const WHO = {
  age: ['The scholars', 'The guilds', 'The young people'],
  city: ['The guilds', 'The neighbors', 'The market women', 'The masons'],
  world: ['The traders', 'The villages around', 'The old soldiers'],
};
function pay_of(c, A, x) {
  let g = Math.min(4000, Math.max(30 * ERA.cost[c.age - 1], totals(c).flow.gold / 2));
  if (A.big && (!x.by || strength(c, x.by) >= strength(c, 'you'))) g *= 2;
  const S = seat(c).store,
    k = A.pay || (A.group === 'city' && x.t0 % 2 ? (S.stone < S.wood ? 'stone' : 'wood') : 'gold'),
    n = k === 'gold' ? g : ((g / C.price[k][0]) * ERA.mat[c.age - 1]) / ERA.cost[c.age - 1];
  return { k, n: Math.min(4000, Math.round(n / 5) * 5) };
}

// ---------------------------------------------------------------- choosing
const fits = (c, A) => c.age >= A.age[0] && c.age <= A.age[1];
const key = (id, x) => id + (x.id ? ':' + x.id : '') + (x.n ? ':' + x.n : '');
function choose(c, group, not = '') {
  const L = [],
    D = c.play.aimed.done;
  for (const id in AIMS) {
    const A = AIMS[id];
    if (A.group !== group || !fits(c, A) || id === not) continue;
    const x = A.when(c);
    if (!x || (!A.again && D[id] !== undefined) || A.at(c, x) >= A.of(c, x)) continue;
    L.push([id, x, A.w * (A.hot?.(c, x) ? 4 : 1) * (id === c.play.aimed['last_' + group] ? 0.3 : 1)]);
  }
  if (!L.length) return null;
  if (group === 'age') return L.sort((a, b) => b[2] - a[2])[0];
  let r = c.rnd() * L.reduce((n, l) => n + l[2], 0);
  for (const l of L) if ((r -= l[2]) <= 0) return l;
  return L.at(-1);
}
function set(c, group, not) {
  const f = choose(c, group, not);
  if (!f) return false;
  c.play.aims = c.play.aims.filter((a) => a.group !== group);
  const [id, x] = f;
  c.play.aims.push({ group, id, x: { ...x, t0: Math.round(c.t) }, from: Math.floor(AIMS[id].at(c, x)) });
  c.play.aims.sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group));
  c.play.aimed['last_' + group] = id;
  return true;
}

export function aims_step(c) {
  const Q = c.play,
    M = Q.aimed;
  for (const q of c._list()) if (q.owner === 'you') M.n['lost:' + q.id] = 1; // held once: to be won back when it is gone
  for (const a of [...Q.aims]) {
    const A = AIMS[a.id],
      x = a.x;
    if (!A || !fits(c, A) || (A.still && !A.still(c, x))) {
      Q.aims.splice(Q.aims.indexOf(a), 1);
      continue;
    }
    if (A.at(c, x) < A.of(c, x)) continue;
    Q.aims.splice(Q.aims.indexOf(a), 1);
    M.done[a.id] = c.day;
    M.next[a.group] = c.t + PAUSE;
    const { k, n } = pay_of(c, A, x),
      W = WHO[a.group];
    purse(c)[k] += n;
    Q.beat.seen = c.t;
    c.tell('goal', `Done: ${low(A.text(c, x))}. ${W[(x.t0 + a.id.length) % W.length]} bring ${n} ${k}.`, A.p?.(c, x) || null, 'good');
    beat(c, 'aim');
  }
  for (const g of Q.exile ? ['world'] : GROUPS) if (!Q.aims.some((a) => a.group === g) && c.t >= (M.next[g] || 0)) set(c, g);
  // the line of today's screen, until SCREEN shows all three
  const L = aims_now(c),
    a = L[0];
  if (a) c.goal = { id: a.id, text: a.text, help: a.why, done: a.at, of: a.of, n: 1, total: L.length };
}
on_slot('aims_step', aims_step);

export function aims_now(c) {
  return (c.play?.aims || [])
    .filter((a) => AIMS[a.id])
    .map((a) => {
      const A = AIMS[a.id],
        x = a.x,
        of = A.of(c, x),
        { k, n } = pay_of(c, A, x);
      return {
        group: a.group,
        id: a.id,
        text: A.text(c, x),
        why: A.why(c, x),
        at: Math.max(0, Math.min(of, A.at(c, x))),
        of,
        go: A.go?.(c, x) || '',
        p: A.p?.(c, x) || null,
        pay: `${n} ${k}`,
        hot: !!A.hot?.(c, x),
      };
    })
    .sort((a, b) => b.hot - a.hot || b.at / b.of - a.at / a.of);
}

export const AIMS_ops = {
  weight: { aim: 1 },
  // {do:'aim', what:'swap', group}: another one, for your cities or the world, once a day each
  aim(c, cmd) {
    const no = (why) => ({ ok: false, why }),
      g = cmd.group,
      M = c.play?.aimed;
    if (!M || cmd.what !== 'swap' || !GROUPS.includes(g)) return no('Choose an aim.');
    if (g === 'age') return no('The way to the next age is the same for everybody.');
    if (M.swap[g] === c.day) return no('You swapped one today already. You can swap again tomorrow.');
    const now = c.play.aims.find((a) => a.group === g);
    if (!now) return no('A new one is on its way.');
    return {
      ok: true,
      act: () => {
        if (!set(c, g, now.id)) return { ok: false, why: 'There is nothing better to do just now.' };
        M.swap[g] = c.day;
      },
    };
  },
};
