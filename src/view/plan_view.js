// The planning table is the real land: where the zones of a plan lie on it, the men who stand in them, and the marks over it.
//   const V = new PlanView(stage, c); V.lay({ kind, target, from, ways, half }) works out the ground, V.look(sec, free) brings the eye there
//   V.men(put, scale) puts figures into the zones (never more than MOST), V.foes(units) the ones known on the other side in the open
//   V.at[zone] = { x, y, r } on the land · V.ring(zone), V.line(from, how, to) = points on the land · V.dots(points) = the same on the screen · V.moved() = the eye has moved
// Nothing here touches the campaign, and close() takes away all that was put there.
import { ZONES, zones_of } from '../sim/strategy.js';
import { SEA_ZONES } from '../sim/sea.js';
import { role_of } from '../sim/units.js';

export const MOST = 300;
const WET = new Set([3, 5, 9, 15]); // river, moat, sea, ferry (sim/world.js G)
const RIDES = new Set(['shock', 'raider']),
  GAP = { shields: 1.05, loose: 2.3, wedge: 1.35, line: 1.25 },
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  P = (x, y) => ({ x, y }),
  far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// where one man stands in his block: forward and sideways of its middle
function slot(i, n, form, wide) {
  const g = (GAP[form] || 1.35) * wide;
  if (form === 'wedge') {
    let row = 0,
      k = i;
    while (k > row * 2) k -= row++ * 2 + 1;
    const rows = Math.ceil(Math.sqrt(n));
    return P((k - row) * g, (rows / 2 - row) * g);
  }
  const cols = Math.max(1, Math.min(n, Math.ceil(Math.sqrt(n * (form === 'line' ? 5 : form === 'shields' ? 3 : 2.4))))),
    row = Math.floor(i / cols),
    here = Math.min(cols, n - row * cols);
  return P(((i % cols) - (here - 1) / 2) * g, (Math.ceil(n / cols) / 2 - row - 0.5) * g);
}
export class PlanView {
  constructor(stage, c) {
    this.stage = stage;
    this.c = c;
    this.at = {};
    this.to = {};
    this.mine = [];
    this.theirs = [];
    this.seen = '';
    const k = stage.cam;
    if (stage.names) stage.names.draw = () => void (stage.names.scene.visible = false); // no name of a place lies over the table
    this.was = k && { x: k.focus.x, y: k.focus.y, dist: k.dist, yaw: k.yaw };
  }
  high(p) {
    return this.c.land.height?.(p) || 0;
  }
  // kind field storm hold land sea; target {p, rim}; from: where ours come from; ways: [{p, face}] the chosen ways in, the main one first
  lay({ kind, target, from, ways = [], flags = [], hide = false, carry = false }) {
    const t = target.p,
      rim = target.rim || 14,
      put = (z, x, y, r) => (this.at[z] = { ...this.dry(P(x, y), r), r }),
      face0 = Math.atan2(from.x - t.x, from.y - t.y);
    this.at = {};
    this.to = {};
    this.kind = kind;
    this.flags = flags;
    this.t = t;
    this.rim = rim;
    if (kind !== 'sea') this.stage.fog?.show?.(t, 125); // the ground round a place you know is shown while you plan; who stands there is not
    if (kind === 'storm' || kind === 'hold') {
      const a = ways[0] || { p: P(t.x + Math.sin(face0) * rim, t.y + Math.cos(face0) * rim), face: face0 },
        b = ways[1],
        out = (w, d, s = 0) => P(w.p.x + Math.sin(w.face) * d + Math.cos(w.face) * s, w.p.y + Math.cos(w.face) * d - Math.sin(w.face) * s);
      this.to = { f1: a.p, f2: b?.p || a.p, f3: ways[2]?.p || a.p, keep: t };
      this.face = a.face;
      if (kind === 'storm') {
        const near = b && Math.hypot(a.p.x - b.p.x, a.p.y - b.p.y) < 24,
          // the second party stands beside the first when both go the same way, else before its own way in
          side = b ? Math.sign(Math.cos(a.face) * (b.p.x - a.p.x) - Math.sin(a.face) * (b.p.y - a.p.y)) || 1 : 1,
          s1 = out(a, 15, near ? -side * 8 : 0),
          s2 = b ? out(b, 15, near ? side * 8 : 0) : out(a, 16, 21),
          g = out(a, 27, -side * 11),
          r = out(a, 31, side * 11);
        put('S1', s1.x, s1.y, 7.5);
        put('S2', s2.x, s2.y, 7.5);
        put('G1', g.x, g.y, 7.5);
        put('RS', r.x, r.y, 7.5);
        this.mid = out(a, -2);
        this.dist = clamp(rim * 1.1 + 62, 74, 150);
      } else {
        const zs = ['P1', 'P2', 'P3'];
        zs.forEach((z, i) => {
          const w = ways[i];
          if (!w) return;
          const q = out(w, -6);
          this.at[z] = { ...q, r: 6 };
        });
        const deep = P(-Math.sin(a.face), -Math.cos(a.face));
        this.at.YD = { x: t.x - deep.x * 5, y: t.y - deep.y * 5, r: 6 };
        this.at.RS = { x: t.x + deep.x * 9, y: t.y + deep.y * 9, r: 6 };
        if (hide) {
          const q = out(a, 34, -26);
          put('HD', q.x, q.y, 7);
        }
        this.mid = P(t.x + Math.sin(a.face) * 6, t.y + Math.cos(a.face) * 6);
        this.dist = clamp(rim * 1.4 + 52, 70, 150);
      }
    } else {
      // two lines face to face, as zone_at has it: x to the right of the line, y backwards
      const l = Math.hypot(t.x - from.x, t.y - from.y) || 1,
        d = l > 1 ? P((t.x - from.x) / l, (t.y - from.y) / l) : P(0, -1),
        gap = kind === 'sea' ? 30 : 24,
        o = P(t.x - d.x * gap, t.y - d.y * gap),
        T = kind === 'sea' ? SEA_ZONES : ZONES,
        on = (p, x, y) => P(p.x - d.y * x - d.x * y, p.y + d.x * x - d.y * y);
      for (const z of kind === 'sea' ? Object.keys(SEA_ZONES) : zones_of(kind)) {
        if ((z === 'HD' && !hide) || (z === 'TR' && !carry)) continue;
        const q = on(o, T[z].x * (kind === 'sea' ? 1.15 : 1), T[z].y * (kind === 'sea' ? 1.5 : 1.55));
        if (kind === 'sea') this.at[z] = { ...q, r: 7 };
        else put(z, q.x, q.y, 6.2);
      }
      for (const [z, x, y] of [
        ['FL', -14, 0],
        ['FC', 0, 0],
        ['FR', 14, 0],
        ['BC', 0, -9],
      ])
        this.to[z] = P(t.x - d.y * x - d.x * y, t.y + d.x * x - d.y * y);
      this.to.keep = this.to.f1 = this.to.f2 = this.to.f3 = t;
      this.face = Math.atan2(-d.x, -d.y);
      this.d = d;
      this.mid = on(o, 0, -gap * 0.36);
      this.dist = kind === 'sea' ? 96 : 84;
    }
    this.seen = '';
  }
  // Nobody waits in water or in a house, and nobody on an island beside the place: the nearest spot with room, on the same land, not on top of others and not nearer to the walls
  dry(p, r) {
    const M = this.stage.march;
    if (!M?.dry || !this.stage.w) return p;
    const on = this.shore(),
      rim = Math.min(far(p, this.t), this.rim + 4),
      room = (x, y, k) => {
        let n = 0;
        for (let a = 0; a < 8; a++) if (on(x + Math.sin(a * 0.785) * r * k, y + Math.cos(a * 0.785) * r * k)) n++;
        return n;
      };
    let best = null,
      bv = 1e9;
    for (let d = 0; d <= 60 && d < bv; d += 3)
      for (let a = 0, n = d ? Math.ceil(d * 0.9) + 5 : 1; a < n; a++) {
        const q = P(p.x + Math.sin((a / n) * 6.2832) * d, p.y + Math.cos((a / n) * 6.2832) * d);
        if (!on(q.x, q.y) || !M.dry(q.x, q.y) || far(q, this.t) < rim) continue;
        let v = d + (16 - room(q.x, q.y, 0.55) - room(q.x, q.y, 1)) * 3;
        for (const z in this.at) v += Math.max(0, this.at[z].r + r + 1 - far(q, this.at[z])) * 4;
        if (v < bv) [best, bv] = [q, v];
      }
    return best || p;
  }
  // the land one can walk on round the target without getting wet, tile by tile
  shore() {
    if (this.land_of === this.t) return this.on;
    const w = this.c.land,
      R = 110,
      n = R * 2 + 1,
      ok = new Uint8Array(n * n),
      x0 = Math.floor(this.t.x) - R,
      y0 = Math.floor(this.t.y) - R,
      wet = (i) => {
        const g = w.ground_at(P(x0 + (i % n) + 0.5, y0 + Math.floor(i / n) + 0.5));
        return g === undefined || WET.has(g);
      },
      Q = [];
    // the place itself may stand in the water: from the dry tiles nearest to it
    for (let d = 0; d < 30 && !Q.length; d++)
      for (let y = -d; y <= d; y++)
        for (let x = -d; x <= d; x++) {
          const i = (R + y) * n + R + x;
          if (Math.max(Math.abs(x), Math.abs(y)) === d && !wet(i)) Q.push(i), (ok[i] = 1);
        }
    for (let k = 0; k < Q.length; k++) {
      const i = Q[k],
        x = i % n;
      for (const j of [x ? i - 1 : -1, x < n - 1 ? i + 1 : -1, i - n, i + n]) if (j >= 0 && j < n * n && !ok[j] && !wet(j)) (ok[j] = 1), Q.push(j);
    }
    this.land_of = this.t;
    return (this.on = (x, y) => {
      const i = Math.floor(x) - x0,
        j = Math.floor(y) - y0;
      return i >= 0 && j >= 0 && i < n && j < n && ok[j * n + i] === 1;
    });
  }
  // The eye behind our own men, so far away that every zone and what they go for lies in the free part of the screen {x0, x1, y0, y1}
  look(sec, free, all = true) {
    const cam = this.stage.cam;
    if (!cam?.glide) return;
    const { w, h } = this.stage.size0,
      k = h / (2 * Math.tan((cam.camera.fov * Math.PI) / 360)),
      f = P(Math.sin(this.face), Math.cos(this.face)), // toward the eye
      dots = []; // beside and toward the eye, seen from the middle, and up
    const add = (p, r, up = 0) => {
      const x = p.x - this.mid.x,
        y = p.y - this.mid.y,
        px = r > 3 ? 82 : 20, // half a label
        a = x * f.y - y * f.x,
        b = x * f.x + y * f.y;
      dots.push([a - r, b, up, 0, 0], [a + r, b, up, 0, 0], [a, b - r, up, px, 0], [a, b + r, up, px, r > 3 ? 62 : 26]); // below: its name and the men in it
    };
    for (const z in this.at) add(this.at[z], this.at[z].r * 1.15, this.kind === 'sea' ? 0 : this.high(this.at[z]));
    if (this.kind === 'storm') for (const p of all ? this.flags : [this.to.f1, this.to.f2]) add(p, 3, this.high(p) + 3);
    else if (this.kind !== 'hold') add(this.to.FC, this.kind === 'sea' ? 4 : 12, this.kind === 'sea' ? 0 : this.high(this.to.FC));
    let dist = this.dist,
      a0 = 0,
      b0 = 0;
    for (let i = 0; i < 14; i++) {
      const u = clamp((dist - 5) / 95, 0, 1),
        pitch = 0.26 + 0.8 * Math.pow(u, 0.55) + 0.3 * clamp((dist - 110) / 190, 0, 1), // as cam.js has it
        c = Math.cos(pitch),
        s = Math.sin(pitch),
        y0 = this.kind === 'sea' ? 0 : cam.hill(this.mid.x + f.y * a0 + f.x * b0, this.mid.y - f.x * a0 + f.y * b0); // the eye rests on the ground there
      let [l, r, t, o] = [1e9, -1e9, 1e9, -1e9];
      for (const [a, b, high, px, low] of dots) {
        const q = b - b0,
          up = high - y0,
          deep = Math.max(4, dist - q * c - up * s),
          x = w / 2 + ((a - a0) * k) / deep,
          y = h / 2 + ((q * s - up * c) * k) / deep;
        l = Math.min(l, x - px);
        r = Math.max(r, x + px);
        t = Math.min(t, y - (px && !low ? 24 : 0)); // a name may stand at the far edge
        o = Math.max(o, y + low);
      }
      const big = Math.max((r - l) / (free.x1 - free.x0), (o - t) / (free.y1 - free.y0));
      a0 += (((l + r - free.x0 - free.x1) / 2) * dist) / k;
      b0 += (((t + o - free.y0 - free.y1) / 2) * dist) / (k * s);
      dist = clamp(dist * (1 + (big - 1) * 0.8), 46, Math.min(cam.max, 230));
    }
    if (dist > 165 && all && this.kind === 'storm') return this.look(sec, free, false); // a big town: the far ways in are shown at the edge
    cam.glide({ x: this.mid.x + f.y * a0 + f.x * b0, y: this.mid.y - f.x * a0 + f.y * b0, dist, yaw: this.face }, sec);
    this.seen = '';
  }
  turned() {
    const w = this.face - this.stage.cam.yaw;
    return Math.abs(Math.atan2(Math.sin(w), Math.cos(w)));
  }
  moved() {
    const p = this.stage.cam?.camera?.position,
      z = this.stage.size0;
    if (!p) return false;
    const k = `${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)},${this.stage.cam.yaw.toFixed(3)},${z.w},${z.h}`;
    if (k === this.seen) return false;
    this.seen = k;
    return true;
  }

