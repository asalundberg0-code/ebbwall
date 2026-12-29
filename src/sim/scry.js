// What would become of this fight? The real one (field.js), fought several times out of sight and in small slices, from the same arguments.
// Reads the land once, when it is asked, and never touches it: every fight has its own copy. No clock in here: the caller lends one.
//   const S = new Scryer(() => performance.now());
//   const s = S.ask(scry_args(c, army, target, { raid: true }));   // the same match gives the same s back, with all it knows already
//   const r = s.step(3);                                          // at most about 3 ms more; r is what is known so far, at once the quick sum
// The full game. x says what is asked: an attack of ops.js (candidate or op), a plan, or a fight that waits:
//   x = { by:'you', army | armies:[id] | units, engines, hero, p, from:'home', to | target, kind:'storm'|'field'|'hold'|'sea', plan | battle }   or a Plan itself   or { fight: id }
//   odds_of(c, x)        the one chance for one attack, at once, the same whenever it is asked. Writes nothing, throws no dice. The rules use only this one
//     -> { win, lo, hi, word, say:'about 6 in 10', losses:[lo, hi] of yours, loss:[[lo, mid, hi] yours, [..] theirs], why:[{text, n}], mine, foe, sure, lvl 0..4, kind, strat, fights:0, done, settled }
//        win is yours, also when you defend. lo, hi: the middle 60 of 100 over all they may be. why adds up to win x 100 - 50. null: there is nothing to forecast
//   odds_seen(c, x)      for pages: the same, with the fights a page has had played meanwhile. Card, strip and screen all show this one
//   odds_ask(c, x, now)  for the page that plays them: { step(ms), state(), done }, the same shape. The same question gives the same object back
//   odds_more(c, x)      what would change it most: at most three [{ id, text, n: points, win, x }], x = the question with that changed
import { hero_fig } from './leaf.js';
import { has_ways, field_at, storm_from } from './walls.js';
import { Battle } from './battle.js';
import { World, makeRng } from './world.js';
import { Nav } from './nav.js';
import { resolve, odds, works, H } from './quick.js';
import { fight_args, LEARN, word_of, unsure, known, about, side_war } from './war.js';
import { GAP, FAR, put as far_put } from './far.js';
import { fort_gifts, forts_in } from './forts.js';
import { GROUNDS, storm_gifts } from './siege.js';
import { FIGHT } from './ranged.js';
import { differences, matches, lead, name_men } from './reasons.js';
import { STRATS } from './strategy.js';
import { hero_card } from './fame.js';
import { marshal_at } from './leaders.js';
import { plan_auto, plan_best, given_plan, plan_fix, plan_side, plan_can, fronts } from './plan.js';
import { pick_kind } from './units.js';
import { SHIPS } from './ships.js';
import { SeaBattle, SEA_STRATS, SEA_ODDS, fleet_worth, age_of_fleet, ship_row } from './sea.js';
import { town_of, town_land } from './towns.js';
import { ground_with } from './districts.js';
import { KINGDOMS, kingdom_of } from './power/kingdoms.js';
import * as General from './general.js';
import * as Intel from './intel.js';
import * as Spies from './power/spies.js';
import { seat } from './seat.js';
import { SKIES } from './sky.js';

const V = (x, y) => ({ x, y }),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  count = (u) => {
    let n = 0;
    for (const k in u) n += u[k] || 0;
    return n;
  },
  clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// plan, plan_storm: most fights when plans are played, which last much longer; trust: how many fights the sums of the full game are worth
// least, most: fights. sure: stop when the share is known this well (nine times in ten). quick: how many fights the quick sum is worth before the first one; it fades. still: seconds without a wound until the comers go home. each: at most so many fights for every match that is played to find the reasons, fewer when its worth is known to within clear
export const SCRY = {
  least: 12,
  most: 110,
  storm: 60,
  sure: 0.08,
  quick: 4,
  still: 150,
  long: 960, // an army that has not won after 900 goes home (LIMIT in battle.js), and that takes it a while
  each: 24,
  each_storm: 14,
  clear: 0.09,
  plan: 44,
  plan_storm: 32,
  trust: 10,
};

// The arguments of forecast(), and what else campaign.js gives a real fight: where they come from, who still fights plainly, wood for the oil.
export function scry_args(c, who, target, how = {}) {
  const f = fight_args(c, who, target, how);
  if (!f) return null;
  const a = typeof who === 'object' ? who : c.armies.get(who),
    t = typeof target === 'object' ? target : c.places.get(target) || c.armies.get(target),
    [d, s] = f.sides;
  const road =
    a.path?.length && t.kind && dist(a.path[a.path.length - 1], t.p) < (t.rim || 12) + 6 ? a.path.filter((q) => dist(q, t.p) > 27).at(-1) : null;
  f.from = road ? V(road.x, road.y) : a.p ? V(a.p.x, a.p.y) : null;
  f.road = !!road;
  f.site = t.kind === 'site';
  for (const q of f.sides) {
    if (q.owner !== 'you' && c.day < LEARN) q.plain = true;
    if (c.lords.get(q.owner)?.learned && q.owner === 'vale') q.form = { knight: 'wedge', rider: 'wedge' };
  }
  if (t.kind && t.owner === 'you') d.wood = Math.floor(t.store?.wood || 0);
  if (s.hero) s.hero = c.heroes?.get(s.hero) || s.hero;
  if (d.hero) d.hero = c.heroes?.get(d.hero) || d.hero;
  return f;
}

const hash = (h, v) => Math.imul(h ^ v, 16777619) >>> 0,
  text = (h, s) => {
    for (let i = 0; i < s.length; i++) h = hash(h, s.charCodeAt(i));
    return h;
  };
const flat = (o) =>
  o && typeof o === 'object'
    ? Object.keys(o)
        .filter((k) => o[k])
        .sort()
        .map((k) => k + ':' + (typeof o[k] === 'object' ? flat(o[k]) : o[k]))
        .join(',')
    : String(o ?? '');
const heroOf = (h) => (!h ? '' : typeof h === 'string' ? h : { id: h.id || h.name, name: h.name || '', level: h.level || 1 });
const close = (f) => !!f.from && (f.sides[0].home ? !f.road : dist(f.from, f.p) < 9);
// Two matches with the same key are the same match. Places are taken roughly, so that an army on the march is not a new match at every step.
export function scry_key(f) {
  let h = 2166136261;
  const p = f.p || V(0, 0),
    storm = f.sides[0].home,
    w = f.world;
  if (f.place && w?.pieces)
    for (const q of w.pieces.values())
      if (q.place === f.place && q.kind !== 'house') h = hash(hash(h, q.id * 8 + (q.dead ? 1 : 0)), Math.ceil((q.hp_max ? q.hp / q.hp_max : 1) * 5));
  const from = !f.from
    ? ''
    : close(f)
      ? Math.round(f.from.x - p.x) + ',' + Math.round(f.from.y - p.y)
      : Math.round(Math.atan2(f.from.x - p.x, f.from.y - p.y) / (Math.PI / 4)) & 7;
  const one = (q) =>
    [
      q.owner,
      flat(q.units),
      flat(q.engines),
      flat(heroOf(q.hero)),
      flat(q.rank),
      flat(q.gear),
      Math.round((q.supply ?? 1) * 5),
      Math.round((q.fed ?? 0.5) * 4),
      q.ambush ? 'a' : '',
      q.raid ? 'r' : '',
      q.plain ? 'p' : '',
      flat(q.form),
      q.wood === undefined ? '' : Math.min(6, Math.floor(q.wood / 8)),
      q.plan ? flat(q.plan) + '^' + (q.skill || 0) : '',
    ].join('|');
  return [
    f.place,
    storm ? 's' : Math.round(p.x / 8) + ',' + Math.round(p.y / 8),
    from,
    f.night ? 1 : 0,
    f.rain ? 1 : 0,
    f.mist ? 1 : 0,
    f.snow ? 1 : 0,
    one(f.sides[0]),
    one(f.sides[1]),
    h,
    ...(f.draws ? [flat(f.plus || []), f.sea ? 'w' : '', f.draws.map((d) => d.w + flat(d.units) + flat(d.plan)).join('+')] : []),
  ].join('/');
}

