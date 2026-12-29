// Kingdom > Learning: the ribbon of the seven ages with who lives in which, the tree of one age, and at the right, always in sight, the gate to the next age with its huge project.
// docs/full/play.md 5.1, docs/full/world.md 7.3 and 7.4.
//   way_to(c)    how far the next age is: { p 0..1, eta seconds, ok, keys, more, work } or null in the last age. No page in it, tests read it.
//   age_line(c)  the same in one sentence, for a tooltip or a card anywhere
//   age_mark(b, c)  a thin line of gold on the button of a door (hud.js), so that you see it without opening anything
// kingdom:learning:<invention> opens its age and marks it. Orders: research, age, project. When page 'jump' exists it is opened instead of the order `age` and sends it itself.
import { short_num } from '../../sim/explain.js';
import { n_many } from '../../sim/leaf.js';
import { h, btn, fill, ic } from '../dom.js';
import { crest } from '../icons.js';
import { add_tab, page_of } from './pages.js';
import { style, span, num, low, pic, ways, words, beside } from '../research.js';
import { vista, gate, project_art } from '../research_art.js';
import { TECH, QUEUE, has, open, price, got_of, path_to, learn_rate, learning, wait_for, best_research, two_at_once } from '../../sim/research.js';
import { AGE, STEP_SECONDS, age_of, age_door, techs_of } from '../../sim/ages.js';
import { PROJECTS_ops, PROJECT, PROJECT_RISK, project_view, ways_of, way_text } from '../../sim/projects.js';
import { YEARS, BIG } from '../../sim/eras.js';
import { Defs } from '../../sim/defs.js';
import { name_of } from '../../sim/goods.js';
import { KEY_GOODS } from '../../sim/goods_table.js';
import { KINGDOMS } from '../../sim/power/kingdoms.js';
import { ship_view } from '../../sim/ship.js';
import { rel } from '../../sim/power/relations.js';
import { crowns } from '../../sim/power/turn.js';
import { REGIONS } from '../../sim/lands.js';
import { home } from '../../sim/people.js';
import { boon_ready } from '../../sim/boon.js';
import { age_time, grown, time_words, sooner } from '../../sim/age_way.js';
import { bill_words } from '../../sim/project_card.js';
import { PACE } from '../../sim/projects.js';
import { net_view } from '../../sim/net.js';
import { old_now } from './jump.js';

const cap_ = (t) => t[0].toUpperCase() + t.slice(1),
  LAST = AGE.length,
  SHORT = ['Middle Ages', 'Gunpowder', 'Steam', 'World wars', 'Modern', 'Near future', 'Space'],
  LINE = [
    ['food', 'Food'],
    ['build', 'Building'],
    ['trade', 'Trade'],
    ['war', 'War'],
    ['mind', 'Learning'],
  ],
  KEY =
    '<svg class="lkey" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9.4" fill="#8f2518" stroke="#ffe3a0" stroke-width="1.2"/><circle cx="7" cy="10" r="2.9" fill="none" stroke="#ffe9b8" stroke-width="1.9"/><path d="M9.8 10H16M14 10v3M11.8 10v2.4" stroke="#ffe9b8" stroke-width="1.9" fill="none"/></svg>';

