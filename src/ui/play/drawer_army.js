// The Army drawer: your armies on the left, the four things to do with soldiers on the right, and below them what may stop the clock.
// Its sheets: 'raise[:place]' · 'new[:place]' (who marches?) · 'send:<place>' (the same, and then they go there) · 'send:<army>' (all about one army)
//             'plan[:place]' (a target and what it takes; when PLANPAGE has added the page 'plan' that one opens instead)
//             'op:<id>' (an attack of yours that is under way: what it waits for, go now, call it off)
//   raise_rows(c, pl)   the kinds one can raise: [{ kind, name, have, coming, cost, off, more }], the first six are the ones an army is made of
//   army_rows(c)        your armies in words: [{ id, name, men, hero, text, word, state }]
//   targets_near(c)     what could be attacked, nearest first
import { n_many, about_min } from '../../sim/leaf.js';
import { Defs, many, PIC, cap } from '../opt.js';
import { h, ic, btn, fill } from '../dom.js';
import { add_page, page_of } from './pages.js';
import { picture, costs, dress } from './drawer_build.js';
import { crest } from '../icons.js';
import { odds_ask, range10, say_loss } from '../../sim/scry.js';
import { marchers, wing_name, foes_near, must_stay } from '../wings.js';
import { count } from '../../sim/city.js';
import { name_of } from '../../sim/goods.js'; // "10 saltpeter", as the goods are called everywhere, not the key 'saltpetre'
import { route } from '../../sim/mapfacts.js';
import { go_odds } from '../../sim/hold_odds.js';
import { guard_need, doing } from '../../sim/wings.js';
import { supply_say, heads } from '../../sim/war.js';
import { ROLES, pick_kind, row_of, price_of, front_of } from '../../sim/units.js';
import * as Units from '../../sim/units.js';
import { ways_out } from '../../sim/way_out.js';
import { way_buttons } from './way_buttons.js';
import { next_kinds } from '../../sim/next_kinds.js';
import { raise_day } from '../../sim/muster.js';
import { pay_next, soldiers_pay } from '../../sim/worth.js';
import { storm_question, storm_chance, there_in, op_of, op_view, op_line, op_at } from '../../sim/power/ops.js';
import { KINGDOMS } from '../../sim/power/kingdoms.js';
import { REGIONS } from '../../sim/lands.js';
import { known_place } from '../../sim/fog.js';
import { hero_badge, badge_key } from './heroes.js';
import { refit_act } from './army_lines.js';
import { harbor_step } from '../fleet.js';

