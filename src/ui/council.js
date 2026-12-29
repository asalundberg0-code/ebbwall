// The council window: who runs what for you, the standing orders, what they did, and after the victory how far you have come.
// All of it stands in src/sim/council.js, endless.js and difficulty.js; this file draws it and gives the orders.
import { n_many } from '../sim/leaf.js';
import { h, btn, ic, rule, fill } from './dom.js';
import { GOODS, SEASONS } from '../app/campaign_game.js';
import { cap } from './opt.js';
import { ownerCol } from './city.js';
import {
  OFFICES,
  offices,
  LIMITS,
  KEEPS,
  MANNERS,
  ORDERS,
  UNITS,
  NUMBERS,
  office_of,
  title,
  seats,
  on_table,
  thrift_words,
  did_words,
  sentence,
  word_for,
  kept,
  price,
  seated,
} from '../sim/council.js';
import { GOALS, GOAL_KINDS, goal_name, own_orders, hold_text, status, has_goals } from '../sim/council_goals.js';
import { plural } from '../sim/city.js';
import { problems } from '../sim/problems.js';
import { LEVELS, LEVEL_IDS, tells, back_words } from '../sim/difficulty.js';
import { reign, coming } from '../sim/endless.js';
import { seat, seat_id } from '../sim/seat.js';

