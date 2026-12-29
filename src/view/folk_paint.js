// The paint of people: how the skins of folk_mesh.js bend on the graphics chip, and what cloth, mail, steel, hair, skin and faces look like. Baked once: one stack of small pictures.
// folkMat(): the material, with its own light, shadow twin (m.depth) · fabric(): the stack; it paints itself in small steps after the start, fabric().fine(1e9) does all at once
// Numbers of one man (40): iA place, yaw · iB size, seed, width, head turn · iC hips and knees; the whole part is the angle, the rest is the tilt of the foot · iD / iE left / right arm: forward, out, elbow, tool
//   iF lean, twist, nod, drop · iG fall, its way, cloak, turn of what the left hand holds · iT colour 1, bits · iU colour 2, sign · iV hip roll, twist of the left and right upper arm, turn of what the right hand holds
// bits: 1 2 hide what the left / right hand holds, 4 no cloak, 8 astride, 16..496 the thing carried, 512 / 1024 yours / theirs in a fight, 2048 he draws the string, 4096 townsman, 8192 hands closed
import * as THREE from 'three';
import { U, DECL, LIGHT, SKY } from './gl.js';
import { signAtlas } from './fx.js';
import { J0 } from './folk_mesh.js';
import { REEL } from './reel.js';
const F = (v) => v.toFixed(4),
  clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  mix = (a, b, t) => a + (b - a) * t,
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  S = 256,
  LAYERS = 12;
// ---- pictures
const hash = (x, y, s) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 2147483647 - s * 97);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const vn = (x, y, px, py, s) => {
  const X = Math.floor(x),
    Y = Math.floor(y);
  let u = x - X,
    v = y - Y;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const a = ((X % px) + px) % px,
    b = (a + 1) % px,
    c = ((Y % py) + py) % py,
    d = (c + 1) % py;
  return mix(mix(hash(a, c, s), hash(b, c, s), u), mix(hash(a, d, s), hash(b, d, s), u), v);
};
const fb = (x, y, fx, fy, s, o = 3) => {
  let v = 0,
    a = 0.5,
    t = 0;
  for (let i = 0; i < o; i++) {
    v += a * vn(x * fx, y * fy, fx, fy, s + i * 7);
    t += a;
    a *= 0.5;
    fx *= 2;
    fy *= 2;
  }
  return v / t;
};
const ridge = (v) => 1 - Math.abs(v * 2 - 1),
  G = (x, s) => Math.exp((-x * x) / (s * s));
