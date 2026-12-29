// Operations: one planner for the kings, for your council and for you. Contract: docs/full/power.md 5 and 11.7, docs/FULL.md 7.
//   plan_attack(c, by, to, o)   what an attack would take. Changes nothing and takes no chance, so ask as often as you like.
//        o = {kind, way, bold, armies:[key | {key, units}]}      no kind: siege for walls, else take. armies: only these go (keys of plan.go and plan.free)
//        -> {to, name, kind, way, ways, needs, go, free, stay, supply, time, odds, loss, why, risks, war, repeat, can, ok, wait, seen, ...}
//        can = somebody could go now; ok = nothing is missing and it is not the same mistake again; wait = the first thing that is missing, in words
//   c.do({do:'op_plan', to, way?, bold?, kind?, armies?})        the plan as c.council.draft (kings: only as the answer's `plan`)
//   c.do({do:'op_go', to?, way?, mode?, start:'ready'|'now'})    it begins; the answer has `id`. Kings: {by, to, kind, way} and always with what is there
//   c.do({do:'op', id, what:'stop'|'hold'|'go'|'way'|'mode', x}) c.do({do:'op_choice', id, pick:'storm'|'starve'|'on'|'wait'|'home'|'plan', battle?})
//   may_repeat(c, by, plan)     {ok, need, why}: is this another attack than the one that failed there?
//   ops_step(c)                 slot 18, every other second. Each attack has its turn at least every ten seconds
//   op_view(c, op)              one line and a bar for the pages.   op_of(c, army)   whose attack an army belongs to
//   add_stage(id, fn)           for FLEET, AIR and BOMB: what is done in a stage that is theirs. fn(c, op) -> true = done, go on
//   op.wait = {key, text, till, can, why}   what yours waits for now, in words, until when, and whether c.do({do:'op', id, what:'now'}) sends them on without it
// Yours march at once ('now'): engines are built on the way and before the walls, recruits and carts follow (P.now says so before Go). 'ready' waits at home for all of it.
// An op moves op.armies and nothing else, takes what is missing by orders with `op: id`, and gives idle hands back that it borrowed.
import { n_many } from '../leaf.js';
import { Defs } from '../defs.js';
import { count, plural, stands, take_food } from '../city.js';
import { AGE_CAP } from '../eras.js';
import { RULES } from '../marches.js';
import { power, POWER } from '../lords.js';
import { forecast, known, terms_of, REACH, bag_of } from '../war.js';
import { role_of, pick_kind, is_old, row_of as unit_of } from '../units.js';
import { hard } from '../difficulty.js';
import { before, stand_off } from '../watch.js';
import { op_ship, op_cross, op_beach, sea_room, ships_to_close } from '../fleet.js';
import { on_slot, on_event, pc } from '../slots.js';
import { ask_player, add_ask, can_hold } from '../decide.js';
import { known_place, sees } from '../fog.js';
import { kind_at } from '../sky.js';
import { log } from '../council.js';
import { harbour_open } from '../siege.js';
import { camp_of, city_guard, levy, sworn_now, strength } from './realms.js';
import { split, resting, free_men, guard_need, lacks } from '../wings.js';
import { by as near_walls, beside } from '../walls.js';
import * as Intel from '../intel.js';
import * as Scry from '../scry.js';
import * as Members from '../council/members.js';
import { mode_of, aim_of } from '../council/jobs.js';
import { add_ideas } from '../council/think.js';
import { army_of } from '../council/gate.js';
import { days_for, pack_of, takes } from '../bread.js';
import { leave_work } from '../muster.js';
import { pay_more } from '../worth.js';
import { powder_of } from '../powder.js';
import { kingdom_of } from './kingdoms.js';
import { rel, allies, fear_of } from './relations.js';
import { at_war, war_start } from './wars.js';
import { quiet } from './turn.js';
import * as Wars from './wars.js';
import { plan_open, plan_new, fronts } from '../plan.js';
import { STRATS } from '../strategy.js';

const DAY = Defs.CITY.day,
  E = Defs.CITY.engine,
  BAG = 6, // days of food an army carries (campaign.js, order army)
  KEEP = 12, // attacks that are over
  FAILS = 24,
  WOOD_WAIT = 240, // before the walls, for wood that is missing
  LONG = 4 * DAY, // so long an attack waits for what it needs, or for hunger
  ANSWER = 60, // seconds of the player's clock
  TURN = 5, // attacks for each that gets a turn: nobody waits longer than ten seconds
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  no = (why) => ({ ok: false, why }),
  r2 = (x) => Math.round(x * 100) / 100,
  some = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`,
  cap = (s) => s.charAt(0).toUpperCase() + s.slice(1),
  list = (L) => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`);

// ---------------------------------------------------------------- tables
const WORDS = {
  gather: 'Getting ready',
  make: 'Building ladders and rams',
  march: 'On the march',
  depot: 'Bringing up food',
  camp: 'In camp',
  choose: 'Waiting for your word',
  fight: 'The attack',
  hold: 'Putting guards in',
  burn: 'Burning fields',
  home: 'Coming home',
  call: 'Calling the men',
  stand: 'Standing guard',
  close: 'Closing every road',
  stay: 'Nothing goes in',
  ship: 'Loading ships',
  cross: 'At sea',
  beach: 'Landing',
  ready: 'Getting ready',
  warn: 'The warning',
  hit: 'The blow',
  fly: 'In the air',
  goods: 'Collecting goods',
  build: 'Building',
  guard: 'Guarding it',
};
const K = (name, stages, ways, more = {}) => ({ name, stages: stages.split(' '), ways, give_up: 0.35, ...more });
// give_up: below this chance they turn round before the walls. Kinds whose stages nobody has filled yet cannot be begun.
export const OPKINDS = {
  take: K('Attack', 'gather march camp choose fight hold', ['storm']),
  siege: K('Siege', 'gather make march depot camp choose fight hold', ['storm', 'starve'], { give_up: 0.3 }),
  raid: K('Raid', 'gather march burn home', ['raid']),
  relief: K('Relief', 'gather march fight home', ['relief'], { give_up: 0.25 }),
  fort: K('Guard', 'call march stand', ['stand'], { give_up: 0 }),
  landing: K('Landing', 'gather ship cross beach make camp choose fight hold', ['storm', 'starve']),
  blockade: K('Blockade', 'gather march close stay', ['close']),
  bomb: K('Air raid', 'ready fly home', ['bomb']),
  strike: K('Strike', 'ready warn hit', ['strike']),
  project: K('Great work', 'goods build guard', ['build']),
};
export const WAYS = {
  storm: 'Storm it',
  starve: 'Surround it and wait',
  raid: 'Burn and go home',
  relief: 'Drive them off',
  stand: 'Stand guard there',
  close: 'Close every road',
};
// Why an attack failed (docs/full/war.md 18: report.cause), and what must be different next time.
export const CAUSES = ['few', 'walls', 'no_engine', 'horse', 'shot', 'heavy', 'hungry', 'dark', 'hero_fell', 'flank', 'air', 'sea', 'no_way'];
const LAST = {
  few: 'we were too few',
  walls: 'the walls held',
  no_engine: 'we had no ladders or rams',
  horse: 'their horses broke us',
  shot: 'their shooters wore us down',
  heavy: 'their armored men broke us',
  hungry: 'our men went hungry',
  dark: 'we fought half blind',
  hero_fell: 'our leader fell',
  flank: 'they came from the side',
  air: 'they ruled the sky',
  sea: 'they ruled the water',
  no_way: 'there was no way in',
};
const BEATS = { horse: ['line', 'hunter', 'pierce'], shot: ['raider', 'shock'], heavy: ['pierce', 'hunter'] };
const BEAT_WORD = { horse: 'spears or pikes', shot: 'riders', heavy: 'crossbows or pikes' };
const PLAN_ERR = { easy: 0.3, normal: 0.18, hard: 0.1, brutal: 0.05 }; // how wrong a king may be about what he attacks
const MARGIN = { easy: 1.5, normal: 1.25, hard: 1.1, brutal: 1 };
const SIGN = { easy: 200, normal: 120, hard: 90, brutal: 70 };
export const sign_time = (c) => hard(c).sign ?? SIGN[c.level] ?? SIGN.normal;

// ---------------------------------------------------------------- who is who
const king = (c, id) => c.lords.get(id);
const walled = (c, q) => q.kind === 'castle' || q.kind === 'home' || c.wall_of(q) > 1.6;
// What a king never sends out of a place. realms.js gives a village 12, so more than half of it can go. brain.js counts with it too.
export const guard_of = (c, by, pl, all = power(pl.garrison)) =>
  Math.max(
    (pl.id === seat_id(c, by) ? 12 : pl.kind === 'castle' ? 7 : 6) * AGE_CAP(c.age_of(by)),
    all * 0.35,
    // in the great war he has sworn (great.js) he takes most of the guards with him: his own land lies open then
    (by === 'you' ? 0 : pl.id === seat_id(c, by) ? city_guard(c, by) : pl.watch || 0) * (sworn_now(c, by) ? 0.4 : 1),
  );
const seat_id = (c, id) => (id === 'you' ? c.play?.seat || 'home' : king(c, id)?.seat);
const kind_for = (c, q) => (walled(c, q) ? 'siege' : 'take');
const pw_of = (c, a) => power(a.units, {}, a.hero && c.heroes.get(a.hero));
const alive = (o) => !o.result;
const mine = (op) => op.by === 'you';
export const op_of = (c, army) => c.ops?.find((o) => alive(o) && o.armies.includes(army)) || null;
const skill = (c) => (mode_of(c, 'war') === 'me' ? 4 : (Members.skill_of(c, c.council?.seat?.war || '', 'war') ?? 4)); // a deputy leads when you have no general
const pname = (c, q) => (known_place(c, q.id) ? q.name : 'a place we do not know');
// The same answer whenever it is asked on the same day: a king's mistake may not change between a look and a save.
function noise(...x) {
  let h = 2166136261;
  for (const ch of x.join('|')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) / 2147483648 - 1;
}

// What he who plans knows of a place: {pw: strength behind its walls, inside: without the walls, men, lvl, sure}. Nobody sees more than his scouts did.
const ERR = [0.6, 0.35, 0.15, 0.05, 0];
function sight(c, by, q) {
  const you = by === 'you',
    seen = you ? known(c, q) : null;
  let lvl = Intel.STUB ? (you ? (seen.sure ? 3 : 1) : 2) : Intel.intel_of(c, by, q.id)?.lvl || 0;
  if (you && seen.sure) lvl = Math.max(lvl, 2);
  const wall = c.wall_of(q);
  if (c.full) {
    // nobody counts with more than his scouts have told him, straw men and all
    const I = Intel.intel_of(c, by, q),
      B = Intel.believed(c, by, [q, ...Intel.together(c, q)]),
      inside = power(B.units, {}, B.hero && c.heroes.get(B.hero));
    return { pw: inside * wall, inside, men: count(B.units), folk: I.folk, lvl: I.lvl, sure: I.lvl > 1 };
  }
  if (you && lvl < 2) {
    // heads only: they count as his ordinary men
    const each = POWER[pick_kind(c, q.owner, 'line')] || 1,
      inside = seen.n * each;
    return { pw: inside * wall, inside, men: seen.n, lvl, sure: false };
  }
  const e = you ? 1 : 1 + noise(by, q.id, Math.floor(c.day / 3)) * ERR[lvl],
    inside = power(q.garrison) + c.levy_of(q);
  return { pw: c.strength_at(q) * e, inside: inside * e, men: Math.round((count(q.garrison) + c.levy_of(q)) * e), folk: lvl > 1 ? Math.round(c.levy_of(q) * e) : 0, lvl, sure: lvl > 1 };
}
// Who stands around a place that is to be relieved.
function besieger(c, by, q) {
  const s = q.siege && c.armies.get(q.siege.army);
  if (s) return s;
  let best = null;
  for (const a of c.armies.values())
    if ((by !== 'you' || a.seen) && a.order?.place === q.id && c.hostile(a.owner, by) && dist(a.p, q.p) < q.rim + 60)
      if (!best || a.id < best.id) best = a;
  return best;
}

// ---------------------------------------------------------------- the memory of what went wrong
export const fails_of = (c, by) => (by === 'you' ? c.council?.fails : king(c, by)?.fails) || [];
// The last failure there that still counts: twelve days, after two in the same place twenty four.
export function last_fail(c, by, to) {
  const L = fails_of(c, by);
  for (let i = L.length - 1; i >= 0; i--) if (L[i].to === to) return c.t - L[i].t < DAY * (L[i].n > 1 ? 24 : 12) ? L[i] : null;
  return null;
}
const share_of = (units, roles) => {
  let n = 0,
    all = 0;
  for (const k in units) {
    all += units[k];
    if (roles.includes(role_of(k))) n += units[k];
  }
  return all ? n / all : 0;
};
const sum_units = (L) => {
  const u = {};
  for (const x of L) for (const k in x.units) u[k] = (u[k] || 0) + x.units[k];
  return u;
};
// plan: from plan_attack, or anything with {to, way, pw, foe, units, engines, wall, food_k, light, blocked, strategy}
export function may_repeat(c, by, plan) {
  const F = last_fail(c, by, plan.to),
    yes = (why = '') => ({ ok: true, need: '', why, fail: F });
  if (!F) return yes();
  const said = `Last time ${LAST[F.cause]}.`,
    not = (need) => ({ ok: false, need, why: `${said} ${need}`, fail: F }),
    weak = plan.foe <= F.foe * 0.7,
    more = (k) => plan.pw >= F.pw * k - 0.5;
  if (weak && !['no_way', 'air', 'sea', 'hungry', 'no_engine'].includes(F.cause)) return yes('They are much weaker than last time.');
  switch (F.cause) {
    case 'few':
      return more(1.3) ? yes(`${said} Now we are clearly stronger.`) : not('Bring a third more than last time.');
    case 'walls':
      if (plan.way !== F.way) return yes(`${said} Now we try it another way.`);
      if ((plan.engines?.thrower || 0) >= (F.engines?.thrower || 0) + 2) return yes(`${said} Now two more stone throwers go along.`);
      return plan.wall <= F.wall * 0.75 ? yes(`${said} Now they are broken.`) : not('Go another way, or bring two more stone throwers.');
    case 'no_engine':
      return plan.way !== 'storm' || count(plan.engines || {}) > 0 ? yes(`${said} Now they are built first.`) : not('Build ladders first.');
    case 'horse':
    case 'shot':
    case 'heavy': {
      const s = share_of(plan.units, BEATS[F.cause]);
      return s >= 0.2 && s > (F.shares ?? 0) + 0.04
        ? yes(`${said} Now ${BEAT_WORD[F.cause]} go along.`)
        : not(`One man in five must be ${BEAT_WORD[F.cause]}, and more of them than then.`);
    }
    case 'hungry':
      return plan.food_k >= 1.5 ? yes(`${said} Now carts with food go along.`) : not('Bring 50% more food.');
    case 'dark':
      return plan.light ? yes(`${said} Now they wait for a clear day.`) : not('Wait for daylight and clear weather.');
    case 'hero_fell':
      return more(1.15) || (plan.hero && plan.hero !== F.hero) ? yes(`${said} Now it is different.`) : not('Send another leader or more men.');
    case 'flank':
      return (plan.strategy && plan.strategy !== F.strategy) || more(1.15)
        ? yes(`${said} Now we go about it differently.`)
        : not('Choose another plan of battle, or bring more men.');
    case 'air':
    case 'sea': {
      const s = F.cause === 'air' ? share_of(plan.units, ['sky']) > 0 : !!plan.escort;
      return s ? yes(`${said} Now we are ready for that.`) : not(F.cause === 'air' ? 'Bring guns against planes.' : 'Win the water first.');
    }
    default:
      return plan.blocked ? not('Find or open a way first.') : yes(`${said} Now there is one.`);
  }
}
function remember(c, op, cause) {
  const L = op.by === 'you' ? (c.council.fails ||= []) : (king(c, op.by).fails ||= []),
    was = last_fail(c, op.by, op.to),
    H = op.hit || {};
  L.push({
    t: Math.round(c.t),
    to: op.to,
    way: op.way,
    cause,
    pw: r2(H.pw ?? op.pw),
    engines: { ...(H.engines || op.engines) },
    strategy: op.battle?.strat || '',
    foe: r2(H.foe ?? op.seen.pw),
    wall: r2(H.wall ?? op.wall ?? 1),
    shares: r2(share_of(H.units || op.units, BEATS[cause] || [])),
    hero: H.hero || '',
    n: (was?.n || 0) + 1,
  });
  if (L.length > FAILS) L.splice(0, L.length - FAILS);
}

// ---------------------------------------------------------------- the road
// {len, cost, blocked}; cost = the way in steps on open ground (roads halve it, sand is slow). Asked once for each state of the land; the memory is only
// a shortcut and never saved.
function road(c, g, q, by) {
  const pl = !g.army && c.places.get(g.place),
    from = pl ? c.gate_of(pl) : g.p, // new armies form up before their gate
    // everything a way depends on, as in walls.js: the answer must be the one a loaded game finds, which has no memory
    rev = `${c.land.rev}|${c.land.plan_rev}|${c.land.ground_rev}|${c.land.ways_rev}|${c.land.way_sig?.() || ''}`,
    M = c._op_road?.rev === rev ? c._op_road.at : (c._op_road = { rev, at: new Map() }).at,
    key = `${by}|${from.x},${from.y}|${q.id}|${q.owner}`;
  let r = M.get(key);
  if (!r) {
    c._ways_found = (c._ways_found || 0) + 1;
    const asked = c._asked, // what is remembered here is not saved: a search for it must not make an army wait, or a loaded game goes on differently
      got = c.way(from, c.gate_of(q, from, by), by),
      way = [...got];
    c._asked = asked;
    let len = 0,
      cost = 0,
      p = from;
    if (q.owner !== by) stand_off(c, { p: from, path: way, blocked: 0, owner: by }, q); // they stop before its walls shoot at them
    for (const x of way) {
      const d = dist(p, x),
        n = Math.max(1, Math.ceil(d / 3));
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n,
          t = c.land.ground_at({ x: p.x + (x.x - p.x) * u, y: p.y + (x.y - p.y) * u });
        cost += d / n / (t === 7 || t === 8 ? RULES.road : t === 4 ? 0.6 : 1);
      }
      len += d;
      p = x;
    }
    M.set(key, (r = { len, cost, blocked: !!got.blocked }));
  }
  return r;
}
// Before a king gives the order: one of the roads his plan will ask for is searched now, so that the plan finds them all there. Changes nothing else.
export function road_before(c, by, to) {
  const q = c.places.get(to);
  if (!q || (by !== 'you' && !king(c, by))) return false;
  const asked = c._asked, // it must not make anybody wait who asks for a way in this step
    n = c._ways_found || 0;
  for (const g of who_can(c, by, q, {}).slice(0, 4)) {
    road(c, g, q, by);
    if ((c._ways_found || 0) > n) break;
  }
  c._asked = asked;
  return (c._ways_found || 0) > n; // true: one was searched, there may be more
}
// And the chances of his ways, a turn before the order: the dearest part of the plan. He keeps them (in the save) and gives them back as o.odds.
export function odds_before(c, by, to, kind) {
  const keep = {};
  make_plan(c, by, to, { kind, keep });
  return keep;
}
function speed_with(c, units, engines) {
  const foot = Object.keys(units).some((k) => units[k] > 0 && unit_of(k)?.body !== 'horse'),
    heavy = engines.tower || engines.thrower ? 0.7 : engines.ram ? 0.82 : 1;
  return 1.6 * (foot ? 1 : 2) * (count(engines) ? heavy : 1) * (c.season === 3 ? 0.85 : 1);
}

// ---------------------------------------------------------------- who could go
// [{key, army, name, place, p, units, men, pw, hero}], the nearest first
// What an army has to do already, in words. It goes only when you name it, and then its older order ends (take_over).
function busy_of(c, a) {
  const op = op_of(c, a.id),
    o = a.order || {},
    at = c.places.get(o.place)?.name;
  if (op) return `the attack on ${pname(c, c.places.get(op.to))}`;
  if (['camp', 'home', undefined].includes(o.do)) return '';
  return `${{ march: 'a march', guard: 'standing guard', surround: 'a siege', siege: 'a siege', raid: 'a raid', storm: 'an attack', explore: 'looking around' }[o.do] || 'another order'}${at ? ` at ${at}`.replace(/^ at/, o.do === 'march' ? ' to' : ' at') : ''}`;
}
// Men raised for an attack of yours (o.got: place -> {kind: n}) belong to it: no guard is made of them.
const got_men = (o, id) => count(o.got?.[id] || {});
function low_guards(c, P, o) {
  const G = new Map();
  for (const [id, g] of P.guards) {
    const n = got_men(o, id),
      want = n ? Math.min(g.min, Math.max(0, count(c.places.get(id)?.garrison || {}) - n)) : g.min;
    G.set(id, { min: want, want });
  }
  return { ...P, extra: 0, guards: G };
}
const calls_all = (o) => !!o.call || o.reason?.key === 'ring';
function who_can(c, by, q, o) {
  const out = [],
    put = (x) => {
      x.men = count(x.units);
      x.pw = power(x.units, {}, x.hero && c.heroes.get(x.hero));
      if (x.men) out.push(x);
    };
  for (const a of c.armies.values()) {
    if (a.owner !== by || a.fight || a.sea) continue;
    const busy = busy_of(c, a);
    if (busy && (by !== 'you' || o.hand === 'council')) continue;
    if (by === 'you' && o.hand === 'council' && army_of(c, a.id) !== 'war') continue;
    put({
      key: 'a:' + a.id,
      army: a.id,
      name: a.name,
      place: a.from || '',
      p: a.p,
      units: { ...a.units },
      hero: a.hero || '',
      ...(busy && { busy }),
    });
  }
  if (by === 'you') {
    const P = split(c),
      low = o.bold || o.low || o.got ? low_guards(c, P, o) : P;
    for (const w of resting(c, low)) {
      const pl = c.places.get(w.place);
      if (pl.siege) continue;
      const hero = [...c.heroes.values()].find((h) => !h.dead && !h.hurt && !h.army && h.place === w.place && !out.some((x) => x.hero === h.id));
      put({ key: 'w:' + w.n, army: 0, name: w.name, place: w.place, p: pl.p, units: { ...w.units }, hero: hero?.id || '' });
    }
    // places that are no base of a field army: what they have over their guard
    const bases = new Set(out.filter((x) => !x.army).map((x) => x.place)); // an army on its way leaves its place to the others
    for (const pl of c.mine()) {
      if (bases.has(pl.id) || pl.siege || pl.kind === 'site') continue;
      const units = free_men(c, pl, low);
      if (count(units) >= (got_men(o, pl.id) ? 1 : 6)) put({ key: 'p:' + pl.id, army: 0, name: `Men of ${pl.name}`, place: pl.id, p: pl.p, units, hero: '' });
    }
  } else {
    for (const pl of c._list()) {
      if (pl.owner !== by || pl.siege || (pl.kind === 'site' && !calls_all(o)) || pl === q) continue;
      const all = power(pl.garrison),
        // a capital is surrounded: his other places give two men of three, mines and lookouts too, only the guard of his own seat stays
        calls = calls_all(o) && pl.id !== seat_id(c, by),
        stay = calls ? all * 0.35 : guard_of(c, by, pl, all) * (o.small && pl.id === seat_id(c, by) ? 0.6 : 1), // for a small raid his own guard rides
        part = 1 - stay / Math.max(1, all);
      if (part < 0.15) continue;
      const units = {};
      for (const u in pl.garrison) if (Math.floor(pl.garrison[u] * part) > 0) units[u] = Math.floor(pl.garrison[u] * part);
      if (power(units) < 4) continue;
      put({ key: 'p:' + pl.id, army: 0, name: `Men of ${pl.name}`, place: pl.id, p: pl.p, units, hero: '' });
    }
  }
  if (by === 'you' && o.hand === 'council' && mode_of(c, 'war') === 'do')
    for (const x of out) {
      // guards that you place yourself stay: he takes no more than he raised (gate.js)
      if (x.army || mode_of(c, 'guard', x.place) !== 'me') continue;
      const k = Math.min(1, (c.council.gate?.men?.[x.place] || 0) / x.men),
        pw = power(x.units);
      for (const u in x.units) if (!(x.units[u] = Math.floor(x.units[u] * k))) delete x.units[u];
      x.men = count(x.units);
      x.pw = pw > 0 ? (x.pw * power(x.units)) / pw : 0;
    }
  // whom you name is always on the list, also when eight others are nearer or free
  const wants = new Set((by === 'you' && Array.isArray(o.armies) ? o.armies : []).map((w) => (typeof w === 'object' && w ? w.key : typeof w === 'number' ? 'a:' + w : w)));
  const L = out
    .filter((x) => x.men > 0)
    .sort((a, b) => wants.has(b.key) - wants.has(a.key) || !!a.busy - !!b.busy || dist(a.p, q.p) - dist(b.p, q.p) || (a.key < b.key ? -1 : 1))
  if (!walled(c, q) || few_only(c, by)) return L.slice(0, 8);
  // for a castle or a capital everybody counts who can be there within a sensible march: about twice as far as the nearest few
  const far = Math.max(CALL, 2 * dist((L.filter((x) => !x.busy)[3] || L.at(-1) || q).p, q.p));
  return L.filter((x, i) => i < 8 || wants.has(x.key) || dist(x.p, q.p) <= far).slice(0, MOST);
}
const MOST = 40; // so many groups at most are on the list for a castle
const MEET = 0.4; // the way of all together counts so much of the ways they go alone
const NEAREST = 4; // so many groups march each for itself; more of them meet first
const CALL = 260; // so far a place may lie from a castle and still send its men there
// In the first two ages a king marches with his four nearest at most, as ever: nobody can stand against a whole realm then
const few_only = (c, by) => by !== 'you' && c.age_of(by) < 3;
// Only the ones that are named; units: so many of them, never more than there are.
function named(L, wanted) {
  const out = [];
  for (const w of wanted) {
    const key = typeof w === 'object' && w ? w.key : typeof w === 'number' ? 'a:' + w : w,
      x = L.find((q) => q.key === key);
    if (!x || out.some((q) => q.key === key)) continue;
    const y = { ...x, units: { ...x.units } };
    if (w?.units && !x.army) {
      y.units = {};
      for (const k in w.units) {
        const n = Math.min(Math.floor(w.units[k]), x.units[k] || 0);
        if (n > 0) y.units[k] = n;
      }
    }
    y.men = count(y.units);
    y.pw = (x.pw * power(y.units)) / Math.max(0.01, power(x.units));
    if (y.men) out.push(y);
  }
  return out;
}
// The nearest single one that is strong enough, else the nearest until it is enough. More than needed stays at home.
// most: how many groups at most; goal: with several they go on until there is this much, a little over what is needed
function pick(all_, need, much, most = 4, goal = need, least = 0.3) {
  const L = all_.filter((x) => !x.busy);
  const one = L.find((x, i) => i < 8 && x.pw >= need);
  let go = one ? [one] : [];
  if (!one) {
    let pw = 0;
    for (const x of L) {
      if (pw >= goal || go.length >= most) break;
      go.push(x);
      pw += x.pw;
    }
  }
  const all = go.reduce((n, x) => n + x.pw, 0),
    last = go.at(-1);
  if (last && !last.army && all > need * much) {
    const k = clamp((last.pw - (all - need * much)) / last.pw, least, 1),
      units = {};
    for (const u in last.units)
      units[u] = ['engineer', 'scout'].includes(unit_of(u)?.role) || u === 'crew' ? last.units[u] : Math.ceil(last.units[u] * k);
    const x = { ...last, units, men: count(units) };
    x.pw = (last.pw * power(units)) / power(last.units);
    go = [...go.slice(0, -1), x];
  }
  return go;
}

