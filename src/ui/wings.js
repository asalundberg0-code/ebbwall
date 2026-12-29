// Your army: how much of it guards and how much goes out to fight, every guard and every field army with what it does now, and what the next attacks take.
import { n_many } from '../sim/leaf.js';
import { h, btn, ic, rule, fill } from './dom.js';
import { PIC, cap, many } from './opt.js';
import { menRow } from './war.js';
import { wings, force_now, attacks, force_of, split, wanted_men, guard_need, free_men, guard_name, rank_word, resting, NAMES } from '../sim/wings.js';
import { count, plural } from '../sim/city.js';
import { range10 } from '../sim/scry.js';

const CSS = `
.apage { width:min(1190px,calc(100vw - 72px)); min-height:min(640px,calc(100vh - 90px)); } .apage .atop { align-self:stretch; gap:10px; } .apage .atop h1 { margin:0; text-align:left; font-size:32px; }
.asplit { align-self:stretch; padding:12px 18px 13px; display:grid; grid-template-columns:auto 1fr; gap:4px 26px; align-items:center; font-size:16px; line-height:1.25; } .asplit .sl { display:flex; align-items:center; gap:9px; } .asplit .sl b { font-size:17px; } .asplit input { width:230px; } .asplit .big1 { font:700 20px/1.2 Palatino,serif; }
.acols { align-self:stretch; flex:1; display:grid; grid-template-columns:1fr 1fr; gap:11px; min-height:0; } .acol { padding:12px 15px 12px; display:flex; flex-direction:column; gap:5px; min-width:0; } .acol h3 { margin:0; }
.wing { display:grid; grid-template-columns:1fr auto; gap:1px 10px; text-align:left; font:400 15px/1.2 Palatino,serif; color:var(--ink); padding:5px 9px 6px; border:1px solid rgba(110,70,30,.35); border-radius:5px; background:rgba(255,246,220,.35); cursor:pointer; } .wing:hover { background:rgba(255,250,230,.8); } .wing b { font-size:16.5px; } .wing .n { text-align:right; white-space:nowrap; } .wing .t { grid-column:1/3; } .wing .t.bad { color:#7a1a10; } .wing .u { grid-column:1/3; } .wing .rk { font-size:14px; color:var(--ink2); margin-left:8px; }
.atk { font-size:15px; line-height:1.22; padding:4px 0 5px; border-top:1px solid rgba(110,70,30,.3); } .atk b { font-size:16px; } .guardsay { color:#ffc4ae; font-size:14.5px; line-height:1.2; }
@media (max-height:800px) { .tray.many:has([data-n="march-out"]) .raise { margin:-3px 0; } .tray.many:has([data-n="march-out"]) { gap:5px; padding-top:8px; padding-bottom:8px; } .tray.many:has([data-n="march-out"]) h3 { font-size:18px; margin:0; } .tray.many:has([data-n="march-out"]) .info { min-height:0 !important; line-height:1.15; } }
@media (max-height:840px) { .panel.sheet.col { padding:10px 17px 12px; gap:6px; } .apage { padding:14px 18px 15px !important; gap:9px !important; } .acol { padding:9px 13px 10px; gap:4px; } .wing { padding:3px 9px 4px; font-size:14.5px; } .asplit { padding:9px 16px 10px; } }
`;
let styled = false;
const style = () => {
  if (!styled) {
    styled = true;
    document.head.append(h('style', {}, CSS));
  }
};
const men = (n) => `${n} ${n === 1 ? 'man' : 'men'}`;

