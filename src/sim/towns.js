// What stands in a place (docs/FULL.md 6.4). town_of(c, pl) works it out from the place, its level, the age of its owner and the seed, and changes nothing:
// the view draws that for every place nobody has touched. town_real(c, pl) puts the same pieces on the land; from then on they are saved like any others.
//   town_of(c, pl)     { real, pieces: [Piece], blocks: [{ b, kind, fill, era, makes, tiles }], look, keep: index in pieces or -1 }
//                      not real: ids are below 0, the same ones at every level. b, tiles: see world.md 6.4
//   town_real(c, pl, now)   before a storm, guns, fire or a new owner. true = it was not real before
//   town_level(c, pl)  after pl.level went up: a real place gets what the new level adds, what stands there stays
//   town_land(c, pl)   the land for questions about walls (works() in quick.js): with the pieces of this place, real or not
//   start_huts(c)      your first palisade, with the gap the raiders left: { a, b } its two ends
import { Defs } from './defs.js';
import { Piece, dist, lerp, unit } from './piece.js';
import { G, makeRng } from './world.js';
import { HAND, CASTLES, KEEP_AT } from './castles.js';
import { place } from './atlas.js';
import { lay_town } from './districts.js';
import { KINGDOMS } from './power/kingdoms.js';
import { lay_works, mark_rim } from './forts.js';

const { PI, hypot, abs, floor, ceil, round, min, max } = Math;
const HEART = 16; // tiles round the keep that stay the old town, as in growth.js
const TOP_LEVEL = 5;
const seed_of = (id, seed) => {
  let h = 2166136261 ^ (seed * 7919);
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
};
const inside = (l, p) => {
  let on = false;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
    const a = l[j],
      b = l[i];
    if (a.y > p.y !== b.y > p.y && p.x < a.x + ((p.y - a.y) * (b.x - a.x)) / (b.y - a.y)) on = !on;
  }
  return on;
};
// Nothing here asks another file for a value while it is being loaded: the files of the rules import each other in a circle.
const V = (x, y) => ({ x, y });
const SHUT = {
  has: (g) =>
    g === G.SEA ||
    g === G.RIVER ||
    g === G.ROCK ||
    g === G.MOAT ||
    g === G.MARSH ||
    g === G.BRIDGE ||
    g === G.WALL ||
    g === G.FERRY ||
    g === G.RAIL ||
    g === G.RUNWAY,
};
const WET = { has: (g) => g === G.SEA || g === G.RIVER };

// ---------------------------------------------------------------- the ground of one place while its town is laid out
class Site {
  constructor(land, q, more) {
    this.land = land;
    this.q = q;
    this.N = land.N;
    this.H = land.N / 2;
    this.R = ceil(q.r + more);
    this.S = 2 * this.R + 2;
    this.x0 = floor(q.p.x + this.H) - this.R;
    this.y0 = floor(q.p.y + this.H) - this.R;
    this.busy = new Uint8Array(this.S * this.S); // 1 = something stands there or must stay free
    this.fx = Math.sin(q.front);
    this.fy = Math.cos(q.front);
    this.items = [];
    this.wall = land.wall_of(q.id);
    // the ground as the land was made, below walls that are not real yet: the plan of a town never depends on what was built since
    const base = land.earth.base,
      under = new Map(this.wall ? this.wall.tiles.map((t, i) => [t, this.wall.under[i]]) : []);
    this.ground = (t) => under.get(t) ?? base[t];
    const zone = land.earth.zone_ids.indexOf(q.atlas);
    for (let j = 0; j < this.S; j++)
      for (let i = 0; i < this.S; i++) {
        const x = this.x0 + i,
          y = this.y0 + j,
          t = y * this.N + x;
        if (x < 3 || y < 3 || x > this.N - 4 || y > this.N - 4 || SHUT.has(this.ground(t)) || this.ground(t) === G.ROAD || land._zone[t] !== zone)
          this.busy[j * this.S + i] = 1;
      }
  }
  // from the plan's own directions: u to the left hand of the gate, v out of the gate
  at(u, v) {
    return V(this.q.p.x + u * this.fy + v * this.fx, this.q.p.y - u * this.fx + v * this.fy);
  }
  uv(p) {
    const x = p.x - this.q.p.x,
      y = p.y - this.q.p.y;
    return [x * this.fy - y * this.fx, x * this.fx + y * this.fy];
  }
  tile(p) {
    return floor(p.y + this.H) * this.N + floor(p.x + this.H);
  }
  local(t) {
    const i = (t % this.N) - this.x0,
      j = floor(t / this.N) - this.y0;
    return i < 0 || j < 0 || i >= this.S || j >= this.S ? -1 : j * this.S + i;
  }
  piece(set) {
    const p = new Piece();
    Object.assign(p, set, { n: this.N, place: this.q.id });
    return p.fit();
  }
  // nobody builds here, nor `gap` tiles round it
  take(p, gap = 1) {
    for (const t of p.tiles()) this.keep_free(t, gap);
  }
  keep_free(t, gap = 0) {
    const o = this.local(t);
    if (o < 0) return;
    const i = o % this.S,
      j = floor(o / this.S);
    for (let y = max(0, j - gap); y <= min(this.S - 1, j + gap); y++)
      for (let x = max(0, i - gap); x <= min(this.S - 1, i + gap); x++) this.busy[y * this.S + x] = 1;
  }
  free(p) {
    for (const t of p.tiles()) {
      const o = this.local(t);
      if (o < 0 || this.busy[o]) return false;
    }
    let lo = Infinity,
      hi = -Infinity;
    const s = p.side(),
      f = p.f();
    for (const [x, y] of [
      [0, 0],
      [p.w / 2, 0],
      [-p.w / 2, 0],
      [0, p.d / 2],
      [0, -p.d / 2],
    ]) {
      const h = this.land.height(V(p.p.x + s.x * x + f.x * y, p.p.y + s.y * x + f.y * y));
      lo = min(lo, h);
      hi = max(hi, h);
    }
    // tiles are coarse: a turned corner may still touch
    return hi - lo <= 1.1 && !this.items.some((x) => x.p.kind === 'house' && hypot(x.p.p.x - p.p.x, x.p.p.y - p.p.y) < 11 && x.p.hits(p));
  }
  // from: the first level that has it. at(level, era): what it is like then
  add(p, from = 1, at = null, era = 0) {
    this.items.push({ p, from, at, era, slot: this.items.length });
    return p;
  }
  // Puts a building of this kind on the first spot that is free. spots: [[p, angle], ...]
  house(sub, spots, from = 1, { ok = null, era = 0 } = {}) {
    if (!Defs.HOUSE[sub]) return null;
    for (const s of spots) {
      if (s.used || s.no === sub || (s.no_too && s.no_too.has(sub))) continue;
      const o = this.local(this.tile(s[0]));
      if (o < 0 || this.busy[o]) {
        s.used = true; // ground is only ever taken, never given back
        continue;
      }
      const p = this.piece({ kind: 'house', sub, p: s[0], angle: s[1] });
      if ((ok && !ok(p)) || !this.free(p)) {
        if (!s.no) s.no = sub;
        else (s.no_too ||= new Set()).add(sub);
        continue;
      }
      s.used = true;
      this.take(p, 1);
      return this.add(p, from, null, era);
    }
    return null;
  }
}

