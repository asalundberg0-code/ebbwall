// The models of the ages as shapes of kit.js, so that a city of any age is drawn in the same few orders as before.
// A name is 'K|id|region|variant'; with ~1 a plainer form for the middle distance, with ~2 the one for far off (kit.js asks for them by itself).
//   shape(name)        through kit.js: the geometry, made when first needed. kit.js holds it with all other shapes, up to a fixed top, and drops what was longest unseen (MOST there)
//   model(id, look, v) the name for a look { region }
//   facts(name)        { lights, smoke, turn, size } without the geometry; kept for good, they are small
//   SURFACES           what the one material of all buildings needs for the surfaces 14 to 34 of the kits
// The cloth of a model follows the owner: whatever has the first or second colour of the kingdom takes it from the piece, so a conquered town needs no new model.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AGES, coarse, lay } from '../kit.js';
import { KIT as GUN } from '../kits/build_gunpowder.js';
import { KIT as IND } from '../kits/build_industrial.js';
import { KIT as WAR } from '../kits/build_worldwar.js';
import { KIT as MODERN, VERT, FRAG } from '../kits/build_modern.js';
import { KIT as FUTURE } from '../kits/build_future.js';
import { KIT as SPACE } from '../kits/build_space.js';
import { KIT as SHORE } from '../kits/harbours.js';
import { CAMO } from '../kits/machines.js';
import { KIT as WORKS } from './works.js';
import { KITS_MORE } from './more.js';
import './trades_5_7.js';
import './grounds.js';
import './homes.js';
import './trades.js';
import './castles_age.js';

export const SURFACES = { vert: VERT, frag: CAMO + FRAG };
export const KITS = { ...GUN, ...IND, ...WAR, ...MODERN, ...FUTURE, ...SPACE, ...SHORE, ...WORKS, ...KITS_MORE };
// the eight lands and what the kits call them
export const REGION = {
  frost: 'north',
  stone: 'mountain',
  horse: 'plains',
  star: 'desert',
  crown: 'empire',
  ember: 'inventors',
  fen: 'forest',
  sea: 'coast',
};
export const region_of = (look) => REGION[look?.region] || 'plains';
export const model = (id, look, v = 0) => `K|${id}|${region_of(look)}|${v}`;

const C1 = 'navy',
  C2 = 'gold',
  lin = (h) => ((c) => [c.r, c.g, c.b])(new THREE.Color(h)),
  STONE = '#a07c8c', // stands for the stone of the castle
  CLOTH = [lin('#26447a'), lin('#e0a72c'), lin(STONE)];
// which of the two cloths a colour is (a little lighter or darker), and how much lighter
const cloth = (r, g, b, own) => {
  for (let i = 0; i < (own ? 3 : 2); i++) {
    const [x, y, z] = CLOTH[i],
      k = (r + g + b) / (x + y + z);
    if (k > 0.3 && k < 2.2 && Math.abs(r - x * k) < 0.006 * k && Math.abs(g - y * k) < 0.006 * k && Math.abs(b - z * k) < 0.006 * k)
      return [i > 1 ? 1 : 4 + i, k];
  }
  return null;
};
function slots(g, own) {
  if (g.index) g = g.toNonIndexed();
  for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'mt'].includes(a)) g.deleteAttribute(a);
  const n = g.attributes.position.count,
    c = g.attributes.color.array,
    s = new Float32Array(n * 3).fill(3);
  let lr, lg, lb, l;
  for (let i = 0; i < n; i++) {
    const r = c[i * 3],
      e = c[i * 3 + 1],
      b = c[i * 3 + 2];
    if (r !== lr || e !== lg || b !== lb) ((l = cloth(r, e, b, own)), (lr = r), (lg = e), (lb = b));
    s[i * 3 + 2] = l ? l[0] : 0;
    if (!l) continue;
    c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = l[1];
  }
  g.setAttribute('sl', new THREE.BufferAttribute(s, 3));
  return g;
}
// what turns (sails, wheels) is a shape of its own, name#0, name#1 ..; it turns round its own x (stage.wind)
const TURNS = new Set(['rotor', 'wheel']);
const turning = (o) => (o.parts || []).filter((p) => TURNS.has(p.kind) && (p.axis === 'x' || p.axis === 'z') && !p.ry).slice(0, 3);
const still = (o, out) => {
  const l = [o.body];
  for (const p of o.parts || []) {
    if (out.includes(p)) continue;
    const g = p.geo;
    if (p.ry) g.rotateY(p.ry);
    g.translate(...p.at);
    l.push(g);
  }
  if (l.length < 2) return o.body;
  const same = l.map((g) => {
    const q = g.index ? g.toNonIndexed() : g;
    for (const a of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color', 'mt'].includes(a)) q.deleteAttribute(a);
    return q;
  });
  return mergeGeometries(same);
};
// lamps and smoke: every kit writes them in its own way, here all are [x, y, z, strength]
const dots = (l) =>
  Array.isArray(l) ? l.map((q) => (Array.isArray(q) ? [q[0], q[1], q[2], +q[3] || 0.6] : [...(q.at || [q.x, q.y, q.z]), +q.k || 0.6])) : [];
const FACTS = new Map(),
  fresh = new Map(); // the last few models made: near, middle and far are asked for one after the other
export const stat = { made: 0, ms: 0, worst: 0 };
function build(base) {
  let o = fresh.get(base);
  if (o) return o;
  const t = performance.now(),
    [, id, region, v] = base.split('|'),
    e = KITS[id];
  if (!e) throw new Error('No model called ' + id);
  const own = id.startsWith('cw_'); // walls and towers are of the stone the castle is built of
  const m = e.make(SHORE[id] ? 'whole' : +v || 0, { region, c1: C1, c2: C2, ...(own && { stone: STONE }) });
  const out = turning(m),
    turn = out.map((p, i) => ({ k: `${base}#${i}`, at: p.at, x: p.axis === 'x', v: p.kind === 'rotor' ? 0.55 : 1.1 }));
  o = { body: slots(still(m, out), own), far: slots(m.far, own), turn: out.map((p) => slots(p.axis === 'z' ? p.geo.rotateY(Math.PI / 2) : p.geo)) };
  if (!FACTS.has(base)) FACTS.set(base, { lights: dots(m.lights), smoke: dots(m.smoke), size: e.size, turn });
  fresh.set(base, o);
  if (fresh.size > 10) fresh.delete(fresh.keys().next().value);
  const ms = performance.now() - t;
  stat.made++;
  stat.ms += ms;
  stat.worst = Math.max(stat.worst, ms);
  return o;
}
export const facts = (name) => FACTS.get(name) || (build(name), lay(name + '~2'), FACTS.get(name)); // the far form is there from the first
AGES.make = (k) => {
  const i = k.indexOf('~'),
    j = k.indexOf('#'),
    o = build(j > 0 ? k.slice(0, j) : i < 0 ? k : k.slice(0, i)),
    l = i < 0 ? 0 : +k[i + 1];
  if (j > 0) return o.turn[+k[j + 1]];
  if (!l) return o.body;
  if (l > 1) return o.far;
  return (o.mid ??= coarse(o.body, 0.42));
};