// height, brightness, fourth channel for a spot x, y of 0..1; k = how steep
const CLOTHS = [
  {
    k: 2.2,
    f: (x, y) => {
      const a = Math.sin((x * 64 + y * 64) * 6.2832) * 0.5 + 0.5,
        n = fb(x, y, 24, 24, 3, 3);
      return [a * 0.35 + n * 0.8, 0.8 + 0.34 * fb(x, y, 5, 5, 11, 3) + 0.1 * (a - 0.5), n];
    },
  }, // 0 wool
  {
    k: 5.5,
    f: (x, y) => {
      const w = 0.16 * (fb(x, y, 3, 2, 21, 2) - 0.5),
        n = x + w + 0.05 * Math.sin(y * 6.2832);
      let h = 0.62 * Math.pow(ridge(vn(n * 7, y * 1.0, 7, 1, 22)), 1.3) + 0.38 * Math.pow(ridge(vn(n * 13 + 0.3, y * 2, 13, 2, 23)), 1.4);
      return [h, 0.58 + 0.55 * h, h];
    },
  }, // 1 hanging folds
  {
    k: 4.2,
    f: (x, y) => {
      const w = fb(x, y, 3, 3, 31, 2) - 0.5,
        h =
          0.6 * Math.pow(ridge(vn(x * 2 + w, y * 7 + w * 2.2 + Math.sin(x * 6.2832) * 0.55, 2, 7, 32)), 1.5) +
          0.4 * Math.pow(ridge(vn(x * 4 + 0.4, y * 11 + w * 3, 4, 11, 33)), 1.6);
      return [h, 0.62 + 0.5 * h, h];
    },
  }, // 2 crumpled
  {
    k: 5.0,
    f: (x, y) => {
      let h = 0;
      const X = x * 20,
        Y = y * 20;
      for (const [o, p] of [
        [0, 0],
        [0.5, 0.5],
      ]) {
        const u = X + o - Math.floor(X + o) - 0.5,
          v = Y + p - Math.floor(Y + p) - 0.5,
          r = Math.hypot(u, v * 1.15);
        h = Math.max(h, G(r - 0.4, 0.12) * (0.72 + 0.28 * (o ? Math.sign(v) * v * 2 : 1 - Math.abs(v))));
      }
      return [h, 0.22 + 0.95 * h, h];
    },
  }, // 3 mail
  {
    k: 2.6,
    f: (x, y) => {
      let a = 9,
        b = 9;
      const X = x * 26,
        Y = y * 26,
        i0 = Math.floor(X),
        j0 = Math.floor(Y);
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++) {
          const p = (i0 + i + 26) % 26,
            q = (j0 + j + 26) % 26,
            d = Math.hypot(i0 + i + hash(p, q, 41) - X, j0 + j + hash(p, q, 42) - Y);
          if (d < a) {
            b = a;
            a = d;
          } else if (d < b) b = d;
        }
      const cr = ridge(fb(x, y, 3, 3, 43, 3));
      return [
        Math.min(1, (b - a) * 2.2) * 0.5 + 0.4 * (1 - Math.pow(cr, 12)),
        0.72 + 0.32 * fb(x, y, 6, 6, 44, 3) + 0.12 * Math.min(1, (b - a) * 2) - 0.18 * Math.pow(cr, 14),
        Math.pow(cr, 10),
      ];
    },
  }, // 4 leather
  {
    k: 1.1,
    f: (x, y) => {
      const d = fb(x, y, 7, 7, 51, 2),
        s = Math.pow(vn(x * 3 + y * 2, y * 90 + x * 31, 3, 90, 52), 8) * 0.5 + Math.pow(vn(x * 80 + y * 17, y * 4, 80, 4, 53), 9) * 0.4;
      return [d * 1.1 - s * 0.4, 0.78 + 0.34 * fb(x, y, 6, 6, 54, 4) + s * 0.5, fb(x, y, 9, 9, 55, 4)];
    },
  }, // 5 steel
  {
    k: 3.0,
    f: (x, y) => {
      const w = 0.03 * Math.sin(y * 6.2832 * 2 + x * 20),
        h = 0.55 * vn((x + w) * 44, y * 2, 44, 2, 61) + 0.45 * vn((x + w) * 90, y * 3, 90, 3, 62);
      return [h, 0.5 + 0.8 * h, h];
    },
  }, // 6 hair
  {
    k: 4.0,
    f: (x, y) => {
      const w = fb(x, y, 5, 5, 71, 2) - 0.5,
        h = 0.6 * vn((x + w * 0.09) * 30, y * 6 + w * 2, 30, 6, 72) + 0.4 * vn((x + w * 0.05) * 60, y * 13, 60, 13, 73);
      return [h, 0.42 + 0.95 * h, h];
    },
  },
]; // 7 fur
// the three pictures of a face lie flat over its front: x in body measure, h from chin to crown. 8: creases, red, brows, lips · 9: white of the eye, iris, lids, wrinkles · 10: beard shadow, freckles, warm shade, -
const almond = (x, h, cx, w, hh) => {
  const u = (x - cx) / w;
  return Math.abs(u) >= 1 ? -1 : hh * Math.pow(1 - u * u, 0.75) - Math.abs(h - 0.496 - 0.01 * u * Math.sign(cx));
};
const face = (l, X, Y) => {
  const x = (X - 0.5) * 0.09,
    h = (Y - 0.0454) * 1.1,
    a = Math.abs(x),
    n = fb(X, Y, 12, 12, 81, 3),
    P = (c, s) => G(a - c, s);
  if (l === 8) {
    let cr = 1;
    cr -= 0.42 * P(0.0062, 0.0016) * G(h - 0.308, 0.008);
    cr -= 0.16 * P(0.0052 + (0.36 - h) * 0.02, 0.0016) * G(h - 0.34, 0.03);
    cr -= 0.62 * G(h - 0.19 + ((0.3 * x * x) / 0.0004) * 0.012, 0.0052) * ss(0.0125, 0.01, a);
    cr -= 0.2 * P(0.0112 + (0.3 - h) * 0.045, 0.0014) * ss(0.17, 0.22, h) * ss(0.33, 0.27, h);
    cr -= 0.16 * G(h - 0.135, 0.012) * G(x, 0.006);
    cr -= 0.22 * P(0.0148, 0.007) * G(h - 0.545, 0.016);
    cr -= 0.1 * P(0.0095, 0.003) * G(h - 0.5, 0.03);
    cr -= 0.1 * (n - 0.5);
    const red =
        0.62 * P(0.021, 0.0095) * G(h - 0.36, 0.08) +
        0.28 * G(x, 0.006) * G(h - 0.345, 0.03) +
        0.25 * G(h - 0.1, 0.05) * G(x, 0.012) +
        0.2 * G(h - 0.75, 0.12) +
        0.25 * (n - 0.5),
      up = ss(0.0118, 0.0088, a) * G(h - 0.207 - 0.006 * G(a - 0.003, 0.002), 0.013),
      lo = ss(0.0105, 0.0075, a) * G(h - 0.17, 0.014),
      lip = Math.min(1, (up + lo) * 1.15);
    const bx = (a - 0.0148) / 0.0105,
      br =
        Math.abs(bx) < 1.1
          ? ss(1.08, 0.75, Math.abs(bx)) *
            G(h - 0.578 + 0.018 * bx * bx - 0.012 * bx, 0.0125 * (1.1 - 0.35 * bx)) *
            (0.72 + 0.5 * vn(X * 150, Y * 60 + X * 90, 150, 60, 82))
          : 0;
    return [cr, clamp(red, 0, 1), clamp(br * 1.25, 0, 1), lip];
  }
  if (l === 9) {
    const s = x < 0 ? -1 : 1,
      m = almond(x, h, s * 0.0152, 0.0066, 0.03),
      d = Math.hypot(x - s * 0.0152, (h - 0.498) * 0.1085);
    const lid = Math.max(G(m, 0.005) * (h > 0.49 ? 1 : 0.35) * ss(0.0085, 0.006, Math.abs(a - 0.0152)), 0),
      wr = Math.max(
        0.8 * P(0.0235, 0.003) * G(((h - 0.49) * 40 - Math.round((h - 0.49) * 40)) / 1, 0.22) * G(h - 0.49, 0.035),
        0.55 * ss(0.62, 0.66, h) * ss(0.8, 0.74, h) * ss(0.024, 0.012, a) * G(h * 26 - Math.floor(h * 26) - 0.5, 0.16),
        0.8 * P(0.0118 + (0.3 - h) * 0.05, 0.0013) * ss(0.12, 0.2, h) * ss(0.34, 0.28, h),
        0.5 * P(0.015, 0.007) * G(h - 0.44, 0.008),
      );
    return [m > 0 ? ss(0, 0.006, m) : 0, m > 0 ? ss(0.0031, 0.0026, d) * ss(0, 0.004, m) : 0, clamp(lid, 0, 1), clamp(wr, 0, 1)];
  }
  const edge = a < 0.008 ? 0.15 : 0.15 + 0.3 * ss(0.008, 0.03, a),
    be =
      ss(edge + 0.04, edge - 0.05, h) * (1 - 0.75 * ss(0.0105, 0.0085, a) * G(h - 0.188, 0.028)) + 0.75 * G(h - 0.248, 0.016) * ss(0.0135, 0.0095, a);
  return [
    clamp(be, 0, 1) * (0.6 + 0.8 * vn(X * 180, Y * 180, 180, 180, 83)),
    Math.pow(vn(X * 70, Y * 70, 70, 70, 84), 6) * P(0.012, 0.014) * G(h - 0.38, 0.09),
    n,
    0,
  ];
};
let tex = null;
export function fabric() {
  if (tex) return tex;
  const d = new Uint8Array(S * S * 4 * LAYERS).fill(128);
  for (let i = 0; i < S * S; i++) {
    const o = 8 * S * S * 4 + i * 4;
    d[o] = 255;
    d[o + 1] = d[o + 2] = d[o + 3] = 0;
    d.fill(0, o + S * S * 4, o + S * S * 4 + 4);
    d.fill(0, o + S * S * 8, o + S * S * 8 + 4);
  }
  const t = (tex = new THREE.DataArrayTexture(d, S, S, LAYERS));
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  const go = (function* () {
    const A = new Float32Array(S * S * 3);
    for (let l = 0; l < CLOTHS.length; l++) {
      const { f, k } = CLOTHS[l];
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          const r = f((x + 0.5) / S, (y + 0.5) / S),
            i = (y * S + x) * 3;
          A[i] = r[0];
          A[i + 1] = r[1];
          A[i + 2] = r[2];
        }
        if (y % 8 === 7) yield;
      }
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          const h = (X, Y) => A[(((Y + S) % S) * S + ((X + S) % S)) * 3],
            o = (l * S * S + y * S + x) * 4,
            nx = (h(x - 1, y) - h(x + 1, y)) * k,
            ny = (h(x, y - 1) - h(x, y + 1)) * k,
            q = 1 / Math.hypot(nx, ny, 1);
          d[o] = 127.5 + 127 * nx * q;
          d[o + 1] = 127.5 + 127 * ny * q;
          d[o + 2] = clamp(A[(y * S + x) * 3 + 1] * 128, 0, 255);
          d[o + 3] = clamp(A[(y * S + x) * 3 + 2] * 255, 0, 255);
        }
        if (y % 32 === 31) yield;
      }
    }
    for (let l = 8; l < 11; l++)
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          const r = face(l, (x + 0.5) / S, (y + 0.5) / S),
            o = (l * S * S + y * S + x) * 4;
          for (let k = 0; k < 4; k++) d[o + k] = clamp(r[k], 0, 1) * 255;
        }
        if (y % 8 === 7) yield;
      }
  })();
  let on = true;
  t.fine = (ms) => {
    const t0 = performance.now();
    while (on && performance.now() - t0 < ms)
      if (go.next().done) {
        on = false;
        t.needsUpdate = true;
      }
    return on;
  };
  const run = () => {
    if (on && t.fine(5)) setTimeout(run, 24);
  };
  setTimeout(run, 60);
  return t;
}

