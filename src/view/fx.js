// Everything that flies, burns, splashes, breaks or shakes in a battle, and the materials the soldiers and engines share.
// class Fx: new Fx(scene) · start(battle) · event(e) for each battle event · draw(battle, mix, dt) every frame
//   fires and burning shots go into lamps.moving by themselves · shake(cam): moves the camera a little, call after placing it
//   bar(x,y,z,part): a small health bar for this frame only (hurt pieces under the pointer, siege engines)
// No clock and no Math.random here: time comes from dt, chance from a private seeded generator.
import * as THREE from 'three';
import { U, DECL, SKY, LIGHT, lamps, SMOKE, SMOKEV } from './gl.js';
import { part, bx, rod, free, M, C } from './models.js';
import { cue, hold, calm } from './fight.js';
import { litArrow } from './ruin.js';
import { draw_sign } from '../ui/icons.js';
import { Flights } from './flights.js';

let sd = 91;
export const rnd = () => {
  sd = (sd * 16807) % 2147483647;
  return sd / 2147483647;
};
const rr = (a, b) => a + (b - a) * rnd(),
  clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

// ---- signs: 0-7 yours in the order of the look table, 8-10 theirs. White shapes, tinted in the shader
export const SIGNS = [
  'heron',
  'sun',
  'tower',
  'boar',
  'reed',
  'star',
  'fish',
  'key',
  'paw',
  'axes',
  'wheatcrown',
  'gull',
  'star8',
  'horse',
  'flame',
  'wheat',
];
// Who wears what: the same colours and signs as the castles (LORD_LOOK in sim/castles.js), read from the land when it has places. style = the lord's extra kit in soldiers.js
export const OWNERS = {
  fen: { c1: 'teal', c2: 'white', sign: 'reed', style: 'fen' },
  crag: { c1: 'violet', c2: 'white', sign: 'tower', style: 'crag' },
  vale: { c1: 'forest', c2: 'gold', sign: 'sun', style: 'vale' },
  ember: { c1: 'crimson', c2: 'black', sign: 'boar', style: 'ember' },
  mere: { c1: 'sky', c2: 'navy', sign: 'fish', style: 'crag' },
  holt: { c1: 'orange', c2: 'forest', sign: 'star', style: 'fen' },
  tor: { c1: 'black', c2: 'gold', sign: 'key', style: 'ember' },
  x_north: { c1: '#4d8fa3', c2: 'white', sign: 'axes', style: 'ember' },
  x_east: { c1: '#b98b2f', c2: '#5a2a18', sign: 'horse', style: 'vale' },
  x_south: { c1: '#7b4a8c', c2: 'gold', sign: 'paw', style: 'crag' },
  x_claim: { c1: '#8c1f3f', c2: 'gold', sign: 'wheatcrown', style: 'vale' },
  robbers: { c1: '#4a3a2c', c2: '#b9a684', sign: 'axes' },
  rebels: { c1: '#8a2f22', c2: '#e6d9b8', sign: 'flame' },
  '': { c1: '#8d7348', c2: '#e9dcb4', sign: 'wheat' },
};
const _own = new Map();
// Your own colours. A fight runs on a small piece of land of its own that knows only the usual navy and heron, so the stage says here what yours are.
export const MINE = { look: null };
export function ownerLook(id, w) {
  const mine = id == null || id === 'home' || id === 'you' || id === 'player',
    b = OWNERS[id] || OWNERS[''],
    of = (k) => w?.places?.get?.(k)?.look || w?.looks?.get?.(k), // looks: the ground of one fight, which knows no places
    l = mine ? of('home') || MINE.look || w?.look || w || {} : (b.style && of(id)) || b,
    key = (mine ? 'home' : id) + l.c1 + l.c2 + l.sign;
  let o = _own.get(key);
  if (!o)
    _own.set(
      key,
      (o = {
        c1: tint(l.c1 ?? 'navy'),
        c2: tint(l.c2 ?? 'gold'),
        sign: Math.max(0, SIGNS.indexOf(l.sign ?? 'heron')),
        style: mine ? '' : b.style || '',
        mine,
      }),
    );
  return o;
}
const OF_KINGS = ['heron', 'tower', 'paw', 'wheatcrown', 'gull', 'star8', 'horse', 'flame']; // drawn by ui/icons.js, so banner and button agree
let atlas = null;
export const signAtlas = () => signs();
function signs() {
  if (atlas) return atlas;
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.lineCap = g.lineJoin = 'round';
  const P = (d, w) => {
      const p = new Path2D(d);
      if (w) {
        g.lineWidth = w;
        g.stroke(p);
      } else g.fill(p);
    },
    dot = (x, y, r) => {
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    },
    cut = (f) => {
      g.globalCompositeOperation = 'destination-out';
      f();
      g.globalCompositeOperation = 'source-over';
    };
  const D = [
    null,
    () => {
      dot(0, 0, 28);
      for (let i = 0; i < 12; i++) {
        g.save();
        g.rotate((i * Math.PI) / 6);
        P(i % 2 ? 'M-7 -36L0 -62L7 -36Z' : 'M-10 -36L0 -80L10 -36Z');
        g.restore();
      }
    },
    null,
    () => {
      P(
        'M-78 6C-70 -8 -56 -14 -46 -26L-38 -46L-26 -34C0 -54 50 -46 66 -14C76 6 70 22 60 28L64 62L46 62L38 34L-6 36L-10 62L-28 62L-32 32C-46 30 -56 22 -78 18Z',
      );
      P('M-62 20C-66 6 -60 -2 -54 -6', 7);
      cut(() => dot(-42, -10, 5));
    },
    () => {
      P('M0 78C-2 40 2 10 0 -20M-6 78C-20 40 -26 20 -38 -2M6 78C18 40 30 16 44 0', 8);
      for (const [x, y, a] of [
        [0, -46, 0],
        [-46, -24, -0.35],
        [50, -24, 0.35],
      ]) {
        g.save();
        g.translate(x, y);
        g.rotate(a);
        P('M-9 -26C-9 -38 9 -38 9 -26L9 22C9 32 -9 32 -9 22Z');
        g.restore();
      }
    },
    () => {
      let d = '';
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5,
          r = i % 2 ? 32 : 78;
        d += (i ? 'L' : 'M') + Math.sin(a) * r + ' ' + -Math.cos(a) * r;
      }
      P(d + 'Z');
    },
    () => {
      P('M-74 0C-50 -40 16 -42 44 -6L78 -34L70 0L78 34L44 6C16 42 -50 40 -74 0Z');
      cut(() => {
        dot(-46, -8, 6);
        P('M-20 -24C-8 -10 -8 10 -20 24', 6);
      });
    },
    () => {
      g.lineWidth = 15;
      g.beginPath();
      g.arc(0, -44, 26, 0, 7);
      g.stroke();
      P('M-7 -18h14v94h-14ZM7 40h28v13h-28ZM7 62h22v13h-22Z');
    },
    null,
    () => {
      for (const s of [-1, 1]) {
        g.save();
        g.scale(s, 1);
        P('M-44 72L40 -62', 11);
        P('M22 -66C46 -86 74 -66 76 -34C62 -40 50 -38 40 -28Z');
        g.restore();
      }
    },
    null,
    null,
    null,
    null,
    null,
    () => {
      P('M0 80L0 -10', 8);
      for (let i = 0; i < 5; i++)
        for (const k of [-1, 1]) {
          g.save();
          g.translate(k * 15, -6 - i * 15);
          g.rotate(k * 0.6);
          P('M0 -16C10 -4 10 8 0 14C-10 8 -10 -4 0 -16Z');
          g.restore();
        }
      P('M0 -88C10 -76 8 -66 0 -60C-8 -66 -10 -76 0 -88Z');
    },
  ];
  SIGNS.forEach((_, i) => {
    g.save();
    g.translate((i % 4) * 256 + 128, ((i / 4) | 0) * 256 + 128);
    g.scale(1.25, 1.25);
    g.fillStyle = g.strokeStyle = '#fff';
    if (OF_KINGS.includes(SIGNS[i])) draw_sign(g, SIGNS[i], 0, 0, 80);
    else D[i]();
    g.restore();
  });
  atlas = new THREE.CanvasTexture(c);
  atlas.flipY = false;
  atlas.anisotropy = 8;
  atlas.colorSpace = THREE.NoColorSpace;
  return atlas;
}

// ---- the paint for men, engines, flags and stones
const VS = (head) => `${DECL}
in float mt; out vec3 vW,vN,vC,vD; out vec2 vP,vUv; flat out float vM,vS,vE; out vec4 vH;
${head}
void main(){ vec3 p=position,n=normal; vC=color; vD=vec3(0.); vM=floor(mt+.5); vUv=uv; vE=-1.; vH=vec4(0.); vS=0.; bool out0=false; mat4 M=modelMatrix;
#ifdef MAN
  man(p,n,out0);
#endif
#ifdef PROP
  M=M*instanceMatrix; vS=iH.y; vH=vec4(iH.x,iH.z,0.,0.); vC*=iK; vE=iH.w-1.; vD=vec3(.02);
#endif
#ifdef FLAG
  flag(p,n);
#endif
  vec4 w=M*vec4(p,1.); vW=w.xyz; vN=normalize(mat3(M)*n); vP=uv/pTile[int(min(vM,15.))]; gl_Position=out0?vec4(2.,2.,2.,0.):projectionMatrix*viewMatrix*w; }`;
