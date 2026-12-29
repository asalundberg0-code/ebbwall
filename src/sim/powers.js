// The four buttons of a fight and what they do (docs/full/war.md 8.1, 8.3). The same four in every fight that has a plan, for you and for kings.
//
// For the page (FIGHTBAR), the general and the report:
//   b.powers(side) -> four rows, always in this order: rally, charge, reserve, and the fourth button. The same face as at sea.
//     { id, name, words, key, ok, why, wait, left, good, strike, delay, r, more }
//     ok: may be pressed now · why: what is missing, a sentence · wait: seconds until it is ready · left: uses left, 9 = no end
//     good: this is a right moment for it (the thin gold line) · strike: it falls on a place: show a ring of radius r, ask for p
//     delay: seconds between the word and the blow · more: on the fourth row only, the other tricks this side has, as rows of the same kind
//   b.order({ do: 'power', power: id, p?, q?, z?, group?, groups? }, side) -> { ok, why, n }
//     p: a place · q: the other end of a run of bombs · z: a zone · group: an enemy group · groups: which of ours charge. All may be left out: the best is taken.
//   b.strikes = [{ do, side, p, r, at }]: what is on its way. Whoever sees the ring may walk out of it.
//   events: rally {side, p, r, n} · charge {group, to, p} · power {power, side, p, n} · mark {do, side, p, r, at} · flyby {role, side, from, to, n, lost} · orbital {side, p}
//   b.report(), only in fights with a plan, the same words as at sea:
//     strat: ['', ''] · line: [[share, share], ...] strength of both every 5 s, 1 = all that came
//     turns: [{ t, text, side, d }] at most 4, in order; side = whom it helped
//     powers: [{ t, side, id, text, n, paid }] paid: 1 it paid, 0 no difference, -1 it cost more than it gave
//     why: [{ text, n, key, side }] as ever, with the key of deeds.js for the lesson
//     sup: [{ do: times }, { do: times }] help from outside that was used up
import { n_many } from './leaf.js';
import { row_of } from './units.js';
import { AGE_K } from './eras.js';
import { blast, smoke, pinned, FIGHT } from './ranged.js';
import { has_plan, tale, tally, say, own, they, folk, strength, tale_step } from './deeds.js';

// What stands higher up and must not be imported from here: far.js hands it over, as to general.js.
// var and a function, because far.js may fill it before this line runs
var up_ = { far_battle: null, far_plus: null, ...up_ };
export function powers_know(o) {
  up_ = Object.assign(up_ || {}, o);
}

export const POWERS = {
  rally: { name: 'Rally', words: 'Stops fleeing men. Best when your line breaks.', key: 'Z', again: 60 },
  charge: { name: 'Charge', words: 'They run in. Best from the side or behind.', key: 'X', again: 45 },
  reserve: { name: 'Send the reserve', words: 'Fresh men go where you are weakest. Once.', key: 'C', uses: 1 },
  volley: { name: 'Volley', words: 'All shoot at once. Best when they are close.', key: 'V', again: 40, from: 1 },
  smoke: { name: 'Smoke', words: 'Hides your men from shots for 20 seconds.', key: 'V', again: 20, uses: 2, from: 3, strike: true, delay: 3, r: 9 },
  barrage: { name: 'Barrage', words: 'Guns far behind you fire on one place.', key: 'V', again: 25, from: 3, strike: true, delay: 6, r: 6 },
  airstrike: { name: 'Air strike', words: 'Planes drop bombs along a line.', key: 'V', again: 25, from: 4, strike: true, delay: 14, r: 7 },
  shipfire: { name: 'Ship guns', words: 'Your fleet fires from the sea.', key: 'V', again: 25, from: 1, strike: true, delay: 8, r: 6 },
  paradrop: { name: 'Drop', words: 'Your reserve lands where you point.', key: 'V', again: 0, from: 5, strike: true, delay: 20, r: 5 },
  missile: { name: 'Missile', words: 'One great blow. Breaks walls.', key: 'V', again: 30, from: 5, strike: true, delay: 25, r: 4 },
  drones: { name: 'Drones', words: 'They hunt guns and machines.', key: 'V', again: 25, from: 6, strike: true, delay: 8, r: 8 },
  orbital: {
    name: 'Strike from orbit',
    words: 'Burns everything under the beam. Your men too.',
    key: 'V',
    again: 30,
    from: 7,
    strike: true,
    delay: 12,
    r: 6,
  },
};

// What each does. rally: who falls back gets clear of the enemy (clear tiles, most seconds), then stands for secs: strikes x harm, is hurt x firm · crash: how much more it frightens than horses who just ride in · shake: a charge has worked when its target has lost this share of its nerve · look: seconds after which we judge whether it paid
export const POWER = {
  steady: { from: 3, k: 0.55, wide: 22 }, // where guns decide, men who hear a word in time keep low and get on: hurt x k, not pinned, heard so far
  answer: { near: 16, harm: 1.6, secs: 20, nerve: 0.15 }, // to a question of the general, by you
  general: [0, 0.1, 0.2, 0.3, 0.4, 0.52, 0.64, 0.76, 0.88, 1], // what a general of skill 1 to 10 calls out by himself does so much of what your own word does: rally, charge, reserve. On both sides, and the same in every trial fight behind a shown chance
  look: 15,
  rally: { near: 16, nerve: 0.25, pause: 2.5, harm: 1.6, secs: 25, firm: 0.35, clear: 14, most: 10, all: 1.6, long: 18, part: 0.14 },
  charge: { reach: 24, front: 1.5, side: 2.2, secs: 12, tired: 0.25, fail: 0.1, shake: 0.2, most: 3, crash: 1.5, wide: 9, fear: 0.2 },
  reserve: { harm: 1.2, secs: 10, near: 12, nerve: 0.1, run: 25, tired: 0.4, call: 24, early: 0.75, spent: 30, all: 1.5, long: 18 },
  // close: from here their shots do harm x, from further off they frighten only so much: far, and hit so much less: wild · load: their next shot takes so many times longer
  volley: { pin: 0.55, nerve: 0.1, load: 2, men: 6, close: 10, harm: 2.5, far: 0.2, wild: 0.3 },
};
// Help from outside. dmg in the scale of age 1, before FIGHT.burst: many small shells need more than war.md 8.3 says, or nobody falls · n blows over `secs` · wide: how far from the middle they fall · sky: can be shot down on the way · own: share of the harm to our own men
const STRIKES = {
  barrage: { n: 12, secs: 10, dmg: 100, own: 0.7, r: 2.2, wide: 5, key: 'barrage' },
  shipfire: { n: 10, secs: 8, dmg: 90, own: 0.7, r: 2.4, wide: 5, key: 'ship' },
  airstrike: { n: 4, secs: 1.2, dmg: 170, own: 0.7, r: 2.5, line: 12, key: 'air', sky: true, role: 'bomber' },
  missile: { n: 1, secs: 0, dmg: 420, own: 0.7, r: 4, wide: 0.5, wall: 3, key: 'air', sky: true },
  drones: { n: 12, secs: 20, dmg: 100, r: 1, hunt: true, key: 'drones', sky: true, role: 'drone' },
  orbital: { n: 1, secs: 0, dmg: 1500, r: 6, wide: 0, wall: 99, own: 0.25, key: 'orbit' },
  paradrop: { n: 1, secs: 0, key: 'air', sky: true, role: 'lift' },
  smoke: { n: 1, secs: 0 },
};
const HELP = ['orbital', 'missile', 'drones', 'paradrop', 'airstrike', 'shipfire', 'barrage'], // the strongest first
  DIE = 10,
  V = (x, y) => ({ x, y }),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  no = (why) => ({ ok: false, why }),
  up = (g) => g.alive > 0 && !g.quit && g.state !== 'rout',
  stands = (g) => up(g) && g.state !== 'back',
  heart = (g) => g.nerve / (g.nerve0 || 0.6),
  shoots = (b, g) => !g.engine && b.u_range[b.kind[g.men[0]]] > 0,
  role = (g) => row_of(g.kind)?.role || '',
  mine = (b, s) => b.groups.filter((g) => g.side === s && up(g)),
  foes = (b, s) => b.groups.filter((g) => g.side === 1 - s && up(g));

