// Armies and carts and the walls in their way: ways looked for again when somebody has built, what they do when there is none, and where a fight begins.
import * as W from './walls.js';
import { FIELDS } from './food.js';
import { count, store0 } from './city.js';
import { power } from './lords.js';

const V = (x, y) => ({ x, y }), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// seconds: after storm a lord's men who are shut in turn on the walls round them, after home they give up what they were sent for, after end they scatter. cart: it turns back
export const WAIT = { storm: 45, home: 150, end: 290, cart: 240, again: 20 };

// ---------------------------------------------------------------- when something was built or fell
const all = c => [...c.armies.keys(), ...c.carts.keys()];
const changed = c => c._plan_at !== undefined && (c._plan_at !== c.land.plan_rev || c._land_at !== c.land.ground_rev || W.has_ways(c.land) && c._hands_at !== W.hands(c.land));
const known = c => { c._plan_at = c.land.plan_rev; c._land_at = c.land.ground_rev; if (W.has_ways(c.land)) c._hands_at = W.hands(c.land); };
export const redo_of = c => changed(c) && W.has_ways(c.land) ? 'all' : c.redo || [];                 // for the save
export function roads_new(c, d) { if (Array.isArray(d.redo)) { c.redo = d.redo; known(c); } else { c.redo = []; c._plan_at = -2; } }      // older saves: every way is looked at once
// Each step: one army or cart whose way may have been built over.
export function roads_step(c) {
  if (!W.has_ways(c.land)) return;
  if (changed(c)) { c.redo = all(c); c.land.ways(); const F = c.flags.no_gate; if (F) for (const id in F) if (gate_in(c, c.places.get(id))) delete F[id]; }
  known(c);
  if (c.redo?.length) { const id = c.redo.shift(), a = c.armies.get(id); if (a) again(c, a); else { const k = c.carts.get(id); if (k) again_cart(c, k); } }
  if (c.n % 20 === 17) for (const a of [...c.armies.values()]) if (a.owner !== 'you' && !a.path.length && !a.fight) {
    if (a.blocked) shut_second(c, a);
    else if (a.order?.again && c.t > a.order.again + 5 && a.order.do === 'storm') { const pl = c.places.get(a.order.place); a.order.again = 0; if (pl) c._storm(a, pl); }      // he gave you a minute; nobody of his plans is left to say go
  }
}
export function set_free(c, a) {      // somebody has built right on top of them
  const L = c.land; if (!W.has_ways(L)) return; const nav = L.ways(); if (W.may(L, L.tile(a.p), a.owner)) return;
  const p = W.step_out(L, a.p); if (!p) return;
  a.p.x = a.q.x = p.x; a.p.y = a.q.y = p.y;
}
function goal_of(c, a) {
  const o = a.order || {}, pl = o.place ? c.places.get(o.place) : null, b = c.armies.get(a.follow || o.chase || o.to || o.target) || c.carts.get(o.target);
  if (b) return b.p; if (o.do === 'patrol') return o.pts[o.i];
  if (pl && ['home', 'storm', 'surround', 'raid', 'guard', 'march'].includes(o.do)) return c.gate_of(pl, a.p, a.owner);
  return a.path.at(-1) || o.p || a.p;
}
function again(c, a) {
  if (a.fight) return;
  set_free(c, a);
  if (a.order?.wish && !a.path.length) {      // it waited for a gate: is there a way now?
    const was = a.order; a.order = { ...was.wish }; const w = c.way(a.p, goal_of(c, a), a.owner);
    if (w.blocked) { a.order = was; return; }
    a.blocked = 0; a.stay_t = 0; a.shut_ = ''; a.path = w; a.camp = false; c.tell('army', `${a.name} has a way again and marches on.`, a.p); if (!w.length) c._arrive(a); return;
  }
  if (a.path.length ? !a.blocked && W.walks(c.land, a.p, a.path, a.owner) : !a.blocked && !a.bar) return;
  a.bar = 0;
  const o = a.order || {}, pl = o.place ? c.places.get(o.place) : null; c._walk(a, goal_of(c, a));
  if (!a.blocked) a.stay_t = 0;
  if (pl && ['storm', 'surround', 'raid', 'march'].includes(o.do) && (pl.kind === 'village' || pl.kind === 'site' && c.land.keep(pl.id)) && pl.owner !== a.owner) c._stop_short(a, pl.p, pl.rim + 3);
  if (a.path.length) a.camp = false; else if (!no_way(c, a)) c._arrive(a);
}
function again_cart(c, k) {
  set_free(c, k); const to = c.places.get(k.to), end = k.path.at(-1), g = to && c.gate_of(to, k.p); if (!to) return;
  if (k.path.length && !k.blocked && dist(end, g) < 6 && W.walks(c.land, k.p, k.path, k.owner) || !k.path.length && !k.blocked && !k.bar) return;
  k.bar = 0; const w = c.way(k.p, c.gate_of(to, k.p), k.owner); k.path = w; k.blocked = w.blocked || !gate_in(c, to) && !W.inside(c.land, to.id, k.p) ? 1 : 0; if (!k.blocked) k.wait_t = 0;
}
// The last guard: whatever a path says, nobody steps on a tile with a wall on it. True = he stays where he was and looks for another way.
export function barred(c, a) {
  const L = c.land; if (!L._nav || !L.bridge) return false;
  const t = L.tile(a.p), t0 = L.tile(a.q); if (t === t0) return false;
  if (W.may(L, t, a.owner)) { const N = L.N, x = t % N, x0 = t0 % N; if (x === x0 || t - x === t0 - x0 || W.may(L, t0 - x0 + x, a.owner) || W.may(L, t - x + x0, a.owner)) return false; }      // nor between two walls that touch at a corner
  a.p.x = a.q.x; a.p.y = a.q.y; a.bar = 1; c.redo ||= []; if (!c.redo.includes(a.id)) c.redo.unshift(a.id);
  return true;
}

