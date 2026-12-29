// Your sworn enemy (or, before he has sworn, the thief of your crown): his face, the last thing he said, what of yours hangs in his hall, how it went between you, how it ends.
// World > Kings > the red line over his card; also world:kings:enemy from the stop "A sworn enemy", the row in Heroes and his name on the land. Rules: sim/power/nemesis.js.
import { n_many } from '../../sim/leaf.js';
import { h, btn, ic, fill } from '../dom.js';
import { nemesis_view } from '../../sim/power/nemesis.js';
import { rel } from '../../sim/power/relations.js';
import { KINGDOMS } from '../../sim/power/kingdoms.js';
import { sees } from '../../sim/fog.js';
import { face_el, shield, he, him, his, Cap, big_size } from './king_card.js';

const CSS = `
.foeline { flex:none; display:flex; align-items:center; gap:12px; padding:6px 8px 6px 14px; border-radius:8px; color:#ffe3cf; font:16px/1.2 Palatino,serif; background:linear-gradient(90deg,rgba(134,30,14,.78),rgba(60,18,8,.6)); box-shadow:inset 0 0 0 1.5px rgba(232,115,90,.6); }
.foepage { display:grid; grid-template-columns:auto minmax(0,1.1fr) minmax(0,1fr); gap:24px; flex:1; min-height:0; overflow:auto; scrollbar-width:thin; } .foepage > .col { gap:7px; min-width:0; justify-content:flex-start; } .foepage h3 { font-size:19px; margin-top:5px; } .foepage .kbubble { font-size:21px; padding:12px 17px 13px; background:#f7dcc6; border-color:#a63324; } .foepage .kbubble::before { background:#f7dcc6; border-color:#a63324; }
.foeface { width:min-content; position:relative; } .foemark { font-size:15px; line-height:1.2; color:var(--ink2); text-align:center; }
.foescore { display:flex; justify-content:center; gap:22px; text-align:center; font-size:15px; } .foescore b { display:block; font-size:30px; line-height:1; }
.foehate { height:11px; border:1px solid #6b4a26; background:rgba(90,50,20,.28); } .foehate i { display:block; height:100%; background:linear-gradient(90deg,#a63324,#d8492c); }
.foetale { display:flex; flex-direction:column; gap:9px; border-left:3px solid #a63324; padding-left:14px; margin-left:4px; } .foetale > div { position:relative; display:flex; gap:10px; font-size:17px; line-height:1.2; } .foetale > div::before { content:""; position:absolute; left:-20.5px; top:6px; width:10px; height:10px; border-radius:50%; background:#a63324; } .foetale > .won::before { background:#5f7d35; } .foetale span:last-child { margin-left:auto; white-space:nowrap; font-size:14.5px; color:var(--ink2); }
.foeloot { display:flex; align-items:center; gap:11px; font-size:16.5px; line-height:1.2; } .foeloot > .ico { display:grid; place-items:center; width:42px; height:42px; flex:none; border-radius:50%; color:#ffdf94; background:#4a1a10; box-shadow:0 0 0 2px #a63324; } .foeend { padding:9px 13px 10px; border:1.5px solid #a63324; border-radius:8px; font-size:16.5px; line-height:1.25; }
`;
let on = false;
export function dress() {
  if (on) return;
  on = true;
  document.head.append(h('style', {}, CSS));
}
const PIC = { crown: 'crownlord', sword: 'swords', book: 'book', bell: 'bell', cup: 'gift' },
  WHO = { rival: 'the thief in your house', sworn: 'your sworn enemy', exile: 'your sworn enemy, without land', last: 'your prisoner' },
  ago = (n) => (n < 1 ? 'today' : n === 1 ? 'yesterday' : `${n_many(n, 'day')} ago`),
  many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`,
  both = (L) => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`);

