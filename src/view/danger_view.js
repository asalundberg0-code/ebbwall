// How a danger looks: its sign grows while you still have time, then the blow, then what stays. Drawn with the smoke and flames of the stage, plus one sheet of water.
//   danger_fire(stage, S, t, far)   once a frame from stage.fire1(). Reads c.dangers only (sim/danger.js) and remembers the last blow for a minute.
import * as THREE from 'three';
import { DANGERS } from '../sim/danger.js';
import { pc } from '../sim/slots.js';
import { U } from './gl.js';

const STAY = 50, // seconds a blow stays in the picture
  FAR = 420, // tiles: from farther away nothing is drawn
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  rand = (i) => {
    const s = Math.sin(i * 12.9898) * 43758.5453;
    return s - Math.floor(s);
  };
// a column of smoke, r wide
function column(S, x, y, z, r, col, al, t, n = 9) {
  for (let q = 0; q < n; q++) {
    const a = (q / n + t * 0.05) % 1;
    S.put(
      x + Math.pow(a, 1.5) * r * 5 + Math.sin(q * 3 + a * 4) * r * 0.4,
      y + Math.pow(a, 0.8) * r * 8,
      z - a * r * 1.4,
      r * (0.8 + a * 2.6),
      2,
      (q * 0.31) % 1,
      ...col,
      al * Math.pow(1 - a, 1.2) * Math.min(1, a * 7),
    );
  }
}
// n soft puffs lying over a circle
function cover(S, H, p, r, n, size, up, col, al, t, drift = 0.02) {
  for (let i = 0; i < n; i++) {
    const a = rand(i + 1) * 6.283 + t * drift * (rand(i + 7) - 0.5),
      d = Math.sqrt(rand(i + 31)) * r,
      x = p.x + Math.sin(a) * d,
      z = p.y + Math.cos(a) * d;
    S.put(x, H(x, z) + up * (0.6 + 0.8 * rand(i + 3)), z, size * (0.7 + 0.6 * rand(i + 5)), 2, (i * 0.31) % 1, ...col, al);
  }
}
// n black birds in circles, up over the roofs
function crows(S, H, p, r, n, up, t, al) {
  for (let i = 0; i < n; i++) {
    const a = rand(i + 81) * 6.283 + t * (0.35 + 0.3 * rand(i + 83)),
      d = r * (0.3 + 0.7 * rand(i + 85)),
      x = p.x + Math.sin(a) * d,
      z = p.y + Math.cos(a) * d,
      y = H(p.x, p.y) + up + 4 * rand(i + 87) + Math.sin(t + i) * 0.6,
      w = 0.15 + 0.05 * Math.sin(t * 9 + i * 2);
    for (const s of [-1, 1]) S.put(x + Math.cos(a) * 0.17 * s, y + w * 0.9, z - Math.sin(a) * 0.17 * s, w, 2, 0.1, 0.03, 0.03, 0.04, al);
  }
}
const GREY = [0.3, 0.28, 0.27],
  BLACK = [0.1, 0.09, 0.09],
  WHITE = [0.95, 0.97, 1],
  DUST = [0.62, 0.52, 0.4],
  YELLOW = [0.42, 0.37, 0.2],
  PALE = [0.5, 0.56, 0.34];
