// The city sums of a place you hold: work, food, mood, homes, soldiers in training, mending. Amounts "a day" are days of the game.
// Every sum has one home here: a function that only looks and changes nothing (jobs_of, flows, mood_of, grow_of). city_step uses what they say;
// explain.js calls the same ones with R, a book in which they write down every part: {food: [{text, n}], ...}.
import { hero_does, house } from './leaf.js';
import { GOODS } from './leaf.js';
import { of_place } from './walls.js';
import {
  add_benefits,
  builders,
  milling,
  output,
  rate_of,
  service,
  drill,
  smith,
  forget,
  base,
  gain_of,
  era_of,
  heart_gold,
  PULL,
} from './upgrade.js';
import { ERA } from './eras.js';
import { Defs } from './defs.js';
import { frost } from './difficulty.js';
import { folk_flow, folk_mood, folk_grow, folk_pace, folk_mend } from './people.js';
import { extras, mouths, share_out, halves, joined, VILLAGE } from './realm.js';
import { ART, has as knows, jobs_in, work_share, rooms_more, art_flow, art_mood } from './research.js';
import { wonder_of, work_hands, wonder_flow, wonder_mood, wonder_grow } from './wonders.js';
import { world } from './slots.js';
import { perk } from './power/kingdoms.js';
import { fx } from './ages.js';
import { even, take, kitchen, food_step, rests, eats, ration, table_mood, kinds, WORD, list, food_needs } from './food.js';
import { seat_id } from './seat.js';
import { known_place } from './fog.js';

const C = Defs.CITY,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export { GOODS };
export const ORDER = ['farm', 'woodcutter', 'quarry', 'market', 'mill', 'mine', 'tavern', 'chapel', 'smithy', 'scriptorium'];
// the food chains came later: they find their hands after the millers, also in cities that were saved before
export const TRADES = ['bakery', 'butcher', 'pasture', 'hunter', 'fisher', 'dairy', 'orchard', 'smokehouse', 'hopfield', 'brewery'];
ORDER.splice(ORDER.indexOf('mill') + 1, 0, ...TRADES);
export function all_trades(order) {
  if (TRADES.some((k) => !order.includes(k))) order.splice(order.indexOf('mill') + 1, 0, ...TRADES.filter((k) => !order.includes(k)));
  if (!order.includes('scriptorium')) order.push('scriptorium');
  return order;
}
export const count = (u) => {
  let n = 0;
  for (const k in u) n += u[k];
  return n;
};
export const store0 = () => ({ food: 0, wood: 0, stone: 0, iron: 0, gold: 0 });

export function make_place(q) {
  // q = what the land says about it
  return {
    id: q.id,
    name: q.name,
    kind: q.kind,
    p: { ...q.p },
    r: q.r || 10,
    rim: { home: 24, castle: 24, ruin: 13, village: 13, site: 8 }[q.kind] || 12,
    good: q.good || '',
    yields: {},
    militia: 0,
    craft: q.craft || '',
    owner: q.owner || '',
    first: q.owner || '',
    people: 0,
    room: 0,
    mood: 55,
    why: [],
    grief: 0,
    joy: 0,
    joy_why: '',
    store: store0(),
    flow: store0(),
    jobs: [],
    order: [...ORDER],
    want: {},
    tax: 2,
    garrison: {},
    queue: [],
    hero: '',
    rule: '',
    rule_t: 0,
    food_days: 0,
    siege: null,
    cap: { food: 0, goods: 0 },
    base: {},
    level: 1,
    beds: 0,
    hungry: 0,
    cold: false,
    mending: false,
    mend_w: 0,
    sent: 0,
    feel: 0,
    unrest: 0,
    grow: 0,
    cut: 0,
    fear: 0,
    robbed: 0,
  };
}