// A field of its own for every fight: what a fight changes is copied, the rest is shared.
function field_of(win) {
  const w = Object.assign(Object.create(World.prototype), win),
    pieces = new Map();
  for (const [id, q] of win.pieces) {
    const c = q.copy();
    c.was = [];
    pieces.set(id, c);
  }
  w.pieces = pieces;
  w.ground = win.ground.slice();
  w.fresh = win.fresh.slice();
  w._undo = [];
  w._redo = [];
  w.garrison = { ...win.garrison };
  w.bag = { ...win.bag };
  return w;
}

// What is lost when it ends one way: eight of ten such fights lie between. Nothing from a single fight
const ends_of = (L) => {
  if (L.length < 2) return null;
  const A = [...L].sort((a, b) => a - b);
  return [A[Math.floor((A.length - 1) * 0.1)], A[Math.ceil((A.length - 1) * 0.9)]];
};
export class Scry {
  // why: find the reasons too, with more fights, when the number is settled. of, most: a match that differs a little from another one (of), played most times.
  // windows, ground: the lands of the last questions and the print of what stands there, see odds_ask
  constructor(f, now, { key = scry_key(f), why = false, of = null, most = 0, windows = null, ground = '' } = {}) {
    this.key = key;
    this.windows = windows;
    this.ground = ground;
    this.now = now;
    this.why = why;
    this.of = of;
    this.done = this.settled = false;
    this.measured = null;
    this.n = 0;
    this.won = 0;
    this.steps = 0;
    this.lost = [[], []];
    this.ends = [];
    this.each = [];
    this.real = null;
    this.part = -1;
    this.cost = [];
    const side = (q, i) => ({
      ...q,
      ...(q.owner === 'you' && !f.sides[0].home ? { captain: true } : null),
      units: { ...q.units },
      engines: { ...q.engines },
      hero: heroOf(q.hero),
      control: q.owner === 'you' ? 'player' : 'ai',
      home: i === 0 && !!q.home,
    });
    this.f = {
      place: f.place || '',
      p: V(f.p?.x || 0, f.p?.y || 0),
      from: f.from || null,
      site: !!f.site,
      road: !!f.road,
      night: !!f.night,
      rain: !!f.rain,
      mist: !!f.mist,
      snow: !!f.snow,
      sides: f.sides.map(side),
      ...(f.full
        ? { full: true, draws: f.draws, me: f.me, gate: f.gate, plus: f.plus, hard: f.hard, nerve: f.nerve, weather: f.weather, sea: f.sea, unsure: f.unsure }
        : null),
    };
    this.came = this.f.sides.map((q) => count(q.units));
    this.seed = text(2166136261, key) || 1;
    if (!this.came[0] || !this.came[1]) {
      this.quick = this.came[1] ? 1 : 0;
      this.said = [[0], [0]];
      this.done = this.settled = true;
      return;
    }
    this.most = most || (this.f.sides[0].home ? SCRY.storm : SCRY.most);
    if (f.draws && !most) this.most = this.f.sides[0].home ? SCRY.plan_storm : SCRY.plan;
    this.least = Math.min(SCRY.least, this.most);
    this.sure = most ? -1 : SCRY.sure;
    if (of && !f.open) for (const k of ['win', 'off', 'stand', 'mid', 'u', 'gap', 'near', 'free']) this[k] = of[k];
    else this._land(f.world, f.open);
    if (of) {
      this.quick = 0.5;
      this.said = [[], []];
    } else this._quick();
    if (why && !f.sea) {
      const g = this._as_asked();
      this.differ = differences(g);
      this.summed = matches(g, this.differ).map((m) => {
        const x = odds(m, m.sides[0].home ? works(m.world, m.place) : null);
        return Number.isFinite(x) ? clamp(x, -3, 3) / 3 : 0;
      });
    }
    this._run = this._all();
  }
  _as_asked() {
    return { ...this.f, world: this.win };
  }
  // The land as it is now. Whatever happens to it later is not this match any more.
  _land(land, open) {
    const f = this.f,
      storm = f.sides[0].home;
    this.near = close(f);
    const off = !storm && !f.site && f.from ? dist(f.from, f.p) : 0;
    if (off > 0.1) {
      const u = V((f.from.x - f.p.x) / off, (f.from.y - f.p.y) / off);
      this.gap = off;
      this.mid = V(f.p.x + u.x * Math.min(3, off / 2), f.p.y + u.y * Math.min(3, off / 2));
      this.u = u;
    } else this.mid = f.p; // they meet a few steps before the one who stands
    if (!land.window) {
      this.win = land;
      this.off = V(0, 0);
      return;
    }
    if (this.of) {
      this.off = this.of.off;
      this.win = field_of(this.of.win);
      for (const [id, q] of this.win.pieces) if (!this.of.f.place || q.place === this.of.f.place) this.win.pieces.delete(id);
      this.win.rev++;
      this.win.plan_rev++;
      return;
    } // the same land without the place
    // another plan for the same place, from the same side: the land is the one of the last question
    const had = f.full && storm && this.windows,
      name = had && `${f.place}|${f.from?.x},${f.from?.y}|${this.mid.x},${this.mid.y}|${this.ground}`,
      old = had && had.get(name);
    if (old) {
      Object.assign(this, old);
      this.kept = old;
      return;
    }
    const L = Object.create(land);
    L._settle = () => {}; // the land itself is only read
    const wide = has_ways(land) && land.keep;
    this.win = L.window(
      this.mid,
      storm ? f.place : null,
      wide
        ? { off: storm && f.from ? field_at(land, land.places.get(f.place), f.from) : V(Math.round(this.mid.x), Math.round(this.mid.y)), seal: true }
        : null,
    );
    this.off = this.win.off;
    if (f.full && storm) {
      const q = this.win.keep?.();
      if (q && q.hp <= 0) Object.assign(q, { dead: false, hp: q.hp_max * FAR.door }); // as far.js: whoever holds it has put the door back
    }
    if (wide && storm && f.from) {
      const s = storm_from(land, land.places.get(f.place), f.from, this.off, 56);
      this.stand = s && V(s.x - this.off.x, s.y - this.off.y);
    }
    if (had) {
      this.kept = { win: this.win, off: this.off, stand: this.stand };
      had.set(name, this.kept);
      if (had.size > 3) had.delete(had.keys().next().value);
    }
  }
  // The full game: every draw of the foe has its sums, and so many losses as it is likely.
  _quick_all() {
    const f = this.f,
      at = f.sides[0].home ? works(this.win, f.place) : null,
      all = f.draws.reduce((n, d) => n + d.w, 0),
      sums = sums_of(
        f,
        f.draws.map((d) => ({ d, x: f.sea ? sea_odds(drawn(f, d)) : odds({ ...drawn(f, d), world: this.win }, at), w: d.w / all })),
        at,
      );
    this.quick = clamp(sums.win, 0.01, 0.99);
    this.range = sums.range;
    this.said = sums.said;
  }
  _quick() {
    if (this.f.draws) return this._quick_all();
    const f = this.f,
      g = { world: this.win, place: f.place, night: f.night, sides: f.sides },
      x = odds(g, f.sides[0].home ? works(this.win, f.place) : null);
    this.quick = clamp(Number.isFinite(x) ? 1 / (1 + Math.exp(-x)) : 0.5, 0.01, 0.99);
    this.said = [[], []];
    for (let k = 1; k <= 24; k++) {
      const r = resolve({ ...g, seed: this.seed + k });
      for (const s of [0, 1]) this.said[s].push(this.came[s] - count(r.left[s]));
    }
  }
  // Tiles where men can stand and that are not cut off: the largest piece of open land in the window.
  _open(nav) {
    const N = this.win.N,
      T = N * N,
      of = new Int32Array(T),
      stack = [],
      size = [0];
    let best = 0;
    for (let s = 0; s < T; s++) {
      if (of[s] || !nav.walkable(s)) continue;
      const k = size.length;
      let n = 0;
      stack.push(s);
      of[s] = k;
      while (stack.length) {
        const t = stack.pop(),
          x = t % N;
        n++;
        if (x > 0 && !of[t - 1] && nav.walkable(t - 1)) {
          of[t - 1] = k;
          stack.push(t - 1);
        }
        if (x < N - 1 && !of[t + 1] && nav.walkable(t + 1)) {
          of[t + 1] = k;
          stack.push(t + 1);
        }
        if (t >= N && !of[t - N] && nav.walkable(t - N)) {
          of[t - N] = k;
          stack.push(t - N);
        }
        if (t < T - N && !of[t + N] && nav.walkable(t + N)) {
          of[t + N] = k;
          stack.push(t + N);
        }
      }
      size.push(n);
      if (n > size[best]) best = k;
    }
    const out = new Uint8Array(T);
    for (let t = 0; t < T; t++) if (best && of[t] === best) out[t] = 1;
    return out;
  }
  // Where the two begin, as Campaign._points has it: storms well before the walls, others GAP apart, on the middle of a tile.
  // While they are far from each other nobody knows it to the tile, and in an even fight that can decide: then every fight begins a little differently.
  *_places(rnd) {
    const f = this.f,
      w = this.win,
      loc = (p) => V(p.x - this.off.x, p.y - this.off.y),
      out = [null, null],
      N = w.N,
      H = N / 2,
      c = loc(f.p),
      wob = this.near ? 0 : 1,
      some = (r) => wob * (2 * rnd() - 1) * r,
      walls = [];
    if (!this.free) {
      const nav = new Nav(w, true);
      yield;
      this.free = this._open(nav);
      if (this.kept) this.kept.free = this.free;
      yield;
    }
    const free = this.free,
      can = (t) => free[t] === 1;
    const find = function* (p, r) {
      let bd = Infinity,
        best = null;
      for (let y = -56; y < 56; y++) {
        for (let x = -56; x < 56; x++) {
          const d = (x + 0.5 - p.x) ** 2 + (y + 0.5 - p.y) ** 2;
          if (
            d < bd &&
            can((y + H) * N + x + H) &&
            (!r || (Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y) >= 26 && walls.every((q) => Math.hypot(q.x - x - 0.5, q.y - y - 0.5) >= r)))
          ) {
            bd = d;
            best = V(x + 0.5, y + 0.5);
          }
        }
        if (r && y % 16 === 0) yield;
      }
      return best;
    };
    if (f.site) out[0] = c;
    if (!f.from) return out;
    if (!f.sides[0].home) {
      if (f.site) {
        out[1] = loc(f.from);
        return out;
      }
      if (!this.u) return out;
      const t = Math.atan2(this.u.y, this.u.x) + some(0.25),
        x = this.near ? this.u.x : Math.cos(t),
        y = this.near ? this.u.y : Math.sin(t),
        g = this.near ? Math.max(0, (GAP.field - this.gap) / 2) : 2.5 + some(1) + (GAP.field - 11) / 2,
        n = this.near ? Math.max(GAP.field, this.gap) - g : GAP.field - g,
        m = V(c.x + some(1), c.y + some(1));
      out[0] = yield* find(V(m.x - x * g, m.y - y * g), 0);
      out[1] = yield* find(V(m.x + x * n, m.y + y * n), 0);
      return out;
    }
    for (const q of w.pieces.values())
      if (q.place === f.place && !q.dead && (q.kind === 'wall' || q.kind === 'tower' || q.kind === 'gate')) walls.push(q.p);
    if (this.stand) {
      const q = V(this.stand.x + some(3), this.stand.y + some(3)),
        t = (Math.floor(q.y) + H) * N + Math.floor(q.x) + H;
      out[1] =
        Math.abs(q.x) < 56 && Math.abs(q.y) < 56 && can(t) && walls.every((w) => Math.hypot(w.x - q.x, w.y - q.y) >= 7)
          ? V(Math.floor(q.x) + 0.5, Math.floor(q.y) + 0.5)
          : this.stand;
      return out;
    }
    const p = loc(f.from);
    p.x += some(3);
    p.y += some(3);
    out[1] = (yield* find(p, 19)) || (yield* find(p, 12));
    return out;
  }
  *_all() {
    const it = this._fights();
    let end = false;
    if (this.why && !this.f.draws) {
      while (!(end = it.next().done) && this.n < this.least) yield;
      yield* this._reasons();
      this.part = 0;
    } // the reasons as soon as the number is roughly known
    while (!end && !it.next().done) yield;
    this.done = true;
  }
  // The same match with every difference alone and without every one, a few real fights each: see reasons.js.
  *_reasons() {
    const g = this._as_asked(),
      all = matches(g, this.differ),
      v = [];
    this.part = -1;
    for (const m of all) {
      if (m === all[all.length - 1]) break;
      const s = new Scry(m, this.now, { key: this.key, of: this, most: m.sides[0].home ? SCRY.each_storm : SCRY.each });
      yield;
      while (!s.done) {
        this.part = s.part;
        if (s._run.next().done) break;
        this.steps += s.steps;
        s.steps = 0;
        yield;
      }
      v.push(s.worth());
    }
    this.measured = v;
  }
  // -1 .. 1, above 0 good for side 1: half who won, half who lost more of his men. (Who won alone says nothing about what helped, where one side always wins.)
  worth() {
    return this.n ? this.each.reduce((a, b) => a + b, 0) / this.n : 0;
  }
  _clear() {
    const m = this.worth(),
      n = this.n;
    return n >= 4 && Math.sqrt((this.each.reduce((a, b) => a + (b - m) ** 2, 0) + 0.02) / (n - 1) / n) <= SCRY.clear;
  }
  *_fights() {
    const f = this.f,
      rnd = makeRng(this.seed);
    let at = null;
    while (!this.settled) {
      if (!at || !this.near) {
        this.part = -1;
        at = yield* this._places(rnd);
        this.part = 0;
      }
      const world = field_of(this.win);
      this.part++;
      yield;
      const g = f.draws ? drawn(f, this._draw()) : f;
      this.now_came = g.sides.map((q) => count(q.units));
      if (f.sea) {
        const b = new SeaBattle({
          world,
          off: this.off,
          sides: structuredClone(g.sides),
          night: f.night,
          rain: f.rain,
          mist: f.mist,
          snow: f.snow,
          sky: f.weather,
          seed: 1 + Math.floor(rnd() * 1e9),
          wind: wind(rnd, f.weather),
        });
        this.part = -1;
        yield* this._play(b);
        this._count(b);
        yield;
        continue;
      }
      const sides = g.sides.map((q, s) => ({
        ...q,
        units: { ...q.units },
        engines: { ...q.engines },
        from: at[s] || (f.from ? Math.atan2(f.from.x - f.p.x, f.from.y - f.p.y) + (s ? 0 : Math.PI) : s ? undefined : 0),
      }));
      const b = Battle.field(
        {
          ...{ world, place: f.place, off: this.off, sides, night: f.night, rain: f.rain, mist: f.mist, snow: f.snow, sky: f.weather },
          seed: 1 + Math.floor(rnd() * 1e9),
          ...(f.full ? { wind: wind(rnd, f.weather), figures: FIGHT.figures } : null),
        },
        true,
      );
      this.part++;
      yield;
      if (b.setting) {
        for (const _ of b.setting) {
          this.part++;
          yield;
        }
        b.setting = null;
      }
      if (f.sides[1].owner === 'you' && b.home) this._set_off(b);
      this.part = -1;
      yield;
      yield* this._play(b);
      this._count(b);
      this.part = 0;
      yield;
    }
  }
  // The player's men do what he told them on the land and nobody leads them on: the start every real fight of his has (Campaign._set_off).
  _set_off(b) {
    if (b.minds[1]?.script) return; // his plan says what they do
    const groups = b.groups.filter((g) => g.side === 1).map((g) => g.id),
      keep = b.home ? b.keep.id : 0;
    if (!(keep && b.order({ groups, do: 'storm', piece: keep }, 1).ok)) b.order({ groups, do: 'attack' }, 1);
  }
  *_play(b) {
    let sum = -9,
      at = 0,
      left = false;
    const P = this.f.plus || [];
    for (let i = 0; b.over === '' && b.t < SCRY.long;) {
      while (i < P.length && P[i].n <= b.tick) far_put({ b }, P[i++]); // what a siege or a bought gate brings, as in far.js
      b.step();
      b.events.length = 0;
      this.steps++;
      if (b.tick % 100 === 0) {
        // nobody falls and nothing breaks for long: the comers go home (Campaign._still)
        let v = 0;
        for (let i = 0; i < b.n; i++) v += b.hp[i];
        for (const q of b.w.pieces.values()) if (!q.dead) v += q.hp;
        v = Math.round(v);
        if (Math.abs(v - sum) > 1 || b.plan_runs?.()) {
          sum = v;
          at = b.t;
        } else if (b.t - at > SCRY.still && !left) {
          left = true;
          if (b.hopeless?.()) b.give_up();
          else b.leave(1);
        }
      }
      yield;
    }
  }
  _count(b) {
    const r = b.report();
    this.n++;
    if (b.over === 1) this.won++;
    this.ends.push(b.over === 1 ? 1 : 0);
    const came = this.now_came || this.came;
    for (const s of [0, 1]) this.lost[s].push(clamp(came[s] - count(r.left[s]), 0, came[s]));
    this.each.push(((b.over === 1 ? 1 : -1) + this.lost[0].at(-1) / came[0] - this.lost[1].at(-1) / came[1]) / 2);
    this.settled = this.n >= this.most || (this.of && this._clear()) || (this.n >= this.least && this.error() <= this.sure);
  }
  error() {
    const n = this.n;
    if (!n) return 0.4;
    const p = (this.won + 1) / (n + 2);
    return 1.64 * Math.sqrt((p * (1 - p)) / (n + 2));
  }
  follow(old) {
    if (this.f.draws || !old.n || old.differ?.length !== this.differ?.length) return;
    this.quick = old.state().win;
    if (old.measured) this.before = [...old.measured, old.worth()];
  }
  // Which of the draws the next fight is about: each as often as it is likely, spread evenly.
  _draw() {
    const D = this.f.draws,
      all = D.reduce((n, d) => n + d.w, 0);
    let u = ((((this.seed % 997) / 997 + this.n * 0.618034) % 1) + 1e-9) * all;
    for (const d of D) if ((u -= d.w) <= 0) return d;
    return D.at(-1);
  }
  _trust() {
    if (this.f.draws) return SCRY.trust / (1 + this.n / 20);
    return SCRY.quick / (1 + this.n / 2);
  }
  // Goes on for about ms milliseconds of the caller's clock, one small piece at least.
  // most: so many pieces at the most, whatever the clock says: a clock that stands still during a picture (a test's) would play all fights at once.
  step(ms = 3, most = ms * 15) {
    const from = this.now(),
      end = from + ms;
    let t = from;
    for (let i = 0; !this.done && t < end && i < most; i++) {
      const k = this.part;
      if (k >= 0 && t > from && t + (this.cost[k] || 0) > end + 1) break; // a long part of the set-up waits for a slice of its own
      this._run.next();
      const t1 = this.now();
      if (k >= 0) this.cost[k] = t1 - t;
      t = t1;
    }
    if (this.done) {
      this._run = null;
      this.win = this.of = null;
    }
    return this.state();
  }
  // settled: the number stays. done: the reasons are measured too, if they were asked for; until then they come from the quick sums. why: [{ text, n }], together win - 50 in hundredths.
  // win: share won by side 1, those who come. error: about how far off it may be. losses: [of side 0, of side 1], in men {lo, mid, hi}, eight fights in ten lie between.
  state() {
    if (this.real && this.real.fights === this.n && this.real.done === this.done && this.real.settled === this.settled) return this.real;
    const w = this._trust(),
      win = this.n ? (w * this.quick + this.won) / (w + this.n) : this.quick;
    const spread = (s) => {
      const L = this.said[s]
          .map((v) => (this.f.draws ? [v[0], v[1] * w] : [v, w / this.said[s].length]))
          .concat(this.lost[s].map((v) => [v, 1]))
          .sort((a, b) => a[0] - b[0]),
        all = L.reduce((n, q) => n + q[1], 0) || 1;
      const at = (share) => {
        let n = 0;
        for (const [v, q] of L) {
          n += q;
          if (n >= share * all - 1e-9) return v;
        }
        return L.at(-1)?.[0] ?? 0;
      };
      return { lo: at(0.1), mid: at(0.5), hi: at(0.9) };
    };
    const shown = clamp(win, 0.01, 0.99);
    return (this.real = {
      win: shown,
      why:
        this.why && this.differ
          ? this.measured
            ? lead(this.differ, [...this.measured, this.worth()], shown, 0.08, this.f.sides[0].home)
            : lead(this.differ, this.before || this.summed, shown, this.before ? 0.08 : 0, this.f.sides[0].home)
          : [],
      ...(this.f.draws ? { range: this.range } : null),
      settled: this.settled,
      quick: this.quick,
      fights: this.n,
      error: this.done && !this.n ? 0 : this.error(),
      done: this.done,
      came: this.came,
      losses: [spread(0), spread(1)],
      ends: [0, 1].map((won) => [0, 1].map((s) => ends_of(this.lost[s].filter((_, i) => this.ends[i] === won)))),
    });
  }
}
// Remembers the last matches, so that one which has not changed is not fought again.
export class Scryer {
  constructor(now, keep = 24) {
    this.now = now;
    this.keep = keep;
    this.all = new Map();
    this.last = new Map();
  }
  // f from scry_args. Men on the march change the match a little every few steps: the new one starts from what was known of the last one with the same men.
  ask(f) {
    if (!f) return null;
    const key = scry_key(f),
      men = f.place + f.sides.map((q) => q.owner + flat(q.units) + flat(q.engines) + flat(heroOf(q.hero)) + !!q.raid + !!q.ambush).join('/');
    let s = this.all.get(key);
    if (s) this.all.delete(key);
    else {
      s = new Scry(f, this.now, { key, why: true });
      const old = this.last.get(men);
      if (old && !s.done) s.follow(old);
    }
    this.last.delete(men);
    this.last.set(men, s);
    if (this.last.size > this.keep) this.last.delete(this.last.keys().next().value);
    this.all.set(key, s);
    while (this.all.size > this.keep) this.all.delete(this.all.keys().next().value);
    return s;
  }
}
// What forecast() says, with what the fights have shown so far: the same fields.
export const told = (F, r) =>
  !F || !F.foe || !r || !r.why.length
    ? F
    : F.rough
      ? unsure({ ...F, win: r.win, why: r.why, losses: [r.losses[1].lo, r.losses[1].hi], fights: r.fights, settled: r.settled || r.done })
      : { ...F, win: r.win, word: word_of(r.win), why: r.why, losses: [r.losses[1].lo, r.losses[1].hi], fights: r.fights, settled: r.settled || r.done };

