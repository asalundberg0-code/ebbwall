// The larder of a city: what the food chains make, what is eaten, what goes bad, and which building feeds which.
// pl.larder holds meals by kind (hops and beer apart). pl.store.food is always the sum of what can be eaten: see even().
// A chain never locks food away: grain, flour and unbutchered meat fill people too. Every step only makes more meals of it.
import { FIELDS, FOOD_TRADES } from './leaf.js';
import { extra, milling, service, spoil } from './upgrade.js';
import { Defs } from './defs.js';
import { jobs_in, farm_day, herd_day } from './research.js';
import { stands, flows, jobs_of, count } from './city.js';
import { extras, mouths, part_of, joined, linked, halves } from './realm.js';
import { seat_id } from './seat.js';

const C = Defs.CITY,
  T = C.trade,
  F = C.food,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const EAT = Object.keys(F); // everything that fills somebody
export const GOOD_KINDS = ['bread', 'meat', 'fish', 'fruit', 'cheese', 'smoked'];
// what each step takes and makes, in the words of the screens
export const CHAIN = {
  farm: { makes: 'grain' },
  mill: { takes: 'grain', from: ['farm'], makes: 'flour' },
  bakery: { takes: 'flour', from: ['mill'], makes: 'bread' },
  pasture: { makes: 'meat and milk' },
  hunter: { makes: 'game' },
  butcher: { takes: 'animals or game', from: ['pasture', 'hunter'], makes: 'meat' },
  smokehouse: { takes: 'fresh meat or fish', from: ['pasture', 'hunter', 'fisher'], makes: 'smoked food' },
  fisher: { makes: 'fish' },
  orchard: { makes: 'fruit' },
  dairy: { takes: 'milk', from: ['pasture'], makes: 'cheese' },
  hopfield: { makes: 'hops' },
  brewery: { takes: 'hops', from: ['hopfield'], makes: 'beer' },
};
export const LARDER = ['grain', 'flour', 'bread', 'meat', 'smoked', 'fish', 'fruit', 'cheese', 'hops', 'beer', 'plain'];
export { FIELDS, FOOD_TRADES };
const DULL = ['plain', 'grain', 'flour', 'fruit', 'fish', 'meat', 'bread', 'smoked', 'cheese']; // what is left outside first when the stores are full
const big = (pl) => pl.kind !== 'site' && (pl.kind !== 'village' || pl.owner === 'you'),
  HOPS = 200,
  DRAIN = 4; // no more than this share of a store goes into work in a day
export const rests = (k, season) => season === 3 && !!T[k]?.rest;
export const ration = (pl) => C.rations[pl.rations ?? 1] || C.rations[1];
export const eats = (pl) => C.eats * (big(pl) ? ration(pl).eats : 1) * (pl.thrift ?? 1); // thrift: inventions that waste less (realm.js)
const sum = (L) => {
  let n = 0;
  for (const k of EAT) n += L[k];
  return n;
};

// ---------------------------------------------------------------- the store and the larder say the same
// Old code, carts, armies, raids and gifts change store.food alone: what came is mixed stores, what went is taken from all alike.
export function even(pl) {
  if (pl.owner !== 'you' || !big(pl)) {
    if (pl.larder) {
      delete pl.larder;
      delete pl.ate;
      delete pl.halt;
    }
    return;
  }
  const S = pl.store;
  if (!pl.larder) {
    pl.larder = Object.fromEntries(LARDER.map((k) => [k, 0]));
    pl.ate = {};
    pl.halt = {};
    pl.planted ||= {};
    pl.rations ??= 1;
  }
  const L = pl.larder,
    had = sum(L);
  if (S.food === had) return;
  if (!Number.isFinite(S.food)) S.food = had;
  if (S.food > had) L.plain += S.food - had;
  else {
    const m = had > 0 ? Math.max(0, S.food) / had : 0;
    for (const k of EAT) L[k] *= m;
  }
  S.food = sum(L);
}
export function even_all(c) {
  for (const pl of c._list()) if (pl.larder || pl.owner === 'you') even(pl);
}

