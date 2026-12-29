// Test players. Each builds a whole castle through World.do() with the money it has, a little more before every siege.
import { V } from './piece.js';
import { G } from './world.js';

const corners = (r, y = r) => [V(-r, -y), V(r, -y), V(r, y), V(-r, y)];
// Orders with a name are done once; the bot goes down its list and stops at the first thing it is saving for.
class Bot {
  constructor(style) {
    this.style = style;
    this.done = new Set();
  }

  turn(w, army) {
    this.w = w;
    this.army = army;
    this.broke = false;
    if (this.style !== 'nothing') w.do({ do: 'mend' });
    this[this.style]();
    return this;
  }
  // true when it was bought now or before; false = no money yet, or it cannot stand there
  once(name, cmd) {
    if (this.done.has(name)) return true;
    if (this.broke) return false;
    const r = this.w.do(cmd);
    if (r.ok) {
      this.done.add(name);
      return true;
    }
    if (/Not enough/.test(r.why)) this.broke = true;
    else {
      this.done.add(name);
      (this.odd ||= []).push(name + ': ' + r.why);
    }
    return false;
  }
  all(name, list) {
    let ok = true;
    list.forEach((c, k) => {
      if (!this.once(name + k, c)) ok = false;
    });
    return ok;
  }
  ring(name, c, set) {
    return this.all(
      name,
      c.map((p, k) => ({ do: 'wall', a: p, b: c[(k + 1) % c.length], mat: 'stone', h: 2.6, top: 'battlements', ...set })),
    );
  }
  belt(name, c, g, r) {
    return this.all(
      name,
      c.map((p, k) => ({ do: 'paint', g, from: p, to: c[(k + 1) % c.length], r })),
    );
  }
  towers(name, ps, set) {
    return this.all(
      name,
      ps.map((p) => ({ do: 'tower', p, shape: 'round', h: 6, roof: 'cone', arm: 'archers', ...set })),
    );
  }
  // As many of a kind as asked, as far as money and beds go. keep: gold left alone.
  hire(kind, want, keep = 0) {
    const w = this.w,
      have = w.garrison[kind];
    let n = Math.min(want - have, w.free ? 999 : w.room() - w.soldiers());
    while (n > 0) {
      const c = { do: 'hire', kind, n },
        r = w.preview(c);
      if (r.ok && (w.free || w.bag.gold - r.cost.gold >= keep)) {
        w.do(c);
        return;
      }
      n--;
    }
  }
  beds(k) {
    const at = [V(-5, 6.5), V(5, -6), V(-5, -6), V(5.5, 6.5)];
    for (let i = 0; i < k; i++) this.once('barracks' + i, { do: 'house', kind: 'barracks', p: at[i], angle: 0 });
  }

