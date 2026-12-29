// The threshold to a new age. Page 'jump': on one page what your house did, what the new age brings, who sits in the chair, which power the house takes, and the button.
// Then the quiet years: the old ruler, the years run by, the land turns in a ring of light and the first houses are new. docs/full/play.md 10.4, docs/full/power.md 14.2.
//   did(c)          what your house did in this age: { nums: [{n, t}], lines: [text] }   no page in it, tests read it
//   brings(c, n)    what age n brings: { units, builds, goods, danger, kings }
//   offer(c, n)     { heirs, power: {age, list}, masters, power_new } the choices
//   begin(c, pick)  the orders: age, then the power. pick = { heir, power, hero }. The answer of the first
//   turned(c)       what the quiet years did, from c.play.arc.turn, three short lines at most
//   jump_watch(ui)  shows who will break away after the eighth crown, and says once in an age, on a card, that the way is open; after the change a second card leads to "Make all new" (hud.js)
//   gate_waits(c)   '' or what in the land keeps the card of the open way back: a fight of yours, or an enemy at a wall of yours. A war that goes on somewhere is none
//   dawn_now(c)     what is said of the old buildings after a change: 'card', 'line' (he cannot pay a tenth, or has just given an order) or ''
//   goes_on(c)      the fights and sieges of yours that go on through the change
//   years_pass(ui, x)  the scene, at most LONG seconds; a click or any key ends it, and nothing is lost by that
import { n_many } from '../../sim/leaf.js';
import { h, btn, ic, fill } from '../dom.js';
import { crest } from '../icons.js';
import { add_page } from './pages.js';
import { picture } from './drawer_build.js';
import { portrait } from './letter.js';
import { is_quiet, count_card, has_room, morning, morning_begins } from './stop.js';
import { old_buildings, old_price, dawn_spot } from '../../sim/growth.js';
import { hold_skin } from './skin_age.js';
import { vista, art as drawing } from '../research_art.js';
import { watch_faces } from '../power/king_card.js';
import { AGE, age_of } from '../../sim/ages.js';
import { TECH, has } from '../../sim/research.js';
import { YEARS } from '../../sim/eras.js';
import { UNITS } from '../../sim/units.js';
import { Defs } from '../../sim/defs.js';
import { KEY_GOODS, COMFORTS } from '../../sim/goods_table.js';
import { name_of } from '../../sim/goods.js';
import { KINGDOMS } from '../../sim/power/kingdoms.js';
import { rel } from '../../sim/power/relations.js';
import { descendants, SKILLS } from '../../sim/heirs.js';
import { BOONS } from '../../sim/boon.js';
import { ruler, TRAITS } from '../../sim/people.js';
import { hero_role, HERO_ROLES } from '../../sim/fame.js';
import { seat } from '../../sim/seat.js';
import { pc } from '../../sim/slots.js';
import { sunder_view } from '../../sim/power/turn.js';
import { CALM } from '../../sim/power/realms.js';

const LAST = AGE.length,
  DAY = Defs.CITY.day,
  LONG = 15, // seconds of the scene
  DARK = 5.2, // of them the quiet years
  // the first line soldier, something fast or loud, something large
  SHOW = {
    2: ['musket', 'cuirassier', 'cannon'],
    3: ['rifle', 'gatling', 'howitzer'],
    4: ['infantry', 'tank', 'flak'],
    5: ['maintank', 'paratroop', 'launcher'],
    6: ['strider', 'dronehand', 'raillance'],
    7: ['voidmarine', 'beamrifle', 'titan'],
  },
  BUILT = {
    2: ['bank', 'gunfoundry', 'observatory'],
    3: ['station', 'steelworks', 'infirmary'],
    4: ['airfield', 'refinery', 'tankworks'],
    5: ['airport', 'reactor', 'stadium'],
    6: ['fusion', 'robotworks', 'launchpad'],
    7: ['spire', 'skydock', 'dome'],
  },
  DANGER = {
    2: 'Cannon. Old walls fall fast, bastions hold.',
    3: 'Strikes, smog and market crashes. Guns that shoot over walls.',
    4: 'Bombs from the sky. Build sky guns and bunkers.',
    5: 'Missiles that cross the whole land. Reactors can burn.',
    6: 'Machines that go wrong, and thieves who come through the net.',
    7: 'Space weapons, solar storms, and meteors.',
  },
  QUIET = {
    2: 'The bell rings for weddings and for funerals, and one day for neither. Children who never held a sword grow old.',
    3: 'The engine never stops. Somebody oils it, then his daughter does, then hers.',
    4: 'Trains bring letters, then newspapers, then young men in the same coat.',
    5: 'The quiet valley is quiet. People plant trees where the trenches were.',
    6: 'Everybody talks to everybody, day and night. Now and then somebody listens.',
    7: 'The ladder hums in the wind. Children wave at it, and later they climb it.',
  };
const low = (s) => s[0].toLowerCase() + s.slice(1),
  cap = (s) => s[0].toUpperCase() + s.slice(1),
  dot = (s) => (/[.!?]$/.test(s) ? s : s + '.'),
  first = (s) => s.split('. ')[0].replace(/\.$/, '') + '.',
  days = (n) => `${n} day${n === 1 ? '' : 's'}`;

