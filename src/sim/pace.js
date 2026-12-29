// The pace keeper: something worth deciding every one to two minutes of the player's time, something new within 420 seconds, danger in waves, air to breathe.
// It hurries or holds back what is already possible and never invents. docs/FULL.md 4.3, 4.7, 8.4; docs/full/power.md 12.
//   add_source({ id, when(c) -> x or null, make(c, x) -> true, ... })   one thing that may happen. `when` only looks: no c.rnd(), nothing written.
//       make starts it, or asks with ask_player and gives back its answer; 0 = not now. id 'war_thing:raid' belongs to the row war_thing of BEATS.
//       All other fields come from the row in BEATS and may be given here too:
//       need 'threat' | 'chance' | 'people' | 'wonder' · w how much it is worth (1 is usual) · size 'small' | 'mid' | 'big' · pull -30..30: what it does to the tension
//       every: seconds of the game before the same again (every_pc: of the player's clock) · max: how often in an age · ages [from, to]
//       about(c, x): what it is about ('embargo'), at most 6 times the same in an age · sign 1: it stands on the land and is no letter · clock 1: it cannot wait
//       fresh 1: it is something new to see · help 1: it helps somebody who has just lost a city · light 1: a story, it leaves room for letters that matter
//   beat(c, kind, x)          something happened: 'ask' (a letter, x = the letter), 'aim', 'fight', 'new', 'danger', 'lost', 'open' (the opening is over)
//   chose(c, weight, key)     the player gave an order: 1 small, 2 middle, 3 big. Only c.do calls it
//   may_ask(c, key, size)     may a letter come now? ask_player asks this for everybody. The last places of an hour are kept for size 3
//   words_for(c, id, list)    the next of its texts that was not used in this age, or null: then it does not come
//   war_next(c)               what the war offers now, best first: [{ what, score, make }]
//   siege_event(c, pl)        now and then the next event of your siege, a row S() of the age files; else null
//   itch and learning: a king's itch is l.itch; learn_push(c) is 1 or 1.25
// On the player's clock: last, order_t, card, asks, acts. On the game's clock: t, fight_t, seen, hurt, lost, war_t, used.
import { on_slot, on_event, pc } from './slots.js';
import { hard } from './difficulty.js';
import { AGE_LEN } from './eras.js';
// Nothing else is imported on purpose: letters need this file, and many files ask while they are being loaded. What looks at the world comes from beats.js.

const LOOK = 60, // a gap from which it looks for something good,
  BEST = 90, // brings the best there is,
  ANY = 110, // and anything at all
  GOOD = 1.3,
  AIR = 60, // between two letters
  HOUR = 3600,
  LETTERS = 20, // in an hour,
  MORE = 32, // or so many for somebody who has had nothing to decide for ANY seconds: silence is worse than a letter
  ROOM = 14, // from so many on only the big ones (size 3), or anybody after LONG seconds without a decision
  LONG = 130,
  LIGHT = 13, // from so many on, no more stories
  TIGHT = 9, // and from so many on, what stands on the land goes first and other letters wait until the gap is long
  WAITING = 2,
  SAME = 6, // about the same thing in an age
  BUSY = 8, // orders in a minute
  TENSE = 80,
  NEW = 420,
  SOON = 300, // from here on it looks for something new, if nothing comes in time by itself
  UNKNOWN = 240, // nobody knows when the next new thing comes: then this is the guess
  ONCE = 45, // ten houses in a row are one decision in so many seconds
  ASLEEP = 600,
  WAVE = 1800,
  ALONE = 140, // he builds or fights without a pause: after so long the world speaks up all the same, and 40 s later with anything it has
  SORRY = 900, // quieter for so long after a lost city
  PUSH = 1.25;

