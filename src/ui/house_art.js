// What stands round the painted people: frames, the family tree, and the coat of arms of a house. Drawn with the plain 2D canvas.
import { portrait } from './faces.js';
import { hash } from '../sim/face.js';
import { Defs } from '../sim/defs.js';
import { sign } from './icons.js';

const T = Math.PI * 2,
  rng = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  return c;
};
const rgb = (h) => {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  },
  shade = (h, k) =>
    '#' +
    rgb(h)
      .map((v) =>
        Math.round(Math.max(0, Math.min(255, k > 0 ? v + (255 - v) * k : v * (1 + k))))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');
const colour = (k, or) => (k && k[0] === '#' ? k : Defs.LOOKS.colours[k] || or);

// ---------------------------------------------------------------- a person of the rules as the painter wants him
// now: the season it is (the same number as p.born counts in). ruler, heir: ids. look: the look of the player's city, for the colours of the family
export function view_of(p, o = {}) {
  const dead = !!p.dead,
    now = dead ? (p.dead.s ?? p.dead.age ?? o.now) : o.now,
    age = Number.isFinite(p.age) ? p.age : Number.isFinite(p.born) && Number.isFinite(now) ? now - p.born : 35,
    hero = /^(ysolt|bram|wren)$/.test(p.id) ? p.id : '';
  const rank =
    o.ruler === p.id || (p.kin === 'ruler' && (dead || !o.ruler))
      ? 'ruler'
      : o.heir === p.id
        ? 'heir'
        : p.kin === 'spouse'
          ? 'consort'
          : p.kin
            ? 'kin'
            : '';
  return {
    age: Math.max(0, age),
    sex: p.sex,
    job: p.wear || p.job || hero || rank || '', // wear: the clothes of a kingdom, whatever the post
    rank,
    mood: p.mood,
    traits: p.traits,
    ill: p.ill,
    dead: dead ? (o.faded ? 'faded' : true) : 0,
    wound: p.wound || p.wounded,
    look: o.look,
    hat: o.bare && !dead && rank === 'ruler' ? 'none' : undefined, // the crown of the house is stolen
    season: o.season,
  };
}
const frame_kind = (v) => (v.dead ? 'dead' : v.rank === 'ruler' ? 'ruler' : v.rank === 'heir' ? 'heir' : v.rank ? 'family' : 'folk');

// ---------------------------------------------------------------- frames
export const FRAMES = { ruler: 0.085, heir: 0.07, family: 0.06, folk: 0.045, dead: 0.075 }; // how wide, as a share of the size
// the opening of a frame: a square, or for the dead a niche with a round top
function opening(x, X, Y, S, w, kind) {
  x.beginPath();
  if (kind === 'dead') {
    const r = (S - 2 * w) / 2,
      cy = Y + w + r * 0.72;
    x.moveTo(X + w, Y + S - w);
    x.lineTo(X + w, cy);
    x.ellipse(X + S / 2, cy, r, r * 0.72, 0, Math.PI, T);
    x.lineTo(X + S - w, Y + S - w);
    x.closePath();
  } else x.rect(X + w, Y + w, S - 2 * w, S - 2 * w);
}
// frame(ctx, x, y, size, kind): round a picture that is already there, or framed(p, o) for both at once
export function frame(x, X, Y, S, kind = 'folk') {
  const w = S * FRAMES[kind],
    r = rng(kind.length * 77 + Math.round(S));
  x.save();
  const rim = (a, b, lt, md, dk) => {
    // four mitred sides, light from the upper left
    for (let i = 0; i < 4; i++) {
      x.save();
      x.translate(X + S / 2, Y + S / 2);
      x.rotate((i * T) / 4);
      const g = x.createLinearGradient(0, -S / 2 + a, 0, -S / 2 + b),
        up = i === 0 || i === 3;
      g.addColorStop(0, up ? lt : md);
      g.addColorStop(0.45, md);
      g.addColorStop(1, up ? dk : lt);
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(-S / 2 + a, -S / 2 + a);
      x.lineTo(S / 2 - a, -S / 2 + a);
      x.lineTo(S / 2 - b, -S / 2 + b);
      x.lineTo(-S / 2 + b, -S / 2 + b);
      x.closePath();
      x.fill();
      x.restore();
    }
  };
  if (kind === 'dead') {
    x.save();
    x.beginPath();
    x.rect(X, Y, S, S);
    x.clip();
    opening(x, X, Y, S, w, kind);
    const g = x.createLinearGradient(X, Y, X + S, Y + S);
    g.addColorStop(0, '#a39c8b');
    g.addColorStop(0.5, '#837c6d');
    g.addColorStop(1, '#625c50');
    x.rect(X, Y, S, S);
    x.fillStyle = g;
    x.fill('evenodd');
    x.globalAlpha = 0.16;
    for (let i = 0; i < S * 3; i++) {
      const a = r(),
        b = r();
      if (Math.min(a, b, 1 - a, 1 - b) > 0.14 && b > 0.3) continue;
      x.fillStyle = r() < 0.5 ? '#3e3a31' : '#cfc8b4';
      x.fillRect(X + a * S, Y + b * S, S * 0.006 + 0.5, S * 0.006 + 0.5);
    }
    x.globalAlpha = 1;
    opening(x, X, Y, S, w, kind);
    x.lineWidth = Math.max(1, S * 0.022);
    x.strokeStyle = 'rgba(28,24,18,.75)';
    x.stroke();
    opening(x, X, Y, S, w * 0.72, kind);
    x.lineWidth = Math.max(0.6, S * 0.008);
    x.strokeStyle = 'rgba(222,214,192,.55)';
    x.stroke();
    x.restore();
  } else {
    if (kind === 'ruler') {
      rim(0, w * 0.3, '#fbe6a6', '#c8923a', '#6e4614');
      rim(w * 0.3, w * 0.72, '#8d2a20', '#6d1c16', '#3d0d0b');
      rim(w * 0.72, w, '#f8dc92', '#b9822f', '#5d3a10');
    } else if (kind === 'heir') {
      rim(0, w * 0.36, '#f3d790', '#b98533', '#64400f');
      rim(w * 0.36, w * 0.76, '#33507a', '#223a5c', '#101f36');
      rim(w * 0.76, w, '#eccd84', '#a87830', '#54340e');
    } else if (kind === 'family') {
      rim(0, w * 0.72, '#8a5c33', '#5b381c', '#2c190b');
      rim(w * 0.72, w, '#ecca80', '#a87830', '#4c300d');
    } else {
      rim(0, w, '#80542e', '#553419', '#24140a');
    }
    x.strokeStyle = 'rgba(20,9,2,.8)';
    x.lineWidth = Math.max(0.6, S * 0.006);
    x.strokeRect(X + x.lineWidth / 2, Y + x.lineWidth / 2, S - x.lineWidth, S - x.lineWidth);
    x.strokeStyle = 'rgba(15,7,2,.55)';
    x.strokeRect(X + w, Y + w, S - 2 * w, S - 2 * w);
    if (kind === 'ruler' || kind === 'heir')
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ]) {
        const cx = X + w * 0.52 + a * (S - w * 1.04),
          cy = Y + w * 0.52 + b * (S - w * 1.04),
          q = w * 0.44;
        let g = x.createRadialGradient(cx - q * 0.3, cy - q * 0.35, 0, cx, cy, q);
        g.addColorStop(0, '#fff1c2');
        g.addColorStop(0.45, '#d39f43');
        g.addColorStop(1, '#5b390f');
        x.fillStyle = g;
        x.beginPath();
        x.arc(cx, cy, q, 0, T);
        x.fill();
        g = x.createRadialGradient(cx - q * 0.2, cy - q * 0.2, 0, cx, cy, q * 0.5);
        g.addColorStop(0, kind === 'ruler' ? '#ff9d86' : '#9fc4f2');
        g.addColorStop(1, kind === 'ruler' ? '#7a1210' : '#1c3560');
        x.fillStyle = g;
        x.beginPath();
        x.arc(cx, cy, q * 0.48, 0, T);
        x.fill();
      }
    const g = x.createLinearGradient(0, Y + w, 0, Y + w + S * 0.05);
    g.addColorStop(0, 'rgba(15,7,2,.45)');
    g.addColorStop(1, 'rgba(15,7,2,0)');
    x.fillStyle = g;
    x.fillRect(X + w, Y + w, S - 2 * w, S * 0.05);
  }
  x.restore();
}
// Picture and frame of one person. Draws into ctx at x, y; or with ctx null gives a canvas ready for the page
export function framed(ctx, p, o = {}) {
  const S = o.size || 96,
    px = o.px || 2,
    v = o.view || view_of(p, o),
    kind = o.frame || frame_kind(v),
    w = S * FRAMES[kind] * 0.96;
  let c = null,
    x = ctx,
    X = o.x || 0,
    Y = o.y || 0;
  if (!ctx) {
    c = canvas(S * px, S * px);
    c.style.cssText = `width:${S}px;height:${S}px;display:block`;
    x = c.getContext('2d');
    x.scale(px, px);
    X = Y = 0;
  }
  x.save();
  opening(x, X, Y, S, w, kind);
  x.clip();
  x.imageSmoothingQuality = 'high';
  x.drawImage(portrait(p.face ?? p.id, { ...v, size: S, px }), X + w, Y + w, S - 2 * w, S - 2 * w);
  x.restore();
  frame(x, X, Y, S, kind);
  return c || kind;
}

