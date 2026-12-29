// War machines on the ground, made in code: gunpowder to space age. (Things that fly are in air.js, explosions and beams in blasts.js.)
//   KIT[id] = { name, age, size:{w,d,h}, make(k, look), wreck(k, look), muzzle?, lights?, smoke? }
//   make  -> { body, parts:[{ id, geo, at, axis, kind, on? }], far }   k = a number, only shifts small random colour. look = { c1, c2 } (colour names or '#rrggbb')
//            at = where the part turns, in the space of the body, or of the part named in `on` (a barrel sits on its turret). axis 'x' | 'y' | 'z' is what it turns about.
//            kind 'barrel' also slides back along -z when it fires. A part with hide:'air' is left out in flight (wheels that fold in).
//   wreck -> { body, far }   the same thing burnt out and broken, lying where it stood
//   muzzle [[x,y,z],...] where shots come from at rest, smoke where it smokes when it drives, lights where a small lamp sits
// kitMat() is mat({}) plus two surfaces, so every kit can share it: 14 camouflage in two darker tones of its own colour, 15 a light of its own colour, bright at night.
// Forward is +z, one unit is one tile, a man is 0.66 high. No clock, no page, no Math.random in here.
import * as THREE from 'three';
import { mat } from '../gl.js';
import { weld } from '../weld.js';
import { part as piece, M } from '../models.js';
import { COLOURS } from '../fx.js';

const PI = Math.PI,
  H = PI / 2;
// surfaces 14 (camouflage) and 15 (coloured light)
export const CAMO = `if(vM>13.5){ if(vM<14.5){ vec2 q=vUv*.34+vec2(vS*3.1,vS*1.7); float n=texture(uNa,q).r*.62+texture(uNa,q*2.3+.4).g*.38,n2=texture(uNa,q*.8+.57).b*.7+texture(uNa,q*2.9).r*.3; a=vC*(.93+.14*texture(uNa,vUv*1.3).a); a=mix(a,vC*vec3(.50,.56,.46),smoothstep(.505,.525,n)); a=mix(a,vC*vec3(1.42,1.22,.92),smoothstep(.555,.575,n2)); N=normalize(vN); gloss=.10; }
      else { a=vC*.35; N=normalize(vN); gloss=.3; em+=vC*mix(.75,1.7,uNight); } }`;
let shared = null;
export const kitMat = () =>
  (shared ??= mat(
    {},
    {
      frag: CAMO,
    },
  ));

// ---- small tools, also used by air.js
// part() of models.js knows the surfaces 0 to 13; the two of kitMat are put on afterwards
export const part = (g, color, p, r, s, jit) => {
  const m = +(color.split('|')[1] || 0);
  if (m < 14) return piece(g, color, p, r, s, jit);
  const o = piece(g, color.split('|')[0] + '|0', p, r, s, jit);
  o.attributes.mt.array.fill(m);
  return o;
};
const tmp = new THREE.Color(),
  tmp2 = new THREE.Color();
export const tone = (look, key, back = 'navy') => {
  const v = look?.[key] ?? back;
  return COLOURS[v] ?? v;
};
export const blend = (a, b, k) => '#' + tmp.set(a).lerp(tmp2.set(b), k).getHexString();
const soup = (P) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  return g;
};
// a skin over rings along z. row = [z, half width, half height, y, squareness 1 round .. 0.3 box, x]
export function loft(rows, n = 8, ends = 3) {
  const R = [...rows]
      .sort((a, b) => a[0] - b[0])
      .map(([z, rx, ry = rx, y = 0, e = 1, x = 0]) => {
        const o = [];
        for (let j = 0; j < n; j++) {
          const t = ((j + 0.5) / n) * PI * 2,
            c = Math.cos(t),
            s = Math.sin(t);
          o.push([x + rx * Math.sign(c) * Math.abs(c) ** e, y + ry * Math.sign(s) * Math.abs(s) ** e, z]);
        }
        o.zero = rx < 1e-4 && ry < 1e-4;
        return o;
      }),
    P = [];
  for (let i = 0; i + 1 < R.length; i++)
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n,
        a = R[i][j],
        b = R[i][k],
        c = R[i + 1][k],
        d = R[i + 1][j];
      if (!R[i].zero) P.push(...a, ...b, ...c);
      if (!R[i + 1].zero) P.push(...(R[i].zero ? [...a, ...c, ...d] : [...a, ...c, ...d]));
    }
  const a = R[0],
    b = R[R.length - 1];
  for (let j = 1; j + 1 < n; j++) {
    if (ends & 1 && !a.zero) P.push(...a[0], ...a[j + 1], ...a[j]);
    if (ends & 2 && !b.zero) P.push(...b[0], ...b[j], ...b[j + 1]);
  }
  return soup(P);
}
// a flat blade from the middle outwards. row = [x, y, z of the front edge, z of the back edge, thickness]; s = -1 for the left side
export function wing(rows, s = 1, tip = true) {
  const R = rows.map(([x, y, f, b, t]) => [
      [x * s, y, f],
      [x * s, y + t / 2, f + (b - f) * 0.35],
      [x * s, y, b],
      [x * s, y - t / 2, f + (b - f) * 0.35],
    ]),
    P = [],
    tri = (a, b, c) => (s > 0 ? P.push(...a, ...b, ...c) : P.push(...a, ...c, ...b));
  for (let i = 0; i + 1 < R.length; i++)
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4;
      tri(R[i][j], R[i + 1][k], R[i][k]);
      tri(R[i][j], R[i + 1][j], R[i + 1][k]);
    }
  if (tip) {
    const q = R[R.length - 1];
    tri(q[0], q[2], q[1]);
    tri(q[0], q[3], q[2]);
  }
  return soup(P);
}
// a side view given thickness. pts = [z, y, half width?], x = middle
export function slab(pts, hw = 0.5, x = 0, open = 0) {
  const V = pts.map((p) => new THREE.Vector2(p[0], p[1])),
    ccw = THREE.ShapeUtils.area(V) > 0,
    F = THREE.ShapeUtils.triangulateShape(V, []),
    w = (i) => pts[i][2] ?? hw,
    at = (i, s) => [x + s * w(i), pts[i][1], pts[i][0]],
    P = [];
  for (const [a, b, c] of F) {
    const q = (V[b].x - V[a].x) * (V[c].y - V[a].y) - (V[b].y - V[a].y) * (V[c].x - V[a].x) > 0; // seen with z to the right the +x side looks away
    if (open !== 1) P.push(...at(a, 1), ...at(q ? c : b, 1), ...at(q ? b : c, 1));
    if (open !== -1) P.push(...at(a, -1), ...at(q ? b : c, -1), ...at(q ? c : b, -1));
  }
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n,
      [a, b] = ccw ? [i, j] : [j, i];
    P.push(...at(a, 1), ...at(b, 1), ...at(b, -1), ...at(a, 1), ...at(b, -1), ...at(a, -1));
  }
  return soup(P);
}
// a flat round plate that looks to +x (s = 1) or -x
const plate = (r, n, s) => {
  const P = [],
    q = (j) => [0, Math.sin((j / n) * PI * 2 + 0.2) * r, Math.cos((j / n) * PI * 2 + 0.2) * r];
  for (let j = 1; j + 1 < n; j++) P.push(...q(0), ...(s > 0 ? [...q(j + 1), ...q(j)] : [...q(j), ...q(j + 1)]));
  return soup(P);
};
const ringG = (r, q, w, n) => {
  const P = [],
    at = (j, k, x) => [x, Math.sin((j / n) * PI * 2) * k, Math.cos((j / n) * PI * 2) * k],
    quad = (a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let j = 0; j < n; j++) {
    const k = j + 1,
      h = w / 2;
    quad(at(j, r, h), at(j, r, -h), at(k, r, -h), at(k, r, h));
    quad(at(j, q, -h), at(j, q, h), at(k, q, h), at(k, q, -h));
    quad(at(j, r, h), at(k, r, h), at(k, q, h), at(j, q, h));
    quad(at(k, r, -h), at(j, r, -h), at(j, q, -h), at(k, q, -h));
  }
  return soup(P);
};
export const bx = (w, h, d, c, p, r) => part(new THREE.BoxGeometry(w, h, d), c, p, r);
export const cy = (a, b, h, n, c, p, r, open = false) => part(new THREE.CylinderGeometry(a, b, h, n, 1, open), c, p, r);
export const cz = (a, b, l, n, c, p, open = false) => part(new THREE.CylinderGeometry(a, b, l, n, 1, open), c, p, [H, 0, 0]); // a = radius in front
export const cx = (r, l, n, c, p, open = false) => part(new THREE.CylinderGeometry(r, r, l, n, 1, open), c, p, [0, 0, H]);
export const lo = (rows, n, c, p, r, ends) => part(loft(rows, n, ends), c, p, r);
export const wi = (rows, c, p, r) => [-1, 1].map((s) => part(wing(rows, s), c, p, r)); // both wings
export const fin = (rows, c, p = [0, 0, 0], tilt = 0) => part(wing(rows, 1), c, p, [0, 0, H + tilt]); // x of the rows goes up
export const sl = (pts, hw, c, x = 0, open = 0) => part(slab(pts, hw, x, open), c);
export const dot = (r, n, s, c, p) => part(plate(r, n, s), c, p);
export const flat = (r, n, c, p, r2 = [0, 0, 0]) => part(plate(r, n, 1).rotateZ(H), c, p, r2); // looks up
export const ro = (a, b, r, c, n = 4) => {
  const A = new THREE.Vector3(...a),
    d = new THREE.Vector3(...b).sub(A),
    l = d.length(),
    g = new THREE.CylinderGeometry(r, r, l, n, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return part(g, c, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
};
// a box whose top differs from its foot: [w, d] below, [w, d] above, height, shift of the top along z
export const fr = (b, t, h, c, p, dz = 0) =>
  part(
    slab(
      [
        [-b[1] / 2, 0, b[0] / 2],
        [b[1] / 2, 0, b[0] / 2],
        [t[1] / 2 + dz, h, t[0] / 2],
        [-t[1] / 2 + dz, h, t[0] / 2],
      ],
      1,
    ),
    c,
    p,
  );
export const two = (f) => [...f(-1), ...f(1)];
// the badge of a kingdom: a disc in its second colour with one in its first, looking up or to the side
export const badge = (look, r, p, side = 0) => {
  const a = tone(look, 'c1') + '|0',
    b = tone(look, 'c2', 'white') + '|0',
    e = 0.012;
  return side
    ? [dot(r, 8, side, b, p), dot(r * 0.62, 7, side, a, [p[0] + side * e, p[1], p[2]])]
    : [flat(r, 8, b, p), flat(r * 0.62, 7, a, [p[0], p[1] + e, p[2]])];
};

const DIRT = new THREE.Color('#7d6847');
// one shape out of many: darker below, lighter where it looks up, dusty at the wheels
export function done(list, h, { y0 = 0, dirt = 0.4, low = 0.4 } = {}) {
  const g = M(list.flat(9).filter(Boolean)),
    P = g.attributes.position.array,
    N = g.attributes.normal.array,
    C = g.attributes.color.array,
    T = g.attributes.mt.array;
  for (let i = 0; i < T.length; i++) {
    if (T[i] === 15) continue;
    const y = P[i * 3 + 1] + y0,
      k = (0.8 + 0.26 * Math.min(1, Math.max(0, y / h))) * (1 + 0.1 * N[i * 3 + 1]),
      d = dirt * Math.max(0, 1 - y / low);
    for (let j = 0; j < 3; j++) {
      const c = C[i * 3 + j] * k;
      C[i * 3 + j] = c + ((j ? (j > 1 ? DIRT.b : DIRT.g) : DIRT.r) * 0.85 - c) * d;
    }
  }
  return weld(g);
}
const AX = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
// where a part is, with everything it sits on. turn(part) gives its angle
export function placeOf(m, q, turn, out = new THREE.Matrix4()) {
  out.identity();
  for (let p = q; p; p = p.on ? m.parts.find((o) => o.id === p.on) : null) {
    const r = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(...AX[p.axis || 'y']), (p.rest || 0) + (turn?.(p) || 0));
    out.premultiply(r.setPosition(...p.at));
  }
  return out;
}
export const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const hash = (x, y, z) => {
  const s = Math.sin(Math.round(x * 50) * 12.9898 + Math.round(y * 50) * 78.233 + Math.round(z * 50) * 37.719) * 43758.5453;
  return s - Math.floor(s);
};
const SOOT = new THREE.Color('#211d1a'),
  RUST = new THREE.Color('#6b3d24'),
  ASH = new THREE.Color('#7c766e');
const burn = (g) => {
  const P = g.attributes.position.array,
    C = g.attributes.color.array,
    T = g.attributes.mt.array,
    wave = (x, y, z) => 0.5 + 0.25 * Math.sin(x * 3.1 + y * 2.3 + 1) + 0.25 * Math.sin(z * 2.7 - x * 1.9 + y * 4.1);
  // soot everywhere, rust in big soft patches, a little of the old paint; every torn plate a touch lighter or darker
  for (let i = 0; i < T.length; i++) {
    const p = (i - (i % 3)) * 3,
      h = hash(P[p], P[p + 1], P[p + 2]),
      w = wave(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]),
      rust = Math.min(0.8, Math.max(0, w * 1.9 - 0.95)),
      ash = h > 0.93 ? 0.35 : 0,
      k = 0.9 - 0.12 * h,
      lit = 0.75 + 0.6 * h;
    for (let j = 0; j < 3; j++) {
      const s = [SOOT.r, SOOT.g, SOOT.b][j],
        r = [RUST.r, RUST.g, RUST.b][j],
        a = [ASH.r, ASH.g, ASH.b][j],
        to = (s + (r - s) * rust) * (1 - ash) + a * ash;
      C[i * 3 + j] = Math.min(C[i * 3 + j], 0.45) * (1 - k) + to * lit * k;
    }
    if (T[i] >= 11 || T[i] === 6) T[i] = 0;
  }
  return g;
};
// o: throw {part id: [dx,dy,dz, rx,ry,rz]} where parts end up, gone [ids], tilt [rx,ry,rz], cut z (breaks in two there) with bend [dx, dy, yaw, pitch] of the front half and hole [r, y], sink, dent, bits
function ruin(m, o, h) {
  const l = [m.body.toNonIndexed()],
    E = new THREE.Euler();
  for (const q of m.parts) {
    if (o.gone?.includes(q.id) || (q.on && o.gone?.includes(q.on)) || q.hide === 'air') continue;
    const g = q.geo.toNonIndexed(),
      t = o.throw?.[q.id];
    if (t) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(E.set(t[3] || 0, t[4] || 0, t[5] || 0)));
    g.applyMatrix4(placeOf(m, q));
    if (t) g.translate(t[0], t[1], t[2]);
    // what sits on a thrown part goes with it
    if (q.on && o.throw?.[q.on]) {
      const b = m.parts.find((p) => p.id === q.on),
        u = o.throw[q.on],
        A = new THREE.Matrix4().makeRotationFromEuler(E.set(u[3] || 0, u[4] || 0, u[5] || 0)),
        c = b.at;
      g.translate(-c[0], -c[1], -c[2])
        .applyMatrix4(A)
        .translate(c[0] + u[0], c[1] + u[1], c[2] + u[2]);
    }
    l.push(g);
  }
  if (o.hole)
    l.push(part(new THREE.IcosahedronGeometry(1, 0), '#14110f|0', [0, o.hole[1], o.cut], [0.4, 0.3, 0], [o.hole[0] * 0.95, o.hole[0] * 0.9, 0.35]));
  const g = M(l),
    P = g.attributes.position.array,
    dent = o.dent ?? 0.035,
    v = new THREE.Vector3(),
    [bx0, by0, yaw, pitch] = o.bend || [0, 0, 0, 0];
  E.set(pitch, yaw, 0);
  for (let t = 0; t < P.length; t += 9) {
    const front = o.cut !== undefined && (P[t + 2] + P[t + 5] + P[t + 8]) / 3 > o.cut;
    for (let j = t; j < t + 9; j += 3) {
      const a = hash(P[j], P[j + 1], P[j + 2]),
        b = hash(P[j + 1], P[j + 2], P[j]),
        c = hash(P[j + 2], P[j], P[j + 1]);
      v.set(P[j] + (a - 0.5) * dent * 2, P[j + 1] + (b - 0.7) * dent * 2, P[j + 2] + (c - 0.5) * dent * 2);
      if (front) {
        v.z -= o.cut;
        v.applyEuler(E);
        v.x += bx0;
        v.y += by0;
        v.z += o.cut;
      }
      P[j] = v.x;
      P[j + 1] = v.y;
      P[j + 2] = v.z;
    }
  }
  if (o.tilt) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(E.set(...o.tilt)));
  g.computeBoundingBox();
  const b = g.boundingBox;
  // what has fallen over lies where it stood
  const mx = b.min.x * b.max.x > -0.12 * (b.max.x - b.min.x) ** 2 ? -(b.min.x + b.max.x) / 2 : 0,
    mz = b.min.z * b.max.z > -0.12 * (b.max.z - b.min.z) ** 2 ? -(b.min.z + b.max.z) / 2 : 0;
  // it lies in the ground, not on one corner
  const ys = [];
  for (let i = 1; i < P.length; i += 3) ys.push(P[i]);
  ys.sort((p, q) => p - q);
  const deep = Math.min(ys[(ys.length * 0.26) | 0] - b.min.y, (b.max.y - b.min.y) * 0.3);
  g.translate(mx, Math.min(o.sink ?? 0, -0.02 - deep) - b.min.y, mz);
  burn(g);
  const w = (b.max.x - b.min.x) / 2,
    d = (b.max.z - b.min.z) / 2,
    n = o.bits ?? 4,
    e = Math.min(0.3, 0.06 + h * 0.07),
    S = [g];
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + 0.7;
    S.push(
      bx(
        e * (0.7 + (i % 3) * 0.5),
        e * 0.22,
        e * (1.4 - (i % 2) * 0.6),
        i % 2 ? '#2a2522|9' : '#5a3826|9',
        [Math.sin(a) * w * 1.02, e * 0.12, Math.cos(a) * d * 0.98],
        [0.2 * (i % 3), a, 0.25],
      ),
    );
  }
  // corners must be shaded anew after the dents
  const all = M(S);
  all.computeVertexNormals();
  return weld(all);
}
// The table's own way in: fn(look, k) -> { body:[...], parts:[{..., geo:[...]}], far:[...] }
export function def(name, age, size, fn, o = {}) {
  const [w, d, h] = size,
    { broken = {}, dirt, low, ...more } = o;
  const kit = {
    name,
    age,
    size: { w, d, h },
    make(k = 0, look = {}) {
      const m = fn(look, k),
        out = { body: done(m.body, h, { dirt, low }), parts: [], far: done(m.far, h, { dirt, low }) };
      for (const q of m.parts || []) {
        let y0 = 0;
        for (let p = q; p; p = p.on ? m.parts.find((x) => x.id === p.on) : null) y0 += p.at[1];
        out.parts.push({ axis: 'y', ...q, geo: done(q.geo, h, { y0, dirt, low }) });
      }
      return out;
    },
    wreck(k = 0, look = {}) {
      const m = kit.make(k, look),
        b = typeof broken === 'function' ? broken(m) : broken,
        far = m.far.toNonIndexed();
      if (b.tilt) far.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...b.tilt)));
      far.computeBoundingBox();
      const f = far.boundingBox;
      far.translate(b.tilt ? -(f.min.x + f.max.x) / 2 : 0, -0.05 - f.min.y, b.tilt ? -(f.min.z + f.max.z) / 2 : 0);
      return { body: ruin(m, b, h), far: weld(burn(far)) };
    },
    ...more,
  };
  return kit;
}

