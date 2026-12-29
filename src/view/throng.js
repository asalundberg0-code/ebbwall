// The one drawer for crowds and machines. It knows nothing about men or carts: it draws many copies of a shape, each told where it was a step ago, where it is now and which motion it shows (reel.js); the chip does all between two steps.
// class Throng: new Throng(root, {grow}) · rig(name, mat): a way of bending (men, animals, machines), made with the uniforms of this throng (t.own) · set(rig, name, shape, cap): one kind at one closeness
//   shade(set, shape, key): a plainer shape for its shadow (render.js): `low` seen from afar, `low1` from close by
//   once a step, or when the eye has moved: begin() · add(set, cells, at, bits) for each · end()   ·   each picture: look(mix, eye)
import * as THREE from 'three';
import { warm } from './fx.js';
import { Reel, CELL, CELLS } from './reel.js';
// all crowds read from one reel
export const reel = new Reel(1024);
// another shape with the same copies: rows = the names of the numbers of a copy
export const shaded = (of, shape, rows) => {
  const g = new THREE.InstancedBufferGeometry();
  for (const k in shape.attributes) g.setAttribute(k, shape.attributes[k]);
  g.setIndex(shape.index);
  for (const n of rows) g.setAttribute(n, of.getAttribute(n));
  g.instanceCount = of.instanceCount;
  return g;
};
export class Throng {
  constructor(root, o = {}) {
    this.root = root;
    this.own = { uMix: { value: 1 }, uEyeT: { value: new THREE.Vector4(0, 0, 0, o.grow || 0) }, uReel: reel.u };
    this.rigs = {};
    this.sets = [];
    this.by = new Map();
    this.order = o.order ?? -2;
  }
  rig(name, make) {
    return (this.rigs[name] ??= make(this.own));
  }
  set(rig, name, shape, cap = 64, order = this.order) {
    let s = this.by.get(name);
    if (s) return s;
    s = { name, shape, cap: 0, n: 0, d: null, a: null, g: null, me: null, tris: shape.index.count / 3 };
    s.me = new THREE.Mesh(this.space(s, cap), this.rigs[rig]);
    s.me.frustumCulled = false;
    s.me.cast = 2;
    s.me.renderOrder = order;
    s.me.visible = false;
    this.root.add(s.me);
    warm(s.me, (n) => (s.g.instanceCount = n));
    this.by.set(name, s);
    this.sets.push(s);
    return s;
  }
  space(s, cap) {
    const d = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * CELL), CELL, 1),
      g = new THREE.InstancedBufferGeometry();
    d.setUsage(THREE.DynamicDrawUsage);
    if (s.a) d.array.set(s.a);
    for (const k in s.shape.attributes) g.setAttribute(k, s.shape.attributes[k]);
    g.setIndex(s.shape.index);
    CELLS.forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(d, 4, i * 4)));
    s.g?.dispose();
    s.g = g;
    s.d = d;
    s.a = d.array;
    s.cap = cap;
    if (s.me) s.me.geometry = g;
    if (s.low) this.shade(s, s.low);
    if (s.low1) this.shade(s, s.low1, 'low1');
    return g;
  }
  shade(s, shape, key = 'low') {
    if (!shape) return;
    s[key] = shape;
    s.me[key]?.dispose();
    s.me[key] = shaded(s.g, shape, CELLS);
  }
  begin() {
    for (const s of this.sets) s.n = 0;
  }
  // cells: a long row of numbers, `at` where this one begins. bits: what is written in place of its 24th number (what he holds, whose he is)
  add(s, cells, at, bits) {
    if (s.n >= s.cap) this.space(s, s.cap * 2);
    const a = s.a,
      o = s.n++ * CELL;
    for (let i = 0; i < CELL; i++) a[o + i] = cells[at + i];
    a[o + 23] = bits;
  }
  end() {
    this.drawn = 0;
    this.tris = 0;
    for (const s of this.sets) {
      const c = s.me.cold;
      s.me.busy = s.n > 0;
      s.g.instanceCount = c ? Math.max(1, s.n) : s.n;
      if (s.me.low) s.me.low.instanceCount = s.g.instanceCount;
      if (s.me.low1) s.me.low1.instanceCount = s.g.instanceCount;
      s.me.visible = s.n > 0 || c;
      if (!s.n) continue;
      this.drawn += s.n;
      this.tris += s.n * s.tris;
      s.d.clearUpdateRanges();
      s.d.addUpdateRange(0, s.n * CELL);
      s.d.needsUpdate = true;
    }
  }
  look(mix, e, grow) {
    this.own.uMix.value = mix;
    this.own.uEyeT.value.set(e.x, e.y, e.z, grow);
  }
  clear() {
    this.begin();
    this.end();
  }
}
