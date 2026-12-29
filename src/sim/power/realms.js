// The realms: what a king owns, earns and can keep under arms, how calm his places are, and where he sits (docs/full/power.md 3).
// What he wants with it is brain.js, his wars are wars.js. The same rules hold for you, only your gold and your soldiers come from your cities.
import { Defs } from '../defs.js';
import { Armies } from '../armies.js';
import { AGE_CAP, cost_of_age } from '../eras.js';
import { REGIONS } from '../lands.js';
import { PLACES, place, first_siege } from '../atlas.js';
import { SPECIALS, SPECIAL, role_of, pick_kind, upgrade_to, dear_k } from '../units.js';
import { power, POWER } from '../lords.js';
import { count, stands, mend_step } from '../city.js';
import { hard as hard_of } from '../difficulty.js';
import { on_slot, part_of, power_event } from '../slots.js';
import { town_level } from '../towns.js';
import { goods_known } from '../goods.js';
import { value_of } from '../quick.js';
import { RIDE } from '../roadnet.js'; // joined_by of ways.js, see there
import { world_calm, calm_same } from '../hold.js';
import { REBEL, house, n_many, old_words } from '../leaf.js';
import { strength_of } from '../fame_words.js';
import { court } from '../seat.js';
import { great } from '../scenes.js';
import { KINGDOMS, KINGDOM_IDS, kingdom_of, leader_of, perk } from './kingdoms.js';
import { allies, rel, relations_step } from './relations.js';

const fate = () => part_of('fate.js'); // not imported: it needs this file while it is being loaded
const DAY = Defs.CITY.day,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const by_size = (rows) => rows.filter((r) => r.n).sort((a, b) => Math.abs(b.n) - Math.abs(a.n));

// How a king parts his gold: soldiers, learning and the great project, building.
export const SPLIT = { war: [0.7, 0.15, 0.15], race: [0.35, 0.5, 0.15], grow: [0.4, 0.25, 0.35], defend: [0.75, 0.1, 0.15] };
const SPLIT_OF = {
  spread: 'war',
  conquer: 'war',
  raid: 'war',
  avenge: 'war',
  league: 'war',
  betray: 'war',
  free: 'war',
  race: 'race',
  ship: 'race',
  hold: 'defend',
};
const START = { seat: 54, place: 16 }; // strength at the start
const NOBODY = { castle: 40, weak: 10, free: 40, ruin: 0 }; // men in walled places that belong to nobody
const WANT = { castle: 24, village: 14, ruin: 8, site: 4 }; // strength he likes to see in a place, in the scale of age 1
export const CALM = { taken: 25, yielded: 55, joined: 80, own: 60, safe: 60, home: 80, sign: 15, rose: 30 };
const WEIGHT = { capital: 30, free: 14, castle: 14, ruin: 5, village: 4, site: 2 }; // of the whole land, world.md 2.4

const REGION_OF = {};
for (const r in PLACES) for (const p of PLACES[r]) REGION_OF[p[0]] = r;
const capital_of = (c, id) => place(c, id === 'you' ? c.me : id);
const is_capital = (pl) => pl.id === 'home' || Object.hasOwn(KINGDOMS, pl.id);
const walled = (pl) => pl.kind === 'castle' || pl.kind === 'home';
const known_king = (c, id) => id === 'you' || !!rel(c, 'you', id)?.met;
const people_of = (pl) => pl.people || { castle: 60, home: 90, ruin: 14, village: 28 }[pl.kind] || 0;

// Nobody counts the people in the castles of kings (pl.people is 0 there), but they live there: as many as you find when you take it, less those who died (pl.fell).
export const folk_in = (pl) =>
  pl.people || Math.max(0, (pl.kind === 'castle' || pl.kind === 'home' ? 55 + 8 * (pl.level || 0) : people_of(pl)) - (pl.fell || 0));
export function folk_dies(pl, n) {
  if (pl.people) pl.people = Math.max(0, pl.people - n);
  else pl.fell = (pl.fell || 0) + n;
}

export const places_of = (c, id, kind = '') => c._list().filter((q) => q.owner === id && (!kind || q.kind === kind));
export const seat_of = (c, id) => c.places.get(id === 'you' ? c.play?.seat || 'home' : c.lords.get(id)?.seat) || null;
// What a place gives of what it could: a quarter at first, all of it when it is calm.
export const yield_of = (pl) => clamp((pl.calm ?? 100) / 100, 0.25, 1);

// ---------------------------------------------------------------- the beginning
export function make_realms(c) {
  for (const pl of c.places.values()) {
    pl.region = REGION_OF[pl.id === 'home' ? c.me : pl.id] || pl.region || '';
    pl.folk_of = pl.region;
  }
  const near = (id, list) => {
    const p = capital_of(c, id).p;
    return list
      .map((q) => c.places.get(q))
      .filter(Boolean)
      .sort((a, b) => dist(a.p, p) - dist(b.p, p) || (a.id < b.id ? -1 : 1));
  };
  for (const id of KINGDOM_IDS) {
    const cap = id !== c.me && place(c, id);
    if (!cap) continue;
    const K = KINGDOMS[id],
      L = leader_of(id, 1);
    c.lords.set(id, {
      id,
      name: L.full,
      short: L.name,
      line: K.motto,
      alive: true,
      state: 'free',
      over: '',
      seat: cap.id,
      leader: { ...L, born: 0, face: K.face, traits: [], n: { ...K.n } },
      gold: 90,
      purse: { men: 45, build: 45 }, // how much of the gold is meant for what
      earned: 0,
      goods: {},
      keys: {},
      recruit: 0,
      away: 0,
      grown: 0,
      share: 0,
      lost: 0,
      tired: 0,
      learned: 0,
      raids: 0,
      talked: -999,
      goal: null,
      plan: null,
      mem: [],
      fails: [],
      mood: 'cool',
      faith: perk(c, id, 'faith_start'),
      nukes: 0,
      used: 0,
      itch: 0,
      saw: null,
    });
    const mine = [cap, ...near(id, REGIONS[id].castles).slice(0, 1), ...near(id, REGIONS[id].villages).slice(0, 3)];
    for (const pl of mine) {
      pl.first = id;
      pl.level ||= 1;
      pl.rule = 'held';
      pl.food_days = 8;
      pl.garrison = levy(c, id, pl === cap ? START.seat : START.place);
      const L = pl === cap && c.land.places.get(pl.id)?.look; // his colours: the view reads them here
      if (L) for (const k in Defs.LOOK_DEFAULT) L[k] = KINGDOMS[id].look[k] ?? L[k];
      c._own(pl, id);
    }
  }
  // the others belong to nobody
  const crafts = ['food', 'wood', 'stone', 'gold', 'iron'],
    home = c.places.get('home').p,
    strong = first_siege(c),
    free = new Set(KINGDOM_IDS.map((r) => REGIONS[r].free));
  let i = 0;
  for (const pl of c.places.values()) {
    const militia = (n) => {
      pl.militia = n;
      if (!pl.owner && n) pl.garrison = { spear: Math.ceil(n * 0.6), archer: Math.floor(n * 0.4) };
    };
    if (pl.kind === 'village') {
      pl.craft ||= crafts[i++ % 5];
      pl.people = 24 + Math.floor(c.rnd() * 8);
      pl.feel = 0;
      militia(Math.round(clamp(21 + dist(pl.p, home) / 13, 25, 32)));
    } else if (pl.kind === 'castle' && !pl.owner)
      militia(free.has(pl.id) ? NOBODY.free : pl.region === c.me && pl.id !== strong ? NOBODY.weak : NOBODY.castle);
  }
}

