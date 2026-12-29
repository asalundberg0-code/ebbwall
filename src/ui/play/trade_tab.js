// World > Trade: every good in one table (have, a day, how long it lasts, price, who sells) with buttons to buy and sell; beside it what your people enjoy, and the kings you trade with.
// 'world:trade:<good>' opens at that good. docs/full/play.md 5.2; the rules are orders trade (campaign.js) and buy_key (goods.js).
import { h, btn, ic, fill, good_icon } from '../dom.js';
import { add_tab, Rows } from './pages.js';
import { GOODS, stands } from '../../sim/city.js';
import { Defs } from '../../sim/defs.js';
import { flow_all } from '../../sim/explain.js';
import { buy_price, sell_price, sales_left } from '../../sim/research.js';
import { KEYS, KEY_GOODS } from '../../sim/goods_table.js';
import { comforts_of, sellers, name_of, key_room, key_most, deposits_of, missed } from '../../sim/goods.js';
import { rel, pact_gold } from '../../sim/power/relations.js';
import { KINGDOMS } from '../../sim/power/kingdoms.js';
import { seat } from '../../sim/seat.js';

const ROW = 42,
  MOST = 1e6,
  AMOUNTS = [10, 50, 200, 1000, MOST];
const CSS = `
.pgbody.tt2 { display:grid; grid-template-columns:minmax(0,1fr) 304px; gap:12px; overflow:hidden; color:var(--cream); }
.tt2 .sheet { display:flex; flex-direction:column; min-height:0; padding:10px 10px 12px 16px; } .tt2 .sheet::before { filter:none; }
.tt2 .tttop { flex:none; display:flex; align-items:center; gap:7px; font-size:16px; min-height:38px; padding-right:8px; } .tt2 .tttop b { font-size:20px; } .tt2 .tttop .k { min-height:32px; min-width:46px; padding:3px 10px 4px; }
.tt2 .ttg { display:grid; grid-template-columns:26px minmax(112px,1fr) 64px 76px 88px minmax(140px,1.25fr) 112px 104px; gap:0 9px; align-items:center; }
.tt2 .tthead { flex:none; height:26px; font:italic 14.5px/1 Palatino,serif; color:var(--ink2); border-bottom:1.5px solid rgba(110,70,30,.55); }
.tt2 .ttrow { border-bottom:1px solid rgba(110,70,30,.25); font-size:16px; white-space:nowrap; } .tt2 .ttrow.on { background:rgba(196,140,44,.26); } .tt2 .ttrow > * { min-width:0; } .tt2 .ttrow .wide { grid-column:6 / 9; } .tt2 .ttrow > b { font-size:17px; } .tt2 .ttrow .k { min-height:31px; padding:2px 6px 3px; font-size:14px; }
.tt2 .ttg > :nth-child(6) { padding-left:8px; } .tt2 .num { text-align:right; text-decoration:none; cursor:default; font-variant-numeric:tabular-nums; } .tt2 .up { color:#33500c; } .tt2 .down { color:#7a1a10; font-weight:700; } .tt2 .soft { color:var(--ink2); } .tt2 .cut { overflow:hidden; text-overflow:ellipsis; } .tt2 small { font-size:14px; }
.tt2 .ttkey { width:22px; height:22px; box-sizing:border-box; border:1.5px solid #6b4420; border-radius:50%; display:grid; place-items:center; font:700 14px/1 Palatino,serif; background:#fff6dd; }
.tt2 .ttsay { flex:none; min-height:22px; padding-top:8px; font-size:15.5px; line-height:1.2; }
.tt2 .ttside { overflow-y:auto; scrollbar-width:thin; gap:4px; padding-right:14px; } .tt2 .ttside h3 { margin-top:8px; } .tt2 .ttside h3:first-child { margin-top:0; } .tt2 .ttside > .it { font-size:14.5px; line-height:1.2; }
.tt2 .tttreat { display:grid; grid-template-columns:minmax(0,1fr) 62px 44px; gap:8px; align-items:center; font-size:15.5px; line-height:1.25; } .tt2 .ttcov { height:9px; border:1px solid #6b4a26; background:#c6ab7c; } .tt2 .ttcov i { display:block; height:100%; background:#5f7d35; } .tt2 .ttside .k { justify-content:flex-start; min-height:32px; font-size:14.5px; }
`;
let dressed = false;
const dress = () => {
  if (dressed) return;
  dressed = true;
  document.head.append(h('style', {}, CSS));
};
const signed = (n) =>
    Math.abs(n) < 0.05
      ? '0'
      : `${n > 0 ? '+' : '−'}${Math.abs(n) < 10 ? Math.abs(n).toFixed(1).replace(/\.0$/, '') : Math.round(Math.abs(n)).toLocaleString('en-US')}`,
  whole = (n) => Math.floor(n).toLocaleString('en-US');