// ---- colours
const OAK = '#7a5533|1',
  OAK2 = '#5f3f26|1',
  PINE = '#a07a4c|1',
  IRON = '#3b3f42|9',
  BRONZE = '#b57e36|9',
  BRASS = '#d09a3c|9',
  STEEL = '#7f8a90|9',
  GUN = '#4a5155|9',
  RUBBER = '#26241f|0',
  TRACK = '#38332c|9',
  CANVAS = '#b7a67f|6',
  BLACK = '#17181a|0',
  WHITE = '#c9cfd2|0',
  GREY = '#8b959c|0',
  DGREY = '#3c444b|0';
const GLASS = '#22333d|9';
const olive = (l, k = 0.12) => blend('#6d7350', tone(l, 'c1'), k) + '|14',
  oliveP = (l, k = 0.12) => blend('#5d6345', tone(l, 'c1'), k) + '|0',
  sand = (l, k = 0.12) => blend('#94886a', tone(l, 'c1'), k) + '|14',
  sandP = (l, k = 0.12) => blend('#82775c', tone(l, 'c1'), k) + '|0',
  neon = (l) => blend(tone(l, 'c1'), '#5fd0ff', 0.55) + '|15',
  main = (l) => tone(l, 'c1') + '|0',
  second = (l) => tone(l, 'c2', 'white') + '|0';

// ---- pieces several machines share
const spoked = (r, x, w, o = {}) => {
  const { n = 12, sp = 4, c = OAK, rim = IRON, t = 0.06, hub = 0.075 } = o,
    a = [part(ringG(r, r - t, w, n), rim, [x, 0, 0]), cx(hub, w * 2.1, 6, rim, [x, 0, 0])];
  for (let i = 0; i < sp; i++) a.push(bx(w * 0.6, (r - t / 2) * 2, w * 0.75, c, [x, 0, 0], [(i * PI) / sp, 0, 0]));
  return a;
};
const tyres = (r, x, w, n = 9, c = GREY) => two((s) => [cx(r, w, n, RUBBER, [s * x, 0, 0]), dot(r * 0.58, 7, s, c, [s * (x + w / 2 + 0.012), 0, 0])]);
const axle = (id, at, geo) => ({ id, kind: 'wheel', axis: 'x', at, geo });
// a pair of tracks. o: L length, W width over all, t width of a track, h its height, n wheels, r their size, c colour, up how far the ends rise, z0 shift
const tracks = ({ L, W, t, h, n, r, c, front = 0.26, back = 0.22, up = 0.2, gap = 0 }) =>
  two((s) => {
    const x = s * (W / 2 - t / 2),
      a = [
        sl(
          [
            [-L / 2 + back, 0],
            [L / 2 - front, 0],
            [L / 2, up],
            [L / 2 - 0.03, h - 0.06],
            [L / 2 - 0.14, h],
            [-L / 2 + 0.12, h],
            [-L / 2, h - 0.08],
            [-L / 2, up * 0.9],
          ],
          t / 2,
          TRACK,
          x,
        ),
      ],
      l = L - front - back + 0.06;
    for (let i = 0; i < n; i++) {
      const z = -L / 2 + back - 0.03 + (n > 1 ? (l * i) / (n - 1) : 0) + (gap && i >= n / 2 ? gap : 0);
      a.push(dot(r, 8, s, RUBBER, [x + s * (t / 2 + 0.012), r + 0.035, z]), dot(r * 0.66, 6, s, c, [x + s * (t / 2 + 0.026), r + 0.035, z]));
    }
    return a;
  });
const sprocket = (W, y, z, r, c) =>
  axle(
    'sprocket',
    [0, y, z],
    two((s) => [cx(r, 0.05, 8, TRACK, [s * (W / 2 + 0.012), 0, 0]), dot(r * 0.6, 5, s, c, [s * (W / 2 + 0.045), 0, 0])]),
  );
// a gun barrel from its pivot forward. rows = [z, r]
const tube = (rows, c, n = 8, o = {}) => [
  lo(
    rows.map(([z, r]) => [z, r]),
    n,
    c,
    o.at,
    undefined,
    1,
  ),
  part(new THREE.CircleGeometry(rows[rows.length - 1][1], n), c, [o.at?.[0] || 0, o.at?.[1] || 0, rows[rows.length - 1][0]]),
  part(new THREE.CircleGeometry(rows[rows.length - 1][1] * 0.62, 6), BLACK, [o.at?.[0] || 0, o.at?.[1] || 0, rows[rows.length - 1][0] + 0.006]),
];
const flagpole = (look, at, h = 0.5) => ({
  id: 'flag',
  kind: 'flag',
  axis: 'y',
  at,
  geo: [
    ro([0, 0, 0], [0, h, 0], 0.012, GUN, 3),
    sl(
      [
        [-0.02, h],
        [-0.02, h - 0.2],
        [-0.34, h - 0.15],
        [-0.26, h - 0.1],
        [-0.34, h - 0.04],
      ],
      0.006,
      tone(look, 'c1') + '|6',
    ),
  ],
});
// a lorry's chassis with its axles
const chassis = (L, w, y) => [bx(w * 0.55, 0.09, L, GUN, [0, y, 0])];

export const KIT = {};
const add = (id, ...a) => (KIT[id] = def(...a));

// ======================================================================= gunpowder
add(
  'field_cannon',
  'Field cannon',
  'gunpowder',
  [1, 2.13, 0.81],
  (l) => ({
    body: [
      two((s) => [
        sl(
          [
            [0.34, 0.3],
            [0.34, 0.56],
            [-0.1, 0.52],
            [-0.62, 0.26],
            [-1.18, 0.02],
            [-1.18, -0.0],
            [-1.0, 0.0],
            [-0.5, 0.16],
          ],
          0.035,
          OAK,
          s * 0.15,
        ),
        bx(0.02, 0.05, 0.3, IRON, [s * 0.19, 0.5, 0.18], [-0.05, 0, 0]),
      ]),
      cx(0.045, 0.86, 6, OAK2, [0, 0.38, 0.1]),
      bx(0.3, 0.07, 0.12, OAK2, [0, 0.42, 0.28]),
      bx(0.3, 0.06, 0.1, OAK2, [0, 0.2, -0.6], [-0.4, 0, 0]),
      bx(0.34, 0.06, 0.14, IRON, [0, 0.03, -1.12]),
      bx(0.05, 0.16, 0.05, IRON, [0, 0.36, -0.3]),
      bx(0.26, 0.13, 0.2, main(l), [0, 0.38, -0.42], [-0.42, 0, 0]),
    ],
    parts: [
      axle('wheels', [0, 0.38, 0.1], [spoked(0.38, -0.42, 0.075), spoked(0.38, 0.42, 0.075)]),
      {
        id: 'barrel',
        kind: 'barrel',
        axis: 'x',
        at: [0, 0.58, 0.14],
        rest: -0.09,
        geo: [
          lo(
            [
              [-0.62, 0.0],
              [-0.6, 0.045],
              [-0.54, 0.05],
              [-0.5, 0.12],
              [-0.42, 0.135],
              [-0.4, 0.118],
              [0.0, 0.105],
              [0.03, 0.118],
              [0.07, 0.1],
              [0.66, 0.072],
              [0.72, 0.1],
              [0.78, 0.098],
            ],
            10,
            BRONZE,
          ),
          part(new THREE.CircleGeometry(0.055, 8), BLACK, [0, 0, 0.787]),
          cx(0.035, 0.4, 6, BRONZE, [0, 0, 0]),
          two((s) => [bx(0.02, 0.07, 0.12, BRASS, [s * 0.03, 0.12, -0.08])]),
        ],
      },
    ],
    far: [
      two((s) => [dot(0.38, 7, 1, OAK, [s * 0.42, 0.38, 0.1]), dot(0.38, 7, -1, OAK, [s * 0.42 - 0.01, 0.38, 0.1])]),
      cz(0.085, 0.13, 1.3, 5, BRONZE, [0, 0.64, 0.25]),
      sl(
        [
          [0.3, 0.3],
          [0.3, 0.55],
          [-1.1, 0],
        ],
        0.16,
        OAK,
      ),
      bx(0.9, 0.06, 0.06, OAK2, [0, 0.38, 0.1]),
    ],
  }),
  { muzzle: [[0, 0.66, 0.95]], broken: { throw: { barrel: [0.25, -0.35, 0.1, 0.35, 0.5, 0], wheels: [0, 0, 0, 0, 0, 0.22] }, tilt: [0, 0, 0.18] } },
);
add(
  'mortar',
  'Mortar',
  'gunpowder',
  [1, 1.49, 0.97],
  (l) => ({
    body: [
      two((s) => [
        sl(
          [
            [-0.6, 0],
            [0.6, 0],
            [0.6, 0.14],
            [0.36, 0.42],
            [-0.1, 0.46],
            [-0.6, 0.18],
          ],
          0.075,
          OAK,
          s * 0.32,
        ),
        bx(0.17, 0.03, 0.34, IRON, [s * 0.32, 0.46, 0.13], [0.09, 0, 0]),
        bx(0.17, 0.3, 0.05, IRON, [s * 0.323, 0.17, -0.42]),
        cx(0.03, 0.16, 6, IRON, [s * 0.42, 0.2, 0.42]),
      ]),
      bx(0.56, 0.12, 0.16, OAK2, [0, 0.12, 0.45]),
      bx(0.56, 0.12, 0.16, OAK2, [0, 0.12, -0.45]),
      bx(0.5, 0.05, 1.05, OAK2, [0, 0.05, 0]),
      bx(0.42, 0.16, 0.05, main(l), [0, 0.16, 0.55]),
      [
        [0.0, 0.09, -0.78],
        [0.19, 0.09, -0.74],
        [-0.19, 0.09, -0.76],
        [0.09, 0.24, -0.76],
      ].map((p) => part(new THREE.IcosahedronGeometry(0.105, 1), IRON, p)),
    ],
    parts: [
      {
        id: 'barrel',
        kind: 'barrel',
        axis: 'x',
        at: [0, 0.4, 0.08],
        rest: -0.95,
        geo: [
          lo(
            [
              [-0.3, 0],
              [-0.27, 0.1],
              [-0.2, 0.15],
              [-0.02, 0.16],
              [0.0, 0.215],
              [0.06, 0.215],
              [0.08, 0.2],
              [0.4, 0.2],
              [0.42, 0.245],
              [0.52, 0.245],
            ],
            12,
            BRONZE,
          ),
          part(new THREE.CircleGeometry(0.165, 10), BLACK, [0, 0, 0.527]),
          cx(0.06, 0.62, 7, BRONZE, [0, 0, -0.03]),
          bx(0.05, 0.05, 0.2, BRASS, [0, 0.22, 0.24]),
        ],
      },
    ],
    far: [
      two((s) => [bx(0.15, 0.36, 1.1, OAK, [s * 0.32, 0.18, 0])]),
      part(new THREE.CylinderGeometry(0.24, 0.18, 0.75, 6), BRONZE, [0, 0.52, 0.16], [0.62, 0, 0]),
      part(new THREE.TetrahedronGeometry(0.2), IRON, [0, 0.1, -0.76]),
    ],
  }),
  { muzzle: [[0, 0.84, 0.4]], broken: { throw: { barrel: [0.3, 0.02, 0.25, 0.9, 0.9, 0] }, tilt: [0.05, 0, 0.12] } },
);
add(
  'siege_gun',
  'Great siege gun',
  'gunpowder',
  [1.55, 3.54, 1.62],
  (l) => ({
    body: [
      two((s) => [
        sl(
          [
            [1.1, 0.4],
            [1.1, 0.72],
            [0.35, 0.86],
            [-0.7, 0.72],
            [-1.75, 0.34],
            [-1.75, 0.12],
            [-0.8, 0.34],
          ],
          0.075,
          OAK,
          s * 0.36,
        ),
        bx(0.03, 0.34, 0.09, IRON, [s * 0.445, 0.58, 0.75]),
        bx(0.03, 0.4, 0.09, IRON, [s * 0.445, 0.56, -0.35]),
        // the shield of planks that stands in front of the crew
        sl(
          [
            [1.0, 0.72],
            [1.06, 0.72],
            [0.82, 1.55],
            [0.76, 1.55],
          ],
          0.2,
          OAK2,
          s * 0.53,
        ),
        bx(0.38, 0.05, 0.03, IRON, [s * 0.53, 1.0, 0.99], [-0.28, 0, 0]),
        bx(0.38, 0.05, 0.03, IRON, [s * 0.53, 1.38, 0.88], [-0.28, 0, 0]),
      ]),
      bx(1.44, 0.07, 0.06, main(l), [0, 1.58, 0.79]),
      bx(0.66, 0.14, 0.2, OAK2, [0, 0.52, 0.95]),
      bx(0.66, 0.14, 0.2, OAK2, [0, 0.42, -0.85]),
      bx(0.66, 0.12, 0.2, OAK2, [0, 0.24, -1.62]),
      cx(0.06, 1.3, 4, OAK2, [0, 0.46, 0.62]),
      cx(0.05, 1.1, 4, OAK2, [0, 0.27, -1.25]),
    ],
    parts: [
      axle(
        'front',
        [0, 0.46, 0.62],
        [spoked(0.46, -0.66, 0.11, { n: 9, sp: 3, t: 0.09, hub: 0.1 }), spoked(0.46, 0.66, 0.11, { n: 9, sp: 3, t: 0.09, hub: 0.1 })],
      ),
      axle(
        'back',
        [0, 0.27, -1.25],
        tyres(0.27, 0.56, 0.1, 8, IRON).map((g) => g),
      ),
      {
        id: 'barrel',
        kind: 'barrel',
        axis: 'x',
        at: [0, 0.95, 0.2],
        rest: -0.12,
        geo: [
          lo(
            [
              [-1.2, 0],
              [-1.17, 0.12],
              [-1.05, 0.2],
              [-0.98, 0.27],
              [-0.86, 0.27],
              [-0.84, 0.235],
              [-0.1, 0.225],
              [-0.08, 0.32],
              [0.04, 0.32],
              [0.06, 0.28],
              [1.4, 0.25],
              [1.42, 0.31],
              [1.56, 0.31],
            ],
            10,
            BRONZE,
          ),
          part(new THREE.CircleGeometry(0.19, 10), BLACK, [0, 0, 1.566]),
          cz(0.292, 0.297, 0.06, 10, BRASS, [0, 0, 0.55], true),
          cz(0.28, 0.285, 0.06, 10, BRASS, [0, 0, 1.0], true),
          cx(0.08, 0.86, 5, BRONZE, [0, -0.05, 0]),
        ],
      },
    ],
    far: [
      two((s) => [dot(0.46, 7, 1, OAK2, [s * 0.68, 0.46, 0.62]), dot(0.46, 7, -1, OAK2, [s * 0.64, 0.46, 0.62])]),
      cz(0.28, 0.28, 2.7, 6, BRONZE, [0, 1.0, 0.35]),
      sl(
        [
          [1.1, 0.4],
          [1.1, 0.8],
          [-1.75, 0.12],
        ],
        0.42,
        OAK,
      ),
      bx(1.44, 0.8, 0.05, OAK2, [0, 1.15, 0.9]),
    ],
  }),
  { muzzle: [[0, 1.13, 1.75]], broken: { throw: { barrel: [0.1, -0.35, -0.2, 0.28, 0.25, 0], front: [0, 0, 0, 0, 0, 0.18] }, tilt: [0, 0, 0.1] } },
);
add(
  'ammo_wagon',
  'Ammunition wagon',
  'gunpowder',
  [1.1, 2.69, 1.2],
  (l) => ({
    body: [
      bx(0.7, 0.06, 1.6, OAK, [0, 0.46, -0.1]),
      two((s) => [bx(0.04, 0.24, 1.6, OAK2, [s * 0.36, 0.6, -0.1], [0, 0, -s * 0.1])]),
      bx(0.7, 0.24, 0.04, main(l), [0, 0.6, -0.9]),
      bx(0.7, 0.22, 0.04, OAK2, [0, 0.6, 0.7]),
      // canvas over the back half
      sl(
        [
          [-0.94, 0.7, 0.38],
          [-0.94, 1.02, 0.34],
          [-0.94, 1.2, 0.17],
          [-0.02, 1.2, 0.17],
          [-0.02, 1.02, 0.34],
          [-0.02, 0.7, 0.38],
        ],
        0.3,
        CANVAS,
      ),
      [
        [0.16, 0.2],
        [-0.16, 0.22],
        [0.0, 0.5],
      ].map(([x, z], i) => [
        cy(0.13, 0.13, 0.32, 7, i % 2 ? PINE : OAK, [x, 0.65, z]),
        cy(0.137, 0.137, 0.05, 7, IRON, [x, 0.7, z], undefined, true),
      ]),
      sl(
        [
          [0.7, 0.42],
          [0.7, 0.48],
          [1.75, 0.36],
          [1.75, 0.3],
        ],
        0.035,
        OAK2,
      ),
      bx(0.5, 0.05, 0.05, OAK2, [0, 0.36, 1.62]),
    ],
    parts: [
      axle('front', [0, 0.3, 0.5], [spoked(0.3, -0.48, 0.065, { n: 9, sp: 3 }), spoked(0.3, 0.48, 0.065, { n: 9, sp: 3 })]),
      axle('back', [0, 0.36, -0.6], [spoked(0.36, -0.48, 0.065, { n: 9, sp: 3 }), spoked(0.36, 0.48, 0.065, { n: 9, sp: 3 })]),
    ],
    far: [
      two((s) => [dot(0.3, 5, s, OAK2, [s * 0.5, 0.3, 0.5]), dot(0.36, 5, s, OAK2, [s * 0.5, 0.36, -0.6])]),
      bx(0.74, 0.28, 1.6, OAK, [0, 0.55, -0.1]),
      fr([0.74, 0.92], [0.34, 0.92], 0.5, CANVAS, [0, 0.7, -0.48]),
      bx(0.3, 0.25, 0.4, OAK2, [0, 0.72, 0.3]),
      bx(0.06, 0.05, 1.0, OAK2, [0, 0.38, 1.2]),
    ],
  }),
  { broken: { throw: { front: [0.1, -0.1, 0.3, 0, 0.5, 0.9] }, tilt: [0.16, 0, 0.12], dent: 0.05 } },
);