const CSS = `
.cpage { width:min(1190px,calc(100vw - 72px)); min-height:min(640px,calc(100vh - 90px)); } .cpage .ctop { align-self:stretch; gap:10px; } .cpage .ctop h1 { text-align:left; margin:0; font-size:32px; white-space:nowrap; } .cpage .cbody { align-self:stretch; flex:1; display:flex; flex-direction:column; gap:11px; }
.offs { display:grid; grid-template-columns:repeat(4,1fr); gap:11px; } .off { padding:13px 15px 14px; display:flex; flex-direction:column; gap:7px; font-size:15.5px; line-height:1.22; } .off h3 { margin:0; } .off .who { display:flex; gap:11px; align-items:center; min-height:94px; } .off .who > div { min-width:0; } .off .who b { font-size:18px; }
.off .says { display:grid; grid-template-columns:1fr 1fr; gap:5px; } .off .says .k { font-size:14.5px; min-height:38px; padding:3px 5px 4px; line-height:1.08; white-space:normal; } .off .lims { display:flex; gap:4px; } .off .lims .k { flex:1; font-size:14px; min-height:29px; padding:2px 4px 3px; white-space:nowrap; } .off .need { color:#7a1a10; font-size:14.5px; line-height:1.15; } .off .foot1 { margin-top:auto; display:flex; gap:5px; } .off .foot1 .k { flex:1; }
.govs .row .k { min-height:30px; align-self:center; } .goals2 { display:grid; grid-template-columns:1.55fr 1fr; gap:12px; flex:1; } .goals2 > .sheet { padding:13px 16px 14px; display:flex; flex-direction:column; min-width:0; }
.cgoal { display:grid; grid-template-columns:34px 1fr auto; gap:2px 10px; align-items:start; padding:6px 0 7px; border-bottom:1px solid rgba(110,70,30,.3); line-height:1.18; } .cgoal:last-child { border-bottom:0; } .cgoal .gnum { width:32px; height:32px; border-radius:50%; display:grid; place-items:center; background:#7c4f1c; color:#fbeecb; font:700 18px/1 Palatino,serif; } .cgoal .gnum.low1 { background:#b9a37a; color:#3a200c; }
.cgoal h3 { margin:0; line-height:1.15; padding-top:4px; } .cgoal .k { min-width:30px; min-height:28px; padding:2px 6px; } .cgoal .up .ico, .cgoal .down .ico { display:inline-block; transform:rotate(90deg); } .cgoal .down .ico { transform:rotate(-90deg); }
.doing { font-size:15px; line-height:1.2; padding-top:3px; } .doing .bad { color:#7a1a10; } .doing .eta { color:var(--ink2); white-space:nowrap; } .gadd { display:flex; flex-direction:column; gap:5px; margin-top:7px; } .gadd .k { justify-content:flex-start; text-align:left; font-weight:400; min-height:40px; padding:3px 10px 4px; font-size:14.5px; line-height:1.12; white-space:normal; } .gadd .k b, .gadd .k small { display:block; } .gadd .k small { font-size:14px; opacity:.85; }
.holds { padding:10px 15px 12px; } .holds .hl { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:4px 18px; margin-top:4px; } .hold1 { display:flex; gap:8px; align-items:center; font-size:15px; line-height:1.15; } .hold1 > span { flex:1; min-width:0; } .hold1 .k { font-size:14px; min-height:28px; padding:2px 9px 3px; white-space:nowrap; }
.off .now1 { display:flex; flex-direction:column; gap:1px; min-height:58px; } .off .empty { flex:1; display:flex; flex-direction:column; justify-content:center; align-items:center; gap:10px; text-align:center; min-height:250px; } .pipsk { letter-spacing:1px; color:#8a5a10; } .small1 { font-size:14.5px; line-height:1.18; color:var(--ink2); }
.govs { padding:11px 15px 13px; } .govs .gl { display:grid; grid-template-columns:repeat(auto-fill,minmax(178px,1fr)); gap:6px 8px; margin-top:7px; } .govs .k { justify-content:flex-start; text-align:left; font-weight:400; min-height:44px; padding:3px 8px 4px; font-size:14.5px; line-height:1.1; gap:8px; } .govs .k .t1 { min-width:0; white-space:nowrap; overflow:hidden; } .govs .k small { display:block; font-size:14px; opacity:.85; }
.own1 { padding:10px 15px 12px; display:flex; gap:7px 8px; align-items:center; flex-wrap:wrap; font-size:15.5px; } .own1 .k { font-size:14.5px; }
.cands { display:grid; grid-template-columns:repeat(3,1fr); gap:13px; } .cand { padding:17px 18px 18px; display:flex; flex-direction:column; align-items:center; gap:7px; text-align:center; font-size:16px; line-height:1.22; } .cand .k { margin-top:auto; } .cand h2 { margin:0; font-size:23px; }
.ords { display:grid; grid-template-columns:1.12fr 1fr; gap:12px; flex:1; } .olist { padding:14px 16px 15px; display:flex; flex-direction:column; gap:3px; } .orow { display:grid; grid-template-columns:22px 1fr auto; gap:9px; align-items:center; border-bottom:1px solid rgba(110,70,30,.3); padding:3px 0 4px; line-height:1.14; font-size:15.5px; } .orow.pause { opacity:.6; } .orow small { display:block; font-size:14px; color:var(--ink2); } .orow small.bad { color:#7a1a10; } .orow .k { min-height:28px; min-width:30px; padding:2px 6px; }
.dot1 { width:15px; height:15px; border-radius:50%; border:1.5px solid rgba(58,32,12,.7); background:#b5402c; margin:auto; } .dot1.ok { background:#5f7d35; } .dot1.off { background:#b9a37a; }
.obuild { padding:14px 16px 15px; display:flex; flex-direction:column; gap:8px; } .kinds { display:grid; grid-template-columns:1fr 1fr; gap:5px; } .kinds .k { justify-content:flex-start; text-align:left; font-size:14.5px; font-weight:400; min-height:34px; line-height:1.08; white-space:normal; padding:3px 9px 4px; } .wrow { display:flex; flex-wrap:wrap; gap:4px; align-items:center; } .wrow .k { font-size:14.5px; min-height:29px; padding:2px 8px 3px; } .says1 { font:600 19px/1.25 Palatino,serif; padding:7px 0 2px; }
.did { display:grid; grid-template-columns:1fr 1.15fr; gap:12px; flex:1; } .did .sheet { padding:14px 17px 15px; } .rep1 { display:grid; grid-template-columns:50px 1fr; gap:3px 11px; align-items:start; margin-top:8px; font-size:15.5px; line-height:1.2; } .lrow { display:grid; grid-template-columns:62px 82px 1fr auto; gap:8px; font-size:15px; line-height:1.18; padding:3px 0 4px; border-bottom:1px solid rgba(110,70,30,.28); } .lrow > :first-child { color:var(--ink2); } .lrow > :last-child { text-align:right; color:var(--ink2); white-space:nowrap; }
.far1 { display:grid; grid-template-columns:1fr 1.1fr; gap:12px; flex:1; } .far1 .sheet { padding:16px 19px 17px; } .far1 .sc { font:700 44px/1 Palatino,serif; } .ptab { display:grid; grid-template-columns:1fr auto 64px; gap:3px 12px; font-size:16px; margin-top:8px; } .ptab > * { border-bottom:1px solid rgba(110,70,30,.28); padding:2px 0 3px; } .ptab > :not(:nth-child(3n+1)) { text-align:right; }
.levels { display:grid; grid-template-columns:repeat(4,1fr); gap:11px; } .level { padding:15px 16px 16px; display:flex; flex-direction:column; gap:7px; font-size:15.5px; line-height:1.2; } .level.on { box-shadow:0 0 0 3px #d9a441; } .level .tl { display:grid; grid-template-columns:auto auto; gap:1px 8px; font-size:14px; line-height:1.18; } .level .tl b { text-align:right; } .level .k { margin-top:auto; }
.lvrow { display:flex; gap:6px; align-items:center; } .lvsay { font-size:14.5px; color:var(--ink2); }
@media (max-width:1500px) { .bar.land { gap:3px; padding-left:8px; padding-right:8px; } .bar.land .k.tab { min-width:0; width:57px; padding-left:0; padding-right:0; } .bar.land .k.un { width:35px; } }
@media (max-height:840px) { .off { padding:10px 13px 11px; gap:5px; } .off .who { min-height:78px; } .cpage { padding:14px 18px 15px !important; gap:9px !important; } .govs { padding:9px 14px 10px; } .own1 { padding:8px 14px 9px; } .off .empty { min-height:205px; } .olist .orow { padding:2px 0; } }
`;
// one more button in the bar: a little narrower on small screens, so that the corners stay free
export const barRoom = () => style();
let styled = false;
const style = () => {
  if (!styled) {
    styled = true;
    document.head.append(h('style', {}, CSS));
  }
};
const TABS = [
  ['goals', 'Goals'],
  ['people', 'Who runs what'],
  ['orders', 'Standing orders'],
  ['did', 'What they did'],
  ['far', 'How far you came'],
];
const pips = (n) => h('span.pipsk', { 'data-tip': `Skill ${n} of 10` }, '\u25cf'.repeat(Math.round(n / 2)) + '\u25cb'.repeat(5 - Math.round(n / 2)));
const KIND_WORDS = {
  keep: 'Keep soldiers in a place',
  send: 'Send new soldiers to a place',
  take: 'Take a place',
  walls: 'Always man walls and gates',
  ride: 'Ride out against robbers',
  mend: 'Rebuild what burns or breaks',
  food: 'Keep food for some days',
  buy: 'Buy when it runs low',
  sell: 'Sell what is too much',
};
const FIRST = { keep: { n: 20, unit: 'archer' }, food: { n: 10 }, buy: { n: 50, good: 'iron' }, sell: { n: 300, good: 'stone' } };
const PER = 15,
  PLACES = 14,
  HOLDS = 4,
  KIND1 = { castle: 'A castle', village: 'A village', ruin: 'A ruin', site: 'A rich site', home: 'A city' };
// what somebody does now, what stops him, and when it is done
const when = (t) => {
  if (t === null || t === undefined) return '';
  const d = t / 240;
  return d < 0.12
    ? 'Almost done.'
    : d < 0.4
      ? 'A few hours left.'
      : d < 0.75
        ? 'Half a day left.'
        : d < 1.5
          ? 'About a day left.'
          : `About ${Math.round(d)} days left.`;
};
const doing = (s, named) =>
  h(
    'div.doing',
    {},
    named ? h('b', {}, `${s.name}: `) : null,
    s.doing ? s.doing + ' ' : '',
    s.blocked ? h('span.bad', {}, s.blocked + ' ') : null,
    s.eta !== null ? h('span.eta', {}, when(s.eta)) : null,
  );

