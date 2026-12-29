// What one building more or one soldier more really brings. The council, the steward and the list of problems all ask here, so that they say the same. Looks only.
//   helps(c, pl, kind)     { ok, why }: is one more of this kind of use here, whoever asks for it?
//   soldiers_pay(c)        { men, base, all }: what the army costs in a day, plain and with the rise for its size
//   steady(c)              gold in a day that one can count on: taxes, markets and wages, and half of what the sales brought lately
//   afford(c, most, days)  so many more soldiers the income carries. days: how slowly the chest may shrink for them
//   gold_flow(c)           gold in a day of all your places, trade pacts with kings included
//   gold_causes(c, lack)   why the gold goes down: [{ id, n: gold a day, fresh: it began lately, text }], the first cause first
//   pay_fixes(c, lack)     what helps against a loss of gold, best first: [{ text, gold a day, once?, cmd, also: [more orders], build, show }]
import { Defs } from './defs.js';
import { stands, count, plural, pay_rate, crowd_of } from './city.js';
import { service, era_of } from './upgrade.js';
import { ERA } from './eras.js';
import { sums, with_one, fits, flow_all } from './explain.js';
import { linked, extras } from './realm.js';
import { jobs_in, sell_price, sales_left } from './research.js';
import { FOOD_TRADES, n_many } from './leaf.js';
import { hard } from './difficulty.js';
import { split } from './wings.js';
import { LATER, row_of } from './units.js';
import { failed, on_trial } from './advice.js';
import { moved } from './work.js';
import { seat, seat_id } from './seat.js';
import { rel, pact_gold, pact_worth, may_trade } from './power/relations.js';

const C = Defs.CITY,
  H = Defs.HOUSE,
  r0 = Math.round,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lived = (c) => c.mine().filter((q) => q.kind !== 'site'),
  both = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));

// ---------------------------------------------------------------- buildings
export const CUSTOMERS = 70; // people who keep one market busy
const GOOD = { woodcutter: 'wood', quarry: 'stone', mine: 'iron' },
  USE = { wood: [100, 0.85], stone: [80, 0.65], iron: [20, 0.08] }; // so much a day is of use: a base, and for each person and soldier
const MEALS = new Set([...FOOD_TRADES, 'granary'].filter((k) => k !== 'granary' && k !== 'hopfield' && k !== 'brewery'));
export function helps(c, pl, kind) {
  const n = stands(c, pl).n[kind] || 0,
    yes = { ok: true, why: '' },
    no = (why) => ({ ok: false, why }),
    people = pl.kind === 'village' ? extras(pl) : pl.people;
  if (failed(c, kind, pl.id)) return no('The last one here did not help');
  if (on_trial(c, kind, pl.id)) return no('The last one is new. First it has to show what it brings');
  if (kind === 'market') {
    if (n >= 2 + Math.floor(people / CUSTOMERS)) return no(`${n} markets are enough for the people here`);
    return n && (pl.idle || 0) < jobs_in(c, kind) ? no('Nobody is free to work there') : yes;
  }
  if (!n) return yes;
  const g = GOOD[kind];
  if (g) {
    // what is made already is enough, or the store is nearly full
    if (pl.store[g] > pl.cap.goods * 0.9) return no(`The storehouse of ${g} is full`);
    const heads = lived(c).reduce((a, q) => a + q.people, 0) + c.soldiers(),
      flow = linked(c).includes(pl) ? flow_all(c)[g] : pl.flow?.[g] || 0;
    return flow > USE[g][0] + USE[g][1] * heads ? no(`More ${g} comes in than you use`) : yes;
  }
  if (kind === 'barracks')
    return c.room_left() >= 24
      ? no('There are free beds')
      : n >= 5 + Math.floor(people / 30)
        ? no('There are more barracks here than the people can fill')
        : yes;
  if (kind === 'tavern' || kind === 'chapel') return service(stands(c, pl), kind) >= pl.people ? no('Everybody has one nearby') : yes;
  if (MEALS.has(kind) && n > 2) {
    const E = c.council?.eye;
    if (E && E.short < -E.eat * 0.12 && E.low > E.eat) return no('There is more food than you eat');
  }
  return yes;
}