// ---------------------------------------------------------------- arms
const MARK = {};
// the same signs as on the banners, taken from their drawings so that they can never differ
function mark(x, name, col, cx, cy, r) {
  const l = (MARK[name] ??= [...sign(name).matchAll(/<(polygon|polyline|circle|rect)([^>]*)>/g)].map((m) => {
    const a = {};
    for (const q of m[2].matchAll(/([\w-]+)="([^"]*)"/g)) a[q[1]] = q[2];
    a.t = m[1];
    return a;
  }));
  x.save();
  x.translate(cx, cy);
  x.scale(r, r);
  x.fillStyle = x.strokeStyle = col;
  x.lineJoin = 'round';
  for (const a of l) {
    x.beginPath();
    if (a.points) {
      const p = a.points
        .trim()
        .split(/\s+/)
        .map((q) => q.split(',').map(Number));
      p.forEach(([u, v], i) => (i ? x.lineTo(u, v) : x.moveTo(u, v)));
      if (a.t === 'polygon') x.closePath();
    } else if (a.t === 'circle') x.arc(+a.cx, +a.cy, +a.r, 0, T);
    else x.rect(+a.x, +a.y, +a.width, +a.height);
    if (a.fill && a.fill !== 'none') x.fill();
    if (a.stroke) {
      x.lineWidth = +a['stroke-width'] || 0.02;
      x.stroke();
    }
  }
  x.restore();
}
export const SIGNS = ['heron', 'sun', 'tower', 'boar', 'reed', 'star', 'fish', 'key'],
  FIELDS = ['plain', 'pale', 'fess', 'bend', 'chevron', 'quarters', 'chief', 'cross', 'border', 'bars'];
