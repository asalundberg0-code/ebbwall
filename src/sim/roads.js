// Armies and carts and the walls in their way: ways looked for again when somebody has built, what they do when there is none, and where a fight begins.
import * as W from './walls.js';
import { FIELDS } from './food.js';
import { count, store0 } from './city.js';
import { power } from './lords.js';
import { RIDE } from './roadnet.js';
import { perk } from './power/kingdoms.js';

const V = (x, y) => ({ x, y }),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// seconds: after storm a lord's men who are shut in turn on the walls round them, after home they give up what they were sent for, after end they scatter. cart: it turns back
export const WAIT = { storm: 45, home: 150, end: 290, cart: 240, again: 20 };

// ---------------------------------------------------------------- waiting for a way
// To find a way takes a while. When many ask in the same step, the others stand and look at the map: their path is one point, where they are,
// with `to` = where they want to go (and `sent` for a new order). It is part of the army, so a save in between goes on the same.
const ASK = 1, // so many ways are looked for in one step before others have to wait: two were over 10 ms in a big land
  SERVE = 1; // and so many who wait are served at the start of a step
export const later = (c) => c._in_step && c._asked >= ASK && W.has_ways(c.land);
export const wait_for = (a, to, sent = false) => [sent ? { ...V(a.p.x, a.p.y), to: V(to.x, to.y), sent: 1 } : { ...V(a.p.x, a.p.y), to: V(to.x, to.y) }];
export const waits = (a) => a.path[0]?.to || null;
function serve(c) {
  let n = 0;
  for (const a of c.armies.values()) {
    const to = waits(a);
    if (!to || a.fight) continue;
    if (n++ >= SERVE) return;
    if (a.path[0].sent && !a.sea) {
      const pl = c.places.get(a.order.place) || null,
        b = c.armies.get(a.follow) || null;
      c._send_off(a, pl, b, pl ? c.gate_of(pl, a.p, a.owner) : b ? b.p : to);
    } else {
      c._walk(a, to, true);
      if (!a.path.length && !no_way(c, a)) c._arrive(a);
    }
  }
}

// ---------------------------------------------------------------- when something was built or fell
const all = (c) => [...c.armies.keys(), ...c.carts.keys()];
const changed = (c) =>
  c._plan_at !== undefined &&
  (c._plan_at !== c.land.plan_rev || c._land_at !== c.land.ground_rev || (c._ways_at !== c.land.ways_rev && !c.land.ways_wait?.()) || (W.has_ways(c.land) && c._hands_at !== W.hands(c.land)));
// While much ground changes step by step (nav.patch) nobody is asked; all are, once, at its end. Who meets it before is stopped by barred().
const known = (c) => {
  c._plan_at = c.land.plan_rev;
  c._land_at = c.land.ground_rev;
  c._ways_at = c.land.ways_wait?.() ? -1 : c.land.ways_rev;
  if (W.has_ways(c.land)) c._hands_at = W.hands(c.land);
};
export const redo_of = (c) => (changed(c) && W.has_ways(c.land) ? 'all' : c.redo || []); // for the save
export function roads_new(c, d) {
  if (Array.isArray(d.redo)) {
    c.redo = d.redo;
    known(c);
  } else {
    c.redo = [];
    c._plan_at = -2;
  }
} // older saves: every way is looked at once
// Each step: one army or cart whose way may have been built over.
export function roads_step(c) {
  if (!W.has_ways(c.land)) return;
  if (changed(c)) {
    c.redo = all(c);
    c.land.ways();
    const F = c.flags.no_gate;
    if (F) for (const id in F) if (gate_in(c, c.places.get(id))) delete F[id];
  }
  known(c);
  serve(c);
  if (c.full) RIDE.way_seek(c);
  if (c.redo?.length) {
    const id = c.redo.shift(),
      a = c.armies.get(id);
    if (a) again(c, a);
    else {
      const k = c.carts.get(id);
      if (k) again_cart(c, k);
    }
  }
  if (c.n % 20 === 17)
    for (const a of [...c.armies.values()])
      if (a.owner !== 'you' && !a.path.length && !a.fight) {
        if (a.blocked) shut_second(c, a);
        else if (a.order?.again && c.t > a.order.again + 5 && a.order.do === 'storm') {
          const pl = c.places.get(a.order.place);
          a.order.again = 0;
          if (pl) c._storm(a, pl);
        } // he gave you a minute; nobody of his plans is left to say go
      }
}
// Nobody camps on the water. Whoever stops on a ferry (told to, or those he followed are gone) goes on to the nearest shore; asked every second.
const WET = new Set([3, 5, 9, 15]), // river, moat, sea, ferry: numbers of G in world.js
  wet = (c, x, y) => WET.has(c.land.ground_at({ x, y }));
