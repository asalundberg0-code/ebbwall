// Forts by age (docs/full/war.md 11, 11.1). The tables are in defs.js: Defs.FORT (walls), LATER_ARM (what stands on the towers), WORKS (what lies before them). Coast guns: fleet.js.
//   fort_of(c, pl)        what this place is, for pages: { age, name, words, by, old, arms: [{ id, name, n }], works: [{ id, name, n }] } or null without walls
//   arm_of(q)             the arm that really stands on a tower: a thrower of the age of gunpowder is a cannon. The piece itself keeps its old word, so nothing changes in a save
//   works_of(age)         ids of the works that can be laid in that age
//   lay_works(s, W, rim)  towns.js: the works of the later ages before a castle, by its ground plan
//   dug_of(c, a)          0 to 3, how well an army in camp has dug in · order dig { army }
//   fort_gifts(c, f, L)   L = storm_gifts of siege.js, and more if the siege was the right one for this ground (own_way)
//   forts_in(c, f, sides, GROUNDS) far.js: what a fight has to know of all this. The rest runs inside the battle: guns_of, works_begin, work_step, forts_step (field.js, battle.js)
import { Defs } from './defs.js';
import { Armies } from './armies.js';
import { fort_age, V, N, dist, closest } from './piece.js';
import { AGE_K } from './eras.js';
import { G } from './world.js';
import { lay_cover, role_name, blast } from './ranged.js';
import { town_of } from './towns.js';
import { calm } from './strategy.js';
import { FORTPLAN } from './atlas.js';
import { late_right } from './siege_late.js';
import { LATE_WAYS } from './late_ways.js';

export const FORT = Defs.FORT;
export const WORKS = Defs.WORKS;
const { min, max, hypot, floor, PI } = Math,
  no = (why) => ({ ok: false, why });

export const arm_of = (q) => FORT[fort_age(q)].arms[q.arm] || q.arm || 'archers';
export const works_of = (age) => Object.keys(WORKS).filter((k) => WORKS[k].age <= age);

// ---------------------------------------------------------------- what one sees of it
export function fort_of(c, pl) {
  const L = pl ? (town_of(c, pl)?.pieces || []).filter((q) => !q.dead) : [],
    walls = L.filter((q) => q.kind === 'wall');
  if (walls.length < 4) return null;
  const n = new Array(8).fill(0),
    arms = {},
    lies = {};
  for (const q of walls) n[fort_age(q)] += q.w;
  const all = n.reduce((a, x) => a + x, 0),
    most = n.findLastIndex((x) => x >= all / 4), // walls are renewed one by one: it is of the newest age that a good part of it is of
    age = most < 0 ? n.indexOf(Math.max(...n)) : most; // spread over five ages, no part is a quarter
  for (const q of L)
    if (q.kind === 'tower') {
      const a = arm_of(q);
      if (a !== 'archers') arms[a] = (arms[a] || 0) + 1;
    } else if (holds_guns(q)) {
      const a = FORT[max(2, fort_age(q))].arms.thrower;
      arms[a] = (arms[a] || 0) + holds_guns(q);
    } else if (q.kind === 'trap') lies[q.sub] = (lies[q.sub] || 0) + 1;
  const list = (o, T) =>
      Object.keys(o)
        .map((id) => ({ id, name: T[id]?.name || id, n: o[id] }))
        .sort((a, b) => b.n - a.n),
    F = FORT[age],
    P = FORTPLAN[c.land.places?.get(pl.id)?.plan];
  return {
    ...{ age, name: F.name, words: F.words, by: F.by, ground: P ? P.name : '', tip: P ? P.tip : '' },
    old: n.reduce((a, x, i) => a + (i < age ? x : 0), 0) / all, // share of its walls that is older than the rest: the place to break
    ...{ arms: list(arms, Defs.ARM), works: list(lies, Defs.TRAP) },
  };
}