const shield = (x, s) => {
  x.beginPath();
  x.moveTo(s * 0.1, s * 0.06);
  x.quadraticCurveTo(s * 0.5, s * 0.1, s * 0.9, s * 0.06);
  x.bezierCurveTo(s * 0.93, s * 0.46, s * 0.88, s * 0.86, s * 0.5, s * 1.14);
  x.bezierCurveTo(s * 0.12, s * 0.86, s * 0.07, s * 0.46, s * 0.1, s * 0.06);
  x.closePath();
};
// What the arms of a seed are, in plain words: { field, c1, c2, sign, sign2 }. look {c1, c2, sign} is the player's banner (names or #colours); without it the seed chooses
export function arms_of(seed = 0, look = {}) {
  const r = rng(hash(seed)),
    C = Defs.LOOKS.colours,
    dark = ['crimson', 'navy', 'forest', 'black', 'teal', 'violet'],
    light = ['gold', 'white', 'sand'];
  const c1 = colour(look.c1, C[dark[Math.floor(r() * dark.length)]]),
    c2 = colour(look.c2, C[light[Math.floor(r() * light.length)]]);
  return { field: look.field || FIELDS[Math.floor(r() * FIELDS.length)], c1, c2, sign: look.sign || SIGNS[Math.floor(r() * SIGNS.length)] };
}
// arms(ctx, seed, {look, size, x, y}): a painted shield, size wide and 1.2 size high. ctx null: a canvas for the page
export function arms(ctx, seed = 0, o = {}) {
  const s = o.size || 64,
    px = o.px || 2,
    a = arms_of(seed, o.look),
    S = s * px,
    c = canvas(S, S * 1.2),
    x = c.getContext('2d');
  const f1 = a.c1,
    f2 = a.c2,
    r = rng(hash(seed) ^ 99);
  x.save();
  shield(x, S);
  x.clip();
  x.fillStyle = f1;
  x.fillRect(0, 0, S, S * 1.2);
  x.fillStyle = f2;
  x.strokeStyle = f2;
  let m = [[0.5, 0.5, 0.27, f2]];
  const P = (...l) => {
    x.beginPath();
    for (let i = 0; i < l.length; i += 2) x[i ? 'lineTo' : 'moveTo'](l[i] * S, l[i + 1] * S);
    x.closePath();
    x.fill();
  };
  switch (a.field) {
    case 'pale':
      P(0.5, 0, 1, 0, 1, 1.2, 0.5, 1.2);
      m = [
        [0.3, 0.46, 0.155, f2],
        [0.7, 0.46, 0.155, f1],
      ];
      break;
    case 'fess':
      P(0, 0.44, 1, 0.44, 1, 0.68, 0, 0.68);
      m = [
        [0.5, 0.25, 0.13, f2],
        [0.5, 0.56, 0.095, f1],
        [0.5, 0.86, 0.12, f2],
      ];
      break;
    case 'bend':
      P(0, 0.02, 0.16, -0.06, 1.02, 0.86, 0.86, 1.0);
      m = [
        [0.7, 0.3, 0.155, f2],
        [0.3, 0.7, 0.145, f2],
      ];
      break;
    case 'chevron':
      P(0.5, 0.46, 1, 0.86, 1, 1.08, 0.5, 0.68, 0, 1.08, 0, 0.86);
      m = [
        [0.29, 0.3, 0.13, f2],
        [0.71, 0.3, 0.13, f2],
        [0.5, 0.9, 0.12, f2],
      ];
      break;
    case 'quarters':
      P(0.5, 0, 1, 0, 1, 0.56, 0.5, 0.56);
      P(0, 0.56, 0.5, 0.56, 0.5, 1.2, 0, 1.2);
      m = [
        [0.3, 0.33, 0.135, f2],
        [0.7, 0.33, 0.135, f1],
        [0.32, 0.74, 0.12, f1],
        [0.67, 0.74, 0.12, f2],
      ];
      break;
    case 'chief':
      P(0, 0, 1, 0, 1, 0.36, 0, 0.36);
      m = [
        [0.5, 0.68, 0.22, f2],
        [0.27, 0.22, 0.09, f1],
        [0.5, 0.22, 0.09, f1],
        [0.73, 0.22, 0.09, f1],
      ];
      break;
    case 'cross':
      P(0.42, 0, 0.58, 0, 0.58, 1.2, 0.42, 1.2);
      P(0, 0.42, 1, 0.42, 1, 0.58, 0, 0.58);
      m = [
        [0.27, 0.25, 0.11, f2],
        [0.73, 0.25, 0.11, f2],
        [0.29, 0.74, 0.1, f2],
        [0.71, 0.74, 0.1, f2],
      ];
      break;
    case 'border':
      shield(x, S);
      x.lineWidth = S * 0.2;
      x.stroke();
      m = [[0.5, 0.52, 0.24, f2]];
      break;
    case 'bars':
      for (const y of [0.18, 0.5, 0.82]) P(0, y, 1, y, 1, y + 0.14, 0, y + 0.14);
      x.fillStyle = f1;
      x.beginPath();
      x.arc(S * 0.5, S * 0.53, S * 0.26, 0, T);
      x.fill();
      m = [[0.5, 0.53, 0.18, f2]];
      break;
  }
  if (s < 30 && m.length > 1) {
    x.fillStyle = f1;
    x.fillRect(0, 0, S, S * 1.2);
    m = [[0.5, 0.5, 0.3, f2]];
  }
  for (const [u, v, k, col] of m) {
    mark(x, a.sign, shade(col, -0.55), (u + 0.01) * S, (v + 0.014) * S, k * S);
    mark(x, a.sign, col, u * S, v * S, k * S);
  }
  // old paint: strokes, wear, light from the upper left
  for (let i = 0; i < 260; i++) {
    x.globalAlpha = 0.05 + 0.05 * r();
    x.strokeStyle = r() < 0.5 ? '#fff2d0' : '#1c0f06';
    x.lineWidth = S * (0.006 + 0.016 * r());
    const u = r() * S,
      v = r() * S * 1.2,
      l = S * (0.04 + 0.1 * r()),
      q = -0.9 + 0.5 * r();
    x.beginPath();
    x.moveTo(u, v);
    x.lineTo(u + Math.cos(q) * l, v - Math.sin(q) * l);
    x.stroke();
  }
  x.globalAlpha = 1;
  let g = x.createLinearGradient(0, 0, S, S * 1.1);
  g.addColorStop(0, 'rgba(255,238,200,.32)');
  g.addColorStop(0.42, 'rgba(255,238,200,.02)');
  g.addColorStop(1, 'rgba(20,8,0,.48)');
  x.fillStyle = g;
  x.fillRect(0, 0, S, S * 1.2);
  x.restore();
  shield(x, S);
  x.lineJoin = 'round';
  x.lineWidth = S * 0.075;
  x.strokeStyle = '#3b230d';
  x.stroke();
  g = x.createLinearGradient(0, 0, S, S);
  g.addColorStop(0, '#f6dc98');
  g.addColorStop(0.5, '#b98434');
  g.addColorStop(1, '#5d3b12');
  x.lineWidth = S * 0.045;
  x.strokeStyle = g;
  x.stroke();
  if (ctx) {
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(c, o.x || 0, o.y || 0, s, s * 1.2);
    return a;
  }
  c.style.cssText = `width:${s}px;height:${s * 1.2}px;display:block`;
  return c;
}

