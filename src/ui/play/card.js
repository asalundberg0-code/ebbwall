// The one card at the left. It draws what sim/cards.js says; a click on a fact opens its reasons in the same card, with a way back.
import { card_of, tab_of } from '../../sim/cards.js';
import { explain } from '../../sim/explain.js';
import { KINGDOMS } from '../../sim/power/kingdoms.js';
import { h, ic, btn, fill, good_icon } from '../dom.js';
import { name_of as good_name } from '../../sim/goods.js';
import { crest } from '../icons.js';
import { seat, seat_id } from '../../sim/seat.js';
import { air_rings } from '../air.js';
const KINDS = ['food', 'wood', 'stone', 'iron', 'gold'],
  dot = (t) => (/[.!?]$/.test(t) ? t : t + '.'),
  num = (n) => (n > 0 ? '+' : n < 0 ? '\u2212' : '') + Math.abs(n);

export const sheets = {}; // a card with a drawing of its own: sheets[d.sheet] = (view, d) -> its parts (siege_card.js)
export class CardView {
  constructor(hud) {
    this.hud = hud;
    this.ui = hud.ui;
    this.c = hud.c;
    this.k = hud.k;
    this.in = h('div.pcin.col');
    this.el = h('div.playcard.sheet', { hidden: true, 'data-n': 'card' }, this.in);
    this.key = '';
    this.why = null; // { what, id } while a reason sheet stands in the card
    this.more = false;
  }
  // true if there is something to show
  show(hit, x) {
    const d = card_of(this.c, hit, x);
    if (!d) return false;
    this.hud.g?.stage?.sky?.show_reach(air_rings(this.c, hit, x));
    if (d.key !== this.is) {
      this.is = d.key;
      this.more = false;
      this.why = null;
      this.in.scrollTop = 0;
    }
    const e = this.why && this.reasons();
    if (this.why && !e) this.why = null;
    const key = JSON.stringify([e || d, this.more]);
    if (key === this.key) return true;
    if (this.key && this.in.querySelector(':active')) return true; // not under a pressed finger
    this.key = key;
    this.el.hidden = false;
    this.el.classList.toggle('siege', d.sheet === 'siege');
    fill(this.in, ...(e ? this.sheet(e, d) : this.card(d)));
    return true;
  }
  close() {
    this.el.hidden = true;
    this.hud.g?.stage?.sky?.show_reach(null);
    this.key = this.is = '';
    this.why = null;
    this.more = false;
  }
  again() {
    this.key = '';
    this.hud.fillPanel();
  }

