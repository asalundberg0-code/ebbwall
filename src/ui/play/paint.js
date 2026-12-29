// The brush: painting city districts. A tab of the Build drawer (drawer_build.js add_build_tab). Rules and prices: src/sim/districts.js, always asked by a preview.
// Choose a kind, hold the left button and draw over the ground: blue blocks will be built, red ones cannot be, and the price stands at the pointer. Letting go builds.
//   Escape or the right button while drawing: nothing is built and nothing paid. Undo takes back what was painted last.
//   class Brush { set({ kind, makes } | null)  undo()  close() }   made by the tab; also as ui.brush for tests
import { n_many } from '../../sim/leaf.js';
import { ERA } from '../../sim/eras.js';
import { fx, opened } from '../../sim/ages.js';
import { era_of } from '../../sim/upgrade.js';
import { BLOCKS, MAKES, as_asked, learn_order, learn_way, block_at, block_limit, block_mid, block_rev, room_near, to_city } from '../../sim/districts.js';
import { h, ic, btn, fill } from '../dom.js';
import { Marks } from '../../view/street.js';
import { add_build_tab, costs, lacks, picture } from './drawer_build.js';

const MOST = 110, // blocks of one order
  GOODS = ['stone', 'wood', 'iron', 'gold'],
  SIGN = { homes: 'house', works: 'workshop', market: 'market', learning: 'scriptorium', green: 'garden', port: 'fisher', fort: 'barracks' },
  count = (n) => `${n} ${n === 1 ? 'block' : 'blocks'}`;
// what one block costs here now: the sum of districts.js
export function block_price(c, kind) {
  const p = BLOCKS[kind].price,
    e = Math.max(1, era_of(c, 'you')),
    k = Math.max(0.1, 1 + fx(c, 'price.build', 'you') / 100),
    o = {};
  for (const g of GOODS) if (p[g]) o[g] = Math.ceil(p[g] * (g === 'gold' ? ERA.cost : ERA.mat)[e] * k);
  return o;
}
const painted = (c, pl) => (c.districts || []).reduce((n, D) => n + (D.place === pl.id ? D.blocks.length : 0), 0),
  under = (c, b) => c.land._blocks?.get(b)?.[0] || null;

