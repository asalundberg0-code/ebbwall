// Buildings of the modern age, and the workbench that build_future.js and build_space.js use too.
//
// KIT[id] = { name, age, size:{w,d,h}, join?, big?, make(k, look) }. k = which variant (0, 1, 2 ...), look = { region, c1, c2, stone, roof }.
// make() -> { body, parts:[{ id, geo, at, axis, kind }], far, lights:[[x,y,z,strength]], smoke:[[x,y,z,size]] }. Same k and look, same building.
//
// Everything is drawn by ONE material: kitMat(). It is mat() of gl.js with extra surfaces (mt 16 and up: glass walls, windows that light up
// at night, neon, solar cells ...). Shapes of other kits (mt 0 to 14) look the same in it as in mat({}), so one material serves all kits.
// Plain mat({}) draws these buildings too, but without windows.
import * as THREE from 'three';
import { mat, U } from '../gl.js';
import { idx } from '../kit.js';
const PI = Math.PI;

// ---- surfaces. uv of window surfaces counts panes: one whole number is one window, up and along
export const S = {
  plain: 0, wood: 1, plaster: 3, stone: 4, tile: 5, cloth: 6, leaf: 7, soil: 8, metal: 9, rock: 10,
  glass: 16, holes: 17, ribbon: 18, fins: 19, shop: 20, neon: 21, solar: 22, slab: 23, ribs: 24, tar: 25,
  field: 26, arch: 27, screen: 28, boards: 29, hull: 30, water: 31, green: 32, hazard: 33, show: 34,
}; // prettier-ignore
export const VERT = 'if(mt>15.5){ vS=floor(mt+.5)+vS*.98; vM=0.; }';
export const FRAG = `
#define HS(p) fract(sin(dot(p,vec2(12.9898,78.233))+sd)*43758.5453)
#define BAR(x,lo,hi,e) mix(smoothstep((lo)-(e),(lo)+(e),x)*(1.-smoothstep((hi)-(e),(hi)+(e),x)),(hi)-(lo),clamp((e)*3.-.6,0.,1.))
  vec2 pw=max(fwidth(vUv)*.6,vec2(1e-4));
  if(vS>15.5){ float m=floor(vS),sd=fract(vS)*61.; vec3 V=normalize(cameraPosition-vW); vec2 c=floor(vUv),f=vUv-c,hh=vec2(vW.x-vW.z,vW.y); vec4 nz=texture(uNa,hh*.055+.13),n1=texture(uNa,vec2(vW.x+vW.z,vW.y+vW.x*.3)*.21); float st=texture(uNa,vec2(hh.x*.16,hh.y*.012)).g,side=1.-abs(N.y);
    float lost=clamp(max(pw.x,pw.y)*2.6-.5,0.,1.); vec3 paint=vec3(1.)+(nz.r-.5)*vec3(.34,.24,.10)+(n1.g-.5)*.22;
    if(m<20.5||(m>26.5&&m<29.5)){ float win=0.,lp=.44,big=0.; vec3 g=vec3(.050,.066,.078),wall=a*paint; wall*=1.-.26*smoothstep(.52,.76,st)*side;
      if(m<16.5){ win=BAR(f.x,.045,.955,pw.x)*BAR(f.y,.15,.975,pw.y); g=a; wall=a*.34+.012; big=1.; }
      else if(m<17.5||m>28.5){ win=BAR(f.x,.25,.75,pw.x)*BAR(f.y,.26,.80,pw.y); float fr=BAR(f.x,.19,.81,pw.x)*BAR(f.y,.18,.85,pw.y)-win; if(m>28.5){ float bd=fract(f.y*7.); wall*=mix(1.,.80+.24*smoothstep(0.,.22,bd),1.-clamp(pw.y*14.-1.,0.,1.)); wall=mix(wall,vec3(.66,.64,.58),fr*.9); } else wall=mix(wall,wall*1.32+.02,fr*.75); wall*=1.-.40*BAR(f.x,.19,.81,pw.x)*BAR(f.y,.06,.18,pw.y); }
      else if(m<18.5){ win=BAR(f.y,.36,.86,pw.y)*BAR(f.x,.03,.97,pw.x); big=.6; wall*=1.-.22*BAR(f.y,.25,.36,pw.y); }
      else if(m<19.5){ win=BAR(f.x,.13,.87,pw.x)*BAR(f.y,.09,.97,pw.y); g=a; wall=vec3(.60,.61,.60)*paint; big=1.; }
      else if(m<20.5){ win=BAR(f.x,.04,.96,pw.x)*BAR(f.y,.07,.84,pw.y); lp=.94; big=.5; }
      else if(m<27.5){ float ar=.58+1.05*sqrt(max(.0676-(f.x-.5)*(f.x-.5),0.)),ar2=.58+1.05*sqrt(max(.1156-(f.x-.5)*(f.x-.5),0.)); win=BAR(f.x,.24,.76,pw.x)*smoothstep(.14-pw.y,.14+pw.y,f.y)*(1.-smoothstep(ar-pw.y*2.,ar+pw.y*2.,f.y)); win=mix(win,.34,lost); float fr=BAR(f.x,.16,.84,pw.x)*smoothstep(.10,.12,f.y)*(1.-smoothstep(ar2-pw.y*2.,ar2+pw.y*2.,f.y))-win; wall=mix(wall,wall*1.30+.015,clamp(fr,0.,1.)*(1.-lost)*.8); }
      else { vec2 q=abs(fract(vUv*3.)-.5); float s8=min(max(q.x,q.y)*1.0,(q.x+q.y)*.72); win=mix(1.-smoothstep(.24,.30,s8),.42,clamp(max(pw.x,pw.y)*6.-.6,0.,1.)); win*=BAR(f.y,.05,.95,pw.y); lp=.62; g=vec3(.045,.032,.022); }
      float h1=HS(c+17.),h2=HS(c+5.); vec3 Nj=normalize(N+(vec3(HS(c),HS(c+3.1),HS(c+7.7))-.5)*.075*(1.-lost)*big),R=reflect(-V,Nj); R.y=abs(R.y)*.85+.05; float fr=mix(mix(.10,.36,big),1.,pow(1.-max(dot(V,Nj),0.),3.)); vec3 sk=skyCol(R,1.);
      vec3 room=g*(.75+.5*h1)*mix(1.,.42,big); if(big<.55&&m<28.||m>28.5) room=mix(room,vec3(.34,.30,.24),step(.72,h2)*(1.-lost)*.8); room*=1.-.55*smoothstep(.60,.86,f.y)*(1.-lost)*(1.-big);
      a=mix(wall,room,win); em+=sk*fr*win*mix(vec3(.9),g*2.1+.22,big)*(.72+.45*n1.r)*(1.-.62*uNight)*mix(.62,1.12,clamp(vLy*.05,0.,1.)); gloss=win*.7; N=normalize(mix(N,Nj,win));
      if(m<16.5||(m>18.5&&m<19.5)) lp*=.35+1.25*HS(vec2(c.y,floor(c.x/7.)));
      float on=mix(step(h1,lp),lp,lost); vec3 lc=mix(vec3(1.,.50,.17),mix(vec3(.62,.80,1.),vec3(1.,.70,.38),step(.55,h2)),big*step(.35,h2)); em+=lc*on*win*uNight*(.35+.65*uNight)*mix(3.1,2.1,big)*(.62+.38*f.y)*(.8+.4*h2)*(.75+.5*n1.b); }
    else if(m<21.5){ em+=a*(.22+2.3*uNight); a*=.75; }
    else if(m<22.5){ float l=BAR(f.x,.03,.97,pw.x)*BAR(f.y,.03,.97,pw.y); vec2 q=fract(vUv*vec2(4.)); float l2=mix(BAR(q.x,.05,.95,pw.x*4.)*BAR(q.y,.05,.95,pw.y*4.),1.,.72); a=mix(vec3(.42,.44,.45),vec3(.014,.030,.085)*l2*(.8+.4*n1.r),l); vec3 R=reflect(-V,N); R.y=abs(R.y); em+=skyCol(R,1.)*l*.16; gloss=.7*l; }
    else if(m<23.5){ a*=paint*(1.-.32*smoothstep(.50,.76,st)*side); a*=mix(.74,1.,BAR(f.x,.02,.98,pw.x)*BAR(f.y,.02,.98,pw.y)); a*=.96+.08*HS(c); }
    else if(m<24.5){ float r=sin(vUv.x*25.13)*(1.-clamp(pw.x*7.-.4,0.,1.)); a*=(.90+.16*r)*paint; a=mix(a,a*vec3(.72,.52,.40),smoothstep(.60,.80,nz.g)*.5); gloss=.22; }
    else if(m<25.5){ vec4 t=texture(uNa,vW.xz*.31),t2=texture(uNa,vW.xz*.045); a*=.72+.36*t.r+.30*(t2.g-.2); }
    else if(m<26.5){ vec2 h=vUv*vec2(1.,1.1547)*2.2,r=vec2(1.,1.7320508); h.y*=1.5; vec2 A=mod(h,r)-r*.5,B=mod(h-r*.5,r)-r*.5,G=dot(A,A)<dot(B,B)?A:B; G=abs(G); float e=.5-max(dot(G,normalize(r)),G.x),pp=fwidth(h.x)*.8,ln=1.-smoothstep(.030,.045+pp,e); ln=mix(ln,.30,clamp(pp*3.-.6,0.,1.)); float sw=.5+.5*sin(vW.y*2.2-uTime*1.6+vW.x*.4+vW.z*.4),dt=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584)))); float k=ln*.85+.16+.22*sw*sw; if(dt>k) discard; em+=a*(.45+.95*uNight)*(.4+.9*ln+.4*sw); a*=.5; }
    else if(m<30.5){ float sm=BAR(f.x,.018,.982,pw.x)*BAR(f.y,.018,.982,pw.y); a*=(.74+.14*HS(c))*(vec3(1.)+(paint-1.)*.8); a*=1.-.18*smoothstep(.54,.78,st)*side; a*=mix(.62,1.,sm); gloss=.30; vec3 R=reflect(-V,N); R.y=abs(R.y); em+=skyCol(R,0.)*pow(1.-max(dot(V,N),0.),3.)*.22; }
    else if(m<31.5){ vec2 r=(texture(uNa,vW.xz*.23+uTime*vec2(.012,.009)).rg-.5)*.22; vec3 R=reflect(-V,normalize(vec3(r.x,1.,r.y))); R.y=abs(R.y); em+=skyCol(R,1.)*.30+a*uNight*.7; gloss=.9; }
    else if(m<32.5){ vec4 t=texture(uNa,hh*.35+vW.z*.21); a*=mix(vec3(.45,.62,.60),vec3(1.45,1.30,.85),smoothstep(.30,.70,t.r))*(.80+.4*n1.g); wrap=.25; }
    else if(m<33.5){ a=mix(vec3(.030,.028,.026),a,mix(step(.5,fract((vUv.x+vUv.y)*2.)),.5,lost)); }
    else { vec2 q=floor(vUv*vec2(5.,5.)); float t=floor(uTime*.35+HS(vec2(3.,7.))*9.),h=fract(sin(dot(q+t*3.,vec2(41.3,17.7)))*4375.5),y=floor(vUv.y*5.); vec3 p1=.5+.5*cos(6.283*(vec3(0.,.33,.62)+fract(t*.381)+.18*sin(vUv.x*1.7+t)+.10*h)); vec3 pc=mix(a,p1,.45)*(.45+.75*smoothstep(-.3,.6,sin(vUv.x*1.3+t*2.+sin(vUv.y*2.1+uTime*.4)*1.4))); em+=pc*(.30+1.35*uNight)*mix(1.,.82+.18*step(.12,fract(vUv.y*10.)),1.-lost); a=pc*.25; }
    if(m<20.5||(m>21.5&&m<25.5)||(m>26.5&&m<31.)){ float gd=(1.-smoothstep(-.1,.8,vLy+(nz.b-.5)*.8))*side; a*=mix(vec3(1.),vec3(.62,.59,.52),gd*.75); }
  }
#if !defined(KIT)&&!defined(TREE)
  if(uSnow>0.&&vS<20.5||uSnow>0.&&vS>21.99&&vS<26.||uSnow>0.&&vS>26.99&&vS<33.9){ float sn=smoothstep(.45,.75,vN.y+(texture(uNa,vW.xz*.23+vW.y*.07).r-.5)*.55)*uSnow; a=mix(a,vec3(.62,.67,.76),sn*.94); em*=1.-sn; gloss*=1.-sn; }
#endif
`;
export const kitMat = (def = {}, o = {}) => mat(def, { ...o, vert: VERT + (o.vert || ''), frag: FRAG + (o.frag || '') });

// ---- colours
const tmp = new THREE.Color();
export const rgb = (c) => (Array.isArray(c) ? c : (tmp.set(c), [tmp.r, tmp.g, tmp.b]));
export const mix = (a, b, t) => {
  a = rgb(a);
  b = rgb(b);
  return a.map((v, i) => v + (b[i] - v) * t);
};
export const dim = (a, k) => rgb(a).map((v) => v * k);
const pal = (i) => {
  const v = U.uPal.value[i];
  return [v.x, v.y, v.z];
};

// ---- shapes of a floor plan: [x, z] going round so that walls face out
export const rect = (w, d, x = 0, z = 0) => [
  [x - w / 2, z + d / 2],
  [x + w / 2, z + d / 2],
  [x + w / 2, z - d / 2],
  [x - w / 2, z - d / 2],
];
export const ngon = (r, n, rz = r, o = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i + o) / n) * 2 * PI;
    return [Math.sin(a) * r, Math.cos(a) * rz];
  });
export const cham = (w, d, c) => [
  [-w / 2 + c, d / 2],
  [w / 2 - c, d / 2],
  [w / 2, d / 2 - c],
  [w / 2, -d / 2 + c],
  [w / 2 - c, -d / 2],
  [-w / 2 + c, -d / 2],
  [-w / 2, -d / 2 + c],
  [-w / 2, d / 2 - c],
];
export const lens = (w, d, n = 6) => {
  const o = [],
    f = (t) => [(t - 0.5) * w, Math.sin(t * PI) * d * 0.5];
  for (let i = 0; i < n; i++) o.push(f(i / n));
  for (let i = n; i > 0; i--) {
    const p = f(i / n);
    o.push([p[0], -p[1]]);
  }
  return o;
};

