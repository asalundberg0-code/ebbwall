// Builders at work on whatever is being improved: men who fetch stones from the heap, climb the ladder, hammer on the scaffold and kneel at the foot, and a crane that swings up the load.
// class Crew: new Crew(rites) · draw(campaign, dt, focus, dist) before rites.draw: his men are among those the rites draw, so they cost no draw of their own
// crane(S, m, t): puts the moving parts of one crane into the KitSet S. m = an entry of stage.sails with {crane:1}
// siteGeo(q): where the scaffold of a piece stands, the same sums as site() in levels_fort.js. All of it only looks; the rules know nothing of it.
import * as THREE from 'three';
import { U } from './gl.js';
import { G, ST, TI, X, IR, b, slot } from './kit.js';
import { rod } from './models.js';
import { tint } from './fx.js';
import { tall } from './levels.js';
import { FIELD } from './food.js';
import { look_level } from '../sim/upgrade.js';
const PI = Math.PI,
  H = PI / 2,
  clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  WOOD = '#b98a55|1';
const pole = (p, q, w, c = WOOD) => slot(rod(p, q, w, c, 5), 0);
Object.assign(G, {
  // the mast is one high, the arm points along +z from the top of the mast, the rope hangs one long
  t_mast: () => [pole([0, 0, 0], [0, 1, 0], 0.15, '#8f6a42|1')],
  t_mfoot: () => [
    ...[0, 1, 2, 3].flatMap((i) => {
      const a = i * H + PI / 4,
        s = Math.sin(a),
        c = Math.cos(a);
      return [pole([s * 0.75, 0, c * 0.75], [0, 1.5, 0], 0.09)];
    }),
    TI(new THREE.CylinderGeometry(0.52, 0.52, 0.34, 14), 1.5, [0, 0.62, 0.42], [0, 0, H]),
    X(new THREE.CylinderGeometry(0.4, 0.4, 0.36, 14), '#3a2c1c|0', [0, 0.62, 0.42], [0, 0, H]),
    pole([-0.42, 0.62, 0.42], [0.42, 0.62, 0.42], 0.07),
  ],
  t_arm: () => [
    pole([0, 0, -0.75], [0, 0.75, 2.5], 0.13, '#a97a48|1'),
    pole([0, 0.85, 0], [0, 0.7, 2.45], 0.035, '#d8c49a|6'),
    pole([0, 0.85, 0], [0, 0.02, -0.75], 0.035, '#d8c49a|6'),
    pole([0, -0.1, 0], [0, 0.9, 0], 0.12, '#8f6a42|1'),
    b(ST, 0.4, 0.36, 0.36, 1, 0, -0.38, -0.78),
    X(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 9), IR, [0, 0.7, 2.5], [0, 0, H]),
  ],
  t_rope: () => [X(new THREE.BoxGeometry(0.03, 1, 0.03), '#d8c49a|6', [0, -0.5, 0])],
  t_load: () => [
    ST(new THREE.BoxGeometry(0.52, 0.3, 0.4), 1.35, [0, -0.3, 0]),
    ST(new THREE.BoxGeometry(0.3, 0.22, 0.36), 1.15, [0.05, -0.04, 0]),
    pole([-0.27, -0.1, 0], [0, 0.32, 0], 0.025, '#d8c49a|6'),
    pole([0.27, -0.1, 0], [0, 0.32, 0], 0.025, '#d8c49a|6'),
  ],
  // the frame of the new roof, one long and wide, for the last third of the work
  t_rafter: () => [
    pole([0, 0, 0.5], [0, 0.55, 0], 0.09, '#c79a63|1'),
    pole([0, 0, -0.5], [0, 0.55, 0], 0.09, '#c79a63|1'),
    pole([0, 0.22, 0.3], [0, 0.22, -0.3], 0.07, '#c79a63|1'),
  ],
  t_ridge: () => [X(new THREE.BoxGeometry(1, 0.1, 0.1), '#c79a63|1', [0, 0, 0])],
});
export function siteGeo(q) {
  const field = q.kind === 'house' && FIELD.has(q.sub),
    f = Math.floor(look_level(q).building * 8.999) / 8;
  let w = q.w,
    d = q.d,
    x0 = 0,
    z0 = 0,
    h = q.h + 0.8;
  if (field) {
    x0 = -q.w / 2 + 1.9;
    z0 = -q.d / 2 + 1.35;
    w = 3.2;
    d = 2.1;
    h = 2.8;
  }
  if (q.kind === 'house') {
    const t = Object.assign(Object.create(q), { level: (q.level || 1) + 1, path: q.job?.[0] || q.path });
    h = field ? 2.9 : Math.max(h, tall(t) * 0.86);
  }
  if (q.kind === 'tower') {
    w = d = q.w + 0.5;
    h = q.h + 1.2;
  }
  if (q.kind === 'gate') h = q.h + 1.2;
  if (q.kind === 'wall') h = q.h + 0.9;
  const L = Math.max(1, Math.round(h / 1.25)),
    up = Math.min(L, 1 + Math.floor(f * L * 1.15)),
    top = (up - 1) * 1.25 + 1.22,
    wall = q.kind === 'wall',
    off = wall ? 0.95 : d / 2 + (q.kind === 'gate' ? 0.32 : 0.12);
  return {
    x0,
    z0,
    w,
    d,
    h,
    f,
    top,
    off: wall ? off : z0 + off,
    field,
    lx: wall ? w * 0.36 : x0 + w * 0.3,
    lz: wall ? 1.5 : z0 + d / 2 + (q.kind === 'gate' ? 0.92 : 0.72),
    lh: 2.7 * Math.min(wall ? 1.5 : 2.2, Math.max(0.5, top / 2.7)),
    hx: wall ? -w * 0.25 : x0 + w / 2 - 0.55,
    hz: wall ? -1.25 : z0 + d / 2 + 0.75,
  };
}
// what a crane needs, called from site(): the parts that stand, and the entry for those that move
export function craneAt(q, A, sails, f) {
  if (f < 0 || !sails || q.kind === 'wall') return;
  const g = siteGeo(q);
  if (g.field) return;
  const x = g.x0 - g.w / 2 - 0.75,
    z = g.z0 + g.d / 2 + 0.35,
    t = g.h + 1.0;
  A('t_mfoot', x, 0, z, -H, 1, 1, 1, { d: 0 });
  A('t_mast', x, 0, z, 0, 1, t, 1, { d: 0, top: g.h });
  sails.push({ crane: 1, lx: x, lz: z, h: t, len: Math.max(0.8, Math.min(1.5, g.w / 2.9)), drop: g.top, id: q.id });
}
export function crane(S, m, t) {
  const u = (t * 0.075 + ((m.id * 0.37) % 1)) % 1,
    up = ss(0.1, 0.38, u) * (1 - ss(0.62, 0.72, u) * 0.9),
    turn = ss(0.34, 0.52, u) * (1 - ss(0.76, 0.94, u)),
    full = u > 0.08 && u < 0.66,
    a = m.a + 0.35 + turn * 1.55,
    h = m.y + m.h,
    k = m.len,
    X = m.x + Math.sin(a) * 2.5 * k,
    Z = m.z + Math.cos(a) * 2.5 * k,
    Y = h + 0.7 * k,
    low = Y - m.y - 0.5,
    high = Math.max(0.5, Y - m.y - m.drop - 1.0),
    lay = u > 0.52 && u < 0.72 ? ss(0.52, 0.62, u) * (1 - ss(0.66, 0.72, u)) * 0.45 : 0,
    r = low + (high - low) * up + lay,
    st = m.st,
    row = (kk, x, y, z, sx, sy, sz) =>
      S.add(kk, [x, y, z, a, sx, sy, sz, 0, st.stone, st.timber, st.roof, 0, m.p[0], m.p[1], m.y0, m.top, 0, 0.5, st.c1, st.c2]);
  row('t_arm', m.x, h, m.z, k, k, k);
  row('t_rope', X, Y, Z, 1, Math.max(0.3, r - 0.3), 1);
  if (full) row('t_load', X, Y - r, Z, 1, 1, 1);
}

