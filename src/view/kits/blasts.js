// Explosions, shots, fires and beams of the later ages. Everything is written once when it starts; the graphics card then moves it by itself, so a picture costs almost no script and makes no garbage.
//   const B = new Blasts(scene, { height:(x,z)=>y, room:1 })     room 0.5 .. 1 = how many particles each effect gets
//   B.draw(dt)                      once a picture, before stage.frame / stage.draw. It also puts its lights into lamps.moving
//   B.muzzle(x,y,z, dx,dy,dz, s)    a gun fires that way (s 0.3 rifle, 1 tank, 2 siege gun)
//   B.tracer(ax,ay,az, bx,by,bz, s, speed)            -> seconds of flight
//   B.shell(x,y,z, s, wait)         a hit: s 0.5 grenade, 1 field gun, 2 howitzer, 3 big bomb. wait = seconds until it happens
//   B.burn(x,y,z, s, seconds)       -> number, for B.quench(number). A burning tank is s 1.2
//   B.carpet(x0,z0, x1,z1, bombs, s, over)            a row of bombs in `over` seconds
//   B.missile(ax,ay,az, bx,by,bz, arc, T, s, boom)    smoke and light along the way; boom > 0 also makes the hit. The missile itself is at missileAt(...)
//   B.trail(x,y,z, s)               one puff of trail for something you move yourself (call it every 0.4 tiles or so)
//   B.jet(x,y,z, dx,dy,dz, s, seconds)                a steady flame: rocket engine, flame thrower, afterburner standing still
//   B.laser(ax,ay,az, bx,by,bz, seconds, [r,g,b], w)
//   B.orbital(x,y,z, s, seconds)    a thin aiming light, then the beam from the sky, then a burning circle
//   B.rod(x,y,z, s)                 a rod out of orbit: a streak, a hard hit, a ring of dust
//   B.nuke(x,y,z, s)                flash, ring, fireball, mushroom cloud: 35 seconds. s 1 is 40 tiles high
//   B.flash 0..1  for a white picture on the whole screen; B.jolt 0..1  for the shake of the camera; both fall by themselves (use fx.js `calm` before shaking)
//   B.clear(), B.free(), B.count()
// Limits: 2600 smoke, 2200 light and spark pictures, 420 clods, 2 mushroom clouds at once: at most 24,000 triangles. The oldest is overwritten when it is full. No Math.random, no clock.
import * as THREE from 'three';
import { U, DECL, SMOKE, SMOKEV, mat, lamps } from '../gl.js';
import { flash_ok } from '../age_look.js';
import { part } from '../models.js';
import { Marks } from '../fx.js';

const T0 = (U.uBlast ??= { value: 0 }); // seconds since the first effect after a rest
let sd = 77;
const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
  rr = (a, b) => a + (b - a) * rnd(),
  TAU = Math.PI * 2;
const GLOW = 0,
  FLAME = 1,
  PUFF = 2,
  SPARK = 3,
  FIREBALL = 4,
  TONGUE = 5,
  BEAM = 6,
  RING = 7,
  LAMP = 8;

const VERT = `${DECL} ${SMOKEV}
uniform float uBlast; in vec4 iA,iV,iS,iC,iP; out vec2 q; out vec4 c; flat out vec4 k; flat out vec3 lw; out vec3 w; flat out vec2 m;
// iA place, start  iV speed (or the way of a tongue or beam), life  iS size at start and end, kind, seed  iC colour  iP fall, drag, length, stop (more than 0: starts again and again until then)
void main(){ float t=uBlast-iA.w,L=iV.w,s=iS.w; bool off=t<0.; if(iP.w>0.){ float n=floor(t/L); if(iA.w+n*L>iP.w) off=true; t-=n*L; s=fract(s+n*.371); } else if(t>=L) off=true;
  if(off){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float u=t/L; int K=int(iS.z+.5); q=position.xy; c=iC; k=vec4(iS.z,s,u,t); m=vec2(iP.z,0.); lw=vec3(0.); vec3 a=iA.xyz,V=iV.xyz; bool still=K==${TONGUE}||K==${BEAM};
  if(!still){ float d=iP.y,e=t,g=t*t*.5; if(d>0.){ e=(1.-exp(-d*t))/d; g=(t-e)/d; } a+=V*e; a.y+=iP.x*g; V=V*(d>0.?exp(-d*t):1.); V.y+=iP.x*(d>0.?e:t); }
  float z=mix(iS.x,iS.y,K==${PUFF}||K==${FIREBALL}||K==${RING}?1.-(1.-u)*(1.-u):u);
  if(K==${GLOW}) c.a*=(1.-u)*(1.-u); else if(K==${PUFF}) c.a*=min(1.,u*9.)*(1.-u*u); else if(K==${FLAME}) c.a*=min(1.,u*7.)*min(1.,(1.-u)*2.5); else if(K==${LAMP}) c.a*=.86+.14*sin(uBlast*19.+s*40.); else if(K!=${FIREBALL}) c.a*=1.-u*u;
  float rot=s*6.28+(s-.5)*t*.7; if(K==${PUFF}||K==${FIREBALL}) lw=vec3(turned(uSun,rot),warmth(a)); vec4 v=viewMatrix*vec4(a,1.); w=a;
  if(K==${FLAME}){ vec3 up=normalize(mix(vec3(0.,1.,0.),(viewMatrix*vec4(0.,1.,0.,0.)).xyz,.55)); v.xyz+=vec3(1.,0.,0.)*q.x*z*.62+up*(q.y+.85)*z; }
  else if(K==${SPARK}){ vec3 d=mat3(viewMatrix)*V; float l=length(d); d=l>.001?d/l:vec3(0.,1.,0.); vec2 e=length(d.xy)>.001?normalize(d.xy):vec2(0.,1.); float px=max(z,-v.z*.0008); v.xy+=vec2(-e.y,e.x)*q.x*px; v.xyz+=d*(q.y-1.)*.5*max(iP.z*l,px*2.); }
  else if(still){ vec3 d=mat3(viewMatrix)*iV.xyz,x=cross(normalize(d),normalize(v.xyz)); x/=max(length(x),.05); float px=max(z,-v.z*.0010); v.xyz+=d*(q.y*.5+.5)+x*q.x*px; w=a+iV.xyz*(q.y*.5+.5); m.y=length(iV.xyz); }
  else if(K==${RING}){ v=viewMatrix*vec4(a+vec3(q.x*z,.12,q.y*z),1.); v.xyz*=1.-min(.35,max(0.,z-5.)*.35/max(1.,length(v.xyz))); }
  else { float r0=cos(rot),r1=sin(rot); v.xy+=(K==${GLOW}||K==${LAMP}?q:vec2(q.x*r0-q.y*r1,q.x*r1+q.y*r0))*z; float back=min(K==${GLOW}?.9:.5,max(0.,z-.4)*(K==${GLOW}?1.1:.75)/max(1.,length(v.xyz))); v.xyz*=1.-back; if(K==${GLOW}&&iS.x>8.&&v.z<-2.) v.xyz*=1.5/-v.z; }
  gl_Position=projectionMatrix*v; }`;