// ---------------------------------------------------------------- walls
const GATE_W = 4;
// One closed line with its gates cut in, as corners in order: { p, corner, gate: index of the gate that begins here }
function line_of(s, ring, gates) {
  let L = ring.map((p, i) => ({ p: V(p.x, p.y), corner: i }));
  for (const g of gates) {
    // the edge nearest to the gate
    let best = 0,
      bd = Infinity,
      at = null;
    for (let i = 0; i < L.length; i++) {
      const a = L[i].p,
        b = L[(i + 1) % L.length].p,
        l = dist(a, b) || 1,
        u = unit(a, b),
        k = max(0, min(l, (g.x - a.x) * u.x + (g.y - a.y) * u.y)),
        q = V(a.x + u.x * k, a.y + u.y * k),
        d = dist(q, g);
      if (d < bd) {
        bd = d;
        best = i;
        at = q;
      }
    }
    // it stands square to its road; corners too near to it go
    const along = V(Math.cos(g.angle), -Math.sin(g.angle)),
      e = L[(best + 1) % L.length].p,
      a = L[best].p,
      way = (e.x - a.x) * along.x + (e.y - a.y) * along.y >= 0 ? 1 : -1,
      half = (GATE_W / 2) * way,
      mid = bd < 1.2 ? at : V(g.x, g.y),
      from = { p: V(mid.x - along.x * half, mid.y - along.y * half), corner: -1, gate: g },
      to = { p: V(mid.x + along.x * half, mid.y + along.y * half), corner: -1 };
    const out = [];
    for (let i = 0; i < L.length; i++) {
      if (L[i].gate || dist(L[i].p, mid) > 3.4 || L[i].corner < 0) out.push(L[i]);
      if (i === best) out.push(from, to);
    }
    // a corner that was dropped before the gate must not leave the two ends in the wrong order
    L = out;
  }
  return L;
}
const wants = (list, where) => list.some((k) => where.includes(k));
function walls(s, row) {
  const W = s.wall,
    { q } = s,
    seen = [];
  const towers = [];
  W.rings.forEach((ring, r) => {
    const [mat, high, top] = row.walls[min(r, row.walls.length - 1)],
      half = q.plan === 'bridge' && r === 1, // the other half of a bridge town is a ring like the first
      inner = r > 0 && !half,
      gates = W.gates.filter((g) => g.ring === r),
      gaps = W.gaps.filter((g) => g.ring === r);
    let area = 0;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      area += a.x * b.y - b.x * a.y;
    });
    const out = area > 0 ? 1 : -1, // which hand is outside
      L = line_of(s, ring, gates),
      mid = V(0, 0);
    for (const a of ring) {
      mid.x += a.x / ring.length;
      mid.y += a.y / ring.length;
    }
    const wall_at = (level) => {
      const h = high <= 1.8 ? 1.8 : level > 3 ? high : level > 1 ? min(high, 2.6) : inner || high > 2.6 ? 2.6 : 1.8;
      return { h, mat, top: level < 2 && top === 'battlements' ? 'plain' : top };
    };
    const reach = (p) => W.tiles_set.has(s.tile(p));
    const spot = (p, where, u) => {
      if (WET.has(s.ground(s.tile(p))) && ![0, 1, 2, 3, 4, 5, 6, 7].some((k) => reach(V(p.x + Math.sin((k * PI) / 4), p.y + Math.cos((k * PI) / 4)))))
        return false;
      const big = wants(row.big_at, where),
        plain = wants(row.at, where);
      if (!big && !plain) return false;
      const kind = big ? row.big : row.tower,
        w = Defs.TOWER[kind[0]].w;
      if (towers.some((t) => dist(t.p, p) < (t.w + w) / 2 + 0.6)) return false;
      towers.push({ p, w, kind, where, u, ring: r, big });
      return true;
    };
    const corners = [];
    L.forEach((n, i) => {
      const a = n.p,
        next = L[(i + 1) % L.length],
        b = next.p,
        l = dist(a, b);
      if (l < 0.05) return;
      const u = unit(a, b),
        angle = Math.atan2(u.y * out, -u.x * out);
      const face = angle;
      if (n.gate) {
        const first = !inner && n.gate === gates[0],
          sub = first && row.gate === 'bridge' && !q.wet ? 'twin' : first ? row.gate : inner ? 'plain' : half ? 'plain' : 'plain',
          g = s.piece({ kind: 'gate', sub, a, b, angle: face, top: 'battlements' });
        g.angle = face;
        s.add(g, 1, (level) => ({ sub: sub === 'bridge' ? sub : level > 2 || (first && sub === 'twin' && level > 1) ? 'twin' : 'plain' }));
        seen.push(g);
        return;
      }
      // where towers may stand on this stretch
      const cuts = [];
      const near_a = !!L[(i - 1 + L.length) % L.length].gate,
        near_b = !!next.gate;
      const flank = (big_w) => GATE_W / 2 + big_w / 2 - 2 + 0.15;
      const gw = Defs.TOWER[wants(row.big_at, ['gate']) ? row.big[0] : row.tower[0]].w;
      if (n.corner >= 0) {
        const [cu, cv] = s.uv(a),
          i_ = n.corner,
          where = [inner || half ? 'inner' : 'all'];
        if (!inner) {
          where.push(i_ % 2 ? 'odd' : 'even');
          if (cv > 2) where.push('front');
          if (cv < -2) where.push('back');
          if (q.plan === 'star') where.push(i_ % 2 ? 'notch' : 'point');
          if (half) where.push('all');
        }
        corners.push([a, where, cu]);
      }
      const wide = flank(gw);
      if (near_a && l > wide + 1.2) cuts.push([wide, [inner ? 'inner_gate' : 'gate']]);
      if (near_b && l > wide + 1.2) cuts.push([l - wide, [inner ? 'inner_gate' : 'gate']]);
      if (l > 9 && !near_a && !near_b) cuts.push([l / 2, ['mid']]);
      cuts.sort((x, y) => x[0] - y[0]);
      const stops = [0];
      for (const [t, where] of cuts) if (t - stops.at(-1) > 1 && spot(V(a.x + u.x * t, a.y + u.y * t), where, u)) stops.push(t);
      stops.push(l);
      for (let k = 1; k < stops.length; k++) {
        const from = lerp(a, b, stops[k - 1] / l),
          to = k === stops.length - 1 ? b : lerp(a, b, stops[k] / l),
          len = dist(from, to),
          m = max(1, round(len / Defs.WALL_LEN));
        for (let e = 0; e < m; e++) {
          const A = e ? lerp(from, to, e / m) : from,
            B = e === m - 1 ? to : lerp(from, to, (e + 1) / m);
          const w = s.piece({ kind: 'wall', mat, top, h: 2.6, a: A, b: B, angle: face });
          if (gaps.some((g) => w.dist(g) < 1.7)) continue;
          if (!w.tiles().some((t) => W.tiles_set.has(t))) continue; // over open water nothing needs to be shut
          s.add(w, 1, wall_at);
          seen.push(w);
        }
      }
    });
    for (const [p, where] of corners) spot(p, where);
  });
  // Few towers at first, all of them at the top level: beside the gates first, then the big ones, then the rest from the front backwards.
  const rank = (t) => (t.where.includes('gate') ? 0 : t.big ? 100 : 200) + t.ring * 20 - s.uv(t.p)[1] * 0.1;
  towers.sort((a, b) => rank(a) - rank(b) || a.p.x - b.p.x || a.p.y - b.p.y);
  const n = towers.length,
    share = [0, 0.45, 0.62, 0.8, 1, 1];
  towers.forEach((t, i) => {
    let from = 1;
    while (from < 4 && i >= max(min(n, 4), ceil(n * share[from]))) from++;
    const [shape, roof, high, arm] = t.kind,
      u = s.q.p,
      angle = Math.atan2(t.p.x - u.x, t.p.y - u.y),
      heavy = Defs.TOWER[shape].heavy;
    const p = s.piece({
      kind: 'tower',
      shape,
      roof,
      arm,
      h: high,
      top: 'battlements',
      p: t.p,
      angle: shape === 'eight' || shape === 'round' ? angle : t.u ? Math.atan2(t.u.y, -t.u.x) : s.q.front,
    });
    s.add(p, from, (level) => ({
      h: heavy ? (level > 1 ? min(6, high) : 4) : max(4, high - 2 * max(0, 3 - level)),
      arm: ['thrower', 'pots', 'crossbow'].includes(arm) && level < (t.big ? 2 : 3) ? 'archers' : arm,
    }));
    seen.push(p);
  });
  mark_rim(s, W);
  for (const p of seen) {
    s.take(p, 1);
    if (p.kind === 'gate') {
      const f = p.f();
      for (let k = -6; k <= 6; k++)
        for (let e = -2; e <= 2; e++) s.keep_free(s.tile(V(p.p.x + f.x * k + p.side().x * e, p.p.y + f.y * k + p.side().y * e)));
    }
  }
}

