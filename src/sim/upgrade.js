// Campaign improvements. Each row gives the whole effect of ONE piece, at full staffing.
// Prices are [stone, iron, seconds] for that step. Rates and shares are in percent.
import { Over } from './over.js';
import { Defs } from './defs.js';
import { stands, flows, mood_of, aim_of, beds, caps, last_days, pace } from './city.js';
import { ART, has } from './research.js';
import { folk_pace } from './people.js';
import { ERA, cost_of_age } from './eras.js';
import { house, WORTH, n_many } from './leaf.js';
import { perk } from './power/kingdoms.js';

const C = Defs.CITY,
  T = C.trade,
  H = Defs.HOUSE;
const step = ([stone, iron, time], gain) => ({ cost: { stone, iron }, time, gain });
const row = (base, price, two, last, three, paths) => ({ 1: { gain: base }, 2: step(price, two), 3: step(last, three), paths });
const choice = (name, line, gain) => ({ name, line, gain });
const trade = (a, b) => row({ rate: 100 }, a, { rate: 145 }, b, { rate: 185 });
// Works that wait for goods: more speed alone would often do nothing, so they also get more out of each 100 they take in.
const craft = (a, b, x, y) => row({ rate: 100 }, a, { rate: 145, more: x }, b, { rate: 185, more: y });
const fort = (a, b) => row({ strength: 100 }, a, { strength: 135 }, b, { strength: 170 });
export const UPGRADES = {
  house: {
    1: { gain: { rooms: C.house[1] } },
    2: { cost: { wood: 16, stone: 6 }, time: 0, gain: { rooms: C.house[2] } },
    3: { cost: { wood: 8, stone: 19, iron: 2 }, time: 0, gain: { rooms: C.house[3] } },
  },
  farm: row({ rate: 100 }, [9, 2, 36], { rate: 145 }, [16, 4, 54], null, {
    harvest: choice('Deep plow', 'Bring in the most grain.', { rate: 195 }),
    loft: choice('Hayloft', 'Keep more food here with a smaller crop.', { rate: 165, food: 150 }),
  }),
  barracks: row({ beds: H.barracks.room, drill: 50 }, [28, 6, 60], { beds: 18, drill: 70 }, [42, 10, 90], null, {
    speed: choice('Drill square', 'Train the next company sooner.', { beds: 23, drill: 115 }),
    guard: choice('Old guard', 'Seasoned soldiers teach new recruits to stand firm.', { beds: 23, drill: 70, veteran: Defs.WAR.rank.from[1] }),
  }),
  market: row({ rate: 100 }, [28, 4, 48], { rate: 145 }, [40, 7, 72], null, {
    guild: choice('Merchant guild', 'Earn more gold from trade.', { rate: 195 }),
    fair: choice('Fairground', 'Earn a little less and lift spirits.', { rate: 160, cheer: 3 }),
  }),
  mill: row({ rate: 100 }, [22, 4, 44], { rate: 145, more: 4 }, [32, 6, 68], null, {
    wheels: choice('Twin wheels', 'Grind the largest harvests.', { rate: 210, more: 4 }),
    fine: choice('Fine stones', 'Grind less at once but get more flour from each sack.', { rate: 155, more: 14 }),
  }),
  tavern: row({ serves: T.tavern.serves }, [24, 4, 44], { serves: 120 }, [34, 7, 66], null, {
    hall: choice('Long hall', 'Set a place for more neighbors.', { serves: 180 }),
    music: choice('Minstrels', 'Seat fewer guests and send them home happier.', { serves: 130, cheer: 4 }),
  }),
  smithy: row({ smith: 100, forge: 100 }, [30, 6, 60], { smith: 120, forge: 130 }, [44, 10, 88], null, {
    arms: choice('Armorers', 'Finish weapons and armor sooner.', { smith: 120, forge: 200 }),
    tools: choice('Toolmakers', 'Outfit new soldiers sooner.', { smith: 155, forge: 130 }),
  }),
  granary: row({ food: C.cap.granary }, [20, 3, 42], { food: 750, fresh: 10 }, [30, 6, 64], null, {
    bins: choice('High bins', 'Leave room for a great harvest.', { food: 1100, fresh: 10 }),
    cellar: choice('Cold cellar', 'Store less and keep fresh food longer.', { food: 800, fresh: 40 }),
  }),
  chapel: row({ serves: T.chapel.serves, comfort: 16 }, [42, 6, 64], { serves: 180, comfort: 20 }, [60, 10, 96], null, {
    nave: choice('Wide nave', 'Open the doors to more families.', { serves: 270, comfort: 20 }),
    hospice: choice('Hospice', 'Help a smaller flock through grief and loss.', { serves: 190, comfort: 40, cheer: 2 }),
  }),
  scriptorium: row({ learn: 9 }, [34, 5, 60], { learn: 14 }, [50, 9, 90], null, {
    school: choice('School', 'Children of the town learn to read: the most learning.', { learn: 21 }),
    copy: choice('Fine books', 'A little less learning, and books that rich men buy.', { learn: 17, books: 14 }),
  }),
  woodcutter: trade([7, 2, 30], [12, 3, 46]),
  quarry: trade([14, 4, 42], [22, 6, 64]),
  mine: trade([32, 5, 58], [46, 8, 86]),
  bakery: craft([20, 4, 40], [30, 6, 60], 4, 8),
  pasture: trade([11, 2, 36], [18, 4, 54]),
  hunter: trade([8, 2, 30], [12, 3, 46]),
  butcher: craft([14, 3, 36], [22, 5, 54], 8, 16),
  smokehouse: row({ rate: 100 }, [14, 3, 36], { rate: 145, fresh: 15 }, [22, 5, 54], { rate: 185, fresh: 25 }),
  fisher: trade([10, 2, 32], [16, 4, 48]),
  orchard: trade([16, 3, 40], [24, 5, 60]),
  dairy: craft([15, 3, 38], [24, 5, 56], 12, 24),
  hopfield: trade([11, 2, 34], [17, 4, 52]),
  brewery: craft([26, 4, 48], [38, 7, 72], 60, 120),
  storehouse: row({ goods: C.cap.storehouse }, [19, 3, 42], { goods: 600 }, [29, 6, 64], { goods: 800 }),
  stable: row({ horses: 8 }, [32, 6, 58], { horses: 12 }, [48, 9, 86], { horses: 16 }),
  watchtower: row({ sight: 30 }, [16, 3, 40], { sight: 40 }, [26, 5, 60], { sight: 50 }),
  well: row({ water: 3, radius: H.well.douse }, [12, 2, 32], { water: 4, radius: 16 }, [18, 4, 48], { water: 5, radius: 20 }),
  yard: row({ mend: 50 }, [32, 5, 52], { mend: 75 }, [46, 8, 78], { mend: 100 }),
  bell: row({ levy: 25, shelter: 40 }, [21, 4, 42], { levy: 35, shelter: 50 }, [33, 6, 64], { levy: 45, shelter: 60 }),
  hall: row({ guard: 0 }, [40, 5, 60], { guard: 3 }, [60, 8, 90], { guard: 6 }),
  wall: fort([6, 1, 18], [9, 2, 28]),
  tower: fort([22, 4, 44], [34, 6, 66]),
  gate: fort([19, 4, 40], [29, 6, 60]),
};

