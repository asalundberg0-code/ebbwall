// Kingdom > Cities: every place of yours, made for 140 of them. docs/full/play.md 5.1 and 8.
// Up to 12 places are a plain list. More are folded into lines: by what is wrong (equal troubles are one line with one button), by region, or not at all (largest first).
// Tick places, or a whole line, and one order goes to all of them. Only the rows in sight exist on the page, 14 at most.
// 'kingdom:cities:<place>' or ':<region>' or ':<trouble>' opens there, ':old' the old buildings (old_page.js). What is shown comes from src/sim/empire.js.
import { n_many } from '../../sim/leaf.js';
import { short_num } from '../../sim/explain.js';
import { h, btn, ic, fill } from '../dom.js';
import { add_tab, heads, Rows } from './pages.js';
import { ruler, the, age } from '../../sim/people.js';
import { Defs } from '../../sim/defs.js';
import { empire_rows, region_rows, trouble_rows, empire_sum, TROUBLES } from '../../sim/empire.js';
import { JOBS8, is_open } from '../../sim/council/jobs.js';
import { ROLES } from '../../sim/districts.js';
import { REGIONS } from '../../sim/lands.js';
import { seat_id } from '../../sim/seat.js';
import { OldPage, old_count } from './old_page.js';

const ROW = 38,
  FLAT = 12; // so many places are a plain list
const CSS = `
.pgbody.ct { display:flex; flex-direction:column; gap:8px; overflow:hidden; color:var(--cream); }
.ct .cttop { flex:none; display:flex; align-items:center; gap:20px; min-height:36px; font-size:16px; } .ct .cttop b { font-size:20px; } .ct .cttop .bad, .ct .cttop .bad b { color:#ffb096; } .ct .cttop .k { font-size:14px; min-height:32px; padding:3px 11px 4px; } .ct .ctsort { margin-left:auto; display:flex; gap:5px; align-items:center; }
.ct .ctsheet { flex:1 1 auto; min-height:0; display:flex; flex-direction:column; padding:8px 8px 10px 14px; } .ct .ctsheet::before { filter:none; }
.ct .ctg { display:grid; grid-template-columns:30px minmax(186px,1.35fr) 92px 74px 56px minmax(112px,.8fr) 76px 74px minmax(284px,1.8fr); gap:0 8px; align-items:center; }
.ct .cthead { flex:none; height:26px; font:italic 14.5px/1 Palatino,serif; color:var(--ink2); border-bottom:1.5px solid rgba(110,70,30,.55); }
.ct .ctrow { border-bottom:1px solid rgba(110,70,30,.25); font-size:16px; white-space:nowrap; } .ct .ctrow > * { min-width:0; } .ct .ctrow.on { background:rgba(196,140,44,.24); }
.ct .ctrow.group { background:rgba(110,70,30,.14); } .ct .ctrow.group.on { background:rgba(196,140,44,.34); }
.ct .ctopen { all:unset; box-sizing:border-box; cursor:pointer; display:flex; align-items:center; gap:7px; height:${ROW - 1}px; font:700 17px/1 Palatino,serif; color:var(--ink); overflow:hidden; } .ct .ctopen:hover { color:#7a3a08; } .ct .ctopen span:last-child { white-space:normal; text-wrap:balance; } .ct .ctopen i.tri { flex:none; width:14px; font:700 15px/1 Palatino,serif; text-align:center; } .ct .ctrow.city .ctopen { font-size:16px; } .ct .deep .ctopen { padding-left:14px; } .ct .group.wide .ctopen { grid-column:2 / 9; }
.ct .ctbox { all:unset; cursor:pointer; width:30px; height:${ROW - 2}px; display:grid; place-items:center; } .ct .ctbox i { box-sizing:border-box; width:22px; height:22px; border:2px solid #6b4420; border-radius:4px; background:#fff6dd; display:grid; place-items:center; color:#fff; } .ct .ctbox:hover i { border-color:#2b1606; } .ct .ctbox.on i { background:#8a5210; border-color:#5b2f0e; } .ct .ctbox.some i { background:#cda56a; }
.ct .num { text-align:right; text-decoration:none; cursor:default; font-variant-numeric:tabular-nums; } .ct small { font-size:14px; } .ct .num > small { display:inline-block; width:17px; text-align:right; white-space:pre; } .ct .cthead .lead { padding-right:17px; } .ct .cthead.few > :nth-child(n+3) { visibility:hidden; } .ct .ctg > :nth-child(6), .ct .ctg > :nth-child(8) { padding-left:8px; } .ct .group.wide > :nth-child(n) { padding-left:0; } .ct .ctopen small { margin-left:12px; color:var(--ink2); font-weight:400; }
.ct .up { color:#33500c; } .ct .down, .ct .ctbad { color:#7a1a10; } .ct .cut { overflow:hidden; text-overflow:ellipsis; } .ct .soft { color:var(--ink2); }
.ct .ctwrong { display:flex; align-items:center; gap:8px; justify-content:space-between; } .ct .ctwrong .cut { flex:1; } .ct .ctwrong.hi .cut { color:#7a1a10; font-weight:700; } .ct .ctrow .k { font-size:14px; min-height:28px; padding:2px 10px 3px; flex:none; }
.ct .ctbar { flex:none; position:relative; display:flex; align-items:center; gap:8px; min-height:38px; } .ct .ctbar > .say { flex:1; min-width:0; font-size:15.5px; line-height:1.2; } .ct .ctbar .k { padding:4px 11px 5px; }
.ct .ctmenu { position:absolute; z-index:5; right:0; bottom:44px; width:430px; padding:12px 14px 14px; display:flex; flex-direction:column; gap:6px; background:#f3e2bb; color:var(--ink); border:2px solid #6b4420; border-radius:7px; box-shadow:0 8px 24px rgba(30,12,0,.6); } .ct .ctmenu h3 { font-size:19px; } .ct .ctmenu .k { justify-content:flex-start; text-align:left; white-space:normal; padding:6px 12px 7px; } .ct .ctmenu .k > span { display:block; } .ct .ctmenu small { display:block; font-weight:400; line-height:1.18; }
`;
let dressed = false;
const dress = () => {
  if (dressed) return;
  dressed = true;
  document.head.append(h('style', {}, CSS));
};
const places = (n) => `${n} ${n === 1 ? 'place' : 'places'}`,
  big = (n) => short_num(Math.round(n)),
  RUN = { you: 'You', council: 'Council', both: 'Shared' },
  RUN_TIP = {
    you: 'You decide everything here.',
    council: 'The council does every open job here.',
    both: 'Some jobs are yours, some the council does or asks you about.',
  },
  KIND = { home: 'home', castle: 'keep', village: 'house', ruin: 'keep', site: 'flag' };
