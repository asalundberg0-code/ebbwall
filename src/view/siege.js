// The machines of a siege: rams, ladders, siege towers, stone throwers and big shields, with their moving parts, damage, fire and wrecks.
// class SiegeDraw: new SiegeDraw(scene) · start(battle) · draw(battle, mix, dt), after Soldiers and before Fx · hover(engine id or null): shows its health bar
import { cue } from './fight.js';
import * as THREE from 'three';
import { U } from './gl.js';
import { part, bx, rod, lie, lathe, free, M, C } from './models.js';
import { Props, link, worldOf, tint, rootOf, moveTo, NOWHERE, ownerLook } from './fx.js';
const H = Math.PI / 2,
  clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
const W1 = '#7a5533|1',
  W2 = '#5f3f26|1',
  W3 = '#8f6a42|1',
  IR = '#4a5054|9',
  HD = '#6e4630|6',
  HD2 = '#85583a|6',
  HD3 = '#573526|6',
  RP = '#cbb282|6',
  LOG = '#74563a|12';
const wheelG = () => {
  const a = [
    part(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 14), W2, [0, 0, 0], [0, 0, H]),
    part(new THREE.TorusGeometry(0.295, 0.028, 5, 16), IR, [0, 0, 0], [0, H, 0]),
    part(new THREE.CylinderGeometry(0.075, 0.075, 0.18, 8), IR, [0, 0, 0], [0, 0, H]),
  ];
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) a.push(part(new THREE.BoxGeometry(0.03, 0.54, 0.06), W3, [s * 0.052, 0, 0], [(i * Math.PI) / 3, 0, 0]));
  return M(a);
};
// a patched hide hung over a slope: x across, from (z0,y0) down to (x1,y1)
const hides = (x0, y0, x1, y1, z0, z1, n) => {
  const a = [],
    cs = [HD, HD2, HD3, HD];
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < n; i++) {
      const f = free(1),
        za = z0 + ((z1 - z0) * i) / n - 0.04,
        zb = z0 + ((z1 - z0) * (i + 1)) / n + 0.04,
        t0 = r * 0.48,
        t1 = r * 0.48 + 0.56,
        o = 0.012 * (1 - r) + 0.01 * (i % 2) + 0.01;
      const P = (t, z, j) => {
        const l = Math.hypot(x1 - x0, y1 - y0),
          nx = (y0 - y1) / l,
          ny = Math.abs(x1 - x0) / l,
          s = Math.sign(x1 - x0),
          b = 0.018 * Math.sin(j * 2.1 + i * 3 + r);
        return [x0 + (x1 - x0) * t + s * nx * (o + b), y0 + (y1 - y0) * t + ny * (o + b), z, z, t];
      };
      const m = 3;
      for (let j = 0; j < m; j++) {
        const A = za + ((zb - za) * j) / m,
          B = za + ((zb - za) * (j + 1)) / m,
          e = (u) => t1 + 0.05 * Math.sin(u * 3 + i * 2 + r);
        const q = [P(t0, A, j), P(e(j), A, j), P(e(j + 1), B, j + 1), P(t0, B, j + 1)];
        x1 > x0 ? f.quad(q[0], q[3], q[2], q[1]) : f.quad(...q);
        x1 > x0 ? f.quad(...q) : f.quad(q[0], q[3], q[2], q[1]);
      }
      a.push(part(f.done(), cs[(i * 2 + r * 3) % 4]));
    }
  return a;
};
const ramG = () => {
  const a = [];
  for (const s of [-1, 1]) {
    a.push(part(new THREE.BoxGeometry(0.13, 0.15, 3.2), W1, [s * 0.62, 0.36, 0]));
    for (const z of [-1.35, 0, 1.35]) a.push(rod([s * 0.62, 0.36, z], [s * 0.02, 1.72, z], 0.105, W2));
    a.push(...hides(s * 0.03, 1.8, s * 0.86, 0.72, -1.62, 1.62, 5));
    a.push(part(new THREE.BoxGeometry(0.05, 0.06, 3.3), W3, [s * 0.84, 0.74, 0]));
  }
  for (const z of [-1.35, 0, 1.35]) a.push(part(new THREE.BoxGeometry(1.36, 0.11, 0.12), W1, [0, 0.36, z]));
  a.push(lie(0.07, 3.45, 7, LOG, 0, 1.7, 0));
  for (const z of [-1.05, 1.05]) for (const x of [-0.1, 0.1]) a.push(rod([x * 0.3, 1.68, z], [x, 0.74, z], 0.026, RP));
  for (const z of [-1.7, 1.7]) for (const s of [-1, 1]) a.push(rod([0, 1.7, z], [s * 0.24, 2.02, z * 1.03], 0.05, W2));
  return M(a);
};
const beamG = () => {
  const a = [
    part(new THREE.CylinderGeometry(0.135, 0.15, 3.3, 9), LOG, [0, 0, 0.05], [H, 0, 0]),
    part(new THREE.CylinderGeometry(0.175, 0.165, 0.42, 9), IR, [0, 0, 1.7], [H, 0, 0]),
    part(new THREE.SphereGeometry(0.175, 9, 6), IR, [0, 0, 1.9], [0, 0, 0], [1, 1, 0.95]),
  ];
  for (const s of [-1, 1]) {
    a.push(part(new THREE.TorusGeometry(0.105, 0.034, 5, 9, 4.2), '#8d7a4c|9', [s * 0.17, 0.06, 1.8], [0, s * H, s * 0.5]));
  }
  for (const z of [-1.05, 1.05, 0.5, -0.4])
    a.push(part(new THREE.CylinderGeometry(0.158, 0.158, 0.1, 9), Math.abs(z) > 1 ? RP : IR, [0, 0, z], [H, 0, 0]));
  return M(a);
};
const ladderG = (L) => {
  const a = [];
  for (const s of [-1, 1])
    a.push(
      rod([s * 0.23, 0, 0], [s * 0.19, L, 0], 0.062, W3, 6),
      part(new THREE.TorusGeometry(0.07, 0.018, 4, 7, 3.6), IR, [s * 0.19, L - 0.02, 0.05], [0, H, 1.2]),
      part(new THREE.ConeGeometry(0.04, 0.12, 5), IR, [s * 0.23, -0.02, 0], [Math.PI, 0, 0]),
    );
  const n = Math.round(L / 0.27);
  for (let i = 1; i < n; i++) {
    const x = 0.235 - (0.04 * i) / n;
    a.push(rod([-x, (i / n) * L, 0], [x, (i / n) * L, 0], 0.042, i % 3 ? W3 : W1, 5));
    if (i % 4 === 2) for (const s of [-1, 1]) a.push(part(new THREE.BoxGeometry(0.085, 0.07, 0.09), RP, [s * x, (i / n) * L, 0]));
  }
  return M(a);
};
const PLAT = 3.4,
  towerG = () => {
    const a = [],
      w = 1.05,
      d = 1.2,
      h = PLAT;
    for (const x of [-1, 1])
      for (const z of [-1, 1]) a.push(rod([x * w * 1.04, 0.3, z * d * 1.04], [x * w * 0.92, h + 0.95, z * d * 0.92], 0.17, W2));
    for (const y of [0.42, 1.45, 2.45, h - 0.02]) {
      const k = 1.03 - (0.1 * y) / h;
      for (const s of [-1, 1])
        a.push(
          part(new THREE.BoxGeometry(2.2 * k, 0.13, 0.13), W1, [0, y, s * d * k]),
          part(new THREE.BoxGeometry(0.13, 0.13, 2.5 * k), W1, [s * w * k, y, 0]),
        );
    }
    for (const y of [1.45, 2.45, h]) a.push(part(new THREE.BoxGeometry(1.96, 0.07, 2.24), W3, [0, y - 0.02, -0.02]));
    const wall = (n, y0, y1, f) => {
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n) * 2 - 1,
          j = ((i * 7) % 5) * 0.035;
        f(u, y0 + j, y1 - ((i * 3) % 4) * 0.03, i);
      }
    };
    wall(9, 0.34, h + 0.06, (u, p, q, i) => {
      for (const s of [-1, 1]) {
        const m = (p + q) / 2,
          k = 1.05 - (0.1 * m) / h;
        a.push(part(new THREE.BoxGeometry(0.05, q - p, 0.262), i % 3 ? W1 : W3, [s * (w + 0.075) * k, m, u * d * k], [0, 0, s * 0.03]));
      }
    });
    wall(8, 0.34, h - 0.05, (u, p, q, i) => {
      const m = (p + q) / 2,
        k = 1.05 - (0.1 * m) / h;
      a.push(part(new THREE.BoxGeometry(0.262, q - p, 0.05), i % 3 ? W1 : W3, [u * w * k, m, (d + 0.075) * k], [-0.03, 0, 0]));
    });
    {
      const cs = [HD, HD3, HD2];
      for (let r = 0; r < 4; r++)
        for (let i = 0; i < 3; i++) {
          const f = free(1),
            x0 = -1.1 + i * 0.73 + (r % 2) * 0.05,
            y1 = 3.25 - r * 0.72,
            k = 1.05 - (0.1 * y1) / h,
            z = (d + 0.115) * k + 0.012 * (4 - r) * 0.5 + 0.01 * (i % 2),
            B = [];
          for (let j = 0; j <= 3; j++) B.push([x0 + j * 0.262, y1 - 0.86 + 0.06 * Math.sin(j * 2.3 + r + i), z + 0.085 + 0.03 * Math.sin(j * 2 + i)]);
          for (let j = 0; j < 3; j++)
            f.quad(
              [x0 + j * 0.262, y1, z, j * 0.3, 1],
              [...B[j], j * 0.3, 0],
              [...B[j + 1], j * 0.3 + 0.3, 0],
              [x0 + (j + 1) * 0.262, y1, z, j * 0.3 + 0.3, 1],
            );
          a.push(part(f.done(), cs[(i + r * 2) % 3]));
        }
    }
    for (const s of [-1, 1])
      for (let i = 0; i < 5; i++)
        if (i % 2 === 0) a.push(part(new THREE.BoxGeometry(0.06, 0.78, 0.46), W1, [s * 0.98, h + 0.42, -1.0 + i * 0.5]));
        else a.push(part(new THREE.BoxGeometry(0.06, 0.4, 0.5), W3, [s * 0.98, h + 0.22, -1.0 + i * 0.5]));
    for (const s of [-1, 1]) a.push(part(new THREE.BoxGeometry(0.5, 0.7, 0.07), W1, [s * 0.76, h + 0.38, -1.1]));
    for (const s of [-1, 1])
      a.push(
        rod([s * 0.2, 0.35, -1.32], [s * 0.2, 1.5, -1.12], 0.05, W3),
        rod([-0.45 + s * 0.18, 1.5, 0.1], [-0.45 + s * 0.18, h + 0.2, -0.2], 0.05, W3),
      );
    for (let i = 0; i < 5; i++) a.push(rod([-0.2, 0.5 + i * 0.2, -1.3 + i * 0.035], [0.2, 0.5 + i * 0.2, -1.3 + i * 0.035], 0.04, W3));
    a.push(lie(0.06, 2.5, 6, W2, 0, 0.24, -0.85, 'x'), lie(0.06, 2.5, 6, W2, 0, 0.24, 0.85, 'x'));
    return M(a);
  };
