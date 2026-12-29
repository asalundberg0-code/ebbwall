import { HALF } from '../sim/piece.js';
// Turns the scene into a picture: shadows (kept while nothing moves), light in the mist, soft shade in corners, glow, colour.
import * as THREE from 'three';
import { U, NT, NM, SMAP, DMAP, DECL, SKY, lamps, soil } from './gl.js';
import { dt } from './tex.js';
import { send, waiting } from './bands.js';
import { AgeLook } from './age_look.js';
export { AGE_LOOK } from './age_look.js';
const V = (...v) => new THREE.Vector3(...v);
// sun direction, sun colour, sky light, ground light, top and edge of the sky, haze toward the sun, brightness, fog, marsh mist, mist everywhere, night, wet, cloud shadow
export const LIGHTS = {
  day: {
    sun: V(-0.6, 0.68, 0.42),
    sunC: V(3.85, 3.28, 2.45),
    sky: V(0.5, 0.6, 0.78),
    gnd: V(0.3, 0.25, 0.18),
    zen: V(0.17, 0.36, 0.72),
    hor: V(0.86, 0.84, 0.74),
    haze: V(0.55, 0.42, 0.22),
    ex: 0.96,
    fog: 0.0032,
    mist: 0.42,
    air: 0,
    night: 0,
    wet: 0,
    cloud: 0.6,
  },
  evening: {
    sun: V(-0.8, 0.4, 0.42),
    sunC: V(4.3, 2.42, 1.1),
    sky: V(0.42, 0.47, 0.66),
    gnd: V(0.27, 0.2, 0.145),
    zen: V(0.2, 0.33, 0.6),
    hor: V(1.02, 0.66, 0.38),
    haze: V(1.0, 0.52, 0.2),
    ex: 1.0,
    fog: 0.004,
    mist: 0.72,
    air: 0,
    night: 0.22,
    wet: 0,
    cloud: 1,
  },
  night: {
    sun: V(-0.62, 0.66, 0.22),
    sunC: V(0.48, 0.68, 1.1),
    sky: V(0.13, 0.182, 0.33),
    gnd: V(0.042, 0.05, 0.082),
    zen: V(0.018, 0.036, 0.095),
    hor: V(0.075, 0.115, 0.21),
    haze: V(0.05, 0.075, 0.13),
    ex: 1.5,
    fog: 0.004,
    mist: 0.85,
    air: 0,
    night: 1,
    wet: 0,
    cloud: 0.4,
  },
  rain: {
    sun: V(-0.45, 0.84, 0.3),
    sunC: V(0.62, 0.66, 0.7),
    sky: V(0.42, 0.48, 0.56),
    gnd: V(0.19, 0.19, 0.18),
    zen: V(0.23, 0.28, 0.34),
    hor: V(0.44, 0.48, 0.51),
    haze: V(0.05, 0.05, 0.05),
    ex: 1.1,
    fog: 0.0085,
    mist: 1.0,
    air: 0.006,
    night: 0.42,
    wet: 1,
    cloud: 0.22,
  },
  mist: {
    sun: V(-0.7, 0.5, 0.36),
    sunC: V(1.75, 1.42, 1.02),
    sky: V(0.48, 0.53, 0.6),
    gnd: V(0.25, 0.23, 0.2),
    zen: V(0.42, 0.49, 0.58),
    hor: V(0.78, 0.75, 0.68),
    haze: V(0.4, 0.3, 0.18),
    ex: 1.0,
    fog: 0.0125,
    mist: 1.5,
    air: 0.036,
    night: 0.24,
    wet: 0.15,
    cloud: 0.5,
  },
};
// ---- the light of a day. Hours 0..24, east is +x, the sun stands south (+z) at noon. Every row: hour, sun colour, sky light, ground light, top of the sky, edge, haze, brightness, fog, marsh mist, night
const HOURS = [
  [
    0,
    V(0.98, 1.28, 1.95),
    V(0.205, 0.285, 0.5),
    V(0.072, 0.086, 0.13),
    V(0.018, 0.036, 0.095),
    V(0.075, 0.115, 0.21),
    V(0.05, 0.075, 0.13),
    1.45,
    0.004,
    0.85,
    1,
  ],
  [
    4.2,
    V(0.85, 1.1, 1.7),
    V(0.185, 0.24, 0.425),
    V(0.075, 0.086, 0.128),
    V(0.022, 0.042, 0.105),
    V(0.095, 0.125, 0.215),
    V(0.06, 0.075, 0.12),
    1.42,
    0.0045,
    1.0,
    1,
  ],
  [
    5.3,
    V(0.95, 0.62, 0.6),
    V(0.33, 0.33, 0.5),
    V(0.15, 0.125, 0.135),
    V(0.075, 0.115, 0.24),
    V(0.46, 0.33, 0.33),
    V(0.42, 0.2, 0.13),
    1.3,
    0.0055,
    1.15,
    0.72,
  ],
  [
    6.3,
    V(4.6, 2.55, 1.2),
    V(0.46, 0.45, 0.54),
    V(0.27, 0.21, 0.16),
    V(0.17, 0.27, 0.48),
    V(0.95, 0.62, 0.42),
    V(0.85, 0.4, 0.18),
    1.34,
    0.006,
    1.05,
    0.3,
  ],
  [
    7.8,
    V(5.0, 3.42, 1.9),
    V(0.5, 0.54, 0.66),
    V(0.31, 0.25, 0.175),
    V(0.18, 0.33, 0.62),
    V(0.93, 0.78, 0.6),
    V(0.75, 0.45, 0.2),
    1.24,
    0.0042,
    0.62,
    0.05,
  ],
  [
    10,
    V(4.55, 3.5, 2.2),
    V(0.4, 0.52, 0.76),
    V(0.29, 0.24, 0.175),
    V(0.17, 0.355, 0.71),
    V(0.87, 0.83, 0.71),
    V(0.58, 0.42, 0.22),
    0.93,
    0.0034,
    0.45,
    0,
  ],
  [
    13,
    V(4.5, 3.64, 2.48),
    V(0.41, 0.55, 0.8),
    V(0.3, 0.245, 0.165),
    V(0.165, 0.36, 0.73),
    V(0.84, 0.845, 0.76),
    V(0.5, 0.41, 0.24),
    0.91,
    0.0031,
    0.38,
    0,
  ],
  [
    16,
    V(4.85, 3.18, 1.62),
    V(0.4, 0.5, 0.76),
    V(0.29, 0.235, 0.165),
    V(0.18, 0.35, 0.68),
    V(0.91, 0.79, 0.61),
    V(0.72, 0.47, 0.22),
    0.95,
    0.0035,
    0.46,
    0,
  ],
  [
    18.2,
    V(5.7, 2.62, 0.86),
    V(0.42, 0.43, 0.74),
    V(0.27, 0.2, 0.145),
    V(0.2, 0.32, 0.58),
    V(1.02, 0.65, 0.38),
    V(1.0, 0.5, 0.19),
    1.0,
    0.0042,
    0.72,
    0.18,
  ],
  [
    19.4,
    V(4.2, 1.85, 0.78),
    V(0.62, 0.47, 0.76),
    V(0.3, 0.2, 0.19),
    V(0.15, 0.2, 0.42),
    V(0.92, 0.46, 0.28),
    V(0.9, 0.34, 0.13),
    1.16,
    0.0048,
    0.85,
    0.5,
  ],
  [
    20.4,
    V(0.9, 0.62, 0.86),
    V(0.5, 0.42, 0.76),
    V(0.2, 0.15, 0.2),
    V(0.05, 0.08, 0.2),
    V(0.33, 0.24, 0.29),
    V(0.26, 0.13, 0.12),
    1.36,
    0.0045,
    0.9,
    0.86,
  ],
  [
    21.5,
    V(0.96, 1.24, 1.9),
    V(0.17, 0.235, 0.42),
    V(0.05, 0.06, 0.1),
    V(0.02, 0.04, 0.1),
    V(0.085, 0.12, 0.215),
    V(0.055, 0.075, 0.13),
    1.44,
    0.004,
    0.88,
    1,
  ],
  [
    24,
    V(1.02, 1.33, 2.02),
    V(0.16, 0.23, 0.42),
    V(0.046, 0.058, 0.098),
    V(0.018, 0.036, 0.095),
    V(0.075, 0.115, 0.21),
    V(0.05, 0.075, 0.13),
    1.45,
    0.004,
    0.85,
    1,
  ],
];
export function lightAt(h, season = 1, weather = 'clear') {
  h = ((h % 24) + 24) % 24;
  const win = Math.max(0, Math.cos(((season - 3.5) * Math.PI) / 2)),
    sum = Math.max(0, Math.cos(((season - 1.5) * Math.PI) / 2)),
    sh = (win - sum) * 0.55,
    H = h < 12 ? h - sh * Math.min(1, h / 6) * (h < 10 ? 1 : (12 - h) / 2) : h + sh * Math.min(1, (24 - h) / 4) * (h > 14 ? 1 : (h - 12) / 2);
  let i = 0;
  while (i < HOURS.length - 2 && HOURS[i + 1][0] < H) i++;
  const a = HOURS[i],
    b = HOURS[i + 1],
    k = Math.max(0, Math.min(1, (H - a[0]) / (b[0] - a[0]))),
    m = (j) => (a[j].clone ? a[j].clone().lerp(b[j], k) : a[j] + (b[j] - a[j]) * k);
  const o = {
      sunC: m(1),
      sky: m(2),
      gnd: m(3),
      zen: m(4),
      hor: m(5),
      haze: m(6),
      ex: m(7),
      fog: m(8),
      mist: m(9),
      air: 0,
      night: m(10),
      wet: 0,
      cloud: 1,
    },
    sun = H > 5.1 && H < 20.1,
    t = sun ? (H - 5.1) / 15 : ((H - 20.1 + 24) % 24) / 9,
    an = t * Math.PI,
    up = Math.max(sun ? 0.33 : 0.42, Math.sin(an) * (sun ? 0.6 - 0.07 * win : 0.72));
  o.sun = V(Math.cos(an) * 0.95, up, sun ? 0.42 + 0.08 * win : 0.3).normalize();
  const edge = Math.min(1, Math.min(Math.abs(H - 5.1), Math.abs(H - 20.1)) / 0.5);
  o.sunC.multiplyScalar(edge);
  if (win) {
    o.sunC.multiply(V(1 - 0.14 * win, 1 - 0.07 * win, 1 + 0.06 * win));
    o.hor.lerp(V(0.8, 0.83, 0.88).multiplyScalar(1 - o.night * 0.86), win * 0.4);
    o.haze.multiplyScalar(1 - 0.4 * win);
  }
  const aut = Math.max(0, Math.cos(((season - 2.5) * Math.PI) / 2));
  if (aut) {
    o.sunC.multiply(V(1 + 0.04 * aut, 1 - 0.03 * aut, 1 - 0.12 * aut));
    o.mist *= 1 + 0.3 * aut;
  }
  const W = SKIES[weather];
  if (W) {
    const d = 1 - o.night * 0.84,
      q = W.q ?? (weather === 'mist' ? 0.85 : 0.9);
    for (const c of ['sunC', 'sky', 'gnd', 'zen', 'hor', 'haze'])
      o[c].lerp(
        W[c]
          .clone()
          .multiplyScalar(d)
          .lerp(o[c], o.night * 0.55),
        q,
      );
    o.ex += ((W.bright ?? 1.08) + (W.wet ? 0.62 : 0.3) * o.night - o.ex) * q;
    o.fog = W.fog;
    o.mist = W.mist;
    o.air = W.air * (1 - 0.35 * o.night);
    o.wet = W.wet;
    o.cloud = W.cloud;
    if (W.dark) o.night = Math.max(o.night, W.dark);
  }
  return o;
}
const SNOW = {
  bright: 0.9,
  sunC: V(1.05, 1.1, 1.18),
  sky: V(0.52, 0.57, 0.65),
  gnd: V(0.34, 0.36, 0.4),
  zen: V(0.44, 0.49, 0.56),
  hor: V(0.66, 0.7, 0.76),
  haze: V(0.08, 0.08, 0.08),
  fog: 0.0085,
  mist: 0.6,
  air: 0.007,
  wet: 0,
  cloud: 0.4,
};
// the skies of the lands (sim/sky.js). q: how much of it, 1 = nothing left of the hour · bright: exposure · dark: lamps are lit from this on
const SKIES = {
  rain: { ...LIGHTS.rain, dark: 0.42 },
  mist: { ...LIGHTS.mist, dark: 0.22 },
  snow: SNOW,
  blizzard: {
    ...SNOW,
    sunC: V(0.62, 0.68, 0.78),
    sky: V(0.46, 0.52, 0.62),
    hor: V(0.6, 0.65, 0.73),
    zen: V(0.38, 0.43, 0.51),
    fog: 0.036,
    air: 0.022,
    dark: 0.3,
  },
  storm: {
    ...{
      sunC: V(0.4, 0.45, 0.52),
      sky: V(0.33, 0.39, 0.49),
      gnd: V(0.15, 0.155, 0.16),
      zen: V(0.13, 0.17, 0.23),
      hor: V(0.31, 0.36, 0.42),
      haze: V(0.03, 0.03, 0.04),
    },
    ...{ fog: 0.0105, mist: 1, air: 0.008, wet: 1, cloud: 0.12, dark: 0.5 },
  },
  heat: {
    ...{
      sunC: V(5.6, 4.2, 2.4),
      sky: V(0.58, 0.57, 0.58),
      gnd: V(0.44, 0.34, 0.2),
      zen: V(0.34, 0.47, 0.66),
      hor: V(1.08, 0.94, 0.68),
      haze: V(0.95, 0.62, 0.3),
    },
    ...{ fog: 0.0062, mist: 0.75, air: 0.004, wet: 0, cloud: 0.05, bright: 1.02, q: 0.6 },
  },
  dust: {
    ...{
      sunC: V(1.9, 1.2, 0.58),
      sky: V(0.62, 0.46, 0.29),
      gnd: V(0.36, 0.26, 0.15),
      zen: V(0.56, 0.4, 0.23),
      hor: V(0.86, 0.61, 0.35),
      haze: V(0.45, 0.28, 0.12),
    },
    ...{ fog: 0.05, mist: 1.1, air: 0.03, wet: 0, cloud: 0.1, bright: 0.98, dark: 0.2 },
  },
  ashfall: {
    ...{
      sunC: V(0.95, 0.7, 0.56),
      sky: V(0.42, 0.41, 0.43),
      gnd: V(0.2, 0.18, 0.17),
      zen: V(0.29, 0.27, 0.28),
      hor: V(0.5, 0.44, 0.41),
      haze: V(0.3, 0.12, 0.05),
    },
    ...{ fog: 0.0115, mist: 0.9, air: 0.014, wet: 0, cloud: 0.2, dark: 0.36 },
  },
  fog_ice: {
    ...{
      sunC: V(1.3, 1.36, 1.5),
      sky: V(0.54, 0.61, 0.71),
      gnd: V(0.31, 0.34, 0.39),
      zen: V(0.5, 0.58, 0.68),
      hor: V(0.78, 0.84, 0.92),
      haze: V(0.3, 0.3, 0.33),
    },
    ...{ fog: 0.0145, mist: 1.4, air: 0.034, wet: 0, cloud: 0.4, bright: 0.96, dark: 0.22 },
  },
};
const VS = 'out vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
  tx = () => ({ value: null }),
  P = {
    tC: tx(),
    tD: tx(),
    tA: tx(),
    tV: tx(),
    tS: tx(),
    t: tx(),
    b0: tx(),
    b1: tx(),
    px: { value: new THREE.Vector2() },
    d: { value: new THREE.Vector2() },
    iV: { value: new THREE.Matrix4() },
    cP: { value: V() },
    ex: { value: 1 },
    fog: { value: 0 },
    mist: { value: 0 },
    haze: { value: 0 },
    fogS: { value: 45 },
    far: { value: 60 },
    sel: { value: 0 },
    nf: { value: new THREE.Vector2(0.25, 900) },
    pj: { value: new THREE.Vector2() },
  };