export class ArmyPage {
  constructor(ui, box) {
    style();
    this.ui = ui;
    this.box = box;
    this.k = ui.game.camp;
    this.at = 0;
    this.say = '';
    box.classList.add('apage');
    this.draw();
  }
  get c() {
    return this.k.c;
  }
  set(a) {
    a = Math.max(0, Math.min(100, a));
    if (a === force_of(this.c)) return;
    const r = this.k.act({ do: 'council', what: 'force', attack: a }, true);
    this.say = r.ok ? '' : r.why;
    this.ui.game.sound.play(r.ok ? 'click' : 'no', 0.5);
    this.draw();
  }
  // what a choice would mean, before it is made
  means(a) {
    const c = this.c,
      K = c.council,
      F = split(
        { __proto__: c, council: { ...K, orders: K?.orders || [], off: K?.off || {}, seat: K?.seat || {}, force: { attack: a } } },
        Math.max(1, wanted_men(c)),
      );
    return F;
  }
  words(a) {
    const F = this.means(a),
      P = this.c.mine().length;
    return `${men(F.G)} guard your ${P === 1 ? 'home' : `${n_many(P, 'place')}`}, ${F.F} can go and fight.`;
  }
  show(w) {
    const k = this.k,
      c = this.c;
    this.ui.closeMenu();
    if (w.army) return k.pick(w.army, true);
    const pl = c.places.get(w.place);
    if (pl) {
      k.fly(pl.p, pl.kind === 'site' ? 30 : 48);
      this.ui.say(`${w.name}, ${men(w.men)}. ${w.text}`);
    }
  }
  row(w, tight) {
    const short = /^(?!Resting .*ready).*(Needs|Nobody guards|No men yet)/.test(w.text) || w.state === 'fight';
    const e = h(
      'button.wing',
      { type: 'button', 'data-n': 'wing-' + w.id, 'data-tip': 'Show it on the map' },
      h('span', {}, h('b', {}, w.name), w.rank ? h('span.rk', {}, rank_word(w.rank)) : null),
      h('span.n', {}, h('b', {}, w.men), w.want > w.men ? ` of ${w.want} wanted` : w.men === 1 ? ' man' : ' men'),
      w.kind === 'field' && w.men && !tight
        ? h('span.u', {}, menRow(w.army ? this.c.armies.get(w.army) : this.c.places.get(w.base) || {}, w.units))
        : null,
      h('span.t' + (short ? '.bad' : ''), {}, w.text),
    );
    e.tabIndex = -1;
    e.addEventListener('click', () => this.show(w));
    return e;
  }
  // first with everything; if that is too much for the screen, fewer guards on a page, then the field armies without their kinds
  draw() {
    const at = this.at;
    for (let i = 0; i < 9; i++) {
      this.at = at;
      this.paint(i);
      if (this.box.offsetHeight <= innerHeight - 28) return;
    }
  }
  paint(less) {
    const c = this.c,
      L = wings(c),
      N = force_now(c, L),
      A = force_of(c),
      F = L.filter((w) => w.kind === 'field'),
      G = L.filter((w) => w.kind === 'guard'),
      low = innerHeight < 840,
      per = Math.max(3, Math.floor((innerHeight - (low ? 292 : 318)) / (low ? 47 : 53)) - less),
      tight = less > 1,
      pages = Math.ceil(G.length / per),
      seat = c.council?.seat?.general,
      T = attacks(c);
    this.at = Math.max(0, Math.min(this.at, pages - 1));
    const line = h('div.big1', { 'data-n': 'force-say' }, this.words(A)),
      sl = h('input', { type: 'range', min: 0, max: 100, step: 10, 'data-n': 'force', 'aria-label': 'How much of the army is for attack' });
    sl.value = A;
    sl.style.setProperty('--v', A + '%');
    sl.tabIndex = -1;
    const num = h('b', {}, `${A} of 100`);
    sl.addEventListener('input', () => {
      sl.style.setProperty('--v', sl.value + '%');
      num.textContent = `${sl.value} of 100`;
      line.textContent = this.words(+sl.value);
    });
    sl.addEventListener('change', () => {
      sl.blur();
      this.set(+sl.value);
    });
    fill(
      this.box,
      h(
        'div.row.atop',
        {},
        h('h1.grow', {}, 'Your army'),
        btn('Council', 'oak', { n: 'army-council', tip: 'Who runs what (0)' }, () => this.ui.openCouncil()),
        btn('', 'oak', { ic: 'cross', icSize: 14, cls: 'sq', tip: 'Close (Esc)', n: 'army-close' }, () => this.ui.closeMenu()),
      ),
      h('div', { style: 'align-self:stretch' }, rule()),
      h(
        'div.sheet.asplit',
        {},
        h(
          'div.sl',
          {},
          h('b', {}, 'Defense'),
          btn('', 'parch', { ic: 'minus', icSize: 12, cls: 'sq.sm', off: A <= 0, n: 'force-less' }, () => this.set(A - 10)),
          sl,
          btn('', 'parch', { ic: 'plus', icSize: 12, cls: 'sq.sm', off: A >= 100, n: 'force-more' }, () => this.set(A + 10)),
          h('b', {}, 'Attack'),
        ),
        line,
        h('div', { style: 'text-align:center' }, 'For attack: ', num),
        h(
          'div',
          {},
          `Now ${N.guard} guard and ${N.field} are in field armies. ${seat ? 'Your general moves and trains men until it is so.' : 'You have no general, so this is advice: you move the men yourself.'} ${N.aim.G > Math.round(N.aim.T * (1 - A / 100)) + 3 ? `Your places need at least ${N.aim.G} guards, so fewer can attack than you asked.` : 'Guards never leave to attack.'}`,
        ),
      ),
      h(
        'div.acols',
        {},
        h(
          'div.sheet.acol',
          {},
          h('h3', {}, 'Field armies'),
          h('div.small1', {}, 'They rest in a castle until there is a fight, then come back and take new men.'),
          ...F.map((w) => this.row(w, tight)),
          h('h3', { style: 'margin-top:6px' }, 'Next attacks'),
          ...(T.length
            ? T.slice(0, tight ? 1 : low ? 2 : 3).map((x) =>
                h(
                  'div.atk',
                  { 'data-n': 'atk-' + x.place },
                  h('b', {}, x.name),
                  ` ${x.need && x.ok ? `Takes a strength of about ${x.need}. You have ${x.can}. ` : ''}${x.text}${x.win === null || x.win === undefined || x.state === 'out' ? '' : ` A storm now would win ${range10(x.win - 0.22, x.win + 0.22)}, a rough guess${x.rough ? ': nobody has counted them well' : ''}.`}`,
                ),
              )
            : [
                h(
                  'div.atk',
                  {},
                  c.council
                    ? 'No place is on your list. Give your council a place to take.'
                    : 'Choose a council first, then tell it which place to take.',
                ),
              ]),
        ),
        h(
          'div.sheet.acol',
          {},
          h(
            'div.row',
            {},
            h('h3.grow', {}, 'Guards'),
            pages > 1 ? h('span.small1', {}, `${this.at + 1} of ${pages}`) : null,
            pages > 1
              ? btn('More', 'parch', { cls: 'sm', n: 'guards-more' }, () => {
                  this.at = (this.at + 1) % pages;
                  this.draw();
                })
              : null,
          ),
          ...G.slice(this.at * per, this.at * per + per).map((w) => this.row(w)),
        ),
      ),
      this.say ? h('div.it', { style: 'color:#ffb096;font-size:16px' }, this.say) : null,
    );
  }
}