// ---------------------------------------------------------------- ages of a city: the rest is in growth.js, which hands these on
// 0 to 6. The old valley knows only the first.
export function era_of(c, owner = 'you') {
  if (!c.full || !owner) return 0;
  const age = c.age_of?.(owner) ?? (owner === 'you' ? c.you?.tech?.age : c.lords.get(owner)?.tech?.age);
  return Math.max(0, Math.min(6, (age || 1) - 1));
}

// In the full game people come this much slower than in the old valley, so that a village needs its whole first age to become a city (test/growth.mjs slow).
export const PULL = 0.1;
export const HOUSES = 40; // by hand in one place; after that districts
export function house_limit(c, pl, x) {
  if (!c.full || x.do !== 'house' || x.kind !== 'house' || (stands(c, pl).n.house || 0) < HOUSES) return '';
  return `${HOUSES} houses stand in ${pl.name}, and that is all one place can hold. ${era_of(c, pl.owner) ? 'Paint a district of homes.' : 'Districts of homes come with the next age.'}`;
}

// Gold a day from people who come to see it, from the Modern age on: 2 for each old building that stands.
export function heart_gold(c, pl) {
  if (era_of(c, pl.owner) < 4 || pl.siege) return 0;
  let n = 0;
  for (const q of c.land.at_place(pl.id)) if (q.keep_old && !q.dead && (q.kind === 'house' || q.kind === 'keep')) n++;
  return 2 * n;
}

export const SOLD = 'The stone in its improvements counts. Iron and time do not come back.';
export const kind_of = (q) => (q.kind === 'house' ? q.sub : q.kind);
const rule = (q) => UPGRADES[kind_of(q)];
// What a modern building does more of (piece.era, 0 to 6; growth.js moves it on). Era 0 is the table as it stands. A market earns gold, and gold grows by `cost`.
const BY_ERA = { rate: 'rate', serves: 'rate', learn: 'learn', books: 'cost', food: 'cap', goods: 'cap' },
  modern = new Map();
const stats = (k, lv, path, era = 0) => {
  const t = UPGRADES[k]?.[lv]?.gain || UPGRADES[k]?.paths?.[path]?.gain || {};
  if (!era) return t;
  const key = k + lv + (path || '') + era;
  let o = modern.get(key);
  if (o) return o;
  o = { ...t };
  for (const g in o)
    if (g === 'rooms') o[g] += ERA.room[era] - ERA.room[0];
    else if (BY_ERA[g]) o[g] *= ERA[k === 'market' && g === 'rate' ? 'cost' : BY_ERA[g]][era];
  modern.set(key, o);
  return o;
};
const active = (q) => q.job && q.job[1] >= 0;
export const SLOW = { work: 0.5, fort: 0.8 }; // what is left while the builders are there
export const rate_of = (q) => (active(q) ? SLOW.work : 1);
export const gain_of = (q, key) => stats(kind_of(q), q.level, q.path, q.era)[key] || 0; // the table alone
// With the builders there only work goes slower. Room, beds, a well's reach and all else that stands stays as it was.
const WORK = new Set(['learn', 'books', 'rate', 'serves', 'drill', 'smith', 'forge', 'mend', 'comfort', 'cheer']),
  pace_of = (q, key) => (WORK.has(key) ? rate_of(q) : 1);
