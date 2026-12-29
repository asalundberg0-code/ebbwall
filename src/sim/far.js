// The fights of yours that nobody watches are fought all the same: the very battle you would see (field.js), out of sight, a few steps at a time.
// Come and look, and you see that battle as it stands. A save keeps how it began, how far it is and who joined; loading plays it again up to there.
//   f.far = { args, n, plus }   what is saved: the arguments of Battle.field without the land, steps fought, what came from outside
// The full game (docs/built-general.md): f.far stays to the end, also while you look; f.battle is only the picture's hold on the same battle, and one step of
// the land is one step of the fight, whatever f.how says. Nothing touches it except through far_plus: the doors of the battle itself lead there.
// No clock in here: so many battle steps for every step of the campaign, whatever is drawn or asked for meanwhile.
import { forts_in, fort_gifts } from './forts.js';
import { GROUNDS, storm_gifts } from './siege.js';
import { Battle } from './battle.js';
import { runs, unruns, makeRng } from './world.js';
import { Piece } from './piece.js';
import { has_ways, field_at, is_work } from './walls.js';
import { FIGHT } from './ranged.js';
import { STRATS } from './strategy.js';
import { sup_options, powers_know } from './powers.js';
import { plan_for } from './plan.js';
import { general_of, general_knows } from './general.js';
import { KINGDOMS } from './power/kingdoms.js';
import { leaders_in } from './fame.js';
import { house } from './leaf.js';

const V = (x, y) => ({ x, y }),
  count = (u) => {
    let n = 0;
    for (const k in u) n += u[k] || 0;
    return n;
  };
// pace: battle steps for one step of the campaign while nobody watches. ready: steps of the campaign for the setting up, one small part in each. still: seconds without a wound until the comers go home. door: what a hall broken in an earlier fight is worth
export const FAR = { pace: 2, ready: 60, still: 150, warn: 90, door: 0.3 };

// Tiles between two armies when a fight in the open begins: room for a line, arrows and a second thought. out: men who come out of a gate.
export const GAP = { field: 14, out: 11 };

const at_work = (c) => (c._far ||= new Map()); // what is not saved: the battles themselves
const now_of = (c, f) => {
  const F = f.far;
  return Math.max(0, Math.round(c.n - F.at - FAR.ready) * (c.full ? 1 : FAR.pace));
};

export const far_young = (c, f) => c.n - f.far.at < FAR.ready; // still being set up

// The wind of a fight: a = where it blows to, v = 0 to 1. Out of the seed of the fight, so that it costs the campaign no throw of the dice.
const WIND = { clear: 0.35, rain: 0.65, snow: 0.45, mist: 0.05 };
function wind_of(c, f) {
  if (f.sky) return { ...f.sky.wind };
  const r = makeRng((f.seed ^ 0x5ea) | 0);
  return { a: r() * Math.PI * 2, v: Math.min(1, (WIND[c.weather] ?? 0.35) * (0.6 + 0.8 * r())) };
}
// One battle at a time may have all the figures: one of yours, and only while no other has them. Settled when it begins and kept in the save, never by where you look.
export const figures_of = (c, f) =>
  f.owner.includes('you') && !c.fights.some((o) => o !== f && o.far?.args.figures > FIGHT.small) ? FIGHT.figures : Math.min(FIGHT.figures, FIGHT.small);
