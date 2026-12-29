// Special foods, comforts and key goods of the full game (docs/full/world.md 3). Tables: goods_table.js, lands.js.
// Foods and comforts are loads a day, never a stock: sources bring them, people use them, what is short is cover below 1.
// Key goods lie in c.vault.keys (yours) and lord.keys (theirs). A deposit works once it is found, its age has come and a works stands there.
// Each place counts what it brings in its own turn (tally in realm.js, called by share_out) and keeps it in pl.made. key_step adds all up every 10 s
// into c.vault.sum. Both are saved as they stand, so every sum here may be a little old, and is as old after a load.
// c.vault.sum = { all: running totals (realm.js), goods: {id: {n, by: {own|king id: n}}}, city: people in cities, keys: {id: {got, use}} a day,
//   used: {id: n since the last turn}, run: {maker: 0..1}, world: {id: {need, got, top}}, sold: {free city: loads sold lately}, sign: when the next deposit may show }
import { danger_price } from './leaf.js';
import { Defs } from './defs.js';
import { ERA, AGE_LEN, cost_of_age } from './eras.js';
import { REGIONS, region_by_id, draw_deposits } from './lands.js';
import { KEYS, KEY_GOODS, GOODS_OF_AGE, FOODS, COMFORTS, MAKERS } from './goods_table.js';
import { place } from './atlas.js';
import { kingdom_of, perk } from './power/kingdoms.js';
import { rel, may_trade, cut_off, sold } from './power/relations.js';
import { known_place } from './fog.js';
import { fx, opened } from './ages.js';
import { on_slot, power_event } from './slots.js';
import { add_news } from './news.js';
import { list } from './food.js';
import { LOADS, ground_of, calm, guard } from './realm.js';

const DAY = Defs.CITY.day,
  BASIC = new Set(['food', 'wood', 'stone', 'iron', 'gold']),
  SERVES = 60, // people one load a day is enough for
  ROOM = 150, // of each key good, and as much again for each depot
  DIG = 10, // a day from a deposit of 1
  HALF = 0.5, // no dry spell is worse than this
  SIGN = 40, // seconds between two signs of new deposits
  SELLS = 4, // a day from a free city
  DEAL = { lot: 30, most: 120, k: 2, step: 60 }, // the dealer from abroad: so much at once, at twice the price, and so many more sold double that again. He forgets a lot in a day
  BEST = 5, // so many kinds count for the mood
  FOOD_MOOD = 2,
  GOOD_MOOD = 1.8,
  MISSED = 4;
const no = (why) => ({ ok: false, why });
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const plus = (o, k, n) => (o[k] = (o[k] || 0) + n);
const age_of = (c, owner = 'you') => (c.age_of ? c.age_of(owner) : (owner === 'you' ? c.you : c.lords.get(owner))?.tech?.age) || 1;
const fx_k = (c, key, owner) => 1 + (fx(c, key, owner) || 0) / 100;
export const name_of = (id) => (KEYS[id] || COMFORTS[id] || FOODS[id])?.name || id[0].toUpperCase() + id.slice(1);
const low = (id) => name_of(id).toLowerCase();
const city = (pl) => pl.kind !== 'village' && pl.kind !== 'site';
const sums = (c) => {
  const S = c.vault.sum;
  for (const k of ['goods', 'keys', 'used', 'run', 'world', 'sold']) S[k] ||= {};
  return S;
};
const METALS = new Set(['copper', 'steel', 'aluminium', 'titanium']),
  ore = (c, owner, k) => (METALS.has(k) ? perk(c, owner, 'metal') : 1);
const stock = (c, owner) => (owner === 'you' ? (c.vault.keys ||= {}) : (c.lords.get(owner).keys ||= {}));
export const goods_of_age = (age) => GOODS_OF_AGE[clamp(age | 0, 1, 7)];
export const key_room = (c, owner = 'you') => ROOM * (1 + (owner === 'you' ? c.vault.sum?.depots || 0 : 1));