export const benefit = (q, key) => gain_of(q, key) * pace_of(q, key);
export const output = (q) => benefit(q, 'rate') / 100 || 1;
export const firmness = (q) => ((stats(q.kind, q.level).strength || 100) / 100) * (active(q) ? SLOW.fort : 1);
export const is_fort = (q) => q.kind === 'wall' || q.kind === 'tower' || q.kind === 'gate';
// The price of one step. A stretch of wall is 4 tiles; a longer one costs more, a shorter one less.
const price_of = (q, lv) => {
  const cost = rule(q)[lv].cost,
    m = q.kind === 'wall' ? q.w / Defs.WALL_LEN : 1,
    out = {};
  for (const k in cost) out[k] = Math.ceil(cost[k] * m * ERA.mat[q.era || 0] - 1e-9);
  return out;
};
export const next_price = (q) => price_of(q, q.level + 1); // of the step that comes next, or is under way
// Stone that lies in the improvements: part of what a piece is worth when it is mended or taken down. Homes grow almost for nothing, so theirs does not count.
export function spent(q) {
  const r = rule(q);
  let n = 0;
  if (r && kind_of(q) !== 'house' && !Defs.HOUSE[q.sub]?.wonder)
    for (let lv = 2; lv <= q.level; lv++) n += r[lv].cost.stone * (q.kind === 'wall' ? q.w / Defs.WALL_LEN : 1);
  return n;
}
Object.assign(WORTH, { firmness, is_fort, spent }); // for piece.js
const best = new Set(['veteran', 'smith', 'forge', 'fresh', 'comfort', 'water', 'mend', 'sight', 'levy', 'shelter', 'cheer']);
export function add_benefits(s, q) {
  const k = q.sub,
    gain = stats(k, q.level, q.path, q.era),
    u = (s.up ||= {});
  for (const key in gain) {
    const n = gain[key] * pace_of(q, key),
      id = key === 'cheer' ? k + 'Cheer' : key;
    if (key === 'rate' || key === 'rooms') continue;
    if (key === 'more') u[k + 'More'] = (u[k + 'More'] || 0) + output(q) * gain.more;
    else if (key === 'serves') u[k] = (u[k] || 0) + n;
    else u[id] = best.has(key) ? Math.max(n, u[id] || 0) : (u[id] || 0) + n;
  }
}
export const base = (k, key) => UPGRADES[k][1].gain[key];
export const service = (s, k) => s.up?.[k] ?? (s.n[k] || 0) * T[k].serves;
export const horses = (s) => (s.up?.horses ?? (s.n.stable || 0) * base('stable', 'horses')) + 12 * (s.tag?.mounts || 0); // a tank works has yards for 12
// What the work adds to each one that goes in, over all of that kind.
export const extra = (s, k, was = T[k].more) => was + (s.up?.[k + 'More'] || 0) / (s.good[k] || 1) / 100;
export const milling = (s) => extra(s, 'mill');
export const spoil = (s) => 1 - (s.up?.fresh || 0) / 100;
export const forge = (s) => (s.up?.forge || 100) / 100;
export const watch = (s) => 24 + (s.up?.sight || 0);
export const drill = (s) => 1 + Math.min(300, s.up?.drill ?? (s.n.barracks || 0) * base('barracks', 'drill')) / 100;
export const smith = (s) => (s.up?.smith ?? (s.n.smithy ? 100 : 0)) / 100;

const ticks = (q) => rule(q)[q.level + 1].time * 20;
export function look_level(q) {
  return { level: q.level || 1, path: q.path || '', building: active(q) ? q.job[1] / ticks(q) : 0 };
}
// Steps done so far. Work that was put aside keeps them as -1 - steps, so that -1 is work nobody has begun.
const steps = (q) => (q.job[1] >= 0 ? q.job[1] : -1 - q.job[1]);
export const done_of = (q) => (q.job ? steps(q) / ticks(q) : 0);
export const LABEL = {
  rate: 'Work rate (%)',
  rooms: 'People housed',
  beds: 'Soldier beds',
  drill: 'Training bonus (%)',
  veteran: 'Experience per recruit',
  food: 'Food space',
  goods: 'Space per good',
  fresh: 'Less spoilage (%)',
  horses: 'Horses',
  sight: 'Extra sight (tiles)',
  water: 'Clean water mood',
  mend: 'Mending bonus (%)',
  radius: 'Fire buckets (tiles)',
  levy: 'More volunteers (%)',
  shelter: 'Less loot (%)',
  guard: 'Extra guard beds',
  serves: 'People served',
  comfort: 'Extra grief lost daily (%)',
  cheer: 'Extra mood',
  smith: 'Training help (%)',
  forge: 'Forge speed (%)',
  learn: 'Learning a day',
  books: 'Gold from books a day',
  strength: 'Strength (%)',
  more: 'Extra from each 100 taken in',
  hp: 'Health',
};
export function level_rows(q) {
  const k = kind_of(q),
    r = rule(q),
    rows = [];
  if (!r) return rows;
  const path = r.paths?.[q.path];
  rows.push({ text: 'Level', v: String(q.level) + (path ? ' · ' + path.name : '') });
  if (q.job)
    rows.push({
      text: active(q) ? 'Builders at work' : 'Waiting for builders',
      v: active(q) ? Math.floor(look_level(q).building * 100) + '%' : 'Next level',
    });
  if (q.level > 1 || active(q))
    for (const key in stats(k, q.level, q.path, q.era)) {
      if (
        key === 'strength' ||
        key === 'rooms' ||
        key === 'beds' ||
        key === 'goods' ||
        key === 'horses' ||
        key === 'radius' ||
        (key === 'food' && k === 'granary')
      )
        continue;
      rows.push({ text: LABEL[key], v: String(key === 'more' ? stats(k, q.level, q.path).more : benefit(q, key)) });
    }
  return rows;
}