// A fight between two others is decided by sums (quick.js). They get what the king reckoned with when he set out (odds_of in scry.js): the fort and how hard it is,
// a garrison that is awake, tired or without hope, men who are dug in, and a mine or a wood without walls. Asking uses nothing up: storm_ready has done that.
export function sum_args(c, f) {
  const g = c._field_args(f);
  if (!c.full) return g;
  const pl = f.kind === 'storm' ? c.places.get(f.place) : null;
  if (pl?.kind === 'site' && !c.land.keep?.(pl.id)) g.sides[0].home = false;
  forts_in(c, f, g.sides, GROUNDS);
  if (pl) {
    g.plus = fort_gifts(c, f, () => storm_gifts(c, f, false));
    g.nerve = g.plus.reduce((n, x) => n + (x.nerve || 0) * (x.s ? 1 : -1), 0);
  }
  return g;
}
// Everything read from the land, at once: nobody may change it in between.
export function far_begin(c, f) {
  const g = c._field_args(f),
    pl = c.places.get(f.place),
    storm = f.kind === 'storm',
    site = storm && pl.kind === 'site' && !c.land.keep?.(pl.id),
    p = storm ? g.p : f.p;
  if (!count(g.sides[0].units) || !count(g.sides[1].units)) return false;
  const how =
    c.land.window && has_ways(c.land)
      ? { off: storm && !site ? field_at(c.land, pl, c.armies.get(f.a[1][0])?.p) : V(Math.round(p.x), Math.round(p.y)), seal: true }
      : null; // a big city does not fit in: see walls.js
  const win = c.land.window ? c.land.window(p, storm && !site ? f.place : null, how) : c.land;
  if (win.off) f.off = V(win.off.x, win.off.y);
  if (storm && !site && pl.kind !== 'ruin') {
    const q = win.keep?.();
    if (q && q.hp <= 0) {
      q.dead = false;
      q.hp = q.hp_max * FAR.door;
      win.rev++;
      win.plan_rev++;
    }
  } // whoever holds it has put the door back. (Beside a mine or a wood the window shows a neighbour's hall: that one stays as it is.)
  if (site) {
    g.sides[0].home = false;
    g.sides[0].from = V(g.p.x - f.off.x, g.p.y - f.off.y);
  } // a mine or a wood has no walls and no hall: they meet in the open
  const at = c._points(f);
  for (const s of [0, 1]) {
    if (at[s]) g.sides[s].from = V(at[s].x - f.off.x, at[s].y - f.off.y);
    for (const id of f.a[s]) {
      const h = c.armies.get(id)?.hero;
      if (h && h !== g.sides[s].hero) g.sides[s].units['hero_' + h] = 1;
    }
  }
  f.gone = [{}, {}];
  f.in = [0, 1].map((s) =>
    c._parts_of(f, s).map((x) => {
      const u = { ...(x.kind ? x.garrison : x.units) };
      return { id: x.id, u, now: { ...u }, place: !!x.kind };
    }),
  );
  for (const s of g.sides) if (s.owner === 'you' && !g.sides[0].home) s.captain = true;
  const { world, land, ...args } = g;
  args.off = f.off;
  if (!storm) args.haven = f.owner.indexOf(c.places.get(win.place)?.owner || '-'); // whose castle stands beside this field: its gates open for him, and he can fall back into it
  if (how) args.seal = 1;
  args.wind = wind_of(c, f);
  if (f.kind === 'sea') args.sea = true;
  if (c.full) {
    leaders_in(c, f, args.sides);
    f.general = [0, 1].map((x) => general_of(c, f, x));
    forts_in(c, f, args.sides, GROUNDS);
    args.sides.forEach((s, x) => {
      s.skill = f.general[x].skill;
      const p = plan_for(c, f, x, s, args.sides[1 - x]),
        k = KINGDOMS[f.owner[x]];
      if (p) s.plan = p;
      const sup = p ? sup_options(c, f, x) : [];
      if (sup.length) s.sup = sup;
      if (p && k) s.style = k.style;
    });
    if (args.sides.some((s) => s.plan) && FIGHT.figures) args.figures = figures_of(c, f); // kept: a later setting never changes a fight that runs
  }
  f.far = { args: JSON.parse(JSON.stringify(args)), at: c.n, n: 0, plus: c.full ? fort_gifts(c, f, () => storm_gifts(c, f)) : [] };
  at_work(c).set(f.id, raise(c, f, win));
  return true;
}
// was: the land as it was, for the save. Pieces are the only thing a battle changes that is not copied anyway.
const raise = (c, f, win) => {
  const W = {
    c,
    full: !!c.full,
    win,
    was: {
      pieces: new Map([...win.pieces].map(([id, q]) => [id, plain(q)])),
      trees: win.trees.slice(),
      ground: win.ground.slice(),
      fresh: win.fresh.slice(),
    },
    b: null,
    sum: undefined,
    sum_t: 0,
    i: 0,
  };
  W.run = setting(f, W);
  return W;
};
function* setting(f, W) {
  const a = JSON.parse(JSON.stringify(f.far.args)),
    b = Battle.field({ ...a, world: W.win }, true);
  yield;
  if (b.setting) {
    yield* b.setting;
    b.setting = null;
  }
  b.off = f.off;
  b.you = b.you ?? f.owner.indexOf('you');
  if (f.kind !== 'sally' && f.owner[1] === 'you' && b.home && !f.far.args.sides[1].plan)
    set_off(
      b,
      f.kind,
      1,
      b.groups.filter((g) => g.side === 1).map((g) => g.id),
    ); // you already said attack or storm
  W.b = b;
  if (W.full) doors(W.c, f, W);
}
export function set_off(b, kind, s, groups) {
  if (b.minds[s]?.script) return; // the plan says what they do
  const keep = kind === 'storm' && s === 1 && b.home ? b.keep?.id : 0;
  if (keep && b.order({ groups, do: 'storm', piece: keep, auto: true }, s).ok) return;
  b.order({ groups, do: 'attack', auto: true }, s);
}
// Nobody falls and nothing breaks for long: the comers lose heart.
function still(f, W) {
  const b = W.b;
  let v = 0;
  for (let i = 0; i < b.n; i++) v += b.hp[i];
  for (const q of b.w.pieces.values()) if (!q.dead) v += q.hp;
  v = Math.round(v);
  if (W.sum === undefined || Math.abs(v - W.sum) > 1 || b.plan_runs?.()) {
    W.sum = v;
    W.sum_t = b.t;
    W.told = false;
  } else if (W.full && !W.told && b.t - W.sum_t > FAR.warn && b.t - W.sum_t <= FAR.still) {
    W.told = true;
    if (b.tick > f.far.n && f.how === 'lead')
      W.c.tell(
        'warn',
        f.owner[1] === 'you'
          ? 'Nobody is fighting. Give your soldiers an order, or they go home in a minute.'
          : 'The enemy has lost heart. They will leave soon.',
        f.p,
        'warn',
      );
  } else if (b.t - W.sum_t > FAR.still && !W.left) {
    W.left = true;
    if (b.hopeless?.()) return void b.give_up(); // they have won: nobody goes home because the last few hide
    if (!(f.quit || []).includes(1)) (f.quit ||= []).push(1);
    b.leave(1);
  }
}
function plus(W, x) {
  const was = W.in;
  W.in = true;
  try {
    return put(W, x);
  } finally {
    W.in = was;
  }
}
export function put(W, x) {
  const b = W.b;
  if (x.hit) {
    const q = b.w.pieces.get(x.hit.piece);
    if (q && !q.dead) b._strike_piece(q, (q.hp_max * (x.hit.share ?? 1) * 1.001 * (is_work(q) ? b.makes[0]?.walls || 1 : 1)) / (b.hot ? FIGHT.storm.wall : 1), x.hit.by || 'stone', q.p); // a share is a share, however hard walls are
    return [];
  }
  if (x.nerve) {
    if (x.n <= 1) {
      // what they bring into the fight stays with them: they do not get over it while they wait
      (b.low ||= [0, 0])[x.s] -= x.nerve;
      for (const g of b.groups) if (g.side === x.s && g.nerve0) g.nerve0 = Math.max(0.15, Math.min(1, g.nerve0 + x.nerve));
    }
    for (const g of b.groups) if (g.side === x.s && g.alive && g.state !== 'rout') g.nerve = Math.max(0.02, Math.min(1, g.nerve + x.nerve));
    return [];
  }
  if (x.leave !== undefined) {
    b.leave(x.leave);
    return [];
  }
  if (x.boon) return house.put(b, x); // a power of the house
  if (x.order) return b.order(x.order, x.s); // your word to groups, a power, the answer to a moment
  const was = b.sides[x.s].hero;
  if (x.hero) b.sides[x.s].hero = x.hero;
  const g = b.add(x.s, { ...x.units }, V(x.x, x.y));
  b.sides[x.s].hero = was;
  if (g.length && x.go && !b.minds[x.s]) set_off(b, x.go, x.s, g); // go: what kind of fight. Older saves say true: attack
  return g;
}
// Up to battle step n, with everything that came from outside at the step it came.
function on_to(c, f, W, n) {
  const F = f.far;
  if (!W.b) while (!W.run.next().done);
  const b = W.b;
  while (b.over === '' && b.tick < n) {
    while (W.i < F.plus.length && F.plus[W.i].n <= b.tick) plus(W, F.plus[W.i++]);
    if (b.over !== '') break;
    W.in = true;
    b.step();
    W.in = false;
    if (f.battle !== b) b.events.length = 0;
    else if (b.events.length > 800) b.events.splice(0, 400); // nobody has fetched them for a long while
    if (b.over === '' && b.tick % 100 === 0) still(f, W);
  }
  F.n = Math.max(F.n, b.tick);
  while (W.i < F.plus.length && F.plus[W.i].n <= b.tick) plus(W, F.plus[W.i++]);
}
// One step of the campaign. True when it is decided.
export function far_step(c, f) {
  const W = work(c, f),
    n = now_of(c, f);
  if (n <= 0 && !W.b) {
    W.run.next();
    return false;
  }
  on_to(c, f, W, n);
  return W.b.over !== '';
}
const work = (c, f) => {
  let W = at_work(c).get(f.id);
  if (!W) {
    W = raise(c, f, unpack(c, f));
    at_work(c).set(f.id, W);
  }
  return W;
};
// A game just opened: each fight takes its field at once. A step later the land may have changed already, and the fight would go on over other ground.
export function far_open(c) {
  for (const f of c.fights) if (f.far) work(c, f);
}
// The battle as it stands, with nothing left to catch up.
export function far_battle(c, f) {
  const W = work(c, f);
  on_to(c, f, W, Math.max(f.far.n, now_of(c, f)));
  return W.b;
}
// Friends who join (units, engines, hero), a side that breaks off (leave), or an order ({s, order}: answers {ok, why}). Written down, so that a loaded game does the same.
//   { s, units, x, y, hero, go } · { leave: side } · { s, order } · { s, nerve: -0.1 } spirit of a whole side · { hit: { piece, share, by } } a mine, a shell from far away
// The very same order to the same groups within a second is not given twice.
export function far_plus(c, f, x) {
  const b = far_battle(c, f),
    W = work(c, f);
  x = JSON.parse(JSON.stringify({ n: b.tick, ...x }));
  if (W.full && x.order) {
    const l = f.far.plus.at(-1);
    if (l?.order && l.s === x.s && x.n - l.n < 20 && !['power', 'moment'].includes(x.order.do) && JSON.stringify(l.order) === JSON.stringify(x.order))
      return { ok: true, why: '' };
  }
  f.far.plus.push(x);
  W.i = f.far.plus.length;
  return plus(W, x);
}
// Loaded in the middle of a fight, and not fought again up to there yet.
export const far_behind = (c, f) => {
  const W = at_work(c).get(f.id);
  return f.far.n > 0 && (!W?.b || (W.b.tick < f.far.n && W.b.over === ''));
};
// The same in small parts, for a picture that must not stop.
export function* far_ready(c, f) {
  const W = work(c, f),
    n = Math.max(f.far.n, now_of(c, f));
  if (!W.b) while (!W.run.next().done) yield;
  while (W.b.over === '' && W.b.tick < n) {
    on_to(c, f, W, Math.min(n, W.b.tick + 1));
    yield;
  }
}
// ---------------------------------------------------------------- the full game: look, order, answer
// Whoever calls the battle itself from outside (a page, a test player) comes through here, so that the save knows it.
function doors(c, f, W) {
  const b = W.b,
    door = (k, fn) => {
      const real = b[k];
      if (typeof real !== 'function') return;
      b[k] = function (...a) {
        return W.in || f.far === undefined ? real.apply(this, a) : fn(...a);
      };
    };
  door('order', (o, by = b.you) => (by === b.you ? fight_order(c, f, o) : far_plus(c, f, { s: by, order: o })));
  door('power', (by, id, o = {}) => far_plus(c, f, { s: by, order: { ...o, do: 'power', power: id } }));
  door('leave', (s) => (far_plus(c, f, { leave: s }), { ok: true, why: '' }));
  door('add', (s, units, p) => far_plus(c, f, { s, units, x: p?.x ?? 0, y: p?.y ?? 0 }));
  const rep = b.report;
  b.report = function () {
    return { choices: (b.choices || []).filter((q) => q.side === b.you), ...rep.call(this) };
  };
}
// Your word in a running fight: the one door for pages, council and test players. groups: ids, or 'all'. Answers {ok, why}.
export function fight_order(c, f, o) {
  const s = f.owner.indexOf('you');
  if (s < 0) return { ok: false, why: 'That fight is not yours.' };
  if (!f.far) return { ok: false, why: 'It has not begun yet.' };
  if (o.groups === 'all') {
    const b = far_battle(c, f);
    o = { ...o, groups: b.groups.filter((g) => g.side === s && g.alive > 0 && g.state !== 'rout' && !g.quit).map((g) => g.id) };
  }
  const r = far_plus(c, f, { s, order: o });
  if (r?.ok && !o.auto && !['give', 'power', 'moment', 'duel'].includes(o.do)) f.how = 'lead';
  return r;
}
// A fight of yours in the full game. It waits for your word (f.wait), unless its plan came with it, or it is small, sure, or of a kind you do not want to be asked about.
export const WAIT = { secs: 20, after: 60, men: 25, sure: 0.9, great: 100, few: 10 };
// What always waits for your word and always stops the clock, whatever you ticked: more than 100 men attack, or somebody storms your capital or a castle of yours.
// Only a handful before a full wall is left to the guards.
export function great_fight(c, f) {
  if (!f.owner.includes('you')) return false;
  // side 0 stands or holds the place, side 1 comes (campaign.js)
  const n = count(c._units(f, 1));
  if (n > WAIT.great) return true;
  const pl = f.kind === 'storm' && f.owner[0] === 'you' && c.places.get(f.place);
  if (!pl || !(['home', 'castle'].includes(pl.kind) || pl.id === c.play?.seat)) return false;
  return n >= WAIT.few || n * 3 > count(c._units(f, 0));
}
export function fight_new(c, f) {
  if (!c.full) return far_begin(c, f);
  const s = f.owner.indexOf('you'),
    op = [...(c.ops?.values?.() || [])].find((o) => !o.result && (o.by || 'you') === 'you' && o.armies?.some((id) => f.a[s].includes(id)));
  if (op) {
    f.how ||= { command: 'lead', general: 'leave' }[op.mode] || op.mode || 'leave';
    if (f.how !== 'leave') f.call = 1; // you wanted to be there: ui/play/stop.js stops the clock and takes you
    if (op.battle && !STRATS[op.battle.strat]?.quiet) f.plan = op.battle; // whoever starves them and has to fight all the same: the general's own plan
    return fight_begin(c, f);
  }
  // a place that is held by a plan of yours, with "Lead" or "Watch" on it
  const kept = s >= 0 && f.kind === 'storm' && c.places.get(f.place)?.owner === 'you' && c.places.get(f.place).plan?.how;
  if (kept) {
    f.how = kept;
    f.call = 1;
    return fight_begin(c, f);
  }
  if (!f.show && !stops(c, f, s) && !great_fight(c, f)) return fight_begin(c, f);
  f.wait = { t: c.t, until: c.t + WAIT.secs };
  return true;
}
function stops(c, f, s) {
  const S = c.play?.stop_for || {},
    men = count(c._units(f, 0)) + count(c._units(f, 1)),
    p = f.guess ? (s ? f.guess.win : 1 - f.guess.win) : 0.5;
  if (men < WAIT.men || p > WAIT.sure) return false;
  if (S.every || (S.siege && f.kind === 'storm') || (S.risky && p < 0.5)) return true;
  return !!S.loved && f.a[s].some((id) => c.armies.get(id)?.hero || Object.keys(c.armies.get(id)?.fame || {}).length);
}
export function fight_begin(c, f, plan = null) {
  const w = f.wait;
  if (plan) {
    f.plan = plan;
    if (w) w.plan = plan;
  }
  f.how ||= 'leave';
  if (w) f.t1 += c.t - w.t;
  const r = far_begin(c, f); // the plan is read from f.wait or f.plan
  delete f.wait;
  return r;
}
// Nobody answers: the general's plan, and he leads. The rules never wait for a person.
// One exception: a great fight does not begin while you lead (or watch) another. It waits for its end, and only then asks you (stop.js says it in a line meanwhile).
export const leads_other = (c, f = null) => c.fights.some((g) => g !== f && !g.wait && g.owner.includes('you') && (g.how === 'lead' || g.how === 'watch'));
export function wait_step(c, f) {
  if (leads_other(c, f) && great_fight(c, f)) f.wait.until = Math.max(f.wait.until, c.t + WAIT.after);
  if (c.t >= f.wait.until) fight_begin(c, f);
  else if (f.wait.until - c.t < 0.12) c.land.settle_ahead(); // the step before
}
export const busy_fight = (c) =>
  !!c.full && c.fights.some((f) => f.owner.includes('you') && (f.wait || (f.far && (f.how === 'lead' || f.how === 'watch'))));