// ---------------------------------------------------------------- the table: power.md 12.4
const B = (kind, need, size, pull, every, max, more) => ({ kind, need, size, pull, every, max, w: 1, ...more });
// var: other files may bring their sources while this one is still being loaded
export var BEATS;
var sources, hands;
function rows() {
  return (BEATS ||= {
    open_back: B('war', 'chance', 'mid', 15, 900, 4, { w: 1.3 }),
    letter: B('words', 'people', 'mid', 0, 240, 14),
    two_ask: B('words', 'chance', 'mid', 8, 1500, 3, { w: 1.2 }),
    caravan: B('gold', 'wonder', 'small', -5, 600, 4),
    raid_sign: B('war', 'threat', 'mid', 20, 600, 6, { w: 1.3, clock: 1 }),
    king_moves: B('war', 'threat', 'big', 25, 1500, 4, { w: 1.6, clock: 1 }),
    scout_find: B('find', 'wonder', 'small', 0, 300, 6, { fresh: 1 }),
    stranger: B('people', 'people', 'small', -5, 700, 3, { fresh: 1 }),
    gifted: B('people', 'people', 'mid', 0, 1200, 3, { fresh: 1 }),
    quarrel: B('people', 'people', 'mid', 5, 1200, 3),
    works: B('city', 'wonder', 'mid', -10, 900, 6, { w: 1.2 }),
    war_thing: B('war', 'threat', 'mid', 10, 360, 18, { w: 1.2 }),
    need: B('city', 'people', 'small', 5, 300, 6),
    fork: B('learn', 'wonder', 'mid', 0, 0, 14, { w: 1.2 }),
    disaster: B('danger', 'threat', 'big', 20, 2400, 4, { w: 1.3, clock: 1 }),
    uncalm: B('danger', 'threat', 'mid', 15, 600, 6, { w: 1.2 }),
    traitor: B('danger', 'threat', 'mid', 10, 0, 1, { w: 1.3, clock: 1 }),
    nemesis: B('nemesis', 'threat', 'mid', 15, 900, 6, { w: 1.6 }),
    age_near: B('age', 'chance', 'mid', 10, 0, 2, { w: 1.4 }),
    bet: B('bet', 'chance', 'mid', 10, 900, 4, { w: 1.3 }),
    house: B('house', 'people', 'small', -5, 900, 5),
    ally_calls: B('words', 'threat', 'big', 15, 900, 3, { w: 1.5, clock: 1 }),
    crisis: B('world', 'threat', 'big', 25, 0, 1, { w: 1.6, clock: 1 }),
    // the stories and small events of goals.js and tales.js
    tale: B('tale', 'people', 'small', -5, 0, 14, { w: 0.7, every_pc: 720, light: 1 }),
    small: B('small', 'people', 'small', -5, 0, 24, { w: 0.6, every_pc: 240, light: 1 }),
  });
}
const first = (id) => id.split(':')[0];
export function add_source(o) {
  const s = { need: 'chance', w: 1, size: 'mid', pull: 0, every: 600, max: 4, kind: o.id, ...rows()[first(o.id)], ...o };
  sources ||= new Map();
  if (sources.has(s.id)) throw new Error(`add_source: ${s.id} is there already`);
  if (typeof s.when !== 'function' || typeof s.make !== 'function') throw new Error(`add_source: ${s.id} needs when and make`);
  if (!['threat', 'chance', 'people', 'wonder'].includes(s.need) || !['small', 'mid', 'big'].includes(s.size))
    throw new Error(`add_source: ${s.id} has an unknown need or size`);
  sources.set(s.id, s);
}
// for tests: what is registered; made-up sources go in and out again
export const sources_now = () => (sources ||= new Map());
// from beats.js: resting(c), near(c) -> tension rows, owns(c), learned(c), eta(c), grudge(c), restless(c), strongest(c), weak(c, id), siege_event(c, pl)
export function pace_hands(fns) {
  hands = { ...hands, ...fns };
}

// ---------------------------------------------------------------- what was said and done
const beats = (c) => c.play?.beat;
const recent = (L, now, secs) => {
  while (L.length && now - L[0] >= secs) L.shift();
  return L.length;
};
const in_hour = (b, now) => b.asks.reduce((n, t) => n + (now - t < HOUR ? 1 : 0), 0);
const tally = (b, key) => void (b.n_age[key] = (b.n_age[key] || 0) + 1);
function decided(b, now) {
  b.last = b.real = now;
}
// Seconds without a decision. Small orders halve the wait (b.last), but many of them do not make a decision: after ANY seconds since the last real one that counts.
const waited = (b, now) => {
  const real = now - (b.real ?? b.last);
  return real >= ANY ? real : now - b.last;
};
function anew(c, b) {
  b.seen = c.t;
  b.push = 0;
}