// ---------------------------------------------------------------- streets: where houses may stand, best first
const HOMES = {
  // circles, every door to the middle
  ring(s, r0, r1) {
    const out = [];
    for (let r = r0; r <= r1; r += 4.6)
      for (let k = 0, n = max(6, floor((2 * PI * r) / 5)); k < n; k++) {
        const a = s.q.front + ((k + 0.5) * 2 * PI) / n;
        out.push([V(s.q.p.x + Math.sin(a) * r, s.q.p.y + Math.cos(a) * r), a + PI]);
      }
    return out;
  },
  // streets that all run to the middle
  spokes(s, r0, r1) {
    const out = [];
    for (let r = r0; r <= r1; r += 4.4)
      for (let k = 0; k < 8; k++)
        for (const e of [-1, 1]) {
          const a = s.q.front + ((k + 0.5) * PI) / 4,
            u = V(Math.sin(a), Math.cos(a)),
            o = V(u.y * e * 3, -u.x * e * 3);
          out.push([V(s.q.p.x + u.x * r + o.x, s.q.p.y + u.y * r + o.y), Math.atan2(-o.x, -o.y)]);
        }
    return out;
  },
  // straight rows along the front
  rows(s, r0, r1) {
    const out = [];
    for (let v = -r1; v <= r1; v += 5)
      for (let u = -r1; u <= r1; u += 4.4) if (hypot(u, v) >= r0 - 2 && hypot(u, v) <= r1) out.push([s.at(u, v), s.q.front + (v > 0 ? PI : 0)]);
    return out.sort((a, b) => dist(a[0], s.q.p) - dist(b[0], s.q.p) || a[0].x - b[0].x || a[0].y - b[0].y);
  },
  // tight squares, doors to the shade
  grid(s, r0, r1) {
    const out = [];
    for (let v = -r1; v <= r1; v += 4.2)
      for (let u = -r1; u <= r1; u += 4.2)
        if (hypot(u, v) >= r0 - 2 && hypot(u, v) <= r1) out.push([s.at(u, v), s.q.front + ((abs(round(u / 4.2)) % 2) * PI) / 2]);
    return out.sort((a, b) => dist(a[0], s.q.p) - dist(b[0], s.q.p) || a[0].x - b[0].x || a[0].y - b[0].y);
  },
  // on both sides of the way in
  lanes(s, r0, r1, L) {
    const out = [];
    for (const off of [3.4, 8, 12.6])
      for (let i = 1; i < L.length; i++) {
        const a = L[i - 1],
          b = L[i],
          l = dist(a, b),
          u = l > 0.1 ? unit(a, b) : V(1, 0);
        for (let t = 2; t < l; t += 4.6)
          for (const e of [1, -1]) out.push([V(a.x + u.x * t + u.y * off * e, a.y + u.y * t - u.x * off * e), Math.atan2(-u.y * e, u.x * e)]);
      }
    return out;
  },
};
// A hamlet before the walls, near the gate first: for the castles with no room inside.
function hamlet(s, r) {
  const out = [],
    { p, front } = s.q;
  for (let k = 0; k < 3; k++)
    for (let e = 2; e < 14; e++)
      for (const side of [1, -1]) {
        const a = front + side * e * 0.17,
          d = r + k * 4.6;
        out.push([V(p.x + Math.sin(a) * d, p.y + Math.cos(a) * d), a]);
      }
  return out;
}
const shaken = (list, rnd) => list.map(([p, a]) => [V(p.x + (rnd() - 0.5) * 0.8, p.y + (rnd() - 0.5) * 0.8), a + (rnd() - 0.5) * 0.16]);
const square = (s, list) => list.map(([p, a]) => [p, s.q.front + (round((a - s.q.front) / (PI / 2)) * PI) / 2]);