const Q = (f) =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    depthTest: false,
    depthWrite: false,
    uniforms: { ...U, ...P },
    vertexShader: VS,
    fragmentShader:
      DECL +
      `in vec2 v; out vec4 o; uniform highp sampler2D tD; uniform sampler2D tC,tA,tV,tS,t,b0,b1; uniform vec2 px,d,nf,pj; uniform mat4 iV; uniform vec3 cP; uniform float ex,fog,fogS,far,mist,haze,sel; float lin(float z){ return nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); } float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); } vec3 vp(vec2 u){ float z=lin(texture(tD,u).r); return vec3((u*2.-1.)*pj*z,-z); } ` +
      f,
  });
const M = {
  ao: Q(`void main(){ vec3 p=vp(v); if(-p.z>240.){ o=vec4(1.); return; } vec2 e=px; vec3 a=vp(v+vec2(e.x,0.))-p,b=p-vp(v-vec2(e.x,0.)),c=vp(v+vec2(0.,e.y))-p,g=p-vp(v-vec2(0.,e.y)); vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(g.z)?c:g)); float q=ign(gl_FragCoord.xy)*6.283,s=0.; float R=clamp(-p.z*.05,.55,1.9); vec2 k=R/(-p.z*pj);
   for(int i=0;i<8;i++){ float t=(float(i)+.5)/8.,an=q+float(i)*2.39996; vec2 u=v+vec2(cos(an),sin(an))*k*t*.5; vec3 w=vp(u)-p; float l=dot(w,w),dn=dot(w,n); s+=max(0.,dn+.0015*p.z-.02)/(l+.05)*max(0.,1.-l/(R*R))*sqrt(l+.05); } o=vec4(clamp(1.-s/8.*2.6,0.,1.),-p.z,0.,1.); }`),
  aob: Q(
    `void main(){ vec4 c=texture(t,v); float s=c.r*.3,w=.3; for(int i=-3;i<=3;i++){ if(i==0) continue; vec4 q=texture(t,v+d*float(i)); float k=.2*exp(-float(i*i)*.12)*step(abs(q.g-c.g),.04*c.g+.1); s+=q.r*k; w+=k; } o=vec4(s/w,c.g,0.,1.); }`,
  ),
  vol: Q(`void main(){ vec3 p=vp(v); vec3 w=(iV*vec4(p,1.)).xyz; vec3 rd=w-cP; float L=length(rd); rd/=L; float t0=0.,t1=min(L,190.); const float top=5.2; if(cP.y>top){ if(rd.y>-.002){ o=vec4(0.,0.,0.,1.); return; } t0=(top-cP.y)/rd.y; } else if(rd.y>.0) t1=min(t1,(top-cP.y)/rd.y); if(t1<=t0){ o=vec4(0.,0.,0.,1.); return; } t1=min(t1,t0+70.); float j=ign(gl_FragCoord.xy); const int N=10; float st=(t1-t0)/float(N),tr=1.; vec3 a=vec3(0.); float mu=max(dot(rd,uSun),0.),ph=.28+.62*pow(mu,3.);
   for(int i=0;i<N;i++){ vec3 q=cP+rd*(t0+(float(i)+j)*st); vec2 mu2=(q.xz+uL.x)*uL.z; float ring=max(abs(q.x),abs(q.z))<uL.x?texture(uMistMap,mu2).r*1.25:0.; float n=texture(uNa,q.xz*.021+uTime*vec2(.0035,.0016)).r*.65+texture(uNa,q.xz*.06+vec2(q.y*.05,-uTime*.006)).g*.35;  float yy=max(q.y,0.); float de=(ring*.30*smoothstep(.34,.66,n)*exp(-yy*1.15)+(.012+haze)*exp(-yy*.45)*(.4+n)); de*=mist*smoothstep(top,top*.6,q.y); if(de<.0005) continue;
     vec3 s=(uShM*vec4(q,1.)).xyz; float sh=(s.x>0.&&s.y>0.&&s.x<1.&&s.y<1.)?texture(uSh,vec3(s.xy,s.z-.0004)):1.; vec3 li=uSkyA*.80+uSunC*sh*ph*.46; li/=1.+max(0.,dot(li,vec3(.3,.59,.11))-.75)*.9; vec2 gg=(q.xz-uGO+64.)/128.; float g=gg.x>0.&&gg.y>0.&&gg.x<1.&&gg.y<1.?texture(uGlow,gg).r:0.; li+=mix(vec3(1.,.40,.10),uLamp.rgb,uLamp.a*.8)*g*uNight*1.5*exp(-abs(q.y-1.7)*.5); float e=1.-exp(-de*st); a+=li*e*tr; tr*=1.-e; } o=vec4(a,tr); }`),
  bright: Q(
    `void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 q=vec2(float(i/2)*2.-1.,float(i%2)*2.-1.); c+=min(texture(t,v+q*px).rgb,vec3(7.)); } c*=.25; float l=max(c.r,max(c.g,c.b)); float th=mix(1.7,.75,uNight); o=vec4(c*smoothstep(th,th+1.1,l),1.); }`,
  ),
  blur: Q(
    `void main(){ vec3 c=texture(t,v).rgb*.227; c+=(texture(t,v+d*1.385).rgb+texture(t,v-d*1.385).rgb)*.316; c+=(texture(t,v+d*3.231).rgb+texture(t,v-d*3.231).rgb)*.0703; o=vec4(c,1.); }`,
  ),
  out: Q(`${SKY} void main(){ vec4 ag=uAge; vec3 ti=uTint,front=vec3(0.); vec3 c=texture(tC,v).rgb; { vec3 a=texture(tC,v+vec2(px.x,0.)).rgb,b=texture(tC,v-vec2(px.x,0.)).rgb,d=texture(tC,v+vec2(0.,px.y)).rgb,e=texture(tC,v-vec2(0.,px.y)).rgb; vec3 lo=min(c,min(min(a,b),min(d,e))),hi=max(c,max(max(a,b),max(d,e))); c=clamp(c+(c*4.-a-b-d-e)*.16,lo,hi); } float dz=texture(tD,v).r; float z=lin(dz); vec3 p=vec3((v*2.-1.)*pj*z,-z),w=(iV*vec4(p,1.)).xyz,rd=normalize(w-cP); vec4 vo=vec4(0.); float vw=0.; for(int i=0;i<4;i++){ float an=float(i)*1.5708+ign(gl_FragCoord.xy)*1.; vec2 q=v+vec2(cos(an),sin(an))*px*4.6; float zz=lin(texture(tD,q).r),k=1./(.02+abs(zz-z)/z); vo+=texture(tV,q)*k; vw+=k; } vo/=vw;
   // the age: inside the ring of its first seconds the new look, outside still the old one, and light on the ground where they meet
   if(uTurn.w>0.){ float far1=step(.99999,dz),q=distance(w.xz,uTurn.xy)-uTurn.z+(texture(uNa,w.xz*.035).r-.5)*(4.+uTurn.z*.10),k=mix(1.-smoothstep(-3.,0.,q),0.,far1); k=1.-(1.-k)*uTurn.w; ag=mix(uAge2,uAge,k); ag.w=uAge.w; ti=mix(uTint2,uTint,k); float wd=2.+uTurn.z*.09; front=(exp(-q*q/(wd*wd*.05))*vec3(1.5,1.05,.48)+step(q,0.)*exp(q/(wd*2.2))*vec3(.42,.24,.07))*uTurn.w*(1.-far1)*smoothstep(0.,6.,uTurn.z); }
   if(dz<.99999){ float ao=texture(tA,v).r; ao=mix(ao,1.,smoothstep(1.2,3.5,max(c.r,c.g))); c*=mix(vec3(.30,.25,.27),vec3(1.),ao); float L=length(w-cP); if(L>fogS){ float f=(1.-exp(-pow((L-fogS)*fog*ag.z,1.35)))*.92*(1.-uMap); c=mix(c,hazeCol(rd),f); } float ae=smoothstep(far*.80,far*2.6,L)*.26*(1.-uMap)*(1.-uWet*.5); c=mix(c,(uHor*.45+uZen*.35+uSkyA*.15+uHazeS*.10),ae); if(uAir.w>.004) c=mix(c,uAir.rgb*(uSkyA*.85+uSunC*.16),uAir.w*(1.-exp(-L*.022))*(.55+.9*texture(uNa,w.xz*.013+uTime*.0021).r)*(1.-uMap)); c+=front*(.35+.65*ao)*mix(1.,.6,uNight); } else if(uShine.y>.01){ float n1=texture(uNa,vec2(atan(rd.x,rd.z)*.9+uTime*.0016,.2)).r,h=rd.y-.012-n1*.07; c+=mix(vec3(.05,.75,.42),vec3(.42,.22,.85),smoothstep(0.,.35,h))*smoothstep(0.,.03,h)*exp(-max(h,0.)*7.)*(.35+.9*texture(uNa,vec2(atan(rd.x,rd.z)*5.+n1*2.,uTime*.004)).g)*uShine.y*.55; } c=c*vo.a+vo.rgb; c+=(texture(b0,v).rgb*.45+texture(b1,v).rgb*.55)*mix(.35,.85,uNight); if(sel>0.){ float a=texture(tS,v).r,b=0.; for(int i=0;i<8;i++){ float an=float(i)*.7854; b=max(b,texture(tS,v+vec2(cos(an),sin(an))*px*3.4).r); } c=mix(c,vec3(4.2,2.5,.55)/ex,clamp(b-a,0.,1.)*sel); c*=1.+a*.10*sel; } if(uWet>.35){ vec2 u=vec2(v.x*pj.x/pj.y,v.y); float s1=texture(uNa,vec2(u.x*5.+u.y*.55,u.y*.16+uTime*1.35)).g,s2=texture(uNa,vec2(u.x*9.+u.y*1.2+.4,u.y*.27+uTime*1.9)).r; float k=smoothstep(.56,.86,s1)*.55+smoothstep(.58,.88,s2)*.45; c=mix(c,uSkyA*.55+uHor*.12,k*.17*smoothstep(.35,.9,uWet)); } vec2 q=v-.5; c*=1.-dot(q,q)*.50*(1.-.5*uMoon); c*=ex*.62*(1.-.17*uSnow*(1.-uNight)); if(uMoon>0.){ float y=dot(c,vec3(.24,.62,.14)),fire=smoothstep(1.1,2.2,(c.r+.004)/(c.b+.004)); c=mix(c,y*vec3(.66,.93,1.62),uMoon*.20*(1.-fire)); c*=mix(1.,mix(.78,1.08,smoothstep(.015,.20,y)),uMoon*(1.-fire)); }
   float l=dot(c,vec3(.2126,.7152,.0722)); c=max(vec3(0.),mix(vec3(l),c,ag.x)); c=mix(c,vec3(c.r,c.g*.985,c.b*1.10),smoothstep(0.,.10,c.g-max(c.r*.92,c.b))); c=(c*(2.51*c+.10))/(c*(2.36*c+.60)+.14); float g=dot(c,vec3(.3,.59,.11)); c*=mix(vec3(.94,.98,1.10),vec3(1.04,1.,.93),smoothstep(.05,.65,g)); c=clamp(c,0.,1.); c=mix(c,c*c*(3.-2.*c),.30); c=max(vec3(0.),mix(vec3(.18),c,ag.y))*ti; c=pow(c,vec3(1./2.2)); if(uMap>0.){ vec2 g=w.xz; vec2 pv=v*vec2(px.y/px.x,1.); float pa=texture(uNa,mat2(.8,.6,-.6,.8)*pv*.31+.1).r*.45+texture(uNa,mat2(.42,.91,-.91,.42)*pv*.83).g*.35+texture(uNa,mat2(.93,.37,-.37,.93)*pv*2.7).b*.20; c=mix(c,c*(.84+.32*pa),uMap*.75); c=mix(c,vec3(1.,.93,.78)*dot(c,vec3(.33,.5,.17)),uMap*.16); } c=mix(c,vec3(1.,.98,.95),uShine.x); c+=(ign(gl_FragCoord.xy)-.5)/255.; o=vec4(c,1.); }`),
};

