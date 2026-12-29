// The frame of the full game's screens, empty: other files hang their parts in here and never touch each other. Data and small doors only; who draws what:
//   add_tab('kingdom' | 'world', { id, name, order, badge: (c) => n, when?: (c) => bool, make(ui, box, arg) -> { draw(), back() -> bool, close() } })   one tab of a door that is a page
//   add_page(name, { title, badge, make(ui, box, arg) -> same })                                                                a page of its own ('plan'), or the drawer 'build' or 'army'
//   on_stop({ after(c, m) -> stop | null, make(ui, box, stop, go_on) })                                                         when the clock stops by itself, and how that looks
// ui.page(name, x) opens any of them. x = 'tab', 'tab:id' or { tab, id }.
import { h, btn, fill } from '../dom.js';
export const DOORS = [
  { id: 'build', name: 'Build', ic: 'hammer', drawer: true },
  { id: 'army', name: 'Army', ic: 'swords', drawer: true },
  { id: 'kingdom', name: 'Kingdom', ic: 'crownlord' },
  { id: 'world', name: 'World', ic: 'flag' },
];
const TABS = { kingdom: [], world: [] },
  PAGES = new Map();
export function add_tab(page, t) {
  const L = TABS[page];
  if (!L) throw new Error(`No page ${page} for tabs`);
  if (L.some((x) => x.id === t.id)) throw new Error(`Tab ${page}:${t.id} comes twice`);
  L.push(t);
  L.sort((a, b) => (a.order ?? 50) - (b.order ?? 50));
}
export function add_page(name, p) {
  if (PAGES.has(name) || TABS[name]) throw new Error(`Page ${name} comes twice`);
  PAGES.set(name, p);
}
export const tabs_of = (page, c) => (TABS[page] ?? []).filter((t) => !c || !t.when || t.when(c)); // when(c): a tab that is there only at times
export const page_of = (name) => PAGES.get(name);
// what stands at the left of a page's head instead of its name: { kingdom: (ui) => elements }. This file asks no rules itself: it is loaded before them
export const heads = {};
const count = (x, c) => Math.max(0, x.badge?.(c) || 0);
// the small red number on a door
export const badge = (id, c) => Math.min(9, TABS[id] ? TABS[id].reduce((n, t) => n + count(t, c), 0) : PAGES.has(id) ? count(PAGES.get(id), c) : 0);

export const stops = { after: () => null, make: null };
export const on_stop = (o) => Object.assign(stops, o);

export const arg_of = (x) => {
  if (x && typeof x === 'object') return x;
  const [tab = '', ...id] = String(x ?? '').split(':');
  return { tab, id: id.join(':') };
};
const last = {}; // the tab that was open last, for each page

// A long list of which only the rows in sight exist (docs/FULL.md 9): 14, and more only in a window that shows more. A row is written anew only when it says something else.
//   key(item) -> text that changes with what the row shows · paint(item, e) fills the empty row e and may set its class
export const MOST = 14;
export class Rows {
  constructor(high, key, paint, n) {
    Object.assign(this, { high, key, paint, items: [] });
    this.space = h('div', { style: 'position:relative' });
    this.el = h('div.vrows', { onscroll: () => this.show(), 'data-n': n }, this.space);
    this.pool = [];
    this.grow(MOST);
  }
  grow(n) {
    while (this.pool.length < n) {
      const e = h('div');
      e.style.cssText = `position:absolute;left:0;right:0;height:${this.high}px;box-sizing:border-box`;
      e.hidden = true;
      this.space.append(e);
      this.pool.push(e);
    }
  }
  set(items) {
    this.items = items;
    this.space.style.height = items.length * this.high + 'px';
    this.show();
  }
  to(i) {
    this.el.scrollTop = Math.max(0, i * this.high);
    this.show();
  }
  show() {
    const L = this.items,
      top = Math.max(0, Math.min(Math.floor(this.el.scrollTop / this.high), L.length - 1)),
      end = top + Math.ceil((this.el.clientHeight || 480) / this.high) + 1; // half a row above and half a row below
    this.grow(end - top);
    const N = this.pool.length;
    for (let i = 0; i < N; i++) {
      const n = top + ((((i - top) % N) + N) % N), // a line keeps its element while it stays in sight
        x = n < end ? L[n] : null,
        e = this.pool[i];
      e.hidden = !x;
      if (!x) continue;
      e.style.top = n * this.high + 'px';
      const key = this.key(x);
      if (e.key === key) continue;
      e.key = key;
      e.className = '';
      e.replaceChildren();
      this.paint(x, e);
    }
  }
}

