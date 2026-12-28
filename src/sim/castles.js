// The castles of the lords, the old fort, the villages and the first huts at home. All of it goes through World.do(), so every rule holds.
import { Defs } from './defs.js';
import { Piece, V, dist } from './piece.js';
import { G } from './world.js';

export const LORD_LOOK = {
  fen: { stone: 'grey', timber: 'black', roof: 'moss', crown: 'round', window: 'slit', banner: 'long', sign: 'reed', c1: 'teal', c2: 'white' },
  crag: { stone: 'white', timber: 'pine', roof: 'slate', crown: 'square', window: 'cross', banner: 'square', sign: 'tower', c1: 'violet', c2: 'white' },
  vale: { stone: 'honey', timber: 'oak', roof: 'plum', crown: 'swallow', window: 'arch', banner: 'swallow', sign: 'sun', c1: 'forest', c2: 'gold' },
  ember: { stone: 'red', timber: 'black', roof: 'clay', crown: 'smooth', window: 'slit', banner: 'pennant', sign: 'boar', c1: 'crimson', c2: 'black' },
  mere: { stone: 'white', timber: 'oak', roof: 'copper', crown: 'swallow', window: 'lit', banner: 'swallow', sign: 'fish', c1: 'sky', c2: 'navy' },
  holt: { stone: 'grey', timber: 'oak', roof: 'straw', crown: 'smooth', window: 'slit', banner: 'pennant', sign: 'star', c1: 'orange', c2: 'forest' },
  tor: { stone: 'dark', timber: 'pine', roof: 'slate', crown: 'square', window: 'cross', banner: 'square', sign: 'key', c1: 'black', c2: 'gold' },
  ruin: { stone: 'grey', timber: 'black', roof: 'straw', crown: 'smooth', banner: 'square', sign: 'key', c1: 'sand', c2: 'white' },
};

const PI = Math.PI, half = p => V(Math.round(p.x * 2) / 2, Math.round(p.y * 2) / 2);
const box = (x, y = x) => [V(x, y), V(x, -y), V(-x, -y), V(-x, y)];
const mid = (a, b, t = 0.5) => V(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);

// Turns the plan's own directions (front = +y) into the land's.
class Site {
  constructor(w, place) { this.w = w; this.place = place; this.s = Math.round(Math.sin(place.front)); this.c = Math.round(Math.cos(place.front)); this.odd = []; }
  at(p) { return V(this.place.p.x + p.x * this.c + p.y * this.s, this.place.p.y - p.x * this.s + p.y * this.c); }
  do(cmd) {
    const c = { ...cmd, place: this.place.id, free: true, force: true };
    for (const k of ['p', 'a', 'b', 'from', 'to']) if (c[k]) c[k] = this.at(c[k]);
    if (c.do === 'house' || c.do === 'tower' || c.do === 'trap') c.angle = (c.angle || 0) + this.place.front;
    const r = this.w.do(c);
    if (!r.ok) this.odd.push(`${cmd.do} ${cmd.kind || cmd.shape || cmd.style || ''} ${JSON.stringify(cmd.p || cmd.a || cmd.from || '')}: ${r.why}`);
    return r;
  }
  ring(c, set) { c.forEach((p, k) => this.do({ do: 'wall', a: p, b: c[(k + 1) % c.length], ...set })); }
  towers(ps, set) { for (const p of ps) this.do({ do: 'tower', p, ...set }); }
  belt(c, g, r, gap = 0) {               // gap: leave the front open this wide on each side, for the road
    c.forEach((p, k) => {
      const q = c[(k + 1) % c.length];
      if (!gap || p.y < 0 && q.y < 0 || (p.x < -gap && q.x < -gap) || (p.x > gap && q.x > gap)) return this.do({ do: 'paint', g, from: p, to: q, r });
      const cut = x => mid(p, q, (x - p.x) / (q.x - p.x)), far = gap + r;
      const [l, h] = p.x < q.x ? [p, q] : [q, p];
      if (l.x < -far) this.do({ do: 'paint', g, from: l, to: cut(-far), r });
      if (h.x > far) this.do({ do: 'paint', g, from: cut(far), to: h, r });
    });
  }
  keep(stage, sub) {
    const w = this.w, pl = this.place, old = w.pieces.get(pl.keep);
    if (old) { if (old.stage < stage || old.sub !== sub) this.do({ do: 'keep', stage: Math.max(stage, old.stage), style: sub }); return; }
    const k = new Piece();
    Object.assign(k, { n: w.N, kind: 'keep', sub, stage, p: { ...pl.p }, angle: pl.front, id: w._next++, place: pl.id });
    w._swap([], [k.fit()]);
    pl.keep = k.id;
    w._touch(false);
  }
  // changes every standing piece that fits, one order for all
  all(test, set) {
    const ids = this.w.of_place(this.place.id).filter(q => !q.dead && test(q)).map(q => q.id);
    for (const id of ids) if (this.w.pieces.has(id)) this.do({ do: 'change', id, set });
  }
  far(q) { return dist(q.p, this.place.p); }
}

