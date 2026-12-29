// A feast: the reason, the food, who sits at your table and what the evening shall decide. The candles show how likely it is to go well, and the lines under them say why.
import { h, btn, ic, fill } from './dom.js';
import { costEl } from './opt.js';
import { TABLE, REASONS, AIMS, feast_look, feast_reasons } from '../sim/feast.js';
import { alive, age, tie_of, JOBS, kin_word, mood_word } from '../sim/people.js';
import { kin_of, single } from '../sim/family.js';
import { reasons } from './person.js';

const candle = (on) =>
  `<svg width="20" height="66" viewBox="0 0 20 66" aria-hidden="true"><rect x="5" y="24" width="10" height="38" rx="1.5" fill="${on ? '#f3e4bd' : '#b39a6c'}" stroke="#7a5429" stroke-width="1"/><path d="M5 26q2 5 1.5 11q2-3 3-10z" fill="${on ? '#fff6dc' : '#c3ab7e'}"/><path d="M10 24v-6" stroke="#2f2013" stroke-width="1.6"/>${on ? '<path d="M10 1c5 7 4.6 10 4.6 12.4a4.6 4.6 0 0 1-9.2 0C5.4 10.5 8 8 10 1z" fill="#f0a02c"/><path d="M10 8c2.3 3.4 2.2 4.6 2.2 6a2.2 2.2 0 0 1-4.4 0c0-1.7 1.2-2.9 2.2-6z" fill="#fff2b8"/>' : '<path d="M10 17q-3-5 1-8t0-7" fill="none" stroke="#8a7a60" stroke-width="1.2" opacity=".6"/>'}<path d="M2 62h16l-2 4H4z" fill="#8a6428"/></svg>`;