// ---------------------------------------------------------------- foods and comforts
// Loads a day another king has, by what he holds: {id: n}. No list is kept of it.
function market_of(c, owner) {
  const o = {};
  for (const pl of c._list())
    if (pl.owner === owner) {
      const R = REGIONS[ground_of(c, pl)],
        k = calm(pl);
      if (pl.kind === 'site') COMFORTS[pl.good] && plus(o, pl.good, LOADS.site * guard(pl) * k);
      else {
        plus(o, R.foods[0], (pl.kind === 'village' ? LOADS.village : LOADS.garden) * k);
        if (pl.kind !== 'village') {
          plus(o, R.foods[1], LOADS.garden * k);
          if (COMFORTS[R.goods[1]].from === 'workshop') plus(o, R.goods[1], LOADS.workshop * k);
        }
      }
    }
  const a = age_of(c, owner);
  for (const id in COMFORTS) if (COMFORTS[id].from === 'works' && COMFORTS[id].age < a) o[id] = LOADS.block;
  return o;
}
// Ids of the special foods and comforts that stand on the market of a realm.
export function goods_known(c, owner = 'you') {
  const o = owner === 'you' ? c.vault?.sum?.goods || {} : market_of(c, owner);
  return Object.keys(o).filter((k) => (owner === 'you' ? o[k].n : o[k]) > 0);
}
const partner = (c, id) => {
  const r = rel(c, 'you', id);
  return !!r?.met && (r.pact?.trade || 0) > c.t; // a pact holds until its time
};
const is_modern = (id) => COMFORTS[id]?.from === 'works';
// The comfort people expect now: that of your age, once half of the age is over.
export function missed(c) {
  const a = age_of(c),
    id = Object.keys(COMFORTS).find((k) => is_modern(k) && COMFORTS[k].age === a),
    t0 = c.play?.arc?.age_t?.[a - 1];
  return id && t0 !== undefined && c.t > t0 + AGE_LEN / 2 ? id : '';
}
// Every special food and comfort in your cities or kept from them by a closed gate, best first:
// [{ id, name, kind: 'food'|'good', loads, cover 0..1, mood, from: [{who: 'you' or a king, name, n}], shut: name of the king who keeps it back, or '' }]
export function comforts_of(c) {
  const S = c.vault?.sum;
  if (!S?.goods) return [];
  const all = Math.max(1, S.city || 0),
    rows = [];
  for (const id in S.goods) {
    const g = S.goods[id],
      food = !!FOODS[id],
      cover = Math.min(1, (g.n * SERVES) / all);
    rows.push({
      id,
      name: name_of(id),
      kind: food ? 'food' : 'good',
      loads: g.n,
      cover,
      mood: cover * (food ? FOOD_MOOD : GOOD_MOOD * (is_modern(id) ? 2 : 1)),
      from: Object.keys(g.by).map((who) => ({
        who: who === 'own' ? 'you' : who,
        name: who === 'own' ? 'your own' : kingdom_of(c, who).name,
        n: g.by[who],
      })),
      shut: g.shut ? kingdom_of(c, g.shut).name : '',
    });
  }
  return rows.sort((a, b) => b.mood - a.mood || (a.id < b.id ? -1 : 1));
}
// The part of mood_of() that belongs here, for world_mood in worldsum.js: [{text, n}].
export function goods_mood(c, pl) {
  if (!c.full || pl.owner !== 'you' || !city(pl) || pl.siege) return [];
  const all = comforts_of(c),
    out = [];
  const row = (kind, words) => {
    const L = all.filter((x) => x.kind === kind && x.cover > 0.05).slice(0, BEST);
    if (!L.length) return;
    // what comes from one king alone says so: he can stop it
    const say = (x) => x.name.toLowerCase() + (x.from.length === 1 && x.from[0].who !== 'you' ? ` from ${x.from[0].name}` : '');
    out.push({ text: `${words}: ${list(L.map(say))}`, n: L.reduce((n, x) => n + x.mood, 0) });
  };
  row('food', 'Treats on the table');
  row('good', 'In the shops');
  const id = missed(c),
    x = id && all.find((y) => y.id === id);
  if (id) out.push({ text: `Not enough ${low(id)} in the shops`, n: -MISSED * (1 - (x?.cover || 0)) });
  return out.filter((r) => Math.abs(r.n) >= 0.05);
}
// The part of flows() that belongs here, for world_flow: what the makers of key goods take of wood and iron.
export function goods_flow(c, pl, x, R = null, note = () => {}) {
  const f = {};
  if (!c.full || !pl.made) return f;
  const run = c.vault.sum?.run || {};
  for (const id in pl.made.work)
    for (const g in MAKERS[id].in || {})
      if (BASIC.has(g)) {
        const n = pl.made.work[id] * MAKERS[id].in[g] * (run[id] ?? 1);
        plus(f, g, -n);
        note(R, g, MAKERS[id].name, -n);
      }
  return f;
}

// ---------------------------------------------------------------- key goods: may I, take, what does it cost
const bill = (what, n) => (typeof what === 'string' ? { [what]: n } : what || {});
const less = (c, owner) => Math.max(0.1, fx_k(c, 'price.keys_use', owner));
const has = (c, k, owner) =>
  BASIC.has(k)
    ? owner === 'you'
      ? c.vault.store[k]
      : k === 'gold'
        ? c.lords.get(owner)?.gold || 0
        : Infinity
    : c.lords.get(owner) || owner === 'you'
      ? stock(c, owner)[k] || 0
      : 0;