  // ---- four sensible castles
  stone() {
    // a stone ring full of archers
    const c = corners(10);
    this.ring('wall', c);
    this.once('gate', { do: 'gate', p: V(0, 10), style: 'plain' });
    this.hire('archer', 14);
    this.towers('tower', c);
    this.beds(1);
    this.hire('archer', 20);
    this.hire('spear', 10);
    this.towers('mid', [V(10, 0), V(-10, 0), V(0, -10)], { h: 8 });
    this.beds(2);
    this.hire('archer', 26);
    this.hire('swords', 6);
    this.hire('mason', 2);
    this.towers('bow', [V(5, 10), V(-5, 10)], { shape: 'square', arm: 'crossbow', roof: 'pyramid' });
    this.once('keep2', { do: 'keep', stage: 2, style: 'square' });
    this.towers('bow2', [V(5, -10), V(-5, -10), V(10, 5), V(-10, -5)], { shape: 'square', arm: 'crossbow', roof: 'pyramid', h: 8 });
    this.beds(4);
    this.hire('archer', 40);
    this.hire('swords', 20);
    this.hire('spear', 16);
    this.towers('light', [V(-10, 5), V(10, -5)], { roof: 'open', arm: 'beacon' });
    this.once('keep3', { do: 'keep', stage: 3, style: 'square' });
    this.hire('archer', 50);
    this.hire('swords', 40);
  }
  marsh() {
    // a wide marsh under tall crossbow towers
    const c = corners(9);
    this.ring('wall', c);
    this.once('gate', { do: 'gate', p: V(0, 9), style: 'plain' });
    this.towers('bow', [c[0], c[2]], { arm: 'crossbow', h: 8 });
    this.hire('archer', 12);
    this.belt('mud', corners(14), G.MARSH, 2);
    this.towers('bowb', [c[1], c[3]], { arm: 'crossbow', h: 8 });
    this.beds(1);
    this.hire('archer', 18);
    this.hire('spear', 12);
    this.towers('bow2', [V(9, 0), V(-9, 0), V(0, -9)], { arm: 'crossbow', h: 10 });
    this.belt('mud2', corners(18), G.MARSH, 2);
    this.beds(2);
    this.hire('swords', 10);
    this.hire('archer', 24);
    this.hire('mason', 2);
    this.once('keep2', { do: 'keep', stage: 2, style: 'square' });
    this.towers('bow3', [V(5, 9), V(-5, 9)], { arm: 'crossbow', h: 10 });
    this.beds(4);
    this.hire('archer', 34);
    this.hire('swords', 24);
    this.towers('bow4', [V(4.5, -9), V(-4.5, -9), V(9, 4.5), V(-9, -4.5)], { arm: 'crossbow', h: 10 });
    this.towers('light', [V(-9, 4.5), V(9, -4.5)], { roof: 'open', arm: 'beacon' });
    this.once('keep3', { do: 'keep', stage: 3, style: 'square' });
    this.hire('swords', 40);
    this.hire('archer', 50);
  }
  moat() {
    // water all round and one strong gate
    const c = corners(9);
    this.ring('wall', c);
    this.once('gate', { do: 'gate', p: V(0, 9), style: 'bridge' });
    this.hire('archer', 14);
    this.belt('water', corners(13), G.MOAT, 1.2);
    this.towers('tower', [c[2], c[3], c[0], c[1]]);
    this.beds(1);
    this.hire('archer', 22);
    this.hire('spear', 10);
    this.towers('pots', [V(4.5, 9), V(-4.5, 9)], { shape: 'square', arm: 'pots', roof: 'pyramid', h: 4 });
    this.beds(2);
    this.hire('archer', 28);
    this.hire('swords', 8);
    this.hire('mason', 2);
    this.towers('bow', [V(9, 0), V(-9, 0), V(0, -9)], { arm: 'crossbow', h: 8 });
    this.once('keep2', { do: 'keep', stage: 2, style: 'square' });
    this.beds(4);
    this.hire('archer', 40);
    this.hire('swords', 24);
    this.belt('water2', corners(16), G.MOAT, 1.2);
    this.towers('light', [V(-9, 4.5), V(9, -4.5)], { roof: 'open', arm: 'beacon' });
    this.towers('bow2', [V(9, 4.5), V(-9, -4.5), V(4.5, -9), V(-4.5, -9)], { arm: 'crossbow', h: 8 });
    this.once('keep3', { do: 'keep', stage: 3, style: 'square' });
    this.hire('archer', 50);
    this.hire('swords', 40);
  }
  double() {
    // two walls, fire pots, tar between, swords behind
    const c = corners(9),
      o = corners(15);
    this.ring('wall', c);
    this.once('gate', { do: 'gate', p: V(0, 9), style: 'plain' });
    this.hire('archer', 12);
    this.towers('pots', c, { arm: 'pots', shape: 'square', roof: 'pyramid', h: 4 });
    this.ring('outer', o, { mat: 'wood', h: 1.8, top: 'plain' });
    this.once('gate2', { do: 'gate', p: V(0, 15), style: 'plain' });
    this.beds(1);
    this.hire('swords', 8);
    this.hire('archer', 20);
    this.all(
      'tar',
      [V(12, 0), V(-12, 0), V(0, 12), V(0, -12), V(12, 8), V(-12, -8), V(12, -8), V(-12, 8)].map((p) => ({ do: 'trap', kind: 'tar', p })),
    );
    this.towers('mid', [V(9, 0), V(-9, 0), V(0, -9)], { h: 8 });
    this.beds(2);
    this.hire('swords', 14);
    this.hire('archer', 28);
    this.hire('mason', 2);
    this.once('keep2', { do: 'keep', stage: 2, style: 'square' });
    this.towers('pots2', [V(4.5, 9), V(-4.5, 9), V(4.5, -9), V(-4.5, -9)], { arm: 'pots', shape: 'square', roof: 'pyramid', h: 4 });
    this.beds(4);
    this.hire('swords', 34);
    this.hire('archer', 40);
    this.towers('bow', o, { arm: 'crossbow', h: 8 });
    this.towers('light', [V(-9, 4.5), V(9, -4.5)], { roof: 'open', arm: 'beacon' });
    this.once('keep3', { do: 'keep', stage: 3, style: 'square' });
    this.hire('swords', 50);
    this.hire('archer', 50);
  }