// ---------------------------------------------------------------- works before a castle
// Where each kind of ground is guarded: 0 nothing, 1 thin, 2 good, 3 all of it. What is left open is its weak side: siege.js has the way for it.
// near: the road at the gate · front, sides, back: seen from the middle, the gate is the front · guns: posts with a gun · inner: also between the walls
const GUARD = {
  hill: { near: 3, front: 2, sides: 0, back: 0, guns: 2 }, // nobody listens for a tunnel
  terrace: { near: 2, front: 1, sides: 0, back: 0, guns: 1 }, // the lowest step has no room for guns
  river: { near: 3, front: 3, sides: 0, back: 0, guns: 2 }, // all of it on the neck
  harbour: { near: 2, front: 2, sides: 1, back: 0, guns: 2 }, // looks to the land
  ring: { near: 2, front: 2, sides: 2, back: 2, guns: 2 }, // the same all round, so it is thin everywhere
  cliff: { near: 3, front: 3, sides: 1, back: 0, guns: 3 }, // nobody guards the cliff
  marsh: { near: 3, front: 0, sides: 0, back: 0, guns: 2 }, // only the dam
  bridge: { near: 2, front: 1, sides: 0, back: 0, guns: 1 }, // each half has a half
  star: { near: 3, front: 3, sides: 3, back: 3, guns: 3 }, // no dead corner, but only earth
};
// from the middle p in direction a: how far out the line goes
function rim_at(ring, p, a) {
  const u = V(Math.sin(a), Math.cos(a));
  let far = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const A = ring[j],
      e = V(ring[i].x - A.x, ring[i].y - A.y),
      d = u.x * e.y - u.y * e.x;
    if (Math.abs(d) < 1e-9) continue;
    const x = A.x - p.x,
      y = A.y - p.y,
      t = (x * e.y - y * e.x) / d,
      k = (x * u.y - y * u.x) / d;
    if (k >= 0 && k <= 1 && t > far) far = t;
  }
  return far;
}
// The outer line of a castle grows with the ages, timber becomes stone; what lies inside it stays the old town. Told when only its walls are laid out.
export function mark_rim(s, W) {
  const out = s.q.plan === 'bridge' ? W.rings : [W.rings[0]];
  for (const x of s.items) x.rim = out.some((r) => r.some((a, i) => dist(x.p.p, closest(x.p.p, a, r[(i + 1) % r.length])) < 1.7));
}
// Is there room for a work? A little slope does not matter to a ditch, and in a marsh they stand on planks. mud: the tiles of marsh that are taken
function room(s, q, mud) {
  let lo = Infinity,
    hi = -Infinity;
  for (const t of q.tiles()) {
    const o = s.local(t);
    if (o < 0 || (s.busy[o] && (s.ground(t) !== G.MARSH || mud.has(t)))) return false;
  }
  for (const k of [-0.5, 0, 0.5]) {
    const h = s.land.height(V(q.p.x + q.side().x * q.w * k, q.p.y + q.side().y * q.w * k));
    lo = min(lo, h);
    hi = max(hi, h);
  }
  return hi - lo <= 2.4;
}
const SHIFT = [
  [0, 0],
  [0, 1.5],
  [2.5, 0],
  [-2.5, 0],
  [2.5, 1.5],
  [-2.5, 1.5],
  [0, 3.5],
  [5, 0.5],
  [-5, 0.5],
  // little dry ground: close under the wall
  [0, -1.2],
  [3, -1.2],
  [-3, -1.2],
  [0, -3.8],
  [3, -3.8],
  [-3, -3.8],
  [6, -3.8],
  [-6, -3.8],
];
// s: the Site of towns.js. Every age lays its own; pieces_at shows those of the age the place is in.
export function lay_works(s, W) {
  const P = GUARD[s.q.plan];
  if (!P) return;
  const g = W.gates[0],
    p = s.q.p,
    front = Math.atan2(g.x - p.x, g.y - p.y),
    ring = W.rings[0],
    busy = s.busy;
  for (let age = 2; age <= 7; age++) {
    const F = FORT[age],
      mud = new Set();
    s.busy = busy.slice(); // the ages do not stand in each other's way: only one of them is ever there
    const put = (sub, a0, out, from) => {
      if (!sub) return false;
      for (const [x, y] of SHIFT) {
        const a = a0 + x / (W.R + out),
          r = rim_at(ring, p, a);
        if (!r) continue;
        const d = r + out + y,
          q = s.piece({ kind: 'trap', sub, angle: a, p: V(p.x + Math.sin(a) * d, p.y + Math.cos(a) * d) });
        if (!room(s, q, mud)) continue;
        s.take(q, 0);
        for (const t of q.tiles()) mud.add(t);
        s.add(q, from, null, age - 1);
        s.items.at(-1).only = age - 1;
        return true;
      }
      return false;
    };
    const step = 6.3 / (W.R + 6),
      n = floor(PI / step);
    let guns = P.guns * 2;
    for (let k = 0; k <= n; k++)
      for (const e of k ? [1, -1] : [1]) {
        const a = front + e * k * step,
          x = k * step,
          thick = x < 0.5 ? P.near : x < 1.1 ? P.front : x < 2.1 ? P.sides : P.back;
        if (!thick) continue;
        const from = 1 + min(3, k >> 1); // from which level on: the gate first
        // the posts beside the road first, then farther round
        if (guns > 0 && k % 2 === 1 && put(F.gun, a, 4, from)) guns--;
        else if (k % 2 === 0 && thick > 1) put(F.hide, a, 3.4, from);
        if (thick > 2 || k % 3 < thick) put(F.stop, a, 7.6, from);
        if (F.mine && k % 2 === 0) put(F.mine, a, 11.5, from + 1);
      }
  }
  s.busy = busy;
}

