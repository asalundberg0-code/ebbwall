// Feelings between any two rulers, what a word is worth, and every deal they can make. Contract: docs/full/power.md 7, docs/FULL.md 3 and 7.
// One formula for you, for kings among themselves and for kings who ask you. Previews take no chance and write nothing.
//   rel(c, a, b)               what a thinks of b: {met, feel, rows:{key:{text,n}}, truce, pact:{trade,pass,defend,ally}, ...}. Only to read
//   feel_add2(c, a, b, key, text, n, cap)
//   deal_score(c, from, to, {kind, give, want, days, x})   -> {n, yes, rows, why, fix}; from asks, to decides. The rows add up to n
//   relations_step(c, id, dt)  one king's turn (realm_step calls it): feelings fade, reasons are looked at again, promised goods change hands
// Times in a pact are game seconds on c.t; EVER means until somebody ends it.
import { new_words } from '../news.js';
import { Defs } from '../defs.js';
import { kingdom_of, perk, leader_of, say_line } from './kingdoms.js';
import { KEYS, COMFORTS } from '../goods_table.js';
import { cost_of_age } from '../eras.js';
import { hard } from '../difficulty.js';
import { seat_of, strength } from './realms.js';
import { at_war, war_of, war_start, terms_score } from './wars.js';
import { price_key } from '../goods.js';
import { ask_player, add_ask } from '../decide.js';
import { intel_set } from '../intel.js';
import { KIN, house, n_many } from '../leaf.js';
import { on_event, power_event, pc } from '../slots.js';

const DAY = Defs.CITY.day,
  SEASON = Defs.CITY.season * DAY,
  EVER = 1e9,
  TALK = 45, // seconds between two talks with the same ruler
  clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  no = (why) => ({ ok: false, why }),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  sum = (o) => Object.values(o || {}).reduce((s, n) => s + n, 0);

// ---------------------------------------------------------------- who is who
const king = (c, id) => c.lords.get(id);
const holder = (c, id) => (id === 'you' ? c.you : king(c, id)); // where faith and broken words are kept
const alive = (c, id) => id === 'you' || !!king(c, id)?.alive;
const everyone = (c) => ['you', ...c.lords.keys()];
const age = (c, id) => c.age_of?.(id) || holder(c, id)?.tech?.age || 1;
const purse = (c, id) => cost_of_age(age(c, id));
const short = (c, id) => (id === 'you' ? 'You' : king(c, id)?.short || leader_of(id, age(c, id)).name);
const he = (c, id) => ((king(c, id)?.leader?.sex || leader_of(id, age(c, id)).sex) === 'f' ? 'She' : 'He');
const seat_id = (c, id) => (id === 'you' ? c.play?.seat || 'home' : king(c, id)?.seat || id);
const seat_place = (c, id) => c.places.get(seat_id(c, id));
const share = (c, id) => (id === 'you' ? c.share : king(c, id)?.share) || 0;
const on = (c, until) => (until || 0) > c.t;
const is_seat = (c, pl) => pl.kind === 'capital' || (pl.owner && seat_id(c, pl.owner) === pl.id);

// ---------------------------------------------------------------- the record of two
const blank = (met) => ({ met, feel: 0, rows: {}, truce: 0, pact: {}, flow: [], wed: 0, talked: -EVER, embargo: 0, toll: 0, sorry: -EVER });
const frozen = (o) => (Object.values(o).forEach((x) => x && typeof x === 'object' && Object.freeze(x)), Object.freeze(o));
const STRANGER = frozen(blank(false)),
  NEIGHBOUR = frozen(blank(true));
const key_of = (a, b) => a + '|' + b;
// Kings know each other from old times; you know nobody until you met.
export const rel = (c, a, b) => c.rel?.[key_of(a, b)] || (a === 'you' || b === 'you' ? STRANGER : NEIGHBOUR);
const link = (c, a, b) => (c.rel[key_of(a, b)] ||= blank(a !== 'you' && b !== 'you'));
const both = (c, a, b, f) => (f(link(c, a, b)), f(link(c, b, a)));

export function meet(c, a, b) {
  both(c, a, b, (r) => (r.met = true));
}
export function add_up(r) {
  let n = 0;
  for (const k in r.rows) n += Math.round(r.rows[k].n);
  r.feel = clamp(n, -100, 100);
}
// a thinks better or worse of b. One key is one reason; it fades by itself.
const GUILT = new Set(['war', 'grab', 'took', 'raid', 'siege', 'blood', 'cruel', 'bomb']); // deeds of war: a Hall of Nations makes them weigh less
export function feel_add2(c, a, b, key, text, n, cap = 60) {
  if (!n || a === b || !alive(c, a) || !holder(c, b)) return;
  if (n < 0 && GUILT.has(key)) n *= Math.max(0, 1 + (c.fx?.('war.guilt', b) || 0) / 100);
  const r = link(c, a, b),
    row = (r.rows[key] ||= { text, n: 0 });
  row.text = text;
  row.n = clamp(row.n + n, -cap, cap);
  add_up(r);
}
export const FEEL_WORDS = [
  [60, 'Friend'],
  [25, 'Warm'],
  [-10, 'Cool'],
  [-40, 'Cross'],
  [-75, 'Hostile'],
  [-101, 'Hates you'],
];
export const feel_word = (n) => FEEL_WORDS.find((x) => n >= x[0])[1];
export const feel_rows = (c, a, b) =>
  Object.values(rel(c, a, b).rows)
    .map((r) => ({ text: r.text, n: Math.round(r.n) }))
    .filter((r) => r.n)
    .sort((x, y) => Math.abs(y.n) - Math.abs(x.n));

// ---------------------------------------------------------------- faith: what a word is worth
export const faith_of = (c, id) => holder(c, id)?.faith ?? perk(c, id, 'faith_start');
export function faith_add(c, id, n, text) {
  const h = holder(c, id);
  if (!h || !n) return;
  h.faith = clamp(faith_of(c, id) + n, 0, 100);
  (h.faith_why ||= []).push({ t: c.t, text, n });
  if (h.faith_why.length > 6) h.faith_why.shift();
}
const note = (c, id, what) => {
  const L = (holder(c, id)[what] ||= []);
  L.push(c.t);
  if (L.length > 6) L.shift();
};
const lately = (c, id, what, days) => (holder(c, id)?.[what] || []).filter((t) => c.t - t < days * DAY).length;

// ---------------------------------------------------------------- friends and fear
export const allies = (c, id) =>
  everyone(c).filter((o) => o !== id && alive(c, o) && (on(c, rel(c, id, o).pact.ally) || on(c, rel(c, id, o).pact.defend)));
// How much x fears y, 0..100
export function fear_of(c, x, y) {
  if (x === y || !holder(c, y)) return 0;
  let next = 0;
  for (const o of everyone(c)) if (o !== y && alive(c, o)) next = Math.max(next, share(c, o));
  const s = share(c, y),
    p = rel(c, x, y).pact,
    n =
      40 * clamp(s / Math.max(next, 0.01) - 1.2, 0, 1.5) +
      40 * Math.max(0, s - 0.45) +
      20 * clamp(Math.log2(s / Math.max(share(c, x), 0.02)) - 0.5, 0, 2) + // so much bigger than he is himself
      25 * lately(c, y, 'broke', 24) +
      20 * Math.min(1, holder(c, y).used || 0) +
      12 * lately(c, y, 'took', 12) +
      (corner_of(c, y).length ? 8 : 0) -
      (on(c, p.ally) || on(c, p.defend) || on(c, p.pass) ? 15 : 0);
  return Math.round(clamp(n, 0, 100));
}

// ---------------------------------------------------------------- who trades with whom
// a buys from b. toll: what b takes for it on his roads and quays, 0, 10 or 25 of every 100
export function may_trade(c, a, b, _good) {
  if (a === b || !a || !b) return { ok: true, toll: 0 }; // free places sell to all
  const r = rel(c, a, b),
    s = rel(c, b, a);
  if (!holder(c, a) || !holder(c, b)) return { ok: false, toll: 0, why: 'Nobody trades with them.' };
  if (!r.met) return { ok: false, toll: 0, why: 'You have not met them yet.' };
  if (at_war(c, a, b)) return { ok: false, toll: 0, why: 'You are at war.' };
  if (on(c, r.embargo)) return { ok: false, toll: 0, why: a === 'you' ? 'You stopped this trade.' : `${short(c, a)} has stopped this trade.` };
  if (on(c, s.embargo)) return { ok: false, toll: 0, why: b === 'you' ? 'You stopped this trade.' : `${short(c, b)} has stopped this trade.` };
  return { ok: true, toll: s.toll || 0 };
}
// How much of a key good somebody uses comes from another, 0..1. What kings use is not counted by anybody: 6 a day, as goods.js reckons.
const USE = 6;
const brings = (c, from, x, good) => {
  const r = rel(c, from, x);
  return (r.flow || []).reduce((n, f) => n + (on(c, f.until) ? f.goods[good] || 0 : 0), 0) + (r.sold?.[good] || 0) / 3;
};
const uses = (c, x, good) => (x === 'you' && c.vault?.sum?.keys?.[good]?.use) || USE;
export function dep(c, x, good, from = 'you') {
  const n = brings(c, from, x, good);
  return n ? n / Math.max(n, uses(c, x, good)) : 0;
}
// goods.js tells every sale of a key good; it fades over about three days.
export function sold(c, from, to, good, n) {
  const S = (link(c, from, to).sold ||= {});
  S[good] = (S[good] || 0) + n;
}
// Who lived on a trade that has been stopped for 3 days can use that good for nothing until 6 of 10 come from somewhere else. '' = nothing in the way
const CUT = 3;
const own_dig = (c, x, good) =>
  x === 'you'
    ? c.vault?.sum?.keys?.[good]?.got || 0
    : (c.deposits || []).reduce((n, d) => {
        const pl = d.key === good && (c.places.get(d.place) || (d.place === c.me && c.places.get('home')));
        return n + (pl && pl.owner === x && pl.works >= 1 ? 10 * d.rich : 0);
      }, 0);
