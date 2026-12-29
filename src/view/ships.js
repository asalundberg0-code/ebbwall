// Which shape each ship of the rules has (sim/ships.js has 39 kinds, the kit has 30 hulls), and how many are drawn at once.
//   MODEL[kind] = { kit, l, more }     hull of the kit, length on the water in tiles, and what is built onto it so that no two kinds look alike
//   shape(kind, state, c1, c2)         { near, far, l, w, k, mast, flames, smoke, stacks } made once and kept: moving parts are welded in and turn in the shader
//   Armada                             begin() · put(kind, state, look, x, y, z, yaw, trim, list, aim, hot, hurt) · end(): one draw call for each kind, state and colour
import '../sim/world.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat } from './gl.js';
import { SHIPS as KIT, Pile, entry, K, NEON } from './kits/ships.js';
const PI = Math.PI,
  H = PI / 2;

// ---------------------------------------------------------------- hulls the kit has not got
const both = (f) => [1, -1].forEach(f);
const OWN = {
  // an open boat full of soldiers, shields along the side
  barge: entry('Barge', 'medieval', { w: 1.9, d: 4.4, h: 2.6 }, (A) => {
    const hu = A.hull({ L: 4, W: 1.6, n: 9, rows: [[-0.2], [0.12, K.oak2], [0.36, K.oak], [0.5, A.W1]], bul: 0.36, inner: K.oak, deck: K.deck, rail: K.pale, sb: 0.3, ss: 0.25, rb: 0.4, rs: 0.3, sw: 0.7, sl: 0.4, p: 2.4 }); // prettier-ignore
    for (let i = 0; i < 6; i++)
      both((k) => {
        const p = hu.at(0.22 + i * 0.11, hu.top);
        A.t(0.2, 0.2, 0.05, i % 2 ? A.C1 : A.C2, k * (p[0] + 0.03), 0.44, p[2], 8, { rz: -k * H });
      });
    if (A.near && !A.hurt)
      for (let i = 0; i < 12; i++) {
        const x = ((i % 3) - 1) * 0.36,
          z = -1.15 + ((i / 3) | 0) * 0.62;
        A.b(0.2, 0.34, 0.14, i % 2 ? A.S1 : '#6d6a64|9', x, 0.16, z, { tw: 0.8 });
        A.ball(0.1, '#8d9196|9', x, 0.58, z, [1, 1, 1], 6, 4);
        A.l([x + 0.13, 0.2, z], [x + 0.13, 1.35, z + 0.05], 0.03, K.pale);
      }
    A.mast(0, 0.1, 0.15, A.hurt > 1 ? 1 : 2.4, 0.05);
    if (A.hurt < 2) A.yard(0, 2.2, 0.15, 1.7, 0.035);
    A.sail(0, 0.17, 1.25, 1.6, 2.2, 1.5, 0.22, () => A.S2);
    A.wound(0.7, 0.2, 0.3, 0.17, H, 0.7);
  }),
  // a raft of iron with one round tower: nothing else stands out of the water
  monitor: entry('Monitor', 'industrial', { w: 2.4, d: 7, h: 2.5 }, (A) => {
    A.hull({ L: 6.8, W: 2.4, n: 11, rows: [[-0.4], [0.02, K.weed], [0.16, K.iron], [0.26, K.iron]], deck: '#4d545a|9', sb: 0.02, ss: 0.02, rb: -0.2, rs: 0.1, sw: 0.45, sl: 0.4, a: 0.3, b: 0.62, p: 2.4 }); // prettier-ignore
    A.part(
      'tower',
      'turret',
      [0, 0.24, 1.0],
      'y',
      () => {
        A.t(0.86, 0.84, 0.66, '#39434a|9', 0, 0, 0, 16);
        A.t(0.88, 0.88, 0.14, A.C1, 0, 0.44, 0, 16, { open: 1 });
        both((k) => A.z(0.15, 0.1, 1.35, K.black, k * 0.3, 0.32, 0.55, 7));
        A.near && A.t(0.22, 0.2, 0.16, K.rust, 0, 0.66, -0.2, 8);
      },
      {},
    );
    A.funnel(0, -1.1, 0.24, 0.3, 1.5, K.iron, { oval: 1, n: 10 });
    A.t(0.3, 0.28, 0.7, K.iron, 0, 0.24, 2.4, 8);
    A.b(1.1, 0.24, 0.8, K.rust, 0, 0.24, -2.2, { tw: 0.9, td: 0.9 });
    A.flag('flag', [0, 1.5, -3.0], 0.8, 0.45);
    A.l([0, 0.2, -3.0], [0, 1.55, -3.0], 0.04, K.spar);
    A.wound(0.9, 0.24, -0.6, 0.28, 0, 1.2, 1.2, 1);
    A.wound(1.1, 0.1, 2.0, 0.24, H);
  }),
  // square, low and wide, two doors at the bow, plates over the soldiers
  strikebarge: entry('Strike barge', 'future', { w: 3, d: 8, h: 2 }, (A) => {
    const c = '#56626b|0';
    A.hull({ L: 7.4, W: 2.9, n: 9, rows: [[-0.3], [0.05, K.carbon], [0.5, c], [0.62, A.C1], [0.74, c]], deck: K.carbon, sb: 0.2, ss: 0, rb: 0.5, rs: 0, sw: 0.95, sl: 0.85, blunt: 0.66, p: 2.6, belly: 0.16 }); // prettier-ignore
    both((k) => A.b(0.95, 0.5, 4.4, c, k * 0.72, 0.72, -0.4, { tw: 0.7, td: 0.94 }));
    both((k) => A.b(0.5, 0.04, 3.6, A.C1, k * 0.72, 1.22, -0.4));
    A.b(1.5, 0.75, 1.0, '#6b7780|0', 0, 0.72, -2.9, { tw: 0.75, td: 0.7 });
    A.turret('laser', 0, 1.46, -2.9, 0, 0.6, 0.6, 0.3, 1, 0.9, 0.09, c);
    if (A.near) both((k) => (A.panes(k * 1.2, 0.86, -0.4, 4, 0.07, 1, k * H, K.white), A.glow(NEON.amber)));
    A.wound(1.2, 0.4, 0.6, 0.3, H);
  }),
  // stands on a skirt of air
  hoverlander: entry('Hover lander', 'future', { w: 4, d: 7, h: 3 }, (A) => {
    A.hull({ L: 6.6, W: 3.7, n: 10, rows: [[-0.1], [0.3, '#1e2326|6'], [0.62, '#2a3035|6'], [0.72, A.C1], [0.86, '#7a8790|0']], deck: '#59656d|0', sb: 0, ss: 0, rb: 0, rs: 0, sw: 0.86, sl: 0.86, a: 0.2, b: 0.7, blunt: 0.5, p: 2, belly: 0.05 }); // prettier-ignore
    A.b(2.3, 0.8, 3.7, '#8895a0|0', 0, 0.86, 0.2, { tw: 0.8, td: 0.86 });
    A.b(1.1, 0.4, 0.9, '#9aa7b1|0', 0, 1.66, 1.1, { tw: 0.8, td: 0.7 });
    A.near && A.panes(0, 1.78, 1.52, 0.8, 0.16, 4, 0, K.glass);
    both((k) => {
      A.t(0.72, 0.72, 0.4, '#3a4349|0', k * 0.95, 1.6, -2.65, 12, { rx: H, in: 0.3 });
      A.b(0.16, 0.5, 0.3, '#3a4349|0', k * 0.95, 0.86, -2.45);
      A.b(0.06, 1.3, 0.4, A.C1, k * 0.95, 0.95, -3.05);
      A.part('fan' + (k > 0 ? 1 : 2), 'rotor', [k * 0.95, 1.6, -2.4], 'z', () => A.b(1.2, 0.12, 0.04, K.steel, 0, -0.06, 0), { small: 1 });
    });
    A.wound(1.3, 0.7, 0.8, 0.32, H);
  }),
  // a wing with engines that comes down on the water
  dropbarge: entry('Drop barge', 'space', { w: 6, d: 8, h: 3 }, (A) => {
    const c = '#8d99a6|0';
    A.hull({ L: 7.6, W: 2.4, n: 10, rows: [[-0.2], [0.1, K.carbon], [0.7, c], [0.82, A.C1], [1.1, c]], deck: '#77838f|0', sb: 0.3, ss: 0.1, rb: 0.6, rs: 0.1, sw: 0.8, sl: 0.7, p: 1.8, belly: 0.2 }); // prettier-ignore
    both((k) => {
      A.flat([[k * 1.1, 1.2], [k * 3, -1.7], [k * 3, -2.9], [k * 1.1, -2.6]], 0.92, A.C2); // prettier-ignore
      A.z(0.42, 0.34, 2, '#4c5862|0', k * 1.9, 0.8, -3.1, 9);
      A.near && (A.z(0.3, 0.3, 0.05, K.white, k * 1.9, 0.8, -3.16, 8), A.glow(NEON.blue));
      A.b(0.08, 1.1, 0.8, A.C1, k * 2.9, 0.9, -2.5, { td: 0.5, sz: -0.3 });
    });
    A.b(1.3, 0.5, 2.6, c, 0, 1.1, 0.6, { tw: 0.6, td: 0.7, sz: -0.2 });
    A.near && A.panes(0, 1.2, 1.76, 0.8, 0.2, 3, 0, K.glass);
    A.wound(1.1, 0.5, 0.8, 0.3, H);
  }),
};