// What stands in a place: {farm: 3, ...} plus the sum of how well each trade's spots suit it.
export function stands(c, pl) {
  const key = c.land.plan_rev,
    era = era_of(c, pl.owner);
  let s = c._stands.get(pl.id);
  if (s && s.key === key && (s.era ?? era) === era) return s;
  // Something was built somewhere in the land: when nothing here has changed, what was added up is still right.
  if (s && same_here(c, pl, s.sig)) {
    s.key = key;
    return s;
  }
  s = { key, era, mod: {}, need: 0, n: {}, good: {}, work: {}, ids: {}, stage: 1, beds: 0, homes: 0, rooms: 0, lv: [0, 0, 0, 0] };
  for (const k in pl.base) {
    s.n[k] = pl.base[k];
    s.good[k] = s.work[k] = pl.base[k];
    if (k === 'house') {
      s.homes += pl.base[k];
      s.rooms += pl.base[k] * C.house[2];
      s.lv[2] += pl.base[k];
      s.rooms += pl.base[k] * rooms_more(c, 2);
    }
  }
  for (const k in pl.base) if (k !== 'house') for (let i = 0; i < pl.base[k]; i++) add_benefits(s, { sub: k, level: 1 });
  for (const q of of_place(c.land, pl.id)) {
    if (q.dead || q.place !== pl.id) continue;
    if (q.kind === 'keep') {
      s.stage = q.stage;
      continue;
    }
    if (q.kind !== 'house') continue;
    const k = q.sub;
    add_benefits(s, q);
    (s.ids[k] ||= []).push(q.id);
    s.n[k] = (s.n[k] || 0) + 1;
    if (Defs.HOUSE[k]?.tag?.homes) s.rooms += Defs.HOUSE[k].tag.homes; // a spire
    if (Defs.HOUSE[k]?.tag) for (const t in Defs.HOUSE[k].tag) (s.tag ||= {})[t] = (s.tag[t] || 0) + Defs.HOUSE[k].tag[t];
    s.work[k] = (s.work[k] || 0) + output(q); // like n, but an improved one counts for more
    if ((q.era || 0) > 1 && k !== 'house' && trade_of(k)) {
      // machines: how much of the work hangs on power, and how much power they want
      s.mod[k] = (s.mod[k] || 0) + output(q);
      s.need += ERA.power[q.era];
    }
    s.good[k] = (s.good[k] || 0) + output(q) * (LOOKS.has(k) ? (pl.yields[q.id] ?? ((s.raw = true), suits(c, k, q.p))) : 1);
    if (k === 'house') {
      s.homes++;
      s.rooms += gain_of(q, 'rooms') + rooms_more(c, q.level || 1);
      s.lv[q.level || 1]++;
    }
  }
  for (const k of ['hunter', 'fisher'])
    if (s.ids[k]?.length > 1)
      s.good[k] = s.ids[k].reduce(
        (a, id) => a + output(c.land.pieces.get(id)) * (pl.yields[id] ?? suits(c, k, c.land.pieces.get(id).p)) * alone(c, k, c.land.pieces.get(id).p, s.ids[k], id),
        0,
      );
  s.sig = [];
  same_here(c, pl, s.sig, true);
  c._stands.set(pl.id, s);
  // c._stands.rev: another number whenever some place has more or fewer of a kind than before (ages.js)
  let was = '';
  for (const k in s.n) was += k + s.n[k] + ',';
  const M = (c._stands.was ||= new Map());
  if (M.get(pl.id) !== was) {
    M.set(pl.id, was);
    c._stands.rev = ++stands_rev;
  }
  return s;
}
let stands_rev = 0; // one count for all campaigns, so that a copy made for a preview never has the number of the real one
// All that stands() reads, as a flat list: writes it down, or says whether it is still the same.
function same_here(c, pl, L, write = false) {
  let i = 0,
    same = true;
  const put = (v) => {
    if (write) L[i] = v;
    else if (L[i] !== v) same = false;
    i++;
  };
  put(rooms_more(c, 2));
  put(era_of(c, pl.owner));
  for (const k in pl.base) {
    put(k);
    put(pl.base[k]);
  }
  for (const q of of_place(c.land, pl.id)) {
    if (q.dead || q.place !== pl.id) continue;
    if (q.kind === 'keep') {
      put(q);
      put(q.stage);
    } else if (q.kind === 'house') {
      put(q);
      put(q.sub);
      put(q.level);
      put(q.path);
      put(q.era);
      put(rate_of(q));
    }
    if (!same) return false;
  }
  return same && L.length === i;
}
// 0.3..1.5: how well this ground suits a trade. Kept in the place, because woods grow thin.
export const LOOKS = new Set(['woodcutter', 'quarry', 'farm', 'mine', 'pasture', 'hunter', 'fisher', 'orchard', 'hopfield']);
export function suits(c, kind, p) {
  const y = c.land.yield_at(kind, p);
  return kind === 'woodcutter'
    ? clamp(y, 0.3, 1.1)
    : ['farm', 'pasture', 'orchard', 'hopfield', 'hunter', 'fisher'].includes(kind)
      ? y
      : clamp(0.5 + y * 0.6, 0.5, 1.2);
}
// hunters in one wood and fishers at one water share what is there
export function alone(c, kind, p, ids, me = 0) {
  let n = 0;
  for (const id of ids || [])
    if (id !== me) {
      const q = c.land.pieces.get(id);
      if (q && Math.hypot(q.p.x - p.x, q.p.y - p.y) < C.trade[kind].apart) n++;
    }
  return 1 / (1 + 0.6 * n);
}
// What the ground of a new house gives is written down here, in the step: stands() is also asked by previews and open pages, and looking must not change the game.
function learn_ground(c, pl, s) {
  for (const k in s.ids) if (LOOKS.has(k)) for (const id of s.ids[k]) pl.yields[id] ??= suits(c, k, c.land.pieces.get(id).p);
  c._stands.delete(pl.id);
  return stands(c, pl);
}
function look_wild(c, pl, s) {
  // one hut after another: is there still game, is there still water?
  const L = [...(s.ids.hunter || []), ...(s.ids.fisher || [])];
  if (!L.length) return;
  const q = c.land.pieces.get(L[(pl.eye2 = ((pl.eye2 || 0) + 1) % L.length)]),
    y = suits(c, q.sub, q.p);
  if (y !== pl.yields[q.id]) {
    pl.yields[q.id] = y;
    c._stands.delete(pl.id);
  }
}
function look_again(c, pl, s) {
  // one woodcutter after another: how thick is his wood now?
  const ids = s.ids.woodcutter;
  if (!ids?.length) return;
  const id = ids[(pl.eye = ((pl.eye || 0) + 1) % ids.length)],
    q = c.land.pieces.get(id);
  pl.yields[id] = suits(c, 'woodcutter', q.p);
  c._stands.delete(pl.id);
  if (pl.yields[id] <= 0.32 && c.t > (pl.thin || 0)) {
    pl.thin = c.t + 900;
    c.tell(
      'build',
      `The wood near a woodcutter of ${pl.name} is nearly gone. Trees grow back in two years, or build another where it is thick.`,
      q.p,
      'warn',
    );
  }
}
export const has = (c, pl, k) => stands(c, pl).n[k] || 0;
// The one door for food that leaves the stores of a place (armies, feasts, gifts). good 0..1 = how well it feeds the spirit.
export function take_food(c, pl, n) {
  return take(c, pl, n);
}

export function beds(c, pl, s = null) {
  s ||= stands(c, pl);
  const more = c.full ? world().world_beds(c, pl) : 0;
  if (pl.kind === 'site' || pl.kind === 'village')
    return Math.floor((c.full ? perk(c, pl.owner, 'men') : 1) * (more + 4 + Math.floor(s.up?.guard || 0) + Math.floor(s.up?.beds ?? (s.n.barracks || 0) * Defs.HOUSE.barracks.room) + (s.tag?.beds || 0)));
  return Math.floor((c.full ? perk(c, pl.owner, 'men') : 1) * (
    more +
    (pl.kind === 'ruin' && !s.ids.house ? 12 : Defs.KEEP.stages[(s.stage || 1) - 1].room) +
    Math.floor(s.up?.beds ?? (s.n.barracks || 0) * Defs.HOUSE.barracks.room) +
    (s.tag?.beds || 0)
  ));
}