// ---------------------------------------------------------------- in the battle
const FOOT = 0,
  HORSE = 1,
  STEEL = 3;
// The row of the gun on tower q (or in a work) as battle.js keeps it.
export function gun_row(b, id, p, h, name, k = 1) {
  const a = Defs.ARM[name].age ? Defs.ARM[name] : Armies.row('ARM', name), // the old arms as armies.js tunes them for a fight
    up = AGE_K ** ((a.age || 1) - 1) * calm(a.age, true); // no quicker than the men in the fight
  return {
    ...{ id, p, h, arm: a.like || name, gun: a.age ? name : '', range: a.range * k, min: a.min, dmg: a.dmg * up, every: max(0.5, a.every) },
    ...{ splash: a.splash, pierce: a.pierce, next: b.rnd() * a.every, dead: false },
  };
}
// A shell from a gun of the castle; land_shells() of ranged.js brings it down.
export const gun_shell = (b, g, from, to, d) =>
  b._shot({
    ...{ kind: 'shell', from, to, t0: b.t, t1: b.t + 0.3 + d / 26, arc: 1 + d * 0.12, burst: true },
    ...{ dmg: g.dmg * b.R(0.8, 1.2), r: g.splash, k: b.kinds_of().indexOf('cannon'), side: 0, piece: 0, pid: g.id },
  });

