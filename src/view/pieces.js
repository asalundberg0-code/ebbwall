// Turns one Piece into kit rows, torches and cloths. Front of a piece = +z, along a wall = +x. Everything is worked out from the Piece and its look.
import { G, idx, sides, roofTip } from './kit.js';
import { city } from './city.js';
import { aged, skin_of, fields, GREAT } from './ages/pieces_age.js';
import { castle, cap, hatTip } from './ages/castles_age.js';
import { model } from './ages/models_of.js';
import { laid } from './ages/works_age.js';
import { FIELD } from './food.js';
import { warTrap, WAR_TRAPS } from './war_kit.js';
import { tall } from './levels.js';
import { fort, fortTop, covers, site } from './levels_fort.js';
import { look_level } from '../sim/upgrade.js';
const PI = Math.PI,
  H = PI / 2,
  hsh = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  },
  near = (a, b, e = 0.01) => Math.abs(a - b) < e;
export const SHAPES = { round: [26, 1.5], eight: [8, 1.6], square: [4, 1.5], wide: [4, 2.3] };
export const no_model = new Set(); // buildings that nobody has modelled yet: a plain house stands there; the Build drawer shows a sign instead
// info: { joints:[{x,z,ang..}], stairs:{p,top,y}, moat reach, torch:bool }
export function compose(q, look, y, info = {}) {
  const out = new Map(),
    L = idx(look),
    c = Math.cos(q.angle),
    s = Math.sin(q.angle),
    sh = q.dead ? 0 : Math.max(0, Math.min(1, q.hp / Math.max(q.hp_max || 1, 0.001))),
    dmg = q.dead ? 1 : sh > 0.985 ? 0 : 1 - sh,
    torches = [],
    cloths = [],
    glow = [],
    smoke = [],
    sails = [];
  let top = q.h + 1;
  const seed = hsh(q.p.x, q.p.y);
  const A = (k, x, yy, z, r = 0, sx = 1, sy = 1, sz = 1, o = {}) => {
    let a = out.get(k);
    if (!a) out.set(k, (a = []));
    a.push(
      q.p.x + c * x + s * z,
      y + yy,
      q.p.y - s * x + c * z,
      q.angle + r,
      sx,
      sy,
      sz,
      o.u ?? 0,
      L.stone,
      L.timber,
      o.roof ?? L.roof,
      o.d ?? dmg,
      q.p.x,
      q.p.y,
      y,
      (o.top ?? top) * (o.lid ? -1 : 1),
      o.pitch ?? 0,
      o.seed ?? hsh(x + q.p.x * 3, z + q.p.y * 5 + yy),
      o.c1 ?? L.c1,
      o.c2 ?? L.c2,
    );
  };
  const torch = (x, yy, z, r = 0) => {
    if (q.dead || !q.id) return;
    A('torch', x, yy, z, r);
    const a = q.angle + r;
    torches.push({
      x: q.p.x + c * x + s * z + Math.sin(a) * 0.26,
      y: y + yy + 0.34,
      z: q.p.y - s * x + c * z + Math.cos(a) * 0.26,
      k: 1,
      pr: info.pr || 0,
      o: [q.p.x, y, q.p.y, top],
    });
  };
  const cloth = (x, yy, z, w, h, r, hang) => {
    if (!q.dead)
      cloths.push([
        q.p.x + c * x + s * z,
        y + yy,
        q.p.y - s * x + c * z,
        w,
        h,
        q.angle + r,
        hang,
        seed + x * 0.13,
        L.banner,
        L.sign,
        L.c1,
        L.c2,
        y,
        top,
      ]);
  };
  const flag = (yy, x = 0, z = 0, pole = 1.7, k = 1) => {
    A('pole', x, yy, z, 0, 1, pole, 1);
    A('knob', x, yy + pole, z);
    if (!q.dead)
      cloths.push([
        q.p.x + c * x + s * z,
        y + yy + pole - 0.12,
        q.p.y - s * x + c * z,
        1.45 * k,
        0.82 * k,
        -0.35,
        0,
        seed,
        L.banner,
        L.sign,
        L.c1,
        L.c2,
        y,
        top,
      ]);
  };
  const crown = look.crown || 'square',
    cr = 'm:' + crown,
    wn = 'w_' + (look.window || 'slit');
  const lost = (x, z) => dmg > 0.25 && hsh(x * 7 + q.p.x, z * 5 + q.p.y) < (dmg - 0.2) * 1.05;
  const rubble = (k, w, d, n, r1 = 1) => {
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n - 0.5;
      A(
        k,
        u * w + (hsh(i, seed) - 0.5) * 0.4,
        0,
        (hsh(seed, i) - 0.5) * d,
        hsh(i, 3 + seed) * 6.28,
        r1 * (0.8 + 0.5 * hsh(i, seed + 1)),
        r1 * (0.8 + 0.7 * hsh(i, seed + 2)),
        r1 * (0.8 + 0.5 * hsh(i, seed + 4)),
        { d: 0.45, top: 0.6 },
      );
    }
  };
  if (info.statues && !q.dead)
    info.statues
      .slice(0, 3)
      .forEach((s, i) =>
        A(model('me_statue', look, s.king === look.region ? 1 : 0), q.w / 2 + 0.9 + i * 1.5, 0, q.d / 2 + (q.kind === 'keep' ? 1.2 : 0)),
      );
  if (q.kind === 'wall') {
    const w = q.w,
      h = q.h,
      n = Math.max(1, Math.round(w)),
      st = q.mat !== 'wood',
      u = q.a.x * c - q.a.y * s;
    top = h + (fortTop(q) || (q.top === 'roofed' ? 2.1 : q.top === 'plain' ? 0.5 : 1));
    if (q.dead) {
      rubble(st ? 'rubs' : 'rubw', w, 1, Math.ceil(w * 1.6), 1.15);
      return fin();
    }
    const made = castle(q, A, { look, h, model });
    if (made) {
      if (info.torch && w > 2) torch(0, h * 0.65, 0.62);
      if (info.cloth && w > 2.4) cloth(-w * 0.13, h - 0.4, 0.86, 0.72, h * 0.5, 0, 1);
    } else if (st) {
      A('wbody', 0, -1, 0, 0, w, h + 1 - 0.02, 1, { u });
      A('wbase', 0, 0, 0, 0, w, 1, 1, { u });
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * w,
          k = w / n;
        A('walk', x, h, 0, 0, k, 1, 1, { lid: 1 });
        if (q.top === 'plain') A('curb', x, h, 0, 0, k);
        else {
          A('battl', x, h, 0, 0, k);
          if (q.top === 'roofed') A('roofw', x, h, 0, 0, k);
          else if (crown === 'smooth') A(cr, x, h + 0.38, 0.52, 0, k);
          else if (!lost(x, 1) && !covers(q, i, n)) A(cr, x, h + 0.38, 0.52, (hsh(x, q.p.y) - 0.5) * 0.05, k);
        }
      }
      const bt = Math.max(1, Math.round(w / 4));
      for (let i = 0; i < bt; i++)
        if (w > 1.5) {
          const x = ((i + 0.5) / bt - 0.5) * w;
          A('butt', x, 0, 0, 0, 1, h / 2.6, 1);
        }
      const sl = w > 2.4 ? [-0.27, 0.27] : w > 1.6 ? [0.3] : [];
      for (const k of sl) A(wn, k * w, h * 0.5, 0.505, 0, 1, 1, 1, { seed: hsh(k, seed) });
      if (sl.length && info.torch) torch(info.torch > 1 ? 0 : w * 0.125, h * 0.65, info.torch > 1 ? -0.5 : 0.5, info.torch > 1 ? PI : 0);
      if (info.cloth && w > 2.4) cloth(-w * 0.13, h - 0.52, 0.72, 0.72, h * 0.5, 0, 1);
    } else {
      const k = w / n;
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * w;
        A('logs', x, -1, 0, 0, k, h + 1, 1);
        A(q.top === 'plain' ? 'tips' : q.top === 'roofed' ? 'tips' : 'tipsh', x, h, 0, 0, k, q.top === 'roofed' ? 0.8 : 1, 1);
        A('pwalk', x, h, 0, 0, k, 1, 1, { lid: 1 });
        if (q.top === 'roofed') A('roofp', x, h, 0, 0, k);
        if (i % 2 === 0) A('prop', x, -1, 0, 0, 1, h + 0.9, 1);
      }
      if (info.torch && w > 2) torch(0, h * 0.65, 0.36);
    }
    if (!made) fort(q, A, { n, crown, hoard: (x) => covers(q, Math.floor((x / w + 0.5) * n), n) });
    if (info.stairs) {
      const m = info.stairs;
      const zz = -(q.d / 2 + 0.4);
      A(st ? 'steps' : 'stepw', 0, 0, zz, 0, 1, h, 1);
    }
    return fin();
  }
  if (q.kind === 'tower') {
    const [N, e0] = SHAPES[q.shape] || SHAPES.round,
      e = e0 - 0.16,
      h = q.h,
      R = q.roof;
    top = h + (fortTop(q) || (R === 'open' ? 1.2 : roofTip(N, e + 0.12, R)));
    const id = N + ':' + e;
    if (q.dead) {
      A('shaft:' + id, 0, -1, 0, 0, 1, 1.7, 1, { d: 1, top: 1 });
      A('base:' + id, 0, 0, 0);
      rubble('rubs', q.w * 1.3, q.w * 1.3, 12, 1.6);
      return fin();
    }
    const made = castle(q, A, { look, h, e, model });
    if (!made) {
      A('shaft:' + id, 0, -1, 0, 0, 1, h + 0.6, 1);
      A('base:' + id, 0, 0, 0);
      A('head:' + id, 0, h, 0);
      A('floor:' + id, 0, h, 0, 0, 1, 1, 1, { lid: 1 });
      if (h >= 5) A('band:' + id, 0, Math.round(h * 0.52 * 4) / 4, 0);
      if (N === 4) for (let y1 = 1.25; y1 < h - 1.5; y1 += 1) A('quoin:' + id, 0, y1, 0);
      const F = N === 4 ? 4 : N === 8 ? 4 : 5,
        rows = Math.max(1, Math.floor((h - 1.6) / 1.6));
      for (let l = 0; l < rows; l++)
        for (let i = 0; i < F; i++) {
          const a = N === 4 ? i * H : (i / F) * 2 * PI + (N === 8 ? 0 : l * 0.6),
            z = N === 8 ? e * 1.05 * Math.cos(PI / 8) : e,
            yy = 1.95 + l * 1.6;
          if (q.shape === 'wide')
            for (const x of [-e * 0.48, e * 0.48])
              A(wn, Math.cos(a) * x + Math.sin(a) * (z + 0.01), yy, -Math.sin(a) * x + Math.cos(a) * (z + 0.01), a);
          else A(wn, Math.sin(a) * (z + 0.005), yy, Math.cos(a) * (z + 0.005), a);
        }
    }
    let capped = 0;
    const C1 = sides(N, e + 0.12);
    if (made) {
      // its own battlements and roof
    } else if (R === 'hoarding') A('hoarding:' + id, 0, h, 0);
    else {
      for (const [x, z, a] of C1)
        if (crown === 'smooth' ? 1 : !lost(x, z)) A(cr, x, h + 0.36, z, a, crown === 'smooth' ? 1.0 : N === 4 && a % H > 0.1 ? 1.05 : 1);
      capped = R !== 'open' && cap(q, A, { look, e, h, model });
      if (R !== 'open' && !capped) A(R + ':' + id, 0, h, 0);
    }
    if (q.arm && q.arm !== 'archers') {
      A('a_' + q.arm, 0, h + 0.02, q.arm === 'thrower' ? 0.1 : 0, 0, 1, 1, 1, { d: 0 });
      if (q.arm === 'beacon') {
        glow.push({ x: q.p.x, y: y + h + 1.35, z: q.p.y, k: 2.4, s: 1.0 });
        torches.push({ x: q.p.x, y: y + h + 1.7, z: q.p.y, k: 2.6, pr: 3, bare: 1 });
      }
      if (q.arm === 'pots')
        for (const [x, z] of [
          [-0.45, 0.4],
          [0.45, 0.4],
          [0, -0.45],
        ])
          glow.push({ x: q.p.x + c * x + s * z, y: y + h + 0.62, z: q.p.y - s * x + c * z, s: 0.22 });
    }
    if (!made) fort(q, A, { N, e, id, crown });
    const tip = made ? hatTip(q, e) : capped ? e * 2.1 : 0;
    if (R === 'open') flag(h, q.arm === 'archers' || !q.arm ? 0 : -e * 0.7, q.arm === 'archers' || !q.arm ? 0 : -e * 0.7, 2.4, 1.1);
    else flag(h + (tip || roofTip(N, e, R) - 0.6), 0, 0, 1.15, 1);
    if (q.id) {
      torch(N === 4 ? 0.9 : 0, Math.min(2.7, h * 0.55), N === 4 ? e : e + 0.01);
      if (h >= 6) cloth(0, h - 0.85, e + 0.36, 0.85, Math.min(2.6, h * 0.32), 0, 1);
    }
    return fin();
  }
  if (q.kind === 'gate') {
    const h = q.h,
      d = q.d,
      k = q.w / 4,
      z = d / 2 - (q.sub === 'twin' ? 0.55 : 0.1);
    top = h + (fortTop(q) || 1.4);
    if (q.dead) {
      for (const x of [-1.6, 1.6]) A('pier', x * k, -1, 0, 0, 1.2, 2.1, 1.6, { d: 1 });
      rubble('rubs', q.w * 1.1, d, 11, 1.6);
      return fin();
    }
    const made = castle(q, A, { look, h, k, model });
    if (!made) A('gate:' + q.sub, 0, 0, 0, 0, k);
    const cx = q.sub === 'twin' ? [-0.38, 0.38] : [-1.65, -0.55, 0.55, 1.65];
    for (const f of made ? [] : [1, -1])
      for (const x of cx)
        if (crown === 'smooth' || !lost(x, f))
          A(cr, x * k, h + 0.36, f * (z + 0.02), f < 0 ? PI : 0, crown === 'smooth' ? (q.sub === 'twin' ? 0.7 : 1.05) : 1);
    if (q.sub === 'twin' && !made)
      for (const x of [-1, 1])
        for (const f of [1, -1])
          for (const [X, Z, a] of sides(26, 0.98 + 0.07))
            if (Math.sign(Z) === f || Math.abs(Z) < 0.3) A(cr, (x * 1.58 + X) * k, h + 0.92, f * (d / 2 - 0.98) * 0.72 + Z, a, 0.8, 0.9, 1);
    const op = Math.max(q.open ? 1 : 0, info.wide || 0) * 1.32;
    A('leaf', -0.95 * k, 0, z - 0.55, -op, k);
    A('leaf', 0.95 * k, 0, z - 0.55, PI + op, k, 1, 1);
    if (q.sub !== 'twin' && !made) for (const x of [-1.5, 1.5]) A(wn, x * k, h * 0.56, z + 0.12, 0);
    for (const x of made ? [] : [-0.62, 0.62]) A('w_lit', x * k * (q.sub === 'twin' ? 0.8 : 1), h - 0.95, z + 0.01, 0, 0.62, 0.62, 1);
    if (!made) fort(q, A, { k, z, crown });
    if (q.sub === 'bridge') {
      const len = info.reach || 3.2,
        a = info.lift ?? (q.raised ? 1 : 0),
        p = -a * 1.42;
      A('deck', 0, 0.1, d / 2 + 0.02, 0, k, 1, len, { pitch: p });
      for (const x of [-0.86, 0.86]) {
        const y1 = h - 0.62,
          z1 = d / 2 + 0.72,
          y2 = 0.1 + Math.sin(-p) * len * 0.92,
          z2 = d / 2 + 0.02 + Math.cos(p) * len * 0.92,
          dy = y2 - y1,
          dz = z2 - z1;
        A('stick', x * k, y1, z1, 0, 1, Math.hypot(dy, dz), 1, { pitch: Math.atan2(dz, dy) });
      }
    }
    if (q.id) {
      const x = q.sub === 'twin' ? 1.58 : 1.32;
      for (const f of [-1, 1]) {
        torch(f * x * k, 2.2, q.sub === 'twin' ? d / 2 + 0.03 : z + 0.1);
        {
          const gt = q.level > 2 && q.sub !== 'twin';
          cloth(
            f * (q.sub === 'twin' ? 1.58 : 1.68) * k,
            h - 0.55 + (q.sub === 'twin' ? 0.55 : 0),
            q.sub === 'twin' ? d / 2 + 0.24 : gt ? z + 0.52 : z + 0.34,
            0.72,
            1.35,
            0,
            1,
          );
        }
      }
      torch(1.45 * k, 2.0, -z, PI);
    }
    flag(
      h,
      q.sub === 'twin' ? 1.58 * k : 0,
      q.sub === 'twin' ? -(d / 2 - 0.98) * 0.72 : -0.3,
      (q.sub === 'twin' ? 2.6 : 2.2) + (q.level > 2 ? (q.sub === 'twin' ? 1.8 : 1.0) : 0),
      1.05,
    );
    return fin();
  }
  if (q.kind === 'keep') {
    const st = (q.stage || 1) - 1,
      e = q.w / 2 - 0.35,
      h = q.h,
      sub = q.sub || 'square',
      N = sub === 'round' ? 26 : 4,
      id = N + ':' + e;
    const M = sub === 'round' ? 36 : 4,
      I = M + ':' + e;
    top = h + 4;
    if (q.dead) {
      A('shaft:' + I, 0, -1, 0, 0, 1, 2.6, 1, { d: 1 });
      rubble('rubs', q.w * 1.2, q.w * 1.2, 22, 2);
      return fin();
    }
    A('shaft:' + I, 0, -1, 0, 0, 1, h + 0.6, 1);
    A('base:' + I, 0, 0, 0);
    A('head:' + I, 0, h, 0);
    A('floor:' + I, 0, h, 0, 0, 1, 1, 1, { lid: 1 });
    for (const y1 of [h * 0.36, h * 0.68]) A('band:' + I, 0, y1, 0);
    if (sub !== 'round') for (let y1 = 1.25; y1 < h - 1.4; y1 += 1) A('quoin:' + I, 0, y1, 0);
    for (const [x, z, a] of sides(M, e + 0.12)) if (crown === 'smooth' || !lost(x, z)) A(cr, x, h + 0.36, z, a);
    const big = look.window === 'cross' || look.window === 'slit' ? wn : look.window === 'arch' ? 'w_arch' : 'w_lit',
      lv = Math.max(1, Math.round((h - 2.4) / 2.1));
    if (sub === 'round') {
      const F = 8 + st * 2;
      for (let l = 0; l < lv; l++)
        for (let i = 0; i < F; i++) {
          const a = ((i + (l % 2 ? 0.5 : 0)) / F) * 2 * PI;
          if (l === 0 && Math.abs(Math.sin(a / 2)) < 0.3) continue;
          const y1 = 2.3 + l * 2.1;
          A(l % 2 ? 'w_lit' : big, Math.sin(a) * (e + 0.005), y1, Math.cos(a) * (e + 0.005), a, 1.15, 1.25, 1);
        }
    } else
      for (let i = 0; i < 4; i++) {
        const a = i * H;
        for (let l = 0; l < lv; l++)
          for (const x of [-0.52, 0, 0.52]) {
            if ((i === 0 && l === 0 && x === 0) || (i === 0 && x === 0 && h > 7)) continue;
            const X = x * e,
              y1 = 2.35 + l * 2.1;
            A(l ? 'w_lit' : big, Math.cos(a) * X + Math.sin(a) * (e + 0.01), y1 + 0.1, -Math.sin(a) * X + Math.cos(a) * (e + 0.01), a, 1.15, 1.25, 1);
          }
        if (sub === 'hall' || st > 0)
          for (const x of [-0.78, -0.26, 0.26, 0.78]) {
            if (i === 0 && Math.abs(x) < 0.5) continue;
            const X = x * e;
            A('butt', Math.cos(a) * X + Math.sin(a) * (e - 0.5), 0, -Math.sin(a) * X + Math.cos(a) * (e - 0.5), a, 1.1, h / 2.9, 1);
          }
      }
    if (sub === 'square') {
      for (const x of [-1, 1]) for (const z of [-1, 1]) A('turret:' + (1.7 + st * 0.3), x * (e - 0.05), h, z * (e - 0.05));
      A(`kroof:4:${(e - 1.45).toFixed(2)}:${(e * 0.75).toFixed(2)}`, 0, h, 0);
      top = h + 4;
      flag(h + 4.8 + st * 0.3, e - 0.05, e - 0.05, 1.1, 1.1);
      flag(h + 4.8 + st * 0.3, -e + 0.05, -e + 0.05, 1.1, 1.1);
    } else if (sub === 'round') {
      A(`kroof:36:${(e - 1.35).toFixed(2)}:${(e * 1.15).toFixed(2)}`, 0, h, 0);
      flag(h + e * 1.15 + 0.9, 0, 0, 1.3, 1.5);
    } else {
      A('hall:' + e, 0, h, 0);
      const rh = (e - 1.35) * 1.75;
      flag(h + 1 + rh, 0, e - 1.1, 1.4, 1.2);
      flag(h + 1 + rh, 0, -e + 1.1, 1.4, 1.2);
    }
    const f = sub === 'round' ? e - 0.12 : e;
    A('kdoor:0', 0, 0, f);
    torch(1.35, 2.1, f + (sub === 'round' ? -0.05 : 0.02));
    torch(-1.35, 2.1, f + (sub === 'round' ? -0.05 : 0.02));
    if (h >= 6) cloth(0, h - 0.9, f + 0.34, 1.15, h - 4.2, 0, 1);
    return fin();
  }
  if (q.kind === 'trap' && WAR_TRAPS.includes(q.sub)) {
    const sw = [];
    top = 0.9;
    top = warTrap(q, A, info, sw, y);
    for (const [x, yy, z, r, k, t] of sw)
      sails.push({
        x: q.p.x + c * x + s * z,
        y: y + yy,
        z: q.p.y - s * x + c * z,
        a: q.angle + r,
        st: L,
        p: [q.p.x, q.p.y],
        y0: y,
        top: t,
        k,
        id: q.id,
      });
    if (q.sub === 'oil' && !q.dead && sw.length) {
      const v = sw[0],
        [X, Z] = [q.p.x + c * v[0] + s * v[2], q.p.y - s * v[0] + c * v[2]];
      glow.push({ x: X, y: y + v[1] - 0.72, z: Z, s: 0.26 });
    }
    return fin();
  }
  if (q.kind === 'trap') {
    top = laid(q, A, look);
    if (top) return fin();
    top = 0.5;
    if (!q.dead) A(q.sub, 0, 0, 0, 0, 1, 1, 1, { d: 0 });
    if (q.sub === 'tar' && q.dead) A('tar', 0, 0, 0, 0, 1, 0.2, 1);
    return fin();
  }
  if (q.kind === 'house') {
    top = FIELD.has(q.sub) ? (q.sub === 'farm' ? 0.6 : 2.6) : tall(q);
    const world = (x, z) => [q.p.x + c * x + s * z, q.p.y - s * x + c * z];
    if (q.dead && FIELD.has(q.sub)) return fin();
    if (!q.dead && (q.place || q.city || !['house', 'barracks', 'yard', 'well', 'market'].includes(q.sub) || skin_of(q, look))) {
      const sm = [],
        sl = [];
      const h = {
        seed: info.seed ?? seed,
        turn: info.turn || 0,
        roofs: info.roofs || [L.roof],
        smoke: sm,
        sails: sl,
        flag,
        cloth: (x, yy, z, w, hh) => cloth(x, yy, z, w, hh, 0, 1),
        lamp: (x, yy, z, k) => {
          const [X, Z] = world(x, z);
          torches.push({ x: X, y: y + yy, z: Z, k, pr: 1, bare: 1 });
        },
      };
      const great = GREAT[q.sub]; // a great work has its own picture first
      if ((!great && aged(q, A, h, look, info.row)) || city(q, FIELD.has(q.sub) ? fields(q, A, look) : A, h) || (great && aged(q, A, h, look))) {
        for (const [x, yy, z, k, w] of sm) {
          const [X, Z] = world(x, z);
          smoke.push({ x: X, y: y + yy, z: Z, k, w: w ? q : 0 });
        }
        for (const [x, yy, z, k, sc, turn] of sl) {
          const [X, Z] = world(x, z);
          sails.push({ x: X, y: y + yy, z: Z, a: q.angle, st: L, p: [q.p.x, q.p.y], y0: y, top, k, sc, turn, id: q.id });
        }
        return fin();
      }
    }
    if (!q.dead && (q.sub === 'house' || q.sub === 'barracks')) {
      const v = Math.floor(seed * 3.999),
        [X, Z] = q.sub === 'house' ? world(v % 2 ? 0.5 : -0.52, -0.55) : world(1.4, -0.4);
      smoke.push({ x: X, y: y + (q.sub === 'house' ? 3.1 : 3.15), z: Z, k: 0.35 });
    }
    if (q.dead) {
      rubble('rubw', q.w, q.d, 9, 1.5);
      rubble('rubs', q.w * 0.8, q.d * 0.8, 4, 1);
      return fin();
    }
    if (q.sub !== 'house' && !G[q.sub]) no_model.add(q.sub);
    A(q.sub !== 'house' && G[q.sub] ? q.sub : 'house' + Math.floor(seed * 3.999), 0, 0, 0); // a building without a picture of its own yet stands as a house
    if (q.sub === 'barracks') flag(2.6, -2.0, 0, 1.7, 0.9);
    if (q.sub === 'market') flag(2.4, 0, 0, 0.7, 0.8);
  }
  return fin();
  function fin() {
    if (q.job && !q.dead) {
      const o = look_level(q);
      const cr = [];
      site(q, A, q.job[1] < 0 ? -1 : Math.floor(o.building * 8.999) / 8, cr);
      for (const m of cr)
        sails.push({
          ...m,
          k: 'crane',
          x: q.p.x + c * m.lx + s * m.lz,
          y,
          z: q.p.y - s * m.lx + c * m.lz,
          a: q.angle,
          st: L,
          p: [q.p.x, q.p.y],
          y0: y,
          top: m.h + 3,
        });
    }
    return { out, torches, cloths, glow, smoke, sails, top };
  }
}
// where wall ends meet at an angle, or end in the open: a round pier
export function joints(pieces) {
  const m = new Map(),
    tw = [];
  for (const q of pieces) {
    if (q.kind === 'tower') tw.push(q);
    if (q.kind !== 'wall' && q.kind !== 'gate') continue;
    for (const [e, o] of [
      [q.a, q.b],
      [q.b, q.a],
    ]) {
      const k = Math.round(e.x * 20) + ',' + Math.round(e.y * 20);
      if (!m.has(k)) m.set(k, { x: e.x, z: e.y, l: [] });
      m.get(k).l.push({ q, a: Math.atan2(o.x - e.x, o.y - e.y) });
    }
  }
  const out = [];
  for (const j of m.values()) {
    if (tw.some((t) => Math.hypot(t.p.x - j.x, t.p.y - j.z) < t.w / 2 + 0.1)) continue;
    const w = j.l.filter((v) => v.q.kind === 'wall');
    if (!w.length || j.l.length > w.length) continue;
    if (w.length === 2) {
      const d = Math.abs(Math.atan2(Math.sin(w[0].a - w[1].a), Math.cos(w[0].a - w[1].a)));
      if (d > PI - 0.06 && near(w[0].q.h, w[1].q.h) && w[0].q.mat === w[1].q.mat) continue;
    }
    out.push({ x: j.x, z: j.z, w });
  }
  return out;
}
export function pier(j, lookOf, y) {
  const live = j.w.filter((v) => !v.q.dead);
  if (!live.length) return null;
  const b = live.reduce((a, v) => (v.q.h > a.q.h || (v.q.mat === 'stone' && a.q.mat !== 'stone') ? v : a)),
    q = b.q,
    L = idx(lookOf(q)),
    out = new Map(),
    st = q.mat !== 'wood',
    h = q.h,
    crown = lookOf(q).crown || 'square',
    dmg = 1 - Math.min(1, q.hp / Math.max(q.hp_max || 1, 0.001));
  const A = (k, x, yy, z, r = 0, sx = 1, sy = 1, sz = 1, lid = 0) => {
    let a = out.get(k);
    if (!a) out.set(k, (a = []));
    a.push(
      j.x + x,
      y + yy,
      j.z + z,
      r,
      sx,
      sy,
      sz,
      0,
      L.stone,
      L.timber,
      L.roof,
      dmg,
      j.x,
      j.z,
      y,
      (h + 1) * (lid ? -1 : 1),
      0,
      hsh(j.x + x, j.z + z),
      L.c1,
      L.c2,
    );
  };
  if (!st) {
    A('pend', 0, -1, 0, b.a, 1, h + 1.55, 1);
    A('pendt', 0, h + 0.55, 0, b.a);
    return out;
  }
  A('pier', 0, -1, 0, 0, 1, h + 0.95, 1);
  A('pierb', 0, 0, 0);
  A('pierh', 0, h, 0);
  A('pierf', 0, h, 0, 0, 1, 1, 1, 1);
  if (q.level > 1) A(q.level > 2 ? 'u_proof' : 'u_pcap', 0, h, 0, 0, 1, q.level > 2 && q.top === 'roofed' ? 1.15 : 1, 1);
  if (q.top !== 'plain') {
    let fx = 0,
      fz = 0;
    for (const v of live) {
      fx += Math.sin(v.q.angle);
      fz += Math.cos(v.q.angle);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 2 * PI;
      if (live.some((v) => Math.cos(a - v.a) > 0.55)) continue;
      if (live.length > 1 && Math.sin(a) * fx + Math.cos(a) * fz < -0.2) continue;
      A('pierp', 0, h, 0, a);
      if (i % 2 === 0 || crown === 'smooth') A('m:' + crown, Math.sin(a) * 0.56, h + 0.38, Math.cos(a) * 0.56, a, crown === 'smooth' ? 0.45 : 0.8);
    }
  }
  return out;
}
