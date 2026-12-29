// The big land of the full game as it looks: eight kingdoms by colour and plants, the sea with its straits, the ice of the north, ferries, the volcano. ONLY drawn: no rule knows of it.
// Nothing here lifts a tile where somebody can walk, so men, trees and pointers stay right.
//   sea_land(w)   the same answers as wild(w) in wild.js, for a land made from the atlas (w.earth); land.js asks the one or the other
//   Sea           the water, the ferries and the fire in the mountain: show(w, wild) · ice() after the ground changed · step(c, mix, t) in every picture
import * as THREE from 'three';
import { U, mat } from './gl.js';
import { dt } from './tex.js';
import { vn } from './draw.js';
import { touch } from './bands.js';
import { fog } from './seen.js';
import { part, rod, M } from './models.js';
import { REGION_ORDER } from '../sim/earth.js';
import { VOLCANO, RIDGES, LAKES, STRAITS } from '../sim/atlas.js';
import { SEAS } from '../sim/waters.js';

const { min, max, abs, hypot, floor, round, sin, cos } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  hs = (a, b) => {
    const s = sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - floor(s);
  };
const nz = (x, y, f, s) => vn((x + 3000) * f, (y + 3000) * f, 4096, 4096, s),
  ridged = (x, y, f, s) => 1 - abs(nz(x, y, f, s) * 2 - 1);
const SEA = 9,
  ROCK = 2,
  RIVER = 3,
  BRIDGE = 8,
  FERRY = 15;
export const LEVEL = -0.42; // the water, everywhere
const PER = 5; // steps of the coast picture for one tile

// What grows in a kingdom and how it lies. trees: [share, kind, ...] kinds: 0 1 round, 2 fir, 3 birch, 4 oak, 5 old fir, 6 palm, 7 bare black tree
// tall: how high the trees stand. grass: how thick and how long. bush, tuft, bloom: how much of each. stones: of a hundred tiles. rock: how high its bare rock rises
export const LOOK = {
  frost: { trees: [0.5, 2, 0.88, 5, 1, 3], tall: 1.08, grass: [0.25, 0.8], bush: 0.25, tuft: 0.5, bloom: 0, stones: 0.8, rock: 1.1 },
  stone: { trees: [0.5, 5, 0.86, 2, 1, 3], tall: 0.95, grass: [0.7, 0.9], bush: 0.8, tuft: 0.8, bloom: 0.5, stones: 2.2, rock: 1.35 },
  horse: { trees: [0.55, 3, 0.85, 1, 1, 0], tall: 0.86, grass: [1.25, 1.75], bush: 0.12, tuft: 5, bloom: 1.2, stones: 0.1, rock: 0.8 },
  star: { trees: [0.86, 6, 1, 7], tall: 0.95, grass: [0.05, 0.9], bush: 0.1, tuft: 0.25, bloom: 0, stones: 0.7, rock: 1 },
  crown: { trees: [0.4, 0, 0.7, 4, 0.94, 1, 1, 2], tall: 1, grass: [1, 1], bush: 1, tuft: 1, bloom: 1, stones: 0, rock: 0.9 },
  ember: { trees: [0.55, 7, 0.85, 5, 1, 4], tall: 0.92, grass: [0.22, 0.8], bush: 0.4, tuft: 0.6, bloom: 0, stones: 1.6, rock: 1.25 },
  fen: { trees: [0.5, 4, 0.75, 1, 0.92, 2, 1, 7], tall: 1.3, grass: [1.1, 1.35], bush: 1.7, tuft: 2, bloom: 0.5, stones: 0, rock: 0.8 },
  sea: { trees: [0.55, 5, 0.8, 2, 1, 1], tall: 0.85, grass: [0.9, 1], bush: 1.3, tuft: 1.4, bloom: 1.6, stones: 0.3, rock: 0.9 },
};
const NAMED = REGION_ORDER.map((id) => ({
  id,
  look: LOOK[id],
  high: id === 'stone' || id === 'ember' || id === 'frost' ? 0.6 : 0,
  mere: 0,
  wood: id === 'fen' ? 0.5 : 0,
  farm: id === 'crown' ? 1 : 0,
}));