const CSS = `
.pgbody.learn.lfold { grid-template-rows:0 minmax(0,1fr) 60px; } .learn.lfold .lrib { display:none; } .learn .lopen { position:absolute; inset:0; display:flex; flex-direction:column; gap:10px; padding:18px 22px; color:var(--ink); }
.learn .k.lcard { display:flex; align-items:center; gap:14px; text-align:left; white-space:normal; padding:8px 12px; font-size:15px; } .learn .lcard .grow { display:flex; flex-direction:column; } .learn .lcard b { font-size:18px; } .learn .lcard small { font-size:14px; } .learn .lopen > .k:last-child { margin-top:auto; align-self:flex-start; }
.veil .pgframe:has(> .pgbody.learn) { width:min(1320px,calc(100vw - 24px)); height:min(820px,calc(100vh - 70px)); padding:12px 20px 14px; }
.pgbody.learn { position:relative; display:grid; grid-template-columns:minmax(0,1fr) 326px; grid-template-rows:58px minmax(0,1fr) 60px; gap:9px 12px; overflow:hidden; color:var(--cream); }
.learn .lrib { grid-column:1 / 3; display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:6px; } .learn .lage { all:unset; box-sizing:border-box; position:relative; display:grid; grid-template-columns:52px minmax(0,1fr); gap:0 8px; align-items:center; padding:4px; border:1.5px solid #6f4d24; border-radius:7px; background:rgba(16,8,2,.42); overflow:hidden; font:15px/1.12 Palatino,serif; }
.learn button.lage { cursor:pointer; } .learn button.lage:hover { border-color:#ffdf94; } .learn .lage .ra { width:52px; height:47px; border-radius:4px; display:block; } .learn .lage b { display:block; font-size:15px; color:var(--cream); white-space:nowrap; } .learn .lage span { font-size:14px; color:var(--cream2); white-space:nowrap; }
.learn .lage.far .ra { filter:grayscale(1) brightness(.5); } .learn .lage.next .ra { filter:saturate(.7) brightness(.8); } .learn .lage.now { border:2.5px solid #ffcf6a; background:rgba(120,72,16,.55); padding:3px; } .learn .lage.now b { color:var(--gold); } .learn .lage.view { box-shadow:0 0 0 2px #7fc0d2; }
.learn .lkings { position:absolute; right:5px; bottom:1px; display:flex; gap:1px; z-index:2; } .learn .lkings svg { width:12px; height:14px; display:block; }
.learn .ltree { grid-column:1; grid-row:2; position:relative; } .learn .ltree .rtree { position:absolute; inset:0; } .learn .lhead { position:absolute; left:14px; right:14px; top:7px; height:20px; display:flex; gap:14px; align-items:center; font-size:15px; color:var(--ink2); white-space:nowrap; } .learn .lhead b { font-size:17px; color:var(--ink); } .learn .lhead .lkey { width:18px; height:18px; vertical-align:-4px; margin-right:5px; }
.learn .rband > b { font-size:14px; width:66px; left:0; letter-spacing:-.01em; } .learn .slim .rt { font-size:14px; line-height:1; gap:5px; letter-spacing:-.035em; } .learn .slim .rt small { line-height:1; margin-top:0; letter-spacing:-.045em; word-spacing:.02em; } .learn .tight .rt small { display:none; } .learn .rt .lkey { position:absolute; left:-7px; top:-8px; width:21px; height:21px; } .learn .rt.key { border-color:#8f2518; border-width:2px; } .learn .rt.mark { box-shadow:0 0 0 4px #ffcf6a; }
.learn .ltree.dawn .rt { animation:lcome .5s both; } @keyframes lcome { from { opacity:0; transform:translateY(16px) scale(.92); } }
.learn .ldawn { position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); z-index:7; width:560px; padding:22px 30px 24px !important; text-align:center; font-size:19px; line-height:1.35; animation:lgone .8s 8s both; pointer-events:none; } .learn .ldawn h2 { margin:0 0 6px; font-size:30px; } @keyframes lgone { to { opacity:0; visibility:hidden; } }
.learn .lside { grid-column:2; grid-row:2 / 4; min-height:0; display:flex; flex-direction:column; gap:10px; } .learn .lside .sheet { padding:11px 14px 12px; display:flex; flex-direction:column; gap:7px; font-size:15px; line-height:1.2; } .learn .lside h3 { margin:0; font-size:19px; line-height:1.08; } .learn .lside small { font-size:14px; color:var(--ink2); display:block; line-height:1.16; }
.learn .lgate { flex:1 1 auto; justify-content:space-between; } .learn .ltop { display:grid; grid-template-columns:148px minmax(0,1fr); gap:11px; align-items:center; } .learn .ltop .ra { width:148px; height:98px; border-radius:5px; border:1.5px solid #5d3b12; box-sizing:border-box; display:block; } .learn .ltop h3 { font-size:20px; line-height:1.05; } .learn .ltop .lfar { font:700 19px/1.05 Palatino,serif; color:#6b2a0c; margin:5px 0 2px; }
.learn .lgate .k.lfast { white-space:normal; font-size:15px; line-height:1.1; padding:5px 8px; } .learn .lkeys { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px; } .learn .lk { all:unset; box-sizing:border-box; position:relative; display:flex; flex-direction:column; align-items:center; gap:2px; padding:4px 3px 4px; border:1.5px solid #a5825a; border-radius:6px; background:rgba(255,246,214,.5); text-align:center; font:700 14px/1.04 Palatino,serif; color:var(--ink); } .learn button.lk { cursor:pointer; } .learn button.lk:hover { background:#fff3cd; border-color:#5d3b12; } .learn .lk .ra { width:100%; height:42px; border-radius:3px; display:block; } .learn .lk.no .ra { filter:saturate(.25) opacity(.75); } .learn .lk.yes { border-color:#5d3b12; background:linear-gradient(#f3cf80,#dcae5a); } .learn .lk small { font-weight:400; } .learn .lk.yes small { color:#3f2408; } .learn .lk .tick { position:absolute; right:-5px; top:-6px; width:20px; height:20px; border-radius:50%; background:#5d3b12; color:#ffe49a; display:grid; place-items:center; }
.learn .lrow { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:2px 8px; font-size:15px; } .learn .lrow b { font-weight:700; } .learn .lbar { grid-column:1 / 3; height:8px; border-radius:4px; background:rgba(70,38,10,.24); overflow:hidden; } .learn .lbar i { display:block; height:100%; background:linear-gradient(#d99a35,#a8690e); } .learn .lrow.done .lbar i { background:linear-gradient(#6d9a3a,#46701c); }
.learn .lpace { display:flex; flex-wrap:wrap; gap:6px; align-items:center; font-size:15px; margin:2px 0 0; } .learn .lpace small, .learn .lpace span { flex-basis:100%; } .learn .lpace small { font-size:14px; }
.learn .lnextat .k { max-width:225px; } .learn .lnextat .k > * { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.learn .lprice { flex-direction:column; height:auto; min-height:0; padding-top:7px; padding-bottom:8px; white-space:normal; text-align:center; } .learn .lprice small { color:inherit; font-weight:400; font-size:14px; line-height:1.15; }
.learn .lplate { position:relative; overflow:hidden; padding:9px 10px 10px; border-radius:7px; border:2px solid #7a5426; background:rgba(70,38,10,.2); text-align:center; font-size:15px; font-weight:700; line-height:1.15; color:var(--ink); } .learn .lplate i { position:absolute; left:0; top:0; bottom:0; background:rgba(226,168,62,.62); } .learn .lplate span { position:relative; }
.learn .lgo { width:100%; min-height:56px; font-size:19px; white-space:normal; animation:lglow 1.7s ease-in-out infinite; } @keyframes lglow { 50% { box-shadow:0 0 0 4px rgba(255,214,110,.75), 0 0 26px 6px rgba(255,190,60,.8); } }
.learn .lwork { flex:none; } .learn .lwtop { display:grid; grid-template-columns:104px minmax(0,1fr); gap:11px; align-items:center; } .learn .lwtop .ra { width:104px; height:80px; border-radius:5px; border:1.5px solid #5d3b12; box-sizing:border-box; display:block; } .learn .lwork.big .lwtop { grid-template-columns:1fr; } .learn .lwork.big .lwtop .ra { width:100%; height:128px; } .learn .lwork.big { flex:1; }
.learn .lnetrow { all:unset; cursor:pointer; display:grid; grid-template-columns:minmax(0,1fr) auto; gap:1px 8px; font-size:15px; line-height:1.12; } .learn .lnetrow small { grid-column:1 / 3; } .learn .lnetrow:hover { text-decoration:underline; }
.learn .lnet { display:flex; flex-direction:column; gap:3px; font-size:15px; line-height:1.15; } .learn .lnet > div { display:grid; grid-template-columns:18px minmax(0,1fr) auto; gap:6px; align-items:center; min-height:26px; } .learn .lnet .k { font-size:14px; min-height:24px; padding:1px 9px; } .learn .lnet .ico { color:#46701c; }
.learn .lsteps { display:grid; grid-template-columns:repeat(5,1fr); gap:4px; } .learn .lsteps i { height:9px; border-radius:3px; background:rgba(70,38,10,.24); overflow:hidden; } .learn .lsteps i u { display:block; height:100%; background:linear-gradient(#6d9a3a,#46701c); }
.learn .lgoods { display:flex; flex-wrap:wrap; gap:3px 12px; font-size:14px; } .learn .lgoods span.miss { color:#7a1a10; font-weight:700; } .learn .lacts { display:flex; flex-wrap:wrap; gap:7px; } .learn .lacts .k { font-size:15px; flex:1 1 auto; white-space:normal; } .learn .lparts { display:flex; flex-direction:column; gap:5px; } .learn .lparts div { display:grid; grid-template-columns:20px minmax(0,1fr); gap:0 7px; align-items:start; } .learn .lparts .ico { color:#46701c; }
.learn .lfoot { grid-column:1; grid-row:3; display:grid; grid-template-columns:86px minmax(0,1.35fr) repeat(3,minmax(0,1fr)) auto; gap:7px; align-items:stretch; } .learn .lrate { display:flex; flex-direction:column; justify-content:center; align-items:center; font-size:14px; line-height:1.1; } .learn .lrate b { font-size:22px; color:var(--gold); }
.learn .lslot { position:relative; min-width:0; display:grid; grid-template-columns:auto minmax(0,1fr) 24px; gap:7px; align-items:center; padding:4px 4px 4px 5px; border:1.5px solid #8b6229; border-radius:6px; background:rgba(20,10,2,.34); font-size:14px; line-height:1.08; } .learn .lslot.first { border-color:#5fa3b5; } .learn .lslot.none { display:flex; justify-content:center; text-align:center; border-style:dashed; color:var(--cream2); font-size:15px; } .learn .lslot .ra { border-radius:3px; display:block; } .learn .lslot b { color:var(--gold); display:block; font-size:15px; } .learn .lslot .prog { height:6px; margin-top:4px; }
.learn .lslot .lfirst { all:unset; cursor:pointer; min-width:0; } .learn .lslot .lfirst:hover b { text-decoration:underline; } .learn .lslot .k { width:24px; height:28px; min-height:0; padding:0; } .learn .lfoot > .k { font-size:15px; max-width:124px; white-space:normal; line-height:1.1; }
.learn .lnext { position:absolute; inset:0; display:grid; grid-template-columns:minmax(0,5fr) minmax(0,6fr); gap:20px; padding:20px 24px; box-sizing:border-box; } .learn .lnext > div { min-height:0; display:flex; flex-direction:column; gap:9px; } .learn .lnext h2 { margin:0; font-size:28px; line-height:1.05; } .learn .lnext .lview { flex:1 1 60px; min-height:60px; } .learn .lnext .lview .ra { width:100%; height:100%; border-radius:6px; border:2px solid #5d3b12; box-sizing:border-box; display:block; } .learn .lnext p { margin:0; font-size:16px; line-height:1.28; } .learn .lnew { justify-content:space-between; } .learn .lnew .n1 { display:grid; grid-template-columns:64px minmax(0,1fr); gap:11px; align-items:center; font-size:15px; line-height:1.15; } .learn .lnew .n1 .ra { width:64px; height:46px; border-radius:4px; border:1px solid #5d3b12; box-sizing:border-box; display:block; } .learn .lnew .n1 b { font-size:16.5px; display:block; }
.learn .lstep { position:absolute; inset:0; z-index:20; display:grid; grid-template-columns:minmax(0,1.25fr) minmax(0,1fr); gap:26px; align-items:center; padding:20px 28px; box-sizing:border-box; border-radius:8px; background:radial-gradient(90% 120% at 30% 50%,#5a3412,#1a0c03 75%); animation:lin .35s; } @keyframes lin { from { opacity:0; } } .learn .lstep .ra { width:100%; height:min(560px,64vh); border-radius:8px; box-shadow:0 0 60px rgba(255,190,80,.35); display:block; } .learn .lstep .lwords { display:flex; flex-direction:column; gap:13px; font-size:18px; line-height:1.35; animation:lin .9s 1.1s both; } .learn .lstep h2 { margin:0; font-size:40px; line-height:1.05; color:var(--gold); } .learn .lstep .lyear { font-size:22px; color:var(--cream2); } .learn .lstep ul { margin:0; padding-left:20px; font-size:16.5px; display:flex; flex-direction:column; gap:4px; } .learn .lstep .row { gap:12px; } .learn .lstep .k { font-size:19px; min-height:52px; }
.learn .leafL { transform-origin:24px 0; animation:lleaf 1.9s .25s cubic-bezier(.5,.05,.25,1) both; } .learn .leafR { transform-origin:136px 0; animation:lleaf 1.9s .25s cubic-bezier(.5,.05,.25,1) both; } .learn .ltop .leafL, .learn .ltop .leafR { animation:none; } @keyframes lleaf { from { transform:none; } to { transform:scaleX(.13); } }
.doors .door .agemark { position:absolute; left:12px; right:12px; bottom:2px; height:3px; border-radius:3px; background:#160a03; box-shadow:0 0 0 1px rgba(240,205,133,.45); overflow:hidden; } .doors .door .agemark[hidden] { display:none; } .doors .door .agemark u { display:block; height:100%; background:#ffc84a; } .doors .door .agemark.ok { animation:lglow 1.7s ease-in-out infinite; }
@media (min-height:830px) { .learn .ltop .ra { height:116px; } }
@media (min-height:860px) { .learn .lgate .ltop { grid-template-columns:1fr; gap:8px; } .learn .ltop .ra { width:100%; height:152px; } .learn .ltop h3 { font-size:22px; } .learn .ltop .lfar { display:inline-block; margin:3px 8px 0 0; font-size:22px; } .learn .ltop .lfar + small { display:inline-block; } }
@media (max-height:820px) { .learn .ltop { padding:3px 0; } .learn .lside { gap:7px; } .learn .lside .sheet { padding:8px 13px 9px; gap:5px; } .learn .ltop .ra { height:86px; } .learn .lk .ra { height:34px; } .learn .lwtop .ra { height:66px; } .learn .lwork.big .lwtop .ra { height:92px; } .learn .lplate { padding:6px 10px 7px; } }
@media (max-height:760px) { .pgbody.learn { grid-template-rows:58px minmax(0,1fr) 56px; gap:6px 12px; } .learn .labout.asks .lcost, .learn .labout.begun [data-n=risk] { display:none; } .learn .lside .sheet { padding:6px 13px 7px; gap:4px; } .learn .ltop .ra { height:70px; } .learn .lk { padding:3px; gap:1px; } .learn .lk .ra { height:24px; } .learn .lwtop .ra { height:58px; } .learn .lwork.big .lwtop .ra { height:70px; } .learn .lwork.big .lparts { gap:2px; } .learn .lplate { padding:4px 10px 5px; } .learn .lgo { min-height:46px; } .learn .labout { padding:10px 20px; gap:20px; } .learn .labout > div { gap:5px; } .learn .labout h2 { font-size:24px; } .learn .lfive div { padding:1px 8px; } }
.learn .lwtop { all:unset; box-sizing:border-box; cursor:pointer; display:grid; grid-template-columns:104px minmax(0,1fr); gap:5px 11px; align-items:center; } .learn .lwtop:hover h3 { text-decoration:underline; } .learn .lwork > .k { font-size:15px; }
.learn .labout { position:absolute; inset:0; display:grid; grid-template-columns:minmax(0,5fr) minmax(0,7fr); gap:22px; padding:16px 22px 14px; box-sizing:border-box; } .learn .labout > div { min-height:0; display:flex; flex-direction:column; gap:8px; } .learn .labout:has([data-n=net]) { overflow-y:auto; grid-template-rows:minmax(100%,auto); } .learn .labout:has([data-n=net]) > div { min-height:auto; } .learn .labout h2 { margin:0; font-size:28px; line-height:1.05; } .learn .labout h4 { margin:2px 0 3px; font:700 16px/1.15 Palatino,serif; } .learn .labout p { margin:0; font-size:15px; line-height:1.22; } .learn .labout .lview { flex:1 1 60px; min-height:60px; } .learn .labout .lview .ra { width:100%; height:100%; border-radius:6px; border:2px solid #5d3b12; box-sizing:border-box; display:block; }
.learn .lfive { display:flex; flex-direction:column; gap:2px; } .learn .lfive div { display:grid; grid-template-columns:20px minmax(0,auto) 1fr; gap:8px; align-items:center; padding:3px 8px; border-radius:5px; font-size:15px; line-height:1.15; } .learn .lfive span { text-align:right; color:var(--ink2); } .learn .lfive i { font-style:normal; font-weight:700; } .learn .lfive .now { background:rgba(226,168,62,.5); } .learn .lfive .gone .ico { color:#46701c; }
.learn .lcost { display:grid; grid-template-columns:minmax(0,1.2fr) repeat(3,auto); gap:1px 20px; font-size:15px; line-height:1.18; padding:5px 8px; border-top:1px solid rgba(110,70,30,.4); border-bottom:1px solid rgba(110,70,30,.4); } .learn .lcost b, .learn .lcost small + small { text-align:right; } .learn .lcost small { font-size:14px; color:var(--ink2); } .learn .lcost .miss { color:#7a1a10; }
.learn .labout ul { margin:0; padding-left:18px; font-size:15px; line-height:1.2; } .learn .labout .lacts { margin-top:auto; align-items:center; } .learn .labout .lacts p { flex:1 1 100%; } .learn .lask { display:flex; flex-direction:column; gap:5px; } .learn .lask > div { display:grid; grid-template-columns:170px minmax(0,1fr); gap:10px; align-items:center; font-size:14px; line-height:1.15; } .learn .lask .k { font-size:15px; white-space:normal; line-height:1.1; }
.learn .lrace { display:flex; flex-direction:column; gap:2px; } .learn .lrace div { display:grid; grid-template-columns:20px minmax(0,auto) 1fr; gap:7px; align-items:center; font-size:15px; line-height:1.12; } .learn .lrace svg { width:17px; height:19px; } .learn .lrace div span { text-align:right; color:var(--ink2); } .learn .lrace .first span { color:#7a1a10; font-weight:700; }
@media (prefers-reduced-motion:reduce) { .learn .lgo, .learn .ltree.dawn .rt, .learn .lstep, .learn .lstep .lwords, .doors .door .agemark.ok { animation:none; } .learn .leafL, .learn .leafR { animation-duration:.01s; } }
`;
let dressed = false;
function dress() {
  if (dressed || typeof document === 'undefined') return;
  dressed = true;
  style();
  document.head.append(h('style', {}, CSS));
}

