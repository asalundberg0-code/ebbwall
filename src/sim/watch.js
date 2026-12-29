// The soldiers at home: who stands on the walls and who rests, and what their bows do to an enemy who comes too near.
// watch_share(c, place): who is up and who is down now, a pure count from the garrison and the walls. The picture (view/guards.js) draws it.
// shoot_second(c): once a second from the campaign. No dice: a part of a man is kept in the army until it is a whole one.
import { of_place } from './walls.js';
import { Defs } from './defs.js';
import { vet_drop } from './war.js';
import { seat_id } from './seat.js';
import { arm_of } from './forts.js';
import { see_k } from './sky.js';
import { later_foot } from './units.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  V = (x, y) => ({ x, y });
const count = (u) => {
  let n = 0;
  for (const k in u) if (u[k] > 0) n += u[k];
  return n;
};
export const BOWS = ['archer', 'crossbow', 'bowman', ...later_foot('shot', 'line', 'pierce')],
  POLES = ['spear', 'pike', 'footman', 'militia', ...later_foot('hunter')],
  SWORDS = ['swords', 'armoured', 'raider', 'guard', ...later_foot('assault')];
export const WATCH = {
  bows: 2 / 3,
  poles: 1 / 4,
  foot: 1 / 2, // in peace two of three bows and one of four spears are up; with an enemy in sight every bow and half the foot
  hit: 0.005,
  most: 12,
  share: 0.25, // men lost to one bow in a second, how many bows count, and at most this part of the army as it came
  arm: { thrower: 4, crossbow: 3 }, // a machine on a tower counts as so many bows
  range: 12,
  new_t: 240,
  step: 2.5,
  sight: 14,
};
export const HOLDS = { site: 4, village: 6, castle: 12, share: 0.3 }; // how many stay to hold what you took, and at most this part of the army
export const WATCH_FACT = { bow: Math.round(WATCH.range + Defs.WALL_H.normal.h * Defs.HEIGHT_REACH) };
// The walls, towers and gates of a place: how many stand on each and how far they shoot. Kept until something is built.
export function fort_of(c, pl) {
  const M = (c._forts ||= new Map()),
    key = c.land.plan_rev,
    o = M.get(pl.id);
  if (o && o.key === key) return o;
  const F = { key, list: [], places: 0, len: 0, far: 0 };
  for (const q of of_place(c.land, pl.id)) {
    if (q.place !== pl.id || (q.kind !== 'wall' && q.kind !== 'tower' && q.kind !== 'gate')) continue;
    let n = 0,
      r = WATCH.range + q.h * Defs.HEIGHT_REACH,
      arm = 0;
    if (q.kind === 'wall') {
      n = Math.floor(q.w / Defs.POST_GAP);
      F.len += q.w;
    } else if (q.kind === 'gate') {
      n = Defs.GATE[q.sub]?.places || 3;
      F.len += q.w;
    } else {
      r += 1;
      F.len += q.w;
      if (q.arm && q.arm !== 'archers') {
        arm = WATCH.arm[q.arm] || 0;
        if (arm) r = Defs.ARM[arm_of(q)].range + q.h * Defs.HEIGHT_REACH * 0.5;
      } else n = Math.max(2, Math.min(8, (Defs.TOWER[q.shape]?.places || 4) + (Defs.ROOF[q.roof]?.places || 0)));
    }
    if (!n && !arm) continue;
    F.list.push({ q, n, r, arm, min: (arm && Defs.ARM[arm_of(q)].min) || 0 });
    F.places += n;
    F.far = Math.max(F.far, dist(q.p, pl.p) + q.w / 2 + r);
  }
  if (F.len < 12) {
    F.list = [];
    F.places = F.far = 0;
  }
  M.set(pl.id, F);
  return F;
}
const places_of = (F) => {
  let n = 0;
  for (const x of F.list) if (!x.q.dead) n += x.n;
  return n;
}; // on walls that still stand
const enough = (a) => a.shot_n >= Math.max(1, Math.floor(a.shot_of * WATCH.share));
// darkness, mist and rain shorten a shot
export const sight_k = (c, p) => (c.night ? 0.8 : 1) * (c.full ? see_k(c, p) : c.weather === 'mist' ? 0.7 : c.weather === 'rain' ? 0.88 : 1);
// what can shoot at this point: {n: places for bows, arm: machines, counted as bows}
export function reach_at(c, pl, p, pad = 0, k = sight_k(c, pl.p)) {
  const F = fort_of(c, pl),
    o = { n: 0, arm: 0 };
  if (!F.list.length || dist(p, pl.p) > F.far + pad) return o;
  for (const x of F.list) {
    if (x.q.dead) continue;
    const d = x.q.dist(p);
    if (d > x.r * k + pad || (x.min && !pad && d < x.min)) continue;
    if (x.arm) o.arm += x.arm;
    else o.n += x.n;
  }
  return o;
}
const clear = (c, pl, p, pad) => {
  const o = reach_at(c, pl, p, pad, 1);
  return !o.n && !o.arm;
};
// Does somebody at p stand before this place? A great city is wider than a small one: just out of bowshot of its walls counts too.
export function before(c, pl, p) {
  return dist(p, pl.p) < pl.rim + 9 || !clear(c, pl, p, WATCH.step + 5);
}
export function foe_near(c, pl) {
  if (!pl.owner) return false;
  const far = Math.max(32, fort_of(c, pl).far + WATCH.sight);
  for (const a of c.armies.values())
    if (!a.fight && !a.sea && (pl.owner !== 'you' || a.seen) && !(a.safe > c.t) && foes(c, pl, a) && dist(a.p, pl.p) < far) return true;
  return false;
}
const COMES = new Set(['storm', 'siege', 'surround', 'raid']);
const foes = (c, pl, a) =>
  a.owner !== pl.owner && !!a.owner && (c.hostile(a.owner, pl.owner) || (a.order?.place === pl.id && COMES.has(a.order.do) && a.owner !== pl.owner));
