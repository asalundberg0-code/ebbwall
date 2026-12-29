// Reasons and numbers on the screen: the panel that opens when a number is clicked, what a thing would do (at the pointer and in the tools), what a building does, and the Stats page.
// Every number and word comes from src/sim/explain.js. This file only draws them.
import { n_many } from '../sim/leaf.js';
import { short_num } from '../sim/explain.js';
import { h, btn, ic, rule, fill } from './dom.js';
import { Defs, PIC, cap, many } from './opt.js';
import { GOODS, SEASONS, ME } from '../app/campaign_game.js';
import {
  explain,
  effects,
  about,
  goal_words,
  now_row,
  season_at,
  season_cuts,
  day_at,
  sign,
  tenth,
  army_table,
  everything,
  flow_all,
  rations,
  larder,
} from '../sim/explain.js';
import { joined, linked } from '../sim/realm.js';
import { levelsTab } from './upgrade.js';
import { Defs as D_ } from '../sim/defs.js';
import { seat_id } from '../sim/seat.js';

const CSS = `
.num { cursor:pointer; text-decoration:underline dotted 1px; text-underline-offset:3px; } .num:hover { text-decoration-style:solid; } .stores .row.num { text-decoration:none; border-radius:5px; } .stores .row.num:hover { background:rgba(255,220,150,.17); box-shadow:0 0 0 4px rgba(255,220,150,.17); }
#tt { white-space:pre-line; }
.bars { display:grid; grid-template-columns:1fr 66px auto; gap:3px 8px; align-items:center; font-size:15px; line-height:1.18; } .bars > b { text-align:right; } .bars .sum { border-top:1px solid #7d5a26; padding-top:4px; margin-top:2px; font-weight:700; align-self:stretch; }
.bars .ax { position:relative; height:11px; border-left:0; } .bars .ax::before { content:""; position:absolute; left:50%; top:-3px; bottom:-3px; width:1px; background:rgba(58,32,12,.5); } .bars .ax i { position:absolute; top:0; bottom:0; }
.up { color:#33500c; } .down { color:#7a1a10; } .tips { gap:5px; font-size:15px; line-height:1.22; } .tips .row { align-items:flex-start; } .big1 { font:700 30px/1 Palatino,serif; }
.fx { font-size:15px; line-height:1.22; font-weight:400; } .fx div { padding-left:11px; text-indent:-11px; } .fx .good { color:#d3e6a4; } .fx .bad { color:#ffb096; } .float .fx { margin-top:3px; }
.about { display:grid; grid-template-columns:auto 1fr; gap:2px 12px; font-size:15px; line-height:1.2; align-items:baseline; } .about.pair { grid-template-columns:auto 1fr auto 1fr; align-items:start; } .about.pair .v { align-items:flex-start; } .about.pair .lab { padding:0; } .about .lab { width:auto !important; } .about .v { display:flex; align-items:center; gap:8px; } .about .m { flex:none; width:70px; height:8px; border:1px solid #6b4a26; background:#c6ab7c; } .about .m i { display:block; height:100%; background:#5f7d35; }
.statp { width:min(1120px,calc(100vw - 110px)); padding:15px 20px 17px; gap:10px; min-height:min(560px,calc(100vh - 170px)); } .statp table { border-collapse:collapse; width:100%; font-size:16px; } .statp th { text-align:right; font-weight:400; font-style:italic; color:var(--ink2); font-size:15px; } .statp td,.statp th { padding:5px 10px 6px; border-bottom:1px solid rgba(110,70,30,.33); text-align:right; white-space:nowrap; font-variant-numeric:tabular-nums; } .statp th:first-child,.statp td:first-child { text-align:left; } .statp .scroll { overflow-y:auto; max-height:calc(100vh - 310px); }
.charts { display:grid; grid-template-columns:1fr 1fr; gap:10px 26px; } .chart { position:relative; } .chart svg { display:block; width:100%; } .chart text { font:14px Palatino,serif; fill:#4f3115; } .chart .hov { position:absolute; top:26px; padding:4px 9px 5px; font-size:15px; line-height:1.2; white-space:nowrap; color:var(--cream); background:#26170c; border:1px solid #a87b3a; border-radius:5px; pointer-events:none; }
.two { display:grid; grid-template-columns:1.25fr 1fr; gap:14px 34px; align-items:start; }
.panel:not([hidden]),.tray.wide:not([hidden]) { top:69px; bottom:108px; height:fit-content; margin-block:auto; transform:none; }
.frow { display:flex; align-items:center; gap:6px; } .frow .lab { width:52px !important; flex:none; font-size:14px; line-height:1.05; padding:0; } .fp { position:relative; display:flex; flex-direction:column; align-items:center; gap:1px; width:84px; min-height:0; padding:4px 1px 3px !important; } .fp span { font-size:14px; line-height:1.05; white-space:nowrap; } .fp i { position:absolute; right:3px; top:1px; font:700 14px/1.1 Palatino,serif; color:#d3e6a4; } .fp.on i { color:#f7ffdc; text-shadow:0 0 3px #3a2006,0 1px 1px #3a2006; } .fp i.stop { color:#ffb096; font-size:17px; } .arr { font-size:20px; line-height:1; color:var(--gold); } .chainline { font-size:15px; line-height:1.2; } .tray.wide:has(.frow) { width:442px; gap:6px; }
.jobs2 { display:grid; grid-template-columns:1fr 1fr; gap:0 14px; font-size:14.5px; } .jobs2 .grow { white-space:nowrap; } .jobs2 .row { margin-top:0 !important; } .jobs2 button { min-height:0; } .panel:has(.jobs2) { width:456px; gap:7px; padding-top:12px; padding-bottom:12px; } .panel:has(.jobs2) .lv { display:flex; gap:12px; align-items:center; } .panel:has(.jobs2) .lv > .row { margin-top:0 !important; gap:9px; } .panel:has(.jobs2) .lv > .row:last-child { flex:1; gap:5px !important; }
.panel:has(.chips) { width:436px; gap:7px; padding-top:12px; padding-bottom:12px; } .panel:has(.chips) .lv { display:flex; gap:12px; align-items:center; } .panel:has(.chips) .lv > .row { margin-top:0 !important; gap:9px; } .panel:has(.chips) .lv > .row:last-child { flex:1; gap:5px !important; }
.chips { display:flex; flex-wrap:wrap; gap:3px 13px; font-size:15px; } .chips > span { display:flex; align-items:center; gap:4px; } .lard { display:grid; grid-template-columns:repeat(3,1fr); gap:1px 34px; font-size:15.5px; } .lard > div { display:flex; gap:7px; align-items:center; border-bottom:1px solid rgba(110,70,30,.25); padding:1px 0; } .lard .it { font-size:14px; }
.roomline { display:flex; flex-direction:column; gap:1px; font-size:15px; line-height:1.2; margin:-2px 0 2px; } .roomline b { color:var(--gold); } @media (max-width:1380px) { .stores.land { left:calc(50% + 38px); gap:12px; } } .stores.cut { box-shadow:0 0 0 3px #b5402c,0 6px 18px rgba(20,8,0,.5); }
.panel:has(.byp) { width:436px; gap:7px; padding-top:12px; padding-bottom:12px; } .byp { display:grid; grid-template-columns:1fr auto 1fr auto; gap:1px 8px; font-size:15px; line-height:1.25; } .byp .num { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } .byp b:nth-of-type(odd) { margin-right:10px; }
.own .tops { display:flex; flex-wrap:wrap; gap:7px 9px; } .own .chip { all:unset; box-sizing:border-box; cursor:pointer; display:grid; grid-template-columns:auto auto; column-gap:8px; align-items:center; padding:5px 12px 6px 9px; border:1px solid #a27a45; border-radius:6px; background:rgba(255,246,220,.45); line-height:1.15; } .own .chip:hover { background:#fff1cb; } .own .chip .ico { grid-row:span 2; } .own .chip b { font-size:19px; } .own .chip .s { font-size:14.5px; white-space:nowrap; }
.own table { font-size:16px; } .own th { position:sticky; top:0; z-index:1; background:#e6cf9f; vertical-align:bottom; } .own td,.own th { padding:4px 9px 5px; } .own td:last-child,.own th:last-child { text-align:left; white-space:normal; line-height:1.18; min-width:210px; padding-left:16px; } .own th .ico { vertical-align:-4px; } .own tr.bad td { background:rgba(166,51,36,.10); } .own tr.bad td:last-child { color:#7a1a10; font-weight:600; } .own tr.warn td:last-child { color:#6a4407; } .own td.nil { color:rgba(79,49,21,.86); } .own .nm { display:flex; align-items:center; gap:7px; } .own .scroll { max-height:calc(100vh - 335px); }
@media (max-height:840px) { .bars { font-size:14.5px; } }
`;
let styled = false;
const style = () => {
  if (!styled) {
    styled = true;
    document.head.append(h('style', {}, CSS));
  }
};
const ONLY_ONE = new Set(['mood', 'work', 'beds']),
  KINDS = ['archer', 'spear', 'swords', 'knight', 'mason', 'crew', 'crossbow', 'pike', 'rider', 'scout', 'sapper'],
  MOST = 11;
