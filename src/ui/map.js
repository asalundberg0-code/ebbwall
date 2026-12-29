// The land from above, round in the corner or large with M. The ground is painted once and only redone when it changes.
import { G, N as N0 } from '../sim/world.js';
const COL = {
  [G.GRASS]: [143, 145, 80],
  [G.DIRT]: [168, 138, 92],
  [G.ROCK]: [140, 130, 116],
  [G.RIVER]: [90, 130, 144],
  [G.MARSH]: [82, 96, 50],
  [G.MOAT]: [63, 109, 131],
  [G.FILLED]: [138, 111, 72],
  [G.ROAD]: [201, 171, 118],
  [G.BRIDGE]: [154, 116, 70],
};
export class MapView {
  constructor(ui, size, round) {
    this.ui = ui;
    this.g = ui.game;
    this.round = round;
    this.size = size;
    const c = (this.el = document.createElement('canvas')),
      q = Math.min(2, devicePixelRatio || 1);
    c.width = c.height = size * q;
    this.q = q;
    if (round) {
      c.className = 'map';
      c.style.width = c.style.height = size + 'px';
    }
    c.dataset.n = 'map';
    this.x = c.getContext('2d');
    this.t = 0;
    const go = (e) => {
      if (e.buttons & 1 || e.type === 'pointerdown') {
        if (this.press) return this.press(e);
        const r = c.getBoundingClientRect(),
          N = this.g.world?.N ?? N0,
          H = N / 2,
          cl = (v) => Math.max(2 - H, Math.min(H - 2, v));
        this.g.stage.cam.jump({ x: cl(((e.clientX - r.left) / r.width) * N - H), y: cl(((e.clientY - r.top) / r.height) * N - H) });
      }
    };
    c.addEventListener('pointerdown', go);
    c.addEventListener('pointermove', go);
  }
  ground(w) {
    const N = w.N ?? N0,
      o = N / 2;
    this.w = w;
    this.rev = w.ground_rev;
    const c = (this.land ??= document.createElement('canvas'));
    c.width = c.height = N;
    const g = c.getContext('2d'),
      d = g.createImageData(N, N);
    for (let j = 0, t = 0; j < N; j++)
      for (let i = 0; i < N; i++, t++) {
        const k = COL[w.ground[t]] ?? COL[0],
          s =
            1 +
            Math.max(-0.3, Math.min(0.3, (w.height({ x: i - o + 0.5, y: j - o + 0.5 }) - w.height({ x: i - o - 0.5, y: j - o - 0.5 })) * 0.55)) +
            ((Math.imul((i * 73856093) ^ (j * 19349663), 83492791) >>> 24) / 255 - 0.5) * 0.07;
        for (let q = 0; q < 3; q++) d.data[t * 4 + q] = k[q] * s;
        d.data[t * 4 + 3] = 255;
      }
    g.putImageData(d, 0, 0);
    g.fillStyle = 'rgba(70,86,38,.8)';
    const T = w.trees;
    if (T.length) {
      if (typeof T[0] === 'number') for (let i = 0; i < T.length; i += 2) g.fillRect(T[i] + o - 0.6, T[i + 1] + o - 0.6, 1.2, 1.2);
      else for (const p of T) g.fillRect(p.x + o - 0.6, p.y + o - 0.6, 1.2, 1.2);
    }
  }
  frame() {
    const now = performance.now();
    if (now < this.t) return;
    this.t = now + (this.g.state === 'siege' ? 120 : 200);
    const w = this.g.world,
      x = this.x;
    if (!w) return;
    if (this.w !== w || this.rev !== w.ground_rev) this.ground(w);
    const S = this.size,
      H = w.HALF,
      k = S / w.N,
      P = (p) => [(p.x + H) * k, (p.y + H) * k],
      c = S / 2;
    x.setTransform(this.q, 0, 0, this.q, 0, 0);
    x.imageSmoothingEnabled = true;
    x.drawImage(this.land, 0, 0, S, S);
    const line = (a, b, col, wd) => {
        x.strokeStyle = col;
        x.lineWidth = wd * k;
        x.beginPath();
        x.moveTo(...P(a));
        x.lineTo(...P(b));
        x.stroke();
      },
      disc = (p, r, col) => {
        x.fillStyle = col;
        x.beginPath();
        x.arc(...P(p), r * k, 0, 7);
        x.fill();
      },
      sq = (p, r, col) => {
        const [a, b] = P(p);
        x.fillStyle = col;
        x.fillRect(a - r * k, b - r * k, 2 * r * k, 2 * r * k);
      };
    x.lineCap = 'round';
    const dark = '#2a170a';
    const ps = [...w.pieces.values()];
    for (const p of ps) if (!p.dead && (p.kind === 'wall' || p.kind === 'gate')) line(p.a, p.b, dark, 2.9);
    for (const p of ps) {
      const col = p.share() < 0.5 ? '#d2502f' : p.mat === 'wood' ? '#8a5527' : '#f4e8ce';
      if (p.dead) disc(p.p, 1.2, 'rgba(50,32,18,.6)');
      else if (p.kind === 'wall') line(p.a, p.b, col, 1.4);
      else if (p.kind === 'gate') line(p.a, p.b, '#e0a63c', 1.7);
      else if (p.kind === 'tower') {
        disc(p.p, 2.1, dark);
        disc(p.p, 1.4, col);
      } else if (p.kind === 'keep') {
        sq(p.p, 3, dark);
        sq(p.p, 2.2, '#f0c050');
      } else sq(p.p, p.kind === 'trap' ? 0.7 : 1.1, p.kind === 'trap' ? '#4b2f18' : '#6b4a2a');
    }
    const b = this.g.battle;
    if (b) {
      const s = this.round ? 2 : 3;
      for (const t of [0, 1]) {
        x.fillStyle = t ? '#b5200f' : '#1f56a0';
        for (let i = 0; i < b.n; i++) if (b.team[i] === t && b.act[i] < 10) x.fillRect((b.px[i] + H) * k - s / 2, (b.py[i] + H) * k - s / 2, s, s);
      }
      for (const q of b.groups)
        if (q.alive > 0 && q.p && q.team !== 0) {
          const [a, e] = P(q.p);
          x.strokeStyle = '#3a120a';
          x.lineWidth = 1.5;
          x.beginPath();
          x.moveTo(a, e);
          x.lineTo(a, e - 12);
          x.stroke();
          x.fillStyle = '#c32a16';
          x.beginPath();
          x.moveTo(a, e - 12);
          x.lineTo(a + 9, e - 9);
          x.lineTo(a, e - 6);
          x.fill();
        }
    } else if (this.g.army)
      for (const a of this.g.army.from) {
        const s = Math.sin(a),
          q = Math.cos(a),
          r = c * (this.round ? 0.84 : 0.92),
          X = c + s * r,
          Y = c + q * r;
        x.fillStyle = '#c32a16';
        x.strokeStyle = '#3a120a';
        x.lineWidth = 1.5;
        x.beginPath();
        x.moveTo(X - s * 16, Y - q * 16);
        x.lineTo(X + q * 8, Y - s * 8);
        x.lineTo(X + s * 3, Y + q * 3);
        x.lineTo(X - q * 8, Y + s * 8);
        x.closePath();
        x.fill();
        x.stroke();
      }
    this.view(P, H - 1);
    if (this.round) this.rim();
  }
  // the part of the land you see
  view(P, E) {
    const x = this.x;
    const v = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ].map(([a, e]) => this.g.stage.ground_at({ x: a * innerWidth, y: e * innerHeight }));
    if (v[2] && v[3]) {
      const cam = this.g.stage.cam,
        far = (i) => {
          const n = v[3 - i] ?? v[2];
          const q = cam.focus,
            u = { x: q.x * 2 - n.x, y: q.y * 2 - n.y };
          return u;
        };
      const pts = [v[0] ?? far(1), v[1] ?? far(0), v[2], v[3]].map((p) => ({ x: Math.max(-E, Math.min(E, p.x)), y: Math.max(-E, Math.min(E, p.y)) }));
      x.strokeStyle = 'rgba(255,246,214,.85)';
      x.lineWidth = 1.5;
      x.beginPath();
      pts.forEach((p, i) => (i ? x.lineTo(...P(p)) : x.moveTo(...P(p))));
      x.closePath();
      x.stroke();
    }
  }
  rim() {
    const x = this.x,
      S = this.size,
      c = S / 2;
    {
      const g = x.createRadialGradient(c, c, c * 0.72, c, c, c);
      g.addColorStop(0, 'rgba(40,20,5,0)');
      g.addColorStop(1, 'rgba(40,20,5,.55)');
      x.fillStyle = g;
      x.fillRect(0, 0, S, S);
    }
  }
}