export function shore_of(c, p) {
  for (const room of [2, 0]) // with room for the tents if there is any
    for (let r = 1; r <= 60; r++)
      for (let i = 0, n = Math.ceil(r * 5); i < n; i++) {
        const w = (i / n) * Math.PI * 2,
          x = p.x + Math.sin(w) * r,
          y = p.y + Math.cos(w) * r,
          t = c.land.tile({ x, y });
        if (t < 0 || wet(c, x, y) || !W.may(c.land, t)) continue;
        if (room && (wet(c, x + room, y) || wet(c, x - room, y) || wet(c, x, y + room) || wet(c, x, y - room))) continue;
        return V(x, y);
      }
  return null;
}
export function ashore(c, a) {
  if (a.sea || a.fight || a.path.length || !wet(c, a.p.x, a.p.y)) return false;
  const p = shore_of(c, a.p);
  if (!p) return false;
  a.path = [p]; // straight on: a ferry is short
  a.camp = false;
  a.blocked = 0;
  a.step = 1; // they arrive without a word, and what they were told stays (_arrive)
  if (a.order?.do === 'camp') a.order.p = V(p.x, p.y);
  return true;
}
export function set_free(c, a) {
  // somebody has built right on top of them
  const L = c.land;
  if (!W.has_ways(L)) return;
  const nav = L.ways();
  if (W.may(L, L.tile(a.p), a.owner)) return;
  const p = W.step_out(L, a.p);
  if (!p) return;
  a.p.x = a.q.x = p.x;
  a.p.y = a.q.y = p.y;
}
function goal_of(c, a) {
  const o = a.order || {},
    pl = o.place ? c.places.get(o.place) : null,
    b = c.armies.get(a.follow || o.chase || o.to || o.target) || c.carts.get(o.target);
  if (b) return b.p;
  if (o.do === 'patrol') return o.pts[o.i];
  if (pl && ['home', 'storm', 'surround', 'raid', 'guard', 'march'].includes(o.do)) return c.gate_of(pl, a.p, a.owner);
  return a.path.at(-1) || o.p || a.p;
}
function again(c, a) {
  if (a.fight || a.sea || waits(a)) return;
  set_free(c, a);
  if (a.order?.wish && !a.path.length) {
    // it waited for a gate: is there a way now?
    const was = a.order;
    a.order = { ...was.wish };
    const w = c.way(a.p, goal_of(c, a), a.owner, RIDE.mode_of_army(c, a));
    if (w.blocked) {
      a.order = was;
      return;
    }
    a.blocked = 0;
    a.stay_t = 0;
    a.shut_ = '';
    a.path = w;
    a.camp = false;
    c.tell('army', `${a.name} has a way again and marches on.`, a.p);
    if (!w.length) c._arrive(a);
    return;
  }
  const cut = a.lost_way; // the rail or bridge they meant to take is gone (ways.js)
  if (cut) delete a.lost_way;
  if (!cut && (a.path.length ? !a.blocked && W.walks(c.land, a.p, a.path, a.owner) : !a.blocked && !a.bar)) return;
  a.bar = 0;
  const o = a.order || {},
    pl = o.place ? c.places.get(o.place) : null;
  c._walk(a, goal_of(c, a), true);
  if (!a.blocked) a.stay_t = 0;
  if (
    pl &&
    ['storm', 'surround', 'raid', 'march'].includes(o.do) &&
    (pl.kind === 'village' || (pl.kind === 'site' && c.land.keep(pl.id))) &&
    pl.owner !== a.owner
  )
    c._stop_short(a, pl.p, pl.rim + 3);
  if (a.path.length) a.camp = false;
  else if (!no_way(c, a)) c._arrive(a);
}
function again_cart(c, k) {
  if (k.sea) return;
  set_free(c, k);
  const to = c.places.get(k.to),
    end = k.path.at(-1),
    g = to && c.gate_of(to, k.p);
  if (!to) return;
  const cut = k.lost_way;
  if (cut) delete k.lost_way;
  if (!cut && ((k.path.length && !k.blocked && dist(end, g) < 6 && W.walks(c.land, k.p, k.path, k.owner)) || (!k.path.length && !k.blocked && !k.bar))) return;
  k.bar = 0;
  const w = c.way(k.p, c.gate_of(to, k.p), k.owner, RIDE.mode_of_cart(c, k.owner));
  k.path = w;
  k.blocked = w.blocked || (!gate_in(c, to) && !W.inside(c.land, to.id, k.p)) ? 1 : 0;
  if (!k.blocked) k.wait_t = 0;
}
// The last guard: whatever a path says, nobody steps on a tile with a wall on it. True = he stays where he was and looks for another way.
export function barred(c, a) {
  const L = c.land;
  if (!L._nav || !L.bridge || a.sea) return false;
  const t = L.tile(a.p),
    t0 = L.tile(a.q);
  if (t === t0) return false;
  if (W.may(L, t, a.owner)) {
    const N = L.N,
      x = t % N,
      x0 = t0 % N;
    if (x === x0 || t - x === t0 - x0 || W.may(L, t0 - x0 + x, a.owner) || W.may(L, t - x + x0, a.owner)) return false;
  } // nor between two walls that touch at a corner
  a.p.x = a.q.x;
  a.p.y = a.q.y;
  a.bar = 1;
  c.redo ||= [];
  if (!c.redo.includes(a.id)) c.redo.unshift(a.id);
  return true;
}

