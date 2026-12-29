// The steward's corner: the guided start, the one thing worth saying now, and a face to click when there is nothing.
// All words come from src/sim/steward.js and src/sim/start.js. The lead swaps the drawn face for a painted one with: painter.f = (person, size) => element
import { h, btn, fill } from './dom.js';
import { steward, voice, leave, hush, advise, memory, TALK } from '../sim/steward.js';
import { problems, covers } from '../sim/problems.js';
import { start_of, start_begin, start_stop, start_mark, start_skip, start_tick, start_view, start_end, PRAISE } from '../sim/start.js';
import { finds, raid_army } from '../sim/first.js';
import { showMe, Lights, lead } from './show.js';
import { page_for, mood_page, PAGES } from '../sim/guide.js';

// ---- a face drawn in lines, for as long as nobody paints one
const drawn = (p, s) =>
  h('span.ico', {
    html: `<svg width="${s}" height="${s}" viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="stb" cx=".38" cy=".3"><stop offset="0" stop-color="#8d9a78"/><stop offset="1" stop-color="#3c4634"/></radialGradient><linearGradient id="sts" x1="0" x2="1"><stop offset="0" stop-color="#eebf97"/><stop offset="1" stop-color="#c78a63"/></linearGradient><linearGradient id="stw" x1="0" x2="1"><stop offset="0" stop-color="#fbf4e2"/><stop offset="1" stop-color="#cdbf9f"/></linearGradient></defs><rect width="64" height="64" fill="url(#stb)"/><path d="M8 64c1-13 9-18 24-18s23 5 24 18z" fill="#6d2c26"/><path d="M25 48l7 9 7-9z" fill="#e8d9b4"/><path d="M14 36C12 16 21 7 32 7s20 9 18 29c-1 9-6 15-18 17-12-2-17-8-18-17z" fill="url(#stw)"/><path d="M20 30c0-9 4-15 12-15s12 6 12 15c0 10-5 18-12 18s-12-8-12-18z" fill="url(#sts)"/><path d="M20 27c2-8 6-11 12-11s10 3 12 11c-3-4-6-6-12-6s-9 2-12 6z" fill="#b9b1a4"/><path d="M23.500 29.500q3-2 6 0M34.500 29.500q3-2 6 0" stroke="#7b5236" stroke-width="1.300" fill="none" stroke-linecap="round"/><ellipse cx="26.700" cy="32.300" rx="1.500" ry="1.700" fill="#2e2118"/><ellipse cx="37.300" cy="32.300" rx="1.500" ry="1.700" fill="#2e2118"/><circle cx="27.200" cy="31.700" r=".5" fill="#fff"/><circle cx="37.800" cy="31.700" r=".5" fill="#fff"/><path d="M32 32c-.6 3-1.600 4.500-1.200 5.600.6.8 2 .7 2.700.2" stroke="#a5694a" stroke-width="1.200" fill="none" stroke-linecap="round"/><path d="M27.500 41.800q5 2.800 9-.6" stroke="#8c4434" stroke-width="1.500" fill="none" stroke-linecap="round"/><path d="M22.600 36.500q1.500 1 2.700.4M38.700 36.900q1.500.4 2.700-.4M25 41q.5-2 1.600-2.600M39 41q-.5-2-1.600-2.600" stroke="#b57954" stroke-width=".9" fill="none" stroke-linecap="round"/><path d="M14 36c2 10 8 15 18 17 10-2 16-7 18-17 1 10 0 15-5 19-8-3-18-3-26 0-5-4-6-9-5-19z" fill="url(#stw)" opacity=".96"/></svg>`,
  });
export const painter = { f: drawn };
export const face = (p, size) => {
  let e;
  try {
    e = painter.f(p, size) || drawn(p, size);
  } catch {
    e = drawn(p, size);
  }
  return h('span.stface', { style: `width:${size}px;height:${size}px` }, e);
};