const FS = `${DECL}
uniform sampler2D uMark; uniform float uShape;
in vec3 vW,vN,vC,vD; in vec2 vP,vUv; flat in float vM,vS,vE; in vec4 vH;
#ifdef FLAG
#define CUT vec2 e=vUv; float cx=abs(e.y-.5)*2.; if(uShape<.5){ if(e.x>1.-.10*(1.-cx)) discard; } else if(uShape<1.5){ if(e.x>.66+.34*cx) discard; } else if(uShape>2.5){ if(cx>1.-e.x*.96) discard; }
#else
#define CUT
#endif
#ifdef DEPTH
void main(){ CUT }
#else
out vec4 o; ${SKY} ${LIGHT}
vec3 bendN(vec3 N,vec2 b,vec2 uv,float k){ vec3 q0=dFdx(vW),q1=dFdy(vW); vec2 s0=dFdx(uv),s1=dFdy(uv); vec3 a=cross(q1,N),c=cross(N,q0),T=a*s0.x+c*s1.x,B=a*s0.y+c*s1.y; float d=max(dot(T,T),dot(B,B)); return d>0.?normalize(N+(T*b.x+B*b.y)*inversesqrt(d)*k):N; }
void main(){ CUT vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 a=vC; float gloss=0.,wrap=.18,trans=0.,near=1.-smoothstep(14.,42.,distance(cameraPosition,vW));
  if(vE>-.5){ vec2 u=vUv; float b=min(min(u.x,1.-u.x),min(u.y,1.-u.y)); 
#ifdef FLAG
    vec2 s=vec2(1.-(u.x-.42)*1.7-.5,(.5-u.y)*1.25+.5); s=vec2((u.x-.40)*1.75+.5,(.5-u.y)*1.15+.5); if(uShape>2.5) s=vec2((u.x-.24)*2.6+.5,(.5-u.y)*1.75+.5); trans=.45; a*=.80+.34*vH.x; b=min(u.y,1.-u.y)*.62;
#else
    vec2 s=(u-.5)*1.12+.5;
#endif
    float cell=vE; vec2 g=(vec2(mod(cell,4.),floor(cell/4.+.01))+clamp(s,.01,.99))*.25; float k=texture(uMark,g).a; a=mix(a,vD,max(smoothstep(.35,.65,k),1.-smoothstep(.045,.06,b)));
#ifdef FLAG
    for(int i=0;i<int(vH.y+.5);i++){ vec2 q=(u-vec2(.115,.25+.25*float(i)))*vec2(1.5,1.)*(uShape>2.5?1.25:1.); float d=max(abs(q.x)+abs(q.y)*.55,abs(q.y)); a=mix(a,vec3(.05,.035,.03),1.-smoothstep(.105,.12,d)); a=mix(a,vec3(1.,.74,.26),1.-smoothstep(.07,.082,d)); }
#endif
  }
  if(vM>.5){ int m=int(vM); vec4 p=texture(uPaint,vec3(vP,vM-1.)); a*=mix(1.,p.b*2.,m==9?.35:.75); a*=1.+(p.a*2.-1.)*vec3(.16,.02,-.18); if(near>.02) N=bendN(N,p.rg*2.-1.,vP,near*(m==9?.35:.8)); if(m==9) gloss=.55; else if(m==13) wrap=.35; else if(m==5) gloss=.15; }
#ifdef MAN
  { float br=texture(uNa,vH.zw*vec2(.9,.55)+vS*7.).r*.62+texture(uNa,vH.zw*vec2(2.6,1.1)+vS*3.).g*.38; a*=mix(1.,.50+1.05*br,vM>5.5&&vM<6.5||vM<2.5?1.:.45); a=mix(a,a*vec3(1.12,1.0,.80),smoothstep(.45,.8,br)*.6); }
  a=mix(a,vec3(.085,.060,.036)*(.6+a*.8),smoothstep(.24,.02,vH.y)*.75); // mud on the boots
#endif
#ifdef PROP
  { float n=texture(uNa,vW.xz*.35+vW.y*.41+vS).r*.6+texture(uNa,vW.zy*1.1+vS).g*.4; float ch=clamp(vH.x*1.7-n*.7,0.,1.); a=mix(a,vec3(.018,.015,.014),ch*.93); gloss*=1.-ch; }
#endif
#ifdef MAN
  float tm=vH.x,fr=0.,rm=0.; if(tm>.5){ fr=smoothstep(13.,58.,distance(cameraPosition,vW)); float g0=dot(a,vec3(.3,.5,.2)); a=mix(a,max(vec3(0.),mix(vec3(g0),a,1.35))*(tm>1.5?1.12:1.42)+(tm>1.5?vec3(.030,.004,.0):vec3(.010,.016,.034)),.25+.75*fr); rm=1.-max(dot(N,normalize(cameraPosition-vW)),0.); rm=rm*rm*(.55+.45*N.y); }
#endif
  vec3 c=shade(a,N,vW,wrap,gloss,trans);
#ifdef MAN
  if(uMoon>0.){ vec3 V=normalize(cameraPosition-vW); float e=1.-max(dot(N,V),0.); c+=(a*.42*max(0.,1.-dot(a,vec3(.6)))+vec3(.030,.040,.058)*e)*uMoon*(.6+.6*max(N.y,0.)); } // men stand out from the dark ground: the player commands them
#endif
#ifdef MAN
  if(tm>.5){ float lum=.30+.55*dot(uSkyA+uSunC*.35,vec3(.33)); c+=(tm>1.5?vec3(1.25,.20,.06):vec3(.95,.92,.78))*rm*lum*(.18+.95*fr); c+=a*(tm>1.5?vec3(.9,.25,.12):vec3(.55,.7,1.))*uNight*(.25+.75*fr); }
#endif
  if(vM>8.5&&vM<9.5){ vec3 V=normalize(cameraPosition-vW),r=reflect(-V,N); c+=skyCol(vec3(r.x,abs(r.y),r.z),0.)*min(a*1.5,vec3(.8))*(.12+.5*pow(1.-max(dot(N,V),0.),3.)); }
#ifdef PROP
  { float n=texture(uNa,vW.xz*.35+vW.y*.41+vS).r*.6+texture(uNa,vW.zy*1.1+vS).g*.4,q=clamp(vH.x*1.7-n*.7,0.,1.); float e=smoothstep(.05,.35,q)*smoothstep(.85,.45,q); c+=vec3(1.,.19,.02)*vH.y*e*(.45+.35*sin(uTime*5.+vW.x*4.+vW.y*3.)); }
#endif
  o=vec4(c,1.); }
#endif`;
export function paintMat(kind, head, own = {}, side = THREE.FrontSide) {
  const uniforms = { ...U, uMark: { value: signs() }, uSign: { value: signs() }, uShape: { value: 0 }, ...own };
  const mk = (d) =>
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms,
      defines: { [kind]: 1, ...d },
      vertexShader: VS(head),
      fragmentShader: FS,
      vertexColors: true,
      side,
    });
  const m = mk({});
  m.depth = mk({ DEPTH: 1 });
  m.depth.colorWrite = false;
  if (kind === 'FLAG') m.depth.side = THREE.DoubleSide;
  return m;
}

// ---- many copies of one solid shape. at(): place one by hand. iH = char, seed, glow, sign+1
const PROPV = 'in vec4 iH; in vec3 iK;',
  _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3();
// Everything a battle draws is drawn once, buried and without size, in the first picture after it is made: shaders and buffers are then ready long before a siege.
export const warm = (me, count) => {
  me.cold = true;
  me.visible = true;
  count(1);
  me.onAfterRender = (r, s, cam) => {
    if (!cam.isPerspectiveCamera) return;
    me.cold = false;
    me.onAfterRender = () => {};
    if (!me.busy) me.visible = false;
  };
};
let propM = null,
  eye = { x: 0, y: 20, z: 40 };
const _eye = { x: 0, y: 0, z: 0 };
export const eyeAt = (off) => {
  if (!off) return eye;
  _eye.x = eye.x - off.x;
  _eye.y = eye.y;
  _eye.z = eye.z - off.y;
  return _eye;
};
// one thing in the scene for each drawing class, moved to where its battle is
export const rootOf = (scene) => {
    const g = new THREE.Group();
    g.matrixAutoUpdate = true;
    scene.add(g);
    return g;
  },
  NOWHERE = { x: 0, y: 0 },
  moveTo = (g, off) => {
    g.position.set(off.x, 0, off.y);
  };
export class Props {
  constructor(scene, geom, cap, cast = 2) {
    propM ??= paintMat('PROP', PROPV);
    const g = geom.clone();
    this.h = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.k = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    g.setAttribute('iH', this.h);
    g.setAttribute('iK', this.k);
    const m = (this.me = new THREE.InstancedMesh(g, propM, cap));
    m.frustumCulled = false;
    m.count = 0;
    m.visible = false;
    m.cast = cast;
    for (const a of [m.instanceMatrix, this.h, this.k]) a.setUsage(THREE.DynamicDrawUsage);
    scene.add(m);
    this.n = 0;
    this.cap = cap;
    m.instanceMatrix.array.fill(0, 0, 16);
    warm(m, (n) => (m.count = n));
  }
  mat(M, ch = 0, seed = 0, glow = 0, r = 1, g = 1, b = 1, sign = -1) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    M.toArray(this.me.instanceMatrix.array, i * 16);
    const h = this.h.array,
      k = this.k.array;
    h[i * 4] = ch;
    h[i * 4 + 1] = seed;
    h[i * 4 + 2] = glow;
    h[i * 4 + 3] = sign + 1;
    k[i * 3] = r;
    k[i * 3 + 1] = g;
    k[i * 3 + 2] = b;
  }
  at(x, y, z, rx, ry, rz, s = 1, ...o) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), typeof s === 'number' ? _s.set(s, s, s) : _s.set(...s));
    this.mat(_m, ...o);
  }
  end() {
    const n = this.n;
    const c = this.me.cold;
    this.me.busy = n > 0;
    this.me.count = c && !n ? 1 : n;
    this.me.visible = n > 0 || c;
    if (c && !n) this.me.instanceMatrix.array.fill(0, 0, 16);
    if (n || c)
      for (const a of [this.me.instanceMatrix, this.h, this.k]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, Math.max(1, n) * a.itemSize);
        a.needsUpdate = true;
      }
    this.n = 0;
  }
  free(scene) {
    scene.remove(this.me);
    this.me.geometry.dispose();
    this.me.dispose();
  }
}