// what: 'coal' with n, or a whole bill {steel: 18, oil: 8}. Basic goods in it are looked at too. part = how well it would run without the rest, never below half.
// -> { ok, why, part, rows: [{key, name, need, have, day}] }
export function need_key(c, what, n = 1, owner = 'you') {
  const B = bill(what, n),
    m = less(c, owner),
    rows = [];
  let ok = true,
    part = 1,
    why = '';
  for (const k in B) {
    if (!k || !(B[k] > 0)) continue;
    const need = BASIC.has(k) ? B[k] : B[k] * m,
      have = has(c, k, owner);
    rows.push({ key: k, name: name_of(k), need, have, day: (owner === 'you' && c.vault.sum?.keys?.[k]?.got) || 0 });
    const cut = c.full && !BASIC.has(k) ? cut_off(c, owner, k) : ''; // a trade he lived on was stopped (relations.js)
    if (cut) {
      ok = false;
      part = HALF;
      why ||= cut;
    } else if (have + 1e-9 < need) {
      ok = false;
      part = Math.min(part, Math.max(HALF, have / need));
      why ||= `Not enough ${low(k)}: it takes ${Math.ceil(need).toLocaleString('en-US')} and you have ${Math.floor(have).toLocaleString('en-US')}.`;
    }
  }
  return { ok, why, part, rows };
}
// Takes all of it or nothing.
export function take_key(c, what, n = 1, owner = 'you') {
  if (!need_key(c, what, n, owner).ok) return false;
  const B = bill(what, n),
    m = less(c, owner);
  for (const k in B) {
    if (!k || !(B[k] > 0)) continue;
    if (BASIC.has(k)) {
      if (owner === 'you') c.vault.store[k] -= B[k];
      else if (k === 'gold') c.lords.get(owner).gold -= B[k];
    } else {
      stock(c, owner)[k] = Math.max(0, stock(c, owner)[k] - B[k] * m);
      if (owner === 'you') plus(sums(c).used, k, B[k] * m);
    }
  }
  return true;
}
// For what runs all the time (ships, rails, robots): takes what a while needs and says how well it runs, 1 to 0.5, and why.
export function burn_key(c, key, n, owner = 'you') {
  const need = n * less(c, owner),
    K = stock(c, owner),
    got = Math.min(need, K[key] || 0);
  K[key] = (K[key] || 0) - got;
  if (owner === 'you') plus(sums(c).used, key, need);
  const part = need > 0 ? Math.max(HALF, got / need) : 1;
  return { part, why: part < 1 ? dry(c, key) : '' };
}
// 'No coal: 6 of 14 a day', or '' while there is some.
export function dry(c, key) {
  const s = c.vault.sum?.keys?.[key];
  return !s || (c.vault.keys[key] || 0) > 0.5 || s.use <= s.got + 0.05 ? '' : `No ${low(key)}: ${Math.round(s.got)} of ${Math.ceil(s.use)} a day`;
}
// How well a kind of building that burns or turns key goods runs now, 0..1 (power plants never below half).
export const run_of = (c, id) => c.vault.sum?.run?.[id] ?? 1;
// Gold for one, bought by owner. seller: a king with a toll asks more.
// The market of the world for one key good as the land is now: how much is wanted, how much is dug, who holds most of it. Asked afresh, so that a button and the
// order behind it never go by different numbers.
function world_of(c, key) {
  if (!KEYS[key] || !c.lords) return null;
  if (!c.deposits?.length) c.deposits = draw_deposits(c.seed || 1);
  const realms = ['you', ...[...c.lords.values()].filter((l) => l.alive !== false).map((l) => l.id)],
    n = realms.filter((id) => age_of(c, id) >= KEYS[key].age).length,
    held = {};
  if (!n) return null;
  let all = 0,
    dug = 0;
  for (const x of c.deposits) {
    if (x.key !== key) continue;
    all++;
    const pl = lies(c, x),
      who = pl?.owner;
    if (!who || !realms.includes(who) || KEYS[key].age > age_of(c, who) || !knows(c, x, pl, who)) continue;
    plus(held, who, 1);
    if (pl.works >= 1 || (key === 'deuterium' && who === 'you' && pl.made?.well)) dug += digs(c, x, pl, who);
  }
  return { need: n * 6, got: dug + 2 * n + 4 * SELLS, top: Object.keys(held).find((id) => held[id] / all >= 0.6) || '' };
}
const digs = (c, x, pl, who) => DIG * x.rich * guard(pl) * calm(pl) * perk(c, who, 'mine') * ore(c, who, x.key);
export function price_key(c, key, owner = 'you', seller = '') {
  const w = c.vault && world_of(c, key),
    ratio = w ? Math.min(3, w.need / Math.max(1, w.got)) : 1,
    corner = w?.top && w.top !== owner ? 2 : 1, // somebody else holds most of it
    toll = seller ? may_trade(c, owner, seller, key).toll || 0 : 0;
  return (
    3 *
    cost_of_age(age_of(c, owner)) *
    (1 + ratio) *
    corner *
    Math.max(0.2, fx_k(c, 'price.keys', owner)) *
    (1 + toll / 100) *
    (owner === 'you' ? danger_price(c) : 1)
  );
}
const is_key = (c, k) => (Object.hasOwn(KEYS, k) ? KEYS[k].age <= age_of(c) : KEY_GOODS[age_of(c)].includes(k));
// Who sells it to you now, the cheapest first: [{ id, name, king, n, price }]
// n: so many are wanted. Only the dealer brings that many, and the more, the dearer each
export function sellers(c, key, n = DEAL.lot) {
  const out = [];
  if (!is_key(c, key)) return out;
  for (const r in REGIONS) {
    const pl = place(c, REGIONS[r].free);
    if (!pl || pl.owner || pl.siege || (pl.feel || 0) < -20 || !known_place(c, pl.id)) continue;
    const n = Math.floor(SELLS - (c.vault.sum.sold?.[pl.id] || 0) + 1e-6);
    if (n > 0) out.push({ id: pl.id, name: pl.name, king: '', n, price: price_key(c, key) });
  }
  for (const l of c.lords.values()) {
    if (l.alive === false || !partner(c, l.id) || !may_trade(c, 'you', l.id, key).ok) continue;
    const n = Math.floor(((l.keys?.[key] || 0) - 20) / 2);
    if (n > 0) out.push({ id: l.id, name: kingdom_of(c, l.id).name, king: l.id, n, price: price_key(c, key, 'you', l.id) });
  }
  // somebody always sells real amounts, dear, and dearer the more you take: what idle gold is good for
  if (KEYS[key]) {
    const gone = c.vault.sum.sold?.['dealer:' + key] || 0,
      lot = clamp(Math.floor(n) || 0, DEAL.lot, DEAL.most);
    out.push({
      id: 'dealer',
      name: 'Vanto the dealer',
      king: '',
      dealer: true,
      n: lot,
      price: price_key(c, key) * DEAL.k * (1 + (gone + Math.max(0, lot - DEAL.lot) / 2) / DEAL.step),
    });
  }
  return out.sort((a, b) => a.price - b.price || b.n - a.n);
}

