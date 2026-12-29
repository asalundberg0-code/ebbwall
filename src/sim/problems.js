// One list of what is wrong in the kingdom, worst first: the cause in numbers, when it hurts, what helps, and who is on it.
// Looks only, and changes nothing in the campaign. Every number is asked from the rules (explain.js, food.js, city.js, council.js).
//   problems(c, pl)   what the screens show: worked out once in a second of play, and steady: a thing that is true for a moment only does not come up
//   problems_now(c)   the bare list at this moment, without memory. For rules inside a step: the same campaign always gives the same list
//   acted(c)          the player did something: look again at once, and let what is mended go at once
//   think_all(c)      the slow question "which building brings the most food?", all of it. problems() asks one small piece of it at a time
//   fix_cmd(c, fix)   the exact order of a fix (a building gets its spot here), or null
//   covers(list, id)  does the list already say what the steward's note with this id says?
// A problem: { id, topic, place, bad 0..100, title, short, cause: [sentences], when, fix: { text, n?, cmd?, also?: [more orders], cures?: it is enough alone, gold?: gold a day, build?, show? } | null, more: [fixes], helper, facts,
//              text (= title), by: the office, root: id of the first cause when that is another row }
//   topic: food jobs goods mood soldiers build order.   n = food a day the fix brings.   show = the shapes of explain.js, and { work: place } { council: 1 } { army }
import { n_many } from './leaf.js';
import { guard_need } from './wings.js';
import { Defs } from './defs.js';
import { stands, count } from './city.js';
import { rests, FOOD_TRADES } from './food.js';
import { sums, with_one, food_ahead, food_year, year_steps, year_thought, fits, gap } from './explain.js';
import { joined, linked } from './realm.js';
import { buy_price, sell_price, sales_left, jobs_in } from './research.js';
import { cost_of_age } from './eras.js';
import { known, heads } from './war.js';
import { pay_fixes, gold_causes, gold_flow, gold_now, soldiers_pay, sales, send_home, new_cost } from './worth.js';
import { ground } from './steward.js';
import { cure, tried } from './advice.js';
import { full_problems, cheer } from './problems_full.js';
import * as Council from './council.js';
import { all_steps, moved, shut, food_base, food_more, build_cmd, lived, some, both, house, who_set } from './work.js';
import { seat, seat_id } from './seat.js';

const C = Defs.CITY,
  H = Defs.HOUSE,
  DAY = C.day,
  r0 = Math.round,
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const low = (s) => s.charAt(0).toLowerCase() + s.slice(1),
  dot = (s) => (/[.!?]$/.test(s) ? s : s + '.'),
  an = (w) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;
export const span = (d) => (d < 0.4 ? 'a few hours' : d < 0.75 ? 'half a day' : d < 1.5 ? 'about a day' : `about ${n_many(r0(d), 'day')}`);
const WORTH = 0.1; // so much of the trouble a building has to take away before it is advised, as in council/gate.js
const names = (L, most = 3) => (L.length <= most ? both(L) : `${L.slice(0, most).join(', ')} and ${L.length - most} more`);
const threat = (c, pl) => !!pl.siege || c.danger_near(pl);

// ---------------------------------------------------------------- the slow question, one piece at a time, kept until the land or the season changes
const THINK = new WeakMap();
const food_kinds = (c, pl) => (threat(c, pl) ? [] : FOOD_TRADES.filter((k) => fits(c, pl, k)));
function thoughts(c) {
  const key = `${c.land.rev}|${c.season}|${lived(c).length}`;
  let m = THINK.get(c);
  if (!m || m.key !== key) {
    m = { key, todo: [], got: [], old: m?.got || [] };
    for (const pl of lived(c)) for (const k of food_kinds(c, pl)) m.todo.push([pl.id, k]);
    THINK.set(c, m);
  }
  return m;
}
function think(c) {
  const m = thoughts(c),
    x = m.todo.shift();
  if (!x) return false;
  const pl = c.places.get(x[0]),
    kind = x[1];
  if (pl?.owner !== 'you') return true;
  const p = ground(c, pl, kind);
  if (!p) return true;
  const b = m.base?.id === pl.id ? m.base : (m.base = { id: pl.id, ...food_base(c, pl) }),
    n = food_more(c, b, kind);
  if (n > 1) m.got.push({ kind, place: pl.id, n });
  return true;
}
export function think_all(c) {
  while (think(c));
  return thoughts(c).got;
}
const best_builds = (c) => {
  const m = THINK.get(c);
  if (!m) return [];
  const L = m.todo.length && !m.got.length ? m.old : m.got;
  return L.filter(
    (x) => c.places.get(x.place)?.owner === 'you' && !tried(c, x.kind, x.place) && Object.entries(new_cost(c, x.kind)).every(([k, v]) => c.places.get(x.place).store[k] >= v),
  ).sort((a, b) => b.n - a.n);
};