// ---------------------------------------------------------------- what is on the page
// the books of this age: they were opened when its first ruler sat down
function books(c) {
  const n = age_of(c),
    from = Math.floor((c.play?.arc?.age_t?.[n - 1] || 0) / DAY) - 1,
    L = (c.annals || []).filter((a) => a.from >= from);
  return L.length ? L : (c.annals || []).slice(-1);
}
export function did(c) {
  const n = age_of(c),
    B = books(c),
    had = B[0]?.had || {},
    now = (k) => Math.max(0, (c.count[k] || 0) - (had[k] || 0)),
    mine = c._list().filter((q) => q.owner === 'you' && q.kind !== 'site'),
    people = mine.reduce((s, q) => s + Math.floor(q.people || 0), 0),
    known = AGE[n - 1].techs.filter((x) => has(c, x.id)).length,
    works = c.wonders.filter((w) => w.done && AGE[n - 1].works.some((x) => x.id === w.kind)).length;
  const nums = [
    { n: people, t: 'people' },
    { n: mine.length, t: mine.length === 1 ? 'place' : 'places' },
    { n: now('won'), t: now('won') === 1 ? 'fight won' : 'fights won' },
    { n: known, t: 'inventions' },
  ];
  if (works) nums.push({ n: works, t: works === 1 ? 'great work' : 'great works' });
  // what you chose yourself is remembered first, then the largest lines of the book
  const own = (c.play?.arc?.picks || []).filter((p) => p.age === n).map((p) => p.text),
    lines = B.flatMap((a) => a.lines)
      .filter((l) => !/^Carried the house/.test(l.text))
      .sort((a, b) => b.w - a.w || a.day - b.day)
      .map((l) => l.text);
  return { nums, lines: [...new Set([...own.slice(-2), ...lines].map(dot))].slice(0, 2) };
}
export function brings(c, n) {
  const A = AGE[n - 1],
    new_ = KEY_GOODS[n].filter((k) => !KEY_GOODS.slice(1, n).some((L) => L.includes(k))),
    comfort = Object.keys(COMFORTS).filter((k) => COMFORTS[k].age === n && n > 1);
  return {
    // the drawing is that of the invention which opens it
    units: SHOW[n].map((id) => ({ id, name: UNITS[id][0], art: A.techs.find((x) => TECH[x.id].fx.opens?.includes(id))?.id || '' })),
    // whatever the table above calls it, only what the age really has
    builds: [...BUILT[n].filter((id) => A.buildings.some((b) => b.id === id)), ...A.buildings.map((b) => b.id)]
      .filter((id, i, L) => L.indexOf(id) === i)
      .slice(0, 3)
      .map((id) => ({ id, name: Defs.HOUSE[id].name })),
    more: { units: Object.values(UNITS).filter((u) => u[1] === n).length, builds: A.buildings.length },
    goods: [...new_, ...comfort].map((k) => name_of(k)),
    danger: DANGER[n],
    kings: [...c.lords.values()]
      .filter((l) => l.alive && rel(c, 'you', l.id).met)
      .map((l) => ({ id: l.id, name: l.name, age: c.age_of(l.id) }))
      .sort((a, b) => b.age - a.age || (a.id < b.id ? -1 : 1)),
  };
}
export function kings_say(K, n) {
  if (!K.length) return 'You have met no other king yet.';
  const there = K.filter((k) => k.age >= n).length;
  return !there ? 'You are the first of all you know.' : there === 1 ? `${K[0].name} is there already.` : `${there} of ${K.length} kings are there already.`;
}
export function offer(c, n) {
  // boon.js takes the choices in their order: one that was never made (the first, too) goes before that of the new age
  const age = BOONS.find((r) => r.age <= n && !c.boon.picks[r.age])?.age || n,
    heroes = [...c.heroes.values()].filter((x) => !x.dead).sort((a, b) => (b.level || 1) - (a.level || 1));
  return { heirs: descendants(c, n), power: { age, list: BOONS.filter((r) => r.age === age) }, masters: heroes };
}
export function begin(c, pick, act = (x) => c.do(x)) {
  const r = act({ do: 'age', what: 'begin', heir: pick.heir, ...(pick.hero && { hero: pick.hero }) });
  if (r.ok && pick.power) act({ do: 'house_power', pick: pick.power });
  return r;
}