export const enemy_of = (c) => (c.full && c.nemesis && c.nemesis.stage !== 'none' && c.nemesis.who) || '';
// over the card of the king it is about
export function enemy_line(tab, id) {
  const { c } = tab;
  if (enemy_of(c) !== id) return null;
  const V = nemesis_view(c);
  if (!V) return null;
  dress();
  const has = V.loot.length ? ` ${Cap(both(V.loot.map((x) => x.name)))} ${V.loot.length > 1 ? 'hang' : 'hangs'} in ${his(c, id)} hall.` : '';
  return h(
    'div.foeline',
    { 'data-n': 'enemy-line' },
    ic('skull', 24),
    h('span.grow', {}, h('b', {}, `${Cap(he(c, id))} is ${WHO[V.stage]}.`), has),
    btn('Between you two', 'red', { n: 'king-enemy' }, () => tab.go('enemy', { id })),
  );
}
export class EnemyPage {
  constructor(tab, id) {
    dress();
    this.tab = tab;
    this.c = tab.c;
    this.id = id;
    this.el = h('div.kings', { 'data-n': 'enemy' });
  }
  draw() {
    const { c, id, tab } = this,
      V = nemesis_view(c);
    if (!V || V.lord !== id)
      return void fill(this.el, tab.bar('A sworn enemy'), h('div.sheet.kcard', {}, 'Nobody has sworn to see you fall today. Whoever hates you most may do it.'));
    const l = c.lords.get(id),
      m = l.marshal,
      A = m?.king && m.army && c.armies.get(m.army),
      won = V.tale.filter((x) => x.what === 'beat' || x.what === 'won').length,
      lost = V.tale.filter((x) => ['lost', 'took', 'crown', 'theft'].includes(x.what)).length,
      say = (t, ...k) => h('div.row.kline', {}, ...k, h('span', {}, t)),
      at = A && sees(c, 'you', A.p) ? `fly:${A.p.x},${A.p.y}` : V.place ? 'place:' + V.place : '',
      town = V.place && c.places.get(V.place),
      met = rel(c, 'you', id).met && l.alive;
    const left = h(
      'div.col.foeface',
      {},
      face_el(c, id, big_size(), { mood: V.stage === 'last' ? 'afraid' : lost > won ? 'gloating' : 'cross' }),
      V.marks.length ? h('div.foemark', {}, `${both(V.marks)}: from you.`.replace(/^./, (x) => x.toUpperCase())) : null,
      h('div.foescore', {}, h('div', {}, h('b', {}, won), 'for you'), h('div', {}, h('b', {}, lost), `for ${him(c, id)}`)),
    );
    const mid = h(
      'div.col',
      {},
      h('div.row', {}, h('h2.grow', {}, V.name), shield(id, 30)),
      h('div.it.kland', {}, `${KINGDOMS[id].name}, ${WHO[V.stage]}${V.stage === 'sworn' ? (V.since < 1 ? ' since today' : ` for ${many(V.since, 'day')}`) : ''}`),
      h('div.kbubble', { 'data-n': 'enemy-word' }, `\u201c${V.word}\u201d`),
      V.tale.length ? h('h3', {}, 'What lies between you') : null,
      h(
        'div.foetale',
        { 'data-n': 'enemy-tale' },
        // the beginning, and the last of it
        ...[...V.tale.slice(0, 1), ...V.tale.slice(1).slice(-6)].map((x) => h('div' + (x.good ? '.won' : ''), {}, h('span', {}, x.text), h('span', {}, ago(x.days)))),
      ),
    );
    const right = h(
      'div.col',
      {},
      h('h3', {}, `In ${his(c, id)} hall`),
      ...(V.loot.length
        ? V.loot.map((x) => h('div.foeloot', { 'data-n': 'loot-' + x.id }, ic(PIC[x.id] || 'gift', 24), h('b', {}, Cap(x.name))))
        : [h('div.it', {}, `Nothing of yours yet.`)]),
      V.loot.length ? h('div.it', {}, `At home ${V.loot.length > 1 ? `${V.loot.length} hooks` : 'a hook'} on the wall ${V.loot.length > 1 ? 'are' : 'is'} empty.`) : null,
      V.slew.length ? say(`Killed ${both(V.slew)}. You knew ${V.slew.length > 1 ? 'them' : 'the name'}.`, ic('skull', 20)) : null,
      V.flags.length ? say(`Wipes ${his(c, id)} boots on the flag of the ${both(V.flags)}.`, ic('flag', 20)) : null,
      h('div.row', {}, h('b.grow', {}, `How much ${he(c, id)} hates you`), h('b', {}, `${V.hate} of 100`)),
      h('div.foehate', {}, h('i', { style: `width:${Math.min(100, V.hate)}%` })),
      V.back ? say(`Got away ${V.back === 1 ? 'once' : `${V.back} times`}. ${V.left ? `After ${many(V.left, 'more flight')} nobody hides ${him(c, id)}.` : `Nobody will hide ${him(c, id)} again.`}`, ic('charge', 20)) : null,
      h('h3', {}, 'How it ends'),
      h('div.foeend', { 'data-n': 'enemy-how' }, V.how),
    );
    const act = (n, t, s, pic, kind, go) => {
      const b = btn('', kind, { cls: 'kact', n: 'enemy-' + n }, go);
      b.append(ic(pic, 22), h('span.col', {}, h('b', {}, t), h('small', {}, s)));
      return b;
    };
    fill(
      this.el,
      tab.bar(V.stage === 'rival' ? 'The one who robbed you' : 'Your sworn enemy'),
      h(
        'div.sheet.kcard.col',
        {},
        h('div.foepage', {}, left, mid, right),
        h(
          'div.kacts',
          {},
          at ? act('see', `Show me where ${he(c, id)} is`, at.startsWith('fly') ? `Leads ${his(c, id)} army in the open` : `${Cap(his(c, id))} hall in ${town.name}`, 'looks', 'parch', () => this.leave(at)) : null,
          town && town.owner === id && V.stage !== 'last'
            ? act('plan', `Take ${town.name}`, V.loot.length ? 'What was stolen hangs there' : `${Cap(his(c, id))} seat. Close the ring first`, 'siege', 'brass', () => this.leave('plan:' + town.id))
            : null,
          met ? act('talk', `Speak to ${him(c, id)}`, 'If you can bear it', 'crownlord', 'parch', () => tab.go('talk', { id, kind: '' })) : null,
          met ? act('spies', 'Send a spy', `Into ${his(c, id)} house, this time`, 'scout', 'parch', () => tab.go('spies', { id })) : null,
        ),
      ),
    );
  }
  leave(to) {
    this.tab.ui.closeMenu();
    if (to.startsWith('fly:')) this.tab.ui.go(to);
    else this.tab.ui.hud.follow(to);
  }
}