// ---------------------------------------------------------------- food
// what the armies fetch from the stores in a day, by the rule of war.js: a man's meal, and more the longer the road
function to_armies(c, L) {
  let n = 0;
  for (const a of c.armies.values())
    if (a.owner === 'you') {
      const men = count(a.units),
        at = L.find((q) => dist(q.p, a.p) < (q.rim || 0) + 10);
      if (at) n += men;
      else if (a.line && !a.line.cut && L.some((q) => q.id === a.line.from)) n += men * (1 + a.line.len / 200);
    }
  return n;
}
export const food_facts = (c, L) => finish(facts_steps(c, L));
function* facts_steps(c, L) {
  const main = L.find((q) => q.id === seat_id(c)) || L.find((q) => q.kind !== 'site') || L[0],
    P = [];
  for (const pl of L.filter((q) => q.kind !== 'site')) {
    const R = {},
      s = stands(c, pl);
    P.push({ pl, s, a: sums(c, pl, s, null, c.season, R), R });
    if (P.length % 12 === 0) yield;
  }
  const f = { made: 0, spoiled: 0, people: 0, men: 0, flow: 0, store: main.store.food, main, P };
  for (const x of P) {
    f.flow += x.a.f.food;
    for (const r of x.R.food || [])
      if (r.text === 'Your people eat') f.people -= r.n;
      else if (r.text === 'Your soldiers eat') f.men -= r.n;
      else if (r.n < 0) f.spoiled -= r.n;
      else f.made += r.n;
  }
  for (const q of L)
    if (q.kind === 'site') {
      const n = sums(c, q).f.food;
      f.flow += n;
      if (n > 0) f.made += n;
      else f.spoiled -= n;
    }
  f.eat = f.people + f.men;
  f.army = to_armies(c, L);
  f.days = f.flow < 0 ? f.store / -f.flow : 99;
  return f;
}
// the orders that bring more food, with what each is worth: found by doing the real sums with the order carried out
function food_fixes(c, f) {
  const out = [],
    one = f.P.length < 2,
    at = (pl) => (one ? '' : ` in ${pl.name}`);
  for (const { pl, s, a } of f.P) {
    for (const j of a.jobs)
      if (FOOD_TRADES.includes(j.id) && !rests(j.id, c.season)) {
        const off = shut(pl, j),
          empty = j.max - j.n;
        if (empty < 1) continue;
        const o = sums(c, pl, s, moved(c, pl, j, empty)),
          n = o.f.food - a.f.food;
        if (n < 1) continue;
        const other = a.idle >= empty ? '' : ' Its people leave other work.';
        out.push({
          text: off
            ? `Open the ${off} shut ${house(j.id)} ${off === 1 ? 'job' : 'jobs'}${at(pl)}: +${r0(n)} food a day.${other}`
            : `Fill the ${empty} empty ${house(j.id)} ${empty === 1 ? 'job' : 'jobs'}${at(pl)}: +${r0(n)} food a day.${other}`,
          n,
          cmd: { do: 'jobs', place: pl.id, trade: j.id, n: empty },
          show: { work: pl.id },
          off,
          trade: j.id,
          place: pl.id,
          rank: a.idle >= empty ? 0 : 3,
        });
      }
    const lv = pl.rations ?? 1;
    if (lv > 0) {
      const o = sums(c, pl, s, { rations: lv - 1 }),
        n = o.f.food - a.f.food;
      if (n >= 1)
        out.push({
          text: `${lv > 1 ? 'Normal' : 'Small'} meals${lv > 1 ? ' instead of generous ones' : ''}${at(pl)}: +${r0(n)} food a day, mood ${o.mood - a.mood < 0 ? '' : '+'}${r0(o.mood - a.mood)}.`,
          n,
          cmd: { do: 'rations', place: pl.id, level: lv - 1 },
          show: { why: 'food' },
          meal: true,
          place: pl.id,
          rank: lv > 1 ? 1 : 4,
        });
    }
  }
  return out;
}
// Soldiers eat like everybody and grow nothing. Sent home they still eat, but they work: only what that brings counts.
// way: the seasons of the days until the store is at its lowest. Whoever goes home in summer grows nothing in winter: then more have to go than today's number says.
function fewer_soldiers(c, f, lack, way) {
  if (f.men < f.eat * 0.3) return null;
  const real = (m, season = c.season) => {
      let n = 0;
      for (const x of f.P) {
        const garrison = { ...x.pl.garrison };
        let people = x.pl.people;
        for (const y of m.L)
          if (y.pl === x.pl) {
            garrison[y.kind] -= y.n;
            people += y.n;
          }
        if (people !== x.pl.people) n += sums(c, x.pl, x.s, { garrison, people }, season).f.food - (season === c.season ? x.a : sums(c, x.pl, x.s, null, season)).f.food;
      }
      return n;
    },
    most = send_home(c, 0, 1e6),
    all = most ? real(most) : 0;
  if (all < 1) return null;
  const by = {};
  for (const x of way) by[x.season] ??= x.season === c.season ? all : real(most, x.season);
  const part = way.length ? clamp(way.reduce((n, x) => n + by[x.season], 0) / way.length / all, 0, 1) : 1;
  if (part < WORTH) return null; // no help before the store is empty
  const make = (lack) => {
    const m = lack >= all ? most : send_home(c, 0, Math.ceil((lack / all) * most.n)),
      n = real(m);
    return {
      text: `${m.text}: they work again, +${r0(n)} food a day.`,
      n,
      cmd: m.cmd,
      also: m.also,
      show: { tab: 'soldiers' },
      rank: 3.5,
      less: make,
    };
  };
  return make(lack / part);
}
function* food_problem(c, L, id, was, deep) {
  const f = yield* facts_steps(c, L);
  if (!f.P.length) return null;
  yield* year_steps(c, f.main, C.season * 4);
  const m = f.main,
    hungry = f.P.some((x) => x.pl.hungry > 0.05),
    look = food_ahead(c, m, C.season * 4),
    end = look.find((x) => x.left <= 0),
    least = look.reduce((a, b) => (b.left < a.left ? b : a), look[0]);
  if (f.eat < 1) return null;
  const k = was ? 1.4 : 1;
  const bad = hungry
    ? 95
    : end && end.day <= C.season * 4
      ? clamp(r0((92 - end.day * 2.7) / 5) * 5, 60, 90)
      : f.flow < 0 && least.left < f.eat * k && least.left < f.store * 0.99 // short today, and more in store on every day to come: no trouble
        ? 55
        : 0;
  if (!bad) return null;
  const cut = !joined(c, m),
    where = id === 'food' ? '' : ` in ${m.name}`,
    cause = [],
    R = (t) => cause.push(t),
    rough = r0(f.made) - r0(f.people) - r0(f.men) - r0(f.spoiled);
  R(
    `You make ${r0(f.made)} food a day${where}. People eat ${r0(f.people)}${f.men >= 0.5 ? `${f.spoiled >= 0.5 ? ',' : ' and'} soldiers ${r0(f.men)}` : ''}${f.spoiled >= 0.5 ? ` and ${r0(f.spoiled)} spoils` : ''}. That is ${Math.abs(rough)} ${rough < 0 ? 'too little' : 'more than you need'} each day.`,
  );
  if (f.army >= 1) R(`Your armies in the field take about ${r0(f.army)} more a day from the storehouse.`);
  const fixes = food_fixes(c, f),
    shuts = fixes.filter((x) => x.off),
    rows = [];
  if (shuts.length) {
    const n = shuts.reduce((a, x) => a + x.off, 0),
      all = shuts.reduce((a, x) => a + x.n, 0),
      set = who_set(c, c.places.get(shuts[0].place), shuts[0].trade) === 'you' ? 'you' : 'your steward';
    rows.push([all, `${some(n, 'food job is', 'food jobs are')} shut by a limit ${set} set: ${r0(all)} food a day is not made.`]);
  }
  const rich = f.P.filter((x) => (x.pl.rations ?? 1) === 2);
  if (rich.length) {
    const n = fixes.filter((x) => x.meal && (c.places.get(x.place).rations ?? 1) === 2).reduce((a, x) => a + x.n, 0);
    rows.push([n, `Generous meals${f.P.length > 1 ? ` in ${names(rich.map((x) => x.pl.name))}` : ''} use ${r0(n)} more a day than normal ones.`]);
  }
  const empty = fixes.filter((x) => !x.off && x.trade);
  if (empty.length) rows.push([empty[0].n, `Some food jobs are empty: ${r0(empty.reduce((a, x) => a + x.n, 0))} food a day is not made.`]);
  if (f.men > f.eat * 0.2)
    rows.push([
      f.men,
      `The ${some(r0(f.P.reduce((n, x) => n + count(x.pl.garrison), 0)), 'soldier')} at home and in your places eat ${r0((f.men / f.eat) * 100)}% of the food.`,
    ]);
  if (f.spoiled > f.eat * 0.04) rows.push([f.spoiled, `${r0(f.spoiled)} food a day spoils in the storehouse.`]);
  if (c.season === 3) {
    const more = f.P.reduce((n, x) => n + sums(c, x.pl, x.s, null, 0).f.food - x.a.f.food, 0);
    if (more > 1) rows.push([more, `Fields rest in winter. In spring you make ${r0(more)} more a day.`]);
  }
  const s = f.P[0].s;
  if (s.n.farm && !s.n.mill && fits(c, m, 'mill')) rows.push([20, 'There is no mill, so grain is not made into flour.']);
  else if (s.n.mill && !s.n.bakery && fits(c, m, 'bakery')) rows.push([20, 'There is no bakery, so flour is not made into bread.']);
  if (cut)
    rows.push([
      200,
      m.siege ? `${m.name} is surrounded. Nothing comes in from your other places.` : `The road to ${m.name} is cut. It lives off what it has stored.`,
    ]);
  rows.sort((a, b) => b[0] - a[0]);
  for (const r of rows.slice(0, 4)) R(r[1]);
  const when = hungry
    ? 'People are hungry now. They get angry, and then they leave.'
    : `The storehouse has ${Math.floor(f.store)} food.${f.flow < 0 ? ` At today's pace it is empty in ${span(f.days)}.` : ''} ${end ? `Looking ahead, it runs out in ${span(end.day)}, in ${C.seasons[end.season]}.` : `Looking ahead over the year, only ${r0(least.left)} is left in ${C.seasons[least.season]}: less than one day of meals.`}`;
  // buying helps at once, when it is close; it is a bridge and cures nothing, so it goes along with what does
  let bridge = null;
  if (bad >= 75 && !m.siege && stands(c, m).n.market) {
    const price = buy_price(c, 'food') * (c.season === 3 ? 1.4 : 1),
      n = Math.min(r0(f.eat), Math.floor((m.store.gold * 0.6) / price));
    if (n >= 20)
      fixes.push((bridge = {
        text: `Buy ${n} food for ${Math.ceil(n * price)} gold: ${span(n / f.eat)} of meals.`,
        n: 0,
        now: true,
        cmd: { do: 'trade', place: m.id, good: 'food', n },
        show: { market: 1 },
      }));
  }
  // what is missing a day: over the year when it runs out, today when people are hungry already
  const year = f.eat + f.army - food_year(c, m),
    soon = c.season === 3 ? C.season : C.season * 2, // a new building is no help before the store is empty
    // The way there counts too: on its lowest day the store must still hold more than a day of meals.
    // Without this every small building was "enough" as soon as the whole year was in balance, and the row stayed for the next one.
    dip = (f.eat * 1.4 - least.left) / Math.max(3, least.day),
    lack = Math.max(1, year, dip, hungry || (end && end.day <= soon) ? -f.flow : 0);
  if (deep)
    for (const b of best_builds(c)
      .filter((b) => f.P.some((x) => x.pl.id === b.place) && b.n >= lack * WORTH) // a drop in the bucket is no advice: hut after hut, and still hungry
      .slice(0, 2))
      fixes.push({
        text: `Build ${an(house(b.kind))} in ${c.places.get(b.place).name}: about +${r0(b.n)} food a day over the year.`,
        n: b.n,
        rank: 2,
        build: { kind: b.kind, place: b.place },
        show: { build: b.kind },
      });
  fixes.sort((a, b) => !!b.now - !!a.now || !!b.off - !!a.off || b.n - a.n);
  const fewer = fewer_soldiers(c, f, lack, look.slice(0, Math.max(1, least.day)));
  if (fewer) fixes.push(fewer);
  const best = cure(fixes, lack, 'n', 'food a day');
  if (best) {
    if (!best.cures) R(`Even that is not enough: ${r0(lack)} food a day is missing.`);
    const kept = fixes.filter((x) => x !== best);
    if (bridge && best !== bridge && (hungry || (best.build && end && end.day <= 3))) {
      best.text = best.text.replace(/\.$/, `. And buy ${bridge.cmd.n} food to live on until then.`);
      best.also = [...(best.also || []), bridge.cmd];
    }
    fixes.splice(0, fixes.length, best, ...kept);
  }
  if (!fixes.length)
    fixes.push({
      text: cut
        ? 'Open the road: drive the enemy away.'
        : c.season === 3
          ? 'Fields rest in winter, and no building helps before spring. Buy food as soon as you have gold.'
          : 'Build more farms, mills and bakeries.',
      n: 0,
      show: cut ? { place: m.id } : c.season === 3 ? { market: 1 } : { build: 'farm' },
    });
  const title = hungry
    ? `People are hungry${where}`
    : end
      ? `Food runs out in ${span(end.day)}${where}`
      : `Food goes down by ${r0(Math.abs(rough))} a day${where}`;
  return {
    id,
    topic: 'food',
    place: id === 'food' ? '' : m.id,
    bad,
    title,
    // it grows now and is short later on: "for 11 days" beside a green plus would be no help
    short: hungry ? 'People are hungry' : end && f.flow >= 0 ? (end.season === c.season ? 'Food will not last' : `Food only until ${C.seasons[end.season]}`) : end ? `Food for ${span(end.day)}` : `Food: ${rough} a day`,
    cause,
    when,
    fixes,
    facts: { ...f, main: m.id, P: undefined, end: end?.day || 0, least: least.left },
  };
}

