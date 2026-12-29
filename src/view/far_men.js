// Everybody who is not close to the eye. Once a step of the game (20 a second) each man's cell of numbers is written; the chip shows him walking, striking and falling between two steps without any help from the page.
// class FarMen: new FarMen(soldiers) · sweep(b, mix, dt, x): goes over everybody when a step has passed or the eye has moved; afterwards near[0..nn] are the men for soldiers.js, all others are written and drawn · place(i, mix): where one of them is right now
// The motions come from man_reel.js, the shapes from soldiers.js. It keeps the same notes about each man as the close-up drawing does (yaw, steps, when he fell), so that he can pass from one to the other.
import { Throng, reel } from './throng.js';
import { ManReel, MOT, PACE, PACES, period, beat, STRIKE_LEN, DIE_LEN, IDLE_LEN, FOLKS, YOUNG, SHIELD, TOWN } from './man_reel.js';
import { stride } from './folk_move.js';
import { crowdFolkMat } from './folk_paint.js';
import { crowdBeastMat, coatOf, seat } from './beasts.js';
import { CELL } from './reel.js';
import { worn, second } from './folk_ages.js';
import { cutaway, on, shapeOf, steedOf, cutAs, SCALE, WIDE, LIE, WOODS } from './soldiers.js';
import { HORSE, FAMILY } from './war_men.js';
import { worldOf } from './fx.js';
import { LOOKS, as, shoots, later } from './army_ages.js';
const PI = Math.PI,
  T2 = PI * 2,
  clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  A = { STAND: 0, WALK: 1, RUN: 2, STRIKE: 3, SHOOT: 4, CLIMB: 5, CARRY: 6, PUSH: 7, FILL: 8, FLEE: 9, DIE: 10, GONE: 11 },
  SWORDS = new Set(['swords', 'lord', 'captain', 'hero_ysolt', 'raider', 'mailbrother', 'deckaxe']),
  NEAR = 120, // squared: closer than this he is drawn with all his joints worked out for each picture
  FLEES = stride(3.2, 1),
  CARRIES = stride(1.05, 0),
  PUSHES = stride(0.6, 0);