// look -> what is drawn. o = { p, r, k: 0..1 the time of the sign that is gone, hit: seconds since the blow or -1, fade: 1..0 }
const LOOK = {
  snowfall(S, H, o, t) {
    if (o.hit < 0) return cover(S, H, o.p, o.r * 0.8, 5 + Math.round(6 * o.k), 0.7, 1.6, WHITE, 0.35 + 0.3 * o.k, t, 0.3);
    const a = clamp(o.hit / 6, 0, 1);
    cover(S, (x, z) => H(x, z) + (1 - a) * 9, o.p, o.r, 46, 2.6 + a * 2, 0.8, WHITE, 0.75 * o.fade, t, 0.1);
  },
  snow(S, H, o, t) {
    if (o.hit < 0) cover(S, H, { x: o.p.x, y: o.p.y - 60 + 30 * o.k }, 34, 16, 13, 16, WHITE, 0.3 + 0.3 * o.k, t);
  },
  locusts(S, H, o, t) {
    const away = o.hit < 0 ? 12 + 70 * (1 - o.k) : 0,
      u = 2.2,
      up = o.hit < 0 ? 5 : 1.2 + 4 * (1 - o.fade);
    for (let i = 0; i < 150; i++) {
      const a = rand(i) * 6.283 + t * (0.5 + rand(i + 4)),
        d = o.r * Math.sqrt(rand(i + 9)) * (o.hit < 0 ? 0.6 : 1),
        x = o.p.x + Math.sin(u) * away + Math.sin(a) * d,
        z = o.p.y + Math.cos(u) * away + Math.cos(a) * d;
      S.put(x, H(x, z) + up * (0.5 + rand(i + 2)) + Math.sin(t * 5 + i) * 0.4, z, 0.5 + 0.35 * rand(i + 6), 2, rand(i), 0.09, 0.07, 0.02, o.fade);
    }
    if (o.hit < 0) cover(S, H, { x: o.p.x + Math.sin(u) * away, y: o.p.y + Math.cos(u) * away }, o.r * 0.5, 9, 4.5, 6, [0.2, 0.16, 0.08], 0.4, t);
  },
  fire(S, H, o, t) {
    const y = H(o.p.x, o.p.y);
    if (o.hit < 0) {
      column(S, o.p.x, y + 0.6, o.p.y, 0.7 + o.k * 1.2, GREY, 0.55, t);
      S.put(o.p.x, y + 0.5, o.p.y, 1.2 + o.k, 1, 0.3, 1, 1, 1, 1);
      return S.put(o.p.x, y + 0.8, o.p.y, 5, 0, 0, 1, 0.4, 0.1, 0.3);
    }
    const r = o.r * clamp(o.hit / 20, 0.25, 1);
    for (let i = 0; i < 26; i++) {
      const a = rand(i + 2) * 6.283,
        d = r * (0.55 + 0.45 * rand(i + 8)),
        x = o.p.x + Math.sin(a) * d,
        z = o.p.y + Math.cos(a) * d;
      S.put(x, H(x, z) + 0.6, z, (1.2 + 0.4 * Math.sin(t * 8 + i * 2)) * o.fade, 1, rand(i), 1, 1, 1, 1);
      if (i % 4 === 0) column(S, x, H(x, z) + 1, z, 1.3, BLACK, 0.5 * o.fade, t + i, 5);
    }
    S.put(o.p.x, y + 1 + r, o.p.y, r * 1.6, 0, 0, 1, 0.36, 0.08, 0.3 * o.fade);
  },
  quake(S, H, o, t) {
    if (o.hit < 0) return cover(S, H, o.p, 14, 6, 0.6, 0.2, DUST, 0.3, t, 0.4);
    if (o.hit < 14) cover(S, H, o.p, 24, 48, 1.4 + o.hit * 0.22, 0.4 + o.hit * 0.1, DUST, 0.6 * (1 - o.hit / 14), t, 0.1);
  },
  eruption(S, H, o, t) {
    const y = H(o.p.x, o.p.y) + 1,
      k = o.hit < 0 ? o.k : 1.6;
    column(S, o.p.x, y, o.p.y, 2.5 + 3 * k, BLACK, 0.7 * o.fade, t, 18);
    S.put(o.p.x, y + 9 + 6 * k, o.p.y, 14 + 10 * k, 0, 0, 1, 0.3, 0.05, (0.3 + 0.2 * k) * o.fade);
    if (o.hit >= 0)
      for (let i = 0; i < 44; i++) {
        const a = (t * 0.22 + rand(i)) % 1,
          u = rand(i + 3) * 6.283,
          d = a * (10 + 34 * rand(i + 5));
        S.put(o.p.x + Math.sin(u) * d, y + 60 * a * (1 - a) + 1 - a * 6, o.p.y + Math.cos(u) * d, 1.1, i % 2, rand(i), 1, 0.5, 0.15, o.fade);
      }
  },
  meteor(S, H, o, t) {
    const y = H(o.p.x, o.p.y);
    if (o.hit < 0) {
      const h = 34 + 60 * (1 - o.k),
        x = o.p.x - h * 0.5,
        z = o.p.y - h * 0.4;
      for (let i = 0; i < 12; i++)
        S.put(x - i * 1.1, y + h + i * 1.6, z - i * 0.9, (1 + 2.4 * o.k) * (1 - i / 13), i ? 0 : 1, 0.2, 1, 0.75, 0.45, 0.9 - i * 0.07);
      return;
    }
    const a = clamp(o.hit / 9, 0, 1);
    if (o.hit < 3) S.put(o.p.x, y + 24, o.p.y, 40, 0, 0, 1, 0.8, 0.5, 1 - o.hit / 3);
    for (let i = 0; i < 40; i++) {
      const u = (i / 40) * 6.283,
        d = o.r * (0.3 + a * 1.4);
      S.put(o.p.x + Math.sin(u) * d, y + 1 + a * 2, o.p.y + Math.cos(u) * d, 2 + a * 4, 2, rand(i), ...DUST, 0.7 * (1 - a));
    }
    column(S, o.p.x, y, o.p.y, 4, BLACK, 0.6 * o.fade, t, 14);
  },
  lights(S, H, o, t) {
    for (let i = 0; i < 40; i++) {
      const x = o.p.x + (i - 20) * 5,
        z = o.p.y - 60 + Math.sin(i * 0.4 + t * 0.2) * 9;
      S.put(x, 36 + Math.sin(i * 0.7 + t * 0.4) * 4, z, 14, 0, 0, 0.15, 0.9, 0.5 + 0.3 * Math.sin(i * 0.3 + t * 0.1), (0.1 + 0.12 * o.k) * o.fade);
    }
  },
  // sickness: a pale mist creeps between the houses, small fires of herbs burn against it, crows turn over the roofs
  sick(S, H, o, t) {
    const k = o.hit < 0 ? 0.35 + 0.65 * o.k : o.fade,
      r = Math.max(6, Math.min(o.r, 20)),
      n = r < 8 ? 2 : 5;
    cover(S, H, o.p, r, 34, 3.4, 2.6, PALE, 0.22 * k, t, 0.12);
    for (let i = 0; i < n; i++) {
      const a = rand(i + 61) * 6.283,
        d = r * (0.35 + 0.5 * rand(i + 71)),
        x = o.p.x + Math.sin(a) * d,
        z = o.p.y + Math.cos(a) * d,
        y = H(x, z);
      S.put(x, y + 0.4, z, 0.7 + 0.12 * Math.sin(t * 9 + i), 1, rand(i), 1, 1, 1, k);
      column(S, x, y + 0.7, z, 0.45, [0.44, 0.47, 0.36], 0.6 * k, t + i, 7);
    }
    crows(S, H, o.p, r * 0.7, Math.round(14 * k), 9, t, k);
  },
  // no rain: the ground gives its dust to every wind, and the air over the fields glows
  dry(S, H, o, t) {
    const k = o.hit < 0 ? 0.25 + 0.75 * o.k : o.fade,
      r = Math.max(16, Math.min(o.r, 34));
    cover(S, H, o.p, r, 34, 4.2, 3.2, [0.76, 0.62, 0.38], 0.17 * k, t, 0.03);
    S.put(o.p.x, H(o.p.x, o.p.y) + 7, o.p.y, r * 1.3, 0, 0, 1, 0.62, 0.2, 0.09 * k);
    // dust devils walk over the fields
    for (let j = 0; j < 4; j++) {
      const a = rand(j + 11) * 6.283 + t * 0.05 * (j % 2 ? 1 : -1),
        d = r * (0.35 + 0.5 * rand(j + 17)),
        x = o.p.x + Math.sin(a) * d,
        z = o.p.y + Math.cos(a) * d,
        y = H(x, z);
      for (let i = 0; i < 12; i++) {
        const h = i / 12,
          u = t * 5 + i * 1.1 + j;
        S.put(x + Math.sin(u) * (0.3 + h), y + 0.2 + h * 5, z + Math.cos(u) * (0.3 + h), 0.6 + h * 1.5, 2, rand(i), ...DUST, 0.42 * k * (1 - h * 0.7));
      }
    }
  },
  // a strike: barrels burn on the square, torches move round it, and the smoke is only theirs
  crowd(S, H, o, t) {
    const k = o.hit < 0 ? 0.3 + 0.7 * o.k : o.fade,
      n = Math.round(8 + 34 * k);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.571 + 0.6,
        x = o.p.x + Math.sin(a) * 5.5,
        z = o.p.y + Math.cos(a) * 5.5,
        y = H(x, z);
      S.put(x, y + 0.9, z, 1.1 + 0.15 * Math.sin(t * 8 + i * 2), 1, rand(i), 1, 1, 1, k);
      S.put(x, y + 1, z, 5, 0, 0, 1, 0.45, 0.12, 0.28 * k);
      column(S, x, y + 1.3, z, 0.55, BLACK, 0.5 * k, t + i, 7);
    }
    for (let i = 0; i < n; i++) {
      const a = rand(i + 21) * 6.283 + t * (0.05 + 0.05 * rand(i + 5)),
        d = 4 + 9 * Math.sqrt(rand(i + 41)),
        x = o.p.x + Math.sin(a) * d,
        z = o.p.y + Math.cos(a) * d,
        y = H(x, z) + 2 + 0.18 * Math.sin(t * 4 + i * 1.7);
      S.put(x, y, z, 0.42, 1, rand(i), 1, 1, 1, 1);
      S.put(x, y, z, 1.7, 0, 0, 1, 0.5, 0.15, 0.3);
    }
    cover(S, H, o.p, 12, 12, 2, 1.5, DUST, 0.16 * k, t, 0.3);
  },
  smog(S, H, o, t) {
    cover(S, H, o.p, o.r + 6, 30, 9, 4.5, YELLOW, (o.hit < 0 ? 0.06 + 0.1 * o.k : 0.2) * o.fade, t, 0.05);
  },
};

