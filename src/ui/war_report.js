// The report after a fight: one card that says who won, why, and one thing to do better (docs/full/war.md 9.3). The clock stands while it is open. What it says is made in sim/report.js and sim/lesson.js.
//   Opens by itself after a fight that asked you, that you led or watched, that belonged to an attack of yours, or that you lost with more than a handful of men. Every other fight stays a line; a click on it opens the report.
//   report_due(c, o)        the report that should open now, or null (asked after every step, through on_stop)
//   open_report(ui, id)     opens one of c.reports; report_near(c, l) finds the one a line of the feed speaks of
//   card_of(c, R)           everything the card says, as plain data: { title, sub, head, men, rows, turns, choices, extra, lesson, fix, acts }. Tests read it.
// A place just taken can be held from here, in one press: the last rule again, and so many men left behind.
import { h, btn, ic, fill } from './dom.js';
import { on_stop, stops } from './play/pages.js';
import { count_card, has_room, hush, lost_lately, morning } from './play/stop.js'; // it must have said its on_stop before this file
import { portrait, dress_feed } from './play/letter.js';
import { can_go_back, back_words } from '../sim/difficulty.js';
import { back_btn } from './play/exile_card.js';
import { costs } from './play/drawer_build.js';
import { KINGDOMS } from '../sim/power/kingdoms.js';
import { head_of, burned_, rows_of, lesson_for, fix_now, strats_named } from '../sim/lesson.js';
import { guards_for } from '../sim/hold.js';
import { guard_need } from '../sim/wings.js';
import { count } from '../sim/city.js';
import { pc } from '../sim/slots.js';
import { known } from '../sim/war.js';

const YOU = '#1f6f9e',
  THEY = '#b3301c',
  FEW = 12; // a lost patrol smaller than this is a line