// n of it from all who sell, the cheapest first: [{ s: seller, n, gold }]. Fewer when they have no more
export function buy_split(c, key, n) {
  const out = [];
  let left = Math.floor(n) || 0;
  for (const q of sellers(c, key, left)) {
    if (left < 1) break;
    const s = q.dealer ? sellers(c, key, left).find((x) => x.dealer) : q, // his price goes by what is left for him
      m = Math.min(left, s.n);
    out.push({ s, n: m, gold: Math.ceil(s.price * m) });
    left -= m;
  }
  return out;
}
// The most of it one order can bring now, up to `want`: what is sold, what there is room for, what the chest pays
export function key_most(c, key, want) {
  const L = (n) => buy_split(c, key, n),
    sum = (n, f) => L(n).reduce((a, x) => a + x[f], 0);
  let lo = 0,
    hi = Math.max(0, Math.floor(Math.min(want, key_room(c) - (c.vault.keys[key] || 0))));
  hi = sum(hi, 'n');
  while (lo < hi) {
    const m = Math.ceil((lo + hi) / 2);
    if (sum(m, 'gold') <= c.vault.store.gold) lo = m;
    else hi = m - 1;
  }
  return lo;
}

// ---------------------------------------------------------------- deposits
const lies = (c, d) => place(c, d.place);
const knows = (c, d, pl, owner) => (owner === 'you' ? d.found : pl.owner === owner || region_by_id[d.place] === owner);
// The deposits a realm knows of: [{ key, place: the place itself, rich, works }]
export const deposits_of = (c, owner = 'you') =>
  (c.deposits || [])
    .map((d) => ({ d, pl: lies(c, d) }))
    .filter(({ d, pl }) => pl && KEYS[d.key].age <= age_of(c, owner) && knows(c, d, pl, owner))
    .map(({ d, pl }) => ({ key: d.key, place: pl, rich: d.rich, works: pl.works || 0 }));
