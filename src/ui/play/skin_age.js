// The buttons, boards and papers of each age. The layout is the same in all seven: only colour, letters and the ground they stand on change. The skin follows `data-age` on #ui.
//   skin_age(root)         from the start on: watches data-age and dresses the page (data-skin tells which age it wears now)
//   recolour(css, n)       the same style text in the colours and letters of age n. Every colour keeps its lightness, so words stay as easy to read; the dark sheets of ages 6 and 7
//                          turn light grounds dark and dark words light
//   skin_of(n)             { ink, ink2, cream, accent, paper, font, dark } for pictures that write their own words (maps, seals)
//   hold_skin(promise)     the next change of skin waits for this (age_moment.js changes it behind the name of the age)
import { grounds } from '../skin.js';

// base colours: dark (boards, shadows, ink), light (paper, cream), accent (brass). Only their hue counts, the lightness comes from the old colour
const LOOKS = {
  2: { dark: '#4a2c20', light: '#d9cfae', accent: '#9fb7d1', text: 'Baskerville', head: 'Baskerville', size: 101, hsize: 97 },
  3: { dark: '#3a3d42', light: '#d6cfae', accent: '#d08a3c', text: 'Baskerville', head: 'Baskerville', size: 101, hsize: 97 },
  4: { dark: '#4a4e2a', light: '#d5cda6', accent: '#b8a15a', text: 'American Typewriter', head: 'American Typewriter', size: 87, hsize: 84 },
  5: { dark: '#33424f', light: '#c9d3dd', accent: '#3f7fb5', text: 'Helvetica Neue', head: 'Helvetica Neue', size: 95, hsize: 90 },
  6: { dark: '#17383f', light: '#a9dedd', accent: '#4fd6d0', text: 'Avenir Next', head: 'Avenir Next', size: 94, hsize: 88, night: true },
  7: { dark: '#23263f', light: '#e2d8c0', accent: '#f0c46a', text: 'Avenir Next', head: 'Avenir Next', size: 94, hsize: 88, night: true },
};
// the names of the cuts of each letter on a Mac: plain, bold, italic
const CUTS = {
  Baskerville: ['Baskerville', 'Baskerville-SemiBold', 'Baskerville-Italic'],
  'American Typewriter': ['AmericanTypewriter', 'AmericanTypewriter-Semibold', 'AmericanTypewriter'],
  'Helvetica Neue': ['HelveticaNeue', 'HelveticaNeue-Bold', 'HelveticaNeue-Italic'],
  'Avenir Next': ['AvenirNext-Medium', 'AvenirNext-DemiBold', 'AvenirNext-MediumItalic'],
};
const AFTER = { 'American Typewriter': 'Courier', 'Helvetica Neue': 'Arial', 'Avenir Next': "'Helvetica Neue'" };

// ---------------------------------------------------------------- colours
const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
  gam = (v) => Math.round(255 * Math.max(0, Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))),
  lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2],
  ss = (a, b, x) => ((x = Math.max(0, Math.min(1, (x - a) / (b - a)))), x * x * (3 - 2 * x)),
  mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const hex = (s) => {
  s = s.slice(1);
  if (s.length < 6) s = [...s].map((c) => c + c).join('');
  return [0, 2, 4, 6].map((i) => (s.length > i ? parseInt(s.slice(i, i + 2), 16) : 255));
};
export const read = (s) => {
  if (s[0] === '#') {
    const c = hex(s);
    return { rgb: c.slice(0, 3), a: c[3] / 255 };
  }
  const n = s.match(/[\d.]+%?/g).map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : +v));
  return { rgb: n.slice(0, 3), a: n[3] ?? 1 };
};
export const light_of = (rgb) => lum(rgb.map(lin));
// colour c (linear) at lightness y: darker by less light, lighter by white
const at = (c, y) => {
  const l = lum(c) || 1e-4;
  return y <= l && Math.max(...c) * (y / l) <= 1 ? c.map((v) => (v * y) / l) : mix(c, [1, 1, 1], (y - l) / (1 - l));
};
const base = {};
for (const n in LOOKS)
  base[n] = {
    dark: hex(LOOKS[n].dark).slice(0, 3).map(lin),
    light: hex(LOOKS[n].light).slice(0, 3).map(lin),
    accent: hex(LOOKS[n].accent).slice(0, 3).map(lin),
  };