// ---------------------------------------------------------------- a walled place
function castle(s, rnd) {
  const { q } = s,
    hand = HAND[q.region],
    mine = CASTLES[q.atlas] || {},
    row = { ...hand, ...mine, look: { ...hand.look, ...mine.look } },
    W = (s.wall.tiles_set ||= new Set(s.wall.tiles)) && s.wall,
    big = !!q.capital,
    Rw = W.R;
  s.row = row;
  const wet = W.under.includes(G.MOAT);
  s.q = { ...q, wet };
  walls(s, row);
  // the keep: as great as its yard allows, looking at the gate
  const [ku, kv] = KEEP_AT[q.plan] || [0, 0],
    kp = s.at(ku * Rw, kv * Rw);
  let most = big ? 3 : W.rings.length > 1 ? 1 : 2; // a small castle needs its yard for people
  const keep_as = (stage) => s.piece({ kind: 'keep', sub: row.keep, stage, p: kp, angle: q.front });
  const roads = s.busy.slice();
  // the way in ends at the keep: it may stand on that
  for (const t of keep_as(3).tiles()) if (s.ground(t) === G.ROAD) roads[s.local(t)] = 0;
  const walls_only = s.busy;
  s.busy = roads;
  while (most > 1 && !s.free(keep_as(most))) most--;
  s.keep_ok = s.free(keep_as(most));
  s.busy = walls_only;
  const keep = keep_as(most),
    f = keep.f();
  s.add(keep, 1, (level) => ({ stage: min(most, big ? (level > 2 ? 3 : 2) : level > 4 ? 3 : level > 2 ? 2 : 1) }));
  s.take(keep, 1);
  for (let k = 0; k <= 4; k++)
    for (let e = -2; e <= 2; e++) s.keep_free(s.tile(V(kp.x + f.x * (keep.d / 2 + k) - f.y * e, kp.y + f.y * (keep.d / 2 + k) + f.x * e)));
  for (let i = 1; i < W.lane.length; i++) {
    const a = W.lane[i - 1],
      b = W.lane[i],
      l = dist(a, b);
    for (let t = 0; t <= l; t += 0.5) s.keep_free(s.tile(lerp(a, b, t / max(l, 0.1))), 1);
  }

  // inside: homes and trades
  const in_ring = (p) => W.rings.some((r) => inside(r, p)),
    within = { ok: (p) => in_ring(p.p) },
    r0 = keep.w / 2 + 2.5,
    r1 = Rw * 1.35,
    main = shaken(HOMES[row.homes](s, r0, r1, W.lane), rnd),
    rest = HOMES.grid(s, r0, r1),
    before = big ? [] : hamlet(s, Rw * 1.22 + 9),
    spots = [...main, ...rest],
    trades = [...square(s, main), ...rest];
  const [x0, x1, x2] = row.extra;
  const put = (sub, from) => {
    const home = sub === 'house' || sub === 'well';
    return s.house(sub, home ? spots : trades, from, within) || (sub === 'well' ? null : s.house(sub, before, from));
  };
  put('barracks', 1);
  put('well', 1);
  put(x0, 1);
  const homes = (n, from) => {
    for (let k = 0; k < n; k++) put('house', from);
  };
  homes(big ? 8 : 3, 1);
  put('storehouse', big ? 1 : 2);
  put(x1, big ? 1 : 2);
  homes(big ? 6 : 2, 2);
  put(big ? 'market' : 'granary', big ? 1 : 3);
  put(x2, big ? 2 : 3);
  homes(big ? 6 : 2, 3);
  if (big) {
    put('granary', 2);
    put('barracks', 2);
    put('chapel', 2);
    put('stable', 3);
    put('smithy', 3);
    put('scriptorium', 4);
    put('barracks', 4);
  }
  put('tavern', 4);
  homes(big ? 8 : 2, 4);
  homes(big ? 10 : 3, 5);
  s.spots = block_spots(s); // a city of later ages grows over its fields
  s.out = s.items.length;
  outside(s, row, rnd, big);
  works_before(s, row, W);
  lay_works(s, W);
  return row.look;
}
// Fields and what else lies before the walls. At a coast the first boat house.
function outside(s, row, rnd, big) {
  const W = s.wall,
    { q } = s,
    r0 = W ? W.R + 9 : 12,
    ok = { ok: (p) => !W || !W.rings.some((r) => inside(r, p.p)) },
    round_ = (r, n, off = 0) =>
      Array.from({ length: n }, (_, k) => {
        const a = q.front + off + (k * 2 * PI) / n;
        return [V(q.p.x + Math.sin(a) * r, q.p.y + Math.cos(a) * r), q.front + (round((a - q.front) / (PI / 2)) * PI) / 2 + PI];
      });
  const far = [],
    turn = rnd() * 2 * PI;
  for (let r = r0; r < s.R - 4; r += 3) far.push(...round_(r, 18, turn + r));
  const add = (sub, from) => s.house(sub, far, from, ok);
  const F = row.fields,
    n = big ? 6 : 3;
  for (let k = 0; k < n; k++) add(F[k % F.length], 1);
  add('mill', big ? 1 : 2);
  for (let k = 0; k < (big ? 6 : 3); k++) add(F[(k + n) % F.length], 2 + (k >> (big ? 1 : 0)));
  shore(s, far, ok);
}
const water_near = (s, p, r) => {
  let n = 0;
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r && WET.has(s.ground(s.tile(V(p.x + x, p.y + y))))) n++;
  return n;
};
function shore(s, far, ok) {
  const { q, land } = s;
  s.house('fisher', far, 1, { ok: (p) => ok.ok(p) && water_near(s, p.p, 7) >= 14 });
  if (q.coast) s.house('fisher', far, 2, { ok: (p) => ok.ok(p) && water_near(s, p.p, 7) >= 14 });
  const at = q.coast && Defs.HOUSE.quay && land.quay?.(q.id);
  if (!at) return;
  const a = Math.atan2(at.water.x - at.p.x, at.water.y - at.p.y),
    list = [];
  for (let r = 0; r <= 6; r++)
    for (let k = -r; k <= r; k++) list.push([V(at.p.x - Math.sin(a) * r + Math.cos(a) * k, at.p.y - Math.cos(a) * r - Math.sin(a) * k), a]);
  s.house('quay', list, 1);
}
// Stakes and pits before the gate
function works_before(s, row, W) {
  const g = W.gates[0],
    f = V(Math.sin(g.angle), Math.cos(g.angle)),
    n = row.spikes || 2,
    wet = s.q.wet;
  for (let k = 0; k < n; k++)
    for (const e of [1, -1]) {
      const p = s.piece({
        kind: 'trap',
        sub: 'spikes',
        angle: g.angle,
        p: V(g.x + f.x * (wet ? 8 : 5.2) + f.y * e * (4 + k * 2.6), g.y + f.y * (wet ? 8 : 5.2) - f.x * e * (4 + k * 2.6)),
      });
      if (!s.free(p)) continue;
      s.take(p, 0);
      s.add(p, row.spikes ? 1 + (k >> 1) : 3 + k);
    }
}

