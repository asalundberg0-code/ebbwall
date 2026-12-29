// The signs that both maps of the land share: castles, villages, banners, armies. Everything is drawn round a point in dots of the screen.
import { banner, icon } from './icons.js';
import { cloth } from './build.js';
import { ownerCol } from './city.js';
import { FACE } from './lords.js';
import { KINGDOMS } from '../sim/power/kingdoms.js';
export const FREE = '#a68a5a';
// ink, paper and the walls of the signs follow the age (play/map_skin.js)
export let INK = '#3a2413',
  PAPER = '#eedfb9';
let WALL = '#f3e6c6',
  TIME = 1;
export function dress(n, ink, paper, dark) {
  TIME = n;
  INK = !ink ? '#3a2413' : dark ? '#0c1220' : ink;
  PAPER = ink ? paper : '#eedfb9';
  WALL = !ink ? '#f3e6c6' : dark ? '#dfeef5' : n > 4 ? '#eef2f5' : n > 2 ? '#e9dccb' : '#f3ecda';
}

// a drawn icon as a picture that a canvas can use; null until it is ready, and then `ready` is called
const made = new Map();
export let ready = () => {};
export const onReady = (f) => {
  ready = f;
};
export function image(key, svg, col = INK) {
  let m = made.get(key);
  if (!m) {
    m = { e: new Image(), ok: false };
    made.set(key, m);
    m.e.onload = () => {
      m.ok = true;
      ready();
    };
    const s = svg()
      .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" color="' + col + '" ')
      .replace(/var\(--shade[^)]*\)/g, '#6b4a26')
      .replace(/var\(--hole[^)]*\)/g, PAPER);
    m.e.src = 'data:image/svg+xml,' + encodeURIComponent(s);
  }
  return m.ok ? m.e : null;
}
export const goodPic = (k) => image('good-' + k + INK, () => icon(k, 48), k === 'food' ? '#a8651f' : INK);
export function flagPic(c, o) {
  if (o === 'you') {
    const l = c.land.look;
    return image('you' + [l.banner, l.sign, l.c1, l.c2], () => cloth(l, 96));
  }
  const K = c.full && KINGDOMS[o]?.look;
  if (K) return image('king-' + o, () => banner(K.banner, K.sign, ...K.hex, 96));
  const f = FACE[o];
  return f ? image('lord-' + o, () => banner('long', f[0], f[1], f[2], 96)) : null;
}
// the eight kingdoms on the big land: like the cloth of their banners, but so far apart that nobody takes one for another, or for your blue
const KING_COL = {
  horse: '#d97f22',
  stone: '#77808f',
  sea: '#1c9d94',
  fen: '#3d7a45',
  ember: '#b3301b',
  star: '#7a4aa6',
  frost: '#9ccbe0',
  crown: '#e3c437',
};
export const colOf = (c, o) => (o ? (o === 'robbers' ? '#4a3a2c' : o === 'rebels' ? '#8a2f22' : (o !== 'you' && c.full && KING_COL[o]) || ownerCol(c, o)) : FREE);