// ---- "Who marches?": the field men are chosen, the guards stay unless you take them yourself
const REACH = 90; // enemies so near may stand before this place first
// enemies you can see near a place of yours: so many men
export function foes_near(c, p) {
  let n = 0;
  for (const a of c.armies.values()) if (a.owner !== 'you' && a.seen && !a.sea && c.hostile(a.owner, 'you') && Math.hypot(a.p.x - p.p.x, a.p.y - p.p.y) < REACH) n += count(a.units);
  return n;
}
// So many must stay whatever the plan says: as many as the enemies near, and two of three in a place that is not calm yet
export function must_stay(c, p) {
  const all = count(p.garrison);
  return Math.min(all, Math.max(foes_near(c, p), (p.calm ?? 100) < 60 && p.kind !== 'village' ? Math.ceil(all * 0.67) : 0, p.siege ? all : 0));
}
export function marchers(c, p) {
  const u = free_men(c, p);
  delete u.mason;
  let over = count(u) - (count(p.garrison) - must_stay(c, p));
  while (over > 0) {
    const k = Object.keys(u).sort((a, b) => u[b] - u[a] || (a < b ? -1 : 1))[0];
    if (!k) break;
    const n = Math.min(over, Math.max(1, Math.ceil(u[k] / 4)));
    over -= n;
    if ((u[k] -= n) < 1) delete u[k];
  }
  return u;
}
// the wing that rests here gives the army its name
export const wing_name = (c, p) =>
  resting(c).find((w) => w.place === p.id && w.men)?.name ||
  (NAMES.some((n) => [...c.armies.values()].some((a) => a.owner === 'you' && a.name === n)) ? `Men from ${p.name}` : 'First Army');
export function guards_taken(c, p, m) {
  const N = guard_need(c, p).units,
    t = {};
  let n = 0;
  for (const k in m) {
    const x = (m[k] || 0) - ((p.garrison[k] || 0) - (N[k] || 0));
    if (x > 0) {
      t[k] = x;
      n += x;
    }
  }
  return { n, t };
}
export function guardSay(c, p, m) {
  style();
  const { n, t } = guards_taken(c, p, m),
    left = count(p.garrison) - count(m);
  return n
    ? h(
        'div.guardsay',
        {
          'data-n': 'guard-say',
          'data-tip': Object.entries(t)
            .map(([k, x]) => `${x} ${cap(many(k, x)).toLowerCase()}`)
            .join(', '),
        },
        `These are guards: ${n} of the ${guard_name(p, c)}. ${left ? `${left} ${left === 1 ? 'man stays' : 'stay'} behind.` : 'Nobody stays behind.'}`,
      )
    : h('div.info', { style: 'min-height:0', 'data-n': 'guard-say' }, `The ${guard_name(p, c)} stays.`);
}
void PIC;
void plural;
void ic;
