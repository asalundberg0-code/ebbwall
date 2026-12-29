// What the opening (sim/opening.js) looks like: four pictures in the real land, then lights on the button or the spot the next line speaks of.
// PlayHud makes one and calls frame(). go(l) = the player pressed the next line. The clock waits while the hole in the wall is explained, but never longer than a minute.
import { h, btn } from '../dom.js';
import { opening_line, gap_shut } from '../../sim/opening.js';
import { KINGDOMS } from '../../sim/power/kingdoms.js';
import { seat } from '../../sim/seat.js';
import { Lights } from '../show.js';
import { portrait, dress_feed } from './letter.js';

const LONG = 6000, // of one picture
  WAIT = 60000,
  CSS = `
#ui:has(.oldtale) > :not(.hud):not(.veil), #ui .hud:has(.oldtale) > :not(.oldtale) { visibility:hidden !important; }
.oldtale { position:absolute; inset:0; z-index:40; pointer-events:none; color:#fff1d2; }
.oldtale::before, .oldtale::after { content:""; position:absolute; left:0; right:0; height:11vh; background:#0c0603; } .oldtale::before { top:0; } .oldtale::after { bottom:0; height:25vh; background:linear-gradient(transparent,#0c0603 34%); }
.oldtale .otwords { position:absolute; z-index:1; left:50%; bottom:6.5vh; transform:translateX(-50%); width:min(900px,calc(100vw - 420px)); display:flex; align-items:center; justify-content:center; gap:22px; font:400 29px/1.25 Palatino,serif; text-shadow:0 2px 6px #000; animation:nextin .9s; } .oldtale .otwords .kpic, .oldtale .otwords .face { flex:none; }
.oldtale .otgo { position:absolute; z-index:1; right:26px; bottom:26px; display:flex; flex-direction:column; gap:8px; pointer-events:auto; } .oldtale .otgo .k { min-width:150px; }
.nextbox.story { height:54px; max-width:min(680px,calc(100vw - 690px)); } .nextbox.story .nextline { white-space:normal; font-size:17px; line-height:1.15; text-align:left; } .nextbox.story .nextline > i { display:none; } .nextbox.story .grow { max-height:2.4em; }
#ui .pullway, #ui .pullway * { pointer-events:none; } .pullway { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; z-index:1; } .pullway path { fill:none; stroke:#ffe49a; stroke-width:5; stroke-linecap:round; stroke-dasharray:3 15; animation:pullway .7s linear infinite; filter:drop-shadow(0 1px 2px #000); } @keyframes pullway { to { stroke-dashoffset:-18; } }
.pullway circle { fill:rgba(255,228,154,.25); stroke:#ffe49a; stroke-width:4; filter:drop-shadow(0 1px 2px #000); }
`;
let on = false;
const svg = (n, a = {}) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', n);
  for (const k in a) e.setAttribute(k, a[k]);
  return e;
};