// b.pw: what was used when, what still has to be judged. Made anew when a saved fight is played again, so it needs no place in the save.
const pw = (b) => (b.pw ||= { used: [{}, {}], open: [], log: [], sup: [{}, {}], plan: [0, 0] });
const used = (b, s, id) => pw(b).used[s][id] || { t: -999, n: 0 };
const age_of = (b, s) => (b.age_ ||= [0, 1].map((x) => Math.max(1, ...Object.keys(b.tally[x].came).map((k) => row_of(k)?.age || 1))))[s];

// ---------------------------------------------------------------- the four rows

const PLAIN = ['rally', 'charge', 'reserve'];
// The tricks a side has for its fourth button, best first. What the plan names stands before all others.
function tricks(b, s) {
  const plan = b.sides[s].plan?.sup?.map((q) => q.do) || [],
    sup = (b.sides[s].sup || []).filter((q) => !q.why_not && q.uses > 0).map((q) => q.do),
    out = HELP.filter((id) => sup.includes(id));
  if (age_of(b, s) >= POWERS.smoke.from && b.groups.some((g) => g.side === s && role(g) === 'engineer')) out.push('smoke');
  out.push('volley');
  return out.sort((x, y) => (plan.includes(x) ? 0 : 1) - (plan.includes(y) ? 0 : 1));
}
const uses_of = (b, s, id) => (HELP.includes(id) ? b.sides[s].sup?.find((q) => q.do === id)?.uses || 0 : POWERS[id].uses || 0);
function row(b, s, id) {
  const P = POWERS[id],
    u = used(b, s, id),
    most = uses_of(b, s, id),
    left = most || HELP.includes(id) ? Math.max(0, most - u.n) : 9,
    wait = P.again && left ? Math.max(0, u.t + P.again - b.t) : 0,
    why =
      b.over !== ''
        ? 'The fight is over.'
        : !left
          ? 'Used up, not again in this fight.'
          : wait > 0
            ? `Again in ${Math.ceil(wait)} seconds.`
            : CAN[id]
              ? CAN[id](b, s)
              : '';
  const name = id === 'volley' && age_of(b, s) === 1 ? 'All bows at once' : P.name;
  return {
    id,
    name,
    words: P.words,
    key: P.key,
    ok: !why,
    why,
    wait,
    left,
    good: !why && wish(b, s, id).v >= 1,
    strike: !!P.strike,
    delay: P.delay || 0,
    r: P.r || 0,
  };
}
// A page may ask every frame: worked out anew twice a second, and when something was pressed.
export function powers_of(b, s) {
  if (!has_plan(b) || !(s === 0 || s === 1)) return [];
  const R = (b.rows_ ||= []),
    at = (b.tick / 10) | 0;
  if (R[s]?.at !== at) R[s] = { at, rows: rows_of(b, s) };
  return R[s].rows;
}
function rows_of(b, s) {
  const T = tricks(b, s),
    rows = T.map((id) => row(b, s, id)),
    i = Math.max(
      0,
      rows.findIndex((q) => q.left > 0),
    );
  return [...PLAIN.map((id) => row(b, s, id)), { ...rows[i], more: rows.filter((q, x) => x !== i) }];
}
export function power_ready(b, side, id) {
  if (b.sea) return !!b.powers(side).find((q) => q.id === id)?.ok;
  return has_plan(b) && has(b, side, id) && row(b, side, id).ok;
}
const has = (b, s, id) => (s === 0 || s === 1) && (PLAIN.includes(id) || tricks(b, s).includes(id));

// ---------------------------------------------------------------- who, where, and is it a good moment?