// ---------------------------------------------------------------- strength
const fleets = (pl) => strength_of(pl.ships || {}) + strength_of(pl.air || {});
export function strength(c, id) {
  let p = 0;
  for (const q of c._list()) if (q.owner === id) p += power(q.garrison, null, q.hero && c.heroes.get(q.hero)) + fleets(q);
  for (const a of c.armies.values()) if (a.owner === id) p += power(a.units, null, a.hero && c.heroes.get(a.hero));
  return p;
}
// The strength his land can keep. Land that is not calm adds little and pulls the rest down: a new conquest does not pay at once.
export function cap_of(c, id) {
  const seat = seat_of(c, id);
  let n = 36,
    calm = 0,
    k = 0;
  for (const q of c._list()) {
    if (q.owner !== id || q.kind === 'site') continue;
    calm += yield_of(q);
    k++;
    if (q === seat) continue;
    n += is_capital(q) ? 30 : q.kind === 'castle' ? 20 : q.kind === 'village' ? 12 : 0;
  }
  return (
    n *
    AGE_CAP(c.age_of(id)) *
    perk(c, id, 'men') *
    (id === 'you' ? 1 : hard_of(c).men) *
    (k ? calm / k : 0) *
    (id === 'you' ? 1 : even(c, id) * (c.lords.get(id).arms || 1))
  );
}
// So that no king is hopeless and none beats all: so many times the men, and the men for his gold, by age (KINGDOMS.even, from real fights: test/kings_even.mjs)
export const even = (c, id) => kingdom_of(c, id).even?.[c.age_of(id)] || 1;
// From the third age on a king who sees somebody far stronger than himself calls up more men than his land can feed, and pays for them every day out of the
// gold for his soldiers. l.arms: so many times what the land bears. He wants half of what the strongest has; without gold it goes down again.
// The guard of a king's own city, on top of what the land feeds, out of his gold: it never marches (guard_of in ops.js). In a war he calls the citizens too.
// Every place he holds sends men for it: whoever takes his villages and castles first finds fewer at the gate of his capital.
// day: so much of it can come new in a day, less than a siege takes. most: whoever stands there beyond that belongs to the field army and goes to its camp.
const CITY = {
  part: [0, 0.24, 0.4, 0.3, 0.3, 0.3, 0.36, 0.4],
  war: 1.5,
  least: 60,
  own: 0.5,
  each: 0.05,
  top: 1.3,
  day: 0.1,
  most: 1.2,
  out: 0.5,
  from: 8000, // seconds of the game: so late that no young king starves for his guard, and early enough that it stands when the second age begins
  men: 45,
  folk: 8,
  fear: 0.15, // so much more for each capital that has fallen to you
  haste: 0.5, // and then so much of it can come in a day
};
function guard_full(c, id) {
  const cap = cap_of(c, id),
    at = real_guard(c) && seat_of(c, id)?.garrison,
    each = at && count(at) ? Math.min(2.5, Math.max(1, power(at) / count(at))) : 1, // counted in heads: ten knights are ten men, not seventeen
    n = places_of(c, id).filter((q) => q.kind !== 'site').length,
    war = (c.wars || []).some((w) => !w.over && [...w.a, ...w.b].includes(id)) ? CITY.war : 1;
  // even a small king keeps a few score men at his gate, as far as his land can feed them
  return Math.max(
    CITY.part[c.age_of(id)] * Math.min(CITY.top, CITY.own + CITY.each * n) * cap * war,
    Math.min(CITY.least * AGE_CAP(c.age_of(id)), cap * 0.4),
    // from the later part of the first age on, whatever age he is in himself: more than ninety men for a king with six places, paid from his gold, and more for each place beyond.
    // Before, his guard went by his own age alone, and at the beginning of the second age a capital stood there with 10 to 30 men
    real_guard(c) ? (CITY.men + CITY.folk * n) * each * (1 + CITY.fear * Math.min(4, fallen(c, id))) : 0,
  );
}
// So many capitals of other kings are in your hands. Whoever sees that fills his own walls, and fast
const real_guard = (c) => c.full && (c.age >= 2 || c.t > CITY.from);
const fallen = (c, id) => {
  let n = 0;
  for (const o of c.lords.keys()) if (o !== id && c.places.get(o)?.owner === 'you') n++;
  return n;
};
export const city_guard = (c, id) => (c.lords.get(id)?.unpaid ? 0 : guard_full(c, id));
// Men of his own land change places, the weakest kind first: nobody is new, the place they leave stands emptier. Returns how much strength is left to move.
function shift(from, to, left) {
  for (const k of Object.keys(from.garrison).sort((a, b) => POWER[a] - POWER[b]))
    while (from.garrison[k] > 0 && left >= POWER[k]) {
      left -= POWER[k];
      to.garrison[k] = (to.garrison[k] || 0) + 1;
      if (--from.garrison[k] <= 0) delete from.garrison[k];
    }
  return left;
}
// Garrisons of his towns and castles by age, on top of what the land feeds: men he would like to see there, and the part of his gold that goes into them.
// Castles first, then the villages nearest to whoever he fears most: that is his front. What stands there never marches (pl.watch, guard_of in ops.js).
const POSTS = {
  castle: [0, 0, 0, 30, 60, 80, 90, 100],
  village: [0, 0, 0, 14, 25, 32, 36, 40],
  pay: [0, 0, 0, 0.03, 0.3, 0.3, 0.3, 0.3],
  days: 60,
  keep: 0.1,
};
function posts(c, l, seat, age, who, d) {
  // gold that lies idle in the builders' chest, more than the next wall costs, goes to the garrisons
  const low = Math.min(5, seat.level, ...places_of(c, l.id, 'castle').map((q) => q.level)),
    idle = POSTS.pay[age] >= 0.3 ? l.purse.build - (low < 5 ? 170 + 150 * low : 100) * cost_of_age(age) * 1.2 : 0;
  if (idle > 0) {
    const n = Math.min(idle, idle * 0.2 * d);
    l.purse.build -= n;
    l.purse.men += n;
  }
  delete seat.watch; // a castle that has become his capital has the city guard instead
  const all = places_of(c, l.id).filter((q) => q !== seat && q.kind !== 'site');
  let left = 0;
  if (POSTS.pay[age] && !l.unpaid) left = (POSTS.pay[age] * income_of(c, l.id).gold + l.purse.men / POSTS.days) / POSTS.keep;
  const theirs = left && who ? places_of(c, who) : [],
    far = new Map(all.map((q) => [q, theirs.reduce((d, p) => Math.min(d, dist(p.p, q.p)), Infinity)])),
    one = POWER[pick_kind(c, l.id, 'line')] || 1;
  for (const q of all.sort((a, b) => walled(b) - walled(a) || far.get(a) - far.get(b) || (a.id < b.id ? -1 : 1))) {
    const n = Math.min(left, (POSTS[walled(q) ? 'castle' : 'village'][age] || 0) * one);
    left -= n;
    if (n >= 1) q.watch = Math.round(n);
    else delete q.watch;
  }
}
// Where his field army lies: the castle nearest to whoever he fears most, as long as it does not become harder than his capital, else a village
export function camp_of(c, l, seat) {
  const foe = l.fears ? places_of(c, l.fears) : [],
    seat_pw = c.strength_at(seat),
    far = (q) => foe.reduce((d, p) => Math.min(d, dist(p.p, q.p)), Infinity),
    L = places_of(c, l.id)
      .filter((q) => q !== seat && !q.siege && ['castle', 'village'].includes(q.kind) && !(walled(q) && c.strength_at(q) * 1.1 > seat_pw))
      .map((q) => ({ q, far: far(q) }));
  return L.sort((a, b) => walled(b.q) - walled(a.q) || a.far - b.far || (a.q.id < b.q.id ? -1 : 1))[0]?.q || null;
}
const GUARDS = { line: 0.65, shot: 0.35 }; // townsmen on the wall, no riders and no guns
// Is he the one who fights the great war of this age (great.js), or has said that he will? Then he calls up more men, and pays for them as for all beyond his land
export const sworn_now = (c, id) => c.brain?.great?.who === id && ['word', 'on'].includes(c.brain.great.stage);
const CALL = 0.4; // of what his land feeds
const ALARM = 0.15; // so much more he puts under arms for each capital of another king that you hold, for his good gold
export const watch_of = (c, id) => places_of(c, id).reduce((n, q) => n + (q.watch || 0), 0) + (sworn_now(c, id) ? CALL * cap_of(c, id) : 0);
// and how many of them are really there
const posted = (c, id) => places_of(c, id).reduce((n, q) => n + (q.watch ? Math.min(q.watch, power(q.garrison)) : 0), 0);
export const ARMS = {
  from: 2,
  half: [0, 0, 0.4, 0.45, 0.55, 0.55, 0.55, 0.55],
  most: 2.6,
  rich: 20,
  up: 0.06,
  down: 0.04,
  keep: 0.4,
  say: [1.3, 2, 3],
};
function arm(c, l, seat, d, age) {
  const was = l.arms || 1,
    land = cap_of(c, l.id) / was,
    beyond = Math.max(0, strength(c, l.id) - land),
    there = Math.min(beyond, posted(c, l.id)), // men of the place itself: they live at home and cost a quarter
    more = ((beyond - there) * ARMS.keep + there * POSTS.keep) * d,
    poor = l.purse.men < more;
  // whoever stands beyond what the land feeds, in the city guard or under arms, is paid every day; without gold they go home
  spend(l, 'men', Math.min(more, l.purse.men));
  if (poor) l.unpaid = 1;
  else delete l.unpaid;
  if (age < ARMS.from && was === 1) return void posts(c, l, seat, age, '', d);
  let top = 0,
    who = '';
  for (const o of ['you', ...KINGDOM_IDS]) {
    if (o === l.id || o === c.me || (o !== 'you' && !c.lords.get(o)?.alive) || allies(c, l.id).includes(o)) continue;
    const s = strength(c, o) - posted(c, o); // whoever only stands guard threatens nobody
    if (s > top) [top, who] = [s, o];
  }
  l.fears = who;
  posts(c, l, seat, age, who, d);
  const want = land > 0 ? clamp((ARMS.half[age] * top) / land, 1, ARMS.most) : 1;
  l.arms =
    poor || want < was
      ? Math.max(1, was - ARMS.down * d * (poor ? 3 : 1))
      : Math.min(want, was + ARMS.up * d * (l.purse.men > ARMS.rich * more + 1000 * cost_of_age(age) ? 2 : 1)); // with full chests twice as fast
  // it goes slowly, a few of a hundred a day, and everybody hears of it: when it begins, at twice and at three times what his land feeds
  const step = ARMS.say.find((n) => was < n && l.arms >= n);
  if (step && known_king(c, l.id) && known_king(c, who))
    c.tell(
      'lords',
      step < 2
        ? `${l.name} calls the farmers to the army and buys the newest weapons. ${who === 'you' ? 'You have' : `${c.who(who)} has`} become too strong.`
        : `${l.name} is still arming: ${step === 2 ? 'twice' : 'three times'} as many soldiers as the land can feed, all paid in gold.`,
      seat_of(c, l.id)?.p || null,
      '',
      1,
    );
}

