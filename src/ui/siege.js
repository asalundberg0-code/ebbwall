// The siege screen and the page after it.
import { h, btn, ic, rule, fill } from './dom.js';
import { Clock } from './clock.js';
import { RES, cost, sky, cap } from './opt.js';
const heart = (n, v) => (n === 0 ? 'None left' : v > 0.75 ? 'Bold' : v > 0.5 ? 'Steady' : v > 0.28 ? 'Shaken' : 'Ready to run');
export class SiegeHud {
  constructor(ui) {
    this.ui = ui;
    const g = (this.g = ui.game);
    const bar = (name, col) => {
      const o = {};
      o.el = h(
        'div.side',
        {
          'data-tip':
            col === '#4a78b0'
              ? 'Your soldiers still fighting. Your lord fights too and is not counted'
              : 'How many still fight, and how bold they feel',
        },
        h('div.row', {}, h('b.grow', {}, name), (o.n = h('b'))),
        h('div.meter', {}, (o.m = h('div', { style: `background:${col}` }))),
        (o.h = h('div.it.dim', { style: 'font-size:15px' })),
      );
      return o;
    };
    this.us = bar('Your men', '#4a78b0');
    this.them = bar('Their men', '#b03a28');
    this.go = h('div');
    this.sp = {};
    this.clockEl = h('div.clock.board.nails');
    this.events = h('div.events');
    this.stopped = h('div.stopped.it', {}, 'The clock is stopped. Look around as long as you like.');
    this.el = h(
      'div.hud',
      {},
      h(
        'div.strength.board',
        {},
        this.us.el,
        h('div', {}, h('h3', { style: 'color:var(--gold)' }, g.army.name), h('div.it.dim', {}, cap(sky(g.army)))),
        this.them.el,
      ),
      this.clockEl,
      this.events,
      this.stopped,
    );
    this.items = [];
    this.t = 0;
    this.ck = new Clock(ui, this.clockEl, true);
    this.clock();
    this.frame();
  }
  clock() {
    this.ck.draw();
    this.stopped.hidden = !this.g.paused;
  }
  frame() {
    this.ck.tell();
    const n = performance.now();
    if (n < this.t || !this.g.battle) return;
    this.t = n + 200;
    const c = this.g.counts();
    for (const [o, a, b, v] of [
      [this.us, c.us, c.us0, c.usHeart],
      [this.them, c.them + c.run, c.them0, c.themHeart],
    ]) {
      o.n.textContent = `${a} of ${b}`;
      o.m.style.width = `${(100 * a) / Math.max(1, b)}%`;
      o.h.textContent = heart(a, v);
    }
  }
  // the same trouble in the same place is told once
  happen(key, words, p, bad) {
    const t = this.g.battle?.t ?? 0,
      old = this.items.find((i) => i.key === key && t - i.t < 12);
    if (old) {
      old.t = t;
      return;
    }
    const b = btn(words, bad ? 'red' : 'oak', { tip: p ? 'Go there' : undefined, n: 'event' }, () => p && this.g.stage.cam.jump(p, 26));
    this.events.append(b);
    this.items.push({ key, t, b });
    while (this.items.length > 6) this.items.shift().b.remove();
  }
}
export class AfterHud {
  constructor(ui) {
    const g = ui.game,
      s = g.story,
      E = h('div.after.sheet.col', { style: 'gap:10px' });
    this.el = h('div.hud', {}, E);
    const lines = s.lines.map(([pic, a, b]) =>
      h(
        'div.row.line',
        {},
        ic(pic, 24),
        h('div', {}, h('b', { style: 'font-size:17px' }, a), b ? h('div', { style: 'color:var(--ink2)' }, b) : null),
      ),
    );
    fill(E, h('h1', { style: s.won ? '' : 'color:var(--red)' }, s.title), h('div.it', { style: 'font-size:18px' }, s.line), rule(), ...lines, rule());
    if (s.won) {
      if (s.reward)
        E.append(
          h(
            'div.row',
            { style: 'gap:16px;font-size:18px' },
            h('b', {}, 'They left behind'),
            ...RES.map((k) => h('span.row', { style: 'gap:5px' }, ic(k, 22), h('b', {}, s.reward[k]))),
          ),
          ...(s.rent ? [h('div.it', {}, `Your houses and market paid ${s.rent} gold.`)] : []),
        );
      const row = h('div.row', { style: 'gap:10px;margin-top:4px' });
      if (g.hurt()) {
        const pv = g.preview({ do: 'mend' });
        row.append(
          btn(
            pv.ok ? `Mend all: ${cost(pv.cost)}` : pv.why,
            'parch',
            { ic: 'hammer', icSize: 21, off: !pv.ok, n: 'mend', style: 'min-height:48px;font-size:16px' },
            () => g.mend(),
          ),
        );
      }
      row.append(btn('Next', 'brass', { ic: 'right', icSize: 16, cls: 'big', n: 'next' }, () => g.next()));
      E.append(row);
    } else
      E.append(
        h('div.it', {}, 'Nothing is lost for good. Your castle stands again as it was before this army, and you may change it.'),
        btn('Go back to before this army', 'brass', { ic: 'undo', icSize: 22, cls: 'big', n: 'next', style: 'align-self:flex-start' }, () =>
          g.next(),
        ),
      );
  }
  frame() {}
}