// One number of the table in words: what it is called and how it is written.
export const gain_name = (key) => (LABEL[key] || key).replace(/ \((%|tiles)\)$/, '');
export const gain_text = (key, n) => String(Math.round(n * 10) / 10) + (/\(%\)/.test(LABEL[key]) ? '%' : '');
// The whole row of a level, for the screens: [{key, name, now, next}], with today's number beside the next one.
export function compare(q, path) {
  const k = kind_of(q),
    a = stats(k, q.level, q.path, q.era),
    b = stats(k, q.level + 1, path, q.era),
    out = [];
  if (is_fort(q)) out.push({ key: 'hp', name: LABEL.hp, now: String(Math.round(q.hp_max)), next: String(Math.round(improved(q, path).hp_max)) });
  for (const key of new Set([...Object.keys(b), ...Object.keys(a)]))
    out.push({
      key,
      name: gain_name(key),
      now: gain_text(key, a[key] || 0),
      next: gain_text(key, b[key] || 0),
      same: (a[key] || 0) === (b[key] || 0),
    });
  return out;
}
const done_words = (q) => {
  const k = kind_of(q),
    g = stats(k, q.level, q.path, q.era),
    key = Object.keys(g)[0],
    path = UPGRADES[k].paths?.[q.path];
  return `Level ${q.level}${path ? ', ' + path.name : ''}: ${gain_name(key).toLowerCase()} ${gain_text(key, g[key])}.`;
};

