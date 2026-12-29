// The castles of the lords, the old fort, the villages and the first huts at home. All of it goes through World.do(), so every rule holds.
import { Defs } from './defs.js';
import { Piece, dist } from './piece.js';
import { G } from './world.js';

const V = (x, y) => ({ x, y }); // its own: this file may be read before piece.js is ready

export const LORD_LOOK = {
  fen: { stone: 'grey', timber: 'black', roof: 'moss', crown: 'round', window: 'slit', banner: 'long', sign: 'reed', c1: 'teal', c2: 'white' },
  crag: {
    stone: 'white',
    timber: 'pine',
    roof: 'slate',
    crown: 'square',
    window: 'cross',
    banner: 'square',
    sign: 'tower',
    c1: 'violet',
    c2: 'white',
  },
  vale: { stone: 'honey', timber: 'oak', roof: 'plum', crown: 'swallow', window: 'arch', banner: 'swallow', sign: 'sun', c1: 'forest', c2: 'gold' },
  ember: {
    stone: 'red',
    timber: 'black',
    roof: 'clay',
    crown: 'smooth',
    window: 'slit',
    banner: 'pennant',
    sign: 'boar',
    c1: 'crimson',
    c2: 'black',
  },
  mere: { stone: 'white', timber: 'oak', roof: 'copper', crown: 'swallow', window: 'lit', banner: 'swallow', sign: 'fish', c1: 'sky', c2: 'navy' },
  holt: { stone: 'grey', timber: 'oak', roof: 'straw', crown: 'smooth', window: 'slit', banner: 'pennant', sign: 'star', c1: 'orange', c2: 'forest' },
  tor: { stone: 'dark', timber: 'pine', roof: 'slate', crown: 'square', window: 'cross', banner: 'square', sign: 'key', c1: 'black', c2: 'gold' },
  ruin: { stone: 'grey', timber: 'black', roof: 'straw', crown: 'smooth', banner: 'square', sign: 'key', c1: 'sand', c2: 'white' },
};

const PI = Math.PI,
  half = (p) => V(Math.round(p.x * 2) / 2, Math.round(p.y * 2) / 2);
const box = (x, y = x) => [V(x, y), V(x, -y), V(-x, -y), V(-x, y)];
const mid = (a, b, t = 0.5) => V(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);

// Turns the plan's own directions (front = +y) into the land's.
class Site {
  constructor(w, place) {
    this.w = w;
    this.place = place;
    this.s = Math.round(Math.sin(place.front));
    this.c = Math.round(Math.cos(place.front));
    this.odd = [];
  }
  at(p) {
    return V(this.place.p.x + p.x * this.c + p.y * this.s, this.place.p.y - p.x * this.s + p.y * this.c);
  }
  do(cmd) {
    const c = { ...cmd, place: this.place.id, free: true, force: true };
    for (const k of ['p', 'a', 'b', 'from', 'to']) if (c[k]) c[k] = this.at(c[k]);
    if (c.do === 'house' || c.do === 'tower' || c.do === 'trap') c.angle = (c.angle || 0) + this.place.front;
    const r = this.w.do(c);
    if (!r.ok) this.odd.push(`${cmd.do} ${cmd.kind || cmd.shape || cmd.style || ''} ${JSON.stringify(cmd.p || cmd.a || cmd.from || '')}: ${r.why}`);
    return r;
  }
  ring(c, set) {
    c.forEach((p, k) => this.do({ do: 'wall', a: p, b: c[(k + 1) % c.length], ...set }));
  }
  towers(ps, set) {
    for (const p of ps) this.do({ do: 'tower', p, ...set });
  }
  belt(c, g, r, gap = 0) {
    // gap: leave the front open this wide on each side, for the road
    c.forEach((p, k) => {
      const q = c[(k + 1) % c.length];
      if (!gap || (p.y < 0 && q.y < 0) || (p.x < -gap && q.x < -gap) || (p.x > gap && q.x > gap))
        return this.do({ do: 'paint', g, from: p, to: q, r });
      const cut = (x) => mid(p, q, (x - p.x) / (q.x - p.x)),
        far = gap + r;
      const [l, h] = p.x < q.x ? [p, q] : [q, p];
      if (l.x < -far) this.do({ do: 'paint', g, from: l, to: cut(-far), r });
      if (h.x > far) this.do({ do: 'paint', g, from: cut(far), to: h, r });
    });
  }
  keep(stage, sub) {
    const w = this.w,
      pl = this.place,
      old = w.pieces.get(pl.keep);
    if (old) {
      if (old.stage < stage || old.sub !== sub) this.do({ do: 'keep', stage: Math.max(stage, old.stage), style: sub });
      return;
    }
    const k = new Piece();
    Object.assign(k, { n: w.N, kind: 'keep', sub, stage, p: { ...pl.p }, angle: pl.front, id: w._next++, place: pl.id });
    w._swap([], [k.fit()]);
    pl.keep = k.id;
    w._touch(false);
  }
  // changes every standing piece that fits, one order for all
  all(test, set) {
    const ids = this.w
      .of_place(this.place.id)
      .filter((q) => !q.dead && test(q))
      .map((q) => q.id);
    for (const id of ids) if (this.w.pieces.has(id)) this.do({ do: 'change', id, set });
  }
  far(q) {
    return dist(q.p, this.place.p);
  }
}