export function beat(c, kind, x = null) {
  const b = beats(c);
  if (!b) return;
  const now = pc(c);
  b.t = c.t;
  if (kind === 'ask') {
    recent(b.asks, now, HOUR);
    b.asks.push(now);
    b.card = b.came = now;
    if (x?.key) tally(b, '@' + x.key);
    decided(b, now);
  } else if (kind === 'new' || kind === 'aim') anew(c, b);
  else if (kind === 'fight') b.fight_t = b.hurt = c.t;
  else if (kind === 'danger') b.hurt = c.t;
  else if (kind === 'lost') b.hurt = b.lost = c.t;
  else if (kind === 'open') {
    b.last = b.real = b.came = b.order_t = now;
    b.seen = b.hurt = c.t;
  }
}
export function chose(c, weight, key = '') {
  const b = beats(c);
  if (!b || !weight) return;
  const now = pc(c);
  b.order_t = now;
  b.acts.push(now);
  if (b.acts.length > 40) b.acts.shift();
  b.busy = recent(b.acts, now, 60);
  if (weight < 2) {
    if (b.did[0] === key && now - b.did[1] < ONCE) return;
    b.did = [key, now];
    b.last = now - (now - b.last) / 2;
  } else decided(b, now);
}

// ---------------------------------------------------------------- letters
// A fight you lead or watch. One whose general has it is no reason to be quiet.
export const in_fight = (c) => !!c.busy_fight || c.fights.some((f) => f.owner.includes('you') && f.how !== 'leave');
const most_of = (id) => rows()[id]?.max ?? Infinity;
// is there room left in this hour?
export function hour_free(c, size = 3) {
  const b = beats(c);
  if (!b) return true;
  const now = pc(c),
    n = in_hour(b, now);
  return !(n >= (waited(b, now) >= ANY ? MORE : LETTERS) || (size < 3 && n >= ROOM && waited(b, now) < LONG));
}
export function may_ask(c, key = '', size = 3) {
  const b = beats(c);
  if (!b) return true;
  const now = pc(c);
  if (c.asks.length >= WAITING || in_fight(c)) return false;
  if (b.asks.length && now - b.asks.at(-1) < AIR) return false;
  if (!hour_free(c, size)) return false;
  if (!key || c.age !== b.age) return true;
  if (first(key) === 'tale') return (b.n_age['@tale'] || 0) < most_of('tale');
  return (b.n_age['@' + key] || 0) < SAME;
}
export function words_for(c, id, list) {
  const n = beats(c)?.n_age['"' + id] || 0,
    L = list.filter((x) => !x.ages || (c.age >= x.ages[0] && c.age <= x.ages[1]));
  return n < L.length ? L[(n + c.seed + c.age) % L.length] : null;
}
export const words_used = (c, id) => void tally(beats(c), '"' + id);

// ---------------------------------------------------------------- tension
// Where it should be: up for 900 seconds, a peak, then down again.
export function target_of(b, t = 0) {
  const w = b.wave,
    line = (a, z, from, to) => from + ((to - from) * (w - a)) / (z - a),
    n = w < 900 ? line(0, 900, 20, 60) : w < 1050 ? line(900, 1050, 60, 90) : w < 1200 ? line(1050, 1200, 90, 70) : line(1200, WAVE, 70, 20);
  return b.lost && t - b.lost < SORRY ? Math.max(0, n - 25) : n;
}
const TENSION = { near: 35, war: 20, siege: 25, trouble: 15, op: 10 };
function look(c, b, dt) {
  const x = hands?.near?.(c) || {};
  let n = 0;
  for (const k in TENSION) if (x[k]) n += TENSION[k];
  b.tense = Math.max(n, b.tense - dt / 4);
  b.wave = (b.wave + dt) % WAVE;
  if (x.near || x.siege) b.hurt = c.t;
  const own = hands?.owns?.(c) ?? b.own;
  if (own < b.own) beat(c, 'lost');
  b.own = own;
  const arts = hands?.learned?.(c) ?? b.arts;
  if (arts > b.arts) anew(c, b);
  b.arts = arts;
}