// ---------------------------------------------------------------- what stands on a hull of the kit besides
const thrower = (A) => {
  // a stone thrower on a raised deck, its arm up
  A.b(1.5, 0.3, 2.2, K.oak2, 0, 0.62, 0.4, { tw: 0.9 });
  A.b(1.5, 0.06, 2.2, A.C1, 0, 0.92, 0.4);
  both((k) => {
    A.l([k * 0.5, 0.95, 1.3], [k * 0.4, 2.3, 0.35], 0.16, K.oak, 4);
    A.l([k * 0.5, 0.95, -0.5], [k * 0.4, 2.3, 0.35], 0.16, K.oak, 4);
  });
  A.l([-0.55, 2.3, 0.35], [0.55, 2.3, 0.35], 0.16, K.iron, 4);
  A.l([0, 1.6, 1.2], [0, 3.7, -1.35], 0.17, K.pale, 5);
  A.b(0.85, 0.7, 0.7, K.stone, 0, 1.05, 1.15);
  A.ball(0.26, K.stone2, 0, 3.8, -1.45, [1, 1, 1], 7, 5);
};
const powder = (A) => {
  // stacked barrels with a red band and a lit fuse
  for (let i = 0; i < 8; i++) {
    const x = ((i % 2) - 0.5) * 0.52,
      z = -0.95 + ((i / 2) | 0) * 0.55;
    A.t(0.23, 0.23, 0.5, K.oak2, x, 0.2, z, 8);
    A.t(0.245, 0.245, 0.14, K.red, x, 0.38, z, 8, { open: 1 });
  }
  A.t(0.25, 0.25, 0.5, K.black, 0, 0.68, -0.1, 8);
  A.t(0.265, 0.265, 0.14, K.red, 0, 0.86, -0.1, 8, { open: 1 });
};
const boxes = (A, y, rows, cols, c = '#5d6a73|0', top = null) => {
  for (let i = 0; i < rows; i++)
    for (let k = 0; k < cols; k++) A.b(0.52, 0.55, 0.86, c, (k - (cols - 1) / 2) * 0.62, y, (i - (rows - 1) / 2) * 1.05, { sz: 0.12 }), A.b(0.4, 0.03, 0.66, top || A.C1, (k - (cols - 1) / 2) * 0.62, y + 0.55, (i - (rows - 1) / 2) * 1.05 + 0.12); // prettier-ignore
};
const mortar = (A) =>
  A.part('mortar', 'turret', [0, 1.0, 3.9], 'y', () => {
    A.t(0.75, 0.7, 0.5, K.grey, 0, 0, 0, 12);
    A.z(0.36, 0.3, 1.5, K.dk, 0, 0.45, -0.1, 9, 0.75).userData.keep = 3;
  });