// {alarm, up: {kind: n}, down: {kind: n}, bows: how many bows are up}
export function watch_share(c, pl, alarm = foe_near(c, pl)) {
  const G = pl.garrison || {},
    up = {},
    down = {};
  let left = places_of(fort_of(c, pl)),
    bows = 0;
  const go = (k, part) => {
    const n = Math.max(0, Math.floor(G[k] || 0)),
      m = Math.min(left, Math.ceil(n * part - 1e-9));
    if (m > 0) {
      up[k] = m;
      left -= m;
    }
    if (n > m) down[k] = n - m;
    return m;
  };
  for (const k of BOWS) bows += go(k, alarm ? 1 : WATCH.bows);
  for (const k of POLES) go(k, alarm ? WATCH.foot : WATCH.poles);
  for (const k of SWORDS) go(k, alarm ? WATCH.foot : 0);
  for (const k in G) if (!(k in up) && !(k in down) && G[k] > 0) down[k] = Math.floor(G[k]);
  return { alarm, up, down, bows };
}
export const watch_words = (c, pl) => {
  if (!places_of(fort_of(c, pl))) return count(pl.garrison) ? 'There is no wall to stand on here. Your soldiers stay on the ground.' : '';
  const w = watch_share(c, pl),
    u = count(w.up),
    d = count(w.down);
  if (!u && !d) return '';
  return w.alarm
    ? `Enemies are near. ${u} ${u === 1 ? 'is' : 'are'} on the walls and ${d} ${d === 1 ? 'waits' : 'wait'} below.`
    : `${u} on the walls, ${d} at rest. When an enemy comes, all archers go up by themselves.`;
};