// ---------------------------------------------------------------- real danger, and nobody asleep
function stakes(c, b) {
  const quiet = c.t - b.hurt,
    n = (quiet > 2400 ? 15 : quiet > 1500 ? 10 : 0) * hard(c).itch,
    who = n ? hands?.grudge?.(c) : '';
  if (hands?.far_war?.(c)) b.war_t = c.t;
  const other = c.t > 2400 && c.t - b.war_t > 1200 ? hands?.restless?.(c) : '';
  for (const l of c.lords.values()) l.itch = Math.max(l.id === who ? n : 0, l.id === other ? 15 : 0);
}
const asleep = (c, b) => pc(c) - b.order_t > ASLEEP;
function sleep(c, b, dt) {
  if (!asleep(c, b)) {
    b.sleep = 0;
    return;
  }
  const id = hands?.strongest?.(c);
  if (!id) return;
  hands.weak(c, id, (-6 * dt) / DAY);
  if (!b.sleep) {
    b.sleep = 1;
    c.tell('lords', `${c.who(id)} hears that nobody gives orders in your hall. That looks like weakness.`, null, 'bad', 1);
  }
}
const DAY = 240;

// ---------------------------------------------------------------- something new
export const learn_push = (c) => (beats(c)?.push ? PUSH : 1);
const nothing_new = (c, b) => {
  const eta = hands?.eta?.(c) ?? UNKNOWN;
  return c.t - b.seen >= SOON && c.t - b.seen + Math.max(0, eta) > NEW;
};

// ---------------------------------------------------------------- choosing
const about_of = (c, s, x) => {
  const a = s.about?.(c, x);
  return a ? `${s.id}:${a}` : s.id.includes(':') ? s.id : '';
};
function ready(c, b, s, now) {
  const id = first(s.id);
  if (s.ages && (c.age < s.ages[0] || c.age > s.ages[1])) return false;
  for (const k of id === s.id ? [id] : [id, s.id]) if (s.every && b.used[k] !== undefined && c.t - b.used[k] < s.every) return false;
  if (s.every_pc && b.used['pc ' + id] !== undefined && now - b.used['pc ' + id] < s.every_pc) return false;
  return (b.n_age[id] || 0) < s.max;
}
function worth(c, b, s, late) {
  const over = b.tense > target_of(b, c.t),
    hot = s.need === 'threat' || s.need === 'chance';
  let w = s.w * Math.max(0.1, 1 + (s.pull * (target_of(b, c.t) - b.tense)) / 1500);
  if (hot === over) w *= 0.6;
  if (b.kinds.at(-1) === s.kind) w *= 0.2;
  if (s.need === 'threat' && asleep(c, b)) w *= 3;
  if (s.need === 'chance' && c.play.exile) w *= 2;
  if (s.help && b.lost && c.t - b.lost < SORRY) w *= 2;
  if (late && s.fresh) w *= 3;
  return w;
}
const thrice = (b, s) => b.kinds.length > 1 && b.kinds.at(-1) === s.kind && b.kinds.at(-2) === s.kind;
// Finds and visitors fill the time when nothing else is new, so they are not all used up in the first hour of an age.
const saved = (c, b, s) => (b.n_age[first(s.id)] || 0) >= (s.max * (c.t - (c.play.arc.age_t[c.age - 1] ?? 0))) / AGE_LEN;
function offers(c, b, now, test) {
  const out = [];
  for (const s of sources_now().values()) {
    if (!test(s) || !ready(c, b, s, now)) continue;
    const x = s.when(c);
    if (!x) continue;
    const about = about_of(c, s, x);
    if (about && (b.n_age[about] || 0) >= SAME) continue;
    out.push({ s, x, about, w: 0 });
  }
  return out;
}
function bring(c, b, now, gap, late, only) {
  const full = (b.busy > BUSY && now - (b.still ?? now) < ALONE) || (b.tense > TENSE && gap < ANY), // a siege may last an hour: a strained moment is air to breathe, not a reason for silence
    letter = may_ask(c),
    sent = in_hour(b, now),
    tight = sent >= TIGHT;
  const L = offers(
    c,
    b,
    now,
    (s) =>
      (!full || s.clock) &&
      (s.sign || (letter && (sent < ROOM || s.clock || s.size === 'big' || gap >= LONG) && (!tight || s.clock || gap >= ANY))) &&
      (!s.light || sent < LIGHT || gap >= ANY) &&
      (gap >= ANY || !thrice(b, s)) &&
      (late || !s.fresh || !saved(c, b, s)) &&
      (!only || only(s)),
  );
  for (const o of L) o.w = worth(c, b, o.s, late) * (tight && o.s.sign ? 2 : 1) * (0.8 + 0.4 * c.rnd());
  L.sort((p, q) => q.w - p.w);
  let tries = gap >= ANY ? L.length : 3; // when it has been quiet for too long, whoever really has something may speak
  for (const { s, x, about, w } of L) {
    if (!tries-- || (gap < BEST && w < GOOD)) return false;
    const was = b.asks.length ? b.asks.at(-1) : -1,
      behind = c.play.wait.length;
    if (!s.make(c, x)) continue;
    const id = first(s.id);
    tally(b, id);
    if (about) tally(b, about);
    b.used[id] = b.used[s.id] = c.t;
    if (s.every_pc) b.used['pc ' + id] = now;
    // a standing answer: it was done and told in one line, and nobody had to decide
    if (!s.sign && (b.asks.at(-1) ?? -1) === was && c.play.wait.length === behind) continue;
    b.n++;
    b.came = now;
    b.t = c.t;
    b.size[s.size]++;
    b.kinds.push(s.kind);
    if (b.kinds.length > 5) b.kinds.shift();
    if (s.fresh) anew(c, b);
    decided(b, now);
    return true;
  }
  return false;
}