// The man who can call them: a hero who came and lives; without a hero the general, who is never far.
function caller(b, s) {
  const H = Object.values(b.heroes[s]);
  if (!H.length) return { p: null };
  const h = H.find((q) => q.state !== 'dead' && b.act[q.i] < DIE);
  return h ? { p: V(b.px[h.i], b.py[h.i]) } : null;
}
const weakest = (G) => G.reduce((a, g) => (!a || heart(g) < heart(a) ? g : a), null);
function hearers(b, s, z = '') {
  const G = mine(b, s).filter((g) => !g.engine),
    c = caller(b, s),
    p = c && (c.p || weakest(z && G.some((g) => g.zone === z) ? G.filter((g) => g.zone === z) : G)?.p);
  return p ? { p: V(p.x, p.y), G: G.filter((g) => dist(g.p, p) < POWER.rally.near) } : { p: null, G: [] };
}
const reserve_of = (b, s) => mine(b, s).filter((g) => g.zone === 'RS' && !g.engine && g.state === 'work' && g.busy < 0.15);
// Of a group that may charge: the best target within reach, and how good it is. 1 and more: do it.
function target_of(b, g, only = null) {
  let best = null;
  const horse = b._cls(g) === 4;
  for (const e of foes(b, g.side)) {
    const d = dist(e.p, g.p);
    if (e.engine || d > POWER.charge.reach || (only && e.id !== only.id)) continue;
    const q = V((g.p.x - e.p.x) / (d || 1), (g.p.y - e.p.y) / (d || 1)),
      ahead = q.x * e.dir.x + q.y * e.dir.y,
      spears = b._cls(e) === 1 && !shoots(b, e);
    let v = 0.35 + (ahead < -0.35 ? 0.8 : ahead < 0.3 ? 0.6 : 0);
    if (e.busy > 0.2) v += 0.25; // somebody holds them
    if (pinned(e)) v += 0.35;
    if (heart(e) < 0.66) v += 0.3;
    if (shoots(b, e)) v += 0.35;
    if (horse && spears && ahead > 0.3 && e.busy < 0.2) v -= 1; // straight onto their spears
    if (d < 4 || g.busy > 0.3) v -= 0.5; // no room to run
    v -= g.tired * 0.5 + (g.alive < e.alive * 0.4 ? 0.3 : 0) + (heart(g) < 0.5 ? 0.3 : 0);
    if (!best || v > best.v) best = { g, e, v };
  }
  return best;
}
// Your men behind the wall who stand on the ground, with an enemy they can walk up to: at your own word they charge too. A general keeps his at their posts.
const ready_to_run = (b, g) => {
  if (b._mind || !b.home || g.side !== 0) return false;
  if (g.men.filter((i) => b.act[i] < DIE && b.at[i] > 0).length > g.alive / 2) return false;
  const e = b._near_group(1, g.p, (q) => !q.engine && q.state !== 'back');
  return !!e && dist(e.p, g.p) <= POWER.charge.reach && b._joins(0, b._free_near(g.p), b._free_near(e.p));
};
const may_charge = (b, g) =>
  stands(g) &&
  !g.engine &&
  (g.free || ready_to_run(b, g)) &&
  g.kind !== 'mason' &&
  !pinned(g) &&
  heart(g) >= FIGHT.steps[1] &&
  b.t - (g.charged ?? -99) >= POWERS.charge.again;
// Storm troops and riders run in even where everybody has a gun; tanks stay out and shoot.
const runs_in = (b, g) => !shoots(b, g) || (['assault', 'raider', 'shock'].includes(role(g)) && row_of(g.kind)?.body !== 'steel');
const met = (b, s) => mine(b, s).some((g) => g.busy > 0.2 || heart(g) < 0.8); // before that a charge leaves the line for nothing
function chargers(b, s, only = null, e = null) {
  return (only || mine(b, s).filter((g) => g.zone !== 'RS' && runs_in(b, g) && !g.kind.startsWith('hero_') && !(b._mind && g.by === 'you')))
    .filter((g) => may_charge(b, g))
    .map((g) => target_of(b, g, e))
    .filter(Boolean)
    .sort((x, y) => y.v - x.v || x.g.id - y.g.id);
}
// Where a reserve is needed: the hole in our line, else the group that suffers most.
function trouble(b, s) {
  const F = foes(b, s).filter((e) => !e.engine),
    hole = b.groups.filter((g) => g.side === s && g.hole && b.t - g.hole.t < 20).sort((x, y) => y.hole.t - x.hole.t || x.id - y.id)[0];
  if (hole) return { p: hole.hole.p, v: 1.5, zone: hole.zone };
  const g = weakest(mine(b, s).filter((q) => stands(q) && q.zone !== 'RS' && !q.engine && F.some((e) => dist(e.p, q.p) < 14)));
  if (!g) return null;
  const e = weakest(F.filter((q) => q.busy > 0.1));
  if (e && heart(e) < 0.5 && heart(g) > 0.66) return { p: e.p, v: 1.1, zone: 'FC' }; // theirs gives way first: into it
  return { p: g.p, v: heart(g) < 0.66 ? 1.2 : 0.4, zone: g.zone || 'FC' };
}
// The men who can shoot together, and at whom.
function salvo_of(b, s, only = null) {
  const out = [];
  let ready = 0,
    all = 0;
  for (const g of mine(b, s)) {
    if (only?.length && !only.includes(g.id)) continue;
    if (g.engine || !shoots(b, g) || g.state === 'back' || (age_of(b, s) > 1 && !['line', 'shot'].includes(role(g)))) continue;
    const e = b._near_group(1 - s, g.p, (q) => !q.engine && dist(q.p, g.p) < b._range(g) * 0.95);
    if (!e) continue;
    const men = g.men.filter((i) => b.act[i] !== 3 && b.act[i] < DIE && b.ammo[i] !== 0);
    if (!men.length) continue;
    out.push({ g, e, men });
    all += men.length;
    for (const i of men) ready += clamp((b.cool[i] - b.t) / Math.max(1, b.u_every[b.kind[i]]), 0, 1); // still loading: what they gain by the word
  }
  return { out, all, gain: all ? ready / all : 0 };
}
// The best place for a strike: many of theirs, none of ours, and they stay where they are until it falls.
function aim(b, s, id, o = {}) {
  if (o.p) return { p: V(+o.p.x || 0, +o.p.y || 0), v: 1 };
  const r = (POWERS[id].r || 5) + 1,
    M = mine(b, s),
    F = foes(b, s).filter((e) => !(b.home && s === 0 && !e.men.length));
  if (id === 'smoke') {
    // before the men of ours who are shot at and have a way to go
    const g = b.groups[o.group] || M.filter((q) => !shoots(b, q) && !q.engine).sort((x, y) => need(y) - need(x) || x.id - y.id)[0] || M[0],
      e = g && F.filter((q) => shoots(b, q)).sort((x, y) => dist(x.p, g.p) - dist(y.p, g.p))[0];
    if (!g || !e) return null;
    const d = dist(e.p, g.p) || 1,
      k = Math.min(0.5, 10 / d);
    return { p: V(g.p.x + (e.p.x - g.p.x) * k, g.p.y + (e.p.y - g.p.y) * k), v: d > 10 ? need(g) : 0 };
  }
  let best = null;
  const men = (G, p, x) =>
      G.reduce((n, g) => n + (dist(g.p, p) < r + 8 ? g.men.filter((i) => Math.hypot(b.px[i] - p.x, b.py[i] - p.y) < x).length : 0), 0),
    pick = o.z ? F.filter((e) => e.zone === o.z) : o.group !== undefined ? F.filter((e) => e.id === o.group) : F;
  for (const e of pick.length ? pick : F) {
    const machine = ['steel', 'gun'].includes(row_of(e.kind)?.body) || e.engine;
    let v = men(F, e.p, r) * b.scale * (id === 'drones' ? (machine ? 3 : 0.3) : 1) - men(M, e.p, r + 3) * b.scale * (id === 'drones' ? 0 : 2);
    if (e.way && e.busy < 0.1) v *= 0.4;
    if (!best || v > best.v) best = { p: V(e.p.x, e.p.y), v, e };
  }
  if (best) best.v /= id === 'drones' ? 9 : 14;
  return best;
}
const need = (g) => (g.pin || 0) * 1.5 + (g.way ? 0.5 : 0) + (g.hurt_t > 0 && g.way ? 0.3 : 0);

