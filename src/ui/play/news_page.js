// World > News: the paper of the age. Three headlines with a drawing, under them the last 60 news; a click goes there. docs/full/play.md 5.2 and 6.
// Reads c.play.log (news.js). The number on the door: news that stay (level 2 and 3) since you last looked here.
import { n_many } from '../../sim/leaf.js';
import { h, btn, fill } from '../dom.js';
import { add_tab, Rows } from './pages.js';
import { go_of } from '../../sim/news_go.js';
import { Defs } from '../../sim/defs.js';
import { year_of } from '../../sim/eras.js';
import { woodcut } from './woodcut.js';

const ROW = 44,
  KEEP = 60,
  DAY = Defs.CITY.day,
  FRESH = 5 * DAY; // older news is no headline
const CSS = `
.pgbody.np { display:flex; flex-direction:column; overflow:hidden; } .np .sheet { flex:1; min-height:0; display:flex; flex-direction:column; gap:9px; padding:12px 20px 12px 22px; } .np .sheet::before { filter:none; }
.np .nphead { flex:none; display:flex; align-items:baseline; gap:14px; border-bottom:3px double rgba(60,34,12,.75); padding-bottom:5px; } .np .nphead h2 { font-size:34px; letter-spacing:.3px; } .np .nphead span { margin-left:auto; font-size:16px; font-style:italic; color:var(--ink2); }
.np .nptop { flex:none; display:grid; grid-template-columns:1.25fr 1fr 1fr; gap:0; } .np .npbig { all:unset; box-sizing:border-box; display:flex; flex-direction:column; gap:5px; padding:2px 16px 6px; border-left:1px solid rgba(60,34,12,.45); cursor:default; min-width:0; } .np .npbig:first-child { padding-left:0; border-left:0; } .np .npbig:last-child { padding-right:0; } .np .npbig.go { cursor:pointer; } .np .npbig.go:hover b { text-decoration:underline; }
.np .npbig svg { display:block; width:100%; height:108px; border:1.5px solid rgba(60,34,12,.7); box-sizing:border-box; background:#eadbb4; } .np .npbig b { font:700 18px/1.15 Palatino,serif; color:var(--ink); } .np .npbig:first-child b { font-size:21px; } .np .npbig i { font-size:14.5px; color:var(--ink2); }
.np .npfil { flex:none; display:flex; gap:6px; align-items:center; } .np .npfil .k { min-height:32px; padding:3px 12px 4px; }
.np .nprow { all:unset; box-sizing:border-box; width:100%; height:${ROW}px; display:grid; grid-template-columns:92px 14px minmax(0,1fr) 58px; gap:9px; align-items:center; font-size:16px; border-bottom:1px solid rgba(110,70,30,.22); } .np .nprow.go { cursor:pointer; } .np .nprow.go:hover { background:rgba(255,246,220,.6); }
.np .nprow > span:nth-child(3) { overflow:hidden; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; line-height:1.18; } .np .nprow time { font-size:14.5px; font-style:italic; color:var(--ink2); } .np .nprow.w2 > span:nth-child(3), .np .nprow.w3 > span:nth-child(3) { font-weight:700; } .np .npdot { width:9px; height:9px; border-radius:50%; background:rgba(110,70,30,.35); } .np .w2 .npdot { background:#b8741a; } .np .w3 .npdot { background:#a02a1a; } .np .nprow em { font-size:14.5px; color:#6b3a10; text-align:right; }
.np .npnone { flex:1; display:grid; place-items:center; font-size:18px; color:var(--ink2); }
@media (max-height:790px) { .np .npbig svg { height:78px; } }
`;
let dressed = false;
const dress = () => {
  if (dressed) return;
  dressed = true;
  document.head.append(h('style', {}, CSS));
};
export const PAPERS = ['The Town Crier', 'The Broadsheet', 'The Daily Lamp', 'The Morning Wire', 'World Report', 'The Stream', 'Orbit News'];
const FILTERS = [
  ['', 'All'],
  ['mine', 'Mine'],
  ['wars', 'Wars'],
  ['kings', 'Kings'],
  ['learning', 'Learning'],
];
export const when = (c, t) => {
  const d = Math.floor(c.t / DAY) - Math.floor(t / DAY);
  return d < 1 ? 'today' : d === 1 ? 'yesterday' : `${n_many(d, 'day')} ago`;
};
// what the page shows, as plain data: { top: up to 3, rows, n: {filter: number} }
export function paper(c, cat = '') {
  const L = (c.play?.log || []).filter((o) => o.w >= 1).reverse(),
    big = L.filter((o) => c.t - o.t < FRESH && (o.w >= 2 || o.cat !== 'mine')).sort(
      (a, b) => b.w - a.w || (b.cat !== 'mine') - (a.cat !== 'mine') || b.t - a.t,
    ),
    top = big.slice(0, 3),
    n = Object.fromEntries(FILTERS.map(([k]) => [k, k ? L.filter((o) => o.cat === k).length : L.length]));
  return { top, rows: L.filter((o) => (cat ? o.cat === cat : !top.includes(o))).slice(0, KEEP), n };
}
// ---------------------------------------------------------------- how much is new
let seen = { c: null, t: 0 };
const looked = (c) => {
  if (seen.c !== c) seen = { c, t: c.t }; // what was there when the game was opened is not new
  return seen;
};
const fresh = (c) => {
  const t = looked(c).t,
    L = c.play?.log || [];
  let n = 0;
  for (let i = L.length - 1; i >= 0 && L[i].t > t; i--) if (L[i].w >= 2) n++;
  return n;
};