export class FeastPage {
  constructor(ui, box) {
    this.ui = ui;
    this.box = box;
    this.pics = ui.folk.pics;
    this.k = ui.game.camp;
    const c = (this.c = this.k.c),
      R = feast_reasons(c);
    box.classList.add('housepage');
    this.o = { do: 'feast', reason: R.find((r) => r !== 'none') || 'none', food: 1, guests: [], aim: '', who: '' };
    this.draw();
  }
  set(k, v) {
    this.o[k] = v;
    if (k === 'aim') this.aim(v);
    this.draw();
  }
  // an aim needs certain guests: they are asked for you
  aim(v) {
    const c = this.c,
      o = this.o;
    if (v === 'match') {
      const L = kin_of(c).filter((p) => single(c, p));
      o.who = (L.find((p) => p.id !== c.house.ruler) || L[0])?.id || '';
    } else o.who = '';
    if (v === 'truce') {
      const L = [...c.lords.values()].filter((l) => l.alive),
        l = L.find((l) => l.at_war) || L.sort((a, b) => a.feel - b.feel)[0];
      o.guests = [...o.guests.filter((g) => !c.lords.has(g)).slice(0, 5), ...(l ? [l.id] : [])];
    }
    if (v === 'feud') {
      const P = this.feud();
      if (P) o.guests = [...new Set([...P, ...o.guests])].slice(0, 6);
    }
  }
  feud() {
    const L = [...this.c.folk.values()].filter((p) => alive(p) && !p.away && age(this.c, p) >= 18 && p.id !== this.c.house.ruler);
    for (const a of L) for (const b of L) if (a.id < b.id && tie_of(a, b.id, 'feud')) return [a.id, b.id];
    return null;
  }
  toggle(id) {
    const G = this.o.guests,
      i = G.indexOf(id);
    if (i >= 0) G.splice(i, 1);
    else if (G.length < 6) G.push(id);
    else this.ui.game.sound.play('no', 0.4);
    this.draw();
  }
  draw() {
    const c = this.c,
      o = this.o,
      L = feast_look(c, o),
      a = this.k.ask(o),
      top = this.box.querySelector('.part0')?.scrollTop || 0,
      R = feast_reasons(c),
      who = [...c.folk.values()]
        .filter((p) => alive(p) && !p.away && !p.gone && age(c, p) >= 18 && p.id !== c.house.ruler)
        .sort((x, y) => !!y.kin - !!x.kin || !!y.job - !!x.job)
        .slice(0, 18),
      lords = [...c.lords.values()].filter((l) => l.alive),
      singles = kin_of(c).filter((p) => single(c, p)),
      able = { '': 1, match: singles.length, truce: lords.length, feud: this.feud() };
    const lit = L.chance === undefined ? 0 : Math.round(L.chance * 10),
      rows = L.rows || [],
      part = (t, ...k) => h('div', { style: 'margin-bottom:13px' }, h('div.lab', {}, t), ...k);
    fill(
      this.box,
      h(
        'div.row.htop',
        {},
        h('h1.grow', {}, 'A feast'),
        btn('The house', 'oak', { ic: 'crownlord', n: 'feast-house' }, () => this.ui.folk.house()),
        btn('', 'oak', { ic: 'cross', icSize: 14, cls: 'sq', tip: 'Close (Esc)', n: 'feast-close' }, () => this.ui.closeMenu()),
      ),
      h(
        'div.hbody.feastp',
        {},
        h(
          'div.sheet.hscroll.part0',
          {},
          part(
            'What for?',
            h(
              'div.row.wrap',
              { style: 'gap:6px' },
              ...R.map((r) => btn(REASONS[r].name, 'parch', { picked: o.reason === r, n: 'reason-' + r }, () => this.set('reason', r))),
            ),
          ),
          part(
            'What is on the table?',
            h(
              'div.foods',
              {},
              ...TABLE.map((T, i) => {
                const b = btn('', 'parch', { picked: o.food === i, n: 'food-' + i }, () => this.set('food', i)),
                  m = Math.floor(this.k.home().people);
                b.append(
                  h('b', {}, T.name),
                  h('span', { style: 'font-size:14.5px' }, `${Math.round(m * T.food)} food, ${T.gold} gold`),
                  h('span', { style: 'font-size:14.5px' }, `Mood +${T.joy} if it goes well`),
                );
                return b;
              }),
            ),
          ),
          part(
            `Who sits with you? ${o.guests.length} of 6`,
            h(
              'div.guests',
              {},
              ...who.map((p) =>
                this.pics.face(
                  p,
                  {
                    size: 58,
                    on: o.guests.includes(p.id),
                    words: p.name,
                    under: p.job
                      ? JOBS[p.job].word.replace('master builder', 'builder').split(' ')[0]
                      : kin_word(c, p)
                          .replace(/^Your /, '')
                          .split(' ')[0]
                          .toLowerCase() || '',
                    tip: `${mood_word(p.mood)}${this.feuds(p)}`.replace(/^./, (x) => x.toUpperCase()),
                    n: 'guest-' + p.id,
                  },
                  () => this.toggle(p.id),
                ),
              ),
              ...lords.map((l) =>
                this.pics.face(
                  l.id,
                  {
                    size: 58,
                    on: o.guests.includes(l.id),
                    words: l.short,
                    under: l.at_war ? 'at war' : '10 gold',
                    tip: `${l.name}. ${l.at_war ? 'Comes only to talk about a truce.' : l.feel < 0 ? 'Does not like you.' : 'Likes you well enough.'}`,
                    n: 'guest-' + l.id,
                  },
                  () => this.toggle(l.id),
                ),
              ),
            ),
          ),
          h(
            'div',
            {},
            h('div.lab', {}, 'What should the evening decide?'),
            h(
              'div.row.wrap',
              { style: 'gap:6px' },
              ...Object.keys(AIMS).map((k) =>
                btn(
                  AIMS[k],
                  'parch',
                  {
                    picked: o.aim === k,
                    off: !able[k],
                    tip: able[k]
                      ? undefined
                      : { match: 'Nobody in your family is grown and single.', truce: 'No lord is left.', feud: 'Nobody is quarreling.' }[k],
                    n: 'aim-' + (k || 'none'),
                  },
                  () => this.set('aim', k),
                ),
              ),
            ),
            o.aim === 'match'
              ? h(
                  'div.row.wrap',
                  { style: 'gap:6px;margin-top:7px' },
                  h('span.it', {}, 'For'),
                  ...singles.map((p) =>
                    btn(p.id === c.house.ruler ? 'yourself' : p.name, 'parch', { cls: 'sm', picked: o.who === p.id, n: 'match-' + p.id }, () =>
                      this.set('who', p.id),
                    ),
                  ),
                )
              : null,
          ),
        ),
        h(
          'div.sheet.hscroll',
          { style: 'display:flex;flex-direction:column;gap:9px' },
          h('div.candles', { 'aria-label': `${lit} of 10` }, ...Array.from({ length: 10 }, (_, i) => h('span', { html: candle(i < lit) }))),
          h('div.odds', {}, L.chance === undefined ? 'Not like this' : `${lit} in 10`),
          L.chance === undefined ? null : h('div.it', { style: 'text-align:center;margin-top:-6px' }, 'that it goes well'),
          reasons(rows),
          L.good ? h('div', {}, h('b.pgood', {}, 'If it does: '), L.good + '.') : null,
          L.bad ? h('div', {}, h('b.pbad', {}, 'If not: '), L.bad + '.') : null,
          h('div.grow'),
          L.cost ? h('div.row', {}, h('span.grow.it', {}, 'It costs'), costEl(L.cost)) : null,
          a.ok ? null : h('div', { style: 'color:var(--red);font-weight:700' }, a.why),
          btn('Lay the tables', 'brass', { cls: 'big', ic: 'tavern', off: !a.ok, n: 'feast-go' }, () => {
            const r = this.k.act({ ...o, guests: [...o.guests] }, true);
            if (r.ok) {
              this.ui.closeMenu();
            } else {
              this.ui.say(r.why, true);
              this.draw();
            }
          }),
        ),
      ),
    );
    this.box.querySelector('.part0').scrollTop = top;
  }
  feuds(p) {
    const L = [...this.c.folk.values()].filter((q) => alive(q) && q !== p && tie_of(p, q.id, 'feud')).map((q) => q.name);
    return L.length ? `, quarrels with ${L.join(' and ')}` : '';
  }
}
export { ic };
