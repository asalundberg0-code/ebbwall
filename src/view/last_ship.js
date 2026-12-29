// The colony ship leaves: the last scene of a won game, and the night on which another king's ship leaves first. Used by ui/play/ending.js.
//   new LastShip(stage, campaign, { of: 'you' | king, map: canvas of the painted land })
//   .t seconds since it began · .long seconds in all · .still = true: no shaking · .clear() gives everything back
// While it runs it holds the eye, the light and the clock of the pictures; the rules of the game are not touched.
import * as THREE from 'three';
import { M, bx, rod, part } from './models.js';
import { G, idx } from './kit.js';
import { KINGDOMS } from '../sim/power/kingdoms.js';
import { block_mid } from '../sim/districts.js';
import { seat as seat_of } from '../sim/seat.js';
import { Props } from './fx.js';
import { U, DECL, lamps } from './gl.js';
import { Cloths } from './stage.js';
import { SHIP_HIGH, ship_stack } from './ages/great_5_7.js';

const FREE = new Set([0, 1, 6]), // grass, earth, filled ground
  HIGH = 26, // tiles: so tall she stands over the roofs
  S = HIGH / SHIP_HIGH,
  FIRE = 3.3, // seconds: the engines
  UP = 5, // she lifts
  STARS = [10, 12.6], // the land goes dark, the stars come
  AWAY = 17, // she turns away
  LONG = 22,
  PUFF = 2, // kinds of picture in blasts.js
  GLOW = 0,
  SPARK = 3,
  TAU = Math.PI * 2,
  rnd = Math.random,
  rr = (a, b) => a + (b - a) * rnd(),
  clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
  mix = (a, b, k) => a + (b - a) * k,
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  },
  hash = (a, b = 0) => {
    const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
// tiles over the ground, t seconds after she lifts
const climb = (t) => (t <= 0 ? 0 : t < 6 ? 0.9 * t * t + 0.3 * t * t * t : 97.2 + 42 * (t - 6) * (1 - 0.06 * (t - 6)));

// ---------------------------------------------------------------- what is only here
// the fire of the engines: hollow cones that shine most where one looks through most of them. v 0 at the bell .. 1 at the end
const FLAMES = [
  // x, z, width, length, kind (0 the great plume, 1 the hot core)
  [0, 0, 3.5, 30, 0],
  [0, 0, 1.35, 17, 1],
  ...[0, 1, 2, 3].map((i) => [2.7 * Math.SQRT1_2 * (i & 1 ? 1 : -1), 2.7 * Math.SQRT1_2 * (i & 2 ? 1 : -1), 0.86, 11, 1]),
];
function plume() {
  const P = [],
    A = [],
    I = [],
    R = 20,
    L = 26;
  for (const [x, z, w, l, k] of FLAMES) {
    const o = P.length / 3;
    for (let j = 0; j <= L; j++)
      for (let i = 0; i <= R; i++) {
        P.push(i / R, j / L, k);
        A.push(x, z, w, l);
      }
    for (let j = 0; j < L; j++)
      for (let i = 0; i < R; i++) {
        const q = o + j * (R + 1) + i;
        I.push(q, q + R + 1, q + 1, q + 1, q + R + 1, q + R + 2);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('iA', new THREE.Float32BufferAttribute(A, 4));
  g.setIndex(I);
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    uniforms: { ...U, uPow: { value: 0 }, uThin: { value: 0 } },
    vertexShader: `${DECL} uniform float uPow,uThin; in vec4 iA; out vec3 vW,vN; out vec4 vK;
float wide(float v,float k){ v=clamp(v,0.,1.); return k>.5?mix(1.,.10,pow(v,1.3))*(1.+.10*sin(v*26.-uTime*30.)*(1.-v)):(mix(.80,1.25,smoothstep(0.,.35,v))+uThin*.9*v)*mix(1.,.30,pow(v,2.4)); }
void main(){ float a=position.x*6.2831853,v=position.y,k=position.z,w=iA.z*(.55+.45*uPow),L=iA.w*uPow*(1.+.05*sin(uTime*37.+iA.x*3.)+.04*sin(uTime*61.)); float r=wide(v,k)*w,d=(wide(v+.02,k)-wide(v-.02,k))*w/(.04*max(L,.1));
  float n=texture(uNa,vec2(position.x*2.+iA.x,v*.55-uTime*1.9)).r-.5; r*=1.+n*.55*v; vec3 p=vec3(iA.x+sin(a)*r,.55-v*L,iA.y+cos(a)*r),q=normalize(vec3(sin(a),d,cos(a))); vec4 W=modelMatrix*vec4(p,1.); vW=W.xyz; vN=mat3(modelMatrix)*q; vK=vec4(position.x,v,k,iA.x+iA.y*.37); gl_Position=projectionMatrix*viewMatrix*W; }`,
    fragmentShader: `${DECL} uniform float uPow,uThin; in vec3 vW,vN; in vec4 vK; out vec4 o;
void main(){ vec3 V=normalize(cameraPosition-vW); float f=clamp(abs(dot(vN/max(length(vN),1e-4),V)),0.,1.),v=clamp(vK.y,0.,1.),k=vK.z; float n=texture(uNa,vec2(vK.x*2.+vK.w,v*.8-uTime*2.6)).r,n2=texture(uNa,vec2(vK.x*4.+vK.w,v*1.9-uTime*4.3)).g; vec3 c; float e;
  if(k>.5){ e=pow(f,1.5)*(1.-smoothstep(.45,1.,v+(n-.5)*.35)); float d=.5+.5*cos(v*44.); c=mix(vec3(5.2,2.1,.5),vec3(6.5,4.9,3.1),(1.-v)*(.45+.55*d))*e; }
  else { e=pow(f,mix(2.2,3.,uThin))*(1.-smoothstep(mix(.25,.0,uThin),1.,v+(n*.6+n2*.4-.5)*.7))*smoothstep(-.02,.05,v); c=mix(vec3(1.9,.30,.035),vec3(3.2,1.45,.38),clamp((1.-v)*1.5-.55+(n2-.5)*.8,0.,1.))*e*mix(1.,.30,uThin); }
  o=vec4(c*min(1.,uPow*1.4)*.38,0.); if(max(o.r,o.b)<.004) discard; }`,
  });
  const me = new THREE.Mesh(g, m);
  me.frustumCulled = false;
  me.renderOrder = 14;
  return me;
}
// The night above everything and the world below it. Both lie at one depth: before what is farther away than DEEP, behind the ship.
const DEEP = 104;
const deep = (me, order) => {
  me.frustumCulled = false;
  me.renderOrder = order;
  me.visible = false;
  return me;
};
function heaven() {
  return deep(
    new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        transparent: true,
        side: THREE.BackSide,
        uniforms: { ...U, uOn: { value: 0 }, uZ: { value: 0 } },
        vertexShader: `${DECL} uniform float uZ; out vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position.z=uZ*gl_Position.w; }`,
        fragmentShader: `${DECL} uniform float uOn; in vec3 vD; out vec4 o;
float star(vec3 d,float n,float keep,out float s){ vec3 a=abs(d); vec2 p; float f; if(a.x>a.y&&a.x>a.z){ p=d.yz/a.x; f=1.+step(0.,d.x); } else if(a.y>a.z){ p=d.xz/a.y; f=3.+step(0.,d.y); } else { p=d.xy/a.z; f=5.+step(0.,d.z); }
  float e=max(length(fwidth(d))*n,1e-4); p*=n; vec2 g=floor(p),q=fract(p)-.5; vec3 h=fract(sin(vec3(dot(g,vec2(12.99,78.23))+f*7.1,dot(g,vec2(39.35,11.14))+f*3.7,dot(g,vec2(73.16,52.23))+f*9.2))*43758.5453); s=h.z; if(h.x<keep) return 0.; q-=(h.yz-.5)*.7; float r=length(q)/e*1.5,b=(h.x-keep)/(1.-keep); return (exp(-r*r/(1.1+1.7*b*b*b))*(.35+2.2*b*b*b))*(.8+.2*sin(uTime*(1.5+3.*h.y)+h.z*40.)); }
void main(){ vec3 d=normalize(vD); float s,s2,s3; vec3 b=normalize(vec3(.38,.62,-.55)); float w=dot(d,b); float n=texture(uNa,d.xz*.42+d.y*.21).r*.55+texture(uNa,d.zy*1.1+d.x*.3).g*.45,milk=exp(-w*w*16.)*(.35+1.3*smoothstep(.35,.75,n)); milk*=1.-.75*exp(-pow(w+.03+(n-.5)*.10,2.)*420.);
  vec3 c=mix(vec3(.008,.011,.026),vec3(.013,.017,.042),d.y*.5+.5)+vec3(.050,.052,.082)*milk+vec3(.05,.024,.034)*milk*smoothstep(.5,.8,n);
  float a=star(d,64.,.984,s),e=star(d.zxy,120.,.975-.05*milk,s2)*.5,g=star(d.yzx,16.,.972,s3)*1.7; c+=mix(vec3(1.,.72,.48),vec3(.62,.80,1.3),s)*a*1.5+mix(vec3(1.,.86,.7),vec3(.75,.86,1.2),s2)*e+mix(vec3(1.,.8,.6),vec3(.7,.86,1.3),s3)*g;
  o=vec4(c,uOn); }`,
      }),
    ),
    13,
  );
}
function world(map) {
  const t = new THREE.CanvasTexture(map);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const me = deep(
    new THREE.Mesh(
      new THREE.SphereGeometry(1, 96, 64),
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        transparent: true,
        uniforms: {
          ...U,
          uMapT: { value: t },
          uOn: { value: 0 },
          uZ: { value: 0 },
          uLight: { value: new THREE.Vector3(-0.62, 0.55, 0.5).normalize() },
        },
        vertexShader: `${DECL} uniform float uZ; out vec3 vP,vN,vV; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*position); vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z=(uZ-.00002)*gl_Position.w; }`,
        fragmentShader: `${DECL} uniform sampler2D uMapT; uniform float uOn; uniform vec3 uLight; in vec3 vP,vN,vV; out vec4 o;
void main(){ vec3 N=normalize(vN),V=normalize(vV); float r=length(vP.xz),nl=dot(N,uLight),day=smoothstep(-.12,.45,nl),rim=1.-max(dot(N,V),0.);
  // the painted land lies on the crown of the ball, the open sea all round it
  vec2 u=vP.xz*.5*1.42; float in_=smoothstep(.5,.44,max(abs(u.x),abs(u.y)))*step(0.,vP.y); vec3 sea=mix(vec3(.030,.095,.16),vec3(.055,.17,.22),texture(uNa,vP.xz*.9+vP.y).r); vec3 a=texture(uMapT,vec2(u.x+.5,.5-u.y)).rgb; float wet=smoothstep(-.02,.10,a.b-a.r*.80); a=mix(mix(vec3(dot(a,vec3(.3,.59,.11))),a,.72)*.62,sea,wet*.72); a=mix(sea,a,in_);
  float k=texture(uNa,vP.xz*.55+vP.y*.4+vec2(uTime*.0016,0.)).r*.6+texture(uNa,vP.xz*1.7-vP.y*.6+vec2(uTime*.0024,.3)).g*.4,cl=smoothstep(.56,.78,k)*.72; float sh=smoothstep(.56,.78,texture(uNa,(vP.xz+uLight.xz*.018)*.55+vP.y*.4+vec2(uTime*.0016,0.)).r*.6+.4*k)*.35;
  vec3 c=a*(1.-sh*day)*(.018+1.55*day); c+=vec3(1.,.75,.45)*pow(max(dot(reflect(-uLight,N),V),0.),40.)*.35*wet*in_*day; c=mix(c,vec3(1.,1.02,1.08)*(.02+1.15*day),cl);
  vec3 air=mix(vec3(.9,.42,.18),vec3(.28,.58,1.15),smoothstep(-.05,.35,nl)); c+=air*pow(rim,2.6)*(.05+1.5*smoothstep(-.25,.4,nl)); float edge=smoothstep(1.,.985,rim*rim+.0); o=vec4(c,uOn*mix(.0,1.,edge)); }`,
      }),
    ),
    13.1,
  );
  const halo = deep(
    new THREE.Mesh(
      new THREE.SphereGeometry(1.055, 96, 64),
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        side: THREE.BackSide,
        uniforms: { ...U, uOn: me.material.uniforms.uOn, uZ: me.material.uniforms.uZ, uLight: me.material.uniforms.uLight },
        vertexShader: `${DECL} uniform float uZ; out vec3 vN,vV; void main(){ vec4 w=modelMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*position); vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z=(uZ-.00001)*gl_Position.w; }`,
        fragmentShader: `${DECL} uniform float uOn; uniform vec3 uLight; in vec3 vN,vV; out vec4 o; void main(){ float f=max(-dot(normalize(vN),normalize(vV)),0.),k=pow(f/.32,3.)*smoothstep(-.35,.5,dot(normalize(vN),uLight)); o=vec4(vec3(.16,.42,1.)*min(k,1.6)*.7*uOn,0.); }`,
      }),
    ),
    13.05,
  );
  me.add(halo);
  me.end = () => {
    t.dispose();
    for (const q of [me, halo]) {
      q.geometry.dispose();
      q.material.dispose();
    }
  };
  return me;
}
// the stand she leaves from: a round slab, clamps, masts with lamps
function stand() {
  const A = [],
    dark = '#3a3a3e|4',
    pale = '#b9b4a8|4',
    red = '#a8432f|9',
    iron = '#5c636b|9';
  A.push(part(new THREE.CylinderGeometry(7.4, 8.2, 3, 40), '#8f8a80|4', [0, -1.2, 0]));
  A.push(part(new THREE.CylinderGeometry(5.6, 5.6, 0.14, 40), pale, [0, 0.33, 0]));
  A.push(part(new THREE.CylinderGeometry(3.3, 3.3, 0.16, 32), dark, [0, 0.36, 0]));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + TAU / 8,
      s = Math.sin(a),
      c = Math.cos(a);
    A.push(rod([s * 3.4, 0.3, c * 3.4], [s * 2.35, 2.6, c * 2.35], 0.26, red));
    A.push(rod([s * 4.4, 0.3, c * 4.4], [s * 2.6, 2.2, c * 2.6], 0.14, iron));
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.4,
      s = Math.sin(a) * 7,
      c = Math.cos(a) * 7;
    A.push(rod([s, 0.2, c], [s, 3.4, c], 0.09, iron));
    A.push(bx(0.5, 0.3, 0.5, '#ffe2ae|11', s, 3.3, c));
  }
  return M(A);
}
// the tower beside her, with arms that let go
function tower() {
  const A = [],
    red = '#a8432f|9',
    iron = '#6a7078|9',
    H = HIGH * 0.9,
    w = 0.85;
  for (const x of [-w, w]) for (const z of [-w, w]) A.push(rod([x, 0, z], [x, H, z], 0.13, red));
  for (let i = 0, y = 0; y < H - 1; i++, y += 1.9) {
    for (const k of [-w, w]) {
      A.push(rod([-w, y, k], [w, y, k], 0.07, red), rod([k, y, -w], [k, y, w], 0.07, red));
      A.push(i & 1 ? rod([-w, y, k], [w, y + 1.9, k], 0.05, iron) : rod([w, y, k], [-w, y + 1.9, k], 0.05, iron));
      A.push(i & 1 ? rod([k, y, -w], [k, y + 1.9, w], 0.05, iron) : rod([k, y, w], [k, y + 1.9, -w], 0.05, iron));
    }
    if (i % 3 === 2) A.push(bx(0.34, 0.2, 0.34, '#ffe2ae|11', w, y + 0.1, w), bx(0.34, 0.2, 0.34, '#ffe2ae|11', -w, y + 0.1, w));
  }
  A.push(bx(2.2, 0.2, 2.2, iron, 0, H, 0), rod([0, H, 0], [0, H + 2.6, 0], 0.06, iron), bx(0.3, 0.3, 0.3, '#ff5a3a|11', 0, H + 2.5, 0));
  return M(A);
}
const arm = () =>
  M([
    bx(3.6, 0.16, 0.6, '#6a7078|9', -1.8, 0, 0),
    rod([0, 0.9, 0.25], [-3.4, 0.2, 0.25], 0.05, '#a8432f|9'),
    rod([0, 0.9, -0.25], [-3.4, 0.2, -0.25], 0.05, '#a8432f|9'),
    bx(0.4, 0.5, 0.9, '#a8432f|9', -3.6, -0.15, 0),
  ]);