// ======================================================================= industrial
add(
  'howitzer',
  'Howitzer',
  'industrial',
  [1.22, 2.28, 1.12],
  (l) => ({
    body: [
      two((s) => [
        sl(
          [
            [0.25, 0.34],
            [0.25, 0.56],
            [-0.3, 0.5],
            [-1.3, 0.13],
            [-1.3, 0],
            [-1.15, 0],
          ],
          0.03,
          GUN,
          s * 0.15,
        ),
        // shield, bent back at the sides and the top
        sl(
          [
            [0.33, 0.3, 0.17],
            [0.36, 0.3, 0.17],
            [0.33, 0.9, 0.17],
            [0.2, 1.1, 0.14],
            [0.17, 1.1, 0.14],
            [0.3, 0.9, 0.17],
          ],
          0.17,
          blend('#6a7274', tone(l, 'c1'), 0.3) + '|9',
          s * 0.29,
        ),
      ]),
      bx(0.22, 0.24, 0.03, blend('#6a7274', tone(l, 'c1'), 0.3) + '|9', [0, 0.42, 0.34]),
      cx(0.05, 0.94, 6, GUN, [0, 0.4, 0.14]),
      bx(0.4, 0.16, 0.05, GUN, [0, 0.05, -1.3]),
      two((s) => [bx(0.13, 0.03, 0.16, OAK2, [s * 0.28, 0.5, -0.18]), ro([s * 0.28, 0.5, -0.18], [s * 0.15, 0.4, -0.1], 0.015, GUN, 3)]),
      badge(l, 0.09, [0.29, 0.72, 0.37], 0),
    ].map((g) => g),
    parts: [
      axle(
        'wheels',
        [0, 0.4, 0.14],
        [spoked(0.4, -0.52, 0.085, { n: 12, sp: 5, c: '#6b4b2f|1' }), spoked(0.4, 0.52, 0.085, { n: 12, sp: 5, c: '#6b4b2f|1' })],
      ),
      {
        id: 'barrel',
        kind: 'barrel',
        axis: 'x',
        at: [0, 0.64, 0.02],
        rest: -0.42,
        geo: [
          tube(
            [
              [-0.42, 0.11],
              [-0.2, 0.11],
              [-0.18, 0.1],
              [0.3, 0.095],
              [0.32, 0.08],
              [0.86, 0.074],
              [0.87, 0.092],
              [0.94, 0.092],
            ],
            STEEL,
            9,
          ),
          bx(0.2, 0.2, 0.14, GUN, [0, 0, -0.38]),
          cz(0.045, 0.045, 0.85, 6, GUN, [0, -0.13, 0.12]),
          bx(0.13, 0.08, 0.7, GUN, [0, -0.09, 0.1]),
        ],
      },
    ],
    far: [
      two((s) => [dot(0.4, 7, 1, IRON, [s * 0.54, 0.4, 0.14]), dot(0.4, 7, -1, IRON, [s * 0.5, 0.4, 0.14])]),
      part(new THREE.CylinderGeometry(0.08, 0.1, 1.3, 5), STEEL, [0, 0.74, 0.25], [1.15, 0, 0]),
      bx(0.9, 0.75, 0.04, '#6a7274|9', [0, 0.7, 0.3]),
      sl(
        [
          [0.25, 0.34],
          [0.25, 0.56],
          [-1.3, 0],
        ],
        0.17,
        GUN,
      ),
    ],
  }),
  { muzzle: [[0, 1.02, 0.88]], broken: { throw: { barrel: [0.1, -0.3, 0.2, 0.75, 0.2, 0], wheels: [0, 0, 0, 0, 0, 0.3] }, tilt: [0, 0, -0.2] } },
);
add(
  'gatling',
  'Gatling gun',
  'industrial',
  [1.01, 1.92, 1.1],
  (l) => ({
    body: [
      two((s) => [
        sl(
          [
            [0.1, 0.34],
            [0.14, 0.46],
            [-1.05, 0.06],
            [-1.05, 0],
            [-0.95, 0],
          ],
          0.03,
          OAK,
          s * 0.09,
        ),
        bx(0.17, 0.24, 0.26, main(l), [s * 0.28, 0.5, 0.06]),
        bx(0.18, 0.03, 0.27, IRON, [s * 0.28, 0.625, 0.06]),
      ]),
      cx(0.04, 0.8, 6, IRON, [0, 0.38, 0.08]),
      cy(0.05, 0.09, 0.2, 7, IRON, [0, 0.55, 0.08]),
      bx(0.24, 0.05, 0.1, IRON, [0, 0.03, -1.02]),
    ],
    parts: [
      axle('wheels', [0, 0.38, 0.08], [spoked(0.38, -0.43, 0.07, { n: 11 }), spoked(0.38, 0.43, 0.07, { n: 11 })]),
      {
        id: 'gun',
        kind: 'turret',
        axis: 'y',
        at: [0, 0.72, 0.06],
        geo: [
          cz(0.105, 0.105, 0.34, 9, BRASS, [0, 0, -0.22]),
          cz(0.07, 0.105, 0.06, 9, BRASS, [0, 0, -0.42]),
          fr([0.07, 0.12], [0.1, 0.16], 0.3, STEEL, [0, 0.08, -0.16]),
          ro([0.1, 0, -0.32], [0.2, 0, -0.32], 0.014, IRON, 4),
          ro([0.2, 0, -0.32], [0.2, -0.12, -0.32], 0.014, IRON, 4),
          bx(0.05, 0.06, 0.05, PINE, [0.23, -0.13, -0.32]),
          two((s) => [bx(0.025, 0.05, 0.9, BRASS, [s * 0.125, 0, 0.14])]),
        ],
      },
      {
        id: 'barrels',
        kind: 'rotor',
        axis: 'z',
        on: 'gun',
        at: [0, 0, 0],
        geo: [
          Array.from({ length: 7 }, (_, i) =>
            cz(0.022, 0.024, 0.86, 5, STEEL, [Math.sin((i / 7) * 6.283) * 0.07, Math.cos((i / 7) * 6.283) * 0.07, 0.36]),
          ),
          cz(0.1, 0.1, 0.05, 9, BRASS, [0, 0, 0.62]),
          cz(0.1, 0.1, 0.04, 9, BRASS, [0, 0, 0.22]),
          cz(0.02, 0.02, 0.7, 4, IRON, [0, 0, 0.32], true),
        ],
      },
    ],
    far: [
      two((s) => [dot(0.38, 7, 1, OAK2, [s * 0.44, 0.38, 0.08]), dot(0.38, 7, -1, OAK2, [s * 0.42, 0.38, 0.08])]),
      cz(0.09, 0.1, 1.2, 5, BRASS, [0, 0.72, 0.2]),
      bx(0.08, 0.3, 0.14, STEEL, [0, 0.95, -0.1]),
      sl(
        [
          [0.1, 0.34],
          [0.14, 0.48],
          [-1.05, 0],
        ],
        0.12,
        OAK,
      ),
    ],
  }),
  { muzzle: [[0, 0.72, 0.87]], broken: { throw: { gun: [0.15, -0.35, 0.1, 0.5, 0.6, 0.3], wheels: [0, 0, 0, 0, 0, -0.35] }, tilt: [0, 0, 0.25] } },
);
// The train: an engine, a wagon with a gun and one with rifle slits. Couple them 0.15 apart. They stand on rails of 0.9 between the wheels.
const plates = (l) => blend('#5f676c', tone(l, 'c1'), 0.28) + '|9';
const railWheels = (r, n = 9) => [
  two((s) => [cx(r, 0.07, n, IRON, [s * 0.45, 0, 0]), dot(r * 0.72, 7, s, '#7c2f22|0', [s * 0.492, 0, 0])]),
  cx(0.035, 0.86, 5, IRON, [0, 0, 0], true),
];
const rivets = (x, y, z0, z1, n, c) =>
  two((s) => Array.from({ length: n }, (_, i) => bx(0.02, 0.62, 0.035, c, [s * x, y, z0 + ((z1 - z0) * i) / (n - 1)])));