const STEP = { gather: 'Gather', march: 'March', make: 'Engines', depot: 'Food', camp: 'Camp', fight: 'Attack', hold: 'Guards', burn: 'Burn', home: 'Home', call: 'Gather', stand: 'Guard', close: 'Close in', stay: 'Wait', ship: 'Load', cross: 'Sail', beach: 'Land' };
const OPEN = 6, // kinds that are shown at once
  SHOWN = 5, // targets
  EACH = [1, 5, 20],
  UNKNOWN = /^Nobody (knows that order|like that)/,
  dot = (s) => (/[.!?]$/.test(s) ? s : s + '.'),
  first = (s) => (String(s).match(/^.*?[.!?](?= |$)/) || [s])[0],
  some = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`,
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// which roles stand first. The others wait behind "Other men"
const ORDER = ['line', 'shot', 'assault', 'hunter', 'pierce', 'shock', 'raider', 'gun', 'siege', 'sky', 'scout', 'engineer'],
  FOR = {
    line: 'Holds the ground. Cheap',
    shot: 'Shoots far, weak up close',
    assault: 'Beats men on foot up close',
    hunter: 'Good against horses',
    pierce: 'Good against armor',
    shock: 'Good against archers. Costs a lot',
    raider: 'Good against archers and guns',
    gun: 'Opens walls from far away',
    siege: 'Opens great walls',
    sky: 'Good against planes',
    scout: 'Sees far, finds ambushes',
    engineer: 'Digs under walls',
    crew: 'Works the stone throwers',
    mason: 'Mends your walls',
  };

// ---------------------------------------------------------------- what the sheets say
const plural = (k) => (Defs.UNIT[k] ? many(k, 2) : Units.WORDS?.[k] || (row_of(k)?.name || k).toLowerCase() + 's');
// a kind without a figure of its own looks like the plain one of its role
const seen_as = (k) => (Defs.UNIT[k] || row_of(k) ? k : ROLES[row_of(k)?.role]?.old || 'spear');
const one_of = (k) => (Defs.UNIT[k] ? many(k, 1) : (row_of(k)?.name || k).toLowerCase());
export function raise_rows(c, pl) {
  const L = [];
  const put = (kind, role) => {
    if (!kind || L.some((x) => x.kind === kind)) return;
    const ask = EACH.map((n) => c.preview({ do: 'raise', place: pl.id, kind, n })),
      day = ask.map((r, i) => (r.ok ? raise_day(c, pl, kind, EACH[i], row_of(kind)?.crew || 1).text : ''));
    if (UNKNOWN.test(ask[0].why)) return;
    L.push({
      kind,
      name: cap(plural(kind)),
      words: FOR[role] || '',
      tip: [Units.trick_words?.(kind), `One more costs ${Math.round(pay_next(c, kind) * 10) / 10} gold a day.`].filter(Boolean).join(' '),
      have: pl.garrison[kind] || 0,
      coming: (pl.queue || []).reduce((n, j) => n + (j.kind === kind ? j.n : 0), 0),
      cost: ask[0].ok ? ask[0].cost : price_of(c, 'you', kind),
      off: ask[0].ok ? '' : first(ask[0].why),
      no: ask.map((r) => (r.ok ? '' : r.why)),
      dear: ask[0].ok ? ask[0].why : '',
      bill: ask.map((r, i) => (r.ok ? `${EACH[i]} for ${Object.entries(r.cost).filter(([, v]) => v >= 0.5).map(([g, v]) => `${Math.ceil(v)} ${name_of(g).toLowerCase()}`).join(', ')}. ${EACH[i] > 1 ? `${EACH[i]} workers become soldiers` : '1 worker becomes a soldier'}. ${day[i]}` : '')),
      day,
    });
  };
  for (const r of ORDER) put(pick_kind(c, 'you', r) || (c.age_of('you') === 1 && ROLES[r].old), r);
  const kit = KINGDOMS[c.me]?.kit,
    mine = kit && Units.pick_special?.(c, 'you', kit); // the famous soldiers of your own kingdom stand first
  if (mine) {
    put(mine, row_of(mine).role);
    const i = L.findIndex((x) => x.kind === mine);
    if (i > 0) L.unshift(...L.splice(i, 1));
    if (i >= 0) L[0].words = 'Stronger. Only you have them';
  }
  put('crew', 'crew');
  put('mason', 'mason');
  return L;
}
export function army_rows(c) {
  return [...c.armies.values()]
    .filter((a) => a.owner === 'you')
    .map((a) => {
      const op = op_of(c, a.id),
        [state, say] = doing(c, a),
        S = supply_say(c, a),
        walks = !!a.path?.length,
        idle = is_idle(c, a);
      const [word, tone] = a.fight
        ? ['Fighting', 'bad']
        : a.food < 1.2
          ? ['Hungry', 'bad']
          : !S.ok
            ? [S.word, 'warn']
            : idle || op?.trouble || op?.stage === 'choose'
              ? ['Waits for you', 'warn']
              : walks
                ? ['On the way', '']
                : a.making
                  ? ['Building', '']
                  : ['Ready', 'good'];
      return {
        id: a.id,
        name: a.name || 'Your army',
        men: count(a.units),
        hero: a.hero || '',
        sea: !!a.sea,
        text: op ? `${c.places.get(op.to)?.name}: ${op_line(c, op)}` : say.replace(/\.$/, ''),
        word,
        tone,
        state,
        front: front_of(c, a) || '',
      };
    });
}
const own_near = (c, p) => c.mine().reduce((d, q) => Math.min(d, dist(q.p, p)), 1e9);
// out in the land with nothing to do, and not beside a place of yours
const is_idle = (c, a) =>
  !a.fight &&
  !a.path?.length &&
  !a.making &&
  !a.follow &&
  ['camp', undefined].includes(a.order?.do) &&
  !op_of(c, a.id) &&
  !c.council?.armies?.[a.id] &&
  own_near(c, a.p) > 30;
export function targets_near(c) {
  return c
    ._list()
    .filter((q) => q.owner !== 'you' && q.kind !== 'site' && known_place(c, q.id))
    .map((q) => ({ q, d: own_near(c, q.p) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 10)
    .map((x) => x.q);
}
const WORTH = { castle: 25, capital: 35, ruin: 8 };
const score = (P, q) => P.odds.mid * 100 + (WORTH[q.kind] ?? 14) - P.time.total / 60 - (P.war.starts ? 20 : 0) - (P.war.word ? 40 : 0);
// The quick sums are only a guess and are shown as one: a range. The number itself waits for the fights tried out of sight (work_out).
const chance = (O) => (O.done && O.down >= 0.05 ? range10(O.mid - O.down, O.mid) : O.done ? `${Math.max(1, Math.min(9, Math.round(O.mid * 10)))} in 10` : range10(O.lo, O.hi)),
  tone = (O) => (O.done ? (O.mid >= 0.6 ? 'good' : O.mid >= 0.35 ? 'warn' : 'bad') : O.lo >= 0.5 ? 'good' : O.hi <= 0.4 ? 'bad' : 'warn');
const minutes = about_min;
// the length of an attack is a range: a fight may be over at once or last to the end
const span = (T) => {
  const [a, b] = [T.least ?? T.total, T.most ?? T.total].map((s) => Math.max(1, Math.round(s / 60)));
  return a === b ? minutes(T.total) : `${a} to ${b} minutes`;
};

// ---------------------------------------------------------------- the drawer
// An attack that gets ready has no army yet, one that was called off may have left you a question, and one that runs is what you came to see: all stand on top of the page
export const ops_on_top = (c) => (c.ops || []).filter((o) => o.by === 'you' && (o.result ? o.result.fresh && !o.result.fresh.work : true));
// "9 of 14 groups are there, about 2 min" while they are still coming in; else the line every page says (op_line)
export function op_now(c, o) {
  const q = c.places.get(o.to),
    A = (o.armies || []).map((id) => c.armies.get(id)).filter(Boolean),
    there = A.filter((a) => Math.hypot(a.p.x - q.p.x, a.p.y - q.p.y) < 20).length,
    left = op_view(c, o).left;
  if (o.result || o.hold || o.wait || A.length < 2 || there === A.length) return op_line(c, o);
  return `${there} of ${A.length} groups are there${left > 5 ? `, about ${there_in({ march: left })}` : ''}`;
}
export const road_words = (way) => `They are there in ${there_in({ march: way.time })}.`; // way: what route() found
const seen = new WeakMap(); // which waiting armies the player has looked at: the number on the door goes away
const waiting = (c) => [...c.armies.values()].filter((a) => a.owner === 'you' && is_idle(c, a)).map((a) => a.id);
const STOPS = [
  ['siege', 'sieges and capitals'],
  ['risky', 'bad odds'],
  ['loved', 'famous men'],
  ['every', 'every fight'],
];
class ArmyDrawer {
  constructor(ui, box, x) {
    dress();
    style();
    this.ui = ui;
    this.hud = ui.hud;
    this.k = ui.game.camp;
    this.c = this.k.c;
    this.box = box;
    this.wrap = box.parentNode;
    this.wrap.classList.add('dwide');
    if (!this.hud.looks.hidden) this.hud.toggleLooks();
    this.plans = new Map();
    this.looks = new Map(); // the forecasts of the attacks that are shown
    this.top = h('div.atop');
    this.body = h('div.amain');
    this.low = h('div.dsay.alow');
    fill(box, this.top, this.body, this.low);
    const [what = '', ...r] = String((x && typeof x === 'object' ? x.tab + ':' + (x.id || '') : x) || '').split(':');
    this.sheet = 'main';
    this.start(what, r);
  }
  start(what, r) {
    const id = r[0] || '';
    this.place = this.city(id);
    if (what === 'raise') ((this.sheet = 'raise'), (this.less = r[1] === 'less'));
    else if (what === 'new') this.sheet = 'new';
    else if (what === 'op') {
      this.sheet = 'op';
      this.op_id = +id;
    } else if (what === 'plan') {
      this.sheet = 'plan';
      this.to = this.c.places.has(id) ? id : '';
    } else if (what === 'send' && this.c.armies.has(+id)) {
      this.sheet = 'one';
      this.army = +id;
    } else if (what === 'send') {
      const to = this.c.places.get(id);
      this.sheet = 'new';
      if (to) {
        this.goal = to.id;
        // from the place with the most men to spare, not from the one that needs them
        this.place =
          this.cities()
            .filter((p) => p.id !== to.id)
            .sort((a, b) => !!foes_near(this.c, a) - !!foes_near(this.c, b) || count(marchers(this.c, b)) - count(marchers(this.c, a)))
            .find((p, i, L) => count(marchers(this.c, p)) || i === L.length - 1) || this.place; // the safest first
      }
    }
  }
  cities() {
    return this.k.mine().filter((p) => p.kind !== 'site');
  }
  city(id) {
    const L = this.cities(),
      here = this.k.here();
    return L.find((p) => p.id === id) || L.find((p) => p === here) || L[0];
  }
  go(sheet, more = {}) {
    this.sheet = sheet;
    this.list = this.others = this.less = false;
    this.men = null;
    this.goal = '';
    Object.assign(this, more);
    this.mk = this.tk = this.lk = '';
    this.ui.game.sound.play('page', 0.35);
    this.draw();
  }
  back() {
    if (this.list) return ((this.list = false), this.draw(), true);
    if (this.sheet === 'main') return false;
    if (this.sheet === 'op' && !this.from_list) return false;
    if ((this.sheet === 'plan' && this.to && this.from_list) || this.sheet === 'op') this.go('plan', { to: '', from_list: 0 });
    else this.go('main');
    return true;
  }
  draw() {
    if (this.place && this.place.owner !== 'you') this.place = this.city();
    this[this.sheet]();
  }
  put(e, was, key, make) {
    key = this.sheet + key;
    if (this[was] === key || (this[was] && e.querySelector(':active'))) return;
    this[was] = key;
    // always room for two lines there: the buttons above never hop
    if (e === this.low) e.classList.toggle('two', this.sheet === 'raise');
    const L = '.arows,.amenrow',
      y = e.querySelector(L)?.scrollTop;
    fill(e, ...make());
    if (y) e.querySelector(L)?.scrollTo(0, y);
  }
  say(t = '', bad) {
    this.put(this.low, 'lk', 'say' + t + !!bad, () => [h('span.grow' + (bad ? '.warn' : ''), {}, t)]);
  }
  // the head of a sheet: a way back, what it is, which city, and one line at the right
  head(title, right = '', city = false) {
    const L = city ? this.cities() : [];
    this.put(this.top, 'tk', [title, right, city && this.place?.id, L.length, this.list].join(), () => [
      btn('', 'none', { ic: 'undo', icSize: 19, cls: 'dtool', tip: 'Back (Esc)', n: 'army-back' }, () => this.back() || this.hud.shut()),
      h('b.atitle', {}, title),
      city && L.length > 1
        ? h(
            'span.acity',
            {},
            btn(`${this.place.name} \u25be`, 'parch', { cls: 'sm', n: 'army-city' }, () => {
              this.list = !this.list;
              this.draw();
            }),
            this.list
              ? h(
                  'div.acities.board',
                  {},
                  ...L.map((p) =>
                    btn('', 'none', { cls: 'arow' + (p === this.place ? ' on' : ''), n: 'city-' + p.id }, () => {
                      this.place = p;
                      this.list = false;
                      this.men = null;
                      this.draw();
                    }),
                  ),
                )
              : null,
          )
        : city
          ? h('span.ain', {}, `in ${this.place?.name}`)
          : null,
      h('span.dwhere', {}, right),
    ]);
    // names after making: a button with parts of its own
    this.top.querySelectorAll('.acities .arow').forEach((b, i) => {
      if (!b.childNodes.length) b.append(h('span.grow', {}, L[i].name), h('span', {}, some(count(L[i].garrison), 'soldier')));
    });
  }
  face(id, size, pic = 'men') {
    if (id && this.ui.folk?.pics) return this.ui.folk.pics.pic(id, { size });
    const look = KINGDOMS[this.c.me]?.look;
    return pic === 'men' && look ? h('span.ico', { html: crest(look, size) }) : ic(pic, size * 0.8);
  }

  // ----- the first sheet -----
  main() {
    const c = this.c,
      L = army_rows(c),
      home = this.city(),
      G = home && guard_need(c, home),
      n = home ? count(home.garrison) : 0,
      want = Math.round(G?.want || 0),
      free = home ? count(marchers(c, home)) : 0,
      known = !UNKNOWN.test(c.preview({ do: 'explore', p: home?.p }).why);
    seen.set(c, new Set(waiting(c)));
    this.put(this.top, 'tk', [L.length, n, want, home?.id, badge_key(c)].join(), () => [
      h('b.atitle', {}, L.length ? some(L.length, 'army', 'armies') : 'Your armies'),
      hero_badge(this.ui),
      h('span.dwhere' + (n < want ? '.warn' : ''), {}, home ? `${n} on guard in ${home.name}${n < want ? `, ${want} would be safe` : ''}` : ''),
    ]);
    // the most sensible button is gold
    const gold = n < want || (!free && !L.length) ? 'raise' : free && !L.length ? 'new' : 'plan';
    const prep = ops_on_top(c);
    this.put(this.body, 'mk', JSON.stringify([L, gold, free, known, this.shut_, prep.map((o) => [o.id, this.op_words(o)])]), () => [
      h(
        'div.arows',
        {},
        ...prep.map((o) => this.op_row(o)),
        ...(L.length || prep.length
          ? this.fronts(L)
          : [
              h(
                'div.anone',
                {},
                h('b', {}, 'No army is out.'),
                free
                  ? ` ${some(free, 'soldier')} in ${home.name} could march, and the guard would still stand.`
                  : ' First raise more soldiers: those you have are needed on guard.',
              ),
            ]),
      ),
      h(
        'div.ado',
        {},
        this.big('raise', 'Raise soldiers', 'swords', gold, () => this.go('raise')),
        this.big('new', 'New army', 'army', gold, () => this.go('new')),
        this.big('plan', 'Plan an attack', 'siege', gold, () => this.plan_go()),
        known
          ? this.big('scout', 'Send a scout', 'scout', gold, () => {
              this.hud.shut();
              this.ui.say('Click the dark land, then press Send a scout.');
            })
          : null,
      ),
    ]);
    const S = c.play.stop_for;
    this.put(this.low, 'lk', JSON.stringify([S, this.stops]), () => [
      btn(this.stops ? 'Stop the clock for:' : 'When does the clock stop?', 'none', { cls: 'atick', n: 'army-stops', tip: 'Which fights stop the clock and ask you' }, () => {
        this.stops = !this.stops;
        this.draw();
      }),
      ...(this.stops ? STOPS : []).map(([id, t]) =>
        btn(
          t,
          'none',
          {
            cls: 'atick' + (S[id] ? ' on' : ''),
            n: 'stop-for-' + id,
            tip: S[id] ? 'Stops the clock and asks you' : 'Your general fights it, and you get his report',
          },
          () => {
            this.k.act({ do: 'stop_for', what: id, on: S[id] ? 0 : 1 });
            this.draw();
          },
        ),
      ),
    ]);
  }
  big(n, t, pic, gold, act) {
    return btn(t, n === gold ? 'brass' : 'parch', { ic: pic, icSize: 21, cls: 'abig', n: 'army-' + n }, act);
  }
  op_words(o) {
    const F = o.result?.fresh;
    return F ? [`Called off. ${n_many(F.n, 'new soldier')}: keep them or not?`, 'warn', 'Asks you'] : [op_now(this.c, o), o.wait?.key === 'grown' || o.wait?.still ? 'warn' : 'good', o.wait?.key === 'grown' ? 'Asks you' : o.wait ? 'Waits' : 'Under way'];
  }
  op_row(o) {
    const [text, tone, word] = this.op_words(o),
      b = btn('', 'none', { cls: 'arow', n: 'prep-' + o.id }, () => this.go('op', { op_id: o.id }));
    b.append(h('span.aface', {}, ic('flag', 26)), h('b.aname', {}, `Attack on ${this.c.places.get(o.to).name}`), h('span.grow', {}, text), h('span.astate.' + tone, {}, word));
    return b;
  }
  // more than eight armies stand together by the region they are in; a front opens when it is clicked
  fronts(L) {
    if (L.length <= 8) return L.map((a) => this.row(a));
    const F = new Map();
    for (const a of L) F.set(a.front, [...(F.get(a.front) || []), a]);
    if (F.size < 2) return L.map((a) => this.row(a));
    this.shut_ ??= {};
    return [...F].flatMap(([id, A]) => {
      const open = this.shut_[id],
        b = btn('', 'none', { cls: 'arow afront', n: 'front-' + (id || 'none') }, () => {
          this.shut_[id] = !open;
          this.draw();
        });
      const bad = A.filter((a) => a.tone === 'bad' || a.tone === 'warn').length;
      b.append(
        h('b.grow', {}, `${open ? '\u25be' : '\u25b8'} ${REGIONS[id]?.name || 'On the way'}`),
        h('span', {}, `${some(A.length, 'army', 'armies')}, ${A.reduce((n, a) => n + a.men, 0)} men`),
        h('span.astate' + (bad ? '.warn' : '.good'), {}, bad ? `${bad} need${bad === 1 ? 's' : ''} you` : 'Ready'),
      );
      return [b, ...(open ? A.map((a) => this.row(a)) : [])];
    });
  }
  row(a) {
    const b = btn('', 'none', { cls: 'arow', n: 'army-row-' + a.id }, () => {
      this.hud.shut();
      this.k.pick(a.id, true);
    });
    b.append(
      h('span.aface', {}, this.face(a.hero, 34, a.sea ? 'fisher' : 'men')),
      h('b.aname', {}, a.name),
      h('span.amen', {}, String(a.men)),
      h('span.grow', {}, a.text),
      h('span.astate' + (a.tone ? '.' + a.tone : ''), {}, a.word),
    );
    return b;
  }

  // ----- raise soldiers -----
  raise() {
    const c = this.c,
      p = this.place;
    if (!p) return this.nobody('You have no city.');
    const L = raise_rows(c, p),
      beds = Math.max(0, Math.floor(c.room_left())),
      S = p.store,
      page = (this.others || 0) % Math.ceil(L.length / OPEN || 1),
      soon = this.less ? [] : next_kinds(c),
      rows = L.slice(page * OPEN, (page + 1) * OPEN);
    this.head(this.less ? 'Let soldiers go' : 'Raise soldiers', `${n_many(count(p.garrison), 'soldier')} here, ${some(beds, 'free bed')}. All your soldiers cost ${Math.round(soldiers_pay(c).all)} gold a day`, true);
    const poor = (x) => Object.keys(x.cost).filter((g) => (S[g] ?? c.vault?.keys?.[g] ?? 0) < x.cost[g]);
    this.put(
      this.body,
      'mk',
      p.id + page + !!this.less + JSON.stringify(rows.map((x) => [x.kind, x.have, x.coming, x.off, x.cost, x.no.map(Boolean), poor(x), x.off ? ways_out(c, x.no[0], 0, p.id).map((w) => w.btn) : 0])) + JSON.stringify(soon.map((x) => [x.kind, x.text, !!x.cmd])),
      () => [
        soon.length ? this.soon(soon) : null,
        h(
          'div.dtiles.akinds',
          {},
          ...rows.map((x) => {
            const e = h(
              'div.akind' + (x.off && !this.less ? '.shut' : ''),
              x.tip ? { 'data-tip': x.tip } : {},
              picture(this.ui, { unit: seen_as(x.kind) }, 120, 50, PIC[x.kind] || 'men'),
              h('b', {}, x.name),
              h('span.ahave', {}, `${x.have} here`, x.coming ? h('i', {}, `, ${x.coming} training`) : null),
              x.off && !this.less ? h('span.doff', {}, x.off) : h('span.afor', {}, x.words),
              costs(
                x.cost,
                poor(x).map((g) => [g]),
              ),
              x.off && !this.less ? h('span.away', {}, ...way_buttons(this.k, ways_out(c, x.no[0], 0, p.id), () => this.draw())) : null,
              h(
                'div.aplus',
                {},
                ...(this.less ? [1, 5] : EACH).map((n, i) =>
                  btn(
                    (this.less ? '\u2212' : '+') + n,
                    'parch',
                    { cls: 'sm', off: this.less ? x.have < n : !!x.no[i], tip: this.less || x.no[i] ? undefined : x.bill[i], n: `raise-${x.kind}-${this.less ? -n : n}` },
                    () => {
                      if (this.k.act({ do: 'raise', place: p.id, kind: x.kind, n: this.less ? -n : n }).ok) this.ui.game.sound.play('coin', 0.5);
                      this.draw();
                    },
                  ),
                ),
              ),
            );
            e.addEventListener('pointerenter', () => {
              const i = x.no.findIndex(Boolean),
                k = x.day.findLastIndex(Boolean);
              this.tell(
                this.less ? 'They go back to work in the city.' : i > 0 ? `${EACH[i]} more: ${x.no[i]}` : i === 0 ? x.no[0] : x.dear || (k >= 0 ? `+${EACH[k]} ${x.name.toLowerCase()}. ${x.day[k]}` : ''),
                i >= 0 && !this.less,
              );
            });
            e.addEventListener('pointerleave', () => this.tell(''));
            return e;
          }),
        ),
      ],
    );
    this.tail(L.length > OPEN && Math.ceil(L.length / OPEN));
  }
  // the kinds of this age that nobody can raise yet: what opens them, how long, and a button that studies it
  soon(L) {
    return h(
      'div.asoon',
      {},
      ...L.map((x) =>
        h(
          'div.asoonk',
          { 'data-n': 'soon-' + x.kind, 'data-tip': Units.trick_words?.(x.kind) || undefined },
          picture(this.ui, { unit: seen_as(x.kind) }, 62, 40, PIC[x.kind] || 'men'),
          h('span.grow', {}, h('b', {}, x.name), h('span', {}, x.text)),
          x.state
            ? null
            : btn('Study', 'parch', { cls: 'sm', off: !x.cmd, tip: x.cmd ? 'Your scholars begin with it now' : 'The line of your scholars is full: open Learning', n: 'study-' + x.kind }, () => {
                if (this.k.act(x.cmd).ok) this.ui.game.sound.play('page', 0.5);
                this.draw();
              }),
        ),
      ),
    );
  }
  tell(t, bad) {
    this.told = t && [t, bad];
    if (this.sheet === 'raise') this.tail(this.many);
  }
  tail(more) {
    this.many = more;
    const [t, bad] = this.told || ['Every soldier eats, and costs gold each day.', 0];
    this.put(this.low, 'lk', [t, bad, more, this.others, this.less, JSON.stringify(this.place && refit_act(this.c, this.place))].join(), () => [
      h('span.grow' + (bad ? '.warn' : ''), {}, t),
      more
        ? btn(
            (this.others || 0) % more === more - 1 ? 'Fighting men' : 'Other men',
            'none',
            { cls: 'alink', n: 'raise-others' },
            () => ((this.others = ((this.others || 0) + 1) % more), this.draw()),
          )
        : null,
      this.place && !this.less ? this.refit(this.place, true) : null,
      btn(this.less ? 'Raise again' : 'Let some go', 'none', { cls: 'alink', n: 'raise-less' }, () => ((this.less = !this.less), this.draw())),
    ]);
  }

  // ----- who marches? -----
  new() {
    const c = this.c,
      p = this.place;
    if (!p) return this.nobody('You have no city.');
    const to = this.goal && c.places.get(this.goal),
      M = (this.men ??= { how: 'guard', u: marchers(c, p), hero: this.leaders(p)[0]?.id || '' });
    if (M.how === 'guard') M.u = marchers(c, p);
    if (M.how === 'half')
      M.u = Object.fromEntries(
        Object.entries(p.garrison)
          .filter(([k]) => k !== 'mason')
          .map(([k, n]) => [k, Math.floor(n / 2)]),
      );
    for (const k in M.u)
      if (!(M.u[k] > 0)) delete M.u[k];
      else M.u[k] = Math.min(M.u[k], p.garrison[k] || 0);
    const heroes = this.leaders(p);
    if (M.hero && !heroes.some((x) => x.id === M.hero)) M.hero = '';
    const n = count(M.u),
      all = count(p.garrison),
      foes = foes_near(c, p),
      need = Math.max(Math.round(guard_need(c, p).want || 0), must_stay(c, p)),
      way = to && n ? route(c, { id: 0, owner: 'you', units: M.u, engines: {}, p: c.gate_of(p, to.p), path: [], order: {} }, to) : null,
      cmd = { do: 'army', place: p.id, units: { ...M.u }, engines: {}, hero: M.hero, name: wing_name(c, p) },
      r = n
        ? this.k.ask(cmd)
        : { ok: false, why: M.how === 'guard' ? `All ${all} here are needed on guard. Raise more, or choose yourself.` : 'Choose who goes.' },
      thin = n > 0 && all - n < need;
    this.head(to ? `Send men to ${to.name}` : 'New army', `${some(all, 'soldier')} here`, true);
    const kinds = Object.keys(p.garrison).filter((k) => p.garrison[k] > 0 && (M.how === 'own' || M.u[k]));
    this.put(this.body, 'mk', JSON.stringify([p.id, M, p.garrison, heroes.map((x) => x.id), r.ok, r.why, Math.ceil(r.cost?.food || 0)]), () => [
      h(
        'div.anew',
        {},
        h(
          'div.dseg',
          {},
          ...[
            ['guard', 'All but the guard'],
            ['half', 'Half of them'],
            ['own', 'I choose'],
          ].map(([v, t]) =>
            btn(t, 'none', { cls: 'seg' + (M.how === v ? ' on' : ''), n: 'who-' + v }, () => {
              M.how = v;
              this.draw();
            }),
          ),
        ),
        h(
          'div.amenrow',
          {},
          ...kinds.map((k) =>
            h(
              'div.aman' + (M.u[k] ? '' : '.none'),
              {},
              ic(PIC[k] ?? 'men', 24),
              h('b', {}, `${M.u[k] || 0}`),
              h('span', {}, `of ${p.garrison[k]} ${p.garrison[k] === 1 ? one_of(k) : plural(k)}`),
              M.how === 'own'
                ? h(
                    'span.aplus',
                    {},
                    ...[-5, -1, 1, 5].map((d) =>
                      btn(
                        (d > 0 ? '+' : '\u2212') + Math.abs(d),
                        'parch',
                        { cls: 'sm', off: d < 0 ? !M.u[k] : (M.u[k] || 0) >= p.garrison[k], n: `take-${k}-${d}` },
                        () => {
                          M.u[k] = Math.max(0, Math.min(p.garrison[k], (M.u[k] || 0) + d));
                          this.draw();
                        },
                      ),
                    ),
                    btn('All', 'parch', { cls: 'sm', off: (M.u[k] || 0) >= p.garrison[k], n: `take-${k}-all`, tip: `All ${p.garrison[k]}` }, () => {
                      M.u[k] = p.garrison[k];
                      this.draw();
                    }),
                  )
                : null,
            ),
          ),
        ),
      ),
      h(
        'div.alead',
        {},
        h('span', {}, 'Who leads them?'),
        h(
          'div.row',
          {},
          ...heroes.slice(0, 4).map((x) => {
            const b = btn('', 'none', { cls: 'ahero' + (M.hero === x.id ? ' on' : ''), tip: `${x.skill}. ${x.help}`, n: 'lead-' + x.id }, () => {
              M.hero = M.hero === x.id ? '' : x.id;
              this.draw();
            });
            b.append(this.face(x.id, 46), h('span', {}, x.name));
            return b;
          }),
          heroes.length ? null : h('span.afor', {}, 'No leader is here. They go alone.'),
        ),
        btn((to ? `March to ${to.name}` : 'March out') + (r.cost?.food >= 1 ? ` with ${Math.ceil(r.cost.food)} food` : ''), 'brass', { ic: 'army', icSize: 21, cls: 'abig', off: !r.ok, n: 'march-out' }, () => {
          const q = this.k.act(cmd);
          if (!q.ok) return this.draw();
          this.ui.game.sound.play('feet', 0.6);
          if (to) this.k.act({ do: 'march', army: q.id, place: to.id });
          this.hud.shut();
          this.k.pick(q.id, true);
        }),
      ),
    ]);
    this.say(
      !r.ok ? r.why : `${n} go, ${all - n} stay.${way ? ` ${road_words(way)}` : ''}${foes ? ` About ${foes} enemies are near ${p.name}.` : ''}${thin ? ` ${need} on guard would be safe.` : ''} ${M.hero ? c.heroes.get(M.hero).help : ''}`,
      !r.ok || thin,
    );
  }
  leaders(p) {
    return [...this.c.heroes.values()].filter((x) => x.place === p.id && !x.dead && !(x.hurt > 0));
  }

  // new weapons for old soldiers: everybody of an army or a city with one press
  refit(h, link) {
    const R = refit_act(this.c, h);
    if (!R) return null;
    const act = () => {
        if (this.k.act(R.cmd).ok) this.ui.game.sound.play('hammer1', 0.5);
        this.draw();
      },
      price = Object.entries(R.cost).map(([g, n]) => `${Math.ceil(n)} ${name_of(g).toLowerCase()}`).join(', ');
    if (link) return btn(`${R.t}: ${price}`, 'none', { cls: 'alink', n: 'refit-all', off: !!R.off, tip: R.off || R.s }, act);
    return btn(`${R.t}: ${price}`, 'parch', { ic: R.ic, icSize: 20, cls: 'abig', n: 'refit-all', off: !!R.off, tip: R.off || R.s }, act);
  }

  // ----- all about one army -----
  one() {
    const a = this.c.armies.get(this.army);
    if (!a) return this.go('main');
    const S = supply_say(this.c, a),
      kinds = Object.keys(a.units).filter((k) => a.units[k] > 0),
      free = a.hero || a.fight ? [] : [...this.c.heroes.values()].filter((x) => this.k.ask({ do: 'hero', hero: x.id, army: a.id }).ok);
    this.head(a.name, some(count(a.units), 'soldier'));
    this.put(this.body, 'mk', JSON.stringify([a.units, S, a.hero, free.map((x) => x.id), refit_act(this.c, a)]), () => [
      h(
        'div.anew',
        {},
        h(
          'div.amenrow',
          {},
          ...kinds.map((k) =>
            h(
              'div.aman',
              {},
              ic(PIC[k] ?? 'men', 24),
              h('b', {}, a.units[k]),
              h('span', {}, a.units[k] === 1 ? one_of(k) : plural(k), a.names?.[k] ? `, the ${a.names[k]}` : ''),
            ),
          ),
        ),
      ),
      h(
        'div.alead',
        {},
        h('span', {}, a.hero ? `${this.c.heroes.get(a.hero)?.name} leads them.` : free.length ? 'Who should lead them?' : 'Nobody leads them.'),
        h(
          'div.row',
          {},
          a.hero ? this.face(a.hero, 52) : null,
          ...free.map((x) => {
            const b = btn('', 'none', { cls: 'ahero', tip: `${x.skill}. ${x.help}`, n: 'lead-' + x.id }, () => {
              this.k.act({ do: 'hero', hero: x.id, army: a.id });
              this.draw();
            });
            b.append(this.face(x.id, 46), h('span', {}, x.name));
            return b;
          }),
        ),
        this.refit(a),
        btn('Go to them', 'parch', { ic: 'flag', icSize: 20, cls: 'abig', n: 'army-look' }, () => {
          this.hud.shut();
          this.k.pick(a.id, true);
        }),
      ),
    ]);
    this.say(`${S.word}. ${S.text.replace(', 0 tiles of road', '')}`, !S.ok);
  }

  // ----- plan an attack -----
  plan_go(to) {
    const op = to && this.running(to);
    if (op) return this.go('op', { op_id: op.id, from_list: 1 }); // the one that runs, never a new plan
    if (to && page_of('plan')) return this.ui.page('plan', { to }); // with no place named: the list to choose from
    this.go('plan', { to: to || '', from_list: to ? 1 : 0, way: '' });
  }
  ask(q, way) {
    const k = q.id + (way || ''),
      o = this.plans.get(k);
    if (o && this.c.t - o.t < 6 && o.t <= this.c.t) return o.plan;
    const r = this.c.preview({ do: 'op_plan', to: q.id, ...(way && { way }) }),
      plan = r.plan || null;
    this.plans.set(k, { t: this.c.t, plan, why: r.why });
    return plan;
  }
  // The full forecast of an attack: the question the page of the plan asks, so both always say the same. A few milliseconds of each picture, one attack after the other
  work_out(q, P) {
    if (P.way !== 'storm' || !P.go.length || ['raid', 'relief', 'fort', 'landing'].includes(P.kind)) return P.odds;
    const key = [q.id, JSON.stringify([P.units, P.engines, P.hero, P.go.map((g) => g.key)])].join();
    let L = this.looks.get(q.id);
    // a few recruits more ask the question anew: until it is answered the last answer stands, if about as many go with the same machines and leader
    if (L?.key !== key) this.looks.set(q.id, (L = { key, P, q, last: L?.full || L?.last }));
    this.beat ||= requestAnimationFrame(() => this.turn());
    const r = L.s?.state(),
      men = count(P.units),
      with_ = JSON.stringify([P.engines, P.hero]),
      O = r && this.odds_of(r, P.odds.down);
    if (O?.done) L.full = { O, men, with_ };
    else if (L.last?.with_ === with_ && Math.abs(L.last.men - men) <= men * 0.1) return L.last.O;
    return O?.done ? O : { ...P.odds, busy: true }; // the quick guess stands still until the fights have the answer
  }
  // down: so much lower it may be when more of theirs come in time
  odds_of(r, down = 0) {
    return { mid: r.win, down, lo: Math.max(0.01, r.lo - down), hi: r.hi, loss: r.losses, ends: r.ends, done: !!(r.done || r.settled), busy: !r.done && !r.settled };
  }
  turn() {
    this.beat = 0;
    if (!this.box.isConnected || this.sheet !== 'plan') return;
    const open = (L) => !(L.s ? L.s.done || L.s.state().settled : L.none),
      L = this.to ? this.looks.get(this.to) : [...this.looks.values()].find(open);
    if (!L || !open(L)) return;
    if (!L.s) {
      const x = storm_question(this.c, L.P);
      L.s = x && odds_ask(this.c, x, () => performance.now());
      L.none = !L.s;
    } else L.s.step(8);
    const r = L.s?.state(),
      now = r && [r.done || r.settled, ...[r.lo, r.hi, r.win].map((v) => Math.round(v * 10))].join();
    if (now !== L.now) {
      L.now = now;
      this.draw();
    }
    this.beat ||= requestAnimationFrame(() => this.turn());
  }
  // one plan in a turn: each takes some milliseconds
  think(L) {
    if (this.busy) return;
    const q = L.find((x) => {
      const o = this.plans.get(x.id);
      return !o || this.c.t - o.t > 20;
    });
    if (!q) return;
    this.busy = setTimeout(() => {
      this.busy = 0;
      if (!this.box.isConnected || this.sheet !== 'plan') return;
      this.ask(q);
      this.draw();
    }, 30);
  }
  running(id) {
    return op_at(this.c, id);
  }
  plan() {
    if (this.to) return this.target(this.c.places.get(this.to));
    const c = this.c,
      near = targets_near(c),
      ops = (c.ops || []).filter((o) => o.by === 'you' && !o.result),
      L = near
        .filter((q) => !this.running(q.id) && this.plans.get(q.id)?.plan)
        .map((q) => ({ q, P: this.plans.get(q.id).plan }))
        .sort((a, b) => score(b.P, b.q) - score(a.P, a.q))
        .slice(0, SHOWN)
        .map((x) => ({ ...x, O: this.work_out(x.q, x.P) }));
    for (const id of this.looks.keys()) if (!L.some((x) => x.q.id === id)) this.looks.delete(id); // no longer in the list: nobody waits for its answer
    this.think(near);
    this.head('Plan an attack', !L.length ? '' : L.some(({ O }) => (O.done ? O.mid : O.hi) >= 0.45) ? 'Your best odds are on top' : 'All of them too strong for you now. Raise more soldiers first');
    this.put(
      this.body,
      'mk',
      JSON.stringify([
        ops.map((o) => [o.id, op_line(c, o)]),
        L.map(({ q, P, O }) => [q.id, chance(O), !!O.done, tone(O), Math.round(P.time.total / 60), P.foe, P.war.starts]),
      ]),
      () => [
        h(
          'div.arows.wide',
          {},
          ...ops.map((o) => {
            const b = btn('', 'none', { cls: 'arow', n: 'op-' + o.id }, () => this.plan_go(o.to));
            b.append(
              h('span.aface', {}, ic('flag', 26)),
              h('b.aname', {}, c.places.get(o.to).name),
              h('span.grow', {}, op_line(c, o)),
              op_view(c, o).wait ? h('span.astate.warn', {}, 'Waits') : h('span.astate.good', {}, 'Under way'),
            );
            return b;
          }),
          ...L.map(({ q, P, O }) => {
            const look = KINGDOMS[q.owner]?.look,
              b = btn('', 'none', { cls: 'arow', n: 'target-' + q.id }, () => this.plan_go(q.id));
            b.append(
              h('span.aface', {}, look ? h('span.ico', { html: crest(look, 30) }) : ic(q.kind === 'village' ? 'house' : 'keep', 26)),
              h('b.aname', {}, q.name),
              h('span.grow', {}, `${q.owner ? cap(c.who(q.owner)) : `Free ${q.kind}`}, ${heads(P.seen.men)}, there in ${there_in(P.time)}`),
              h('span.astate.' + tone(O), { 'data-n': 'chance-' + q.id, 'data-tip': O.busy ? 'Your captains still work it out' : undefined }, `${['starve', 'close'].includes(P.way) ? 'Surround it: ' : ''}${O.done ? `Chance ${chance(O)}` : `Rough guess ${chance(O)}`}`),
            );
            return b;
          }),
          ops.length || L.length
            ? null
            : h('div.anone', {}, near.length ? 'Your captains look at the map...' : 'You know no place to attack yet. Send somebody to look around.'),
        ),
      ],
    );
    this.say('Or click any castle or village on the land, then press Plan an attack.');
  }
  target(q) {
    const c = this.c;
    if (!q) return this.go('plan', { to: '' });
    const op = this.running(q.id);
    if (op) return this.go('op', { op_id: op.id, from_list: this.from_list });
    const P = this.ask(q, this.way);
    if (!P) return this.nobody(dot(this.plans.get(q.id + (this.way || ''))?.why || 'That cannot be planned.'), q.name);
    this.head(`Attack ${q.name}`, q.owner ? cap(c.who(q.owner)) : `Free ${q.kind}`);
    const O = this.work_out(q, P),
      loss = O.loss || P.loss;
    const go = (start) => () => {
      const r = this.k.act({ do: 'op_go', to: q.id, way: P.way, start });
      if (r.ok) this.ui.game.sound.play('horn_near', 0.4);
      this.plans.clear();
      this.mk = '';
      this.draw();
    };
    const cmd = { do: 'op_go', to: q.id, way: P.way },
      now = this.k.ask({ ...cmd, start: 'now' }),
      fixes = P.needs.map((n) => n.fix?.cmd && this.k.ask(n.fix.cmd));
    this.put(
      this.body,
      'mk',
      JSON.stringify([
        P.way,
        [chance(O), tone(O), !!O.done, O.busy],
        loss,
        P.wait,
        P.takes?.text,
        P.risks,
        P.needs.map((n) => [n.key, n.ok, n.have, n.need, n.fix?.text]),
        P.ways.map((w) => w.ok),
        now.ok,
        now.why,
        fixes.map((f) => f?.ok),
      ]),
      () => [
        h(
          'div.achance',
          {},
          h('b.' + tone(O), { 'data-n': 'op-chance' }, cap(chance(O))),
          h('span', {}, O.busy ? 'to win: a rough guess. Your captains still work it out' : O.done ? 'chance to win' : 'to win: a rough guess'),
          h(
            'span.afor',
            {},
            P.go.length
              ? `${some(
                  P.go.reduce((n, g) => n + g.men, 0),
                  'man',
                  'men',
                )} against ${heads(P.seen.men)}${P.seen.folk ? `, ${P.seen.folk < P.seen.men ? P.seen.folk : 'all'} of them townspeople` : ''}.`
              : 'Nobody can go.',
            P.go.length && P.seen.lvl > 1 && P.seen.inside > 1 ? ` In strength ${Math.round((P.pw / P.seen.inside) * 10) / 10} to 1.` : '', // heads say little when some of them have howitzers
            ` ${say_loss({ ends: O.ends, losses: loss }, P.go.reduce((n, g) => n + g.men, 0))}`,
          ),
        ),
        h(
          'div.aneeds',
          {},
          P.ways.length > 1
            ? h(
                'div.dseg',
                {},
                ...P.ways.map((w) =>
                  btn(w.text, 'none', { cls: 'seg' + (w.way === P.way ? ' on' : ''), n: 'way-' + w.way }, () => {
                    this.way = w.way;
                    this.draw();
                  }),
                ),
              )
            : null,
          ...P.needs.slice(0, 4).map((n, i) =>
            h(
              'div.aneed' + (n.ok ? '.ok' : n.soft ? '.soft' : '.bad'),
              {},
              h('i', {}, n.ok ? '\u2713' : n.soft ? '?' : '\u2717'),
              h('span.grow', {}, n.text, !n.ok && !n.soft ? `: ${n.have} of ${n.need}` : ''),
              n.ok || !n.fix
                ? null
                : fixes[i]?.ok
                  ? btn(n.fix.text, 'parch', { cls: 'sm', n: 'fix-' + n.key }, () => {
                      this.k.act(n.fix.cmd);
                      this.plans.clear();
                      this.draw();
                    })
                  : h('span.afix', {}, dot(fixes[i]?.why || n.fix.text)),
            ),
          ),
        ),
        h(
          'div.ago',
          {},
          P.ok
            ? btn('Go', 'brass', { ic: 'siege', icSize: 22, cls: 'abig', n: 'op-go' }, go('now'))
            : btn('Go with what we have', now.ok ? 'red' : 'parch', { cls: 'abig', off: !now.ok, n: 'op-now' }, go('now')),
          h('span.afor', {}, P.ok ? `They are there in ${there_in(P.time)}.` : now.ok ? '' : now.why),
          P.takes?.text ? h('span.afor' + (P.takes.short ? '.warn' : ''), { 'data-n': 'op-takes' }, P.takes.text) : null,
        ),
      ],
    );
    const R = P.risks.map((x) => dot(x.text)).join(' ');
    this.say(P.wait ? [P.wait, R].join(' ') : R || 'Your captains see no problem with this.', !!(P.wait || R));
  }
  op() {
    const op = this.c.ops?.find((o) => o.id === this.op_id),
      q = op && this.c.places.get(op.to);
    if (!op) return this.go('main');
    const F = op.result?.fresh;
    if (F && !F.work) return this.called_off(q, op, F);
    if (op.result) return this.nobody(op.result.won ? `${q.name}: it is done.` : `The attack on ${q.name} is over. ${op_view(this.c, op).text}.`, q.name);
    this.under_way(q, op);
  }
  // those who were raised for it are still soldiers: keep them, or not
  called_off(q, op, F) {
    const act = (what) => () => {
      this.k.act({ do: 'op', id: op.id, what });
      this.mk = '';
      this.draw();
    };
    this.head(`Attack: ${q.name}`, 'Called off');
    this.put(this.body, 'mk', JSON.stringify([op.id, F]), () => [
      h('div.anew', {}, h('b.aline', { 'data-n': 'op-fresh' }, `The attack is off. ${n_many(F.n, 'new soldier')} ${F.n === 1 ? 'was' : 'were'} raised for it.`)),
      h(
        'div.ado',
        {},
        btn(`Keep them: ${F.day} gold a day`, 'parch', { ic: 'swords', icSize: 20, cls: 'abig', n: 'op-keep' }, act('keep')),
        btn(F.gold ? `Back to work: +${F.gold} gold` : 'Back to work', 'brass', { ic: 'house', icSize: 20, cls: 'abig', n: 'op-work' }, act('work')),
      ),
    ]);
    this.say('Soldiers do no other work, and they are paid each day.');
  }
  // what it does, what it waits for and how long, and what can be done about it
  under_way(q, op) {
    const V = op_view(this.c, op),
      act = (cmd) => () => {
        const r = this.k.act(cmd);
        if (r.ok && cmd.what !== 'stop') this.ui.game.sound.play('horn_near', 0.4);
        this.plans.clear();
        this.mk = '';
        this.draw();
      };
    const ch = q.siege && op.way === 'starve' && op.kind === 'siege' ? storm_chance(this.c, op) : null;
    const sea = op.way === 'starve' && op.kind === 'siege' ? harbor_step(this.k, q, () => ((this.mk = ''), this.draw())) : null;
    this.head(V.title, some(V.men, 'man', 'men'));
    this.put(this.body, 'mk', JSON.stringify([op.id, op_line(this.c, op), Math.round(V.bar * 50), op.hold, V.wait?.can, V.wait?.more, V.men, op.way, ch?.text, sea?.textContent]), () => [
      h(
        'div.anew',
        {},
        h('b.aline', { 'data-n': 'op-line' }, op_line(this.c, op)),
        h('span.fbar.abar', {}, h('i', { style: `width:${Math.round(V.bar * 100)}%` })),
        h('div.asteps', {}, ...V.stages.filter((s) => s.id !== 'choose' && (s.id !== 'make' || op.engines.ladder || op.engines.ram || op.engines.thrower)).map((s) => h('span' + (s.state === 'now' ? '.on' : s.state === 'done' ? '.done' : ''), {}, STEP[s.id] || s.id))),
        op.armies.length && op.kind !== 'raid' && op.kind !== 'fort' ? btn('Change the plan', 'parch', { cls: 'sm', n: 'op-replan', tip: 'Who stands where, and how they fight' }, () => this.ui.go('plan:op' + op.id)) : null,
        V.wait && !V.wait.can && V.wait.why ? h('div.afix', {}, dot(V.wait.why)) : null,
        sea ? h('span.afor.warn', { style: 'text-align:left;max-width:none' }, 'Ships bring them bread. Close the harbor, or hunger opens no gate.') : null,
        sea,
      ),
      h(
        'div.ado',
        {},
        btn('Show me', 'parch', { ic: 'flag', icSize: 20, cls: 'abig', n: 'op-look' }, () => {
          const a = op.armies.map((id) => this.c.armies.get(id)).find(Boolean);
          this.hud.shut();
          a ? this.k.pick(a.id, true) : this.k.fly(q.p, 46);
        }),
        V.wait?.more
          ? btn(`Get ${V.wait.more.n} more: ${V.wait.more.gold} gold`, 'parch', { ic: 'men', icSize: 20, cls: 'abig', n: 'op-more', tip: `${n_many(V.wait.more.n, 'worker')} of ${this.c.places.get(V.wait.more.place).name} become soldiers` }, act({ do: 'op', id: op.id, what: 'more' }))
          : null,
        V.wait && V.wait.key !== 'hold'
          ? btn(`Go now with what we have${go_odds(this.c, op) ? `: ${go_odds(this.c, op).say}` : ''}`, 'brass', { ic: 'swords', icSize: 20, cls: 'abig', off: !V.wait.can, tip: V.wait.why || undefined, n: 'op-go-now' }, act({ do: 'op', id: op.id, what: 'now' }))
          : null,
        V.wait?.key === 'wood' && op.kind === 'siege'
          ? btn('Surround it instead', 'parch', { ic: 'siege', icSize: 20, cls: 'abig', n: 'op-starve', tip: 'It needs no ladders. They wait until hunger opens the gate' }, act({ do: 'op', id: op.id, what: 'way', x: 'starve' }))
          : null,
        q.siege && op.way === 'starve' && op.kind === 'siege'
          ? btn(`Storm it now${ch ? `: ${ch.text}` : ''}`, 'parch', { ic: 'siege', icSize: 20, cls: 'abig', n: 'op-storm', tip: 'They keep the ring closed until you say this' }, act({ do: 'op', id: op.id, what: 'way', x: 'storm', sure: !!ch }))
          : null,
        ...[op.hold ? ['go', 'Go on'] : ['hold', 'Wait in camp'], ['stop', 'Call it off']].map(([what, t]) => {
          const cmd = { do: 'op', id: op.id, what },
            r = this.k.ask(cmd);
          return btn(t, 'parch', { cls: 'abig', off: !r.ok, tip: r.ok ? undefined : r.why, n: 'op-' + what }, act(cmd));
        }),
      ),
    ]);
    this.say(this.k.g.paused ? 'The clock stands still. Press space and they go on.' : V.wait?.key === 'grown' ? 'They have grown since you said Go. Nobody is raised without your word.' : V.wait?.key === 'wood' ? 'They wait four minutes at most. Then they use what they have, or come home.' : V.wait?.can && V.wait.key !== 'hold' ? 'They go on by themselves when it is there.' : '');
  }
  nobody(t, title = 'Army') {
    this.head(title);
    this.put(this.body, 'mk', t, () => [h('div.anone', {}, t)]);
    this.say('');
  }
  close() {
    clearTimeout(this.busy);
    this.wrap.classList.remove('dwide');
  }
}
add_page('army', {
  title: 'Army',
  badge: (c) => waiting(c).filter((id) => !seen.get(c)?.has(id)).length,
  make: (ui, box, x) => new ArmyDrawer(ui, box, x),
});

const CSS = `
.atop { display:flex; align-items:center; gap:9px; height:32px; position:relative; } .atitle { font:400 22px/1 Luminari,Palatino,serif; color:var(--gold); } .ain { font:italic 16px/1 Palatino,serif; color:var(--cream2); } .dwhere.warn { color:#ffd3bd; } .acity { position:relative; } .acities { position:absolute; left:0; bottom:38px; width:280px; max-height:300px; overflow:auto; padding:8px; z-index:4; display:flex; flex-direction:column; gap:3px; }
.amain { display:flex; gap:16px; min-height:118px; align-items:stretch; } .arows { flex:1; min-width:0; max-height:178px; overflow-y:auto; display:flex; flex-direction:column; gap:4px; scrollbar-width:thin; scrollbar-color:#a9742c transparent; } .arows.wide { max-height:222px; }
.k.none.arow { flex:none; width:100%; min-height:40px; padding:2px 12px 2px 5px; gap:10px; border-radius:7px; text-align:left; font:400 16px/1.15 Palatino,serif; color:var(--cream); background:rgba(20,9,2,.34); box-shadow:inset 0 0 0 1px rgba(233,189,104,.22); } .arow:hover, .arow.on { background:rgba(255,214,140,.17); } .aface { width:36px; height:36px; display:grid; place-items:center; flex:none; overflow:hidden; } .aname { min-width:118px; font:400 18px/1 Luminari,Palatino,serif; color:var(--gold); max-width:230px; text-wrap:balance; } .amen { min-width:26px; font-weight:700; } .arow .grow { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--cream2); }
.astate { font-weight:700; white-space:nowrap; } .astate.good { color:#bcd98a; } .astate.warn { color:#ffd27c; } .astate.bad { color:#ffab92; } .afront { background:rgba(255,214,140,.1); }
.anone { flex:1; display:grid; align-content:center; justify-items:center; text-align:center; padding:0 40px; font:400 17px/1.3 Palatino,serif; color:var(--cream); } .anone b { font:400 22px/1.3 Luminari,Palatino,serif; color:var(--gold); }
.ado { flex:none; width:216px; display:flex; flex-direction:column; gap:7px; justify-content:flex-start; } .k.abig { justify-content:flex-start; gap:10px; min-height:38px; font-size:17px; white-space:normal; text-align:left; } .alow { gap:6px 10px; } .alow.two { height:40px; flex-wrap:nowrap; } .alow.two > .grow { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; } .alow.two > .k { flex:none; }
.k.none.atick { padding:3px 8px 4px 5px; border-radius:6px; font:400 16px/1.1 Palatino,serif; color:var(--cream2); } .atick::before { content:""; width:16px; height:16px; border-radius:4px; box-sizing:border-box; border:1.5px solid #e9bd68; display:grid; place-items:center; font:700 14px/1 Palatino,serif; color:#2a1505; } .atick.on::before { content:"\\2713"; background:linear-gradient(#f0cd85,#cf9c49); } .atick:hover { background:rgba(255,214,140,.16); } .atick.on { color:var(--cream); }
.amain:has(.asoon) { flex-direction:column; gap:8px; } .asoon { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; } .asoonk { display:flex; align-items:center; gap:8px; min-width:0; padding:4px 7px; border-radius:7px; color:var(--ink); background:linear-gradient(#c3b593,#a89370); box-shadow:inset 0 0 0 1px rgba(255,246,214,.4),0 0 0 1.5px #5d3b12; } .asoonk .dpic { opacity:.55; filter:saturate(.3); flex:none; } .asoonk .grow { display:flex; flex-direction:column; gap:2px; min-width:0; font:400 14px/1.12 Palatino,serif; } .asoonk b { font:700 16px/1.05 Palatino,serif; } .asoonk .k.sm { flex:none; }
.akinds { flex:1; grid-template-columns:repeat(6,1fr); } .akind { display:flex; flex-direction:column; align-items:center; gap:3px; padding:4px 5px 7px; border-radius:7px; color:var(--ink); text-align:center; background:linear-gradient(#f1dfb6,#d8ba85); box-shadow:inset 0 0 0 1px rgba(255,246,214,.7),0 0 0 1.5px #5d3b12; } .akind.shut { background:linear-gradient(#cdbb95,#b39c70); } .akind.shut .dpic { opacity:.5; filter:saturate(.3); } .akind b { font:700 16px/1.05 Palatino,serif; } .ahave { font:400 14px/1 Palatino,serif; color:var(--ink2); } .afor { font:400 14px/1.12 Palatino,serif; } .akind .afor, .akind .doff { min-height:32px; display:grid; place-items:center; } .away { display:flex; flex-direction:column; gap:3px; } .away .k.sm { min-height:28px; padding:1px 7px 3px; font-size:14px; white-space:normal; line-height:1.1; } .aplus { display:flex; gap:4px; margin-top:auto; padding-top:3px; } .aplus .k.sm { min-height:28px; min-width:36px; padding:1px 6px 3px; font-size:15px; justify-content:center; }
.k.none.alink { padding:2px 6px; font:italic 600 16px/1.1 Palatino,serif; color:var(--gold); border-bottom:1px solid rgba(247,226,174,.5); } .alink:hover { color:#fff; }
.anew { flex:1; min-width:0; display:flex; flex-direction:column; gap:10px; align-items:flex-start; } .amenrow { display:flex; flex-wrap:wrap; gap:7px; max-height:min(204px,28vh); overflow-y:auto; align-self:stretch; scrollbar-width:thin; scrollbar-color:#a9742c transparent; } .aman { display:flex; align-items:center; gap:7px; padding:4px 10px; border-radius:7px; font:400 16px/1.1 Palatino,serif; color:var(--cream); background:rgba(20,9,2,.36); box-shadow:inset 0 0 0 1px rgba(233,189,104,.25); } .aman b { font-size:18px; color:var(--gold); } .aman.none > :not(.aplus) { opacity:.62; } .aman .aplus { margin:0; padding:0; }
.alead { flex:none; width:250px; display:flex; flex-direction:column; gap:7px; font:400 16px/1.2 Palatino,serif; color:var(--cream); } .alead .abig { margin-top:auto; } .alead .afor { color:var(--cream2); font-size:15px; } .k.none.ahero { flex-direction:column; gap:2px; padding:3px 5px; border-radius:7px; font:400 15px/1.1 Palatino,serif; } .ahero:hover { background:rgba(255,214,140,.16); } .ahero.on { background:rgba(255,214,140,.26); box-shadow:0 0 0 2px #ffdc86; }
.achance { flex:none; width:190px; display:flex; flex-direction:column; gap:3px; justify-content:center; text-align:center; font:400 16px/1.15 Palatino,serif; color:var(--cream); } .achance b { font:400 38px/1 Luminari,Palatino,serif; } .achance b.good { color:#bcd98a; } .achance b.warn { color:#ffd27c; } .achance b.bad { color:#ffab92; } .achance .afor { font-size:15px; color:var(--cream2); margin-top:4px; }
.aneeds { flex:1; min-width:0; display:flex; flex-direction:column; gap:5px; } .aneeds .dseg { align-self:flex-start; margin-bottom:2px; } .aneed { display:flex; align-items:center; gap:8px; min-height:30px; font:400 16px/1.15 Palatino,serif; color:var(--cream); } .aneed i { width:18px; text-align:center; font:700 18px/1 Palatino,serif; color:#bcd98a; } .aneed.bad i { color:#ffab92; } .aneed.soft i { color:#ffd27c; } .afix { font-size:15px; color:var(--cream2); text-align:right; max-width:210px; }
.ago { flex:none; width:176px; display:flex; flex-direction:column; justify-content:center; gap:8px; } .ago .afor { font-size:15px; color:var(--cream2); } .aline { font:400 21px/1.2 Luminari,Palatino,serif; color:var(--gold); } .abar { width:100%; height:9px; } .asteps { display:flex; flex-wrap:wrap; gap:4px 12px; font:400 15px/1.1 Palatino,serif; color:var(--cream2); } .asteps .done { opacity:.6; } .asteps .on { color:var(--gold); font-weight:700; }
`;
let on = false;
function style() {
  if (on) return;
  on = true;
  document.head.append(h('style', {}, CSS));
}