const CSS = `
.veil .board.reportcard { width:min(980px,calc(100vw - 60px)); max-height:calc(100vh - 36px); box-sizing:border-box; padding:20px 24px 20px; gap:13px !important; align-items:stretch !important; animation:rise .3s cubic-bezier(.2,.8,.3,1); }
.rpdead { display:flex; align-items:center; justify-content:center; gap:14px; padding:4px 14px; border-radius:8px; color:#f6e3bd; background:#2b1a12; } .rpdead b { display:block; font:400 25px/1.1 Luminari,Palatino,serif; color:#ffb39a; } .rpdead span { font-size:16px; } .rpdead .fpic { flex:none; border-radius:50%; overflow:hidden; filter:saturate(.35); }
.rphead { display:flex; align-items:center; gap:20px; } .rphead .stopsign { width:92px; height:92px; } .rphead h1 { margin:0; text-align:left; font-size:44px; line-height:1; } .won .rphead h1 { color:#ffe08c; } .lost .rphead h1 { color:#ffab92; }
.won .rphead .stopsign { --hole:#3a4a12; background:radial-gradient(circle at 38% 28%,#8fae4e,#4c6624 70%); }
.rpsub { margin-top:6px; font-size:17px; line-height:1.25; color:var(--cream); }
.rpmen { flex:none; width:330px; display:grid; grid-template-columns:auto 1fr; gap:4px 10px; align-items:center; font-size:16px; line-height:1.15; color:var(--cream); } .rpmen b { font-size:17px; } .rpbar { display:flex; height:13px; gap:2px; } .rpbar i { display:block; border-radius:2px; } .rpbar .gone { opacity:.42; }
.rpwhy { padding:11px 18px 13px; border-radius:7px; font:400 27px/1.15 Luminari,Palatino,serif; text-align:center; text-wrap:balance; color:#fff3d6; background:rgba(12,5,0,.38); box-shadow:inset 0 0 0 1px rgba(240,205,133,.4); }
.rpbody { display:grid; grid-template-columns:1fr 1fr; gap:14px 30px; padding:14px 20px 15px; color:var(--ink); border-radius:7px; background:var(--parch) 0 0/420px 420px; min-height:0; overflow-y:auto; scrollbar-width:thin; } .rpbody h3 { margin:0 0 6px; text-align:left; font:700 17px/1.1 Palatino,serif; color:#3b1d08; } .rpbody.one { grid-template-columns:1fr; }
.rprow { display:grid; grid-template-columns:1fr 104px; gap:12px; align-items:center; min-height:27px; padding:3px 0; font:400 16px/1.18 Palatino,serif; } .rprow + .rprow { box-shadow:0 -1px 0 rgba(110,70,30,.2); } .rpside { position:relative; height:11px; } .rpside::before { content:""; position:absolute; left:50%; top:-4px; bottom:-4px; width:1px; background:rgba(74,41,12,.5); } .rpside i { position:absolute; top:0; bottom:0; }
.rpfor { display:flex; justify-content:space-between; font:400 14px/1 Palatino,serif; color:var(--ink2); }
.rpchart { display:block; width:100%; height:112px; overflow:visible; } .rpchart text { font:400 14px Palatino,serif; fill:var(--ink); } .rpdot { cursor:pointer; } .rpdot:hover circle:last-of-type, .rpdot.on circle:last-of-type { stroke-width:4; }
.rpturn { display:grid; grid-template-columns:22px 40px 1fr; gap:6px; align-items:baseline; padding:2px 4px 3px; border-radius:4px; font:400 15.5px/1.18 Palatino,serif; } .rpturn.on { background:rgba(255,246,220,.85); } .rpturn > b { width:20px; height:20px; border-radius:50%; display:grid; place-items:center; color:#fff; font:700 14px/1 Palatino,serif; } .rpturn span:nth-child(2) { color:var(--ink2); font-variant-numeric:tabular-nums; }
.rpbody .rpmore { margin-top:12px; } .rpchoice { display:grid; grid-template-columns:34px 1fr auto; gap:8px; align-items:baseline; padding:3px 0; font:400 15.5px/1.18 Palatino,serif; } .rpchoice b { white-space:nowrap; } .rpchoice b.up { color:#3f5a14; } .rpchoice b.down { color:#8a1f12; } .rpchoice b.none { font-weight:400; color:var(--ink2); }
.rpextra { grid-column:1/-1; font:italic 16px/1.25 Palatino,serif; color:var(--ink2); }
.rplesson { display:flex; align-items:center; gap:18px; padding:11px 12px 12px 18px; border-radius:7px; color:var(--ink); background:linear-gradient(90deg,rgba(226,178,74,.45),rgba(226,178,74,.12)),var(--parch) 0 0/420px 420px; box-shadow:inset 6px 0 0 #c08a22; } .rplesson small { display:block; font:700 15px/1.1 Palatino,serif; color:#7a3a14; margin-bottom:3px; } .rplesson .grow { font:600 19px/1.22 Palatino,serif; text-wrap:pretty; } .rplesson .k { flex:none; min-width:210px; max-width:300px; min-height:50px; white-space:normal; font-size:18px; } .rplesson .k small { margin:2px 0 0; font:400 14.5px/1.1 Palatino,serif; color:inherit; }
.reportcard .stopacts.many [data-n=report-fly], .reportcard .stopacts.many [data-n=report-close] { flex:0 1 150px; }
.rpnoback { flex:0 1 270px; align-self:center; font:400 15px/1.2 Palatino,serif; color:var(--cream2); }
.rpcost { display:inline-flex; gap:7px; margin-right:5px; }
@media (max-height:760px) { .veil .board.reportcard { padding:14px 20px; gap:9px !important; } .rphead .stopsign, .rphead .kpic { zoom:.8; } .rphead h1 { font-size:36px; } .rpwhy { font-size:23px; padding:7px 14px 9px; } .rpbody { padding:8px 18px; gap:9px 30px; } .rpchart { height:84px; } .rpdead { padding:2px 14px; } .rpdead b { font-size:22px; } }
`;
let on = false;
function dress() {
  dress_feed();
  if (on || typeof document === 'undefined') return;
  on = true;
  document.head.append(h('style', {}, CSS));
}

// ---------------------------------------------------------------- when it opens
const MEM = new WeakMap(), // of a campaign: the last report it has seen, and the fights it was asked about
  mem = (c) => MEM.get(c) || (MEM.set(c, { id: c.reports.at(-1)?.id || 0, asked: new Set(), wait: [] }), MEM.get(c));