const ROLE = {
  grow: ['Grow', 'Homes first, then parks and markets.'],
  feed: ['Feed', 'Farms and homes. Keeps rich ground free.'],
  make: ['Make', 'Workshops, and homes for the workers.'],
  trade: ['Trade', 'Markets and a port.'],
  learn: ['Learn', 'Schools and quiet homes.'],
  fort: ['Fort', 'Walls, arms and soldiers.'],
};

// ---------------------------------------------------------------- which lines there are, as plain data: tests read this too
// S = { sort: 'trouble' | 'region' | 'size', open: Set of line ids }. -> { rows, lines: [{ k: 'city', r, deep } | { k: 'group', id, name, ... }] }
export function city_lines(c, S) {
  const rows = empire_rows(c),
    by = new Map(rows.map((r) => [r.id, r])),
    out = [];
  if (rows.length <= FLAT || S.sort === 'size') {
    const L = S.sort === 'size' ? [...rows].sort((a, b) => b.people - a.people || (a.name < b.name ? -1 : 1)) : rows;
    return { rows, lines: L.map((r) => ({ k: 'city', r })) };
  }
  const put = (g) => {
    const open = S.open.has(g.id);
    out.push({ k: 'group', ...g, open });
    if (open) for (const id of g.ids) out.push({ k: 'city', r: by.get(id), deep: true });
  };
  if (S.sort === 'region') for (const g of region_rows(c, rows)) put({ ...g, id: g.region });
  else {
    for (const g of trouble_rows(c, rows)) put({ ...g, wrong: true, name: g.text });
    const fine = rows.filter((r) => !r.trouble).map((r) => r.id);
    if (fine.length)
      put({
        id: 'fine',
        wrong: true,
        n: fine.length,
        bad: 0,
        ids: fine,
        name: fine.length === 1 ? '1 place needs nothing' : `${n_many(fine.length, 'place needs', 'places need')} nothing`,
      });
  }
  return { rows, lines: out };
}