const TONES = ['#c9b488', '#8c6a42', '#a5583a', '#7f8a5a', '#b7a27a', '#6f7f8c'].map((c) => tint(c)),
  MAX = 3;
export class Crew {
  constructor(rites) {
    this.R = rites;
    this.on = new Map();
    this.t = 0;
  }
  clear() {
    this.on.clear();
    this.c = null;
  }
  drop(w) {
    for (const m of w.men) this.R.K.drop(m.i);
  }
  // one man: j picks his work, u is his own clock
  step(K, g, q, m, dt, W) {
    const j = m.j,
      i = m.i,
      t = this.t + m.o,
      a = q.angle || 0,
      s = Math.sin(a),
      c = Math.cos(a);
    let x,
      z,
      y = 0,
      face = 0,
      pose = 0,
      item = 0,
      act = 0;
    const walk = (ax, az, bx, bz, k) => {
        x = ax + (bx - ax) * k;
        z = az + (bz - az) * k;
        face = Math.atan2(bx - ax, bz - az);
        act = 1;
      },
      out = q.kind === 'wall' ? 1.32 : g.off + 0.62,
      deck = q.kind === 'wall' ? 1.25 : g.off + 0.28;
    if (j === 0) {
      const P = [g.hx, g.hz + 0.55],
        Q = [g.lx - 0.2, g.lz + 0.75],
        D = Math.hypot(P[0] - Q[0], P[1] - Q[1]),
        T = D / 0.95,
        u = t % (2 * T + 3.2);
      if (q.kind === 'wall') {
        P[1] = 1.9;
        P[0] = -g.w * 0.42;
      }
      if (u < 1.6) {
        x = P[0];
        z = P[1];
        pose = 13;
        face = PI;
      } else if (u < 1.6 + T) {
        walk(P[0], P[1], Q[0], Q[1], (u - 1.6) / T);
        pose = 6;
        item = 5;
      } else if (u < 3.2 + T) {
        x = Q[0];
        z = Q[1];
        face = PI;
        pose = 6;
        item = 5;
      } else walk(Q[0], Q[1], P[0], P[1], (u - 3.2 - T) / T);
    } else if (j === 1 || j === 4) {
      const C = g.lh / 0.85,
        wx = j === 1 ? g.x0 - g.w * 0.24 : g.x0 + g.w * 0.02,
        D = Math.abs(g.lx - wx) / 0.8 + 0.01,
        u = t % (2 * C + 2 * D + 13);
      if (u < C || u >= 2 * C + 2 * D + 13 - 0.001) {
        const k = u / C;
        x = g.lx;
        y = k * g.top;
        z = g.lz + 0.62 * (1 - k);
        pose = 12;
        face = PI;
        act = 0;
        m.climb = 1;
      } else if (u < C + D) {
        walk(g.lx, deck, wx, deck, (u - C) / D);
        y = g.top;
      } else if (u < C + D + 12) {
        x = wx;
        z = deck;
        y = g.top;
        face = PI;
        pose = 2;
        item = 2;
      } else if (u < C + 2 * D + 12) {
        walk(wx, deck, g.lx, deck, (u - C - D - 12) / D);
        y = g.top;
      } else {
        const k = 1 - (u - C - 2 * D - 12) / (C + 1);
        x = g.lx;
        y = clamp(k, 0, 1) * g.top;
        z = g.lz + 0.62 * (1 - clamp(k, 0, 1));
        pose = 12;
        face = PI;
      }
    } else if (j === 2) {
      const u = (t / 17) % 1;
      x = (q.kind === 'wall' ? -g.w * 0.05 : g.x0 - g.w * 0.05) + (u < 0.5 ? 0 : -0.7);
      z = out + 0.05;
      face = PI;
      pose = u < 0.5 ? 2 : 13;
      item = u < 0.5 ? 2 : 0;
    } else {
      x = q.kind === 'wall' ? g.w * 0.1 : g.x0 + g.w / 2 + 0.75;
      z = out + 0.95;
      pose = 4;
      face = PI + 0.5 + 0.4 * Math.sin(t * 0.2);
    }
    const X = q.p.x + c * x + s * z,
      Z = q.p.y - s * x + c * z,
      vx = dt > 0 && act ? clamp((X - m.x) / dt, -1.4, 1.4) : 0,
      vy = dt > 0 && act ? clamp((Z - m.z) / dt, -1.4, 1.4) : 0;
    m.x = X;
    m.z = Z;
    K.act[i] = act;
    K.pose[i] = pose;
    K.item[i] = item;
    K.face[i] = a + face;
    K.set(i, X, W.height({ x: X, y: Z }) * (y > 0.3 ? 0 : 1) + (y > 0.3 ? W.height(q.p) + y : y), Z, vx, vy);
  }
  draw(c, dt, f, dist) {
    const R = this.R,
      K = R.K,
      B = c._builders;
    if (this.c !== c || this.W !== c.land || R.c !== c) {
      if (R.c !== c) return;
      this.on.clear();
      this.c = c;
      this.W = c.land;
    }
    if (!B?.size && !this.on.size) return;
    dt = Math.min(dt, 0.35);
    this.t += dt;
    const rest = U.uNight.value > 0.45,
      live = new Set();
    let n = 0;
    if (B && !rest && dist < 62)
      for (const pl of B) {
        if (pl.siege || n >= MAX) continue;
        const q = c.land.pieces.get(pl.upgrades?.[0]);
        if (!q?.job || q.dead || q.job[1] < 0 || Math.abs(q.p.x - f.x) + Math.abs(q.p.y - f.z) > 56) continue;
        n++;
        live.add(q.id);
        let w = this.on.get(q.id);
        if (!w) this.on.set(q.id, (w = { men: [], g: null, at: -1 }));
        if (w.at !== q.job[1] >> 5) {
          w.at = q.job[1] >> 5;
          w.g = siteGeo(q);
        }
        const want = q.kind === 'wall' && q.w < 2 ? 3 : 5;
        while (w.men.length < want) {
          const j = w.men.length,
            i = R.take(
              { kind: 'man', who: R.P.plain.call({ crowd: K }, pl.owner, c.land), tone: TONES[(q.id + j * 2) % TONES.length] },
              q.p.x,
              q.p.y,
              0,
            );
          if (i < 0) break;
          w.men.push({ j, i, o: j * 7.3 + ((q.id * 1.7) % 9), x: q.p.x, z: q.p.y });
        }
        for (const m of w.men) this.step(K, w.g, q, m, dt, c.land);
      }
    for (const [id, w] of this.on)
      if (!live.has(id)) {
        this.drop(w);
        this.on.delete(id);
      }
  }
}