// Food leaves the stores for an army, a feast, a gift. good 0..1: by what it is and how many kinds there are.
export function take(c, pl, n) {
  if (!pl.larder) {
    const k = clamp(n, 0, pl.store.food);
    pl.store.food -= k;
    return { n: k, good: 0.5 };
  }
  even(pl);
  const L = pl.larder,
    had = pl.store.food,
    k = clamp(Number.isFinite(n) ? n : 0, 0, had);
  if (k <= 0) return { n: 0, good: worth(L) };
  const good = worth(L);
  for (const x of EAT) L[x] = Math.max(0, L[x] * (1 - k / had));
  pl.store.food = sum(L);
  return { n: k, good };
}
export function worth(L) {
  const n = sum(L);
  if (n <= 0) return 0;
  let g = 0,
    kinds = 0;
  for (const k of EAT) {
    g += (L[k] / n) * F[k].good;
    if (GOOD_KINDS.includes(k)) kinds += Math.min(1, L[k] / n / 0.08);
  }
  return clamp(g + 0.05 * Math.max(0, kinds - 1), 0, 1);
}

// ---------------------------------------------------------------- what the chains make in a day
// How far the fruit trees have grown, 0.1..1, on average. One that is only being thought of counts as grown.
export const grown = (c, pl, id, at = c.t) => clamp(0.1 + (0.9 * (at - (pl.planted?.[id] ?? at))) / (T.orchard.grow * C.day), 0.1, 1);
function trees(c, pl, s, at) {
  const ids = s.ids.orchard || [],
    n = s.n.orchard || 0;
  if (!n) return 1;
  let g = Math.max(0, n - ids.length);
  for (const id of ids) g += grown(c, pl, id, at);
  return g / n;
}

