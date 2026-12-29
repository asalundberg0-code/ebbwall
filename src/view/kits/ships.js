// Every ship of the game, made in code: seven ages, 30 kinds, each whole, hurt and sinking.
//   SHIPS[id] = { name, age, size:{w,d,h}, speed, make(state, look), pose } ; KIT is the same table.
//   make(state, look): state 'whole' (or nothing), 'hurt', 'sinking'. look = { c1, c2 } names from kit.js COLS, or '#rrggbb'.
//     -> { body, parts:[{ id, geo, at, axis, kind }], far, lights:[[x,y,z,k,'#colour']], smoke:[[x,y,z,size]] (funnels, chimneys), wounds:{ smoke:[[x,y,z,size]], flames:[[x,y,z,size]] }, pose:{ list, trim, sink }, hull:{ l, w, twin } (at the water, for Wakes) }
//   Bow = +z, y 0 = the water line, one unit = one tile. pose: turn round z by list, round x by trim, lower by sink (the game moves it there slowly).
//   Draw body, parts and far with one shared mat(): everything is vertex coloured. Parts turn round `axis` at `at`; a turret looks along +z at rest (parts with `ry` start turned).
//   Wakes: one draw call for the foam round and behind up to 64 ships, see the class at the end.
import * as THREE from 'three';
import { part, free, lathe } from '../models.js';
import { idx } from '../kit.js';
import { U, DECL } from '../gl.js';
import { weld } from '../weld.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const PI = Math.PI,
  H = PI / 2,
  clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  col = new THREE.Color();
// colours. '#rrggbb|surface', surfaces as in gl.js
export const K = {
  oak: '#75492b|1', oak2: '#553521|1', tar: '#2d2622|1', pale: '#9c7a4c|1', deck: '#8c6c47|1', spar: '#66452a|1', gold: '#b07f22|0', rope: '#a8946a|0',
  linen: '#dcd0b4|6', black: '#202428|0', port: '#15100d|0', red: '#962f22|0', weed: '#642823|0', copper: '#8f5636|9', iron: '#3b4247|9', rust: '#6e4230|9',
  grey: '#65727d|0', pale2: '#7f8c96|0', grey2: '#48545d|0', steel: '#94a0a7|0', dgrey: '#3f484f|0', dk: '#2a3036|0', tarmac: '#383f45|0', line: '#cfccbe|0', glass: '#122029|9',
  white: '#b2babf|0', white2: '#8e999f|0', carbon: '#2c333a|0', win: '#ffc65a|11', brass: '#a87c2a|9', buff: '#a97f3f|0', stone: '#a09a8c|4', stone2: '#827c72|4', brick: '#7f4a38|4', conc: '#7f8386|3', conc2: '#63686b|3',
}; // prettier-ignore
export const NEON = {
  cyan: [0.25, 2.4, 3.2],
  blue: [0.35, 0.9, 3.6],
  violet: [2.0, 0.6, 3.4],
  amber: [3.4, 1.5, 0.25],
  red: [3.4, 0.3, 0.2],
  white: [2.6, 2.8, 3],
}; // brighter than white: they shine at night without a lamp
export const paint = (look = {}) => {
  const i = idx(look),
    one = (c, k) => {
      if (typeof c === 'string' && c[0] === '#') return c;
      const v = U.uPal.value[k];
      return '#' + col.setRGB(v.x, v.y, v.z).getHexString();
    };
  return {
    c1: one(look.c1, i.c1),
    c2: one(look.c2, i.c2),
    stone: one(look.stone, i.stone),
    roof: one(look.roof, i.roof),
    timber: one(look.timber, i.timber),
  };
};
const mixc = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
// a list of shapes that grows. near = false builds the same thing from far fewer triangles
// a far hull has three bands: each takes the colour of the thickest one it swallows
const fewer = (R) => {
  const at = [0, 1, 2, 3].map((i) => Math.round((i * (R.length - 1)) / 3));
  return at.map((b, i) => {
    if (!i) return R[0];
    let k = at[i - 1] + 1;
    for (let j = k; j <= b; j++) if (R[j][0] - R[j - 1][0] > R[k][0] - R[k - 1][0]) k = j;
    return [R[b][0], R[k][1]];
  });
};
export class Pile {
  constructor(look, near = true, state = 'whole') {
    this.near = near;
    this.state = state;
    this.hurt = state === 'hurt' ? 1 : state === 'sinking' ? 2 : 0;
    this.p = paint(look);
    const m = (c, s) => c + '|' + s;
    this.C1 = m(this.p.c1, 0);
    this.C2 = m(this.p.c2, 0);
    this.S1 = m(this.p.c1, 6);
    this.S2 = m(this.p.c2, 6);
    this.W1 = m(mixc(this.p.c1, '#5b3a23', 0.18), 1);
    this.a = [];
    this.parts = [];
    this.lights = [];
    this.smoke = [];
    this.wounds = { smoke: [], flames: [] };
    this.hulls = [];
    this.sd = 11;
  }
  rnd() {
    this.sd = (this.sd * 16807) % 2147483647;
    return this.sd / 2147483647;
  }
  // put what f makes somewhere else, turned
  group(f, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) {
    const old = this.a;
    this.a = [];
    f();
    const l = this.a;
    this.a = old;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
      new THREE.Vector3(s, s, s),
    );
    for (const g of l) {
      g.applyMatrix4(m);
      this.a.push(g);
    }
  }
  // something that moves by itself. In the far shape it stands still in the body
  part(id, kind, at, axis, f, o = {}) {
    if (!this.near) {
      if (!o.small) this.group(f, at[0], at[1], at[2], o.ry || 0);
      return;
    }
    const old = this.a;
    this.a = [];
    f();
    const l = this.a;
    this.a = old;
    this.parts.push({ id, kind, at, axis, ...(o.ry ? { ry: o.ry } : {}), geo: join(l) });
  }
  mesh(f, c, j = 0.03) {
    const g = f.done ? f.done() : f;
    this.a.push(part(g, c, [0, 0, 0], [0, 0, 0], 1, j));
    return this.a.at(-1);
  }
  glow(rgb) {
    const c = this.a.at(-1).attributes.color.array;
    for (let i = 0; i < c.length; i += 3) ((c[i] = rgb[0]), (c[i + 1] = rgb[1]), (c[i + 2] = rgb[2]));
  }
  // a block without underside. tw, td: how wide and deep its top is, sx, sz: how far the top is pushed
  b(w, h, d, c, x = 0, y = 0, z = 0, { tw = 1, td = 1, sx = 0, sz = 0, ry = 0, under = 0 } = {}) {
    const f = free(),
      cs = Math.cos(ry),
      sn = Math.sin(ry),
      P = (i, j, t) => {
        const a = (i * w * (t ? tw : 1)) / 2 + (t ? sx : 0),
          b = (j * d * (t ? td : 1)) / 2 + (t ? sz : 0);
        return [x + a * cs + b * sn, y + (t ? h : 0), z - a * sn + b * cs];
      },
      uv = (p, u, v) => [p[0], p[1], p[2], u, v];
    for (const [i0, j0, i1, j1, l] of [
      [-1, 1, 1, 1, w],
      [1, 1, 1, -1, d],
      [1, -1, -1, -1, w],
      [-1, -1, -1, 1, d],
    ])
      f.quad(uv(P(i0, j0, 0), 0, 0), uv(P(i1, j1, 0), l, 0), uv(P(i1, j1, 1), l, h), uv(P(i0, j0, 1), 0, h));
    f.quad(uv(P(-1, 1, 1), 0, 0), uv(P(1, 1, 1), 0, w), uv(P(1, -1, 1), d, w), uv(P(-1, -1, 1), d, 0));
    if (under) f.quad(uv(P(-1, -1, 0), 0, 0), uv(P(1, -1, 0), 0, w), uv(P(1, 1, 0), d, w), uv(P(-1, 1, 0), d, 0));
    return this.mesh(f, c);
  }
  // an upright round thing: radius below, radius on top
  t(r0, r1, h, c, x = 0, y = 0, z = 0, n = 8, { open = 0, rx = 0, rz = 0, in: inn = 0 } = {}) {
    n = this.near ? n : Math.max(4, n >> 1);
    const g = lathe(inn ? [[r0, 0], [r1, h], [r1 * 0.72, h], [r1 * 0.72, h - inn], [0, h - inn]] : open ? [[r0, 0], [r1, h]] : [[r0, 0], [r1, h], [0, h]], n); // prettier-ignore
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    return this.mesh(g, c);
  }
  // lying along z, from z to z + l
  z(r0, r1, l, c, x, y, z, n = 6, pitch = 0) {
    return this.t(r0, r1, l, c, x, y, z, n, { rx: H - pitch });
  }
  // a thin line with three sides: ropes, rails, spars
  l(p, q, w, c, n = 3) {
    const a = new THREE.Vector3(...p),
      d = new THREE.Vector3(...q).sub(a),
      l = d.length(),
      g = lathe([[w / 2, 0], [w / 2, l]], n); // prettier-ignore
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    g.translate(...p);
    return this.mesh(g, c);
  }
  // a plate cut to a side outline of [z, y], w wide. top: how wide it is at its highest point
  slab(pts, w, c, x = 0, top = 1, taper = null) {
    let s = 0,
      lo = 1e9,
      hi = -1e9;
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length];
      s += p[0] * q[1] - q[0] * p[1];
      lo = Math.min(lo, p[1]);
      hi = Math.max(hi, p[1]);
    });
    if (s < 0) pts = [...pts].reverse();
    const f = free(),
      P = (p, k) => [x + ((k * w) / 2) * (taper ? taper(p[0], p[1]) : 1 + ((top - 1) * (p[1] - lo)) / (hi - lo || 1)), p[1], p[0], p[0], p[1]];
    for (let i = 1; i < pts.length - 1; i++) {
      f.tri(P(pts[0], 1), P(pts[i + 1], 1), P(pts[i], 1));
      f.tri(P(pts[0], -1), P(pts[i], -1), P(pts[i + 1], -1));
    }
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length];
      if (p[1] === lo && q[1] === lo) return;
      const u = (a, k) => [...P(a, k).slice(0, 3), k * w, Math.hypot(a[0], a[1])];
      f.quad(u(p, -1), u(p, 1), u(q, 1), u(q, -1));
    });
    return this.mesh(f, c);
  }
  // a flat sheet lying at height y through points [x, z], seen from above
  flat(pts, y, c) {
    const f = free();
    let s = 0;
    pts.forEach((p, i) => (s += p[0] * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * p[1]));
    if (s > 0) pts = [...pts].reverse();
    const P = (p) => [p[0], y, p[1], p[0], p[1]];
    for (let i = 1; i < pts.length - 1; i++) f.tri(P(pts[0]), P(pts[i]), P(pts[i + 1]));
    return this.mesh(f, c, 0);
  }
  bar(x, z, w, d, y, c, ry = 0) {
    const s = Math.sin(ry),
      k = Math.cos(ry);
    return this.flat([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => [x + a * k + b * s, z - a * s + b * k]), y, c); // prettier-ignore
  }
  // a row of n lit panes on an upright wall that looks along ry
  panes(x, y, z, w, h, n, ry = 0, c = K.win) {
    if (!this.near) return;
    const f = free(c.endsWith('|11') ? 2 : 1),
      s = Math.sin(ry),
      k = Math.cos(ry),
      o = (this.rnd() * 20) | 0,
      P = (i, j) => [x + (i * w * k) / 2, y + j * h, z - (i * w * s) / 2, o + (i > 0 ? n : 0), 4 + j];
    f.quad(P(-1, 0), P(1, 0), P(1, 1), P(-1, 1));
    return this.mesh(f, c, 0);
  }
  ball(r, c, x, y, z, s = [1, 1, 1], n = 8, m = 5) {
    this.a.push(part(new THREE.SphereGeometry(r, this.near ? n : 5, this.near ? m : 3), c, [x, y, z], [0, 0, 0], s, 0.02));
  }
  dome(r, c, x, y, z, n = 8, k = 1) {
    n = this.near ? n : 5;
    return this.mesh(lathe([[r, 0], [r * 0.8, r * 0.58 * k], [r * 0.42, r * 0.9 * k], [0, r * k]], n).translate(x, y, z), c); // prettier-ignore
  }
  // ---- the hull. rows from the keel up: [height amidships, colour of the band below it]. t runs 0 at the stern .. 1 at the bow
  hull(o) {
    const q = {
        sw: 0.7,
        sl: 0.3,
        a: 0.35,
        b: 0.5,
        p: 2.2,
        lb: 0.35,
        lp: 1.6,
        belly: 0.35,
        tumble: 0,
        rb: 0.3,
        rs: 0.1,
        sb: 0.2,
        ss: 0.1,
        n: 12,
        blunt: 0,
        bul: 0,
        x: 0,
        z: 0,
        deck: K.deck,
        y: 0,
        ...o,
      },
      { L, W } = q,
      rows = this.near || q.rows.length < 5 ? q.rows : fewer(q.rows),
      dr = -rows[0][0],
      top = rows.at(-1)[0],
      n = this.near ? q.n : 4,
      cu = (t, s, a, b, p) => (t < a ? s + (1 - s) * Math.sin((t / a) * H) : 1) * (t > b ? 1 - (1 - q.blunt) * ((t - b) / (1 - b)) ** p : 1),
      at = (t, y) => {
        const v = clamp((y + dr) / (top + dr)),
          s = y > 0 ? (y / top) ** 1.4 : 0,
          w =
            (W / 2) *
            (cu(t, q.sl, q.a, q.lb, q.lp) * (1 - v) + cu(t, q.sw, q.a, q.b, q.p) * v) *
            v ** q.belly *
            (1 - q.tumble * Math.max(0, v - 0.45) * 2 * Math.sin(Math.min(1, (1 - t) * 1.6) * H));
        return [
          w,
          y + s * (q.sb * Math.max(0, 2 * t - 1) ** 2.2 + q.ss * Math.max(0, 1 - 2 * t) ** 2.2),
          q.z + (t - 0.5) * L + y * (q.rb * t ** 5 - q.rs * (1 - t) ** 5),
        ];
      },
      T = Array.from({ length: n + 1 }, (_, i) => (i / n) * 0.45 + 0.55 * (0.5 - 0.5 * Math.cos((PI * i) / n))),
      f = free(),
      cs = [],
      P = (k, t, y, w = 1) => {
        const a = at(t, y);
        return [q.x + k * a[0] * w, a[1] + q.y, a[2], y, a[2]];
      };
    for (let j = 1; j < rows.length; j++) {
      const y0 = rows[j - 1][0],
        y1 = rows[j][0];
      for (let i = 0; i < n; i++)
        for (const k of [1, -1]) {
          const A = P(k, T[i], y0),
            B = P(k, T[i + 1], y0),
            A1 = P(k, T[i], y1),
            B1 = P(k, T[i + 1], y1);
          k > 0 ? f.quad(B, A, A1, B1) : f.quad(A, B, B1, A1);
          cs.push(rows[j][1], rows[j][1]);
        }
      f.quad(P(1, 0, y0), P(-1, 0, y0), P(-1, 0, y1), P(1, 0, y1));
      cs.push(rows[j][1], rows[j][1]);
      if (q.blunt) {
        f.quad(P(-1, 1, y0), P(1, 1, y0), P(1, 1, y1), P(-1, 1, y1));
        cs.push(rows[j][1], rows[j][1]);
      }
    }
    const yd = top - q.bul;
    if (q.deck)
      for (let i = 0; i < n; i++) {
        const u = (p) => [p[0], p[1], p[2], p[0], p[2]];
        f.quad(u(P(-1, T[i + 1], yd)), u(P(1, T[i + 1], yd)), u(P(1, T[i], yd)), u(P(-1, T[i], yd)));
        cs.push(q.deck, q.deck);
        if (q.bul)
          for (const k of [1, -1]) {
            const A = P(k, T[i], yd),
              B = P(k, T[i + 1], yd),
              A1 = P(k, T[i], top, 0.99),
              B1 = P(k, T[i + 1], top, 0.99),
              ic = q.inner || rows.at(-1)[1];
            k > 0 ? f.quad(A, B, B1, A1) : f.quad(B, A, A1, B1);
            cs.push(ic, ic);
          }
        if (q.rail && this.near)
          for (const k of [1, -1]) {
            const up = (p, w) => [p[0] + k * w, p[1] + 0.025, p[2], w, p[2]],
              a = P(k, T[i], top),
              b = P(k, T[i + 1], top);
            k > 0 ? f.quad(up(b, -0.05), up(b, 0.03), up(a, 0.03), up(a, -0.05)) : f.quad(up(b, 0.03), up(b, -0.05), up(a, -0.05), up(a, 0.03));
            cs.push(q.rail, q.rail);
            k > 0 ? f.quad(up(b, 0.03), b, a, up(a, 0.03)) : f.quad(up(a, 0.03), a, b, up(b, 0.03));
            cs.push(q.rail, q.rail);
          }
      }
    const g = this.mesh(f, '#ffffff', 0),
      ca = g.attributes.color.array,
      m = g.attributes.mt.array;
    cs.forEach((c, i) => {
      const [h, s] = c.split('|');
      col.set(h);
      for (let v = 0; v < 3; v++) {
        ca[i * 9 + v * 3] = col.r;
        ca[i * 9 + v * 3 + 1] = col.g;
        ca[i * 9 + v * 3 + 2] = col.b;
        m[i * 3 + v] = +(s || 0);
      }
    });
    const hull = {
      at,
      top,
      yd,
      q,
      dr,
      half: (t, y = top) => at(t, y)[0],
      y: (t, y = yd) => at(t, y)[1] + q.y,
      zt: (z) => clamp((z - q.z) / L + 0.5),
    };
    g.userData.keep = 1e6; // the far shape never loses its hull
    this.H = hull;
    this.hulls.push(q);
    return hull;
  }
  // a raised part of the hull (forecastle, poop): between t0 and t1, h high, g = how much it spreads
  castle(hu, t0, t1, h, c, { bul = 0, g = 0, deck = K.deck, n = 4, y0 = hu.top, band = null, rail = null, k = 1 } = {}) {
    n = this.near ? n : 1;
    const f = free(),
      f2 = band ? free() : null,
      q = hu.q,
      P = (s, t, u, w = 1) => {
        const a = hu.at(t, y0);
        return [
          q.x + s * a[0] * k * (1 + g * u) * w,
          a[1] + q.y + u * h,
          a[2] + (t < 0.5 ? -q.rs : q.rb) * u * h * (t < 0.5 ? (1 - t) ** 5 : t ** 5),
          u * h,
          a[2],
        ];
      },
      wall = (F, u0, u1) => {
        for (let i = 0; i < n; i++) {
          const a = t0 + ((t1 - t0) * i) / n,
            b = t0 + ((t1 - t0) * (i + 1)) / n;
          F.quad(P(1, b, u0), P(1, a, u0), P(1, a, u1), P(1, b, u1));
          F.quad(P(-1, a, u0), P(-1, b, u0), P(-1, b, u1), P(-1, a, u1));
        }
        const e = (p) => [p[0], p[1], p[2], p[0], p[1]];
        F.quad(...[P(1, t0, u0), P(-1, t0, u0), P(-1, t0, u1), P(1, t0, u1)].map(e));
        if (t1 < 0.995) F.quad(...[P(-1, t1, u0), P(1, t1, u0), P(1, t1, u1), P(-1, t1, u1)].map(e));
      };
    if (band) {
      wall(f, 0, 0.62);
      wall(f2, 0.62, 1);
    } else wall(f, 0, 1);
    this.mesh(f, c);
    if (band) this.mesh(f2, band);
    const d = free(),
      ud = 1 - bul / h;
    for (let i = 0; i < n; i++) {
      const a = t0 + ((t1 - t0) * i) / n,
        b = t0 + ((t1 - t0) * (i + 1)) / n,
        u = (p) => [p[0], p[1], p[2], p[0], p[2]];
      d.quad(u(P(-1, b, ud)), u(P(1, b, ud)), u(P(1, a, ud)), u(P(-1, a, ud)));
      if (bul) {
        d.quad(P(1, a, ud, 0.99), P(1, b, ud, 0.99), P(1, b, 1, 0.985), P(1, a, 1, 0.985));
        d.quad(P(-1, b, ud, 0.99), P(-1, a, ud, 0.99), P(-1, a, 1, 0.985), P(-1, b, 1, 0.985));
      }
    }
    this.mesh(d, deck);
    if (rail && this.near) for (const s of [1, -1]) this.l(P(s, t0, 1).slice(0, 3), P(s, t1, 1).slice(0, 3), 0.05, rail);
    return { P, y: (t) => P(1, t, ud)[1], top: (t) => P(1, t, 1)[1], w: (t) => P(1, t, 1)[0] };
  }
  // n gun ports each side between t0 and t1 at height y, with lids and muzzles
  ports(hu, t0, t1, y, n, s = 0.11, { lid = K.red, gun = 1, frame = null } = {}) {
    if (!this.near) return;
    for (let i = 0; i < n; i++) {
      const t = t0 + ((t1 - t0) * (i + 0.5)) / n,
        a = hu.at(t - 0.01, y),
        b = hu.at(t + 0.01, y),
        p = hu.at(t, y);
      for (const k of [1, -1]) {
        const ry = k * H + Math.atan2(k * (b[0] - a[0]), b[2] - a[2]) * 1,
          nx = Math.sin(ry),
          nz = Math.cos(ry),
          x = k * p[0] + nx * 0.02,
          z = p[2] + nz * 0.02,
          Y = p[1] - s / 2;
        this.panes(x, Y, z, s, s, 1, ry, K.port);
        if (frame) this.panes(x - nx * 0.008, Y - 0.025, z - nz * 0.008, s + 0.06, s + 0.05, 1, ry, frame);
        if (lid) {
          const f = free(),
            tx = Math.cos(ry),
            tz = -Math.sin(ry),
            q = (i, o, h) => [x + (tx * i * s) / 2 + nx * o, Y + s + h, z + (tz * i * s) / 2 + nz * o];
          f.quad(q(-1, 0.09, 0.05), q(1, 0.09, 0.05), q(1, 0, 0.02), q(-1, 0, 0.02));
          this.mesh(f, lid);
        }
        if (gun) this.l([x - nx * 0.04, Y + s * 0.45, z - nz * 0.04], [x + nx * s * 1.1, Y + s * 0.5, z + nz * s * 1.1], s * 0.55, K.black, 3);
      }
    }
  }
  // a sail filled by wind from astern: foot w0 wide at y0, head w1 wide at y1. tone(i, j, n, m) picks a cloth
  sail(x, z, y0, w0, y1, w1, belly, tone, { n = 6, m = 4, ry = 0, sx = 0 } = {}) {
    if (!this.near) ((n = Math.min(n, 3)), (m = 1));
    const by = {},
      c = Math.cos(ry),
      s = Math.sin(ry),
      P = (i, j) => {
        const u = i / n - 0.5,
          v = j / m,
          w = w0 + (w1 - w0) * v,
          a = u * w + sx * v,
          b = belly * Math.sin((v * 0.86 + 0.1) * PI) * (1 - 2.4 * u * u) - (v < 0.01 ? 0 : 0),
          y = y0 + (y1 - y0) * v - (v < 0.01 ? -0.12 * (y1 - y0) * (1 - 4 * u * u) : 0);
        return [x + a * c + b * s, y, z - a * s + b * c, u * w, y];
      };
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        if (this.hurt && this.near && this.rnd() < (this.hurt > 1 ? 0.42 : 0.2)) continue;
        const k = tone(this.near ? i : [0, 2.5, 4][i], this.near ? j : 1, this.near ? n : 6, this.near ? m : 4),
          f = (by[k] ??= free());
        f.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1));
        f.quad(P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j));
      }
    for (const k in by) this.mesh(by[k], k, 0.02);
  }
  // a sail set along the ship: three or four corners, filled sideways
  fore(pts, belly, c, c2 = null) {
    if (this.hurt > 1 || (this.hurt && this.rnd() < 0.35)) return;
    const n = this.near ? 4 : 1,
      f = free(),
      f2 = c2 ? free() : f,
      A = pts[0],
      B = pts[1],
      C = pts[2],
      D = pts[3] || pts[2],
      P = (i, j) => {
        const u = i / n,
          v = j / n,
          q = [0, 1, 2].map((k) => (A[k] * (1 - u) + B[k] * u) * (1 - v) + (D[k] * (1 - u) + C[k] * u) * v);
        q[0] += belly * Math.sin(u * PI) * Math.sin((0.15 + v * 0.8) * PI);
        return [...q, q[2], q[1]];
      };
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const F = c2 && this.near && j === 1 ? f2 : f,
          a = P(i, j),
          b = P(i + 1, j),
          d = P(i, j + 1),
          e = P(i + 1, j + 1);
        F.quad(a, b, e, d);
        F.quad(d, e, b, a);
      }
    this.mesh(f, c);
    if (c2 && (this.near || f2 !== f)) this.mesh(f2, c2);
  }
  mast(x, z, y0, y1, r, c = K.spar, tilt = 0) {
    this.l([x, y0, z], [x, y1, z + tilt * (y1 - y0)], r * 2, c, this.near ? 6 : 3);
  }
  yard(x, y, z, w, r = 0.04, c = K.spar, ry = 0) {
    const a = (Math.cos(ry) * w) / 2,
      b = (Math.sin(ry) * w) / 2;
    this.l([x - a, y, z + b], [x + a, y, z - b], r * 2, c, this.near ? 4 : 3);
  }
  // ropes from the ship's side to a mast, with a few rungs
  shrouds(hu, z, w, y, k = 0.35, n = 3, c = K.rope) {
    if (!this.near) return;
    for (const s of [1, -1]) {
      for (let i = 0; i < n; i++) {
        const t = hu.zt(z - k * (i - (n - 1) / 2) - 0.1),
          a = hu.at(t, hu.top);
        this.l([s * a[0], a[1], a[2]], [s * w, y, z], 0.022, c);
      }
    }
  }
  flag(id, at, w, h, c = this.S1, c2 = this.S2, tail = 0) {
    this.part(
      id,
      'flag',
      at,
      'y',
      () => {
        const n = 4,
          f = free(),
          f2 = free(),
          P = (i, v) => [
            Math.sin(i * 1.5) * 0.05 * w,
            (v - 1) * h * (tail ? 1 - (i / n) * 0.55 : 1) - (tail ? (h * i) / n / 4 : 0) * 0,
            (-i / n) * w,
            (i / n) * w,
            v * h,
          ];
        for (let i = 0; i < n; i++)
          for (const [F, a, b] of [
            [f, 0.5, 1],
            [f2, 0, 0.5],
          ]) {
            F.quad(P(i, a), P(i, b), P(i + 1, b), P(i + 1, a));
            F.quad(P(i + 1, a), P(i + 1, b), P(i, b), P(i, a));
          }
        this.mesh(f, c, 0);
        this.mesh(f2, c2, 0);
      },
      { small: 1 },
    );
  }
  lantern(x, y, z, s = 0.1) {
    if (this.near) {
      this.b(s, s * 1.3, s, K.win, x, y, z);
      this.b(s * 1.3, s * 0.5, s * 1.3, K.brass, x, y + s * 1.3, z, { tw: 0.2, td: 0.2 });
    }
    this.lights.push([x, y + s, z, 0.5, '#ffb45a']);
  }
  funnel(x, z, y, r, h, c, { band = this.C1, top = K.black, n = 10, rake = 0, oval = 1.5, smoke = 1 } = {}) {
    const o = { rx: -rake },
      g0 = this.a.length;
    this.t(r, r, h * 0.55, c, x, y, z, n, { open: 1, ...o });
    const m = (v) => [y + v * h * Math.cos(rake), z - v * h * Math.sin(rake)];
    this.t(r * 1.02, r * 1.02, h * 0.25, band, x, m(0.55)[0], m(0.55)[1], n, { open: 1, ...o });
    this.t(r, r * 1.04, h * 0.2, top, x, m(0.8)[0], m(0.8)[1], n, { ...o, in: 0.12 });
    for (let i = g0; i < this.a.length; i++) {
      const p = this.a[i].attributes.position.array;
      for (let v = 2; v < p.length; v += 3) p[v] = z + (p[v] - z) * oval;
    }
    for (const g of this.a.slice(g0)) g.userData.keep = 4;
    if (smoke) this.smoke.push([x, m(1)[0], z + (m(1)[1] - z) * oval, r * 3]);
  }
  boatlet(x, y, z, l = 0.6, c = K.white, ry = 0) {
    if (!this.near) return;
    this.group(() => {
      const w = l * 0.3,
        f = free(),
        a = [0, 0.16 * l, l / 2],
        b = [w / 2, 0.14 * l, 0.1 * l],
        d = [w * 0.4, 0.14 * l, -l / 2];
      const k = [0, 0, 0.2 * l],
        k2 = [0, 0, -l * 0.4],
        X = (p) => [-p[0], p[1], p[2]];
      f.tri(k, b, a);
      f.quad(k, k2, d, b);
      f.tri(k, a, X(b));
      f.quad(k, X(b), X(d), k2);
      f.tri(k2, X(d), d);
      this.mesh(f, c);
      const g = free();
      g.tri(X(b), b, a);
      g.quad(X(d), d, b, X(b));
      this.mesh(g, '#7d776a|6');
    }, x, y, z, ry); // prettier-ignore
  }
  // a warship's gun house, looking along +z
  house(w, l, h, n, bl, r, c = K.grey, o = {}) {
    if (this.near) this.t(w * 0.46, w * 0.46, 0.05, K.grey2, 0, -0.04, 0, 10);
    this.b(w, h, l, c, 0, 0, -l * 0.08, { tw: 0.84, td: 0.66, sz: -l * 0.1, ...o });
    if (this.near && w > 0.6) this.b(w * 1.1, h * 0.22, l * 0.14, c, 0, h * 0.62, -l * 0.36);
    for (let i = 0; i < n; i++) {
      const x = n > 1 ? (i / (n - 1) - 0.5) * w * 0.62 : 0;
      this.z(r, r * 0.62, bl, o.gun || K.grey2, x, h * 0.45, l * 0.22, this.near ? 6 : 3, 0.06).userData.keep = 2;
      if (this.near && w > 0.6) this.z(r * 1.5, r * 1.35, bl * 0.22, K.white2, x, h * 0.45, l * 0.22, 6, 0.06);
    }
  }
  turret(id, x, y, z, back, ...a) {
    this.part(id, 'turret', [x, y, z], 'y', () => this.house(...a), { ry: back ? PI : 0 });
  }
  // small quick-firing gun
  flak(id, x, y, z, s = 1, n = 2, ry = 0) {
    this.part(
      id,
      'turret',
      [x, y, z],
      'y',
      () => {
        this.t(0.09 * s, 0.07 * s, 0.1 * s, K.grey2, 0, 0, 0, 6);
        this.b(0.2 * s, 0.12 * s, 0.1 * s, K.grey, 0, 0.08 * s, 0, { tw: 0.7 });
        for (let i = 0; i < n; i++)
          this.l([(i - (n - 1) / 2) * 0.08 * s, 0.14 * s, 0], [(i - (n - 1) / 2) * 0.08 * s, 0.28 * s, 0.32 * s], 0.03 * s, K.dk);
      },
      { ry, small: 1 },
    );
  }
  // aircraft on a deck
  plane(x, y, z, ry, s = 1, jet = 0, c = K.grey2) {
    this.group(() => {
      if (jet === 2) {
        this.slab([[0.45, 0.06], [-0.3, 0.02], [-0.3, 0.1], [0, 0.13]], 0.16, c, 0, 0.3); // prettier-ignore
        this.flat([[0, 0.4], [0.42, -0.28], [0.2, -0.2], [0, -0.32], [-0.2, -0.2], [-0.42, -0.28]], 0.09, c); // prettier-ignore
        return;
      }
      if (jet) {
        this.b(0.1, 0.09, 0.8, c, 0, 0.05, 0.05, { tw: 0.5, td: 0.7, sz: -0.06 });
        this.flat([[0, 0.3], [0.36, -0.22], [0.36, -0.3], [-0.36, -0.3], [-0.36, -0.22]], 0.1, c); // prettier-ignore
        if (this.near) {
          this.flat([[0, -0.2], [0.18, -0.46], [-0.18, -0.46]], 0.105, c); // prettier-ignore
          for (const k of [1, -1]) this.slab([[-0.2, 0.1], [-0.4, 0.1], [-0.42, 0.26], [-0.34, 0.26]], 0.015, this.C1, k * 0.07); // prettier-ignore
        }
        return;
      }
      this.b(0.09, 0.1, 0.62, c, 0, 0.05, 0, { tw: 0.6, td: 0.75, sz: 0.05 });
      this.bar(0, 0.1, 0.8, 0.17, 0.13, c);
      if (this.near) {
        this.bar(0.28, 0.1, 0.1, 0.1, 0.135, this.C1);
        this.bar(-0.28, 0.1, 0.1, 0.1, 0.135, this.C1);
        this.bar(0, -0.27, 0.3, 0.1, 0.13, c);
        this.slab([[-0.2, 0.12], [-0.33, 0.12], [-0.33, 0.24], [-0.27, 0.24]], 0.015, this.C1); // prettier-ignore
      }
    }, x, y, z, ry, 0, 0, s); // prettier-ignore
  }
  radar(id, x, y, z, w = 0.5, h = 0.2, c = K.dk) {
    this.part(id, 'rotor', [x, y, z], 'y', () => {
      this.b(0.05, 0.08, 0.05, K.grey2, 0, 0, 0);
      this.b(w, h, 0.04, c, 0, 0.07, 0.03, { tw: 0.85, sz: 0.04 });
    });
  }
  // a three-legged mast
  tripod(x, z, y, h, w, c = K.grey2, up = 0.1) {
    this.l([x, y, z + w * 0.5], [x, y + h, z], 0.09, c, this.near ? 5 : 3);
    for (const k of [1, -1]) this.l([x + k * w * 0.5, y, z - w * 0.5], [x, y + h * 0.86, z - 0.02], 0.06, c);
    if (up && this.near) this.l([x, y + h, z], [x, y + h * (1 + up * 4), z], 0.03, c);
  }
  rails(hu, t0, t1, n, c = K.steel, h = 0.14) {
    if (!this.near) return;
    for (const k of [1, -1])
      for (let i = 0; i < n; i++) {
        const a = hu.at(t0 + ((t1 - t0) * i) / n, hu.top),
          b = hu.at(t0 + ((t1 - t0) * (i + 1)) / n, hu.top);
        const f = free(),
          A = [k * a[0] * 0.98, a[1], a[2]],
          B = [k * b[0] * 0.98, b[1], b[2]],
          y = (p, d) => [p[0], p[1] + d, p[2]];
        for (const [u, v] of [
          [h - 0.02, h],
          [h * 0.5 - 0.008, h * 0.5 + 0.008],
        ]) {
          f.quad(y(A, u), y(B, u), y(B, v), y(A, v));
          f.quad(y(A, v), y(B, v), y(B, u), y(A, u));
        }
        f.quad(y(A, 0), [A[0], A[1], A[2] + 0.02], [A[0], A[1] + h, A[2] + 0.02], y(A, h));
        f.quad(y(A, h), [A[0], A[1] + h, A[2] + 0.02], [A[0], A[1], A[2] + 0.02], y(A, 0));
        this.mesh(f, c, 0);
      }
  }
  // a torn hole with bent plates, black round it. Only in hurt and sinking ships
  wound(x, y, z, r, ry = 0, fire = 1, smoke = 1, up = 0) {
    if (!this.hurt) return;
    (this.holes ??= []).push([x, y, z, r * 2.6]);
    if (this.near) {
      this.group(() => {
        const f = free(),
          n = 7;
        for (let i = 0; i < n; i++) {
          const q = (i / n) * 2 * PI,
            e = ((i + 1) / n) * 2 * PI,
            R = (k) => r * (0.75 + 0.45 * Math.abs(Math.sin(k * 5.3 + x * 7)));
          f.tri([0, 0, 0.03], [Math.cos(q) * R(i), Math.sin(q) * R(i) * 0.8, 0.03], [Math.cos(e) * R((i + 1) % n), Math.sin(e) * R((i + 1) % n) * 0.8, 0.03]);
        }
        this.mesh(f, '#0d0a09|0', 0);
        for (let i = 0; i < 5; i++) {
          const q = i * 1.3 + 0.4,
            a = [Math.cos(q) * r * 0.9, Math.sin(q) * r * 0.72, 0.02],
            t = [Math.cos(q + 0.3) * r * 1.2, Math.sin(q + 0.3) * r, 0.02 + r * 0.55],
            b = [Math.cos(q + 0.55) * r * 0.9, Math.sin(q + 0.55) * r * 0.72, 0.02],
            g = free();
          g.tri(a, b, t);
          g.tri(t, b, a);
          this.mesh(g, '#4a3a31|0');
        }
      }, x, y, z, ry, up ? -H : 0); // prettier-ignore
    }
    if (smoke) this.wounds.smoke.push([x, y + r, z, r * 3 * smoke]);
    if (fire) this.wounds.flames.push([x, y + r * 0.3, z, r * 1.6 * fire]);
  }
  out() {
    if (this.holes) for (const g of this.a) scorch(g, this.holes);
    if (!this.near) this.thin(this.cap || 240);
    return join(this.a);
  }
}
// the far shape: what adds least to the outline goes first, until it is cheap enough
Pile.prototype.thin = function (max) {
  const n = (g) => g.attributes.position.count / 3;
  let sum = 0,
    hi = 0.1;
  for (const g of this.a) {
    g.computeBoundingBox();
    sum += n(g);
    hi = Math.max(hi, g.boundingBox.max.y);
  }
  if (sum <= max) return;
  const v = new THREE.Vector3(),
    worth = (g) => {
      g.boundingBox.getSize(v);
      // tall things make the outline; the maker can say that something matters more (userData.keep)
      return ((v.y * Math.max(v.x, v.z) + v.x * v.z * 0.6) * (g.userData.keep || 1) * (1 + (2 * Math.max(0, g.boundingBox.max.y)) / hi)) / n(g);
    };
  for (const { g } of this.a.map((g) => ({ g, k: worth(g) })).sort((a, b) => a.k - b.k)) {
    if (sum <= max) break;
    sum -= n(g);
    this.a.splice(this.a.indexOf(g), 1);
    g.dispose();
  }
};
const scorch = (g, holes) => {
  const p = g.attributes.position.array,
    c = g.attributes.color.array;
  for (let i = 0; i < p.length; i += 3) {
    let k = 1;
    for (const h of holes) {
      const d = Math.hypot(p[i] - h[0], (p[i + 1] - h[1]) * (p[i + 1] > h[1] ? 0.45 : 1), p[i + 2] - h[2]) / h[3];
      if (d < 1) k = Math.min(k, 0.16 + 0.84 * d * d);
    }
    if (k < 1) ((c[i] *= k), (c[i + 1] *= k * 0.96), (c[i + 2] *= k * 0.92));
  }
};
export const join = (l) => {
  const g = weld(mergeGeometries(l));
  for (const x of l) x.dispose();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
};
// one entry of a kit: f(pile) draws it, once near and once far
export const entry = (name, age, size, f, more = {}) => ({
  name,
  age,
  size,
  ...more,
  make(state, look = {}) {
    const st = state === 'hurt' || state === 'sinking' ? state : 'whole',
      A = new Pile(look, true, st),
      F = new Pile(look, false, st);
    F.cap = more.landmark ? 560 : more.kind ? 146 : 240;
    f(A);
    f(F);
    const hl = A.hulls.length
      ? { l: Math.max(...A.hulls.map((q) => q.L)), w: Math.max(...A.hulls.map((q) => 2 * Math.abs(q.x) + q.W)), twin: A.hulls.every((q) => q.x) }
      : null;
    const pose =
      st === 'whole'
        ? { list: 0, trim: 0, sink: 0 }
        : st === 'hurt'
          ? { list: 0.07, trim: 0.012, sink: size.h * 0.015, ...more.hurt }
          : { list: 0.36, trim: -0.13, sink: size.h * 0.06 + 0.1, ...more.sinking };
    return {
      body: A.out(),
      parts: A.parts,
      far: F.out(),
      lights: A.lights,
      smoke: st === 'sinking' ? [] : A.smoke,
      wounds: A.wounds,
      pose,
      ...(hl ? { hull: hl } : {}),
    };
  },
});
// ================================================================ the ships
const stripes = (a, b) => (i) => (i % 2 ? b : a),
  bands = (a, b) => (i, j) => (j % 2 ? b : a),
  block = (a, b) => (i, j, n, m) => (Math.abs(i - (n - 1) / 2) < 1.1 && j > 0 && j < m - 1 ? b : a),
  crossed = (a, b) => (i, j, n, m) => (Math.abs(i - (n - 1) / 2) < 0.6 || j === m >> 1 ? b : a),
  plain = (a) => () => a;