// Compare two copies of the same place. Even the lazy ground yields stay off the real save.
function measure(c, pl, pieces) {
  const land = Object.assign(Object.create(c.land), { pieces });
  const copy = Object.assign(Object.create(c), { land, _stands: new Map() });
  const p = { ...pl, yields: { ...pl.yields } },
    s = stands(copy, p);
  const o = flows(copy, p, s),
    cap = caps(p, s);
  Object.assign(p, { room: o.room, jobs: o.jobs, idle: o.idle, food_days: last_days(p, o.f, o.men) });
  const out = {
    ...o.f,
    room: o.room,
    beds: beds(copy, p, s),
    foodSpace: cap.food,
    goodsSpace: cap.goods,
    horses: horses(s),
    mood: aim_of(mood_of(copy, p, s, o.men)),
    spoils: o.kitchen?.spoils || 0,
    sight: watch(s),
    forge: forge(s),
    idle: o.idle || 0,
  };
  for (const k in C.raise_time) {
    const [a, b] = pace(s, k);
    out[k + 'Seconds'] = C.raise_time[k] / a / b / folk_pace(copy, p);
  }
  return out;
}
function difference(a, b) {
  const d = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const n = (b[k] || 0) - (a[k] || 0);
    if (n) d[k] = n;
  }
  return d;
}
const name = (k) => H[k]?.name || k[0].toUpperCase() + k.slice(1);
const no = (why) => ({ ok: false, why, cost: {} });
export const busy = (c, pl) => pl.siege || c.land.places.get(pl.id).locked || c.fights.some((f) => f.place === pl.id);
const at_work = (c, pl) => (pl.upgrades || []).map((id) => c.land.pieces.get(id)).filter((q) => q?.job);
const remaining = (q) => (ticks(q) - steps(q)) / 20;
const sum = (a, b) => {
  for (const k in b) a[k] = (a[k] || 0) + b[k];
  return a;
};
const fort_k = (c, pl, q) => (c.full && is_fort(q) ? perk(c, pl.owner, 'wall_cost') : 1);
const bill = (c, pl, whole, q) => {
  const k = fort_k(c, pl, q),
    cost = k === 1 ? whole : Object.fromEntries(Object.entries(whole).map(([g, n]) => [g, Math.ceil(n * k - 1e-9)]));
  return pl.owner === 'you' ? cost : { gold: Math.ceil(Object.entries(cost).reduce((n, [k, v]) => n + v * (C.price[k]?.[0] || 1), 0)) };
};
const purse = (c, pl) => (pl.owner === 'you' ? pl.store : c.lords.get(pl.owner));
const pay = (c, pl, cost) => {
  const s = purse(c, pl);
  for (const k in cost) s[k] -= cost[k];
};
function improved(q, path) {
  const n = q.copy();
  delete n.job;
  n.level++;
  if (path) n.path = path;
  return n.fit();
}
function plan(c, cmd, by, pl, ids) {
  const all = cmd.do === 'upgrade_all',
    q = c.land.pieces.get(cmd.id);
  if (!all && (!q || (pl && q.place !== pl.id))) return no('Choose a building here.');
  if (!all) pl = c.places.get(q.place);
  if (!pl || pl.owner !== by || !purse(c, pl)) return no('Choose a place of your own.');
  const k = all ? cmd.kind : kind_of(q);
  if (typeof k !== 'string' || !Object.hasOwn(UPGRADES, k)) return no('Choose a building, wall, tower or gate.');
  if (cmd.level !== undefined && (!all || (cmd.level !== 1 && cmd.level !== 2))) return no('Choose the first or the second level.');
  const r = UPGRADES[k],
    targets = ids
      ? ids.map((id) => c.land.pieces.get(id))
      : all
        ? c.land.of_place(pl.id).filter((x) => kind_of(x) === k && !x.job && x.sound() && (cmd.level ? x.level === cmd.level : x.level < 3))
        : [q];
  if (!targets.length) return no('None are ready to improve.');
  if (targets.some((x) => !x || x.place !== pl.id || kind_of(x) !== k || !x.sound())) return no('Mend it first.');
  if (targets.some((x) => x.job)) return no('The builders already have that order.');
  if (targets.some((x) => x.level >= 3)) return no('It is already at its best.');
  const choose = r.paths && targets.some((x) => x.level === 2);
  if (choose && !cmd.path) return { ...no('Choose how to finish it.'), paths: Object.keys(r.paths) };
  if (cmd.path !== undefined && (typeof cmd.path !== 'string' || !choose || !Object.hasOwn(r.paths, cmd.path)))
    return no('Choose a path for the last level only.');
  const cost = {},
    gain = {},
    items = [],
    pieces = new Over(c.land),
    whole = {},
    of = targets.length;
  let time = 0;
  // "All of this kind" takes as many as the store can pay for, one after another. At least one stays in, to say what is missing.
  if (all) {
    const S = purse(c, pl),
      bills = targets.map((x) => bill(c, pl, price_of(x, x.level + 1), x));
    for (const b of bills) sum(whole, b);
    if (!ids) {
      const paid = {};
      let n = 0;
      while (n < of && Object.keys(sum(paid, bills[n])).every((g) => S[g] >= paid[g])) n++;
      targets.length = Math.max(1, n);
    }
  }
  for (const x of targets) {
    const path = x.level === 2 && choose ? cmd.path : '',
      to = improved(x, path);
    const next = r[to.level],
      price = bill(c, pl, price_of(x, to.level), x),
      more = difference(stats(k, x.level, x.path, x.era), stats(k, to.level, path, x.era));
    more.hp = to.hp_max - x.hp_max;
    sum(cost, price);
    sum(gain, more);
    time += next.time;
    items.push({ id: x.id, level: to.level, path, cost: { ...price }, time: next.time, gain: more });
    pieces.set(x.id, to);
  }
  const wait = time ? at_work(c, pl).reduce((n, x) => n + remaining(x), 0) : 0;
  // Compare the two possible outcomes after earlier jobs, with today's people and stores.
  const before = new Over(c.land);
  if (time)
    for (const x of at_work(c, pl)) {
      const n = improved(x, x.job[0]);
      before.set(x.id, n);
      pieces.set(x.id, n);
    }
  const city = time ? { ...pl, upgrades: null } : pl;
  const change = by === 'you' ? difference(measure(c, city, before), measure(c, city, pieces)) : {};
  const detail = {
    kind: k,
    items,
    time,
    wait,
    total: wait + time,
    gain,
    change,
    ...(all && { of, whole }),
    builders: time ? HANDS : 0,
    rows: Object.entries(gain).map(([key, n]) => ({ text: LABEL[key], n })),
    ...(choose && { name: r.paths[cmd.path].name, line: r.paths[cmd.path].line }),
  };
  const lack = Object.keys(cost).find((g) => purse(c, pl)[g] < cost[g]);
  const why = busy(c, pl) ? 'Wait until the siege is over.' : lack ? `You need ${cost[lack]} ${lack}.` : '';
  if (why) return { ...no(why), cost, detail };
  const some = of > targets.length ? `You can pay for ${targets.length} of ${of} now. ` : '';
  return {
    ok: true,
    cost,
    detail,
    why: some + (time ? `Ready in ${n_many(detail.total, 'second')}. The builders work on one at a time.` : 'Families can move in at once.'),
    act: () => {
      pay(c, pl, cost);
      if (!time) {
        c.land._swap(
          targets,
          items.map((x) => pieces.get(x.id)),
        );
        c.count.better += items.length;
        if (items.some((x) => x.level === 3)) c.flags.stone_house = 1;
      } else {
        for (const x of items) {
          const t = c.land.pieces.get(x.id);
          (pl.upgrades ||= []).push(x.id);
          t.job = [x.path, pl.upgrades.length === 1 ? 0 : -1];
          if (active(t) && is_fort(t)) t.fit();
        }
        (c._builders ||= new Set()).add(pl);
      }
      if (by === 'you') remember(c, pl, cmd, items, time ? null : targets);
      refresh(c, pl);
    },
  };
}
export const HANDS = 2,
  KEEPS = 0.8; // people in the crew; the share of the price that finished work uses up