export function cut_off(c, x, good) {
  if (!c.rel || !c.lords) return '';
  for (const o of everyone(c)) {
    const r = o !== x && c.rel[key_of(o, x)];
    if (!r?.cut?.[good] || c.t - r.cut_at < CUT * DAY || !(on(c, r.embargo) || on(c, rel(c, x, o).embargo))) continue;
    const rest = everyone(c).reduce((n, q) => n + (q === x || q === o ? 0 : brings(c, q, x, good)), own_dig(c, x, good));
    if (rest < 0.6 * uses(c, x, good))
      return `No ${good_name(good)}: ${name(c, o)} ${o === 'you' ? 'bring' : 'brings'} no more. Find another seller, or dig for it.`;
  }
  return '';
}
// The goods of which somebody holds 6 of 10 sources: key goods by their deposits (goods.js), the others by their sites. Kept up to date in relations_step.
export const corner_of = (c, id) => holder(c, id)?.corner || [];
function corners(c, id) {
  const h = holder(c, id),
    all = {},
    mine = {},
    W = c.vault?.sum?.world || {};
  for (const q of c.places.values())
    if (q.kind === 'site' && COMFORTS[q.good]) {
      all[q.good] = (all[q.good] || 0) + 1;
      if (q.owner === id) mine[q.good] = (mine[q.good] || 0) + 1;
    }
  const now = [...Object.keys(W).filter((g) => W[g].top === id), ...Object.keys(mine).filter((g) => mine[g] >= 2 && mine[g] >= 0.6 * all[g])];
  const fresh = now.filter((g) => !(h.cornered ||= []).includes(g)); // told once for each good, all of them in one line
  if (fresh.length) {
    h.cornered.push(...fresh);
    const W2 = fresh.map(good_name),
      what = W2.length > 1 ? `${W2.slice(0, -1).join(', ')} and ${W2.at(-1)}` : W2[0],
      text = `${Name(c, id)} ${id === 'you' ? 'hold' : 'holds'} most of the ${what} in the world. ${id === 'you' ? 'Others pay' : 'You pay'} double, and rulers grow afraid.`;
    if (id === 'you' || rel(c, 'you', id).met) c.tell('deal', text, null, id === 'you' ? 'good' : 'bad', id === 'you' ? 2 : 1);
    for (const g of fresh) power_event(c, { kind: 'trophy', by: id, x: { id: 'salt_crown', good: g } });
  }
  h.corner = now;
}
// Gold a day from trade pacts, with its rows. A king's part is counted in his income (realms.js); yours is paid out in relations_step.
export const pact_worth = (c, id) => 6 * purse(c, id) * perk(c, id, 'trade'); // one trade pact, gold a day
export function pact_gold(c, id) {
  const rows = [];
  for (const o of everyone(c))
    if (o !== id && alive(c, o) && on(c, rel(c, id, o).pact.trade)) rows.push({ text: `Trade with ${short(c, o)}`, n: pact_worth(c, id) });
  return { n: sum(rows.map((r) => r.n)), rows };
}

// ---------------------------------------------------------------- what things are worth, in points of a deal
const BASIC = { food: 0.4, wood: 0.5, stone: 0.5, iron: 2 }; // gold for one
const store = (c, id) => (id === 'you' ? c.vault?.store || seat_place(c, 'you').store : king(c, id));
const pot = (c, id, g) =>
  g === 'gold'
    ? store(c, id)
    : KEYS[g]
      ? id === 'you'
        ? (c.vault.keys ||= {})
        : (king(c, id).keys ||= {})
      : id === 'you'
        ? store(c, id)
        : (king(c, id).goods ||= {});
const look = (c, id, g) =>
  (g === 'gold'
    ? store(c, id)?.gold
    : KEYS[g]
      ? (id === 'you' ? c.vault?.keys : king(c, id).keys)?.[g]
      : id === 'you'
        ? store(c, id)?.[g]
        : king(c, id).goods?.[g]) || 0;
const good_name = (g) => (KEYS[g] || COMFORTS[g])?.name.toLowerCase() || g;
const PLACE = { village: 8, site: 6, castle: 22, capital: 60 }; // half of what a free gift of it counts
const point = (c, to) => (8 / (100 * purse(c, to))) * (0.7 + 0.6 * (kingdom_of(c, to).n?.greed ?? 0.5)); // points for one gold
// gold for one, as `to` sees it
export const worth = (c, to, g) => (KEYS[g] ? price_key(c, g) || 4 * purse(c, to) : (BASIC[g] || 1) * purse(c, to));
const lacks = (c, id, g) =>
  g === 'food' ? !!seat_place(c, id)?.siege || look(c, id, g) < 20 : KEYS[g] && KEYS[g].age <= age(c, id) && look(c, id, g) < 5;

// rows of what `to` gets (give) or hands over (want). What he parts with he counts a third dearer: nobody gets rich by going to and fro.
function value(c, to, things, days, sign) {
  const rows = [],
    p = point(c, to),
    dear = sign < 0 ? 1.3 : 1,
    put = (text, n) => rows.push({ text, n: sign * dear * n });
  if (things.gold)
    put(sign > 0 ? `${Math.round(things.gold * days)} gold` : `You ask for ${Math.round(things.gold * days)} gold`, things.gold * days * p);
  for (const g in things.goods || {}) {
    const n = things.goods[g] * days,
      each = worth(c, to, g),
      need = lacks(c, to, g) ? (sign > 0 ? 1.5 : 2) : sign > 0 && KEYS[g] && look(c, to, g) > 40 ? 0.6 : 1;
    put(`${Math.round(n)} ${good_name(g)}${need > 1 ? ', which is scarce there' : ''}`, n * each * p * need);
  }
  if (things.men) put(`${n_many(things.men, 'soldier')}`, things.men * 1.5);
  if (things.place) {
    const pl = c.places.get(things.place);
    put(pl.name, (PLACE[pl.kind] || 8) * (sign > 0 ? 2 : 3));
  }
  return rows;
}

// ---------------------------------------------------------------- the kinds of deals
// base feel fear might: the formula · days [least, usual, most] · per: goods and gold are a day · one: said without asking, always done
export const DEALS = {
  gift: { name: 'Gift', base: 99, one: 1, line: 'They will like you more.' },
  truce: { name: 'Truce', base: -8, feel: 0.4, fear: 0.3, might: 0.5, days: [6, 6, 12], line: 'No attacks on each other.' },
  peace: { name: 'Peace', base: 0, days: [6, 6, 12], line: 'Ends the war.' },
  trade: { name: 'Trade pact', base: 6, feel: 0.3, line: 'Gold for both every day, and their goods come to you.' },
  pass: { name: 'Open roads', base: -10, feel: 0.4, fear: 0.2, might: 0.2, days: [6, 12, 12], line: 'Armies and carts may cross.' },
  defend: {
    name: 'Help if attacked',
    base: -22,
    feel: 0.6,
    fear: 0.2,
    might: 0.3,
    days: [6, 12, 12],
    line: 'Each comes when the other is attacked.',
  },
  ally: { name: 'Alliance', base: -34, feel: 0.7, fear: 0.3, might: 0.2, days: [6, 12, 12], line: 'Wars together, and you see what they see.' },
  join_war: { name: 'Join a war', base: -20, feel: 0.5, fear: 0.1, might: 0.6, x: 1, line: 'They attack your enemy too.' },
  marriage: { name: 'Marriage', base: -18, feel: 0.6, might: 0.1, line: 'Two houses become one family.' },
  claim: {
    name: 'Claim the crown',
    base: -25,
    feel: 0.5,
    fear: 0.3,
    might: 0.5,
    line: 'Their ruler left no grown heir, and your houses are one family.',
  },
  goods: { name: 'Swap goods', base: 0, feel: 0.2, days: [1, 6, 12], per: 1, line: 'Goods change hands every day.' },
  tribute: {
    name: 'Ask for tribute',
    base: -30,
    feel: 0.1,
    fear: 0.5,
    might: 1,
    days: [3, 6, 12],
    per: 1,
    line: 'Gold every day, and you leave them alone.',
  },
  embargo: {
    name: 'Stop trade with another',
    base: -14,
    feel: 0.4,
    fear: 0.2,
    might: 0.1,
    days: [3, 6, 12],
    x: 1,
    line: 'They stop trading with a third ruler.',
  },
  league: { name: 'Sworn league', base: -12, feel: 0.3, fear: 0.1, x: 1, line: 'Together against the strongest.' },
  leave_league: { name: 'Leave the league', base: -15, feel: 0.3, fear: -0.3, might: 0.3, line: 'The league loses a member.' },
  secret: { name: 'Trade a secret', base: -5, feel: 0.4, fear: 0.2, x: 1, line: 'They tell what they know about a third ruler.' },
  sorry: { name: 'Say sorry', base: -5, feel: 0.5, line: 'Halves their worst memory of you.' },
  end: { name: 'End a pact', one: 1, line: 'A pact ends before its time.' },
  shut: { name: 'Stop trade', one: 1, line: 'You stop trading with them.' },
  open: { name: 'Open trade again', one: 1, line: 'You trade with them again.' },
  toll: { name: 'Toll', one: 1, line: 'Their carts pay on your roads and docks.' },
};
const PACTS = { trade: 'the trade pact', pass: 'the open roads', defend: 'the promise of help', ally: 'the alliance', truce: 'the truce' };

