// The ground of the painted city blocks: carriageway, pavement, crossings, rails, squares and garden paths of every age, all in one drawing order.
//   s = new Street(scene)
//   s.set(b, { took, era, kind, stage, near, tint, x0, y0 }, land)   lays the ground of one block (docs/full/world.md 6.4: the outer ring of tiles is street)
//        stage 0 = marked out, 1 = built, 2 = rubble      near = bits: a block stands at left 1, right 2, above 4, below 8      x0 y0 = its first tile
//   s.drop(b)   s.clear()   s.show(lod)   lod(b) = 0 near, 1, 2 far, -1 out of sight. show() is cheap when nothing changed
//   m = new Marks(scene): the brush. m.show([{ x0, y0, c }], land)   c: 0 good, 1 bad, 2 taken away      m.hide()
// Lawns and yards are left open, so that the land itself is seen there with its seasons.
import * as THREE from 'three';
import { mat, U, DECL } from './gl.js';

const L = 17, // half-tile lines of a block
  NV = L * L,
  NEAR = 64 * 24; // numbers for the triangles of a whole block
export const KIND = { homes: 0, works: 1, market: 2, learning: 3, green: 4, port: 5, fort: 6 };
export const has_tile = (took, k) => !took || ((parseInt(took[k >> 2], 16) >> (k & 3)) & 1) === 1;