const canvas = (A) => {
  // crates and horses' stalls under canvas: soldiers and stores aboard
  A.b(1.1, 0.42, 1.5, K.linen, 0, 0.95, 0.65, { tw: 0.6 });
  A.b(1.1, 0.42, 1.3, K.linen, 0, 0.95, -0.95, { tw: 0.6 });
  A.b(0.3, 0.45, 1.5, A.S1, 0, 0.98, 0.65, { tw: 1 });
};
const ringed = (A) => {
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * PI,
      b = ((i + 1) / n) * 2 * PI;
    A.l([Math.sin(a) * 1.5, 2.9 + Math.cos(a) * 1.5, -1], [Math.sin(b) * 1.5, 2.9 + Math.cos(b) * 1.5, -1], 0.17, K.white, 4);
    A.near && A.glow(NEON.violet);
  }
};
const domes = (A) => both((k) => [2.6, -0.6, -3.4].forEach((z) => (A.dome(0.55, K.white, k * 1.15, 0.9, z, 9), A.near && A.t(0.57, 0.57, 0.06, A.C1, k * 1.15, 0.9, z, 9, { open: 1 })))); // prettier-ignore
const fins = (A) => {
  both((k) => A.slab([[-0.6, 0.3], [-2.4, 0.3], [-2.7, 1.5], [-2.2, 1.5]], 0.09, A.C1, k * 0.8)); // prettier-ignore
  A.near && (A.t(0.5, 0.5, 0.05, K.white, 0, 0.62, 0.3, 12, { open: 1 }), A.glow(NEON.violet));
};
const spire = (A) => {
  A.b(0.9, 1.3, 1.3, '#6f7b86|0', 0, 1.0, -0.4, { tw: 0.45, td: 0.5 });
  A.b(0.95, 0.12, 1.35, A.C1, 0, 1.3, -0.4);
  A.t(0.12, 0.03, 1.4, K.steel, 0, 2.2, -0.5, 6);
};
const housing = (A) => {
  A.b(1.35, 0.9, 1.9, K.grey, 0, 1.0, -1.2, { tw: 0.8, td: 0.85 });
  A.b(1.1, 0.14, 1.6, A.C1, 0, 1.9, -1.2);
  A.t(0.42, 0.4, 0.5, K.white, 0, 2.05, -1.2, 9);
  A.turret('gun_a', 0, 0.95, 4.0, 0, 0.8, 0.9, 0.42, 2, 1.1, 0.085);
};
// l: tiles on the water. Small ships are drawn larger and great ones smaller than they are, so that both can be seen and none hides its neighbour
export const MODEL = {
  cutter: { kit: 'longship', l: 3.1 },
  cog: { kit: 'cog', l: 3.9 },
  stoneship: { kit: 'galley', l: 4.6, more: thrower },
  fireship: { kit: 'fireship', l: 3.2 },
  barge: { own: 'barge', l: 3.7 },
  sloop: { kit: 'frigate', l: 3.5 },
  galleon: { kit: 'line', l: 5 },
  bombketch: { kit: 'ketch', l: 3.9 },
  powderboat: { kit: 'fishing', l: 2.7, more: powder },
  troopship: { kit: 'galleon', l: 4.3, more: canvas },
  steamfrigate: { kit: 'gunboat', l: 3.7 },
  ironclad: { kit: 'ironclad', l: 5 },
  monitor: { own: 'monitor', l: 4.3 },
  diveboat: { kit: 'submarine', l: 3 },
  steamer: { kit: 'paddler', l: 4.6 },
  destroyer: { kit: 'destroyer', l: 4 },
  battleship: { kit: 'battleship', l: 6.2 },
  gunship: { kit: 'cruiser', l: 4.9, more: mortar },
  submarine: { kit: 'submarine', l: 3.7 },
  landingship: { kit: 'troopship', l: 5 },
  flattop: { kit: 'carrier', l: 6.6 },
  missileboat: { kit: 'missile', l: 4.1 },
  cruiser: { kit: 'missile', l: 5.6, more: housing },
  arsenalship: { kit: 'container', l: 5.8, more: (A) => boxes(A, 2.1, 6, 3) },
  deepboat: { kit: 'nukesub', l: 4.4 },
  assaultship: { kit: 'amphib', l: 5.4 },
  supercarrier: { kit: 'supercarrier', l: 7.4 },
  dronecorvette: { kit: 'trimaran', l: 4.2 },
  railcruiser: { kit: 'railgun', l: 5.6 },
  strikebarge: { own: 'strikebarge', l: 4.8, more: (A) => boxes(A, 0.75, 3, 1, '#48535b|0') },
  ghostboat: { kit: 'robosub', l: 3.4 },
  hoverlander: { own: 'hoverlander', l: 4.4 },
  dronecarrier: { kit: 'dronecarrier', l: 6.8 },
  skimmer: { kit: 'trimaran', l: 4, more: spire },
  lancecruiser: { kit: 'plasma', l: 5.8 },
  skyhammer: { kit: 'launchship', l: 6 },
  abyss: { kit: 'robosub', l: 4.4, more: fins },
  dropbarge: { own: 'dropbarge', l: 4.6 },
  starcarrier: { kit: 'dronecarrier', l: 7.2, more: (A) => (ringed(A), domes(A)) },
  // of nobody's navy: traders and fishermen, by age
  trader1: { kit: 'cog', l: 3 },
  trader2: { kit: 'galleon', l: 3.6 },
  trader3: { kit: 'paddler', l: 3.8 },
  trader4: { kit: 'troopship', l: 4.2 },
  trader5: { kit: 'container', l: 4.8 },
  fisher: { kit: 'fishing', l: 2.2 },
};
export const trader = (age) => 'trader' + Math.min(5, Math.max(1, age));

