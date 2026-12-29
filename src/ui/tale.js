// A question as a moment: who it is about, the words, the answers with what each one does, and then what came of it.
// It opens by itself when your hands are free, never in a fight; until then, and when it is laid aside, it waits as a small letter on the right.
import { h, btn, ic, fill } from './dom.js';
import { costEl } from './opt.js';
import { when_was } from '../sim/family.js';
import { TALES } from '../sim/tales.js';
import { Defs } from './opt.js';

const NUM = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'],
  many = (n, w) => `${NUM[n - 1] ?? n} ${w}${n === 1 ? '' : 's'}`;
const SEAS = ['spring', 'summer', 'autumn', 'winter'];
// how long ago, the way people say it: "three winters ago"
export function ago(c, day) {
  const S = Defs.CITY.season,
    d = Math.floor(day / S),
    n = Math.floor(c.day / S);
  if (n <= d) return 'a few days ago';
  const y = Math.round((n - d) / 4),
    s = SEAS[d % 4];
  return n - d < 4 ? `last ${s}` : y <= 1 ? `a year ago, in ${s}` : `${many(y, s)} ago`;
}
// the old answer that has come back, read from what was written down when it was given
export function old_choice(c, a) {
  const day = a.x?.day;
  if (!a.back || day === undefined) return null;
  const L = c.tales?.log?.find((l) => l[0] === day && a.tale.startsWith(l[1].split('_')[0])) || c.tales?.log?.find((l) => l[0] === day);
  let words = '';
  if (L)
    try {
      words = TALES[L[1]].opts(c, a.x).find((o) => o.id === L[2])?.text || '';
    } catch {
      words = '';
    }
  if (/undefined|somebody/.test(words)) words = '';
  return { words, ago: ago(c, day), when: when_was(c, day) };
}
// the same for the test and for the small letter
export const title_of = (c, a) => c.lords.get(a.lord)?.name || (a.back ? 'Something has come back' : 'A word for you');