// j = who works where, out = how much gets done (a siege). Rates a day by kind, before anybody eats. Looks only.
export function kitchen(c, pl, s, j, season, L, R = null, at = c.t) {
  const u = (k) => (j[k] && s.n[k] ? (j[k].n / jobs_in(c, k)) * (s.good[k] / s.n[k]) : 0),
    hands = u,
    open = pl.siege ? 0 : 1;
  const work = (k, comes, lies) => Math.min(hands(k) * T[k].day, comes + lies * DRAIN);
  const d = { grain: 0, flour: 0, bread: 0, meat: 0, fish: 0, fruit: 0, cheese: 0, smoked: 0 },
    i = {
      farm: 0,
      mill: 0,
      bakery: 0,
      pasture: 0,
      milk: 0,
      hunter: 0,
      butcher: 0,
      fisher: 0,
      orchard: 0,
      dairy: 0,
      smokehouse: 0,
      hopfield: 0,
      brewery: 0,
    },
    o = { d, in: i, wood: 0, hops: 0, beer: 0, drink: 0, spoils: 0, made: 0 };
  i.farm = u('farm') * farm_day(c, season) * open;
  i.mill = work('mill', i.farm, L.grain);
  const flour = i.mill * (1 + milling(s)),
    bake = extra(s, 'bakery'),
    carve = extra(s, 'butcher');
  i.bakery = work('bakery', flour, L.flour);
  d.grain = i.farm - i.mill;
  d.flour = flour - i.bakery;
  d.bread = i.bakery * (1 + bake);
  i.pasture = u('pasture') * herd_day(c, season) * open;
  i.milk = u('pasture') * herd_day(c, season, true) * open;
  i.hunter = u('hunter') * T.hunter.season[season] * open;
  i.butcher = work('butcher', i.pasture + i.hunter, 0);
  i.fisher = u('fisher') * T.fisher.season[season] * (pl.blockade ? 0 : open);
  i.orchard = u('orchard') * T.orchard.season[season] * trees(c, pl, s, at) * open;
  i.dairy = work('dairy', i.milk, 0);
  d.meat = i.pasture + i.hunter + i.butcher * carve;
  d.fish = i.fisher;
  d.fruit = i.orchard;
  d.cheese = i.dairy * (1 + extra(s, 'dairy'));
  // half of what comes in fresh, and what lies longer than it should
  const fresh = L.meat + L.fish,
    spare = fresh > 0 ? (DRAIN * Math.max(0, fresh - (mouths(pl) + (pl.others?.mouths || 0)) * 0.25)) / fresh : 0,
    m0 = d.meat / 2 + L.meat * spare,
    f0 = d.fish / 2 + L.fish * spare;
  i.smokehouse = Math.min(hands('smokehouse') * T.smokehouse.day, m0 + f0, (Math.max(0, pl.store.wood) * DRAIN) / T.smokehouse.wood);
  if (i.smokehouse > 0) {
    const x = i.smokehouse / (m0 + f0);
    d.meat -= m0 * x;
    d.fish -= f0 * x;
    d.smoked = i.smokehouse;
    o.wood = i.smokehouse * T.smokehouse.wood;
  } else d.smoked = 0;
  i.hopfield = u('hopfield') * T.hopfield.season[season] * open;
  i.brewery = L.beer >= C.beer.cap ? 0 : work('brewery', i.hopfield, L.hops);
  o.hops = i.hopfield - i.brewery;
  const inn = j.tavern ? Math.min(pl.people, (j.tavern.n / j.tavern.max) * service(s, 'tavern')) : 0;
  o.drink = inn * C.beer.drinks;
  o.beer = i.brewery * extra(s, 'brewery', T.brewery.beer) - (L.beer > 0 || i.brewery > 0 ? o.drink : 0);
  o.decay = spoil(s) * part_of(pl);
  o.spoils = 0;
  for (const k of EAT) if (F[k].spoils) o.spoils += L[k] * F[k].spoils * o.decay;
  o.made = 0;
  for (const k in d) o.made += d[k];
  if (R) {
    const put = (text, n) => {
      if (n) (R.food ||= []).push({ text, n });
    };
    put('Farms', i.farm);
    put('Mills', i.mill * milling(s));
    put('Bakeries', i.bakery * bake);
    put('Pastures', i.pasture);
    put('Hunters', i.hunter);
    put('Butchers', i.butcher * carve);
    put('Fishing huts', i.fisher);
    put('Orchards', i.orchard);
    put('Dairies', d.cheese);
    put('Fresh food goes bad', -o.spoils);
    if (o.wood) (R.wood ||= []).push({ text: 'Fires in the smokehouse', n: -o.wood });
  }
  return o;
}

// The table: everybody takes some of everything that is there, more of what they like. Changes L; tells what was eaten.
function table(L, need) {
  const got = { bread: 0, meat: 0, fish: 0, fruit: 0, cheese: 0, smoked: 0, plain: 0, flour: 0, grain: 0 };
  let left = need;
  for (let turn = 0; turn < 9 && left > 1e-7; turn++) {
    let w = 0;
    for (const k of EAT) if (L[k] > 1e-9) w += F[k].like;
    if (!w) break;
    let ate = 0;
    for (const k of EAT)
      if (L[k] > 1e-9) {
        const x = Math.min(L[k], (left * F[k].like) / w);
        L[k] -= x;
        got[k] += x;
        ate += x;
      }
    left -= ate;
  }
  return got;
}
// d days of making, spoiling and eating, and the door shut when the stores are full. Changes L only.
function live(L, o, extra, need, d, cap) {
  const was = sum(L);
  for (const k of EAT) if (F[k].spoils) L[k] -= L[k] * Math.min(1, F[k].spoils * o.decay * d);
  for (const k in o.d) L[k] = Math.max(0, L[k] + o.d[k] * d);
  L.plain += extra * d;
  L.hops = clamp(L.hops + o.hops * d, 0, HOPS);
  L.beer = Math.max(0, L.beer + o.beer * d);
  const got = table(L, need * d);
  let over = sum(L) - Math.max(was, cap);
  if (over > 0)
    for (const k of DULL) {
      const x = Math.min(over, L[k]);
      L[k] -= x;
      over -= x;
      if (over <= 0) break;
    }
  return got;
}