const worst = (c, a, b) => Object.values(rel(c, a, b).rows).reduce((w, r) => (!r.now && r.n < (w?.n ?? -4) ? r : w), null);
// in steps of 5: the anger fades all the time, and the price on the button should not run away under the finger
const sorry_price = (c, a, b) => 5 * Math.ceil((2 * Math.abs(worst(c, a, b)?.n || 0) * purse(c, a)) / 5);

// ---------------------------------------------------------------- peace that is bought again and again
// A king who sold you peace remembers it, and word gets round: what the others got counts half. After every two hours in which you paid nobody
// each of them forgets one time (kings come about once an hour to whoever only waits: with one hour they had always forgotten). Until then peace costs more and holds for less, and at last he wants a place. Whoever is winning pays none of this.
export const RANSOM = { fades: 7200, others: 0.5, ahead: 10, gold: [0, 0.45, 0.65], days: [6, 5, 4, 3] };
const sold_left = (c) => {
  let last = -EVER;
  for (const k of c.lords.keys()) last = Math.max(last, rel(c, k, 'you').ransomed?.t ?? -EVER);
  const gone = Math.floor((c.t - last) / RANSOM.fades);
  return (id) => Math.max(0, (rel(c, id, 'you').ransomed?.n || 0) - gone);
};
// {own: times he himself still remembers, step: 0 to 3, days: the longest peace he gives, gold: the least he takes now, place: 1 = only a place will do}
export function ransom(c, id) {
  const w = war_of(c, 'you', id),
    left = sold_left(c),
    own = left(id);
  let n = own;
  for (const k of c.lords.keys()) if (k !== id) n += left(k) * RANSOM.others;
  const ahead = w ? (w.own?.you ?? (w.b?.includes('you') ? -w.score : w.score)) || 0 : 0, // as score_for of wars.js
    step = ahead > RANSOM.ahead ? 0 : Math.min(3, Math.floor(n));
  return { own, step, days: RANSOM.days[step], place: step > 2 ? 1 : 0, gold: step && Math.ceil(Math.max(10 * purse(c, id), (RANSOM.gold[step] || 0) * look(c, 'you', 'gold'))) };
}
const pays_enough = (R, s) => !R.step || !!s.place || (!R.place && s.gold >= R.gold);
function sold_peace(c, id, place) {
  const left = sold_left(c),
    n = left(id) + 1;
  for (const k of c.lords.keys()) if (rel(c, k, 'you').ransomed) link(c, k, 'you').ransomed.n = left(k);
  link(c, id, 'you').ransomed = { n, t: c.t };
  c.tell(
    'peace',
    n > 1
      ? `${c.who(id)}: "You have paid me before. Next time I take the town."`
      : `${c.who(id)} ${place ? `hangs a new banner over ${c.places.get(place)?.name}` : 'counts your gold'}. "Peace is dearer the next time," says the letter, and the other kings hear of it.`,
    null,
    'warn',
    n > 1 ? 2 : 1,
  );
}
// Brings a deal into its full shape; nothing of it is trusted, it may come from a page or a save.
function shape(c, from, to, d) {
  const K = DEALS[d.kind],
    num = (x) => (Number.isFinite(+x) ? Math.max(0, Math.floor(+x)) : 0),
    side = (s) => {
      const o = { gold: num(s?.gold), goods: {}, place: s?.place || '', men: num(s?.men) };
      for (const g in s?.goods || {}) if ((Object.hasOwn(KEYS, g) || Object.hasOwn(BASIC, g)) && num(s.goods[g])) o.goods[g] = num(s.goods[g]);
      return o;
    },
    give = side(d.give),
    want = side(d.want);
  // a day of goods and gold has no place and no soldiers in it
  if (K.per) for (const s of [give, want]) Object.assign(s, { place: '', men: 0 });
  if (d.kind === 'sorry') give.gold = sorry_price(c, to, from);
  const most = d.kind === 'peace' && (from === 'you' || to === 'you') ? ransom(c, from === 'you' ? to : from).days : 99,
    days = K.days ? clamp(num(d.days) || K.days[1], K.days[0], K.days[2]) : 0;
  return { kind: d.kind, give, want, days: most < 6 ? Math.min(days, most) : days, x: d.x ?? '', terms: d.terms };
}

export function deal_score(c, from, to, deal) {
  const K = DEALS[deal?.kind];
  if (!K || !holder(c, from) || !holder(c, to)) return { n: 0, yes: false, rows: [], why: '' };
  const d = shape(c, from, to, deal),
    N = kingdom_of(c, to).n || {},
    r = rel(c, to, from),
    rows = [],
    put = (text, n) => (n = Math.round(n)) && rows.push({ text, n }),
    days = K.per ? d.days : 1;
  if (K.one) return { n: 99, yes: true, rows: [], why: K.line };
  if (d.kind === 'peace') {
    const t = terms_score(c, war_of(c, from, to), from, to, { ...d.terms, ...peace_terms(d) });
    if (t.no && (house.hate(c, from) || (!house.threat(c, from, to) && !(from === 'you' && house.boon(c, 'red_letter', to)))))
      return { n: Math.min(-1, Math.round(t.n)), yes: false, rows: t.rows, why: t.no, fix: { good: '' } };
    const R = from === 'you' && !house.threat(c, from, to) && !house.boon(c, 'red_letter', to) ? ransom(c, to) : { step: 0 };
    if (!pays_enough(R, d.give)) {
      const n = Math.min(-1, Math.round(t.n)),
        less = n - Math.round(t.n);
      return {
        n,
        yes: false,
        rows: less ? [...t.rows, { text: 'You have bought peace before', n: less }] : t.rows,
        why: R.place
          ? `${he(c, to)} has had enough of your gold. Only a place of yours buys peace now.`
          : `You have bought peace before. Now it costs ${R.gold} gold, or a place.`,
        fix: R.place || R.gold > look(c, from, 'gold') ? { good: '' } : { gold: R.gold, good: '' },
      };
    }
    return verdict(c, to, from, t.n, t.rows, d);
  }
  put(K.base < 0 ? 'It is a lot to ask' : 'It is good for both', K.base);
  put(r.feel < 0 ? 'Does not like you' : 'Likes you', r.feel * (K.feel || 0));
  if (K.fear) put(K.fear > 0 ? 'Afraid of you' : 'Afraid of you, and safer in the league', fear_of(c, to, from) * K.fear);
  if (K.might) {
    const m = clamp(18 * Math.log2(Math.max(10, strength(c, from) || 0) / Math.max(10, strength(c, to) || 0)), -36, 36);
    put(m > 0 ? 'You are stronger' : 'You are weaker', m * K.might);
  }
  const get = value(c, to, d.give, days, 1),
    lose = value(c, to, d.want, days, -1);
  for (const x of [...get, ...lose]) put(x.text, x.n);
  if (d.kind !== 'tribute' && [...get, ...lose].reduce((n, x) => n + x.n, 0) < 0) put('You give less than you ask', -12);
  // goodwill is no purse: without this row the same friend could be asked again and again
  if (things(d.want)) put('You asked for a lot not long ago', r.rows.favour?.n || 0);
  const f = faith_of(c, from);
  put(f < 50 ? 'Your word is worth little' : 'You keep your word', (f - 50) * 0.5);
  put('Your people know how to talk', perk(c, from, 'deal'));
  if (from === 'you') {
    put('Your ruler speaks well', (KIN.skill_you(c, 'words') || 0) * (d.kind === 'claim' ? 2 : 1));
    put('How hard this land is', -(hard(c).deal || 0));
  }
  if (['truce', 'defend', 'ally'].includes(d.kind)) {
    // who has everybody's promise is not afraid of anybody, and who is far ahead wins by every quiet day
    const many = everyone(c).filter(
      (o) =>
        o !== from &&
        o !== to &&
        alive(c, o) &&
        [rel(c, from, o).truce, rel(c, from, o).pact.defend, rel(c, from, o).pact.ally].some((x) => on(c, x)),
    ).length;
    put(`You have such promises with ${many} others`, -10 * Math.max(0, many - 2));
    if (age(c, to) > 2 && share(c, from) > 0.4) put('You are far ahead, and quiet helps you most', -60 * share(c, from));
  }
  if (d.days > 6 && d.kind === 'truce') put('A long promise', 6 - d.days);
  if (K.x && holder(c, d.x)) {
    const o = rel(c, to, d.x);
    if (d.kind !== 'secret') put(o.feel < 0 ? `Does not like ${short(c, d.x)}` : `Likes ${short(c, d.x)}`, -o.feel * 0.3);
    if (d.kind === 'league') put(`Afraid of ${short(c, d.x)}`, fear_of(c, to, d.x) * 0.5);
    if (d.kind === 'embargo' && on(c, o.pact.trade)) put(`Earns gold with ${short(c, d.x)}`, -8);
    if (d.kind === 'join_war') put(`Afraid of ${short(c, d.x)}`, -fear_of(c, to, d.x) * 0.2);
  }
  if (['tribute', 'marriage', 'claim'].includes(d.kind)) put('Too proud for that', -12 * (N.pride ?? 0.5) * (d.kind === 'tribute' ? 1 : 0.5));
  if (['defend', 'ally', 'marriage'].includes(d.kind)) put(N.trust < 0.5 ? 'Trusts nobody' : 'Believes in promises', ((N.trust ?? 0.5) - 0.5) * 16);
  return verdict(
    c,
    to,
    from,
    rows.reduce((s, x) => s + x.n, 0),
    rows,
    d,
  );
}
function verdict(c, to, from, n, rows, d) {
  const red = from === 'you' ? house.boon(c, 'red_letter', to) : 0,
    bomb = house.threat(c, from, to);
  if (bomb) rows = [...rows, { text: 'The great bomb behind your words', n: bomb }];
  if (red) rows = [...rows, { text: 'The Red Letter', n: red }];
  rows = [...rows].sort((a, b) => Math.abs(b.n) - Math.abs(a.n));
  n = Math.round(n + red + bomb);
  const yes = n > 0,
    o = { n, yes, rows, why: '' };
  if (to === 'you') return o;
  if (yes) o.why = `${he(c, to)} will say yes (+${n})`;
  else {
    // what would turn it: gold, and the good that is missing there
    const days = DEALS[d.kind].per ? d.days : 1,
      gold = Math.ceil((1.5 - n) / (d.kind === 'peace' ? 5 / (100 * purse(c, to)) : point(c, to)) / days / 5) * 5,
      good = Object.keys(KEYS).find((g) => lacks(c, to, g) && look(c, from, g) >= 5);
    o.fix = { gold: d.give.gold + gold, good: good || '' };
    if (d.kind === 'sorry') delete o.fix.gold; // the price is fixed there
    o.why =
      `No, ${1 - n} short` +
      (d.kind === 'sorry'
        ? '. Try again when they are calmer.'
        : `. About ${gold} gold more would do it${days > 1 ? ', every day' : ''}${good ? `, or some ${good_name(good)}` : ''}.`);
  }
  return o;
}
const things = (s) => s.gold || s.place || s.men || Object.keys(s.goods).length;
// Who used the great bomb gets no peace, and nobody offers him one either, unless one of the two kneels (nuke.js). The other way round he is refused in terms_score.
const cursed = (c, from, to, d) =>
  !d.terms?.vassal && house.hate(c, to) ? `Nobody makes peace with whoever used the great bomb, ${n_many(house.hate_days(c, to), 'day')} more.` : '';