// A bastion or a gun fort: its cannon stand side by side on it, of the age the building is in. It falls like a tower, and they with it.
export const holds_guns = (q) => (q.kind === 'house' && !q.dead && Defs.HOUSE_GUNS[q.sub]) || 0;
export function house_guns(b, q) {
  const n = holds_guns(q),
    s = q.side(),
    name = FORT[max(2, fort_age(q))].arms.thrower;
  for (let k = 0; k < n; k++) {
    const x = (k - (n - 1) / 2) * (q.w / (n + 0.5));
    b.guns.push(gun_row(b, q.id, V(q.p.x + s.x * x, q.p.y + s.y * x), q.h, name));
  }
}
// field.js, when the works of a battle are read: the guns that stand in them
export function works_begin(b) {
  for (const q of b.works) if (q.def.gun) b.guns.push(gun_row(b, q.id, q.p, 0.6, q.def.gun, q.def.reach || 1));
}
const gone = (b, q) => {
  b._spent(q);
  for (const g of b.guns) if (g.id === q.id) g.dead = true;
  b.events.push({ e: 'sap', p: q.p, id: q.id });
};
// field.js: `inn` = the attackers who are in it now, asked for every work of an age after the first
export function work_step(b, q, inn) {
  const d = q.def;
  if (b.w.pieces.get(q.id)?.dead) return void gone(b, q);
  let diggers = 0,
    men = 0;
  for (const i of inn) {
    const body = b.u_body[b.kind[i]],
      s = body === STEEL ? (d.steel ?? 1) : body === HORSE ? (d.horse ?? d.slow) : d.slow;
    if (s < b.slow[i]) b.slow[i] = s;
    if (role_name(b, b.kind[i]) === 'engineer') diggers++;
    else if (body === FOOT) men++;
    if (d.role === 'stop' && body === HORSE) b.chg[i] = 0; // nobody charges over a ditch
    if (d.role === 'stop' && body === STEEL && d.steel === undefined) q.left -= 0.5; // rolled flat
  }
  if (d.role === 'mine') {
    if (diggers) q.left -= 0.1 * diggers;
    else if (b.t >= q.next && b.rnd() < 0.5) {
      const i = inn[floor(b.rnd() * inn.length)];
      q.next = b.t + 1.5;
      q.left--;
      blast(b, V(b.px[i], b.py[i]), { r: 1.6, dmg: d.dmg * AGE_K ** (d.age - 1), side: 0, own: 0 });
    }
  } else if (d.role === 'stop') q.left -= 0.5 * diggers;
  else if (d.role === 'gun' && men + diggers > 1) {
    // lost when they stand in it and nobody of the castle is near
    const own = b.own.some((i) => b.act[i] < 10 && b.at[i] === 0 && hypot(b.px[i] - q.p.x, b.py[i] - q.p.y) < 3.5);
    if (own) q.tried = 0;
    else if (!q.tried) q.tried = b.t + 2.5;
    else if (b.t > q.tried) return void gone(b, q);
  } else if (d.role === 'gun') q.tried = 0; // they left: the next ones begin anew
  if (q.left <= 0) gone(b, q);
}