// His next man, so that his soldiers come out in the shares of his kind (KINGDOMS.mix), and later of what he has learned from you.
const foe_now = (c, l) => {
  const w = l && (c.wars || []).find((x) => !x.over && [...x.a, ...x.b].includes(l.id)),
    to = w ? (w.a.includes(l.id) ? w.b : w.a)[0] : l?.goal?.to;
  return KINGDOMS[to] ? to : ''; // you he learns to know in the field: war.AGAINST
};
function mix_now(c, id) {
  const K = kingdom_of(c, id),
    l = c.lords.get(id),
    m = { ...K.mix };
  if (l?.learned) {
    Object.assign(m, K.war.MORE);
    const more = K.war.AGAINST[l.saw?.what] || {};
    for (const r in more) m[r] = (m[r] || 0) + more[r];
  }
  // his own soldiers of this age always belong to it: a tenth of the rest, diggers and siege guns less
  const own = SPECIALS[K.kit]?.[c.age_of(id)]?.[2];
  if (own) m[own] = Math.max(m[own] || 0, sum(K.mix) * (['engineer', 'siege'].includes(own) ? 0.05 : 0.1));
  for (const r in m) if (!pick_kind(c, id, r)) delete m[r]; // no guns in the first age
  // and more of what is worth its price in this age, against the men of the king he is up against
  const age = c.age_of(id),
    F = KINGDOMS[foe_now(c, l)]?.mix,
    v = {};
  for (const r in m) v[r] = value_of(r, age, F);
  const mean = Object.keys(m).reduce((n, r) => n + m[r] * v[r], 0) / (sum(m) || 1);
  for (const r in m) m[r] *= clamp(v[r] / mean, 0.4, 2);
  return sum(m) ? m : { line: 1 };
}
function next_man(c, id, have, mix) {
  const n = {};
  let all = 0;
  for (const k in have) {
    const r = role_of(k);
    n[r] = (n[r] || 0) + have[k];
    all += have[k];
  }
  let role = '',
    low = Infinity;
  for (const r in mix) {
    const x = ((n[r] || 0) + 1) / mix[r];
    if (x < low) {
      low = x;
      role = r;
    }
  }
  const s = SPECIALS[kingdom_of(c, id).kit]?.[c.age_of(id)];
  if (s && s[2] === role && ((have[s[0]] || 0) + 1) / (all + 1) <= SPECIAL.most && Armies.row('UNIT', s[0]).hp > 0) return s[0];
  return pick_kind(c, id, role);
}
// Soldiers of a king's own sort worth about this much.
export function levy(c, id, worth) {
  const u = {},
    mix = mix_now(c, id);
  for (let left = worth; ;) {
    const k = next_man(c, id, u, mix);
    if (left < POWER[k] / 2 && count(u)) return u;
    u[k] = (u[k] || 0) + 1;
    left -= POWER[k];
  }
}

