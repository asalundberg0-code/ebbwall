// The Guide on the screen: chapters on the left, one page on the right, a search field, pictures of the game itself, and "Show me in my city".
// Everything that is said comes from src/sim/guide.js. The clock stands still while it is open.
import { h, btn, ic, rule, fill } from './dom.js';
import { icon } from './icons.js';
import { CHAPTERS, PAGES, pieces, search, title_of, page_for, page_of_piece } from '../sim/guide.js';
import { FULL, full_page_for, full_page_of_piece, full_page_of_why } from '../sim/guide_full.js';
import { steward } from '../sim/steward.js';
import { Small } from '../view/small.js';
import { face } from './steward.js';
import { showMe } from './show.js';

const CSS = `
.guide { width:min(1130px,calc(100vw - 90px)); } .guide .gtop { align-self:stretch; gap:9px; } .guide .gtop h1 { font-size:32px; margin-right:10px; } .guide input[type=text] { all:unset; pointer-events:auto; box-sizing:border-box; width:290px; height:38px; padding:0 13px; border-radius:6px; border:1.500px solid #8d673a; background:#f0dcb2; color:var(--ink); font:17px Palatino,serif; box-shadow:inset 0 2px 5px rgba(70,38,10,.35); } .guide input::placeholder { color:#6b4a26; opacity:1; font-style:italic; }
.gbody { align-self:stretch; display:grid; grid-template-columns:248px 1fr; grid-template-rows:100%; gap:14px; height:min(620px,calc(100vh - 176px)); } .gside { overflow-y:auto; padding-right:4px; display:flex; flex-direction:column; gap:4px; } .gside > * { flex:none; } .gside .k.chap { justify-content:flex-start; text-align:left; padding:6px 10px 7px; font-size:16.500px; } .gside .pg { all:unset; pointer-events:auto; box-sizing:border-box; cursor:pointer; color:var(--cream2); font:15.500px/1.2 Palatino,serif; padding:4px 8px 5px 22px; border-radius:4px; } .gside .pg:hover { background:rgba(255,220,150,.17); } .gside .pg.on { background:#e8cf98; color:var(--ink); font-weight:700; }
.gpage { padding:20px 28px 22px !important; min-width:0; } .gpage .scroll { height:100%; overflow-y:auto; padding-right:10px; } .gpage h2 { font-size:31px; line-height:1.08; } .gpage p { margin:0; font-size:18.500px; line-height:1.42; max-width:62ch; } .gpage .txt { display:flex; flex-direction:column; gap:10px; }
.gtwo { display:grid; grid-template-columns:1fr 316px; gap:22px; align-items:start; margin-top:10px; } .gpic { width:316px; height:222px; display:grid; place-items:center; border-radius:5px; background:radial-gradient(closest-side at 50% 58%,rgba(255,246,214,.75),rgba(216,186,128,.12)); } .gpic canvas { width:316px; height:222px; } .glink { color:#6d2212; text-decoration:underline; text-decoration-thickness:1px; text-underline-offset:3px; cursor:pointer; } .glink:hover { background:rgba(150,80,20,.17); }
.gfacts { font-size:15.500px; line-height:1.22; display:grid; grid-template-columns:auto 1fr; gap:0 14px; margin-top:8px; } .gfacts > * { padding:4px 0 5px; border-bottom:1px solid rgba(110,70,30,.3); } .gfacts b { text-align:right; } .gnow { margin-top:12px; padding:9px 13px 10px; border-left:4px solid #5f7d35; background:rgba(95,125,53,.14); font-size:17px; line-height:1.3; } .gfoot { gap:8px; margin-top:16px; }
.gcards2.four { grid-template-columns:repeat(4,1fr) !important; } .gcards2 { display:grid; grid-template-columns:repeat(3,1fr); gap:9px; margin-top:9px; } .gcard { all:unset; pointer-events:auto; box-sizing:border-box; cursor:pointer; padding:5px 10px 8px; border-radius:6px; border:1px solid rgba(110,70,30,.45); background:rgba(255,244,210,.4); text-align:center; } .gcard:hover { background:rgba(255,246,214,.85); border-color:#7d4a17; } .gcard .p { height:80px; display:grid; place-items:center; } .gcard canvas { width:114px; height:80px; } .gcard b { display:block; font-size:18px; } .gcard .it { font-size:14.500px; line-height:1.18; display:block; } .gfound { display:flex; flex-direction:column; gap:2px; margin-top:10px; } .gfound button { all:unset; pointer-events:auto; cursor:pointer; padding:7px 10px 8px; border-bottom:1px solid rgba(110,70,30,.3); } .gfound button:hover,.gfound button.on { background:rgba(150,80,20,.15); } .gfound b { font-size:18px; } .gfound .it { font-size:15px; }
@media (min-width:1700px) { .guide { width:1280px; } }
`;
let styled = false;
const style = () => {
  if (!styled) {
    styled = true;
    document.head.append(h('style', {}, CSS));
  }
};
const FRONT = {
  begin: { keep: 1 },
  city: { build: 'house', level: 3 },
  build: { build: 'mill' },
  food: { build: 'bakery' },
  why: { build: 'tavern' },
  walls: { gate: 'twin' },
  men: { unit: 'swords' },
  war: { engine: 'ram' },
  land: { unit: 'raider' },
};