const poly = (g, ...p) => {
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[i], p[i + 1]);
  g.closePath();
  g.fill();
  g.stroke();
};
function tower(g, x, y, w, t, col) {
  g.fillStyle = WALL;
  poly(g, x - w, y, x - w, y - t, x + w, y - t, x + w, y);
  g.fillStyle = 'rgba(90,60,30,.25)';
  g.fillRect(x + w * 0.2, y - t, w * 0.8, t);
  g.fillStyle = col;
  poly(g, x - w - 1.6, y - t, x, y - t - w * 2.3, x + w + 1.6, y - t);
}
const SIGN = {
  castle(g, col) {
    tower(g, 0, 3, 4.6, 14, col);
    g.fillStyle = WALL;
    poly(g, -12, 9, -12, -1, -9, -1, -9, 1.4, -5.4, 1.4, -5.4, -1, -2, -1, -2, 1.4, 2, 1.4, 2, -1, 5.4, -1, 5.4, 1.4, 9, 1.4, 9, -1, 12, -1, 12, 9);
    g.fillStyle = INK;
    g.beginPath();
    g.moveTo(-2.7, 9);
    g.lineTo(-2.7, 5.6);
    g.arc(0, 5.6, 2.7, Math.PI, 0);
    g.lineTo(2.7, 9);
    g.fill();
    tower(g, -12.5, 9, 3.4, 12, col);
    tower(g, 12.5, 9, 3.4, 12, col);
  },
  village(g, col) {
    for (const [x, y, w] of [
      [1, -1, 4.4],
      [-6, 5, 4.8],
      [6.4, 5.4, 4.8],
    ]) {
      g.fillStyle = WALL;
      poly(g, x - w + 1, y, x - w + 1, y - 4, x + w - 1, y - 4, x + w - 1, y);
      g.fillStyle = col;
      poly(g, x - w - 0.6, y - 3.6, x - w * 0.45, y - 8.2, x + w * 0.45, y - 8.2, x + w + 0.6, y - 3.6);
    }
  },
  ruin(g, col) {
    g.fillStyle = '#e3d5b4';
    poly(g, -9, 8, -9, -6, -6.5, -9, -4, -5, -3, 1, 0, -1, 3, 2, 4, -3, 7, -1, 9, 3, 9, 8);
    g.fillStyle = INK;
    g.beginPath();
    g.moveTo(-2, 8);
    g.lineTo(-2, 5.6);
    g.arc(0, 5.6, 2, Math.PI, 0);
    g.lineTo(2, 8);
    g.fill();
    g.fillStyle = col;
    g.fillRect(-9, 8, 18, 1.8);
  },
};
SIGN.home = SIGN.castle;
// the same places in later ages: chimneys from the third on, blocks in the fifth, glass from the sixth
const box = (g, x, y, w, t, col, rows = 0) => {
    g.fillStyle = WALL;
    poly(g, x - w, y, x - w, y - t, x + w, y - t, x + w, y);
    g.fillStyle = col;
    poly(g, x - w - 0.8, y - t, x - w - 0.8, y - t - 2.6, x + w + 0.8, y - t - 2.6, x + w + 0.8, y - t);
    g.fillStyle = INK;
    for (let i = 0; i < rows; i++) g.fillRect(x - w + 1.4, y - t + 2 + i * 3.4, 2 * w - 2.8, 1.3);
  },
  stack = (g, x, y, t) => {
    g.fillStyle = '#a4583e';
    poly(g, x - 1.5, y, x - 1.1, y - t, x + 1.1, y - t, x + 1.5, y);
  },
  glass = (g, x, y, w, t, col) => {
    g.fillStyle = WALL;
    g.beginPath();
    g.moveTo(x - w, y);
    g.lineTo(x - w * 0.7, y - t);
    g.quadraticCurveTo(x, y - t - w * 2, x + w * 0.7, y - t);
    g.lineTo(x + w, y);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = col;
    g.fillRect(x - w * 0.42, y - t, w * 0.84, t - 1.4);
  },
  dome = (g, x, y, r, col) => {
    g.fillStyle = col;
    g.beginPath();
    g.arc(x, y, r, Math.PI, 0);
    g.closePath();
    g.fill();
    g.stroke();
    g.strokeStyle = WALL;
    g.beginPath();
    g.arc(x, y, r * 0.62, Math.PI * 1.1, Math.PI * 1.5);
    g.stroke();
    g.strokeStyle = INK;
  };