const RELATED = {
  people: [
    ['homes', 'Homes'],
    ['work', 'Work'],
  ],
  homes: [['people', 'People']],
  work: [['people', 'People']],
  soldiers: [
    ['beds', 'Beds'],
    ['strength', 'Strength'],
  ],
  beds: [['soldiers', 'Soldiers']],
  strength: [['soldiers', 'Soldiers']],
};
export const num = (words, n, f, tip = 'Click to see why') =>
  h(
    'span.num',
    {
      'data-n': n,
      'data-tip': tip,
      onclick: (e) => {
        e.stopPropagation();
        f();
      },
    },
    words,
  );

// the reasons as bars to the left and right of a middle line, and their sum
export function bars(e) {
  const base = ONLY_ONE.has(e.what) ? e.why.slice(0, 1) : [],
    up = [],
    down = [];
  for (const r of e.why.slice(base.length)) (r.n > 0 ? up : down).push(r);
  up.sort((a, b) => b.n - a.n);
  down.sort((a, b) => a.n - b.n);
  const squeeze = (L, most) =>
      L.length <= most
        ? L
        : [...L.slice(0, most - 1), { text: `${L.length - most + 1} more`, n: tenth(L.slice(most - 1).reduce((a, r) => a + r.n, 0)) }],
    half = Math.max(4, MOST - Math.min(down.length, 5));
  const L = [...squeeze(up, half), ...squeeze(down, Math.max(5, MOST - up.length))],
    top = Math.max(1e-6, ...L.map((r) => Math.abs(r.n)));
  const row = (r, plain) => [
    h('span', {}, r.text),
    plain
      ? h('span')
      : h(
          'span.ax',
          {},
          h('i', {
            style: r.n > 0 ? `left:50%;width:${(r.n / top) * 50}%;background:#5f7d35` : `right:50%;width:${(-r.n / top) * 50}%;background:#a63324`,
          }),
        ),
    h('b.' + (plain ? '' : r.n > 0 ? 'up' : 'down'), {}, plain ? r.n : plus(r.n)),
  ];
  return h(
    'div.bars',
    {},
    ...base.flatMap((r) => row(r, true)),
    ...L.flatMap((r) => row(r)),
    h('span.sum', {}, 'Together'),
    h('span.sum'),
    h('b.sum', {}, shown(e)),
  );
}
const goes = (x) =>
  x.drink ? '' : x.spoils ? `, ${x.spoils >= 0.28 ? 'a third' : x.spoils >= 0.2 ? 'a quarter' : 'an eighth'} of it goes bad each day` : ', keeps';
