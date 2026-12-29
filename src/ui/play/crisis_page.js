// The page of the hard time that is running (the red line at the top): what it is, how long it lasts, who stands against you, what helps. ui.page('crisis')
import { h, btn, ic, fill } from '../dom.js';
import { crisis_view } from '../../sim/crisis.js';
import { add_page } from './pages.js';
import { face_el, shield } from '../power/king_card.js';

const CSS = `
.hardt { display:flex; flex-direction:column; gap:14px; padding:18px 24px; overflow:auto; scrollbar-width:thin; font:18px/1.35 Palatino,serif; } .hardt h2 { margin:0; font:400 30px/1.1 Luminari,Palatino,serif; } .hardt h3 { margin:6px 0 0; font:400 21px/1.1 Luminari,Palatino,serif; color:#7a2316; }
.hardbar { position:relative; height:22px; border:1px solid #6b4a26; background:rgba(90,50,20,.24); } .hardbar > i { display:block; height:100%; background:linear-gradient(90deg,#a63324,#d8492c); } .hardbar > b { position:absolute; left:50%; top:-5px; bottom:-5px; width:3px; background:#2f2013; }
.hardwho { display:flex; flex-wrap:wrap; gap:12px; } .k.none.hardking { display:flex; align-items:center; gap:12px; padding:8px 14px 8px 8px; min-width:300px; border-radius:8px; color:var(--ink); text-align:left; background:rgba(255,246,220,.55); box-shadow:0 0 0 1px #8d6a3a; } .hardking:hover { background:rgba(255,246,220,.9); } .hardking b, .hardking small { display:block; } .hardking small { font-size:16px; color:var(--ink2); }
.hardways { display:flex; flex-direction:column; gap:7px; } .hardways > div { display:flex; gap:10px; align-items:flex-start; }
`;
let on = false;
class Hard {
  constructor(ui, box) {
    if (!on) document.head.append(h('style', {}, CSS));
    on = true;
    this.ui = ui;
    this.c = ui.game.camp.c;
    this.el = h('div.sheet.hardt', { 'data-n': 'crisis' });
    box.append(this.el);
  }
  draw() {
    const V = crisis_view(this.c),
      key = JSON.stringify(V);
    if (key === this.key) return;
    this.key = key;
    if (!V) return void fill(this.el, h('h2', {}, 'It is over'), h('div', {}, 'Nothing of the kind threatens you now.'));
    fill(
      this.el,
      h('div.row', {}, h('h2.grow', {}, V.name), V.left ? h('b', {}, V.left) : null),
      V.text ? h('div', {}, V.text) : null,
      V.share === null
        ? null
        : h(
            'div.col',
            {},
            h('div.row', {}, h('b.grow', {}, 'How strong the pact is'), h('b', { 'data-n': 'pact-share' }, `${V.share} of 100`)),
            h('div.hardbar', {}, h('i', { style: `width:${V.share}%` }), h('b')),
            h('div.it', {}, V.share_text),
          ),
      V.who.length ? h('h3', {}, V.who_title) : null,
      h(
        'div.hardwho',
        {},
        ...V.who.map((k) => {
          const b = btn('', 'none', { cls: 'hardking', n: 'crisis-king-' + k.id, tip: k.met ? 'Look at this ruler' : '' }, () => k.met && this.ui.page('world', 'kings:' + k.id));
          b.append(face_el(this.c, k.id, 62), h('span.grow', {}, h('b', {}, k.name), ...k.lines.map((t) => h('small', {}, t))), shield(k.id, 26));
          return b;
        }),
      ),
      V.ways.length ? h('h3', {}, V.ways_title) : null,
      h('div.hardways', {}, ...V.ways.map((t) => h('div', {}, ic('flag', 18), h('span', {}, t)))),
    );
  }
}
add_page('crisis', { title: 'Hard times', make: (ui, box) => new Hard(ui, box) });