// How a chance is said. One number only when enough fights have been tried; before that it is a guess, and a range
export const range10 = (lo, hi) => {
  const n = (p) => clamp(Math.round(p * 10), 0, 10),
    a = n(lo),
    b = n(hi);
  return a === b ? `about ${clamp(a, 1, 9)} in 10` : a < 1 ? `at most ${b} in 10` : b > 9 ? `at least ${a} in 10` : `${a} to ${b} in 10`;
};
export const say_chance = (F) => (F.settled || !F.foe ? `${Math.round(F.win * 100)} in 100` : `${range10(F.lo ?? F.win - ROUGHLY, F.hi ?? F.win + ROUGHLY)}, a rough guess`);
export const say_word = (F) => (F.settled || !F.foe || Math.abs(F.win - 0.5) >= ROUGHLY ? F.word : 'It may go either way');

// What it may cost, told by how it ends: one range for both could stand beside 2 in 10 and say that hardly anybody falls
export function say_loss(r, all, men = 'men') {
  const t = ([a, b]) => (a === b ? `${a}` : `${a} to ${b}`),
    { won, lost } = r.ends || {};
  if (won && lost) return `You lose ${t(won)} of ${all} ${men} if you win, ${t(lost)} if you do not.`;
  const one = won || lost || r.losses;
  return one?.[1] > 0 ? `You may lose ${t(one.map(Math.round))} of ${all} ${men}.` : '';
}