const plus = (n) => (n > 0 ? '+' : '') + short_num(n);
const RATE = new Set([...GOODS, 'people', 'lord']);
export const shown = (e) => (RATE.has(e.what) ? plus(e.now) : String(e.now));

export class Reasons {
  constructor(hud) {
    style();
    this.u = hud;
    this.ui = hud.ui;
    this.c = hud.c;
    this.fx = h('div.fx');
    this.fxKey = '';
    this.lineKey = '';
  }
  place(id) {
    return this.c.places.get(id);
  }
  // ----- the panel of one number -----
  open(what, id) {
    const u = this.u,
      k = `why:${what}:${id ?? (GOODS.includes(what) && joined(this.c, u.k.here()) ? 'all' : u.k.here().id)}`;
    if (u.left === k) return u.closeLeft();
    if (u.tab) u.choose('');
    if (!u.looks.hidden) u.toggleLooks();
    u.closePiece();
    u.k.army = 0;
    u.left = k;
    u.panelKey = '';
    this.fill();
    this.ui.game.sound.play('page', 0.4);
  }
  // id 'all' = the one store of all your places, with what each of them adds
  fill() {
    const u = this.u,
      [, what, id] = u.left.split(':'),
      all = id === 'all' && linked(this.c).length > 1,
      p = this.place(id) ?? (joined(this.c, u.k.here()) ? u.k.here() : u.k.home()),
      e = p && explain(this.c, what, id === 'all' ? 'all' : p);
    if (!e) return u.closeLeft();
    const own = p.owner === ME,
      key = JSON.stringify([e, own]);
    if (key === u.panelKey) return;
    u.panelKey = key;
    u.panel.hidden = false;
    const low = innerHeight < 880;
    fill(
      u.panel,
      u.head(e.title, e.head, () => u.closeLeft()),
      h('div.row', { style: 'align-items:baseline' }, h('span.big1', {}, shown(e)), h('span.it', {}, e.unit)),
      e.why.length ? bars(e) : null,
      e.larder?.length ? this.chips(e.larder) : null,
      e.by ? this.by(what, e.by, low ? 4 : 8) : null,
      own && what === 'food' && !(low && e.by) ? this.rations(p) : null,
      e.go ? h('div', {}, [...GOODS, 'people', 'mood'].includes(what) ? h('b', {}, 'Where it goes: ') : null, e.go) : null,
      this.tips(e.tips, id),
      h(
        'div.row.wrap',
        { style: 'gap:6px' },
        ...(own ? RELATED[what] || [] : []).map(([w, t]) => btn(t, 'parch', { cls: 'sm', n: 'why-' + w }, () => this.open(w, id))),
        all
          ? btn('Everything you own', 'parch', { cls: 'sm', n: 'why-own' }, () => this.ui.openStats('places'))
          : btn(p.name, 'parch', { cls: 'sm', n: 'why-place' }, () => u.showPlace(p.id)),
        own ? btn('All numbers', 'parch', { cls: 'sm', n: 'why-stats' }, () => this.ui.openStats()) : null,
      ),
    );
  }
  chips(L) {
    return h('div.chips', {}, h('b', {}, 'In store:'), ...L.map((x) => h('span', { 'data-tip': x.name + goes(x) }, ic(x.kind, 19), h('b', {}, x.n))));
  }
  by(what, L, most) {
    const M = L.filter((x) => x.n),
      T = M.length > most ? M.slice(0, most - 1) : M,
      rest = tenth(M.slice(T.length).reduce((a, x) => a + x.n, 0));
    return M.length
      ? h(
          'div',
          {},
          h('b', {}, 'By place'),
          h(
            'div.byp',
            {},
            ...T.flatMap((x) => [num(x.name, 'why-by-' + x.id, () => this.open(what, x.id)), h('b' + (x.n > 0 ? '.up' : '.down'), {}, plus(x.n))]),
            ...(M.length > T.length ? [h('span.it', {}, `${M.length - T.length} more`), h('b', {}, plus(rest))] : []),
          ),
        )
      : null;
  }
  // small, normal, generous: what each would do stands at the pointer, in numbers
  rations(p) {
    if (p.kind === 'village' || p.kind === 'site') p = this.u.k.home();
    if (!p.larder) return null;
    const at = p.rations ?? 1;
    return h(
      'div.lv',
      {},
      h(
        'div.row',
        {},
        h('b.grow', {}, linked(this.c).length > 1 && !this.u.left.startsWith('place:') ? `Rations in ${p.name}` : 'Rations'),
        h(
          'span.it',
          { style: 'font-size:15px' },
          `${Math.round((p.people + Object.values(p.garrison || {}).reduce((a, b) => a + b, 0)) * D_.CITY.rations[at].eats)} meals a day`,
        ),
      ),
      h(
        'div.row',
        { style: 'gap:5px;margin-top:3px' },
        ...D_.CITY.rations.map((t, i) => {
          const b = btn(t.name, 'parch', { cls: 'sm.grow', picked: at === i, n: 'rations-' + i }, () => {
            this.u.panelKey = '';
            this.u.k.act({ do: 'rations', place: p.id, level: i });
            this.u.fillPanel();
          });
          b.addEventListener('pointerover', () => (b.dataset.tip = rations(this.c, p)[i].text));
          return b;
        }),
      ),
    );
  }
  tips(L, id) {
    return L.length
      ? h(
          'div.col.tips',
          {},
          h('b', {}, 'What helps'),
          ...L.map((t, i) =>
            h(
              'div.row',
              {},
              h('span.grow', {}, t.text),
              t.show ? btn('Show me', 'parch', { cls: 'sm', n: 'show-' + i }, () => this.show(t.show, id)) : null,
            ),
          ),
        )
      : null;
  }
  // goes to the button or the spot that a tip speaks of
  show(s, id) {
    const u = this.u,
      k = u.k,
      p = this.place(id) ?? k.home();
    if (s.why) return this.open(s.why, p.id);
    if (s.market) return this.ui.openMarket(p.id);
    if (s.build) return u.offer(s.build, p);
    if (s.place && u.left === 'place:' + p.id) return;
    k.fly(p.p, s.place ? 50 : 58);
    if (s.place) return u.showPlace(p.id);
    u.sendMen = null;
    u.choose(s.tab);
  }