// How good a moment this is for a power, by what everybody can see. 1 and more: do it. For the general of either side, the gold line and the tests.
export function wish(b, s, id) {
  if (id === 'rally') {
    const G = hearers(b, s).G,
      all = mine(b, s).reduce((n, g) => n + g.alive, 0) || 1;
    // by the men, not by the groups: three archers who run are no reason to call everybody
    return {
      v:
        G.reduce(
          (v, g) =>
            v +
            g.alive * ((g.state === 'back' ? 1 : heart(g) < 0.33 ? 0.8 : heart(g) < 0.66 ? 0.35 : g.busy > 0.2 ? -0.05 : 0) + (pinned(g) ? 0.2 : 0)),
          0,
        ) /
        (all * POWER.rally.part),
    };
  }
  if (id === 'charge') {
    const q = chargers(b, s)[0];
    return q ? { v: met(b, s) ? q.v : Math.min(0.6, q.v * 0.4), groups: [q.g.id], group: q.e.id } : { v: 0 };
  }
  if (id === 'reserve') return { v: reserve_of(b, s).length ? trouble(b, s)?.v || 0 : 0 };
  if (id === 'volley') {
    const q = salvo_of(b, s),
      near = q.out.some((x) => x.e.way && x.e.busy < 0.1 && dist(x.e.p, x.g.p) < POWER.volley.close);
    return { v: q.all < POWER.volley.men ? 0 : q.gain + (near ? 0.6 : 0.1) };
  }
  if (id === 'paradrop') {
    const e = foes(b, s).find((q) => shoots(b, q) && !mine(b, s).some((g) => dist(g.p, q.p) < 10));
    return e ? { v: 1, p: V(e.p.x, e.p.y) } : { v: 0 };
  }
  const a = aim(b, s, id);
  return a ? { v: a.v, p: a.p } : { v: 0 };
}
// The best thing to press now, or null: {id, v, ...what to send with the order}.
export function power_best(b, s) {
  let best = null;
  for (const id of [...PLAIN, ...tricks(b, s)])
    if (power_ready(b, s, id)) {
      const w = wish(b, s, id);
      if (w.v >= 1 && (!best || w.v > best.v)) best = { id, ...w };
    }
  return best;
}
// Why nobody can charge now: the true reason of those who are nearest to the enemy. "Too far" only where it is too far.
function no_charge(b, s) {
  const F = foes(b, s).filter((e) => !e.engine),
    near = (g) => F.reduce((d, e) => Math.min(d, dist(e.p, g.p)), Infinity),
    M = mine(b, s).filter((g) => !g.engine && g.kind !== 'mason' && near(g) <= POWER.charge.reach),
    L = M.filter((g) => runs_in(b, g) && !g.kind.startsWith('hero_')).sort((x, y) => near(x) - near(y) || x.id - y.id);
  if (!M.length) return 'Too far to charge. It works when an enemy is near and the way is free.';
  if (!L.length) return 'Only shooters are near them, and they do not charge. Shoot, or bring men with spears or swords.';
  const why = (g) =>
    g.state === 'back'
      ? 'They are falling back. Rally them first.'
      : b.t - (g.charged ?? -99) < POWERS.charge.again
        ? 'They have just charged and need to catch their breath.'
        : pinned(g)
          ? 'They lie flat under fire and cannot run.'
          : heart(g) < FIGHT.steps[1]
            ? 'They are too shaken to charge. Rally them first.'
            : g.zone === 'RS'
              ? 'Those near them are your reserve. Send the reserve.'
              : !g.free
                ? b.home && s === 0
                  ? 'They stand at their posts on the walls. Press Attack to send them out.'
                  : 'They are busy at the wall. It works in the open.'
                : 'They cannot run now.';
  return why(L[0]);
}
const CAN = {
  rally: (b, s) =>
    !caller(b, s)
      ? 'Your hero has fallen. Nobody can call them now.'
      : hearers(b, s).G.length
        ? ''
        : 'Nobody is near enough to hear. It works when your men are close together.',
  charge: (b, s) => (chargers(b, s).length ? '' : no_charge(b, s)),
  reserve: (b, s) =>
    !reserve_of(b, s).length
      ? 'Nobody is in reserve. Your plan puts them there before a fight.'
      : trouble(b, s) || foes(b, s).length
        ? ''
        : 'There is nobody left to fight.',
  volley: (b, s) => (salvo_of(b, s).all ? '' : 'Too far to shoot. It works when they come closer.'),
  smoke: (b, s) => (mine(b, s).some((g) => role(g) === 'engineer') ? '' : 'No engineers are left, so no more smoke in this fight.'),
  paradrop: (b, s) => (droppers(b, s).length ? '' : 'Nobody is waiting to be dropped.'),
};
const droppers = (b, s) => reserve_of(b, s).filter((g) => row_of(g.kind)?.drop);

// ---------------------------------------------------------------- pressing one

