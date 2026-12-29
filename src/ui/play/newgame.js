// Who will you be? The first page of the full game: eight kingdoms over a painting of the chosen land, everything already chosen, one click to begin.
// openNewGame(ui, slot). Data from KINGDOMS; the first ruler from session.js; the paintings from newgame_art.js.
import { h, btn, fill } from '../dom.js';
import { crest } from '../icons.js';
import { king_pic, painted } from '../faces.js';
import { KINGDOMS, KINGDOM_IDS, leader_of } from '../../sim/power/kingdoms.js';
import { FOODS } from '../../sim/goods_table.js';
import { earth_steps } from '../../sim/land.js';
import { LEVELS, LEVEL_IDS, back_words } from '../../sim/difficulty.js';
import { TRAITS } from '../../sim/people.js';
import { NATURE, first_ruler } from '../../app/session.js';
import { RulerForm } from '../founder.js';
import { RealmArt } from './newgame_art.js';

const CSS = `
.veil .board.newgame { position:absolute; inset:0; padding:0; border:0; border-radius:0; box-shadow:none; background:#1a120c; display:block; overflow:hidden; } .board.newgame::before { content:none; }
.ngart { position:absolute; inset:0; overflow:hidden; background:linear-gradient(#33506b,#c9a877 62%,#3a2a1a); } .ngart canvas { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:35% 50%; animation:ngin .55s both, ngdrift 40s ease-in-out infinite alternate; }
@keyframes ngin { from { opacity:0; } } @keyframes ngdrift { from { transform:scale(1.001); } to { transform:scale(1.05) translate(-.6%,-.5%); } } @media (prefers-reduced-motion:reduce) { .ngart canvas { animation:ngin .55s both; } }
.ngtop { position:absolute; left:0; right:0; top:0; padding:14px 24px 40px; display:flex; flex-direction:column; align-items:center; gap:10px; background:linear-gradient(rgba(14,7,3,.8),rgba(14,7,3,.5) 62%,transparent); } .ngtop h1 { font-size:36px; text-shadow:0 2px 0 #4a2d10,0 3px 16px #000; } .ngback { position:absolute !important; left:22px; top:16px; }
.ngfaces { display:flex; gap:clamp(8px,1.1vw,18px); align-items:flex-start; } .ngfaces button { width:clamp(100px,8.4vw,124px); display:flex; flex-direction:column; align-items:center; gap:6px; padding:0; border:0; background:none; color:var(--cream); font:700 15px/1.12 Palatino,serif; cursor:pointer; outline:none; text-shadow:0 1px 3px #000,0 0 8px #000; text-wrap:balance; }
.ngfaces .fpic { transition:transform .18s, filter .18s; filter:brightness(.8) saturate(.85); box-shadow:0 3px 9px rgba(0,0,0,.6); } .ngfaces button:hover .fpic { filter:none; transform:translateY(-2px); } .ngfaces button.on .fpic { filter:none; transform:scale(1.09); box-shadow:0 0 0 3px #ffdf94,0 0 22px 5px rgba(255,205,110,.75); } .ngfaces button.on { color:var(--gold); } .ngfaces button.on b { margin-top:4px; }
.ngname { position:absolute; left:34px; bottom:112px; text-shadow:0 2px 3px rgba(0,0,0,.9),0 0 22px rgba(0,0,0,.8); animation:in .5s; } .ngname::before { content:''; position:absolute; z-index:-1; left:-140px; right:-150px; top:-50px; bottom:-130px; background:radial-gradient(closest-side,rgba(14,8,4,.6),rgba(14,8,4,.32) 55%,transparent); } .ngname h2 { font-size:clamp(56px,5.6vw,84px); line-height:1; color:#f8e3ae; } .ngname div { font-size:21px; font-style:italic; margin:2px 0 0 4px; }
.sheet.ngcard { position:absolute; right:26px; top:200px; bottom:120px; width:426px; padding:12px 24px 10px; display:flex; flex-direction:column; justify-content:center; gap:6px; font-size:16px; line-height:1.25; animation:in .3s; } .ngcard.edit { padding-top:12px; gap:8px; } .ngcard .nghead { display:flex; gap:14px; align-items:center; } .ngcard h2 { font-size:29px; } .ngcard .motto { font-style:italic; color:var(--ink2); font-size:16px; text-wrap:pretty; }
.nggift { display:grid; grid-template-columns:22px 1fr; gap:2px 9px; align-items:center; } .nggift i { width:21px; height:21px; border-radius:50%; display:grid; place-items:center; font:700 18px/1 Palatino,serif; color:#fff7dd; background:#4f6d1e; padding-bottom:2px; } .nggift i.no { background:#9a3020; } .nggift .best { font-weight:700; }
.ngrows { display:grid; grid-template-columns:auto 1fr; gap:4px 14px; border-top:1px solid rgba(90,55,20,.42); padding-top:6px; } .ngrows > span { color:var(--ink2); white-space:nowrap; } .ngrows > div { text-wrap:pretty; } .ease { display:inline-flex; gap:4px; margin-left:7px; } .ease u { width:9px; height:9px; border-radius:50%; border:1.5px solid #7c3c14; } .ease u.on { background:#a8461c; }
.board.ngbar { position:absolute; left:16px; right:16px; bottom:14px; display:flex; align-items:center; justify-content:space-between; gap:16px; padding:9px 18px 10px 12px; } .ngyou { flex:0 0 336px; display:flex; align-items:center; gap:12px; } .ngyou b { display:block; font-size:19px; color:var(--gold); white-space:nowrap; } .ngyou small { display:block; font-size:14.5px; color:var(--cream2); white-space:nowrap; } .nghard > span { font-size:14.5px; color:var(--cream2); display:block; margin:0 0 3px 2px; } .nghard .row { gap:5px; }
[data-n="ng-back"] { font-size:14px; } .ngtick { display:flex; align-items:center; gap:10px; padding:4px 6px; border:0; background:none; color:var(--cream); font:16px/1.18 Palatino,serif; text-align:left; cursor:pointer; outline:none; } .ngtick:hover { filter:brightness(1.15); } .ngtick small { display:block; font-size:14px; color:var(--cream2); } .ngtick i { flex:none; width:24px; height:24px; border:2px solid #d9ab57; border-radius:4px; background:#1d0f06; display:grid; place-items:center; color:#ffe09a; } .ngbar .begin { min-width:150px; min-height:54px; font-size:23px; }
.rform { display:grid; grid-template-columns:auto 1fr; gap:9px 12px; align-items:center; } .rform > span { color:var(--ink2); } .rform input.name { width:146px; } .rform .six { display:grid; grid-template-columns:repeat(6,1fr); gap:6px; } .rform .six button { padding:0; border:0; background:none; cursor:pointer; outline:none; } .rform .six .fpic { box-shadow:0 1px 4px rgba(0,0,0,.5); } .rform .six .on .fpic { box-shadow:0 0 0 3px #a8321c; } .rform .six button:hover .fpic { filter:brightness(1.12); }
.ngcover { position:absolute; inset:0; z-index:8; overflow:hidden; transition:opacity .9s; } .ngcover.off { opacity:0; pointer-events:none !important; } .ngcover ~ .veil.waiting { display:none; } .ngcover .ngwait { position:absolute; left:0; right:0; bottom:0; padding:90px 0 52px; display:flex; flex-direction:column; align-items:center; gap:8px; text-align:center; background:linear-gradient(transparent,rgba(12,6,2,.88) 62%); animation:in .3s; } .ngwait h1 { font-size:52px; color:#f8e3ae; } .ngwait div.it { font-size:20px; } .ngthin { width:340px; height:5px; margin-top:12px; border-radius:3px; background:rgba(255,230,170,.2); overflow:hidden; } .ngthin i { display:block; width:40%; height:100%; border-radius:3px; background:linear-gradient(90deg,transparent,#ffd98a,transparent); will-change:transform; animation:ngrun 1.5s linear infinite; } @keyframes ngrun { from { transform:translateX(-100%); } to { transform:translateX(250%); } }
@media (min-height:840px) { .sheet.ngcard { top:236px; bottom:126px; height:fit-content; min-height:440px; padding:28px 26px; margin:auto 0; font-size:17px; gap:12px; width:446px; } .ngcard .motto { font-size:17.5px; } .nggift { gap:5px 9px; } .ngrows { gap:6px 14px; padding-top:9px; } .ngtop h1 { font-size:42px; } .ngname { bottom:120px; } }
`;
let on = false;
const dress = () => {
  if (on) return;
  on = true;
  const s = document.createElement('style');
  s.textContent = CSS;
  document.head.append(s);
};
const TICK =
  '<svg width="17" height="17" viewBox="0 0 17 17"><path d="M2.5 9L6.8 13.4L14.5 3.6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const EASE = ['', 'Easy', 'Normal', 'Hard'];