  // ----- what it would do -----
  lines(L) {
    return L.map((x) => h('div' + (x.good === true ? '.good' : x.good === false ? '.bad' : ''), {}, x.text + '.'));
  }
  words(kind) {
    return effects(this.c, kind, null, this.u.k.here())
      .map((x) => x.text + '.')
      .join('\n');
  }
  // under the chosen tool; asked again a few times a second, drawn only when it says something else
  tray() {
    const u = this.u,
      t = u.tool();
    if (!u.tab || !t || u.tab === 'remove' || t.g === 'clear') {
      this.fx.remove();
      return;
    }
    const L = effects(this.c, t, null, this.known(u.k.here())),
      key = JSON.stringify(L);
    if (key !== this.fxKey) {
      this.fxKey = key;
      fill(this.fx, ...this.lines(L));
    }
    if (this.fx.parentNode !== u.tray) u.tray.append(this.fx);
  }
  known(p) {
    return p;
  }
  // beside the pointer: worked out again when it is over another tile or the city has changed
  ghost(pv) {
    const cmd = pv.cmd,
      q = cmd?.p ?? cmd?.b;
    if (!q || cmd.g === 'clear' || (!pv.ok && !/^Not enough/.test(pv.why))) return null;
    const id = this.u.k.placeAt(q, cmd),
      key = [
        cmd.do,
        cmd.kind,
        cmd.g,
        cmd.mat,
        cmd.h,
        cmd.shape,
        cmd.arm,
        cmd.roof,
        cmd.style,
        Math.round(q.x),
        Math.round(q.y),
        cmd.a && Math.round(cmd.a.x) + ',' + Math.round(cmd.a.y),
        id,
        this.c.land.plan_rev,
        (this.c.n / 40) | 0,
      ].join();
    if (key !== this.lineKey) {
      this.lineKey = key;
      const L = effects(this.c, cmd, cmd.p ?? null, this.place(id), pv).filter((x) => !/ground: /.test(x.text));
      this.lineEl = L.length ? h('div.fx', {}, ...this.lines(L)) : null;
    }
    return this.lineEl;
  }