export const builders = (pl) => (pl.upgrades?.length ? HANDS : 0);
export function refresh(c, pl) {
  c.land._touch(false);
  c._stands.delete(pl.id);
  if (pl.owner !== 'you') return;
  const s = stands(c, pl),
    o = flows(c, pl, s);
  Object.assign(pl, { beds: beds(c, pl, s), room: o.room, cap: caps(pl, s), flow: o.f, food_days: last_days(pl, o.f, o.men) });
  if (o.seen) {
    pl.jobs = o.jobs;
    pl.idle = o.idle;
  }
  pl.why = mood_of(c, pl, s, o.men);
  pl.aim = aim_of(pl.why);
}
function refund(c, pl, q) {
  const cost = bill(c, pl, price_of(q, q.level + 1), q),
    back = {};
  for (const k in cost) back[k] = Math.floor(cost[k] * (1 - KEEPS * done_of(q)));
  return back;
}
// The builders stand at the first work that is whole. What is damaged keeps its turn and its progress until it is mended.
function hands(c, pl) {
  const list = at_work(c, pl),
    q = list.find((x) => x.sound()) || list.find(active) || list[0];
  for (const x of list)
    if (active(x) !== (x === q)) {
      x.job[1] = -1 - x.job[1];
      if (is_fort(x)) x.fit();
    }
  return q;
}
function stop(c, pl, list, finish = false) {
  const ids = new Set(list.map((q) => q.id));
  pl.upgrades = pl.upgrades.filter((id) => !ids.has(id));
  for (const q of list) {
    if (finish) c.land.pieces.set(q.id, improved(q, q.job[0]));
    else {
      delete q.job;
      if (is_fort(q)) q.fit();
    }
  }
  if (!pl.upgrades.length) {
    delete pl.upgrades;
    c._builders?.delete(pl);
  } else hands(c, pl);
  forget(c.land, ids, finish);
  refresh(c, pl);
}
function cancel(c, cmd, by) {
  const q = c.land.pieces.get(cmd.id),
    pl = q && c.places.get(q.place);
  if (!q?.job || pl.owner !== by || (cmd.place && cmd.place !== pl.id)) return no('There is no work of yours here.');
  if (busy(c, pl)) return no('Wait until the siege is over.');
  return cancellation(c, pl, [q]);
}
function cancellation(c, pl, list) {
  const back = {},
    cost = {},
    paid = {},
    say = (o) =>
      Object.keys(o)
        .map((k) => `${o[k]} ${k}`)
        .join(' and ');
  for (const q of list) {
    sum(back, refund(c, pl, q));
    sum(paid, bill(c, pl, price_of(q, q.level + 1), q));
  }
  for (const k in back) cost[k] = -back[k] || 0;
  return {
    ok: true,
    why:
      say(back) === say(paid)
        ? 'Work stops. You get back all you paid.'
        : `Work stops. You get back ${say(back)} of ${say(paid)}. The rest is used up.`,
    cost,
    detail: { refund: back, time: 0 },
    act: () => {
      pay(c, pl, cost);
      stop(c, pl, list);
    },
  };
}
// Another turn in the queue: to = 'first', or 'up' and 'down' by one.
function move(c, cmd, by) {
  const q = c.land.pieces.get(cmd.id),
    pl = q && c.places.get(q.place);
  if (!q?.job || pl.owner !== by || (cmd.place && cmd.place !== pl.id)) return no('There is no work of yours here.');
  if (busy(c, pl)) return no('Wait until the siege is over.');
  const list = [...pl.upgrades],
    at = list.indexOf(q.id),
    to = { first: 0, up: at - 1, down: at + 1 }[Object.hasOwn({ first: 1, up: 1, down: 1 }, cmd.to ?? '') ? cmd.to : ''];
  if (to === undefined) return no('Say where it goes.');
  if (to < 0 || to >= list.length || to === at) return no(to > at ? 'It is the last already.' : 'It is the first already.');
  list.splice(at, 1);
  list.splice(to, 0, q.id);
  return {
    ok: true,
    why: '',
    cost: {},
    act: () => {
      pl.upgrades = list;
      hands(c, pl);
      refresh(c, pl);
    },
  };
}
const order = (c, cmd, by, pl) => plan(c, cmd, by, pl);
// All that is being improved here, at once: gold for what is left of the work, as much again as it cost. { n, gold, act }
export function rush_better(c, pl) {
  const L = at_work(c, pl).filter((q) => q.sound()),
    worth = (b) => Object.entries(b).reduce((n, [k, v]) => n + v * (k === 'gold' ? 1 : (C.price[k]?.[0] || 1) * cost_of_age(c.age_of?.(pl.owner) || 1)), 0);
  return {
    n: L.length,
    gold: L.reduce((n, q) => n + worth(bill(c, pl, price_of(q, q.level + 1), q)) * (1 - done_of(q)), 0),
    act: () => pl.upgrades && stop(c, pl, L, true),
  };
}
export const upgrade_ops = { upgrade: order, upgrade_all: order, cancel_upgrade: cancel, move_upgrade: move };

// One local crew. Integer elapsed steps, -1 while waiting. Damage pauses work until the masons finish.
export function upgrade_step(c) {
  if (!c._builders?.size) return;
  for (const pl of c._list()) {
    // always in the same order, also after a save is opened
    if (!c._builders.has(pl) || busy(c, pl)) continue;
    let q = c.land.pieces.get(pl.upgrades[0]);
    if (!q?.job) {
      pl.upgrades.shift();
      stop(c, pl, []);
      continue;
    }
    if (!q.sound() || !active(q)) {
      const was = at_work(c, pl).find(active);
      q = hands(c, pl);
      if (q !== was) refresh(c, pl);
      if (!q.sound()) continue;
    }
    work(c, pl, q);
  }
}
const barrow = (c) => (c.n % 2 ? 1 : 2 * ART.barrow.speed - 1); // whole steps: 1 and 2 in turn are half as fast again
function work(c, pl, q) {
  q.job[1] += pl.owner === 'you' && has(c, 'barrow') ? barrow(c) : 1;
  q.job[1] += house.boon(c, 'great_effort', q.id);
  if (q.job[1] < ticks(q)) return;
  stop(c, pl, [q], true);
  if (pl.owner === 'you') c.tell('upgraded', `${name(kind_of(q))} at ${pl.name} is ready. ${done_words(c.land.pieces.get(q.id))}`, q.p, 'good');
}
export function change_owner(c, pl) {
  if (pl.upgrades) stop(c, pl, at_work(c, pl));
  delete pl.modern; // what the last owner was making new stays as it is
  const w = c.land;
  w._edits = w._edits.filter((e) => e.place !== pl.id);
  w._undone = w._undone.filter((e) => e.place !== pl.id);
}
export function restore_builders(c) {
  c._builders = new Set(c._list().filter((p) => p.upgrades?.length));
}