// ---- five levels of each style. Every level only adds or betters.
const lodge = () => [V(9, 12), V(18, 0), V(8, -13), V(-8, -13), V(-18, 0), V(-9, 12)];
const spur = () => [V(9, 15), V(11, -7), V(0, -17), V(-11, -7), V(-9, 15)];
const STYLES = {
  // A long quay with a market and two water gates.
  mere: [
    (s) => {
      s.keep(1, 'hall');
      s.ring(box(17, 10), { mat: 'stone', h: 1.8, top: 'battlements' });
      s.do({ do: 'gate', p: V(0, 10), style: 'bridge' });
      s.do({ do: 'house', kind: 'market', p: V(10, 0) });
      s.belt(box(21, 14), G.MOAT, 1.2);
    },
    (s) => {
      s.towers(box(17, 10), { shape: 'eight', h: 6, roof: 'cone', arm: 'archers' });
      s.do({ do: 'gate', p: V(0, -10), style: 'bridge' });
    },
    (s) => {
      s.keep(2, 'hall');
      s.all((q) => q.kind === 'wall', { h: 2.6 });
      s.do({ do: 'house', kind: 'storehouse', p: V(-10, 0) });
    },
    (s) => {
      s.towers([V(17, 0), V(-17, 0)], { shape: 'eight', h: 8, roof: 'open', arm: 'beacon' });
    },
    (s) => {
      s.keep(3, 'hall');
      s.all((q) => q.arm === 'archers', { h: 8, arm: 'crossbow' });
    },
  ],
  // A timber hunting lodge with long wings and concealed pits in the approaches.
  holt: [
    (s) => {
      const o = lodge();
      s.keep(1, 'round');
      s.ring(o, { mat: 'wood', h: 2.6, top: 'roofed' });
      s.do({ do: 'gate', p: V(0, 12), style: 'plain' });
      s.towers([o[1], o[4]], { shape: 'square', h: 8, roof: 'hoarding', arm: 'archers' });
    },
    (s) => {
      const o = lodge();
      s.towers([o[0], o[5]], { shape: 'square', h: 6, roof: 'hoarding', arm: 'archers' });
      for (const x of [-6, 6]) s.do({ do: 'trap', kind: 'pit', p: V(x, 18) });
    },
    (s) => {
      s.keep(2, 'round');
      s.towers(lodge().slice(2, 4), { shape: 'square', h: 8, roof: 'hoarding', arm: 'archers' });
    },
    (s) => {
      s.all((q) => q.kind === 'tower', { h: 10 });
      s.all((q) => q.kind === 'gate', { style: 'twin' });
    },
    (s) => {
      s.keep(3, 'round');
      s.all((q) => q.kind === 'wall', { mat: 'stone', h: 3.6 });
      s.do({ do: 'trap', kind: 'pit', p: V(0, 22) });
    },
  ],
  // Narrow stone spur, broad shoulders and a beacon on the rear point.
  tor: [
    (s) => {
      const o = spur();
      s.keep(1, 'square');
      s.ring(o, { mat: 'stone', h: 2.6, top: 'battlements' });
      s.do({ do: 'gate', p: V(0, 15), style: 'twin' });
      s.towers([o[0], o[4]], { shape: 'wide', h: 6, roof: 'open', arm: 'crossbow' });
    },
    (s) => {
      s.towers([spur()[2]], { shape: 'eight', h: 10, roof: 'open', arm: 'beacon' });
      s.do({ do: 'house', kind: 'barracks', p: V(0, -9) });
    },
    (s) => {
      s.keep(2, 'square');
      s.all((q) => q.kind === 'wall', { h: 3.6 });
    },
    (s) => {
      const o = spur();
      s.towers([o[1], o[3]], { shape: 'wide', h: 6, roof: 'open', arm: 'thrower' });
    },
    (s) => {
      s.keep(3, 'square');
      for (const x of [-4, 4]) s.do({ do: 'trap', kind: 'stakes', p: V(x, 21) });
    },
  ],
  // Lady Maud Fenwick: a round timber hold on an island in her own marsh, many slim towers full of archers
  fen: [
    (s) => {
      const o = OCT(13);
      s.keep(1, 'round');
      s.ring(o, { mat: 'wood', h: 2.6, top: 'roofed' });
      s.do({ do: 'gate', p: V(0, 13), style: 'plain' });
      s.towers([o[0], o[7]], { shape: 'round', h: 6, roof: 'cone', arm: 'archers' });
      s.belt(OCT(19), G.MARSH, 2, 1.6);
    },
    (s) => {
      const o = OCT(13);
      s.towers([o[3], o[4], o[1], o[6]], { shape: 'round', h: 6, roof: 'cone', arm: 'archers' });
      s.do({ do: 'house', kind: 'barracks', p: V(0, -9) });
      s.belt(OCT(22.5), G.MARSH, 2, 1.6);
    },
    (s) => {
      const o = OCT(13);
      s.all((q) => q.kind === 'wall', { mat: 'stone' });
      s.towers([o[2], o[5]], { shape: 'round', h: 8, roof: 'cone', arm: 'crossbow' });
      s.keep(2, 'round');
    },
    (s) => {
      s.all((q) => q.kind === 'tower' && q.arm === 'archers', { h: 8, roof: 'hoarding' });
      s.towers([V(0, -13), V(13, 0), V(-13, 0)], { shape: 'round', h: 10, roof: 'cone', arm: 'crossbow' });
      s.do({ do: 'trap', kind: 'pit', p: V(0, 19) });
      s.do({ do: 'trap', kind: 'spikes', p: V(0, 23) });
    },
    (s) => {
      s.all((q) => q.kind === 'gate', { style: 'twin' });
      s.all((q) => q.kind === 'tower' && q.arm === 'archers', { h: 10 });
      s.keep(3, 'round');
      s.belt(OCT(16), G.MOAT, 0.9, 1.6);
    },
  ],
  // Lord Aldous Crag: pale, high, square and bare; stone throwers on broad towers
  crag: [
    (s) => {
      const o = box(12);
      s.keep(1, 'square');
      s.ring(o, { mat: 'stone', h: 2.6, top: 'plain' });
      s.do({ do: 'gate', p: V(0, 12), style: 'plain' });
      s.towers([o[0], o[3]], { shape: 'square', h: 6, roof: 'open', arm: 'archers' });
    },
    (s) => {
      const o = box(12);
      s.all((q) => q.kind === 'wall', { h: 3.6, top: 'battlements' });
      s.towers([o[1], o[2]], { shape: 'wide', h: 6, roof: 'open', arm: 'thrower' });
      s.do({ do: 'house', kind: 'barracks', p: V(0, -8.5) });
    },
    (s) => {
      s.all((q) => q.kind === 'gate', { style: 'twin' });
      s.keep(2, 'square');
      s.towers([V(12, 0), V(-12, 0)], { shape: 'square', h: 10, roof: 'pyramid', arm: 'crossbow' });
    },
    (s) => {
      const o = box(19, 18);
      s.ring(o, { mat: 'stone', h: 2.6, top: 'battlements' });
      s.do({ do: 'gate', p: V(0, 18), style: 'plain' });
      s.towers(o, { shape: 'square', h: 8, roof: 'open', arm: 'archers' });
    },
    (s) => {
      s.all((q) => q.kind === 'wall' && s.far(q) > 15, { h: 3.6 });
      s.towers([V(19, 0), V(-19, 0), V(0, -18)], { shape: 'wide', h: 6, roof: 'open', arm: 'thrower' });
      s.all((q) => q.kind === 'gate', { style: 'twin' });
      s.keep(3, 'square');
    },
  ],
  // Sir Rowan Vale: a broad golden court with houses, stables and gates on two sides, later a moat and drawbridges
  vale: [
    (s) => {
      const o = VALE();
      s.keep(1, 'hall');
      s.ring(o, { mat: 'stone', h: 1.8, top: 'plain' });
      s.do({ do: 'gate', p: V(0, 13), style: 'plain' });
      s.towers([o[0], o[5]], { shape: 'round', h: 4, roof: 'cone', arm: 'archers' });
      s.do({ do: 'house', kind: 'house', p: V(10, -4), angle: -PI / 2 });
      s.do({ do: 'house', kind: 'house', p: V(-10, -4), angle: PI / 2 });
      s.do({ do: 'house', kind: 'stable', p: V(-10, 3), angle: PI / 2 });
    },
    (s) => {
      const o = VALE();
      s.all((q) => q.kind === 'wall', { h: 2.6, top: 'battlements' });
      s.towers([o[1], o[4], o[2], o[3]], { shape: 'round', h: 6, roof: 'cone', arm: 'archers' });
      s.do({ do: 'house', kind: 'barracks', p: V(10, 3), angle: -PI / 2 });
    },
    (s) => {
      s.keep(2, 'hall');
      s.do({ do: 'gate', p: V(0, -13), style: 'plain' });
      s.towers([V(7, 13), V(-7, 13)], { shape: 'eight', h: 8, roof: 'cone', arm: 'crossbow' });
      s.do({ do: 'house', kind: 'market', p: V(0, -8.5) });
    },
    (s) => {
      s.all((q) => q.kind === 'gate' && s.local(q).y > 0, { style: 'bridge' });
      s.all((q) => q.kind === 'gate' && s.local(q).y < 0, { style: 'twin' });
      s.belt(OCTW(19, 17.5), G.MOAT, 1.3);
      s.towers([V(16, 0), V(-16, 0)], { shape: 'eight', h: 8, roof: 'cone', arm: 'crossbow' });
      s.do({ do: 'house', kind: 'barracks', p: V(-6, -8.5) });
    },
    (s) => {
      s.keep(3, 'hall');
      s.all((q) => q.kind === 'wall', { h: 3.6, top: 'roofed' });
      s.all((q) => q.kind === 'tower', { h: 8 });
      s.all((q) => q.kind === 'tower' && q.arm === 'archers', { roof: 'hoarding' });
    },
  ],
  // Morrec Ember: a black star of spikes, fire pots on its points, tar and stakes in front
  ember: [
    (s) => {
      const o = STAR(16, 9.5);
      s.keep(1, 'square');
      s.ring(o, { mat: 'wood', h: 1.8, top: 'plain' });
      s.do({ do: 'gate', p: FRONT, style: 'plain' });
      s.towers([o[0], o[9]], { shape: 'square', h: 4, roof: 'hoarding', arm: 'archers' });
      s.do({ do: 'trap', kind: 'spikes', p: V(3, 17) });
      s.do({ do: 'trap', kind: 'spikes', p: V(-3, 17) });
    },
    (s) => {
      const o = STAR(16, 9.5);
      s.all((q) => q.kind === 'wall', { h: 2.6 });
      s.towers([o[2], o[7], o[4], o[5]], { shape: 'square', h: 4, roof: 'pyramid', arm: 'pots' });
      s.do({ do: 'trap', kind: 'tar', p: V(0, 26) });
    },
    (s) => {
      s.all((q) => q.kind === 'wall', { mat: 'stone', top: 'battlements' });
      s.keep(2, 'square');
      const o = STAR(16, 9.5);
      s.towers([o[1], o[8]], { shape: 'eight', h: 6, roof: 'hoarding', arm: 'archers' });
      s.do({ do: 'house', kind: 'barracks', p: V(0, -8) });
      s.do({ do: 'trap', kind: 'tar', p: V(12, 13) });
      s.do({ do: 'trap', kind: 'tar', p: V(-12, 13) });
    },
    (s) => {
      const o = STAR(16, 9.5);
      s.towers([o[3], o[6]], { shape: 'eight', h: 8, roof: 'hoarding', arm: 'crossbow' });
      s.all((q) => q.kind === 'tower' && q.shape === 'square', { h: 6 });
      s.all((q) => q.kind === 'gate', { style: 'twin' });
      for (const x of [7, -7]) s.do({ do: 'trap', kind: 'spikes', p: V(x, 26) });
    },
    (s) => {
      const o = OCTW(21, 21);
      s.ring(o, { mat: 'wood', h: 2.6, top: 'plain' });
      s.do({ do: 'gate', p: V(0, 21), style: 'plain' });
      s.towers([o[0], o[7], o[2], o[5], o[3], o[4]], { shape: 'square', h: 6, roof: 'hoarding', arm: 'pots' });
      s.keep(3, 'square');
    },
  ],
};
const OCTW = (x, y) => {
  const k = 0.45;
  return [V(x * k, y), V(x, y * k), V(x, -y * k), V(x * k, -y), V(-x * k, -y), V(-x, -y * k), V(-x, y * k), V(-x * k, y)].map(half);
};
const OCT = (r) => OCTW(r, r);
const VALE = () => [V(11, 13), V(16, 6), V(16, -6), V(11, -13), V(-11, -13), V(-16, -6), V(-16, 6), V(-11, 13)];
const FRONT = V(0, 13);
// ten corners: five points; the front one is cut flat for the gate
const STAR = () => [V(5, 13), V(8, 6.5), V(17, 4.5), V(10, -3.5), V(10.5, -14), V(-10.5, -14), V(-10, -3.5), V(-17, 4.5), V(-8, 6.5), V(-5, 13)];
Site.prototype.local = function (q) {
  const x = q.p.x - this.place.p.x,
    y = q.p.y - this.place.p.y;
  return V(x * this.c - y * this.s, x * this.s + y * this.c);
};

