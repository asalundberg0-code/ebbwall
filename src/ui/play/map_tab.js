// World > Map: the land as a painted map that opens as you explore. What nobody of yours has seen is bare paper with what traders tell.
//   ui.page('world', 'map')  ·  'map:crag' = with that place chosen
// From far away only what matters stands there (crowns, castles, wars, armies); the closer you go, the more places and names. Four questions: who owns what, armies, goods, unrest.
// One click chooses: beside the map stands the same card as on the land, with its buttons. Two clicks go there. Right click sends the chosen army.
// Layers: under (ground, owners, bare paper) and names are kept; armies, wars and danger are drawn over them five times a second.
import { n_many } from '../../sim/leaf.js';
import { scouts_of } from '../../sim/intel.js';
import { ME, total } from '../../app/campaign_game.js';
import { saveSettings } from '../../app/session.js';
import { h, btn, ic, fill, rule } from '../dom.js';
import { crest, draw_sign } from '../icons.js';
import { WideMap } from '../landmap.js';
import { place_names, over } from '../labels.js';
import { doing } from '../war.js';
import { cap } from '../opt.js';
import { sign, flag, token, cart, swords, plaque, trouble_mark, colOf, onReady, FREE } from '../mapsigns.js';
import { M_, map_age, age_now } from './map_skin.js';
import { earthMap, realms, SIGN, REGION_LOOK, noise, depth } from './map_sheet.js';
import { CardView } from './card.js';
import { add_tab } from './pages.js';
import { aim as way_aim, begin as way_begin, best_road, can_order, draw_ways, ways_key } from './way_tool.js';
import { fog_at, fog_map, fog_rev, flag_of, known_place, rumours } from '../../sim/fog.js';
import { REGIONS } from '../../sim/lands.js';
import { REGION_ORDER } from '../../sim/earth.js';
import { KINGDOMS } from '../../sim/power/kingdoms.js';
import { rel, feel_word, allies } from '../../sim/power/relations.js';
import { at_war } from '../../sim/power/wars.js';
import { crowns } from '../../sim/power/turn.js';
import { empire_rows } from '../../sim/empire.js';
import { deposits_of, name_of } from '../../sim/goods.js';
import { strength, faces, in_view, threats, gives } from '../../sim/mapfacts.js';
import { count } from '../../sim/city.js';
import { seat_id } from '../../sim/seat.js';
import { cross_at } from '../../sim/opening.js';
import { joined } from '../../sim/realm.js';

// steps from a sign to free ground, the shortest first
const ROUND = [0, 24, 34, 46, 60, 76].flatMap((r) => (r ? [...Array(12).keys()].map((i) => [r * 1.15 * Math.cos((i * Math.PI) / 6), r * Math.sin((i * Math.PI) / 6)]) : [[0, 0]]));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  TITLE = 'Luminari,Palatino,serif',
  TAU = Math.PI * 2,
  REST = 130, // ms without moving until the land is drawn anew
  CLOSE = 5; // the most dots of the screen for a tile
export const VIEWS = [
  ['owners', 'Owners', 'flag'],
  ['armies', 'Armies', 'swords'],
  ['goods', 'Goods', 'cart'],
  ['unrest', 'Unrest', 'heart'],
];
const CALM = [
  [75, '#5f8a3a', 'Calm'],
  [50, '#c9a02c', 'Restless'],
  [25, '#d0691f', 'Angry'],
  [-1, '#a8231a', 'Close to revolt'],
];
const calm_of = (p) => CALM.find((x) => (p.calm ?? 100) >= x[0]) ?? CALM[3];
const FOLK = (p) => p.kind !== 'site';
const CSS = `
.veil .pgframe:has(.pmap) { width:min(1560px,calc(100vw - 32px)); height:calc(100vh - 74px); padding:14px 18px 18px; gap:10px !important; } .pgbody:has(.pmap) { overflow:hidden; }
.pmap { display:flex; gap:12px; height:100%; } .pmapland { position:relative; flex:1; min-width:0; border-radius:5px; overflow:hidden; box-shadow:0 0 0 2px #1d0d03,0 0 0 4px #a97c3d,0 6px 18px rgba(10,4,0,.6); background:#ecdebb; } .pmapland canvas { display:block; touch-action:none; cursor:default; } .pmapland canvas.drag { cursor:grabbing !important; }
.pmaptools { position:absolute; left:10px; bottom:10px; width:112px; display:flex; flex-wrap:wrap; gap:5px; } .pmaptools .k { flex:1 1 45%; padding-left:6px; padding-right:6px; } .pmapclock { position:absolute; right:10px; bottom:10px; } .pmaptools .k, .pmapclock .k { min-height:34px; box-shadow:0 2px 6px rgba(30,12,0,.45); }
.pmaptip { position:absolute; pointer-events:none; max-width:270px; padding:6px 11px 8px; border-radius:7px; background:rgba(38,20,8,.94); color:#fbeccb; box-shadow:0 0 0 1.5px #b98a43,0 4px 12px rgba(10,4,0,.5); font:400 15px/1.25 Palatino,serif; } .pmaptip[hidden] { display:none; } .pmaptip b { display:block; font:400 18px/1.15 ${TITLE}; color:#ffe3a3; } .pmaptip i { color:#e8cf9c; }
.pmapside { width:304px; flex:none; box-sizing:border-box; display:flex; flex-direction:column; gap:9px; padding:13px 14px 12px; min-height:0; } .pmapviews { display:grid; grid-template-columns:1fr 1fr; gap:5px; } .pmapviews .k { padding:4px 7px 5px; gap:7px; justify-content:flex-start; }
.pmapin { flex:1; min-height:0; overflow-y:auto; overflow-x:hidden; display:flex; flex-direction:column; gap:9px; scrollbar-width:thin; scrollbar-color:#a9742c transparent; } .pmapin > * { flex:none; } .pmapin h3 { font:400 20px/1.1 ${TITLE}; color:#3b1d08; margin:0; text-align:left; }
.pmapin .playcard { position:static; width:auto; background:none; box-shadow:none; border:0; border-image:none; animation:none; padding:0; } .pmapin .playcard::before, .pmapin .playcard::after { display:none; } .pmapin .pcin { padding:1px 3px 3px; max-height:none; overflow:visible; }
.pmapin .pking { display:grid; grid-template-columns:22px 1fr auto; width:100%; gap:8px; align-items:center; box-sizing:border-box; padding:3px 5px 4px; border-radius:5px; font:400 16px/1.15 Palatino,serif; text-align:left; } .pmapin button.pking:hover { background:rgba(255,246,220,.75); } .pking .n { color:var(--ink2); font-size:15px; } .pking .war { color:#a3200f; font-weight:700; font-size:15px; } .pking .oath { color:#3f6420; font-weight:700; font-size:15px; } .pking .sw { width:20px; height:20px; box-sizing:border-box; border-radius:4px; border:1.5px solid #3a2413; }
.pmapin .k.pline { width:100%; justify-content:flex-start; text-align:left; white-space:normal; line-height:1.15; min-height:34px; padding:5px 10px 6px; } .pline .r { margin-left:auto; padding-left:8px; font-weight:400; white-space:nowrap; } .pmapnote { font:400 15px/1.3 Palatino,serif; color:var(--ink2); } .pmapin .ppick .lab { min-width:34px; } .pmapin .k.none.seg { padding:3px 3px 4px; font-size:14px; }
@media (max-width:1300px) { .pmapside { width:296px; } }`;
let styled = false;
const dress = () => {
  if (styled) return;
  styled = true;
  document.head.append(h('style', {}, CSS));
};
const sheets_ = new WeakMap(), // game -> { k, cv, seen }: the paper as it was last drawn. Weak: a game that was left goes with its paper
  eyes = new WeakMap(); // game -> { z, at }: where one looked last

// Small gaps of open water between coasts you know are not worth a hole in the map. Nothing but water is ever shown by it.
function known_cells(c, m) {
  const L = c.land,
    out = Uint8Array.from(m.at, (v) => (v ? 1 : 0)),
    done = new Uint8Array(out),
    wet = (i) => {
      const x = (i % m.w) * m.size,
        y = Math.floor(i / m.w) * m.size;
      for (const a of [2, 8, 14])
        for (const b of [2, 8, 14]) if (L.coast[Math.min(L.N - 1, y + b) * L.N + Math.min(L.N - 1, x + a)] >= 0) return false;
      return true;
    };
  for (let i = 0; i < out.length; i++) {
    if (done[i]) continue;
    const S = [i];
    done[i] = 1;
    for (let k = 0; k < S.length; k++) {
      const j = S[k],
        x = j % m.w;
      for (const n of [x ? j - 1 : -1, x < m.w - 1 ? j + 1 : -1, j - m.w, j + m.w])
        if (n >= 0 && n < out.length && !done[n]) {
          done[n] = 1;
          S.push(n);
        }
    }
    if (S.length < 90 && S.every(wet)) for (const j of S) out[j] = 1;
  }
  return out;
}
// The grain of that paper is the same in every game, but 40 ms of work: made row by row while one plays, the rest at the first look at the map.
const PAPER = 512,
  grain = { w: new Float32Array(PAPER * PAPER), age: new Float32Array(PAPER * PAPER), row: 0 };
function grain_to(end) {
  for (let j = grain.row; j < end; j++)
    for (let i = 0; i < PAPER; i++) {
      const o = j * PAPER + i;
      grain.w[o] = (noise(i / 13, j / 13) - 0.5) * 0.3 + (noise(i / 4.5, j / 4.5) - 0.5) * 0.14;
      grain.age[o] = (noise(i / 60, j / 60) - 0.5) * 13 + (noise(i / 2.1, j / 2.1) - 0.5) * 7;
    }
  grain.row = Math.max(grain.row, end);
}
const grain_soon = () => {
  if (grain.row >= PAPER) return;
  grain_to(Math.min(PAPER, grain.row + 16));
  setTimeout(grain_soon, 60);
};
if (typeof window !== 'undefined') setTimeout(grain_soon, 4000);
// the bare paper of the land nobody has seen: an edge like spilt colour, a little darker where it ends
function paper(c, cv) {
  const m = fog_map(c),
    n = PAPER,
    k = m.w / n,
    g = cv.getContext('2d');
  grain_to(PAPER);
  if (cv.width !== n) cv.width = cv.height = n;
  const d = g.createImageData(n, n),
    seen = known_cells(c, m),
    on = (i, j) => (seen[clamp(j, 0, m.h - 1) * m.w + clamp(i, 0, m.w - 1)] ? 1 : 0),
    soft = new Float32Array(m.w * m.h);
  for (let j = 0; j < m.h; j++)
    for (let i = 0; i < m.w; i++) {
      let s = 0;
      for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) s += on(i + a, j + b) * (a ? 1 : 2) * (b ? 1 : 2);
      soft[j * m.w + i] = (s / 16) * 0.75 + on(i, j) * 0.25;
    }
  // what every row and column is made of is worked out once
  const D = d.data,
    [R, G_, B] = M_.paper,
    A0 = new Int32Array(n),
    A1 = new Int32Array(n),
    U = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * k - 0.5,
      a = Math.floor(x);
    A0[i] = clamp(a, 0, m.w - 1);
    A1[i] = clamp(a + 1, 0, m.w - 1);
    U[i] = x - a;
  }
  for (let j = 0; j < n; j++) {
    const y = (j + 0.5) * k - 0.5,
      b = Math.floor(y),
      v = y - b,
      top = clamp(b, 0, m.h - 1) * m.w,
      low = clamp(b + 1, 0, m.h - 1) * m.w;
    for (let i = 0; i < n; i++) {
      const a = A0[i],
        a1 = A1[i],
        u = U[i],
        f = (soft[top + a] * (1 - u) + soft[top + a1] * u) * (1 - v) + (soft[low + a] * (1 - u) + soft[low + a1] * u) * v;
      if (f > 0.97) continue;
      const q = j * n + i,
        w = f + grain.w[q];
      if (w >= 0.5) continue; // nothing of it would be seen
      const o = q * 4,
        z = (w - 0.4) / 0.075,
        edge = z < -8 ? 0 : Math.exp(-(z * z)),
        age = grain.age[q];
      D[o] = R + age - edge * 58;
      D[o + 1] = G_ + age - edge * 66;
      D[o + 2] = B + age - edge * 72;
      D[o + 3] = w <= 0.4 ? 255 : 255 * clamp((0.5 - w) / 0.1, 0, 1);
    }
  }
  g.putImageData(d, 0, 0);
  return seen;
}