// ---------------------------------------------------------------- where she stands
// Free ground beside the city, with a free way for the eye: { x, y, a } a = where the eye stands, as seen from her
function find_stand(c, home, want = null) {
  const L = c.land,
    R = 130, // the capital of a late game is wide: she stands at its edge, not among its roofs
    P = [],
    B = [];
  for (const q of L.pieces.values()) if (Math.abs(q.p.x - home.x) < R + 30 && Math.abs(q.p.y - home.y) < R + 30) P.push(q.p.x, q.p.y);
  for (const t of L._blocks?.keys() || []) {
    const m = block_mid(L, t);
    B.push(m.x, m.y);
  }
  const trees = L.trees_near(home, R + 20),
    near = (A, x, y, r) => {
      let n = 0;
      for (let i = 0; i < A.length; i += 2) if ((A[i] - x) ** 2 + (A[i + 1] - y) ** 2 < r * r) n++;
      return n;
    },
    lane = (A, x, y, sx, sy, len, w) => {
      let n = 0;
      for (let i = 0; i < A.length; i += 2) {
        const dx = A[i] - x,
          dy = A[i + 1] - y,
          u = dx * sx + dy * sy;
        if (u > 4 && u < len && Math.abs(dx * sy - dy * sx) < w + u * 0.32) n++;
      }
      return n;
    },
    // keeps, towers, halls: what is large stands in the way much sooner than its middle does
    BIG = [...L.pieces.values()].filter((q) => !q.dead && q.kind !== 'trap' && Math.max(q.w || 0, q.d || 0) > 4 && Math.abs(q.p.x - home.x) < R + 40 && Math.abs(q.p.y - home.y) < R + 40),
    tall = (x, y, sx, sy) => {
      let n = 0;
      for (const q of BIG) {
        const dx = q.p.x - x,
          dy = q.p.y - y,
          s = Math.max(q.w || 0, q.d || 0) / 2,
          u = dx * sx + dy * sy;
        if (u > -2 && u < 36 + s && Math.abs(dx * sy - dy * sx) < 4 + s) n++;
      }
      return n;
    },
    // how much of the city stands behind her: blocks are tall, houses are small
    sky = (x, y, sx, sy) => {
      let n = 0;
      for (const [A, w] of [
        [B, 3],
        [P, 0.25],
      ])
        for (let i = 0; i < A.length; i += 2) {
          const u = (x - A[i]) * sx + (y - A[i + 1]) * sy,
            v = Math.abs((A[i] - x) * sy - (A[i + 1] - y) * sx);
          if (u > 8 && u < 70 && v < 14 + u * 0.75) n += w * (1.25 - u / 90);
        }
      return Math.min(70, n);
    },
    T = trees.flatMap((q) => [q.x, q.y]),
    lim = L.HALF - 40;
  let best = null;
  for (let r = 14; r <= R; r += best && best.v < 25 && r > 60 ? 99 : 4)
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU,
        x = home.x + Math.sin(a) * r,
        y = home.y + Math.cos(a) * r;
      if (Math.abs(x) > lim || Math.abs(y) > lim) continue;
      const h = L.height({ x, y });
      let bad = 0;
      for (let k = 0; k < 12; k++) {
        const s = Math.sin((k / 12) * TAU),
          o = Math.cos((k / 12) * TAU);
        for (const d of [7, 15]) {
          const p = { x: x + s * d, y: y + o * d },
            e = L.height(p) - h;
          if (e < -1 || !FREE.has(L.ground[L.tile(p)])) bad += d < 8 ? 9 : 2;
          bad += Math.max(0, Math.abs(e) - 0.5) * 3;
        }
      }
      bad += near(P, x, y, 9) * 14 + near(B, x, y, 12) * 30 + near(T, x, y, 11) * 9;
      if (bad > (best ? 60 : 400)) continue; // no good ground at all: the least bad one, never the middle of the castle
      // the eye looks past her at the city, best with the evening behind it
      for (const turn of [-1, -0.5, 0, 0.5, 1]) {
        const e = a + turn,
          sx = Math.sin(e),
          sy = Math.cos(e),
          rise = L.height({ x: x + sx * 30, y: y + sy * 30 }) - h,
          v =
            bad +
            lane(P, x, y, sx, sy, 36, 5) * 5 +
            lane(B, x, y, sx, sy, 38, 8) * 22 +
            tall(x, y, sx, sy) * 30 +
            lane(T, x, y, sx, sy, 40, 3) * 14 +
            [9, 14, 19, 24, 29].reduce((n, d) => n + [-4, 0, 4].reduce((m, k) => m + ((t) => (t < 0 || L.water(t) ? 4 : 0))(L.tile({ x: x + sx * d + sy * k, y: y + sy * d - sx * k })), 0), 0) - // the crowd needs dry feet
            sky(x, y, sx, sy) -
            sx * 5 +
            r * 0.12 +
            Math.abs(rise) * 4;
        if (!best || v < best.v) best = { x, y, a: e, v };
      }
    }
  return best || want || { x: home.x + 9, y: home.y + 9, a: 0.6 };
}