export class CouncilPage {
  constructor(ui, box, tab) {
    style();
    this.ui = ui;
    this.box = box;
    this.k = ui.game.camp;
    this.pics = ui.folk.pics;
    this.tab = tab || 'goals';
    this.pick = '';
    this.taking = false;
    this.hpage = 0;
    this.gov = '';
    this.kind = 'keep';
    this.o = {};
    this.at = 0;
    this.rep = 0;
    this.gpage = 0;
    this.say = '';
    box.classList.add('cpage');
    this.draw();
  }
  get c() {
    return this.k.c;
  }
  act(cmd) {
    const n0 = this.c.news.length,
      r = this.k.act({ do: 'council', ...cmd }, true);
    this.good = r.ok;
    this.say = r.ok ? r.why || '' : r.why;
    this.ui.game.sound.play(r.ok ? 'click' : 'no', 0.5);
    void n0;
    this.draw();
    return r;
  }
  // one step back; false when the window should close
  back() {
    if (this.taking) {
      this.taking = false;
      this.draw();
      return true;
    }
    if (this.pick) {
      this.pick = '';
      this.draw();
      return true;
    }
    if (this.gov) {
      this.gov = '';
      this.draw();
      return true;
    }
    return false;
  }
  go(t) {
    this.tab = t;
    this.taking = false;
    this.pick = '';
    this.gov = '';
    this.say = '';
    this.at = 0;
    this.draw();
  }
  draw() {
    const c = this.c,
      K = c.council,
      free = offices(c).filter((id) => !K?.seat[id]);
    fill(
      this.box,
      h(
        'div.row.ctop',
        {},
        h('h1.grow', {}, this.pick ? `Who will be ${title(c, this.pick)}?` : 'Your council'),
        ...TABS.filter((t) => t[0] !== 'far' || c.endless).map(([id, t]) =>
          btn(t, this.tab === id && !this.pick ? 'brass' : 'oak', { picked: this.tab === id && !this.pick, n: 'ctab-' + id }, () => this.go(id)),
        ),
        btn('', 'oak', { ic: 'cross', icSize: 14, cls: 'sq', tip: 'Close (Esc)', n: 'council-close' }, () => this.ui.closeMenu()),
      ),
      h('div', { style: 'align-self:stretch' }, rule()),
      h('div.cbody', {}, ...(this.pick ? this.choose() : this[this.tab](free))),
      this.say ? h('div.it', { style: `font-size:16px;color:${this.good ? 'var(--cream)' : '#ffb096'}` }, this.say) : null,
    );
  }

