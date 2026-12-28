// What would become of this fight? The real one (field.js), fought several times out of sight and in small slices, from the same arguments.
// Reads the land once, when it is asked, and never touches it: every fight has its own copy. No clock in here: the caller lends one.
//   const S = new Scryer(() => performance.now());
//   const s = S.ask(scry_args(c, army, target, { raid: true }));   // the same match gives the same s back, with all it knows already
//   const r = s.step(3);                                          // at most about 3 ms more; r is what is known so far, at once the quick sum
import { has_ways, field_at, storm_from } from './walls.js';
import { Battle } from './battle.js';
import { World, makeRng } from './world.js';
import { Nav } from './nav.js';
import { resolve, odds, works } from './quick.js';
import { fight_args, LEARN, word_of, unsure } from './war.js';
import { GAP } from './far.js';
import { differences, matches, lead } from './reasons.js';

const V = (x, y) => ({ x, y }), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), count = u => { let n = 0; for (const k in u) n += u[k] || 0; return n; }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// least, most: fights. sure: stop when the share is known this well (nine times in ten). quick: how many fights the quick sum is worth before the first one; it fades. still: seconds without a wound until the comers go home. each: at most so many fights for every match that is played to find the reasons, fewer when its worth is known to within clear
export const SCRY = { least: 12, most: 110, storm: 60, sure: 0.08, quick: 4, still: 150, long: 900, each: 24, each_storm: 14, clear: 0.09 };

// The arguments of forecast(), and what else campaign.js gives a real fight: where they come from, who still fights plainly, wood for the oil.
export function scry_args(c, who, target, how = {}) {
  const f = fight_args(c, who, target, how); if (!f) return null;
  const a = typeof who === 'object' ? who : c.armies.get(who), t = typeof target === 'object' ? target : c.places.get(target) || c.armies.get(target), [d, s] = f.sides;
  const road = a.path?.length && t.kind && dist(a.path[a.path.length - 1], t.p) < (t.rim || 12) + 6 ? a.path.filter(q => dist(q, t.p) > 27).at(-1) : null;
  f.from = road ? V(road.x, road.y) : a.p ? V(a.p.x, a.p.y) : null; f.road = !!road; f.site = t.kind === 'site';
  for (const q of f.sides) { if (q.owner !== 'you' && c.day < LEARN) q.plain = true; if (c.lords.get(q.owner)?.learned && q.owner === 'vale') q.form = { knight: 'wedge', rider: 'wedge' }; }
  if (t.kind && t.owner === 'you') d.wood = Math.floor(t.store?.wood || 0);
  if (s.hero) s.hero = c.heroes?.get(s.hero) || s.hero; if (d.hero) d.hero = c.heroes?.get(d.hero) || d.hero;
  return f;
}

const hash = (h, v) => Math.imul(h ^ v, 16777619) >>> 0, text = (h, s) => { for (let i = 0; i < s.length; i++) h = hash(h, s.charCodeAt(i)); return h; };
const flat = o => o && typeof o === 'object' ? Object.keys(o).filter(k => o[k]).sort().map(k => k + ':' + (typeof o[k] === 'object' ? flat(o[k]) : o[k])).join(',') : String(o ?? '');
const heroOf = h => !h ? '' : typeof h === 'string' ? h : { id: h.id || h.name, name: h.name || '', level: h.level || 1 };
const close = f => !!f.from && (f.sides[0].home ? !f.road : dist(f.from, f.p) < 9);
// Two matches with the same key are the same match. Places are taken roughly, so that an army on the march is not a new match at every step.
export function scry_key(f) {
  let h = 2166136261; const p = f.p || V(0, 0), storm = f.sides[0].home, w = f.world;
  if (f.place && w?.pieces) for (const q of w.pieces.values()) if (q.place === f.place && q.kind !== 'house') h = hash(hash(h, q.id * 8 + (q.dead ? 1 : 0)), Math.ceil((q.hp_max ? q.hp / q.hp_max : 1) * 5));
  const from = !f.from ? '' : close(f) ? Math.round(f.from.x - p.x) + ',' + Math.round(f.from.y - p.y) : Math.round(Math.atan2(f.from.x - p.x, f.from.y - p.y) / (Math.PI / 4)) & 7;
  const one = q => [q.owner, flat(q.units), flat(q.engines), flat(heroOf(q.hero)), flat(q.rank), flat(q.gear), Math.round((q.supply ?? 1) * 5), Math.round((q.fed ?? 0.5) * 4), q.ambush ? 'a' : '', q.raid ? 'r' : '', q.plain ? 'p' : '', flat(q.form), q.wood === undefined ? '' : Math.min(6, Math.floor(q.wood / 8))].join('|');
  return [f.place, storm ? 's' : Math.round(p.x / 8) + ',' + Math.round(p.y / 8), from, f.night ? 1 : 0, f.rain ? 1 : 0, f.mist ? 1 : 0, f.snow ? 1 : 0, one(f.sides[0]), one(f.sides[1]), h].join('/');
}