// ---------------------------------------------------------------- income
// { gold, goods, rows } a day. rows add up to gold.
export function income_of(c, id) {
  const l = c.lords.get(id),
    seat = seat_of(c, id),
    rows = [],
    goods = {};
  if (!l?.alive || !seat) return { gold: 0, goods, rows };
  const n = { castle: 0, village: 0, site: 0 };
  for (const q of places_of(c, id)) {
    if (q !== seat && n[q.kind] !== undefined) n[q.kind] += yield_of(q);
    if (q.kind === 'site' && q.good) goods[q.good] = (goods[q.good] || 0) + 4 * yield_of(q);
  }
  let pacts = 0,
    shut = 0;
  for (const o of ['you', ...c.lords.keys()]) {
    if (o === id || (o !== 'you' && !c.lords.get(o).alive)) continue;
    if (rel(c, id, o).pact?.trade) pacts++;
    if (rel(c, o, id).embargo) shut++;
  }
  const put = (text, x) => rows.push({ text, n: x });
  put(`${seat.name}, where the court sits`, 36 + 12 * seat.level);
  put('Castles', 18 * n.castle);
  put('Villages', 9 * n.village * perk(c, id, 'farm') * perk(c, id, 'food') * perk(c, id, 'pasture'));
  put('Mines, woods and fields', 7 * n.site * perk(c, id, 'mine'));
  const shops = perk(c, id, 'trade') - 1; // a third of what the court gets comes from its markets
  if (shops) put('Markets of the capital', (12 + 4 * seat.level) * shops);
  put('Trade pacts', 6 * pacts * perk(c, id, 'trade'));
  put('Merchants who stay away', -10 * shut);
  const times = cost_of_age(c.age_of(id)) * perk(c, id, 'tax') * hard_of(c).gold * (seat.siege ? 0.2 : 1);
  let gold = 0;
  for (const r of rows) gold += r.n *= times;
  const cut = gold > 0 ? gold * house.shut(c, id) : 0;
  if (cut) put('Nobody trades with whoever used the great bomb', -cut);
  gold -= cut;
  if (gold < 0) {
    put('Debts', -gold);
    gold = 0;
  }
  return { gold, goods, rows: by_size(rows) };
}
const aim_of = (c, l, seat) =>
  seat.siege
    ? 'defend'
    : SPLIT_OF[l.goal?.kind] || (!l.goal && (c.wars || []).some((w) => !w.over && [...w.a, ...w.b].includes(l.id)) ? 'war' : 'grow');
// Gold may come and go by other hands (gifts, ransom, tribute): what is there is parted anew, what is missing is missing everywhere.
function part_gold(l, share) {
  const p = l.purse,
    more = l.gold - p.men - p.build;
  if (more >= 0) {
    p.men += (more * share[0]) / (share[0] + share[2]);
    p.build = l.gold - p.men;
  } else {
    const k = Math.max(0, l.gold) / (p.men + p.build || 1);
    p.men *= k;
    p.build *= k;
  }
}
const spend = (l, key, n) => {
  l.purse[key] = Math.max(0, l.purse[key] - n);
  l.gold = Math.max(0, l.gold - n);
};