// ---------------------------------------------------------------- no way in, no way out
const gate_in = (c, pl) => !pl || !W.ringed(c.land, pl) || W.doors_of(c.land, pl.id).length > 0;
function tell_gate(c, pl) {
  if (pl.owner !== 'you') return;
  const F = (c.flags.no_gate ||= {});
  if (F[pl.id]) return;
  F[pl.id] = 1;
  c.tell('warn', `The walls around ${pl.name} have no gate. Nobody gets in or out, no army and no cart. Build a gate into them.`, pl.p, 'warn');
}
// Do they stand where they can walk in?
export function at_door(c, a, pl) {
  const L = c.land;
  if (!W.has_ways(L)) return true;
  const nav = L.ways(),
    g = c.gate_of(pl, a.p);
  if (W.inside(L, pl.id, a.p)) return true;
  {
    const id = nav._block[L.tile(a.p)],
      q = id && L.pieces.get(id);
    if (q && q.kind === 'gate' && q.place === pl.id && !q.dead) return true;
  } // in its very gateway
  if (!nav.reach(L.bridge)[L.tile(a.p)] || (W.ringed(L, pl) && !W.doors_of(L, pl.id).length)) return false;
  return (dist(a.p, g) < 15 || (!W.shut(L, pl.id) && dist(a.p, pl.p) < pl.rim + 9)) && (dist(a.p, g) < 2.5 || W.reaches(L, a.p, g, a.owner));
}
// The way has ended and does not get them where they were sent. False = near enough after all.
export function no_way(c, a) {
  if (!a.blocked) return false;
  const o = a.order || {},
    pl = o.place ? c.places.get(o.place) : null;
  if (pl && pl.owner !== a.owner && ['storm', 'surround', 'raid'].includes(o.do) && W.by(c.land, pl, a.p, 9)) {
    a.blocked = 0;
    return false;
  }
  a.camp = true;
  a.stay_t ||= c.t;
  if (a.owner !== 'you') return true;
  const by =
    pl && pl.owner === 'you' && !gate_in(c, pl)
      ? pl
      : [...c.places.values()].find((q) => q.owner === 'you' && W.inside(c.land, q.id, a.p) && !gate_in(c, q));
  if (by)
    tell_gate(c, by); // once for all of them
  else {
    const key = o.do + (o.place || '');
    if (a.shut_ !== key) {
      a.shut_ = key;
      c.tell(
        'warn',
        `${a.name} cannot get any further: walls or water are in the way. They wait there and march on when there is a way.`,
        a.p,
        'warn',
      );
    }
  }
  if (['march', 'storm', 'surround', 'raid', 'home'].includes(o.do)) {
    a.order = { do: 'camp', place: '', p: V(a.p.x, a.p.y), wish: o };
    a.path = [];
    a.blocked = 0;
  }
  return true;
}
// A lord's men, or robbers, whom a wall keeps from where they want to go.
function shut_second(c, a) {
  a.stay_t ||= c.t;
  const s = c.t - a.stay_t;
  if (s < WAIT.storm) return;
  if (Math.floor(s) % 15 === 0)
    for (const pl of c.places.values())
      if (pl.owner !== a.owner && c.hostile(a.owner, pl.owner) && W.works_of(c.land, pl.id) && W.by(c.land, pl, a.p, 9)) {
        a.order = { do: 'storm', place: pl.id, p: V(a.p.x, a.p.y) };
        c._storm(a, pl);
        if (a.fight || !c.armies.has(a.id) || !a.blocked) return;
        break;
      }
  if (s > WAIT.end) {
    if (a.seen)
      c.tell(
        'army',
        `${c.who(a.owner)}${a.owner === 'robbers' ? ' have' : "'s men have"} found no way through the walls. They throw away their weapons and scatter.`,
        a.p,
        'good',
      );
    c._end_army(a);
  } else if (s > WAIT.home && a.order.do !== 'home') c._home(a);
}