// ---------------------------------------------------------------- the full game: one question, one number
const sum = (u) => count(u || {}),
  hero_id = (h) => (typeof h === 'string' ? h : h?.id || ''),
  who_id = (h) => h?.who || hero_id(h), // a card of fame.js: id is what he looks like
  sig = (x) => 1 / (1 + Math.exp(-x)),
  ERR = [0, 0.35, 0.15, 0, 0], // how far off a number of theirs may be, by how well you know them (war.md 10)
  DRAWS = 8,
  FAR_OFF = 60, // tiles: who marches further than this does not know what weather and hour he will meet
  MISS = 0.1, // so far off the played fights may be at most
  ROUGHLY = 0.22; // and the sums alone, before any fight has been played: 6 of 10 matches lie nearer (test/scry_plan.mjs true, 15 matches)
const wind = (rnd, w) => ({ a: rnd() * Math.PI * 2, v: Math.min(1, (SKIES[w]?.wind ?? 0.35) * (0.6 + 0.8 * rnd())) });
const drawn = (f, d) => ({ ...f, hard: d.hard ?? f.hard, sides: f.sides.map((q, s) => (s === f.me ? q : { ...q, units: d.units, plan: d.plan })) });
const sea_odds = (f) => {
  const [a, b] = f.sides;
  return 3 * (Math.log(Math.max(1, fleet_worth(b.units)) / Math.max(1, fleet_worth(a.units))) + (SEA_ODDS[b.plan?.strat]?.[a.plan?.strat] || 0));
};
// list: [{d, x: balance for side 1, w}] -> chance of side 1, the middle 60 of 100 of it (80 when nobody has counted them), and what each side would lose: [men, weight] as Scry keeps them
function sums_of(f, list, there = null) {
  const P = list.map((q) => ({ p: clamp(Number.isFinite(q.x) ? sig(q.x) : 0.5, 0.01, 0.99), w: q.w })).sort((a, b) => a.p - b.p),
    win = P.reduce((n, q) => n + q.p * q.w, 0),
    at = (share) => {
      let n = 0;
      for (const q of P) if ((n += q.w) >= share - 1e-9) return q.p;
      return P.at(-1).p;
    },
    L = H.lose[f.sea || !f.sides[0].home ? 'field' : there?.len >= 25 ? 'storm' : 'village'],
    said = [[], []];
  for (const { d, x, w } of list) {
    const p = clamp(sig(x), 0.01, 0.99),
      n = f.sides.map((q, s) => sum(s === f.me ? q.units : d.units));
    for (const over of [0, 1]) {
      const chance = w * (over ? p : 1 - p),
        won = Math.min(0.9, L[0] * Math.exp((-Math.max(-1.2, over ? x : -x) / 3) * L[1]));
      for (const k of [0.6, 0.85, 1.15, 1.4])
        for (const s of [0, 1]) said[s].push([Math.round(n[s] * Math.min(1, (s === over ? won : L[s ? 2 : 3]) * k)), chance / 4]);
    }
  }
  const out = f.unsure ? 0.1 : 0.2; // of foes nobody has counted 8 in 10 lie inside, else 6 in 10
  return { win, range: [at(out), at(1 - out)], said };
}
const spread_of = (L) => {
  L = [...L].sort((a, b) => a[0] - b[0]);
  const at = (share) => {
    let n = 0;
    for (const [v, w] of L) if ((n += w) >= share - 1e-9) return v;
    return L.at(-1)?.[0] ?? 0;
  };
  return [at(0.1), at(0.5), at(0.9)];
};