const CSS = `
.stew { width:312px; flex:none; } .stew[hidden] { display:none; } .stew .sheet { padding:12px 16px 14px; gap:8px; font-size:16.5px; line-height:1.27; animation:in .3s; }
.stface { display:inline-block; flex:none; overflow:hidden; border-radius:50%; box-shadow:0 0 0 2.5px #7a531f,0 0 0 4px #e4bd6c,0 2px 6px rgba(20,8,0,.5); } .stface canvas,.stface svg,.stface img { display:block; width:100% !important; height:100% !important; } .stface .ico { width:100%; height:100%; }
.stew .who { gap:11px; align-items:center; } .stew .who h3 { font-size:19px; line-height:1.1; } .stew .who .it { font-size:14.500px; line-height:1.15; } .stew .bits { display:flex; gap:3px; margin-top:5px; } .stew .bits i { flex:1; height:5px; border-radius:2px; background:rgba(90,54,20,.28); } .stew .bits i.ok { background:#5f7d35; } .stew .bits i.no { background:rgba(90,54,20,.55); } .stew .bits i.at { background:#c08a2a; }
.stew .wys { font-size:15px; line-height:1.2; } .stew .wys .row { align-items:baseline; gap:8px; } .stew .praise { color:#33500c; font-style:italic; } .stew .wait { font-size:15px; color:#7a1a10; } .stew .danger h3 { color:var(--red); }
.stew .folded { all:unset; pointer-events:auto; box-sizing:border-box; display:block; margin-left:auto; width:56px; height:56px; border-radius:50%; cursor:pointer; position:relative; } .stew .folded:hover { filter:brightness(1.12); } .stew .folded.word::after { content:"!"; position:absolute; right:-5px; top:-4px; width:21px; height:21px; border-radius:50%; text-align:center; font:700 16px/21px Palatino,serif; color:#fff3d0; background:#a63324; box-shadow:0 0 0 2px #f0cd85; }
.stew .acts2 { display:flex; flex-wrap:wrap; gap:7px; align-items:center; margin-top:1px; } .stew .acts2 .key { position:static; margin-left:2px; font-size:14px; line-height:1; opacity:.75; }
.lit { animation:lit 1.25s ease-in-out infinite !important; z-index:3; } @keyframes lit { 0%,100% { box-shadow:0 0 0 2px #fff0b8,0 0 10px 3px rgba(255,205,90,.75); } 50% { box-shadow:0 0 0 4px #ffe49a,0 0 26px 11px rgba(255,205,90,.95); } }
.lightmark { animation:pulse2 1.25s ease-in-out infinite; } .lightmark i { position:absolute; inset:0; display:none; } .lightmark.far i { display:block; } .lightmark.far i::after { content:""; position:absolute; left:52px; top:8px; border:12px solid transparent; border-left:17px solid #ffe49a; filter:drop-shadow(0 1px 3px #000); } .lightmark.foe { border-color:#ffb096; background:radial-gradient(circle,rgba(220,60,30,.6),rgba(220,60,30,.12) 70%); box-shadow:0 0 0 3px rgba(110,20,10,.7),0 0 30px 14px rgba(255,90,50,.75); } @keyframes pulse2 { 50% { filter:brightness(1.35); } }
.glint { all:unset; pointer-events:auto; position:absolute; left:-19px; top:-19px; width:38px; height:38px; cursor:pointer; } .glint::before { content:""; position:absolute; inset:0; background:conic-gradient(from 0deg,transparent 0 6%,#fff6cf 6% 7%,transparent 7% 0); background:radial-gradient(closest-side,rgba(255,250,215,.95),rgba(255,222,120,.55) 26%,transparent 68%); animation:glint 2.6s ease-in-out infinite; } .glint::after { content:""; position:absolute; inset:0; background:linear-gradient(transparent 48.5%,#fffbe0 49.5% 50.5%,transparent 51.5%),linear-gradient(90deg,transparent 48.5%,#fffbe0 49.5% 50.5%,transparent 51.5%); -webkit-mask:radial-gradient(closest-side,#000 10%,transparent 92%); mask:radial-gradient(closest-side,#000 10%,transparent 92%); animation:glint 2.6s ease-in-out infinite; } @keyframes glint { 0%,100% { transform:scale(.45) rotate(0deg); opacity:.55; } 50% { transform:scale(1.05) rotate(20deg); opacity:1; } }
.ask2,.ask3 { all:unset; pointer-events:auto; box-sizing:border-box; flex:none; width:27px; height:27px; border-radius:50%; text-align:center; font:700 17px/25px Palatino,serif; cursor:pointer; color:#4f3115; border:1.500px solid #8d673a; background:linear-gradient(#f3e2bb,#dcc190); } .ask2:hover,.ask3:hover { background:#fff1cb; } .tray { position:absolute; } .tray > .ask2 { position:absolute; right:13px; top:12px; } .fg .ask2 { width:24px; height:24px; line-height:22px; font-size:15px; }
`;
let styled = false;
const style = () => {
  if (!styled) {
    styled = true;
    document.head.append(h('style', {}, CSS));
  }
};
// the small round question mark that opens a page of the Guide
export const ask2 = (ui, page) => {
  style();
  const b = h('button.ask2', { type: 'button', 'data-tip': 'Read about this', 'data-n': 'guide-here' }, '?');
  b.tabIndex = -1;
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    ui.openGuide(typeof page === 'function' ? page() : page);
  });
  return b;
};
const NOTE = {
  better: 'upgrades',
  foe: 'homeguard',
  food: 'g_food',
  close: 'g_food',
  meals: 'rations',
  fire: 'winter',
  pay: 'g_gold',
  mood: 'mood',
  homes: 'homes',
  idle: 'work',
  slow: 'work',
  fullwood: 'stores',
  fullstone: 'stores',
  men: 'soldiers',
  beds: 'b_barracks',
  rule: 'ruling',
  camp: 'robbers',
  army: 'march',
  wall: 'wall',
  gate: 'gate',
  tower: 'towers',
  tax: 'tax',
  take: 'villages',
  guard: 'buildvillage',
  keep: 'keep',
};
export const page_of_note = (n) =>
  PAGES.has(n.id)
    ? n.id
    : n.id === 'mood' && n.why?.[0]
      ? mood_page(n.why.find((w) => w.n < 0)?.text || '')
      : NOTE[Object.keys(NOTE).find((k) => n.id.startsWith(k))] || 'steward';