// ---------------------------------------------------------------- the rest of the list
function* jobs_problem(c, was, deep) {
  const t = yield* all_steps(c),
    k = was ? 0.75 : 1;
  if (t.idle <= Math.max(12, t.people * 0.15) * k) return null;
  const fixes = [];
  for (const x of t.trades)
    if (x.shut && !x.rest)
      for (const w of x.where)
        if (w.shut) {
          const pl = c.places.get(w.id),
            j = pl.jobs.find((y) => y.id === x.id);
          if (j && j.max > j.n)
            fixes.push({
              text: `Open the ${w.shut} shut ${house(x.id)} ${w.shut === 1 ? 'job' : 'jobs'} in ${w.name}: work for ${Math.min(w.shut, j.max - j.n)}.`,
              n: 0,
              jobs: w.shut,
              trade: x.id,
              place: w.id,
              cmd: { do: 'jobs', place: w.id, trade: x.id, n: j.max - j.n },
              show: { work: w.id },
            });
        }
  fixes.sort((a, b) => b.jobs - a.jobs);
  if (deep)
    for (const b of best_builds(c)
      .filter((b) => t.places.find((x) => x.id === b.place)?.idle > 2)
      .slice(0, 2))
      fixes.push({
        text: `Build ${an(house(b.kind))} in ${c.places.get(b.place).name}: work for ${jobs_in(c, b.kind)}, about +${r0(b.n)} food a day.`,
        n: b.n,
        build: { kind: b.kind, place: b.place },
        show: { build: b.kind },
      });
  fixes.push({ text: 'See every workplace you could build.', n: 0, show: { work: 'all' } });
  return {
    id: 'jobs',
    topic: 'jobs',
    place: '',
    bad: clamp(r0((28 + (t.idle / Math.max(1, t.people)) * 45) / 5) * 5, 30, 50),
    title: `${n_many(t.idle, 'person has', 'people have')} no work`,
    short: `${t.idle} without work`,
    cause: t.why.slice(1),
    when: 'It costs you every day: they eat like the others and make almost nothing.',
    fixes,
    facts: { idle: t.idle, people: t.people },
  };
}
function goods_problems(c, was, put) {
  const L = linked(c),
    h = seat(c);
  if (!h || h.owner !== 'you') return;
  const cold = lived(c).filter((q) => q.cold),
    wood = (n) => [
      { text: 'Build a woodcutter.', n: 0, build: { kind: 'woodcutter', place: seat_id(c) }, show: { build: 'woodcutter' } },
      ...buy(c, h, 'wood', n),
    ];
  if (cold.length)
    put({
      id: 'cold',
      topic: 'goods',
      place: cold[0].id,
      bad: 75,
      title: `No firewood in ${names(cold.map((q) => q.name))}`,
      short: 'No firewood',
      cause: ['It is winter and the wood is gone. People freeze, and the mood falls.'],
      when: 'It hurts now.',
      fixes: wood(100),
    });
  else if (c.season >= 2) {
    const w = L.reduce((n, q) => n + sums(c, q, undefined, null, 3).f.wood, 0),
      days = c.season === 3 ? C.season - ((c.day - 1) % C.season) : C.season,
      need = -w * days,
      got =
        c.season === 3
          ? 0
          : Math.max(
              0,
              L.reduce((n, q) => n + (q.flow?.wood || 0), 0),
            ) *
            (C.season - ((c.day - 1) % C.season));
    if (w < 0 && h.store.wood + got < need * (was.has('firewood') ? 1.2 : 1))
      put({
        id: 'firewood',
        topic: 'goods',
        place: '',
        bad: 50,
        title: 'Not enough firewood for winter',
        short: 'Firewood is short',
        cause: [
          `In winter you use ${r0(-w)} more wood a day than you cut. You have ${Math.floor(h.store.wood)}, and ${days} winter ${days === 1 ? 'day needs' : 'days need'} ${r0(need)}.`,
        ],
        when: c.season === 3 ? `It is gone in ${span(h.store.wood / -w)}.` : 'It hurts when winter comes.',
        fixes: wood(Math.ceil(need - h.store.wood - got)),
      });
  }
  const wait = c.mine().filter((q) => q.mend_why);
  if (wait.length)
    put({
      id: 'mend',
      topic: 'goods',
      place: wait[0].id,
      bad: 32,
      title: `Repairs wait in ${names(wait.map((q) => q.name))}`,
      short: 'Repairs wait',
      cause: [dot(wait[0].mend_why)],
      when: 'Broken walls protect nobody until they are mended.',
      fixes: [{ text: 'See what is broken.', n: 0, show: { place: wait[0].id } }],
    });
  const full = ['wood', 'stone', 'iron']
    .map((g) => [g, L.reduce((n, q) => n + (q.flow?.[g] || 0), 0)])
    .filter(([g, n]) => n > 5 && h.store[g] >= h.cap.goods * (was.has('full') ? 0.97 : 0.999) - 1);
  if (full.length) {
    const fixes = [],
      market = stands(c, h).n.market;
    if (market)
      for (const [g] of full.slice(0, 2)) {
        const n = Math.floor(Math.min(h.store[g] / 3, sales_left(c) / sell_price(c, g)) / 10) * 10;
        if (n >= 10)
          fixes.push({
            text: `Sell ${n} ${g} for ${r0(n * sell_price(c, g))} gold.`,
            n: 0,
            cmd: { do: 'trade', place: seat_id(c), good: g, n: -n },
            show: { market: 1 },
          });
      }
    fixes.push({
      text: `Build a storehouse: room for ${C.cap.storehouse} more of each.`,
      n: 0,
      build: { kind: 'storehouse', place: seat_id(c) },
      show: { build: 'storehouse' },
    });
    put({
      id: 'full',
      topic: 'goods',
      place: '',
      bad: 25,
      title: `The storehouse of ${both(full.map((x) => x[0]))} is full`,
      short: 'A storehouse is full',
      cause: full.map(([g, n]) => `${Math.floor(h.store[g])} ${g}, and no room for more: ${r0(n)} a day is lost.`),
      when: 'Nothing breaks. Only the output is lost.',
      fixes,
    });
  }
}
const buy = (c, pl, g, n) => {
  const p = buy_price(c, g),
    k = Math.min(n, Math.floor((pl.store.gold * 0.6) / p));
  return stands(c, pl).n.market && k >= 10
    ? [{ text: `Buy ${k} ${g} for ${Math.ceil(k * p)} gold.`, n: 0, cmd: { do: 'trade', place: pl.id, good: g, n: k }, show: { market: 1 } }]
    : [];
};
// in the full game: as the last one, else by one of their own, which costs nothing and calms them
function how_to_rule(c, pl) {
  if (c.full)
    for (const [cmd, text] of [
      [{ as_last: true }, 'Hold it as the last one.'],
      [{ how: 'local' }, 'Leave it to one of their own.'],
    ]) {
      const x = { do: 'rule', place: pl.id, ...cmd };
      if (c.preview(x).ok) return { text, n: 0, cmd: x, show: { place: pl.id } };
    }
  return { text: 'Choose how to rule.', n: 0, show: { place: pl.id } };
}
function mood_problems(c, was, put) {
  const out = [];
  for (const pl of lived(c)) {
    const s = stands(c, pl),
      on = was.has('mood:' + pl.id) ? 4 : 0;
    if (!c.full && pl.unrest > (was.has('revolt:' + pl.id) ? 0.35 : 0.45))
      put({
        id: 'revolt:' + pl.id,
        topic: 'mood',
        place: pl.id,
        bad: 70,
        title: pl.rule === 'local' ? `${pl.name}: the headman talks to your enemies` : `${pl.name} is close to revolt`,
        short: `${pl.name} may revolt`,
        cause: [
          `Its anger is at ${r0(pl.unrest * 100)} of 100. ${some(count(pl.garrison), 'soldier')} of yours ${count(pl.garrison) === 1 ? 'stands' : 'stand'} there.`,
        ],
        when: 'At 100 you lose the place.',
        fixes: [{ text: 'Send soldiers there, or be kinder to them.', n: 0, show: { place: pl.id } }],
      });
    if (pl.id !== seat_id(c) && pl.rule === '')
      put({
        id: 'rule:' + pl.id,
        topic: 'mood',
        place: pl.id,
        bad: 58,
        title: `${pl.name} waits to hear how you will rule`,
        short: `${pl.name} waits`,
        cause: ['You took it, and have not said how you will treat its people.'],
        when: 'They stay uneasy until you choose.',
        fixes: [how_to_rule(c, pl)],
      });
    if (pl.mood >= 40 + on) continue;
    const a = sums(c, pl, s),
      worst = a.why
        .filter((x) => x.n < 0)
        .sort((x, y) => x.n - y.n)
        .slice(0, 3);
    if (a.mood >= 42 + on) continue; // it mends by itself
    const all = cheer(c, pl, s, a).sort((x, y) => y.gain - x.gain),
      best = cure(all, 42 - a.mood, 'gain', 'mood'),
      fixes = best ? [best, ...all.filter((x) => x !== best)] : all,
      short = best && !best.cures ? ['Even that is not enough to make them content.'] : [];
    if (!fixes.length) fixes.push({ text: 'See every reason.', n: 0, show: { why: 'mood', place: pl.id } });
    out.push({
      id: 'mood:' + pl.id,
      topic: 'mood',
      place: pl.id,
      bad: pl.mood < 25 ? 65 : 45,
      title: `People in ${pl.name} are unhappy`,
      short: `${pl.name} is unhappy`,
      cause: [`The mood is ${r0(pl.mood)} and goes to ${r0(a.mood)}.`, ...worst.map((x) => `${x.text}: ${r0(x.n)}.`), ...short],
      when: pl.mood < 25 ? 'People are leaving now.' : 'Below 40 nobody new comes. Below 25 people leave.',
      fixes,
    });
  }
  out.sort((a, b) => b.bad - a.bad);
  for (const x of out.slice(0, 2)) put(x);
  if (out.length > 2) {
    const R = out.slice(2),
      P = c.places.get(R[0].place);
    put({
      ...R[0],
      id: 'mood:more',
      title: `${some(R.length, 'more place is', 'more places are')} unhappy`,
      short: 'More places are unhappy',
      cause: R.slice(0, 4).map((x) => `${c.places.get(x.place).name}: ${low(x.cause[0])}`),
      place: P.id,
    });
  }
}
const COMING = new Set(['storm', 'surround', 'raid', 'siege']);
function soldiers_problems(c, was, put, late, deep = false) {
  const mine = c.mine(),
    by = new Map();
  for (const a of c.armies.values()) {
    if (a.owner === 'you' || !c.hostile(a.owner, 'you') || a.order?.do === 'home') continue;
    const to = c.places.get(a.order?.place);
    if (to?.owner !== 'you' || !COMING.has(a.order.do) || !(a.seen || a.warned === to.id) || to.siege) continue;
    if (!by.has(to)) by.set(to, []);
    by.get(to).push(a);
  }
  const back = (pl) => ({ text: `See ${pl.name}.`, n: 0, show: { place: pl.id } });
  for (const pl of mine)
    if (pl.siege)
      put({
        id: 'siege:' + pl.id,
        topic: 'soldiers',
        place: pl.id,
        bad: 100,
        title: `${pl.name} is surrounded`,
        short: `${pl.name} is surrounded`,
        cause: [
          `${c.who(pl.siege.by)} ${pl.siege.by === 'robbers' ? 'stand' : 'stands'} around it. Nothing comes in or out.`,
          ...(pl.kind === 'site' ? [] : [`It has food for ${span(Math.min(90, pl.food_days))} and ${some(count(pl.garrison), 'soldier')}.`]),
        ],
        when: 'It falls when the food or the soldiers are gone.',
        fixes: [{ text: 'Send an army to drive them away.', n: 0, show: { place: pl.id } }],
      });
  for (const [pl, A] of by) {
    const n = A.reduce((x, a) => x + known(c, a).n, 0),
      sure = A.every((a) => known(c, a).sure),
      a = A.reduce((x, y) => (dist(y.p, pl.p) < dist(x.p, pl.p) ? y : x)),
      left = c.eta(a),
      near = c.danger_near(pl),
      who = a.owner === 'robbers' ? 'Robbers' : `${c.who(a.owner)}'s men`;
    put({
      id: 'foe:' + pl.id,
      topic: 'soldiers',
      place: pl.id,
      bad: near ? 90 : 85,
      title: `${who} are coming to ${pl.name}`,
      short: `Enemies near ${pl.name}`,
      cause: [`${sure ? some(n, 'man', 'men') : heads(n).replace(/^a/, 'A')} on the way.`, `${pl.name} has ${some(count(pl.garrison), 'soldier')}.`],
      when: left > DAY * 0.1 ? `They arrive in ${span(left / DAY)}.` : 'They are almost there.',
      fixes: [{ text: 'See where they are.', n: 0, show: { at: { x: a.p.x, y: a.p.y } } }, back(pl)],
    });
  }
  for (const a of c.armies.values())
    if (a.owner === 'you' && !a.fight && a.food < (was.has('bread:' + a.id) ? 1.8 : 1.2))
      put({
        id: 'bread:' + a.id,
        topic: 'soldiers',
        place: '',
        bad: a.food <= 0 ? 82 : 62,
        title: `${a.name} ${a.food <= 0 ? 'has no food' : 'is short of food'}`,
        short: `${a.name} needs food`,
        cause: [
          `${some(count(a.units), 'man', 'men')} with food for ${a.food <= 0 ? 'nothing more' : span(a.food)}. ${a.line?.cut ? 'Enemies stand on the road behind them, so no bread comes.' : 'No place of yours is close enough to feed them.'}`,
        ],
        when: a.food <= 0 ? 'Men are leaving now.' : 'After that, men die or walk away.',
        fixes: [{ text: `Bring ${a.name} home.`, n: 0, cmd: { do: 'home', army: a.id }, show: { army: a.id } }],
      });
  const h = seat(c);
  let gold = gold_flow(c);
  if (gold < 0) gold = gold_now(c);
  // a full chest that empties quickly is named too, long before it is empty
  const left = h?.owner === 'you' && gold < 0 ? h.store.gold / -gold : 99,
    short = left < (was.has('pay') ? 3.2 : 2.5),
    fast = c.full && !short && gold + Math.max(0, sales(c)) < -25 * cost_of_age(c.age) && h.store.gold / -(gold + Math.max(0, sales(c))) < (was.has('drain') ? 12 : 10);
  if (short || fast) {
    const A = soldiers_pay(c),
      sold = Math.max(0, sales(c)),
      net = gold + sold,
      plain = r0(A.base),
      fixes = pay_fixes(c, -gold, deep ? (q) => ground(c, q, 'market') : null),
      D = fixes.filter((f) => f.gold),
      out = [...c.armies.values()].filter((a) => a.owner === 'you').reduce((n, a) => n + count(a.units), 0);
    const why = gold_causes(c, -gold),
      cause = [...why.slice(0, 2).map((x) => x.text), `You have ${Math.floor(h.store.gold)} gold. Without sales you lose ${r0(-gold)} a day.`];
    if (sold >= 1)
      cause.push(
        `Your council sold goods for about ${r0(sold)} gold a day lately. ${net >= 0 ? 'That covers it, as long as there is something to sell.' : `That still leaves ${r0(-net)} too little.`}`,
      );
    if (A.men && !why.slice(0, 2).some((x) => x.id === 'army'))
      cause.push(
        `${some(A.men, 'soldier costs', 'soldiers cost')} ${r0(A.all)} gold a day: ${plain} in wages${A.all - plain >= 1 ? `, and ${r0(A.all) - plain} more because a big army wants more pay` : ''}.${out > 20 && out > A.men * 0.25 ? ` ${out} of them are out with your armies.` : ''}`,
      );
    const best = cure(D, -gold, 'gold', 'gold a day');
    if (best) {
      if (!best.cures) cause.push(`No step here is enough. All of them together bring ${best.gold} of the ${r0(-gold)} a day.`);
      fixes.splice(0, fixes.length, best, ...fixes.filter((x) => x !== best));
    }
    if (!fixes.length) fixes.push({ text: 'See where the gold goes.', n: 0, show: { why: 'gold' } });
    const broke = h.store.gold < 1,
      runs = net < 0;
    put({
      id: fast ? 'drain' : 'pay',
      topic: 'soldiers',
      place: '',
      bad: broke ? 88 : fast ? 48 : runs ? 72 : 45,
      title: broke ? 'No gold to pay the soldiers' : fast ? `Gold falls by ${r0(-net)} a day` : runs ? 'The gold is running out' : 'You live off selling goods',
      short: fast ? 'Gold falls quickly' : broke || runs ? 'Gold is running out' : 'Gold comes only from sales',
      cause,
      when: broke
        ? 'Soldiers walk home now.'
        : runs
          ? `It is gone in ${span(h.store.gold / -net)}. Then soldiers walk home.`
          : `If the sales stop, the gold is gone in ${span(h.store.gold / -gold)}. Then soldiers walk home.`,
      fixes,
      ...(why[0]?.id === 'hungry' && { root: 'food' }),
    });
  }
  const open = lived(c).filter((q) => gap(c, q));
  if (open.length)
    put({
      id: 'gap',
      topic: 'soldiers',
      place: open[0].id,
      bad: 35,
      title: `The walls of ${names(open.map((q) => q.name))} have a gap`,
      short: 'A wall has a gap',
      cause: ['Enemies walk in through the gap, so the wall does not protect the place.'],
      when: 'It hurts when somebody attacks.',
      fixes: [{ text: 'Close the wall.', n: 0, show: { tab: 'walls', place: open[0].id } }],
    });
  const slow = mine.filter((q) => q.kind === 'site' && !q.siege && count(q.garrison) < 3);
  if (slow.length)
    put({
      id: 'half',
      topic: 'soldiers',
      place: slow[0].id,
      bad: 30,
      title: `${names(slow.map((q) => q.name))} ${slow.length > 1 ? 'work' : 'works'} at half speed`,
      short: 'A camp is half as fast',
      cause: slow.slice(0, 3).map((q) => `${q.name} has ${some(count(q.garrison), 'soldier')}. It needs 3.`),
      when: 'Half of what it could make is lost every day.',
      fixes: [{ text: 'Send soldiers there.', n: 0, show: { place: slow[0].id } }],
    });
  // who is too weakly guarded: by the rule of the guards when there is one, else the places nobody guards
  const need = late?.guard_need,
    weak = lived(c)
      .filter((q) => !q.siege && !by.has(q))
      .map((q) => {
        const n = need ? need(c, q) : null,
          have = count(q.garrison),
          men = n ? Math.round(n.want ?? count(n.units)) : 1;
        return { q, have, men };
      })
      .filter((x) => x.have < x.men * (was.has('guard') ? 1 : 0.8));
  if (weak.length)
    put({
      id: 'guard',
      topic: 'soldiers',
      place: weak[0].q.id,
      bad: weak.some((x) => x.q.id === seat_id(c)) && c.t > DAY * 4 ? 35 : 22,
      title: `${names(weak.map((x) => x.q.name))} ${weak.length > 1 ? 'have' : 'has'} ${weak.every((x) => !x.have) ? 'no guards' : 'too few guards'}`,
      short: 'A place has too few guards',
      cause: need
        ? weak.slice(0, 4).map((x) => `${x.q.name}: ${x.have} of ${n_many(x.men, 'soldier')}.`)
        : ['Without soldiers a place falls to the first enemy who comes.'],
      when: 'It hurts when somebody attacks.',
      fixes: [
        {
          text: c.room_left() < 1 ? 'Every bed is taken. Build a barracks first.' : 'Raise soldiers or send some there.',
          n: 0,
          show: c.room_left() < 1 ? { build: 'barracks' } : { place: weak[0].q.id },
        },
      ],
    });
}
const full_work = (pl) => pl.jobs.filter((j) => FOOD_TRADES.includes(j.id)).every((j) => j.n >= j.max);
const QUIET = / full|^No (hands|workers)|^No hops/; // the words of halts() in food.js
function build_problems(c, put) {
  const G = new Map();
  for (const pl of lived(c))
    for (const id in pl.halt || {}) {
      let x = pl.halt[id];
      const q = c.land.pieces.get(+id);
      if (!q || QUIET.test(x.why) || (c.season === 3 && /^No flour|^No grain/.test(x.why))) continue;
      if (/press plus/.test(x.need) && full_work(pl)) {
        const k = { mill: 'farm', bakery: 'mill', butcher: 'pasture', dairy: 'pasture' }[q.sub] || 'farm';
        x = { why: x.why, need: `Everybody there has a job already. One more ${house(k)} brings what is missing`, show: { build: k } };
      }
      const g = G.get(x.why) || { why: x.why, need: x.need, show: x.show, n: 0, kinds: new Set(), at: new Set() };
      g.n++;
      g.kinds.add(house(q.sub));
      g.at.add(pl.name);
      g.place ||= pl.id;
      G.set(x.why, g);
    }
  const L = [...G.values()].sort((a, b) => b.n - a.n);
  if (!L.length) return;
  const n = L.reduce((a, g) => a + g.n, 0),
    g = L[0];
  put({
    id: 'halt',
    topic: 'build',
    place: g.place,
    bad: 34,
    title: n === 1 ? `The ${[...g.kinds][0]} in ${[...g.at][0]} stands still` : `${n} buildings stand still`,
    short: `${some(n, 'building stands', 'buildings stand')} still`,
    cause: L.slice(0, 4).map(
      (g) => `${g.n} ${g.n === 1 ? 'building' : 'buildings'} (${names([...g.kinds])}) in ${names([...g.at])}: ${low(dot(g.why))}`,
    ),
    when: 'Its people work for nothing until this is mended.',
    fixes: L.slice(0, 3).map((g) => ({
      text: dot(g.need),
      n: 0,
      show: g.show?.place ? { work: g.place } : g.show || { place: g.place },
      ...(g.show?.build && { build: { kind: g.show.build, place: g.place } }),
    })),
  });
}
const WATCHED = new Set(['take', 'keep', 'send', 'walls', 'food', 'ride', 'mend', 'buy']);
function order_problems(c, put, S) {
  const K = c.council;
  if (!K) return;
  for (const o of K.orders || []) {
    if (!WATCHED.has(o.kind)) continue;
    let r;
    try {
      r = Council.kept(c, o);
    } catch {
      continue;
    }
    if (r.ok || r.off) continue;
    if ((o.kind === 'buy' && !/no gold|no market/i.test(r.why)) || o.kind === 'food' || o.kind === 'mend') continue; // being done, or said by its own topic
    const gen = !K.seat[Council.ORDERS[o.kind].by],
      what = Council.sentence(c, o).replace(/\.$/, '');
    put({
      id: 'order:' + o.id,
      topic: 'order',
      place: c.places.has(o.place) ? o.place : '',
      bad: 38,
      title: `Your order waits: ${low(what)}`,
      short: 'An order waits',
      cause: [dot(r.why)],
      when: gen ? 'Nothing happens until somebody holds the office.' : 'It starts by itself as soon as this is met.',
      fixes: [
        gen
          ? { text: 'Choose somebody for the office.', n: 0, show: { council: 1 } }
          : /soldiers|at home|strong enough/.test(r.why)
            ? {
                text:
                  c.room_left() < 1
                    ? 'Build a barracks: every bed is taken.'
                    : `Raise more soldiers. ${some(Math.floor(c.room_left()), 'bed is', 'beds are')} free.`,
                n: 0,
                show: c.room_left() < 1 ? { build: 'barracks' } : { tab: 'soldiers' },
              }
            : { text: 'See your orders.', n: 0, show: { council: 1 } },
      ],
    });
  }
  for (const x of S)
    if (x.goal && x.blocked)
      put({
        id: 'goal:' + x.goal,
        topic: x.topic || 'order',
        place: x.place || '',
        bad: 36,
        title: 'A goal of yours waits',
        short: 'A goal waits',
        cause: [dot(x.blocked)],
        when: 'It goes on as soon as this is met.',
        fixes: [{ text: 'See your goals.', n: 0, show: { council: 1 } }],
        goal: true,
      });
}