// ---------------------------------------------------------------- one way to do it
// An army of yours that stands before a wall already: what is still missing for a storm, by the same count as the attack page. { cmds, wood, secs, need, off } or null when all is there.
// off: why it cannot be built. While they build, `now` says for how many seconds more.
export function camp_tools(c, a, pl) {
  if (!a || !pl || !walled(c, pl)) return null;
  const pace = clamp(((a.units.crew || 0) + (a.units.sapper || 0) * 0.6 + 2 + count(a.units) * 0.05) / 7, 0.4, 2.5), // as Campaign builds
    Y = [a.making, ...(a.plans || [])].filter(Boolean),
    now = make_left(a),
    want = engines_for(c, a.owner, pl, 'siege', 'storm', count(a.units), a.units, null),
    need = {},
    cmds = [];
  let wood = 0,
    secs = 0,
    off = '';
  for (const k in want) {
    const n = want[k] - (a.engines?.[k] || 0) - Y.reduce((s, m) => s + (m.kind === k ? m.n : 0), 0);
    if (n <= 0) continue;
    need[k] = n;
    wood += n * E[k].wood;
    secs += (n * E[k].time) / pace;
    const cmd = { do: 'engine', army: a.id, kind: k, n },
      r = c.preview(cmd);
    if (!r.ok) off ||= r.why;
    cmds.push(cmd);
  }
  if (!off && cmds.length && !c._list().some((q) => q.owner === a.owner && q.kind !== 'site' && !q.siege && q.store.wood >= wood)) off = `No place of yours has ${wood} wood to send.`;
  return cmds.length || now ? { cmds, need, wood, secs, off, now } : null;
}
function engines_for(c, by, q, kind, way, men, units, F) {
  if (way !== 'storm' || (kind !== 'siege' && (kind !== 'landing' || !walled(c, q)))) return {};
  // for every 40 men a ladder, for every 150 a ram and a stone thrower: a great garrison shoots a single ram to pieces
  const e = { ladder: clamp(Math.ceil(men / 40) + 1, 2, 12), ram: clamp(Math.floor(men / 150), 1, 3) },
    crew = (units.crew || 0) > 0 || by !== 'you';
  let n = crew && men > 45 ? clamp(Math.floor(men / 150), 1, 3) : 0;
  if (F?.cause === 'walls' && F.way === 'storm') n = (F.engines?.thrower || 0) + 2;
  if (n && crew) e.thrower = n;
  if (!low_wall(c, by, q)) {
    e.long_ladder = e.ladder; // the short ones do not reach the top anywhere
    delete e.ladder;
  }
  return e;
}
// Is there a wall that a common ladder reaches over? Remembered for each state of the land, never saved.
const lows = new WeakMap();
function low_wall(c, by, q) {
  const rev = `${c.land.rev}|${c.land.plan_rev}`,
    M = lows.get(c)?.rev === rev ? lows.get(c).at : (lows.set(c, { rev, at: new Map() }), lows.get(c).at),
    key = `${by}|${q.id}|${q.owner}`;
  if (!M.has(key)) {
    const L = fronts(c, q, by).filter((f) => !f.gate && f.h > 0);
    M.set(key, !L.length || L.some((f) => f.h <= Defs.ENGINE.ladder.climb));
  }
  return M.get(key);
}
const wood_of = (e) => Object.keys(e).reduce((n, k) => n + e[k] * E[k].wood, 0);
// How long a storm lasts from the first horn until they are done there: nobody can foretell it better (test/council_go.mjs), so the plan says a range. Walls: FIGHT.storm.end, the two minutes more for the stronger side, and a little
const FIGHT_SECS = { village: [0, 210], castle: [150, 730] };
function make_time(e, units) {
  let t = 0;
  for (const k in e) t += e[k] * E[k].time;
  const crew = (units.crew || 0) + (units.sapper || 0) * 0.6 + 2 + count(units) * 0.05;
  return t / clamp(crew / 7, 0.4, 2.5);
}
// The one chance everybody shows. scry.js has odds_of as soon as FORECAST is there; until then its quick sums.
function chance_of(c, by, q, x, S) {
  if (Scry.odds_of) return Scry.odds_of(c, x, { why: by === 'you' }); // nobody reads the reasons of a king
  const lead = x.go[0],
    who = {
      units: x.units,
      hero: x.hero,
      engines: x.engines,
      owner: by,
      from: lead.place && c.places.has(lead.place) ? lead.place : seat_id(c, by),
      p: lead.p,
    };
  if (x.target) return forecast(c, who, x.target);
  return forecast(c, who, q, S.sure ? {} : { rough: true });
}
// The two kinds that shoot best from behind those walls, when such men are more than a third of the strength there
function shooters_in(u) {
  const L = Object.keys(u)
      .filter((k) => ['shot', 'pierce', 'gun', 'siege'].includes(role_of(k)))
      .map((k) => [k, power({ [k]: u[k] })])
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)),
    all = power(u);
  return L.reduce((n, x) => n + x[1], 0) > all / 3 ? L.slice(0, 2).map((x) => x[0]) : [];
}
function starve_odds(pw, S, fed, ring = 0) {
  const r = pw / Math.max(1, S.inside),
    // Played out before three capitals inland: from about their strength on the ring held and hunger opened the gate (9 of 9), with clearly less they went home again.
    // Ebbhaven never opened while ships brought bread; with its harbor closed it fell like the others.
    hold = ring ? clamp((pw / ring - 0.4) / 0.6, 0.2, 1) : 1, // and against those who come to break the ring
    win = fed ? 0.1 : (0.12 + 0.78 * clamp((r - 0.7) / 0.35, 0, 1)) * hold,
    n = Math.round(win * 100) - 50;
  return {
    win,
    losses: [0, 0],
    why: n ? [{ text: fed ? `Ships bring them bread. ${fed.n ? `Close the harbor with ${n_many(fed.n, 'ship', 'ships')} like the ${fed.name}, or storm` : 'Close the harbor, or storm'}` : n > 0 ? 'They cannot break out against so many' : 'They can come out and beat you', n }] : [],
    mine: 0,
  };
}
const near_foes = (c, by, q) =>
  [...c.armies.values()].reduce((n, a) => n + (a.owner && a.owner !== by && c.hostile(a.owner, by) && dist(a.p, q.p) < 90 ? pw_of(c, a) : 0), 0);
const TRY = 0.78; // test/village_guard.mjs
// So few of these men that they are worth no more than this: the dearest stay at home first
function plain_few(x, need) {
  const units = { ...x.units },
    one = (k) => power({ [k]: 1 });
  while (count(units) > 3 && power(units) > need) {
    const k = Object.keys(units).sort((a, b) => one(b) - one(a) || (a < b ? -1 : 1))[0];
    if (!--units[k]) delete units[k];
  }
  return { ...x, units, men: count(units), pw: (x.pw * power(units)) / Math.max(0.01, power(x.units)) };
}
// everybody who was raised for it goes, also when others would be enough or were named
function all_go(go, L, o) {
  for (const id in o.got) {
    const n = got_men(o, id),
      x = n && L.find((g) => !g.army && g.place === id),
      i = go.findIndex((g) => !g.army && g.place === id);
    if (!x || (i >= 0 && go[i].men >= Math.min(n, x.men))) continue;
    const units = i >= 0 ? { ...go[i].units } : {};
    let left = Math.min(n, x.men) - count(units);
    for (const k of [...Object.keys(o.got[id]), ...Object.keys(x.units)]) {
      const m = Math.min(left, (x.units[k] || 0) - (units[k] || 0));
      if (m > 0) ((units[k] = (units[k] || 0) + m), (left -= m));
    }
    const y = { ...x, units, men: count(units), pw: (x.pw * power(units)) / Math.max(0.01, power(x.units)) };
    if (i >= 0) go[i] = y;
    else go.push(y);
  }
}
function one_way(c, by, q, kind, way, L, S, o, F) {
  const you = by === 'you',
    bold = o.bold ? 0.9 : 1,
    margin = you ? bold : (MARGIN[c.level] ?? 1.25) * bold,
    k = AGE_CAP(c.age_of(by)),
    target = kind === 'relief' ? besieger(c, by, q) : null;
  let need =
    kind === 'relief'
      ? target
        ? Math.max(4, pw_of(c, target) * 1.05)
        : 4
      : kind === 'fort'
        ? Math.max(8 * k, you ? 0 : near_foes(c, by, q) - S.inside) // a king sends as many as it takes to stand level with those at the gate
        : kind === 'raid'
          ? o.small // a raid only to try you (keep_awake in brain.js): fewer than you have at home
            ? clamp(S.inside * 0.45, 6 * k, 20 * k)
            : clamp(S.inside * 1.2, 8 * k, 30 * k) // more than would come out against them (RAID in brain.js)
          : way === 'starve' || way === 'close'
            ? Math.max(30, S.inside * 1.2, (o.ring?.pw || 0) * 0.8) // the ring must also stand against those who come to break it
            : kind === 'siege'
              ? Math.max(30, S.pw * 0.72)
              : Math.max(4, S.pw * 1.35);
  need *= kind === 'raid' || kind === 'fort' ? 1 : margin;
  if (F && S.pw > F.foe * 0.7) {
    const w = { few: 1.31, hero_fell: 1.16, flank: 1.16 }[F.cause];
    if (w) need = Math.max(need, F.pw * w);
  }
  // in the Winter Siege each brings the part that crisis.js gives him, whatever stands there, or what he has
  const part = !you && (o.reason?.key === 'crisis' ? c.crisis?.x.host?.[by] : o.reason?.key === 'great' ? c.brain?.great?.host : o.reason?.key === 'ring' ? Infinity : 0);
  if (part) need = Math.max(8, Math.min(part, L.slice(0, o.reason?.key === 'ring' ? RING.groups : 4).reduce((n, x) => n + x.pw, 0) * 0.95));
  // Nobody spends an army on a village. Where the guard stands that wings.js asks you for, a king tries it with no more than about as many as stand there;
  // whoever leaves less there sees all he can send. (The great war and the Winter Siege have their own numbers.)
  const try_ = !you && !part && ['take', 'landing'].includes(kind) && q.owner === 'you' && !walled(c, q) && count(q.garrison) >= 0.9 * guard_need(c, q).want;
  if (try_) need = Math.min(need, Math.max(3, TRY * power(q.garrison)));
  const wide = kind === 'siege' && !part && !few_only(c, by),
    go = o.armies ? named(L, o.armies) : pick(try_ ? L.filter((x) => !x.army) : o.small && !you ? L.filter((x) => !x.army || x.pw <= 1.6 * need) : L, need, part || try_ ? 1.05 : kind === 'siege' ? 2 : 1.6, wide ? 40 : o.reason?.key === 'ring' ? RING.groups : 4, wide ? need * 1.15 : need, try_ ? 0.02 : 0.3);
  // Guards above the least that must stay go along before anybody new is raised
  if (you && o.hand !== 'council' && !o.bold && !o.low && !o.got && go.reduce((n, x) => n + x.pw, 0) < need * 0.98) {
    const more = one_way(c, by, q, kind, way, who_can(c, by, q, { ...o, low: 1 }), S, { ...o, low: 1 }, F);
    if (more.pw > go.reduce((n, x) => n + x.pw, 0)) return more;
  }
  if (o.got) all_go(go, L, o);
  if (try_ && go.length) {
    const all = go[0].pw >= need;
    go.splice(0, go.length, plain_few(go[0], need));
    if (all) need = Math.min(need, go[0].pw); // the few he chose are what he asks for: a man short of the round number, his captains would never let them go
  }
  if (!go.length)
    return {
      way,
      go,
      need,
      pw: 0,
      units: {},
      engines: {},
      win: 0,
      loss: [0, 0],
      why: [],
      days: 0,
      time: { make: 0, ready: 0, march: 0, camp: 0, total: 0 },
      score: -999,
      target,
    };
  const units = sum_units(go),
    men = count(units),
    pw = go.reduce((n, x) => n + x.pw, 0),
    hero = go.find((x) => x.hero)?.hero || '',
    engines = engines_for(c, by, q, kind, way, men, units, F),
    x = { way, kind, to: q.id, by, go, units, men, pw, hero, engines, need, target, L, more: S.more || null };
  // More than a few groups meet first, at the place of theirs that lies nearest, and march on as one army: one by one they were eaten on the way
  const apart = you && c.full && kind === 'siege' && go.some((g) => dist(g.p, go[0].p) > 40), // two groups from two places meet too; from one place they walk side by side
    hall = go.length > (apart ? 1 : NEAREST) ? (you ? meet_at(c, q, go) : own_near(c, by, q.p).pl) : null,
    on = hall && road(c, { place: hall.id, p: hall.p }, q, by),
    // the ways of the three farthest are looked for, the others are as crooked as those (twenty searches took half a second)
    slow = hall
      ? [...go]
          .sort((a, b) => dist(b.p, hall.p) - dist(a.p, hall.p))
          .slice(0, NEAREST - 1)
          .reduce((n, g) => Math.max(n, Math.min(3, road(c, g, hall, by).cost / Math.max(20, dist(g.p, hall.p)))), 1)
      : 1,
    legs = go.map((g) => (hall ? dist(g.p, hall.p) * slow : 0)),
    roads = on ? go.map((g, i) => ({ len: legs[i] + on.len, cost: legs[i] + on.cost, blocked: on.blocked })) : go.map((g) => road(c, g, q, by)),
    len = Math.max(...roads.map((r) => r.len)),
    blocked = roads.some((r) => r.blocked),
    pace = speed_with(c, units, engines),
    march = Math.max(...roads.map((r) => r.cost)) / pace + (hall ? 12 : 2),
    last = hall ? on.cost / pace : march, // engines are built from there on
    make = make_time(engines, go[0].units),
    ashore = kind === 'landing', // no ship carries a ladder: they build on the beach
    castle = kind === 'siege' || (ashore && walled(c, q)),
    ready = you || ashore ? 0 : make, // yours build them on the way
    camp = (ashore ? make : you ? Math.max(0, make - last) : 0) + (way === 'starve' ? DAY * (1.5 + 0.22 * (q.level || 1) + 0.2) : way === 'close' ? 3 * DAY : 10),
    fight = way === 'storm' && S.pw < 1 ? 4 : way === 'storm' || kind === 'relief' ? (castle ? 380 : 75) : kind === 'raid' ? 45 : 0;
  x.time = {
    make: Math.round(make),
    ready: Math.round(ready),
    march: Math.round(march),
    camp: Math.round(camp + fight),
    total: Math.round(ready + march + camp + fight),
    out: Math.round(march + camp), // on the road there and in the camp: those who fight do not eat
    fight: way === 'storm' && fight > 4 ? FIGHT_SECS[castle ? 'castle' : 'village'].map((s) => s - fight) : [0, 0], // so much sooner or later than total
  };
  x.etas = roads.map((r, i) => Math.round((hall ? legs[i] : r.cost) / pace) + 2); // with a meeting place: until they are there
  if (hall) x.time.meet = Math.max(...x.etas);
  if (hall) x.meet = { place: hall.id, name: hall.name, t: x.time.meet };
  x.days = r2(x.time.total / DAY);
  x.blocked = kind === 'landing' ? sea_room(c, by, q) < men : blocked;
  x.road = Math.round(len);
  const f =
    way === 'starve' || way === 'close'
      ? starve_odds(pw, S, harbour_open(c, q) && (you ? ships_to_close(c, q) : {}), o.ring?.pw || 0)
      : kind === 'raid'
        ? { win: clamp(1 - (S.inside / Math.max(1, pw)) * 0.4, 0.1, 0.95), losses: [0, Math.round(men * 0.3)], why: [] }
        : kind === 'fort' || (kind === 'relief' && !target)
          ? { win: 0.95, losses: [0, 0], why: [] }
          : o.odds?.[kind + way] || chance_of(c, by, q, x, S);
  if (o.keep && f && x.go.length) o.keep[kind + way] = { win: f.win, losses: f.losses, why: f.why };
  if (you && c.full && ['siege', 'take', 'landing'].includes(kind) && ['storm', 'starve'].includes(way) && c.lords.has(q.owner)) {
    const w0 = clamp(f?.win ?? 0.5, 0.01, 0.99);
    x.way_there = with_way(c, q, x, w0, (s) =>
      way === 'starve' ? starve_odds(pw * s, S, harbour_open(c, q) && ships_to_close(c, q), o.ring?.pw || 0).win : 1 / (1 + ((1 - w0) / w0) * s ** -WAY.steep),
      S,
    );
  }
  x.win = clamp((x.way_there?.win ?? f?.win ?? 0.5) + (you ? 0 : noise(by, q.id, c.day) * (PLAN_ERR[c.level] ?? 0.18) * 0.5), 0.01, 0.99);
  x.why = f?.why || [];
  x.loss = f?.losses || [0, 0];
  x.score = 100 * x.win - 12 * x.days - (40 * (x.loss[0] + x.loss[1])) / 2 / Math.max(1, men) - (x.blocked ? 100 : 0);
  return x;
}

