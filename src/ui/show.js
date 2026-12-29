// "Show me": goes to the button or the spot that a sentence speaks of, and the lights on real buttons and on the land.
import { h } from './dom.js';
import { GROUPS } from './city.js';
import { ground } from '../sim/steward.js';
const TAB = { wall: 'walls', gate: 'gates', tower: 'towers' };
// s: the shapes of explain.js ({ tab } { build } { why } { market } { place }) and { raise } { tool } { at } { army } { piece } { lord } { lords } { go }
export function showMe(hud, s, id) {
  const u = hud,
    k = u.k,
    ui = u.ui,
    home = k.home(),
    P = k.c.places;
  if (!s) return false;
  if (ui.menu) ui.closeMenu();
  if (ui.big) ui.closeBig();
  if (k.fight && k.fight.battle.you >= 0 && !s.army && !s.at) {
    ui.say('After the fight.');
    return false;
  }
  if (s.go) ui.go(s.go);
  else if (s.lord || s.lords) ui.openLords(s.lord);
  else if (s.raise) {
    k.fly(home.p, 55);
    u.sendMen = null;
    if (u.tab !== 'soldiers') u.choose('soldiers');
    u.stew?.glow([`raise-${s.raise}-1`, `raise-${s.raise}-5`]);
  } else if (s.army) {
    k.c.armies.get(s.army)?.owner === 'you' ? k.pick(s.army, true) : k.fly(k.c.armies.get(s.army)?.p, 44);
  } else if (s.piece) {
    const q = k.land.pieces.get(s.piece);
    if (q) {
      k.fly(q.p, 34);
      ui.select(q.id);
    }
  } else if (s.at) {
    k.fly(s.at, s.d || 44);
    u.stew?.glow([], s.at);
  } else if (s.tool) {
    const t = TAB[s.tool] || s.tool;
    if (t === 'walls') u.opt.walls = { mat: 'wood', h: 'normal', top: 'plain' };
    const A = s.from || s.to,
      B = s.to;
    k.fly(B ? { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 + 2 } : home.p, B ? Math.max(50, Math.hypot(A.x - B.x, A.y - B.y) * 2.6) : 56);
    if (u.tab !== t) u.choose(t);
  } else if (s.market && !(home.jobs || []).some((j) => j.id === 'market')) u.offer('market');
  else if (s.place && s.place !== 1) {
    k.fly(P.get(s.place)?.p, 50);
    u.showPlace(s.place);
  } else if (s.why) {
    if (u.left !== `why:${s.why}:${P.get(id)?.id ?? home.id}`) u.why.open(s.why, P.get(id)?.id ?? home.id);
  } else u.why.show(s, P.has(id) ? id : home.id);
  return true;
}