export const dig_cost = (c, owner = 'you') => {
  const e = age_of(c, owner) - 1;
  return { stone: Math.round(60 * ERA.mat[e]), wood: Math.round(80 * ERA.mat[e]), gold: Math.round(40 * ERA.cost[e]) };
};
// One deposit after another shows, the nearest first. What lies in unknown land waits for eyes.
function look_for(c) {
  const S = sums(c);
  if (c.t < (S.sign || 0)) return;
  const h = c.places.get(c.play?.seat || 'home') || c.places.get('home'),
    a = age_of(c);
  let best = null,
    near = Infinity;
  for (const d of c.deposits) {
    if (d.found || KEYS[d.key].age > a) continue;
    const pl = lies(c, d);
    if (!pl || !(pl.owner === 'you' || known_place(c, pl.id))) continue;
    const m = h ? Math.hypot(pl.p.x - h.p.x, pl.p.y - h.p.y) : 0;
    if (m < near) [best, near] = [{ d, pl }, m];
  }
  if (!best) return;
  const { d, pl } = best;
  d.found = true;
  (pl.deposit ||= []).push({ key: d.key, rich: d.rich });
  S.sign = c.t + SIGN;
  const who =
    pl.owner === 'you'
      ? 'It is yours: build a plant there.'
      : pl.owner
        ? `It belongs to ${kingdom_of(c, pl.owner).name || 'somebody else'}.`
        : 'It belongs to nobody yet.';
  c.tell('deposit', `${name_of(d.key)} found at ${pl.name}. ${who}`, pl.p, 'good', 1);
  power_event(c, { kind: 'found', by: 'you', place: pl.id, x: d.key });
}