  // ----- what stands there -----
  about(q) {
    const A = about(this.c, q);
    A.rows = A.rows.filter((r) => !['Level', 'Builders at work', 'Waiting for builders'].includes(r.text));
    if (!A.rows.length) return null;
    return h(
      'div.col',
      { style: 'gap:6px' },
      h(
        'div.about' + (q.kind === 'tower' || q.kind === 'gate' || q.kind === 'keep' ? '.pair' : ''),
        {},
        ...A.rows.flatMap((r) => [
          h('span.lab', {}, r.text),
          h(
            'span.v',
            {},
            r.bar !== undefined
              ? h(
                  'span.m',
                  {},
                  h('i', { style: `width:${Math.round(Math.max(0, Math.min(1, r.bar)) * 100)}%;${r.good === false ? 'background:#a63324' : ''}` }),
                )
              : null,
            h('b' + (r.good === false ? '.down' : ''), {}, r.v),
          ),
        ]),
      ),
      A.tips.length ? this.tips(A.tips, q.place) : null,
    );
  }
  goal() {
    return goal_words(this.c);
  }
}

// ----- the page with all numbers; the clock stands still while it is open -----
const TABS = [
  ['time', 'Over time'],
  ['goods', 'Goods'],
  ['places', 'Everything you own'],
  ['army', 'Army'],
  ['levels', 'Levels'],
];
export class StatsPage {
  constructor(ui, box, tab) {
    style();
    this.ui = ui;
    this.k = ui.game.camp;
    this.c = this.k.c;
    this.box = box;
    this.tab = tab ?? ui.statTab ?? 'time';
    this.at = '';
    box.classList.add('stats');
    this.draw();
  }
  draw() {
    if (this.tab !== 'places') this.ui.statTab = this.tab;
    fill(
      this.box,
      h(
        'div.row',
        { style: 'align-self:stretch;gap:8px' },
        h('h1', { style: 'margin-right:16px' }, 'Stats'),
        ...TABS.map(([id, t]) =>
          btn(t, 'oak', { picked: this.tab === id, n: 'stats-' + id }, () => {
            this.tab = id;
            this.ui.game.sound.play('page', 0.4);
            this.draw();
          }),
        ),
        h('span.grow'),
        btn('', 'oak', { ic: 'cross', icSize: 14, cls: 'sq', tip: 'Close (Esc)', n: 'stats-close' }, () => this.ui.closeMenu()),
      ),
      h('div.sheet.col.statp' + (this.tab === 'places' ? '.own' : ''), {}, ...this[this.tab]()),
    );
  }
  why(what, id) {
    this.ui.closeMenu();
    this.ui.hud.why.open(what, id);
  }

  time() {
    const home = this.k.home(),
      H = home.hist || [],
      now = now_row(this.c),
      L = H.filter((r) => r[0] < now[0]).concat([now]);
    if (H.length < 2 || L.length < 2)
      return [
        h('h3', {}, home.name),
        h(
          'div',
          { style: 'max-width:560px;font-size:17px' },
          `Nothing is written down yet. From now on a mark is made here every half day, which is ${Defs.CITY.day / 2 / 60} minutes at normal speed, for food, gold, people and mood. The first lines can be drawn after a day.`,
        ),
      ];
    const W = ((Math.min(1120, innerWidth - 110) - 66) / 2) | 0,
      HT = Math.min(206, (innerHeight - 330) / 2) | 0,
      C = (this.marks = []);
    const set = (i) => C.forEach((f) => f(i));
    return [
      h(
        'div.row',
        {},
        h('h3.grow', {}, `${home.name}, from day ${day_at(L[0][0])} to day ${day_at(now[0])}`),
        h('span.it', {}, 'The darker bands are winters.'),
      ),
      h(
        'div.charts',
        {},
        ...[
          [1, 'Food'],
          [2, 'Gold'],
          [3, 'People'],
          [4, 'Mood', 100],
        ].map(([i, t, top]) => chart(L, i, t, top, W, HT, C, set)),
      ),
    ];
  }