// where you can buy and sell the four plain goods: the first place with a market
export const market_of = (c) => c._list().find((pl) => pl.owner === 'you' && !pl.siege && stands(c, pl).n.market)?.id || '';
// the table as plain data: [{ id, name, key, have, room, day, use, lasts, price, sell, who, from, n }]
export function trade_rows(c) {
  const S = c.vault?.store || seat(c).store,
    f = flow_all(c),
    out = [];
  for (const k of GOODS)
    if (k !== 'gold')
      out.push({
        id: k,
        name: k[0].toUpperCase() + k.slice(1),
        have: S[k],
        day: f[k],
        lasts: f[k] < -0.05 ? S[k] / -f[k] : Infinity,
        price: buy_price(c, k) * (k === 'food' && c.season === 3 ? 1.4 : 1),
        sell: sell_price(c, k) * (k === 'food' && c.season === 3 ? 1.4 : 1),
        who: 'Your market',
      });
  const V = c.vault?.keys || {},
    now = new Set([...Object.keys(KEYS).filter((k) => KEYS[k].age <= c.age), ...KEY_GOODS[c.age], ...Object.keys(V).filter((k) => V[k] >= 1)]);
  for (const k of now) {
    const L = sellers(c, k),
      s = c.vault?.sum?.keys?.[k] || { got: 0, use: 0 },
      day = s.got - s.use;
    out.push({
      id: k,
      name: name_of(k),
      key: true,
      have: V[k] || 0,
      day,
      lasts: day < -0.05 ? (V[k] || 0) / -day : Infinity,
      price: L[0]?.price || 0,
      who: L.length ? L[0].name : '',
      more: L.length - 1,
      from: L[0]?.id || '',
      n: L[0]?.n || 0,
      use: KEYS[k]?.use || 'For the huge project of this age',
      mine: deposits_of(c).filter((d) => d.key === k),
    });
  }
  return out;
}