// Keep the order in the same history as ordinary builds. Once a member finishes, undo only touches those left.
function remember(c, pl, cmd, items, old) {
  const w = c.land;
  w._undone = w._undone.filter((e) => e.place !== pl.id);
  w._edits.push({ place: pl.id, upgrade: { cmd: { ...cmd }, items, old }, add: [], gone: [] });
  if (w._edits.length > 200) w._edits.shift();
}
export function forget(w, ids, committed) {
  for (const key of ['_edits', '_undone'])
    w[key] = w[key].filter((e) => {
      const u = e.upgrade;
      if (!u) return !committed || (!e.add.some((q) => ids.has(q.id)) && !e.gone.some((q) => ids.has(q.id)));
      u.items = u.items.filter((x) => !ids.has(x.id));
      return u.items.length;
    });
}
export function upgrade_history(c, pl, back) {
  const w = c.land,
    from = back ? w._edits : w._undone,
    e = from.findLast((x) => x.place === pl.id),
    u = e?.upgrade;
  if (!u) return null;
  if (busy(c, pl)) return no('Wait until the siege is over.');
  const ids = u.items.map((x) => x.id),
    L = ids.map((id) => w.pieces.get(id));
  if (!back) {
    const cmd = { ...u.cmd };
    if (!L.some((q) => q?.level === 2)) delete cmd.path; // the one the path was for may be finished by now
    const r = plan(c, cmd, 'you', pl, ids);
    if (!r.ok) return r;
    const redo = from.filter((x) => x !== e);
    return {
      ...r,
      act: () => {
        r.act();
        w._undone = redo;
      },
    };
  }
  if (L.some((q, i) => !q?.sound() || (u.old ? q.level !== u.items[i].level : !q.job))) return no('That building has changed.');
  const cost = {}; // homes were better at once: undo gives all back. Work under way gives back what stopping it does
  if (u.old) for (const x of u.items) for (const k in x.cost) cost[k] = (cost[k] || 0) - x.cost[k];
  const r = u.old
    ? {
        ok: true,
        cost,
        act: () => {
          pay(c, pl, cost);
          w._swap(
            L,
            u.old.filter((x) => ids.includes(x.id)),
          );
          c.count.better -= ids.length;
          refresh(c, pl);
        },
      }
    : cancellation(c, pl, L);
  return {
    ...r,
    act: () => {
      from.splice(from.indexOf(e), 1);
      r.act();
      w._undone.push(e);
    },
  };
}

export function upgrade_info(c, id) {
  const q = c.land.pieces.get(id);
  if (!q || !rule(q)) return no('Choose a building, wall, tower or gate.');
  const pl = c.places.get(q.place),
    kind = kind_of(q),
    r = rule(q),
    info = { id, place: pl.id, kind, name: name(kind), ...look_level(q), rows: level_rows(q), options: [] };
  const option = (order) => ({ order, ...c.preview(order) });
  if (q.job) {
    const list = at_work(c, pl),
      index = list.indexOf(q),
      before = list.slice(0, index).filter((x) => x.sound());
    return {
      ...info,
      ok: false,
      why: !q.sound()
        ? 'Mend it to finish the work.'
        : busy(c, pl)
          ? 'Work waits for peace.'
          : before.length
            ? 'Waiting for builders.'
            : 'The builders are here.',
      position: index + 1,
      active: !!active(q),
      done: done_of(q),
      nextPath: q.job[0],
      time: remaining(q),
      wait: before.reduce((n, x) => n + remaining(x), 0),
      cancel: option({ do: 'cancel_upgrade', id }),
    };
  }
  const paths = q.level === 2 && r.paths ? Object.keys(r.paths) : [undefined];
  if (q.level < 3) info.options = paths.map((path) => option({ do: 'upgrade', id, path }));
  const choose = r.paths && c.land.of_place(pl.id).some((x) => kind_of(x) === kind && x.level === 2 && !x.job && x.sound()) && q.level !== 1;
  info.all = (choose ? Object.keys(r.paths) : [undefined]).map((path) =>
    option({ do: 'upgrade_all', place: pl.id, kind, path, ...(q.level < 3 && { level: q.level }) }),
  );
  return { ...c.preview({ do: 'upgrade', id }), ...info };
}