// ---------------------------------------------------------------- the plan
// Castles that shoot or send men out at whoever goes by: walled, a lord's who is your enemy.
const PAST = { near: 20, wide: 30, turn: [36, 52, 70], longer: 1.7 };
export const dangers = (c, q = null) => c._list().filter((e) => e.owner && e.owner !== 'you' && (e.owner === q?.owner || c.hostile(e.owner, 'you')) && walled(c, e)); // q: your goal, whose lord will be your enemy
// The first of them that a way (points, from p) goes by, leaving out where it begins.
export function past(p, way, L, near = PAST.near) {
  for (const e of L) {
    if (dist(p, e.p) < near) continue;
    let a = p;
    for (const b of way) {
      const l = dist(a, b) ** 2 || 1,
        t = clamp(((e.p.x - a.x) * (b.x - a.x) + (e.p.y - a.y) * (b.y - a.y)) / l, 0, 1);
      if (dist(e.p, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }) < near) return e;
      a = b;
    }
  }
  return null;
}
// So many tiles of the straight way lie outside your own land: who is nearest there owns it.
function abroad(c, p, to) {
  const d = dist(p, to),
    n = Math.ceil(d / 45),
    L = c._list();
  let out = 0;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n,
      x = p.x + (to.x - p.x) * t,
      y = p.y + (to.y - p.y) * t;
    let near = Infinity,
      whose = '';
    for (const q of L) {
      const e = (q.p.x - x) ** 2 + (q.p.y - y) ** 2;
      if (e < near) (near = e), (whose = q.owner);
    }
    if (whose !== 'you') out += d / n;
  }
  return out;
}
// What happens between Go and the wall, and who comes while they lie before it. Measured in long games (test/attack_true.mjs): a single group abroad is caught
// the more often the longer its way there is and the more kings are at war with you; all together in one army are hardly ever stopped.
export const WAY = { hit: 0.0014, kings: 6, few: 60, held: 0.4, band: 0.05, least: 0.15, storm: 0.85, ring: [0.7, 0.27, 1, 2], unseen: 1.25, steep: 5 };
const TRUE = 0.75; // what an adviser asks for, now that the road and the relief are in the number
// in a real game against a king: his friends and his field army come while your men stand there
const helped = (c, op, win) => (win === undefined || op.by !== 'you' || !c.full || !['siege', 'take', 'landing'].includes(op.kind) || !c.lords.has(c.places.get(op.to)?.owner) ? win : win * WAY.storm);
// Everything the kings at war with you have under arms. A band that is small beside it is run down by the first of their armies that is near.
const under_arms = new WeakMap();
function foes_have(c, foes) {
  const key = c.t + foes.map((l) => l.id).join(),
    old = under_arms.get(c);
  if (old?.key === key) return old.n;
  const set = new Set(foes.map((l) => l.id));
  let n = 0;
  for (const q of c._list()) if (set.has(q.owner)) n += power(q.garrison);
  for (const a of c.armies.values()) if (set.has(a.owner)) n += power(a.units);
  under_arms.set(c, { key, n });
  return n;
}
function way_there(c, q, x) {
  const foes = [...c.lords.values()].filter((l) => l.alive && (l.id === q.owner || c.hostile(l.id, 'you'))),
    k = (WAY.hit * foes.length) / WAY.kings,
    to = c.places.get(x.meet?.place)?.p || q.p,
    all = x.go.reduce((n, g) => n + g.pw, 0) || 1;
  let share = 0,
    v = 0,
    far = 0;
  for (const g of x.go) {
    const d = abroad(c, g.p, to),
      s = Math.exp(-k * d),
      w = g.pw / all;
    share += w * s;
    v += w * w * s * (1 - s);
    far += w * d;
  }
  const held = on_road(c, q, x);
  if (held) share *= 1 - WAY.held * Math.min(1, held.pw / all); // a stronger army is known to stand there now
  const on = x.meet ? abroad(c, to, q.p) : 0;
  if (x.men * share < WAY.few) share *= Math.exp(-k * 0.5 * on); // so few are caught together as well
  const band = Math.min(1, WAY.least + ((1 - WAY.least) * all) / Math.max(1, foes_have(c, foes)) / WAY.band);
  return { share, band, sd: Math.sqrt(v), kings: foes.length, abroad: far + on };
}
// win: from the wall on, with everybody there. The same with those who get there, and with the enemy's friends on the way
function with_way(c, q, x, win, at, S) {
  const W = way_there(c, q, x),
    // a ring that is only as strong as those inside is broken more often than one three times as strong. An army of theirs that is near counts with them,
    // and where nobody has looked there may be more than is told
    [low, more, from, over] = WAY.ring,
    against = S.inside * (S.lvl > 1 ? 1 : WAY.unseen) + help_near(c, 'you', q).pw,
    holds = (k) => (x.way === 'storm' ? WAY.storm : low + more * clamp(((x.pw * k) / Math.max(1, against) - from) / over, 0, 1));
  let n = 0;
  for (const [z, w] of [
    [-1.2, 0.3],
    [0, 0.4],
    [1.2, 0.3],
  ]) {
    const s = clamp(W.share + z * W.sd, 0.02, 1);
    if (s >= 0.5) n += w * at(s) * holds(s); // with less than half of them they turn back
  }
  return { ...W, wall: win, win: n * W.band, there: win * holds(1) };
}
// Where your groups come together: a place of yours where most of the men are already, not too far from the goal. One by one they are easy prey, together they are
// not: so the ways of the single groups are short, and the long way is marched as one army. Every man who would have to go past an enemy castle counts against it.
export function meet_at(c, q, go) {
  const L = dangers(c, q),
    men = go.reduce((n, g) => n + g.men, 0) || 1,
    home = [...go]
      .sort((a, b) => b.men - a.men)
      .slice(0, 6)
      .map((g) => g.place),
    legs = (x) => go.reduce((n, g) => n + (dist(g.p, x.p) + 2 * abroad(c, g.p, x.p)) * g.men, 0) / men,
    near = c._list()
      .filter((x) => x.owner === 'you' && !x.siege && x.kind !== 'site')
      .sort((a, b) => dist(a.p, q.p) - dist(b.p, q.p) || (a.id < b.id ? -1 : 1))
      .filter((x, i) => i < 4 || home.includes(x.id)) // the nearest to the goal, and those where the most men stand
      .map((x) => [x, legs(x) + MEET * dist(x.p, q.p)])
      .sort((a, b) => a[1] - b[1] || (a[0].id < b[0].id ? -1 : 1))
      .slice(0, 8);
  let best = null,
    bv = Infinity;
  for (const [pl, far] of near) {
    const by = go.reduce((n, g) => n + (past(g.p, [pl.p], L, PAST.wide) ? g.men : 0), 0),
      v = far + 600 * (by / men);
    if (v < bv) (bv = v), (best = pl);
  }
  return best || own_near(c, 'you', q.p).pl;
}
// A way that goes by an enemy castle goes round it, when that is not much longer.
export function round_them(c, a, goal = '') {
  if (!a.path?.length || a.sea) return;
  const asked = c._asked; // it is one order: nobody else waits for it
  const L = dangers(c, c.places.get(goal)).filter((e) => e.id !== goal),
    wait = a.path[0].to; // his way is not searched yet (roads.js)
  if (wait && !past(a.p, [wait], L)) return;
  if (wait) a.path = c.way(a.p, wait, a.owner);
  c._asked = asked;
  const e = past(a.p, a.path, L);
  if (!e) return;
  const to = a.path.at(-1),
    len = c.constructor.length(a.p, a.path),
    l = dist(a.p, to) || 1,
    n = { x: -(to.y - a.p.y) / l, y: (to.x - a.p.x) / l };
  let best = null;
  for (const k of PAST.turn.flatMap((t) => [t, -t])) {
    if (best && Math.abs(k) > PAST.turn[0]) break; // the nearest turn that works
    const via = { x: e.p.x + n.x * k, y: e.p.y + n.y * k };
    if (c.land.ground_at(via) === undefined) continue;
    const w1 = c.way(a.p, via, a.owner);
    if (w1.blocked || !w1.length) continue;
    const w2 = c.way(w1.at(-1), to, a.owner);
    if (w2.blocked) continue;
    const w = [...w1, ...w2],
      d = c.constructor.length(a.p, w);
    if (d <= len * PAST.longer && !past(a.p, w, L) && (!best || d < best.d)) best = { w, d };
  }
  c._asked = asked;
  if (best) a.path = best.w;
}
const own_near = (c, by, p) => {
  let best = null,
    bd = 1e9;
  for (const pl of c._list())
    if (pl.owner === by && pl.kind !== 'site' && !pl.siege) {
      const d = dist(pl.p, p);
      if (d < bd) {
        bd = d;
        best = pl;
      }
    }
  return { pl: best, d: bd };
};
export function plan_attack(c, by, to, o = {}) {
  const P = make_plan(c, by, to, o);
  if (P) P.moves = moves_of(P);
  return P;
}
// Who stands in a capital when you come: his armies come home and march out again, and nobody can count that ahead. So a range, as wide as it was in long games
// (test/guard_then.mjs: 900 s later, from the lowest tenth to the highest). Need and chance use the upper middle.
const THEN = { lo: 0.45, mid: 1.25, hi: 1.4, t: 900 };
function stands_then(c, q, S, all) {
  if (q.siege || q.id !== seat_id(c, q.owner)) return null;
  const t = Math.max(0, ...all.filter((x) => x.go.length && !x.blocked).map((x) => x.time.ready + x.time.march)),
    k = Math.min(1, Math.sqrt(t / THEN.t)),
    part = (x) => Math.round(S.men * (1 + (x - 1) * k)),
    n = part(THEN.mid) - S.men;
  if (t < 60 || n < 3) return null;
  const more = levy(c, q.owner, (S.inside * n) / S.men),
    p = power(more);
  return { ...S, more, lo: part(THEN.lo), hi: part(THEN.hi), men: S.men + count(more), inside: S.inside + p, pw: S.pw + p * c.wall_of(q) };
}
function make_plan(c, by, to, o = {}) {
  const q = c.places.get(to);
  if (!q || (by !== 'you' && !king(c, by))) return null;
  const you = by === 'you',
    kind = o.kind || kind_for(c, q),
    calls = you && kind === 'siege' ? ring_help(c, q) : null,
    S0 = sight(c, by, q),
    F = last_fail(c, by, to),
    L = who_can(c, by, q, o);
  if (calls) o = { ...o, ring: calls };
  let S = S0,
    all = (OPKINDS[kind]?.ways || []).map((w) => one_way(c, by, q, kind, w, L, S, o, F));
  if (!all.length || !all[0]) return null;
  // a capital a long march away: need and chance are for the men who will stand there by then, not for those of today
  const due = you && kind === 'siege' && c.full ? stands_then(c, q, S0, all) : null;
  if (due) {
    S = due;
    all = OPKINDS[kind].ways.map((w) => one_way(c, by, q, kind, w, L, S, o, F));
  }
  const wall = c.wall_of(q),
    dress = (x) =>
      Object.assign(x, { foe: S.pw, wall, light: F?.cause === 'dark', food_k: F?.cause === 'hungry' ? 1.5 : 1, strategy: o.strategy || '' }),
    fine = (x) => may_repeat(c, by, dress(x)).ok;
  for (const x of all) if (!fine(x)) x.score -= 60;
  all.sort((a, b) => b.score - a.score || (a.way < b.way ? -1 : 1));
  // no way on foot, but ships that could carry them
  if (!o.kind && all.every((w) => w.blocked) && sea_room(c, by, q) >= Math.max(6, all[0].men || 0))
    return plan_attack(c, by, to, { ...o, kind: 'landing' });
  const x = all.find((w) => w.way === o.way) || all[0],
    repeat = may_repeat(c, by, x),
    men = x.men || 0,
    base = own_near(c, by, q.p),
    train = you && men > 0 && !!base.pl && base.d > REACH,
    days = (x.time.total + x.time.march) / DAY, // and home again
    want = ((x.time.out + x.time.march) / DAY) * (x.food_k > 1 ? 1.25 : 1) + 0.5, // days of food for the whole of it
    bag = you && men ? Math.max(days_for(c, x.time.march, x.time.out - x.time.march), Math.min(want, bag_of(c))) : BAG, // what each man carries, bread.js
    carried = x.food_k > 1 && men && base.pl ? Math.round(men * Math.max(1.5, want - bag)) : train && want > bag ? Math.round(men * (want - bag)) : 0, // the rest comes by cart
    load = you ? x.go.map((g) => load_of(c, g, bag)).filter((r) => r.food > 0.5) : [],
    food = Math.round(you ? men * bag + carried : men * Math.min(BAG, days * 1.25)),
    needs = [],
    stay = you ? stays(c, x.go) : [],
    owner = q.owner,
    relief = kind === 'relief' || kind === 'fort',
    err = you ? (22 - 2 * skill(c)) / 100 + (S.sure ? 0 : 0.06) : (PLAN_ERR[c.level] ?? 0.18),
    from = c.places.get(x.go[0]?.place) || base.pl;
  // ---- what it needs. A row: {key, text, have, need, ok, eta, fix:{text, cmd, eta, cost}, soft}
  const put = (r) => needs.push({ eta: r.fix?.eta || 0, fix: null, ...r });
  put({
    key: 'men',
    text: men ? `Soldiers: ${men} go` : 'Soldiers',
    have: Math.round(x.pw),
    need: Math.round(x.need),
    miss: Math.max(0, Math.ceil((x.need - x.pw) / Math.max(0.5, men ? x.pw / men : 1))), // so many more men, not strength
    ok: men > 0 && x.pw >= x.need * 0.98,
    fix: you && x.pw < x.need * 0.98 ? more_men(c, from, x, o) : null,
  });
  // what the men of today are raised with is nearly gone: said before "Go", and it can be bought there
  const P = you && men ? powder_of(c) : null;
  if (P) {
    const w = P.buy;
    put({ key: 'powder', good: P.key, text: P.text, have: P.have, need: 0, ok: false, soft: true, fix: w ? { text: w.btn, cmd: w.cmd, eta: 0, gold: w.gold } : { text: 'Nobody sells it to you now', cmd: null, eta: 0 } });
  }
  if (you && count(x.engines)) {
    const wood = wood_of(x.engines),
      have = Math.floor(Math.max(0, ...c.mine().map((p) => (p.kind !== 'site' && !p.siege ? p.store.wood : 0)))),
      words = list(Object.keys(x.engines).map((k) => some(x.engines[k], { ladder: 'ladder', long_ladder: 'long ladder', ram: 'ram', thrower: 'stone thrower' }[k])));
    put({
      key: 'engines',
      text: `${cap(words)}: wood`,
      have,
      need: wood,
      ok: have >= wood,
      eta: x.time.make,
      fix: have >= wood ? null : more_wood(c, from, wood - have),
    });
  }
  if (you && F?.cause === 'walls' && x.way === 'storm' && !x.units.crew)
    put({ key: 'crew', text: 'Crew for stone throwers', have: 0, need: 4, ok: x.way !== F.way, fix: raise_fix(c, from, ['crew'], 4) });
  if (F && BEATS[F.cause] && S.pw > F.foe * 0.7) {
    const s = share_of(x.units, BEATS[F.cause]),
      want = Math.ceil(men * Math.max(0.21, (F.shares ?? 0) + 0.05)),
      have = Math.round(men * s);
    put({
      key: 'answer',
      text: cap(BEAT_WORD[F.cause]),
      have,
      need: want,
      ok: repeat.ok,
      fix:
        you && !repeat.ok
          ? raise_fix(
              c,
              from,
              { horse: ['pike', 'spear'], shot: ['rider', 'knight'], heavy: ['crossbow', 'pike'] }[F.cause],
              Math.max(1, want - have),
            )
          : null,
    });
  }
  if (you && men && !relief) {
    const at = base.pl || from,
      have = Math.max(0, Math.floor((at?.store.food || 0) - (at?.people || 0) * 1.2));
    put({
      key: 'food',
      text: `Food for ${some(Math.max(1, Math.round(bag)), 'day')}`,
      have,
      need: food,
      ok: have >= food,
      fix: have >= food ? null : { text: 'Send fewer men, or wait until more food is in', cmd: null, eta: 0 },
    });
  }
  if (carried)
    put({
      key: 'depot',
      text: `A food store outside ${q.name}: ${some(Math.ceil(carried / 60), 'cart')} from ${base.pl.name}`,
      have: 1,
      need: 1,
      ok: true,
    });
  if (you && !S.sure && !relief) {
    const cmd = { do: 'scout', target: q.id, ...(you ? null : { by }) },
      ask = c.preview(cmd),
      can = ask.ok,
      gold = ask.cost?.gold || ask.gold || 0;
    put({
      key: 'scout',
      text: S.lvl ? 'Nobody has looked closely' : `Nobody has looked yet${can ? `. Send a scout: ${gold ? `${gold} gold, ` : ''}1 minute` : ''}`,
      have: 0,
      need: 1,
      ok: false,
      soft: true,
      fix: can ? { text: 'Send scouts', cmd, eta: 60 } : { text: 'Bring a scout near', cmd: null, eta: 0 },
    });
  }
  // ---- what may go wrong, three at most
  const risks = [],
    war = war_of_plan(c, by, owner);
  if (war.word) risks.push({ key: 'word', text: `You break your word to ${c.who(owner)}` });
  else if (war.starts && !relief) risks.push({ key: 'war', text: `This starts a war with ${c.who(owner)}` });
  if (war.with.length) risks.push({ key: 'friends', text: `${list(war.with.map((id) => c.who(id)))} may help them` });
  const bare = stay.find((s) => !s.enough);
  if (bare) risks.push({ key: 'home', text: `${bare.name} keeps only ${some(bare.men, 'man').replace('mans', 'men')}` });
  if (train && carried) risks.push({ key: 'road', text: 'It is far from your land. They depend on carts' }); // else they carry enough: nothing goes wrong
  if (c.season === 3) risks.push({ key: 'winter', text: 'Snow makes them slow' });
  // rain spoils bows (battle.js: they reach less far); the hour and the sky of the day they arrive nobody knows yet
  if (you && x.way === 'storm' && c.season !== 3 && S.lvl > 1) {
    const his = share_of(Intel.intel_of(c, by, q.id).units, ['shot', 'pierce']),
      own = share_of(x.units, ['shot', 'pierce']);
    if (his > 0.25 && his > own + 0.1) risks.push({ key: 'sky', text: 'Rain on the day would spoil the aim of their archers, and help you' });
    else if (own > 0.25 && own > his + 0.1) risks.push({ key: 'sky', text: 'Rain or night when they arrive would spoil the aim of your archers' });
  }
  const help = owner && !relief ? help_near(c, by, q) : { men: 0 },
    held = you && men && !relief ? on_road(c, q, x) : null,
    late = held ? held.pw / Math.max(1, x.pw) : 0, // this share of the strength may never arrive
    within = Math.max(1, S.inside || S.pw || 0),
    storm_ = x.way === 'storm',
    down =
      (storm_ && help.men) || late
        ? r2(Math.max(0, x.win - (storm_ ? lower(clamp(x.win, 0.01, 0.99), within, (help.pw || 0) + within * (1 / Math.max(0.3, 1 - late) - 1)) : x.win * (1 - late))))
        : 0; // so much lower it may be when they come in time, or when those on the road do not get through
  if (you && x.meet) {
    const at = c.places.get(x.meet.place),
      L = dangers(c, q),
      by_ = x.go.map((g) => [g, past(g.p, [at.p], L, PAST.wide)]).filter(([, e]) => e),
      n = by_.reduce((n, [g]) => n + g.men, 0);
    if (n) risks.unshift({ key: 'past', text: `${n_many(n, 'man goes', 'men go')} past ${by_[0][1].name}, an enemy castle, on the way to ${at.name}. They may be caught there` });
  }
  if (help.men) risks.unshift({ key: 'relief', text: `${help.men} more of theirs ${help.men > 1 ? 'are' : 'is'} ${there_in({ march: help.secs })} away and may come to help` });
  if (held)
    risks.unshift({
      key: 'road_foe',
      text: `On the road: ${c.lords.has(held.who) ? `men of ${c.who(held.who)}` : ['robbers', 'rebels'].includes(held.who) ? held.who : 'an army'}, about ${around(held.men)}, may stop ${n_many(held.mine, 'man', 'men')} of yours. ${x.go.length > held.n ? `Leave out ${held.name}${held.n > 1 ? ' and the other small groups' : ''}, or wait` : 'Send more together, or wait'} until they are gone`,
    });
  // a storm on a great garrison, when hunger would do it with less blood: said beforehand, with the reason
  const ring = you && x.way === 'storm' && all.find((w) => w.way === 'starve' && !w.blocked && w.pw >= w.need * 0.98 && fine(w));
  if (ring && ring.win >= x.win + 0.15) {
    const guns = S.lvl > 1 ? shooters_in(Intel.intel_of(c, by, q.id).units) : [];
    risks.unshift({
      key: 'ring',
      text: `Better surround it: about ${clamp(Math.round(ring.win * 10), 1, 9)} in 10, not ${clamp(Math.round(x.win * 10), 0, 9)}${guns.length ? `. Their ${list(guns.map(plural))} shoot down whoever storms` : ''}`,
    });
  }
  if (calls?.pw && calls.pw >= x.pw * RING.least && x.way === 'starve')
    risks.unshift({
      key: 'ring_help',
      text: `They will call for help: ${list([...(calls.own ? ['their own field army'] : []), ...calls.friends.map((o) => `men of ${c.who(o)}`)])}, together about as strong as ${around(Math.max(1, Math.round((men * calls.pw) / Math.max(1, x.pw))))} of these men, may come to break your ring`,
    });
  // what is left between Go and the wall, in one line; the chance on this page has it in it already
  if (x.way_there && (x.way_there.share < 0.95 || x.way_there.band < 0.75 || x.way_there.abroad > 60)) {
    const W = x.way_there;
    risks.unshift({
      key: 'way',
      text: `The road: ${min_of(x.time.march)}${W.abroad > 45 ? `, ${W.abroad > x.road * 0.6 ? 'most' : 'part'} of it through the land of others` : ''}. ${W.band < 0.75 ? `So few are easily caught by the ${W.kings > 1 ? `${W.kings} kings` : 'king'} at war with you` : `You are at war with ${n_many(W.kings, 'king')}`}. ${W.share > 0.94 ? 'Nearly all' : `About ${clamp(Math.round(W.share * 10), 1, 9)} of 10 men`} get there`,
    });
  }
  const three = risks.slice(0, 3),
    word = risks.find((r) => r.key === 'word');
  if (word && !three.includes(word)) three[2] = word; // a broken word is always said
  // ---- and is it possible at all
  const gone = kind !== 'fort' && kind !== 'relief' && owner === by ? `${q.name} is already ${you ? 'yours' : 'theirs'}.` : '',
    able = OPKINDS[kind].stages.every((s) => STAGE[s]),
    wait = gone
      ? gone
      : !able
        ? 'We cannot do that yet.'
        : !men
          ? 'No field soldiers are free. Raise more, or give fewer to the guard.'
          : x.blocked
            ? kind === 'landing'
              ? `It takes ships with room for ${n_many(men, 'man', 'men')} in a harbor of yours.`
              : `Water or walls bar the way to ${q.name}.`
            : !repeat.ok
              ? repeat.why
              : !you && c.full && S.lvl < 1 && !relief
                ? 'Nobody has looked there yet.'
                : lacking(needs),
    odds = { ...(x.way_there && { wall: r2(x.way_there.wall), there: r2(x.way_there.there), share: r2(x.way_there.share) }), down, lo: r2(clamp(x.win - err - down, 0.01, 0.99)), mid: r2(x.win), hi: r2(clamp(x.win + err, 0.01, 0.99)) },
    ready = Math.max(x.time.ready, ...needs.filter((n) => !n.ok && !n.soft).map((n) => n.eta + x.time.ready));
  const out = you && men ? takes_of(c, needs, x, load, carried, base.pl) : null;
  return {
    to,
    by,
    name: q.name,
    kind,
    way: x.way,
    ways: all.map((w) => ({
      way: w.way,
      text: WAYS[w.way],
      odds: r2(w.win),
      days: w.days,
      loss: w.loss,
      ok: !w.blocked && w.pw >= w.need * 0.98 && fine(w),
    })),
    needs,
    go: x.go.map((g, i) => ({
      key: g.key,
      army: g.army,
      name: g.name,
      place: g.place,
      from: c.places.get(g.place)?.name || '',
      units: g.units,
      men: g.men,
      pw: r2(g.pw),
      hero: g.hero,
      eta: x.etas?.[i] ?? x.time.march,
    })),
    now: you && men ? now_words(x, needs, stay, carried) : null,
    takes: out, // what leaves the stores when you say Go, and what stays: {food, wood, gold, left, days, short, text}
    free: (x.L || L).map((g) => ({
      ...(g.busy && { busy: g.busy }),
      key: g.key,
      army: g.army,
      name: g.name,
      place: g.place,
      units: g.units,
      men: g.men,
      pw: r2(g.pw),
      hero: g.hero,
    })),
    areas: you ? areas_of(c, q, x, x.L || L) : [],
    meet: x.meet || null, // many groups: where they come together first, and when the last is there
    stay,
    supply: { food, bag: r2(bag), per_day: men, carried, carts: Math.ceil(carried / 60), depot: carried ? base.pl?.id || '' : '', days: r2(days) },
    time: {
      ...x.time,
      ready,
      total: ready + x.time.march + x.time.camp,
      least: Math.max(1, ready + x.time.march + x.time.camp + (x.time.fight?.[0] || 0)),
      most: ready + x.time.march + x.time.camp + (x.time.fight?.[1] || 0),
    },
    odds,
    loss: x.loss,
    why: x.why,
    risks: three,
    war,
    repeat: { ok: repeat.ok, need: repeat.need, why: repeat.why },
    can: !gone && able && men > 0 && !x.blocked,
    ok: !wait,
    wait,
    seen: { pw: r2(S0.pw), inside: r2(S0.inside), lvl: S0.lvl, men: S0.men, ...(S0.folk && { folk: S0.folk }) },
    due: due && { pw: r2(S.pw), men: S.men, lo: due.lo, hi: due.hi }, // so many may stand there when they come
    road: held, // who of yours may be stopped on the way: {who, men, mine, pw, n, name}
    more: due?.more || null,
    pw: r2(x.pw),
    need: r2(x.need),
    foe: r2(S.pw),
    wall: r2(wall),
    units: x.units,
    engines: x.engines,
    hero: x.hero,
    light: x.light,
    food_k: x.food_k,
    strategy: x.strategy,
    blocked: !!x.blocked,
    bold: !!o.bold,
    armies: o.armies || null,
    text:
      gone || !men
        ? ''
        : `${WAYS[x.way]}: ${list(x.go.map((g) => g.name))}, ${n_many(men, 'man', 'men')}, about ${Math.max(1, Math.round((x.time.ready + x.time.march) / 60))} min until they are there.`,
  };
}
// The food these men load before they set out: soldiers from a place their whole bag, an army what its bag lacks while it stands near a place of yours
function load_of(c, g, bag) {
  const a = g.army && c.armies.get(g.army);
  if (!a) {
    const pl = c.places.get(g.place);
    return { pl, men: g.men, food: pl ? pack_of(c, pl, g.men, bag) : 0 };
  }
  const near = own_near(c, 'you', a.p),
    lack = Math.min(bag, bag_of(c)) - Math.max(0, a.food);
  return { pl: near.pl, men: 0, food: near.pl && near.d < 34 && lack > 0.5 ? lack * 0.35 * g.men : 0 };
}
// Many small groups: beyond the nearest few they are one line for each side they come from.
// [{side, keys, men, on: how many groups of it go, eta: when the last of them is there}]. The nearest three and every army in the field keep their own line.
const SIDES = ['east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north', 'northeast'];
function areas_of(c, q, x, L) {
  const far = L.filter((g, i) => i > 2 && !g.army && !g.busy);
  if (L.length < 7 || far.length < 4) return [];
  const at = c.places.get(x.meet?.place)?.p || q.p,
    go = new Map(x.go.map((g, i) => [g.key, { men: g.men, eta: x.etas[i] }])),
    k = x.go.reduce((n, g, i) => Math.max(n, x.etas[i] / Math.max(20, dist(g.p, at))), 0), // who does not go yet: as fast as those who do
    M = new Map();
  for (const g of far) {
    const side = SIDES[((Math.round(Math.atan2(g.p.y - q.p.y, g.p.x - q.p.x) / (Math.PI / 4)) % 8) + 8) % 8],
      G = go.get(g.key),
      a = M.get(side) || M.set(side, { side, keys: [], men: 0, on: 0, eta: 0 }).get(side);
    a.keys.push(g.key);
    a.men += G?.men ?? g.men;
    a.on += G ? 1 : 0;
    a.eta = Math.max(a.eta, G?.eta ?? Math.round(dist(g.p, at) * k));
  }
  return [...M.values()].sort((a, b) => a.eta - b.eta);
}
// What an attack takes from home the moment you say Go: food, wood for the engines, the price of soldiers who are raised for it
function takes_of(c, needs, x, load, carried, base) {
  const r = needs.find((n) => n.key === 'men' && !n.ok)?.fix,
    price = r?.cmd?.do === 'raise' && r.cost ? r.cost : {},
    k = r?.all / (r?.cmd?.n || 1) || 1,
    more = count(x.engines) ? { wood: wood_of(x.engines) } : {};
  for (const g in price) more[g] = (more[g] || 0) + (g === 'gold' ? r.gold : price[g] * k);
  return takes(c, [...load, ...(carried && base ? [{ pl: base, men: 0, food: Math.ceil(carried / LOAD) * LOAD }] : [])], more, base);
}
// Who marches at once, and what comes after them or stays away: {men, more: {place, kind, n, got, eta} | null, text: [lines]}
const min_of = (s) => (s < 50 ? `${Math.max(5, Math.round(s / 5) * 5)} s` : `${Math.max(1, Math.round(s / 60))} min`);
// Until the last group is at the meeting place. Measured in ten marches of long games: a quiet road takes the time that was planned, fights on the way
// made it 1.2 to 1.6 times as long, so both are told
const late_word = (s) => (s < 120 ? min_of(s) : `${min_of(s)}, ${min_of(s * 1.5)} if somebody stops them on the road`);
const engine_words = (e) => list(Object.keys(e).map((k) => some(e[k], { ladder: 'ladder', long_ladder: 'long ladder', ram: 'ram', thrower: 'stone thrower' }[k] || k)));
const FOLLOW = new Set(['take', 'siege']); // where those before the walls can wait for more
function now_words(x, needs, stay, carried) {
  const by = Object.fromEntries(needs.map((n) => [n.key, n])),
    T = [],
    home = stay.reduce((n, s) => n + s.men, 0),
    f = by.men && !by.men.ok && FOLLOW.has(x.kind) ? by.men.fix : null,
    more = !f
      ? null
      : f.cmd?.do === 'raise'
        ? { place: f.cmd.place, kind: f.cmd.kind, n: f.all, got: 0, eta: f.eta }
        : f.on
          ? { ...f.on, got: f.on.n, eta: f.eta }
          : null;
  T.push(
    more
      ? `${x.men} march now, ${more.n} more follow in about ${min_of(more.eta)}.`
      : by.men?.ok
        ? x.meet
          ? `${n_many(x.men, 'man', 'men')} from ${x.go.length} places meet at ${x.meet.name}, the last in about ${late_word(x.meet.t)}. Then they march on together.`
          : `${n_many(x.men, 'man', 'men')} march at once.`
        : `Only ${x.men} march${home > 0 ? `, ${home} stay at home on guard` : ''}. Your captains want about ${by.men?.miss} more.`,
  );
  if (by.engines) {
    const w = cap(engine_words(x.engines)),
      over = x.time.make - x.time.march;
    T.push(
      by.engines.ok
        ? x.kind === 'landing'
          ? `Ships carry no machines. They build ${engine_words(x.engines)} on the beach, about ${min_of(x.time.make)}.`
          : `${w}: built on the way${over > 20 ? `, and ${min_of(over)} more before the walls` : ''}.`
        : `${w}: ${by.engines.need - by.engines.have} wood is missing${by.engines.fix?.eta && by.engines.fix.eta < x.time.march + WOOD_WAIT ? `, about ${min_of(by.engines.fix.eta)}. They wait for it before the walls` : '. Without it they come home again'}.`,
    );
  }
  if (carried) T.push(`${some(Math.ceil(carried / 60), 'cart')} with food ${carried > 60 ? 'follow' : 'follows'}.`);
  if (by.food && !by.food.ok) T.push('Food is short: they take what is there.');
  return { men: x.men, more, text: T };
}
const lacking = (needs) => {
  const n = needs.find((r) => !r.ok && !r.soft);
  if (!n) return '';
  if (n.key === 'men' && n.miss) {
    const f = n.fix;
    return (
      `Your captains want about ${some(f?.all && !f.short ? f.all : n.miss, 'more soldier')}.` +
      (f?.all
        ? ` ${f.short ? cap(f.short) + '. ' : ''}${n_many(f.all, 'worker')} of ${f.place} become${f.all === 1 ? 's a soldier' : ' soldiers'}, for ${f.gold} gold.`
        : f?.text && !f.on
          ? ` ${f.text}`
          : '')
    );
  }
  const what =
    {
      men: 'Not enough soldiers',
      engines: 'Not enough wood for ladders and rams',
      food: 'Not enough food for the road',
      crew: 'No crew for stone throwers',
    }[n.key] || `Not enough ${n.text.toLowerCase()}`;
  return `${what}: ${n.have} of ${n.need}.`;
};
function war_of_plan(c, by, owner) {
  if (!owner || owner === by || !king(c, owner === 'you' ? by : owner) || at_war(c, by, owner))
    return { starts: false, with: [], faith: 0, word: false };
  const r = rel(c, by, owner),
    on = (t) => (t || 0) > c.t,
    word = on(r.truce) || on(r.pact?.ally) || on(r.pact?.defend),
    faith = on(r.pact?.ally) || on(r.pact?.defend) ? -35 : on(r.truce) ? -25 : Wars.war_reason && !Wars.war_reason(c, by, owner) ? -10 : 0;
  return { starts: true, with: allies(c, owner).filter((id) => id !== by && id !== 'you'), faith, word };
}
// The strongest army of his that he who plans has seen near.
// Armies of his that you can see and that are near enough to come into the storm: { men, pw, secs of the nearest }
const HELP = { secs: 300, bite: 2 }; // a storm of a castle lasts 150 to 620 s; bite: how much twice the men weigh in the chance
// An army you can see, stronger than a group of yours and near the way that group goes (to the meeting place, or to the end): it may never arrive.
// {who, men: his, mine, pw: of yours, n: groups, name: the first of them}, the strongest of them named
const ROAD = { near: 40, far: 420 };
const around = (n) => (n < 20 ? n : n < 100 ? Math.round(n / 5) * 5 : Math.round(n / 10) * 10);
function on_road(c, q, x) {
  const to = c.places.get(x.meet?.place)?.p || q.p,
    foes = [];
  for (const b of c.armies.values()) if (b.seen && !b.sea && !b.fight && c.hostile(b.owner, 'you') && !beside(c.land, q, b.p)) foes.push([b, pw_of(c, b)]);
  let out = null,
    top = 0;
  if (!foes.length) return null;
  for (const g of x.go) {
    let hit = null;
    for (const f of foes) {
      const l = dist(g.p, to) ** 2 || 1,
        t = clamp(((f[0].p.x - g.p.x) * (to.x - g.p.x) + (f[0].p.y - g.p.y) * (to.y - g.p.y)) / l, 0, 1),
        at = { x: g.p.x + (to.x - g.p.x) * t, y: g.p.y + (to.y - g.p.y) * t };
      if (f[1] > g.pw && dist(f[0].p, at) < ROAD.near && dist(g.p, f[0].p) < ROAD.far && (!hit || f[1] > hit[1])) hit = f;
    }
    if (!hit) continue;
    out ||= { who: '', men: 0, mine: 0, pw: 0, n: 0, name: g.name };
    out.mine += g.men;
    out.pw = r2(out.pw + g.pw);
    out.n++;
    if (hit[1] > top) (top = hit[1]), (out.who = hit[0].owner), (out.men = count(hit[0].units));
  }
  return out;
}
export function help_near(c, by, q) {
  const out = { men: 0, pw: 0, secs: 0 };
  if (!q.owner) return out;
  for (const a of c.armies.values()) {
    if (a.owner !== q.owner || a.fight || a.sea || !(by === 'you' ? a.seen : sees(c, by, a.p)) || beside(c.land, q, a.p)) continue;
    const secs = dist(a.p, q.p) / speed_with(c, a.units, a.engines);
    if (secs > HELP.secs) continue;
    out.men += count(a.units);
    out.pw += pw_of(c, a);
    out.secs = out.secs ? Math.min(out.secs, secs) : secs;
  }
  return out;
}
const lower = (win, inside, more) => 1 / (1 + ((1 - win) / win) * ((inside + more) / Math.max(1, inside)) ** HELP.bite);
function stays(c, go) {
  const P = split(c),
    out = [];
  for (const g of go) {
    const pl = !g.army && c.places.get(g.place);
    if (!pl) continue;
    const men = count(pl.garrison) - go.reduce((n, x) => n + (!x.army && x.place === g.place ? x.men : 0), 0),
      want = P.guards.get(pl.id)?.want || 0;
    if (!out.some((s) => s.place === pl.id))
      out.push({ place: pl.id, name: pl.name, men, enough: men >= Math.min(want, P.guards.get(pl.id)?.min ?? want) });
  }
  return out;
}

