// World > Kings: seven faces in a row and the one you chose under them; from there to a talk (terms_card.js) and to the spies (spy_card.js).
// ui.page('world', 'kings') · 'kings:sea' one king · 'kings:sea:talk:peace' a talk with him · 'kings:spies' your spies · 'kings:sea:spies' · 'kings:enemy' your sworn enemy (enemy_page.js)
import { h, btn, ic, fill } from '../dom.js';
import { add_tab } from '../play/pages.js';
import { rel, feel_word, allies } from '../../sim/power/relations.js';
import { king_card, king, face_el, feel_bar, mood_of, letter_of, offer_of, foes_of, plus, row_size, watch_faces } from './king_card.js';
import { TermsCard } from './terms_card.js';
import { SpyCard } from './spy_card.js';
import { EnemyPage, enemy_line, enemy_of } from './enemy_page.js';
import { speaker } from '../../audio/hear.js';

const CSS = `
.kings { height:100%; box-sizing:border-box; display:flex; flex-direction:column; gap:10px; }
.krow { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:9px; flex:none; }
.kone { position:relative; display:flex; flex-direction:column; align-items:center; gap:2px; padding:6px 4px 7px; border:2px solid transparent; border-radius:8px; background:rgba(12,5,0,.32); color:var(--cream); font:16px/1.15 Palatino,Baskerville,serif; cursor:pointer; min-width:0; }
.kone:hover { background:rgba(255,214,140,.13); } .kone.on { border-color:#ffdf94; background:rgba(255,206,120,.2); }
.kone b { color:var(--gold); font-size:17px; } .kone .feel { width:84px; height:7px; margin:3px 0 1px; } .kone .kflag { position:absolute; left:calc(50% - 62px); top:2px; display:grid; place-items:center; width:30px; height:30px; border-radius:50%; background:#8f2518; border:1.5px solid #ffd9a8; } .kone .kflag.good { background:#4c6a2c; } .kone.off { opacity:.72; }
.kface { display:block; flex:none; position:relative; } .kface canvas { display:block; } .kface.gone { filter:grayscale(1) brightness(.72); }
.kdark { display:grid; place-items:center; background:radial-gradient(circle at 50% 38%,#4a3a28,#1c120a 70%); border:2px solid #5d4322; border-radius:6px; box-sizing:border-box; color:#cdb487; font:700 46px/1 Palatino,serif; }
.kcard { flex:1; min-height:0; padding:14px 20px 14px; gap:8px; overflow:auto; scrollbar-width:thin; } .kcard::before { filter:none; } .kcols { flex:1; display:grid; grid-template-columns:auto minmax(0,1.12fr) minmax(0,1fr); gap:22px; min-height:0; overflow:auto; scrollbar-width:thin; }
.kwho { gap:5px; width:min-content; min-width:200px; } .kmood { text-align:center; font-weight:700; } .kheart { font-size:14.5px; line-height:1.2; color:var(--ink2); }
.kmid,.kright { gap:4px; min-width:0; } .kcard h2 { font-size:24px; line-height:1.1; } .kcard h3 { font-size:17px; margin-top:2px; } .kland { margin-top:-4px; }
.kbubble { position:relative; margin:4px 0 6px; padding:8px 14px 9px; border:1.5px solid #8d673a; border-radius:12px; background:#fbf0d3; font:italic 18px/1.22 Palatino,serif; color:#2f2013; } .kbubble::before { content:""; position:absolute; left:-9px; top:14px; width:15px; height:15px; background:#fbf0d3; border-left:1.5px solid #8d673a; border-bottom:1.5px solid #8d673a; transform:rotate(45deg); }
.kfeel { font-size:20px; } .why1 { font-size:15.5px; line-height:1.24; } .kmore { align-self:flex-start; } .kline { font-size:15.5px; line-height:1.2; align-items:center; } .kbad { color:var(--red); } .ksmall { font-size:14.5px; line-height:1.2; } .kend { min-height:26px; padding:1px 9px 2px; font-size:14px; }
.kties { font-size:15px; gap:4px 9px; } .ktie { gap:3px; font-weight:700; }
.ksize { display:grid; grid-template-columns:42px 104px 1fr; gap:8px; align-items:center; font-size:15px; line-height:1.1; } .kbars { display:grid; gap:2px; } .kbars i { display:block; height:6px; min-width:3px; border-radius:2px; box-shadow:0 0 0 1px rgba(58,32,12,.45); } .kbars .you { background:#e8dcc0; }
.kacts { display:flex; gap:8px; align-items:stretch; } .kact { flex:1 1 0; min-width:0; justify-content:flex-start; gap:9px; min-height:52px; white-space:normal; text-align:left; } .kact .col { gap:1px; min-width:0; } .kact b { font-size:16px; } .kact small { font-size:14px; line-height:1.15; font-weight:600; } .kletter { gap:7px; border-top:1px solid #a47d4a; padding-top:8px; } .kletter > b { font-size:16.5px; line-height:1.22; }
.kgone { display:flex; gap:26px; align-items:flex-start; font-size:17px; }
.kbar { display:flex; align-items:center; gap:10px; flex:none; } .kbar h2 { color:var(--gold); font-size:24px; }
.tcols { flex:1; min-height:0; display:grid; grid-template-columns:216px minmax(0,1fr) 330px; gap:12px; } .tlist { overflow:auto; scrollbar-width:thin; gap:2px; padding-right:4px; } .tlist .lab { color:var(--gold); font-weight:700; margin-top:5px; } .tlist .lab:first-child { margin-top:0; } .tlist .k { justify-content:flex-start; min-height:30px; padding:1px 8px 2px; gap:6px; font-size:14.5px; text-align:left; } .tlist .tn { margin-left:auto; font-size:14px; }
.tmid { gap:10px; overflow:auto; scrollbar-width:thin; } .tmid::before,.tright::before { filter:none; } .tright { gap:7px; padding:14px 18px; overflow:auto; scrollbar-width:thin; }
.tfield { gap:4px; } .tfield > .lab { font-weight:700; } .tmid .row.wrap { gap:6px; } .tmid input[type=range] { width:100%; height:26px; } .tmid input[type=range]::-webkit-slider-runnable-track { height:13px; border-radius:7px; background:var(--zone,#c6ab7c); }
.tends { display:flex; justify-content:space-between; font-size:14px; color:var(--ink2); } .tpick { display:flex; flex-direction:column; align-items:center; gap:2px; padding:4px 6px; } .tpick b { font-size:14px; }
.tn1 { font-size:15px; } .tverdict { font-size:21px; font-weight:700; line-height:1.15; } .tright { align-items:center; text-align:center; } .tright .kbubble { margin-top:6px; } .tright .kbubble::before { left:calc(50% - 8px); top:-9px; transform:rotate(135deg); } .tright .k.big { align-self:stretch; } .tright .wrap { justify-content:center; } .tsmall { display:flex; flex-wrap:wrap; gap:8px 26px; } .twhy { margin-top:auto; gap:4px; border-top:1px solid #a47d4a; padding-top:7px; }
.scols { flex:1; min-height:0; display:grid; grid-template-columns:350px minmax(0,1fr); gap:12px; } .scol { gap:8px; overflow:auto; scrollbar-width:thin; } .scol::before { filter:none; } .sagent { display:grid; grid-template-columns:58px 1fr; gap:10px; align-items:center; text-align:left; white-space:normal; padding:6px 9px; justify-content:stretch; } .sagent .col { gap:1px; } .sagent small { font-size:14px; font-weight:400; line-height:1.18; }
.smis { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:7px; } .smis .k { flex-direction:column; align-items:flex-start; gap:1px; white-space:normal; text-align:left; padding:6px 11px 7px; } .smis small { font-size:14px; font-weight:400; line-height:1.18; } .smis b { font-size:16px; } .snet { height:9px; border:1px solid #6b4a26; background:#c6ab7c; position:relative; } .snet i { position:absolute; left:0; top:0; bottom:0; background:#5b4a86; } .sbars { display:grid; grid-template-columns:1fr 1fr; gap:18px; }
@media (max-height:800px) { .tlist .k.sm { min-height:27px; } .tlist .lab { margin-top:2px; line-height:1.15; } .tmid,.scol { padding-top:10px; padding-bottom:10px; gap:7px; } .tright { padding:10px 16px; gap:5px; } .smis .k { padding:3px 10px 4px; } .kcard { padding:9px 16px 9px; gap:5px; } .kings { gap:7px; } .kone { padding:3px 4px 4px; } .kone b { font-size:16px; } .kmid,.kright { gap:3px; } .kcard h2 { font-size:22px; } .kbubble { font-size:17px; margin:2px 0 3px; padding:5px 12px 6px; } .kline,.why1 { font-size:15px; line-height:1.15; } .kact { min-height:46px; } }
`;
let dressed = false;
function dress() {
  if (dressed) return;
  dressed = true;
  document.head.append(h('style', {}, CSS));
}
let chosen = ''; // the king who was open last