const FRAG = `${DECL} ${SMOKE} uniform float uBlast; in vec2 q; in vec4 c; flat in vec4 k; flat in vec3 lw; in vec3 w; flat in vec2 m; out vec4 o;
void main(){ float r=length(q),u=k.z; int K=int(k.x+.5);
#ifdef THICK
  if(r>1.) discard;
  if(K==${PUFF}) o=smoke(q,k.y,c.rgb,c.a,u,lw.xy,lw.z);
  else { vec2 p=q+(texture(uNa,q*.085+k.y*7.).rg-.5)*1.3; float n=texture(uNa,p*.15+k.y*3.1+vec2(0.,-u*.05)).g*.62+texture(uNa,p*.40+k.y*5.).r*.38,er=u*u*.95,d=1.-r*r*.95+(n-.52)*2.9,f=smoothstep(er*.75,er*.75+.42,d)*smoothstep(1.,.74,r); if(f*c.a<.004) discard;
    float h=clamp(1.15-u*c.r*2.1+(n-.5)*1.9-r*.25,0.,1.); vec3 fi=mix(vec3(.85,.085,.008),vec3(1.,.42,.06),smoothstep(.12,.5,h)); fi=mix(fi,vec3(1.,.80,.42),smoothstep(.55,.95,h)); vec4 sm=smoke(q*.98,k.y,vec3(c.g),1.,er*.5,lw.xy,lw.z); vec3 dk=sm.a>.01?sm.rgb/sm.a:vec3(c.g)*uSkyA*.8;
    f*=c.a*(1.-smoothstep(.72,1.,u)); o=vec4(mix(dk,fi*(.7+4.4*h*h),smoothstep(.02,.34,h))*f,f); }
#else
  if(K==${GLOW}||K==${LAMP}){ float f=max(0.,1.-r); o=vec4(c.rgb*c.a*f*f*f,0.); }
  else if(K==${FLAME}){ float t=k.w*1.5+k.y*17.; float y=(q.y+1.)*.5; vec2 p=q; float n=texture(uNa,vec2(p.x*.13+k.y,y*.17-t*.17)).r-.5,n2=texture(uNa,vec2(p.x*.3+k.y*3.,y*.35-t*.38)).g-.5; p.x+=(n*2.2+n2*1.2)*y; float wd=mix(.66,.05,pow(max(y,0.),.75))*smoothstep(-.02,.2,y),f=1.-smoothstep(wd*.15,wd+.10,abs(p.x)); f*=1.-smoothstep(.5+n*1.4,1.,y); float h=f*(1.-y*.85); o=vec4(mix(vec3(.95,.10,.01),vec3(1.,.62,.16),smoothstep(.12,.75,h))*(1.1+h*5.)*f*c.a*c.rgb,f*.4*c.a); }
  else if(K==${SPARK}){ float f=(1.-abs(q.x))*smoothstep(-1.,.8,q.y)*smoothstep(1.,.86,q.y)*c.a; o=vec4(c.rgb*f,0.); }
  else if(K==${TONGUE}){ float y=q.y*.5+.5,n=texture(uNa,vec2(q.x*.12+k.y,y*.30-k.w*2.2)).r-.5,wd=(.16+.84*smoothstep(0.,.30,y))*(1.-smoothstep(.30,1.,y)*.9),x=abs(q.x+n*1.5*y),f=(1.-smoothstep(wd*.25,wd,x))*(1.-smoothstep(.62+n*1.3,1.,y))*c.a; float h=f*(1.-y*.7); o=vec4(mix(vec3(1.,.22,.03),vec3(1.,.86,.55),smoothstep(.2,.8,h))*(1.+6.*h)*f*c.rgb,f*.25); }
  else if(K==${BEAM}){ float x=abs(q.x),y=(q.y*.5+.5)*m.y,on=min(1.,u*14.)*smoothstep(1.,.82,u); float n=texture(uNa,vec2(y*.055-k.w*1.9,q.x*.06+k.y)).r,n2=texture(uNa,vec2(y*.21-k.w*4.1,q.x*.14)).g; float hw=m.x>.5?.34+.16*(n-.5)*2.:.20,core=1.-smoothstep(hw*.35,hw,x),halo=pow(max(0.,1.-x),2.6)*(.55+.9*n*n2*2.2); if(m.x>.5) halo+=smoothstep(.62,.70,n2)*pow(max(0.,1.-x),1.4)*.8; o=vec4((c.rgb*halo*1.3+mix(c.rgb,vec3(1.),.72)*core*(m.x>.5?2.6:4.))*on*c.a*(.92+.08*sin(k.w*61.)),0.); o.a=core*on*.35; }
  else { float n=texture(uNa,q*.21+k.y).r-.5,e=r+n*.10,f=smoothstep(.86,.96,e)*smoothstep(1.,.965,r)*(.55+.9*(n+.5))+.16*smoothstep(.35,.9,e)*smoothstep(1.,.9,r); f*=c.a; o=vec4(c.rgb*(m.x>.5?vec3(1.):(uSkyA*1.3+uSunC*.5))*f,m.x>.5?0.:f*.7); }
#endif
  if(max(o.a,max(o.r,o.b))<.004) discard; }`;

// a ring of instances, written once each. The first `keep` places are for things that go on until they are stopped
class Pool {
  constructor(scene, cap, keep, thick, order) {
    const g = (this.g = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new Float32Array(cap * 20);
    const b = (this.b = new THREE.InstancedInterleavedBuffer(this.a, 20, 1));
    b.setUsage(THREE.DynamicDrawUsage);
    ['iA', 'iV', 'iS', 'iC', 'iP'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, 4, i * 4)));
    this.cap = cap;
    this.keep = keep;
    this.range = { start: 0, count: 0 };
    const me = (this.me = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: U,
        defines: thick ? { THICK: 1 } : {},
        vertexShader: VERT,
        fragmentShader: FRAG,
      }),
    ));
    me.frustumCulled = false;
    me.renderOrder = order;
    scene.add(me);
    this.clear();
  }
  clear() {
    this.a.fill(0);
    this.i = this.keep;
    this.j = 0;
    this.lo = 0;
    this.hi = this.cap; // everything goes over once
    this.top = this.keep;
  }
  put(kind, x, y, z, t, vx, vy, vz, life, s0, s1, r, g, b, al, fall = 0, drag = 0, len = 0, stop = 0) {
    let n;
    if (stop) {
      n = this.j;
      this.j = (n + 1) % this.keep;
    } else {
      n = this.i;
      this.i = n + 1 < this.cap ? n + 1 : this.keep;
    }
    const a = this.a,
      o = n * 20;
    a[o] = x;
    a[o + 1] = y;
    a[o + 2] = z;
    a[o + 3] = T0.value + t;
    a[o + 4] = vx;
    a[o + 5] = vy;
    a[o + 6] = vz;
    a[o + 7] = life;
    a[o + 8] = s0;
    a[o + 9] = s1;
    a[o + 10] = kind;
    a[o + 11] = rnd();
    a[o + 12] = r;
    a[o + 13] = g;
    a[o + 14] = b;
    a[o + 15] = al;
    a[o + 16] = fall;
    a[o + 17] = drag;
    a[o + 18] = len;
    a[o + 19] = stop ? T0.value + stop : 0;
    if (n < this.lo) this.lo = n;
    if (n >= this.hi) this.hi = n + 1;
    if (n >= this.top) this.top = n + 1;
    return n;
  }
  flush(on) {
    this.me.visible = on;
    this.g.instanceCount = this.top;
    if (this.hi <= this.lo || !on) return;
    const b = this.b,
      r = this.range;
    r.start = this.lo * 20;
    r.count = (this.hi - this.lo) * 20;
    b.updateRanges.length = 0;
    b.updateRanges.push(r);
    b.needsUpdate = true;
    this.lo = this.cap;
    this.hi = 0;
  }
  free(scene) {
    scene.remove(this.me);
    this.g.dispose();
    this.me.material.dispose();
  }
}

