// Ordering a road, a railway, a highway, a bridge or a dyke. Two presses: where it begins, where it goes. In between one sees the line, the price, how long it takes and what is in the way.
//   begin(ui, kind, from)   takes the tool in hand; it works over the land and on the World map alike, one at a time. end() puts it away
//   aim()                   the tool in hand, or null: { from, to, line, ok, over(placeId), press(placeId) }
//   draw_ways(g, c, o, dot, s)   all ways as the painted maps show them. ways_key(c): another text when that picture is another
// The rules are sim/ways.js: this file only asks (preview with look: true, again at each picture while it answers wait: true) and sends the order {do: 'way'}.
import { h, ic, btn, fill, good_icon } from '../dom.js';
import { add_tile, costs } from './drawer_build.js';
import { WAYS, price_way, first_line, first_pair } from '../../sim/ways.js';
import { ways_out } from '../../sim/way_out.js';
import { way_buttons } from './way_buttons.js';
import { opened, needs_text } from '../../sim/ages.js';
import { known_place } from '../../sim/fog.js';
import { span } from '../../sim/problems.js';
import { need_key, name_of } from '../../sim/goods.js';

const SETS = { way_road: ['road', 'paved', 'highway'], way_rail: ['rail', 'maglev'], way_bridge: ['bridge'], way_dyke: ['dyke'] },
  set_of = (kind) => Object.values(SETS).find((l) => l.includes(kind)),
  far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  dot = (s) => (/[.!?]$/.test(s) ? s : s + '.'),
  best = (c, l) => l.filter((k) => opened(c, k)).at(-1),
  MORE = 10; // the price in the drawer is for so many steps
const STYLE = `
.waytool { position:absolute; left:50%; top:64px; transform:translateX(-50%); width:min(560px,calc(100vw - 40px)); box-sizing:border-box; z-index:30; padding:11px 14px 12px !important; display:flex; flex-direction:column; gap:7px; pointer-events:auto; font:16px/1.3 Palatino,'Palatino Linotype',serif; }
.waytool.onmap { top:102px; left:calc(50% - 155px); }
.waytool .wthead { display:flex; align-items:center; gap:8px; } .waytool .wthead b { font:400 21px/1 Luminari,Palatino,serif; flex:1; }
.waytool .wtline { min-height:21px; } .waytool .wtbad { color:#a3200f; font-weight:700; } .waytool .wtgood { color:#2f5a2a; }
.waytool .wtrow { display:flex; align-items:center; gap:8px; flex-wrap:wrap; min-height:30px; } .waytool .wtrow .grow { flex:1; }
.waytool .dcost { font-size:16px; }
.waytool .wtneed { display:flex; align-items:center; gap:7px; min-height:27px; font-size:16px; } .waytool .wtneed b { min-width:58px; white-space:nowrap; flex:none; } .waytool .wtneed.miss { color:#a3200f; font-weight:700; } .waytool .wtneeds { display:grid; grid-template-columns:repeat(3,auto); justify-content:start; gap:2px 22px; } .waytool .wtneed.miss { grid-column:1/-1; }`;
let now = null,
  styled = false;
export const aim = () => now;
export function end() {
  now?.close();
  now = null;
}
export function begin(ui, kind, from = '') {
  end();
  now = new WayAim(ui, kind);
  if (from) now.press(from);
  else if (kind === 'rail' && first_line(now.c)) now.propose(first_pair(now.c));
  return now;
}
// is there anything to order at all: for the button on the map
export const can_order = (c) => c.full && opened(c, 'road');
export const best_road = (c) => best(c, SETS.way_road) || 'road';