// A place nobody has touched has no pieces on the land yet (towns.js): here it stands as it would, on a land of its own.
function as_it_stands(c, pl) {
  const land = c.land,
    q = land.places?.get(pl.id);
  if (!land.earth || pl.town || pl.id === 'home' || !q || land.of_place(pl.id).some((p) => p.kind === 'keep')) return land;
  const o = town_of(c, pl),
    L = Object.create(land),
    line = land.walls?.get(pl.id);
  L.pieces = new Map(land.pieces);
  let id = land._next + 1000;
  const add = o.pieces.map((p) => {
    const n = p.copy();
    n.id = id++;
    L.pieces.set(n.id, n);
    return n;
  });
  L._next = id;
  L.new_id = new Map(o.pieces.map((p, i) => [p.id, add[i].id])); // plans know these pieces by the ids below 0
  L.of_place = (x) => (x === pl.id ? add : land.of_place(x));
  L.places = new Map(land.places);
  L.places.set(pl.id, { ...q, keep: add[o.keep]?.id || 0, look: { ...o.look } });
  L.ground = land.ground.slice();
  L.base = land.base.slice();
  if (o.blocks.length) {
    ground_with(land, o.blocks, L.ground);
    ground_with(land, o.blocks, L.base);
  }
  for (const [i, t] of (line?.tiles || []).entries()) L.ground[t] = L.base[t] = line.under[i];
  return L;
}

// The match on that land, its plans with the ids the pieces have there.
function on_land(g, world) {
  const N = world.new_id,
    there = (p) => (N && p?.ways ? { ...p, ways: p.ways.map((w) => ({ ...w, piece: N.get(w.piece) ?? w.piece })) } : p);
  return {
    ...g,
    world,
    sides: g.sides.map((q) => ({ ...q, plan: there(q.plan) })),
    draws: g.draws.map((d) => ({ ...d, plan: there(d.plan) })),
    plus: g.plus?.map((x) => (x.hit && N ? { ...x, hit: { ...x.hit, piece: N.get(x.hit.piece) ?? x.hit.piece } } : x)),
  };
}

// What the siege has done to the place and to the men in it, and the gate that is bought: written down as far.js does it.
function gifts(c, g, pl, me) {
  const by = g.sides[1].owner,
    bought = me === 1 && !!Spies.gate_of(c, by, pl.id), // a traitor in your own house is not told
    storm = { kind: 'storm', place: pl.id, owner: [pl.owner, by] },
    L = fort_gifts(c, storm, () => storm_gifts(c, storm, bought));
  if (bought && !L.some((x) => x.hit?.by === 'gate')) {
    const ways = fronts(c, pl, by).filter((w) => w.piece),
      w = ways.find((q) => q.gate) || ways[0]; // nobody has been there yet: its gate is only worked out
    if (w) L.unshift({ n: 1, hit: { piece: w.piece, share: 1, by: 'gate' } });
  }
  if (!L.length) return;
  g.plus = L;
  if (L.some((x) => x.hit)) g.gate = bought ? 'bought' : 'open';
  g.nerve = L.reduce((n, x) => n + (x.nerve || 0) * (x.s ? 1 : -1), 0);
}

