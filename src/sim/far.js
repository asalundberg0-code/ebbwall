// The fights of yours that nobody watches are fought all the same: the very battle you would see (field.js), out of sight, a few steps at a time.
// Come and look, and you see that battle as it stands. A save keeps how it began, how far it is and who joined; loading plays it again up to there.
//   f.far = { args, n, plus }   what is saved: the arguments of Battle.field without the land, steps fought, what came from outside
// No clock in here: so many battle steps for every step of the campaign, whatever is drawn or asked for meanwhile.
import { Battle } from './battle.js';
import { runs, unruns } from './world.js';
import { Piece } from './piece.js';
import { has_ways, field_at } from './walls.js';

const V = (x, y) => ({ x, y }), count = u => { let n = 0; for (const k in u) n += u[k] || 0; return n; };
// pace: battle steps for one step of the campaign while nobody watches. ready: steps of the campaign for the setting up, one small part in each. still: seconds without a wound until the comers go home. door: what a hall broken in an earlier fight is worth
export const FAR = { pace: 2, ready: 60, still: 150, door: 0.3 };

// Tiles between two armies when a fight in the open begins: room for a line, arrows and a second thought. out: men who come out of a gate.
export const GAP = { field: 14, out: 11 };

const at_work = c => c._far ||= new Map();       // what is not saved: the battles themselves
const now_of = (c, f) => { const F = f.far; return Math.max(0, Math.round((c.n - F.at) - FAR.ready) * FAR.pace); };

export const far_young = (c, f) => c.n - f.far.at < FAR.ready;       // still being set up

// Everything read from the land, at once: nobody may change it in between.
export function far_begin(c, f) {
  const g = c._field_args(f), pl = c.places.get(f.place), storm = f.kind === 'storm', site = storm && pl.kind === 'site' && !c.land.keep?.(pl.id), p = storm ? g.p : f.p;
  if (!count(g.sides[0].units) || !count(g.sides[1].units)) return false;
  const how = c.land.window && has_ways(c.land) ? { off: storm && !site ? field_at(c.land, pl, c.armies.get(f.a[1][0])?.p) : V(Math.round(p.x), Math.round(p.y)), seal: true } : null;      // a big city does not fit in: see walls.js
  const win = c.land.window ? c.land.window(p, storm && !site ? f.place : null, how) : c.land;
  if (win.off) f.off = V(win.off.x, win.off.y);
  if (storm && !site && pl.kind !== 'ruin') { const q = win.keep?.(); if (q && q.hp <= 0) { q.dead = false; q.hp = q.hp_max * FAR.door; win.rev++; win.plan_rev++; } }       // whoever holds it has put the door back. (Beside a mine or a wood the window shows a neighbour's hall: that one stays as it is.)
  if (site) { g.sides[0].home = false; g.sides[0].from = V(g.p.x - f.off.x, g.p.y - f.off.y); }       // a mine or a wood has no walls and no hall: they meet in the open
  const at = c._points(f);
  for (const s of [0, 1]) {
    if (at[s]) g.sides[s].from = V(at[s].x - f.off.x, at[s].y - f.off.y);
    for (const id of f.a[s]) { const h = c.armies.get(id)?.hero; if (h && h !== g.sides[s].hero) g.sides[s].units['hero_' + h] = 1; }
  }
  f.gone = [{}, {}]; f.in = [0, 1].map(s => c._parts_of(f, s).map(x => { const u = { ...(x.kind ? x.garrison : x.units) }; return { id: x.id, u, now: { ...u }, place: !!x.kind }; }));
  for (const s of g.sides) if (s.owner === 'you' && !g.sides[0].home) s.captain = true;
  const { world, land, ...args } = g; args.off = f.off; if (how) args.seal = 1;
  f.far = { args: JSON.parse(JSON.stringify(args)), at: c.n, n: 0, plus: [] };
  at_work(c).set(f.id, raise(f, win)); return true;
}
// was: the land as it was, for the save. Pieces are the only thing a battle changes that is not copied anyway.
const raise = (f, win) => { const W = { win, was: { pieces: new Map([...win.pieces].map(([id, q]) => [id, plain(q)])), trees: win.trees.slice(), ground: win.ground.slice(), fresh: win.fresh.slice() }, b: null, sum: undefined, sum_t: 0, i: 0 }; W.run = setting(f, W); return W; };
function* setting(f, W) {
  const a = JSON.parse(JSON.stringify(f.far.args)), b = Battle.field({ ...a, world: W.win }, true); yield;
  if (b.setting) { yield* b.setting; b.setting = null; }
  b.off = f.off; b.you = b.you ?? f.owner.indexOf('you');
  if (f.kind !== 'sally' && f.owner[1] === 'you' && b.home) set_off(b, f.kind, 1, b.groups.filter(g => g.side === 1).map(g => g.id));       // you already said attack or storm
  W.b = b;
}
export function set_off(b, kind, s, groups) {
  const keep = kind === 'storm' && s === 1 && b.home ? b.keep?.id : 0;
  if (keep && b.order({ groups, do: 'storm', piece: keep }, s).ok) return;
  b.order({ groups, do: 'attack' }, s);
}
// Nobody falls and nothing breaks for long: the comers lose heart.
function still(f, W) {
  const b = W.b; let v = 0;
  for (let i = 0; i < b.n; i++) v += b.hp[i];
  for (const q of b.w.pieces.values()) if (!q.dead) v += q.hp;
  v = Math.round(v); if (W.sum === undefined || Math.abs(v - W.sum) > 1) { W.sum = v; W.sum_t = b.t; } else if (b.t - W.sum_t > FAR.still && !W.left) { W.left = true; if (!(f.quit || []).includes(1)) (f.quit ||= []).push(1); b.leave(1); }
}
function plus(W, x) {
  const b = W.b;
  if (x.leave !== undefined) { b.leave(x.leave); return []; }
  const was = b.sides[x.s].hero; if (x.hero) b.sides[x.s].hero = x.hero;
  const g = b.add(x.s, { ...x.units }, V(x.x, x.y)); b.sides[x.s].hero = was;
  if (g.length && x.go && !b.minds[x.s]) set_off(b, x.go, x.s, g);       // go: what kind of fight. Older saves say true: attack
  return g;
}
// Up to battle step n, with everything that came from outside at the step it came.
function on_to(c, f, W, n) {
  const F = f.far; if (!W.b) while (!W.run.next().done);
  const b = W.b;
  while (b.over === '' && b.tick < n) {
    while (W.i < F.plus.length && F.plus[W.i].n <= b.tick) plus(W, F.plus[W.i++]);
    if (b.over !== '') break;
    b.step(); b.events.length = 0;
    if (b.over === '' && b.tick % 100 === 0) still(f, W);
  }
  F.n = Math.max(F.n, b.tick);
  while (W.i < F.plus.length && F.plus[W.i].n <= b.tick) plus(W, F.plus[W.i++]);
}
// One step of the campaign. True when it is decided.
export function far_step(c, f) {
  const W = work(c, f), n = now_of(c, f);
  if (n <= 0 && !W.b) { W.run.next(); return false; }
  on_to(c, f, W, n); return W.b.over !== '';
}
const work = (c, f) => { let W = at_work(c).get(f.id); if (!W) { W = raise(f, unpack(c, f)); at_work(c).set(f.id, W); } return W; };
// The battle as it stands, with nothing left to catch up.
export function far_battle(c, f) { const W = work(c, f); on_to(c, f, W, Math.max(f.far.n, now_of(c, f))); return W.b; }
// Friends who join (units, engines, hero), or a side that breaks off (leave). Written down, so that a loaded game does the same.
export function far_plus(c, f, x) { const b = far_battle(c, f), W = work(c, f); x = JSON.parse(JSON.stringify({ n: b.tick, ...x })); f.far.plus.push(x); W.i = f.far.plus.length; return plus(W, x); }
// Loaded in the middle of a fight, and not fought again up to there yet.
export const far_behind = (c, f) => { const W = at_work(c).get(f.id); return f.far.n > 0 && (!W?.b || W.b.tick < f.far.n && W.b.over === ''); };
// The same in small parts, for a picture that must not stop.
export function* far_ready(c, f) { const W = work(c, f), n = Math.max(f.far.n, now_of(c, f)); if (!W.b) while (!W.run.next().done) yield; while (W.b.over === '' && W.b.tick < n) { on_to(c, f, W, Math.min(n, W.b.tick + 1)); yield; } }
// It is a battle you see from now on.
export function far_show(c, f) {
  const b = far_battle(c, f), W = work(c, f); f.win = W.win; f.battle = b; b.events.length = 0;
  if (W.sum !== undefined) { f.sum = W.sum; f.sum_t = W.sum_t; f.told = 0; } if (b.over !== '') f.ready = true;
  at_work(c).delete(f.id); delete f.far; return b;
}