  // ---- figures
  clear(L) {
    const K = this.stage.march?.crowd;
    if (K && K === this.crowd) for (const i of L) K.drop(i);
    L.length = 0;
  }
  block(L, z, rows, face, owner, k) {
    const K = this.stage.march?.crowd;
    if (!K) return;
    this.crowd = K;
    const who = K.look(owner, this.c.land),
      f = P(Math.sin(face), Math.cos(face)),
      deep = rows.map((q) => Math.max(1, Math.round(q.n * k)));
    // one kind behind the other, all of them round the middle of the zone
    const size = rows.map((q, i) => {
      const w = RIDES.has(role_of(q.k)) ? 1.6 : 1;
      let hi = 0;
      for (let j = 0; j < deep[i]; j++) hi = Math.max(hi, Math.abs(slot(j, deep[i], q.form, w).y));
      return hi * 2 + 1.5;
    });
    let back = size.reduce((a, b) => a + b, 0) / 2;
    rows.forEach((q, i) => {
      const w = RIDES.has(role_of(q.k)) ? 1.6 : 1;
      back -= size[i] / 2;
      for (let j = 0; j < deep[i]; j++) {
        const s = slot(j, deep[i], q.form, w),
          y = s.y + back,
          p = P(z.x + f.x * y - f.y * s.x, z.y + f.y * y + f.x * s.x);
        if (this.kind !== 'hold' && !this.shore()(p.x, p.y)) [p.x, p.y] = [z.x + (p.x - z.x) * 0.3, z.y + (p.y - z.y) * 0.3]; // closer together rather than in the water
        const m = K.take(q.k, p.x, this.high(p), p.y, face);
        if (m < 0) return;
        K.who[m] = who;
        K.team[m] = 0;
        K.group[m] = 0;
        K.ride[m] = w > 1 ? 1 : 0;
        L.push(m);
      }
      back -= size[i] / 2;
    });
  }
  men(put, owner = 'you') {
    this.clear(this.mine);
    if (this.kind === 'sea') return;
    const all = put.reduce((a, q) => a + q.n, 0),
      k = Math.min(1, MOST / Math.max(1, all));
    for (const z in this.at) {
      const rows = put.filter((q) => q.z === z && q.n > 0);
      if (rows.length) this.block(this.mine, this.at[z], rows, this.kind === 'hold' ? this.face : this.face + Math.PI, owner, k);
    }
  }
  foes(units, owner) {
    this.clear(this.theirs);
    const rows = Object.keys(units || {})
      .filter((k) => units[k] > 0)
      .map((k) => ({ k, n: units[k], form: 'line' }));
    if (rows.length && this.kind === 'field') {
      const all = rows.reduce((a, q) => a + q.n, 0);
      this.block(this.theirs, { ...this.to.FC }, rows, this.face, owner, Math.min(1, 90 / all));
    }
  }

