// A running siege as one card: how it stands, every way there is, and the storm. The rules are sim/siege.js (order `siege`, data `siege_view`).
//   siege_sheet(c, pl)   what the card says, plain data: { title, sub, tip, last, bars, ways, no, storm, side }. null = no siege of yours, and nobody stands round it
// It opens from the card of the place, from the card of the army that stands round it, and from the feed (go 'place:<id>:siege').
import { n_many } from '../../sim/leaf.js';
import { h, btn, ic } from '../dom.js';
import { on_card } from '../../sim/cards.js';
import { siege_view, SIEGE, GROUND_WAYS } from '../../sim/siege.js';
import { AWAKE } from '../../sim/forts.js';
import { odds_ask, range10 } from '../../sim/scry.js';
import { storm_question } from '../../sim/power/ops.js';
import { fronts } from '../../sim/plan.js';
import { intel_of } from '../../sim/intel.js';
import { count } from '../../sim/city.js';
import { sheets } from './card.js';
import { way_pic } from './siege_pics.js';
import { camp_tools } from '../../sim/power/ops.js';

const bare = (t) => String(t || '').replace(/\.$/, ''),
  whole = (n) => Math.round(n * 100),
  even = (n) => Math.round(n * 50) / 50, // bars move in steps of two, so that the card is not drawn anew all the time
  far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const clock = (s) => (s < 10 ? 'a moment' : s < 90 ? `${Math.ceil(s / 10) * 10} s` : `${Math.round(s / 60)} min`);
const DAY = 240;
// How a storm goes, a line for each rule (field.js, strategy.js, forts.js)
const RULES_OUT = [
    'Their courage falls with every wall and every hungry day. Without courage they give up once you are inside',
    'Towers shoot at your bowmen first, walls at whoever stands below them',
    'Your shooters cover the breach from outside, and go in when half of the others are through',
    'After nine and a half minutes your men go home',
  ].join('\n'),
  RULES_IN = [
    'Men without courage give up once the enemy stands inside. Full stomachs and a short siege keep it up',
    'Dig when they dig: with 3 engineers you find the mine 3 out of 4 times',
    'Hold the walls for nine and a half minutes and they go home',
  ].join('\n');
// A fresh garrison (AWAKE in forts.js), by the age of those who storm
const MORE = (k) => (k >= 1.75 ? 'about twice the harm' : k >= 1.45 ? 'half as much harm again' : 'a third more harm'),
  fresh = (age, out) => {
    const k = AWAKE.k[Math.min(7, age)] || 1;
    if (k <= 1) return '';
    return out ? `\nA fresh guard does ${MORE(k)}, until you have done what is best on this ground` : `\nYour guard does ${MORE(k)} as long as they have not found the best way in`;
  };