// ---------------------------------------------------------------- no way in, no way out
const gate_in = (c, pl) => !pl || !W.ringed(c.land, pl) || W.doors_of(c.land, pl.id).length > 0;
function tell_gate(c, pl) {
  if (pl.owner !== 'you') return; const F = c.flags.no_gate ||= {}; if (F[pl.id]) return; F[pl.id] = 1;
  c.tell('warn', `The walls round ${pl.name} have no gate. Nobody gets in or out, no army and no cart. Build a gate into them.`, pl.p, 'warn');
}
// Do they stand where they can walk in?
export function at_door(c, a, pl) {
  const L = c.land; if (!W.has_ways(L)) return true;
  const nav = L.ways(), g = c.gate_of(pl, a.p); if (W.inside(L, pl.id, a.p)) return true;
  { const id = nav._block[L.tile(a.p)], q = id && L.pieces.get(id); if (q && q.kind === 'gate' && q.place === pl.id && !q.dead) return true; }      // in its very gateway
  if (!nav.reach(L.bridge)[L.tile(a.p)] || W.ringed(L, pl) && !W.doors_of(L, pl.id).length) return false;
  return (dist(a.p, g) < 15 || !W.shut(L, pl.id) && dist(a.p, pl.p) < pl.rim + 9) && (dist(a.p, g) < 2.5 || W.reaches(L, a.p, g, a.owner));
}
// The way has ended and does not get them where they were sent. False = near enough after all.
export function no_way(c, a) {
  if (!a.blocked) return false;
  const o = a.order || {}, pl = o.place ? c.places.get(o.place) : null;
  if (pl && pl.owner !== a.owner && ['storm', 'surround', 'raid'].includes(o.do) && W.by(c.land, pl, a.p, 9)) { a.blocked = 0; return false; }
  a.camp = true; a.stay_t ||= c.t;
  if (a.owner !== 'you') return true;
  const by = pl && pl.owner === 'you' && !gate_in(c, pl) ? pl : [...c.places.values()].find(q => q.owner === 'you' && W.inside(c.land, q.id, a.p) && !gate_in(c, q));
  if (by) tell_gate(c, by);      // once for all of them
  else { const key = o.do + (o.place || ''); if (a.shut_ !== key) { a.shut_ = key; c.tell('warn', `${a.name} cannot get any further: walls or water are in the way. They wait there and march on when there is a way.`, a.p, 'warn'); } }
  if (['march', 'storm', 'surround', 'raid', 'home'].includes(o.do)) { a.order = { do: 'camp', place: '', p: V(a.p.x, a.p.y), wish: o }; a.path = []; a.blocked = 0; }
  return true;
}
// A lord's men, or robbers, whom a wall keeps from where they want to go.
function shut_second(c, a) {
  a.stay_t ||= c.t; const s = c.t - a.stay_t; if (s < WAIT.storm) return;
  if (Math.floor(s) % 15 === 0) for (const pl of c.places.values()) if (pl.owner !== a.owner && c.hostile(a.owner, pl.owner) && W.works_of(c.land, pl.id) && W.by(c.land, pl, a.p, 9)) { a.order = { do: 'storm', place: pl.id, p: V(a.p.x, a.p.y) }; c._storm(a, pl); if (a.fight || !c.armies.has(a.id) || !a.blocked) return; break; }
  if (s > WAIT.end) { if (a.seen) c.tell('army', `${c.who(a.owner)}${a.owner === 'robbers' ? ' have' : "'s men have"} found no way through the walls. They throw away their weapons and scatter.`, a.p, 'good'); c._end_army(a); }
  else if (s > WAIT.home && a.order.do !== 'home') c._home(a);
}