  // ----- the goals -----
  goals() {
    const c = this.c,
      K = c.council,
      G = K?.goals || [],
      T = seated(c).length ? status(c) : [],
      many = G.length > 6,
      rest = T.filter((s) => !G.some((g) => g.id === s.goal) && (s.doing || s.blocked));
    const row = (g, i) => {
      const L = T.filter((s) => s.goal === g.id && (s.doing || s.blocked) && (s.blocked || !/^Nothing to do/.test(s.doing))),
        n = many ? 1 : i < 3 ? 3 : 2;
      return h(
        'div.cgoal',
        { 'data-goal': g.kind },
        h('span.gnum' + (i > 2 ? '.low1' : ''), {}, String(i + 1)),
        h(
          'div',
          {},
          h('h3', {}, goal_name(c, g)),
          ...(L.length
            ? L.slice(0, n).map((s) => doing(s, true))
            : [
                h(
                  'div.doing',
                  {},
                  T.length
                    ? ['food', 'army'].includes(g.kind) && problems(c).some((p) => p.topic === (g.kind === 'food' ? 'food' : 'soldiers'))
                      ? 'They look at it next.'
                      : 'Nothing to do for it just now.'
                    : GOALS[g.kind][1],
                ),
              ]),
          L.length > n ? h('div.small1', {}, `And ${L.length - n} more. See Who runs what.`) : null,
        ),
        h(
          'div.row',
          { style: 'gap:4px' },
          btn('', 'parch', { ic: 'left', icSize: 13, cls: 'up', off: !i, tip: 'More important', n: 'goal-up-' + g.id }, () =>
            this.act({ what: 'goal_move', id: g.id, to: i - 1 }),
          ),
          btn('', 'parch', { ic: 'left', icSize: 13, cls: 'down', off: i === G.length - 1, tip: 'Less important', n: 'goal-down-' + g.id }, () =>
            this.act({ what: 'goal_move', id: g.id, to: i + 1 }),
          ),
          btn('', 'parch', { ic: 'cross', icSize: 12, tip: 'Take this goal away', n: 'goal-drop-' + g.id }, () =>
            this.act({ what: 'goal_drop', id: g.id }),
          ),
        ),
      );
    };
    return [
      !seated(c).length
        ? h(
            'div.sheet.own1',
            {},
            h(
              'span.grow',
              {},
              'Choose a council, give it goals in order, and it does the work alone. You can still do anything yourself: they never undo it.',
            ),
            btn('Choose them all for me', 'brass', { cls: 'big', n: 'council-auto' }, () => this.act({ what: 'auto' })),
          )
        : null,
      h(
        'div.goals2',
        {},
        h(
          'div.sheet',
          {},
          h('h3', {}, 'What you want, the most important first'),
          ...(G.length
            ? G.map(row)
            : [
                h(
                  'div',
                  { style: 'font-size:16.5px;line-height:1.35;margin-top:8px' },
                  seated(c).length
                    ? 'No goals. Everybody works at what you told them under Who runs what.'
                    : 'When you have a council, it starts with food, then growth, the army and gold. You can put your own goals here now.',
                ),
              ]),
        ),
        h(
          'div.sheet',
          {},
          ...(this.taking ? this.take_which() : this.add_which(G)),
          rest.length && !this.taking
            ? h(
                'div',
                { style: 'margin-top:auto;padding-top:10px' },
                h('h3', { style: 'margin:0' }, 'Also at work'),
                ...rest.slice(0, 3).map((s) => doing(s, true)),
              )
            : null,
          h(
            'div.row',
            { style: 'margin-top:10px' },
            btn(
              'Your army',
              'parch',
              { cls: 'sm grow', ic: 'army', icSize: 16, n: 'army-page', tip: 'Guards, field armies and the next attacks (;)' },
              () => this.ui.openArmy(),
            ),
          ),
        ),
      ),
    ];
  }
  add_which(G) {
    return [
      h('h3', {}, 'Add a goal'),
      h(
        'div.gadd',
        {},
        ...GOAL_KINDS.filter((k) => k === 'take' || !G.some((g) => g.kind === k))
          .sort((a, b) => (b === 'take') - (a === 'take'))
          .map((k) => {
            const b = btn('', 'parch', { n: 'goal-add-' + k, off: G.length >= 8 }, () => {
              if (k === 'take') {
                this.taking = true;
                this.say = '';
                this.ppage = 0;
                this.draw();
              } else this.act({ what: 'goal_add', kind: k });
            });
            b.append(h('span', {}, h('b', {}, GOALS[k][0] + (k === 'take' ? ' ...' : '')), h('small', {}, GOALS[k][1])));
            return b;
          }),
      ),
      h(
        'div.small1',
        { style: 'margin-top:8px' },
        G.length >= 8
          ? 'Eight goals are enough. Take one away first.'
          : 'What the first goal needs is kept for it. What is left over goes to the next.',
      ),
    ];
  }
  take_which() {
    const c = this.c,
      h0 = seat(c).p,
      L = [...c.places.values()]
        .filter((p) => p.owner !== 'you' && !c.council?.goals?.some((g) => g.kind === 'take' && g.place === p.id))
        .sort((a, b) => Math.hypot(a.p.x - h0.x, a.p.y - h0.y) - Math.hypot(b.p.x - h0.x, b.p.y - h0.y)),
      n = innerHeight < 840 ? 8 : 10,
      pages = Math.max(1, Math.ceil(L.length / n));
    this.ppage = (this.ppage || 0) % pages;
    return [
      h('h3', {}, 'Which place?'),
      h('div.small1', {}, 'The nearest first.'),
      h(
        'div.gadd',
        {},
        ...L.slice(this.ppage * n, (this.ppage + 1) * n).map((p) => {
          const b = btn('', 'parch', { n: 'goal-place-' + p.id }, () => {
            if (this.act({ what: 'goal_add', kind: 'take', place: p.id }).ok) {
              this.taking = false;
              this.draw();
            }
          });
          b.append(
            h('i.dot1', { style: `margin:0;background:${p.owner ? ownerCol(c, p.owner) : '#b9a37a'}` }),
            h(
              'span',
              {},
              h('b', {}, p.name),
              h('small', {}, p.owner ? `${KIND1[p.kind]} of ${c.who(p.owner)}` : `${KIND1[p.kind]}, belongs to nobody`),
            ),
          );
          return b;
        }),
        L.length ? null : h('div', {}, 'Everything is yours already.'),
      ),
      h(
        'div.row',
        { style: 'margin-top:8px;gap:6px' },
        pages > 1
          ? btn('More places', 'oak', { cls: 'sm', n: 'goal-more' }, () => {
              this.ppage++;
              this.draw();
            })
          : null,
        btn('Back', 'oak', { cls: 'sm', n: 'goal-back' }, () => {
          this.taking = false;
          this.draw();
        }),
      ),
    ];
  }

