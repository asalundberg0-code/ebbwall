// Kingdom > Exile: where you live, who took you in, what you still have, and the ways back with their price. Only there while you have no land (sim/fate.js: exile_view).
// back_btn(ui, fight) = the button "Go back to before the fight" (app/before.js) for this page, the letter, and the report of a lost fight; null when there is no such save.
import { n_many } from '../../sim/leaf.js';
import { h, btn, ic, fill } from '../dom.js';
import { add_tab } from './pages.js';
import { portrait, choice, dress_feed, more_answers } from './letter.js';
import { exile_view } from '../../sim/fate.js';
import { way_back } from '../../app/before.js';

const CSS = `
.pgbody.exl { display:flex; flex-direction:column; gap:12px; overflow-y:auto; }
.exl .exwho { display:flex; gap:22px; align-items:center; padding:18px 22px; color:var(--ink); } .exl .exwho h2 { margin:0 0 6px; text-align:left; font:400 28px/1.1 Luminari,Palatino,serif; color:#3b1d08; } .exl .exwho p { margin:0; font:400 17px/1.3 Palatino,serif; }
.exl .exnow { margin-top:9px !important; } .exl .exnow b { color:#7a3a14; }
.exl .excols { display:grid; grid-template-columns:minmax(230px,1fr) minmax(0,2fr); gap:12px; align-items:start; } .exl .excols > .sheet { padding:14px 20px 18px; color:var(--ink); } .exl h3 { margin:0 0 9px; text-align:left; font:700 19px/1.1 Palatino,serif; color:#3b1d08; }
.exl .exhas { display:flex; gap:10px; align-items:center; padding:7px 0; font:400 17px/1.2 Palatino,serif; } .exl .exhas + .exhas { border-top:1px solid rgba(110,70,30,.25); }
.exl .nowopts { gap:8px; } .exl .k.opt { font-size:18px; padding:9px 14px 10px; } .exl .k.opt small { font-size:16px; line-height:1.25; }
.stopcard .k.opt:disabled { background:linear-gradient(rgba(120,80,36,.3),rgba(120,80,36,.3)),var(--parch) 0 0/420px 420px; }
.k.goback { white-space:normal; } .k.goback small { display:block; margin-top:3px; font:400 14.5px/1.15 Palatino,serif; } .exl .k.goback { align-self:flex-start; }
`;
let on = false;
function dress() {
  dress_feed();
  if (on || typeof document === 'undefined') return;
  on = true;
  document.head.append(h('style', {}, CSS));
}

const undone = (n) => (n < 1 ? 'Less than a minute is undone' : n === 1 ? 'The last minute is undone' : `The last ${n_many(n, 'minute is', 'minutes are')} undone`),
  LONG = 5; // so many minutes are not thrown away by one press
export function back_btn(ui, fight, kind = 'oak') {
  const g = ui.game,
    w = way_back(g.camp.c, fight);
  if (!w) return null;
  dress();
  const t = 'Go back to before the fight' + (fight === undefined && w.name ? ` for ${w.name}` : ''),
    b = btn('', kind, { cls: 'big goback', n: 'before-fight' }, () =>
      w.mins < LONG ? g.goBack() : ui.sure('Go back?', `${undone(w.mins)}. Your save goes back too.`, 'Go back', () => g.goBack()),
    );
  b.append(h('span', {}, t, h('small', {}, undone(w.mins))));
  return b;
}

more_answers.set('exile', (ui) => back_btn(ui));

class Exile {
  constructor(ui, box) {
    dress();
    this.ui = ui;
    this.c = ui.game.camp.c;
    this.box = box;
    box.classList.add('exl');
  }
  draw() {
    const v = exile_view(this.c),
      key = JSON.stringify([v, way_back(this.c)]);
    if (key === this.key || this.box.querySelector(':active')) return;
    this.key = key;
    if (!v) return fill(this.box, h('div.sheet', { style: 'padding:20px' }, 'You have land again.'));
    fill(
      this.box,
      h(
        'div.sheet.exwho',
        { 'data-n': 'exile' },
        v.host ? portrait(this.ui, v.host, 112) : h('span.nowsign', { style: 'width:88px;height:88px;flex:none' }, ic('house', 48)),
        h('div', {}, h('h2', {}, v.text), h('p', {}, v.story), h('p.exnow', { 'data-n': 'exile-now' }, h('b', {}, 'Next: '), `${v.now}.`)),
      ),
      h(
        'div.excols',
        {},
        h(
          'div.sheet',
          { 'data-n': 'exile-has' },
          h('h3', {}, 'What you still have'),
          ...v.has.map(([p, t]) => h('div.exhas', {}, ic(p, 22), h('span', {}, t))),
        ),
        h(
          'div.sheet',
          {},
          h('h3', {}, 'Ways back'),
          h(
            'div.nowopts',
            {},
            ...v.offer.map((r) =>
              choice(r.name, r.help, r.ok ? '' : r.why, null, 'exile-' + r.way, () => {
                if (this.ui.game.camp.act(r.cmd).ok) this.draw();
              }),
            ),
          ),
        ),
      ),
      back_btn(this.ui),
    );
  }
}
add_tab('kingdom', {
  id: 'exile',
  name: 'Exile',
  order: 5,
  when: (c) => !!c.play?.exile,
  badge: (c) => (c.play?.exile?.stage === 'choose' ? 1 : 0),
  make: (ui, box) => new Exile(ui, box),
});