// from easy to hard, as they stand on the page
export const ORDER = [...KINGDOM_IDS].sort((a, b) => KINGDOMS[a].ease - KINGDOMS[b].ease);
const low = (s) => s.charAt(0).toLowerCase() + s.slice(1);
// "Brave and hot-tempered"
export const nature_of = (id) => `${TRAITS[NATURE[id][0]].name} and ${low(TRAITS[NATURE[id][1]].name)}`;
// is this somebody who has played the full game for half an hour?
export const played_before = (places) => (places || []).some((p) => p.full && p.played > 1800);

// The big land is the same for everybody and takes some seconds to make: it is made in slices, from the title on, a few ms in each picture.
const land = { it: null, done: false, part: 0 };
function slice(ms) {
  land.it ??= earth_steps();
  for (const t = performance.now(); !land.done && performance.now() - t < ms;) {
    const r = land.it.next();
    land.done = !!r.done;
    if (!r.done) land.part = r.value;
  }
  return land.done;
}
let warming = false;
export function warm_land(game) {
  if (warming || land.done) return;
  warming = true;
  const go = () => {
    if (game.state !== 'title') {
      // a game was opened, and it has made the land for itself if it needs it
      if (!land.done) land.it = null;
      warming = false;
    } else if (slice(5)) warming = false;
    else requestAnimationFrame(go);
  };
  setTimeout(go, 400);
}
const picture = () =>
  new Promise((f) => {
    setTimeout(f, 400); // a hidden window draws nothing
    requestAnimationFrame(f);
  });