// ---- the save: only what is different on the land by now
const SKIP = new Set(['_tiles', 'was', 'kept']);
const plain = q => { const o = {}; for (const k of Object.keys(q)) if (!SKIP.has(k)) o[k] = q[k]; return JSON.stringify(o); };
const same = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
const where = f => [f.kind === 'storm' ? f.far.args.p : f.p, f.kind === 'storm' && f.far.args.sides[0].home ? f.place : null, f.far.args.seal ? { off: f.far.args.off, seal: true } : null];
export function far_pack(c, f) {
  const W = work(c, f), was = W.was, w = c.land.window ? c.land.window(...where(f)) : null, d = {};
  if (!w) return { ...f.far };
  const p = []; for (const [id, t] of was.pieces) { const q = w.pieces.get(id); if (!q || plain(q) !== t) p.push(JSON.parse(t)); }
  if (p.length) d.pieces = p;
  if (p.length || w.pieces.size !== was.pieces.size) d.ids = [...was.pieces.keys()];
  const T = JSON.stringify(was.trees); if (T !== JSON.stringify(w.trees)) d.trees = JSON.parse(T);
  for (const k of ['ground', 'fresh']) if (!same(was[k], w[k])) d[k] = runs(was[k]);
  return { ...f.far, land: d };
}
function unpack(c, f) {
  const d = f.far.land || {}, w = c.land.window ? c.land.window(...where(f)) : c.land;
  delete f.far.land;
  if (d.ids) {
    const more = new Map((d.pieces || []).map(q => [q.id, q])), out = new Map();
    for (const id of d.ids) {
      const x = more.get(id); let q = w.pieces.get(id);
      if (!q) { if (!x) continue; q = new Piece(); q.n = w.N; }       // gone from the land since
      if (x) { const at = JSON.stringify([q.a, q.b, q.p, q.w, q.kind]); for (const k of Object.keys(q)) if (!SKIP.has(k) && !(k in x)) delete q[k]; Object.assign(q, x); if (JSON.stringify([q.a, q.b, q.p, q.w, q.kind]) !== at) q._tiles = null; }
      out.set(id, q);
    }
    w.pieces = out; w.rev++; w.plan_rev++;
  }
  if (d.trees) w.trees = d.trees;
  for (const k of ['ground', 'fresh']) if (d[k]) w[k] = unruns(d[k], w[k].length);
  w._was = w.ground.slice(); return w;
}