// ---- the bending
const turn = `void rx(inout vec3 p,inout vec3 n,vec3 o,float a){ float c=cos(a),s=sin(a); p-=o; p.yz=vec2(c*p.y-s*p.z,s*p.y+c*p.z); n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z); p+=o; }
void rz(inout vec3 p,inout vec3 n,vec3 o,float a){ float c=cos(a),s=sin(a); p-=o; p.xy=vec2(c*p.x-s*p.y,s*p.x+c*p.y); n.xy=vec2(c*n.x-s*n.y,s*n.x+c*n.y); p+=o; }
void ry(inout vec3 p,inout vec3 n,vec3 o,float a){ float c=cos(a),s=sin(a); p-=o; p.xz=vec2(c*p.x+s*p.z,-s*p.x+c*p.z); n.xz=vec2(c*n.x+s*n.z,-s*n.x+c*n.z); p+=o; }`;
// a man of a crowd: his joints come from the reel (man_reel.js has the rows), the rest from the eight fours of reel.js. A blow bends him the way hurt() in folk_move.js does
const FETCH = `void fetch(){ int L=int(aux.x+.5); float ph=mix(aM.y,aM.z,uMix); vec3 at=mix(aP0.xyz,aP1.xyz,uMix); float D=distance(at,uEyeT.xyz),gf=smoothstep(5.,19.,D),big=bigger(at); at.y+=aN.w*big; bool town=(int(aT.w+.5)&4096)!=0;
  vec4 X=take(1.),V=take(6.),G0=take(5.); int f=int(reelBits(aM.x+5.,ph)+.5);
  iA=vec4(at,mix(aP0.w,aP1.w,uMix)); iB=vec4(aS.x*big*(1.+.06*gf),aS.y,aS.z*(1.+(town?.17:.13)*gf),X.z); iF=take(4.); iG=vec4(G0.x,aS.w,X.w,G0.y); iV=vec4(V.xyz,G0.z); iC=vec4(0.); iD=vec4(0.); iE=vec4(0.);
  if(L==0||L==4||L==5||L==13) iC=take(0.); if(L==2||L==10) iD=take(2.); if(L==3||L==11||L==10) iE=take(3.);
  float h=mix(aV.x,aV.y,uMix); if(h>.01){ float c=cos(aV.z),s=sin(aV.z); iF.xyz+=h*vec3(.42*c,.45*s,.3*c); iC+=h*vec4(c<0.?.3:-.1,-.28,.35,.3); iG.z+=.5*h; if(aV.w>.5){ iD.xz+=h*vec2(.38,.45); iG.w-=.45*h; } else { iD.xy+=h*vec2(.7,.5); iE.y+=.3*h; } }
  iC=floor(iC*2048.)+.5+clamp(X.xyxy*.25,-.48,.48); iT=vec4(aT.rgb,aT.w+float((f&15)+((f&16)!=0?2048:0)+((f&32)!=0?8192:0))+floor(gf*15.+.5)*32768.); iU=aU; }`;