// how far each tile of these kinds is from the next tile of another kind. The edge of the land does not count
function depth(g, N, on) {
  const T = N * N,
    d = new Float32Array(T);
  for (let t = 0; t < T; t++) d[t] = on(g[t]) ? 1e3 : 0;
  for (let r = 0; r < 2; r++)
    for (let q = 0; q < T; q++) {
      const t = r ? T - 1 - q : q;
      if (!d[t]) continue;
      const i = t % N,
        j = (t / N) | 0,
        s = r ? 1 : -1,
        a = r ? i < N - 1 : i > 0,
        b = r ? j < N - 1 : j > 0,
        c = r ? i > 0 : i < N - 1;
      let v = d[t];
      if (a && d[t + s] + 1 < v) v = d[t + s] + 1;
      if (b) {
        const u = t + s * N;
        if (d[u] + 1 < v) v = d[u] + 1;
        if (a && d[u + s] + 1.414 < v) v = d[u + s] + 1.414;
        if (c && d[u - s] + 1.414 < v) v = d[u - s] + 1.414;
      }
      d[t] = v;
    }
  return d;
}
// the four tiles round a corner of tiles: their middle, or 0 when one of them is 0
function corner(d, N, i, j) {
  const x0 = i ? i - 1 : 0,
    x1 = i < N ? i : N - 1,
    y0 = (j ? j - 1 : 0) * N,
    y1 = (j < N ? j : N - 1) * N,
    a = d[y0 + x0],
    b = d[y0 + x1],
    c = d[y1 + x0],
    e = d[y1 + x1];
  return a && b && c && e ? (a + b + c + e) / 4 : 0;
}