// ---------------------------------------------------------------- carts
export function cart_way(c, from, to) {
  if (!W.has_ways(c.land)) return true;
  for (const pl of [from, to])
    if (!gate_in(c, pl)) {
      tell_gate(c, pl);
      return false;
    }
  return true;
}
// It stands where its way ended: do the walls let it in there? If not it waits like the others.
export function cart_in(c, k, to) {
  const L = c.land;
  if (!W.has_ways(L) || !W.shut(L, to.id) || W.inside(L, to.id, k.p)) return true;
  if (gate_in(c, to) && dist(k.p, c.gate_of(to, k.p)) < 15) return true;
  tell_gate(c, to);
  k.bar = 1;
  again_cart(c, k);
  if (!k.path.length) k.blocked = 1;
  return false;
}
// A cart at the end of a way that does not get there: it waits, looks again, and turns back in the end.
export function cart_stuck(c, k) {
  if (!k.blocked) return false;
  k.wait_t ||= c.t;
  const s = c.t - k.wait_t,
    from = c.places.get(k.from);
  if (s > WAIT.cart) {
    c.carts.delete(k.id);
    if (from && from.owner === k.owner && k.owner === 'you') {
      const S = from.yard || from.store;
      for (const g in k.goods) S[g] = (S[g] || 0) + k.goods[g];
      c.tell('cart', `The cart from ${from.name} found no way through and has turned back.`, k.p, 'warn');
    }
  } else if (Math.round(s * 20) % (WAIT.again * 20) === WAIT.again * 10) again_cart(c, k);
  return true;
}

