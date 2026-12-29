// Your spies on one page: who they are and where they sit on the left; on the right what the chosen one can do in one kingdom, with the chance and the danger before you say yes.
import { h, btn, ic, fill } from '../dom.js';
import { bars } from '../stats.js';
import { KINGDOMS } from '../../sim/power/kingdoms.js';
import { spies_view, secrets_of, net_of, MISSIONS } from '../../sim/power/spies.js';
import { king, others, shield, Cap, few } from './king_card.js';

const AWAY = Object.keys(MISSIONS).filter((k) => !MISSIONS[k].home && k !== 'watch');
const ICONS = { letters: 'terms', steal: 'book', rob: 'coinbag', fire: 'fire', gate: 'gate', whisper: 'men', split: 'split' };
const time = (s) => (s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${Math.round(s % 60)} s` : ''}` : `${Math.round(s)} s`);

export class SpyCard {
  constructor(tab, id) {
    this.tab = tab;
    this.c = tab.c;
    this.el = h('div.kings');
    const A = spies_view(this.c).agents;
    this.a = (A.find((a) => a.at === id) || A.find((a) => a.at === 'home' && !a.held) || A[0])?.id ?? 0;
    this.to = id || others(this.c, '')[0] || '';
    const now = A.find((a) => a.id === this.a);
    if (now && now.at !== 'home' && !id) this.to = now.at;
    this.what = '';
  }
  ask(cmd) {
    return this.tab.k.ask({ do: 'spy', ...cmd });
  }
  order(cmd, say) {
    const r = this.tab.send({ do: 'spy', ...cmd });
    this.said = r.ok ? say : r.why;
    this.what = '';
    this.draw();
  }
  where(a) {
    if (a.held) return `In prison in ${KINGDOMS[a.held].name}`;
    if (a.job === 'guard') return 'Guards your own house';
    if (a.at === 'home') return 'At home, waits for an order';
    const land = KINGDOMS[a.at].name;
    return a.job === 'watch' ? `Watches in ${land}` : `${MISSIONS[a.job].name} in ${land}: ${a.left ? time(a.left) + ' left' : 'nearly done'}`;
  }
  man(a, n, on, act, text) {
    const b = btn('', 'parch', { cls: 'sagent', picked: on, n }, act);
    b.append(
      this.tab.ui.folk.pics.pic({ id: n, name: a.name, sex: a.sex, face: a.face, age: 34 }, { size: 56 }),
      h('span.col', {}, h('b', {}, `${a.name}, skill ${a.skill} of 10`), h('small', {}, text)),
    );
    return b;
  }
  draw() {
    const { c } = this,
      V = spies_view(c),
      a = V.agents.find((x) => x.id === this.a) || V.agents[0];
    this.a = a?.id ?? 0;
    const left = h('div.sheet.col.scol', { 'data-n': 'spies' });
    fill(
      left,
      h('h3', {}, `Your spies: ${V.agents.length} of ${V.room}`),
      ...V.agents.map((x) =>
        this.man(
          x,
          'spy-' + x.id,
          x.id === this.a,
          () => {
            this.a = x.id;
            if (x.at !== 'home') this.to = x.at;
            this.what = '';
            this.draw();
          },
          this.where(x) + (x.heat >= 30 ? '. People know this face' : ''),
        ),
      ),
      V.room ? null : h('div', {}, 'Nobody knows such people yet. Build a tavern, and they will come to you.'),
      V.offer.length && V.agents.length < V.room ? h('h3', {}, 'Looking for work') : null,
      ...(V.agents.length < V.room
        ? V.offer.map((o) => {
            const p = this.ask({ what: 'hire', id: o.id }),
              b = this.man(
                o,
                'spy-hire-' + o.id,
                false,
                () => this.order({ what: 'hire', id: o.id }, `${o.name} works for you now.`),
                p.ok ? `Hire for ${o.gold} gold` : p.why,
              );
            b.disabled = !p.ok;
            return b;
          })
        : []),
      V.room > V.agents.length && !V.offer.length ? h('div.it', {}, 'Nobody looks for such work today. Somebody new comes every few days.') : null,
      h('div.kline', {}, `Your own house is guarded: ${V.guard} of 10.`),
      V.prison.length ? h('h3', {}, 'In your prison') : null,
      ...V.prison.map((x) =>
        h(
          'div.col.tfield',
          {},
          h('div', {}, `${x.name} from ${KINGDOMS[x.of].name}, skill ${x.skill}`),
          h(
            'div.row.wrap',
            {},
            this.small('Sell back', { what: 'sell', id: x.id }, `${x.name} is sold back.`, `Sell for ${x.gold} gold`),
            this.small('Send home', { what: 'free', id: x.id }, `${x.name} goes home. They like you more.`),
          ),
        ),
      ),
      V.traces.length ? h('h3', {}, 'What foreign spies did here') : null,
      ...V.traces.map((t) =>
        h(
          'div.kline',
          {},
          `${MISSIONS[t.what]?.name || 'Something'} in ${c.places.get(t.place)?.name || 'your land'}: ${t.name ? 'it was ' + (KINGDOMS[t.name]?.name || t.name) : `your guards are ${Math.round(t.part * 100)}% of the way to a name`}.`,
        ),
      ),
    );
    const right = h('div.sheet.col.scol', { 'data-n': 'spy-orders' });
    fill(
      right,
      this.said ? h('div.kbubble', { 'data-n': 'spy-said' }, this.said) : null,
      ...(a
        ? this.orders(a)
        : [
            h('h3', {}, 'What a spy can do'),
            ...Object.values(MISSIONS).map((M) => h('div.row.kline', {}, h('b', { style: 'width:150px' }, M.name), h('span.grow', {}, M.line))),
          ]),
    );
    fill(this.el, this.tab.bar('Spies'), h('div.scols', {}, left, right));
  }
  small(t, cmd, say, words) {
    const p = this.ask(cmd);
    return btn(words || t, 'parch', { cls: 'sm', off: !p.ok, tip: p.ok ? p.line : p.why, n: `spy-${cmd.what}-${cmd.id}` }, () =>
      this.order(cmd, say),
    );
  }
  orders(a) {
    const { c } = this,
      out = [];
    if (a.held)
      return [
        h('h2', {}, a.name),
        h('div', {}, `${this.where(a)}. ${a.left ? `${Cap(time(a.left))} until nobody can help anymore.` : ''}`),
        h(
          'div.row.wrap',
          {},
          this.small(
            'Buy free',
            { what: 'ransom', id: a.id },
            `${a.name} is free again.`,
            `Buy free${this.ask({ what: 'ransom', id: a.id }).cost?.gold ? ` for ${this.ask({ what: 'ransom', id: a.id }).cost.gold} gold` : ''}`,
          ),
          this.small('Swap for a prisoner', { what: 'swap', id: a.id }, `${a.name} is free again.`),
          this.small('Give up', { what: 'dismiss', id: a.id }, `Nobody asks for ${a.name} again.`),
        ),
      ];
    const L = others(c, '');
    out.push(
      h(
        'div.row',
        {},
        h('h2.grow', {}, a.name),
        this.small('Guard my house', { what: 'guard', id: a.id }, `${a.name} guards your house.`),
        a.at !== 'home' ? this.small('Come home', { what: 'home', id: a.id }, `${a.name} comes home.`) : null,
        this.small('Let go', { what: 'dismiss', id: a.id }, `${a.name} leaves.`),
      ),
      h('div', {}, this.where(a) + (a.risk ? `. Danger of being caught: ${a.risk} in 100 each day` : '') + '.'),
      h(
        'div.row.wrap',
        {},
        L.map((id) => {
          const b = btn('', 'parch', { cls: 'tpick', picked: id === this.to, n: 'spy-to-' + id }, () => {
            this.to = id;
            this.what = '';
            this.draw();
          });
          b.append(shield(id, 30), h('b', {}, KINGDOMS[id].name));
          return b;
        }),
      ),
    );
    if (!this.to) return [...out, h('div', {}, 'You have met no other king yet.')];
    const to = this.to,
      net = Math.floor(net_of(c, 'you', to)),
      sec = secrets_of(c, to);
    out.push(
      h(
        'div.row',
        {},
        h('b', {}, `Friends in secret in ${KINGDOMS[to].name}: ${net} of 100`),
        h('div.snet.grow', {}, h('i', { style: `width:${net}%` })),
      ),
      ...sec.map((s) => h('div.row.kline', {}, ic('scout', 18), h('span', {}, s.text))),
    );
    if (a.at !== to) {
      const p = this.ask({ what: 'send', id: a.id, to });
      out.push(
        h('div', {}, p.ok ? p.line : p.why),
        p.ok
          ? h(
              'div',
              {},
              `Danger of being caught: ${p.risk} in 100 each day. ${a.job && a.job !== 'watch' && a.job !== 'guard' ? 'The work of today is given up.' : ''}`,
            )
          : null,
        btn(`Send ${a.name} to ${KINGDOMS[to].name}`, 'brass', { cls: 'big', off: !p.ok, n: 'spy-send' }, () =>
          this.order({ what: 'send', id: a.id, to }, `${a.name} is on the way to ${king(c, to).short}\u2019s land.`),
        ),
        h('div.it', {}, 'A spy who sits there sees soldiers and walls, and makes friends. With more friends, more can be done.'),
      );
      return out;
    }
    if (a.job !== 'watch')
      return [
        ...out,
        h(
          'div.row',
          {},
          h('span.grow', {}, `It works ${a.chance} times in 100.`),
          this.small('Stop this', { what: 'watch', id: a.id }, `${a.name} only watches now.`),
        ),
      ];
    out.push(
      h(
        'div.smis',
        {},
        AWAY.map((k) => {
          const M = MISSIONS[k],
            p = this.ask({ what: k, id: a.id, to }),
            b = btn('', 'parch', { picked: this.what === k, off: !p.ok, n: 'spy-do-' + k }, () => {
              this.what = this.what === k ? '' : k;
              this.draw();
            });
          b.append(
            h('span.row', {}, ic(ICONS[k], 18), h('b', {}, M.name)),
            h('small', {}, p.ok ? `Works ${p.chance} in 100 · caught ${p.caught} in 100` : p.why),
          );
          return b;
        }),
      ),
    );
    if (!this.what) return [...out, h('div.it', {}, 'Choose what to do. You see the chance and the danger before it begins.')];
    const p = this.ask({ what: this.what, id: a.id, to });
    if (!p.ok) return out;
    const bad = p.caught_rows.reduce((s, r) => s + r.n, 0);
    out.push(
      h(
        'div.row',
        { style: 'gap:16px' },
        h('span.grow', {}, `${p.line} Takes ${time(p.time)}. If ${a.name} is caught: ${p.feel} feeling${p.war ? ', and a reason for war' : ''}.`),
        btn(`${MISSIONS[this.what].name}: ${p.chance} in 100`, MISSIONS[this.what].harm ? 'red' : 'brass', { cls: 'big', n: 'spy-begin' }, () =>
          this.order({ what: this.what, id: a.id, to }, `${a.name} begins. You will hear about it.`),
        ),
      ),
      h(
        'div.sbars',
        {},
        h('div', {}, h('b', {}, 'Why it works'), bars({ what: 'spy', why: few(p.rows, 4), now: p.chance })),
        h('div', {}, h('b', {}, 'Caught, if it fails'), bars({ what: 'spy', why: few(p.caught_rows, 4), now: bad })),
      ),
    );
    return out;
  }
}