const SH = {};
// ---------------- medieval
SH.fishing = entry('Fishing boat', 'medieval', { w: 1.5, d: 3, h: 2.4 }, (A) => {
  const hu = A.hull({ L: 2.7, W: 1.05, n: 9, rows: [[-0.2], [0.12, K.oak2], [0.3, K.oak], [0.42, A.W1]], bul: 0.24, inner: K.oak, deck: K.pale, rail: K.pale, sb: 0.34, ss: 0.2, rb: 0.4, rs: 0.3, sw: 0.5, sl: 0.2, p: 2 }); // prettier-ignore
  A.near && [-0.75, 0.75].forEach((z) => A.b(0.86, 0.04, 0.14, K.pale, 0, 0.32, z, { under: 1 }));
  const h = A.hurt > 1 ? 1.1 : 2.2;
  A.mast(0, 0.25, 0.15, h + 0.2, 0.045);
  if (A.hurt < 2) A.yard(0, h, 0.29, 1.5, 0.03);
  A.sail(0, 0.31, 0.75, 1.45, h, 1.3, 0.24, stripes(A.S1, K.linen));
  A.shrouds(hu, 0.2, 0.03, h, 0.5, 2);
  if (A.near) {
    // nets, floats, baskets of fish
    A.ball(0.24, '#8d8161|6', 0.05, 0.24, -0.45, [1.2, 0.6, 1], 7, 4);
    for (let i = 0; i < 5; i++) A.ball(0.045, K.red, -0.15 + i * 0.09, 0.36 + (i % 2) * 0.04, -0.4 + (i % 3) * 0.08, [1, 1, 1], 5, 3);
    A.t(0.12, 0.15, 0.17, '#b98f52|6', -0.2, 0.18, 0.75, 7, { in: 0.04 });
    A.t(0.1, 0.1, 0.01, '#b7c4c9|9', -0.2, 0.32, 0.75, 5);
    for (const k of [1, -1]) A.l([k * 0.5, 0.42, -0.3], [k * 0.12, 0.28, 0.95], 0.03, K.pale);
    A.b(0.05, 0.5, 0.18, K.oak2, 0, 0, -1.42);
  }
  A.lantern(0, 0.62, -1.2, 0.07);
  A.wound(0.45, 0.2, 0.3, 0.17, H, 0.7);
});
SH.cog = entry('Cog', 'medieval', { w: 2.7, d: 5.7, h: 4.6 }, (A) => {
  const hu = A.hull({ L: 4.5, W: 1.95, draft: 0.4, n: 11, rows: [[-0.4], [0.1, K.tar], [0.55, K.oak2], [0.68, A.W1], [0.95, K.oak]], bul: 0.2, inner: K.oak, rail: K.pale, sb: 0.3, ss: 0.3, rb: 0.55, rs: 0.35, sw: 0.55, sl: 0.2, p: 2.4, belly: 0.4 }); // prettier-ignore
  const crown = (P, t0, t1, n) => {
    if (!A.near) return;
    for (const k of [1, -1])
      for (let i = 0; i < n; i++) {
        const p = P.P(k, t0 + ((t1 - t0) * (i + 0.5)) / n, 1); // prettier-ignore
        A.b(0.07, 0.13, 0.17, i % 2 ? A.C1 : K.pale, p[0] * 0.99, p[1] - 0.01, p[2]);
      }
  };
  crown(A.castle(hu, 0, 0.27, 0.62, K.oak, { bul: 0.18, g: 0.16, band: A.W1, rail: K.pale }), 0.02, 0.26, 5);
  crown(A.castle(hu, 0.84, 0.99, 0.42, K.oak, { bul: 0.14, g: 0.5, band: A.W1, k: 1 }), 0.85, 0.96, 3);
  for (const k of A.near ? [1, -1] : []) for (let i = 0; i < 3; i++) A.panes(k * 0.62 * (1 + i * 0.13), 1.25, -2.1 + i * 0.34, 0.1, 0.18, 1, k * (H + 0.24), K.port); // prettier-ignore
  A.b(0.09, 1.3, 0.24, K.oak2, 0, -0.35, -2.36, { sz: -0.14 });
  const br = A.hurt > 1,
    h = 4.25;
  A.mast(0, 0.1, 0.4, br ? 2.4 : h + 0.3, 0.09);
  if (br) A.l([0, 2.3, 0.1], [1.2, 1.0, 0.7], 0.15, K.spar, 5);
  else {
    A.t(0.13, 0.24, 0.26, K.oak, 0, h - 0.02, 0.1, 8, { in: 0.1 });
    A.yard(0, h - 0.25, 0.2, 2.7, 0.055);
  }
  A.sail(0, 0.24, 1.35, 2.65, h - 0.28, 2.45, 0.5, crossed(K.linen, A.S1), { n: 7, m: 5 });
  A.shrouds(hu, 0, 0.06, h - 0.1, 0.42, 3);
  A.near && A.l([0, 1.35, 2.5], [0, h, 0.15], 0.025, K.rope);
  A.near && A.l([0, 1.95, -2.3], [0, h, 0.1], 0.025, K.rope);
  if (A.near) {
    A.b(0.4, 0.26, 0.4, K.pale, -0.35, 0.75, 0.9, { ry: 0.3 });
    A.b(0.3, 0.2, 0.3, K.oak, 0.35, 0.75, 0.8);
    for (const x of [0.3, 0.02]) A.t(0.14, 0.14, 0.3, K.oak2, x, 0.75, -0.7, 8);
  }
  if (!br) A.flag('flag', [0, h + 0.62, 0.1], 0.95, 0.3, A.S1, A.S2, 1);
  A.lantern(0, 1.6, -2.5, 0.12);
  A.wound(0.86, 0.45, 0.3, 0.28, H, 1);
  A.wound(-0.3, 1.45, -1.7, 0.3, 0, 1.2, 1, 1);
});
SH.galley = entry('Galley', 'medieval', { w: 4.6, d: 8, h: 4.1 }, (A) => {
  const hu = A.hull({ L: 6.4, W: 1.35, n: 12, rows: [[-0.3], [0.1, K.tar], [0.3, K.red], [0.46, A.W1], [0.56, K.gold]], bul: 0.1, rail: K.pale, sb: 0.25, ss: 0.5, rb: 0.2, rs: 0.7, sw: 0.4, sl: 0.1, p: 2.4, a: 0.4 }); // prettier-ignore
  // the rowers' frame stands out over the water on both sides
  for (const k of [1, -1]) {
    A.b(0.3, 0.09, 4.1, K.oak, k * 0.72, 0.46, -0.1, { under: 1 });
    A.b(0.05, 0.16, 4.1, A.C1, k * 0.86, 0.55, -0.1);
    if (A.near)
      for (let i = 0; i < 8; i++) {
        A.t(0.12, 0.12, 0.03, i % 2 ? A.C2 : K.linen, k * 0.885, 0.63, -1.85 + i * 0.5, 7, { rz: -k * H }); // shields on the rail
        A.t(0.04, 0.02, 0.03, K.brass, k * 0.915, 0.63, -1.85 + i * 0.5, 5, { rz: -k * H });
      }
    if (A.near)
      A.part(k > 0 ? 'oars_right' : 'oars_left', 'leg', [k * 0.8, 0.52, -0.1], 'y', () => {
        for (let i = 0; i < 12; i++) {
          if (A.hurt && A.rnd() < 0.3 * A.hurt) continue;
          const z = -1.85 + i * 0.335;
          A.l([0, 0, z], [k * 1.35, -0.55, z - 0.28], 0.035, K.pale);
          A.b(0.03, 0.02, 0.1, K.pale, k * 1.3, -0.53, z - 0.27, { under: 1 });
          A.slab([[z - 0.36, -0.58], [z - 0.2, -0.58], [z - 0.2, -0.54], [z - 0.36, -0.54]], 0.3, K.pale, k * 1.36); // prettier-ignore
        }
      });
    else for (let i = 0; i < 6; i++) A.bar(k * 1.45, -1.9 + i * 0.68, 1.3, 0.09, 0.2, K.pale, k * 0.2);
  }
  A.b(0.24, 0.1, 4.4, K.pale, 0, 0.5, -0.1); // the walk down the middle
  if (A.near) for (let i = 0; i < 11; i++) A.b(1.05, 0.05, 0.1, K.oak2, 0, 0.47, -1.95 + i * 0.37);
  A.z(0.1, 0.03, 1.2, K.brass, 0, 0.1, 2.85, 6, 0.08); // the ram
  A.b(0.95, 0.42, 0.7, K.oak, 0, 0.55, 2.0, { td: 0.8 });
  A.near && A.b(1.02, 0.07, 0.72, K.gold, 0, 0.9, 2.0);
  // the stern tent, in the kingdom's colours, and the swan tail
  const f = free(),
    n = A.near ? 5 : 2,
    S = (i, z, k = 1) => {
      const q = (i / n) * PI;
      return [Math.cos(q) * 0.62 * k, 1.0 + Math.sin(q) * 0.46 * k, z];
    };
  for (let i = 0; i < n; i++) {
    f.quad(S(i, -1.95), S(i, -3.1), S(i + 1, -3.1), S(i + 1, -1.95));
    f.quad(S(i, -3.1, 0.97), S(i, -1.95, 0.97), S(i + 1, -1.95, 0.97), S(i + 1, -3.1, 0.97));
  }
  A.mesh(f, A.S1);
  if (A.near) for (const z of [-1.95, -2.5, -3.1]) for (const k of [1, -1]) A.l([k * 0.6, 0.55, z], [k * 0.62, 1.0, z], 0.045, K.gold); // prettier-ignore
  A.slab([[-3.1, 0.6], [-3.6, 0.8], [-4.0, 1.4], [-3.85, 1.95], [-3.6, 2.0], [-3.75, 1.5], [-3.45, 1.05], [-3.0, 0.95]].slice(0, 3).concat([[-3.45, 1.05], [-3.0, 0.95]]), 0.14, K.gold); // prettier-ignore
  A.slab(
    [
      [-3.98, 1.38],
      [-3.88, 1.95],
      [-3.62, 2.02],
      [-3.72, 1.5],
      [-3.5, 1.1],
    ],
    0.1,
    K.gold,
  );
  const br = A.hurt > 1;
  A.mast(0, 0.5, 0.5, br ? 1.8 : 3.4, 0.07);
  if (!br) {
    // the long slanting yard with its three-cornered sail
    const lo = [0.08, 1.15, 2.25],
      hi = [0.08, 4.1, -1.35];
    A.l(lo, hi, 0.09, K.spar, 4);
    const B = [0.1, 1.05, -1.5],
      n = A.near ? 7 : 3,
      cs = {},
      P = (i, j) => {
        const u = i / n,
          v = j / 3,
          a = lo.map((q, k) => q + (hi[k] - q) * u),
          b = lo.map((q, k) => q + (B[k] - q) * u);
        return [a[0] + 0.45 * Math.sin(u * 2.7) * Math.sin(v * 2.9), a[1] + (b[1] - a[1]) * v, a[2] + (b[2] - a[2]) * v, a[2], v * 2];
      };
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 3; j++) {
        if (A.hurt && A.near && A.rnd() < 0.2) continue;
        const F = (cs[i % 2 ? K.linen : A.S1] ??= free());
        F.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1));
        F.quad(P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j));
      }
    for (const k in cs) A.mesh(cs[k], k, 0.02);
    A.flag('flag', [0, 3.75, 0.5], 0.9, 0.24, A.S2, A.S1, 1);
  }
  A.lantern(0, 1.55, -3.2, 0.12);
  A.wound(0.6, 0.4, 0.9, 0.25, H, 1);
  A.wound(-0.2, 0.62, -0.9, 0.3, 0, 1.2, 1, 1);
});
SH.longship = entry('Longship', 'medieval', { w: 3.1, d: 6.6, h: 3.3 }, (A) => {
  const hu = A.hull({ L: 5.4, W: 1.25, n: 13, rows: [[-0.2], [0.1, K.oak2], [0.24, K.oak], [0.38, K.oak2], [0.5, K.oak]], bul: 0.24, inner: K.oak2, deck: K.pale, rail: K.pale, sb: 0.75, ss: 0.7, rb: 0.55, rs: 0.55, sw: 0.02, sl: 0.02, a: 0.55, b: 0.45, p: 2.1, lb: 0.4 }); // prettier-ignore
  // dragon neck and curled tail
  const head = (s) => {
    const p = [[2.78, 0.95], [2.95, 1.35], [2.9, 1.75], [3.0, 2.0]]; // prettier-ignore
    for (let i = 0; i < 3; i++) A.slab([[s * (p[i][0] - 0.11), p[i][1]], [s * (p[i][0] + 0.1), p[i][1] - 0.02], [s * (p[i + 1][0] + 0.08), p[i + 1][1]], [s * (p[i + 1][0] - 0.09), p[i + 1][1]]], 0.13 - i * 0.015, i === 1 ? K.gold : K.oak2); // prettier-ignore
    if (s > 0) {
      A.slab([[2.88, 1.95], [3.4, 1.93], [3.42, 2.02], [3.1, 2.22], [2.9, 2.2]], 0.15, K.oak2, 0, 0.7); // prettier-ignore
      A.slab([[2.95, 1.93], [3.32, 1.84], [3.3, 1.79], [2.95, 1.82]], 0.11, K.red); // prettier-ignore
      if (A.near) {
        for (const k of [1, -1]) A.ball(0.035, K.gold, k * 0.07, 2.12, 3.12, [1, 1, 1], 5, 3);
        for (let i = 0; i < 3; i++) A.slab([[2.92 - i * 0.05, 2.18 - i * 0.2], [2.68 - i * 0.04, 2.3 - i * 0.22], [2.84 - i * 0.05, 2.02 - i * 0.2]], 0.03, K.gold); // prettier-ignore
      }
    } else A.slab([[-2.9, 1.98], [-3.2, 2.15], [-3.12, 2.36], [-2.9, 2.32], [-3.0, 2.12]].slice(0, 4), 0.09, K.gold); // prettier-ignore
  };
  head(1);
  head(-1);
  const cs = [A.C1, A.C2, A.C1, K.linen];
  for (const k of [1, -1]) {
    for (let i = 0; i < (A.near ? 9 : 0); i++) {
      const z = -1.6 + i * 0.4,
        p = hu.at(hu.zt(z), 0.44);
      A.t(0.19, 0.17, 0.04, cs[i % 4], k * (p[0] + 0.02), p[1] - 0.02, z, 8, { rz: -k * (H - 0.12) });
      A.t(0.06, 0.02, 0.05, K.steel, k * (p[0] + 0.05), p[1] - 0.02, z, 5, { rz: -k * (H - 0.12) });
    }
    if (!A.near) A.b(0.05, 0.3, 3.5, A.C1, k * 0.63, 0.3, 0);
    if (A.near) A.part(k > 0 ? 'oars_right' : 'oars_left', 'leg', [k * 0.6, 0.42, 0], 'y', () => {
      for (let i = 0; i < 8; i++) if (!(A.hurt && A.rnd() < 0.3 * A.hurt)) A.l([0, 0, -1.4 + i * 0.4], [k * 0.85, -0.42, -1.6 + i * 0.4], 0.035, K.pale), A.b(0.2, 0.03, 0.07, K.pale, k * 0.86, -0.45, -1.6 + i * 0.4); // prettier-ignore
    }); // prettier-ignore
  }
  const br = A.hurt > 1;
  A.mast(0, 0.05, 0.25, br ? 1.5 : 3.35, 0.065);
  if (!br) {
    A.yard(0, 3.1, 0.12, 2.5, 0.045);
    A.flag('vane', [0, 3.6, 0.05], 0.4, 0.2, K.gold, K.gold);
  }
  A.sail(0, 0.15, 1.25, 2.5, 3.06, 2.3, 0.45, stripes(A.S1, K.linen), { n: 8, m: 4 });
  A.shrouds(hu, 0.05, 0.05, 3.0, 0.6, 2);
  if (A.near) for (let i = 0; i < 4; i++) A.b(0.26, 0.16, 0.2, K.oak, i % 2 ? 0.28 : -0.28, 0.27, -1.3 + i * 0.85);
  A.wound(0.55, 0.25, -0.7, 0.2, H, 0.9);
});
SH.fireship = entry('Fire ship', 'medieval', { w: 2.8, d: 5.4, h: 3.4 }, (A) => {
  const hu = A.hull({ L: 4.2, W: 1.5, n: 10, rows: [[-0.3], [0.1, K.tar], [0.5, K.tar], [0.6, K.red], [0.75, K.oak2]], bul: 0.2, inner: K.tar, deck: K.oak2, sb: 0.35, ss: 0.3, rb: 0.4, rs: 0.3, sw: 0.5, sl: 0.2 }); // prettier-ignore
  // stacked with brushwood, straw and tar barrels
  A.ball(0.62, '#84682f|2', 0, 0.62, 0.85, [1, 0.75, 1.25], 9, 5);
  A.ball(0.55, '#735723|2', 0, 0.66, -0.95, [1.05, 0.9, 1.2], 9, 5);
  if (A.near) {
    for (let i = 0; i < 14; i++) {
      const z = -1.4 + i * 0.21 + (A.rnd() - 0.5) * 0.2,
        s = A.rnd() < 0.5 ? 1 : -1,
        y = 0.75 + A.rnd() * 0.25;
      A.l([s * -0.45, y, z], [s * 0.55, y + 0.35 + A.rnd() * 0.2, z + (A.rnd() - 0.5) * 0.7], 0.05, i % 3 ? K.oak2 : K.spar);
    }
    for (const [x, z] of [
      [0.35, 0.05],
      [-0.3, 0.1],
      [0.02, -0.15],
      [0.38, 1.65],
      [-0.05, 1.8],
    ]) {
      // prettier-ignore
      A.t(0.15, 0.15, 0.34, K.tar, x, 0.6, z, 8);
      A.t(0.16, 0.16, 0.04, K.iron, x, 0.74, z, 8, { open: 1 });
    }
    // iron claws on the yard's ends and the bow, to hook an enemy
    for (const k of [1, -1]) {
      A.l([k * 1.15, 3.0, 0.2], [k * 1.4, 2.8, 0.45], 0.05, K.iron);
      A.l([k * 1.4, 2.8, 0.45], [k * 1.28, 2.62, 0.62], 0.05, K.iron);
    }
  }
  A.l([0, 0.95, 1.9], [0, 1.5, 2.9], 0.12, K.spar, 5);
  A.near && [0.3, -0.3].forEach((x) => A.l([0, 1.48, 2.88], [x, 1.25, 3.05], 0.05, K.iron));
  A.mast(0, 0.1, 0.5, A.hurt > 1 ? 1.8 : 3.4, 0.07);
  if (A.hurt < 2) A.yard(0, 3.05, 0.17, 2.3, 0.045);
  A.sail(0, 0.2, 1.65, 2.2, 3.0, 2.1, 0.38, (i, j) => ((i + j) % 4 === 0 ? A.S1 : '#5a4a3a|6'), { n: 6, m: 4 });
  A.shrouds(hu, 0.05, 0.05, 2.95, 0.5, 2);
  A.lights.push([0, 1.5, 0.8, 2, '#ff9a40'], [0, 1.5, -0.9, 2, '#ff9a40']);
  A.wounds.flames.push([0, 1.05, 0.9, 1.1], [0, 1.1, -0.9, 1], [0.3, 0.9, 0.1, 0.7]); // it burns when it is let go
  A.wounds.smoke.push([0, 2, 0, 1.8]);
});
// ---------------- gunpowder
const rig = (A, hu, z, h, w, o = {}) => {
  // a mast with three square sails; h = height above the deck, w = width of the lowest
  const y0 = hu.yd,
    cut = A.hurt > 1 ? (o.stay ? 0.72 : 0.38) : A.hurt && o.weak ? 0.66 : 1,
    tone = o.tone || plain(K.linen);
  A.mast(0, z, y0, y0 + h * cut, 0.055 + w * 0.016);
  const L = o.levels || [[0.17, 0.44, 1, 0.92], [0.47, 0.73, 0.86, 0.7], [0.76, 0.95, 0.62, 0.48]]; // prettier-ignore
  L.forEach(([a, b, wa, wb], i) => {
    if (b > cut) return;
    A.yard(0, y0 + h * b + 0.03, z + 0.09, w * (wb + 0.1), 0.04 - i * 0.006);
    if (!(o.furl && i === 0))
      A.sail(0, z + 0.12, y0 + h * a, w * wa, y0 + h * b, w * wb, w * 0.17 * (1 - i * 0.14), i === (o.mark ?? 1) ? o.toneMark || tone : tone, {
        n: o.sn || 5,
        m: 3 - (i > 1 ? 1 : 0),
      });
  });
  if (cut === 1 && A.near) A.t(0.1, 0.16, 0.07, K.oak, 0, y0 + h * 0.45, z, 6);
  A.shrouds(hu, z, 0.08, y0 + h * Math.min(0.45, cut), 0.32, o.ropes ?? 3);
  if (cut < 1) A.l([0, y0 + h * cut, z], [w * 0.55, y0 + h * cut * 0.35, z + 0.3], 0.1, K.spar, 5);
  return y0 + h * cut;
};
const beak = (A, y, z, len, up) => A.l([0, y, z], [0, y + up, z + len], 0.13, K.spar, A.near ? 6 : 3);
SH.galleon = entry('Galleon', 'gunpowder', { w: 2.8, d: 8.5, h: 6.2 }, (A) => {
  const hu = A.hull({ L: 6.3, W: 2.05, n: 12, rows: [[-0.45], [0.12, K.tar], [0.5, K.oak], [0.62, A.W1], [0.95, K.oak], [1.05, K.gold]], bul: 0.18, inner: K.oak2, rail: K.pale, sb: 0.35, ss: 0.55, rb: 0.45, rs: 0.3, sw: 0.62, sl: 0.2, p: 2.6, tumble: 0.16 }); // prettier-ignore
  A.ports(hu, 0.25, 0.86, 0.56, 9, 0.13, { lid: K.red });
  const st = { bul: 0.14, rail: K.gold };
  A.castle(hu, 0, 0.36, 0.55, K.oak, { ...st, g: -0.05, band: A.W1 });
  A.castle(hu, 0, 0.24, 0.6, A.W1, { ...st, y0: hu.top, k: 0.95, g: -0.02, band: K.oak });
  A.group(() => A.castle(hu, 0, 0.21, 0.58, K.oak, { ...st, k: 0.9, g: -0.1, band: A.C1 }), 0, 0.55, -0.16);
  A.castle(hu, 0.8, 0.99, 0.5, K.oak, { ...st, g: 0.05, band: A.W1 });
  // the painted stern with its windows
  const zs = -3.33;
  if (A.near) {
    for (const [y, w, n] of [
      [1.32, 1.12, 5],
      [1.78, 1.0, 4],
    ]) {
      // prettier-ignore
      A.b(w + 0.12, 0.05, 0.12, K.gold, 0, y - 0.07, zs - 0.08 - (y - 1.3) * 0.25, { under: 1 });
      A.panes(0, y, zs - 0.09 - (y - 1.3) * 0.25, w, 0.26, n, PI);
    }
    A.t(0.2, 0.2, 0.05, K.gold, 0, 2.42, zs - 0.18, 10, { rx: -H });
    for (const k of [1, -1]) {
      A.l([k * 0.68, 0.9, zs + 0.02], [k * 0.6, 2.6, zs - 0.26], 0.08, K.gold);
      A.panes(k * 0.76, 1.3, -2.75, 0.55, 0.22, 3, k * H);
    }
  }
  A.lantern(0, 2.75, -3.55, 0.2);
  A.slab(
    [
      [2.9, 1.05],
      [4.05, 1.45],
      [4.1, 1.32],
      [3.0, 0.72],
    ],
    0.5,
    K.oak2,
    0,
    0.4,
  );
  A.near && A.ball(0.14, K.gold, 0, 1.5, 4.12, [0.8, 1, 1.4], 6, 4);
  beak(A, 1.45, 3.1, 1.6, 0.95);
  const X = { toneMark: crossed(K.linen, A.S1), ropes: 3 },
    m1 = rig(A, hu, 1.75, 4.6, 2.35, { ...X, weak: 1, levels: [[0.27, 0.58, 1, 0.9], [0.62, 0.9, 0.84, 0.62]] }), // prettier-ignore
    m2 = rig(A, hu, 0.05, 5.3, 2.8, { ...X, stay: 1, levels: [[0.2, 0.53, 1, 0.9], [0.57, 0.86, 0.84, 0.6]] }); // prettier-ignore
  A.sail(0, 4.15, 1.6, 1.15, 2.1, 1.05, 0.2, plain(K.linen), { n: 3, m: 2 });
  const mz = 1.4 + (A.hurt > 1 ? 1.3 : 3.1);
  A.mast(0, -2.0, 1.3, mz + 0.3, 0.07);
  if (A.hurt < 2) {
    A.l([0.08, 2.35, -1.1], [0.08, mz + 0.5, -3.0], 0.08, K.spar, 4);
    A.fore([[0.1, 2.35, -1.1], [0.1, 2.75, -3.1], [0.1, mz + 0.5, -3.0]], 0.3, K.linen, A.S1); // prettier-ignore
    A.flag('flag', [0, mz + 0.65, -2.0], 0.6, 0.28);
  }
  A.flag('flag2', [0, m2 + 0.3, 0.05], 1.1, 0.36, A.S1, A.S2, 1);
  A.near && A.l([0, m1, 1.75], [0, 2.4, 4.65], 0.022, K.rope);
  A.near && A.l([0, m2, 0.05], [0, m1 * 0.98, 1.75], 0.022, K.rope);
  A.wound(0.98, 0.45, 0.7, 0.26, H);
  A.wound(0.93, 0.75, -1.2, 0.3, H, 1.2);
  A.wound(0, 1.0, 1.1, 0.35, 0, 1.3, 1.2, 1);
});
const warship = (A, o) => {
  const { L, W, decks, s = 0.13 } = o,
    top = 0.42 + decks.length * 0.36,
    rows = [[-0.45], [0.06, K.copper], [0.24, K.black]];
  decks.forEach((n, i) => rows.push([0.24 + (i + 1) * 0.36 - 0.12, A.C2 === A.C1 ? K.buff : o.tone || K.buff], [0.24 + (i + 1) * 0.36, K.black]));
  rows.push([top, o.rail || A.C1]);
  const hu = A.hull({ L, W, n: 12, rows, bul: 0.17, inner: K.red, rail: K.black, sb: 0.2, ss: 0.24, rb: 0.32, rs: 0.22, sw: 0.7, sl: 0.18, p: 2.8, b: 0.6, tumble: 0.2, ...o.hull }); // prettier-ignore
  decks.forEach((n, i) => A.ports(hu, 0.13 + i * 0.01, 0.9, 0.24 + (i + 0.5) * 0.36 - 0.03, n, s, { lid: K.black }));
  A.castle(hu, 0, o.poop || 0.22, 0.34, K.black, { bul: 0.12, rail: A.C2, band: A.C1, g: -0.03, n: 3 });
  A.castle(hu, 0.8, 0.985, 0.16, K.black, { bul: 0.1, rail: A.C2, n: 3 });
  // stern gallery
  const z = -L / 2 - 0.12;
  if (A.near) {
    for (let i = 0; i < Math.min(2, decks.length); i++) {
      const y = top - 0.2 - i * 0.36,
        w = W * 0.56;
      A.b(w + 0.1, 0.05, 0.14, A.C2, 0, y - 0.08, z - 0.06, { under: 1 });
      A.panes(0, y - 0.02, z - 0.065 - (y - 0.7) * 0.1, w, 0.22, 5, PI);
      for (const k of [1, -1]) A.panes(k * (W * 0.345 + 0.02), y - 0.02, z + 0.4, 0.5, 0.2, 3, k * (H + 0.16));
    }
    A.slab([[z - 0.12, top + 0.32], [z - 0.12, top + 0.5], [z - 0.05, top + 0.5], [z - 0.05, top + 0.32]], W * 0.5, A.C2, 0, 0.5); // prettier-ignore
  }
  A.lantern(0, top + 0.5, z - 0.02, 0.15);
  A.slab(
    [
      [L / 2 - 0.05, top + 0.06],
      [L / 2 + 0.72, top + 0.26],
      [L / 2 + 0.66, top + 0.06],
      [L / 2 - 0.05, top - 0.4],
    ],
    0.34,
    K.black,
    0,
    0.5,
  );
  A.near && A.ball(0.12, A.C2, 0, top + 0.27, L / 2 + 0.7, [0.7, 1.2, 1], 6, 4);
  beak(A, top + 0.22, L / 2 - 0.1, L * 0.27, L * 0.1);
  if (A.near) {
    A.boatlet(0, hu.yd + 0.02, L * 0.09, 0.95, K.oak);
    for (const [zz, w] of [[L * 0.2, 0.4], [-L * 0.13, 0.5]]) A.b(w, 0.04, 0.35, K.tar, 0, hu.yd + 0.04, zz); // prettier-ignore
  }
  return hu;
};
const jibs = (A, z0, y0, z1, y1, zm, ym) => {
  // three-cornered sails from the foremast to the bowsprit
  for (let i = 0; i < 2; i++) {
    const a = 0.98 - i * 0.42,
      P = [0, y0 + (y1 - y0) * a, z0 + (z1 - z0) * a];
    A.fore([[0, P[1] + 0.05, P[2]], [0, y0 + 0.35 + 0.1 * i, z0 - 0.2 + i * -0.02 + (1 - i) * 0.55], [0, ym * (0.93 - i * 0.14), zm + 0.12]], 0.14, K.linen); // prettier-ignore
  }
};
SH.frigate = entry('Frigate', 'gunpowder', { w: 2.8, d: 9.1, h: 6.4 }, (A) => {
  const L = 7,
    hu = warship(A, { L, W: 1.72, decks: [13], poop: 0.2, tone: K.linen.replace('|6', '|1') }),
    T = { tone: plain(K.linen), toneMark: stripes(K.linen, A.S1), mark: 0 };
  const a = rig(A, hu, 2.0, 5.2, 2.5, { ...T, weak: 1 }),
    b = rig(A, hu, -0.1, 5.8, 2.75, { ...T, stay: 1 }),
    c = rig(A, hu, -2.05, 4.5, 2.0, { ...T, mark: 9, levels: [[0.4, 0.66, 0.86, 0.7], [0.7, 0.92, 0.66, 0.5]] }); // prettier-ignore
  A.near && A.l([0.05, 1.5, -2.1], [0.05, 1.75, -3.7], 0.07, K.spar);
  A.fore([[0.05, 1.55, -2.2], [0.05, 1.8, -3.65], [0.05, 3.1, -3.1], [0.05, 2.75, -2.15]], 0.16, K.linen, A.S1); // prettier-ignore
  jibs(A, 3.5, 1.05, 5.2, 1.65, 2.0, a);
  A.flag('flag', [0, 3.0, -3.55], 0.95, 0.52);
  A.flag('pennant', [0, b + 0.2, -0.1], 1.2, 0.18, A.S1, A.S2, 1);
  A.near && A.l([0, b, -0.1], [0, a * 0.8, 2.0], 0.02, K.rope) && A.l([0, c, -2.05], [0, b * 0.75, -0.1], 0.02, K.rope);
  A.wound(0.82, 0.42, 0.9, 0.24, H);
  A.wound(0.8, 0.5, -1.1, 0.26, H, 1.2);
  A.wound(0.1, 0.62, 1.2, 0.3, 0, 1.2, 1.2, 1);
});
SH.line = entry('Ship of the line', 'gunpowder', { w: 3.5, d: 10.7, h: 8 }, (A) => {
  const L = 8.2,
    hu = warship(A, { L, W: 2.35, decks: [12, 12, 10], poop: 0.27, s: 0.13 }),
    T = { tone: plain(K.linen), mark: 1, toneMark: crossed(K.linen, A.S1), ropes: 2, sn: 5 };
  const a = rig(A, hu, 2.4, 6.0, 3.0, { ...T, weak: 1 });
  const b = rig(A, hu, -0.1, 6.7, 3.4, { ...T, stay: 1 });
  rig(A, hu, -2.5, 5.0, 2.3, { ...T, mark: 9, levels: [[0.38, 0.64, 0.9, 0.74], [0.68, 0.9, 0.7, 0.5]] }); // prettier-ignore
  A.fore([[0.05, 2.4, -2.65], [0.05, 2.6, -4.45], [0.05, 4.1, -3.7], [0.05, 3.7, -2.6]], 0.2, K.linen, A.S1); // prettier-ignore
  jibs(A, 4.1, 1.8, 6.1, 2.55, 2.4, a);
  A.flag('flag', [0, 3.6, -4.3], 1.2, 0.66);
  A.flag('pennant', [0, b + 0.2, -0.1], 1.5, 0.2, A.S1, A.S2, 1);
  A.wound(1.13, 0.42, 1.2, 0.28, H);
  A.wound(1.04, 0.85, -0.5, 0.34, H, 1.3);
  A.wound(1.02, 1.05, -2.1, 0.26, H, 1);
  A.wound(0, 1.4, 1.5, 0.4, 0, 1.4, 1.4, 1);
});
SH.ketch = entry('Bomb ketch', 'gunpowder', { w: 2.3, d: 6.6, h: 4.5 }, (A) => {
  const L = 4.8,
    hu = A.hull({ L, W: 1.75, n: 11, rows: [[-0.4], [0.05, K.copper], [0.34, K.black], [0.5, A.C1], [0.7, K.oak]], bul: 0.16, inner: K.red, rail: K.black, sb: 0.25, ss: 0.3, rb: 0.35, rs: 0.2, sw: 0.7, sl: 0.2, p: 2.6 }); // prettier-ignore
  A.ports(hu, 0.18, 0.4, 0.42, 3, 0.12, { lid: null });
  A.castle(hu, 0, 0.24, 0.32, K.oak, { bul: 0.12, rail: A.C2, band: A.C1 });
  A.near && A.panes(0, 0.75, -2.56, 0.85, 0.2, 4, PI);
  // two great mortars in their pits, where a foremast would stand
  for (const [i, z] of [0.75, 1.5].entries()) {
    A.t(0.4 - i * 0.06, 0.4 - i * 0.06, 0.05, K.oak2, 0, hu.yd + 0.01, z, 10);
    A.part('mortar' + (i + 1), 'turret', [0, hu.yd + 0.06, z], 'y', () => {
      A.b(0.42, 0.16, 0.42, K.oak, 0, 0, 0, { tw: 0.85, td: 0.85 });
      A.t(0.17, 0.2, 0.46, K.black, 0, 0.12, -0.06, 10, { rx: 0.6, in: 0.2 });
      A.near && A.t(0.23, 0.23, 0.07, K.iron, 0, 0.42, 0.17, 10, { rx: 0.6, open: 1 });
    });
    if (A.near) for (const k of [1, -1]) A.t(0.05, 0.05, 0.06, K.black, k * 0.52, hu.yd, z - 0.1, 5), A.ball(0.08, K.black, k * 0.5, hu.yd + 0.07, z + 0.15, [1, 1, 1], 5, 3); // prettier-ignore
  }
  const b = rig(A, hu, -0.25, 4.0, 2.3, { toneMark: stripes(K.linen, A.S1), mark: 0, stay: 1, levels: [[0.24, 0.58, 1, 0.86], [0.63, 0.9, 0.78, 0.55]] }); // prettier-ignore
  A.mast(0, -1.75, 0.6, A.hurt > 1 ? 1.6 : 3.3, 0.06);
  A.fore([[0.05, 1.35, -1.85], [0.05, 1.45, -3.0], [0.05, 2.95, -2.55], [0.05, 2.6, -1.8]], 0.16, K.linen, A.S1); // prettier-ignore
  beak(A, 0.95, 2.3, 1.25, 0.4);
  A.fore(
    [
      [0, 1.35, 3.4],
      [0, 1.6, 0.35],
      [0, 3.6, -0.1],
    ],
    0.2,
    K.linen,
  );
  A.lantern(0, 1.15, -2.5, 0.12);
  A.flag('flag', [0, b + 0.35, -0.25], 0.8, 0.34);
  A.wound(0.84, 0.35, 0.3, 0.24, H);
  A.wound(-0.1, 0.6, -0.9, 0.28, 0, 1.1, 1, 1);
});
// a thick plate with an outline of [x, z], its top at y
Pile.prototype.plate = function (pts, y, h, top, side, { inset = 1, under = 0 } = {}) {
  let s = 0;
  pts.forEach((p, i) => (s += p[0] * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * p[1]));
  if (s > 0) pts = [...pts].reverse();
  this.flat(pts, y, top);
  const f = free();
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length],
      l = Math.hypot(p[0] - q[0], p[1] - q[1]);
    f.quad([p[0] * inset, y - h, p[1], 0, 0], [q[0] * inset, y - h, q[1], l, 0], [q[0], y, q[1], l, h], [p[0], y, p[1], 0, h]);
  });
  this.mesh(f, side);
  if (under) for (let i = 1; i < pts.length - 1; i++) {
    const g = free(), P = (p) => [p[0] * inset, y - h, p[1], p[0], p[1]]; // prettier-ignore
    g.tri(P(pts[0]), P(pts[i + 1]), P(pts[i]));
    this.mesh(g, side);
  } // prettier-ignore
};
const sidewheel = (A, id, x, y, z, r, w) => {
  A.part(id, 'wheel', [x, y, z], 'x', () => {
    const n = A.near ? 10 : 6;
    for (let i = 0; i < n; i++) {
      const q = (i / n) * 2 * PI,
        c = Math.cos(q),
        s = Math.sin(q);
      A.group(() => A.b(w, r * 0.3, 0.05, K.red, 0, r * 0.72, 0, { under: 1 }), 0, 0, 0, 0, q);
      if (A.near) for (const k of [1, -1]) A.l([k * w * 0.42, 0, 0], [k * w * 0.42, c * r * 0.95, s * r * 0.95], 0.04, K.black);
    }
    if (A.near)
      for (const k of [1, -1]) A.group(() => A.t(r * 0.97, r * 0.97, 0.03, K.red, 0, -0.015, 0, 12, { open: 1 }), k * w * 0.42, 0, 0, 0, 0, H);
  });
};
// ---------------- industrial
SH.gunboat = entry('Steam gunboat', 'industrial', { w: 1.5, d: 5.8, h: 3 }, (A) => {
  const hu = A.hull({ L: 5.4, W: 1.4, n: 11, rows: [[-0.35], [0.05, K.weed], [0.42, K.black], [0.52, A.C1], [0.68, K.white]], bul: 0.14, inner: K.buff, deck: K.pale, rail: K.oak, sb: 0.18, ss: 0.1, rb: 0.1, rs: 0.5, sw: 0.4, sl: 0.15, p: 2.4 }); // prettier-ignore
  A.b(0.85, 0.34, 1.5, K.white, 0, 0.54, -0.55);
  A.b(0.95, 0.05, 1.65, K.oak, 0, 0.88, -0.55, { under: 1 });
  A.near && [1, -1].forEach((k) => A.panes(k * 0.43, 0.62, -0.55, 1.2, 0.16, 5, k * H));
  A.b(0.72, 0.36, 0.5, K.oak, 0, 0.93, 0.0);
  A.b(0.85, 0.05, 0.65, A.C1, 0, 1.29, 0.0, { under: 1 });
  A.near && A.panes(0, 1.04, 0.252, 0.6, 0.18, 3, 0);
  A.funnel(0, -0.65, 0.9, 0.17, 1.35, K.black, { oval: 1, n: 10 });
  A.part('bow_gun', 'turret', [0, 0.6, 1.45], 'y', () => {
    A.t(0.3, 0.26, 0.1, K.grey2, 0, 0, 0, 9);
    A.b(0.3, 0.16, 0.5, K.iron, 0, 0.1, -0.05);
    A.z(0.115, 0.06, 1.05, K.black, 0, 0.32, -0.35, 8, 0.07);
    A.b(0.62, 0.36, 0.06, K.buff, 0, 0.12, 0.12, { sz: -0.08 });
  });
  A.part('stern_gun', 'turret', [0, 0.58, -1.95], 'y', () => {
    A.t(0.2, 0.18, 0.12, K.iron, 0, 0, 0, 7);
    A.z(0.07, 0.04, 0.7, K.black, 0, 0.2, -0.2, 6, 0.06);
  }, { ry: PI, small: 1 }); // prettier-ignore
  A.mast(0, 0.55, 0.55, A.hurt > 1 ? 1.4 : 3.0, 0.045);
  A.mast(0, -1.5, 0.55, 2.4, 0.04);
  if (A.near) {
    if (A.hurt < 2) A.yard(0, 2.35, 0.6, 1.0, 0.03);
    A.l([0, 2.9, 0.55], [0, 0.95, 2.75], 0.018, K.rope);
    A.l([0, 2.9, 0.55], [0, 2.4, -1.5], 0.018, K.rope);
    A.boatlet(0.52, 0.86, -1.3, 0.75, K.white);
    A.boatlet(-0.52, 0.86, -1.3, 0.75, K.white);
  }
  A.fore([[0, 1.1, -1.55], [0, 1.15, -2.7], [0, 2.3, -1.55]], 0.08, K.linen, A.S1); // prettier-ignore
  A.flag('flag', [0, 1.35, -2.55], 0.55, 0.32);
  A.near && A.l([0, 0.6, -2.55], [0, 1.38, -2.55], 0.03, K.spar);
  A.lantern(0, 1.55, 0.5, 0.09);
  A.wound(0.66, 0.35, 0.5, 0.22, H);
  A.wound(0.1, 0.92, -1.1, 0.26, 0, 1.2, 1.2, 1);
});
SH.ironclad = entry('Ironclad', 'industrial', { w: 2.1, d: 8.4, h: 4 }, (A) => {
  // a low iron hull that leans inward, a ram, two round towers and a battery between them
  const hu = A.hull({ L: 7.4, W: 2.1, n: 12, rows: [[-0.4], [0.02, K.weed], [0.3, K.iron], [0.38, A.C1], [0.6, K.iron]], deck: '#8a6f4d|1', sb: 0.05, ss: 0.05, rb: -0.75, rs: 0.5, sw: 0.5, sl: 0.2, p: 2.6, tumble: 0.28, belly: 0.3 }); // prettier-ignore
  A.z(0.16, 0.05, 0.7, K.iron, 0, 0.02, 3.7, 6);
  // the armoured house, sloping
  A.b(1.72, 0.55, 2.5, K.rust, 0, 0.58, 0, { tw: 0.68, td: 0.86 });
  A.b(1.22, 0.06, 2.2, K.iron, 0, 1.13, 0);
  if (A.near) {
    for (const k of [1, -1]) {
      for (let i = 0; i < 4; i++) A.group(() => { A.b(0.22, 0.2, 0.06, K.black, 0, -0.1, 0.0); A.z(0.075, 0.06, 0.34, K.black, 0, 0.0, 0.0, 6); }, k * 0.73, 0.84, -0.84 + i * 0.56, k * H); // prettier-ignore
      for (let i = 0; i < 6; i++) A.group(() => A.b(0.03, 0.56, 0.05, K.iron, 0, 0, 0, { tw: 1 }), k * 0.86, 0.58, -1.15 + i * 0.46, 0, 0, k * 0.46); // plate seams
    }
  }
  const tower = (id, z, back) =>
    A.part(id, 'turret', [0, 0.6, z], 'y', () => {
      A.t(0.62, 0.6, 0.5, K.iron, 0, 0, 0, 14);
      A.near && A.t(0.64, 0.64, 0.07, A.C1, 0, 0.36, 0, 14, { open: 1 });
      A.near && A.t(0.18, 0.16, 0.12, K.rust, 0, 0.5, -0.15, 7);
      for (const k of [1, -1]) A.z(0.13, 0.085, 1.1, K.black, k * 0.24, 0.24, 0.35, 7), A.near && A.z(0.11, 0.11, 0.08, K.iron, k * 0.24, 0.24, 1.4, 7); // prettier-ignore
    }, { ry: back ? PI : 0 }); // prettier-ignore
  tower('tower1', 2.05, 0);
  tower('tower2', -2.05, 1);
  A.funnel(0, -0.35, 1.15, 0.24, 1.7, K.buff, { oval: 1.15, n: 12 });
  A.b(1.7, 0.06, 0.45, K.oak, 0, 1.55, 0.72, { under: 1 }); // the bridge
  if (A.near) for (const k of [1, -1]) A.l([k * 0.75, 1.15, 0.72], [k * 0.75, 1.56, 0.72], 0.05, K.iron), A.b(1.7, 0.03, 0.02, K.brass, 0, 1.76, 0.72 + k * 0.21), A.l([k * 0.83, 1.6, 0.72 + 0.2], [k * 0.83, 1.77, 0.72 + 0.2], 0.03, K.brass); // prettier-ignore
  A.t(0.24, 0.24, 0.32, K.iron, 0, 1.6, 0.72, 8);
  A.mast(0, 1.05, 1.1, A.hurt > 1 ? 1.9 : 4.0, 0.07, K.buff);
  A.hurt < 2 && A.t(0.17, 0.22, 0.2, K.buff, 0, 2.75, 1.05, 8, { in: 0.1 });
  A.mast(0, -1.1, 1.1, 3.3, 0.06, K.buff);
  if (A.near) {
    A.hurt < 2 && A.yard(0, 3.3, 1.1, 1.1, 0.03);
    for (const k of [1, -1]) A.l([k * 0.55, 1.15, 0.8], [0, 2.7, 1.05], 0.02, K.rope), A.l([k * 0.55, 1.15, -1.0], [0, 2.7, -1.1], 0.02, K.rope); // prettier-ignore
    A.boatlet(0.6, 1.22, -0.65, 0.85, K.white);
    A.boatlet(-0.6, 1.22, -0.65, 0.85, K.white);
    for (const z of [3.1, -3.1]) A.t(0.07, 0.07, 0.14, K.black, 0.25, 0.62, z, 5), A.t(0.07, 0.07, 0.14, K.black, -0.25, 0.62, z, 5); // prettier-ignore
  }
  A.flag('flag', [0, 1.55, -3.65], 0.8, 0.45);
  A.near && A.l([0, 0.6, -3.65], [0, 1.6, -3.65], 0.04, K.spar);
  A.lights.push([0, 1.8, 0.72, 0.4, '#ffb45a']);
  A.wound(0.98, 0.3, 1.0, 0.27, H);
  A.wound(0.76, 0.8, -0.3, 0.28, H, 1.2);
  A.wound(0, 0.62, -3.0, 0.3, 0, 1.1, 1.2, 1);
});
SH.paddler = entry('Paddle transport', 'industrial', { w: 3, d: 7.6, h: 3.7 }, (A) => {
  const hu = A.hull({ L: 7.2, W: 1.7, n: 11, rows: [[-0.35], [0.05, K.weed], [0.45, K.black], [0.53, K.gold], [0.72, K.white]], bul: 0.1, inner: K.white, deck: K.pale, rail: K.oak, sb: 0.22, ss: 0.15, rb: 0.15, rs: 0.4, sw: 0.5, sl: 0.15, p: 2.2 }); // prettier-ignore
  A.b(1.5, 0.42, 4.7, K.white, 0, 0.62, -0.35);
  A.b(1.75, 0.05, 5.1, K.pale, 0, 1.04, -0.35, { under: 1 });
  A.b(1.2, 0.36, 3.3, K.white, 0, 1.09, -0.5);
  A.b(1.4, 0.05, 3.6, A.C1, 0, 1.45, -0.5, { under: 1 });
  A.b(0.7, 0.36, 0.55, K.white, 0, 1.5, 0.75);
  A.b(0.85, 0.05, 0.7, A.C1, 0, 1.86, 0.75, { under: 1 });
  if (A.near) {
    A.panes(0, 1.6, 1.03, 0.6, 0.18, 3, 0);
    for (const k of [1, -1]) {
      A.panes(k * 0.755, 0.74, -1.75, 1.8, 0.2, 6, k * H);
      A.panes(k * 0.755, 0.74, 1.3, 1.1, 0.2, 4, k * H);
      A.panes(k * 0.605, 1.18, -0.5, 3.0, 0.18, 9, k * H);
      for (let i = 0; i < 7; i++) A.l([k * 0.84, 1.08, -2.8 + i * 0.82], [k * 0.84, 1.24, -2.8 + i * 0.82], 0.025, K.white);
      A.b(0.02, 0.025, 5.0, K.white, k * 0.84, 1.23, -0.35, { under: 1 });
    }
  }
  // wheels under round boxes
  for (const k of [1, -1]) {
    sidewheel(A, k > 0 ? 'wheel_right' : 'wheel_left', k * 1.18, 0.55, 0.15, 0.82, 0.48);
    const n = A.near ? 9 : 4,
      f = free(),
      r = 0.95,
      P = (i, x, R = r) => [k * x, 0.62 + Math.sin((i / n) * PI) * R, 0.15 + Math.cos((i / n) * PI) * R];
    for (let i = 0; i < n; i++) {
      const a = [P(i, 0.85), P(i, 1.48), P(i + 1, 1.48), P(i + 1, 0.85)];
      f.quad(...(k > 0 ? a : a.reverse()));
      const b = [P(i, 1.48), P(i, 1.48, 0.62), P(i + 1, 1.48, 0.62), P(i + 1, 1.48)];
      f.quad(...(k > 0 ? b : b.reverse()));
    }
    A.mesh(f, K.white);
    if (A.near) {
      const g = free();
      for (let i = 1; i < 9; i += 2) {
        const b = [P(i, 1.49, 0.9), P(i, 1.49, 0.66), P(i + 1, 1.49, 0.66), P(i + 1, 1.49, 0.9)];
        g.quad(...(k > 0 ? b : b.reverse()));
      }
      A.mesh(g, A.C1);
      const h = free();
      for (let i = 0; i < 9; i++) {
        const b = [P(i, 1.485, 0.62), [k * 1.485, 0.62, 0.15], P(i + 1, 1.485, 0.62)];
        if (i % 3 === 1) h.tri(...(k > 0 ? b : b.reverse()));
      }
      A.mesh(h, A.C2);
    }
  }
  A.funnel(0, -0.35, 1.48, 0.2, 1.75, K.black, { oval: 1, n: 10 });
  A.funnel(0, -1.45, 1.48, 0.2, 1.75, K.black, { oval: 1, n: 10 });
  if (A.near) {
    A.boatlet(0.75, 1.5, -2.0, 0.8, K.white);
    A.boatlet(-0.75, 1.5, -2.0, 0.8, K.white);
    for (const [x, z, s] of [[0.3, 2.7, 0.3], [-0.25, 2.55, 0.36], [0.05, 3.0, 0.24]]) A.b(s, s * 0.8, s, K.oak, x, 0.62, z, { ry: x }); // prettier-ignore
  }
  A.mast(0, 1.9, 0.6, A.hurt > 1 ? 1.7 : 3.7, 0.05);
  A.mast(0, -2.7, 0.6, 3.0, 0.045);
  A.near && A.hurt < 2 && A.l([0, 3.6, 1.9], [0, 1.1, 3.6], 0.018, K.rope) && A.l([0, 3.6, 1.9], [0, 2.95, -2.7], 0.018, K.rope);
  A.flag('flag', [0, 1.8, -3.5], 0.8, 0.45);
  A.near && A.l([0, 0.7, -3.5], [0, 1.85, -3.5], 0.035, K.spar);
  A.flag('pennant', [0, 2.95, -2.7], 0.6, 0.22, A.S2, A.S1, 1);
  A.lights.push([0, 1.7, 1.2, 0.5, '#ffb45a'], [0, 1.2, -2.6, 0.5, '#ffb45a']);
  A.wound(0.8, 0.45, 2.2, 0.24, H);
  A.wound(0.62, 1.1, -1.1, 0.3, H, 1.3);
  A.wound(0, 1.5, -0.9, 0.35, 0, 1.4, 1.4, 1);
});
// ---------------- world wars
const DAZ = '#3d4c58|0'; // the second grey of the painted camouflage
const camo = (A, hu, list) => {
  // slanting patches on the hull's sides
  if (!A.near) return;
  for (const [t0, t1, sh, c, y0 = 0.12, y1 = hu.top] of list)
    for (const k of [1, -1]) {
      const f = free(),
        n = 2,
        P = (t, y) => {
          const a = hu.at(clamp(t + (sh * (y - y0)) / (y1 - y0), 0.01, 0.985), y);
          return [k * (a[0] + 0.012), a[1], a[2], a[1], a[2]];
        };
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < n; j++) {
          const a = t0 + ((t1 - t0) * i) / 3,
            b = t0 + ((t1 - t0) * (i + 1)) / 3,
            u = y0 + ((y1 - y0) * j) / n,
            v = y0 + ((y1 - y0) * (j + 1)) / n,
            q = [P(b, u), P(a, u), P(a, v), P(b, v)];
          f.quad(...(k > 0 ? q : q.reverse()));
        }
      A.mesh(f, c);
    }
};
const steelHull = (A, o) =>
  A.hull({ n: 12, rows: [[-0.4], [0.05, K.weed], [0.13, K.dk], [o.top - 0.12, o.c || K.grey], [o.top, A.C1]], deck: K.dgrey, sb: 0.3, ss: 0.02, rb: 0.45, rs: 0.1, sw: 0.72, sl: 0.3, p: 1.9, b: 0.42, lb: 0.28, ...o }); // prettier-ignore