  // ----- the offices -----
  people(free) {
    const c = this.c,
      K = c.council,
      L = seats(c),
      T = seated(c).length ? status(c) : [];
    this.now = T;
    if (this.gov) return this.place(L.find((x) => x.id === this.gov));
    const small = innerHeight < 840,
      H = Object.keys(K?.hold || {}),
      per = H.length ? (small ? 6 : PLACES - 7) : PLACES,
      P = L.filter((x) => x.place),
      pages = Math.ceil(P.length / per);
    this.gpage = Math.min(this.gpage, Math.max(0, pages - 1));
    const hp = Math.max(1, Math.ceil(H.length / HOLDS));
    this.hpage %= hp;
    return [
      !seated(c).length
        ? h(
            'div.sheet.own1',
            {},
            h('span.grow', {}, 'Put people in charge and they do the work, goal by goal. You can still do anything yourself: they never undo it.'),
            btn('Choose them all for me', 'brass', { cls: 'big', n: 'council-auto' }, () => this.act({ what: 'auto' })),
          )
        : null,
      h('div.offs', { style: `grid-template-columns:repeat(${offices(c).length},1fr)` }, ...L.filter((x) => !x.place).map((x) => this.office(x))),
      h(
        'div.sheet.govs',
        {},
        h(
          'div.row',
          {},
          h('h3.grow', {}, 'Governors'),
          h('span.small1', {}, 'One person builds in one place. Where there is none, the steward builds.'),
          pages > 1
            ? btn('More places', 'parch', { cls: 'sm', n: 'gov-more' }, () => {
                this.gpage = (this.gpage + 1) % pages;
                this.draw();
              })
            : null,
        ),
        P.length
          ? h(
              'div.gl',
              {},
              ...P.slice(this.gpage * per, (this.gpage + 1) * per).map((x) => {
                const off = K?.off[x.id],
                  b = btn('', 'parch', { n: 'gov-' + x.id }, () => {
                    this.gov = x.id;
                    this.draw();
                  });
                b.append(
                  x.p ? this.pics.pic(x.p.person || (x.id && x.p.id), { size: 36 }) : ic(x.place.kind === 'castle' ? 'keep' : 'flag', 22),
                  h('span.t1', {}, h('b', {}, x.name), h('small', {}, off ? 'In your own hands' : x.p ? x.p.name : 'No governor')),
                );
                return b;
              }),
            )
          : h('div.small1', { style: 'margin-top:4px' }, 'You hold no other place yet. In your home city the steward builds.'),
      ),
      H.length
        ? h(
            'div.sheet.holds',
            {},
            h(
              'div.row',
              {},
              h('h3.grow', {}, 'You decided this yourself'),
              h('span.small1', {}, 'The council leaves it as it is until you give it back.'),
              hp > 1
                ? btn(`More (${H.length})`, 'parch', { cls: 'sm', n: 'hold-more' }, () => {
                    this.hpage = (this.hpage + 1) % hp;
                    this.draw();
                  })
                : null,
            ),
            h(
              'div.hl',
              {},
              ...H.slice(this.hpage * HOLDS, (this.hpage + 1) * HOLDS).map((k) =>
                h(
                  'div.hold1',
                  {},
                  h('span', {}, hold_text(c, k)),
                  btn('Give it back', 'parch', { n: 'give-' + k }, () => this.act({ what: 'give_back', key: k })),
                ),
              ),
            ),
          )
        : null,
      h(
        'div.sheet.own1',
        {},
        h('span', {}, 'Buying and selling:'),
        btn(
          K?.left.trade ? 'I do it myself' : 'The treasurer does it',
          'parch',
          {
            cls: 'sm',
            picked: !!K?.left.trade,
            n: 'topic-trade',
            tip: K?.left.trade ? 'Click to give the market back to the treasurer' : 'Click to do all the trading yourself',
          },
          () => this.act({ what: 'topic', topic: 'trade' }),
        ),
        h('span.grow'),
        h('span', {}, 'Small questions at the door:'),
        btn(
          K?.small === false ? 'Ask me' : 'They answer',
          'parch',
          { cls: 'sm', n: 'council-small', tip: 'Traders, guests, volunteers. The big questions always come to you.' },
          () => this.act({ what: 'small' }),
        ),
      ),
    ];
  }
  office(x) {
    const c = this.c,
      S = x.S,
      p = x.p,
      id = x.id,
      O = x.O;
    if (!S || !p)
      return h(
        'div.sheet.off',
        {},
        h('h3', {}, x.place ? `Governor of ${x.name}` : x.name),
        h(
          'div.empty',
          {},
          h('div', {}, O.does),
          h('div.small1', {}, x.place ? 'Nobody rules here for you.' : 'Nobody holds this office. You do the work.'),
          btn('Choose somebody', 'brass', { n: 'pick-' + id }, () => this.look(id)),
          btn('Choose for me', 'oak', { cls: 'sm', n: 'auto-' + id }, () => this.act({ what: 'auto', office: id })),
        ),
      );
    const say = O.says[S.say],
      aims = has_goals(c),
      N = (this.now || []).filter((t) => t.office === id);
    return h(
      'div.sheet.off',
      {},
      h('div.row', {}, h('h3.grow', {}, x.place ? `Governor of ${x.name}` : x.name), pips(p.skill)),
      h(
        'div.who',
        {},
        this.pics.pic(p.person || p.id, { size: innerHeight < 840 ? 72 : 86, mood: p.mood }),
        h(
          'div',
          {},
          h('b', {}, p.name),
          h('div.small1', {}, MANNERS[p.manner]),
          h('div.small1', { style: p.mood < 32 ? 'color:#7a1a10' : '' }, `${p.loyal}. ${thrift_words(p)}.`),
        ),
      ),
      aims
        ? h('div.now1', {}, ...(N.length ? N.slice(0, x.place ? 4 : 2).map((t) => doing(t)) : [h('div.doing', {}, 'Nothing to do just now.')]))
        : h(
            'div.says',
            {},
            ...Object.entries(O.says).map(([k, [t, l]]) =>
              btn(t, 'parch', { picked: S.say === k, tip: l, n: `say-${id}-${k}` }, () => this.act({ what: 'say', office: id, say: k })),
            ),
          ),
      aims ? null : h('div.small1', {}, say[1]),
      id === 'scholar'
        ? null
        : h(
            'div.lims',
            {},
            ...Object.entries(LIMITS).map(([k, [t, l]]) =>
              btn(k === 'most' ? 'All but' : t, 'parch', { picked: S.limit === k, tip: `May spend: ${low(l)}`, n: `limit-${id}-${k}` }, () =>
                this.act({ what: 'limit', office: id, limit: k }),
              ),
            ),
            S.limit === 'most'
              ? btn(`${S.keep}`, 'parch', { tip: 'The reserve they never touch: gold, wood and stone. Click to change it.', n: `keep-${id}` }, () =>
                  this.act({ what: 'limit', office: id, keep: KEEPS[(KEEPS.indexOf(S.keep) + 1) % KEEPS.length] }),
                )
              : null,
          ),
      id === 'general'
        ? btn('Your army', 'oak', { cls: 'sm', ic: 'army', icSize: 16, n: 'army-page', tip: 'Guards, field armies and the next attacks' }, () =>
            this.ui.openArmy(),
          )
        : null,
      S.need && !aims ? h('div.need', {}, `Needs: ${S.need}`) : h('div.small1', {}, S.n ? `Has done ${S.n} things for you.` : 'Has just begun.'),
      h(
        'div.foot1',
        {},
        btn('Someone else', 'parch', { cls: 'sm', n: 'pick-' + id }, () => this.look(id)),
        btn('Send away', 'parch', { cls: 'sm', n: 'leave-' + id, tip: 'The office stays empty and the work is yours again' }, () =>
          this.act({ what: 'leave', office: id }),
        ),
      ),
    );
  }
  place(x) {
    if (!x) {
      this.gov = '';
      return this.people([]);
    }
    const c = this.c,
      off = !!c.council?.off[x.id],
      p = x.place;
    return [
      h(
        'div',
        { style: 'display:grid;grid-template-columns:330px 1fr;gap:13px' },
        this.office(x),
        h(
          'div.sheet',
          {},
          h('h2', {}, x.name),
          h(
            'div',
            { style: 'font-size:17px;margin:8px 0' },
            `${Math.floor(p.people)} people, ${Object.values(p.garrison).reduce((a, b) => a + b, 0)} soldiers.`,
          ),
          h(
            'div',
            { style: 'font-size:16px;line-height:1.3;max-width:520px' },
            x.S
              ? `${x.p?.name} builds here, and only here. The general still sends the soldiers.`
              : 'Without a governor the steward builds here when the stores allow it, and the general sends the guard.',
          ),
          h(
            'div',
            { style: 'margin-top:16px;font-size:16px;line-height:1.3;max-width:520px' },
            h('b', {}, 'Hands off. '),
            'If you want to shape this place alone, nobody on the council will build, tax or send soldiers here.',
          ),
          h(
            'div.row',
            { style: 'margin-top:9px' },
            btn(off ? 'It is in my hands. Give it back' : 'Hands off this place', 'parch', { picked: off, n: 'handsoff' }, () =>
              this.act({ what: 'off', place: x.id }),
            ),
            btn('Back to all', 'oak', { n: 'gov-back' }, () => {
              this.gov = '';
              this.draw();
            }),
          ),
        ),
      ),
    ];
  }
  look(id) {
    const r = this.act({ what: 'look', office: id });
    if (r.ok) {
      this.pick = id;
      this.draw();
    }
  }
  choose() {
    const c = this.c,
      id = this.pick,
      O = office_of(id),
      L = on_table(c, id);
    return [
      h(
        'div.cands',
        {},
        ...L.map((p) => {
          const a = this.k.ask({ do: 'council', what: 'seat', office: id, who: p.id });
          return h(
            'div.sheet.cand',
            {},
            this.pics.pic(p.person || p.id, { size: innerHeight < 840 ? 118 : 138, mood: p.mood }),
            h('h2', {}, p.name),
            h('div.it', {}, p.line),
            h('div', {}, 'Skill ', pips(p.skill)),
            h('div', {}, MANNERS[p.manner]),
            h('div', {}, `${p.loyal}. ${thrift_words(p)}.`),
            p.fresh ? h('div.small1', {}, 'Comes from outside and will live here.') : null,
            a.why ? h('div.small1', {}, a.why) : null,
            btn('Choose', 'brass', { cls: 'big', n: 'take-' + p.id }, () => {
              if (this.act({ what: 'seat', office: id, who: p.id }).ok) {
                this.pick = '';
                this.draw();
              }
            }),
          );
        }),
      ),
      h(
        'div.sheet.own1',
        {},
        h('span.grow', {}, O.does),
        btn('Choose for me', 'brass', { n: 'choose-auto' }, () => {
          this.act({ what: 'auto', office: id });
          this.pick = '';
          this.draw();
        }),
        btn('Back', 'oak', { n: 'choose-back' }, () => {
          this.pick = '';
          this.draw();
        }),
      ),
    ];
  }