// The buildings of the later ages have hands too. Their row in the table of trades is made when it is first asked for, from what the ages say about them,
// and is not enumerable: lists that run over all trades stay those of the old valley.
export function trade_of(k) {
  if (C.trade[k]) return C.trade[k];
  const H = Defs.HOUSE[k];
  if (!H?.age || !H.jobs) return null;
  Object.defineProperty(C.trade, k, { value: { name: H.name, jobs: H.jobs, later: true }, enumerable: false });
  return C.trade[k];
}
export const PLANTS = ['coalplant', 'oilplant', 'reactor', 'wind', 'fusion']; // what makes power finds its hands first
// those that stand here and are not in the order of the place yet
const later = (pl, s) => Object.keys(s.n).filter((k) => s.n[k] && trade_of(k)?.later && !pl.order.includes(k));
const in_order = (pl, s) => {
  const L = later(pl, s);
  return L.length ? [...L.filter((k) => PLANTS.includes(k)), ...pl.order, ...L.filter((k) => !PLANTS.includes(k))] : pl.order;
};
// Who works where. pl = the place, or something that looks like it (explain.js asks "what if").
export function jobs_of(c, pl, s, season = c.season) {
  let left = Math.floor(pl.people * work_share(c)) - pl.queue.length - builders(pl) - work_hands(c, pl);
  const seen = {};
  for (const k of in_order(pl, s)) {
    const t = trade_of(k),
      max = t ? (s.n[k] || 0) * jobs_in(c, k) : 0;
    if (!max) continue;
    let want = Math.min(max, pl.want[k] ?? max);
    if (rests(k, season)) want = 0; // nothing grows: those hands go elsewhere
    const n = clamp(want, 0, Math.max(0, left));
    left -= n;
    seen[k] = { id: k, name: t.name, n, max };
  }
  const blocks = c.full ? world().world_hands(c, pl, left) : 0; // districts take whom nobody else needs
  left -= blocks;
  return {
    seen,
    jobs: [...ORDER, ...Object.keys(seen).filter((k) => C.trade[k].later)].filter((k) => seen[k]).map((k) => seen[k]),
    idle: Math.max(0, left),
    blocks,
  };
}
const NOTHING = { grain: 0, flour: 0, bread: 0, meat: 0, smoked: 0, fish: 0, fruit: 0, cheese: 0, hops: 0, beer: 0, plain: 0 };
const note = (R, k, text, n) => {
  if (R && n) (R[k] ||= []).push({ text, n });
};

function village_flow(c, pl, s, season, R) {
  const how = pl.rule === 'hard' ? (c.full ? 1.2 : 1.5) : pl.rule === 'local' ? 0.7 : 1,
    m = clamp(pl.mood / 55, 0.3, 1.15) * how * (pl.siege ? 0 : 1),
    f = store0(),
    size = Math.min(VILLAGE, pl.people) / 28;
  f.food = [10, 12, 30, 2][season] * m * size;
  f.gold = 11 * m * size;
  f.wood = 9 * m * size;
  if (R) for (const k of ['food', 'gold', 'wood']) note(R, k, k === 'food' ? 'The village fields' : 'The village', f[k]);
  // Village fields share the village harvest, and one mill grinds for four farms, as at home. Without improvements this adds nothing.
  const meals = (farms, mills, more) => farms + Math.min(farms, mills * C.trade.mill.farms) * more,
    was = meals(s.n.farm || 0, s.n.mill || 0, C.trade.mill.more);
  const more = was ? f.food * (meals(s.work.farm, s.work.mill || 0, milling(s)) / was - 1) : 0;
  f.food += more;
  note(R, 'food', 'Better fields and mills', more);
  const x = pl.craft;
  if (x) {
    const n = { food: 14, wood: 22, stone: 18, iron: 7, gold: 9 }[x] * m * size;
    f[x] += n;
    if (R) note(R, x, 'What they are best at', n);
  }
  return f;
}
export const SITE_DAY = { wood: 90, food: 60, iron: 24, stone: 70 }; // with a guard of three, half without
function site_flow(pl) {
  const m = count(pl.garrison) >= 3 ? 1 : 0.5,
    f = store0();
  f[pl.good || 'stone'] = SITE_DAY[pl.good || 'stone'];
  for (const k in f) f[k] *= pl.siege ? 0 : m;
  return f;
}

// What comes in and what goes out in a day.
// The first days of a campaign go faster: fresh land, sharp axes. Whole for five days, gone after ten. Only at home.
export const fresh = (c, pl) =>
  pl.id === seat_id(c) && pl.owner === 'you' && !pl.siege ? Math.min(1, Math.max(0, (10 * C.day - c.t) / (5 * C.day))) : 0;