// A field of its own for every fight: what a fight changes is copied, the rest is shared.
function field_of(win) {
  const w = Object.assign(Object.create(World.prototype), win), pieces = new Map();
  for (const [id, q] of win.pieces) { const c = q.copy(); c.was = []; pieces.set(id, c); }
  w.pieces = pieces; w.ground = win.ground.slice(); w.fresh = win.fresh.slice(); w._undo = []; w._redo = []; w.garrison = { ...win.garrison }; w.bag = { ...win.bag };
  return w;
}

export class Scry {
  // why: find the reasons too, with more fights, when the number is settled. of, most: a match that differs a little from another one (of), played most times.
  constructor(f, now, { key = scry_key(f), why = false, of = null, most = 0 } = {}) {
    this.key = key; this.now = now; this.why = why; this.of = of; this.done = this.settled = false; this.measured = null; this.n = 0; this.won = 0; this.steps = 0; this.lost = [[], []]; this.each = []; this.real = null; this.part = -1; this.cost = [];
    const side = (q, i) => ({ ...q, ...(q.owner === 'you' && !f.sides[0].home ? { captain: true } : null), units: { ...q.units }, engines: { ...q.engines }, hero: heroOf(q.hero), control: q.owner === 'you' ? 'player' : 'ai', home: i === 0 && !!q.home });
    this.f = { place: f.place || '', p: V(f.p?.x || 0, f.p?.y || 0), from: f.from || null, site: !!f.site, road: !!f.road, night: !!f.night, rain: !!f.rain, mist: !!f.mist, snow: !!f.snow, sides: f.sides.map(side) };
    this.came = this.f.sides.map(q => count(q.units)); this.seed = text(2166136261, key) || 1;
    if (!this.came[0] || !this.came[1]) { this.quick = this.came[1] ? 1 : 0; this.said = [[0], [0]]; this.done = this.settled = true; return; }
    this.most = most || (this.f.sides[0].home ? SCRY.storm : SCRY.most); this.least = Math.min(SCRY.least, this.most); this.sure = most ? -1 : SCRY.sure;
    if (of && !f.open) for (const k of ['win', 'off', 'stand', 'mid', 'u', 'gap', 'near', 'free']) this[k] = of[k]; else this._land(f.world, f.open);
    if (of) { this.quick = 0.5; this.said = [[], []]; } else this._quick();
    if (why) { const g = this._as_asked(); this.differ = differences(g); this.summed = matches(g, this.differ).map(m => { const x = odds(m, m.sides[0].home ? works(m.world, m.place) : null); return Number.isFinite(x) ? clamp(x, -3, 3) / 3 : 0; }); }
    this._run = this._all();
  }
  _as_asked() { return { ...this.f, world: this.win }; }
  // The land as it is now. Whatever happens to it later is not this match any more.
  _land(land, open) {
    const f = this.f, storm = f.sides[0].home; this.near = close(f); const off = !storm && !f.site && f.from ? dist(f.from, f.p) : 0;
    if (off > 0.1) { const u = V((f.from.x - f.p.x) / off, (f.from.y - f.p.y) / off); this.gap = off; this.mid = V(f.p.x + u.x * Math.min(3, off / 2), f.p.y + u.y * Math.min(3, off / 2)); this.u = u; } else this.mid = f.p;       // they meet a few steps before the one who stands
    if (!land.window) { this.win = land; this.off = V(0, 0); return; }
    if (this.of) { this.off = this.of.off; this.win = field_of(this.of.win); for (const [id, q] of this.win.pieces) if (!this.of.f.place || q.place === this.of.f.place) this.win.pieces.delete(id); this.win.rev++; this.win.plan_rev++; return; }       // the same land without the place
    const L = Object.create(land); L._settle = () => {};       // the land itself is only read
    const wide = has_ways(land) && land.keep; this.win = L.window(this.mid, storm ? f.place : null, wide ? { off: storm && f.from ? field_at(land, land.places.get(f.place), f.from) : V(Math.round(this.mid.x), Math.round(this.mid.y)), seal: true } : null); this.off = this.win.off;
    if (wide && storm && f.from) { const s = storm_from(land, land.places.get(f.place), f.from, this.off, 56); this.stand = s && V(s.x - this.off.x, s.y - this.off.y); }
  }
  _quick() {
    const f = this.f, g = { world: this.win, place: f.place, night: f.night, sides: f.sides }, x = odds(g, f.sides[0].home ? works(this.win, f.place) : null);
    this.quick = clamp(Number.isFinite(x) ? 1 / (1 + Math.exp(-x)) : 0.5, 0.01, 0.99); this.said = [[], []];
    for (let k = 1; k <= 24; k++) { const r = resolve({ ...g, seed: this.seed + k }); for (const s of [0, 1]) this.said[s].push(this.came[s] - count(r.left[s])); }
  }
  // Tiles where men can stand and that are not cut off: the largest piece of open land in the window.
  _open(nav) {
    const N = this.win.N, T = N * N, of = new Int32Array(T), stack = [], size = [0]; let best = 0;
    for (let s = 0; s < T; s++) {
      if (of[s] || !nav.walkable(s)) continue;
      const k = size.length; let n = 0; stack.push(s); of[s] = k;
      while (stack.length) { const t = stack.pop(), x = t % N; n++; if (x > 0 && !of[t - 1] && nav.walkable(t - 1)) { of[t - 1] = k; stack.push(t - 1); } if (x < N - 1 && !of[t + 1] && nav.walkable(t + 1)) { of[t + 1] = k; stack.push(t + 1); } if (t >= N && !of[t - N] && nav.walkable(t - N)) { of[t - N] = k; stack.push(t - N); } if (t < T - N && !of[t + N] && nav.walkable(t + N)) { of[t + N] = k; stack.push(t + N); } }
      size.push(n); if (n > size[best]) best = k;
    }
    const out = new Uint8Array(T); for (let t = 0; t < T; t++) if (best && of[t] === best) out[t] = 1;
    return out;
  }
  // Where the two begin, as Campaign._points has it: storms well before the walls, others GAP apart, on the middle of a tile.
  // While they are far from each other nobody knows it to the tile, and in an even fight that can decide: then every fight begins a little differently.
  *_places(rnd) {
    const f = this.f, w = this.win, loc = p => V(p.x - this.off.x, p.y - this.off.y), out = [null, null], N = w.N, H = N / 2, c = loc(f.p), wob = this.near ? 0 : 1, some = r => wob * (2 * rnd() - 1) * r, walls = [];
    if (!this.free) { const nav = new Nav(w, true); yield; this.free = this._open(nav); yield; }
    const free = this.free, can = t => free[t] === 1;
    const find = function* (p, r) {
      let bd = Infinity, best = null;
      for (let y = -56; y < 56; y++) {
        for (let x = -56; x < 56; x++) { const d = (x + 0.5 - p.x) ** 2 + (y + 0.5 - p.y) ** 2; if (d < bd && can((y + H) * N + x + H) && (!r || Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y) >= 26 && walls.every(q => Math.hypot(q.x - x - 0.5, q.y - y - 0.5) >= r))) { bd = d; best = V(x + 0.5, y + 0.5); } }
        if (r && y % 16 === 0) yield;
      }
      return best;
    };
    if (f.site) out[0] = c;
    if (!f.from) return out;
    if (!f.sides[0].home) {
      if (f.site) { out[1] = loc(f.from); return out; }
      if (!this.u) return out;
      const t = Math.atan2(this.u.y, this.u.x) + some(0.25), x = this.near ? this.u.x : Math.cos(t), y = this.near ? this.u.y : Math.sin(t), g = this.near ? Math.max(0, (GAP.field - this.gap) / 2) : 2.5 + some(1) + (GAP.field - 11) / 2, n = this.near ? Math.max(GAP.field, this.gap) - g : GAP.field - g, m = V(c.x + some(1), c.y + some(1));
      out[0] = yield* find(V(m.x - x * g, m.y - y * g), 0); out[1] = yield* find(V(m.x + x * n, m.y + y * n), 0);
      return out;
    }
    for (const q of w.pieces.values()) if (q.place === f.place && !q.dead && (q.kind === 'wall' || q.kind === 'tower' || q.kind === 'gate')) walls.push(q.p);
    if (this.stand) { const q = V(this.stand.x + some(3), this.stand.y + some(3)), t = (Math.floor(q.y) + H) * N + Math.floor(q.x) + H; out[1] = Math.abs(q.x) < 56 && Math.abs(q.y) < 56 && can(t) && walls.every(w => Math.hypot(w.x - q.x, w.y - q.y) >= 7) ? V(Math.floor(q.x) + 0.5, Math.floor(q.y) + 0.5) : this.stand; return out; }
    const p = loc(f.from); p.x += some(3); p.y += some(3);
    out[1] = (yield* find(p, 19)) || (yield* find(p, 12)); return out;
  }
  *_all() {
    const it = this._fights(); let end = false;
    if (this.why) { while (!(end = it.next().done) && this.n < this.least) yield; yield* this._reasons(); this.part = 0; }       // the reasons as soon as the number is roughly known
    while (!end && !it.next().done) yield;
    this.done = true;
  }
  // The same match with every difference alone and without every one, a few real fights each: see reasons.js.
  *_reasons() {
    const g = this._as_asked(), all = matches(g, this.differ), v = []; this.part = -1;
    for (const m of all) {
      if (m === all[all.length - 1]) break;
      const s = new Scry(m, this.now, { key: this.key, of: this, most: m.sides[0].home ? SCRY.each_storm : SCRY.each }); yield;
      while (!s.done) { this.part = s.part; if (s._run.next().done) break; this.steps += s.steps; s.steps = 0; yield; }
      v.push(s.worth());
    }
    this.measured = v;
  }
  // -1 .. 1, above 0 good for side 1: half who won, half who lost more of his men. (Who won alone says nothing about what helped, where one side always wins.)
  worth() { return this.n ? this.each.reduce((a, b) => a + b, 0) / this.n : 0; }
  _clear() { const m = this.worth(), n = this.n; return n >= 4 && Math.sqrt((this.each.reduce((a, b) => a + (b - m) ** 2, 0) + 0.02) / (n - 1) / n) <= SCRY.clear; }
  *_fights() {
    const f = this.f, rnd = makeRng(this.seed); let at = null;
    while (!this.settled) {
      if (!at || !this.near) { this.part = -1; at = yield* this._places(rnd); this.part = 0; }
      const world = field_of(this.win); this.part++; yield;
      const sides = f.sides.map((q, s) => ({ ...q, units: { ...q.units }, engines: { ...q.engines }, from: at[s] || (f.from ? Math.atan2(f.from.x - f.p.x, f.from.y - f.p.y) + (s ? 0 : Math.PI) : s ? undefined : 0) }));
      const b = Battle.field({ world, place: f.place, off: this.off, sides, night: f.night, rain: f.rain, mist: f.mist, snow: f.snow, seed: 1 + Math.floor(rnd() * 1e9) }, true);
      this.part++; yield; if (b.setting) { for (const _ of b.setting) { this.part++; yield; } b.setting = null; }
      if (f.sides[1].owner === 'you' && b.home) this._set_off(b);
      this.part = -1; yield; yield* this._play(b); this._count(b); this.part = 0; yield;
    }
  }
  // The player's men do what he told them on the land and nobody leads them on: the start every real fight of his has (Campaign._set_off).
  _set_off(b) {
    const groups = b.groups.filter(g => g.side === 1).map(g => g.id), keep = b.home ? b.keep.id : 0;
    if (!(keep && b.order({ groups, do: 'storm', piece: keep }, 1).ok)) b.order({ groups, do: 'attack' }, 1);
  }
  *_play(b) {
    let sum = -9, at = 0, left = false;
    while (b.over === '' && b.t < SCRY.long) {
      b.step(); b.events.length = 0; this.steps++;
      if (b.tick % 100 === 0) {              // nobody falls and nothing breaks for long: the comers go home (Campaign._still)
        let v = 0; for (let i = 0; i < b.n; i++) v += b.hp[i]; for (const q of b.w.pieces.values()) if (!q.dead) v += q.hp;
        v = Math.round(v); if (Math.abs(v - sum) > 1) { sum = v; at = b.t; } else if (b.t - at > SCRY.still && !left) { left = true; b.leave(1); }
      }
      yield;
    }
  }
  _count(b) {
    const r = b.report(); this.n++; if (b.over === 1) this.won++;
    for (const s of [0, 1]) this.lost[s].push(clamp(this.came[s] - count(r.left[s]), 0, this.came[s]));
    this.each.push(((b.over === 1 ? 1 : -1) + this.lost[0].at(-1) / this.came[0] - this.lost[1].at(-1) / this.came[1]) / 2);
    this.settled = this.n >= this.most || (this.of && this._clear()) || (this.n >= this.least && this.error() <= this.sure);
  }
  error() { const n = this.n; if (!n) return 0.4; const p = (this.won + 1) / (n + 2); return 1.64 * Math.sqrt(p * (1 - p) / (n + 2)); }
  follow(old) { if (!old.n || old.differ?.length !== this.differ?.length) return; this.quick = old.state().win; if (old.measured) this.before = [...old.measured, old.worth()]; }
  _trust() { return SCRY.quick / (1 + this.n / 2); }
  // Goes on for about ms milliseconds of the caller's clock, one small piece at least.
  step(ms = 3) {
    const from = this.now(), end = from + ms; let t = from;
    while (!this.done && t < end) {
      const k = this.part; if (k >= 0 && t > from && t + (this.cost[k] || 0) > end + 1) break;       // a long part of the set-up waits for a slice of its own
      this._run.next(); const t1 = this.now(); if (k >= 0) this.cost[k] = t1 - t; t = t1;
    }
    if (this.done) { this._run = null; this.win = this.of = null; }
    return this.state();
  }
  // settled: the number stays. done: the reasons are measured too, if they were asked for; until then they come from the quick sums. why: [{ text, n }], together win - 50 in hundredths.
  // win: share won by side 1, those who come. error: about how far off it may be. losses: [of side 0, of side 1], in men {lo, mid, hi}, eight fights in ten lie between.
  state() {
    if (this.real && this.real.fights === this.n && this.real.done === this.done && this.real.settled === this.settled) return this.real;
    const w = this._trust(), win = this.n ? (w * this.quick + this.won) / (w + this.n) : this.quick;
    const spread = s => {
      const L = this.said[s].map(v => [v, w / this.said[s].length]).concat(this.lost[s].map(v => [v, 1])).sort((a, b) => a[0] - b[0]), all = L.reduce((n, q) => n + q[1], 0) || 1;
      const at = share => { let n = 0; for (const [v, q] of L) { n += q; if (n >= share * all - 1e-9) return v; } return L.at(-1)?.[0] ?? 0; };
      return { lo: at(0.1), mid: at(0.5), hi: at(0.9) };
    };
    const shown = clamp(win, 0.01, 0.99);
    return this.real = { win: shown, why: this.why && this.differ ? this.measured ? lead(this.differ, [...this.measured, this.worth()], shown, 0.08, this.f.sides[0].home) : lead(this.differ, this.before || this.summed, shown, this.before ? 0.08 : 0, this.f.sides[0].home) : [], settled: this.settled, quick: this.quick, fights: this.n, error: this.done && !this.n ? 0 : this.error(), done: this.done, came: this.came, losses: [spread(0), spread(1)] };
  }
}
// Remembers the last matches, so that one which has not changed is not fought again.
export class Scryer {
  constructor(now, keep = 24) { this.now = now; this.keep = keep; this.all = new Map(); this.last = new Map(); }
  // f from scry_args. Men on the march change the match a little every few steps: the new one starts from what was known of the last one with the same men.
  ask(f) {
    if (!f) return null;
    const key = scry_key(f), men = f.place + f.sides.map(q => q.owner + flat(q.units) + flat(q.engines) + flat(heroOf(q.hero)) + !!q.raid + !!q.ambush).join('/'); let s = this.all.get(key);
    if (s) this.all.delete(key); else { s = new Scry(f, this.now, { key, why: true }); const old = this.last.get(men); if (old && !s.done) s.follow(old); }
    this.last.delete(men); this.last.set(men, s); if (this.last.size > this.keep) this.last.delete(this.last.keys().next().value);
    this.all.set(key, s);
    while (this.all.size > this.keep) this.all.delete(this.all.keys().next().value);
    return s;
  }
}
// What forecast() says, with what the fights have shown so far: the same fields.
export const told = (F, r) => !F || !F.foe || !r || !r.why.length ? F : F.rough ? unsure({ ...F, win: r.win, why: r.why, losses: [r.losses[1].lo, r.losses[1].hi], fights: r.fights, settled: r.settled }) : { ...F, win: r.win, word: word_of(r.win), why: r.why, losses: [r.losses[1].lo, r.losses[1].hi], fights: r.fights, settled: r.settled };