// ---------------------------------------------------------------- how to get what is missing
const in_training = (c) => {
  const u = {};
  let t = 0;
  for (const pl of c.mine()) {
    let s = 0;
    for (const j of pl.queue || []) {
      u[j.kind] = (u[j.kind] || 0) + j.n;
      s += (j.n - 1) * (Defs.CITY.raise_time[j.kind] || 8) + (j.t || 0);
    }
    t = Math.max(t, s);
  }
  return { units: u, t };
};
// the largest group that is trained there already: it can follow
function on_of(c, pl, kinds = null) {
  const L = (pl?.queue || []).filter((j) => !kinds || kinds.includes(j.kind)).sort((a, b) => b.n - a.n)[0];
  return L ? { place: pl.id, kind: L.kind, n: L.n } : null;
}
// How many of a place an attack may call up at most: a quarter of its people, never so many that the fields stand empty or the food runs out
const SHARE = 0.25,
  PURSE = 0.75, // and never more than this part of its gold
  FIELDS = ['farm', 'pasture', 'hunter', 'fisher', 'orchard', 'dairy'];
function spare(c, pl, had = 0) {
  const stay = pl.kind === 'village' ? 24 : 15, // as in the order itself (campaign.js raise)
    flow = pl.flow?.food || 0,
    fed = (n) => {
      const w = leave_work(c, pl, n, FIELDS),
        after = flow + w.food - n * Defs.CITY.eats;
      return (w.hands[1] > 0 || !w.hands[0]) && (after >= 0 || w.food >= 0 || pl.store.food / -after > 10);
    };
  let n = Math.min(Math.floor((pl.people + had) * SHARE) - had, Math.floor(pl.people) - stay);
  if (n < 1) return { n: 0, why: `${pl.name} has ${Math.floor(pl.people)} people and needs them all to live` };
  const most = n;
  while (n > 0 && !fed(n)) n = Math.floor(n * 0.75);
  return { n, why: n < most ? `the fields of ${pl.name} need the others` : `${pl.name} can spare ${n === 1 ? 'nobody else' : `only ${n} of its ${Math.floor(pl.people)} people`}` };
}
function raise_fix(c, pl, kinds, n, had = null) {
  if (!pl) return null;
  const Q = in_training(c),
    on = kinds.reduce((m, k) => m + (Q.units[k] || 0), 0);
  if (on >= n) return { text: `${on} more in training`, cmd: null, eta: Math.round(Q.t), on: on_of(c, pl, kinds) };
  let why = '';
  // a village without a barracks trains nobody: then the capital does it
  const S = c.places.get(seat_id(c, 'you')),
    at = pl.kind === 'village' && !stands(c, pl).n.barracks && S?.owner === 'you' && S !== pl ? [S, pl] : S?.owner === 'you' && S !== pl ? [pl, S] : [pl];
  for (const q of at) {
    const S = spare(c, q, had?.[q.id]);
    if (!S.n) {
      why ||= S.why + '.';
      continue;
    }
    for (const kind of kinds) {
      // the most that beds, stores and gold allow today: every one of them can be called up the moment you say Go
      const want = Math.min(n - on, S.n),
        ask = (k) => {
          const r = c.preview({ do: 'raise', place: q.id, kind, n: k }),
            gold = r.cost?.gold || 0;
          return !r.ok ? r : gold > (q.store.gold || 0) * PURSE ? { ok: false, why: `${q.name} has gold for few soldiers only.` } : r;
        };
      let all = want,
        r = ask(all),
        no = '';
      if (!r.ok) {
        no = r.why;
        let lo = 0,
          hi = want;
        while (hi - lo > 1) {
          const k = (lo + hi) >> 1;
          if (ask(k).ok) lo = k;
          else hi = k;
        }
        all = lo;
        if (all) r = ask(all);
      }
      if (all)
        return {
          text: `Raise ${all} more in ${q.name}`,
          cmd: { do: 'raise', place: q.id, kind, n: all },
          all,
          short: all < n - on ? (no || S.why).replace(/\.$/, '') : '', // why not all that are wanted
          eta: Math.round(Q.t + all * (Defs.CITY.raise_time[kind] || 8)),
          cost: r.cost,
          gold: Math.ceil(r.cost?.gold || 0),
          place: q.name,
          left: Math.floor(q.people) - all, // so many people stay there, and so much gold
          keep: Math.floor((q.store.gold || 0) * (1 - PURSE)),
        };
      why ||= no;
    }
  }
  return { text: why, cmd: null, eta: 0 };
}
function more_men(c, pl, x, o) {
  const L = lacks(x.units, count(x.units) + 1, 'field'),
    old = { bow: 'archer', pole: 'spear', sword: 'swords', crew: 'crew' }[L?.kind] || 'spear',
    // nobody learns the kinds of old times any more: then those of today who do the same
    today = (k) => (is_old(c, 'you', k) ? pick_kind(c, 'you', k === 'archer' ? 'shot' : 'line') || k : k),
    first = old === 'crew' ? old : today(old),
    n = Math.ceil((x.need - x.pw) / POWER[first] - 1e-6), // all of them go: the guard is left as it is
    Q = in_training(c),
    on = count(Q.units);
  if (on >= n) return { text: `${on} more in training`, cmd: null, eta: Math.round(Q.t), on: on_of(c, pl) };
  return raise_fix(c, pl, [first, today('spear'), today('archer')], n, o.had) || { text: '', cmd: null, eta: 0 };
}
// Idle hands only: nobody is taken from a field or a workshop.
function more_wood(c, pl, n) {
  const j = pl?.jobs?.find((x) => x.id === 'woodcutter'),
    m = j ? Math.min(Math.floor(pl.idle || 0), j.max - j.n, 6) : 0,
    T = Defs.CITY.trade.woodcutter,
    now = Math.max(0, pl?.flow?.wood || 0),
    eta = (k) => Math.round((n / Math.max(1, now + (k * T.day) / T.jobs)) * DAY);
  if (m > 0) return { text: `${m} idle workers can cut wood`, cmd: { do: 'jobs', place: pl.id, trade: 'woodcutter', n: m }, eta: eta(m) };
  return { text: now > 1 ? 'Wait for more wood' : 'Build a woodcutter, or buy wood', cmd: null, eta: now > 1 ? eta(0) : 0 };
}

// ---------------------------------------------------------------- what an attack may take
// plan.moves: every worker, soldier in training and cart of food it asks for: [{do:'raise', place, kind, n}, {do:'jobs', place, trade, n},
// {do:'cart', from, to, n}]. What stood in the plan you saw when you said Go is op.moves. Nothing else is touched in its name (gate.js asks may_move).
function moves_of(P) {
  const L = [];
  for (const r of P.needs) {
    const f = r.fix,
      x = !r.ok && !r.soft && f?.cmd;
    if (x?.do === 'raise') L.push({ do: 'raise', place: x.place, kind: x.kind, n: f.all, gold: f.gold, left: f.left, keep: f.keep });
    if (x?.do === 'jobs') L.push({ do: 'jobs', place: x.place, trade: x.trade, n: x.n });
  }
  if (P.supply.carts) L.push({ do: 'cart', from: P.supply.depot, to: P.to, n: P.supply.carts * LOAD });
  return L;
}
const LISTED = new Set(['raise', 'jobs', 'gear', 'refit', 'cart']);
const row_of = (op, cmd) =>
  op.moves?.find(
    (m) =>
      m.do === cmd.do &&
      (m.do === 'cart'
        ? m.from === cmd.from && m.to === cmd.to
        : m.place === cmd.place && (m.do === 'raise' ? m.kind === cmd.kind : m.trade === cmd.trade)),
  );
function n_of(cmd) {
  if (cmd.do !== 'cart') return cmd.n;
  return Object.keys(cmd.goods || {}).join() === 'food' ? cmd.goods.food : NaN;
}
// Only the same place, the same trade or kind, and never more than was listed. Below nothing: only borrowed hands that go back.
export function may_move(op, cmd) {
  if (!LISTED.has(cmd.do)) return true;
  const m = row_of(op, cmd),
    n = n_of(cmd),
    used = m?.used || 0;
  if (!m || !Number.isInteger(n) || !n) return false;
  return n > 0 ? used + n <= m.n : cmd.do === 'jobs' && -n <= used;
}
export function has_moved(c, cmd) {
  const op = cmd.op && LISTED.has(cmd.do) && c.ops?.find((o) => o.id === cmd.op),
    m = op && row_of(op, cmd);
  if (m) m.used = (m.used || 0) + n_of(cmd);
}

// ---------------------------------------------------------------- an attack begins
// yours build on the way and what is left of it before the walls, so that they march when you say Go
const stages_of = (kind, by) => {
  const L = OPKINDS[kind].stages;
  return by === 'you' && L.includes('make') && L.includes('march') ? L.filter((s) => s !== 'make').flatMap((s) => (s === 'march' ? ['march', 'make'] : [s])) : L;
};
function begin(c, by, P, cmd, moves) {
  const op = {
    id: c.next++,
    by,
    hand: by === 'you' && cmd.hand === 'council' && !cmd.prop ? 'council' : '',
    kind: P.kind,
    to: P.to,
    way: P.way,
    war: 0,
    stage: '',
    stages: stages_of(P.kind, by).map((id) => ({ id, text: id === 'choose' ? `${c.places.get(P.to)?.name || 'The attack'}: your men wait for your word` : WORDS[id], state: 'todo', t0: 0, eta: 0 })),
    armies: [],
    base: {}, // army: the place it came from
    units: { ...P.units },
    engines: { ...P.engines },
    ships: [],
    depot: P.supply.depot,
    ...(P.meet && { hall: P.meet.place }),
    moves: moves.map((m) => ({ ...m, used: 0 })), // what it may take, and what it took
    deal: { foe: P.foe }, // how strong they were when you said Go
    carts: 0, // still to be sent
    train: [], // on the road
    store: { food: 0, good: 0.5 }, // in the camp
    need: { pw: P.need, food: P.supply.food, gold: 0, days: P.supply.days, goods: {} },
    odds: P.odds,
    loss: P.loss,
    why: P.why,
    risks: P.risks,
    pw: P.pw,
    wall: P.wall,
    seen: P.seen,
    due: P.due || null,
    time: { ...P.time },
    ask: {
      way: P.way,
      kind: P.kind,
      bold: P.bold,
      armies: P.armies,
      start: cmd.start === 'now' || by !== 'you' ? 'now' : 'ready',
      ...(by !== 'you' && { reason: cmd.reason, small: cmd.small }),
    }, // the size is worked out again when they set out
    light: !!P.light,
    t: c.t,
    t_pc: pc(c),
    at: c.t,
    until: 0,
    till_pc: 0,
    asked: 0,
    hold: 0,
    hands: [],
    signs: [],
    trouble: null,
    had: [],
    battle: by === 'you' && cmd.battle?.put && cmd.battle.strat ? plan_open(c, { ...P, by, battle: structuredClone(cmd.battle) }) : null, // the plan of the planning page
    mode: cmd.mode || 'leave',
    hit: null,
    result: null,
  };
  op.carts = carts_of(op, P);
  c.ops.push(op);
  enter(c, op, 0);
  if (mine(op))
    log(
      c,
      op.hand ? 'war' : 'you',
      `${op.hand ? 'Began' : 'You ordered'} ${OPKINDS[op.kind].name.toLowerCase()}: ${c.places.get(op.to).name}`,
      null,
      op.to,
    );
  if (mine(op))
    set_out(c, op); // at once, so that they walk when you have pressed Go
  else op.at = -1; // a king's is the next one ops_step takes, at most two seconds on: planning twice in one step was too long
  return op;
}
// turn after turn until they are on the road or something is missing
function set_out(c, op) {
  for (let i = 0; i < 4 && alive(op) && !op.gone; i++) {
    const was = op.stage;
    turn(c, op);
    if (op.stage === was) break;
  }
}
// What they wait for, in words, until when, and whether they could go on without it. Longer than a minute: you are told once.
function wait_for(c, op, key, text, till = 0, can = true, why = '') {
  op.wait = { key, text, till: Math.round(till), can, why };
  now_of(op).text = text;
  if (till) now_of(op).eta = till;
  if (till - c.t > 60 && !(op.told ||= []).includes(key)) {
    op.told.push(key);
    say(c, op, `${c.places.get(op.to).name}: ${text}, about ${min_of(till - c.t)}.${can ? ' Press the attack to send them on now.' : ''}`);
  }
  return false;
}
const at_stage = (op) => op.stages.findIndex((s) => s.id === op.stage);
export function enter(c, op, i) {
  const S = op.stages[i],
    was = op.stages[at_stage(op)];
  if (was) was.state = 'done';
  op.stage = S.id;
  op.again = 0; // counted for this stage only
  if (mine(op)) op.wait = null; // what they waited for is over
  S.state = 'now';
  S.t0 = c.t;
  const T = op.time;
  S.eta =
    c.t + ({ gather: T.ready, make: mine(op) ? Math.max(5, (T.make ?? T.ready) - T.march) : T.ready, march: T.march, fight: T.camp }[S.id] || 20);
}
const now_of = (op) => op.stages[at_stage(op)];
const men_out = (c, op) => op.armies.map((id) => c.armies.get(id)).filter(Boolean);
const force = (c, op) => men_out(c, op).reduce((n, a) => n + pw_of(c, a), 0);
const lead_of = (c, op) =>
  men_out(c, op).sort((a, b) => (b.id === op.smith) - (a.id === op.smith) || count(b.units) - count(a.units) || a.id - b.id)[0] || null;