// ---------------------------------------------------------------- one realm at a time, each every eight seconds
export function realm_step(c) {
  const id = KINGDOM_IDS[Math.floor(c.n / 20) % KINGDOM_IDS.length],
    dt = KINGDOM_IDS.length;
  if (id === c.me) return calm_all(c, 'you', dt);
  const l = c.lords.get(id);
  if (!l?.alive) return;
  relations_step(c, id, dt);
  calm_all(c, id, dt);
  const seat = seat_of(c, id);
  if (l.alive && seat?.owner === id) king_turn(c, l, seat, dt / DAY, dt);
}
function calm_all(c, id, dt) {
  const st = strain(c, id);
  calm_same(true);
  try {
    for (const pl of places_of(c, id)) {
      if (pl.owner !== id) continue;
      const was = pl.calm;
      calm_step(c, pl, dt, st);
      if (pl.owner !== id || pl.calm < CALM.safe || was < CALM.safe) calm_same(true); // something may have happened there: asked again
    }
  } finally {
    calm_same(false);
  }
}
function king_turn(c, l, seat, d, dt) {
  const { gold, goods } = income_of(c, l.id),
    share = SPLIT[aim_of(c, l, seat)],
    age = c.age_of(l.id),
    vassal = l.state === 'vassal' ? 0.2 : 0;
  l.earned += gold * d;
  l.gold += gold * d * (1 - vassal) * (1 - share[1]); // scholars are paid as it comes in; race.js counts what they do with it
  part_gold(l, share);
  if (vassal) {
    const over = c.lords.get(l.over);
    if (over) over.gold += gold * d * vassal;
    else if (l.over === 'you') seat_of(c, 'you').store.gold += gold * d * vassal;
  }
  for (const k in goods) l.goods[k] = Math.min(600, (l.goods[k] || 0) + goods[k] * d);
  arm(c, l, seat, d, age);
  soldiers(c, l, seat, d, age);
  buildings(c, l, seat, d, dt, age);
  for (const pl of places_of(c, l.id)) pl.food_days = pl.siege ? pl.food_days : 8;
  if (!l.learned && c.day >= 6) {
    l.learned = 1;
    if (known_king(c, l.id)) c.tell('lords', old_words(KINGDOMS[l.id].war.FIRST, c.age).replace('{name}', l.name), seat.p, 'warn', 1);
  }
}
// So much strength of new men comes to his flag in a day
const calls_up = (c, id, seat, villages, age, now, cap) =>
  (9 + 3 * seat.level + 2 * villages) * AGE_CAP(age) * (sworn_now(c, id) ? 2.5 : now < cap * 0.5 ? 1.35 : 1) * (1 + 0.25 * Math.min(4, fallen(c, id))) * (1 + perk(c, id, 'mood') / 50) * house.slow(c, id);
function soldiers(c, l, seat, d, age) {
  const id = l.id,
    now = strength(c, id),
    city = city_guard(c, id),
    cap = cap_of(c, id) * (1 + ALARM * Math.min(4, fallen(c, id))) + city + watch_of(c, id), // paid like all beyond what his land feeds
    all = places_of(c, id),
    full = guard_full(c, id),
    camp = camp_of(c, l, seat),
    there = power(seat.garrison);
  // the capital: new guards come a few a day, and nobody comes in or out while it is surrounded
  const alarm = c.full && fallen(c, id) > 0,
    a_day = alarm ? CITY.haste : CITY.day;
  l.gate = Math.min(a_day * full, (l.gate || 0) + a_day * full * d);
  l.leave = seat.siege || !camp || there <= full * CITY.most ? 0 : (l.leave || 0) + (there - full * CITY.most) * CITY.out * d;
  if (l.leave) l.leave = shift(seat, camp, l.leave);
  // no room for new men, and the capital stands too empty: they come from the camp of the field army
  if (
    camp &&
    !seat.siege &&
    l.gate > 0 &&
    !l.unpaid &&
    there < full * 0.8 &&
    now > cap * 0.95 &&
    power(camp.garrison) > (camp.watch || 0) * 1.2 &&
    !sworn_now(c, id)
  )
    l.gate = shift(camp, seat, l.gate);
  // a neighbour's capital has fallen: he does not wait for new men, his villages and castles send theirs, down to half of what they have
  if (alarm && !seat.siege && l.gate > 0 && there < full * 0.9 && !sworn_now(c, id)) {
    const from = all.filter((q) => q !== seat && !q.siege && q.kind !== 'site').sort((a, b) => power(b.garrison) - power(a.garrison) || (a.id < b.id ? -1 : 1))[0],
      n = from ? Math.min(l.gate, power(from.garrison) - Math.max(from.watch || 0, 8 * AGE_CAP(age))) : 0;
    if (n > 0) l.gate -= n - shift(from, seat, n);
  }
  if (now > cap * 1.15) {
    // more than the land can feed: they go home to their fields, from where most of them stand
    let from = null,
      most = 0;
    for (const q of all) {
      const n = q.siege ? 0 : power(q.garrison) - (q === seat ? city : q.watch || 0);
      if (n > most) [most, from] = [n, q];
    }
    l.away += Math.min(now - cap * 1.15, most * 0.3 * d);
    while (from) {
      const k = Object.keys(from.garrison).sort((a, b) => from.garrison[b] - from.garrison[a])[0];
      if (!k || l.away < POWER[k]) break;
      l.away -= POWER[k];
      if (--from.garrison[k] <= 0) delete from.garrison[k];
    }
    return;
  }
  l.away = 0;
  let villages = 0;
  for (const q of all) if (q.kind === 'village') villages += yield_of(q);
  l.recruit = Math.min(40 * AGE_CAP(age), l.recruit + d * calls_up(c, id, seat, villages, age, now, cap)); // a gloomy people comes less gladly
  // where they are missed most; the rest go to the camp of the field army
  const one = POWER[pick_kind(c, id, 'line')] || 1;
  // his capital first, as long as it lacks guards; it is the hardest place he has: no castle that comes near it gets more than its post
  const seat_pw = c.strength_at(seat),
    first = !seat.siege && power(seat.garrison) < full && l.gate > 0;
  let to = first ? seat : camp || (seat.siege ? null : seat),
    low = 0.85;
  for (const q of first || sworn_now(c, id) ? [] : all) {
    if (q === seat || q.siege || (walled(q) && c.strength_at(q) * 1.1 > seat_pw)) continue;
    // a post is counted in men, not in strength: a few of the best do not make a garrison
    const x = Math.min(power(q.garrison) / ((WANT[q.kind] || 8) * AGE_CAP(age)), q.watch ? (count(q.garrison) * one) / q.watch : Infinity);
    if (x < low) {
      low = x;
      to = q;
    }
  }
  if (!to) return;
  const each = 5 * strain(c, id).pay * (c.weary?.[id] > 60 ? 1.25 : 1), // tired of war: war.js weary_price
    mix = mix_now(c, id);
  let room = cap - now;
  for (;;) {
    const k = next_man(c, id, to.garrison, to.watch && to !== seat ? GUARDS : mix),
      p = POWER[k],
      gold = (p * each * dear_k(c, id, k)) / even(c, id);
    if (!(l.recruit >= p && l.purse.men >= gold && room >= p && (!first || l.gate > 0))) break; // also when a kind has no strength in the table
    to.garrison[k] = (to.garrison[k] || 0) + 1;
    l.recruit -= p;
    if (first) l.gate -= p;
    room -= p;
    spend(l, 'men', gold);
  }
  // the ranks are full: now the old weapons are changed, a man at a time
  if (now > cap * 0.9 && !seat.siege)
    for (const k in seat.garrison) {
      const n = upgrade_to(c, id, k);
      if (!n) continue;
      while (seat.garrison[k] > 0 && l.recruit >= POWER[n] && l.purse.men >= POWER[n] * each * 0.5) {
        seat.garrison[k]--;
        seat.garrison[n] = (seat.garrison[n] || 0) + 1;
        l.recruit -= POWER[n];
        spend(l, 'men', POWER[n] * each * 0.5);
      }
      if (seat.garrison[k] <= 0) delete seat.garrison[k];
      break;
    }
}
function buildings(c, l, seat, d, dt, age) {
  const k = cost_of_age(age) * perk(c, l.id, 'wall_cost');
  for (const pl of places_of(c, l.id)) {
    if (!pl.mending) continue;
    // masons put it right after a fight, at your prices and your pace
    for (const g of ['stone', 'wood']) {
      const each = Defs.CITY.price[g][0],
        n = Math.min(60 - pl.store[g], (l.purse.build - 40) / each);
      if (n > 0) {
        pl.store[g] += n;
        spend(l, 'build', n * each);
      }
    }
    mend_step(c, pl, stands(c, pl), dt);
  }
  l.grown += d * perk(c, l.id, 'grow');
  if (l.grown < 13) return;
  const pl = [seat, ...places_of(c, l.id, 'castle')].find((q) => q.level < 5 && !q.siege && !q.mending && !c.fights.some((f) => f.place === q.id)),
    price = pl && (170 + 150 * pl.level) * k;
  if (!pl || l.purse.build < price) return;
  spend(l, 'build', price);
  l.grown = 0;
  pl.level++;
  town_level(c, pl);
  if (known_king(c, l.id)) c.tell('build', `${l.name} has made ${pl.name} stronger.`, pl.p, '', 0);
}

