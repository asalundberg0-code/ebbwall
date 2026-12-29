// What the pointer does with the tool in hand. Listens on the canvas before the camera does and keeps the events it uses.
import { G } from '../sim/world.js';
import { h } from './dom.js';
import { SoftSpots } from './play/soft_spots.js';
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export class Hands {
  constructor(ui, canvas) {
    this.ui = ui;
    this.g = ui.game;
    this.tool = null;
    this.from = null;
    this.first = null;
    this.laid = 0;
    this.held = false;
    this.last = null;
    this.turn = 0;
    this.stroke = 0;
    this.m = { x: -1, y: -1 };
    this.over = false;
    this.dirty = false;
    this.key = '';
    this.box = null;
    this.marked = '';
    this.boxEl = h('div.boxsel', { hidden: true });
    ui.root.append(this.boxEl);
    const pos = (e) => ({ x: e.clientX, y: e.clientY }),
      eat = (e) => {
        e.stopImmediatePropagation();
        e.preventDefault();
      };
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        this.m = pos(e);
        if (!this.live()) return;
        if (this.land()) {
          this.start = null;
          if (this.ui.orders.down(this.m, e)) {
            eat(e);
            canvas.setPointerCapture(e.pointerId);
            this.kept = true;
          }
          return;
        }
        if (e.button === 0) {
          if (this.down(this.m)) {
            eat(e);
            canvas.setPointerCapture(e.pointerId);
          }
        } else if (e.button === 2) this.right = this.m;
      },
      true,
    );
    canvas.addEventListener(
      'pointermove',
      (e) => {
        this.m = pos(e);
        this.over = true;
        this.dirty = true;
        if (this.land()) {
          if (this.ui.orders.move(this.m) && this.kept) eat(e);
          return;
        }
        if (this.held) {
          this.drag(this.m);
          eat(e);
        }
      },
      true,
    );
    const up = (e) => {
      if (this.ui.orders.busy()) {
        const was = this.kept;
        this.kept = false;
        this.ui.orders.up(pos(e), e);
        if (was) eat(e);
        return;
      }
      if (e.button === 0) {
        const was = this.held;
        this.up(pos(e));
        if (was) eat(e);
      } else if (e.button === 2 && this.right) {
        const r = this.right;
        this.right = null;
        if (far(r, pos(e)) < 6 && (this.from || this.tool)) this.ui.back();
      }
    };
    canvas.addEventListener('pointerup', up, true);
    canvas.addEventListener(
      'pointercancel',
      () => {
        this.stop();
        this.kept = false;
        this.ui.orders.stop();
      },
      true,
    );
    canvas.addEventListener(
      'pointerleave',
      () => {
        this.over = false;
        this.dirty = true;
      },
      true,
    );
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  live() {
    return ['build', 'seen', 'land'].includes(this.g.state) && !this.ui.menu;
  }
  land() {
    return this.ui.orders.on();
  }
  busy() {
    return !!this.from || this.held;
  }
  set(t) {
    this.tool = t;
    this.stop();
    if (t) this.ui.hud.closePiece?.();
  }
  stop() {
    this.box = null;
    this.boxEl.hidden = true;
    this.marked = '';
    this.from = this.first = null;
    this.laid = 0;
    this.ui.ringMark(null);
    this.held = false;
    this.last = null;
    this.dirty = true;
    this.g.stage.clear_ghost();
    this.ui.hud?.ghost?.(null);
  }
  cmd(at) {
    const t = { ...this.tool };
    if (t.do === 'wall') {
      if (!this.from) return null;
      t.a = this.from;
      t.b = this.closing(at) ? this.first : at;
    } else if (t.do === 'paint') {
      t.g = { marsh: G.MARSH, moat: G.MOAT, clear: G.GRASS }[t.g];
      t.from = this.last ?? at;
      t.to = at;
    } else {
      t.p = at;
      if (t.do !== 'gate') t.angle = this.turn;
    }
    return t;
  }
  // near the first point of the walls laid in one go, the next click closes the ring
  closing(at) {
    return this.laid > 1 && !!this.first && far(at, this.first) < 2.4;
  }
  // the ghost follows once a frame, not once an event
  // where it cannot stand, the nearest place within a few steps where it can: the ghost jumps there, and a click builds there
  fit(q) {
    if (!q || !this.ui.full || !['house', 'tower'].includes(q.do)) return q;
    const g = this.g,
      key = [q.do, q.kind, q.angle, g.world.rev, q.p.x.toFixed(1), q.p.y.toFixed(1)].join();
    if (this.fitted?.key === key) return { ...q, p: this.fitted.p };
    const bad = (r) => !r.ok && !/^Not enough/.test(r.why || ''),
      keep = (p) => ((this.fitted = { key, p }), { ...q, p });
    if (!bad(g.preview(q))) return keep(q.p);
    // a dock or a shipyard goes where the shore is free, turned towards the water
    const S = this.ui.hud?.shore;
    if (S && S.kind === q.kind && far(S.p, q.p) < 9 && !bad(g.preview({ ...q, p: S.p, angle: S.angle }))) return { ...q, p: S.p, angle: S.angle };
    for (const r of [1, 2, 3, 4])
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + (r % 2 ? 0 : Math.PI / 8),
          p = { x: q.p.x + Math.cos(a) * r, y: q.p.y + Math.sin(a) * r };
        if (!bad(g.preview({ ...q, p }))) return keep(p);
      }
    return keep(q.p);
  }
  frame() {
    if (this.ui.full) {
      const t = this.live() && !this.g.camp?.fight && ['house', 'tower'].includes(this.tool?.do) ? this.tool : null;
      if (t || this.soft) (this.soft ??= new SoftSpots(this.ui)).frame(t && { ...t, angle: this.turn });
    }
    if (!this.tool || !this.live()) return;
    const c = this.g.stage.cam,
      k = `${this.g.world.rev},${c.focus?.x},${c.focus?.y},${c.dist},${c.yaw}`;
    if (!this.dirty && k === this.key) return;
    this.key = k;
    this.dirty = false;
    if (this.tool.do === 'remove') return this.mark();
    const hide = () => {
      this.g.stage.clear_ghost();
      this.ui.hud.ghost(null);
    };
    if (!this.over) return hide();
    const at = this.g.stage.ground_at(this.m);
    if (!at) return hide();
    const q = this.fit(this.cmd(at));
    if (!q) return hide();
    const pv = this.g.preview(q);
    pv.cmd = q;
    const end = q.do === 'wall' && this.closing(at);
    if (this.laid > 1) this.ui.ringMark(this.first, end);
    pv.word = end && pv.ok ? 'Close the ring' : '';
    if ((q.do === 'wall' && far(q.a, at) < 1) || (q.do === 'paint' && !pv.ok && pv.why.startsWith('Nothing'))) return hide();
    this.g.stage.set_ghost(pv, pv.ok);
    this.ui.hud.ghost(pv, this.m);
  }
  // ----- taking away: the piece under the pointer, or all in the box, stands in red with what comes back beside it -----
  boxed() {
    return !!this.box && far(this.box, this.m) > 6;
  }
  under() {
    if (!this.boxed()) {
      const id = this.g.stage.piece_at(this.m);
      return id ? [id] : [];
    }
    const a = this.box,
      b = this.m,
      x0 = Math.min(a.x, b.x),
      x1 = Math.max(a.x, b.x),
      y0 = Math.min(a.y, b.y),
      y1 = Math.max(a.y, b.y),
      out = [];
    for (const q of this.g.world.pieces.values()) {
      const s = this.g.stage.screen_of(q.p, q.dead ? 0 : q.h * 0.4);
      if (s && !s.behind && s.x >= x0 && s.x <= x1 && s.y >= y0 && s.y <= y1) out.push(q.id);
    }
    return out;
  }
  mark() {
    const st = this.g.stage,
      box = this.boxed(),
      hud = this.ui.hud;
    if (box) {
      const a = this.box,
        b = this.m;
      this.boxEl.hidden = false;
      this.boxEl.style.cssText = `left:${Math.min(a.x, b.x)}px;top:${Math.min(a.y, b.y)}px;width:${Math.abs(a.x - b.x)}px;height:${Math.abs(a.y - b.y)}px`;
    } else this.boxEl.hidden = true;
    const L = this.over || this.box ? this.under() : [],
      key = L.join() + '/' + this.g.world.rev;
    if (key !== this.marked) {
      this.marked = key;
      const T = (this.T = this.g.taking(L));
      T.ids.length ? st.set_ghost({ pieces: T.pieces, tiles: [], gone: [] }, false) : st.clear_ghost();
    }
    const T = this.T;
    hud.mark(L.length && (T.ids.length || T.why) ? T : null, this.m);
  }
  place(at) {
    const c = this.fit(this.cmd(at));
    if (!c) return;
    const end = c.do === 'wall' && this.closing(at),
      r = this.g.order(c);
    if (end && r.ok) {
      this.ui.tool(null);
      this.ui.say('The ring is closed.');
      return;
    }
    if (c.do === 'wall' && r.ok) {
      this.laid++;
      const end = this.g.world.snap(at, 'wall').p;
      if (this.g.endsAt(end) > 1) this.stop();
      else this.from = end;
    }
    this.dirty = true;
  } // the chain ends when the ring closes
  down(m) {
    this.start = m;
    if (!this.tool) return false;
    if (this.tool.do === 'remove') {
      this.box = { ...m };
      this.held = this.dirty = true;
      return true;
    }
    const at = this.g.stage.ground_at(m);
    if (!at) return true;
    this.held = true;
    if (this.tool.do === 'wall') {
      this.press = null;
      if (!this.from) this.begin(at);
      else this.press = at; // the next corner, or the start of another line: a drag says which
    } else if (this.tool.do === 'paint') {
      this.stroke++;
      this.last = null;
      this.brush(at);
    } else {
      this.held = false;
      this.place(at);
    }
    this.dirty = true;
    return true;
  }
  begin(at) {
    this.from = this.first = this.g.world.snap(at, 'wall').p;
    this.laid = 0;
  }
  drag(m) {
    // whoever drags draws from where he pressed, not from where the last line ended or failed
    if (this.press && far(m, this.start) > 8) {
      const at = this.press;
      this.press = null;
      if (far(at, this.from) > 2.4) this.begin(at);
    }
    if (this.tool?.do !== 'paint') return;
    const at = this.g.stage.ground_at(m);
    if (at && (!this.last || far(at, this.last) > 0.35)) this.brush(at);
  }
  up(m) {
    if (!this.tool) {
      if (this.start && far(m, this.start) < 6 && this.live() && !this.g.camp) this.ui.select(this.g.stage.piece_at(m));
      this.start = null;
      return;
    }
    if (!this.held) return;
    this.held = false;
    if (this.tool.do === 'remove') {
      this.m = m;
      const L = this.box ? this.under() : [];
      this.box = null;
      this.boxEl.hidden = true;
      this.dirty = true;
      this.ui.remove(L);
      return;
    }
    if (this.tool.do === 'wall') {
      const at = this.g.stage.ground_at(m);
      if (at && far(this.from, at) >= 1) this.place(at);
    }
    this.last = null;
    this.dirty = true;
  }
  brush(at) {
    const c = this.cmd(at);
    c.stroke = this.stroke;
    const pv = this.g.preview(c);
    if (pv.ok) this.g.order(c);
    else if (!this.last && !pv.why.startsWith('Nothing')) this.ui.say(pv.why, true);
    else if (pv.why.startsWith('Not enough')) this.ui.say(pv.why, true);
    this.last = at;
  }
}