export const FRESH = { wood: 0.6, stone: 0.6, food: 0.35 };
// What a place gives of what it could: less while its people are not calm, and machines wait for power (pl.power, reckoned in worldsum.js).
const CHAINS = ['mill', 'bakery', 'butcher', 'dairy', 'brewery'];
export const calm_part = (c, pl) => (c.full && pl.owner === 'you' && pl.kind !== 'site' ? clamp((pl.calm ?? 100) / 100, 0.25, 1) : 1);
const power_part = (c, pl) => (c.full && pl.owner === 'you' && pl.power ? pl.power.part : 1);
function slower(s, calm, power, more) {
  const o = { ...s, good: { ...s.good }, work: { ...s.work }, up: { ...s.up } };
  for (const k in s.good) {
    const m = (more?.[k]?.x || 1) * calm * (1 - (1 - power) * (s.work[k] ? Math.min(1, (s.mod?.[k] || 0) / s.work[k]) : 0));
    o.good[k] *= m;
    if (CHAINS.includes(k) && o.up[k + 'More']) o.up[k + 'More'] *= m; // it is counted for each unit of good
  }
  return o;
}
const as_if = (pl, more) => Object.assign(Object.create(pl), more);
export function flows(c, pl, s, R = null, season = c.season) {
  const calm = calm_part(c, pl),
    power = power_part(c, pl),
    more = c.full && pl.owner === 'you' && pl.kind !== 'site' ? world().world_rate(c, pl, s) : null; // what inventions and works add to a day's work
  if (!R || (calm === 1 && power === 1 && !more)) return flows_of(c, pl, s, R, season, calm, power, more);
  // the rows of a calm place with all the power it needs and nothing invented, and then what is more or missing, each in one row
  const at_ease = as_if(pl, { calm: 100 }),
    all = flows_of(c, at_ease, s, R, season, 1, 1, null).f,
    wise = more ? flows_of(c, at_ease, s, null, season, 1, 1, more).f : all,
    dark = power < 1 ? flows_of(c, at_ease, s, null, season, 1, power, more).f : wise,
    o = flows_of(c, pl, s, null, season, calm, power, more);
  for (const k of GOODS) {
    note(R, k, wise[k] < all[k] ? 'Your people aren’t farmers: less output for the work' : 'Your inventions and your people: more from the same work', wise[k] - all[k]);
    note(R, k, `Not enough power: machines run at ${Math.round(power * 100)}%`, dark[k] - wise[k]);
    note(R, k, `Not calm: they work at ${Math.round(calm * 100)}%`, o.f[k] - dark[k]);
  }
  return o;
}
export const crowd_of = (c) => ERA.crowd[c.full ? era_of(c, 'you') : 0]; // so many soldiers double the pay of each
// What a soldier costs times his wage: the size of the army, the age (gold is worth less in each, ERA.cost), and places that are not calm.
// The last two come from worldsum.js every ten seconds.
const pay_parts = (c) => [c.wage_rise(), (c.full && c.vault?.sum?.wage) || 1, (c.full && c.vault?.sum?.strain) || 1];
export const pay_rate = (c) => pay_parts(c).reduce((a, b) => a * b, 1);
function flows_of(c, pl, s, R, season, calm, power, more) {
  const f = store0(),
    men = count(pl.garrison),
    o = { f, men, seen: null, jobs: pl.jobs, idle: pl.idle, room: pl.room };
  if (pl.kind === 'site') {
    Object.assign(f, site_flow(pl));
    if (R) for (const k in f) note(R, k, men >= 3 ? 'The workers here' : 'The workers, at half speed: 3 soldiers must stand guard', f[k]);
  } else {
    // a village lives as it always did (that goes to its yard, and home by cart), and whoever came later works, eats and pays as in the city
    const small = pl.kind === 'village',
      all = s,
      who = small ? extras(pl) : pl.people;
    let crew = pl;
    if (small) {
      const [was, more] = halves(pl, s);
      o.yard = village_flow(c, pl, was, season, R);
      s = more;
      crew = Object.create(pl);
      crew.people = who + Defs.REALM.village.spare / C.workers;
      if (calm < 1) for (const k of GOODS) o.yard[k] *= calm;
    }
    if (calm < 1 || power < 1 || more) o.s = s = slower(s, calm, power, more); // o.s: for sums that run the kitchen again (food.js)
    const w = jobs_of(c, crew, s, season),
      j = w.seen,
      at = (k) => (j[k] ? j[k].n * (s.good[k] / s.n[k]) : 0),
      T = C.trade,
      out = pl.siege ? 0.35 : 1;
    o.seen = j;
    o.jobs = w.jobs;
    if (small) w.idle = Math.max(0, w.idle - Defs.REALM.village.spare);
    o.idle = w.idle;
    const K = (o.kitchen = kitchen(c, pl, s, j, season, pl.larder || NOTHING, R));
    o.forage = season < 3 ? o.idle * C.forage * out : 0;
    o.eat = mouths(pl, men) * eats(pl);
    const Y = fresh(c, pl);
    o.fresh = Y ? K.made * FRESH.food * Y : 0;
    f.food = K.made - K.spoils + o.forage + o.fresh;
    note(R, 'food', 'Idle hands gather food', o.forage);
    note(R, 'food', 'Fresh land: the first days give more', o.fresh);
    f.wood = ((at('woodcutter') / T.woodcutter.jobs) * T.woodcutter.day + o.idle * C.gather) * out - K.wood;
    f.stone = (at('quarry') / T.quarry.jobs) * T.quarry.day * out;
    f.iron = (at('mine') / T.mine.jobs) * T.mine.day * out;
    if (R) {
      note(R, 'wood', 'Woodcutters', (at('woodcutter') / T.woodcutter.jobs) * T.woodcutter.day * out);
      note(R, 'wood', 'Idle hands gather wood', o.idle * C.gather * out);
      note(R, 'stone', 'Quarries', f.stone);
      note(R, 'iron', 'Mines', f.iron);
    }
    if (Y)
      for (const [k, t] of [
        ['wood', 'woodcutter'],
        ['stone', 'quarry'],
      ]) {
        const n = (at(t) / T[t].jobs) * T[t].day * out * FRESH[k] * Y;
        f[k] += n;
        note(R, k, 'Fresh land: the first days give more', n);
      }
    if (j.market) {
      const m = Math.min(1, j.market.n / T.market.jobs / Math.max(1, s.n.market)) * (c.full ? perk(c, pl.owner, 'trade') : 1);
      f.gold += m * trade_gold(c, pl, s.good.market, R, m * out, small) * out;
    }
    art_flow(c, s, j, f, out, season, R, note);
    wonder_flow(c, pl, f, R, note);
    o.room = small ? VILLAGE + all.rooms - (pl.old?.house || 0) * C.house[1] : C.keep_room + s.rooms;
    // the full game adds its own: goods a day (each with its rows by note(R, good, text, n)), and rooms
    if (c.full) {
      const own = world().world_flow(c, pl, { s, jobs: j, out, season, f, hands: w.blocks }, R, note);
      for (const k in own) f[k] = (f[k] || 0) + own[k];
      o.room += world().world_rooms(c, pl, s);
    }
    const tax = who * (c.full ? perk(c, pl.owner, 'tax') : 1) * C.tax[pl.tax].gold * (pl.rule === 'hard' ? (c.full ? 1.2 : 1.5) : pl.rule === 'local' ? 0.7 : 1) * (pl.siege ? 0.6 : 1) * calm;
    f.gold += tax;
    if (R) note(R, 'gold', `${C.tax[pl.tax].name} tax from ${Math.round(who)} ${Math.round(who) === 1 ? 'person' : 'people'}`, tax);
    const richer = tax * (ERA.purse[era_of(c, pl.owner)] - 1),
      sights = c.full ? heart_gold(c, pl) * calm : 0;
    f.gold += richer + sights;
    // banks and exchanges: a percent on what people pay
    if (c.full && pl.owner === 'you')
      for (const x of world().world_gold(c, pl)) {
        const n = ((tax + richer) * x.n) / 100;
        f.gold += n;
        note(R, 'gold', x.text, n);
      }
    note(R, 'gold', 'People are richer in this age', richer);
    note(R, 'gold', 'Visitors come to see the old town', sights);
    if (small) for (const k of GOODS) f[k] += o.yard[k];
    else folk_flow(c, pl, f, tax, R, note);
    if (season === 3) {
      const w = who * C.winter_wood * frost(c) * (c.full ? perk(c, pl.owner, 'cold') : 1);
      f.wood -= w;
      if (R) note(R, 'wood', frost(c) > 1 ? 'Fires in a hard winter' : 'Fires in winter', -w);
    }
  }
  // what a big realm costs to run (eras.js TOWN), from worldsum.js every ten seconds
  const town = c.full && pl.owner === 'you' && pl.kind !== 'site' ? c.vault?.sum?.town || 0 : 0;
  if (town && f.gold > 0) {
    note(R, 'gold', 'Streets, schools and clerks of a big realm', -f.gold * town);
    f.gold *= 1 - town;
  }
  const shut = c.full && pl.owner === 'you' ? house.shut(c, 'you') : 0; // the great bomb, nuke.js
  if (shut && f.gold > 0) {
    note(R, 'gold', 'Nobody trades with whoever used the great bomb', -f.gold * shut);
    f.gold *= 1 - shut;
  }
  const M = c.full && pl.owner === 'you' && pl.id === seat_id(c) ? c.vault?.sum?.machines : null;
  if (M?.gold) {
    note(R, 'gold', `Crews and docks of ${M.n} ${M.n === 1 ? 'ship or plane' : 'ships and planes'}`, -M.gold);
    f.gold -= M.gold;
  }
  // mouths and wages
  if (pl.kind !== 'site') {
    const m = eats(pl),
      eat = (mouths(pl, men) - men) * m;
    f.food -= eat + men * m;
    if (R) {
      note(R, 'food', 'Your people eat', -eat);
      note(R, 'food', 'Your soldiers eat', -men * m);
    }
  }
  const [many, age, strain] = pay_parts(c),
    pay = many * age * strain;
  let here = 0,
    away = 0,
    out = 0;
  for (const k in pl.garrison) {
    const n = pl.garrison[k] * (C.wage[k] || 0);
    f.gold -= n * pay;
    here += n;
  }
  if (pl.id === seat_id(c))
    for (const a of c.armies.values())
      if (a.owner === 'you') {
        const u = a.sea ? a.cargo?.units : a.units; // who is aboard is paid too
        for (const k in u) {
          const n = u[k] * (C.wage[k] || 0);
          f.gold -= n * pay;
          away += n;
          out += u[k];
        }
      }
  if (R) {
    note(R, 'gold', `Wages of ${men} ${men === 1 ? 'soldier' : 'soldiers'} here`, -here);
    note(R, 'gold', `Wages of ${out} ${out === 1 ? 'soldier' : 'soldiers'} in your armies`, -away);
    note(R, 'gold', `A large army costs more pay (${Math.round((many - 1) * 100)}% more)`, -(here + away) * (many - 1));
    note(R, 'gold', 'Everybody earns more in this age, soldiers too', -(here + away) * many * (age - 1));
    note(R, 'gold', `Places that are not calm: soldiers want ${Math.round((strain - 1) * 100)}% more`, -(here + away) * many * age * (strain - 1));
  }
  if (pl.kind === 'site' && f.gold < 0) {
    if (R) note(R, 'gold', 'The workers pay them here', -f.gold);
    f.gold = 0;
  }
  return o;
}
// Room in the stores: what this place adds, and what all of them hold together.
const own_caps = (pl, s) => {
  const b = pl.kind === 'site' ? 0 : pl.kind === 'village' ? Defs.REALM.cap : -1;
  return {
    food: (b < 0 ? C.cap.food : b) * ERA.larder[s.era || 0] + (s.up?.food ?? (s.n.granary || 0) * C.cap.granary) * (pl.tins || 1),
    goods: (b < 0 ? C.cap.goods : b) * ERA.cap[s.era || 0] + (s.up?.goods ?? (s.n.storehouse || 0) * C.cap.storehouse),
  };
};
export const caps = (pl, s) => {
  const o = own_caps(pl, s);
  return { food: o.food + (pl.others?.food || 0), goods: o.goods + (pl.others?.goods || 0) };
};
// With other places at the same table: what really goes down in a day. A place alone counts as if nothing came in, as it always did.
export const last_days = (pl, f, men) => {
  const net = f.food + (pl.others?.net || 0);
  return net >= 0 ? 99 : pl.store.food / Math.max(0.01, pl.others?.mouths > 0 ? -net : mouths(pl, men) * eats(pl));
};