const say = (c, op, text, kind = '', w = 1, e = 'council') => mine(op) && c.tell(e, text, c.places.get(op.to).p, kind, w);
// Every order of an attack goes through here.
function order(c, op, cmd) {
  if (!mine(op)) return c.do({ ...cmd, by: op.by });
  if (op.hand && mode_of(c, 'war') === 'me') {
    // you took the war back while his attack was under way: it goes on, as yours. Before, each of its orders was refused and they stood for ever
    op.hand = '';
    say(c, op, `The attack on ${c.places.get(op.to).name} is yours now. It goes on as planned.`);
  }
  const r = c.do({ ...cmd, op: op.id, hand: 'council', ...(cmd.do === 'jobs' ? {} : { job: 'war' }) });
  if (['march', 'raid', 'surround', 'storm'].includes(cmd.do)) {
    // an order that is refused is never silent: the attack says why, tries again and is over after a minute (turn)
    if (r.ok) op.refused = 0;
    else {
      if (!op.refused) say(c, op, `${c.places.get(op.to).name}: your men cannot go on. ${r.why}`);
      op.refused ||= c.t;
      op.wait = { key: 'no', text: `They cannot go on: ${r.why}`, till: Math.round(op.refused + 60), can: false, why: 'If nothing changes they come home.' };
      now_of(op).text = op.wait.text;
    }
  }
  return r;
}
// Who is still there; those that went home by themselves count as they were last seen.
const men_now = (c, op) => (op.armies.length ? men_out(c, op).reduce((n, a) => n + count(a.units), 0) : (op.men ?? 0));
function finish(c, op, won, cause = '', text = '', gone = 0) {
  if (mine(op)) {
    // borrowed hands go back first, while its orders still count
    for (const x of op.hands) {
      const pl = c.places.get(x.place),
        j = pl?.owner === 'you' && pl.jobs?.find((y) => y.id === x.trade);
      if (j) order(c, op, { do: 'jobs', place: x.place, trade: x.trade, n: -Math.min(x.n, j.n) });
    }
    op.hands = [];
  }
  const S = now_of(op);
  if (S) S.state = won ? 'done' : 'fail';
  const end = {
    won,
    cause,
    lost: Math.max(0, count(op.units) - men_now(c, op) - (won && c.places.get(op.to).owner === op.by ? count(c.places.get(op.to).garrison) : 0)),
    t: Math.round(c.t),
  };
  if (!won && CAUSES.includes(cause)) remember(c, op, cause);
  if (mine(op)) for (const a of men_out(c, op)) delete a.yard;
  // A place just won with too few guards: your men wait there for your word, on the card of the place
  const q = c.places.get(op.to),
    lack = won && mine(op) && !op.hand && q.owner === 'you' && op.kind !== 'fort' ? Math.round(guard_need(c, q).want || 0) - count(q.garrison) : 0,
    near = lack > 0 ? men_out(c, op).filter((a) => !a.fight && dist(a.p, q.p) < (q.rim || 13) + 20 && count(a.units) > 1) : [];
  if (near.length) {
    text = `${text ? text + ' ' : ''}${count(q.garrison) + lack} are needed to hold ${q.name}, and ${count(q.garrison)} stay. Your men wait there: click ${q.name} to leave more.`;
    for (const a of near) if (a.order) a.order.why = `They wait at ${q.name}: it needs ${lack} more guards. Leave some there, or send them home.`;
  }
  // the others go home: said with their number, and the note leads to them, so that you can send them elsewhere
  const off = men_out(c, op).filter((a) => !a.fight && a.order?.do !== 'home' && op.kind !== 'fort' && !near.includes(a)),
    n = off.reduce((s, a) => s + count(a.units), 0);
  if (gone && !near.length) text += off.length ? ` ${n_many(n, 'man goes', 'men go')} home now. Click here to send them elsewhere.` : ' All of them stay there as guards.';
  for (const a of off) send_home(c, op, a);
  for (const id of op.train) {
    const k = c.carts.get(id);
    if (k) turn_cart(c, op, k);
  }
  op.train = [];
  if (mine(op) && !won && !cause) fresh_of(c, op, end);
  op.result = end; // only now: the way home is still an order of this attack
  const h = op.depot && c.places.get(op.depot);
  if (mine(op) && h?.owner === 'you' && op.store.food > 0) h.store.food += op.store.food; // what was not eaten comes back
  op.store.food = 0;
  if (mine(op)) {
    delete c.council.need?.[op.id];
    if (text) {
      if (gone && off.length && !near.length) c.tell('council', text, q.p, 'good', 2, 'army:' + off[0].id);
      else say(c, op, text, won ? 'good' : cause ? 'bad' : '', won || !cause ? 1 : 2);
      if (op.hand) log(c, 'war', text, null, op.to);
    }
  }
  op.trouble = null;
  const over = c.ops.filter((o) => o.result);
  for (let i = 0; i < over.length - KEEP; i++) c.ops.splice(c.ops.indexOf(over[i]), 1);
  return false;
}
// Called off: those who were raised for it. You are asked in the same place: keep them, or send them back to work
function fresh_of(c, op, end) {
  const men = [];
  for (const m of raised(op)) {
    const pl = c.places.get(m.place),
      n = Math.min(m.used || 0, pl?.owner === 'you' ? in_queue(c, m) + (pl.garrison[m.kind] || 0) + men_out(c, op).reduce((k, a) => k + (a.units[m.kind] || 0), 0) : 0);
    if (n > 0) men.push({ place: m.place, kind: m.kind, n, gold: op.gone ? 0 : (m.paid || 0) / m.used }); // who never left gives his pay back
  }
  if (!men.length) return;
  end.fresh = {
    men,
    n: men.reduce((k, m) => k + m.n, 0),
    gold: Math.floor(men.reduce((k, m) => k + m.n * m.gold, 0) + 1e-6),
    day: Math.round(men.reduce((k, m) => k + pay_more(c, m.kind, m.n), 0)),
  };
}
// At once those at home, the others as soon as they are back
function to_work(c, op) {
  const F = op.result.fresh;
  for (const m of F.men) {
    const pl = c.places.get(m.place);
    if (pl?.owner !== 'you') continue;
    let n = 0;
    for (let i = pl.queue.length - 1; i >= 0 && m.n > 0; i--) {
      const j = pl.queue[i],
        k = j.kind === m.kind ? Math.min(j.n, m.n) : 0;
      if (!k) continue;
      j.n -= k;
      pl.people += k;
      m.n -= k;
      n += k;
      if (!j.n) pl.queue.splice(i, 1);
    }
    const k = Math.min(m.n, pl.garrison[m.kind] || 0);
    if (k > 0 && c.do({ do: 'raise', place: m.place, kind: m.kind, n: -k }).ok) ((m.n -= k), (n += k));
    pl.store.gold += n * m.gold;
  }
  if (!men_out(c, op).length || F.men.every((m) => !m.n)) delete op.result.fresh;
}
function send_home(c, op, a) {
  let b = c.places.get(op.base[a.id]);
  // a king's field army goes back to its camp, not behind the walls of his capital, as long as that has its guards
  if (!mine(op) && b?.id === seat_id(c, op.by) && power(b.garrison) >= city_guard(c, op.by)) b = camp_of(c, king(c, op.by), b) || b;
  order(c, op, { do: 'home', army: a.id, ...(b?.owner === op.by && !b.siege && { place: b.id }) });
}
// It went wrong: say why once, and what will be different.
function failed(c, op, cause) {
  const q = c.places.get(op.to),
    next = {
      few: 'Next time we need many more men.',
      walls: 'Next time another way, or more stone throwers.',
      no_engine: 'Next time the ladders are built first.',
      horse: 'Next time more spears or pikes go along.',
      shot: 'Next time riders go along.',
      heavy: 'Next time crossbows or pikes go along.',
      hungry: 'Next time more food goes along.',
      dark: 'Next time they wait for a clear day.',
      hero_fell: 'Next time another leader, or more men.',
      flank: 'Next time another plan of battle.',
      air: 'Next time guns against planes go along.',
      sea: 'First we must win the water.',
      no_way: 'First we must find a way in.',
    }[cause];
  return finish(c, op, false, cause, `The attack on ${q.name} failed: ${LAST[cause]}. ${next}`);
}
const called_off = (c, op, why) => finish(c, op, false, '', `The attack on ${c.places.get(op.to).name} is off. ${why}`);

// ---------------------------------------------------------------- the stages. true = done, the next one begins
const STAGE = {
  gather(c, op) {
    const q = c.places.get(op.to);
    if (q.owner === op.by && !['relief', 'fort'].includes(op.kind))
      return finish(c, op, true, '', `${q.name} is ours already.${op.armies.length ? ' The men come home.' : ''}`);
    if (op.armies.length) return gathered(c, op);
    if (mine(op) && op.ask.start === 'ready') {
      const P = plan_attack(c, 'you', op.to, { ...op.ask, hand: op.hand, ...got_of(c, op) });
      if (!P || (!P.can && P.needs[0]?.ok)) return called_off(c, op, P?.wait || '');
      if (!all_ready(c, op, P)) return c.t - op.t > LONG ? called_off(c, op, P.wait) : false;
      renew(op, P);
    }
    now_of(op).text = WORDS.gather;
    form(c, op);
    if (op.result) return false;
    if (!op.armies.length) return called_off(c, op, op.no || 'Nobody could go.');
    return gathered(c, op);
  },
  make(c, op) {
    if (mine(op) && at_stage(op) > 1) return built(c, op);
    const a = lead_of(c, op),
      S = now_of(op);
    if (!count(op.engines) || op.way !== 'storm') return true;
    if (!op.made) {
      op.made = 1;
      for (const k in op.engines) order(c, op, { do: 'engine', army: a.id, kind: k, n: op.engines[k] });
      if (mine(op)) delete c.council.need?.[op.id];
      return !a.making;
    }
    return !a.making || c.t - S.t0 > 500;
  },
  march(c, op) {
    const S = now_of(op),
      q = c.places.get(op.to);
    if (!op.gone) {
      if ((op.meet || op.armies.length > (mine(op) && op.time.meet ? 1 : NEAREST)) && !muster(c, op, q)) return false; // also when the first have joined and only a few are left
      if (op.result) return false;
      op.gone = 1;
      op.left = c.t;
      declare(c, op, q);
      for (const a of men_out(c, op)) go_there(c, op, a, q);
      if (mine(op)) build(c, op);
      return false;
    }
    if (mine(op)) build(c, op);
    cart_out(c, op, q);
    let here = 0;
    const first = men_out(c, op).filter((a) => !op.late?.includes(a.id)), // recruits who follow: the camp waits for them
      L = first.length ? first : men_out(c, op); // unless they are all that is left
    if (op.shut && !L.some((a) => a.order?.wish || a.blocked)) delete op.shut; // the road is open again: the next time they look for a minute once more
    for (const a of L) {
      if (a.fight) return false;
      if (op.kind === 'fort') continue;
      if (there(c, q, a) || (op.kind === 'relief' && !a.path.length && dist(a.p, q.p) < q.rim + 60)) here++;
      else if (a.order?.wish || a.blocked) {
        if (c.t - (op.shut ||= c.t) > 60) return failed(c, op, 'no_way');
        if (mine(op) && !a.path.length) wait_for(c, op, 'road', 'The road is blocked. They look for another way', op.shut + 60, false, 'If there is none they come home.');
      } else if (!a.path.length || a.order?.do === 'home') {
        // something held them up on the way
        if ((op.again = (op.again || 0) + 1) > 6) return failed(c, op, force(c, op) < op.pw * 0.6 ? 'few' : 'no_way');
        go_there(c, op, a, q);
      }
    }
    if (op.kind === 'fort') return true;
    if (op.kind === 'relief' && !besieger(c, op.by, q)) return finish(c, op, true, '', `${q.name} is free. The men come home.`);
    // the first wait for the others, but not for ever
    if (mine(op) && here > 0 && here < L.length && !op.rush) {
      const far = L.filter((a) => !there(c, q, a));
      wait_for(
        c,
        op,
        'others',
        `${some(here, 'army').replace('armys', 'armies')} there. ${far.length > 3 ? `${far.length} more` : list(far.map((a) => a.name))} still on the way`,
        c.t + Math.max(5, ...far.map((a) => c.eta(a))),
      );
    }
    if (here > 0 && op.rush) return true;
    return here > 0 && (here === L.length || c.t - (op.left || S.t0) > op.time.march * 2 + 120);
  },
  depot(c, op) {
    cart_out(c, op, c.places.get(op.to));
    if (mine(op) && op.train.length && !op.rush && !(op.store.food > 0))
      wait_for(c, op, 'food', 'They wait for the carts with food', now_of(op).t0 + 60);
    return op.rush > 0 || (!op.carts && !op.train.length) || c.t - now_of(op).t0 > 60 || op.store.food > 0;
  },
  camp(c, op) {
    if (mine(op)) {
      if (op.light && op.battle?.strat !== 'night' && !op.rush && (c.night || kind_at(c, c.places.get(op.to)?.p) !== 'clear') && c.t - now_of(op).t0 < DAY)
        return wait_for(c, op, 'light', 'They wait for daylight and clear weather', now_of(op).t0 + DAY);
      // "At night" means at night: they lie still before the place until it is dark
      if (op.battle?.strat === 'night' && op.way === 'storm' && !op.rush && !c.night && c.t - now_of(op).t0 < DAY)
        return wait_for(c, op, 'dark', 'They hide and wait for the dark', c.t + (((20.5 - c.hour + 24) % 24) / 24) * DAY);
      if (!op.rush && more_wait(c, op)) return false;
      const a = men_out(c, op).find((x) => x.making);
      return (
        !a ||
        (op.rush
          ? (drop_engines(c, op), true)
          : wait_for(c, op, 'make', `They build: ${engine_words({ [a.making.kind]: a.making.n })}`, c.t + make_left(a)))
      );
    }
    if (op.light && (c.night || kind_at(c, c.places.get(op.to)?.p) !== 'clear') && c.t - now_of(op).t0 < DAY) {
      now_of(op).text = 'In camp. They wait for a clear day';
      return false;
    }
    now_of(op).text = WORDS.camp;
    if (men_out(c, op).some((a) => a.making)) return false;
    return true;
  },
  // The way was chosen when you pressed Go. Only if they are clearly stronger than was known then does anybody ask again.
  choose(c, op) {
    if (mine(op) && op.rush && !op.answer && !op.wait_t && !op.till_pc) return true; // you said go
    if (mine(op) && !op.till_pc) now_of(op).text = 'They look at the walls';
    const q = c.places.get(op.to),
      S = sight(c, op.by, q),
      f = force(c, op);
    if (op.answer) {
      const w = op.answer;
      op.answer = '';
      op.till_pc = op.until = 0;
      return w === 'home' ? called_off(c, op, 'They come home.') : w !== 'wait' || void (op.wait_t = c.t);
    }
    if (op.wait_t && c.t - op.wait_t < DAY / 2) return mine(op) ? wait_for(c, op, 'rest', 'They rest in camp', op.wait_t + DAY / 2) : false;
    op.wait_t = 0;
    const worse = S.pw > Math.max(op.seen.pw, op.due?.pw || 0) * 1.15 && f < S.pw * 1.1;
    if (!worse || op.asked > 1) return op.asked > 1 || mine(op) ? true : keep_on(c, op, S, f);
    if (!mine(op)) return keep_on(c, op, S, f);
    if (!op.till_pc) {
      op.till_pc = pc(c) + ANSWER;
      const more = S.men - op.seen.men;
      now_of(op).text =
        `${q.name}: ${more > 0 ? `they have ${some(more, 'man').replace('mans', 'men')} more than we knew` : 'they are stronger than we knew'}. Storm it, surround it, or go home?`;
      say(c, op, now_of(op).text);
    }
    if (pc(c) < op.till_pc) {
      op.until = c.t + (op.till_pc - pc(c)) * (c.play.beat.tempo || 1);
      op.wait = { key: 'choose', text: now_of(op).text, till: Math.round(op.until), can: true, why: '' };
      return false;
    }
    op.asked = 2;
    op.till_pc = op.until = 0;
    const n = nature(c, op, S, f),
      w = n === 'storm' && op.way === 'starve' ? 'starve' : n; // nobody storms because you were silent
    say(c, op, `You gave no word at ${q.name}. ${w === 'home' ? 'They come home.' : `${WAYS[w]}: that is what they do now.`}`);
    if (w === 'home') return called_off(c, op, 'They were too strong.');
    change(c, op, w);
    return true;
  },
  fight(c, op) {
    return op.kind === 'relief' ? drive_off(c, op) : op.way === 'starve' ? starve(c, op) : storm(c, op);
  },
  hold(c, op) {
    const q = c.places.get(op.to);
    if (q.owner !== op.by) return failed(c, op, 'few');
    return finish(
      c,
      op,
      true,
      '',
      `${q.name} is ours.`,
      1,
    );
  },
  burn(c, op) {
    const q = c.places.get(op.to),
      L = men_out(c, op).filter((a) => !a.fight);
    if (!op.lit) {
      op.lit = c.t;
      for (const a of L) order(c, op, { do: 'raid', army: a.id, place: q.id });
      return false;
    }
    if (men_out(c, op).some((a) => a.fight)) return void (op.met = 1);
    if (op.met && L.every((a) => a.order?.do === 'home' && !(a.raid_t > 44))) return failed(c, op, cause_of(c, op, op.t));
    return L.every((a) => a.order?.do === 'home') || c.t - op.lit > 300;
  },
  home(c, op) {
    const L = men_out(c, op);
    for (const a of L) if (!a.fight && a.order?.do !== 'home') send_home(c, op, a);
    if (L.length && c.t - now_of(op).t0 < 2 * DAY) return false;
    return finish(c, op, true, '', op.kind === 'raid' ? `The raiders are back from ${c.places.get(op.to).name}.` : 'They are home again.');
  },
  ship: (c, op) => op_ship(c, op, order, failed),
  cross: (c, op) => op_cross(c, op, order, failed),
  beach: (c, op) => op_beach(c, op, failed),
  call(c, op) {
    return STAGE.gather(c, op);
  },
  stand(c, op) {
    const L = men_out(c, op);
    if (L.length && c.t - now_of(op).t0 < DAY) return false;
    return finish(c, op, true, '', `New guards stand in ${c.places.get(op.to).name}.`);
  },
  close(c, op) {
    const a = lead_of(c, op),
      q = c.places.get(op.to);
    if (a.fight) return false;
    if (a.order?.do !== 'surround') order(c, op, { do: 'surround', army: a.id, place: q.id });
    return q.siege?.army === a.id || c.t - now_of(op).t0 > 60;
  },
  stay(c, op) {
    const q = c.places.get(op.to);
    if (q.owner === op.by) return finish(c, op, true, '', `${q.name} opened its gate.`);
    if (men_out(c, op).some((a) => a.fight)) return false;
    if (force(c, op) < op.pw * 0.6) return failed(c, op, 'few');
    if (op.robbed && lead_of(c, op).food < 1) return failed(c, op, 'hungry');
    if (c.t - now_of(op).t0 > LONG) return failed(c, op, 'walls');
    if (!q.siege) return STAGE.close(c, op) && false;
    return false;
  },
};
export const add_stage = (id, fn) => void (STAGE[id] ||= fn);

// ---- getting ready
const raised = (op) => op.moves.filter((m) => m.do === 'raise');
const in_queue = (c, m) => Math.min(m.used || 0, (c.places.get(m.place)?.queue || []).reduce((n, j) => n + (j.kind === m.kind ? j.n : 0), 0));
// {got: those who were raised for it and are trained, had: all who were called up}, by place
function got_of(c, op) {
  const got = {},
    had = {};
  for (const m of raised(op)) {
    const n = (m.used || 0) - in_queue(c, m);
    if (m.used) had[m.place] = (had[m.place] || 0) + m.used;
    if (n > 0) (got[m.place] ||= {})[m.kind] = (got[m.place]?.[m.kind] || 0) + n;
  }
  return Object.keys(had).length ? { had, ...(Object.keys(got).length && { got }) } : {};
}
// Those you agreed to, all at once if they can be had: never more people or gold than the page said. What can no longer be had for that is left out.
function call_up(c, op, m) {
  const pl = c.places.get(m.place),
    left = m.n - (m.used || 0),
    end = (why) => ((m.n = m.used || 0), (op.no = why), 0);
  if (left <= 0) return 0;
  if (pl?.owner !== 'you') return end('The place is lost.');
  const room = m.left === undefined ? left : Math.floor(pl.people) - m.left;
  if (room < 1) return end(`${pl.name} has fewer people now.`);
  let why = '';
  for (const n of [Math.min(left, room), Math.min(12, left, room), Math.min(4, left, room), 1]) {
    const gold = c.preview({ do: 'raise', place: m.place, kind: m.kind, n }).cost?.gold || 0;
    if (m.gold !== undefined && (m.paid || 0) + gold > m.gold + 0.5) {
      if (n === 1) return end('Soldiers cost more now than you agreed to.');
      continue;
    }
    if (m.keep !== undefined && gold && pl.store.gold - gold < m.keep) {
      why ||= `${pl.name} has too little gold.`;
      continue;
    }
    const r = order(c, op, { do: 'raise', place: m.place, kind: m.kind, n });
    if (r.ok) {
      m.paid = (m.paid || 0) + gold;
      op.no = '';
      return n;
    }
    why ||= r.why;
  }
  op.no = why;
  return 0;
}
// How far it is: {have, of, left: seconds}
function ready_of(c, op, P) {
  const wait = raised(op).map((m) => [m, m.n - (m.used || 0) + in_queue(c, m)]),
    more = wait.reduce((n, x) => n + x[1], 0),
    have = P.go.reduce((n, g) => n + g.men, 0);
  return { have, of: have + more, left: Math.round(wait.reduce((n, [m, k]) => n + k * (Defs.CITY.raise_time[m.kind] || 8), 0)) };
}
const in_ten = (x) => `about ${Math.max(1, Math.min(9, Math.round(x * 10)))} in 10`;
// true: they can go. What you agreed to is the most it takes; if they have grown stronger over there, it asks
function all_ready(c, op, P) {
  const R = ready_of(c, op, P),
    others = P.needs.filter((n) => !n.ok && !n.soft && n.key !== 'men'),
    men = P.needs.find((n) => n.key === 'men'),
    short = men && !men.ok,
    grown = P.foe > op.deal.foe * 1.15;
  op.ready = { have: R.have, of: R.of };
  if (P.ok) return true;
  if (P.can && R.have === R.of && !others.length && short && raised(op).length) {
    if (!grown) return true;
    const f = men.fix?.all ? men.fix : null,
      text = `${P.seen.lvl > 1 ? `They are ${P.seen.men} now` : `Now they seem to be about ${P.seen.men}`}. With your ${R.have} the chance is ${in_ten(P.odds.mid)}`;
    wait_for(c, op, 'grown', text);
    op.wait.foe = P.foe;
    if (f) op.wait.more = { place: f.cmd.place, kind: f.cmd.kind, n: f.all, gold: f.gold, left: f.left, keep: f.keep };
    if (op.asked_foe !== op.deal.foe) {
      op.asked_foe = op.deal.foe;
      say(c, op, `${P.name}: ${text}. They wait for your word.`, '', 2);
    }
    return false;
  }
  get_ready(c, op, P);
  const at = [R.have, R.of, ...raised(op).map((m) => m.used), ...others.map((n) => Math.floor(n.have / 4))].join();
  if (op.moved?.at !== at) op.moved = { at, t: c.t };
  const none = R.of === R.have && !others.length, // nobody else comes by himself
    still = none || c.t - op.moved.t > 60,
    what = others.length ? lacking(others) : R.of > R.have ? '' : P.wait,
    why = (still && op.no) || what;
  wait_for(
    c,
    op,
    'ready',
    `${none ? R.have : `${R.have} of ${R.of}`} ready${still && !none ? (why ? '. Stuck' : '. Nothing has moved for a minute') : ''}${why ? '. ' + why.replace(/\.$/, '') : ''}`,
    still && !others.length ? 0 : c.t + Math.max(10, R.left, ...others.map((n) => n.eta || 0)),
    P.can,
    P.can ? '' : P.wait,
  );
  if (still) op.wait.still = 1;
  return false;
}
const carts_of = (op, P) => {
  const m = op.moves.find((x) => x.do === 'cart' && x.from === P.supply.depot);
  return m ? Math.min(P.supply.carts, Math.floor((m.n - m.used) / LOAD)) : 0;
};
function renew(op, P) {
  for (const k of ['pw', 'odds', 'loss', 'why', 'risks', 'seen', 'wall']) op[k] = P[k];
  op.way = P.way;
  op.units = { ...P.units };
  op.engines = { ...P.engines };
  op.time = { ...P.time };
  op.light = !!P.light;
  op.depot = P.supply.depot;
  op.carts = carts_of(op, P);
  op.need = { pw: P.need, food: P.supply.food, gold: 0, days: P.supply.days, goods: {} };
}
// One thing at a time, at most every ten seconds. The builder and the treasurer keep their hands off what it waits for (gate.js, reserve_of).
function get_ready(c, op, P) {
  if (op.fix_t && c.t - op.fix_t < 10) return;
  op.fix_t = c.t;
  const need = { wood: wood_of(P.engines), gold: 0 };
  for (const m of raised(op)) if (m.n > (m.used || 0)) (call_up(c, op, m), (need.gold += Math.max(0, (m.gold || 0) - (m.paid || 0))));
  for (const r of P.needs) {
    if (r.ok || r.soft || !r.fix?.cmd || ['op_plan', 'raise'].includes(r.fix.cmd.do)) continue;
    for (const k in r.fix.cost || {}) need[k] = Math.max(need[k] || 0, r.fix.cost[k]);
    if (r.fix.cmd.do === 'jobs' && op.hands.length > 2) continue;
    const out = order(c, op, r.fix.cmd);
    if (out.ok && r.fix.cmd.do === 'jobs') op.hands.push({ place: r.fix.cmd.place, trade: r.fix.cmd.trade, n: r.fix.cmd.n });
    if (out.ok) break;
  }
  (c.council.need ||= {})[op.id] = need;
}
// ---- what follows them. Engines: ordered as soon as there is wood, built on the way (a.yard, campaign.js) and before the walls.
const have_of = (c, op) => {
  const e = {};
  for (const a of men_out(c, op))
    for (const m of [a.engines, ...[a.making, ...(a.plans || [])].filter(Boolean).map((j) => ({ [j.kind]: j.n }))])
      for (const k in m) e[k] = (e[k] || 0) + m[k];
  return e;
};
const make_left = (a) => {
  const crew = (a.units.crew || 0) + (a.units.sapper || 0) * 0.6 + 2 + count(a.units) * 0.05;
  let t = a.making ? a.making.t + (a.making.n - 1) * a.making.of : 0;
  for (const j of a.plans || []) t += j.n * j.of;
  return t / clamp(crew / 7, 0.4, 2.5);
};
function build(c, op) {
  if (op.rush || op.way !== 'storm' || !['siege', 'landing'].includes(op.kind) || !count(op.engines)) return;
  const a = lead_of(c, op),
    has = have_of(c, op),
    B = (op.built ||= {});
  if (!a) return;
  op.smith = a.id;
  let wood = 0;
  for (const k in op.engines) {
    const n = op.engines[k] - Math.max(B[k] || 0, has[k] || 0);
    if (n <= 0) continue;
    if (order(c, op, { do: 'engine', army: a.id, kind: k, n }).ok) {
      B[k] = (B[k] || 0) + n;
      a.yard = 1;
    } else wood += n * E[k].wood;
  }
  op.short = wood;
  if (!wood) return void delete c.council.need?.[op.id];
  (c.council.need ||= {})[op.id] = { wood, gold: 0 }; // nobody else uses it up
  const m = op.moves.find((x) => x.do === 'jobs' && !x.used);
  if (m && order(c, op, { do: 'jobs', place: m.place, trade: m.trade, n: m.n }).ok) op.hands.push({ place: m.place, trade: m.trade, n: m.n });
}
// before the walls: true = all there is
function built(c, op) {
  if (op.way !== 'storm' || !count(op.engines)) return true;
  if (op.rush) return (drop_engines(c, op), true);
  build(c, op);
  const a = lead_of(c, op),
    S = now_of(op);
  if (a?.making) return wait_for(c, op, 'make', `They build ${engine_words(have_minus(have_of(c, op), a.engines))}`, c.t + make_left(a));
  if (!op.short) return true;
  if (c.t - S.t0 > WOOD_WAIT) return count(have_of(c, op)) ? (drop_engines(c, op), true) : failed(c, op, 'no_engine'); // with those they have, or home
  const wood = Math.floor(Math.max(0, ...c.mine().map((p) => (p.kind !== 'site' && !p.siege ? p.store.wood : 0)))),
    flow = Math.max(0, c.places.get(seat_id(c, 'you'))?.flow?.wood || 0),
    n = Math.max(1, Math.ceil(op.short - wood)),
    soon = flow > 1 && c.t + (n / flow) * DAY < S.t0 + WOOD_WAIT;
  return wait_for(
    c,
    op,
    'wood',
    `They need ${n} more wood for ${engine_words(op.engines)}${soon ? '' : ', and too little comes in'}`,
    soon ? c.t + Math.max(5, (n / flow) * DAY) : 0,
  );
}
const have_minus = (all, e) =>
  Object.fromEntries(
    Object.keys(all)
      .map((k) => [k, all[k] - (e[k] || 0)])
      .filter((x) => x[1] > 0),
  );