// ---------------------------------------------------------------- the list
export const late = { guard_need: (c, pl) => guard_need(c, pl) }; // who must stay: wings.js
const status = (c) => {
  try {
    return Council.status?.(c) || [];
  } catch {
    return [];
  }
};
const NONE = new Set();
// whose work it is
const OFFICE = { food: 'steward', jobs: 'steward', goods: 'treasurer', mood: 'steward', soldiers: 'general', build: 'steward', order: 'steward' };
export function problems_now(c, was = NONE, deep = false) {
  return finish(steps(c, was, deep));
}
const finish = (g) => {
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
};
// one question after the other, so that the page can ask them in pictures of their own
function* steps(c, was, deep) {
  const h = seat(c);
  if (c.over === 'lost' || !h) return [];
  const out = [],
    put = (p) => {
      if (p) out.push(p);
    },
    S = status(c),
    J = linked(c).filter((q) => q.owner === 'you');
  yield;
  if (J.some((q) => q.kind !== 'site')) put(yield* food_problem(c, J, 'food', was.has('food'), deep));
  for (const pl of lived(c)) if (!J.includes(pl)) put(yield* food_problem(c, [pl], 'food:' + pl.id, was.has('food:' + pl.id), false));
  yield;
  put(yield* jobs_problem(c, was.has('jobs'), deep));
  yield;
  goods_problems(c, was, put);
  mood_problems(c, was, put);
  yield;
  soldiers_problems(c, was, put, late, deep);
  yield;
  build_problems(c, put);
  yield;
  full_problems(c, was, out, put);
  yield;
  order_problems(c, put, S);
  const list = out.filter(
    (p) => !p.goal || !out.some((q) => q !== p && !q.goal && q.topic === p.topic && (!p.place || !q.place || q.place === p.place)),
  );
  for (const p of list) {
    const F = p.fixes;
    p.fix = F[0] || null;
    p.more = F.slice(1, 4);
    for (const x of F) delete x.less;
    p.text = p.title;
    p.by = p.id === 'pay' || p.id === 'drain' ? 'treasurer' : OFFICE[p.topic];
    p.root ||= p.id;
    delete p.fixes;
    delete p.goal;
    p.helper = helper(p, S);
  }
  return list.sort((a, b) => b.bad - a.bad || (a.id < b.id ? -1 : 1));
}
function helper(p, S) {
  const L = S.filter(
      (x) =>
        (x.topic === p.topic || (p.topic === 'order' && p.place && x.place === p.place)) &&
        (x.doing || x.blocked) &&
        !/^Nothing to do/.test(x.doing) &&
        (!x.place || !p.place || x.place === p.place),
    ),
    x = L.find((x) => x.doing) || L[0];
  if (!x) return null;
  const doing = x.doing ? `${x.name}: ${dot(x.doing)}` : `${x.name} waits: ${dot(x.blocked)}`;
  return {
    office: x.office,
    name: x.name,
    text: x.doing && x.eta > 0 ? `${doing} Done in ${span(x.eta / DAY)}.` : doing,
    eta: x.eta ?? null,
    busy: !!x.doing,
  };
}

