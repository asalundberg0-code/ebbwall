// The stage's helper for fights: the eye that watches, the last moment of a fight, holds of the picture, trees that make room. stage.fv
// class FightView: new FightView(stage) · set({cam, shake}) from the settings · meet(b): the move at the start · watch(on?) · follow(i) · man_at(screen point) · next(b, groups): the next man worth following · cues: moments for the sound (see fight.js)
import { U, lamps } from './gl.js';
import { closest } from '../sim/piece.js';
import { calm, cues, cue, action, After } from './fight.js';
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  DIE = 10;
// Walls, towers and houses between the eye and p. up = how high he stands there
const near_of = (w, p) => {
  const L = [];
  for (const q of w?.pieces?.values() || []) {
    if (q.dead) continue;
    const wall = q.kind === 'wall',
      m = wall ? { x: (q.a.x + q.b.x) / 2, y: (q.a.y + q.b.y) / 2 } : q.p;
    if (dist2(m, p) < 40)
      L.push({ q, wall, r: wall ? 0.8 : Math.max(q.w, q.d) / 2, top: (q.h || 2) + (q.kind === 'tower' || q.kind === 'keep' ? 3.5 : 1.5) });
  }
  return L;
};
function before(near, p, yaw, d, up, most = 99) {
  const rise = Math.tan(0.26 + 0.8 * Math.pow(clamp((d - 5) / 95, 0, 1), 0.55)); // as in cam.js place()
  let v = 0;
  for (let s = 1.5; s < d && up + s * rise < 12 && v < most; s++) {
    const at = { x: p.x + Math.sin(yaw) * s, y: p.y + Math.cos(yaw) * s };
    if (near.some((n) => n.top > up + s * rise && dist2(at, n.wall ? closest(at, n.q.a, n.q.b) : n.q.p) < n.r)) v++;
  }
  return v;
}
// the turn and the distance with the fewest of them, near the wished ones
function free_side(w, p, yaw, dist, was = 0, up = 1, dear = 0.5) {
  const near = near_of(w, p);
  let best = { turn: 0, k: 1 },
    low = 1e9;
  for (const k of [1, 1.5, 2])
    for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) {
      const v = Math.abs(turn) * dear + (k - 1) * 3 + Math.min(1, Math.abs(turn - was)) * 0.8,
        n = v < low ? v + before(near, p, yaw + turn, dist * k, up, low) : v;
      if (n < low) {
        low = n;
        best = { turn, k };
      }
    }
  return best;
}
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export class FightView {
  constructor(stage) {
    this.s = stage;
    this.after = null;
    this.hid = [];
    this.now = 0;
    this.k = 0;
    this.f = null;
    this.lamps = [];
    this.opt = { cam: true, shake: true };
    this.cues = cues;
    this.u = U.uFight.value;
    this.A = {};
    this.t = 0;
    this.drift = 0;
    this.follow_i = -1;
    stage.cam.ended = (w) => {
      if (w === 'follow') this.follow_i = -1;
      this.changed?.(w);
    };
    const m = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    const set = () => {
      this.still = !!m?.matches;
      this.set(this.opt);
    };
    m?.addEventListener?.('change', set);
    set();
  }
  set(o) {
    Object.assign(this.opt, o);
    calm.on = this.opt.shake !== false && !this.still;
    if (!calm.on) calm.hold = 0;
  }
  start(b) {
    this.stop();
    this.f = null;
    this.t = 0;
    this.A = {};
  }
  stop() {
    this.after = null;
    calm.hold = 0;
    if (this.s.cam.eye) this.s.cam.watch(null);
    if (this.s.cam.man) this.s.cam.leave();
    this.follow_i = -1;
  }
  // the picture stands still for a blink; what happens meanwhile is taken in, and the rules go on
  held(b) {
    if (!(calm.hold > 0) || this.s.battle !== b) return false;
    for (const e of b.events) {
      this.s.fx.event(e);
      this.s.war.event(e);
    }
    lamps.moving.push(...this.lamps);
    this.s.war.still = true;
    this.s.shake = true;
    return true;
  }
  draw(b, dt) {
    this.lamps = lamps.moving.slice();
    this.t -= dt;
    if (this.t <= 0 || !this.f) {
      this.t = 0.25;
      action(b, this.A);
    }
    const A = this.A,
      off = b.off || { x: 0, y: 0 };
    const x = A.x + off.x,
      y = A.y + off.y,
      F = this.f;
    if (!F || Math.hypot(F.x - x, F.y - y) > 30) this.f = { x, y, r: A.r + 3 };
    else {
      const k = 1 - Math.exp(-dt * 0.8);
      F.x += (x - F.x) * k;
      F.y += (y - F.y) * k;
      F.r += (A.r + 3 - F.r) * k;
    }
    this.on = true;
  }
  // each picture, in real time
  frame(dt) {
    this.now += dt;
    this.s.war.rest(this.s, dt);
    calm.hold = Math.max(0, calm.hold - dt);
    calm.rest = Math.max(0, calm.rest - dt);
    const u = U.uFight.value,
      want = this.on && this.f ? 1 : 0;
    this.on = false;
    if (want || this.k > 0) {
      this.k = clamp(this.k + (want ? dt * 1.1 : -dt * 0.8), 0, 1);
      const f = this.f;
      if (f) u.set(f.x, f.y, f.r, this.k);
      const c = this.cast,
        E = U.uFightE.value,
        P = this.s.cam.camera.position;
      this.woodT = (this.woodT || 0) - dt;
      const turned = this.k === 1 && this.woodT <= 0 && Math.hypot(E.x - P.x, E.z - P.z, E.y - P.y) > 0.22 * Math.hypot(P.x - u.x, P.y, P.z - u.y);
      if (
        !c ||
        turned ||
        Math.abs(c.k - this.k) > 0.24 ||
        ((this.k === 1 || this.k === 0) && c.k !== this.k) ||
        Math.hypot(c.x - u.x, c.y - u.y) > 4 ||
        Math.abs(c.r - u.z) > 4
      ) {
        this.cast = { x: u.x, y: u.y, r: u.z, k: this.k };
        E.set(P.x, P.y, P.z, 0);
        this.woodT = 0.5;
        if (this.wood(u)) this.s.R.stale = true;
      }
      if (!this.k) this.cast = null;
    }
    if (cues.length > 60) cues.splice(0, cues.length - 60);
  }
  wood(u) {
    return this.s.big !== false;
  }
  // moments for the sound since the last call, in places of the land
  take() {
    if (!cues.length) return cues;
    const o = (this.s.battle || this.after?.of)?.off || { x: 0, y: 0 };
    return cues.splice(0).map((e) => ({ ...e, p: { x: e.p.x + o.x, y: e.p.y + o.y } }));
  }
  // the player lets go of the man or the fight; false when there was nothing to let go
  free() {
    const c = this.s.cam;
    if (c.man) {
      c.leave();
      return true;
    }
    if (c.eye) {
      c.mine();
      return true;
    }
    // a move that is on its way ends where it should: stopped half way it would leave you in an empty wood
    return false;
  }
  // ---- the eye
  busy() {
    const c = this.s.cam;
    return !!c.drag || (c.acts() < 0.4 && c.now > 1) || c.keys.size > 0;
  }
  meet(b, walls) {
    if (!this.opt.cam || this.busy()) return false;
    const A = action(b, {}),
      off = b.off || { x: 0, y: 0 };
    if (!(A.d > 1)) return false;
    let ux = 0,
      uy = 0,
      n = 0;
    const you = b.you >= 0 ? b.you : 0;
    for (let i = 0; i < b.n; i++)
      if (b.team[i] === you && b.act[i] < 9) {
        ux += b.px[i];
        uy += b.py[i];
        n++;
      }
    if (!n) return false;
    ux /= n;
    uy /= n;
    const k = walls ? 0.2 : 0.3,
      x = ux - Math.sin(A.a) * A.d * k,
      y = uy - Math.cos(A.a) * A.d * k,
      a = A.a + (walls ? 0 : 0.22);
    this.s.cam.glide({ x: x + off.x, y: y + off.y, dist: clamp(24 + A.d * 0.85, 34, 66), yaw: a }, 1.7);
    return true;
  }
  shot() {
    const b = this.s.battle || this.after?.b,
      off = b?.off || { x: 0, y: 0 };
    if (!b) return null;
    const A = this.A;
    if (A.x === undefined) action(b, A);
    this.drift += 0.016;
    const x = A.x + off.x,
      y = A.y + off.y,
      dist = this.after ? 21 : clamp(A.r * 1.9 + (A.hot > 3 ? 9 : 16), 17, 44),
      yaw = (A.a || 0) + 0.45 * Math.sin(this.now * 0.07) + 0.25;
    if (!b.home) return { x, y, dist, yaw };
    // among walls: from where nothing stands before them, looked for every two seconds
    if (!this.free_ || this.free_.b !== b || this.now - this.free_.t > 2)
      this.free_ = { b, t: this.now, ...free_side(this.s.w, { x, y }, yaw, dist, this.free_?.b === b ? this.free_.turn : 0) };
    return { x, y, dist: dist * this.free_.k, yaw: yaw + this.free_.turn };
  }
  // is this spot of the land hidden behind walls now? up: how high he stands above the ground
  hid_(p, up = 1) {
    return before(near_of(this.s.w, p), p, this.s.cam.yaw, this.s.cam.dist, up, 2) > 1;
  }
  // one smooth move to a spot, turned so that nothing stands before it
  go(p, up = 1, sec = 1.4) {
    const c = this.s.cam,
      d = clamp(c.dist, 22, 38),
      f = free_side(this.s.w, p, c.yaw, d, 0, up, 2.5);
    // a little below the middle of the picture lies the bar: they stand above it
    const D = d * f.k,
      w = c.yaw + f.turn,
      back = D * 0.1;
    c.glide({ x: p.x + Math.sin(w) * back, y: p.y + Math.cos(w) * back, dist: D, yaw: w }, sec);
  }
  get watching() {
    return !!this.s.cam.eye;
  }
  watch(on = !this.watching) {
    const c = this.s.cam;
    if (!on || !this.s.battle) {
      if (c.eye) c.watch(null);
      return false;
    }
    c.watch(() => this.shot());
    return true;
  }
  follow(i) {
    const M = this.s.battle?.sea ? this.s.sea : this.s.men;
    if (!(i >= 0) || !M.at_man(i)) return false;
    this.follow_i = i;
    const b = this.s.battle,
      side = b.team[i];
    let last = null,
      fell = 0;
    // when he falls the eye stays with him a moment, and then goes on with the nearest man of his side
    return this.s.cam.follow(() => {
      if (this.s.battle !== b) return null;
      const p = M.at_man(this.follow_i);
      if (p) {
        fell = 0;
        return (last = p);
      }
      if (!last) return null;
      fell ||= this.now;
      if (this.now - fell < 1.6) return last;
      let best = -1,
        d = 900;
      const X = last.x - M.off.x,
        Y = last.y - M.off.y;
      for (let j = 0; j < b.n; j++)
        if (b.team[j] === side && b.act[j] < 9) {
          const e = (b.px[j] - X) ** 2 + (b.py[j] - Y) ** 2;
          if (e < d) {
            d = e;
            best = j;
          }
        }
      if (best < 0) return null;
      this.follow_i = best;
      fell = 0;
      return (last = M.at_man(best) || last);
    });
  }
  // the man under a spot of the screen, yours or theirs
  man_at(p, reach = 26) {
    const b = this.s.battle,
      M = b?.sea ? this.s.sea : this.s.men;
    if (!b || !p) return -1;
    let best = -1,
      d = reach;
    for (let i = 0; i < b.n; i++) {
      if (b.act[i] >= DIE) continue;
      const q = M.at_man(i);
      if (!q) continue;
      const w = this.s.w.height({ x: q.x, y: q.y }),
        s = this.s.screen_of(q, q.h - w + 0.5 * q.s);
      if (s.behind) continue;
      const e = Math.hypot(s.x - p.x, s.y - p.y);
      if (e < d) {
        d = e;
        best = i;
      }
    }
    return best;
  }
  // heroes first, then men who fight; asked again, the next one
  next(b, groups) {
    const G = groups && groups.length ? new Set(groups) : null,
      you = b.you >= 0 ? b.you : 0,
      L = [];
    for (let i = 0; i < b.n; i++) {
      if (b.act[i] >= 9 || b.team[i] !== you || (G && !G.has(b.group[i]))) continue;
      const k = (b.sea ? this.s.sea : this.s.men).kind(b, i);
      L.push([(k.startsWith('hero') || k === 'lord' ? 0 : k === 'captain' ? 1 : b.act[i] === 3 ? 2 : 3) * 1e5 + i, i]);
    }
    if (!L.length) return -1;
    L.sort((a, c) => a[0] - c[0]);
    const at = L.findIndex((q) => q[1] === this.follow_i);
    const top = L.filter((q) => q[0] < 3e5),
      list = top.length > 3 ? top : L;
    const j = list.findIndex((q) => q[1] === this.follow_i);
    return list[(j + 1) % Math.min(list.length, 12)][1];
  }
  // ---- after the last blow
  hide(c, set) {
    if (set.size) this.hid = [...set];
    const a = this.after;
    if (a) {
      for (const id of a.ids) {
        set.add(id);
        const q = c.armies?.get(id);
        if (q?.path?.length && q.owner === a.of.owner?.[a.won]) a.for = Math.min(a.for, a.t);
      }
    }
  }
  linger() {
    const s = this.s,
      b = s.battle;
    if (
      !b ||
      !s.c ||
      b.over === '' ||
      b.over === undefined ||
      !b.act ||
      Math.hypot(s.cam.focus.x - (b.off?.x || 0) - (this.A.x || 0), s.cam.focus.y - (b.off?.y || 0) - (this.A.y || 0)) > 70
    )
      return false;
    if (s.cam.man) s.cam.leave();
    const a = (this.after = new After(b, this.hid));
    s.battle = null;
    s.pin = null;
    s.men.choose(null);
    s.siege.hover(null);
    s.orders.clear();
    if (!a.n) {
      a.for = 4;
    }
    for (const d of [s.men, s.siege, s.fx, s.war]) d.b = a.b;
    if (s.men.hits) s.men.hits.b = a.b;
    s.men.wonT = 0;
    cue('cheer', a.mx, a.my, { side: a.won, n: a.n, won: a.won === (b.you ?? 0) });
    this.second = 0;
    const eye = !!s.cam.eye;
    if (a.n && (eye || (this.opt.cam && s.cam.acts() > 2.5 && !this.busy()))) {
      const w = s.cam.yaw;
      s.cam.glide({ x: a.p.x, y: a.p.y, dist: clamp(12 + Math.sqrt(a.n) * 1.1, 17, 30), yaw: w + 0.35 }, 3.2);
    }
    return true;
  }
  after_draw(dt) {
    const a = this.after,
      s = this.s;
    if (!a || s.battle) return;
    if (!a.step(dt)) {
      this.after = null;
      this.f = null;
      s.battle = null;
      s.end_battle();
      return;
    }
    const b = a.b;
    if (!this.second && a.t > 2.4 && a.n) {
      this.second = 1;
      cue('cheer', a.mx, a.my, { side: a.won, n: a.n, won: a.won === (b.you ?? 0), again: 1 });
    }
    if (b.sea) s.sea.draw(b, 1, dt);
    else {
      s.men.draw(b, 1, dt);
      s.siege.draw(b, 1, dt);
      s.war.draw(b, dt, 1);
      s.fx.draw(b, 1, dt);
    }
    this.on = true;
    s.shake = true;
  }
}