// ---- soft pictures that face the player. kind 0 glow, 1 flame, 2 smoke or dust, 3 streak, 4 water, 5 marker, 6 bar, 7 leaf-flat ember
export class Puffs {
  constructor(scene, cap) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.g = g;
    this.cap = cap;
    this.n = 0;
    this.b = ['at', 'tone', 'kind', 'vel'].map((n) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, a);
      return a;
    });
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: U,
      vertexShader: `${DECL} ${SMOKEV} in vec4 at,tone,kind,vel; out vec2 q; out vec4 c; flat out vec3 k; flat out vec3 lw; out vec3 w;
      void main(){ q=position.xy; c=tone; k=kind.xyz; lw=vec3(0.); if(kind.x>1.5&&kind.x<2.5) lw=vec3(turned(uSun,kind.w),warmth((modelMatrix*vec4(at.xyz,1.)).xyz)); vec4 v=modelViewMatrix*vec4(at.xyz,1.); int K=int(kind.x+.5);
        if(K==1){ vec3 up=normalize(mix(vec3(0.,1.,0.),(viewMatrix*vec4(0.,1.,0.,0.)).xyz,.55)); v.xyz+=vec3(1.,0.,0.)*q.x*at.w*.62+up*(q.y+.85)*at.w; }
        else if(K==3||K==4&&vel.w>0.){ vec3 d=mat3(viewMatrix)*vel.xyz; vec2 e=length(d.xy)>.0001?normalize(d.xy):vec2(0.,1.); float px=max(at.w,-v.z*.00075); v.xy+=vec2(-e.y,e.x)*q.x*px; v.xyz+=d*q.y*vel.w; }
        else if(K==5){ float s=max(at.w,-v.z*.0052); v.xy+=q*s; } else if(K==6){ float s=max(at.w,-v.z*.020); v.xy+=q*vec2(s,s*.13); v.z+=.6; }
        else { float a=kind.w; v.xy+=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a))*at.w; if(K==0||K==2) v.xyz*=1.-min(.4,max(0.,at.w-.5)*.7/max(1.,length(v.xyz))); } w=(modelMatrix*vec4(at.xyz,1.)).xyz; gl_Position=projectionMatrix*v; }`,
      fragmentShader: `${DECL} ${SMOKE} in vec2 q; in vec4 c; flat in vec3 k; flat in vec3 lw; in vec3 w; out vec4 o; void main(){ float r=length(q); int K=int(k.x+.5);
        if(K==0){ float f=max(0.,1.-r); o=vec4(c.rgb*c.a*f*f*f,0.); }
        else if(K==1){ float t=uTime*1.5+k.y*17.; vec2 p=q; float y=(p.y+1.)*.5; float n=texture(uNa,vec2(p.x*.13+k.y,y*.17-t*.17)).r-.5,n2=texture(uNa,vec2(p.x*.3+k.y*3.,y*.35-t*.38)).g-.5; p.x+=(n*2.2+n2*1.2)*y; float wd=mix(.66,.05,pow(max(y,0.),.75))*smoothstep(-.02,.2,y); float f=1.-smoothstep(wd*.15,wd+.10,abs(p.x)); f*=1.-smoothstep(.5+n*1.4,1.,y); float h=f*(1.-y*.85); o=vec4(mix(vec3(.95,.10,.01),vec3(1.,.62,.16),smoothstep(.12,.75,h))*(1.1+h*5.)*f*c.a,f*.4*c.a); }
        else if(K==2) o=smoke(q,k.y,c.rgb,c.a,k.z,lw.xy,lw.z);
        else if(K==3){ float f=(1.-abs(q.x))*smoothstep(-1.,.7,q.y)*smoothstep(1.,.9,q.y)*c.a; o=vec4(c.rgb*f,f*k.z); }
        else if(K==4){ float f=smoothstep(1.,.45,r)*c.a; vec3 L=uSkyA*1.2+uSunC*(.25+.5*smoothstep(.6,.0,length(q-vec2(-.3,.35)))); o=vec4(c.rgb*L*f,f*.8); }
        else if(K==5){ float y=q.y,s=abs(q.x); float d=max(s*.9-(y+.65)*.62,abs(y-.05)-.62); float n=max(d,-(y-.18-s*.62)); float f=1.-smoothstep(-.02,.10,n),g=1.-smoothstep(.10,.30,n); o=vec4(c.rgb*f,max(f,g*.65)); }
        else if(K==6){ vec2 e=abs(q); float in1=step(e.x,.97)*step(e.y,.62); float f=step(q.x*.5+.5,k.z); vec3 b=mix(vec3(.05,.035,.03),c.rgb*(1.1-.35*q.y*-1.),f*in1); o=vec4(b*(in1>0.?1.:.4),.92); }
        else o=vec4(c.rgb*smoothstep(1.,.2,r)*c.a,0.);
        if(max(o.a,max(o.r,o.b))<.004) discard; }`,
    });
    this.me = new THREE.Mesh(g, m);
    this.me.frustumCulled = false;
    this.me.renderOrder = 11;
    this.me.onBeforeRender = (a, b, cam) => {
      if (cam.isPerspectiveCamera) eye = cam.position;
    };
    scene.add(this.me);
    this.me.busy = true;
    warm(this.me, (n) => (g.instanceCount = n));
  }
  put(x, y, z, s, k, seed, life, rot, r, g, b, a, vx = 0, vy = 0, vz = 0, vw = 0) {
    const i = this.n;
    if (i >= this.cap) return;
    this.n++;
    const j = i * 4,
      [A, B, D, E] = this.b;
    let q = A.array;
    q[j] = x;
    q[j + 1] = y;
    q[j + 2] = z;
    q[j + 3] = s;
    q = B.array;
    q[j] = r;
    q[j + 1] = g;
    q[j + 2] = b;
    q[j + 3] = a;
    q = D.array;
    q[j] = k;
    q[j + 1] = seed;
    q[j + 2] = life;
    q[j + 3] = rot;
    q = E.array;
    q[j] = vx;
    q[j + 1] = vy;
    q[j + 2] = vz;
    q[j + 3] = vw;
  }
  end() {
    const n = this.n;
    this.g.instanceCount = this.me.cold ? Math.max(1, n) : n;
    this.me.visible = true;
    if (n)
      for (const a of this.b) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * 4);
        a.needsUpdate = true;
      }
    this.n = 0;
  }
}