export class NewGame {
  constructor(ui, box, slot) {
    dress();
    this.ui = ui;
    this.box = box;
    this.slot = slot;
    this.art = new RealmArt();
    this.wait = []; // portraits not painted yet
    this.level = 'normal';
    this.short = played_before(ui.game.places);
    this.mine = {}; // kingdom -> the ruler you made there
    this.edit = false;
    box.classList.add('newgame');
    box.classList.remove('nails', 'col');
    box.removeAttribute('style');
    this.view = h('div.ngart');
    this.faces = h('div.ngfaces', { role: 'group', 'aria-label': 'Kingdoms' });
    this.name = h('div.ngname');
    this.card = h('div.sheet.ngcard');
    this.bar = h('div.board.ngbar');
    fill(
      box,
      this.view,
      h(
        'div.ngtop',
        {},
        btn('Back', 'oak', { cls: 'ngback', n: 'ng-back' }, () => this.back() || ui.closeMenu()),
        h('h1', {}, 'Who will you be?'),
        this.faces,
      ),
      this.name,
      this.card,
      this.bar,
    );
    const size = innerWidth < 1400 ? 84 : 98;
    this.but = {};
    for (const id of ORDER) {
      const b = h(
        'button',
        { type: 'button', 'data-n': 'king-' + id, 'aria-label': KINGDOMS[id].people },
        this.pic(id, first_ruler(id), size),
        h('b', {}, KINGDOMS[id].people),
      );
      b.tabIndex = -1;
      b.addEventListener('click', () => {
        b.blur();
        ui.game.sound.play('click', 0.45);
        this.choose(id);
      });
      this.but[id] = b;
      this.faces.append(b);
    }
    this.keys = (e) => this.key(e);
    addEventListener('keydown', this.keys, true);
    this.choose(ORDER[0]);
  }
  // a portrait that comes when the painter is done; w: a ruler { face, sex, age, job }
  pic(id, w, size) {
    const e = h('span.fpic.wait', { style: `width:${size}px;height:${size}px` });
    this.wait.push({
      e,
      size,
      look: KINGDOMS[id].look,
      p: { id: 'new:' + id, name: w.name, sex: w.sex, age: w.age, face: w.face, job: w.job, mood: 'warm' },
    });
    return e;
  }
  you() {
    return (this.mine[this.id] ??= { ...first_ruler(this.id), changed: false });
  }
  choose(id) {
    if (id === this.id || this.busy) return;
    this.id = id;
    for (const k in this.but) {
      this.but[k].classList.toggle('on', k === id);
      this.but[k].setAttribute('aria-pressed', String(k === id));
    }
    this.draw();
    // the painting: this one now, its neighbours in the row after it
    this.art.get(id).then((c) => {
      if (this.id !== id || !this.view.isConnected || this.view.lastChild === c) return;
      this.view.append(c);
      setTimeout(() => {
        while (this.view.firstChild && this.view.lastChild === c && this.view.firstChild !== c) this.view.firstChild.remove();
      }, 700);
      const i = ORDER.indexOf(id);
      for (const d of [1, -1]) if (ORDER[i + d]) this.art.get(ORDER[i + d]);
    });
  }
  draw() {
    const K = KINGDOMS[this.id];
    this.name.replaceWith((this.name = h('div.ngname', {}, h('h2', {}, K.name), h('div', {}, `${K.capital}, in ${K.land}`))));
    this.drawCard();
    this.drawBar();
  }
  drawCard() {
    const id = this.id,
      K = KINGDOMS[id];
    this.card.replaceWith((this.card = h('div.sheet.ngcard' + (this.edit ? '.edit' : ''))));
    if (this.edit) {
      new RulerForm(this, this.card, id, this.you());
      return;
    }
    const N = KINGDOMS[K.near[0]],
      n = leader_of(N.id, 1);
    fill(
      this.card,
      h('div.nghead', {}, h('span.ico', { html: crest(K.look, 50) }), h('h2', {}, K.people)),
      h('div.motto', {}, K.motto),
      h('div.nggift', {}, ...K.good.flatMap((t) => [h('i', {}, '+'), h('span', {}, t)]), ...K.bad.flatMap((t) => [h('i.no', {}, '\u2212'), h('span', {}, t)])),
      h(
        'div.ngrows',
        {},
        h('span', {}, 'For you if you like'),
        h('div', {}, h('b', {}, low(K.like))),
        h('span', {}, 'Their own soldiers'),
        h('div', {}, h('b', {}, K.unit.name), '. ' + K.unit.line),
        h('span', {}, 'Food at home'),
        h('div', {}, K.foods.map((f, i) => (i ? low(FOODS[f].name) : FOODS[f].name)).join(' and ')),
        h('span', {}, 'Beginning'),
        h('div', {}, EASE[K.ease], h('span.ease', {}, ...[1, 2, 3].map((i) => h(i <= K.ease ? 'u.on' : 'u')))),
        h('span', {}, 'Next door'),
        h('div', {}, h('b', {}, `${n.name} of ${N.name}`), `. ${N.nature}`),
      ),
    );
  }
  drawBar() {
    const y = this.you(),
      g = this.ui.game;
    this.bar.classList.add('nails');
    this.head = h('b', {}, `${y.name} of ${y.house}`);
    fill(
      this.bar,
      h(
        'div.ngyou',
        {},
        this.pic(this.id, y, 58),
        h('div', {}, h('small', {}, 'You are'), this.head, h('small', {}, nature_of(this.id))),
        btn(this.edit ? 'Done' : 'Change', this.edit ? 'brass' : 'oak', { n: 'ng-change' }, () => this.turn(!this.edit)),
      ),
      h(
        'div.nghard',
        {},
        h('span', {}, 'How hard'),
        h(
          'div.row',
          {},
          ...LEVEL_IDS.map((l) =>
            btn(LEVELS[l].name, 'oak', { cls: 'sm', picked: this.level === l, n: 'level-' + l, tip: `${LEVELS[l].line} ${LEVELS[l].way} ${back_words(l)}` }, () => {
              this.level = l;
              this.drawBar();
            }),
          ),
        ),
        h('small', { 'data-n': 'ng-back' }, back_words(this.level)),
      ),
      h(
        'button.ngtick',
        {
          type: 'button',
          'data-n': 'ng-played',
          'aria-pressed': String(this.short),
          onclick: () => {
            this.short = !this.short;
            g.sound.play('click', 0.45);
            this.drawBar();
          },
        },
        h('i', {}, this.short ? h('span.ico', { html: TICK }) : ''),
        h('span', {}, 'I have played Ebbwall', h('small', {}, 'Short beginning, no lessons')),
      ),
      btn('Begin', 'brass', { cls: 'big.begin', n: 'ng-begin' }, () => this.begin()),
    );
  }
  turn(edit) {
    this.edit = edit;
    this.drawCard();
    this.drawBar();
  }
  // a letter typed into the name
  named() {
    const y = this.you();
    this.head.textContent = `${y.name || '\u2026'} of ${y.house || '\u2026'}`;
  }
  key(e) {
    if (e.target.tagName === 'INPUT' || this.busy || !this.box.isConnected || e.metaKey || e.ctrlKey) return;
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) this.choose(ORDER[(ORDER.indexOf(this.id) + d + ORDER.length) % ORDER.length]);
    else if (e.key === 'Enter' && !e.repeat) this.begin();
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  back() {
    if (!this.edit) return false;
    this.turn(false);
    return true;
  }
  frame() {
    const L = this.wait.filter((j) => j.e.isConnected),
      t = performance.now();
    this.wait = [];
    for (const j of L) {
      if (performance.now() - t > 4 || !painted(j.p, { size: j.size, px: 2 })) {
        this.wait.push(j);
        continue;
      }
      j.e.replaceChildren(king_pic(j.p, j.look, { size: j.size, px: 2 }));
      j.e.classList.remove('wait');
    }
  }
  close() {
    removeEventListener('keydown', this.keys, true);
    this.art.close();
  }
  // The painting stays up while the land is made, and fades when the land is really there.
  async begin() {
    if (this.busy) return;
    const y = this.you(),
      g = this.ui.game,
      ui = this.ui,
      bad = [y.name, y.house].some((t) => !/^[A-Za-z][A-Za-z' -]{1,13}$/.test(t.trim()));
    if (bad) {
      if (!this.edit) this.turn(true);
      ui.say('A name has 2 to 14 letters.', true);
      return;
    }
    this.busy = true;
    const K = KINGDOMS[this.id],
      cover = h(
        'div.ngcover',
        {},
        this.view,
        h(
          'div.ngwait',
          {},
          h('h1', {}, `${y.name.trim()} of ${y.house.trim()}`),
          h('div.it', {}, `${K.land.charAt(0).toUpperCase() + K.land.slice(1)} ${/s$/.test(K.land) ? 'wake' : 'wakes'} up`),
          h('div.ngthin', {}, h('i')),
        ),
      ),
      opts = { full: true, kingdom: this.id, level: this.level, name: y.name.trim(), house: y.house.trim(), sex: y.sex, short: this.short };
    if (y.changed) Object.assign(opts, { face: y.face, look: { c1: y.look.c1, c2: y.look.c2 } });
    ui.root.append(cover);
    g.sound.play('page', 0.6);
    try {
      await picture();
      await picture();
      while (!slice(12)) await picture();
      await g.newGame(this.slot, 'campaign', opts);
    } catch (x) {
      console.error(x);
      await g.title();
      ui.say('Could not make the new land; try again. Your saved games are safe.', true);
    }
    cover.classList.add('off');
    setTimeout(() => cover.remove(), 950);
  }
}
export function openNewGame(ui, slot) {
  ui.sheet('', (box) => (ui.paged = new NewGame(ui, box, slot)), true);
  ui.final = false; // Esc leads back
}