const kept = new WeakMap();
export function sea_land(w) {
  for (const it = sea_steps(w); ; ) {
    const r = it.next();
    if (r.done) return r.value;
  }
}
// the same in slices, for the loading picture
export function* sea_steps(w) {
  if (!w.earth) return null;
  const old = kept.get(w.hmap);
  if (old) return old;
  const N = w.N,
    Q = N + 1,
    HF = N / 2,
    T = N * N,
    g = w.base,
    coast = w.coast,
    region = w.region,
    hv = Float32Array.from(w.hmap),
    uv = new Float32Array(Q * Q * 2),
    lake = new Float32Array(Q * Q),
    trees = [];
  // ---- whose country: how much each spot belongs to each of the eight, soft at the borders
  const E = 8,
    n = N / E,
    W8 = REGION_ORDER.map(() => new Float32Array(n * n));
  for (let b = 0; b < n; b++)
    for (let a = 0; a < n; a++)
      for (const [u, v] of [
        [1, 1],
        [5, 1],
        [1, 5],
        [5, 5],
      ])
        W8[region[(b * E + v) * N + a * E + u]][b * n + a] += 0.25;
  yield;
  for (const m of W8)
    for (let turn = 0; turn < 2; turn++) {
      const o = m.slice();
      for (let b = 0; b < n; b++)
        for (let a = 0; a < n; a++) {
          let s = 0;
          for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) s += o[clamp(b + y, 0, n - 1) * n + clamp(a + x, 0, n - 1)];
          m[b * n + a] = s / 9;
        }
    }
  const p1 = new Uint8Array(n * n * 4),
    p2 = new Uint8Array(n * n * 4);
  for (let q = 0; q < n * n; q++)
    for (let k = 0; k < 4; k++) {
      p1[q * 4 + k] = W8[k][q] * 255;
      p2[q * 4 + k] = W8[k + 4][q] * 255;
    }
  // ---- the coast as a picture: tiles to the shore, and the ice
  const cs = new Uint8Array(T * 4);
  for (let t = 0; t < T; t++) cs[t * 4] = clamp(128 + coast[t] * PER, 0, 255);

  yield;
  // ---- rock: single crags, tables of stone in the desert, and the long ridges
  const D = depth(g, N, (k) => k === ROCK),
    near = depth(g, N, (k) => k !== ROCK),
    vx = VOLCANO.at[0],
    vy = VOLCANO.at[1],
    tile = (x, z) => clamp(floor(z + HF), 0, N - 1) * N + clamp(floor(x + HF), 0, N - 1);
  yield;
  for (let j = 0; j <= N; j++) {
    if (j % 32 === 31) yield;
    for (let i = 0; i <= N; i++) {
      const o = j * Q + i,
        x = i - HF,
        z = j - HF,
        t = min(j, N - 1) * N + min(i, N - 1),
        d = corner(D, N, i, j),
        fire = hypot(x - vx, z - vy);
      if (d) {
        const L = NAMED[region[t]],
          s = d - 0.5;
        let l;
        if (fire < 26) l = 0.3 * s + 1.1 * ridged(Math.atan2(z - vy, x - vx) * 9, 3, 0.7, 81) * min(1, s * 0.4);
        else if (L.id === 'star') l = 3.6 * ss(0, 2.2, s) + 2.6 * ss(3, 4.6, s) + 0.5 * (nz(x, z, 0.4, 85) - 0.5);
        else {
          const rib = ridged(x * 0.6 + z * 0.25, z * 0.9, 0.12, 84);
          l =
            min(s, 9) * (0.45 + 1.05 * ss(0.25, 0.9, rib)) * (0.55 + 0.8 * nz(x, z, 0.05, 82)) +
            (2.2 * (nz(x, z, 0.17, 83) - 0.42) + 1.5 * (ridged(x, z, 0.31, 85) - 0.5)) * ss(0.3, 3.5, s);
        }
        l *= L.look.rock * ss(1, 5, coast[t]);
        if (l > 0) {
          hv[o] += l;
          uv[o * 2] = max(l, 0.4);
        }
      }
      if (near[t] < 12) uv[o * 2 + 1] = max(uv[o * 2] > 0 ? 1 : 0, 1 - ss(0, 11, near[t]));
      if (fire < 40) uv[o * 2 + 1] = max(uv[o * 2 + 1], 0.9 * ss(40, 20, fire));
    }
  }
  // ---- water: the bed of the sea falls away from the shore, lakes grow deep
  const wet = depth(g, N, (k) => k === RIVER || k === BRIDGE);
  yield;
  for (let j = 0; j <= N; j++) {
    if (j % 64 === 63) yield;
    for (let i = 0; i <= N; i++) {
      const o = j * Q + i,
        x0 = max(0, i - 1),
        x1 = min(N - 1, i),
        y0 = max(0, j - 1) * N,
        y1 = min(N - 1, j) * N,
        s = (coast[y0 + x0] + coast[y0 + x1] + coast[y1 + x0] + coast[y1 + x1]) / 4;
      if (s < 0.4 && (g[y0 + x0] === SEA || g[y0 + x1] === SEA || g[y1 + x0] === SEA || g[y1 + x1] === SEA)) {
        const bed = -0.12 - 0.9 * ss(0.4, -2.2, s) - 1.9 * ss(-1.5, -9, s) + 0.25 * (nz(i, j, 0.2, 86) - 0.5) * ss(0, -3, s);
        hv[o] = min(hv[o], bed);
      }
      const d = corner(wet, N, i, j);
      if (d > 3.2) {
        lake[o] = ss(3.2, 6, d);
        hv[o] -= lake[o] * min(2.6, (d - 2) * 0.25);
      }
    }
  }
  yield;
  const H = (x, z) => {
    const a = clamp(x + HF, 0, N),
      b = clamp(z + HF, 0, N),
      i = min(N - 1, a | 0),
      j = min(N - 1, b | 0),
      u = a - i,
      v = b - j,
      o = j * Q + i;
    return (hv[o] * (1 - u) + hv[o + 1] * u) * (1 - v) + (hv[o + Q] * (1 - u) + hv[o + Q + 1] * u) * v;
  };
  // firs on the lower rock of the cold countries
  for (let t = 0; t < T; t++) {
    if (!D[t] || D[t] > 4.5) continue;
    const id = REGION_ORDER[region[t]];
    if (id !== 'stone' && id !== 'frost' && id !== 'crown' && id !== 'fen') continue;
    const i = t % N,
      j = (t / N) | 0,
      c = nz(i, j, 0.085, 95);
    if (hs(i * 1.3 + 5, j * 2.1) < 0.4 * ss(0.42, 0.66, c) * (1 - ss(2, 4.5, D[t])))
      trees.push({
        x: i - HF + 0.5 + (hs(i, j) - 0.5) * 0.8,
        y: j - HF + 0.5 + (hs(j, i) - 0.5) * 0.8,
        s: 0.6 + 0.45 * hs(i + 3, j),
        k: hs(j, i + 7) < 0.5 ? 5 : 2,
      });
  }
  // names in ink: seas, straits, ridges, the mountain. They can be read, not clicked
  const mid = (l) => l[l.length >> 1],
    marks = [];
  const mark = (name, p) => marks.push({ id: 'mark ' + name, name, kind: 'site', mark: 1, p: { x: p[0], y: p[1] } });
  for (const k in SEAS) mark(SEAS[k].name, STRAITS[k] || mid(SEAS[k].at));
  for (const [name, line] of RIDGES) mark(name, mid(line));
  mark(VOLCANO.name, [vx, vy - 6]);
  for (const [name, x, y] of LAKES) if (typeof name === 'string') mark(name, [x, y]);

  const at = (x, z) => NAMED[region[tile(x, z)]];
  const q0 = { h: 0, rock: 0, sea: false };
  const O = {
    big: true,
    marks,
    hv,
    uv,
    lake,
    trees,
    water: wet,
    cs,
    coast: dt(cs, N, N),
    reg: dt(p1, n, n),
    clime: dt(p2, n, n),
    at,
    h: H,
    isles: [],
    ford: () => false,
    kind(x, z, r) {
      const L = r.look.trees,
        q = hs(x * 3.1, z * 1.7);
      for (let i = 0; i < L.length; i += 2) if (q < L[i]) return L[i + 1];
      return L[L.length - 1];
    },
    edge(x, z, U1, o) {
      const q = (clamp(round(z + HF), 0, N) * Q + clamp(round(x + HF), 0, N)) * 2;
      U1[o] = uv[q];
      U1[o + 1] = uv[q + 1];
    },
    band(a, b, C) {
      let l = 0,
        m = 0;
      for (let j = b * C; j <= b * C + C; j++)
        for (let i = a * C; i <= a * C + C; i++) {
          const o = j * Q + i;
          if (uv[o * 2 + 1] > m) m = uv[o * 2 + 1];
          if (uv[o * 2] > 0 && hv[o] > l) l = hv[o];
        }
      return m > 0 || l > 0 ? l + 0.01 : 0;
    },
    // nothing but deep water: such a square needs no ground
    deep(a, b, C) {
      for (let j = b * C; j < b * C + C; j++) for (let i = a * C; i < a * C + C; i++) if (coast[j * N + i] > -7 || g[j * N + i] !== SEA) return false;
      return true;
    },
    // the country beyond the edge: the sea goes on as sea, the land as hills and far mountains
    beyond(x, z) {
      const e = max(abs(x), abs(z)) - HF,
        k = min(1, e / 60) * 46,
        X = clamp(x + (nz(x, z, 0.02, 97) - 0.5) * k, -HF + 1, HF - 1),
        Z = clamp(z + (nz(z, x, 0.02, 98) - 0.5) * k, -HF + 1, HF - 1),
        s = coast[tile(X, Z)],
        r = NAMED[region[tile(X, Z)]];
      q0.sea = s < 0;
      if (q0.sea) {
        q0.h = -3;
        q0.rock = 0;
        return q0;
      }
      const top = 0.3 + 0.95 * ridged(x, z, 0.011, 91) ** 1.5 * (0.55 + 0.45 * ridged(x, z, 0.027, 92)) + 0.16 * (ridged(x, z, 0.07, 93) - 0.5),
        far = ss(60, 260, e) * (r.id === 'horse' ? 26 : r.id === 'star' ? 34 : 70) + ss(5, 70, e) * (r.id === 'stone' ? 34 : 7);
      q0.h = far * max(top, 0.1) * ss(0, 14, s);
      q0.rock = ss(4, 16, q0.h) * ss(0.32, 0.5, top);
      return q0;
    },
  };
  kept.set(w.hmap, O);
  return O;
}