let cat = '',
  catOf = null; // the game the filter was chosen in
class News {
  constructor(ui, box, arg) {
    dress();
    this.ui = ui;
    this.k = ui.game.camp;
    this.c = this.k.c;
    this.box = box;
    box.classList.add('np');
    if (catOf !== this.c) ((catOf = this.c), (cat = ''));
    if (FILTERS.some((f) => f[0] === arg)) cat = arg || cat;
    this.head = h('div.nphead');
    this.top = h('div.nptop');
    this.fil = h('div.npfil');
    this.none = h('div.npnone', {}, 'Nothing has been heard yet.');
    this.list = new Rows(
      ROW,
      (o) => o.t + o.text + when(this.c, o.t),
      (o, e) => this.row(o, e),
      'news-list',
    );
    box.append(h('div.sheet', {}, this.head, this.top, this.fil, this.none, this.list.el));
  }
  close() {
    this.box.classList.remove('np');
  }
  back() {
    return false;
  }
  go(o) {
    const way = go_of(this.c, o);
    if (!way) return;
    this.ui.closeMenu();
    this.ui.hud.follow(way);
  }
  draw() {
    const c = this.c,
      key = JSON.stringify([c.play?.log?.length, c.play?.log?.at(-1)?.t, cat, Math.floor(c.t / DAY)]);
    looked(c).t = c.t;
    if (key === this.key) return;
    this.key = key;
    const P = paper(c, cat);
    fill(this.head, h('h2', {}, PAPERS[c.age - 1]), h('span', {}, `${c.season_name[0].toUpperCase()}${c.season_name.slice(1)}, ${year_of(c)}`));
    this.top.hidden = !P.top.length;
    this.top.style.gridTemplateColumns = P.top.length < 3 ? `repeat(${P.top.length || 1},1fr)` : '';
    fill(
      this.top,
      ...P.top.map((o, i) => {
        // a button only when there is somewhere to go
        const way = go_of(c, o),
          b = h((way ? 'button' : 'div') + '.npbig' + (way ? '.go' : ''), {
          type: way ? 'button' : undefined,
          'data-n': 'headline-' + i,
          'data-tip': way ? 'Go there' : undefined,
          onclick: () => this.go(o),
        });
        b.innerHTML = woodcut(o.e, c.age, o.cat);
        b.append(h('b', {}, o.text), h('i', {}, when(c, o.t)));
        return b;
      }),
    );
    fill(
      this.fil,
      ...FILTERS.map(([id, t]) =>
        btn(id ? `${t} ${P.n[id]}` : t, 'parch', { picked: cat === id, off: !!id && !P.n[id] && cat !== id, n: 'news-' + (id || 'all') }, () => {
          cat = id;
          this.list.to(0);
          this.draw();
        }),
      ),
    );
    this.none.hidden = !!P.rows.length || !!P.top.length;
    this.none.style.display = this.none.hidden ? 'none' : '';
    this.list.el.style.display = this.none.hidden ? '' : 'none';
    this.list.set(P.rows);
  }
  row(o, e) {
    const way = go_of(this.c, o);
    e.append(
      h(
        `${way ? 'button' : 'div'}.nprow.w${o.w}` + (way ? '.go' : ''),
        { type: way ? 'button' : undefined, onclick: () => this.go(o), 'data-n': 'news-line' },
        h('time', {}, when(this.c, o.t)),
        h('i.npdot'),
        h('span', { 'data-tip': o.text.length > 170 ? o.text : undefined }, o.text),
        way ? h('em', {}, 'Go') : h('em'),
      ),
    );
  }
}
add_tab('world', { id: 'news', name: 'News', order: 40, badge: fresh, calm: 1, make: (ui, box, arg) => new News(ui, box, arg) });
