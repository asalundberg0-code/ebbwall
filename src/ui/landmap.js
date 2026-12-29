// The big map of the land (M): an old map on the table. Two sheets are kept (the ground, and signs with names); armies, fights, carts and danger are drawn over them a few times a second.
// Wheel = closer, drag = move, click = go there, right click = the chosen army marches there. Beside it: who that is, how strong as far as known, how long the march takes.
import { n_many, about_min } from '../sim/leaf.js';
import { ME, total } from '../app/campaign_game.js';
import { saveSettings } from '../app/session.js';
import { Defs, cap } from './opt.js';
import { h, btn, ic, fill, rule } from './dom.js';
import { days } from './city.js';
import { feel } from './lords.js';
import { guess, doing } from './war.js';
import { forecast, asks } from '../sim/war.js';
import { Scryer, scry_args, odds_ask, told, say_chance, say_word } from '../sim/scry.js';
import { route, march_time, real, heading, faces, in_view, strength, gives, threats, left_of } from '../sim/mapfacts.js';
import { PASSES, ridge } from '../sim/marches.js';
import { oldMap } from './oldmap.js';
import { place_names, over } from './labels.js';
import { joined } from '../sim/realm.js';
import { sign, flag, token, cart, swords, realms, roads, colOf, goodPic, onReady, INK, FREE } from './mapsigns.js';
import { seat_id } from '../sim/seat.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  SERIF = 'Palatino,Georgia,serif',
  LOOK = 3;
export const VIEWS = [
  ['places', 'Places', 'flag'],
  ['armies', 'Armies', 'swords'],
  ['goods', 'Food and goods', 'food'],
  ['moods', 'Moods', 'heart'],
];
const MOOD = [
  ['#4f7a35', 'Friendly'],
  ['#b99536', 'Cool'],
  ['#c2662a', 'Unfriendly'],
  ['#8f2016', 'War or hate'],
];
const moodCol = (l) => (!l ? null : !l.alive ? '#8a8073' : MOOD[l.at_war ? 3 : l.feel >= 25 ? 0 : l.feel >= -10 ? 1 : l.feel >= -40 ? 2 : 3][0]);
const CSS = `
.mapboard { display:flex; gap:12px; padding:13px; } .bigmap .mapboard canvas { width:auto; height:auto; border-radius:4px; cursor:pointer; touch-action:none; box-shadow:0 0 0 2px rgba(20,9,2,.8), inset 0 0 20px rgba(60,30,5,.6); } .bigmap .mapboard canvas.drag { cursor:grabbing; }
.mapside { display:flex; flex-direction:column; gap:7px; padding:12px 14px 12px; min-height:0; } .mapside h2 { font-size:22px; line-height:1.1; } .mapside .pair { display:grid; grid-template-columns:1fr 1fr; gap:5px; } .mapside .pair .k { padding:3px 6px 4px; gap:6px; } .mapside .now { flex:1; min-height:0; overflow:hidden; display:flex; flex-direction:column; gap:6px; } .mapside .k.line2 { justify-content:flex-start; width:100%; min-width:0; white-space:normal; text-align:left; line-height:1.15; } .mapside .three .k { padding-left:8px; padding-right:8px; gap:5px; } .mapside .guess > .row:first-child { flex-wrap:wrap; gap:0 8px; } .mapside .guess > .row:first-child > b { flex:1 0 100%; } .mapside .k.line2.call { white-space:normal; text-align:left; line-height:1.15; padding:4px 10px 5px; } .mapside .k.line2 .r { white-space:nowrap; margin-left:auto; font-weight:400; }
.mapside .key { display:grid; grid-template-columns:auto 1fr auto 1fr; gap:3px 7px; align-items:center; font-size:15px; } .mapside .key i { width:15px; height:15px; border-radius:3px; border:1px solid #3a2413; } .mapside .key b { justify-self:end; } .mapside .key.long { grid-template-columns:auto 1fr auto; } .mapside .s15 { font-size:15px; line-height:1.25; }
.bigmap .ping { z-index:3; }`;
let styled = false;
const style = () => {
  if (!styled) {
    styled = true;
    document.head.append(h('style', {}, CSS));
  }
};

let paper = null;
function paperOf(g) {
  if (!paper) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d'),
      d = x.createImageData(256, 256);
    let s = 9;
    for (let i = 0; i < 65536; i++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      const v = ((s >>> 16) & 255) / 255 - 0.5;
      d.data[i * 4] = 235 + v * 9;
      d.data[i * 4 + 1] = 219 + v * 10;
      d.data[i * 4 + 2] = 180 + v * 12;
      d.data[i * 4 + 3] = 255;
    }
    x.putImageData(d, 0, 0);
    x.globalAlpha = 0.06;
    x.fillStyle = '#7a4a14';
    for (let i = 0; i < 60; i++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      const a = (s >>> 8) & 255;
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      x.beginPath();
      x.ellipse(a, (s >>> 8) & 255, 3 + ((s >>> 18) & 15), 2 + ((s >>> 20) & 7), s & 7, 0, 7);
      x.fill();
    }
    paper = c;
  }
  return g.createPattern(paper, 'repeat');
}