  // ----- the card -----
  card(d) {
    if (sheets[d.sheet]) return sheets[d.sheet](this, d);
    return [
      h(
        'div.pchead',
        {},
        h('div.pcpic', {}, this.pic(d)),
        h('div.grow', {}, h('h3', {}, d.title), d.sub ? h('div.pcsub', {}, d.sub) : null),
        btn('', 'none', { ic: 'cross', icSize: 13, cls: 'pcx', tip: 'Close (Esc)', n: 'card-close' }, () => this.hud.closeCard()),
      ),
      d.flag ? h('div.pcflag', { 'data-n': 'card-flag' }, ic('flag', 18), h('span', {}, d.flag)) : null,
      h('div.rule'),
      d.facts.length ? h('div.facts', {}, ...d.facts.map((f, i) => this.fact(f, i))) : null,
      h('div.pacts', {}, ...d.acts.map((a) => this.act(a))),
      d.more.length
        ? btn(this.more ? 'Less' : 'More', 'none', { cls: 'pcmore' + (this.more ? ' open' : ''), n: 'card-more' }, () => {
            this.more = !this.more;
            this.again();
            if (this.more) this.in.scrollTop = 1e4;
          })
        : null,
      this.more ? h('div.pacts', {}, ...d.more.map((a) => this.act(a))) : null,
      d.back ? btn('Back', 'parch', { ic: 'undo', icSize: 15, n: 'card-back' }, () => this.hud.follow('card:')) : null,
    ];
  }
  pic(d) {
    if (d.face) return this.ui.folk.pics.pic(d.face, { size: 58 });
    const look = d.crest && KINGDOMS[d.crest]?.look;
    if (look) return h('span.ico', { html: crest(look, 48) });
    return h('span.pcround', {}, ic(d.pic || 'flag', 32));
  }
  fact(f, i) {
    const cls = 'fact' + (f.bad ? ' bad' : f.good ? ' good' : '') + (f.tip ? ' tip' : ''),
      kids = [
        h('i.mark'),
        h(
          'span.grow',
          {},
          f.t,
          f.bar !== undefined ? h('span.fbar', {}, h('i', { style: `width:${Math.round(100 * Math.max(0, Math.min(1, f.bar)))}%` })) : null,
        ),
      ];
    if (!f.why) return h('div.' + cls.split(' ').join('.'), {}, ...kids);
    const b = btn('', 'none', { cls, n: 'fact-' + i }, () => {
      const [what, id] = f.why.split(':');
      this.open(what, id);
    });
    b.append(...kids, h('span.whyq', {}, 'Why?'));
    return b;
  }
  cost(cost) {
    const L = Object.entries(cost || {});
    return L.length ? h('span.pcost', {}, ...L.map(([g, n]) => h('span', { 'data-tip': good_name(g) }, ic(good_icon(g), 16), Math.ceil(n)))) : null;
  }
  act(a) {
    if (a.pick)
      return h(
        'div.ppick' + (a.pick.length > 4 || a.pick.reduce((n, p) => n + p.t.length, 0) > 26 ? '.many' + (a.pick.some((p) => p.t.length > 9) ? '.pair' : '') : ''),
        {},
        h('span.lab', {}, a.t),
        h(
          'div.pseg',
          {},
          ...a.pick.map((p, i) => {
            const r = p.on || !p.cmd ? null : this.k.ask(p.cmd);
            const b = btn(
              p.t,
              'none',
              {
                cls: 'seg' + (p.on ? ' on' : ''),
                off: r && !r.ok,
                tip: r && !r.ok ? r.why : undefined,
                n: `card-${a.n}-${i}`,
                hover: (v) => this.hint(v && r ? [p.s, this.price(r)].filter(Boolean).join('. ').replace(/\.\. /, '. ') : ''),
              },
              () => p.on || this.run(p),
            );
            // what it takes stands under its name
            const takes = r?.ok && this.cost(Object.fromEntries(Object.entries(r.cost || {}).filter(([, n]) => n >= 0.5)));
            if (takes) (b.classList.add('pays'), b.append(takes));
            return b;
          }),
        ),
      );
    const b = btn('', a.gold ? 'brass' : 'parch', { off: !!a.off, cls: 'pact' + (a.n === 'remove' ? ' away' : ''), tip: a.tip, n: 'card-' + a.n }, () =>
        this.run(a),
      ),
      say = a.off || a.s;
    b.append(
      ic(a.ic || 'flag', a.gold ? 22 : 19),
      h('span.grow', {}, h('span', {}, a.t), say ? h('small' + (a.off ? '.off' : ''), {}, dot(say)) : null),
      a.off ? '' : this.cost(a.cost) || '',
    );
    return b;
  }
  price(r) {
    if (!r.ok) return r.why;
    const L = Object.entries(r.cost || {}).filter(([, n]) => n >= 0.5);
    return L.length ? `Costs ${L.map(([g, n]) => `${Math.ceil(n)} ${g}`).join(', ')}.` : 'Free.';
  }
  hint(t) {
    let e = this.in.querySelector('.phint');
    if (!t) return e?.remove();
    if (!e) this.in.append((e = h('div.phint')));
    e.textContent = t;
  }
  run(a) {
    const c = a.cmd;
    // taking down asks first when it matters, and keeps the way back: the old, tried way
    if (c?.do === 'build' && c.cmd.do === 'sell') return this.ui.remove(c.cmd.ids);
    if (c) {
      const r = c.do === 'build' ? this.k.order(c.cmd) : this.k.act(c);
      if (r?.ok) {
        this.ui.game.sound.play({ upgrade: 'hammer1', talk: 'coin', mend: 'hammer2' }[c.do] || 'click', 0.5);
        if (!a.quiet && r.why) this.ui.say(r.why);
      }
    }
    if (a.go) this.hud.follow(a.go);
    this.again();
  }

