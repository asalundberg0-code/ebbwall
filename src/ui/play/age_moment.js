// A new age begins: for a few seconds nothing but the land, its light turning in a ring from your city (age_look.js), and the name of the age. Behind it the buttons change their skin.
// Then everything is back, with the card that says what is new. A click or any key ends it at once. JUMP may put its own scene here.
//   age_moment(ui, n)     · returns true when it shows
import { h } from '../dom.js';
import { AGE } from '../../sim/ages/all.js';
import { YEARS } from '../../sim/eras.js';
import { hold_skin } from './skin_age.js';

const LONG = 3.6;
const CSS = `
#ui.newage > *:not(.agemoment) { opacity:0 !important; pointer-events:none !important; } #ui.newage > .veil { background:none !important; }
#ui.agedone > * { animation:ageback .45s; } @keyframes ageback { from { opacity:0; } }
.agemoment { position:absolute; inset:0; z-index:20; display:grid; place-items:center; align-content:center; gap:10px; cursor:pointer; text-align:center; color:#fff6df; animation:ageall ${LONG}s both; }
.agemoment::before { content:""; position:absolute; left:50%; top:50%; width:min(1100px,96vw); height:360px; transform:translate(-50%,-50%); background:radial-gradient(closest-side,rgba(8,6,4,.80),rgba(8,6,4,.66) 45%,rgba(8,6,4,0)); }
.agemoment > * { position:relative; } .agemoment .yr { font-size:26px; letter-spacing:6px; text-indent:6px; color:#ffe3a3; animation:agein .9s .25s both; }
.agemoment h1 { font-size:clamp(54px,6.4vw,92px); line-height:1.05; text-shadow:0 2px 18px rgba(0,0,0,.7); animation:agein 1.1s .45s both; }
.agemoment .ln { width:min(520px,60vw); height:2px; background:linear-gradient(90deg,transparent,#ffe3a3,transparent); animation:ageline 1.3s .5s both; }
@keyframes ageall { 0%,86% { opacity:1; } 100% { opacity:0; } } @keyframes agein { from { opacity:0; transform:translateY(12px); } } @keyframes ageline { from { transform:scaleX(0); } }`;
let done = null;
export function age_moment(ui, n) {
  const root = ui.root;
  if (!root?.append || !AGE[n - 1]) return false;
  done?.();
  if (!document.getElementById('agemoment-css')) document.head.append(h('style', { id: 'agemoment-css', 'data-keep': true }, CSS));
  const e = h(
    'div.agemoment',
    { 'data-n': 'agemoment', role: 'status' },
    h('div.yr', {}, `The year ${YEARS[n - 1]}`),
    h('div.ln'),
    h('h1', {}, AGE[n - 1].name),
    h('div.ln'),
  );
  let free;
  hold_skin(new Promise((r) => (free = r)));
  const mid = setTimeout(free, 1500),
    key = (x) => {
      if (['Shift', 'Meta', 'Control', 'Alt'].includes(x.key)) return;
      x.preventDefault();
      x.stopImmediatePropagation();
      done();
    },
    end = setTimeout(() => done?.(), LONG * 1000);
  done = () => {
    done = null;
    clearTimeout(mid);
    clearTimeout(end);
    free();
    removeEventListener('keydown', key, true);
    e.remove();
    root.classList.remove('newage');
    root.classList.add('agedone');
    setTimeout(() => root.classList.remove('agedone'), 500);
  };
  addEventListener('keydown', key, true);
  e.addEventListener('click', () => done?.());
  root.classList.add('newage');
  root.append(e);
  return true;
}
