// What the maps and the quick jumps ask the campaign. Nothing in here changes it. Every number comes from the rules it stands beside.
import { Defs } from './defs.js';
import { known, heads } from './war.js';
import { NEAR } from './campaign.js';

const C = Defs.CITY, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const WIND = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];

// How long the way takes: the same speed as on the land, asked again as the ground changes. pts begins where they stand.
export function march_time(c, a, pts) {
  let t = 0;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1], q = pts[i], d = dist(p, q), n = Math.max(1, Math.ceil(d / 4));
    for (let k = 0; k < n; k++) { const u = (k + .5) / n; t += d / n / Math.max(.1, c.speed_of({ ...a, p: { x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u } })); }
  }
  return t;
}
// The way an army of yours would take to a place, an army or a point: {pts, len, time}; null = there is no way
export function route(c, a, to) {
  const at = to.kind ? c.gate_of(to, a.p, a.owner) : to.units ? to.p : to, pts = c.land.road_path(a.p, at, a.owner);
  if (!pts.length) return dist(a.p, at) < 6 ? { pts: [a.p, at], len: dist(a.p, at), time: 0 } : null;
  return { pts, len: pts.len, time: march_time(c, a, pts) };
}
export const left_of = (c, a) => a.path?.length ? march_time(c, a, [a.p, ...a.path]) : 0;

// a time in the words of the land
export function hours(s) {
  const h = s / C.day * 24, d = Math.round(h / 12) / 2;
  if (h < 1) return 'less than an hour'; if (h < 30) return `${Math.round(h)} ${Math.round(h) === 1 ? 'hour' : 'hours'}`;
  return `${d} days`;
}
// the same for whoever looks at the clock on the wall, at the speed the game runs now
export function real(s, speed = 1) { const t = s / speed; return t < 90 ? `${Math.max(5, Math.round(t / 5) * 5)} seconds` : `${Math.round(t / 30) / 2} minutes`.replace(/^1 minutes/, '1 minute'); }

export const heading = (a, b) => WIND[((Math.round(Math.atan2(b.y - a.y, b.x - a.x) / (Math.PI / 4)) % 8) + 8) % 8];
// where a marching army looks: the next steps of its way, which everybody who sees it can see
export function faces(a) { if (!a.path?.length || a.camp || a.fight) return null; let p = a.path[0]; for (const q of a.path) { p = q; if (dist(q, a.p) > 6) break; } return dist(p, a.p) < .01 ? null : p; }

// Do you know of them at all? The same answer as on the land.
export const in_view = a => a.owner === 'you' || !!a.seen;
export const strength = (c, t) => { const K = known(c, t); return { ...K, words: K.sure ? K.n ? `${K.n} ${K.n === 1 ? 'man' : 'men'}` : 'nobody' : heads(K.n), short: K.n ? K.sure ? String(K.n) : `~${K.n}` : '0' }; };
// what a place gives, by its ground or its craft
export const gives = p => p.good || p.craft || '';
// Enemies you see close to a place of yours, or who were heard to come there
export function threats(c, pl) { const out = []; if (pl.owner !== 'you') return out; for (const a of c.armies.values()) if (a.owner !== 'you' && a.seen && c.hostile(a.owner, 'you') && (dist(a.p, pl.p) < NEAR || a.warned === pl.id && a.order?.place === pl.id)) out.push(a); return out; }