// ---- the workbench: every call lays down one solid; far away only the largest solids are kept
export class Bench {
  constructor(seed = 1) {
    this.seed = (seed * 7919 + 13) % 2147483647 || 1;
    for (let i = 0; i < 4; i++) this.r();
    this.list = [];
    this.parts = [];
    this.lights = [];
    this.smoke = [];
    this.M = new THREE.Matrix4();
    this.low = 0;
  }
  r() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }
  pick(l) {
    return l[Math.floor(this.r() * l.length)];
  }
  // do something moved and turned
  at(x, y, z, ry, f, rx = 0, rz = 0) {
    const o = this.M;
    this.M = o.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z));
    f(this);
    this.M = o;
    return this;
  }
  // a thing that moves: built round its own turning point
  part(id, kind, at, axis, f) {
    const L = this.list,
      o = this.M,
      w = new THREE.Vector3(...at).applyMatrix4(o);
    this.list = [];
    this.M = new THREE.Matrix4();
    f(this);
    this.parts.push({ id, kind, at: w.toArray(), axis, list: this.list });
    this.list = L;
    this.M = o;
    return this;
  }
  lamp(x, y, z, k = 1) {
    const w = new THREE.Vector3(x, y, z).applyMatrix4(this.M);
    this.lights.push([w.x, w.y, w.z, k]);
    return this;
  }
  puff(x, y, z, s = 1) {
    const w = new THREE.Vector3(x, y, z).applyMatrix4(this.M);
    this.smoke.push([w.x, w.y, w.z, s]);
    return this;
  }
  // solid(f, col, mt): f(tri, low) gives triangles; it is run again with low = 1 for the far picture
  solid(f, c, m = 0) {
    const M = this.M.clone(),
      NM = new THREE.Matrix3().getNormalMatrix(M),
      col = rgb(c),
      j = 1 + (this.r() - 0.5) * 0.08,
      s0 = this.seed,
      a = new THREE.Vector3(),
      b = new THREE.Vector3(),
      q = new THREE.Vector3(),
      n = new THREE.Vector3();
    const run = (low) => {
      const o = { p: [], n: [], u: [], c: [], m: [], area: 0 };
      this.seed = s0;
      f((P, uv, nr, cc, mm) => {
        a.fromArray(P[1]).sub(q.fromArray(P[0]));
        b.fromArray(P[2]).sub(q);
        a.cross(b);
        const A = a.length() / 2;
        if (A < 1e-7) return;
        o.area += A;
        a.normalize();
        const C = cc || col,
          mt = mm ?? m;
        for (let i = 0; i < 3; i++) {
          q.fromArray(P[i]).applyMatrix4(M);
          o.p.push(q.x, q.y, q.z);
          n.copy(nr ? n.fromArray(nr[i]) : a)
            .applyMatrix3(NM)
            .normalize();
          o.n.push(n.x, n.y, n.z);
          const w = mt > 15 || mt === 11 ? uv?.[i] : null;
          o.u.push(w ? w[0] : 0, w ? w[1] : 0);
          o.c.push(C[0] * j, C[1] * j, C[2] * j);
          o.m.push(mt);
        }
      }, low);
      return o;
    };
    const near = run(0);
    near.far = () => run(1);
    this.list.push(near);
    return this;
  }
  // rings of a plan, one above another. ring = [y, scale x, scale z, turn, move x, move z]. Windows: pw wide, fh high. top: colour of the lid or 0
  loft(plan, rings, c, m = 0, o = {}) {
    const { pw = 1, fh = 1, top = c, tm = m >= 16 ? S.slab : m, sm = 0, y = 0 } = o,
      N = plan.length,
      len = plan.map((p, i) => Math.hypot(plan[(i + 1) % N][0] - p[0], plan[(i + 1) % N][1] - p[1])),
      W = m >= 16 && ![21, 23, 24, 25, 26, 30, 31, 32, 33].includes(m),
      u0 = [0];
    if (sm && W) {
      const T = len.reduce((a, b) => a + b, 0),
        k = Math.max(3, Math.round(T / pw)) / T;
      len.forEach((l) => u0.push(u0[u0.length - 1] + l * k));
    } else len.forEach((l) => u0.push(u0[u0.length - 1] + (W ? Math.max(1, Math.round(l / pw)) : l / pw)));
    const y0 = rings[0][0],
      y1 = rings[rings.length - 1][0],
      vk = W ? Math.max(1, Math.round(Math.abs(y1 - y0) / fh)) / (y1 - y0 || 1) : 1 / fh,
      off = Math.floor(this.r() * 40),
      tc = top && rgb(top);
    return this.solid(
      (tri, low) => {
        const R = low && rings.length > 3 && !o.keep ? [rings[0], rings[Math.floor(rings.length / 2)], rings[rings.length - 1]] : rings,
          st = low && N >= 8 ? 2 : 1;
        const P = (i, r) => {
          const p = plan[i % N],
            [yy, sx = 1, sz = sx, t = 0, mx = 0, mz = 0] = r,
            x = p[0] * sx,
            z = p[1] * sz,
            C = Math.cos(t),
            s = Math.sin(t);
          return [x * C + z * s + mx, yy + y, -x * s + z * C + mz];
        };
        const nr = (i, k) => {
          const a = P(i, R[k]),
            b = P((i + st) % N, R[k]),
            z = P((i - st + N) % N, R[k]),
            dx = b[0] - z[0],
            dz = b[2] - z[2],
            k0 = R[Math.max(0, k - 1)],
            k1 = R[Math.min(R.length - 1, k + 1)],
            g = P(i, k0),
            h = P(i, k1),
            dy = h[1] - g[1] || 1e-3,
            l = Math.hypot(dx, dz) || 1,
            nx = -dz / l,
            nz = dx / l;
          void a;
          return [nx, -((h[0] - g[0]) * nx + (h[2] - g[2]) * nz) / dy, nz];
        };
        const thin = low && y1 - y0 < 0.25 && top; // seen from far above, a thin slab is only its top
        for (let k = 0; k + 1 < R.length && !thin; k++)
          for (let i = 0; i < N; i += st) {
            const j = i + st,
              a = P(i, R[k]),
              b = P(j, R[k]),
              e = P(j, R[k + 1]),
              d = P(i, R[k + 1]),
              ua = u0[i] + off,
              ub = u0[Math.min(j, N)] + off,
              va = (R[k][0] - y0) * vk + off,
              vb = (R[k + 1][0] - y0) * vk + off;
            const na = sm ? [nr(i, k), nr(j % N, k), nr(j % N, k + 1), nr(i, k + 1)] : 0;
            tri(
              [a, b, e],
              [
                [ua, va],
                [ub, va],
                [ub, vb],
              ],
              na && [na[0], na[1], na[2]],
            );
            tri(
              [a, e, d],
              [
                [ua, va],
                [ub, vb],
                [ua, vb],
              ],
              na && [na[0], na[2], na[3]],
            );
          }
        if (top) {
          const r = R[R.length - 1],
            q = plan.map((_, i) => P(i, r)).filter((_, i) => i % st === 0);
          for (let i = 1; i + 1 < q.length; i++) {
            const t = [q[0], q[i], q[i + 1]];
            tri(
              t,
              t.map((p) => [p[0], p[2]]),
              0,
              tc,
              tm,
            );
          }
        }
        if (o.under) {
          const r = R[0],
            q = plan.map((_, i) => P(i, r));
          for (let i = 1; i + 1 < q.length; i++) {
            const t = [q[0], q[i + 1], q[i]];
            tri(
              t,
              t.map((p) => [p[0], p[2]]),
              0,
              0,
              S.plain,
            );
          }
        }
      },
      c,
      m,
    );
  }
  pr(plan, y, h, c, m, o) {
    return this.loft(plan, [[y], [y + h]], c, m, o);
  }
  box(w, h, d, c, m = 0, x = 0, y = 0, z = 0, o = {}) {
    return this.pr(rect(w, d, x, z), y, h, c, m, o);
  }
  // turned on a wheel: prof = [[r, y] ...] from below up. sm 1 = round in height too
  lathe(prof, n, c, m = 0, x = 0, y = 0, z = 0, o = {}) {
    const { nu = n, nv = prof.length - 1, sm = 0 } = o,
      off = Math.floor(this.r() * 40),
      W = m >= 16,
      R0 = Math.max(...prof.map((p) => p[0])),
      wu = W && ![21, 23, 24, 25, 26, 30, 31, 32, 33].includes(m);
    return this.solid(
      (tri, low) => {
        const k = low ? Math.max(5, Math.min(7, n)) : n,
          pf = low && prof.length > 4 ? prof.filter((_, i) => i % 2 === 0 || i === prof.length - 1) : prof,
          sl = pf.map((p, i) => {
            const a = pf[Math.max(0, i - 1)],
              b = pf[Math.min(pf.length - 1, i + 1)],
              l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
          });
        let v = 0;
        for (let j = 0; j + 1 < pf.length; j++) {
          const [r0, y0] = pf[j],
            [r1, y1] = pf[j + 1],
            l = Math.hypot(r1 - r0, y1 - y0) || 1,
            s = [(y1 - y0) / l, -(r1 - r0) / l],
            dv = wu ? nv / (pf.length - 1) : l * (o.vs || 1);
          for (let i = 0; i < k; i++) {
            const A = (i / k) * 2 * PI,
              B = ((i + 1) / k) * 2 * PI,
              pt = (a, r, h) => [x + Math.sin(a) * r, y + h, z + Math.cos(a) * r],
              nn = (a, q) => [Math.sin(a) * q[0], q[1], Math.cos(a) * q[0]],
              uu = (t) => off + (wu ? (t * nu) / k : (t / k) * 2 * PI * R0 * (o.us || 1)),
              s0 = sm ? sl[j] : s,
              s1 = sm ? sl[j + 1] : s;
            const a = pt(A, r0, y0),
              b = pt(B, r0, y0),
              e = pt(B, r1, y1),
              d = pt(A, r1, y1),
              ua = uu(i),
              ub = uu(i + 1),
              va = off + v,
              vb = va + dv;
            if (r0 > 1e-4)
              tri(
                [a, b, e],
                [
                  [ua, va],
                  [ub, va],
                  [ub, vb],
                ],
                [nn(A, s0), nn(B, s0), nn(B, s1)],
              );
            if (r1 > 1e-4)
              tri(
                [a, e, d],
                [
                  [ua, va],
                  [ub, vb],
                  [ua, vb],
                ],
                [nn(A, s0), nn(B, s1), nn(A, s1)],
              );
          }
          v += dv;
        }
      },
      c,
      m,
    );
  }
  cyl(r0, r1, h, n, c, m, x = 0, y = 0, z = 0, o = {}) {
    return this.lathe(
      r1 > 0.001 && o.top !== 0
        ? [
            [r0, 0],
            [r1, h],
            [0, h],
          ]
        : [
            [r0, 0],
            [r1, h],
          ],
      n,
      c,
      m,
      x,
      y,
      z,
      { nv: o.nv || 1, ...o },
    );
  }
  dome(r, h, n, rows, c, m, x = 0, y = 0, z = 0, o = {}) {
    const p = [];
    for (let i = 0; i <= rows; i++) {
      const a = (i / rows) * (PI / 2);
      p.push([Math.cos(a) * r, Math.sin(a) * h]);
    }
    return this.lathe(p, n, c, m, x, y, z, { sm: 1, nv: rows, ...o });
  }
  ball(r, n, rows, c, m, x = 0, y = 0, z = 0, o = {}) {
    const p = [];
    for (let i = 0; i <= rows; i++) {
      const a = (i / rows - 0.5) * PI;
      p.push([Math.cos(a) * r, Math.sin(a) * r * (o.sy || 1)]);
    }
    return this.lathe(p, n, c, m, x, y, z, { sm: 1, nv: rows, ...o });
  }
  // a ring lying flat (rx tips it): R = its radius, r = thickness
  ring(R, r, n, c, m, x = 0, y = 0, z = 0, o = {}) {
    const k = o.k || 4,
      p = [];
    for (let i = 0; i <= k; i++) {
      const a = (i / k) * 2 * PI + PI / k;
      p.push([R + Math.cos(a) * r, Math.sin(a) * r * (o.sy || 1)]);
    }
    return this.lathe(p, n, c, m, x, y, z, o);
  }
  // a bar between two points
  rod(p, q, r, c, m = 0, n = 4, r1 = r, cap = 1) {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
      L = Math.hypot(...d),
      o = this.M,
      u = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d).normalize());
    this.M = o.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...p), u, new THREE.Vector3(1, 1, 1)));
    this.cyl(r, r1, L, n, c, m, 0, 0, 0, { top: cap ? undefined : 0 });
    this.M = o;
    return this;
  }
  line(l, r, c, m = 0, n = 4) {
    for (let i = 0; i + 1 < l.length; i++) this.rod(l[i], l[i + 1], r, c, m, n, r, i + 2 === l.length);
    return this;
  }
  // a roof with its ridge along x: w long, d deep, h high, ov = how far the eaves reach out. walls = [colour, surface] of the gable ends
  gable(w, d, h, y, c, m, o = {}) {
    const { x = 0, z = 0, ov = 0.15, t = 0.1, ends, one = 0, ow = 0.08 } = o,
      D = d / 2 + ov,
      L = w / 2 + ow,
      k = h / (d / 2),
      e = -ov * k,
      ec = ends && rgb(ends[0]);
    return this.solid(
      (tri) => {
        const Q = (a, b, e2, g, cc, mm) => {
          const uv = [a, b, e2, g].map((p) => [p[0] + p[2] * 0.01, Math.hypot(p[1], p[2])]);
          tri([a, b, e2], [uv[0], uv[1], uv[2]], 0, cc, mm);
          tri([a, e2, g], [uv[0], uv[2], uv[3]], 0, cc, mm);
        };
        const X0 = x - L,
          X1 = x + L,
          rz = one ? z - D : z,
          hh = one ? h * 2 : h;
        Q([X0, y + e + t, z + D], [X1, y + e + t, z + D], [X1, y + hh + t, rz], [X0, y + hh + t, rz]);
        if (!one) Q([X1, y + e + t, z - D], [X0, y + e + t, z - D], [X0, y + h + t, z], [X1, y + h + t, z]);
        for (const s of [1, -1]) {
          if (one && s < 0) continue;
          const A = [X0, y + e, z + D * s],
            B = [X1, y + e, z + D * s],
            C = [X1, y + e + t, z + D * s],
            E = [X0, y + e + t, z + D * s];
          s > 0 ? Q(A, B, C, E) : Q(B, A, E, C);
        }
        for (const s of [1, -1]) {
          const X = s > 0 ? X1 : X0,
            f = [
              [X, y + e, z + D],
              [X, y + (one ? hh : h), rz],
              [X, y + (one ? hh : h) + t, rz],
              [X, y + e + t, z + D],
            ];
          s > 0 ? Q(...f) : Q(f[3], f[2], f[1], f[0]);
          if (!one) {
            const g = f.map((p) => [p[0], p[1], 2 * z - p[2]]);
            s < 0 ? Q(...g) : Q(g[3], g[2], g[1], g[0]);
          }
        }
        if (ends)
          for (const s of [1, -1]) {
            const X = x + (s * w) / 2,
              a = [X, y, z + d / 2],
              b = [X, y, z - d / 2],
              c2 = [X, y + (one ? hh : h), one ? z - d / 2 : z];
            const t3 = s > 0 ? [a, b, c2] : [b, a, c2];
            tri(
              t3,
              t3.map((p) => [p[2], p[1]]),
              0,
              ec,
              ends[1],
            );
          }
        if (ends && one)
          Q([x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2], [x - w / 2, y + hh, z - d / 2], [x + w / 2, y + hh, z - d / 2], ec, ends[1]);
      },
      c,
      m,
    );
  }
  // half a barrel: span along x, long along z
  vault(w, d, h, n, y, c, m, o = {}) {
    const { x = 0, z = 0, ends, pw = 1, a0 = 0 } = o,
      f = (i) => {
        const a = a0 + (i / n) * (PI - 2 * a0),
          b = Math.sin(a0);
        return [x - (Math.cos(a) / Math.cos(a0)) * (w / 2), y + ((Math.sin(a) - b) / (1 - b)) * h, Math.cos(a), Math.sin(a)];
      },
      ny = Math.max(1, Math.round(d / pw)),
      ec = ends && rgb(ends[0]);
    return this.solid(
      (tri, low) => {
        const st = low ? Math.max(1, Math.floor(n / 4)) : 1;
        for (let i = 0; i < n; i += st) {
          const p = f(i),
            q = f(Math.min(n, i + st)),
            A = [p[0], p[1], z + d / 2],
            B = [q[0], q[1], z + d / 2],
            C = [q[0], q[1], z - d / 2],
            D = [p[0], p[1], z - d / 2],
            na = [-p[2] / (w / 2), p[3] / h, 0],
            nb = [-q[2] / (w / 2), q[3] / h, 0];
          tri(
            [A, B, C],
            [
              [i, 0],
              [i + st, 0],
              [i + st, ny],
            ],
            [na, nb, nb],
          );
          tri(
            [A, C, D],
            [
              [i, 0],
              [i + st, ny],
              [i, ny],
            ],
            [na, nb, na],
          );
        }
        if (ends)
          for (const s of [1, -1])
            for (let i = 0; i < n; i += st) {
              const p = f(i),
                q = f(Math.min(n, i + st)),
                Z = z + (s * d) / 2,
                k = [
                  [x, y, Z],
                  [q[0], q[1], Z],
                  [p[0], p[1], Z],
                ];
              if (s < 0) k.reverse();
              tri(
                k,
                k.map((v) => [v[0] / pw + 20, (v[1] - y) / (o.fh || 1)]),
                0,
                ec,
                ends[1],
              );
            }
      },
      c,
      m,
    );
  }
  // a thin sheet seen from both sides
  sheet(a, b, c0, d, c, m, uv = [1, 1]) {
    const q = [
      [0, 0],
      [uv[0], 0],
      [uv[0], uv[1]],
      [0, uv[1]],
    ];
    return this.solid(
      (tri) => {
        tri([a, b, c0], [q[0], q[1], q[2]]);
        tri([a, c0, d], [q[0], q[2], q[3]]);
        tri([b, a, d], [q[1], q[0], q[3]]);
        tri([b, d, c0], [q[1], q[3], q[2]]);
      },
      c,
      m,
    );
  }
  done() {
    const geo = (L) => {
      const g = new THREE.BufferGeometry(),
        n = L.reduce((a, q) => a + q.m.length, 0),
        at = { p: ['position', 3], n: ['normal', 3], u: ['uv', 2], c: ['color', 3], m: ['mt', 1] };
      for (const k in at) {
        const f = new Float32Array(n * at[k][1]);
        let i = 0;
        for (const q of L) {
          f.set(q[k], i);
          i += q[k].length;
        }
        g.setAttribute(at[k][0], new THREE.BufferAttribute(f, at[k][1]));
      }
      g.computeBoundingSphere();
      g.computeBoundingBox();
      return g;
    };
    const all = [...this.list],
      tris = (q) => q.m.length / 3;
    let total = this.list.reduce((a, q) => a + tris(q), 0);
    for (const p of this.parts)
      for (const q of p.list) {
        total += tris(q);
        all.push({
          ...q,
          hidden: 0,
          p: q.p.map((v, i) => v + p.at[i % 3]),
          far: () => {
            const o = q.far();
            for (let i = 0; i < o.p.length; i++) o.p[i] += p.at[i % 3];
            return o;
          },
        });
      }
    let room = Math.max(150, Math.floor(total / 10)); // the far picture of a small building may be as heavy as that of any building (150)
    // what stands high makes the skyline: it goes before what lies flat
    for (const q of all) {
      let y = 0;
      for (let i = 1; i < q.p.length; i += 3) if (q.p[i] > y) y = q.p[i];
      q.rank = q.area * (0.35 + y);
    }
    const F = [];
    for (const q of all.sort((a, b) => b.rank - a.rank)) {
      if (room < 4) break;
      if (q.m.length / 3 > room * 6) continue;
      const o = q.far(),
        t = tris(o);
      if (t <= room) {
        F.push(o);
        room -= t;
      }
    }
    const out = {
      body: geo(this.list),
      parts: this.parts.map((p) => ({ id: p.id, geo: geo(p.list), at: p.at, axis: p.axis, kind: p.kind })),
      far: geo(F),
      tris: total,
    };
    if (this.lights.length) out.lights = this.lights;
    if (this.smoke.length) out.smoke = this.smoke;
    return out;
  }
}

// ---- the eight regional looks. The same plan is built differently in each: walls, windows, roof, the top of a tower, plants
export const REGIONS = {
  mountain: { walls: ['#9c9a94', '#7f8488', '#b3a48d'], win: 17, base: ['#8a8883', S.stone], trim: '#4e4438', glass: '#28404e', fin: 16, roof: 'steep', rc: '#56636e', rm: S.tile, tree: 'fir', plan: 'cut', top: 'peak', glow: '#ffb35c' },
  coast: { walls: ['#d6cfbf', '#cbbfa8', '#b3c4c8'], win: 17, base: ['#d9d0ba', S.plaster], trim: '#44738a', glass: '#3f7482', fin: 19, roof: 'deck', rc: '#c8683f', rm: S.tile, tree: 'broad', plan: 'lens', top: 'sail', glow: '#58d8e8' },
  forest: { walls: ['#9a6f45', '#7e5a3a', '#b48a58'], win: 29, base: ['#6f7466', S.stone], trim: '#4a3a28', glass: '#3c524a', fin: 16, roof: 'green', rc: '#4c6436', rm: S.green, tree: 'broad', plan: 'step', top: 'garden', glow: '#a8f070' },
  plains: { walls: ['#a9805e', '#bda380', '#94634c'], win: 18, base: ['#a5795a', S.stone], trim: '#6b4a30', glass: '#4b5f60', fin: 18, roof: 'eaves', rc: '#8d5a3a', rm: S.tile, tree: 'broad', plan: 'slab', top: 'brim', glow: '#ffc84a' },
  desert: { walls: ['#c9ae86', '#b99870', '#d3c2a2'], win: 27, base: ['#c39a68', S.plaster], trim: '#8c5a34', glass: '#7a5a30', fin: 28, roof: 'dome', rc: '#e0cfa6', rm: S.plaster, tree: 'palm', plan: 'round', top: 'dome', glow: '#ff9a4a' },
  north: { walls: ['#8f4538', '#40617a', '#b8984e'], win: 29, base: ['#7d8288', S.stone], trim: '#e6e4dc', glass: '#3d5a74', fin: 19, roof: 'steep', rc: '#3f464e', rm: S.ribs, tree: 'fir', plan: 'rect', top: 'wedge', glow: '#7ce8ff' },
  empire: { walls: ['#c8bda6', '#bcae92', '#d0c8b8'], win: 27, base: ['#c9b893', S.stone], trim: '#b08a3c', glass: '#46505c', fin: 27, roof: 'hip', rc: '#5f8f7e', rm: S.tile, tree: 'cypress', plan: 'steps', top: 'spire', glow: '#ffd98a' },
  inventors: { walls: ['#9c4f3a', '#87604a', '#6f7a78'], win: 17, base: ['#6c5448', S.stone], trim: '#b4622e', glass: '#4a6a62', fin: 16, roof: 'saw', rc: '#4f8f7c', rm: S.ribs, tree: 'broad', plan: 'frame', top: 'mast', glow: '#ff7a3c' },
}; // prettier-ignore
export const region = (l = {}) => (REGIONS[l.region] ? l.region : 'plains');
const WHITE = '#c2c5c0';
// what a building needs to know about where and when it stands
export function style(look = {}, age = 'modern', k = 0) {
  const reg = region(look),
    R = REGIONS[reg],
    i = idx(look),
    late = age !== 'modern',
    t = age === 'future' ? 0.36 : age === 'space' ? 0.42 : 0;
  const walls = R.walls.map((c, j) => mix(c, j === 1 && late ? '#cfd6d8' : WHITE, t * (j === 2 ? 0.8 : 1)));
  return {
    ...R, reg, age, late, look, c1: pal(i.c1), c2: pal(i.c2), walls, wall: walls[k % 3], wm: late ? S.hull : R.win === S.boards ? S.boards : S.plaster,
    win: late ? (reg === 'desert' || reg === 'empire' ? S.arch : reg === 'north' || reg === 'mountain' ? S.holes : S.ribbon) : R.win,
    base: late ? [mix(R.base[0], '#c4c9ca', 0.45), S.slab] : look.stone ? [pal(i.stone), S.stone] : R.base,
    glass: rgb(late ? mix(R.glass, age === 'space' ? '#5a7f9a' : '#7fb2bd', 0.35) : R.glass), fin: R.fin === 27 || R.fin === 28 ? (late ? S.fins : R.fin) : late ? S.fins : R.fin,
    trim: rgb(late ? mix(R.trim, '#8b979c', 0.35) : R.trim), rc: look.roof && !late && R.rm === S.tile ? pal(i.roof) : late ? mix(R.rc, WHITE, 0.24) : rgb(R.rc), rm: late && R.rm !== S.green ? S.hull : R.rm,
    glow: rgb(R.glow), pave: late ? mix(R.base[0], '#83888a', 0.6) : mix(R.base[0], '#a9a7a0', 0.6), hull: mix(R.walls[2], '#f0f1ee', 0.8), dark: rgb('#33393d'), steel: rgb('#8d979c'), white: late ? mix('#bdc1bd', R.walls[0], 0.16) : rgb('#dedcd2'), tint: mix(R.rc, '#c4c4ba', 0.22),
  }; // prettier-ignore
}