// ---------------------------------------------------------------- every 10 seconds: all of it together
const wants = (c, owner) => {
  // the comforts a great project is waiting for
  const p = c.projects?.[owner];
  return p && !p.done && (p.p ?? 0) < 1 ? KEY_GOODS[age_of(c, owner)].filter((k) => COMFORTS[k]) : [];
};
export function key_step(c, dt = 10) {
  if (!c.full || !c.vault) return;
  const S = sums(c),
    V = (c.vault.keys ||= {}),
    d = dt / DAY,
    got = {}, // yours, a day
    work = {},
    mine = {}, // loads of your own
    kings = {};
  if (!c.deposits?.length) c.deposits = draw_deposits(c.seed || 1);
  for (const l of c.lords.values()) if (l.alive !== false) kings[l.id] = { got: {} };
  let depots = 0,
    people = 0,
    company = 0;
  for (const pl of c._list()) {
    if (pl.owner !== 'you') continue;
    if (city(pl)) people += pl.people;
    const o = pl.made;
    if (!o || pl.siege) continue;
    depots += o.depots;
    company += o.company || 0;
    for (const k in o.loads) plus(mine, k, o.loads[k]);
    for (const k in o.work) plus(work, k, o.work[k]);
  }
  S.depots = depots;
  S.city = Math.round(people);

  // deposits
  for (const x of c.deposits) {
    const pl = lies(c, x),
      K = KEYS[x.key],
      who = pl?.owner;
    if (!who || (who !== 'you' && !kings[who]) || K.age > age_of(c, who) || !knows(c, x, pl, who)) continue;
    if (who !== 'you' && !pl.works && !pl.siege) {
      // a king digs as soon as he can pay for it
      const l = c.lords.get(who),
        g = dig_cost(c, who).gold;
      if (l.gold >= g * 2) {
        l.gold -= g;
        pl.works = 0.01;
      }
    }
    const well = x.key === 'deuterium' && who === 'you' ? pl.made?.well || 0 : 0;
    if (!(pl.works >= 1) && !well) continue;
    const n = digs(c, x, pl, who);
    plus(who === 'you' ? got : kings[who].got, x.key, n);
  }
  for (const pl of c._list()) if (pl.works > 0 && pl.works < 1 && !pl.siege) dig_on(c, pl, d);

  // painted works districts
  let comfort = 0;
  for (const D of c.districts || []) {
    if (D.kind !== 'works') continue;
    const pl = c.places.get(D.place);
    if (!pl || pl.owner !== 'you' || pl.siege) continue;
    let full = 0;
    if (D.makes === 'comfort') D.fill.forEach((f, i) => (comfort += f * (D.run ?? 1) * LOADS.block * ERA.rate[D.era?.[i] || 0] * calm(pl)));
    else if (D.makes === 'steel' || D.makes === 'chips') for (const f of D.fill) full += f * (D.run ?? 1);
    if (full) plus(work, D.makes + '_block', full * calm(pl));
  }
  comfort *= Math.max(0, fx_k(c, 'rate.comfort', 'you'));
  if (work.stud && opened(c, 'step_stud')) work.stud *= 1.5; // careful breeding

  // your stores: what is dug, then what is made of it, in the order of the table
  const room = key_room(c),
    use = {},
    add = (k, n) => (V[k] = Math.max(V[k] || 0, Math.min(room, (V[k] || 0) + n)));
  if (got.oil && work.refinery) got.oil *= 1 + MAKERS.refinery.more.oil * Math.min(1, work.refinery);
  for (const k in got) add(k, got[k] * d);
  S.run = {};
  // power plants first; the rest is shared out by need: else the first of the table took all the coal and the steelworks never got any
  const asked = {},
    fires = {};
  for (const id in MAKERS)
    if (work[id] && !(id === 'refinery' && age_of(c) < 4))
      for (const k in MAKERS[id].in || {}) if (!BASIC.has(k)) plus(MAKERS[id].burn ? fires : asked, k, work[id] * MAKERS[id].in[k]);
  for (const id in MAKERS) {
    const M = MAKERS[id],
      n = work[id];
    if (!n) continue;
    if (id === 'refinery' && age_of(c) < 4) continue;
    let run = 1;
    for (const k in M.in || {}) {
      const need = n * M.in[k] * d;
      if (BASIC.has(k)) run = c.vault.store[k] > 0.5 ? run : 0;
      else {
        plus(use, k, n * M.in[k]);
        const all = M.burn ? fires : asked,
          have = (V[k] || 0) - (M.burn ? 0 : (fires[k] || 0) * d); // what the fires still to come will take
        run = Math.min(run, Math.max(0, have) / Math.max(need, all[k] * d));
        all[k] -= n * M.in[k];
      }
    }
    for (const k in M.in || {}) if (!BASIC.has(k)) V[k] = Math.max(0, (V[k] || 0) - n * M.in[k] * d * run);
    if (M.bare) run = M.bare + (1 - M.bare) * run;
    if (M.burn) run = Math.max(HALF, run);
    S.run[id] = run;
    let out = M.out || {};
    for (const a in M.later || {}) if (age_of(c) >= +a) out = M.later[a];
    for (const k in out) {
      if (KEYS[k].age > age_of(c)) continue;
      const m = n * out[k] * run * ore(c, 'you', k);
      plus(got, k, m);
      add(k, m * d);
    }
  }

  // foods and comforts: your own, what the great project takes of them, what friends send, what the company finds
  for (const k of wants(c, 'you'))
    if (mine[k]) {
      mine[k] /= 2;
      plus(got, k, mine[k]);
      add(k, mine[k] * d);
    }
  const G = {},
    bring = (id, who, n) => {
      const g = (G[id] ||= { n: 0, by: {} });
      g.n += n;
      plus(g.by, who, n);
    };
  for (const k in mine) bring(k, 'own', mine[k]);
  for (const id in kings) {
    if (!partner(c, id)) continue;
    const M = market_of(c, id);
    for (const k in M) {
      const n = Math.min(LOADS.king, M[k] * 0.4) * ERA.rate[age_of(c, id) - 1];
      if (!n) continue;
      if (may_trade(c, 'you', id, k).ok) bring(k, id, n);
      else (G[k] ||= { n: 0, by: {} }).shut = id;
    }
  }
  const short = (k) => Math.max(0, people / SERVES - (G[k]?.n || 0));
  // the works make what people of this age lack first, the newest before the older ones
  for (const k of Object.keys(COMFORTS)
    .filter((x) => is_modern(x) && COMFORTS[x].age <= age_of(c) && opened(c, x, 'you'))
    .reverse()) {
    const n = Math.min(comfort, short(k));
    if (n > 0) bring(k, 'own', n);
    comfort -= n;
  }
  for (const k in COMFORTS)
    if (company > 0 && !is_modern(k) && short(k) > 0) {
      const n = Math.min(company, short(k));
      bring(k, 'own', n);
      company -= n;
    }
  S.goods = G;

  // the kings: the same deposits, and one works of each kind that makes steel or chips
  for (const id in kings) {
    const K = stock(c, id),
      a = age_of(c, id),
      o = kings[id].got,
      top = key_room(c, id),
      put = (k, n) => (K[k] = clamp((K[k] || 0) + n * d, 0, top));
    for (const k in KEYS) if (KEYS[k].poor && KEYS[k].age <= a && !o[k]) o[k] = 2; // the poor man's way
    for (const k in o) put(k, o[k]);
    if (a >= 3) {
      const n = Math.min(MAKERS.steelworks.out.steel, (K.coal || 0) / d);
      put('coal', -n);
      put('steel', n * ore(c, id, 'steel'));
    }
    if (a >= 5) {
      const n = Math.min(MAKERS.chipworks.in.rare, (K.rare || 0) / d);
      put('rare', -n);
      put('chips', 3 + n);
    }
    const w = wants(c, id);
    if (w.length) {
      const M = market_of(c, id);
      for (const k of w) if (M[k]) put(k, M[k] / 2);
    }
  }

  // what comes and goes in a day, and the market of the world
  for (const k of new Set([...Object.keys(S.keys), ...Object.keys(got), ...Object.keys(use), ...Object.keys(S.used)])) {
    const s = (S.keys[k] ||= { got: 0, use: 0 }),
      taken = (S.used[k] || 0) / d;
    s.got = got[k] || 0;
    s.once = (s.once || 0) + (taken - (s.once || 0)) * Math.min(1, d); // prices paid at one time, spread over about a day
    if (s.once < 0.01) s.once = 0;
    s.use = (use[k] || 0) + s.once;
  }
  S.used = {};
  S.world = {};
  for (const k in KEYS) {
    const w = world_of(c, k);
    if (w) S.world[k] = w;
  }
  for (const id in S.sold) if ((S.sold[id] -= (id.startsWith('dealer:') ? DEAL.lot : SELLS) * d) <= 0) delete S.sold[id];
  look_for(c);
}
function dig_on(c, pl, d) {
  pl.works = Math.min(1, pl.works + d);
  if (pl.works < 1 - 1e-9) return;
  pl.works = 1;
  if (pl.owner === 'you' && pl.deposit?.length)
    c.tell(
      'works',
      `The plant at ${pl.name} is ready: ${list(pl.deposit.map((x) => low(x.key)))}.${guard(pl) < 1 ? ' Put 3 soldiers there, or you only get half.' : ''}`,
      pl.p,
      'good',
      1,
    );
}
on_slot('key_step', key_step);
add_news({ deposit: { w: 1, cat: 'mine', grp: 'deposit' }, works: { w: 1, cat: 'mine', grp: 'works' } });