const MEM = new WeakMap(),
  SHOW = 4,
  HIDE = 8; // seconds of play a thing must be true, or be over, before the list changes
const hand = (c) => {
  let v = '';
  for (const q of c.mine()) v += `${q.id}${q.rations ?? 1}${q.tax}${JSON.stringify(q.want || 0)}`;
  return v;
};
// pl: only what concerns this place, the troubles of the whole land included
export function problems(c, pl = null) {
  let L;
  year_thought(c, new Map());
  try {
    L = finish(listing(c));
  } finally {
    year_thought(c, null);
  }
  return pl ? L.filter((p) => !p.place || p.place === pl.id) : L;
}
// the same list, one question in each call; null = not ready yet
const SOON = new WeakMap();
export function problems_soon(c) {
  let o = SOON.get(c);
  if (!o) SOON.set(c, (o = { g: listing(c), year: new Map() }));
  let r;
  year_thought(c, o.year); // only while this slice runs: the rules reckon their own
  try {
    r = o.g.next();
  } catch (e) {
    SOON.delete(c); // the land changed between two questions: asked anew
    return null;
  } finally {
    year_thought(c, null);
  }
  if (!r.done) return null;
  SOON.delete(c);
  return r.value;
}
// The list as it was last thought out, for what is shown again and again (a card, a drawer): the alarm keeps it fresh in slices. Only the first time it is made here.
export function problems_last(c) {
  return MEM.get(c)?.list || problems(c);
}
function* listing(c) {
  let m = MEM.get(c);
  const slot = Math.floor(c.n / 10),
    rev = c.land.rev,
    by = hand(c);
  if (m && m.slot === slot && m.rev === rev && m.by === by) return m.list;
  const first = !m || m.by !== by;
  if (!first && slot % 2 && m.rev === rev) {
    m.slot = slot;
    think(c);
    return m.list;
  } // every other time the slow question gets its turn
  m ||= { seen: new Map() };
  MEM.set(c, m);
  m.slot = slot;
  m.rev = rev;
  m.by = by;
  thoughts(c);
  const on = new Set();
  for (const [id, x] of m.seen) if (x.on) on.add(id);
  yield;
  const now = yield* steps(c, on, true),
    here = new Set();
  for (const p of now) {
    here.add(p.id);
    const x = m.seen.get(p.id) || { since: c.t, on: false };
    x.p = p;
    x.last = c.t;
    if (first || p.bad >= 80 || c.t - x.since >= SHOW) x.on = true;
    m.seen.set(p.id, x);
  }
  for (const [id, x] of m.seen) if (!here.has(id) && (first || !x.on || c.t - x.last >= HIDE)) m.seen.delete(id);
  return (m.list = [...m.seen.values()]
    .filter((x) => x.on)
    .map((x) => x.p)
    .sort((a, b) => b.bad - a.bad || (a.id < b.id ? -1 : 1)));
}
export function acted(c) {
  const m = MEM.get(c);
  if (m) m.by = null;
}

// the exact order of a fix. A building gets its spot now: { cmd } or { why }
export function fix_cmd(c, fix) {
  let cmd = fix?.cmd || null;
  if (!cmd && fix?.build) {
    const pl = c.places.get(fix.build.place),
      p = pl && ground(c, pl, fix.build.kind);
    if (!p) return { why: `There is no good spot for ${an(house(fix.build.kind))} in ${pl?.name || 'that place'}. Choose one yourself.` };
    cmd = build_cmd(pl, fix.build.kind, p);
  }
  if (!cmd) return { why: '' };
  const r = c.preview(cmd);
  return r.ok ? { cmd, cost: r.cost } : { why: r.why };
}
// the notes of the steward that say the same as an entry of the list
const SAME = { food: 'food', close: 'food', meals: 'food', fire: 'firewood', pay: 'pay', drain: 'pay', idle: 'jobs', hands: 'jobs' };
export const covers = (list, id) => {
  const k = /^foe/.test(id) ? 'foe' : /^full/.test(id) ? 'full' : /^mood/.test(id) ? 'mood' : SAME[id];
  return !!k && list.some((p) => p.id === k || p.id.startsWith(k + ':') || (k === 'firewood' && p.id === 'cold'));
};
