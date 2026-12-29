// Names over the land.
import * as THREE from 'three';
import { Piece } from '../sim/piece.js';
import { town_of } from '../sim/towns.js';
import { STYLE } from '../sim/lands.js';
import { works_shown } from '../sim/projects.js';
import { HOUSE } from '../sim/defs.js';
import { wonder_kind } from './wonders.js';
const css = (c) => `rgb(${c.map((v) => Math.round(255 * Math.pow(Math.min(1, v), 1 / 2.2))).join()})`,
  ss = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
// ---- names: castles on a small ribbon in their owner's colours, villages smaller, woods and hills only in ink
export class Names {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.visible = false;
    this.L = [];
    this.plane = new THREE.PlaneGeometry(1, 1);
  }
  clear() {
    for (const l of this.L) {
      this.scene.remove(l.me);
      l.me.material.map?.dispose();
      l.me.material.dispose();
    }
    this.L = [];
    this.key = '';
    this.want = null;
  }
  // list: {id, name, kind, p, c1, c2, sign}; colours are linear 0..1, or nothing for a free place
  // only a name that has changed is written anew
  set(list, n = this.L.length ? 3 : Infinity) {
    const key = JSON.stringify(list);
    if (key === this.key) return;
    this.key = key;
    this.want = list.map((q) => [q, JSON.stringify(q)]);
    this.more(n);
  }
  // writes at most n names; until its turn comes a changed name stays as it was. Every picture calls it again until all are written
  more(n = 3) {
    if (!this.want) return;
    const by = new Map(this.L.map((l) => [l.sig, l])),
      was = new Map(this.L.map((l) => [l.id, l])),
      stay = new Set();
    let left = 0;
    const L = [];
    for (const [q, sig] of this.want) {
      let l = by.get(sig);
      const o = was.get(q.id);
      if (!l && n > 0) {
        n--;
        l = this.make(q);
        l.sig = sig;
        if (o) l.o = o.o;
      } else if (!l) {
        left++;
        l = o;
      }
      if (l && !stay.has(l)) {
        L.push(l);
        stay.add(l);
      }
    }
    for (const l of this.L)
      if (!stay.has(l)) {
        this.scene.remove(l.me);
        l.me.material.map?.dispose();
        l.me.material.dispose();
      }
    this.L = L;
    if (!left) this.want = null;
  }
  make(q) {
    const big = q.kind === 'castle' || q.kind === 'home',
      site = q.kind === 'site' || q.kind === 'ruin',
      D = 2,
      px = big ? 25 : site ? 18 : 17,
      cv = document.createElement('canvas'),
      g = cv.getContext('2d', { willReadFrequently: true }),
      font = `${site ? 'italic ' : ''}${px * D}px Luminari, Palatino, Georgia, serif`;
    g.font = font;
    const tw = g.measureText(q.name).width / D,
      h = big ? 40 : site ? 28 : 27,
      sh = !site && q.c1 ? h * 0.62 : 0,
      w = Math.ceil(tw + (sh ? sh + 9 : 0) + (site ? 14 : big ? 46 : 28));
    cv.width = w * D;
    cv.height = (h + 8) * D;
    g.scale(D, D);
    g.translate(0, 3);
    g.font = `${site ? 'italic ' : ''}${px}px Luminari, Palatino, Georgia, serif`;
    g.textBaseline = 'middle';
    if (!site) {
      const n = big ? 9 : 6;
      g.beginPath();
      g.moveTo(1, 2);
      g.lineTo(w - 1, 2);
      g.lineTo(w - n, h / 2);
      g.lineTo(w - 1, h - 2);
      g.lineTo(1, h - 2);
      g.lineTo(n, h / 2);
      g.closePath();
      g.shadowColor = 'rgba(30,16,6,.5)';
      g.shadowBlur = 5;
      g.shadowOffsetY = 2;
      const f = g.createLinearGradient(0, 0, 0, h);
      f.addColorStop(0, '#f4e7c6');
      f.addColorStop(1, '#dcc494');
      g.fillStyle = f;
      g.fill();
      g.shadowColor = 'transparent';
      g.strokeStyle = 'rgba(84,52,24,.85)';
      g.lineWidth = 1.2;
      g.stroke();
      if (big) {
        g.globalAlpha = 0.4;
        g.beginPath();
        g.moveTo(12, 5.5);
        g.lineTo(w - 12, 5.5);
        g.moveTo(12, h - 5.5);
        g.lineTo(w - 12, h - 5.5);
        g.lineWidth = 0.8;
        g.stroke();
        g.globalAlpha = 1;
      }
    }
    let x = site ? 7 : big ? 19 : 13;
    if (sh) {
      const s = sh,
        y = h / 2 - s / 2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + s * 0.84, y);
      g.lineTo(x + s * 0.84, y + s * 0.55);
      g.quadraticCurveTo(x + s * 0.8, y + s * 0.88, x + s * 0.42, y + s * 1.02);
      g.quadraticCurveTo(x + s * 0.04, y + s * 0.88, x, y + s * 0.55);
      g.closePath();
      g.fillStyle = css(q.c1);
      g.fill();
      g.save();
      g.clip();
      g.fillStyle = css(q.c2 || [1, 1, 1]);
      g.fillRect(x + s * 0.34, y, s * 0.16, s * 1.1);
      g.restore();
      g.strokeStyle = '#4a2f18';
      g.lineWidth = 1.1;
      g.stroke();
      x += sh + 7;
    }
    if (site) {
      g.lineJoin = 'round';
      g.strokeStyle = 'rgba(244,232,202,.85)';
      g.lineWidth = 4;
      g.strokeText(q.name, x, h / 2 + 1);
    }
    g.fillStyle = '#3a2312';
    g.fillText(q.name, x, h / 2 + 1);
    const im = g.getImageData(0, 0, cv.width, cv.height),
      t = new THREE.DataTexture(new Uint8Array(im.data.buffer), cv.width, cv.height);
    /* plain numbers go to the card at once, a canvas made the page wait */ t.flipY = true;
    t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    t.colorSpace = THREE.SRGBColorSpace;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    const me = new THREE.Mesh(
      this.plane,
      new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, opacity: 0, toneMapped: false }),
    );
    me.scale.set(w, h + 8, 1);
    me.renderOrder = big ? 3 : site ? 1 : 2;
    me.visible = false;
    this.scene.add(me);
    return { ...q, me, w, h: h + 8, big, site, o: 0 };
  }
  // a name goes to the graphics card before it is needed: it cost 30 to 50 ms at the moment it came into sight
  ready(r, n = 1) {
    for (const l of this.L)
      if (!l.up) {
        l.up = true;
        r.initTexture(l.me.material.map);
        if (--n < 1) return;
      }
  }
  draw(st, dt, on = true) {
    this.more();
    const d = st.cam.dist,
      k = 1 - Math.exp(-dt * 9);
    let any = false;
    const boxes = [];
    for (const l of [...this.L].sort(
      (a, b) => (b.big ? 2 : b.kind === 'ruin' ? 0.5 : b.site ? 0 : 1) - (a.big ? 2 : a.kind === 'ruin' ? 0.5 : a.site ? 0 : 1),
    )) {
      const s = st.screen_of(l.p, l.big ? 9 : l.site ? 1 : 5),
        want = on && !s.behind ? (l.big ? ss(74, 96, d) : l.site ? ss(80, 110, d) : ss(74, 96, d)) : 0;
      let ok = want,
        y;
      const up = l.big
        ? st.screen_of({ x: l.p.x - Math.sin(st.cam.yaw) * 21, y: l.p.y - Math.cos(st.cam.yaw) * 21 }, 5).y
        : l.site
          ? s.y
          : st.screen_of({ x: l.p.x - Math.sin(st.cam.yaw) * 10, y: l.p.y - Math.cos(st.cam.yaw) * 10 }, 2).y;
      y = Math.min(s.y - (l.site ? 0 : 18), up - (l.site ? 0 : 16));
      const b = [s.x - l.w / 2, y - l.h / 2, s.x + l.w / 2, y + l.h / 2],
        hit = (o) => boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] + o < q[3] && b[3] + o > q[1]);
      const o = ok > 0 ? (l.kind === 'ruin' ? [0, 24, -24, 44, -44] : [0]).find((o) => !hit(o)) : 0;
      if (o) {
        y += o;
        b[1] += o;
        b[3] += o;
      }
      if (o === undefined) ok = 0;
      else if (ok > 0) boxes.push(b);
      l.o += (ok - l.o) * k;
      l.box = l.o > 0.3 ? b : null;
      l.me.visible = l.o > 0.02;
      if (l.me.visible) {
        any = true;
        l.me.material.opacity = l.o;
        l.me.position.set(Math.round(s.x - l.w / 2) + l.w / 2, -(Math.round(y - l.h / 2) + l.h / 2), 0);
      }
    }
    this.scene.visible = any;
  }
  at(p) {
    for (const l of this.L) if (l.box && !l.mark && p.x > l.box[0] && p.x < l.box[2] && p.y > l.box[1] && p.y < l.box[3]) return l.id;
    return null;
  }
}

