// Things that fly from one place to another on a fixed arc (arrows and bolts now; bullets, shells and rockets later). Each is written ONCE, when it leaves; the graphics chip
// works out where it is, which way it points and the thin streak behind it. Nothing is reckoned for it in between.
// new Flights(root, KINDS) · add(kind, from, to, t0, t1, arc, size, high) -> its place, or -1 when there is no room · drop(place) when it has landed · draw(now, far, light) once a picture · clear()
// KINDS = { name: { shape: geometry pointing along +z, cap: most at once, size: [across, along], cast: shadows as in Props,
//   trail: { back: middle of the streak behind the tip, wide, far: extra width seen from afar, tone: [r, g, b], a, afar: extra strength from afar } } }
import * as THREE from 'three';
import { DECL, U } from './gl.js';
import { paintMat, warm } from './fx.js';

// where it is at uNow and which way it points; w of the first is 0 when it is not in the air
const PATH = `
in vec4 fA,fB,fC; uniform float uNow,uFar;
vec4 place(out vec3 d){ float T=max(.05,fB.w-fA.w),u=(uNow-fA.w)/T; vec3 v=fB.xyz-fA.xyz; d=normalize(vec3(v.x,v.y+fC.x*4.*(1.-2.*u),v.z)+vec3(0.,0.,1e-6));
  return vec4(fA.xyz+v*u+vec3(0.,fC.x*4.*u*(1.-u),0.),u>=0.&&u<1.&&fB.w>fA.w?1.:0.); }
`;
// the shape itself wears the paint of all small things (Props), which asks for a matrix and two colours for each copy
const HEAD = `${PATH}
mat4 flown(){ vec3 d; vec4 p=place(d); vec3 x=abs(d.y)>.999?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),d)),y=cross(d,x); vec2 s=fC.yz*p.w*mix(1.+.9*uFar,1.,fC.w);
  return mat4(vec4(x*s.x,0.),vec4(y*s.x,0.),vec4(d*s.y,0.),vec4(p.xyz,1.)); }
#define instanceMatrix flown()
#define iH vec4(0.)
#define iK vec3(1.)
`;
const quad = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};

class Flight {
  constructor(root, k) {
    this.k = k;
    this.cap = k.cap;
    this.b = [0, 1, 2].map(() => new THREE.InstancedBufferAttribute(new Float32Array(k.cap * 4), 4).setUsage(THREE.DynamicDrawUsage));
    this.free = [];
    this.top = this.n = 0;
    this.lo = 1e9;
    this.hi = -1;
    const own = (this.own = { uNow: { value: 0 }, uFar: { value: 0 } }),
      shape = new THREE.InstancedBufferGeometry().copy(k.shape),
      line = quad(),
      T = k.trail;
    for (const g of [shape, line]) {
      this.b.forEach((a, i) => g.setAttribute('f' + 'ABC'[i], a));
      g.instanceCount = 0;
    }
    this.me = [new THREE.Mesh(shape, paintMat('PROP', HEAD, own))];
    this.me[0].cast = k.cast ?? 0;
    if (T) {
      this.tone = { value: new THREE.Vector4() };
      const m = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: { ...U, ...own, uTone: this.tone },
        vertexShader: `${DECL} ${PATH} out vec2 q; void main(){ q=position.xy; vec3 d; vec4 p=place(d); vec4 v=modelViewMatrix*vec4(p.xyz-d*${T.back.toFixed(3)},1.); d=mat3(viewMatrix)*d;
          vec2 e=length(d.xy)>.0001?normalize(d.xy):vec2(0.,1.); float px=max(${T.wide.toFixed(4)}+${T.far.toFixed(4)}*uFar,-v.z*.00075); v.xy+=vec2(-e.y,e.x)*q.x*px; v.xyz+=d*q.y*${T.back.toFixed(3)}*(1.+.8*uFar);
          gl_Position=p.w>0.?projectionMatrix*v:vec4(2.,2.,2.,1.); }`,
        fragmentShader: `${DECL} uniform vec4 uTone; in vec2 q; out vec4 o; void main(){ float f=(1.-abs(q.x))*smoothstep(-1.,.7,q.y)*smoothstep(1.,.9,q.y)*uTone.a; o=vec4(uTone.rgb*f,f*.8); if(max(o.a,max(o.r,o.b))<.004) discard; }`,
      });
      this.me.push(new THREE.Mesh(line, m));
      this.me[1].renderOrder = 11;
    }
    for (const m of this.me) {
      m.frustumCulled = false;
      root.add(m);
      warm(m, (n) => (m.geometry.instanceCount = n));
    }
  }
  write(i, A, B, C) {
    const [a, b, c] = this.b;
    a.array.set(A, i * 4);
    b.array.set(B, i * 4);
    c.array.set(C, i * 4);
    this.lo = Math.min(this.lo, i);
    this.hi = Math.max(this.hi, i);
  }
  draw(now, far, light) {
    this.own.uNow.value = now;
    this.own.uFar.value = far;
    const T = this.k.trail;
    if (T) this.tone.value.set(T.tone[0] * light, T.tone[1] * light, T.tone[2] * light, T.a + T.afar * far);
    if (this.hi >= 0) {
      for (const a of this.b) {
        a.clearUpdateRanges();
        a.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4);
        a.needsUpdate = true;
      }
      this.lo = 1e9;
      this.hi = -1;
    }
    for (const m of this.me) {
      m.busy = this.n > 0;
      m.visible = this.n > 0 || !!m.cold;
      m.geometry.instanceCount = m.cold ? Math.max(1, this.top) : this.top;
    }
  }
}
const _a = [0, 0, 0, 0],
  _b = [0, 0, 0, 0],
  _c = [0, 0, 0, 0],
  NONE = [0, 0, 0, 0];

export class Flights {
  constructor(root, kinds) {
    this.f = {};
    this.list = Object.keys(kinds).map((k) => (this.f[k] = new Flight(root, kinds[k])));
  }
  // size: across and along; high: true when it must not grow with the distance
  add(kind, A, B, t0, t1, arc, size, high = false) {
    const f = this.f[kind];
    if (!f || (!f.free.length && f.top >= f.cap)) return -1;
    const i = f.free.length ? f.free.pop() : f.top++;
    f.n++;
    _a[0] = A.x;
    _a[1] = A.y;
    _a[2] = A.z;
    _a[3] = t0;
    _b[0] = B.x;
    _b[1] = B.y;
    _b[2] = B.z;
    _b[3] = t1;
    _c[0] = arc;
    _c[1] = size[0];
    _c[2] = size[1];
    _c[3] = high ? 1 : 0;
    f.write(i, _a, _b, _c);
    return i;
  }
  drop(kind, i) {
    const f = this.f[kind];
    if (!f || i < 0) return;
    f.write(i, NONE, NONE, NONE);
    if (--f.n) f.free.push(i);
    else f.free.length = f.top = 0;
  }
  draw(now, far, light) {
    for (const f of this.list) f.draw(now, far, light);
  }
  clear() {
    for (const f of this.list) {
      for (const a of f.b) a.array.fill(0);
      f.free.length = f.top = f.n = 0;
      f.lo = 0;
      f.hi = f.cap - 1;
    }
  }
}