const peace_terms = (d) => ({
  give: d.give,
  want: d.want,
  gold: d.want.gold - d.give.gold,
  goods: d.want.goods,
  places: d.want.place ? [d.want.place] : [],
  truce: d.days,
});

// ---------------------------------------------------------------- what stands in the way of a deal, '' = nothing
function short_of(c, id, s, days) {
  const them = id === 'you' ? 'You have' : `${short(c, id)} has`;
  if (s.gold && look(c, id, 'gold') < s.gold) return `${them} only ${Math.floor(look(c, id, 'gold'))} gold${days > 1 ? ' for the first day' : ''}.`;
  for (const g in s.goods) if (look(c, id, g) < s.goods[g]) return `${them} only ${Math.floor(look(c, id, g))} ${good_name(g)}.`;
  if (s.place) {
    const pl = c.places.get(s.place);
    if (!pl || pl.owner !== id) return `${pl?.name || 'That place'} does not belong to ${id === 'you' ? 'you' : short(c, id)}.`;
    if (is_seat(c, pl)) return 'Nobody gives away a capital.';
    if (pl.siege) return `${pl.name} is under siege.`;
  }
  const men = s.men && sum(seat_place(c, id)?.garrison);
  if (s.men && men - s.men < 5) return `${them} only ${n_many(men, 'soldier')} in the capital, and 5 must stay.`;
  return '';
}
function hindered(c, from, to, d) {
  const K = DEALS[d.kind],
    r = rel(c, from, to),
    who = to === 'you' ? 'You' : short(c, to),
    war = at_war(c, from, to);
  if (from === to || !holder(c, to)) return 'Talk to whom?';
  if (!alive(c, to)) return `${who} rules nothing anymore.`;
  if (!r.met) return 'You have not met them yet. A scout or a trader finds the way.';
  if (d.kind === 'peace' && !war) return 'You are not at war.';
  if (d.kind === 'leave_league' && !(c.league && !c.league.over && c.league.members.includes(to))) return `${who} is in no league.`;
  if (d.kind === 'league' && c.league && !c.league.over && c.league.against !== d.x)
    return 'There is another league already. Two at once never hold.';
  if (war && !['peace', 'gift', 'leave_league', 'sorry'].includes(d.kind)) return `You are at war with ${who}. Ask for peace first.`;
  if (PACTS[d.kind] && on(c, d.kind === 'truce' ? r.truce : r.pact[d.kind])) return 'You have promised each other that already.';
  if (d.kind === 'end') {
    if (!PACTS[d.x] || !on(c, d.x === 'truce' ? r.truce : r.pact[d.x])) return 'There is no such pact to end.';
    return '';
  }
  if (d.kind === 'shut') return on(c, r.embargo) ? 'You are not trading with them.' : '';
  if (d.kind === 'open') return on(c, r.embargo) ? '' : 'Trade with them is open.';
  if (d.kind === 'toll')
    return [0, 10, 25].includes(+d.x) ? (+d.x === (r.toll || 0) ? 'That is the toll already.' : '') : 'A toll is 0, 10 or 25 of every 100.';
  if (d.kind === 'trade' && (on(c, r.embargo) || on(c, rel(c, to, from).embargo))) return 'Trade between you is stopped. Open it first.';
  if (d.kind === 'marriage' && r.wed) return 'Your houses are married already.';
  if (d.kind === 'claim') {
    if (!r.wed) return 'Only a family tie gives a claim. Marry into the house first.';
    if (!has_claim(c, from, to)) return `${who} ${to === 'you' ? 'have' : 'has'} an heir. A claim opens when a ruler dies without a grown one.`;
    if (holder(c, to).over) return `${who} ${to === 'you' ? 'have' : 'has'} sworn to another already.`;
  }
  if (d.kind === 'tribute' && !d.want.gold) return 'Say how much gold a day you ask for.';
  if (d.kind === 'goods' && !things(d.want)) return 'Say what you want for it.';
  if (d.kind === 'gift' && things(d.want)) return 'A gift asks for nothing in return.';
  if (d.kind === 'gift' && !things(d.give)) return 'An empty hand is no gift.';
  if (d.kind === 'gift' && d.give.gold && d.give.gold < 10 * purse(c, to)) return `A gift should be at least ${Math.ceil(10 * purse(c, to))} gold.`;
  if (d.kind === 'sorry') {
    if (!worst(c, to, from)) return `${who} holds nothing against you that a word could mend.`;
    if (c.t - r.sorry < 4 * SEASON) return 'You said sorry this year already.';
  }
  if (K.x) {
    if (!holder(c, d.x) || d.x === from || d.x === to || !alive(c, d.x)) return 'Against whom, or about whom?';
    if (from === 'you' && !rel(c, 'you', d.x).met) return 'You have not met them yet.';
    if (d.kind === 'join_war' && !at_war(c, from, d.x)) return `You are not at war with ${short(c, d.x)}.`;
    if (d.kind === 'join_war' && at_war(c, to, d.x)) return `${n_many(who, 'fight')} ${short(c, d.x)} already.`;
    if (d.kind === 'embargo' && on(c, rel(c, to, d.x).embargo)) return `${who} sells ${short(c, d.x)} nothing already.`;
  }
  return short_of(c, from, d.give, K.per ? d.days : 1) || short_of(c, to, d.want, K.per ? d.days : 1);
}

// ---------------------------------------------------------------- things change hands
const move = (c, a, b, g, n) => {
  n = Math.min(n, look(c, a, g));
  if (n <= 0) return 0;
  const A = pot(c, a, g),
    B = pot(c, b, g);
  A[g] -= n;
  B[g] = (B[g] || 0) + n;
  return n;
};
// A place goes over without a fight; its soldiers go to their capital.
export function hand_over(c, place, to) {
  const pl = c.places.get(place),
    from = pl.owner,
    men = { ...pl.garrison };
  (c._given ||= new Set()).add(place); // no hard feelings: see `taken`
  c._take(pl, to, null);
  const seat = from && seat_place(c, from);
  if (seat && seat.owner === from) for (const k in men) seat.garrison[k] = (seat.garrison[k] || 0) + men[k];
  power_event(c, { kind: 'gift', by: from, to, place, n: 0, x: { place: 1 } });
}
export function hand(c, a, b, s) {
  if (s.gold) move(c, a, b, 'gold', s.gold);
  for (const g in s.goods) move(c, a, b, g, s.goods[g]);
  if (s.men) {
    const A = seat_place(c, a).garrison,
      B = seat_place(c, b).garrison,
      all = sum(A);
    let left = s.men;
    for (const k of Object.keys(A).sort((x, y) => A[y] - A[x])) {
      const n = Math.min(left, A[k], Math.ceil((s.men * A[k]) / all));
      A[k] -= n;
      if (!A[k]) delete A[k];
      if (n) B[k] = (B[k] || 0) + n;
      left -= n;
    }
  }
  if (s.place) hand_over(c, s.place, b);
}