// ---------------------------------------------------------------- villages and the old forts
// How the people of a region live: [what stands by the hall, fields, trades]
const VILLAGE = {
  frost: { homes: 'ring', fields: ['farm', 'farm', 'pasture'], trades: ['hunter', 'smokehouse'] },
  stone: { homes: 'rows', fields: ['farm', 'pasture', 'farm'], trades: ['mill', 'smithy'] },
  horse: { homes: 'spokes', fields: ['pasture', 'pasture', 'farm', 'farm'], trades: ['stable', 'dairy'] },
  star: { homes: 'grid', fields: ['farm', 'orchard', 'farm'], trades: ['well', 'mill'] },
  crown: { homes: 'lanes', fields: ['farm', 'farm', 'farm', 'orchard'], trades: ['mill', 'chapel'] },
  ember: { homes: 'ring', fields: ['orchard', 'farm', 'farm'], trades: ['bakery', 'mill'] },
  fen: { homes: 'lanes', fields: ['farm', 'hopfield', 'farm'], trades: ['smokehouse', 'hunter'] },
  sea: { homes: 'rows', fields: ['farm', 'orchard'], trades: ['smokehouse', 'mill'] },
};
// where its road comes in: 0..3 quarter turns from +y
function road_side(s, r) {
  const n = [0, 0, 0, 0];
  for (let k = 0; k < 64; k++) {
    const a = (k * PI) / 32;
    if (s.ground(s.tile(V(s.q.p.x + Math.sin(a) * r, s.q.p.y + Math.cos(a) * r))) === G.ROAD) n[round(a / (PI / 2)) % 4]++;
  }
  return n.indexOf(max(...n));
}
function village(s, rnd) {
  const { q } = s,
    v = VILLAGE[q.region],
    near = [];
  s.q = { ...q, front: (road_side(s, 8) * PI) / 2 };
  s.fx = Math.sin(s.q.front);
  s.fy = Math.cos(s.q.front);
  for (let r = 0; r <= 11; r += 1)
    for (let k = 0; k < 16; k++) {
      const a = s.q.front + (k * PI) / 8;
      near.push([V(q.p.x + Math.sin(a) * r, q.p.y + Math.cos(a) * r), s.q.front + (round((a - s.q.front) / (PI / 2)) * PI) / 2 + PI]);
    }
  const hall = s.house('hall', near);
  s.hall = !!hall;
  s.house('well', near);
  const c = s.at(0, 0),
    lane = [s.at(0, 15), c, s.at(rnd() < 0.5 ? 12 : -12, -8)],
    spots = [...shaken(HOMES[v.homes](s, 6, 16, lane), rnd), ...HOMES.ring(s, 6, 17)],
    trades = square(s, spots);
  const n = 6 + floor(rnd() * 4);
  for (let k = 0; k < n; k++) s.house('house', spots);
  for (const t of v.trades) s.house(t, trades);
  if (rnd() < 0.5) s.house('chapel', trades);
  const far = [],
    turn = rnd() * 2 * PI;
  for (let r = 14; r < 27; r += 2)
    for (let k = 0; k < 16; k++) {
      const a = turn + r + (k * PI) / 8;
      far.push([V(q.p.x + Math.sin(a) * r, q.p.y + Math.cos(a) * r), s.q.front + (round((a - s.q.front) / (PI / 2)) * PI) / 2 + PI]);
    }
  for (let k = 0; k < 4; k++) s.house(v.fields[k % v.fields.length], far);
  shore(s, far, { ok: () => true });
  // later ages: a few more streets
  for (let e = 1; e < 7; e++) for (let k = 0; k < 2; k++) s.house('house', [...spots, ...far], 1, { era: e });
  return HAND[q.region].look;
}
// Eight old forts, no two with the same line; one is an abbey. Half of what stands is rubble, and nothing is left across the road.
const box = (x, y) => [V(x, y), V(x, -y), V(-x, -y), V(-x, y)],
  many = (n, r, k = 0) => Array.from({ length: n }, (_, i) => V(Math.sin(((i + k) * 2 * PI) / n) * r, Math.cos(((i + k) * 2 * PI) / n) * r));
const RUINS = {
  frost: { line: box(8, 11), tower: ['square', 6], keep: 'hall', extra: ['chapel', 'house'] },
  stone: { line: box(9, 9), tower: ['square', 8], keep: 'square', extra: ['yard'] },
  horse: { line: many(8, 11, 0.5), tower: ['round', 4], keep: 'hall', extra: ['stable'] },
  star: { line: box(11, 8), tower: ['eight', 8], keep: 'square', extra: ['market'] },
  crown: { line: many(6, 11, 0.5), tower: ['round', 6], keep: 'round', extra: ['chapel'] },
  ember: { line: many(5, 12, 0.5), tower: ['square', 6], keep: 'square', extra: ['smithy'] },
  fen: { line: many(8, 10, 0.5), tower: ['round', 8], keep: 'round', extra: ['house', 'house'] },
  sea: { line: box(10, 10), tower: ['eight', 10], keep: 'round', extra: ['storehouse'] },
};
function ruin(s, rnd) {
  const { q } = s,
    row = RUINS[q.region],
    turn = (road_side(s, 11) * PI) / 2;
  s.q = { ...q, front: turn };
  s.fx = Math.sin(turn);
  s.fy = Math.cos(turn);
  const fall = (p, much) => {
    const x = rnd(),
      road = p.tiles().some((t) => s.ground(t) === G.ROAD),
      dead = road || x < much;
    return () => ({ dead, share: dead ? 0 : 0.15 + 0.4 * x });
  };
  const keep = s.piece({ kind: 'keep', sub: row.keep, stage: 1, p: s.at(0, 0), angle: turn });
  s.add(keep, 1, () => ({ dead: true, share: 0 }));
  s.take(keep, 1);
  const L = row.line.map((p) => s.at(p.x, p.y)),
    dry = (p) => !p.tiles().some((t) => SHUT.has(s.ground(t))),
    front = row.line.findIndex((p, i) => {
      const b = row.line[(i + 1) % row.line.length];
      return p.y > 0 && b.y > 0 && p.x * b.x <= 0;
    });
  L.forEach((a, i) => {
    const b = L[(i + 1) % L.length],
      u = unit(a, b),
      l = dist(a, b),
      mid = lerp(a, b, 0.5);
    let angle = Math.atan2(u.y, -u.x);
    if (Math.sin(angle) * (mid.x - q.p.x) + Math.cos(angle) * (mid.y - q.p.y) < 0) angle += PI;
    const run = (from, to) => {
      const m = max(1, round(dist(from, to) / Defs.WALL_LEN));
      for (let k = 0; k < m; k++) {
        const w = s.piece({
          kind: 'wall',
          mat: 'stone',
          top: 'battlements',
          h: 2.6,
          a: lerp(from, to, k / m),
          b: lerp(from, to, (k + 1) / m),
          angle,
        });
        if (!dry(w)) continue;
        s.add(w, 1, fall(w, 0.5));
        s.take(w, 1);
      }
    };
    if (i === front && l > 7) {
      const A = lerp(a, b, (l / 2 - 2) / l),
        B = lerp(a, b, (l / 2 + 2) / l),
        g = s.piece({ kind: 'gate', sub: 'plain', a: A, b: B, angle, top: 'battlements' });
      run(a, A);
      s.add(g, 1, () => ({ dead: true, share: 0 }));
      s.take(g, 1);
      run(B, b);
    } else run(a, b);
  });
  for (const p of L) {
    const t = s.piece({ kind: 'tower', shape: row.tower[0], h: row.tower[1], roof: 'open', arm: 'archers', top: 'battlements', p, angle: turn });
    if (dry(t)) s.add(t, 1, fall(t, 0.35));
    s.take(t, 1);
  }
  const spots = HOMES.grid(s, 6, 20);
  for (const k of row.extra) {
    const h = s.house(k, spots);
    if (h) s.items.at(-1).at = fall(h, 0.6);
  }
  return { ...HAND[q.region].look, timber: 'black' };
}