const VERT = 'vS=mt; vM=0.;';
const FRAG = `{ int bits=int(vS+.5); int era=bits&7,kind=(bits>>3)&7,stage=(bits>>6)&3; bool nl=(bits&256)!=0,nr=(bits&512)!=0,nu=(bits&1024)!=0,nd=(bits&2048)!=0;
  vec2 l=vUv,p=vW.xz,q=l-4.; float ex=min(l.x,8.-l.x),ey=min(l.y,8.-l.y),e=min(ex,ey),w=max(fwidth(l.x),fwidth(l.y)),fine=clamp(1.3-w*7.,0.,1.);
  bool jx=l.x<4.?nl:nr,jy=l.y<4.?nu:nd,joint=ex<ey?jx:jy; vec4 n=texture(uNa,p*.055),n2=texture(uNa,p*.19); vec4 co=texture(uPaint,vec3(p*(era<2?.36:.55),14.));
  float al2=max(abs(q.x),abs(q.y)); bool lot=e>=1.;
  // the edge of a city frays into the grass
  if(!joint&&e<.05+n2.r*.14) discard;
  float R=.62,road=1.-smoothstep(R-w*.5,R+w*.5,e),curb=(1.-smoothstep(.03,.045+w,abs(e-R)))*fine; vec3 stone=vC; vec2 bn=vec2(.5); float shine=0.;
  vec3 rd,pv; float joints=0.;
  if(era<2){ rd=mix(vec3(.205,.172,.13),vec3(.29,.248,.186),n2.g)*(co.b*2.); pv=rd*1.22; bn=co.rg; float gut=(1.-smoothstep(.05,.11+w,e))*fine; rd*=1.-.35*gut; }
  else if(era<3){ rd=mix(vec3(.125,.12,.115),vec3(.175,.165,.15),n2.g)*(co.b*2.); pv=stone*.95; bn=mix(vec2(.5),co.rg,road); }
  else { float t=era==3?.082:era==4?.060:era==5?.235:.33; rd=vec3(t)*(era<5?vec3(1.,1.,1.03):vec3(.94,1.,1.05))*(.80+.40*n.r)*(era<5?.86+.28*n2.b:1.); pv=era<5?stone*1.1:mix(stone,vec3(.46,.49,.51),.72); }
  if(era>1){ vec2 g=abs(fract(l*(era<5?2.:1.))-.5); joints=smoothstep(.46-w,.49,max(g.x,g.y))*fine*(era<5?.30:.45); pv*=(1.-joints)*(.90+.2*n2.g); if(era>4) rd*=1.-.35*smoothstep(.47-w,.495,abs(fract((ex<ey?l.y:l.x))-.5))*fine; }
  vec3 c=mix(pv,rd,road); c=mix(c,era<2?c*.75:stone*1.35,curb*(era<5?.8:.4));
  float along=ex<ey?l.y:l.x,o=max(ex,ey); vec3 line=vec3(0.); float paint=0.,glow=0.;
  if(road>.5&&e<R){ float s=ex<ey?ex:ey; bool corner=o<R;
    if(era==3||era==4){ if(!corner&&o>.74&&o<1.24) paint=step(.5,fract(s*4.1+.25))*fine; // crossings where the streets meet
      if(!corner&&o>1.5&&joint) paint=max(paint,(1.-smoothstep(.022,.03+w,s))*(era==4?1.:step(.42,fract(along*.85)))*fine); line=era==4&&s<.05?vec3(.52,.36,.06):vec3(.46,.46,.43); if(!corner&&o>1.28&&o<1.36) paint=max(paint,.9*fine); }
    if(era==2&&!corner&&o>.74&&o<1.2) { c=mix(c,stone*1.5,.55*step(.4,fract(o*6.))*fine); }
    float st=floor(((ex<ey?p.x:p.y)+4.)/8.); if((era==2||era==3)&&ex>=ey&&joint&&mod(st,3.)<.5){ float r=abs(s-.30); float rl=1.-smoothstep(.018,.028+w,min(abs(r-.13),1.)); c=mix(c,vec3(.33,.33,.35),rl*.9*max(fine,.25)); shine=rl*.5; }
    if(era>4){ float a1=1.-smoothstep(.018,.03+w,abs(s-.05)); if(!joint) a1=0.; float a2=corner?0.:(o>.8&&o<1.2)?step(.6,fract(s*5.))*.8:0.; glow=max(a1*step(.25,fract(along*.5-uTime*.12)),a2)*max(fine,.12); } }
  if(era>4) glow=max(glow,(1.-smoothstep(.012,.022+w,abs(e-R-.06)))*.8*max(fine,.12));
  c=mix(c,line*(.75+.4*n2.r),paint*.85);
  if(lot){ float in2=al2; bool open=false; vec3 g=pv;
    if(kind==0){ open=in2<1.75&&era<5; if(era>4&&in2<1.75) g=pv*.9; }
    else if(kind==1){ g=era<2?mix(vec3(.16,.12,.078),vec3(.24,.19,.125),n2.g):mix(vec3(.115,.11,.10),vec3(.20,.19,.175),n.g)*(era>4?1.7:1.); g*=1.-.5*smoothstep(.55,.72,n2.r*.6+n.b*.4); }
    else if(kind==2){ vec2 k=floor((q+3.)/1.); float ck=mod(k.x+k.y,2.); g=(era<2?pv*1.05:stone*1.25)*(ck>.5?1.08:.86); float rr=length(q); g=mix(g,vC*1.5,(1.-smoothstep(.06,.09+w,abs(rr-2.1)))*.7*fine); }
    else if(kind==3){ float pa=min(min(abs(q.x),abs(q.y)),abs(in2-2.55)); pa=min(pa,abs(length(q)-1.1)); open=pa>.30+.05*(n2.g-.5); g=era<3?mix(vec3(.25,.20,.13),vec3(.34,.28,.19),n2.g):pv*1.1; }
    else if(kind==4){ float r=length(q*vec2(1.,1.12)+(n.rg-.5)*.7),wv=.22*sin(q.y*1.3+vC.r*40.); float pa=min(abs(r-1.75),min(abs(q.x+wv)+step(r,1.7)*9.,abs(q.y+wv)+step(r,1.7)*9.)); bool pond=mod(floor(p.x/8.)+floor(p.y/8.)*3.,2.)<.5&&r<1.05;
      open=pa>.24&&!pond; g=mix(vec3(.27,.215,.14),vec3(.37,.305,.21),n2.g)*(era>4?1.25:1.); if(pond){ float d=r/1.05; g=mix(vec3(.02,.05,.055),stone*1.1,smoothstep(.86,.90,d)); if(d<.86) shine=.9; } }
    else if(kind==5){ if(era<3){ float pl=abs(fract(l.x*3.2)-.5); g=mix(vec3(.17,.125,.08),vec3(.26,.20,.135),fract(sin(floor(l.x*3.2)*12.9)*43.7))*(.85+.3*n2.g)*(1.-.6*smoothstep(.42,.48,pl)*fine); } else g=mix(vec3(.17),vec3(.26,.255,.24),n.g)*(era>4?1.3:1.)*(1.-joints*.7); }
    else { g=era<3?mix(vec3(.18,.14,.09),vec3(.26,.21,.14),n2.g):mix(vec3(.15,.15,.125),vec3(.22,.215,.18),n.g)*(era>4?1.3:1.); g*=1.-joints*.6; }
    if(stage==1&&open) discard; c=g; bn=mix(vec2(.5),bn,era<2&&kind==2?1.:0.); paint=0.; glow=0.; curb=0.; }
  vec3 soil=mix(vec3(.125,.086,.05),vec3(.235,.17,.10),n2.r*.6+n.b*.4)*(.7+.6*co.b);
  if(stage==0){ float k=lot?1.:.55+.25*n2.b; if(lot&&n2.g*.6+n.r*.4<.44) discard; c=mix(c,soil,k); glow*=.0; shine=0.; }
  if(stage==2){ c=mix(c*.55,mix(vec3(.045,.04,.036),vec3(.15,.13,.11),n2.r),lot?.85:.25+.5*smoothstep(.45,.6,n2.g)); glow*=0.; shine=0.; }
  if(uSnow>0.){ float sn=smoothstep(.62-uSnow*.62,.95-uSnow*.62,n2.r*.6+n.g*.4)*uSnow*(lot?.9:mix(.80,.30,road)); c=mix(c,mix(vec3(.40,.48,.62),vec3(.60,.63,.69),n.b),clamp(sn,0.,.92)); shine*=1.-sn; }
  a=c; em=vec3(0.); gloss=max(shine,uWet*(.25+.35*road)*smoothstep(.35,.6,n.a)); N=bend(N,bn*2.-1.,p,.6*fine);
  vec3 lc=uLamp.a>0.?mix(vec3(1.,.50,.19),lampCol(p),newLamp(p)):vec3(1.,.50,.19);
  if(stage==1){ vec2 f=ex<ey?vec2(ex,abs(q.y)):vec2(ey,abs(q.x)); float d1=length(f-vec2(.82,0.)),d2=length(f+vec2(.82,0.)); float po=exp(-d1*d1*.75)+(joint?exp(-d2*d2*.75):0.); em+=(a*.9+.012)*lc*po*uNight*2.6; em+=mix(vec3(.10,.75,.95),lc,.25)*glow*(.10+1.5*uNight); }
  if(uMap>0.){ a=mix(a,vec3(dot(a,vec3(.33)))*vec3(1.25,1.02,.74)+.05,uMap*.75); em*=1.-uMap; } }`;

