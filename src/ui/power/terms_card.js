// A talk with one king: choose what you ask, what you add and for how long. His face and his answer change with every move of the slider, before anything is sent.
import { n_many } from '../../sim/leaf.js';
import { h, btn, ic, fill } from '../dom.js';
import { bars } from '../stats.js';
import { KINGDOMS } from '../../sim/power/kingdoms.js';
import { rel, ransom, DEALS } from '../../sim/power/relations.js';
import { places_of, seat_of } from '../../sim/power/realms.js';
import { KEYS } from '../../sim/goods_table.js';
import * as Wars from '../../sim/power/wars.js';
import {
  king,
  he,
  him,
  Cap,
  others,
  talks,
  ends,
  first_offer,
  answer,
  face_el,
  big_size,
  few,
  words_of,
  waits,
  mood_of,
  gift_least,
  plus,
  ICON,
} from './king_card.js';
import { seat } from '../../sim/seat.js';

const GROUPS = [
  ['Now', ['peace', 'claim', 'leave_league']],
  ['Friendship', ['gift', 'sorry', 'truce', 'trade', 'goods', 'pass', 'defend', 'ally', 'marriage']],
  ['About another king', ['join_war', 'embargo', 'secret', 'league']],
  ['Pressure', ['tribute', 'toll', 'shut', 'open', 'end']],
];
const NAME = { trade: 'Trade pact', pass: 'Open roads', defend: 'Help if attacked', ally: 'Alliance', truce: 'Truce' };
// gold: which way it may go. add = you may sweeten it, both = one slider for giving and asking, ask = he pays
const GOLD = {
  gift: 'gift',
  truce: 'add',
  peace: 'both',
  trade: 'add',
  pass: 'add',
  defend: 'add',
  ally: 'add',
  marriage: 'add',
  claim: 'add',
  join_war: 'add',
  embargo: 'add',
  secret: 'add',
  league: 'add',
  leave_league: 'add',
  tribute: 'ask',
  goods: 'add',
};
const PLACES = { peace: ['give', 'want'], join_war: ['give'], leave_league: ['give'] };
const BASIC = { food: 'Food', wood: 'Wood', stone: 'Stone', iron: 'Iron' };
const good = (g) => BASIC[g] || KEYS[g]?.name || g;

const tiny = (...a) => Object.assign(h(...a), { small: 1 }); // a field that shares its line with others