// ---------------------------------------------------------------- a deal is made
const say = (c, a, b, text, good = '', w = 1) => {
  if ([a, b].every((id) => id === 'you' || rel(c, 'you', id).met)) c.tell('deal', text, null, good, w);
};
const name = (c, id) => (id === 'you' ? 'you' : c.who(id));
const Name = (c, id) => (id === 'you' ? 'You' : c.who(id));

// A ruler died without a grown heir: whoever married into the house may ask for the crown, for 12 days. Refused, it is a reason for war (key 'heir').
export const has_claim = (c, from, to) => !!rel(c, from, to).wed && on(c, rel(c, from, to).claim);
function strike(c, from, to, d) {
  const K = DEALS[d.kind],
    until = c.t + d.days * DAY,
    r = link(c, from, to),
    mine = from === 'you' || to === 'you';
  let text = '',
    good = mine ? 'good' : '';
  if (K.per) {
    if (things(d.give)) r.flow.push({ gold: d.give.gold, goods: d.give.goods, until, ...(d.kind === 'goods' && { swap: 1 }) });
    if (things(d.want)) link(c, to, from).flow.push({ gold: d.want.gold, goods: d.want.goods, until, ...(d.kind === 'goods' && { swap: 1 }) });
  } else if (d.kind !== 'peace') {
    // the event peace carries the terms: wars.js moves what was agreed
    hand(c, from, to, d.give);
    hand(c, to, from, d.want);
  }
  // who gets more than he gives has asked a favour, and that is remembered
  const got = sum(value(c, to, d.want, K.per ? d.days : 1, 1).map((x) => x.n)) - sum(value(c, to, d.give, K.per ? d.days : 1, 1).map((x) => x.n));
  if (got > 0 && d.kind !== 'peace' && d.kind !== 'tribute') feel_add2(c, to, from, 'favour', 'Asked for a lot', -got * 1.5, 90);
  switch (d.kind) {
    case 'gift': {
      const n = sum(value(c, to, d.give, 1, 1).map((x) => x.n)) * 2.5;
      feel_add2(c, to, from, 'gift', 'Gifts', n * (at_war(c, from, to) ? 0.5 : 1), 34);
      power_event(c, { kind: 'gift', by: from, to, n: Math.round(n) });
      text = to === 'you' ? `${Name(c, from)} sends you a gift.` : `${Name(c, to)} takes the gift. "${say_line(c, to, 'gift')}"`;
      break;
    }
    case 'truce':
      both(c, from, to, (q) => (q.truce = until));
      text = `${Name(c, from)} and ${name(c, to)} promise ${n_many(d.days, 'day')} without attacks.`;
      break;
    case 'peace':
      // a letter from before the bomb is worth nothing after it
      if (cursed(c, from, to, d)) {
        if (from === 'you' || to === 'you') c.tell('deal', cursed(c, from, to, d), null, 'bad', 1);
        return { yes: false };
      }
      power_event(c, { kind: 'peace', by: from, to, n: d.days, x: { ...d.terms, ...peace_terms(d) } });
      return { yes: true };
    case 'trade':
      both(c, from, to, (q) => (q.pact.trade = EVER));
      text = `${Name(c, from)} and ${name(c, to)} open trade.`;
      break;
    case 'pass':
    case 'defend':
    case 'ally':
      both(c, from, to, (q) => (q.pact[d.kind] = until));
      if (d.kind === 'ally') both(c, from, to, (q) => (q.pact.pass = Math.max(q.pact.pass || 0, until)));
      text = `${Name(c, from)} and ${name(c, to)} agree: ${K.name.toLowerCase()} for ${n_many(d.days, 'day')}.`;
      break;
    case 'join_war':
      feel_add2(c, from, to, 'helped', 'Came to help in a war', 20);
      war_start(c, to, d.x, { key: 'oath', text: `Called by ${name(c, from)}` });
      text = `${Name(c, to)} joins the war against ${name(c, d.x)}.`;
      break;
    case 'marriage':
      power_event(c, { kind: 'wedding', by: from, to, x: d.x });
      text = `A wedding joins the houses of ${name(c, from)} and ${name(c, to)}.`;
      break;
    case 'claim':
      // the crown goes over by an oath, as after a surrender; realms.js pays the fifth, wars.js hears `yielded`
      Object.assign(holder(c, to), { state: 'vassal', over: from });
      r.claim = 0;
      text = `${Name(c, to)} ${to === 'you' ? 'swear' : 'swears'} loyalty to ${name(c, from)}: the houses are one family.`;
      if (to === 'you') good = 'bad';
      power_event(c, { kind: 'yielded', by: to, to: from, x: { pick: 'oath', key: 'claim' } });
      break;
    case 'goods':
      text = `${Name(c, from)} and ${name(c, to)} swap goods for ${n_many(d.days, 'day')}.`;
      break;
    case 'tribute':
      both(c, from, to, (q) => (q.truce = Math.max(q.truce, until)));
      feel_add2(c, to, from, 'tribute', 'Takes tribute', -10);
      text = `${Name(c, to)} ${to === 'you' ? 'pay' : 'pays'} ${name(c, from)} ${d.want.gold} gold a day for ${n_many(d.days, 'day')}.`;
      if (to === 'you') good = 'bad';
      break;
    case 'embargo':
      shut(c, to, d.x, until);
      text = `${Name(c, to)} ${to === 'you' ? 'stop' : 'stops'} trade with ${name(c, d.x)}.`;
      if (d.x === 'you') good = 'bad';
      break;
    case 'secret': {
      const s = seat_id(c, d.x);
      intel_set(c, from, s, 2);
      text = `${Name(c, to)} ${to === 'you' ? 'tell' : 'tells'} ${name(c, from)} what is stationed in ${c.places.get(s)?.name || 'the capital'}.`;
      break;
    }
    case 'sorry': {
      const w = worst(c, to, from);
      if (w) w.n /= 2;
      r.sorry = c.t;
      add_up(link(c, to, from));
      text = `${Name(c, to)} ${to === 'you' ? 'accept' : 'accepts'} the apology.`;
      break;
    }
    case 'league':
      text = `${Name(c, from)} and ${name(c, to)} swear a league against ${name(c, d.x)}.`;
      if (d.x === 'you') good = 'bad';
      break;
    case 'leave_league':
      text = `${Name(c, to)} leaves the league.`;
      break;
  }
  add_up(r);
  add_up(link(c, to, from));
  power_event(c, { kind: 'deal', by: from, to, n: d.days, x: { kind: d.kind, about: d.x } }); // join_war, league, leave_league: wars.js hears it here
  if (text) say(c, from, to, text, good);
  return { yes: true };
}
function shut(c, a, b, until) {
  // who lived on it? Looked at before the goods stop
  for (const [x, y] of [
    [a, b],
    [b, a],
  ]) {
    const r = link(c, x, y),
      L = Object.keys(KEYS).filter((g) => dep(c, y, g, x) > 0.4);
    r.cut = Object.fromEntries(L.map((g) => [g, 1]));
    r.cut_at = c.t;
    if (y === 'you' && L.length)
      c.tell(
        'deal',
        `Your ${L.map(good_name).join(' and ')} came from ${c.who(x)}. In ${CUT} days nothing that needs it can be made. Find another seller.`,
        null,
        'bad',
        2,
      );
  }
  link(c, a, b).embargo = until;
  both(c, a, b, (r) => {
    delete r.pact.trade;
    delete r.sold;
    r.flow = r.flow.filter((f) => !f.swap);
  });
}
// said without asking
function tell_him(c, from, to, d) {
  const r = link(c, from, to);
  if (d.kind === 'end') power_event(c, { kind: 'deal_broken', by: from, to, x: { kind: d.x, told: 1 } });
  if (d.kind === 'shut') {
    shut(c, from, to, EVER);
    say(
      c,
      from,
      to,
      `${Name(c, from)} ${from === 'you' ? 'stop' : 'stops'} all trade with ${name(c, to)}.`,
      to === 'you' ? 'bad' : '',
      to === 'you' ? 2 : 1,
    );
    power_event(c, { kind: 'deal', by: from, to, x: { kind: 'shut' } });
  }
  if (d.kind === 'open') {
    r.embargo = 0;
    say(c, from, to, `${Name(c, from)} ${from === 'you' ? 'open' : 'opens'} trade with ${name(c, to)} again.`);
  }
  if (d.kind === 'toll') {
    r.toll = +d.x;
    say(c, from, to, `${Name(c, from)} ${from === 'you' ? 'take' : 'takes'} ${+d.x} of every 100 gold as toll from ${name(c, to)}.`);
  }
  return { yes: true };
}