// ---- things that stand on and round buildings
export const door = (b, s, x, z, w = 0.42, h = 0.72) => {
  b.box(w + 0.14, h + 0.1, 0.06, s.trim, 0, x, 0.06, z + 0.02);
  b.box(w, h, 0.05, s.late ? s.glass : dim(s.trim, 0.55), s.late ? S.metal : S.wood, x, 0.06, z + 0.045);
};
export const entry = (b, s, x, z, w = 1.4, h = 1) => {
  b.box(w, h, 0.1, s.white, S.shop, x, 0.06, z + 0.05, { pw: w / Math.max(2, Math.round(w / 0.4)), fh: h, top: 0 });
  b.box(w + 0.4, 0.08, 0.7, s.c1, s.late ? S.hull : S.metal, x, h + 0.08, z + 0.3);
  if (s.late) b.box(w + 0.42, 0.035, 0.03, s.glow, S.neon, x, h + 0.1, z + 0.66);
};
export const tree = (b, s, x, z, h = 1.3) => {
  const v = 0.85 + b.r() * 0.3;
  h *= v;
  if (s.tree === 'fir') {
    b.cyl(0.05, 0.04, h * 0.3, 4, '#5a4330', S.wood, x, 0, z, { top: 0 });
    b.cyl(h * 0.27, 0, h * 0.62, 6, '#2f5140', S.leaf, x, h * 0.18, z);
    b.cyl(h * 0.18, 0, h * 0.5, 6, '#3a6048', S.leaf, x, h * 0.52, z);
  } else if (s.tree === 'palm') {
    b.rod([x, 0, z], [x + h * 0.08, h, z + h * 0.05], 0.055, '#8f6d48', S.wood, 5, 0.035);
    const o = b.r() * 6;
    for (let i = 0; i < 6; i++) {
      const a = o + (i / 6) * 2 * PI,
        X = x + h * 0.08,
        Z = z + h * 0.05,
        L = h * 0.42,
        c = Math.cos(a),
        t = Math.sin(a),
        w = 0.09;
      b.sheet(
        [X, h, Z],
        [X + c * L * 0.55 - t * w, h + L * 0.22, Z + t * L * 0.55 + c * w],
        [X + c * L, h - L * 0.25, Z + t * L],
        [X + c * L * 0.55 + t * w, h + L * 0.22, Z + t * L * 0.55 - c * w],
        i % 2 ? '#557a3a' : '#6a8c42',
        S.plain,
      );
    }
  } else if (s.tree === 'cypress')
    b.lathe(
      [
        [0.06, 0],
        [0.15, h * 0.25],
        [0.13, h * 0.65],
        [0, h * 1.15],
      ],
      6,
      '#35553a',
      S.leaf,
      x,
      0,
      z,
      { sm: 1 },
    );
  else {
    b.cyl(0.055, 0.04, h * 0.5, 4, '#5d4732', S.wood, x, 0, z, { top: 0 });
    b.lathe(
      [
        [0.02, h * 0.36],
        [h * 0.3, h * 0.55],
        [h * 0.27, h * 0.85],
        [0, h * 1.05],
      ],
      6,
      b.pick(['#55793c', '#64853f', '#4a6f41']),
      S.leaf,
      x,
      0,
      z,
      { sm: 1 },
    );
  }
};
export const bed = (b, s, w, d, x, z, y = 0.04) => {
  b.box(w, 0.2, d, s.base[0], s.late ? S.hull : S.plaster, x, y, z, { top: s.reg === 'desert' ? '#8f9a52' : '#4a6638', tm: S.green });
};
export const lampost = (b, s, x, z, h = 1.25) => {
  b.rod([x, 0, z], [x, h, z], 0.028, s.dark, S.metal);
  b.box(0.2, 0.05, 0.1, s.late ? s.glow : '#ffdf9a', S.neon, x, h, z);
  b.lamp(x, h - 0.05, z, 0.7);
};
export const ground = (b, s, w, d, m = S.slab, c = s.pave) => b.box(w, 0.06, d, c, m, 0, 0, 0, { pw: 0.8, fh: 0.8 });
export const flagpole = (b, s, x, y, z, h = 1.6) => {
  b.rod([x, y, z], [x, y + h, z], 0.025, s.steel, S.metal);
  b.part('flag', 'flag', [x, y + h - 0.28, z], 'y', (q) =>
    q.sheet([0, -0.22, 0], [0.75, -0.2, 0.05], [0.75, 0.22, 0.05], [0, 0.22, 0], s.c1, S.cloth),
  );
};
export const mast = (b, s, x, y, z, h, r = 0.05) => {
  b.cyl(r, r * 0.35, h, 5, s.late ? s.white : '#c94a3a', S.metal, x, y, z);
  b.box(r * 2.2, r * 2.2, r * 2.2, '#ff4a3a', S.neon, x, y + h, z);
};
export const dish = (b, s, r, c = s.white) => {
  b.lathe(
    [
      [0.02, 0],
      [r * 0.55, r * 0.12],
      [r, r * 0.42],
    ],
    10,
    c,
    s.late ? S.hull : S.metal,
    0,
    0,
    0,
    { sm: 1 },
  );
  b.lathe(
    [
      [r, r * 0.42],
      [r * 0.55, r * 0.14],
      [0.02, 0.03],
    ],
    10,
    dim(c, 0.8),
    s.late ? S.hull : S.metal,
    0,
    0,
    0,
    { sm: 1 },
  );
  b.rod([0, 0.02, 0], [0, r * 0.75, 0], r * 0.035, s.dark, S.metal);
  b.box(r * 0.14, r * 0.14, r * 0.14, s.dark, 0, 0, r * 0.7, 0);
};
// machines, tanks and hatches on a flat roof
export const clutter = (b, s, w, d, y, n = 4, x0 = 0, z0 = 0) => {
  for (let i = 0; i < n; i++) {
    const x = x0 + (b.r() - 0.5) * w * 0.7,
      z = z0 + (b.r() - 0.5) * d * 0.7,
      t = b.r(),
      u = Math.min(1, Math.min(w, d) / 3);
    if (s.late) {
      if (t < 0.4) b.box(0.7 * u, 0.05, 0.5 * u, s.dark, S.solar, x, y + 0.14, z, { pw: 0.25, fh: 0.25, top: s.dark, tm: S.solar });
      else if (t < 0.75) b.cyl(0.24 * u, 0.2 * u, 0.22, 8, s.hull, S.hull, x, y, z);
      else b.dome(0.28 * u, 0.24 * u, 8, 2, s.glass, S.fins, x, y, z);
    } else if (t < 0.45) {
      b.box(0.55 * u, 0.3 * u, 0.4 * u, '#a5abaa', S.ribs, x, y, z, { pw: 0.3, fh: 1, top: s.dark, tm: S.metal });
    } else if (t < 0.65) b.cyl(0.24 * u, 0.24 * u, 0.42 * u, 8, s.reg === 'inventors' ? s.trim : '#8c6a4c', S.wood, x, y, z);
    else if (t < 0.85) b.box(0.6 * u, 0.45 * u, 0.6 * u, s.wall, S.plaster, x, y, z);
    else b.box(0.8 * u, 0.06, 0.5 * u, s.dark, S.solar, x, y + 0.12, z, { pw: 0.25, fh: 0.25, tm: S.solar });
  }
};
export const parapet = (b, s, w, d, y, h = 0.18, c = s.wall, x = 0, z = 0) => {
  const t = 0.1;
  b.box(w, h, t, c, S.plaster, x, y, z + d / 2 - t / 2);
  b.box(w, h, t, c, S.plaster, x, y, z - d / 2 + t / 2);
  b.box(t, h, d - t * 2, c, S.plaster, x + w / 2 - t / 2, y, z);
  b.box(t, h, d - t * 2, c, S.plaster, x - w / 2 + t / 2, y, z);
};
export const balcony = (b, s, x, y, z, w = 0.8, c = s.c2) => {
  b.box(w, 0.06, 0.36, s.pave, S.plaster, x, y, z + 0.18, { under: 1 });
  b.box(w, 0.26, 0.04, c, s.late ? S.metal : S.plain, x, y + 0.06, z + 0.34);
};

// the roof of a house of w by d at height y, as this region builds it. flush: nothing sticks out at the sides, so that houses can join
export function houseRoof(b, s, w, d, y, x = 0, z = 0, flush = 1) {
  const ow = flush ? 0 : 0.12,
    end = [s.wall, s.wm === S.boards ? S.wood : s.late ? S.hull : S.plaster],
    g = (h, o) => b.gable(w, d, h, y, s.rc, s.rm, { x, z, ends: end, ow, ...o });
  if (s.roof === 'steep') {
    g(d * (s.reg === 'north' ? 0.62 : 0.48), { ov: 0.2 });
    b.box(0.26, d * 0.42, 0.26, s.base[0], s.late ? S.hull : S.stone, x + w * 0.27, y + d * 0.24, z - d * 0.14);
    if (w > 1.8) {
      b.box(0.62, 0.5, 0.7, s.wall, s.late ? S.fins : S.holes, x - w * 0.16, y + d * 0.1, z + d * 0.24, { pw: 0.62, fh: 0.5 });
      b.box(0.74, 0.07, 0.86, s.rc, s.rm, x - w * 0.16, y + d * 0.1 + 0.5, z + d * 0.23);
    }
  } else if (s.roof === 'eaves') {
    g(d * 0.17, { ov: 0.42, t: 0.12 });
  } else if (s.roof === 'hip') {
    b.box(w + ow, 0.14, d + 0.24, s.trim, S.plaster, x, y, z);
    b.loft(
      rect(w, d + 0.1),
      [
        [y + 0.14, 1, 1, 0, x, z],
        [y + 0.14 + d * 0.2, flush ? 1 : 0.6, 0.42, 0, x, z],
      ],
      s.rc,
      s.rm,
      { top: s.rc, tm: s.rm },
    );
  } else if (s.roof === 'green') {
    b.box(w + ow, 0.2, d + 0.3, s.trim, S.wood, x, y, z, { top: s.rc, tm: S.green });
    for (let i = 0; i < 2; i++)
      b.lathe(
        [
          [0.1, 0],
          [0.26, 0.14],
          [0.2, 0.34],
          [0, 0.42],
        ],
        6,
        '#5b7f3c',
        S.leaf,
        x + (b.r() - 0.5) * w * 0.7,
        y + 0.18,
        z + (b.r() - 0.5) * d * 0.6,
        { sm: 1 },
      );
  } else if (s.roof === 'dome') {
    parapet(b, s, w, d, y, 0.26, s.wall, x, z);
    const r = Math.min(w, d) * 0.24;
    b.cyl(r * 1.08, r * 1.08, 0.16, 10, s.wall, S.plaster, x - w * 0.18, y, z - d * 0.08);
    b.dome(r, r * 0.95, 10, 3, s.rc, S.plaster, x - w * 0.18, y + 0.16, z - d * 0.08);
    b.box(0.42, 0.95, 0.42, s.wall, S.screen, x + w * 0.27, y, z - d * 0.2, { pw: 0.42, fh: 0.48 });
    b.box(0.5, 0.07, 0.5, s.trim, S.plaster, x + w * 0.27, y + 0.95, z - d * 0.2);
  } else if (s.roof === 'saw') {
    const n = Math.max(1, Math.round(d / 1.5)),
      D = d / n;
    for (let i = 0; i < n; i++) {
      const Z = z + d / 2 - D * (i + 0.5);
      b.gable(w, D, D * 0.2, y, s.rc, s.rm, { x, z: Z, ends: end, ow, ov: 0, one: 1, t: 0.05 });
    }
    b.cyl(0.11, 0.11, 0.9, 6, s.trim, S.metal, x + w * 0.3, y, z - d * 0.1);
  } else {
    parapet(b, s, w, d, y, 0.2, s.wall, x, z);
    b.box(w * 0.36, 0.5, d * 0.36, s.wall, S.plaster, x + w * 0.22, y, z - d * 0.2);
    for (let i = 0; i < 3; i++)
      b.rod([x - w * 0.36 + i * w * 0.24, y, z + d * 0.18], [x - w * 0.36 + i * w * 0.24, y + 0.55, z + d * 0.18], 0.025, s.trim, S.wood);
    b.box(w * 0.56, 0.05, d * 0.4, mix(s.c2, '#c4b698', 0.55), S.cloth, x - w * 0.12, y + 0.55, z + d * 0.14);
  }
}

// ---- a tower as this region builds it: plan, sides and top. w wide, d deep, h high; o.m surface, o.c colour, o.pw, o.fh
const towerTop = (b, s, w, d, y, H, x = 0, z = 0) => {
  const r = Math.min(w, d),
    G = s.late ? S.hull : S.metal,
    top = s.top;
  if (top === 'spire') {
    b.loft(
      rect(w * 0.5, d * 0.5),
      [
        [y, 1, 1, 0, x, z],
        [y + r * 0.35, 0.8, 0.8, 0, x, z],
      ],
      s.wall,
      S.plaster,
    );
    b.cyl(r * 0.2, 0.02, r * 1.5, 8, s.rc, s.rm, x, y + r * 0.35, z);
    b.ball(r * 0.05, 6, 3, '#e6b53c', G, x, y + r * 1.86, z);
  } else if (top === 'dome') {
    const q = r * 0.36;
    b.cyl(q * 1.06, q * 1.06, r * 0.22, 12, s.wall, S.screen, x, y, z, { nu: 12, top: 0 });
    b.dome(q, q * 1.15, 12, 4, s.late ? s.glass : '#c9a24a', s.late ? S.fins : S.metal, x, y + r * 0.22, z);
    b.cyl(0.03, 0.01, r * 0.35, 4, '#e6b53c', S.metal, x, y + r * 0.22 + q * 1.12, z);
  } else if (top === 'mast') {
    b.box(r * 0.4, r * 0.3, r * 0.4, s.rc, S.ribs, x, y, z);
    mast(b, s, x, y + r * 0.3, z, r * 1.25, r * 0.05);
    b.cyl(r * 0.09, r * 0.09, r * 0.5, 6, s.trim, S.metal, x - r * 0.28, y, z + r * 0.22);
    b.cyl(r * 0.09, r * 0.09, r * 0.4, 6, s.trim, S.metal, x + r * 0.28, y, z - r * 0.22);
  } else if (top === 'garden') {
    b.box(w * 0.92, 0.1, d * 0.92, '#4a6638', S.green, x, y, z);
    for (let i = 0; i < 4; i++)
      b.lathe(
        [
          [0.05, 0],
          [0.34, 0.3],
          [0.28, 0.62],
          [0, 0.85],
        ],
        6,
        b.pick(['#55793c', '#64853f', '#4a6f41']),
        S.leaf,
        x + (i % 2 ? 1 : -1) * w * 0.26,
        y + 0.08,
        z + (i > 1 ? 1 : -1) * d * 0.25,
        { sm: 1 },
      );
    b.box(w * 0.36, 0.06, d * 0.36, s.trim, S.wood, x, y + 0.75, z);
    b.box(w * 0.3, 0.68, d * 0.3, s.glass, S.glass, x, y + 0.08, z, { pw: 0.3, fh: 0.7 });
  } else if (top === 'brim') {
    b.box(w + 0.5, 0.14, d + 0.5, s.rc, s.late ? S.hull : S.metal, x, y + 0.34, z, { under: 1 });
    b.box(w * 0.86, 0.36, d * 0.86, s.glass, S.glass, x, y, z, { pw: 0.4, fh: 0.36 });
    clutter(b, s, w * 0.8, d * 0.8, y + 0.48, 2, x, z);
  }
  void H;
};
export function tower(b, s, w, d, h, o = {}) {
  const { x = 0, z = 0, y = 0, m = s.fin, c = [16, 19].includes(m) ? s.glass : s.wall, pw = 0.5, fh = 0.72 } = o,
    W = { pw, fh, top: s.pave },
    P = s.plan,
    late = s.late,
    T = (pl, rg, cc = c, mm = m, oo = {}) =>
      b.loft(
        pl,
        rg.map((r) => [r[0] + y, r[1], r[2] ?? r[1], r[3] || 0, (r[4] || 0) + x, (r[5] || 0) + z]),
        cc,
        mm,
        { ...W, ...oo },
      ),
    belt = (yy, ww, dd, cc = s.glow) => late && b.box(ww + 0.06, 0.07, dd + 0.06, cc, S.neon, x, y + yy, z);
  if (P === 'cut') {
    // a crystal: corners cut, leaning in, the top sliced
    const p = cham(w, d, w * 0.2);
    T(p, [
      [0, 1],
      [h * 0.62, 0.95],
      [h * 0.9, 0.74],
    ]);
    T(
      p.map((q) => [q[0] * 0.74, q[1] * 0.74]),
      [
        [h * 0.9, 1],
        [h, 0.52, 0.2, 0, w * 0.06, -d * 0.14],
      ],
      late ? s.glass : s.rc,
      late ? m : S.tile,
      { top: s.rc },
    );
    for (const k of [-1, 1])
      b.line(
        [
          [1, 0],
          [0.95, 0.62],
          [0.74, 0.9],
        ].map(([q, f]) => [x + k * w * 0.415 * q, y + h * f, z + d * 0.415 * q]),
        0.07,
        late ? s.glow : s.base[0],
        late ? S.neon : S.stone,
      );
  } else if (P === 'lens') {
    // a sail
    const p = lens(w, d * 1.0, 6),
      R = [
        [0, 1],
        [h * 0.35, 1.02],
        [h * 0.7, 0.86, 0.95, 0, -w * 0.06],
        [h * 0.9, 0.6, 0.8, 0, -w * 0.19],
        [h, 0.24, 0.5, 0, -w * 0.36],
      ];
    T(p, R, c, m, { sm: 1, top: s.white });
    const e = R.map((r) => [x - w * 0.5 * r[1] + (r[4] || 0), y + r[0], z]);
    b.line([...e, [e[4][0], y + h * 1.12, z]], 0.07, late ? s.glow : s.white, late ? S.neon : S.metal);
  } else if (P === 'step') {
    // shifted boxes with gardens on the steps
    const n = h > 9 ? 4 : 3;
    let yy = 0;
    for (let i = 0; i < n; i++) {
      const H = (h / n) * (1.24 - i * 0.16),
        f = 1 - i * 0.13,
        X = ((i % 2 ? 1 : -1) * w * (1 - f)) / 2.4,
        Z = -(d * (1 - f)) / 2;
      b.box(w * f, H, d * f, i % 2 ? s.wall : c, i % 2 ? s.win : m, x + X, y + yy, z + Z, { ...W });
      b.box(w * f + 0.16, 0.12, d * f + 0.16, late ? s.white : s.trim, late ? S.hull : S.wood, x + X, y + yy + H, z + Z, {
        top: '#4a6638',
        tm: S.green,
      });
      if (late) b.box(w * f + 0.18, 0.04, d * f + 0.18, s.glow, S.neon, x + X, y + yy + H + 0.02, z + Z);
      yy += H + 0.12;
      if (i < n - 1)
        for (let j = 0; j < 3; j++)
          b.lathe(
            [
              [0.05, 0],
              [0.24, 0.2],
              [0.18, 0.44],
              [0, 0.55],
            ],
            5,
            b.pick(['#55793c', '#64853f']),
            S.leaf,
            x + X + (j - 1) * w * 0.28 * f,
            y + yy,
            z + Z + d * f * 0.44,
            { sm: 1 },
          );
      else towerTop(b, s, w * f, d * f, y + yy, h, x + X, z + Z);
    }
  } else if (P === 'slab') {
    const k = 0.62;
    b.box(w, h, d * k, c, m, x, y, z - d * 0.08, W);
    b.box(w * 0.22, h * 1.05, d * k + 0.3, s.wall, late ? S.hull : S.stone, x - w * 0.28, y, z - d * 0.08);
    b.box(w * 0.5, h * 0.55, d * 0.4, c, m, x + w * 0.2, y, z + d * 0.28, W);
    if (late) for (const f of [0.35, 0.7]) belt(h * f, w, d * k + 0.02);
    towerTop(b, s, w * 0.96, d * k, y + h, h, x, z - d * 0.08);
  } else if (P === 'round') {
    const p = ngon(w / 2, 12, d / 2),
      tw = 0.9;
    T(
      p,
      late
        ? [
            [0, 1],
            [h * 0.3, 0.86, 0.86, tw * 0.3],
            [h * 0.62, 0.8, 0.8, tw * 0.6],
            [h, 0.92, 0.92, tw],
          ]
        : [
            [0, 1],
            [h * 0.55, 0.93, 0.93, 0.25],
            [h, 0.8, 0.8, 0.5],
          ],
      c,
      m,
      { sm: 1 },
    );
    for (const f of [0, 0.5, 1])
      b.cyl(
        w * 0.5 * (1 - 0.18 * f) + 0.06,
        w * 0.5 * (1 - 0.18 * f) + 0.06,
        f ? 0.12 : 0.9,
        12,
        late && f ? s.glow : s.wall,
        late && f ? S.neon : f ? S.plaster : S.arch,
        x,
        y + f * h * 0.99,
        z,
        { nu: 12 },
      );
    towerTop(b, s, w * 0.8, d * 0.8, y + h + 0.1, h, x, z);
  } else if (P === 'rect') {
    const a = h * 0.86;
    b.box(w, a, d, c, m, x, y, z, W);
    b.box(w * 0.24, a * 1.0, d + 0.12, s.wall, late ? S.hull : S.wood, x + w * 0.3, y, z);
    b.loft(
      rect(w, d),
      [
        [y + a, 1, 1, 0, x, z],
        [y + h * 1.06, 1, 0.12, 0, x, z - d * 0.42],
      ],
      s.rc,
      s.rm,
      { top: s.rc, tm: s.rm },
    );
    b.box(w * 0.98, 0.09, 0.09, s.glow, S.neon, x, y + h * 1.05, z - d * 0.4);
  } else if (P === 'steps') {
    let yy = 0;
    const f = [
      [1, 0.5],
      [0.78, 0.3],
      [0.56, 0.2],
    ];
    for (const [k, q] of f) {
      const H = h * q;
      b.box(w * k, H, d * k, c, m, x, y + yy, z, W);
      b.box(w * k + 0.12, 0.13, d * k + 0.12, late ? s.glow : s.trim, late ? S.neon : S.plaster, x, y + yy + H - 0.1, z, { top: s.pave, tm: S.slab });
      if (H > 1.6) for (const i of [-1, 1]) b.box(w * k * 0.12, H, d * k + 0.1, s.wall, late ? S.hull : S.stone, x + i * w * k * 0.42, y + yy, z);
      yy += H;
    }
    towerTop(b, s, w * 0.8, d * 0.8, y + yy, h, x, z);
  } else {
    b.box(w * 0.86, h, d * 0.86, c, m, x, y, z, W);
    const n = Math.max(1, Math.round(h / (w * 1.15))),
      t = late ? s.white : s.trim,
      H = h / n;
    for (const i of [-1, 1]) for (const j of [-1, 1]) b.box(0.16, h + 0.1, 0.16, t, S.metal, x + i * w * 0.46, y, z + j * d * 0.46);
    for (let i = 0; i < n; i++)
      for (const j of [-1, 1]) {
        const e = i % 2 ? 1 : -1;
        b.rod([x - e * w * 0.46, y + i * H, z + j * d * 0.47], [x + e * w * 0.46, y + (i + 1) * H, z + j * d * 0.47], 0.055, t, S.metal);
        b.rod([x + j * w * 0.47, y + i * H, z - e * d * 0.46], [x + j * w * 0.47, y + (i + 1) * H, z + e * d * 0.46], 0.055, t, S.metal);
      }
    if (late) for (let i = 1; i < n; i++) belt(i * H, w * 0.88, d * 0.88);
    towerTop(b, s, w * 0.86, d * 0.86, y + h, h, x, z);
  }
}