class WayAim {
  constructor(ui, kind) {
    if (!styled) document.head.append(h('style', {}, STYLE));
    styled = true;
    this.ui = ui;
    this.k = ui.game.camp;
    this.c = this.k.c;
    this.kind = kind;
    this.from = this.to = '';
    this.pts = null; // a line drawn by hand
    this.ans = null;
    this.key = this.was = '';
    this.el = h('div.waytool.sheet', { 'data-n': 'way-tool' });
    ui.root.append(this.el);
    this.on = [
      ['pointerdown', (e) => this.down(e)],
      ['pointermove', (e) => this.move(e)],
      ['pointerup', (e) => this.up(e)],
      ['keydown', (e) => this.press_key(e)],
    ];
    for (const [k, f] of this.on) addEventListener(k, f, true);
    const go = () => {
      if (this.gone) return;
      this.raf = requestAnimationFrame(go);
      this.frame();
    };
    go();
  }
  close() {
    this.gone = true;
    cancelAnimationFrame(this.raf);
    for (const [k, f] of this.on) removeEventListener(k, f, true);
    this.el.remove();
    this.ui.game.stage?.ways?.show(null);
  }
  get draws() {
    return this.kind === 'dyke';
  }
  get line() {
    return this.ans?.line || (this.draws ? this.pts : null);
  }
  get ok() {
    return !!this.ans?.ok;
  }
  name(id) {
    return this.c.places.get(id)?.name || '';
  }
  pick(kind) {
    this.kind = kind;
    this.ans = null;
    this.key = '';
    this.go = false; // an order still waiting for its line was for the other kind
    if (this.draws) this.from = this.to = '';
  }
  // a line that could be ordered at once: the player says yes, or presses another place
  propose(x) {
    if (!x) return;
    this.from = x.from;
    this.to = x.to;
    this.fixed = this.idea = true;
  }
  // ----- the two presses -----
  over(id) {
    if (this.sure || this.fixed || this.go) return; // a pressed place stays pressed while its line is sought
    this.to = this.from && id !== this.from ? id || '' : '';
  }
  press(id) {
    if (this.draws) return;
    this.sure = '';
    if (!id) return void this.ui.say('Press a place: a town, a castle or a village.');
    if (!this.from) {
      const p = this.c.places.get(id);
      if (!p) return;
      if (p.owner !== 'you') return void this.ui.say(`${p.name} is not yours. Begin at a place of yours.`, true);
      this.from = id;
      this.ui.game.sound.play('click', 0.4);
      return;
    }
    if (id === this.from) {
      this.from = this.to = '';
      this.fixed = this.go = false;
      return;
    }
    this.fixed = this.idea = false;
    this.to = id;
    if (WAYS[this.kind].train) return void (this.fixed = this.idea = true); // the whole bill first, then the button
    this.ask();
    this.go = true;
    this.send();
  }
  cmd() {
    if (this.draws) return this.pts?.length > 1 ? { do: 'way', kind: 'dyke', pts: this.pts } : null;
    return this.from && this.to ? { do: 'way', kind: this.kind, from: this.from, to: this.to, ...(this.kind === 'rail' && { stations: true }) } : null;
  }
  // The answer is asked for again when something it depends on is another; while the line is being looked for, at each picture.
  ask() {
    const q = this.cmd(),
      key = q ? JSON.stringify(q) : '',
      t = performance.now();
    if (!q) {
      this.ans = null;
      this.key = '';
      return;
    }
    if (key === this.key && !this.ans?.wait && t < this.next) return;
    this.key = key;
    this.next = t + 1000;
    this.ans = this.k.ask({ ...q, look: true });
  }
  send() {
    if (!this.go || !this.ans || this.ans.wait) return;
    this.go = false;
    if (!this.ans.ok) {
      this.fixed = !!this.there(); // what stands there already can be changed: the buttons stay
      this.ui.game.sound.play('no', 0.4);
      return;
    }
    const a = this.ans,
      r = this.k.act(this.cmd());
    if (!r.ok) return;
    this.ui.game.sound.play('build', 0.5);
    this.ui.say(`${a.stations?.length ? 'The stations and the rails begin' : 'They begin'} today. Ready in ${span(a.days)}.`);
    end();
  }
  // your own way between the two, if there is one
  there() {
    const rail = !!WAYS[this.kind].train;
    return (
      this.c.ways.find(
        (w) =>
          w.pts &&
          w.owner === 'you' &&
          ((w.a === this.from && w.b === this.to) || (w.b === this.from && w.a === this.to)) &&
          !!WAYS[w.kind].train === rail &&
          (w.kind === 'bridge') === (this.kind === 'bridge'),
      ) || null
    );
  }
  change(w, what) {
    if (what === 'remove' && this.sure !== 'remove') {
      this.sure = 'remove';
      return;
    }
    this.sure = '';
    const r = this.k.act({ do: 'way', id: w.id, what });
    if (r.ok && what === 'remove') this.fixed = false;
    this.key = '';
  }
  // ----- every picture -----
  frame() {
    const u = this.ui,
      st = u.game.stage;
    if (u.game.camp !== this.k || u.game.state !== 'land' || this.k.fight || (this.draws && u.menu)) return end();
    if (!u.menu && this.m && !this.draws) {
      // what lies under a pointer that rests on a view that rests is looked for once
      const e = st.cam.camera?.matrixWorld.elements,
        at = [this.m.x, this.m.y, e?.[12], e?.[13], e?.[14], e?.[8], e?.[10], this.from, this.to, this.fixed].join();
      if (at !== this.at) ((this.at = at), this.over(this.place_at(this.m)));
    }
    this.ask();
    this.send();
    if (this.gone) return;
    st.ways?.show(this.line, this.ok || !!this.ans?.wait);
    this.paint();
  }
  // the place under the pointer over the land: its ground, or its name
  place_at(m) {
    const st = this.ui.game.stage,
      p = st.ground_at(m);
    const name = st.names?.at(m);
    if (name && known_place(this.c, name)) return name;
    if (!p) return '';
    const r = Math.max(15, st.cam.dist * 0.07);
    let id = '',
      d = 1e9;
    for (const q of this.c.places.values()) {
      const e = far(q.p, p) - (q.kind === 'village' || q.kind === 'site' ? 0 : 6);
      if (e < r && e < d && known_place(this.c, q.id)) {
        d = e;
        id = q.id;
      }
    }
    return id;
  }
  // every good of the whole order, what you have of it, and beside what is missing how you get it
  bill(cost) {
    const c = this.c;
    return Object.keys(cost)
      .map((g) => {
        const r = need_key(c, { [g]: cost[g] }, 1, 'you').rows[0],
          need = Math.ceil(r.need),
          have = Math.floor(r.have),
          ok = have >= need,
          out = ok ? [] : ways_out(c, g, need - have),
          hint = !ok && g === 'steel' && !opened(c, 'steelworks') ? `${needs_text(c, 'steelworks', 'you').replace(/^Needs: (.*?)[.]?$/, 'Learn $1')}, and a steelworks makes it.` : '';
        return { g, need, have, ok, out, hint };
      })
      .sort((a, b) => a.ok - b.ok);
  }
  needs(bill, ans) {
    const n = ans.stations?.length || 0;
    return h(
      'div',
      { 'data-n': 'way-bill' },
      h('div', { style: 'margin-bottom:3px' }, n ? `The rails and ${n === 2 ? 'both stations' : `the station in ${this.name(ans.stations[0])}`}, all in one order:` : 'The rails take:'),
      h(
        'div.wtneeds',
        {},
        ...bill.map((r) =>
          h(
            'div.wtneed' + (r.ok ? '' : '.miss'),
            { 'data-n': 'way-need-' + r.g },
            ic(good_icon(r.g), 19),
            h('span', {}, name_of(r.g)),
            h('b', {}, r.ok ? String(r.need) : `${r.need}, you have ${r.have}`),
            ...way_buttons(this.k, r.out, () => ((this.key = ''), (this.was = ''))),
            r.hint ? h('small', { style: 'color:var(--ink);font-weight:400' }, r.hint) : null,
          ),
        ),
      ),
    );
  }
  paint() {
    const { c, ans } = this,
      kinds = set_of(this.kind).filter((k) => opened(c, k)),
      a = this.name(this.from),
      b = this.name(this.to),
      w = this.to || this.fixed ? this.there() : null;
    let line = '',
      cls = '';
    if (this.draws) line = this.pts ? '' : 'Hold the mouse button and draw it along a river or a shore.';
    else if (!this.from) line = 'Press the place where it begins. It must be yours.';
    else if (!this.to) line = `From ${a}. Now point at the place where it goes, then press it.`;
    if (ans && !line) {
      if (ans.wait) line = `From ${a} to ${b}. They look for the best line...`;
      else if (ans.ok && ans.time?.was && Math.round(ans.time.was) <= Math.round(ans.time.is))
        line = `${a} to ${b}: no faster for your army. The road that is there is as good.`;
      else if (ans.ok) ((line = dot(ans.text || 'It can stand here')), (cls = 'wtgood'));
      else ((line = dot(ans.why)), (cls = 'wtbad'));
      if (ans.line && WAYS[this.kind].train && /^Not enough/.test(ans.why || '')) ((line = `${a} to ${b}. What is missing stands in red.`), (cls = '')); // the bill below says which
    }
    const has = ans && !ans.wait && ans.days && Object.keys(ans.cost || {}).length,
      short = has
        ? Object.keys(ans.cost)
            .filter((g) => need_key(c, { [g]: ans.cost[g] }, 1, 'you').why)
            .map((g) => [g, 1])
        : [],
      bill = has && WAYS[this.kind].train ? this.bill(ans.cost) : null,
      key = JSON.stringify([
        bill?.map((r) => [r.g, r.need, r.ok || r.have, r.out.map((w) => w.btn), r.hint]),
        this.idea,
        this.kind,
        kinds,
        line,
        cls,
        has && ans.cost,
        has && ans.days,
        short,
        w && [w.id, w.p >= 1, !!w.up, w.stop, w.gaps.length],
        this.sure,
        !!this.ui.menu,
      ]);
    if (key === this.was || this.el.querySelector(':active')) return;
    this.was = key;
    this.el.classList.toggle('onmap', !!this.ui.menu); // there it leaves the tabs of the page free
    const act = (n, t, what, kind = 'parch') => btn(t, kind, { cls: 'sm', n: 'way-' + n }, () => this.change(w, what));
    fill(
      this.el,
      h(
        'div.wthead',
        {},
        ic('road', 24),
        h('b', {}, WAYS[this.kind].name),
        ...(kinds.length > 1
          ? kinds.map((k) => btn(WAYS[k].name, 'none', { cls: 'seg' + (k === this.kind ? ' on' : ''), n: 'way-kind-' + k }, () => this.pick(k)))
          : []),
        btn('', 'parch', { ic: 'cross', icSize: 14, cls: 'sm', tip: 'Not now (Esc)', n: 'way-close' }, end),
      ),
      h('div.wtline', { cls }, h('span' + (cls ? '.' + cls : ''), {}, line)),
      bill ? this.needs(bill, ans) : null,
      has || w || (!this.ui.menu && !this.draws)
        ? h(
            'div.wtrow',
            {},
            has && !bill ? costs(ans.cost, short, 17) : null,
            has ? h('span', {}, `Work: ${span(ans.days)}.`) : null,
            this.idea && has ? btn('Build the railway', 'brass', { cls: 'sm', n: 'way-order', off: !ans.ok }, () => ((this.go = true), this.send())) : null,
            this.idea && has ? h('i', {}, 'Or press another place of yours.') : has && ans.ok && !this.draws ? h('i', {}, 'Press to order it.') : null,
            h('span.grow'),
            w && w.gaps.length ? act('mend', 'Mend it', 'mend') : null,
            w && (w.p < 1 || w.up) ? act('stop', w.stop ? 'Go on building' : 'Stop the work', 'stop') : null,
            w ? act('remove', this.sure ? 'Really take it away?' : 'Take it away', 'remove', this.sure ? 'red' : 'parch') : null,
            !this.ui.menu && !this.draws
              ? btn('On the map', 'parch', { ic: 'map', icSize: 16, cls: 'sm', n: 'way-map' }, () => this.ui.go('world:map'))
              : null,
          )
        : null,
    );
  }
  // ----- over the land: a press that moves less than six dots chooses, anything else turns or moves the view as always -----
  mine(e) {
    return !this.ui.menu && e.target === this.ui.game.stage.canvas;
  }
  down(e) {
    if (!this.mine(e)) return;
    if (e.button === 2) {
      e.stopImmediatePropagation();
      e.preventDefault();
      return this.back();
    }
    if (e.button !== 0) return;
    this.start = { x: e.clientX, y: e.clientY };
    if (!this.draws) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    this.go = false;
    this.pts = this.raw = null;
    this.add(this.start);
  }
  add(m) {
    const p = this.ui.game.stage.ground_at(m);
    if (!p) return;
    const L = (this.raw ||= []);
    if (L.length && far(L.at(-1), p) < 1.5) return;
    L.push({ x: p.x, y: p.y });
    if (L.length > 1) this.pts = thin(L);
  }
  move(e) {
    this.m = this.mine(e) ? { x: e.clientX, y: e.clientY } : null;
    if (!this.start || !this.draws) return;
    e.stopImmediatePropagation();
    if (this.m) this.add(this.m); // off the land the line waits where it is
  }
  up(e) {
    const s = this.start;
    this.start = null;
    if (!s || e.button !== 0) return;
    if (this.draws) {
      e.stopImmediatePropagation();
      this.key = '';
      this.ask();
      this.go = !!this.ans;
      return this.send();
    }
    const m = { x: e.clientX, y: e.clientY };
    if (far(s, m) > 6 || !this.mine(e)) return;
    this.ui.orders.l = null; // this press chooses for the road, it opens no card
    this.press(this.place_at(m));
  }
  // one step back: the first place, then the tool
  back() {
    this.go = false;
    if (this.sure) this.sure = '';
    else if (this.fixed) ((this.fixed = false), (this.to = ''));
    else if (this.from) this.from = this.to = '';
    else end();
  }
  press_key(e) {
    if (e.key !== 'Escape' || e.repeat) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    this.ui.shutT = performance.now();
    this.back();
  }
}
// a line by hand with as few bends as it needs
function thin(L) {
  for (let eps = 0.7; ; eps *= 1.5) {
    const keep = new Set([0, L.length - 1]),
      todo = [[0, L.length - 1]];
    while (todo.length) {
      const [a, b] = todo.pop(),
        A = L[a],
        B = L[b],
        l = far(A, B) || 1;
      let at = -1,
        d = eps;
      for (let i = a + 1; i < b; i++) {
        const e = far(A, B) < 1e-6 ? far(A, L[i]) : Math.abs((B.x - A.x) * (L[i].y - A.y) - (B.y - A.y) * (L[i].x - A.x)) / l; // a ring ends where it began
        if (e > d) ((d = e), (at = i));
      }
      if (at > 0) (keep.add(at), todo.push([a, at], [at, b]));
    }
    if (keep.size <= 38) return [...keep].sort((a, b) => a - b).map((i) => L[i]);
  }
}