  // ----- why: the reasons of one number, inside the card -----
  open(what, id) {
    this.why = { what, id: id || this.hud.hit?.place || this.c.land.pieces.get(this.hud.hit?.piece)?.place || seat_id(this.c) };
    this.in.scrollTop = 0;
    this.ui.game.sound.play('page', 0.4);
    this.again();
  }
  reasons() {
    const { what, id } = this.why,
      pl = this.c.places.get(id);
    try {
      return explain(this.c, what, pl && pl.owner === 'you' ? pl : what === 'lord' || what === 'person' ? id : seat(this.c));
    } catch {
      return null;
    }
  }
  sheet(e, d) {
    const rows = e.why || [],
      top = Math.max(1, ...rows.map((r) => Math.abs(r.n))),
      place = this.c.places.has(this.why.id) ? this.why.id : seat_id(this.c);
    return [
      h(
        'div.pchead',
        {},
        btn('', 'none', { ic: 'undo', icSize: 18, cls: 'pcback', tip: `Back to ${d.title}`, n: 'why-back' }, () => {
          this.why = null;
          this.again();
        }),
        h('div.grow', {}, h('h3', {}, e.title), h('div.pcsub', {}, e.head)),
        btn('', 'none', { ic: 'cross', icSize: 13, cls: 'pcx', tip: 'Close (Esc)', n: 'card-close' }, () => this.hud.closeCard()),
      ),
      h('div.rule'),
      e.now !== undefined ? h('div.wnow', {}, h('b', {}, `${/day/.test(e.unit || '') ? num(e.now) : e.now}`), ' ', e.unit || '') : null,
      rows.length
        ? h(
            'div.wrows',
            {},
            ...rows.map((r) =>
              h(
                'div.wrow' + (r.n < 0 ? '.down' : ''),
                {},
                h('span', {}, r.text),
                h('b', {}, num(r.n)),
                h('span.wbar', {}, h('i', { style: `width:${Math.max(3, Math.round((100 * Math.abs(r.n)) / top))}%` })),
              ),
            ),
          )
        : null,
      e.go ? h('div.wgo', {}, e.go) : null,
      e.tips?.length
        ? h(
            'div.wtips',
            {},
            h('b', {}, 'What helps'),
            ...e.tips.map((t, i) =>
              h(
                'div.wtip',
                {},
                h('span.grow', {}, t.text),
                this.way(t.show, place)
                  ? btn('Show me', 'parch', { cls: 'sm', n: 'why-show-' + i }, () => this.hud.follow(this.way(t.show, place)))
                  : null,
              ),
            ),
          )
        : null,
    ];
  }
  // where the old "Show me" of a tip leads here
  way(s, place) {
    if (!s) return '';
    if (s.build) return `at:${place}:build:${tab_of(s.build)}:${s.build}`;
    if (s.why) return `why:${s.why}:${place}`;
    if (s.market) return 'world:trade';
    if (s.council) return 'kingdom:council';
    if (s.work) return `why:work:${place}`;
    if (s.tab) return s.tab === 'soldiers' ? 'army:raise:' + place : `at:${place}:build:needed`;
    if (s.place) return s.place === 1 ? 'card:' : 'place:' + s.place;
    return '';
  }
}