// ---------------------------------------------------------------- soldiers
// the age and places that are not calm make every soldier dearer (city.js)
const dear = (c) => pay_rate(c) / c.wage_rise(),
  rate = (c) => hard(c).pay * dear(c), // looks at every place and army: once for a sum, not once a soldier
  pay_of = (c, base, men, r = rate(c)) => r * base * (1 + men / crowd_of(c));
function bill(c, queued) {
  let base = 0,
    men = c.soldiers();
  const put = (u) => {
    for (const k in u) base += u[k] * (C.wage[k] || 0);
  };
  for (const q of c.mine()) {
    if (q.kind !== 'site') put(q.garrison);
    if (queued)
      for (const j of q.queue) {
        put({ [j.kind]: j.n });
        men += j.n;
      }
  }
  for (const a of c.armies.values()) if (a.owner === 'you') put(a.sea ? a.cargo?.units : a.units);
  return { men, base };
}
export function soldiers_pay(c) {
  const { men, base } = bill(c, false);
  return { men, base, all: pay_of(c, base, men) };
}
// What one more of a kind costs you in a day: his own wage, and that all the others want a little more in a bigger army
export const pay_next = (c, kind) => pay_more(c, kind, 1);
export function pay_more(c, kind, n) {
  const { men, base } = bill(c, false),
    r = rate(c);
  return pay_of(c, base + n * (C.wage[kind] || 0), men + n, r) - pay_of(c, base, men, r);
}
export const sales = (c) => c.council?.trade?.avg || 0;
export const gold_flow = (c) => flow_all(c).gold + (c.full ? pact_gold(c, 'you').n : 0);
// the same asked anew: places tell their gold one after another, and right after an order the old number would ask for the same thing twice
export const gold_now = (c) => linked(c).reduce((n, q) => n + (q.owner === 'you' ? sums(c, q).f.gold : 0), 0) + (c.full ? pact_gold(c, 'you').n : 0);
export function steady(c) {
  const s = sales(c);
  return gold_flow(c) + (s > 0 ? s * 0.5 : s);
} // surplus does not always find itself: only half of the sales is counted
export const FEW = 30; // so many soldiers nobody argues about: they are paid from the chest if need be
export function afford(c, most = 1e9, days = 40) {
  const now = bill(c, false),
    Q = bill(c, true),
    chest = seat(c).store.gold - clamp(Q.base * 2, 60, 1200),
    r = rate(c),
    net = steady(c) + pay_of(c, now.base, now.men, r),
    floor = -Math.max(0, chest) / days;
  let n = Math.max(0, FEW - Q.men);
  while (n < most && net - pay_of(c, Q.base + (n + 1) * 0.5, Q.men + n + 1, r) >= floor) n++;
  return Math.min(n, most);
}