// ---------------------------------------------------------------- the brush in the hand
export class Brush {
  constructor(ui, tell) {
    this.ui = ui;
    this.k = ui.game.camp;
    this.c = this.k.c;
    this.stage = ui.game.stage;
    this.tell = tell; // called when something it shows has changed
    this.tool = null; // { kind, makes } or { clear: true }
    this.list = []; // blocks drawn over, in their order
    this.on = false; // the button is held
    this.past = []; // what can be taken back: { id, blocks }
    this.pv = null;
    this.m = { x: 0, y: 0 };
    if (this.stage.scene && this.stage.land?.top) (this.marks = new Marks(this.stage.scene)), (this.free = new Marks(this.stage.scene));
    this.tip = h('div.btip', { hidden: true });
    ui.root.append(this.tip);
    const canvas = this.stage.canvas,
      mine = (e) => this.tool && e.target === canvas && this.live(),
      eat = (e) => {
        e.stopImmediatePropagation();
        e.preventDefault();
      };
    this.ears = {
      pointerdown: (e) => {
        if (!mine(e)) return;
        if (this.on && e.button) {
          this.stop();
          return eat(e);
        }
        if (e.button) return;
        this.m = { x: e.clientX, y: e.clientY };
        this.on = true;
        this.old = null;
        this.list = [];
        this.last = null;
        this.place = null;
        canvas.setPointerCapture?.(e.pointerId);
        this.step();
        eat(e);
      },
      pointermove: (e) => {
        if (!mine(e)) return this.tool && !this.on && this.hide();
        this.m = { x: e.clientX, y: e.clientY };
        if (this.on || !e.buttons) eat(e);
        this.soon();
      },
      pointerup: (e) => {
        if (!this.on || e.button) return;
        this.m = { x: e.clientX, y: e.clientY };
        this.step();
        this.build();
        eat(e);
      },
      pointercancel: () => this.on && this.stop(),
      keydown: (e) => {
        if (!this.tool || e.repeat || !this.live() || /^(INPUT|TEXTAREA)$/.test(e.target?.tagName)) return; // a page over the land has the keys
        if (e.key === 'Escape') {
          if (this.on) this.stop();
          else this.set(null);
          this.ui.shutT = performance.now(); // a second Esc right after it opens no menu
          eat(e);
        } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && this.past.length) {
          this.undo();
          eat(e);
        }
      },
    };
    // the window hears first, so neither the camera nor the armies take what belongs to the brush
    for (const k in this.ears) addEventListener(k, this.ears[k], true);
  }
  live() {
    return this.ui.game.state === 'land' && !this.ui.menu && !this.ui.big;
  }
  set(tool) {
    this.stop();
    this.done = null;
    this.old = null;
    this.pick = null;
    this.tool = tool;
    if (tool) this.ui.hands.set(null);
    this.stage.canvas.style.cursor = tool ? 'crosshair' : '';
    this.room();
    this.tell();
  }
  // learning blocks instead of a science park (net.js): the best blocks for them are marked, and one button builds them there
  teach(pl) {
    const order = learn_order(this.c, pl, true),
      W = learn_way(this.c, pl);
    this.set({ kind: 'learning' });
    if (!order) return;
    const r = this.k.ask(order);
    if (!r.ok) return;
    this.pick = [...r.blocks];
    this.old = {
      ...{ n: r.turned, blocks: r.n, cost: r.cost, turn: 1, order: as_asked(order, r.blocks), place: pl },
      why: `${W.of} full learning blocks count like a science park. ${pl.name} has ${W.laid || 'none'} of them. ${r.why.replace(/^[^.]*\. ?/, '')}`.trim(),
    };
    const m = block_mid(this.c.land, this.pick[0]);
    this.k.fly({ x: m.x, y: m.y + 16 }, 60); // above the drawer
    this.fkey = '';
    this.room();
    this.tell();
  }
  // where there is room for this kind: green, and yellow where old buildings would have to go
  room() {
    const T = this.tool;
    if (!this.free) return;
    if (!T?.kind || !this.live()) return void (this.free.hide(), (this.fkey = ''));
    const p = this.spot() || this.k.here().p,
      pl = this.owner(p),
      key = [T.kind, pl.id, block_rev(this.c), this.c.land.plan_rev, Math.round(p.x / 24), Math.round(p.y / 24), this.pick || ''].join();
    if (key === this.fkey) return;
    this.fkey = key;
    this.free.show(
      [...(this.pick || []).map((b) => ({ b, blue: 1 })), ...room_near(this.c, pl, T.kind, p).filter((x) => !this.pick?.includes(x.b))].map(({ b, old, blue }) => {
        const m = block_mid(this.c.land, b);
        return { x0: m.x - 4, y0: m.y - 4, c: blue ? 0 : old ? 4 : 3 };
      }),
      this.stage.land,
    );
  }
  stop() {
    this.on = false;
    this.list = [];
    this.hide();
  }
  hide() {
    cancelAnimationFrame(this.wait); // else the next picture shows it all again
    this.wait = null;
    this.pv = null;
    this.key = '';
    this.marks?.hide();
    this.tip.hidden = true;
  }
  // at most one look in each picture, however fast the hand is
  soon() {
    this.wait ??= requestAnimationFrame(() => {
      this.wait = null;
      if (this.tool) this.step();
    });
  }
  spot() {
    const p = this.stage.ground_at(this.m),
      H = this.c.land.HALF;
    return p && Math.max(Math.abs(p.x), Math.abs(p.y)) < H ? p : null;
  }
  step() {
    const p = this.spot(),
      land = this.c.land;
    if (!this.on) this.room();
    if (!p) return this.on ? undefined : this.hide();
    if (this.on) {
      // every block between the last spot and this one
      const a = this.last || p,
        n = Math.max(1, Math.ceil(Math.hypot(p.x - a.x, p.y - a.y) / 2));
      for (let i = 0; i <= n; i++) {
        const b = block_at(land, { x: a.x + ((p.x - a.x) * i) / n, y: a.y + ((p.y - a.y) * i) / n });
        if (!this.list.includes(b) && this.list.length < MOST) this.list.push(b);
      }
      this.last = p;
    } else {
      const b = block_at(land, p);
      if (this.done === b) return this.hide(); // just painted: the houses are to be seen, not a red square
      this.done = null;
      this.list = [b];
    }
    this.place ??= null;
    if (!this.on || !this.place) this.place = this.owner(p);
    this.look();
  }
  owner(p) {
    const z = this.c.land.place_at?.(p);
    return z && z.owner === 'you' && z.kind !== 'site' ? z : this.k.here();
  }
  // the order for what is drawn over. Next to a district of the same kind it grows, else a new one begins
  order() {
    const T = this.tool,
      w = this.c.land.N / 8;
    if (T.clear) return null;
    for (const b of this.list)
      for (const o of [b - 1, b + 1, b - w, b + w]) {
        const D = under(this.c, o);
        if (D && D.place === this.place.id && D.kind === T.kind && (D.kind !== 'works' || D.makes === T.makes))
          return { do: 'district', id: D.id, add: [...this.list] };
      }
    return { do: 'district', place: this.place.id, kind: T.kind, makes: T.makes, blocks: [...this.list] };
  }
  // taking away: one order for every district that was touched
  orders() {
    const m = new Map();
    for (const b of this.list) {
      const D = under(this.c, b);
      if (D && this.c.places.get(D.place)?.owner === 'you') m.set(D.id, [...(m.get(D.id) || []), b]);
    }
    return [...m].map(([id, clear]) => ({ do: 'district', id, clear }));
  }
  look() {
    const key = [this.list.join(), this.on, this.place?.id, this.c.land._blocks?.rev, Math.floor(this.c.t)].join('/');
    if (key !== this.key) {
      this.key = key;
      const land = this.c.land,
        at = (b, c) => {
          const m = block_mid(land, b);
          return { x0: m.x - 4, y0: m.y - 4, c };
        };
      if (this.tool.clear) {
        const L = this.orders(),
          back = {};
        let n = 0;
        for (const o of L) {
          const r = this.k.ask(o);
          n += o.clear.length;
          for (const g in r.cost) back[g] = (back[g] || 0) - r.cost[g];
        }
        this.pv = { ok: n > 0, n, cost: {}, back, why: n ? '' : 'No district here.' };
        this.marks?.show(
          L.flatMap((o) => o.clear.map((b) => at(b, 2))),
          this.stage.land,
        );
      } else {
        const r = this.k.ask(this.order()),
          good = new Set(r.blocks);
        this.pv = { ...r, n: r.n || 0 };
        this.marks?.show(
          this.list.map((b) => at(b, good.has(b) ? 0 : r.old ? 4 : 1)),
          this.stage.land,
        );
      }
      this.say();
    }
    const T = this.tip,
      W = innerWidth;
    T.hidden = false;
    T.style.left = Math.min(W - 270, this.m.x + 20) + 'px';
    T.style.top = Math.max(8, Math.min(innerHeight - 110, this.m.y - 66)) + 'px';
  }
  say() {
    const v = this.pv,
      S = this.c.places.get(this.place?.id)?.store || {},
      back = v.back && GOODS.filter((g) => v.back[g] > 0);
    fill(
      this.tip,
      this.tool.clear
        ? h('b', {}, v.ok ? `Pull down ${count(v.n)}` : v.why)
        : h('b', {}, v.ok || v.old ? `${BLOCKS[this.tool.kind].name}: ${count(v.old?.blocks ?? v.n)}` : 'Not here'),
      v.ok && !this.tool.clear ? costs(v.cost, Object.keys(v.cost).filter((g) => v.cost[g] > (S[g] || 0)).map((g) => [g, 0]), 17) : null, // prettier-ignore
      back?.length ? h('span.bback', {}, 'Half comes back:', costs(v.back, [], 17)) : null,
      !this.tool.clear && v.why ? h('span.bwhy' + (v.ok || v.old ? '' : '.bad'), {}, v.ok ? v.why.replace(/^[^.]*\. ?/, '') : v.old ? `${v.old.turn ? (v.old.n === 1 ? 'What stands there goes' : `${v.old.n} blocks go`) : v.old.n === 1 ? 'An old building goes' : `${v.old.n} old buildings go`} first. You are asked before.` : v.why) : null,
    );
  }
  build() {
    const v = this.pv,
      land = this.c.land;
    this.on = false;
    if (!v || !this.list.length) return this.stop();
    if (this.tool.clear) {
      let n = 0;
      for (const o of this.orders()) if (this.k.act(o).ok) n++;
      if (n) this.ui.game.sound.play('undo', 0.5);
      this.past = this.past.map((x) => ({ ...x, blocks: x.blocks.filter((b) => land._blocks.has(b)) })).filter((x) => x.blocks.length);
    } else if (!v.ok) {
      this.old = v.old ? { ...v.old, order: as_asked({ ...this.order(), ...(v.old.turn ? { turn: 1 } : { old: 1 }) }, v.old.list), place: this.place } : null;
      if (!v.old) this.ui.say(v.why, true); // else the drawer says it, with a button
      this.ui.game.sound.play('no', 0.4);
    } else {
      const blocks = [...(v.blocks || [])],
        r = this.k.act(this.order());
      if (r.ok) {
        const D = under(this.c, blocks[0]);
        if (D) this.past.push({ id: D.id, blocks });
        if (this.past.length > 20) this.past.shift();
        this.done = block_at(land, this.last);
        this.ui.game.sound.play('coin', 0.45);
      }
    }
    this.stage.update_world();
    this.list = [];
    this.hide();
    this.soon();
    this.tell();
  }
  // the old houses go and the district comes in their place
  rebuild() {
    const o = this.old;
    this.old = null;
    this.pick = null;
    this.fkey = '';
    if (o && this.k.act(o.order).ok) {
      this.ui.game.sound.play('coin', 0.45);
      this.stage.update_world();
    }
    this.room();
    this.tell();
  }
  // the blocks painted last, as far as they still stand
  undo() {
    const x = this.past.pop();
    if (!x) return;
    const blocks = x.blocks.filter((b) => under(this.c, b)?.id === x.id);
    if (blocks.length && this.k.act({ do: 'district', id: x.id, clear: blocks }).ok) {
      this.ui.game.sound.play('undo', 0.5);
      this.stage.update_world();
    }
    this.stop();
    this.tell();
  }
  close() {
    this.set(null);
    for (const k in this.ears) removeEventListener(k, this.ears[k], true);
    cancelAnimationFrame(this.wait);
    this.tip.remove();
    for (const M of [this.marks, this.free])
      if (M) {
        M.me.removeFromParent();
        M.me.geometry.dispose();
        M.me.material.dispose();
      }
  }
}