// ---------------------------------------------------------------- carts
export function cart_way(c, from, to) { if (!W.has_ways(c.land)) return true; for (const pl of [from, to]) if (!gate_in(c, pl)) { tell_gate(c, pl); return false; } return true; }
// It stands where its way ended: do the walls let it in there? If not it waits like the others.
export function cart_in(c, k, to) {
  const L = c.land; if (!W.has_ways(L) || !W.shut(L, to.id) || W.inside(L, to.id, k.p)) return true;
  if (gate_in(c, to) && dist(k.p, c.gate_of(to, k.p)) < 15) return true;
  tell_gate(c, to); k.bar = 1; again_cart(c, k); if (!k.path.length) k.blocked = 1; return false;
}
// A cart at the end of a way that does not get there: it waits, looks again, and turns back in the end.
export function cart_stuck(c, k) {
  if (!k.blocked) return false;
  k.wait_t ||= c.t; const s = c.t - k.wait_t, from = c.places.get(k.from);
  if (s > WAIT.cart) {
    c.carts.delete(k.id); if (from && from.owner === k.owner && k.owner === 'you') { const S = from.yard || from.store; for (const g in k.goods) S[g] = (S[g] || 0) + k.goods[g]; c.tell('cart', `The cart from ${from.name} found no way through and has turned back.`, k.p, 'warn'); }
  } else if (Math.round(s * 20) % (WAIT.again * 20) === WAIT.again * 10) again_cart(c, k);
  return true;
}

// ---------------------------------------------------------------- raiders before a closed ring
// Every eighth second. They cannot get at the stores: they burn and rob what lies outside, or they storm, or they go home.
export function raid_outside(c, a, pl) {
  const L = c.land, yours = pl.owner === 'you', near = q => !q.dead && q.place === pl.id && dist(q.p, a.p) < 60 && W.reaches(L, a.p, q.p, a.owner);
  const farms = [], huts = []; for (const q of L.pieces.values()) if (FIELDS.includes(q.sub)) { if (near(q)) farms.push(q); } else if (q.kind === 'house' && near(q)) huts.push(q);
  if (a.raid_t === 8 && yours) c.tell('raid', farms.length || huts.length ? `They cannot get inside the walls of ${pl.name}. They take what lies outside.` : `${pl.name} is safe behind its walls. They find nothing outside.`, a.p, 'warn');
  if (farms.length || huts.length) {
    a.loot.food += farms.length ? 4 : 1; a.loot.wood += huts.length ? 3 : 0; a.loot.gold += 2; pl.grief += 0.4;
    if (farms.length && a.raid_t % 16 === 0) { farms.sort((x, y) => dist(x.p, a.p) - dist(y.p, a.p) || x.id - y.id); const q = farms[0]; q.hp = 0; q.dead = true; L.rev++; c._stands.delete(pl.id); }
    return;
  }
  if (a.raid_t < 24) return;
  if (a.owner !== 'you' && power(a.units) > c.strength_at(pl) * 1.15) { a.raid_t = 0; a.order = { do: 'storm', place: pl.id, p: V(a.p.x, a.p.y) }; c._storm(a, pl); return; }
  if (a.owner === 'you') c.tell('raid', `${a.name} found nothing to take outside the walls of ${pl.name} and turns home.`, a.p); else if (yours) c.tell('raid', `${c.who(a.owner)}'s men could not get into ${pl.name} and turn home.`, a.p, 'good');
  c._home(a);
}

// ---------------------------------------------------------------- where a fight begins
export const near_field = (p, off) => Math.abs(p.x - off.x) < 56 && Math.abs(p.y - off.y) < 56;
// Each side on its own side of the walls, as near as can be to where it was.
export function stand_points(c, f, GAP) {
  const L = c.land, o = f.off, pl = c.places.get(f.place), first = s => f.a[s].map(id => c.armies.get(id)).find(Boolean)?.p, find = (p, by = p) => W.nearest(L, p, o, 56, W.ground_of(L, by), () => true);
  if (f.kind === 'storm') { const p = first(1); return [null, p ? W.storm_from(L, pl, p, o, 56) || find(p) : null]; }
  let a = first(0) || (f.out ? null : pl?.p), b = f.out ? (W.inside(L, pl.id, first(0) || pl.p) ? pl.p : c.gate_of(pl, first(0))) : first(1);
  if (!a || !b) return [null, null];
  const a0 = a, b0 = b; let d = dist(a, b);
  if (f.out && d < GAP) { const l = dist(a, pl.p), ux = l > 0.1 ? (pl.p.x - a.x) / l : 0, uy = l > 0.1 ? (pl.p.y - a.y) / l : 1; b = V(a.x + ux * GAP, a.y + uy * GAP); d = GAP; }       // they come out of the place; who was there already stays put
  if (d < GAP) { const ux = d > 0.1 ? (b.x - a.x) / d : Math.sin(f.from), uy = d > 0.1 ? (b.y - a.y) / d : Math.cos(f.from), m = (GAP - d) / 2; a = V(a.x - ux * m, a.y - uy * m); b = V(b.x + ux * m, b.y + uy * m); }
  return [find(a, a0), find(b, b0)];
}