// ---- the towns nobody has touched yet: they are only worked out (town_of), never on the land, so the land's own list of pieces does not know them.
// Those round the eye are drawn, the nearest first, a little in each picture; far away they are let go again.
//   step(stage, c, ms) -> true when what is drawn changed · parts: place id/number -> the drawn parts, as Stage.parts · list(): their pieces
const NEAR = 300,
  AWAY = 400; // tiles from the eye
export class Towns {
  constructor() {
    this.clear();
  }
  clear() {
    this.parts = new Map();
    this.looks = new Map(); // place id -> stone, roof and so on, where the land's own list says nothing yet
    this.has = new Map(); // place id -> { key, n: parts, pieces }
    this.run = null;
    this.c = null;
    this.x = 1e9;
    this.t = 0;
  }
  list() {
    const o = [];
    for (const h of this.has.values()) for (const q of h.pieces) o.push(q);
    return o;
  }
  key(c, pl) {
    return `${pl.owner}/${pl.level}/${pl.town ? 1 : 0}/${c.age_of?.(pl.owner || 'you') ?? ''}/${c.season}${(this.works?.get(pl.id) || []).map((W) => '/' + W.id + W.stage).join('')}`;
  }
  // great works and huge projects without a piece on the land: those of the kings, and the line across the continent
  works_of(c) {
    const m = new Map();
    for (const W of works_shown(c))
      if (!W.piece && wonder_kind(W.id)) {
        const at = W.kind === 'line' ? line_spot(c, W) : { place: W.place, x: W.x, y: W.y, angle: 0 };
        if (at) m.set(at.place, [...(m.get(at.place) || []), { ...W, ...at }]);
      }
    return m;
  }
  drop(id) {
    const h = this.has.get(id);
    if (!h) return false;
    for (let i = 0; i < h.n; i++) this.parts.delete(id + '/' + i);
    this.has.delete(id);
    return h.n > 0;
  }
  step(S, c, ms) {
    const w = c.land;
    if (!w.earth) return false;
    if (this.c !== c) {
      this.clear();
      this.c = c;
    }
    let ch = false;
    if (!this.run) {
      if (--this.t > 0) return false; // looked for work now and then
      this.t = 20;
      const f = S.cam.focus;
      this.works = this.works_of(c);
      let best = null,
        bd = NEAR;
      for (const pl of c.places.values()) {
        const d = Math.hypot(pl.p.x - f.x, pl.p.y - f.y),
          h = this.has.get(pl.id);
        if (d > AWAY) {
          if (h) ch = this.drop(pl.id) || ch;
          continue;
        }
        if ((pl.id === 'home' && !h && !this.works.has('home')) || (h && h.key === this.key(c, pl))) continue;
        if (d < bd) {
          bd = d;
          best = pl;
        }
      }
      if (!best) return ch;
      this.run = this.build(S, c, best);
    }
    const t = performance.now();
    do {
      const r = this.run.next();
      if (r.done) {
        this.run = null;
        this.t = 0;
        return r.value || ch;
      }
    } while (performance.now() - t < ms);
    return ch;
  }
  *build(S, c, pl) {
    const key = this.key(c, pl),
      w = c.land,
      q = w.places.get(pl.id),
      own = pl.town || w.pieces_of?.(pl.id)?.length;
    let l = [];
    this.looks.delete(pl.id);
    if (!own && q && pl.id !== 'home') {
      const T = town_of(c, pl);
      if (!T?.real) {
        l = T?.pieces?.length ? T.pieces : simple(w, q, pl);
        this.looks.set(pl.id, T?.pieces?.length ? T.look : { stone: STYLE[q.region]?.stone || 'honey', roof: ROOF[q.region] || 'clay' });
      }
    }
    S.looks?.delete(pl.id);
    yield;
    const rows = [];
    for (const [i, W] of (this.works?.get(pl.id) || []).entries()) {
      const { w: wide, d, h } = HOUSE[W.id] || { w: 30, d: 9, h: 9 },
        o = { id: -900000 - i, kind: 'house', sub: W.id, place: pl.id, level: W.stage, p: { x: W.x, y: W.y }, angle: W.angle, part: W.part, ...(W.kind === 'sea' && { base: 0 }), w: wide, d, h, hp: 1, hp_max: 1, look: {}, city: true };
      rows.push(S.town_part(Object.assign(new Piece(), o)));
      yield;
    }
    for (const p of l) {
      rows.push(S.town_part(p));
      yield;
    }
    for (const r of S.town_posts(l)) {
      rows.push(r);
      yield;
    }
    if (this.c !== c) return false;
    const had = this.drop(pl.id);
    rows.forEach((r, i) => this.parts.set(pl.id + '/' + i, r));
    this.has.set(pl.id, { key, n: rows.length, pieces: l });
    return had || rows.length > 0;
  }
}
// Where the line across the continent shows itself: beside its way out of the first place it joins, on the driest, flattest ground with the fewest trees
const lines = new WeakMap();
function line_spot(c, W) {
  const [a, b] = (W.stops || []).map((id) => c.places.get(id)),
    w = c.land;
  if (!a || !b) return null;
  let M = lines.get(w);
  if (!M) lines.set(w, (M = new Map()));
  const key = a.id + '/' + b.id;
  if (M.has(key)) return M.get(key);
  const l = Math.hypot(b.p.x - a.p.x, b.p.y - a.p.y) || 1,
    u = { x: (b.p.x - a.p.x) / l, y: (b.p.y - a.p.y) / l },
    HF = w.N / 2;
  let best = null,
    bv = 1e9;
  for (let s = (a.r || 20) + 20; s < Math.min(l - 20, (a.r || 20) + 90); s += 6)
    for (const o of [0, 12, -12, 24, -24]) {
      const x = a.p.x + u.x * s - u.y * o,
        y = a.p.y + u.y * s + u.x * o;
      let lo = 1e9,
        hi = -1e9,
        v = Math.abs(o) * 0.05 + s * 0.01;
      for (const e of [-14, -7, 0, 7, 14])
        for (const f of [-4, 0, 4]) {
          const p = { x: x + u.x * e - u.y * f, y: y + u.y * e + u.x * f },
            g = w.ground[Math.floor(p.y + HF) * w.N + Math.floor(p.x + HF)],
            h = w.height(p);
          if (g !== 0 && g !== 1) v += 3;
          lo = Math.min(lo, h);
          hi = Math.max(hi, h);
        }
      v += (hi - lo) * 4 + (w.trees_near?.({ x, y }, 15).length || 0) * 0.2;
      if (v < bv) {
        bv = v;
        best = { place: a.id, x, y, angle: Math.atan2(-u.y, u.x) };
      }
    }
  M.set(key, best);
  return best;
}
// A town in its simplest shape, for as long as towns.js has none to give: the ring of its wall with gates and towers, a keep, houses in rings round the middle
const plans = new WeakMap(),
  ROOF = { frost: 'slate', stone: 'slate', horse: 'straw', star: 'clay', crown: 'clay', ember: 'plum', fen: 'moss', sea: 'copper' };