  goods() {
    const mine = this.k.mine(),
      O = ['', ...mine.map((p) => p.id)],
      i = O.indexOf(this.at),
      at = mine.find((p) => p.id === this.at),
      P = at ? [at] : mine,
      step = (d) => () => {
        this.at = O[(i + d + O.length) % O.length];
        this.draw();
      };
    const one = at ?? (joined(this.c, this.k.home()) ? this.k.home() : (linked(this.c).find((p) => p.kind !== 'site') ?? this.k.home())),
      share = joined(this.c, one) && linked(this.c).length > 1,
      all = flow_all(this.c),
      cut = mine.filter((p) => !joined(this.c, p));
    const rows = GOODS.map((g) => {
      const e = explain(this.c, g, at ?? 'all'),
        sum = (f) => e.why.reduce((b, r) => b + f(r.n), 0),
        made = tenth(sum((n) => Math.max(0, n))),
        used = tenth(-sum((n) => Math.min(0, n))),
        left = tenth(made - used),
        have = Math.floor(one.store[g]),
        room = g === 'gold' ? '' : Math.round(one.cap[g === 'food' ? 'food' : 'goods'] || 0),
        go = share ? all[g] : left;
      const last = have < 1 && go <= 0 ? 'nothing left' : go < -0.05 ? `${tenth(have / -go)} days` : 'does not run out';
      return h(
        'tr',
        {},
        h('td', {}, h('span.row', {}, ic(g, 22), cap(g))),
        h('td', {}, h('b', {}, have)),
        h('td', {}, room || 'no limit'),
        h('td.up', {}, made ? sign(made) : 0),
        h('td.down', {}, used ? sign(-used) : 0),
        h(
          'td',
          {},
          num(sign(left), 'stats-why-' + g, () => this.why(g, at?.id ?? 'all')),
        ),
        h('td', {}, last),
      );
    });
    const food = explain(this.c, 'food', at ?? 'all');
    return [
      h(
        'div.row',
        {},
        h('h3.grow', {}, at ? at.name : mine.length - cut.length > 1 ? `${n_many(mine.length - cut.length, 'place')}, one storehouse` : (mine[0]?.name ?? '')),
        ...(mine.length > 1
          ? [
              btn('', 'parch', { ic: 'left', icSize: 14, cls: 'sq', tip: 'The place before', n: 'stats-before' }, step(-1)),
              btn('', 'parch', { ic: 'right', icSize: 14, cls: 'sq', tip: 'The next place', n: 'stats-next' }, step(1)),
            ]
          : []),
      ),
      h(
        'table',
        {},
        h('tr', {}, ...['Goods', 'In store', 'Room', 'Made a day', 'Used a day', 'Left over', 'It lasts'].map((t) => h('th', {}, t))),
        ...rows,
      ),
      this.larder(at ? [at] : linked(this.c)),
      h('div', {}, h('b', {}, `Food, with the seasons to come: `), food.go),
      h(
        'div.it',
        {},
        `${at && share ? 'In store and It lasts are for all your places together, for they share one storehouse. ' : at && at.siege ? 'It is surrounded and lives on its own store. ' : cut.length && !at ? `Cut off, with stores of their own: ${cut.map((p) => p.name).join(', ')}. ` : ''}Made and used are for a day like today. Click a number under Left over for the reasons.`,
      ),
    ];
  }

  // every kind of food in the stores, what is eaten of it, and whether it keeps
  larder(P) {
    const K = {},
      big = P.filter((p) => p.larder);
    let mouths = 0;
    const seen = new Set();
    for (const p of big) {
      mouths += p.people;
      if (seen.has(p.larder)) continue;
      seen.add(p.larder);
      for (const x of larder(p)) (K[x.kind] ??= { ...x, n: 0 }).n += x.n;
    }
    if (!big.length) return null;
    const L = Object.values(K),
      ate = (k) => big.reduce((a, p) => a + (p.ate?.[k] || 0) * p.people, 0) / Math.max(1, mouths);
    return h(
      'div',
      { 'data-n': 'stats-larder' },
      h('b', {}, 'All the food: '),
      L.length
        ? h(
            'div.lard',
            {},
            ...L.map((x) =>
              h(
                'div',
                {},
                ic(x.kind, 19),
                h('span', {}, x.name),
                h('b', {}, x.n),
                h(
                  'span.it.grow',
                  { style: 'text-align:right' },
                  x.drink
                    ? x.kind === 'beer'
                      ? 'for the tavern'
                      : 'for the brewery'
                    : [ate(x.kind) >= 0.02 ? `${Math.round(ate(x.kind) * 100)} of 100 meals` : '', goes(x).slice(2)].filter(Boolean).join(', '),
                ),
              ),
            ),
          )
        : 'nothing.',
    );
  }