// ---------------------------------------------------------------- one turn of a city you hold; o = what flows() said
export function food_step(c, pl, s, o, d) {
  const L = pl.larder,
    need = o.eat,
    k = o.kitchen;
  for (const id of s.ids.orchard || []) pl.planted[id] ??= c.t;
  const got = live(L, k, o.forage + (o.fresh || 0), need, d, pl.cap.food);
  pl.store.food = sum(L);
  if (d > 0 && need > 0) {
    const all = Object.values(got).reduce((a, b) => a + b, 0) || 1,
      m = Math.min(1, d * 3);
    for (const x of GOOD_KINDS) {
      const v = (pl.ate[x] || 0) + ((got[x] || 0) / all - (pl.ate[x] || 0)) * m;
      if (v > 0.002) pl.ate[x] = Math.round(v * 1e4) / 1e4;
      else delete pl.ate[x];
    }
  }
  pl.halt = halts(c, pl, s, o);
}

// ---------------------------------------------------------------- the mood of the table
export const kinds = (pl) => GOOD_KINDS.filter((k) => (pl.ate?.[k] || 0) >= 0.05).sort((a, b) => pl.ate[b] - pl.ate[a]);
export function table_mood(pl, ate = pl.ate) {
  let n = 0;
  for (const k of GOOD_KINDS) n += Math.min(1, (ate?.[k] || 0) / 0.08);
  const i = Math.floor(n),
    V = C.variety;
  return i >= V.length - 1 ? V.at(-1) : V[i] + (V[i + 1] - V[i]) * (n - i);
}
export const WORD = { bread: 'bread', meat: 'meat', fish: 'fish', fruit: 'fruit', cheese: 'cheese', smoked: 'smoked food' };
export const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));

// ---------------------------------------------------------------- the year ahead
// Days from now, half a day at a time. Gives the store after each day, and all that was made and not lost.
export function ahead(c, pl, s, days) {
  const g = ahead_steps(c, pl, s, days);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}
// the same, a few places at a time: with a hundred cities the year ahead is 50 ms of work
export function* ahead_steps(c, pl, s = stands(c, pl), days = 12) {
  const t = c.t / C.day + C.start_hour / 24,
    out = [];
  const L = { ...pl.larder };
  let made = 0;
  // all who eat from the same stores, each with its own work. What a village sends by cart counts as it is made.
  const all = [];
  for (const q of [...(joined(c, pl) ? linked(c).filter((q) => q.kind !== 'site' && q.id !== pl.id) : []), pl]) {
    const w = q === pl ? s : stands(c, q);
    all.push({
      q,
      s: w,
      own: q.kind === 'village' ? halves(q, w)[1] : w,
      eat: mouths(q) * eats(q),
      F: [0, 1, 2, 3].map((S) => flows(c, q, w, null, S)),
    });
    if (all.length % 8 === 0) yield;
  }
  let n = 0;
  for (let i = 1; i <= days; i++) {
    const S = Math.floor(Math.floor(t + i - 0.5) / C.season) % 4,
      had = sum(L);
    for (let h = 0; h < 2; h++)
      for (const x of all) {
        const o = x.F[S],
          more = (S < 3 ? o.forage : 0) + (o.yard?.food || 0),
          k = kitchen(c, x.q, o.s || x.own, o.seen, S, L, null, c.t + (i - 1 + h / 2) * C.day);
        for (const g of ['grain', 'flour']) if (k.d[g] < 0) k.d[g] = Math.max(k.d[g], -L[g] * 2);
        made += (k.made - k.spoils + more) / 2;
        live(L, k, more, x.eat, 0.5, 1e9);
        if (++n % 400 === 0) yield;
      }
    const cap = Math.max(had, pl.cap.food || 0),
      now = sum(L);
    if (now > cap) for (const k of EAT) L[k] *= cap / now;
    out.push({ day: i, season: S, left: sum(L) });
  }
  return { days: out, made: made / days };
}