// You look at it: f.battle is there from now on. False while it is still being set up, or found again after a load (far_ready does that in parts).
export function far_look(c, f) {
  const W = work(c, f);
  if (!W.b) W.run.next();
  if (!W.b || far_behind(c, f)) return false;
  if (f.battle !== W.b) {
    f.battle = W.b;
    f.win = W.win;
    W.b.events.length = 0;
  }
  return true;
}
// All a page needs to know about a fight of yours.
//   ready 0..1 (below 1: forming up, or found again after a load) · general {name, skill} · ask = the question that stands · mine, his = group ids · left: seconds until a waiting fight begins by itself
export function fight_view(c, f) {
  const s = f.owner.indexOf('you'),
    b = f.far ? at_work(c).get(f.id)?.b : null,
    L = b ? b.groups.filter((g) => g.side === s && g.alive > 0 && g.state !== 'rout' && !g.quit) : [];
  return {
    id: f.id,
    how: f.how || '',
    side: s,
    left: f.wait ? Math.max(0, f.wait.until - c.t) : 0,
    ready: !f.far ? 0 : !b ? 0 : f.far.n ? Math.min(1, b.tick / f.far.n) : 1,
    general: f.general?.[s] || general_of(c, f, s),
    foe: f.general?.[1 - s] || general_of(c, f, 1 - s),
    ask: b?.minds?.[s]?.question?.() || null,
    mine: L.filter((g) => g.by === 'you').map((g) => g.id),
    his: L.filter((g) => g.by !== 'you').map((g) => g.id),
    choices: (b?.choices || []).filter((q) => q.side === s),
  };
}
general_knows({ fight_begin, fight_order });
powers_know({ far_battle, far_plus });