const worth = (c, M, R) => {
  if (R.how === 'lead' || R.how === 'watch' || M.asked.has(R.f)) return true;
  const op = R.op && c.ops?.find((o) => o.id === R.op);
  return (op && op.hand !== 'council') || (!R.won && R.had[0] >= FEW);
};
const LOOK = 4, // seconds in which you see how it ended, before the card speaks
  LATE = 12, // after so long it stays a line: a page that falls in half a minute later lands in the middle of the next order
  MANY = 50; // men on both sides: a smaller fight nobody led is a line that opens on a click
// what was written since the last look and deserves a page
function reports_new(c, M, how = 'big') {
  for (const R of c.reports)
    if (R.id > M.id) {
      M.id = R.id;
      if (R.line && (how === 'big' || R.how === 'lead' || R.how === 'watch') && worth(c, M, R)) {
        M.wait.push(R.id);
        M.at = pc(c);
      }
    }
}
export function report_due(c, { how = 'big', looking = false, hands = false, reading = false } = {}) {
  const M = mem(c);
  reports_new(c, M, how);
  if (morning(c) && M.wait.length) return void (M.at = pc(c)) || null; // the first look at a new age first
  if (!M.wait.length || looking || c.fights.some((f) => !f.wait && f.owner.includes('you') && (f.how === 'lead' || f.how === 'watch'))) return null;
  if (pc(c) - M.at < LOOK) return void hush(c) || null;
  // never over a page, a drawer or a card you are using: then it stays the line that opens it
  if (hands || reading) return void (M.wait.length = 0) || null;
  const id = M.wait.pop(); // two at once: the last one, the others stay lines
  M.wait.length = 0;
  const R = c.reports.find((R) => R.id === id);
  if (!R || pc(c) - M.at >= LATE) return null;
  if (!['lead', 'watch'].includes(R.how) && (!has_room(c, 4) || R.had[0] + R.had[1] < MANY)) return null; // the line about it opens it
  count_card(c);
  hush(c);
  return R;
}
export const report_near = (c, l) =>
  ['won', 'beaten'].includes(l.e) && l.p
    ? [...c.reports]
        .reverse()
        .find((R) => R.line && R.won === (l.e === 'won') && Math.abs(R.t - l.at) < 5 && Math.hypot(R.p.x - l.p.x, R.p.y - l.p.y) < 2)
    : null;
const as_stop = (R, more) => ({ id: 'report', report: R.id, p: R.p, slow: 0, ...more });
export const open_report = (ui, id) => ui.openStop(as_stop({ id }));

const before = stops.after,
  other = stops.make;
on_stop({
  after(c, m, o) {
    const M = mem(c);
    if (c.full) reports_new(c, M, o?.how);
    const s = before(c, m, { ...o, report: M.wait.length > 0 });
    if (s?.id === 'fight') M.asked.add(s.fight);
    if (s?.id === 'lost') {
      // the place fell in this very fight: one card says both
      const R = [...c.reports].reverse().find((r) => r.line && !r.won && r.place === s.place && c.t - r.t < 60);
      if (!R) return s;
      M.id = Math.max(M.id, R.id);
      M.wait = M.wait.filter((id) => id !== R.id);
      return as_stop(R, { fell: 1, also: s.also });
    }
    if (s) return s;
    const R = c.full && report_due(c, o);
    return R ? as_stop(R, !R.won && R.place && lost_lately(c, R.place) ? { fell: 1 } : {}) : s;
  },
  make: (ui, box, s, go_on) => (s.id === 'report' ? make_report(ui, box, s, go_on) : other(ui, box, s, go_on)),
});