// ---- making a list of buildings
export const lister =
  (age, K) =>
  (id, name, w, d, h, f, o = {}) => {
    const key = `${age}_${id}`;
    let sd = 7;
    for (const c of key) sd = (sd * 31 + c.charCodeAt(0)) % 99991;
    K[key] = {
      name,
      age,
      size: { w, d, h },
      ...o,
      make(k = 0, look = {}) {
        const b = new Bench(sd + (k | 0) * 137),
          s = style(look, age, k | 0);
        f(b, s, k | 0);
        return b.done();
      },
    };
  };
export const awning = (b, s, x, y, z, w, c = s.c1) =>
  b.solid(
    (tri) => {
      const n = 4;
      for (let i = 0; i < n; i++) {
        const x0 = x - w / 2 + (i * w) / n,
          x1 = x0 + w / n,
          q = i % 2 ? rgb('#e8e2d2') : c;
        tri(
          [
            [x0, y - 0.16, z + 0.42],
            [x1, y - 0.16, z + 0.42],
            [x1, y, z],
          ],
          0,
          0,
          q,
        );
        tri(
          [
            [x0, y - 0.16, z + 0.42],
            [x1, y, z],
            [x0, y, z],
          ],
          0,
          0,
          q,
        );
      }
    },
    c,
    S.cloth,
  );
export const stairs = (b, w, n, x, z, c, h = 0.12, dz = 0.22) => {
  for (let i = 0; i < n; i++) b.box(w, h * (n - i), dz, c, S.plaster, x, 0, z + (i + 0.5) * dz);
};
const shopfront = (b, s, w, z, x = 0, h = 1, n = 3) => {
  b.box(w, h, 0.08, s.trim, S.shop, x, 0.06, z, { pw: w / (n * 2), fh: h, top: 0 });
  for (let i = 0; i < n; i++) {
    const X = x + ((i + 0.5) / n - 0.5) * w;
    awning(b, s, X, h + 0.1, z + 0.02, (w / n) * 0.86, i % 2 ? s.c2 : s.c1);
  }
};
export const tanks = (b, s, n, x, z, r, h, c = s.white, dx = r * 2.3) => {
  for (let i = 0; i < n; i++) {
    const X = x + i * dx;
    b.cyl(r, r, h, 10, c, s.late ? S.hull : S.ribs, X, 0, z, { top: 0 });
    b.dome(r, r * 0.35, 10, 1, dim(c, 0.92), S.metal, X, h, z);
  }
};
export const stack = (b, s, x, z, h, r = 0.26, y = 0) => {
  b.cyl(r * 1.25, r * 0.85, h, 10, s.late ? s.white : s.reg === 'inventors' ? '#8d4a36' : '#b9b2a4', S.slab, x, y, z, {
    top: s.dark,
    tm: S.plain,
    nu: 10,
    nv: 6,
  });
  for (const f of [0.8, 0.92])
    b.cyl(r * (1.27 - 0.4 * f), r * (1.24 - 0.4 * f), h * 0.05, 10, s.late ? s.glow : '#b8402f', s.late ? S.neon : S.plaster, x, y + h * f, z, {
      top: 0,
    });
  b.puff(x, y + h + 0.1, z, r * 3);
};
export const dock = (b, s, x, z, n, c = '#5a6268', w = 0.95) => {
  for (let i = 0; i < n; i++) {
    const X = x + i * (w + 0.35);
    b.box(w, 1.05, 0.05, c, S.ribs, X, 0.06, z + 0.02, { pw: 1, fh: 1 });
    b.box(w + 0.2, 0.08, 0.4, s.c1, S.metal, X, 1.14, z + 0.18);
  }
};
export const fence = (b, s, w, d, h = 0.8, gap = 1.6, c = '#7c8486') => {
  const n = (l) => Math.max(1, Math.round(l / 3));
  const run = (x0, z0, x1, z1) => {
    const k = n(Math.hypot(x1 - x0, z1 - z0));
    for (let i = 0; i <= k; i++) b.box(0.07, h, 0.07, c, S.metal, x0 + ((x1 - x0) * i) / k, 0, z0 + ((z1 - z0) * i) / k);
    for (const y of [0.35, h - 0.08]) b.rod([x0, y, z0], [x1, y, z1], 0.022, c, S.metal, 3);
  };
  const W = w / 2,
    D = d / 2;
  run(-W, -D, W, -D);
  run(-W, -D, -W, D);
  run(W, -D, W, D);
  run(-W, D, -gap / 2, D);
  run(gap / 2, D, W, D);
};
export const helipad = (b, s, x, y, z, r = 1.3) => {
  b.cyl(r, r, 0.08, 14, '#5b6062', S.tar, x, y, z);
  b.ring(r * 0.86, 0.05, 14, s.late ? s.glow : '#e8c84a', s.late ? S.neon : S.plain, x, y + 0.08, z, { k: 3, sy: 0.4 });
  for (const i of [-1, 1]) b.box(r * 0.13, 0.03, r * 0.8, s.white, S.plain, x + i * r * 0.26, y + 0.08, z);
  b.box(r * 0.5, 0.03, r * 0.13, s.white, S.plain, x, y + 0.08, z);
};
export const clock = (b, s, x, y, z, r) => {
  b.at(
    x,
    y,
    z,
    0,
    (q) => {
      q.cyl(r, r, 0.06, 12, s.white, S.neon, 0, 0, 0);
      q.box(r * 0.1, 0.03, r * 0.7, s.dark, 0, 0, 0.06, r * -0.3);
      q.box(r * 0.5, 0.03, r * 0.1, s.dark, 0, r * 0.2, 0.06, 0);
    },
    PI / 2,
  );
};

export const KIT = {};
const M = lister('modern', KIT);

// homes, from poor to rich. Sides are flat, so that they join into streets
M('home1', 'Panel flats', 4, 3.8, 6.3, (b, s, k) => {
  ground(b, s, 4, 3.4); const h = 3.2 + (k % 3) * 0.8, c = mix(s.wall, '#a7a39a', 0.35), z = -0.15; b.box(4, h, 2.7, c, s.win, 0, 0, z, { pw: 0.8, fh: 0.8 }); b.box(0.9, h + 0.1, 0.2, s.wall, s.late ? S.hull : S.plaster, 0, 0, z + 1.38); b.box(0.36, h - 1, 0.06, s.glass, S.glass, 0, 0.95, z + 1.48, { pw: 0.36, fh: 0.4 }); door(b, s, 0, z + 1.48);
  for (let y = 0.85; y < h - 0.3; y += 0.8) for (const x of [-1.5, 1.5]) if (b.r() < 0.8) { balcony(b, s, x, y, z + 1.35, 0.72, b.pick([s.c1, s.c2, s.trim, '#8f9a94'])); if (b.r() < 0.35) b.box(0.5, 0.2, 0.02, b.pick(['#c7d4da', '#d8b0a0', '#e2dcc4']), S.cloth, x, y + 0.36, z + 1.62); }
  houseRoof(b, s, 4, 2.7, h, 0, z); for (let i = 0; i < 2; i++) if (['deck', 'dome', 'green'].includes(s.roof)) b.at(-1.6 + i * 2.9, h + 0.2, z + 1.1, 0.5, (q) => dish(q, s, 0.2), 0.9); bed(b, s, 1.1, 0.24, -1.3, 1.42); bed(b, s, 1.1, 0.24, 1.3, 1.42);
}, { join: 1 }); // prettier-ignore
M('home2', 'Terrace', 4, 4.4, 5.4, (b, s, k) => {
  ground(b, s, 4, 4); for (const i of [0, 1]) {
    const x = i * 2 - 1, q = { ...s, wall: s.walls[(k + i) % 3] }, h = 1.7 + ((k + i) % 2) * 0.35, z = -0.35; b.box(2, h, 2.9, q.wall, s.win, x, 0, z, { pw: 0.66, fh: 0.85 }); b.box(2, 0.22, 2.94, s.base[0], s.base[1], x, 0, z);
    b.box(0.86, 1.36, 0.36, q.wall, S.plaster, x + 0.42, 0, z + 1.6, { top: s.rc }); b.box(0.74, 0.5, 0.05, s.white, S.shop, x + 0.42, 0.24, z + 1.8, { pw: 0.25, fh: 0.5 }); b.box(0.74, 0.42, 0.05, s.white, S.shop, x + 0.42, 0.86, z + 1.8, { pw: 0.25, fh: 0.42 }); door(b, s, x - 0.5, z + 1.45, 0.4, 0.74); b.box(0.66, 0.07, 0.42, s.trim, S.wood, x - 0.5, 0.92, z + 1.64); b.box(0.6, 0.1, 0.4, s.base[0], S.plaster, x - 0.5, 0, z + 1.7);
    houseRoof(b, q, 2, 2.9, h, x, z); b.box(0.06, 0.4, 0.75, s.base[0], S.plaster, x + 0.96, 0, 1.55); b.box(0.85, 0.34, 0.08, s.late ? s.white : '#4a6638', s.late ? S.hull : S.leaf, x + 0.4, 0.04, 1.88);
  }
  if (k % 2) tree(b, s, 0.5, 1.6, 0.8);
}, { join: 1 }); // prettier-ignore
M('home3', 'Corner block', 5.1, 5, 7.8, (b, s, k) => {
  ground(b, s, 5, 4.4); const n = 4 + (k % 2), h = 1.12 + n * 0.82, z = -0.2; b.box(5, 1.12, 3.8, s.base[0], s.base[1], 0, 0, z); shopfront(b, s, 4.6, z + 1.93, 0, 1, 3); b.box(5, h - 1.12, 3.8, s.wall, s.win, 0, 1.12, z, { pw: 0.71, fh: 0.82 }); b.box(5, 0.1, 4.04, s.trim, S.plaster, 0, 1.12, z); b.box(5, 0.14, 4.1, s.trim, S.plaster, 0, h - 0.1, z, { top: s.pave, tm: S.slab });
  b.box(1.3, h - 1.6, 0.4, s.walls[(k + 1) % 3], S.plaster, 0, 1.3, z + 1.95); b.box(1.12, h - 1.8, 0.06, s.glass, s.late ? S.fins : S.glass, 0, 1.4, z + 2.15, { pw: 0.37, fh: 0.82 }); for (let i = 0; i < n; i++) for (const x of [-1.75, 1.75]) if ((i + k) % 2 || b.r() < 0.5) balcony(b, s, x, 1.2 + i * 0.82, z + 1.9, 1.1, i % 2 ? s.trim : s.c1);
  houseRoof(b, s, 5, 3.8, h + 0.04, 0, z); lampost(b, s, -2.1, 2.05); tree(b, s, 2, 1.95, 1);
}, { join: 1 }); // prettier-ignore
M('home4', 'Flats tower', 5, 5, 19.1, (b, s, k) => {
  ground(b, s, 5, 5); b.box(5, 0.95, 4.3, s.base[0], s.base[1], 0, 0, -0.2); b.box(4.6, 0.7, 0.06, s.white, S.shop, 0, 0.1, 1.98, { pw: 0.5, fh: 0.7 }); const n = 11 + (k % 3) * 2, H = n * 0.8, y = 0.95, p = s.plan === 'round' || s.plan === 'lens' ? ngon(1.9, 12) : s.plan === 'cut' ? cham(3.7, 3.7, 0.7) : rect(3.6, 3.6), sm = p.length === 12;
  b.pr(p, y, H, s.wall, s.win, { pw: 0.6, fh: 0.8, sm, top: s.pave }); const pl = p.map((q) => [q[0] * 1.17, q[1] * 1.17]); for (let i = 0; i < n; i += 1) { const c = i % 4 === 3 ? s.c1 : s.late ? s.white : mix(s.wall, '#e8e4d8', 0.55); b.loft(sm || p.length === 8 ? pl : i % 2 ? rect(4.4, 2) : rect(2, 4.4), [[y + i * 0.8 + 0.74], [y + i * 0.8 + 0.98]], c, s.late ? S.hull : S.plaster, { top: s.pave, tm: S.plaster, pw: 2, fh: 1 }); }
  if (s.late) b.pr(pl, y + H, 0.08, s.glow, S.neon, { top: s.pave, tm: S.slab }); if (['spire', 'dome', 'mast', 'garden', 'brim'].includes(s.top)) towerTop(b, s, 3.2, 3.2, y + H + 0.02, H); else { houseRoof(b, { ...s, roof: s.top === 'sail' ? 'deck' : 'steep' }, 3.2, 3.2, y + H, 0, 0, 0); }
  for (const x of [-1.9, 1.9]) tree(b, s, x, 2.15, 1); entry(b, s, 0, 1.97, 1, 0.8);
}); // prettier-ignore
M('home5', 'Garden penthouses', 6, 5.6, 11, (b, s, k) => {
  ground(b, s, 6, 5); let y = 0; b.box(6, 0.4, 4.4, s.base[0], s.base[1], 0, 0, -0.25); y = 0.4; const L = 4 + (k % 2); for (let i = 0; i < L; i++) {
    const H = 1.6, f = i / L, d = 4.2 - f * 2.4, z = -0.25 - (4.2 - d) / 2, w = 6 - (i > 1 ? (i - 1) * 0.8 : 0), X = i % 2 && i > 1 ? 0.3 : 0; b.box(w, H, d - 0.5, s.glass, s.late ? S.fins : S.glass, X, y, z - 0.25, { pw: 0.62, fh: 0.8 }); b.box(w, 0.14, d + 0.16, s.late ? s.white : i % 2 ? s.wall : s.base[0], s.late ? S.hull : S.plaster, X, y + H - 0.1, z, { top: i < L - 1 ? '#4f6a3a' : s.pave, tm: i < L - 1 ? S.green : S.slab }); if (s.late) b.box(w * 0.98, 0.04, 0.04, s.glow, S.neon, X, y + H - 0.04, z + d / 2 + 0.09); for (const j of [-1, 0, 1]) b.box(0.12, H, 0.5, s.wall, s.late ? S.hull : S.plaster, X + j * (w / 2 - 0.06), y, z + d / 2 - 0.25);
    for (let j = 0; j < 2; j++) if (i < L - 1) tree(b, s, 0, 0, 0.01); y += H; if (i < L - 1) for (let j = 0; j < 3; j++) b.lathe([[0.05, 0], [0.22, 0.16], [0.17, 0.36], [0, 0.46]], 5, b.pick(['#55793c', '#6f8f46', '#4a6f41']), S.leaf, X + (b.r() - 0.5) * w * 0.85, y, z + d / 2 - 0.2, { sm: 1 });
  }
  const W = 6 - (L - 2) * 0.8; b.box(W * 0.4, 0.1, 0.8, '#2a7488', S.water, -W * 0.2, y + 0.02, -1.4); houseRoof(b, s, W * 0.45, 1.2, y + 0.05, W * 0.22, -1.5, 0); entry(b, s, 0, 1.96, 1.5, 0.95); tree(b, s, -2.4, 2.2, 1.2); tree(b, s, 2.4, 2.2, 1.2);
}, { join: 1 }); // prettier-ignore

// offices and towers
const plaza = (b, s, w, d) => {
  ground(b, s, w, d);
  for (const x of [-1, 1]) {
    bed(b, s, w * 0.2, 0.5, x * w * 0.33, d / 2 - 0.45);
    tree(b, s, x * w * 0.33, d / 2 - 0.45, 1.3);
    lampost(b, s, x * w * 0.16, d / 2 - 0.3);
  }
};
const lobby = (b, s, w, d, h) => {
  b.box(w, h, d, s.white, S.shop, 0, 0.06, 0, { pw: 0.6, fh: h, top: s.pave, tm: S.slab });
  b.box(w + 0.2, 0.16, d + 0.2, s.late ? s.white : s.base[0], s.late ? S.hull : s.base[1], 0, h, 0, { top: s.pave, tm: S.slab });
  for (const i of [-1, 1])
    for (const j of [-1, 1]) b.box(0.3, h, 0.3, s.base[0], s.late ? S.hull : s.base[1], i * (w / 2 - 0.02), 0, j * (d / 2 - 0.02));
};
M('office1', 'Offices', 5.1, 4.8, 8.8, (b, s, k) => { ground(b, s, 5, 4.4); const h = 4.8 + (k % 3) * 0.8; b.box(5, h, 3.7, k % 2 ? s.glass : s.wall, k % 2 ? s.fin : S.ribbon, 0, 0, -0.2, { pw: 0.5, fh: 0.8 }); b.box(1.2, h + 0.7, 3.9, s.base[0], s.late ? S.hull : s.base[1], -1.6, 0, -0.2); b.box(0.5, 0.5, 0.05, s.c1, S.neon, -1.6, h, 1.78); entry(b, s, 0.6, 1.66, 1.7, 1); houseRoof(b, { ...s, roof: ['steep', 'dome', 'saw'].includes(s.roof) ? s.roof : s.roof === 'green' ? 'green' : 'deck' }, 3.7, 3.7, h, 0.65, -0.2); clutter(b, s, 3, 2.6, h, 2, 0.8, -0.5); tree(b, s, 2, 1.9, 1.1); }, { join: 1 }); // prettier-ignore
M('office2', 'Tower', 5.4, 5.8, 22.9, (b, s, k) => { plaza(b, s, 5.4, 5.4); lobby(b, s, 4.4, 4, 1.1); tower(b, s, 3.9, 3.6, 12.5 + (k % 3) * 1.8, { y: 1.26 }); entry(b, s, 0, 2, 1.5, 0.95); }); // prettier-ignore
M('office3', 'Skyscraper', 7, 7, 38, (b, s, k) => { plaza(b, s, 7, 7); lobby(b, s, 6, 5.6, 1.5); tower(b, s, 5.2, 4.8, 24 + (k % 3) * 2.5, { y: 1.66, pw: 0.58, fh: 0.8 }); entry(b, s, 0, 2.8, 2, 1.2); }); // prettier-ignore