// Twice a second in a fight with plans: men who had dug in before it began, and the squares of a city.
export const SQUARES = { from: 4, n: 5, win: 3, r: 7, secs: 8, gap: 13, left: 0.75 }; // left: with more of its men than this share a garrison does not give up for the squares
export function forts_step(b) {
  if (!b.forts_) {
    b.forts_ = 1;
    b.sides.forEach((s, x) => s.dug > 0 && banks(b, x, s.dug, s.age || 1));
    if (b.home && (b.sides[0].age || 1) >= SQUARES.from) b.squares = squares(b);
    b.line_ = b.home && b.sides[0].line ? 1 : 0;
    if (b.home) ((b.yard_ = yard_of(b)), (b.inside_ = inside_of(b)));
  }
  if (b.squares?.length) hold_squares(b);
  if (b.line_)
    for (const g of b.groups) {
      if (g.side || g.engine || g.banked || !g.alive || b.u_body[b.kind[g.men[0]]] !== FOOT || b.at[g.men.find((i) => b.hp[i] > 0) ?? g.men[0]] > 0) continue;
      const s = (g.line_ ||= { p: V(g.p.x, g.p.y), t: b.t });
      if (Math.abs(g.p.x - s.p.x) + Math.abs(g.p.y - s.p.y) > 2) g.line_ = null;
      else if (b.t - s.t >= BRACE.after) wait_bank(b, g, BRACE.cover);
    }
}
// The ground inside the innermost wall, as it was built: from the door of the keep to its walls, fallen ones too. With an open side: twelve steps round the door.
function yard_of(b) {
  const n = b.shut.length,
    M = new Uint8Array(n),
    wall = new Uint8Array(n),
    d = b.door,
    at = b.tile(d.x, d.y),
    list = [at];
  for (const q of b.w.pieces.values()) if (['wall', 'gate', 'tower'].includes(q.kind) && b._its(q.id)) for (const t of q.tiles()) wall[t] = 1;
  let open = false;
  M[at] = 1;
  for (let k = 0; k < list.length && !open; k++) {
    const t = list[k],
      x = t % N,
      y = (t / N) | 0;
    if (x < 1 || y < 1 || x > N - 2 || y > N - 2) open = true;
    else for (const z of [t - 1, t + 1, t - N, t + N]) if (!M[z] && !wall[z] && b.shut[z] !== 1) ((M[z] = 1), list.push(z));
  }
  if (!open) return M;
  M.fill(0);
  for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) if (hypot(x, y) <= 12) M[b.tile(d.x + x, d.y + y)] = 1;
  return M;
}
// All ground behind the outermost wall, as it was built: what cannot be reached from the edge without crossing a wall.
function inside_of(b) {
  const n = b.shut.length,
    M = new Uint8Array(n).fill(1),
    list = [];
  for (const q of b.w.pieces.values()) if (['wall', 'gate', 'tower'].includes(q.kind) && b._its(q.id)) for (const t of q.tiles()) M[t] = 2;
  for (let k = 0; k < N; k++) for (const t of [k, n - 1 - k, k * N, k * N + N - 1]) if (M[t] === 1) ((M[t] = 0), list.push(t));
  for (let k = 0; k < list.length; k++) {
    const t = list[k],
      x = t % N;
    for (const z of [x ? t - 1 : -1, x < N - 1 ? t + 1 : -1, t - N, t + N]) if (z >= 0 && z < n && M[z] === 1) ((M[z] = 0), list.push(z));
  }
  for (let t = 0; t < n; t++) if (M[t] === 2) M[t] = 0;
  return M;
}
// Those who wait before a castle throw up a bank and lie behind it.
export const WAITING = { after: 8, cover: 0.4 };
export function wait_bank(b, g, cover = WAITING.cover) {
  g.banked = 1;
  for (const i of g.men) lay_cover(b, b.px[i], b.py[i], cover * 100);
  (b.banks ||= []).push({ p: V(g.p.x, g.p.y), a: Math.atan2(g.dir.x, g.dir.y), w: (g.wide || 4) * (g.gap || 1) });
}
function banks(b, side, dug, age) {
  const best = age < 2 ? 0.35 : WORKS[FORT[age].hide].cover, // before powder: a bank with stakes
    k = Math.round(best * (0.5 + dug / 6) * 100);
  for (const g of b.groups) {
    if (g.side !== side || g.engine || !g.alive || b.u_body[b.kind[g.men[0]]] !== FOOT) continue;
    for (const i of g.men) lay_cover(b, b.px[i], b.py[i], k);
    (b.banks ||= []).push({ p: V(g.p.x, g.p.y), a: Math.atan2(g.dir.x, g.dir.y), w: (g.wide || 4) * (g.gap || 1) });
  }
}
// Five places in the streets, as far from each other as the town allows; the first is the one before the keep.
function squares(b) {
  const L = [{ p: V(b.door.x, b.door.y), by: 0, t: 0 }],
    spots = [];
  for (const q of b.w.pieces.values()) {
    if (q.kind !== 'house' || q.dead || dist(q.p, b.keep.p) > 46) continue;
    const f = q.f(),
      p = V(q.p.x + f.x * (q.d / 2 + 2), q.p.y + f.y * (q.d / 2 + 2)),
      r = b._free_near(p);
    if (dist(p, r) < 3) spots.push(r);
  }
  while (L.length < SQUARES.n) {
    let best = null,
      bd = SQUARES.gap;
    for (const p of spots) {
      const d = min(...L.map((x) => dist(x.p, p)), 24);
      if (d > bd) {
        bd = d;
        best = p;
      }
    }
    if (!best) break;
    L.push({ p: best, by: 0, t: 0 });
  }
  return L.length > SQUARES.win ? L : [];
}
function hold_squares(b) {
  let held = 0;
  for (const [k, s] of b.squares.entries()) {
    const n = [0, 0];
    for (const i of b.live)
      if (
        b.act[i] < 10 &&
        b.at[i] === 0 &&
        !b.u_idle[b.kind[i]] &&
        b.groups[b.group[i]]?.state !== 'rout' &&
        hypot(b.px[i] - s.p.x, b.py[i] - s.p.y) < SQUARES.r
      )
        n[b.team[i]] += b.many[i];
    const now = n[1] > n[0] * 1.5 ? 1 : n[0] > n[1] * 1.5 ? 0 : s.by;
    if (now === s.by) s.t = 0;
    else if (++s.t >= SQUARES.secs * 2) {
      Object.assign(s, { by: now, t: 0 });
      b.events.push({ e: 'square', p: s.p, side: now, k });
    }
    held += s.by;
  }
  let had = 0;
  for (const k in b.tally[0].came) if (k !== 'mason') had += b.tally[0].came[k];
  if (held >= SQUARES.win && b.over === '' && (b.up?.[0] ?? 0) <= had * SQUARES.left) {
    b.yield_ ||= b.t;
    b.events.push({ e: 'yield', p: b.door });
    b._end(1);
  }
}