// one round sheet of water, there only while a flood is
function water(stage, o) {
  let W = stage.flood_sheet;
  if (!o) {
    if (W) W.visible = false;
    return;
  }
  if (!W) {
    W = stage.flood_sheet = new THREE.Mesh(
      new THREE.RingGeometry(0, 1, 48, 8).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x5b6a5c, transparent: true, depthWrite: false, vertexColors: true }),
    );
    // it thins out toward its rim
    const P = W.geometry.attributes.position,
      C = new Float32Array(P.count * 4).fill(1);
    for (let i = 0; i < P.count; i++) C[i * 4 + 3] = clamp((1 - Math.hypot(P.getX(i), P.getZ(i))) * 3, 0, 1);
    W.geometry.setAttribute('color', new THREE.BufferAttribute(C, 4));
    W.frustumCulled = false;
    stage.scene.add(W);
  }
  const up = o.hit < 0 ? -0.5 + 0.52 * o.k : 0.45 * Math.min(1, o.hit / 8) * o.fade - 1.2 * (1 - o.fade);
  W.visible = true;
  W.position.set(o.p.x, stage.w.height(o.p) + up, o.p.y);
  W.scale.setScalar(o.r + 12);
  const n = 1 - 0.75 * U.uNight.value;
  W.material.color.setRGB(0.3 * n, 0.36 * n, 0.3 * n);
  W.material.opacity = 0.72 * (o.hit < 0 ? 0.6 + 0.4 * o.k : o.fade);
}