// Called by b.order({do:'power', power, ...}). Answers {ok, why, n}.
export function power_do(b, s, id, o = {}) {
  if (!Object.hasOwn(POWERS, id) || !has_plan(b) || !has(b, s, id)) return no('That cannot be done here.');
  const R = row(b, s, id);
  // groups chosen by hand may be bows, or have other ideas than ours
  if (!R.ok && !(id === 'charge' && o.groups?.length && R.left && !R.wait)) return no(R.why);
  tale(b);
  b.rows_ = null;
  const r = (DO[id] || strike)(b, s, o, id);
  if (!r.ok) return r;
  const u = (pw(b).used[s][id] ||= { t: 0, n: 0 });
  u.t = b.t;
  u.n++;
  if (HELP.includes(id)) pw(b).sup[s][id] = (pw(b).sup[s][id] || 0) + 1;
  if (r.text) {
    const q = { t: Math.round(b.t), side: s, id, text: r.text + '.', n: r.n || 0, paid: 0 };
    pw(b).log.push(q);
    pw(b).open.push({ q, key: r.key, worth: r.worth, at: b.t + (POWERS[id].delay || 0) + POWER.look, from: [strength(b, 0), strength(b, 1)] });
    say(b, s, r.text, r.p, 5);
  }
  return { ok: true, why: '', n: r.n || 0 };
}
// Men who fall back hear the call. With the enemy at their heels they get clear of him first: to turn round at once would be the end of them.
function call_back(b, g) {
  const Q = POWER.rally;
  g.word = word(b, g.side);
  g.nerve = Math.max(g.nerve, FIGHT.rally_nerve);
  g.called = b.t + Q.most;
}
function turning(b) {
  for (const g of b.groups) {
    if (!g.called) continue;
    if (g.state !== 'back' || !up(g)) g.called = 0;
    else if (b.t >= g.called || !foes(b, g.side).some((e) => !e.engine && e.state !== 'back' && dist(e.p, g.p) < POWER.rally.clear))
      stand_again(b, g);
  }
}
// They stand: for some seconds they strike harder and hardly give.
function stand_again(b, g) {
  const Q = POWER.rally;
  g.called = 0;
  b.rally(g);
  const k = g.word ?? 1;
  b.boost(g, part_of(Q.harm, k), Q.secs * k);
  g.broke = 0; // they may give way once more before they are gone for good
  g.firm = b.t + Q.secs * k;
}
// 1 for a word of the player (also his answer to a question), less for what a general thinks of himself.
const own_word = (b) => !b._mind || !!b.word_,
  word = (b, s) => (own_word(b) ? 1 : POWER.general[clamp(Math.round(b.minds?.[s]?.skill || 5), 1, 10) - 1]),
  part_of = (x, k) => 1 + (x - 1) * k;