// ---------------------------------------------------------------- raiders before a closed ring
// Every eighth second. They cannot get at the stores: they burn and rob what lies outside, or they storm, or they go home.
export function raid_outside(c, a, pl) {
  const L = c.land,
    yours = pl.owner === 'you',
    near = (q) => !q.dead && q.place === pl.id && dist(q.p, a.p) < 60 && W.reaches(L, a.p, q.p, a.owner);
  const farms = [],
    huts = [];
  for (const q of L.pieces.values())
    if (FIELDS.includes(q.sub)) {
      if (near(q)) farms.push(q);
    } else if (q.kind === 'house' && near(q)) huts.push(q);
  if (a.raid_t === 8 && yours)
    c.tell(
      'raid',
      farms.length || huts.length
        ? `They cannot get inside the walls of ${pl.name}. They take what lies outside.`
        : `${pl.name} is safe behind its walls. They find nothing outside.`,
      a.p,
      'warn',
    );
  if (farms.length || huts.length) {
    a.loot.food += (farms.length ? 4 : 1) * perk(c, a.owner, 'loot');
    a.loot.wood += (huts.length ? 3 : 0) * perk(c, a.owner, 'loot');
    a.loot.gold += 2 * perk(c, a.owner, 'loot');
    pl.grief += 0.4;
    if (farms.length && a.raid_t % 16 === 0) {
      farms.sort((x, y) => dist(x.p, a.p) - dist(y.p, a.p) || x.id - y.id);
      const q = farms[0];
      q.hp = 0;
      q.dead = true;
      L.rev++;
      c._stands.delete(pl.id);
    }
    return;
  }
  if (a.raid_t < 24) return;
  if (a.owner !== 'you' && power(a.units) > c.strength_at(pl) * 1.15) {
    a.raid_t = 0;
    a.order = { do: 'storm', place: pl.id, p: V(a.p.x, a.p.y) };
    c._storm(a, pl);
    return;
  }
  if (a.owner === 'you') c.tell('raid', `${a.name} found nothing to take outside the walls of ${pl.name} and turns home.`, a.p);
  else if (yours) c.tell('raid', `${c.who(a.owner)}'s men could not get into ${pl.name} and turned home.`, a.p, 'good');
  c._home(a);
}

// ---------------------------------------------------------------- where a fight begins
export const near_field = (p, off) => Math.abs(p.x - off.x) < 56 && Math.abs(p.y - off.y) < 56;
// Each side on its own side of the walls, as near as can be to where it was.
// A battle on land that would begin on the sea (two armies met on a ferry) begins on the nearest shore instead: how far it moves, or null when it lies dry.
export function off_sea(c, p) {
  const at_sea = (x, y) => !!c.land.water?.(c.land.tile({ x, y }));
  if (!at_sea(p.x, p.y)) return null;
  const s = shore_of(c, p);
  if (!s) return null;
  const l = dist(s, p) || 1;
  for (let d = 24; d >= 0; d -= 3) {
    // a little way inland, where there is room for two lines
    const x = s.x + ((s.x - p.x) / l) * d,
      y = s.y + ((s.y - p.y) / l) * d,
      t = c.land.tile({ x, y });
    if (t >= 0 && !wet(c, x, y) && W.may(c.land, t)) return V(x - p.x, y - p.y);
  }
  return V(s.x - p.x, s.y - p.y);
}
export function stand_points(c, f, GAP) {
  const L = c.land,
    o = f.off,
    pl = c.places.get(f.place),
    first = (s) => {
      const p = f.a[s].map((id) => c.armies.get(id)).find(Boolean)?.p;
      return p && f.shore ? V(p.x + f.shore.x, p.y + f.shore.y) : p;
    },
    find = (p, by = p) => {
      const on = W.ground_of(L, by);
      return W.nearest(L, p, o, 56, f.shore ? (t) => on(t) && !L.water(t) : on, () => true);
    };
  if (f.kind === 'storm') {
    const p = first(1);
    return [null, p ? W.storm_from(L, pl, p, o, 56) || find(p) : null];
  }
  let a = first(0) || (f.out ? null : pl?.p),
    b = f.out ? (W.inside(L, pl.id, first(0) || pl.p) ? pl.p : c.gate_of(pl, first(0))) : first(1);
  if (!a || !b) return [null, null];
  const a0 = a,
    b0 = b;
  let d = dist(a, b);
  if (f.out && d < GAP) {
    const l = dist(a, pl.p),
      ux = l > 0.1 ? (pl.p.x - a.x) / l : 0,
      uy = l > 0.1 ? (pl.p.y - a.y) / l : 1;
    b = V(a.x + ux * GAP, a.y + uy * GAP);
    d = GAP;
  } // they come out of the place; who was there already stays put
  if (d < GAP) {
    const ux = d > 0.1 ? (b.x - a.x) / d : Math.sin(f.from),
      uy = d > 0.1 ? (b.y - a.y) / d : Math.cos(f.from),
      m = (GAP - d) / 2;
    a = V(a.x - ux * m, a.y - uy * m);
    b = V(b.x + ux * m, b.y + uy * m);
  }
  return [find(a, a0), find(b, b0)];
}