const NEXT = {
  look: 'look',
  find: 'look',
  wood: 'b_woodcutter',
  food: 'b_farm',
  homes: 'homes',
  speed: 'time',
  skip: 'time',
  go: 'time',
  mood: 'mood',
  wall: 'wall',
  gate: 'gate',
  men: 'soldiers',
  raid: 'homeguard',
};

export class StewardCard {
  constructor(hud) {
    style();
    this.u = hud;
    this.ui = hud.ui;
    this.k = hud.k;
    this.c = hud.c;
    this.el = h('div.stew');
    this.lights = new Lights(hud);
    painter.f = (p, size) => (p.person && this.ui.folk?.pics ? this.ui.folk.pics.pic(p.person, { size }) : drawn(p, size));
    this.key = '';
    this.fold = false;
    this.asked = null;
    this.note = null;
    this.praise = '';
    this.praiseT = 0;
    this.seen = 0;
    this.mark0 = null;
    this.glowT = 0;
    this.glints = new Map();
    this.list = [];
    this.listT = 0;
    this.bye = false;
    this.was = '';
  }
  get talk() {
    return this.ui.game.settings.talk || 'normal';
  }
  busy() {
    const u = this.u,
      c = this.c;
    return !!((this.k.warNow() && !this.first()) || u.cards.firstChild || this.ui.menu || this.k.photo || (c.over && !c.play_on));
  }
  // the one fight in which the steward talks: the raid of the guided start
  first() {
    const a = start_of(this.c) && raid_army(this.c);
    return !!a?.fight;
  }
  // ----- a light that a "Show me" leaves for a few seconds -----
  glow(n, at) {
    this.extra = { n, at };
    this.glowT = performance.now() + 9000;
  }
  // ----- the guided start -----
  begin() {
    start_begin(this.c);
    this.bye = false;
    this.fold = false;
    this.mark0 = null;
    this.key = '';
    this.ui.tipDrop();
    this.refresh();
  }
  stop() {
    start_stop(this.c);
    this.key = '';
    this.refresh();
  }
  offer() {
    const c = this.c,
      S = c.flags.start;
    return this.talk !== 'silent' && !S && (!!c.flags.first || c.t < 60) && c.t < 900;
  }
  marks() {
    const S = start_of(this.c);
    if (!S) return;
    const g = this.ui.game,
      v = g.stage.cam,
      m = (k) => {
        if (!S.marks[k]) start_mark(this.c, k);
      },
      at = this.mark0;
    if (!at || at.s !== S.at) this.mark0 = { s: S.at, x: v.focus.x, y: v.focus.y, d: v.dist };
    else {
      if (Math.hypot(v.focus.x - at.x, v.focus.y - at.y) > 2.5) m('move');
      if (Math.abs(v.dist - at.d) > 2.5) m('zoom');
    }
    if (g.speed >= 4 && !this.k.skip && !g.paused) m('speed');
    if (this.k.skip) {
      m('skipping');
      this.skipped = true;
    } else if (this.skipped) {
      this.skipped = false;
      m('skip');
    }
    if (S.marks.skip && !g.paused && !g.held) m('go');
    if (/^place:|^why:mood/.test(this.u.left || '')) m('place');
  }
  act(cmd, ok) {
    if (!ok) return;
    if (cmd.do === 'tax') start_mark(this.c, 'tax');
    if (cmd.do === 'find') start_mark(this.c, 'find');
    this.listT = 0;
  }
  // ----- which card -----
  now() {
    const c = this.c;
    if (this.asked) return { is: 'note', note: this.asked, asked: true };
    const v = start_view(c),
      g = this.ui.game;
    if (v) {
      if (g.paused && !g.held && (v.wait || v.id === 'raid')) {
        v.wait = 'The game is paused. Press the gold button, or Space, to go on.';
        v.still = 1;
      }
      return { is: 'step', v };
    }
    if (this.bye) return { is: 'bye' };
    if (this.offer()) return { is: 'offer' };
    const M = memory(c);
    if (!M.met && !c.flags.start && !c.flags.first && c.t >= 60 && this.talk !== 'silent') return { is: 'hello' };
    if (this.note) return { is: 'note', note: this.note };
    return null;
  }
  refresh() {
    const c = this.c,
      t = performance.now();
    if (this.u.stew !== this) return;
    this.marks();
    const S0 = start_of(c);
    if (S0) start_tick(c);
    const S = c.flags.start,
      d = S?.done?.length || 0;
    if (S && d > this.seen && this.seenOf === S.t0) {
      this.praise = PRAISE[S.done[d - 1]] || '';
      this.praiseT = t + 14000;
      this.ui.game.sound.play('news', 0.5, 1.25);
      if (this.fold) this.fold = false;
      if (this.u.tab && S.on) this.u.choose('');
    }
    if (S) {
      this.seen = d;
      this.seenOf = S.t0;
    }
    if (S?.over && !S.bye) {
      S.bye = 1;
      if (S.done.length) this.bye = true;
    }
    if (t > this.praiseT) this.praise = '';
    const busy = this.busy();
    if (t > this.listT && !busy && !S0) {
      this.listT = t + 1500;
      if (this.talk === 'silent') {
        this.list = [];
        this.note = null;
      } else {
        this.list = advise(c);
        const P = problems(c),
          n = voice(
            c,
            this.talk,
            false,
            this.list.filter((x) => x.level === 'danger' || !covers(P, x.id)),
          ); // what the list at the top says already is not said twice
        if (n && n.id !== this.note?.id) {
          this.fold = false;
          this.ui.game.sound.play(n.level === 'danger' ? 'alarm' : 'page', n.level === 'danger' ? 0.3 : 0.35);
        }
        this.note = n;
      }
    }
    if (this.asked && t > this.askT && !busy) {
      this.askT = t + 1500;
      const n = advise(c).find((x) => x.id === this.asked.id);
      if (n) this.asked = n;
      else if (this.asked.id !== 'calm') this.asked = null;
    }
    const q = busy ? null : this.now(),
      small = busy || this.fold || !q,
      key = small
        ? `face${busy}${!!q}`
        : JSON.stringify([q.is, q.v, q.note && [q.note.id, q.note.say, q.note.why, q.note.fix], q.asked, this.praise]);
    this.el.hidden = !!this.k.photo;
    if (key !== this.key) {
      this.key = key;
      this.cur = small ? null : q;
      small ? this.face(busy, !!q) : this.draw(q);
      this.u.trim();
    }
    this.u.goal.classList.toggle('hush', !!S0 && !busy);
    if (S0 && !this.k.warNow()) this.u.goal.hidden = true;
    const war = this.k.warNow(),
      w = t < this.glowT ? this.extra : !war && S0 && q?.is === 'step' ? this.light(q.v) : null;
    this.lights.set(w);
    this.glint();
  }
  light(v) {
    const g = this.ui.game;
    if (v.still) return { n: ['pause'] };
    if (v.wait) return g.paused ? { n: ['pause'] } : g.speed < 4 ? { n: ['speed-4'] } : null;
    if (v.light?.tool === 'walls') {
      const o = this.u.opt;
      if (!this.woody) {
        this.woody = true;
        o.walls = { mat: 'wood', h: 'normal', top: 'plain' };
        if (this.u.tab === 'walls') {
          this.u.fillTray();
          this.ui.hands.set(this.u.tool());
        }
      }
    }
    return lead(this.u, v.light);
  }
  frame(now) {
    this.lights.frame(now);
    for (const [id, e] of this.glints) {
      const s = this.ui.game.stage.screen_of(e.p, 0.35),
        on =
          s &&
          !s.behind &&
          s.x > 20 &&
          s.y > 20 &&
          s.x < innerWidth - 20 &&
          s.y < innerHeight - 20 &&
          this.ui.game.stage.cam.dist < 95 &&
          !this.ui.hands.tool;
      e.el.style.display = on ? '' : 'none';
      if (on) e.el.style.transform = `translate(${s.x | 0}px,${s.y | 0}px)`;
    }
  }
  glint() {
    const L = this.k.warNow() || (this.talk === 'silent' && !start_of(this.c)) ? [] : finds(this.c),
      G = this.glints;
    for (const x of L)
      if (!G.has(x.id)) {
        const el = h('button.glint', { type: 'button', 'data-n': 'find-' + x.id, 'data-tip': 'Something glints here' });
        el.tabIndex = -1;
        el.addEventListener('click', () => {
          if (this.k.act({ do: 'find', id: x.id }).ok) {
            this.ui.game.sound.play('coin', 0.6);
            this.refresh();
          }
        });
        G.set(x.id, { el, p: x.p });
        this.u.el.prepend(el);
      }
    for (const [id, e] of G)
      if (!L.some((x) => x.id === id)) {
        e.el.remove();
        G.delete(id);
      }
  }
  // ----- drawing -----
  face(busy, word) {
    const p = steward(this.c),
      b = h(
        'button.folded' + (word && !busy ? '.word' : ''),
        { type: 'button', 'data-n': 'steward', 'data-tip': busy ? `${p.name}, your steward` : `${p.name}, your steward. Click for advice. (C)` },
        face(p, 56),
      );
    b.tabIndex = -1;
    b.addEventListener('click', () => this.open());
    fill(this.el, b);
  }
  open() {
    if (this.busy()) return;
    this.fold = false;
    if (!this.now()) {
      this.asked = advise(this.c)[0] || {
        id: 'calm',
        level: 'next',
        say: 'Nothing worries me just now. Enjoy it, it never lasts.',
        why: [],
        fix: '',
        show: null,
      };
      this.askT = 0;
    }
    this.key = '';
    this.ui.game.sound.play('page', 0.4);
    this.refresh();
  }
  shut() {
    if (this.asked) {
      this.asked = null;
    } else if (this.bye) this.bye = false;
    else if (this.note && !start_of(this.c)) {
      hush(this.c);
      this.note = null;
      this.listT = 0;
    } else this.fold = true;
    this.key = '';
    this.refresh();
  }
  head(sub, x = true, ask = null) {
    const p = steward(this.c);
    return h(
      'div.row.who',
      {},
      face(p, 50),
      h('div.grow', {}, h('h3', {}, p.name), h('div.it', {}, sub)),
      ask ? ask2(this.ui, ask) : null,
      x ? btn('', 'parch', { ic: 'cross', icSize: 12, cls: 'sq.sm', tip: 'Fold away (K)', n: 'stew-fold' }, () => this.shut()) : null,
    );
  }
  yes(t, f, o = {}) {
    this.main = f;
    return btn(t, 'brass', { n: 'stew-yes', key: 'Return', ...o }, f);
  }
  no(t, f, o = {}) {
    this.second = f;
    return btn(t, 'parch', { cls: 'sm', n: 'stew-no', key: 'N', ...o }, f);
  }
  draw(q) {
    this.main = this.second = null;
    const ui = this.ui,
      c = this.c,
      card = (...k) => fill(this.el, h('div.sheet.col' + (q.note?.level === 'danger' ? '.danger' : ''), {}, ...k)),
      acts = (...k) => h('div.acts2', {}, ...k);
    if (q.is === 'offer')
      return card(
        this.head('Your steward', false),
        h(
          'div',
          {},
          'I kept this house for your father, and now for you. Shall I show you around? It takes about fifteen minutes, and you can send me away at any time.',
        ),
        acts(
          this.yes('Show me around', () => this.begin()),
          this.no('I know my way', () => this.stop()),
        ),
      );
    if (q.is === 'hello')
      return card(
        this.head('Your steward'),
        h(
          'div',
          {},
          'I am the new steward. I count things. When something matters I will stand here and say so, once. How much I talk is up to you, in Settings. Everything else is in the Guide.',
        ),
        acts(
          this.yes('Good', () => {
            memory(c).met = 1;
            this.key = '';
            this.refresh();
          }),
          btn('The Guide', 'parch', { cls: 'sm', n: 'stew-guide' }, () => {
            memory(c).met = 1;
            ui.openGuide();
          }),
        ),
      );
    if (q.is === 'bye')
      return card(
        this.head('The end of the start'),
        this.praise ? h('div.praise', {}, this.praise) : null,
        h('div', {}, start_end(c)),
        acts(
          this.yes('Good', () => {
            this.bye = false;
            this.key = '';
            this.refresh();
          }),
          btn('The Guide', 'parch', { cls: 'sm', n: 'stew-guide' }, () => {
            this.bye = false;
            ui.openGuide();
          }),
        ),
      );
    if (q.is === 'step') {
      const v = q.v,
        S = c.flags.start,
        L = v.light,
        can = L && (L.build || L.tool || L.raise || L.at);
      return card(
        this.head(`${v.name}. ${v.n} of ${v.of}`, true, NEXT[v.id] || 'first'),
        h('div.bits', {}, ...v.ids.map((id, i) => h('i' + (i === v.n - 1 ? '.at' : S.skipped.includes(id) ? '.no' : i < v.n - 1 ? '.ok' : '')))),
        this.praise ? h('div.praise', {}, this.praise) : null,
        h('div', {}, v.say),
        v.wait ? h('div.wait', {}, v.wait) : null,
        acts(
          v.ok
            ? this.yes(v.ok, () => {
                start_mark(c, v.okay);
                this.key = '';
                this.refresh();
              })
            : can && !v.wait
              ? this.yes('Show me', () => this.go(L))
              : null,
          this.first()
            ? null
            : this.no('Skip this', () => {
                start_skip(c);
                this.key = '';
                this.mark0 = null;
                this.refresh();
              }),
        ),
      );
    }
    const n = q.note,
      f = (x, t) => {
        x = +x;
        return `${x > 0 && (n.id === 'mood' || /a day|change|mood|in charge/i.test(t)) ? '+' : ''}${Math.round(x * 10) / 10}`;
      };
    return card(
      this.head(
        { danger: 'Danger', problem: 'A worry', chance: 'A thought', next: 'When you have a moment' }[n.level] || 'Your steward',
        true,
        page_of_note(n),
      ),
      h('div', {}, n.say),
      n.why?.length
        ? h(
            'div.wys',
            {},
            ...n.why
              .slice(0, 3)
              .map((w) =>
                h(
                  'div.row',
                  {},
                  h('span.grow', {}, w.text),
                  w.n !== undefined ? h('b' + (w.n < 0 ? '.down' : ''), {}, typeof w.n === 'number' ? f(w.n, w.text) : w.n) : null,
                ),
              ),
          )
        : null,
      n.fix ? h('div', {}, h('b', {}, n.fix)) : null,
      n.wait
        ? h(
            'div.wait',
            {},
            'Not enough yet: ' +
              Object.entries(n.wait)
                .map(([k, x]) => `${Math.ceil(x)} more ${k}`)
                .join(', ') +
              '.',
          )
        : null,
      acts(
        n.show
          ? this.yes('Show me', () => {
              showMe(this.u, n.show, n.place);
              if (!q.asked) {
                hush(c);
                this.note = null;
              }
              this.asked = null;
              this.listT = 0;
              this.key = '';
              this.refresh();
            })
          : null,
        n.id === 'calm'
          ? this.no('Thank you', () => this.shut())
          : this.no(
              'Leave it',
              () => {
                leave(c, n);
                this.asked = null;
                this.note = null;
                this.listT = 0;
                this.key = '';
                this.refresh();
              },
              {
                tip:
                  n.level === 'danger'
                    ? 'I will ask again tomorrow, or when it gets worse.'
                    : 'I will not speak of it again unless it gets clearly worse, or a year goes by.',
              },
            ),
      ),
    );
  }
  go(L) {
    const u = this.u;
    if (L.build) return u.offer(L.build);
    if (L.tool) return showMe(u, { tool: L.tool, to: L.to || L.at, from: L.at });
    showMe(u, L.raise ? { raise: L.raise } : { at: L.at, d: 46 });
  }
  // Return, N and C
  hit(k) {
    if (k === 'c') {
      this.cur ? this.shut() : this.open();
      return true;
    }
    if (!this.cur) return false;
    const f = k === 'enter' ? this.main : this.second;
    if (!f) return false;
    f();
    return true;
  }
}
export { TALK, page_for };
