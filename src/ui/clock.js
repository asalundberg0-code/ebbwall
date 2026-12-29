// The clock's buttons: stop, five speeds and, on the land, the way to skip ahead. The siege and the campaign share them.
import { h, btn, ic, fill } from './dom.js';
export const SKIPS = [
  ['morning', 'To morning', 'sun', 'Until the sun comes up'],
  ['harvest', 'To the harvest', 'autumn', 'Until autumn begins'],
  ['need', 'Until I am needed', 'bell', 'Until something asks for you'],
];

export class Clock {
  constructor(ui, el, big) {
    this.ui = ui;
    this.g = ui.game;
    this.el = el;
    this.big = big;
    this.open = false;
    this.shown = '';
    this.t = 0;
  }
  // a question lies open and holds the clock: the buttons must say so
  waits() {
    return !!this.g.held && !this.g.paused && !!this.g.camp && !!this.ui.hud?.feed?.open;
  }
  draw() {
    const wait = (this.was = this.waits());
    const g = this.g,
      k = g.camp,
      s = this.big ? 'min-height:46px;font-size:18px;min-width:' : '';
    if (k?.skip) {
      this.open = false;
      fill(
        this.el,
        h(
          'div.skipping.board.row',
          {},
          ic('skip', 18),
          (this.words = h('span.grow')),
          btn('Stop', 'brass', { ic: 'pause', icSize: 14, cls: 'sm', tip: 'Stop here (Space)', n: 'skip-stop' }, () => k.endSkip('')),
        ),
      );
      this.shown = '';
      this.el.classList.remove('stop');
      return this.tell(true);
    }
    this.words = null;
    this.now = null;
    const war = !!k?.warNow?.();
    if (war) this.open = false;
    fill(
      this.el,
      btn(
        this.big ? (g.paused || wait ? 'Go on' : 'Pause') : '',
        'brass',
        {
          ic: g.paused || wait ? 'play' : 'pause',
          picked: wait,
          icSize: this.big ? 17 : 16,
          cls: this.big ? '' : 'sq',
          tip: wait ? 'Answer later, and let the clock go on' : 'Stop or go on (Space)',
          style: this.big ? s + '122px' : undefined,
          n: 'pause',
        },
        () => (wait ? this.ui.hud.feed.back() : g.pause()),
      ),
      ...g.speeds.map((v) => {
        const b = btn(
          v + 'x',
          'oak',
          { cls: this.big ? '' : 'sq', picked: g.speed === v && !wait, tip: 'Speed (+ and -)', style: this.big ? s + '58px' : undefined, n: 'speed-' + v },
          () => g.setSpeed(v),
        );
        if (g.speed === v) this.now = b;
        return b;
      }),
      k
        ? btn(
            '',
            'oak',
            {
              ic: 'skip',
              icSize: 17,
              cls: 'sq',
              picked: this.open,
              off: war,
              tip: war ? 'Not during a fight of yours' : this.open ? undefined : k.c.full ? 'On until something happens (N)' : 'Skip ahead',
              n: 'skip',
            },
            () => {
              if (k.c.full) return k.skipTo('need');
              this.open = !this.open;
              this.draw();
            },
          )
        : null,
      wait ? h('div.clockwait', { 'data-n': 'clock-waits' }, 'The clock waits for your answer') : null,
      this.open
        ? h(
            'div.skips.board.col',
            {},
            ...SKIPS.map(([id, t, pic, tip]) => {
              const no = k.noSkip(id);
              return btn(t, 'oak', { ic: pic, icSize: 18, off: !!no, tip: no || tip, n: 'skip-' + id }, () => {
                this.open = false;
                k.skipTo(id);
              });
            }),
          )
        : null,
    );
    this.shown = '';
    this.el.classList.toggle('stop', g.paused || wait);
    this.tell(true);
  }
  // what the clock really does, when the Mac cannot keep up
  tell(now) {
    if (!now && this.waits() !== !!this.was) return this.draw();
    const n = performance.now();
    if (!now && n < this.t) return;
    this.t = n + 400;
    const g = this.g,
      k = g.camp,
      r = g.realSpeed(),
      v = g.speed,
      late = r && r < v * 0.88 ? `really ${r < 3 ? Math.round(r * 10) / 10 : Math.round(r)}x` : '',
      t = v + 'x',
      e = this.words ?? this.now,
      w = this.words ? `${k.skipWords()}, ${t}` : t;
    // Said only when it lasts, beside the round map where nothing else stands; the buttons keep their place under the hand.
    this.lateN = late ? (this.lateN || 0) + 1 : 0;
    const say = this.lateN > 5 ? late : '';
    if (this.lateE?.parentNode !== this.el) this.el.prepend((this.lateE = h('span.clocklate', { 'data-n': 'clock-late' })));
    if (this.lateE.textContent !== say) this.lateE.textContent = say;
    if (e && w !== this.shown) {
      this.shown = w;
      // the button keeps its size: what the computer really manages stands beside the round map
      if (this.words) e.textContent = w;
      else e.dataset.tip = 'Speed (+ and -)';
    }
  }
  shut() {
    if (this.open) {
      this.open = false;
      this.draw();
      return true;
    }
    return false;
  }
}
