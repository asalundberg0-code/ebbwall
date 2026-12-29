// What a fight leaves on the ground after everybody has gone home: craters, scorched earth, trampled mud, pale stone dust. All of them are one draw call.
// class Scars: new Scars(scene) · world(land, campaign): a new land has no scars · add(kind, x, z, r, y, a, sx, sz): places of the land · draw(dist): once a picture · clear() · n
// A scar slowly grows over and is gone after three seasons; without a campaign it stays. At most PLACE of them within NEAR tiles, the oldest makes room.
// Only for the eye, and not in the save: after loading a game the ground is whole again.
import * as THREE from 'three';
import { U, DECL } from './gl.js';
import { warm } from './fx.js';
import { CITY } from '../sim/defs.js';
export const CRATER = 0,
  SCORCH = 1,
  MUD = 2;
const ALL = 600,
  PLACE = 120,
  NEAR = 45,
  LASTS = 3 * (CITY.season || 3) * 240,
  SIDE = 4;
export class Scars {
  constructor(scene) {
    const P = [],
      I = [],
      m = SIDE + 1;
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) P.push((i / SIDE) * 2 - 1, 0, (j / SIDE) * 2 - 1);
    for (let j = 0; j < SIDE; j++)
      for (let i = 0; i < SIDE; i++) {
        const q = j * m + i;
        I.push(q, q + m, q + 1, q + 1, q + m, q + m + 1);
      }
    const g = (this.g = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    g.setIndex(I);
    this.at = [4, 4, 2].map((n, i) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(ALL * n), n);
      g.setAttribute('iA iB iC'.split(' ')[i], a);
      return a;
    });
    g.instanceCount = 0;
    this.now = { value: 0 };
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
      uniforms: { ...U, uNow: this.now },
      // iA place and size · iB kind, seed, when it was made, strength · iC slope of the ground
      vertexShader: `${DECL} uniform float uNow; in vec4 iA,iB; in vec2 iC; out vec2 q; out vec3 sh; flat out vec4 k; void main(){ float old=clamp((uNow-iB.z)/${LASTS}.,0.,1.); k=vec4(iB.xyz,iB.w*(1.-old*old)); q=position.xz; if(old>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; } vec4 p=vec4(iA.x+q.x*iA.w,iA.y+.025+dot(q,iC)*iA.w,iA.z+q.y*iA.w,1.); sh=(uShM*p).xyz; gl_Position=projectionMatrix*modelViewMatrix*p; }`,
      fragmentShader: `${DECL} in vec2 q; in vec3 sh; flat in vec4 k; out vec4 o;
        float dig(float r){ return -.42*(1.-smoothstep(.0,.50,r))+.17*smoothstep(.34,.55,r)*(1.-smoothstep(.55,.86,r)); }
        void main(){ float r0=length(q); if(r0>1.) discard; vec4 n=texture(uNa,q*.21+k.y*9.),n1=texture(uNa,q*.63+k.y*5.); float w=(n.r-.5)*.9+(n1.g-.5)*.35,r=r0+w*.55; vec3 c,N=vec3(0.,1.,0.); float f;
        if(k.x<.5){ float e=.03,h=dig(r),d=(dig(r+e)-h)/e; vec2 u=q/max(r0,.02); N=normalize(vec3(-u.x*d*1.5-(n1.r-.5)*.9,1.,-u.y*d*1.5-(n1.b-.5)*.9)); float deep=1.-smoothstep(.05,.48,r); c=mix(vec3(.150,.100,.058)*(.65+.8*n1.g),vec3(.040,.030,.023),deep*.85); float ray=smoothstep(.50,.72,texture(uNa,vec2(atan(q.y,q.x)*.32+k.y,r0*.10)).g); f=max(1.-smoothstep(.66,.80,r),ray*(1.-smoothstep(.62,1.,r0))*.75); }
        else if(k.x<1.5){ c=vec3(.017,.014,.012); f=smoothstep(1.,.30,r+(n1.b-.5)*.3); }
        else if(k.x<2.5){ c=vec3(.085,.056,.034)*(.55+.95*n1.g); N=normalize(vec3((n1.r-.5)*1.6,1.,(n1.b-.5)*1.6)); f=smoothstep(.98,.42,r)*(.55+.45*smoothstep(.35,.6,n1.b)); }
        else { c=vec3(.235,.195,.145)*(.55+.9*n1.g); f=smoothstep(1.,.35,r)*smoothstep(.30,.62,n1.r+(1.-r0)*.35); }
        f*=k.w*(1.-.7*uSnow)*(1.-uMap); if(f<.012) discard; float lit=sh.x>0.&&sh.y>0.&&sh.x<1.&&sh.y<1.?texture(uSh,vec3(sh.xy,sh.z-.0004)):1.; o=vec4(c*(uSkyA*(.75+.25*N.y)+uSunC*max(0.,dot(N,uSun))*.9*lit),f); }`,
    });
    this.me = new THREE.Mesh(g, mat);
    this.me.frustumCulled = false;
    this.me.renderOrder = 1;
    this.me.visible = false;
    scene.add(this.me);
    warm(this.me, (n) => (g.instanceCount = n));
    this.clear();
  }
  clear() {
    this.i = this.n = 0;
    this.L = [];
    this.g.instanceCount = this.me.cold ? 1 : 0;
  }
  world(w, c) {
    if (this.w === w && this.c === c) return;
    this.w = w;
    this.c = c;
    this.clear();
  }
  add(kind, x, z, r, y = 0, a = 1, sx = 0, sz = 0) {
    const L = this.L,
      now = this.c?.t || 0;
    let near = 0,
      old = -1,
      free = -1;
    for (let i = 0; i < L.length; i++) {
      const s = L[i],
        gone = now - s.t >= LASTS;
      if (gone) {
        free = i;
        continue;
      }
      const d = Math.hypot(s.x - x, s.z - z);
      // the same hole again: it is only made fresh
      if (s.kind === kind && d < 0.45 * Math.max(r, s.r)) {
        s.t = now;
        s.r = Math.max(s.r, r);
        s.a = Math.max(s.a, a);
        return this.put(i);
      }
      if (d < NEAR) {
        near++;
        if (old < 0 || s.n < L[old].n) old = i;
      }
    }
    let i = near >= PLACE ? old : free;
    if (i < 0) i = L.length < ALL ? L.length : L.reduce((b, s, j) => (s.n < L[b].n ? j : b), 0);
    L[i] = { kind, x, z, r, y, a, sx, sz, t: now, n: this.i++, seed: (this.i * 0.6180339) % 1 };
    this.put(i);
  }
  put(i) {
    const s = this.L[i],
      [A, B, C] = this.at;
    A.array.set([s.x, s.y, s.z, s.r], i * 4);
    B.array.set([s.kind, s.seed, s.t, s.a], i * 4);
    C.array.set([s.sx, s.sz], i * 2);
    for (const a of this.at) a.needsUpdate = true;
    this.n = this.g.instanceCount = this.L.length;
  }
  draw(dist = 0) {
    this.now.value = this.c?.t || 0;
    this.me.visible = !!this.me.cold || (this.n > 0 && dist < 190);
  }
}
