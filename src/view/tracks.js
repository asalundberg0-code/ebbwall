// What wheels, tracks and feet of war machines press into the ground. All of it is one draw call, and the oldest marks make room for new ones.
// class Tracks: new Tracks(scene) · world(land, campaign): a new land has none · add(x0, z0, y0, x1, z1, y1, half width, kind): from one point of the land to the next · draw(dist): once a picture · n
// Kinds: WHEEL two thin ruts, TREAD two broad bands with the print of the links, STEP one foot. They grow over within a season. Only for the eye, not in the save.
import * as THREE from 'three';
import { U, DECL } from './gl.js';
import { warm } from './fx.js';
import { CITY } from '../sim/defs.js';
export const WHEEL = 0,
  TREAD = 1,
  STEP = 2;
const ALL = 1600,
  LASTS = (CITY.season || 3) * 240,
  CUT = 3; // pieces along one mark, so that it follows the ground
export class Tracks {
  constructor(scene) {
    const P = [],
      I = [];
    for (let j = 0; j <= CUT; j++) P.push(-1, 0, j / CUT, 1, 0, j / CUT);
    for (let j = 0; j < CUT; j++) I.push(j * 2, j * 2 + 2, j * 2 + 1, j * 2 + 1, j * 2 + 2, j * 2 + 3);
    const g = (this.g = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    g.setIndex(I);
    this.at = ['iA', 'iB', 'iC'].map((n) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(ALL * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, a);
      return a;
    });
    g.instanceCount = 0;
    this.now = { value: 0 };
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -3,
      uniforms: { ...U, uNow: this.now },
      // iA the first end and half the width · iB the second end and the kind · iC when, seed, how far it had gone, strength
      vertexShader: `${DECL} uniform float uNow; in vec4 iA,iB,iC; out vec2 q; out vec3 sh; flat out vec3 k; void main(){ float old=clamp((uNow-iC.x)/${LASTS}.,0.,1.); k=vec3(iB.w,iC.y,iC.w*(1.-old*old)); if(old>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
        vec3 a=iA.xyz,b=iB.xyz,d=b-a; float l=max(length(d.xz),.001); vec2 s=vec2(d.z,-d.x)/l; q=vec2(position.x,iC.z+position.z*l); vec4 p=vec4(mix(a,b,position.z)+vec3(s.x,0.,s.y)*position.x*iA.w+vec3(0.,.02,0.),1.); sh=(uShM*p).xyz; gl_Position=projectionMatrix*modelViewMatrix*p; }`,
      fragmentShader: `${DECL} in vec2 q; in vec3 sh; flat in vec3 k; out vec4 o;
        void main(){ vec4 n=texture(uNa,q*vec2(.13,.19)+k.y*7.); float x=abs(q.x),f; vec3 c=vec3(.095,.064,.038)*(.6+.9*n.g);
        if(k.x<.5) f=smoothstep(.13,.05,abs(x-.86))*.85;
        else if(k.x<1.5){ float bar=smoothstep(.25,.55,abs(fract(q.y*4.2)-.5)*2.); f=smoothstep(.24,.17,abs(x-.76))*(.5+.5*bar); c*=.75+.5*bar; }
        else f=smoothstep(1.,.7,x)*.8;
        f*=.45+.75*smoothstep(.25,.6,n.b); f=clamp(f*k.z,0.,.88)*(1.-.6*uSnow)*(1.-uMap); if(f<.015) discard;
        float lit=sh.x>0.&&sh.y>0.&&sh.x<1.&&sh.y<1.?texture(uSh,vec3(sh.xy,sh.z-.0004)):1.; o=vec4(c*(uSkyA+uSunC*max(0.,uSun.y)*.9*lit),f); }`,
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
    this.lo = ALL;
    this.hi = -1;
    this.g.instanceCount = this.me.cold ? 1 : 0;
  }
  world(w, c) {
    if (this.w === w && this.c === c) return;
    this.w = w;
    this.c = c;
    this.clear();
  }
  add(x0, z0, y0, x1, z1, y1, w, kind, gone = 0, a = 1) {
    const i = this.i,
      o = i * 4,
      A = this.at[0].array,
      B = this.at[1].array,
      C = this.at[2].array;
    this.i = (i + 1) % ALL;
    this.n = Math.min(ALL, this.n + 1);
    A[o] = x0;
    A[o + 1] = y0;
    A[o + 2] = z0;
    A[o + 3] = w;
    B[o] = x1;
    B[o + 1] = y1;
    B[o + 2] = z1;
    B[o + 3] = kind;
    C[o] = this.c?.t || 0;
    C[o + 1] = (i * 0.618) % 1;
    C[o + 2] = gone % 64;
    C[o + 3] = a;
    this.lo = Math.min(this.lo, i);
    this.hi = Math.max(this.hi, i);
  }
  draw(dist = 0) {
    this.now.value = this.c?.t || 0;
    const seen = !!this.me.cold || (this.n > 0 && dist < 120);
    // nothing is sent up while nothing is drawn: the marks wait, all of them, until they are looked at
    if (this.hi >= 0 && seen) {
      for (const a of this.at) {
        a.clearUpdateRanges();
        a.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4);
        a.needsUpdate = true;
      }
      this.lo = ALL;
      this.hi = -1;
      this.g.instanceCount = this.n;
    }
    this.me.visible = seen;
  }
}
