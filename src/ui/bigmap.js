// The round map in the corner: the land near you, or all of it (the button beside it, or the wheel). The same old map as the big one, with only what matters: yours, the roads, danger.
import { MapView } from './map.js';
import { ME } from '../app/campaign_game.js';
import { saveSettings } from '../app/session.js';
import { btn } from './dom.js';
import { oldMap } from './oldmap.js';
import { M_, map_age, age_now } from './play/map_skin.js';
import { earthMap, realms as realms_full } from './play/map_sheet.js';
import { fog_map, fog_rev, flag_of, known_place } from '../sim/fog.js';
import { faces, in_view, threats } from '../sim/mapfacts.js';
import { realms, roads, colOf, INK } from './mapsigns.js';
const NEAR = 132,
  far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export class LandMap extends MapView {
  constructor(ui, size) {
    super(ui, size, true);
    this.el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (Math.abs(e.deltaY) > 3) this.near(e.deltaY < 0);
      },
      { passive: false },
    );
    this.mid = { x: 0, y: 0 };
    this.b1 = btn('', 'oak', { ic: 'minus', icSize: 15, cls: 'mapb', tip: 'The whole land, or near you', n: 'map-near' }, () =>
      this.near(!this.g.settings.nearmap),
    );
    this.b2 = btn('', 'oak', { ic: 'map', icSize: 17, cls: 'mapb', tip: 'The big map (M)', n: 'map-big' }, () => (ui.full ? ui.page('world', 'map') : ui.toggleMap()));
    this.b1.style.bottom = '4px';
    this.b2.style.bottom = size + 8 + 'px';
    this.buttons = [this.b1, this.b2];
    this.icon();
  }
  icon() {
    this.b1.dataset.tip = this.g.settings.nearmap ? 'Show the whole land' : 'Show the land near you';
    const i = btn('', 'oak', { ic: this.g.settings.nearmap ? 'minus' : 'plus', icSize: 15 }).firstChild;
    this.b1.replaceChildren(i);
  }
  near(on) {
    if (this.g.settings.nearmap === on) return;
    this.g.settings.nearmap = on;
    saveSettings(this.g.saves.store, this.g.settings);
    this.icon();
    this.t = 0;
  }
  // a press goes there; the picture stands still while the button is down
  spot(e) {
    const r = this.el.getBoundingClientRect(),
      E = this.g.world.N / 2 - 3,
      cl = (v) => Math.max(-E, Math.min(E, v)),
      k = this.k || 1;
    return { x: cl((e.clientX - r.left - r.width / 2) / k + this.mid.x), y: cl((e.clientY - r.top - r.height / 2) / k + this.mid.y) };
  }
  press(e) {
    if (e.type === 'pointerdown') {
      this.held = true;
      const up = () => {
        this.held = false;
        removeEventListener('pointerup', up);
      };
      addEventListener('pointerup', up);
      this.ui.hud?.jumps?.leave();
    }
    this.g.stage.cam.jump(this.spot(e));
  }
  // bare paper over what nobody of yours has seen: made again when more is known
  veil(c) {
    const rev = fog_rev(c) + '|' + M_.n;
    if (rev === this.fogIs) return;
    this.fogIs = rev;
    const F = fog_map(c);
    let k = 0;
    for (let i = 0; i < F.at.length; i++) if (F.at[i]) k = (k * 31 + i) | 0;
    k += '|' + M_.n;
    if (k === this.open) return;
    this.open = k;
    const p = (this.paper ??= document.createElement('canvas'));
    p.width = F.w;
    p.height = F.h;
    const g = p.getContext('2d'),
      d = g.createImageData(F.w, F.h);
    for (let i = 0; i < F.at.length; i++) {
      [d.data[i * 4], d.data[i * 4 + 1], d.data[i * 4 + 2]] = M_.n > 1 ? M_.paper : [226, 209, 170];
      d.data[i * 4 + 3] = F.at[i] ? 0 : 255;
    }
    g.putImageData(d, 0, 0);
  }
  frame() {
    const now = performance.now(),
      g = this.g,
      c = g.camp?.c,
      w = g.world,
      x = this.x;
    if (!w || !c) return;
    const M = w.region ? earthMap(w) : oldMap(w),
      full = !!w.region;
    if (!M.done && !M.work(4)) {
      if (now > this.t) {
        this.t = now + 500;
        x.setTransform(this.q, 0, 0, this.q, 0, 0);
        x.fillStyle = '#e6d3a6';
        x.fillRect(0, 0, this.size, this.size);
        this.rim();
      }
      return;
    }
    if (now < this.t || this.ui.big) return;
    this.t = now + 160;
    const S = this.size,
      N = w.N,
      near = g.settings.nearmap,
      k = S / (near ? NEAR : N * 1.02),
      f = g.camp.focus();
    this.k = k;
    if (!this.held) {
      const e = Math.max(0, N / 2 - NEAR / 2 + 18),
        cl = (v) => Math.max(-e, Math.min(e, v));
      this.mid = near ? { x: cl(f.x), y: cl(f.y) } : { x: 0, y: 0 };
    }
    const m = this.mid,
      P = (p) => [(p.x - m.x) * k + S / 2, (p.y - m.y) * k + S / 2];
    // the ground is kept until the eye has moved, a place has changed hands or new land is known
    const of = (p) => (full && !known_place(c, p.id) ? '' : full ? flag_of(c, p.id).owner : p.owner);
    M.owned(c, of);
    map_age(age_now(c));
    if (full) this.veil(c);
    const step = full && near ? 1 : 10,
      key = [near, Math.round(m.x * step), Math.round(m.y * step), M.key, this.open, M_.n].join();
    if (key !== this.key) {
      this.key = key;
      const u = (this.land ??= document.createElement('canvas'));
      if (u.width !== S * this.q) u.width = u.height = S * this.q;
      const y = u.getContext('2d');
      y.setTransform(this.q, 0, 0, this.q, 0, 0);
      y.fillStyle = M_.n > 1 ? `rgb(${M_.paper})` : '#d3bb86';
      y.fillRect(0, 0, S, S);
      y.translate(S / 2 - (m.x + N / 2) * k, S / 2 - (m.y + N / 2) * k);
      y.scale(k, k);
      y.fillStyle = '#ecdcb2';
      y.fillRect(0, 0, N, N);
      y.beginPath();
      y.rect(0, 0, N, N);
      y.save();
      y.clip();
      y.imageSmoothingQuality = 'medium';
      if (full) {
        y.drawImage(M.small, 0, 0, N, N);
        M_.wash(y, 0, 0, N, N);
        realms_full(y, M, c, { col: (o) => colOf(c, o), of, wash: 0.3 }, near ? 0.8 / k : 0.35 / k);
      } else {
        realms(y, M, c, (o) => colOf(c, o), near ? 1 / k : 0.6 / k);
        y.drawImage(M.small, 0, 0, N, N);
      }
      roads(y, M, 1 / k, near ? 1.1 : full ? 0.3 : 0.6);
      if (full && !fog_map(c).all) y.drawImage(this.paper, 0, 0, N, N);
      y.restore();
    }
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.drawImage(this.land, 0, 0);
    x.setTransform(this.q, 0, 0, this.q, 0, 0);
    x.lineJoin = x.lineCap = 'round';
    const beat = Math.sin(now / 200),
      in_ = (a, b, e = 4) => Math.hypot(a - S / 2, b - S / 2) < S / 2 - e,
      dot = (a, b, r, col, ring = '#1d1007') => {
        x.fillStyle = col;
        x.strokeStyle = ring;
        x.lineWidth = 1.5;
        x.beginPath();
        x.arc(a, b, r, 0, 7);
        x.fill();
        x.stroke();
      };
    const big = near ? 1.25 : 1,
      far_ = [];
    for (const p of c.places.values()) {
      if (full && !known_place(c, p.id)) continue;
      const [a, b] = P(p.p),
        mine = p.owner === ME,
        own = of(p);
      if (full && !near && !mine && p.kind !== 'castle' && !p.capital) continue;
      if (mine && (p.siege || threats(c, p).length)) {
        far_.push([p.p, '#e0391f']);
        x.strokeStyle = '#e0391f';
        x.lineWidth = 3;
        x.beginPath();
        x.arc(a, b, (9 + beat * 2) * big, 0, 7);
        x.stroke();
      }
      if (p.kind === 'site') {
        if (near || mine) dot(a, b, 2.4 * big, mine ? '#2f6fd0' : colOf(c, own));
        continue;
      }
      if (p.kind === 'castle' || p.kind === 'home') {
        const r = (p.kind === 'home' ? 5.4 : 4) * big;
        x.fillStyle = mine ? '#2f6fd0' : colOf(c, own);
        x.strokeStyle = mine ? '#ffe49a' : '#1d1007';
        x.lineWidth = mine ? 2 : 1.4;
        x.beginPath();
        x.rect(a - r, b - r * 0.6, 2 * r, r * 1.6);
        x.rect(a - r, b - r * 1.3, r * 0.6, r * 0.7);
        x.rect(a - r * 0.3, b - r * 1.3, r * 0.6, r * 0.7);
        x.rect(a + r * 0.4, b - r * 1.3, r * 0.6, r * 0.7);
        x.stroke();
        x.fill();
      } else dot(a, b, (mine ? 3.8 : 3) * big, mine ? '#2f6fd0' : colOf(c, own), mine ? '#ffe49a' : '#1d1007');
    }
    for (const t of c.carts.values())
      if (t.owner === ME) {
        const [a, b] = P(t.p);
        x.fillStyle = '#1d1007';
        x.fillRect(a - 2.5, b - 2, 5, 4);
        x.fillStyle = '#7fb0f0';
        x.fillRect(a - 1.5, b - 1, 3, 2);
      }
    for (const a of c.armies.values()) {
      if (!in_view(a)) continue;
      const [X, Y] = P(a.p),
        mine = a.owner === ME,
        sel = a.id === g.camp.army,
        foe = !mine && c.hostile(a.owner, ME),
        s = (mine ? 6.4 : 5.4) * (near ? 1.15 : 1);
      if (mine && a.path?.length) {
        x.setLineDash([4, 3]);
        x.strokeStyle = '#1f4f9c';
        x.lineWidth = 1.8;
        x.beginPath();
        x.moveTo(X, Y);
        for (const p of a.path) x.lineTo(...P(p));
        x.stroke();
        x.setLineDash([]);
      }
      const f = faces(a),
        r = f ? Math.atan2(f.y - a.p.y, f.x - a.p.x) : -Math.PI / 2;
      x.save();
      x.translate(X, Y);
      x.rotate(r);
      x.fillStyle = mine ? '#3f8cf0' : foe ? '#d92b12' : colOf(c, a.owner);
      x.strokeStyle = sel ? '#ffe06a' : mine ? '#fff4cf' : '#1d1007';
      x.lineWidth = sel ? 3 : 1.6;
      x.beginPath();
      x.moveTo(s * 1.35, 0);
      x.lineTo(-s * 0.8, -s * 0.95);
      x.lineTo(-s * 0.35, 0);
      x.lineTo(-s * 0.8, s * 0.95);
      x.closePath();
      x.stroke();
      x.fill();
      x.restore();
    }
    for (const q of c.fights) {
      const [X, Y] = P(q.p),
        mine = q.owner?.includes(ME);
      if (!mine) continue;
      far_.push([q.p, '#ff7a3c']);
      x.strokeStyle = '#ff7a3c';
      x.lineWidth = 3;
      x.beginPath();
      x.arc(X, Y, 8 + beat * 2, 0, 7);
      x.stroke();
    }
    super.view(P, N / 2 - 1);
    this.rim();
    // what lies beyond the rim: home, danger
    if (near) {
      const H = g.camp.home();
      if (H) far_.unshift([H.p, '#3f8cf0']);
      for (const [p, col] of far_) {
        const [a, b] = P(p);
        if (in_(a, b, 8)) continue;
        const u = Math.atan2(b - S / 2, a - S / 2);
        x.save();
        x.translate(S / 2 + Math.cos(u) * (S / 2 - 10), S / 2 + Math.sin(u) * (S / 2 - 10));
        x.rotate(u);
        x.fillStyle = col;
        x.strokeStyle = '#fff4cf';
        x.lineWidth = 1.6;
        x.beginPath();
        x.moveTo(8, 0);
        x.lineTo(-5, -7);
        x.lineTo(-5, 7);
        x.closePath();
        x.fill();
        x.stroke();
        x.restore();
      }
    }
  }
}