add(
  'armoured_train',
  'Armored train, engine',
  'industrial',
  [1.26, 3.97, 1.98],
  (l) => {
    const P = plates(l),
      D = blend('#474e52', tone(l, 'c1'), 0.2) + '|9';
    return {
      body: [
        bx(0.8, 0.16, 3.7, IRON, [0, 0.52, 0]),
        // boiler under plates
        lo(
          [
            [-0.5, 0.5, 0.5, 1.02, 0.7],
            [1.5, 0.5, 0.5, 1.02, 0.7],
          ],
          8,
          P,
        ),
        lo(
          [
            [1.5, 0.42, 0.42, 1.02],
            [1.74, 0.42, 0.42, 1.02],
            [1.8, 0.3, 0.3, 1.02],
          ],
          10,
          IRON,
        ),
        two((s) => [
          sl(
            [
              [1.72, 0.3],
              [1.72, 0.78],
              [1.5, 0.95],
              [-1.75, 0.95],
              [-1.75, 0.3],
              [-1.3, 0.42],
              [1.2, 0.42],
            ],
            0.03,
            P,
            s * 0.58,
          ),
          bx(0.02, 0.05, 3.3, D, [s * 0.62, 0.9, -0.1]),
        ]),
        // the plough
        sl(
          [
            [1.82, 0.12, 0.62],
            [2.12, 0.1, 0.12],
            [1.95, 0.6, 0.1],
            [1.78, 0.66, 0.55],
          ],
          0.5,
          D,
        ),
        // cab
        sl(
          [
            [-1.85, 0.6, 0.6],
            [-0.5, 0.6, 0.6],
            [-0.5, 1.45, 0.58],
            [-0.6, 1.72, 0.4],
            [-1.85, 1.72, 0.4],
            [-1.85, 1.45, 0.58],
          ],
          0.5,
          P,
        ),
        two((s) => [
          bx(0.02, 0.09, 0.34, BLACK, [s * 0.6, 1.3, -1.0]),
          bx(0.02, 0.09, 0.2, BLACK, [s * 0.6, 1.3, -1.5]),
          badge(l, 0.17, [s * 0.615, 0.98, -1.2], s),
        ]),
        lo(
          [
            [1.36, 0.17],
            [1.7, 0.13],
            [1.82, 0.22],
            [1.98, 0.24],
          ],
          9,
          IRON,
          [0, 0, 1.3],
          [-H, 0, 0],
        ),
        cy(0.16, 0.19, 0.26, 8, BRASS, [0, 1.6, 0.6]),
        cy(0.2, 0.22, 0.2, 8, D, [0, 1.58, 0.0]),
        cz(0.13, 0.11, 0.14, 8, BRASS, [0, 1.52, 1.66]),
        part(new THREE.CircleGeometry(0.1, 8), '#ffd98a|15', [0, 1.52, 1.74]),
      ],
      parts: [
        axle('w1', [0, 0.24, 1.3], railWheels(0.24)),
        axle('w2', [0, 0.36, 0.55], railWheels(0.36)),
        axle('w3', [0, 0.36, -0.25], railWheels(0.36)),
        axle('w4', [0, 0.24, -1.3], railWheels(0.24)),
      ],
      far: [
        bx(1.16, 0.6, 3.6, P, [0, 0.65, 0]),
        cz(0.45, 0.5, 2.1, 6, P, [0, 1.05, 0.75]),
        bx(1.16, 0.8, 1.35, P, [0, 1.32, -1.17]),
        cy(0.24, 0.16, 0.5, 5, IRON, [0, 1.75, 1.3]),
      ],
    };
  },
  {
    dirt: 0.15,
    lights: [[0, 1.52, 1.8]],
    smoke: [[0, 2.05, 1.3]],
    broken: { tilt: [0, 0, 0.42], gone: ['w1'], sink: -0.12, dent: 0.05 },
  },
);
add(
  'armoured_train_gun',
  'Armored train, gun wagon',
  'industrial',
  [1.27, 3.73, 1.82],
  (l) => {
    const P = plates(l),
      D = blend('#474e52', tone(l, 'c1'), 0.2) + '|9';
    return {
      body: [
        bx(0.8, 0.14, 3.2, IRON, [0, 0.5, 0]),
        sl(
          [
            [-1.6, 0.36, 0.6],
            [1.6, 0.36, 0.6],
            [1.6, 0.86, 0.6],
            [1.4, 1.02, 0.5],
            [-1.4, 1.02, 0.5],
            [-1.6, 0.86, 0.6],
          ],
          0.6,
          P,
        ),
        rivets(0.61, 0.62, -1.4, 1.4, 6, D),
        two((s) => [
          badge(l, 0.16, [s * 0.625, 0.64, 0.28], s),
          bx(0.12, 0.1, 0.14, IRON, [s * 0.3, 0.5, 1.7]),
          bx(0.12, 0.1, 0.14, IRON, [s * 0.3, 0.5, -1.7]),
        ]),
        bx(0.5, 0.18, 0.7, D, [0, 1.1, -1.0]),
        cy(0.6, 0.62, 0.1, 10, D, [0, 1.05, 0.3]),
      ],
      parts: [
        axle('w1', [0, 0.24, 1.15], railWheels(0.24)),
        axle('w2', [0, 0.24, 0.55], railWheels(0.24)),
        axle('w3', [0, 0.24, -0.55], railWheels(0.24)),
        axle('w4', [0, 0.24, -1.15], railWheels(0.24)),
        {
          id: 'turret',
          kind: 'turret',
          at: [0, 1.1, 0.3],
          geo: [
            lo(
              [
                [0, 0.56, 0.56],
                [0.42, 0.52, 0.52],
                [0.58, 0.36, 0.36],
              ],
              10,
              P,
              undefined,
              [-H, 0, 0],
              2,
            ),
            cy(0.13, 0.15, 0.16, 7, D, [-0.14, 0.64, -0.14]),
            bx(0.44, 0.34, 0.14, D, [0, 0.24, 0.5]),
          ],
        },
        {
          id: 'barrel',
          kind: 'barrel',
          axis: 'x',
          on: 'turret',
          at: [0, 0.26, 0.45],
          rest: -0.1,
          geo: two((s) =>
            tube(
              [
                [0, 0.075],
                [0.5, 0.07],
                [0.52, 0.055],
                [1.2, 0.05],
              ],
              GUN,
              7,
              { at: [s * 0.12, 0, 0] },
            ),
          ),
        },
      ],
      far: [
        bx(1.2, 0.66, 3.2, P, [0, 0.68, 0]),
        cy(0.45, 0.56, 0.5, 6, P, [0, 1.3, 0.3]),
        bx(0.32, 0.13, 1.2, GUN, [0, 1.42, 1.2]),
        bx(0.5, 0.2, 0.7, P, [0, 1.1, -1.0]),
      ],
    };
  },
  {
    dirt: 0.15,
    muzzle: [
      [-0.12, 1.5, 1.95],
      [0.12, 1.5, 1.95],
    ],
    broken: { tilt: [0, 0, -0.32], throw: { turret: [-0.5, 0.15, -0.3, 0.2, 0.7, 0.35] }, sink: -0.1 },
  },
);
add(
  'armoured_train_car',
  'Armored train, rifle wagon',
  'industrial',
  [1.27, 3.54, 2.1],
  (l) => {
    const P = plates(l),
      D = blend('#474e52', tone(l, 'c1'), 0.2) + '|9';
    return {
      body: [
        bx(0.8, 0.14, 3.2, IRON, [0, 0.5, 0]),
        sl(
          [
            [-1.6, 0.36, 0.6],
            [1.6, 0.36, 0.6],
            [1.6, 1.25, 0.6],
            [1.52, 1.52, 0.38],
            [-1.52, 1.52, 0.38],
            [-1.6, 1.25, 0.6],
          ],
          0.6,
          P,
        ),
        rivets(0.61, 0.8, -1.45, 1.45, 5, D),
        two((s) => [
          [-1.1, -0.37, 0.37, 1.1].map((z) => bx(0.02, 0.08, 0.3, BLACK, [s * 0.61, 1.08, z])),
          badge(l, 0.16, [s * 0.625, 0.7, 0.37], s),
          bx(0.12, 0.1, 0.14, IRON, [s * 0.3, 0.5, 1.7]),
          bx(0.12, 0.1, 0.14, IRON, [s * 0.3, 0.5, -1.7]),
        ]),
        cy(0.24, 0.27, 0.22, 8, D, [0, 1.62, 0.8]),
        cy(0.24, 0.27, 0.22, 8, D, [0, 1.62, -0.8]),
      ],
      parts: [axle('w1', [0, 0.24, 1.1], railWheels(0.24)), axle('w2', [0, 0.24, -1.1], railWheels(0.24)), flagpole(l, [0, 1.5, 0], 0.6)],
      far: [
        sl(
          [
            [-1.6, 0.36, 0.6],
            [1.6, 0.36, 0.6],
            [1.6, 1.25, 0.6],
            [1.52, 1.52, 0.38],
            [-1.52, 1.52, 0.38],
            [-1.6, 1.25, 0.6],
          ],
          0.6,
          P,
        ),
        bx(0.4, 0.2, 0.4, D, [0, 1.6, 0.8]),
        bx(0.4, 0.2, 0.4, D, [0, 1.6, -0.8]),
        two((s) => [bx(0.02, 0.1, 2.6, BLACK, [s * 0.61, 1.08, 0])]),
      ],
    };
  },
  { dirt: 0.15, broken: { tilt: [0, 0, 0.36], gone: ['flag'], sink: -0.12, dent: 0.06 } },
);
add(
  'steam_tractor',
  'Steam tractor',
  'industrial',
  [1.66, 2.74, 1.86],
  (l) => {
    const P = blend('#3e5a44', tone(l, 'c1'), 0.45) + '|9';
    return {
      body: [
        lo(
          [
            [-0.25, 0.3, 0.3, 0.8],
            [1.0, 0.3, 0.3, 0.8],
          ],
          10,
          P,
        ),
        lo(
          [
            [1.0, 0.32, 0.32, 0.8],
            [1.2, 0.32, 0.32, 0.8],
            [1.23, 0.24, 0.24, 0.8],
          ],
          10,
          IRON,
        ),
        cz(0.312, 0.312, 0.05, 10, BRASS, [0, 0.8, 0.35], true),
        cz(0.312, 0.312, 0.05, 10, BRASS, [0, 0.8, 0.9], true),
        bx(0.56, 0.62, 0.45, P, [0, 0.72, -0.4]),
        lo(
          [
            [1.05, 0.09],
            [1.65, 0.075],
            [1.72, 0.14],
            [1.86, 0.15],
          ],
          8,
          IRON,
          [0, 0, 1.05],
          [-H, 0, 0],
        ),
        bx(0.8, 0.07, 0.9, OAK2, [0, 0.42, -0.95]),
        bx(0.7, 0.4, 0.3, P, [0, 0.62, -1.25]),
        // roof on four posts
        bx(1.0, 0.05, 1.9, tone(l, 'c1') + '|1', [0, 1.72, -0.45]),
        bx(1.04, 0.09, 0.03, second(l), [0, 1.69, 0.51]),
        two((s) => [
          ro([s * 0.4, 0.45, -1.3], [s * 0.42, 1.72, -1.3], 0.022, BRASS, 4),
          ro([s * 0.3, 0.95, 0.4], [s * 0.42, 1.72, 0.42], 0.022, BRASS, 4),
        ]),
        bx(0.2, 0.18, 0.5, GUN, [0, 1.16, 0.2]),
        bx(0.5, 0.12, 0.2, GUN, [0, 0.42, 1.0]),
      ],
      parts: [
        axle(
          'back',
          [0, 0.58, -0.62],
          [spoked(0.58, -0.58, 0.24, { n: 10, sp: 3, c: '#8c2f22|0', t: 0.07 }), spoked(0.58, 0.58, 0.24, { n: 10, sp: 3, c: '#8c2f22|0', t: 0.07 })],
        ),
        axle(
          'front',
          [0, 0.34, 1.0],
          [spoked(0.34, -0.4, 0.13, { n: 7, sp: 2, c: '#8c2f22|0' }), spoked(0.34, 0.4, 0.13, { n: 7, sp: 2, c: '#8c2f22|0' })],
        ),
        {
          id: 'flywheel',
          kind: 'wheel',
          axis: 'x',
          at: [0.38, 1.18, 0.15],
          geo: spoked(0.27, 0, 0.06, { n: 7, sp: 2, c: BRASS, t: 0.05, hub: 0.05 }),
        },
      ],
      far: [
        cz(0.31, 0.31, 1.5, 5, P, [0, 0.8, 0.45]),
        two((s) => [dot(0.58, 7, s, IRON, [s * 0.68, 0.58, -0.62]), dot(0.34, 6, s, IRON, [s * 0.45, 0.34, 1.0])]),
        bx(1.0, 0.05, 1.9, tone(l, 'c1') + '|1', [0, 1.72, -0.45]),
        bx(0.7, 0.6, 1.0, P, [0, 0.7, -0.9]),
        cy(0.12, 0.08, 0.8, 4, IRON, [0, 1.45, 1.05], undefined, true),
      ],
    };
  },
  {
    smoke: [[0, 1.98, 1.05]],
    broken: { throw: { flywheel: [0.4, -1.1, 0.4, 0, 0, 1.4], front: [0.2, -0.12, 0.2, 0, 0.6, 0.2] }, tilt: [0.14, 0, 0.12], dent: 0.05 },
  },
);