// ---------------------------------------------------------------- how far it is
// a long time in whole days
const far = (s) => (s === Infinity ? 'paused' : s >= 10 * Defs.CITY.day ? `${Math.round(s / Defs.CITY.day)} days` : span(s)),
  sum = (L, f) => L.reduce((n, x) => n + f(x), 0),
  plural = (n, one, many) => `${n} ${n === 1 ? one : many}`,
  and = (L) => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`),
  the = (s) => s.replace(/^The /, 'the '),
  left_of = (c, id) => Math.max(0, price(c, id) - got_of(c, id));
export const project_of = (c) => {
  const P = c.projects?.you;
  return P && P.id === AGE[age_of(c) - 1].project.id ? P : null;
};
export function way_to(c) {
  const n = age_of(c),
    D = age_door(c);
  if (n >= LAST) return null;
  const A = AGE[n - 1],
    L = techs_of(n),
    known = L.filter((x) => has(c, x.id)),
    more = Math.max(0, D.rows[1].of - known.length),
    need = new Set(),
    cost = (w) => sum(w, (id) => left_of(c, id)),
    miss = D.rows[0].miss;
  for (const k of miss) for (const id of path_to(c, k)) need.add(id);
  // the cheapest others, until there are enough
  while (known.length + sum([...need], (id) => +(TECH[id].n === n)) < D.rows[1].of) {
    let best = null,
      bv = Infinity;
    for (const x of L) {
      if (need.has(x.id) || has(c, x.id)) continue;
      const w = path_to(c, x.id).filter((id) => !need.has(id)),
        v = cost(w) / w.length;
      if (v < bv) {
        bv = v;
        best = w;
      }
    }
    if (!best) break;
    for (const id of best) need.add(id);
  }
  const list = [...need],
    rate = learn_rate(c) / Defs.CITY.day,
    ready = c.research.now ? 0 : c.research.purse || 0, // put in at once with the first choice
    left = Math.max(0, cost(list) - ready),
    spent = sum(known, (x) => price(c, x.id)) + sum(list, (id) => got_of(c, id)),
    learn = left ? (rate > 0 ? left / rate : Infinity) : 0,
    P = project_of(c),
    up = D.rows[2].n >= 5,
    step = up ? 5 : P ? Math.min(5, (P.step || 0) + (P.p || 0)) : 0,
    // its first steps wait for the first key invention
    first = P || up || miss.length < A.keys.length ? 0 : Math.min(...miss.map((k) => cost(path_to(c, k)))) / rate,
    steps = up ? 0 : (5 - step) * STEP_SECONDS * (P?.hurry ? 0.75 : 1),
    build = up ? 0 : first + steps;
  return {
    ok: D.ok,
    p: D.ok ? 1 : Math.min(0.99, 0.6 * (left ? spent / (spent + left) : 1) + 0.4 * (step / 5)),
    eta: D.ok ? 0 : Math.max(learn, build),
    keys: A.keys.map((id) => ({ id, known: has(c, id), eta: rate > 0 ? Math.max(0, cost(path_to(c, id)) - ready) / rate : Infinity })),
    more,
    work: { name: A.project.name, up, step, P },
    study: list,
    learn, // seconds at today's pace: age_way.js makes an honest time of these three
    first: up ? 0 : first,
    steps,
  };
}
// what is still missing, in words
export function missing(c, w = way_to(c)) {
  if (!w || w.ok) return [];
  const K = w.keys.filter((k) => !k.known),
    out = [];
  if (K.length) out.push(and(K.map((k) => low(TECH[k.id].name))));
  // the key inventions count among the others
  const m = w.more - K.length;
  if (m > 0) out.push(plural(m, K.length ? 'other invention' : 'invention', K.length ? 'other inventions' : 'inventions'));
  if (!w.work.up) out.push(the(w.work.name));
  return out;
}
export function age_line(c) {
  const w = way_to(c);
  if (!w) return 'This is the last age. The Colony Ship is the way on.';
  const name = low(AGE[age_of(c)].name);
  if (w.ok) return `The gate stands open: you can begin ${name}.`;
  return `${AGE[age_of(c)].name}: ${Number.isFinite(w.eta) ? `about ${time_words(age_time(w))} of play at 1x` : 'your scholars learn nothing now'}. Still missing: ${and(missing(c, w))}.`;
}
const idle = (c) => !!c.research && !c.research.now && AGE.some((A) => A.techs.some((x) => open(c, x.id)));
export const learn_badge = (c) => {
  const D = age_door(c);
  return +idle(c) + +D.ok + +(!!PROJECTS_ops.project && !project_of(c) && D.rows.length > 0 && D.rows[2].n < 5 && D.rows[0].n > 0);
};
// at most every 3 seconds: a line of gold on the button of the door, and the sentence as its tooltip
export function age_mark(b, c) {
  dress();
  const t = performance.now(),
    M = (b.mark ??= { t: 0, e: null });
  if (t < M.t) return;
  M.t = t + 3000;
  if (!M.e) b.append((M.e = h('i.agemark', {}, h('u'))));
  const w = way_to(c);
  M.e.hidden = !w;
  if (!w) return;
  M.e.classList.toggle('ok', w.ok);
  const wide = `${Math.round(w.p * 100)}%`;
  if (M.wide !== wide) M.e.firstChild.style.width = M.wide = wide;
  const tip = age_line(c);
  if (b.dataset.tip !== tip) b.dataset.tip = tip;
}

// ---------------------------------------------------------------- the huge project in words
const step_left = (P, k = 1) => (1 - (P.p || 0)) * STEP_SECONDS * (P.slow || 1) * (P.hurry ? 0.75 : 1) * k,
  bars = (X, V, up) =>
    h(
      'div.lsteps',
      {},
      ...X.steps.map((t, i) =>
        h('i', { 'data-tip': `${i + 1}. ${t}` }, h('u', { style: `width:${up || i < V.step ? 100 : i === V.step ? (V.p || 0) * 100 : 0}%` })),
      ),
    ),
  GIVES = {
    'war.foresight': (n) => `Bells warn of attacks ${n_many(n, 'second')} sooner.`,
    'rate.mine': (n) => `Mines give ${n}% more.`,
    'speed.rail': (n) => `Trains run ${n}% faster.`,
    power: (n) => `${n} more power.`,
    learn: (n) => `+${n}% learning.`,
    'price.orbit': (n) => `Everything in orbit costs ${-n}% less.`,
    ending: () => 'The journey to another star.',
  };
// what a step still needs: P.got counts all that was brought so far, P.road what is on the way
function step_goods(c, P, X, step) {
  const road = (k) => sum(Object.values(P?.road || {}), (r) => (r.goods?.[k] || 0) + (r.keys?.[k] || 0));
  return Object.keys(X.whole)
    .map((k) => ({
      k,
      need: Math.ceil(Math.max(0, (X.whole[k] * (step + 1)) / 5 + (k === 'gold' ? P?.more || 0 : 0) - (P?.got?.[k] || 0) - road(k))),
      have: Math.floor(c.vault.keys?.[k] ?? c.vault.store[k] ?? 0),
    }))
    .filter((g) => g.need > 0 && (KEY_GOODS[age_of(c)].includes(g.k) || g.have < g.need));
}
export const opens = (X, n) =>
  [n < LAST ? `The gate to ${low(AGE[n].name)}, with your inventions.` : '', ...Object.entries(X.gives).map(([k, v]) => GIVES[k]?.(v) || '')]
    .filter(Boolean)
    .join(' ');
export function risks(X, step = 0) {
  const pct = (x) => `${Math.round(x * 100)}%`,
    many = X.kind === 'network' || X.kind === 'orbit',
    worst = Math.max(0, ...X.trouble.ways.map((y) => y.loses || 0)),
    again = X.trouble.ways.some((y) => y.again);
  return [
    step < X.trouble.at
      ? `In step ${X.trouble.at} you must make a hard choice.${worst ? ` A bold answer can cost ${pct(worst)} of the work.` : again ? ' A bold answer can cost you the step.' : ''}`
      : '',
    `Raiders burn up to ${pct(PROJECT_RISK.raid)} of the work in one raid.`,
    many
      ? `Lose one of its places, and ${pct(PROJECT_RISK.one)} is gone.`
      : X.kind === 'line'
        ? 'If a place on the line falls, the work stops there.'
        : X.kind === 'sea'
          ? 'Enemy ships beside it do the same.'
          : `If the place falls, ${pct(PROJECT_RISK.lost)} of what stands is gone.`,
    X.hidden ? 'It is secret. In every step word can get out; 20 soldiers there make that half as likely.' : '',
  ].filter(Boolean);
}
// the kings you have met: who builds the same, who is through already, who is busy with an older one
export function racers(c, X, n) {
  return [...c.lords.values()]
    .filter((l) => l.alive && rel(c, 'you', l.id).met)
    .map((l) => {
      const V = project_view(c, l.id),
        a = age_of(c, l.id);
      return { l, V, a, same: V?.id === X.id };
    })
    .sort((a, b) => b.a - a.a || +b.same - +a.same || (b.V?.share || 0) - (a.V?.share || 0));
}
function race(c, X, n) {
  const L = racers(c, X, n);
  if (!L.length) return [h('small', {}, 'You have not met another king yet.')];
  return L.slice(0, 7).map(({ l, V, a, same }) =>
    h(
      'div' + (a > n || (same && V.share > project_view(c).share) ? '.first' : ''),
      { 'data-n': 'race-' + l.id },
      h('span', { style: 'display:contents', html: crest(KINGDOMS[l.id].look, 18) }),
      h('b', {}, l.name),
      h(
        'span',
        {},
        a > n
          ? 'is an age ahead'
          : a < n
            ? 'is an age behind'
            : V?.done
              ? 'has finished it'
              : V?.on
                ? `is building step ${V.step + 1} of 5`
                : X.hidden
                  ? 'your spies know nothing'
                  : 'has not begun',
      ),
    ),
  );
}

// ---------------------------------------------------------------- the page
class LearnTab {
  constructor(ui, box, arg) {
    dress();
    this.ui = ui;
    this.box = box;
    this.k = ui.game.camp;
    this.c = this.k.c;
    this.mark = arg && TECH[arg] ? arg : '';
    this.view = arg === 'project' ? 'project' : this.mark ? Math.min(TECH[arg].n, age_of(this.c) + 1) : age_of(this.c);
    this.key = '';
    box.classList.add('learn');
  }
  close() {
    this.box.classList.remove('learn');
  }
  back() {
    if (!this.step && this.view === 'project') {
      this.look(age_of(this.c));
      return true;
    }
    if (!this.step) return false;
    this.shut();
    return true;
  }
  // the clock stands still here, so it is drawn again only when something changed
  draw(now) {
    const c = this.c,
      R = c.research,
      key = JSON.stringify([
        age_of(c),
        this.view,
        R.now,
        R.queue,
        R.done.length,
        Math.floor(R.points),
        c.projects?.you,
        c.vault?.keys,
        crowns(c).have,
        innerWidth,
        innerHeight,
      ]);
    if (key === this.key && !now) return;
    this.key = key;
    if (this.step) return;
    this.said = null;
    if (this.fresh) this.quiet = performance.now() + 2500;
    // at first sight what can be studied now; the seven ages and the whole tree are one press away
    this.folded = !globalThis.unfold && !this.all && !this.mark && this.view === age_of(c);
    this.box.classList.toggle('lfold', this.folded);
    this.tree = h('div.ltree' + (this.fresh ? '.dawn' : ''));
    fill(this.box, this.ribbon(), this.tree, this.side(), this.foot());
    if (this.view === 'project') this.about();
    else if (this.view > age_of(c)) this.ahead(AGE[this.view - 1]);
    else if (this.folded) this.now_open(AGE[this.view - 1]);
    else this.lay(AGE[this.view - 1]);
    if (this.fresh) {
      const A = AGE[age_of(c) - 1];
      this.tree.append(h('div.sheet.ldawn', {}, h('h2', {}, A.name), A.dawn));
      this.fresh = false;
    }
  }
  give(cmd, sound = 'page') {
    const r = this.k.act(cmd);
    if (r.ok) this.ui.game.sound.play(sound, 0.55);
    this.hide();
    this.draw(true);
    return r;
  }
  // a click on an invention: study it with all that comes before; if that is too much for the row, as far as it goes; in the row already: take it out
  pick(id) {
    const R = this.c.research;
    if (has(this.c, id)) return;
    if (id === R.now || R.queue.includes(id)) return this.give({ do: 'research', id, drop: true });
    const way = path_to(this.c, id).filter((k) => k !== R.now && !R.queue.includes(k)),
      can = way.reverse().find((k) => this.k.ask({ do: 'research', id: k }).ok);
    const o = this.give({ do: 'research', id: can || id });
    if (o.ok && can && can !== id) this.ui.say(`${TECH[can].name} first: it leads to ${low(TECH[id].name)}. It is on the list now.`); // the row alone was not seen as an answer
  }
  // fills the row with the shortest way to the gate
  shortest() {
    const R = this.c.research;
    for (let i = 0; i <= QUEUE; i++) {
      if (R.now && R.queue.length >= QUEUE) break;
      const id = this.next();
      if (!id || !this.k.act({ do: 'research', id }, true).ok) break;
    }
    this.ui.game.sound.play('page', 0.55);
    this.draw(true);
  }
  next() {
    const c = this.c,
      R = c.research,
      w = way_to(c),
      row = [R.now, ...R.queue];
    // what the gate needs, the nearest key first; after that whatever is worth most
    return (
      w?.study.find((id) => !row.includes(id) && TECH[id].needs.every((k) => has(c, k) || row.includes(k))) ||
      (w?.study.length ? '' : best_research(c, 'age'))
    );
  }

  // ----- the seven ages, and who lives in which -----
  ribbon() {
    const c = this.c,
      now = age_of(c),
      kings = [...c.lords.values()].filter((l) => l.alive && KINGDOMS[l.id] && rel(c, 'you', l.id).met);
    return h(
      'div.lrib',
      {},
      ...AGE.map((A, i) => {
        const n = i + 1,
          near = n <= now + 1,
          K = kings.filter((l) => age_of(c, l.id) === n),
          state = n < now ? '.past' : n === now ? '.now' : n === now + 1 ? '.next' : '.far';
        return h(
          (near ? 'button' : 'div') + '.lage' + state + (n === this.view ? '.view' : ''),
          {
            ...(near && { type: 'button', tabindex: -1, 'data-n': 'age-' + A.id, onclick: () => this.look(n) }),
            'data-tip': [
              n < now ? 'Behind you' : n === now ? 'You live here' : n === now + 1 ? 'Look through the gate' : 'Far away still',
              K.length ? `Living here: ${K.map((l) => l.name).join(', ')}` : '',
            ]
              .filter(Boolean)
              .join('\n'),
          },
          h('span', { style: 'display:contents', html: vista(A.id) }),
          h('div', {}, h('b', {}, SHORT[i]), h('span', {}, n === now ? 'You are here' : `from ${YEARS[i]}`)),
          K.length ? h('i.lkings', { html: K.map((l) => crest(KINGDOMS[l.id].look, 15)).join('') }) : null,
        );
      }),
    );
  }
  look(n) {
    this.view = n;
    this.mark = '';
    this.ui.game.sound.play('page', 0.45);
    this.draw(true);
  }

  // the new age is there and the towns are of the old one: the way to change that stands on the page of the age
  old_houses() {
    const c = this.c,
      n = performance.now();
    if (age_of(c) < 2) return null;
    if (!(n < this.oldT)) ((this.oldT = n + 4000), (this.old = old_now(c)));
    const o = this.old;
    if (o.n < 5) return null;
    const b = btn('', 'parch', { cls: 'lcard', n: 'learn-old' }, () => this.ui.go('kingdom:cities:old'));
    b.append(
      h('span', { style: 'width:76px;display:grid;place-items:center' }, ic('mason', 40)),
      h('span.grow', {}, h('b', {}, 'Make the old houses new'), h('span', {}, `${num(o.n)} buildings in ${n_many(o.places, 'place')} are from an older age. ${short_num(o.cost.gold)} gold, ${short_num(o.cost.wood)} wood, ${short_num(o.cost.stone)} stone for all.`)),
      h('small', {}, 'See the list'),
    );
    return b;
  }
  now_open(A) {
    const c = this.c,
      R = c.research,
      row = [R.now, ...R.queue],
      w = way_to(c),
      L = techs_of(A.age).filter((x) => !has(c, x.id) && !row.includes(x.id) && open(c, x.id)),
      step = (id) => ((w?.study.indexOf(id) ?? -1) + 1 || 99), // the way to the gate in its own order: what the others wait for stands first
      best = [...L].sort((a, b) => step(a.id) - step(b.id) || price(c, a.id) - price(c, b.id)).slice(0, 3);
    this.tree.append(
      h(
        'div.sheet.lopen',
        { 'data-n': 'tree' },
        h('h3', {}, best.length ? 'You can study these now' : 'Nothing new can be started just now'),
        ...best.map((x) => {
          const b = btn('', 'parch', { cls: 'lcard', n: 't-' + x.id }, () => this.pick(x.id));
          b.append(pic(x.id, 76, 52), h('span.grow', {}, h('b', {}, x.name), h('span', {}, x.does.replace(/ ?Key to the next age\./, ''))), h('small', {}, far(wait_for(c, x.id))));
          return b;
        }),
        this.old_houses(),
        btn('All inventions and ages', 'oak', { n: 'learn-all' }, () => ((this.all = true), this.draw(true))),
      ),
    );
  }

  // ----- the tree of one age: lines from top to bottom, time from left to right -----
  lay(A) {
    const c = this.c,
      R = c.research,
      old = A.age < age_of(c),
      L = techs_of(A.age),
      n = L.filter((x) => has(c, x.id)).length,
      T = h('div.sheet.rtree', { 'data-n': 'tree' });
    this.sheet = T;
    this.tree.append(T);
    const W = T.clientWidth,
      H = T.clientHeight,
      drawn = L.some((x) => x.lane),
      seen = {},
      lane = {};
    for (const x of L) lane[x.id] = drawn ? x.lane || 0 : (seen[x.line + x.col] = (seen[x.line + x.col] ?? -1) + 1);
    const lanes = LINE.map(([l]) => 1 + Math.max(0, ...L.filter((x) => x.line === l).map((x) => lane[x.id]))),
      cols = Math.max(...L.map((x) => x.col)),
      left = 68,
      top = 32,
      u = (H - top - 8) / sum(lanes, (x) => x),
      cw = (W - left - 18) / cols,
      bw = Math.min(188, cw - 11),
      bh = Math.min(66, u - 7),
      at = (this.at = {}),
      kids = [],
      row = [R.now, ...R.queue].filter(Boolean);
    let y = top;
    T.classList.toggle('slim', bw < 135);
    T.classList.toggle('tight', bh < 47);
    LINE.forEach(([l, name], i) => {
      kids.push(h('div.rband' + (i % 2 ? '.odd' : ''), { style: `top:${y}px;height:${lanes[i] * u}px;width:${W - 28}px` }, h('b', {}, name)));
      for (const x of L) if (x.line === l) at[x.id] = { x: left + (x.col - 1) * cw + 6, y: y + lane[x.id] * u + (u - bh) / 2, w: bw, h: bh };
      y += lanes[i] * u;
    });
    const { d, dk } = ways(c, L, at),
      ph = Math.round(bh - 9),
      pw = Math.round(Math.min(ph * 1.2, bw * (bw < 135 ? 0.22 : 0.34)));
    fill(
      T,
      h(
        'div.lhead',
        {},
        h('b', {}, A.name),
        h('span', {}, `${n} of ${L.length} known`),
        old && n < L.length ? h('span', {}, 'What you left behind costs half now.') : null,
        old || !A.keys.length ? null : h('span', { html: `${KEY}opens the next age`, style: 'margin-left:auto' }),
      ),
      ...kids,
      h('div', {
        style: 'position:absolute;inset:0;pointer-events:none',
        html: `<svg class="ways"><path d="${d}" fill="none" stroke="#a98a5c" stroke-width="2.2"/><path d="${dk}" fill="none" stroke="#7a4a12" stroke-width="3.4"/><path d="${dk}" fill="none" stroke="#f0c667" stroke-width="1.5"/></svg>`,
      }),
      ...L.map((x) => {
        const q = at[x.id],
          known = has(c, x.id),
          i = row.indexOf(x.id),
          can = open(c, x.id),
          cost = price(c, x.id),
          got = got_of(c, x.id),
          key = x.key && !old,
          e = h(
            'button.rt' +
              (known ? '.known' : i === 0 ? '.now' : i > 0 ? '.row1' : can ? '.can' : '.far') +
              (key ? '.key' : '') +
              (x.id === this.mark ? '.mark' : ''),
            {
              type: 'button',
              tabindex: -1,
              'data-n': 't-' + x.id,
              'aria-label': x.name,
              style: `left:${q.x}px;top:${q.y}px;width:${q.w}px;height:${q.h}px;animation-delay:${0.25 + x.col * 0.22}s`,
              onclick: () => this.pick(x.id),
            },
            pic(x.id, pw, ph),
            h('span', {}, x.name, known ? null : h('small', {}, i >= 0 || can ? far(wait_for(c, x.id)) : `${short_num(cost)} learning`)),
            key ? h('span', { style: 'display:contents', html: KEY }) : null,
            known ? h('span.tick', {}, ic('tick', 13)) : i > 0 ? h('span.num1', {}, i + 1) : null,
            !known && got > 1 ? h('span.bar0', {}, h('i', { style: `width:${Math.min(100, (got / cost) * 100)}%` })) : null,
          );
        e.addEventListener('pointerenter', () => this.tell(x.id));
        e.addEventListener('pointerleave', () => this.hide());
        return e;
      }),
    );
  }
  tell(id) {
    this.hide();
    // the new age is being read out: a card that happens to lie under the pointer waits
    if (performance.now() < (this.quiet || 0)) return;
    beside(this.sheet, (this.said = words(this.k, id, (l) => rel(this.c, 'you', l.id).met)), this.at[id]);
  }
  hide() {
    this.said?.remove();
    this.said = null;
  }

  // ----- a look through the gate -----
  ahead(N) {
    const big = BIG[N.age].filter((id) => TECH[id]?.n === N.age).slice(0, 7),
      goods = KEY_GOODS[N.age].filter((k) => !KEY_GOODS[N.age - 1].includes(k));
    this.tree.append(
      h(
        'div.sheet.lnext',
        { 'data-n': 'ahead' },
        h(
          'div',
          {},
          h('h2', {}, N.name),
          h('div.lview', { html: vista(N.id) }),
          h(
            'p',
            {},
            `${N.techs.length} new inventions, ${N.works.length} great works that stand only once in the world, and one huge project: ${the(N.project.name)}.`,
          ),
          goods.length ? h('p', {}, `The world will want ${and(goods.map((k) => low(name_of(k))))}. Whoever has it can ask any price.`) : null,
          h('p', {}, 'Your houses change by themselves, street by street. The old castle stays in the middle.'),
        ),
        h(
          'div.lnew',
          {},
          ...big.map((id) =>
            h('div.n1', {}, pic(id, 64, 46), h('div', {}, h('b', {}, TECH[id].name), TECH[id].does.replace(/ ?Key to the next age\./, ''))),
          ),
        ),
      ),
    );
  }

  // ----- at the right: the gate, and the huge project that belongs to it -----
  side() {
    const w = way_to(this.c);
    return h('div.lside', {}, w ? this.gate(w) : null, this.work(w));
  }
  gate(w) {
    const c = this.c,
      N = AGE[age_of(c)],
      D = age_door(c),
      miss = missing(c, w),
      fast = sooner(c, w),
      line = (r, name) =>
        h(
          'div.lrow' + (r.n >= r.of ? '.done' : ''),
          {},
          h('span', {}, name),
          h('b', {}, `${r.n} of ${r.of}`),
          h('div.lbar', {}, h('i', { style: `width:${(r.n / r.of) * 100}%` })),
        );
    return h(
      'div.sheet.lgate',
      { 'data-n': 'gate' },
      h(
        'div.ltop',
        {},
        h('span', { style: 'display:contents', html: gate(N.id, w.p) }),
        h(
          'div',
          {},
          h('h3', {}, N.name),
          h('div.lfar', {}, w.ok ? 'The gate is open' : Number.isFinite(w.eta) ? `About ${time_words(age_time(w))}` : 'Not at this pace'),
          h('small', {}, w.ok ? 'It waits for you.' : Number.isFinite(w.eta) ? 'of play at 1x' : 'Your scholars learn nothing.'),
        ),
      ),
      fast ? btn(fast.text, 'parch', { cls: 'sm lfast', n: 'sooner', tip: 'This shortens the way most now. Click to build it' }, () => this.ui.go(fast.go)) : null,
      h(
        'div.lkeys',
        {},
        ...w.keys.map((k) => {
          const R = c.research,
            at = [R.now, ...R.queue].indexOf(k.id);
          return h(
            (k.known ? 'div' : 'button') + '.lk' + (k.known ? '.yes' : '.no'),
            k.known
              ? { 'data-tip': 'You know it' }
              : {
                  type: 'button',
                  tabindex: -1,
                  'data-n': 'key-' + k.id,
                  'data-tip': `${TECH[k.id].does}\n${at < 0 ? 'Click to study what leads there' : 'It is already on the list'}`,
                  onclick: () => (at < 0 ? this.pick(k.id) : this.ui.say(`${TECH[k.id].name} is ${at ? 'on the list' : 'in work now'}: ${time_words(grown(k.eta))}.`)),
                },
            pic(k.id, 90, 42),
            TECH[k.id].name,
            h('small', {}, k.known ? 'known' : at === 0 ? 'in work' : time_words(grown(k.eta))),
            k.known ? h('span.tick', {}, ic('tick', 13)) : null,
          );
        }),
      ),
      line(D.rows[1], 'Inventions of this age'),
      line(D.rows[2], w.work.name),
      w.ok
        ? btn(`Begin ${low(N.name)}`, 'brass', { cls: 'lgo', n: 'age-begin' }, () => this.threshold())
        : fast
          ? null // the button above takes its room: the time and the two bars say the same
          : h(
            'div.lplate',
            { 'data-n': 'plate', 'data-tip': `Still missing: ${and(miss)}` },
            h('i', { style: `width:${w.p * 100}%` }),
            h('span', {}, `${Math.floor(w.p * 100)}% of the way there`),
          ),
    );
  }
  // the button that begins the huge project says the whole price and the time; then you choose the ground, where there is a choice
  begin(X, t, kind, name, place = '', listed) {
    const cmd = { do: 'project', what: 'start', ...(place && { place }) },
      r = this.k.ask(cmd),
      free = !['sea', 'line'].includes(PROJECT[X.id].kind) && this.ui.hud?.greatAt;
    if (!r.ok) return null;
    const at = (id) => this.c.places.get(id)?.name || '';
    if (r.stops) t = `Begin: ${r.stops.map(at).join(', ')}`; // a line says its way, a thing at sea its port
    else if (!free) t = `Begin at ${at(place || r.places[0])}`;
    const b = btn(t, kind, { cls: 'lprice', n: 'project-' + name, tip: free ? 'First you choose the ground. Nothing is paid before that.' : r.why }, () => {
      if (!free) return this.give(cmd, 'build');
      this.ui.closeMenu();
      this.ui.hud.greatAt(X.id, this.c.places.get(place || r.places[0]));
    });
    b.append(h('small', {}, listed ? 'Carts bring the goods in this list bit by bit.' : `In all ${bill_words(X.whole)}, brought by cart bit by bit. ${cap_(span(STEP_SECONDS * 5))} at least.`));
    return b;
  }
  work(w) {
    const c = this.c,
      A = AGE[age_of(c) - 1],
      X = A.project,
      V = project_view(c),
      P = project_of(c),
      up = w ? w.work.up : !!P?.done,
      step = up ? 5 : Math.min(4, V.step),
      begun = V.on && !up,
      here = this.view === 'project',
      can = V.on || up ? null : V.can,
      say = up
        ? 'It stands. Everybody comes to look.'
        : begun
          ? V.trouble
            ? X.trouble.text
            : `Step ${step + 1} of 5: ${V.step_name}. ${((!w || !here) && /^It needs another city/.test(V.wait || '') ? 'It waits for another city' : V.wait || `${span(step_left(P, c.ship?.rule ? 0.5 : 1))} to go`).replace(/\.$/, '')}.`
          : !can?.ok && !w?.keys.some((k) => k.known) && w
            ? 'Its plans come with your first key invention.'
            : can?.ok
              ? `Five steps. The first: ${low(X.steps[0])}.`
              : can?.why || '',
      net = up || here ? null : net_view(c),
      goods = up || here || can?.ok ? [] : step_goods(c, P, X, step),
      made = (id, i) => (P?.spots?.some((x) => x.part) ? P.spots.slice(0, step).some((x) => x.part === id) : i < step),
      K = w ? null : crowns(c),
      fly = ship_view(c);
    return h(
      'div.sheet.lwork' + (w ? '' : '.big'),
      { 'data-n': 'project' },
      h(
        'button.lwtop',
        {
          type: 'button',
          'data-n': 'project-open',
          'data-tip': here ? 'Back to the tree' : 'All about it',
          onclick: () => this.look(here ? age_of(c) : 'project'),
        },
        h('span', { style: 'display:contents', html: project_art(X.id, step) }),
        h('div', {}, h('small', {}, w ? 'The huge project' : 'The last journey'), h('h3', {}, X.name), h('small', { style: 'margin-top:4px' }, say)),
      ),
      bars(X, V, up),
      net
        ? h('button.lnetrow', { type: 'button', 'data-n': 'net-open', onclick: () => this.look('project') }, h('span', {}, 'Cities ready for it'), h('b', {}, `${net.ready} of ${net.of}`), net.next ? h('small', {}, `${net.next.name} ${net.next.text}`) : null)
        : null,
      K
        ? h(
            'div.lparts',
            {},
            ...X.parts.map((p, i) =>
              h(
                'div',
                {},
                made(p.id, i) ? ic('tick', 15) : h('span', {}, `${i + 1}`),
                h('span', {}, h('b', {}, X.steps[i]), h('small', {}, `Its yard: ${p.regions.map((r) => REGIONS[r].name).join(' or ')}`)),
              ),
            ),
            h(
              'div.lrow',
              { style: 'display:grid;grid-template-columns:minmax(0,1fr) auto' },
              h('span', {}, 'Crowns that are yours'),
              h('b', {}, `${K.have} of ${K.of}`),
            ),
            ...K.rows
              .filter((r) => !r.how)
              .slice(0, innerHeight < 860 ? 1 : 3)
              .map((r) => h('small', { 'data-n': 'crown-miss' }, `Still missing: ${r.why}`)),
            h('small', {}, 'There is no gate after this one. When she is whole and all crowns are yours, she flies.'),
          )
        : null,
      goods.length
        ? h(
            'div.lgoods',
            { 'data-tip': 'What you have, and what this step still needs' },
            ...goods.slice(0, 5).map((g) => h('span' + (g.have < g.need ? '.miss' : ''), {}, `${name_of(g.k)}: ${short_num(g.have)} of ${short_num(g.need)}`)),
          )
        : null,
      here
        ? null
        : fly.stars
          ? btn('To the stars, now', 'brass', { n: 'ship-stars' }, () => this.give({ do: 'ship', what: 'stars' }, 'build'))
          : !w && fly.can
            ? btn('Let her fly', 'brass', { cls: 'big', n: 'ship-launch' }, () => this.give({ do: 'ship', what: 'launch' }, 'build'))
            : V.trouble
              ? btn('They wait for your answer', 'brass', { n: 'project-answer' }, () => this.look('project'))
              : can?.ok
                ? this.begin(X, 'Choose where it stands', 'brass', 'start')
                : null,
    );
  }

  // the cities of the World Net: which are ready, what the others lack, each with the button that brings it
  cities() {
    const N = net_view(this.c);
    if (!N) return null;
    return h(
      'div.lnet',
      { 'data-n': 'net' },
      h('b', {}, `${N.ready} of ${N.of} cities are ready, in ${N.lands} of ${N.regions} regions.`, N.far ? ' The next one must lie in a new region.' : ''),
      ...N.rows.map((x) =>
        h(
          'div',
          { 'data-tip': x.more || undefined },
          x.ok ? ic('tick', 15) : h('i', {}, '\u2022'),
          h('span', {}, h('b', {}, x.name), ` ${x.text}`),
          x.ok || !x.go
            ? null
            : btn(x.paint ? 'Show the blocks' : /hightech/.test(x.go) ? 'Build it' : /homes/.test(x.go) ? 'Build homes' : /^why/.test(x.go) ? 'See why' : 'Go there', 'parch', { cls: 'sm', n: 'net-' + x.id }, () => this.ui.go(x.go)),
        ),
      ),
    );
  }

  // ----- all about the huge project: steps, cost, what can go wrong, who else builds, what it opens -----
  about() {
    const c = this.c,
      n = age_of(c),
      X = AGE[n - 1].project,
      V = project_view(c),
      P = project_of(c),
      up = !!V.done || V.step + V.p >= 5,
      begun = V.on && !up,
      order = (what, more) => ({ do: 'project', what, ...more }),
      act = (t, kind, cmd, name) => {
        const a = this.k.ask(cmd);
        if (!a.ok) return null;
        const b = btn(t, kind, { cls: name === 'hurry' ? 'lprice' : '', n: 'project-' + name, tip: a.why || '' }, () => this.give(cmd, 'build'));
        if (name === 'hurry') b.append(h('small', {}, a.why)); // it costs, so it says so before the press
        return b;
      },
      // how much of your stores the carts may take
      pace = () =>
        h(
          'div.lpace',
          { 'data-n': 'project-pace' },
          h('span', {}, 'It may take from your stores:'),
          ...Object.keys(PACE).map((k) =>
            btn(PACE[k].name, V.pace === k ? 'brass' : 'oak', { cls: 'sm', picked: V.pace === k, tip: PACE[k].line, n: 'pace-' + k }, () => V.pace !== k && this.give(order('pace', { to: k }))),
          ),
          h('small', {}, `Always stay: ${V.keep.stone} stone, ${V.keep.wood} wood, ${V.keep.gold} gold.`),
        ),
      // where the next part goes: yours to say
      sites_row = () => {
        const L = V.next.list,
          on = L.find((x) => x.on),
          part = (x) => (x.step ? `${x.step}: ` : '');
        if (L.length < 2) return h('p.lnextat', { 'data-n': 'project-next' }, L.length ? `Step ${V.next.at + 1} goes to ${on.name}.` : V.next.need);
        const show = L.slice(0, 5);
        if (!show.includes(on)) show[4] = on;
        return h(
          'div.lpace.lnextat',
          { 'data-n': 'project-next' },
          h('span', {}, `Where does step ${V.next.at + 1} go?`),
          ...show.map((x) => btn(part(x) + x.name, x.on ? 'brass' : 'oak', { cls: 'sm', picked: !!x.on, tip: x.late ? 'Its invention is not known yet' : undefined, n: `site-${x.part || 'x'}-${x.place}` }, () => x.on || this.give(order('site', { place: x.place, part: x.part }), 'build'))),
        );
      },
      sites = V.can?.places || V.can?.detail?.places || [],
      name = (id) => c.places.get(id)?.name || '',
      each = (k) => Math.ceil(X.whole[k] / 5),
      row = Object.fromEntries((V.rows || []).map((x) => [x.key, x])),
      stock = (k) => Math.floor(c.vault.keys?.[k] ?? c.vault.store[k] ?? 0),
      acts = begun
        ? V.trouble
          ? []
          : [
              V.paused ? act('Go on', 'brass', order('go'), 'go') : act('Pause', 'oak', order('rest'), 'rest'),
              V.paused ? null : V.hurry ? act('At the usual pace', 'oak', order('go'), 'slow') : act('Hurry', 'oak', order('hurry'), 'hurry'),
              boon_ready(c, 'great_effort')
                ? act('All Hands', 'oak', { do: 'house_power', power: 'great_effort', target: 'project' }, 'power')
                : null,
            ]
        : V.can?.ok
          ? sites.length > 1
            ? sites
                .slice(0, 3)
                .map((id, i) => this.begin(X, `Begin at ${name(id)}`, i ? 'oak' : 'brass', 'start' + (i ? '-' + i : ''), id, 1))
            : [this.begin(X, 'Choose where it stands', 'brass', 'start', '', 1)]
          : [];
    this.tree.append(
      h(
        'div.sheet.labout' + (V.trouble ? '.asks' : begun ? '.begun' : ''),
        { 'data-n': 'about' },
        h(
          'div',
          {},
          h('h2', {}, X.name),
          h('div.lview', { html: project_art(X.id, up ? 5 : V.step) }),
          h('p', {}, h('b', {}, 'It opens: '), opens(X, n)),
          h('p', {}, h('b', {}, 'Where: '), V.on && name(V.place) ? `${name(V.place)}.` : `${X.at[0].toUpperCase()}${X.at.slice(1)}.`),
          this.cities(),
          h('h4', {}, 'Who else is building'),
          h('div.lrace', { 'data-n': 'race' }, ...race(c, X, n)),
          V.trouble || up
            ? null
            : h('div', { 'data-n': 'risk' }, h('h4', {}, 'What can go wrong'), h('ul', {}, ...risks(X, begun ? V.step : 0).map((t) => h('li', {}, t)))),
          begun && !V.trouble ? pace() : null,
        ),
        h(
          'div',
          {},
          h(
            'div.lfive',
            {},
            ...X.steps.map((t, i) => {
              const now = begun && i === V.step,
                gone = up || i < V.step;
              return h(
                'div' + (now ? '.now' : gone ? '.gone' : ''),
                {},
                gone ? ic('tick', 15) : h('i', {}, `${i + 1}`),
                h('b', {}, t),
                h('span', {}, gone ? 'done' : now ? (/^It needs another city/.test(V.wait || '') ? 'waits for another city' : V.wait) || `${span(step_left(P, c.ship?.rule ? 0.5 : 1))} to go` : span(STEP_SECONDS * (c.ship?.rule ? 0.5 : 1))),
              );
            }),
          ),
          up
            ? h('p', {}, 'It stands. Nobody can take the plans from you.')
            : h(
                'div.lcost',
                { 'data-n': 'cost' },
                h('small', {}, 'Goods'),
                h('small', {}, 'Each step'),
                h('small', {}, V.on ? 'Brought' : 'In all'),
                h('small', {}, 'In store'),
                ...Object.keys(X.whole).flatMap((k) => [
                  h('span', {}, name_of(k)),
                  h('b', {}, num(each(k))),
                  h('b', {}, V.on ? `${num(Math.min(row[k].have, row[k].need))} of ${num(row[k].need)}` : num(X.whole[k])),
                  h('b' + (stock(k) < each(k) ? '.miss' : ''), {}, num(stock(k))),
                ]),
              ),
          V.trouble
            ? h(
                'div.lask',
                { 'data-n': 'trouble' },
                h('h4', {}, X.trouble.text),
                ...ways_of(c, PROJECT[X.id]).map((y) => {
                  const cmd = order('pick', { way: y.id }),
                    a = this.k.ask(cmd),
                    pay = and(Object.entries(y.price || {}).map(([k, v]) => `${v} ${low(name_of(k))}`));
                  return h(
                    'div',
                    {},
                    btn(y.text, 'oak', { n: 'project-pick-' + y.id, off: !a.ok }, () => this.give(cmd, 'build')),
                    h('span', {}, `${pay ? `Costs ${pay}. ` : ''}${way_text(X, y)}${a.ok ? '' : ` ${a.why}`}`),
                  );
                }),
              )
            : up
              ? null
              : null,
          begun && V.next && !V.trouble ? sites_row() : null,
          h(
            'div.lacts',
            {},
            ...acts,
            btn('Back to the tree', 'oak', { n: 'project-back' }, () => this.look(n)),
          ),
        ),
      ),
    );
  }

  // ----- what is studied now and what waits -----
  foot() {
    const c = this.c,
      R = c.research,
      row = [R.now, ...R.queue].filter(Boolean),
      two = two_at_once(c),
      why = [],
      rate = (learning(c, why), learn_rate(c)),
      gate_ = !!way_to(c)?.study.length,
      more = this.next();
    const slot = (i) => {
      const id = row[i];
      if (!id)
        return h(
          'div.lslot.none' + (i ? '' : '.first'),
          {},
          i
            ? i === row.length
              ? 'Click an invention to add it'
              : ''
            : more
              ? 'Your scholars wait. Choose an invention.'
              : 'You know all there is to know.',
        );
      const works = !i || (two && i === 1),
        text = [
          h('b', {}, TECH[id].name),
          works ? `ready in ${far(wait_for(c, id))}` : `in ${far(wait_for(c, id))}`,
          works ? h('div.prog', {}, h('div', { style: `width:${Math.min(100, (got_of(c, id) / price(c, id)) * 100)}%` })) : null,
        ];
      return h(
        'div.lslot' + (i ? '' : '.first'),
        { 'data-n': 'slot-' + i },
        pic(id, i ? 34 : 50, 46),
        i
          ? h(
              'button.lfirst',
              {
                type: 'button',
                tabindex: -1,
                'data-n': 'first-' + id,
                'data-tip': 'Study this first',
                onclick: () => this.give({ do: 'research', id, first: true }),
              },
              ...text,
            )
          : h('div', {}, ...text),
        btn('', 'oak', { ic: 'cross', icSize: 10, tip: 'Take it away', n: 'drop-' + id }, () => this.give({ do: 'research', id, drop: true })),
      );
    };
    return h(
      'div.lfoot',
      {},
      h(
        'div.lrate',
        {
          'data-n': 'rate',
          'data-tip': `Where your learning comes from, a day:\n${why.map((r) => `${r.text}: ${num(r.n)}`).join('\n')}\nBuild a scriptorium or a chapel for more.`,
        },
        h('b', {}, num(rate)),
        'learning',
        h('span', {}, 'a day'),
      ),
      ...Array.from({ length: QUEUE + 1 }, (_, i) => slot(i)),
      row.length <= QUEUE && more
        ? btn(
            gate_ ? 'Shortest way to the gate' : 'Let your scholars choose',
            row.length ? 'oak' : 'brass',
            { n: 'shortest', tip: gate_ ? 'Fills the row with what the next age needs' : 'Fills the row with what they advise' },
            () => this.shortest(),
          )
        : null,
    );
  }

  // ----- the moment itself -----
  threshold() {
    if (page_of('jump')) return this.ui.page('jump');
    const n = age_of(this.c),
      N = AGE[n],
      A = AGE[n - 1],
      left = A.techs.filter((x) => !has(this.c, x.id)).length;
    this.hide();
    this.step = h(
      'div.lstep',
      { 'data-n': 'threshold' },
      h('span', { style: 'display:contents', html: gate(N.id, 0) }),
      h(
        'div.lwords',
        {},
        h('div.lyear', {}, `The year ${YEARS[n]}`),
        h('h2', {}, N.name),
        h('div', {}, N.dawn),
        h(
          'ul',
          {},
          h('li', {}, 'Your places, soldiers and stores stay as they are.'),
          h('li', {}, 'New houses, new prices, new weapons, for you and for whoever follows.'),
          left ? h('li', {}, `${plural(left, 'invention', 'inventions')} you leave behind ${left === 1 ? 'costs' : 'cost'} half from now on.`) : null,
          h('li', {}, 'There is no way back.'),
        ),
        h(
          'div.row',
          {},
          btn('Step through', 'brass', { cls: 'big', n: 'age-go' }, () => this.go()),
          btn('Not yet', 'oak', { cls: 'big', n: 'age-wait' }, () => this.shut()),
        ),
      ),
    );
    this.box.append(this.step);
    this.ui.game.sound.play('bell', 0.6);
  }
  shut() {
    this.step?.remove();
    this.step = null;
    this.draw(true);
  }
  go() {
    const r = this.k.act({ do: 'age', what: 'begin' });
    if (r.ok) {
      this.view = age_of(this.c);
      this.fresh = true;
      if (!this.ui.game.sound.cue('feast_start')) this.ui.game.sound.play('horn_win', 0.6);
    }
    this.shut();
  }
}
add_tab('kingdom', { id: 'learning', name: 'Learning', order: 30, badge: learn_badge, make: (ui, box, arg) => new LearnTab(ui, box, arg) });