// ---------------------------------------------------------------- when the gold goes down
// Who may go home: those above the least guard of their place. The cheapest fighters first, from where there are most.
const ORDER = ['archer', 'spear', 'pike', 'crossbow', 'scout', 'swords', 'rider', 'knight', ...LATER.filter((k) => row_of(k).role !== 'engineer')];
function spare_men(c) {
  const P = split(c),
    L = [];
  for (const pl of lived(c)) {
    if (pl.siege || c.danger_near(pl)) continue;
    let left = count(pl.garrison) - Math.max(3, Math.ceil((P.guards.get(pl.id)?.min || 0) * 1.2));
    for (const kind of ORDER) {
      let n = Math.floor(pl.garrison[kind] || 0);
      for (const o of c.council?.orders || [])
        if (o.kind === 'keep' && !o.paused && o.unit === kind && (o.place === pl.id || (o.place === 'every' && pl.kind === 'village'))) n -= o.n;
      n = Math.min(n, left);
      if (n > 0) {
        L.push({ pl, kind, n });
        left -= n;
      }
    }
  }
  return L.sort((a, b) => b.n - a.n || (a.pl.id < b.pl.id ? -1 : 1) || (a.kind < b.kind ? -1 : 1)).slice(0, 4);
}
// what the chest gets in a day when these go home: their pay, the smaller rise for all the others, and the tax they pay again
function saved(c, L) {
  const by = new Map(),
    { men, base } = bill(c, false);
  let n = 0,
    w = 0,
    d = 0;
  for (const x of L) {
    if (!by.has(x.pl)) by.set(x.pl, { ...x.pl.garrison, n: 0 });
    const g = by.get(x.pl);
    g[x.kind] -= x.n;
    g.n += x.n;
    n += x.n;
    w += x.n * C.wage[x.kind];
  }
  for (const [pl, { n, ...garrison }] of by) d += sums(c, pl, undefined, { garrison, people: pl.people + n }).f.gold - sums(c, pl).f.gold;
  return d + ((base - w) * hard(c).pay * dear(c) * n) / crowd_of(c);
}
// What a new building costs now: the table is in the prices of the age it came with, and what you build is of the age you live in (as in piece.js)
export function new_cost(c, kind) {
  const X = Defs.HOUSE[kind],
    era = era_of(c, 'you'),
    from = Math.min(era, (X.age || 1) - 1),
    out = {};
  for (const k in X.cost)
    if (X.cost[k])
      out[k] = Math.ceil(X.cost[k] * (k === 'gold' ? ERA.cost[era] / ERA.cost[from] : k === 'iron' ? 1 : ERA.mat[era] / ERA.mat[from]) - 1e-9);
  return out;
}
// men: so many men, whatever they cost
export function send_home(c, lack, men = 0) {
  const all = spare_men(c),
    cut = (m) => {
      const L = [];
      for (const x of all) {
        const n = Math.min(x.n, m);
        if (n > 0) L.push({ ...x, n });
        m -= n;
      }
      return L;
    },
    most = all.reduce((a, x) => a + x.n, 0),
    worth = (L) => (men ? L.reduce((n, x) => n + x.n, 0) : saved(c, L));
  if (!most) return null;
  let lo = 1,
    hi = most;
  if (men) lack = men;
  if (worth(cut(most)) >= lack) {
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (worth(cut(m)) >= lack) hi = m;
      else lo = m + 1;
    }
  } else lo = most;
  const L = cut(lo),
    by = new Map();
  for (const x of L) {
    if (!by.has(x.pl)) by.set(x.pl, []);
    by.get(x.pl).push(`${x.n} ${x.n === 1 ? plural(x.kind).replace(/men$/, 'man').replace(/s$/, '') : plural(x.kind)}`);
  }
  const cmds = L.map((x) => ({ do: 'raise', place: x.pl.id, kind: x.kind, n: -x.n }));
  return {
    n: lo,
    gold: saved(c, L),
    L,
    cmd: cmds[0],
    also: cmds.slice(1),
    text: `Send home ${lo} ${lo === 1 ? 'soldier' : 'soldiers'}: ${both([...by].map(([pl, W]) => `${both(W)} from ${pl.name}`))}`,
  };
}
// ---------------------------------------------------------------- why
const LATE = 4 * C.day, // what began in these days is told before what was always so
  FAIR = 0.6; // so much of what comes in may go to the soldiers before they are the trouble