// ---------------------------------------------------------------- blocks of a city, from the second age on
// How many a city of a king has at full level, by age (a capital; the others have 40 in 100 of it) and what they are, first to last.
const CITY = [0, 5, 10, 18, 28, 40, 54],
  KINDS = {
    any: ['homes', 'market', 'homes', 'works', 'homes', 'green', 'homes', 'learning', 'works', 'homes'],
    star: ['homes', 'market', 'learning', 'homes', 'green', 'homes', 'works', 'homes', 'learning', 'market'],
    ember: ['works', 'homes', 'homes', 'learning', 'homes', 'works', 'market', 'homes', 'green', 'works'],
    sea: ['market', 'homes', 'homes', 'market', 'works', 'homes', 'green', 'homes', 'learning', 'homes'],
    stone: ['works', 'homes', 'homes', 'works', 'market', 'homes', 'fort', 'homes', 'green', 'learning'],
    frost: ['homes', 'homes', 'works', 'fort', 'homes', 'market', 'homes', 'green', 'works', 'homes'],
  };
const LOTS = 20; // free tiles of the 36 inside a block, or nobody builds there
function block_spots(s) {
  const { q, land } = s,
    W = s.wall,
    per = land.N / 8,
    out = [],
    x0 = floor((q.p.x + s.H) / 8),
    y0 = floor((q.p.y + s.H) / 8),
    r = ceil(s.R / 8) + 1;
  for (let j = y0 - r; j <= y0 + r; j++)
    for (let i = x0 - r; i <= x0 + r; i++) {
      if (i < 1 || j < 1 || i >= per - 1 || j >= per - 1) continue;
      const mid = V(i * 8 + 4 - s.H, j * 8 + 4 - s.H),
        d = dist(mid, q.p);
      if (d > s.R - 2 || d < W.R + 7) continue;
      const free = (t) => {
        const o = s.local(t);
        return o >= 0 && !s.busy[o];
      };
      let n = 0,
        wet = 0,
        bits = '';
      for (let y = 0; y < 8; y++) {
        let w = 0;
        for (let x = 0; x < 8; x++) {
          const t = (j * 8 + y) * s.N + i * 8 + x,
            on = free(t);
          if (on) w |= 1 << x;
          if (on && x && y && x < 7 && y < 7) n++;
          if (s.ground(t) === G.SEA) wet++;
        }
        bits += w.toString(16).padStart(2, '0');
      }
      if (n >= LOTS) out.push({ b: j * per + i, d, wet, tiles: bits });
    }
  return out.sort((a, b) => a.d - b.d || a.b - b.b);
}
function blocks_at(T, level, era) {
  const { q } = T,
    n = !era || !T.spots.length ? 0 : max(1, round(CITY[era] * (q.capital ? 1 : 0.4) * (0.5 + 0.1 * level))),
    kinds = KINDS[q.region] || KINDS.any;
  return T.spots.slice(0, n).map((x, i) => {
    const kind = q.coast && x.wet > 0 && i % 3 === 0 ? 'port' : kinds[i % kinds.length];
    return {
      b: x.b,
      kind,
      fill: i < n - 1 || n < 3 ? 1 : 0.6,
      era: i < n * 0.75 ? era : era - 1 || 1,
      makes: kind === 'works' ? 'build' : '',
      tiles: x.tiles,
    };
  });
}

// The blocks a castle town should have by now, the inner ones first: a real one of a king grows toward this list (districts.js).
export function town_plan(c, pl) {
  const q = c.land.places.get(pl.id);
  return q?.plan && c.land.earth && pl.id !== 'home' ? blocks_at(plan_of(c.land, pl.id), at_level(pl.level), era_at(c, pl)) : [];
}