// ---------------------------------------------------------------- why a building stands still
const NAME = (k) => Defs.HOUSE[k].name.toLowerCase();
export function halts(c, pl, s, o) {
  const H = {},
    j = o.seen,
    i = o.kitchen.in,
    season = c.season,
    L = pl.larder,
    m = s.n,
    full = pl.store.food >= pl.cap.food - 1 && o.f.food > 0;
  if (!j) return H;
  const all = (k, why, need, show) => {
      for (const id of s.ids[k] || []) H[id] ||= { why, need, ...(show && { show }) };
    },
    build = (b) => ({ build: b });
  for (const k in s.ids) {
    // nobody works there
    const t = T[k];
    if (!t || rests(k, season)) continue;
    const ids = s.ids[k],
      at = pl.want[k],
      some = at !== undefined && at < m[k] * jobs_in(c, k);
    let n = (j[k]?.n || 0) - (m[k] - ids.length - (pl.kind === 'village' ? Math.min(m[k], pl.old?.[k] || 0) : 0)) * jobs_in(c, k); // the old fields of a village have hands of their own
    for (const id of ids) {
      if (n <= 0)
        H[id] =
          some || o.idle > 0
            ? {
                why: some ? `No workers: you set ${t.name.toLowerCase()} to ${at}` : 'No hands',
                need: 'Send people here',
                show: { place: 1 },
              }
            : {
                why: 'No hands: everybody has other work',
                need: pl.people < (pl.room || 0) - 1 ? 'Send people here. Homes stand empty, so more will come' : 'Send people here, or build homes for more',
                show: { place: 1 },
              };
      n -= jobs_in(c, k);
    }
  }
  if (!pl.siege) {
    if (m.mill && season < 3 && i.mill < 0.5)
      all('mill', 'No grain to grind', m.farm ? 'Farmers must work: press plus for them' : 'Build a farm', m.farm ? { place: 1 } : build('farm'));
    if (m.bakery && i.bakery < 0.5) {
      const w = m.mill && m.farm && season === 3;
      all(
        'bakery',
        'No flour to bake',
        !m.mill
          ? 'Build a mill: it grinds grain into flour'
          : !m.farm
            ? 'Build a farm: it grows grain for flour'
            : w
              ? 'Mills rest in winter. More farms stock up grain before winter'
              : 'Millers and farmers must work: press plus for them',
        !m.mill ? build('mill') : !m.farm || w ? build('farm') : { place: 1 },
      );
    }
    if (m.butcher && i.pasture + i.hunter < 0.5)
      all(
        'butcher',
        'No animals and no game come in',
        m.pasture || m.hunter ? 'Herders or hunters must work: press plus for them' : "Build a pasture or a hunter's hut",
        m.pasture || m.hunter ? { place: 1 } : build('pasture'),
      );
    if (m.dairy && i.milk < 0.5)
      all(
        'dairy',
        'No milk comes in',
        m.pasture ? 'Herders must work: press plus for them' : 'Build a pasture',
        m.pasture ? { place: 1 } : build('pasture'),
      );
    if (m.smokehouse && i.smokehouse < 0.5) {
      const wood = pl.store.wood < 1;
      all(
        'smokehouse',
        wood ? 'No wood for the fire' : 'No fresh meat or fish to smoke',
        wood ? 'Build a woodcutter' : "Build a pasture, a hunter's hut or a fishing hut",
        build(wood ? 'woodcutter' : 'pasture'),
      );
    }
    if (m.brewery && i.brewery < 0.05)
      L.beer >= C.beer.cap
        ? all(
            'brewery',
            'The cellars are full of beer',
            m.tavern ? 'Nothing is wrong. It goes on when some is drunk' : 'Build a tavern: people drink it there',
            m.tavern ? null : build('tavern'),
          )
        : all(
            'brewery',
            'No hops to brew',
            m.hopfield ? 'Hops grow in summer and autumn. One more field fills the storehouse' : 'Build a hop field',
            build('hopfield'),
          );
    if (full)
      for (const k of FOOD_TRADES)
        if (s.ids[k]) H[s.ids[k][0]] ||= { why: 'The food store is full: extra is wasted', need: 'Build a granary', show: build('granary') };
  }
  for (const k of ['fisher', 'hunter'])
    for (const id of s.ids[k] || [])
      if ((pl.yields[id] ?? 1) < 0.15)
        H[id] =
          k === 'fisher'
            ? { why: 'No water near it anymore', need: 'Dig a pond beside it with Moat, under Ground', show: { tab: 'ground' } }
            : { why: 'The woods near it are gone', need: 'Build another where trees are thick', show: build('hunter') };
  for (const [k, g] of [
    ['woodcutter', 'wood'],
    ['quarry', 'stone'],
    ['mine', 'iron'],
  ])
    if (s.ids[k] && pl.store[g] >= pl.cap.goods - 1 && o.f[g] > 0)
      H[s.ids[k][0]] ||= {
        why: `The storehouse of ${g} is full: more is lost`,
        need: 'Build a storehouse, or move these workers using the minus button',
        show: build('storehouse'),
      };
  return H;
}
// the reason of one building; also those that wear no sign: winter, and the others behind one sign of a full store
export function halt_of(c, pl, q) {
  const H = pl.halt || {},
    k = q.sub;
  if (H[q.id]) return H[q.id];
  if (rests(k, c.season))
    return {
      why: 'It rests in winter',
      need: k === 'mill' ? 'Its millers do other work and come back in spring' : 'Nothing grows. Its people do other work and come back in spring',
      rest: true,
    };
  const s = stands(c, pl),
    first = s.ids[k]?.[0],
    x = H[first] || (FOOD_TRADES.includes(k) ? Object.values(H).find((h) => /^The food store/.test(h.why)) : null);
  return x && / full/.test(x.why) ? x : null;
}