// "Go now with what we have": what is not finished is left, and its wood comes back
function drop_engines(c, op) {
  const h = c.places.get(seat_id(c, 'you')),
    e = {};
  for (const a of men_out(c, op)) {
    for (const j of [a.making, ...(a.plans || [])]) if (j && h?.owner === 'you') h.store.wood += E[j.kind].wood * j.n;
    a.making = null;
    a.plans = [];
    for (const k in a.engines) e[k] = (e[k] || 0) + a.engines[k];
  }
  op.engines = e;
  op.short = 0;
  delete c.council.need?.[op.id];
}
// Recruits: trained while the others march, then they go after them.
function recruits(c, op) {
  const m = op.more,
    pl = m && c.places.get(m.place),
    q = c.places.get(op.to);
  if (!m) return;
  if (pl?.owner !== 'you' || pl.siege || op.rush) return void (op.more = null);
  if (m.got < m.n) {
    const row = raised(op).find((x) => x.place === m.place && x.kind === m.kind),
      k = row ? call_up(c, op, row) : 0;
    if (k) ((m.got += k), (m.t = c.t));
    if (m.got < m.n && c.t - m.t < 20) return;
    if (!m.got) {
      op.more = null;
      return void say(c, op, `Nobody else follows to ${q.name}. ${op.no || ''}`);
    }
  }
  if ((pl.queue || []).some((j) => j.kind === m.kind) && c.t < m.till + 60) return;
  const n = Math.min(m.got, pl.garrison[m.kind] || 0),
    r = n > 0 ? order(c, op, { do: 'army', place: pl.id, units: { [m.kind]: n }, hero: '' }) : { ok: false };
  op.more = null;
  if (!r.ok) return;
  op.armies.push(r.id);
  op.base[r.id] = pl.id;
  (op.late ||= []).push(r.id);
  op.units[m.kind] = (op.units[m.kind] || 0) + n;
  go_there(c, op, c.armies.get(r.id), q);
  say(c, op, `${n} more ${n === 1 ? 'man marches' : 'men march'} after the others to ${q.name}.`);
}
// true: those before the walls wait for the ones who follow
export function more_wait(c, op) {
  const q = c.places.get(op.to),
    S = now_of(op),
    far = men_out(c, op).filter((a) => op.late?.includes(a.id) && !a.fight && !there(c, q, a));
  if (c.t - S.t0 > LONG / 2) return false;
  if (op.more)
    return !wait_for(
      c,
      op,
      'more',
      `${n_many(op.more.n, 'more man is', 'more men are')} trained and follow`,
      Math.max(c.t + 5, op.more.till + op.time.march),
    );
  for (const a of far) if (!a.path.length && !a.order?.wish && (op.again = (op.again || 0) + 1) < 7) go_there(c, op, a, q);
  return (
    far.length > 0 &&
    !(op.again >= 7) &&
    !wait_for(
      c,
      op,
      'more',
      `${n_many(
        far.reduce((n, a) => n + count(a.units), 0),
        'more man is',
        'more men are',
      )} on the road to them`,
      c.t + Math.max(5, ...far.map((a) => c.eta(a))),
    )
  );
}
// An army that is given an attack leaves whatever it did before, and says so.
function take_over(c, op, a) {
  const q = c.places.get(op.to),
    was = busy_of(c, a),
    old = op_of(c, a.id),
    home = a.order?.do === 'home' && a.path.length > 0;
  if (old && old !== op) old.armies = old.armies.filter((id) => id !== a.id);
  if (c.council.armies) delete c.council.armies[a.id];
  a.follow = a.join = 0;
  a.path = [];
  a.order = { do: 'camp', place: '', p: { x: a.p.x, y: a.p.y } };
  const left = !old || old === op || men_out(c, old).length;
  if (was || home)
    say(
      c,
      op,
      `${a.name} leaves ${was || 'the way home'} and goes to ${q.name} now.${left ? '' : ' Nobody is left for the older one, so it is off.'}`,
    );
  if (!left) finish(c, old, false);
}
// The men step out before the gate, under their own names.
export function form(c, op) {
  const P = plan_attack(c, op.by, op.to, { ...op.ask, hand: op.hand, ...(mine(op) && got_of(c, op)) });
  if (!P?.go.length) return void ((op.refused = c.t), (op.no = P?.wait || ''));
  if (mine(op)) renew(op, P);
  for (const g of P.go) {
    let id = g.army;
    if (!id) {
      const name = /^w:/.test(g.key) && !op.armies.some((x) => c.armies.get(x)?.name === g.name) ? { name: g.name } : {},
        r = order(c, op, { do: 'army', place: g.place, units: g.units, hero: g.hero, ...(mine(op) && { days: P.supply.bag }), ...name });
      if (!r.ok) {
        op.refused = c.t;
        op.no = r.why;
        continue;
      }
      id = r.id;
    } else if (mine(op)) {
      take_over(c, op, c.armies.get(id));
      c.armies.get(id).bag = P.supply.bag;
    }
    op.armies.push(id);
    op.base[id] = g.place;
  }
  op.units = sum_units(men_out(c, op));
  // "Go now with what we have": those still in training for it come after them, nobody new is raised
  const last = mine(op) && op.ask.only && raised(op).find((x) => in_queue(c, x) > 0);
  if (last) {
    const n = in_queue(c, last);
    op.more = { place: last.place, kind: last.kind, n, got: n, t: c.t, till: Math.round(c.t + n * (Defs.CITY.raise_time[last.kind] || 8)) };
  }
  const m = mine(op) && op.ask.start === 'now' && !op.ask.only && P.now?.more;
  if (m && (m.got || op.moves.some((x) => x.do === 'raise' && x.kind === m.kind && x.place === m.place)))
    op.more = { place: m.place, kind: m.kind, n: m.n, got: m.got, t: c.t, till: Math.round(c.t + m.eta) };
}
// Against you nobody sets out before the signs were there to see for long enough. The road counts, at the speed you play.
function gathered(c, op) {
  if (mine(op) || c.places.get(op.to).owner !== 'you') return true;
  const passed = pc(c) - op.t_pc,
    all = sign_time(c),
    left = all - op.time.march / (c.play?.beat?.tempo || 1) - passed;
  sign(c, op, 0);
  if (passed > Math.min(20, all / 4)) sign(c, op, 1);
  if (left > 0) return false;
  sign(c, op, 1);
  return true;
}
function sign(c, op, i) {
  if (op.signs[i]) return;
  const a = lead_of(c, op),
    at = c.places.get(op.base[a?.id]),
    who = c.who(op.by),
    men = Math.max(5, Math.round(count(op.units) / 10) * 10),
    met = rel(c, 'you', op.by).met,
    S = [
      {
        key: 'market',
        text: met
          ? `Traders say ${who} is buying more grain and iron than usual.`
          : 'Traders say somebody far away is buying more grain and iron than usual.',
      },
      {
        key: 'camp',
        text: `About ${n_many(men, 'man', 'men')} gather ${at && known_place(c, at.id) ? `at ${at.name}` : 'beyond your border'}${met ? `. They are ${who}'s.` : '.'}`,
      },
    ][i];
  op.signs[i] = { ...S, t: Math.round(c.t), pc: r2(pc(c)) };
  c.tell('lords', S.text, i && at && known_place(c, at.id) ? at.p : null, 'warn', i ? 2 : 1); // the camp is seen: a line that stays, and the line on top (next.js gather_line)
}

// ---- on the road
const there = (c, q, a) => !a.path.length && a.order?.do !== 'home' && (near_walls(c.land, q, a.p, 24) || before(c, q, a.p));
function declare(c, op, q) {
  if (
    op.kind === 'fort' ||
    op.kind === 'relief' ||
    !q.owner ||
    q.owner === op.by ||
    !(king(c, q.owner) || q.owner === 'you') ||
    at_war(c, op.by, q.owner)
  )
    return;
  war_start(c, op.by, q.owner, op.ask.reason || {});
  op.war = Wars.war_of?.(c, op.by, q.owner)?.id || 0;
}
// true: they are one army and can go. op.meet = {place, p, t, again}
function muster(c, op, q) {
  const M = (op.meet ||= (() => {
    const told = mine(op) && c.places.get(op.hall),
      pl = told && told.owner === op.by && !told.siege ? told : own_near(c, op.by, q.p).pl; // the place the attack page named
    return pl ? { place: pl.id, p: { ...c.gate_of(pl) }, t: c.t, again: 0, one: 0 } : { place: '', t: c.t };
  })());
  if (!M.place) return true;
  const pl = c.places.get(M.place),
    all = men_out(c, op),
    lead = lead_of(c, op),
    near = (a) => dist(a.p, M.p) < 16;
  if (!lead) return true;
  // some of them were beaten on the way: said once, with what is left
  if (mine(op) && !M.told && !M.one && all.reduce((n, a) => n + count(a.units), 0) < count(op.units) * 0.85) {
    M.told = 1;
    const P = plan_attack(c, 'you', op.to, { way: op.way, armies: all.map((a) => a.id) }),
      n = all.reduce((n, a) => n + count(a.units), 0);
    if (P?.go.length) say(c, op, `Not all of them get through to ${pl.name}: ${n} of ${count(op.units)} men are left. ${chance_word(P.odds.mid)}.`, 'warn', 2);
  }
  if (pl.owner !== op.by || pl.siege) return (op.meet = null, false); // lost meanwhile: another place
  const here = all.filter(near),
    far = all.filter((a) => !near(a)),
    late = c.t - M.t > op.time.march * 1.5 + 90,
    // the time is over and those who are there are enough: nobody waits for the few whom somebody holds up
    enough = c.t - M.t > (op.time.meet || op.time.march) * 1.15 + 20 && here.reduce((n, a) => n + pw_of(c, a), 0) >= op.need.pw;
  if (M.one) {
    // they join; whoever cannot within a minute marches beside them
    if (all.length < 2 || c.t - M.one > 60) return true;
    return false;
  }
  if (far.length && !(here.length && (op.rush || late || enough))) {
    if (late) return (failed(c, op, 'no_way'), false);
    // All set out at once: tried in test games, waiting for the farthest or stepping back from every enemy, left the small groups alone on the road (75% arrived, not 85%)
    for (const a of far) if (!a.fight && !a.path.length && (!a.meet_t || c.t - a.meet_t > 20)) {
      a.meet_t = c.t;
      if (order(c, op, { do: 'march', army: a.id, p: { x: M.p.x, y: M.p.y } }).ok && mine(op)) round_them(c, a);
    }
    const till = c.t + Math.max(5, ...far.map((a) => c.eta(a)));
    if (mine(op)) wait_for(c, op, 'meet', `${here.length} of ${all.length} groups are at ${pl.name}. They wait for the last`, till, here.length > 0);
    else now_of(op).text = `They come together at ${pl.name}`;
    return false;
  }
  // who is not there stays at home; the word "go" was meant for this only
  for (const a of far) if (!a.fight) send_home(c, op, a);
  op.armies = op.armies.filter((id) => !far.some((a) => a.id === id));
  op.rush = 0;
  if (mine(op)) op.wait = null;
  if (far.length && force(c, op) < op.pw * 0.5) return (failed(c, op, 'few'), false);
  const to = lead_of(c, op);
  for (const a of here) if (a !== to) order(c, op, { do: 'join', army: a.id, to: to.id });
  M.one = c.t;
  now_of(op).text = `They set out from ${pl.name} together`;
  return men_out(c, op).length < 2;
}
function go_there(c, op, a, q) {
  if (op.kind === 'fort') return order(c, op, { do: 'home', army: a.id, place: q.id });
  if (op.kind === 'relief') {
    const b = besieger(c, op.by, q);
    if (b) return order(c, op, { do: 'march', army: a.id, to: b.id });
  }
  const r = order(c, op, { do: 'march', army: a.id, place: q.id });
  if (r?.ok && mine(op)) round_them(c, a, q.id);
  return r;
}
// Food behind the army: one cart a turn, loaded at the last own place. It comes into the camp, and whoever meets it on the road may rob it.
const LOAD = 60;
function cart_out(c, op, q) {
  if (!mine(op)) return;
  const from = c.places.get(op.depot);
  if (op.carts > 0) {
    if (from?.owner !== 'you' || from.siege || from.store.food < LOAD) {
      op.carts = 0;
      return;
    }
    op.carts--;
    has_moved(c, { do: 'cart', op: op.id, from: from.id, to: q.id, goods: { food: LOAD } });
    const t = take_food(c, from, LOAD);
    op.store.good = t.good ?? 0.5;
    const k = c.send_cart(from, q, { food: t.n });
    k.speed = Math.min(k.speed, 1.5); // behind the men, not before them
    k.op = op.id;
    op.train.push(k.id);
  }
}
const left_of = (k) => {
  let n = 0,
    p = k.p;
  for (const x of k.path) {
    n += dist(p, x);
    p = x;
  }
  return n;
};
function carts_in(c, op) {
  for (const id of [...op.train]) {
    const k = c.carts.get(id);
    if (k && left_of(k) > 30) continue;
    op.train.splice(op.train.indexOf(id), 1);
    if (k) {
      op.store.food += k.goods.food;
      c.carts.delete(id);
    } else op.robbed = (op.robbed || 0) + 1;
  }
}
function turn_cart(c, op, k) {
  const h = c.places.get(op.depot);
  if (h?.owner === 'you') h.store.food += k.goods.food;
  c.carts.delete(k.id);
}
// In camp they eat from the store that came with them.
function eat(c, op) {
  if (!(op.store.food > 0)) return;
  for (const a of men_out(c, op)) {
    if (a.path.length || a.fight || a.food > BAG - 1) continue;
    const n = count(a.units),
      g = Math.min(BAG - Math.max(0, a.food), op.store.food / n);
    a.fed = ((a.fed ?? 0.5) * Math.max(0, a.food) + op.store.good * g) / Math.max(0.01, Math.max(0, a.food) + g);
    a.food = Math.max(0, a.food) + g;
    op.store.food = Math.max(0, op.store.food - g * n);
  }
}