M('shops', 'Shops', 6, 4.4, 3.8, (b, s, k) => { ground(b, s, 6, 3.8); for (let i = 0; i < 3; i++) { const x = i * 2 - 2, h = 1.5 + ((i + k) % 2) * 0.75, q = { ...s, wall: s.walls[(i + k) % 3] }; b.box(2, h, 2.8, q.wall, s.late ? S.hull : S.plaster, x, 0, -0.4); shopfront(b, q, 1.8, 1.04, x, 0.95, 1); if (h > 2) b.box(1.7, 0.7, 0.05, s.white, S.shop, x, 1.35, 1.02, { pw: 0.43, fh: 0.7 }); b.box(1.2, 0.3, 0.07, [s.c1, s.glow, s.c2][i], S.neon, x, h + 0.02, 0.98); if (i === 1) { houseRoof(b, q, 2, 2.8, h, x, -0.4); } else { parapet(b, q, 2, 2.8, h, 0.14, s.trim, x, -0.4); clutter(b, s, 1.6, 2, h, 2, x, -0.6); } } b.box(0.4, 0.3, 0.3, s.c2, S.plaster, -1.2, 0.06, 1.5); b.box(0.5, 0.24, 0.3, '#c9763a', S.leaf, 0.5, 0.06, 1.5); lampost(b, s, 2.7, 1.7); }, { join: 1 }); // prettier-ignore
M('townhall', 'Town hall', 10, 8, 12.5, (b, s) => { ground(b, s, 10, 8); stairs(b, 4, 4, 0, 2.05, s.base[0]); b.box(9.4, 0.5, 5.2, s.base[0], s.base[1], 0, 0, -0.6); for (const x of [-1, 1]) { b.box(3, 2.7, 4.4, s.wall, s.win, x * 3.1, 0.5, -0.7, { pw: 0.6, fh: 0.9 }); houseRoof(b, s, 3, 4.4, 3.2, x * 3.1, -0.7, 0); } b.box(3.4, 3.5, 4.6, s.glass, s.late ? S.fins : S.glass, 0, 0.5, -0.7, { pw: 0.42, fh: 0.88 }); for (let i = 0; i < 5; i++) b.box(0.2, 3.4, 0.34, s.white, s.late ? S.hull : S.stone, -1.6 + i * 0.8, 0.5, 1.85); b.box(4, 0.28, 1.1, s.white, S.plaster, 0, 3.9, 1.6); b.box(3.5, 0.3, 4.6, s.trim, S.plaster, 0, 4, -0.7, { top: s.pave, tm: S.slab }); b.cyl(1.35, 1.3, 1.1, 14, s.white, S.arch, 0, 4.3, -0.9, { nu: 14 }); b.dome(1.36, 1.25, 14, 4, s.rc, s.late ? S.fins : s.rm === S.ribs ? S.metal : s.rm, 0, 5.4, -0.9); flagpole(b, s, 0, 6.6, -0.9, 1.8); b.box(1, 7.6, 1, s.wall, s.late ? S.hull : s.base[1], 3.9, 0, 1.2); clock(b, s, 3.9, 6.9, 1.72, 0.36); b.box(1.2, 0.16, 1.2, s.trim, S.plaster, 3.9, 7.6, 1.2); b.cyl(0.62, 0.02, 1.3, 4, s.rc, s.rm, 3.9, 7.76, 1.2); for (const x of [-4.2, -3.2, 2.6]) flagpole(b, s, x, 0, 3.2, 2.6); for (const x of [-2.6, 4.4]) tree(b, s, x, 3.3, 1.3); lampost(b, s, -2.1, 3.5); lampost(b, s, 2.1, 3.5); }); // prettier-ignore
M('university', 'University', 11.5, 9.2, 9, (b, s, k) => { ground(b, s, 11, 9); b.box(6, 0.1, 4, '#4f6a3a', S.green, 0.4, 0.02, 1.8); b.box(10.4, 3.2, 2.6, s.wall, s.win, 0, 0, -2.9, { pw: 0.65, fh: 0.8 }); houseRoof(b, s, 10.4, 2.6, 3.2, 0, -2.9, 0); b.box(2.6, 2.4, 5, s.glass, s.late ? S.fins : S.glass, -4, 0, 1, { pw: 0.5, fh: 0.8 }); b.box(2.8, 0.14, 5.2, s.trim, S.plaster, -4, 2.4, 1, { top: '#4f6a3a', tm: S.green }); b.cyl(1.5, 1.9, 2, 14, s.base[0], s.late ? S.hull : S.slab, 3.9, 0, 0.9, { nu: 14 }); b.cyl(1.92, 1.92, 0.4, 14, s.white, S.shop, 3.9, 1.3, 0.9, { nu: 14, top: 0 }); b.dome(1.86, 0.7, 14, 2, s.rc, S.metal, 3.9, 2, 0.9); b.box(1.2, 6.2, 1.2, s.wall, s.late ? S.hull : s.base[1], 0, 0, -1.6); clock(b, s, 0, 5.5, -0.98, 0.42); b.box(1.4, 0.8, 1.4, s.trim, S.arch, 0, 6.2, -1.6, { pw: 0.47, fh: 0.8 }); b.cyl(0.95, 0.02, 1.2, 4, s.rc, s.rm, 0, 7, -1.6); for (let i = 0; i < 7; i++) tree(b, s, -2.2 + (i % 4) * 1.6, 0.6 + (i >> 2) * 2.4 + b.r() * 0.4, 1.2); b.box(0.5, 0.9, 0.5, s.base[0], S.stone, 0.4, 0, 1.8); b.ball(0.35, 8, 5, '#c79a3e', S.metal, 0.4, 1.25, 1.8); entry(b, s, 0, -1, 1, 0.9); lampost(b, s, 1.6, 3.8); lampost(b, s, -1.6, 3.8); void k; }); // prettier-ignore
M('hospital', 'Hospital', 10, 8, 9.5, (b, s) => { const W = mix(s.wall, '#eceeea', 0.6), g = '#3fd08a'; ground(b, s, 10, 8); b.box(9, 2, 5.4, W, S.ribbon, 0, 0, -0.9, { pw: 0.6, fh: 1 }); b.box(3, 7.2, 4, W, s.late ? S.fins : S.ribbon, -2.2, 0, -1.2, { pw: 0.6, fh: 0.8 }); b.box(3.6, 4.8, 3.2, s.glass, s.late ? S.fins : S.glass, 1.6, 0, -1.4, { pw: 0.6, fh: 0.8 }); b.box(0.9, 8, 1, s.c1, s.late ? S.hull : S.plaster, -0.45, 0, -1.2); for (const [w, h] of [[1.3, 0.42], [0.42, 1.3]]) b.box(w, h, 0.08, g, S.neon, -2.2, 6.4 - h / 2, 0.82); helipad(b, s, -2.2, 7.3, -1.2, 1.35); b.box(2.9, 0.12, 1.8, s.c1, S.metal, 2.6, 1.35, 2.4); for (const x of [1.4, 3.8]) b.box(0.12, 1.35, 0.12, s.steel, S.metal, x, 0, 3.1); entry(b, s, 2.6, 1.82, 2, 1.1); b.box(0.75, 0.62, 1.4, s.white, S.plain, 3.2, 0.14, 2.8); b.box(0.77, 0.12, 1.42, g, S.plain, 3.2, 0.42, 2.8); b.box(0.5, 0.08, 0.2, '#58a8ff', S.neon, 3.2, 0.76, 2.4); clutter(b, s, 3, 2.6, 4.8, 3, 1.6, -1.4); clutter(b, s, 1.6, 4, 2, 2, 4, -1); for (const x of [-4.2, -3, -0.6]) tree(b, s, x, 2.8, 1.2); lampost(b, s, 0.4, 3.4); }); // prettier-ignore
M('worship1', 'Bell hall', 7, 8, 12, (b, s) => { ground(b, s, 7, 8); b.box(4.6, 0.3, 6.4, s.base[0], s.base[1], 0, 0, -0.5); const N = 6; for (let i = 0; i < N; i++) { const z = 2.4 - i * 1.02, h = 3 + i * 0.55, c = i % 2 ? s.wall : mix(s.wall, '#f0ece0', 0.5); b.gable(1.04, 4.4 - i * 0.12, h, 0.3, s.late ? s.white : s.rc, s.rm, { x: 0, z: 0, ends: [c, i ? S.plaster : S.screen], ow: 0, ov: 0.1 }); b.list.pop(); b.at(0, 0, z, PI / 2, (q) => q.gable(1.04, 4.4 - i * 0.12, h, 0.3, s.late ? s.white : s.rc, s.rm, { ends: [i === 0 ? s.white : c, i === 0 ? S.fins : S.plaster], ow: 0, ov: 0.1 })); } door(b, s, 0, 2.94, 0.8, 1.2); b.box(1.1, 8, 0.7, s.wall, s.late ? S.hull : s.base[1], 2.7, 0, 1.6); b.box(1.12, 1.3, 0.72, s.dark, 0, 2.7, 6.1, 1.6); b.box(0.2, 1.34, 0.74, s.wall, S.plaster, 2.2, 6.1, 1.6); b.box(0.2, 1.34, 0.74, s.wall, S.plaster, 3.2, 6.1, 1.6); b.lathe([[0.32, 0], [0.24, 0.2], [0.16, 0.5], [0, 0.6]], 8, '#c79a3e', S.metal, 2.7, 6.4, 1.62, { sm: 1 }); b.cyl(0.6, 0.02, 2.4, 4, s.rc, s.rm, 2.7, 8, 1.6); b.box(0.34, 0.34, 0.05, s.glow, S.neon, 0, 2.6, 2.95); for (const x of [-2.9, -2.8]) tree(b, s, x, x < -2.85 ? 2.8 : -1, 1.4); lampost(b, s, -1.6, 3.6); }); // prettier-ignore
M('worship2', 'Domed temple', 8, 8, 10, (b, s) => { ground(b, s, 8, 8); b.box(6.8, 0.4, 6, s.base[0], s.base[1], 0, 0, -0.5); b.box(5.2, 2.6, 4.6, s.wall, S.arch, 0, 0.4, -0.8, { pw: 0.65, fh: 1.3, top: s.pave }); b.box(5.4, 0.2, 4.8, s.trim, S.plaster, 0, 3, -0.8); b.cyl(2, 1.9, 0.9, 16, s.wall, S.screen, 0, 3.2, -0.8, { nu: 16 }); b.dome(2, 2, 16, 5, s.late ? s.glass : s.reg === 'desert' ? '#3f8f94' : s.rc, s.late ? S.fins : S.metal, 0, 4.1, -0.8); b.cyl(0.05, 0.01, 0.9, 4, '#e6b53c', S.metal, 0, 6.05, -0.8); b.ring(0.24, 0.045, 10, '#e6b53c', S.metal, 0, 7.1, -0.8); for (const x of [-3, 3]) { b.cyl(0.42, 0.32, 6.4, 10, mix(s.wall, '#d8d2c2', 0.6), S.plaster, x, 0, 1.8); b.cyl(0.56, 0.56, 0.14, 10, s.trim, S.plaster, x, 5, 1.8); b.cyl(0.36, 0.36, 0.9, 8, s.white, S.screen, x, 6.4, 1.8, { nu: 8 }); b.dome(0.4, 0.62, 8, 3, s.rc, S.metal, x, 7.3, 1.8); } for (let i = 0; i < 6; i++) b.cyl(0.13, 0.11, 2, 7, s.white, S.stone, -2 + i * 0.8, 0.4, 2.1); b.box(4.6, 0.3, 1.1, s.trim, S.plaster, 0, 2.4, 1.9); b.box(1.6, 0.08, 1.4, '#2a7488', S.water, 0, 0.04, 3.2); stairs(b, 2, 3, 0, 2.5, s.base[0], 0.13, 0.18); tree(b, s, -3.3, 3.2, 1.3); tree(b, s, 3.3, 3.2, 1.3); }); // prettier-ignore
M('market', 'Shopping hall', 11, 8.6, 5.6, (b, s) => { ground(b, s, 11, 8.6); for (const x of [-1, 1]) { b.box(4, 2.7, 6, s.walls[x > 0 ? 1 : 0], s.late ? S.hull : S.slab, x * 3.3, 0, -0.9, { pw: 1.2, fh: 0.9 }); b.box(3.6, 1, 0.08, s.white, S.shop, x * 3.3, 0.06, 2.12, { pw: 0.45, fh: 1 }); b.box(2.6, 1.1, 0.1, x > 0 ? s.c1 : s.c2, S.show, x * 3.3, 1.35, 2.14, { pw: 1, fh: 1 }); b.box(4, 0.1, 1, s.c1, S.metal, x * 3.3, 1.15, 2.5); clutter(b, s, 3.4, 5, 2.7, 4, x * 3.3, -0.9); } b.vault(2.7, 6.6, 2, 8, 2.3, s.glass, s.late ? S.fins : S.glass, { z: -0.7, ends: [s.white, S.shop], pw: 0.55, fh: 0.7 }); b.box(2.6, 2.3, 6.4, s.white, S.shop, 0, 0, -0.7, { pw: 0.45, fh: 1.15, top: 0 }); b.box(2, 0.4, 0.1, s.glow, S.neon, 0, 2.2, 2.62); for (let i = 0; i < 4; i++) { b.box(0.04, 0.02, 1.2, s.white, S.plain, -4.4 + i * 0.9, 0.06, 3.5); } for (const [x, c] of [[-4.8, s.c1], [-3, s.c2], [3.4, '#d8d5cc']]) { b.box(0.62, 0.2, 1.1, c, S.metal, x + 0.4, 0.14, 3.5); b.box(0.52, 0.17, 0.6, s.dark, S.metal, x + 0.4, 0.34, 3.44); } tree(b, s, 1.8, 3.6, 1.2); tree(b, s, -1.6, 3.6, 1.2); lampost(b, s, 5, 3.8); }); // prettier-ignore
M('bank', 'Bank', 6, 6, 13.8, (b, s) => { ground(b, s, 6, 6); b.box(5.2, 2.2, 4.6, s.base[0], s.base[1], 0, 0, -0.4); for (let i = 0; i < 6; i++) b.box(0.32, 2.2, 0.4, s.white, S.stone, -2.3 + i * 0.92, 0.1, 2.05); b.box(5.4, 0.36, 5.2, s.white, S.plaster, 0, 2.2, -0.2, { top: s.pave, tm: S.slab }); b.box(3.8, 1.9, 0.06, s.white, S.shop, 0, 0.1, 1.94, { pw: 0.5, fh: 0.95 }); tower(b, s, 3.8, 3.4, 6, { y: 2.56, z: -0.6, pw: 0.42, fh: 0.75 }); b.at(0, 1.9, 2.36, 0, (q) => { q.cyl(0.42, 0.42, 0.09, 12, '#e6b53c', S.metal, 0, 0, 0); q.cyl(0.26, 0.26, 0.12, 6, s.c1, S.metal, 0, 0, 0); }, PI / 2); stairs(b, 3, 3, 0, 2.3, s.base[0], 0.05); tree(b, s, -2.5, 2.6, 1); tree(b, s, 2.5, 2.6, 1); }); // prettier-ignore

// food and goods
const car = (b, s, x, z, ry, c) =>
  b.at(x, 0, z, ry, (q) => {
    q.box(0.62, 0.22, 1.2, c, S.metal, 0, 0.13, 0);
    q.box(0.54, 0.18, 0.62, s.dark, S.metal, 0, 0.35, -0.05);
  });
const truck = (b, s, x, z, ry, c) =>
  b.at(x, 0, z, ry, (q) => {
    q.box(0.8, 0.95, 1.9, c, S.ribs, 0, 0.25, -0.3);
    q.box(0.76, 0.7, 0.55, s.c1, S.metal, 0, 0.2, 0.98);
    q.box(0.7, 0.26, 0.03, s.dark, S.metal, 0, 0.58, 1.27);
    q.box(0.7, 0.24, 2.2, s.dark, 0, 0, 0.05, 0);
  });