export class WideMap {
  constructor(ui) {
    style();
    this.ui = ui;
    this.g = ui.game;
    this.k = ui.game.camp;
    this.c = this.k.c;
    this.view = VIEWS.some((v) => v[0] === ui.game.settings.mapview) ? ui.game.settings.mapview : 'places';
    this.cv = h('canvas', { 'data-n': 'map' });
    this.x = this.cv.getContext('2d');
    this.under = document.createElement('canvas');
    this.names = document.createElement('canvas');
    this.dark = document.createElement('canvas');
    this.dark.width = this.dark.height = 256;
    this.now = h('div.now');
    this.head = h('div.col', { style: 'gap:7px' });
    this.list = h('div.col', { style: 'gap:4px' });
    this.side = h('div.mapside.sheet', {}, this.head, rule(), this.now, this.list);
    this.el = h(
      'div.bigmap',
      {
        'data-n': 'bigmap',
        onpointerdown: (e) => {
          if (e.target === this.el) ui.closeBig();
        },
        oncontextmenu: (e) => e.preventDefault(),
      },
      h('div.board.nails.mapboard', {}, this.cv, this.side),
    );
    this.hit = null;
    this.pin = null;
    this.was = new Map();
    this.boxes = [];
    this.z = 1;
    this.at = { x: 0, y: 0 };
    this.mouse = null;
    this.ptr = null;
    this.t = 0;
    this.sideT = 0;
    this.more = 0;
    this.listen();
  }
  // ----- opening -----
  open() {
    this.size();
    this.pin = null;
    this.hit = null;
    this.mouse = null;
    this.dirty = true;
    this.sideKey = this.listKey = '';
    this.drawHead();
    onReady(() => {
      this.nameKey = '';
      this.dirty = true;
    });
    this.g.stage.cam.on = false;
    this.frame(true);
  }
  shut() {
    this.el.remove();
    // three canvases as large as the window: given back until the map is opened again
    for (const c of [this.cv, this.under, this.names]) c.width = c.height = 0;
    this.W = 0;
    this.g.stage.cam.on = true;
    this.g.stage.cam.keys.clear();
  }
  size() {
    const q = Math.min(2, devicePixelRatio || 1),
      side = innerWidth < 1360 ? 292 : innerWidth < 1700 ? 312 : 340,
      H = innerHeight - 24 - 31,
      W = Math.min(innerWidth - 24 - 31 - 12 - side, Math.round(H * 1.24));
    if (this.W === W && this.H === H && this.q === q) return;
    Object.assign(this, { W, H, q });
    this.side.style.width = side + 'px';
    this.side.style.height = H + 'px';
    for (const c of [this.cv, this.under, this.names]) {
      c.width = W * q;
      c.height = H * q;
    }
    this.cv.style.width = W + 'px';
    this.cv.style.height = H + 'px';
    this.s0 = Math.min(W, H) / (this.c.land.N + 18);
    this.groundKey = this.nameKey = '';
    this.clampAt();
  }
  get s() {
    return this.s0 * this.z;
  }
  X(p) {
    return this.W / 2 + (p.x - this.at.x) * this.s;
  }
  Y(p) {
    return this.H / 2 + (p.y - this.at.y) * this.s;
  }
  tile(m) {
    const e = this.c.land.N / 2 - 1,
      p = { x: (m.x - this.W / 2) / this.s + this.at.x, y: (m.y - this.H / 2) / this.s + this.at.y };
    return Math.abs(p.x) > e || Math.abs(p.y) > e ? null : p;
  }
  clampAt() {
    const N = this.c.land.N / 2 + 9,
      a = Math.max(0, N - this.W / 2 / this.s),
      b = Math.max(0, N - this.H / 2 / this.s);
    this.at.x = clamp(this.at.x, -a, a);
    this.at.y = clamp(this.at.y, -b, b);
    this.groundKey = '';
    this.nameKey = '';
    this.dirty = true;
  }
  zoom(k, m) {
    const z = clamp(this.z * k, 1, 5);
    if (z === this.z) return;
    if (m) {
      const u = (m.x - this.W / 2) / this.s,
        v = (m.y - this.H / 2) / this.s,
        s2 = this.s0 * z;
      this.at.x += u - (m.x - this.W / 2) / s2;
      this.at.y += v - (m.y - this.H / 2) / s2;
    }
    this.z = z;
    this.clampAt();
    this.zb && ((this.zb[1].disabled = this.zb[2].disabled = z <= 1), (this.zb[0].disabled = z >= 5));
  }
  choose(v) {
    this.view = v;
    this.g.settings.mapview = v;
    saveSettings(this.g.saves.store, this.g.settings);
    this.groundKey = this.nameKey = this.sideKey = '';
    this.dirty = true;
    this.pin = null;
    this.drawHead();
  }
  drawHead() {
    const z = (t, pic, tip, n, f) => btn(t, 'parch', { ic: pic, icSize: 14, cls: 'sm.sq', tip, n }, f);
    this.zb = [
      z('', 'plus', 'Closer (wheel)', 'map-in', () => this.zoom(1.5)),
      z('', 'minus', 'Farther (wheel)', 'map-out', () => this.zoom(1 / 1.5)),
      btn('All', 'parch', { cls: 'sm', tip: 'The whole land (0)', n: 'map-all' }, () => this.zoom(0.01)),
    ];
    fill(
      this.head,
      h(
        'div.row',
        { style: 'gap:5px' },
        h('h2.grow', {}, 'The land'),
        ...this.zb,
        btn('', 'parch', { ic: 'cross', icSize: 13, cls: 'sm.sq', tip: 'Close (M or Esc)', n: 'map-close' }, () => this.ui.closeBig()),
      ),
      h(
        'div.pair',
        {},
        ...VIEWS.map(([id, t, pic], i) =>
          btn(t, 'parch', { ic: pic, icSize: 16, cls: 'sm', picked: this.view === id, tip: `Key ${i + 1}`, n: 'view-' + id }, () => this.choose(id)),
        ),
      ),
    );
    this.zb[1].disabled = this.zb[2].disabled = this.z <= 1;
    this.zb[0].disabled = this.z >= 5;
  }