let amount = 10;
class Trade {
  constructor(ui, box, arg) {
    dress();
    this.ui = ui;
    this.k = ui.game.camp;
    this.c = this.k.c;
    this.at = arg || '';
    this.said = '';
    this.box = box;
    box.classList.add('tt2');
    this.topEl = h('div.tttop');
    this.sayEl = h('div.ttsay', { 'data-n': 'trade-said' });
    this.side = h('div.sheet.ttside');
    this.list = new Rows(
      ROW,
      (r) => r.key_,
      (r, e) => this.row(r, e),
      'trade-list',
    );
    const H = (t, n) => h('span' + (n ? '.num' : ''), {}, t);
    this.top_ = h('div.tthead.ttg', {}, H(''), H('Good'), H('You have', 1), H('A day', 1), H('Lasts', 1), H('Who sells it'), H(''), H(''));
    box.append(h('div.sheet', {}, this.topEl, this.top_, this.list.el, this.sayEl), this.side);
  }
  close() {
    this.box.classList.remove('tt2');
  }
  back() {
    return false;
  }
  draw() {
    const c = this.c,
      gold = c.vault?.store.gold ?? seat(c).store.gold,
      market = market_of(c),
      rows = trade_rows(c);
    for (const r of rows) {
      // as many as are chosen, or as many as can be had today
      const most = r.key ? key_most(c, r.id, amount) : Math.floor(gold / r.price),
        few = amount === MOST ? 10 : amount;
      r.buy = r.key
        ? { do: 'buy_key', key: r.id, n: most || Math.min(few, r.n), from: 'any' }
        : { do: 'trade', place: market, good: r.id, n: Math.min(amount, most) || few };
      r.off = r.key ? (r.n > 0 ? '' : 'Nobody sells it now.') : market ? '' : 'Build a market first.';
      r.no = r.off || this.why(r.buy);
      if (!r.key) {
        r.give = { do: 'trade', place: market, good: r.id, n: -(Math.min(amount, Math.floor(r.have), Math.floor(sales_left(c) / r.sell)) || few) };
        r.keep = r.off || this.why(r.give);
      }
      r.key_ = JSON.stringify([
        r.have | 0,
        signed(r.day),
        r.lasts > 60 ? 99 : Math.floor(r.lasts),
        r.price.toFixed(1),
        r.who,
        r.more,
        r.n,
        r.no,
        r.keep,
        this.at === r.id ? [r.buy.n, r.give?.n] : 0,
        amount,
        this.at === r.id,
        r.mine?.length,
      ]);
    }
    this.rows = rows;
    // at first sight one good is in hand (the one that runs out first); press another line to trade it
    if (!globalThis.unfold && !rows.some((r) => r.id === this.at && !r.off)) {
      this.at = [...rows].filter((r) => !r.off).sort((a, b) => a.lasts - b.lasts)[0]?.id || this.at;
      this.went = true;
    }
    const top = JSON.stringify([whole(gold), amount, !!market]);
    if (top !== this.topKey) {
      this.topKey = top;
      fill(
        this.topEl,
        ic('gold', 22),
        h('b', {}, whole(gold)),
        h('span.grow', {}, 'gold'),
        market
          ? null
          : btn('Build a market', 'brass', { n: 'trade-market', tip: 'Without a market nobody buys or sells food, wood, stone and iron.' }, () =>
              this.ui.go('build:work:market'),
            ),
        h('span', {}, 'Buy or sell'),
        ...AMOUNTS.map((n) =>
          btn(n === MOST ? 'Most' : String(n), 'parch', { picked: n === amount, n: 'amount-' + (n === MOST ? 'most' : n), tip: n === MOST ? 'As much as can be bought or sold today' : undefined }, () => {
            amount = n;
            this.draw();
          }),
        ),
      );
    }
    this.list.set(rows);
    this.top_.style.paddingRight = this.list.el.offsetWidth - this.list.el.clientWidth + 'px'; // as wide as the bar to scroll with
    if (this.at && !this.went) this.list.to(rows.findIndex((r) => r.id === this.at) - 3);
    this.went = true;
    const at = rows.find((r) => r.id === this.at);
    this.sayEl.textContent =
      this.said ||
      (at?.use
        ? `${at.name}: ${at.use}.`
        : market || rows.some((r) => !r.off)
          ? 'The number in parentheses is the gold for the whole deal.'
          : 'Traders come as soon as there is a market.');
    this.people();
  }
  why(cmd) {
    const a = this.k.ask(cmd);
    return a.ok ? '' : a.why || 'Not now.';
  }
  row(r, e) {
    e.className = 'ttrow ttg' + (this.at === r.id ? ' on' : '');
    e.dataset.n = 'good-' + r.id;
    const n = r.buy.n,
      ns = -(r.give?.n || 0),
      asked = r.off ? null : this.k.ask(r.buy), // what the seller really asks
      buy = Math.ceil((asked?.ok && asked.cost?.gold) || r.price * n),
      sell = Math.floor((r.sell || 0) * ns),
      act = (cmd) => {
        const a = this.k.act(cmd);
        this.ui.noteEl?.remove();
        this.at = r.id;
        if (a.ok) this.ui.game.sound.play('coin', 0.6);
        const g = cmd.n < 0 ? sell : Math.ceil(a.cost?.gold || buy);
        this.said = a.ok ? `${cmd.n < 0 ? 'Sold' : 'Bought'} ${Math.abs(cmd.n)} ${r.name.toLowerCase()} for ${g} gold.${cmd.do === 'buy_key' && / dearer/.test(asked?.why || '') ? ' Each load makes the dealer dearer. A day later he forgets.' : ''}` : a.why;
        this.draw();
      },
      tip = r.use ? `${r.use}.${r.mine.length ? ` You know a deposit at ${r.mine[0].place.name}.` : ''}` : undefined;
    const hand = globalThis.unfold || this.at === r.id;
    e.onclick = (ev) => {
      if (globalThis.unfold || r.off || ev.target.closest('button')) return;
      this.at = r.id;
      this.draw();
    };
    // the buttons are there as soon as the pointer is on the line, so one press buys
    e.onpointerenter = () => {
      if (globalThis.unfold || r.off || this.at === r.id) return;
      this.at = r.id;
      this.said = '';
      this.draw();
    };
    e.style.cursor = r.off ? '' : 'pointer';
    fill(
      e,
      ic(good_icon(r.id), r.key ? 22 : 24),
      h('b.cut', { 'data-tip': tip }, r.name),
      h('span.num', { 'data-tip': r.key ? `Room for ${key_room(this.c)}` : undefined }, whole(r.have)),
      h('span.num' + (r.day > 0.05 ? '.up' : r.day < -0.05 ? '.down' : ''), {}, signed(r.day)),
      r.lasts === Infinity || r.lasts > 60
        ? h('span.num.soft', {}, '–')
        : h(
            'span.num' + (r.lasts < 3 ? '.down' : ''),
            {},
            r.lasts < 1 ? 'under 1 day' : `${Math.floor(r.lasts)} ${Math.floor(r.lasts) === 1 ? 'day' : 'days'}`,
          ),
      h('span.cut' + (r.off ? '.wide.soft' : r.who ? '' : '.soft'), {}, r.off || r.who, r.more > 0 ? h('small.soft', {}, `, ${r.more} more`) : null),
      r.off || !hand
        ? null
        : btn(`Buy ${n} (${buy})`, 'brass', { off: !!r.no, tip: r.no || (r.key && asked?.why) || `${n} ${r.name.toLowerCase()} for ${buy} gold.`, n: 'buy-' + r.id }, () =>
            act(r.buy),
          ),
      r.off || r.key || !hand
        ? null
        : btn(
            `Sell ${ns} (${sell})`,
            'parch',
            { off: !!r.keep, tip: r.keep || `${ns} ${r.name.toLowerCase()} for ${sell} gold.`, n: 'sell-' + r.id },
            () => act(r.give),
          ),
    );
  }
  // what your people enjoy, and the kings you trade with
  people() {
    const c = this.c,
      T = comforts_of(c),
      miss = missed(c),
      P = [...c.lords.values()]
        .filter((l) => l.alive !== false && rel(c, 'you', l.id).met)
        .map((l) => ({ id: l.id, name: KINGDOMS[l.id]?.name || l.name, on: (rel(c, 'you', l.id).pact.trade || 0) > c.t })),
      on = P.filter((p) => p.on),
      off = P.filter((p) => !p.on),
      G = pact_gold(c, 'you'),
      key = JSON.stringify([T.map((t) => [t.id, Math.round(t.cover * 20), t.shut]), miss, P, Math.round(G.n)]);
    if (key === this.sideKey) return;
    this.sideKey = key;
    const treat = (t) =>
        h(
          'div.tttreat',
          {
            'data-tip': t.shut
              ? `${t.shut} keeps it back.`
              : `Enough for ${Math.round(t.cover * 100)}% of your people. From ${t.from.map((f) => f.name).join(', ')}.`,
          },
          h('span.cut', {}, t.name),
          h('span.ttcov', {}, h('i', { style: `width:${Math.round(t.cover * 100)}%` })),
          h('span.num' + (t.shut ? '.down' : '.up'), {}, t.shut ? 'shut' : `+${t.mood.toFixed(1).replace(/\.0$/, '')}`),
        ),
      part = (kind, title) => {
        const L = T.filter((t) => t.kind === kind);
        return [
          h('h3', {}, title),
          ...L.slice(0, 5).map(treat),
          L.length > 5
            ? h('div.it', {}, `And ${L.length - 5} more kinds. Five count for the mood.`)
            : L.length
              ? null
              : h('div.it', {}, 'None yet. Villages, special places and trade bring them.'),
        ];
      },
      go = (p, x) => btn(p.name, 'parch', { n: 'king-' + p.id, tip: x }, () => this.ui.page('world', `kings:${p.id}:talk:trade`));
    fill(
      this.side,
      ...part('food', 'Treats, and the mood they give'),
      ...part('good', 'In the shops, with mood'),
      miss ? h('div.down', {}, `People ask for ${name_of(miss).toLowerCase()} now.`) : null,
      h('h3', {}, 'Trade pacts'),
      on.length
        ? h('div.it', {}, `They bring ${Math.round(G.n)} gold a day, and foods and goods of their land.`)
        : h('div.it', {}, P.length ? 'None yet. A pact brings gold for both, and foods and goods of their land.' : 'You have met no other king yet.'),
      !globalThis.unfold && P.length && !this.kingsOpen
        ? btn('Talk to a king', 'parch', { n: 'trade-kings' }, () => ((this.kingsOpen = true), (this.sideKey = ''), this.people()))
        : [
            ...on.map((p) => go(p, 'You trade with them. Talk to them.')),
            off.length ? h('div.it', {}, 'You could ask:') : null,
            ...off.map((p) => go(p, 'Offer a trade pact.')),
          ],
    );
  }
}
add_tab('world', { id: 'trade', name: 'Trade', order: 30, make: (ui, box, arg) => new Trade(ui, box, arg) });