// ---------------------------------------------------------------- the plan of a place, made once for each land
const plans = new WeakMap(); // earth -> Map(place + seed)
function plan_of(land, id) {
  const E = land.earth;
  let M = plans.get(E);
  if (!M) plans.set(E, (M = new Map()));
  const q = land.places.get(id),
    key = q.atlas + '/' + land.seed + '/' + (land.sea ? 1 : 0) + (id === 'home' ? 'h' : '');
  let T = M.get(key);
  if (T) return T;
  if (M.size > 600) M.clear(); // other seeds of earlier games
  const kind = q.plan && id !== 'home' ? castle : q.kind === 'village' ? village : q.kind === 'ruin' ? ruin : null;
  T = { q, items: [], look: {}, spots: [], n: E.places.findIndex((p) => p.id === q.atlas) };
  if (kind) {
    const s = new Site(land, q, q.capital ? 42 : q.plan ? 30 : 16);
    T.look = kind(s, makeRng(seed_of(q.atlas, land.seed)));
    T.items = s.items;
    T.keep_ok = s.keep_ok;
    T.spots = s.spots || [];
    T.out = s.out ?? Infinity;
    T.kept = s.items.findIndex((x) => x.p.kind === 'keep' || x.p.sub === 'hall');
  }
  M.set(key, T);
  return T;
}
const at_level = (n) => max(1, min(TOP_LEVEL, n || 1));
function pieces_at(T, id, level, era) {
  const out = [];
  let keep = -1;
  const mid = T.kept >= 0 ? T.items[T.kept].p.p : T.q.p;
  for (const x of T.items) {
    if (x.from > level || x.era > era || (x.only && x.only !== era)) continue;
    const p = x.p.copy(),
      { share = 1, dead = false, ...set } = x.at ? x.at(level, era) : {};
    Object.assign(p, set);
    p.place = id;
    if (era && p.kind !== 'trap') {
      p.keep_old = p.kind === 'keep' || (!x.era && !x.rim && dist(p.p, mid) <= HEART);
      if (x.rim && p.kind === 'wall') p.mat = 'stone';
      p.era = p.keep_old ? 1 : x.slot % 4 === 3 ? max(1, era - 1) : era;
    }
    p.fit();
    if (share < 1) {
      p.dead = dead;
      p.hp = p.hp_max * share;
    }
    p.id = -(T.n * 1000 + x.slot + 1);
    if (x.slot === T.kept) keep = out.length;
    out.push(p);
  }
  return { pieces: out, keep };
}
const era_at = (c, pl) => (pl.owner ? c.age_of(pl.owner) - 1 : max(0, c.age_of('you') - 2)); // who belongs to nobody lags one age behind you

// Pieces and blocks that would stand on what was built since (a road, a rail, somebody's house) are left out.
const laid_over = { has: (g) => SHUT.has(g) || g === G.ROAD || g === G.PAVED || g === G.HIGHWAY || g === G.BLOCK };
function still_free(land, p, on = null) {
  const base = land.earth.base;
  if (p.kind !== 'house' && p.kind !== 'trap') return true;
  for (const t of on || p.tiles()) if (land.ground[t] !== base[t] && laid_over.has(land.ground[t])) return false;
  return true;
}

const made = new WeakMap(); // land -> Map(place id -> the last answer)
// The plans of all places of a land, one a turn. They follow from the seed alone, so whoever has a land of that seed can make them ahead.
export function* plan_steps(land) {
  if (!land.earth) return;
  for (const id of land.places.keys()) {
    plan_of(land, id);
    yield;
  }
}
export function town_of(c, pl) {
  const land = c.land,
    q = pl && land.places.get(pl.id);
  if (!q) return { real: false, pieces: [], blocks: [], look: {}, keep: -1 };
  if (!land.earth || pl.town || pl.id === 'home') {
    const pieces = land.of_place(pl.id);
    return { real: true, pieces, blocks: [], look: q.look, keep: pieces.findIndex((x) => x.id === q.keep) };
  }
  const level = at_level(pl.level),
    era = era_at(c, pl),
    key = level + '/' + era + '/' + (land.sea ? 1 : 0);
  let M = made.get(land);
  if (!M) made.set(land, (M = new Map()));
  let o = M.get(pl.id);
  if (o?.key === key && o.at === land.ground_rev) return o;
  // Everything that depends on the plan is kept; when ground has changed somewhere only the tiles are asked again, and the answer stays the same thing while it says the same.
  let all = o?.key === key ? o.all : null;
  const T = plan_of(land, pl.id);
  if (!all) {
    const { pieces, keep } = pieces_at(T, pl.id, level, era),
      blocks = blocks_at(T, level, era),
      city = new Set();
    for (const x of blocks)
      for (let k = 0; k < 64; k++)
        if ((parseInt(x.tiles.slice((k >> 3) * 2, (k >> 3) * 2 + 2), 16) >> (k & 7)) & 1)
          city.add((floor(x.b / (land.N / 8)) * 8 + (k >> 3)) * land.N + (x.b % (land.N / 8)) * 8 + (k & 7));
    const grown = (p) => -p.id - T.n * 1000 - 1 >= T.out && p.tiles().some((t) => city.has(t));
    const list = blocks.length ? pieces.filter((p) => !grown(p)) : pieces;
    all = { pieces: list, on: list.map((p) => (p.kind === 'house' || p.kind === 'trap' ? p.tiles() : null)), blocks, k: pieces[keep] };
  }
  const left = all.pieces.filter((p, i) => still_free(land, p, all.on[i]));
  if (o?.all === all && o.pieces.length === left.length && o.pieces.every((p, i) => p === left[i])) {
    o.at = land.ground_rev;
    return o;
  }
  o = {
    key,
    at: land.ground_rev,
    all,
    real: false,
    pieces: left,
    blocks: all.blocks,
    look: { ...q.look, ...T.look },
    keep: all.k ? left.indexOf(all.k) : -1,
  };
  M.set(pl.id, o);
  return o;
}