// ---------------------------------------------------------------- the scene
export class LastShip {
  constructor(stage, c, { of = 'you', map = null } = {}) {
    this.stage = stage;
    this.c = c;
    this.sad = of !== 'you';
    this.long = this.sad ? 17 : LONG;
    this.t = 0;
    this.on = true;
    const land = c.land,
      seat = seat_of(c),
      home = seat.p,
      scene = (this.scene = stage.scene),
      p = (this.p = find_stand(c, home));
    this.own = [];
    this.eye0 = { x: p.x, y: p.y, a: p.a };
    if (this.sad) {
      // seen from your own fields: far away over the country of the king who was first
      const q = (c.places.get(c.lords.get(of)?.seat) || c.places.get(c.lords.get(of)?.home))?.p || { x: home.x + 100, y: home.y },
        dx = q.x - p.x,
        dy = q.y - p.y,
        l = Math.hypot(dx, dy) || 1,
        lim = land.HALF - 6;
      let far = 92;
      while (far > 50 && (Math.abs(p.x + (dx / l) * far) > lim || Math.abs(p.y + (dy / l) * far) > lim)) far -= 3;
      this.eye0.a = Math.atan2(-dx, -dy);
      this.p = { x: p.x + (dx / l) * far, y: p.y + (dy / l) * far, a: this.eye0.a };
    }
    this.y = Math.max(0, land.height(this.p));
    if (!this.sad)
      for (let k = 0; k < 8; k++) this.y = Math.max(this.y, land.height({ x: this.p.x + 6 * Math.sin(k), y: this.p.y + 6 * Math.cos(k) }));
    this.foot = this.sad ? 0 : 0.45;
    // the ship, her flag and her fire are one thing that moves
    const g = (this.ship = new THREE.Group());
    g.rotation.order = 'YXZ';
    scene.add(g);
    ship_stack((shape, x, y, z, turn) => {
      const e = M(G[shape]()),
        mt = e.attributes.mt.array;
      // the surfaces of the building kit have other numbers here: enamel, metal, lit glass
      for (let i = 0; i < mt.length; i++) if (mt[i] > 15.5) mt[i] = mt[i] > 29 ? 0 : mt[i] > 20 && mt[i] < 23 ? 11 : 9;
      const P = new Props(g, e, 1, 2);
      e.dispose();
      P.at(x, y, z, 0, turn, 0, 1);
      P.end();
      this.own.push(P);
    });
    const full = (of === 'you' ? c.land?.places?.get('home')?.look || c.land?.look : KINGDOMS[of]?.look) || {},
      F = (this.flag = new Cloths(g, 1, 0)),
      q = F.me.geometry.attributes.position,
      Rf = 5.4,
      wide = 5.2;
    // the cloth is bent round the hull: it hangs over the plate with the shield
    for (let i = 0; i < q.count; i++) {
      const a = ((q.getX(i) - 0.5) * wide) / Rf;
      q.setXYZ(i, (Math.sin(a) * Rf) / wide + 0.5, q.getY(i), Math.cos(a) * Rf);
    }
    const l = idx(full);
    F.put([0, 0, 0, wide, 9, 0, 1, 0.3, 0, l.sign, l.c1, l.c2, -99, 99]);
    F.end();
    F.me.position.set(0, 11 + 8 + 11, 0);
    this.fire = plume();
    this.fire.visible = false;
    g.add(this.fire);
    if (!this.sad) {
      const add = (e, n) => {
        const P = new Props(scene, e, n, 1);
        e.dispose();
        this.own.push(P);
        return P;
      };
      const a = this.p.a - 1.75,
        d = 5.4;
      this.tw = { x: this.p.x + Math.sin(a) * d, z: this.p.y + Math.cos(a) * d, a: a - Math.PI / 2 + Math.PI };
      const s = add(stand(), 1);
      s.at(this.p.x, this.y, this.p.y, 0, this.p.a, 0, 1);
      s.end();
      const w = add(tower(), 1);
      w.at(this.tw.x, this.y + 0.2, this.tw.z, 0, this.tw.a, 0, 1);
      w.end();
      this.arms = add(arm(), 3);
    }
    this.sky = heaven();
    scene.add(this.sky);
    if (map) {
      this.ball = world(map);
      scene.add(this.ball);
    }
    this.lamps = Array.from({ length: 19 }, () => ({ x: 0, y: 0, z: 0, k: 0 }));
    this.crowd();
    this.take();
    if (!this.sad) this.clear_view();
  }
  // What still stands between the eye and the ship is not drawn while the film runs, and no camp or market lies at her feet
  clear_view() {
    const st = this.stage,
      L = this.c.land,
      { x, y, a } = this.p,
      sx = Math.sin(a + 0.15),
      sy = Math.cos(a + 0.15),
      H = new Set(),
      in_way = (px, py, s) => {
        const dx = px - x,
          dy = py - y,
          u = dx * sx + dy * sy;
        return Math.hypot(dx, dy) < 12 + s || (u > 0 && u < 40 + s && Math.abs(dx * sy - dy * sx) < 6 + u * 0.42 + s);
      };
    for (const q of L.pieces.values()) if (in_way(q.p.x, q.p.y, Math.max(q.w || 1, q.d || 1) / 2)) H.add(q.id);
    for (const t of L._blocks?.keys() || []) {
      const m = block_mid(L, t);
      if (in_way(m.x, m.y, 4)) H.add('b' + t).add('s' + t);
    }
    for (const u of [-10, 4, 18, 32]) for (const v of [-12, 0, 12]) H.add('d' + st.square({ x: x + sx * u + sy * v, y: y + sy * u - sx * v })); // carts, stalls, tents
    st.hide = H;
    st.refill(false);
    this.camp0 = st.camps.draw;
    st.camps.draw = () => {};
    st.clear_ghost = () => {}; // it would show all again
  }
  // the people of the city, in a wide ring on the side of the eye
  crowd() {
    const P = this.stage.people,
      K = this.stage.rites.K, // the men of the feasts: there is room for them when the streets are full
      L = this.c.land,
      e = this.eye0,
      tones = [
        [0.3, 0.12, 0.07],
        [0.1, 0.15, 0.28],
        [0.34, 0.27, 0.13],
        [0.13, 0.2, 0.1],
        [0.42, 0.39, 0.33],
        [0.2, 0.1, 0.2],
        [0.09, 0.09, 0.1],
      ];
    this.men = [];
    if (this.stage.rites.c !== this.c) return;
    const who = P.plain.call({ crowd: K }, 'you', L);
    for (let i = 0; i < 130; i++) {
      const side = i & 1 ? 1 : -1,
        row = hash(i, 5),
        a = e.a + (this.sad ? side * (0.03 + 0.62 * hash(i, 1)) : side * (0.13 + 1.35 * hash(i, 1) ** 1.25)),
        r = this.sad ? 0 : 11.5 + 7 * row + 2.5 * hash(i, 1);
      let x = e.x + Math.sin(a) * r,
        y = e.y + Math.cos(a) * r;
      if (this.sad || i < 58) {
        // rows before the eye, all looking the same way; for your own ship they leave her in sight
        const d = 4.2 + 14 * row,
          w = this.sad ? (hash(i, 1) - 0.5) * (5 + d * 1.35) : side * (0.9 + d * 0.1 + hash(i, 1) * (1.2 + d * 0.75)),
          b = this.sad ? 0 : 31;
        x = e.x + Math.sin(e.a) * (b - d) + Math.cos(e.a) * w;
        y = e.y + Math.cos(e.a) * (b - d) - Math.sin(e.a) * w;
      }
      const t = L.tile({ x, y });
      if (t < 0 || L.water(t) || L.height({ x, y }) < 0.05 || this.men.some((m) => (K.px[m.i] - x) ** 2 + (K.py[m.i] - y) ** 2 < 0.36)) continue;
      const kind = hash(i, 2) < 0.16 ? 'child' : hash(i, 3) < 0.5 ? 'man' : 'woman',
        f = Math.atan2(this.p.x - x, this.p.y - y),
        n = K.take(kind, x, L.height({ x, y }), y, f + (hash(i, 7) - 0.5) * 0.3);
      if (n < 0) break;
      K.who[n] = who;
      K.tone.set(tones[(hash(i, 4) * tones.length) | 0], n * 3);
      this.men.push({ i: n, joy: hash(i, 8), at: hash(i, 9) });
    }
    this.K = K;
  }
  // from here on the scene leads the eye and the light
  take() {
    const st = this.stage,
      cam = st.cam;
    this.was = {
      on: cam.on,
      fov: cam.camera.fov,
      focus: { ...cam.focus },
      dist: cam.dist,
      yaw: cam.yaw,
      fy: cam.fy,
      fog: U.uFogP.value.x,
    };
    st.leaving = this;
    st.R.hourK = st.R.hourW = undefined;
    st.weather.look = () => 'clear';
    this.names = st.R.over; // no names of places over this
    st.R.over = null;
    cam.on = false;
    cam.move = cam.eye = null;
    if (cam.man) cam.leave();
    cam.step = (dt) => this.step(Math.min(dt, 0.1));
    // no rain on this evening, and an hour of its own
    st.set_hour = (h, s) => Object.getPrototypeOf(st).set_hour.call(st, this.hour(), s, 'clear');
    // the story is over and its clock stands, but people, trains and lamps go on
    st.draw_campaign = (c, m) => {
      const now = performance.now(),
        d = Math.min(0.1, (now - (this.last || now)) / 1000);
      this.last = now;
      Object.getPrototypeOf(st).draw_campaign.call(st, c, m, d);
    };
  }
  hour() {
    return this.sad ? 21 : this.t < STARS[1] ? 20.2 : 21.6;
  }
  high() {
    return climb(this.t - (this.sad ? 2.7 : UP));
  }
  step(dt) {
    if (!this.on) return;
    this.t += dt;
    const h = this.high();
    U.uFogP.value.x = 0;
    this.sad ? this.eye_sad(h) : this.eye(h);
    this.burn(dt, h);
    this.folk();
    this.night();
  }
  look(px, py, pz, tx, ty, tz, fov) {
    const cam = this.stage.cam,
      c = cam.camera,
      t = this.t;
    let jx = 0,
      jy = 0;
    if (!this.still && this.shake > 0.002) {
      jx = this.shake * (Math.sin(t * 41) + 0.6 * Math.sin(t * 67 + 1));
      jy = this.shake * (Math.sin(t * 53 + 2) + 0.6 * Math.sin(t * 79));
    }
    c.position.set(px + jx * 0.4, py + jy, pz + jx * 0.4);
    c.up.set(0, 1, 0);
    c.lookAt(tx + jx, ty + jy, tz - jx);
    if (Math.abs(c.fov - fov) > 0.01) {
      c.fov = fov;
      c.updateProjectionMatrix();
    }
    c.updateMatrixWorld();
  }
  // ----- your own ship
  eye(h) {
    const t = this.t,
      { p, y } = this,
      cam = this.stage.cam,
      out = ss(STARS[0], STARS[1] + 0.6, t),
      u = t - UP,
      s = this.ship;
    // the ship
    const away = ss(AWAY - 0.6, LONG, t),
      go = Math.pow(clamp((t - AWAY + 0.4) / (LONG - AWAY)), 1.6),
      size = S * mix(1, 0.012, 1 - Math.pow(1 - go, 2.2));
    const a = p.a + 0.42 * ss(0, UP + 5, t) - 0.25 * ss(9, 17, t),
      sx = Math.sin(a),
      sz = Math.cos(a),
      rx = sz,
      rz = -sx;
    // the eye: low among the people, then up with her
    const chase = ss(1.9, 5.4, u),
      R = mix(mix(31.5, 29.5, ss(0, UP, t)), 64, ss(1, 6, u)) - 15 * out,
      ex = p.x + sx * R + rx * mix(-2.5, 1.5, ss(0, UP, t)),
      ez = p.y + sz * R + rz * mix(-2.5, 1.5, ss(0, UP, t)),
      ground = this.c.land.height({ x: ex, y: ez }),
      low = ground + 1.75,
      ey = mix(low, y + h + mix(4, 34, ss(2.4, 6, u)), chase) + 1.5 * ss(0, 3, u) * (1 - chase);
    const ty = mix(mix(y + 10.4, y + 11.4, ss(0, UP, t)) + h * mix(0.72, 1, chase), y + h + mix(2, 8, out), ss(2, 6, u));
    // she turns over into her course, and later becomes a light among the lights
    const side = 17 * ss(11.4, 14.5, t),
      upw = 1 * ss(11.4, 14.5, t);
    s.position.set(p.x + rx * (side + 22 * away), y + this.foot + h + upw + 26 * away, p.y + rz * (side + 22 * away));
    s.rotation.set(0.24 * ss(2, 7, u) * -1 - 0.35 * ss(11.5, 17, t), p.a + 0.55 * ss(6.5, 13, t), -0.5 * ss(10.5, 16, t) - 0.25 * away);
    s.scale.setScalar(size);
    this.shake = 0.1 * ss(FIRE - 0.3, FIRE + 0.8, t) * (1 - ss(1.2, 4.5, u)) + 0.018 * ss(0, 1, u) * (1 - out);
    this.look(ex, ey, ez, p.x + rx * 4 * out, ty, p.y + rz * 4 * out, mix(54, 50, ss(2, 6, u)));
    cam.focus.x = cam.to.x = p.x;
    cam.focus.y = cam.to.y = p.y;
    cam.fy = y;
    cam.dist = cam.to.dist = Math.min(140, mix(40, R + h * 0.8, ss(0, 4, u)));
    this.stars(out);
    // the world under her: near and wide first, then a ball that stays behind
    if (this.ball) {
      const b = this.ball,
        c = cam.camera,
        k = ss(STARS[0] + 0.8, 16.2, t),
        q = ss(AWAY - 1, LONG, t),
        D = mix(1.42, 3.15, k) + 2.6 * q,
        X = mix(-0.02, -0.6, k) - 0.35 * q,
        Y = mix(-1.18, -0.42, k) - 0.3 * q;
      b.scale.setScalar(100);
      b.position.set(X * 100, Y * 100, -D * 100).applyMatrix4(c.matrixWorld);
      // its crown, where the land is painted, is turned toward the eye
      _v.copy(c.position).sub(b.position).normalize();
      _w.set(0, 1, 0).transformDirection(c.matrixWorld);
      _v.addScaledVector(_w, mix(0.75, 0.32, k)).normalize();
      _w.crossVectors(_v, _x.set(1, 0, 0).transformDirection(c.matrixWorld)).normalize();
      _x.crossVectors(_v, _w).negate().normalize();
      _m.makeBasis(_x, _v, _w.crossVectors(_x, _v));
      b.quaternion.setFromRotationMatrix(_m).multiply(_q.setFromAxisAngle(_y, 0.12 - 0.02 * t));
      b.material.uniforms.uLight.value.set(-0.62, 0.6, 0.5).transformDirection(c.matrixWorld);
      b.visible = b.children[0].visible = out > 0.02;
      b.material.uniforms.uOn.value = ss(0.25, 1, out);
    }
    if (this.arms) {
      const o = ss(FIRE + 0.4, UP + 0.2, t);
      for (const [i, hh] of [6.6, 12.8, 18.4].entries())
        this.arms.at(this.tw.x, y + hh, this.tw.z, 0, this.tw.a + 1.5 * o * (i & 1 ? 1 : -1), 0, [0.62, 1, 1]);
      this.arms.end();
    }
  }
  // ----- the ship of a king who was first: a light behind your own fields
  eye_sad(h) {
    const t = this.t,
      { p, y } = this,
      e = this.eye0,
      cam = this.stage.cam,
      u = t - 2.7,
      s = this.ship,
      zoom = ss(1.2, 4.4, u) * (1 - ss(6.2, 9.4, u)),
      sx = Math.sin(e.a),
      sz = Math.cos(e.a),
      back = 5,
      ex = e.x + sx * back,
      ez = e.y + sz * back,
      ey = this.c.land.height({ x: ex, y: ez }) + 2.5,
      go = Math.pow(clamp((u - 5) / 7), 0.8);
    // she climbs, leans over, and is a star at last
    const H = Math.min(h, 60) + 26 * ss(5, 12, u);
    s.position.set(p.x + Math.cos(e.a) * 20 * go, y + H, p.y - Math.sin(e.a) * 20 * go);
    s.rotation.set(0.12 * ss(2, 7, u), p.a, -0.35 * ss(3, 10, u));
    s.scale.setScalar(S * 1.15 * mix(1, 0.03, go));
    this.shake = 0.03 * ss(1.4, 2.4, t) * (1 - ss(3, 7, u));
    // at last the eye comes down again, to those who stay
    const k = ss(0.6, 4, u) * (1 - 0.86 * ss(9.6, 13, u)),
      ty = mix(ey + 5.5, s.position.y + 14 * (1 - go), k);
    this.look(ex, ey, ez, mix(p.x, s.position.x, k), ty, mix(p.y, s.position.z, k), mix(mix(40, 52, ss(9.6, 13, u)), 21, zoom));
    cam.focus.x = cam.to.x = mix(e.x, p.x, 0.35);
    cam.focus.y = cam.to.y = mix(e.y, p.y, 0.35);
    cam.fy = this.c.land.height(e);
    cam.dist = cam.to.dist = 44;
  }
  stars(out) {
    const on = out > 0.004,
      cam = this.stage.cam.camera,
      z = (cam.far + cam.near) / (cam.far - cam.near) - (2 * cam.far * cam.near) / (cam.far - cam.near) / DEEP;
    this.sky.visible = on;
    this.sky.material.uniforms.uOn.value = out;
    this.sky.material.depthWrite = out > 0.6;
    this.sky.material.uniforms.uZ.value = z;
    if (this.ball) this.ball.material.uniforms.uZ.value = z;
    this.out = out;
  }
  // fire, smoke and their light
  burn(dt, h) {
    const t = this.t,
      B = this.stage.war.blasts,
      F0 = this.sad ? 1.4 : FIRE,
      U0 = this.sad ? 2.7 : UP,
      { p, y } = this,
      pow = ss(F0, F0 + 0.7, t) * (0.55 + 0.45 * ss(U0 - 0.5, U0 + 0.8, t)),
      s = this.ship,
      k = this.sad ? 1.2 : 1,
      close = 1 / (1 + (h / 13) ** 2);
    this.fire.visible = pow > 0.01;
    this.fire.material.uniforms.uPow.value = pow * (1 + 0.25 * ss(1, 5, t - U0));
    this.fire.material.uniforms.uThin.value = this.sad ? 0 : ss(8.5, 12, t);
    B.last(14); // the clock of the smoke goes on
    // white breath from the tanks while she waits
    if (!this.sad && t < U0) {
      this.vent = (this.vent || 0) + dt * 26;
      for (; this.vent > 1; this.vent--) {
        const a = rnd() * TAU,
          H = rr(3, 15);
        B.smoke.put(
          PUFF,
          p.x + Math.sin(a) * 2.2,
          y + H,
          p.y + Math.cos(a) * 2.2,
          0,
          Math.sin(a) * 1.2 + 0.5,
          -0.9,
          Math.cos(a) * 1.2,
          2.4,
          0.25,
          1.5,
          0.9,
          0.93,
          1,
          0.3,
          -0.2,
          0.7,
        );
      }
    }
    if (pow > 0.02) {
      // billows: out over the ground in a ring, thick and slow at the end, a little less toward the eye
      const ground = close * ss(F0, F0 + 0.4, t) * (this.sad ? 26 : 84);
      this.roll = (this.roll || 0) + dt * ground;
      for (; this.roll > 1; this.roll--) {
        const a = rnd() * TAU,
          to = Math.cos(a - p.a),
          v = rr(7, 19) * k * (to > 0.35 ? 0.62 : 1),
          q = rr(1.4, 3.4) * k,
          c = rr(0.8, 1.02),
          warm = clamp(1.25 - v / 13 / k) * 0.85,
          x = p.x + Math.sin(a) * q,
          z = p.y + Math.cos(a) * q;
        B.smoke.put(
          PUFF,
          x,
          y + rr(0.5, 1.5) * k,
          z,
          -rr(0, 0.05),
          Math.sin(a) * v,
          rr(0.5, 2.1),
          Math.cos(a) * v,
          rr(9, 14),
          rr(1.1, 1.9) * k,
          rr(3.8, 6.6) * k,
          c,
          c * mix(0.965, 0.7, warm),
          c * mix(0.93, 0.42, warm),
          rr(0.8, 0.96),
          0.05,
          1.05,
        );
      }
      // the column that stands under her
      if (h > 1.5 && !(this.out > 0.7) && h < 170) {
        this.tail = (this.tail || 0) + dt * (this.sad ? 26 : 52);
        for (; this.tail > 1; this.tail--) {
          const c = rr(0.86, 1.04),
            w = s.position.y - y - 15 * S * pow - rnd() * 3;
          if (w < 1) continue;
          B.smoke.put(
            PUFF,
            s.position.x + rr(-0.7, 0.7),
            y + w,
            s.position.z + rr(-0.7, 0.7),
            0,
            rr(-1.1, 1.1),
            rr(-7, -3),
            rr(-1.1, 1.1),
            rr(7, 11),
            1.5 * k,
            rr(3.6, 6.4) * k,
            c,
            c * 0.95,
            c * 0.9,
            0.7,
            0.2,
            1.1,
          );
        }
      }
      // sparks and a glow where the fire meets the stone
      const f = pow * (0.9 + 0.1 * Math.sin(t * 47)),
        G_ = B.light;
      if (close > 0.04) {
        G_.put(GLOW, p.x, y + 1.2, p.y, 0, 0, 0, 0, 0.1, this.sad ? 26 : 6, this.sad ? 26 : 6, 2.6, 1.1, 0.32, (this.sad ? 0.5 : 0.16) * f * close);
        for (let i = 0; i < 2 && t < U0 + 2; i++) {
          const a = rnd() * TAU,
            v = rr(6, 17);
          G_.put(
            SPARK,
            p.x + Math.sin(a) * 2,
            y + 0.7,
            p.y + Math.cos(a) * 2,
            0,
            Math.sin(a) * v,
            rr(2, 8),
            Math.cos(a) * v,
            rr(0.5, 1.3),
            0.05,
            0.03,
            3,
            1.5,
            0.5,
            1,
            -9,
            0.6,
            0.05,
          );
        }
      }
      const e = this.out || 0;
      _v.set(0, -3 * pow, 0).applyMatrix4(s.matrixWorld);
      const z = s.scale.x / S;
      G_.put(
        GLOW,
        _v.x,
        _v.y,
        _v.z,
        0,
        0,
        0,
        0,
        0.05,
        mix(6, 1.6, this.sad ? ss(5, 11, t - U0) : ss(AWAY, LONG, t)) * Math.max(z, this.sad ? 0.45 : 0.2),
        4 * Math.max(z, this.sad ? 0.45 : 0.2),
        2.8,
        1.5,
        0.62,
        (0.24 - 0.06 * e) * f,
      );
      // lamps: one in the fire, rings round it; people, walls and smoke take their light from them
      if (e < 0.9) {
        const L = this.lamps,
          put = (i, x, yy, z, q) => {
            const l = L[i];
            l.x = x;
            l.y = yy;
            l.z = z;
            l.k = q * f * (0.93 + 0.07 * Math.sin(t * 31 + i * 2.1));
            if (l.k > 0.05) lamps.moving.push(l);
          };
        put(0, p.x, y + 2.2, p.y, 6 * close);
        put(1, s.position.x, s.position.y - 1.5, s.position.z, 4);
        put(2, s.position.x + Math.sin(p.a) * 4.5, s.position.y + 2.5, s.position.z + Math.cos(p.a) * 4.5, 2.6);
        for (let i = 0; i < 6; i++) put(3 + i, p.x + Math.sin((i / 6) * TAU) * 7.5, y + 3, p.y + Math.cos((i / 6) * TAU) * 7.5, 3.6 * close);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU + 0.3,
            x = p.x + Math.sin(a) * 15.5,
            zz = p.y + Math.cos(a) * 15.5;
          put(9 + i, x, y + 4.4, zz, 2.7 * close);
        }
      }
    }
    this.pow = pow * close;
  }
  folk() {
    const K = this.K,
      t = this.t;
    if (!K || !this.men.length) return;
    if (K.n === 0) return void (this.men.length = 0); // somebody else has cleared the streets
    for (const m of this.men) {
      let q = 0;
      if (this.sad) q = m.joy < 0.1 && t > 6 ? 13 : 0;
      else if (t > UP + 0.6 + m.at * 2.2) q = m.joy < 0.34 ? 9 : m.joy < 0.62 ? 18 : 0;
      else if (t < FIRE - 0.6 && m.joy > 0.86) q = 18;
      K.pose[m.i] = q;
    }
  }
  // the light of the evening, with the light of the fire on everything
  night() {
    const n = this.stage.R.now,
      e = this.out || 0,
      f = (this.pow || 0) * (0.94 + 0.06 * Math.sin(this.t * 43));
    this.stage.R.hourK = this.stage.R.hourW = undefined; // the next picture works its light out again: what is added here does not pile up
    U.uNight.value = Math.max(U.uNight.value, this.sad ? 1 : 0.82);
    const g = U.uGndA.value,
      s = U.uSkyA.value,
      far = this.sad ? 0.25 : 1;
    g.x += 0.6 * f * far;
    g.y += 0.24 * f * far;
    g.z += 0.05 * f * far;
    s.x += 0.42 * f * far;
    s.y += 0.17 * f * far;
    s.z += 0.02 * f * far;
    // a deep evening, so that her fire is the brightest thing there is; the low sun stands beside the picture, not in it
    if (!this.sad && e < 1) {
      const m = this.stage.cam.camera.matrixWorld.elements,
        d = U.uSun.value,
        side = d.x * m[0] + d.z * m[2] < 0 ? 1 : -1,
        q = Math.cos(0.85),
        r = Math.sin(0.85) * side,
        dx = d.x;
      d.x = dx * q + d.z * r;
      d.z = d.z * q - dx * r;
      U.uZen.value.multiplyScalar(0.42);
      U.uHor.value.multiply(_w.set(0.72, 0.6, 0.66));
      U.uHazeS.value.multiplyScalar(0.8);
      s.multiplyScalar(0.85);
    }
    // above the air there is no mist; the sun is white and hard
    n.fog *= 0.5 * (1 - e);
    n.mist *= 0.22 * (1 - e);
    n.air *= 1 - e;
    n.ex = mix(n.ex * (this.sad ? 0.72 : 0.7), 1.12, e);
    if (e > 0) {
      const c = this.stage.cam.camera;
      U.uSun.value.lerp(_v.set(-0.62, 0.6, 0.5).transformDirection(c.matrixWorld), e).normalize();
      U.uSunC.value.lerp(_w.set(2.9, 2.75, 2.5), e);
      s.lerp(_w.set(0.16, 0.2, 0.32), e);
      g.lerp(_w.set(0.1, 0.13, 0.2), e);
      U.uMoon.value *= 1 - e;
      U.uCloudK.value *= 1 - e;
    }
  }
  clear() {
    if (!this.on) return;
    this.on = false;
    const st = this.stage,
      cam = st.cam,
      w = this.was;
    delete st.leaving;
    if (this.camp0) {
      delete st.camps.draw;
      delete st.clear_ghost;
      st.hide = null;
      st.refill(false);
    }
    delete st.weather.look;
    st.R.over = this.names;
    st.R.hourK = st.R.hourW = undefined;
    delete cam.step;
    delete st.set_hour;
    delete st.draw_campaign;
    if (this.K?.n) for (const m of this.men) this.K.drop(m.i);
    this.men = [];
    U.uFogP.value.x = w.fog;
    U.uCloudK.value = 1;
    cam.camera.fov = w.fov;
    cam.camera.updateProjectionMatrix();
    cam.on = w.on;
    const seat = this.sad ? w.focus : this.p;
    cam.yaw = cam.to.yaw = w.yaw;
    cam.set(seat.x, seat.y, this.sad ? w.dist : 58, w.yaw);
    st.war.blasts.clear();
    st.war.blasts.smoke.flush(false);
    st.war.blasts.light.flush(false);
    for (const P of this.own) P.free(P.me.parent);
    this.own.length = 0;
    this.flag.me.geometry.dispose();
    this.flag.me.material.depth?.dispose();
    this.flag.me.material.dispose();
    this.flag.me.dispose();
    this.fire.geometry.dispose();
    this.fire.material.dispose();
    this.scene.remove(this.ship, this.sky);
    this.sky.geometry.dispose();
    this.sky.material.dispose();
    if (this.ball) {
      this.scene.remove(this.ball);
      this.ball.end();
    }
    st.R.stale = true;
  }
}
const _v = new THREE.Vector3(),
  _w = new THREE.Vector3(),
  _x = new THREE.Vector3(),
  _y = new THREE.Vector3(0, 1, 0),
  _q = new THREE.Quaternion(),
  _m = new THREE.Matrix4();
