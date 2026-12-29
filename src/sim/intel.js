// What each king knows of the others: scouts, false pictures, and how fast it grows old (docs/full/war.md 10). Kings play by the same rules as you.
//   intel_of(c, owner, target)      what he knows of a place or an army (or its id). Writes nothing, the same answer whenever it is asked:
//        { lvl 0..4, n, lo, hi, units, err, hero, food, strat, t, sure: lvl > 2 }
//        0 nobody has looked · 1 about how many · 2 what sorts of men · 3 counted, the hero, the food · 4 also what they mean to do (strat)
//        units and n are what he BELIEVES: on level 1 the men this kingdom is known for, below 3 straw men count too. Between lo and hi lies the truth of the day he looked
//   intel_set(c, owner, target, lvl, more)   somebody told him: spies, letters, radios. more = { by, strat }
//   believed(c, owner, holders)     the same for places and armies that stand together: { units, hero, engines, lvl }. An army nobody has seen is missing: that is the surprise
//   strength_seen(c, owner, place)  their strength in one number, walls counted, as he believes it
//   intel_words(c, target)          what you know in plain words: { head, men, tip, next }. next = the order that would tell more, or null
//   scouts_of(c, owner)             his scouts on their way: [{ id, target, by, p, back, left }]
//   told(c, owner, ids)             the strategy of his that somebody has read: his general keeps to it (plan.js), so what a spy read is what happens
//   read_well(c, owner, holders)    has he counted them lately? Then hidden men and night attacks do not take him by surprise (field.js, quick.js)
//   orders: scout { target, how: 'men' | 'air' | 'sat' | 'spy' } (by is always who gives the order) · feign { army | place }: straw men and empty tents
// c.intel[owner][target] = { lvl, t, n, units, err, hero, food, strat, st, straw, by }: how it was when somebody looked. The level falls by one every 60 s.
// c.scouts = [{ id, of, k, target, from, army, by, t0, t1 }]
import { Defs } from './defs.js';
import { hero_does } from './leaf.js';
import { power } from './lords.js';
import { count, stands } from './city.js';
import { beside } from './walls.js';
import { on_slot } from './slots.js';
import { add_news, new_words } from './news.js';
import { known_place, sees } from './fog.js';
import { rel, allies } from './power/relations.js';
import { at_war } from './power/wars.js';
import { kingdom_of } from './power/kingdoms.js';
import { agents_of, net_of } from './power/spies.js';
import { role_of, row_of, pick_kind } from './units.js';
import { cost_of_age } from './eras.js';
import { about, heads, known, spotted, units_of, weary_step } from './war.js';

const SEASON = Defs.CITY.day * Defs.CITY.season,
  FADE = 60, // seconds until a level is lost
  RING = 0.6, // of the ring round a castle closed: one sees every wall
  KEEP = 40, // targets a king remembers
  ERR = [0.8, 0.35, 0.15, 0.05, 0],
  SIGHT = { scout: 44, tower: 54, post: 36, before: 16, near: 80, plane: [0, 0, 60, 150, 300, 400, 400] }, // tiles; before: any army this near to the walls sees what sorts of men stand there
  RIDE = { far: 160, horse: 5.5, foot: 3, least: 30, most: 90, caught: 0.2, awake: 0.5, plain: 1.5, out: 2 }, // out: on their way at once
  AIR = { time: 15, shot: 0.35 },
  STRAW = { wood: 30, gold: 30, more: 1.5, time: 3 * Defs.CITY.day },
  LEFT = 4; // men who stay behind when one is sent off