// One turn of the sums, dt seconds long.
export function city_step(c, pl, dt) {
  even(pl);
  let s = stands(c, pl);
  if (s.raw) s = learn_ground(c, pl, s);
  const d = dt / C.day,
    S = pl.store;
  pl.beds = beds(c, pl);
  if (c.full) for (const k of later(pl, s)) PLANTS.includes(k) ? pl.order.unshift(k) : pl.order.push(k);
  share_out(c, pl);
  const o = flows(c, pl, s),
    { f, men } = o;
  if (pl.kind === 'site') pl.people = 0;
  else {
    pl.room = o.room;
    if (o.seen) {
      pl.jobs = o.jobs;
      pl.idle = o.idle;
    }
  }
  const site = pl.kind === 'site',
    small = pl.kind === 'village',
    Y = site ? f : o.yard;
  if (Y) {
    pl.yard ||= store0();
    for (const k of GOODS) if (Y[k] > 0) pl.yard[k] = Math.max(pl.yard[k], Math.min(k === 'gold' ? 1e9 : 200, pl.yard[k] + Y[k] * d));
  }
  if (c.full) pl.tins = pl.owner === 'you' ? 1 + fx(c, 'rate.granary') / 100 : 1; // room in the granaries. Never ask fx() inside stands(): fx counts what stands
  Object.assign(pl.cap, caps(pl, s));
  pl.own = { ...own_caps(pl, s), net: f.food, eat: mouths(pl, men) * eats(pl), people: pl.people, mouths: mouths(pl, men) };
  if (o.kitchen) food_step(c, pl, s, o, d);
  for (const k of GOODS) {
    if (k === 'food' && o.kitchen) {
      pl.flow.food = f.food;
      continue;
    }
    const cap = k === 'food' ? pl.cap.food : k === 'gold' ? 1e9 : pl.cap.goods,
      was = S[k];
    const more = f[k] - (Y?.[k] || 0);
    let v = was + more * d;
    if (more > 0 && v > cap) v = Math.max(was, cap);
    S[k] = v < 0 ? 0 : v;
    pl.flow[k] = f[k];
  }
  pl.food_days = last_days(pl, f, men);
  if (site) {
    if (dt) mend_step(c, pl, s, dt);
    return;
  }
  // hunger, cold
  const starving = mouths(pl, 0) > 0 && S.food <= 0.01 && f.food + pl.others.net < 0;
  pl.hungry = clamp(pl.hungry + (starving ? d : -d * 2), 0, 3);
  pl.cold = extras(pl) > 0 && c.season === 3 && S.wood < 1 && !(c.full && !perk(c, pl.owner, 'cold'));
  mood_step(c, pl, s, d, men);
  people_step(c, pl, s, d);
  train_step(c, pl, s, dt);
  mend_step(c, pl, s, dt);
  if (dt && pl.larder) look_wild(c, pl, s);
}

