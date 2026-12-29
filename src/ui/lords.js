// The rivals on one page: who they are, how they feel and why, and what you can say. The clock stands still meanwhile.
import { RULES } from '../sim/marches.js';
import { h, btn, ic, rule, fill } from './dom.js';
import { banner } from './icons.js';
import { cap } from './opt.js';
import { LORD_COL } from './city.js';
import { bars, num } from './stats.js';
import { explain } from '../sim/explain.js';
import { KINGDOMS } from '../sim/power/kingdoms.js';
export const FACE = {
  fen: ['reed', '#3f7a52', '#d9d2c0'],
  crag: ['tower', '#5b6b86', '#d9d2c0'],
  vale: ['sun', '#c7962e', '#7a1f1a'],
  ember: ['boar', '#a8321c', '#26232a'],
  mere: ['fish', '#6fa3c7', '#1f3350'],
  holt: ['star', '#cc6a27', '#2f4a26'],
  tor: ['key', '#26232a', '#c8a24a'],
};
const WHO = {
  fen: 'Patient and proud. Hides behind her marsh, with more archers than anyone.',
  crag: 'Slow to anger, slower to forgive. High walls, great stone throwers.',
  vale: 'Rich and vain. His knights are the fastest men in the land.',
  ember: 'Greedy and quick. Raids, burns, and asks later.',
};
export const feel = (n) =>
  n >= 60 ? 'A true friend' : n >= 25 ? 'Friendly' : n >= -10 ? 'Cool' : n >= -40 ? 'Unfriendly' : n >= -75 ? 'Hostile' : 'Hates you';