// Everything that is asked, in one shape. null: there is nothing to forecast.
function question(c, x) {
  if (!x) return null;
  const plan = x.plan || x.battle || (Array.isArray(x.put) ? x : null),
    F = x.fight ? (typeof x.fight === 'object' ? x.fight : c.fights.find((f) => f.id === x.fight)) : null,
    own = !x.by || ['general', 'rival'].includes(x.by) ? 'you' : x.by;
  if (F) {
    const me = Math.max(0, F.owner.indexOf(own)),
      g = c._field_args(F),
      site = F.kind === 'storm' && c.places.get(F.place).kind === 'site' && !c.land.keep?.(F.place);
    if (site) g.sides[0].home = false;
    return {
      g,
      me,
      own,
      F,
      plan: plan || F.wait?.plan || F.plan || (g.sides[me].owner === own && F.far?.args?.sides?.[me]?.plan) || given_plan(c, F, me), // what they fight by, not what a general would choose today
      kind: F.kind,
      t: F.kind === 'storm' ? c.places.get(F.place) : null,
      site,
      p: c.armies.get(F.a[1][0])?.p,
    };
  }
  const find = (id) => (id && typeof id === 'object' ? id : c.places.get(id) || c.armies.get(id) || null),
    t = find(x.target ?? x.to ?? plan?.to),
    hold = x.kind === 'hold' || plan?.kind === 'hold';
  if (!t) return null;
  // who comes, or who stands there when a place of yours is attacked
  const go = (x.armies || (x.army ? [x.army] : (x.go || []).map((g) => g.army).filter(Boolean)))
      .map((a) => (typeof a === 'object' ? a : c.armies.get(a)))
      .filter(Boolean),
    from = c.places.get(x.from) || c.places.get(x.go?.[0]?.place) || seat(c),
    units = {};
  if (sum(x.units)) Object.assign(units, x.units);
  else if (go.length) for (const a of go) for (const k in a.units) units[k] = (units[k] || 0) + a.units[k];
  else if (plan && !hold) for (const q of plan.put) if (!q.k.startsWith('hero_')) units[q.k] = (units[q.k] || 0) + q.n;
  const all = go.length > 0 && sum(units) === go.reduce((n, a) => n + sum(a.units), 0);
  if (hold) {
    const foe = x.foe?.units
      ? x.foe
      : [...c.armies.values()].find(
          (a) => !a.fight && (a.id === t.siege?.army || (a.order?.place === t.id && c.hostile(a.owner, own) && dist(a.p, t.p) < 200)) && a.owner !== own,
        );
    if (!foe) return null;
    const g = fight_args(c, c.armies.get(foe.id) === foe ? foe : { engines: {}, ...foe, id: 0, p: foe.p || t.p }, t);
    return g && { g, me: 0, own, plan: plan || t.plan, kind: 'storm', t, p: foe.p, foe: foe.id ? foe : null, a: [[], foe.id ? [foe.id] : []] };
  }
  if (!sum(units)) return null;
  const e = { ...x.engines };
  if (!x.engines) for (const a of go) for (const k in a.engines || {}) e[k] = (e[k] || 0) + a.engines[k];
  const who = {
      owner: own,
      units,
      engines: e,
      hero: x.hero ?? go.find((a) => a.hero)?.hero ?? '',
      p: x.p || go[0]?.p || from?.p,
      gear: from?.gear,
      supply: 1,
      fed: go[0]?.fed ?? 0.5,
    },
    g = fight_args(c, who, t, { raid: !!x.raid, ambush: !!x.ambush, ...(c.full && t.owner !== own && { seen: own }) });
  if (!g) return null;
  if (all) Object.assign(g.sides[1], side_war(c, go));
  return {
    g,
    me: 1,
    own,
    plan: plan || go.map((a) => a.plan).find((p) => p && (!p.to || p.to === t.id)),
    kind: plan?.kind === 'sea' || x.kind === 'sea' ? 'sea' : t.kind ? 'storm' : 'field',
    t,
    p: who.p,
    a: [t.kind ? [] : [t.id], go.map((a) => a.id)],
  };
}
// What you know of them: 0 nothing, 1 about how many, 2 what kinds, 3 to the man, 4 also what they mean to do.
function knows(c, own, t, F) {
  if (F || !t || t.owner === own) return 3; // they stand before each other
  if (c.fx?.('war.oracle', own)) return 3; // the Oracle
  const lvl = Intel.STUB ? 0 : Intel.intel_of(c, own, t.id)?.lvl || 0;
  return Math.max(lvl, own === 'you' ? (known(c, t).sure ? 3 : 1) : Intel.STUB ? 3 : 0);
}
const toss = (s) => (text(2166136261, s) % 1000) / 1000;
// The foes they may turn out to be: [{units, w}]
function foes(c, own, q, side, lvl, N = DRAWS) {
  const n = count(side.units);
  if (lvl > 2 || !n) return [{ units: { ...side.units }, w: 1 }];
  const out = [],
    seen = lvl > 1,
    mix = kingdom_of(c, side.owner)?.mix || {},
    base = {};
  if (seen) Object.assign(base, side.units);
  else if (q.kind === 'sea') {
    // sails far off: how many, not which. Two in three are the big ones of their age
    const age = age_of_fleet(side.units);
    for (const [r, part] of [
      ['main', 2 / 3],
      ['escort', 1 / 3],
    ]) {
      const k = Object.keys(SHIPS).find((id) => ship_row(id).age === age && ship_row(id).role === r);
      if (k) base[k] = n * part; // a handful of ships can be counted
    }
  } else {
    const m = sum(mix) ? mix : { line: 3, shot: 2 };
    for (const r in m) {
      const k = pick_kind(c, side.owner, r) || pick_kind(c, side.owner, 'line') || 'spear';
      base[k] = (base[k] || 0) + (about(n) * m[r]) / sum(m);
    }
  }
  for (let i = 0; i < N; i++) {
    const u = (2 * i + 1) / N - 1, // -1 .. 1, evenly
      k = lvl ? 1 + ERR[lvl] * u : 0.5 * (1.8 / 0.5) ** ((u + 1) / 2),
      units = {};
    for (const j in base) units[j] = Math.max(1, Math.round(base[j] * k * (seen ? 1 : 0.7 + 0.6 * toss(side.owner + i + j))));
    out.push({ units, w: 1 / N });
  }
  return out;
}
function side_plan(plan, side) {
  if (!plan) return null;
  const p = plan_side(plan),
    h = hero_fig(who_id(side.hero));
  if (h && p.kind !== 'sea' && !p.put.some((q) => q.k === 'hero_' + h)) p.put.push({ z: p.hero || 'RS', k: 'hero_' + h, n: 1, form: '' });
  return p;
}
// Who leads them, as fame.js has it when the fight begins, but without writing anything down. ff: the fight, or what it would be.
function led(c, ff, side, s, seen) {
  const h = c.heroes?.get(hero_id(side.hero)),
    m = marshal_at(c, ff, s),
    x = General.general_of(c, ff, s)?.skill || 3;
  side.skill = h && side.owner === 'you' ? Math.max(x, Math.min(10, (h.lead ?? 5) + ((h.level || 1) - 1) / 2)) : x;
  if (m && seen) side.hero = hero_card(m);
  else if (h) side.hero = hero_card(h);
  return m && m.met > 1 && m.strat ? m.strat : ''; // how he likes to fight is known when you have met him twice
}
// The match as Scry plays it and quick.js adds it up.
// x.more: men who will have come by then
export const match_of = (c, x, tries = DRAWS) => (x?.more ? Intel.ahead(x.to, x.more, () => match_in(c, x, tries)) : match_in(c, x, tries));
function match_in(c, x, tries) {
  const q = question(c, x);
  if (!q || !sum(q.g.sides[0].units) || !sum(q.g.sides[1].units)) return q && { ...q, empty: true };
  const { g, me, own, t } = q,
    foe = 1 - me,
    storm = !!g.sides[0].home,
    lvl = knows(c, own, me ? t || null : q.foe || null, q.F),
    pl = t?.kind ? t : null,
    kind = (s) => (q.kind === 'sea' ? 'sea' : q.kind === 'storm' && pl ? (s ? 'storm' : 'hold') : 'field'),
    to = q.F ? (q.F.kind === 'storm' ? q.F.place : q.F.a[foe][0]) : t.id,
    far = !q.F && q.p && dist(q.p, g.p) > FAR_OFF;
  const ff = q.F || { kind: q.kind, place: pl?.id || '', owner: g.sides.map((y) => y.owner), a: q.a },
    likes = [0, 1].map((s) => {
      const k = KINGDOMS[g.sides[s].owner];
      if (k) g.sides[s].style = k.style;
      return led(c, ff, g.sides[s], s, s === me || lvl > 1);
    });
  forts_in(c, ff, g.sides, GROUNDS); // how hard the walls of this ground are, the age of both, who has dug himself in
  if (lvl < 2) delete g.sides[foe].dug;
  if (far) g.night = g.rain = g.mist = g.snow = false;
  const night = !!g.night,
    as_who = (s, units, other) => ({
      ...{ owner: g.sides[s].owner, units, engines: g.sides[s].engines || {}, hero: hero_id(g.sides[s].hero), p: s ? q.p : t?.p, night },
      foe: { owner: other.owner, units: other.units, engines: other.engines || {} },
    }),
    D = foes(c, own, q, g.sides[foe], lvl, tries),
    say = (lvl > 3 && Intel.intel_of(c, own, t?.id)?.strat) || likes[foe],
    mine = q.plan && (q.plan.strat ? plan_fix(c, { ...q.plan, to }, g.sides[me].units) : null);
  g.sides[me].plan = side_plan(
    mine ||
      plan_auto(
        c,
        as_who(
          me,
          g.sides[me].units,
          D[Math.floor(D.length / 2)].units ? { ...g.sides[foe], units: D[Math.floor(D.length / 2)].units } : g.sides[foe],
        ),
        pl || to,
        kind(me),
        g.sides[me].skill || 5,
        { strat: likes[me] || undefined },
      ),
    g.sides[me],
  );
  // Their general takes the best plan he sees for the men he has, so that is the one to reckon with. It is never named; with a spy who knows it (level 4), or
  // when you know the marshal's habits, it is that one.
  const you_there = ff.a?.[me]?.[0] || { id: '', owner: own, units: g.sides[me].units, engines: g.sides[me].engines || {}, p: q.p || g.p }; // whom he has before him
  const draws = D.map((d) => {
    const L = plan_best(c, as_who(foe, d.units, g.sides[me]), pl || you_there, kind(foe), g.sides[foe].skill, say ? 20 : 1),
      y = (say && L.find((z) => z.strat === say)) || L[0];
    return { units: d.units, plan: side_plan(y?.plan, g.sides[foe]), w: d.w, hard: storm && !me ? hard_of(c, pl, y?.plan, g.sides[1].owner) : undefined };
  });
  const big = draws[Math.floor(draws.length / 2)];
  g.sides[foe].units = big.units;
  g.sides[foe].plan = big.plan;
  Object.assign(g, {
    full: true,
    me,
    draws,
    weather: far ? 'clear' : g.sky || c.weather,
    sea: q.kind === 'sea',
    site: q.site,
    unsure: lvl < 2,
    from: q.p ? arrives(c, q, g, storm && pl) : null,
  });
  if (storm && me) g.hard = hard_of(c, pl, g.sides[1].plan, own);
  if (storm && pl) gifts(c, g, pl, me);
  if (storm && pl.owner === 'you') g.sides[0].wood = Math.floor(pl.store?.wood || 0);
  return { ...q, lvl, sure: lvl > 1, storm, kind: kind(me), pl };
}
// Whoever is still on the road ends before the gate, as Campaign walks him there, and begins there. From the straight line of his home he could begin in a pocket
// without a way to the walls: then every trial fight ended by the clock, 0 against 0, and counted as lost.
// A village has no gate: there gate_of is the middle of the green, and men who began on it were in the hall at once. They halt outside, where their road comes in.
const arrives = (c, q, g, pl) => {
  const at = pl && !q.F && dist(q.p, pl.p) > (pl.rim || 12) + 14 ? halt(c, q.p, pl, g.sides[1].owner) : q.p;
  return V(at.x, at.y);
};
const halts = new WeakMap(); // campaign -> { rev, at }: only a shortcut, never saved
function halt(c, from, pl, owner) {
  const gate = c.gate_of(pl, from, owner),
    r = pl.rim + 3;
  if (dist(gate, pl.p) >= r || (pl.kind !== 'village' && pl.kind !== 'site')) return gate;
  const rev = `${c.land.rev}|${c.land.plan_rev}|${c.land.ground_rev}|${c.land.ways_rev}`,
    M = halts.get(c)?.rev === rev ? halts.get(c).at : (halts.set(c, { rev, at: new Map() }), halts.get(c).at),
    key = `${owner}|${Math.round(from.x)},${Math.round(from.y)}|${pl.id}`;
  let at = M.get(key);
  if (!at) {
    const asked = c._asked, // it must not make an army wait who asks for a way in this step
      home = c._list().find((z) => dist(z.p, from) < 2), // new armies form up before their gate
      a = { p: home ? c.gate_of(home) : V(from.x, from.y), path: [] };
    a.path = [...c.way(a.p, gate, owner)];
    c._asked = asked;
    c._stop_short(a, pl.p, r);
    at = a.path.at(-1) || a.p;
    if (dist(at, pl.p) > r + 2) {
      // no way there, or one that ends on the road: straight from where they come
      const d = dist(from, pl.p) || 1;
      at = V(pl.p.x + ((from.x - pl.p.x) * r) / d, pl.p.y + ((from.y - pl.p.y) * r) / d);
    }
    M.set(key, at);
  }
  return at;
}
const hard_of = (c, pl, plan, own) => fronts(c, pl, own).find((f) => f.id === plan?.front?.[0] || f.piece === plan?.ways?.[0]?.piece)?.hard || 3;