// On the large map only villages you know, and not from the other end of the world
const comes = (c, o, pl, near) => (o.p.x - pl.p.x) ** 2 + (o.p.y - pl.p.y) ** 2 < near * near && known_place(c, o.id);
function trade_gold(c, pl, markets, R, k, small = false) {
  const T = C.trade.market;
  let g = T.day * markets + Math.min(small ? extras(pl) : pl.people, 110 * markets) * 0.1,
    was = g;
  if (R) {
    note(R, 'gold', 'Markets', T.day * markets * k);
    note(R, 'gold', 'Your people buy at the market', (g - T.day * markets) * k);
  }
  if (small) return g;
  let n = 0;
  for (const o of c.places.values())
    if (o.kind === 'village' && (o.owner === 'you' || (o.owner === '' && o.feel > -20)) && (!c.full || comes(c, o, pl, T.near))) n++;
  g += (c.full ? Math.min(T.most, n) : n) * T.village * Math.min(1, markets);
  if (R) note(R, 'gold', 'Villages come to trade', (g - was) * k);
  was = g;
  for (const l of c.lords.values()) if (l.alive && !l.at_war && l.feel > 10) g += 7 * Math.min(1, markets);
  if (R) note(R, 'gold', 'Friendly lords trade with you', (g - was) * k);
  return g;
}

// The full game: a city of any size can be lived in, but every doubling is felt, and each age is used to bigger ones.
const noise = (c, pl) => -Math.min(20, 3.5 * Math.log2(Math.max(1, pl.people / ERA.calm[era_of(c, pl.owner)])));
// Why they feel as they do. Mood goes to 50 and all of these together.
export function mood_of(c, pl, s, men) {
  const w = [],
    add = (text, n) => {
      n = Math.round(n);
      if (n) w.push({ text, n });
    };
  let nice = 0;
  if (pl.kind !== 'village') {
    const n = Math.max(1, pl.people),
      T = C.trade;
    if (pl.hungry > 0.05) add('People are starving', -22 - pl.hungry * 14);
    else if (pl.food_days < 1) add('Food is nearly gone', -10);
    else if (pl.food_days < 2.5) add('Food is running low', -4);
    else if (pl.store.food > (pl.people + (pl.others?.people || 0)) * 4) add('Full pantries', 7);
    else add('Enough to eat', 3);
    const table = kinds(pl);
    if (table.length && pl.hungry <= 0.05) add(`On the table: ${list(table.map((k) => WORD[k]))}`, table_mood(pl));
    if (ration(pl).mood) add(`${ration(pl).name} rations`, ration(pl).mood);
    if (pl.people > pl.room + 1) add('Not enough homes', -Math.min(20, 4 + (pl.people / pl.room - 1) * 60));
    nice = s.homes ? s.rooms / s.homes : 5;
    add('Better houses', (nice - 5) * 1.6);
    if (pl.idle > n * C.workers * 0.45 && n > 60) add('Too many without work', -5);
    add(C.tax[pl.tax].name === 'None' ? 'No tax' : C.tax[pl.tax].name + ' tax', C.tax[pl.tax].mood);
    const cover = (k) => {
      const j = pl.jobs.find((x) => x.id === k);
      return j ? Math.min(1, ((j.n / j.max) * service(s, k)) / n) : 0;
    };
    add('The tavern', (10 + (s.up?.tavernCheer || 0)) * cover('tavern'));
    add('The chapel', (8 + (s.up?.chapelCheer || 0)) * cover('chapel'));
    if (s.up?.marketCheer) {
      const j = pl.jobs.find((x) => x.id === 'market');
      if (j) add('The fair', (s.up.marketCheer * j.n) / j.max);
    }
    if (pl.larder?.beer > 0.5) add('Beer in the tavern', C.beer.mood * cover('tavern'));
    if (s.n.well) add('Clean water', s.up?.water ?? base('well', 'water'));
    else if (n > 80) add('Not enough clean water', -7);
    if (c.full) add('A big, noisy city', noise(c, pl));
    else if (n > 60) add('A big, noisy city', -Math.min(40, n < 400 ? (n - 60) / 34 : 10 + (n - 400) / 9));
    if (pl.cold) add('Freezing, no firewood', -18);
  } else {
    add('Village life', 6);
    const n = extras(pl);
    if (pl.hungry > 0.05) add('People are starving', -22 - pl.hungry * 14);
    else if (n > 0 && pl.food_days < 1) add('Food is nearly gone', -10);
    if (n > 0) {
      if (pl.people > pl.room + 1) add('Not enough homes', -Math.min(20, 4 + (pl.people / pl.room - 1) * 60));
      add(C.tax[pl.tax].name === 'None' ? 'No tax' : C.tax[pl.tax].name + ' tax', C.tax[pl.tax].mood);
      const cover = (k) => {
        const j = pl.jobs.find((x) => x.id === k);
        return j ? Math.min(1, ((j.n / j.max) * service(s, k)) / pl.people) : 0;
      };
      add('The tavern', 10 * cover('tavern'));
      add('The new chapel', 8 * cover('chapel'));
      if (pl.cold) add('Freezing, no firewood', -18);
    }
    add('Clean water', Math.max(0, (s.up?.water || 0) - base('well', 'water')));
    add('The chapel', Math.max(0, (s.up?.chapel || 0) / C.trade.chapel.serves - 1) * 4 + (s.up?.chapelCheer || 0));
  }
  if (pl.siege) add('Enemies all around', -15);
  else if (pl.blockade) add('Enemy ships close the harbor', -6);
  else if (c.danger_near(pl)) add('Enemies are close', -7);
  if (men >= Math.max(4, pl.people / 14)) add('Soldiers keep them safe', 4);
  if (pl.grief > 1) add('Mourning the dead', -Math.min(25, pl.grief));
  if (pl.joy > 1) add(pl.joy_why || 'Good days', Math.min(20, pl.joy));
  if (pl.id !== seat_id(c)) {
    if (pl.rule === 'hard') {
      add('Ruled hard', -24);
      if (men >= 8) add('Afraid of your soldiers', 8);
    } else if (pl.rule === 'local') add('One of their own in charge', 12);
    else if (pl.rule === 'buy') add('You paid them well', 9);
    else add('Waiting to hear how you will rule', -10);
  }
  art_mood(c, pl, s, add);
  wonder_mood(c, pl, add);
  folk_mood(c, pl, s, add);
  // a row with `last` counts from what is left at most, 100: no wealth hides it
  if (c.full) {
    const L = world().world_mood(c, pl, s, men);
    for (const x of L) if (!x.last) add(x.text, x.n);
    for (const x of L)
      if (x.last) {
        const n = w.reduce((a, r) => a + r.n, 50);
        if (n > 100) add('It cannot be above 100', 100 - n);
        add(x.text, x.n);
      }
  }
  return w;
}
export const aim_of = (w) => {
  let to = 50;
  for (const x of w) to += x.n;
  return clamp(to, 0, 100);
};
function mood_step(c, pl, s, d, men) {
  pl.why = mood_of(c, pl, s, men);
  pl.aim = aim_of(pl.why);
  const diff = pl.aim - pl.mood;
  pl.mood = clamp(pl.mood + clamp(diff, -45 * d, 32 * d), 0, 100);
  pl.grief *= Math.pow(wonder_of(c, 'cathedral') ? 0.3 : 0.86 - (s.up?.comfort || 0) / 100, d);
  pl.joy *= Math.pow(0.84, d);
}