// ---------------------------------------------------------------- real
// The land's own way looks up the tile of every tree on the map; here only those near the place are asked.
function clear_trees(land, pieces) {
  if (!pieces.length) return;
  const on = new Set();
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const p of pieces) {
    for (const t of p.tiles()) on.add(t);
    const r = (p.w + p.d) / 2 + 1;
    x0 = min(x0, p.p.x - r);
    x1 = max(x1, p.p.x + r);
    y0 = min(y0, p.p.y - r);
    y1 = max(y1, p.p.y + r);
  }
  const left = land.trees.filter((q) => q.x < x0 || q.x > x1 || q.y < y0 || q.y > y1 || !on.has(land.tile(q)));
  if (left.length === land.trees.length) return;
  land.trees = left;
  land.ground_rev++;
  land.tree_rev++;
}
function put_down(c, q, pieces) {
  const land = c.land,
    gone = [];
  // what somebody has built here before stays; of the plan only that is left out which would stand in it
  const there = land.of_place(q.id),
    fit = there.length ? pieces.filter((p) => !there.some((o) => !o.dead && p.kind === 'house' && p.hits(o))) : pieces,
    add = fit.map((p) => {
      const n = p.copy();
      n.id = land._next++;
      n.born = q.sieges || 0;
      return n;
    });
  land._swap(gone, add);
  clear_trees(land, add);
  return add;
}
// The blocks of the city follow a few at a time (district_step); now: all of them at once, for a storm or a bomb.
export function town_real(c, pl, now = false) {
  const land = c?.land,
    q = pl && land?.places.get(pl.id);
  if (now && pl.to_lay) lay_town(c, pl, Infinity);
  if (!q || pl.town) return false;
  if (!land.earth) return false; // in the old valley everything stands from the start
  if (pl.id === 'home') {
    pl.town = 1; // so do your own first huts
    return false;
  }
  const o = town_of(c, pl);
  pl.town = 1;
  (c.towns ||= []).push(pl.id);
  land.open_town(pl.id);
  const add = put_down(c, q, o.pieces);
  if (o.keep >= 0)
    q.keep =
      add[o.pieces.length === add.length ? o.keep : add.findIndex((p) => dist(p.p, o.pieces[o.keep].p) < 0.01 && p.kind === o.pieces[o.keep].kind)]
        ?.id || 0;
  q.look = { ...o.look };
  q.level = at_level(pl.level);
  if (o.blocks.length && Array.isArray(c.districts)) {
    pl.to_lay = o.blocks.map((x) => ({ ...x }));
    if (now) lay_town(c, pl, Infinity);
  }
  land._touch(false);
  c._stands?.delete(pl.id);
  made.get(land)?.delete(pl.id);
  return true;
}
// Its lord has made it stronger: the walls grow where they stand, new towers and houses come where there is room.
export function town_level(c, pl) {
  const land = c?.land,
    q = pl && land?.places.get(pl.id);
  if (!q || !land.earth || !pl.town || pl.id === 'home' || !q.plan) return;
  const T = plan_of(land, pl.id),
    era = era_at(c, pl),
    was = at_level(q.level),
    now = at_level(pl.level);
  if (now <= was) return;
  const old = new Map(pieces_at(T, pl.id, was, era).pieces.map((p) => [p.id, p])),
    there = land.of_place(pl.id),
    swap = [],
    add = [];
  for (const p of pieces_at(T, pl.id, now, era).pieces) {
    const o = old.get(p.id);
    if (o) {
      if (o.sig() === p.sig()) continue;
      const x = there.find((e) => e.kind === p.kind && !e.dead && dist(e.p, p.p) < 0.3);
      if (!x) continue;
      const n = x.copy();
      if (p.h > n.h) n.h = p.h;
      if (p.kind === 'keep') n.stage = max(n.stage, p.stage);
      if (p.kind === 'gate' && n.sub === 'plain') n.sub = p.sub;
      if (p.kind === 'tower' && n.shape === p.shape && n.arm === 'archers') n.arm = p.arm;
      if (p.kind === 'wall' && n.top === 'plain') n.top = p.top;
      swap.push([x, n.fit()]);
    } else if (still_free(land, p) && !there.some((e) => !e.dead && (p.kind !== 'tower' || e.kind !== 'wall') && p.hits(e))) add.push(p);
  }
  land._swap(
    swap.map((x) => x[0]),
    swap.map((x) => x[1]),
  );
  put_down(c, q, add);
  q.level = now;
  land._touch(false);
  c._stands?.delete(pl.id);
}
// For sums about its walls: a land that holds nothing but this place.
export function town_land(c, pl) {
  if (!c.land.earth || pl.town || pl.id === 'home') return c.land;
  return { pieces: new Map(town_of(c, pl).pieces.map((p) => [p.id, p])) };
}
// After a load the walls that are real take the drawn line off the ground again.
export const lay_towns = (c) => (c.towns || []).forEach((id) => c.land.open_town(id));

// ---------------------------------------------------------------- your first village
const PALE = 18, // half the width of the first palisade
  GAP = 12; // tiles the raiders burnt
// A gate wherever a road comes in. Twelve tiles are open toward the thief (or toward `side`), on a side that has no road.
// Whoever has built walls there already keeps them: then nothing is laid and the answer is null.
export function start_huts(c, side = null) {
  const land = c?.land,
    q = land?.places.get('home');
  if (!q || land.of_place('home').some((p) => p.kind === 'wall')) return null;
  const thief = side || place(c, KINGDOMS[c.me]?.near[0])?.p,
    front = q.front || 0,
    aim = thief ? Math.atan2(thief.x - q.p.x, thief.y - q.p.y) : front + PI / 2,
    dir = (a, r, e) => V(q.p.x + Math.sin(a) * r + Math.cos(a) * e, q.p.y + Math.cos(a) * r - Math.sin(a) * e),
    cut = PALE * 0.45, // corners cut off: eight sides
    sides = [0, 1, 2, 3].map((k) => {
      const a = front + (k * PI) / 2;
      let e = null; // where a road crosses this side
      for (let x = -cut + 2; x <= cut - 2 && e === null; x += 0.5) if (land.ground[land.tile(dir(a, PALE, x))] === G.ROAD) e = min(cut - 3, x + 1);
      return { a, gate: k ? e : e || 0 };
    }),
    // the side that looks most toward him, of those without a road; with a road on every side the gap is where the road is
    open = [...sides].sort((x, y) => (x.gate !== null) - (y.gate !== null) || Math.cos(y.a - aim) - Math.cos(x.a - aim))[0];
  const piece = (set) => Object.assign(new Piece(), { n: land.N, place: 'home', ...set }).fit(),
    run = (a, b, angle) => {
      const m = max(1, round(dist(a, b) / Defs.WALL_LEN));
      return Array.from({ length: m }, (_, k) =>
        piece({ kind: 'wall', mat: 'wood', top: 'plain', h: 1.8, a: lerp(a, b, k / m), b: lerp(a, b, (k + 1) / m), angle }),
      );
    };
  const list = [];
  let gap = null;
  for (const x of sides) {
    const half = x === open ? GAP / 2 : x.gate !== null ? GATE_W / 2 : 0,
      mid = x === open ? 0 : x.gate || 0,
      L = dir(x.a, PALE, -cut),
      R = dir(x.a, PALE, cut);
    if (half) {
      const A = dir(x.a, PALE, mid - half),
        B = dir(x.a, PALE, mid + half);
      list.push(...run(L, A, x.a), ...run(B, R, x.a));
      if (x === open) gap = { a: A, b: B, angle: x.a };
      else list.push(piece({ kind: 'gate', sub: 'plain', a: A, b: B, angle: x.a, top: 'battlements' }));
    } else list.push(...run(L, R, x.a));
    list.push(...run(R, dir(x.a + PI / 2, PALE, -cut), x.a + PI / 4));
  }
  const others = land.of_place('home').filter((p) => !p.dead && p.kind === 'house' && !Defs.HOUSE[p.sub].flat),
    ok = list.filter((p) => !others.some((o) => p.hits(o)) && !p.tiles().some((t) => SHUT.has(land.ground[t])));
  for (const p of ok) p.id = land._next++;
  land._swap([], ok);
  clear_trees(land, ok);
  land._touch(false);
  c._stands?.delete('home');
  return gap;
}
