// Everything that moves in stiff parts: carts, guns, engines, cars, ships, planes, robots. One drawer for all of them, told by data what they are made of and how the parts turn (docs/built-crowd.md shows how to add one).
// class Machines: new Machines(root, KINDS, {grow}) · for each step of the game: begin(ds), put(id, kind, o) for each, end(eye) · for each picture: draw(mix, eye)
//   o: {x, y (up), z, yaw, pitch nose up, bank, aim turn of the parts that aim, lift how high they point, move name of the motion, ph (only for motions that follow no clock and no ground), size, seed, c1, c2, sign}
// KINDS: {name: {parts: [{at: [x,y,z] the point it turns about, up: number of the part it sits on, aim: 1 turns with aim, 2 points up with lift}], build(q, add): add(part, role, ...shapes made with part() of models.js), far: [distances],
//   moves: {name: {s: seconds of one round | m: metres of one round | hold: seconds, then it stays, snap: begins at once, pose(x, p): x 0..1, p[part] = {rx, ry, rz, x, y, z}}}}}
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { M } from './models.js';
import { paintMat } from './fx.js';
import { Throng, reel } from './throng.js';
import { REEL, CELL } from './reel.js';
const T2 = Math.PI * 2,
  FADE = 0.25,
  ROLE = { paint: 0, first: 1, second: 2, sign: 3 };
// each part: two rows, its turn and its shift. pa: part, role, aim, the part it sits on (-1 none) · pv: its point, aim of the lower part · kn: the point of the lower part
export const HEAD = `${REEL} in vec4 pa,pv; in vec3 kn;
void turn(inout vec3 p,inout vec3 n,vec3 o,vec3 a){ vec3 c=cos(a),s=sin(a); p-=o; p.yz=vec2(c.x*p.y-s.x*p.z,s.x*p.y+c.x*p.z); n.yz=vec2(c.x*n.y-s.x*n.z,s.x*n.y+c.x*n.z); p.xz=vec2(c.y*p.x+s.y*p.z,-s.y*p.x+c.y*p.z); n.xz=vec2(c.y*n.x+s.y*n.z,-s.y*n.x+c.y*n.z); p.xy=vec2(c.z*p.x-s.z*p.y,s.z*p.x+c.z*p.y); n.xy=vec2(c.z*n.x-s.z*n.y,s.z*n.x+c.z*n.y); p+=o; }
void joint(inout vec3 p,inout vec3 n,float k,vec3 o,float aim){ vec4 a=take(k*2.),d=take(k*2.+1.); if(aim>1.5) a.x-=aV.z; else if(aim>.5) a.y+=mix(aV.x,aV.y,uMix); turn(p,n,o,a.xyz); p+=d.xyz; }
void man(inout vec3 p,inout vec3 n,out bool gone){ gone=false; vS=aS.y; vec2 q0=p.xz+p.yy*vec2(.6,.3); int R=int(pa.y+.5); if(R==1||R==3) vC*=aT.rgb; else if(R==2) vC*=aU.rgb; if(R==3){ vD=aU.rgb; vE=aU.w; }
  joint(p,n,pa.x,pv.xyz,pa.z); if(pa.w>-.5) joint(p,n,pa.w,kn,pv.w); vec3 at=mix(aP0.xyz,aP1.xyz,uMix); p*=aS.x*bigger(at); turn(p,n,vec3(0.),vec3(-aN.w,0.,aV.w)); turn(p,n,vec3(0.),vec3(0.,mix(aP0.w,aP1.w,uMix),0.)); n=normalize(n); p+=at; vH=vec4(0.,1.,q0); }`;