// How many come or go in d days: up to two numbers, put on pl.grow one after the other.
export function grow_of(c, pl, d, R = null) {
  const L = [],
    winter = c.season === 3 ? 1 - 0.45 * (c.full ? perk(c, pl.owner, 'cold') : 1) : 1;
  // word of the city travels further in each age; in the full game empty homes draw more than a big name, so that a city which sent its men to war fills up again
  const far = ERA.grow[era_of(c, pl.owner)],
    news = 6 * far,
    base = news + pl.people * (c.full ? 0.02 : 0.055),
    empty = Math.max(0, pl.room - pl.people - 15),
    more = c.full ? Math.min(40 * far, empty) * 0.25 : empty * 0.05;
  if (pl.mood > 40 && pl.people < pl.room && !pl.siege && pl.hungry < 0.05 && pl.food_days > 0.6) {
    L.push(((d * (pl.mood - 32)) / 22) * (base + more) * winter);
    if (R) {
      const m = (pl.mood - 32) / 22;
      note(R, 'grow', 'People hear of your city', news);
      note(R, 'grow', 'A bigger city draws more', base - news);
      note(R, 'grow', 'Many free homes', more);
      note(R, 'grow', m > 1 ? 'A good mood draws them' : 'The mood could be better', (base + more) * (m - 1));
      note(R, 'grow', 'Few travel in winter', (base + more) * m * (winter - 1));
    }
  } else if (pl.mood < 25 && pl.people > 12) {
    L.push(-(d * (6 + pl.people * 0.12)));
    if (R) note(R, 'grow', 'They are too unhappy to stay', L.at(-1));
  }
  const sights = wonder_grow(c, pl);
  if (sights && L[0] > 0) {
    L.push(d * sights * winter);
    if (R) note(R, 'grow', 'They come for the great work', sights * winter);
  }
  folk_grow(c, pl, d, L, R, note);
  if (c.full && L[0] > 0) {
    const pull = PULL * perk(c, pl.owner, 'grow');
    for (let i = 0; i < L.length; i++) L[i] *= pull;
    for (const x of R?.grow || []) x.n *= pull;
  }
  if (pl.hungry > 0.5 && pl.people > 12) {
    L.push(-(d * (4 + pl.people * 0.1)));
    if (R) note(R, 'grow', 'They leave because of hunger', L.at(-1));
  }
  return L;
}
function people_step(c, pl, s, d) {
  // come and go, one by one
  for (const n of grow_of(c, pl, d)) pl.grow += n;
  while (pl.grow >= 1) {
    pl.grow--;
    if (pl.people < pl.room) {
      pl.people++;
      pl.came = (pl.came || 0) + 1;
    }
  }
  while (pl.grow <= -1) {
    pl.grow++;
    if (pl.people > 12) {
      pl.people--;
      if (c.n - (pl.left_n || -9999) > 1800) {
        pl.left_n = c.n;
        c.tell('leave', `People are leaving ${pl.name}. ${pl.hungry ? 'They are hungry.' : 'They are unhappy.'}`, pl.p, 'bad');
      }
    }
  }
  if (pl.hungry > 0.6 && count(pl.garrison) > 4 && c.rnd() < d * 3) {
    const k = Object.keys(pl.garrison).find((x) => pl.garrison[x] > 0);
    if (k) pl.garrison[k]--;
  }
  // homes get better by themselves
  pl.up = (pl.up || 0) + d;
  if (pl.up > 0.09 && s.ids.house && !pl.siege) {
    pl.up = 0;
    const S = pl.store,
      two = pl.mood > 54 && S.wood > 60,
      three = pl.mood > 64 && pl.people > 110 && S.stone > 90 && S.wood > 60;
    if (two || three)
      for (const id of s.ids.house) {
        const q = c.land.pieces.get(id),
          lv = q.level || 1;
        if (lv === 1 && two) S.wood -= 12;
        else if (lv === 2 && three) {
          S.stone -= 14;
          S.wood -= 6;
        } else continue;
        forget(c.land, new Set([id]), true);
        c.land.set_level(id, lv + 1);
        c._stands.delete(pl.id);
        c.count.better++;
        if (lv === 2 && !c.flags.stone_house) {
          c.flags.stone_house = 1;
          c.tell('build', `The first stone house stands in ${pl.name}.`, q.p, 'good');
        }
        break;
      }
  }
  // cut trees thin the wood
  const cut = pl.flow.wood > 0 && s.ids.woodcutter ? d * s.ids.woodcutter.length : 0;
  pl.cut += cut * 1.7;
  if (pl.cut >= 1) {
    pl.cut--;
    const ids = s.ids.woodcutter,
      q = c.land.pieces.get(ids[Math.floor(c.rnd() * ids.length)]);
    c.land.fell(q.p, 13);
    look_again(c, pl, s);
  }
}