const aa = (A, l) => A.near && l.forEach(([x, y, z, s = 1], i) => A.flak('flak' + (i + 1), x, y, z, s, 2, x > 0.01 ? 0.7 : x < -0.01 ? -0.7 : 0));
SH.destroyer = entry('Destroyer', 'worldwar', { w: 1.2, d: 7.9, h: 3.4 }, (A) => {
  const hu = steelHull(A, { L: 7.6, W: 1.2, top: 0.5, sw: 0.75 });
  camo(A, hu, [[0.2, 0.32, 0.08, DAZ], [0.52, 0.66, -0.1, DAZ]]); // prettier-ignore
  A.castle(hu, 0.62, 0.985, 0.26, K.grey, { deck: K.dgrey, n: 4, g: 0.05 });
  A.turret('gun1', 0, 0.84, 2.35, 0, 0.42, 0.5, 0.26, 1, 0.75, 0.05);
  A.b(0.5, 0.3, 0.6, K.grey, 0, 0.74, 1.72);
  A.turret('gun2', 0, 1.06, 1.75, 0, 0.42, 0.5, 0.26, 1, 0.75, 0.05);
  // bridge
  A.b(0.78, 0.62, 0.7, K.grey, 0, 0.74, 1.05, { td: 0.9 });
  A.b(0.9, 0.2, 0.55, K.pale2, 0, 1.36, 1.02, { under: 1 });
  A.near && A.panes(0, 1.4, 1.3, 0.8, 0.12, 5, 0, K.glass);
  A.b(0.4, 0.2, 0.35, K.grey, 0, 1.56, 0.95);
  A.tripod(0, 0.65, 1.3, A.hurt > 1 ? 0.6 : 1.5, 0.5);
  A.hurt < 2 && A.radar('radar', 0, 2.8, 0.65, 0.42, 0.18);
  A.b(0.62, 0.28, 2.6, K.grey, 0, 0.5, -0.65);
  A.funnel(0, 0.1, 0.75, 0.19, 0.95, K.grey, { rake: 0.16, oval: 1.6 });
  A.funnel(0, -0.95, 0.75, 0.19, 0.85, K.grey, { rake: 0.16, oval: 1.6 });
  for (const [i, z] of [-0.42, -1.55].entries())
    A.part('tubes' + (i + 1), 'turret', [0, 0.8, z], 'y', () => {
      A.t(0.2, 0.2, 0.06, K.grey2, 0, 0, 0, 7);
      for (const x of A.near ? [-0.15, 0, 0.15] : [0]) A.z(0.06, 0.06, 0.85, K.steel, x, 0.12, -0.42, 6);
    }, { ry: H * 0.98 }); // prettier-ignore
  A.b(0.45, 0.34, 0.45, K.grey, 0, 0.5, -2.05);
  A.turret('gun3', 0, 0.84, -2.05, 1, 0.42, 0.5, 0.26, 1, 0.75, 0.05);
  A.turret('gun4', 0, 0.52, -2.8, 1, 0.42, 0.5, 0.26, 1, 0.75, 0.05);
  if (A.near) for (const k of [1, -1]) for (let i = 0; i < 3; i++) A.t(0.05, 0.05, 0.12, K.dk, k * 0.28, 0.5, -3.3 - i * 0.12, 6); // depth charges
  for (const k of [1, -1]) A.boatlet(k * 0.48, 0.76, 0.45, 0.6, K.grey2);
  aa(A, [[0.3, 0.78, -1.25], [-0.3, 0.78, -1.25]]); // prettier-ignore
  A.flag('flag', [0, 1.15, -3.55], 0.5, 0.28);
  A.near && A.l([0, 0.5, -3.55], [0, 1.18, -3.55], 0.025, K.steel);
  A.rails(hu, 0.05, 0.55, 4);
  A.lights.push([0, 1.5, 1.4, 0.3, '#ffd9a0']);
  A.wound(0.58, 0.25, 0.4, 0.22, H);
  A.wound(0.2, 0.8, -0.5, 0.28, 0, 1.2, 1.3, 1);
});
SH.cruiser = entry('Cruiser', 'worldwar', { w: 1.7, d: 9.9, h: 4.4 }, (A) => {
  const hu = steelHull(A, { L: 9.6, W: 1.65, top: 0.62 });
  camo(A, hu, [[0.14, 0.26, 0.08, DAZ], [0.44, 0.56, 0.1, DAZ], [0.72, 0.8, -0.08, DAZ]]); // prettier-ignore
  const T = [0.74, 0.78, 0.3, 3, 1.0, 0.055];
  A.turret('gun1', 0, 0.74, 3.05, 0, ...T);
  A.b(0.8, 0.3, 0.9, K.grey, 0, 0.62, 2.05);
  A.turret('gun2', 0, 0.98, 2.1, 0, ...T);
  A.b(1.1, 0.34, 4.6, K.grey, 0, 0.62, -0.3);
  A.b(0.9, 0.6, 0.85, K.grey, 0, 0.94, 1.2, { td: 0.85, sz: -0.04 });
  A.b(1.05, 0.22, 0.7, K.pale2, 0, 1.54, 1.12, { under: 1 });
  A.near && A.panes(0, 1.59, 1.475, 0.95, 0.13, 6, 0, K.glass);
  A.b(0.5, 0.36, 0.45, K.grey, 0, 1.76, 1.05);
  A.b(0.85, 0.12, 0.14, K.grey2, 0, 2.12, 1.05, { under: 1 }); // range finder
  A.tripod(0, 0.5, 1.0, A.hurt > 1 ? 1 : 2.4, 0.6);
  A.hurt < 2 && A.radar('radar', 0, 3.4, 0.5, 0.55, 0.26);
  A.funnel(0, -0.1, 0.95, 0.25, 1.25, K.grey, { rake: 0.12, oval: 1.7 });
  A.funnel(0, -1.45, 0.95, 0.25, 1.15, K.grey, { rake: 0.12, oval: 1.5 });
  A.tripod(0, -2.1, 0.95, 1.5, 0.5);
  // a scout plane on its catapult
  A.b(0.12, 0.1, 1.5, K.grey2, 0.35, 0.96, -0.75, { ry: 0.5 });
  A.plane(0.4, 1.04, -0.78, 0.5, 0.95, 0, K.steel);
  A.b(0.75, 0.34, 0.7, K.grey, 0, 0.62, -2.75);
  A.turret('gun3', 0, 0.98, -2.7, 1, ...T);
  A.turret('gun4', 0, 0.64, -3.65, 1, ...T);
  aa(A, [[0.6, 0.7, 0.9], [-0.6, 0.7, 0.9], [0.6, 0.7, -0.8], [-0.6, 0.7, -0.8], [0.6, 0.7, -1.9], [-0.6, 0.7, -1.9]]); // prettier-ignore
  A.near && [1, -1].forEach((k) => A.boatlet(k * 0.62, 1.0, 0.35, 0.8, K.white2));
  A.flag('flag', [0, 1.4, -4.6], 0.65, 0.36);
  A.near && A.l([0, 0.62, -4.6], [0, 1.43, -4.6], 0.03, K.steel);
  A.rails(hu, 0.04, 0.3, 3);
  A.lights.push([0, 1.7, 1.5, 0.3, '#ffd9a0']);
  A.wound(0.8, 0.3, 1.3, 0.26, H);
  A.wound(0.8, 0.35, -1.6, 0.3, H, 1.2);
  A.wound(0, 0.98, -0.8, 0.36, 0, 1.4, 1.5, 1);
});
SH.battleship = entry('Battleship', 'worldwar', { w: 2.6, d: 13, h: 4.7 }, (A) => {
  const hu = steelHull(A, { L: 12.6, W: 2.6, top: 0.72, p: 1.8, b: 0.45, sb: 0.42, rb: 0.5, deck: '#7d6242|1', draft: 0.45 });
  camo(A, hu, [[0.12, 0.24, 0.07, DAZ], [0.4, 0.5, 0.08, DAZ], [0.68, 0.78, -0.07, DAZ]]); // prettier-ignore
  const T = [1.25, 1.4, 0.42, 3, 1.7, 0.1];
  A.t(0.6, 0.6, 0.14, K.grey2, 0, 0.72, 3.9, 12);
  A.turret('gun1', 0, 0.87, 3.9, 0, ...T);
  A.t(0.6, 0.6, 0.52, K.grey2, 0, 0.72, 2.35, 12);
  A.turret('gun2', 0, 1.25, 2.35, 0, ...T);
  A.b(1.7, 0.42, 4.6, K.grey, 0, 0.72, -0.55);
  A.b(1.25, 0.34, 3.8, K.grey, 0, 1.14, -0.45);
  // the great tower
  A.b(1.05, 0.72, 0.95, K.grey, 0, 1.2, 1.0, { tw: 0.85, td: 0.85, sz: -0.05 });
  A.b(1.15, 0.2, 0.85, K.pale2, 0, 1.92, 0.95, { under: 1 });
  A.near && A.panes(0, 1.96, 1.38, 1.05, 0.13, 7, 0, K.glass);
  A.b(0.72, 0.75, 0.62, K.grey, 0, 2.12, 0.88, { tw: 0.75, td: 0.8 });
  A.b(0.82, 0.18, 0.62, K.pale2, 0, 2.87, 0.85, { under: 1 });
  A.t(0.22, 0.2, 0.3, K.grey, 0, 3.05, 0.85, 8);
  A.b(1.35, 0.15, 0.18, K.grey2, 0, 3.3, 0.85, { under: 1 });
  if (A.hurt < 2) {
    A.l([0, 3.3, 0.6], [0, 4.7, 0.45], 0.06, K.grey2);
    A.radar('radar', 0, 3.5, 0.85, 0.8, 0.34);
    A.near && A.yard(0, 4.1, 0.52, 0.9, 0.02, K.grey2);
  }
  A.funnel(0, -0.25, 1.45, 0.34, 1.45, K.grey, { rake: 0.08, oval: 1.6, n: 12 });
  A.funnel(0, -1.65, 1.45, 0.32, 1.3, K.grey, { rake: 0.08, oval: 1.4, n: 12 });
  A.b(0.6, 0.55, 0.6, K.grey, 0, 1.45, -2.45, { tw: 0.8, td: 0.8 });
  A.tripod(0, -2.45, 1.95, 1.6, 0.5);
  A.t(0.6, 0.6, 0.16, K.grey2, 0, 0.72, -3.95, 12);
  A.turret('gun3', 0, 0.89, -3.95, 1, ...T);
  for (const k of [1, -1]) for (const [i, z] of [0.75, -0.45, -1.65].entries()) {
    A.near && A.t(0.24, 0.24, 0.12, K.grey2, k * 0.98, 0.72, z, 8);
    A.part((k > 0 ? 'side_right' : 'side_left') + (i + 1), 'turret', [k * 0.98, 0.84, z], 'y', () => A.house(0.4, 0.44, 0.24, 2, 0.5, 0.035), { ry: k * H, small: 1 }); // prettier-ignore
  } // prettier-ignore
  aa(A, [[0.55, 1.5, 0.1], [-0.55, 1.5, 0.1], [0.55, 1.5, -1.05], [-0.55, 1.5, -1.05]]); // prettier-ignore
  A.near && [1, -1].forEach((k) => A.boatlet(k * 0.68, 1.16, -2.35, 0.9, K.white2));
  A.plane(0.55, 0.84, -5.4, 0.8, 1, 0, K.steel);
  A.b(0.12, 0.1, 1.4, K.grey2, 0.5, 0.74, -5.4, { ry: 0.8 });
  A.flag('flag', [0, 1.75, -6.0], 0.85, 0.48);
  A.near && A.l([0, 0.7, -6.0], [0, 1.78, -6.0], 0.035, K.steel);
  A.lights.push([0, 2.1, 1.5, 0.4, '#ffd9a0']);
  A.wound(1.27, 0.32, 1.9, 0.32, H);
  A.wound(1.29, 0.4, -1.4, 0.36, H, 1.2);
  A.wound(0.2, 1.5, -1.0, 0.42, 0, 1.6, 1.8, 1);
});
const boatOf = (A, L, r, c, o = {}) => {
  A.hulls.push({ L, W: 2 * r * (o.flat || 1), x: 0 });
  // a submarine's body: round, pointed at both ends, lying low
  const pr = (o.pr || [[0.02, -0.5], [0.5, -0.4], [0.9, -0.22], [1, 0], [1, 0.28], [0.82, 0.42], [0.45, 0.48], [0, 0.5]]).map(([a, z]) => [Math.max(0, a * r), z * L]); // prettier-ignore
  const n = A.near ? 14 : 6,
    P = A.near ? pr : pr.filter((_, i) => i % 2 === 0 || i === pr.length - 1),
    g = lathe(P, n);
  g.rotateX(H);
  g.scale(o.flat || 1, 1, 1);
  g.translate(0, o.y ?? 0.02, 0);
  return A.mesh(g, c);
};
SH.submarine = entry('Submarine', 'worldwar', { w: 1.3, d: 6.4, h: 1.9 }, (A) => {
  boatOf(A, 6.4, 0.42, K.grey2, { y: 0.02, flat: 1.15 });
  // the narrow deck on top and the fin
  A.plate([[0.05, 3.15], [0.24, 2.3], [0.3, 0.8], [0.3, -1.4], [0.16, -2.6], [0.03, -3.05], [-0.03, -3.05], [-0.16, -2.6], [-0.3, -1.4], [-0.3, 0.8], [-0.24, 2.3], [-0.05, 3.15]].filter((_, i) => A.near || i % 2 === 0), 0.52, 0.26, '#5c4b38|1', K.grey, { inset: 1.15 }); // prettier-ignore
  A.slab([[-0.75, 0.5], [0.62, 0.5], [0.52, 1.12], [-0.45, 1.12]], 0.44, K.grey, 0, 0.8);
  A.near && A.b(0.46, 0.16, 0.7, A.C1, 0, 0.98, 0.12, { tw: 0.92, td: 0.95 });
  A.near && A.b(0.24, 0.02, 0.4, K.black, 0, 1.13, 0.15);
  for (const [z, h] of A.near ? [[0.02, 0.75], [-0.18, 0.55]] : [[0, 0.7]]) A.l([0, 1.1, z], [0, 1.1 + h, z], 0.05, K.dk, 4); // prettier-ignore
  if (A.near) {
    A.b(0.07, 0.07, 0.12, K.dk, 0, 1.82, 0.04, { under: 1 });
    A.l([0, 1.05, 0.45], [0, 0.58, 3.0], 0.018, K.dk);
    A.l([0, 1.0, -0.5], [0, 0.56, -2.9], 0.018, K.dk);
    for (const k of [1, -1]) A.slab([[1.95, 0.24], [2.45, 0.24], [2.4, 0.28], [1.98, 0.28]], 0.42, K.grey2, k * 0.45), A.panes(k * 0.32, 0.4, 0.2, 1.8, 0.05, 6, k * H, K.port); // prettier-ignore
  }
  A.part('deck_gun', 'turret', [0, 0.52, 1.25], 'y', () => {
    A.t(0.11, 0.08, 0.16, K.grey2, 0, 0, 0, 6);
    A.b(0.2, 0.14, 0.2, K.grey, 0, 0.12, 0);
    A.z(0.05, 0.03, 0.75, K.dk, 0, 0.22, 0, 5, 0.06);
  });
  aa(A, [[0, 1.0, -0.42, 0.8]]);
  A.slab([[-2.75, 0.2], [-3.2, 0.1], [-3.2, 0.55], [-2.95, 0.55]], 0.05, K.grey2);
  A.flag('flag', [0, 1.5, -0.7], 0.4, 0.24);
  A.near && A.l([0, 1.0, -0.6], [0, 1.52, -0.7], 0.02, K.steel);
  A.wound(0.42, 0.22, -0.9, 0.2, H);
  A.wound(0.05, 0.55, -1.2, 0.24, 0, 1, 1.2, 1);
}); // prettier-ignore
const lines = (A, y, l, c = K.line) => l.forEach(([x, z, w, d, ry]) => A.bar(x, z, w, d, y, c, ry));
SH.carrier = entry('Carrier', 'worldwar', { w: 3.7, d: 13.5, h: 4.5 }, (A) => {
  const hu = steelHull(A, { L: 13, W: 2.4, top: 0.95, p: 2, b: 0.5, rb: 0.4, sb: 0.15, deck: null, draft: 0.45 });
  camo(A, hu, [[0.16, 0.28, 0.06, DAZ, 0.12, 0.85], [0.44, 0.56, 0.07, DAZ, 0.12, 0.85], [0.72, 0.8, -0.05, DAZ, 0.12, 0.85]]); // prettier-ignore
  A.b(2.0, 0.5, 11.2, K.grey2, 0, 0.92, -0.35); // the hangar under the deck
  if (A.near) for (const k of [1, -1]) for (let i = 0; i < 6; i++) A.panes(k * 1.01, 1.0, -4.6 + i * 1.7, 1.0, 0.26, 1, k * H, K.dk); // prettier-ignore
  const W = 1.55;
  A.plate([[W * 0.62, 6.75], [W, 5.6], [W, -5.9], [W * 0.8, -6.5], [-W * 0.8, -6.5], [-W, -5.9], [-W, 5.6], [-W * 0.62, 6.75]], 1.52, 0.16, '#74583a|1', K.grey, { under: A.near }); // prettier-ignore
  const y = 1.535;
  if (A.near) {
    for (let i = 0; i < 9; i++) A.bar(0, -5.2 + i * 1.25, 0.09, 0.75, y, K.line);
    lines(A, y, [[W * 0.92, -0.2, 0.05, 11.3], [-W * 0.92, -0.2, 0.05, 11.3], [0, -5.85, 2.5, 0.1], [0, 5.75, 2.4, 0.3]], K.line); // prettier-ignore
    for (const z of [3.6, -3.4]) A.bar(-0.35, z, 1.15, 1.1, y - 0.004, K.dgrey); // lifts
    lines(A, y, [[0, 5.75, 0.9, 0.3]], A.C1);
    for (const z of [4.6, 1.5, -2, -5]) for (const k of [1, -1]) A.b(0.34, 0.1, 0.8, K.grey2, k * 1.7, 1.28, z, { under: 1 }); // gun tubs
  }
  aa(A, [[1.72, 1.36, 4.6], [-1.72, 1.36, 4.6], [-1.72, 1.36, 1.5], [1.72, 1.36, -5], [-1.72, 1.36, -2], [-1.72, 1.36, -5]]); // prettier-ignore
  // the island
  A.b(0.5, 0.75, 2.5, K.grey, 1.28, 1.52, 0.55);
  A.b(0.58, 0.32, 0.95, K.grey, 1.28, 2.27, 1.1);
  A.near && A.panes(1.28, 2.38, 1.58, 0.5, 0.13, 4, 0, K.glass);
  A.near && A.panes(0.985, 2.38, 1.1, 0.8, 0.13, 5, -H, K.glass);
  A.funnel(1.28, 0.1, 2.2, 0.22, 0.95, K.grey, { rake: 0.1, oval: 2.0 });
  A.tripod(1.28, 1.0, 2.55, A.hurt > 1 ? 0.6 : 1.4, 0.4);
  A.hurt < 2 && A.radar('radar', 1.28, 3.9, 1.0, 0.65, 0.3);
  const P = [[-0.5, -5.3, 0.35], [0.45, -5.0, 0.35], [-0.95, -4.3, 0.5], [0.05, -4.2, 0.35], [0.95, -4.0, 0.3], [-0.95, 1.6, 1.2], [-0.95, 0.7, 1.2], [0, 2.6, 0]]; // prettier-ignore
  (A.near ? P : P.slice(0, 5)).forEach(([x, z, r]) => A.plane(x, 1.53, z, r, 1.05, 0, '#3f5a78|9'));
  A.flag('flag', [1.28, 3.35, 0.45], 0.7, 0.4);
  A.lights.push([1.28, 2.5, 1.7, 0.4, '#ffd9a0']);
  A.wound(1.2, 0.45, 2.2, 0.32, H);
  A.wound(0.3, 1.55, -1.2, 0.5, 0, 1.7, 2, 1);
  A.wound(1.2, 0.5, -2.6, 0.3, H, 1);
});
SH.lander = entry('Landing craft', 'worldwar', { w: 1.3, d: 3.2, h: 1.5 }, (A) => {
  // a steel box with a ramp for a bow
  const hu = A.hull({ L: 2.9, W: 1.25, n: 8, rows: [[-0.2], [0.04, K.weed], [0.36, K.grey], [0.46, A.C1], [0.6, K.grey]], bul: 0.46, inner: K.grey2, deck: K.dgrey, rail: K.pale2, sb: 0.14, ss: 0, rb: 0.35, rs: 0, sw: 0.92, sl: 0.8, blunt: 0.78, p: 3, lp: 3, belly: 0.16 }); // prettier-ignore
  A.part('ramp', 'door', [0, 0.02, 1.47], 'x', () => {
    A.b(0.92, 0.82, 0.07, K.grey2, 0, 0, 0.0, { sz: 0.2, under: 1 });
    if (A.near) for (let i = 0; i < 4; i++) A.b(0.8, 0.04, 0.03, K.pale2, 0, 0.12 + i * 0.18, 0.05 + i * 0.045);
  });
  A.b(1.1, 0.46, 0.62, K.grey, 0, 0.16, -1.08);
  A.b(0.5, 0.36, 0.42, K.pale2, -0.24, 0.62, -1.05, { tw: 0.9 });
  A.near && A.panes(-0.24, 0.78, -0.835, 0.4, 0.12, 3, 0, K.glass);
  if (A.near) {
    // two rows of men in helmets
    if (!A.hurt) for (let i = 0; i < 10; i++) {
      const x = i % 2 ? 0.24 : -0.24,
        z = -0.5 + (i >> 1) * 0.33;
      A.b(0.17, 0.3, 0.12, '#3f4530|6', x, 0.14, z, { tw: 0.8 });
      A.dome(0.085, '#353b28|0', x, 0.45, z, 6, 0.9);
    } // prettier-ignore
    A.t(0.14, 0.14, 0.03, K.dk, 0.5, 0.42, -0.5, 8, { rz: -H });
    A.l([-0.1, 0.95, -1.15], [-0.1, 1.5, -1.2], 0.02, K.steel);
  }
  aa(A, [[0.3, 0.62, -1.1, 0.8]]);
  A.flag('flag', [-0.1, 1.42, -1.2], 0.36, 0.22);
  A.wound(0.62, 0.25, 0.2, 0.18, H);
}, { hurt: { list: 0.09 } }); // prettier-ignore
SH.troopship = entry('Troop ship', 'worldwar', { w: 2.1, d: 11.8, h: 4.2 }, (A) => {
  const hu = steelHull(A, { L: 10.8, W: 2.1, top: 1.0, p: 2.1, sb: 0.35, ss: 0.2, sw: 0.6, rs: 0.5, deck: K.pale, bul: 0 });
  camo(A, hu, [[0.1, 0.24, 0.07, DAZ, 0.12, 0.88], [0.36, 0.46, 0.08, K.dk, 0.12, 0.88], [0.6, 0.72, -0.08, DAZ, 0.12, 0.88]]); // prettier-ignore
  if (A.near) for (const k of [1, -1]) for (const y of [0.46, 0.7]) for (let i = 0; i < 3; i++) { const t = 0.26 + i * 0.17, p = hu.at(t, y); A.panes(k * (p[0] + 0.02), y - 0.05, p[2], 1.5, 0.08, 10, k * H); } // prettier-ignore
  A.castle(hu, 0.87, 0.99, 0.28, K.grey, { deck: K.pale, n: 3 });
  // decks of cabins, stepped like a cake
  A.b(1.75, 0.4, 5.6, K.pale2, 0, 1.0, 0);
  A.b(1.95, 0.05, 6.0, K.pale, 0, 1.4, 0, { under: 1 });
  A.b(1.5, 0.36, 4.9, K.pale2, 0, 1.45, 0.05);
  A.b(1.8, 0.05, 5.2, K.pale, 0, 1.81, 0.05, { under: 1 });
  A.b(1.3, 0.4, 0.9, K.pale2, 0, 1.86, 1.95);
  A.b(1.95, 0.06, 0.7, K.grey2, 0, 2.26, 1.95, { under: 1 });
  if (A.near) {
    A.panes(0, 2.0, 2.41, 1.2, 0.16, 6, 0);
    for (const k of [1, -1]) {
      A.panes(k * 0.88, 1.12, 0, 5.2, 0.16, 16, k * H);
      A.panes(k * 0.755, 1.55, 0.05, 4.5, 0.15, 14, k * H);
      for (let i = 0; i < 5; i++) A.boatlet(k * 0.86, 1.98, -2.1 + i * 0.75, 0.62, i % 2 ? K.white : K.buff), A.l([k * 0.86, 1.84, -2.1 + i * 0.75], [k * 0.86, 2.02, -2.1 + i * 0.75], 0.04, K.grey2); // prettier-ignore
    }
  }
  for (const z of [0.95, -0.45]) A.funnel(0, z, 1.85, 0.3, 1.45, K.grey, { rake: 0.12, oval: 1.35, n: 12 });
  for (const [z, d] of [
    [3.9, 1],
    [-3.7, -1],
  ]) {
    // prettier-ignore
    A.mast(0, z, 1.0, A.hurt > 1 && d > 0 ? 1.9 : 4.2, 0.06, K.buff);
    if (A.near && !(A.hurt > 1 && d > 0)) for (const k of [1, -1]) A.l([k * 0.08, 1.5, z], [k * 0.45, 3.1, z + d * 1.0], 0.06, K.buff), A.l([0, 4.0, z], [k * 0.45, 3.1, z + d * 1.0], 0.016, K.rope); // prettier-ignore
    A.b(0.75, 0.14, 0.8, K.dk, 0, 1.02, z + d * 0.75);
  }
  aa(A, [
    [0, 1.45, 4.75, 1.2],
    [0, 1.08, -4.8, 1.2],
  ]);
  A.flag('flag', [0, 2.0, -5.35], 0.8, 0.45);
  A.near && A.l([0, 1.1, -5.35], [0, 2.03, -5.35], 0.035, K.steel);
  A.lights.push([0, 2.1, 2.7, 0.5, '#ffb45a'], [0, 1.6, -2.9, 0.4, '#ffb45a']);
  A.wound(1.05, 0.45, 1.6, 0.3, H);
  A.wound(0.9, 1.15, -1.4, 0.36, H, 1.3);
  A.wound(0.1, 1.85, -1.5, 0.4, 0, 1.6, 1.8, 1);
});
// ---------------- modern
const cells = (A, x, y, z, nx, nz, s = 0.17) => {
  // lids of upright rocket tubes in the deck
  A.b(nx * s + 0.08, 0.05, nz * s + 0.08, K.dgrey, x, y, z);
  if (A.near)
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++)
        A.bar(x + (i - (nx - 1) / 2) * s, z + (j - (nz - 1) / 2) * s, s * 0.78, s * 0.78, y + 0.055, (i + j) % 2 ? K.pale2 : K.grey);
};
const pad = (A, y, z, r, c = K.line) => {
  if (!A.near) return;
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * PI,
      b = ((i + 0.8) / n) * 2 * PI,
      P = (q, R) => [Math.sin(q) * R, z + Math.cos(q) * R];
    A.flat([P(a, r), P(b, r), P(b, r * 0.86), P(a, r * 0.86)], y, c);
  }
  lines(A, y, [[-r * 0.28, z, r * 0.14, r * 0.8], [r * 0.28, z, r * 0.14, r * 0.8], [0, z, r * 0.5, r * 0.14]], c); // prettier-ignore
};
const chopper = (A, id, x, y, z, ry = 0, s = 1) => {
  A.group(() => {
    A.b(0.24, 0.24, 0.62, K.grey2, 0, 0.06, 0.08, { tw: 0.75, td: 0.75 });
    A.slab([[-0.2, 0.18], [-0.85, 0.24], [-0.85, 0.3], [-0.2, 0.3]], 0.08, K.grey2); // prettier-ignore
    if (A.near) {
      A.slab([[-0.76, 0.26], [-0.88, 0.26], [-0.94, 0.46], [-0.84, 0.46]], 0.03, A.C1); // prettier-ignore
      A.panes(0, 0.14, 0.375, 0.18, 0.1, 1, 0, K.glass);
    }
  }, x, y, z, ry, 0, 0, s); // prettier-ignore
  A.part(id, 'rotor', [x + Math.sin(ry) * 0.05, y + 0.34 * s, z + Math.cos(ry) * 0.05], 'y', () => {
    A.b(0.06, 0.05, 0.06, K.dk, 0, -0.02, 0);
    for (let i = 0; i < 4; i++) A.bar(Math.sin(i * H + 0.4) * 0.32 * s, Math.cos(i * H + 0.4) * 0.32 * s, 0.05, 0.62 * s, 0.03, K.dk, i * H + 0.4);
  }, { small: 1 }); // prettier-ignore
};
const ciws = (A, id, x, y, z, ry = 0) =>
  A.part(id, 'turret', [x, y, z], 'y', () => {
    A.b(0.2, 0.12, 0.22, K.grey2, 0, 0, 0);
    A.t(0.1, 0.1, 0.2, K.white, 0, 0.14, -0.02, 7);
    A.dome(0.1, K.white, 0, 0.34, -0.02, 7);
    A.z(0.03, 0.03, 0.32, K.dk, 0, 0.16, 0.05, 4);
  }, { ry, small: 1 }); // prettier-ignore