// What the builders have before them at a place, in their order.
export function upgrade_queue(c, pl) {
  let wait = 0;
  const peace = !busy(c, pl);
  return at_work(c, pl).map((q, i) => {
    const sound = q.sound(),
      kind = kind_of(q),
      time = remaining(q),
      path = UPGRADES[kind].paths?.[q.job[0]],
      o = {
        id: q.id,
        n: i + 1,
        kind,
        name: name(kind),
        level: q.level + 1,
        path: path?.name || '',
        sound,
        peace,
        active: !!active(q) && sound,
        done: done_of(q),
        time,
        ready: wait + time,
      };
    if (sound) wait += time;
    return o;
  });
}
// How many of each kind stand at each level: [{kind, name, levels: [first, second, third], paths: {name: n}, work}]
export function level_counts(c, pl) {
  const M = new Map();
  for (const q of c.land.of_place(pl.id)) {
    const k = kind_of(q);
    if (!UPGRADES[k] || q.dead) continue;
    const o = M.get(k) || M.set(k, { kind: k, name: name(k), levels: [0, 0, 0], paths: {}, work: 0, first: q.id, best: 0 }).get(k),
      p = UPGRADES[k].paths?.[q.path]?.name;
    o.levels[q.level - 1]++;
    if (q.job) o.work++;
    if (p) o.paths[p] = (o.paths[p] || 0) + 1;
    if (!o.best || q.level < o.best) {
      o.best = q.level;
      o.first = q.id;
    }
  }
  return [...M.values()];
}

// Lords pay the market price from their single treasury. Leave coin for troops and castle stages.
export function lord_upgrade(c, l, pl) {
  if (c.day < 2 || pl.upgrades || pl.mending || l.threat || busy(c, pl) || c.t < (l.improve || 0) || l.gold < 160) return;
  if (c.works.some((w) => w.place === pl.id)) return;
  l.improve = c.t + C.day * 3;
  const order = l.id === 'crag' ? ['wall', 'gate', 'tower'] : l.id === 'fen' ? ['tower', 'gate', 'wall'] : ['gate', 'tower', 'wall'];
  const list = c.land.of_place(pl.id).filter((q) => is_fort(q) && q.level < 3 && q.sound());
  list.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.level - b.level || b.w - a.w || a.id - b.id);
  const q = list[0];
  if (q) c.do({ do: 'upgrade', by: l.id, id: q.id });
}

export function bot_upgrade(bot, c, h, preferred) {
  const tall = bot.style === 'tall',
    wide = bot.style === 'wide',
    S = h.store;
  if (wide || bot.s.only_build || bot.s.plain || h.upgrades || h.mending || h.siege || c.t < (tall ? 30 : 600)) return false;
  if (!tall && (preferred || S.stone < 140 || S.iron < 18 || S.gold < 100)) return false;
  if (!preferred && !bot.soon(c, 'improve', tall ? 25 : 300)) return false;
  const s = stands(c, h),
    hungry = h.food_days < 2.5;
  const list = preferred
    ? [preferred]
    : [
        hungry && 'farm',
        c.room_left() < 8 && 'barracks',
        h.aim < 55 && 'tavern',
        S.stone < 100 && 'quarry',
        S.gold < 200 && 'market',
        'mine',
        'farm',
        'market',
        'barracks',
        'mill',
        'granary',
        'smithy',
        'woodcutter',
        'quarry',
        'chapel',
        'tavern',
        'stable',
        'well',
        'bell',
        'gate',
        'tower',
      ];
  for (const k of list) {
    if (!k || k === bot.s.never || k === 'house' || (k === 'farm' && s.n.farm < 3) || (k === 'woodcutter' && s.n.woodcutter < 2)) continue;
    const ids =
      s.ids[k] ||
      (k === 'gate' || k === 'tower'
        ? c.land
            .of_place(h.id)
            .filter((x) => x.kind === k)
            .map((x) => x.id)
        : []);
    const q = ids
      .map((id) => c.land.pieces.get(id))
      .filter((x) => x.level < 3 && x.sound())
      .sort((a, b) => (h.yields[b.id] || 1) - (h.yields[a.id] || 1) || a.level - b.level)[0];
    if (!q) continue;
    const r = rule(q),
      price = r[q.level + 1].cost;
    if (S.stone < price.stone + (tall ? 15 : 80) || S.iron < price.iron + (tall ? 0 : 12)) continue;
    const paths = {
      farm: 'harvest',
      mill: 'fine',
      market: h.aim < 55 ? 'fair' : 'guild',
      chapel: h.grief > 5 ? 'hospice' : 'nave',
      tavern: h.people > 160 ? 'hall' : 'music',
      smithy: h.forge ? 'arms' : 'tools',
      granary: h.cap.food > h.people * 6 ? 'cellar' : 'bins',
      barracks: s.up?.veteran ? 'speed' : 'guard',
    };
    const cmd = { do: 'upgrade', id: q.id, path: q.level === 2 ? paths[k] : undefined };
    if (c.preview(cmd).ok) return bot.yes(c, cmd);
  }
  return false;
}

// ---------------------------------------------------------------- the size of a place (growth.js passes it on; here because districts.js needs it early)
export const TIERS = [
  { name: 'Village', from: 0, blocks: 0 },
  { name: 'Town', from: 100, blocks: 0, line: (n) => `${n} is a town now. A market square is laid out and lamps are lit.` },
  { name: 'City', from: 300, blocks: 6, line: (n) => `${n} is a city now. The main streets are paved.` },
  { name: 'Great city', from: 900, blocks: 22, line: (n) => `${n} is a great city now. Its gates become arches and trees line the avenues.` },
  { name: 'Metropolis', from: 2200, blocks: 60, line: (n) => `${n} is a metropolis now. Its lights are seen from far away.` },
  { name: 'Giant city', from: 4500, blocks: 110, line: (n) => `${n} is a giant city now. Few in the world are larger.` },
];
export function tier_of(pl) {
  const n = pl?.kind === 'site' ? 0 : pl?.people || 0;
  let t = 0;
  while (t < TIERS.length - 1 && n >= TIERS[t + 1].from) t++;
  return t;
}