M('farm', 'Farm', 9.6, 7, 5.6, (b, s) => { ground(b, s, 9, 7, S.tar, '#9a8460'); b.box(4.4, 1.7, 3.2, s.wall, s.wm === S.boards ? S.wood : S.ribs, -1.6, 0, -1.4, { pw: 1, fh: 1 }); b.at(-1.6, 0, -1.4, 0, (q) => q.gable(4.4, 3.2, 1, 1.7, s.rc, S.ribs, { ends: [s.wall, S.ribs] })); b.box(1.5, 1.3, 0.06, s.trim, S.wood, -1.6, 0.05, 0.22); b.box(1.6, 0.08, 0.1, s.white, 0, -1.6, 1.36, 0.24); tanks(b, s, 2, 2, -1.8, 0.75, 3.2, '#c3c7c4'); b.rod([2, 3.9, -1.8], [-0.4, 2.5, -1.4], 0.09, s.steel, S.metal); b.box(2, 1.4, 1.8, s.walls[1], s.win, 3, 0, 1.4, { pw: 0.66, fh: 0.8 }); houseRoof(b, s, 2, 1.8, 1.4, 3, 1.4, 0); door(b, s, 3, 2.32, 0.4, 0.7); for (let i = 0; i < 5; i++) b.cyl(0.32, 0.32, 0.5, 8, '#c9a24b', S.wood, -3.9 + (i % 3) * 0.72, i > 2 ? 0.52 : 0.02, 1.6); b.at(-0.4, 0, 1.8, 0.6, (q) => { q.box(0.44, 0.34, 1, s.c1, S.metal, 0, 0.34, 0.1); q.box(0.5, 0.42, 0.44, s.dark, S.metal, 0, 0.66, -0.26); for (const x of [-0.34, 0.34]) { q.at(x, 0.32, -0.3, 0, (e) => e.cyl(0.32, 0.32, 0.16, 8, '#26282a', S.plain, 0, -0.08, 0), 0, PI / 2); q.at(x, 0.2, 0.42, 0, (e) => e.cyl(0.2, 0.2, 0.12, 8, '#26282a', S.plain, 0, -0.06, 0), 0, PI / 2); } }); fence(b, s, 8.8, 6.8, 0.6, 2.4, '#8a6a48'); tree(b, s, 4, -0.4, 1.7); }); // prettier-ignore
M('greenhouse', 'Greenhouses', 6, 6, 2.4, (b, s) => { ground(b, s, 6, 6, S.tar, '#8d7b5e'); const G = mix(s.glass, '#8fc48a', 0.6); for (const x of [-2, 0, 2]) { b.box(1.74, 0.7, 5.4, G, S.fins, x, 0, 0, { pw: 0.6, fh: 0.7, top: 0 }); b.vault(1.74, 5.4, 0.95, 6, 0.7, G, S.fins, { x, ends: [G, S.fins], pw: 0.6, fh: 0.6 }); b.box(0.5, 0.75, 0.05, s.trim, S.wood, x, 0, 2.72); } for (const x of [-1, 1]) { b.box(0.16, 0.4, 5.2, '#4a6638', S.leaf, x, 0, 0); } }, { join: 1 }); // prettier-ignore
M('foodplant', 'Food works', 11, 7.8, 7.5, (b, s) => { ground(b, s, 9, 7, S.tar, '#8b8a84'); b.box(5.4, 2.6, 4.4, mix(s.wall, '#e8e6dc', 0.5), S.ribs, -1.4, 0, -0.9, { pw: 1, fh: 1, top: s.pave, tm: S.slab }); b.box(5.42, 0.34, 4.42, s.c2, S.plain, -1.4, 1.8, -0.9); b.box(5, 0.5, 0.05, s.white, S.shop, -1.4, 2, 1.32, { pw: 0.5, fh: 0.5 }); dock(b, s, -3.4, 1.32, 4); clutter(b, s, 4.6, 3.6, 2.6, 5, -1.4, -0.9); tanks(b, s, 3, 2.3, -2.2, 0.62, 4.4, '#cfd2ce', 1.3); b.box(3.4, 0.3, 0.4, s.steel, S.ribs, 3, 5, -2.2, { pw: 1, fh: 1 }); b.rod([1.6, 5.1, -2.2], [0.4, 2.7, -1.6], 0.14, s.steel, S.metal); b.box(2.4, 1.7, 2, s.wall, s.win, 3, 0, 0.5, { pw: 0.6, fh: 0.85 }); b.box(2.5, 0.12, 2.1, s.trim, S.plaster, 3, 1.7, 0.5); stack(b, s, 1.6, -0.6, 5.4, 0.2); truck(b, s, -2.1, 2.6, 0, s.white); truck(b, s, 0.6, 2.6, PI, '#d8d2c0'); b.at(0.9, 3.1, 1.35, 0, (q) => q.cyl(0.6, 0.6, 0.08, 12, '#e8b63c', S.neon, 0, 0, 0), PI / 2); }); // prettier-ignore
const wheel = (b, r, c) => {
  b.at(
    0,
    0,
    0,
    0,
    (q) => {
      q.ring(r, r * 0.09, 14, c, S.metal, 0, 0, 0, { k: 3 });
      q.cyl(r * 0.16, r * 0.16, r * 0.24, 6, c, S.metal, 0, -r * 0.12, 0);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * PI;
        q.rod([Math.cos(a) * r, 0, Math.sin(a) * r], [-Math.cos(a) * r, 0, -Math.sin(a) * r], r * 0.05, c, S.metal);
      }
    },
    0,
    PI / 2,
  );
};
M('mine', 'Mine', 9, 8, 9, (b, s) => { ground(b, s, 9, 8, S.tar, '#7d6f5e'); const c = s.reg === 'inventors' ? s.trim : '#b5533a', T = 7; for (const i of [-1, 1]) for (const j of [-1, 1]) b.rod([-1.5 + i * 1.1, 0, -1.6 + j * 1.1], [-1.5 + i * 0.45, T, -1.6 + j * 0.45], 0.12, c, S.metal); for (const y of [1.8, 3.6, 5.4]) { const e = 1.1 - (y / T) * 0.65; for (const i of [-1, 1]) { b.rod([-1.5 - e, y, -1.6 + i * e], [-1.5 + e, y, -1.6 + i * e], 0.06, c, S.metal); b.rod([-1.5 + i * e, y, -1.6 - e], [-1.5 + i * e, y, -1.6 + e], 0.06, c, S.metal); } } b.rod([-1.5, T, -1.2], [-1.5, 0.4, 2], 0.13, c, S.metal); b.box(1.5, 0.12, 1.5, c, S.metal, -1.5, T, -1.6); for (const x of [-1.8, -1.2]) b.part('wheel' + (x < -1.5 ? 1 : 2), 'wheel', [x, T + 0.85, -1.5], 'x', (q) => wheel(q, 0.75, s.dark)); b.box(2, 1.8, 2, s.wall, S.ribs, -1.5, 0, -1.6, { pw: 1, fh: 1 }); b.box(2.4, 1.6, 1.8, s.walls[1], s.win, -3, 0, 2.2, { pw: 0.6, fh: 0.8 }); houseRoof(b, s, 2.4, 1.8, 1.6, -3, 2.2, 0); b.rod([-0.4, 1.2, -1.6], [2, 3.6, 0], 0.22, s.steel, S.ribs); b.box(1.4, 1.6, 1.4, s.wall, S.ribs, 2.2, 2.8, 0.2, { pw: 1, fh: 1 }); for (const i of [-0.5, 0.5]) for (const j of [-0.4, 0.8]) b.box(0.12, 2.8, 0.12, s.dark, S.metal, 2.2 + i, 0, j); b.cyl(1.5, 0.1, 1.5, 9, '#4a4540', S.rock, 2.9, 0, -2.3); b.cyl(1.1, 0.1, 1, 8, '#8a6a4a', S.rock, 2.4, 0, 0.3); b.cyl(1, 0.05, 0.9, 8, '#5a544c', S.rock, 3.4, 0, 2.7); truck(b, s, 0.6, 2.7, 1.2, '#d8a83a'); lampost(b, s, -0.6, 3.6); }); // prettier-ignore
M('factory', 'Factory', 10, 8.6, 8.5, (b, s) => { ground(b, s, 10, 8, S.tar, '#86847e'); for (let i = 0; i < 4; i++) { const x = -3.6 + i * 1.7; b.at(x, 0, -0.8, -PI / 2, (q) => { q.gable(5.4, 1.7, 0.42, 2.4, s.rc, s.rm === S.green ? S.ribs : s.rm, { ends: [s.wall, S.plaster], one: 1, ov: 0, ow: 0, t: 0.06 }); q.box(5, 0.62, 0.05, s.white, S.shop, 0, 2.5, -0.88, { pw: 0.5, fh: 0.62, top: 0 }); }); } b.box(6.8, 2.4, 5.4, s.wall, s.reg === 'forest' || s.reg === 'north' ? S.boards : S.holes, -1.05, 0, -0.8, { pw: 0.85, fh: 1.2, top: 0 }); dock(b, s, -3.5, 1.92, 4, '#4f585e', 1.05); b.box(2.2, 3.4, 3, s.walls[1], s.win, 3.7, 0, -1.9, { pw: 0.55, fh: 0.85 }); b.box(2.3, 0.14, 3.1, s.trim, S.plaster, 3.7, 3.4, -1.9); clutter(b, s, 2, 2.6, 3.54, 2, 3.7, -1.9); stack(b, s, 2.9, 0.5, 7, 0.3); stack(b, s, 3.9, 0.5, 6.2, 0.3); tanks(b, s, 2, 3.1, 2.1, 0.5, 1.3, '#c4b28c', 1.2); b.line([[3.1, 1.6, 2.1], [3.1, 2, 1.2], [2.4, 2, 0.6]], 0.08, s.trim, S.metal); truck(b, s, -2.1, 3, 0, s.c2); car(b, s, 0.6, 3.2, 0.2, s.c1); b.box(1.8, 0.5, 0.08, s.c1, S.neon, -1.05, 1.62, 1.96); }); // prettier-ignore
M('lab', 'Laboratories', 8.5, 7, 6.5, (b, s) => { ground(b, s, 8, 7); const W = mix(s.wall, '#eceeea', 0.7); b.box(5, 2.6, 4, W, S.ribbon, -1.2, 0, -0.9, { pw: 0.5, fh: 0.87 }); b.box(5.2, 0.16, 4.2, s.trim, S.plaster, -1.2, 2.6, -0.9, { top: s.pave, tm: S.slab }); b.box(2.2, 4.2, 2.4, s.glass, s.late ? S.fins : S.glass, 1.7, 0, -1.6, { pw: 0.44, fh: 0.84 }); b.cyl(1.05, 1.05, 0.9, 12, W, S.slab, -2.3, 2.76, -1, { nu: 8 }); b.dome(1.08, 1.05, 12, 4, s.steel, S.metal, -2.3, 3.66, -1); b.box(0.3, 0.9, 0.5, s.dark, 0, -2.3, 3.9, -0.2); b.at(1.7, 4.4, -1.6, 0.6, (q) => { q.cyl(0.12, 0.09, 0.5, 6, s.steel, S.metal); q.at(0, 0.6, 0, 0, (e) => dish(e, s, 0.95), 0.8); }); b.box(2, 1.8, 1.8, s.wall, s.late ? S.hull : S.plaster, 2.4, 0, 1.4); b.box(1.6, 0.5, 0.06, '#62d8c4', S.shop, 2.4, 0.9, 2.32, { pw: 0.4, fh: 0.5 }); tanks(b, s, 2, 3.3, -0.6, 0.3, 1.8, s.white, 0.66); entry(b, s, -1.2, 1.12, 1.6, 1); clutter(b, s, 2, 3, 2.76, 3, 0.3, -0.8); b.box(2.6, 0.08, 1.1, '#4f6a3a', S.green, -2.4, 0.04, 2.6); tree(b, s, -3, 2.6, 1.2); tree(b, s, -1.8, 2.7, 1); lampost(b, s, 0.6, 2.8); }); // prettier-ignore

// power
export const cooling = (b, s, x, z, r, h, c = '#cfcbc0') => {
  b.lathe(
    [
      [r, 0.35],
      [r * 0.84, h * 0.3],
      [r * 0.68, h * 0.62],
      [r * 0.66, h * 0.8],
      [r * 0.73, h],
    ],
    18,
    c,
    S.slab,
    x,
    0,
    z,
    { sm: 1, us: 0.6, vs: 0.6 },
  );
  b.lathe(
    [
      [r * 0.71, h],
      [r * 0.64, h * 0.82],
      [r * 0.6, h * 0.72],
      [0, h * 0.7],
    ],
    14,
    dim(c, 0.55),
    S.plain,
    x,
    0,
    z,
    { sm: 1 },
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 2 * PI;
    b.rod(
      [x + Math.sin(a) * r * 1.06, 0, z + Math.cos(a) * r * 1.06],
      [x + Math.sin(a + 0.2) * r * 0.99, 0.4, z + Math.cos(a + 0.2) * r * 0.99],
      0.05,
      dim(c, 0.8),
      S.plaster,
    );
  }
  b.puff(x, h, z, r * 1.4);
};
M('nuclear', 'Nuclear power station', 14, 11, 9, (b, s) => { ground(b, s, 14, 11, S.slab, '#a5a29a'); cooling(b, s, -4.2, -2.4, 2.4, 8); cooling(b, s, 1, -2.8, 2.4, 8); for (const x of [-3.4, 0.2]) { b.cyl(1.35, 1.35, 2.4, 14, mix(s.wall, '#dedcd2', 0.7), S.slab, x, 0, 2.2, { top: 0, nu: 10, nv: 3 }); b.dome(1.36, 1.2, 12, 3, '#d9d7cc', S.plaster, x, 2.4, 2.2); b.cyl(1.38, 1.38, 0.2, 12, s.c1, S.plaster, x, 2.1, 2.2, { top: 0 }); } b.box(5.6, 1.8, 2, s.wall, S.ribs, -1.6, 0, 3.9, { pw: 1, fh: 1, top: s.rc, tm: S.ribs }); b.box(5.2, 0.4, 0.05, s.white, S.shop, -1.6, 1.2, 4.92, { pw: 0.4, fh: 0.4 }); b.box(3, 2.6, 2.6, s.walls[1], s.win, 4.6, 0, 1.6, { pw: 0.6, fh: 0.86 }); b.box(3.1, 0.14, 2.7, s.trim, S.plaster, 4.6, 2.6, 1.6); clutter(b, s, 2.6, 2.2, 2.74, 2, 4.6, 1.6); stack(b, s, 2.3, 1, 6, 0.18); b.box(2.6, 0.9, 0.6, s.steel, S.ribs, 4.8, 0, -0.8, { pw: 1, fh: 1 }); for (const x of [3.8, 4.8, 5.8]) { b.box(0.12, 2.6, 0.12, s.steel, S.metal, x, 0, -3); b.box(0.9, 0.09, 0.09, s.steel, S.metal, x, 2.3, -3); b.rod([x, 2.3, -3], [x, 1, -0.8], 0.02, s.dark, S.metal, 3); } b.box(0.8, 0.8, 0.05, '#e8c84a', S.hazard, 4.6, 1.7, 2.94); fence(b, s, 13.8, 10.8, 0.9, 2.2); }); // prettier-ignore
export const panels = (b, s, w, d, nx, nz, c = s.dark) => {
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const x = ((i + 0.5) / nx - 0.5) * w,
        z = ((j + 0.5) / nz - 0.5) * d;
      b.at(
        x,
        0.5,
        z,
        0,
        (q) => q.box((w / nx) * 0.93, 0.05, (d / nz) * 0.72, s.steel, S.metal, 0, 0, 0, { pw: 0.35, fh: 0.35, top: c, tm: S.solar }),
        0.5,
      );
      b.box(0.08, 0.5, 0.08, s.steel, S.metal, x, 0, z);
    }
};
M('solar', 'Solar field', 8, 7, 0.8, (b, s) => { ground(b, s, 8, 7, S.tar, s.reg === 'desert' ? '#c8a878' : mix('#8c9464', s.pave, 0.4)); panels(b, s, 7.8, 6.6, 4, 5); b.box(0.7, 0.8, 0.5, s.white, S.ribs, 3.5, 0, 3.1, { pw: 1, fh: 1 }); }, { join: 1 }); // prettier-ignore

// soldiers
export const camo = (s) => (s.reg === 'desert' ? '#a88f62' : s.reg === 'north' ? '#8b969c' : s.reg === 'coast' ? '#66767e' : '#66704e');
M('barracks', 'Barracks', 9, 6, 6, (b, s) => { ground(b, s, 9, 6, S.slab, '#98958a'); const c = mix(camo(s), s.wall, 0.45); b.box(6.2, 2.5, 2.8, c, s.win, -1.2, 0, -1.3, { pw: 0.62, fh: 0.83 }); houseRoof(b, { ...s, wall: c }, 6.2, 2.8, 2.5, -1.2, -1.3, 0); b.box(2.2, 1.6, 4, dim(c, 0.9), S.slab, 3.1, 0, -0.7, { pw: 1, fh: 0.8, top: s.dark, tm: S.metal }); for (const z of [0]) { b.box(1.7, 1.2, 0.06, '#4d5549', S.ribs, 3.1, 0.05, 1.33 + z, { pw: 1, fh: 1 }); b.box(1.8, 0.16, 0.08, '#e0bc3a', S.hazard, 3.1, 1.26, 1.34); } door(b, s, -1.2, 0.12, 0.6, 0.85); b.box(0.9, 0.9, 0.06, s.c1, S.plaster, -1.2, 1.3, 0.14); flagpole(b, s, -3.9, 0, 1.6, 3.6); for (let i = 0; i < 5; i++) b.box(0.5, 0.26, 0.3, '#a59872', S.cloth, -2.7 + i * 0.5, 0.05, 2.5); for (let i = 0; i < 4; i++) b.box(0.5, 0.24, 0.3, '#a59872', S.cloth, -2.45 + i * 0.5, 0.31, 2.5); lampost(b, s, 1.4, 2.4, 1.8); mast(b, s, 3.7, 1.6, -2, 2.4, 0.05); }); // prettier-ignore
export const watch = (b, s, x, z, h, c) => {
  for (const i of [-1, 1]) for (const j of [-1, 1]) b.rod([x + i * 0.5, 0, z + j * 0.5], [x + i * 0.36, h, z + j * 0.36], 0.06, c, S.metal);
  b.box(1.1, 0.4, 1.1, c, S.metal, x, h, z, { under: 1 });
  b.box(0.96, 0.4, 0.96, s.glass, S.shop, x, h + 0.4, z, { pw: 0.32, fh: 0.4, top: 0 });
  b.box(1.3, 0.12, 1.3, dim(c, 0.8), S.metal, x, h + 0.8, z);
  b.lamp(x, h + 0.7, z + 0.7, 0.8);
};
M('base', 'Army base', 14, 12, 7.5, (b, s) => { const c = camo(s); ground(b, s, 14, 12, S.tar, '#8a867a'); b.box(4.4, 2, 3, mix(c, s.wall, 0.4), s.win, -3.6, 0, -3.2, { pw: 0.6, fh: 1 }); b.box(4.6, 0.18, 3.2, dim(c, 0.8), S.plaster, -3.6, 2, -3.2, { top: s.pave, tm: S.slab }); b.box(1.8, 1.1, 1.6, c, S.ribbon, -3.6, 2.18, -3.2, { pw: 0.45, fh: 1.1 }); mast(b, s, -5, 2.18, -3.8, 4, 0.07); b.at(-2.2, 2.2, -3.6, -0.5, (q) => dish(q, s, 0.6, c), 0.8); for (const x of [1.6, 4.6]) { b.vault(2.7, 4, 1.7, 8, 0.1, c, S.ribs, { x, z: -3.2, ends: [dim(c, 0.75), S.ribs], pw: 0.8, fh: 1 }); b.box(1.7, 1.2, 0.06, dim(c, 0.5), S.ribs, x, 0.06, -1.18, { pw: 1, fh: 1 }); } helipad(b, s, -3.8, 0.04, 2, 1.7); for (let i = 0; i < 3; i++) b.at(1.6 + i * 1.5, 0, 1.6, 0.2, (q) => { q.box(0.9, 0.3, 1.6, dim(c, 0.9), S.metal, 0, 0.12, 0); q.box(0.65, 0.26, 0.7, c, S.metal, 0, 0.42, -0.1); q.rod([0, 0.56, 0.2], [0, 0.6, 1.3], 0.05, dim(c, 0.7), S.metal); }); b.box(12.6, 0.02, 0.1, s.white, S.plain, 0, 0.06, 0); for (const [x, z] of [[-6.2, 5.2], [6.2, 5.2], [6.2, -5.2]]) watch(b, s, x, z, 2.6, dim(c, 0.8)); for (const x of [-1, 1]) b.box(5, 1.1, 0.3, '#b3aea0', S.slab, x * 4.2, 0, 5.6, { pw: 1, fh: 1.1 }); b.box(13.4, 1.1, 0.3, '#b3aea0', S.slab, 0, 0, -5.8, { pw: 1, fh: 1.1 }); for (const x of [-1, 1]) b.box(0.3, 1.1, 11.4, '#b3aea0', S.slab, x * 6.8, 0, -0.1, { pw: 1, fh: 1.1 }); flagpole(b, s, -1, 0, 4.4, 3.8); b.box(0.9, 1.1, 0.9, s.wall, S.shop, 1.4, 0, 5, { pw: 0.45, fh: 1.1 }); b.part('bar', 'door', [0.95, 0.75, 5.6], 'z', (q) => q.box(2.4, 0.09, 0.09, '#d8a83a', S.hazard, -1.2, 0, 0)); }); // prettier-ignore
M('radar', 'Radar', 5, 5, 8, (b, s) => { const c = camo(s); ground(b, s, 5, 5, S.slab, '#9a978d'); b.box(2.6, 1.5, 2.2, mix(c, s.wall, 0.5), S.holes, -0.6, 0, -0.6, { pw: 0.65, fh: 1.5 }); b.cyl(0.7, 0.5, 3.6, 8, '#c4c0b4', S.slab, -0.6, 1.5, -0.6); b.cyl(1.05, 1.05, 0.14, 10, s.steel, S.metal, -0.6, 5, -0.6); b.part('dish', 'turret', [-0.6, 5.2, -0.6], 'y', (q) => { q.cyl(0.2, 0.16, 0.6, 8, s.dark, S.metal); q.at(0, 1.1, 0.15, 0, (e) => { e.solid((tri) => { const n = 6, w = 3, h = 1.3; for (let i = 0; i < n; i++) { const f = (j) => { const t = j / n - 0.5; return [t * w, t * t * 1.6]; }, [x0, z0] = f(i), [x1, z1] = f(i + 1); const a = [x0, -h / 2, z0], d = [x1, -h / 2, z1], g = [x1, h / 2, z1 + 0.12], k = [x0, h / 2, z0 + 0.12], uv = [[i, 0], [i + 1, 0], [i + 1, 2], [i, 2]]; tri([a, d, g], [uv[0], uv[1], uv[2]]); tri([a, g, k], [uv[0], uv[2], uv[3]]); tri([d, a, k], [uv[1], uv[0], uv[3]]); tri([d, k, g], [uv[1], uv[3], uv[2]]); } }, '#d8d8d0', S.slab); e.rod([0, -0.3, 0.1], [0, -0.1, 0.9], 0.04, s.dark, S.metal); e.box(0.24, 0.2, 0.2, s.c1, S.metal, 0, -0.16, 0.9); }); }); b.ball(0.85, 10, 6, s.white, S.slab, 1.5, 1.2, 1.1, { nu: 8, nv: 5 }); b.cyl(0.7, 0.7, 0.6, 10, '#b3aea0', S.slab, 1.5, 0, 1.1); fence(b, s, 4.9, 4.9, 0.8, 1.2); mast(b, s, 1.6, 0, -1.6, 3.4, 0.05); }); // prettier-ignore
export const berm = (b, w, d, h, x, z, c, ry = 0) =>
  b.at(x, 0, z, ry, (q) => q.loft(rect(w, d), [[0], [h, 0.82, 0.35]], c, S.soil, { top: '#77804c', tm: S.green }));