// ---------------------------------------------------------------- the water
const WAVES = `{ vec2 p=vW.xz; float t=uTime,e=max(abs(p.x),abs(p.y))-uL.x,dist=distance(cameraPosition,vW),nr=1.-smoothstep(25.,150.,dist); vec2 gv=(p+uL.x)*uL.z; vec4 cs=texture(uCoast,gv); float s=mix((cs.r*255.-128.)/${PER}.,-24.,smoothstep(0.,18.,e)); if(s>2.6&&e<0.) discard;
  vec4 w0=texture(uNa,p*.0061+t*.0005),w1=texture(uNa,p*.027+t*vec2(.0045,.0022)),w2=texture(uNa,p*vec2(.071,.094)-t*vec2(.006,.009)),w3=texture(uNa,p*.29+t*vec2(.026,-.021)); float rg=e<20.?texture(uReg,gv).r:0.;
  vec2 sl=((w1.rg-.5)*.34+(w2.gb-.5)*.30)*(.45+.55*nr)+(w3.rg-.5)*.24*nr; N=normalize(vec3(sl.x,1.,sl.y)); vec3 Vd=normalize(cameraPosition-vW),r=reflect(-Vd,N); r.y=abs(r.y)+.03; r=normalize(r);
  float k=-s+(w2.r-.5)*1.5-.3,fr=.03+.80*pow(1.-max(dot(N,Vd),0.),5.),sh=dist<170.?shadow(vW,vec3(0.,1.,0.),uSun.y)*cloudSh(p):cloudSh(p),land=smoothstep(26.,4.,-s);
  vec3 li=uSkyA*1.15+uSunC*(.26+.34*sh),body=mix(vec3(.062,.245,.215),vec3(.014,.112,.140),smoothstep(.6,5.5,k)); body=mix(body,vec3(.0065,.046,.086),smoothstep(5.,20.,k+(w0.g-.5)*9.)); body=mix(body,mix(vec3(.060,.150,.165),vec3(.012,.046,.070),smoothstep(1.,9.,k)),smoothstep(.3,.8,rg)*.8); body*=.80+.42*smoothstep(.30,.70,w1.b*.55+w0.r*.45);
  float a2=1.-exp(-max(k+.15,0.)*.62); vec3 sk=skyCol(r,1.); vec3 c=body*li*a2+min(sk,vec3(1.6))*fr; float gl=max(dot(r,uSun),0.); c+=uSunC*(pow(gl,120.)*.55+pow(gl,700.)*4.*nr)*sh*(1.-uWet)*(1.-.5*smoothstep(200.,700.,dist));
  { float ca=abs(w2.r-.5)+abs(texture(uNa,p*.21-t*vec2(.012,.017)).g-.5); c+=uSunC*vec3(.6,1.,.85)*sh*smoothstep(.11,.0,ca)*smoothstep(.3,1.6,k)*smoothstep(5.,2.,k)*.12*nr; }
  float near1=1.-smoothstep(60.,260.,dist),rl=k*1.25+t*.62+w1.g*5.; float fo=smoothstep(.78,.98,sin(rl))*smoothstep(6.5,1.,k)*smoothstep(.40,.62,w3.b*.55+w2.a*.45)*.7; float lap=.35+.30*sin(t*.8+w1.r*14.); fo=max(fo,smoothstep(.42,.0,abs(k-lap))*smoothstep(.34,.56,w3.g)*.85); fo=max(fo,smoothstep(1.4,.2,k)*.30*(1.-near1)); { vec4 w4=texture(uNa,mat2(.8,.6,-.6,.8)*p*vec2(.19,.27)+t*vec2(.010,.024)); fo=max(fo,smoothstep(.60,.74,w4.g*.6+w3.b*.4+uWet*.06)*smoothstep(.50,.66,w1.a*.6+w0.b*.4)*.34*smoothstep(3.,9.,k)*near1); }
  c=mix(c,li*vec3(.50,.53,.53),fo*(1.-.35*uNight)); float a3=clamp(max(max(a2,fr),fo),0.,1.);
  float ic=smoothstep(.32,.62,cs.g+(w0.b-.5)*.2+(texture(uNa,p*.11).r-.5)*.35)*step(e,0.); float fl=rg>.45&&ic<.9?smoothstep(.60,.63,texture(uNa,p*.047+.3).g*.62+texture(uNa,p*.13).r*.38)*smoothstep(.45,.75,rg)*smoothstep(2.,5.,k)*(.35+.65*uSnow)*(1.-.9*uMap):0.; ic=max(ic,fl); if(ic>.01){ vec4 q1=texture(uNa,p*.055+.2),q2=texture(uNa,p*.19); float cr=smoothstep(.022,.0,abs(q1.r-.5))+.5*smoothstep(.016,.0,abs(q2.b-.5)); vec3 ice=mix(vec3(.30,.44,.52),vec3(.60,.66,.72),smoothstep(.36,.60,q2.g*.5+q1.b*.5))*(1.-.42*cr); vec3 ci=ice*(uSkyA+uSunC*max(uSun.y,0.)*sh)+sk*fr*.3; c=mix(c,ci,ic*.96); a3=max(a3,ic); }
  c+=torches(vW,N,Vd,.2,16.)*.13;
  if(uMap>0.){ float pp=paper(p); vec3 flat1=mix(vec3(.105,.250,.265),vec3(.040,.120,.165),smoothstep(1.,16.,k))*(.85+.35*pp); float ln=smoothstep(.10,.0,abs(fract(k*.28)-.5)-.40)*smoothstep(13.,1.,k); flat1=mix(flat1,vec3(.30,.36,.33),ln*.28); c=mix(c,flat1*li,uMap*.55*(1.-ic)); a3=max(a3,uMap*smoothstep(-.4,.6,k)); float ex=smoothstep(uL.x+18.,uL.x+92.,torn(p))*smoothstep(0.,.45,uMap); vec3 pc=mix(vec3(.40,.33,.215),vec3(.52,.44,.30),pp); c=mix(c,pc*(uSkyA+uSunC*max(uSun.y,0.)*.9)+pc*(.10+.05*uSkyA),ex); a3=max(a3,ex); }
  float ed=smoothstep(-.15,.25,k); a3*=max(ed,ic); o=vec4(c*a3,a3); return; }`;