// ---- five levels of each style. Every level only adds or betters.
const lodge = () => [V(9,12), V(18,0), V(8,-13), V(-8,-13), V(-18,0), V(-9,12)];
const spur = () => [V(9,15), V(11,-7), V(0,-17), V(-11,-7), V(-9,15)];
const STYLES = {
  // A long quay with a market and two water gates.
  mere: [
    s => { s.keep(1, 'hall'); s.ring(box(17,10), { mat: 'stone', h: 1.8, top: 'battlements' }); s.do({ do: 'gate', p: V(0,10), style: 'bridge' }); s.do({ do: 'house', kind: 'market', p: V(10,0) }); s.belt(box(21,14), G.MOAT, 1.2); },
    s => { s.towers(box(17,10), { shape: 'eight', h: 6, roof: 'cone', arm: 'archers' }); s.do({ do: 'gate', p: V(0,-10), style: 'bridge' }); },
    s => { s.keep(2, 'hall'); s.all(q => q.kind === 'wall', { h: 2.6 }); s.do({ do: 'house', kind: 'storehouse', p: V(-10,0) }); },
    s => { s.towers([V(17,0), V(-17,0)], { shape: 'eight', h: 8, roof: 'open', arm: 'beacon' }); },
    s => { s.keep(3, 'hall'); s.all(q => q.arm === 'archers', { h: 8, arm: 'crossbow' }); },
  ],
  // A timber hunting lodge with long wings and concealed pits in the approaches.
  holt: [
    s => { const o = lodge(); s.keep(1, 'round'); s.ring(o, { mat: 'wood', h: 2.6, top: 'roofed' }); s.do({ do: 'gate', p: V(0,12), style: 'plain' }); s.towers([o[1],o[4]], { shape: 'square', h: 8, roof: 'hoarding', arm: 'archers' }); },
    s => { const o = lodge(); s.towers([o[0],o[5]], { shape: 'square', h: 6, roof: 'hoarding', arm: 'archers' }); for (const x of [-6,6]) s.do({ do: 'trap', kind: 'pit', p: V(x,18) }); },
    s => { s.keep(2, 'round'); s.towers(lodge().slice(2,4), { shape: 'square', h: 8, roof: 'hoarding', arm: 'archers' }); },
    s => { s.all(q => q.kind === 'tower', { h: 10 }); s.all(q => q.kind === 'gate', { style: 'twin' }); },
    s => { s.keep(3, 'round'); s.all(q => q.kind === 'wall', { mat: 'stone', h: 3.6 }); s.do({ do: 'trap', kind: 'pit', p: V(0,22) }); },
  ],
  // Narrow stone spur, broad shoulders and a beacon on the rear point.
  tor: [
    s => { const o = spur(); s.keep(1, 'square'); s.ring(o, { mat: 'stone', h: 2.6, top: 'battlements' }); s.do({ do: 'gate', p: V(0,15), style: 'twin' }); s.towers([o[0],o[4]], { shape: 'wide', h: 6, roof: 'open', arm: 'crossbow' }); },
    s => { s.towers([spur()[2]], { shape: 'eight', h: 10, roof: 'open', arm: 'beacon' }); s.do({ do: 'house', kind: 'barracks', p: V(0,-9) }); },
    s => { s.keep(2, 'square'); s.all(q => q.kind === 'wall', { h: 3.6 }); },
    s => { const o = spur(); s.towers([o[1],o[3]], { shape: 'wide', h: 6, roof: 'open', arm: 'thrower' }); },
    s => { s.keep(3, 'square'); for (const x of [-4,4]) s.do({ do: 'trap', kind: 'stakes', p: V(x,21) }); },
  ],
  // Lady Maud Fenwick: a round timber hold on an island in her own marsh, many slim towers full of archers
  fen: [
    s => { const o = OCT(13); s.keep(1, 'round'); s.ring(o, { mat: 'wood', h: 2.6, top: 'roofed' }); s.do({ do: 'gate', p: V(0, 13), style: 'plain' }); s.towers([o[0], o[7]], { shape: 'round', h: 6, roof: 'cone', arm: 'archers' }); s.belt(OCT(19), G.MARSH, 2, 1.6); },
    s => { const o = OCT(13); s.towers([o[3], o[4], o[1], o[6]], { shape: 'round', h: 6, roof: 'cone', arm: 'archers' }); s.do({ do: 'house', kind: 'barracks', p: V(0, -9) }); s.belt(OCT(22.5), G.MARSH, 2, 1.6); },
    s => { const o = OCT(13); s.all(q => q.kind === 'wall', { mat: 'stone' }); s.towers([o[2], o[5]], { shape: 'round', h: 8, roof: 'cone', arm: 'crossbow' }); s.keep(2, 'round'); },
    s => { s.all(q => q.kind === 'tower' && q.arm === 'archers', { h: 8, roof: 'hoarding' }); s.towers([V(0, -13), V(13, 0), V(-13, 0)], { shape: 'round', h: 10, roof: 'cone', arm: 'crossbow' }); s.do({ do: 'trap', kind: 'pit', p: V(0, 19) }); s.do({ do: 'trap', kind: 'spikes', p: V(0, 23) }); },
    s => { s.all(q => q.kind === 'gate', { style: 'twin' }); s.all(q => q.kind === 'tower' && q.arm === 'archers', { h: 10 }); s.keep(3, 'round'); s.belt(OCT(16), G.MOAT, 0.9, 1.6); },
  ],
  // Lord Aldous Crag: pale, high, square and bare; stone throwers on broad towers
  crag: [
    s => { const o = box(12); s.keep(1, 'square'); s.ring(o, { mat: 'stone', h: 2.6, top: 'plain' }); s.do({ do: 'gate', p: V(0, 12), style: 'plain' }); s.towers([o[0], o[3]], { shape: 'square', h: 6, roof: 'open', arm: 'archers' }); },
    s => { const o = box(12); s.all(q => q.kind === 'wall', { h: 3.6, top: 'battlements' }); s.towers([o[1], o[2]], { shape: 'wide', h: 6, roof: 'open', arm: 'thrower' }); s.do({ do: 'house', kind: 'barracks', p: V(0, -8.5) }); },
    s => { s.all(q => q.kind === 'gate', { style: 'twin' }); s.keep(2, 'square'); s.towers([V(12, 0), V(-12, 0)], { shape: 'square', h: 10, roof: 'pyramid', arm: 'crossbow' }); },
    s => { const o = box(19, 18); s.ring(o, { mat: 'stone', h: 2.6, top: 'battlements' }); s.do({ do: 'gate', p: V(0, 18), style: 'plain' }); s.towers(o, { shape: 'square', h: 8, roof: 'open', arm: 'archers' }); },
    s => { s.all(q => q.kind === 'wall' && s.far(q) > 15, { h: 3.6 }); s.towers([V(19, 0), V(-19, 0), V(0, -18)], { shape: 'wide', h: 6, roof: 'open', arm: 'thrower' }); s.all(q => q.kind === 'gate', { style: 'twin' }); s.keep(3, 'square'); },
  ],
  // Sir Rowan Vale: a broad golden court with houses, stables and gates on two sides, later a moat and drawbridges
  vale: [
    s => { const o = VALE(); s.keep(1, 'hall'); s.ring(o, { mat: 'stone', h: 1.8, top: 'plain' }); s.do({ do: 'gate', p: V(0, 13), style: 'plain' }); s.towers([o[0], o[5]], { shape: 'round', h: 4, roof: 'cone', arm: 'archers' }); s.do({ do: 'house', kind: 'house', p: V(10, -4), angle: -PI / 2 }); s.do({ do: 'house', kind: 'house', p: V(-10, -4), angle: PI / 2 }); s.do({ do: 'house', kind: 'stable', p: V(-10, 3), angle: PI / 2 }); },
    s => { const o = VALE(); s.all(q => q.kind === 'wall', { h: 2.6, top: 'battlements' }); s.towers([o[1], o[4], o[2], o[3]], { shape: 'round', h: 6, roof: 'cone', arm: 'archers' }); s.do({ do: 'house', kind: 'barracks', p: V(10, 3), angle: -PI / 2 }); },
    s => { s.keep(2, 'hall'); s.do({ do: 'gate', p: V(0, -13), style: 'plain' }); s.towers([V(7, 13), V(-7, 13)], { shape: 'eight', h: 8, roof: 'cone', arm: 'crossbow' }); s.do({ do: 'house', kind: 'market', p: V(0, -8.5) }); },
    s => { s.all(q => q.kind === 'gate' && s.local(q).y > 0, { style: 'bridge' }); s.all(q => q.kind === 'gate' && s.local(q).y < 0, { style: 'twin' }); s.belt(OCTW(19, 17.5), G.MOAT, 1.3); s.towers([V(16, 0), V(-16, 0)], { shape: 'eight', h: 8, roof: 'cone', arm: 'crossbow' }); s.do({ do: 'house', kind: 'barracks', p: V(-6, -8.5) }); },
    s => { s.keep(3, 'hall'); s.all(q => q.kind === 'wall', { h: 3.6, top: 'roofed' }); s.all(q => q.kind === 'tower', { h: 8 }); s.all(q => q.kind === 'tower' && q.arm === 'archers', { roof: 'hoarding' }); },
  ],
  // Morrec Ember: a black star of spikes, fire pots on its points, tar and stakes in front
  ember: [
    s => { const o = STAR(16, 9.5); s.keep(1, 'square'); s.ring(o, { mat: 'wood', h: 1.8, top: 'plain' }); s.do({ do: 'gate', p: FRONT, style: 'plain' }); s.towers([o[0], o[9]], { shape: 'square', h: 4, roof: 'hoarding', arm: 'archers' }); s.do({ do: 'trap', kind: 'spikes', p: V(3, 17) }); s.do({ do: 'trap', kind: 'spikes', p: V(-3, 17) }); },
    s => { const o = STAR(16, 9.5); s.all(q => q.kind === 'wall', { h: 2.6 }); s.towers([o[2], o[7], o[4], o[5]], { shape: 'square', h: 4, roof: 'pyramid', arm: 'pots' }); s.do({ do: 'trap', kind: 'tar', p: V(0, 26) }); },
    s => { s.all(q => q.kind === 'wall', { mat: 'stone', top: 'battlements' }); s.keep(2, 'square'); const o = STAR(16, 9.5); s.towers([o[1], o[8]], { shape: 'eight', h: 6, roof: 'hoarding', arm: 'archers' }); s.do({ do: 'house', kind: 'barracks', p: V(0, -8) }); s.do({ do: 'trap', kind: 'tar', p: V(12, 13) }); s.do({ do: 'trap', kind: 'tar', p: V(-12, 13) }); },
    s => { const o = STAR(16, 9.5); s.towers([o[3], o[6]], { shape: 'eight', h: 8, roof: 'hoarding', arm: 'crossbow' }); s.all(q => q.kind === 'tower' && q.shape === 'square', { h: 6 }); s.all(q => q.kind === 'gate', { style: 'twin' }); for (const x of [7, -7]) s.do({ do: 'trap', kind: 'spikes', p: V(x, 26) }); },
    s => { const o = OCTW(21, 21); s.ring(o, { mat: 'wood', h: 2.6, top: 'plain' }); s.do({ do: 'gate', p: V(0, 21), style: 'plain' }); s.towers([o[0], o[7], o[2], o[5], o[3], o[4]], { shape: 'square', h: 6, roof: 'hoarding', arm: 'pots' }); s.keep(3, 'square'); },
  ],
};
const OCTW = (x, y) => { const k = 0.45; return [V(x * k, y), V(x, y * k), V(x, -y * k), V(x * k, -y), V(-x * k, -y), V(-x, -y * k), V(-x, y * k), V(-x * k, y)].map(half); };
const OCT = r => OCTW(r, r);
const VALE = () => [V(11, 13), V(16, 6), V(16, -6), V(11, -13), V(-11, -13), V(-16, -6), V(-16, 6), V(-11, 13)];
const FRONT = V(0, 13);
// ten corners: five points; the front one is cut flat for the gate
const STAR = () => [V(5, 13), V(8, 6.5), V(17, 4.5), V(10, -3.5), V(10.5, -14), V(-10.5, -14), V(-10, -3.5), V(-17, 4.5), V(-8, 6.5), V(-5, 13)];
Site.prototype.local = function (q) { const x = q.p.x - this.place.p.x, y = q.p.y - this.place.p.y; return V(x * this.c - y * this.s, x * this.s + y * this.c); };