// ---------------------------------------------------------------- one shape out of body and parts
// iT: the place a part turns about, and its kind with the way it looks at rest: 1 turret, 2 flag, 3 turns about y, 4 about z, 5 wheel about x, 6 oars
const KIND = { turret: 1, flag: 2, rotor: 3, wheel: 5, leg: 6 };
const tag = (g, at = [0, 0, 0], kind = 0, ry = 0) => {
  const n = g.attributes.position.count,
    a = new Float32Array(n * 4),
    r = ((((ry + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) / (2 * PI);
  for (let i = 0; i < n; i++) {
    a[i * 4] = at[0];
    a[i * 4 + 1] = at[1];
    a[i * 4 + 2] = at[2];
    a[i * 4 + 3] = kind + (kind === 1 ? r * 0.9 : 0);
  }
  g.setAttribute('iT', new THREE.BufferAttribute(a, 4));
  return g;
};
const placed = (p) => {
  const g = p.geo;
  if (p.ry) g.rotateY(p.ry);
  g.translate(...p.at);
  return tag(g, p.at, p.kind === 'rotor' && p.axis === 'z' ? 4 : KIND[p.kind] || 0, p.ry || 0);
};
const hold = new Map();
export const known = (kind, state, c1, c2) => hold.get(kind + state + c1 + c2);
export function shape(kind, state, c1, c2) {
  const key = kind + state + c1 + c2,
    old = hold.get(key);
  if (old) return old;
  const M = MODEL[kind] || MODEL.cog,
    src = M.own ? OWN[M.own] : KIT[M.kit],
    look = { c1, c2 },
    m = src.make(state, look),
    near = [tag(m.body), ...m.parts.map(placed)],
    far = [tag(m.far)];
  if (M.more && state !== 'sinking') {
    const A = new Pile(look, true, state),
      F = new Pile(look, false, state);
    F.cap = 90;
    M.more(A);
    M.more(F);
    near.push(...(A.a.length ? [tag(A.out())] : []), ...A.parts.map(placed));
    if (F.a.length) far.push(tag(F.out()));
  }
  const k = M.l / m.hull.l,
    all = (l) => {
      const g = mergeGeometries(l);
      for (const x of l) x.dispose();
      g.scale(k, k, k);
      const t = g.attributes.iT.array;
      for (let i = 0; i < t.length; i += 4) ((t[i] *= k), (t[i + 1] *= k), (t[i + 2] *= k));
      return g;
    },
    by = (l, s = k) => l.map((p) => [p[0] * k, p[1] * k, p[2] * k, p[3] * s]);
  const o = {
    near: all(near),
    far: all(far),
    l: M.l,
    w: m.hull.w * k,
    k,
    twin: m.hull.twin,
    high: src.size.h * k,
    pose: { list: m.pose.list, trim: m.pose.trim, sink: m.pose.sink * k },
    flames: by(m.wounds.flames),
    smoke: by(m.wounds.smoke),
    stacks: by(m.smoke),
    lights: by(m.lights, 1),
  };
  hold.set(key, o);
  return o;
}
// a land is left: nothing of it stays on the card
export const forget = () => {
  for (const o of hold.values()) (o.near.dispose(), o.far.dispose());
  hold.clear();
};

// ---------------------------------------------------------------- many at once
// iS: where the guns look (from the bow), how much they do, how hard the oars and wheels work, holes and cracks. iU: soot 0..1, glow of heat, turn of the oars, nothing
const HEAD = `in vec4 iT; in vec4 iS; in vec4 iU;
void turnA(inout vec2 a,float r){ float c=cos(r),s=sin(r); a=vec2(c*a.x+s*a.y,-s*a.x+c*a.y); }`;
const VERT = `{ float k=floor(iT.w+.001); vec3 q=p-iT.xyz;
  if(k==1.){ float ry=(fract(iT.w)/.9-.5)*6.28319,d=iS.x-ry; d-=6.28319*floor(d/6.28319+.5); d=clamp(d,-1.75,1.75)*iS.y; turnA(q.xz,d); turnA(n.xz,d); }
  else if(k==2.){ float l=length(q.xz); float w=sin(uTime*7.-l*9.+vS*20.)*.16*min(1.,l*2.); q.x+=w; n.z+=w*2.; }
  else if(k==3.){ float r=uTime*(2.2+vS); turnA(q.xz,r); turnA(n.xz,r); }
  else if(k==4.){ float r=uTime*21.; turnA(q.xy,r); }
  else if(k==5.){ turnA(q.yz,-iU.z*1.6); turnA(n.yz,-iU.z*1.6); }
  else if(k==6.){ float r=sin(iU.z*2.6)*.34*iS.z,u=(cos(iU.z*2.6)*.16-.06)*iS.z; q.z+=abs(q.x)*r; q.y+=abs(q.x)*u; }
  p=iT.xyz+q; } vD=iS.w; vC*=mix(1.,.22,iU.x); vE=vec3(1.,.22,.04)*iU.y;`;
let skin = null;
const _m = new THREE.Matrix4(),
  _p = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(0, 0, 0, 'YXZ'),
  _s = new THREE.Vector3(1, 1, 1);
export const hex = (c) => '#' + new THREE.Color(c[0], c[1], c[2]).getHexString();
export class Armada {
  constructor(scene, room = 24) {
    this.scene = scene;
    this.room = room;
    this.rows = new Map();
    this.far = false;
    this.wait = []; // shapes that somebody asked for and that are not made yet: one a picture
    skin ??= mat({ PLAIN: 0 }, { head: HEAD, vert: VERT });
    this.skin = skin;
    this.tris = this.calls = 0;
  }
  // make the shapes a fight needs ahead of time, the most needed first
  ask(kind, state, look) {
    const q = kind + '|' + state + '|' + look.a + '|' + look.b;
    if (!known(kind, state, look.a, look.b) && !this.wait.includes(q)) this.wait.push(q);
  }
  work(ms = 6) {
    const t = performance.now();
    while (this.wait.length && performance.now() - t < ms) shape(...this.wait.shift().split('|'));
    return this.wait.length;
  }
  begin(far = false) {
    this.far = far;
    this.t = (this.t || 0) + 1;
    for (const r of this.rows.values()) r.n = 0;
  }
  // the shape it has, or the nearest thing that is ready
  get(kind, state, look) {
    const o = known(kind, state, look.a, look.b);
    if (o) return o;
    this.ask(kind, state, look);
    return state !== 'whole' ? known(kind, 'whole', look.a, look.b) : null;
  }
  row(o) {
    const g = this.far ? o.far : o.near;
    let r = this.rows.get(g);
    if (!r) {
      const cap = this.room;
      r = { g, cap, n: 0 };
      this.make(r);
      this.rows.set(g, r);
    } else if (r.n >= r.cap) {
      const old = r.me;
      r.cap *= 2;
      this.make(r);
      r.me.instanceMatrix.array.set(old.instanceMatrix.array);
      r.s.array.set(old.geometry.attributes.iS.array);
      r.u.array.set(old.geometry.attributes.iU.array);
      this.scene.remove(old);
      old.dispose();
    }
    r.seen = this.t;
    return r;
  }
  make(r) {
    const g = new THREE.BufferGeometry();
    for (const k in r.g.attributes) if (k !== 'iS' && k !== 'iU') g.setAttribute(k, r.g.attributes[k]);
    g.setIndex(r.g.index);
    r.s = new THREE.InstancedBufferAttribute(new Float32Array(r.cap * 4), 4);
    r.u = new THREE.InstancedBufferAttribute(new Float32Array(r.cap * 4), 4);
    g.setAttribute('iS', r.s);
    g.setAttribute('iU', r.u);
    r.me = new THREE.InstancedMesh(g, this.skin, r.cap);
    r.me.frustumCulled = false;
    r.me.cast = this.far ? 0 : 2;
    for (const a of [r.me.instanceMatrix, r.s, r.u]) a.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(r.me);
  }
  put(o, x, y, z, yaw, trim, list, aim = 0, on = 0, work = 0, hurt = 0, soot = 0, hot = 0, turn = 0, size = 1) {
    const r = this.row(o),
      i = r.n++;
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(trim, yaw, list, 'YXZ')), _s.set(size, size, size));
    _m.toArray(r.me.instanceMatrix.array, i * 16);
    const s = r.s.array,
      u = r.u.array,
      j = i * 4;
    s[j] = aim;
    s[j + 1] = on;
    s[j + 2] = work;
    s[j + 3] = hurt;
    u[j] = soot;
    u[j + 1] = hot;
    u[j + 2] = turn;
    return _m;
  }
  end() {
    this.tris = this.calls = 0;
    for (const [k, r] of this.rows) {
      r.me.count = r.n;
      r.me.visible = r.n > 0;
      if (r.n) {
        this.calls++;
        this.tris += ((r.g.index ? r.g.index.count : r.g.attributes.position.count) / 3) * r.n;
        for (const a of [r.me.instanceMatrix, r.s, r.u]) {
          a.clearUpdateRanges();
          a.addUpdateRange(0, r.n * a.itemSize);
          a.needsUpdate = true;
        }
      } else if (this.t - r.seen > 1200) this.lose(k, r);
    }
  }
  lose(k, r) {
    this.scene.remove(r.me);
    r.me.dispose();
    this.rows.delete(k);
  }
  clear() {
    for (const [k, r] of this.rows) this.lose(k, r);
    this.wait.length = 0;
  }
}
