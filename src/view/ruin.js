// What a siege leaves in the air: stones that crumble off a wall that is hit, dust and a column of smoke over a breach, embers at night, and arrows with burning heads in the dark.
// class Ruin: new Ruin(fx) · clear() · event(e) · draw(battle, dt). All capped: never more than MAX columns, and a ceiling on puffs a second, so that a siege at night keeps its pace.
// litArrow(shot, live): does this arrow burn? Only for the eye: the rules know of no fire here.
import { U } from './gl.js';
const MAX = 5,
  LAST = 70,
  rnd = Math.random,
  rr = (a, b) => a + (b - a) * rnd(),
  clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
export const litArrow = (s, live) =>
  s.kind === 'arrow' && U.uNight.value > 0.55 && live < 12 && Math.abs(Math.round(s.t0 * 20) * 7 + (s.i ?? 0) * 13) % 4 === 0;
export class Ruin {
  constructor(fx) {
    this.fx = fx;
    this.clear();
  }
  clear() {
    this.L = [];
    this.hurt = new Map(); // piece -> how badly it is hurt, 0 to 3
    this.t = 0;
    this.fall = 0;
    this.acc = 0;
  }
  event(e) {
    const F = this.fx,
      p = e.p;
    if (!p) return;
    const x = p.x,
      z = p.z ?? p.y;
    if (e.e === 'breach' || e.e === 'collapse' || e.e === 'gate_down') {
      if (this.L.some((o) => Math.hypot(o.x - x, o.z - z) < 2.5)) return;
      const q = F.w?.pieces?.get?.(e.id ?? e.piece);
      if (this.L.length >= MAX) this.L.shift();
      this.L.push({
        x,
        z,
        y: F.h(x, z),
        t: this.t,
        h: q?.h || 2.6,
        w: (q?.w || 3) * 0.4,
        a: q?.angle || 0,
        wood: q?.mat === 'wood' || q?.kind === 'gate',
        n: 0,
        m: 0,
      });
      return;
    }
    if (e.e !== 'wall_hit') return;
    this.crumble(F.w?.pieces?.get?.(e.id ?? e.piece));
    if (this.t < this.fall) return;
    const q = F.w?.pieces?.get?.(e.id ?? e.piece),
      big = e.by === 'ram' || e.by === 'stone' || (e.dmg ?? 0) > 25;
    if (!q || q.mat === 'wood' || !big) return;
    this.fall = this.t + 0.25;
    const c = Math.cos(q.angle || 0),
      s = Math.sin(q.angle || 0),
      n = 2 + ((rnd() * 3) | 0),
      y = F.h(x, z);
    for (let i = 0; i < n; i++) {
      const u = rr(-0.9, 0.9),
        v = (rnd() < 0.8 ? 1 : -1) * ((q.d || 1) / 2 + 0.12),
        k = rr(0.5, 1.1);
      F.rock(x + c * u + s * v, y + (q.h || 2.6) * rr(0.55, 1), z - s * u + c * v, rr(0.16, 0.34), rr(0.14, 0.26), rr(0.16, 0.3), {
        c: F.stoneC,
        vx: s * Math.sign(v) * k,
        vy: rr(0, 0.7),
        vz: c * Math.sign(v) * k,
        rx: rnd() * 3,
        wx: rr(-4, 4),
        wz: rr(-4, 4),
        wait: i * 0.09,
        stay: rr(5, 10),
      });
    }
    for (let i = 0; i < 4; i++)
      F.p(
        2,
        x + c * rr(-0.7, 0.7) + s * 0.6,
        y + rr(0.3, 1) * (q.h || 2.6),
        z - s * rr(-0.7, 0.7) + c * 0.6,
        0.2,
        rr(0.7, 1.2),
        rr(1.1, 2),
        0.62,
        0.54,
        0.43,
        0.42,
        s * 0.3,
        rr(-0.5, 0.1),
        c * 0.3,
        -0.05,
        1.2,
      );
  }
  // Below seven, four and one and a half tenths of its health a wall lets everybody see how it stands: it shudders, dust runs down its whole length, and more of its crown comes down each time.
  crumble(q) {
    if (!q || q.dead || !q.share || !(q.kind === 'wall' || q.kind === 'tower')) return;
    const F = this.fx,
      v = q.share(),
      n = v < 0.15 ? 3 : v < 0.4 ? 2 : v < 0.7 ? 1 : 0;
    if (n <= (this.hurt.get(q.id) ?? 0)) return;
    this.hurt.set(q.id, n);
    this.stale = true;
    const c = Math.cos(q.angle || 0),
      s = Math.sin(q.angle || 0),
      wood = q.mat === 'wood',
      tower = q.kind === 'tower',
      y = F.h(q.p.x, q.p.y),
      half = (q.w || 3) / 2,
      many = Math.round((4 + n * 5) * clamp(half / 2, 0.7, 2));
    // the side the enemy sees: away from the keep
    const k = F.b?.keep?.p || { x: 0, y: 0 },
      out = s * (q.p.x - k.x) + c * (q.p.y - k.y) < 0 ? -1 : 1;
    for (let i = 0; i < many; i++) {
      const u = tower ? 0 : rr(-half, half) * 0.92,
        g = tower ? rnd() * 6.28 : 0,
        o = rnd() < 0.8 ? out : -out,
        r = tower ? half : (q.d || 1) / 2 + 0.05,
        nx = tower ? Math.sin(g) : s * o,
        nz = tower ? Math.cos(g) : c * o,
        x = q.p.x + c * u + nx * r,
        z = q.p.y - s * u + nz * r,
        w = rr(0.9, 1.9) + 0.2 * n,
        o2 = {
          vx: nx * w,
          vy: rr(0.3, 1.4),
          vz: nz * w,
          rx: rnd() * 3,
          wx: rr(-5, 5),
          wz: rr(-5, 5),
          wait: rnd() * 0.5,
          stay: rr(25, 50),
        };
      if (wood) F.rock(x, y + q.h * rr(0.6, 1), z, rr(0.5, 1), rr(0.4, 1), rr(0.5, 1), { ...o2, wood: 1, c: F.timbC });
      else F.rock(x, y + q.h * rr(0.8, 1.12), z, rr(0.24, 0.46), rr(0.2, 0.36), rr(0.24, 0.44), { ...o2, c: F.stoneC });
      if (i % 2 === 0)
        F.p(
          2,
          x + nx * 0.15,
          y + q.h * rr(0.35, 1),
          z + nz * 0.15,
          0.35,
          rr(1.1, 1.9),
          rr(1.4, 2.6),
          0.62,
          0.54,
          0.43,
          0.55,
          nx * 0.5,
          rr(-0.9, -0.1),
          nz * 0.5,
          -0.3,
          1.1,
        );
    }
    if (!wood) F.scar(3, q.p.x + s * out * 1.3, q.p.y + c * out * 1.3, tower ? half * 1.7 : Math.min(3, half * 1.2), 0.3 + 0.2 * n);
    F.thud(q.p.x, y, q.p.y, 0.14 + 0.07 * n);
  }
  draw(b, dt) {
    this.t += dt;
    const n = U.uNight.value,
      F = this.fx;
    if (!this.L.length) return;
    this.L = this.L.filter((o) => this.t - o.t < LAST);
    for (const o of this.L) {
      const u = this.t - o.t,
        k = 1 - ss(LAST - 25, LAST, u),
        put = (v) => {
          const c = Math.cos(o.a),
            s = Math.sin(o.a);
          return [o.x + c * v, o.z - s * v];
        };
      // stones that still come loose at the torn ends
      if (u > 1.2 && u < 14 && !o.wood) {
        o.m += dt * 1.3 * (1 - u / 14);
        if (o.m > 1) {
          o.m--;
          const e = rnd() < 0.5 ? -1 : 1,
            [x, z] = put(e * (o.w * 1.25));
          F.rock(x + rr(-0.3, 0.3), o.y + o.h * rr(0.5, 0.95), z + rr(-0.3, 0.3), rr(0.14, 0.3), rr(0.12, 0.24), rr(0.14, 0.28), {
            c: F.stoneC,
            vx: rr(-0.6, 0.6),
            vy: 0.1,
            vz: rr(-0.6, 0.6),
            rx: rnd() * 3,
            wx: rr(-3, 3),
            wz: rr(-3, 3),
            stay: rr(5, 9),
          });
          F.p(2, x, o.y + 0.3, z, 0.2, 0.9, 1.6, 0.62, 0.54, 0.43, 0.38, 0, 0.3, 0, 0, 1);
        }
      }
      // pale dust at first, then a dark column that leans with the wind
      if (u > 0.8) {
        const young = u < 9;
        o.n += dt * (young ? 6 : 4.6) * k;
        while (o.n > 1) {
          o.n--;
          const [x, z] = put(rr(-1, 1) * o.w);
          if (young && rnd() < 0.65)
            F.p(2, x, o.y + 0.3, z, 0.5, rr(1.6, 2.8), rr(3, 5), 0.6, 0.52, 0.41, 0.34 * k, rr(0.1, 0.6), rr(0.2, 0.7), rr(-0.3, 0.1), 0.02, 0.6);
          else
            F.p(
              2,
              x,
              o.y + 0.4,
              z,
              0.6,
              rr(2.6, 4.2),
              rr(5, 8),
              0.1 + 0.05 * n,
              0.085 + 0.03 * n,
              0.078 + 0.02 * n,
              0.62 * k,
              rr(0.35, 0.8),
              rr(1.1, 1.8),
              rr(-0.35, 0),
              0.05,
              0.12,
            );
        }
      }
      if (n > 0.4 && u > 0.8) {
        o.e = (o.e || 0) + dt * 13 * k * n;
        while (o.e > 1) {
          o.e--;
          const [x, z] = put(rr(-1, 1) * o.w);
          F.p(
            7,
            x,
            o.y + rr(0.1, 0.6),
            z,
            rr(0.035, 0.06),
            0.015,
            rr(1.8, 3.6),
            4.6,
            1.5,
            0.28,
            1,
            rr(0.1, 0.9),
            rr(0.9, 2.2),
            rr(-0.6, 0.3),
            0.25,
            0.25,
          );
        }
      }
      if (n > 0.4 && u < 45) {
        const g = (0.55 + 0.12 * Math.sin(this.t * 5 + o.x)) * k * n;
        F.puffs.put(o.x, o.y + 0.35, o.z, 1.9, 0, 0, 0, 0, 1.1, 0.38, 0.08, 0.5 * g);
      }
      if (u > 1 && u < 38)
        for (let i = 0; i < 4; i++) {
          const [x, z] = put((i - 1.5) * 0.5 * o.w),
            f = ss(1, 3, u) * (1 - ss(28, 38, u)) * (0.3 + 0.1 * Math.sin(this.t * 9 + i * 2.3));
          F.puffs.put(x, o.y + 0.32, z + 0.2 * Math.sin(i * 5), f, 1, (i * 0.27 + o.x) % 1, 0, 0, 1, 1, 1, 1);
        }
    }
  }
}