// ---------------------------------------------------------------- calm and strain
// How far he is stretched: { n: 0..60, pay: his soldiers cost so many times more, places, text }. Under 30 nobody feels it.
export function strain(c, id) {
  let n = 0,
    places = 0;
  for (const q of c._list())
    if (q.owner === id && q.kind !== 'site' && (q.calm ?? 100) < CALM.safe) {
      places++;
      n += walled(q) ? 6 : 3;
    }
  n = Math.min(60, n * perk(c, id, 'strain'));
  const felt = n >= 30 ? n : 0,
    are = places === 1 ? 'One place is' : `${n_many(places, 'place is', 'places are')}`;
  return {
    n,
    places,
    felt,
    pay: 1 + felt / 100,
    text: !places ? '' : felt ? `Stretched: ${are} not calm yet. Soldiers cost ${Math.round(felt)}% more.` : `${are} not calm yet.`,
  };
}
// How many places a king can look after. With more his borders are too long for his guards: what he took from others grows restless (calm_step), and he wants no more (brain.js).
export const hold_of = (c, id) => 14 + 4 * c.age_of(id);
// Moves the calm of one place by dt seconds, and answers { n: points a day, rows }. With dt 0 it only answers: that is the preview.
// The only writer of pl.calm besides orders and a change of hands.
export function calm_step(c, pl, dt = 0, st = strain(c, pl.owner)) {
  const id = pl.owner,
    folk = id === 'you' ? c.me : id,
    rows = [],
    put = (text, n) => n && rows.push({ text, n });
  // the capital a people was born with never tires of its own king; a site has nobody who could
  const moved = id && pl.kind !== 'site' && (pl.folk_of !== folk || (pl.rule_t > 0 && !is_capital(pl)) || pl.calm < 100);
  if (!moved || pl.siege) return { n: 0, rows };
  const seat = seat_of(c, id),
    men = count(pl.garrison);
  put('Time heals', 4);
  if (men >= people_of(pl) / 12) put('Guards in the streets', 3);
  if (pl.mood >= 55) put('People live well', 3);
  if (goods_known(c, id).some((g) => REGIONS[pl.region]?.goods.includes(g))) put('Their own goods in the shops', 4);
  if (seat && seat !== pl && RIDE.joined_by(c, pl.id, seat.id)) put('A road to your capital', 2);
  if (pl.hungry > 0.2) put('They go hungry', -5);
  if (pl.rule === 'hard') put('Ruled hard', -4);
  for (const w of c.wars || [])
    if (!w.over && c.t - w.t > 6 * DAY && (w.a.includes(id) || w.b.includes(id))) put(`A long war${w.name ? `: ${w.name}` : ''}`, -3);
  if ((c.weary?.[id] || 0) > 60) put('Tired of war', -2);
  // yours are not in this: for you the strain below, feasts, guards and governors do it
  const over = id !== 'you' && pl.folk_of !== id ? places_of(c, id).length - hold_of(c, id) : 0;
  if (over > 0) put('Borders too long for their guards', -Math.min(14, 4 + over));
  if (pl.folk_of !== folk) put(`${id === 'you' ? 'You' : 'He'} used the great bomb`, house.bitter(c, id));
  if (pl.stir && c.t - pl.stir < DAY) put('Their old king won a fight near here', -8);
  for (const r of world_calm(c, pl)) put(r.text, r.n);
  for (const r of c.play?.exile ? fate().fate_calm(c, pl) : []) put(r.text, r.n);
  let up = 0,
    down = 0;
  for (const r of rows) r.n > 0 ? (up += r.n) : (down -= r.n);
  const easy = id === 'you' ? (hard_of(c).calm ?? 1) : 1;
  put(easy > 1 ? 'A gentle land (your choice)' : 'A hard land (your choice)', up * (easy - 1));
  put('Stretched over too many places', (-up * easy * st.felt) / 100);
  put('Angry under your rule', -down * (perk(c, id, 'unrest') - 1));
  let n = 0;
  for (const r of rows) n += r.n;
  if (dt > 0) {
    const was = pl.calm;
    pl.calm = clamp(was + (n * dt) / DAY, 0, 100);
    if (was < CALM.safe && pl.calm >= CALM.safe) {
      if (id === 'you') c.tell('rule', `${pl.name} is calm now. Nobody there talks of revolt anymore.`, pl.p, 'good', 1);
      power_event(c, { kind: 'calm', by: id, to: pl.folk_of, place: pl.id, n: pl.calm });
    }
    low_step(c, pl, dt);
  }
  return { n, rows: by_size(rows) };
}
// Under 15 for a day: a sign. After one more day they rise.
function low_step(c, pl, dt) {
  if (pl.owner === 'you') return REBEL.low_yours(c, pl, dt); // rebels.js
  if (pl.calm >= CALM.sign) {
    if (pl.low) pl.low = 0;
    return;
  }
  const was = pl.low || 0;
  pl.low = was + dt;
  if (was < DAY && pl.low >= DAY && REBEL.heart_on(c, pl))
    c.tell('lords', `They sing about you in ${pl.name}. If nothing changes they rise against ${c.who(pl.owner)} tomorrow.`, pl.p, 'good', 1);
  if (pl.low < 2 * DAY || (pl.rule === 'hard' && c.t - pl.rule_t < 3 * DAY)) return;
  for (const q of c._list()) if (q.region === pl.region && q.rose && c.t - q.rose < 6 * DAY) return;
  rise(c, pl);
}
// The old king of a people, if he can take them back: he has a place within 200 tiles, or this was his capital and he lives in exile.
export function heir_of(c, pl) {
  if (pl.owner !== 'you' && REBEL.heart_on(c, pl)) return 'you'; // they want you back
  const id = pl.folk_of === c.me ? 'you' : pl.folk_of;
  if (!id || id === pl.owner) return '';
  if (id !== 'you') {
    const l = c.lords.get(id);
    if (!l) return '';
    if (!l.alive) return l.state === 'exile' && is_capital(pl) ? id : '';
  }
  return places_of(c, id).some((q) => q.kind !== 'site' && dist(q.p, pl.p) < 200) ? id : '';
}
function rise(c, pl) {
  const by = pl.owner,
    n = people_of(pl) * 0.35,
    men = { spear: Math.round(n * 0.65), archer: Math.round(n * 0.35) };
  pl.rose = c.t;
  pl.low = 0;
  if (power(men) * c.range(0.7, 1.3) <= power(pl.garrison) * 1.25) {
    pl.calm = CALM.rose;
    pl.grief += 12;
    pl.people = Math.max(Math.min(people_of(pl), 10), people_of(pl) - 4);
    for (const k in pl.garrison) if (!(pl.garrison[k] = Math.floor(pl.garrison[k] * 0.8))) delete pl.garrison[k];
    power_event(c, { kind: 'revolt', by, to: '', place: pl.id, n: 0 });
    return;
  }
  risen(c, pl, men, heir_of(c, pl));
}
// The place throws its holder out and belongs to `to`, or to nobody. men = who guards it now; calmly: he let them go
export function risen(c, pl, men, to, calmly = false) {
  const by = pl.owner,
    seat = !!by && seat_of(c, by) === pl,
    known = by === 'you' || known_king(c, by);
  if (to === 'you' && !pl.people && pl.kind === 'castle') {
    pl.people = folk_in(pl); // nobody counts them under a king; under you they are your people
    delete pl.fell;
  }
  if (by === 'you') c._lose(pl, to);
  else {
    c._own(pl, to);
    pl.rule = '';
    pl.queue = [];
  }
  pl.garrison = men;
  pl.militia = count(men);
  pl.rule_t = c.t;
  pl.calm = to ? CALM.joined : 100;
  const l = c.lords.get(to);
  if (l && !l.alive) Object.assign(l, { alive: true, state: 'free', over: '', seat: pl.id }); // born again
  if (known && !calmly)
    c.tell(
      'revolt',
      `${pl.name} rose against ${by === 'you' ? 'you' : c.who(by)} and threw the soldiers out.${to === 'you' ? ' They are yours again.' : to && known_king(c, to) ? ` They serve ${c.who(to)} again.` : ''}`,
      pl.p,
      by === 'you' ? 'bad' : to === 'you' ? 'good' : '',
      by === 'you' || to === 'you' ? 2 : 0,
    );
  if (!calmly) power_event(c, { kind: 'revolt', by, to, place: pl.id, n: 1, x: { seat } });
  after_loss(c, by, pl);
  if (to === 'you') told_big(c, pl, by, true, seat);
  realm_share(c);
}