// ---------------------------------------------------------------- what it says
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`,
  dot = (t) => (/[.!?]"?$/.test(t) ? t : t + '.');
const how_good = (n) =>
  n >= 30
    ? 'A clear win'
    : n >= 12
      ? 'A good win'
      : n > 0
        ? 'A win that cost you much'
        : n > -12
          ? 'It was close'
          : n > -30
            ? 'They were better'
            : 'They were far better';
function where(c, R) {
  const at = R.where === 'in the open' ? 'in the open' : 'at ' + R.where,
    foe = R.foe === 'robbers' ? 'robbers' : R.foe ? c.who(R.foe) : 'the people there';
  const mine = c.places.get(R.place)?.owner === 'you';
  if (R.kind === 'storm' && R.place && R.won && R.side === 1 && mine) return `You took ${R.where}${KINGDOMS[R.place] ? `, the capital of ${KINGDOMS[R.place].name},` : ''} from ${foe}.`;
  if (R.kind === 'storm' && R.place && !R.won && R.side === 0 && !mine) return `${R.where} is lost to ${foe}.`;
  if (R.kind === 'storm' && !R.side) return `${foe === 'robbers' ? 'Robbers' : foe} attacked ${R.where}.`;
  const what = R.sea
    ? `The sea fight ${at}`
    : R.kind === 'raid'
      ? `The night raid ${at}`
      : R.kind === 'storm'
        ? `Your attack on ${R.where}`
        : `The fight ${at}`;
  return `${what}, against ${foe}.`;
}
export function card_of(c, R) {
  const w = R.sea ? ['ship', 'ships', 'sank'] : ['man', 'men', 'fell'],
    some = (n) => `${n} ${n === 1 ? w[0] : w[1]}`,
    L = lesson_for(c, R),
    take = count(R.taken),
    pl = c.places.get(R.place),
    named = strats_named(R);
  return {
    title: burned_(R) ? (R.side ? 'Their camp burned' : 'Your camp burned') : R.won ? 'Victory' : 'Defeat',
    sub: `${how_good(R.total)}. ${where(c, R)}`,
    head: head_of(R),
    dead: (R.dead || []).map((name) => ({ name, id: [...(c.heroes?.values() || [])].find((h) => h.name === name)?.id || '' })),
    men: [0, 1].map((i) => ({ who: i ? 'They' : 'You', had: R.had[i], fell: R.fell[i], text: `${some(R.had[i])}, ${R.fell[i] || 'none'} ${w[2]}` })),
    rows: rows_of(R),
    line: R.line,
    secs: R.secs,
    turns: R.turns,
    choices: [
      ...R.choices.map((q) => ({ t: q.t, text: `${q.by === 'you' ? 'You chose' : R.how === 'lead' ? 'You gave no answer, so your general chose' : 'Your general chose'}: ${dot(q.did || q.text)}`, paid: q.paid })),
      ...R.powers.map((q) => ({ t: q.t, text: dot(q.text), paid: q.paid })),
    ]
      .sort((a, b) => Math.abs(b.paid) - Math.abs(a.paid) || a.t - b.t)
      .slice(0, 3)
      .sort((a, b) => a.t - b.t),
    extra: [
      c.nemesis?.stage === 'last' && c.nemesis.who === R.foe && Math.abs(c.t - R.t) < 120 ? `${c.who(R.foe)} is your prisoner.` : '',
      named[0] && named[1] ? `Your plan: ${named[0]}. Their plan: ${named[1]}.` : '',
      ...(R.honours || []),
      take ? `You took ${take} ${take === 1 ? 'prisoner' : 'prisoners'}.` : '',
    ].filter(Boolean),
    lesson: L.text,
    fix: fix_now(c, L.fix),
    acts: next_steps(c, R, pl, L),
  };
}
// So many men hold a place just taken, and why: the streets, what the general wants there, and whoever of theirs is near.
const QUIET = 'Enough to keep it quiet',
  CLOSE = 90; // tiles: from there they are back in a few minutes
export function hold_need(c, pl) {
  const calm = guards_for(pl),
    want = Math.round(guard_need(c, pl).want || 0);
  let foe = null,
    m = 0;
  for (const a of c.armies.values()) {
    if (a.owner === 'you' || !a.seen || a.sea || !c.hostile(a.owner, 'you') || a.order?.do === 'home') continue;
    if (Math.hypot(a.p.x - pl.p.x, a.p.y - pl.p.y) > CLOSE && a.order?.place !== pl.id) continue;
    const K = known(c, a),
      n = K.hi || K.n || 0;
    if (n > m) {
      m = n;
      foe = a;
    }
  }
  const danger = Math.ceil(m * (pl.kind === 'village' ? 1 : 0.75)); // walls count for the rest
  if (danger > calm && danger >= want) return { n: danger, why: `About ${m} of ${foe.owner === 'robbers' ? 'the robbers' : c.who(foe.owner)} are near` };
  return want > calm ? { n: want, why: 'Enough to hold it' } : { n: calm, why: QUIET };
}
// The morning after: what can be done with the place itself.
function next_steps(c, R, pl, L) {
  const out = [];
  if (R.won && pl?.owner === 'you' && R.side === 1 && pl.kind !== 'site') {
    if (pl.rule === '') {
      const cmd = { do: 'rule', place: pl.id, as_last: true },
        r = c.preview(cmd);
      if (r.ok) out.push({ n: 'hold', t: 'Hold it like the last one', s: r.why, cost: r.cost, cmd, gold: 1 });
      else out.push({ n: 'how', t: 'Say how you will hold it', s: 'It is new to your rule', go: 'place:' + pl.id, gold: 1 });
    }
    const near = [...c.armies.values()]
        .filter((a) => a.owner === 'you' && !a.fight && !a.sea && Math.hypot(a.p.x - pl.p.x, a.p.y - pl.p.y) < (pl.rim || 13) + 14)
        .sort((x, y) => count(y.units) - count(x.units) || x.id - y.id),
      a = near[0],
      need = hold_need(c, pl),
      here = count(pl.garrison) + (a ? count(a.units) : 0),
      n = Math.min(need.n, here - 1);
    // everybody who is there, not only the largest army, and why they are more than came out of the fight
    const all = near.reduce((s, x) => s + count(x.units), 0) + count(pl.garrison),
      more = all - (R.had[0] - R.fell[0]),
      who = more > 0 && !R.sea ? `. ${all} of yours are here, ${more} of them did not fight or joined you` : '';
    if (a && all === here && need.n >= here - 5 && count(pl.garrison) < here) {
      // too few to go on: the last man left over is no army
      const cmd = { do: 'rule', place: pl.id, guards: here, army: a.id };
      if (c.preview(cmd).ok) return [{ n: 'guard', t: `All ${here} stay and hold it`, s: `${need.why}. It takes ${need.n}${who}`, cmd, gold: 1 }, ...out];
    }
    if (a && count(pl.garrison) < n) {
      const cmd = { do: 'rule', place: pl.id, guards: n, army: a.id },
        go = all - n;
      if (go > 0 && c.preview(cmd).ok) out.unshift({ n: 'guard', t: `Leave ${n} here, go on with ${go}`, s: (n < need.n ? `${need.why}. It takes ${need.n}` : need.why) + who, cmd, gold: need.why === QUIET ? 0 : 1 });
    }
  }
  if (!R.won && pl && pl.owner !== 'you' && R.side === 0 && L.fix?.go !== 'plan:' + pl.id)
    out.push({ n: 'back', t: 'Take it back', s: 'See what it needs', go: 'plan:' + pl.id });
  return out;
}

// ---------------------------------------------------------------- how it looks
const S = (tag, at, ...kids) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in at) e.setAttribute(k, at[k]);
  e.append(...kids);
  return e;
};
function chart(D, point) {
  const W = 420,
    H = 112,
    L = D.line,
    R = 48, // room for the names at the ends
    x = (t) => 2 + Math.min(1, t / Math.max(1, D.secs)) * (W - R - 4),
    y = (v) => 8 + (1 - Math.min(1, v)) * (H - 30),
    way = (s) => L.map((q, i) => `${i ? 'L' : 'M'}${x((i / (L.length - 1)) * D.secs).toFixed(1)} ${y(q[s]).toFixed(1)}`).join(''),
    end = L.at(-1).map(y);
  // the two names never lie on each other
  if (Math.abs(end[0] - end[1]) < 16) {
    const m = Math.min(H - 32, Math.max(16, (end[0] + end[1]) / 2)),
      up = end[0] <= end[1] ? 0 : 1;
    end[up] = m - 8;
    end[1 - up] = m + 8;
  }
  const e = S('svg', {
    viewBox: `0 0 ${W} ${H}`,
    class: 'rpchart',
    role: 'img',
    'aria-label': 'What each side had left, from the first minute to the last',
    'data-n': 'report-line',
  });
  e.append(
    S('line', { x1: 2, x2: W - R, y1: y(0), y2: y(0), stroke: 'rgba(74,41,12,.45)' }),
    S('line', { x1: 2, x2: W - R, y1: y(1), y2: y(1), stroke: 'rgba(74,41,12,.16)' }),
    S('path', { d: way(1), fill: 'none', stroke: THEY, 'stroke-width': 2, 'stroke-linejoin': 'round' }),
    S('path', { d: way(0), fill: 'none', stroke: YOU, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }),
    S('text', { x: W - R + 6, y: end[0] + 5 }, 'You'),
    S('text', { x: W - R + 6, y: end[1] + 5 }, 'They'),
    S('text', { x: 2, y: H - 3 }, '0:00'),
    S('text', { x: W - R, y: H - 3, 'text-anchor': 'end' }, clock(D.secs)),
  );
  // two moments close together stand side by side
  const X = D.turns.map((q) => x(q.t));
  for (let i = 1; i < X.length; i++) X[i] = Math.max(X[i], X[i - 1] + 19);
  for (let i = X.length - 1, most = W - R; i >= 0; i--, most -= 19) X[i] = Math.min(X[i], most);
  D.turns.forEach((q, i) => {
    const s = q.good ? 1 : 0, // it sits on the line of the side it hurt
      k = Math.max(0, Math.min(1, (X[i] - 2) / (W - R - 4))) * (L.length - 1),
      a = L[Math.floor(k)][s],
      b = L[Math.ceil(k)][s],
      cx = X[i],
      cy = y(a + (b - a) * (k % 1)),
      g = S('g', { class: 'rpdot', 'data-n': 'turn-' + i });
    g.append(
      S('circle', { cx, cy, r: 14, fill: 'transparent' }),
      S('circle', { cx, cy, r: 9, fill: q.good ? YOU : THEY, stroke: '#f3e2bb', 'stroke-width': 2 }),
      S('text', { x: cx, y: cy + 5, 'text-anchor': 'middle', style: 'fill:#fff;font-weight:700;pointer-events:none' }, String(i + 1)),
    );
    g.addEventListener('pointerenter', () => point(i, true));
    g.addEventListener('pointerleave', () => point(i, false));
    e.append(g);
  });
  return e;
}
function make_report(ui, box, s, go_on) {
  dress();
  const k = ui.game.camp,
    c = k.c,
    R = c.reports.find((r) => r.id === s.report);
  if (!R) return void setTimeout(go_on);
  box.classList.add('stopcard', 'reportcard', R.won ? 'won' : 'lost');
  box.dataset.n = 'report';
  const leave = (to) => {
    go_on();
    if (to) ui.hud.follow ? ui.hud.follow(to) : ui.go(to);
  };
  let ordered = '';
  const draw = () => {
    const D = card_of(c, R),
      most = Math.max(...D.men.map((x) => x.had), 1),
      top = Math.max(...D.rows.map((x) => Math.abs(x.n)), 1),
      turns = D.turns.map((q, i) =>
        h('div.rpturn', {}, h('b', { style: `background:${q.good ? YOU : THEY}` }, String(i + 1)), h('span', {}, clock(q.t)), h('span', {}, q.text)),
      ),
      point = (i, on) => turns[i].classList.toggle('on', on),
      act = (a, kind) => {
        const b = btn('', kind, { cls: 'big', n: 'report-' + a.n }, () => {
          if (a.go) return leave(a.go);
          if (!k.act(a.cmd).ok) return;
          if (a.n === 'fix') ordered = a.t;
          draw(); // the card stays: there may be more to do here
        });
        b.append(
          h('span', {}, a.t, a.s || count(a.cost) ? h('small', {}, count(a.cost) ? h('span.rpcost', {}, costs(a.cost)) : null, a.s || '') : null),
        );
        return b;
      };
    fill(
      box,
      h(
        'div.rphead',
        {},
        KINGDOMS[R.foe] && c.lords.has(R.foe) ? portrait(ui, R.foe, 92) : h('span.stopsign', {}, ic(R.won ? 'flag' : 'swords', 50)),
        h('div.grow', {}, h('h1', {}, D.title), h('div.rpsub', {}, D.sub)),
        h(
          'div.rpmen',
          {},
          ...D.men.flatMap((x, i) => {
            const col = i ? '#e0755f' : '#6db3dc',
              wide = (n) => `width:${((n / most) * 100).toFixed(1)}%;background:${col}`;
            return [
              h('b', {}, x.who),
              h(
                'div',
                {},
                h('div', {}, x.text),
                h(
                  'div.rpbar',
                  {},
                  x.had > x.fell ? h('i', { style: wide(x.had - x.fell) }) : null,
                  x.fell ? h('i.gone', { style: wide(x.fell) }) : null,
                ),
              ),
            ];
          }),
        ),
      ),
      // somebody of name has died: that comes first, and the reason stands small beside it
      D.dead.length
        ? h(
            'div.rpdead',
            { 'data-n': 'report-dead' },
            ...D.dead.map((q) => (q.id ? ui.folk.pics.pic(q.id, { size: 52 }) : ic('crownlord', 40))),
            h('div', {}, h('b', {}, `${D.dead.map((q) => q.name).join(' and ')} ${D.dead.length > 1 ? 'are' : 'is'} dead`), h('span', { 'data-n': 'report-why' }, D.head)),
          )
        : h('div.rpwhy', { 'data-n': 'report-why' }, D.head),
      h(
        'div.rpbody' + (D.line.length > 2 ? '' : '.one'),
        {},
        h(
          'div',
          {},
          h('h3', {}, 'What decided it'),
          ...D.rows.map((x) =>
            h(
              'div.rprow',
              {},
              h('span', {}, x.text),
              h(
                'span.rpside',
                {},
                h('i', {
                  style: `${x.n > 0 ? 'left:50%' : 'right:50%'};width:${((Math.abs(x.n) / top) * 50).toFixed(1)}%;background:${x.n > 0 ? YOU : THEY};border-radius:${x.n > 0 ? '0 4px 4px 0' : '4px 0 0 4px'}`,
                }),
              ),
            ),
          ),
          D.rows.length
            ? h('div.rprow', {}, h('span'), h('span.rpfor', {}, h('span', {}, 'for them'), h('span', {}, 'for you')))
            : h('span', {}, 'Neither side had a great advantage.'),
          D.choices.length ? h('h3.rpmore', {}, 'Choices in the fight') : null,
          ...D.choices.map((q) =>
            h(
              'div.rpchoice',
              {},
              h('span', {}, clock(q.t)),
              h('span', {}, q.text),
              h(
                'b.' + (q.paid > 0 ? 'up' : q.paid < 0 ? 'down' : 'none'),
                {},
                q.paid > 0 ? 'It helped' : q.paid < 0 ? 'Did not help' : 'No difference',
              ),
            ),
          ),
        ),
        D.line.length > 2 ? h('div', {}, h('h3', {}, 'What each side had left'), chart(D, point), ...turns) : null,
        D.extra.length || s.also?.length ? h('div.rpextra', {}, [...D.extra, ...(s.also || [])].join(' ')) : null,
      ),
      h(
        'div.rplesson',
        { 'data-n': 'report-lesson' },
        h('div.grow', {}, h('small', {}, 'Next time'), D.lesson),
        ordered
          ? h('b', { 'data-n': 'report-done' }, `Ordered: ${ordered.toLowerCase()}.`)
          : D.fix
            ? act({ n: 'fix', t: D.fix.text, s: D.fix.sub, cost: D.fix.cost, cmd: D.fix.cmd, go: D.fix.go }, R.won ? 'parch' : 'brass')
            : null,
      ),
      h(
        'div.stopacts' + (D.acts.length ? '.many' : ''),
        {},
        ...D.acts.map((a) => act(a, a.gold ? 'brass' : 'oak')),
        R.won ? null : back_btn(ui, R.f) || (can_go_back(c.level) ? null : h('span.rpnoback', { 'data-n': 'report-no-back' }, `${back_words(c.level)} (${c.level === 'hard' ? 'Hard' : 'Brutal'})`)),
        btn('Go there', 'oak', { cls: 'big', n: 'report-fly' }, () => {
          go_on();
          k.fly(R.p, 44);
        }),
        btn('Go on', D.acts.some((a) => a.gold) || (D.fix && !R.won) ? 'oak' : 'brass', { cls: 'big', n: 'report-close' }, () => go_on()),
      ),
    );
  };
  draw();
}