const a_cost = (k, l) => Math.round(k.ask({ do: 'talk', lord: l.id, what: 'truce' }).cost.gold || 0);
const CSS = `
.lords.seven { grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; width:min(1330px,calc(100vw - 70px)); } .lords.seven .lord { width:auto; padding:13px 14px 14px; gap:6px; min-width:0; } .lords.seven .line { font-size:15px; line-height:1.2; } .lords.seven h3 { font-size:20px; } .lords.seven .talks .k { flex:1 1 auto; padding:3px 7px 4px; gap:5px; font-size:14.5px; } .lords.seven .whys { margin-top:3px; line-height:1.22; }
.lord.whole { color:var(--cream); border:1.5px solid #8b6229; border-radius:6px; background:rgba(12,5,0,.35); } .lord.whole h3 { color:var(--gold); } .lord.whole .bars b { color:var(--cream) !important; }
@media (max-height:840px) { .lords.seven .lord { padding:10px 13px 11px; gap:4px; } }`;
let styled = false;
const style = () => {
  if (!styled) {
    styled = true;
    document.head.append(h('style', {}, CSS));
  }
};
export class LordsPage {
  constructor(ui, box, first) {
    style();
    this.ui = ui;
    this.box = box;
    this.k = ui.game.camp;
    this.say = {};
    this.open = '';
    this.draw(first);
  }
  draw() {
    const c = this.k.c,
      home = this.k.home();
    fill(
      this.box,
      h(
        'div.row',
        { style: 'align-self:stretch' },
        h('h1.grow', {}, 'The lords'),
        btn('', 'oak', { ic: 'cross', icSize: 14, cls: 'sq', tip: 'Close (Esc)', n: 'lords-close' }, () => this.ui.closeMenu()),
      ),
      h('div.lords.seven', {}, ...[...c.lords.values()].map((l) => this.one(l, c, home)), this.about(c)),
    );
  }
  // the eighth field: all the reasons of one lord, or how much of the land is yours. So the cards never grow.
  about(c) {
    const l = c.lords.get(this.open),
      e = l?.alive && explain(c, 'lord', l);
    return h(
      'div.lord.whole.col',
      { 'data-n': 'lords-about' },
      ...(e
        ? [h('h3', {}, `${cap(l.short)}: all the reasons`), bars(e), h('div.it', {}, e.go)]
        : [
            h('h3', {}, 'The whole land'),
            h('div', {}, `You hold ${Math.round((c.share || 0) * 100)} of every 100 fields.`),
            h('div', {}, `When you hold ${RULES.leaguePercent}, the lords still standing join against you.`),
            h('div.it', {}, 'Click a number to see all its reasons.'),
          ]),
    );
  }
  one(l, c, home) {
    const L = this.k.c.full && KINGDOMS[l.id]?.look,
      f = (L ? [L.sign, ...L.hex] : FACE[l.id]) ?? ['star', LORD_COL[l.id] ?? '#777', '#ddd'],
      places = [...c.places.values()].filter((p) => p.owner === l.id).length,
      n = Math.round(l.feel),
      T = l.truce > c.t ? `Truce for ${Math.ceil((l.truce - c.t) / 240)} days` : l.at_war ? 'At war with you' : 'At peace',
      act = (what, t, pic, gold, help) => {
        const a = this.k.ask({ do: 'talk', lord: l.id, what, gold });
        return btn(
          t,
          what === 'threat' ? 'red' : 'parch',
          { ic: pic, icSize: 15, cls: 'sm', off: !a.ok, tip: a.ok ? help : a.why, n: `talk-${l.id}-${what}${gold || ''}` },
          () => {
            const n0 = c.news.length,
              r = this.k.act({ do: 'talk', lord: l.id, what, gold }, true);
            r.text ??= c.news.slice(n0).at(-1)?.text;
            this.say[l.id] = r.text || r.why || (r.ok ? 'Your messenger is on the way.' : 'They will not listen.');
            this.ui.game.sound.play(r.ok ? 'page' : 'no', 0.6);
            this.draw();
          },
        );
      };
    if (!l.alive)
      return h(
        'div.sheet.col.lord',
        {},
        h('span.ico', { html: banner('long', f[0], '#6b6258', '#8a8073', 64) }),
        h('h3', {}, l.name),
        h('div.it', {}, 'Has no castle left, and has gone over the hills.'),
      );
    const why = (l.why || [])
      .filter((x) => Math.round(x.n))
      .sort((a, b) => Math.abs(b.n) - Math.abs(a.n))
      .slice(0, 3);
    return h(
      'div.sheet.col.lord',
      {},
      h(
        'div.row',
        { style: 'align-items:flex-start;gap:12px' },
        h('span.ico', { html: banner('long', f[0], f[1], f[2], 58) }),
        h('div', {}, h('h3', {}, l.name), h('div.it.line', {}, l.line ?? WHO[l.id] ?? '')),
      ),
      h('div', {}, h('b', { style: l.at_war ? 'color:var(--red)' : '' }, T), `. Holds ${places} ${places === 1 ? 'place' : 'places'}.`),
      h(
        'div',
        {},
        h(
          'div.row',
          {},
          h('b.grow', {}, feel(n)),
          num(
            h('b', {}, (n > 0 ? '+' : '') + n),
            'feel-' + l.id,
            () => {
              this.open = this.open === l.id ? '' : l.id;
              this.draw();
            },
            this.open === l.id ? 'Fewer words' : 'All the reasons, in the last box',
          ),
        ),
        h(
          'div.feel',
          {},
          h('i', { style: n >= 0 ? `left:50%;width:${n / 2}%;background:#5f7d35` : `right:50%;width:${-n / 2}%;background:#a63324` }),
        ),
        this.say[l.id]
          ? null
          : h(
              'div.whys',
              {},
              ...why.map((x) =>
                h(
                  'div.row',
                  {},
                  h('span.grow', {}, x.text),
                  h('b', { style: `color:${x.n > 0 ? '#33500c' : '#7a1a10'}` }, (x.n > 0 ? '+' : '') + Math.round(x.n)),
                ),
              ),
            ),
      ),
      this.say[l.id] ? h('div.answer', {}, this.say[l.id]) : h('div', { style: 'flex:1' }),
      h(
        'div.row.wrap.talks',
        { style: 'gap:5px' },
        act('gift', '50 gold', 'gift', 50, 'A gift. It warms them a little.'),
        act('gift', '200 gold', 'coinbag', 200, 'A rich gift.'),
        l.at_war
          ? act('peace', 'Ask peace', 'dove', 0, 'End the war as things stand.')
          : act('truce', 'Truce', 'dove', 60, `${a_cost(this.k, l)} gold for twelve quiet days.`),
        act('help', 'Ask for help', 'army', 0, 'They may send men, if they like you.'),
        act('threat', 'Threaten', 'swords', 0, 'Works on the fearful. The proud remember it.'),
      ),
    );
  }
}
export class MarketPage {
  constructor(ui, box, at) {
    this.ui = ui;
    this.box = box;
    this.k = ui.game.camp;
    this.at = at;
    this.draw();
  }
  draw() {
    const p = this.k.c.places.get(this.at),
      P = this.k.prices(),
      b = (k, n) => {
        const cmd = { do: 'trade', place: this.at, good: k, n },
          a = this.k.ask(cmd),
          g = Math.round(a.cost?.gold || P[k][n > 0 ? 0 : 1] * Math.abs(n));
        return btn(
          `${n > 0 ? 'Buy' : 'Sell'} ${Math.abs(n)} (${Math.abs(g)})`,
          n > 0 ? 'brass' : 'oak',
          { cls: 'sm', off: !a.ok, tip: a.ok ? `${Math.abs(g)} gold` : a.why, style: 'min-width:112px', n: `trade-${k}-${n}` },
          () => {
            if (this.k.act(cmd).ok) this.ui.game.sound.play('coin', 0.6);
            this.draw();
          },
        );
      };
    fill(
      this.box,
      h('h1', {}, 'The market'),
      h(
        'div.row',
        {},
        ic('gold', 22),
        h('b', { style: 'font-size:19px' }, `${Math.floor(p.store.gold)} gold${p.siege ? ` in ${p.name}, which is cut off` : ''}`),
      ),
      h(
        'div.col',
        { style: 'gap:7px;align-self:stretch' },
        ...Object.keys(P).map((k) =>
          h(
            'div.row',
            {},
            ic(k, 22),
            h('span', { style: 'width:60px' }, cap(k)),
            h('b.grow', {}, Math.floor(p.store[k])),
            b(k, -50),
            b(k, -10),
            b(k, 10),
            b(k, 50),
          ),
        ),
      ),
      h('div.dim.it', {}, 'The price in gold is in brackets.'),
      btn('Done', 'brass', { cls: 'big', n: 'market-done' }, () => this.ui.closeMenu()),
    );
  }
}