// clods of earth, stones and torn metal: thrown up, turning, lying where they fall, then sinking
const CLODS = 420;
class Clods {
  constructor(scene) {
    const src = part(new THREE.IcosahedronGeometry(0.5, 0), '#ffffff|10', [0, 0, 0], [0.4, 0.2, 0], [1, 0.72, 0.86], 0),
      g = (this.g = new THREE.InstancedBufferGeometry());
    for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
    this.a = new Float32Array(CLODS * 16);
    const b = (this.b = new THREE.InstancedInterleavedBuffer(this.a, 16, 1));
    b.setUsage(THREE.DynamicDrawUsage);
    ['iA', 'iV', 'iS', 'iC'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, 4, i * 4)));
    this.range = { start: 0, count: 0 };
    const m = mat(
      {},
      {
        // iA place, start  iV speed, life  iS size, seed, ground, time to the ground  iC colour, stretch
        head: 'uniform float uBlast; in vec4 iA,iV,iS,iC;',
        vert: `{ float t=uBlast-iA.w; vC*=iC.rgb; vS=iS.y; if(t<0.||t>iV.w) p=vec3(0.,-99.,0.); else { float f=min(t,iS.w),a=iS.y*40.+f*(5.+9.*iS.y),c1=cos(a),s1=sin(a),c2=cos(a*.73+2.),s2=sin(a*.73+2.); p.z*=iC.a; p*=iS.x*smoothstep(0.,.5,iV.w-t); p.yz=vec2(c1*p.y-s1*p.z,s1*p.y+c1*p.z); n.yz=vec2(c1*n.y-s1*n.z,s1*n.y+c1*n.z); p.xz=vec2(c2*p.x+s2*p.z,-s2*p.x+c2*p.z); n.xz=vec2(c2*n.x+s2*n.z,-s2*n.x+c2*n.z); p+=iA.xyz+iV.xyz*f; p.y-=4.5*f*f; } }`,
      },
    );
    const me = (this.me = new THREE.Mesh(g, m));
    me.frustumCulled = false;
    scene.add(me);
    this.clear();
  }
  clear() {
    this.a.fill(0);
    this.i = 0;
    this.lo = 0;
    this.hi = CLODS;
    this.top = 1;
  }
  put(x, y, z, t, vx, vy, vz, life, s, ground, r, g, b, long = 1) {
    const n = this.i,
      a = this.a,
      o = n * 16;
    this.i = (n + 1) % CLODS;
    a[o] = x;
    a[o + 1] = y;
    a[o + 2] = z;
    a[o + 3] = T0.value + t;
    a[o + 4] = vx;
    a[o + 5] = vy;
    a[o + 6] = vz;
    a[o + 7] = life;
    a[o + 8] = s;
    a[o + 9] = rnd();
    a[o + 10] = ground;
    a[o + 11] = (vy + Math.sqrt(Math.max(0, vy * vy + 18 * (y - ground)))) / 9;
    a[o + 12] = r;
    a[o + 13] = g;
    a[o + 14] = b;
    a[o + 15] = long;
    if (n < this.lo) this.lo = n;
    if (n >= this.hi) this.hi = n + 1;
    if (n >= this.top) this.top = n + 1;
  }
  flush(on) {
    this.me.visible = on;
    this.g.instanceCount = this.top;
    if (this.hi <= this.lo || !on) return;
    this.range.start = this.lo * 16;
    this.range.count = (this.hi - this.lo) * 16;
    this.b.updateRanges.length = 0;
    this.b.updateRanges.push(this.range);
    this.b.needsUpdate = true;
    this.lo = CLODS;
    this.hi = 0;
  }
  free(scene) {
    scene.remove(this.me);
    this.g.dispose();
  }
}

// The mushroom cloud is one rolling skin: foot, stem, and a cap that turns over at its rim. Its shape is worked out from its age alone
const LONG = 30,
  ROWS = 72,
  ROUND = 44;