// what: 'ink' words, 'ground' behind them, '' all else
export function shade(s, n, what = '') {
  const { rgb, a } = read(s),
    [r, g, b] = rgb,
    hi = Math.max(r, g, b),
    lo = Math.min(r, g, b),
    d = hi - lo,
    hue = !d ? 0 : hi === r ? (60 * ((g - b) / d) + 360) % 360 : hi === g ? 60 * ((b - r) / d) + 120 : 60 * ((r - g) / d) + 240,
    sat = d / 255 / (1 - Math.abs((hi + lo) / 255 - 1) || 1),
    c = rgb.map(lin),
    B = base[n];
  let y = lum(c);
  const y0 = y;
  if (LOOKS[n].night) {
    if (what === 'ink' && y < 0.18) y = 0.8 - 1.5 * y;
    if (what === 'ground' && y >= 0.18 && a > 0.35) y = 0.06 - 0.035 * y;
  }
  let o;
  // brown, brass, oak and parchment turn into the colours of the age; red, green and blue mean something and stay
  if (hue >= 19 && hue <= 64 && sat > 0.1) {
    const k = ss(0.4, 0.62, sat) * ss(0.07, 0.16, y0) * (1 - ss(0.66, 0.84, y0));
    o = mix(at(mix(B.dark, B.light, ss(0.12, 0.4, y0)), y), at(B.accent, y), k);
  } else if (y === y0) return s;
  else o = at(c, y);
  const q = o.map(gam);
  return a < 1 ? `rgba(${q},${+a.toFixed(3)})` : `rgb(${q})`;
}
const COLOUR = /#[0-9a-fA-F]{3,8}\b|rgba?\([^()]*\)/g,
  // a word of style: its name and what follows, up to the end of it
  WORD = /([{;]\s*|\*\/\s*|^\s*)(--[\w-]+|[a-z-]+)(\s*:)([^;{}]*)(?=[;}]|$)/g,
  INK = new Set(['color', 'fill', '--ink', '--ink2', '--red', '-webkit-text-fill-color']),
  what_of = (p, v) => (INK.has(p) ? 'ink' : p.startsWith('background') || p === '--hole' || p === 'text-shadow' ? 'ground' : '');