export const men = new ManReel(reel);
// how plain a man may be: 1 as before from close by, 0 plain, -1 and -2 fewer and fewer corners. Numbers are distances squared
// ease: 1, or more when the pictures come too slowly (never for men closer than 19)
const plain = (d2) => (d2 < 335 ? 1 : d2 < 1600 ? 0 : d2 < 5200 ? -1 : -2);
const steed = (d2) => (d2 < 140 ? 2 : d2 < 620 ? 1 : d2 < 2400 ? 0 : d2 < 6400 ? -1 : -2);
export class FarMen {
  constructor(S, o = {}) {
    this.S = S;
    this.T = new Throng(S.root);
    this.T.rig('man', crowdFolkMat);
    if (S.herd) this.T.rig('beast', crowdBeastMat);
    this.n = 0;
    this.nn = 0;
    this.nf = 0;
    this.made = new Map();
    this.last = -1;
    this.ease = 1;
    this.slow = 0;
    this.e = { x: 1e9, y: 0, z: 0, a: 0, b: 0, c: 0 };
    this.cap = o.cap || 64;
    // one of each is drawn once at the start, so that the chip has its programs ready
    this.set('spear', 0);
    if (S.herd) this.horse(0);
  }
  // the set for a kind at a closeness; names are looked up once
  set(kind, q) {
    let m = this.made.get(kind);
    if (!m) this.made.set(kind, (m = [null, null, null, null]));
    let s = m[q + 2];
    if (s) return s;
    const g = shapeOf(kind, q);
    if (!g) return this.set(kind, q > 0 ? 0 : q + 1); // still being cut: the next one stands in
    return (m[q + 2] = this.T.set('man', kind + q, g, this.cap, -1.95 + (q > 0 ? 0 : 0.01 * (1 - q))));
  }
  horse(q) {
    const L = (this.steeds ??= [null, null, null, null, null]);
    if (L[q + 2]) return L[q + 2];
    const g = steedOf(q);
    if (!g) return this.horse(q + 1); // still being cut
    return (L[q + 2] = this.T.set('beast', 'horse' + q, g, this.cap, -1.9 + (q < 0 ? -0.01 * q : 0)));
  }
  room(n) {
    if (n <= this.n) return;
    const F = (k, m, Y = Float32Array) => {
      const a = new Y(n * m);
      if (this[k]) a.set(this[k]);
      this[k] = a;
    };
    F('C', CELL);
    F('H', CELL);
    F('has', 1, Uint8Array); // 0 nothing known, 1 close by, 2 his cell is good
    F('near', 1, Int32Array);
    F('far', 1, Int32Array);
    F('gx', 1);
    F('gz', 1);
    F('hh', 1);
    F('mk', 1, Float64Array);
    F('pi', 1, Uint8Array);
    F('rk', 1, Uint8Array);
    F('fire', 1, Uint8Array);
    this.n = n;
  }
  start() {
    this.has?.fill(0);
    this.last = -1;
    this.nn = this.nf = 0;
    this.ease = 1;
    this.slow = 0;
    this.T.clear();
  }
  // 40 pictures in a row that took over 20 ms: from now on in this fight men farther off are drawn plainer. Only the picture, never the battle
  pace(t) {
    const d = t - (this.was || 0);
    this.was = t;
    if (d < 20 || d > 400) this.slow = 0;
    else if (this.ease === 1 && ++this.slow > 40) this.ease = 2;
  }
  // the motions a fight will need, made while there is time. Gives small pieces of work
  *ready(b, kinds) {
    for (const k of kinds) {
      const ride = b.ride ? 0 : HORSE.has(k) ? 1 : 0,
        every = b.u_every?.[b.kind.indexOf(k)] || 0,
        need = ride
          ? [
              [MOT.saddle, 3],
              [MOT.strike, 6, SWORDS.has(k) ? 1 : 3],
            ]
          : [
              [MOT.idle, 4],
              [MOT.walk, 3],
              [MOT.walk, 8, 1, 5],
              [MOT.run, 5, 1, 3],
              [MOT.run, 10, 1, 8],
              [MOT.strike, 6, SWORDS.has(k) ? 1 : 3],
              [MOT.shoot, shoots(k) ? 2 : /archer|bowman|crossbow/.test(as(k)) ? 1 : 0],
              [MOT.duck, shoots(k) ? 4 : 0],
              [MOT.climb, 1],
            ];
      need.push([MOT.die, 16], [MOT.cheer, 2], [MOT.flee, 2]);
      for (const [m, n, by = 1, from = 0] of need)
        for (let v = from; v < n; v += by) {
          men.row(k, m, v, 0, 0, 0, ride, every);
          yield;
        }
      for (const q of [1, 0, -1, -2]) {
        this.set(k, q);
        yield;
      }
    }
  }
  sweep(b, mix, dt, x) {
    const S = this.S,
      e = x.e,
      E = this.e;
    this.room(S.ph.length);
    const live = b.who ? dt > 0 || b.n !== this.many : b.t !== this.last,
      moved = (e.x - E.x) ** 2 + (e.y - E.y) ** 2 + (e.z - E.z) ** 2 > 0.6 || x.fx * E.a + x.fy * E.b + x.fz * E.c < 0.995;
    this.T.look(mix, e, S.hits ? 0.46 : 0);
    if (!live && !moved) return false;
    const ds = !live ? 0 : b.who ? Math.max(dt, 1e-4) : this.last < 0 || b.t < this.last ? 0.05 : Math.min(0.5, b.t - this.last);
    this.last = b.t;
    this.many = b.n;
    E.x = e.x;
    E.y = e.y;
    E.z = e.z;
    E.a = x.fx;
    E.b = x.fy;
    E.c = x.fz;
    const T1 = b.who ? S.t : S.t + (1 - mix) * 0.05,
      has = this.has,
      act = b.act,
      nb = b.n;
    if (live && x.info)
      for (const q of x.info.values()) {
        q.front = q.next > -9 ? q.next : 0;
        q.next = -9;
      }
    if (!(this.turns = ((this.turns || 0) + 1) & 31))
      for (const s of this.T.sets) {
        const [, k, q] = /^(.*?)(-?\d)$/.exec(s.name);
        if (!s.low && s.tris > 200) this.T.shade(s, cutAs(k, -2));
        if (!s.low1 && s.tris > 200 && +q > -2 && +q < 2) this.T.shade(s, cutAs(k, q - 1), 'low1');
      }
    this.T.begin();
    this.nn = this.nf = 0;
    x.lit = 0;
    for (let i = 0; i < nb; i++) {
      if (S.hide?.[b.kind[i]]) continue; // a machine: machine_kinds.js draws it
      let a = act[i];
      if (a === A.GONE) {
        if (b.who || S.last[i] !== A.DIE) {
          S.last[i] = A.GONE;
          has[i] = 0;
          continue;
        }
        a = A.DIE;
      }
      const X = b.px[i] - e.x,
        Y = b.pz[i] - e.y,
        Z = b.py[i] - e.z,
        d2 = X * X + Y * Y + Z * Z,
        near = d2 < (has[i] === 1 ? NEAR * 1.2 : NEAR);
      if (live && x.info) this.ranks(b, i, x.info);
      if (near) {
        if (has[i] === 2) this.hand(i, mix);
        has[i] = 1;
        this.near[this.nn++] = i;
        continue;
      }
      const out = d2 > 60 && X * x.fx + Y * x.fy + Z * x.fz < 0.66 * Math.sqrt(d2) - (b.who && x.night ? 8.5 : 3.5);
      if (out) {
        // not in the picture: only what must not be forgotten
        if (S.last[i] !== a) this.turn(b, i, a, T1, x);
        if (a !== A.DIE) S.yaw[i] = 99;
        S.lx[i] = 1e9;
        has[i] = 0;
        continue;
      }
      if (live || has[i] !== 2) this.write(b, i, a, d2, ds, T1, x);
      has[i] = 2;
      if (this.show(b, i, a, d2, T1, x)) this.far[this.nf++] = i;
    }
    this.T.end();
    return true;
  }
  ranks(b, i, info) {
    const g = info.get(b.group[i]);
    if (!g || b.act[i] >= A.DIE) return;
    const f = (b.px[i] - g.x) * Math.sin(b.face[i]) + (b.py[i] - g.y) * Math.cos(b.face[i]);
    if (f > g.next) g.next = f;
  }
  // he begins something else
  turn(b, i, act, t, x) {
    const S = this.S,
      H1 = S.hits,
      first = S.last[i] === 255;
    S.last[i] = act;
    S.at[i] = first && act === A.DIE ? -9 : t;
    if (act === A.DIE) {
      const h = H1 && H1.since(i) < 0.6,
        sd = S.sd[i],
        s2 = S.sd2[i],
        yaw = S.yaw[i] === 99 ? b.face[i] : S.yaw[i];
      S.dd[i] = (h ? H1.dir[i] : yaw + (sd < 0.42 ? PI : 0) + (s2 - 0.5) * 1.4) + (h ? (s2 - 0.5) * 0.7 : 0);
      S.dk[i] = h && H1.pow[i] > 1.6 ? 3 : s2 < 0.34 ? 1 : sd < 0.3 ? 2 : 0;
      if (S.yaw[i] === 99) S.yaw[i] = yaw;
    }
  }
  write(b, i, act, d2, ds, t, x) {
    const S = this.S,
      C = this.C,
      o = i * CELL,
      H1 = S.hits,
      kind = S.kind(b, i),
      team = b.team[i],
      look = b.who ? b.looks[b.who[i]] : x.side ? x.side[team] : null,
      ride = !!S.herd && (b.ride ? b.ride[i] > 0 : HORSE.has(kind)),
      pose = b.pose ? b.pose[i] : 0,
      item = b.item ? b.item[i] : 0,
      sd = S.sd[i],
      s2 = S.sd2[i],
      known = this.has[i] === 2 && ds > 0,
      free = H1 && !(b.at && b.at[i]),
      nx = free ? H1.ox[i] : 0,
      nz = free ? H1.oz[i] : 0,
      px = b.px[i] + nx,
      pz = b.py[i] + nz,
      big = (S.far[i] = H1 ? 1 + 0.46 * ss(24, 78, Math.sqrt(d2)) : 1),
      size = (SCALE[kind] || 1) * (0.95 + 0.11 * s2) * (b.grow || 1);
    let py = b.pz[i] + (H1 ? H1.oy[i] : 0),
      qy = b.qz[i];
    const first = S.last[i] === 255;
    if (S.last[i] !== act) this.turn(b, i, act, first ? t : t - ds, x);
    const u = t - S.at[i];
    if (act === A.DIE) {
      // the wall under him is gone, or sunk out of the way
      const w = worldOf(b);
      if (w && py > 0.1) {
        const g = w.height({ x: px, y: pz });
        if (H1 && x.CK > 0.4 && py > 0.9 && py > g + 0.9 && cutaway(px - x.fd.x, pz - x.fd.z, x.e, x.fd, py, 1.8) * x.CK > 0.2) py = qy = g;
        if (py - S.lift[i] > g + 0.05 && !on(w, px, pz)) {
          S.drop[i] += 9 * ds;
          S.lift[i] = Math.min(py - g, S.lift[i] + S.drop[i] * ds);
        }
      }
      const L = S.lift[i] + (u > LIE ? (u - LIE) * 0.05 : 0);
      py -= L;
      qy -= L;
    }
    const y0 = known ? C[o + 5] : qy;
    // speed, the way he looks and his steps
    const vx = (b.px[i] - b.qx[i]) * 20,
      vz = (b.py[i] - b.qy[i]) * 20,
      v = Math.sqrt(vx * vx + vz * vz);
    if (known) S.sp[i] += (v - S.sp[i]) * Math.min(1, ds * 8);
    else if (first || S.lx[i] > 1e8) S.sp[i] = v;
    const sp = S.sp[i];
    let yaw0 = S.yaw[i];
    if (yaw0 === 99) yaw0 = S.yaw[i] = b.face[i];
    let yaw1 = yaw0;
    if (act !== A.DIE && ds) {
      let d = b.face[i] - yaw0;
      d -= Math.round(d / T2) * T2;
      yaw1 = yaw0 + d * (1 - Math.exp(-ds * 9));
      S.yaw[i] = yaw1;
    }
    let step = 0;
    if (S.lx[i] < 1e8) {
      const ax = px - S.lx[i],
        az = pz - S.lz[i],
        l = Math.sqrt(ax * ax + az * az);
      if (l < 1.2) step = ax * Math.sin(yaw1) + az * Math.cos(yaw1) < -0.35 * l ? -l : l;
    }
    S.lx[i] = px;
    S.lz[i] = pz;
    const S0 = size * big,
      sv = sp / S0,
      run = act === A.RUN || act === A.FLEE || (sp > 2.05 && !ride),
      ks = known ? 1 - Math.exp(-ds * 8) : 1;
    S.rn[i] += ((run ? 1 : 0) - S.rn[i]) * ks;
    S.mv[i] += ((sp > 0.18 ? 1 : 0) - S.mv[i]) * ks;
    const goes = S.mv[i] > 0.5,
      town = TOWN.has(kind),
      steps = S.ph[i];
    // which motion, and how far through it he is: by the clock, or by the ground he covers
    let m = MOT.idle,
      vr = 0,
      ph = 0,
      by = 0,
      len = 0,
      fade = 0.16;
    const swift = S.rn[i] > 0.5;
    if (act === A.DIE) {
      m = MOT.die;
      vr = S.dk[i] | (Math.cos(S.dd[i] - yaw1) < 0 ? 4 : 0) | (sd >= 0.5 ? 8 : 0);
      ph = clamp(u / DIE_LEN, 0, 0.9999);
      fade = 0.08;
    } else if (S.wins >= 0 && S.wins === team && act <= A.WALK && H1 && S.wonT + sd * 0.2 + u * 0.6 > 0.25) {
      m = MOT.cheer;
      vr = s2 > 0.45 ? 1 : 0;
      ph = (t * (1 + sd * 0.33)) / (PI / 3.6) + sd * 6;
      fade = 0.35;
    } else if (town && act !== A.FLEE && (pose || item)) {
      m = MOT.pose;
      vr = (goes ? 1 : 0) | (s2 >= 0.5 ? 2 : 0);
      if (goes) by = CARRIES;
      else ph = t / beat(pose) + sd * 3;
    } else if (act === A.STRIKE) {
      if (H1 && b.cool) {
        const pre = b.cool[i] - b.t,
          post = b.t - b.act_t[i];
        m = MOT.strike;
        vr = SWORDS.has(kind) ? (H1.cnt[i] + (pre < 0.5 ? 0 : 2) + ((sd * 9) | 0)) % 3 : 0;
        ph = clamp(((pre < 0.5 ? -Math.max(pre, 0) : H1.cnt[i] ? post : 9) + 0.5) / STRIKE_LEN, 0, 0.9999);
        fade = 0.1;
      } else {
        m = MOT.fence;
        ph = u * (ride ? 0.9 : 0.76) + sd;
      }
      if (s2 >= 0.5) vr += m === MOT.strike ? 3 : 1;
    } else if (act === A.SHOOT) {
      const at = b.act_t ? b.act_t[i] : 0,
        since = at > 0 && at <= b.t ? b.t - at : u,
        ev = b.u_every?.[b.kind[i]] || 5.4;
      m = MOT.shoot;
      ph = since / period(kind, ev);
      if (shoots(kind)) vr = (s2 >= 0.5 && !(b.at && b.at[i])) || x.info?.get(b.group[i])?.duck > 0.5 ? 1 : 0;
      if (shoots(kind) || kind === 'crossbow' || kind === 'greatbow') ph = Math.min(ph, 0.9999);
      len = ev;
    } else if (act === A.CLIMB) {
      m = MOT.climb;
      ph = (t * 4.2) / T2 + sd;
    } else if (act === A.CARRY) {
      m = MOT.carry;
      vr = goes ? 1 : 0;
      by = CARRIES;
    } else if (act === A.PUSH) {
      m = MOT.push;
      vr = goes ? 1 : 0;
      by = PUSHES;
    } else if (act === A.FILL) {
      m = MOT.fill;
      ph = u * 0.55 + sd;
    } else if (act === A.FLEE && !ride) {
      m = MOT.flee;
      vr = s2 >= 0.65 ? 1 : 0;
      by = FLEES;
    } else if (pose || item) {
      m = MOT.pose;
      vr = (goes ? 1 : 0) | (s2 >= 0.5 ? 2 : 0);
      if (goes) by = CARRIES;
      else ph = t / beat(pose) + sd * 3;
    } else {
      const g = x.info?.get(b.group[i]);
      let rk = 0;
      if (g) rk = (g.front - ((px - g.x) * Math.sin(b.face[i]) + (pz - g.y) * Math.cos(b.face[i]))) / 0.62;
      if (!ride && g && g.low > 0.5 && kind === 'pike') {
        if (Math.abs(rk - this.rk[i]) > 0.7) this.rk[i] = clamp(Math.round(rk), 0, 4);
        m = MOT.low;
        vr = (goes ? 1 : 0) | (this.rk[i] << 1);
        fade = 0.5;
        by = goes ? PUSHES : 0;
      } else if (!ride && g && g.shields && act <= A.WALK && SHIELD.has(kind)) {
        if (Math.abs(rk - this.rk[i]) > 0.7) this.rk[i] = clamp(Math.round(rk), 0, 4);
        m = MOT.roof;
        vr = (goes ? 1 : 0) | (this.rk[i] > 0 ? 2 : 0);
        fade = 0.3;
        by = goes ? PUSHES : 0;
      } else if (!ride && !town && g && g.duck > 0.15 + sd * 0.7 && act <= A.RUN) {
        // under fire: down, one after the other
        m = MOT.duck;
        vr = (goes ? 1 : 0) | (s2 >= 0.5 ? 2 : 0);
        fade = 0.35;
        by = goes ? CARRIES : 0;
      } else if (goes && !ride) {
        // the nearest of five speeds, and he does not change it for a trifle
        let p = this.pi[i];
        if (swift !== p > 2) p = swift ? 3 : 0;
        const lo = swift ? 3 : 0,
          hi = swift ? 4 : 2;
        while (p < hi && sv > (PACE[p] + PACE[p + 1]) * 0.5 + 0.12) p++;
        while (p > lo && sv < (PACE[p] + PACE[p - 1]) * 0.5 - 0.12) p--;
        this.pi[i] = p;
        m = swift ? MOT.run : MOT.walk;
        vr = p + (s2 > 0.4 ? 5 : 0);
        by = PACES[p];
      } else if (
        !ride &&
        act === A.STAND &&
        (team === 1 || x.side) &&
        !b.who &&
        b.t > 1 &&
        s2 > 0.55 &&
        Math.sin(t * 0.33 + sd * 60) > 0.6 &&
        !town
      ) {
        m = MOT.taunt;
        ph = (t * 2.6 + sd * 20) / T2;
        fade = 0.3;
      } else {
        vr = (s2 * 4) & 3;
        ph = t / IDLE_LEN + sd;
      }
    }
    let gait = 0;
    if (ride && act !== A.DIE) {
      gait = sp < 0.15 ? 0 : sp > 2.4 ? 1 + ss(2.4, 3.6, sp) : ss(0.1, 0.6, sp);
      if (act !== A.STRIKE && act !== A.SHOOT && m !== MOT.cheer) {
        m = MOT.saddle;
        vr = gait > 1.3 ? 2 : gait > 0.3 ? 1 : 0;
      }
    }
    const adv = ride ? ds * sp * (sp > 2.4 ? 2.35 : 4.6) : by ? step / (S0 * by) : 0;
    S.ph[i] = steps + adv;
    if (S.ph[i] > 1e4) S.ph[i] -= 1e4;
    const ph0r = steps + sd * (ride ? T2 : 1);
    if (m === MOT.saddle) ph = (ph0r + adv) / T2;
    else if (by) ph = ph0r + adv;
    const torch = act !== A.DIE && this.torch(b, i, act, kind, look, team, ride, item, pose, px, pz, x) ? 1 : 0;
    this.fire[i] = torch;
    // his line on the reel; asked again only when something is new
    const key = m + 32 * (vr + 32 * (torch + 2 * (pose + 32 * (item + 32 * (ride ? 1 : 0)))));
    let row = C[o + 8];
    if (!known || key !== this.mk[i]) {
      row = men.row(kind, m, vr, torch, pose, item, ride ? 1 : 0, len);
      this.mk[i] = key;
    }
    let p0 = by || m === MOT.saddle ? ph - (ride ? adv / T2 : adv) : known ? C[o + 10] : ph;
    if (known) {
      // the last motion goes on for a moment and fades; so does a jump within one
      const loop = m !== MOT.die && m !== MOT.strike;
      let was = C[o + 10],
        jump = false;
      if (row === C[o + 8]) {
        let d = ph - was;
        if (loop) d -= Math.round(d);
        jump = Math.abs(d) > 0.05 + ds * 2.2;
        if (!jump) p0 = ph - d;
      }
      if (row !== C[o + 8] || jump) {
        C[o + 11] = C[o + 8];
        C[o + 12] = was;
        C[o + 14] = 0;
        if (!by && m !== MOT.saddle) p0 = m === MOT.strike || m === MOT.die ? Math.max(0, ph - ds / (m === MOT.die ? DIE_LEN : STRIKE_LEN)) : ph;
      }
      C[o + 13] = C[o + 14];
      C[o + 14] = Math.min(1, C[o + 14] + ds / fade);
    } else {
      C[o + 11] = row;
      C[o + 12] = 0;
      C[o + 13] = C[o + 14] = 1;
      if (!by && m !== MOT.saddle) p0 = ph;
    }
    const turns = m === MOT.die || m === MOT.strike ? 0 : Math.floor(Math.min(p0, ph));
    C[o + 8] = row;
    C[o + 9] = p0 - turns;
    C[o + 10] = ph - turns;
    // the horse under him
    let sy0 = 0,
      sy1 = 0,
      lift = 0;
    if (ride) {
      const H = this.H,
        die = act === A.DIE ? ss(0, 0.75, u) : 0,
        hz = (as(kind) === 'rider' ? 1.02 : kind === 'scout' ? 0.93 : 1.1) * (0.96 + 0.08 * s2),
        fight = act === A.STRIKE && sp < 1,
        side = s2 < 0.5 ? -1 : 1,
        g0 = known ? H[o + 14] : gait,
        h0 = Math.floor(ph0r / T2) * T2,
        coat = kind === 'hero_ysolt' ? WHITE : kind === 'hero_wren' ? BLACK : coatOf('horse', sd),
        light = 0.82 + 0.36 * ((sd * 37.7) % 1),
        c1 = look ? look.c1 : team ? S.foe[(b.group[i] ?? 0) % 8][0] : S.c1,
        c2 = look ? look.c2 : team ? S.foe[(b.group[i] ?? 0) % 8][1] : S.c2,
        k1 = kind === 'scout' ? WOODS : c1,
        k2 = kind === 'scout' ? c1 : c2;
      sy0 = seat(ph0r, g0).y * hz * big;
      sy1 = seat(ph0r + adv, gait).y * hz * big;
      lift = (0.8 * hz - 0.405 * size) * (1 - die);
      if (die) sy0 = sy1 = 0;
      H[o + 0] = known ? H[o + 4] : b.qx[i] + nx;
      H[o + 1] = y0;
      H[o + 2] = known ? H[o + 6] : b.qy[i] + nz;
      H[o + 3] = yaw0;
      H[o + 4] = px;
      H[o + 5] = py;
      H[o + 6] = pz;
      H[o + 7] = yaw1;
      H[o + 8] = coat[2] * light;
      H[o + 9] = ph0r - h0;
      H[o + 10] = ph0r + adv - h0;
      H[o + 12] = coat[1] * light;
      H[o + 13] = g0;
      H[o + 14] = gait;
      H[o + 16] = hz;
      H[o + 17] = sd;
      H[o + 18] = coat[0] * light;
      H[o + 19] = 0;
      H[o + 20] = k1[0];
      H[o + 21] = k1[1];
      H[o + 22] = k1[2];
      H[o + 23] = as(kind) === 'rider' || kind === 'scout' || LOOKS[kind] ? 3 : 1;
      H[o + 24] = k2[0];
      H[o + 25] = k2[1];
      H[o + 26] = k2[2];
      H[o + 27] = look ? look.sign : team ? 8 : S.sign;
      H[o + 28] = known ? H[o + 29] : die * side;
      H[o + 29] = die * side;
      H[o + 30] = gait < 0.1 && !fight ? 0.25 * ss(0.2, 0.8, Math.sin(t * 0.13 + sd * 40)) : 0;
      H[o + 31] = fight ? 0.45 * ss(0.5, 1, Math.sin(t * 1.1 + sd * 20)) : 0;
    }
    // where he was at the last step is where he was shown then
    C[o + 0] = known ? C[o + 4] : b.qx[i] + nx;
    C[o + 1] = known ? y0 : qy + sy0;
    C[o + 2] = known ? C[o + 6] : b.qy[i] + nz;
    C[o + 3] = yaw0;
    C[o + 4] = px;
    C[o + 5] = py + sy1;
    C[o + 6] = pz;
    C[o + 7] = yaw1;
    if (ride) H1y(this.H, o, known, py, qy);
    C[o + 15] = lift;
    C[o + 16] = size;
    C[o + 17] = sd;
    C[o + 18] = (WIDE[kind] || 1) * (0.97 + 0.09 * sd);
    C[o + 19] = act === A.DIE ? S.dd[i] - yaw1 : (sd - 0.5) * 1.7;
    const foe = S.foe[(b.group[i] ?? 0) % 8];
    if (b.tone) {
      C[o + 20] = b.tone[i * 3];
      C[o + 21] = b.tone[i * 3 + 1];
      C[o + 22] = b.tone[i * 3 + 2];
    } else {
      const c1 = look ? look.c1 : team ? (kind === 'guard' || kind === 'redlord' || kind === 'captain' ? S.foe[5][0] : foe[0]) : S.c1;
      C[o + 20] = c1[0];
      C[o + 21] = c1[1];
      C[o + 22] = c1[2];
    }
    const wear = town && look?.wear;
    const c2 = wear ? second(look, sd) : look ? look.c2 : team ? (kind === 'guard' || kind === 'redlord' ? S.foe[7][1] : foe[1]) : S.c2;
    C[o + 23] = (town ? (kind === 'child' ? YOUNG : wear ? 0 : FOLKS) : 0) + (H1 ? (team === x.you || (team && x.you < 0) ? 512 : 1024) : 0);
    C[o + 24] = c2[0];
    C[o + 25] = c2[1];
    C[o + 26] = c2[2];
    C[o + 27] = look ? look.sign : team ? 8 + ((b.group[i] ?? 0) % 3) : S.sign;
    const h = H1 && act < A.DIE ? H1.hit[i] : 0;
    C[o + 28] = known ? C[o + 29] : h;
    C[o + 29] = h;
    C[o + 30] = h > 0.01 ? H1.dir[i] - yaw1 : C[o + 30];
    C[o + 31] = SHIELD.has(kind) ? 1 : 0;
    // dust where he falls
    if (act === A.DIE && !(S.had[i] & 2)) {
      const L = u - (S.dk[i] === 3 ? 0.48 : S.dk[i] === 1 ? 0.92 : 0.64);
      if (L > 0) {
        S.had[i] = 2;
        if (L < 0.3 && x.FX && d2 < 2600)
          x.FX.dust(px + Math.sin(S.dd[i]) * 0.4, py + 0.05, pz + Math.cos(S.dd[i]) * 0.4, ride ? 6 : 2, ride ? 0.9 : 0.46);
      }
    }
  }
  // who carries a light at night: they keep apart, or a crowd turns white
  torch(b, i, act, kind, look, team, ride, item, pose, px, pz, x) {
    const S = this.S;
    if (!x.night || ride || item || pose === 5 || act === A.PUSH || act === A.CLIMB || act === A.FILL) return this.off(i);
    if (look ? look.nofire : team !== 1) return this.off(i);
    if (kind === 'sapper' || kind === 'crossbow' || kind === 'pike' || LOOKS[kind]) return this.off(i);
    if (!(S.sd2[i] < (look?.style === 'ember' ? 0.34 : 0.15) || b.lamp?.[i] || S.bear.get(b.group[i]) === i)) return this.off(i);
    const r = S.had[i] === 1 ? 2.2 : 4.4,
      lit = (this.lit ??= new Float32Array(120));
    for (let j = 0; j < x.lit; j += 2) {
      const a = lit[j] - px,
        c = lit[j + 1] - pz;
      if (a * a + c * c < r) return this.off(i);
    }
    if (x.lit < 118) {
      lit[x.lit++] = px;
      lit[x.lit++] = pz;
    }
    S.had[i] = 1;
    return true;
  }
  off(i) {
    this.S.had[i] = 0;
    return false;
  }
  // his copies: himself, his horse, what his people wear, his better arms, the thing in his hand
  show(b, i, act, d2, t, x) {
    const S = this.S,
      T = this.T,
      C = this.C,
      o = i * CELL,
      kind = S.kind(b, i),
      u = act === A.DIE ? t - S.at[i] : 0;
    if (u > LIE + 6) return false;
    if (this.ease > 1 && d2 > 380) d2 *= this.ease;
    const q = plain(u > 1.7 ? d2 * 1.9 : d2),
      item = b.item ? b.item[i] : 0,
      base = C[o + 23],
      bits = base + item * 16,
      team = b.team[i],
      look = b.who ? b.looks[b.who[i]] : x.side ? x.side[team] : null;
    const cut = worn(kind, look);
    T.add(this.set(cut, q), C, o, bits);
    if (S.herd && (b.ride ? b.ride[i] > 0 : HORSE.has(kind)) && u < LIE + 5) T.add(this.horse(steed(d2)), this.H, o, this.H[o + 23]);
    if (item) T.add(this.set('kit_item', q), C, o, bits);
    const hero = kind.charCodeAt(0) === 104 && kind.startsWith('hero');
    if (look && look.style && cut === kind && !hero && kind !== 'scout' && kind !== 'sapper' && !later(kind)) T.add(this.set(KIT[look.style], q), C, o, bits);
    const g = x.side && q > 0 && x.gear[team];
    if (g && !hero) {
      if (g.armour && !LOOKS[kind] && kind !== 'scout' && kind !== 'sapper') T.add(this.set('kit_gear_arm', q), C, o, base + Math.min(2, g.armour) * 16);
      if (g.weapon && FAMILY[kind]) T.add(this.set(ARMS[FAMILY[kind]], q), C, o, base + Math.min(2, g.weapon) * 16);
    }
    return true;
  }
  // where man i is in this very picture (soldiers.js keeps it in pos); gives how far he has fallen over
  place(i, mix) {
    if (this.has[i] !== 2) return 0;
    const C = this.C,
      o = i * CELL,
      P = this.S.pos,
      big = this.S.far[i];
    P[i * 3] = C[o] + (C[o + 4] - C[o]) * mix;
    P[i * 3 + 1] = C[o + 1] + (C[o + 5] - C[o + 1]) * mix + C[o + 15] * big;
    P[i * 3 + 2] = C[o + 2] + (C[o + 6] - C[o + 2]) * mix;
    return reel.get(C[o + 8], C[o + 9] + (C[o + 10] - C[o + 9]) * mix, 5, 0);
  }
  // he comes close: his joints begin as the reel shows them, so that nothing jumps
  hand(i, mix) {
    const S = this.S,
      C = this.C,
      o = i * CELL,
      y = C[o + 8],
      p = C[o + 9] + (C[o + 10] - C[o + 9]) * mix,
      J = S.J,
      K = S.K,
      j = i * 20,
      k = i * 8,
      G = (r, n) => reel.get(y, p, r, n);
    for (let n = 0; n < 4; n++) {
      J[j + n] = G(0, n);
      J[j + 4 + n] = G(2, n);
      J[j + 8 + n] = G(3, n);
      if (n < 3) {
        J[j + 12 + n] = G(4, n);
        K[k + n] = G(6, n);
      }
    }
    J[j + 15] = 0;
    J[j + 16] = G(1, 2);
    J[j + 17] = G(1, 3);
    J[j + 18] = G(5, 0);
    J[j + 19] = G(5, 1);
    K[k + 3] = G(5, 2);
    K[k + 4] = S.last[i] === A.DIE || S.last[i] === A.CLIMB ? 0 : 1;
    K[k + 5] = G(1, 0);
    K[k + 6] = G(1, 1);
    this.S.lw[i] = 1;
  }
}
// the ground under horse and rider is the same, the rider also goes up and down
const H1y = (H, o, known, py, qy) => {
  H[o + 1] = known ? H[o + 11] : qy;
  H[o + 5] = H[o + 11] = py;
};
const WHITE = [0.74, 0.71, 0.65],
  BLACK = [0.045, 0.036, 0.034],
  KIT = { fen: 'kit_fen', crag: 'kit_crag', vale: 'kit_vale', ember: 'kit_ember' },
  ARMS = {};
for (const k in FAMILY) ARMS[FAMILY[k]] = 'kit_gear_' + FAMILY[k];