// ======================================================================= world wars
add(
  'light_tank',
  'Light tank',
  'worldwar',
  [1.18, 2.53, 1.28],
  (l) => {
    const C = olive(l),
      P = oliveP(l);
    return {
      body: [
        two((s) => {
          const x = s * 0.45;
          return [
            sl(
              [
                [-0.95, 0.0],
                [0.45, 0.0],
                [0.95, 0.26],
                [1.05, 0.5],
                [0.96, 0.7],
                [0.74, 0.76],
                [-0.95, 0.42],
                [-1.08, 0.22],
              ],
              0.095,
              TRACK,
              x,
            ),
            sl(
              [
                [-0.9, 0.09],
                [0.45, 0.1],
                [0.6, 0.48],
                [-0.86, 0.32],
              ],
              0.015,
              P,
              x + s * 0.1,
            ),
            [-0.72, -0.44, -0.16, 0.12, 0.4].map((z) => dot(0.075, 6, s, RUBBER, [x + s * 0.12, 0.1, z])),
          ];
        }),
        sl(
          [
            [-1.0, 0.2, 0.34],
            [0.72, 0.2, 0.34],
            [0.86, 0.42, 0.34],
            [0.34, 0.58, 0.34],
            [0.26, 0.86, 0.3],
            [-0.36, 0.86, 0.3],
            [-0.5, 0.7, 0.34],
            [-1.05, 0.58, 0.34],
          ],
          0.34,
          C,
        ),
        // the tail that keeps it from tipping back into a trench
        two((s) => [ro([s * 0.24, 0.42, -1.0], [s * 0.16, 0.16, -1.42], 0.03, P, 4)]),
        bx(0.42, 0.04, 0.16, P, [0, 0.16, -1.4]),
        bx(0.3, 0.04, 0.02, BLACK, [0, 0.76, 0.3], [-0.27, 0, 0]),
        cz(0.06, 0.06, 0.5, 6, GUN, [0.3, 0.66, -0.75]),
        [0, 1, 2].map((i) => bx(0.4, 0.02, 0.05, BLACK, [-0.02, 0.69 - i * 0.045, -0.62 - i * 0.16], [0.22, 0, 0])),
      ],
      parts: [
        axle(
          'sprocket',
          [0, 0.45, 0.74],
          two((s) => [cx(0.27, 0.05, 10, P, [s * 0.555, 0, 0]), dot(0.1, 6, s, GUN, [s * 0.59, 0, 0])]),
        ),
        {
          id: 'turret',
          kind: 'turret',
          at: [0, 0.86, -0.04],
          geo: [
            lo(
              [
                [0, 0.32, 0.32],
                [0.27, 0.27, 0.27],
                [0.33, 0.2, 0.2],
              ],
              8,
              C,
              undefined,
              [-H, 0, 0],
              2,
            ),
            cy(0.1, 0.12, 0.1, 6, P, [0, 0.37, -0.02]),
            badge(l, 0.09, [0.292, 0.14, 0], 1),
            badge(l, 0.09, [-0.292, 0.14, 0], -1),
          ],
        },
        {
          id: 'barrel',
          kind: 'barrel',
          axis: 'x',
          on: 'turret',
          at: [0, 0.16, 0.26],
          geo: [
            bx(0.2, 0.18, 0.1, P, [0, 0, 0.0]),
            tube(
              [
                [0.02, 0.05],
                [0.16, 0.05],
                [0.17, 0.034],
                [0.5, 0.032],
              ],
              GUN,
              7,
            ),
          ],
        },
      ],
      far: [
        two((s) => [
          sl(
            [
              [-0.95, 0],
              [0.5, 0],
              [1.02, 0.5],
              [0.7, 0.76],
              [-1.0, 0.4],
            ],
            0.1,
            TRACK,
            s * 0.45,
          ),
        ]),
        bx(0.68, 0.55, 1.6, C, [0, 0.5, -0.2]),
        cy(0.24, 0.32, 0.38, 6, C, [0, 1.03, -0.04]),
        bx(0.06, 0.06, 0.5, GUN, [0, 1.02, 0.45]),
      ],
    };
  },
  { muzzle: [[0, 1.02, 0.74]], broken: { throw: { turret: [0.38, -0.2, -0.1, 0.25, 0.8, -0.5] }, tilt: [0.06, 0, 0.08] } },
);
add(
  'medium_tank',
  'Medium tank',
  'worldwar',
  [1.41, 2.85, 1.8],
  (l) => {
    const C = olive(l),
      P = oliveP(l);
    return {
      body: [
        tracks({ L: 2.5, W: 1.32, t: 0.26, h: 0.52, n: 6, r: 0.14, c: P, up: 0.24 }),
        sl(
          [
            [-1.22, 0.24, 0.4],
            [1.0, 0.2, 0.4],
            [1.22, 0.38, 0.4],
            [1.12, 0.52, 0.4],
          ],
          0.4,
          P,
        ),
        sl(
          [
            [-1.28, 0.5, 0.66],
            [1.16, 0.5, 0.66],
            [0.72, 0.84, 0.52],
            [-1.05, 0.84, 0.52],
          ],
          0.6,
          C,
        ),
        // bow gun, hatch, tools, engine grille, spare wheels, exhaust
        part(new THREE.IcosahedronGeometry(0.09, 0), P, [0.28, 0.66, 0.98]),
        ro([0.28, 0.66, 1.0], [0.28, 0.67, 1.24], 0.018, GUN, 4),
        bx(0.24, 0.06, 0.18, P, [-0.25, 0.84, 0.62], [0.2, 0, 0]),
        [0, 1, 2].map((i) => bx(0.66, 0.025, 0.07, BLACK, [0, 0.848, -0.62 - i * 0.14])),
        two((s) => [cz(0.055, 0.055, 0.3, 6, GUN, [s * 0.38, 0.66, -1.25]), badge(l, 0.11, [s * 0.665, 0.66, -0.55], s).map((g) => g.rotateZ(0))]),
        bx(0.8, 0.13, 0.2, CANVAS, [0, 0.9, -1.0]),
        ro([-0.3, 0.86, 0.3], [-0.3, 0.88, -0.4], 0.02, PINE, 3),
      ],
      parts: [
        sprocket(1.32, 0.33, 1.05, 0.15, P),
        {
          id: 'turret',
          kind: 'turret',
          at: [0, 0.85, 0.08],
          geo: [
            lo(
              [
                [0, 0.4, 0.44, 0.02, 0.85],
                [0.2, 0.42, 0.47, 0.04, 0.85],
                [0.34, 0.3, 0.33, 0.04, 0.85],
              ],
              10,
              C,
              undefined,
              [-H, 0, 0],
              2,
            ),
            cy(0.13, 0.14, 0.09, 8, P, [-0.12, 0.38, -0.08]),
            bx(0.5, 0.16, 0.16, P, [0, 0.18, -0.48]),
            ro([0.24, 0.34, -0.3], [0.26, 0.95, -0.36], 0.008, GUN, 3),
            ro([-0.12, 0.47, 0.1], [-0.12, 0.5, 0.42], 0.016, GUN, 4),
          ],
        },
        {
          id: 'barrel',
          kind: 'barrel',
          axis: 'x',
          on: 'turret',
          at: [0, 0.18, 0.4],
          geo: [
            bx(0.36, 0.22, 0.14, P, [0, 0, 0.02]),
            tube(
              [
                [0.05, 0.06],
                [0.2, 0.056],
                [0.22, 0.042],
                [0.86, 0.036],
                [0.87, 0.052],
                [0.96, 0.052],
              ],
              GUN,
              8,
            ),
          ],
        },
      ],
      far: [
        two((s) => [
          sl(
            [
              [-1.05, 0],
              [1.0, 0],
              [1.25, 0.3],
              [1.1, 0.52],
              [-1.25, 0.5],
            ],
            0.13,
            TRACK,
            s * 0.53,
          ),
        ]),
        fr([1.32, 2.44], [1.04, 1.78], 0.34, C, [0, 0.5, -0.06], -0.1),
        cy(0.32, 0.44, 0.34, 6, C, [0, 1.02, 0.04]),
        bx(0.08, 0.08, 0.95, GUN, [0, 1.04, 0.9]),
      ],
    };
  },
  {
    muzzle: [[0, 1.03, 1.45]],
    smoke: [[0.38, 0.7, -1.45]],
    broken: { throw: { turret: [-0.35, -0.02, -0.25, 0.12, 0.9, 0.38] }, tilt: [0.03, 0, -0.07] },
  },
);
add(
  'heavy_tank',
  'Heavy tank',
  'worldwar',
  [1.79, 4.15, 1.43],
  (l) => {
    const C = sand(l),
      P = sandP(l);
    return {
      body: [
        tracks({ L: 3.1, W: 1.7, t: 0.36, h: 0.56, n: 7, r: 0.17, c: P, up: 0.26, front: 0.3 }),
        sl(
          [
            [-1.5, 0.22, 0.5],
            [1.25, 0.2, 0.5],
            [1.5, 0.42, 0.5],
            [1.42, 0.56, 0.5],
          ],
          0.5,
          P,
        ),
        // boxy hull, wide over the tracks
        sl(
          [
            [-1.58, 0.54, 0.86],
            [1.08, 0.54, 0.86],
            [1.02, 0.86, 0.82],
            [-1.5, 0.86, 0.82],
          ],
          0.8,
          C,
        ),
        sl(
          [
            [1.02, 0.54, 0.5],
            [1.5, 0.5, 0.5],
            [1.46, 0.62, 0.5],
            [1.02, 0.66, 0.5],
          ],
          0.5,
          C,
        ),
        two((s) => [
          [-1.0, -0.3, 0.4].map((z) => bx(0.025, 0.24, 0.62, P, [s * 0.875, 0.5, z])),
          bx(0.33, 0.03, 0.42, P, [s * 0.68, 0.55, 1.3], [0.12, 0, 0]),
          cy(0.09, 0.09, 0.42, 7, GUN, [s * 0.3, 0.85, -1.6]),
        ]),
        bx(0.36, 0.09, 0.03, BLACK, [-0.42, 0.74, 1.05]),
        part(new THREE.IcosahedronGeometry(0.1, 0), P, [0.42, 0.72, 1.06]),
        ro([0.42, 0.72, 1.1], [0.42, 0.72, 1.34], 0.02, GUN, 4),
        [0, 1].map((i) => bx(0.5, 0.025, 0.36, BLACK, [(i - 0.5) * 0.7, 0.868, -1.05])),
      ],
      parts: [
        sprocket(1.7, 0.36, 1.3, 0.19, P),
        {
          id: 'turret',
          kind: 'turret',
          at: [0, 0.87, 0.0],
          geo: [
            sl(
              [
                [-0.78, 0, 0.42],
                [-0.3, 0, 0.56],
                [0.52, 0, 0.5],
                [0.48, 0.4, 0.46],
                [-0.3, 0.44, 0.52],
                [-0.76, 0.42, 0.38],
              ],
              0.5,
              C,
            ),
            cy(0.17, 0.18, 0.15, 8, P, [-0.24, 0.48, -0.2]),
            bx(0.66, 0.24, 0.18, P, [0, 0.2, -0.88]),
            badge(l, 0.13, [0.56, 0.22, -0.1], 1),
            badge(l, 0.13, [-0.56, 0.22, -0.1], -1),
          ],
        },
        {
          id: 'barrel',
          kind: 'barrel',
          axis: 'x',
          on: 'turret',
          at: [0, 0.2, 0.52],
          geo: [
            bx(0.8, 0.3, 0.14, P, [0, 0, 0.02]),
            tube(
              [
                [0.06, 0.1],
                [0.3, 0.09],
                [0.32, 0.066],
                [1.72, 0.052],
                [1.74, 0.088],
                [1.94, 0.088],
              ],
              GUN,
              8,
            ),
            bx(0.24, 0.06, 0.07, BLACK, [0, 0, 1.84]),
          ],
        },
      ],
      far: [
        two((s) => [
          sl(
            [
              [-1.3, 0],
              [1.25, 0],
              [1.55, 0.3],
              [1.4, 0.56],
              [-1.55, 0.5],
            ],
            0.18,
            TRACK,
            s * 0.67,
          ),
        ]),
        bx(1.7, 0.34, 2.6, C, [0, 0.7, -0.22]),
        fr([1.06, 1.3], [0.96, 1.2], 0.42, C, [0, 0.87, -0.12]),
        bx(0.13, 0.13, 1.95, GUN, [0, 1.07, 1.45]),
      ],
    };
  },
  {
    muzzle: [[0, 1.07, 2.46]],
    smoke: [
      [0.3, 1.05, -1.6],
      [-0.3, 1.05, -1.6],
    ],
    broken: { throw: { turret: [0.45, -0.1, -0.35, -0.12, -0.7, -0.34] }, tilt: [-0.04, 0, 0.06] },
  },
);
const lorry = (C, P, o = {}) => [
  chassis(2.35, 0.8, 0.36),
  // bonnet, grille, wings, cab
  sl(
    [
      [0.5, 0.4, 0.24],
      [1.16, 0.4, 0.22],
      [1.16, 0.74, 0.2],
      [0.5, 0.8, 0.25],
    ],
    0.24,
    C,
  ),
  bx(0.34, 0.24, 0.02, BLACK, [0, 0.58, 1.17]),
  two((s) => [
    sl(
      [
        [0.44, 0.34],
        [0.6, 0.56],
        [1.04, 0.56],
        [1.22, 0.36],
        [1.22, 0.42],
        [1.06, 0.62],
        [0.58, 0.62],
        [0.36, 0.4],
      ],
      0.11,
      P,
      s * 0.36,
    ),
    cz(0.06, 0.05, 0.07, 6, GUN, [s * 0.3, 0.7, 1.15]),
    part(new THREE.CircleGeometry(0.048, 6), '#ffe2a0|15', [s * 0.3, 0.7, 1.19]),
  ]),
  bx(0.84, 0.06, 0.05, GUN, [0, 0.36, 1.28]),
  o.cab !== false && [
    sl(
      [
        [-0.1, 0.42, 0.42],
        [0.5, 0.42, 0.42],
        [0.5, 0.82, 0.42],
        [0.4, 1.16, 0.38],
        [-0.1, 1.18, 0.38],
      ],
      0.42,
      C,
    ),
    bx(0.66, 0.22, 0.02, GLASS, [0, 0.98, 0.47], [-0.29, 0, 0]),
    two((s) => [bx(0.02, 0.2, 0.32, GLASS, [s * 0.408, 0.98, 0.2], [0, 0, s * 0.11])]),
  ],
];
add(
  'truck',
  'Truck',
  'worldwar',
  [0.96, 2.75, 1.4],
  (l) => {
    const C = olive(l),
      P = oliveP(l),
      K = blend('#a59a70', tone(l, 'c1'), 0.25) + '|6';
    return {
      body: [
        lorry(C, P),
        bx(0.94, 0.07, 1.36, P, [0, 0.5, -0.76]),
        two((s) => [bx(0.03, 0.22, 1.36, C, [s * 0.46, 0.64, -0.76])]),
        bx(0.9, 0.22, 0.03, C, [0, 0.64, -1.43]),
        // canvas on hoops
        sl(
          [
            [-1.42, 0.74, 0.46],
            [-1.42, 1.14, 0.44],
            [-1.42, 1.36, 0.22],
            [-0.96, 1.4, 0.22],
            [-0.5, 1.4, 0.22],
            [-0.12, 1.36, 0.22],
            [-0.12, 1.14, 0.44],
            [-0.12, 0.74, 0.46],
          ],
          0.4,
          K,
        ),
        bx(0.6, 0.42, 0.02, BLACK, [0, 0.96, -1.425]),
        two((s) => badge(l, 0.13, [s * 0.47, 0.96, -0.78], s)),
      ],
      parts: [
        axle('front', [0, 0.22, 0.82], tyres(0.22, 0.38, 0.13, 9, P)),
        axle('mid', [0, 0.22, -0.55], tyres(0.22, 0.38, 0.18, 9, P)),
        axle('back', [0, 0.22, -1.06], tyres(0.22, 0.38, 0.18, 9, P)),
      ],
      far: [
        bx(0.92, 0.18, 2.4, TRACK, [0, 0.26, -0.1]),
        bx(0.5, 0.4, 0.7, C, [0, 0.56, 0.84]),
        fr([0.84, 0.66], [0.76, 0.5], 0.74, C, [0, 0.42, 0.2], -0.04),
        fr([0.94, 1.32], [0.5, 1.3], 0.9, K, [0, 0.48, -0.76]),
      ],
    };
  },
  {
    lights: [
      [0.3, 0.7, 1.25],
      [-0.3, 0.7, 1.25],
    ],
    broken: { throw: { front: [0.2, 0, 0.2, 0, 0.4, 0.3] }, tilt: [0.1, 0, 0.14], dent: 0.06 },
  },
);
add(
  'half_track',
  'Half-track',
  'worldwar',
  [1.09, 2.97, 1.33],
  (l) => {
    const C = olive(l),
      P = oliveP(l);
    return {
      body: [
        lorry(C, P, { cab: false }),
        // armoured cab with slits, open box behind
        sl(
          [
            [-0.1, 0.42, 0.44],
            [0.52, 0.42, 0.44],
            [0.52, 0.8, 0.44],
            [0.34, 1.08, 0.42],
            [-0.1, 1.08, 0.42],
          ],
          0.42,
          C,
        ),
        two((s) => [bx(0.22, 0.05, 0.02, BLACK, [s * 0.19, 0.96, 0.44], [-0.57, 0, 0]), bx(0.02, 0.05, 0.2, BLACK, [s * 0.44, 0.96, 0.12])]),
        bx(0.92, 0.06, 1.32, P, [0, 0.5, -0.74]),
        two((s) => [
          bx(0.035, 0.48, 1.32, C, [s * 0.5, 0.76, -0.74], [0, 0, -s * 0.06]),
          bx(0.12, 0.05, 1.2, OAK2, [s * 0.4, 0.68, -0.74]),
          badge(l, 0.13, [s * 0.535, 0.78, -0.5], s),
          sl(
            [
              [-1.16, 0.0],
              [-0.36, 0.0],
              [-0.14, 0.24],
              [-0.24, 0.42],
              [-1.24, 0.42],
              [-1.38, 0.2],
            ],
            0.11,
            TRACK,
            s * 0.41,
          ),
          [-1.08, -0.84, -0.6, -0.38].map((z) => dot(0.105, 7, s, P, [s * 0.532, 0.13, z])),
          dot(0.15, 8, s, P, [s * 0.532, 0.25, -0.28]),
        ]),
        bx(0.96, 0.48, 0.035, C, [0, 0.76, -1.4]),
        cz(0.12, 0.12, 0.5, 7, GUN, [0, 0.42, 1.3]).rotateX(0),
      ],
      parts: [
        axle('front', [0, 0.22, 0.82], tyres(0.22, 0.38, 0.13, 9, P)),
        {
          id: 'turret',
          kind: 'turret',
          at: [0, 1.08, -0.02],
          geo: [cy(0.17, 0.17, 0.04, 8, GUN, [0, 0.02, 0]), bx(0.24, 0.18, 0.02, P, [0, 0.16, 0.14])],
        },
        {
          id: 'barrel',
          kind: 'barrel',
          axis: 'x',
          on: 'turret',
          at: [0, 0.17, 0.02],
          geo: [
            bx(0.07, 0.09, 0.26, GUN, [0, 0, 0]),
            tube(
              [
                [0.12, 0.026],
                [0.6, 0.02],
              ],
              GUN,
              6,
            ),
            bx(0.09, 0.08, 0.1, P, [0.08, -0.02, 0.02]),
          ],
        },
      ],
      far: [
        bx(0.92, 0.36, 1.2, TRACK, [0, 0.2, -0.76]),
        bx(0.5, 0.4, 0.7, C, [0, 0.56, 0.84]),
        bx(0.8, 0.3, 0.3, RUBBER, [0, 0.2, 0.82]),
        fr([0.88, 0.62], [0.84, 0.46], 0.66, C, [0, 0.42, 0.2], -0.06),
        bx(1.04, 0.5, 1.32, C, [0, 0.74, -0.74]),
        bx(0.06, 0.06, 0.6, GUN, [0, 1.25, 0.3]),
      ],
    };
  },
  {
    muzzle: [[0, 1.25, 0.6]],
    lights: [[0.3, 0.7, 1.25]],
    broken: { throw: { turret: [0.3, -0.3, -0.5, 0.5, 0.4, 0.6], front: [0.1, 0, 0.1, 0, 0.5, 0.2] }, tilt: [0.07, 0, -0.12], dent: 0.05 },
  },
);
add(
  'field_gun',
  'Field gun',
  'worldwar',
  [1.43, 2.92, 0.92],
  (l) => {
    const C = olive(l),
      P = oliveP(l);
    return {
      body: [
        // two legs spread behind
        two((s) => [
          ro([s * 0.14, 0.34, 0.0], [s * 0.62, 0.08, -1.3], 0.05, P, 5),
          bx(0.16, 0.22, 0.06, GUN, [s * 0.63, 0.1, -1.34], [0, -s * 0.35, 0]),
        ]),
        cx(0.05, 0.86, 6, GUN, [0, 0.29, 0.08]),
        bx(0.34, 0.16, 0.34, P, [0, 0.4, 0.04]),
        // sloped shield with wings
        two((s) => [
          sl(
            [
              [0.3, 0.26, 0.2],
              [0.33, 0.26, 0.2],
              [0.13, 0.92, 0.18],
              [0.1, 0.92, 0.18],
            ],
            0.2,
            C,
            s * 0.31,
          ),
          part(
            slab(
              [
                [-0.015, 0.0],
                [0.015, 0.0],
                [0.015, 0.5],
                [-0.015, 0.56],
              ],
              0.12,
            ),
            C,
            [s * 0.6, 0.3, 0.17],
            [-0.3, -s * 0.6, 0],
          ),
        ]),
        bx(0.24, 0.17, 0.03, C, [0, 0.33, 0.3], [-0.29, 0, 0]),
      ],
      parts: [
        axle('wheels', [0, 0.29, 0.08], tyres(0.29, 0.44, 0.13, 10, P)),
        {
          id: 'barrel',
          kind: 'barrel',
          axis: 'x',
          at: [0, 0.56, 0.05],
          rest: -0.05,
          geo: [
            tube(
              [
                [-0.34, 0.07],
                [0.3, 0.066],
                [0.32, 0.05],
                [1.28, 0.038],
                [1.29, 0.07],
                [1.46, 0.07],
              ],
              GUN,
              8,
            ),
            bx(0.17, 0.17, 0.2, GUN, [0, 0, -0.36]),
            cz(0.04, 0.04, 0.9, 6, P, [0, 0.1, 0.1]),
            bx(0.12, 0.06, 0.8, P, [0, -0.08, 0.08]),
            bx(0.17, 0.05, 0.05, BLACK, [0, 0, 1.38]),
          ],
        },
      ],
      far: [
        two((s) => [cx(0.29, 0.13, 5, RUBBER, [s * 0.44, 0.29, 0.08]), bx(0.06, 0.06, 1.35, P, [s * 0.36, 0.2, -0.64], [-0.2, s * -0.35, 0])]),
        bx(1.15, 0.64, 0.03, C, [0, 0.6, 0.2], [-0.29, 0, 0]),
        bx(0.09, 0.09, 1.8, GUN, [0, 0.6, 0.6]),
      ],
    };
  },
  { muzzle: [[0, 0.63, 1.52]], broken: { throw: { barrel: [0, -0.18, 0.1, 0.3, 0.2, 0], wheels: [0, 0, 0, 0, 0, 0.3] }, tilt: [0, 0, 0.22] } },
);
add(
  'aa_gun',
  'Anti-air gun',
  'worldwar',
  [2.45, 2.45, 2.03],
  (l) => {
    const C = olive(l),
      P = oliveP(l);
    return {
      body: [
        // a cross on the ground with feet
        bx(0.22, 0.12, 2.3, P, [0, 0.12, 0]),
        bx(2.3, 0.12, 0.22, P, [0, 0.12, 0]),
        [
          [0, 1.08],
          [0, -1.08],
          [1.08, 0],
          [-1.08, 0],
        ].map(([x, z]) => cy(0.13, 0.15, 0.08, 7, GUN, [x, 0.04, z])),
        cy(0.26, 0.36, 0.26, 8, P, [0, 0.3, 0]),
        // shells ready beside it
        [0, 1, 2].map((i) => [
          cy(0.045, 0.045, 0.26, 5, BRASS, [0.62 + i * 0.11, 0.13, 0.55]),
          cy(0.0, 0.045, 0.12, 5, GUN, [0.62 + i * 0.11, 0.32, 0.55]),
        ]),
      ],
      parts: [
        {
          id: 'turret',
          kind: 'turret',
          at: [0, 0.43, 0],
          geo: [
            cy(0.34, 0.3, 0.07, 10, GUN, [0, 0.03, 0]),
            two((s) => [
              sl(
                [
                  [-0.22, 0.05],
                  [0.2, 0.05],
                  [0.08, 0.5],
                  [-0.12, 0.5],
                ],
                0.035,
                C,
                s * 0.17,
              ),
              bx(0.32, 0.6, 0.03, C, [s * 0.34, 0.36, 0.3], [-0.15, -s * 0.25, 0]),
              bx(0.14, 0.03, 0.14, OAK2, [s * 0.42, 0.18, -0.28]),
              badge(l, 0.09, [s * 0.215, 0.24, 0], s),
            ]),
          ],
        },
        {
          id: 'barrel',
          kind: 'barrel',
          axis: 'x',
          on: 'turret',
          at: [0, 0.44, -0.02],
          rest: -0.85,
          geo: [
            tube(
              [
                [-0.42, 0.075],
                [0.34, 0.07],
                [0.36, 0.05],
                [1.3, 0.036],
                [1.31, 0.056],
                [1.42, 0.056],
              ],
              GUN,
              8,
            ),
            bx(0.19, 0.2, 0.26, GUN, [0, 0, -0.42]),
            bx(0.14, 0.08, 0.85, P, [0, -0.1, 0.04]),
            cz(0.035, 0.035, 0.8, 5, P, [0, 0.1, 0.12]),
            cx(0.05, 0.42, 6, GUN, [0, 0, 0]),
          ],
        },
      ],
      far: [
        bx(0.22, 0.14, 2.3, P, [0, 0.12, 0]),
        bx(2.3, 0.14, 0.22, P, [0, 0.12, 0]),
        fr([0.5, 0.5], [0.3, 0.3], 0.7, C, [0, 0.18, 0]),
        bx(0.9, 0.55, 0.03, C, [0, 0.8, 0.28]),
        part(new THREE.BoxGeometry(0.1, 0.1, 1.9), GUN, [0, 1.2, 0.32], [-0.85, 0, 0]),
      ],
    };
  },
  { muzzle: [[0, 1.94, 0.92]], broken: { throw: { turret: [0.15, -0.2, 0.05, 0.3, 0.6, 0.35], barrel: [0, 0, 0, 0.9, 0, 0] }, tilt: [0, 0, 0.05] } },
);