SH.missile = entry('Missile frigate', 'modern', { w: 1.6, d: 9.4, h: 3.8 }, (A) => {
  const top = 0.72,
    G = '#76838d|0',
    hu = steelHull(A, { L: 8.8, W: 1.6, top, c: G, p: 1.9, sb: 0.3, rb: 0.7, sw: 0.85, tumble: 0 });
  A.part('gun', 'turret', [0, 0.92, 2.75], 'y', () => {
    A.b(0.48, 0.34, 0.6, G, 0, 0, -0.04, { tw: 0.45, td: 0.5, sz: -0.06 });
    A.z(0.045, 0.03, 0.85, K.dk, 0, 0.2, 0.15, 6, 0.08);
  });
  cells(A, 0, 0.78, 1.95, 4, 4);
  // slab-sided house with sloping walls right out to the ship's side
  A.b(1.5, 0.72, 2.5, G, 0, 0.7, 0.35, { tw: 0.76, td: 0.82, sz: -0.05 });
  A.b(1.12, 0.36, 1.0, G, 0, 1.42, 0.75, { tw: 0.86, td: 0.8, sz: -0.05 });
  if (A.near) {
    A.group(() => A.panes(0, 0, 0, 0.95, 0.13, 8, 0, K.glass), 0, 1.58, 1.215, 0, -0.33);
    for (const k of [1, -1]) A.group(() => A.panes(0, 0, 0, 0.7, 0.13, 5, k * H, K.glass), k * 0.525, 1.58, 0.72, 0, 0, k * 0.2); // prettier-ignore
  }
  // pyramid mast with flat radar faces and a ball on top
  const h = A.hurt > 1 ? 0.5 : 1.25;
  A.b(0.62, h, 0.62, G, 0, 1.76, 0.42, { tw: 0.4, td: 0.4 });
  if (A.near && A.hurt < 2) for (let i = 0; i < 4; i++) A.group(() => A.panes(0, 0, 0, 0.3, 0.32, 1, 0, K.dk), Math.sin(i * H) * 0.262, 2.05, 0.42 + Math.cos(i * H) * 0.262, i * H, -0.15); // prettier-ignore
  if (A.hurt < 2) {
    A.radar('radar', 0, 3.02, 0.42, 0.6, 0.12);
    A.near && A.l([0, 3.0, 0.3], [0, 3.75, 0.3], 0.03, K.grey2);
  }
  A.ball(0.17, K.white, 0, 1.95, 1.0, [1, 1, 1], 8, 5);
  A.b(0.7, 0.62, 0.95, G, 0, 1.36, -0.55, { tw: 0.7, td: 0.7 });
  A.b(0.42, 0.12, 0.55, K.black, 0, 1.98, -0.55);
  A.near && A.b(0.62, 0.12, 0.8, A.C1, 0, 1.7, -0.55, { tw: 0.92, td: 0.92 });
  A.smoke.push([0, 2.1, -0.55, 0.4]);
  // slanting rocket boxes between the funnel and the hangar
  for (const k of [1, -1]) for (const i of A.near ? [0, 1] : [0]) A.group(() => A.b(0.17, 0.17, 0.85, K.grey2, 0, 0, 0, { under: 1 }), k * 0.18, 0.98 + 0.18 * i, -1.3 - i * 0.02, k * H, -0.35); // prettier-ignore
  A.b(1.25, 0.62, 1.1, G, 0, 0.7, -2.0, { tw: 0.84, td: 0.94, sz: 0.03 });
  A.near && A.panes(0, 0.74, -2.535, 0.8, 0.46, 1, PI, K.dgrey);
  ciws(A, 'ciws', 0, 1.33, -2.0, PI);
  pad(A, 0.732, -3.35, 0.55);
  chopper(A, 'rotor', 0, 0.73, -3.3, 0.0, 0.95);
  A.flag('flag', [0, 1.35, -4.3], 0.55, 0.3);
  A.near && A.l([0, 0.72, -4.3], [0, 1.38, -4.3], 0.025, K.steel);
  A.rails(hu, 0.02, 0.16, 2);
  A.lights.push([0, 1.7, 1.4, 0.4, '#e8f0ff'], [0, 1.2, -3.0, 0.4, '#e8f0ff']);
  A.wound(0.78, 0.35, 0.8, 0.26, H);
  A.wound(0.62, 1.0, -0.6, 0.32, H, 1.3);
  A.wound(0, 1.36, -1.3, 0.3, 0, 1.2, 1.5, 1);
});
SH.nukesub = entry('Nuclear submarine', 'modern', { w: 1.9, d: 9.8, h: 2.2 }, (A) => {
  const c = '#2f373c|0';
  boatOf(A, 9.8, 0.68, c, { y: -0.08, flat: 1.1, pr: [[0.03, -0.5], [0.35, -0.42], [0.8, -0.28], [1, -0.12], [1, 0.3], [0.93, 0.4], [0.68, 0.46], [0.36, 0.49], [0, 0.5]] }); // prettier-ignore
  // the long back with its rocket hatches
  A.plate(
    [
      [0.36, -2.9],
      [0.4, -2.4],
      [0.4, 0.2],
      [0.3, 0.7],
      [-0.3, 0.7],
      [-0.4, 0.2],
      [-0.4, -2.4],
      [-0.36, -2.9],
    ],
    0.72,
    0.3,
    c,
    c,
    { inset: 1.35 },
  );
  if (A.near) for (let i = 0; i < 6; i++) for (const k of [1, -1]) A.t(0.15, 0.14, 0.035, i === 2 ? A.C1 : '#434c52|0', k * 0.19, 0.715, -2.35 + i * 0.44, 9); // prettier-ignore
  A.slab(
    [
      [0.95, 0.4],
      [2.35, 0.4],
      [2.22, 1.42],
      [2.08, 1.52],
      [1.12, 1.52],
    ],
    0.3,
    c,
    0,
    0.72,
  );
  A.near && A.b(0.31, 0.12, 0.95, A.C1, 0, 1.12, 1.68, { tw: 0.95 });
  A.b(1.5, 0.05, 0.42, c, 0, 1.15, 1.75, { under: 1, tw: 0.96 }); // fins on the sail
  for (const [z, h] of A.near ? [[2.0, 0.55], [1.8, 0.7], [1.5, 0.35]] : [[1.8, 0.6]]) A.l([0, 1.5, z], [0, 1.5 + h, z], 0.05, K.grey2, 4); // prettier-ignore
  A.slab(
    [
      [-4.05, 0.1],
      [-4.75, 0],
      [-4.75, 1.05],
      [-4.45, 1.05],
    ],
    0.08,
    c,
  );
  A.near &&
    A.slab(
      [
        [-4.5, 0.75],
        [-4.75, 0.75],
        [-4.75, 1.0],
        [-4.46, 1.0],
      ],
      0.09,
      A.C2,
    );
  for (const k of [1, -1]) A.b(0.8, 0.05, 0.42, c, k * 0.55, -0.02, -4.45, { under: 1 });
  if (A.near) for (const k of [1, -1]) A.b(0.03, 0.03, 0.4, K.line, k * 0.35, 0.56, 3.6), A.bar(0, 3.0, 0.3, 0.3, 0.601, '#434c52|0'); // prettier-ignore
  A.lights.push([0, 1.7, 2.1, 0.3, '#e8f0ff']);
  A.wound(0.6, 0.3, -0.6, 0.24, H);
  A.wound(0.05, 0.74, -1.1, 0.28, 0, 1.1, 1.3, 1);
});
SH.supercarrier = entry('Supercarrier', 'modern', { w: 5.1, d: 17.5, h: 5.2 }, (A) => {
  const G = '#6a7680|0',
    hu = steelHull(A, { L: 16.6, W: 2.8, top: 1.1, c: G, p: 2, b: 0.55, rb: 0.75, sb: 0.12, deck: null, draft: 0.45 });
  A.b(2.5, 0.42, 14.4, K.grey2, 0, 1.05, -0.7);
  const y = 1.66,
    O = [[0.95, 8.3], [1.35, 7.6], [1.5, 3.4], [2.3, 2.4], [2.35, -4.6], [1.6, -6.4], [1.5, -8.2], [-1.45, -8.2], [-1.55, -7], [-2.55, -4.6], [-2.6, 1.4], [-1.4, 4.2], [-1.3, 7.6], [-0.9, 8.3]]; // prettier-ignore
  A.plate(O, y, 0.26, K.tarmac, G, { inset: 0.94, under: 0 });
  if (A.near) {
    const u = free(); // the overhang seen from below
    for (const k of [1, -1]) A.b(1.0, 0.35, 6.4, K.grey2, k * 1.55, 1.06, -1.6, { tw: 1.5, under: 1, sx: k * 0.2 });
    void u;
    const d = y + 0.012;
    // the straight lanes and the slanting one
    for (let i = 0; i < 7; i++) A.bar(-0.55 - i * 0.215 + 0.45, -7.2 + i * 1.55 - 0.2, 0.09, 0.8, d, K.line, -0.14);
    lines(A, d, [[0.55, -2.4, 0.06, 11.4, -0.14], [-1.25, -2.4, 0.06, 11.2, -0.14], [0.62, 5.6, 0.05, 4.6, 0.03], [-0.62, 5.6, 0.05, 4.6, -0.03]]); // prettier-ignore
    lines(
      A,
      d,
      [
        [1.9, 1.3, 0.8, 1.25],
        [1.9, -3.9, 0.8, 1.2],
        [-2.2, -3.6, 0.6, 1.2],
      ],
      '#565f66|0',
    ); // lifts
    lines(A, d, [[0, 7.95, 1.3, 0.22]], A.C1);
    lines(A, d, [[0, -7.95, 2.6, 0.2]], A.C1);
    for (let i = 0; i < 4; i++) A.bar(0.05 - i * 0.03, -6.6 + i * 0.35, 1.7, 0.03, d, K.dk, -0.14); // wires
    for (const x of [0.62, -0.62]) A.b(1.0, 0.3, 0.05, G, x, y, 3.3, { sz: 0.16 }); // blast shields
  }
  // the island: slim, tall, set far back
  A.b(0.62, 0.9, 1.9, G, 1.85, y, -1.3, { tw: 0.92, td: 0.92 });
  A.b(0.78, 0.36, 1.25, G, 1.85, y + 0.9, -1.1, { tw: 1.05, td: 1.05 });
  A.b(0.6, 0.3, 0.9, G, 1.85, y + 1.26, -1.15);
  A.near && A.b(0.64, 0.14, 1.94, A.C1, 1.85, y + 0.52, -1.3, { tw: 0.99, td: 0.99 });
  if (A.near) {
    A.panes(1.85, y + 1.04, -0.44, 0.72, 0.15, 6, 0, K.glass);
    A.panes(1.445, y + 1.04, -1.1, 1.15, 0.15, 8, -H, K.glass);
    A.panes(2.255, y + 1.04, -1.1, 1.15, 0.15, 8, H, K.glass);
    A.panes(1.545, y + 1.34, -1.15, 0.8, 0.13, 6, -H, K.glass);
  }
  if (A.hurt < 2) {
    A.b(0.3, 1.2, 0.3, G, 1.85, y + 1.56, -1.35, { tw: 0.4, td: 0.4 });
    A.radar('radar', 1.85, y + 2.72, -1.35, 0.75, 0.2);
    A.near && A.l([1.85, y + 2.7, -1.5], [1.85, y + 3.5, -1.5], 0.035, K.grey2);
    A.near && A.yard(1.85, y + 2.3, -1.35, 0.9, 0.02, K.grey2);
  }
  A.ball(0.17, K.white, 1.85, y + 1.7, -0.85, [1, 1, 1], 8, 5);
  const P = [[1.55, 2.0, -1.9], [1.85, 0.4, -1.9], [1.0, -4.9, -0.7], [1.25, -5.7, -0.7], [0.95, -6.6, -0.7], [1.1, 3.4, 0.4], [-0.4, 4.6, 0], [0.4, 6.2, 0], [-2.0, -1.0, 1.1], [-2.0, 0.0, 1.1], [1.85, -3.1, -1.2]]; // prettier-ignore
  (A.near ? P : P.filter((_, i) => i % 2 === 0)).forEach(([x, z, r]) => A.plane(x, y + 0.01, z, r, 1.0, 1, '#8d9aa3|0'));
  chopper(A, 'rotor', -1.0, y, -6.9, 0.3, 0.9);
  ciws(A, 'ciws1', -1.65, 1.35, 5.0, -H);
  ciws(A, 'ciws2', 1.75, 1.35, -7.4, H);
  A.flag('flag', [1.85, y + 2.25, -1.95], 0.8, 0.44);
  A.lights.push([1.6, y + 1.3, -0.4, 0.5, '#e8f0ff'], [0, y + 0.6, 5, 0.4, '#e8f0ff'], [-1, y + 0.6, -5, 0.4, '#e8f0ff']);
  A.wound(1.4, 0.55, 2.8, 0.36, H);
  A.wound(-0.3, y + 0.02, 1.2, 0.55, 0, 1.9, 2.3, 1);
  A.wound(1.38, 0.5, -4.4, 0.34, H, 1.2);
});
SH.amphib = entry('Amphibious ship', 'modern', { w: 2.7, d: 13.8, h: 4.2 }, (A) => {
  const G = '#76838d|0',
    hu = steelHull(A, { L: 12, W: 2.7, top: 1.35, c: G, p: 2.2, b: 0.6, rb: 0.5, sb: 0.2, sw: 0.94, sl: 0.8, rs: 0, deck: K.tarmac, draft: 0.45 });
  // a tall block of a ship: house in front, long flat deck behind, a gate in the stern
  A.b(2.35, 0.85, 3.6, G, 0, 1.35, 1.95, { tw: 0.88, td: 0.86, sz: -0.1 });
  A.b(1.9, 0.42, 1.5, G, 0, 2.2, 2.45, { tw: 0.9, td: 0.85 });
  if (A.near) {
    A.group(() => A.panes(0, 0, 0, 1.65, 0.15, 10, 0, K.glass), 0, 2.38, 3.18, 0, -0.26);
    for (const k of [1, -1]) A.group(() => A.panes(0, 0, 0, 1.1, 0.15, 6, k * H, K.glass), k * 0.92, 2.38, 2.45, 0, 0, k * 0.2), A.panes(k * 1.352, 0.62, 0.4, 2.2, 0.36, 1, k * H, K.dk), A.group(() => A.panes(0, 0, 0, 2.6, 0.14, 9, k * H), k * 1.12, 1.68, 1.95, 0, 0, k * 0.16); // prettier-ignore
  }
  A.b(1.0, 0.7, 1.2, G, 0, 2.2, 0.95, { tw: 0.8, td: 0.8 });
  A.b(0.6, 0.12, 0.7, K.black, 0, 2.9, 0.95);
  A.near && A.b(0.93, 0.13, 1.11, A.C1, 0, 2.6, 0.95, { tw: 0.97, td: 0.97 });
  A.smoke.push([0, 3.05, 0.95, 0.5]);
  if (A.hurt < 2) {
    A.b(0.4, 1.3, 0.4, G, 0, 2.62, 2.3, { tw: 0.35, td: 0.35 });
    A.radar('radar', 0, 3.92, 2.3, 0.6, 0.16);
  }
  A.ball(0.18, K.white, 0.6, 2.78, 2.0, [1, 1, 1], 8, 5);
  A.near && A.ball(0.18, K.white, -0.6, 2.78, 2.0, [1, 1, 1], 8, 5);
  const y = 1.365;
  pad(A, y, -1.2, 0.72);
  pad(A, y, -3.9, 0.72);
  A.near &&
    lines(A, y, [
      [1.12, -2.6, 0.05, 6.2],
      [-1.12, -2.6, 0.05, 6.2],
    ]);
  chopper(A, 'rotor1', 0, 1.36, -1.15, 0.15, 1.15);
  chopper(A, 'rotor2', 0, 1.36, -3.85, -0.1, 1.15);
  // the open well with a landing craft coming out
  A.near && A.panes(0, 0.12, -6.02, 1.7, 0.86, 1, PI, K.port);
  A.part('gate', 'door', [0, 0.1, -6.03], 'x', () => A.b(1.7, 0.06, 1.1, K.grey2, 0, -0.04, -0.55, { under: 1 }));
  if (A.near) A.group(() => { A.b(0.8, 0.24, 1.0, K.grey2, 0, 0, 0); A.b(0.62, 0.02, 0.8, K.dk, 0, 0.24, 0); A.b(0.3, 0.2, 0.2, K.grey, 0.2, 0.24, 0.3); }, 0, 0.06, -6.5); // prettier-ignore
  if (A.near) for (const k of [1, -1]) A.boatlet(k * 1.22, 1.5, 0.0, 0.8, '#d9702a|0'), A.b(0.3, 0.14, 0.7, G, k * 1.2, 1.36, 0); // prettier-ignore
  cells(A, 0, 1.52, 4.35, 4, 2);
  ciws(A, 'ciws', 0, 2.2, 3.4, 0);
  A.flag('flag', [0, 2.25, -5.7], 0.75, 0.42);
  A.near && A.l([0, 1.35, -5.7], [0, 2.28, -5.7], 0.03, K.steel);
  A.lights.push([0, 2.5, 3.4, 0.5, '#e8f0ff'], [0, 2.0, 0, 0.5, '#e8f0ff']);
  A.wound(1.33, 0.6, 2.2, 0.34, H);
  A.wound(1.1, 1.7, 1.0, 0.36, H, 1.3);
  A.wound(-0.3, 1.38, -2.5, 0.45, 0, 1.6, 1.9, 1);
});
SH.container = entry('Container ship', 'modern', { w: 2.8, d: 15, h: 4.3 }, (A) => {
  const hu = steelHull(A, { L: 14.4, W: 2.7, top: 1.05, rows: [[-0.45], [0.1, K.weed], [0.92, A.C1], [1.05, K.white]], p: 2.6, b: 0.66, lb: 0.5, sb: 0.35, rb: 0.45, sw: 0.86, sl: 0.4, deck: K.rust, draft: 0.45 }); // prettier-ignore
  A.castle(hu, 0.9, 0.99, 0.35, A.C1, { deck: '#7b5a45|0', n: 3 });
  const cs = ['#a8452f|0', '#2f6c8f|0', '#d9a13a|0', '#5d7f4e|0', '#c9ccc6|0', '#7d3f55|0', '#3c4a57|0', '#c77a35|0'];
  let i = 0;
  const bay = (z, rows, tall) => {
    if (!A.near) return A.b(2.4, 0.3 * tall, 1.15, cs[i++ % 8], 0, 1.05, z);
    // stacks: each column of boxes is one block per colour change, so they stay cheap
    for (let r = 0; r < rows; r++) {
      const x = (r - (rows - 1) / 2) * (2.4 / rows);
      let y = 1.08;
      const n = tall - (A.rnd() < 0.3 ? 1 : 0);
      for (let k = 0; k < n; k++) {
        const h = 0.29;
        A.b(2.4 / rows - 0.03, h - 0.015, 1.12, cs[(i = (i * 5 + 3 + ((A.rnd() * 4) | 0)) % 8)], x, y, z);
        y += h;
      }
    }
  };
  [5.0, 3.75, 2.5, 1.25, 0.0, -1.25, -2.5, -5.2, -6.35].forEach((z, k) => bay(z, 4, [2, 3, 4, 4, 4, 4, 3, 3, 3][k]));
  // white tower of cabins across the whole ship
  A.b(2.3, 2.25, 0.8, K.white, 0, 1.05, -3.75);
  A.b(2.75, 0.3, 0.72, K.white, 0, 3.0, -3.7, { under: 1 });
  A.panes(0, 3.08, -3.335, 2.6, 0.15, 12, 0, K.glass);
  if (A.near) for (let k = 0; k < 4; k++) A.panes(0, 1.95 + k * 0.26, -3.345, 2.0, 0.12, 9, 0), k < 2 && A.panes(0, 2.45 + k * 0.26, -4.155, 2.0, 0.12, 9, PI); // prettier-ignore
  A.funnel(0, -4.45, 1.05, 0.3, 2.9, K.white, { oval: 1.0, n: 8, band: A.C1 });
  A.l([0, 3.3, -3.7], [0, 4.2, -3.7], 0.06, K.white);
  A.hurt < 2 && A.radar('radar', 0, 4.15, -3.7, 0.55, 0.1, K.white);
  A.l([0, 1.4, 6.7], [0, 2.7, 6.6], 0.07, K.white);
  A.flag('flag', [0, 1.95, -7.05], 0.6, 0.34);
  A.near && A.l([0, 1.05, -7.05], [0, 1.98, -7.05], 0.03, K.steel);
  A.lights.push([0, 3.2, -3.2, 0.5, '#ffe2b8'], [0, 2.4, 6.5, 0.3, '#e8f0ff']);
  A.wound(1.35, 0.5, 2.0, 0.34, H);
  A.wound(1.2, 1.5, -0.6, 0.4, H, 1.4);
  A.wound(0, 2.25, 1.3, 0.45, 0, 1.6, 1.9, 1);
});
// ---------------- near future
const FW = '#9daab2|0',
  FD = '#5a656d|0',
  FK = '#262d34|0';