// ---------------------------------------------------------------- for the picture: which building feeds which
// [{from: id, to: id, good, share 0..1}]. good is a word of the larder, or 'milk'. Not saved; asked for as often as you like.
const LINKS = [
  ['farm', 'mill', 'grain'],
  ['mill', 'bakery', 'flour'],
  ['pasture', 'butcher', 'meat'],
  ['hunter', 'butcher', 'meat'],
  ['pasture', 'dairy', 'milk'],
  ['butcher', 'smokehouse', 'meat'],
  ['fisher', 'smokehouse', 'fish'],
  ['hopfield', 'brewery', 'hops'],
  ['brewery', 'tavern', 'beer'],
  ['bakery', 'granary', 'bread'],
  ['smokehouse', 'granary', 'smoked'],
  ['dairy', 'granary', 'cheese'],
  ['orchard', 'granary', 'fruit'],
];
export function flows_seen(c, pl) {
  const M = (c._seen_flows ||= new Map()),
    key = `${c.land.plan_rev}/${Math.floor(c.n / 100)}/${pl.owner}`,
    o = M.get(pl.id);
  if (o?.key === key) return o.list;
  const list = [];
  if (pl.owner === 'you' && big(pl) && pl.larder && !pl.siege) {
    const s = stands(c, pl),
      f = flows(c, pl, s),
      P = c.land.pieces,
      i = f.kitchen.in,
      H = pl.halt || {},
      busy = (id) => !H[id] || / full/.test(H[id].why);
    for (const [a, b, good] of LINKS) {
      const A = (s.ids[a] || []).filter(busy),
        B = (s.ids[b] || []).filter((id) => b === 'granary' || busy(id)),
        n = good === 'milk' ? i.milk : i[a];
      if (!A.length || !B.length || !(n > 0.05)) continue;
      const load = new Map(B.map((id) => [id, 0])),
        share = clamp(n / A.length / (T[a].day || Math.max(...(T[a].season || [20]))), 0.1, 1);
      for (const id of A) {
        const p = P.get(id)?.p;
        if (!p) continue;
        let best = 0,
          v = 1e9;
        for (const to of B) {
          const q = P.get(to).p,
            w = Math.hypot(q.x - p.x, q.y - p.y) + load.get(to) * 8;
          if (w < v) {
            v = w;
            best = to;
          }
        }
        load.set(best, load.get(best) + 1);
        list.push({ from: id, to: best, good, share: Math.round(share * 100) / 100 });
      }
    }
  }
  M.set(pl.id, { key, list });
  return list;
}