// ---------------------------------------------------------------- the words
// What a way of the ground brings, out of its own numbers
function gift(id) {
  const W = GROUND_WAYS[id],
    L = [];
  if (W.gift.gate) L.push('opens a gate');
  if (W.gift.wall) L.push('opens the far side');
  if (W.gift.shells) L.push('their guns run short of shells');
  if (W.gift.guns) L.push('their wall guns fall silent');
  if (W.spirit) L.push(`spirit \u2212${-W.spirit}`);
  if (W.hunger) L.push('they starve faster');
  if (W.gift.nerve && !L.length) L.push('they lose heart in the storm');
  if (W.night) L.push('only in a storm by night');
  return L.join(', ');
}
function out_way(c, pl, V, w) {
  const s = pl.siege,
    front = V.front?.left ?? 1,
    t = w.secs ? clock(w.secs) : '',
    done = { ring: s.ring, guns: 1 - front, mine: s.mine?.k || 0 }[w.id] ?? s.own?.[w.id]?.k ?? 0,
    gives = {
      ring: w.secs === null ? bare(V.food.why) : `Food for about ${t}`,
      guns: `A piece falls in ${t}, spirit \u22129 each${V.fell ? `. ${V.fell} of ${SIEGE.wide} down` : ''}`,
      mine: `${t}, then a wall falls with the storm. Their engineers may find it`,
      talk: V.spirit <= SIEGE.listen ? 'They would listen now' : `They listen at spirit ${SIEGE.listen}. Now ${V.spirit}: they say no`,
    }[w.id] ?? `${t}: ${gift(w.id)}`;
  return {
    ...{ id: w.id, name: w.name, words: w.words, gives, cost: w.cost, now: w.now ? 1 : 0, best: w.best && !w.now ? 1 : 0, bad: w.bad ? 1 : 0 },
    bar: w.id !== 'talk' && (w.now || done > 0.02) ? even(Math.min(1, done)) : undefined,
    off: w.ok ? '' : bare(w.why),
    done: w.ready && w.id !== 'guns' ? 1 : 0,
    cmd: { do: 'siege', place: pl.id, way: w.id },
  };
}
function in_way(c, pl, V, w) {
  const s = pl.siege,
    help = w.id === 'friends' && w.ok ? [...c.armies.values()].filter((a) => a.owner === 'you' && !a.fight && !a.sea && count(a.units) && far(a.p, pl.p) > 20).sort((a, b) => far(a.p, pl.p) - far(b.p, pl.p))[0] : null, // prettier-ignore
    gives = {
      hold: 'Costs nothing, and the food goes as fast as ever',
      ration: 'Food lasts 50% longer, spirit \u22123 a minute',
      sally: `Fight right now: ${V.foes} of yours against ${V.men}`,
      dig: s.mine ? `They are digging. You find them 3 out of 4 times, otherwise 2 out of 5` : 'No digging is heard yet. Good to have beforehand',
      brace: s.brace >= SIEGE.brace ? 'It stands: courage +40 and cover when they storm' : `Ready in ${clock(SIEGE.brace - (s.brace || 0))}. Then courage +40 and cover when they storm`,
      friends: s.relief ? 'They are on the way' : help ? `${help.name}, ${n_many(count(help.units), 'man', 'men')}` : '',
      burn: 'Ring \u221235, they lose a few men. Spirit \u22125, and people grieve',
    }[w.id];
  return {
    ...{ id: w.id, name: w.name, words: w.words, gives, cost: {}, now: w.now ? 1 : 0, best: 0, bad: 0, off: w.ok ? '' : bare(w.why), done: 0 },
    cmd: { do: 'siege', place: pl.id, way: w.id },
  };
}
const TOOL = { ladder: ['ladder', 'ladders'], long_ladder: ['long ladder', 'long ladders'], ram: ['ram', 'rams'], thrower: ['stone thrower', 'stone throwers'] },
  tool_words = (N) => {
    const L = Object.keys(N).map((k) => (N[k] === 1 ? `a ${TOOL[k]?.[0] || k}` : n_many(N[k], ...(TOOL[k] || [k, k]))));
    return L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L.at(-1)}` : L[0];
  };
// The chance of "Storm it now", worked out as the page of the plan does it (the same question, the same played fights), a little more at every look.
// The card said "It may go either way" out of a quick sum of one army while the page said "about 1 in 10": one number and one wording, or honestly none yet.
const WORK = 'Your captains still work it out';
export function storm_word(c, pl, ms = 12) {
  const L = [...c.armies.values()].filter((a) => a.owner === 'you' && !a.fight && !a.sea && count(a.units) && a.order?.place === pl.id && ['surround', 'storm', 'camp'].includes(a.order.do));
  if (!L.length) return { word: '', risk: 0 };
  const units = {},
    engines = {};
  for (const a of L) {
    for (const k in a.units) units[k] = (units[k] || 0) + a.units[k];
    for (const k in a.engines || {}) engines[k] = (engines[k] || 0) + a.engines[k];
  }
  const q = odds_ask(c, storm_question(c, { to: pl.id, go: L.map((a) => ({ army: a.id })), units, engines, hero: L.find((a) => a.hero)?.hero || '' }), () => performance.now()),
    A = q && (q.done ? q.state() : q.step(ms));
  if (!A || !(A.fights > 0 || A.done || q.done)) return { word: WORK, risk: 0 };
  const n = Math.max(1, Math.min(9, Math.round(A.win * 10))),
    word = A.guess ? range10(A.lo, A.hi) : A.win > 0.965 ? 'almost sure' : A.win < 0.045 ? 'almost hopeless' : `about ${n} in 10`;
  return { word: word[0].toUpperCase() + word.slice(1), risk: A.win < 0.42 ? 1 : 0 };
}
export function siege_sheet(c, pl) {
  const V = c.full && pl && siege_view(c, pl);
  if (!V?.side) return null;
  const out = V.side === 'out',
    a = c.armies.get(pl.siege.army),
    left = out ? (V.ways.find((w) => w.id === 'ring')?.secs ?? null) : pl.flow?.food < 0 ? (pl.store.food / -pl.flow.food) * DAY : null,
    fed = out ? Math.min(1, V.food.days / 2.5) : Math.min(1, (pl.food_days || 0) / 10),
    L = (out ? V.ways.filter((w) => w.id !== 'storm') : V.hold).map((w) => (out ? out_way : in_way)(c, pl, V, w)),
    why = (R) => R.map((r) => `${r.text} ${r.n > 0 ? '+' : '\u2212'}${Math.abs(Math.round(r.n))}`).join(', '),
    sure = !out || intel_of(c, 'you', pl).lvl > 1,
    F = out && a && !a.fight ? storm_word(c, pl) : null,
    edge = V.edge.filter((r) => r.n > 0).sort((x, y) => y.n - x.n),
    S = out ? c.preview({ do: 'siege', place: pl.id, way: 'storm' }) : null,
    T = out && a && !a.fight ? camp_tools(c, a, pl) : null,
    run = out && V.way === 'guns' ? fronts(c, pl, 'you').filter((f) => f.piece).slice(0, 3) : []; // prettier-ignore
  return {
    ...{ side: V.side, title: out ? `Siege of ${pl.name}` : `${pl.name} is surrounded` },
    sub: out ? `${V.men} of yours outside${sure ? `, ${V.foes} inside` : ''}` : `${V.men} of ${c.who(V.by)} outside, ${V.foes} inside`,
    rules: out ? '' : RULES_IN + fresh(c.age_of(V.by), false),
    tip: V.ground ? (out && V.ground.tip) || V.ground.words : '',
    last: V.wait ? `Work stands still for ${clock(V.wait)}.` : V.relief && out ? `Help for ${pl.name} is on the way.` : V.last || '',
    bars: [
      {
        ...{ id: 'spirit', t: out ? 'Their spirit' : 'Spirit inside', v: V.spirit, bar: even(V.spirit / 100) },
        why: V.spirit_now.length ? `Each minute: ${why(V.spirit_now)}` : V.spirit_why.length ? `So far: ${why(V.spirit_why.slice(0, 4))}` : 'At 0 the gate opens by itself',
      },
      {
        ...{ id: 'food', t: out ? 'Their food' : 'Your food', v: left === null ? (out ? 'no end' : 'enough') : clock(left), bar: even(fed) },
        why: out ? V.food.why : 'When it is gone they lose heart fast',
      },
      { id: 'ring', t: out ? 'Your ring' : 'Their ring', v: V.closed ? 'closed' : whole(V.ring), bar: even(V.ring), why: out ? V.slip.replace(', harbor closed', '') : 'A loose ring lets bread through' },
    ],
    ways: L.filter((w) => !w.off),
    no: L.filter((w) => w.off),
    fronts: run.length > 1 ? run.map((f) => ({ id: f.id, t: bare(f.words) || f.id, on: f.piece === V.front?.piece ? 1 : 0, cmd: { do: 'siege', place: pl.id, way: 'guns', front: f.id } })) : [], // prettier-ignore
    tools: T && { t: T.cmds.length ? `Build ${tool_words(T.need)}` : 'They build in camp', s: T.cmds.length ? T.off ? bare(T.off) : `Ready in about ${clock(T.secs + T.now)}. With them the storm gets over the wall or through it` : `Ready in about ${clock(T.now)}`, cost: { wood: T.wood }, cmds: T.cmds, off: T.off ? 1 : 0 }, // prettier-ignore
    storm: S
      ? {
          ...{ off: S.ok ? '' : bare(S.why), word: F ? F.word : '', risk: F ? F.risk : 0, sum: edge.reduce((n, r) => n + r.n, 0) },
          ...{ rows: edge.slice(0, 3).map((r) => `${bare(r.text)} +${r.n}`), cmd: { do: 'siege', place: pl.id, way: 'storm' }, plan: `plan:${pl.id}:${a?.id || ''}` },
          ...{ need: bare(V.need.words), few: V.need.few ? 1 : 0, tip: `${bare(V.need.words)}\n${RULES_OUT}${pl.kind === 'castle' ? fresh(c.age_of('you'), true) : ''}` },
        }
      : null,
  };
}

// ---------------------------------------------------------------- the way in
const spot = (c, hit) => c.places.get(hit.place || c.land.pieces.get(hit.piece)?.place);
const plain = (L, ...away) => L.filter((a) => a && !away.includes(a.n)).map((a) => (a.gold ? { ...a, gold: 0 } : a));
for (const kind of ['foreign', 'village', 'camp', 'city', 'taken'])
  on_card(kind, (c, hit, x, card) => {
    const pl = spot(c, hit),
      s = pl?.siege;
    if (!c.full || !s || (s.by !== 'you' && pl.owner !== 'you')) return card;
    if (x === 'siege') {
      const d = siege_sheet(c, pl);
      return d ? { ...card, ...{ key: 'siege:' + pl.id, title: d.title, sub: d.sub, back: 1, acts: [], more: [], sheet: 'siege', siege: d, place: pl.id } } : card;
    }
    if (x) return card;
    const act = { n: 'siege', t: s.by === 'you' ? 'The siege' : 'Hold the siege', s: `Spirit ${Math.round(s.spirit ?? 100)} of 100. Choose what they do`, ic: 'siege', go: 'card:siege', gold: 1 }; // prettier-ignore
    return { ...card, acts: [act, ...plain(card.acts, 'plan', 'raise')].slice(0, 4), more: plain(card.more) };
  });
on_card('army', (c, hit, x, card) => {
  const a = c.armies.get(hit.army),
    pl = c.places.get(a?.order?.place);
  if (x || a?.fight || !c.full || pl?.siege?.by !== 'you' || !['surround', 'storm'].includes(a.order.do) || a.path?.length) return card;
  const act = { n: 'siege', t: 'The siege', s: `${pl.name}, spirit ${Math.round(pl.siege.spirit)} of 100`, ic: 'siege', go: `place:${pl.id}:siege`, gold: 1 };
  const L = [act, ...plain(card.acts, 'plan')]; // an attack on hold brings four of its own: the last one stands behind More
  return { ...card, acts: L.slice(0, 4), more: [...plain(card.more), ...L.slice(4)].slice(0, 4) };
});

// ---------------------------------------------------------------- the drawing
sheets.siege = (view, d) => {
  dress();
  const D = d.siege,
    out = D.side === 'out',
    order = (cmd, sound) => {
      const r = view.k.act(cmd);
      if (r.ok) view.ui.game.sound.play(sound, 0.45);
      if (view.hud.hit) view.again();
      return r;
    };
  const row = (w) => {
    const b = btn('', w.now ? 'brass' : 'parch', { cls: 'sgway' + (w.now ? ' now' : ''), n: 'siege-' + w.id, tip: w.bad ? 'Bad on this ground' : undefined }, () =>
      w.now || order(w.cmd, { guns: 'drum_near', talk: 'news', sally: 'horn_near', mine: 'hammer1', dig: 'hammer1' }[w.id] || 'click'),
    );
    b.append(
      h('span.sgpic', { html: way_pic(w.id, 58) }),
      h(
        'span.grow',
        {},
        h('b', {}, w.name, w.now ? h('i.sgtag', {}, 'now') : w.best ? h('i.sgtag.best', {}, 'best here') : null),
        h('small', {}, bare(w.words)),
        h('small.sggives', {}, w.gives),
        w.bar !== undefined ? h('span.fbar', {}, h('i', { style: `width:${whole(w.bar)}%` })) : null,
      ),
      view.cost(w.cost) || '',
    );
    return b;
  };
  const S = D.storm;
  return [
    h(
      'div.pchead',
      {},
      btn('', 'none', { ic: 'undo', icSize: 18, cls: 'pcback', tip: 'Back to the place', n: 'siege-back' }, () => view.hud.follow('card:')),
      h('div.grow', {}, h('h3', {}, D.title), h('div.pcsub', {}, D.sub)),
      btn('', 'none', { ic: 'cross', icSize: 13, cls: 'pcx', tip: 'Close (Esc)', n: 'card-close' }, () => view.hud.closeCard()),
    ),
    h(
      'div.sgbars',
      {},
      D.bars.map((b) => h('div', { 'data-tip': b.why, 'data-n': 'siege-bar-' + b.id }, h('span', {}, b.t), h('b', {}, b.v), h('span.fbar', {}, h('i', { style: `width:${whole(b.bar)}%` })))),
    ),
    D.last || D.tip ? h('div.sglast', { 'data-n': 'siege-last', 'data-tip': out ? undefined : D.rules }, D.last || D.tip) : null,
    h('div.sgways', {}, D.ways.map(row)),
    D.fronts.length
      ? h(
          'div.ppick',
          {},
          h('span.lab', {}, 'Aim at'),
          h('div.pseg', {}, D.fronts.map((f) => btn(f.t, 'none', { cls: 'seg' + (f.on ? ' on' : ''), n: 'siege-front-' + f.id }, () => f.on || order(f.cmd, 'click')))),
        )
      : null,
    D.no.length
      ? h('div.sgno', {}, D.no.map((w) => h('div' + (w.done ? '.done' : ''), { 'data-n': 'siege-no-' + w.id }, ic(w.done ? 'tick' : 'cross', 13), h('span', {}, h('b', {}, w.name), ' ', w.off + '.'))))
      : null,
    out && S
      ? h(
          'div.sgstorm',
          {},
          (() => {
            const b = btn('', S.risk ? 'red' : 'brass', { cls: 'pact', off: !!S.off, n: 'siege-storm' }, () => order(S.cmd, 'horn_near'));
            b.append(
              h('span.sgpic', { html: way_pic('storm', 58) }),
              h('span.grow', { 'data-tip': S.tip }, h('span', {}, 'Storm it now'), h('small', {}, S.off || [bare(S.word), S.sum ? `the siege adds ${S.sum}` : 'the siege adds nothing yet'].filter(Boolean).join(', '))),
            );
            return b;
          })(),
          D.tools
            ? (() => {
                const T = D.tools,
                  b = btn('', 'parch', { cls: 'sgway sgtools', off: !!T.off || !T.cmds.length, n: 'siege-tools' }, () => T.cmds.every((cmd) => order(cmd, 'hammer1').ok));
                b.append(h('span.grow', {}, h('b', {}, T.t), h('small.sggives', {}, T.s)), (T.cmds.length && view.cost(T.cost)) || '');
                return b;
              })()
            : null,
          S.few ? h('div.sgneed', { 'data-n': 'siege-need' }, S.need) : null,
          S.rows.length ? h('div.sgedge', {}, S.rows.map((t) => h('span', {}, t))) : null,
          btn('Plan the storm first', 'none', { cls: 'pcmore sgplan', n: 'siege-plan' }, () => view.hud.follow(S.plan)),
        )
      : null,
  ];
};
let on = false;
function dress() {
  if (on) return;
  on = true;
  document.head.append(
    h(
      'style',
      {},
      `