  // everything you own: the one store on top, then a row for each place, those in trouble first
  places() {
    const E = everything(this.c),
      go = (p) => () => {
        this.ui.closeMenu();
        this.k.fly(p.p, p.kind === 'site' ? 40 : 50);
        this.ui.hud.showPlace(p.id);
      },
      KIND = { home: 'home', castle: 'keep', village: 'house', ruin: 'keep', site: 'flag' },
      SAY = { home: 'a castle', castle: 'a castle', village: 'a village', ruin: 'an old fort', site: 'a camp' },
      cell = (n, f) => h('td' + (n ? (n > 0 ? '.up' : '.down') : '.nil'), {}, f ? f : n ? plus(n) : '0'),
      n1 = E.rows.length,
      w = E.cart;
    const chip = (g) => {
      const n = Math.floor(E.store[g]),
        f = E.flow[g],
        room = g === 'gold' ? 0 : Math.round(E.cap[g === 'food' ? 'food' : 'goods']),
        b = h(
          'button.chip',
          {
            type: 'button',
            'data-n': 'own-' + g,
            'data-tip': `${cap(g)} for all your places. ${plus(f)} a day${room ? `, room for ${room}` : ''}${w[g] >= 1 ? `. ${Math.floor(w[g])} more wait in villages and camps for a cart` : ''}. Click to see why.`,
          },
          ic(g, 27),
          h('b', {}, n),
          h('span.s' + (f < 0 ? '.down' : f > 0 ? '.up' : ''), {}, `${plus(f)} a day`),
        );
      b.tabIndex = -1;
      b.addEventListener('click', () => this.why(g, 'all'));
      return b;
    };
    const trouble = E.rows.filter((r) => r.bad >= 50).length,
      rows = E.rows.map((r) =>
        h(
          'tr' + (r.bad >= 50 ? '.bad' : r.bad ? '.warn' : ''),
          {},
          h(
            'td',
            {},
            h(
              'span.nm',
              { 'data-tip': `${cap(r.id === seat_id(this.c) ? 'your home' : SAY[r.kind])}. Go there` },
              ic(KIND[r.kind] || 'flag', 17),
              num(r.name, 'stats-go-' + r.id, go(r), `${cap(r.id === seat_id(this.c) ? 'your home' : SAY[r.kind])}. Go there`),
            ),
          ),
          r.people === undefined ? h('td.nil', {}, 'none') : h('td', { 'data-tip': `Room for ${r.room}` }, r.people),
          h('td' + (r.men ? '' : '.nil'), {}, r.men),
          h('td' + (r.built ? '' : '.nil'), {}, r.built ? `${r.built[0]} of ${r.built[1]}` : 'no limit'),
          ...GOODS.map((g) => cell(r.flow[g])),
          h('td', {}, r.trouble.join('. ') || h('span.it', {}, 'All is well')),
        ),
      );
    return [
      h(
        'div.row',
        {},
        h('h3.grow', {}, n1 === 1 ? 'You hold one place' : `You hold ${n_many(n1, 'place')}. They share one storehouse`),
        h(
          'span.it',
          {},
          `${E.people} people, ${E.men} soldiers${E.away ? `, ${E.away} of them in armies` : ''}${trouble ? `. ${trouble === 1 ? 'One place is' : `${n_many(trouble, 'place is', 'places are')}`} in trouble` : ''}.`,
        ),
      ),
      h('div.tops', {}, ...GOODS.map(chip)),
      h(
        'div.scroll',
        {},
        h(
          'table',
          {},
          h(
            'tr',
            {},
            h('th', {}, 'Place'),
            h('th', {}, 'People'),
            h('th', {}, 'Soldiers'),
            h('th', { 'data-tip': 'What you built in villages and camps, and how much they have room for' }, 'Buildings'),
            ...GOODS.map((g) => h('th', { 'data-tip': `${cap(g)} a day` }, ic(g, 20))),
            h('th', {}, 'Trouble'),
          ),
          ...rows,
        ),
      ),
      h(
        'div.it',
        {},
        `The goods listed are per day. ${E.cut.length ? `${E.cut.join(', ')}: cut off, so not in the storehouse above. ` : ''}What villages and camps make comes in by cart. Click a name to go there.`,
      ),
    ];
  }

  levels() {
    return levelsTab(this);
  }

  army() {
    const T = army_table(this.c).sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind)),
      sum = (k) => tenth(T.reduce((a, r) => a + r[k], 0)),
      all = explain(this.c, 'soldiers'),
      beds = explain(this.c, 'beds'),
      name = (k) => cap(many(k, 2));
    if (!T.length) return [h('h3', {}, 'You have no soldiers yet.'), h('div', {}, `${n_many(beds.now, 'bed is', 'beds are')} waiting. Raise some under Soldiers.`)];
    return [
      h(
        'div.two',
        {},
        h(
          'div.col',
          {},
          h('h3', {}, 'Your army'),
          h(
            'table',
            {},
            h('tr', {}, ...['Kind', 'How many', 'Strength', 'Food a day', 'Gold a day'].map((t) => h('th', {}, t))),
            ...T.map((r) =>
              h(
                'tr',
                {},
                h('td', {}, h('span.row', {}, ic(PIC[r.kind] ?? r.kind, 20), name(r.kind))),
                h('td', {}, h('b', {}, r.n)),
                h('td', {}, r.power),
                h('td', {}, r.food),
                h('td', {}, r.gold),
              ),
            ),
            h('tr', {}, ...['Together', sum('n'), sum('power'), sum('food'), sum('gold')].map((t) => h('td', {}, h('b', {}, t)))),
          ),
          h('div.it', {}, 'Strength in the open. Behind walls the same men count for more.'),
        ),
        h('div.col', {}, h('h3', {}, 'Where they are'), bars(all), h('h3', { style: 'margin-top:8px' }, 'Beds'), bars(beds)),
      ),
    ];
  }
}