const VS = `${DECL}
#ifdef REEL
${REEL}
in vec4 cm,aux,wt; vec4 iA,iB,iC,iD,iE,iF,iG,iT,iU,iV;
#else
in vec4 cm,aux,wt,iA,iB,iC,iD,iE,iF,iG,iT,iU,iV;
#endif
out vec3 vW,vN,vC,vK; out vec4 vH; out vec2 vUv; flat out vec4 vF; flat out vec3 vG;
${turn}
const float SX=${F(J0.sx)},SH=${F(J0.sh)},EX=${F(J0.ex)},EL=${F(J0.el)},GX=${F(J0.gx)},GY=${F(J0.gy)},GZ=${F(J0.gz)},HX=${F(J0.hx)},HP=${F(J0.hip)},KN=${F(J0.knee)},AN=${F(J0.ankle)};
// an arm from its rest: elbow, turn of the upper arm, forward, out. e, w: how far this corner follows the elbow and the shoulder
void arm(inout vec3 p,inout vec3 n,float s,vec4 a,float tw,float e,float w){ vec3 sh=vec3(s*SX,SH,0.),el=vec3(s*EX,EL,-.002); rx(p,n,el,-a.z*e); ry(p,n,vec3(s*(SX+EX)*.5,0.,-.001),tw*w*smoothstep(SH,EL,p.y)); rx(p,n,sh,-a.x*w); rz(p,n,sh,s*a.y*w); }
#ifdef REEL
${FETCH}
#endif
void main(){
#ifdef REEL
  fetch();
#endif
  vec3 p=position,n=normal; int L=int(aux.x+.5),R=int(aux.y+.5),O=int(aux.z+.5),I0=int(iT.w+.5),FL=I0&15,I=(I0>>4)&31; float sd=iB.y,v1=fract(sd*7.31),v2=fract(sd*13.7),v3=fract(sd*5.17); bool folk=(I0&4096)!=0; float old=(I0&16384)!=0?0.:folk?smoothstep(.76,.90,fract(sd*29.7)):.35*smoothstep(.80,.95,fract(sd*29.7)), stout=(I0&16384)!=0?0.:folk?smoothstep(.55,.95,fract(sd*17.3)):.35*smoothstep(.6,.95,fract(sd*17.3));
  float v4=fract(sd*3.77+.13),v5=fract(sd*9.41+.37); int b4=int(v4*8.),b5=int(v5*8.); bool gone=(O>10&&O<40&&O-10!=I)||(O>=64&&O<128&&(b4<((O-64)>>3)||b4>((O-64)&7)))||(O>=128&&(b5<((O-128)>>3)||b5>((O-128)&7)))||(O==40&&!(I==2||I==3||I==7||I==9))||(O==1&&v1<.5)||(O==2&&v1>=.5)||(O==3&&v2<.5)||(O==4&&v2>=.5)||(O==5&&v3<.5)||(O==6&&v3>=.5)||(O==7&&old<.5)||(O==8&&old>=.5)||(L==10&&(FL&1)!=0)||(L==11&&(FL&2)!=0)||(L==13&&(FL&4)!=0);
  if(gone){ gl_Position=vec4(2.,2.,2.,0.); return; }
  vH=vec4(p,0.); vUv=uv; vec3 C=cm.rgb*cm.rgb; float M=floor(cm.a*255.+.5); vF=vec4(M,sd,-1.,float((I0>>9)&3)); vG=vec3(0.); vK=vec3(aux.w/255.,old,0.);
#ifndef DEPTH
  vec3 c1=iT.rgb*(folk?.92+.35*v2:1.02+.18*v2); if(folk){ int dy=int(fract(sd*41.3)*8.); vec3 d=dy==0?vec3(.46,.085,.05):dy==1?vec3(.58,.39,.095):dy==2?vec3(.10,.20,.42):dy==3?vec3(.15,.27,.085):dy==4?vec3(.62,.54,.40):dy==5?vec3(.42,.19,.075):dy==6?vec3(.27,.38,.50):vec3(.44,.20,.18); c1=mix(c1,d*(.85+.3*v2),.62); } { float g=dot(c1,vec3(.3,.5,.2)); c1=mix(c1,mix(vec3(g),vec3(.16,.095,.05),.55),iU.w>7.5?.25*smoothstep(.55,.95,fract(sd*29.7)):folk?.04*v1:.08*v1); }
  if(R==1) C*=c1; else if(R==2) C*=iU.rgb; else if(R==3) C*=mix(mix(vec3(.60,.340,.225),vec3(.50,.265,.160),v2),vec3(.30,.150,.085),smoothstep(.55,1.,v1)); else if(R==4){ vec3 h=v2<.28?vec3(.030,.021,.016):v2<.60?vec3(.095,.050,.024):v2<.80?vec3(.20,.100,.040):v2<.93?vec3(.34,.225,.105):vec3(.27,.085,.028); C*=mix(h,vec3(.42,.41,.39)*(.75+.4*v1),smoothstep(.25,.9,old)); } else if(R==5) C*=folk?mix(mix(vec3(.24,.165,.10),vec3(.50,.42,.29),v1),mix(c1,vec3(.16,.22,.32),v3),.35):mix(mix(vec3(.13,.095,.062),vec3(.27,.225,.16),v1),mix(c1,vec3(.075,.095,.13),v3),.30)*1.15; else if(R==6){ C=c1*C.r; vG=iU.rgb; vF.z=iU.w; }
  vC=C;
#endif
  bool left=L==2||L==10,right=L==3||L==11; vec4 a; float s=left?1.:-1.,tw=left?iV.y:iV.z; a=left?iD:iE;
  if(L==1){ if(cm.b>.995) vH.w=1.; // face and head
    float k=v3-.5,j=v1-.5; p.z+=wt.y*(k*.0060+old*.0014); p.y-=wt.y*(k*.004+old*.002); p.x*=1.+wt.z*(j*.40); p.x*=1.+(v2-.5)*.13; p.y+=(p.y-.746)*(v4-.5)*.11; p.y-=wt.z*(v2-.5)*.006; p.x*=1.+wt.w*(stout*.17-old*.06+(v5-.5)*.09); { float hs=1.+.105*float((I0>>15)&15)/15.; p=vec3(0.,.700,-.004)+(p-vec3(0.,.700,-.004))*hs; } p.z-=wt.w*old*.0015; float w=wt.x; rx(p,n,vec3(0.,.690,-.004),iF.z*.65*w); ry(p,n,vec3(0.,0.,-.004),iB.w*w); rx(p,n,vec3(0.,.655,-.004),iF.z*.35*w+old*.10*w); }
  else if(L==4||L==5){ float i=L==4?1.:-1.,x=i*HX; vec2 c=L==4?iC.xz:iC.yw; vec2 q=floor(c),t=(c-q-.5)*4.; float h=q.x/2048.,k=q.y/2048.; rx(p,n,vec3(x,AN,-.004),clamp((t.x+h-k)*wt.z,-1.1,1.1)*wt.z); rx(p,n,vec3(x,KN,.0),k*wt.x); rx(p,n,vec3(x,HP,0.),-h*wt.y); if((FL&8)!=0) rz(p,n,vec3(x,HP,0.),i*.40); else rz(p,n,vec3(x,HP,0.),i*(.030+.05*fract(sd*3.3))); }
  else if(L==0){ // cloth over the thighs: in front it goes with the leg that is forward, behind with the one that is back
    float w=wt.x; vec4 q=floor(iC)/2048.; if(w>0.){ float side=smoothstep(-.055,.055,p.x),ah=mix(q.y,q.x,side),ak=mix(q.w,q.z,side),fr=smoothstep(-.05,.05,p.z); float hi=max(q.x,q.y),lo=min(q.x,q.y); float h=mix(min(mix(ah,lo,.45),.10+.5*max(lo,0.)),max(mix(ah,hi,.50),-.06),fr),k=mix(mix(ak,max(q.z,q.w),.35)*.55,min(q.z,q.w),fr); float sit=smoothstep(.7,1.2,lo); k=mix(k,max(q.z,q.w),sit); vec3 kn=vec3(p.x,KN,p.z*.35);
      if(p.y<KN+.05) rx(p,n,kn,k*smoothstep(KN+.05,KN-.07,p.y)); float hh=h*mix(.86,1.,sit)*w; rx(p,n,vec3(p.x,HP,0.),-hh); if((FL&8)!=0) rz(p,n,vec3((side*2.-1.)*HX,HP,0.),(side*2.-1.)*.40*w); float wy=w*(1.-sit)*smoothstep(.36,.05,vH.y); p.z+=wy*(-.010*iG.z+.006*(.4+uWet+iG.z)*sin(uTime*2.6+sd*30.+p.x*22.)); p.x+=wy*.004*sin(uTime*2.1+sd*17.+vH.y*30.); }
    float be=stout*(.020*exp(-pow((vH.y-.50)/.075,2.))); p.z+=be*smoothstep(-.02,.06,vH.z)*1.1; p.x*=1.+stout*.10*smoothstep(.60,.48,vH.y)*(1.-.5*w); vH.w=.35*w; }
  if(L==0||L==13||L==14||L==1||left||right){
    if(left||right){ float e=wt.x,w=wt.y; if(L>=10){ vec3 dn=vec3(0.,1.,0.),h=vec3(s*GX,GY,GZ); arm(h,dn,s,a,tw,1.,1.); float hold=wt.z; p-=vec3(s*GX,GY,GZ); if(left) ry(p,n,vec3(0.),iG.w); rx(p,n,vec3(0.),a.w); if(right) ry(p,n,vec3(0.),iV.w); vec3 wz=vec3(iB.z,1.,iB.z); p+=h*wz; if(left&&hold>.0&&(I0&2048)!=0){ vec3 r=vec3(-GX,GY,GZ); arm(r,dn,-1.,iE,iV.z,1.,1.); r*=wz; p=mix(p,r,step(.5,hold)); } }
      else { if(wt.z>0.) rz(p,n,vec3(s*(EX+.014),.352,0.),-s*wt.z*((I0&8192)!=0?2.35:.42+.3*v3)); vH.w=e*(1.-e)*4.*clamp(a.z,0.,1.6)*.6; arm(p,n,s,a,tw,e,w); } }
    else if(L==13){ float k=wt.x; float fl=iG.z*k*(1.+.22*sin(uTime*3.1+sd*30.+vH.x*14.)); rx(p,n,vec3(0.,.655,-.05),fl); p.z-=.012*k*sin(uTime*2.3+sd*20.+vH.x*26.); p.x+=.008*k*sin(uTime*1.7+sd*11.+vH.y*12.); vec2 q=floor(iC.xy)/2048.; float bk=max(0.,-min(q.x,q.y)); p.z-=bk*.16*k*k*step(vH.y,.45); }
    float lw=L==0?smoothstep(.36,.60,vH.y):1.,yw=L==0?smoothstep(.40,.60,vH.y):1.; float up=L==0?1.-smoothstep(.47,.62,vH.y):0.; if(L==0) rz(p,n,vec3(0.,.44,0.),iV.x*up*smoothstep(.10,.40,vH.y)); else rz(p,n,vec3(0.,.46,0.),0.); rz(p,n,vec3(0.,.46,0.),-iV.x*.45*(1.-up)); rx(p,n,vec3(0.,.40,0.),iF.x*lw+old*.10*smoothstep(.45,.62,vH.y)); ry(p,n,vec3(0.),iF.y*yw); }
  float wd=mix(iB.z,1.,L==1?.75:L>=10&&L<12?1.:0.); p.xz*=wd; p.x+=iV.x*.060*smoothstep(.0,.42,vH.y); p.y-=iF.w; p*=iB.x; n=normalize(n);
  if(iG.x!=0.){ vec3 z=vec3(0.); ry(p,n,z,-iG.y); rx(p,n,vec3(0.,.02,0.),iG.x); ry(p,n,z,iG.y); p.y+=.062*abs(sin(iG.x)); }
  ry(p,n,vec3(0.),iA.w); p+=iA.xyz; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=n; vK.z=wt.x; gl_Position=projectionMatrix*viewMatrix*w; }`;