// ---------------------------------------------------------------- orders
const pays = (c, by, cost) => {
  // -> refusal or null
  const r = need_key(c, by === 'you' ? cost : { gold: cost.gold }, 1, by);
  return r.ok ? null : no(r.why);
};
export const GOODS_ops = {
  weight: { dig_works: 2, buy_key: 1 },
  // {place}: a works on the deposits there. pl.works grows from 0.01 to 1 in a day.
  dig_works(c, cmd, by, pl) {
    if (!pl) return no('Choose a place with a deposit first.');
    if (pl.owner !== by) return no(`${pl.name} is not yours. Take it first.`);
    const L = (c.deposits || []).filter((d) => lies(c, d) === pl && KEYS[d.key].age <= age_of(c, by) && knows(c, d, pl, by));
    if (!L.length) return no('Nothing to dig for has been found here.');
    if (pl.works >= 1) return no('A plant stands here already.');
    if (pl.works > 0) return no('The plant is being built.');
    if (pl.siege) return no('Not while the place is surrounded.');
    const cost = dig_cost(c, by),
      out = pays(c, by, cost);
    if (out) return out;
    const day = L.reduce((n, d) => n + DIG * d.rich, 0) * calm(pl) * guard(pl);
    return {
      ok: true,
      cost,
      why: `${list(L.map((d) => name_of(d.key)))}: ${Math.round(day)} a day, ready in 1 day.${guard(pl) < 1 ? ' Twice as much with 3 soldiers on guard.' : ''}`,
      detail: { rows: L.map((d) => ({ text: name_of(d.key), n: DIG * d.rich * calm(pl) * guard(pl) })) },
      act: () => {
        take_key(c, by === 'you' ? cost : { gold: cost.gold }, 1, by);
        pl.works = 0.01;
      },
    };
  },
  // {key, n, from?}: from a free city or a king who trades with you; without `from` the cheapest who has any; from 'any': from all of them, the cheapest first
  buy_key(c, cmd, by) {
    if (by !== 'you') return no('Only kings can trade with each other.');
    const key = cmd.key,
      n = Math.floor(cmd.n || 0);
    if (typeof key !== 'string' || !is_key(c, key) || !(n > 0)) return no('Buy what, and how much?');
    const L = sellers(c, key, n),
      s = cmd.from && cmd.from !== 'any' ? L.find((x) => x.id === cmd.from) : L[0];
    if (!s)
      return no(
        L.length
          ? `They have no ${low(key)} for you now.`
          : `Nobody sells ${low(key)} now. Make peace with a free city, or trade with a king who has some.`,
      );
    const P = cmd.from === 'any' ? buy_split(c, key, n) : [{ s, n, gold: Math.ceil(s.price * n) }],
      got = P.reduce((a, x) => a + x.n, 0),
      who = list(P.map((x) => x.s.name));
    if (cmd.from === 'any' ? got < n : n > s.n) return no(`${who} ${P.length > 1 ? 'sell' : 'sells'} ${cmd.from === 'any' ? got : s.n} ${low(key)} now.`);
    const free = Math.floor(key_room(c) - (c.vault.keys[key] || 0));
    if (n > free) return no(`There is room for ${Math.max(0, free)} more ${low(key)}. A strong house makes room for ${ROOM}.`);
    const gold = P.reduce((a, x) => a + x.gold, 0),
      out = pays(c, by, { gold });
    if (out) return out;
    return {
      ok: true,
      cost: { gold },
      why: `${n} ${low(key)} from ${who} for ${gold} gold.${P.some((x) => x.s.dealer) ? ' Each load makes the next one dearer. In a day he forgets one of them.' : ''}`,
      detail: { rows: P.map((x) => ({ text: `${x.s.name}, each`, n: x.s.price })) },
      act: () => {
        c.vault.store.gold -= gold;
        plus(c.vault.keys, key, n);
        for (const { s, n, gold } of P)
          if (s.king) {
            const l = c.lords.get(s.king);
            l.keys[key] -= n;
            l.gold += gold;
            sold(c, s.king, 'you', key, n);
          } else plus(sums(c).sold, s.dealer ? 'dealer:' + key : s.id, n);
      },
    };
  },
};

