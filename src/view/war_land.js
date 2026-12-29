// War on the land, as March and Orders show it: men who lie in a wood, small carts that carry bread to an army, a road that is cut, a camp that burns, prisoners on their way home.
// class WarLand: new WarLand(march) · lie(army state, army) · draw(campaign, dt, eye, h, inView) from March.draw · marks(campaign, Flat, march, chosen army id) from Orders.land
import { eyeAt, ownerLook } from './fx.js';
import { rank_of } from '../sim/war.js';
import { seat } from '../sim/seat.js';
const PI = Math.PI,
  clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  frac = (x) => x - Math.floor(x),
  hash = (a, b = 0) => frac(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453),
  turn = (a, b) => {
    const d = b - a;
    return d - Math.round(d / (2 * PI)) * 2 * PI;
  };
export const MOUNTED = (k) => k === 'knight' || k === 'rider' || k.startsWith('hero');
// an enemy in a wood is not there until somebody of yours has seen him
export const unseen = (a) => !!a.hid && a.owner !== 'you' && !a.seen;
// the studs on the banner of an army: the rank most of its men have reached
export function army_rank(a) {
  let n = 0,
    s = 0;
  for (const k in a.units || {})
    if (a.units[k] > 0) {
      n += a.units[k];
      s += a.units[k] * rank_of(a, k);
    }
  return n ? Math.floor(s / n + 0.35) : 0;
}
export class WarLand {
  constructor(march) {
    this.m = march;
    this.clear();
  }
  clear() {
    this.carts = new Map();
    this.trains = [];
    this.rep = null;
    this.raid = new Map();
  }
  // each man goes to a trunk near by and keeps behind it, two or three to a tree
  lie(s, a) {
    const M = this.m,
      w = M.c.land,
      T = w.trees
        .filter((t) => t.s > 0.4 && Math.abs(t.x - s.x) < 11 && Math.abs(t.y - s.y) < 11)
        .map((t) => ({ t, d: far(t, s) }))
        .sort((x, y) => x.d - y.d)
        .slice(0, Math.max(4, Math.ceil(s.men.length / 2.2))),
      taken = [];
    s.men.forEach((m, i) => {
      const t = T.length ? T[i % T.length].t : s;
      let q = null;
      for (let k = 0; k < 12 && !q; k++) {
        const g = hash(i, s.id) * 6.28 + k * 0.9,
          r = 0.62 + 0.16 * ((i / Math.max(1, T.length)) | 0) + k * 0.05,
          x = t.x + Math.sin(g) * r,
          y = t.y + Math.cos(g) * r;
        if (M.dry(x, y) && !taken.some((o) => (o.x - x) ** 2 + (o.y - y) ** 2 < 0.17)) q = { x, y };
      }
      q ||= { x: s.x + (hash(i, 1) - 0.5) * 5, y: s.y + (hash(i, 2) - 0.5) * 5 };
      taken.push(q);
      m.x = q.x;
      m.y = q.y;
      m.f = Math.atan2(q.x - s.x, q.y - s.y) + (hash(i, 4) - 0.5);
      m.sit = hash(i, 3) < 0.66 ? 1 : 0;
      m.dis = true;
    });
  }
  // the way of the bread as points, from the place that gives it to the army
  static way(L) {
    if (L.way?.src === L.pts) return L.way;
    const P = [];
    let len = 0;
    for (let i = 0; i + 1 < L.pts.length; i += 2) {
      const p = { x: L.pts[i], y: L.pts[i + 1], s: 0 };
      if (P.length) len += far(P.at(-1), p);
      p.s = len;
      P.push(p);
    }
    const w = { src: L.pts, P, len };
    Object.defineProperty(L, 'way', { value: w, enumerable: false, configurable: true, writable: true });
    return w;
  }
  static at(W, s, o) {
    const P = W.P;
    let i = 1;
    while (i < P.length - 1 && P[i].s < s) i++;
    const a = P[i - 1],
      b = P[i],
      t = clamp((s - a.s) / Math.max(0.01, b.s - a.s), 0, 1);
    o.x = a.x + (b.x - a.x) * t;
    o.y = a.y + (b.y - a.y) * t;
    o.a = Math.atan2(b.x - a.x, b.y - a.y);
    return o;
  }
  // where on that way the enemy stands
  static cut(c, L) {
    const b = c.armies.get(L.cut);
    if (!b) return null;
    let best = null,
      bd = 1e9;
    for (const p of WarLand.way(L).P) {
      const d = far(p, b.p);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }
  draw(c, dt, e, h, inView) {
    const M = this.m,
      S = M.s,
      K = M.crowd,
      seen = new Set(),
      O = { x: 0, y: 0, a: 0 };
    // carts with bread: out with sacks, back empty. They come from the clock of the campaign, so they do not run while it stands still
    for (const a of c.armies.values()) {
      const L = a.line;
      if (!L || L.cut || a.fight || L.len < 24 || !(L.pts?.length > 3) || (a.owner !== 'you' && !a.seen)) continue;
      const W = WarLand.way(L),
        n = clamp(Math.round(L.len / 55), 1, 3),
        end = W.len - 7,
        tour = 2 * end;
      if (end < 8) continue;
      for (let k = 0; k < n; k++) {
        const s0 = (c.t * 1.9 + (k * tour) / n + a.id * 13) % tour,
          back = s0 > end,
          id = a.id * 8 + k;
        WarLand.at(W, back ? tour - s0 : s0, O);
        if (a.owner !== 'you' && far(O, a.p) > 45) continue;
        const sd = back ? -0.55 : 0.55;
        O.x += Math.cos(O.a) * sd;
        O.y -= Math.sin(O.a) * sd;
        if (back) O.a += PI;
        seen.add(id);
        let q = this.carts.get(id);
        if (!q) this.carts.set(id, (q = { x: O.x, y: O.y, a: O.a, roll: 0, ph: 0, v: 0, man: -1 }));
        if (far(O, q) > 9) {
          q.x = O.x;
          q.y = O.y;
          q.a = O.a;
        }
        const X = q.x,
          Y = q.y,
          f = 1 - Math.exp(-dt * 2.5);
        q.x += (O.x - q.x) * f;
        q.y += (O.y - q.y) * f;
        const mv = Math.hypot(q.x - X, q.y - Y);
        if (dt > 0) q.v += (Math.min(mv / dt, 3) - q.v) * Math.min(1, dt * 4);
        if (mv > 0.002) {
          q.a += turn(q.a, Math.atan2(q.x - X, q.y - Y)) * Math.min(1, dt * 3);
          q.roll += mv / 0.27;
          q.ph += mv * 5.4;
        }
        const x = q.x,
          y = q.y,
          z = h(x, y),
          D2 = (x - e.x) ** 2 + (z - e.y) ** 2 + (y - e.z) ** 2;
        if (D2 > 120 * 120 || !inView(x, y, 4)) {
          if (q.man >= 0) {
            K.drop(q.man);
            q.man = -1;
          }
          continue;
        }
        const sn = Math.sin(q.a),
          cs = Math.cos(q.a),
          pit = -Math.atan2(h(x + sn, y + cs) - h(x - sn, y - cs), 2),
          G = 0.76;
        S.cart.at(x, z, y, pit, q.a, 0, G, 0, 0.5, 0);
        for (const u of [-1, 1])
          S.wheel.at(x + cs * u * 0.46, h(x + cs * u * 0.46, y - sn * u * 0.46) + 0.27, y - sn * u * 0.46, q.roll, q.a, 0, G, 0, 0.5, 0);
        if (!back) S.food.at(x, z, y, pit, q.a, 0, G, 0, 0.5, 0);
        const hx = x + sn * 1.38,
          hy = y + cs * 1.38;
        M.herd.put('horse', hx, h(hx, hy), hy, q.a, 0.8, hash(id, 7), q.ph, clamp(q.v * 1.6, 0, 1), { wear: 2 }, D2);
        if (q.man < 0) {
          q.man = K.take('man', x, z, y, q.a);
          if (q.man >= 0) {
            K.who[q.man] = K.look(a.owner, c.land);
            K.group[q.man] = 0;
          }
        }
        if (q.man >= 0) {
          const j = q.man,
            mx = x + sn * 1.2 + cs * 0.62,
            my = y + cs * 1.2 - sn * 0.62;
          K.face[j] = q.a;
          K.act[j] = q.v > 0.15 ? 1 : 0;
          K.set(j, mx, h(mx, my), my, sn * q.v, cs * q.v);
        }
      }
    }
    for (const [id, q] of this.carts)
      if (!seen.has(id)) {
        if (q.man >= 0) K.drop(q.man);
        this.carts.delete(id);
      }
    // new reports: a camp was burnt, or men were taken
    for (const f of c.fights || []) if (f.raid) this.raid.set(f.id, f);
    const R = c.reports || [],
      last = R.at(-1);
    if (this.rep === null) this.rep = last?.id || 0;
    for (const r of R) {
      if (r.id <= this.rep) continue;
      this.rep = r.id;
      if (r.kind === 'raid' && r.p)
        for (let i = 0; i < 5; i++) {
          const g = i * 2.4 + r.id,
            d = i ? 2.2 + hash(i, r.id) * 2.6 : 0;
          M.burn({ x: r.p.x + Math.sin(g) * d, y: r.p.y + Math.cos(g) * d }, 1.1 + hash(i, 3) * 0.7, 26 + hash(i, 5) * 16);
        }
      if (r.won && r.p) this.lead(c, r);
    }
    // the prisoners: two by two, slowly, a guard before and behind
    this.trains = this.trains.filter((t) => {
      t.s += dt * 1.5;
      const gone = t.s > t.W.len + t.n * 0.6 || !c.prisoners?.some((p) => p.lord === t.lord);
      if (gone) {
        for (const j of t.men) K.drop(j);
        return false;
      }
      t.men.forEach((j, i) => {
        const g = i < 2 ? 0 : 1,
          row = i === 0 ? 0 : i === 1 ? t.rows + 1.2 : 1.1 + ((i - 2) >> 1),
          s = t.s - row * 0.85;
        const side = i < 2 ? 0 : ((i & 1) - 0.5) * 0.62;
        WarLand.at(t.W, clamp(s, 0, t.W.len), O);
        const x = O.x + Math.cos(O.a) * side,
          y = O.y - Math.sin(O.a) * side,
          on = s > 0 && s < t.W.len;
        K.act[j] = on ? 1 : 11;
        K.face[j] = O.a;
        K.pose[j] = 0;
        K.set(j, x, h(x, y), y, Math.sin(O.a) * 1.5, Math.cos(O.a) * 1.5);
      });
      return true;
    });
  }
  lead(c, r) {
    let n = 0;
    for (const k in r.taken || {}) n += r.taken[k];
    const home = seat(c);
    if (!n || !home || !c.lords?.has(r.foe) || this.trains.length > 2) return;
    const g = c.gate_of(home),
      path = c.way(r.p, g, 'you'),
      P = [{ x: r.p.x, y: r.p.y, s: 0 }];
    let len = 0;
    for (const q of path) {
      const d = far(P.at(-1), q);
      if (d < 0.1) continue;
      len += d;
      P.push({ x: q.x, y: q.y, s: len });
    }
    if (P.length < 2) return;
    const K = this.m.crowd,
      h = c.land.height(r.p),
      men = [],
      m = Math.min(10, n),
      me = K.look('you', c.land),
      them = K.look(r.foe, c.land);
    for (let i = 0; i < m + 2; i++) {
      const j = K.take(i < 2 ? 'spear' : 'man', r.p.x, h, r.p.y, 0);
      if (j < 0) break;
      K.who[j] = i < 2 ? me : them;
      K.group[j] = 0;
      K.act[j] = 11;
      men.push(j);
    }
    this.trains.push({ W: { P, len }, s: 0, n: m, rows: Math.ceil(m / 2), men, lord: r.foe });
  }
  // ---- on the ground: an ambush of yours, the round of a patrol, what is guarded, the way of the bread and where it is cut
  static marks(c, F, march, id, col) {
    const w = c.land,
      e = eyeAt(),
      h = (x, y) => Math.max(w.height({ x, y }), -0.1),
      big = (x, y) => clamp(Math.hypot(x - e.x, h(x, y) - e.y, y - e.z) / 50, 1, 4),
      dot = (p, s, k, kind, al = 0.9, yaw = 0, wide = 1, seed = 0) => F.put(p.x, h(p.x, p.y), p.y, s, ...k, al, kind, seed, yaw, wide),
      RED = [1, 0.09, 0.03],
      LEAF = [0.5, 0.86, 0.34],
      BREAD = [0.95, 0.78, 0.4];
    const dash = (A, B, k, al, gap = 2.4, kind = 4) => {
      const l = far(A, B),
        yaw = Math.atan2(B.x - A.x, B.y - A.y);
      if (l < 0.5) return;
      const g = gap * big(A.x, A.y),
        n = Math.min(160, Math.max(1, Math.round(l / g)));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        dot(
          { x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t },
          (l / n) * 0.3,
          k,
          kind,
          al,
          yaw,
          0.34 * Math.min(1, (2.4 / (l / n)) * big(A.x, A.y)),
          i,
        );
      }
    };
    for (const a of c.armies.values()) {
      if (a.owner !== 'you' || a.fight) continue;
      const s = march.arms.get(a.id) || a.p,
        on = a.id === id,
        L = a.line,
        o = a.order || {};
      if (o.do === 'ambush') {
        const k = big(s.x, s.y);
        dot(s, (a.hid ? 1.2 : 1.0) * k * (on ? 1.15 : 1), LEAF, 0, a.hid ? 0.75 : 0.45);
        if (on)
          for (let i = 0; i < 14; i++) {
            const g = (i / 14) * 6.28318;
            dot({ x: s.x + Math.sin(g) * 9, y: s.y + Math.cos(g) * 9 }, 0.42 * k, LEAF, 4, 0.7, g + PI / 2, 0.34);
          }
      } // nine tiles: so near an enemy must come
      if (on && o.do === 'patrol' && o.pts) {
        const P = o.pts;
        const n = P.length;
        for (let i = 0; i < n; i++) {
          if ((i + 1) % n === o.i) dash(P[i], a.path?.length ? s : P[o.i], col, 0.42);
          else if (n > 2) dash(P[i], P[(i + 1) % n], col, 0.42);
          dot(P[i], (i === o.i ? 1.0 : 0.7) * big(P[i].x, P[i].y), col, i === o.i ? 2 : 0, 0.9);
        }
      }
      if (on && o.do === 'guard') {
        const g = o.to ? march.arms.get(o.to) || c.armies.get(o.to)?.p : c.places.get(o.place),
          p = g?.p || g;
        if (p) {
          const r = g.p ? (g.rim || g.r || 10) + 3 : 4,
            n = Math.round(clamp(r * 2.2, 16, 90));
          for (let i = 0; i < n; i++) {
            const q = (i / n) * 6.28318;
            dot({ x: p.x + Math.sin(q) * r, y: p.y + Math.cos(q) * r }, (r * 2) / n, col, 4, 0.7, q + PI / 2, 0.26);
          }
        }
      }
      if (on && a.back) {
        const k = big(a.back.x, a.back.y);
        dash(s, a.back, LEAF, 0.35);
        dot(a.back, 0.9 * k, LEAF, 0, 0.9);
      }
      if (L && L.pts?.length > 3 && (L.cut || on)) {
        const W = WarLand.way(L),
          x = L.cut ? WarLand.cut(c, L) : null;
        if (on)
          for (let i = 1; i < W.P.length; i++) {
            const lost = x && W.P[i].s > x.s;
            dash(W.P[i - 1], W.P[i], lost ? RED : BREAD, lost ? 0.75 : 0.55, 2.0);
          }
        if (x) {
          const k = big(x.x, x.y);
          dot(x, 1.9 * k, RED, 5, 0.95);
          dot(x, 2.5 * k, RED, 0, 0.55);
        }
      }
    }
  }
}