// Brings a lord's castle up to a level. What stands stays; only the missing levels are added. -> {ok, level, odd: refused orders}
export function build_castle(w, place, style, level) {
  const s = new Site(w, w.places.get(place.id || place)), steps = STYLES[style || s.place.style];
  for (let k = s.place.level || 0; k < Math.min(level, 5); k++) { steps[k](s); s.place.level = k + 1; }
  w._edits = w._edits.filter(e => e.place !== s.place.id);
  return { ok: !s.odd.length, level: s.place.level, odd: s.odd };
}
// Who stands on those walls at each level, as a start.
const MEN = { mere: { archer: [5, 4], spear: [9, 3] }, holt: { archer: [12, 6], spear: [3, 2] }, tor: { swords: [6, 3], spear: [3, 2] }, fen: { archer: [10, 5], spear: [4, 3] }, crag: { archer: [6, 3], spear: [6, 3], swords: [2, 3] }, vale: { archer: [6, 3], spear: [6, 3], swords: [3, 3], knight: [2, 2] }, ember: { archer: [6, 3], spear: [6, 4], swords: [4, 3] } };
export function castle_garrison(style, level) { const g = { mason: 1 + (level > 2) }; for (const k in MEN[style]) g[k] = MEN[style][k][0] + MEN[style][k][1] * (level - 1); return g; }
// What the pieces of a place are worth in stone, wood and gold: take the difference before and after to know what a level costs.
export function castle_worth(w, id) {
  const v = { stone: 0, wood: 0, gold: 0 };
  for (const q of w.of_place(id)) if (!q.dead) { const x = q.value(); for (const k in v) v[k] += x[k]; }
  return v;
}