// A word in time is heard by everybody around, not only by those who needed it.
function steady(b, g, secs, k) {
  if (age_of(b, g.side) < POWER.steady.from) return;
  g.pin = 0;
  g.steady = { k: part_of(POWER.steady.k, k), until: b.t + secs };
}
function lift(b, s, p, r, harm, secs, nerve, k = 1) {
  if (age_of(b, s) >= POWER.steady.from) r = Math.max(r, POWER.steady.wide);
  for (const g of mine(b, s)) {
    if (g.engine || g.state === 'back' || dist(g.p, p) > r) continue;
    g.nerve = Math.max(g.nerve, Math.min(g.nerve0 || 0.6, g.nerve + nerve));
    if (!(g.boost?.until > b.t && g.boost.k > harm)) b.boost(g, harm, secs);
    steady(b, g, secs, k);
  }
}
// Your answer to a question (general.js): the men about whom it was asked see whether it was a good one.
export function answered(b, s, p, right) {
  const Q = POWER.answer;
  if (right) lift(b, s, p, Q.near, Q.harm, Q.secs, Q.nerve);
  else for (const g of mine(b, s)) if (!g.engine && dist(g.p, p) < Q.near) g.nerve -= Q.nerve;
}
// "You" only when you said it yourself.
const caller_of = (b, s) => (s === b.you && !own_word(b) ? 'Your general' : they(b, s));
const DO = {
  rally(b, s, o) {
    const { p, G } = hearers(b, s, o.z),
      Q = POWER.rally,
      need = G.some((g) => g.state === 'back' || heart(g) < 0.33);
    let n = 0;
    for (const g of G) {
      const back = g.state === 'back';
      if (back) call_back(b, g);
      if (back || heart(g) < 0.66) n += g.alive * b.scale;
      g.nerve = Math.max(g.nerve, Math.min(g.nerve0 || 0.6, g.nerve + Q.nerve)); // nobody becomes braver than he came
      g.pin = 0;
      if (!back && !need) for (const i of g.men) if (b.act[i] < DIE) b.cool[i] = Math.max(b.cool[i], b.t) + Q.pause; // who stood well looks round, and misses a blow
    }
    if (need) lift(b, s, p, Q.near, part_of(Q.all, word(b, s)), Q.long, 0, word(b, s));
    b.events.push({ e: 'rally', side: s, p, r: Q.near, n });
    return {
      ok: true,
      n,
      p,
      key: 'rally',
      worth: n * 0.35,
      text: n ? `${caller_of(b, s)} rallied ${n_many(n, 'man', 'men')}` : `${caller_of(b, s)} called to men already holding firm`,
    };
  },
  charge(b, s, o) {
    const Q = POWER.charge,
      only = o.groups?.length ? [...new Set(o.groups)].map((id) => b.groups[id]).filter((g) => g && g.side === s) : null,
      to = o.group !== undefined ? b.groups[o.group] : null,
      L = chargers(b, s, only, to && to.side !== s && up(to) ? to : null);
    if (!L.length) {
      const g = only?.[0];
      if (g && pinned(g)) return no('They lie flat under fire and cannot run.');
      if (g && b.t - (g.charged ?? -99) < POWERS.charge.again) return no('They need to catch their breath.');
      if (g && heart(g) < FIGHT.steps[1]) return no('They will not go nearer.');
      return no('No enemy is near enough.');
    }
    const go = only ? L : L.filter((q, i) => !i || (i < Q.most && q.v >= 1));
    let n = 0;
    for (const { g, e } of go) {
      g.charged = b.t;
      b.push(g, part_of(Q.front, word(b, s)), part_of(Q.side, word(b, s)), Q.secs);
      send(b, s, g, { do: 'charge', group: e.id }, Q.secs);
      steady(b, g, Q.secs, word(b, s));
      pw(b).open.push({ charge: g.id, to: e.id, was: heart(e), at: b.t + Q.secs, fear: target_of(b, g, e)?.v >= 1 ? Q.fear * word(b, s) : 0 });
      n += g.alive * b.scale;
    }
    const { g, e } = go[0];
    return { ok: true, n, p: g.p, text: `${own(b, s)} ${folk(g.kind)} charged ${own(b, 1 - s).toLowerCase()} ${folk(e.kind)}` };
  },
  reserve(b, s, o) {
    const Q = POWER.reserve,
      all = reserve_of(b, s),
      some = all.filter((g) => o.groups?.includes(g.id)),
      G = some.length ? some : all,
      need = trouble(b, s) || { p: b._near_group(1 - s, G[0].p).p, zone: 'FC' },
      at = o.p ? { p: V(+o.p.x || 0, +o.p.y || 0), zone: need.zone } : need;
    let n = 0;
    for (const g of G) {
      const e =
        (o.group !== undefined && foes(b, s).find((q) => q.id === o.group)) ||
        b._near_group(1 - s, at.p, (q) => !q.engine) ||
        b._near_group(1 - s, at.p);
      g.zone = at.zone || 'FC';
      n += g.alive * b.scale;
      if (shoots(b, g)) send(b, s, g, { do: 'go', p: V(at.p.x - g.dir.x * 4, at.p.y - g.dir.y * 4), run: true }, Q.run);
      else send(b, s, g, { do: 'charge', group: e.id }, Q.run);
      if (need.v >= 1) steady(b, g, Q.run, word(b, s));
      pw(b).open.push({ fresh: g.id, p: V(at.p.x, at.p.y), at: b.t + Q.run, need: need.v >= 1, k: word(b, s) });
    }
    b.events.push({ e: 'power', power: 'reserve', side: s, p: V(at.p.x, at.p.y), n });
    return { ok: true, n, p: at.p, key: 'reserve', worth: n * 0.3, text: `${caller_of(b, s)} sent the reserve, ${n_many(n, 'man', 'men')}` };
  },
  volley(b, s, o) {
    const Q = POWER.volley,
      { out, all } = salvo_of(b, s, o.groups),
      hit = new Map();
    if (!all) return no('They are not near enough to shoot.');
    for (const { g, e, men } of out) {
      const focus = g.focus,
        near = dist(e.p, g.p) < Q.close;
      g.focus = e.id;
      if (!(g.boost?.until > b.t)) b.boost(g, near ? Q.harm : Q.wild, 0.9); // the whites of their eyes, or a shot into the smoke
      for (const i of men) {
        b.cool[i] = b.look_t[i] = b.t;
        if (b.act[i] === 4) b.act[i] = 0;
      }
      if (!hit.has(e)) hit.set(e, [0, Q.far]);
      hit.get(e)[0] += men.length;
      if (near) hit.get(e)[1] = 1;
      pw(b).open.push({ load: g.id, focus, at: b.t + 0.6 });
    }
    for (const [e, [n, share]] of hit) {
      const k = Math.min(1, (n * 2) / Math.max(1, e.alive)) * share;
      if (b.u_body[b.kind[e.men[0]]] !== 1) e.pin = Math.min(1, (e.pin || 0) + Q.pin * k);
      e.nerve -= Q.nerve * k;
    }
    const e = out[0].e;
    b.events.push({ e: 'power', power: 'volley', side: s, p: V(out[0].g.p.x, out[0].g.p.y), n: all * b.scale });
    return { ok: true, n: all * b.scale, p: e.p, text: `${caller_of(b, s)} fired all at once at ${own(b, 1 - s).toLowerCase()} ${folk(e.kind)}` };
  },
};
// Under this order for so long, whatever the general thinks: field.js asks g.sworn.
function send(b, s, g, o, secs) {
  const was = b._mind;
  b._mind = false;
  b.order({ ...o, groups: [g.id], auto: true }, s);
  b._mind = was;
  g.sworn = b.t + secs;
}
function strike(b, s, o, id) {
  const P = POWERS[id],
    S = STRIKES[id],
    a = aim(b, s, id, o);
  if (!a) return no('There is nothing to aim at.');
  const p = V(clamp(a.p.x, -58, 58), clamp(a.p.y, -58, 58)),
    x = { do: id, side: s, p, r: P.r, at: b.t + P.delay, n: S.n, hit: 0 };
  if (S.line) {
    // along their front, or where the player drew it
    const e = a.e || b._near_group(1 - s, p),
      d = o.q ? V(o.q.x - p.x, o.q.y - p.y) : e ? V(-e.dir.y, e.dir.x) : V(1, 0),
      l = Math.hypot(d.x, d.y) || 1;
    x.d = V(d.x / l, d.y / l);
  }
  if (id === 'paradrop') x.groups = droppers(b, s).map((g) => g.id);
  (b.strikes ||= []).push(x);
  b.events.push({ e: 'mark', do: id, side: s, p, r: P.r, at: x.at });
  const what =
    { smoke: 'laid smoke', paradrop: 'dropped men behind the line' }[id] ||
    `called ${{ airstrike: 'an air strike', orbital: 'a strike from orbit', shipfire: 'the ship guns', drones: 'drones', missile: 'a missile', barrage: 'a barrage' }[id]}`;
  return { ok: true, n: 0, p, text: `${they(b, s)} ${what}` };
}

// ---------------------------------------------------------------- what is on its way