const LAVA = `{ vec2 q=vUv; float r=length(q); vec2 f=q*3.+vW.xz*.02; float n=texture(uNa,f*.11+uTime*vec2(.004,.006)).r*.6+texture(uNa,f*.31-uTime*.009).g*.4; float cr=smoothstep(.10,.0,abs(n-.5)),hot=max(cr,smoothstep(.75,1.,r)*.5); a=vec3(.030,.022,.020); em=mix(vec3(.10,.012,.002),vec3(2.6,.75,.10),hot*hot)*(.75+.25*sin(uTime*.7+n*9.)); }`;

export class Sea {
  constructor(add, drop) {
    this.add = add;
    this.drop = drop; // takes a mesh out of the scene
    this.wm = mat({ PLAIN: 1 }, { frag: WAVES });
    Object.assign(this.wm, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.lm = mat({ PLAIN: 1 }, { frag: LAVA });
    this.solid = mat();
    this.all = [];
    this.rafts = [];
    this.stages = []; // the landings and ropes: {me, at: the shores that must be known}
    this.smoke = [];
    this.w = null;
  }
  clear() {
    for (const m of this.all) {
      this.drop(m);
      m.geometry.dispose();
    }
    this.all = [];
    this.rafts = [];
    this.stages = []; // the landings and ropes: {me, at: the shores that must be known}
    this.smoke = [];
    this.w = null;
  }
  mesh(g, m, cast, order, cull = false) {
    const me = this.add(new THREE.Mesh(g, m), cast, order);
    me.frustumCulled = cull;
    this.all.push(me);
    return me;
  }
  show(w, W) {
    for (const _ of this.showing(w, W));
  }
  *showing(w, W) {
    this.clear();
    const on = !!W?.big;
    U.uBig.value = on ? 1 : 0;
    U.uClime.value = on ? W.clime : (this.none ??= dt(new Uint8Array(4), 1, 1));
    U.uCoast.value = on ? W.coast : this.none || (this.none = dt(new Uint8Array(4), 1, 1));
    if (!on) return;
    this.w = w;
    this.W = W;
    yield;
    this.surface();
    yield;
    for (const f of w.ferries || []) this.ferry(f);
    this.fire();
    yield;
    this.ice(0, 0, w.N - 1, w.N - 1);
  }
  // one flat sheet: only the squares with sea in them, and four strips out to the horizon
  surface() {
    const w = this.w,
      N = w.N,
      HF = w.HALF,
      C = 31,
      K = N / C,
      P = [],
      I = [],
      quad = (x0, z0, x1, z1) => {
        const n = P.length / 3;
        P.push(x0, LEVEL, z0, x1, LEVEL, z0, x0, LEVEL, z1, x1, LEVEL, z1);
        I.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
      };
    for (let b = 0; b < K; b++)
      for (let a = 0; a < K; a++) {
        let any = false;
        for (let j = max(0, b * C - 2); j < min(N, b * C + C + 2) && !any; j++)
          for (let i = max(0, a * C - 2); i < min(N, a * C + C + 2); i++)
            if (w.base[j * N + i] === SEA || w.base[j * N + i] === FERRY) {
              any = true;
              break;
            }
        if (any) quad(a * C - HF, b * C - HF, a * C + C - HF, b * C + C - HF);
      }
    const F = HF + 520;
    quad(-F, -F, F, -HF);
    quad(-F, HF, F, F);
    quad(-F, -HF, -HF, HF);
    quad(HF, -HF, F, HF);
    const n = P.length / 3,
      up = new Float32Array(n * 3),
      g = new THREE.BufferGeometry();
    for (let i = 0; i < n; i++) up[i * 3 + 1] = 1;
    const put = (k, a, s) => g.setAttribute(k, new THREE.BufferAttribute(a, s));
    put('position', new Float32Array(P), 3);
    put('normal', up, 3);
    put('uv', new Float32Array(n * 2).fill(1), 2);
    put('color', new Float32Array(n * 3).fill(1), 3);
    put('mt', new Float32Array(n), 1);
    g.setIndex(I);
    this.mesh(g, this.wm, 0, 5.9);
  }
  // a landing on each side, the rope between them, and the flat boat that is pulled along it
  ferry(f) {
    const a = f.pts[0],
      b = f.pts[f.pts.length - 1],
      L = hypot(b.x - a.x, b.y - a.y) || 1,
      ux = (b.x - a.x) / L,
      uy = (b.y - a.y) / L,
      turn = Math.atan2(-uy, ux),
      W1 = '#8a6a48|1',
      W2 = '#6d5238|12',
      stand = (l, at) => {
        const g = M(l);
        g.rotateY(turn);
        g.translate(a.x, 0, a.y);
        g.computeBoundingSphere();
        this.stages.push({ me: this.mesh(g, this.solid, 1, 0, true), at });
      };
    for (const [s, k, p] of [
      [0, 1, a],
      [L, -1, b],
    ]) {
      const l = [];
      for (let i = 0; i < 6; i++) l.push(part(new THREE.BoxGeometry(0.62, 0.09, 2.5 + 0.2 * hs(i, s)), W1, [s + k * (i * 0.68 - 1.6), -0.12, 0]));
      for (const z of [-1.25, 1.25])
        for (const i of [-1.2, 0.6, 2]) l.push(part(new THREE.CylinderGeometry(0.1, 0.12, 1.7, 6), W2, [s + k * i, -0.5, z]));
      l.push(part(new THREE.CylinderGeometry(0.13, 0.17, 2.6, 6), W2, [s - k * 1.2, 0.8, 1.55]));
      l.push(rod([s - k * 1.2, 1.7, 1.55], [s - k * 2.6, 0, 1.75], 0.05, W2, 4));
      stand(l, [p]);
    }
    const m = 8,
      l = [];
    for (let i = 0; i < m; i++) {
      const y = (q) => 1.75 - 1.25 * (1 - (2 * q - 1) ** 2),
        p = i / m,
        q = (i + 1) / m;
      l.push(rod([1.2 + (L - 2.4) * p, y(p), 1.55], [1.2 + (L - 2.4) * q, y(q), 1.55], 0.035, '#b39a6d|12', 4));
    }
    stand(l, [a, b]);
    const r = [];
    for (let i = 0; i < 9; i++) r.push(part(new THREE.BoxGeometry(0.62, 0.12, 3), W1, [i * 0.66 - 2.64, -0.24, 0]));
    r.push(part(new THREE.BoxGeometry(6.1, 0.34, 0.3), W2, [0, -0.42, 1.25]), part(new THREE.BoxGeometry(6.1, 0.34, 0.3), W2, [0, -0.42, -1.25]));
    for (const z of [-1.45, 1.45]) {
      for (const x of [-2.6, 0, 2.6]) r.push(part(new THREE.CylinderGeometry(0.06, 0.07, 1, 5), W2, [x, 0.25, z]));
      r.push(rod([-2.6, 0.66, z], [2.6, 0.66, z], 0.045, W2, 4));
    }
    const h = M(r);
    h.rotateY(turn);
    h.computeBoundingSphere();
    const me = this.mesh(h, this.solid, 1, 0, true);
    this.rafts.push({ me, a, ux, uy, L, s: hs(a.x, a.y) * L, on: f.tiles?.[f.tiles.length >> 1], tiles: new Set(f.tiles), go: hs(a.y, 3) * 90 });
  }
  // the lake of fire in the mountain, and its smoke
  fire() {
    const [x, z] = VOLCANO.at,
      H = this.W.h,
      y = H(x, z) + 3,
      R = 7.5,
      P = [0, 0, 0],
      V = [0, 0],
      I = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * 6.2832;
      P.push(cos(a) * R, 0, sin(a) * R);
      V.push(cos(a), sin(a));
      I.push(0, 1 + ((i + 1) % 28), 1 + i);
    }
    const n = P.length / 3,
      g = new THREE.BufferGeometry(),
      up = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) up[i * 3 + 1] = 1;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(V), 2));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    g.setAttribute('mt', new THREE.BufferAttribute(new Float32Array(n), 1));
    g.setIndex(I);
    g.translate(x, y, z);
    g.computeBoundingSphere();
    this.mesh(g, this.lm, 0, 0, true);
    this.top = { x, y, z };
  }
  // after the ground changed between these tiles: where there is ice now
  ice(x0, y0, x1, y1) {
    const w = this.w;
    if (!w) return;
    const N = w.N,
      cs = this.W.cs,
      whole = x1 - x0 > N / 2 && y1 - y0 > N / 2,
      base = w.base,
      G = w.ground;
    let any = false;
    for (let j = y0; j <= y1; j++)
      for (let t = j * N + x0; t <= j * N + x1; t++) {
        const v = base[t] === SEA && G[t] === 4 ? 255 : 0;
        if (cs[t * 4 + 1] !== v) {
          cs[t * 4 + 1] = v;
          any = true;
        }
      }
    if (!any) return;
    if (whole) this.W.coast.needsUpdate = true;
    else touch(this.W.coast, x0, y0, x1, y1);
  }
  // the flat boats: they go to and fro, and lie under an army that crosses
  step(c, mix, dt1) {
    const w = this.w;
    if (!w) return;
    for (const q of this.stages) q.me.visible = !fog.dark || !(fog.dark(q.at[0].x, q.at[0].y) || (q.at[1] && fog.dark(q.at[1].x, q.at[1].y)));
    for (const r of this.rafts) {
      r.me.visible = r.on === undefined || w.ground[r.on] === FERRY;
      r.held = false;
    }
    if (c)
      for (const a of c.armies.values()) {
        if (a.sea) continue;
        const x = a.q ? a.q.x + (a.p.x - a.q.x) * mix : a.p.x,
          y = a.q ? a.q.y + (a.p.y - a.q.y) * mix : a.p.y,
          t = floor(y + w.HALF) * w.N + floor(x + w.HALF);
        if (w.ground[t] !== FERRY) continue;
        for (const r of this.rafts)
          if (r.tiles.has(t)) {
            r.held = true;
            r.s = (x - r.a.x) * r.ux + (y - r.a.y) * r.uy;
          }
      }
    for (const r of this.rafts) {
      if (!r.held) {
        const T = 2 * r.L + 24;
        r.go = (r.go + dt1 * 0.9) % T;
        const s = r.go < r.L ? r.go : r.go < r.L + 12 ? r.L : r.go < 2 * r.L + 12 ? 2 * r.L + 12 - r.go : 0,
          want = clamp(s, 3.2, max(3.2, r.L - 3.2));
        r.s += clamp(want - r.s, -dt1 * 3, dt1 * 3);
      }
      if (fog.dark?.(r.a.x + r.ux * r.s, r.a.y + r.uy * r.s)) r.me.visible = false; // no raft on land nobody has seen
      r.me.position.set(r.a.x + r.ux * r.s, 0.04 * sin(U.uTime.value * 1.3 + r.a.x), r.a.y + r.uy * r.s);
    }
  }
}