// ======================================================================= modern
const greyP = (l, k = 0.12) => blend('#5f665c', tone(l, 'c1'), k) + '|0',
  greyC = (l, k = 0.12) => blend('#747b6a', tone(l, 'c1'), k) + '|14';
add(
  'battle_tank',
  'Main battle tank',
  'modern',
  [1.72, 4.37, 1.71],
  (l) => {
    const C = greyC(l),
      P = greyP(l);
    return {
      body: [
        tracks({ L: 3.0, W: 1.62, t: 0.3, h: 0.46, n: 7, r: 0.15, c: P, up: 0.24, front: 0.34 }),
        // low wedge hull
        sl(
          [
            [-1.55, 0.22, 0.52],
            [1.2, 0.2, 0.52],
            [1.62, 0.44, 0.52],
            [1.5, 0.54, 0.6],
            [0.75, 0.72, 0.66],
            [-1.55, 0.72, 0.66],
          ],
          0.55,
          C,
        ),
        two((s) => [
          // skirts in plates
          [-1.12, -0.36, 0.4].map((z, i) => bx(0.04, 0.34, 0.72, i === 2 ? C : P, [s * 0.84, 0.5, z])),
          sl(
            [
              [0.78, 0.33],
              [1.44, 0.4],
              [1.36, 0.58],
              [0.78, 0.68],
            ],
            0.02,
            C,
            s * 0.84,
          ),
          bx(0.3, 0.04, 2.9, P, [s * 0.7, 0.7, -0.1]),
          bx(0.12, 0.06, 0.03, '#ffe2a0|15', [s * 0.5, 0.56, 1.46]),
        ]),
        [0, 1, 2, 3].map((i) => bx(0.9, 0.02, 0.07, BLACK, [0, 0.73, -0.95 - i * 0.14])),
        bx(0.7, 0.16, 0.03, BLACK, [0, 0.52, -1.57]),
      ],
      parts: [
        sprocket(1.62, 0.27, -1.3, 0.15, P),
        {
          id: 'turret',
          kind: 'turret',
          at: [0, 0.73, 0.08],
          geo: [
            // arrow-shaped turret with a long back
            sl(
              [
                [-1.05, 0.06, 0.52],
                [-0.2, 0.0, 0.64],
                [0.3, 0.02, 0.64],
                [0.92, 0.14, 0.26],
                [0.4, 0.4, 0.44],
                [-1.02, 0.42, 0.44],
              ],
              0.6,
              C,
            ),
            cy(0.14, 0.15, 0.08, 7, P, [-0.22, 0.45, -0.2]),
            bx(0.16, 0.16, 0.14, P, [0.26, 0.48, 0.12]),
            bx(0.12, 0.08, 0.01, GLASS, [0.26, 0.5, 0.196]),
            bx(0.92, 0.18, 0.16, GUN, [0, 0.24, -1.12]),
            two((s) => [
              [0, 1].map((i) => ro([s * 0.6, 0.3 - i * 0.06, 0.12 - i * 0.1], [s * 0.7, 0.4 - i * 0.06, 0.2 - i * 0.1], 0.032, GUN, 5)),
              badge(l, 0.12, [s * 0.595, 0.2, -0.45], s),
            ]),
            ro([-0.22, 0.52, -0.1], [-0.22, 0.55, 0.3], 0.018, GUN, 4),
            ro([0.38, 0.42, -0.9], [0.4, 0.98, -0.98], 0.007, GUN, 3),
          ],
        },
        {
          id: 'barrel',
          kind: 'barrel',
          axis: 'x',
          on: 'turret',
          at: [0, 0.2, 0.7],
          geo: [
            bx(0.3, 0.2, 0.3, P, [0, 0, 0.04]),
            tube(
              [
                [0.1, 0.066],
                [0.8, 0.062],
                [0.82, 0.088],
                [1.14, 0.088],
                [1.16, 0.058],
                [1.92, 0.052],
                [1.93, 0.062],
                [2.0, 0.062],
              ],
              P,
              8,
            ),
          ],
        },
      ],
      far: [
        two((s) => [
          sl(
            [
              [-1.3, 0],
              [1.15, 0],
              [1.55, 0.35],
              [1.4, 0.6],
              [-1.5, 0.66],
            ],
            0.16,
            P,
            s * 0.68,
          ),
        ]),
        sl(
          [
            [-1.55, 0.3],
            [1.6, 0.44],
            [0.75, 0.72],
            [-1.55, 0.72],
          ],
          0.6,
          C,
        ),
        sl(
          [
            [-1.05, 0.75, 0.52],
            [0.3, 0.75, 0.62],
            [1.0, 0.86, 0.26],
            [0.45, 1.14, 0.44],
            [-1.0, 1.14, 0.44],
          ],
          0.5,
          C,
        ),
        bx(0.12, 0.12, 2.0, P, [0, 0.93, 1.75]),
      ],
    };
  },
  { muzzle: [[0, 0.93, 2.8]], smoke: [[0, 0.6, -1.65]], broken: { throw: { turret: [0.5, -0.1, -0.4, 0.1, 0.7, -0.42] }, tilt: [0.03, 0, 0.06] } },
);
add(
  'fighting_vehicle',
  'Fighting vehicle',
  'modern',
  [1.5, 2.86, 1.33],
  (l) => {
    const C = greyC(l),
      P = greyP(l);
    return {
      body: [
        tracks({ L: 2.6, W: 1.4, t: 0.24, h: 0.44, n: 6, r: 0.135, c: P, up: 0.24, front: 0.3 }),
        // tall boat-shaped hull with a long nose
        sl(
          [
            [-1.36, 0.22, 0.48],
            [0.95, 0.2, 0.48],
            [1.42, 0.5, 0.5],
            [0.55, 0.88, 0.6],
            [-1.34, 0.9, 0.6],
          ],
          0.5,
          C,
        ),
        two((s) => [
          sl(
            [
              [-1.36, 0.42],
              [1.12, 0.42],
              [1.3, 0.52],
              [0.5, 0.86],
              [-1.34, 0.86],
            ],
            0.045,
            C,
            s * 0.66,
          ),
          [-0.95, -0.4, 0.15].map((z) => bx(0.03, 0.2, 0.5, P, [s * 0.72, 0.6, z])),
          bx(0.12, 0.06, 0.03, '#ffe2a0|15', [s * 0.42, 0.6, 1.28]),
          badge(l, 0.1, [s * 0.74, 0.62, -0.4], s),
        ]),
        bx(0.74, 0.02, 0.44, P, [0, 0.905, -0.98]),
        bx(0.36, 0.02, 0.22, BLACK, [0.26, 0.83, 0.72], [0.4, 0, 0]),
      ],
      parts: [
        sprocket(1.4, 0.28, 1.08, 0.14, P),
        {
          id: 'door',
          kind: 'door',
          axis: 'x',
          at: [0, 0.28, -1.37],
          geo: [bx(0.78, 0.54, 0.05, P, [0, 0.27, -0.025]), bx(0.2, 0.05, 0.03, GUN, [0, 0.3, -0.06])],
        },
        {
          id: 'turret',
          kind: 'turret',
          at: [0.06, 0.9, -0.12],
          geo: [
            sl(
              [
                [-0.46, 0, 0.34],
                [0.32, 0, 0.38],
                [0.52, 0.1, 0.2],
                [0.26, 0.28, 0.26],
                [-0.4, 0.3, 0.26],
              ],
              0.4,
              C,
            ),
            bx(0.13, 0.14, 0.12, P, [0.16, 0.36, 0.06]),
            bx(0.09, 0.07, 0.01, GLASS, [0.16, 0.37, 0.126]),
            // two missiles in a box on the side
            bx(0.16, 0.24, 0.62, P, [-0.46, 0.2, 0.0]),
            [0, 1].map((i) => part(new THREE.CircleGeometry(0.05, 6), BLACK, [-0.46, 0.14 + i * 0.12, 0.315])),
          ],
        },
        {
          id: 'barrel',
          kind: 'barrel',
          axis: 'x',
          on: 'turret',
          at: [0, 0.14, 0.4],
          geo: [
            bx(0.16, 0.14, 0.2, P, [0, 0, 0.04]),
            tube(
              [
                [0.1, 0.036],
                [0.95, 0.026],
                [0.96, 0.04],
                [1.06, 0.04],
              ],
              GUN,
              7,
            ),
          ],
        },
      ],
      far: [
        two((s) => [
          sl(
            [
              [-1.1, 0],
              [0.95, 0],
              [1.3, 0.4],
              [-1.3, 0.44],
            ],
            0.12,
            TRACK,
            s * 0.58,
          ),
        ]),
        sl(
          [
            [-1.36, 0.3],
            [1.42, 0.5],
            [0.55, 0.88],
            [-1.34, 0.9],
          ],
          0.68,
          C,
        ),
        fr([0.72, 0.85], [0.5, 0.6], 0.3, C, [0.06, 0.9, -0.1]),
        bx(0.16, 0.24, 0.62, P, [-0.4, 1.1, -0.12]),
        bx(0.06, 0.06, 1.05, GUN, [0.06, 1.04, 0.8]),
      ],
    };
  },
  {
    muzzle: [[0.06, 1.04, 1.35]],
    lights: [[0.42, 0.6, 1.35]],
    broken: { throw: { turret: [-0.3, 0, -0.3, 0.2, -0.6, 0.5], door: [0, 0, 0, -1.4, 0, 0] }, tilt: [0.05, 0, -0.1] },
  },
);
// a six- or eight-wheeled army lorry with a flat square cab
const bigCab = (C, P, z, w = 0.56) => [
  sl(
    [
      [z - 0.35, 0.42, w],
      [z + 0.36, 0.42, w],
      [z + 0.42, 0.72, w],
      [z + 0.22, 1.16, w * 0.9],
      [z - 0.35, 1.18, w * 0.9],
    ],
    w,
    C,
  ),
  bx(w * 1.62, 0.28, 0.02, GLASS, [0, 0.95, z + 0.335], [-0.42, 0, 0]),
  two((s) => [
    bx(0.02, 0.24, 0.3, GLASS, [s * w * 0.965, 0.94, z - 0.04], [0, 0, s * 0.12]),
    bx(0.12, 0.07, 0.03, '#ffe2a0|15', [s * w * 0.7, 0.56, z + 0.4]),
  ]),
  bx(w * 2, 0.1, 0.08, GUN, [0, 0.38, z + 0.42]),
];
add(
  'rocket_launcher',
  'Rocket launcher',
  'modern',
  [1.16, 3.36, 2.1],
  (l) => {
    const C = greyC(l),
      P = greyP(l);
    const holes = (z, s) =>
      Array.from({ length: 12 }, (_, i) =>
        part(
          new THREE.CircleGeometry(0.07, 6),
          s > 0 ? '#c9512e|0' : BLACK,
          [((i % 4) - 1.5) * 0.23, 0.12 + ((i / 4) | 0) * 0.17, z],
          [0, s > 0 ? 0 : PI, 0],
        ),
      );
    return {
      body: [
        bx(0.6, 0.12, 3.1, GUN, [0, 0.4, 0]),
        bigCab(C, P, 1.2),
        bx(1.06, 0.1, 2.0, P, [0, 0.52, -0.55]),
        two((s) => [
          bx(0.18, 0.2, 0.5, P, [s * 0.46, 0.38, 0.15]),
          bx(0.07, 0.3, 0.07, GUN, [s * 0.5, 0.16, -1.5]),
          bx(0.16, 0.03, 0.16, GUN, [s * 0.5, 0.015, -1.5]),
        ]),
        bx(0.8, 0.3, 0.28, C, [0, 0.7, 0.58]),
      ],
      parts: [
        axle('front', [0, 0.27, 1.12], tyres(0.27, 0.48, 0.17, 9, P)),
        axle('mid', [0, 0.27, -0.45], tyres(0.27, 0.48, 0.17, 9, P)),
        axle('back', [0, 0.27, -1.05], tyres(0.27, 0.48, 0.17, 9, P)),
        {
          id: 'turret',
          kind: 'turret',
          at: [0, 0.57, -1.0],
          geo: [cy(0.4, 0.42, 0.1, 9, GUN, [0, 0.05, 0]), two((s) => [bx(0.07, 0.3, 0.4, P, [s * 0.34, 0.22, -0.05])])],
        },
        {
          id: 'barrel',
          kind: 'barrel',
          axis: 'x',
          on: 'turret',
          at: [0, 0.3, -0.2],
          rest: -0.5,
          geo: [
            bx(1.02, 0.56, 1.72, C, [0, 0.29, 0.62]),
            bx(1.06, 0.6, 0.06, P, [0, 0.29, 0.3]),
            bx(1.06, 0.6, 0.06, P, [0, 0.29, 1.1]),
            holes(1.486, 1),
            holes(-0.246, -1),
            two((s) => badge(l, 0.14, [s * 0.52, 0.3, 0.7], s)),
          ],
        },
      ],
      far: [
        bx(1.0, 0.24, 3.1, TRACK, [0, 0.3, 0]),
        fr([1.1, 0.75], [1.0, 0.55], 0.76, C, [0, 0.42, 1.2], -0.06),
        bx(1.06, 0.14, 2.0, P, [0, 0.52, -0.55]),
        part(new THREE.BoxGeometry(1.02, 0.56, 1.72), C, [0, 1.42, -0.5], [-0.5, 0, 0]),
        part(new THREE.PlaneGeometry(0.9, 0.44), '#a8482c|0', [0, 1.84, 0.26], [-0.5, 0, 0]),
      ],
    };
  },
  {
    muzzle: [[0, 1.8, 0.3]],
    lights: [[0.4, 0.56, 1.7]],
    broken: {
      throw: { turret: [0.2, 0, -0.1, 0, 0.3, 0.35], barrel: [0, 0, 0, 0.45, 0, 0], front: [0, 0, 0.1, 0, 0.4, 0.2] },
      tilt: [0.05, 0, 0.1],
      dent: 0.05,
    },
  },
);
add(
  'self_propelled_gun',
  'Self-propelled gun',
  'modern',
  [1.63, 4.18, 1.99],
  (l) => {
    const C = sand(l),
      P = sandP(l);
    return {
      body: [
        tracks({ L: 2.9, W: 1.54, t: 0.28, h: 0.46, n: 7, r: 0.14, c: P, up: 0.24, front: 0.32 }),
        sl(
          [
            [-1.5, 0.22, 0.5],
            [1.15, 0.2, 0.5],
            [1.52, 0.46, 0.5],
            [0.8, 0.74, 0.64],
            [-1.5, 0.74, 0.64],
          ],
          0.55,
          C,
        ),
        two((s) => [bx(0.28, 0.04, 2.7, P, [s * 0.64, 0.5, -0.1]), bx(0.12, 0.06, 0.03, '#ffe2a0|15', [s * 0.42, 0.58, 1.36])]),
        [0, 1].map((i) => bx(0.4, 0.02, 0.3, BLACK, [-0.2 + i * 0.44, 0.7, 0.92], [0.37, 0, 0])),
        // the spade that digs in behind
        bx(1.1, 0.3, 0.06, GUN, [0, 0.24, -1.62], [0.3, 0, 0]),
      ],
      parts: [
        sprocket(1.54, 0.28, 1.22, 0.15, P),
        {
          id: 'turret',
          kind: 'turret',
          at: [0, 0.75, -0.5],
          geo: [
            sl(
              [
                [-0.95, 0.04, 0.66],
                [0.5, 0, 0.68],
                [0.82, 0.16, 0.56],
                [0.62, 0.7, 0.5],
                [-0.95, 0.74, 0.54],
              ],
              0.6,
              C,
            ),
            cy(0.16, 0.17, 0.08, 8, P, [-0.26, 0.78, 0.0]),
            ro([-0.26, 0.86, 0.05], [-0.26, 0.9, 0.42], 0.018, GUN, 4),
            two((s) => [bx(0.03, 0.34, 0.5, P, [s * 0.64, 0.36, -0.45], [0, 0, s * 0.18]), badge(l, 0.14, [s * 0.655, 0.36, 0.1], s)]),
            bx(0.7, 0.44, 0.04, P, [0, 0.4, -0.97]),
          ],
        },
        {
          id: 'barrel',
          kind: 'barrel',
          axis: 'x',
          on: 'turret',
          at: [0, 0.36, 0.62],
          rest: -0.3,
          geo: [
            bx(0.4, 0.34, 0.34, P, [0, 0, 0.0]),
            tube(
              [
                [0.1, 0.12],
                [0.5, 0.11],
                [0.52, 0.08],
                [1.24, 0.074],
                [1.26, 0.11],
                [1.46, 0.11],
                [1.48, 0.07],
                [2.2, 0.062],
                [2.21, 0.11],
                [2.42, 0.11],
              ],
              P,
              8,
            ),
            bx(0.26, 0.05, 0.07, BLACK, [0, 0, 2.32]),
          ],
        },
      ],
      far: [
        two((s) => [
          sl(
            [
              [-1.2, 0],
              [1.1, 0],
              [1.45, 0.4],
              [-1.45, 0.46],
            ],
            0.14,
            TRACK,
            s * 0.63,
          ),
        ]),
        sl(
          [
            [-1.5, 0.3],
            [1.52, 0.46],
            [0.8, 0.74],
            [-1.5, 0.74],
          ],
          0.64,
          C,
        ),
        fr([1.32, 1.6], [1.0, 1.4], 0.72, C, [0, 0.76, -0.6]),
        part(new THREE.BoxGeometry(0.15, 0.15, 2.4), P, [0, 1.46, 1.25], [-0.3, 0, 0]),
      ],
    };
  },
  {
    muzzle: [[0, 1.84, 2.45]],
    broken: { throw: { turret: [-0.3, -0.05, -0.2, 0, 0.5, 0.2], barrel: [0, 0, 0, 0.62, 0, 0] }, tilt: [0.03, 0, -0.06] },
  },
);
add(
  'air_defence',
  'Air defense launcher',
  'modern',
  [1.2, 3.48, 1.95],
  (l) => {
    const C = greyC(l),
      P = greyP(l),
      pod = (s) => [
        [0, 1].map((i) =>
          [0, 1].map((j) => [
            lo(
              [
                [-0.85, 0.07],
                [0.6, 0.07],
                [0.95, 0.0],
              ],
              6,
              WHITE,
              [s * (0.24 + i * 0.22), j * 0.24, 0],
            ),
          ]),
        ),
        bx(0.5, 0.05, 1.1, P, [s * 0.35, 0.12, -0.1]),
        [0, 1].map((i) => bx(0.42, 0.012, 0.18, main(l), [s * 0.35, i * 0.24, -0.72])),
      ];
    return {
      body: [
        bx(0.6, 0.12, 3.2, GUN, [0, 0.4, 0]),
        bigCab(C, P, 1.3),
        bx(1.1, 0.12, 2.1, P, [0, 0.52, -0.55]),
        bx(0.9, 0.44, 0.4, C, [0, 0.78, 0.55]),
        two((s) => [bx(0.18, 0.2, 0.44, P, [s * 0.46, 0.38, 0.35]), badge(l, 0.13, [s * 0.465, 0.8, 0.55], s)]),
      ],
      parts: [
        axle('front', [0, 0.27, 1.2], tyres(0.27, 0.48, 0.17, 8, P)),
        axle('mid', [0, 0.27, -0.5], tyres(0.27, 0.48, 0.17, 8, P)),
        axle('back', [0, 0.27, -1.1], tyres(0.27, 0.48, 0.17, 8, P)),
        {
          id: 'turret',
          kind: 'turret',
          at: [0, 0.58, -0.85],
          geo: [cy(0.42, 0.46, 0.14, 9, GUN, [0, 0.07, 0]), fr([0.3, 0.6], [0.2, 0.4], 0.6, C, [0, 0.1, 0])],
        },
        {
          id: 'barrel',
          kind: 'barrel',
          axis: 'x',
          on: 'turret',
          at: [0, 0.55, 0],
          rest: -0.62,
          geo: [cx(0.07, 0.7, 6, GUN, [0, 0.12, 0]), two(pod)],
        },
        {
          id: 'radar',
          kind: 'rotor',
          axis: 'y',
          at: [0, 1.0, 0.55],
          geo: [
            cy(0.05, 0.07, 0.5, 6, GUN, [0, 0.25, 0]),
            sl(
              [
                [-0.02, 0.5, 0.52],
                [0.05, 0.5, 0.52],
                [0.0, 0.95, 0.52],
                [-0.07, 0.95, 0.52],
              ],
              0.5,
              P,
            ),
            bx(0.9, 0.03, 0.02, WHITE, [0, 0.72, 0.025], [-0.1, 0, 0]),
          ],
        },
      ],
      far: [
        bx(1.0, 0.24, 3.2, TRACK, [0, 0.3, 0]),
        fr([1.1, 0.75], [1.0, 0.55], 0.76, C, [0, 0.42, 1.3], -0.06),
        bx(1.1, 0.14, 2.1, P, [0, 0.52, -0.55]),
        two((s) => [part(new THREE.BoxGeometry(0.4, 0.34, 1.6), WHITE, [s * 0.36, 1.28, -0.78], [-0.62, 0, 0])]),
        bx(1.0, 0.45, 0.05, P, [0, 1.72, 0.55]),
      ],
    };
  },
  {
    muzzle: [
      [0.35, 1.75, -0.1],
      [-0.35, 1.75, -0.1],
    ],
    lights: [[0.4, 0.56, 1.8]],
    broken: {
      throw: { radar: [0.2, -0.3, 0.1, 0.7, 0, 0.4], turret: [-0.1, 0, 0, 0, 0.4, -0.3], barrel: [0, 0, 0, 0.5, 0, 0] },
      tilt: [0.04, 0, -0.1],
      dent: 0.05,
    },
  },
);
const icbm = (l, L, r) => [
  lo(
    [
      [-L / 2, r * 0.78],
      [-L / 2 + 0.12, r],
      [L / 2 - r * 3.4, r],
      [L / 2 - r * 3.3, r * 0.86],
      [L / 2 - r * 2.0, r * 0.82],
      [L / 2 - r * 0.7, r * 0.42],
      [L / 2, 0],
    ],
    10,
    WHITE,
  ),
  cz(r * 1.02, r * 1.02, 0.1, 10, main(l), [0, 0, L * 0.1], true),
  cz(r * 1.02, r * 1.02, 0.1, 10, '#24282c|0', [0, 0, -L * 0.18], true),
  cz(r * 0.5, r * 0.72, 0.16, 8, GUN, [0, 0, -L / 2 - 0.06]),
];
add(
  'ballistic_missile',
  'Ballistic missile launcher',
  'modern',
  [1.45, 5.48, 1.61],
  (l) => {
    const C = greyC(l),
      P = greyP(l),
      ax = [2.1, 1.35, -0.2, -0.95, -1.7];
    return {
      body: [
        bx(0.8, 0.2, 5.2, GUN, [0, 0.44, -0.1]),
        two((s) => [
          // cab split in two, the missile lies between
          sl(
            [
              [1.7, 0.42],
              [2.72, 0.42],
              [2.78, 0.72],
              [2.5, 1.14],
              [1.7, 1.16],
            ],
            0.21,
            C,
            s * 0.5,
          ),
          bx(0.34, 0.28, 0.02, GLASS, [s * 0.5, 0.95, 2.655], [-0.58, 0, 0]),
          bx(0.12, 0.07, 0.03, '#ffe2a0|15', [s * 0.5, 0.56, 2.76]),
          bx(0.26, 0.24, 3.4, C, [s * 0.58, 0.64, -0.75]),
          bx(0.1, 0.42, 0.1, GUN, [s * 0.66, 0.22, -2.62]),
          badge(l, 0.12, [s * 0.715, 0.66, 0.3], s),
        ]),
      ],
      parts: [
        ...ax.map((z, i) =>
          axle('w' + (i + 1), [0, 0.3, z], [cx(0.3, 1.36, 8, RUBBER, [0, 0, 0]), two((s) => [dot(0.17, 6, s, P, [s * 0.692, 0, 0])])]),
        ),
        // turn it to -90 degrees and the missile stands behind the truck
        {
          id: 'arm',
          kind: 'barrel',
          axis: 'x',
          at: [0, 0.75, -2.55],
          geo: [bx(0.5, 0.08, 3.9, GUN, [0, 0.12, 2.0]), [0.6, 2.0, 3.4].map((z) => bx(0.7, 0.3, 0.12, P, [0, 0.22, z]))],
        },
        { id: 'missile', kind: 'barrel', axis: 'x', on: 'arm', at: [0, 0.52, 2.55], geo: icbm(l, 5.0, 0.33) },
      ],
      far: [
        bx(1.36, 0.46, 5.2, TRACK, [0, 0.3, -0.1]),
        two((s) => [bx(0.42, 0.7, 1.0, C, [s * 0.5, 0.8, 2.2])]),
        lo(
          [
            [-2.5, 0.3],
            [1.4, 0.33],
            [2.5, 0],
          ],
          6,
          WHITE,
          [0, 1.27, 0],
        ),
      ],
    };
  },
  {
    lights: [
      [0.5, 0.56, 2.85],
      [-0.5, 0.56, 2.85],
    ],
    broken: { throw: { missile: [0.6, -0.5, -0.4, 0.12, 0.35, 0], w1: [0.2, 0, 0.2, 0, 0.5, 0.2] }, tilt: [0.02, 0, 0.07], dent: 0.06 },
  },
);

