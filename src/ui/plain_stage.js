// A stand-in for src/view/stage.js: the land from straight above, flat shapes, a working camera and picking. Used while the real one is missing, or with ?plain=1.
import { World, G } from '../sim/world.js';
const COL = {
  [G.GRASS]: '#8b8f4e',
  [G.DIRT]: '#a58757',
  [G.ROCK]: '#8a8073',
  [G.RIVER]: '#5a8290',
  [G.MARSH]: '#56632f',
  [G.MOAT]: '#3f6d83',
  [G.FILLED]: '#8a6f48',
  [G.ROAD]: '#c4a873',
  [G.BRIDGE]: '#9a7446',
};
export class PlainStage {
  constructor(c) {
    this.c = c;
    this.x = c.getContext('2d');
    const cam = (this.cam = {
      focus: { x: 0, y: 0 },
      dist: 46,
      yaw: 0,
      edge: false,
      idle: false,
      jump: (p, d) => {
        cam.focus = { x: p.x, y: p.y };
        if (d) cam.dist = d;
      },
    });
    let d = null;
    c.addEventListener('pointerdown', (e) => (d = { x: e.clientX, y: e.clientY }));
    addEventListener('pointerup', () => (d = null));
    c.addEventListener('pointermove', (e) => {
      if (!d) return;
      const k = this.k();
      cam.focus.x -= (e.clientX - d.x) / k;
      cam.focus.y -= (e.clientY - d.y) / k;
      d = { x: e.clientX, y: e.clientY };
    });
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        cam.dist = Math.max(10, Math.min(130, cam.dist * Math.exp(e.deltaY * 0.002)));
      },
      { passive: false },
    );
    this.resize();
  }
  resize() {
    this.q = Math.min(2, devicePixelRatio);
    this.c.width = innerWidth * this.q;
    this.c.height = innerHeight * this.q;
  }
  k() {
    return innerHeight / this.cam.dist;
  }
  set_sharp() {}
  show_world(w) {
    this.w = w;
    this.gr = -1;
  }
  update_world() {}
  set_ghost(pv, ok) {
    this.gh = pv;
    this.ok = ok;
  }
  clear_ghost() {
    this.gh = null;
  }
  select(id) {
    this.sel = id;
  }
  start_battle() {}
  end_battle() {
    this.b = null;
  }
  draw_battle(b, m) {
    this.b = b;
    this.m = m;
  }
  set_light(n) {
    this.li = n;
  }
  ground_at(s) {
    const k = this.k();
    return { x: this.cam.focus.x + (s.x - innerWidth / 2) / k, y: this.cam.focus.y + (s.y - innerHeight / 2) / k };
  }
  screen_of(p) {
    const k = this.k();
    return { x: innerWidth / 2 + (p.x - this.cam.focus.x) * k, y: innerHeight / 2 + (p.y - this.cam.focus.y) * k };
  }
  piece_at(s) {
    return this.w.pick(this.ground_at(s), 0.8);
  }
  draw_campaign(c) {
    this.camp = c;
  }
  show_campaign(c) {
    this.camp = c;
    this.show_world(c.land);
  }
  frame() {
    const w = this.w,
      x = this.x;
    if (!w) return;
    const N = w.N,
      H = N / 2;
    if (this.gr !== w.ground_rev) {
      this.gr = w.ground_rev;
      const l = (this.land ??= document.createElement('canvas'));
      l.width = l.height = N;
      const g = l.getContext('2d');
      for (let t = 0; t < N * N; t++) {
        g.fillStyle = COL[w.ground[t]];
        g.fillRect(t % N, (t / N) | 0, 1, 1);
      }
    }
    const k = this.k(),
      o = this.screen_of({ x: 0, y: 0 });
    x.setTransform(this.q, 0, 0, this.q, 0, 0);
    x.fillStyle = '#6d7040';
    x.fillRect(0, 0, innerWidth, innerHeight);
    x.imageSmoothingEnabled = false;
    x.drawImage(this.land, o.x - H * k, o.y - H * k, N * k, N * k);
    const box = (p, c) => {
      const s = this.screen_of(p.p);
      x.save();
      x.translate(s.x, s.y);
      x.rotate(-p.angle);
      x.fillStyle = c;
      if (p.kind === 'tower') {
        x.beginPath();
        x.arc(0, 0, (p.w * k) / 2, 0, 7);
        x.fill();
      } else x.fillRect((-p.w * k) / 2, (-p.d * k) / 2, p.w * k, p.d * k);
      x.strokeStyle = 'rgba(40,20,5,.6)';
      if (p.kind !== 'tower') x.strokeRect((-p.w * k) / 2, (-p.d * k) / 2, p.w * k, p.d * k);
      x.restore();
    };
    for (const p of w.pieces.values())
      box(p, p.dead ? '#5b4a38' : p.id === this.sel ? '#ffe49a' : p.kind === 'tower' ? '#d8bd8c' : p.mat === 'wood' ? '#7a5535' : '#c4a878');
    if (this.gh) for (const p of this.gh.pieces) box(p, this.ok ? 'rgba(150,230,130,.6)' : 'rgba(230,70,40,.6)');
    const b = this.b,
      O = b?.off ?? { x: 0, y: 0 };
    if (this.camp && this.camp.land === w)
      for (const a of this.camp.armies.values())
        if (!a.fight) {
          const s = this.screen_of(a.p);
          x.fillStyle = a.owner === 'you' ? '#1f56a0' : '#b5200f';
          x.beginPath();
          x.arc(s.x, s.y, 9, 0, 7);
          x.fill();
        }
    if (b)
      for (let i = 0; i < b.n; i++)
        if (b.act[i] < 11) {
          const s = this.screen_of({ x: O.x + b.qx[i] + (b.px[i] - b.qx[i]) * this.m, y: O.y + b.qy[i] + (b.py[i] - b.qy[i]) * this.m });
          x.fillStyle = b.act[i] === 10 ? '#554' : b.team[i] ? '#b5200f' : '#1f56a0';
          x.fillRect(s.x - k * 0.2, s.y - k * 0.2, k * 0.4, k * 0.4);
        }
    if (this.li === 'night') {
      x.fillStyle = 'rgba(8,12,40,.55)';
      x.fillRect(0, 0, innerWidth, innerHeight);
    }
  }
}