class KingsTab {
  constructor(ui, box, arg) {
    dress();
    this.ui = ui;
    this.k = ui.game.camp;
    this.c = this.k.c;
    this.said = {}; // what he has answered since the page was opened
    this.all = false;
    this.el = h('div.kings', { 'data-n': 'kings' });
    box.append(this.el);
    const [a = '', what = '', kind = ''] = String(arg || '').split(':'),
      L = [...this.c.lords.keys()];
    this.id = L.includes(a) ? a : (a === 'enemy' && enemy_of(this.c)) || this.first(L);
    this.view = (a === 'enemy' || what === 'enemy') && enemy_of(this.c) === this.id ? 'enemy' : a === 'spies' || what === 'spies' ? 'spies' : what === 'talk' && this.met(this.id) ? 'talk' : '';
    this.open(kind);
  }
  met(id) {
    return !!rel(this.c, 'you', id).met && king(this.c, id).alive;
  }
  // who needs you most: a letter, an offer to kneel, a war; then the one of last time
  first(L) {
    const { c } = this,
      M = L.filter((id) => this.met(id));
    return (
      M.find((id) => offer_of(c, id)) ||
      M.find((id) => letter_of(c, id)) ||
      (M.includes(chosen) && chosen) ||
      M.find((id) => foes_of(c, id).includes('you')) ||
      M[0] ||
      L[0] ||
      ''
    );
  }
  open(kind = '', x = '') {
    this.sub = null;
    if (this.view === 'talk') this.sub = new TermsCard(this, this.id, kind, x);
    if (this.view === 'enemy') this.sub = new EnemyPage(this, this.id);
    if (this.view === 'spies') this.sub = new SpyCard(this, this.met(this.id) ? this.id : '');
    this.draw(true);
    if (this.view === 'spies' || !this.id || !this.met(this.id)) return;
    const said = this.said[this.id]; // he is heard, at most once in 20 seconds (audio/voices.js)
    this.ui.game.sound.talk?.(this.id, {
      ...speaker(this.c, this.id),
      mood: said ? (said === 'no' ? 'cross' : 'warm') : mood_of(this.c, this.id),
      theme: !said,
    });
  }
  // go('talk', {id, kind, x}) go('spies', {id}) go('', {id})
  go(view, o = {}) {
    if (o.id) this.id = chosen = o.id;
    this.view = view;
    this.ui.game.sound.play('page', 0.35);
    this.open(o.kind, o.x);
  }
  back() {
    if (!this.view) return false;
    this.go('');
    return true;
  }
  // an order; what it says about it stands on this page and not in a note over it
  send(cmd) {
    const r = this.k.act(cmd, true);
    this.ui.noteEl?.remove();
    this.ui.noteEl = null;
    this.ui.game.sound.play(r.ok ? 'page' : 'no', 0.5);
    return r;
  }
  // the clock stands while a page is open: drawn again only when something is different
  key() {
    const { c } = this;
    return [c.t, c.news?.length, (c.asks || []).map((q) => q.id), [...c.lords.values()].map((l) => [l.alive, l.name, rel(c, 'you', l.id).met])].join(
      '|',
    );
  }
  draw(now) {
    const k = this.key();
    if (!now && k === this.was) return;
    this.was = k;
    if (this.sub) return (void fill(this.el, this.sub.el), this.sub.draw());
    fill(this.el, this.row(), enemy_line(this, this.id), this.id ? king_card(this, this.id) : h('div.pgnone', {}, 'There are no other kings.'));
  }
  row() {
    const { c } = this,
      size = row_size(),
      mates = allies(c, 'you');
    return h(
      'div.krow',
      {},
      ...[...c.lords.values()].map((l) => {
        const id = l.id,
          known = rel(c, 'you', id).met,
          n = Math.round(rel(c, id, 'you').feel),
          b = h('button.kone' + (id === this.id ? '.on' : '') + (known && l.alive ? '' : '.off'), {
            type: 'button',
            'data-n': 'king-pick-' + id,
            'aria-pressed': String(id === this.id),
          });
        b.tabIndex = -1;
        b.addEventListener('click', () => {
          b.blur();
          this.all = false;
          this.go('', { id });
        });
        const flag =
          !known || !l.alive ? '' : offer_of(c, id) ? 'crownlord' : foes_of(c, id).includes('you') ? 'swords' : letter_of(c, id) ? 'bell' : '';
        b.append(
          known
            ? face_el(c, id, size, { mood: l.alive ? mood_of(c, id) : 'cool', cls: l.alive ? '' : 'gone' })
            : h('span.kface.kdark', { style: `width:${size}px;height:${size}px` }, '?'),
          h('b', {}, known ? l.short : 'Not met yet'),
          h(
            'span',
            {},
            !known
              ? ''
              : !l.alive
                ? 'Has lost all'
                : flag === 'swords'
                  ? 'At war with you'
                  : flag === 'bell'
                    ? 'Wants an answer'
                    : flag
                      ? 'Gives up'
                      : `${mates.includes(l.id) ? 'Ally' : feel_word(n)} ${plus(n)}`,
          ),
          known && l.alive ? feel_bar(n) : h('span'),
          ...(flag ? [h('span.kflag' + (flag === 'crownlord' ? '.good' : ''), {}, ic(flag, 19))] : []),
        );
        return b;
      }),
    );
  }
  // the head of a talk and of the spies
  bar(title, ...more) {
    return h(
      'div.kbar',
      {},
      btn('Back', 'oak', { ic: 'left', icSize: 14, n: 'kings-back' }, () => this.back()),
      h('h2.grow', {}, title),
      ...more,
    );
  }
  close() {}
}
add_tab('world', {
  id: 'kings',
  name: 'Kings',
  order: 20,
  badge(c) {
    if (!c.full) return 0;
    watch_faces(c);
    return [...c.lords.keys()].filter((id) => letter_of(c, id) || offer_of(c, id)).length;
  },
  make: (ui, box, arg) => new KingsTab(ui, box, arg),
});
