// Quick jumps, beside the tools at the bottom left: home, your places, your armies, fights, the last alarm, and back to where you were.
import { n_many } from '../sim/leaf.js';
import { ME, total } from '../app/campaign_game.js';
import { h, btn, fill } from './dom.js';
import { trouble } from '../sim/explain.js';
import { doing } from './war.js';
import { next_trouble } from '../sim/empire.js';
import { cap } from './opt.js';
import { threats } from '../sim/mapfacts.js';
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  PIC = { home: 'home', castle: 'keep', village: 'house', ruin: 'keep', site: 'flag' };
const CSS = `
.jumps { position:absolute; left:16px; bottom:16px; display:grid; grid-template-columns:repeat(3,48px); gap:5px; padding:6px; } .jumps .k { min-height:36px; padding:2px; } .jumps .k .n { position:absolute; right:3px; bottom:1px; font:700 14px/1 Palatino,serif; color:#ffe9b0; } .jumps .k.hot { border-color:#ffb08a; background:linear-gradient(#c84a34,#8f2518); animation:call 1.6s ease-in-out infinite; }
.jumplist { position:absolute; left:16px; bottom:118px; width:330px; max-width:calc(100vw - 32px); display:flex; flex-direction:column; gap:4px; padding:10px 12px 12px; z-index:6; } .jumplist>.k { width:100%; justify-content:flex-start; min-width:0; white-space:normal; text-align:left; line-height:1.15; } .jumplist .k span:not(.ico) { overflow:hidden; text-overflow:ellipsis; } .jumplist .k.long { white-space:normal; text-align:left; line-height:1.15; padding:5px 10px 6px; } .jumplist .k .r { white-space:nowrap; margin-left:auto; padding-left:8px; font-weight:400; }
.mapb.k { position:absolute; right:3px; width:30px; min-width:0; min-height:28px; height:28px; padding:0; border-radius:50%; }`;
let styled = false;
const style = () => {
  if (!styled) {
    styled = true;
    document.head.append(h('style', {}, CSS));
  }
};
export const JUMP_KEYS = [
  ['H', 'Go home'],
  ['Y', 'Your next place'],
  ['Tab, Shift Tab', 'Next army, previous army'],
  ['. (period)', 'Go to the fight'],
  ['O', 'The last alarm; again: older ones'],
  [', (comma)', 'Back to where you were'],
];
export class Jumps {
  // bare: only the keys. The big land has its places on Kingdom > Cities, its armies behind Army and its alarms in the feed (play/hud.js)
  constructor(hud, bare = false) {
    this.bare = bare;
    style(); // the round map takes its two buttons from here
    this.hud = hud;
    this.ui = hud.ui;
    this.k = hud.k;
    this.c = hud.c;
    this.trail = [];
    this.told = [];
    this.seen = 0;
    this.t = 0;
    this.open = '';
    if (bare) return;
    const b = (id, pic, tip, key, f) => (this[id] = btn('', 'oak', { ic: pic, icSize: 20, tip: `${tip} (${key})`, n: 'jump-' + id }, f));
    this.el = h(
      'div.jumps.board',
      {},
      b('home', 'home', 'Go home', 'H', () => this.go('home')),
      b('places', 'house', 'Your places', 'Y', () => this.list('places')),
      b('armies', 'flag', 'Your armies', 'Tab', () => this.list('armies')),
      b('fight', 'swords', 'The fight', '.', () => this.go('fight')),
      b('alarm', 'bell', 'What happened, and where', 'O', () => this.list('alarms')),
      b('back', 'back', 'Back to where you were', ',', () => this.go('back')),
    );
    this.box = h('div.jumplist.board', { hidden: true, 'data-n': 'jump-list' });
    this.paint();
  }
  // ----- where you were -----
  here() {
    const f = this.k.focus();
    return { x: f.x, y: f.y, dist: this.k.g.stage.cam.to?.dist ?? 50 };
  }
  leave(to) {
    if (this.quiet) return;
    const n = performance.now(),
      p = this.here();
    if ((to && far(to, p) < 22) || n - (this.leftT || -1e9) < 700 || (this.trail.length && far(this.trail.at(-1), p) < 8)) return;
    this.leftT = n;
    this.trail.push(p);
    if (this.trail.length > 20) this.trail.shift();
  }
  fly(p, d) {
    this.shut();
    this.k.fly(p, d);
  }
  heard(words, p, bad) {
    if (!p) return;
    const i = this.told.findIndex((t) => t.words === words);
    if (i >= 0) this.told.splice(i, 1);
    this.told.unshift({ words, p: { x: p.x, y: p.y }, bad, new: !!bad });
    if (this.told.length > 8) this.told.pop();
    this.step = 0;
    this.t = 0;
  }
  alarms() {
    const B = this.told.filter((t) => t.bad);
    return B.length ? B : this.told;
  }
  // ----- the six -----
  go(what) {
    const k = this.k,
      say = (t) => this.ui.say(t, true);
    if (what === 'home') {
      const p = k.home();
      return p && this.fly(p.p, 46);
    }
    if (what === 'back') {
      const p = this.trail.pop();
      if (!p) return say('You have not been anywhere else yet.');
      this.quiet = true;
      this.fly(p, p.dist);
      this.quiet = false;
      this.t = 0;
      return;
    }
    if (what === 'fight') {
      const L = [...this.c.fights].filter((f) => f.owner?.includes(ME));
      if (!L.length) return say('None of your soldiers fight now.');
      this.fi = ((this.fi ?? -1) + 1) % L.length;
      return this.fly(L[this.fi].p, 40);
    }
    if (what === 'alarm') {
      const L = this.alarms();
      if (!L.length) return say('Nothing has happened yet.');
      const n = performance.now();
      this.step = n - (this.alT || -1e9) < 9000 ? ((this.step || 0) + 1) % L.length : 0;
      this.alT = n;
      const a = L[this.step];
      a.new = false;
      this.fly(a.p, 42);
      return this.ui.say(a.words, a.bad);
    }
    if (what === 'place') {
      const L = k.mine();
      if (!L.length) return;
      const i = L.findIndex((p) => p.id === this.pl),
        bad = this.c.full && next_trouble(this.c, this.pl), // the full game: the next place that needs you
        p = (bad && this.c.places.get(bad)) || L[(i + 1) % L.length];
      this.pl = p.id;
      this.fly(p.p, 46);
      this.ui.say(p.name);
    }
    if (what === 'army' || what === 'army-') {
      const L = k.armies(),
        back = what === 'army-';
      if (!L.length) return say('You have no army out. Send one from Soldiers.');
      const i = L.findIndex((a) => a.id === k.army),
        a = L[i < 0 ? (back ? L.length - 1 : 0) : (i + (back ? -1 : 1) + L.length) % L.length],
        big = this.ui.big;
      if (big?.map.picked) {
        k.pick(a.id);
        big.map.pin = null;
        big.map.picked();
      } else {
        this.shut();
        k.pick(a.id, true);
      }
    }
  }
  key(e, k) {
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    const w = { h: 'home', y: 'place', '.': 'fight', o: 'alarm', ',': 'back', tab: e.shiftKey ? 'army-' : 'army' }[k];
    if (!w) return false;
    this.go(w);
    return true;
  }
  // ----- a small list over the strip -----
  rows(what) {
    const c = this.c,
      k = this.k;
    if (what === 'places')
      return k.mine().map((p) => ({
        id: p.id,
        t: p.name,
        pic: PIC[p.kind] || 'flag',
        r: p.siege || threats(c, p).length ? 'danger' : this.word(p),
        red: !!p.siege || threats(c, p).length > 0 || (p.kind !== 'site' && p.hungry > 0.05),
        f: () => {
          this.pl = p.id;
          this.fly(p.p, 46);
          this.hud.showPlace(p.id);
        },
      }));
    if (what === 'armies')
      return k.armies().map((a) => ({
        id: a.id,
        t: a.name || 'Your army',
        pic: a.fight ? 'swords' : 'flag',
        r: `${n_many(total(a.units), 'man', 'men')}`,
        tip: cap(doing(c, a)),
        red: !!a.fight,
        on: a.id === k.army,
        f: () => {
          this.shut();
          k.pick(a.id, true);
        },
      }));
    return this.told.slice(0, 6).map((t, i) => ({
      id: i,
      t: t.words,
      long: true,
      tip: 'Go there',
      pic: t.bad ? 'bell' : 'flag',
      red: !!t.bad,
      f: () => {
        t.new = false;
        this.fly(t.p, 42);
      },
    }));
  }
  word(p) {
    const T = trouble(this.c, p)[0];
    return !T ? '' : T.bad >= 50 ? 'trouble' : T.text === 'No guards' || /no soldiers/.test(T.text) ? 'no guards' : '';
  }
  list(what) {
    if (this.open === what) return this.shut();
    const L = this.rows(what);
    if (!L.length) return;
    if (L.length === 1 && what !== 'alarms') {
      this.shut();
      return L[0].f();
    }
    this.open = what;
    this.page = 0;
    this.boxKey = '';
    this.fill();
    const off = (e) => {
      if (this.open && (this.box.contains(e.target) || this.el.contains(e.target))) return;
      removeEventListener('pointerdown', off, true);
      this.shut();
    };
    removeEventListener('pointerdown', this.off, true);
    this.off = off;
    addEventListener('pointerdown', off, true);
  }
  fill() {
    const L = this.rows(this.open),
      most = Math.max(4, Math.floor((innerHeight - 330) / 37)),
      n = Math.ceil(L.length / most);
    if (!L.length) return this.shut();
    this.page %= n;
    const key = JSON.stringify([this.open, this.page, L.map((q) => [q.id, q.t, q.r, q.red, q.on])]);
    if (key === this.boxKey && !this.box.hidden) return;
    this.boxKey = key;
    this.box.hidden = false;
    this.box.style.left = (this.hud.panel.hidden ? 16 : Math.round(this.hud.panel.getBoundingClientRect().right) + 8) + 'px';
    if (this.open === 'alarms') for (const t of this.told) t.new = false;
    fill(
      this.box,
      this.head(n),
      ...L.slice(this.page * most, (this.page + 1) * most).map((q) => {
        const b = btn(
          q.t,
          q.red ? 'red' : 'oak',
          { ic: q.pic, icSize: 17, cls: q.long ? 'sm.long' : 'sm', picked: q.on, tip: q.tip, n: `jump-${this.open}-${q.id}` },
          q.f,
        );
        if (q.r) b.append(h('span.r', {}, q.r));
        return b;
      }),
    );
  }
  head(n) {
    return h(
      'div.row',
      {},
      h('b.grow', {}, { places: 'Your places', armies: 'Your armies', alarms: 'What happened' }[this.open]),
      this.open === 'places'
        ? btn('Everything', 'oak', { cls: 'sm', tip: 'Everything you own, in one list (Z)', n: 'jump-own' }, () => {
            this.shut();
            this.ui.openStats('places');
          })
        : null,
      n > 1
        ? btn('More', 'oak', { cls: 'sm', n: 'jump-more' }, () => {
            this.page++;
            this.fill();
          })
        : null,
      btn('', 'oak', { ic: 'cross', icSize: 12, cls: 'sm.sq', tip: 'Close (Esc)', n: 'jump-shut' }, () => this.shut()),
    );
  }
  shut() {
    if (!this.open) return false;
    this.open = '';
    this.box.hidden = true;
    return true;
  }
  paint() {
    if (this.bare) return;
    const k = this.k,
      c = this.c,
      set = (b, off, hot, n) => {
        if (b.disabled !== !!off) b.disabled = !!off;
        b.classList.toggle('hot', !!hot);
        const t = n > 1 ? String(n) : '';
        if (b.num !== t) {
          b.num = t;
          b.querySelector('.n')?.remove();
          if (t) b.append(h('span.n', {}, t));
        }
      },
      A = k.armies(),
      F = c.fights.filter((f) => f.owner?.includes(ME)),
      P = k.mine();
    set(
      this.places,
      !P.length,
      P.some((p) => p.siege || threats(c, p).length),
      P.length,
    );
    set(this.armies, !A.length, false, A.length);
    set(this.fight, !F.length, F.length, F.length);
    set(
      this.alarm,
      !this.told.length,
      this.told.some((t) => t.new),
    );
    set(this.back, !this.trail.length);
  }
  frame(n) {
    if (n < this.t) return;
    this.t = n + 400;
    this.paint();
    if (this.open) this.fill();
  }
}
