// Kingdom > Cities > Old buildings: everything of an older age in all your places, with its price. All at once, a place at once, one kind, or kept as it is for ever.
// 'kingdom:cities:old' or 'kingdom:cities:old:<place>' (opened there). Rules: sim/growth.js, orders modernize and keep_old.
import { h, btn, ic, fill } from '../dom.js';
import { Rows } from './pages.js';
import { old_buildings, old_price, old_state, era_name } from '../../sim/growth.js';
import { era_of, kind_of, is_fort } from '../../sim/upgrade.js';
import { Defs } from '../../sim/defs.js';

const ROW = 44,
  GOODS = ['gold', 'wood', 'stone'],
  FORT = 'Walls, towers, gates',
  CSS = `
.pgbody.op { display:flex; flex-direction:column; gap:9px; overflow:hidden; color:var(--cream); }
.op .optop { flex:none; display:flex; align-items:center; gap:14px; min-height:44px; font-size:17px; } .op .optop h2 { color:var(--gold); font-size:23px; } .op .opsheet { flex:1; min-height:0; display:flex; flex-direction:column; padding:8px 8px 10px 14px; } .op .opsheet::before { filter:none; } .op .opsheet .vrows { flex:1; min-height:0; overflow:auto; }
.oprow { display:grid; grid-template-columns:minmax(190px,1.1fr) minmax(170px,1.3fr) 270px 250px; gap:0 12px; align-items:center; border-bottom:1px solid rgba(110,70,30,.25); font-size:16px; } .oprow.kind { padding-left:26px; } .oprow:not(.kind) { background:rgba(110,70,30,.13); }
.oprow > * { min-width:0; } .oprow .opname { all:unset; cursor:pointer; box-sizing:border-box; height:${ROW - 1}px; display:flex; align-items:center; gap:8px; font:700 17px/1.1 Palatino,serif; color:var(--ink); } .oprow .opname:hover { color:#7a3a08; } .oprow .opname i { width:14px; font-style:normal; } .oprow .soft { color:var(--ink2); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.opcost { display:flex; gap:12px; font-variant-numeric:tabular-nums; } .opcost > span { display:inline-flex; align-items:center; gap:4px; } .opcost .lack { color:var(--red); } .oprow .opbtns { display:flex; gap:7px; justify-content:flex-end; padding-right:6px; } .oprow .k { min-height:32px; padding:3px 11px 4px; font-size:15px; }
.op .opfoot { flex:none; min-height:24px; font-size:16px; }
`;
let dressed = false,
  was = new WeakMap(); // game -> { t, n }
const mine = (c) => c._list().filter((q) => q.owner === 'you' && q.kind !== 'site'),
  num = (n) => Math.round(n).toLocaleString('en-US');
// how many in all your land; asked while a page is open, worked out again when the clock has moved or something was ordered
export function old_count(c) {
  if (c.age < 2) return 0;
  let w = was.get(c);
  if (w?.t !== c.n) was.set(c, (w = { t: c.n, n: mine(c).reduce((n, q) => n + old_price(c, q).n, 0) }));
  return w.n;
}
const old_name = (k) => (k === 'wall' ? FORT : k === 'keep' ? 'The keep' : Defs.HOUSE[k]?.name || k);

const new_name = (k, era) => {
  const t = era_name(k, era);
  return t === era_name(k, 0) ? 'New walls and roof, the same work' : `becomes: ${t}`;
};

