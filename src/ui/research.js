// What the kingdom learns, on the screen: the tree on one sheet, the words beside an invention, the row of what comes next, the card when something is made, and the small sign on the land.
// Every rule and number comes from src/sim/research.js. A later age is one more entry there; here it gets its own leaf in the head of the page by itself.
import { short_num } from '../sim/explain.js';
import { h, btn, ic, fill } from './dom.js';
import { art } from './research_art.js';
import {
  AGES,
  TECH,
  LINES,
  QUEUE,
  has,
  price,
  got_of,
  open,
  path_to,
  learning,
  learn_rate,
  wait_for,
  standings,
  gains,
  best_research,
  two_at_once,
} from '../sim/research.js';
import { WONDERS } from '../sim/wonders.js';
import { ask2 } from './steward.js';
import { doneCard } from './wonders.js';
import { ownerCol } from './city.js';

const CSS = `
.veil .rpage { padding:12px 18px 14px; width:min(1264px,calc(100vw - 12px)); height:min(850px,calc(100vh - 14px)); gap:9px; box-sizing:border-box; } .rpage .htop { align-self:stretch; gap:11px; min-height:42px; } .rpage .htop h1 { font-size:29px; text-align:left; white-space:nowrap; }
.rpage .rate { display:flex; gap:8px; align-items:center; font-size:17px; white-space:nowrap; } .rpage .rate b { color:var(--gold); font-size:20px; }
.rtree { position:relative; align-self:stretch; flex:1; min-height:0; padding:0 !important; overflow:hidden; } .rtree svg.ways { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; }
.rband { position:absolute; left:14px; border-top:1px solid rgba(110,70,30,.30); } .rband:first-of-type { border-top:0; } .rband.odd { background:rgba(150,100,40,.075); } .rband > b { position:absolute; left:8px; top:50%; transform:translateY(-50%); width:78px; font:700 17px/1.12 Palatino,serif; color:var(--ink2); }
.rt { all:unset; box-sizing:border-box; position:absolute; display:grid; grid-template-columns:auto 1fr; align-items:center; gap:7px; padding:3px 3px 3px 4px; overflow:visible; border:1.5px solid #a5825a; border-radius:6px; background:linear-gradient(#efdcb2,#dfc797); color:var(--ink); cursor:pointer; font:700 14.5px/1.04 Palatino,serif; letter-spacing:-.012em; box-shadow:0 1px 2px rgba(70,38,10,.35); transition:transform .12s; } .rt:hover { transform:translateY(-1px); box-shadow:0 3px 8px rgba(70,38,10,.45); z-index:3; }
.rt .ra { display:block; border-radius:3px; border:1px solid rgba(70,38,10,.55); box-sizing:border-box; } .rt small { display:block; font:400 14px/1.05 Palatino,serif; color:var(--ink2); margin-top:1px; white-space:nowrap; } .rt.far { background:linear-gradient(#dfcda4,#d2bb8d); border-color:#b59768; } .rt.far .ra { filter:saturate(.35) opacity(.72); } .rt.far span { color:#5e4324; }
.rt.can { border-color:#8a5a1c; background:linear-gradient(#fbeec8,#ecd49c); } .rt.known { border-color:#5d3b12; background:linear-gradient(#f3cf80,#d6a24c); box-shadow:0 0 0 1px rgba(255,238,190,.55) inset, 0 1px 3px rgba(70,38,10,.5); } .rt.now { border-color:#2f6a7d; box-shadow:0 0 0 3px rgba(62,130,150,.28); } .rt.row1 { border-color:#2f6a7d; } .rt.now span { padding-bottom:5px; }
.rt .num1 { position:absolute; right:-7px; top:-9px; width:21px; height:21px; border-radius:50%; background:#2f6a7d; color:#fff6df; font:700 14px/21px Palatino,serif; text-align:center; box-shadow:0 1px 3px rgba(0,0,0,.4); } .rt .tick { position:absolute; right:-6px; top:-8px; width:20px; height:20px; border-radius:50%; background:#5d3b12; color:#ffe49a; display:grid; place-items:center; } .rt .bar0 { position:absolute; left:4px; right:4px; bottom:2px; height:4px; border-radius:2px; background:rgba(60,40,20,.25); overflow:hidden; } .rt .bar0 i { display:block; height:100%; background:#2f7f95; }
.rdoor { position:absolute; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:7px; text-align:center; font-size:15px; line-height:1.18; color:var(--ink2); padding:0 9px 0 13px; box-sizing:border-box; border-left:1px solid rgba(110,70,30,.35); background:linear-gradient(90deg,rgba(70,40,14,.05),rgba(70,40,14,.24)); } .rdoor b { font-size:16px; color:var(--ink); } .rdoor .ra { border-radius:4px; border:1.5px solid #5d3b12; filter:saturate(.8); }
.rsay { position:absolute; width:356px; z-index:6; padding:12px 14px 13px !important; pointer-events:none; box-shadow:0 8px 26px rgba(30,14,2,.6); font-size:16px; line-height:1.22; display:flex; flex-direction:column; gap:7px; } .rsay .ra { width:100%; height:auto; border-radius:4px; border:1px solid rgba(70,38,10,.6); box-sizing:border-box; } .rsay h3 { font-size:21px; line-height:1.05; } .rsay .story { font-style:italic; color:var(--ink2); font-size:15px; } .rsay ul { margin:0; padding:0; list-style:none; display:flex; flex-direction:column; gap:2px; } .rsay li { padding-left:14px; text-indent:-14px; } .rsay li::before { content:"\\25C6"; font-size:9px; margin-right:6px; vertical-align:2px; color:#4a6b1c; } .rsay li.no::before { color:#8a7a60; } .rsay li b { color:#33500c; } .rsay li.no b { color:var(--ink2); font-weight:400; } .rsay .hint { border-top:1px solid rgba(110,70,30,.35); padding-top:6px; color:var(--ink2); font-size:15px; } .rsay .hint.bad { color:#7a1a10; }
.rfoot { align-self:stretch; display:flex; gap:14px; align-items:stretch; height:64px; } .rrow { display:flex; gap:8px; flex:1; min-width:0; align-items:stretch; } .rrow .slot1 { flex:1 1 0; min-width:0; overflow:hidden; white-space:nowrap; display:grid; grid-template-columns:auto 1fr auto; gap:7px; align-items:center; padding:5px 7px; border:1.5px solid #8b6229; border-radius:6px; background:rgba(20,10,2,.34); font-size:15px; line-height:1.12; } .rrow .slot1.none { white-space:normal; } .rrow .slot1.first { flex:1.1 1 0; border-color:#5fa3b5; } .rrow .slot1.none { display:flex; justify-content:center; text-align:center; opacity:.72; border-style:dashed; font-style:italic; } .rrow .slot1 .ra { border-radius:3px; display:block; } .rrow .slot1 b { color:var(--gold); display:block; text-align:left; } .rrow .slot1 .prog { height:7px; margin-top:4px; }
.rwho { display:flex; flex-direction:column; justify-content:center; gap:4px; font-size:15px; } .rwho .L { display:grid; grid-template-columns:auto auto; gap:2px 14px; } .rwho .L span { display:flex; gap:4px; align-items:center; white-space:nowrap; } .rwho .L i { width:11px; height:11px; border-radius:50%; border:1px solid rgba(255,240,200,.6); } .rwho .L .me { color:var(--gold); font-weight:700; }
.madecard { position:absolute; left:50%; top:112px; transform:translateX(-50%); width:430px; z-index:4; padding:14px 18px 16px !important; display:grid; grid-template-columns:188px 1fr; gap:4px 15px; align-items:start; animation:made .5s cubic-bezier(.2,1.3,.4,1); box-shadow:0 10px 34px rgba(20,8,0,.6); } .madecard .ra { width:188px; height:auto; border:1.5px solid #5d3b12; border-radius:4px; box-sizing:border-box; grid-row:1 / span 2; } .madecard h3 { font-size:21px; line-height:1.06; } .madecard .say1 { font-size:15.5px; line-height:1.2; } .madecard .row { grid-column:1 / -1; margin-top:7px; gap:8px; } @keyframes made { from { opacity:0; transform:translate(-50%,-26px) scale(.94); } }
.hud:has(>.panel:not([hidden]):not(:empty)) .studychip, .hud:has(>.tray:not([hidden]):not(:empty)) .studychip { visibility:hidden; } .studychip { position:absolute; left:16px; top:112px; width:212px; display:flex; flex-direction:column; padding:5px 6px 6px; gap:3px; border-width:2px; animation:in .3s; } .studychip[hidden] { display:none; } .studychip button { all:unset; box-sizing:border-box; display:grid; grid-template-columns:25px 1fr; gap:0 8px; align-items:center; padding:3px 6px 5px; border-radius:5px; cursor:pointer; font:15px/1.12 Palatino,serif; color:var(--cream); } .studychip button:hover { background:rgba(255,214,120,.14); } .studychip button + button { border-top:1px solid rgba(255,214,140,.22); } .studychip b { color:var(--gold); display:block; } .studychip small { font-size:14px; opacity:.95; } .studychip .prog { height:5px; margin-top:4px; background:rgba(255,230,170,.18); border-color:#8d673a; } .studychip .prog > div { transition:width .5s; } .studychip .call b { animation:upcall 1.8s ease-in-out infinite; } @keyframes upcall { 50% { color:#fff6df; text-shadow:0 0 9px #ffcf6a; } } .war .studychip { display:none; }
`;
let styled = false;
export const style = () => {
  if (!styled) {
    styled = true;
    document.head.append(h('style', {}, CSS));
  }
};
export const num = (n) => (n >= 10 || Math.abs(n - Math.round(n)) < 0.05 ? String(Math.round(n)) : n.toFixed(1)),
  low = (t) => t.charAt(0).toLowerCase() + t.slice(1);