export class Street {
  constructor(scene) {
    this.scene = scene;
    this.at = new Map(); // b -> { n: slot, near: Uint16 list, far }
    this.free = [];
    this.key = '';
    this.m = mat({ STREET: 1 }, { vert: VERT, frag: FRAG });
    Object.assign(this.m, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
    this.room(64);
  }
  // space for n blocks. What is laid already is taken along
  room(n) {
    const g = new THREE.BufferGeometry(),
      old = this.me?.geometry;
    for (const [k, z] of [
      ['position', 3],
      ['normal', 3],
      ['uv', 2],
      ['color', 3],
      ['mt', 1],
    ]) {
      const a = new Float32Array(n * NV * z);
      if (old) a.set(old.attributes[k].array);
      g.setAttribute(k, new THREE.BufferAttribute(a, z));
    }
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(n * NEAR), 1));
    g.setDrawRange(0, 0);
    for (let i = n - 1; i >= (this.cap || 0); i--) this.free.push(i);
    this.cap = n;
    this.key = '';
    if (this.me) {
      this.me.geometry = g;
      old.dispose();
    } else {
      this.me = new THREE.Mesh(g, this.m);
      this.me.frustumCulled = false;
      this.me.cast = 0;
      this.me.visible = false;
      this.scene.add(this.me);
    }
  }
  set(b, o, land) {
    let e = this.at.get(b);
    if (!e) {
      if (!this.free.length) this.room(this.cap * 2);
      this.at.set(b, (e = { n: this.free.pop() }));
    }
    const g = this.me.geometry.attributes,
      P = g.position.array,
      Q = g.normal.array,
      T = g.uv.array,
      C = g.color.array,
      M = g.mt.array,
      HF = land.HF,
      code = o.era | (KIND[o.kind] << 3) | (o.stage << 6) | (o.near << 8),
      h = [];
    for (let j = -1; j <= L; j++) for (let i = -1; i <= L; i++) h.push(land.y((o.x0 + HF) * 2 + i, (o.y0 + HF) * 2 + j));
    for (let j = 0, k = e.n * NV; j < L; j++)
      for (let i = 0; i < L; i++, k++) {
        const t = (j + 1) * (L + 2) + i + 1,
          nx = h[t - 1] - h[t + 1],
          nz = h[t - L - 2] - h[t + L + 2],
          len = Math.hypot(nx, 1, nz);
        P[k * 3] = o.x0 + i / 2;
        P[k * 3 + 1] = h[t] + 0.035;
        P[k * 3 + 2] = o.y0 + j / 2;
        Q[k * 3] = nx / len;
        Q[k * 3 + 1] = 1 / len;
        Q[k * 3 + 2] = nz / len;
        T[k * 2] = i / 2;
        T[k * 2 + 1] = j / 2;
        C.set(o.tint, k * 3);
        M[k] = code;
      }
    for (const a of Object.values(g)) {
      a.addUpdateRange(e.n * NV * a.itemSize, NV * a.itemSize);
      a.needsUpdate = true;
    }
    const quad = (l, i, j, s) => {
      const a = j * L + i,
        c = a + s * L;
      l.push(a, c, a + s, a + s, c, c + s);
    };
    e.near = [];
    e.far = [];
    for (let k = 0; k < 64; k++) {
      if (!has_tile(o.took, k)) continue;
      const i = (k & 7) * 2,
        j = (k >> 3) * 2;
      quad(e.far, i, j, 2);
      for (let v = 0; v < 4; v++) quad(e.near, i + (v & 1), j + (v >> 1), 1);
    }
    e.rev = this.rev = (this.rev || 0) + 1;
  }
  drop(b) {
    const e = this.at.get(b);
    if (!e) return;
    this.free.push(e.n);
    this.at.delete(b);
    this.key = '';
  }
  clear() {
    for (const b of [...this.at.keys()]) this.drop(b);
    this.me.visible = false;
  }
  show(lod) {
    let key = '';
    for (const [b, e] of this.at) key += (e.lod = lod(b)) + ',' + e.rev + ';';
    if (key === this.key) return;
    this.key = key;
    const g = this.me.geometry,
      I = g.index.array;
    let n = 0;
    for (const e of this.at.values()) {
      if (e.lod < 0) continue;
      const l = e.lod ? e.far : e.near,
        o = e.n * NV;
      for (let i = 0; i < l.length; i++) I[n++] = l[i] + o;
    }
    g.index.clearUpdateRanges();
    if (n) g.index.addUpdateRange(0, n);
    g.index.needsUpdate = true;
    g.setDrawRange(0, n);
    this.me.visible = n > 0;
  }
}