// ---------------------------------------------------------------- the choices for what is ticked: [{ n, t, small, cmd }]
export function choices(c, what) {
  const C = Defs.CITY;
  if (what === 'run')
    return [
      {
        n: 'do',
        t: 'The council runs them',
        small: 'Food, building, gold and defense, as far as these jobs are open.',
        cmd: { do: 'row', job: 'all', mode: 'do' },
      },
      { n: 'ask', t: 'The council asks me first', small: 'Every plan waits for your yes.', cmd: { do: 'row', job: 'all', mode: 'ask' } },
      { n: 'me', t: 'I run them myself', small: 'Nobody touches anything there.', cmd: { do: 'row', job: 'all', mode: 'me' } },
      {
        n: 'same',
        t: 'Like the rest of the kingdom',
        small: 'What you checked on the council page counts here too.',
        cmd: { do: 'row', job: 'all', same: true },
      },
    ];
  const mood = (n) => (n ? `mood ${n > 0 ? '+' : '−'}${Math.abs(n)}` : 'mood as it is');
  if (what === 'tax')
    return C.tax.map((t, i) => ({
      n: i,
      t: t.name,
      small: `${t.gold ? `${t.gold} gold a day from each person` : 'No gold'}, ${mood(t.mood)}`,
      cmd: { do: 'tax', level: i },
    }));
  if (what === 'meals')
    return C.rations.map((t, i) => ({
      n: i,
      t: t.name,
      small: `${t.eats === 1 ? 'A full meal for everybody' : `${Math.round(t.eats * 100)}% of a full meal`}, ${mood(t.mood)}`,
      cmd: { do: 'rations', level: i },
    }));
  if (what === 'rule')
    return [
      { n: 'buy', t: 'With gifts', small: 'Costs gold now. They settle down quickly.', cmd: { do: 'rule', how: 'buy' } },
      { n: 'local', t: 'Through their own headman', small: 'Free and friendly, but he may change sides.', cmd: { do: 'rule', how: 'local' } },
      { n: 'hard', t: 'With a hard hand', small: 'More gold, and hate. Every king thinks less of you.', cmd: { do: 'rule', how: 'hard' } },
    ];
  if (what === 'role')
    return [
      ...Object.keys(ROLES)
        .filter((k) => ROLE[k])
        .map((k) => ({ n: k, t: ROLE[k][0], small: ROLE[k][1], cmd: { do: 'role', role: k } })),
      { n: 'none', t: 'Nothing special', small: 'You plan them yourself.', cmd: { do: 'role', role: '' } },
    ];
  return [5, 10, 20].map((n) => ({
    n,
    t: `${n_many(n, 'guard')} in each`,
    small: 'They come from the people who live there.',
    cmd: { do: 'raise', kind: 'spear', n },
  }));
}
const ASK = {
  run: 'Who runs them?',
  tax: 'Tax',
  meals: 'Meals',
  rule: 'How will you rule them?',
  role: 'What should they become?',
  guard: 'Raise a guard',
};