// Brings a lord's castle up to a level. What stands stays; only the missing levels are added. -> {ok, level, odd: refused orders}
export function build_castle(w, place, style, level) {
  const s = new Site(w, w.places.get(place.id || place)),
    steps = STYLES[style || s.place.style];
  for (let k = s.place.level || 0; k < Math.min(level, 5); k++) {
    steps[k](s);
    s.place.level = k + 1;
  }
  w._edits = w._edits.filter((e) => e.place !== s.place.id);
  return { ok: !s.odd.length, level: s.place.level, odd: s.odd };
}
// Who stands on those walls at each level, as a start.
const MEN = {
  mere: { archer: [5, 4], spear: [9, 3] },
  holt: { archer: [12, 6], spear: [3, 2] },
  tor: { swords: [6, 3], spear: [3, 2] },
  fen: { archer: [10, 5], spear: [4, 3] },
  crag: { archer: [6, 3], spear: [6, 3], swords: [2, 3] },
  vale: { archer: [6, 3], spear: [6, 3], swords: [3, 3], knight: [2, 2] },
  ember: { archer: [6, 3], spear: [6, 4], swords: [4, 3] },
};
export function castle_garrison(style, level) {
  const g = { mason: 1 + (level > 2) };
  for (const k in MEN[style]) g[k] = MEN[style][k][0] + MEN[style][k][1] * (level - 1);
  return g;
}
// What the pieces of a place are worth in stone, wood and gold: take the difference before and after to know what a level costs.
export function castle_worth(w, id) {
  const v = { stone: 0, wood: 0, gold: 0 };
  for (const q of w.of_place(id))
    if (!q.dead) {
      const x = q.value();
      for (const k in v) v[k] += x[k];
    }
  return v;
}