const bridgeG = () => {
  const a = [];
  for (let i = 0; i < 6; i++) a.push(part(new THREE.BoxGeometry(0.245, 1.55 - (i % 3) * 0.04, 0.06), i % 2 ? W1 : W3, [-0.65 + i * 0.26, 0.76, 0]));
  for (const y of [0.2, 0.8, 1.35]) a.push(part(new THREE.BoxGeometry(1.6, 0.09, 0.05), W2, [0, y, 0.05]));
  for (let i = 0; i < 3; i++) a.push(part(new THREE.ConeGeometry(0.045, 0.2, 5), IR, [-0.5 + i * 0.5, 1.62, 0.0]));
  return M(a);
};
const throwG = () => {
  const a = [];
  for (const s of [-1, 1]) {
    a.push(
      part(new THREE.BoxGeometry(0.17, 0.17, 2.9), W1, [s * 0.66, 0.36, 0]),
      rod([s * 0.66, 0.4, -0.95], [s * 0.52, 1.95, 0], 0.13, W2),
      rod([s * 0.66, 0.4, 0.95], [s * 0.52, 1.95, 0], 0.13, W2),
      rod([s * 0.66, 0.42, 0], [s * 0.53, 1.9, 0], 0.11, W1),
      rod([s * 0.64, 1.0, -0.6], [s * 0.64, 1.0, 0.6], 0.08, W3),
    );
  }
  for (const z of [-1.3, -0.45, 0.45, 1.3]) a.push(part(new THREE.BoxGeometry(1.55, 0.13, 0.15), W1, [0, 0.36, z]));
  a.push(lie(0.075, 1.35, 8, IR, 0, 1.87, 0, 'x'), lie(0.13, 1.05, 8, LOG, 0, 0.55, -1.15, 'x'));
  for (const s of [-1, 1])
    for (let i = 0; i < 2; i++)
      a.push(
        rod([s * 0.62, 0.68 + (i ? 0.2 : -0.2), -1.15 + (i ? -0.2 : 0.2)], [s * 0.62, 0.68 - (i ? 0.2 : -0.2), -1.15 - (i ? -0.2 : 0.2)], 0.045, W3),
      );
  return M(a);
};
const armG = () => {
  const a = [rod([0, -0.85, 0], [0, 2.15, 0], 0.13, W1, 7)];
  for (const y of [-0.5, 0.2, 0.9, 1.6]) a.push(part(new THREE.CylinderGeometry(0.092, 0.095, 0.09, 8), RP, [0, y, 0]));
  const b = [part(new THREE.BoxGeometry(0.78, 0.66, 0.66), W2, [0, -1.18, 0])];
  for (const y of [-0.92, -1.42]) b.push(part(new THREE.BoxGeometry(0.83, 0.07, 0.71), IR, [0, y, 0]));
  b.push(
    part(new THREE.IcosahedronGeometry(0.27, 1), '#8e8a80|10', [-0.14, -0.84, 0.05], [0, 0, 0], [1, 0.6, 1]),
    part(new THREE.IcosahedronGeometry(0.24, 1), '#7f7c74|10', [0.17, -0.84, -0.07], [0, 0, 0], [1, 0.6, 1]),
  );
  a.push(...b);
  a.push(
    part(
      lathe(
        [
          [0, -0.08],
          [0.16, -0.04],
          [0.23, 0.06],
          [0.24, 0.09],
          [0.2, 0.07],
          [0, 0],
        ],
        9,
      ),
      HD,
      [0, 2.18, -0.02],
      [-H, 0, 0],
    ),
  );
  return M(a);
};
const shieldG = () => {
  const a = [];
  for (let i = 0; i < 8; i++)
    a.push(part(new THREE.BoxGeometry(0.268, 1.52 - ((i * 5) % 4) * 0.05, 0.07), i % 3 === 1 ? W3 : W1, [-0.95 + i * 0.271, 0.9, 0], [-0.14, 0, 0]));
  for (const y of [0.45, 1.28])
    a.push(
      part(new THREE.BoxGeometry(2.2, 0.12, 0.06), W2, [0, y, 0.055 + (0.9 - y) * 0.14], [-0.14, 0, 0]),
      part(new THREE.BoxGeometry(2.2, 0.1, 0.06), W2, [0, y, -0.075 + (0.9 - y) * 0.14], [-0.14, 0, 0]),
    );
  for (const s of [-1, 1])
    a.push(rod([s * 0.7, 1.35, -0.12], [s * 0.7, 0.2, -0.85], 0.075, W2), rod([s * 0.7, 0.22, 0.05], [s * 0.7, 0.2, -0.85], 0.075, W2));
  a.push(lie(0.04, 1.7, 6, IR, 0, 0.18, -0.1, 'x'));
  return M(a);
};
const faceG = () => {
  const f = free(2);
  const P = (u, v) => [-0.62 + 1.24 * u, 0.28 + 1.2 * v, 0.045 + (0.9 - (0.28 + 1.2 * v)) * 0.14 + 0.012, u, 1 - v];
  f.quad(P(0, 0), P(1, 0), P(1, 1), P(0, 1));
  return part(f.done(), '#ffffff|1');
};