// Every six seconds of the game.
export function pace_step(c, dt = 6) {
  const b = beats(c);
  if (!b || c.over === 'lost') return;
  const now = pc(c);
  if (b.age !== c.age) {
    b.age = c.age;
    b.n_age = {};
    anew(c, b);
  }
  b.busy = recent(b.acts, now, 60);
  if (b.busy <= BUSY || b.still === undefined) b.still = now; // the last time his hands were still: who builds without a pause hears from the world all the same
  look(c, b, dt);
  if (hands?.resting?.(c)) return beat(c, 'open');
  if (in_fight(c)) {
    // the clocks of the player stand still: he has enough to decide
    const d = dt / (b.tempo || 1);
    b.fight_t = b.hurt = c.t;
    b.real = Math.min(now, (b.real ?? b.last) + d);
    b.last = Math.min(now, b.last + d);
    b.order_t = Math.min(now, b.order_t + d);
    b.came = Math.min(now, b.came + d);
    return;
  }
  stakes(c, b);
  sleep(c, b, dt);
  const own = waited(b, now),
    alone = now - b.came,
    gap = alone >= ALONE + 40 ? Math.max(own, ANY) : alone >= ALONE ? Math.max(own, BEST) : own,
    late = nothing_new(c, b);
  b.push = late ? 1 : 0;
  if (gap >= LOOK) bring(c, b, now, gap, late);
  else if (late && gap >= 20) bring(c, b, now, ANY, late, (s) => s.fresh && s.sign);
}
on_slot('pace_step', pace_step);

// ---------------------------------------------------------------- what the others tell
const FRESH = ['age', 'found', 'met', 'project_done', 'trophy', 'wedding'];
on_event('pace', (c, e) => {
  if (!beats(c)) return;
  const you = e.by === 'you' || e.to === 'you';
  if (e.kind === 'fight_end' && you) beat(c, 'fight');
  if (['raid', 'burnt', 'siege_start', 'blockade', 'war', 'nuke', 'cart_robbed'].includes(e.kind) && e.to === 'you') beat(c, 'danger');
  if (e.kind === 'revolt' && you) beat(c, 'danger');
  if (FRESH.includes(e.kind) && (you || e.kind === 'project_done' || e.kind === 'age')) beat(c, 'new');
});

// ---------------------------------------------------------------- war
export function war_next(c) {
  const b = beats(c);
  if (!b) return [];
  return offers(c, b, pc(c), (s) => first(s.id) === 'war_thing')
    .map(({ s, x }) => ({ what: s.id.slice(10) || s.id, score: worth(c, b, s, false), make: () => s.make(c, x) }))
    .sort((p, q) => q.score - p.score);
}
export const siege_event = (c, pl) => hands?.siege_event?.(c, pl) || null;