// ======================================================================= near future
const HULL = (l) => blend('#b4bdc1', tone(l, 'c1'), 0.1) + '|0',
  HULL2 = (l) => blend('#66727a', tone(l, 'c1'), 0.16) + '|0',
  JOINT = '#30373d|9';
add(
  'robot_soldier',
  'Robot soldier',
  'future',
  [0.52, 0.66, 0.86],
  (l) => {
    const W = HULL(l),
      G = HULL2(l),
      N = neon(l),
      leg = (s) => ({
        id: s < 0 ? 'leg_l' : 'leg_r',
        kind: 'leg',
        axis: 'x',
        at: [s * 0.075, 0.4, 0],
        geo: [
          fr([0.06, 0.07], [0.095, 0.1], 0.2, W, [0, -0.2, 0.0]),
          fr([0.05, 0.05], [0.065, 0.075], 0.19, G, [0, -0.37, -0.02], 0.02),
          bx(0.08, 0.045, 0.16, JOINT, [0, -0.378, 0.02]),
        ],
      });
    return {
      body: [
        fr([0.19, 0.12], [0.3, 0.17], 0.22, W, [0, 0.46, 0]),
        fr([0.13, 0.1], [0.17, 0.11], 0.08, JOINT, [0, 0.39, 0]),
        bx(0.13, 0.03, 0.02, N, [0, 0.61, 0.088]),
        bx(0.18, 0.18, 0.08, G, [0, 0.58, -0.11]),
        bx(0.02, 0.12, 0.01, N, [0, 0.58, -0.155]),
        ro([0.06, 0.66, -0.12], [0.08, 0.86, -0.14], 0.006, JOINT, 3),
        two((s) => [part(new THREE.OctahedronGeometry(0.075), main(l), [s * 0.185, 0.65, 0])]),
      ],
      parts: [
        leg(-1),
        leg(1),
        {
          id: 'head',
          kind: 'turret',
          at: [0, 0.69, 0.01],
          geo: [
            lo(
              [
                [-0.075, 0.05, 0.05, 0.065, 0.6],
                [0.0, 0.07, 0.072, 0.075, 0.6],
                [0.075, 0.05, 0.045, 0.06, 0.6],
              ],
              8,
              W,
            ),
            bx(0.105, 0.028, 0.03, N, [0, 0.07, 0.066]),
          ],
        },
        {
          id: 'arms',
          kind: 'barrel',
          axis: 'x',
          at: [0, 0.65, 0],
          geo: [
            two((s) => [
              ro([s * 0.185, -0.02, 0], [s * 0.19, -0.19, 0.03], 0.032, G, 5),
              ro([s * 0.19, -0.19, 0.03], [s * 0.05, -0.15, s > 0 ? 0.14 : 0.27], 0.028, W, 5),
            ]),
            bx(0.045, 0.075, 0.34, JOINT, [0.03, -0.13, 0.2]),
            ro([0.03, -0.12, 0.36], [0.03, -0.12, 0.5], 0.014, JOINT, 4),
            bx(0.05, 0.015, 0.16, N, [0.03, -0.088, 0.22]),
          ],
        },
      ],
      far: [
        fr([0.2, 0.12], [0.36, 0.18], 0.32, W, [0, 0.39, 0]),
        bx(0.12, 0.13, 0.13, G, [0, 0.78, 0.01]),
        fr([0.2, 0.12], [0.18, 0.1], 0.39, G, [0, 0, 0]),
      ],
    };
  },
  {
    dirt: 0.2,
    low: 0.2,
    muzzle: [[0.03, 0.53, 0.52]],
    broken: {
      tilt: [-1.45, 0.3, 0.1],
      throw: { arms: [0.12, 0, 0.05, 0.6, 0, 0.4], leg_l: [-0.05, 0, 0, 0.5, 0, -0.3] },
      dent: 0.012,
      sink: -0.02,
      bits: 2,
    },
  },
);
add(
  'walker',
  'Walker',
  'future',
  [1.65, 1.77, 3.08],
  (l) => {
    const W = HULL(l),
      G = HULL2(l),
      N = neon(l),
      leg = (s) => [
        {
          id: s < 0 ? 'leg_l' : 'leg_r',
          kind: 'leg',
          axis: 'x',
          at: [s * 0.42, 1.72, -0.05],
          geo: [
            cx(0.2, 0.2, 8, JOINT, [0, 0, 0]),
            // the thigh leans back, like a bird's
            sl(
              [
                [0.17, 0.05],
                [-0.15, 0.12],
                [-0.62, -0.62],
                [-0.46, -0.74],
              ],
              0.09,
              W,
              s * 0.13,
            ),
          ],
        },
        {
          id: s < 0 ? 'shin_l' : 'shin_r',
          kind: 'leg',
          axis: 'x',
          on: s < 0 ? 'leg_l' : 'leg_r',
          at: [s * 0.13, -0.68, -0.54],
          geo: [
            cx(0.13, 0.24, 7, JOINT, [0, 0, 0]),
            sl(
              [
                [-0.1, 0.02],
                [0.1, 0.08],
                [0.6, -0.86],
                [0.46, -0.92],
              ],
              0.07,
              G,
            ),
            ro([0, -0.1, -0.1], [0, -0.7, 0.36], 0.035, JOINT, 5),
            fr([0.38, 0.72], [0.2, 0.34], 0.14, W, [0, -1.03, 0.56]),
            bx(0.09, 0.02, 0.3, N, [0, -0.55, 0.36], [0.9, 0, 0]),
          ],
        },
      ];
    return {
      body: [cy(0.24, 0.3, 0.22, 8, JOINT, [0, 1.78, -0.05]), cx(0.1, 0.8, 7, JOINT, [0, 1.72, -0.05])],
      parts: [
        ...leg(-1),
        ...leg(1),
        {
          id: 'turret',
          kind: 'turret',
          at: [0, 1.88, -0.05],
          geo: [
            // a wedge head with a slit of light
            sl(
              [
                [-0.62, 0.1, 0.34],
                [-0.4, 0, 0.36],
                [0.5, 0.02, 0.4],
                [0.92, 0.26, 0.2],
                [0.7, 0.5, 0.26],
                [-0.1, 0.82, 0.3],
                [-0.6, 0.72, 0.28],
              ],
              0.4,
              W,
            ),
            bx(0.44, 0.05, 0.03, N, [0, 0.42, 0.8], [-0.7, 0, 0]),
            two((s) => [
              bx(0.02, 0.05, 0.6, N, [s * 0.365, 0.36, -0.1]),
              badge(l, 0.12, [s * 0.36, 0.2, -0.22], s),
              bx(0.12, 0.3, 0.44, main(l), [s * 0.36, 0.62, -0.4]),
            ]),
            ro([0.18, 0.75, -0.45], [0.2, 1.2, -0.5], 0.01, JOINT, 3),
          ],
        },
        {
          id: 'barrel',
          kind: 'barrel',
          axis: 'x',
          on: 'turret',
          at: [0, 0.22, 0.05],
          geo: two((s) => [
            cx(0.1, 0.24, 7, JOINT, [s * 0.5, 0, 0]),
            bx(0.24, 0.28, 0.72, G, [s * 0.7, 0, 0.08]),
            [-1, 1].map((q) => ro([s * 0.7, q * 0.06, 0.4], [s * 0.7, q * 0.06, 1.05], 0.036, JOINT, 6)),
            bx(0.25, 0.03, 0.3, N, [s * 0.7, 0.145, 0.08]),
          ]),
        },
      ],
      far: [
        sl(
          [
            [-0.62, 1.95],
            [0.5, 1.88],
            [0.88, 2.15],
            [-0.1, 2.7],
            [-0.6, 2.6],
          ],
          0.34,
          W,
        ),
        two((s) => [
          bx(0.24, 0.24, 1.2, G, [s * 0.7, 2.1, 0.3]),
          bx(0.15, 1.0, 0.2, W, [s * 0.55, 1.35, -0.35], [0.6, 0, 0]),
          fr([0.36, 0.7], [0.12, 0.16], 1.0, G, [s * 0.55, 0, 0.0], -0.5),
        ]),
      ],
    };
  },
  {
    muzzle: [
      [-0.7, 2.1, 1.05],
      [0.7, 2.1, 1.05],
    ],
    broken: {
      tilt: [1.15, 0.2, 0.25],
      throw: { turret: [0, -0.1, 0.2, 0.2, 0.3, 0.2], leg_l: [0, 0, 0, 0.6, 0, -0.3], shin_r: [0, 0, 0, 0.7, 0, 0] },
      sink: -0.1,
    },
  },
);
add(
  'drone_tank',
  'Drone tank',
  'future',
  [1.63, 2.94, 1.08],
  (l) => {
    const W = HULL(l),
      G = HULL2(l),
      N = neon(l);
    return {
      body: [
        // four separate track pods
        two((s) =>
          [-0.82, 0.82].map((z) => [
            sl(
              [
                [z - 0.42, 0],
                [z + 0.42, 0],
                [z + 0.58, 0.2],
                [z + 0.2, 0.46],
                [z - 0.2, 0.46],
                [z - 0.58, 0.2],
              ],
              0.15,
              TRACK,
              s * 0.62,
            ),
            sl(
              [
                [z - 0.3, 0.1],
                [z + 0.3, 0.1],
                [z + 0.38, 0.2],
                [z + 0.14, 0.38],
                [z - 0.14, 0.38],
                [z - 0.38, 0.2],
              ],
              0.02,
              G,
              s * 0.78,
            ),
            bx(0.02, 0.03, 0.34, N, [s * 0.805, 0.22, z]),
          ]),
        ),
        // flat arrow of a hull, no place for a crew
        sl(
          [
            [-1.3, 0.24, 0.42],
            [0.9, 0.2, 0.42],
            [1.46, 0.36, 0.22],
            [0.7, 0.6, 0.42],
            [-1.25, 0.66, 0.44],
          ],
          0.45,
          W,
        ),
        two((s) => [
          part(
            wing(
              [
                [0.4, 0.52, 0.75, -1.1, 0.12],
                [0.8, 0.5, 0.35, -0.95, 0.06],
              ],
              s,
            ),
            W,
          ),
          bx(0.03, 0.03, 1.0, N, [s * 0.445, 0.45, -0.1]),
        ]),
        bx(0.3, 0.04, 0.05, N, [0, 0.42, 1.32], [-0.6, 0, 0]),
        [0, 1, 2].map((i) => bx(0.5, 0.02, 0.07, JOINT, [0, 0.665, -0.75 - i * 0.14])),
      ],
      parts: [
        {
          id: 'turret',
          kind: 'turret',
          at: [0, 0.65, -0.1],
          geo: [
            cy(0.3, 0.34, 0.06, 9, JOINT, [0, 0.03, 0]),
            sl(
              [
                [-0.5, 0.05, 0.2],
                [0.3, 0.05, 0.27],
                [0.5, 0.14, 0.12],
                [0.2, 0.3, 0.16],
                [-0.46, 0.27, 0.14],
              ],
              0.3,
              W,
            ),
            badge(l, 0.09, [0, 0.31, -0.12]),
            part(new THREE.OctahedronGeometry(0.07), N, [0.0, 0.36, 0.12]),
          ],
        },
        {
          id: 'barrel',
          kind: 'barrel',
          axis: 'x',
          on: 'turret',
          at: [0, 0.16, 0.36],
          geo: [
            two((s) => [bx(0.035, 0.12, 1.25, G, [s * 0.055, 0, 0.66])]),
            bx(0.05, 0.04, 1.2, N, [0, 0, 0.62]),
            [0.35, 0.8, 1.2].map((z) => bx(0.19, 0.17, 0.08, JOINT, [0, 0, z])),
          ],
        },
      ],
      far: [
        sl(
          [
            [-1.3, 0.24],
            [1.46, 0.36],
            [0.7, 0.62],
            [-1.25, 0.66],
          ],
          0.62,
          W,
        ),
        two((s) => [bx(0.3, 0.42, 0.95, TRACK, [s * 0.62, 0.21, 0.82]), bx(0.3, 0.42, 0.95, TRACK, [s * 0.62, 0.21, -0.82])]),
        fr([0.5, 0.9], [0.3, 0.6], 0.28, W, [0, 0.68, -0.1]),
        bx(0.15, 0.13, 1.3, G, [0, 0.82, 0.9]),
      ],
    };
  },
  { dirt: 0.3, muzzle: [[0, 0.81, 1.55]], broken: { throw: { turret: [0.35, -0.1, 0.1, 0.2, 0.8, -0.4] }, tilt: [0.05, 0, 0.12] } },
);
add(
  'laser_turret',
  'Laser turret',
  'future',
  [1.55, 1.6, 2.19],
  (l) => {
    const W = HULL(l),
      G = HULL2(l),
      N = neon(l);
    return {
      body: [
        lo(
          [
            [0, 0.84, 0.84],
            [0.16, 0.8, 0.8],
            [0.24, 0.58, 0.58],
            [0.75, 0.4, 0.4],
            [0.88, 0.44, 0.44],
          ],
          8,
          W,
          undefined,
          [-H, 0, 0],
          2,
        ),
        cy(0.6, 0.6, 0.035, 8, N, [0, 0.25, 0], [0, PI / 8, 0], true),
        [0, 1, 2, 3].map((i) => {
          const a = (i * PI) / 2 + PI / 4;
          return part(
            slab(
              [
                [0.4, 0.1],
                [0.82, 0.1],
                [0.82, 0.22],
                [0.4, 0.62],
              ],
              0.06,
            ),
            G,
            [0, 0, 0],
            [0, a, 0],
          );
        }),
      ],
      parts: [
        {
          id: 'turret',
          kind: 'turret',
          at: [0, 0.88, 0],
          geo: [
            cy(0.36, 0.42, 0.12, 9, JOINT, [0, 0.06, 0]),
            two((s) => [
              sl(
                [
                  [-0.32, 0.1],
                  [0.26, 0.1],
                  [0.16, 0.86],
                  [-0.2, 0.86],
                ],
                0.07,
                W,
                s * 0.4,
              ),
              bx(0.02, 0.4, 0.05, N, [s * 0.48, 0.5, -0.03]),
              badge(l, 0.12, [s * 0.475, 0.26, -0.03], s),
            ]),
          ],
        },
        {
          id: 'barrel',
          kind: 'barrel',
          axis: 'x',
          on: 'turret',
          at: [0, 0.66, -0.02],
          rest: -0.35,
          geo: [
            // a wide eye with cooling rings behind
            lo(
              [
                [-0.62, 0.12],
                [-0.5, 0.2],
                [-0.1, 0.24],
                [0.32, 0.26],
                [0.62, 0.42],
                [0.74, 0.42],
              ],
              10,
              W,
              undefined,
              undefined,
              1,
            ),
            part(new THREE.RingGeometry(0.27, 0.42, 10), G, [0, 0, 0.742]),
            part(new THREE.CircleGeometry(0.28, 10), N, [0, 0, 0.735]),
            [-0.42, -0.3, -0.18].map((z) => cz(0.29, 0.29, 0.045, 9, JOINT, [0, 0, z])),
            cx(0.12, 0.7, 7, JOINT, [0, 0, 0]),
          ],
        },
      ],
      far: [
        cy(0.44, 0.84, 0.88, 6, W, [0, 0.44, 0], undefined, true),
        two((s) => [bx(0.14, 0.8, 0.5, W, [s * 0.4, 1.34, 0])]),
        part(new THREE.CylinderGeometry(0.42, 0.18, 1.3, 7), W, [0, 1.58, 0.05], [1.22, 0, 0]),
        part(new THREE.CircleGeometry(0.3, 6), N, [0, 1.82, 0.68], [-0.35, 0, 0]),
      ],
    };
  },
  {
    dirt: 0.15,
    muzzle: [[0, 1.8, 0.7]],
    lights: [[0, 1.8, 0.75]],
    broken: { throw: { turret: [0.25, -0.15, 0.1, 0.3, 0.5, -0.4], barrel: [0, 0, 0, 0.8, 0, 0] }, dent: 0.05 },
  },
);