// ---------------------------------------------------------------- the family tree
const parents_of = (p) => (p.of || p.parents || []).filter(Boolean),
  wed_of = (p) => [...(p.spouse ? [p.spouse] : []), ...(p.ties || []).filter((t) => t.kind === 'wed').map((t) => t.to)];
// Where everybody stands. A couple is one block; children stand under their parents; blocks of one row never touch. Pure: no page needed. cell {w, h, gap, row}
export function tree_layout(people, o = {}) {
  const list = [...(people.values ? people.values() : people)].filter(Boolean),
    by = new Map(list.map((p) => [p.id, p])),
    w = o.w || 80,
    gap = o.gap || 14,
    row = o.row || 120,
    up = o.parents || parents_of,
    wed = o.spouses || wed_of;
  const par = new Map(list.map((p) => [p.id, up(p).filter((i) => by.has(i) && i !== p.id)])),
    mate = new Map(list.map((p) => [p.id, new Set()]));
  for (const p of list) {
    for (const i of wed(p))
      if (by.has(i) && i !== p.id) {
        mate.get(p.id).add(i);
        mate.get(i).add(p.id);
      }
    const q = par.get(p.id);
    if (q.length > 1) {
      mate.get(q[0]).add(q[1]);
      mate.get(q[1]).add(q[0]);
    }
  }
  // rows: one under the parents; husband and wife side by side
  const gen = new Map(list.map((p) => [p.id, 0]));
  for (let k = 0, moved = true; moved && k < list.length + 4; k++) {
    moved = false;
    for (const p of list) {
      let g = gen.get(p.id);
      for (const i of par.get(p.id)) g = Math.max(g, gen.get(i) + 1);
      for (const i of mate.get(p.id)) if (!par.get(i).includes(p.id) && !par.get(p.id).includes(i)) g = Math.max(g, gen.get(i));
      if (g > gen.get(p.id) && g < 40) {
        gen.set(p.id, g);
        moved = true;
      }
    }
  }
  // brothers and sisters without parents in the list stand beside the one they belong to
  const used = new Set(),
    birth = (a, b) => (a.born ?? 0) - (b.born ?? 0);
  const block = (p) => {
    used.add(p.id);
    const m = [...mate.get(p.id)]
      .filter((i) => !used.has(i))
      .map((i) => by.get(i))
      .sort(birth);
    for (const q of m) used.add(q.id);
    const who = m.length > 1 ? [m[0], p, ...m.slice(1)] : [p, ...m],
      ids = new Set(who.map((q) => q.id));
    const kids = list.filter((q) => !used.has(q.id) && par.get(q.id).some((i) => ids.has(i))).sort(birth);
    const b = { who, g: gen.get(p.id), kids: [] };
    for (const q of kids) if (!used.has(q.id)) b.kids.push(block(q));
    return b;
  };
  const size = (b) => b.who.length * w + (b.who.length - 1) * gap * 0.35;
  // contours: for each row the left and right edge of what hangs under a block, around its own middle
  const place = (b) => {
    const own = size(b) / 2;
    let L = [],
      R = [],
      at = [];
    b.kids.forEach(place);
    let x = 0;
    b.kids.forEach((k, i) => {
      if (i) {
        let d = 0;
        k.L.forEach((l, g) => {
          if (R[g] !== undefined && l !== undefined) d = Math.max(d, R[g] - l + gap);
        });
        x = d;
      }
      at.push(x);
      k.L.forEach((l, g) => {
        if (l === undefined) return;
        L[g] = L[g] === undefined ? l + x : Math.min(L[g], l + x);
        R[g] = R[g] === undefined ? k.R[g] + x : Math.max(R[g], k.R[g] + x);
      });
    });
    const mid = at.length ? (at[0] + at.at(-1)) / 2 : 0;
    b.at = at.map((v) => v - mid);
    L = L.map((v) => (v === undefined ? v : v - mid));
    R = R.map((v) => (v === undefined ? v : v - mid));
    L[b.g] = -own;
    R[b.g] = own;
    b.L = L;
    b.R = R;
  };
  const roots = list
      .filter((p) => !par.get(p.id).length)
      .sort((a, b) => gen.get(a.id) - gen.get(b.id) || (gen.get(a.id) ? 0 : kin(b) - kin(a)) || birth(a, b)),
    top = [];
  function kin(p) {
    return list.filter((q) => par.get(q.id).includes(p.id)).length;
  }
  // somebody married in, with no parents here, waits for the partner's block; whoever is left over starts a block of his own
  for (const p of roots) if (!used.has(p.id) && ![...mate.get(p.id)].some((i) => par.get(i).length)) top.push(block(p));
  for (const p of list) if (!used.has(p.id)) top.push(block(p));
  const all = { who: [], g: -1, kids: top };
  place(all);
  const nodes = [],
    lines = [];
  let lo = 0,
    hi = 0;
  const put = (b, x) => {
    let u = x - size(b) / 2 + w / 2;
    const n = b.who.map((p) => {
      const q = { id: p.id, p, x: u, y: b.g * row, gen: b.g };
      nodes.push(q);
      lo = Math.min(lo, u - w / 2);
      hi = Math.max(hi, u + w / 2);
      u += w + gap * 0.35;
      return q;
    });
    for (let i = 1; i < n.length; i++) lines.push({ kind: 'wed', a: n[i - 1], b: n[i] });
    b.kids.forEach((k, i) => {
      const c = put(k, x + b.at[i]);
      if (b.g < 0) return;
      const child = c.find((q) => par.get(q.id).some((j) => b.who.some((z) => z.id === j))) || c[0],
        pr = n.filter((q) => par.get(child.id).includes(q.id));
      lines.push({ kind: 'child', from: pr.length ? pr : n, to: child });
    });
    return n;
  };
  put(all, 0);
  for (const n of nodes) n.x -= lo;
  const rows = Math.max(0, ...nodes.map((n) => n.gen)) + 1;
  return { nodes, lines, w: hi - lo, h: rows * row, rows };
}
// Draws the whole family. target: a 2D context, or null for a canvas of its own. o: { w, h (room there is), now, ruler, heir, look, season, line: [ids of those who ruled], oak: true on dark wood, names: p=>text, under: p=>text, picked: id }
// Gives { canvas, w, h, size, nodes:[{id, x, y, gen}] (middle of the picture), at(x, y) -> id }. When there are too many for the room, the canvas grows and the page may scroll.
export function tree(target, people, o = {}) {
  const W = o.w || 1100,
    H = o.h || 640,
    px = o.px || 2;
  let L, S, w, row;
  for (S of o.size ? [o.size] : [112, 96, 80, 72, 64, 56, 50, 44]) {
    w = Math.max(S + 6, 66);
    row = S + (S < 60 ? 50 : 58);
    L = tree_layout(people, { ...o, w, gap: S < 60 ? 10 : 16, row });
    if (L.w + 16 <= W && L.h <= H) break;
  }
  const cw = Math.max(L.w + 16, target ? W : 0),
    ch = L.h + 8,
    dx = (cw - L.w) / 2;
  let c = null,
    x = target;
  if (!x) {
    c = canvas(cw * px, ch * px);
    c.style.cssText = `width:${cw}px;height:${ch}px;display:block`;
    x = c.getContext('2d');
    x.scale(px, px);
  }
  x.save();
  x.translate((o.x || 0) + dx, (o.y || 0) + 4);
  const oak = !!o.oak,
    ink = oak ? '#f3e3bf' : '#2f2013',
    soft = oak ? '#d8c396' : '#5b3b1c',
    wire = oak ? '#a87c3e' : '#7a5429',
    gold = oak ? '#ffdf94' : '#a8321c',
    ruled = new Set([...(o.line || []), ...(o.ruler ? [o.ruler] : [])]),
    mid = (n) => n.y + S / 2,
    F = Math.min(16, Math.max(12.5, S * 0.17));
  x.lineCap = 'round';
  x.lineJoin = 'round';
  const path = (l, col, t) => {
      x.strokeStyle = oak ? 'rgba(0,0,0,.45)' : 'rgba(255,240,205,.55)';
      x.lineWidth = t + 1.6;
      x.beginPath();
      trace(l);
      x.stroke();
      x.strokeStyle = col;
      x.lineWidth = t;
      x.beginPath();
      trace(l);
      x.stroke();
    },
    trace = (l) => {
      x.moveTo(l[0], l[1]);
      for (let i = 2; i < l.length - 2; i += 2) {
        const r = Math.min(7, Math.hypot(l[i] - l[i - 2], l[i + 1] - l[i - 1]) / 2, Math.hypot(l[i + 2] - l[i], l[i + 3] - l[i + 1]) / 2);
        x.arcTo(l[i], l[i + 1], l[i + 2], l[i + 3], r);
      }
      x.lineTo(l.at(-2), l.at(-1));
    };
  const kids = L.lines.filter((l) => l.kind === 'child'),
    red = (l) => ruled.has(l.to.id) && l.from.some((n) => ruled.has(n.id));
  for (const l of [...kids.filter((l) => !red(l)), ...kids.filter(red)]) {
    const a = l.from.reduce((s, n) => s + n.x, 0) / l.from.length,
      y0 = l.from.length > 1 ? mid(l.from[0]) : l.from[0].y + S,
      y1 = l.to.y - 9,
      bar = l.to.y - 15;
    path(Math.abs(a - l.to.x) < 1 ? [a, y0, l.to.x, y1 + 9] : [a, y0, a, bar, l.to.x, bar, l.to.x, y1 + 9], red(l) ? gold : wire, red(l) ? 3 : 1.8);
  }
  for (const l of L.lines)
    if (l.kind === 'wed') {
      const y = mid(l.a);
      for (const k of [-2, 2]) path([l.a.x + S / 2 - 3, y + k, l.b.x - S / 2 + 3, y + k], wire, 1.4);
    }
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  for (const n of L.nodes) {
    const p = n.p,
      v = view_of(p, o);
    if (o.picked === p.id) {
      x.fillStyle = oak ? 'rgba(255,223,148,.55)' : 'rgba(168,50,28,.45)';
      x.fillRect(n.x - S / 2 - 4, n.y - 4, S + 8, S + 8);
    }
    framed(x, p, { ...o, size: S, px, x: n.x - S / 2, y: n.y, view: v });
    const fit = (t, m) => {
        if (x.measureText(t).width <= m) return t;
        while (t.length > 2 && x.measureText(t + '.').width > m) t = t.slice(0, -1);
        return t.trim() + '.';
      },
      name = o.names ? o.names(p) : p.name || '',
      under = o.under ? o.under(p) : v.dead ? `died at ${Math.floor(v.age)}` : `${Math.floor(v.age)}`;
    x.font = `700 ${F}px Palatino,"Palatino Linotype",Baskerville,Georgia,serif`;
    x.fillStyle = v.dead ? soft : ink;
    x.fillText(fit(name, w + 4), n.x, n.y + S + F * 1.02);
    x.font = `italic ${F * 0.86}px Palatino,"Palatino Linotype",Baskerville,Georgia,serif`;
    x.fillStyle = soft;
    x.fillText(fit(under, w + 6), n.x, n.y + S + F * 1.95);
  }
  x.restore();
  const ox = (o.x || 0) + dx,
    oy = (o.y || 0) + 4,
    nodes = L.nodes.map((n) => ({ id: n.id, x: n.x + ox, y: n.y + S / 2 + oy, gen: n.gen }));
  return {
    canvas: c,
    w: cw,
    h: ch,
    size: S,
    nodes,
    at: (u, v) => nodes.find((n) => Math.abs(n.x - u) <= w / 2 && v >= n.y - S / 2 - 3 && v <= n.y + S / 2 + F * 2.2)?.id ?? null,
  };
}
