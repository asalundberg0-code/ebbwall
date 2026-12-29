// In a fight: glide(to, seconds) one smooth move; watch(f) keeps to the action, f() gives {x, y, dist, yaw}; follow(f) stays at one man's shoulder, f() gives {x, y, h, yaw, s} or null. Any key, drag or turn of the wheel by the player ends the move at once: acts() says when that last was.
import { HALF } from '../sim/piece.js';
// The eye. Left drag moves (when no tool holds the hand), right drag turns, the wheel goes toward the pointer, Q E turn, WASD and arrows move, the screen edge moves.
import * as THREE from 'three';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export class CamRig {
  constructor(stage, el) {
    this.stage = stage;
    this.el = el;
    this.camera = new THREE.PerspectiveCamera(42, 1.6, 0.25, 900);
    this.half = HALF;
    this.max = 150;
    this.focus = { x: 0, y: 3 };
    this.dist = 46;
    this.yaw = 0;
    this.to = { x: 0, y: 3, dist: 46, yaw: 0 };
    this.hand = false;
    this.on = true;
    this.edge = true;
    this.keys = new Set();
    this.ptr = null;
    this.drag = null;
    this.fy = 0;
    this.move = null;
    this.eye = null;
    this.man = null;
    this.side = 0;
    this.low = 0;
    this.actT = -9;
    this.now = 0;
    if (el) this.listen(el);
    this.place();
  }
  // hand = true while a building tool uses the left button; on = false stops all input
  listen(el) {
    const pos = (e) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('pointerdown', (e) => {
      if (!this.on) return;
      if (this.move || this.eye) this.mine('turn');
      if (e.button === 0 && this.hand && !this.keys.has('Space')) return;
      const p = pos(e);
      this.drag = { turn: e.button === 2 || e.altKey, p, id: e.pointerId, g: this.stage.plane_at(p), moved: 0 };
    });
    addEventListener('pointermove', (e) => {
      const p = pos(e);
      this.ptr = e.target === el || this.drag ? p : null;
      const d = this.drag;
      if (!d || e.pointerId !== d.id) return;
      const dx = p.x - d.p.x,
        dy = p.y - d.p.y;
      d.moved += Math.abs(dx) + Math.abs(dy);
      if (d.moved < 4) {
        d.p = p;
        return;
      }
      this.mine(d.turn ? 'turn' : '');
      if (this.man) {
        this.man.turn -= dx * 0.006;
        this.man.free = 1;
        this.man.dist = clamp(this.man.dist * (1 + dy * 0.004), 2, 14);
        d.p = p;
        return;
      }
      if (d.turn) this.to.yaw -= dx * 0.006;
      else {
        const g = this.stage.plane_at(p),
          h = this.stage.plane_at(d.p);
        if (g && h) {
          const k = Math.min(1, (this.dist * 0.25) / Math.max(0.01, Math.hypot(g.x - h.x, g.y - h.y)));
          this.to.x -= (g.x - h.x) * k;
          this.to.y -= (g.y - h.y) * k;
          this.focus.x = this.to.x;
          this.focus.y = this.to.y;
        }
      }
      if (d.turn) this.to.dist = clamp(this.to.dist * (1 + dy * 0.004), 5, this.max);
      d.p = p;
      if (!d.turn) this.place();
    });
    const up = (e) => {
      if (this.drag && e.pointerId === this.drag.id) {
        this.dragged = this.drag.moved >= 4;
        this.drag = null;
      }
    };
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', () => {
      if (!this.drag) this.ptr = null;
    });
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (!this.on) return;
        this.mine('zoom');
        if (this.man) {
          const u = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY;
          this.man.dist *= Math.exp(clamp(u, -120, 120) * 0.0022);
          if (this.man.dist > 15) this.leave();
          else this.man.dist = Math.max(2, this.man.dist);
          return;
        }
        if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.5) {
          this.to.yaw += clamp(e.deltaX, -60, 60) * 0.002;
          return;
        }
        const u = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY;
        this.zoom(Math.exp(clamp(u, -120, 120) * (e.ctrlKey ? 0.01 : 0.0022)), pos(e));
      },
      { passive: false },
    );
    const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
    addEventListener('keydown', (e) => {
      if (typing() || e.metaKey || e.ctrlKey) return;
      // only the keys that move the eye take it over: Escape, T or an order would leave it half way
      if (this.move && !e.repeat && /^(Key[WASDQE]|Arrow)/.test(e.code)) this.mine();
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => {
      this.keys.clear();
      this.drag = null;
    });
  }
  // the player takes the eye: whatever moved it by itself stops where it is
  mine(what = '') {
    this.actT = this.now;
    if (this.move) {
      this.move = null;
      this.still();
    }
    if (this.eye) {
      this.eye = null;
      this.still();
      this.ended?.('watch');
    }
    if (this.man && what !== 'turn' && what !== 'zoom') this.leave();
  }
  still() {
    Object.assign(this.to, { x: this.focus.x, y: this.focus.y, dist: Math.max(5, this.dist), yaw: this.yaw });
  }
  leave() {
    if (!this.man) return;
    this.man = null;
    this.still();
    this.to.dist = Math.max(11, this.dist);
    this.ended?.('follow');
  }
  acts() {
    return this.now - this.actT;
  }
  glide(to, sec = 1.8) {
    this.man = null;
    const f = this.focus,
      w = (to.yaw ?? this.yaw) - this.yaw;
    this.move = {
      a: { x: f.x, y: f.y, d: this.dist, w: this.yaw },
      b: { x: to.x, y: to.y, d: clamp(to.dist || this.dist, 5, this.max), w: this.yaw + Math.atan2(Math.sin(w), Math.cos(w)) },
      t: 0,
      s: sec,
    };
  }
  watch(f) {
    this.move = null;
    if (this.man) this.leave();
    this.eye = f ? { f, t: 0, a: 0, g: null, k: 0 } : null;
    if (!f) this.still();
  }
  follow(f, dist = 4.2) {
    const p = f && f();
    if (!p) return false;
    this.move = this.eye = null;
    this.man = { f, dist, turn: 0, t: 0, y: p.h };
    return true;
  }
  // the size of the land: how far the eye may go
  land(half) {
    this.half = half;
    this.max = half > HALF ? half * 2.85 : 150;
    this.camera.far = half > HALF ? 1500 : 900;
    this.camera.updateProjectionMatrix();
  }
  zoom(k, p) {
    const d = clamp(this.to.dist * k, 5, this.max),
      f = d / this.to.dist,
      g = p && this.stage.plane_at(p);
    this.to.dist = d;
    if (g) {
      const s = k < 1 ? 1 : 0.35;
      this.to.x += (g.x - this.to.x) * (1 - f) * s;
      this.to.y += (g.y - this.to.y) * (1 - f) * s;
    }
    const a0 = this.max > 150 ? 190 : 95;
    if (d > a0) {
      const s = Math.min(1, (d - a0) / 200);
      this.to.x *= 1 - s;
      this.to.y *= 1 - s;
    }
  }
  jump(p, dist = 0, now = false) {
    this.move = this.eye = null;
    if (this.man) this.leave();
    this.to.x = p.x;
    this.to.y = p.y;
    if (dist) this.to.dist = clamp(dist, 5, this.max);
    if (now) {
      this.focus.x = p.x;
      this.focus.y = p.y;
      this.dist = this.to.dist;
      this.yaw = this.to.yaw;
      this.fy = this.hill(p.x, p.y);
      this.place();
    }
  }
  set(x, y, dist, yaw) {
    this.to.yaw = yaw;
    this.jump({ x, y }, dist, true);
  }
  step(dt) {
    this.now += dt;
    if (this.glided(dt)) return;
    const t = this.to,
      K = this.keys,
      has = (...k) => k.some((c) => K.has(c));
    if (this.on) {
      let x = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'),
        y = has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp');
      if (this.edge && this.ptr && !this.drag && document.hasFocus()) {
        const r = this.stage.size0,
          p = this.ptr,
          m = 6;
        x += (p.x > r.w - m) - (p.x < m);
        y += (p.y > r.h - m) - (p.y < m);
      }
      if (x || y) {
        const c = Math.cos(this.yaw),
          s = Math.sin(this.yaw),
          v = ((6 + this.dist * 0.75) * dt) / Math.max(1, Math.hypot(x, y));
        t.x += (x * c + y * s) * v;
        t.y += (-x * s + y * c) * v;
      }
      t.yaw += (has('KeyE') - has('KeyQ')) * dt * 1.6;
    }
    const e = this.half - 4;
    t.x = clamp(t.x, -e, e);
    t.y = clamp(t.y, -e, e);
    const k = 1 - Math.exp(-dt * 11);
    this.focus.x += (t.x - this.focus.x) * k;
    this.focus.y += (t.y - this.focus.y) * k;
    this.dist += (t.dist - this.dist) * k;
    this.yaw += (t.yaw - this.yaw) * k;
    const h = this.hill(this.focus.x, this.focus.y);
    this.fy += (h - this.fy) * k * 0.6;
    this.place();
  }
  // the ground as it is drawn, mountains and the country outside too
  hill(x, y) {
    const S = this.stage,
      L = S.land;
    if (!S.w) return 0;
    return Math.max(
      0,
      L && L.w === S.w && L.hv ? L.top(x, y) : S.w.height({ x: clamp(x, 1 - this.half, this.half - 1), y: clamp(y, 1 - this.half, this.half - 1) }),
    );
  }
  // moves that the eye makes by itself; true when it did
  glided(dt) {
    const K = this.keys,
      go = this.on && [...K].some((c) => /^(Key[WASDQE]|Arrow)/.test(c)),
      turn = go && [...K].every((c) => !/^(Key[WASD]|Arrow)/.test(c));
    if (go) this.mine(turn ? 'turn' : '');
    const g = this.move,
      w = this.stage.w,
      hill = () => this.hill(this.focus.x, this.focus.y);
    if (g) {
      g.t += dt;
      const u = clamp(g.t / g.s, 0, 1),
        k = u * u * u * (u * (u * 6 - 15) + 10),
        A = g.a,
        B = g.b;
      this.focus.x = A.x + (B.x - A.x) * k;
      this.focus.y = A.y + (B.y - A.y) * k;
      this.dist = Math.exp(Math.log(A.d) + (Math.log(B.d) - Math.log(A.d)) * k);
      this.yaw = A.w + (B.w - A.w) * k;
      this.fy += (hill() - this.fy) * (1 - Math.exp(-dt * 6));
      if (u >= 1) {
        this.move = null;
        this.still();
      }
      this.loose(dt);
      this.place();
      return true;
    }
    const e = this.eye;
    if (e) {
      const q = e.f();
      if (!q) {
        this.watch(null);
        this.ended?.('watch');
        return false;
      }
      const G = (e.g ??= { x: q.x, y: q.y, d: q.dist, w: q.yaw });
      e.t += dt;
      e.a = Math.min(1, e.a + dt * 0.8);
      const far = Math.hypot(q.x - G.x, q.y - G.y);
      if (far > q.dist * 0.16 || e.on) {
        e.on = far > q.dist * 0.05;
        const k = 1 - Math.exp(-dt * 0.9);
        G.x += (q.x - G.x) * k;
        G.y += (q.y - G.y) * k;
      }
      G.d += (q.dist - G.d) * (1 - Math.exp(-dt * 0.6));
      {
        const d = q.yaw - G.w;
        G.w += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-dt * 0.35));
      }
      const k = 1 - Math.exp(-dt * (0.4 + 2.4 * e.a * e.a));
      this.focus.x += (G.x - this.focus.x) * k;
      this.focus.y += (G.y - this.focus.y) * k;
      this.dist += (G.d - this.dist) * k;
      const d = G.w - this.yaw;
      this.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * k;
      this.fy += (hill() - this.fy) * k;
      this.still();
      this.loose(dt);
      this.place();
      return true;
    }
    const m = this.man;
    if (m) {
      const q = m.f();
      if (!q) {
        this.leave();
        return false;
      }
      m.t += dt;
      if (go) {
        m.turn += (K.has('KeyE') - K.has('KeyQ')) * dt * 1.6;
        m.free = 1;
      }
      if (!m.free) {
        const d = q.yaw + Math.PI - this.yaw;
        m.yaw = m.yaw ?? this.yaw;
        const c = q.yaw + Math.PI - m.yaw;
        m.yaw += Math.atan2(Math.sin(c), Math.cos(c)) * (1 - Math.exp(-dt * 1.3));
      } else {
        m.yaw += m.turn;
        m.turn = 0;
      }
      const k = 1 - Math.exp(-dt * (m.t < 1.2 ? 3.2 : 9)),
        kk = 1 - Math.exp(-dt * (m.t < 1.2 ? 3.2 : 7));
      this.focus.x += (q.x - this.focus.x) * k;
      this.focus.y += (q.y - this.focus.y) * k;
      this.dist += (m.dist * (q.s || 1) - this.dist) * kk;
      {
        const d = m.yaw - this.yaw;
        this.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * kk;
      }
      this.fy += (q.h + (q.ride ? 0.62 : 0) - this.fy) * k;
      this.low += (1 - this.low) * kk;
      this.side += (1 - this.side) * kk;
      this.to.x = this.focus.x;
      this.to.y = this.focus.y;
      this.place();
      return true;
    }
    this.loose(dt);
    return false;
  }
  loose(dt) {
    if (this.low || this.side) {
      const k = 1 - Math.exp(-dt * 5);
      this.low -= this.low * k;
      this.side -= this.side * k;
      if (this.low < 0.003) this.low = this.side = 0;
    }
  }
  place() {
    const d = this.dist,
      u = clamp((d - 5) / 95, 0, 1),
      pitch = 0.26 + 0.8 * Math.pow(u, 0.55) + 0.3 * clamp((d - 110) / 190, 0, 1),
      c = this.camera,
      f = this.focus,
      y = this.fy + 1.1 * (1 - u);
    c.position.set(f.x + Math.sin(this.yaw) * Math.cos(pitch) * d, y + Math.sin(pitch) * d, f.y + Math.cos(this.yaw) * Math.cos(pitch) * d);
    const w = this.stage.w;
    if (this.low) {
      const s = this.side * 0.3 * clamp((9 - d) / 6, 0, 1),
        cx = Math.cos(this.yaw) * s,
        cz = -Math.sin(this.yaw) * s,
        L = this.low;
      if (w)
        c.position.y = Math.max(
          c.position.y - L * 0.16,
          w.height({ x: clamp(c.position.x, 1 - this.half, this.half - 1), y: clamp(c.position.z, 1 - this.half, this.half - 1) }) + 1.2 - 0.75 * L,
        );
      c.position.x += cx;
      c.position.z += cz;
      c.lookAt(f.x + cx, y - L * 0.18, f.y + cz);
      c.updateMatrixWorld();
      return;
    }
    if (w) c.position.y = Math.max(c.position.y, this.hill(c.position.x, c.position.z) + 1.2);
    c.lookAt(f.x, y, f.y);
    c.updateMatrixWorld();
  }
}