// One line over time: its own scale from nothing up, winters darker, the last value written beside its dot, and a line under the pointer that all four charts share.
const nice = (v) => {
  const p = 10 ** Math.floor(Math.log10(v)),
    k = v / p;
  return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 4 ? 4 : k <= 5 ? 5 : k <= 6 ? 6 : k <= 8 ? 8 : 10) * p;
};
function chart(L, i, title, top, W, H, C, set) {
  const l = 44,
    r = 48,
    t = 8,
    b = 24,
    x0 = L[0][0],
    x1 = Math.max(x0 + 1, L.at(-1)[0]),
    hi = top ?? Math.max(10, nice(Math.max(...L.map((q) => q[i])) * 1.02)),
    X = (v) => l + ((v - x0) / (x1 - x0)) * (W - l - r),
    Y = (v) => t + (1 - v / hi) * (H - t - b),
    f = (v) => v.toFixed(1);
  let s = '';
  // where one season becomes the next: at midnight, every three days
  const cuts = [x0, ...season_cuts(x0, x1), x1];
  for (let k = 0; k < cuts.length - 1; k++) {
    const a = X(cuts[k]),
      z = X(cuts[k + 1]),
      S = season_at((cuts[k] + cuts[k + 1]) / 2);
    if (S === 3) s += `<rect x="${f(a)}" y="${t}" width="${f(z - a)}" height="${H - t - b}" fill="rgba(58,44,40,.16)"/>`;
    if (k && cuts.length < 30) s += `<path d="M${f(a)} ${t}V${H - b}" stroke="rgba(90,58,24,.28)"/>`;
    if (z - a >= 56) s += `<text x="${f((a + z) / 2)}" y="${H - 6}" text-anchor="middle">${cap(SEASONS[S])}</text>`;
  }
  if (cuts.length > 1 && !cuts.some((v, k) => k && X(v) - X(cuts[k - 1]) >= 56))
    s += `<text x="${l}" y="${H - 6}">day ${day_at(x0)}</text><text x="${W - r}" y="${H - 6}" text-anchor="end">day ${day_at(x1)}</text>`;
  for (const v of [0, hi / 2, hi])
    s += `<path d="M${l} ${f(Y(v))}H${W - r}" stroke="rgba(90,58,24,${v ? 0.25 : 0.6})"/><text x="${l - 7}" y="${f(Y(v) + 5)}" text-anchor="end">${Math.round(v)}</text>`;
  const pts = L.map((q) => `${f(X(q[0]))} ${f(Y(q[i]))}`),
    end = L.at(-1);
  s += `<path d="M${pts.join('L')}L${f(X(end[0]))} ${f(Y(0))}L${f(X(x0))} ${f(Y(0))}Z" fill="#2f5fa8" opacity=".1"/><path d="M${pts.join('L')}" fill="none" stroke="#2f5fa8" stroke-width="2" stroke-linejoin="round"/><path class="cross" stroke="#4f3115" visibility="hidden"/><circle class="dot" r="4.5" fill="#2f5fa8" stroke="#ecd6a8" stroke-width="2" cx="${f(X(end[0]))}" cy="${f(Y(end[i]))}"/><text x="${f(X(end[0]) + 8)}" y="${f(Y(end[i]) + 5)}" style="font-weight:700">${end[i]}</text>`;
  const pic = h('div', { html: `<svg viewBox="0 0 ${W} ${H}" height="${H}">${s}</svg>` }),
    hov = h('div.hov', { hidden: true }),
    e = h('div.chart', { 'data-chart': title }, h('b', {}, title), pic, hov),
    cross = pic.querySelector('.cross'),
    dot = pic.querySelector('.dot');
  C.push((k) => {
    const q = k < 0 ? end : L[k];
    dot.setAttribute('cx', X(q[0]));
    dot.setAttribute('cy', Y(q[i]));
    hov.hidden = k < 0;
    cross.setAttribute('visibility', k < 0 ? 'hidden' : 'visible');
    if (k < 0) return;
    cross.setAttribute('d', `M${f(X(q[0]))} ${t}V${H - b}`);
    fill(hov, h('b', {}, q[i]), h('span', {}, ` ${title.toLowerCase()}, day ${day_at(q[0])}, ${SEASONS[season_at(q[0])]}`));
    const w = hov.offsetWidth,
      x = X(q[0]);
    hov.style.left = (x + 12 + w > W ? x - 12 - w : x + 12) + 'px';
  });
  pic.addEventListener('pointermove', (ev) => {
    const R = pic.getBoundingClientRect(),
      v = x0 + ((((ev.clientX - R.left) / R.width) * W - l) / (W - l - r)) * (x1 - x0);
    let k = 0;
    for (let j = 1; j < L.length; j++) if (Math.abs(L[j][0] - v) < Math.abs(L[k][0] - v)) k = j;
    set(k);
  });
  pic.addEventListener('pointerleave', () => set(-1));
  return e;
}