  // ---- somebody's first castle: a six-sided ring, four towers, then four archers and one small thing before every siege
  beginner() {
    const c = [V(-11, -9), V(11, -9), V(13, 4), V(8, 13), V(-8, 13), V(-13, 4)];
    this.ring('wall', c);
    this.once('gate', { do: 'gate', p: V(0, 13), style: 'plain' });
    this.towers('tower', [c[0], c[1], c[3], c[4]], { h: 4, roof: 'open' });
    this.hire('archer', this.w.garrison.archer + 4);
    const more = [
      ['east', { do: 'tower', p: c[2], shape: 'round', h: 4, roof: 'open', arm: 'archers' }],
      ['mud', { do: 'paint', g: G.MARSH, from: V(-7, 19), to: V(7, 19), r: 2 }],
      ['west', { do: 'tower', p: c[5], shape: 'round', h: 4, roof: 'open', arm: 'archers' }],
      ['north', { do: 'tower', p: V(0, -9), shape: 'round', h: 4, roof: 'open', arm: 'archers' }],
      ['mud2', { do: 'paint', g: G.MARSH, from: V(-9, 24), to: V(9, 24), r: 2 }],
    ];
    const next = more.find((q) => !this.done.has(q[0]));
    if (next && this.w.sieges > 0) this.once(...next);
  }

  // ---- one idea only
  walls() {
    for (let k = 0; k < 9; k++) this.ring('ring' + k, corners(9 + k * 2), { h: k < 5 ? 3.6 : 2.6, top: 'plain' });
  }
  towers_only() {
    for (let k = 0; k < 24; k++) {
      const a = k * 2.4,
        r = 8 + (k % 3) * 4;
      this.towers('t' + k, [V(Math.round(Math.sin(a) * r), Math.round(Math.cos(a) * r))], k % 3 ? { h: 6 } : { h: 8, arm: 'crossbow' });
    }
  }
  marsh_only() {
    for (let k = 0; k < 14; k++) this.belt('m' + k, corners(9 + k * 2), G.MARSH, 1.1);
  }
  moat_only() {
    for (let k = 0; k < 14; k++) this.belt('m' + k, corners(9 + k * 2), G.MOAT, 1.1);
  }
  traps_only() {
    for (let k = 0; k < 160; k++) {
      const a = k * 2.4,
        r = 8 + Math.sqrt(k) * 1.9;
      this.once('t' + k, { do: 'trap', kind: ['spikes', 'tar', 'pit'][k % 3], p: V(Math.round(Math.sin(a) * r), Math.round(Math.cos(a) * r)) });
    }
  }
  nothing() {}
}
export class Bots {
  static GOOD = ['stone', 'marsh', 'moat', 'double'];
  static LEARNER = ['beginner']; // must win 1 to 3 cheaply and lose somewhere in 5 to 8
  static CHEAT = ['walls', 'towers_only', 'marsh_only', 'moat_only', 'traps_only', 'nothing'];
  static make(style) {
    return new Bot(style);
  }
  // Goes on with a bot after a lost siege: same list, done things stay done.
  static copy(bot) {
    const b = new Bot(bot.style);
    b.done = new Set(bot.done);
    return b;
  }
}