// ======================================================================= space
add(
  'power_armour',
  'Power armor',
  'space',
  [0.82, 1, 1.06],
  (l) => {
    const W = HULL(l),
      G = '#454d55|9',
      K = main(l),
      N = neon(l),
      leg = (s) => ({
        id: s < 0 ? 'leg_l' : 'leg_r',
        kind: 'leg',
        axis: 'x',
        at: [s * 0.12, 0.48, 0],
        geo: [fr([0.12, 0.14], [0.17, 0.18], 0.21, W, [0, -0.22, 0]), fr([0.2, 0.26], [0.13, 0.15], 0.24, K, [0, -0.48, 0.02], -0.02)],
      });
    return {
      body: [
        fr([0.3, 0.2], [0.44, 0.3], 0.32, W, [0, 0.54, 0]),
        bx(0.28, 0.1, 0.18, G, [0, 0.5, 0]),
        fr([0.2, 0.04], [0.3, 0.05], 0.18, K, [0, 0.64, 0.14]),
        part(new THREE.OctahedronGeometry(0.045), N, [0, 0.72, 0.17]),
        // jump pack with two nozzles
        bx(0.34, 0.3, 0.14, G, [0, 0.76, -0.2]),
        two((s) => [
          cy(0.06, 0.08, 0.2, 6, G, [s * 0.12, 0.58, -0.24]),
          flat(0.05, 5, N, [s * 0.12, 0.476, -0.24], [PI, 0, 0]),
          lo(
            [
              [-0.13, 0.05, 0.05],
              [0.0, 0.14, 0.12],
              [0.13, 0.05, 0.05],
            ],
            6,
            K,
            [s * 0.29, 0.83, 0],
          ),
        ]),
      ],
      parts: [
        leg(-1),
        leg(1),
        {
          id: 'head',
          kind: 'turret',
          at: [0, 0.86, 0.02],
          geo: [
            lo(
              [
                [-0.11, 0.06, 0.07, 0.09, 0.8],
                [0.0, 0.1, 0.11, 0.1, 0.8],
                [0.1, 0.075, 0.075, 0.08, 0.8],
              ],
              8,
              W,
            ),
            bx(0.14, 0.05, 0.03, '#ffc64a|15', [0, 0.1, 0.095]),
          ],
        },
        {
          id: 'arms',
          kind: 'barrel',
          axis: 'x',
          at: [0, 0.8, 0],
          geo: [
            two((s) => [
              ro([s * 0.3, -0.03, 0], [s * 0.31, -0.24, 0.04], 0.055, G, 5),
              ro([s * 0.31, -0.24, 0.04], [s * 0.12, -0.2, s > 0 ? 0.2 : 0.3], 0.06, W, 5),
            ]),
            bx(0.09, 0.13, 0.46, G, [0.08, -0.18, 0.28]),
            cz(0.04, 0.04, 0.2, 6, G, [0.08, -0.16, 0.58]),
            bx(0.03, 0.03, 0.34, N, [0.08, -0.1, 0.28]),
          ],
        },
      ],
      far: [
        fr([0.3, 0.2], [0.62, 0.32], 0.44, W, [0, 0.48, 0]),
        bx(0.18, 0.18, 0.18, K, [0, 0.98, 0.02]),
        fr([0.42, 0.24], [0.32, 0.18], 0.48, K, [0, 0, 0]),
      ],
    };
  },
  {
    dirt: 0.2,
    low: 0.25,
    muzzle: [[0.08, 0.64, 0.7]],
    broken: {
      tilt: [1.4, 0.2, 0.15],
      throw: { arms: [0.1, 0, 0, 0.5, 0, 0.3], leg_r: [0.05, 0, 0, -0.5, 0, 0.3] },
      dent: 0.015,
      sink: -0.02,
      bits: 2,
    },
  },
);