// ---- burnt grass, splashed earth and wet rings, flat on the ground
export class Marks {
  constructor(scene, cap) {
    const n = 4,
      P = [],
      I = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) P.push((i / n) * 2 - 1, 0, (j / n) * 2 - 1);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const q = j * (n + 1) + i;
        I.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2);
      }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    g.setIndex(I);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.k = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.tl = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);
    g.setAttribute('iA', this.a);
    g.setAttribute('iB', this.k);
    g.setAttribute('iC', this.tl);
    this.g = g;
    this.i = 0;
    this.cap = cap;
    g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -6,
      uniforms: U,
      vertexShader: `${DECL} in vec4 iA,iB; in vec2 iC; out vec2 q; out vec4 k; void main(){ q=position.xz; k=iB; vec3 p=vec3(iA.x+q.x*iA.w,iA.y+.03+dot(q,iC)*iA.w,iA.z+q.y*iA.w); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader: `${DECL} in vec2 q; in vec4 k; out vec4 o; void main(){ float r=length(q),n=texture(uNa,q*.22+k.y*9.).r*.6+texture(uNa,q*.7+k.y*5.).g*.4; if(k.x>1.5){ float u=(uTime-k.z)/1.6; if(u>1.) discard; float f=smoothstep(.10,.0,abs(r-u*.9))+.6*smoothstep(.08,.0,abs(r-u*.55)); o=vec4((uSkyA*1.4+uSunC*.4),f*(1.-u)*.55); return; }
        float f=smoothstep(1.,.35,r+(n-.5)*1.3)*k.w; vec3 c=k.x<.5?vec3(.016,.013,.011):vec3(.10,.068,.040)*(.6+n); o=vec4(c*(uSkyA+uSunC*.5),f); if(k.x<.5){ float hot=max(0.,1.-(uTime-k.z)/9.); o.rgb+=vec3(1.,.2,.03)*hot*smoothstep(.55,.72,n)*f*1.4; } if(o.a<.01) discard; }`,
    });
    this.me = new THREE.Mesh(g, m);
    this.me.frustumCulled = false;
    this.me.renderOrder = 2;
    scene.add(this.me);
    this.me.busy = true;
    warm(this.me, (n) => (g.instanceCount = n));
  }
  put(x, y, z, r, kind, a, sx = 0, sz = 0) {
    const i = this.i++ % this.cap;
    this.a.array.set([x, y, z, r], i * 4);
    this.k.array.set([kind, rnd(), U.uTime.value, a], i * 4);
    this.tl.array.set([sx, sz], i * 2);
    this.g.instanceCount = Math.min(this.i, this.cap);
    this.a.needsUpdate = this.k.needsUpdate = this.tl.needsUpdate = true;
  }
  clear() {
    this.i = 0;
    this.g.instanceCount = this.me.cold ? 1 : 0;
    if (this.me.cold) this.a.array.fill(0, 0, 4);
  }
}

// ---- shapes of what flies
const WO = '#7a5836|1',
  ST = '#8b949a|9';
export const shaft = () => {
  const a = [
    rod([0, 0, -0.62], [0, 0, 0.0], 0.022, '#a07a4c|1', 4),
    part(new THREE.ConeGeometry(0.03, 0.1, 4), ST, [0, 0, 0.03], [Math.PI / 2, 0, 0]),
  ];
  for (const r of [0, 2.1, 4.2])
    a.push(part(new THREE.BoxGeometry(0.005, 0.03, 0.11), '#b9ab8e|0', [Math.sin(r) * 0.018, Math.cos(r) * 0.018, -0.55], [0, 0, -r]));
  return M(a);
};
const bolt = () =>
  M([
    rod([0, 0, -1.1], [0, 0, 0], 0.05, '#6d4b2e|1', 6),
    part(new THREE.ConeGeometry(0.075, 0.26, 4), ST, [0, 0, 0.08], [Math.PI / 2, 0, 0]),
    part(new THREE.BoxGeometry(0.012, 0.17, 0.26), '#b9552f|5', [0, 0, -0.95]),
    part(new THREE.BoxGeometry(0.17, 0.012, 0.26), '#b9552f|5', [0, 0, -0.95]),
  ]);
const lump = (r, c, k, d = 1) => {
  const g = new THREE.IcosahedronGeometry(r, d),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      f = 1 + 0.24 * Math.sin((x / r) * 3 + k) * Math.cos((y / r) * 2.6 + k * 2) * Math.sin((z / r) * 3.1 + k * 3) - 0.08;
    p.setXYZ(i, x * f, y * f * 0.86, z * f);
  }
  return part(g, c, [0, 0, 0], [k, k * 2, 0]);
};
const pot = () =>
  M([
    part(new THREE.SphereGeometry(0.15, 9, 7), '#8d4a2c|0'),
    part(new THREE.CylinderGeometry(0.07, 0.09, 0.1, 8), '#6d3822|0', [0, 0.16, 0]),
    part(new THREE.CylinderGeometry(0.03, 0.05, 0.08, 5), '#d8c398|6', [0, 0.23, 0]),
  ]);
const block = (k) => {
  const g = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2),
    p = g.attributes.position,
    h = (x, y, z) => {
      const s = Math.sin(x * 91.7 + y * 47.3 + z * 151.1 + k * 17.9) * 43758.5;
      return s - Math.floor(s);
    };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      c = (Math.abs(x) > 0.4) + (Math.abs(y) > 0.4) + (Math.abs(z) > 0.4),
      f = c > 2 ? 0.8 : c > 1 ? 0.92 : 1.0;
    p.setXYZ(i, x * f + (h(x, y, z) - 0.5) * 0.14, y * f + (h(y, z, x) - 0.5) * 0.14, z * f + (h(z, x, y) - 0.5) * 0.14);
  }
  const o = part(g, '#d6d6d6|10', [0, 0, 0], [0, 0, 0], [1, 1, 1], 0),
    u = o.attributes.uv.array,
    c = o.attributes.color.array;
  for (let i = 0; i < u.length; i++) u[i] *= 0.8;
  for (let i = 0; i < c.length; i += 3) {
    const v = o.attributes.position.array[i + 1];
    for (let q = 0; q < 3; q++) c[i + q] *= 0.8 + 0.35 * (v + 0.5);
  }
  return o;
};
const plank = () => part(new THREE.BoxGeometry(0.18, 1, 0.07), '#ffffff|1', [0, 0, 0], [0, 0, 0], [1, 1, 1], 0);
// a round shield, flat on its back; its colour comes with it
const disc = () =>
  M([
    part(new THREE.CylinderGeometry(0.2, 0.21, 0.035, 9), '#ffffff|1', [0, 0, 0], [0, 0, 0], [1, 1, 1], 0),
    part(new THREE.SphereGeometry(0.07, 6, 3, 0, 6.3, 0, 1.5), '#b8bcc0|9', [0, 0.015, 0], [0, 0, 0], [1, 1, 1], 0),
  ]);
const STONE = { honey: '#c9a873', grey: '#9a978f', white: '#d9d2c0', red: '#a8664c', dark: '#5d626b' },
  TIMB = { oak: '#7a5535', pine: '#b08a5a', black: '#38302a' },
  _c = new THREE.Color();
export const COLOURS = {
  crimson: '#9e2b2b',
  gold: '#d9a631',
  navy: '#26406e',
  forest: '#2f5d3a',
  white: '#ece4d0',
  black: '#26232a',
  teal: '#2b7f83',
  orange: '#cc6a27',
  violet: '#60407f',
  sky: '#6fa3c7',
  rose: '#c0677a',
  sand: '#c4ad7d',
};
export const tint = (v, t = COLOURS) => {
  if (v && v.isColor) return [v.r, v.g, v.b];
  let s = t[v] ?? v ?? '#888888';
  if (typeof s === 'object') s = s.col ?? '#888888';
  if (typeof s === 'string' && /^[0-9a-f]{6}$/i.test(s)) s = '#' + s;
  _c.set(s);
  return [_c.r, _c.g, _c.b];
};
export const link = { fx: null, men: null }; // the three drawers find each other here
export const worldOf = (b) => b?.w || b?.world || null;

const MAXP = 2000,
  F = 'x y z vx vy vz age life s0 s1 r g_ b_ a rot spin grav drag seed'.split(' ');
export class Fx {
  constructor(scene, o = {}) {
    if (!o.second) link.fx = this;
    this.root = scene = rootOf(scene);
    this.off = NOWHERE;
    this.scene = scene;
    signs();
    this.marks = new Marks(scene, 160);
    this.puffs = new Puffs(scene, 3200);
    this.fly = {
      arrow: new Props(scene, shaft(), 260, 0),
      bolt: new Props(scene, bolt(), 24),
      stone: new Props(scene, lump(0.3, '#97948c|10', 1), 24),
      pot: new Props(scene, pot(), 24),
      ball: new Props(scene, lump(0.1, '#2b2a2c|10', 1), 60),
    };
    // arrows and bolts that do not burn: moved by the graphics chip (flights.js); a new kind of shot is one more line here
    this.flights = new Flights(scene, {
      arrow: { shape: shaft(), cap: 900, cast: 0, trail: { back: 0.95, wide: 0.014, far: 0.012, tone: [0.62, 0.6, 0.55], a: 0.42, afar: 0.22 } },
      bolt: { shape: bolt(), cap: 60, cast: 2, trail: { back: 1.5, wide: 0.04, far: 0, tone: [0.62, 0.6, 0.55], a: 0.42, afar: 0.22 } },
    });
    this.stuck = new Props(scene, shaft(), 520, 0);
    this.rocks = [0, 1, 2].map((k) => new Props(scene, block(k), 420));
    this.rocks.push(new Props(scene, disc(), 160)); // shields that lie about: rock(..., {k: 3, c: colour})
    this.scars = null; // scars.js: what stays on the ground after the fight
    this.wood = new Props(scene, plank(), 260);
    for (const f of F) this[f] = new Float32Array(MAXP);
    this.k = new Uint8Array(MAXP);
    this.live = new Uint8Array(MAXP);
    this.at = 0;
    this.lights = [];
    this.trauma = 0;
    this.w = null;
    this.clear();
  }
  clear() {
    this.live.fill(0);
    this.flights.clear();
    this.shots = new Map();
    this.st = [];
    this.sn = 0;
    this.ch = [];
    this.bars = [];
    this.fire = new Map();
    this.later = [];
    this.glow = [];
    this.gone = new Set();
    this.trauma = 0;
    this.t = 0;
    this.marks.clear();
    this.stuck.n = 0;
    this.stuck.end();
    this.lights.length = 0;
  }
  start(b) {
    this.clear();
    this.w = worldOf(b);
    this.b = b;
    const l = this.w?.look || {};
    this.stoneC = tint(l.stone || 'honey', STONE);
    {
      const c = this.stoneC,
        g = (c[0] + c[1] + c[2]) / 3;
      for (let i = 0; i < 3; i++) c[i] = (c[i] * 0.72 + g * 0.28) * 1.2;
    }
    this.timbC = tint(l.timber || 'oak', TIMB);
  }
  h(x, z) {
    return this.w ? this.w.height({ x, y: z }) : 0;
  }
  // the way through a gate, away from whoever broke it: from outside to the keep
  throughs(pc, x, z) {
    const k = this.b?.keep?.p,
      a = pc?.a && pc?.b ? Math.atan2(pc.b.x - pc.a.x, pc.b.y - pc.a.y) + Math.PI / 2 : pc?.angle || 0;
    const ox = this.off?.x || 0,
      oz = this.off?.y || 0;
    return k && Math.sin(a) * (k.x - x) + Math.cos(a) * (k.y - z) < 0 ? a + Math.PI : a;
  }
  // a mark on the ground that is still there when the fight is over. kind as in scars.js
  scar(kind, x, z, r, a = 1) {
    const S = this.scars,
      g = this.g(x, z);
    if (!S || g === 3 || g === 4 || g === 5) return;
    const d = r * 0.6,
      t = (v) => clamp(v / (2 * d), -0.7, 0.7);
    S.add(kind, x + this.off.x, z + this.off.y, r, this.h(x, z), a, t(this.h(x + d, z) - this.h(x - d, z)), t(this.h(x, z + d) - this.h(x, z - d)));
  }
  g(x, z) {
    return this.w?.ground_at ? this.w.ground_at({ x, y: z }) : 0;
  } // 3 river, 4 marsh, 5 moat

  // one soft picture. o: s0,s1 size, life, rgb, a, v, grav, drag
  p(k, x, y, z, s0, s1, life, r, g, b, a, vx = 0, vy = 0, vz = 0, grav = 0, drag = 0) {
    let i = this.at;
    for (let n = 0; n < 6 && this.live[i]; n++) i = (i + 1) % MAXP;
    this.at = (i + 1) % MAXP;
    this.live[i] = 1;
    this.k[i] = k;
    this.x[i] = x;
    this.y[i] = y;
    this.z[i] = z;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.vz[i] = vz;
    this.age[i] = 0;
    this.life[i] = life;
    this.s0[i] = s0;
    this.s1[i] = s1;
    this.r[i] = r;
    this.g_[i] = g;
    this.b_[i] = b;
    this.a[i] = a;
    this.grav[i] = grav;
    this.drag[i] = drag;
    this.rot[i] = rnd() * 6.28;
    this.spin[i] = (rnd() - 0.5) * 0.7;
    this.seed[i] = rnd();
  }
  dust(x, y, z, n, sz = 1, c = [0.5, 0.41, 0.3], spread = 1) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.28,
        v = rr(0.3, 1.5) * sz * spread;
      this.p(
        2,
        x + Math.sin(a) * 0.2 * sz,
        y + rnd() * 0.3 * sz,
        z + Math.cos(a) * 0.2 * sz,
        rr(0.18, 0.35) * sz,
        rr(0.8, 1.5) * sz,
        rr(1.0, 2.3) * Math.sqrt(sz),
        c[0] * rr(0.85, 1.1),
        c[1] * rr(0.85, 1.1),
        c[2] * rr(0.85, 1.1),
        rr(0.35, 0.62),
        Math.sin(a) * v,
        rr(0.25, 1.0) * sz,
        Math.cos(a) * v,
        0.05,
        1.6,
      );
    }
  }
  sparks(x, y, z, n, v = 2.6) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.28,
        q = rr(0.3, 1) * v;
      this.p(3, x, y, z, 0.014, 0.004, rr(0.25, 0.7), 3.2, 1.5, 0.45, 1, Math.sin(a) * q, rr(0.2, 1.1) * v, Math.cos(a) * q, -6, 0.6);
    }
  }
  splash(x, y, z, s = 1, mud = 0) {
    const c = mud ? [0.2, 0.17, 0.1] : [0.72, 0.8, 0.8];
    for (let i = 0; i < 10 * s + 4; i++) {
      const a = rnd() * 6.28,
        q = rr(0.2, 1.1) * s;
      this.p(
        4,
        x,
        y + 0.05,
        z,
        rr(0.02, 0.05) * (0.6 + s * 0.5),
        0.015,
        rr(0.45, 0.8) * Math.sqrt(s) + 0.1,
        ...c,
        0.9,
        Math.sin(a) * q,
        rr(1.4, 3.4) * Math.sqrt(s),
        Math.cos(a) * q,
        -7,
        0.1,
      );
    }
    for (let i = 0; i < 3 * s + 1; i++)
      this.p(
        2,
        x + rr(-0.2, 0.2) * s,
        y + 0.15,
        z + rr(-0.2, 0.2) * s,
        0.15 * s,
        0.55 * s,
        0.7,
        ...c,
        0.4,
        rr(-0.3, 0.3),
        rr(0.6, 1.6) * s,
        rr(-0.3, 0.3),
        -2,
        0.5,
      );
    if (!mud) this.marks.put(x, y, z, 0.9 * s + 0.3, 2, 1);
  }
  burst(x, y, z, s = 1) {
    for (let i = 0; i < 9 * s; i++) {
      const a = rnd() * 6.28,
        q = rr(0, 0.7) * s;
      this.p(
        1,
        x + Math.sin(a) * q,
        y - 0.1,
        z + Math.cos(a) * q,
        rr(0.35, 0.8) * s,
        0.15,
        rr(0.5, 1.3),
        1,
        1,
        1,
        1,
        Math.sin(a) * q * 0.8,
        rr(0.1, 0.6),
        Math.cos(a) * q * 0.8,
        0,
        1,
      );
    }
    this.p(0, x, y + 0.3, z, 2.6 * s, 3.4 * s, 0.5, 1.6, 0.62, 0.16, 1);
    this.sparks(x, y + 0.2, z, 14 * s, 2.6);
    for (let i = 0; i < 4 * s; i++)
      this.p(
        2,
        x + rr(-0.4, 0.4),
        y + 0.5,
        z + rr(-0.4, 0.4),
        0.3,
        rr(1, 1.7) * s,
        rr(1.8, 3),
        0.09,
        0.08,
        0.075,
        0.55,
        rr(-0.2, 0.3),
        rr(0.7, 1.3),
        rr(-0.2, 0.2),
        0.1,
        0.4,
      );
  }
  rock(x, y, z, sx, sy, sz, o = {}) {
    if (this.ch.length > 900) this.ch.shift();
    const c = {
      x,
      y,
      z,
      sx,
      sy,
      sz,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: rnd() * 6.28,
      rz: 0,
      wx: rr(-5, 5),
      wz: rr(-5, 5),
      k: (rnd() * 3) | 0,
      wood: 0,
      wait: 0,
      rest: 0,
      stay: rr(3, 6),
      c: this.stoneC,
      d: rr(0.8, 1.1),
      char: 0,
      ...o,
    };
    this.ch.push(c);
    return c;
  }
  chips(x, y, z, n, s = 0.13, v = 2, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.28,
        q = rr(0.3, 1) * v,
        k = s * rr(0.5, 1.4);
      this.rock(x + rr(-0.2, 0.2), y + rr(-0.1, 0.2), z + rr(-0.2, 0.2), k, k * rr(0.6, 1), k * rr(0.7, 1.2), {
        vx: Math.sin(a) * q,
        vy: rr(0.5, 1.7) * v * 0.8,
        vz: Math.cos(a) * q,
        ...o,
      });
    }
  }
  splinters(x, y, z, n, s = 1, v = 2.2, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.28,
        q = rr(0.2, 1) * v;
      this.rock(x + rr(-0.4, 0.4) * s, y + rr(-0.3, 0.5) * s, z + rr(-0.4, 0.4) * s, rr(0.35, 0.9), rr(0.22, 0.75) * s, rr(0.4, 1), {
        wood: 1,
        c: this.timbC,
        vx: Math.sin(a) * q,
        vy: rr(0.4, 1.6) * v * 0.7,
        vz: Math.cos(a) * q,
        rx: rnd() * 3,
        ...o,
      });
    }
  }
  toss() {
    return rnd();
  }
  bump(k) {
    this.trauma = Math.min(1, this.trauma + k);
  }
  thud(x, y, z, k) {
    const e = eyeAt(this.off),
      d = Math.hypot(x - e.x, y - e.y, z - e.z);
    this.bump(k * clamp(1.25 - d / 70, 0.12, 1));
  }
  shake(cam) {
    const s = this.trauma * this.trauma;
    if (s < 0.0004 || !calm.on) return;
    const t = this.t * 31,
      k = s * 0.34;
    cam.position.x += Math.sin(t * 1.1) * k * 0.6 + Math.sin(t * 2.3 + 1) * k * 0.4;
    cam.position.y += Math.sin(t * 1.7 + 2) * k * 0.7 + Math.sin(t * 2.9) * k * 0.3;
    cam.rotation.z += Math.sin(t * 1.3 + 4) * s * 0.008;
    cam.updateMatrixWorld();
  }
  bar(x, y, z, f, mine = 0) {
    this.bars.push([x, y, z, clamp(f, 0, 1), mine]);
  }

  // a length of wall or a tower: it cracks, leans, and goes down in pieces
  collapse(pc, p, wooden) {
    const B = [];
    const x0 = pc?.p?.x ?? p.x,
      z0 = pc?.p?.y ?? p.y,
      y0 = this.h(x0, z0),
      H = pc?.h || 2.6;
    const wood = wooden ?? pc?.mat === 'wood';
    let lx, lz;
    if (pc && pc.a && pc.b && pc.kind !== 'tower') {
      const dx = pc.b.x - pc.a.x,
        dz = pc.b.y - pc.a.y,
        L = Math.hypot(dx, dz) || 1,
        ux = dx / L,
        uz = dz / L,
        D = pc.d || 1;
      lx = -uz;
      lz = ux;
      if (lx * -x0 + lz * -z0 < 0) {
        lx = -lx;
        lz = -lz;
      }
      const nx = Math.max(2, Math.round(L / 0.62)),
        ny = Math.max(3, Math.round(H / 0.46)),
        yaw = Math.atan2(-uz, ux);
      for (let j = 0; j <= ny; j++)
        for (let i = 0; i < nx; i++) {
          if (j === ny && i % 2) continue;
          for (const s of [-1, 1]) {
            const u = (i + 0.5 + (j % 2) * 0.25) / nx - 0.5;
            B.push([
              x0 + ux * u * L - uz * s * D * 0.25,
              ((j + 0.5) / ny) * H,
              z0 + uz * u * L + ux * s * D * 0.25,
              (L / nx) * 1.02,
              (H / ny) * 1.02,
              D * 0.5,
              yaw,
            ]);
          }
        }
    } else {
      const W = pc?.w || 3,
        R = W / 2,
        round = !pc || (pc.shape !== 'square' && pc.shape !== 'wide'),
        a0 = rnd() * 6.28;
      const l = Math.hypot(x0, z0) || 1;
      lx = (x0 / l) * 0.5 + Math.sin(a0) * 0.7;
      lz = (z0 / l) * 0.5 + Math.cos(a0) * 0.7;
      const m = Math.hypot(lx, lz);
      lx /= m;
      lz /= m;
      const na = Math.round(W * 3.0),
        ny = Math.max(4, Math.round(H / 0.62));
      for (let j = 0; j <= ny; j++)
        for (let i = 0; i < na; i++) {
          if (j === ny && i % 2) continue;
          const q = ((i + (j % 2) * 0.5) / na) * 6.2832;
          let ex = Math.sin(q),
            ez = Math.cos(q),
            yaw = q;
          if (!round) {
            const e = 1 / Math.max(Math.abs(ex), Math.abs(ez));
            yaw = (pc.angle || 0) + (Math.abs(ex) > Math.abs(ez) ? Math.PI / 2 : 0);
            ex *= e * 0.95;
            ez *= e * 0.95;
            const A = pc.angle || 0,
              c = Math.cos(A),
              s = Math.sin(A),
              t = ex * c + ez * s;
            ez = -ex * s + ez * c;
            ex = t;
          }
          B.push([x0 + ex * R * 0.82, ((j + 0.5) / ny) * H, z0 + ez * R * 0.82, ((6.28 * R) / na) * 1.0, (H / ny) * 1.0, R * 0.42, yaw]);
        }
    }
    const tall = H > 3.9 || pc?.kind === 'tower',
      wait = tall ? 0.75 : 0.42;
    if (this.ch.length + B.length > 1100) this.ch.splice(0, this.ch.length + B.length - 1100);
    for (const [x, y, z, sx, sy, sz, ry] of B) {
      const f = y / H;
      this.rock(x, y0 + y, z, sx * (wood ? 0.9 : 1), sy, sz, {
        ry,
        wx: rr(-1.5, 1.5),
        wz: rr(-1.5, 1.5),
        wait: wait + rnd() * 0.22 + f * (tall ? 0.35 : 0.1),
        lean: [x - x0, y, z - z0, x0, y0, z0, lx, lz, wait],
        stay: rr(5, 9),
        wood: 0,
        c: wood ? this.timbC : this.stoneC,
        d: rr(0.86, 1.08),
      });
    }
    if (wood || (pc?.roof && pc.roof !== 'open')) this.splinters(x0, y0 + H * 0.8, z0, 18, 1.4, 2.4, { wait });
    const n = tall ? 26 : 16;
    for (let i = 0; i < n; i++)
      this.later.push([
        rr(0, wait),
        () => {
          const b = B[(rnd() * B.length) | 0];
          this.dust(b[0], y0 + rnd() * H, b[2], 1, 0.7, [0.62, 0.54, 0.43]);
        },
      ]);
    this.later.push([
      wait + 0.35,
      () => {
        for (let i = 0; i < (tall ? 34 : 20); i++) {
          const b = B[(rnd() * B.length) | 0],
            a = rnd() * 6.28,
            v = rr(0.8, 3.2) * (tall ? 1.2 : 0.9);
          this.p(
            2,
            b[0] + lx * rnd() * H * 0.4,
            y0 + rr(0.1, 0.8),
            b[2] + lz * rnd() * H * 0.4,
            rr(0.4, 0.8),
            rr(1.6, 3.0) * (tall ? 1.3 : 1),
            rr(2.4, 5),
            0.6 * rr(0.85, 1.05),
            0.51 * rr(0.85, 1.05),
            0.39 * rr(0.85, 1.05),
            rr(0.45, 0.7),
            Math.sin(a) * v + lx,
            rr(0.3, 1.5),
            Math.cos(a) * v + lz,
            0.04,
            1.5,
          );
        }
        this.chips(x0 + lx, y0 + 0.8, z0 + lz, 14, 0.16, 2.8);
        this.scar(3, x0, z0, Math.max(3.4, (pc?.w || 3) * 0.95), 0.8);
      },
    ]);
    this.thud(x0, y0, z0, 0.35);
    this.later.push([
      wait + 0.3,
      () => {
        this.thud(x0, y0, z0, tall ? 0.8 : 0.55);
        if (tall) hold(0.08);
        cue('burst', x0, z0, { kind: pc?.kind || 'wall' });
      },
    ]);
  }

  event(e) {
    const b = this.b,
      p = e.p || { x: e.x || 0, y: e.y || 0 },
      x = p.x,
      z = p.z !== undefined ? p.z : p.y,
      gy = this.h(x, z),
      y = p.z !== undefined ? p.y : (e.h ?? e.y0 ?? gy),
      pc = this.w?.pieces?.get?.(e.id ?? e.piece ?? 0);
    switch (e.e) {
      case 'hit':
        if (e.kind === 'melee' && link.men?.hits) break;
        if (e.kind === 'melee' && rnd() < 0.35) this.sparks(x, (e.y ?? gy) + 0.55, z, 3, 1.5);
        else if (e.n > 2) this.dust(x, y + 0.4, z, 1, 0.35);
        break;
      case 'death':
        this.dust(x, (e.y ?? gy) + 0.05, z, 2, 0.4);
        break;
      case 'wall_hit':
      case 'gate_hit':
      case 'keep_hit': {
        const by = e.by,
          wood = pc ? pc.mat === 'wood' || pc.kind === 'gate' || pc.kind === 'keep' : e.mat === 'wood',
          big = by ? by === 'ram' || by === 'stone' : (e.dmg ?? 20) > 25,
          fire = by === 'fire';
        const yy = Math.max(y, gy + (big ? 0.9 : 0.6)) + rnd() * 0.3;
        if (fire) {
          this.sparks(x, yy, z, 2, 1);
          break;
        }
        if (wood) this.splinters(x, yy, z, big ? 9 : rnd() < 0.5 ? 1 : 0, big ? 0.6 : 0.22, big ? 2.6 : 1.4);
        else if (big || rnd() < 0.5) this.chips(x, yy, z, big ? 11 : 1, big ? 0.19 : 0.08, big ? 2.6 : 1.2);
        if (!wood || big) this.sparks(x, yy, z, big ? 6 : 2, 1.6);
        if (by !== 'stone') this.dust(x, yy, z, big ? 7 : 1, big ? 0.9 : 0.32, wood ? undefined : [0.62, 0.54, 0.43]);
        if (big && by !== 'stone') this.thud(x, yy, z, 0.24);
        break;
      }
      case 'gate_down':
      case 'collapse':
      case 'breach': {
        const id = e.id ?? e.piece;
        if (id && this.gone.has(id)) break;
        if (id) this.gone.add(id);
        if (e.e === 'gate_down' || pc?.kind === 'gate') {
          this.splinters(x, gy + 1.2, z, 46, 1.5, 3.4);
          this.dust(x, gy + 0.7, z, 14, 1.3);
          this.sparks(x, gy + 1, z, 16, 3.4);
          hold(0.07);
          cue('burst', x, z, { kind: 'gate' });
          this.thud(x, gy, z, 0.45);
          {
            const a = this.throughs(pc, x, z);
            for (let i = 0; i < 22; i++) {
              const v = rr(2.2, 5.2),
                q = a + rr(-0.42, 0.42);
              this.rock(x + rr(-0.7, 0.7), gy + rr(0.4, 1.7), z + rr(-0.7, 0.7), rr(0.5, 1.1), rr(0.35, 1.0), rr(0.5, 1.1), {
                wood: 1,
                c: this.timbC,
                vx: Math.sin(q) * v,
                vy: rr(0.8, 2.6),
                vz: Math.cos(q) * v,
                rx: rnd() * 3,
                stay: rr(8, 16),
              });
            }
            for (let i = 0; i < 16; i++) {
              const q = a + rr(-0.6, 0.6),
                v = rr(1.5, 4.5);
              this.p(
                2,
                x,
                gy + rr(0.2, 1.3),
                z,
                0.5,
                rr(1.6, 2.8),
                rr(1.4, 2.8),
                0.56,
                0.47,
                0.36,
                rr(0.4, 0.65),
                Math.sin(q) * v,
                rr(0.2, 0.9),
                Math.cos(q) * v,
                0.03,
                1.7,
              );
            }
          }
          if (pc) this.collapse(pc, p, false);
          else this.thud(x, gy, z, 0.6);
        } else if (pc && pc.kind !== 'wall' && pc.kind !== 'tower') {
          this.splinters(x, gy + 1, z, 30, 1.6, 2.6);
          this.chips(x, gy + 1, z, 12, 0.18, 2.2);
          this.dust(x, gy + 0.5, z, 14, 1.4);
          this.thud(x, gy, z, 0.3);
        } else this.collapse(pc, { x, y: z });
        break;
      }
      case 'pit':
        this.dust(x, gy + 0.1, z, 12, 1.1);
        this.splinters(x, gy + 0.1, z, 10, 0.9, 1.8);
        this.marks.put(x, gy, z, 1.2, 1, 1);
        break;
      case 'stuck':
        this.splash(x, gy, z, 0.9, 1);
        break;
      case 'ladder_up':
        this.dust(x, y, z, 3, 0.45);
        break;
      case 'ladder_down':
        this.dust(x, gy, z, 5, 0.6);
        this.splinters(x, gy + 0.3, z, 4, 0.4, 1.2);
        break;
      case 'splash':
        this.splash(x, gy, z, e.s ?? 0.7, this.g(x, z) === 4);
        break;
      case 'tar':
        this.burst(x, gy + 0.1, z, e.r ? e.r * 0.8 : 1.6);
        this.marks.put(x, gy, z, (e.r || 1.7) * 1.35, 0, 0.95);
        this.scar(1, x, z, (e.r || 1.7) * 1.35, 0.85);
        this.thud(x, gy, z, 0.16);
        break;
    }
  }

  land(s) {
    const { x, y, z } = s.to,
      gy = this.h(x, z),
      g = this.g(x, z),
      wet = (g === 3 || g === 4 || g === 5) && y < gy + 0.35;
    if (s.kind === 'arrow' || s.kind === 'bolt' || s.kind === 'fire') {
      if (wet && g !== 4) {
        this.splash(x, gy, z, 0.28);
        return;
      }
      if (wet) this.splash(x, gy, z, 0.25, 1);
      const man = y > gy + 0.18 && !s.wall && this.near(x, z, y);
      if (!man && s.d) {
        const i = this.sn++ % 520;
        this.st[i] = { x, y, z, d: s.d.clone(), k: s.kind === 'bolt' ? 1.7 : 1, t: this.t };
        this.stDirty = 1;
        this.p(2, x, y, z, 0.05, 0.3, 0.5, 0.45, 0.37, 0.27, 0.5, 0, 0.2, 0, 0, 1);
      }
      if (s.kind === 'fire') {
        this.p(1, x, y - 0.05, z, 0.26, 0.08, 2.6, 1, 1, 1, 1);
        this.sparks(x, y, z, 4, 1.2);
        this.glow.push([x, y, z, 0.5, this.t + 2.6]);
      }
    } else if (s.kind === 'stone') {
      if (wet) {
        this.splash(x, gy, z, 2, g === 4);
        this.thud(x, gy, z, 0.15);
      } else {
        const hi = y > gy + 0.6;
        this.chips(x, y, z, 12, 0.17, 2.8);
        this.dust(x, y, z, 11, 1.15, hi ? [0.62, 0.54, 0.43] : undefined);
        if (!hi) {
          this.scar(0, x, z, 1.25);
          this.rock(x, y + 0.15, z, 0.5, 0.44, 0.5, { c: [0.32, 0.31, 0.28], vx: s.vx * 0.12, vz: s.vz * 0.12, vy: 1.6, stay: 30 });
        }
        this.thud(x, y, z, 0.34);
      }
    } else if (s.kind === 'pot') {
      this.burst(x, y + 0.05, z, 1.15);
      this.chips(x, y + 0.1, z, 7, 0.07, 2.4, { c: [0.26, 0.1, 0.05] });
      this.marks.put(x, gy, z, 1.2, 0, 0.9);
      this.scar(1, x, z, 1.2, 0.8);
      this.glow.push([x, y + 0.4, z, 1.3, this.t + 1.4]);
      this.thud(x, y, z, 0.1);
    }
  }
  near(x, z, y) {
    const b = this.b;
    if (!b || !b.n) return false;
    for (let i = 0; i < b.n; i++) {
      const dx = b.px[i] - x,
        dz = b.py[i] - z;
      if (dx * dx + dz * dz < 0.4 && Math.abs(b.pz[i] + 0.4 - y) < 0.7) return true;
    }
    return false;
  }

  draw(b, mix, dt) {
    if (b !== this.b) this.start(b);
    moveTo(this.root, (this.off = b.off || NOWHERE));
    dt = Math.min(dt, 0.1);
    this.t += dt;
    const P = this.puffs,
      L = this.lights,
      now = b.t - (1 - mix) * 0.05;
    L.length = 0;
    const eA = eyeAt(this.off),
      far = ss(22, 75, Math.hypot(eA.x - U.uFocus.value.x + this.off.x, eA.y, eA.z - U.uFocus.value.z + this.off.y));
    this.trauma = Math.max(0, this.trauma - dt * 1.15);
    if (this.later.length) {
      const q = this.later;
      this.later = [];
      for (const l of q)
        if ((l[0] -= dt) <= 0) l[1]();
        else this.later.push(l);
    }
    // shots
    for (const s of b.shots) {
      const c = this.shots.get(s);
      if (!c || c.t0 !== s.t0) {
        if (c?.fl >= 0) this.flights.drop(c.kind, c.fl);
        const lit = litArrow(s, this.burnN || 0),
          size = s.kind === 'bolt' ? BOLT : s.quarrel ? QUARREL : ARROW;
        this.shots.set(s, {
          kind: s.kind,
          from: s.from,
          to: s.to,
          t0: s.t0,
          t1: s.t1,
          arc: s.arc || 0,
          wall: s.wall,
          q: s.quarrel,
          ball: !!s.burst, // the shell of a gun
          i: s.i ?? -1,
          sd: rnd(),
          d: null,
          lit,
          fl:
            !lit && (s.kind === 'arrow' || s.kind === 'bolt')
              ? this.flights.add(s.kind, s.from, s.to, s.t0, s.t1, s.arc || 0, size, !!s.quarrel)
              : -1,
        });
        if (s.kind === 'arrow' || s.kind === 'fire') link.men?.hits?.shot(s.i >= 0 ? 1 - b.team[s.i] : 2, s.from.x, s.from.z, false);
      }
    }
    this.flights.draw(now, far, this.li);
    let lit = 0;
    for (const [key, s] of this.shots) {
      let u = (now - s.t0) / Math.max(0.05, s.t1 - s.t0);
      if (u < 0) continue;
      const A = s.from,
        B = s.to;
      if (u < 1 && s.fl >= 0) continue;
      if (u >= 1) {
        this.shots.delete(key);
        if (s.fl >= 0) this.flights.drop(s.kind, s.fl);
        if (s.lit) {
          this.p(1, B.x, (B.y ?? this.h(B.x, B.z)) + 0.05, B.z, 0.2, 0.06, 1.8, 1, 1, 1, 1);
          this.sparks(B.x, B.y ?? this.h(B.x, B.z), B.z, 2, 1);
        }
        if (!s.d) this.aim(s, 0.99);
        if (s.kind === 'arrow') link.men?.hits?.shot(s.i >= 0 ? 1 - b.team[s.i] : 2, B.x, B.z, true);
        if (
          s.i >= 0 &&
          (s.kind === 'arrow' || s.kind === 'bolt') &&
          b.at?.[s.i] !== undefined &&
          link.men?.stick(s.i, s.d, s.kind === 'bolt' ? 1.7 : s.q ? 1.15 : 1)
        )
          continue;
        this.land(s);
        continue;
      }
      const x = A.x + (B.x - A.x) * u,
        z = A.z + (B.z - A.z) * u,
        y = A.y + (B.y - A.y) * u + s.arc * 4 * u * (1 - u);
      this.aim(s, u);
      const d = s.d,
        f = s.lit ? 'fire' : s.kind;
      if (s.lit) lit++;
      if (f === 'arrow' || f === 'fire' || f === 'bolt') {
        _q.setFromUnitVectors(Z, d);
        const k = (f === 'bolt' ? 1.15 : 1.1) * (1 + 0.9 * far);
        _m.compose(_p.set(x, y, z), _q, s.q ? _s.set(1.75, 1.75, 0.56) : _s.set(k * 0.85, k * 0.85, k * 0.72));
        (f === 'bolt' ? this.fly.bolt : this.fly.arrow).mat(_m, f === 'fire' ? 0.6 : 0);
        if (f !== 'fire') {
          const q = f === 'bolt' ? 1.5 : 0.95;
          P.put(
            x - d.x * q,
            y - d.y * q,
            z - d.z * q,
            f === 'bolt' ? 0.04 : 0.014 + 0.012 * far,
            3,
            0,
            0.8,
            0,
            0.62 * this.li,
            0.6 * this.li,
            0.55 * this.li,
            0.42 + 0.22 * far,
            d.x,
            d.y,
            d.z,
            q * (1 + 0.8 * far),
          );
        } else {
          P.put(x, y - 0.06, z, 0.2, 1, s.sd, 0, 0, 1, 1, 1, 1);
          P.put(x, y, z, 0.95, 0, 0, 0, 0, 1.2, 0.45, 0.1, 0.6);
          P.put(x - d.x * 0.7, y - d.y * 0.7, z - d.z * 0.7, 0.05, 3, 0, 0, 0, 1.8, 0.6, 0.12, 0.6, d.x, d.y, d.z, 0.7);
          if (rnd() < dt * 22) this.p(2, x, y, z, 0.05, 0.22, 0.8, 0.14, 0.12, 0.11, 0.35, 0, 0.3, 0, 0, 1);
          L.push([x, y, z, 0.45]);
        }
      } else {
        this.fly[s.ball ? 'ball' : f === 'pot' ? 'pot' : 'stone'].at(x, y, z, this.t * 6 + s.sd * 9, s.sd * 6, this.t * 3, 1);
        if (s.ball) {
          if (rnd() < dt * 26) this.p(2, x, y, z, 0.06, 0.26, 0.6, 0.62, 0.6, 0.57, 0.3, 0, 0, 0, 0, 1);
        } else if (f === 'pot') {
          P.put(x, y + 0.08, z, 0.34, 1, s.sd, 0, 0, 1, 1, 1, 1);
          P.put(x, y, z, 1.3, 0, 0, 0, 0, 1.2, 0.45, 0.1, 0.7);
          L.push([x, y, z, 0.7]);
          if (rnd() < dt * 30) this.p(2, x, y + 0.1, z, 0.08, 0.34, 0.9, 0.12, 0.1, 0.09, 0.45, 0, 0.4, 0, 0, 1);
        } else if (rnd() < dt * 26) this.p(2, x, y, z, 0.14, 0.4, 0.7, 0.55, 0.47, 0.36, 0.28, 0, 0, 0, 0, 1);
      }
    }
    // fires on the ground, on wood and on machines
    this.burnN = lit;
    for (const f of b.fires) {
      const left = f.until - now;
      if (left <= 0 || f.by === 'fire ditch') continue;
      let s = this.fire.get(f);
      if (!s) {
        s = { r: rnd(), a: 0, n: 0 };
        this.fire.set(f, s);
      }
      s.a = Math.min(1, s.a + dt * 1.6);
      s.seen = this.t;
      const x = f.p.x,
        z = f.p.z !== undefined ? f.p.z : f.p.y,
        y = f.p.z !== undefined ? f.p.y : (f.h ?? f.y ?? this.h(x, z)),
        r = f.r || 0.6,
        k = s.a * ss(0, 2.2, left),
        n = Math.min(16, 2 + Math.round(r * r * 4.2));
      if (!s.m) {
        s.m = 1;
        this.marks.put(x, this.h(x, z), z, r * 1.3, 0, 0.9);
        if (y < this.h(x, z) + 0.5) this.scar(1, x, z, r * 1.3, 0.8);
      }
      for (let i = 0; i < n; i++) {
        const a = i * 2.39996 + s.r * 6,
          q = Math.sqrt((i + 0.4) / n) * r * 0.92,
          sz =
            (0.42 + 0.34 * ((i * 0.618 + s.r) % 1)) *
            (1.05 - (0.35 * q) / r) *
            (0.55 + 0.45 * Math.min(1, r)) *
            (0.92 + 0.13 * Math.sin(this.t * 9 + i * 2.2));
        const fx = x + Math.sin(a) * q,
          fz = z + Math.cos(a) * q;
        P.put(fx, y - 0.05, fz, sz * k, 1, (i * 0.37 + s.r) % 1, 0, 0, 1, 1, 1, 1);
      }
      P.put(x, y + 0.5, z, r * 2.4 + 1.1, 0, 0, 0, 0, 1.1, 0.42, 0.1, 0.55 * k * (0.9 + 0.1 * Math.sin(this.t * 13 + s.r * 20)));
      s.n += dt * (2.2 + r * 2.6);
      while (s.n > 1) {
        s.n--;
        const a = rnd() * 6.28,
          q = rnd() * r * 0.7;
        this.p(
          2,
          x + Math.sin(a) * q,
          y + 0.7 + rnd() * 0.4,
          z + Math.cos(a) * q,
          0.25,
          rr(0.9, 1.6) * (0.6 + r * 0.35),
          rr(2.2, 3.8),
          0.075,
          0.068,
          0.065,
          0.52 * k,
          rr(0.15, 0.55),
          rr(0.8, 1.5),
          rr(-0.25, 0.1),
          0.12,
          0.25,
        );
        if (rnd() < 0.7)
          this.p(
            7,
            x + Math.sin(a) * q,
            y + 0.4,
            z + Math.cos(a) * q,
            0.022,
            0.01,
            rr(0.9, 1.8),
            3.4,
            1.2,
            0.25,
            1,
            rr(-0.4, 0.6),
            rr(0.9, 2),
            rr(-0.5, 0.4),
            0.3,
            0.2,
          );
      }
      L.push([x, y + 0.55, z, Math.min(1.9, 0.7 + r * 0.6) * k]);
    }
    for (const [f, s] of this.fire) if (s.seen !== this.t) this.fire.delete(f);
    this.glow = this.glow.filter((g) => g[4] > this.t);
    for (const g of this.glow) L.push([g[0], g[1], g[2], g[3] * Math.min(1, (g[4] - this.t) * 1.5)]);
    // stones and planks
    let w = 0;
    for (const c of this.ch) {
      if (c.wait > 0) {
        c.wait -= dt;
        if (c.lean) {
          const [ox, oy, oz, x0, y0, z0, lx, lz] = c.lean,
            al = ox * lx + oz * lz;
          c.a = (c.a || 0) + dt;
          const q = Math.min(0.42, 0.34 * c.a * c.a),
            s = Math.sin(q),
            k = Math.cos(q),
            d = oy * s + al * (k - 1);
          c.x = x0 + ox + lx * d;
          c.z = z0 + oz + lz * d;
          c.y = y0 + Math.max(0.1, oy * k - al * s - c.a * c.a * 0.1 * oy * 0.3);
          c.tilt = q;
          if (c.wait <= 0) {
            const wv = 0.68 * Math.min(1.1, c.a);
            c.vx = lx * wv * oy * 0.55 + rr(-0.5, 0.5);
            c.vz = lz * wv * oy * 0.55 + rr(-0.5, 0.5);
            c.vy = -0.3 - rnd() * 0.6;
            c.lx = lx;
            c.lz = lz;
            c.lean = null;
          }
        }
      } else if (!c.rest) {
        c.vy -= 8.2 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.z += c.vz * dt;
        c.rx += c.wx * dt;
        c.rz += c.wz * dt;
        const g = this.h(c.x, c.z) + Math.min(c.sx, c.sy, c.sz) * 0.32 * (c.wood ? 0.18 : c.k === 3 ? 0.08 : 1);
        if (c.y < g && c.vy < 0) {
          c.y = g;
          if (c.vy < -3.2 && c.sx * c.sy > 0.12 && rnd() < 0.35) this.dust(c.x, c.y, c.z, 1, 0.6, [0.58, 0.5, 0.39]);
          c.vy *= -0.24;
          c.vx *= 0.55;
          c.vz *= 0.55;
          c.wx *= 0.45;
          c.wz *= 0.45;
          if (Math.abs(c.vy) < 0.5) {
            c.rest = 1;
            if (c.wood) c.rx = Math.PI / 2 + rr(-0.1, 0.1);
            if (c.k === 3) c.rx = rr(-0.12, 0.12) + (Math.cos(c.rx) < 0 ? Math.PI : 0);
            if (c.k === 3) c.rz = rr(-0.12, 0.12);
          }
        }
      } else {
        c.stay -= dt;
        if (c.stay < 0) {
          c.y -= dt * 0.16;
          if (c.stay < -2.2) continue;
        }
      }
      if (c.tilt) {
        _q.setFromAxisAngle(_s.set(c.lean ? c.lean[7] : c.lz, 0, -(c.lean ? c.lean[6] : c.lx)), c.tilt);
        _e.set(c.rx, c.ry, c.rz, 'YXZ');
        _q.multiply(Q2.setFromEuler(_e));
        _m.compose(_p.set(c.x, c.y, c.z), _q, _s.set(c.sx, c.sy, c.sz));
        (c.wood ? this.wood : this.rocks[c.k]).mat(_m, c.char, c.ry, 0, c.c[0] * c.d, c.c[1] * c.d, c.c[2] * c.d);
      } else
        (c.wood ? this.wood : this.rocks[c.k]).at(
          c.x,
          c.y,
          c.z,
          c.rx,
          c.ry,
          c.rz,
          [c.sx, c.sy, c.sz],
          c.char,
          c.ry,
          0,
          c.c[0] * c.d,
          c.c[1] * c.d,
          c.c[2] * c.d,
        );
      this.ch[w++] = c;
    }
    this.ch.length = w;
    // soft pictures: dark ones first so that fire shines through
    const li = (this.li = U.uNight.value > 0.5 ? 0.35 : 1.6);
    for (let i = 0; i < MAXP; i++) {
      if (!this.live[i]) continue;
      const a = (this.age[i] += dt);
      if (a >= this.life[i]) {
        this.live[i] = 0;
        continue;
      }
      const e = Math.exp(-this.drag[i] * dt);
      this.vx[i] *= e;
      this.vz[i] *= e;
      this.vy[i] = this.vy[i] * e + this.grav[i] * dt;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.z[i] += this.vz[i] * dt;
      this.rot[i] += this.spin[i] * dt;
      if (this.k[i] === 2) this.show(i);
    }
    for (let i = 0; i < MAXP; i++) if (this.live[i] && this.k[i] !== 2) this.show(i);
    for (const [x, y, z, f, m] of this.bars) P.put(x, y, z, 0.55, 6, 0, f, 0, ...(m ? [0.2, 0.62, 0.3] : [0.85, 0.24, 0.1]), 1);
    this.bars.length = 0;
    P.end();
    for (const l of L) lamps.moving.push({ x: l[0] + this.off.x, y: l[1], z: l[2] + this.off.y, k: l[3] });
    for (const k in this.fly) this.fly[k].end();
    for (const r of this.rocks) r.end();
    this.wood.end();
    if (this.stDirty) {
      this.stDirty = 0;
      for (const s of this.st) {
        _q.setFromUnitVectors(Z, s.d);
        _m.compose(_p.set(s.x + s.d.x * 0.08, s.y + s.d.y * 0.08, s.z + s.d.z * 0.08), _q, _s.set(s.k * 0.75, s.k * 0.75, s.k * 0.62));
        this.stuck.mat(_m, 0, s.x);
      }
      this.stuck.end();
    }
  }
  show(i) {
    const k = this.k[i],
      u = this.age[i] / this.life[i],
      s = this.s0[i] + (this.s1[i] - this.s0[i]) * (k === 2 ? 1 - (1 - u) * (1 - u) : u);
    let a = this.a[i];
    if (k === 2) a *= Math.min(1, u * 9) * (1 - u * u);
    else if (k === 1) a *= Math.min(1, (1 - u) * 2.5);
    else if (k === 0) a *= (1 - u) * (1 - u);
    else a *= 1 - u * u;
    const f = k === 3 ? 0.035 : k === 4 ? 0.03 : 0;
    this.puffs.put(
      this.x[i],
      this.y[i],
      this.z[i],
      s,
      k,
      this.seed[i],
      u,
      this.rot[i],
      this.r[i],
      this.g_[i],
      this.b_[i],
      a,
      this.vx[i],
      this.vy[i],
      this.vz[i],
      f,
    );
  }
  aim(s, u) {
    const A = s.from,
      B = s.to,
      T = Math.max(0.05, s.t1 - s.t0);
    s.vx = (B.x - A.x) / T;
    s.vz = (B.z - A.z) / T;
    const vy = (B.y - A.y + s.arc * 4 * (1 - 2 * u)) / T;
    (s.d ??= new THREE.Vector3()).set(s.vx, vy, s.vz).normalize();
  }
}
// across and along
const ARROW = [1.1 * 0.85, 1.1 * 0.72],
  BOLT = [1.15 * 0.85, 1.15 * 0.72],
  QUARREL = [1.75, 0.56];
const Z = new THREE.Vector3(0, 0, 1),
  Q2 = new THREE.Quaternion();
Object.assign(Fx.prototype, { li: 1 });