.playcard.siege { width:392px; } .playcard.siege .pcin { gap:7px; padding:12px 14px 10px; } .siege .pchead { min-height:44px; gap:8px; } .siege .pchead h3 { font-size:22px; }
.sgbars { display:grid; grid-template-columns:1fr 1.45fr 1fr; gap:4px 13px; } .sgbars > div { display:grid; grid-template-columns:1fr auto; column-gap:6px; align-items:baseline; font:400 14px/1.15 Palatino,serif; color:var(--ink2); white-space:nowrap; } .sgbars b { font:700 14px/1.1 Palatino,serif; color:#3b1d08; } .sgbars .fbar { grid-column:1/3; }
.sgbars > div:first-child .fbar i { background:linear-gradient(#c8745a,#a63324); } .sgbars > div:nth-child(2) .fbar i { background:linear-gradient(#dcae55,#b27f28); }
.sglast { font:italic 15px/1.2 Palatino,serif; color:var(--ink2); padding-left:9px; border-left:3px solid #a9803f; }
.sgways { display:flex; flex-direction:column; gap:5px; } .k.sgway { justify-content:flex-start; width:100%; box-sizing:border-box; padding:4px 9px 5px 5px; gap:9px; text-align:left; white-space:normal; } .sgway b { font:700 16px/1.1 Palatino,serif; } .sgway small, .sgstorm small { display:block; font:400 14px/1.15 Palatino,serif; margin-top:1px; } .sgway small.sggives { font-style:italic; color:#6a3010; } .sgway.now small.sggives { color:inherit; } .sgway.now { cursor:default; }
.sgpic { flex:none; display:block; line-height:0; border-radius:5px; overflow:hidden; box-shadow:0 0 0 1.5px #6b4518,0 2px 4px rgba(50,24,4,.4); }
.sgtag { margin-left:7px; padding:1px 6px 2px; border-radius:4px; background:rgba(59,29,8,.85); color:#ffe9bd; font:italic 14px/1 Palatino,serif; } .sgtag.best { background:#5f7d35; color:#fff; }
.sgno { display:flex; flex-direction:column; gap:3px; font:400 14px/1.2 Palatino,serif; color:var(--ink2); } .sgno > div { display:flex; gap:7px; align-items:baseline; } .sgno .ico { flex:none; color:#8a1f12; } .sgno .done .ico { color:#4c6b22; }
.sgstorm { display:flex; flex-direction:column; gap:4px; } .sgstorm .k.pact { padding:4px 10px 5px 5px; } .sgneed { font:400 14px/1.2 Palatino,serif; color:#8a1f12; } .sgedge { display:flex; flex-wrap:wrap; gap:2px 12px; font:400 14px/1.2 Palatino,serif; color:#3f5a14; } .k.none.sgplan::after { content:""; }
@media (max-height:840px) { .sgway small:not(.sggives) { display:none; } .playcard.siege .pcin { gap:5px; padding:8px 14px 7px; } .siege .pchead { min-height:38px; } .siege .sglast { font-size:14px; line-height:1.15; } .siege .sgpic svg { width:48px; height:35px; } .sgways { gap:4px; } .siege .k.sgway { min-height:0; padding:3px 9px 4px 5px; } .siege .sgstorm { gap:3px; } .siege .sgstorm .k.pact { min-height:0; padding:3px 10px 4px 5px; } .siege .sgno { gap:2px; line-height:1.15; } } @media (min-height:841px) { .playcard.siege { width:436px; } }
`,
    ),
  );
}