  // ----- standing orders -----
  orders() {
    const c = this.c,
      K = c.council,
      L = own_orders(K);
    return [
      h(
        'div.ords',
        {},
        h(
          'div.sheet.olist',
          {},
          h('h3', {}, L.length ? `Your orders, ${L.length} of 12` : 'Your orders'),
          ...(L.length
            ? L.map((o) => {
                const s = kept(c, o);
                return h(
                  'div.orow' + (o.paused ? '.pause' : ''),
                  {},
                  h('i.dot1' + (s.off ? '.off' : s.ok ? '.ok' : '')),
                  h('span', {}, sentence(c, o), h('small' + (s.ok || s.off ? '' : '.bad'), {}, s.why)),
                  h(
                    'div.row',
                    { style: 'gap:4px' },
                    btn('', 'parch', { ic: o.paused ? 'right' : 'pause', icSize: 13, tip: o.paused ? 'Go on' : 'Pause', n: 'opause-' + o.id }, () =>
                      this.act({ what: 'pause', id: o.id }),
                    ),
                    btn('', 'parch', { ic: 'cross', icSize: 12, tip: 'Take this order away', n: 'oremove-' + o.id }, () =>
                      this.act({ what: 'remove', id: o.id }),
                    ),
                  ),
                );
              })
            : [
                h(
                  'div',
                  { style: 'font-size:17px;line-height:1.35;margin-top:8px' },
                  'An order here is a small rule that holds until you take it away. Put one together on the right. The green dot says it is being kept; if not, it says why.',
                ),
                ...(seated(c).length
                  ? []
                  : [
                      h('div.it', { style: 'margin-top:10px' }, 'You have nobody yet who could carry them out.'),
                      btn('Choose a council for me', 'brass', { n: 'orders-auto', style: 'margin-top:8px;align-self:flex-start' }, () =>
                        this.act({ what: 'auto' }),
                      ),
                    ]),
              ]),
        ),
        this.builder(),
      ),
    ];
  }
  builder() {
    const c = this.c,
      W = ORDERS[this.kind].words,
      o = { kind: this.kind, ...(FIRST[this.kind] || {}), ...this.o },
      mine = c.mine().filter((p) => p.kind !== 'site'),
      h0 = seat(c).p,
      foes = [...c.places.values()]
        .filter((p) => p.owner !== 'you')
        .map((p) => ({ p, d: Math.hypot(p.p.x - h0.x, p.p.y - h0.y) }))
        .sort((a, b) => a.d - b.d)
        .map((q) => q.p);
    const places = W.includes('foe') ? foes : this.kind === 'send' ? mine.filter((p) => p.id !== seat_id(c)) : mine;
    if (W.includes('place') || W.includes('foe')) {
      if (o.place !== 'every' && !places.some((p) => p.id === o.place)) o.place = places[0]?.id;
      this.ppage = Math.min(this.ppage || 0, Math.max(0, Math.ceil(places.length / 12) - 1));
    }
    const row = (t, ...k) => h('div', {}, h('div.small1', { style: 'margin-bottom:2px' }, t), h('div.wrow', {}, ...k)),
      opt = (k, v, t, n) =>
        btn(t, 'parch', { picked: o[k] === v, n: `w-${k}-${n ?? v}` }, () => {
          this.o = { ...this.o, [k]: v };
          this.say = '';
          this.draw();
        }),
      a =
        (W.includes('place') || W.includes('foe')) && !o.place
          ? { ok: false, why: this.kind === 'take' ? 'Everything is yours already.' : 'You have no other place yet.' }
          : this.k.ask({ do: 'council', what: 'order', order: o });
    return h(
      'div.sheet.obuild',
      {},
      h('h3', {}, 'A new order'),
      h(
        'div.kinds',
        {},
        ...Object.keys(ORDERS)
          .filter((k) => k !== 'take' || !has_goals(c))
          .map((k) =>
            btn(KIND_WORDS[k], 'parch', { picked: this.kind === k, n: 'okind-' + k }, () => {
              this.kind = k;
              this.o = {};
              this.ppage = 0;
              this.say = '';
              this.draw();
            }),
          ),
      ),
      W.includes('n') || W.includes('count')
        ? row(this.kind === 'food' ? 'How many days' : 'How many', ...NUMBERS[this.kind].map((n) => opt('n', n, String(n))))
        : null,
      W.includes('unit') ? row('Which soldiers', ...UNITS.map((u) => opt('unit', u, cap(plural(u))))) : null,
      W.includes('good') ? row('What', ...['food', 'wood', 'stone', 'iron'].map((g) => opt('good', g, cap(g)))) : null,
      W.includes('place') || W.includes('foe')
        ? row(
            'Where',
            ...places.slice((this.ppage || 0) * 12, ((this.ppage || 0) + 1) * 12).map((p) => opt('place', p.id, p.name)),
            this.kind === 'keep' && c.mine('village').length ? opt('place', 'every', 'Every village') : null,
            places.length > 12
              ? btn('More', 'oak', { n: 'w-more' }, () => {
                  this.ppage = ((this.ppage || 0) + 1) % Math.ceil(places.length / 12);
                  this.draw();
                })
              : null,
          )
        : null,
      h('div.says1', {}, o.place || !(W.includes('place') || W.includes('foe')) ? sentence(c, o) : '...'),
      a.why ? h('div', { style: `font-size:15.5px;color:${a.ok ? 'var(--ink2)' : '#7a1a10'}` }, a.why) : null,
      h(
        'div.row',
        {},
        btn('Give this order', 'brass', { cls: 'big', off: !a.ok, n: 'order-give' }, () => this.act({ what: 'order', order: o })),
      ),
    );
  }