// ---------------------------------------------------------------- the order
function deal(c, cmd, by) {
  const to = cmd.to;
  if (!Object.hasOwn(DEALS, cmd.kind || '')) return no('What do you want from them?');
  if (!holder(c, by)) return no('Nobody listens to you.');
  if (!holder(c, to) || to === by) return no('Talk to whom?');
  const d = shape(c, by, to, cmd),
    K = DEALS[d.kind],
    bad = hindered(c, by, to, d);
  if (bad) return no(bad);
  if (K.one && d.kind !== 'gift')
    return { ok: true, why: warning(c, by, to, d), detail: { n: 99, yes: true, rows: [] }, act: () => tell_him(c, by, to, d) };
  const wait = Math.ceil(rel(c, by, to).talked + TALK - c.t);
  if (wait > 0) return no(`Your rider is still on the road. Wait ${n_many(wait, 'second')}.`);
  if (to === 'you' && d.kind === 'peace') {
    // he does not write cheaper than he would answer
    const R = ransom(c, by);
    if (!pays_enough(R, d.want)) {
      const at = seat_place(c, by),
        pl =
          R.place &&
          [...c.places.values()]
            .filter((q) => q.owner === 'you' && q.kind !== 'site' && !is_seat(c, q) && !q.siege)
            .sort((a, b) => (a.kind !== 'village') - (b.kind !== 'village') || dist(a.p, at.p) - dist(b.p, at.p) || (a.id < b.id ? -1 : 1))[0];
      if (R.place ? !pl : look(c, 'you', 'gold') < R.gold) return no('He wants more than you have.');
      Object.assign(d, { give: { gold: 0, goods: {}, place: '', men: 0 }, want: { gold: R.place ? 0 : R.gold, goods: {}, place: pl?.id || '', men: 0 } });
    }
  }
  if (d.kind === 'peace' && cursed(c, by, to, d)) return no(cursed(c, by, to, d));
  if (to === 'you') return letter(c, by, d);
  const s = deal_score(c, by, to, d);
  return {
    ok: true,
    why: s.why,
    cost: { ...(d.give.gold && { gold: d.give.gold }), ...d.give.goods },
    detail: { n: s.n, yes: s.yes, rows: s.rows, fix: s.fix, days: d.days },
    act: () => {
      both(c, by, to, (r) => (r.talked = c.t));
      if (s.yes) return strike(c, by, to, d);
      if (by === 'you') house.offer_kept(c, to, d);
      if (by === 'you') c.tell('deal', `${c.who(to)} says no. "${say_line(c, to, 'no')}"`, null, 'bad', 1);
      return { yes: false };
    },
  };
}
function warning(c, by, to, d) {
  if (d.kind === 'end')
    return d.x === 'trade' ? 'They will be a little annoyed.' : 'This breaks your word: your word is worth 10 less, and they will be angry.';
  if (d.kind === 'shut') return 'Both lose the gold of this trade, and they like you less every day.';
  if (d.kind === 'toll') return +d.x ? 'More gold for you. They will grumble.' : 'Their carts pass for nothing.';
  return DEALS[d.kind].line;
}

// A king asks you. One letter a king and two in all; what you answer is done in answered_deal.
function in_words(c, d) {
  const per = DEALS[d.kind].per ? ` a day for ${n_many(d.days, 'day')}` : '',
    list = (s) =>
      [
        s.gold && `${s.gold} gold`,
        ...Object.keys(s.goods).map((g) => `${s.goods[g]} ${good_name(g)}`),
        s.men && `${n_many(s.men, 'soldier')}`,
        c.places.get(s.place)?.name,
      ]
        .filter(Boolean)
        .join(' and '),
    a = list(d.give),
    b = list(d.want);
  return [a && `You get ${a}${per}.`, b && `You give ${b}${per}.`].filter(Boolean).join(' ');
}
function letter(c, by, d) {
  const open = [...(c.asks || []), ...(c.play?.wait || [])].filter((q) => q.kind === 'deal');
  if (d.kind === 'gift')
    return {
      ok: true,
      why: '',
      detail: { n: 99, yes: true, rows: [] },
      act: () => (both(c, by, 'you', (r) => (r.talked = c.t)), strike(c, by, 'you', d)),
    };
  if (open.some((q) => q.lord === by)) return no('Your last letter is not answered yet.');
  if (open.length >= 2) return no('Two letters wait there already.');
  const K = DEALS[d.kind],
    about = K.x ? ` (${c.who(d.x)})` : '',
    line = in_words(c, d);
  return {
    ok: true,
    why: '',
    detail: { n: 0, yes: false, rows: [], asked: true },
    act: () => {
      const id = ask_player(c, {
        kind: 'deal',
        lord: by,
        who: '',
        size: d.kind === 'claim' ? 3 : d.kind === 'peace' || d.kind === 'ally' ? 2 : 1,
        never: d.kind === 'claim',
        ttl: 240,
        text: new_words(
          c,
          ['offers', 'asks again', 'has not given up'].map(
            (w) => `${c.who(by)} ${w}: ${K.name.toLowerCase()}${about}. ${K.line}${line ? ' ' + line : ''}`,
          ),
        ),
        x: d,
        options: [
          { id: 'yes', text: 'Agree', help: line || K.line },
          { id: 'no', text: 'Say no', help: 'They like you a little less.' },
        ],
      });
      if (id) both(c, by, 'you', (r) => (r.talked = c.t));
      return { yes: false, asked: id || 0 };
    },
  };
}
add_ask('deal', {
  answer(c, q, o) {
    const d = q.x,
      by = q.lord;
    if (!d || !alive(c, by)) return;
    if (o.id !== 'yes') {
      feel_add2(c, by, 'you', 'refused', 'Turned down an offer', -4, 16);
      return;
    }
    const bad = hindered(c, by, 'you', d);
    if (bad) c.tell('deal', `Nothing came of it. ${bad}`, null, 'bad', 1);
    else strike(c, by, 'you', d);
  },
  late() {}, // silence is no insult
});
// The first words with a king. One of three ways to greet him; the last is what happens if you say nothing.
const HELLO = 8;
// each king is greeted in his own way: [the gift, asking for one, only a greeting, and what comes of that]
const WELCOME = {
  horse: ['Bring oats for the horses', 'Ask for a foal, or its price', 'Ride a mile beside them', 'They wave, and are gone.'],
  stone: ['Lay coins on the step', 'Ask what the gate is worth', 'Wipe your boots and go', 'It is written in the book. Nothing else happens.'],
  sea: ['Buy a round for the harbor', 'Ask for a discount in cash', 'Admire the ships', 'Admiring is free. Just this once.'],
  fen: ['Leave a gift by the water', 'Ask who pays for the nine nights', 'Say good night to the frogs', 'The frogs say nothing.'],
  ember: ['Throw a purse on the table', 'Ask for a share of the loot', 'Warm your hands and leave', 'Nobody burns anything. A good visit.'],
  star: ['Pay for a new lens', 'Ask what an answer is worth', 'Ask nothing at all', 'It is noted as unusual.'],
  frost: ['Bring something for the pot', 'Ask for furs, or their price', 'Eat, thank them, go', 'They nod. That is a long speech here.'],
  crown: ['Kiss the ring, and leave a purse', 'Ask what the ring would fetch', 'Bow, but not too deep', 'The court talks about it until supper.'],
};
function greet(c, id) {
  if (!alive(c, id) || at_war(c, 'you', id)) return;
  const cost = Math.round(20 * purse(c, 'you')),
    W = WELCOME[id] || ['Bring a gift', 'Ask for a gift', 'Greet and move on', 'Nothing changes.'];
  // three greetings in an hour of yours are letters; whoever else you meet is a line, and you can write to them at any time
  const b = c.play?.beat,
    now = pc(c);
  if (b) {
    b.met = (b.met || []).filter((t) => now - t < 3600);
    if (b.met.length >= 3)
      return c.tell('meet', `You meet ${c.who(id)} from ${kingdom_of(c, id).land}. "${say_line(c, id, 'meet')}"`, null, '', 2);
    b.met.push(now);
  }
  c.tell('meet', `You meet ${c.who(id)} from ${kingdom_of(c, id).land}.`, null); // the page stops here and shows the letter
  ask_player(c, {
    kind: 'meet',
    key: 'meet:' + id,
    never: true,
    lord: id,
    size: 3,
    ttl: 240,
    text: `You meet ${c.who(id)} from ${kingdom_of(c, id).land}. "${say_line(c, id, 'meet')}"`,
    x: { cost },
    options: [
      { id: 'gift', text: W[0], help: `Costs ${cost} gold. ${he(c, id)} likes you more: +${HELLO}.`, cost: { gold: cost } },
      { id: 'proud', text: W[1], help: `${he(c, id)} gives you up to ${2 * cost} gold and likes you less: -${HELLO}.` },
      { id: 'plain', text: W[2], help: W[3] },
    ],
  });
}
add_ask('meet', {
  never: true,
  gone: (c, q) => at_war(c, 'you', q.lord),
  answer(c, q, o) {
    const id = q.lord;
    if (!alive(c, id)) return;
    if (o.id === 'gift') {
      king(c, id).gold += q.x.cost; // the price is paid already
      feel_add2(c, id, 'you', 'hello', 'Came with a gift', HELLO);
      c.tell('deal', `${c.who(id)} takes the gift. "${say_line(c, id, 'gift')}"`, null, 'good', 1);
    }
    if (o.id === 'proud') {
      const n = move(c, id, 'you', 'gold', Math.floor(Math.min(2 * q.x.cost, look(c, id, 'gold') / 2)));
      feel_add2(c, id, 'you', 'hello', 'Asked for gold at the door', -HELLO);
      c.tell('deal', `${c.who(id)} hands you ${n} gold and says little.`, null, '', 1);
    }
  },
});
// A friend is attacked and you gave your word.
add_ask('oath', {
  answer: (c, q, o) => oath(c, 'you', q.x.friend, q.x.foe, o.id === 'yes'),
  late: (c, q) => oath(c, 'you', q.x.friend, q.x.foe, false),
  gone: (c, q) => !at_war(c, q.x.friend, q.x.foe),
  never: true,
});

export const RELATIONS_ops = { weight: { deal: 2 }, deal };