export class OpeningShow {
  constructor(hud) {
    this.hud = hud;
    this.ui = hud.ui;
    this.k = hud.k;
    this.c = hud.c;
    this.lights = new Lights(hud);
    this.step = '';
    this.at = -1;
    if (!on) {
      on = true;
      dress_feed();
      document.head.append(h('style', {}, CSS));
    }
  }
  // ---- the four pictures
  pictures() {
    const c = this.c,
      O = c.play.open,
      home = seat(c),
      g = O.x.gap ? { x: (O.x.gap.a.x + O.x.gap.b.x) / 2, y: (O.x.gap.a.y + O.x.gap.b.y) / 2 } : home.p,
      t = KINGDOMS[c.me].near[0],
      l = c.lords.get(t),
      name = `${l?.leader?.name || KINGDOMS[t].ruler}, ${l?.leader?.sex === 'f' ? 'queen' : 'king'} of ${KINGDOMS[t].land}`,
      me = c.house?.ruler;
    return [
      { cam: () => [g.x, g.y, 30], words: 'Last night they came. They broke the wall, and they burned what stood behind it.' },
      {
        cam: () => {
          const a = c.armies.get(O.x.riders);
          return a ? [a.p.x, a.p.y, 26] : [g.x, g.y, 44];
        },
        words: `They took the crown of your house. The riders belong to ${name}.`,
        face: () => portrait(this.ui, t, 118),
      },
      { cam: () => [home.p.x, home.p.y, 24], words: 'Your mother held the gate until morning. It cost her life.' },
      {
        cam: () => [home.p.x, home.p.y + 4, 52],
        words: `${c.folk?.get(me)?.name || 'You'}, you rule now. Get the crown back.`,
        face: me ? () => portrait(this.ui, c.folk.get(me), 118) : null,
      },
    ];
  }
  tale(now) {
    const L = (this.L ||= this.pictures());
    if (!this.el) {
      const end = (what) => {
        this.k.act({ do: 'open', what }, true);
        this.over();
      };
      this.el = h(
        'div.oldtale',
        {},
        (this.words = h('div')),
        h(
          'div.otgo',
          {},
          btn('Go on', 'brass', { cls: 'big', n: 'tale-next' }, () => (this.till = 0)),
          btn('Skip the beginning', 'parch', { n: 'tale-skip', tip: 'You get everything the first half hour would have given you' }, () =>
            end('all'),
          ),
        ),
      );
      this.hud.el.append(this.el); // so it goes with the screen, when somebody leaves in the middle
      this.end = end;
      const g = this.c.play.open.x.gap,
        S = this.hud.g.stage;
      if (g && S.burn)
        for (let i = 0; i < 3; i++) S.burn({ x: g.a.x + ((g.b.x - g.a.x) * (i + 0.5)) / 3, y: g.a.y + ((g.b.y - g.a.y) * (i + 0.5)) / 3 }, 27, 1.9);
    }
    if (this.ui.menu) this.till = Math.max(this.till ?? 0, now + 2000);
    if (now >= (this.till ?? 0)) {
      this.at++;
      if (this.at >= L.length) return this.end('seen');
      this.till = now + LONG;
      const p = L[this.at],
        w = h('div.otwords', {}, p.face ? p.face() : null, h('span', {}, p.words));
      this.words.replaceWith(w);
      this.words = w;
    }
    const [x, y, d] = L[this.at].cam();
    this.hud.g.stage.cam.jump({ x, y }, d);
  }
  over() {
    this.el?.remove();
    this.el = null;
    const p = seat(this.c).p;
    this.hud.g.stage.cam.jump({ x: p.x, y: p.y + 4 }, 58);
  }
  // ---- the hole in the wall: the clock waits, the tool is in the hand, two lights and the way between them
  gap(now) {
    const g = this.hud.g;
    if (this.step !== 'gap') {
      this.held = now + WAIT;
      g.paused = true;
      this.tool();
    }
    if (this.held && (now > this.held || !g.paused || gap_shut(this.c))) {
      if (g.paused) g.paused = false;
      this.held = 0;
      if (gap_shut(this.c) && this.hud.tab === 'walls') (this.hud.shut(), this.hud.choose(''));
    }
  }
  tool() {
    const x = this.c.play.open.x.gap,
      u = this.hud;
    u.opt.walls = { mat: 'wood', h: 'normal', top: 'plain' };
    if (u.tab !== 'walls') u.choose('walls');
    this.k.fly({ x: (x.a.x + x.b.x) / 2, y: (x.a.y + x.b.y) / 2 + 9 }, 46);
  }
  way(l) {
    const show = l?.tool && !gap_shut(this.c) && !this.ui.menu && !this.ui.big,
      A = show && this.hud.g.stage.screen_of(l.at, 0.6),
      B = show && this.hud.g.stage.screen_of(l.to, 0.6);
    if (!A || !B || A.behind || B.behind) {
      this.svg?.remove();
      this.svg = null;
      return;
    }
    if (!this.svg) {
      this.svg = svg('svg', { class: 'pullway' });
      this.svg.append(svg('path'), svg('circle', { r: 17 }), svg('circle', { r: 17 }));
      this.hud.el.prepend(this.svg);
    }
    const [p, a, b] = this.svg.children;
    p.setAttribute('d', `M${A.x | 0} ${A.y | 0}L${B.x | 0} ${B.y | 0}`);
    a.setAttribute('cx', A.x | 0);
    a.setAttribute('cy', A.y | 0);
    b.setAttribute('cx', B.x | 0);
    b.setAttribute('cy', B.y | 0);
  }
  frame(now) {
    const c = this.c,
      O = c.play?.open;
    if (this.hud.g.cover) return; // the loading picture is still up
    if (!O?.on) {
      if (this.step === '-') return;
      if (this.el) this.over();
      this.way(null);
      this.lights.set(null);
      this.step = '-';
      return;
    }
    if (!O.x.seen && O.at === 0) return this.tale(now);
    if (this.el) this.over();
    const l = opening_line(c),
      s = l?.step || '';
    if (s === 'gap') this.gap(now);
    else if (this.step === 'gap') {
      if (this.held) this.hud.g.paused = false;
      this.held = 0;
      if (this.hud.tab === 'walls') (this.hud.shut(), this.hud.choose(''));
    }
    this.step = s;
    this.way(l);
    // the build drawer shows a good spot itself
    this.lights.set(l && !l.tool && !this.k.fight ? { n: l.light, at: l.build ? null : l.at, foe: l.foe } : null);
    this.lights.frame(now);
  }
  // the next line was pressed
  go(l) {
    const e = l.light.map((n) => this.ui.root.querySelector(`[data-n="${CSS.escape(n)}"]`)).find((e) => e && !e.disabled);
    if (l.tool) return this.tool();
    if (l.cmd) {
      const r = this.k.act(l.cmd);
      if (r.ok && l.at) this.k.fly(l.at, 60);
      return;
    }
    if (l.at && !l.go) return this.k.fly(l.at, 46);
    if (l.go) return this.hud.follow(l.go);
    if (e) e.click();
  }
}