const men_at = (b, s, p, r) => mine(b, s).flatMap((g) => g.men.filter((i) => b.act[i] < DIE && Math.hypot(b.px[i] - p.x, b.py[i] - p.y) < r));
// Share of what comes through the air that is shot down: their sky guns within 24 tiles (so that one in the middle of a line covers its end).
const stopped = (b, s, p) => {
  const sky = foes(b, s)
    .filter((g) => role(g) === 'sky' && dist(g.p, p) < 24)
    .reduce((n, g) => n + g.alive * b.scale, 0);
  return Math.min(0.8, sky * 0.12);
};
const domed = (b, s, p) => foes(b, s).some((g) => dist(g.p, p) < (row_of(g.kind)?.dome || 0));
function land(b, x) {
  const S = STRIKES[x.do],
    P = POWERS[x.do],
    k = AGE_K ** (Math.max(P.from, age_of(b, x.side)) - 1);
  if (x.i === undefined) {
    // the first of them
    x.i = 0;
    x.lost = 0;
    if (x.do === 'smoke') smoke(b, x.p, P.r, 20);
    if (S.sky) {
      const f = stopped(b, x.side, x.p),
        few = x.do === 'paradrop' ? 0 : S.n;
      for (let i = 0; i < few; i++) if (b.rnd() < f) x.lost++;
      if (x.do === 'paradrop') x.lost = f;
      const e = b._from(x.side),
        l = dist(e, x.p) || 1,
        u = x.d || V((x.p.x - e.x) / l, (x.p.y - e.y) / l);
      if (S.role)
        b.events.push({
          e: 'flyby',
          role: S.role,
          side: x.side,
          from: V(x.p.x - u.x * 60, x.p.y - u.y * 60),
          to: V(x.p.x + u.x * 60, x.p.y + u.y * 60),
          n: S.n,
          lost: few ? x.lost : 0,
        });
    }
    if (x.do === 'orbital') b.events.push({ e: 'orbital', side: x.side, p: x.p });
  }
  if (x.do === 'smoke') return true;
  if (x.do === 'paradrop') return drop(b, x);
  const i = x.i++;
  x.at += S.secs / S.n;
  if (i >= x.lost) {
    let p = x.p;
    if (S.line) p = V(x.p.x + x.d.x * S.line * ((i + 0.5) / S.n - 0.5) * 2 * 0.6, x.p.y + x.d.y * S.line * ((i + 0.5) / S.n - 0.5) * 2 * 0.6);
    else if (S.hunt) {
      const F = foes(b, x.side).filter((g) => g.men.length && dist(g.p, x.p) < 30),
        M = F.filter((g) => g.engine || ['steel', 'gun'].includes(row_of(g.kind)?.body)),
        g = (M.length ? M : F).sort((q, z) => dist(q.p, x.p) - dist(z.p, x.p) || q.id - z.id)[0];
      if (!g) return true;
      const j = g.men[Math.floor(b.rnd() * g.men.length)];
      p = V(b.px[j], b.py[j]);
    } else if (S.wide) {
      const a = b.rnd() * Math.PI * 2,
        r = S.wide * Math.sqrt(b.rnd());
      p = V(x.p.x + Math.sin(a) * r, x.p.y + Math.cos(a) * r);
    }
    const D = b.deed[x.side],
      was = D.shells || 0,
      hit = blast(b, V(clamp(p.x, -61, 61), clamp(p.y, -61, 61)), {
        r: S.r,
        dmg: S.dmg * k * (domed(b, x.side, p) ? 0.5 : 1),
        side: x.side,
        ...(S.wall ? { wall: S.wall } : null),
        ...(S.own ? { own: S.own } : null),
      }),
      v = (D.shells || 0) - was;
    D.shells = was; // counted under its own name
    x.hit += hit * b.scale;
    if (hit || v) tally(b, x.side, S.key, v, hit * b.scale);
  }
  if (x.i < S.n) return false;
  const q = pw(b).log.findLast((y) => y.side === x.side && y.id === x.do);
  if (q) {
    q.n = x.hit;
    q.text = q.text.replace(/\.$/, `: ${x.hit ? x.hit + ' hit' : 'nobody was there'}.`);
    say(b, x.side, q.text.slice(0, -1), x.p, 4.5);
  }
  return true;
}
function drop(b, x) {
  let n = 0;
  for (const id of x.groups) {
    const g = b.groups[id];
    if (!g || !up(g) || g.busy > 0.3) continue;
    const e = b._near_group(1 - x.side, x.p),
      d = e ? b._to(x.p, e.p) : g.dir;
    b._release(g);
    b._put(g, V(x.p.x + (b.rnd() - 0.5) * 6, x.p.y + (b.rnd() - 0.5) * 6), g.wide, d, b._ground);
    for (const i of [...g.men]) {
      const f = b._free_near(V(b.px[i] + (b.rnd() - 0.5) * 8, b.py[i] + (b.rnd() - 0.5) * 8));
      b.px[i] = b.qx[i] = b.lx[i] = f.x;
      b.py[i] = b.qy[i] = b.ly[i] = f.y;
      b.pz[i] = b.qz[i] = b.gz[i] = b.w.height(f);
      if (b.rnd() < x.lost) b.hurt(i, 1e6, 'burst', 0);
      else n += b.men_in(i);
    }
    g.way = null;
    g.zone = '';
    g.p = V(x.p.x, x.p.y);
    if (e) send(b, x.side, g, { do: 'attack', group: e.id }, 12);
  }
  tally(b, x.side, 'air', n * 0.2, n);
  const q = pw(b).log.findLast((y) => y.side === x.side && y.id === 'paradrop');
  if (q) q.n = n;
  return true;
}

// ---------------------------------------------------------------- every step