// ---------------------------------------------------------------- they shoot
export function shoot_second(c) {
  const V_ = (c._volley ||= new Map());
  if (V_.size) V_.clear();
  let k = -1;
  for (const pl of c._list()) {
    const you = pl.owner === 'you';
    if (!pl.owner || pl.owner === 'robbers') continue;
    const G = pl.garrison;
    let F = null,
      bows = -1;
    for (const a of c.armies.values()) {
      if (a.sea || a.owner === pl.owner || (!you && a.owner !== 'you') || a.fight || a.safe > c.t || (you ? !a.seen : a.hid)) continue;
      F ||= fort_of(c, pl);
      if (!F.list.length) break;
      if (dist(a.p, pl.p) > F.far || !foes(c, pl, a)) continue;
      if (bows < 0) {
        if (c.fights.some((f) => f.place === pl.id)) break;
        bows = 0;
        if (!count(G)) break;
        for (const x of BOWS) bows += G[x] || 0;
      }
      if (k < 0) k = sight_k(c, pl.p);
      const at = reach_at(c, pl, a.p, 0, k),
        n = Math.min(WATCH.most, bows, at.n),
        m = n + Math.min(WATCH.most, at.arm);
      if (m > 0) {
        if (!(a.shot_t > c.t - WATCH.new_t)) {
          a.shot_f = 0;
          a.shot_n = 0;
          a.shot_of = count(a.units);
          a.shot_at = '|';
        }
        const off = back_off(c, pl, a);
        hit(c, pl, a, m, n, off);
        if (!c.armies.has(a.id)) continue;
        V_.set(pl.id, { army: a.id, n, arm: at.arm, t: c.t });
      }
    }
  }
}
function hit(c, pl, a, m, n, off) {
  a.shot_t = c.t;
  if (!a.shot_at.includes(`|${pl.id}|`)) {
    // each place tells it once
    a.shot_at += pl.id + '|';
    const who = a.owner === 'robbers' ? 'the robbers' : `${c.who(a.owner)}'s men`,
      by = n ? 'archers' : 'machines';
    if (pl.owner === 'you')
      c.tell('shoot', `Your ${by} on the wall${pl.id === seat_id(c) ? '' : ' of ' + pl.name} are shooting at ${who}.`, a.p, 'good');
    else
      c.tell(
        'shoot',
        `The ${by} of ${pl.name} are shooting at ${a.name}. ${off ? 'They step back out of reach.' : 'They are too near its walls.'}`,
        a.p,
        'warn',
      );
  }
  if (enough(a)) return;
  a.shot_f += m * WATCH.hit;
  if (a.shot_f < 1) return;
  a.shot_f -= 1;
  a.shot_n++;
  let best = '',
    bv = 0;
  for (const x in a.units) {
    const v = a.units[x] * (x === 'knight' || x === 'armoured' || x === 'swords' || x === 'guard' ? 0.4 : 1);
    if (v > bv) {
      bv = v;
      best = x;
    }
  }
  if (!best) return;
  vet_drop(a, { [best]: 1 });
  a.units[best]--;
  if (!a.units[best]) delete a.units[best];
  if (!count(a.units)) c._end_army(a);
}
// Nobody stands still under fire: they step out of reach. Raiders who have lost a quarter go home.
function back_off(c, pl, a) {
  const o = a.order || {};
  if (o.do === 'raid' && !a.path.length) {
    if (a.owner !== 'you' && enough(a)) {
      if (pl.owner === 'you') c.tell('shoot', `${c.who(a.owner)}'s men have had enough of your ${c.age < 3 ? 'arrows' : 'fire'} and run for home.`, a.p, 'good');
      c._home(a);
    }
    return;
  }
  if (a.path.length || a.follow || a.out_t > c.t || o.do === 'home' || o.do === 'night') return;
  a.out_t = c.t + 12;
  const p = clear_spot(c, pl, a);
  if (!p) {
    if (a.owner !== 'you' && a.owner !== 'robbers' && o.do === 'camp' && !o.wish) c._home(a);
    return false;
  }
  const way = c.way(a.p, p, a.owner);
  if (way.blocked || !way.length) return false; // walls in between
  a.path = way;
  if (a.blocked) a.blocked = 0;
  a.camp = false;
  a.step = 1;
  if (o.p) o.p = V(p.x, p.y);
  if (a.owner === 'you' && o.do === 'camp' && !o.wish) o.why = `They stepped back from the ${c.age < 3 ? 'arrows' : 'fire'} of ${pl.name} and wait for your next order.`;
  return true;
}
function clear_spot(c, pl, a) {
  const nav = c.land.ways(),
    on = nav.reach(c.land.bridge),
    out = Math.atan2(a.p.x - pl.p.x, a.p.y - pl.p.y),
    H = c.land.HALF - 6;
  for (let r = 3; r < 60; r += 3)
    for (let i = 0; i < 12; i++) {
      const g = out + ((i + 1) >> 1) * (i % 2 ? -1 : 1) * 0.52,
        p = V(a.p.x + Math.sin(g) * r, a.p.y + Math.cos(g) * r);
      if (Math.abs(p.x) > H || Math.abs(p.y) > H || !clear(c, pl, p, WATCH.step)) continue;
      if (a.order?.do === 'surround' && !before(c, pl, p)) continue; // still around the place
      const t = c.land.tile(p);
      if (nav.walkable(t) && on[t]) return p;
    }
  return null;
}
// An army that goes to camp or to surround halts before the arrows reach it.
export function stand_off(c, a, pl) {
  if (!a.path.length || !fort_of(c, pl).list.length || !clear(c, pl, a.p, WATCH.step)) return;
  const wide = fort_of(c, pl).far + WATCH.step;
  let from = a.p;
  for (let i = 0; i < a.path.length; i++) {
    const to = a.path[i],
      d = dist(from, to),
      n = Math.ceil(d);
    if (dist(from, pl.p) - d > wide) {
      from = to; // all of this stretch is out of reach
      continue;
    }
    for (let k = 1; k <= n; k++)
      if (!clear(c, pl, V(from.x + ((to.x - from.x) * k) / n, from.y + ((to.y - from.y) * k) / n), WATCH.step)) {
        a.path.length = i;
        if (a.blocked) a.blocked = 0;
        if (k > 1) a.path.push(V(from.x + ((to.x - from.x) * (k - 1)) / n, from.y + ((to.y - from.y) * (k - 1)) / n));
        return;
      }
    from = to;
  }
}

// ---------------------------------------------------------------- an army that waits says why
export function why_waits(c, a) {
  const o = a.order || {};
  if (a.fight || a.path.length || o.do !== 'camp') return '';
  if (o.wish) return 'Walls bar their way. They go on as soon as a gate opens.';
  if (o.why) return o.why;
  const pl = o.place && c.places.get(o.place);
  if (a.making) return 'They build siege machines here.';
  if (pl && pl.owner === a.owner) return `${pl.name} is yours. They wait for your next order.`;
  if (pl) return `They wait beside ${pl.name}.`;
  return 'They wait for your next order.';
}