const strip = (A, p, q, w, c) => {
  // a line of light
  if (A.near) {
    A.l(p, q, w, K.white, 4);
    A.glow(NEON[c]);
  }
};
const lit = (A, x, z, w, d, y, c, ry) => {
  if (A.near) {
    A.bar(x, z, w, d, y, K.white, ry);
    A.glow(NEON[c]);
  }
};
const drone = (A, x, y, z, ry, s = 1) => A.plane(x, y, z, ry, s, 2, FK);
SH.dronecarrier = entry('Drone carrier', 'future', { w: 4.5, d: 13.9, h: 2.6 }, (A) => {
  // two slim hulls under one flat arrowhead of a deck: no tower, no windows, no people
  for (const k of [1, -1]) A.hull({ L: 13.4, W: 0.85, x: k * 1.35, n: 8, rows: [[-0.4], [0.05, FK], [0.85, FW]], deck: null, sb: 0.1, ss: 0, rb: -0.5, rs: -0.2, sw: 0.6, sl: 0.3, p: 2 }); // prettier-ignore
  const y = 1.3,
    O = [[0.35, 7.1], [1.7, 4.6], [2.2, 1], [2.2, -5.8], [1.8, -6.7], [-1.8, -6.7], [-2.2, -5.8], [-2.2, 1], [-1.7, 4.6], [-0.35, 7.1]]; // prettier-ignore
  A.plate(O, y, 0.5, '#48525a|0', FW, { inset: 0.86, under: 1 });
  const d = y + 0.012;
  if (A.near) {
    for (const k of [1, -1]) {
      A.bar(k * 1.05, -0.8, 0.05, 11.2, d, FW);
      lit(A, k * 0.75, 0.2, 0.07, 9.5, d, 'cyan', -k * 0.0);
      strip(A, [k * 2.21, 1.2, 0.9], [k * 2.21, 1.2, -5.7], 0.05, 'cyan');
      strip(A, [k * 1.72, 1.2, 4.6], [k * 2.21, 1.2, 0.95], 0.05, 'cyan');
      A.bar(k * 1.62, 2.0, 0.75, 0.85, d - 0.004, A.C1);
      for (let i = 0; i < 5; i++) A.bar(k * 1.62, -5.6 + i * 1.3, 0.85, 1.15, d - 0.004, '#39424a|0');
    }
    A.bar(0, 5.6, 0.7, 1.0, d, A.C1);
  }
  for (const k of [1, -1]) for (let i = 0; i < (A.near ? 5 : 3); i++) drone(A, k * 1.62, y, -5.55 + i * (A.near ? 1.3 : 2.6), 0, 1.0); // prettier-ignore
  drone(A, 0, y + 0.02, 3.4, 0, 1.25);
  drone(A, 0, y + 0.02, -5.4, 0, 1.25);
  // low blade masts aft
  for (const k of [1, -1]) {
    A.slab([[0.2, y], [-1.0, y], [-0.75, y + (A.hurt > 1 ? 0.4 : 1.3)], [-0.35, y + (A.hurt > 1 ? 0.5 : 1.3)]], 0.16, FW, k * 2.02, 0.5); // prettier-ignore
    if (A.hurt < 2) A.near && A.slab([[-0.36, y + 1.0], [-0.73, y + 1.0], [-0.72, y + 1.22], [-0.38, y + 1.22]], 0.13, A.C1, k * 2.02); // prettier-ignore
  }
  A.lights.push([0, 1.6, 4, 0.5, '#7fe8ff'], [0, 1.6, -4, 0.5, '#7fe8ff']);
  A.wound(1.8, 0.6, 1.2, 0.3, H);
  A.wound(0.3, y + 0.02, -1.4, 0.5, 0, 1.7, 2.1, 1);
});
SH.trimaran = entry('Stealth trimaran', 'future', { w: 3.9, d: 10.3, h: 2.8 }, (A) => {
  const c = '#4b565e|0',
    c2 = '#3c464d|0';
  // a long knife with two outriggers, all flat facets
  A.hull({ L: 9.8, W: 1.1, n: 10, rows: [[-0.4], [0.05, FK], [0.55, c], [0.62, A.C1], [0.72, c]], deck: c2, sb: 0.12, ss: 0, rb: -1.0, rs: -0.3, sw: 0.8, sl: 0.5, p: 1.7, b: 0.3, lb: 0.2 }); // prettier-ignore
  for (const k of [1, -1]) {
    A.hull({ L: 4.6, W: 0.42, x: k * 1.7, z: -2.2, n: 6, rows: [[-0.3], [0.05, FK], [0.6, c]], deck: c2, sb: 0.05, ss: 0, rb: -0.7, rs: 0, sw: 0.8, sl: 0.5, p: 1.6, b: 0.4 }); // prettier-ignore
    A.near && strip(A, [k * 1.925, 0.5, -0.8], [k * 1.92, 0.5, -4.3], 0.04, 'cyan');
  }
  // the wing that joins them, then the sloping house
  A.plate([[0.3, 1.6], [1.95, -1.4], [1.95, -4.4], [-1.95, -4.4], [-1.95, -1.4], [-0.3, 1.6]], 0.85, 0.3, c2, c, { inset: 1, under: 1 }); // prettier-ignore
  A.slab(
    [
      [2.4, 0.7],
      [-3.6, 0.8],
      [-3.1, 1.5],
      [-0.4, 1.75],
      [0.55, 1.6],
    ],
    1.7,
    c,
    0,
    0.34,
  );
  if (A.near) A.group(() => A.panes(0, 0, 0, 0.5, 0.12, 1, 0, K.glass), 0, 1.36, 1.22, 0, -1.02);
  if (A.near) for (const k of [1, -1]) A.group(() => { A.panes(0, 0, 0, 2.6, 0.05, 1, k * H, K.white); A.glow(NEON.cyan); }, k * 0.68, 1.12, -1.4, 0, 0, k * 0.52); // prettier-ignore
  A.slab(
    [
      [-1.0, 1.6],
      [-2.2, 1.55],
      [-2.0, A.hurt > 1 ? 1.9 : 2.8],
      [-1.6, A.hurt > 1 ? 2.0 : 2.8],
    ],
    0.5,
    c2,
    0,
    0.25,
  );
  A.near &&
    A.hurt < 2 &&
    A.slab(
      [
        [-1.62, 2.55],
        [-1.98, 2.55],
        [-1.99, 2.74],
        [-1.63, 2.74],
      ],
      0.17,
      A.C1,
    );
  A.part('laser', 'turret', [0, 0.78, 3.0], 'y', () => {
    A.b(0.34, 0.2, 0.55, c, 0, 0, 0, { tw: 0.5, td: 0.6 });
    A.z(0.06, 0.05, 0.6, FK, 0, 0.13, 0.1, 6, 0.1);
    if (A.near) (A.z(0.045, 0.045, 0.03, K.white, 0, 0.195, 0.71, 6, 0.1), A.glow(NEON.cyan));
  });
  pad(A, 0.862, -3.95, 0.42, '#9fb0b8|0');
  drone(A, 1.2, 0.86, -3.4, 0.2, 0.9);
  drone(A, -1.2, 0.86, -3.4, -0.2, 0.9);
  A.lights.push([0, 1.4, 1.5, 0.4, '#7fe8ff'], [0, 1.1, -4, 0.4, '#7fe8ff']);
  A.wound(0.5, 0.35, 2.0, 0.22, H);
  A.wound(0.6, 1.1, -1.2, 0.3, H, 1.3);
  A.wound(-0.9, 0.88, -2.4, 0.3, 0, 1.2, 1.6, 1);
});
SH.railgun = entry('Railgun cruiser', 'future', { w: 1.6, d: 12.4, h: 3.9 }, (A) => {
  // white, sharp, leaning inward, with two enormous square-barrelled guns
  const hu = A.hull({ L: 11.8, W: 2.0, n: 12, rows: [[-0.45], [0.05, FK], [0.4, FW], [0.5, A.C1], [0.85, FW]], deck: FD, sb: 0.12, ss: 0, rb: -0.95, rs: -0.3, sw: 0.8, sl: 0.5, p: 1.8, b: 0.4, tumble: 0.22 }); // prettier-ignore
  const gun = (id, y, z, back) =>
    A.part(id, 'turret', [0, y, z], 'y', () => {
      A.t(0.52, 0.5, 0.1, FK, 0, 0, 0, 10);
      A.b(0.95, 0.46, 1.25, FW, 0, 0.08, -0.15, { tw: 0.55, td: 0.62, sz: -0.05 });
      A.near && A.b(0.86, 0.1, 1.14, A.C1, 0, 0.2, -0.16, { tw: 0.94, td: 0.95 });
      A.group(() => {
        // two rails with light between them
        for (const k of [1, -1]) A.b(0.09, 0.2, 2.5, FK, k * 0.1, 0, 1.25, { under: 1, td: 0.98 });
        if (A.near) {
          A.b(0.06, 0.07, 2.4, K.white, 0, 0.06, 1.22, { under: 1 });
          A.glow(NEON.blue);
          for (let i = 0; i < 4; i++) A.b(0.36, 0.26, 0.1, FD, 0, -0.03, 0.55 + i * 0.55, { under: 1 });
        }
      }, 0, 0.26, 0.15, 0, -0.09); // prettier-ignore
    }, { ry: back ? PI : 0 }); // prettier-ignore
  gun('rail1', 0.88, 2.55, 0);
  A.b(1.35, 0.75, 3.0, FW, 0, 0.83, -0.2, { tw: 0.62, td: 0.72, sz: -0.15 });
  A.b(0.86, 0.5, 1.5, FW, 0, 1.58, -0.2, { tw: 0.6, td: 0.6, sz: -0.12 });
  if (A.near) {
    A.group(() => A.panes(0, 0, 0, 0.6, 0.14, 1, 0, K.glass), 0, 1.72, 0.475, 0, -0.7);
    for (const k of [1, -1]) {
      A.group(() => { A.panes(0, 0, 0, 2.2, 0.05, 1, k * H, K.white); A.glow(NEON.blue); }, k * 0.61, 1.08, -0.25, 0, 0, k * 0.33); // prettier-ignore
      A.group(() => A.panes(0, 0, 0, 0.55, 0.3, 1, k * H, FK), k * 0.4, 1.68, -0.3, 0, 0, k * 0.33);
    }
  }
  const h = A.hurt > 1 ? 0.5 : 1.7;
  A.slab(
    [
      [-0.1, 2.0],
      [-0.95, 2.0],
      [-0.7, 2.0 + h],
      [-0.4, 2.0 + h],
    ],
    0.34,
    FW,
    0,
    0.35,
  );
  if (A.near && A.hurt < 2)
    A.slab(
      [
        [-0.33, 3.2],
        [-0.76, 3.2],
        [-0.74, 3.42],
        [-0.36, 3.42],
      ],
      0.17,
      A.C1,
    );
  if (A.hurt < 2) A.radar('radar', 0, 3.7, -0.55, 0.55, 0.08, FK);
  A.b(1.05, 0.5, 1.0, FW, 0, 0.83, -2.35, { tw: 0.7, td: 0.7 });
  gun('rail2', 0.88, -3.85, 1);
  cells(A, 0, 0.86, 1.35 + 0.05, 5, 2, 0.16);
  if (A.near) for (const k of [1, -1]) strip(A, [k * 0.3, 0.98, 4.9], [k * 0.62, 0.88, 3.4], 0.03, 'blue');
  A.lights.push([0, 1.9, 0.7, 0.4, '#8fb4ff'], [0, 1.3, 3.6, 0.4, '#8fb4ff']);
  A.wound(0.92, 0.4, 1.4, 0.27, H);
  A.wound(0.6, 1.15, -0.8, 0.32, H, 1.3);
  A.wound(0, 1.34, -2.3, 0.32, 0, 1.3, 1.7, 1);
});
SH.robosub = entry('Unmanned submarine', 'future', { w: 2.6, d: 5.2, h: 1.3 }, (A) => {
  // no sail and no hatch: a manta with a glowing eye
  const c = '#39434a|0';
  boatOf(A, 5.2, 0.4, c, { y: 0.02, flat: 1.7, pr: [[0.06, -0.5], [0.4, -0.36], [0.85, -0.12], [1, 0.12], [0.94, 0.32], [0.66, 0.44], [0.3, 0.49], [0, 0.5]] }); // prettier-ignore
  for (const k of [1, -1]) {
    const f = free(),
      a = [k * 0.5, 0.14, 1.1],
      b = [k * 1.3, 0.02, -0.9],
      d = [k * 1.2, 0.02, -1.35],
      e = [k * 0.4, 0.12, -0.9],
      q = [a, b, d, e];
    f.quad(...(k > 0 ? q : [...q].reverse()));
    f.quad(...(k > 0 ? [...q].reverse() : q));
    A.mesh(f, c);
    A.near && strip(A, [k * 0.55, 0.17, 1.0], [k * 1.28, 0.05, -0.88], 0.035, 'cyan');
    A.slab(
      [
        [-1.7, 0.15],
        [-2.45, 0.1],
        [-2.55, 0.85],
        [-2.25, 0.85],
      ],
      0.05,
      A.C1,
      k * 0.32,
    ); // two tails
  }
  A.slab(
    [
      [1.2, 0.35],
      [-1.3, 0.35],
      [-0.9, 0.6],
      [0.6, 0.62],
    ],
    0.4,
    '#48535b|0',
    0,
    0.45,
  );
  if (A.near) {
    A.panes(0, 0.12, 2.38, 0.5, 0.09, 1, 0, K.white);
    A.glow(NEON.cyan);
    A.bar(0, 0.0, 0.16, 0.9, 0.625, A.C1);
    A.l([0, 0.6, -0.7], [0, 1.25, -0.8], 0.035, FK);
    A.b(0.05, 0.05, 0.05, K.white, 0, 1.24, -0.8);
    A.glow(NEON.red);
    for (const k of [1, -1]) A.z(0.07, 0.07, 0.6, FK, k * 0.42, 0.33, 0.4, 6);
  }
  A.lights.push([0, 0.4, 2.7, 0.4, '#7fe8ff']);
  A.wound(0.5, 0.25, -0.3, 0.18, H);
});
// ---------------- space age
SH.launchship = entry('Launch platform', 'space', { w: 5.8, d: 14.3, h: 10.2 }, (A) => {
  // two white hulls carry a round pad with a rocket, its tower and the control bridge behind
  for (const k of [1, -1]) {
    A.hull({ L: 13.6, W: 1.5, x: k * 2.1, n: 9, rows: [[-0.45], [0.06, FK], [0.7, K.white], [0.82, A.C1], [1.1, K.white]], deck: K.white2, sb: 0.15, ss: 0, rb: 0.5, rs: 0.1, sw: 0.7, sl: 0.4, p: 2.2 }); // prettier-ignore
    A.near && strip(A, [k * 2.86, 0.5, 2.2], [k * 2.8, 0.5, -4.8], 0.05, 'cyan');
    for (const z of [3.6, -0.2, -4.2]) A.b(0.8, 0.55, 0.9, K.white2, k * 1.95, 1.05, z, { tw: 0.8 });
  }
  A.plate([[2.75, 4.8], [2.75, -5.6], [-2.75, -5.6], [-2.75, 4.8]], 1.85, 0.32, '#59646c|0', K.white, { under: 1 });
  A.t(2.0, 1.85, 0.3, K.white, 0, 1.85, 1.7, 16);
  A.near && A.t(1.5, 1.5, 0.02, FK, 0, 2.15, 1.7, 16);
  if (A.near) {
    for (let i = 0; i < 14; i++) {
      const q = (i / 14) * 2 * PI;
      A.bar(Math.sin(q) * 1.68, 1.7 + Math.cos(q) * 1.68, 0.4, 0.07, 2.17, K.white, q);
      A.glow(NEON[i % 2 ? 'cyan' : 'white']);
    }
    for (const k of [1, -1]) for (let i = 0; i < 6; i++) A.bar(k * 2.4, -4.8 + i * 1.7, 0.3, 0.7, 1.862, i % 2 ? A.C1 : K.line);
  }
  // the rocket
  const z = 1.7,
    f = A.hurt > 1 ? 0 : 1;
  if (f) {
    A.t(0.5, 0.5, 4.2, K.white, 0, 2.6, z, 12, { open: 1 });
    A.t(0.505, 0.505, 0.5, A.C1, 0, 5.0, z, 12, { open: 1 });
    A.t(0.5, 0.46, 0.9, K.white, 0, 6.8, z, 12, { open: 1 });
    A.t(0.46, 0.27, 0.95, K.white, 0, 7.7, z, 12);
    A.dome(0.27, A.C2, 0, 8.65, z, 12, 1.5);
    A.t(0.42, 0.3, 0.45, FK, 0, 2.17, z, 10);
    for (let i = 0; i < 3; i++) {
      const q = i * 2.094 + PI / 3 + 0.0;
      A.group(() => A.slab([[0.45, 2.7], [0.95, 2.2], [0.95, 2.75], [0.45, 3.9]], 0.07, A.C1), 0, 0, z, q); // prettier-ignore
    }
    if (A.near) for (const q of [0.6, 3.74]) A.group(() => { A.t(0.2, 0.2, 2.8, K.white2, 0, 2.4, 0.68, 8, { open: 1 }); A.t(0.2, 0.02, 0.45, K.white, 0, 5.2, 0.68, 8); }, 0, 0, z, q); // prettier-ignore
  }
  // the tower with its arms
  const T = [0, -0.35],
    h = A.hurt > 1 ? 4.2 : 8.4;
  if (A.near) {
    for (const a of [-0.38, 0.38]) for (const b of [-0.32, 0.32]) A.l([T[0] + a, 1.85, T[1] + b], [T[0] + a, 1.85 + h * 0.92, T[1] + b], 0.09, K.red, 4); // prettier-ignore
    for (let i = 0; i < Math.round(h / 1.1); i++) {
      const y = 2.0 + i * 1.02;
      A.l([-0.38, y, T[1] + 0.32], [0.38, y + 1.0, T[1] + 0.32], 0.05, K.red);
      A.l([0.38, y, T[1] - 0.32], [0.38, y + 1.0, T[1] + 0.32], 0.05, K.red);
      A.l([-0.38, y + 1, T[1] - 0.32], [-0.38, y, T[1] + 0.32], 0.05, K.red);
      A.l([0.38, y, T[1] - 0.32], [-0.38, y + 1, T[1] - 0.32], 0.05, K.red);
      if (i % 2) A.b(0.8, 0.05, 0.7, K.white2, 0, y, T[1], { under: 1 });
    }
  } else A.b(0.8, h * 0.92, 0.7, K.red, 0, 1.85, T[1]);
  A.b(0.5, 0.3, 0.6, K.white, 0, 1.85 + h * 0.92, T[1]);
  if (f) for (const [i, y] of [4.6, 7.2].entries()) A.part('arm' + (i + 1), 'door', [0.38, y, T[1] + 0.32], 'y', () => A.b(0.16, 0.18, 1.35, K.white, -0.2, 0, 0.66, { under: 1 }), { small: 1 }); // prettier-ignore
  A.near && (A.b(0.12, 0.12, 0.12, K.white, 0, 1.85 + h * 0.92 + 0.3, T[1]), A.glow(NEON.red));
  // bridge house, dishes
  A.b(4.6, 0.85, 1.7, K.white, 0, 1.85, -4.3, { tw: 0.9, td: 0.8 });
  A.b(3.0, 0.55, 1.1, K.white, 0, 2.7, -4.35, { tw: 0.9, td: 0.8, sz: -0.05 });
  A.near && A.b(4.3, 0.1, 1.55, A.C1, 0, 2.45, -4.3, { tw: 0.98, td: 0.98 });
  if (A.near) {
    A.group(() => A.panes(0, 0, 0, 2.6, 0.2, 1, 0, K.glass), 0, 2.86, -3.83, 0, -0.17);
    A.group(() => { A.panes(0, 0, 0, 3.8, 0.06, 1, 0, K.white); A.glow(NEON.cyan); }, 0, 2.2, -3.52, 0, -0.1); // prettier-ignore
  }
  for (const k of [1, -1])
    A.part(k > 0 ? 'dish_right' : 'dish_left', 'turret', [k * 1.1, 3.25, -4.4], 'y', () => {
      A.t(0.1, 0.08, 0.3, K.white2, 0, 0, 0, 6);
      A.t(0.1, 0.5, 0.24, K.white, 0, 0.32, 0.05, 10, { rx: 0.9, in: 0.12 });
    }, { ry: k * 0.6 }); // prettier-ignore
  A.flag('flag', [0, 4.4, -4.9], 0.9, 0.5);
  A.near && A.l([0, 3.2, -4.9], [0, 4.43, -4.9], 0.04, K.white2);
  A.lights.push([0, 3, 3.6, 1, '#cfe8ff'], [0, 3.4, -3.2, 0.7, '#8fe8ff'], [0, 1.85 + h, T[1], 0.5, '#ff6a50']);
  A.wound(2.82, 0.6, 1.8, 0.32, H);
  A.wound(0.9, 1.88, -2.0, 0.5, 0, 1.8, 2.2, 1);
}, { hurt: { list: 0.05 }, sinking: { list: 0.24, trim: -0.1 } }); // prettier-ignore
SH.plasma = entry('Plasma cruiser', 'space', { w: 2.9, d: 13.4, h: 2.9 }, (A) => {
  // a white blade that hardly touches the sea, split bow, violet fire inside
  const W = K.white;
  A.hull({ L: 12, W: 1.9, n: 12, rows: [[-0.4], [0.05, FK], [0.35, FK], [0.62, W], [0.7, A.C1], [0.95, W]], deck: K.white2, sb: 0.35, ss: 0.15, rb: 0.95, rs: 0.5, sw: 0.5, sl: 0.3, p: 1.7, b: 0.35 }); // prettier-ignore
  for (const k of [1, -1]) {
    // long side blades, forward-swept
    A.group(() => A.slab([[4.9, 0.55], [1.5, 0.42], [-4.6, 0.5], [-5.6, 0.95], [-3.5, 0.98], [1.5, 0.86]], 0.22, W, 0, 0.5), k * 1.18, 0, 0, k * 0.035); // prettier-ignore
    for (const z of [2.0, -0.6, -3.2]) A.b(0.55, 0.1, 0.5, FK, k * 0.92, 0.62, z, { under: 1 });
    if (A.near) {
      strip(A, [k * 1.32, 0.72, 3.4], [k * 1.35, 0.76, -4.6], 0.05, 'violet');
      strip(A, [k * 0.35, 1.05, 4.6], [k * 0.88, 1.0, 1.2], 0.04, 'violet');
    }
    A.slab(
      [
        [-3.4, 0.95],
        [-5.3, 1.0],
        [-6.1, A.hurt > 1 ? 1.5 : 2.5],
        [-5.4, A.hurt > 1 ? 1.5 : 2.5],
      ],
      0.1,
      W,
      k * 0.72,
      0.8,
    ); // tail fins
    A.near && A.hurt < 2 && A.slab([[-5.17, 2.1], [-5.86, 2.1], [-6.08, 2.47], [-5.42, 2.47]], 0.11, A.C1, k * 0.72); // prettier-ignore
  }
  // the bridge: a smooth canopy
  A.slab(
    [
      [1.6, 0.95],
      [-3.2, 0.95],
      [-2.6, 1.65],
      [-1.0, 1.95],
      [0.2, 1.75],
    ],
    1.25,
    W,
    0,
    0.4,
  );
  A.near && A.group(() => A.panes(0, 0, 0, 0.62, 0.3, 1, 0, K.glass), 0, 1.38, 0.9, 0, -1.04);
  if (A.near) for (const k of [1, -1]) A.group(() => A.panes(0, 0, 0, 1.6, 0.13, 1, k * H, K.glass), k * 0.42, 1.52, -1.2, 0, 0, k * 0.36); // prettier-ignore
  // the great gun: a ring with violet light in its heart
  A.part('plasma', 'turret', [0, 1.05, 2.75], 'y', () => {
    A.t(0.5, 0.42, 0.14, FK, 0, 0, 0, 10);
    A.b(0.62, 0.36, 0.9, W, 0, 0.12, -0.15, { tw: 0.6, td: 0.65 });
    for (const k of [1, -1]) A.group(() => A.slab([[0.1, 0.18], [1.75, 0.26], [1.75, 0.34], [0.1, 0.46]], 0.1, W), k * 0.19, 0, 0); // prettier-ignore
    if (A.near) {
      A.z(0.07, 0.05, 1.5, K.white, 0, 0.3, 0.15, 6);
      A.glow(NEON.violet);
      A.ball(0.12, K.white, 0, 0.32, 1.7, [1, 1, 1], 7, 5);
      A.glow([3.2, 1.8, 3.8]);
    }
  });
  A.part('plasma2', 'turret', [0, 1.05, -4.1], 'y', () => {
    A.t(0.34, 0.3, 0.1, FK, 0, 0, 0, 8);
    A.b(0.42, 0.26, 0.6, W, 0, 0.1, -0.1, { tw: 0.6, td: 0.65 });
    A.z(0.05, 0.04, 0.9, K.white, 0, 0.24, 0.1, 5);
    A.glow(NEON.violet);
  }, { ry: PI }); // prettier-ignore
  // a floating ring over the bridge: the sensor
  if (A.hurt < 2)
    A.part('ring', 'rotor', [0, 2.75, -1.6], 'y', () => {
      const n = A.near ? 14 : 6;
      A.t(0.62, 0.62, 0.12, W, 0, 0, 0, n, { open: 1 });
      A.t(0.62, 0.5, 0.02, W, 0, 0.12, 0, n, { open: 1 });
      const g = lathe([[0.5, 0.12], [0.5, 0]], n); // prettier-ignore
      A.mesh(g, W);
      A.glow(NEON.violet);
      A.b(0.1, 0.13, 0.14, A.C1, 0.6, 0, 0, { under: 1 });
    });
  A.l([0, 1.9, -1.6], [0, 2.9, -1.6], 0.06, FK);
  A.near && [1, -1].forEach((k) => { A.panes(k * 0.32, 0.5, -6.02, 0.4, 0.22, 1, PI, K.white); A.glow(NEON.violet); }); // prettier-ignore
  A.lights.push([0, 1.6, 4.2, 0.8, '#c08cff'], [0, 1.2, -6.4, 0.8, '#c08cff']);
  A.wound(0.95, 0.5, 1.7, 0.26, H);
  A.wound(0.45, 1.4, -1.8, 0.32, H, 1.3);
  A.wound(0.1, 1.0, -3.2, 0.32, 0, 1.3, 1.7, 1);
});
// how fast each goes (tiles a second at full speed, a proposal) and how strong its wake is
const SPEED = { fishing: 1, cog: 1.1, galley: 1.6, longship: 1.7, fireship: 1.2, galleon: 1.2, frigate: 1.7, line: 1.2, ketch: 1.1, gunboat: 1.6, ironclad: 1.5, paddler: 1.5, destroyer: 2.8, cruiser: 2.5, battleship: 2, submarine: 1.5, carrier: 2.2, lander: 1.5, troopship: 1.8, missile: 2.9, nukesub: 2.2, supercarrier: 2.5, amphib: 2, container: 1.8, dronecarrier: 2.6, trimaran: 3.4, railgun: 3, robosub: 2.4, launchship: 1.4, plasma: 3.6 }; // prettier-ignore
for (const k in SH) SH[k].speed = SPEED[k];
export const SHIPS = SH;
export const KIT = SH;
// ================================================================ the foam
// One mesh, one draw call. Each frame: wakes.begin(); wakes.put(slot, x, z, yaw, speed, length, width, y) for every ship on the water; wakes.end().
//   slot: a number 0..cap-1 that stays with the ship while it lives; wakes.drop(slot) when it is gone. speed in tiles a second (0 = only a little foam round it).
//   Behind each ship lies a strip that remembers where it has been, so wakes curve when it turns.
const NT = 16; // remembered places of one ship
export class Wakes {
  constructor(scene, cap = 64, order = 7) {
    this.cap = cap;
    this.mem = new Float32Array(cap * (NT + 1) * 4); // a row a ship: x, z, when, strength. The last place: length, width, step, 0
    this.tex = new THREE.DataTexture(this.mem, NT + 1, cap, THREE.RGBAFormat, THREE.FloatType);
    this.tex.needsUpdate = true;
    this.live = new Uint8Array(cap);
    const P = [],
      I = [],
      S = 15,
      C = 8,
      add = (rows, cols, kind, side) => {
        const o = P.length / 3;
        for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) P.push(i / rows, (j / cols) * (kind ? side : 2) - (kind ? 0 : 1), kind);
        for (let i = 0; i < rows; i++)
          for (let j = 0; j < cols; j++) {
            const a = o + i * (cols + 1) + j,
              b = a + cols + 1;
            I.push(a, a + 1, b, b, a + 1, b + 1);
          }
      };
    add(S, C, 0, 1);
    add(9, 3, 1, 1);
    add(9, 3, 1, -1);
    const g = (this.g = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    g.setIndex(I);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); // x z yaw speed
    this.no = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2); // slot, height
    this.at.setUsage(THREE.DynamicDrawUsage);
    this.no.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('at', this.at);
    g.setAttribute('no', this.no);
    g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { ...U, uMem: { value: this.tex } },
      vertexShader: `${DECL} uniform highp sampler2D uMem; in vec4 at; in vec2 no; out vec4 q; out vec4 k; out vec3 w;
vec4 M(int i){ return texelFetch(uMem,ivec2(i,int(no.x+.5)),0); }
void main(){ vec4 L=M(${NT}); float c=cos(at.z),s=sin(at.z),B=L.y*.5,v=clamp(at.w/2.5,0.,1.3); vec2 f=vec2(s,c),r=vec2(c,-s); vec2 p; float y=no.y+.015;
  if(position.z<.5){ // the strip behind
    int i=int(position.x*15.+.5); vec4 a=i==0?vec4(at.xy-f*L.x*.40,uTime,v):M(i-1),b=i==0?M(0):i==1?vec4(at.xy-f*L.x*.40,uTime,v):M(i-2),d=M(min(i,${NT - 1})); vec2 t=i==0?f:(b.xy-d.xy); t=dot(t,t)>1e-6?normalize(t):f;
    float far=distance(a.xy,at.xy-f*L.x*.40),l=i==0?0.:max(far,(float(i)-1.)*L.z),h=B*.9+l*.20+.25; p=a.xy+vec2(t.y,-t.x)*position.y*h; q=vec4(position.y*h,l,h,0.); k=vec4(B,a.w*(1.-smoothstep(4.,9.,uTime-a.z)),L.x,1.-smoothstep(.45,1.,position.x));
    if(i>0&&a.z<=0.) k.y=0.;
  } else { // foam along the hull, thrown up at the bow
    float t=position.x,u=abs(position.y),e=sign(position.y+1e-5); if(position.z>.5&&u<.001) e=gl_VertexID>=${(S + 1) * (C + 1) + 10 * 4}?-1.:1.; float z=mix(.505,-.47,t)*L.x; float hw=B*pow(clamp(1.-pow(max(0.,1.-t/.52),1.9),0.,1.),1.)*mix(1.,.72,smoothstep(.65,1.,t))*.90; if(L.w>.5) hw=B*.97; float bw=smoothstep(0.,.10,t)*(1.-smoothstep(.12,.48,t));
    float o=u*(.10+.05*v+bw*v*(.16+.26*B)*(1.+t*2.)); y+=bw*v*v*(.05+.10*B)*sin(u*3.); p=at.xy+f*z+r*e*(hw+o-.05); q=vec4(u,t*L.x,t,1.); k=vec4(B,v,L.x,bw); }
  w=vec3(p.x,y,p.y); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `${DECL} in vec4 q; in vec4 k; in vec3 w; out vec4 o;