// A king's seat or an old capital is yours, however it fell (storm, hunger, an opened gate, a gift at the peace table, a rising that calls you): the greatest moment short of the end,
// and never a line in a corner. A castle taken is the same, smaller. stop.js makes the card from the marks; the crown is told as turn.js counts it.
function told_big(c, pl, was, asked, seat) {
  const l = c.full && pl.kind !== 'site' && c.lords.get(was);
  if (l && (seat || is_capital(pl) || (walled(pl) && !asked))) {
    const big = seat || is_capital(pl),
      to = l.alive && seat_of(c, was),
      cap = capital_of(c, was),
      crown = is_capital(pl)
        ? pl.calm >= CALM.safe
          ? `The crown of ${KINGDOMS[pl.id]?.name || 'this land'} is yours with it.`
          : `The crown of ${KINGDOMS[pl.id]?.name || 'this land'} counts as yours once ${pl.name} is calm: ${Math.round(pl.calm)} of ${CALM.safe} now.`
        : seat && cap && cap.owner !== 'you'
          ? `No crown yet: the crown of ${l.short || l.name} lies at ${cap.name}.`
          : '';
    const text = `${pl.name}, ${seat ? `the seat of ${l.name}` : is_capital(pl) ? 'an old capital' : `a castle of ${l.name}`}, is yours.${seat ? (to ? ` ${l.name} rules from ${to.name} now.` : ` ${l.name} has no place left to rule from.`) : ''}${crown ? ' ' + crown : ''}`,
      marks = { stop: big ? 'seat' : 'castle', lord: was, place: pl.id },
      m = c.news.length;
    great(c, 'taken', text, pl.p, 'good', marks);
    // it is yours, so nothing of it is "a far place", even when it was given far from your eyes (fog.js veils names it has not seen yet)
    const n = c.news.length > m || c.news.length === 300 ? c.news.at(-1) : null;
    if (n?.e === 'taken' && n.t === c.t && !n.stop) Object.assign(n, { text, p: { x: pl.p.x, y: pl.p.y }, ...marks });
  }
}