// ---------------------------------------------------------------- the campaign
const QUARTER = Defs.CITY.day * 0.75; // seconds for one step of digging
export function dug_of(c, a) {
  const o = a?.digs;
  return o && !a.sea && dist(o, a.p) < 3 ? min(3, floor((c.t - o.t) / QUARTER)) : 0;
}
// How the ground helps against stones and shells in the storm itself, as it does in the siege (GROUNDS in siege.js): no good place for guns before a hill, a fine one before terraces
const hard_of = (c, id, GROUNDS) => max(0.3, min(1.4, (GROUNDS[c.land.places.get(id)?.plan]?.guns ?? 1) ** 1.5));
// Has this siege made ready what this ground falls to?
const OWN = { winter: 'ice', fleet: 'fleet', climb: 'climb', half: 'half' };
export function own_way(c, pl, s) {
  const best = FORTPLAN[c.land.places.get(pl?.id)?.plan]?.best;
  if (!s || !best) return false;
  if (late_right(c, pl, s)) return true;
  if (best === 'mine') return !!s.mine?.ready;
  if (best === 'guns') return s.open === 'wall' || !!s.fell;
  if (best === 'ring') return s.spirit < 45;
  return !!s.own?.[OWN[best]]?.ready;
}
// What a siege brings into the storm (storm_gifts), and more when it was the right one for this ground: a wide hole instead of a narrow one, and people who did not expect it
export const RIGHT = { near: 9, walls: 2, ring: 5, nerve: -0.35 }; // ring: steps nearer to the middle from which a wall counts as a second one
export const BRACE = { secs: 60, nerve: 0.4, after: 3, cover: 0.6 }; // a second line behind the weak wall: no wider hole, no surprise, this much courage, and cover for whoever has stood there for `after` seconds
// give: hands out what the siege made ready. It is called after the look at the way: a mine goes off once, and then there is none to look at
export function fort_gifts(c, f, give) {
  const pl = c.places.get(f.place),
    s = pl?.siege?.by === f.owner[1] ? pl.siege : null,
    right = own_way(c, pl, s),
    L = give();
  if (f.kind === 'storm' && s?.brace >= BRACE.secs) return [...L, { n: 1, s: 0, nerve: BRACE.nerve }].sort((a, b) => a.n - b.n);
  if (f.kind !== 'storm' || !right) return L;
  const T = town_of(c, pl).pieces,
    hit = new Set(L.filter((x) => x.hit).map((x) => x.hit.piece));
  for (const x of L.filter((y) => y.hit)) {
    const q = T.find((z) => z.id === x.hit.piece);
    if (!q) continue;
    T.filter((z) => z.kind === 'wall' && !z.dead && !hit.has(z.id) && dist(z.p, q.p) <= RIGHT.near)
      .sort((a, b) => dist(a.p, q.p) - dist(b.p, q.p) || a.id - b.id)
      .slice(0, RIGHT.walls)
      .forEach((z) => {
        hit.add(z.id);
        L.push({ n: x.n, hit: { ...x.hit, piece: z.id, share: 1 } });
      });
  }
  // a ring behind the hole falls as well: whoever knew the ground dug, shot or climbed all the way through
  const holes = T.filter((z) => hit.has(z.id) || (z.dead && ['wall', 'gate'].includes(z.kind))),
    deep = (z) => dist(z.p, pl.p),
    way = holes.sort((a, b) => hit.has(b.id) - hit.has(a.id) || deep(b) - deep(a) || a.id - b.id)[0];
  if (way) {
    const o = Math.atan2(way.p.x - pl.p.x, way.p.y - pl.p.y),
      side = (z) => Math.abs(Math.atan2(Math.sin(Math.atan2(z.p.x - pl.p.x, z.p.y - pl.p.y) - o), Math.cos(Math.atan2(z.p.x - pl.p.x, z.p.y - pl.p.y) - o))),
      n = L.find((x) => x.hit)?.n || 1;
    // straight behind the hole, from ring to ring
    let from = deep(way);
    for (const z of T.filter((q) => q.kind === 'wall' && !q.dead && !hit.has(q.id) && side(q) < 0.5).sort((a, b) => side(a) - side(b) || a.id - b.id).slice(0, 12).sort((a, b) => deep(b) - deep(a) || a.id - b.id))
      if (deep(z) < from - RIGHT.ring) {
        from = deep(z);
        L.push({ n, hit: { piece: z.id, share: 1, by: 'stone' } });
      }
  }
  L.push({ n: 1, s: 0, nerve: RIGHT.nerve });
  return L.sort((a, b) => a.n - b.n);
}
// A garrison that no siege has worn down in the way its ground asks for sits at its guns, and they do so much more harm (strategy.js)
export const AWAKE = { from: 1, k: [0, 1.5, 1.8, 1, 2, 2, 1.5, 1.5], tired: [0, 1.5, 1.5, 1, 1.35, 1.65, 1, 0.95], right: [0, 1, 1, 1, 1, 1, 1, 0.7], after: 120 }; // by the age of those who storm. tired: after so many seconds of any siege, right or wrong; right: after the right one, never more than tired
export function forts_in(c, f, sides, GROUNDS) {
  if (f.kind === 'storm' && sides[0].home) {
    sides[0].hard = hard_of(c, f.place, GROUNDS);
    const A = Math.min(7, c.age_of(f.owner[1]));
    if (A >= AWAKE.from && (A > 3 || FORTPLAN[c.land.places.get(f.place)?.plan]?.best)) {
      const pl = c.places.get(f.place),
        s = pl?.siege?.by === f.owner[1] ? pl.siege : null;
      sides[0].awake = own_way(c, pl, s) ? AWAKE.right[A] : s && c.t - s.t >= AWAKE.after ? AWAKE.tired[A] : AWAKE.k[A];
      if (A > 3) sides[0].fresh = own_way(c, pl, s) ? 0 : s && c.t - s.t >= AWAKE.after ? 0.5 : 1; // the same for the instant odds (quick.js)
      const short = Object.keys(s?.own || {}).reduce((n, id) => n * ((s.own[id].ready && LATE_WAYS[id]?.gift.shells) || 1), 1); // roads cut: their guns run short of shells
      sides[0].awake *= short;
      if (short < 1) sides[0].short = short;
    }
    sides[0].dig = GROUNDS[c.land.places.get(f.place)?.plan]?.mine ?? 1; // how well one digs here: the same in the siege and in the storm
    if (c.places.get(f.place)?.siege?.brace >= BRACE.secs) sides[0].line = 1;
  }
  sides.forEach((s, x) => {
    s.age = c.age_of(f.owner[x]);
    const n = max(0, ...(f.a[x] || []).map((id) => dug_of(c, c.armies.get(id))));
    if (n && f.kind !== 'storm') s.dug = n;
  });
}
export const FORTS_ops = {
  dig(c, cmd, by, pl, a) {
    a ||= c.armies.get(cmd.army);
    if (!a || a.owner !== by) return no('Choose an army.');
    if (a.sea) return no('Nobody digs on the water.');
    if (a.fight) return no('They are fighting.');
    if (a.path?.length) return no('They are on the march. Let them make camp first.');
    if (dug_of(c, a) >= 3) return no('They are dug in as well as can be.');
    if (a.digs && dist(a.digs, a.p) < 3) return no('They are digging already.');
    return {
      ok: true,
      cost: {},
      why: 'They dig banks around their camp. Whoever attacks them there meets men behind cover. It gets better with every day they stay.',
      act: () => void (a.digs = { t: c.t, x: a.p.x, y: a.p.y }),
    };
  },
};