const FS = `${DECL}
#ifdef DEPTH
void main(){}
#else
uniform sampler2D uMark; uniform sampler2DArray uFab;
in vec3 vW,vN,vC,vK; in vec4 vH; in vec2 vUv; flat in vec4 vF; flat in vec3 vG; out vec4 o;
${SKY} ${LIGHT}
vec3 bendN(vec3 N,vec2 b,vec2 uv,float k){ vec3 q0=dFdx(vW),q1=dFdy(vW); vec2 s0=dFdx(uv),s1=dFdy(uv); vec3 a=cross(q1,N),c=cross(N,q0),T=a*s0.x+c*s1.x,B=a*s0.y+c*s1.y; float d=max(dot(T,T),dot(B,B)); return d>0.?normalize(N+(T*b.x+B*b.y)*inversesqrt(d)*k):N; }
void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 a=vC,em=vec3(0.),V=normalize(cameraPosition-vW); int m=int(vF.x+.5); float sd=vF.y,gloss=0.,wrap=.16,trans=0.,sheen=0.,met=0.,D=distance(cameraPosition,vW),near=1.-smoothstep(11.,34.,D),ao=vK.x,old=vK.y; 
  if(vF.z>-.5){ vec2 u=vUv; float b=min(min(u.x,1.-u.x),min(u.y,1.-u.y)); vec2 s=(u-.5)*1.02+.5; float cell=vF.z; vec2 g=(vec2(mod(cell,4.),floor(cell/4.+.01))+clamp(s,.01,.99))*.25; float k=texture(uMark,g).a; a=mix(a,vG,max(smoothstep(.35,.65,k),1.-smoothstep(.034,.046,b))); a=max(vec3(0.),mix(vec3(dot(a,vec3(.3,.5,.2))),a,1.12))*1.42; }
  float br=texture(uNa,vH.zy*vec2(.9,.55)+vH.x*.7+sd*7.).r;
  if(m==8||m==13){ // skin
    a*=.93+.14*br; wrap=.34; gloss=.10; vec4 f=vec4(1.,0.,0.,0.); float eye=0.;
    if(m==8){ f=texture(uFab,vec3(vUv,8.)); vec4 e=texture(uFab,vec3(vUv,9.)),g=texture(uFab,vec3(vUv,10.)); bool man=vH.w>.5; float cr=1.-(1.-f.r)*1.0; a=mix(a,a*vec3(1.16,.70,.62),f.g*(.55+.35*fract(sd*11.3))); a=mix(a,a*(man?vec3(.88,.52,.48):vec3(.90,.40,.40)),f.a*(man?.45:.62)); vec3 hr=mix(fract(sd*13.7)<.6?vec3(.035,.022,.015):vec3(.14,.075,.035),vec3(.36,.35,.33),old); a=mix(a,mix(a*.62,hr,.45),clamp(g.r*(vF.w>.5||fract(sd*7.7)>.4?.55:.12),0.,1.)*vH.w); a=mix(a,hr,f.b*(man?.80:.34)); a*=1.-.30*g.g*fract(sd*19.1)*2.; { float un=exp(-pow(vH.x/.013,2.)-pow((vH.y-.7225)/.0085,2.))*step(0.,vH.z); N=normalize(N+vec3(0.,.95*un*max(0.,.35-N.y),0.)); } a*=mix(1.,1.-.42*e.a,old); a*=cr;
      float bl=smoothstep(.985,.995,sin(uTime*.9+sd*50.)*.5+.5); float w=e.r*(1.-bl); vec3 ic=fract(sd*23.1)<.5?vec3(.055,.030,.015):fract(sd*23.1)<.8?vec3(.045,.075,.10):vec3(.045,.055,.026); float dx=abs(vH.x)-.0152,dy=(vH.y-.746); float pu=smoothstep(.0014,.0009,length(vec2(dx,dy))); a=mix(a,mix(vec3(.36,.33,.30),mix(ic,vec3(.008),pu),e.g),w); a=mix(a,vec3(.030,.018,.014),e.b*(.62+.3*bl)); eye=w; gloss=mix(gloss,.0,w); em+=w*e.g*smoothstep(.0010,.0004,length(vec2(dx-.0009,dy-.0011)))*(uSkyA+uSunC*.25)*.55; }
    float tl=dot(N,uSun); a*=mix(vec3(1.),vec3(1.20,.88,.80),smoothstep(.35,-.05,abs(tl-.05))*.6); trans=vUv.x>60.?.55:0.; }
  else if(m==9){ met=1.; vec4 s=texture(uFab,vec3(vUv*4.,5.)); if(near>.01) N=bendN(N,s.rg*2.-1.,vUv,near*.45); a*=mix(1.,s.b*1.15,.55); float ru=smoothstep(.62,.80,s.a+(1.-ao)*.35)*.55; a=mix(a,vec3(.115,.060,.032),ru*.6); gloss=.62*(1.-ru); }
  else if(m==11){ met=.55; vec2 q=vec2(vUv.x<0.?0.:mod(vUv.x,32.),vUv.y)*5.2; float mk=1.-smoothstep(3.5,13.,D); vec4 s=texture(uFab,vec3(q,3.)); if(mk>.01) N=bendN(N,s.rg*2.-1.,q,mk*.85); a*=mix(.62,s.b*.95,mk); a*=.80+.45*br; gloss=.34; }
  else if(m==2||m==10){ vec4 s=texture(uFab,vec3(vUv*vec2(m==2?5.:7.,m==2?4.:7.),m==2?6.:7.)); if(near>.01) N=bendN(N,s.rg*2.-1.,vUv,near*.75); a*=mix(1.,s.b*1.12,.35+.45*near); if(m==2){ float st=texture(uNa,vec2(vUv.x*19.+sd*3.,vUv.y*1.1)).r,lk=texture(uNa,vec2(vUv.x*5.3+sd*5.,vUv.y*.6)).r; a*=mix(1.,.45+1.15*st,.75*near)*(.72+.56*lk); a=mix(a,a*vec3(1.35,1.12,.85),smoothstep(.55,.8,lk)*.5); } gloss=m==2?.03:.03; wrap=.25; sheen=.35; }
  else if(m==14){ vec4 p=texture(uPaint,vec3(vUv*.5,1.)); a*=mix(1.,p.b*2.,.8); if(near>.01) N=bendN(N,p.rg*2.-1.,vUv,near*.6); trans=.15; }
  else if(m==1||m==12){ vec4 p=texture(uPaint,vec3(vUv/pTile[m],float(m-1))); a*=mix(1.,p.b*2.,.8); if(near>.01) N=bendN(N,p.rg*2.-1.,vUv,near*.7); gloss=.10; }
  else if(m==7) em+=a*(.55+1.6*uNight); // the light on the clothes of the last ages
  else if(m>=3){ // cloth and leather
    float st=vUv.x<0.?0.:floor(vUv.x/32.); vec2 u=vec2(vUv.x-st*32.,vUv.y); if(near>.01||st>.5){ vec4 w=texture(uFab,vec3(u*(m==5?15.:m==3?16.:12.),m==5?4.:0.)); a*=mix(1.,w.b,.75); if(near>.01) N=bendN(N,w.rg*2.-1.,u,near*(m==5?.30:.28));
      if(st>.5){ vec2 q=st<1.5?u*vec2(2.6,1.15)+vec2(sd*7.,sd*3.):u*vec2(3.1,3.9)+sd*5.; q.x+=st<1.5?.05*sin(uTime*1.6+sd*40.+vH.y*7.)*vH.w*2.:0.; vec4 f=texture(uFab,vec3(q,st)); float k=(st<1.5?.46+.54*smoothstep(.50,.22,vH.y)+.45*exp(-pow((vH.y-.515)/.035,2.)):.45+min(vH.w,1.))*(m==5?.5:m==4?.45:1.); float fk=1.-smoothstep(20.,60.,D)*.6; a*=mix(1.,.50+f.b*.76,clamp(k,0.,1.)*.80*fk); N=bendN(N,f.rg*2.-1.,q,k*.85*fk); } }
    if(m==4){ float q=u.x*52.; float c=abs(fract(q)-.5)*2.; a*=mix(1.,.62+.42*smoothstep(1.,.55,c),near); vec3 T=normalize(cross(vec3(0.,1.,0.),N)+1e-4); N=normalize(N+T*(fract(q)-.5)*-1.0*near); }
    a*=.80+.40*br; if(m==5){ gloss=.24; sheen=.05; } else { sheen=m==3?.22:.5; trans=m==3?.22:.05; wrap=.20; }
    float mud=smoothstep(.17,.02,vH.y+.06*(br-.5)); a=mix(a,vec3(.080,.058,.037)*(.6+.8*br),mud*(m==5?.30:.55)); }
  else a*=.85+.3*br;
  a*=ao;
  float tm=vF.w,fr=0.,rm=0.; if(tm>.5){ fr=smoothstep(13.,58.,D); float g0=dot(a,vec3(.3,.5,.2)); a=mix(a,max(vec3(0.),mix(vec3(g0),a,1.35))*(tm>1.5?1.12:1.42)+(tm>1.5?vec3(.030,.004,.0):vec3(.010,.016,.034)),.06+.94*fr); rm=1.-max(dot(N,V),0.); rm=rm*rm*(.55+.45*N.y); }
  if(met>.0){ vec3 r=reflect(-V,N); vec3 f0=a; float up=smoothstep(-.35,.25,r.y); vec3 env=mix(uGndA*.55,skyCol(vec3(r.x,abs(r.y),r.z),0.)*.9+uSkyA*.35,up); vec3 b=shade(a*(1.-.45*met),N,vW,wrap,gloss*1.6,0.); float fz=pow(1.-max(dot(N,V),0.),4.); b+=env*min(f0*1.7,vec3(1.))*(.50+.6*fz)*met*ao; o=vec4(b,1.); }
  else o=vec4(shade(a,N,vW,wrap,gloss,trans),1.);
  vec3 c=o.rgb+em; if(sheen>0.){ float e=1.-max(dot(N,V),0.); c+=a*(uSkyA*.9+uSunC*.22)*e*e*e*sheen; }
  if(uMoon>0.){ float e=1.-max(dot(N,V),0.); c+=(a*.42*max(0.,1.-dot(a,vec3(.6)))+vec3(.030,.040,.058)*e)*uMoon*(.6+.6*max(N.y,0.)); } // men stand out from the dark ground: the player commands them
  if(tm>.5){ float lum=.30+.55*dot(uSkyA+uSunC*.35,vec3(.33)); c+=(tm>1.5?vec3(1.25,.20,.06):vec3(.95,.92,.78))*rm*lum*(.10+1.0*fr); c+=a*(tm>1.5?vec3(.9,.25,.12):vec3(.55,.7,1.))*uNight*(.25+.75*fr); }
  o=vec4(c,1.); }
#endif`;
let M0 = null;
export function folkMat() {
  if (M0) return M0;
  U.uFab = { value: fabric() };
  const uniforms = { ...U, uMark: { value: signAtlas() } },
    mk = (d) =>
      new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, defines: { MAN: 1, FOLK: 1, ...d }, vertexShader: VS, fragmentShader: FS });
  const m = mk({});
  m.depth = mk({ DEPTH: 1 });
  m.depth.colorWrite = false;
  return (M0 = m);
}
// the same people for a crowd that is driven by the reel. own = {uMix, uEyeT, uReel}
export function crowdFolkMat(own) {
  folkMat();
  const uniforms = { ...U, uMark: { value: signAtlas() }, ...own },
    mk = (d) =>
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        uniforms,
        defines: { MAN: 1, FOLK: 1, REEL: 1, ...d },
        vertexShader: VS,
        fragmentShader: FS,
      });
  const m = mk({});
  m.depth = mk({ DEPTH: 1 });
  m.depth.colorWrite = false;
  return m;
}