// ---------------------------------------------------------------- places change hands
// Called at the end of c._take. asked = nobody fought for it: it joined, or its king gave it away (then wars.js sets the calm).
export function realm_taken(c, pl, was, by, asked = false) {
  pl.stir = 0;
  pl.low = 0;
  pl.calm = !by || pl.kind === 'site' ? 100 : asked ? CALM.joined : pl.folk_of === (by === 'you' ? c.me : by) ? CALM.own : CALM.taken;
  const seat = !!was && seat_of(c, was) === pl;
  after_loss(c, was, pl); // first: who hears of it, and may kneel now, must find the court where it is
  power_event(c, {
    kind: 'taken',
    by,
    to: was,
    place: pl.id,
    n: pl.kind === 'site' ? 2 : is_capital(pl) ? 30 : walled(pl) ? 12 : 3,
    x: { asked, seat },
  });
  if (by === 'you') told_big(c, pl, was, asked, seat);
  // his own old capital is his again: he moves back
  const cap = capital_of(c, by);
  if (cap === pl) by === 'you' ? c.play && court(c, pl) : c.lords.has(by) && (c.lords.get(by).seat = pl.id);
}
function after_loss(c, id, pl) {
  if (id !== 'you' && !c.lords.get(id)?.alive) return;
  if (seat_of(c, id) === pl) move_seat(c, id);
}
// The court goes to the best place that is left: a castle before a town, the strongest first. Without one he goes into exile. Answers the new seat or null.
export function move_seat(c, id) {
  const l = c.lords.get(id),
    lost = seat_of(c, id),
    rank = (q) => (walled(q) ? 100 : q.kind === 'village' ? 50 : 10) + 5 * (q.level || 0) + Math.min(4, power(q.garrison) / 100),
    list = places_of(c, id).filter((q) => q.kind !== 'site' && q !== lost),
    to = list.sort((a, b) => rank(b) - rank(a) || (a.id < b.id ? -1 : 1))[0];
  if (!to) {
    if (id === 'you') return (fate().lost_seat(c, lost), null);
    fall(c, l);
    return null;
  }
  for (const q of list) q.calm = Math.max(0, q.calm - 15);
  if (id === 'you') {
    court(c, to);
    to.store.gold *= 0.7;
    fate().seat_moved(c);
    c.tell('seat', `${lost.name} is lost. You rule from ${to.name} now. Much of the gold is gone, and people everywhere are uneasy.`, to.p, 'bad', 2);
  } else {
    l.seat = to.id;
    l.gold *= 0.7;
    if (known_king(c, id)) c.tell('seat', `${l.name} has lost ${lost.name} and rules from ${to.name} now.`, to.p, '', 1);
  }
  return to;
}
function fall(c, l) {
  Object.assign(l, { alive: false, state: l.state === 'fallen' ? 'fallen' : 'exile', over: '', goal: null, plan: null });
  for (const a of [...c.armies.values()])
    if (a.owner === l.id) {
      if (a.fight) a.lost_lord = 1;
      else c._end_army(a);
    }
  for (const q of places_of(c, l.id)) {
    c._own(q, '');
    q.rule = '';
    q.calm = 100;
  }
  if (known_king(c, l.id)) c.tell('fell', `${l.name} has lost everything and flees into exile.`, null, 'warn');
  power_event(c, { kind: 'fallen', by: '', to: l.id, n: 0 });
}
// After a battle. dead, was = [side 0, side 1]
export function realm_fought(c, f, win, dead, was) {
  const share = (s) => dead[s] / Math.max(1, count(was[s])),
    [a, b] = [f.owner[win], f.owner[1 - win]];
  for (const s of [0, 1]) {
    const l = c.lords.get(f.owner[s]);
    if (!l) continue;
    l.lost += dead[s];
    if (win !== s) l.tired += 5;
    if (f.owner[1 - s] === 'you' && c.day >= 6 && (!l.saw || c.t - l.saw.t > 600)) {
      const what = brought_most(was[1 - s]);
      if (what && l.saw?.what !== what && KINGDOMS[l.id].war.AGAINST[what]) l.saw = { ...l.saw, what, t: c.t, told: true };
    }
  }
  const folk = a === 'you' ? c.me : a;
  for (const q of c._list()) if (q.owner && q.owner !== a && q.folk_of === folk && dist(q.p, f.p) < 100) q.stir = c.t;
  power_event(c, {
    kind: 'fight_end',
    by: a,
    to: b,
    place: f.place || '',
    n: share(1 - win),
    x: { win, kind: f.kind, p: { x: f.p.x, y: f.p.y }, own: share(win), dead: [...dead], ...(f.sunk && { sunk: f.sunk }) },
  });
}
// What there was most of on the other side: the words of KINGDOMS.war.AGAINST.
function brought_most(u) {
  const n = {},
    all = count(u);
  if (all < 8) return '';
  for (const k in u) n[role_of(k)] = (n[role_of(k)] || 0) + u[k] / all;
  const s = (...r) => r.reduce((x, k) => x + (n[k] || 0), 0);
  return s('shock', 'raider') >= 0.2
    ? 'horse'
    : s('assault') >= 0.35
      ? 'swords'
      : s('shot', 'pierce') >= 0.5
        ? 'bows'
        : s('line', 'hunter') >= 0.5
          ? 'spears'
          : '';
}

// ---------------------------------------------------------------- how much of the land is whose
const FREE = new Set(Object.values(REGIONS).map((R) => R.free)); // every region is a kingdom
export const weight_of = (pl) => WEIGHT[is_capital(pl) ? 'capital' : FREE.has(pl.id) ? 'free' : pl.kind] || 0;
export function realm_share(c) {
  const of = {};
  let all = 0,
    castles = 0;
  for (const q of c._list()) {
    const w = weight_of(q);
    all += w;
    if (q.owner) of[q.owner] = (of[q.owner] || 0) + w * yield_of(q);
    if (q.owner === 'you' && q.kind === 'castle') castles++;
  }
  c.held = { castles, of: c.lords.size };
  c.share = (of.you || 0) / all;
  for (const l of c.lords.values()) l.share = (of[l.id] || 0) / all;
}

on_slot('realm_step', realm_step);