export class TermsCard {
  constructor(tab, id, kind, x) {
    this.tab = tab;
    this.c = tab.c;
    this.id = id;
    this.el = h('div.kings');
    const can = talks(this.c, id);
    this.pick(can.includes(kind) ? kind : can.includes('peace') ? 'peace' : can.find((k) => k !== 'gift') || 'gift');
    if (x) this.d.x = x;
  }
  pick(kind) {
    this.kneel = 0;
    this.d = first_offer(this.c, this.id, kind);
  }
  store() {
    return this.c.vault?.store || seat(this.c).store;
  }
  draw() {
    this.turn = null;
    const { c, id, d } = this,
      l = king(c, id),
      can = talks(c, id);
    this.mid = h('div.sheet.col.tmid', { 'data-n': 'terms' });
    this.right = h('div.sheet.col.tright', { 'data-n': 'terms-answer' });
    const list = h('div.col.tlist');
    for (const [name, L] of GROUPS) {
      const K = L.filter((k) => can.includes(k));
      if (!K.length) continue;
      list.append(h('div.lab', {}, name));
      for (const k of K) {
        const b = btn(DEALS[k].name, 'oak', { cls: 'sm', picked: k === d.kind, ic: ICON[k], icSize: 16, n: 'kind-' + k }, () => {
          this.pick(k);
          this.draw();
        });
        list.append(b);
      }
    }
    fill(this.el, this.tab.bar(`Talk with ${l.name}`), h('div.tcols', {}, list, this.mid, this.right));
    const F = this.fields().filter(Boolean),
      small = F.filter((e) => e.small);
    this.why = h('div.col.twhy');
    fill(
      this.mid,
      h('h2', {}, DEALS[d.kind].name),
      h('div', {}, DEALS[d.kind].line),
      ...F.filter((e) => !e.small),
      small.length ? h('div.tsmall', {}, ...small) : null,
      this.why,
    );
    this.tell();
  }
  change(f) {
    f(this.d);
    this.draw();
  }
  // ----- what can be set for this kind
  fields() {
    const { c, d } = this,
      K = DEALS[d.kind],
      out = [];
    if (K.x || d.kind === 'end' || d.kind === 'toll') out.push(this.about());
    if (d.kind === 'goods') out.push(this.goods('want', 'You ask for, each day'), this.goods('give', 'You give, each day'));
    if (GOLD[d.kind]) out.push(this.gold(GOLD[d.kind]));
    for (const side of PLACES[d.kind] || []) out.push(this.place(side));
    if (d.kind === 'peace') out.push(this.more());
    if (K.days) {
      const [a, b, e] = K.days;
      const R = d.kind === 'peace' ? ransom(c, this.id) : null, // who bought peace before gets fewer days, and cannot choose
        few_ = R?.step ? R.days : 0;
      out.push(
        tiny(
          'div.col.tfield',
          {},
          h('div.lab', {}, few_ ? 'Bought before: nobody attacks for only' : d.kind === 'peace' ? 'Nobody attacks for' : 'For how long'),
          h(
            'div.row.wrap',
            {},
            (few_ ? [few_] : [...new Set([a, b, e])]).map((n) =>
              btn(n === 1 ? '1 day' : n + ' days', 'parch', { cls: 'sm', picked: few_ > 0 || d.days === n, n: 'days-' + n }, () =>
                this.change((q) => (q.days = n)),
              ),
            ),
          ),
        ),
      );
    }
    // a good that was added because he lacks it
    if (d.kind !== 'goods')
      for (const g in d.give.goods)
        out.push(
          h(
            'div.row',
            {},
            ic('cart', 18),
            h('span.grow', {}, `You add ${d.give.goods[g]} ${good(g).toLowerCase()}`),
            btn('Take it back', 'parch', { cls: 'sm', n: 'good-off-' + g }, () => this.change((q) => delete q.give.goods[g])),
          ),
        );
    return out;
  }
  about() {
    const { c, id, d } = this;
    if (d.kind === 'end')
      return this.choice(
        'Which promise',
        ends(c, id).map((k) => [k, NAME[k]]),
      );
    if (d.kind === 'toll')
      return this.choice(
        'Of every 100 gold their carts carry on your roads',
        [0, 10, 25].filter((n) => n !== (rel(c, 'you', id).toll || 0)).map((n) => [n, n ? `Take ${n}` : 'Take nothing']),
      );
    const L = others(c, id).filter(
      (o) =>
        (d.kind !== 'join_war' || (Wars.at_war(c, 'you', o) && !Wars.at_war(c, id, o))) && (d.kind !== 'embargo' || rel(c, id, o).embargo <= c.t),
    );
    return h(
      'div.col.tfield',
      {},
      h('div.lab', {}, d.kind === 'secret' ? 'About whom' : 'Against whom'),
      h(
        'div.row.wrap',
        {},
        L.map((o) => {
          const b = btn('', 'parch', { cls: 'tpick', picked: d.x === o, tip: `${king(c, o).name} of ${KINGDOMS[o].name}`, n: 'about-' + o }, () =>
            this.change((q) => (q.x = o)),
          );
          b.append(face_el(c, o, 56, { mood: 'cool' }), h('b', {}, king(c, o).short));
          return b;
        }),
      ),
    );
  }
  choice(name, L) {
    return h(
      'div.col.tfield',
      {},
      h('div.lab', {}, name),
      h(
        'div.row.wrap',
        {},
        L.map(([k, t]) => btn(t, 'parch', { cls: 'sm', picked: this.d.x === k, n: 'about-' + k }, () => this.change((q) => (q.x = k)))),
      ),
    );
  }
  // One slider. Its green part is where he says yes.
  gold(way) {
    const { c, id, d } = this,
      per = DEALS[d.kind].per,
      mine = Math.floor(this.store().gold / (per ? Math.max(1, d.days / 2) : 1)),
      theirs = Math.floor(king(c, id).gold),
      top = Math.max(0, way === 'ask' ? theirs : mine),
      low = way === 'both' ? -Math.max(0, theirs) : way === 'gift' ? gift_least(c, id) : 0,
      span = top - low,
      step = span > 2000 ? 50 : span > 400 ? 10 : 5,
      least = way === 'ask' ? step : Math.ceil(low / step) * step,
      most = Math.max(least, Math.floor(top / step) * step),
      // for 'both' the slider goes from asking (left) to giving (right): further right he likes it better
      get = () => (way === 'ask' ? d.want.gold : way === 'both' ? d.give.gold - d.want.gold : d.give.gold),
      set = (n) => {
        if (way === 'ask') d.want.gold = n;
        else {
          d.give.gold = Math.max(0, n);
          if (way === 'both') d.want.gold = Math.max(0, -n);
        }
      },
      words = () => {
        const n = get(),
          day = per ? ' a day' : '';
        return way === 'ask'
          ? `You ask for ${n} gold${day}`
          : n < 0
            ? `You ask for ${-n} gold`
            : n
              ? `You ${way === 'add' ? 'add' : 'give'} ${n} gold${day}`
              : way === 'both'
                ? 'No gold changes hands'
                : 'You add no gold';
      };
    if (most <= least)
      return h(
        'div.it',
        {},
        way === 'ask' ? `${Cap(he(c, id))} has no gold to give.` : `You have too little gold for this: ${Math.floor(this.store().gold)}.`,
      );
    set(Math.min(most, Math.max(least, Math.round(get() / step) * step)));
    // where his answer turns
    const now = get(),
      yes = (i) => (set(least + i * step), answer(c, id, d).yes),
      n = Math.round((most - least) / step),
      down = way === 'ask';
    let a = -1,
      b = n + 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (yes(m) !== down) b = m;
      else a = m;
    }
    set(now);
    // the gold at which he agrees, for the button beside his answer
    const at = down ? b - 1 : b;
    this.turn = way !== 'gift' && at >= 0 && at <= n ? { n: least + at * step, set } : null;
    const cut = Math.max(0, Math.min(100, ((b - 0.5) / n) * 100)),
      G = '#6f9440',
      R = '#b5533f',
      zone = way === 'gift' ? G : `linear-gradient(90deg,${down ? G : R} ${cut}%,${down ? R : G} ${cut}%)`,
      lab = h('div.lab', {}, words()),
      s = h('input', {
        type: 'range',
        min: least,
        max: most,
        step,
        value: now,
        'aria-label': 'Gold',
        'data-n': 'terms-gold',
        style: `--zone:${zone}`,
      });
    s.addEventListener('input', () => {
      set(+s.value);
      lab.textContent = words();
      this.tell();
    });
    s.addEventListener('change', () => s.blur());
    return h(
      'div.col.tfield',
      {},
      lab,
      s,
      h(
        'div.tends',
        {},
        h('span', {}, way === 'both' ? `Ask for ${-least}` : least),
        way === 'gift'
          ? null
          : h('span', {}, b > n && !down ? 'All your gold is not enough' : b <= 0 && down ? 'Never' : `Green: ${he(c, id)} says yes`),
        h('span', {}, way === 'both' ? `Give ${most}` : most),
      ),
    );
  }
  goods(side, name) {
    const { c, id, d } = this,
      me = side === 'give',
      S = this.store(),
      l = king(c, id),
      has = (g) => Math.floor((me ? (BASIC[g] ? S[g] : c.vault?.keys?.[g]) : BASIC[g] ? l.goods?.[g] : l.keys?.[g]) || 0),
      L = [...Object.keys(BASIC), ...Object.keys(KEYS)].filter((g) => has(g) >= 5 || d[side].goods[g]),
      G = d[side].goods;
    if (!L.length) return h('div.it', {}, me ? 'You have no goods to give.' : `${Cap(he(c, id))} has nothing to spare now.`);
    return h(
      'div.col.tfield',
      {},
      h('div.lab', {}, name),
      h(
        'div.row.wrap',
        {},
        L.map((g) => {
          const n = G[g] || 0,
            by = BASIC[g] ? 10 : 2,
            to = (v) => this.change(() => (v > 0 ? (G[g] = v) : delete G[g]));
          return n
            ? h(
                'span.row',
                {},
                btn('', 'parch', { ic: 'minus', icSize: 13, cls: 'sq.sm', tip: 'Less', n: `${side}-${g}-less` }, () => to(n - by)),
                h('b', {}, `${n} ${good(g).toLowerCase()}`),
                btn('', 'parch', { ic: 'plus', icSize: 13, cls: 'sq.sm', off: n + by > has(g), tip: 'More', n: `${side}-${g}-more` }, () =>
                  to(n + by),
                ),
              )
            : btn(good(g), 'parch', { cls: 'sm', n: `${side}-${g}`, tip: `${has(g)} there now` }, () => to(Math.min(by, has(g))));
        }),
      ),
    );
  }
  place(side) {
    const { c, id, d } = this,
      me = side === 'give',
      from = me ? 'you' : id,
      at = seat_of(c, me ? id : 'you')?.p,
      seat = seat_of(c, from),
      far = (p) => (at ? Math.hypot(p.p.x - at.x, p.p.y - at.y) : 0),
      L = places_of(c, from)
        .filter((p) => p !== seat && p.kind !== 'capital' && !p.siege)
        .sort((a, b) => far(a) - far(b))
        .slice(0, 6);
    if (!L.length) return null;
    return h(
      'div.col.tfield',
      {},
      h('div.lab', {}, me ? 'A place you give' : 'A place you ask for'),
      h(
        'div.row.wrap',
        {},
        L.map((p) =>
          btn(
            p.name,
            'parch',
            {
              cls: 'sm',
              ic: p.kind === 'castle' ? 'keep' : p.kind === 'village' ? 'house' : 'mine',
              icSize: 15,
              picked: d[side].place === p.id,
              n: `${side}-place-${p.id}`,
            },
            () => this.change((q) => (q[side].place = q[side].place === p.id ? '' : p.id)),
          ),
        ),
      ),
      ((p) => p && h('div.it', { 'data-n': side + '-place-goes' }, `${p.name} goes with its ${n_many(Math.floor(p.people || 0), 'person', 'people')} and its share of ${me ? 'your' : 'their'} goods.`))(L.find((p) => p.id === d[side].place)) || null,
    );
  }
  more() {
    const { c, id, d } = this,
      L = [];
    const tick = (n, t, on, f) =>
      L.push(btn(t, 'parch', { cls: 'sm', picked: on, ic: on ? 'tick' : undefined, icSize: 14, n }, () => this.change(f)));
    tick(
      'terms-kneel',
      `${Cap(he(c, id))} swears loyalty to you`,
      d.terms.vassal === id,
      (q) => (q.terms.vassal = q.terms.vassal === id ? undefined : id),
    );
    if ((c.prisoners || []).some((P) => P.lord === id))
      tick('terms-men', 'Prisoners go home', !!d.terms.prisoners, (q) => (q.terms.prisoners = q.terms.prisoners ? 0 : 1));
    const me = c.preview({ do: 'yield', to: id, as: 'oath' });
    if (me.ok && !this.kneel)
      L.push(btn(`You kneel before ${him(c, id)}`, 'red', { cls: 'sm', n: 'terms-yield' }, () => ((this.kneel = 1), this.draw())));
    if (me.ok && this.kneel)
      return h(
        'div.col.tfield',
        { 'data-n': 'terms-yield-ask' },
        h('div.lab', {}, `Kneel before ${king(c, id).name}?`),
        h('div', {}, me.why),
        h(
          'div.row',
          {},
          btn(`Yes, kneel: ${n_many(me.places?.length || 0, 'place goes', 'places go')}, with their people and their share of your goods`, 'red', { cls: 'sm', n: 'yield-yes' }, () => (this.tab.send({ do: 'yield', to: id, as: 'oath' }), this.tab.go(''))),
          btn('No', 'parch', { cls: 'sm', n: 'yield-back' }, () => ((this.kneel = 0), this.draw())),
        ),
      );
    return tiny('div.col.tfield', {}, h('div.lab', {}, 'And'), h('div.row.wrap', {}, L));
  }
  // ----- his answer, before it is sent
  tell() {
    const { c, id, d } = this,
      a = answer(c, id, d),
      left = waits(c, id),
      who = he(c, id),
      mood = a.one ? mood_of(c, id) : a.yes ? (mood_of(c, id) === 'afraid' ? 'afraid' : 'warm') : 'cross',
      says = a.one ? words_of(c, id) : words_of(c, id, d.kind === 'gift' ? 'gift' : a.yes ? 'yes' : 'no'),
      kids = [];
    // the face stays where it is and is only painted anew when the mood is another
    if (this.face?.mood !== mood || this.face.of !== id) this.face = Object.assign(face_el(c, id, big_size(), { mood }), { mood, of: id });
    const color = a.one ? '' : a.yes ? 'color:#33500c' : 'color:#7a1a10';
    const verdict = a.one
      ? `You only tell ${him(c, id)}`
      : d.kind === 'gift'
        ? `${Cap(who)} takes it`
        : a.yes
          ? `${Cap(who)} will say yes (${plus(a.n)})`
          : `${Cap(who)} will say no, ${1 - a.n} short`;
    kids.push(this.face, h('div.kbubble', {}, `\u201c${says}\u201d`), h('div.tverdict', { style: color, 'data-n': 'terms-verdict' }, verdict));
    if (a.why && a.one) kids.push(h('div', {}, a.why));
    // what goes with the rider stands on the button
    const p = a.yes || a.one ? c.preview({ do: 'deal', to: id, ...d }) : null,
      gone = d.give.place && c.places.get(d.give.place),
      bill = p?.ok
        ? Object.entries(p.cost || {})
            .filter(([, n]) => n >= 1)
            .map(([g, n]) => `${Math.ceil(n)} ${BASIC[g] || KEYS[g] ? good(g).toLowerCase() : g}`)
            .concat(gone ? [`${gone.name} with ${n_many(Math.floor(gone.people || 0), 'person', 'people')} and their goods`] : [])
            .join(', ')
        : '';
    const send = (t, kind, off) =>
      btn(bill ? `${t}: ${bill}` : t, kind, { cls: 'big', off, n: 'terms-send' }, () => {
        const r = this.tab.send({ do: 'deal', to: id, ...d });
        if (r.ok) {
          this.tab.said[id] = a.one ? '' : d.kind === 'gift' ? 'gift' : r.yes ? 'yes' : 'no';
          this.tab.go('');
        } else this.draw();
      });
    if (a.block && !left) kids.push(h('div.kbad', { 'data-n': 'terms-block' }, a.block));
    else if (left && !a.one) kids.push(h('div.it', { 'data-n': 'terms-block' }, `Your rider is still on the road. Send this in ${n_many(left, 'second')}.`));
    if (!a.yes && !a.one && a.fix && !(a.block && !left)) {
      const T = this.turn,
        row = [];
      if (T) {
        const t =
          T.n < 0
            ? `Ask for only ${-T.n} gold`
            : GOLD[d.kind] === 'ask'
              ? `Ask for only ${T.n} gold`
              : T.n
                ? `Make it ${T.n} gold`
                : 'Ask for no gold';
        row.push(btn(t, 'brass', { cls: 'sm', ic: 'gold', icSize: 15, n: 'terms-fix-gold' }, () => this.change(() => T.set(T.n))));
      }
      if (a.fix.good && !d.give.goods[a.fix.good])
        row.push(
          btn(`Add 5 ${good(a.fix.good).toLowerCase()}`, 'parch', { cls: 'sm', n: 'terms-fix-good' }, () =>
            this.change((q) => (q.give.goods[a.fix.good] = 5)),
          ),
        );
      kids.push(
        h(
          'div',
          {},
          row.length
            ? 'This would turn it:'
            : GOLD[d.kind] === 'ask'
              ? 'Ask for less, or grow stronger first.'
              : d.kind === 'peace'
                ? 'Gold alone does not turn it. Win a fight, or wait until they are tired of war.'
                : d.kind === 'sorry'
                  ? 'Too angry still. Try again later.'
                  : 'Your gold is not enough. Make friends first.',
        ),
      );
      if (row.length) kids.push(h('div.row.wrap', {}, row));
    }
    kids.push(
      send(
        a.one ? (d.kind === 'end' ? 'End it' : 'Tell them') : d.kind === 'gift' ? 'Send the gift' : 'Send the rider',
        a.one && ['end', 'shut'].includes(d.kind) ? 'red' : 'brass',
        !!a.block || !a.yes,
      ),
    );
    fill(
      this.why,
      ...(a.rows?.length
        ? [h('b', {}, `Why ${who} would say ${a.yes ? 'yes' : 'no'}`), bars({ what: 'deal', why: few(a.rows, 6), now: plus(a.n) })]
        : []),
    );
    this.why.hidden = !a.rows?.length;
    fill(this.right, ...kids);
  }
}