// ---------------------------------------------------------------- in the Build drawer
const tile = (id, name, words, pic) => ({
  id,
  name,
  words,
  pic,
  show: (c) => c.full && SETS[id].some((k) => WAYS[k].order !== false && (opened(c, k) || id === 'way_road')),
  state(c) {
    const k = best(c, SETS[id]);
    if (!k) return { off: needs_text(c, SETS[id][0], 'you') };
    return { cost: WAYS[k].price || WAYS[k].whole ? price_way(c, k, MORE) : {} };
  },
  pick(hud) {
    hud.shut();
    begin(hud.ui, best(hud.c, SETS[id]) || SETS[id][0]);
  },
});
add_tile('roads', tile('way_road', 'Road', 'Armies and carts go faster on it. Press two places. The price is for 10 steps.', 'road'));
add_tile('roads', tile('way_rail', 'Railway', 'Trains carry men and goods. The stations come with it. You see the whole price before you pay. Here it is for 10 steps.', 'rail'));
add_tile('roads', tile('way_bridge', 'Bridge', 'Over a strait, instead of the ferry. Press the places on both shores.', 'bridge'));
add_tile('roads', tile('way_dyke', 'Dike', 'Keeps a flood out. Draw it along a river or a shore. The price is for 10 steps.', 'dyke'));