// a very long name is cut on the map; the card says it whole
const label = (p) => {
  if (p.name.length <= 22) return p.name;
  const i = p.name.lastIndexOf(' ', 20);
  return p.name.slice(0, i > 8 ? i : 20) + '\u2026';
};
function scout_mark(x, X, Y, k) {
  x.save();
  x.translate(X, Y);
  x.scale(k, k);
  x.fillStyle = '#2455a0';
  x.strokeStyle = '#fff3d0';
  x.lineWidth = 2;
  x.beginPath();
  x.arc(0, 0, 9, 0, TAU);
  x.fill();
  x.stroke();
  x.fillStyle = '#fff3d0';
  x.beginPath();
  x.moveTo(0, -6);
  x.quadraticCurveTo(6, -2, 4, 6);
  x.lineTo(-4, 6);
  x.quadraticCurveTo(-6, -2, 0, -6);
  x.fill();
  x.fillStyle = '#2455a0';
  x.beginPath();
  x.arc(0, 0.5, 2.3, 0, TAU);
  x.fill();
  x.restore();
}

export class RealmMap extends WideMap {
  constructor(ui, box, arg) {
    super(ui);
    dress();
    this.live = true;
    this.boxes = []; // the pointer may come before the first drawing
    this.was = new Map();
    this.kk = 1;
    this.view = VIEWS.some((v) => v[0] === this.g.settings.playmap) ? this.g.settings.playmap : 'owners';
    this.bare_ = document.createElement('canvas'); // paper over the unknown, kept for the next opening
    this.dim = document.createElement('canvas'); // known, but nobody looks
    this.tip = h('div.pmaptip', { hidden: true, 'data-n': 'map-tip' });
    this.tools = h('div.pmaptools');
    this.clockEl = h('div.pmapclock');
    this.land = h('div.pmapland', {}, this.cv, this.tools, this.clockEl, this.tip);
    this.views = h('div.pmapviews');
    this.inner = h('div.pmapin');
    this.side = h('div.pmapside.sheet', {}, this.views, rule(), this.inner);
    this.root = h('div.pmap', { 'data-n': 'realm-map', oncontextmenu: (e) => e.preventDefault() }, this.land, this.side);
    box.append(this.root);
    this.card = new CardView(this.hud_());
    this.aim = false;
    this.moved = -1e9;
    this.at_ = null; // what the kept sheets show: { x, y, s }
    this.wars_ = [];
    this.trouble = new Map();
    this.cam0 = this.g.stage.cam.on;
    this.keys_ = (e) => this.press(e);
    addEventListener('keydown', this.keys_, true);
    onReady(() => {
      this.nameKey = '';
      this.dirty = true;
    });
    this.size();
    this.begin(arg);
    this.drawHead();
    this.clock();
    const go = () => {
      if (!this.live) return;
      requestAnimationFrame(go);
      this.frame();
    };
    go();
  }
  // the card asks its screen for a few things; here the map answers
  hud_() {
    const me = this;
    return {
      ui: this.ui,
      c: this.c,
      k: this.k,
      get hit() {
        return me.pin;
      },
      closeCard: () => me.choose_(null),
      fillPanel: () => me.fillSide(),
      follow: (to) => me.follow(to),
    };
  }
  follow(to) {
    const [what, a = '', ...r] = to.split(':');
    if (what === 'card') {
      this.sheetIs = a;
      return this.fillSide();
    }
    if (what === 'why') return this.card.open(a, r.join(':'));
    if (what === 'aim') {
      this.aim = true;
      this.sideKey = '';
      this.dirty = true;
      return this.ui.say?.('Click on the map where they should go. Esc: not now.');
    }
    const p = this.pin,
      at = p && (p.place ? this.c.places.get(p.place)?.p : p.p),
      page = ['kingdom', 'world', 'plan', 'kings'].includes(what);
    if (!page) {
      this.ui.closeMenu();
      if (at) this.k.fly(at, 46);
    }
    this.ui.hud.follow ? this.ui.hud.follow(to) : this.ui.go(to);
  }
  // ----- opening and closing -----
  begin(arg) {
    const c = this.c,
      m = fog_map(c),
      H = c.land.N / 2,
      cross = arg === 'cross' && cross_at(c),
      pl = cross || (arg && c.places.get(arg)),
      sent = this.ui.orders.aim === 'land-go' && this.k.armyNow(); // somebody waits for a click that says where to: it may fall here
    if (sent) {
      this.ui.orders.aim = '';
      this.aim = true;
      this.z = clamp(1.7 / this.s0, 1, this.most);
      this.at = { ...sent.p };
      this.pin = { army: sent.id, p: { ...sent.p } };
    } else if (cross && !known_place(c, cross.id)) {
      // nobody has been there: the bare paper under the cross, with the button that sends a scout
      this.z = clamp(1.7 / this.s0, 1, this.most);
      this.at = { ...cross.p };
      this.pin = { p: { ...cross.p } };
    } else if (pl && known_place(c, pl.id)) {
      this.z = clamp(1.7 / this.s0, 1, this.most);
      this.at = { ...pl.p };
      this.pin = { place: pl.id, p: pl.p };
    } else if (eyes.has(c)) {
      const eye = eyes.get(c);
      this.z = clamp(eye.z, 1, this.most);
      this.at = { ...eye.at };
    } else if (!m.all) {
      // the first look: all the land you know, and a rim of the unknown
      let x0 = 1e9,
        y0 = 1e9,
        x1 = -1e9,
        y1 = -1e9;
      m.at.forEach((v, i) => {
        if (!v) return;
        const x = (i % m.w) * m.size - H,
          y = Math.floor(i / m.w) * m.size - H;
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x + m.size);
        y1 = Math.max(y1, y + m.size);
      });
      if (x1 > x0) {
        this.z = clamp(Math.min(this.W / (x1 - x0 + 110), this.H / (y1 - y0 + 70)) / this.s0, 1, this.most);
        this.at = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
      }
    }
    this.clampAt();
  }
  close() {
    if (!this.live) return;
    this.live = false;
    eyes.set(this.c, { z: this.z, at: { ...this.at } });
    removeEventListener('keydown', this.keys_, true);
    // canvases as large as the window: given back until the map is opened again
    for (const c of [this.cv, this.under, this.names, this.dim]) c.width = c.height = 0;
    this.g.stage.cam.on = this.cam0;
    this.g.stage.cam.keys.clear();
    onReady(() => {});
  }
  back() {
    if (this.aim) this.aim = false;
    else if (this.card.why) this.card.why = null;
    else if (this.pin) this.choose_(null);
    else return false;
    this.sideKey = '';
    this.fillSide();
    return true;
  }
  get most() {
    return CLOSE / this.s0;
  }
  size() {
    if (!this.land) return;
    const q = Math.min(2, devicePixelRatio || 1),
      W = Math.round(this.land.clientWidth),
      H = Math.round(this.land.clientHeight);
    if (!W || !H || (this.W === W && this.H === H && this.q === q)) return;
    Object.assign(this, { W, H, q });
    for (const c of [this.cv, this.under, this.names]) {
      c.width = W * q;
      c.height = H * q;
    }
    this.cv.style.width = W + 'px';
    this.cv.style.height = H + 'px';
    this.s0 = Math.min(W, H) / (this.c.land.N + 26);
    this.clampAt();
    this.at_ = null;
  }
  clampAt() {
    const N = this.c.land.N / 2 + 13,
      a = Math.max(0, N - this.W / 2 / this.s),
      b = Math.max(0, N - this.H / 2 / this.s);
    this.at.x = clamp(this.at.x, -a, a);
    this.at.y = clamp(this.at.y, -b, b);
    this.moved = performance.now();
    this.dirty = true;
  }
  zoom(k, m) {
    const z = clamp(this.z * k, 1, this.most);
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
    this.buttons_();
  }
  buttons_() {
    if (!this.zb) return;
    this.zb[0].disabled = this.z >= this.most * 0.999;
    this.zb[1].disabled = this.zb[2].disabled = this.z <= 1.001;
  }
  choose(v) {
    this.view = v;
    this.g.settings.playmap = v;
    saveSettings(this.g.saves.store, this.g.settings);
    this.groundKey = this.nameKey = this.sideKey = '';
    this.dirty = true;
    this.drawHead();
    this.fillSide();
  }
  drawHead() {
    if (!this.views) return;
    const z = (pic, tip, n, f) => btn('', 'parch', { ic: pic, icSize: 15, cls: 'sm.sq', tip, n }, f);
    this.zb = [
      z('plus', 'Closer (wheel)', 'map-in', () => this.zoom(1.6)),
      z('minus', 'Farther (wheel)', 'map-out', () => this.zoom(1 / 1.6)),
      btn('Whole land', 'parch', { cls: 'sm', tip: 'Key 0', n: 'map-all' }, () => this.zoom(0.001)),
    ];
    // closer, farther and the four colourings are one press away: the wheel and the keys 1 to 4 do them too
    const full = !!(globalThis.unfold || this.full_);
    this.zb[0].hidden = this.zb[1].hidden = !full;
    fill(
      this.tools,
      ...this.zb,
      btn('Home', 'parch', { ic: 'home', icSize: 16, cls: 'sm', n: 'map-home' }, () => this.look_at(this.k.home()?.p, 1.7)),
    );
    fill(
      this.views,
      ...(full ? VIEWS : []).map(([id, t, pic], i) =>
        btn(t, 'parch', { ic: pic, icSize: 17, cls: 'sm', picked: this.view === id, tip: `Key ${i + 1}`, n: 'view-' + id }, () => this.choose(id)),
      ),
      globalThis.unfold
        ? null
        : btn(full ? 'Less' : 'Colors and zoom', 'parch', { cls: 'sm', n: 'map-more' }, () => {
            this.full_ = !full;
            this.drawHead();
          }),
    );
    this.buttons_();
  }
  // the only page on which the clock may go on
  clock() {
    const g = this.g,
      on = !g.held && !g.paused;
    if (on === this.ticks) return;
    this.ticks = on;
    fill(
      this.clockEl,
      btn(on ? 'Stop the clock' : 'Run the clock', 'parch', { ic: on ? 'pause' : 'play', icSize: 15, cls: 'sm', tip: 'Space', n: 'map-clock' }, () =>
        this.tick(),
      ),
    );
  }
  tick() {
    const g = this.g,
      on = !g.held && !g.paused;
    g.held = on;
    if (!on) g.paused = false;
    this.clock();
  }
  look_at(p, s) {
    if (!p) return;
    this.z = clamp(s / this.s0, 1, this.most);
    this.at = { x: p.x, y: p.y };
    this.clampAt();
    this.buttons_();
  }
  press(e) {
    if (!this.live || e.target?.tagName === 'INPUT') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const d = /^Digit[0-9]$/.test(e.code) ? +e.code[5] : -1,
      done = () => {
        e.preventDefault();
        e.stopImmediatePropagation();
      };
    if (e.repeat && !e.code.startsWith('Arrow')) return;
    if (d > 0 && VIEWS[d - 1]) this.choose(VIEWS[d - 1][0]);
    else if (d === 0) this.zoom(0.001);
    else if (e.key === '+' || e.key === '=') this.zoom(1.6);
    else if (e.key === '-') this.zoom(1 / 1.6);
    else if (e.code === 'Space') this.tick();
    else if (e.key.toLowerCase() === 'm') this.ui.closeMenu();
    else return;
    done();
  }

  // ----- what the player knows -----
  // the owner as far as you know; '' for a place you have never seen
  owner(p) {
    return known_place(this.c, p.id) ? flag_of(this.c, p.id).owner : '';
  }
  has_met(o) {
    return o === ME || !this.c.lords.has(o) || rel(this.c, ME, o).met;
  }
  whose(o) {
    if (o === ME) return 'Yours';
    if (!o) return 'Nobody holds it';
    if (o === 'robbers') return 'Robbers';
    const l = this.c.lords.get(o);
    return l ? `Held by ${this.has_met(o) ? l.name : KINGDOMS[o]?.people.toLowerCase() || 'strangers'}` : 'Held by strangers';
  }
  shown(p) {
    return this.c.places.get(p.id) && known_place(this.c, p.id);
  }
  col(o) {
    if (!o) return null;
    if (this.view === 'unrest' && o !== ME) return '#8d8068';
    if (this.view === 'goods' && o !== ME) return '#9a8a68';
    return colOf(this.c, o);
  }
  // wars between kings you know of: where their lands lie closest together
  find_wars() {
    const c = this.c,
      out = [];
    for (const w of c.wars || []) {
      if (w.over) continue;
      for (const a of w.a)
        for (const b of w.b) {
          const A = [],
            B = [];
          for (const p of c.places.values()) {
            if (!known_place(c, p.id)) continue;
            const o = this.owner(p);
            if (o === a) A.push(p);
            else if (o === b) B.push(p);
          }
          let best = null,
            d = 1e9;
          for (const p of A)
            for (const q of B) {
              const e = far(p.p, q.p);
              if (e < d) {
                d = e;
                best = [p, q];
              }
            }
          if (best) out.push({ w, a, b, p: { x: (best[0].p.x + best[1].p.x) / 2, y: (best[0].p.y + best[1].p.y) / 2 }, mine: a === ME || b === ME });
        }
    }
    return out;
  }
  // your own guards are counted as on the card of the place
  guards(p) {
    const n = count(p.garrison);
    return p.owner === ME ? (n ? `${n} on guard` : 'no guards') : strength(this.c, p).words;
  }
  // the first place of a kingdom, or the one you rule from
  seat(p) {
    return !!p.capital || p.id === seat_id(this.c);
  }
  // which signs stand on the map now: 2 with its name for sure, 1 a name if there is room, 0 not at all
  rank(p) {
    const s = this.s,
      mine = this.owner(p) === ME,
      big = p.kind === 'home' || p.kind === 'castle' || this.seat(p),
      pin = this.pin?.place === p.id;
    if (pin) return 2;
    if (this.seat(p)) return 2;
    if (s < 1.15) return big ? 1 : p.kind === 'village' ? (mine ? 1 : 0.5) : this.view === 'goods' || mine ? 0.5 : 0.2;
    if (s < 1.9) return big ? 2 : p.kind === 'village' ? 1 : p.kind === 'ruin' || mine || this.view === 'goods' ? 1 : 0.5;
    return big || p.kind === 'village' ? 2 : 1;
  }

  // ----- mouse -----
  under_(m) {
    for (const b of [...this.boxes].reverse())
      if (over([m.x, m.y, m.x, m.y], b.box)) return { p: b.p, army: b.army, many: b.many, fight: b.fight, war: b.war };
    let best = null,
      d = 1e9;
    for (const p of this.c.places.values()) {
      if (!this.shown(p)) continue;
      const e = Math.hypot(this.X(p.p) - m.x, this.Y(p.p) - m.y),
        r = this.seat(p) ? 22 : p.kind === 'castle' ? 18 : 13;
      if (e < r * Math.max(0.9, this.kk) && e < d) {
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
      key = (o) =>
        o
          ? (o.place ??
            (o.army ? 'a' + o.army : o.fight ? 'f' + o.fight : o.war ? 'w' + o.war.a + o.war.b : `${Math.round(o.p.x / 6)},${Math.round(o.p.y / 6)}`))
          : '';
    this.mouse = m;
    this.tipAt(m);
    if (key(H) === key(this.hit)) return;
    this.hit = H;
    way_aim()?.over(H?.place);
    this.dirty = true;
    this.way = null;
    this.wayT = performance.now() + 140;
    this.cv.style.cursor = this.aim ? 'crosshair' : H && (H.place || H.army || H.fight || H.war) ? 'pointer' : 'default';
    this.drawTip();
  }
  tipAt(m) {
    const e = this.tip;
    e.style.left = clamp(m.x + 18, 4, this.W - (e.offsetWidth || 200) - 6) + 'px';
    e.style.top = (m.y + 22 + (e.offsetHeight || 50) > this.H ? m.y - (e.offsetHeight || 50) - 12 : m.y + 22) + 'px';
  }
  drawTip() {
    const H = this.hit,
      c = this.c,
      a = this.k.armyNow(),
      L = [];
    if (H?.place) {
      const p = c.places.get(H.place),
        S = FOLK(p) || total(p.garrison) ? this.guards(p) : '';
      L.push(h('b', {}, p.name), h('div', {}, `${this.whose(this.owner(p))}${flag_of(c, p.id).sure ? '' : ', as far as you know'}.`));
      if (S) L.push(h('div', {}, p.owner === ME ? `${cap(S)}.` : `Guards: ${S}.`));
      const t = this.trouble.get(p.id);
      if (t) L.push(h('div', { style: 'color:#ffb79a' }, /[.?!]$/.test(t.text) ? t.text : t.text + '.'));
      if (cross_at(c) === p) L.push(h('div', {}, 'The cross on the robbers\u2019 map.'));
      if (this.view === 'goods' && gives(p)) L.push(h('div', {}, `Gives ${name_of(gives(p)).toLowerCase()}.`));
      if (this.view === 'unrest' && p.owner === ME && FOLK(p)) L.push(h('div', {}, `${calm_of(p)[2]}, ${Math.round(p.calm ?? 100)} of 100.`));
    } else if (H?.army) {
      const b = c.armies.get(H.army);
      if (b)
        L.push(
          h(
            'b',
            {},
            b.owner === ME
              ? b.name || 'Your army'
              : b.owner === 'robbers' || b.owner === 'rebels'
                ? c.who(b.owner)
                : `Soldiers of ${this.has_met(b.owner) ? this.who(b.owner) : 'a stranger'}`,
          ),
          h('div', {}, H.many > 1 ? `${H.many} armies stand together here.` : b.owner === ME ? cap(doing(c, b)) : `About ${strength(c, b).words}.`),
        );
    } else if (H?.fight) L.push(h('b', {}, 'A fight'), h('div', {}, 'Click it, then “Go there”.'));
    else if (H?.war) L.push(h('b', {}, 'War'), h('div', {}, `${this.name_(H.war.a)} against ${this.name_(H.war.b)}.`));
    if (this.way && a) L.push(h('i', {}, this.wayWords));
    this.tip.hidden = !L.length || !!this.ptr;
    if (L.length) {
      fill(this.tip, ...L);
      if (this.mouse) this.tipAt(this.mouse);
    }
  }
  name_(o) {
    return o === ME ? 'You' : this.has_met(o) ? this.who(o) : cap(KINGDOMS[o]?.people || 'strangers');
  }
  choose_(H) {
    this.pin = H;
    this.sheetIs = undefined;
    this.card.why = null;
    this.nameKey = this.sideKey = '';
    this.dirty = true;
    this.fillSide();
  }
  click(m) {
    const H = this.hit,
      n = performance.now();
    if (!H) return;
    if (way_aim()) {
      this.dirty = true;
      return way_aim().press(H.place);
    }
    if (this.aim) {
      this.aim = false;
      return this.order(m);
    }
    const id = H.place ?? H.army ?? H.fight ?? '',
      twice = this.last_ && this.last_.id === id && n - this.last_.t < 380 && Math.hypot(m.x - this.last_.m.x, m.y - this.last_.m.y) < 8;
    this.last_ = { id, t: n, m };
    if (twice && fog_at(this.c, H.p)) {
      this.ui.closeMenu();
      this.k.fly(H.p, H.place ? 46 : 40);
      if (H.place) this.ui.hud.showPlace(H.place);
      return;
    }
    this.g.sound.play('click', 0.4);
    const a = H.army && this.c.armies.get(H.army);
    if (a?.owner === ME) this.k.pick(a.id);
    else if (H.army && H.many > 2 && this.s < 1.6) this.look_at(H.p, 2);
    this.choose_(
      H.war
        ? { war: H.war, p: H.p }
        : H.fight
          ? { fight: H.fight, p: H.p }
          : H.army
            ? { army: H.army, p: H.p }
            : H.place
              ? { place: H.place, p: H.p }
              : { p: H.p },
    );
  }
  order(m) {
    const H = this.hit,
      a = this.k.armyNow();
    if (!H) return;
    if (!a) return void this.ui.say?.('Choose an army first: click it on the map.');
    if (H.army === a.id) return;
    const to = this.tile(m) ?? H.p;
    if (!fog_at(this.c, to) && !H.place) return void this.ui.say?.('Nobody knows the way there. Send a scout first.');
    this.k.send(H.fight ? H.p : to, { army: H.army, place: H.place }, () => {
      this.way = null;
      this.sideKey = '';
      this.dirty = true;
    });
  }

  // ----- every picture -----
  frame() {
    if (!this.live || !this.root.isConnected) return;
    if (map_age(age_now(this.c)) || this.drawn_ !== M_.n) {
      this.drawn_ = M_.n;
      this.fogIs = this.openIs = null;
      this.groundKey = this.nameKey = '';
      this.dirty = true;
    }
    const n = performance.now(),
      cam = this.g.stage.cam;
    cam.on = false;
    this.size();
    if (!this.W) return;
    const K = cam.keys,
      has = (...k) => k.some((c) => K.has(c)),
      x = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'),
      y = has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp'),
      dt = Math.min(0.05, (n - (this.last || n)) / 1000);
    if (x || y) {
      this.at.x += (x * dt * 680) / this.s;
      this.at.y += (y * dt * 680) / this.s;
      this.clampAt();
    }
    this.last = n;
    const M = earthMap(this.c.land);
    if (!M.done) {
      M.work(12);
      if (!M.done) return this.waiting();
      this.dirty = true;
    }
    if (this.wayT && n > this.wayT) {
      this.wayT = 0;
      this.ask_way();
    }
    const w = way_aim(),
      shown = w && [w.line, w.ok, w.from, w.to, w.fixed, w.kind]; // a new drawing only when the way that is being chosen changed
    if (shown?.some((v, i) => v !== this.aimed?.[i])) this.dirty = true;
    this.aimed = shown;
    if (!this.dirty && n < this.t) return;
    this.t = n + (this.c.fights.length ? 110 : 200);
    this.dirty = false;
    this.draw(n, M);
    this.clock();
    if (!this.sideKey || n > this.sideT) {
      this.sideT = n + 700;
      this.fillSide();
    }
  }
  waiting() {
    const x = this.x;
    x.setTransform(this.q, 0, 0, this.q, 0, 0);
    x.fillStyle = `rgb(${M_.paper})`;
    x.fillRect(0, 0, this.W, this.H);
    x.fillStyle = M_.ink;
    x.textAlign = 'center';
    x.font = `italic 20px ${M_.serif}`;
    x.fillText('The map is being drawn.', this.W / 2, this.H / 2);
  }
  // the way of the chosen army to what lies under the mouse
  ask_way() {
    const a = this.k.armyNow(),
      H = this.hit;
    if (!a || a.fight || !H || H.army === a.id || H.war || (!H.place && !fog_at(this.c, H.p))) return;
    const L = this.march({ p: H.p }, H.place && this.c.places.get(H.place), H.army && this.c.armies.get(H.army), a);
    this.wayWords = L.at(-1)?.textContent || '';
    this.dirty = true;
    this.drawTip();
  }
  draw(n, M) {
    const { c, x, q, W, H } = this;
    this.kk = clamp(this.s / 1.7, 0.78, 1.45);
    const m = fog_map(c),
      known = fog_rev(c);
    if (known !== this.fogIs) {
      this.fogIs = known;
      let k = 0;
      for (let i = 0; i < m.at.length; i++) if (m.at[i]) k = (k * 31 + i) | 0;
      if (k !== this.openIs) {
        this.openIs = k;
        if (!m.all) {
          let S = sheets_.get(c);
          if (S?.k !== k) sheets_.set(c, (S = { k, cv: this.bare_, seen: paper(c, this.bare_) }));
          this.bare_ = S.cv;
          this.seen_ = S.seen;
        }
        this.groundKey = this.nameKey = '';
      }
      if (!m.all) this.dusk(m);
    }
    if (n > (this.slowT || 0)) {
      this.slowT = n + 2000;
      this.wars_ = this.find_wars();
      this.trouble = new Map(
        empire_rows(c)
          .filter((r) => r.trouble && r.trouble.w >= 40)
          .map((r) => [r.id, r.trouble]),
      );
    }
    M.owned(c, (p) => this.owner(p), !this.at_);
    const gk = [this.view, M.key, m.all, this.wars_.map((w) => w.a + w.b), ways_key(c)].join('|'),
      rest = n - this.moved > REST && !this.ptr?.far,
      same = this.at_ && this.at_.x === this.at.x && this.at_.y === this.at.y && this.at_.s === this.s;
    if (!this.at_ || gk !== this.groundKey || (rest && !same)) {
      this.groundKey = gk;
      this.at_ = { x: this.at.x, y: this.at.y, s: this.s };
      this.ground(M, m);
      this.nameKey = '';
    } else if (!same) this.dirty = true; // drawn sharp again as soon as it rests
    const still = this.at_.x === this.at.x && this.at_.y === this.at.y && this.at_.s === this.s;
    if (still) {
      const near = [];
      for (const a of c.armies.values()) if (in_view(a)) near.push(Math.round((a.p.x * this.s) / 26) + ',' + Math.round((a.p.y * this.s) / 26));
      const nk = [
        this.view,
        near,
        M.key,
        this.pin?.place,
        [...this.trouble].map(([id, t]) => id + t.w),
        this.view === 'owners' ? '' : [...c.places.values()].map((p) => this.second(p)),
        this.view === 'unrest' ? this.k.mine().map((p) => calm_of(p)[0]) : '',
      ].join('|');
      if (nk !== this.nameKey) {
        this.nameKey = nk;
        this.lay(M);
      }
    }
    x.setTransform(1, 0, 0, 1, 0, 0);
    const sheet = (cv) => {
      if (still) return x.drawImage(cv, 0, 0);
      const k = this.s / this.at_.s,
        dx = (W / 2) * (1 - k) + (this.at_.x - this.at.x) * this.s,
        dy = (H / 2) * (1 - k) + (this.at_.y - this.at.y) * this.s;
      x.drawImage(cv, dx * q, dy * q, W * k * q, H * k * q);
    };
    if (!still) {
      x.fillStyle = `rgb(${M_.paper})`;
      x.fillRect(0, 0, W * q, H * q);
    }
    sheet(this.under);
    x.setTransform(q, 0, 0, q, 0, 0);
    if (!m.all) {
      const N = c.land.N,
        S = N * this.s;
      x.globalAlpha = this.view === 'armies' ? 0.62 : 0.24;
      x.imageSmoothingEnabled = true;
      x.drawImage(this.dim, this.X({ x: -N / 2, y: 0 }), this.Y({ x: 0, y: -N / 2 }), S, S);
      x.globalAlpha = 1;
    }
    this.eye();
    this.ways(n);
    x.setTransform(1, 0, 0, 1, 0, 0);
    sheet(this.names);
    x.setTransform(q, 0, 0, q, 0, 0);
    this.alive(n);
    this.ms = performance.now() - n;
  }
  // known land that nobody of yours looks at now
  dusk(m) {
    const cv = this.dim,
      g = cv.getContext('2d');
    if (cv.width !== m.w) {
      cv.width = m.w;
      cv.height = m.h;
    }
    const d = g.createImageData(m.w, m.h);
    for (let i = 0; i < m.at.length; i++) {
      [d.data[i * 4], d.data[i * 4 + 1], d.data[i * 4 + 2]] = M_.dusk;
      d.data[i * 4 + 3] = m.at[i] === 1 || (!m.at[i] && this.seen_?.[i]) ? 255 : 0;
    }
    g.putImageData(d, 0, 0);
  }

  // ----- the sheet below: ground, owners, signs of the land, bare paper -----
  ground(M, m) {
    if (!M?.done) return;
    const { c, q, W, H, s } = this,
      g = this.under.getContext('2d'),
      N = c.land.N,
      dot = 1 / s,
      x0 = this.X({ x: -N / 2, y: 0 }),
      y0 = this.Y({ x: 0, y: -N / 2 }),
      see = [-x0 / s, -y0 / s, (W - x0) / s, (H - y0) / s];
    g.setTransform(q, 0, 0, q, 0, 0);
    g.globalAlpha = 1;
    g.fillStyle = m.all ? M_.sea : `rgb(${M_.paper})`;
    g.fillRect(0, 0, W, H);
    g.save();
    g.beginPath();
    g.rect(x0, y0, N * s, N * s);
    g.clip();
    g.translate(x0, y0);
    g.scale(s, s);
    M.base(g);
    M.water(g, dot);
    M.fields(g, dot, see);
    M_.wash(g, 0, 0, N, N);
    const war = new Set(this.wars_.filter((w) => w.mine).map((w) => (w.a === ME ? w.b : w.a)));
    realms(
      g,
      M,
      c,
      {
        col: (o) => this.col(o),
        of: (p) => this.owner(p),
        mark: (o) => (o === ME ? 'you' : war.has(o) && this.view !== 'goods' && this.view !== 'unrest' ? 'war' : ''),
        wash: this.view === 'goods' ? 0.1 : this.view === 'unrest' ? 0.14 : 0.26,
      },
      dot,
    );
    M.lines(g, dot, s, M_.road2, M_.road);
    draw_ways(g, c, N / 2, dot, s);
    M.signs_in(g, s, see, M_.signs);
    if (s > 2.4) this.walls(g, N / 2);
    if (!m.all) {
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.drawImage(this.bare_, 0, 0, N, N);
    }
    g.restore();
    this.regions(g, m);
    if (!m.all) this.tales(g);
    this.rim(g, x0, y0, N * s);
  }
  // the names of the eight regions, wide and faint, where no castle stands
  regions(g, m) {
    this.wide = [];
    this.wide_paint = [];
    if (this.s > 2.6) return;
    const L = this.c.land,
      H = L.N / 2,
      big = clamp(9 + this.s * 13, 17, 34),
      sum = REGION_ORDER.map(() => [0, 0, 0]);
    for (let i = 0; i < m.at.length; i++) {
      if (!m.at[i]) continue;
      const x = (i % m.w) * m.size + 8,
        y = Math.floor(i / m.w) * m.size + 8,
        t = Math.min(L.N - 1, y) * L.N + Math.min(L.N - 1, x);
      if (L.coast[t] < 2) continue;
      const S = sum[L.region[t]];
      S[0] += x - H;
      S[1] += y - H;
      S[2]++;
    }
    const P = [...this.c.places.values()]
        .filter((p) => this.shown(p) && p.kind !== 'site')
        .map((p) => {
          const X = this.X(p.p),
            Y = this.Y(p.p),
            big_ = p.capital || p.kind === 'home' || p.kind === 'castle',
            half = label(p).length * 4.2; // and the name that will stand under it
          return {
            sign: [X - (big_ ? 34 : 14), Y - (big_ ? 34 : 9), X + (big_ ? 34 : 14), Y + (big_ ? 27 : 9)],
            name: [X - half, Y + (big_ ? 14 : 9), X + half, Y + (big_ ? 36 : 29)],
            seat: this.seat(p) ? [X - 70, Y - 46, X + 80, Y + 46] : null,
          };
        }),
      L_region = (l, q) => l.region[clamp(Math.round(q.y + H), 0, l.N - 1) * l.N + clamp(Math.round(q.x + H), 0, l.N - 1)];
    g.save();
    g.textAlign = 'left';
    g.font = `400 ${big}px ${M_.title}`;
    // your own region and every region where there is fighting keep their name, wherever it has to go
    const kept = new Set(
      [this.k.home(), ...(this.c.fights || []).map((f) => this.c.places.get(f.place)), ...(this.c.ops || []).filter((o) => !o.result).map((o) => this.c.places.get(o.to)), ...[...(this.trouble?.keys() || [])].map((id) => this.c.places.get(id))]
        .filter(Boolean)
        .map((p) => L_region(this.c.land, p.p)),
    );
    sum.forEach(([a, b, n], r) => {
      if (n < 14 && !kept.has(r)) return;
      if (!n) return;
      const words = REGIONS[REGION_ORDER[r]].name.replace(/^the /, '').toUpperCase().split(' '),
        gap = big * 0.2,
        long = (t) => [...t].reduce((v, ch) => v + g.measureText(ch).width + gap, -gap),
        high = big * 1.08;
      let best = null,
        cost = kept.has(r) ? 1e9 : (this.s < 1 ? 7 : 15) + 1e-6; // a spot that costs more is no spot: the name is left out
      // in one line or in two
      for (const L of words.length > 1 ? [[words.join(' ')], words] : [words]) {
        const w = Math.max(...L.map(long)),
          h = L.length * high;
        for (let dy = -12; dy <= 12; dy++)
          for (let dx = -12; dx <= 12; dx++) {
            const x = this.X({ x: a / n, y: 0 }) + dx * 20 - w / 2,
              y = this.Y({ x: 0, y: b / n }) + dy * 14 - h / 2,
              box = [x, y, x + w, y + h];
            if (x < 8 || y < 6 || x + w > this.W - 8 || y + h > this.H - 50) continue;
            let k = Math.abs(dx) * 0.3 + Math.abs(dy) * 0.25;
            for (const t of this.wide) if (over(t, box, 10)) k += 30;
            for (const n of this.was?.values() || []) if (over([n.x, n.y, n.x + n.w, n.y + n.h], box)) k += 100;
            // it only gets worse: a spot that is no better than the best is not looked at any further
            for (let i = 0; i < P.length && k < cost; i++) {
              const o = P[i];
              if (o.seat && over(o.seat, box)) k += 100; // the capital keeps its ground to itself
              // a region's name never lies over a place or its name: if there is no free spot it is left out
              if (over(o.sign, box)) k += 100;
              if (over(o.name, box)) k += 100;
            }
            if (k >= cost) continue;
            for (const u of [0, 0.5, 1])
              for (const v of [0.1, 0.9]) {
                const q = this.at_tile(x + w * u, y + h * v);
                if (!fog_at(this.c, q)) k += 4;
                else if (L_region(this.c.land, q) !== r) k += 3;
              }
            if (k < cost) {
              cost = k;
              best = { box, L, w };
            }
          }
      }
      if (!best) return;
      this.wide.push(best.box);
      // drawn with the names, and only where no name and no sign lies
      this.wide_paint.push([
        kept.has(r) ? null : best.box,
        (g) => {
          g.textAlign = 'left';
          g.font = `400 ${big}px ${M_.title}`;
          best.L.forEach((t, i) => {
            let x = best.box[0] + (best.w - long(t)) / 2;
            const y = best.box[1] + high * (i + 0.82);
            for (const ch of t) {
              g.fillStyle = M_.faint2;
              g.fillText(ch, x + 1, y + 1.2);
              g.fillStyle = M_.faint;
              g.fillText(ch, x, y);
              x += g.measureText(ch).width + gap;
            }
          });
        },
      ]);
    });
    g.restore();
  }
  at_tile(x, y) {
    return { x: (x - this.W / 2) / this.s + this.at.x, y: (y - this.H / 2) / this.s + this.at.y };
  }
  // what traders tell of the lands nobody has seen, with a small drawing over it
  tales(g) {
    g.save();
    g.font = `italic 15px ${M_.serif}`;
    g.textAlign = 'center';
    const taken = [],
      N2 = this.c.land.N / 2,
      F = [
        Math.max(6, this.X({ x: -N2, y: 0 }) + 8),
        Math.max(6, this.Y({ x: 0, y: -N2 }) + 8),
        Math.min(this.W - 6, this.X({ x: N2, y: 0 }) - 8),
        Math.min(this.H - 50, this.Y({ x: 0, y: N2 }) - 8),
      ];
    for (const r of rumours(this.c)) {
      const lines = [];
      let l = '';
      for (const w of r.text.split(' ')) {
        if (l && g.measureText(l + ' ' + w).width > 178) {
          lines.push(l);
          l = w;
        } else l += (l ? ' ' : '') + w;
      }
      lines.push(l);
      const wide = Math.max(...lines.map((t) => g.measureText(t).width)) + 14,
        high = lines.length * 18 + 46;
      let spot = null;
      for (const [dx, dy] of [
        [0, 0],
        [0, -40],
        [0, 40],
        [-50, 0],
        [50, 0],
        [-90, -30],
        [90, 30],
        [-90, 40],
        [90, -40],
        [0, -90],
        [0, 90],
      ]) {
        let x = this.X(r.p) + dx;
        const y = this.Y(r.p) + dy;
        if (x > F[0] - 60 && x < F[2] + 60) x = clamp(x, F[0] + wide / 2, F[2] - wide / 2);
        const b = [x - wide / 2, y - 50, x + wide / 2, y + high - 46];
        if (b[0] < F[0] - 1 || b[1] < F[1] || b[2] > F[2] + 1 || b[3] > F[3] || taken.some((t) => over(t, b, 6))) continue;
        let bad = false;
        for (let i = 0; i <= 4 && !bad; i++)
          for (let j = 0; j <= 4; j++) if (fog_at(this.c, this.at_tile(b[0] + ((b[2] - b[0]) * i) / 4, b[1] + ((b[3] - b[1]) * j) / 4))) bad = true;
        if (bad) continue;
        spot = [x, y];
        taken.push(b);
        break;
      }
      if (!spot) continue;
      this.doodle(g, r.id, spot[0], spot[1] - 14);
      g.fillStyle = M_.second;
      lines.forEach((t, i) => g.fillText(t, spot[0], spot[1] + 8 + i * 18));
    }
    g.restore();
  }
  doodle(g, id, x, y) {
    const L = { ...REGION_LOOK[id], rock: '#e2d2a8' },
      put = (what, dx, dy, s, u = 0.4) => SIGN[what](g, x + dx, y + dy, s, u, L);
    g.save();
    g.globalAlpha = 0.72;
    if (id === 'stone' || id === 'frost' || id === 'ember') {
      put('peak', -17, 0, 2.3, 0.7);
      put('peak', 16, 0, 2.6, 0.3);
      put('peak', 0, 4, 2.2, 0.55);
      if (id === 'ember') {
        g.strokeStyle = M_.second;
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(14, 0);
        for (const d of [0, 4]) {
          g.moveTo(x + 14 + d, y - 24);
          g.bezierCurveTo(x + 8 + d, y - 30, x + 22 + d, y - 32, x + 15 + d, y - 38);
        }
        g.stroke();
      }
    } else {
      const t = L.tree;
      put(t, -18, 2, 3.2, 0.7);
      put(t, 19, 1, 3.4, 0.45);
      put(t, -8, 5, 2.9, 0.62);
      put(L.bare === 'grass' ? 'grass' : L.bare, 6, 6, 3.4);
      if (id === 'sea') {
        g.strokeStyle = M_.second;
        g.fillStyle = '#f7ecc9';
        g.lineWidth = 1.3;
        g.beginPath();
        g.moveTo(x - 9, y - 7);
        g.quadraticCurveTo(x, y, x + 11, y - 7);
        g.closePath();
        g.moveTo(x, y - 8);
        g.lineTo(x, y - 27);
        g.quadraticCurveTo(x + 12, y - 18, x, y - 11);
        g.fill();
        g.stroke();
      }
    }
    g.restore();
  }
  // a measured edge, and what is drawn on the table beside the land
  rim(g, x0, y0, S) {
    const { W, H } = this;
    if (x0 > -20 || y0 > -20 || x0 + S < W + 20 || y0 + S < H + 20) {
      g.strokeStyle = M_.ink;
      g.lineWidth = 1.5;
      g.strokeRect(x0 - 1, y0 - 1, S + 2, S + 2);
      g.lineWidth = 1;
      g.strokeRect(x0 - 7, y0 - 7, S + 14, S + 14);
      g.fillStyle = M_.ink;
      const st = S / 62;
      for (let i = 0; i < 62; i += 2) {
        g.fillRect(x0 + i * st, y0 - 6, st, 4);
        g.fillRect(x0 + i * st, y0 + S + 2, st, 4);
        g.fillRect(x0 - 6, y0 + i * st, 4, st);
        g.fillRect(x0 + S + 2, y0 + i * st, 4, st);
      }
    }
    if (x0 > 84) {
      const bare = [0, 0, x0 - 9, H];
      g.save();
      g.fillStyle = `rgb(${M_.paper})`;
      g.fillRect(...bare);
      g.fillRect(x0 + S + 9, 0, W, H);
      this.H -= 128; // the buttons stand below
      this.margin(g, x0);
      this.H += 128;
      // a later map has no serpents: a steamer and an aeroplane, then a liner and a satellite
      if (this.c.full && this.c.age_of('you') > 2) {
        this.new_things(g, x0, S);
        g.restore();
      } else {
      this.serpent(g, x0 + S + 9 + (W - x0 - S - 9) / 2, H * 0.3, clamp((W - x0 - S) / 110, 0.6, 1.3));
      this.ship(g, (x0 - 9) / 2, H * 0.22, clamp(x0 / 120, 0.6, 1.2));
      g.restore();
      }
    }
    const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.5, W / 2, H / 2, Math.hypot(W, H) * 0.58);
    v.addColorStop(0, 'rgba(90,50,12,0)');
    v.addColorStop(1, 'rgba(72,38,8,.36)');
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
  }
  new_things(g, x0, S) {
    const { W, H } = this,
      age = this.c.age_of('you'),
      put = (x, y, k, f) => {
        g.save();
        g.translate(x, y);
        g.scale(k, k);
        g.lineWidth = 1.5;
        g.lineJoin = g.lineCap = 'round';
        g.strokeStyle = M_.ink;
        f();
        g.restore();
      },
      shape = (fill, ...a) => {
        g.beginPath();
        for (let i = 0; i < a.length; i += 2) i ? g.lineTo(a[i], a[i + 1]) : g.moveTo(a[0], a[1]);
        g.closePath();
        g.fillStyle = fill;
        g.fill();
        g.stroke();
      },
      col = KINGDOMS[this.c.me].look.hex[0];
    put((x0 - 9) / 2, H * 0.22, clamp(x0 / 120, 0.6, 1.2), () => {
      // a ship with funnels; from the modern age on white and without smoke
      const n = age > 4 ? 2 : 3;
      shape('#efe6cd', -22, -6, 24, -6, 22, 4, -26, 4);
      if (age > 4) shape('#efe6cd', -14, -14, 16, -14, 20, -6, -18, -6);
      for (let i = 0; i < n; i++) {
        const x = -14 + i * (age > 4 ? 16 : 12);
        shape(col, x, age > 4 ? -26 : -24, x + 7, age > 4 ? -26 : -24, x + 7, age > 4 ? -14 : -6, x, age > 4 ? -14 : -6);
        if (age > 4) continue;
        g.beginPath();
        g.moveTo(x + 4, -27);
        g.quadraticCurveTo(x - 4, -36, x - 14, -34);
        g.stroke();
      }
      shape(age > 4 ? '#dfe5e4' : '#6e6258', -38, 4, 40, 4, 30, 18, -32, 18);
      g.beginPath();
      g.moveTo(-34, 11);
      g.lineTo(35, 11);
      g.stroke();
    });
    put(x0 + S + 9 + (W - x0 - S - 9) / 2, H * 0.3, clamp((W - x0 - S) / 110, 0.6, 1.3), () => {
      g.rotate(-0.22);
      if (age > 5) {
        for (const s of [-1, 1]) {
          shape('#5f86a8', s * 10, -7, s * 42, -7, s * 42, 7, s * 10, 7);
          for (const x of [18, 26, 34]) {
            g.beginPath();
            g.moveTo(s * x, -7);
            g.lineTo(s * x, 7);
            g.stroke();
          }
        }
        shape('#efe6cd', -10, -11, 10, -11, 10, 11, -10, 11);
        g.beginPath();
        g.arc(0, 17, 8, Math.PI, 0);
        g.stroke();
      } else if (age > 3) {
        shape('#efe6cd', -40, -2, -30, -6, 30, -5, 42, 0, 30, 5, -30, 4);
        shape(col, -4, 2, 12, 2, -8, 26, -16, 26);
        shape(col, -4, -4, 12, -4, -4, -20, -10, -20);
        shape(col, -38, -4, -28, -5, -36, -17, -42, -17);
      } else {
        g.beginPath();
        g.ellipse(0, -10, 22, 25, 0, 0, TAU);
        g.fillStyle = '#efe6cd';
        g.fill();
        g.stroke();
        g.beginPath();
        g.ellipse(0, -10, 9, 25, 0, 0, TAU);
        g.stroke();
        for (const s of [-1, 1]) {
          g.beginPath();
          g.moveTo(s * 13, 10);
          g.lineTo(s * 5, 26);
          g.stroke();
        }
        shape('#a9763e', -6, 26, 6, 26, 5, 35, -5, 35);
      }
    });
  }
  serpent(g, x, y, k) {
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    g.strokeStyle = M_.ink;
    g.fillStyle = '#b9c4a4';
    g.lineWidth = 1.5;
    g.lineJoin = g.lineCap = 'round';
    for (const [a, r] of [
      [-22, 12],
      [4, 10],
      [25, 7],
    ]) {
      g.beginPath();
      g.arc(a, 14, r, Math.PI, 0);
      g.arc(a, 14, r - 5.5, 0, Math.PI, true);
      g.closePath();
      g.fill();
      g.stroke();
    }
    g.beginPath();
    g.moveTo(-41, 14);
    g.bezierCurveTo(-44, -4, -34, -18, -44, -27);
    g.bezierCurveTo(-52, -32, -56, -22, -51, -19);
    g.lineTo(-45, -19);
    g.bezierCurveTo(-42, -10, -50, 0, -48, 14);
    g.closePath();
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(35, 14);
    g.quadraticCurveTo(43, 8, 41, -2);
    g.lineTo(47, 3);
    g.lineTo(52, -1);
    g.quadraticCurveTo(50, 10, 41, 14);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = M_.ink;
    g.beginPath();
    g.arc(-48, -24, 1.4, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(48,84,98,.7)';
    g.lineWidth = 1.2;
    g.beginPath();
    for (const [a, b, l] of [
      [-56, 17, 18],
      [-30, 19, 22],
      [2, 17, 20],
      [28, 19, 24],
      [-14, 25, 26],
    ]) {
      g.moveTo(a, b);
      g.quadraticCurveTo(a + l * 0.25, b - 3, a + l * 0.5, b);
      g.quadraticCurveTo(a + l * 0.75, b + 3, a + l, b);
    }
    g.stroke();
    g.restore();
  }
  ship(g, x, y, k) {
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    g.lineWidth = 1.5;
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = M_.ink;
    g.fillStyle = '#a9763e';
    g.beginPath();
    g.moveTo(-32, 8);
    g.lineTo(-29, -3);
    g.lineTo(-20, -3);
    g.lineTo(-18, 4);
    g.lineTo(20, 4);
    g.lineTo(25, -5);
    g.lineTo(33, -5);
    g.quadraticCurveTo(29, 20, 18, 20);
    g.lineTo(-20, 20);
    g.quadraticCurveTo(-29, 18, -32, 8);
    g.closePath();
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(-26, 12);
    g.lineTo(27, 12);
    g.moveTo(0, 4);
    g.lineTo(0, -48);
    g.stroke();
    g.fillStyle = '#f7ecc9';
    g.beginPath();
    g.moveTo(-20, -38);
    g.lineTo(20, -38);
    g.quadraticCurveTo(29, -20, 21, -4);
    g.quadraticCurveTo(0, -9, -21, -4);
    g.quadraticCurveTo(-13, -20, -20, -38);
    g.closePath();
    g.fill();
    g.stroke();
    const L = KINGDOMS[this.c.me].look;
    g.fillStyle = L.hex[0];
    draw_sign(g, L.sign, 2, -21, 10);
    g.beginPath();
    g.moveTo(0, -48);
    g.lineTo(15, -44);
    g.lineTo(0, -40);
    g.fill();
    g.stroke();
    g.strokeStyle = 'rgba(48,84,98,.7)';
    g.lineWidth = 1.2;
    g.beginPath();
    for (const [a, b] of [
      [-44, 22],
      [-20, 26],
      [6, 23],
      [28, 25],
    ]) {
      g.moveTo(a, b);
      g.quadraticCurveTo(a + 5, b - 4, a + 10, b);
      g.quadraticCurveTo(a + 15, b + 4, a + 20, b);
    }
    g.stroke();
    g.restore();
  }

  // ----- the sheet above: places and names -----
  second(p) {
    if (!this.shown(p)) return '';
    const c = this.c,
      mine = this.owner(p) === ME;
    if (this.view === 'armies')
      return !FOLK(p) || (p.kind === 'ruin' && !total(p.garrison)) || (this.s < 1.15 && !mine && p.kind === 'village') ? '' : this.guards(p);
    if (this.view === 'goods') {
      if (mine && FOLK(p)) {
        if (!joined(c, p)) return 'cut off';
        const g = ['food', 'wood', 'stone', 'iron', 'gold'].filter((k) => (p.flow?.[k] || 0) >= 1).sort((a, b) => p.flow[b] - p.flow[a])[0];
        if (g) return `+${Math.round(p.flow[g])} ${g}`;
      }
      const d = this.digs?.get(p.id);
      return d ? name_of(d).toLowerCase() : gives(p) ? name_of(gives(p)).toLowerCase() : '';
    }
    if (this.view === 'unrest') return mine && FOLK(p) && (p.calm ?? 100) < 75 ? calm_of(p)[2].toLowerCase() : '';
    return '';
  }
  font(p, two) {
    if (two) return `italic 14px ${M_.serif}`;
    if (this.seat(p)) return `400 ${this.s < 1.15 ? 18 : 21}px ${M_.title}`;
    if (p.kind === 'castle' || p.kind === 'home') return `700 ${this.s < 1.15 ? 14 : 16}px ${M_.serif}`;
    return `${p.kind === 'village' ? '600' : 'italic'} ${this.s < 1.9 ? 14 : 15}px ${M_.serif}`;
  }
  lay(M) {
    const { c, q, W, H } = this,
      g = this.names.getContext('2d'),
      k = this.kk,
      N2 = c.land.N / 2,
      L = [];
    this.digs = new Map(this.view === 'goods' ? deposits_of(c).map((d) => [d.place.id, d.key]) : []);
    g.setTransform(q, 0, 0, q, 0, 0);
    g.clearRect(0, 0, W, H);
    g.lineJoin = 'round';
    for (const p of c.places.values()) {
      if (!this.shown(p)) continue;
      const x = this.X(p.p),
        y = this.Y(p.p),
        R = this.rank(p);
      if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
      const cap_ = this.seat(p),
        big = cap_ || p.kind === 'home' || p.kind === 'castle',
        o = this.owner(p),
        small = R < 1,
        kk = k * (cap_ ? 1.22 : 1),
        q_ = { id: p.id, p, x, y, o, R, big, cap: cap_, k: kk, small, r: small ? 5 : (p.kind === 'site' ? 11 : big ? 14 : 11) * kk };
      q_.up = big ? (o ? 34 : 20) * kk : undefined;
      if (this.view === 'goods' && !big && (gives(p) || this.digs.has(p.id))) {
        q_.plaque = this.digs.get(p.id) || gives(p);
        q_.r = 10;
        q_.up = 10;
      }
      if (R >= 1) {
        g.font = this.font(p);
        const w = g.measureText(label(p)).width + 6,
          two = this.second(p),
          h1 = cap_ ? 21 : 17;
        g.font = this.font(p, 1);
        const w2 = two ? g.measureText(two).width + 6 : 0;
        q_.two = two;
        q_.h1 = h1;
        q_.opt = R < 2;
        q_.rank =
          (cap_ ? 0 : big ? 1 : p.kind === 'village' ? 3 : 4) -
          (o === ME ? 1.5 : 0) -
          (this.pin?.place === p.id ? 5 : 0) -
          (this.trouble.has(p.id) ? 0.5 : 0);
        q_.forms = two
          ? [
              [Math.max(w, w2), h1 + 14],
              [w, h1],
            ]
          : [[w, h1]];
      } else {
        q_.forms = [];
        q_.opt = true;
        q_.rank = 9;
      }
      L.push(q_);
    }
    const wars =
        this.view === 'owners' || this.view === 'armies'
          ? this.wars_.map((w) => [this.X(w.p) - 15, this.Y(w.p) - 15, this.X(w.p) + 15, this.Y(w.p) + 15])
          : [],
      soft = [...(this.wide || []), ...(this.wide || []), ...wars, ...wars, ...wars, [0, H - 92, 128, H], [W - 170, H - 52, W, H]],
      left = this.X({ x: -N2, y: 0 }),
      right = this.X({ x: N2, y: 0 }),
      frame = left > 84;
    for (const a of c.armies.values())
      if (in_view(a)) {
        let x = this.X(a.p),
          y = this.Y(a.p);
        const at = L.find((o) => !o.small && Math.hypot(o.x - x, o.y - y) < 18 * k);
        if (at) {
          x = at.x + 31 * Math.max(0.85, k);
          y = at.y - 3;
        }
        soft.push([x - 20, y - 14, x + 20, y + 14]);
      }
    const s = this.s,
      at = this.at,
      T = (v, w, o) => (v - w / 2) / s + o + N2,
      out = place_names(L, {
        box: frame ? [left + 2, 4, right - 2, H - 4] : [4, 4, W - 4, H - 4],
        road: (a, b, d, e) => M.on_road(T(a, W, at.x), T(b, H, at.y), T(d, W, at.x), T(e, H, at.y)) * 0.6,
        soft,
        was: this.was,
      });
    this.was = out;
    this.lost = L.filter((q) => !q.opt && !out.has(q.id)).map((q) => q.id);
    const taken = [...[...out.values()].map((n) => [n.x, n.y, n.x + n.w, n.y + n.h]), ...L.map((o) => [o.x - o.r, o.y - (o.up ?? o.r), o.x + o.r, o.y + o.r])];
    g.save();
    for (const [box, paint] of this.wide_paint || []) if (!box || !taken.some((t) => over(t, box))) paint(g);
    g.restore();
    // how calm your places are: a glow under each
    if (this.view === 'unrest')
      for (const o of L)
        if (o.o === ME && FOLK(o.p)) {
          const r = clamp(34 * s, 22, 90),
            f = g.createRadialGradient(o.x, o.y, 0, o.x, o.y, r);
          f.addColorStop(0, calm_of(o.p)[1] + 'e6');
          f.addColorStop(0.55, calm_of(o.p)[1] + '8c');
          f.addColorStop(1, calm_of(o.p)[1] + '00');
          g.fillStyle = f;
          g.fillRect(o.x - r, o.y - r, 2 * r, 2 * r);
        }
    for (const o of L.sort((a, b) => a.y - b.y)) {
      const p = o.p,
        col = o.o ? colOf(c, o.o) : FREE;
      if (o.plaque) plaque(g, o.plaque, o.x, o.y, 9.5, col);
      else if (o.small) {
        g.lineWidth = 1.2;
        g.strokeStyle = '#2a1708';
        g.fillStyle = col;
        g.beginPath();
        if (p.kind === 'site') {
          const r = o.o === ME ? 3.6 : 2.8;
          g.moveTo(o.x, o.y - r);
          g.lineTo(o.x + r, o.y);
          g.lineTo(o.x, o.y + r);
          g.lineTo(o.x - r, o.y);
          g.closePath();
        } else if (p.kind === 'ruin') g.rect(o.x - 3, o.y - 3, 6, 6);
        else {
          g.moveTo(o.x - 4.6, o.y - 0.6);
          g.lineTo(o.x, o.y - 5);
          g.lineTo(o.x + 4.6, o.y - 0.6);
          g.lineTo(o.x + 3.4, o.y - 0.6);
          g.lineTo(o.x + 3.4, o.y + 3.6);
          g.lineTo(o.x - 3.4, o.y + 3.6);
          g.lineTo(o.x - 3.4, o.y - 0.6);
          g.closePath();
        }
        g.fill();
        g.stroke();
      } else {
        sign(g, c, p, o.x, o.y, o.k, col);
        if (o.big && o.o) flag(g, c, o.o, o.x, o.y - 11 * o.k, (o.cap ? 25 : 21) * o.k);
      }
    }
    for (const o of L) {
      const t = this.trouble.get(o.id);
      if (t) trouble_mark(g, o.x + (o.small ? 7 : 13 * o.k), o.y - (o.small ? 7 : 11 * o.k), t.w >= 70 ? '#c22b16' : '#d98a1c');
    }
    for (const o of L) {
      const b = out.get(o.id);
      if (!b) continue;
      const p = o.p,
        cx = b.x + b.w / 2,
        mine = o.o === ME;
      if (b.away) {
        g.strokeStyle = M_.ink;
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(clamp(o.x, b.x + 4, b.x + b.w - 4), b.y > o.y ? b.y + 1 : b.y + b.h - 2);
        g.lineTo(o.x, b.y > o.y ? o.y + o.r : o.y - (o.up ?? o.r));
        g.stroke();
      }
      const say = (t, y, ink) => {
        g.strokeStyle = M_.halo;
        g.lineWidth = 4;
        g.strokeText(t, cx, y);
        g.fillStyle = ink;
        g.fillText(t, cx, y);
      };
      g.textAlign = 'center';
      g.font = this.font(p);
      say(label(p), b.y + o.h1 - 4, mine ? M_.mine : M_.name);
      if (o.two && b.form === 0) {
        g.font = this.font(p, 1);
        say(o.two, b.y + o.h1 + 10, this.view === 'unrest' && (p.calm ?? 100) < 50 ? M_.bad : M_.second);
      }
    }
  }

  // ----- what moves -----
  ways(n) {
    const { c, k, x, kk } = this,
      beat = Math.sin(n / 230),
      sel = k.armyNow(),
      goods = this.view === 'goods';
    for (const p of k.mine()) if (p.siege || threats(c, p).length) this.ring(p.p, (19 + beat * 2.5) * Math.max(0.9, kk), '#e0391f');
    if (goods || this.s > 1.5)
      for (const t of c.carts.values()) {
        if (t.owner !== ME && fog_at(c, t.p) !== 2) continue;
        if (goods && t.owner === ME && t.path?.length) this.line([t.p, ...t.path], '#2f5fa8aa', 1.8, [2, 5]);
        cart(x, this.X(t.p), this.Y(t.p), t.owner === ME ? '#3f7fd6' : colOf(c, t.owner), goods ? 1.1 : 0.8);
      }
    for (const a of c.armies.values()) {
      if (a.owner !== ME || a.fight || !a.path?.length) continue;
      const P = [a.p, ...a.path];
      this.line(P, 'rgba(255,248,220,.9)', a === sel ? 5 : 4);
      this.line(P, '#2455a0', a === sel ? 2.6 : 1.8, [7, 5]);
    }
    if (this.way && sel) {
      this.line(this.way.pts, 'rgba(60,30,8,.8)', 5.4);
      this.line(this.way.pts, '#ffd766', 3, [8, 5]);
    }
    const L = way_aim();
    if (L) {
      if (L.line) {
        this.line(L.line, 'rgba(60,30,8,.85)', 6);
        this.line(L.line, L.ok ? '#8df08a' : L.ans?.wait ? '#ffd766' : '#ff7a5c', 3.4, [9, 5]);
      }
      if (L.from) this.ring(c.places.get(L.from).p, 22 * Math.max(0.85, kk), '#8df08a', 3.4);
    }
    // where the groups of a great attack come together before they march on
    for (const o of c.ops || []) {
      const M = !o.result && o.by === ME && !o.gone && o.stage === 'march' && o.meet?.place && o.meet,
        q = M && c.places.get(M.place);
      if (!q) continue;
      const X = this.X(q.p),
        Y = this.Y(q.p),
        L = o.armies.map((id) => c.armies.get(id)).filter(Boolean),
        t = `They meet here: ${L.filter((a) => Math.hypot(a.p.x - M.p.x, a.p.y - M.p.y) < 16).length} of ${L.length}`;
      this.ring(q.p, (24 + beat * 2) * Math.max(0.85, kk), '#2455a0', 3);
      x.font = `700 14px ${M_.serif}`;
      x.textAlign = 'center';
      x.lineWidth = 4;
      x.strokeStyle = 'rgba(255,248,220,.95)';
      x.strokeText(t, X, Y + 40);
      x.fillStyle = '#17396d';
      x.fillText(t, X, Y + 40);
    }
    const H = this.hit,
      P = this.pin;
    if (H?.place && H.place !== P?.place) this.ring(H.p, 19 * Math.max(0.85, kk), '#ffe08a', 2.4);
    if (P?.place) this.ring(P.p, 22 * Math.max(0.85, kk), '#ffd766', 3.4);
    else if (P && !P.army && !P.fight && !P.war) {
      const X = this.X(P.p),
        Y = this.Y(P.p);
      x.fillStyle = '#a3200f';
      x.strokeStyle = '#fff3d0';
      x.lineWidth = 1.6;
      x.beginPath();
      x.moveTo(X, Y);
      x.bezierCurveTo(X - 3, Y - 8, X - 9, Y - 10, X - 9, Y - 17);
      x.arc(X, Y - 17, 9, Math.PI, 0);
      x.bezierCurveTo(X + 9, Y - 10, X + 3, Y - 8, X, Y);
      x.fill();
      x.stroke();
    }
  }
  // armies that stand close together become one shield
  heaps() {
    const L = [...this.c.armies.values()].filter((a) => in_view(a) && !a.fight).sort((a, b) => (b.owner === ME) - (a.owner === ME) || a.id - b.id),
      sel = this.k.armyNow(),
      out = [];
    for (const a of L) {
      const X = this.X(a.p),
        Y = this.Y(a.p);
      if (X < -20 || Y < -20 || X > this.W + 20 || Y > this.H + 20) continue;
      const e = a === sel ? null : out.find((o) => o.owner === a.owner && o.of[0] !== sel && Math.hypot(o.X - X, o.Y - Y) < 30);
      if (e) e.of.push(a);
      else out.push({ owner: a.owner, X, Y, of: [a] });
    }
    return out;
  }
  alive(n) {
    const { c, k, x, kk } = this,
      beat = Math.sin(n / 230),
      sel = k.armyNow(),
      used = [],
      names = [...this.was.values()].map((b) => [b.x + 3, b.y + 2, b.x + b.w - 3, b.y + b.h - 2]),
      room = (X, Y) => [used, names].some((l) => l.some((b) => over([X - 17, Y - 12, X + 17, Y + 12], b))),
      P = [...c.places.values()].filter((p) => this.shown(p) && this.rank(p) >= 1);
    this.boxes = [];
    for (const w of this.view === 'owners' || this.view === 'armies' ? this.wars_ : []) {
      let X = this.X(w.p),
        Y = this.Y(w.p);
      for (const [dx, dy] of [
        [0, 0],
        [0, -26],
        [26, 0],
        [-26, 0],
        [0, 26],
        [26, -26],
        [-26, -26],
      ])
        if (!room(X + dx, Y + dy)) {
          X += dx;
          Y += dy;
          break;
        }
      const r = (w.mine ? 14 + beat : 12) * Math.max(0.9, kk);
      if (X < 0 || Y < 0 || X > this.W || Y > this.H) continue;
      x.fillStyle = w.mine ? 'rgba(190,36,16,.95)' : 'rgba(112,60,36,.92)';
      x.strokeStyle = w.mine ? '#ffe7a0' : '#2a0d06';
      x.lineWidth = 2;
      x.beginPath();
      x.arc(X, Y, r, 0, TAU);
      x.fill();
      x.stroke();
      swords(x, X, Y, r / 18);
      const box = [X - r, Y - r, X + r, Y + r];
      used.push(box);
      this.boxes.push({ box, war: w, p: w.p });
    }
    const quiet = this.view === 'goods' || this.view === 'unrest';
    for (const o of this.heaps().reverse()) {
      if (quiet && o.owner !== ME && !c.hostile(o.owner, ME)) continue;
      let { X, Y } = o;
      const x1 = X,
        y1 = Y,
        a = o.of[0];
      for (const p of P)
        if (Math.hypot(this.X(p.p) - X, this.Y(p.p) - Y) < 18 * kk) {
          X = this.X(p.p) + 31 * Math.max(0.85, kk);
          Y = this.Y(p.p) - 3;
          break;
        }
      // the nearest free spot round the army; a line leads to the dot where it really stands
      for (const [dx, dy] of ROUND)
        if (!room(X + dx, Y + dy)) {
          X += dx;
          Y += dy;
          break;
        }
      if (Math.hypot(X - x1, Y - y1) > 14) {
        for (const [col, w] of [
          ['rgba(255,247,222,.9)', 5],
          ['#1d1007', 2.2],
        ]) {
          x.strokeStyle = x.fillStyle = col;
          x.lineWidth = w;
          x.beginPath();
          x.moveTo(x1, y1);
          x.lineTo(X, Y);
          x.stroke();
          x.beginPath();
          x.arc(x1, y1, 2 + w / 2, 0, TAU);
          x.fill();
        }
      }
      const f = o.of.length === 1 ? faces(a) : null,
        S = o.of.map((b) => strength(c, b)),
        men = S.reduce((v, s) => v + (s.n || 0), 0),
        foe = o.owner !== ME && c.hostile(o.owner, ME),
        box = token(x, X, Y, {
          words: (S.every((s) => s.sure) ? '' : '~') + men,
          col: colOf(c, o.owner),
          to: f ? Math.atan2(f.y - a.p.y, f.x - a.p.x) : null,
          chosen: a === sel || (this.pin?.army && o.of.some((b) => b.id === this.pin.army)),
          many: o.of.length,
          foe,
        });
      used.push(box);
      this.boxes.push({ box, army: a.id, many: o.of.length, p: a.p });
    }
    const X = cross_at(c);
    if (X) {
      const r = 11 * Math.max(0.9, kk),
        a = this.X(X.p),
        b = this.Y(X.p);
      for (const [w, col] of [
        [r * 0.85, 'rgba(255,241,205,.9)'],
        [r * 0.42, '#b3201a'],
      ]) {
        x.strokeStyle = col;
        x.lineWidth = w;
        x.lineCap = 'round';
        x.beginPath();
        x.moveTo(a - r, b - r * 0.85);
        x.lineTo(a + r, b + r * 0.9);
        x.moveTo(a + r * 0.9, b - r);
        x.lineTo(a - r * 0.95, b + r);
        x.stroke();
      }
      x.lineCap = 'butt';
    }
    // your scouts on their way: a small hooded head that moves, and where he is bound
    for (const s of scouts_of(c, ME)) {
      const X = this.X(s.p),
        Y = this.Y(s.p),
        to = c.places.get(s.target)?.p;
      if (to && !s.back) this.line([s.p, to], 'rgba(36,85,160,.75)', 1.6, [2, 5]);
      scout_mark(x, X, Y, Math.max(0.9, kk));
    }
    for (const f of c.fights) {
      const mine = f.owner?.includes(ME);
      if (!mine && fog_at(c, f.p) !== 2) continue;
      const X = this.X(f.p),
        Y = this.Y(f.p),
        r = (15 + beat * 2) * Math.max(0.9, kk);
      x.fillStyle = mine ? 'rgba(226,60,20,.95)' : 'rgba(150,84,40,.9)';
      x.strokeStyle = '#2a0d06';
      x.lineWidth = 2;
      x.beginPath();
      for (let i = 0; i < 16; i++) {
        const u = (i * Math.PI) / 8,
          e = i % 2 ? r * 0.78 : r * 1.25;
        i ? x.lineTo(X + Math.cos(u) * e, Y + Math.sin(u) * e) : x.moveTo(X + e, Y);
      }
      x.closePath();
      x.fill();
      x.stroke();
      swords(x, X, Y, 0.62);
      this.boxes.push({ box: [X - r, Y - r, X + r, Y + r], fight: f.id, p: f.p });
    }
  }

  // ----- beside the map -----
  drawSide() {}
  drawList() {}
  fillSide() {
    if (!this.live) return;
    const P = this.pin;
    if (P && (P.place || P.army || !(P.war || P.fight))) {
      const b = P.army && this.c.armies.get(P.army);
      if (!P.army || (b && in_view(b))) {
        if (this.card.show(P.place ? { place: P.place } : P.army ? { army: P.army } : { p: P.p }, this.sheetIs)) {
          const a = this.k.armyNow(),
            go = fog_at(this.c, P.p) && !b?.fight
              ? btn('Go there', 'parch', { ic: 'map', icSize: 17, cls: 'pline', tip: 'Or click twice', n: 'map-go' }, () => this.leave_to(P))
              : null,
            road = P.place && this.c.places.get(P.place)?.owner === ME && can_order(this.c),
            key = 'card' + JSON.stringify(P) + (a?.id || '') + (a?.name || '') + this.aim + road + !!go;
          if (key !== this.sideKey) {
            this.sideKey = key;
            fill(
              this.inner,
              this.card.el,
              go,
              road
                ? btn('Road to...', 'parch', { ic: 'road', icSize: 17, cls: 'pline', tip: 'Then press the other place', n: 'map-road' }, () =>
                    way_begin(this.ui, best_road(this.c), P.place),
                  )
                : null,
              a && P.army !== a.id
                ? h('div.pmapnote', {}, `Right click on the map sends ${a.name || 'your army'} there.`)
                : a
                  ? h('div.pmapnote', {}, this.aim ? 'Now click where they should go.' : 'Right click on the map sends them there.')
                  : null,
            );
          }
          return;
        }
      }
      this.pin = null;
    }
    const L = P?.war ? this.warCard(P.war) : P?.fight ? this.fightCard(P) : this.overview(),
      key = L.map((e) => e?.outerHTML || '').join('');
    if (key === this.sideKey) return;
    if (this.inner.querySelector(':active')) return;
    this.sideKey = key;
    fill(this.inner, ...L);
  }
  leave_to(P) {
    this.ui.closeMenu();
    this.k.fly(P.p, 46);
    if (P.place) this.ui.hud.showPlace(P.place);
  }
  warCard({ a, b }) {
    const other = a === ME ? b : a,
      known = this.has_met(other) && this.c.lords.has(other);
    return [
      h('h3', {}, 'War'),
      h('div', {}, `${this.name_(a)} against ${this.name_(b)}.`),
      known
        ? btn(`Talk to ${this.c.lords.get(other).short}`, 'brass', { cls: 'pline', ic: 'dove', icSize: 18, n: 'map-talk' }, () =>
            this.ui.go(`world:kings:${other}`),
          )
        : null,
      btn('Back', 'parch', { ic: 'undo', icSize: 15, cls: 'pline', n: 'map-back' }, () => this.choose_(null)),
    ];
  }
  fightCard(P) {
    const f = this.c.fights.find((f) => f.id === P.fight),
      at = f && this.c.places.get(f.place)?.name,
      mine = f?.owner?.includes(ME);
    return [
      h('h3', {}, f ? `Fight${at ? ' at ' + at : ''}` : 'The fight is over'),
      f ? h('div', {}, mine ? 'Your soldiers are in it.' : 'Others fight here.') : null,
      f ? btn(mine ? 'Go there' : 'Go and look', 'brass', { cls: 'pline', ic: 'swords', icSize: 18, n: 'map-fight' }, () => this.leave_to(P)) : null,
      btn('Back', 'parch', { ic: 'undo', icSize: 15, cls: 'pline', n: 'map-back' }, () => this.choose_(null)),
    ];
  }
  // nothing chosen: what the colours mean, what needs you, your armies
  overview() {
    const c = this.c,
      k = this.k,
      note = (t) => h('div.pmapnote', {}, t),
      calls = [...k.calls()].filter(([, v], i, L) => v[1] && L.findIndex((q) => q[1][1] === v[1] || (q[1][1] && q[1][0] === v[0])) === i).slice(0, 3), // two bands near one place are one line
      A = k.armies(),
      L = [];
    const C = crowns(c);
    L.push(h('div.row', { style: 'gap:8px' }, ic('crownlord', 22), h('b', { 'data-n': 'map-crowns' }, `Crowns ${C.have} of ${C.of}`)));
    if (calls.length)
      L.push(
        h('h3', {}, 'What needs you'),
        ...calls.map(([, v], i) =>
          btn(v[0].replace(/\.$/, ''), 'red', { cls: 'pline', n: 'map-call-' + i }, () => {
            this.look_at(v[1], 2.2);
            // a place opens its card: there one can do something about it
            const pl = [...c.places.values()].find((q) => q.p.x === v[1].x && q.p.y === v[1].y);
            if (pl) this.choose_({ place: pl.id, p: pl.p });
          }),
        ),
      );
    if (this.view === 'owners' || this.view === 'armies') L.push(...this.kings());
    if (this.view === 'armies') L.push(note('A shield is an army, with its men. ~ is a guess. Dark land: nobody of yours looks there now.'));
    if (this.view === 'goods') {
      const T = c.vault.store;
      L.push(
        h('h3', {}, 'In your storehouse'),
        h(
          'div.row.wrap',
          { style: 'gap:6px 14px' },
          ...['food', 'wood', 'stone', 'iron', 'gold'].map((g) => h('span.row', { style: 'gap:4px' }, ic(g, 19), h('b', {}, Math.floor(T[g] || 0)))),
        ),
        note('A round sign shows what a place gives. The color of its ring is its owner.'),
        btn('Buy and sell', 'parch', { cls: 'pline', ic: 'cart', icSize: 18, n: 'map-trade' }, () => this.ui.page('world', 'trade')),
      );
    }
    if (this.view === 'unrest') {
      const M = k.mine().filter(FOLK);
      L.push(
        h('h3', {}, 'How calm your places are'),
        ...CALM.map(([, col, t], i) => {
          const n = M.filter((p) => calm_of(p) === CALM[i]).length;
          return h('div.pking', {}, h('i.sw', { style: 'background:' + col }), h('span', {}, t), h('span.n', {}, n));
        }),
        ...M.filter((p) => (p.calm ?? 100) < 75)
          .sort((a, b) => a.calm - b.calm)
          .slice(0, 4)
          .map((p) => btn(p.name, 'parch', { cls: 'pline', ic: 'heart', icSize: 16, n: 'map-angry-' + p.id }, () => this.show_(p))),
      );
    }
    if (this.view === 'owners' || this.view === 'armies') {
      L.push(h('h3', {}, 'Your armies'));
      if (!A.length) L.push(note('No army is out.'));
      for (const a of A.slice(0, globalThis.unfold ? 5 : 0)) {
        const b = btn(
          a.name || 'Your army',
          'parch',
          { cls: 'pline', ic: a.fight ? 'swords' : 'flag', icSize: 16, picked: a.id === k.army, tip: cap(doing(c, a)), n: 'map-army-' + a.id },
          () => {
            k.pick(a.id);
            if (this.X(a.p) < 30 || this.Y(a.p) < 30 || this.X(a.p) > this.W - 30 || this.Y(a.p) > this.H - 30)
              this.look_at(a.p, Math.max(this.s, 1.6));
            this.choose_({ army: a.id, p: a.p });
          },
        );
        b.append(h('span.r', {}, `${n_many(total(a.units), 'man', 'men')}`));
        L.push(b);
      }
      if (A.length > (globalThis.unfold ? 5 : 0)) L.push(btn(globalThis.unfold ? `All ${A.length} armies` : `Your ${A.length} ${A.length === 1 ? 'army' : 'armies'}`, 'parch', { cls: 'pline', n: 'map-armies' }, () => this.ui.go('army')));
    }
    L.push(note('Click a place to act there. Click twice to go there.'));
    return L.filter(Boolean);
  }
  show_(p) {
    if (this.X(p.p) < 30 || this.Y(p.p) < 30 || this.X(p.p) > this.W - 30 || this.Y(p.p) > this.H - 30) this.look_at(p.p, Math.max(this.s, 1.6));
    this.choose_({ place: p.id, p: p.p });
  }
  // the colours: you, then every king whose land you know, the most places first
  kings() {
    const c = this.c,
      n = new Map();
    let free = 0,
      dark = 0;
    for (const p of c.places.values()) {
      if (!known_place(c, p.id)) {
        dark++;
        continue;
      }
      const o = this.owner(p);
      if (!o) free++;
      else n.set(o, (n.get(o) || 0) + 1);
    }
    const row = (col, t, more, cls = 'n', go) => {
        const kids = [typeof col === 'string' ? h('i.sw', { style: 'background:' + col }) : col, h('span', {}, t), h('span.' + cls, {}, more)];
        if (!go) return h('div.pking', {}, ...kids);
        const b = btn('', 'none', { cls: 'pking', n: 'map-king-' + go, tip: 'Open their page' }, () => this.ui.go(`world:kings:${go}`));
        b.append(...kids);
        return b;
      },
      friends = allies(c, ME),
      state = (o) =>
        at_war(c, ME, o)
          ? ['at war', 'war']
          : friends.includes(o)
            ? ['ally', 'oath']
            : [this.has_met(o) ? feel_word(rel(c, o, ME).feel).toLowerCase() : 'not met', 'n'];
    return [
      h('h3', {}, 'Whose land'),
      row(colOf(c, ME), 'You', `${n.get(ME) || 0} ${n.get(ME) === 1 ? 'place' : 'places'}`),
      ...[...n]
        .filter(([o]) => c.lords.has(o))
        .sort((a, b) => at_war(c, ME, b[0]) - at_war(c, ME, a[0]) || b[1] - a[1])
        .map(([o, k]) => {
          const [t, cls] = state(o);
          return row(
            colOf(c, o),
            `${this.has_met(o) ? c.lords.get(o).short : KINGDOMS[o]?.people || 'Strangers'}, ${k}`,
            t,
            cls,
            this.has_met(o) ? o : '',
          );
        }),
      free ? row(FREE, 'Nobody', String(free)) : null,
      dark ? h('div.pmapnote', {}, `${n_many(dark, 'place is', 'places are')} still unknown. Click where nothing is drawn to send a scout.`) : null,
    ].filter(Boolean);
  }
  ping(p, red) {
    const e = h('div.ping' + (red ? '.bad' : ''), { style: `position:absolute;left:${this.X(p) | 0}px;top:${this.Y(p) | 0}px` });
    this.land.append(e);
    setTimeout(() => e.remove(), 650);
  }
}
const urgent = (c) => {
  let n = 0;
  for (const p of c.places.values()) if (p.owner === ME && p.siege) n++;
  return n;
};
add_tab('world', {
  id: 'map',
  name: 'Map',
  order: 5,
  badge: urgent,
  make: (ui, box, arg) => {
    const m = new RealmMap(ui, box, arg);
    return { draw: () => m.fillSide(), back: () => m.back(), close: () => m.close(), map: m };
  },
});