add_news({ scouted: { w: 1, cat: 'wars' }, feign: { w: 0, cat: 'wars' } });

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  no = (why) => ({ ok: false, why }),
  some = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`,
  find = (c, t) => (t && typeof t === 'object' ? t : c.places.get(t) || c.armies.get(t) || null),
  scouts_in = (u) => {
    let n = 0;
    for (const k in u) if (u[k] > 0 && role_of(k) === 'scout') n += u[k];
    return n;
  },
  eye_of = (u) => {
    let e = 1;
    for (const k in u) if (u[k] > 0 && role_of(k) === 'scout') e = Math.max(e, row_of(k).eye || 1);
    return e;
  };
// -1 .. 1, the same for the same words: he is wrong, but not differently every time he is asked
function noise(...x) {
  let h = 2166136261;
  for (const ch of x.join('|')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) / 2147483648 - 1;
}

// ---------------------------------------------------------------- who looks from where
// [point, sees what sorts, knows about how many]
function posts(c, owner) {
  if (c._in_step && c._posts?.n === c.n && c._posts.by.has(owner)) return c._posts.by.get(owner);
  const L = [];
  for (const a of c.armies.values()) {
    if (a.owner !== owner) continue;
    const s = scouts_in(a.units) > 0 || hero_does(a.hero, 'scout');
    L.push([a.p, s ? SIGHT.scout * eye_of(a.units) : 0, SIGHT.scout, true, s && scouts_in(a.units) === count(a.units)]); // nobody but scouts: they creep up and count
  }
  for (const q of c._list()) {
    if (q.owner !== owner) continue;
    let r = 0;
    if (scouts_in(q.garrison) > 0 || hero_does(q.hero, 'scout')) r = SIGHT.post * eye_of(q.garrison);
    if (stands(c, q).n.watchtower > 0) r = Math.max(r, SIGHT.tower);
    r += q.rim;
    if (q.air?.eye > 0) r = Math.max(r, SIGHT.plane[c.age_of(owner) - 1]);
    L.push([q.p, r, q.rim + SIGHT.near, false]);
  }
  if (c._in_step) {
    if (c._posts?.n !== c.n) c._posts = { n: c.n, by: new Map() };
    c._posts.by.set(owner, L);
  }
  return L;
}
// The level he has at this moment by looking, without any memory.
function look(c, owner, t) {
  if (t.kind ? !known_place(c, t.id, owner) : t.hid && !spotted(c, t, owner)) return 0;
  if (t.owner && allies(c, owner).includes(t.owner)) return 3; // friends tell each other
  if (t.kind && t.folk_of === (owner === 'you' ? c.me : owner) && t.rule_t > 0 && c.t - t.rule_t < 3 * SEASON) return 3; // it was his not long ago: its people talk to his scouts
  if (t.kind && t.siege?.by === owner && t.siege.ring >= RING) return 3; // whoever stands all round a castle counts the men on its walls
  let lvl = 0;
  const rim = t.kind ? t.rim : 0;
  for (const [p, r, near, army, creep] of posts(c, owner)) {
    const d = dist(p, t.p);
    if (creep && d < r) return 3;
    if (d < r || (army && d < rim + SIGHT.before)) lvl = 2;
    else if (d < near && !lvl) lvl = 1;
  }
  if (lvl) return lvl;
  if (t.kind) return t.owner && (rel(c, owner, t.owner).pact?.trade || 0) > c.t ? 1 : 0; // traders talk
  return owner === 'you' ? +!!t.seen : +sees(c, owner, t.p);
}
const left_of = (c, E) => (E ? Math.max(E.lvl - Math.floor((c.t - E.t) / FADE), c.t - E.t < SEASON + FADE * (E.lvl - 1) ? 1 : 0, 0) : 0);
const book = (c, owner) => c.intel?.[owner] || {};

// ---------------------------------------------------------------- the picture
function truth(c, t) {
  const u = {},
    U = units_of(t);
  for (const k in U) if (U[k] > 0) u[k] = U[k];
  const levy = t.kind ? c.levy_of(t) : 0;
  if (levy) u.spear = (u.spear || 0) + levy;
  return u;
}
const food_in = (t) => {
  const d = t.siege ? t.siege.food : t.food_days;
  return Number.isFinite(d) ? d : null; // days; null: more than anybody counts
};
const straw = (c, t) => (t.straw > c.t ? t.straw : 0);
const times = (u, k) => {
  const o = {};
  for (const x in u) o[x] = Math.max(1, Math.round(u[x] * k));
  return o;
};
// n men of the sorts this kingdom is known for
function usual(c, owner, n) {
  const m = kingdom_of(c, owner).mix || {},
    mix = count(m) ? m : owner === 'robbers' ? { raider: 3, shot: 1 } : { line: 3, shot: 2 },
    all = count(mix),
    u = {};
  if (n < 1) return u;
  for (const r in mix) {
    const k = pick_kind(c, owner, r) || pick_kind(c, owner, 'line') || 'spear',
      x = Math.round((n * mix[r]) / all);
    if (x > 0) u[k] = (u[k] || 0) + x;
  }
  if (!count(u)) u[pick_kind(c, owner, 'line') || 'spear'] = Math.round(n);
  return u;
}
const NONE = Object.freeze({ lvl: 0, n: 0, folk: 0, lo: 0, hi: 0, units: {}, err: ERR[0], hero: '', food: null, strat: '', t: 0, sure: false });
export function intel_of(c, owner, target) {
  const t = find(c, target);
  if (!t) return NONE;
  const own = t.owner === owner,
    E = c.full && !own ? book(c, owner)[t.id] : null,
    old = left_of(c, E),
    now = own ? 4 : c.full ? look(c, owner, t) : owner !== 'you' || known(c, t).sure ? 3 : 1,
    lvl = Math.max(old, now),
    live = now > 1 || !old; // else it is as it was when somebody looked
  let units = live ? truth(c, t) : E.units;
  const fake = live && lvl < 3 && straw(c, t) && E?.straw !== t.straw; // who has once been behind the tents is not fooled again
  if (fake) units = times(units, STRAW.more);
  const err = ERR[lvl],
    u = lvl > 2 ? 0 : noise(owner, t.id, Math.floor(c.t / SEASON)),
    k = lvl ? 1 + u * err : 0.8 * (1.25 / 0.8) ** ((u + 1) / 2), // what people say is near the truth, but nobody can know it: lo and hi stay wide. Wilder guesses sent players to just those places that were guessed too low
    real = count(units);
  let n = real ? Math.max(1, Math.round(real * k)) : 0;
  if (lvl < 2) {
    n = about(n);
    units = usual(c, t.owner, n);
  } else if (lvl === 2) {
    units = times(units, k);
    n = count(units);
  }
  const levy = lvl > 1 && t.kind ? (live ? c.levy_of(t) : E.folk || 0) : 0; // so many of them are townspeople who take up spears
  return {
    lvl,
    n,
    folk: Math.min(n, Math.round(levy * (lvl === 2 ? k * (fake ? STRAW.more : 1) : 1))),
    lo: lvl > 2 ? n : lvl ? Math.floor(n / (1 + err)) : Math.floor(n / 1.8),
    hi: lvl > 2 ? n : lvl ? Math.ceil(n / (1 - err)) : Math.ceil(n / 0.55),
    units: { ...units },
    err,
    hero: lvl > 2 ? (live ? t.hero || '' : E.hero) : '',
    food: lvl > 2 && t.kind ? (live ? food_in(t) : E.food) : null,
    strat: old > 3 ? E.strat : '',
    t: live ? c.t : E.t,
    sure: lvl > 2,
  };
}
// While fn runs, so many more men are thought to stand there: who marches far reckons with those who come in the meantime (power/ops.js)
let AHEAD = null;
export function ahead(id, units, fn) {
  const was = AHEAD;
  AHEAD = units ? { id, units } : null;
  try {
    return fn();
  } finally {
    AHEAD = was;
  }
}
export function believed(c, owner, holders) {
  const o = { units: {}, hero: '', engines: {}, lvl: 4 };
  if (AHEAD && holders.some((h) => h.id === AHEAD.id)) o.units = { ...AHEAD.units };
  for (const h of holders) {
    const I = intel_of(c, owner, h);
    if (!h.kind && !I.lvl) continue;
    o.lvl = Math.min(o.lvl, I.lvl);
    for (const k in I.units) o.units[k] = (o.units[k] || 0) + I.units[k];
    o.hero ||= I.hero;
    if (I.lvl > 1) for (const k in h.engines || {}) o.engines[k] = (o.engines[k] || 0) + h.engines[k];
  }
  return o;
}
// The strength of a place as he believes it to be, walls counted: what c.strength_at says for those who know.
export function strength_seen(c, owner, pl) {
  const B = believed(c, owner, [pl, ...together(c, pl)]);
  return power(B.units, {}, B.hero && c.heroes.get(B.hero)) * c.wall_of(pl);
}
// Who stands together with a place or an army: they fight as one.
export const together = (c, t) =>
  [...c.armies.values()].filter(
    (b) => b !== t && b.owner && b.owner === t.owner && !b.fight && (t.kind ? beside(c.land, t, b.p) : dist(b.p, t.p) < 12),
  );

// "135 men: 55 guards and about 80 townspeople": who asks for three to one must know that they count
export const folk_words = (n, folk) => {
  if (!(folk > 0) || !n) return '';
  const some_ = `${folk < 8 ? folk : 'about ' + Math.round(folk / 5) * 5} ${folk === 1 ? 'townsman' : 'townspeople'} who will fight`;
  return n - folk < 1 ? `all of them ${folk === 1 ? 'a townsman' : 'townspeople'} who will fight` : `${n - folk} ${n - folk === 1 ? 'guard' : 'guards'} and ${some_}`;
};
function write(c, owner, t, lvl, more = {}) {
  const B = ((c.intel ||= {})[owner] ||= {}),
    E = B[t.id],
    was = left_of(c, E);
  if (was > lvl) return; // he knows more than that already
  const units = truth(c, t),
    fake = lvl < 3 && straw(c, t) && E?.straw !== t.straw,
    U = fake ? times(units, STRAW.more) : units;
  B[t.id] = {
    ...{ lvl, t: c.t, n: count(U), units: U, err: ERR[lvl], hero: lvl > 2 ? t.hero || '' : '' },
    ...(t.kind && lvl > 1 && c.levy_of(t) ? { folk: c.levy_of(t) } : null),
    ...{ food: lvl > 2 && t.kind ? food_in(t) : null, strat: '', by: more.by || '' },
    straw: lvl > 2 ? straw(c, t) : E?.straw || 0,
  };
  if (lvl > 3) {
    B[t.id].strat = more.strat || foretell(c, owner, t);
    B[t.id].st = c.t;
  }
}
export function intel_set(c, owner, target, lvl, more = {}) {
  const t = find(c, target);
  if (!c.full || !t || t.owner === owner || !(lvl > 0)) return;
  write(c, owner, t, Math.min(4, Math.floor(lvl)), more);
  trim(c, owner);
}
// plan.js lends its general here: it stands above the battles, which must not be loaded from down here (test/loads.mjs).
export function planner(fn) {
  planner.fn = fn;
}
// What the general of t would do if they met now: the plan he has, else the one he would choose against those who come.
function foretell(c, owner, t) {
  const of = (p) => p?.strat || '',
    op = !t.kind && c.ops?.find((o) => !o.result && o.armies?.includes(t.id));
  const has = of(t.plan) || of(op?.battle);
  if (has) return has;
  const goal = !t.kind && c.places.get(t.order?.place),
    mine = [...c.armies.values()].filter((a) => a.owner === owner).sort((a, b) => dist(a.p, t.p) - dist(b.p, t.p) || a.id - b.id)[0],
    foe = goal?.owner === owner ? goal : mine,
    kind = t.kind ? 'hold' : goal?.owner === owner ? 'storm' : 'field',
    units = truth(c, t);
  if (!planner.fn || !count(units) || (kind === 'field' && !foe)) return '';
  const who = { owner: t.owner, units, engines: t.engines || {}, hero: t.hero || '', p: t.p, night: false };
  if (foe) who.foe = { owner, units: truth(c, foe), engines: foe.engines || {} };
  return of(planner.fn(c, who, kind === 'storm' ? goal : t.kind ? t : foe, kind));
}
export function told(c, owner, ids) {
  for (const o in c.intel || {})
    if (o !== owner)
      for (const id of ids) {
        const E = c.intel[o][id];
        if (E?.strat && c.t - E.st < 2 * FADE) return E.strat;
      }
  return '';
}
// Only what somebody found out by going there: who stands before a wall does not know what is hidden behind it.
export const read_well = (c, owner, holders) => !!c.full && holders.length > 0 && holders.some((h) => left_of(c, book(c, owner)[h.id]) > 2);
export const saw_lately = (c, owner, id) => !!c.full && left_of(c, book(c, owner)[id]) > 1;

function trim(c, owner) {
  const B = c.intel[owner],
    L = Object.keys(B);
  for (const id of L) {
    const t = find(c, id) || c.armies.get(+id);
    if (!t || t.owner === owner || !left_of(c, B[id])) delete B[id];
  }
  const M = Object.keys(B);
  if (M.length > KEEP)
    for (const id of M.sort((a, b) => B[a].lvl - B[b].lvl || B[a].t - B[b].t || (a < b ? -1 : 1)).slice(0, M.length - KEEP)) delete B[id];
}

// ---------------------------------------------------------------- words
const SORTS = {
  ...{ line: 'spears and shields', shot: 'shooters', assault: 'swords', shock: 'heavy cavalry', hunter: 'pikes', pierce: 'crossbows' },
  ...{ raider: 'light cavalry', scout: 'scouts', engineer: 'builders', gun: 'guns', siege: 'siege guns', sky: 'men who watch the sky' },
};
const LATER = {
  pierce: 'men against armor',
  hunter: 'men against charges',
  shock: 'men who charge',
  raider: 'fast men',
  assault: 'men who storm',
  line: 'men who hold the line',
};
export function sorts(c, units) {
  const r = {};
  for (const k in units) r[role_of(k) || 'line'] = (r[role_of(k) || 'line'] || 0) + units[k];
  const L = Object.keys(r)
    .sort((a, b) => r[b] - r[a] || (a < b ? -1 : 1))
    .slice(0, 2)
    .map((k) => (Object.keys(units).some((x) => (row_of(x)?.age || 1) > 1) && LATER[k]) || SORTS[k]);
  return L.length ? `Mostly ${L.join(' and ')}` : '';
}
const ago = (c, t) => (c.t - t < 20 ? '' : c.t - t < 90 ? ', a minute ago' : `, ${Math.round((c.t - t) / 60)} minutes ago`);
export function intel_words(c, target) {
  const t = find(c, target),
    I = intel_of(c, 'you', t),
    cmd = { do: 'scout', target: t?.id },
    can = I.lvl < 3 && c.full && t && c.preview(cmd);
  return {
    lvl: I.lvl,
    head: I.lvl > 2 ? (I.n ? some(I.n, 'man', 'men') : 'Nobody') + (I.folk ? ` (${folk_words(I.n, I.folk)})` : '') + ago(c, I.t) : I.lvl ? heads(I.n) + ago(c, I.t) : 'nobody has looked',
    men: I.lvl > 1 ? sorts(c, I.units) || 'Nobody stands guard' : '',
    tip: [
      'None of your people have been near. Every chance is a wild guess.',
      'People there told you about how many. Send scouts to learn what men they are.',
      'Seen from a distance. Scouts would count them, and look into the woods and tents.',
      'Counted by your scouts. It grows old after a few minutes.',
      'Your spies read their orders. You know what they mean to do.',
    ][I.lvl],
    next: can?.ok ? { text: `Send scouts (${Math.round(can.eta)} s)`, cmd } : null,
  };
}

// ---------------------------------------------------------------- scouts
const trips = (c) => (c.scouts ||= []);
export const scouts_of = (c, owner) =>
  (c.scouts || [])
    .filter((s) => s.of === owner)
    .map((s) => {
      const f = clamp((c.t - s.t0) / (s.t1 - s.t0), 0, 1),
        to = find(c, s.target)?.p || s.p,
        k = f < 0.5 ? f * 2 : 2 - f * 2;
      return {
        id: s.id,
        target: s.target,
        by: s.by,
        p: { x: s.p.x + (to.x - s.p.x) * k, y: s.p.y + (to.y - s.p.y) * k },
        back: f >= 0.5,
        left: Math.max(0, s.t1 - c.t),
      };
    });
// Who can go: a real scout first, else one man who is quick
const light = (u) => {
  const L = Object.keys(u).filter((k) => u[k] > 0 && role_of(k));
  for (const r of ['scout', 'raider', 'shot', 'line', 'assault']) {
    const k = L.filter((x) => role_of(x) === r).sort()[0];
    if (k) return k;
  }
  return '';
};
function rider(c, by, t) {
  let best = null;
  const put = (h, u, spare) => {
    const d = dist(h.p, t.p),
      k = spare > 0 && d < RIDE.far && light(u);
    if (!k) return;
    const s = role_of(k) === 'scout',
      v = d + (s ? 0 : 200);
    if (!best || v < best.v) best = { v, d, h, k, s };
  };
  for (const q of c._list()) if (q.owner === by && !q.siege) put(q, q.garrison, scouts_in(q.garrison) ? 1 : count(q.garrison) - LEFT);
  for (const a of c.armies.values()) if (a.owner === by && !a.fight) put(a, a.units, count(a.units) - LEFT);
  return best;
}
const watchers = (c, t) => scouts_in(units_of(t)) + together(c, t).reduce((n, a) => n + scouts_in(a.units), 0);
const danger = (c, t, s) => Math.min(0.8, (watchers(c, t) > 1 ? RIDE.awake : RIDE.caught) * (s ? 1 : RIDE.plain));
const name_of = (c, t) => (t.kind ? t.name : `the army of ${t.owner === 'robbers' ? 'the robbers' : c.who(t.owner)}`);

function scout(c, cmd, by) {
  if (!c.full) return no('Nobody can do that here.');
  const t = find(c, cmd.target) || c.armies.get(+cmd.target),
    how = cmd.how || 'men';
  if (!t || (t.kind ? !known_place(c, t.id, by) : by === 'you' ? !t.seen && !intel_of(c, by, t).lvl : !intel_of(c, by, t).lvl))
    return no('Nobody knows where that is.');
  if (t.owner === by) return no(`${name_of(c, t)} is yours.`);
  const mine = trips(c).filter((s) => s.of === by);
  if (mine.some((s) => s.target === t.id)) return no('Your scouts are on their way there already.');
  const go = (s, more) => {
    const id = c.next++;
    trips(c).push({ id, of: by, target: t.id, by: how, k: '', from: '', army: 0, t0: c.t, ...s, p: { x: s.p.x, y: s.p.y } });
    more?.();
    return { id };
  };
  if (how === 'men') {
    const r = rider(c, by, t);
    if (!r) return no(`Nobody can be spared within ${RIDE.far} tiles of it. ${LEFT} men have to stay everywhere, but a scout may always go.`);
    if (mine.filter((s) => s.by === 'men').length >= RIDE.out) return no(`${RIDE.out} scouts are out already. Wait until one is home.`);
    const eta = clamp((2 * r.d) / (r.s || role_of(r.k) === 'raider' ? RIDE.horse : RIDE.foot), RIDE.least, RIDE.most);
    return {
      ok: true,
      detail: { eta },
      why: r.s ? '' : 'You have no scout near. One of the soldiers goes: he is slower and easier to catch.',
      act: () =>
        go({ k: r.k, from: r.h.kind ? r.h.id : '', army: r.h.kind ? 0 : r.h.id, p: r.h.p, t1: c.t + eta }, () => {
          const u = units_of(r.h);
          if (!--u[r.k]) delete u[r.k];
        }),
    };
  }
  if (how === 'air') {
    const far = SIGHT.plane[c.age_of(by) - 1],
      q = c._list().find((x) => x.owner === by && x.air?.eye > 0 && dist(x.p, t.p) < far);
    if (!q) return no(far ? `No balloon or plane of yours is within ${far} tiles of it.` : 'Nobody can fly yet.');
    return { ok: true, detail: { eta: AIR.time }, act: () => go({ from: q.id, p: q.p, t1: c.t + AIR.time }) };
  }
  if (how === 'sat') {
    const S = (c.air?.sats || []).find((s) => s.owner === by && s.kind === 'eye');
    if (!S) return no('You have no eye in the sky.');
    if (c.t - (S.look_t ?? -1e9) < Defs.CITY.day) return no('It looks once a day. Wait until it comes around again.');
    return {
      ok: true,
      detail: { eta: 0 },
      act: () => {
        S.look_t = c.t;
        seen_well(c, by, t, 'sat');
      },
    };
  }
  if (how === 'spy') {
    const a = agents_of(c, by).find((x) => x.at === t.owner && !x.held && !x.job);
    if (!a) return no('No spy of yours is free in that land.');
    if (net_of(c, by, t.owner) < 20) return no(`${a.name} knows too few people there yet.`);
    return { ok: true, detail: { eta: 40 }, act: () => go({ p: t.p, t1: c.t + 40 }, () => void (a.heat = (a.heat || 0) + 8)) };
  }
  return no('Who should go and look?');
}
// They have been there: count, look into the tents and the woods nearby, and say what is different from what was believed.
function seen_well(c, by, t, how) {
  const old = intel_of(c, by, t),
    fake = straw(c, t) && c.intel?.[by]?.[t.id]?.straw !== t.straw;
  write(c, by, t, 3, { by: how });
  let hid = 0;
  for (const a of c.armies.values())
    if (a !== t && a.owner && a.owner === t.owner && !a.fight && dist(a.p, t.p) < 60) {
      if (a.hid) hid += count(a.units);
      write(c, by, a, 3, { by: how });
    }
  trim(c, by);
  if (by !== 'you') return;
  const I = intel_of(c, by, t),
    hero = I.hero && c.heroes.get(I.hero)?.name,
    L = [`${t.kind ? t.name : cap(name_of(c, t))}: ${I.n ? some(I.n, 'man', 'men') : 'nobody at all'}. ${sorts(c, I.units)}${I.n ? '.' : ''}`.trim()];
  if (fake) L.push('Many of the tents are empty, and some of the men are straw.');
  else if (old.lvl && old.lvl < 3 && Math.abs(I.n - old.n) > Math.max(4, old.n * 0.15))
    L.push(I.n > old.n ? 'That is more than we thought.' : 'That is fewer than we thought.');
  if (hero) L.push(`${hero} leads them.`);
  if (t.siege && I.food !== null) L.push(`They have food for ${Math.max(0, I.food).toFixed(1)} days.`);
  if (hid) L.push(`${some(hid, 'man lies', 'men lie')} hidden nearby.`);
  const all = L.join(' '),
    who = t.kind ? t.name : name_of(c, t);
  c.tell(
    'scouted',
    new_words(c, [all, `Nothing new from ${who}: still ${I.n ? some(I.n, 'man', 'men') : 'nobody there'}.`]),
    t.p,
    fake || I.n < old.n ? 'good' : '',
  );
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function ride_home(c, s) {
  const a = s.army && c.armies.get(s.army),
    q = c.places.get(s.from),
    to = a?.owner === s.of ? a : q?.owner === s.of ? q : c._list().find((x) => x.owner === s.of && x.kind !== 'site');
  if (!to || !s.k) return;
  const u = units_of(to);
  u[s.k] = (u[s.k] || 0) + 1;
}
function trips_step(c) {
  if (!c.scouts?.length) return;
  for (const s of c.scouts.filter((x) => c.t >= x.t1)) {
    c.scouts.splice(c.scouts.indexOf(s), 1);
    const t = find(c, s.target);
    if (!t || t.owner === s.of || (s.of !== 'you' && !c.lords.get(s.of)?.alive)) {
      ride_home(c, s);
      continue;
    }
    if (s.by === 'men' && c.rnd() < danger(c, t, role_of(s.k) === 'scout')) caught(c, s, t);
    else if (s.by === 'air' && Object.keys(units_of(t)).some((k) => units_of(t)[k] > 0 && role_of(k) === 'sky') && c.rnd() < AIR.shot) {
      const q = c.places.get(s.from);
      if (q?.air?.eye > 0) q.air.eye--;
      if (s.of === 'you') c.tell('scouted', `Your airmen were shot down over ${name_of(c, t)}. Nobody came back.`, t.p, 'bad');
    } else {
      seen_well(c, s.of, t, s.by);
      ride_home(c, s);
    }
  }
}
// He does not come home, but those who waited for him saw something; and now the other side knows that somebody is coming.
function caught(c, s, t) {
  write(c, s.of, t, 2, { by: 'men' });
  if (t.owner && t.owner !== 'robbers') {
    const L = [...c.armies.values()]
        .filter((a) => a.owner === s.of && dist(a.p, t.p) < RIDE.far)
        .sort((a, b) => count(b.units) - count(a.units) || a.id - b.id),
      x = L[0] || c.places.get(s.from);
    if (x && x.owner === s.of) intel_set(c, t.owner, x, 2, { by: 'men' });
  }
  if (s.of === 'you')
    c.tell(
      'scouted',
      new_words(c, [
        `Your scout was caught near ${name_of(c, t)}. We know only what he saw from afar, and they know now that you are looking.`,
        `They caught another scout near ${name_of(c, t)}. They are watching the roads there now.`,
        `One more scout has not come back from ${name_of(c, t)}. A rider or a spy may have better luck.`,
        `A horse has come back from ${name_of(c, t)} without its scout.`,
        `Again no word from the scout at ${name_of(c, t)}. They know our tricks by now.`,
        `The next scout has vanished near ${name_of(c, t)}. The others draw straws who must go there.`,
      ]),
      t.p,
      'bad',
    );
  else if (t.owner === 'you')
    c.tell(
      'scouted',
      `Your guards caught a scout of ${c.who(s.of)}${t.kind ? ` near ${t.name}` : ''}. He wants to know how many you are.`,
      t.p,
      'bad',
    );
}

// ---------------------------------------------------------------- straw men
function feign(c, cmd, by) {
  if (!c.full) return no('Nobody can do that here.');
  const h = cmd.army ? c.armies.get(cmd.army) : c.places.get(cmd.place);
  if (!h || h.owner !== by) return no('Which army or place?');
  if (h.kind === 'site') return no('There are too few men here to fool anybody.');
  if (h.fight) return no('Not in the middle of a fight.');
  if (h.path?.length) return no('Only in a camp. Let them halt first.');
  if (straw(c, h)) return no('The straw men stand already.');
  const l = c.lords.get(by);
  if (l) {
    const gold = STRAW.gold * cost_of_age(c.age_of(by));
    if (l.gold < gold) return no('Not enough gold.');
    return {
      ok: true,
      act: () => {
        l.gold -= gold;
        h.straw = c.t + STRAW.time;
      },
    };
  }
  const pl = h.kind
      ? h
      : c
          .mine()
          .filter((q) => q.kind !== 'site')
          .sort((a, b) => dist(a.p, h.p) - dist(b.p, h.p))[0],
    cost = { wood: STRAW.wood };
  if (!pl) return no('You need a village or a city of your own to bring the wood.');
  return (
    c._pay(pl, cost) || {
      ok: true,
      cost,
      act: () => {
        pl.store.wood -= cost.wood;
        h.straw = c.t + STRAW.time;
        c.tell('feign', `Straw men and empty tents stand in ${h.name}. From afar it looks like 50% more.`, h.p, 'good');
      },
    }
  );
}
export const INTEL_ops = { weight: { scout: 1, feign: 1 }, scout, feign };

// ---------------------------------------------------------------- every five seconds
// What he sees now is kept, so that he still knows it when nobody looks any more. A target counts once, the work is a count of posts times targets.
function record(c, owner) {
  for (const L of [c._list(), c.armies.values()])
    for (const t of L) {
      if (t.owner === owner) continue;
      const lvl = look(c, owner, t);
      if (lvl > 1) write(c, owner, t, lvl);
    }
  if (c.intel?.[owner]) trim(c, owner);
}
const WANT = 150; // seconds between two scouts of a king who only wants to know his neighbours
function king_looks(c, l) {
  if (c.scouts?.some((s) => s.of === l.id)) return;
  const g = l.goal,
    goal = g && c.places.get(g.place),
    home = c.places.get(l.seat)?.p;
  if (goal && goal.owner !== l.id && intel_of(c, l.id, goal).lvl < 3) {
    if (c.do({ do: 'scout', by: l.id, target: goal.id }).ok) return;
  }
  if (!home || Math.floor(c.t / 35) % Math.round(WANT / 35)) return;
  const L = [];
  for (const q of c._list()) {
    if (q.owner === l.id || q.kind === 'site' || !known_place(c, q.id, l.id) || intel_of(c, l.id, q).lvl > 1) continue;
    L.push([dist(q.p, home) - (q.owner && at_war(c, l.id, q.owner) ? 200 : 0), q.id]);
  }
  for (const [, target] of L.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1)).slice(0, 3))
    if (c.do({ do: 'scout', by: l.id, target }).ok) return;
}
// Those who live in the woods, and those nobody trusts, set up straw men when an enemy is near.
function king_fakes(c, l) {
  const K = kingdom_of(c, l.id);
  if (K.kit !== 'wild' && (K.n?.trust ?? 1) >= 0.4) return;
  for (const q of c._list()) {
    if (q.owner !== l.id || q.kind === 'site' || q.kind === 'village' || straw(c, q)) continue;
    for (const a of c.armies.values())
      if (c.hostile(a.owner, l.id) && a.owner !== 'robbers' && dist(a.p, q.p) < 120 && sees(c, l.id, a.p))
        return void c.do({ do: 'feign', by: l.id, place: q.id });
  }
}
export function intel_step(c, dt = 5) {
  if (!c.full) return;
  trips_step(c);
  weary_step(c, dt);
  record(c, 'you');
  const ids = [...c.lords.keys()],
    l = c.lords.get(ids[Math.floor(c.t / dt) % ids.length]);
  if (!l?.alive) return void (l && c.intel && delete c.intel[l.id]);
  record(c, l.id);
  king_looks(c, l);
  king_fakes(c, l);
}
on_slot('intel_step', intel_step);

// ---------------------------------------------------------------- a test player: looks before he goes, and hides behind straw when he is the weaker one
export function bot_intel(c, style = 'steady') {
  if (!c.full || style === 'idle') return null;
  const seat = c.places.get(c.play?.seat || 'home');
  if (!seat || seat.owner !== 'you') return null;
  const to = c.council?.draft?.to || c.ops?.find((o) => o.by === 'you' && !o.result)?.to,
    L = c
      ._list()
      .filter((q) => q.owner !== 'you' && q.kind !== 'site' && known_place(c, q.id) && (q.id === to || !q.owner || at_war(c, 'you', q.owner)))
      .sort((a, b) => (b.id === to) - (a.id === to) || dist(a.p, seat.p) - dist(b.p, seat.p))
      .slice(0, 3);
  for (const q of L)
    if (intel_of(c, 'you', q).lvl < (style === 'gambler' ? 1 : 3) && c.preview({ do: 'scout', target: q.id }).ok)
      return c.do({ do: 'scout', target: q.id });
  if (style === 'turtle' || style === 'steady')
    for (const q of c.mine())
      if (
        q.kind !== 'site' &&
        q.store.wood > 200 &&
        !straw(c, q) &&
        [...c.armies.values()].some((a) => a.seen && c.hostile(a.owner, 'you') && a.order?.place === q.id)
      )
        return c.do({ do: 'feign', place: q.id });
  return null;
}