  // ---- lines on the land
  ring(z, k = 1) {
    const q = this.at[z],
      out = [];
    for (let i = 0; i < 28; i++) out.push(P(q.x + Math.sin((i * Math.PI) / 14) * q.r * k, q.y + Math.cos((i * Math.PI) / 14) * q.r * k));
    return out;
  }
  // how a zone goes: walk run round wait shoot back. Round = in a wide bow round the side it stands on
  line(from, how, to) {
    const a = this.at[from],
      b = this.to[to];
    if (!a || !b) return null;
    const dx = b.x - a.x,
      dy = b.y - a.y,
      l = Math.hypot(dx, dy) || 1,
      u = P(dx / l, dy / l),
      near = how === 'wait' ? 5 : how === 'back' ? -10 : l - 3,
      s = P(a.x + u.x * a.r * 0.8 * (how === 'back' ? -1 : 1), a.y + u.y * a.r * 0.8 * (how === 'back' ? -1 : 1)),
      e = how === 'wait' ? P(a.x + u.x * (a.r + 5), a.y + u.y * (a.r + 5)) : P(a.x + u.x * near, a.y + u.y * near),
      o = this.d ? -(a.x - this.t.x) * this.d.y + (a.y - this.t.y) * this.d.x : 0,
      bow = how === 'round' ? Math.sign(o || 1) * Math.min(20, l * 0.45) : how === 'shoot' ? 0 : l * 0.05,
      out = [];
    const side = this.d ? P(-this.d.y, this.d.x) : P(-u.y, u.x);
    for (let i = 0; i <= 18; i++) {
      const t = i / 18,
        k = Math.sin(Math.PI * Math.min(1, t * 0.92)) * bow;
      out.push(P(s.x + (e.x - s.x) * t + side.x * k, s.y + (e.y - s.y) * t + side.y * k));
    }
    return out;
  }
  dot(p, up = 0.25) {
    return this.stage.screen_of(p, this.kind === 'sea' ? 0.3 - (this.stage.w?.height(p) || 0) : up); // ships lie on the water, not on its floor
  }
  dots(L) {
    return L.map((p) => this.dot(p));
  }
  zone_at(s, more = 1.5) {
    let best = '',
      bd = 1e9;
    const g = this.stage.plane_at(s, this.kind === 'sea' ? 0.3 : this.high(this.mid));
    if (!g) return '';
    for (const z in this.at) {
      const q = this.at[z],
        d = Math.hypot(q.x - g.x, q.y - g.y);
      if (d < q.r * more && d < bd) {
        bd = d;
        best = z;
      }
    }
    return best;
  }
  close(back) {
    this.stage.fog?.show?.(null);
    if (this.stage.names) delete this.stage.names.draw;
    this.clear(this.mine);
    this.clear(this.theirs);
    const w = this.was;
    if (back && w && this.stage.cam?.glide) this.stage.cam.glide(w, 0.7);
  }
}