export class SiegeDraw {
  constructor(scene, men = null, fx = null) {
    this.men = men;
    this.fx = fx;
    this.root = scene = rootOf(scene);
    const P = (g, n) => new Props(scene, g, n);
    this.s = {
      wheel: P(wheelG(), 120),
      ram: P(ramG(), 10),
      beam: P(beamG(), 10),
      ladder: P(ladderG(3.1), 40),
      long_ladder: P(ladderG(4.2), 40),
      tower: P(towerG(), 8),
      bridge: P(bridgeG(), 8),
      thrower: P(throwG(), 12),
      arm: P(armG(), 12),
      shield: P(shieldG(), 20),
      face: P(faceG(), 20),
      stone: P(part(new THREE.IcosahedronGeometry(0.24, 1), '#97948c|10'), 12),
    };
    this.o = new THREE.Object3D();
    this.q = new THREE.Object3D();
    this.o.rotation.order = 'YXZ';
    this.m = new THREE.Matrix4();
    this.over = -1;
    this.red = tint('#a03020');
    this.b = null;
    this.st = new Map();
  }
  start(b) {
    this.b = b;
    this.st = new Map();
    this.t = 0;
  }
  clear() {
    this.b = null;
    this.st.clear();
    for (const k in this.s) {
      this.s[k].n = 0;
      this.s[k].end();
    }
  }
  hover(id) {
    this.over = id ?? -1;
  }
  put(name, B, x, y, z, rx, ry, rz, ch, sd, gl, sy = 1, tint) {
    const q = this.q;
    q.position.set(x, y, z);
    q.rotation.set(rx, ry, rz);
    q.scale.set(1, sy, 1);
    q.updateMatrix();
    this.m.multiplyMatrices(B, q.matrix);
    this.s[name].mat(this.m, ch, sd, gl, ...(tint || [1, 1, 1]), name === 'face' ? this.fs : -1);
  }
  draw(b, mix, dt) {
    if (b !== this.b) this.start(b);
    dt = Math.min(dt, 0.1);
    this.t += dt;
    const now = b.t - (1 - mix) * 0.05,
      w = worldOf(b),
      seen = this.t,
      fx = this.fx || link.fx,
      men = this.men || link.men;
    moveTo(this.root, b.off || NOWHERE);
    for (const e of b.engines) {
      let s = this.st.get(e.id);
      if (!s) {
        s = {
          id: e.id,
          kind: e.kind,
          x: e.p.x,
          z: e.p.y,
          px: e.p.x,
          pz: e.p.y,
          ox: e.p.x,
          oz: e.p.y,
          yaw: e.angle,
          roll: 0,
          up: e.state === 'up' ? 1 : 0,
          t0: e.t0 || 0,
          last: -99,
          long: e.long || e.kind === 'long_ladder',
          hp: e.hp,
          hurt: -9,
          sd: (e.id * 0.618) % 1,
          br: 0,
          dead: 0,
          fall: 0,
          t: -9,
        };
        this.st.set(e.id, s);
      }
      if (s.t !== b.t) {
        s.ox = s.t < -1 ? e.p.x : s.px;
        s.oz = s.t < -1 ? e.p.y : s.pz;
        s.px = e.p.x;
        s.pz = e.p.y;
        s.t = b.t;
      }
      s.seen = seen;
      if (e.hp < s.hp - 0.01) {
        s.hurt = this.t;
        s.hp = e.hp;
      }
      s.max = e.hp_max || 100;
      s.state = e.state;
      s.y = e.y;
      s.reach = e.reach;
      if (e.t0 !== s.t0) {
        if (s.t0 <= now + 0.2 && s.t0 > now - 1.5) s.last = now;
        s.t0 = e.t0;
      }
      s.top = e.top;
      s.target = e.target;
      s.crew = e.crew;
      s.look = e.look || (b.owner ? ownerLook(b.owner[e.side ?? 1], b.land || w) : null);
    }
    let near = null;
    for (const [id, s] of this.st) {
      const gone = s.seen !== seen || s.state === 'dead';
      if (gone && b.quiet) {
        this.st.delete(id);
        continue;
      }
      if (gone && !s.dead) {
        s.dead = this.t;
        const lad = s.kind.includes('ladder');
        if (fx) {
          const y = s.gy || 0;
          fx.splinters(s.x, y + (lad ? 0.4 : 0.9), s.z, lad ? 8 : 26, lad ? 0.6 : 1.5, lad ? 1.4 : 2.6);
          fx.dust(s.x, y + 0.3, s.z, lad ? 2 : 9, lad ? 0.5 : 1.2);
          if (!lad) fx.thud(s.x, y, s.z, 0.28);
        }
      }
      const D = s.dead ? this.t - s.dead : 0,
        e2 = s.look;
      if (D > 32) {
        this.st.delete(id);
        continue;
      }
      const x = s.ox + (s.px - s.ox) * mix,
        z = s.oz + (s.pz - s.oz) * mix;
      const mv = Math.hypot(x - s.x, z - s.z);
      const e = s;
      {
        let d = (b.engines.find((q) => q.id === id)?.angle ?? s.yaw) - s.yaw;
        d -= Math.round(d / 6.28318) * 6.28318;
        s.yaw += d * Math.min(1, dt * 4);
      }
      s.roll += mv / 0.3;
      s.v = (s.v || 0) + (mv / Math.max(dt, 0.001) - (s.v || 0)) * Math.min(1, dt * 5);
      s.x = x;
      s.z = z;
      const gy = w ? w.height({ x, y: z }) : 0;
      s.gy = gy;
      const fr = clamp(s.hp / s.max, 0, 1);
      let fire = 0;
      for (const f of b.fires) {
        const fz = f.p.z !== undefined ? f.p.z : f.p.y;
        if ((f.p.x - x) ** 2 + (fz - z) ** 2 < (f.r + 1) ** 2) {
          fire = 1;
          break;
        }
      }
      s.char = Math.min(1, (s.char || 0) + (fire ? dt * 0.09 : 0));
      const ch = s.dead ? Math.min(0.95, Math.max(s.char, 0.35) + D * 0.03) : Math.max(s.char, (1 - fr) * 0.34),
        gl = fire || (s.dead && D < 9 && s.char > 0.3) ? Math.max(0, 1 - D / 9) : 0,
        sd = s.sd;
      // slope and rattle
      const c = Math.cos(s.yaw),
        n = Math.sin(s.yaw),
        hf = w ? w.height({ x: x + n * 1.2, y: z + c * 1.2 }) : gy,
        hb = w ? w.height({ x: x - n * 1.2, y: z - c * 1.2 }) : gy;
      const o = this.o,
        rat = Math.min(1, s.v * 1.4) * 0.01 * Math.sin(this.t * 17 + sd * 30);
      const lad = s.kind === 'ladder' || s.kind === 'long_ladder';
      o.position.set(x, (hf + hb) / 2 + (s.dead && !lad ? -ss(0, 1.0, D) * 0.1 - Math.max(0, D - 26) * 0.12 : 0), z);
      o.rotation.set(-Math.atan2(hf - hb, 2.4) + rat, s.yaw, s.dead ? ss(0, 0.8, D) * (sd - 0.5) * 0.5 : rat * 0.7);
      o.scale.set(1, s.dead && !lad ? 1 - 0.42 * ss(0.1, 0.9, D) : 1, 1);
      o.updateMatrix();
      const B = o.matrix;
      const wh = (xs, zs, r = 1, y = 0.3) => {
        for (const X of [-xs, xs])
          for (const Z of zs) this.put('wheel', B, X, y * r, Z, s.roll / r, 0, s.dead ? X * 0.35 * ss(0.1, 0.6, D) : 0, ch, sd, gl);
      };
      const age = now - s.last,
        rem = s.t0 - now; // t0 is the time of the next blow or shot
      if (s.kind === 'ram') {
        wh(0.8, [-1.1, 1.1]);
        this.put('ram', B, 0, 0, 0, 0, 0, 0, ch, sd, gl);
        let q = 0;
        if (!s.dead && s.state === 'work')
          q =
            0.4 * Math.exp(-age * 2.6) * Math.cos(age * 5.2) * (rem < 0.9 ? 0 : 1) +
            (rem > 0 && rem < 4 ? -0.64 * ss(1.7, 0.45, rem) * (rem < 0.45 ? 1 - ss(0.24, 0.05, rem) : 1) + 0.44 * ss(0.24, 0.02, rem) : 0);
        s.q = (s.q || 0) + (q - (s.q || 0)) * Math.min(1, dt * 24) + (s.state === 'move' ? 0.0 : 0);
        const sw = s.q + (s.v > 0.1 ? 0.05 * Math.sin(this.t * 2.2 + sd * 9) : 0);
        this.put('beam', B, 0, s.dead ? 0.42 : 0.76 + sw * sw * 0.28, sw, s.dead ? 0.1 : 0, 0, 0, ch * 0.8, sd, gl);
        near = 1;
      } else if (lad) {
        const long = s.long,
          L = long ? 4.2 : 3.1;
        const raised = s.state === 'raise' || s.state === 'up';
        s.up = clamp(s.up + (raised ? dt / 1.15 : s.state === 'down' || s.dead ? 0 : -dt * 2), 0, 1);
        if (s.state === 'down' || s.dead) s.fall += dt;
        else s.fall = Math.max(0, s.fall - dt * 3);
        const pc = w?.pieces?.get?.(s.target);
        let ht = (s.y > gy + 0.6 ? s.y : (pc?.h || 2.6) + gy) - gy + 0.25,
          dd = s.top && (s.top.x || s.top.y) ? Math.hypot(s.top.x - x, s.top.y - z) : 0.9;
        dd = clamp(dd - 0.1, 0.45, ht * 0.55);
        const need = Math.hypot(ht, dd),
          lean = Math.atan2(dd, ht),
          u = ss(0, 1, s.up),
          k = 1 + (clamp(need / L, 0.75, 1.35) - 1) * u;
        let a = H * (1 - u) + lean * u,
          bob = 0.03 * Math.sin(this.t * 8 + sd * 9) * Math.min(1, s.v);
        const fl = Math.min(1, s.fall * s.fall * 0.9);
        if (s.fall > 0) a = a + (-H + 0.03 - a) * fl;
        const back = (1 - u) * L * 0.5;
        o.position.set(x - n * back, gy + (s.fall > 0 ? 0.06 + (1 - fl) * 0.1 : 0.7 * (1 - u) + bob), z - c * back);
        o.rotation.set(0, s.yaw, s.fall > 0 ? (sd - 0.5) * 0.3 * fl : 0);
        o.scale.set(1, 1, 1);
        if (s.dead && D > 20) o.position.y -= (D - 20) * 0.03;
        o.updateMatrix();
        this.put(long ? 'long_ladder' : 'ladder', o.matrix, 0, 0, 0, a, 0, 0, ch, sd, gl, k);
      } else if (s.kind === 'tower') {
        const pc = w?.pieces?.get?.(s.target),
          plat = clamp((pc?.h || s.reach || 3.4) + 0.22, 2.6, 4.9) / PLAT;
        s.pl = s.pl || plat;
        if (s.v > 0.1 || !s.pl) s.pl += (plat - s.pl) * Math.min(1, dt);
        wh(1.02, [-0.85, 0.85], 1.12);
        this.put('tower', B, 0, 0, 0, 0, 0, 0, ch, sd, gl, s.pl);
        const dn = s.state === 'up' || s.dead;
        s.br = clamp(s.br + (dn ? dt * (0.6 + s.br * 2.4) : -dt), 0, 1);
        const bounce = dn && s.br >= 1 ? 0 : 0;
        this.put('bridge', B, 0, PLAT * s.pl + 0.02, 1.14, s.br * s.br * (H + 0.1) + bounce - 0.04, 0, 0, ch, sd, gl);
        if (dn && s.br >= 1 && !s.hit) {
          s.hit = 1;
          if (fx && !s.dead) {
            const bx = x + n * 2.4,
              bz = z + c * 2.4,
              by = gy + PLAT * s.pl;
            fx.dust(bx, by, bz, 6, 0.8);
            fx.splinters(bx, by, bz, 5, 0.4, 1.4);
            fx.thud(bx, by, bz, 0.22);
          }
        }
        if (!s.dead)
          men?.flag(
            1,
            x - n * 1.05,
            gy + PLAT * s.pl + 1.75,
            z - c * 1.05,
            -0.35,
            0.95,
            0.55,
            sd,
            e2?.c1 || this.red,
            e2?.c2 || [0.75, 0.62, 0.42],
            e2 ? e2.sign : 8,
          );
        if (!s.dead) men?.poles.at(x - n * 1.05, gy + PLAT * s.pl + 0.35, z - c * 1.05, 0, s.yaw, 0, 0.72);
      } else if (s.kind === 'thrower') {
        if (!s.dead && age < 1.6 && age >= 0) {
          const q = Math.exp(-age * 3.4);
          o.translateZ(-0.24 * q * Math.sin(age * 9 + 0.5));
          o.rotation.x -= 0.085 * q * Math.cos(age * 10);
          o.updateMatrix();
        }
        wh(0.84, [-1.05, 1.05], 0.92);
        this.put('thrower', B, 0, 0, 0, 0, 0, 0, ch, sd, gl);
        const load = -2.02;
        let a = load,
          full = 1;
        if (s.state !== 'move' && s.state !== 'wait') {
          if (rem > -0.6 && rem < 0.16) {
            const f = ss(0.16, -0.06, rem);
            a = load + 2.45 * f;
            full = f < 0.5 ? 1 : 0;
          } else if (age < 7.4) {
            a = age < 2.4 ? load + 2.45 + 0.3 * Math.sin(age * 7) * Math.exp(-age * 1.9) : load + 2.45 * (1 - ss(2.6, 7.2, age));
            full = age > 7.2 ? 1 : 0;
          }
        }
        if (s.dead) {
          a = load + 0.35;
          full = 0;
        }
        this.put('arm', B, 0, 1.95, 0, a, 0, 0, ch, sd, gl);
        if (full) this.put('stone', B, 0, 1.95 + Math.cos(a) * 2.18 + 0.13, Math.sin(a) * 2.18, 0, sd * 6, 0, 0, sd, 0);
        if (age < 0.3 && !s.shot) {
          s.shot = 1;
          if (fx) {
            fx.dust(x - n * 1.2, gy + 0.15, z - c * 1.2, 7, 0.9);
            fx.dust(x + n * 1.2, gy + 0.15, z + c * 1.2, 4, 0.7);
            fx.thud(x, gy, z, 0.13);
          }
          cue('recoil', x, z, { kind: 'thrower' });
        }
        if (age > 1) s.shot = 0;
      } else {
        this.put('wheel', B, -0.95, 0.24, -0.1, s.roll, 0, 0, ch, sd, gl);
        this.put('wheel', B, 0.95, 0.24, -0.1, s.roll, 0, 0, ch, sd, gl);
        const f = s.dead ? ss(0, 0.7, D) * 1.25 : 0;
        this.put('shield', B, 0, 0.02, 0, -f, 0, 0, ch, sd, gl);
        this.fs = e2 ? e2.sign : 8;
        this.put('face', B, 0, 0.02, 0, -f, 0, 0, ch, sd, gl, 1, e2?.c1 || this.red);
      }
      const tall = s.kind === 'tower' ? PLAT * (s.pl || 1) + 1.5 : lad ? 1.5 : s.kind === 'shield' ? 1.75 : 2.35;
      if (fx && !s.dead && (id === this.over || (fr < 0.999 && !lad && this.t - s.hurt < 3.5))) fx.bar(x, gy + tall + 0.35, z, fr, 0);
      if (fx && gl > 0 && (s.dead || fire)) {
        const k = s.dead ? gl : 1;
        for (let i = 0; i < 4; i++) {
          const q = (i * 0.618 + sd) % 1,
            ox = (q - 0.5) * 1.1,
            oz = (((i * 0.37 + sd) % 1) - 0.5) * 2,
            py = gy + (s.dead ? 0.35 : tall * (0.35 + 0.5 * ((i * 0.27 + sd) % 1)));
          fx.puffs.put(x + c * ox + n * oz, py, z - n * ox + c * oz, (0.45 + 0.3 * q) * k, 1, q, 0, 0, 1, 1, 1, 1);
        }
        s.sm = (s.sm || 0) + dt * 5;
        while (s.sm > 1) {
          s.sm--;
          fx.p(2, x, gy + tall * 0.7, z, 0.35, 1.5, 3, 0.07, 0.065, 0.06, 0.55 * k, 0.3, 1.2, 0, 0.1, 0.3);
        }
      }
    }
    for (const k in this.s) this.s[k].end();
  }
}