// one open page or drawer: head with tabs, and the part that draws itself into the box under it
export class PageFrame {
  constructor(ui, box, name, x) {
    this.ui = ui;
    this.name = name;
    this.c = ui.game.camp.c;
    this.t = 0;
    this.tabs = tabs_of(name, this.c);
    this.own = page_of(name);
    this.door = DOORS.find((d) => d.id === name);
    this.head = h('div.row.pghead');
    this.body = h('div.pgbody', { 'data-n': 'page-' + name });
    box.classList.add('pgframe', 'pg-' + name);
    // a page opened from outside right on one thing: Esc leads out again, not to a list you never saw. A drawer hides nothing: there it goes back to the armies
    this.direct = !this.door?.drawer && !!arg_of(x).id;
    box.addEventListener('click', () => (this.direct = false), true);
    if (this.door?.drawer) box.append(this.body);
    else box.append(this.head, this.body);
    this.open(x);
  }
  open(x) {
    const a = arg_of(x),
      c = this.c;
    this.part?.close?.();
    this.part = null;
    this.now =
      this.tabs.find((t) => t.id === a.tab) ?? this.tabs.find((t) => !t.calm && count(t, c)) ?? this.tabs.find((t) => t.id === last[this.name]) ?? this.tabs[0];
    if (this.now) last[this.name] = this.now.id;
    this.body.replaceChildren();
    const m = this.now ?? this.own;
    if (m) this.part = m.make(this.ui, this.body, this.now ? a.id : x);
    else this.body.append(h('div.it.pgnone', {}, 'Nothing here yet.'));
    this.top();
    this.part?.draw?.();
  }
  top() {
    if (this.door?.drawer) return;
    const key = this.tabs.map((t) => count(t, this.c)).join() + this.now?.id;
    if (key === this.key) return;
    this.key = key;
    fill(
      this.head,
      ...(heads[this.name]?.(this.ui) ?? [h('h1.grow', {}, this.own?.title ?? this.door?.name ?? '')]),
      ...this.tabs.map((t) => {
        const n = count(t, this.c),
          b = btn(t.name, 'oak', { picked: t === this.now, n: `tab-${this.name}-${t.id}` }, () => this.open(t.id));
        if (n && t !== this.now) b.append(h('i.badge', {}, Math.min(9, n)));
        return b;
      }),
      btn('', 'oak', { ic: 'cross', icSize: 14, cls: 'sq', tip: 'Close (Esc)', n: 'page-close' }, () => this.ui.closeMenu()),
    );
  }
  // once a second while it is open
  frame(n) {
    if (n < this.t) return;
    this.t = n + 1000;
    this.top();
    this.part?.draw?.();
  }
  back() {
    return !this.direct && !!this.part?.back?.();
  }
  close() {
    this.part?.close?.();
    this.part = null;
  }
}

// How a stop looks until somebody hangs a better one in: who, what, and up to three answers. stop = { id, title, text, p, slow, acts: [{ n, t, cmd, go, gold }] }
export function plainStop(ui, box, s, go_on) {
  const acts = s.acts?.length ? s.acts : [{ n: 'go-on', t: 'Go on', gold: 1 }];
  fill(
    box,
    h('h1', {}, s.title),
    h('div.stoptext', {}, s.text || ''),
    h(
      'div.row',
      {},
      ...acts.map((a) =>
        btn(a.t, a.gold ? 'brass' : 'oak', { cls: 'big', n: 'stop-' + a.n }, () => {
          go_on();
          if (a.cmd) ui.game.camp.act(a.cmd);
          if (a.go) ui.go(a.go);
        }),
      ),
    ),
  );
}