// ---------------------------------------------------------------- on the painted maps
export const ways_key = (c) =>
  (c.ways || []).map((w) => (w.pts ? `${w.id}${w.kind[0]}${Math.floor(w.p * 12)}${w.up ? 'u' : ''}${w.gaps.length}` : '')).join();
// g: a canvas whose unit is a tile, o: half the land, dot: tiles in one dot of the screen, s: dots in one tile
export function draw_ways(g, c, o, dot, s) {
  const k = Math.min(1.7, Math.max(0.8, s / 1.4)),
    order = ['dyke', 'road', 'paved', 'highway', 'rail', 'maglev', 'bridge'];
  const L = (c.ways || []).filter((w) => w.pts).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.id - b.id);
  g.save();
  g.lineJoin = 'round';
  for (const w of L) {
    const len = [0],
      P = w.pts;
    for (let i = 1; i < P.length; i++) len.push(len[i - 1] + far(P[i - 1], P[i]));
    const all = len.at(-1),
      cut = (a, b) => {
        // the piece of the line between two lengths
        const p = new Path2D(),
          at = (x) => {
            let i = 1;
            while (i < P.length - 1 && len[i] < x) i++;
            const t = (x - len[i - 1]) / (len[i] - len[i - 1] || 1);
            return [P[i - 1].x + (P[i].x - P[i - 1].x) * t + o, P[i - 1].y + (P[i].y - P[i - 1].y) * t + o];
          };
        p.moveTo(...at(a));
        for (let i = 1; i < P.length - 1; i++) if (len[i] > a && len[i] < b) p.lineTo(P[i].x + o, P[i].y + o);
        p.lineTo(...at(b));
        return p;
      },
      pen = (p, col, l, d = []) => {
        g.strokeStyle = col;
        g.lineWidth = l * dot * k;
        g.setLineDash(d.map((v) => v * dot * k));
        g.lineCap = d.length ? 'butt' : 'round';
        g.stroke(p);
      };
    if (w.p < 1) pen(cut(w.p * all, all), 'rgba(90,58,24,.85)', 1.6, [3, 4]);
    if (w.p <= 0) continue;
    const p = cut(0, w.p * all);
    switch (w.kind) {
      case 'rail':
        pen(p, 'rgba(255,248,224,.75)', 4.4);
        pen(p, '#2c211a', 1.5);
        pen(p, '#2c211a', 5, [1.4, 4.6]);
        break;
      case 'maglev':
        pen(p, '#20434c', 4.6);
        pen(p, '#9ff3ee', 1.8);
        break;
      case 'highway':
        pen(p, '#3c3630', 5);
        pen(p, '#ffe28a', 1.2);
        break;
      case 'bridge':
        pen(p, '#5a2f22', 6);
        pen(p, '#f3e3bd', 3);
        break;
      case 'dyke':
        pen(p, '#5d6b35', 3);
        break;
      default:
        pen(p, '#54321a', w.kind === 'paved' ? 4.2 : 3.1);
        pen(p, w.kind === 'paved' ? '#fff3cf' : '#fbf0cf', w.kind === 'paved' ? 2.4 : 1.6);
    }
    // where it is cut
    g.setLineDash([]);
    for (const x of w.gaps) {
      const t = Math.min(all, x.s);
      let i = 1;
      while (i < P.length - 1 && len[i] < t) i++;
      const u = (t - len[i - 1]) / (len[i] - len[i - 1] || 1),
        X = P[i - 1].x + (P[i].x - P[i - 1].x) * u + o,
        Y = P[i - 1].y + (P[i].y - P[i - 1].y) * u + o,
        r = 4 * dot * k,
        q = new Path2D();
      q.moveTo(X - r, Y - r);
      q.lineTo(X + r, Y + r);
      q.moveTo(X + r, Y - r);
      q.lineTo(X - r, Y + r);
      pen(q, '#fff3dd', 4.6);
      pen(q, '#c22a18', 2.4);
    }
  }
  g.restore();
}