// ---------------------------------------------------------------- the brush
const MOST = 160; // blocks marked at once
export class Marks {
  constructor(scene) {
    const g = new THREE.BufferGeometry(),
      I = new Uint32Array(MOST * 64 * 6);
    for (let b = 0, n = 0; b < MOST; b++)
      for (let k = 0; k < 64; k++) {
        const a = b * 81 + (k >> 3) * 9 + (k & 7);
        I.set([a, a + 9, a + 1, a + 1, a + 9, a + 10], n++ * 6);
      }
    g.setIndex(new THREE.BufferAttribute(I, 1));
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOST * 243), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('at3', new THREE.BufferAttribute(new Float32Array(MOST * 243), 3).setUsage(THREE.DynamicDrawUsage));
    this.me = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        uniforms: U,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -12,
        vertexShader: 'in vec3 at3; out vec3 u; void main(){ u=at3; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
        fragmentShader:
          DECL +
          `in vec3 u; out vec4 o; void main(){ vec2 e2=min(u.xy,8.-u.xy); float e=min(e2.x,e2.y),w=max(fwidth(u.x),.001); int c=int(u.z+.5); vec3 k=c==0?vec3(.16,.62,.98):c==1?vec3(.95,.13,.07):c==3?vec3(.75,.95,.62):c==4?vec3(1.,.72,.12):vec3(1.,.55,.10);
          float rim=1.-smoothstep(.16,.16+w,abs(e-.18)),st=1.-smoothstep(1.,1.+w,e); float al=.20+.12*st+.62*rim;
          if(c==0){ vec2 h=abs(mod(u.xy-1.,3.)-1.5); al+=(1.-smoothstep(.03,.03+w,abs(max(h.x,h.y)-1.22)))*step(1.,e)*.35; } else al+=.26*smoothstep(.40,.46,abs(fract((u.x+u.y)*.5)-.5));
          if(c>2) al=.13+.30*(1.-smoothstep(.10,.10+w,abs(e-.35)));
          o=vec4(k*mix(1.15,.62,uNight),min(al,.92)); }`,
      }),
    );
    Object.assign(this.me, { frustumCulled: false, visible: false, renderOrder: 7, cast: 0 });
    scene.add(this.me);
  }
  show(list, land) {
    const g = this.me.geometry,
      P = g.attributes.position.array,
      T = g.attributes.at3.array,
      n = Math.min(MOST, list.length);
    for (let b = 0, k = 0; b < n; b++) {
      const { x0, y0, c } = list[b];
      for (let j = 0; j < 9; j++)
        for (let i = 0; i < 9; i++, k += 3) {
          P[k] = x0 + i;
          P[k + 1] = land.top(x0 + i, y0 + j) + 0.09;
          P[k + 2] = y0 + j;
          T[k] = i;
          T[k + 1] = j;
          T[k + 2] = c;
        }
    }
    for (const a of Object.values(g.attributes)) {
      a.clearUpdateRanges();
      if (n) a.addUpdateRange(0, n * 243);
      a.needsUpdate = true;
    }
    g.setDrawRange(0, n * 384);
    this.me.visible = n > 0;
  }
  hide() {
    this.me.visible = false;
  }
}