  // ----- what they did -----
  did() {
    const c = this.c,
      K = c.council,
      R = K?.reports || [],
      i = Math.min(this.rep, R.length - 1),
      r = R[R.length - 1 - i],
      L = [...(K?.log || [])].reverse(),
      n = innerHeight < 840 ? PER : PER + 3,
      page = L.slice(this.at, this.at + n),
      who = (id) => (id && (c.folk.has(id) || c.heroes.has(id)) ? this.pics.pic(id, { size: 44 }) : h('span'));
    return [
      h(
        'div.did',
        {},
        h(
          'div.sheet',
          {},
          h(
            'div.row',
            {},
            h('h3.grow', {}, r ? `The report of ${SEASONS[r.season]}, year ${r.year}` : 'The report of the season'),
            R.length > 1
              ? btn('', 'parch', { ic: 'left', icSize: 14, cls: 'sq', off: i >= R.length - 1, tip: 'The season before', n: 'rep-old' }, () => {
                  this.rep = i + 1;
                  this.draw();
                })
              : null,
            R.length > 1
              ? btn('', 'parch', { ic: 'right', icSize: 14, cls: 'sq', off: i <= 0, tip: 'The season after', n: 'rep-new' }, () => {
                  this.rep = i - 1;
                  this.draw();
                })
              : null,
          ),
          r
            ? h(
                'div',
                { style: 'font-size:16px;margin-top:4px' },
                `${r.people} people, ${n_many(r.men, 'soldier')}, ${r.gold} gold and ${r.food} food at the end of it.`,
              )
            : h(
                'div',
                { style: 'font-size:16px;margin-top:6px' },
                'When a season is over they write down here what they did, what it cost and what they need.',
              ),
          ...(r
            ? r.by.slice(0, 6).map((b) =>
                h(
                  'div.rep1',
                  {},
                  who(b.who),
                  h(
                    'div',
                    {},
                    h('b', {}, title(c, b.id)),
                    `. ${cap(did_words(b))}.`,
                    h(
                      'div.small1',
                      {},
                      [price(b.cost) && `Spent ${price(b.cost)}`, b.got && `brought in ${Math.round(b.got)} gold`, b.need && `needs ${low(b.need)}`]
                        .filter(Boolean)
                        .join('. ')
                        .replace(/([^.])$/, '$1.'),
                    ),
                  ),
                ),
              )
            : []),
        ),
        h(
          'div.sheet',
          {},
          h(
            'div.row',
            {},
            h('h3.grow', {}, 'Everything they did'),
            btn('Newer', 'parch', { cls: 'sm', off: !this.at, n: 'log-new' }, () => {
              this.at = Math.max(0, this.at - n);
              this.draw();
            }),
            btn('Older', 'parch', { cls: 'sm', off: this.at + n >= L.length, n: 'log-old' }, () => {
              this.at += n;
              this.draw();
            }),
          ),
          page.length
            ? h(
                'div',
                { style: 'margin-top:6px' },
                ...page.map((l) =>
                  h(
                    'div.lrow',
                    {},
                    h('span', {}, `Day ${Math.floor(l.day) + 1}`),
                    h('span', {}, OFFICES[l.by]?.name || 'Governor'),
                    h(
                      'span',
                      {},
                      l.text +
                        (l.n > 1 ? ` (${l.n} times)` : '') +
                        (l.place && !l.text.includes(c.places.get(l.place)?.name) ? ` in ${c.places.get(l.place)?.name}` : ''),
                    ),
                    h(
                      'span',
                      {},
                      GOODS.filter((k) => l.cost[k] >= 1)
                        .slice(0, 2)
                        .map((k) => `${Math.round(l.cost[k])} ${k}`)
                        .join(', '),
                    ),
                  ),
                ),
              )
            : h('div', { style: 'font-size:16px;margin-top:6px' }, 'Nothing yet.'),
        ),
      ),
    ];
  }