// ---------------------------------------------------------------- promises called in, kept and broken
function oath(c, who, friend, foe, comes) {
  if (!alive(c, who) || !alive(c, friend) || !alive(c, foe) || at_war(c, who, foe) || !at_war(c, friend, foe)) return;
  if (comes) {
    faith_add(c, who, 6, 'Helped a friend in war');
    feel_add2(c, friend, who, 'helped', 'Came to help in a war', 25);
    war_start(c, who, foe, { key: 'oath', text: `Swore to help ${name(c, friend)}` });
    say(
      c,
      who,
      friend,
      `${Name(c, who)} ${who === 'you' ? 'keep your' : 'keeps the'} word and ${who === 'you' ? 'join' : 'joins'} the war beside ${name(c, friend)}.`,
      friend === 'you' ? 'good' : '',
      friend === 'you' ? 2 : undefined,
    );
  } else power_event(c, { kind: 'deal_broken', by: who, to: friend, x: { kind: 'help' } });
}
const CALLS = 1500;
// He attacks a friend of yours, and no letter can ask you: a line, and it holds you to nothing
export const alone = (c, foe, friend) =>
  c.tell('deal', `${c.who(foe)} attacks ${c.who(friend)}. Your friend fights this one without you, and does not hold it against you.`, seat_of(c, friend)?.p || null, '', 1);
function call_friends(c, foe, friend) {
  for (const o of allies(c, friend)) {
    if (o === foe || at_war(c, o, foe)) continue;
    if (o !== 'you') {
      const n = kingdom_of(c, o).n.trust * 100 + rel(c, o, friend).feel * 0.5 - fear_of(c, o, foe) * 0.4 - (allies(c, o).includes(foe) ? 40 : 0);
      oath(c, o, friend, foe, n > 45);
      continue;
    }
    // he calls once for a war, not for each new enemy: four days between two calls of one friend, one day between those of two
    const called = c.play?.beat?.used;
    if (called) {
      if (c.t - (called['oath ' + friend] ?? -1e9) < 960 || c.t - (called.oath ?? -1e9) < 240) continue;
      called['oath ' + friend] = called.oath = c.t;
      // and no more than one such letter in 25 minutes of your own time: at 4x the wars of others come four times as fast. The next one is a line, and holds you to nothing
      if (pc(c) - (called['pc oath'] ?? -1e9) < CALLS) {
        alone(c, foe, friend);
        continue;
      }
      called['pc oath'] = pc(c);
    }
    const id = ask_player(c, {
      kind: 'oath',
      lord: friend,
      who: '',
      size: 3,
      ttl: 240,
      text: `${c.who(foe)} attacks ${c.who(friend)}. You gave your word to help.`,
      x: { friend, foe },
      options: [
        { id: 'yes', text: 'Keep your word', help: `War with ${c.who(foe)}. Your word is worth more: +6.` },
        { id: 'no', text: 'Stay at home', help: 'Your word is worth less: -15. The promise ends.' },
      ],
    });
    if (!id) alone(c, foe, friend);
  }
}
// what a broken promise costs: [faith, anger, text, counts as a broken word]
const BROKEN = {
  truce: [-25, -45, 'Broke a truce', 1],
  ally: [-35, -60, 'Attacked a friend', 1],
  defend: [-35, -60, 'Attacked a friend', 1],
  help: [-15, -30, 'Did not come when called', 1],
  told: [-10, -18, 'Ended a pact early', 0],
  trade: [0, -6, 'Ended the trade pact', 0],
  tribute: [-8, -14, 'Stopped paying', 0],
  swap: [-8, -14, 'Stopped paying', 0],
};
function broken(c, by, to, how) {
  let [faith, anger, text, bad] = BROKEN[how];
  // a spy's proof that he meant to betray you (spies.js)
  if (faith === -35 && c.spies?.proof?.some((p) => p.of === by && p.realm === to && p.key === 'betray' && c.t - p.t < 24 * DAY)) faith = -15;
  faith_add(c, by, faith, text);
  feel_add2(c, to, by, 'word', text, anger);
  if (!bad) return;
  note(c, by, 'broke');
  for (const o of c.lords.keys())
    if (o !== by && o !== to && rel(c, o, by).met) feel_add2(c, o, by, 'word', 'Broke a promise to another', how === 'help' ? -6 : -14);
}

// ---------------------------------------------------------------- what they hear (docs/FULL.md 8.1)
const HEAR = {
  // x.quiet: whoever tells the first meeting as a story of its own
  met(c, e) {
    if (!holder(c, e.by) || !holder(c, e.to) || e.by === e.to) return;
    const was = rel(c, e.by, e.to).met;
    meet(c, e.by, e.to);
    if (!was && !e.x?.quiet && (e.by === 'you' || e.to === 'you')) greet(c, e.by === 'you' ? e.to : e.by);
  },
  // by: whose ruler died. x.grown === false: no grown heir
  ruler_dead(c, e) {
    if (e.x?.grown !== false || !holder(c, e.by)) return;
    for (const o of everyone(c))
      if (o !== e.by && alive(c, o) && rel(c, o, e.by).wed) {
        link(c, o, e.by).claim = c.t + 12 * DAY;
        if (o === 'you')
          c.tell('deal', `${c.who(e.by)} left no grown heir. You married into that house: for 12 days you may claim the crown.`, null, 'good', 2);
      }
  },
  wedding(c, e) {
    if (!holder(c, e.by) || !holder(c, e.to)) return;
    both(c, e.by, e.to, (r) => {
      r.wed = 1;
      r.rows.wed = { text: 'Our houses are married', n: 15, now: 1 };
      add_up(r);
    });
  },
  war(c, e) {
    const { by, to } = e,
      key = e.x?.key || e.x || 'none';
    if (!holder(c, by) || !holder(c, to)) return;
    const r = rel(c, by, to),
      how = on(c, r.pact.ally) ? 'ally' : on(c, r.pact.defend) ? 'defend' : on(c, r.truce) ? 'truce' : '';
    if (!r.met) power_event(c, { kind: 'met', by, to });
    if (how && key !== 'oath') {
      broken(c, by, to, how);
      const w = war_of(c, by, to);
      if (w) (w.wrong ||= {})[to + '|' + by] = lately(c, by, 'broke', 24); // what peace costs him (terms_score)
      power_event(c, { kind: 'deal_broken', by, to, x: { kind: how, war: 1 } }); // for the others; it is reckoned already
    }
    if (key === 'none') {
      faith_add(c, by, -10, 'A war without a reason');
      for (const o of c.lords.keys()) if (o !== by && o !== to && rel(c, o, by).met) feel_add2(c, o, by, 'grab', 'Takes what it likes', -6);
    }
    feel_add2(c, to, by, 'war', 'Began a war', -30);
    both(c, by, to, (q) => {
      q.truce = 0;
      q.pact = {};
      q.flow = [];
      delete q.rows.truce;
      delete q.rows.pact;
      add_up(q);
    });
    if (key !== 'oath') call_friends(c, by, to);
  },
  peace(c, e) {
    if (!holder(c, e.by) || !holder(c, e.to)) return;
    const days = e.x?.truce || e.n || 6;
    both(c, e.by, e.to, (r) => (r.truce = Math.max(r.truce, c.t + days * DAY)));
    feel_add2(c, e.by, e.to, 'peace', 'Made peace', 12);
    feel_add2(c, e.to, e.by, 'peace', 'Made peace', 12);
    if (![e.by, e.to].includes('you')) return;
    const [mine, his] = e.by === 'you' ? [e.x?.give, e.x?.want] : [e.x?.want, e.x?.give];
    if (mine && (mine.gold || mine.place) && !(his?.gold || his?.place)) sold_peace(c, e.by === 'you' ? e.to : e.by, mine.place);
  },
  deal_broken(c, e) {
    const what = e.x?.kind || e.x;
    if (e.x?.war || !holder(c, e.by) || !holder(c, e.to)) return;
    broken(c, e.by, e.to, what === 'trade' ? 'trade' : e.x?.told ? 'told' : BROKEN[what] ? what : 'told');
    both(c, e.by, e.to, (r) => {
      if (what === 'truce') r.truce = 0;
      else if (what === 'help') (delete r.pact.ally, delete r.pact.defend);
      else delete r.pact[what];
    });
    if (what === 'tribute') link(c, e.to, e.by).truce = 0; // he paid to be left alone; his own word still binds him
    say(
      c,
      e.by,
      e.to,
      `${Name(c, e.by)} ${e.by === 'you' ? 'end' : 'ends'} ${PACTS[what] || 'the promise'} with ${name(c, e.to)}.`,
      e.to === 'you' ? 'bad' : '',
      e.to === 'you' ? 2 : 1,
    );
  },
  // by won, to lost; n and x.own = the part of the losers' and of the winners' soldiers that fell, 0..1
  fight_end(c, e) {
    if (!holder(c, e.by) || !holder(c, e.to)) return;
    if (!rel(c, e.by, e.to).met) power_event(c, { kind: 'met', by: e.by, to: e.to });
    feel_add2(c, e.to, e.by, 'blood', 'Killed soldiers of theirs', -3 - 11 * clamp(e.n || 0, 0, 1));
    feel_add2(c, e.by, e.to, 'blood', 'Killed soldiers of theirs', -3 - 7 * clamp(e.x?.own || 0, 0, 1));
  },
  taken(c, e) {
    if (c._given?.delete(e.place) || e.x?.asked || !holder(c, e.by)) return; // given, or joined of its own will
    const pl = c.places.get(e.place),
      big = pl?.kind === 'capital' || pl?.kind === 'castle';
    if (holder(c, e.to)) feel_add2(c, e.to, e.by, 'took', `Took ${pl?.name || 'a place'}`, big ? -60 : pl?.kind === 'site' ? -16 : -26);
    if (pl?.kind === 'capital' || e.x?.seat) note(c, e.by, 'took');
    if (pl?.kind !== 'site')
      for (const o of c.lords.keys())
        if (o !== e.by && o !== e.to && rel(c, o, e.by).met) feel_add2(c, o, e.by, 'grab', 'Takes what it likes', big ? -12 : e.to ? -3 : -4);
  },
  raid: (c, e) => feel_add2(c, e.to, e.by, 'raid', 'Raided them', -14),
  burnt: (c, e) => feel_add2(c, e.to, e.by, 'raid', 'Burned their homes', -18),
  orbit: (c, e) => e.to !== e.by && holder(c, e.to) && holder(c, e.by) && feel_add2(c, e.to, e.by, 'raid', 'Struck them from orbit', -25),
  starved: (c, e) => holder(c, e.to) && holder(c, e.by) && feel_add2(c, e.to, e.by, 'cruel', 'Starved their people', -15),
  blockade: (c, e) => feel_add2(c, e.to, e.by, 'raid', 'Closed their port', -10),
  cart_robbed: (c, e) => feel_add2(c, e.to, e.by, 'raid', 'Robbed their carts', -6),
  spy_caught: (c, e) => feel_add2(c, e.to, e.by, 'spy', 'Sent a spy', -Math.abs(e.n || 8)),
  nuke(c, e) {
    if (!holder(c, e.by)) return;
    if (![...everyone(c)].some((o) => o !== e.by && (holder(c, o).used || 0) > 0)) faith_add(c, e.by, -50, 'The first to use the bomb');
    for (const o of c.lords.keys()) feel_add2(c, o, e.by, 'bomb', 'Used the bomb', o === e.to ? -60 : -25);
  },
  fallen(c, e) {
    const id = c.lords.has(e.to) ? e.to : e.by;
    for (const o of everyone(c))
      if (o !== id && c.rel[key_of(o, id)]) both(c, o, id, (r) => ((r.pact = {}), (r.flow = []), (r.truce = 0), (r.embargo = 0), (r.claim = 0)));
  },
};
on_event('relations', (c, e) => HEAR[e.kind]?.(c, e));