export class Moment {
  constructor(ui) {
    this.ui = ui;
    this.pics = ui.folk.pics;
    this.ask = null;
    this.el = null;
    this.done = null;
    this.aside = new Set();
    this.wait = null;
    this.seen = new Set();
    this.t = 0;
  }
  get k() {
    return this.ui.game.camp;
  } // asked each time: a saved game with a waiting question draws its cards before this is made anew
  get c() {
    return this.k?.c;
  }
  get open() {
    return !!this.el;
  }
  // may it come up by itself now?
  // a window of the city stands open
  window() {
    return [...this.ui.root.querySelectorAll('.panel,.piece,.looks,.tray')].some((e) => e.offsetWidth);
  }
  // the player wants to read: what stood open makes room
  clear() {
    const H = this.ui.hud,
      u = this.ui;
    if (!H) return;
    H.closeLeft?.();
    H.closePiece?.();
    if (H.looks && !H.looks.hidden) H.toggleLooks();
    if (H.tab) H.choose('');
    if (u.hands.tool) u.hands.set(null);
  }
  free() {
    const u = this.ui,
      g = u.game;
    return (
      g.state === 'land' &&
      !u.menu &&
      !u.big &&
      !this.k.warNow() &&
      !this.k.fight &&
      !u.hands.tool &&
      !this.window() &&
      !u.hud?.tab &&
      !u.orders.aim &&
      !u.folk.scenes?.busy() &&
      !u.root.classList.contains('photo') &&
      !this.k.skip &&
      !u.folk.founding
    );
  }
  frame() {
    const c = this.c,
      g = this.ui.game,
      war = this.k.warNow();
    if (this.done) {
      if (war) this.close();
      return;
    }
    if (this.ask && !c.asks.includes(this.ask)) {
      this.close();
      return;
    }
    if (this.el && war) {
      this.lay();
      return;
    }
    if (this.el) {
      if (this.ask && (this.window() || this.ui.hands.tool)) this.lay();
      return;
    }
    const n = performance.now();
    if (n < this.t) return;
    this.t = n + 250;
    const a = c.asks[0];
    if (!a) return;
    if (!this.seen.has(a.id)) {
      this.seen.add(a.id);
      this.wait = n + 500;
    }
    if (!this.aside.has(a.id) && this.free() && n > (this.wait || 0)) this.show(a);
    else if (!this.aside.has(a.id) && g.speed > 4 && a.until - c.t < 60 && this.free()) this.show(a);
  }
  show(a) {
    this.close(true);
    this.ask = a;
    this.ui.game.held = true;
    this.el = h('div.moment', {}, this.letter(a));
    this.ui.root.append(this.el);
    this.ui.root.classList.add('asking');
    this.ui.folk.cue('choice', 'page');
  }
  lay() {
    if (!this.ask) return;
    this.aside.add(this.ask.id);
    this.close();
    this.ui.hud?.fillCards?.();
  }
  close(quiet) {
    if (!this.el) return;
    this.el.remove();
    this.ui.root.classList.remove('asking');
    this.el = null;
    this.ask = null;
    this.done = null;
    if (!this.ui.menu) this.ui.game.held = false;
    if (!quiet && this.ui.hud) {
      this.ui.hud.cardKey = 'x';
      this.ui.hud.fillCards?.();
    }
  }
  faces(a) {
    const L = [...(a.faces || []).filter((f) => f.face)],
      out = L.slice(0, 3).map((f) => this.c.folk.get(f.id) || f);
    for (const id of a.heroes || []) if (out.length < 3) out.push(id);
    if (!out.length && a.lord) out.push(a.lord);
    return out;
  }
  // when every answer has a person of its own, the portraits stand at the answers
  paired(a) {
    const F = (a.faces || []).filter((f) => f.face);
    return F.length > 1 && a.options.filter((o) => F.some((f) => o.text.includes(f.name))).length > 1 ? F : null;
  }
  letter(a) {
    const c = this.c,
      P = this.paired(a),
      S = innerHeight < 840 ? 124 : 148,
      F = P ? this.faces({ ...a, faces: P.filter((f) => !a.options.some((o) => o.text.includes(f.name))) }) : this.faces(a),
      size = F.length > 2 ? S - 34 : F.length > 1 ? S - 14 : S,
      B = old_choice(c, a),
      left = Math.max(1, Math.ceil((a.until - c.t) / 60));
    const opt = (o, i) => {
      const r = this.k.ask({ do: 'answer', ask: a.id, pick: o.id }),
        who = P?.find((f) => o.text.includes(f.name)),
        b = btn('', 'parch', { cls: 'choice', off: !r.ok, n: 'answer-' + o.id }, () => this.pick(a, o));
      b.append(
        h('span.num1', {}, i + 1),
        who ? this.pics.pic(c.folk.get(who.id) || who, { size: 62 }) : '',
        h(
          'span',
          { style: 'flex:1;min-width:0' },
          h('div.row', {}, h('b.grow', {}, o.text), a.kind !== 'tale' && r.cost && Object.values(r.cost).some((v) => v > 0) ? costEl(r.cost) : null),
          r.ok ? o.help || '' : r.why,
        ),
      );
      return b;
    };
    return h(
      'div.sheet.letter' + (a.text.length > 260 || a.options.length > 3 ? '.long' : ''),
      {},
      B
        ? h(
            'div.back1',
            {},
            ic('undo', 24),
            h(
              'div',
              {},
              h('b', {}, B.words ? `You chose this ${B.ago}: \u201c${B.words}\u201d. ` : `This began with you, ${B.ago}. `),
              'Now it has come back.',
            ),
          )
        : null,
      h(
        'div.ask1',
        {},
        F.length
          ? h(
              'div.faces',
              {},
              ...F.map((f) =>
                this.pics.face(
                  f,
                  {
                    size,
                    words: (typeof f === 'string' ? this.pics.who(f)?.name : f.name)?.replace(/^(Lord|Lady|Sir) (\w+).*/, '$1 $2'),
                    n: 'ask-who',
                    off: (typeof f === 'string' && !c.folk.has(f)) || !c.folk.has(f.id),
                  },
                  () => {
                    const id = f.id;
                    this.lay();
                    this.ui.folk.house(id);
                  },
                ),
              ),
            )
          : null,
        h('div.words', {}, c.lords.get(a.lord) ? h('h2', { style: 'margin-bottom:5px' }, c.lords.get(a.lord).name) : null, a.text),
      ),
      h('div.opts', {}, ...a.options.map(opt)),
      h(
        'div.foot1',
        {},
        h('span', {}, `The game is paused while you read. ${left > 3 ? '' : `They wait ${many(left, 'minute')} more.`}`),
        btn('Later', 'parch', { cls: 'sm', tip: 'Esc', n: 'ask-later' }, () => this.lay()),
      ),
    );
  }
  pick(a, o) {
    const c = this.c,
      n0 = c.news.length,
      F = this.faces(a),
      P = this.paired(a),
      r = this.k.act({ do: 'answer', ask: a.id, pick: o.id }, false);
    if (!r.ok) return;
    this.aside.delete(a.id);
    const N = c.news.slice(n0),
      said = N.filter((x) => x.e === 'tale').map((x) => x.text);
    for (const x of N) if (x.e === 'tale') c.news.splice(c.news.indexOf(x), 1);
    const text = said.join(' ') || r.text || N.at(-1)?.text || r.why || '',
      bad = N.some((x) => x.kind === 'bad');
    if (!text) {
      this.ui.game.sound.play('page', 0.6);
      this.close();
      this.ui.say(`${o.text}. ${o.help || ''}`.trim());
      return;
    } // nothing more to tell: no second page
    this.ask = null;
    this.done = a;
    this.ui.game.held = true;
    const who = P?.find((f) => o.text.includes(f.name)),
      L = who ? [c.folk.get(who.id) || who] : F;
    fill(
      this.el,
      h(
        'div.sheet.letter',
        {},
        h(
          'div.ask1',
          {},
          L.length ? h('div.faces', {}, ...L.slice(0, 2).map((f) => this.pics.pic(f, { size: 132 }))) : null,
          h(
            'div.words',
            {},
            h('div.it', { style: 'font-size:17px;margin-bottom:8px' }, o.text + '.'),
            h('div.said' + (bad ? '.pbad' : ''), {}, text),
          ),
        ),
        h(
          'div.foot1',
          {},
          h('span', {}, a.back ? 'That is the end of it. Probably.' : o.later ? 'People will remember this.' : ''),
          btn('Go on', 'brass', { cls: 'big', n: 'ask-on', tip: 'Enter' }, () => this.close()),
        ),
      ),
    );
    this.ui.game.sound.play(bad ? 'news' : 'page', 0.6);
  }
  // the small letter in the right column
  card(a) {
    const c = this.c,
      F = this.faces(a)[0],
      l = Math.max(0, Math.ceil((a.until - c.t) / 60));
    const b = h(
      'button.sheet.waiting1',
      {
        type: 'button',
        tabindex: -1,
        'data-n': 'ask-open',
        onclick: () => {
          if (this.k.warNow()) return this.ui.say('After the fight.');
          this.clear();
          this.aside.delete(a.id);
          this.show(a);
        },
      },
      F ? this.pics.pic(F, { size: 64 }) : ic('heart', 40),
      h(
        'span',
        {},
        h('b', {}, title_of(c, a)),
        h('br'),
        a.text.length > 74 ? a.text.slice(0, a.text.lastIndexOf(' ', 74)) + ' \u2026' : a.text,
        h('div.it', { style: 'font-size:14.5px' }, `Waits ${l > 1 ? many(l, 'minute') : 'one minute'} more`),
      ),
    );
    return b;
  }
  key(e, k) {
    if (!this.el) return false;
    if (e.repeat) return true;
    if (this.done) {
      if (['enter', ' ', '1', 'escape'].includes(k)) this.close();
      return !(e.metaKey || e.ctrlKey);
    }
    if (k === 'escape') {
      this.lay();
      return true;
    }
    const n = /^Digit([1-9])$/.exec(e.code)?.[1] ?? (/^[1-9]$/.test(k) ? k : 0);
    if (+n) {
      this.el.querySelectorAll('.opts .choice')[+n - 1]?.click();
      return true;
    }
    return false;
  }
}