M('airdefence', 'Air defense site', 6, 6, 3.6, (b, s) => { const c = camo(s); ground(b, s, 6, 6, S.tar, mix('#8d8468', s.pave, 0.4)); for (let i = 0; i < 4; i++) berm(b, 4.6, 1, 0.8, Math.sin((i * PI) / 2) * 2.45, Math.cos((i * PI) / 2) * 2.45, i ? '#8a7450' : '#8a7450', (i * PI) / 2); b.cyl(1.1, 1.1, 0.16, 12, '#a5a29a', S.slab); b.part('launcher', 'turret', [0, 0.2, 0], 'y', (q) => { q.cyl(0.6, 0.5, 0.35, 10, dim(c, 0.8), S.metal); q.box(1.2, 0.5, 0.7, c, S.metal, 0, 0.3, 0); q.at(0, 0.95, -0.2, 0, (e) => { for (const x of [-0.42, 0.42]) for (const y of [0, 0.44]) { e.box(0.4, 0.4, 2.1, y ? c : dim(c, 0.88), S.metal, x, y, 0.3); e.box(0.3, 0.3, 0.05, s.dark, 0, x, y + 0.05, 1.36); } }, -0.65); }); b.box(1.2, 0.8, 1.4, c, S.metal, 1.6, 0.1, -1.3); b.at(1.6, 1, -1.3, 0.4, (q) => { q.box(1, 0.9, 0.12, '#cfd0c4', S.slab, 0, 0.1, 0, { pw: 0.25, fh: 0.25 }); }, -0.3); b.box(0.8, 0.8, 0.8, dim(c, 0.9), S.slab, -1.6, 0, -1.4); for (let i = 0; i < 6; i++) b.box(0.44, 0.22, 0.26, '#a59872', S.cloth, -1.9 + (i % 3) * 0.44, 0.06 + (i > 2 ? 0.23 : 0), 1.5); }); // prettier-ignore

// travel
M('airport', 'Airport', 16, 8.7, 12, (b, s) => { ground(b, s, 16, 8, S.slab, '#a3a29c'); const n = 6; b.box(13, 2, 4, s.glass, s.late ? S.fins : S.glass, -1, 0, -0.6, { pw: 0.6, fh: 1 }); for (let i = 0; i < n; i++) b.vault(13 / n + 0.02, 5.2, 0.85, 6, 2 + (i % 2) * 0.14, s.late ? s.white : mix(s.rc, '#d8d8d0', 0.55), s.late ? S.hull : S.metal, { x: -1 - 6.5 + (13 / n) * (i + 0.5), z: -0.5, ends: [s.white, S.shop], pw: 1, fh: 0.8 }); for (let i = 0; i <= n; i++) b.box(0.14, 2.05, 0.14, s.white, S.metal, -7.5 + (13 / n) * i, 0, 2); b.box(13.2, 0.9, 0.05, s.white, S.shop, -1, 0.06, 1.44, { pw: 0.65, fh: 0.9, top: 0 }); for (const x of [-5.4, -1, 3.4]) { b.box(0.7, 0.6, 1.9, s.white, S.ribbon, x, 0.9, -3.4, { pw: 0.4, fh: 0.6 }); b.box(0.16, 0.9, 0.16, s.steel, S.metal, x, 0, -4.1); } b.cyl(0.6, 0.42, 7.4, 10, mix(s.wall, '#dcdad0', 0.6), S.slab, 6.7, 0, 0, { nu: 6, nv: 8 }); b.cyl(0.7, 1.15, 0.5, 10, s.white, S.plaster, 6.7, 7.4, 0); b.cyl(1.05, 1.25, 0.7, 10, s.glass, S.shop, 6.7, 7.9, 0, { nu: 10, top: 0 }); b.cyl(1.35, 1.2, 0.18, 10, s.c1, S.metal, 6.7, 8.6, 0); mast(b, s, 6.7, 8.78, 0, 1.6, 0.05); b.box(1.8, 0.4, 0.08, s.glow, S.neon, -1, 2.95, 2.13); for (const x of [-6, -3.6, 1, 4]) car(b, s, x, 3.2, PI / 2, b.pick([s.c1, s.c2, s.white, '#7b8488'])); lampost(b, s, -2.4, 3.6); lampost(b, s, 2.4, 3.6); tree(b, s, 6.4, 3, 1.5); tree(b, s, -7.4, 3.2, 1.5); }); // prettier-ignore
export const strip = (b, s, end) => {
  b.box(6, 0.05, 8, '#585b5e', S.tar);
  for (const x of [-2.8, 2.8]) b.box(0.12, 0.02, 8, s.white, S.plain, x, 0.05, 0);
  if (end) {
    for (let i = 0; i < 8; i++) b.box(0.32, 0.02, 1.8, s.white, S.plain, -2.24 + i * 0.64, 0.05, -2.6);
    b.box(5.4, 0.02, 0.2, s.white, S.plain, 0, 0.05, -3.8);
    for (let i = 0; i < 6; i++) b.box(0.12, 0.08, 0.12, '#58e07a', S.neon, -2.5 + i, 0.05, -3.95);
    b.box(0.3, 0.02, 2, s.white, S.plain, 0, 0.05, 1.4);
  } else for (const z of [-2.7, 1.3]) b.box(0.3, 0.02, 2.4, s.white, S.plain, 0, 0.05, z);
  for (const x of [-2.95, 2.95]) for (const z of [-3, -1, 1, 3]) b.box(0.09, 0.09, 0.09, s.late ? s.glow : '#ffd98a', S.neon, x, 0.05, z);
};
M('runway', 'Runway', 6, 8, 0.15, (b, s) => strip(b, s, 0), { join: 1, flat: 1 });
M('runway_end', 'Runway end', 6, 8, 0.15, (b, s) => strip(b, s, 1), { join: 1, flat: 1 });
M('hangar', 'Hangar', 9, 8, 4.6, (b, s) => { ground(b, s, 9, 8, S.slab, '#a3a29c'); const c = mix(s.rc, '#b9bdbb', 0.5); b.vault(8, 6, 3.6, 12, 0.5, c, S.ribs, { z: -0.7, ends: [mix(s.wall, '#c9c9c0', 0.4), S.ribs], pw: 1, fh: 1 }); b.box(8, 0.5, 6, '#a9a59a', S.slab, 0, 0, -0.7, { top: 0 }); b.box(5.6, 2.5, 0.05, '#23282b', 0, 0, 0.04, 2.32); for (const x of [-1, 1]) b.part(x < 0 ? 'door1' : 'door2', 'door', [x * 2.6, 0.04, 2.42], 'x', (q) => q.box(2.7, 2.5, 0.07, x > 0 ? s.c1 : s.c1, S.ribs, 0, 0, 0, { pw: 0.8, fh: 1 })); b.box(5.8, 0.18, 0.14, s.white, S.metal, 0, 2.55, 2.42); for (const x of [-1.9, 1.9]) b.box(0.4, 0.14, 0.1, '#ffe0a0', S.neon, x, 2.9, 2.36); b.lamp(0, 2.6, 3, 1); for (const z of [-2.6, -0.6, 1.2]) b.vault(8.14, 0.16, 3.68, 12, 0.5, dim(c, 0.75), S.metal, { z }); tanks(b, s, 1, 4, 2.9, 0.3, 0.9, '#c94a3a'); }); // prettier-ignore
const BOX = ['#b5482f', '#2f6f94', '#d0a03c', '#5c8a5a', '#8a8f92', '#a85a7a', '#d6d2c4'];
export const crate = (b, x, y, z, c, along = 1) =>
  b.box(along ? 1.9 : 0.78, 0.8, along ? 0.78 : 1.9, c, S.ribs, x, y, z, { pw: 1, fh: 1, top: dim(c, 1.08) });
M('containers', 'Container yard', 6, 4, 2.5, (b, s) => { ground(b, s, 6, 4, S.tar, mix('#85847e', s.pave, 0.5)); const c = [...BOX, s.c1, s.c2]; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const n = Math.floor(b.r() * 3.4); for (let q = 0; q < n; q++) crate(b, -2 + i * 2, 0.06 + q * 0.81, -1.4 + j * 0.92, b.pick(c)); } }, { join: 1 }); // prettier-ignore
M('portshed', 'Port shed', 11, 6, 3, (b, s) => { ground(b, s, 11, 6, S.slab, '#a09d94'); b.box(10, 2, 4, s.wall, S.ribs, 0, 0, -0.7, { pw: 1, fh: 1 }); b.gable(10, 4, 0.9, 2, s.rc, S.ribs, { z: -0.7, ends: [s.wall, S.ribs], ov: 0.3 }); dock(b, s, -4.1, 1.32, 7, '#566066', 0.98); b.box(9.6, 0.34, 0.05, s.white, S.shop, 0, 1.58, 1.33, { pw: 0.5, fh: 0.34, top: 0 }); for (let i = 0; i < 4; i++) b.box(0.8, 0.3, 0.6, s.steel, S.ribs, -3.6 + i * 2.4, 2.75, -0.7, { pw: 1, fh: 1 }); crate(b, -3.6, 0.06, 2.4, s.c1); crate(b, -3.6, 0.87, 2.4, '#d0a03c'); crate(b, 1.2, 0.06, 2.4, '#2f6f94'); truck(b, s, 3.8, 2.1, PI / 2, s.c2); lampost(b, s, -1.2, 2.6, 1.9); }); // prettier-ignore
M('crane', 'Harbor crane', 6, 9, 11, (b, s) => { const c = s.late ? s.white : s.c1, L = 5.6; for (const x of [-1.9, 1.9]) { for (const z of [-1.4, 1.4]) { b.box(0.26, L, 0.26, c, S.metal, x, 0.2, z); b.box(0.44, 0.24, 0.8, s.dark, S.metal, x, 0, z); } b.box(0.2, 0.24, 2.9, c, S.metal, x, 2.4, 0); b.rod([x, 2.6, -1.3], [x, L, 1.3], 0.08, c, S.metal); } for (const z of [-1.4, 1.4]) b.box(4, 0.26, 0.26, c, S.metal, 0, L, z); for (const x of [-0.5, 0.5]) b.box(0.16, 0.3, 8.8, c, S.metal, x, L + 0.26, 0); for (let i = 0; i < 9; i++) b.box(1, 0.08, 0.1, c, S.metal, 0, L + 0.36, -4.2 + i * 1.05); for (const x of [-0.5, 0.5]) { b.rod([x, L + 0.5, -0.8], [x * 0.3, L + 3.6, 0], 0.09, c, S.metal); b.rod([x, L + 0.5, 0.8], [x * 0.3, L + 3.6, 0], 0.09, c, S.metal); } b.rod([0, L + 3.6, 0], [0, L + 0.5, 4.1], 0.04, s.dark, S.metal); b.rod([0, L + 3.6, 0], [0, L + 0.5, -4.1], 0.04, s.dark, S.metal); b.box(1.3, 0.8, 1.6, s.wall, S.ribs, 0, L + 0.56, -2.4, { pw: 1, fh: 1 }); b.part('trolley', 'door', [0, L + 0.2, 2.6], 'z', (q) => { q.box(1, 0.2, 0.8, s.dark, S.metal, 0, -0.1, 0); q.box(0.5, 0.45, 0.5, s.c2, S.shop, 0.6, -0.55, 0, { pw: 0.5, fh: 0.45 }); for (const x of [-0.3, 0.3]) q.rod([x, -0.1, 0], [x, -2.6, 0], 0.02, s.dark, S.metal, 3); q.box(0.78, 0.8, 1.9, '#2f6f94', S.ribs, 0, -3.4, 0, { pw: 1, fh: 1, under: 1 }); }); b.box(0.12, 0.12, 0.12, '#ff4a3a', S.neon, 0, L + 3.6, 0); b.lamp(0, L, 3, 1); }); // prettier-ignore
export const track = (b, x, d, y = 0.06) => {
  b.box(1.1, 0.06, d, '#77706a', S.soil, x, y - 0.02, 0);
  for (const i of [-0.28, 0.28]) b.box(0.05, 0.07, d, '#8d8f90', S.metal, x + i, y + 0.03, 0);
};
M('station', 'Station', 12, 9, 7.6, (b, s) => { ground(b, s, 12, 9, S.slab, '#a29d92'); for (const x of [-1.8, 0.4, 2.6]) track(b, x, 9); for (const x of [-0.7, 1.5]) b.box(0.9, 0.32, 7.6, '#b8b2a4', S.slab, x, 0.04, -0.4); b.vault(6.6, 7, 3.4, 10, 1.6, s.glass, s.late ? S.fins : S.glass, { x: 0.4, z: -0.5, pw: 0.7 }); for (const z of [-4, -2.25, -0.5, 1.25, 3]) b.vault(6.8, 0.2, 3.5, 10, 1.6, s.late ? s.white : s.trim, S.metal, { x: 0.4, z }); for (const x of [-2.9, 3.7]) b.box(0.22, 1.65, 7.2, s.base[0], S.arch, x, 0, -0.5, { pw: 0.9, fh: 1.65 }); b.box(2.6, 3, 7, s.wall, s.win, -4.4, 0, -0.5, { pw: 0.7, fh: 1 }); houseRoof(b, s, 2.6, 7, 3, -4.4, -0.5, 0); b.box(1.5, 5.4, 1.5, s.wall, s.late ? S.hull : s.base[1], -4.4, 0, 3.2); clock(b, s, -4.4, 4.7, 3.97, 0.5); b.box(1.7, 0.16, 1.7, s.trim, S.plaster, -4.4, 5.4, 3.2); b.cyl(1.05, 0.02, 1.3, 4, s.rc, s.rm, -4.4, 5.56, 3.2); b.at(0.4, 0.12, 0.2, 0, (q) => { q.box(0.84, 0.86, 7, s.c1, S.ribbon, 0, 0.12, 0, { pw: 0.5, fh: 0.86, top: s.white, tm: S.metal }); q.loft(rect(0.84, 0.9), [[0.12, 1, 1, 0, 0, 3.9], [0.98, 0.8, 0.3, 0, 0, 3.62]], s.c1, S.metal); }); b.box(1.2, 0.34, 0.06, s.glow, S.neon, 0.4, 5, 3.13); b.box(1.7, 0.95, 6.6, s.walls[1], S.ribbon, 4.9, 0, -0.5, { pw: 0.7, fh: 0.95 }); lampost(b, s, -2.8, 4); lampost(b, s, 5, 3.8); }); // prettier-ignore
M('warehouse', 'Warehouse', 8, 7.4, 3.8, (b, s, k) => { ground(b, s, 8, 6.4, S.tar, '#8a8880'); const c = mix(s.wall, '#b4b8b4', 0.3); b.box(7.4, 2.2, 4.6, c, S.ribs, 0, 0, -0.7, { pw: 1, fh: 1 }); b.box(7.42, 0.26, 4.62, k % 2 ? s.c2 : s.c1, S.plain, 0, 1.75, -0.7); if (['eaves', 'hip', 'steep'].includes(s.roof)) b.gable(7.4, 4.6, s.roof === 'steep' ? 1.5 : 0.8, 2.2, s.rc, S.ribs, { z: -0.7, ends: [c, S.ribs] }); else if (s.roof === 'green') b.box(7.6, 0.16, 4.8, s.trim, S.wood, 0, 2.2, -0.7, { top: s.rc, tm: S.green }); else { b.box(7.5, 0.12, 4.7, s.trim, S.metal, 0, 2.2, -0.7, { top: s.pave, tm: S.slab }); for (let i = 0; i < 4; i++) b.box(1.1, 0.16, 2.8, s.white, S.shop, -2.7 + i * 1.8, 2.32, -0.7, { pw: 0.5, fh: 0.2 }); } dock(b, s, -2.8, 1.62, 5, '#59626a', 1); truck(b, s, -1.4, 2.6 - 0.2, 0, s.white); crate(b, 2.4, 0.06, 2.6, b.pick(BOX)); b.box(1.1, 0.4, 0.06, s.glow, S.neon, 0, 1.68, 1.66); }); // prettier-ignore