// ---------------------------------------------------------------- one king's turn
// Reasons that are true only as long as they last carry `now` and are made new; the others fade.
function reasons(c, a, b, near) {
  const r = link(c, a, b),
    K = kingdom_of(c, a),
    put = (key, text, n) => (n = Math.round(n)) && (r.rows[key] = { text, n, now: 1 });
  for (const k in r.rows) if (r.rows[k].now) delete r.rows[k];
  put('border', 'Banners close to the border', -Math.min(25, 5 * near));
  if (K.near.includes(b === 'you' ? c.me : b)) put('old', 'Old quarrels between neighbors', -5);
  put('fear', 'Grows too strong', -fear_of(c, a, b) * 0.3);
  if (b === 'you' && look(c, 'you', 'gold') > 500 * purse(c, 'you')) put('gold', 'Your gold makes others hungry', -8 * K.n.greed);
  const enemy = [...c.lords.keys(), 'you'].find((o) => o !== a && o !== b && at_war(c, a, o) && at_war(c, b, o));
  if (enemy) put('foe', `Both fight ${enemy === 'you' ? 'you' : short(c, enemy)}`, 16);
  const friend = allies(c, a).find((o) => o !== b && at_war(c, b, o));
  if (friend) put('friend', `Fights a friend, ${friend === 'you' ? 'you' : short(c, friend)}`, -10);
  if (on(c, r.truce)) put('truce', 'The truce holds', 8);
  const p = r.pact;
  if (on(c, p.ally)) put('pact', 'Sworn friends', 15);
  else if (on(c, p.defend)) put('pact', 'Swore to help each other', 10);
  if (on(c, p.trade)) put('trade', 'Trade is good for both', 5);
  if (r.wed) put('wed', 'Our houses are married', 15);
  const toll = rel(c, b, a).toll;
  if (toll) put('toll', 'Takes a toll on the road', toll > 10 ? -10 : -4);
  const f = faith_of(c, b);
  if (f < 40) put('faith', 'A word worth little', -(40 - f) * 0.4);
  else if (f > 75) put('faith', 'Keeps every promise', 6);
  if (b === 'you') put('land', hard(c).feel > 0 ? 'A gentle land (your choice)' : 'A hard land (your choice)', hard(c).feel);
}
function fade(c, a, b, d) {
  const r = link(c, a, b),
    pride = kingdom_of(c, a).n.pride;
  if (on(c, rel(c, b, a).embargo)) {
    const w = (r.rows.embargo ||= { text: 'Stopped the trade', n: 0 });
    w.n = Math.max(-36, w.n - 6 * d);
  }
  for (const k in r.rows) {
    const w = r.rows[k];
    if (w.now || (k === 'embargo' && on(c, rel(c, b, a).embargo))) continue;
    w.n *= Math.pow(w.n < 0 ? 0.93 + 0.03 * pride : 0.95, d);
    if (Math.abs(w.n) < 1) delete r.rows[k];
  }
}
function pay(c, a, b, d) {
  const r = rel(c, a, b);
  if (!r.flow?.length) return;
  for (const f of [...r.flow]) {
    let ok = look(c, a, 'gold') >= f.gold * d;
    for (const g in f.goods) ok &&= look(c, a, g) >= f.goods[g] * d;
    if (on(c, f.until) && ok) {
      move(c, a, b, 'gold', f.gold * d);
      for (const g in f.goods) move(c, a, b, g, f.goods[g] * d);
      continue;
    }
    r.flow.splice(r.flow.indexOf(f), 1);
    // the other half of a swap ends with it
    const s = rel(c, b, a),
      half = f.swap ? s.flow.findIndex((x) => x.swap && x.until === f.until) : -1;
    if (half >= 0) s.flow.splice(half, 1);
    if (on(c, f.until)) power_event(c, { kind: 'deal_broken', by: a, to: b, x: { kind: f.swap ? 'swap' : 'tribute' } });
  }
}
const sworn = (c, id) =>
  everyone(c).some((o) => {
    const r = o !== id && c.rel[key_of(id, o)];
    return r && (on(c, r.truce) || on(c, r.pact.defend) || on(c, r.pact.ally) || on(c, r.pact.pass) || r.flow.length);
  });
// A promise kept for a season is worth 2, however many there are.
function keep(c, id) {
  const h = holder(c, id);
  if (!sworn(c, id)) h.kept = c.t;
  else if (c.t - (h.kept ??= c.t) >= SEASON) {
    h.kept = c.t;
    faith_add(c, id, 2, 'Kept a promise for a season');
  }
}
export function relations_step(c, id, dt) {
  const l = king(c, id);
  if (!l?.alive) return;
  const d = dt / DAY,
    seat = seat_place(c, id),
    near = {};
  if (seat)
    for (const q of c.places.values())
      if (q.owner && q.owner !== id && q.kind !== 'site' && !is_seat(c, q) && dist(q.p, seat.p) < 90) near[q.owner] = (near[q.owner] || 0) + 1;
  // his farms: what he can spare of food
  const farms = [...c.places.values()].filter((q) => q.owner === id && q.kind === 'village' && !q.siege).length,
    G = (l.goods ||= {});
  G.food = seat?.siege ? Math.max(0, (G.food ?? 60) - 20 * d) : Math.min(200, (G.food ?? 60) + 6 * farms * d);
  corners(c, id);
  corners(c, 'you');
  for (const b of everyone(c)) {
    const S = c.rel[key_of(id, b)]?.sold;
    for (const g in S) if ((S[g] *= Math.exp(-d / 3)) < 0.1) delete S[g];
    if (b === id || !alive(c, b) || !rel(c, id, b).met) continue;
    both(c, id, b, (r) => r.embargo && !on(c, r.embargo) && (r.embargo = 0)); // others ask only whether there is one
    fade(c, id, b, d);
    reasons(c, id, b, near[b] || 0);
    add_up(link(c, id, b));
    pay(c, id, b, d);
    if (b !== 'you') continue;
    pay(c, 'you', id, d);
    if (on(c, rel(c, 'you', id).pact.trade)) store(c, 'you').gold += pact_worth(c, 'you') * d;
  }
  keep(c, id);
  keep(c, 'you'); // goes by the clock, so it does not matter how often it is asked
}

// ---------------------------------------------------------------- what a sensible player does here, one order a call
const HABITS = {
  diplomat: ['trade', 'truce', 'defend', 'ally', 'marriage'],
  steady: ['trade', 'truce', 'defend'],
  builder: ['trade', 'truce'],
  slow: ['trade'],
  delegator: ['trade'],
  raider: [],
  gambler: ['trade'],
};
export function bot_words(c, style = 'steady') {
  const list = HABITS[style] || HABITS.steady,
    gold = look(c, 'you', 'gold');
  for (const l of c.lords.values()) {
    const r = rel(c, 'you', l.id);
    if (!l.alive || !r.met || c.t - r.talked < 240) continue;
    for (const kind of list) {
      const o = c.preview({ do: 'deal', to: l.id, kind });
      if (!o.ok) continue;
      if (o.yes) return c.do({ do: 'deal', to: l.id, kind });
      if (o.fix?.gold && o.fix.gold < gold * (style === 'diplomat' ? 0.35 : 0.15))
        return c.do({ do: 'deal', to: l.id, kind, give: { gold: o.fix.gold } });
      break; // first this, then the next
    }
  }
  return null;
}