// How much faster soldiers are ready: thanks to barracks, thanks to a smithy.
export const pace = (s, kind) => [drill(s), 1 + smith(s) * (kind === 'swords' || kind === 'knight' || kind === 'crossbow' ? 1 : 0.5)];
function train_step(c, pl, s, dt) {
  const job = pl.queue[0];
  if (!job) return;
  const [a, b] = pace(s, job.kind);
  job.t -= dt * a * b * folk_pace(c, pl) * (c.full ? world().world_drill(c, pl) : 1);
  while (job.t <= 0 && job.n > 0) {
    if (job.from) {
      c._refit(pl, job); // recruit.js
      continue;
    }
    job.n--;
    job.t += C.raise_time[job.kind];
    pl.garrison[job.kind] = (pl.garrison[job.kind] || 0) + 1;
    if (s.up?.veteran) {
      pl.vet ||= {};
      pl.vet[job.kind] = (pl.vet[job.kind] || 0) + s.up.veteran;
    }
    c.count.raised++;
  }
  if (job.n <= 0) {
    pl.queue.shift();
    if (job.from) return;
    const who = plural(job.kind),
      n = pl.garrison[job.kind] || 0;
    c.tell(
      'raise',
      c.full ? `${who[0].toUpperCase()}${who.slice(1)} are ready at ${pl.name}. ${n} of them stand there now.` : `Your new ${who} are ready at ${pl.name}.`,
      pl.p,
      'good',
    );
  }
}
export const plural = (k) =>
  ({
    archer: 'archers',
    spear: 'spearmen',
    swords: 'swordsmen',
    knight: 'knights',
    mason: 'masons',
    crew: 'siege crews',
    crossbow: 'crossbowmen',
    pike: 'pikemen',
    rider: 'riders',
    scout: 'scouts',
    sapper: 'sappers',
    bowman: 'bowmen',
    footman: 'footmen',
    armoured: 'armored men',
    raider: 'raiders',
  })[k] ||
  C.words?.[k] ||
  k;

// Masons put the most needed piece right, one after another. It takes hands, stone and time.
export function mend_step(c, pl, s, dt) {
  if (!pl.mending) return;
  if (pl.siege || c.fights.some((f) => f.place === pl.id)) return;
  const hands = 3 + (pl.garrison.mason || 0) * 2.2 + (hero_does(pl.hero, 'builder') ? 8 : 0),
    known = folk_mend(c, pl) * (pl.owner === 'you' && knows(c, 'crane') ? ART.crane.mend : 1);
  pl.mend_w += dt * hands * known * (1 + (s.up?.mend || 0) / 100) * 14;
  if (pl.mend_w < 260) return;
  const rank = { keep: 0, gate: 1, tower: 2, wall: 3, trap: 4, house: 5 };
  let best = null;
  for (const q of of_place(c.land, pl.id)) if (q.place === pl.id && !q.sound() && (!best || rank[q.kind] < rank[best.kind])) best = q;
  if (!best) {
    pl.mending = false;
    pl.mend_w = 0;
    if (pl.owner === 'you') c.tell('build', `${pl.name} is whole again.`, pl.p, 'good');
    return;
  }
  const need = best.hp_max * (1 - best.share()) * (best.dead ? 1.3 : 1);
  if (pl.mend_w < need) return;
  const r = c.land_do(pl, { do: 'mend', id: best.id });
  if (r.ok) {
    pl.mend_w -= need;
    pl.mend_why = '';
  } else {
    pl.mend_w = need;
    if (pl.mend_why !== r.why) {
      pl.mend_why = r.why;
      if (pl.owner === 'you') c.tell('build', `The masons in ${pl.name} wait for stone and wood.`, pl.p, 'bad');
    }
  }
}

// What the city needs, the most pressing first. Used by hints and the test players.
export function needs(c, pl, diet = 'mixed') {
  if (pl.kind === 'village' || pl.kind === 'site') return [];
  const s = stands(c, pl),
    n = pl.people,
    S = pl.store,
    out = [],
    put = (k, yes) => {
      if (yes) out.push(k);
    },
    m = s.n;
  const food = food_needs(c, pl, s, diet),
    mouths = n + count(pl.garrison) + (pl.id === seat_id(c) ? c.away() * 0.6 : 0);
  out.push(...food.first);
  put('house', n > pl.room - 5);
  // from the world wars on huts and wells are of yesterday: only when the store is low and hardly anything comes in (way_out.js late_needs has the rest)
  const late = c.full && era_of(c, pl.owner) >= 3,
    brim = (g) => S[g] >= pl.cap.goods * 0.8, // the store is full: more of it helps nobody
    lack = (g) => !brim(g) && (!late || (S[g] < pl.cap.goods * 0.4 && c._list().reduce((a, q) => a + (q.owner === pl.owner ? q.flow?.[g] || 0 : 0), 0) < pl.cap.goods * 0.1));
  put('woodcutter', (m.woodcutter || 0) < 2 + Math.floor(n / 80) && lack('wood'));
  put('quarry', (m.quarry || 0) < 1 + Math.floor(n / 80) && lack('stone'));
  put('well', !m.well && !late);
  put('market', (m.market || 0) < 1 + Math.floor(n / 110));
  out.push(...food.later);
  put('tavern', service(s, 'tavern') < n - 35);
  put('granary', (S.food > pl.cap.food * 0.8 && (m.granary || 0) < 1 + n / 80) || pl.cap.food < mouths * eats(pl) * 3.6);
  put('storehouse', Math.max(S.wood, S.stone) > pl.cap.goods * 0.9 && (m.storehouse || 0) < 1 + n / 150);
  put('chapel', service(s, 'chapel') < n - 60);
  put('house', n > pl.room - 18);
  return out;
}
export const advice = (c, pl) => needs(c, pl)[0] || '';