// The same words the other way round, when you are the one who stands there.
const SWAP = {
  You: 'They',
  They: 'You',
  Your: 'Their',
  Their: 'Your',
  your: 'their',
  their: 'your',
  yours: 'theirs',
  theirs: 'yours',
  Theirs: 'Yours',
  Yours: 'Theirs',
  them: 'you',
  they: 'you',
};
export const turned = (t) =>
  t.replace(/\byou have\b|\b(You|They|Your|Their|your|their|yours|theirs|Theirs|Yours|them|they|you)\b/g, (w) =>
    w === 'you have' ? 'they have' : w === 'you' ? 'them' : SWAP[w] || w,
  );
const tenths = (p) => (p < 0.05 ? 'hardly ever' : p > 0.95 ? 'nearly always' : `about ${Math.round(p * 10)} in 10`);
// The answer in the shape everybody shows. r: { win of side 1, range, why, losses as said }
function answer(M, r) {
  const me = M.me,
    turn = (p) => (me ? p : 1 - p),
    win = Math.round(clamp(turn(r.win), 0.01, 0.99) * 100) / 100,
    [a, b] = r.range.map(turn).sort((x, y) => x - y),
    mid = turn(r.quick),
    half = (v) => Math.hypot(v, r.miss),
    lo = clamp(win - half(Math.max(0, mid - a)), 0.01, win),
    hi = clamp(win + half(Math.max(0, b - mid)), win, 0.99),
    word = word_of(win),
    mine = sum(M.g.sides[me].units);
  return {
    win,
    lo: Math.round(lo * 100) / 100,
    hi: Math.round(hi * 100) / 100,
    word: M.sure ? word : `A guess: ${word.toLowerCase()}`,
    say: tenths(win),
    losses: [r.loss[me][0], r.loss[me][2]],
    loss: [r.loss[me], r.loss[1 - me]],
    ends: r.ends ? { won: r.ends[me ? 1 : 0][me], lost: r.ends[me ? 0 : 1][me] } : null, // of your men, when you win and when you do not
    why: r.why.map((w) => (me ? w : { text: turned(w.text), n: -w.n })),
    mine,
    foe: sum(M.g.sides[1 - me].units),
    sure: M.sure,
    lvl: M.lvl,
    kind: M.kind,
    strat: M.g.sides[me].plan?.strat || '',
    fights: r.fights,
    settled: r.settled,
    done: r.done,
  };
}
const EMPTY = (M) => {
  const all = sum(M.g.sides[M.me].units),
    win = all ? 1 : 0;
  return {
    ...{ win, lo: win, hi: win, word: win ? 'Nobody is there to stop you' : 'You have nobody to send', say: win ? 'nearly always' : 'hardly ever' },
    ...{
      losses: [0, 0],
      loss: [
        [0, 0, 0],
        [0, 0, 0],
      ],
      why: [{ text: win ? 'It is empty' : 'Nobody goes', n: win ? 50 : -50 }],
      mine: all,
      foe: 0,
    },
    ...{ sure: true, lvl: 3, kind: M.kind, strat: '', fights: 0, settled: true, done: true },
  };
};
// reasons for the sums: every difference alone and without it
function reasons_of(g, win, at) {
  if (g.sea) {
    const n = Math.round(win * 100) - 50;
    return n ? [{ text: n > 0 ? 'Your ships are the stronger' : 'Their ships are the stronger', n }] : [];
  }
  const L = differences(g),
    v = matches(g, L).map((m) => clamp(odds(m, m.sides[0].home ? at : null) || 0, -3, 3) / 3);
  return lead(L, v, win, 0, g.sides[0].home, true);
}
const g_land = (c, pl) => (pl ? town_land(c, pl) : c.land);
function at_once(c, M, why = true) {
  const land = g_land(c, M.pl),
    g = { ...M.g, world: land, land },
    at = g.sides[0].home ? works(land, M.pl.id) : null,
    all = g.draws.reduce((n, d) => n + d.w, 0),
    S = sums_of(
      g,
      g.draws.map((d) => ({ d, x: g.sea ? sea_odds(drawn(g, d)) : odds(drawn(g, d), at), w: d.w / all })),
      at,
    );
  return answer(
    { ...M, me: g.me },
    {
      win: S.win,
      quick: S.win,
      range: S.range,
      miss: ROUGHLY + 0.02 * (4 - Math.min(4, M.lvl || 0)), // the less you know of them, the wider
      loss: S.said.map(spread_of),
      why: why ? reasons_of(g, clamp(S.win, 0.01, 0.99), at) : [],
      fights: 0,
      settled: false,
      done: false,
    },
  );
}
// draws: how many foes are tried where you do not know them; fewer to weigh many ideas against each other
export function odds_of(c, x, { why = true, draws = DRAWS } = {}) {
  const M = match_of(c, x, draws);
  return M && (M.empty ? EMPTY(M) : at_once(c, M, why));
}