// seconds of the land, in the words the rest of the screen uses
export const span = (s) =>
  !Number.isFinite(s)
    ? 'never at this pace'
    : s < 240 * 0.9
      ? `${Math.max(1, Math.round(s / 60))} ${Math.round(s / 60) <= 1 ? 'minute' : 'minutes'}`
      : `${Math.round(s / 24) / 10} ${Math.round(s / 24) === 10 ? 'day' : 'days'}`;
const LANES = 9; // rows of boxes in the sheet; a line has as many as its inventions need
export const pic = (id, w, h_, big) => h('span', { style: 'display:contents', html: art(id, w, h_, big) });

// the ways from one invention to the next on a sheet; at = { id: { x, y, w, h } }. d = still to go, dk = gone already
export function ways(c, techs, at) {
  let d = '',
    dk = '';
  for (const x of techs)
    for (const n of x.needs) {
      const a = at[n],
        b = at[x.id];
      if (!a) continue;
      const x0 = a.x + a.w,
        y0 = a.y + a.h / 2,
        x1 = b.x,
        y1 = b.y + b.h / 2,
        m = x1 - Math.min(13, (x1 - x0) * 0.5),
        p = `M${x0} ${y0} H${m - 6} Q${m} ${y0} ${m} ${y0 + Math.sign(y1 - y0) * Math.min(6, Math.abs(y1 - y0) / 2)} V${y1 - Math.sign(y1 - y0) * Math.min(6, Math.abs(y1 - y0) / 2)} Q${m} ${y1} ${Math.min(x1, m + 6)} ${y1} H${x1} `;
      if (has(c, n)) dk += p;
      else d += p;
    }
  return { d, dk };
}
// the card of words beside an invention; met(l) = may this king be named
export function words(k, id, met = () => true) {
  const c = k.c,
    x = TECH[id],
    R = c.research,
    row = [R.now, ...R.queue].filter(Boolean),
    i = row.indexOf(id),
    known = has(c, id),
    cost = price(c, id),
    got = got_of(c, id),
    a = k.ask({ do: 'research', id }),
    way = path_to(c, id).filter((k) => k !== id && !row.includes(k)),
    G = known ? [] : gains(c, id).filter((g) => !/^Opens/.test(g.text) && g.text !== x.does),
    lords = [...c.lords.values()].filter((l) => l.alive && has(c, id, l.id) && met(l)).map((l) => l.name);
  return h(
    'div.sheet.rsay',
    { 'data-n': 'said' },
    pic(id, 326, 150, true),
    h('h3', {}, x.name),
    h('div', {}, x.does),
    G.length ? h('ul', {}, ...G.map((g) => h('li' + (g.good ? '' : '.no'), {}, h('b', {}, g.text), '.'))) : null,
    h('div.story', {}, x.story),
    known
      ? h('div.hint', {}, 'You know this.')
      : h(
          'div.hint' + (i < 0 && !a.ok ? '.bad' : ''),
          {},
          i >= 0
            ? `${i ? `Number ${i + 1} in line, ready` : 'They study it now. Ready'} in ${span(wait_for(c, id))}. Click to remove it.`
            : a.ok
              ? `${way.length ? `Click to study it, after ${way.map((k) => low(TECH[k].name)).join(' and ')}` : 'Click to study it'}: ${Math.max(0, Math.ceil(cost - got))} learning, ${span(way.reduce((n, k) => n + wait_for(c, k), wait_for(c, id)))}.`
              : a.why,
          cost < x.cost ? ' Cheaper than at first.' : '',
        ),
    lords.length && !known ? h('div.story', {}, `${lords.slice(0, 3).join(', ')} ${lords.length > 1 ? 'know' : 'knows'} it already.`) : null,
  );
}
// lays that card into the sheet T beside the box q
export function beside(T, e, q) {
  T.append(e);
  const W = T.clientWidth,
    H = T.clientHeight,
    w = e.offsetWidth,
    hh = e.offsetHeight;
  let X = q.x + q.w + 12;
  if (X + w > W - 6) X = q.x - w - 12;
  e.style.left = `${Math.max(6, X)}px`;
  e.style.top = `${Math.max(6, Math.min(H - hh - 6, q.y + q.h / 2 - hh / 2))}px`;
}