export function recolour(css, n) {
  if (!LOOKS[n]) return css;
  return css.replace(WORD, (_, a, p, c, v) => {
    if (v.includes('#') || v.includes('rgb')) v = v.replace(COLOUR, (s) => shade(s, n, what_of(p)));
    if (p.startsWith('font'))
      v = v.replace(/(['"]?)Luminari\1\s*,?/g, `EbbHead${n},`).replace(/(['"]?)Palatino\1(?=\s*[,;!]|\s*$)/g, `EbbText${n},Palatino`);
    return a + p + c + v;
  });
}
const face = (n) => {
  const L = LOOKS[n],
    C = CUTS[L.text],
    f = (name, cut, w, st, size) =>
      `@font-face{font-family:${name}${n};font-weight:${w};font-style:${st};size-adjust:${size}%;src:local("${cut}")${AFTER[L.text] ? `,local(${JSON.stringify(AFTER[L.text].replace(/'/g, ''))})` : ''};}`;
  return (
    f('EbbText', C[0], '100 500', 'normal', L.size) +
    f('EbbText', C[1], '600 900', 'normal', L.size) +
    f('EbbText', C[2], '100 900', 'italic', L.size) +
    f('EbbHead', C[C.length > 2 && n > 2 ? 1 : 0], '100 900', 'normal', L.hsize)
  );
};

// ---------------------------------------------------------------- what is more than a colour: nails, seams, edges. No sizes here, only paint
const flat = 'background:var(--oak) padding-box,var(--e) border-box;',
  signal = (red, green) =>
    `#ui [style*="color: rgb(122, 26, 16)"],#ui [style*="color:rgb(122, 26, 16)"]{color:${red}!important}#ui [style*="color: rgb(51, 80, 12)"]{color:${green}!important}`,
  EXTRA = {
    2: `.nails::before{--n:radial-gradient(circle at 40% 35%,#f4f8ff,#9fb0c4 45%,#3c4654 75%,rgba(0,0,0,.4) 85%,transparent 95%)}
.sheet::after{content:"";position:absolute;top:0;bottom:0;left:9px;width:3px;pointer-events:none;background:linear-gradient(90deg,#3d5f8f,#6d8fbd,#3d5f8f);opacity:.55}`,
    3: `.nails::before{--n:radial-gradient(circle at 38% 32%,#b9bec6,#6a7079 40%,#25282d 72%,rgba(0,0,0,.5) 86%,transparent 96%);background:var(--n) 0 0/9px 9px no-repeat,var(--n) 100% 0/9px 9px no-repeat,var(--n) 0 100%/9px 9px no-repeat,var(--n) 100% 100%/9px 9px no-repeat,var(--n) 50% 0/9px 9px no-repeat,var(--n) 50% 100%/9px 9px no-repeat}
.board,.k{border-radius:4px}`,
    4: `.nails::before{--n:radial-gradient(circle,rgba(0,0,0,.85) 22%,#a89a5c 30%,#6a6236 62%,transparent 72%)}
.board{border-radius:5px}.k{border-radius:3px}#ui .kone.off{opacity:.84}.board:not(.sheet)::after{content:"";position:absolute;inset:3px;border:1px dashed rgba(214,205,150,.28);border-radius:3px;pointer-events:none}`,
    5: `.nails::before{display:none}.board{--e:linear-gradient(#5d707f,#465663);${flat}border-width:2.5px;box-shadow:0 0 0 1px rgba(10,20,30,.55),0 8px 24px rgba(8,16,26,.42)}
.k{background:var(--oak2);border-color:#5f7483;text-shadow:none;box-shadow:0 1px 2px rgba(5,12,20,.4)}.k.brass{background:linear-gradient(#2f6fa6,#27618f);border-color:#7fb2da;color:#fff;--ink:#fff;--ink2:#eaf4fd;--hole:#1c4a70;text-shadow:none;box-shadow:0 1px 3px rgba(5,12,20,.4)}
.k .key{opacity:1;color:#fff}.k.brass:disabled{color:#fff}.k.parch{background:#eef2f6;border-color:#8b9caa;box-shadow:0 1px 2px rgba(20,40,60,.25)}.k.oak.on{background:linear-gradient(#2c668f,#235578);border-color:#a9d2f0;box-shadow:none}
.k.parch.on{background:#2c668f;border-color:#1c4a70;box-shadow:none}.k.red{background:linear-gradient(#a93426,#8f2518)}.sheet::before{background:var(--parch)}`,
    6: `.nails::before{display:none}.board{--e:linear-gradient(#2f6c70,#21494f);${flat}box-shadow:0 0 0 1px rgba(0,10,12,.7),0 8px 26px rgba(0,8,12,.5)}
.k{background:var(--oak2);border-color:#3c7378;text-shadow:none;box-shadow:none}.k.brass{background:linear-gradient(#0f625f,#0b4c4d);border-color:#4fd6d0;color:#f0fffe;--ink:#f0fffe;--ink2:#d5f7f4;--hole:#06302f;text-shadow:none;box-shadow:inset 0 0 0 1px rgba(79,214,208,.25)}
.k.brass:disabled,.k.parch:disabled{color:#d3e9e8}.k.parch{background:#1a2e35;border-color:#47777c;box-shadow:none}.k.oak.on,.k.parch.on{background:#0f5553;border-color:#7ff0ea;box-shadow:none;color:#f0fffe}
.sheet::before{background:var(--parch)}.sheet.hscroll::before{box-shadow:none}${signal('#ff9d90', '#a5dc8c')}`,
    7: `.nails::before{display:none}.board{--e:linear-gradient(rgba(255,255,255,.62),rgba(255,255,255,.38)),linear-gradient(#0a0b12,#0a0b12);${flat}border-width:2.5px;box-shadow:0 0 0 1px rgba(0,0,0,.8),0 8px 26px rgba(0,0,0,.55)}
.k{background:var(--oak2);border-color:#5b5e76;text-shadow:none;box-shadow:none}.k.brass{background:linear-gradient(#6a5220,#503d16);border-color:#f0c46a;color:#fffaf0;--ink:#fffaf0;--ink2:#f7ead0;--hole:#2f240c;text-shadow:none;box-shadow:none}
.k.brass:disabled,.k.parch:disabled{color:#e6e1d6}.k.parch{background:#1c1e2c;border-color:#6d7088;box-shadow:none}.k.oak.on,.k.parch.on{background:#4a3a17;border-color:#ffdf9a;box-shadow:none;color:#fffaf0}
.sheet::before{background:var(--parch)}.sheet.hscroll::before{box-shadow:none}${signal('#ff9d90', '#a5dc8c')}`,
  };

export const skin_of = (n) => {
  const v = (s, w) => (LOOKS[n] ? shade(s, n, w) : s),
    L = LOOKS[n];
  return {
    ink: v('#2f2013', 'ink'),
    ink2: v('#4f3115', 'ink'),
    cream: v('#f3e3bf'),
    accent: L?.accent || '#d9ab57',
    paper: v('#f0dcb2', 'ground'),
    font: L ? `'${L.text}',Palatino,serif` : 'Palatino,serif',
    dark: !!L?.night,
  };
};

// ---------------------------------------------------------------- dressing the page
const old = new WeakMap(); // style element: its own text
let wears = 1,
  wait = null,
  more = null;
export const hold_skin = (p) => (wait = p);
function dress(e, n) {
  if (e === more || e.dataset.keep !== undefined) return;
  if (!old.has(e)) {
    if (n < 2) return;
    old.set(e, e.textContent);
  }
  const t = recolour(old.get(e), n);
  if (e.textContent !== t) e.textContent = t;
}
function wear(root, n, set) {
  wears = n;
  for (const k in set) document.documentElement.style.setProperty(k, set[k]);
  if (n > 1 && !more) more = document.createElement('style');
  for (const e of document.querySelectorAll('style')) dress(e, n);
  if (more) {
    more.textContent = n > 1 ? face(n) + EXTRA[n].replace(/(^|[}])\s*(?=[.#])/g, '$1') : '';
    document.head.append(more); // last, so that it wins
  }
  root.dataset.skin = n;
}
export function skin_age(root) {
  let want = 1;
  const go = async () => {
    const n = Math.max(1, Math.min(7, +root.dataset.age || 1));
    if (n === want) return;
    want = n;
    const [set] = await Promise.all([grounds(n), wait]);
    wait = null;
    if (want === n) wear(root, n, set);
  };
  new MutationObserver(go).observe(root, { attributes: true, attributeFilter: ['data-age'] });
  // styles that come later, with the first look at a page
  new MutationObserver((L) => {
    if (wears < 2) return;
    let late = false;
    for (const m of L) for (const e of m.addedNodes) if (e.nodeName === 'STYLE' && e !== more) ((late = true), dress(e, wears));
    if (late) document.head.append(more);
  }).observe(document.head, { childList: true });
  go();
}
