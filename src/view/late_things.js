// The small things follow the age: what lies between the houses, what stands in the yards, what rolls through the streets. Houses grow modern by themselves; without this a town of domes
// kept saw horses, straw targets and ox carts. ONLY drawn.
//   late_thing(k, e, n) -> the shape that takes the place of dress thing k in era e (0..6), '' when nothing does, or k itself. n = any number, for variety
//   late_job(t, e)      -> do people still do this work there
//   new Wagons(scene).at(e, x, h, y, pitch, yaw) -> true when that age has no carts any more and a car was put there · .end() once a picture
import { KIT } from './kits/city_bits.js';
import { model } from './ages/models_of.js';
import './blocks.js'; // it lays the cb_ shapes into the table of models
import { Props } from './fx.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// from era 2 (the industrial age) on: [2, 3, 4, 5, 6]. '=' stays as it was, '' goes, else a piece of street furniture
const T = {
  p_cart: ['=', 'fuel', 'parkedCar', 'mono', 'rover'],
  p_dummy: ['', '', '', '', ''],
  p_butt: ['shot', 'sandbags', 'barrier', 'charge', 'scope'],
  p_rack: ['=', '', '', '', ''],
  p_stump: ['=', '', '', '', ''],
  p_logs: ['=', 'fuel', 'container', 'sort', 'oxygen'],
  p_wood: ['=', '=', '', '', ''],
  p_hay: ['=', '=', '', '', ''],
  p_trough: ['=', '=', '', '', ''],
  p_tub: ['=', '', '', '', ''],
  p_line: ['=', '=', '=', '', ''],
  p_sacks: ['=', '=', '', '', ''],
  p_barrel: ['=', '=', 'hydrant', 'planter', 'planter'],
  p_crate: ['=', '=', '=', 'sort', 'sort'],
  p_scare: ['=', '=', '', '', ''],
  y_hay: ['=', '', '', '', ''],
  y_rick: ['=', '', '', '', ''],
  y_stall: ['=', 'staffCar', 'parkedCar', 'mono', 'rover'],
  y_home: ['=', '', '', '', ''],
  y_forge: ['=', 'fuel', 'container', 'solar', 'solar'],
  y_tent: ['=', 'shelter', 'phone', 'orchid', 'pod'],
  y_char: ['=', '', '', '', ''],
  y_hide: ['=', '', '', '', ''],
  y_ore: ['=', '=', '', '', ''],
  y_keel: ['=', '', '', '', ''],
  y_nets: ['=', '=', '', '', ''],
  y_fish: ['=', '=', '', '', ''],
};
const PLACE = new Set(['p_cart', 'p_logs', 'p_butt', 'y_stall', 'y_forge', 'y_tent']); // big ones: only every second comes back, a street is no car park
export function late_thing(k, e, n = 0, look = null) {
  const r = e > 1 && T[k];
  if (!r) return k;
  const id = r[Math.min(e, 6) - 2];
  if (id === '=') return k;
  if (!id || (PLACE.has(k) && Math.abs(Math.floor(n * 7.3)) % 2)) return '';
  return model('cb_' + id, look, 0);
}
const JOBS = { chop: 2, hay: 3, tub: 2, load: 3, hoe: 4 }; // the last era with this work
export const late_job = (t, e) => e <= (JOBS[t] ?? 9);

const CAR = ['', '', '', 'staffCar', 'parkedCar', 'mono', 'rover'];
const whole = (id) => {
  const m = KIT[id].make(0, { c1: 'navy', c2: 'gold' });
  if (!m.parts.length) return m.body;
  const L = [m.body, ...m.parts.map((p) => p.geo.translate(...p.at))].map((g) => (g.index ? g.toNonIndexed() : g)),
    all = (k) => L.every((g) => g.attributes[k]);
  for (const g of L) for (const k of Object.keys(g.attributes)) if (!all(k)) g.deleteAttribute(k);
  return mergeGeometries(L) || m.body;
};
export class Wagons {
  constructor(scene, cap = 24) {
    this.scene = scene;
    this.cap = cap;
    this.P = {};
  }
  at(e, x, h, y, pit, yaw) {
    const id = CAR[Math.min(6, e)];
    if (!id) return false;
    (this.P[id] ??= new Props(this.scene, whole(id), this.cap)).at(x, h, y, pit, yaw, 0, 1, 0, 0.5, 0);
    return true;
  }
  end() {
    for (const k in this.P) this.P[k].end();
  }
}
export const era_for = (c, owner) => (c?.full ? Math.max(0, (c.age_of?.(owner || 'you') || 1) - 1) : 0);