export class Machines {
  constructor(root, kinds, o = {}) {
    this.kinds = kinds;
    this.T = new Throng(root, { order: -1.8 });
    this.T.rig('parts', o.mat || ((own) => paintMat('MAN', HEAD, own)));
    this.grow = o.grow || 0;
    this.cap = o.cap || 16;
    this.rows = new Map();
    this.at = new Map(); // id -> place in C
    this.free = [];
    this.C = new Float32Array(64 * CELL);
    this.seen = new Uint32Array(64);
    this.kind = [];
    this.key = [];
    this.n = 0;
    this.turn = 1;
    this.t = 0;
  }
  // the shape of a kind at a closeness: 0 is the finest, one for each distance in `far`
  shape(name, q) {
    const K = this.kinds[name],
      G = [];
    K.build(q, (k, role, ...shapes) => {
      const p = K.parts[k],
        u = p.up ?? -1,
        l = K.parts[u];
      for (const g of shapes) {
        const c = g.attributes.position.count,
          F = (m, v) =>
            new THREE.BufferAttribute(
              Float32Array.from({ length: c * m }, (_, i) => v[i % m]),
              m,
            );
        g.setAttribute('pa', F(4, [k, ROLE[role] || 0, p.aim || 0, u]));
        if (g.dye) for (let i = 0; i < c; i++) g.attributes.pa.array[i * 4 + 1] = g.dye[i]; // how much of each colour of the kingdom, corner by corner
        g.setAttribute('pv', F(4, [...(p.at || [0, 0, 0]), l?.aim || 0]));
        g.setAttribute('kn', F(3, l?.at || [0, 0, 0]));
        G.push(g);
      }
    });
    return mergeVertices(M(G), 2e-4);
  }
  set(name, q) {
    const k = name + '/' + q;
    return this.T.by.get(k) || this.T.set('parts', k, this.shape(name, q), this.cap);
  }
  row(name, move) {
    const k = name + '/' + move;
    let y = this.rows.get(k);
    if (y !== undefined) return y;
    const K = this.kinds[name],
      m = K.moves?.[move],
      n = K.parts.length,
      p = K.parts.map(() => ({ rx: 0, ry: 0, rz: 0, x: 0, y: 0, z: 0 }));
    y = reel.add(
      n * 2,
      (x, out) => {
        for (const q of p) q.rx = q.ry = q.rz = q.x = q.y = q.z = 0;
        // a round ends one whole turn further, not back at the start, or a wheel would spin back between the last two pictures
        m?.pose(x, p);
        p.forEach((q, i) => out.set([q.rx, q.ry, q.rz, 0, q.x, q.y, q.z, 0], i * 8));
      },
      {},
    );
    this.rows.set(k, y);
    return y;
  }
  begin(ds) {
    this.t += ds;
    this.ds = ds;
    this.turn++;
  }
  slot(id) {
    let i = this.at.get(id);
    if (i !== undefined) return i;
    i = this.free.length ? this.free.pop() : this.n++;
    if (i * CELL >= this.C.length) {
      const C = new Float32Array(this.C.length * 2),
        S = new Uint32Array(this.seen.length * 2);
      C.set(this.C);
      S.set(this.seen);
      this.C = C;
      this.seen = S;
    }
    this.at.set(id, i);
    this.seen[i] = 0;
    return i;
  }
  put(id, name, o) {
    const i = this.slot(id),
      C = this.C,
      c = i * CELL,
      K = this.kinds[name],
      move = o.move || 'rest',
      m = K.moves?.[move],
      known = this.seen[i] === this.turn - 1 && this.kind[i] === name,
      row = this.row(name, move);
    let y1 = o.yaw || 0;
    if (known) {
      for (let j = 0; j < 4; j++) C[c + j] = C[c + 4 + j];
      y1 = C[c + 3] + (y1 - C[c + 3] - Math.round((y1 - C[c + 3]) / T2) * T2);
    } else {
      C[c] = o.x;
      C[c + 1] = o.y || 0;
      C[c + 2] = o.z;
      C[c + 3] = y1;
    }
    C[c + 4] = o.x;
    C[c + 5] = o.y || 0;
    C[c + 6] = o.z;
    C[c + 7] = y1;
    // how far through the motion: by the ground he covers, by the clock, or as he is told
    const size = o.size || 1,
      dx = C[c + 4] - C[c],
      dz = C[c + 6] - C[c + 2],
      go = m?.m ? (dx * Math.sin(y1) + dz * Math.cos(y1)) / (m.m * size) : m?.s ? this.ds / m.s : m?.hold ? this.ds / m.hold : 0,
      same = known && C[c + 8] === row,
      once = !!m?.hold || o.ph !== undefined;
    let a = same ? C[c + 10] : once ? 0 : m?.s ? (o.seed || 0) % 1 : 0,
      b = o.ph ?? a + go;
    if (once) b = Math.min(b, 0.9999);
    if (known && !same) {
      C[c + 11] = C[c + 8];
      C[c + 12] = C[c + 10];
      C[c + 14] = 0;
    } else if (!known) {
      C[c + 11] = row;
      C[c + 12] = 0;
      C[c + 14] = 1;
    }
    if (!once) {
      const f = Math.floor(Math.min(a, b));
      a -= f;
      b -= f;
    }
    C[c + 8] = row;
    C[c + 9] = a;
    C[c + 10] = b;
    if (known && !same && m?.snap) C[c + 14] = 1; // a shot does not fade in
    C[c + 13] = known ? C[c + 14] : 1;
    C[c + 14] = Math.min(1, C[c + 14] + this.ds / FADE);
    C[c + 15] = o.pitch || 0;
    C[c + 16] = size;
    C[c + 17] = o.seed || 0;
    const c1 = o.c1 || GREY,
      c2 = o.c2 || GREY;
    for (let j = 0; j < 3; j++) {
      C[c + 20 + j] = c1[j];
      C[c + 24 + j] = c2[j];
    }
    C[c + 27] = o.sign ?? 0;
    C[c + 28] = known ? C[c + 29] : o.aim || 0;
    C[c + 29] = o.aim || 0;
    C[c + 30] = o.lift || 0;
    C[c + 31] = o.bank || 0;
    this.kind[i] = name;
    this.seen[i] = this.turn;
  }
  end(e) {
    const T = this.T,
      C = this.C;
    T.begin();
    for (const [id, i] of this.at) {
      if (this.seen[i] !== this.turn) {
        this.at.delete(id);
        this.free.push(i);
        continue;
      }
      const c = i * CELL,
        far = this.kinds[this.kind[i]].far || FAR,
        d = Math.hypot(C[c + 4] - e.x, C[c + 5] - e.y, C[c + 6] - e.z);
      let q = 0;
      while (q < far.length && d > far[q]) q++;
      T.add(this.set(this.kind[i], q), C, c, 0);
    }
    T.end();
  }
  draw(mix, e) {
    this.T.look(mix, e, this.grow);
  }
  clear() {
    this.at.clear();
    this.free.length = 0;
    this.n = 0;
    this.T.clear();
  }
}
const GREY = [0.35, 0.35, 0.33],
  FAR = [30];
