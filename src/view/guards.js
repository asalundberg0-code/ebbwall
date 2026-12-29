// The soldiers at home, as one sees them: who is on the walls, who walks up and down there, who rests in the yard, how they hurry up when an enemy comes, and how they shoot.
// How many of each kind are up is counted by sim/watch.js; here every one of them gets a place on a real tower, gate or wall.
// class Guards: new Guards(people, scene) · plan(town, campaign, gone) · move(town, campaign, dt) · draw(dt) once a picture
import * as THREE from 'three';
import { Props, ownerLook, shaft } from './fx.js';
import { cue } from './fight.js';
import { U } from './gl.js';
import { part, M } from './models.js';
import { watch_share, fort_of, BOWS } from '../sim/watch.js';
const PI = Math.PI,
  frac = (x) => x - Math.floor(x),
  hash = (a, b = 0) => frac(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453),
  clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  FAR = 65535,
  D8 = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ],
  WALK = 1,
  RUN = 2,
  STRIKE = 3,
  SHOOT = 4;
export const MOST = 80,
  KINDS = ['archer', 'spear', 'crossbow', 'pike', 'swords', 'bowman', 'footman', 'raider', 'armoured'];
const BOW = new Set(BOWS),
  SHOWN = new Set(KINDS),
  PULL = { archer: 2.4, bowman: 2.7, crossbow: 5.4 },
  look = (k) => (k === 'militia' ? 'spear' : k === 'guard' ? 'armoured' : k),
  CLIMB = 1.0;
const _m = new THREE.Matrix4(),
  _p = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  _s = new THREE.Vector3(1, 1, 1),
  _d = new THREE.Vector3(),
  _z = new THREE.Vector3(0, 0, 1);