// It is a battle you see from now on.
export function far_show(c, f) {
  const b = far_battle(c, f),
    W = work(c, f);
  f.win = W.win;
  f.battle = b;
  b.events.length = 0;
  if (W.sum !== undefined) {
    f.sum = W.sum;
    f.sum_t = W.sum_t;
    f.told = 0;
  }
  if (b.over !== '') f.ready = true;
  at_work(c).delete(f.id);
  const you = f.owner.indexOf('you');
  if (c.full && you >= 0) f.gave = f.far.plus.filter((q) => q.order && q.s === you && !q.order.auto).length; // for the report
  delete f.far;
  return b;
}

// ---- the save: only what is different on the land by now
const SKIP = new Set(['_tiles', 'was', 'kept']);
const plain = (q) => {
  const o = {};
  for (const k of Object.keys(q)) if (!SKIP.has(k)) o[k] = q[k];
  return JSON.stringify(o);
};
const same = (a, b) => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};
const where = (f) => [
  f.kind === 'storm' ? f.far.args.p : f.p,
  f.kind === 'storm' && f.far.args.sides[0].home ? f.place : null,
  f.far.args.seal ? { off: f.far.args.off, seal: true } : null,
];
export function far_pack(c, f) {
  const W = work(c, f),
    was = W.was,
    w = c.land.window ? c.land.window(...where(f)) : null,
    d = {};
  if (!w) return { ...f.far };
  const p = [];
  for (const [id, t] of was.pieces) {
    const q = w.pieces.get(id);
    if (!q || plain(q) !== t) p.push(JSON.parse(t));
  }
  if (p.length) d.pieces = p;
  if (p.length || w.pieces.size !== was.pieces.size) d.ids = [...was.pieces.keys()];
  const T = JSON.stringify(was.trees);
  if (T !== JSON.stringify(w.trees)) d.trees = JSON.parse(T);
  for (const k of ['ground', 'fresh']) if (!same(was[k], w[k])) d[k] = runs(was[k]);
  return { ...f.far, land: d };
}
function unpack(c, f) {
  const d = f.far.land || {},
    w = c.land.window ? c.land.window(...where(f)) : c.land;
  delete f.far.land;
  if (d.ids) {
    const more = new Map((d.pieces || []).map((q) => [q.id, q])),
      out = new Map();
    for (const id of d.ids) {
      const x = more.get(id);
      let q = w.pieces.get(id);
      if (!q) {
        if (!x) continue;
        q = new Piece();
        q.n = w.N;
      } // gone from the land since
      if (x) {
        const at = JSON.stringify([q.a, q.b, q.p, q.w, q.kind]);
        for (const k of Object.keys(q)) if (!SKIP.has(k) && !(k in x)) delete q[k];
        Object.assign(q, x);
        if (JSON.stringify([q.a, q.b, q.p, q.w, q.kind]) !== at) q._tiles = null;
      }
      out.set(id, q);
    }
    w.pieces = out;
    w.rev++;
    w.plan_rev++;
  }
  if (d.trees) w.trees = d.trees;
  for (const k of ['ground', 'fresh']) if (d[k]) w[k] = unruns(d[k], w[k].length);
  w._was = w.ground.slice();
  return w;
}