const LATER = {
  3: {
    castle(g, col) {
      stack(g, -7, 2, 18);
      stack(g, 7.5, 2, 14);
      SIGN.castle(g, col);
    },
    village(g, col) {
      stack(g, 3.4, -5, 8);
      SIGN.village(g, col);
    },
  },
  5: {
    castle(g, col) {
      box(g, 0, 9, 5, 23, col, 6);
      box(g, -11, 9, 4.6, 12, col, 3);
      box(g, 11, 9, 4.6, 15, col, 4);
    },
    village(g, col) {
      box(g, 1, 0, 4, 7, col, 1);
      box(g, -6.4, 6, 4, 6, col, 1);
      box(g, 6.4, 6, 4, 6, col, 1);
    },
  },
  6: {
    castle(g, col) {
      glass(g, -10.5, 9, 4.6, 11, col);
      glass(g, 10.5, 9, 4.6, 14, col);
      glass(g, 0, 9, 5.4, 22, col);
    },
    village(g, col) {
      dome(g, 1, 0, 5.4, col);
      dome(g, -6.4, 6, 5, col);
      dome(g, 6.6, 6, 5, col);
    },
  },
};
LATER[4] = LATER[3];
LATER[7] = LATER[6];
for (const n in LATER) LATER[n].home = LATER[n].castle;
export function sign(g, c, p, x, y, k, col) {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.lineWidth = 1.1;
  g.lineJoin = 'round';
  g.strokeStyle = INK;
  if (p.kind === 'site') {
    g.fillStyle = WALL;
    g.beginPath();
    g.arc(0, 0, 10.5, 0, 7);
    g.fill();
    g.lineWidth = 2.6;
    g.strokeStyle = col;
    g.stroke();
    g.lineWidth = 1;
    g.strokeStyle = INK;
    g.beginPath();
    g.arc(0, 0, 12, 0, 7);
    g.stroke();
    good_sign(g, p.good, 0, 0, 10);
  } else {
    g.fillStyle = 'rgba(60,38,14,.22)';
    g.beginPath();
    g.ellipse(2, 9.5, p.kind === 'village' ? 13 : 18, 3.4, 0, 0, 7);
    g.fill();
    (LATER[TIME]?.[p.kind] ?? SIGN[p.kind] ?? LATER[TIME]?.village ?? SIGN.village)(g, col);
  }
  g.restore();
}
// the banner over a castle
export function flag(g, c, o, x, y, t) {
  const i = flagPic(c, o);
  if (!i) return;
  const w = t * 0.72;
  g.drawImage(i, x - w / 2, y - t, w, t);
}