// ---------------------------------------------------------------- the tab
const last = { makes: 'build' };
class Tab {
  constructor(ui, box, want) {
    dress();
    Object.assign(this, { ui, box, k: ui.game.camp, c: ui.game.camp.c, key: '' });
    this.brush = ui.brush = new Brush(ui, () => this.draw());
    this.tiles = h('div.dtiles');
    this.foot = h('div.dsay.bfoot');
    fill(box, h('div.bpaint', {}, this.tiles, this.foot));
    if (want === 'learning') this.brush.teach(this.k.here());
    this.draw();
  }
  // '' or why this kind cannot be painted at all now
  shut(pl, kind) {
    const b = block_at(this.c.land, pl.p),
      r = this.k.ask({ do: 'district', place: pl.id, kind, blocks: [b], makes: kind === 'works' ? this.makes()[0] : undefined });
    return r.ok || r.blocks ? '' : r.why; // blocks: it was a matter of the ground or the price, not of the kind
  }
  makes() {
    const L = Object.keys(MAKES).filter((m) => MAKES[m].needs.some((n) => opened(this.c, n)));
    return L.length ? L : ['build'];
  }
  draw() {
    if (!this.brush) return;
    const c = this.c,
      pl = this.k.here(),
      T = this.brush.tool,
      room = block_limit(pl),
      n = painted(c, pl),
      e = Math.max(1, era_of(c, 'you')),
      can = this.makes();
    if (!can.includes(last.makes)) last.makes = can[0];
    // the tools of the drawer and the brush are never in the hand together
    if (T && this.ui.hud.tab) return this.brush.set(null);
    const cells = Object.keys(BLOCKS).map((kind) => {
        const cost = block_price(c, kind),
          off = this.shut(pl, kind);
        return { kind, cost, off, short: lacks(c, pl, cost).short };
      }),
      key = JSON.stringify([pl.id, room, n, T, e, cells, this.brush.past.length, last.makes, can, this.brush.old?.why, to_city(c, pl)?.text]);
    if (key === this.key || this.box.querySelector(':active')) return;
    this.key = key;
    fill(
      this.tiles,
      ...cells.map(({ kind, cost, off, short }) => {
        const on = T?.kind === kind,
          b = btn('', 'none', { cls: 'dtile' + (on ? ' on' : '') + (off ? ' shut' : ''), n: 'paint-' + kind, tip: BLOCKS[kind].does }, () => {
            if (off) return void this.ui.say(off, true);
            this.brush.set(on ? null : { kind, makes: kind === 'works' ? last.makes : undefined });
          });
        b.append(
          h('span.dbox', {}, picture(this.ui, { block: { kind, era: e, region: pl.region }, tall: e > 3 ? 7 : 4.4 }, 92, 56, SIGN[kind])),
          h('b', {}, BLOCKS[kind].name),
          costs(cost, off ? [] : short, 14),
        );
        return h('div.dcell', {}, b);
      }),
      (() => {
        const b = btn('', 'none', { cls: 'dtile' + (T?.clear ? ' on' : '') + (n ? '' : ' shut'), n: 'paint-clear', off: !n }, () => this.brush.set(T?.clear ? null : { clear: true })); // prettier-ignore
        b.append(h('span.dbox.bbox', {}, ic('remove', 34)), h('b', {}, 'Pull down'), h('span.doff', {}, 'Half comes back'));
        return h('div.dcell', {}, b);
      })(),
    );
    const grow = to_city(c, pl),
      off = T?.kind ? '' : cells.every((x) => x.off) ? cells[0].off + (grow ? ' ' + grow.text : '') : '',
      line = off
        ? off
        : T?.clear
          ? 'Hold the left button and draw over blocks. Half their price comes back.'
          : T
            ? this.brush.old
              ? this.brush.old.why
              : `${BLOCKS[T.kind].does} Draw over the green ground. On the yellow, old buildings go first.`
            : 'Choose a kind, then draw over the ground. The blocks build themselves.';
    fill(
      this.foot,
      h('span.grow' + (off ? '.warn' : ''), {}, line),
      grow?.go && off ? btn(grow.go === 'build:homes' ? 'Build homes' : 'Build farms', 'parch', { cls: 'sm', n: 'grow-city' }, () => this.ui.go(grow.go)) : null,
      grow?.big && off
        ? btn(`Paint in ${grow.big.name}`, 'brass', { cls: 'sm', n: 'paint-big', tip: `${grow.big.name} has ${Math.floor(grow.big.people)} people` }, () => this.ui.go(`at:${grow.big.id}:build:districts`))
        : null,
      T?.kind === 'works' && can.length > 1
        ? h(
            'div.dform',
            {},
            h('span', {}, 'It makes'),
            h(
              'div.dseg',
              {},
              ...can.map((m) =>
                btn(SHORT[m] || MAKES[m].name, 'none', { cls: 'seg' + (last.makes === m ? ' on' : ''), n: 'makes-' + m, tip: MAKES[m].name }, () => {
                  last.makes = m;
                  this.brush.set({ kind: 'works', makes: m });
                }),
              ),
            ),
          )
        : null,
      this.brush.old
        ? (() => {
            const O = this.brush.old,
              b = btn(O.n ? `Pull down ${n_many(O.n, O.turn ? 'block' : 'old building')}, build ${count(O.blocks)}` : `Build ${count(O.blocks)} there`, 'brass', { cls: 'sm', n: 'paint-old' }, () => this.brush.rebuild());
            b.append(costs(O.cost, [], 15));
            return b;
          })()
        : null,
      room ? h('span.bnum', {}, `${n} of ${n_many(room, 'block')}`) : null,
      btn(
        'Undo',
        'parch',
        { ic: 'undo', n: 'paint-undo', off: !this.brush.past.length, tip: 'Takes back what you painted last. Half its price comes back.' },
        () => this.brush.undo(),
      ),
    );
  }
  close() {
    const b = this.brush;
    this.brush = null;
    b.close();
    if (this.ui.brush === b) this.ui.brush = null;
  }
}
const SHORT = { build: 'Wood, stone', arms: 'Arms', comfort: 'Goods', steel: 'Steel', chips: 'Chips' };