// The old fort: a square of fallen walls. Mending it (do:'mend', place:'ruin') makes a sound small castle.
export function build_ruin(w, place, rnd) {
  const s = new Site(w, place), o = box(9);
  s.keep(1, 'square');
  s.ring(o, { mat: 'stone', h: 2.6, top: 'battlements' }); s.do({ do: 'gate', p: V(0, 9), style: 'plain' });
  s.towers(o, { shape: 'square', h: 6, roof: 'open', arm: 'archers' });
  for (const q of w.of_place(place.id)) {
    const x = rnd();
    if (q.kind === 'keep' || q.kind === 'gate' || x < 0.5) { q.dead = true; q.hp = 0; } else q.hp = Math.round(q.hp_max * (0.15 + 0.4 * x));
  }
  w._touch(false);
}

const on_road = (w, q, land = 0) => q.tiles().some(t => w.ground[t] === G.ROAD || w.ground[t] === G.BRIDGE);
function try_house(w, place, kind, p, angle) {
  const cmd = { do: 'house', place: place.id, kind, p, angle, free: true, force: true }, r = w.preview(cmd);
  if (!r.ok || on_road(w, r.pieces[0])) return null;
  for (const o of w.pieces.values()) if (o.kind === 'house' && dist(o.p, r.pieces[0].p) < 12 && kind !== 'farm' && o.sub !== 'farm' && r.pieces[0].hits(o, -0.7)) return null;       // a lane between houses
  return w.do(cmd).pieces[0];
}
// A hall by the road, a well, houses round about looking at it, and fields outside.
export function build_village(w, place, rnd) {
  const seek = (kind, r0, r1, n) => {
    let made = 0;
    for (let k = 0; k < 240 && made < n; k++) {
      const a = rnd() * 2 * PI, r = r0 + (r1 - r0) * Math.min(1, k / 120) * rnd() + (r1 - r0) * 0.15 * rnd(), p = V(place.p.x + Math.sin(a) * r, place.p.y + Math.cos(a) * r), square = kind === 'farm' || kind === 'hall';
      const q = try_house(w, place, kind, p, square ? Math.round(a / (PI / 2)) * PI / 2 + PI : a + PI + (rnd() - 0.5) * 0.3);
      if (q) { made++; if (kind === 'hall') { place.keep = q.id; } }
    }
    return made;
  };
  seek('hall', 5, 9, 1); seek('well', 3, 7, 1); seek('house', 6, 15, 6 + Math.floor(rnd() * 4)); seek('farm', 13, 24, 4); seek('mill', 12, 20, 1);
  if (rnd() < 0.6) seek('chapel', 7, 14, 1);
}
export function build_home(w, place, rnd) {
  const s = new Site(w, place);
  s.keep(1, 'square');
  for (const [x, y, a] of [[-11, 12, PI], [-5, 14, PI], [12, 12, PI], [-13, 2, PI / 2], [13, 3, -PI / 2]]) s.do({ do: 'house', kind: 'house', p: V(x, y), angle: a });
  s.do({ do: 'house', kind: 'farm', p: V(-24, 4), angle: PI / 2 }); s.do({ do: 'house', kind: 'farm', p: V(-24, -7), angle: PI / 2 });
  place.level = 1;
  // the woodcutter by the nearest grove
  for (let r = 24; r < 44; r += 2) for (let k = 0; k < 24; k++) { const a = k * PI / 12, p = V(place.p.x + Math.sin(a) * r, place.p.y + Math.cos(a) * r); if (w.yield_at('woodcutter', p) >= 0.8 && try_house(w, place, 'woodcutter', p, a + PI)) return s.odd; }
  return s.odd;
}