// A company of soldiers: their number on a shield in the colour of their lord, and a point to where they go. Gives back its box.
export function token(g, x, y, { words, col, to, chosen, k = 1, many = 1, foe = false }) {
  g.font = `700 ${Math.round(14 * Math.max(1, k))}px Palatino,Georgia,serif`;
  const w = Math.max(24, g.measureText(words).width + 13) * 1,
    t = 21 * Math.max(1, k),
    r = 6;
  if (to != null) {
    const cx = Math.cos(to),
      cy = Math.sin(to),
      d = Math.min(w / 2 / Math.max(0.01, Math.abs(cx)), t / 2 / Math.max(0.01, Math.abs(cy))) + 1;
    g.save();
    g.translate(x + cx * d, y + cy * d);
    g.rotate(to);
    g.fillStyle = chosen ? '#ffe08a' : col;
    g.strokeStyle = '#1d1007';
    g.lineWidth = 1.4;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(-3, -8);
    g.lineTo(11, 0);
    g.lineTo(-3, 8);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }
  // several armies: shields behind the first
  for (let i = Math.min(3, many) - 1; i > 0; i--) {
    g.beginPath();
    g.roundRect(x - w / 2 + i * 3.5, y - t / 2 - i * 3.5, w, t, r);
    g.fillStyle = col;
    g.fill();
    g.strokeStyle = '#1d1007';
    g.lineWidth = 1.4;
    g.stroke();
  }
  g.beginPath();
  g.roundRect(x - w / 2, y - t / 2, w, t, r);
  if (chosen) {
    g.strokeStyle = '#1d1007';
    g.lineWidth = 7;
    g.stroke();
    g.strokeStyle = '#ffd766';
    g.lineWidth = 5;
    g.stroke();
  }
  g.fillStyle = col;
  g.fill();
  g.strokeStyle = '#1d1007';
  g.lineWidth = 1.5;
  g.stroke();
  if (foe && !chosen) {
    g.strokeStyle = '#ff5a38';
    g.lineWidth = 2;
    g.stroke();
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(20,10,4,.75)';
  g.lineWidth = 2.6;
  g.strokeText(words, x, y + 1);
  g.fillStyle = '#fff6dc';
  g.fillText(words, x, y + 1);
  g.textBaseline = 'alphabetic';
  return [x - w / 2 - 3, y - t / 2 - 3, x + w / 2 + 3, y + t / 2 + 3];
}
export function cart(g, x, y, col, k = 1) {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.lineWidth = 1;
  g.strokeStyle = '#1d1007';
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(-6, -4);
  g.lineTo(6, -4);
  g.lineTo(4.6, 1.6);
  g.lineTo(-4.6, 1.6);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = WALL;
  for (const a of [-3, 3]) {
    g.beginPath();
    g.arc(a, 3, 2.3, 0, 7);
    g.fill();
    g.stroke();
  }
  g.restore();
}
export function swords(g, x, y, k = 1) {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  for (const [w, s] of [
    [5.6, '#2a0d06'],
    [2.6, '#ffe9b0'],
  ]) {
    g.strokeStyle = s;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-9, -9);
    g.lineTo(9, 9);
    g.moveTo(9, -9);
    g.lineTo(-9, 9);
    g.moveTo(-9, 4.4);
    g.lineTo(-4.4, 9);
    g.moveTo(9, 4.4);
    g.lineTo(4.4, 9);
    g.stroke();
  }
  g.restore();
}
// where the owners' borders run: a thin wash inside, and a stronger band along the line. g stands on tiles; dot = one dot of the screen in tiles
export function realms(g, M, c, col, dot) {
  for (const [o, path] of M.owned(c)) {
    const k = col(o);
    if (!k) continue;
    g.save();
    g.clip(path);
    g.globalAlpha = 0.17;
    g.fillStyle = k;
    g.fill(path);
    g.globalAlpha = 0.3;
    g.strokeStyle = k;
    g.lineWidth = 13 * dot;
    g.stroke(path);
    g.globalAlpha = 0.95;
    g.lineWidth = 3.4 * dot;
    g.stroke(path);
    g.restore();
  }
}
export function roads(g, M, dot, wide = 1) {
  g.lineJoin = g.lineCap = 'round';
  g.strokeStyle = 'rgba(84,50,20,.85)';
  g.lineWidth = 3.4 * dot * wide;
  g.stroke(M.roads);
  g.strokeStyle = '#f7ebc8';
  g.lineWidth = 1.7 * dot * wide;
  g.stroke(M.roads);
}
// goods without an icon of their own: a small drawing and its colour
const GOOD_LOOK = {
  salt: ['heap', '#fbf7ea'],
  saltpetre: ['heap', '#d9d2a8'],
  silver: ['heap', '#c3ccd4'],
  copper: ['heap', '#c8703a'],
  bronze: ['heap', '#b0803a'],
  coal: ['heap', '#3b3835'],
  steel: ['heap', '#7f93a6'],
  aluminium: ['heap', '#d3dbe0'],
  uranium: ['heap', '#8fc13e'],
  rare: ['heap', '#b06ac0'],
  lithium: ['heap', '#e58fa8'],
  titanium: ['heap', '#8b8fb8'],
  oil: ['drop', '#2a2622'],
  lamp_oil: ['drop', '#e0b13a'],
  dyes: ['drop', '#8a3aa0'],
  rubber: ['drop', '#f0eee2'],
  deuterium: ['drop', '#48b8d8'],
  amber: ['drop', '#e08a20'],
  soap: ['drop', '#f0c4d0'],
  furs: ['cloth', '#8a5a30'],
  linen: ['cloth', '#efe6c8'],
  felt: ['cloth', '#b0503a'],
  sailcloth: ['cloth', '#f4eeda'],
  wine: ['bunch', '#7a2450'],
  olives: ['bunch', '#7c8a2e'],
  figs: ['bunch', '#5c3a66'],
  oysters: ['pearl', '#c9c0b0'],
  pearls: ['pearl', '#fff6ee'],
  crab: ['pearl', '#e0704a'],
  mushrooms: ['cap', '#c0583a'],
  bells: ['bell', '#d8a838'],
  glass: ['cup', '#a8dcdc'],
  tiles: ['tile', '#3f86b8'],
  chips: ['tile', '#4a8a50'],
  horses: ['shoe', '#7d828a'],
  saddles: ['shoe', '#9a5a28'],
};
const GOOD_SIGN = {
  heap(g) {
    for (const [x, y, r] of [
      [-3.1, 2.4, 3],
      [3.2, 2.5, 2.9],
      [0, -1.8, 3.2],
    ])
      poly(g, x - r, y + r * 0.7, x - r * 0.7, y - r * 0.6, x + r * 0.2, y - r, x + r, y - r * 0.1, x + r * 0.7, y + r * 0.8);
  },
  drop(g) {
    g.beginPath();
    g.moveTo(0, -6);
    g.bezierCurveTo(1.5, -2.6, 4.4, -0.6, 4.4, 2);
    g.arc(0, 2, 4.4, 0, Math.PI);
    g.bezierCurveTo(-4.4, -0.6, -1.5, -2.6, 0, -6);
    g.fill();
    g.stroke();
  },
  cloth(g) {
    poly(g, -5.5, -3, 3, -5, 5.6, -2, 5.6, 4, -3, 5.4, -5.5, 2.6);
    g.beginPath();
    g.moveTo(-5.5, -3);
    g.lineTo(-3, -0.4);
    g.lineTo(5.6, -2);
    g.moveTo(-3, -0.4);
    g.lineTo(-3, 5.4);
    g.stroke();
  },
  bunch(g) {
    for (const [x, y] of [
      [-3.6, -1.6],
      [0, -1.8],
      [3.6, -1.6],
      [-1.8, 1.4],
      [1.8, 1.4],
      [0, 4.4],
    ]) {
      g.beginPath();
      g.arc(x, y, 2, 0, 7);
      g.fill();
      g.stroke();
    }
    g.beginPath();
    g.moveTo(0, -3.8);
    g.lineTo(1.4, -6.2);
    g.stroke();
  },
  pearl(g) {
    poly(g, -5.6, 1, -3.6, -3.4, 0, -4.8, 3.6, -3.4, 5.6, 1, 0, 5);
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(0, 0.4, 1.8, 0, 7);
    g.fill();
    g.stroke();
  },
  cap(g) {
    const f = g.fillStyle;
    g.fillStyle = WALL;
    poly(g, -1.7, 0, 1.7, 0, 2.2, 5, -2.2, 5);
    g.fillStyle = f;
    g.beginPath();
    g.arc(0, 0.4, 5.4, Math.PI, 0);
    g.closePath();
    g.fill();
    g.stroke();
  },
  bell(g) {
    g.beginPath();
    g.moveTo(-5, 3.4);
    g.quadraticCurveTo(-3, 1, -3, -2);
    g.arc(0, -2, 3, Math.PI, 0);
    g.quadraticCurveTo(3, 1, 5, 3.4);
    g.closePath();
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(0, 4.6, 1.3, 0, 7);
    g.fill();
    g.stroke();
  },
  cup(g) {
    poly(g, -3.6, -5, 3.6, -5, 2.6, -0.4, 0.6, 1, 0.6, 3.8, 3, 5, -3, 5, -0.6, 3.8, -0.6, 1, -2.6, -0.4);
  },
  tile(g) {
    poly(g, -4.6, -4.6, 4.6, -4.6, 4.6, 4.6, -4.6, 4.6);
    g.fillStyle = '#f8ecca';
    poly(g, 0, -3, 3, 0, 0, 3, -3, 0);
  },
  shoe(g) {
    const f = g.fillStyle;
    for (const [w, k] of [
      [4.4, INK],
      [2.6, f],
    ]) {
      g.lineWidth = w;
      g.strokeStyle = k;
      g.beginPath();
      g.moveTo(-3, 4.4);
      g.quadraticCurveTo(-5.4, -4.4, 0, -4.4);
      g.quadraticCurveTo(5.4, -4.4, 3, 4.4);
      g.stroke();
    }
  },
};
// a good, drawn round x, y
export function good_sign(g, good, x, y, r) {
  const L = GOOD_LOOK[good];
  if (!L) {
    const i = goodPic(good);
    if (i) g.drawImage(i, x - r * 0.75, y - r * 0.75, r * 1.5, r * 1.5);
    return;
  }
  g.save();
  g.translate(x, y);
  g.scale(r / 8.4, r / 8.4);
  g.lineWidth = 0.9;
  g.lineJoin = 'round';
  g.strokeStyle = INK;
  g.fillStyle = L[1];
  GOOD_SIGN[L[0]](g);
  g.restore();
}
// what a place gives, in a ring of its owner's colour
export function plaque(g, good, x, y, r, col) {
  for (const [w, k] of [
    [2.4, '#2a1708'],
    [1.4, col],
    [-1.2, '#f8ecca'],
  ]) {
    g.beginPath();
    g.arc(x, y, r + w, 0, 7);
    g.fillStyle = k;
    g.fill();
  }
  good_sign(g, good, x, y, r);
}
// something is wrong here
export function trouble_mark(g, x, y, col) {
  g.beginPath();
  g.arc(x, y, 7, 0, 7);
  g.fillStyle = col;
  g.fill();
  g.strokeStyle = '#fff3d0';
  g.lineWidth = 1.6;
  g.stroke();
  g.fillStyle = '#fff';
  g.fillRect(x - 1.1, y - 4.2, 2.2, 5);
  g.fillRect(x - 1.1, y + 2, 2.2, 2.2);
}