// ---------------------------------------------------------------- what to build next, for hints and the test players
// diet: 'grain' farms, mills, bakeries. 'herds' pastures, butchers, dairies. 'wild' woods, water, orchards. 'mixed' some of each. 'farms' nothing but farms.
export const DIETS = ['grain', 'herds', 'wild', 'mixed', 'farms'];
export function yearly(m) {
  // meals a day over a year from what stands, all hands at work
  const raw = (m.farm || 0) * 21,
    g = Math.min(raw, (m.mill || 0) * 84) * T.mill.more,
    b = Math.min((raw + g) * 0.75, (m.bakery || 0) * T.bakery.day) * (m.mill ? T.bakery.more : 0),
    a = (m.pasture || 0) * 8.75 + (m.hunter || 0) * 9;
  return (
    raw +
    g +
    b +
    a +
    Math.min(a, (m.butcher || 0) * T.butcher.day) * T.butcher.more +
    (m.fisher || 0) * 14 +
    (m.orchard || 0) * 7 +
    Math.min((m.pasture || 0) * 5.5, (m.dairy || 0) * T.dairy.day) * 1.5
  );
}
export function food_needs(c, pl, s, diet = 'mixed') {
  const m = s.n,
    n = (k) => m[k] || 0,
    mouths = (pl.people + count(pl.garrison) + (pl.id === seat_id(c) ? c.away() * 0.6 : 0)) * ration(pl).eats,
    first = [],
    later = [],
    put = (k, yes) => {
      if (yes) later.push(k);
    },
    herds = n('pasture'),
    game = herds + n('hunter');
  if (yearly(s.work || m) < mouths * 1.1) {
    if (diet === 'herds') first.push(n('farm') < 3 || herds > n('farm') * 1.5 ? 'farm' : 'pasture');
    else if (diet === 'wild') first.push(n('farm') < 3 ? 'farm' : n('hunter') < 4 ? 'hunter' : n('orchard') < n('farm') ? 'orchard' : 'farm');
    else if (diet === 'mixed')
      first.push(
        n('farm') < 4 || n('farm') < herds * 3 + n('hunter') + n('orchard')
          ? 'farm'
          : n('hunter') < 2
            ? 'hunter'
            : herds <= n('orchard') * 2
              ? 'pasture'
              : 'orchard',
      );
    if (first[0] !== 'farm') first.push('farm');
  }
  if (diet === 'farms') return { first, later };
  put('mill', n('farm') > 2 && n('farm') > n('mill') * 4);
  put('butcher', game > n('butcher') * 5 + 1);
  put('dairy', herds > n('dairy') * 5 + 1);
  put('bakery', n('mill') > 0 && n('farm') * 29 > n('bakery') * 120 + 60 && diet !== 'herds' && diet !== 'wild');
  put('smokehouse', game + n('fisher') > 2 && !n('smokehouse'));
  if (n('tavern') && pl.people > 140 && pl.store.wood > 150 && yearly(m) > mouths) {
    put('hopfield', !n('hopfield'));
    put('brewery', n('hopfield') && !n('brewery'));
  }
  return { first, later };
}