export class GuidePage {
  constructor(ui, box, id = '') {
    style();
    this.ui = ui;
    this.box = box;
    this.k = ui.game.camp;
    // the old valley has its own book
    const old = this.k?.c && !this.k.c.full;
    this.pages = old ? PAGES : FULL.pages;
    this.chapters = old ? CHAPTERS : FULL.chapters;
    this.path = [];
    this.at = '';
    this.q = '';
    this.todo = [];
    box.classList.add('guide');
    this.input = h('input', {
      type: 'text',
      placeholder: 'Look something up',
      'aria-label': 'Look something up',
      'data-n': 'guide-search',
      spellcheck: 'false',
    });
    this.input.addEventListener('input', () => {
      this.q = this.input.value;
      this.sel = 0;
      this.draw();
    });
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const p = search(this.q, this.pages)[this.sel || 0];
        if (p) {
          this.open(p.id);
        }
        e.stopPropagation();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        this.sel = Math.max(0, (this.sel || 0) + (e.key === 'ArrowDown' ? 1 : -1));
        this.draw();
        e.preventDefault();
      }
    });
    this.back = btn('Back', 'oak', { ic: 'undo', icSize: 15, n: 'guide-back' }, () => this.goBack());
    this.side = h('div.gside');
    this.page = h('div.sheet.gpage');
    fill(
      box,
      h(
        'div.row.gtop',
        {},
        h('h1', {}, 'The Guide'),
        this.input,
        this.back,
        (this.frontb = btn('Chapters', 'oak', { n: 'guide-front' }, () => this.open(''))),
        h('span.grow'),
        btn('', 'oak', { ic: 'cross', icSize: 14, cls: 'sq', tip: 'Close (Esc)', n: 'guide-close' }, () => ui.closeMenu()),
      ),
      h('div.gbody', {}, this.side, this.page),
    );
    this.at = this.pages.has(id) ? id : '';
    this.chap = this.pages.get(id)?.chapter || '';
    this.draw();
  }
  of(ch) {
    return ch.pages.map((id) => this.pages.get(id));
  }
  open(id, from = true) {
    if (id && !this.pages.has(id)) return;
    if (from && (this.at !== id || this.q)) this.path.push(this.at);
    this.q = '';
    this.input.value = '';
    this.input.blur();
    this.at = id;
    this.chap = this.pages.get(id)?.chapter || this.chap;
    this.ui.game.sound.play('page', 0.4);
    this.draw();
  }
  goBack() {
    if (this.path.length) this.open(this.path.pop(), false);
  }
  // ----- pictures: one after the other, so that the page is there at once -----
  pic(s, w, hh) {
    const e = h('span.gpicin');
    if (!s) return e;
    if (s.icon || s.face) {
      e.append(
        s.face ? face(steward(this.k?.c || { house: null }), Math.min(150, hh - 10)) : h('span.ico', { html: icon(s.icon, Math.min(130, hh - 6)) }),
      );
      return e;
    }
    this.todo.push([s, w, hh, e]);
    if (!this.busy) {
      this.busy = true;
      const go = () => {
        const t0 = performance.now();
        while (this.todo.length && performance.now() - t0 < 9) {
          const [q, W, H, el] = this.todo.shift();
          if (!el.isConnected) continue;
          const S = (this.ui.small ??= this.ui.game.stage.small ? this.ui.game.stage.small : this.ui.game.stage.R ? new Small(this.ui.game.stage) : null);
          try {
            const c = S?.draw(q, W * 2, H * 2);
            if (c) {
              const v = c.cloneNode();
              v.getContext('2d').drawImage(c, 0, 0);
              el.append(v);
            }
          } catch (x) {
            console.error(x);
          }
        }
        if (this.todo.length && this.page.isConnected) setTimeout(go, 0);
        else this.busy = false;
      };
      setTimeout(go, 30);
    }
    return e;
  }
  draw() {
    this.todo.length = 0;
    this.back.disabled = !this.path.length;
    if (!globalThis.unfold) {
      this.back.hidden = !this.path.length;
      this.frontb.hidden = !this.at && !this.chap;
      this.side.hidden = !this.at && !this.chap;
      this.side.parentElement.style.gridTemplateColumns = this.side.hidden ? '1fr' : '';
    }
    const keep = this.side.scrollTop;
    fill(
      this.side,
      // the first page has a card for each chapter: the same list is not shown twice
      ...(!globalThis.unfold && !this.at && !this.chap ? [] : this.chapters).flatMap((c) => [
        btn(c.title, 'oak', { cls: 'chap', picked: this.chap === c.id, n: 'chapter-' + c.id }, () => {
          this.chap = this.chap === c.id ? '' : c.id;
          this.draw();
        }),
        ...(this.chap === c.id
          ? this.of(c).map((p) => {
              const b = h('button.pg' + (p.id === this.at && !this.q ? '.on' : ''), { type: 'button', 'data-n': 'page-' + p.id }, p.title);
              b.tabIndex = -1;
              b.addEventListener('click', () => this.open(p.id));
              return b;
            })
          : []),
      ]),
    );
    this.side.scrollTop = keep;
    if (this.at && !this.q) this.side.querySelector('.pg.on')?.scrollIntoView({ block: 'nearest' });
    const s = h('div.scroll');
    fill(this.page, s);
    s.append(...(this.q.trim() ? this.found() : this.at ? this.one(this.pages.get(this.at)) : this.front()));
  }
  front() {
    const c = this.k?.c;
    return [
      h('h2', {}, 'What would you like to know?'),
      h(
        'p',
        { style: 'margin-top:6px' },
        'Every number in here is read from the rules of the game as you open the page. Begin with the first days, or look something up above.',
      ),
      h(
        'div.gcards2' + (this.chapters === CHAPTERS ? '' : '.four'),
        {},
        ...this.chapters.slice(0, globalThis.unfold || this.allcards ? 99 : 5).map((ch) => {
          const b = h(
            'button.gcard',
            { type: 'button', 'data-n': 'card-' + ch.id },
            h('span.p', {}, this.pic(ch.front || FRONT[ch.id] || { icon: ch.pic }, 114, 80)),
            h('b', {}, ch.title),
            h('span.it', {}, ch.line),
          );
          b.tabIndex = -1;
          b.addEventListener('click', () => {
            this.chap = ch.id;
            this.open(ch.pages[0]);
          });
          return b;
        }),
      ),
      globalThis.unfold || this.allcards ? null : btn('All chapters', 'oak', { n: 'guide-all' }, () => ((this.allcards = true), this.draw())),
    ].filter(Boolean);
  }
  found() {
    const L = search(this.q, this.pages);
    this.sel = Math.min(this.sel || 0, Math.max(0, L.length - 1));
    if (!L.length) return [h('h2', {}, 'Nothing by that name'), h('p', {}, 'Try a shorter word, such as food, wall or mood.')];
    return [
      h('h2', {}, L.length === 1 ? 'One page' : `${L.length} pages`),
      h(
        'div.gfound',
        {},
        ...L.slice(0, 14).map((p, i) => {
          const w = pieces(p.words()[0], this.pages)
              .map((x) => x.text)
              .join(''),
            b = h(
              'button' + (i === this.sel ? '.on' : ''),
              { type: 'button', 'data-n': 'found-' + p.id },
              h('b', {}, p.title),
              h('div.it', {}, w.length > 120 ? w.slice(0, w.lastIndexOf(' ', 118)) + ' ...' : w),
            );
          b.tabIndex = -1;
          b.addEventListener('click', () => this.open(p.id));
          return b;
        }),
      ),
    ];
  }
  say(t) {
    return h(
      'p',
      {},
      ...pieces(t, this.pages).map((x) => {
        if (!x.to) return x.text;
        const a = h('span.glink', { 'data-n': 'link-' + x.to }, x.text);
        a.addEventListener('click', () => this.open(x.to));
        return a;
      }),
    );
  }
  one(p) {
    const c = this.k?.c,
      now = c && p.now?.(c),
      F = p.facts(),
      ch = this.chapters.find((x) => x.id === p.chapter),
      P = this.of(ch),
      i = P.indexOf(p),
      prev = P[i - 1],
      next = P[i + 1],
      b = (q, t, n) => (q ? btn(t, 'parch', { cls: 'sm', tip: q.title, n }, () => this.open(q.id)) : null);
    return [
      h('div.it', {}, ch.title),
      h('h2', {}, p.title),
      h(
        'div.gtwo',
        {},
        h(
          'div.txt',
          {},
          ...p.words().map((t) => this.say(t)),
          now ? h('div.gnow', {}, h('b', {}, this.k.c.full ? 'Now: ' : 'In your city: '), now) : null,
          h(
            'div.row.wrap.gfoot',
            {},
            c && p.show ? btn(p.show.go ? 'Take me there' : 'Show me in my city', 'brass', { n: 'guide-show' }, () => this.show(p.show)) : null,
            b(prev, 'Page before', 'guide-prev'),
            b(next, 'Next page', 'guide-next'),
          ),
        ),
        h(
          'div',
          {},
          h('div.gpic', {}, this.pic(p.pic, 316, 222)),
          F.length ? h('div.gfacts', {}, ...F.flatMap(([a, v]) => [h('span', {}, a), h('b', {}, String(v))])) : null,
        ),
      ),
    ];
  }
  show(s) {
    if (!s.go) return showMe(this.ui.hud, s);
    this.ui.closeMenu();
    if (this.k.fight) return this.ui.say('After the fight.');
    if (s.go.startsWith('why:')) this.ui.hud.follow('place:' + this.k.here().id);
    this.ui.hud.follow(s.go);
  }
  key(k) {
    const p = this.pages.get(this.at),
      L = p && this.of(this.chapters.find((x) => x.id === p.chapter)),
      i = L?.indexOf(p);
    if (k === 'arrowright') this.open(p ? L[(i + 1) % L.length].id : this.chapters[0].pages[0]);
    else if (k === 'arrowleft' && p) this.open(L[(i - 1 + L.length) % L.length].id);
    else if (k === 'backspace') this.goBack();
    else if (k === 'arrowdown' || k === 'arrowup') this.page.firstChild.scrollBy(0, k === 'arrowdown' ? 70 : -70);
    else if (k === 'g') this.ui.closeMenu();
    else if (k === '/' || k === 'enter') {
      this.input.focus();
    } else return false;
    return true;
  }
}
// the page about whatever the pointer rests on, or what is open
let ptr = null;
addEventListener('pointermove', (e) => (ptr = e), { capture: true, passive: true });
export function page_here(ui) {
  const L = [ptr && document.elementFromPoint(ptr.clientX, ptr.clientY)].filter(Boolean),
    u = ui.hud,
    g = ui.game;
  const full = g.camp?.c.full,
    about = full ? full_page_for : page_for,
    of_piece = full ? full_page_of_piece : page_of_piece;
  let id = '';
  for (let e = L[0]; e && !id; e = e.parentElement) if (e.dataset?.n) id = about(e.dataset.n);
  if (id) return id;
  if (!g.camp) return '';
  if (L[0]?.id === 'stage' && g.stage.cam.ptr) { // none until the mouse moves: just after a load
    const q = g.world.pieces.get(g.stage.piece_at?.(g.stage.cam.ptr));
    id = of_piece(q);
    if (id) return id;
  }
  if (full) return u.card.why ? full_page_of_why(u.card.why.what) : u.hit?.piece ? of_piece(g.world.pieces.get(u.hit.piece)) : u.hit?.army ? 'x_men' : u.hit?.place ? 'x_folk' : '';
  if (u.id) return page_of_piece(g.world.pieces.get(u.id));
  if (u.left) return page_of_left(u.left);
  return u.tab ? page_for('tab-' + u.tab) : '';
}
export const page_of_left = (l) =>
  l === 'army'
    ? 'march'
    : l.startsWith('why:')
      ? {
          people: 'people',
          mood: 'mood',
          homes: 'homes',
          work: 'work',
          soldiers: 'soldiers',
          beds: 'b_barracks',
          strength: 'homeguard',
          lord: 'lords',
          mill: 'b_mill',
        }[l.split(':')[1]] || (PAGES.has('g_' + l.split(':')[1]) ? 'g_' + l.split(':')[1] : 'mood')
      : l.startsWith('work:')
        ? 'upgrades'
        : 'work';
export { title_of };