export class ResearchPage {
  constructor(ui, box, age = 0) {
    style();
    this.ui = ui;
    this.box = box;
    this.k = ui.game.camp;
    this.c = this.k.c;
    this.age = age;
    box.classList.add('rpage');
    this.draw();
  }
  give(cmd, sound = 'page') {
    const r = this.k.act(cmd);
    if (r.ok) this.ui.game.sound.play(sound, 0.55);
    else this.ui.game.sound.play('no', 0.4);
    this.hide();
    this.draw();
    this.ui.hud?.study?.refresh(true);
    return r;
  }
  // a click: study it (with all that comes before), or take it out of the row again
  pick(id) {
    const R = this.c.research,
      row = [R.now, ...R.queue];
    if (has(this.c, id)) return;
    this.give(row.includes(id) ? { do: 'research', id, drop: true } : { do: 'research', id });
  }
  draw() {
    const c = this.c,
      R = c.research,
      A = AGES[this.age],
      rate = learn_rate(c),
      n = A.techs.filter((x) => has(c, x.id)).length,
      rows = [];
    learning(c, rows);
    const why = rows.map((r) => `${r.text}: ${num(r.n)}`).join('\n');
    this.tree = h('div.sheet.rtree', { 'data-n': 'tree' });
    fill(
      this.box,
      h(
        'div.row.htop',
        {},
        h('h1', {}, A.name),
        ...AGES.filter((x, i) => x.techs.length && i !== this.age).map((x) =>
          btn(x.name, 'oak', { n: 'age-' + x.id }, () => {
            this.age = AGES.indexOf(x);
            this.draw();
          }),
        ),
        h(
          'div.rate.grow',
          { 'data-tip': `Where your learning comes from, a day:\n${why}\nBuild a scriptorium or a chapel for more.`, 'data-n': 'rate' },
          ic('book', 23),
          h('b', {}, num(rate)),
          'learning a day',
          h('span.dim', {}, `${n} of ${A.techs.length} known`),
        ),
        ask2(this.ui, 'research'),
        btn('Great works', 'brass', { ic: 'wonder', icSize: 20, n: 'to-wonders', tip: 'Six buildings that take a kingdom years' }, () =>
          this.ui.openWonders(),
        ),
        btn('', 'oak', { ic: 'cross', icSize: 14, cls: 'sq', tip: 'Close (Esc)', n: 'research-close' }, () => this.ui.closeMenu()),
      ),
      this.tree,
      this.foot(),
    );
    this.lay(A);
  }
  // ----- the sheet: lines from top to bottom, time from left to right -----
  lay(A) {
    const T = this.tree,
      W = T.clientWidth,
      H = T.clientHeight,
      lanes = A.lines.map(([l]) => 1 + Math.max(0, ...A.techs.filter((x) => x.line === l).map((x) => x.lane))),
      all = lanes.reduce((a, b) => a + b, 0) || 1,
      cols = Math.max(1, ...A.techs.map((x) => x.col)),
      left = 94,
      door = AGES[this.age + 1] ? 120 : 14,
      top = 9,
      u = (H - top * 2) / all,
      cw = (W - left - door - 10) / cols,
      bw = Math.min(200, cw - 16),
      bh = Math.min(58, u - 13),
      at = {};
    let y = top;
    this.at = at;
    const c = this.c,
      R = c.research,
      row = [R.now, ...R.queue].filter(Boolean),
      kids = [];
    A.lines.forEach(([l, name], i) => {
      kids.push(h('div.rband' + (i % 2 ? '.odd' : ''), { style: `top:${y}px;height:${lanes[i] * u}px;width:${W - 14 - door}px` }, h('b', {}, name)));
      for (const x of A.techs)
        if (x.line === l) {
          const yy = lanes[i] > 1 ? y + x.lane * u + u / 2 : y + u / 2;
          at[x.id] = { x: left + (x.col - 1) * cw + 4, y: yy - bh / 2, w: bw, h: bh };
        }
      y += lanes[i] * u;
    });
    // the ways from one to the next
    const { d, dk } = ways(c, A.techs, at);
    const ph = Math.round(bh - 9),
      pw = Math.round(Math.min(ph * 1.25, bw * (bw < 165 ? 0.27 : 0.33)));
    fill(
      T,
      ...kids,
      h('div', {
        style: 'position:absolute;inset:0;pointer-events:none',
        html: `<svg class="ways"><path d="${d}" fill="none" stroke="#a98a5c" stroke-width="2.2"/><path d="${dk}" fill="none" stroke="#7a4a12" stroke-width="3.4"/><path d="${dk}" fill="none" stroke="#f0c667" stroke-width="1.5"/></svg>`,
      }),
      ...A.techs.map((x) => {
        const q = at[x.id],
          known = has(c, x.id),
          i = row.indexOf(x.id),
          can = open(c, x.id),
          cost = price(c, x.id),
          got = got_of(c, x.id),
          e = h(
            'button.rt' + (known ? '.known' : i === 0 ? '.now' : i > 0 ? '.row1' : can ? '.can' : '.far'),
            {
              type: 'button',
              tabindex: -1,
              'data-n': 't-' + x.id,
              'aria-label': x.name,
              style: `left:${q.x}px;top:${q.y}px;width:${q.w}px;height:${q.h}px`,
              onclick: () => this.pick(x.id),
            },
            pic(x.id, pw, ph),
            h('span', {}, x.name, known ? null : h('small', {}, i >= 0 || can ? span(wait_for(c, x.id)) : `${short_num(cost)} learning`)),
            known ? h('span.tick', {}, ic('tick', 13)) : i > 0 ? h('span.num1', {}, i + 1) : null,
            !known && got > 1 ? h('span.bar0', {}, h('i', { style: `width:${Math.min(100, (got / cost) * 100)}%` })) : null,
          );
        e.addEventListener('pointerenter', () => this.tell(x.id));
        e.addEventListener('pointerleave', () => this.hide());
        return e;
      }),
      AGES[this.age + 1] ? this.door(AGES[this.age + 1], door, W, H) : null,
    );
  }
  door(N, w) {
    const c = this.c,
      n = c.research.done.length,
      on = N.techs.length > 0;
    return h(
      'div.rdoor',
      { style: `right:0;top:0;bottom:0;width:${w}px`, 'data-n': 'next-age' },
      pic('door', w - 30, Math.round((w - 30) * 1.5)),
      h('b', {}, N.door || N.name),
      on
        ? h('span', {}, n >= N.needs ? 'The door is open.' : `Opens with ${N.needs} inventions.`)
        : h('span', {}, 'This door is shut. The next age is not in the game yet.'),
    );
  }
  // ----- the words beside an invention -----
  tell(id) {
    const q = this.at[id],
      T = this.tree;
    this.hide();
    this.on = id;
    const e = (this.said = words(this.k, id));
    beside(T, e, q);
  }
  hide() {
    this.said?.remove();
    this.said = null;
    this.on = '';
  }
  // ----- what is studied now, what waits, and who is ahead -----
  foot() {
    const c = this.c,
      R = c.research,
      row = [R.now, ...R.queue].filter(Boolean),
      two = two_at_once(c),
      L = standings(c),
      left = AGES[this.age].techs.some((x) => !has(c, x.id)),
      b = best_research(c);
    const slot = (i) => {
      const id = row[i];
      if (!id)
        return h(
          'div.slot1.none' + (i ? '' : '.first'),
          {},
          !left
            ? 'You know all there is to know.'
            : i
              ? i === row.length
                ? 'Click an invention to add it.'
                : ''
              : 'Your scholars wait. Choose an invention.',
        );
      const cost = price(c, id),
        got = got_of(c, id);
      return h(
        'div.slot1' + (i ? '' : '.first'),
        { 'data-n': 'slot-' + i },
        pic(id, i ? 38 : 46, i ? 40 : 46),
        h(
          'div',
          {},
          h('b', {}, TECH[id].name),
          `${i && !(two && i === 1) ? 'In' : 'Ready in'} ${span(wait_for(c, id))}`,
          i && !(two && i === 1) ? null : h('div.prog', {}, h('div', { style: `width:${Math.min(100, (got / cost) * 100)}%` })),
        ),
        h(
          'div.row',
          { style: 'gap:4px' },
          i
            ? btn('', 'oak', { ic: 'left', icSize: 12, cls: 'sq.sm', tip: 'Study this first', n: 'first-' + id }, () =>
                this.give({ do: 'research', id, first: true }),
              )
            : null,
          btn('', 'oak', { ic: 'cross', icSize: 11, cls: 'sq.sm', tip: 'Take it away', n: 'drop-' + id }, () =>
            this.give({ do: 'research', id, drop: true }),
          ),
        ),
      );
    };
    return h(
      'div.rfoot',
      {},
      h('div.rrow', {}, ...Array.from({ length: QUEUE + 1 }, (_, i) => slot(i))),
      !row.length && b
        ? btn(`Study ${low(TECH[b].name)}`, 'brass', { n: 'advice', tip: 'What your scholars advise', ic: 'book', icSize: 19 }, () =>
            this.give({ do: 'research', id: b }),
          )
        : null,
      h(
        'div.rwho',
        { 'data-n': 'who', 'data-tip': 'How many inventions each of you knows. A castle you take gives you one its lord knew.' },
        h('span.dim', {}, 'Who knows most'),
        h(
          'div.L',
          {},
          ...L.slice(0, 4).map((l) =>
            h(
              'span' + (l.id === 'you' ? '.me' : ''),
              {},
              h('i', { style: `background:${l.id === 'you' ? '#2f5fa8' : ownerCol(c, l.id)}` }),
              `${l.id === 'you' ? 'You' : l.name.split(' ').slice(0, 2).join(' ')} ${l.n}`,
            ),
          ),
          L.findIndex((l) => l.id === 'you') > 3
            ? h('span.me', {}, h('i', { style: 'background:#2f5fa8' }), `You ${L.find((l) => l.id === 'you').n}`)
            : null,
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------- on the land: a small sign with what is studied and what is built, and the card of a new invention
export class Study {
  constructor(hud) {
    style();
    this.hud = hud;
    this.k = hud.k;
    this.c = hud.c;
    this.key = '';
    this.cards = [];
    const b = (n, tip, f) => {
      const e = h('button', { type: 'button', 'data-n': n, 'data-tip': tip, onclick: f });
      e.tabIndex = -1;
      return e;
    };
    this.a = b('study', 'What your scholars learn (R)', () => hud.ui.openResearch());
    this.b = b('works-great', 'The great works', () => hud.ui.openWonders());
    this.el = h('div.studychip.board', { hidden: true }, this.a, this.b);
  }
  refresh(now) {
    if (now) this.key = '';
    this.frame();
  }
  frame() {
    const u = this.hud,
      c = this.c,
      R = c.research;
    if (u.tab === 'great' && c.wonders.some((w) => w.kind === u.opt.great.kind)) u.choose('');
    const room = !u.left && !u.tab && !u.id && u.looks.hidden && !this.k.fight && !this.k.armyNow();
    this.el.hidden = !room;
    this.show();
    if (!room) return;
    const up = u.upg?.chip;
    this.el.style.top = up && !up.hidden ? `${up.offsetTop + up.offsetHeight + 8}px` : '112px';
    const W = c.wonders.find((w) => !w.done && c.places.get(w.place).owner === 'you'),
      can = !W && Object.values(WONDERS).some((x) => x.needs.every((k) => has(c, k)) && !c.wonders.some((w) => w.kind === x.id)),
      done = R.now ? Math.round((got_of(c, R.now) / price(c, R.now)) * 100) : 0,
      left = AGES[0].techs.some((x) => !has(c, x.id)),
      key = [R.now, done, R.now ? span(wait_for(c, R.now)) : '', left, W?.kind, W && Math.round(W.p * 200), W?.wait, W?.paused, can].join();
    if (key === this.key) return;
    this.key = key;
    const bar = (p, halt) => h('div.prog' + (halt ? '.halt' : ''), {}, h('div', { style: `width:${p}%` }));
    this.a.classList.toggle('call', !R.now && left);
    fill(
      this.a,
      ic('book', 24),
      h(
        'div',
        {},
        h('b', {}, R.now ? TECH[R.now].name : left ? 'Choose an invention' : 'All is known'),
        h('small', {}, R.now ? `ready in ${span(wait_for(c, R.now))}` : left ? 'Your scholars wait' : 'No one knows more'),
        R.now ? bar(done) : null,
      ),
    );
    this.b.hidden = !W && !can;
    this.b.style.display = this.b.hidden ? 'none' : '';
    if (W)
      fill(
        this.b,
        ic('wonder', 24),
        h('div', {}, h('b', {}, WONDERS[W.kind].name), h('small', {}, W.wait || `${Math.floor(W.p * 100)} of 100 built`), bar(W.p * 100, !!W.wait)),
      );
    else if (can) fill(this.b, ic('wonder', 24), h('div', {}, h('b', {}, 'Great works'), h('small', {}, 'You can begin one')));
  }
  // something new is known: a card for a while, with what it does; a click opens the tree
  made(id) {
    if ((!TECH[id] && !WONDERS[id]) || this.cards.includes(id)) return;
    this.cards.push(id);
    this.refresh(true);
  }
  show() {
    const n = performance.now(),
      u = this.hud,
      ui = u.ui;
    if (this.card) {
      if (n > this.end || this.k.fight || (ui.menu && !this.card.dataset.keep)) this.shut();
      return;
    }
    if (!this.cards.length || ui.menu || ui.big || this.k.fight || ui.folk.scenes.on || ui.root.classList.contains('photo')) return;
    while (this.cards.length > 2) this.cards.shift();
    const id = this.cards.shift(),
      x = TECH[id],
      R = this.c.research;
    this.end = n + 14000;
    if (!x) {
      this.end = n + 30000;
      this.card = doneCard(ui, id, () => this.shut());
      u.el.append(this.card);
      if (!ui.game.sound.cue('feast_start')) ui.game.sound.play('horn_win', 0.5);
      return;
    }
    this.card = h(
      'div.sheet.madecard',
      { 'data-n': 'made' },
      pic(id, 188, 129, true),
      h('h3', {}, x.name),
      h('div.say1', {}, x.does),
      h(
        'div.row',
        {},
        h('span.it.grow', { style: 'font-size:15px' }, R.now ? `Next: ${low(TECH[R.now].name)}.` : 'Your scholars wait to hear what comes next.'),
        btn(R.now ? 'The tree' : 'Choose', 'brass', { cls: 'sm', ic: 'book', icSize: 16, n: 'made-tree' }, () => {
          this.shut();
          ui.openResearch();
        }),
        btn('Good', 'parch', { cls: 'sm', n: 'made-close' }, () => this.shut()),
      ),
    );
    u.el.append(this.card);
    ui.game.sound.play('coin', 0.5);
  }
  shut() {
    this.card?.remove();
    this.card = null;
    this.end = 0;
  }
}