void main(){ vec4 n=texture(uNa,w.xz*.16+uTime*vec2(.004,-.003)),n2=texture(uNa,w.xz*.47-uTime*vec2(.008,.006)); float a=0.,dk=0.;
  float bub=n.r*.55+n2.g*.45;
  if(q.w<.5){ float x=abs(q.x),l=q.y,B=k.x,st=k.y; float mid=exp(-pow(x/(B*.62+l*.045),2.))*exp(-l/(k.z*1.7)); float arm=B*.75+l*.165,wd=.07+B*.10+l*.022,ln=exp(-pow((x-arm)/wd,2.))*exp(-l/(k.z*2.1)); float in2=smoothstep(arm,arm*.55,x);
    a=mid*smoothstep(.62-.5*mid,.80-.38*mid,bub+.12)*1.05+ln*smoothstep(.40,.62,bub+.10)*.85; float rp=sin(l*5.2/(.6+B*.5)-x*1.6+n.g*2.); a+=in2*smoothstep(.55,.95,rp)*.13*exp(-l/(k.z*1.5)); dk=in2*exp(-l/(k.z*1.4))*.20; float g=smoothstep(0.,.35,st)*min(1.,.35+st)*k.w; a*=g; dk*=g; a*=smoothstep(0.,k.z*.16,l); dk*=smoothstep(0.,k.z*.16,l); }
  else { float u=q.x,v=k.y,bw=k.w; float s=texture(uNa,vec2(q.y*.35+uTime*(.05+.22*v),u*.11+k.z)).r*.6+n2.b*.4; float edge=(1.-smoothstep(.35,1.,u)); a=edge*mix(.30,1.,clamp(bw*v*1.6+v*.35,0.,1.))*smoothstep(.62-.42*bw*v-.12*v,.74-.30*bw*v,s+.08+.12*(1.-u)); a*=mix(1.,smoothstep(.34,.60,s+.16*(1.-u)),.75); a*=1.-.5*smoothstep(.85,1.,q.z); }
  a=clamp(a,0.,.96); vec3 c=vec3(.80,.87,.89)*(uSkyA*1.15+uSunC*.42)*(.80+.40*n2.r); c+=vec3(.05,.10,.09)*(uSkyA+uSunC*.2)*dk; float al=max(a,dk*.7); if(al<.004) discard; o=vec4(c*a+vec3(.022,.060,.058)*(uSkyA+uSunC*.35)*dk*(1.-a),al); }`,
    });
    this.me = new THREE.Mesh(g, m);
    this.me.frustumCulled = false;
    this.me.renderOrder = order;
    scene?.add(this.me);
    this.n = 0;
  }
  begin() {
    this.n = 0;
  }
  put(slot, x, z, yaw, speed, len, wide, y = 0, twin = 0) {
    if (this.n >= this.cap || slot < 0 || slot >= this.cap) return;
    const m = this.mem,
      o = slot * (NT + 1) * 4,
      step = len * 0.26,
      now = U.uTime.value,
      f = Math.min(1.3, Math.max(0, speed / 2.5)),
      sx = x - Math.sin(yaw) * len * 0.4,
      sz = z - Math.cos(yaw) * len * 0.4;
    const far = Math.hypot(m[o] - sx, m[o + 1] - sz);
    if (!this.live[slot] || far > len * 3) {
      this.live[slot] = 1;
      for (let i = 0; i < NT; i++) {
        m[o + i * 4] = sx - Math.sin(yaw) * i * step * 0.02;
        m[o + i * 4 + 1] = sz - Math.cos(yaw) * i * step * 0.02;
        m[o + i * 4 + 2] = m[o + i * 4 + 3] = 0;
      }
    } else if (far >= step) {
      m.copyWithin(o + 4, o, o + (NT - 1) * 4);
      m[o] = sx;
      m[o + 1] = sz;
      m[o + 2] = now;
      m[o + 3] = f;
    }
    const e = o + NT * 4;
    m[e] = len;
    m[e + 1] = wide;
    m[e + 2] = step;
    m[e + 3] = twin ? 1 : 0;
    const i = this.n++;
    this.at.setXYZW(i, x, z, yaw, speed);
    this.no.setXY(i, slot, y);
  }
  drop(slot) {
    this.live[slot] = 0;
  }
  end() {
    this.g.instanceCount = this.n;
    this.me.visible = this.n > 0;
    if (!this.n) return;
    this.tex.needsUpdate = this.at.needsUpdate = this.no.needsUpdate = true;
  }
  dispose() {
    this.me.parent?.remove(this.me);
    this.g.dispose();
    this.me.material.dispose();
    this.tex.dispose();
  }
}