// ---- what a page has had played, remembered beside the campaign and never saved
const played = new WeakMap(); // campaign -> Map key -> {M, s}
const KEEP = 40;
const stood = new WeakMap(); // campaign -> the place asked about last, as it stands
// whole or broken: the walls of the place
function walls_print(land, pl) {
  let h = pl.town ? 1 : 2;
  for (const q of land.of_place(pl.id)) if (q.kind !== 'house') h = hash(hash(h, q.id * 2 + (q.dead ? 1 : 0)), Math.round(q.hp));
  return h;
}
function table(c) {
  if (!played.has(c)) played.set(c, new Map());
  return played.get(c);
}
const name_of = (M) => `${M.lvl}/${M.me}/${scry_key({ ...M.g, from: M.g.from })}`;
const shown = (q) => {
  const r = q.s.state();
  if (q.at === r) return q.last;
  q.at = r;
  return (q.last = answer(q.M, {
    ...{
      win: r.win,
      quick: r.quick,
      range: r.range,
      miss: r.fights ? Math.min(MISS, (0.84 * r.error) / 1.64) : ROUGHLY,
      loss: r.losses.map((l) => [l.lo, l.mid, l.hi]),
    },
    ...{ why: r.why.length ? r.why : reasons_of(q.M.g, r.win), fights: r.fights, settled: r.settled, done: r.done, ends: r.ends },
  }));
};
// Has the battle all these soldiers? Those of an age come into it with that age; until then the sums are all there is.
const playable = (g) =>
  g.sea || [...g.sides, ...g.draws].every((q) => Object.keys(q.units).every((k) => !(q.units[k] > 0) || Battle.KINDS.includes(k)));
export function odds_ask(c, x, now = () => 0) {
  const M = match_of(c, x);
  if (!M) return null;
  if (M.empty) return { done: true, state: () => EMPTY(M), step: () => EMPTY(M) };
  if (!playable(M.g)) {
    const last = { ...at_once(c, M), done: true };
    return { done: true, state: () => last, step: () => last };
  }
  const T = table(c),
    key = name_of(M);
  let q = T.get(key);
  if (!q) {
    const L = c.land,
      ground = M.pl ? `${L.rev}|${L.plan_rev}|${L.ground_rev}|${L.tree_rev}|${walls_print(L, M.pl)}` : '',
      had = M.pl && stood.get(c),
      there = !M.pl ? L : had?.place === M.pl.id && had.ground === ground ? had.land : as_it_stands(c, M.pl);
    if (M.pl && there !== had?.land) stood.set(c, { place: M.pl.id, ground, land: there, windows: new Map() }); // one copy of the land for all plans against a place
    const g = on_land(M.g, there);
    q = {
      M: { ...M, g: { ...g, world: null } },
      s: new Scry(g, now, { key, why: true, ground, windows: M.pl ? stood.get(c).windows : null }),
      step: (ms) => (q.s.step(ms), shown(q)),
      state: () => shown(q),
    };
    Object.defineProperty(q, 'done', { get: () => q.s.done });
    T.set(key, q);
    if (T.size > KEEP) T.delete(T.keys().next().value);
  }
  return q;
}
export function odds_seen(c, x) {
  const M = match_of(c, x);
  if (!M || M.empty) return M && EMPTY(M);
  const q = table(c).get(name_of(M));
  return q?.s.n ? shown(q) : at_once(c, M);
}

// ---------------------------------------------------------------- what would change it most
const ROUGH = { why: false, draws: 3 };
export function odds_more(c, x, most = 3) {
  const M = match_of(c, x);
  if (!M || M.empty) return [];
  const me = M.me,
    side = M.g.sides[me],
    q = {
      by: M.own,
      units: { ...side.units },
      engines: { ...side.engines },
      hero: who_id(side.hero),
      p: M.p,
      plan: M.g.sides[me].plan && { ...M.g.sides[me].plan, to: M.pl?.id ?? M.t?.id },
    },
    ask = M.F
      ? { fight: M.F.id, by: M.own }
      : { ...q, target: x.target ?? x.to ?? M.t?.id, kind: M.kind, foe: x.foe, from: x.from, go: x.go, armies: x.armies, army: x.army },
    base = odds_of(c, { ...ask, plan: q.plan }, ROUGH).win,
    out = [],
    n = sum(side.units),
    try_ = (id, words, more) => {
      const y = { ...ask, plan: q.plan, ...more },
        r = odds_of(c, y, ROUGH);
      if (r) out.push({ id, text: words, n: Math.round((r.win - base) * 100), win: r.win, x: y });
    };
  // another way to fight: the best of them
  const me_now = { owner: M.own, units: side.units, engines: side.engines || {}, hero: who_id(side.hero), p: M.p, night: M.g.night },
    where = M.pl || M.t?.id,
    can = new Set(
      plan_can(c, me_now, where, M.kind)
        .filter((s) => !s.why)
        .map((s) => s.strat),
    );
  for (const y of plan_best(c, me_now, where, M.kind, 9, 20)) {
    const S = (M.kind === 'sea' ? SEA_STRATS : STRATS)[y.strat];
    if (S && !S.quiet && can.has(y.strat) && y.strat !== q.plan?.strat)
      try_('strat', `Fight another way: ${S.name}`, { plan: { ...y.plan, by: 'you' } });
  }
  if (M.kind === 'storm' && M.pl)
    for (const f of fronts(c, M.pl, M.own))
      if (f.id !== q.plan?.front?.[0])
        try_('way', `Another way in: ${f.words}`, {
          plan: { ...q.plan, front: [f.id, ...(q.plan.front || []).filter((y) => y !== f.id)].slice(0, 2) },
        });
  if (!M.F && M.kind !== 'sea') {
    const plus = Math.max(5, Math.round((n * 0.25) / 5) * 5),
      add = (k, m) => ({ units: { ...side.units, [k]: (side.units[k] || 0) + m }, armies: undefined, army: undefined, go: undefined });
    for (const r of ['line', 'shot', 'assault', 'hunter', 'pierce', 'shock', 'raider']) {
      const k = pick_kind(c, M.own, r);
      if (!k) continue;
      const m = r === 'shock' || r === 'raider' ? Math.max(3, Math.round(plus / 3)) : plus;
      try_('men', `${m} more ${name_men(k, m)}`, add(k, m));
    }
    if (M.kind === 'storm' && M.g.sides[0].home) {
      const e = side.engines || {};
      if (!(e.ladder > 1)) try_('ladder', 'Two more ladders', { engines: { ...e, ladder: (e.ladder || 0) + 2 } });
      if (!e.ram) try_('ram', 'Bring a ram', { engines: { ...e, ram: 1 } });
      try_('thrower', 'One more stone thrower', { engines: { ...e, thrower: (e.thrower || 0) + 1 } });
    }
    if (!side.hero) {
      const h = [...(c.heroes?.values() || [])].find((y) => (y.owner || 'you') === M.own && !y.dead && !y.hurt && !y.army);
      if (h) try_('hero', `${h.name} leads them`, { hero: h.id });
    }
  }
  // of each sort only the best, and nothing that hardly matters
  const best = new Map();
  for (const y of out) if (y.n >= 3 && y.n > (best.get(y.id)?.n || 0)) best.set(y.id, y);
  const all = odds_of(c, { ...ask, plan: q.plan }, { why: false }).win,
    L = [...best.values()]
      .sort((a, b) => b.n - a.n || (a.id < b.id ? -1 : 1))
      .slice(0, most)
      .map((y) => ((w) => ({ ...y, win: w, n: Math.round((w - all) * 100) }))(odds_of(c, y.x, { why: false }).win)) // against all the foes they may be, as on the screen
      .filter((y) => y.n >= 3)
      .sort((a, b) => b.n - a.n || (a.id < b.id ? -1 : 1));
  if (!M.sure && L.length < most + 1)
    L.splice(most - 1, 1, { id: 'scout', text: 'Send scouts first: we do not know how many men they have', n: 0, win: all, x: null });
  return L;
}