export class Guards {
  constructor(people, scene) {
    this.P = people;
    this.arrows = [];
    for (let i = 0; i < 72; i++) this.arrows.push({ on: 0, x: 0, y: 0, z: 0, X: 0, Y: 0, Z: 0, t: 0, T: 1, up: 0, big: 0 });
    this.k = 0;
    this.fallen = [];
    this.darts = new Props(scene, shaft(), 72, 0);
    this.stones = new Props(scene, M([part(new THREE.IcosahedronGeometry(0.17, 0), '#8f8a80|10', [0, 0, 0])]), 32, 0);
    this.cueT = 0;
  }
  clear() {
    this.fallen.length = 0;
    for (const a of this.arrows) a.on = 0;
    this.darts.end();
    this.stones.end();
  }
  // how far it is from what he looks at to the nearest wall with men behind it: walls may stand far outside the town
  away(c, pl, f) {
    let any = 0;
    for (const k in pl.garrison) any += pl.garrison[k];
    if (!any) return 1e9;
    let b = 1e9;
    for (const { q } of fort_of(c, pl).list) {
      const d = (q.p.x - f.x) ** 2 + (q.p.y - f.z) ** 2;
      if (d < b) b = d;
    }
    return Math.sqrt(b) + 8;
  }
  // ----- where one can stand: every tower, gate and wall of the place, best first, then all round the ring -----
  places(T, c) {
    const w = c.land,
      key = w.plan_rev;
    if (T.stand?.key === key && T.stand.w === w) return T.stand;
    const F = fort_of(c, T.pl),
      cx = T.pl.p.x,
      cy = T.pl.p.y,
      L = [];
    const put = (q, x, z, n, o = {}) => {
      const s = q.side(),
        f = q.f(),
        X = q.p.x + s.x * x + f.x * z,
        Y = q.p.y + s.y * x + f.y * z,
        flip = f.x * (q.p.x - cx) + f.y * (q.p.y - cy) < 0 && q.kind !== 'tower' ? -1 : 1,
        ox = q.kind === 'tower' ? (q.p.x - cx) / (Math.hypot(q.p.x - cx, q.p.y - cy) || 1) : f.x * flip,
        oy = q.kind === 'tower' ? (q.p.y - cy) / (Math.hypot(q.p.x - cx, q.p.y - cy) || 1) : f.y * flip,
        r = q.kind === 'tower' ? q.w / 2 + 0.6 : q.d / 2 + 0.6;
      const px = q.kind === 'tower' ? X : q.p.x + s.x * x + f.x * z * flip,
        py = q.kind === 'tower' ? Y : q.p.y + s.y * x + f.y * z * flip;
      L.push({
        q,
        n,
        x: px,
        y: py,
        h: q.h,
        face: Math.atan2(ox, oy),
        fx: q.p.x + (q.kind === 'tower' ? 0 : s.x * x) - ox * r,
        fy: q.p.y + (q.kind === 'tower' ? 0 : s.y * x) - oy * r,
        ring: Math.atan2(q.p.x - cx, q.p.y - cy),
        walk: 0,
        a: 0,
        ...o,
      });
    };
    for (const { q, n, arm } of F.list) {
      if (arm && !n) continue;
      if (q.kind === 'tower') {
        const r = q.w / 2 - 0.55,
          m = Math.min(4, n);
        for (let i = 0; i < m; i++) {
          const a = Math.atan2(q.p.x - cx, q.p.y - cy) + ((PI * 2 * ((i + 1) >> 1)) / Math.max(3, m)) * (i % 2 ? -1 : 1),
            s = q.side(),
            f = q.f(),
            dx = Math.sin(a) * r,
            dy = Math.cos(a) * r;
          put(q, dx * s.x + dy * s.y, dx * f.x + dy * f.y, i * 2, { face: a, tower: 1 });
        }
      } else if (q.kind === 'gate')
        for (let i = 0; i < Math.min(3, n); i++) put(q, ((i + 0.5) / Math.min(3, n) - 0.5) * (q.w - 1), q.d / 2 - 0.4, i * 2, { gate: 1 });
      else if (q.w > 2.4) {
        const m = q.w > 3.2 ? 2 : 1;
        for (let i = 0; i < m; i++)
          put(q, m > 1 ? (i - 0.5) * q.w * 0.46 : 0, q.d / 2 - 0.36, i ? 5 : 1, {
            walk: i ? 0 : q.w / 2 - 0.7,
            a: Math.atan2(q.side().x, q.side().y),
          });
      }
    }
    // on the ring: first a few far apart, then those between them
    const W = L.filter((s) => !s.tower && !s.gate).sort((a, b) => a.n - b.n || a.ring - b.ring);
    let i = 0;
    for (const n of [1, 5]) {
      const R = W.filter((s) => s.n === n),
        m = R.length;
      R.forEach((s, j) => {
        let v = 0,
          f = 0.5,
          k = j;
        while (k > 0) {
          v += f * (k & 1);
          k >>= 1;
          f /= 2;
        }
        s.ord = n + v * 3.9;
      });
      const G = [...R].map((s, j) => ({ s, v: s.ord, j }));
      G.sort((a, b) => a.v - b.v);
      const S = [...R],
        used = new Set();
      G.forEach((g, k) => {
        let v = 0,
          f = 0.5,
          x = k + 1;
        while (x > 0) {
          v += f * (x & 1);
          x >>= 1;
          f /= 2;
        }
        let at = Math.floor(v * m);
        while (used.has(at)) at = (at + 1) % m;
        used.add(at);
        S[at].ord = n + (k / m) * 3.9;
      });
      i += m;
    }
    for (const s of L) if (s.tower || s.gate) s.ord = s.n + (s.gate ? 0.2 : 0) + hash(s.q.id) * 0.1;
    L.sort((a, b) => a.ord - b.ord || a.q.id - b.q.id);
    const G = [];
    for (const s of T.posts) if (s.ground) G.push(s);
    return (T.stand = { key, w, L, G, posts: T.posts });
  }
  // ----- who stands where. Looked at anew twice a second -----
  plan(T, c, gone) {
    const K = this.P.crowd,
      w = c.land,
      now = this.P.t;
    if (gone || !T.pl) {
      for (const g of T.guards) K.drop(g.i);
      T.guards = [];
      T.gkey = '';
      return;
    }
    const f = U.uFocus.value,
      S = this.places(T, c);
    if (S.posts !== T.posts) {
      S.G = T.posts.filter((s) => s.ground);
      S.posts = T.posts;
      T.gkey = '';
    }
    if (now < (T.gT || 0) && T.gkey) return;
    T.gT = now + 0.5;
    const V = c._volley?.get(T.id),
      W = watch_share(c, T.pl),
      own = ownerLook(T.pl.owner || '', w),
      key = JSON.stringify([W.up, W.down, W.alarm, V?.army || 0, Math.round(f.x / 6), Math.round(f.z / 6), S.key, w.rev, own.c1, own.c2, own.sign]);
    if (key === T.gkey) return;
    const first = !T.gkey,
      turn = !first && T.galarm !== W.alarm;
    T.gkey = key;
    T.galarm = W.alarm;
    const foe = (V && c.armies.get(V.army)?.p) || (W.alarm ? this.foe(c, T.pl) : null),
      men = (u) => {
        const B = [],
          R = [];
        for (const k in u) {
          const n = look(k);
          if (!SHOWN.has(n)) continue;
          for (let i = 0; i < u[k]; i++) (BOW.has(k) ? B : R).push(n);
        }
        return [B, R];
      };
    // two of three go where the enemy is, the others stay all round
    let L = S.L.filter((s) => !s.q.dead);
    const [B, R] = men(W.up),
      need = B.length + R.length;
    if (foe) {
      const N = [...L]
          .sort((a, b) => (a.x - foe.x) ** 2 + (a.y - foe.y) ** 2 - (b.x - foe.x) ** 2 - (b.y - foe.y) ** 2)
          .slice(0, Math.ceil(need * 0.66)),
        on = new Set(N);
      L = [...N, ...L.filter((s) => !on.has(s))];
    }
    L = L.slice(0, need);
    const want = [],
      was = new Map(T.guards.map((g) => [g.s, g.kind])),
      rem = [];
    for (const s of L) {
      const k = was.get(s),
        P = k && (BOW.has(k) ? B : R),
        j = P ? P.indexOf(k) : -1;
      if (j >= 0) {
        P.splice(j, 1);
        want.push({ s, kind: k });
      } else rem.push(s);
    } // whoever stands well stays where he is
    let b = 0,
      r = 0;
    for (const s of rem) {
      const bow = b < B.length && (r >= R.length || s.tower || b / B.length <= r / R.length || (foe && want.length < need * 0.5));
      want.push({ s, kind: bow ? B[b++] : R[r++] });
    }
    // the nearest to what he looks at are drawn; all others are there as well, but nobody would see them
    const [B2, R2] = men(W.down),
      rest = [...R2, ...B2],
      G = S.G.slice().sort((a, b) => (a.x - f.x) ** 2 + (a.y - f.z) ** 2 - (b.x - f.x) ** 2 - (b.y - f.z) ** 2),
      ng = Math.min(rest.length, G.length, 24),
      top = MOST - ng;
    for (const q of want) q.d = (q.s.x - f.x) ** 2 + (q.s.y - f.z) ** 2;
    if (want.length > top) {
      want.sort((a, b) => a.d - b.d);
      want.length = top;
    }
    for (let i = 0; i < ng; i++) want.push({ s: G[i], kind: rest[i] });
    const at = new Map(T.guards.map((g) => [g.s, g])),
      stay = new Set(),
      open = [];
    for (const q of want) {
      const g = at.get(q.s);
      if (g && g.kind === q.kind) stay.add(g);
      else open.push(q);
    }
    let free = T.guards.filter((g) => !stay.has(g));
    T.guards = [...stay];
    const who = K.look(T.pl.owner, w),
      put = (q, x, y, z) => {
        const i = K.take(q.kind, x, z, y, q.s.face);
        if (i < 0) return null;
        K.who[i] = who;
        K.tone.set(own.c1, i * 3);
        const g = {
          i,
          s: q.s,
          kind: q.kind,
          x,
          y,
          lift: q.s.ground ? 0 : 1,
          go: 0,
          u: 0,
          d: hash(q.s.x, q.s.y) < 0.5 ? 1 : -1,
          wait: hash(q.s.y, q.s.x) * 8,
          shot: 0,
          rate: 0.92 + 0.16 * hash(q.s.x),
        };
        T.guards.push(g);
        return g;
      };
    for (const q of open) {
      const s = q.s;
      let g = null;
      if (turn || (W.alarm && !first)) {
        let bd = 55 * 55;
        for (const x of free)
          if (x.kind === q.kind) {
            const d = (x.x - s.x) ** 2 + (x.y - s.y) ** 2;
            if (d < bd) {
              bd = d;
              g = x;
            }
          }
      }
      if (g) {
        free.splice(free.indexOf(g), 1);
        this.leave(g);
        g.s = s;
        g.go = g.lift > 0 ? 1 : 2;
        g.wait = 0;
        T.guards.push(g);
        continue;
      }
      // with an enemy in sight newcomers come running from inside; else they simply stand there
      if (turn && W.alarm && !s.ground) {
        const dx = T.pl.p.x - s.fx,
          dy = T.pl.p.y - s.fy,
          l = Math.hypot(dx, dy) || 1,
          r = Math.min(l * 0.6, 7 + hash(s.x, 3) * 8),
          e = T.open({ x: s.fx + (dx / l) * r, y: s.fy + (dy / l) * r });
        if (e) {
          g = put(q, e.x, e.y, w.height(e));
          if (g) {
            g.lift = 0;
            g.go = 2;
          }
          continue;
        }
      }
      put(q, s.x, s.y, w.height(s) + (s.h || 0));
    }
    for (const g of free) K.drop(g.i);
    for (const g of T.guards) K.who[g.i] = who;
  }
  leave(g) {
    if (g.go === 0 && g.s.walk) {
      g.x = g.s.x + Math.sin(g.s.a) * g.u;
      g.y = g.s.y + Math.cos(g.s.a) * g.u;
    }
    g.u = 0;
    g.of = g.s;
  }
  foe(c, pl) {
    let b = null,
      bd = 1e9;
    for (const a of c.armies.values())
      if (!a.fight && a.owner !== pl.owner && a.seen && c.hostile(a.owner, pl.owner)) {
        const d = (a.p.x - pl.p.x) ** 2 + (a.p.y - pl.p.y) ** 2;
        if (d < bd) {
          bd = d;
          b = a.p;
        }
      }
    return bd < 120 * 120 ? b : null;
  }
  // ----- each picture: they walk their stretch, run up, or shoot -----
  move(T, c, dt) {
    const K = this.P.crowd,
      w = c.land,
      V = c._volley?.get(T.id),
      A = V && c.armies.get(V.army),
      M = A && (this.march?.arms.get(A.id) || A.p);
    let shooting = 0;
    for (const g of T.guards) {
      const s = g.s,
        i = g.i;
      if (g.go) {
        this.run(T, w, g, dt);
        continue;
      }
      if (s.ground) {
        K.act[i] = s.drill && U.uNight.value < 0.5 && g.kind !== 'archer' && g.kind !== 'crossbow' && g.kind !== 'bowman' && !T.galarm ? STRIKE : 0;
        K.face[i] = s.face;
        if (dt > 0) K.set(i, s.x, w.height(s), s.y, 0, 0);
        continue;
      }
      const y = w.height(s) + s.h;
      if (M && shooting < 24 && PULL[g.kind] && (M.x - s.x) ** 2 + (M.y - s.y) ** 2 < 30 * 30) {
        shooting++;
        const P = PULL[g.kind];
        K.face[i] = Math.atan2(M.x - s.x, M.y - s.y);
        K.set(i, s.x + Math.sin(s.a) * g.u, y, s.y + Math.cos(s.a) * g.u, 0, 0);
        if (!(g.shot > 0)) {
          g.shot = P * 0.985 + 0.12 + hash(i, this.P.t) * 1.5;
          g.off = 0;
        }
        g.shot -= dt;
        const left = g.shot;
        if (left <= P * 0.985) {
          K.act[i] = SHOOT;
          if (!g.off && left <= P * 0.075) {
            g.off = 1;
            this.loose(c, s.x + Math.sin(s.a) * g.u, y + 0.62, s.y + Math.cos(s.a) * g.u, A, M);
          }
        } else K.act[i] = 0;
        if (g.shot <= 0) K.act[i] = 0;
        continue;
      }
      g.shot = 0;
      if (!(s.walk > 0.6) || T.galarm) {
        K.act[i] = 0;
        K.face[i] = s.face + (T.galarm ? 0 : 0.5 * Math.sin(this.P.t * 0.13 + hash(s.x, s.y) * 40));
        K.set(i, s.x + Math.sin(s.a) * g.u, y, s.y + Math.cos(s.a) * g.u, 0, 0);
        continue;
      }
      if (g.wait > 0) {
        g.wait -= dt;
        K.act[i] = 0;
        K.face[i] = s.face;
        K.set(i, s.x + Math.sin(s.a) * g.u, y, s.y + Math.cos(s.a) * g.u, 0, 0);
        continue;
      }
      g.u += g.d * 0.62 * dt;
      if (Math.abs(g.u) > s.walk) {
        g.u = clamp(g.u, -s.walk, s.walk);
        g.d = -g.d;
        g.wait = 2 + hash(i, this.P.t) * 7;
      }
      const sx = Math.sin(s.a),
        cx = Math.cos(s.a);
      K.face[i] = s.a + (g.d < 0 ? PI : 0);
      K.act[i] = WALK;
      K.set(i, s.x + sx * g.u, y, s.y + cx * g.u, sx * g.d * 0.62, cx * g.d * 0.62);
    }
    // where a wall sinks out of the way of the eye, its men come down with it: they stand on the stub that is left
    if (this.sunk)
      for (const g of T.guards) {
        const s = g.s;
        if (s.ground || g.go) continue;
        const i = g.i,
          b = w.height(s);
        let q = this.sunk(K.px[i], b, K.py[i], s.h);
        if (q <= 0.42) continue;
        q = Math.min(1, (q - 0.42) / 0.16);
        K.pz[i] = K.qz[i] = b + s.h + (Math.min(s.h, 0.45) - s.h) * q;
      }
    if (V && V.arm && A && M) this.engine(T, c, A, M, dt);
    if (A && M.men) {
      const n = A.shot_n || 0;
      if (T.hit === A.id && n > T.hitN) this.fall(M, A, Math.min(3, n - T.hitN));
      T.hit = A.id;
      T.hitN = n;
    }
  }
  // whoever was hit falls and lies there for a while. March has taken him out of its rows already
  fall(M, a, n) {
    const K = this.march.crowd,
      w = this.P.c.land;
    for (let k = 0; k < n && M.men.length && this.fallen.length < 24; k++) {
      const m = M.men[(hash(this.P.t, k) * M.men.length) | 0],
        x = K.px[m.i] + 0.3,
        y = K.py[m.i] + 0.3,
        i = K.take(m.kind.startsWith('hero') ? 'spear' : m.kind, x, w.height({ x, y }), y, K.face[m.i]);
      if (i < 0) return;
      K.who[i] = K.who[m.i];
      K.team[i] = 0;
      K.group[i] = 0;
      this.fallen.push({ i, t: 0 });
    }
  }
  lying(dt) {
    const K = this.march?.crowd;
    let j = 0;
    for (const f of this.fallen) {
      f.t += dt;
      if (f.t > 0.05) K.act[f.i] = 10;
      if (f.t > 14) {
        K.drop(f.i);
        continue;
      }
      this.fallen[j++] = f;
    }
    this.fallen.length = j;
  }
  // go 1: down from where he stood. 2: over the ground to the foot. 3: up
  run(T, w, g, dt) {
    const K = this.P.crowd,
      s = g.s,
      i = g.i,
      fast = T.galarm,
      v = fast ? 2.7 : 1.15;
    let vx = 0,
      vy = 0;
    const to = (x, y, sp) => {
      const l = Math.hypot(x - g.x, y - g.y),
        m = Math.min(l, sp * dt);
      if (l > 0.001) {
        g.x += ((x - g.x) / l) * m;
        g.y += ((y - g.y) / l) * m;
        vx = ((x - g.x) / l) * sp;
        vy = ((y - g.y) / l) * sp;
      }
      return l - m < 0.06;
    };
    if (g.go === 1) {
      const o = g.of;
      g.lift = Math.max(0, g.lift - dt / CLIMB);
      if (to(o.fx ?? g.x, o.fy ?? g.y, 1.4) && g.lift <= 0) g.go = 2;
      g.h = (o.h || 0) * g.lift;
    } else if (g.go === 2) {
      const X = s.ground ? s.x : s.fx,
        Y = s.ground ? s.y : s.fy,
        D = Math.hypot(X - g.x, Y - g.y);
      g.h = 0;
      if (D < 1.6) {
        if (to(X, Y, v)) g.go = s.ground ? 0 : 3;
      } else {
        const x0 = g.x,
          y0 = g.y,
          e =
            s.cell >= 0 && s.maskOf === T.mask
              ? s
              : (() => {
                  const e = T.open({ x: X, y: Y });
                  s.cell = e ? T.cell(e.x, e.y) : -1;
                  s.maskOf = T.mask;
                  return s;
                })(),
          cl = T.cell(g.x, g.y);
        if (e.cell < 0 || cl < 0) {
          g.x = X;
          g.y = Y;
        } else {
          const F = T.way(e.cell);
          if (F) {
            if (F[cl] === FAR && !this.P.step(T, F, g)) {
              g.x = X;
              g.y = Y;
            } else {
              const cc = T.cell(g.x, g.y);
              let b = F[cc],
                bi = -1;
              const W = T.W,
                x = cc % W,
                y = (cc / W) | 0;
              for (let q = 0; q < 8; q++) {
                const x2 = x + D8[q][0],
                  y2 = y + D8[q][1];
                if (x2 < 0 || y2 < 0 || x2 >= W || y2 >= T.H) continue;
                const n = y2 * W + x2;
                if (q > 3 && !(T.mask[y * W + x2] && T.mask[n - x2 + x])) continue;
                const z = F[n] + (q > 3 ? 0.4 : 0);
                if (F[n] !== FAR && z < b) {
                  b = z;
                  bi = n;
                }
              }
              if (bi >= 0)
                to((bi % W) + T.x0 - T.hf + 0.5 + (hash(i, 1) - 0.5) * 0.5, ((bi / W) | 0) + T.y0 - T.hf + 0.5 + (hash(i, 2) - 0.5) * 0.5, v);
              else to(X, Y, v);
            }
          }
        }
        g.vx = vx;
        g.vy = vy;
        if (T.keep(g, x0, y0, dt) > 2.5) {
          g.no = 0;
          g.x = X;
          g.y = Y;
        }
      }
    } // never through a wall on the way
    else {
      g.lift = Math.min(1, g.lift + dt / CLIMB);
      if (to(s.x, s.y, 1.2) && g.lift >= 1) {
        g.go = 0;
        g.u = 0;
        g.wait = 1 + hash(i) * 4;
      }
      g.h = s.h * g.lift;
    }
    const sp = Math.hypot(vx, vy);
    K.act[i] = sp > 0.15 ? (sp > 1.9 ? RUN : WALK) : 0;
    if (sp > 0.15) K.face[i] = Math.atan2(vx, vy);
    K.set(i, g.x, w.height(g) + (g.h || 0), g.y, vx, vy);
  }
  // ----- arrows, from the man who shot to a man of that army -----
  loose(c, x, y, z, a, M, big = 0) {
    const q = this.arrows[(this.k = (this.k + 1) % this.arrows.length)],
      L = M.men,
      K = this.march?.crowd,
      m = L?.length && K ? L[(hash(x + this.P.t, z) * L.length) | 0] : null,
      r = hash(z, this.P.t) * 6.28,
      miss = hash(this.P.t, x) < 0.6 ? 0.5 + hash(x, z) * 1.3 : 0.1,
      X = (m ? K.px[m.i] : M.x) + Math.sin(r) * miss,
      Z = (m ? K.py[m.i] : M.y) + Math.cos(r) * miss,
      d = Math.hypot(X - x, Z - z);
    q.on = 1;
    q.x = x;
    q.y = y;
    q.z = z;
    q.X = X;
    q.Y = c.land.height({ x: X, y: Z }) + 0.12;
    q.Z = Z;
    q.t = 0;
    q.T = d / (big ? 13 : 19);
    q.up = big ? d * 0.32 : d * 0.11;
    q.big = big;
    if (this.P.t > this.cueT) {
      this.cueT = this.P.t + 0.16;
      cue('shot', x, z, { kind: big ? 'stone' : 'arrow' });
    }
  }
  engine(T, c, a, M, dt) {
    T.engT = (T.engT || 0) - dt;
    if (T.engT > 0) return;
    T.engT = 5.5;
    for (const { q, arm, r } of fort_of(c, T.pl).list)
      if (arm && !q.dead && (q.p.x - M.x) ** 2 + (q.p.y - M.y) ** 2 < r * r * 1.2) {
        const y = c.land.height(q.p) + q.h + 1;
        this.loose(c, q.p.x, y, q.p.y, a, M, q.arm === 'thrower' ? 1 : 0);
      }
  }
  draw(dt) {
    if (this.fallen.length) this.lying(dt);
    for (const q of this.arrows) {
      if (!q.on) continue;
      q.t += dt;
      const u = Math.min(1, q.t / q.T);
      if (u >= 1 && q.on === 1) {
        q.on = 2;
        if (!q.big) {
          if (hash(q.X, q.Z) < 0.3) cue('hit', q.X, q.Z, { kind: 'arrow' });
        } else {
          this.P.men.fx?.dust?.(q.X, q.Y, q.Z, 8, 1);
          cue('hit', q.X, q.Z, { kind: 'stone' });
        }
      }
      if (q.t > q.T + (q.big ? 20 : 7)) {
        q.on = 0;
        continue;
      }
      const x = q.x + (q.X - q.x) * u,
        z = q.z + (q.Z - q.z) * u,
        y = q.y + (q.Y - q.y) * u + 4 * q.up * u * (1 - u);
      if (q.big) {
        this.stones.at(x, y, z, q.t * 5 * (u < 1 ? 1 : 0), 0, 0, 1, 0, 0.5, 0);
        continue;
      }
      _d.set(q.X - q.x, q.Y - q.y + 4 * q.up * (1 - 2 * u), q.Z - q.z).normalize();
      _q.setFromUnitVectors(_z, _d);
      _p.set(x, y + (u >= 1 ? 0.18 : 0), z);
      _m.compose(_p, _q, _s);
      this.darts.mat(_m);
    }
    this.darts.end();
    this.stones.end();
  }
}