  // ----- mouse and keys -----
  listen() {
    const cv = this.cv,
      pos = (e) => {
        const r = cv.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
      };
    cv.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const u = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY;
        this.zoom(Math.exp(-clamp(u, -120, 120) * (e.ctrlKey ? 0.012 : 0.0035)), pos(e));
        this.point(pos(e));
      },
      { passive: false },
    );
    cv.addEventListener('pointerdown', (e) => {
      const m = pos(e);
      this.ptr = { m, a: { ...this.at }, far: 0, b: e.button };
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', (e) => {
      const m = pos(e),
        d = this.ptr;
      if (d && d.b === 0) {
        d.far = Math.max(d.far, Math.hypot(m.x - d.m.x, m.y - d.m.y));
        if (d.far >= 5) {
          if (this.z > 1) {
            cv.classList.add('drag');
            this.at.x = d.a.x - (m.x - d.m.x) / this.s;
            this.at.y = d.a.y - (m.y - d.m.y) / this.s;
            this.clampAt();
          }
          return;
        }
      }
      this.point(m);
    });
    const up = (e) => {
      const d = this.ptr;
      this.ptr = null;
      cv.classList.remove('drag');
      if (!d || e.type === 'pointercancel' || d.far >= 5) return;
      const m = pos(e);
      this.point(m);
      d.b === 2 ? this.order(m) : d.b === 0 && this.click(m);
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => {
      if (!this.ptr) {
        this.mouse = null;
        this.hit = null;
        this.dirty = true;
        this.sideKey = '';
      }
    });
  }
  // what lies under the mouse: an army, a place (its sign or its name), or the bare land
  under_(m) {
    for (const b of [...this.boxes].reverse())
      if (over([m.x, m.y, m.x, m.y], b.box)) return b.fight ? { fight: b.fight, p: b.p } : { army: b.army, p: b.p };
    let best = null,
      d = 17 * this.kk;
    for (const p of this.c.places.values()) {
      const e = Math.hypot(this.X(p.p) - m.x, this.Y(p.p) - m.y);
      if (e < d) {
        d = e;
        best = p;
      }
    }
    if (!best) for (const [id, L] of this.was) if (over([m.x, m.y, m.x, m.y], [L.x, L.y, L.x + L.w, L.y + L.h])) best = this.c.places.get(id);
    if (best) return { place: best.id, p: best.p };
    const p = this.tile(m);
    return p ? { p } : null;
  }
  point(m) {
    const H = this.under_(m),
      key = (o) => (o ? (o.place ?? (o.army ? 'a' + o.army : o.fight ? 'f' + o.fight : `${Math.round(o.p.x / 3)},${Math.round(o.p.y / 3)}`)) : '');
    this.mouse = m;
    if (key(H) === key(this.hit)) return;
    this.hit = H;
    this.dirty = true;
    this.sideKey = '';
    this.cv.style.cursor = H ? 'pointer' : 'default';
  }
  click(m) {
    const H = this.hit;
    if (!H) return;
    const a = H.army && this.c.armies.get(H.army);
    this.g.sound.play('click', 0.4);
    if (a?.owner === ME) {
      this.pin = null;
      this.k.pick(a.id === this.k.army ? 0 : a.id);
      this.dirty = true;
      this.sideKey = this.listKey = '';
      return;
    }
    this.k.fly(H.p, H.place ? 46 : H.army || H.fight ? 40 : 60);
    if (H.place) this.ui.hud.showPlace(H.place);
  }
  // the same order as a right click on the land
  order(m) {
    const H = this.hit,
      a = this.k.armyNow();
    if (!H) return;
    if (!a) {
      this.ui.say('Choose an army first: click it, or press Tab.');
      return;
    }
    if (H.army === a.id) return;
    this.k.send(H.fight ? H.p : (this.tile(m) ?? H.p), { army: H.army, place: H.place }, () => {
      this.pin = { ...H, who: a.id };
      this.hit = null;
      this.sideKey = this.listKey = '';
      this.dirty = true;
    });
  }
  key(e, k) {
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    const d = /^Digit[0-9]$/.test(e.code) ? +e.code[5] : -1;
    if (d > 0) {
      if (VIEWS[d - 1]) this.choose(VIEWS[d - 1][0]);
      return true;
    }
    if (d === 0) {
      this.zoom(0.01);
      return true;
    }
    return false;
  }
  ping(p, red) {
    const r = this.cv.getBoundingClientRect(),
      e = h('div.ping' + (red ? '.bad' : ''), { style: `left:${(r.left + this.X(p)) | 0}px;top:${(r.top + this.Y(p)) | 0}px` });
    this.el.append(e);
    setTimeout(() => e.remove(), 650);
  }
  picked() {
    this.dirty = true;
    this.sideKey = this.listKey = '';
    const a = this.k.armyNow();
    if (a && this.z > 1) {
      this.at = { ...a.p };
      this.clampAt();
    }
  }

  // ----- every picture -----
  frame(now_ = false) {
    const n = performance.now(),
      cam = this.g.stage.cam;
    cam.on = false;
    this.size();
    if (this.z > 1 && !this.ui.menu) {
      const K = cam.keys,
        has = (...k) => k.some((c) => K.has(c)),
        x = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'),
        y = has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp'),
        dt = Math.min(0.05, (n - (this.last || n)) / 1000);
      if (x || y) {
        this.at.x += (x * dt * 620) / this.s;
        this.at.y += (y * dt * 620) / this.s;
        this.clampAt();
      }
    }
    this.last = n;
    if (this.look && !this.look.s.done && !this.c.making && !this.c.fights.some((f) => f.battle)) {
      this.look.s.step(LOOK);
      if (n > (this.lookT || 0)) {
        this.lookT = n + 500;
        this.sideKey = '';
      }
    }
    if (this.dirty || n > this.t || now_) {
      this.t = n + (this.c.fights.length ? 110 : 200);
      this.dirty = false;
      this.draw(n);
    }
    if (!this.sideKey || n > this.sideT || now_) {
      this.sideT = n + 500;
      this.drawSide();
      this.drawList();
    }
  }
  M() {
    const M = oldMap(this.c.land);
    while (!M.done) M.work(400);
    return M;
  }
  col(o) {
    if (this.view !== 'moods' || !o || o === ME) return o ? colOf(this.c, o) : null;
    return moodCol(this.c.lords.get(o));
  }
  draw(n) {
    const { c, x, q, W, H } = this,
      M = this.M();
    this.kk = clamp(this.s / 1.5, 0.92, 1.5) * (this.H > 900 ? 1.12 : 1);
    const gk = `${this.view}|${M.key}|${this.view === 'moods' ? [...c.lords.values()].map((l) => moodCol(l)) : ''}|${this.z > 2.2 ? c.land.rev : 0}`;
    M.owned(c);
    const key = gk + M.key;
    if (key !== this.groundKey || !this.groundKey) {
      this.groundKey = key;
      this.ground(M);
    }
    const near = [];
    for (const a of c.armies.values()) if (in_view(a)) near.push(Math.round(a.p.x / 14) + ',' + Math.round(a.p.y / 14));
    const nk = [this.view, near, ...[...c.places.values()].map((p) => this.second(p) + p.owner), this.view === 'moods' ? gk : ''].join('|');
    if (nk !== this.nameKey) {
      this.nameKey = nk;
      this.lay(M);
    }
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.drawImage(this.under, 0, 0);
    x.setTransform(q, 0, 0, q, 0, 0);
    this.sight(n);
    this.eye();
    this.ways(n);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.drawImage(this.names, 0, 0);
    x.setTransform(q, 0, 0, q, 0, 0);
    this.alive(n);
    this.ms = performance.now() - n;
  }

  // the sheet below: paper, owners, the drawing, roads
  ground(M) {
    const { c, q, W, H, s } = this,
      g = this.under.getContext('2d'),
      N = c.land.N,
      x0 = W / 2 - (this.at.x + N / 2) * s,
      y0 = H / 2 - (this.at.y + N / 2) * s,
      S = N * s;
    g.setTransform(q, 0, 0, q, 0, 0);
    g.globalAlpha = 1;
    g.fillStyle = paperOf(g);
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(120,78,30,.2)';
    g.fillRect(0, 0, W, H);
    g.save();
    g.beginPath();
    g.rect(x0, y0, S, S);
    g.clip();
    g.fillStyle = paperOf(g);
    g.fillRect(x0, y0, S, S);
    g.translate(x0, y0);
    g.scale(s, s);
    realms(g, M, c, (o) => this.col(o), 1 / s);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'medium';
    g.drawImage(s * q <= 1.75 ? M.small : M.sheet, 0, 0, N, N);
    roads(g, M, 1 / s, clamp(s / 2, 1, 1.7));
    for (const b of c.land.bridges) {
      g.save();
      g.translate(b.p.x + N / 2, b.p.y + N / 2);
      g.strokeStyle = '#4a2a10';
      g.lineWidth = 1.3 / s;
      const l = Math.max(3.4, 5 / s),
        w = Math.max(1.4, 3 / s);
      g.beginPath();
      for (const e of [-1, 1]) {
        g.moveTo(-l - w * 0.5, e * w * 1.5);
        g.lineTo(-l, e * w);
        g.lineTo(l, e * w);
        g.lineTo(l + w * 0.5, e * w * 1.5);
      }
      g.stroke();
      g.restore();
    }
    if (this.z > 2.2) this.walls(g, N / 2);
    g.restore();
    // frame: a measured edge
    g.lineWidth = 1.6;
    g.strokeStyle = INK;
    g.strokeRect(x0 - 1, y0 - 1, S + 2, S + 2);
    g.lineWidth = 1;
    g.strokeRect(x0 - 7, y0 - 7, S + 14, S + 14);
    g.fillStyle = 'rgba(58,36,19,.75)';
    const st = S / 31;
    for (let i = 0; i < 31; i += 2) {
      g.fillRect(x0 + i * st, y0 - 6, st, 4);
      g.fillRect(x0 + i * st, y0 + S + 2, st, 4);
      g.fillRect(x0 - 6, y0 + i * st, 4, st);
      g.fillRect(x0 + S + 2, y0 + i * st, 4, st);
    }
    if (x0 > 84) this.margin(g, x0);
    const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.hypot(W, H) * 0.56);
    v.addColorStop(0, 'rgba(90,50,12,0)');
    v.addColorStop(1, 'rgba(72,38,8,.42)');
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
  }
  walls(g, o) {
    const p = new Path2D(),
      t = new Path2D(),
      r = new Path2D(),
      b = new Path2D();
    for (const w of this.c.land.pieces.values()) {
      if (w.dead) continue;
      if (w.kind === 'wall' || w.kind === 'gate') {
        p.moveTo(w.a.x + o, w.a.y + o);
        p.lineTo(w.b.x + o, w.b.y + o);
      } else if (w.kind === 'tower') t.rect(w.p.x + o - 1.3, w.p.y + o - 1.3, 2.6, 2.6);
      else if (w.kind === 'house') {
        const x = w.p.x + o,
          y = w.p.y + o;
        r.moveTo(x - 1.5, y);
        r.lineTo(x - 1, y - 1.3);
        r.lineTo(x + 1, y - 1.3);
        r.lineTo(x + 1.5, y);
        r.closePath();
        b.rect(x - 1.1, y, 2.2, 1.1);
      }
    }
    g.strokeStyle = INK;
    g.lineWidth = 0.22;
    g.fillStyle = '#f3e6c6';
    g.fill(b);
    g.stroke(b);
    g.fillStyle = '#b5713c';
    g.fill(r);
    g.stroke(r);
    g.lineWidth = 1.5;
    g.stroke(p);
    g.fillStyle = INK;
    g.fill(t);
    g.strokeStyle = '#f3e6c6';
    g.lineWidth = 0.7;
    g.stroke(p);
  }
  // beside the land: a wind rose, and how far soldiers walk
  margin(g, w) {
    const x = (w - 7) / 2,
      y = this.H - 62 - x * 0.2,
      r = Math.min(46, x - 14);
    g.save();
    g.translate(x, y - 60);
    g.strokeStyle = INK;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(0, 0, r * 0.62, 0, 7);
    g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4,
        l = i % 2 ? r * 0.6 : r;
      for (const s of [-1, 1]) {
        g.fillStyle = s > 0 ? INK : '#ead9ae';
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.sin(a + s * 0.32) * l * 0.3, -Math.cos(a + s * 0.32) * l * 0.3);
        g.lineTo(Math.sin(a) * l, -Math.cos(a) * l);
        g.closePath();
        g.fill();
        g.stroke();
      }
    }
    g.fillStyle = INK;
    g.textAlign = 'center';
    g.font = `700 16px ${SERIF}`;
    g.fillText('N', 0, -r - 5);
    g.restore();
    const V = this.pace();
    if (!V) return;
    let t = 0,
      l = 0;
    for (const d of [15, 30, 60, 120, 240]) {
      const L = V * d * this.s;
      if (L < w - 26) {
        t = d;
        l = L;
      }
    }
    if (!l) return;
    const a = x - l / 2,
      b = this.H - 32;
    g.fillStyle = INK;
    g.fillRect(a, b, l / 2, 4);
    g.strokeStyle = INK;
    g.strokeRect(a, b, l, 4);
    g.textAlign = 'center';
    g.font = `italic 14px ${SERIF}`;
    g.fillText(t < 60 ? `${t} seconds` : n_many(t / 60, 'minute'), x, b + 19);
    g.fillText('on a road', x, b - 8);
  }
  pace() {
    try {
      const c = this.c,
        r = c.land.roads[0].pts,
        p = r[r.length >> 1];
      return c.speed_of({ units: { spear: 1 }, engines: {}, p, owner: ME });
    } catch {
      return 0;
    }
  }

  // the sheet above: signs and names. Names never lie on each other
  second(p) {
    const c = this.c;
    if (this.view === 'armies') return p.kind === 'site' || (p.kind === 'ruin' && !total(p.garrison)) ? '' : strength(c, p).words;
    if (this.view === 'goods') {
      if (p.owner !== ME || p.kind === 'site') return gives(p);
      if (!joined(c, p)) return `cut off, food ${days(p.food_days < 30 ? p.food_days : Infinity)}`;
      const g = ['food', 'wood', 'stone', 'iron', 'gold']
        .filter((g) => (p.flow?.[g] || 0) >= 1)
        .sort((a, b) => p.flow[b] - p.flow[a])
        .slice(0, 2);
      return g.map((x) => `+${Math.round(p.flow[x])} ${x}`).join(', ');
    }
    if (this.view === 'moods') {
      const l = c.lords.get(p.owner);
      return p.kind === 'castle' && l ? (l.at_war ? 'at war with you' : feel(Math.round(l.feel)).toLowerCase()) : '';
    }
    return '';
  }
  font(p, two) {
    const b = this.H > 900 ? 1 : 0;
    return two
      ? `italic ${14 + b}px ${SERIF}`
      : p.kind === 'home'
        ? `700 ${18 + b * 2}px ${SERIF}`
        : p.kind === 'castle'
          ? `700 ${17 + b * 2}px ${SERIF}`
          : p.kind === 'village'
            ? `600 ${15 + b}px ${SERIF}`
            : `italic ${14 + b}px ${SERIF}`;
  }
  lay(M) {
    const { c, q, W, H } = this,
      g = this.names.getContext('2d'),
      k = this.kk,
      N2 = c.land.N / 2;
    g.setTransform(q, 0, 0, q, 0, 0);
    g.clearRect(0, 0, W, H);
    const L = [],
      rank = { home: 0, castle: 1, village: 3, ruin: 4, site: 5 };
    g.lineJoin = 'round';
    for (const p of c.places.values()) {
      const x = this.X(p.p),
        y = this.Y(p.p);
      if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
      g.font = this.font(p);
      const w = g.measureText(p.name).width + 6,
        two = this.second(p);
      g.font = this.font(p, 1);
      const w2 = two ? g.measureText(two).width + 6 : 0,
        h1 = p.kind === 'castle' || p.kind === 'home' ? 19 : 17,
        big = p.kind === 'castle' || p.kind === 'home';
      L.push({
        id: p.id,
        x,
        y,
        r: (p.kind === 'site' ? 12 : big ? 15 : 11) * k,
        up: big ? (p.owner ? 33 : 21) * k : this.view === 'goods' && p.kind === 'village' ? 24 * k : undefined,
        rank: (rank[p.kind] ?? 5) - (p.owner === ME ? 1.5 : 0),
        forms: two
          ? [
              [Math.max(w, w2), h1 + 15],
              [w, h1],
            ]
          : [[w, h1]],
        p,
        two,
      });
    }
    // the two passes over the mountains are places everybody asks for
    PASSES.forEach((y, i) => {
      const P = { x: ridge(y), y },
        x = this.X(P),
        Y = this.Y(P);
      if (x < 0 || Y < 0 || x > W || Y > H) return;
      g.font = `italic 14px ${SERIF}`;
      L.push({ id: 'pass' + i, x, y: Y, r: 8 * k, rank: 4.5, forms: [[g.measureText('pass').width + 6, 16]], pass: true });
    });
    const soft = [];
    for (const a of c.armies.values())
      if (in_view(a)) {
        const x = this.X(a.p),
          y = this.Y(a.p);
        soft.push([x - 20, y - 14, x + 20, y + 14]);
      }
    const s = this.s,
      at = this.at,
      T = (v, w, o) => (v - w / 2) / s + o + N2,
      out = place_names(L, {
        box: [3, 3, W - 3, H - 3],
        road: (a, b, d, e) => M.on_road(T(a, W, at.x), T(b, H, at.y), T(d, W, at.x), T(e, H, at.y)),
        soft,
        was: this.was,
      });
    this.was = out;
    this.lost = L.filter((q) => !out.has(q.id)).map((q) => q.id);
    for (const o of L.sort((a, b) => a.y - b.y)) {
      if (o.pass) {
        g.strokeStyle = INK;
        g.lineWidth = 2;
        for (const e of [-1, 1]) {
          g.beginPath();
          g.arc(o.x, o.y + e * 11 * k, 7 * k, e < 0 ? 0.35 : Math.PI + 0.35, e < 0 ? Math.PI - 0.35 : -0.35);
          g.stroke();
        }
        continue;
      }
      const p = o.p,
        col = this.col(p.owner) ?? FREE,
        big = p.kind === 'castle' || p.kind === 'home';
      sign(g, c, p, o.x, o.y, k, col);
      if (big && p.owner) flag(g, c, p.owner, o.x + (p.kind === 'home' ? 0 : 0), o.y - 11 * k, (p.kind === 'home' ? 26 : 22) * k);
      if (this.view === 'goods' && p.kind === 'village') {
        const i = goodPic(gives(p));
        if (i) {
          g.fillStyle = '#f6ebcb';
          g.strokeStyle = INK;
          g.lineWidth = 1;
          g.beginPath();
          g.arc(o.x, o.y - 15 * k, 9 * k, 0, 7);
          g.fill();
          g.stroke();
          g.drawImage(i, o.x - 6.5 * k, o.y - 21.5 * k, 13 * k, 13 * k);
        }
      }
    }
    for (const o of L) {
      const b = out.get(o.id);
      if (!b) continue;
      const p = o.p,
        cx = b.x + b.w / 2;
      if (b.away) {
        g.strokeStyle = 'rgba(58,36,19,.8)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(clamp(o.x, b.x + 4, b.x + b.w - 4), b.y > o.y ? b.y + 1 : b.y + b.h - 2);
        g.lineTo(o.x, b.y > o.y ? o.y + o.r : o.y - (o.up ?? o.r));
        g.stroke();
      }
      const say = (t, y, ink) => {
        g.strokeStyle = 'rgba(243,230,196,.92)';
        g.lineWidth = 4;
        g.strokeText(t, cx, y);
        g.fillStyle = ink;
        g.fillText(t, cx, y);
      };
      g.textAlign = 'center';
      if (o.pass) {
        g.font = `italic 14px ${SERIF}`;
        say('pass', b.y + 13, INK);
        continue;
      }
      const big = p.kind === 'castle' || p.kind === 'home';
      g.font = this.font(p);
      say(p.name, b.y + (big ? 15 : 13.5), p.owner === ME ? '#173f7a' : '#24150a');
      if (o.two && b.form === 0) {
        g.font = this.font(p, 1);
        say(
          o.two,
          b.y + (big ? 31 : 28.5),
          this.view === 'goods' && p.owner === ME && (p.hungry > 0.05 || (!joined(this.c, p) && p.food_days < 3)) ? '#8f2016' : '#4f3115',
        );
      }
    }
  }

  // where nobody of yours looks, the map is darker
  sight(n) {
    const c = this.c,
      g = this.dark.getContext('2d'),
      u = 256 / c.land.N,
      o = c.land.N / 2;
    if (n > (this.eyeT || 0)) {
      this.eyeT = n + 400;
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, 256, 256);
      g.fillStyle = 'rgba(66,46,30,1)';
      g.fillRect(0, 0, 256, 256);
      g.globalCompositeOperation = 'destination-out';
      for (const [p, r] of c.eyes()) {
        const a = (p.x + o) * u,
          b = (p.y + o) * u,
          R = r * u,
          d = g.createRadialGradient(a, b, R * 0.9, a, b, R * 1.06);
        d.addColorStop(0, '#000');
        d.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = d;
        g.fillRect(a - R * 1.1, b - R * 1.1, R * 2.2, R * 2.2);
      }
    }
    const x = this.x,
      S = c.land.N * this.s;
    x.globalAlpha = this.view === 'armies' ? 0.4 : 0.13;
    x.imageSmoothingEnabled = true;
    x.drawImage(this.dark, this.X({ x: -o, y: 0 }), this.Y({ x: 0, y: -o }), S, S);
    x.globalAlpha = 1;
  }

  // where your eye stands on the land
  eye() {
    const x = this.x,
      k = this.k;
    const f = k.focus(),
      X = this.X(f),
      Y = this.Y(f),
      r = clamp(this.g.stage.cam.dist * 0.42 * this.s, 9, 120);
    x.strokeStyle = 'rgba(255,250,228,.95)';
    x.lineWidth = 3.6;
    const cor = () => {
      x.beginPath();
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        x.moveTo(X + a * r, Y + b * r - b * r * 0.45);
        x.lineTo(X + a * r, Y + b * r);
        x.lineTo(X + a * r - a * r * 0.45, Y + b * r);
      }
      x.stroke();
    };
    cor();
    x.strokeStyle = '#2c4a78';
    x.lineWidth = 1.6;
    cor();
  }
  // ----- what moves -----
  line(pts, col, w, dash) {
    const x = this.x;
    x.lineJoin = x.lineCap = 'round';
    x.setLineDash(dash || []);
    x.strokeStyle = col;
    x.lineWidth = w;
    x.beginPath();
    pts.forEach((p, i) => (i ? x.lineTo(this.X(p), this.Y(p)) : x.moveTo(this.X(p), this.Y(p))));
    x.stroke();
    x.setLineDash([]);
  }
  ring(p, r, col, w = 3) {
    const x = this.x;
    x.strokeStyle = 'rgba(30,10,4,.7)';
    x.lineWidth = w + 2.4;
    x.beginPath();
    x.arc(this.X(p), this.Y(p), r, 0, 7);
    x.stroke();
    x.strokeStyle = col;
    x.lineWidth = w;
    x.stroke();
  }
  // under the names: rings of danger, roads of armies and bread
  ways(n) {
    const { c, k, x, kk } = this,
      beat = Math.sin(n / 230),
      sel = k.armyNow(),
      goods = this.view === 'goods';
    for (const p of c.places.values()) {
      const T = threats(c, p);
      if (T.length || (p.siege && p.owner === ME)) this.ring(p.p, (20 + beat * 2.5) * kk, '#e0391f');
      else if (goods && p.owner === ME && p.kind !== 'site' && (p.hungry > 0.05 || (!joined(c, p) && p.food_days <= 1)))
        this.ring(p.p, 20 * kk, '#e08a1f');
    }
    for (const t of c.carts.values()) {
      if (goods && t.path?.length) this.line([t.p, ...t.path], colOf(c, t.owner) + 'aa', 1.8, [2, 5]);
      cart(x, this.X(t.p), this.Y(t.p), t.owner === ME ? '#3f7fd6' : colOf(c, t.owner), goods ? 1.25 : 0.85);
    }
    for (const a of c.armies.values()) {
      if (a.owner !== ME || a.fight) continue;
      const L = a.line;
      if (L?.pts?.length > 3 && (L.cut || a === sel)) {
        const P = [];
        for (let i = 0; i < L.pts.length; i += 2) P.push({ x: L.pts[i], y: L.pts[i + 1] });
        this.line(P, L.cut ? '#d92b12' : 'rgba(176,116,20,.95)', 3, [1, 6]);
      }
      if (a.path?.length) {
        const P = [a.p, ...a.path];
        this.line(P, 'rgba(255,248,220,.9)', a === sel ? 5 : 4);
        this.line(P, '#2455a0', a === sel ? 2.6 : 1.8, [7, 5]);
      }
      if (a === sel && a.back) {
        const X = this.X(a.back),
          Y = this.Y(a.back);
        this.line([a.back, a.back], '#2455a0', 8);
        x.strokeStyle = '#fff6dc';
        x.lineWidth = 2;
        x.beginPath();
        x.moveTo(X - 3, Y - 3);
        x.lineTo(X + 3, Y + 3);
        x.moveTo(X + 3, Y - 3);
        x.lineTo(X - 3, Y + 3);
        x.stroke();
      }
    }
    if (this.way && sel) {
      this.line(this.way.pts, 'rgba(60,30,8,.8)', 5.4);
      this.line(this.way.pts, '#ffd766', 3, [8, 5]);
    }
    const H = this.hit;
    if (H?.place) this.ring(H.p, (H.place && c.places.get(H.place).kind === 'site' ? 16 : 21) * kk, '#ffe08a', 2.4);
    if (this.pin?.place) this.ring(this.pin.p, 23 * kk, '#ffd766', 3);
  }
  // over the names: companies and fights
  alive(n) {
    const { c, k, x, kk } = this,
      beat = Math.sin(n / 230),
      sel = k.armyNow();
    this.boxes = [];
    const L = [...c.armies.values()]
        .filter((a) => in_view(a) && !a.fight)
        .sort((a, b) => (a === sel) - (b === sel) || (a.owner === ME) - (b.owner === ME) || a.id - b.id),
      used = [];
    for (const a of L.reverse()) {
      let X = this.X(a.p),
        Y = this.Y(a.p);
      for (const p of c.places.values())
        if (p.kind !== 'site' && Math.hypot(this.X(p.p) - X, this.Y(p.p) - Y) < 16 * kk) {
          X = this.X(p.p) + 30 * kk;
          Y = this.Y(p.p) - 4 * kk;
          break;
        }
      const x0 = X;
      for (let i = 0; i < 8 && used.some((b) => over([X - 14, Y - 11, X + 14, Y + 11], b)); i++) {
        Y += 25;
        if (i === 3) {
          X = x0 - 38;
          Y -= 100;
        }
      }
      const f = faces(a),
        box = token(x, X, Y, {
          words: strength(c, a).short,
          col: colOf(c, a.owner),
          to: f ? Math.atan2(f.y - a.p.y, f.x - a.p.x) : null,
          chosen: a === sel,
          k: this.H > 900 ? 1.1 : 1,
        });
      if (Math.hypot(X - this.X(a.p), Y - this.Y(a.p)) > 16) {
        x.fillStyle = '#1d1007';
        x.beginPath();
        x.arc(this.X(a.p), this.Y(a.p), 2.5, 0, 7);
        x.fill();
      }
      used.push(box);
      this.boxes.push({ box, army: a.id, p: a.p });
      if (a.owner === ME && a.name) {
        x.font = `700 ${Math.round(14 * Math.max(1, kk))}px Palatino,Georgia,serif`;
        x.textAlign = 'center';
        x.lineJoin = 'round';
        x.strokeStyle = 'rgba(243,230,198,.92)';
        x.lineWidth = 4;
        x.strokeText(a.name, X, box[3] + 13 * Math.max(1, kk));
        x.fillStyle = '#3a2413';
        x.fillText(a.name, X, box[3] + 13 * Math.max(1, kk));
        used.push([X - 30, box[3], X + 30, box[3] + 16]);
      }
    }
    for (const f of c.fights) {
      const X = this.X(f.p),
        Y = this.Y(f.p),
        r = (15 + beat * 2) * kk,
        mine = f.owner?.includes(ME);
      if (!mine && !c.eyes().some(([p, r]) => far(p, f.p) < r)) continue;
      x.fillStyle = mine ? 'rgba(196,40,18,.9)' : 'rgba(120,70,40,.85)';
      x.strokeStyle = '#2a0d06';
      x.lineWidth = 2;
      x.beginPath();
      x.arc(X, Y, r, 0, 7);
      x.fill();
      x.stroke();
      swords(x, X, Y, kk * 0.85);
      this.boxes.push({ box: [X - r, Y - r, X + r, Y + r], fight: f.id, p: f.p });
    }
  }

  // ----- beside the map -----
  drawSide() {
    const c = this.c,
      H = this.hit && (this.hit.place || this.hit.army || this.hit.fight || !this.pin) ? this.hit : this.pin,
      a = this.k.armyNow(),
      key = JSON.stringify([H, a?.id, a && Math.round(a.p.x / 2), a && Math.round(a.p.y / 2), this.view, Math.floor(c.t / 4), this.look?.s.done]);
    if (key === this.sideKey) return;
    const first = !this.sideKey;
    this.sideKey = key;
    const wayWas = this.way;
    this.way = null;
    if (!H) {
      this.look = null;
      fill(this.now, ...this.legend());
      if (wayWas) this.dirty = true;
      return;
    }
    const pl = H.place && c.places.get(H.place),
      b = H.army && c.armies.get(H.army);
    if (H.army && (!b || !in_view(b))) {
      this.hit = this.hit === H ? null : this.hit;
      this.pin = this.pin === H ? null : this.pin;
      this.sideKey = '';
      return;
    }
    fill(
      this.now,
      ...(pl ? this.place(pl) : b ? this.army(b) : H.fight ? this.fight(H) : this.bare(H.p)),
      ...this.march(H, pl, b, a),
      ...(H === this.pin ? this.orders(pl, b, a) : this.offer(pl, b, a)),
    );
    this.dirty = true;
  }
  title(t, flagOf, sub) {
    const pic =
      flagOf == null
        ? null
        : h('i', { style: `width:15px;height:22px;border:1px solid #3a2413;border-radius:2px;flex:none;background:${colOf(this.c, flagOf)}` });
    return [h('div.row', { style: 'gap:8px' }, pic, h('h2.grow', {}, t)), h('div.it.s15', {}, sub)];
  }
  who(o) {
    return o === ME ? 'you' : o === 'robbers' ? 'robbers' : (this.c.lords.get(o)?.name ?? 'nobody');
  }
  mood(o) {
    const l = this.c.lords.get(o);
    if (!l) return null;
    const n = Math.round(l.feel);
    return h(
      'div.row',
      {},
      h('span.grow', {}, l.truce > this.c.t ? 'Truce with you' : l.at_war ? h('b', { style: 'color:var(--red)' }, 'At war with you') : feel(n)),
      h('b', {}, (n > 0 ? '+' : '') + n),
    );
  }
  force(t, units, engines) {
    const S = strength(this.c, t);
    return [
      h(
        'div.row',
        { 'data-tip': S.tip || undefined, 'data-n': 'map-strength' },
        ic('swords', 18),
        h('b', {}, cap(S.words)),
        S.sure ? null : h('span.it.s15', {}, '(a guess)'),
      ),
      S.sure && S.n ? this.ui.hud.men(units, engines) : null,
    ];
  }
  place(p) {
    const c = this.c,
      kind = { home: p.id === seat_id(c) ? 'Your home' : 'Castle', castle: 'Castle', village: 'Village', ruin: 'Ruin', site: 'Open ground' }[p.kind],
      g = gives(p),
      T = threats(c, p);
    return [
      ...this.title(
        p.name,
        p.owner,
        p.id === seat_id(c) && p.owner === ME
          ? 'Your home'
          : `${kind}, ${p.owner ? (p.owner === ME ? 'yours' : 'held by ' + this.who(p.owner)) : 'held by nobody'}.${g ? ` Gives ${g}.` : ''}`,
      ),
      p.siege ? h('b', { style: 'color:var(--red)' }, 'Surrounded.') : null,
      T.length
        ? h(
            'b',
            { style: 'color:var(--red)' },
            `Danger: ${T.length > 1 ? `${T.length} armies are` : cap(this.who(T[0].owner)) + (T[0].owner === 'robbers' ? ' are' : ' is')} coming close.`,
          )
        : null,
      ...(p.kind === 'site' && !total(p.garrison) ? [] : this.force(p, p.garrison)),
      p.owner === ME && p.kind !== 'site'
        ? h(
            'div.row',
            { style: 'gap:12px' },
            h('span.row', { style: 'gap:4px' }, ic('men', 18), h('b', {}, Math.round(p.people))),
            joined(c, p)
              ? null
              : h(
                  'span.row',
                  { style: 'gap:4px', 'data-tip': 'Cut off: it lives on its own storehouse' },
                  ic('food', 18),
                  h('b', {}, days(p.food_days)),
                ),
            h('span.row', { style: 'gap:4px' }, ic('heart', 18), h('b', {}, Math.round(p.mood))),
          )
        : this.mood(p.owner),
    ];
  }
  army(a) {
    const c = this.c,
      f = faces(a),
      mine = a.owner === ME;
    return [
      ...this.title(
        mine ? a.name || 'Your army' : a.owner === 'robbers' ? 'Robbers' : `Soldiers of ${this.who(a.owner)}`,
        a.owner,
        mine ? doing(c, a) : a.camp || !f ? 'They stand still.' : `They go ${heading(a.p, f)}.`,
      ),
      ...this.force(a, a.units, a.engines),
      mine
        ? h('div.row', {}, ic('food', 18), h('span', {}, 'Food for '), h('b', {}, a.food >= 1 ? days(a.food) : 'less than a day'))
        : this.mood(a.owner),
      mine && a.path?.length ? h('div', {}, `There in ${about_min(left_of(c, a))}.`) : null,
    ];
  }
  fight(H) {
    const f = this.c.fights.find((f) => f.id === H.fight);
    if (!f) return [h('div.it', {}, 'The fight is over.')];
    const at = this.c.places.get(f.place)?.name;
    return [
      h('h2', {}, `Fight${at ? ' at ' + at : ''}`),
      h('div', {}, f.owner?.includes(ME) ? 'Your soldiers are in it. Click to lead them.' : 'Others fight here.'),
    ];
  }
  bare(p) {
    const c = this.c,
      z = c.land.place_at(p),
      G = ['Open land', 'Trodden earth', 'Bare rock', 'Water', 'Marsh', 'Moat', 'Filled ditch', 'A road', 'A bridge'][c.land.ground_at(p)];
    return [
      h('h2', {}, G),
      h(
        'div.it.s15',
        {},
        z?.owner
          ? z.owner === ME
            ? `Your land, near ${z.name}.`
            : `Land of ${this.who(z.owner)}, near ${z.name}.`
          : z
            ? `Nobody\u2019s land, near ${z.name}.`
            : '',
      ),
    ];
  }
  // how long the chosen army would walk
  march(H, pl, b, a) {
    if (!a || a.fight || b?.id === a.id) return [];
    const to = pl ?? b ?? H.p,
      w = route(this.c, a, to);
    if (!w) return [h('div.it', { 'data-n': 'map-way' }, `${a.name || 'Your army'} finds no way there.`)];
    this.way = w.pts.length > 1 ? w : null;
    if (!w.time) return [h('div.it', { 'data-n': 'map-way' }, `${a.name || 'Your army'} is there.`)];
    const v = this.g.speed || 1;
    return [
      rule(),
      h(
        'div',
        { 'data-n': 'map-way' },
        h('b', {}, `${about_min(w.time).replace(/^./, (x) => x.toUpperCase())} on the march`),
        ` for ${a.name || 'your army'}.${v > 1 ? ` You wait about ${real(w.time, v)} at this speed.` : ''}`,
      ),
    ];
  }
  offer(pl, b, a) {
    const t =
      b?.owner === ME
        ? b.id === a?.id
          ? 'Click again to unselect it.'
          : 'Click to choose this army.'
        : a && !a.fight
          ? `Click to go there. Right click to ${pl?.owner === ME || (!pl && !b) ? 'march there' : pl ? 'take it' : 'march on them'}.`
          : 'Click to go there.';
    return [h('div.it.s15', { style: 'margin-top:auto' }, t)];
  }
  // after a march order: the honest forecast, and what they shall do when they arrive
  orders(pl, b, a) {
    const c = this.c,
      k = this.k;
    if (!a || a.id !== this.pin.who) {
      this.look = null;
      return [];
    }
    const t = pl ?? b,
      foe = t && t.owner !== ME && !(pl && pl.kind === 'site' && !total(pl.garrison));
    if (!foe) {
      this.look = null;
      return [
        h(
          'div',
          {},
          pl && pl.owner !== ME && a.order?.do === 'storm'
            ? 'They are on their way. It will be yours when they get there.'
            : 'They are on their way.',
        ),
      ];
    }
    const sure = strength(c, t).sure,
      F0 = forecast(c, a, t, { rough: !sure }),
      id = a.id + '>' + t.id;
    if (F0?.foe) {
      if (this.look?.id !== id) {
        const hud = this.ui.hud,
          q = c.full && asks(c, a, t),
          s = q ? odds_ask(c, q.x, () => performance.now()) : (hud.scryer ??= new Scryer(() => performance.now())).ask(scry_args(c, a, t, { rough: !sure }));
        this.look = s ? { id, s } : null;
      }
    } else this.look = null;
    const F = !this.look ? F0 : c.full ? this.look.s.state() : told(F0, this.look.s.state()),
      on = a.order?.place === t.id ? a.order.do : '';
    const go = (what, words, pic, kind) => {
      const cmd = { do: what, army: a.id, place: t.id },
        q = k.ask(cmd);
      return btn(
        words,
        kind,
        {
          ...(pic ? { ic: pic, icSize: 17 } : {}),
          cls: 'sm.grow',
          picked: on === what,
          off: !q.ok,
          tip:
            q.why ||
            (what === 'storm'
              ? 'They march there and go in at once.'
              : what === 'march'
                ? 'They move close, stop out of range, and wait for your word.'
                : 'They march there and let nothing in or out.'),
          n: 'map-' + what,
        },
        () => {
          const run = () => {
            const r = k.act(cmd);
            if (r.ok) {
              this.g.sound.play(what === 'storm' ? 'horn_near' : what === 'march' ? 'horn_far' : 'drum_near', 0.6);
              this.sideKey = this.listKey = '';
              this.dirty = true;
            }
          };
          if (what === 'storm' && F && F.win < 0.25)
            return this.ui.sure(
              `Storm ${t.name}?`,
              `${say_word(F)}: ${say_chance(F)}. It may cost ${F.losses[0]} to ${F.losses[1]} of your ${F.mine} men.`,
              'Storm it',
              run,
            );
          run();
        },
      );
    };
    return [
      guess(F, '', 2),
      pl
        ? h(
            'div.row',
            { style: 'gap:4px', class: 'row three' },
            go('storm', F && !F.foe ? 'Walk in' : 'Storm', 'swords', F && F.win < 0.42 ? 'parch' : 'red'),
            pl.kind === 'site' || (F && !F.foe) ? null : go('surround', 'Surround', 'siege', 'parch'),
            go('march', 'Camp', '', 'parch'),
          )
        : h('div', {}, 'They march at them. The fight begins when they meet.'),
    ];
  }
  legend() {
    const c = this.c,
      k = this.k,
      sw = (col, t, r) => [h('i', { style: `background:${col}` }), h('span', {}, t), ...(r === undefined ? [] : [r])],
      say = (t) => h('div.it.s15', {}, t);
    let L = [];
    if (this.view === 'places')
      L = [
        h(
          'div.key',
          {},
          ...sw(colOf(c, ME), 'You'),
          ...[...c.lords.values()].filter((l) => l.alive).flatMap((l) => sw(colOf(c, l.id), cap(l.short))),
          ...sw(FREE, 'Free'),
        ),
        h(
          'div',
          {},
          `You hold ${Math.round((c.share || 0) * 100)} of every 100 fields, in ${k.mine().length} ${k.mine().length === 1 ? 'place' : 'places'}.`,
        ),
      ];
    else if (this.view === 'armies')
      L = [
        h('div', {}, 'Each number is an army or a garrison. A dot shows where they are heading.'),
        h('div', {}, '~ is a guess: none of your people have seen them up close.'),
        h('div', {}, 'Dark land: your people see no enemy soldiers there.'),
      ];
    else if (this.view === 'goods') {
      const T = c.vault.store;
      L = [
        h('b', {}, 'One storehouse for all your places'),
        h(
          'div.row.wrap',
          { style: 'gap:5px 13px' },
          ...['food', 'wood', 'stone', 'iron', 'gold'].map((g) => h('span.row', { style: 'gap:4px' }, ic(g, 19), h('b', {}, Math.floor(T[g])))),
        ),
        h('div', {}, 'Under your places: what they add in a day. A picture beside a village shows what it gives. An orange ring: people are hungry.'),
        h('div', {}, c.carts.size ? `${c.carts.size} ${c.carts.size === 1 ? 'cart is' : 'carts are'} on the road.` : 'No carts are on the road.'),
      ];
    } else
      L = [
        h('div.key', {}, ...MOOD.flatMap((m) => sw(...m))),
        h(
          'div.key.long',
          {},
          ...[...c.lords.values()]
            .filter((l) => l.alive)
            .sort((a, b) => b.feel - a.feel)
            .flatMap((l) => {
              const n = Math.round(l.feel);
              return sw(moodCol(l), cap(l.short) + (l.at_war ? ', at war' : l.truce > c.t ? ', truce' : ''), h('b', {}, (n > 0 ? '+' : '') + n));
            }),
        ),
      ];
    return [
      ...L,
      h('div.it.s15', { style: 'margin-top:auto' }, this.z > 1 ? 'Drag to move. Click to go there.' : 'Wheel for closer. Click to go there.'),
    ];
  }
  // your armies, and what needs you now
  drawList() {
    const c = this.c,
      k = this.k,
      A = k.armies(),
      C = [...k.calls()].filter(([, v], i, L) => v[1] && L.findIndex((q) => q[1][1] === v[1]) === i),
      key = JSON.stringify([k.army, A.map((a) => [a.id, a.name, total(a.units), !!a.fight]), C.map(([q, v]) => q + v[0]), this.more]);
    if (key === this.listKey) return;
    this.listKey = key;
    const most = Math.max(1, Math.floor((this.H - 560) / 38)),
      n = A.length,
      at = n > most ? (this.more % Math.ceil(n / most)) * most : 0;
    fill(
      this.list,
      C.length
        ? h(
            'div.col',
            { style: 'gap:4px' },
            ...C.slice(0, this.H > 800 ? 3 : 2).map(([q, v], i) =>
              btn(v[0].replace(/\.$/, ''), 'red', { cls: 'sm.line2.call', tip: 'Go there', n: 'map-call-' + i }, () => k.fly(v[1], 42)),
            ),
          )
        : null,
      A.length
        ? h(
            'div.row',
            {},
            h('b.grow', {}, 'Your armies'),
            n > most
              ? btn('More', 'parch', { cls: 'sm', tip: `${n_many(n, 'army', 'armies')}`, n: 'map-more' }, () => {
                  this.more++;
                  this.listKey = '';
                  this.drawList();
                })
              : null,
          )
        : h('div.it.s15', {}, 'You have no army out.'),
      ...A.slice(at, at + most).map((a) =>
        btn(
          a.name || 'Your army',
          'parch',
          { ic: a.fight ? 'swords' : 'flag', icSize: 16, cls: 'sm.line2', picked: a.id === k.army, tip: cap(doing(c, a)), n: 'map-army-' + a.id },
          () => {
            this.pin = null;
            k.pick(a.id === k.army ? 0 : a.id);
            this.picked();
          },
        ),
      ),
    );
    const B = [...this.list.querySelectorAll('[data-n^="map-army-"]')];
    B.forEach((b, i) => b.append(h('span.r', {}, `${n_many(total(A[at + i].units), 'man', 'men')}`)));
  }
}