// ---------------------------------------------------------------- what a sensible test player does with it, one order a call at most
// The key goods that run out here, what they are made of before themselves: [[id, how many a day are missing]], the worst first. For the council.
export function lacking(c) {
  const S = c.vault?.sum?.keys || {},
    gone = (k) => S[k] && S[k].use > S[k].got + 0.05 && (c.vault.keys[k] || 0) < 2 * (S[k].use - S[k].got),
    from = (k) => Object.values(MAKERS).some((M) => M.out?.[k] && !M.bare && Object.keys(M.in || {}).some(gone));
  return Object.keys(S)
    .filter((k) => KEYS[k] && gone(k) && !from(k))
    .map((k) => [k, S[k].use - S[k].got])
    .sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1));
}
// The works that make it and would have what they need
export const makers_of = (c, key) =>
  Object.keys(MAKERS).filter((id) => MAKERS[id].out?.[key] && Defs.HOUSE[id] && opened(c, id) && !lacking(c).some(([k]) => MAKERS[id].in?.[k]));

export function bot_goods(c, style) {
  if (!c.full || style === 'idle') return;
  for (const x of deposits_of(c)) {
    if (x.place.owner !== 'you' || x.works) continue;
    const cost = dig_cost(c),
      cmd = { do: 'dig_works', place: x.place.id };
    if (c.vault.store.gold > cost.gold * 2 && c.preview(cmd).ok) return c.do(cmd);
  }
  if (style === 'turtle') return;
  // what the works lack comes before what they make of it; no more works that would stand still
  const K = c.vault.sum?.keys || {},
    dry_ = (k) => K[k]?.use > K[k]?.got + 0.05 && (c.vault.keys[k] || 0) < 3,
    want = [...new Set([...Object.keys(K).filter(dry_), ...KEY_GOODS[age_of(c)]])];
  // what the great project eats and nobody digs is made: up to six works of a kind, the biggest cities first
  if ((c._no_maker || 0) <= c.t)
    for (const k of want)
      for (const id in MAKERS) {
        const n = (pl) => [...c.land.of_place(pl.id)].filter((q) => q.sub === id).length;
        if (!MAKERS[id].out?.[k] || !Defs.HOUSE[id] || !opened(c, id) || (c.vault.keys[k] || 0) >= 60 || Object.keys(MAKERS[id].in || {}).some(dry_))
          continue;
        const own = c.mine().filter((q) => q.kind === 'home' || q.kind === 'castle');
        if (own.reduce((s, q) => s + n(q), 0) >= 6) continue;
        for (const pl of own.sort((a, b) => n(a) - n(b) || b.people - a.people).slice(0, 4)) {
          const p = c.spot(pl, id, { outer: 60, tries: 160 }),
            cmd = p && { do: 'build', place: pl.id, cmd: { do: 'house', kind: id, p, angle: 0 } };
          if (cmd && c.preview(cmd).ok) return c.do(cmd);
        }
        c._no_maker = c.t + 120; // only this player's own patience, no state of the game
      }
  // for the great project: a few at a time while gold is plenty
  for (const k of want) {
    if ((c.vault.keys[k] || 0) >= 60) continue;
    const s = sellers(c, k)[0],
      n = Math.min(4, s?.n || 0);
    if (n && c.vault.store.gold > s.price * n * 6) {
      const r = c.do({ do: 'buy_key', key: k, n, from: s.id });
      if (r.ok) return r;
    }
  }
}