const BILLOW = `vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
// round billows packed together, 1 on their tops, 0 in the folds between
float dome(vec3 x){ vec3 i=floor(x),f=x-i; float d=1.; for(int a=-1;a<2;a++) for(int b=-1;b<2;b++) for(int c=-1;c<2;c++){ vec3 g=vec3(a,b,c),r=g+h3(i+g)*.9-f; d=min(d,dot(r,r)); } return sqrt(1.-d); }
`;
const CLOUD = `uniform vec4 uN; uniform float uOld;
float grown(float a){ return 1.-exp(-uOld/a); }
// v 0 foot .. 1 top -> radius, height, how much it billows
vec3 line(float v){ float H=5.+22.*grown(4.6),R=3.2+7.6*grown(5.2)+uOld*.10,S=1.5+1.0*grown(5.),F=2.9+2.3*grown(2.6),a=.47*R,cc=.53*R; vec3 o;
  if(v<.14){ float k=v/.14; o=vec3(mix(F,S*1.35,pow(k,.55)),2.6*k*k,.55+.5*(1.-k)); }
  else if(v<.44){ float k=(v-.14)/.30; float th=-2.62; o=vec3(mix(S*1.35,S*(1.+.25*sin(k*9.)*.3)+(cc+a*cos(th)-S)*k*k*k,smoothstep(0.,.25,k)),mix(2.6,H+a*sin(th),k),.55); }
  else if(v<.86){ float th=mix(-2.62,1.5708,(v-.44)/.42); o=vec3(cc+a*cos(th),H+a*sin(th)*(th>0.?1.12:.86),1.05); }
  else { float k=(v-.86)/.14; o=vec3(cc*cos(k*1.5708),H+a*1.12+a*.30*sin(k*1.5708),.95); }
  float g=smoothstep(.35,2.6,uOld),b=4.6*(1.-exp(-uOld*3.2))+uOld*.9,q=v*1.5708; return mix(vec3(b*cos(q),b*sin(q),.32),o,g); }
${BILLOW}float flow(float v){ return v<.44?v*1.15-uOld*.030:v*1.15+uOld*.022; }
vec3 grain(float ang,float v,float r){ float k=.55*r/(1.+uOld*.035)+.4*smoothstep(.0,.6,r); return vec3(sin(ang*6.2831853)*k,cos(ang*6.2831853)*k,flow(v)*(v<.44?5.:9.)+40.); }
vec3 skin(float ang,float v){ vec3 l=line(v); float e=.012; vec3 l1=line(min(v+e,1.)),l0=line(max(v-e,0.)); vec2 t=normalize(l1.xy-l0.xy+1e-5); float d=(dome(grain(ang,v,l.x))-.6)*l.z*(1.5+.30*uOld/(1.+uOld*.12)); vec2 p=l.xy+vec2(t.y,-t.x)*d; p.x=max(p.x,0.); return vec3(sin(ang*6.2831853)*p.x,p.y,cos(ang*6.2831853)*p.x); }`;
class Cloud {
  constructor(scene) {
    const P = [],
      I = [];
    for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= ROUND; i++) P.push(i / ROUND, j / ROWS, 0);
    for (let j = 0; j < ROWS; j++)
      for (let i = 0; i < ROUND; i++) {
        const q = j * (ROUND + 1) + i;
        I.push(q, q + 1, q + ROUND + 2, q, q + ROUND + 2, q + ROUND + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    g.setIndex(I);
    this.n = { value: new THREE.Vector4() };
    this.age = { value: -1 };
    this.t0 = -99;
    const me = (this.me = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        side: THREE.DoubleSide,
        uniforms: { ...U, uN: this.n, uOld: this.age },
        vertexShader: `${DECL} ${CLOUD} out vec3 vW,vN; out vec3 vG; out float vB; void main(){ float a=position.x,v=position.y; vec3 p=skin(a,v),x=skin(a+.012,v)-skin(a-.012,v),y=skin(a,min(v+.010,1.))-skin(a,max(v-.010,0.)); vec3 n=cross(x,y); vN=length(n)>1e-6&&v<.985?normalize(n):vec3(0.,1.,0.); vG=grain(a,v,line(v).x); vB=v; vW=p*uN.w+uN.xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
        fragmentShader: `${DECL} uniform vec4 uN; uniform float uOld; in vec3 vW,vN; in vec3 vG; in float vB; out vec4 o;
${BILLOW}
void main(){ vec3 V=normalize(cameraPosition-vW),N0=normalize(vN); float away=dot(N0,V); if(away<0.) N0=normalize(N0-V*away*1.05); float h1=dome(vG),h2=dome(vG*2.3+7.),n2=texture(uNa,vG.xz*.31+vG.y*.17).g,n1=h2,n3=texture(uNa,vG.zy*.07+vG.x*.05).r,h=h1*.78+h2*.22;
  // old smoke comes apart: holes grow from the thin places and the edges
  float old=smoothstep(${LONG - 6}.,${LONG - 1}.,uOld),rim=dot(N0,V); float al=1.; al*=smoothstep(old*1.9-.55,old*1.9+.05,n2*.4+n1*.6+rim*.35); if(old>0.&&al<fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*.98+.01) discard;
  vec3 X=dFdx(vW),Y=dFdy(vW),a=cross(Y,N0),b=cross(N0,X); float d=dot(X,a); vec3 N=normalize(abs(d)*N0-sign(d)*(dFdx(h2)*a+dFdy(h2)*b)*.42*uN.w);
  float cap=smoothstep(.42,.5,vB),nl=dot(N,uSun),li=clamp(nl*.52+.48,0.,1.); li*=li*(1.5-.5*li); float under=smoothstep(.35,-.6,N0.y);
  vec3 col=mix(vec3(.215,.175,.14),vec3(.27,.252,.238),cap*smoothstep(3.,14.,uOld)); col*=(.34+.80*h*h)*(1.-.30*under); vec3 c=col*(uSkyA*(.72+.35*N.y)+uSunC*li*.92);
  // the fire inside shows in the folds and under the cap, and cools
  float cool=exp(-uOld/5.4),f=clamp(cool*2.3+(.66-h)*1.5*smoothstep(.0,.25,cool)+under*cap*cool*1.3-.52+(n3-.5)*1.1*cool,0.,1.); f=max(f,1.-smoothstep(.7,2.1,uOld)); vec3 fi=mix(vec3(.80,.075,.008),vec3(1.,.40,.055),smoothstep(.10,.5,f)); fi=mix(fi,vec3(1.,.82,.48),smoothstep(.55,.95,f)); c=mix(c,fi*(.55+3.2*f*f)*(1.+4.*exp(-uOld*2.2)),smoothstep(.0,.62,f)); o=vec4(c,1.); }`,
      }),
    ));
    me.frustumCulled = false;
    me.visible = false;
    me.renderOrder = 10;
    scene.add(me);
  }
  start(x, y, z, s) {
    this.n.value.set(x, y, z, s);
    this.t0 = T0.value;
  }
  draw() {
    const a = T0.value - this.t0;
    this.age.value = a;
    return (this.me.visible = a >= 0 && a < LONG);
  }
  free(scene) {
    scene.remove(this.me);
    this.me.geometry.dispose();
    this.me.material.dispose();
  }
}

// where a missile of B.missile is after t seconds: [x, y, z] into out, and the way it looks into way
export const missileAt = (ax, ay, az, bx, by, bz, arc, T, t, out, way) => {
  const u = t / T;
  out[0] = ax + (bx - ax) * u;
  out[1] = ay + (by - ay) * u + arc * 4 * u * (1 - u);
  out[2] = az + (bz - az) * u;
  if (way) {
    way[0] = bx - ax;
    way[1] = by - ay + arc * 4 * (1 - 2 * u);
    way[2] = bz - az;
  }
  return out;
};

const NL = 40,
  NE = 96,
  NB = 64;
export class Blasts {
  constructor(scene, { height = () => 0, room = 1 } = {}) {
    this.scene = scene;
    this.h = height;
    this.room = room;
    this.smoke = new Pool(scene, 2600, 760, true, 11);
    this.light = new Pool(scene, 2200, 520, false, 12);
    this.clods = new Clods(scene);
    this.marks = new Marks(scene, 160);
    this.clouds = [new Cloud(scene), new Cloud(scene)];
    this.lampAt = Array.from({ length: NL }, () => ({ x: 0, y: 0, z: 0, k: 0 }));
    this.lampK = new Float32Array(NL * 3); // strength, start, end
    this.ev = new Float32Array(NE * 7); // things that happen at their time: time, x, y, z, size, jolt, flash
    this.fires = Array.from({ length: NB }, () => ({ s: 0, ns: 0, l: 0, nl: 0, lamp: 0, end: 0 }));
    this.clear();
  }
  clear() {
    T0.value = 0;
    this.until = 0;
    this.smoke.clear();
    this.light.clear();
    this.clods.clear();
    this.marks.clear();
    for (const c of this.clouds) {
      c.t0 = -99;
      c.me.visible = false;
    }
    this.lampK.fill(0);
    this.ev.fill(0);
    for (const f of this.fires) f.end = 0;
    this.li = this.ei = this.fi = this.ci = 0;
    this.flash = this.jolt = 0;
  }
  free() {
    for (const p of [this.smoke, this.light, this.clods, ...this.clouds]) p.free(this.scene);
    this.scene.remove(this.marks.me);
    this.marks.g.dispose();
    this.marks.me.material.dispose();
  }
  n(k) {
    return Math.max(1, Math.round(k * this.room));
  }
  last(t) {
    const e = T0.value + t;
    if (e > this.until) this.until = e;
  }
  lamp(x, y, z, k, t, life) {
    if (k > 1.4 && !flash_ok(true)) k *= 0.35; // many blasts at once glow, but only three a second light everything up
    const i = this.li;
    this.li = (i + 1) % NL;
    const l = this.lampAt[i];
    l.x = x;
    l.y = y;
    l.z = z;
    this.lampK[i * 3] = k;
    this.lampK[i * 3 + 1] = T0.value + t;
    this.lampK[i * 3 + 2] = T0.value + t + life;
    return i;
  }
  // marks on the ground, shaking and flashes wait for their moment
  later(t, x, y, z, size, jolt, flash) {
    const o = this.ei * 7,
      e = this.ev;
    this.ei = (this.ei + 1) % NE;
    e[o] = T0.value + t + 1e-4;
    e[o + 1] = x;
    e[o + 2] = y;
    e[o + 3] = z;
    e[o + 4] = size;
    e[o + 5] = jolt;
    e[o + 6] = flash;
    this.last(t + 0.1);
  }
  muzzle(x, y, z, dx, dy, dz, s = 1) {
    const L = Math.hypot(dx, dy, dz) || 1,
      S = this.smoke,
      G = this.light;
    dx /= L;
    dy /= L;
    dz /= L;
    const q = Math.hypot(dx, dz) || 1,
      sx = dz / q,
      sz = -dx / q;
    G.put(TONGUE, x, y, z, 0, dx * 1.9 * s, dy * 1.9 * s, dz * 1.9 * s, 0.12, 0.36 * s, 0.52 * s, 1, 1, 1, 1);
    if (s > 0.7)
      for (let k = -1; k < 2; k += 2)
        G.put(TONGUE, x, y, z, 0, (sx * k * 0.8 + dx * 0.25) * s, 0.1 * s, (sz * k * 0.8 + dz * 0.25) * s, 0.09, 0.18 * s, 0.26 * s, 1, 1, 1, 0.9);
    G.put(GLOW, x + dx * 0.4 * s, y + dy * 0.4 * s, z + dz * 0.4 * s, 0, 0, 0, 0, 0.16, 1.7 * s, 2.3 * s, 2.2, 1.1, 0.4, 1);
    for (let i = this.n(5 * s + 1); i > 0; i--)
      G.put(
        SPARK,
        x,
        y,
        z,
        0,
        (dx + rr(-0.25, 0.25)) * 11 * s,
        (dy + rr(-0.2, 0.3)) * 11 * s,
        (dz + rr(-0.25, 0.25)) * 11 * s,
        rr(0.12, 0.3),
        0.018,
        0.006,
        3.4,
        1.7,
        0.6,
        1,
        -5,
        2,
        0.035,
      );
    for (let i = this.n(5 * s + 1); i > 0; i--) {
      const v = rr(1, 5.5) * s;
      S.put(
        PUFF,
        x + dx * 0.3 * s,
        y + dy * 0.3 * s,
        z + dz * 0.3 * s,
        0.02,
        dx * v + rr(-0.4, 0.4) * s,
        dy * v + rr(0, 0.5) * s,
        dz * v + rr(-0.4, 0.4) * s,
        rr(0.8, 1.9) * Math.sqrt(s),
        0.16 * s,
        rr(0.5, 0.9) * s,
        0.62,
        0.6,
        0.57,
        0.5,
        0.25,
        3,
      );
    }
    if (s > 0.9 && y - this.h(x, z) < 1.8)
      for (let i = this.n(6); i > 0; i--) {
        const a = rnd() * TAU;
        S.put(
          PUFF,
          x + Math.sin(a) * 0.3,
          this.h(x, z) + 0.12,
          z + Math.cos(a) * 0.3,
          0.03,
          Math.sin(a) * 2.2 * s,
          0.3,
          Math.cos(a) * 2.2 * s,
          rr(0.9, 1.6),
          0.2,
          rr(0.7, 1.1) * s,
          0.5,
          0.41,
          0.3,
          0.42,
          0.1,
          2.6,
        );
      }
    this.lamp(x + dx * 0.4, y + 0.1, z + dz * 0.4, Math.min(2.5, 1.6 * s), 0, 0.13);
    if (s > 0.9) this.jolt = Math.min(1, this.jolt + 0.05 * s);
    this.last(2.8);
  }
  tracer(ax, ay, az, bx, by, bz, s = 1, speed = 55) {
    const L = Math.hypot(bx - ax, by - ay, bz - az) || 0.01,
      t = L / speed,
      k = speed / L;
    this.light.put(
      SPARK,
      ax,
      ay,
      az,
      0,
      (bx - ax) * k,
      (by - ay) * k,
      (bz - az) * k,
      t,
      0.035 * s,
      0.035 * s,
      4.2,
      2.2,
      0.7,
      1.4,
      0,
      0,
      Math.min(0.045, t * 0.5),
    );
    this.light.put(GLOW, ax, ay, az, 0, (bx - ax) * k, (by - ay) * k, (bz - az) * k, t * 1.4, 0.34 * s, 0.34 * s, 1.6, 0.7, 0.2, 0.7);
    this.last(t * 1.4);
    return t;
  }
  shell(x, y, z, s = 1, wait = 0) {
    const S = this.smoke,
      G = this.light,
      g = this.h(x, z),
      q = Math.sqrt(s),
      low = y - g < 0.8 * s;
    G.put(GLOW, x, y + 0.5 * s, z, wait, 0, 0, 0, 0.3 * q, 4.2 * s, 5.4 * s, 2.6, 1.2, 0.4, 1);
    // dark earth thrown up in a cone, behind the fire
    if (low)
      for (let i = this.n(5 + 6 * s); i > 0; i--) {
        const a = rnd() * TAU,
          v = rr(0.15, 1.1) * q,
          up = rr(3.6, 7.6) * q;
        S.put(
          PUFF,
          x + Math.sin(a) * 0.2 * s,
          y + 0.15,
          z + Math.cos(a) * 0.2 * s,
          wait + 0.01,
          Math.sin(a) * v * 2,
          up,
          Math.cos(a) * v * 2,
          rr(1.0, 1.9) * q,
          0.22 * s,
          rr(0.7, 1.15) * s,
          0.17,
          0.125,
          0.082,
          0.95,
          -5.5,
          1.5,
        );
      }
    for (let i = this.n(5 + 5 * s); i > 0; i--) {
      const a = rnd() * TAU,
        v = rr(0.4, 3) * q;
      S.put(
        FIREBALL,
        x + Math.sin(a) * 0.2 * s,
        y + rr(0.15, 0.5) * s,
        z + Math.cos(a) * 0.2 * s,
        wait + rnd() * 0.05,
        Math.sin(a) * v,
        rr(0.6, 3.4) * q,
        Math.cos(a) * v,
        rr(0.75, 1.35) * q,
        0.3 * s,
        rr(0.75, 1.25) * s,
        1.15,
        0.075,
        0,
        1,
        0.9,
        2.6,
      );
    }
    // smoke that stays and drifts
    for (let i = this.n(3 + 4 * s); i > 0; i--)
      S.put(
        PUFF,
        x + rr(-0.5, 0.5) * s,
        y + rr(0.3, 1.1) * s,
        z + rr(-0.5, 0.5) * s,
        wait + rr(0.2, 0.5),
        rr(0.1, 0.5),
        rr(0.6, 1.3) * q,
        rr(-0.2, 0.2),
        rr(2.2, 4.2) * q,
        0.5 * s,
        rr(1.1, 1.9) * s,
        0.13,
        0.115,
        0.105,
        0.62,
        0.08,
        0.5,
      );
    if (low)
      for (let i = this.n(6 + 6 * s); i > 0; i--) {
        const a = rnd() * TAU,
          v = rr(2.6, 5) * s;
        S.put(
          PUFF,
          x,
          g + 0.18 * s,
          z,
          wait + 0.02,
          Math.sin(a) * v,
          0.25,
          Math.cos(a) * v,
          rr(1.1, 2.2) * q,
          0.3 * s,
          rr(0.8, 1.3) * s,
          0.47,
          0.385,
          0.285,
          0.5,
          0.12,
          2.8,
        );
      }
    for (let i = this.n(8 + 7 * s); i > 0; i--) {
      const a = rnd() * TAU,
        v = rr(3, 10) * q;
      G.put(
        SPARK,
        x,
        y + 0.3,
        z,
        wait,
        Math.sin(a) * v,
        rr(2, 10) * q,
        Math.cos(a) * v,
        rr(0.3, 0.95) * q,
        0.03 * q,
        0.01,
        3.8,
        1.5,
        0.35,
        1,
        -9,
        0.9,
        0.05,
      );
    }
    for (let i = this.n(5 + 6 * s); i > 0; i--) {
      const a = rnd() * TAU,
        v = rr(0.8, 3.8) * q,
        m = rnd() < 0.3;
      this.clods.put(
        x,
        y + 0.2,
        z,
        wait,
        Math.sin(a) * v,
        rr(2.5, 7.5) * q,
        Math.cos(a) * v,
        rr(5, 9),
        rr(0.08, 0.26) * q,
        g + 0.03,
        m ? 0.2 : 0.16,
        m ? 0.17 : 0.115,
        m ? 0.15 : 0.07,
        rr(0.8, 1.7),
      );
    }
    if (s >= 1.5) G.put(RING, x, g + 0.05, z, wait, 0, 0, 0, 0.38 * q, 0.6 * s, 3.4 * s, 0.75, 0.72, 0.66, 0.26);
    this.lamp(x, y + 0.7 * s, z, Math.min(3, 1.5 + s), wait, 0.45 * q);
    this.later(wait, x, g, z, low ? 1.05 * s + 0.25 : 0, Math.min(0.8, 0.2 * s), 0);
    this.last(wait + 9.5);
  }
  burn(x, y, z, s = 1, seconds = 20) {
    const S = this.smoke,
      G = this.light,
      j = this.fi,
      f = this.fires[j];
    this.fi = (j + 1) % NB;
    this.quench(j);
    f.s = S.j;
    f.l = G.j;
    f.ns = this.n(13);
    f.nl = this.n(12) + 2;
    for (let i = 0; i < f.ns; i++) {
      const L = 4.2 * Math.sqrt(s);
      S.put(
        PUFF,
        x + rr(-0.22, 0.22) * s,
        y + 0.5 * s,
        z + rr(-0.22, 0.22) * s,
        (i / f.ns) * L,
        rr(0.35, 0.65),
        rr(1.15, 1.5) * Math.sqrt(s),
        rr(-0.12, 0.12),
        L,
        0.28 * s,
        1.35 * s,
        0.05,
        0.045,
        0.043,
        0.8,
        0.02,
        0.12,
        0,
        seconds,
      );
    }
    for (let i = 0; i < f.nl - 6; i++) {
      const a = i * 2.4,
        q = Math.sqrt((i + 0.4) / f.nl) * 0.62 * s;
      G.put(
        FLAME,
        x + Math.sin(a) * q,
        y - 0.12 * s,
        z + Math.cos(a) * q,
        -rnd() * 1.4,
        0,
        0.25,
        0,
        rr(0.7, 1.25),
        rr(0.55, 0.95) * s,
        rr(0.4, 0.7) * s,
        1,
        1,
        1,
        1,
        0,
        0,
        0,
        seconds,
      );
    }
    for (let i = 0; i < 5; i++)
      G.put(
        SPARK,
        x + rr(-0.3, 0.3) * s,
        y + 0.3,
        z + rr(-0.3, 0.3) * s,
        -rnd() * 2,
        rr(-0.2, 0.7),
        rr(1.2, 2.4),
        rr(-0.4, 0.4),
        rr(1.1, 1.9),
        0.02,
        0.008,
        3.4,
        1.2,
        0.25,
        1,
        0.3,
        0.2,
        0.03,
        seconds,
      );
    G.put(LAMP, x, y + 0.5 * s, z, 0, 0, 0, 0, seconds, 2.6 * s, 2.6 * s, 1.1, 0.42, 0.1, 0.6, 0, 0, 0, seconds * 0.99);
    f.lamp = this.lamp(x, y + 0.6 * s, z, Math.min(2, 0.8 + 0.6 * s), 0, seconds);
    f.end = T0.value + seconds;
    this.later(0, x, this.h(x, z), z, 1.2 * s, 0, 0);
    this.last(seconds + 5.5);
    return j;
  }
  // a fire goes out: what is in the air fades, nothing new comes
  quench(j) {
    const f = this.fires[j],
      now = T0.value;
    if (!f || f.end <= now) return;
    for (const [p, a, n] of [
      [this.smoke, f.s, f.ns],
      [this.light, f.l, f.nl],
    ]) {
      for (let i = 0; i < n; i++) {
        const o = (a + i) % p.keep;
        p.a[o * 20 + 19] = Math.max(1e-3, now);
        if (p.a[o * 20 + 10] === LAMP) p.a[o * 20 + 15] = 0;
        p.lo = Math.min(p.lo, o);
        p.hi = Math.max(p.hi, o + 1);
      }
    }
    this.lampK[f.lamp * 3 + 2] = now;
    f.end = now;
  }
  carpet(x0, z0, x1, z1, bombs = 10, s = 1.6, over = 1.6) {
    const L = Math.hypot(x1 - x0, z1 - z0) || 1,
      px = (z1 - z0) / L,
      pz = -(x1 - x0) / L;
    for (let i = 0; i < bombs; i++) {
      const u = bombs > 1 ? i / (bombs - 1) : 0,
        o = ((i % 2) - 0.5) * 1.6 * s + rr(-0.4, 0.4),
        x = x0 + (x1 - x0) * u + px * o,
        z = z0 + (z1 - z0) * u + pz * o,
        y = this.h(x, z),
        t = 0.45 + u * over;
      // the bomb on its way down
      this.light.put(
        SPARK,
        x - ((x1 - x0) / L) * 3,
        y + 14,
        z - ((z1 - z0) / L) * 3,
        t - 0.45,
        ((x1 - x0) / L) * 6.66,
        -31,
        ((z1 - z0) / L) * 6.66,
        0.45,
        0.05,
        0.05,
        0.5,
        0.48,
        0.42,
        0.8,
        0,
        0,
        0.03,
      );
      this.shell(x, y, z, s * rr(0.85, 1.15), t);
    }
  }
  missile(ax, ay, az, bx, by, bz, arc = 6, T = 2, s = 1, boom = 0) {
    const L = Math.hypot(bx - ax, by - ay, bz - az) + arc * 1.2,
      n = Math.min(220, this.n(L * 2.8)),
      vx = (bx - ax) / T,
      vy = (by - ay + 4 * arc) / T,
      vz = (bz - az) / T,
      g = (-8 * arc) / (T * T),
      S = this.smoke,
      G = this.light;
    for (let i = 0; i < n; i++) {
      const u = (i + rnd() * 0.5) / n,
        x = ax + (bx - ax) * u,
        y = ay + (by - ay) * u + arc * 4 * u * (1 - u),
        z = az + (bz - az) * u;
      S.put(
        PUFF,
        x,
        y,
        z,
        u * T,
        rr(-0.1, 0.25),
        rr(-0.05, 0.2),
        rr(-0.12, 0.12),
        rr(2.4, 3.8),
        0.24 * s,
        rr(0.6, 0.95) * s,
        0.8,
        0.79,
        0.77,
        0.66,
        0,
        0.3,
      );
      if (i % 2) S.put(FIREBALL, x, y, z, u * T, -vx * 0.05, 0, -vz * 0.05, 0.3, 0.13 * s, 0.26 * s, 1.5, 0.5, 0, 0.9);
    }
    G.put(LAMP, ax, ay, az, 0, vx, vy, vz, T, 1.5 * s, 1.5 * s, 2.2, 1.1, 0.4, 1, g);
    G.put(SPARK, ax, ay, az, 0, vx, vy, vz, T, 0.1 * s, 0.1 * s, 4, 2.4, 1.1, 1.5, g, 0, Math.min(0.09, 1.4 / (Math.hypot(vx, vy, vz) || 1)));
    // the smoke of the start
    for (let i = this.n(8); i > 0; i--) {
      const a = rnd() * TAU;
      S.put(
        PUFF,
        ax,
        ay,
        az,
        0,
        Math.sin(a) * 1.6 * s - vx * 0.12,
        rr(0, 0.5),
        Math.cos(a) * 1.6 * s - vz * 0.12,
        rr(1.4, 2.6),
        0.25 * s,
        rr(0.8, 1.3) * s,
        0.72,
        0.7,
        0.66,
        0.6,
        0.1,
        2.2,
      );
    }
    this.lamp(ax, ay + 0.3, az, 1.8, 0, 0.35);
    if (boom) this.shell(bx, by, bz, boom, T);
    this.last(T + 3.8);
    return T;
  }
  trail(x, y, z, s = 1) {
    this.smoke.put(
      PUFF,
      x,
      y,
      z,
      0,
      rr(-0.1, 0.25),
      rr(-0.05, 0.2),
      rr(-0.12, 0.12),
      rr(2.4, 3.8),
      0.24 * s,
      rr(0.6, 0.95) * s,
      0.8,
      0.79,
      0.77,
      0.66,
      0,
      0.3,
    );
    this.smoke.put(FIREBALL, x, y, z, 0, 0, 0, 0, 0.3, 0.13 * s, 0.26 * s, 1.5, 0.5, 0, 0.9);
    this.last(3.8);
  }
  jet(x, y, z, dx, dy, dz, s = 1, seconds = 3) {
    const l = Math.hypot(dx, dy, dz) || 1,
      S = this.smoke,
      G = this.light;
    dx /= l;
    dy /= l;
    dz /= l;
    for (let i = 0; i < 3; i++)
      G.put(TONGUE, x, y, z, -i * 0.11, dx * 3 * s, dy * 3 * s, dz * 3 * s, 0.33, 0.42 * s, 0.5 * s, 1, 1, 1, 0.9, 0, 0, 0, seconds);
    G.put(LAMP, x + dx * s, y + dy * s, z + dz * s, 0, 0, 0, 0, seconds, 3 * s, 3 * s, 1.8, 0.8, 0.25, 0.8, 0, 0, 0, seconds * 0.99);
    const n = this.n(26),
      g = this.h(x, z);
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU,
        down = dy < -0.5, // it hits the ground and spreads
        q = down ? rr(2.5, 5) * s : 1.2;
      S.put(
        PUFF,
        down ? x : x + dx * 2.6 * s,
        down ? g + 0.35 * s : y + dy * 2.6 * s,
        down ? z : z + dz * 2.6 * s,
        (i / n) * 2.6,
        Math.sin(a) * q + (down ? 0 : dx * 4 * s),
        rr(0.2, 0.8),
        Math.cos(a) * q + (down ? 0 : dz * 4 * s),
        2.6,
        0.5 * s,
        rr(1.5, 2.4) * s,
        0.78,
        0.76,
        0.72,
        0.7,
        0.35,
        1.5,
        0,
        seconds,
      );
    }
    this.lamp(x + dx * s, y + dy * s, z + dz * s, 2.6, 0, seconds);
    this.last(seconds + 3);
  }
  laser(ax, ay, az, bx, by, bz, seconds = 0.5, c = [0.3, 0.8, 1.6], w = 1) {
    const S = this.smoke,
      G = this.light,
      [r, g, b] = c;
    G.put(BEAM, ax, ay, az, 0, bx - ax, by - ay, bz - az, seconds, 0.2 * w, 0.2 * w, r, g, b, 1.5);
    G.put(LAMP, ax, ay, az, 0, 0, 0, 0, seconds, 0.9 * w, 0.9 * w, r * 1.6, g * 1.6, b * 1.6, 1);
    G.put(LAMP, bx, by, bz, 0, 0, 0, 0, seconds, 1.5 * w, 1.5 * w, r + 0.7, g + 0.5, b + 0.2, 1.2);
    for (let i = this.n(14 * Math.min(2, 0.5 + seconds)); i > 0; i--) {
      const a = rnd() * TAU,
        v = rr(1.5, 5);
      G.put(SPARK, bx, by, bz, rnd() * seconds, Math.sin(a) * v, rr(1, 5), Math.cos(a) * v, rr(0.25, 0.6), 0.022, 0.008, 3.4, 2, 1, 1, -9, 0.8, 0.04);
    }
    for (let i = this.n(7); i > 0; i--)
      S.put(
        PUFF,
        bx,
        by + 0.1,
        bz,
        (i / 7) * seconds,
        rr(0.1, 0.5),
        rr(0.7, 1.4),
        rr(-0.2, 0.2),
        rr(1.1, 2),
        0.14,
        rr(0.5, 0.9),
        0.2,
        0.19,
        0.18,
        0.5,
        0.1,
        0.6,
      );
    this.lamp(bx, by + 0.3, bz, 1.8, 0, seconds);
    this.later(0, bx, this.h(bx, bz), bz, by - this.h(bx, bz) < 0.7 ? 0.5 * w : 0, 0, 0);
    this.last(seconds + 2.2);
  }
  orbital(x, y, z, s = 2, seconds = 2.5) {
    const S = this.smoke,
      G = this.light,
      up = 70,
      t = 0.5; // the thin light first, so that a player sees it come
    G.put(BEAM, x, y, z, 0, 0, up, 0, t + 0.15, 0.1 * s, 0.05 * s, 0.35, 0.75, 1.5, 0.8);
    G.put(BEAM, x, y - 0.3, z, t, 0, up, 0, seconds, 0.6 * s, 1.0 * s, 0.32, 0.72, 1.5, 1.2, 0, 0, 1);
    G.put(BEAM, x, y - 0.3, z, t, 0, up, 0, seconds, 1.5 * s, 2.2 * s, 0.1, 0.26, 0.7, 0.5, 0, 0, 1);
    G.put(LAMP, x, y + 0.4 * s, z, t, 0, 0, 0, seconds, 3.6 * s, 3.6 * s, 1.1, 1.9, 2.8, 1);
    for (let i = 0; i < 4; i++) G.put(RING, x, y, z, t + (i * seconds) / 5, 0, 0, 0, 0.8, 0.6 * s, 4.6 * s, 0.5, 1.1, 2, 0.75, 0, 0, 1);
    for (let i = this.n(46); i > 0; i--) {
      const a = rnd() * TAU,
        v = rr(2, 5.5) * s;
      S.put(
        PUFF,
        x + Math.sin(a) * s * 0.7,
        y + 0.25,
        z + Math.cos(a) * s * 0.7,
        t + rnd() * seconds,
        Math.sin(a) * v,
        rr(0.2, 1.4),
        Math.cos(a) * v,
        rr(1.6, 3.2),
        0.4 * s,
        rr(0.8, 1.4) * s,
        0.5,
        0.44,
        0.38,
        0.55,
        0.3,
        2.2,
      );
    }
    for (let i = this.n(60); i > 0; i--) {
      const a = rnd() * TAU,
        q = Math.sqrt(rnd()) * s;
      G.put(
        SPARK,
        x + Math.sin(a) * q,
        y + 0.1,
        z + Math.cos(a) * q,
        t + rnd() * seconds,
        Math.sin(a) * rr(1, 6),
        rr(3, 12),
        Math.cos(a) * rr(1, 6),
        rr(0.4, 1.1),
        0.035,
        0.01,
        1.8,
        2.6,
        3.6,
        1,
        -3,
        0.7,
        0.05,
      );
    }
    for (let i = this.n(16 + 6 * s); i > 0; i--) {
      const a = rnd() * TAU,
        v = rr(1.5, 5) * Math.sqrt(s);
      this.clods.put(
        x,
        y + 0.2,
        z,
        t + rnd() * 0.3,
        Math.sin(a) * v,
        rr(3, 9),
        Math.cos(a) * v,
        rr(6, 10),
        rr(0.12, 0.32),
        y + 0.03,
        0.13,
        0.1,
        0.08,
        rr(0.8, 1.6),
      );
    }
    this.lamp(x, y + 1, z, 3, t, seconds);
    this.later(t, x, y, z, 1.9 * s, 0.55, 0.35);
    // what is left burns
    for (let i = this.n(9); i > 0; i--) {
      const a = rnd() * TAU,
        q = rr(0.5, 1.3) * s;
      G.put(
        FLAME,
        x + Math.sin(a) * q,
        y - 0.05,
        z + Math.cos(a) * q,
        t + seconds * 0.8 + rnd() * 0.4,
        0,
        0,
        0,
        rr(2, 4),
        rr(0.5, 0.9),
        0.2,
        1,
        1,
        1,
        1,
      );
      S.put(
        PUFF,
        x + Math.sin(a) * q,
        y + 0.5,
        z + Math.cos(a) * q,
        t + seconds * 0.8 + rnd(),
        rr(0.3, 0.6),
        rr(0.9, 1.5),
        rr(-0.1, 0.1),
        rr(2.5, 4),
        0.3,
        rr(1, 1.7),
        0.09,
        0.08,
        0.075,
        0.6,
        0.05,
        0.2,
      );
    }
    this.last(t + seconds + 7);
    return t;
  }
  rod(x, y, z, s = 1.5) {
    const G = this.light,
      t = 0.42,
      H = 60;
    G.put(SPARK, x - 8, y + H, z - 5, 0, 8 / t, -H / t, 5 / t, t, 0.16 * s, 0.2 * s, 5, 3, 1.5, 1.4, 0, 0, 0.1);
    G.put(BEAM, x, y, z, t - 0.05, -8, H, -5, 0.9, 0.12 * s, 0.4 * s, 1.1, 0.8, 0.55, 0.5);
    this.shell(x, y, z, 1.7 * s, t);
    const n = this.n(34);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      this.smoke.put(
        PUFF,
        x,
        y + 0.25,
        z,
        t,
        Math.sin(a) * 9 * s,
        0.4,
        Math.cos(a) * 9 * s,
        rr(2, 3.4),
        0.6 * s,
        rr(1.2, 1.8) * s,
        0.5,
        0.42,
        0.32,
        0.6,
        0.2,
        1.9,
      );
    }
    G.put(RING, x, y, z, t, 0, 0, 0, 0.7, 1, 8 * s, 0.9, 0.86, 0.78, 0.8);
    this.later(t, x, y, z, 0, 0.45, 0.25);
    return t;
  }
  nuke(x, y, z, s = 1) {
    const S = this.smoke,
      G = this.light;
    this.clouds[this.ci].start(x, y, z, s);
    this.ci = (this.ci + 1) % this.clouds.length;
    G.put(GLOW, x, y + 4 * s, z, 0, 0, 0, 0, 1.9, 46 * s, 34 * s, 5, 4.1, 3, 1);
    G.put(GLOW, x, y + 6 * s, z, 0, 0, 4 * s, 0, 8, 26 * s, 40 * s, 1.1, 0.42, 0.12, 0.8);
    G.put(RING, x, y, z, 0.05, 0, 0, 0, 2.6, 2 * s, 52 * s, 0.95, 0.92, 0.85, 0.7);
    // the wall of dust that runs out over the land, and slower dust round the foot
    const n = this.n(90);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rr(-0.03, 0.03),
        v = rr(9, 13) * s;
      S.put(
        PUFF,
        x + Math.sin(a) * 3 * s,
        this.h(x, z) + 0.7 * s,
        z + Math.cos(a) * 3 * s,
        0.25 + rnd() * 0.2,
        Math.sin(a) * v,
        rr(0.1, 0.5) * s,
        Math.cos(a) * v,
        rr(6, 10),
        1.5 * s,
        rr(3, 4.6) * s,
        0.5,
        0.42,
        0.325,
        0.7,
        0.03,
        0.62,
      );
    }
    for (let i = this.n(120); i > 0; i--) {
      const a = rnd() * TAU,
        r = rr(3, 10) * s;
      S.put(
        PUFF,
        x + Math.sin(a) * r,
        y + rr(0.4, 1.4) * s,
        z + Math.cos(a) * r,
        rr(1.2, 12),
        Math.sin(a) * rr(0.2, 0.9) * s,
        rr(0.1, 0.35) * s,
        Math.cos(a) * rr(0.2, 0.9) * s,
        rr(9, 15),
        1.4 * s,
        rr(2.8, 4.4) * s,
        0.4,
        0.33,
        0.265,
        0.7,
        0,
        0.15,
      );
    }
    // a white ring of mist round the stem
    for (let i = this.n(40); i > 0; i--) {
      const a = rnd() * TAU,
        v = rr(2.2, 2.7) * s;
      S.put(
        PUFF,
        x + Math.sin(a) * 4 * s,
        y + 15 * s,
        z + Math.cos(a) * 4 * s,
        2.6 + rnd() * 0.5,
        Math.sin(a) * v,
        0.75 * s,
        Math.cos(a) * v,
        rr(5, 7),
        0.6 * s,
        1.5 * s,
        0.95,
        0.96,
        1,
        0.38,
        0,
        0.12,
      );
    }
    for (let i = this.n(70); i > 0; i--) {
      const a = rnd() * TAU,
        v = rr(6, 26) * s;
      G.put(
        SPARK,
        x,
        y + 1,
        z,
        rnd() * 0.3,
        Math.sin(a) * v,
        rr(8, 26) * s,
        Math.cos(a) * v,
        rr(1, 2.6),
        0.09 * s,
        0.03,
        3.8,
        1.5,
        0.35,
        1,
        -9,
        0.4,
        0.05,
      );
    }
    // at the end the skin thins out behind loose smoke that drifts away
    for (let i = this.n(120); i > 0; i--) {
      const a = rnd() * TAU,
        stem = i % 4 === 0,
        r = (stem ? 2.6 : Math.sqrt(rnd()) * 13) * s,
        h = stem ? rr(2, 20) : 28 + rr(-4, 6) * (1 - (r / (15 * s)) ** 2);
      S.put(
        PUFF,
        x + Math.sin(a) * r,
        y + h * s,
        z + Math.cos(a) * r,
        LONG - rr(5.5, 9),
        rr(0.3, 0.9) * s,
        rr(0, 0.25) * s,
        rr(-0.2, 0.2) * s,
        rr(8, 11),
        3 * s,
        rr(4.5, 6.5) * s,
        0.36,
        0.33,
        0.31,
        0.62,
      );
    }
    this.lamp(x, y + 4 * s, z, 3, 0, 7);
    for (let i = 0; i < 4; i++) this.lamp(x + Math.sin(i * 1.57) * 6 * s, y + 3, z + Math.cos(i * 1.57) * 6 * s, 3, 0, 5);
    this.later(0, x, y, z, 11 * s, 0.6, 1);
    this.later(0.9, x, y, z, 0, 0.7, 0); // the blow comes after the light
    this.last(LONG + 5.2);
  }
  draw(dt) {
    dt = Math.min(dt, 0.1);
    this.flash = Math.max(0, this.flash - dt * 0.9 * (0.35 + this.flash));
    this.jolt = Math.max(0, this.jolt - dt * 1.1);
    const on = this.until > T0.value;
    if (on) {
      T0.value += dt;
      const t = T0.value,
        e = this.ev,
        k = this.lampK;
      for (let o = 0; o < e.length; o += 7)
        if (e[o] > 0 && e[o] <= t) {
          e[o] = 0;
          if (e[o + 4] > 0) this.marks.put(e[o + 1], e[o + 2], e[o + 3], e[o + 4], 0, 0.95);
          this.jolt = Math.min(1, this.jolt + e[o + 5]);
          this.flash = Math.max(this.flash, e[o + 6]);
        }
      for (let i = 0; i < NL; i++) {
        const a = k[i * 3 + 1],
          b = k[i * 3 + 2];
        if (t < a || t >= b || b <= 0) continue;
        const l = this.lampAt[i];
        l.k = k[i * 3] * Math.min(1, ((b - t) / (b - a)) * 2.2) * (0.92 + 0.08 * Math.sin(t * 23 + i * 5));
        lamps.moving.push(l);
      }
    } else if (T0.value) {
      // at rest: the clock goes back to nothing, so that its numbers stay small and exact
      T0.value = this.until = 0;
      this.smoke.clear();
      this.light.clear();
      this.clods.clear();
      this.ev.fill(0);
      this.lampK.fill(0);
      for (const c of this.clouds) c.t0 = -99;
      for (const f of this.fires) f.end = 0;
    }
    this.smoke.flush(on);
    this.light.flush(on);
    this.clods.flush(on);
    for (const c of this.clouds) c.draw();
  }
  // for tests: how many are alive now, and the triangles drawn
  count() {
    let smoke = 0,
      light = 0,
      clods = 0;
    const t = T0.value,
      n = (a, w, stop) => {
        let c = 0;
        for (let o = 0; o < a.length; o += w)
          if (a[o + 7] > 0 && t >= a[o + 3] && (stop && a[o + 19] > 0 ? t < a[o + 19] + a[o + 7] : t < a[o + 3] + a[o + 7])) c++;
        return c;
      };
    smoke = n(this.smoke.a, 20, 1);
    light = n(this.light.a, 20, 1);
    clods = n(this.clods.a, 16, 0);
    const clouds = this.clouds.filter((c) => c.me.visible).length;
    return {
      now: +t.toFixed(2),
      smoke,
      light,
      clods,
      clouds,
      particles: smoke + light + clods,
      triangles: (smoke + light) * 2 + clods * 20 + clouds * ROWS * ROUND * 2,
      flash: +this.flash.toFixed(2),
      jolt: +this.jolt.toFixed(2),
    };
  }
}