function simple(w, q, pl) {
  if (q.kind === 'site') return [];
  let M = plans.get(w);
  if (!M) plans.set(w, (M = new Map()));
  const old = M.get(q.id);
  if (old) return old;
  const L = [],
    N = w.N,
    HF = N / 2;
  let id = -1000 * (1 + [...w.places.keys()].indexOf(q.id));
  const add = (o) => {
      const p = Object.assign(new Piece(), { id: id--, place: q.id, n: N }, o);
      p.fit();
      p.hp = p.hp_max;
      L.push(p);
      return p;
    },
    V = (x, y) => ({ x, y }),
    ground = (x, y) => w.ground[Math.floor(y + HF) * N + Math.floor(x + HF)],
    W = w.wall_of?.(q.id);
  for (const [n, ring] of (W?.rings || []).entries())
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length],
        G = [...W.gates, ...W.gaps]
          .filter((g) => g.ring === n)
          .map((g) => {
            const l = Math.hypot(b.x - a.x, b.y - a.y),
              s = ((g.x - a.x) * (b.x - a.x) + (g.y - a.y) * (b.y - a.y)) / l;
            return { g, s, d: Math.hypot(a.x + ((b.x - a.x) * s) / l - g.x, a.y + ((b.y - a.y) * s) / l - g.y), l };
          })
          .filter((e) => e.d < 1.5 && e.s > 1 && e.s < e.l - 1)
          .sort((x, y) => x.s - y.s),
        at = (s) => V(a.x + ((b.x - a.x) * s) / (G[0]?.l || 1), a.y + ((b.y - a.y) * s) / (G[0]?.l || 1));
      let from = a;
      for (const e of G) {
        const h = 2,
          p = at(e.s - h),
          r = at(e.s + h);
        if (Math.hypot(p.x - from.x, p.y - from.y) > 0.5)
          add({
            kind: 'wall',
            a: from,
            b: p,
            p: V((from.x + p.x) / 2, (from.y + p.y) / 2),
            angle: Math.atan2(-(p.y - from.y), p.x - from.x),
            h: 3.4,
            mat: 'stone',
            top: 'battlements',
          });
        if (e.g.name !== undefined) add({ kind: 'gate', sub: 'plain', a: p, b: r, p: V(e.g.x, e.g.y), angle: e.g.angle });
        from = r;
      }
      if (Math.hypot(b.x - from.x, b.y - from.y) > 0.5)
        add({
          kind: 'wall',
          a: from,
          b,
          p: V((from.x + b.x) / 2, (from.y + b.y) / 2),
          angle: Math.atan2(-(b.y - from.y), b.x - from.x),
          h: 3.4,
          mat: 'stone',
          top: 'battlements',
        });
      add({ kind: 'tower', shape: 'round', roof: 'cone', arm: 'archers', p: V(a.x, a.y), h: 5 });
    });
  const front = q.front || 0;
  if (W) add({ kind: 'keep', sub: 'square', stage: q.capital ? 3 : 1, p: V(q.p.x, q.p.y), angle: front });
  const R = W ? W.R - 5 : q.r - 2,
    most = q.capital ? 60 : W ? 22 : q.kind === 'ruin' ? 0 : 9;
  let k = 0;
  for (let i = 0; i < 400 && k < most; i++) {
    const d = (W ? (q.capital ? 11 : 8) : 3.5) + Math.sqrt(i / 400) * (R - (W ? 8 : 3)),
      a = i * 2.39996,
      x = q.p.x + Math.cos(a) * d,
      y = q.p.y + Math.sin(a) * d;
    let ok = d < R;
    for (const u of [-2, 0, 2]) for (const v of [-2, 0, 2]) if (ground(x + u, y + v) !== 0 && ground(x + u, y + v) !== 1) ok = false;
    if (!ok || L.some((p) => p.kind === 'house' && Math.hypot(p.p.x - x, p.p.y - y) < 5.2)) continue;
    add({
      kind: 'house',
      sub: 'house',
      p: V(x, y),
      angle: Math.round((Math.atan2(q.p.x - x, q.p.y - y) + 0.3) / 0.4) * 0.4,
      level: 1 + (i % 3 === 0),
      lot: i % 7,
    });
    k++;
  }
  M.set(q.id, L);
  return L;
}