const list = (L) => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`),
  few = (L) => (L.length > 3 ? `${L.length} kings` : list(L));
export function turned(c) {
  const T = c.play?.arc?.turn;
  if (!T) return [];
  const [a, b] = T.men?.you || [0, 0],
    with_you = T.ended.filter((x) => x.includes('you')).map((x) => c.who(x[0] === 'you' ? x[1] : x[0])),
    kept = T.kept.filter((id) => c.lords.has(id)).map((id) => c.who(id)),
    out = [b > a ? `Your ranks filled: strength ${a} is now ${b}. The kings did the same.` : 'The kings filled their ranks.'];
  if (T.home?.length) out.unshift(`The men of ${few(T.home.map((id) => c.who(id)))} were on their way to you. They turned round and went home.`);
  if (kept.length) out.push(`${few(kept)} ${kept.length === 1 ? 'stands' : 'stand'} by the old alliance.`);
  if (with_you.length) out.push(`Your old treaties with ${few(with_you)} have run out.`);
  if (T.council.length) out.push(T.council.length === 1 ? `${T.council[0].name} sits on your council now, a pupil of ${T.council[0].was}.` : `${T.council.length} pupils sit on your council where their teachers sat.`);
  return out.slice(0, 3);
}
// What goes on through the change, in one sentence: your fights under the general, your sieges
export function goes_on(c) {
  const F = c.fights.filter((f) => f.owner.includes('you')),
    S = c._list().filter((q) => q.siege?.by === 'you' && !F.some((f) => f.place === q.id)),
    at = (f) => (c.places.get(f.place) ? `The fight for ${c.places.get(f.place).name}` : 'Your fight in the open'),
    out = [];
  if (F.length) out.push(F.length === 1 ? `${at(F[0])} goes on, and your general leads it.` : `${F.length} fights of yours go on, and your general leads them.`);
  if (S.length) out.push(`Your siege of ${list(S.map((q) => q.name))} goes on.`);
  return out.join(' ');
}
// ---------------------------------------------------------------- the page
const CSS = `
.veil .pgframe:has(> .jump) { position:relative; width:min(1320px,calc(100vw - 24px)); height:min(860px,calc(100vh - 50px)); padding:12px 18px 14px; display:flex; flex-direction:column; } .pgframe:has(> .jump) .pghead { position:absolute; right:20px; top:20px; z-index:5; } .pgframe:has(> .jump) .pghead h1 { display:none; }
.pgbody.jump { flex:1; min-height:0; display:grid; grid-template-rows:minmax(150px,1.15fr) auto auto 58px; gap:10px; overflow:hidden; color:var(--cream); }
.jump .ra { display:block; width:100%; height:100%; } .jump h3 { font-size:20px; line-height:1.1; color:var(--gold); } .jump small { font-size:14px; line-height:1.18; }
.jump .jtop { display:grid; grid-template-columns:minmax(0,.8fr) minmax(0,1.7fr); gap:12px; min-height:0; } .jump .jold, .jump .jnew { position:relative; overflow:hidden; border-radius:8px; border:2px solid #6f4d24; min-height:0; }
.jump .jold .ra { position:absolute; inset:0; filter:sepia(.75) brightness(.4); } .jump .jnew .ra { position:absolute; inset:0; animation:jnear 14s ease-out both; } @keyframes jnear { from { transform:scale(1.12); } }
.jump .jnew { border-color:#ffcf6a; box-shadow:0 0 26px rgba(255,190,80,.35); } .jump .jnew::after { content:""; position:absolute; inset:0; background:linear-gradient(90deg,rgba(12,7,3,.88),rgba(12,7,3,.7) 42%,rgba(12,7,3,0) 74%); }
.jump .jold > div, .jump .jnew > div { position:absolute; z-index:1; } .jump .jold > div { inset:12px 14px; display:flex; flex-direction:column; justify-content:space-between; gap:6px; background:none; text-shadow:0 1px 3px #000; } .jump .jnew > div { left:20px; top:0; bottom:0; width:54%; display:flex; flex-direction:column; justify-content:center; gap:7px; text-shadow:0 1px 4px #000; }
.jump .jyr { font-size:19px; letter-spacing:2px; color:#ffe3a3; } .jump .jnew h2 { font-size:clamp(38px,3.6vw,52px); line-height:1.02; color:#fff6df; } .jump .jnew p { font-size:17px; line-height:1.3; color:#fff0d2; }
.jump .jnums { display:flex; flex-wrap:wrap; gap:4px 18px; } .jump .jnums span { font-size:15px; } .jump .jnums b { display:block; font-size:27px; line-height:1; color:#fff0cf; } .jump .jold p { font-size:15px; line-height:1.22; }
.jump .jgifts { display:grid; grid-template-columns:1.25fr 1.25fr .72fr 1fr 1fr; gap:10px; } .jump .jg { border:1.5px solid #6f4d24; border-radius:7px; background:rgba(16,8,2,.42); padding:7px 10px 8px; min-width:0; display:flex; flex-direction:column; gap:4px; font-size:15px; line-height:1.2; } .jump .jg > b { color:var(--gold); font-size:16px; } .jump .jg > b small { font-weight:400; color:var(--cream2); }
.jump .jpics { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:4px; text-align:center; } .jump .jpics > div { min-width:0; display:flex; flex-direction:column; align-items:center; } .jump .jpics .dpic { width:100% !important; display:grid; place-items:center; } .jump .jpics .dpic { overflow:hidden; } .jump .jpics canvas { max-width:100%; height:135%; object-fit:contain; } .jump .jpics .jart { width:100%; border-radius:4px; overflow:hidden; border:1px solid #6f4d24; box-sizing:border-box; } .jump .jpics small { color:var(--cream2); }
.jump .jkings { display:flex; flex-wrap:wrap; gap:4px; } .jump .jkings span.jk { position:relative; opacity:.62; } .jump .jkings span.jk.there { opacity:1; box-shadow:0 0 0 2px #ffcf6a; border-radius:5px; }
.jump .jpick { display:grid; grid-template-columns:minmax(0,1.35fr) minmax(0,1fr); gap:14px; } .jump .jpick > div { display:flex; flex-direction:column; gap:6px; min-width:0; } .jump .jthree { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; flex:1; }
.jump .jc { all:unset; box-sizing:border-box; position:relative; cursor:pointer; border:2px solid #a5825a; border-radius:8px; padding:8px 9px; background:linear-gradient(#f3e2b8,#e2c88f); color:var(--ink); display:flex; flex-direction:column; gap:4px; font-size:15px; line-height:1.18; } .jump .jc:hover { border-color:#fff0c0; } .jump .jc:focus-visible { outline:3px solid #7fc0d2; } .jump .jc.on { border-color:#ffcf6a; box-shadow:0 0 0 3px #ffcf6a, 0 0 18px rgba(255,200,90,.7); }
.jump .jc b.jn { font:400 19px/1.05 Luminari,Palatino,serif; } .jump .jc b.jheir { display:block; width:fit-content; margin:2px 0 3px; padding:1px 7px 2px; border-radius:4px; background:#a63324; color:#fff3d9; font-size:13.5px; line-height:1.15; } .jump .jc small { color:var(--ink2); } .jump .jhead { display:grid; grid-template-columns:auto minmax(0,1fr); gap:9px; align-items:center; } .jump .jhead > div { display:flex; flex-direction:column; gap:3px; min-width:0; }
.jump .jsk { display:grid; grid-template-columns:44px minmax(0,1fr); gap:1px 5px; align-items:center; font-size:14px; line-height:1.1; } .jump .jsk i { display:block; height:7px; border-radius:3px; background:color-mix(in srgb,currentColor 18%,transparent); overflow:hidden; } .jump .jsk u { display:block; height:100%; background:currentColor; opacity:.7; }
.jump .jc .jgo { margin-top:auto; } .jump .jsign { width:44px; height:44px; border-radius:50%; display:grid; place-items:center; background:#5a3412; color:#ffe49a; --hole:#2b1505; --shade:rgba(20,8,2,.5); }
.jump .jfoot { display:flex; align-items:center; gap:14px; min-width:0; } .jump .jfoot .jsay { flex:1; min-width:0; font-size:15px; line-height:1.22; color:var(--cream2); } .jump .jmast { display:flex; align-items:center; gap:6px; font-size:15px; line-height:1.15; } .jump .jmast > span { max-width:128px; } .jump .jm { all:unset; cursor:pointer; border-radius:6px; padding:2px; } .jump .jm.on { box-shadow:0 0 0 3px #ffcf6a; }
.jump .jbegin { min-height:54px; font-size:21px; padding:0 30px; white-space:nowrap; } .jump .jbegin:not(:disabled) { animation:jglow 1.7s ease-in-out infinite; } @keyframes jglow { 50% { box-shadow:0 0 0 4px rgba(255,214,110,.75), 0 0 26px 6px rgba(255,190,60,.8); } }
@media (prefers-reduced-motion:reduce) { .jump .jbegin:not(:disabled), .jump .jnew .ra { animation:none; } }`;
let dressed = false;
function dress() {
  if (dressed) return;
  dressed = true;
  document.head.append(h('style', {}, CSS));
}
const who = (d, n) => ({ id: `jump${n}${d.id}${d.name}`, name: d.name, sex: d.sex, age: d.age, face: d.face, traits: d.traits, kin: d.kin });

class JumpPage {
  constructor(ui, box) {
    dress();
    box.classList.add('jump');
    Object.assign(this, { ui, box, k: ui.game.camp, c: ui.game.camp.c });
    this.n = Math.min(LAST, age_of(this.c) + 1);
    this.end = age_of(this.c) >= LAST;
    if (this.end) return void fill(box, h('div.jsay', {}, 'There is no age after this one.'));
    this.x = offer(this.c, this.n);
    // the heir you named is chosen already, the best hero too: only what is really open waits for you
    this.pick = { heir: this.x.heirs.find((d) => d.heir)?.id || '', power: '', hero: this.x.masters[0]?.id || '' };
    this.make();
    this.draw();
  }
  make() {
    const { c, ui, n } = this,
      A = AGE[n - 1],
      O = AGE[n - 2],
      D = did(c),
      B = brings(c, n),
      left = O.techs.filter((x) => !has(c, x.id)).length,
      high = innerHeight > 840,
      art = (html) => h('span', { style: 'display:contents', html }),
      tall = high ? 74 : 58,
      pics = (L) =>
        h(
          'div.jpics',
          {},
          ...L.map((x) =>
            h(
              'div',
              {},
              x.art ? h('span.jart', { style: `height:${tall}px`, html: drawing(x.art, 100, tall) }) : picture(ui, { build: x.id }, 104, tall),
              h('small', {}, x.name),
            ),
          ),
        );
    this.cards = { heir: new Map(), power: new Map(), hero: new Map() };
    const card = (what, id, ...kids) => {
      const b = h('button.jc', { type: 'button', 'data-n': `jump-${what}-${id}`, onclick: () => this.choose(what, id) }, ...kids);
      this.cards[what].set(id, b);
      return b;
    };
    const heir = (d) =>
      card(
        'heir',
        d.id,
        h(
          'div.jhead',
          {},
          ui.folk.pics.pic(who(d, n), { size: high ? 104 : 88 }),
          h(
            'div',
            {},
            h('b.jn', {}, `${d.name}, ${d.age}`),
            d.heir ? h('b.jheir', {}, 'Your heir') : null,
            ...['war', 'words', 'works'].map((k) =>
              h('div.jsk', { 'data-tip': `${SKILLS[k].name} ${d.skills[k]} of 10. ${SKILLS[k].does}` }, SKILLS[k].name, h('i', {}, h('u', { style: `width:${d.skills[k] * 10}%` }))),
            ),
          ),
        ),
        h(
          'div',
          { 'data-tip': d.traits.map((t) => `${TRAITS[t].name}: ${TRAITS[t].says}`).join('\n') },
          `${TRAITS[d.traits[0]].name}, but ${low(TRAITS[d.traits[1]].name)}.`,
        ),
        h('small', {}, `${dot(d.tie.text)} ${d.tie.does}`),
      );
    const power = (r) =>
      card(
        'power',
        r.id,
        h('div.jhead', {}, h('span.jsign', {}, ic(r.ic, 28)), h('b.jn', {}, r.name)),
        h('div', {}, r.help),
        h('small.jgo', {}, `Again after ${days(r.wait)}.`),
      );
    const M = this.x.masters;
    this.go_ = btn(`Begin ${low(A.name)}`, 'brass', { cls: 'jbegin', n: 'age-go' }, () => this.go());
    this.say = h('div.jsay', { 'data-n': 'jump-say' });
    this.calm = `All you built stays yours. For four days no king attacks you.${left ? ` The ${n_many(left, 'invention')} you leave behind cost half.` : ''}`.replace(
      'The 1 inventions you leave behind cost',
      'The one invention you leave behind costs',
    );
    fill(
      this.box,
      h(
        'div.jtop',
        {},
        h(
          'div.jold',
          { 'data-n': 'jump-old' },
          art(vista(O.id)),
          h(
            'div',
            {},
            h('div', {}, h('div.jyr', {}, `${YEARS[n - 2]} to ${YEARS[n - 1]}`), h('h3', {}, `${cap(c.house.name)} in ${low(O.name)}`)),
            h('div.jnums', {}, ...D.nums.map((x) => h('span', {}, h('b', {}, x.n.toLocaleString('en-US')), x.t))),
            D.lines.length ? h('p', {}, D.lines.join(' ')) : null,
          ),
        ),
        h('div.jnew', { 'data-n': 'jump-new' }, art(vista(A.id)), h('div', {}, h('div.jyr', {}, `The year ${YEARS[n - 1]}`), h('h2', {}, A.name), h('p', {}, first(A.dawn)))),
      ),
      h(
        'div.jgifts',
        {},
        h('div.jg', {}, h('b', {}, 'Soldiers ', h('small', {}, `${B.more.units} new kinds`)), pics(B.units)),
        h('div.jg', {}, h('b', {}, 'Buildings ', h('small', {}, `${B.more.builds} new`)), pics(B.builds)),
        h('div.jg', {}, h('b', {}, 'Goods'), ...(B.goods.length ? B.goods : ['The old ones, for new things']).map((t) => h('div', {}, t))),
        h('div.jg', {}, h('b', {}, 'Dangers'), h('div', {}, B.danger)),
        h(
          'div.jg',
          {},
          h('b', {}, 'The kings'),
          h('div', {}, kings_say(B.kings, n)),
          h(
            'div.jkings',
            {},
            ...B.kings.map((k) =>
              h('span.jk' + (k.age >= n ? '.there' : ''), { 'data-tip': `${k.name}: ${low(AGE[k.age - 1].name)}`, html: crest(KINGDOMS[k.id].look, high ? 29 : 25) }),
            ),
          ),
        ),
      ),
      h(
        'div.jpick',
        {},
        h('div', {}, h('h3', {}, 'Who carries the house on?'), h('div.jthree', {}, ...this.x.heirs.map(heir))),
        h('div', {}, h('h3', {}, 'One power, forever'), h('div.jthree', {}, ...this.x.power.list.map(power))),
      ),
      h(
        'div.jfoot',
        {},
        M.length > 1
          ? h(
              'div.jmast',
              { 'data-tip': 'He learns no more, but he stays. The others leave you, and the best of them leaves a school.' },
              h('span', {}, 'Which hero goes with you?'),
              ...M.map((x) => {
                const b = h(
                  'button.jm',
                  {
                    type: 'button',
                    'data-n': 'jump-hero-' + x.id,
                    'data-tip': `${x.name}, ${low(HERO_ROLES[hero_role(x)].name)}, level ${x.level || 1}`,
                    onclick: () => this.choose('hero', x.id),
                  },
                  portrait(ui, x.id, 46),
                );
                this.cards.hero.set(x.id, b);
                return b;
              }),
            )
          : null,
        this.say,
        this.go_,
      ),
    );
  }
  choose(what, id) {
    this.pick[what] = id;
    if (!this.ui.game.sound.cue('choice')) this.ui.game.sound.play('click', 0.45);
    this.draw();
  }
  // once a second too: a battle may be over, or have begun
  draw() {
    if (this.end) return;
    for (const what in this.cards)
      for (const [id, b] of this.cards[what]) {
        b.classList.toggle('on', this.pick[what] === id);
        b.setAttribute('aria-pressed', String(this.pick[what] === id));
      }
    const r = this.c.preview({ do: 'age', what: 'begin' }),
      { heir, power } = this.pick,
      text = !r.ok ? r.why : !heir && !power ? 'Choose who rules, and one power.' : !heir ? 'Choose who rules.' : !power ? 'Choose one power.' : goes_on(this.c) ? `All you built stays yours. For four days no king attacks you. ${goes_on(this.c)}` : this.calm;
    this.go_.disabled = !r.ok || !heir || !power;
    if (this.say.textContent !== text) this.say.textContent = text;
  }
  go() {
    const { ui, c, n, pick } = this,
      old = { ...ruler(c), dead: null },
      new_ = this.x.heirs.find((d) => d.id === pick.heir),
      said = did(c).lines,
      r = begin(c, pick, (x) => this.k.act(x));
    if (!r.ok) return this.draw();
    morning_begins(c); // no box over the first look at the new age
    this.k.age = n; // years() of campaign_game.js has nothing left to do: the scene turns the land
    ui.closeMenu();
    years_pass(ui, { n, old, new_: who({ ...new_, kin: 'ruler' }, n), lines: said, power: BOONS.find((b) => b.id === pick.power)?.name });
  }
}
add_page('jump', { title: '', make: (ui, box) => new JumpPage(ui, box) });

// ---------------------------------------------------------------- the page comes by itself, once
let look = 0,
  slip = null;
// all eight crowns are yours: which regions go in three days, unless you calm them
export function sunder_text(c) {
  const V = c.you && sunder_view(c);
  if (!V?.regions.length) return null;
  const R = V.regions,
    d = Math.max(1, Math.ceil(V.left / DAY));
  const names = list(R.map((r) => `${r.name} (calm ${r.calm})`));
  return { text: `${names[0].toUpperCase()}${names.slice(1)} will break away in ${days(d)}. Calm ${CALM.safe} keeps ${R.length === 1 ? 'it' : 'them'}.`, go: 'place:' + R[0].places[0] };
}
function sunder(ui, c) {
  const x = ui.game.camp.fight ? null : sunder_text(c);
  if (slip && (!x || slip.key !== x.text || !slip.isConnected)) {
    slip.remove();
    slip = null;
  }
  if (!x || slip) return;
  slip = btn(x.text, 'red', { n: 'sunder', cls: 'sunder', style: 'position:absolute;left:50%;top:106px;transform:translateX(-50%);max-width:560px;white-space:normal;font-size:16px', tip: 'Go there. More guards, a kinder rule or gifts make a place calm.' }, () => ui.hud?.follow(x.go));
  slip.key = x.text;
  (ui.hud.el ?? ui.root).append(slip); // it leaves the screen with the game it speaks of
}
const AT_WALL = 45; // seconds: an enemy army so near is more urgent than an age
export function gate_waits(c) {
  for (const f of c.fights) {
    if (!f.owner?.includes('you')) continue;
    if (f.wait || f.how === 'lead' || f.how === 'watch' || c.places.get(f.place)?.owner === 'you') return 'fight';
  }
  for (const a of c.armies.values()) {
    if (a.owner === 'you' || !a.seen || a.fight || c.places.get(a.order?.place)?.owner !== 'you' || !c.hostile('you', a.owner)) continue;
    if (['storm', 'surround', 'raid', 'siege'].includes(a.order.do) && c.eta(a) + Math.max(0, (a.hold || 0) - c.t) < AT_WALL) return 'wall';
  }
  return '';
}
// may a card open on this screen? Not over a page, a scene, a fight you look at, or a tool in the hand. An open drawer only puts it off for a while
const PUT_OFF = 15000;
let since = 0;
function screen_free(ui, S) {
  const g = ui.game,
    k = g.camp;
  if (!S || S.on || g.state !== 'land' || ui.menu || ui.big || g.paused || k.skip || k.fight || ui.hands.busy() || ui.hands.tool || ui.folk.tale.open || ui.hud.feed?.open || ui.orders?.aim || ui.root.classList.contains('photo')) return false;
  if (/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) return false; // he writes a name
  if (!ui.hud.tab && !ui.hud.open_) return true;
  return !ui.hud.tab && performance.now() - since > PUT_OFF;
}
export function jump_watch(ui) {
  const now = performance.now();
  if (now < look) return;
  look = now + 1500;
  const c = ui.game.camp?.c;
  if (!ui.hud || !c?.full || !c.play) return;
  sunder(ui, c);
  if (c.play.open?.on || on || age_of(c) >= LAST) return;
  const key = 'jump:' + (age_of(c) + 1),
    S = ui.folk?.scenes;
  dawn_card(ui, c, S);
  if (c.play.shown[key] !== undefined || !c.preview({ do: 'age', what: 'begin' }).ok) return void (since = 0);
  since ||= now;
  if (is_quiet(c) || gate_waits(c) || !screen_free(ui, S)) return;
  since = 0;
  ui.game.camp.note({ do: 'mark', k: key });
  count_card(c);
  ui.openStop(gate_card(c));
}
// ---------------------------------------------------------------- two cards, each once in an age
const num = (n) => Math.round(n).toLocaleString('en-US');
export function gate_card(c) {
  const n = age_of(c),
    A = AGE[n],
    B = brings(c, n + 1);
  return {
    id: 'gate',
    title: `${A.name} can begin`,
    text: `${AGE[n - 1].project.name} is finished, and your scholars know enough. The gate is open.`,
    cut: vista(A.id),
    facts: [{ t: `It brings ${B.more.units} new kinds of soldiers and ${n_many(B.more.builds, 'new building')}. All you built stays yours` }],
    acts: [
      { n: 'gate', t: `See ${low(A.name)}`, s: 'Choose who rules, and begin', go: 'jump', gold: 1 },
      { n: 'go-on', t: 'Not yet', s: 'It waits in the line at the top' },
    ],
  };
}
// all that is old now, in every place of yours
export function old_now(c) {
  const o = { n: 0, places: 0, cost: { gold: 0, wood: 0, stone: 0 } };
  for (const q of c._list()) {
    if (q.owner !== 'you' || q.kind === 'site' || !old_buildings(c, q).n) continue;
    const p = old_price(c, q);
    o.places++;
    o.n += p.n;
    for (const g in o.cost) o.cost[g] += p.cost[g];
  }
  return o;
}
export function renew_card(c) {
  const o = old_now(c);
  if (o.n < 5) return null;
  return {
    id: 'renew',
    title: `Build ${low(AGE[age_of(c) - 1].name)}`,
    text: `${num(o.n)} of your buildings${o.places > 1 ? ` in ${o.places} places` : ''} are from the old age. New ones work and defend better, and your towns look like today.`,
    cut: vista(AGE[age_of(c) - 1].id),
    facts: [{ t: `All together: ${num(o.cost.gold)} gold, ${num(o.cost.wood)} wood, ${num(o.cost.stone)} stone` }],
    acts: [
      { n: 'renew', t: 'Make all new', s: 'See the list, and press once', go: 'kingdom:cities:old', gold: 1 },
      { n: 'go-on', t: 'Later', s: 'Kingdom, Cities, Old buildings' },
    ],
  };
}
// after the first morning, when nothing else is open. It takes the room of a lesser card of this hour. Never right after an order of his, and never when he could not even begin:
// until then the line on top says it (bar.js), and the card comes when both are over, within two days
const AFTER_ORDER = 60, // seconds of his time
  BEGIN = 0.1; // so much of its gold must be there
export function dawn_now(c) {
  const n = age_of(c),
    T = c.play?.arc?.turn;
  if (n < 2 || T?.n !== n || c.t - T.t > 2 * DAY || c.play.shown['dawn:' + n] !== undefined || morning(c)) return '';
  const o = old_now(c);
  if (o.n < 5) return '';
  return c.wealth('gold') < o.cost.gold * BEGIN || pc(c) - (c.play.beat?.order_t ?? -1e9) < AFTER_ORDER ? 'line' : 'card';
}
export function dawn_line(c) {
  if (!dawn_now(c)) return null;
  const o = old_now(c);
  return { id: 'dawn', text: `${num(o.n)} of your buildings are from the old age. Make them new: ${num(o.cost.gold)} gold for all`, go: 'kingdom:cities:old', p: null, at: 0, of: 1, hot: false };
}
function dawn_card(ui, c, S) {
  const key = 'dawn:' + age_of(c);
  if (is_quiet(c) || gate_waits(c) || !screen_free(ui, S) || ui.hud.open_ || !has_room(c) || dawn_now(c) !== 'card') return;
  ui.game.camp.note({ do: 'mark', k: key });
  count_card(c);
  ui.openStop(renew_card(c));
}

// ---------------------------------------------------------------- the quiet years
const SCENE = `
#ui.newage > *:not(.jyears) { opacity:0 !important; pointer-events:none !important; } #ui.newage > .veil { background:none !important; }
#ui.agedone > * { animation:ageback .45s; } @keyframes ageback { from { opacity:0; } }
.jyears { position:absolute; inset:0; z-index:20; cursor:pointer; color:#fff6df; text-align:center; font-family:Palatino,serif; } .jyears .jdark { position:absolute; inset:0; background:radial-gradient(90% 90% at 50% 46%,rgba(10,7,14,.74),rgba(6,4,8,.95)); opacity:0; transition:opacity 1s; } .jyears.night .jdark { opacity:1; }
.jyears .jbox { position:absolute; left:50%; top:46%; transform:translate(-50%,-50%); width:min(1060px,92vw); display:flex; flex-direction:column; align-items:center; gap:14px; opacity:0; transition:opacity .8s; } .jyears.night .jq, .jyears.dawn .jd { opacity:1; }
.jyears .jd::before { content:""; position:absolute; left:50%; top:50%; width:100%; height:420px; transform:translate(-50%,-50%); background:radial-gradient(closest-side,rgba(8,6,4,.8),rgba(8,6,4,.62) 50%,rgba(8,6,4,0)); } .jyears .jd > * { position:relative; } .jyears.last .jd { opacity:0; }
.jyears .jrow { display:flex; align-items:center; justify-content:center; gap:46px; } .jyears .jrow > div { width:170px; display:flex; flex-direction:column; align-items:center; gap:8px; font-size:19px; line-height:1.15; transition:opacity 1.4s, filter 1.4s; } .jyears .jto { opacity:0; } .jyears.late .jto { opacity:1; } .jyears.late .jfrom { opacity:.42; filter:grayscale(1); }
.jyears .jrow > .jcount { font-size:clamp(80px,9vw,128px); line-height:1; width:auto; min-width:340px; font-variant-numeric:tabular-nums; color:#ffe3a3; } .jyears p { font-size:21px; line-height:1.35; max-width:720px; margin:0; } .jyears h1 { font-size:clamp(54px,6.4vw,92px); line-height:1.05; text-shadow:0 2px 18px rgba(0,0,0,.7); }
.jyears .jy { font-size:26px; letter-spacing:6px; text-indent:6px; color:#ffe3a3; } .jyears .jln { width:min(520px,60vw); height:2px; background:linear-gradient(90deg,transparent,#ffe3a3,transparent); } .jyears .jwho { display:flex; align-items:center; gap:14px; text-align:left; font-size:19px; line-height:1.3; }
.jyears .jd { top:25%; gap:9px; text-shadow:0 1px 3px #000, 0 0 10px rgba(0,0,0,.8); } .jyears .jwho > div { max-width:620px; } .jyears .jdid { font-size:17px; line-height:1.4; color:#ffe9c0; } .jyears .jskip { text-shadow:0 1px 3px #000, 0 0 8px #000; position:absolute; left:0; right:0; bottom:26px; font-size:15px; opacity:.75; }`;
let on = null;
export function years_pass(ui, x) {
  const root = ui.root,
    g = ui.game,
    k = g.camp,
    c = k.c,
    st = g.stage,
    n = x.n,
    s = seat(c)?.p || null,
    pics = ui.folk.pics,
    brief = g.settings?.scenes === false || !!globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
  on?.();
  if (!document.getElementById('jyears-css')) document.head.append(h('style', { id: 'jyears-css', 'data-keep': true }, SCENE));
  let free;
  hold_skin(new Promise((r) => (free = r))); // the buttons change their look while nobody sees them
  if (root.dataset) root.dataset.age = n;
  const count = h('div.jcount', {}, YEARS[n - 2]),
    e = h(
      'div.jyears',
      { 'data-n': 'jyears', role: 'status' },
      h('div.jdark'),
      h(
        'div.jbox.jq',
        {},
        h('div.jrow', {}, h('div.jfrom', {}, pics.pic(x.old, { size: 150 }), x.old.name), count, h('div.jto', {}, pics.pic(x.new_, { size: 150 }), x.new_.name)),
        h('p', {}, QUIET[n]),
      ),
      h(
        'div.jbox.jd',
        {},
        h('div.jy', {}, `The year ${YEARS[n - 1]}`),
        h('div.jln'),
        h('h1', {}, AGE[n - 1].name),
        h('div.jln'),
        h(
          'div.jwho',
          {},
          pics.pic(x.new_, { size: 84 }),
          h('div', {}, h('div', {}, `${x.new_.name} rules now.${x.power ? ` The house keeps a new power: ${x.power}.` : ''}`), x.lines.length ? h('div', {}, `People still tell it: ${x.lines[0]}`) : null),
        ),
        h('div.jdid', { 'data-n': 'jump-did' }, ...turned(c).map((t) => h('div', {}, t))),
      ),
      h('div.jskip', {}, 'Click to go on'),
    );
  const T = [],
    at = (sec, f) => T.push(setTimeout(f, sec * 1000)),
    t0 = performance.now(),
    dark = brief ? 0 : DARK;
  let ringed = false,
    houses = true;
  // the land takes the look of the new age, in a ring from your city
  const turn = (sec) => {
    if (ringed || g.camp !== k) return; // another save has been loaded: its land is not ours to turn
    ringed = true;
    st.set_age?.(n, sec, s && { x: s.x, y: s.y });
  };
  // one house after the other, never two in one picture
  const house = () => {
    if (g.camp !== k) return;
    const r = k.note({ do: 'age', what: 'dawn' });
    if (!r.ok || !r.at) return void (houses = false);
    st.update_world?.();
    if (houses) setTimeout(house, on ? 420 : 120);
  };
  const tick = () => {
    if (!on || ringed) return;
    const u = Math.max(0, Math.min(1, ((performance.now() - t0) / 1000 - 0.9) / (DARK - 1.6)));
    count.textContent = Math.round(YEARS[n - 2] + (YEARS[n - 1] - YEARS[n - 2]) * u * u * (3 - 2 * u));
    requestAnimationFrame(tick);
  };
  const key = (q) => {
    if (['Shift', 'Meta', 'Control', 'Alt'].includes(q.key)) return;
    q.preventDefault();
    q.stopImmediatePropagation();
    on?.();
  };
  const dawn = () => {
    turn(4.5);
    k.show_hour = 8;
    e.classList.remove('night');
    e.classList.add('dawn');
    if (!g.sound.cue('feast_start')) g.sound.play('horn_win', 0.6);
    at(0.7, house);
  };
  on = () => {
    on = null;
    T.forEach(clearTimeout);
    if (!ringed) {
      turn(2);
      house();
    } else if (houses && !(c.play.arc.turn?.dawn > 0)) house();
    free();
    removeEventListener('keydown', key, true);
    e.remove();
    if (g.camp === k) {
      k.show_hour = undefined;
      g.held = !!ui.menu || !!ui.folk?.tale?.open;
    }
    root.classList.remove('newage');
    root.classList.add('agedone');
    setTimeout(() => root.classList.remove('agedone'), 500);
  };
  addEventListener('keydown', key, true);
  e.addEventListener('click', () => performance.now() - t0 > 350 && on?.()); // the click that began it does not end it
  g.held = true;
  root.classList.add('newage');
  root.append(e);
  // another save or the title: the scene goes with its own game
  const watch = () => {
    if (!e.isConnected) return;
    if (g.camp !== k || g.state === 'title') return void on?.();
    requestAnimationFrame(watch);
  };
  watch();
  const d = s && dawn_spot(c, seat(c)); // it lands where the first new houses will stand
  if (d) st.cam.jump({ x: d.x, y: d.y + 2 }, 40);
  if (!brief) {
    k.show_hour = 20.5;
    if (!g.sound.cue('heir')) g.sound.play('bell', 0.6);
    at(0.05, () => e.classList.add('night'));
    at(DARK * 0.5, () => e.classList.add('late'));
    tick();
    at(1.2, () => watch_faces(c)); // new faces on every throne, painted before anybody looks
  }
  at(Math.max(0.05, dark - 0.5), free);
  at(Math.max(0.05, dark), dawn);
  at(dark + LONG - DARK - 0.8, () => e.classList.add('last'));
  at(dark + LONG - DARK, () => on?.());
  return true;
}
