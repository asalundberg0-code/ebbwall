// The chronicle: the whole dynasty as a book to leaf through, one ruler after the other. Open at any time, and at the end of the story.
import { h, btn, fill } from './dom.js';
import { lookOf } from './pics.js';
import { arms } from './faces.js';
import { saga, when_was } from '../sim/family.js';
import { alive, age, ruler } from '../sim/people.js';
import { year_on } from '../sim/eras.js';
import { Defs } from '../sim/defs.js';

// The day as a date. In the full game with the year that stood in the bar at that time, "autumn 1523"; last = the end of that day, for what began with a new age
export function when_of(c, day, last) {
  if (!c.full) return when_was(c, day);
  const C = Defs.CITY,
    t = (day + (last ? 1 : 0) - C.start_hour / 24) * C.day,
    n = Math.max(1, c.play.arc.age_t.filter((x) => x <= t).length);
  return `${C.seasons[Math.floor(day / C.season) % 4]} ${year_on(c, (day - C.start_hour / 24) * C.day + 1, n)}`.toLowerCase();
}

export class Chronicle {
  constructor(ui, box, at, end) {
    this.ui = ui;
    this.box = box;
    this.end = end;
    this.pics = ui.folk.pics;
    this.k = ui.game.camp;
    box.classList.add('bookb');
    this.make();
    this.n =
      typeof at === 'string'
        ? Math.max(
            0,
            this.S.findIndex((s) => s.id === at),
          )
        : Math.min(at ?? 0, this.S.length - 1);
    this.draw();
    // in the full game the page's own keys do not come here: the arrows turn the leaves as long as the book lies open
    if (ui.full) {
      const on = (e) => {
        if (!box.isConnected) return removeEventListener('keydown', on);
        const k = e.key.toLowerCase();
        if (k.startsWith('arrow') && this.key(k)) e.preventDefault();
      };
      addEventListener('keydown', on);
    }
  }
  // spreads: the title, then one or more for each ruler
  make() {
    const c = this.k.c,
      H = c.house,
      A = saga(c).map((s, i) => {
        const an = c.annals[i];
        if (!c.full) return s;
        return {
          ...s,
          sub: an.to ? `Ruled from ${when_of(c, an.from, 1)} to ${when_of(c, an.to)}. ${an.end}` : `Has ruled since ${when_of(c, an.from, 1)}.`,
          lines: an.lines.map((l) => ({ when: when_of(c, l.day), text: l.text })),
        };
      }),
      S = (this.S = [{ id: '', a: () => this.cover(), b: () => this.list(A) }]),
      room = innerHeight < 840 ? 410 : 470;
    A.forEach((s, i) => {
      const an = c.annals[i],
        p = c.folk.get(an.ruler),
        pages = [];
      let L = [],
        tall = 0,
        w = '';
      for (const l of s.lines) {
        const t = (l.when !== w ? 20 : 0) + Math.ceil(l.text.length / 46) * 23 + 9;
        if (tall + t > room && L.length) {
          pages.push(L);
          L = [];
          tall = 0;
          w = '';
        }
        L.push({ ...l, first: l.when !== w });
        w = l.when;
        tall += l.when !== w ? t : t;
      }
      pages.push(L);
      this.first ??= [];
      this.first[i] = S.length;
      S.push({ id: an.ruler, a: () => this.portrait(s, an, p), b: () => this.lines(pages[0], !s.lines.length) });
      for (let q = 1; q < pages.length; q += 2)
        S.push({
          a: () => this.lines(pages[q]),
          b: () => (pages[q + 1] ? this.lines(pages[q + 1]) : h('div.center', {}, h('span', {}, arms(null, H.name, { look: lookOf(c), size: 120 })))),
        });
    });
  }
  cover() {
    const c = this.k.c,
      H = c.house,
      last = c.annals.at(-1);
    return h(
      'div.center',
      {},
      h('span', {}, arms(null, H.name, { look: lookOf(c), size: 150 })),
      h('h2', { style: 'font-size:42px' }, `The house of ${H.name}`),
      h(
        'div.it',
        { style: 'font-size:19px' },
        this.end === 'won' ? 'and how the land came to bow to it' : this.end === 'lost' ? 'and how it ended' : 'as it was written down',
      ),
      h(
        'div',
        { style: 'font-size:17px' },
        `From ${c.full ? '' : 'the '}${when_of(c, c.annals[0]?.from || 0)} to ${c.full ? '' : 'the '}${when_of(c, c.day, 1)}`,
      ),
      void last,
    );
  }
  list(A) {
    const c = this.k.c;
    return h(
      'div.center',
      { style: 'justify-content:flex-start;padding-top:8px;gap:13px' },
      h('h3', { style: 'font-size:25px' }, 'Those who ruled'),
      h(
        'div.row.wrap',
        { style: 'gap:16px 20px;justify-content:center;align-items:flex-start' },
        ...c.annals.map((an, i) =>
          this.pics.face(
            an.ruler,
            {
              size: A.length > 4 ? 84 : 112,
              words: A[i].head,
              under: an.to ? `${an.age} to ${an.died}` : 'rules now',
              n: 'book-' + i,
              style: 'width:150px',
            },
            () => this.turn(this.first[i] - this.n),
          ),
        ),
      ),
    );
  }
  portrait(s, an, p) {
    const c = this.k.c,
      S = innerHeight < 840 ? 212 : 250;
    return h(
      'div.center',
      {},
      p ? this.pics.pic(p, { size: S }) : null,
      h('h2', {}, s.head),
      h('div', { style: 'font-size:17px;max-width:380px' }, s.sub),
      s.kids.length ? h('div.it', { style: 'max-width:380px' }, `Children: ${s.kids.join(', ')}.`) : null,
      p && c.house.statues?.some((q) => q.id === p.id)
        ? btn('Go to the statue', 'parch', { cls: 'sm', n: 'book-statue' }, () => {
            this.ui.closeMenu();
            this.ui.folk.toStatue(p.id);
          })
        : null,
    );
  }
  lines(L, none) {
    return h(
      'div.lines1',
      {},
      ...(none
        ? [h('div.it', { style: 'font-size:18px;margin-top:40%' }, 'Nothing has been written down yet. The scribe is sharpening a pen.')]
        : L.map((l) =>
            h(
              'div',
              {},
              l.first
                ? h(
                    'i',
                    {},
                    l.when.replace(/^./, (x) => x.toUpperCase()),
                  )
                : null,
              l.text,
            ),
          )),
    );
  }
  turn(d) {
    const n = Math.max(0, Math.min(this.S.length - 1, this.n + d));
    if (n === this.n) return;
    this.way = d > 0 ? 'r' : 'l';
    this.n = n;
    this.ui.folk.cue('page_turn', 'page');
    this.draw();
  }
  draw() {
    const s = this.S[this.n],
      N = this.S.length,
      w = this.way;
    const l = h('div.leaf' + (w === 'l' ? '.turnl' : ''), {}, s.a(), h('div.num0', {}, this.n * 2 + 1)),
      r = h('div.leaf' + (w === 'r' ? '.turnr' : ''), {}, s.b(), h('div.num0', {}, this.n * 2 + 2));
    this.way = '';
    fill(
      this.box,
      h('div.book', {}, l, r),
      h(
        'div.row',
        { style: 'align-self:stretch' },
        btn('Back', 'oak', { ic: 'undo', off: !this.n, n: 'book-prev', tip: 'Left arrow' }, () => this.turn(-1)),
        h('span.grow.it', { style: 'text-align:center' }, `${this.n + 1} of ${N}`),
        btn('Next page', 'oak', { off: this.n === N - 1, n: 'book-next', tip: 'Right arrow' }, () => this.turn(1)),
        btn(this.end ? 'Close the book' : 'Close', 'brass', { n: 'book-close', tip: 'Esc' }, () => this.close()),
      ),
    );
  }
  close() {
    if (this.from) return this.from(); // back to the page it was opened from
    this.ui.closeMenu();
    if (this.end) this.ui.ending(this.end);
  }
  key(k) {
    if (k === 'arrowright' || k === 'pagedown' || k === ' ') {
      this.turn(1);
      return true;
    }
    if (k === 'arrowleft' || k === 'pageup') {
      this.turn(-1);
      return true;
    }
    if (k === 'escape') {
      this.close();
      return true;
    }
    return false;
  }
}
export { alive, age, ruler };