// ---- before the walls
// Who planned to wait brought no ladders: storm() has them built.
function change(c, op, way) {
  const other = mine(op) && way !== op.way;
  if (other) {
    op.hit = null;
    delete op.met; // that was another fight, with those who came to help: it must not keep a new question back
    delete op.low;
    delete op.sure;
    if (way === 'starve') lay_down(c, op);
    if (way === 'storm') {
      op.had = op.had.filter((k) => k !== 'storm'); // another storm, another question
      if (STRATS[op.battle?.strat]?.quiet) op.battle = null; // "Let them go hungry" is no plan for a storm: the general makes one
      // ladders that were left half made are made again before the walls (storm)
      op.engines = storm_tools(c, op);
      delete op.remade;
      op.rebuild = 1; // op.more is something else: the men who are trained and follow
      op.built = {};
      op.short = 0;
    }
    op.wait = null;
  }
  if (way === 'storm' && !count(op.engines)) op.engines = tools_for(c, op);
  op.way = way;
  if (other && way === 'storm') {
    // the chance they are sent with: what the storm is measured against when it begins
    const w = chance_now(c, op);
    if (w !== undefined) op.saw = { ...(op.saw || { men: op.seen.men, lvl: op.seen.lvl, n: 0 }), win: w };
  }
}
// Hunger needs no ladders: what is not finished is left and its wood comes back. What is finished stays with them.
function lay_down(c, op) {
  drop_engines(c, op);
  op.built = {};
}
// Your own order to starve them. Nobody storms after it until you say so: not the hunger, not the general, not an answer that never came.
const obeyed = (op) => mine(op) && op.way === 'starve' && (op.hand !== 'council' || !!op.still);
// What they would go with after your word: what they have, and what they build first
function storm_tools(c, op) {
  const have = have_of(c, op),
    want = tools_for(c, op);
  return Object.fromEntries([...new Set([...Object.keys(want), ...Object.keys(have)])].map((k) => [k, Math.max(want[k] || 0, have[k] || 0)]));
}
// What they build before the walls when a siege becomes a storm: as much as the page would count for so many men
function tools_for(c, op) {
  if (op.kind !== 'siege' && (op.kind !== 'landing' || !walled(c, c.places.get(op.to)))) return {};
  const units = sum_units(men_out(c, op)),
    e = engines_for(c, op.by, c.places.get(op.to), op.kind, 'storm', count(units), units, null);
  return count(e) ? e : { ladder: 2, ram: 1 };
}
function nature(c, op, S, f) {
  const brave = mine(op) ? 0.5 : (kingdom_of(c, op.by)?.n?.courage ?? 0.5),
    way = OPKINDS[op.kind].ways;
  if (f > S.pw * (1.1 - 0.25 * brave)) return 'storm';
  if (way.includes('starve') && f > S.inside * 1.1) return 'starve';
  return 'home';
}
// Who came for the Winter Siege climbs the wall, unless there are three times as many inside: then he sits and freezes.
const winter = (op) => !mine(op) && ['crisis', 'great'].includes(op.ask.reason?.key) && op.kind === 'siege';
function keep_on(c, op, S, f) {
  if (winter(op)) return true;
  if (f > S.pw * 0.7 && op.way === 'storm') return true;
  if (op.way === 'starve' && f > S.inside * 1.05) return true;
  const w = nature(c, op, S, f);
  if (w === 'home') return finish(c, op, false, 'few');
  change(c, op, w);
  return true;
}
const blow = (c, op, a, q) => {
  const f = force(c, op);
  op.hit = {
    t: r2(c.t),
    pw: r2(f),
    foe: r2(c.strength_at(q)),
    wall: r2(c.wall_of(q)),
    engines: { ...a.engines },
    units: sum_units(men_out(c, op)),
    foes: { ...q.garrison },
    hero: a.hero || '',
    dark: c.night || !['clear', 'heat'].includes(kind_at(c, q.p)),
    supply: a.supply ?? 1,
    met: 0,
    n: (op.hit?.n || 0) + 1,
  };
};
function storm(c, op) {
  const q = c.places.get(op.to),
    L = men_out(c, op),
    H = op.hit;
  if (q.owner === op.by) return true;
  const f = c.fights.find((x) => x.place === q.id && L.some((a) => a.fight === x.id));
  if (f) {
    if (H && !H.met) {
      f.how = op.mode;
      if (mine(op) && op.mode !== 'leave') f.call = 1; // stop.js
    }
    if (H) H.met = 1;
    return false;
  }
  if (H?.met) return failed(c, op, cause_of(c, op, H.t));
  if (!H || c.t - H.at > 100) {
    if (H?.n >= 3) return failed(c, op, 'no_way');
    const a = lead_of(c, op);
    if (!a || a.fight) return false;
    const lack = have_minus(op.engines, have_of(c, op));
    if (count(lack) && (op.rebuild || !count(a.engines)) && !a.making && !op.rush && walled(c, q) && op.kind === 'siege') {
      // they were lost on the way, or left half made for a siege: build them here, once
      if (op.remade && !count(a.engines)) return failed(c, op, 'no_engine');
      if (!op.remade) {
        op.remade = 1;
        for (const k in lack) order(c, op, { do: 'engine', army: a.id, kind: k, n: lack[k] });
        return false;
      }
    }
    if (a.making) return mine(op) && !op.rush ? wait_for(c, op, 'make', `They build ${engine_words({ [a.making.kind]: a.making.n })}`, c.t + make_left(a)) : c.t - (op.wait_t ||= c.t) > 500 ? failed(c, op, 'no_engine') : false; // no king waits for ever
    delete op.wait_t;
    // Under 4 in 10, or 15 points less than you were told when you gave the order: nobody storms like that without a word. You are asked (trouble, key 'storm');
    // If you gave the order yourself at under 4 in 10, they ask again only when it has really fallen.
    // a general who decides for you keeps the ring, or comes home where there is no wall to starve, and says so.
    if (mine(op) && !H && !op.had.includes('storm')) {
      const w = chance_now(c, op);
      if (w !== undefined && ((w < LOW_STORM && !op.sure && (op.hand === 'council' || told_chance(op) - w > (told_chance(op) < 0.4 ? 0.3 * told_chance(op) : 0.05))) || told_chance(op) - w >= FALLEN)) {
        if (mode_of(c, 'war') !== 'do') return void (op.low = w);
        op.had.push('storm');
        say(c, op, `${q.name}: the chance of a storm is only ${chance_n(w)} in 10. ${walled(c, q) ? 'Your general keeps the ring closed and does not storm.' : 'Your general brings them home.'}`);
        if (!walled(c, q)) return called_off(c, op, 'The chance was too small.');
        change(c, op, 'starve');
        op.still = 1;
        return false;
      }
    }
    blow(c, op, a, q);
    op.hit.at = c.t;
    if (!order(c, op, { do: 'storm', army: a.id, place: q.id }).ok && mine(op)) op.hit.at = c.t - 80; // again in 20 s
    if (q.owner === op.by) return true;
    if (a.order?.again) op.hit.at = a.order.again - 98; // he gave a warning first and comes again after it
  }
  return false;
}
function starve(c, op) {
  const q = c.places.get(op.to),
    S = now_of(op),
    a = lead_of(c, op);
  if (q.owner === op.by) return true;
  if (men_out(c, op).some((x) => x.fight)) {
    op.met = 1;
    // the hours they fight those who come to help do not count against their patience at the wall
    if (S.busy) S.off = (S.off || 0) + c.t - S.busy;
    S.busy = c.t;
    return false;
  }
  delete S.busy;
  const f = force(c, op),
    in_ = power(q.garrison);
  if (f < in_ * 0.9 && !winter(op)) return failed(c, op, 'few');
  if (op.robbed && a.food < 1) return failed(c, op, 'hungry');
  // nobody goes home while the bread inside is about to run out (one man with a howitzer held High Crown against 175 who left half a day too early)
  if (c.t - S.t0 - (S.off || 0) > ((q.siege || q.ring_was)?.food < 1.5 ? 2 : 1) * LONG) return failed(c, op, 'walls');
  if (!q.siege) {
    op.hit = null;
    order(c, op, { do: 'surround', army: a.id, place: q.id });
    return false;
  }
  S.eta = c.t + Math.max(0, q.siege.food) * DAY;
  if (mine(op) && q.siege.army === a.id)
    for (const offer of ['spare', 'leave']) {
      const t = terms_of(c, a, q, offer);
      if (!t.ok || !t.yes) continue;
      if (order(c, op, { do: 'terms', army: a.id, place: q.id, offer }).ok) return;
      // terms are for you to give: you hear once that they would take them
      if (!op.yields) {
        op.yields = 1;
        say(c, op, `${q.name} would open its gate now. Offer them terms: ${offer === 'spare' ? 'their lives' : 'they may leave'}.`, 'good');
      }
      break;
    }
  if (winter(op) && c.t - S.t0 > DAY && f > in_ * 0.33) change(c, op, 'storm');
  else if (op.kind === 'siege' && !q.siege.hand && f > c.strength_at(q) * 1.15 && !last_fail(c, op.by, op.to)) {
    // hunger has done enough. Whoever was told to starve them still waits for the word: you hear it once, with the chance
    if (!obeyed(op)) change(c, op, 'storm');
    else if (!op.ripe) {
      const w = chance_now(c, op);
      if (w === undefined || w >= LOW_STORM) op.ripe = 1;
      if (op.ripe) say(c, op, `${q.name} is weak from hunger.${w === undefined ? '' : ` A storm now: about ${chance_n(w)} in 10.`} They keep the ring closed until you say storm.`);
    }
  }
  return false;
}
function drive_off(c, op) {
  const q = c.places.get(op.to),
    b = besieger(c, op.by, q),
    L = men_out(c, op);
  if (L.some((a) => a.fight)) return void (op.met = 1);
  if (!b) return true;
  // those who come for the same ring count together
  const all = c.ops.reduce((n, o) => n + (o !== op && alive(o) && o.kind === 'relief' && o.to === op.to ? force(c, o) : 0), force(c, op));
  if ((op.met && L.every((a) => a.order?.do === 'home')) || all < pw_of(c, b) * 0.6) return failed(c, op, 'few');
  if (c.t - now_of(op).t0 > 240) return failed(c, op, 'no_way');
  for (const a of L) if (!a.follow) order(c, op, { do: 'march', army: a.id, to: b.id });
  return false;
}
// The report says why, as soon as it can (report.cause). Until then: what was most different between the two.
function cause_of(c, op, since) {
  const q = c.places.get(op.to),
    R = mine(op) && [...(c.reports || [])].reverse().find((r) => !r.won && r.t >= since && r.where === q.name),
    H = op.hit;
  if (CAUSES.includes(R?.cause)) return R.cause;
  if (!H) return 'few';
  const s = (u, ...r) => share_of(u, r);
  if (op.kind === 'siege' && op.way === 'storm' && !count(H.engines)) return 'no_engine';
  if (H.supply < 0.5) return 'hungry';
  if (H.pw < H.foe * 0.8) return 'few';
  if (H.hero && c.heroes.get(H.hero)?.dead) return 'hero_fell';
  if (H.dark && H.pw < H.foe * 1.3) return 'dark';
  if (s(H.foes, 'raider', 'shock') > 0.3 && s(H.units, ...BEATS.horse) < 0.3) return 'horse';
  if (op.kind === 'siege' && H.wall > 1.8) return 'walls';
  if (s(H.foes, 'shot') > 0.5 && s(H.units, ...BEATS.shot) < 0.2) return 'shot';
  if (s(H.foes, 'assault') > 0.35 && s(H.units, ...BEATS.heavy) < 0.2) return 'heavy';
  return 'few';
}

// ---------------------------------------------------------------- trouble on the way
const TROUBLE = {
  relief: (n) => `Help for them comes to ${n}, stronger than our men there.`,
  supply: (n) => `Our men before ${n} have food for one more day.`,
  odds: (n) => `Our men before ${n} are much weaker than when they set out.`,
  storm: (n) => `Our men are ready to storm ${n}.`,
};
// ---- what stands there now is not what they set out against. Your men say so as soon as anybody of yours can see it, and with what chance they would go in.
const chance_word = (w) => (w > 0.95 ? 'Nearly sure now' : w < 0.05 ? 'Almost no chance now' : `The chance is about ${Math.max(1, Math.min(9, Math.round(w * 10)))} in 10 now`);
export function changed(c, op) {
  if (!mine(op) || !op.gone || op.way !== 'storm' || !['take', 'siege'].includes(op.kind) || !['march', 'depot', 'camp'].includes(op.stage) || !Scry.odds_of) return null;
  const q = c.places.get(op.to),
    S = sight(c, 'you', q),
    was = (op.saw ||= { men: op.seen.men, lvl: op.seen.lvl, win: op.odds.there ?? op.odds.mid, n: 0 });
  if (S.lvl < 2 || S.men === was.men || S.men === was.look || was.n > 2) return null; // a guess is no news; and the dear sum is done once for each count
  was.look = S.men;
  const L = men_out(c, op).filter((a) => count(a.units));
  if (!L.length) return null;
  const units = sum_units(L),
    P = { to: q.id, go: L.map((a) => ({ army: a.id })), units, engines: op.engines, hero: L.find((a) => a.hero)?.hero || '' },
    win = S.men ? helped(c, op, Scry.odds_of(c, storm_question(c, P), { why: false })?.win) : 1;
  if (win === undefined || (Math.abs(win - was.win) <= 0.15 && (S.men || !was.men))) return null;
  const men = n_many(S.men, 'man', 'men'),
    guess = was.lvl < 2,
    what = !S.men
      ? `${q.name} is empty now. The ${n_many(was.men, 'man', 'men')} ${guess ? 'we thought were there' : 'who stood there'} are gone. You can walk in`
      : guess
        ? `${q.name} has ${men}, not about ${was.men} as we thought. ${chance_word(win)}`
        : S.men > was.men
          ? `${q.name} got help: ${men} now, not ${was.men}. ${chance_word(win)}`
          : `Men have left ${q.name}: ${men} now, not ${was.men}. ${chance_word(win)}`;
  op.saw = { men: S.men, lvl: S.lvl, win, n: was.n + 1 };
  op.seen = { ...op.seen, pw: S.pw, men: S.men, lvl: S.lvl }; // said now, so nobody says it again at the walls
  return { text: what + '.', win, low: win < 0.5 && win < was.win }; // better than you were told is good news, however small
}
function trouble_of(c, op) {
  if (!['march', 'depot', 'camp', 'fight', 'stay'].includes(op.stage) || op.hit?.met || op.met) return '';
  const L = men_out(c, op),
    q = c.places.get(op.to),
    f = force(c, op);
  if (L.some((a) => a.fight)) return '';
  if (op.low !== undefined && op.stage === 'fight' && !op.had.includes('storm')) return 'storm'; // storm() held them back
  if (op.stage !== 'march')
    for (const b of c.armies.values())
      if (
        c.hostile(b.owner, op.by) &&
        !b.fight &&
        b.path.length &&
        (!mine(op) || b.seen) &&
        dist(b.p, q.p) < 60 &&
        b.order?.do !== 'home' &&
        pw_of(c, b) > f * 1.4
      )
        return 'relief';
  if (mine(op) && L.some((a) => a.food < 1.1 && !a.line) && !(op.store.food > 0) && !op.train.length) return 'supply';
  if (f < op.pw * 0.65 && op.stage !== 'stay') return 'odds';
  return '';
}
const LOW_STORM = 0.34, // 4 in 10 for the fight itself; those who may come to help are in the number too. Below this chance, or so much lower than at Go, a storm waits for your word
  FALLEN = 0.15,
  chance_n = (w) => Math.max(1, Math.min(9, Math.round(w * 10)));
const told_chance = (op) => op.saw?.win ?? op.odds?.there ?? op.odds?.mid ?? 1; // the last chance you were told: at Go, or by your men on the way (changed)
// {win, n} the chance of a storm with those who stand there, for the button that sends them: "about 2 in 10"
export function storm_chance(c, op) {
  const win = chance_now(c, op);
  return win === undefined ? null : { win, text: win > 0.95 ? 'almost sure' : win < 0.05 ? 'almost hopeless' : `about ${chance_n(win)} in 10` };
}
function chance_now(c, op) {
  const L = men_out(c, op).filter((a) => count(a.units));
  if (!L.length || !Scry.odds_of) return undefined;
  const P = { to: op.to, go: L.map((a) => ({ army: a.id })), units: sum_units(L), engines: op.way === 'starve' ? storm_tools(c, op) : op.engines, hero: L.find((a) => a.hero)?.hero || '' };
  return helped(c, op, Scry.odds_of(c, storm_question(c, P), { why: false })?.win);
}
// "much weaker than when they set out" asked Go on, Wait or Come home without a number: how many they are now, and the chance if they go in
function weaker_now(c, op) {
  const L = men_out(c, op).filter((a) => count(a.units));
  if (!L.length) return '';
  const P = { to: op.to, go: L.map((a) => ({ army: a.id })), units: sum_units(L), engines: op.engines, hero: L.find((a) => a.hero)?.hero || '' },
    win = op.way === 'storm' && Scry.odds_of ? helped(c, op, Scry.odds_of(c, storm_question(c, P), { why: false })?.win) : undefined;
  if (win !== undefined && op.trouble) op.trouble.win = win;
  return ` They are ${n_many(count(P.units), 'man', 'men')} now.${win === undefined ? '' : ` ${chance_word(win)}.`}`;
}
// Enough men to close a ring around walls, and to stay when they come out (starve)
const can_ring = (c, op) => {
  const q = c.places.get(op.to);
  return walled(c, q) && OPKINDS[op.kind].ways.includes('starve') && force(c, op) >= power(q.garrison) * 0.95;
};
function trouble(c, op) {
  // no letter had room yet: is it still so? Then they ask as soon as there is
  if (op.trouble?.mute && op.trouble.pick === undefined) {
    const { key } = op.trouble;
    if (!['changed', 'storm'].includes(key) && trouble_of(c, op) !== key) {
      op.trouble = null; // food has come, or those who came to help have turned back: they go on by themselves
      op.had = op.had.filter((k) => k !== key);
    } else if (ask_trouble(c, op)) {
      delete op.trouble.mute;
      op.trouble.pc = pc(c);
    } else if (!op.trouble.easy && mode_of(c, 'war') === 'me') return true; // your war: nobody else decides, and the time to answer has not begun
  }
  if (op.trouble) {
    // good news, or a chance that is still good: they march on while you think
    if (op.trouble.pick === undefined && pc(c) - op.trouble.pc < ANSWER) return !op.trouble.easy;
    const pick =
      op.trouble.pick ??
      (op.trouble.easy
        ? 'on'
        : op.trouble.key === 'storm'
        ? 'wait' // no word from you: never the storm
        : op.trouble.key === 'supply' || mode_of(c, 'war') === 'me'
        ? 'home'
        : !obeyed(op) && nature(c, op, sight(c, 'you', c.places.get(op.to)), force(c, op)) === 'home'
          ? 'home'
          : 'on');
    const silent = op.trouble.pick === undefined,
      mute = silent && op.trouble.mute,
      storm = op.trouble.key === 'storm',
      ring = storm && can_ring(c, op);
    if (mute && pick === 'on') say(c, op, `${trouble_words(c, op)}. There was no room to ask you, and they go on.`);
    // you said go on, and knew the chance: the same attack asks again only when it is clearly worse than that (three letters in eleven seconds before)
    const knew = op.trouble.win ?? op.low;
    if (!silent && pick === 'on' && knew !== undefined) {
      op.sure = 1;
      op.saw = { ...(op.saw || { men: op.seen.men, lvl: op.seen.lvl, n: 0 }), win: knew };
    }
    op.trouble = null;
    delete op.low;
    if (pick === 'home') return (called_off(c, op, mute ? 'There was no room to ask you, and they come home.' : silent ? 'You gave no word, and they come home.' : 'They come home.'), true);
    if (pick === 'wait' && ring) {
      change(c, op, 'starve'); // "Wait": the ring stays, nobody goes at the wall until you say so
      op.still = 1;
      if (silent) say(c, op, `${mute ? 'There was no room to ask you' : 'You gave no word'} at ${c.places.get(op.to).name}. They keep the ring closed and do not storm.`);
    } else if (pick === 'wait') {
      if (storm) op.had = op.had.filter((k) => k !== 'storm'); // half a day later they ask again, and do not storm by themselves
      op.rest = c.t + DAY / 2;
      for (const a of men_out(c, op)) if (a.path.length && !a.fight) order(c, op, { do: 'camp', army: a.id }); // on the march they go on by themselves after it
    }
    return true;
  }
  if (op.rest > c.t) return true;
  let key = trouble_of(c, op);
  if (key && op.had.includes(key)) key = '';
  if (key === 'odds' && op.sure && mine(op) && told_chance(op) - (chance_now(c, op) ?? 0) < FALLEN) {
    op.had.push(key);
    key = '';
  }
  const news = key ? null : changed(c, op);
  if (news) key = 'changed';
  if (!key) return false;
  if (!news) op.had.push(key);
  const name = c.places.get(op.to).name;
  if (!mine(op)) {
    finish(c, op, false, key === 'supply' ? 'hungry' : 'few');
    return true;
  }
  op.trouble = { key, pc: pc(c), ...(news && { text: news.text, win: news.win, easy: !news.low }) };
  if (!ask_trouble(c, op)) unasked(c, op);
  return !!op.trouble && !op.trouble.easy;
}
// 0 = three letters are open or you are in a fight. Then op.trouble.mute = 1: asked again at each turn, with the numbers of that moment
function ask_trouble(c, op) {
  const T = op.trouble,
    name = c.places.get(op.to).name,
    storm = T.key === 'storm',
    holds = storm ? 2 : T.easy ? 0 : 1; // good news holds nobody: it waits its turn like other letters
  if (!can_hold(c, holds || 1)) return 0;
  const news = T.key === 'changed';
  if (T.mute && storm) op.low = chance_now(c, op) ?? op.low;
  if (T.mute && news) {
    const N = changed(c, op);
    if (N) Object.assign(T, { text: N.text, win: N.win });
  }
  const words =
      T.text ||
      TROUBLE[T.key](name) +
        (T.key === 'odds' ? weaker_now(c, op) : storm && told_chance(op) - op.low >= FALLEN ? ` The chance has fallen since you gave the order: it was about ${chance_n(told_chance(op))} in 10.` : ''),
    cmd = (pick) => ({ do: 'op_choice', id: op.id, pick });
  return ask_player(c, {
    kind: 'op_trouble',
    size: 2,
    ...(holds && { holds }),
    ttl: ANSWER,
    text: storm ? `${words} Storm now? About ${chance_n(op.low)} in 10.` : `${words} What now?`,
    p: { ...(lead_of(c, op)?.p || c.places.get(op.to).p) }, // where they are now, not a hand on the marching army
    x: { op: op.id },
    options: [
      { id: 'on', text: storm ? 'Storm' : 'Go on', help: storm ? 'They go at it now.' : 'They do what was planned.', cmd: cmd('on') },
      storm && can_ring(c, op)
        ? { id: 'wait', text: 'Wait', help: 'The ring stays closed and hunger works. Nobody storms until you say so.', cmd: cmd('wait') }
        : { id: 'wait', text: news ? 'Wait here' : 'Wait', help: 'They stay in camp for half a day.', cmd: cmd('wait') },
      { id: 'home', text: storm ? 'Go home' : 'Come home', help: 'The attack is off. Nobody is lost.', cmd: cmd('home') },
    ],
  });
}
const trouble_words = (c, op) => (op.trouble.text || TROUBLE[op.trouble.key](c.places.get(op.to).name)).replace(/\.$/, '');
function unasked(c, op) {
  op.trouble.mute = 1;
  if (op.trouble.easy) {
    // good news: they march on
    say(c, op, `${trouble_words(c, op)}. They go on.`, 'good');
    return void (op.trouble = null);
  }
  for (const a of men_out(c, op)) if (a.path.length && !a.fight) order(c, op, { do: 'camp', army: a.id });
  say(c, op, `${trouble_words(c, op)}. They wait in camp for your word.`);
}
add_ask('op_trouble', { never: true, late: () => {}, gone: (c, q) => !c.ops?.some((o) => o.id === q.x.op && alive(o) && o.trouble) });

// ---------------------------------------------------------------- every other second
// ---------------------------------------------------------------- help for a surrounded capital
// You lie before the capital of a king: his field army comes home to break the ring, and a friend, or a neighbour who fears you, sends men as well: one, and
// one more for each capital that you hold already. They come when together they have a chance; else his people sit behind their walls and wait, as before.
const RING = { after: 25, again: 300, least: 0.7, fear: 25, near: 700, next: 460, groups: 6, most: 4 };
const sendable = (c, id, q) => who_can(c, id, q, { call: 1 }).slice(0, RING.groups).reduce((n, x) => n + x.pw, 0);
// { own, friends: [id], more, pw }: what may come to the capital q
export function ring_help(c, q) {
  const id = q.owner,
    out = { own: 0, friends: [], more: 0, pw: 0 };
  if (!c.full || c.age < 2 || !king(c, id)?.alive || q.id !== seat_id(c, id)) return out;
  out.own = sendable(c, id, q);
  const L = [];
  let held = 0;
  for (const [o, l] of c.lords) {
    if (o !== id && c.places.get(o)?.owner === 'you') held++;
    const s = o !== id && l.alive && c.places.get(l.seat);
    if (!s || s.siege || Wars.over_of(c, o) || at_war(c, o, id) || rel(c, o, 'you').truce > c.t || allies(c, 'you').includes(o)) continue;
    const friend = allies(c, id).includes(o),
      foe = at_war(c, o, 'you'),
      d = dist(s.p, q.p);
    // a close neighbour who is weaker than you knows that he may be the next
    if (d > RING.near || !(friend || foe || fear_of(c, o, 'you') >= RING.fear || (d < RING.next && strength(c, 'you') > strength(c, o) * 1.2))) continue;
    L.push([o, d * (friend ? 0.4 : foe ? 0.7 : 1)]);
  }
  L.sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1));
  for (const [o] of L) {
    if (out.friends.length >= Math.min(RING.most, 1 + held)) break;
    const n = sendable(c, o, q);
    if (n < 8) continue;
    out.friends.push(o);
    out.more += n;
  }
  out.pw = out.own + out.more;
  return out;
}
function ring_step(c) {
  if (!c.full || c.age < 2) return;
  for (const l of c.lords.values()) {
    const q = l.alive && c.places.get(l.seat),
      s = q?.siege;
    if (!s || s.by !== 'you' || q.owner !== l.id) continue; // also in the quiet years after a new age: they promise not to attack you, not to look on
    // the army that is nearest: the line on top of the page and the siege card show it
    const on = c.ops.filter((o) => alive(o) && o.kind === 'relief' && o.to === q.id && o.by !== 'you');
    if (!s.relief && on.length) {
      const a = on.flatMap((o) => men_out(c, o)).sort((x, y) => dist(x.p, q.p) - dist(y.p, q.p) || x.id - y.id)[0];
      if (a) s.relief = { army: a.id, t: c.t };
    }
    if (c.t - s.t < RING.after || (s.called && c.t - s.called < RING.again) || on.length) continue;
    const ring = [...c.armies.values()].reduce((n, a) => n + (a.owner === 'you' && dist(a.p, q.p) < q.rim + 60 ? pw_of(c, a) : 0), 0),
      stop = (id) => {
        for (const o of c.ops) if (alive(o) && o.by === id && !['relief', 'fort'].includes(o.kind)) c.do({ do: 'op', by: id, id: o.id, what: 'stop' });
      },
      H = ring_help(c, q);
    s.called = c.t;
    // whoever is out on a raid of his own comes home for this
    stop(l.id);
    if (H.pw < ring * RING.least) continue;
    const why = { key: 'ring', text: `Help for ${q.name}` },
      send = (id) => c.do({ do: 'op_go', by: id, kind: 'relief', to: q.id, mode: 'leave', start: 'now', reason: why }).ok,
      who = [];
    for (const o of H.friends) {
      if (!at_war(c, o, 'you')) war_start(c, o, 'you', why);
      stop(o);
      if (send(o)) who.push(king(c, o).name);
    }
    if (send(l.id)) who.unshift('their own field army');
    if (who.length) c.tell('war', `${l.name} calls for help: ${list(who)} ${who.length > 1 ? 'come' : 'comes'} to break your ring around ${q.name}. Meet them, storm now, or go home.`, q.p, 'warn', 3);
  }
}
export function ops_step(c) {
  if (c.n % 100 < 20) ring_step(c);
  for (const o of c.ops) if (o.result?.fresh?.work) to_work(c, o);
  const L = c.ops.filter(alive);
  if (!L.length) return;
  L.sort((a, b) => a.at - b.at || a.id - b.id);
  for (const op of L.slice(0, Math.ceil(L.length / TURN))) turn(c, op);
}
function turn(c, op) {
  op.at = c.t;
  if (mine(op) && op.stage !== 'choose') {
    if (op.refused && c.t - op.refused > 60) return void failed(c, op, 'no_way');
    if (!op.refused) op.wait = null;
    now_of(op).text = op.wait?.text || WORDS[op.stage];
    if (op.armies.length) recruits(c, op);
  }
  if (!mine(op) && !king(c, op.by)?.alive) return void finish(c, op, false);
  // the promise of a new age (turn.js): whoever was still fighting when it began goes home when that is over
  if (!mine(op) && quiet(c) && c.places.get(op.to)?.owner === 'you' && !men_out(c, op).some((a) => a.fight)) return void called_off(c, op, 'Everybody comes home.');
  if (op.armies.length) {
    // those that fell or went into a town are gone
    const men = men_out(c, op);
    if (men.length) op.men = men_now(c, op);
    op.armies = men.map((a) => a.id);
    carts_in(c, op);
    eat(c, op);
    if (!op.armies.length && !['hold', 'home', 'stand'].includes(op.stage) && !(op.kind === 'fort' && op.stage === 'march')) {
      if (c.places.get(op.to).owner === op.by && op.kind !== 'relief') return enter(c, op, op.stages.length - 1);
      else return void failed(c, op, op.hit ? cause_of(c, op, op.hit.t) : 'few');
    }
  }
  if (op.hold) return void (mine(op) && wait_for(c, op, 'hold', 'They wait in camp, as you ordered'));
  const q = c.places.get(op.to);
  if (
    op.armies.length &&
    q.owner === op.by &&
    ['march', 'depot', 'camp', 'choose'].includes(op.stage) &&
    ['take', 'siege', 'raid', 'blockade'].includes(op.kind)
  ) {
    // an empty place opened to them as they came, or somebody else of ours was there first
    if (op.gone && op.kind !== 'raid' && op.armies.some((id) => dist(c.armies.get(id).p, q.p) < q.rim + 30))
      return enter(c, op, op.stages.length - 1);
    return void finish(c, op, true, '', `${q.name} is ours already. The men come home.`);
  }
  if (op.armies.length && (!mine(op) || op.gone || op.stage !== 'march') && trouble(c, op)) {
    if (!mine(op) || !alive(op)) return;
    if (op.trouble?.mute) wait_for(c, op, 'trouble', `They wait for your word: ${trouble_words(c, op)}`);
    else if (op.trouble) {
      op.wait = { key: 'trouble', text: `They ask you: ${trouble_words(c, op)}`, till: Math.round(c.t + Math.max(1, op.trouble.pc + ANSWER - pc(c)) * (c.play?.beat?.tempo || 1)), can: true, why: '' };
      Object.assign(now_of(op), { text: op.wait.text, eta: op.wait.till });
    } else if (op.rest > c.t) wait_for(c, op, 'rest', 'They rest in camp', op.rest);
    return;
  }
  if (['camp', 'choose', 'fight', 'stay'].includes(op.stage)) cart_out(c, op, q); // the first cart ends the wait for food, the others follow
  for (let k = 0; k < 6 && STAGE[op.stage](c, op) && alive(op); k++) {
    const i = at_stage(op) + 1;
    if (i >= op.stages.length) return void finish(c, op, true);
    enter(c, op, i);
    // yours do not stand about for a step where nothing is to be done: no engines, no food to wait for, nothing to ask
    if (!mine(op) || !['make', 'depot', 'camp', 'choose', 'fight', 'hold'].includes(op.stage)) return;
    now_of(op).text = WORDS[op.stage];
  }
}
on_slot('ops_step', ops_step);