  // ----- after the victory -----
  far() {
    const c = this.c,
      R = reign(c),
      C = coming(c);
    if (!R) return [h('div')];
    return [
      h(
        'div.far1',
        {},
        h(
          'div.sheet',
          {},
          h('h3', {}, 'How far you came'),
          h(
            'div.row',
            { style: 'gap:14px;align-items:baseline;margin-top:6px' },
            h('span.sc', {}, String(R.score)),
            h('span', {}, `points, ${R.years} years after the victory`),
          ),
          h('div.ptab', {}, ...R.rows.flatMap((r) => [h('span', {}, r.text), h('span', {}, String(r.n)), h('b', {}, String(r.points))])),
          h('h3', { style: 'margin-top:16px' }, 'Those who ruled'),
          h(
            'div.ptab',
            {},
            ...R.reigns.slice(-6).flatMap((q) => [h('span', {}, q.name), h('span', {}, `${q.beaten} beaten`), h('b', {}, String(q.score))]),
          ),
        ),
        h(
          'div.sheet',
          {},
          h('h3', {}, 'What is coming'),
          ...(C.length
            ? C.map((w) =>
                h(
                  'div.rep1',
                  { style: 'grid-template-columns:26px 1fr' },
                  h('i.dot1', { style: `background:${w.owner === 'winter' ? '#a9c4d6' : ownerCol(c, w.owner)};margin-top:3px` }),
                  h('div', {}, h('b', {}, w.name), h('div', {}, w.text)),
                ),
              )
            : [
                h(
                  'div',
                  { style: 'font-size:16.5px;margin-top:6px' },
                  'Nothing you know of. It will not stay so: each one that comes is stronger than the last.',
                ),
              ]),
          h('h3', { style: 'margin-top:16px' }, 'Those who came'),
          ...(R.log.length
            ? [...R.log]
                .reverse()
                .slice(0, 9)
                .map((l) =>
                  h(
                    'div.lrow',
                    { style: 'grid-template-columns:62px 1fr auto' },
                    h('span', {}, `Day ${Math.floor(l.day) + 1}`),
                    h('span', {}, l.who),
                    h('span', {}, l.how),
                  ),
                )
            : [h('div', { style: 'font-size:16px;margin-top:4px' }, 'Nobody yet.')]),
        ),
      ),
    ];
  }
}
const low = (s) => (s ? s[0].toLowerCase() + s.slice(1) : s);

// how hard: a row for the first screen of a campaign, and a page for the menu
export function levelRow(k, draw, row) {
  style();
  const c = k.c,
    now = c.level || 'normal';
  return [
    row(
      'How hard',
      ...LEVEL_IDS.map((id) =>
        btn(LEVELS[id].name, 'parch', { cls: 'sm', picked: now === id, n: 'level-' + id, tip: LEVELS[id].line }, () => {
          if (now !== id) k.act({ do: 'level', to: id }, true);
          draw();
        }),
      ),
    ),
    row('', h('span.lvsay', {}, `${LEVELS[now].line} You can change it later in the menu.`)),
  ];
}
export function levelPage(ui, box) {
  style();
  const k = ui.game.camp,
    c = k.c,
    draw = () => {
      const now = c.level || 'normal';
      box.classList.add('cpage');
      box.style.minHeight = '0';
      fill(
        box,
        h('h1', {}, 'How hard is this land?'),
        h('div', { style: 'align-self:stretch' }, rule()),
        h(
          'div.levels',
          { style: 'align-self:stretch' },
          ...LEVEL_IDS.map((id) =>
            h(
              'div.sheet.level' + (now === id ? '.on' : ''),
              {},
              h('h2', { style: 'margin:0' }, LEVELS[id].name),
              h('div', { style: 'min-height:58px' }, LEVELS[id].line),
              c.full ? h('div', {}, back_words(id)) : null,
              h('div.tl', {}, ...tells(id).flatMap(([a, b]) => [h('span', {}, a), h('b', {}, b)])),
              btn(now === id ? 'This is it now' : 'Play like this', now === id ? 'parch' : 'brass', { off: now === id, n: 'level-' + id }, () => {
                k.act({ do: 'level', to: id }, true);
                draw();
              }),
            ),
          ),
        ),
        h('div.it', {}, 'It counts from now on. This is all that changes, nothing is hidden.'),
        btn('Back', 'brass', { cls: 'big', n: 'back' }, () => ui.openMenu()),
      );
    };
  draw();
}
// one short card, once, when there is enough to do that somebody could take over
export function offerCard(hud) {
  const c = hud.c,
    k = hud.k;
  const done = (f) => {
    c.flags.council_offer = Math.round(c.t) || 1;
    hud.cardKey = 'x';
    f?.();
    hud.fillCards();
  };
  return h(
    'div.sheet.col.ask',
    { 'data-n': 'council-offer' },
    h('h3', {}, 'Someone could run this for you'),
    h(
      'div',
      {},
      'A steward who builds, a general, a treasurer. You say what matters most, they do the work, and you do yourself only what you like.',
    ),
    btn('Choose them for me', 'brass', { n: 'offer-auto' }, () =>
      done(() => {
        k.act({ do: 'council', what: 'auto' });
        hud.ui.openCouncil();
      }),
    ),
    btn('Let me see', 'parch', { n: 'offer-see' }, () => done(() => hud.ui.openCouncil())),
    btn('No, I do it all', 'parch', { n: 'offer-no' }, () => done()),
  );
}
export const offer_due = (c) =>
  !c.council && !c.flags.council_offer && c.t > 1300 && !c.over && !c.fights.length && !c.asks.length && seat(c)?.people >= 45;
void word_for;