// ---- lights. want: { n:[names, the first one on the screen shines], at:{x,y}, foe, deep: also inside an open page } or null
export class Lights {
  constructor(hud) {
    this.u = hud;
    this.el = null;
    this.ring = null;
    this.want = null;
    this.t = 0;
  }
  set(w) {
    this.want = w;
    if (!w) this.off();
  }
  off() {
    this.el?.classList.remove('lit');
    this.el = null;
    this.ring?.remove();
    this.ring = null;
  }
  // behind the card, the drawer, a sheet or the map it could not be clicked, so the light waits beside it and points there
  under(x, y) {
    return ['.stew', '.tray', '.panel', '.map', '.speeds'].some((q) => {
      const e = this.u.el.querySelector(q) || this.u.ui.root.querySelector(q);
      if (!e || !e.offsetWidth) return false;
      const r = e.getBoundingClientRect();
      return x > r.left - 26 && x < r.right + 26 && y > r.top - 20 && y < r.bottom + 20;
    });
  }
  // something of the page lies there
  over(x, y) {
    const e = document.elementsFromPoint(x, y).find((e) => !e.closest('.ringmark'));
    return !!e && e !== this.u.ui.root && e !== this.u.el && this.u.ui.root.contains(e);
  }
  frame(now) {
    const w = this.want,
      ui = this.u.ui;
    if (!w || ((ui.menu || ui.big) && !w.deep) || ui.root.classList.contains('photo')) return this.off();
    if (now > this.t || (this.el && !this.el.isConnected)) {
      this.t = now + 120;
      let e = null;
      for (const n of w.n || []) {
        e = ui.root.querySelector(`[data-n="${n}"]`);
        if (e && !e.disabled && e.offsetParent && (!ui.menu || ui.menu.contains(e)) && n !== 'door-' + this.u.open_?.name) break; // what lies behind a page is no help
        e = null;
      }
      if (e !== this.el) {
        this.el?.classList.remove('lit');
        this.el = e;
      }
      if (e && !e.classList.contains('lit')) e.classList.add('lit');
    }
    if (!w.at || ui.menu || ui.big) {
      this.ring?.remove();
      this.ring = null;
      return;
    }
    const g = this.u.g,
      s = g.stage.screen_of(w.at, 0.3);
    if (!s) return;
    // full game: a light only on the spot itself, where one can see it. The line at the top leads there when it is somewhere else
    if (this.u.c?.full && now > (this.t2 || 0)) {
      this.t2 = now + 120;
      this.hid = s.behind || s.x < 20 || s.y < 70 || s.x > innerWidth - 20 || s.y > innerHeight - 20 || this.over(s.x, s.y);
    }
    if (this.u.c?.full && this.hid) {
      this.ring?.remove();
      this.ring = null;
      return;
    }
    if (!this.ring) {
      this.ring = h('div.ringmark.on.lightmark', {}, h('i'));
      ui.root.append(this.ring);
    }
    const W = innerWidth,
      H = innerHeight,
      L = 60,
      R = W - 60,
      T = 140,
      B = H - 190,
      cx = W / 2,
      cy = H / 2;
    let x = s.x,
      y = s.y,
      out = s.behind || x < L || x > R || y < T - 40 || y > H - 112 || this.under(x, y);
    if (out) {
      let dx = x - cx,
        dy = y - cy;
      if (s.behind) {
        dx = -dx;
        dy = Math.abs(dy) + 200;
      }
      const m = Math.max(Math.abs(dx) / (R - cx - 330), Math.abs(dy) / (B - cy), 0.001, this.under(x, y) ? 1.3 : 0);
      x = cx + dx / m;
      y = cy + dy / m;
      this.ring.firstChild.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
    }
    this.ring.classList.toggle('far', out);
    this.ring.classList.toggle('foe', !!w.foe);
    this.ring.style.transform = `translate(${x | 0}px,${y | 0}px)`;
  }
}
// where the light goes next for a thing to do: first the drawer, then the tool in it, then the ground
export function lead(hud, L) {
  const u = hud;
  if (!L) return null;
  if (L.n || (L.at && !L.tool)) return L;
  if (L.build) {
    const tab = Object.keys(GROUPS).find((t) => GROUPS[t].includes(L.build));
    if (u.tab !== tab) return { n: ['tab-' + tab] };
    if (u.opt[tab].kind !== L.build) return { n: [`${tab}-${L.build}`] };
    if (u.spotAt) return null;
    const key = L.build + u.g.world.pieces.size;
    if (u.leadKey !== key) {
      u.leadKey = key;
      u.leadAt = u.goodSpot({ do: 'house', kind: L.build }, 7, 32) ?? ground(u.c, u.k.home(), L.build);
    }
    return u.leadAt ? { at: u.leadAt } : null;
  }
  if (L.tool) {
    if (u.tab !== L.tool) return { n: ['tab-' + L.tool] };
    return { at: L.to && (u.ui.hands.busy() || u.ui.mark) ? L.to : L.at };
  }
  if (L.raise) return u.tab !== 'soldiers' ? { n: ['tab-soldiers'] } : { n: [`raise-${L.raise}-5`, `raise-${L.raise}-1`] };
  return null;
}