export function gold_causes(c, lack) {
  const out = [],
    P = lived(c),
    A = soldiers_pay(c),
    put = (id, n, fresh, text) => n >= 1 && out.push({ id, n, fresh, text });
  // who left, and what they paid
  for (const q of P) {
    if (q.kind === 'village' || !q.pop?.length) continue;
    const gone = Math.max(...q.pop.map((x) => x[1])) - q.people,
      n = gone * (C.tax[q.tax].gold || 0) * ERA.purse[era_of(c, 'you')];
    if (gone < Math.max(3, q.people * 0.05)) continue;
    const hungry = q.hungry > 0.05;
    if (!hungry && q.mood >= 45) continue; // they took the sword or moved to another place of yours
    put(
      hungry ? 'hungry' : 'left',
      n,
      true,
      `${n_many(r0(gone), 'person', 'people')} left ${q.name} in the last days, ${hungry ? 'because they are hungry' : `because the mood is ${r0(q.mood)}`}. They paid ${r0(n)} gold a day.${hungry ? ' Food comes first.' : ''}`,
    );
  }
  const starved = P.filter((q) => q.hungry > 0.05);
  if (starved.length && !out.some((x) => x.id === 'hungry'))
    out.push({
      id: 'hungry',
      n: 0,
      fresh: true,
      text: `People are hungry in ${both(starved.slice(0, 3).map((q) => q.name))}. They work badly and leave, and with them goes their tax. Food comes first.`,
    });
  // kings who bought from you and do not any more, or never did
  if (c.full) {
    const one = pact_worth(c, 'you'),
      war = [],
      shut = [],
      none = [];
    let fresh = false;
    for (const l of c.lords.values()) {
      if (!l.alive || !rel(c, 'you', l.id).met) continue;
      if (l.at_war) {
        war.push(l);
        fresh ||= (c.wars || []).some((w) => !w.over && c.t - w.t < LATE && [...w.a, ...w.b].includes(l.id) && [...w.a, ...w.b].includes('you'));
      } else if (!may_trade(c, 'you', l.id).ok || !may_trade(c, l.id, 'you').ok) shut.push(l);
      else if (!(rel(c, 'you', l.id).pact.trade > c.t)) none.push(l);
    }
    const who = (L) => both(L.slice(0, 3).map((l) => l.name)),
      s = (L) => (L.length === 1 ? 's' : '');
    const shops = P.reduce((n, q) => n + Math.min(1, stands(c, q).n.market || 0), 0) * 7;
    if (war.length)
      put(
        'war',
        war.length * (one + shops),
        fresh,
        `You are at war with ${who(war)}. In peace they would trade with you: up to ${r0(war.length * (one + shops))} gold a day.`,
      );
    if (shut.length) put('shut', shut.length * one, false, `Trade with ${who(shut)} is stopped. Each pact would bring ${r0(one)} gold a day.`);
    if (none.length && !pact_gold(c, 'you').rows.length)
      put(
        'partner',
        Math.min(3, none.length) * one,
        false,
        `No king has a trade pact with you. ${who(none)} could buy from you: ${r0(one)} gold a day each.`,
      );
  }
  // shops without traders
  let empty = 0;
  for (const q of P) {
    const a = sums(c, q),
      j = a.jobs.find((x) => x.id === 'market'),
      n = j ? j.max - j.n : 0;
    if (n > 0) empty += sums(c, q, undefined, moved(c, q, j, n)).f.gold - a.f.gold;
  }
  put('empty', empty, false, `Your markets lack traders. With all of them at work they bring ${r0(empty)} gold a day more.`);
  // places that are not calm
  const strain = (c.full && c.vault?.sum?.strain) || 1;
  if (strain > 1.01)
    put('strain', A.all * (1 - 1 / strain), false, `Many places are not calm yet. That makes every soldier ${r0((strain - 1) * 100)}% more expensive.`);
  // more soldiers than the land can pay
  const H = seat(c).hist || [],
    old = H.length > 8 ? H.at(-9)[5] : null,
    more = old === null ? 0 : A.men - old,
    earns = A.all - lack,
    much = Math.max(A.all - FAIR * Math.max(0, earns), Math.min(lack, more > 0 ? (more / Math.max(1, A.men)) * A.all : 0));
  if (A.men)
    put(
      'army',
      much,
      more > A.men * 0.15,
      `Too many soldiers: ${A.men} cost ${r0(A.all)} gold a day, and everything else brings ${r0(Math.max(0, earns))}.${more > A.men * 0.15 ? ` ${more} of them came in the last few days.` : ''}`,
    );
  const late = (x) => (x.id === 'hungry' ? 2 : x.fresh && x.n >= lack * 0.25 ? 1 : 0); // bread before everything else
  return out.sort((a, b) => late(b) - late(a) || b.n - a.n);
}
export function pay_fixes(c, lack, spot = null) {
  const out = [],
    h = seat(c),
    P = lived(c),
    S = h.store,
    put = (gold, x) => {
      if (gold >= 1) out.push({ n: 0, gold: r0(gold), ...x, text: `${x.text}: +${r0(gold)} gold a day${x.end || ''}.` });
    };
  const M = send_home(c, lack);
  const home = (m) => ({ text: m.text, cmd: m.cmd, also: m.also, show: { tab: 'soldiers' }, rank: 4 });
  if (M)
    put(M.gold, {
      ...home(M),
      less: (n) => {
        const m = send_home(c, n);
        return m && { ...home(m), n: 0, gold: r0(m.gold), text: `${m.text}: +${r0(m.gold)} gold a day.` };
      },
    });
  // a market that stands there without traders: hands before one more building
  for (const q of P) {
    if (q.hungry > 0.05) continue; // bread first: the steward would call them back to the fields at once
    const a = sums(c, q),
      j = a.jobs.find((x) => x.id === 'market'),
      n = j ? j.max - j.n : 0;
    if (n < 1) continue;
    put(sums(c, q, undefined, moved(c, q, j, n)).f.gold - a.f.gold, {
      text: `Send ${n} ${n === 1 ? 'person' : 'people'} to work in the ${stands(c, q).n.market === 1 ? 'market' : 'markets'} of ${q.name}`,
      cmd: { do: 'jobs', place: q.id, trade: 'market', n },
      show: { work: q.id },
      rank: 0,
    });
  }
  // tax: every city whose people would still be content; if none, home alone, with what it costs
  const T = P.filter((q) => q.kind !== 'village' && q.tax < C.tax.length - 1 && !(q.hungry > 0.05)).map((q) => {
    const a = sums(c, q),
      b = sums(c, q, undefined, { tax: q.tax + 1 });
    return { q, gold: b.f.gold - a.f.gold, to: b.mood, mood: r0(b.mood - a.mood) };
  });
  let up = T.filter((x) => x.to >= 42);
  if (!up.length) up = T.filter((x) => x.q === h && h.tax < C.tax.length - 2 && x.to >= 30);
  // only as many cities as it takes, the most content first
  up.sort((a, b) => b.to - a.to || b.gold - a.gold);
  for (let i = 0, got = 0; i < up.length; i++) if ((got += up[i].gold) >= lack * 1.15) up.length = i + 1;
  if (up.length) {
    const cmds = up.map((x) => ({ do: 'tax', place: x.q.id, level: x.q.tax + 1 })),
      m = Math.min(...up.map((x) => x.mood));
    put(
      up.reduce((a, x) => a + x.gold, 0),
      {
        text:
          up.length === 1
            ? `${C.tax[up[0].q.tax + 1].name} tax in ${up[0].q.name}`
            : `One step more tax in ${both(up.length > 4 ? [...up.slice(0, 3).map((x) => x.q.name), `${n_many(up.length - 3, 'more city', 'more cities')}`] : up.map((x) => x.q.name))}`,
        end: `, mood ${m}${up.length > 1 ? ' at worst' : ''}`,
        cmd: cmds[0],
        also: cmds.slice(1),
        show: { place: up[0].q.id },
        rank: Math.min(...up.map((x) => x.to)) >= 50 ? 1 : 3,
      },
    );
  }
  // a king who says yes to a trade pact today
  if (c.full)
    for (const l of c.lords.values()) {
      if (!l.alive || l.at_war || !rel(c, 'you', l.id).met || rel(c, 'you', l.id).pact.trade > c.t) continue;
      const cmd = { do: 'deal', to: l.id, kind: 'trade' },
        r = c.preview(cmd);
      if (!r.ok || !r.detail?.yes) continue;
      put(pact_worth(c, 'you'), { text: `Make a trade pact with ${l.name}`, cmd, show: { why: 'gold' }, rank: -1 });
      break;
    }
  // a market, only where one more really earns
  let best = null;
  for (const q of P) {
    if (
      !fits(c, q, 'market') ||
      q.siege ||
      c.danger_near(q) ||
      (q.idle || 0) < jobs_in(c, 'market') ||
      !helps(c, q, 'market').ok ||
      Object.entries(new_cost(c, 'market')).some(([k, v]) => q.store[k] < v)
    )
      continue;
    const g = sums(c, q, with_one(stands(c, q), 'market')).f.gold - sums(c, q).f.gold;
    if (g >= 5 && (!best || g > best.g)) best = { q, g };
  }
  if (best && (!spot || spot(best.q)))
    put(best.g, { text: `Build a market in ${best.q.name}`, build: { kind: 'market', place: best.q.id }, show: { build: 'market' }, rank: 2 });
  out.sort((a, b) => b.gold - a.gold);
  // goods that lie in the store: gold once, not every day
  if (stands(c, h).n.market && !h.siege) {
    const L = ['wood', 'stone', 'iron']
      .map((g) => {
        const n = Math.floor(Math.min(S[g] - Math.max(300, h.cap.goods * 0.3), sales_left(c) / sell_price(c, g)) / 10) * 10;
        return { g, n, gold: n * sell_price(c, g) };
      })
      .filter((x) => x.n >= 50)
      .sort((a, b) => b.gold - a.gold);
    if (L.length)
      out.push({
        n: 0,
        gold: 0,
        once: r0(L[0].gold),
        text: `Sell ${L[0].n} ${L[0].g}: ${r0(L[0].gold)} gold, once.`,
        cmd: { do: 'trade', place: seat_id(c), good: L[0].g, n: -L[0].n },
        show: { market: 1 },
      });
  }
  return out;
}