export class OldPage {
  constructor(ui, box, at = '') {
    if (!dressed) document.head.append(h('style', {}, CSS));
    dressed = true;
    this.ui = ui;
    this.k = ui.game.camp;
    this.c = this.k.c;
    this.box = box;
    this.open = new Set(at ? [at] : []);
    this.said = '';
    box.classList.add('op');
    this.topEl = h('div.optop');
    this.list = new Rows(ROW, (l) => JSON.stringify(l), (l, e) => this.row(l, e), 'old-list');
    this.foot = h('div.opfoot', { 'data-n': 'old-said' });
    box.append(this.topEl, h('div.opsheet.sheet', {}, this.list.el), this.foot);
    this.at = at;
  }
  close() {
    this.box.classList.remove('op');
  }
  back() {
    this.ui.page('kingdom', 'cities');
    return true;
  }
  draw(now) {
    const { c } = this,
      key = c.n;
    if (!now && key === this.was) return;
    this.was = key;
    const P = [],
      all = { n: 0, cost: { gold: 0, wood: 0, stone: 0 } };
    let houses = 0;
    for (const pl of mine(c)) {
      const o = old_buildings(c, pl);
      houses += o.houses;
      if (!o.n) continue;
      const p = old_price(c, pl);
      all.n += p.n;
      for (const g of GOODS) all.cost[g] += p.cost[g];
      P.push({ pl, o, p });
    }
    P.sort((a, b) => (b.pl.id === this.at) - (a.pl.id === this.at) || b.p.n - a.p.n || (a.pl.id < b.pl.id ? -1 : 1));
    if (P.length === 1) this.open.add(P[0].pl.id);
    const L = [];
    for (const { pl, o, p } of P) {
      const open = this.open.has(pl.id),
        S = pl.store,
        line = (x, q) => ({ ...x, id: pl.id, n: q.n, hurt: q.hurt, can: q.can, cost: q.cost, lack: GOODS.filter((g) => q.cost[g] > S[g]) });
      L.push(line({ name: pl.name, open, kinds: Object.keys(o.kinds) }, p));
      if (open) for (const k in o.kinds) L.push(line({ kind: k }, old_price(c, pl, [k])));
    }
    fill(
      this.topEl,
      btn('Back', 'oak', { ic: 'left', icSize: 14, n: 'old-back' }, () => this.back()),
      h('h2', {}, 'Old buildings'),
      h('span.grow', {}, all.n ? `${num(all.n)} in ${P.length === 1 ? 'one place' : P.length + ' places'}.` : 'None. Everything is new, or stays as you wished.'),
      all.n ? this.price(all.cost) : null,
      all.n ? btn('Make all new', 'brass', { n: 'old-all' }, () => this.make(P.map((x) => [x.pl.id, Object.keys(x.o.kinds)]))) : null,
    );
    // whole rows only: no button is cut by the lower edge
    const box = this.list.el.parentElement.clientHeight - 18;
    if (box > ROW) this.list.el.style.maxHeight = Math.floor(box / ROW) * ROW + 'px';
    this.list.set(L);
    this.foot.textContent = this.said || (houses ? `${houses === 1 ? '1 old house changes by itself' : `${num(houses)} old houses change by themselves`}, when people are content and there is wood and stone.` : 'Houses change by themselves. The old town around the keep stays as it is.');
  }
  price(cost, lack = []) {
    return h('span.opcost', {}, ...GOODS.filter((g) => cost[g]).map((g) => h('span' + (lack.includes(g) ? '.lack' : ''), {}, ic(g, 17), num(cost[g]))));
  }
  row(l, e) {
    const { c } = this,
      make = (kinds, n) =>
        btn(l.can < l.n && l.can ? `New: ${l.can} of ${l.n}` : 'Make new', 'brass', { n, off: !l.can, tip: l.can ? undefined : !l.n ? 'Mend them first' : `Not enough ${l.lack.join(' and ')} there` }, () => this.make([[l.id, kinds]]));
    e.className = 'oprow' + (l.kind ? ' kind' : '');
    if (l.kind)
      return void fill(
        e,
        h('span', {}, `${num(l.n + l.hurt)} \u00d7 ${old_name(l.kind)}`),
        h('span.soft', {}, l.hurt ? `${num(l.hurt)} broken: mend them first` : l.kind === 'wall' ? 'Stronger, in the way of this age' : new_name(l.kind, era_of(c, 'you'))),
        this.price(l.cost, l.lack),
        h('div.opbtns', {}, l.kind === 'keep' ? null : btn('Keep them', 'parch', { n: `old-keep-${l.id}-${l.kind}`, tip: 'They stay as they are, whatever the age' }, () => this.keep(l)), make([l.kind], `old-new-${l.id}-${l.kind}`)),
      );
    fill(
      e,
      h(
        'button.opname',
        {
          type: 'button',
          'data-n': 'old-place-' + l.id,
          onclick: () => {
            this.open.has(l.id) ? this.open.delete(l.id) : this.open.add(l.id);
            this.draw(true);
          },
        },
        h('i', {}, l.open ? '\u25be' : '\u25b8'),
        l.name,
      ),
      h('span.soft', {}, `${num(l.n)} old: ${l.kinds.map((k) => old_name(k).toLowerCase()).join(', ')}`),
      this.price(l.cost, l.lack),
      h('div.opbtns', {}, make(l.kinds, 'old-new-' + l.id)),
    );
  }
  tell(t) {
    this.ui.noteEl?.remove(); // the answer stands on the page itself
    this.said = t;
    was = new WeakMap();
    this.draw(true);
  }
  // L = [[place, kinds]]: as many as the stores can pay
  make(L) {
    let n = 0,
      of = 0,
      why = '';
    for (const [place, kinds] of L)
      for (const kind of kinds) {
        const r = this.k.act({ do: 'modernize', place, kind }, true);
        if (r.ok) {
          n += r.n;
          of += r.of;
        } else why ||= r.why;
      }
    this.ui.game.sound.play(n ? 'hammer1' : 'no', 0.5);
    this.tell(!n ? why : `The builders begin with ${num(n)}${n === 1 ? ' building' : ' buildings'}.${n < of || why ? ` The rest waits: ${why ? why.charAt(0).toLowerCase() + why.slice(1) : 'the storehouse cannot pay for more now.'}` : ''}`);
  }
  keep(l) {
    const { c } = this;
    let n = 0;
    for (const q of c.land.at_place(l.id))
      if (old_state(c, q) === 'old' && (l.kind === 'wall' ? is_fort(q) : kind_of(q) === l.kind) && this.k.act({ do: 'keep_old', id: q.id, on: true }, true).ok) n++;
    this.tell(n ? `${n === 1 ? 'It stays as it is' : `${num(n)} stay as they are`}, whatever the age. The card can undo this.` : 'Not now.');
  }
}