// Peace, a truce, a promise of help or an oath: what one of the two has under way against the other turns home.
const ATTACKS = ['storm', 'siege', 'surround', 'raid'];
function turns_back(c, by, foe, peace) {
  let n = 0;
  for (const op of [...(c.ops || [])])
    if (op.by === by && alive(op) && !['relief', 'fort'].includes(op.kind) && c.places.get(op.to)?.owner === foe) {
      n++;
      finish(c, op, false);
    }
  const theirs = (id) => c.armies.get(id)?.owner === foe;
  for (const a of [...c.armies.values()]) {
    if (a.owner !== by) continue;
    const f = a.fight && c.fights.find((x) => x.id === a.fight),
      o = a.order || {},
      at = c.places.get(f ? f.place : o.place)?.owner;
    if (f) {
      const s = f.a[0].includes(a.id) ? 0 : 1;
      if (at === by || !((s === 0 && at === foe) || f.a[1 - s].some(theirs))) continue; // who holds his own walls stays
      if (f.battle || f.far) c.do({ do: 'home', army: a.id, by });
      else c._leave(f, a);
    } else if (o.do !== 'home' && ((at === foe && (ATTACKS.includes(o.do) || (peace && o.do === 'march'))) || theirs(o.to))) c._home(a);
    else continue;
    n++;
  }
  return n;
}
on_event('ops', (c, e) => {
  const peace = e.kind === 'peace';
  if (!peace && e.kind !== 'yielded' && !(e.kind === 'deal' && ['truce', 'ally', 'defend'].includes(e.x?.kind))) return;
  const { by, to } = e;
  if (!by || !to) return;
  const a = turns_back(c, by, to, peace),
    b = turns_back(c, to, by, peace),
    mine = by === 'you' ? a : to === 'you' ? b : 0,
    them = by === 'you' ? b : to === 'you' ? a : 0,
    other = by === 'you' ? to : by;
  if (mine || them)
    c.tell(
      'peace',
      `${mine ? `Your soldiers turn back from ${c.who(other)}'s land${them ? ', and theirs from yours' : ''}.` : `${c.who(other)}'s soldiers turn back and go home.`}`,
      null,
      'good',
      2,
    );
});

// An army you give an order to is yours from then on (called by gate.js after every order of yours).
const FREE = new Set(['hero', 'engine', 'gear', 'plan', 'scout', 'refit']);
export function taken_by_hand(c, cmd) {
  if (!cmd.army || FREE.has(cmd.do) || !c.ops?.length) return;
  const op = op_of(c, cmd.army);
  if (!op) return;
  op.armies = op.armies.filter((id) => id !== cmd.army);
  const a = c.armies.get(cmd.army),
    left = men_out(c, op).length;
  c.tell(
    'council',
    `${a?.name || 'That army'} is yours now. The attack on ${c.places.get(op.to).name} ${left ? 'goes on without it' : 'is off'}.`,
    a?.p || null,
    '',
    1,
  );
  if (!left) finish(c, op, false);
}

// ---------------------------------------------------------------- for the pages: one line and a bar
// How long until they stand before the place: getting ready and the road, as the paper of the army counts it down (op_view). What they build there and the fight come after. Every page says this one, never a length of its own.
export const there_in = (T) => {
  const s = (T.ready || 0) + (T.march || 0);
  return s < 50 ? 'less than a minute' : s < 90 ? '1 min' : `${Math.round(s / 60)} min`;
};
// What scry.js is asked about a storm out of plan_attack(): the same words as the page of the plan (src/ui/plan.js question), so that every list says the same number
export function storm_question(c, P) {
  const g = P.go[0],
    p = (g && (g.army ? c.armies.get(g.army) : c.places.get(g.place))?.p) || c.places.get(seat_id(c, 'you'))?.p,
    { units, engines, hero } = P,
    who = { owner: 'you', units, engines, hero: hero || '', p };
  return { ...who, by: 'you', to: P.to, more: P.more || null, kind: 'storm', plan: plan_new(c, who, c.places.get(P.to), 'storm'), from: g?.place, armies: P.go.map((x) => x.army).filter(Boolean) };
}
export function op_view(c, op) {
  const S = now_of(op),
    i = at_stage(op),
    q = c.places.get(op.to),
    part = op.result ? 1 : clamp((c.t - S.t0) / Math.max(1, S.eta - S.t0), 0, 1);
  const w = !op.result && op.wait;
  return {
    wait: w ? { ...w, left: w.till ? Math.max(0, Math.round(w.till - c.t)) : 0 } : null, // what they wait for; can: 'op' what:'now' sends them on
    id: op.id,
    title: `${OPKINDS[op.kind].name}: ${pname(c, q)}`,
    text: op.result
      ? op.result.won
        ? 'Done'
        : op.result.cause
          ? `Failed: ${LAST[op.result.cause]}`
          : 'Called off'
      : op.hold
        ? 'They wait in camp, as you ordered'
        : S.text,
    bar: r2((i + part) / op.stages.length),
    left: op.result || (w && !w.till) ? 0 : Math.max(0, Math.round(S.eta - c.t)),
    men: op.armies.length || op.result ? men_out(c, op).reduce((n, a) => n + count(a.units), 0) : op.ready?.have || 0,
    p: q.p,
    stages: op.stages,
  };
}

// "They build 2 ladders and 1 ram, about 2 min": the same words on every page
export function op_line(c, op) {
  const V = op_view(c, op);
  return V.text + (V.left > 5 ? `, about ${min_of(V.left)}` : '');
}
// An attack of yours that gets ready, for the line at the top: {id, text, go, p, hot}
export function prep_line(c) {
  const mute = (o) => o.trouble?.mute && !o.trouble.easy, // or one that waits for your word while no letter has room
    op = c.ops?.find((o) => alive(o) && mine(o) && mute(o) && o.wait) || c.ops?.find((o) => alive(o) && mine(o) && o.stage === 'gather' && !o.armies.length && o.wait);
  if (!op) return null;
  const q = c.places.get(op.to),
    hot = ['grown', 'trouble'].includes(op.wait.key) || !!op.wait.still;
  return { id: 'op:' + op.id, text: `Attack on ${q.name}: ${op_line(c, op)}`, go: 'army:op:' + op.id, p: q.p, at: 0, of: 1, hot, tag: 'War' };
}
// your attack on a place that is under way
export const op_at = (c, to) => c.ops?.find((o) => alive(o) && mine(o) && o.to === to) || null;

// ---------------------------------------------------------------- orders
const PICKS = ['storm', 'starve', 'on', 'wait', 'home'],
  MODES = ['lead', 'watch', 'leave'];
const words_ok = (c, cmd, by) => {
  const q = c.places.get(cmd.to);
  if (!q) return 'Choose a place first.';
  if (by === 'you' && !known_place(c, q.id)) return 'Nobody knows that place yet.';
  if (cmd.kind !== undefined && !Object.hasOwn(OPKINDS, cmd.kind)) return 'Nobody knows that kind of attack.';
  if (cmd.way && !OPKINDS[cmd.kind || kind_for(c, q)].ways.includes(cmd.way)) return 'That cannot be done there.';
  if (cmd.armies !== undefined && cmd.armies !== null && (!Array.isArray(cmd.armies) || cmd.armies.length > MOST)) return 'Choose who goes.';
  if (!['relief', 'fort'].includes(cmd.kind) && q.owner === by) return `${q.name} is already ${by === 'you' ? 'yours' : 'held'}.`;
  return '';
};
const find = (c, cmd, by) => c.ops?.find((o) => o.id === cmd.id && o.by === by && alive(o));
export const OPS_ops = {
  weight: { op_plan: 0, op_go: 3, op: 1, op_choice: 2 },
  op_plan(c, cmd, by) {
    if (!c.full) return no('There is no council yet.');
    const bad = words_ok(c, cmd, by);
    if (bad) return no(bad);
    const o = { way: cmd.way, bold: !!cmd.bold, kind: cmd.kind, armies: cmd.armies || null, strategy: cmd.strategy, hand: cmd.hand },
      plan = plan_attack(c, by, cmd.to, o);
    if (!plan) return no('That cannot be planned.');
    return { ok: true, why: plan.wait, detail: { plan }, act: () => void (by === 'you' && (c.council.draft = plan)) };
  },
  op_go(c, cmd, by) {
    if (!c.full) return no('There is no council yet.');
    const D = by === 'you' && (!cmd.to || c.council.draft?.to === cmd.to) ? c.council.draft : null,
      x = { ...(D && { to: D.to, way: D.way, bold: D.bold, kind: D.kind, armies: D.armies, strategy: D.strategy }), ...cmd };
    if (!x.to) return no('Make a plan first.');
    const at = c.places.get(x.to);
    if (by === 'you' && at && STRATS[cmd.battle?.strat || cmd.strategy]?.quiet) {
      // no storm was asked for: they starve them, or they do not go
      if (!OPKINDS[x.kind || kind_for(c, at)]?.ways.includes('starve')) return no('Nobody can starve them there: it has no wall to close a ring around. Choose another plan.');
      x.way = 'starve';
    }
    const bad = words_ok(c, x, by);
    if (bad) return no(bad);
    if (cmd.mode !== undefined && !MODES.includes(cmd.mode)) return no('Lead, watch or leave it to the general?');
    if (cmd.start !== undefined && !['now', 'ready'].includes(cmd.start)) return no('Now, or when all is ready?');
    if (by !== 'you' && c.places.get(x.to)?.owner === 'you' && quiet(c)) return no('Not in the quiet years after a new age.');
    const on = c.ops.find((o) => alive(o) && o.by === by && o.to === x.to);
    if (on) return { ...no(`Your men are on it already: ${c.places.get(x.to).name}.`), cure: { text: 'Show me', go: 'army:op:' + on.id } };
    if (by === 'you' && cmd.hand === 'council' && !cmd.prop && aim_of(c, 'war') === 'yours') return no('The general waits for your plan.');
    const plan = plan_attack(c, by, x.to, { ...x, hand: cmd.hand }),
      yours = by === 'you' && (cmd.hand !== 'council' || !!cmd.prop),
      now = cmd.start === 'now' || by !== 'you';
    if (!plan) return no('That cannot be planned.');
    if (!OPKINDS[plan.kind].stages.every((s) => STAGE[s])) return no('We cannot do that yet.');
    // Nobody but you may do the same again that went wrong, and you only when you say "now"
    if (!plan.can && !(yours && !now && !plan.blocked && plan.needs[0]?.fix)) return no(plan.wait || 'That cannot be done.');
    if (now && !yours && !plan.ok) return no(plan.wait);
    return {
      ok: true,
      why: plan.wait,
      detail: { plan },
      act: () => {
        const same =
            D && x.way === D.way && x.kind === D.kind && !!x.bold === D.bold && JSON.stringify(x.armies || null) === JSON.stringify(D.armies),
          // yours: only what stood in the plan you were shown. The general's own attack and those of kings: what they planned
          // a question of the general that you said yes to: what stood in the question, and not more than it takes today.
          asked = (cmd.moves || []).flatMap((m) =>
            plan.moves.filter((w) => w.do === m.do && row_of({ moves: [m] }, w)).map((w) => ({ ...w, n: Math.min(w.n, m.n) })),
          ),
          // a Go without that plan on the table (the drawer, a list, a test player): the one just counted, for the chance shown is the chance of all of it
          moves = yours && cmd.prop ? asked : yours && same ? D.moves : plan.moves;
        if (by === 'you') c.council.draft = null;
        const op = begin(c, by, plan, cmd, moves);
        if (cmd.reason) op.ask.reason = cmd.reason; // why a king goes to war: {key, text}, wars.js
        return { id: op.id };
      },
    };
  },
  op(c, cmd, by) {
    const op = find(c, cmd, by),
      a = op && men_out(c, op),
      over = !op && c.ops?.find((o) => o.id === cmd.id && o.by === by && o.result?.fresh);
    if (over && cmd.what === 'keep') return { ok: true, act: () => void delete over.result.fresh };
    if (over && cmd.what === 'work') return { ok: true, act: () => void ((over.result.fresh.work = 1), to_work(c, over)) };
    if (!op) return no('That attack is over.');
    const q = c.places.get(op.to);
    if (cmd.what === 'stop') return { ok: true, act: () => void called_off(c, op, 'Everybody comes home.') };
    if (cmd.what === 'hold') {
      if (op.hold) return no('They wait already.');
      if (a.some((x) => x.fight)) return no('They are in the middle of a fight.');
      return {
        ok: true,
        act: () => {
          op.hold = 1;
          if (mine(op)) wait_for(c, op, 'hold', 'They wait in camp, as you ordered');
          for (const x of a) if (x.path.length) order(c, op, { do: 'camp', army: x.id });
        },
      };
    }
    if (cmd.what === 'more') {
      const m = op.wait?.more;
      if (!m) return no('Nobody else can be raised for it now.');
      return {
        ok: true,
        act: () => {
          const row = raised(op).find((x) => x.place === m.place && x.kind === m.kind);
          if (row) Object.assign(row, { n: (row.used || 0) + m.n, gold: (row.paid || 0) + m.gold, left: m.left, keep: m.keep });
          else op.moves.push({ do: 'raise', ...m, used: 0 });
          op.deal.foe = op.wait.foe;
          op.fix_t = 0;
          turn(c, op);
        },
      };
    }
    if (cmd.what === 'now') {
      const w = op.wait;
      if (!w) return no('They are on it already.');
      if (!w.can) return no(w.why || 'Nobody can go yet.');
      const bare = ['make', 'wood'].includes(w.key) && walled(c, q) && !a.some((x) => count(x.engines));
      return {
        ok: true,
        why: bare ? 'They go without ladders. The walls will cost many men.' : '',
        act: () => {
          op.hold = op.rest = 0;
          if (op.trouble) return void (op.trouble.pick = 'on');
          if (op.stage === 'gather') {
            op.ask.start = 'now';
            op.ask.only = 1;
            return void set_out(c, op);
          }
          if (op.stage === 'choose') {
            op.asked = 2;
            op.answer = op.way;
          } else if (w.key !== 'hold' && w.key !== 'rest') op.rush = 1;
          else if (op.stage === 'march' && op.gone) for (const x of a) go_there(c, op, x, q);
          turn(c, op);
        },
      };
    }
    if (cmd.what === 'go') {
      if (!op.hold) return no('They are on it already.');
      return {
        ok: true,
        act: () => {
          op.hold = 0;
          op.wait = null;
          if (op.stage === 'march' && op.gone) for (const x of a) go_there(c, op, x, q);
        },
      };
    }
    if (cmd.what === 'mode')
      return MODES.includes(cmd.x) ? { ok: true, act: () => void (op.mode = cmd.x) } : no('Lead, watch or leave it to the general?');
    if (cmd.what === 'way') {
      if (!OPKINDS[op.kind].ways.includes(cmd.x)) return no('That cannot be done there.');
      if (cmd.x === op.way) return no('That is what they do now.');
      if (a.some((x) => x.fight)) return no('They are in the middle of a fight.');
      const t = may_repeat(c, by, {
        ...op,
        way: cmd.x,
        foe: op.seen.pw,
        engines: cmd.x === 'storm' ? { ...tools_for(c, op), ...op.engines } : {},
        food_k: 1,
      });
      return {
        ok: true,
        why: t.ok ? '' : t.why,
        act: () => {
          change(c, op, cmd.x);
          op.ask.way = cmd.x;
          if (cmd.x === 'starve') op.still = 1;
          else if (cmd.sure) op.sure = 1; // the chance stood on the button
          turn(c, op);
        },
      };
    }
    return no('Stop, wait, go on, another way?');
  },
  op_choice(c, cmd, by) {
    const op = find(c, cmd, by);
    if (!op) return no('That attack is over.');
    if (cmd.pick === 'plan') {
      // the planning page: another plan on the way
      if (!(by === 'you' && cmd.battle?.put && cmd.battle.strat && op.armies.every((id) => !c.armies.get(id)?.fight))) return no('They are fighting already.');
      const hunger = !!STRATS[cmd.battle.strat]?.quiet;
      if (hunger && !OPKINDS[op.kind].ways.includes('starve')) return no('Nobody can starve them there.');
      return {
        ok: true,
        why: !hunger && op.way === 'starve' ? 'They keep the ring closed and use it when you say storm.' : '',
        act: () => {
          if (hunger) {
            // "Let them go hungry. No storm": the ladders are left, the ring closes, and nobody storms until you say so
            change(c, op, 'starve');
            op.ask.way = 'starve';
            op.still = 1;
            if (op.trouble?.key === 'storm') op.trouble.pick = 'wait';
          }
          plan_open(c, Object.assign(op, { battle: structuredClone(cmd.battle) }));
          if (hunger && op.stage !== 'choose') turn(c, op);
        },
      };
    }
    if (!PICKS.includes(cmd.pick)) return no('Which answer?');
    if (op.trouble && !(op.trouble.easy && op.stage === 'choose'))
      return ['on', 'wait', 'home'].includes(cmd.pick) ? { ok: true, act: () => void (op.trouble.pick = cmd.pick) } : no('Go on, wait or come home?');
    if (op.stage !== 'choose') return no('Nobody waits for an answer there.');
    const way = cmd.pick === 'on' ? op.way : cmd.pick;
    if (['storm', 'starve'].includes(way) && !OPKINDS[op.kind].ways.includes(way)) return no('That cannot be done there.');
    return {
      ok: true,
      act: () => {
        op.asked = 2;
        op.answer = way;
        if (way === 'storm' || way === 'starve') change(c, op, way);
        if (way === 'starve') op.still = 1;
      },
    };
  },
};

// ---------------------------------------------------------------- what the general thinks of by himself (council/think.js)
// Never while "Your plans only" is ticked. weak: free places and enemies, where it is easy. strong: whoever has the most land comes first.
add_ideas('war', (c, { aim }) => {
  if (aim === 'yours' || c.ops.some((o) => alive(o) && mine(o))) return [];
  const h = c.places.get(seat_id(c, 'you')),
    big = [...c.lords.values()]
      .filter((l) => l.alive && rel(c, 'you', l.id).met)
      .sort((a, b) => (b.share || 0) - (a.share || 0) || (a.id < b.id ? -1 : 1))[0]?.id,
    first = (q) => (aim === 'strong' && q.owner === big ? 0 : 1),
    L = c
      ._list()
      .filter(
        (q) => q.owner !== 'you' && known_place(c, q.id) && (!king(c, q.owner) || at_war(c, 'you', q.owner) || (aim === 'strong' && q.owner === big)),
      )
      .sort((a, b) => first(a) - first(b) || dist(a.p, h.p) - dist(b.p, h.p) || (a.id < b.id ? -1 : 1))
      .slice(0, 6),
    out = [];
  // one place a thought, the next one ten seconds later: a plan is dear
  for (const q of L.length ? [L[Math.floor(c.t / 10) % L.length]] : []) {
    const P = plan_attack(c, 'you', q.id, { hand: 'council' });
    if (!P?.ok || P.war.word || P.odds.mid < (aim === 'strong' ? 0.6 : 0.7) * TRUE) continue;
    const men = P.go.reduce((n, g) => n + g.men, 0),
      food = P.moves.find((m) => m.do === 'cart')?.n || 0;
    out.push({
      act: { do: 'op_go', to: q.id, way: P.way, start: 'now', moves: P.moves },
      worth: Math.round(P.odds.mid * 60 + (first(q) ? 0 : 15) - P.days * 4),
      why: {
        id: 'war',
        text: `${q.name}: ${n_many(men, 'man goes', 'men go')}, the chance is ${Math.round(P.odds.mid * 100)} in 100${food ? `, and ${food} food follows them` : ''}.`,
        say: `Began the attack on ${q.name}`,
        ask: `Attack ${q.name} with ${n_many(men, 'man', 'men')}${food ? ` and ${food} food` : ''}?`,
        bad: 45,
        key: 'attack:' + q.id,
      },
    });
  }
  return out;
});

// A test player: takes the nearest place he has a fair chance at, by plan. turtle and builder do not.
export function bot_ops(c, style = 'steady') {
  if (['idle', 'turtle', 'builder'].includes(style) || c.ops.some((o) => alive(o) && mine(o))) return false;
  const h = c.places.get(seat_id(c, 'you')),
    L = c
      ._list()
      .filter(
        (q) =>
          q.owner !== 'you' && q.kind !== 'site' && known_place(c, q.id) && !(king(c, q.owner) && !at_war(c, 'you', q.owner) && style !== 'raider'),
      )
      .sort((a, b) => dist(a.p, h.p) - dist(b.p, h.p))
      .slice(0, 4);
  for (const q of L) {
    const P = c.preview({ do: 'op_plan', to: q.id }).plan;
    if (P?.ok && P.odds.mid >= (style === 'raider' ? 0.55 : 0.65) * TRUE)
      return c.do({ do: 'op_plan', to: q.id }).ok && c.do({ do: 'op_go', to: q.id, start: 'now' }).ok;
  }
  return false;
}
void stands;
void guard_need;