// The old fort: a square of fallen walls. Mending it (do:'mend', place:'ruin') makes a sound small castle.
export function build_ruin(w, place, rnd) {
  const s = new Site(w, place),
    o = box(9);
  s.keep(1, 'square');
  s.ring(o, { mat: 'stone', h: 2.6, top: 'battlements' });
  s.do({ do: 'gate', p: V(0, 9), style: 'plain' });
  s.towers(o, { shape: 'square', h: 6, roof: 'open', arm: 'archers' });
  for (const q of w.of_place(place.id)) {
    const x = rnd();
    if (q.kind === 'keep' || q.kind === 'gate' || x < 0.5) {
      q.dead = true;
      q.hp = 0;
    } else q.hp = Math.round(q.hp_max * (0.15 + 0.4 * x));
  }
  w._touch(false);
}

const on_road = (w, q, land = 0) => q.tiles().some((t) => w.ground[t] === G.ROAD || w.ground[t] === G.BRIDGE);
function try_house(w, place, kind, p, angle) {
  const cmd = { do: 'house', place: place.id, kind, p, angle, free: true, force: true },
    r = w.preview(cmd);
  if (!r.ok || on_road(w, r.pieces[0])) return null;
  for (const o of w.pieces.values())
    if (o.kind === 'house' && dist(o.p, r.pieces[0].p) < 12 && kind !== 'farm' && o.sub !== 'farm' && r.pieces[0].hits(o, -0.7)) return null; // a lane between houses
  return w.do(cmd).pieces[0];
}
// A hall by the road, a well, houses round about looking at it, and fields outside.
export function build_village(w, place, rnd) {
  const seek = (kind, r0, r1, n) => {
    let made = 0;
    for (let k = 0; k < 240 && made < n; k++) {
      const a = rnd() * 2 * PI,
        r = r0 + (r1 - r0) * Math.min(1, k / 120) * rnd() + (r1 - r0) * 0.15 * rnd(),
        p = V(place.p.x + Math.sin(a) * r, place.p.y + Math.cos(a) * r),
        square = kind === 'farm' || kind === 'hall';
      const q = try_house(w, place, kind, p, square ? (Math.round(a / (PI / 2)) * PI) / 2 + PI : a + PI + (rnd() - 0.5) * 0.3);
      if (q) {
        made++;
        if (kind === 'hall') {
          place.keep = q.id;
        }
      }
    }
    return made;
  };
  seek('hall', 5, 9, 1);
  seek('well', 3, 7, 1);
  seek('house', 6, 15, 6 + Math.floor(rnd() * 4));
  seek('farm', 13, 24, 4);
  seek('mill', 12, 20, 1);
  if (rnd() < 0.6) seek('chapel', 7, 14, 1);
}
// On the big land: five homes within the line of the first palisade (start_huts in towns.js), each people in its own order, and two farms outside.
// [to the left hand of the gate, toward the gate], the road comes in along 0
const HUTS = {
  ring: [[-8, 8], [8, 8], [-11, -2], [11, -2], [0, -11]],
  rows: [[-6, 10], [6, 10], [-11, 10], [11, 10], [-11, -4]],
  spokes: [[-9, 9], [9, 9], [-9, -9], [9, -9], [12, 0]],
  grid: [[-6, 9], [-11, 9], [-6, 13], [-11, 4], [8, 9]],
  lanes: [[-5, 8], [5, 8], [-5, 13], [5, 13], [-10, 10]],
};
function first_huts(w, place) {
  const s = new Site(w, place),
    q = place.p,
    front = place.front || 0,
    fx = Math.sin(front),
    fy = Math.cos(front),
    at = (u, v) => V(q.x + u * fy + v * fx, q.y - u * fx + v * fy);
  s.keep(1, 'square');
  let left = 5;
  const homes = HUTS[HAND[place.region]?.homes] || HUTS.ring,
    more = Array.from({ length: 48 }, (_, k) => [Math.sin(k * 2.4) * (9 + (k % 4)), Math.cos(k * 2.4) * (9 + (k % 4))]);
  for (const [u, v] of [...homes, ...more]) {
    if (!left) break;
    const side = Math.abs(u) > Math.abs(v) ? (u > 0 ? -PI / 2 : PI / 2) : v > 0 ? PI : 0; // doors to the keep
    if (try_house(w, place, 'house', at(u, v), front + side)) left--;
  }
  let farms = 2;
  for (let r = 26; r < 42 && farms; r += 3)
    for (let k = 0; k < 16 && farms; k++) {
      const a = (((k % 2 ? -1 : 1) * ((k + 1) >> 1)) * PI) / 8 + PI / 2; // beside the village first
      if (try_house(w, place, 'farm', at(Math.sin(a) * r, Math.cos(a) * r), front + PI / 2)) farms--;
    }
  place.level = 1;
  return s.odd;
}
export function build_home(w, place, rnd) {
  if (w.earth) return first_huts(w, place);
  const s = new Site(w, place);
  s.keep(1, 'square');
  for (const [x, y, a] of [
    [-11, 12, PI],
    [-5, 14, PI],
    [12, 12, PI],
    [-13, 2, PI / 2],
    [13, 3, -PI / 2],
  ])
    s.do({ do: 'house', kind: 'house', p: V(x, y), angle: a });
  s.do({ do: 'house', kind: 'farm', p: V(-24, 4), angle: PI / 2 });
  s.do({ do: 'house', kind: 'farm', p: V(-24, -7), angle: PI / 2 });
  place.level = 1;
  // the woodcutter by the nearest grove
  for (let r = 24; r < 44; r += 2)
    for (let k = 0; k < 24; k++) {
      const a = (k * PI) / 12,
        p = V(place.p.x + Math.sin(a) * r, place.p.y + Math.cos(a) * r);
      if (w.yield_at('woodcutter', p) >= 0.8 && try_house(w, place, 'woodcutter', p, a + PI)) return s.odd;
    }
  return s.odd;
}