const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1),
  NS = NT - NM,
  PN = 128;
// how far (squared) a flame of strength w is seen at all: the shader (torches() in gl.js) drops it where it gives less than .006, so no patch of ground beyond that need list it
const REACH = Array.from({ length: 161 }, (_, i) => {
    const w = i * 0.05;
    let a = 0,
      b = 7.5;
    for (let k = 0; k < 24; k++) {
      const r = (a + b) / 2,
        q = 1 - (r * r) / 56.25;
      if ((w * q * q * q) / (0.6 + r * r * 0.55) >= 0.0059) a = r;
      else b = r;
    }
    return Math.min(56, b * b + 0.02);
  }),
  reach = (w) => REACH[Math.min(160, Math.ceil(w * 20))];
export class Render {
  constructor(canvas, scene, selScene) {
    this.scene = scene;
    this.selScene = selScene;
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false }));
    r.autoClear = false;
    r.info.autoReset = false;
    r.setClearColor(0, 1);
    this.gl = r.getContext();
    this.tq = this.gl.getExtension('EXT_disjoint_timer_query_webgl2');
    // our flat values are the same in all three corners. Said so, Metal need not write every list of corners anew for each order (2 to 4 ms a picture)
    {
      const x = this.gl.getExtension('WEBGL_provoking_vertex');
      x?.provokingVertexWEBGL(x.FIRST_VERTEX_CONVENTION_WEBGL);
    }
    const hf = { type: THREE.HalfFloatType, depthBuffer: false },
      T = (o) => new THREE.WebGLRenderTarget(4, 4, o);
    this.remake = (o) => {
      const w = this.main?.width || 4,
        h = this.main?.height || 4;
      this.main?.depthTexture.dispose();
      this.main?.dispose();
      const m = (this.main = new THREE.WebGLRenderTarget(w, h, o));
      m.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      m.depthTexture.magFilter = m.depthTexture.minFilter = THREE.NearestFilter;
    };
    this.remake({ type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, samples: 2 });
    const r8 = { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false };
    this.A = [T(r8), T(r8)];
    this.VO = T(hf);
    this.BL = [0, 1, 2, 3].map(() => T({ type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, depthBuffer: false }));
    this.sel = T({ depthBuffer: false });
    const sh = (n) => {
      const t = new THREE.WebGLRenderTarget(n, n, { depthBuffer: true, format: THREE.RedFormat });
      t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedShortType);
      t.depthTexture.compareFunction = THREE.LessEqualCompare;
      t.depthTexture.magFilter = t.depthTexture.minFilter = THREE.LinearFilter;
      return t;
    };
    this.s1 = sh(SMAP);
    this.s2 = sh(DMAP);
    this.sc = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 500);
    this.stale = true;
    this.area = null;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.qs = new THREE.Scene();
    this.qs.add(this.quad);
    this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.grid = new Uint8Array(128 * 64 * 4);
    U.uGrid.value = dt(this.grid, 128, 64, { n: 1 });
    this.glow = new Uint8Array(128 * 128 * 4);
    U.uGlow.value = dt(this.glow, 128, 128);
    this.cnt = new Uint8Array(4096);
    this.pol = new Float32Array(PN * NT * 4);
    U.uPolar.value = dt(this.pol, PN, NT, { t: THREE.FloatType, n: 1 });
    U.uPolar.value.wrapS = THREE.RepeatWrapping;
    this.still = [];
    this.todo = [];
    this.now = {};
    for (const k in LIGHTS.day) this.now[k] = LIGHTS.day[k].clone ? LIGHTS.day[k].clone() : LIGHTS.day[k];
    this.ages = new AgeLook(); // the look of the age: colour, haze, lamps, flashes
    this.setLight('day', 0);
  }
  // the light for an hour; the sun moves in small steps so that its shadows are only drawn again now and then
  setHour(h, season, weather) {
    this.name = 'hour';
    const q = Math.round(h * 20) / 20,
      k = q + '|' + Math.round(season * 24) + '|' + weather;
    if (k === this.hourK) return;
    const jump = !this.hourK || Math.abs(q - (this.hourQ ?? q)) > 0.6 || weather !== this.hourW;
    this.hourK = k;
    this.hourQ = q;
    const to = lightAt(q, season, weather),
      first = this.hourW === undefined;
    this.hourW = weather;
    if (this.fade?.s && !jump) {
      this.fade.to = to;
      return;
    }
    const from = {};
    for (const c in this.now) from[c] = this.now[c].clone ? this.now[c].clone() : this.now[c];
    this.fade = { from, to, t: 0, s: first ? 0 : jump ? 2.5 : 0 };
    if (!this.fade.s) this.stepLight(0);
  }
  setLight(name, sec = 0) {
    const to = LIGHTS[name];
    this.hourK = this.hourW = undefined;
    if (!to) return;
    const from = {};
    for (const k in this.now) from[k] = this.now[k].clone ? this.now[k].clone() : this.now[k];
    this.fade = { from, to, t: 0, s: sec };
    this.name = name;
    if (!sec) this.stepLight(0);
  }
  // the look of age n, at once or in so many seconds, spreading from `at` {x, y} (age_look.js)
  set_age(n, sec = 0, at = null) {
    this.ages.set(n, sec, at);
  }
  get years() {
    return this.ages.run;
  }
  stepAge(d) {
    this.ages.step(d);
  }
  stepLight(d) {
    const f = this.fade;
    if (f) {
      f.t += d;
      let k = f.s ? Math.min(1, f.t / f.s) : 1;
      k = k * k * (3 - 2 * k);
      const n = this.now;
      for (const q in n)
        if (n[q].clone) n[q].lerpVectors(f.from[q], f.to[q], k);
        else n[q] = f.from[q] + (f.to[q] - f.from[q]) * k;
      if (k >= 1) this.fade = null;
      U.uSun.value.copy(n.sun).normalize();
      U.uSunC.value.copy(n.sunC);
      U.uSkyA.value.copy(n.sky);
      U.uGndA.value.copy(n.gnd);
      U.uZen.value.copy(n.zen);
      U.uHor.value.copy(n.hor);
      U.uHazeS.value.copy(n.haze);
      U.uNight.value = n.night;
      U.uMoon.value = n.night * (this.name === 'hour' ? 1 : 0.9);
      U.uWet.value = n.wet;
      U.uCloudK.value = n.cloud;
      this.sunN = (this.sunN || 0) + 1;
      const far = this.sunAt ? this.sunAt.distanceToSquared(U.uSun.value) : 9;
      if (far > 1e-6 && (k >= 1 || far > 0.02 || (far > 2e-5 && this.sunN > 14))) {
        this.sunN = 0;
        this.sunAt = (this.sunAt || V()).copy(U.uSun.value);
        this.area = null;
      }
    }
  }
  size(w, h, dpr, k = 1) {
    const CX = Math.max(8, Math.floor(w * dpr)),
      CY = Math.max(8, Math.floor(h * dpr)),
      X = k < 1 ? Math.max(8, Math.round((CX * k) / 8) * 8) : CX,
      Y = k < 1 ? Math.max(8, Math.round((CY * k) / 8) * 8) : CY;
    if (CX !== this.cw || CY !== this.ch) {
      this.cw = CX;
      this.ch = CY;
      this.r.setPixelRatio(1);
      this.r.setSize(CX, CY, false);
    }
    if (X === this.w && Y === this.h) return;
    this.w = X;
    this.h = Y;
    this.main.setSize(X, Y);
    for (const a of this.A) a.setSize(X >> 1, Y >> 1);
    this.VO.setSize(X >> 2, Y >> 2);
    this.sel.setSize(X >> 1, Y >> 1);
    this.BL.forEach((t, i) => t.setSize(i < 2 ? X >> 2 : (X / 12) | 0, i < 2 ? Y >> 2 : (Y / 12) | 0));
  }
  // start every shader at once, before anything is drawn: the graphics driver works on them side by side while the textures are being painted
  prime(cam) {
    const r = this.r,
      S = this.scene,
      sw = [];
    r.setRenderTarget(this.main);
    r.compile(S, cam);
    r.compile(this.selScene, cam);
    S.traverse((q) => {
      if (q.isMesh && q.cast && q.material.depth) {
        sw.push(q, q.material);
        q.material = q.material.depth;
      }
    });
    r.setRenderTarget(this.s1);
    r.compile(S, this.sc);
    for (let i = 0; i < sw.length; i += 2) sw[i].material = sw[i + 1];
    for (const k in M) {
      const m = M[k];
      if (!m?.isMaterial) continue;
      this.quad.material = m;
      r.setRenderTarget(k === 'out' ? null : this.VO);
      r.compile(this.qs, this.qc);
    }
    r.setRenderTarget(null);
  }
  // the ground's slow part, drawn again only when the land has changed
  bake() {
    const masks = [U.uMask.value, U.uMask2.value, U.uMask3.value],
      k = masks.map((t) => t?.id + ':' + t?.version).join() + U.uPaint.value?.id + ':' + (U.uPaint.value?.soil || 0) + U.uL.value.x,
      box = this.boxes || [];
    this.boxes = null;
    if (k === this.bakeK) {
      this.rebake(
        box.filter((b) => masks.includes(b.t)).map((b) => b.box),
        waiting(),
      );
      return;
    }
    this.bakeK = k;
    this.bakeW = false;
    if (!this.gr) {
      this.gr = new THREE.WebGLRenderTarget(2048, 2048, {
        count: 4,
        depthBuffer: false,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        magFilter: THREE.LinearFilter,
        anisotropy: 2,
      });
      this.gm = soil();
      ['uGA', 'uGB', 'uGC', 'uGD'].forEach((n, i) => {
        U[n].value = this.gr.textures[i];
      });
    }
    for (const n of ['uGA', 'uGB', 'uGC', 'uGD']) U[n].value = null;
    this.pass(this.gm, this.gr);
    ['uGA', 'uGB', 'uGC', 'uGD'].forEach((n, i) => {
      U[n].value = this.gr.textures[i];
    });
  }
  // only the patches that changed; their smaller copies for far off are made when the last patch is in
  rebake(boxes, more) {
    if (!boxes.length && (!this.bakeW || more)) return;
    const S = 2048,
      m = 2.5 / (U.uL.value.x * 2);
    let a = 1,
      b = 1,
      c = 0,
      d = 0;
    for (const q of boxes) {
      a = Math.min(a, q[0]);
      b = Math.min(b, q[1]);
      c = Math.max(c, q[2]);
      d = Math.max(d, q[3]);
    }
    if (!boxes.length) a = b = c = d = 0;
    const x = Math.max(0, Math.floor((a - m) * S)),
      y = Math.max(0, Math.floor((b - m) * S)),
      T = this.gr;
    T.scissorTest = true;
    T.scissor.set(x, y, Math.min(S, Math.ceil((c + m) * S)) - x, Math.min(S, Math.ceil((d + m) * S)) - y);
    this.bakeW = more;
    const names = ['uGA', 'uGB', 'uGC', 'uGD'];
    for (const n of names) U[n].value = null;
    for (const t of T.textures) t.generateMipmaps = !more;
    this.pass(this.gm, T);
    for (const t of T.textures) t.generateMipmaps = true;
    T.scissorTest = false;
    names.forEach((n, i) => (U[n].value = T.textures[i]));
  }
  pass(m, t) {
    this.quad.material = m;
    this.r.setRenderTarget(t);
    this.r.render(this.qs, this.qc);
  }
  depth(target, want) {
    const sw = [];
    let any = 0;
    for (const o of this.scene.children) {
      if (!o.isMesh && !o.isGroup) continue;
      o.traverse((q) => {
        if (!q.isMesh) return;
        const G = q.geometry;
        sw.push(q, q.material, q.visible, G, q.isInstancedMesh ? q.count : G.instanceCount);
        if (q.all !== undefined) {
          if (q.isInstancedMesh) q.count = q.all;
          else G.instanceCount = q.all;
        }
        if (q.cast === want && q.visible && q.material.depth && !(q.soft && this.wide > q.soft)) {
          q.material = q.material.depth;
          const far = want === 1 && this.wide >= 46;
          if (q.kit) q.kit.flat = far;
          else if (q.thin && far) q.geometry = q.thin;
          else if (want === 2 && (this.wide >= 46 ? q.low : q.low1)) q.geometry = this.wide >= 46 ? q.low : q.low1;
          any = 1;
        } else q.visible = false;
      });
    }
    if (any || want === 1) {
      this.r.setRenderTarget(target);
      this.r.clear(true, true, false);
      this.r.render(this.scene, this.sc);
    }
    for (let i = 0; i < sw.length; i += 5) {
      const q = sw[i];
      q.material = sw[i + 1];
      q.visible = sw[i + 2];
      q.geometry = sw[i + 3];
      if (q.all !== undefined) {
        if (q.isInstancedMesh) q.count = sw[i + 4];
        else q.geometry.instanceCount = sw[i + 4];
      }
    }
    return any;
  }
  // the shadow picture covers a square around the view and is only drawn again when that square, the sun or something standing changes
  shadows(cam) {
    const big = U.uL.value.x > HALF,
      R = big && cam.dist > 120 ? 170 : cam.dist > 62 ? 92 : cam.dist > 26 ? 46 : 24,
      st = R * 0.25,
      f = cam.focus,
      mid = (!big && R === 92) || (R === 170 && cam.dist > 230);
    let cx = mid ? 0 : Math.round((f.x - Math.sin(cam.yaw) * R * 0.22) / st) * st,
      cz = mid ? 0 : Math.round((f.y - Math.cos(cam.yaw) * R * 0.22) / st) * st;
    const key = R + ',' + cx + ',' + cz;
    const same = key === this.area && !this.stale && !this.skip?.dyn;
    if (!same) {
      this.area = key;
      this.stale = false;
      this.wide = R;
      const s = U.uSun.value,
        c = this.sc;
      c.left = c.bottom = -R;
      c.right = c.top = R;
      if (mid && !big) {
        c.bottom = -R * 0.8;
        c.top = R * 0.8;
      }
      c.position.set(cx + s.x * 220, s.y * 220, cz + s.z * 220);
      c.lookAt(cx, 0, cz);
      c.updateMatrixWorld();
      c.updateProjectionMatrix();
      U.uShM.value.copy(bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
      U.uShMD.value.copy(U.uShM.value);
      this.depth(this.s1, 1);
      U.uSh.value = this.s1.depthTexture;
      this.redraws = (this.redraws || 0) + 1;
    }
    if (same && cam.dist > 18 && (this.odd = !this.odd)) return;
    /* seen from afar the shadows of what moves are drawn in every second picture */ U.uDyn.value = this.skip?.dyn ? 0 : this.depth(this.s2, 2);
    U.uShD.value = this.s2.depthTexture;
  }
  // standing torches; block(l, fill) gives their round shadow
  // sign(l) = a number for all that can stand in its light: while it is the same, the old round shadow stays
  setTorches(list, block, sign) {
    this.all = list.slice().sort((a, b) => b.pr - a.pr);
    this.block = block;
    this.sign = sign;
    this.choose(true);
  }
  // only so many burn for real: those near the view. A torch that stays keeps its place, so only new ones need a new round shadow
  choose(all) {
    const f = this.eyeAt || { x: 0, y: 0 };
    if (!all && (this.all.length <= NS || Math.hypot(f.x - this.at.x, f.y - this.at.y) < 10)) return;
    this.at = { x: f.x, y: f.y };
    let list = this.all;
    if (list.length > NS) {
      const near = U.uL.value.x > HALF ? list.filter((l) => Math.abs(l.x - f.x) < 56 && Math.abs(l.z - f.y) < 56) : list;
      list = near;
      if (near.length > NS) {
        const keep = [];
        for (const l of list)
          if (keep.length < NS && !keep.some((k) => (k.x - l.x) ** 2 + (k.z - l.z) ** 2 < (list.length > NS * 2 ? 30 : 12))) keep.push(l);
        for (const l of list) if (keep.length < NS && !keep.includes(l)) keep.push(l);
        list = keep;
      }
    }
    const old = this.still,
      out = new Array(NS).fill(null),
      id = (l) => (l.id ??= l.x.toFixed(2) + ',' + l.y.toFixed(2) + ',' + l.z.toFixed(2)),
      want = new Set(list),
      by = new Map(list.map((l) => [id(l), l])),
      todo = new Set(this.todo),
      go = (this.todo = []);
    for (const l of list) if (all || l.sg === undefined) l.sg = this.sign?.(l) ?? Math.random();
    old.forEach((l, i) => {
      const n = l && by.get(id(l));
      if (n && want.has(n)) {
        out[i] = n;
        want.delete(n);
        if (n.sg !== l.sg || todo.has(i)) go.push(i);
      }
    });
    this.stillN = (this.stillN || 0) + 1;
    let i = 0;
    for (const l of want) {
      while (out[i]) i++;
      out[i] = l;
      this.todo.push(i);
    }
    this.still = out;
    const L = U.uT.value;
    for (let k = 0; k < NS; k++) if (!out[k]) L[k].set(0, -99, 0, 0);
  }
  polar(max = 1e9) {
    if (!this.todo.length) return;
    const t0 = performance.now();
    for (let n = 0; n < max && this.todo.length && (n < 1 || max > 99 || performance.now() - t0 < 1.5); n++) {
      const i = this.todo.pop();
      if (this.still[i]) this.block(this.still[i], this.pol, i * PN * 4, PN);
    }
    U.uPolar.value.needsUpdate = true;
  }
  // which flames light which patch of ground. The standing ones are listed once and kept until others burn or the view goes on; only the moving ones are entered again
  torches(cam) {
    const T = U.uTime.value,
      L = U.uT.value,
      O = U.uGO.value,
      go = O.x * 4096 + O.y,
      mv = lamps.moving;
    if (this.lit && go === this.lastGO && this.stillN === this.gridN && (this.tn = (this.tn || 0) + 1) & 1) {
      mv.length = 0;
      return;
    }
    const lit = U.uNight.value > 0.03,
      grid = this.grid,
      glow = this.glow,
      cnt = this.cnt;
    if (!lit) {
      if (this.lit) {
        grid.fill(255);
        glow.fill(0);
        U.uGrid.value.needsUpdate = U.uGlow.value.needsUpdate = true;
      }
      this.lit = false;
      mv.length = 0;
      return;
    }
    if (mv.length > NM) {
      const f = cam.focus,
        d = (l) => (l.x - f.x) ** 2 + (l.z - f.y) ** 2 - l.k * 60;
      mv.sort((a, b) => d(a) - d(b));
      mv.length = NM;
    }
    const G = (this.base ??= { grid: new Uint8Array(grid.length), glow: new Uint8Array(glow.length), cnt: new Uint8Array(cnt.length) }),
      S = this.still;
    if (!this.lit || go !== this.lastGO || this.stillN !== this.gridN) {
      this.gridN = this.stillN;
      grid.fill(255);
      cnt.fill(0);
      glow.fill(0);
      for (let i = 0; i < S.length; i++) if (S[i]) this.enter(i, S[i], 1.1);
      G.grid.set(grid);
      G.glow.set(glow);
      G.cnt.set(cnt);
    } else if (this.hadMv || mv.length) {
      grid.set(G.grid);
      glow.set(G.glow);
      cnt.set(G.cnt);
    }
    const flick = (l, i) => {
      const f = 1 + 0.1 * Math.sin(T * 9.1 + i * 2.3) + 0.07 * Math.sin(T * 15.7 + i * 5.1) + 0.05 * Math.sin(T * 3.3 + i);
      L[i].set(l.x, l.y, l.z, 2.2 * l.k * f);
    };
    for (let i = 0; i < S.length; i++) if (S[i]) flick(S[i], i);
    for (let i = 0; i < mv.length; i++) this.enter(NS + i, mv[i], 1.1);
    for (let i = 0; i < mv.length; i++) flick(mv[i], NS + i);
    if (!this.lit || go !== this.lastGO || mv.length || this.hadMv || this.sentN !== this.stillN)
      U.uGrid.value.needsUpdate = U.uGlow.value.needsUpdate = true;
    this.sentN = this.stillN;
    this.lastGO = go;
    this.hadMv = mv.length > 0;
    this.lit = true;
    mv.length = 0;
  }
  enter(i, l, f) {
    const grid = this.grid,
      cnt = this.cnt,
      glow = this.glow,
      L = U.uT.value,
      ox = U.uGO.value.x,
      oz = U.uGO.value.y;
    L[i].set(l.x, l.y, l.z, 2.2 * l.k * f);
    const cx = (l.x - ox + 64) / 2,
      cz = (l.z - oz + 64) / 2,
      far = reach(L[i].w);
    for (let z = Math.max(0, Math.floor(cz - 3.75)); z <= Math.min(63, Math.floor(cz + 3.75)); z++)
      for (let x = Math.max(0, Math.floor(cx - 3.75)); x <= Math.min(63, Math.floor(cx + 3.75)); x++) {
        const dx = Math.max(x - cx, 0, cx - x - 1) * 2,
          dz = Math.max(z - cz, 0, cz - z - 1) * 2;
        if (dx * dx + dz * dz > far) continue;
        const q = z * 64 + x,
          c = cnt[q],
          p = q * 8;
        if (c < 8) {
          grid[p + c] = i;
          cnt[q]++;
        } else {
          const D = (j) => {
            const t = L[j];
            return (t.x - ox + 63 - 2 * x) ** 2 + (t.z - oz + 63 - 2 * z) ** 2 - t.w * 4;
          };
          let w = 0,
            wd = -1e9;
          for (let k = 0; k < 8; k++) {
            const e = D(grid[p + k]);
            if (e > wd) {
              wd = e;
              w = k;
            }
          }
          if (D(i) < wd) grid[p + w] = i;
        }
      }
    const gx = l.x - ox + 64,
      gz = l.z - oz + 64,
      k = 120 * Math.min(1.8, l.k);
    for (let z = Math.max(0, (gz - 6) | 0); z < Math.min(128, gz + 6); z++)
      for (let x = Math.max(0, (gx - 6) | 0); x < Math.min(128, gx + 6); x++) {
        const e = (x + 0.5 - gx) ** 2 + (z + 0.5 - gz) ** 2;
        if (e > 36) continue;
        const q = (z * 128 + x) * 4,
          v = 1 - e / 36;
        glow[q] = Math.min(255, glow[q] + (k * v * v) / (1 + e * 0.35));
      }
  }
  // was the card still at work on the last picture when this one was begun? (asked by Stage.pace)
  busy() {
    this.asks = true;
    return !!this.late;
  }
  draw(rig) {
    if (this.asks) {
      const g = this.gl;
      if (this.fence) {
        this.late = g.clientWaitSync(this.fence, 0, 0) === g.TIMEOUT_EXPIRED;
        g.deleteSync(this.fence);
        this.fence = null;
      }
    }
    const O = U.uGO.value;
    if (U.uL.value.x > HALF) O.set(Math.round(rig.focus.x / 2) * 2, Math.round(rig.focus.y / 2) * 2);
    else O.set(0, 0);
    this.eyeAt = rig.focus;
    this.ages.place(rig);
    if (this.all) this.choose();
    const r = this.r,
      cam = rig.camera,
      X = this.w,
      Y = this.h,
      n = this.now;
    r.info.reset();
    this.scene.matrixWorldAutoUpdate = false;
    this.scene.updateMatrixWorld();
    const T = (k, f) => {
      if (!this.skip?.[k]) f();
    };
    this.boxes = send(r, 4e5);
    this.bake();
    this.polar(10);
    this.torches(rig);
    T('shadow', () => this.shadows(rig));
    T('scene', () => {
      r.setRenderTarget(this.main);
      r.clear();
      r.render(this.scene, cam);
    });
    P.tD.value = this.main.depthTexture;
    P.tC.value = this.main.texture;
    const k0 = Math.tan((cam.fov * Math.PI) / 360);
    P.pj.value.set(k0 * cam.aspect, k0);
    P.iV.value.copy(cam.matrixWorld);
    P.cP.value.copy(cam.position);
    P.ex.value = n.ex;
    P.fog.value = n.fog;
    P.fogS.value = Math.max(45, rig.dist * 1.35);
    P.far.value = Math.max(24, rig.dist);
    P.mist.value = n.mist;
    P.haze.value = n.air;
    P.nf.value.set(cam.near, cam.far);
    const A = this.A,
      BL = this.BL;
    T('ao', () => {
      P.px.value.set(2 / X, 2 / Y);
      this.pass(M.ao, A[0]);
      P.t.value = A[0].texture;
      P.d.value.set(2 / X, 0);
      this.pass(M.aob, A[1]);
      P.t.value = A[1].texture;
      P.d.value.set(0, 2 / Y);
      this.pass(M.aob, A[0]);
    });
    T('mist', () => this.pass(M.vol, this.VO));
    T('bloom', () => {
      P.t.value = this.main.texture;
      P.px.value.set(1 / X, 1 / Y);
      this.pass(M.bright, BL[0]);
      for (const [i, j] of [
        [0, 1],
        [2, 3],
      ])
        for (let q = 0; q < (i ? 2 : 1); q++) {
          const k = 1 + q * 0.7;
          P.t.value = (q ? BL[i] : BL[0]).texture;
          P.d.value.set(k / BL[i].width, 0);
          this.pass(M.blur, BL[j]);
          P.t.value = BL[j].texture;
          P.d.value.set(0, k / BL[i].height);
          this.pass(M.blur, BL[i]);
        }
    });
    P.sel.value = this.selOn || 0;
    if (P.sel.value) {
      r.setRenderTarget(this.sel);
      r.setClearColor(0, 0);
      r.clear();
      r.render(this.selScene, cam);
      r.setClearColor(0, 1);
      P.tS.value = this.sel.texture;
    }
    T('out', () => {
      P.tA.value = A[0].texture;
      P.tV.value = this.VO.texture;
      P.b0.value = BL[0].texture;
      P.b1.value = BL[2].texture;
      P.px.value.set(1 / X, 1 / Y);
      this.pass(M.out, null);
    });
    if (this.over?.visible) {
      r.setRenderTarget(null);
      this.oc ??= new THREE.OrthographicCamera(0, 1, 0, 1, -1, 1);
      this.oc.right = rig.stage.size0.w;
      this.oc.top = 0;
      this.oc.bottom = -rig.stage.size0.h;
      this.oc.left = 0;
      this.oc.updateProjectionMatrix();
      r.render(this.over, this.oc);
    }
    if (this.asks) this.fence = this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  }
}