// defences: 4 long along x, like today's walls, and joining at the ends
M('wall', 'Blast wall', 4, 1.2, 2.6, (b, s) => { const c = mix(mix(s.base[0], s.walls[0], 0.5), '#b6b2a6', 0.6); for (let i = 0; i < 4; i++) { const x = -1.5 + i; b.loft(rect(0.97, 1.1), [[0], [0.22, 1, 0.95], [0.7, 1, 0.36], [2.4, 1, 0.24]], mix(c, i % 2 ? '#c4c0b4' : '#a09c92', 0.25), S.slab, { x, pw: 0.97, fh: 1.2 }); b.list[b.list.length - 1] = shift(b.list[b.list.length - 1], x); } b.box(4, 0.1, 0.36, dim(c, 0.8), S.metal, 0, 2.38, 0); b.rod([-2, 2.68, 0], [2, 2.68, 0], 0.03, '#6d7376', S.metal, 3); b.rod([-2, 2.82, 0.12], [2, 2.82, 0.12], 0.02, '#6d7376', S.metal, 3); for (const x of [-1.5, 0.5]) b.rod([x, 2.4, 0], [x, 2.86, 0.14], 0.03, '#6d7376', S.metal, 3); b.box(0.9, 0.36, 0.02, s.c1, S.plain, 1, 1.5, 0.19); }, { join: 1 }); // prettier-ignore
function shift(q, x) {
  const f = (o) => {
    for (let i = 0; i < o.p.length; i += 3) o.p[i] += x;
    return o;
  };
  const old = q.far;
  f(q);
  q.far = () => f(old());
  return q;
}
M('wallpost', 'Blast wall corner', 1.6, 1.6, 3.4, (b, s) => { const c = mix(mix(s.base[0], s.walls[0], 0.5), '#b6b2a6', 0.6); b.loft(cham(1.5, 1.5, 0.35), [[0], [0.3, 0.98], [2.7, 0.78]], c, S.slab, { pw: 0.8, fh: 1.2 }); b.pr(cham(1.36, 1.36, 0.3), 2.7, 0.24, dim(c, 0.8), S.metal); b.box(0.3, 0.26, 0.3, '#ffe6b0', S.neon, 0, 2.94, 0); b.lamp(0, 3.3, 0, 1); b.box(0.5, 0.5, 0.02, s.c1, S.plain, 0, 1.6, 0.66); for (let i = 0; i < 4; i++) b.at(0, 2.94, 0, (i * PI) / 2, (q) => { q.box(0.8, 0.22, 0.1, c, S.slab, 0, 0, 0.6); q.box(0.4, 0.14, 0.05, '#17191a', 0, 0, -0.7, 0.62); }); }, { join: 1 }); // prettier-ignore
M('gate', 'Checkpoint', 6, 3.6, 4, (b, s) => { b.box(6, 0.06, 3.6, '#66696a', S.tar); for (const x of [-1, 1]) { b.box(1.1, 2.4, 1.3, mix(s.base[0], '#b6b2a6', 0.65), S.slab, x * 2.45, 0, 0, { pw: 1.1, fh: 1.2 }); b.box(0.9, 0.7, 1, s.glass, S.shop, x * 2.45, 2.4, 0, { pw: 0.45, fh: 0.7, top: 0 }); b.box(0.5, 0.05, 0.05, '#ff5a3a', S.neon, x * 2.45, 2.2, 0.68); } b.box(6, 0.24, 1.7, dim(camo(s), 0.9), S.metal, 0, 3.1, 0, { under: 1 }); b.box(3.4, 0.3, 0.06, s.c1, S.plaster, 0, 3.06, 0.86); b.part('bar1', 'door', [-1.85, 1, 1], 'z', (q) => { q.box(1.75, 0.1, 0.1, '#d8503a', S.hazard, 0.9, -0.05, 0); q.box(0.3, 0.3, 0.2, s.dark, S.metal, -0.05, -0.15, 0); }); b.part('bar2', 'door', [1.85, 1, 1], 'z', (q) => { q.box(1.75, 0.1, 0.1, '#d8503a', S.hazard, -0.9, -0.05, 0); q.box(0.3, 0.3, 0.2, s.dark, S.metal, 0.05, -0.15, 0); }); for (const x of [-1, 1]) for (const z of [-1.4, 1.4]) b.loft(rect(1, 0.4, x * 2.4, z), [[0], [0.5, 1, 1]], '#c4c0b4', S.hazard, { pw: 0.6, fh: 0.6 }); b.lamp(0, 2.9, 1, 1.2); }, { join: 1 }); // prettier-ignore
M('guardtower', 'Guard tower', 2.8, 2.8, 6.6, (b, s) => { const c = mix(mix(s.base[0], s.walls[0], 0.5), '#b6b2a6', 0.6); b.cyl(0.95, 0.7, 4, 8, c, S.slab, 0, 0, 0, { nu: 8, nv: 4 }); b.cyl(0.8, 1.15, 0.4, 8, dim(c, 0.9), S.slab, 0, 4, 0); b.cyl(1.05, 1.15, 0.75, 8, s.glass, S.shop, 0, 4.4, 0, { nu: 8, top: 0 }); b.cyl(1.4, 1.2, 0.18, 8, dim(camo(s), 0.9), S.metal, 0, 5.15, 0); b.part('light', 'turret', [0, 5.4, 0], 'y', (q) => { q.cyl(0.14, 0.12, 0.2, 6, s.dark, S.metal); q.box(0.36, 0.3, 0.36, s.dark, S.metal, 0, 0.16, 0); q.box(0.28, 0.22, 0.04, '#fff0c8', S.neon, 0, 0.2, 0.2); }); mast(b, s, -0.6, 5.3, -0.5, 1.1, 0.03); door(b, s, 0, 0.88, 0.5, 0.8); b.lamp(0, 5.2, 1.4, 1.4); }); // prettier-ignore
M('bunker', 'Bunker', 5, 4, 2, (b, s) => { const c = mix(s.base[0], '#a5a195', 0.6); b.loft(cham(4.8, 3.8, 1), [[0], [1.1, 0.8, 0.78]], c, S.slab, { pw: 1, fh: 0.6, top: '#77804c', tm: S.green }); b.loft(cham(2.6, 2.2, 0.6), [[1.1], [1.6, 0.85]], c, S.slab, { top: dim(c, 0.9) }); b.box(2.6, 0.24, 0.3, '#17191a', 0, 0, 0.5, 1.62); b.box(1.6, 0.18, 0.3, '#17191a', 0, 0, 1.22, 0.92); b.part('gun', 'turret', [0, 1.3, 1], 'y', (q) => q.rod([0, 0, 0], [0, 0.02, 1.2], 0.06, s.dark, S.metal, 6)); door(b, s, 1.6, -1.9, 0.01, 0.01); }); // prettier-ignore
export const rocket = (b, s, r, h, y = 0, c = s.white) => {
  b.lathe(
    [
      [r, 0],
      [r, h * 0.76],
      [r * 0.82, h * 0.87],
      [r * 0.4, h * 0.96],
      [0, h],
    ],
    10,
    c,
    S.metal,
    0,
    y,
    0,
    { sm: 1 },
  );
  b.cyl(r * 1.03, r * 1.03, h * 0.05, 10, s.c1, S.plain, 0, y + h * 0.7, 0, { top: 0 });
  b.cyl(r * 1.03, r * 1.03, h * 0.03, 10, s.dark, S.plain, 0, y + h * 0.4, 0, { top: 0 });
  for (let i = 0; i < 4; i++)
    b.at(0, y, 0, (i * PI) / 2, (q) => q.sheet([r * 0.9, 0, 0], [r * 2, -h * 0.02, 0], [r * 1.9, h * 0.1, 0], [r * 0.9, h * 0.2, 0], s.c1, S.metal));
};
M('silo', 'Missile silo', 7, 7, 3, (b, s) => { ground(b, s, 7, 7, S.slab, '#a09d92'); b.cyl(2, 2, 0.4, 16, '#b8b4a8', S.slab, 0, 0, 0, { nu: 12, top: 0 }); b.ring(1.65, 0.32, 16, '#b8b4a8', S.slab, 0, 0.32, 0, { k: 4, sy: 0.5 }); b.cyl(1.5, 1.5, 0.05, 14, '#14171a', 0, 0, 0.36, 0); b.part('missile', 'door', [0, 0.1, 0], 'y', (q) => q.lathe([[0.62, 0], [0.62, 0.7], [0.42, 1.4], [0.16, 1.9], [0, 2]], 10, '#d8d8d0', S.metal, 0, 0, 0, { sm: 1 })); for (const x of [-1, 1]) { b.part(x < 0 ? 'lid1' : 'lid2', 'door', [x * 1.4, 0.55, 0], 'x', (q) => q.solid((tri) => { const n = 7, p = []; for (let i = 0; i <= n; i++) { const a = (i / n) * PI; p.push([x * Math.sin(a) * 1.5 - x * 0.05, Math.cos(a) * 1.5 * x]); } for (let i = 0; i < n; i++) { const A = p[i], B = p[i + 1]; tri([[A[0], 0, A[1]], [B[0], 0, B[1]], [B[0], 0.3, B[1]]]); tri([[A[0], 0, A[1]], [B[0], 0.3, B[1]], [A[0], 0.3, A[1]]]); tri([[0, 0.3, 0], [A[0], 0.3, A[1]], [B[0], 0.3, B[1]]]); } tri([[p[n][0], 0, p[n][1]], [p[0][0], 0, p[0][1]], [p[0][0], 0.3, p[0][1]]]); tri([[p[n][0], 0, p[n][1]], [p[0][0], 0.3, p[0][1]], [p[n][0], 0.3, p[n][1]]]); }, '#8b9088', S.metal)); b.box(1.1, 0.1, 0.7, '#5a605c', S.metal, x * 2.6, 0.02, 0); } for (let i = 0; i < 4; i++) b.at(0, 0, 0, PI / 4 + (i * PI) / 2, (q) => { q.box(1, 0.03, 0.36, '#e0bc3a', S.hazard, 0, 0.06, 2.5, { top: '#e0bc3a', tm: S.hazard }); q.box(0.16, 0.5, 0.16, s.dark, S.metal, 0, 0, 3); q.box(0.2, 0.12, 0.2, '#ff4a3a', S.neon, 0, 0.5, 3); }); b.box(1.6, 1.2, 1.3, s.wall, S.slab, -2.4, 0, -2.5, { pw: 0.8, fh: 1.2 }); door(b, s, -2.4, -1.85, 0.5, 0.8); mast(b, s, -2.8, 1.2, -2.8, 1.6, 0.04); b.box(1.2, 0.7, 0.9, s.steel, S.ribs, 2.5, 0, -2.6, { pw: 1, fh: 1 }); fence(b, s, 6.9, 6.9, 0.85, 1.6); }); // prettier-ignore

// great works of the age
M('grid', 'National Grid and Computing Center', 20, 17.4, 27, (b, s) => { ground(b, s, 20, 17); b.box(16, 0.5, 12, s.base[0], s.base[1], 0, 0, -1, { top: s.pave, tm: S.slab }); const n = 5;
  for (let i = 0; i < n; i++) { const x = -5.6 + i * 2.8; b.box(2.3, 3.6, 6.4, '#2b3338', S.glass, x, 0.5, -2.6, { pw: 0.38, fh: 0.45, top: s.dark, tm: S.metal }); b.box(0.24, 3.9, 6.7, s.white, s.late ? S.hull : S.slab, x - 1.4, 0.5, -2.6); for (let j = 0; j < 3; j++) { b.cyl(0.66, 0.66, 0.3, 10, '#a5abaa', S.ribs, x, 4.1, -4.6 + j * 2); b.part(`fan${i}${j}`, 'rotor', [x, 4.42, -4.6 + j * 2], 'y', (q) => { q.box(1, 0.03, 0.18, s.dark, S.metal); q.box(0.18, 0.03, 1, s.dark, S.metal); }); } b.box(1.9, 0.1, 0.06, '#58d8e8', S.neon, x, 3.6, 0.64); b.box(1.9, 0.1, 0.06, '#58e09a', S.neon, x, 2.4, 0.64); }
  b.box(0.24, 3.9, 6.7, s.white, S.slab, 7, 0.5, -2.6); b.loft(cham(4.6, 4.6, 1.2), [[0.5], [14, 0.72], [16, 0.86]], s.glass, s.late ? S.fins : S.glass, { y: 0, pw: 0.55, fh: 0.75, top: s.pave }); b.at(0, 0, 3.4, 0, (q) => { q.cyl(2.3, 2.3, 0.3, 16, s.white, S.plaster, 0, 16, -3.4); q.cyl(2.1, 2.2, 1, 16, s.white, S.shop, 0, 16.3, -3.4, { nu: 16, top: 0 }); q.cyl(2.4, 2, 0.36, 16, s.c1, S.metal, 0, 17.3, -3.4); mast(q, s, 0, 17.66, -3.4, 7.4, 0.2); for (const y of [19, 21]) q.ring(0.9 - (y - 19) * 0.2, 0.06, 12, s.white, S.metal, 0, y, -3.4); });
  b.cyl(3, 3, 2.6, 20, s.glass, s.late ? S.fins : S.glass, 0, 0.5, 3.6, { nu: 28, nv: 3 }); b.cyl(3.2, 3.2, 0.24, 20, s.white, S.plaster, 0, 3.1, 3.6); b.cyl(3.02, 3.02, 0.5, 20, '#58d8e8', S.show, 0, 2.4, 3.6, { top: 0, us: 0.5 }); entry(b, s, 0, 6.58, 2.4, 1.3); stairs(b, 3.4, 3, 0, 6.8, s.base[0], 0.1, 0.3);
  for (const x of [-8.4, 8.4]) for (const z of [-6.4, -1, 4.4]) { const c = s.steel, h = 6.4; for (const i of [-1, 1]) for (const j of [-1, 1]) b.rod([x + i * 0.7, 0, z + j * 0.7], [x + i * 0.12, h, z + j * 0.12], 0.05, c, S.metal, 3); for (const y of [1.6, 3.2, 4.6]) { const e = 0.7 - (y / h) * 0.58; for (const i of [-1, 1]) { b.rod([x - e, y, z + i * e], [x + e, y + 1.1, z + i * e * 0.8], 0.03, c, S.metal, 3); b.rod([x + i * e, y, z - e], [x + i * e * 0.8, y + 1.1, z + e], 0.03, c, S.metal, 3); } } for (const [y, w] of [[4.8, 2.6], [5.8, 1.9]]) { b.box(w, 0.09, 0.12, c, S.metal, x, y, z); for (const i of [-1, 1]) b.cyl(0.05, 0.05, 0.4, 5, '#7a4a34', S.plain, x + i * w * 0.46, y - 0.4, z); } if (z < 4) for (const i of [-1, 1]) for (const [y, w] of [[4.4, 2.6], [5.4, 1.9]]) b.line([[x + i * w * 0.46, y, z], [x + i * w * 0.46, y - 0.45, z + 2.7], [x + i * w * 0.46, y, z + 5.4]], 0.018, s.dark, S.metal, 3); }
  for (let i = 0; i < 6; i++) { const x = i < 3 ? -6.2 + i * 1.5 : 3.2 + (i - 3) * 1.5; b.box(1, 0.9, 1, s.steel, S.ribs, x, 0.5, 2.4, { pw: 1, fh: 1 }); for (const j of [-0.3, 0, 0.3]) b.cyl(0.07, 0.05, 0.6, 5, '#a86a4a', S.plain, x + j, 1.4, 2.4); } b.box(4, 0.1, 2, '#2a7488', S.water, -6.6, 0.02, 6.4); b.box(4, 0.1, 2, '#2a7488', S.water, 6.6, 0.02, 6.4); for (let i = 0; i < 8; i++) tree(b, s, (i % 2 ? 1 : -1) * (3.8 + (i >> 1) * 1.7), 7.9, 1.5); for (const x of [-3, 3]) { lampost(b, s, x, 7.7, 1.6); flagpole(b, s, x * 1.35, 0, 7.2, 4); }
}, { big: 1 }); // prettier-ignore
M('needle', 'Sky Needle', 11.4, 11, 47, (b, s) => { ground(b, s, 11, 11); b.cyl(4.6, 4.2, 1, 24, s.base[0], s.base[1], 0, 0, 0, { nu: 24 }); b.cyl(4.25, 4.25, 0.7, 24, s.white, S.shop, 0, 0.2, 0, { nu: 40, top: 0 }); for (let i = 0; i < 3; i++) b.at(0, 0, 0, (i * 2 * PI) / 3, (q) => { q.loft(rect(1.1, 1.3), [[0, 1, 1, 0, 0, 4.1], [6, 0.8, 0.8, 0, 0, 2.2], [14, 0.6, 0.6, 0, 0, 1], [25, 0.45, 0.45, 0, 0, 0.55]], mix(s.base[0], '#d8d5ca', 0.6), S.slab, { pw: 1, fh: 1.2 }); q.box(0.1, 22, 0.05, s.glow, S.neon, 0, 2, 0.6); }); b.lathe([[1.4, 1], [1, 6], [0.7, 14], [0.62, 26]], 12, '#d8d5ca', S.slab, 0, 0, 0, { sm: 1 });
  for (const y of [8, 13, 18]) b.ring(1.9 - (y - 8) * 0.07, 0.12, 16, s.white, S.metal, 0, y, 0); b.lathe([[0.8, 24.6], [2.6, 26], [3, 26.8]], 24, s.white, S.metal); b.cyl(3, 2.9, 1, 24, s.glass, S.shop, 0, 26.8, 0, { nu: 36, top: 0 }); b.cyl(3.15, 3.15, 0.18, 24, s.c1, S.metal, 0, 27.8, 0); b.cyl(2.5, 2.4, 0.9, 24, s.glass, S.shop, 0, 27.98, 0, { nu: 30, top: 0 }); b.lathe([[2.7, 28.88], [2, 29.4], [0.8, 30], [0.5, 31]], 20, s.white, S.metal); b.ring(3.05, 0.06, 24, s.glow, S.neon, 0, 26.7, 0, { k: 3 }); b.cyl(0.5, 0.34, 5, 8, '#c94a3a', S.metal, 0, 31, 0); b.cyl(0.36, 0.36, 1, 8, s.white, S.plain, 0, 33, 0, { top: 0 }); b.cyl(0.3, 0.18, 5, 8, s.white, S.metal, 0, 36, 0); b.cyl(0.14, 0.03, 4.6, 6, '#c94a3a', S.metal, 0, 41, 0); b.box(0.24, 0.24, 0.24, '#ff4a3a', S.neon, 0, 45.6, 0); for (const y of [34, 37.4]) b.box(1.1, 0.5, 1.1, s.steel, S.ribs, 0, y, 0, { pw: 1, fh: 1 });
  b.part('lift', 'door', [0, 12, 1.25], 'y', (q) => q.box(0.7, 0.9, 0.6, s.glass, S.shop, 0, 0, 0, { pw: 0.35, fh: 0.9 })); for (let i = 0; i < 10; i++) { const a = (i / 10) * 2 * PI + 0.3; tree(b, s, Math.sin(a) * 4.9, Math.cos(a) * 4.9, 1.5); } for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; lampost(b, s, Math.sin(a) * 5, Math.cos(a) * 5, 1.4); } entry(b, s, 0, 4.25, 2.2, 1.1);
}, { big: 1 }); // prettier-ignore
M('opera', 'Grand Opera', 18, 15, 13, (b, s) => { ground(b, s, 18, 15); b.box(16, 1, 12, s.base[0], s.base[1], 0, 0, -0.6, { top: s.pave, tm: S.slab }); stairs(b, 11, 5, 0, 5.4, s.base[0], 0.2, 0.32); const c = s.late ? s.white : mix(s.rc, '#efeade', s.reg === 'coast' ? 0.95 : 0.62);
  const shell = (x, z, w, h, l, ry) => b.at(x, 1, z, ry, (q) => { const nu = 8, nv = 7, P = (i, j, k = 1) => { const u = i / nu - 0.5, v = j / nv, a = v * 1.35, r = w * Math.cos(v * 1.2) * k; return [u * 2 * r * (1 - v * 0.12), Math.sin(a) * h * (1 - Math.abs(u) ** 1.6 * 1.6) * k, l * (0.5 - v) - Math.cos(a) * l * 0.12 + (k < 1 ? -0.04 : 0)]; };
    q.solid((tri, low) => { const st = low ? 4 : 1; for (let j = 0; j < nv; j += low ? 3 : 1) for (let i = 0; i < nu; i += st) { const e = Math.min(nv, j + (low ? 3 : 1)), A = P(i, j), B = P(i + st, j), C = P(i + st, e), D = P(i, e); tri([A, B, C], 0); tri([A, C, D], 0); tri([B, A, D], 0, 0, rgb('#a59d8c')); tri([B, D, C], 0, 0, rgb('#a59d8c')); } }, c, s.late ? S.metal : S.plaster);
    q.solid((tri) => { for (let i = 0; i < nu; i++) { const z0 = l * 0.5 - l * 0.12 - 0.5, A = P(i, 0, 0.97), B = P(i + 1, 0, 0.97); void A; const f = (k) => { const u = k / nu - 0.5; return [u * 2 * w * 0.86, h * 0.9 * (1 - Math.abs(u) ** 1.6 * 1.9), z0 - 0.2]; }, g = (k) => { const u = k / nu - 0.5; return [u * 2 * w * 0.92, 0, z0 + 0.3]; }; void B; const p = [g(i), g(i + 1), f(i + 1), f(i)], uv = [[i, 0], [i + 1, 0], [i + 1, 5], [i, 5]]; tri([p[0], p[1], p[2]], [uv[0], uv[1], uv[2]]); tri([p[0], p[2], p[3]], [uv[0], uv[2], uv[3]]); } }, s.white, S.shop); });
  shell(-3, 2.2, 3, 5.6, 6.4, 0.1); shell(-3, -1, 3.8, 8.6, 7, 0.1); shell(-3, -4, 3.4, 6, 5, 0.1 + PI); shell(3.7, 2, 2.4, 4.4, 5.4, -0.12); shell(3.7, -0.8, 3, 6.6, 6, -0.12); shell(3.7, -3.6, 2.7, 4.8, 4.4, PI - 0.12);
  b.box(14, 1.2, 8, s.wall, S.ribbon, 0, 1, -1.6, { pw: 0.7, fh: 1.2, top: s.pave }); b.box(18, 0.06, 1.8, '#2a7488', S.water, 0, 0.04, 6.6); b.box(5, 0.12, 2, s.pave, S.slab, 0, 0.04, 6.6); for (let i = 0; i < 8; i++) lampost(b, s, -7.6 + i * 2.17, 5.3, 1.5); for (const x of [-7.4, -6, 6, 7.4]) tree(b, s, x, 4.6, 0.01); for (const x of [-7, 7]) { flagpole(b, s, x, 1, 4.6, 3); }
}, { big: 1 }); // prettier-ignore