// Called by field.js at the end of every step. from: how many events there were before it.
export function powers_step(b, from) {
  if (!has_plan(b)) return;
  for (let x = from, E = b.events; x < E.length; x++) if (E[x].e === 'line_break') b.groups[E[x].group].hole = { t: b.t, p: V(E[x].p.x, E[x].p.y) };
  const S = b.strikes;
  if (S) for (let n = S.length - 1; n >= 0; n--) if (S[n].at <= b.t && land(b, S[n])) S.splice(n, 1);
  if (b.pw) judge(b, b.pw);
  if (b.tick % 20 === 3) called(b);
  if (b.tick % 20 === 9) through(b);
  if (b.tick % 5 === 1) turning(b);
  tale_step(b, from);
}
// Help the plan has ordered for a certain second.
function called(b) {
  for (const s of [0, 1])
    for (const q of b.sides[s].plan?.sup || []) {
      const key = (b.sides[s].plan.sup.indexOf(q) + 1) * 2 + s,
        done = (pw(b).done ||= new Set());
      if (done.has(key) || !(q.at >= 0) || b.t < q.at) continue;
      done.add(key);
      power_do(b, s, q.do, q.p ? { p: q.p } : { z: q.z });
    }
}
// Men who go through the hole a broken line has left.
function through(b) {
  for (const h of b.groups) {
    if (!h.hole || h.hole.by || b.t - h.hole.t > 15) continue;
    const g = b.groups.find((q) => q.side !== h.side && stands(q) && !shoots(b, q) && !q.engine && q.way && dist(q.p, h.hole.p) < 5);
    if (!g) continue;
    h.hole.by = g.id;
    tally(b, g.side, 'hole', g.alive * b.scale * 0.15, g.alive * b.scale);
    say(b, g.side, `${own(b, g.side)} ${folk(g.kind)} went through the gap`, g.p, 3);
  }
}
// What came of it.
function judge(b, W) {
  const L = W.open;
  for (let n = 0; n < L.length;) {
    const x = L[n],
      over = b.over !== '',
      g = b.groups[x.fresh ?? x.load ?? x.charge];
    let done = b.t >= x.at || over;
    if (x.fear && up(g) && g.busy > 0.1) {
      // struck where it hurts: those beside them see it
      const e = b.groups[x.to];
      for (const o of foes(b, g.side)) if (!o.engine && dist(o.p, e.p) < POWER.charge.wide) o.nerve -= x.fear;
      x.fear = 0;
    }
    if (x.fresh !== undefined) {
      // help is on its way: whoever falls back meanwhile hears of it
      if (x.need) for (const o of mine(b, g.side)) if (o.state === 'back' && !o.called && dist(o.p, x.p) < POWER.reserve.call) call_back(b, o);
      if (!up(g)) done = true;
      else if (g.busy > 0.1 || dist(g.p, x.p) < 5) {
        const Q = POWER.reserve;
        if (x.need) {
          b.boost(g, part_of(Q.harm, x.k), Q.secs);
        } else {
          g.tired = Math.min(1, (g.tired || 0) + Q.tired);
          b.boost(g, Q.early, Q.spent);
        } // they ran for nothing, and are only more men
        if (x.need) lift(b, g.side, g.p, Q.near, part_of(Q.all, x.k), Q.long, Q.nerve, x.k);
        done = true;
      }
      if (done) loosen(b, g);
    } else if (done && x.load !== undefined) {
      g.focus = x.focus;
      for (const i of g.men) if (b.act[i] < DIE) b.cool[i] = Math.max(b.cool[i], b.t + b.u_every[b.kind[i]] * POWER.volley.load);
    } else if (done && x.charge !== undefined) {
      const e = b.groups[x.to],
        Q = POWER.charge;
      g.tired = Math.min(1, (g.tired || 0) + Q.tired);
      if (up(g) && stands(e) && heart(e) > 0.5 && x.was - heart(e) < Q.shake) g.nerve -= Q.fail;
      loosen(b, g);
    } else if (done) {
      const s = x.q.side,
        d = strength(b, s) - x.from[s] - (strength(b, 1 - s) - x.from[1 - s]);
      x.q.paid = d > 0.04 ? 1 : d < -0.04 ? -1 : 0;
      if (x.key && x.q.paid > 0 && x.worth) tally(b, s, x.key, x.worth, x.q.n);
    }
    if (done) L.splice(n, 1);
    else n++;
  }
}
function loosen(b, g) {
  g.sworn = 0;
  b.minds[g.side]?.told?.delete(g.id);
}
// For b.report().
export const powers_told = (b) => ({ powers: (b.pw?.log || []).map((q) => ({ ...q })), sup: (b.pw?.sup || [{}, {}]).map((q) => ({ ...q })) });

// ---------------------------------------------------------------- the land: what stands there and can help

// [{do, uses, from, why_not}] for side s of a fight. Read once when it begins (far.js) and kept in sides[s].sup.
export function sup_options(c, f, s) {
  const who = f.owner[s],
    p = f.p,
    out = [],
    age = c.age_of?.(who) || 1,
    away = (q) => Math.hypot(q.x - p.x, q.y - p.y),
    put = (id, uses, from, why_not = '') => {
      if (uses > 0 && (age >= POWERS[id].from || id === 'shipfire')) out.push({ do: id, uses, from, why_not });
    };
  let guns = '',
    ships = '';
  for (const a of c.armies.values()) {
    if (a.owner !== who || a.fight || f.a[s].includes(a.id)) continue;
    const d = away(a.p);
    if (a.sea) {
      if (d < 40) ships ||= a.id;
    } else if (d < 60 && Object.keys(a.units).some((k) => a.units[k] > 0 && ['gun', 'siege'].includes(row_of(k)?.role) && row_of(k).age >= 3))
      guns ||= a.id;
  }
  const air = { strike: 0, bomber: 0, missile: 0, drone: 0, lift: 0 },
    base = {};
  for (const pl of c.places.values()) {
    if (pl.owner !== who) continue;
    const d = away(pl.p);
    if (
      pl.id !== f.place &&
      d < 60 &&
      Object.keys(pl.garrison || {}).some((k) => pl.garrison[k] > 0 && row_of(k)?.role === 'gun' && row_of(k).age >= 3)
    )
      guns ||= pl.id;
    for (const k in air) {
      const n = pl.air?.[k] || 0;
      if (n > 0 && d < AIR_REACH[k][clamp(age, 4, 7) - 4]) {
        air[k] += n;
        base[k] ||= pl.id;
      }
    }
  }
  if (guns) put('barrage', 2, guns);
  if (ships) put('shipfire', 3, ships);
  put('airstrike', Math.ceil((air.strike + air.bomber) / 4), base.strike || base.bomber);
  put('paradrop', air.lift || air.bomber ? 1 : 0, base.lift || base.bomber);
  put('missile', air.missile, base.missile);
  put('drones', Math.min(2, air.drone), base.drone);
  put('orbital', (c.air?.sats || []).filter((q) => q.owner === who && q.kind === 'lance' && !(q.next > c.t)).length, 'sky');
  return out;
}
// Tiles from the base, ages 4 to 7 (war.md 13).
const AIR_REACH = {
  strike: [110, 130, 200, 999],
  bomber: [180, 400, 450, 999],
  lift: [180, 400, 450, 999],
  missile: [0, 160, 160, 160],
  drone: [0, 0, 120, 120],
};

// ---------------------------------------------------------------- from outside the picture

// {do:'power', fight, power, p | z | group, groups}: council, kings, test players. fight may be left out: your first one.
export const POWERS_ops = {
  power(c, cmd, by = 'you') {
    const f = c.fights.find((q) => (cmd.fight ? q.id === cmd.fight : q.owner.includes(by)));
    if (!f || !(f.battle || f.far)) return no('There is no fight.');
    const s = f.owner.indexOf(by);
    if (s < 0) return no('That fight is not yours.');
    const b = f.battle || up_.far_battle(c, f),
      P = b.powers?.(s) || [],
      q = P.flatMap((x) => [x, ...(x.more || [])]).find((x) => x.id === cmd.power),
      order = { do: 'power', power: cmd.power };
    for (const k of ['p', 'q', 'z', 'group', 'groups']) if (cmd[k] !== undefined) order[k] = cmd[k];
    if (!q) return no('That cannot be done here.');
    if (!q.ok) return no(q.why);
    return { ok: true, why: '', act: () => (f.battle ? b.order(order, s) : up_.far_plus(c, f, { s, order })) };
  },
};