const CSS = `
.bpaint { display:flex; flex-direction:column; gap:9px; } .bbox { width:92px; height:56px; display:grid; place-items:center; color:#7a2316; } .bfoot .bnum { color:var(--gold); white-space:nowrap; } .bfoot .grow { flex:1; }
.btip { position:fixed; z-index:30; pointer-events:none; max-width:250px; display:flex; flex-direction:column; align-items:flex-start; gap:4px; padding:7px 11px 8px; border-radius:8px; color:var(--ink); background:linear-gradient(#f6e6c0,#e0c592); box-shadow:0 0 0 1.5px #5d3b12,0 4px 12px rgba(10,4,0,.5); font:400 15px/1.2 Palatino,serif; } .btip[hidden] { display:none; }
.btip b { font:700 16px/1.1 Palatino,serif; } .btip .dcost { font-size:16px; } .btip .bwhy.bad { color:#8e1d0e; } .bback { display:flex; flex-wrap:wrap; gap:3px 7px; }
`;
let dressed = false;
function dress() {
  if (dressed) return;
  dressed = true;
  document.head.append(h('style', {}, CSS));
}
add_build_tab({
  id: 'districts',
  name: 'Districts',
  at: 1,
  open: (c, pl) => !!c.full && pl.kind !== 'site' && (era_of(c, 'you') > 0 || !!c.districts?.length),
  make: (ui, box, want) => new Tab(ui, box, want),
});