// ---------------------------------------------------------------- the tab
const KEPT = { sort: 'trouble', open: new Set(), tick: new Set(), c: null }; // while the game runs: how you left it
class Cities {
  constructor(ui, box, arg) {
    dress();
    this.ui = ui;
    this.k = ui.game.camp;
    this.c = this.k.c;
    if (KEPT.c !== this.c) Object.assign(KEPT, { sort: 'trouble', open: new Set(), tick: new Set(), c: this.c });
    this.S = KEPT;
    this.menu = null; // { what, ids }
    this.said = '';
    box.classList.add('ct');
    this.box = box;
    this.topEl = h('div.cttop');
    this.list = new Rows(
      ROW,
      (l) => JSON.stringify([l, l.k === 'city' ? +this.S.tick.has(l.r.id) : this.ticked(l.ids)]),
      (l, e) => this.row(l, e),
      'cities-list',
    );
    const H = (t, right, lead) => h('span' + (right ? '.num' : '') + (lead ? '.lead' : ''), {}, t);
    this.top_ = h(
      'div.cthead.ctg',
      {},
      H(''),
      H('Place'),
      H('People', 1),
      H('Mood', 1),
      H('Calm', 1),
      H('Brings'),
      H('Guards', 1),
      H('Run by'),
      H('What is wrong'),
    );
    this.sheet = h('div.ctsheet.sheet', {}, this.top_, this.list.el);
    this.bar = h('div.ctbar');
    box.append(this.topEl, this.sheet, this.bar);
    this.goto = arg;
  }
  close() {
    this.box.classList.remove('ct');
  }
  back() {
    if (this.menu) {
      this.menu = null;
      this.foot();
      return true;
    }
    return false;
  }
  draw() {
    const { rows, lines } = city_lines(this.c, this.S);
    this.rows = rows;
    this.lines = lines;
    const have = new Set(rows.map((r) => r.id));
    for (const id of this.S.tick) if (!have.has(id)) this.S.tick.delete(id);
    if (this.goto) this.find(this.goto);
    this.head();
    this.list.set(this.lines);
    this.top_.style.paddingRight = this.list.el.offsetWidth - this.list.el.clientWidth + 'px'; // as wide as the bar to scroll with
    this.top_.classList.toggle('few', !this.lines.some((l) => l.k === 'city' || !l.wrong)); // folded troubles have no numbers
    this.foot();
  }
  // opens the line that was asked for: a place, a region or a kind of trouble
  find(id) {
    this.goto = '';
    if (REGIONS[id]) this.S.sort = 'region';
    if (TROUBLES.some((t) => t.id === id)) this.S.sort = 'trouble';
    if (REGIONS[id] || TROUBLES.some((t) => t.id === id)) this.S.open.add(id);
    const r = this.rows.find((x) => x.id === id);
    if (r && this.rows.length > FLAT) {
      this.S.sort = 'region';
      this.S.open.add(r.region);
    }
    this.lines = city_lines(this.c, this.S).lines;
    const i = this.lines.findIndex((l) => (l.k === 'city' ? l.r.id : l.id) === id);
    this.list.set(this.lines);
    if (i >= 0) this.list.to(i - 3);
  }
  head() {
    const s = empire_sum(this.c, this.rows),
      many = this.rows.length > FLAT,
      old = old_count(this.c),
      key = JSON.stringify([s, this.S.sort, many, old]);
    if (key === this.topKey) return;
    this.topKey = key;
    const cell = (n, t, bad) => h('span' + (bad ? '.bad' : ''), {}, h('b', {}, n), ' ' + t),
      sort = (id, t) =>
        btn(t, 'oak', { picked: this.S.sort === id, n: 'sort-' + id }, () => {
          this.S.sort = id;
          this.list.to(0);
          this.draw();
        });
    fill(
      this.topEl,
      cell(s.n, s.n === 1 ? 'place' : 'places'),
      cell(big(s.people), 'people'),
      cell((s.gold > 0 ? '+' : '') + big(s.gold), 'gold a day', s.gold < 0),
      s.food < 60
        ? cell(s.food < 1 ? 'Under 1' : Math.floor(s.food), s.food < 2 ? 'day of food' : 'days of food', s.food < 3)
        : cell('', 'Food is growing'),
      cell(s.mood, 'mood', s.mood < 38),
      s.food < 3 ? btn('Buy food', 'brass', { n: 'cities-food' }, () => this.ui.page('world', 'trade:food')) : null,
      h(
        'div.ctsort',
        {},
        old ? btn(`Old buildings: ${old}`, 'oak', { n: 'cities-old', tip: 'All old buildings of your land, to make new or to keep' }, () => this.ui.page('kingdom', 'cities:old')) : null,
        many ? sort('trouble', 'What is wrong') : null,
        many ? sort('region', 'By region') : null,
        many ? sort('size', 'Largest first') : null,
      ),
    );
  }
  row(l, e) {
    const city = l.k === 'city',
      tick = city ? +this.S.tick.has(l.r.id) : this.ticked(l.ids);
    e.className = `ctrow ctg ${city ? 'city' : 'group'}${tick === 1 ? ' on' : ''}${l.deep ? ' deep' : ''}${l.wrong ? ' wide' : ''}`;
    fill(e, ...(city ? this.city(l.r, tick) : this.group(l, tick)));
  }
  // 1 all, 0 none, .5 some
  ticked(ids) {
    let n = 0;
    for (const id of ids) if (this.S.tick.has(id)) n++;
    return n === ids.length ? 1 : n ? 0.5 : 0;
  }
  tickBox(ids, on, n, name) {
    const b = h(
      'button.ctbox' + (on === 1 ? '.on' : on ? '.some' : ''),
      { type: 'button', 'data-n': n, 'aria-pressed': String(on === 1), 'aria-label': `Check ${name}` },
      h('i', {}, on === 1 ? '✓' : on ? '–' : ''),
    );
    b.tabIndex = -1;
    b.addEventListener('click', () => {
      for (const id of ids) on === 1 ? this.S.tick.delete(id) : this.S.tick.add(id);
      this.said = '';
      this.list.show();
      this.foot();
    });
    return b;
  }
  mood(n, d = 0) {
    return n === null
      ? h('span.num.soft', {}, '–')
      : h(
          'span.num' + (n < 38 ? '.ctbad' : ''),
          { 'data-tip': Math.abs(d) > 2 ? `On its way to ${n + d}` : undefined },
          h('b', {}, n),
          h('small' + (d > 2 ? '.up' : d < -2 ? '.down' : ''), {}, d > 2 ? ' ▲' : d < -2 ? ' ▼' : ' '),
        );
  }
  calm(u, lives = true) {
    const n = Math.round((1 - u) * 100);
    return lives ? h('span.num' + (n < 55 ? '.ctbad' : ''), {}, n) : h('span.num.soft', {}, '–');
  }
  city(r, tick) {
    const t = r.trouble,
      site = r.mood === null;
    return [
      this.tickBox([r.id], tick, 'tick-' + r.id, r.name),
      h(
        'button.ctopen',
        {
          type: 'button',
          'data-n': 'city-' + r.id,
          'data-tip': `Go to ${r.name}${r.role ? `. It is to ${ROLE[r.role]?.[0].toLowerCase()}.` : ''}`,
          onclick: () => this.visit(r.id),
        },
        ic(KIND[r.kind] || 'flag', 18),
        h('span', {}, r.name),
      ),
      site
        ? h('span.num.soft', {}, 'camp')
        : h(
            'span.num',
            { 'data-tip': Math.abs(r.grow) >= 0.5 ? `${r.grow > 0 ? '+' : ''}${r.grow.toFixed(1)} a day` : undefined },
            big(r.people),
            h('small' + (r.grow >= 0.5 ? '.up' : r.grow <= -0.5 ? '.down' : ''), {}, r.grow >= 0.5 ? ' ▲' : r.grow <= -0.5 ? ' ▼' : ' '),
          ),
      this.mood(r.mood, r.moodD),
      this.calm(r.unrest, !site),
      h('span.cut.soft', { 'data-tip': r.goods.length > 1 ? r.goods.join(', ') : undefined }, r.goods.join(', ') || '–'),
      h(
        'span.num' + (r.guard < r.need / 2 ? '.ctbad' : ''),
        { 'data-tip': `${n_many(r.guard, 'man stands', 'men stand')} here. ${r.need} would be a good guard.` },
        `${r.guard}/${r.need}`,
      ),
      h('span', { 'data-tip': RUN_TIP[r.run] }, RUN[r.run]),
      t
        ? h(
            'div.ctwrong' + (t.w >= 70 ? '.hi' : ''),
            {},
            h(
              'span.cut',
              { 'data-tip': t.all.length > 1 ? t.all.join('. ') + '.' : undefined },
              t.text,
              t.all.length > 1 ? h('small', {}, `, ${t.all.length - 1} more`) : null,
            ),
            t.fix
              ? btn(t.label, 'parch', { n: 'fix-' + r.id, tip: this.takes({ ids: [r.id], cmd: t.fix }).replace(/^: (.*)/, 'Takes $1') || undefined }, () => this.give([r.id], t.fix))
              : t.menu
                ? btn(t.label, 'parch', { n: 'fix-' + r.id }, () => this.choose(t.menu, [r.id]))
                : btn('Go there', 'parch', { n: 'fix-' + r.id }, () => this.visit(r.id)),
          )
        : h('span.soft', {}, '–'),
    ];
  }
  group(g, tick) {
    const fold = () => {
        this.S.open.has(g.id) ? this.S.open.delete(g.id) : this.S.open.add(g.id);
        this.draw();
      },
      name = h(
        'button.ctopen',
        { type: 'button', 'data-n': 'line-' + g.id, 'aria-expanded': String(g.open), onclick: fold },
        h('i.tri', {}, g.open ? '▾' : '▸'),
        h('span', {}, g.name[0].toUpperCase() + g.name.slice(1), g.wrong && g.n > 1 ? h('small', {}, '   ' + this.some(g.ids)) : null),
      ),
      box = this.tickBox(g.ids, tick, 'tickall-' + g.id, g.name);
    if (g.wrong)
      return [
        box,
        name,
        h(
          'div.ctwrong',
          {},
          h('span'),
          g.fix && g.n === 1
            ? btn(g.label + this.takes(g.fix), 'brass', { n: 'fixall-' + g.id }, () => this.give(g.fix.ids, g.fix.cmd))
            : g.fix
              ? btn(`${g.label} in ${g.fix.ids.length === g.n ? 'all' : g.fix.ids.length}${this.takes(g.fix)}`, 'brass', { n: 'fixall-' + g.id }, () =>
                  this.give(g.fix.ids, g.fix.cmd),
                )
              : g.menu
                ? btn(g.n === 1 ? g.label : `${g.label} for all`, 'brass', { n: 'fixall-' + g.id }, () => this.choose(g.menu, g.ids))
                : g.bad
                  ? btn(g.open ? 'Fold' : 'Show them', 'parch', { n: 'fixall-' + g.id }, fold)
                  : null,
        ),
      ];
    return [
      box,
      name,
      h('span.num', {}, big(g.people), h('small', {}, ' ')),
      this.mood(g.mood),
      this.calm(g.unrest),
      h('span.soft', {}, places(g.n)),
      h('span.num', {}, g.guard),
      h('span', { 'data-tip': RUN_TIP[g.run] }, RUN[g.run]),
      h(
        'div.ctwrong' + (g.bad >= 70 ? '.hi' : ''),
        {},
        h(
          'span.cut' + (g.troubles ? '' : '.soft'),
          {},
          g.troubles ? `${g.troubles} of ${g.n}: ${g.worst[0].toLowerCase()}${g.worst.slice(1)}` : 'All is well',
        ),
      ),
    ];
  }
  // the first names of a line, so that you know whom it is about without unfolding it
  some(ids) {
    const n = 3,
      L = ids.slice(0, ids.length === n + 1 ? n + 1 : n).map((id) => this.c.places.get(id).name);
    return L.join(', ') + (ids.length > L.length ? ` and ${ids.length - L.length} more` : '');
  }
  visit(id) {
    const pl = this.c.places.get(id),
      ui = this.ui;
    if (!pl) return;
    ui.closeMenu();
    this.k.fly(pl.p, 46);
    ui.hud.showPlace(id);
  }
  // ----- what to do with the ticked ones -----
  foot() {
    const ids = [...this.S.tick],
      n = ids.length,
      m = this.menu,
      opts = m && choices(this.c, m.what).map((o) => ({ ...o, a: this.k.ask({ do: 'many', ids: m.ids, cmd: o.cmd }) })),
      key = JSON.stringify([n, this.said, m, opts?.map((o) => [o.a.ok, o.a.why, Math.ceil(o.a.cost?.gold || 0), o.a.did, o.a.no?.length]), this.rows?.length]);
    if (key === this.footKey) return;
    this.footKey = key;
    const jobs = JOBS8.some((j) => j.city && is_open(this.c, j.id)),
      menu = (what, t) =>
        btn(t, 'oak', { picked: m?.what === what, n: 'many-' + what }, () =>
          this.menu?.what === what ? this.back() : this.choose(what, [...this.S.tick]),
        ),
      set = (L) => {
        this.S.tick = new Set(L);
        this.said = '';
        this.list.show();
        this.foot();
      };
    fill(
      this.bar,
      h(
        'div.say',
        { 'data-n': 'many-said' },
        this.said || (n ? `${places(n)} checked.` : this.rows?.length > 1 ? 'Check places to give one order to all of them.' : 'Villages and cities you take will be listed here.'),
      ),
      this.rows?.length > 1 && n < this.rows.length ? btn('Check all', 'oak', { n: 'tick-all' }, () => set(this.rows.map((r) => r.id))) : null,
      n ? btn('Uncheck', 'oak', { n: 'tick-none' }, () => ((this.menu = null), set([]))) : null,
      ...(n
        ? [
            jobs ? menu('run', 'Who runs them') : null,
            menu('tax', 'Tax'),
            menu('meals', 'Meals'),
            ids.some((id) => id !== seat_id(this.c)) ? menu('rule', 'Rule') : null,
            Object.keys(ROLES).length ? menu('role', 'Become') : null,
            menu('guard', 'Guards'),
          ]
        : []),
      m
        ? h(
            'div.ctmenu',
            { 'data-n': 'many-menu' },
            h(
              'div.row',
              {},
              h('h3.grow', {}, ASK[m.what]),
              h('span.it', {}, m.ids.length === 1 ? this.c.places.get(m.ids[0])?.name : places(m.ids.length)),
              btn('', 'parch', { ic: 'cross', icSize: 12, cls: 'sq.sm', tip: 'Close (Esc)', n: 'many-close' }, () => this.back()),
            ),
            ...opts.map((o) => {
              const gold = Math.ceil(o.a.cost?.gold || 0),
                b = btn('', 'parch', { off: !o.a.ok, n: `many-${m.what}-${o.n}` }, () => this.give(m.ids, o.cmd));
              b.append(
                h(
                  'span',
                  {},
                  o.t,
                  h('small', {}, o.small),
                  !o.a.ok || o.a.no?.length || gold
                    ? h(
                        'small',
                        {},
                        `${gold ? `${big(gold)} gold. ` : ''}${o.a.ok ? (o.a.no.length ? `Possible in ${o.a.did} of ${m.ids.length}.` : '') : o.a.why}`,
                      )
                    : null,
                ),
              );
              return b;
            }),
          )
        : null,
    );
  }
  choose(what, ids) {
    if (what === 'rule') ids = ids.filter((id) => id !== seat_id(this.c)); // that one is yours in any case
    this.menu = { what, ids };
    this.foot();
  }
  // what such an order takes now, on its button: ': 480 food'
  takes(fix) {
    const { place, ...x } = fix.cmd,
      r = this.k.ask({ do: 'many', ids: fix.ids, cmd: x }),
      L = Object.entries((r.ok && r.cost) || {}).filter(([, n]) => n >= 0.5);
    return L.length ? `: ${L.map(([g, n]) => `${Math.ceil(n - 1e-9)} ${g}`).join(', ')}` : '';
  }
  give(ids, cmd) {
    const { place, ...x } = cmd,
      r = this.k.act({ do: 'many', ids, cmd: x });
    this.ui.noteEl?.remove(); // the answer stands on the page itself
    this.said = r.why;
    if (r.ok) this.menu = null;
    this.draw();
  }
}
// how many places need you now, for the number on the door: only what cannot wait. Asked often, worked out once a second
let was = null;
const urgent = (c) => {
  const s = Math.floor(c.n / 20);
  if (was?.c !== c || was.s !== s) was = { c, s, n: empire_rows(c).filter((r) => r.trouble?.w >= 60).length };
  return was.n;
};
add_tab('kingdom', { id: 'cities', name: 'Cities', order: 10, badge: urgent, make: (ui, box, arg) => (/^old\b/.test(arg || '') ? new OldPage(ui, box, arg.slice(4)) : new Cities(ui, box, arg)) });
// the kingdom is headed by its ruler, face and name
heads.kingdom = (ui) => {
  const c = ui.game.camp.c,
    p = ruler(c);
  if (!p) return null;
  const f = ui.folk.pics.pic(p, { size: 46 });
  f.classList.add('pgface');
  return [f, h('h1.grow', {}, `${the(p)}, ${age(c, p)}`)];
};