export function danger_fire(stage, S, t, far) {
  const c = stage.c,
    K = c?.dangers;
  let wet = null;
  if (K && stage.big && !stage.battle) {
    const D = K.now,
      H = (x, z) => stage.w.height({ x, y: z });
    let M = stage.last_blow;
    if (M && (M.c !== c || t - M.t > STAY || t < M.t)) M = stage.last_blow = null;
    if (D?.stage === 'blow' && M?.key !== D.id + D.t)
      M = stage.last_blow = {
        c,
        key: D.id + D.t,
        look: DANGERS[D.id].look,
        p: { ...D.p },
        r: D.r,
        t,
        soft: D.care ? Math.max(D.care.build, D.care.work) : 1,
      };
    const put = (look, o) => {
      if (far(o.p.x, 0, o.p.y) > FAR || S.n > 1000 || stage.fog?.hidden(o.p.x, o.p.y)) return;
      if (look === 'flood') wet = o;
      else LOOK[look]?.(S, H, o, t);
    };
    if (D?.stage === 'sign') {
      const all = D.warn || DANGERS[D.id].warn,
        left = D.at - pc(c);
      put(DANGERS[D.id].look, { p: D.p, r: D.r, k: clamp(1 - left / all, 0, 1), hit: -1, fade: 1 });
    }
    if (M && M.soft > 0) put(M.look, { p: M.p, r: M.r, k: 1, hit: t - M.t, fade: clamp((STAY - t + M.t) / 14, 0, 1) * clamp(M.soft * 1.4, 0.3, 1) });
    for (const e of K.on) {
      if (e.x.smog && far(e.p.x, 0, e.p.y) <= FAR) put('smog', { p: e.p, r: 16, k: 1, hit: 1, fade: clamp(e.k + 0.2, 0, 1) });
      // what goes on for days goes on in the picture: the sick town, the dry fields, the crowd that will not work
      const look = DANGERS[e.id]?.look;
      if (e.p && far(e.p.x, 0, e.p.y) <= FAR && (look === 'sick' || look === 'dry' || look === 'crowd') && !(M?.key.startsWith(e.id) && t - M.t < STAY - 14)) put(look, { p: e.p, r: e.r || 16, k: 1, hit: 1, fade: clamp((e.k ?? 1) * 0.8 + 0.1, 0, 0.8) });
      if (e.x.shut && far(e.p.x, 0, e.p.y) < 160 && S.n <= 1000 && !stage.fog?.hidden(e.p.x, e.p.y)) cover(S, H, e.p, 10, 34, 1.7, 0.1, WHITE, 0.8, 0, 0);
    }
  }
  if (wet || stage.flood_sheet) water(stage, wet);
}