// ================================================================ the one big land: the 28 walled places, read by towns.js
// The hand of each region: how its people build in the first age. A row in CASTLES says only what is different there.
//   walls [outer, next, inner]: [mat, height at last, top]
//   tower / big: [shape, roof, height at last, arm]; big ones stand where `big_at` says, the others where `at` says:
//   gate (beside the gates) all odd even front back point notch mid (halfway along long walls) inner (corners of the inner rings) none
//   extra: buildings its people care for, in the order they come; fields: what lies outside; homes: how streets run
const T = (shape, roof, h, arm = 'archers') => [shape, roof, h, arm],
  WOOD = ['wood', 2.6, 'roofed'],
  LOW = ['wood', 1.8, 'plain'],
  STONE = ['stone', 2.6, 'battlements'],
  HIGH = ['stone', 3.6, 'battlements'],
  SEAWALL = ['stone', 1.8, 'battlements'];
export const HAND = {
  frost: {
    look: { stone: 'grey', timber: 'pine', roof: 'slate', crown: 'smooth', window: 'slit' },
    walls: [['stone', 2.6, 'roofed'], ['stone', 3.6, 'roofed']],
    tower: T('round', 'cone', 6),
    big: T('round', 'cone', 10, 'crossbow'),
    ...{ gate: 'twin', keep: 'round', homes: 'ring', extra: ['smokehouse', 'tavern', 'chapel'], fields: ['farm', 'hunter', 'pasture'] },
  },
  stone: {
    look: { stone: 'dark', timber: 'pine', roof: 'slate', crown: 'square', window: 'cross' },
    walls: [STONE, HIGH, HIGH],
    tower: T('square', 'open', 8),
    big: T('wide', 'open', 6, 'thrower'),
    ...{ gate: 'twin', keep: 'square', homes: 'rows', extra: ['smithy', 'yard', 'tavern'], fields: ['farm', 'pasture', 'farm'] },
  },
  horse: {
    look: { stone: 'honey', timber: 'oak', roof: 'straw', crown: 'smooth', window: 'arch' },
    walls: [WOOD, STONE],
    tower: T('round', 'cone', 4),
    big: T('round', 'hoarding', 8),
    ...{ gate: 'plain', keep: 'hall', homes: 'spokes', extra: ['stable', 'stable', 'market'], fields: ['pasture', 'pasture', 'farm'] },
  },
  star: {
    look: { stone: 'white', timber: 'pine', roof: 'copper', crown: 'swallow', window: 'arch' },
    walls: [HIGH, HIGH],
    tower: T('eight', 'open', 6, 'crossbow'),
    big: T('eight', 'open', 10, 'beacon'),
    ...{ gate: 'twin', keep: 'square', homes: 'grid', extra: ['market', 'scriptorium', 'well'], fields: ['farm', 'orchard', 'farm'] },
  },
  crown: {
    look: { stone: 'honey', timber: 'oak', roof: 'clay', crown: 'square', window: 'arch' },
    walls: [STONE, HIGH],
    tower: T('round', 'cone', 6),
    big: T('round', 'cone', 8, 'crossbow'),
    ...{ gate: 'twin', keep: 'hall', homes: 'lanes', extra: ['chapel', 'bakery', 'market'], fields: ['farm', 'farm', 'farm', 'orchard'] },
  },
  ember: {
    look: { stone: 'red', timber: 'black', roof: 'clay', crown: 'smooth', window: 'slit' },
    walls: [STONE, HIGH],
    tower: T('square', 'hoarding', 6),
    big: T('wide', 'open', 6, 'pots'),
    ...{ gate: 'twin', keep: 'square', homes: 'ring', extra: ['smithy', 'smithy', 'tavern'], fields: ['farm', 'orchard', 'farm'] },
  },
  fen: {
    look: { stone: 'grey', timber: 'black', roof: 'moss', crown: 'round', window: 'slit' },
    walls: [WOOD, ['stone', 2.6, 'roofed']],
    tower: T('round', 'hoarding', 6),
    big: T('round', 'cone', 10),
    ...{ gate: 'plain', keep: 'round', homes: 'lanes', extra: ['smokehouse', 'hunter', 'brewery'], fields: ['farm', 'hopfield', 'farm'] },
  },
  sea: {
    look: { stone: 'white', timber: 'oak', roof: 'copper', crown: 'swallow', window: 'lit' },
    walls: [STONE, HIGH],
    tower: T('eight', 'cone', 6),
    big: T('eight', 'open', 8, 'beacon'),
    ...{ gate: 'plain', keep: 'hall', homes: 'rows', extra: ['market', 'storehouse', 'tavern'], fields: ['farm', 'orchard'] },
  },
};
// One row for each of the 28. `is` = what one remembers it by.
export const CASTLES = {
  // ---- frost
  frost: { is: 'A crown of ten-high round towers on the mound', at: ['gate', 'odd'], big_at: ['inner'], tower: T('round', 'cone', 6) },
  rimegard: {
    is: 'A low timber sea wall between two burning beacons',
    ...{ walls: [WOOD], at: ['gate', 'front'], big_at: ['back'], big: T('round', 'open', 10, 'beacon'), tower: T('square', 'hoarding', 6), gate: 'plain' },
  },
  whalefort: {
    is: 'Four giant hoarded towers on one high wall',
    ...{ walls: [['stone', 3.6, 'roofed']], at: ['back'], big_at: ['front'], big: T('square', 'hoarding', 10, 'crossbow'), tower: T('square', 'pyramid', 4) },
  },
  // ---- stone
  stone: { is: 'Three steps of dark wall, stone throwers on the lowest', at: ['gate', 'inner', 'even'], big_at: ['odd'], tower: T('square', 'pyramid', 8) },
  firth: {
    is: 'Two small twins of eight-sided towers over the water',
    ...{ walls: [STONE, STONE], at: ['all', 'inner'], big_at: ['none'], tower: T('eight', 'cone', 6), look: { roof: 'copper', stone: 'grey' } },
  },
  greywatch: {
    is: 'Bare walls and one watch tower on every cliff corner',
    ...{ walls: [['stone', 3.6, 'plain']], at: ['gate'], big_at: ['back', 'mid'], big: T('eight', 'open', 10, 'beacon'), tower: T('square', 'open', 6, 'crossbow'), look: { stone: 'grey' } },
  },
  hammerhall: { is: 'A wide stone thrower on each corner of the bend', walls: [STONE], at: ['gate'], big_at: ['all'], tower: T('square', 'open', 6) },
  // ---- horse
  horse: { is: 'A great timber ring in a ditch, a stone court within', at: ['gate', 'all'], big_at: ['inner'], big: T('round', 'cone', 8, 'crossbow'), gate: 'bridge' },
  windhold: {
    is: 'A stone horseshoe with one row of slim lookouts to the river',
    ...{ walls: [STONE], at: ['gate'], big_at: ['back', 'even'], tower: T('eight', 'cone', 6), big: T('round', 'open', 10), look: { roof: 'clay' } },
  },
  spearfield: {
    is: 'Low banks bristling with stakes',
    ...{ walls: [LOW], at: ['point'], big_at: ['none'], tower: T('square', 'open', 4), spikes: 5 },
  },
  // ---- star
  star: { is: 'White rings, ten-high at every second corner', at: ['gate', 'even', 'inner'], big_at: ['odd'], big: T('eight', 'open', 10, 'crossbow') },
  horn: {
    is: 'A tower house over the gulf, square and pale',
    ...{ walls: [HIGH], at: ['gate'], big_at: ['back'], tower: T('square', 'open', 10), big: T('wide', 'open', 6, 'thrower'), look: { stone: 'honey' } },
  },
  saltgate: {
    is: 'A sea gate between lamps, a ditch to the land',
    ...{ walls: [STONE], at: ['gate', 'front'], big_at: ['back'], tower: T('eight', 'cone', 6), gate: 'bridge', keep: 'hall' },
  },
  duneguard: {
    is: 'A drum of eight crossbow towers on a dune',
    ...{ walls: [['stone', 1.8, 'plain'], HIGH], at: ['gate'], big_at: ['inner'], big: T('eight', 'pyramid', 8, 'crossbow'), keep: 'round' },
  },
  // ---- crown
  crown: { is: 'Red cones in pairs along the river', at: ['all', 'gate'], big_at: ['mid'], walls: [HIGH] },
  sound: {
    is: 'Two round forts that hold hands over the Sound',
    ...{ walls: [HIGH, STONE], at: ['gate', 'inner'], big_at: ['all'], big: T('round', 'cone', 6, 'crossbow'), look: { roof: 'slate' } },
  },
  swanhold: {
    is: 'White walls and copper roofs in still water',
    ...{ walls: [STONE], at: ['all'], big_at: ['gate'], tower: T('round', 'cone', 8), big: T('eight', 'cone', 10), gate: 'bridge', look: { stone: 'white', roof: 'copper', crown: 'swallow' } },
  },
  oakenshaw: {
    is: 'A ring of oak outside, a crown of stone towers inside',
    ...{ walls: [WOOD, STONE], at: ['gate', 'odd'], big_at: ['inner'], tower: T('square', 'hoarding', 6), big: T('round', 'cone', 8), gate: 'twin', look: { roof: 'straw' } },
  },
  // ---- ember
  ember: { is: 'A red star in black water, fire pots on its points', at: ['notch', 'gate'], big_at: ['point'], walls: [STONE], gate: 'bridge' },
  needle: {
    is: 'The two tallest gates of the south',
    ...{ walls: [HIGH, HIGH], at: ['inner'], big_at: ['gate'], tower: T('square', 'pyramid', 6), big: T('square', 'hoarding', 10, 'crossbow') },
  },
  blackforge: {
    is: 'A black wall with four squat furnaces of fire pots',
    ...{ walls: [HIGH], at: ['gate'], big_at: ['front', 'back'], look: { stone: 'dark', roof: 'slate' } },
  },
  emberwatch: {
    is: 'Timber gallery over timber gallery up the hill',
    ...{ walls: [WOOD, WOOD], at: ['odd', 'inner'], big_at: ['gate'], tower: T('square', 'hoarding', 6), big: T('square', 'hoarding', 8, 'pots'), spikes: 3 },
  },
  // ---- fen
  fen: { is: 'Eight great moss-roofed towers out of the marsh', at: ['mid', 'gate'], big_at: ['all'], walls: [['stone', 2.6, 'roofed']] },
  thornkeep: {
    is: 'A black palisade with its feet in the mud and thorns before it',
    ...{ walls: [WOOD], at: ['gate', 'back'], big_at: ['front'], tower: T('round', 'open', 8, 'beacon'), big: T('round', 'cone', 8), spikes: 4 },
  },
  reedhall: {
    is: 'A round hold of reed roofs in the river bend',
    ...{ walls: [WOOD], at: ['all', 'gate'], big_at: ['none'], tower: T('round', 'cone', 6), look: { roof: 'straw' } },
  },
  // ---- sea
  sea: { is: 'The long white dock under its two great lamps', at: ['gate', 'front', 'mid'], big_at: ['back'], big: T('eight', 'open', 10, 'beacon'), walls: [HIGH] },
  gullwatch: {
    is: 'One wall, one gate, and the drum above the sea',
    ...{ walls: [HIGH], at: ['front'], big_at: ['none'], tower: T('round', 'open', 8, 'crossbow'), keep: 'round' },
  },
  tidewall: {
    is: 'Two white rings, the inner one all towers',
    ...{ walls: [SEAWALL, STONE], at: ['gate'], big_at: ['inner'], tower: T('eight', 'open', 6), big: T('eight', 'cone', 6, 'crossbow'), gate: 'twin', look: { roof: 'clay' } },
  },
};
// Where the keep stands, as shares of half the width [to the left of the gate's view, toward the gate]
export const KEEP_AT = { harbour: [-0.42, 0.1], cliff: [0, -0.12], bridge: [-0.62, 0], river: [0, -0.22], star: [0, -0.1] };
