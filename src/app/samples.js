// A few ready castles for the title, pictures and tests, built through World.do like a player would.
import { G } from '../sim/world.js';
export function build(w, name) {
  const was = w.free;
  w.free = true;
  const bad = [],
    go = (c) => {
      const r = w.do(c);
      if (!r.ok) bad.push(c.do + ' ' + r.why);
    };
  const small = name === 'small',
    n = small ? 6 : 9,
    rad = small ? 14 : 19,
    half = (v) => Math.round(v * 2) / 2,
    pts = [];
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * (i + 0.5)) / n,
      r = rad * (small ? 1 : 1 + 0.09 * Math.sin(i * 2.3));
    pts.push({ x: half(Math.sin(a) * r), y: half(Math.cos(a) * r) });
  }
  for (let i = 0; i < n; i++)
    go({
      do: 'wall',
      a: pts[i],
      b: pts[(i + 1) % n],
      mat: name === 'wood' ? 'wood' : 'stone',
      h: 2.6,
      top: name === 'show' && i % 4 === 1 ? 'roofed' : 'battlements',
    });
  for (let i = 0; i < n; i++)
    go({
      do: 'tower',
      p: pts[i],
      shape: small ? 'square' : ['round', 'square', 'eight', 'round'][i % 4],
      h: [6, 8, 6, 10][i % 4],
      roof: ['cone', 'open', 'pyramid', 'hoarding'][i % 4],
      arm: ['archers', 'crossbow', 'pots', 'archers'][i % 4],
      angle: 0,
    });
  go({ do: 'gate', p: { x: (pts[n - 1].x + pts[0].x) / 2, y: (pts[n - 1].y + pts[0].y) / 2 }, style: name === 'show' ? 'bridge' : 'plain' });
  if (!small) {
    const at = (a, r) => ({ x: Math.sin(a) * r, y: Math.cos(a) * r }),
      out = (p) => {
        const r = Math.hypot(p.x, p.y),
          k = (r + 4.7) / r;
        return { x: p.x * k, y: p.y * k };
      },
      m = n * 4;
    for (const i of [n - 3, n - 2, n - 1, 0, 1]) go({ do: 'paint', g: G.MOAT, from: out(pts[i]), to: out(pts[(i + 1) % n]), r: 1.5 });
    for (let i = 0; i < m; i++) {
      const a = (Math.PI * 2 * i) / m,
        b = (Math.PI * 2 * (i + 1)) / m;
      if (a > 2.2 && a < 4.2) go({ do: 'paint', g: G.MARSH, from: at(a, 28), to: at(b, 29), r: 4 });
    }
    for (const [k, x, y, a] of [
      ['barracks', -10, 4, 1.2],
      ['yard', 10, 5, -1],
      ['well', 5, 9, 0],
      ['house', -8, -9, 0.5],
      ['house', -4, -12, 0.1],
      ['house', 9, -8, -0.5],
      ['market', -6, 11, 0.2],
      ['house', 12, -2, 1.5],
    ])
      go({ do: 'house', kind: k, p: { x, y }, angle: a });
    for (const [k, x, y] of [
      ['spikes', -31, -1],
      ['spikes', -31, 3],
      ['pit', 3, 33],
      ['tar', -3, 34],
    ])
      go({ do: 'trap', kind: k, p: { x, y } });
    go({ do: 'keep', stage: 2, style: 'square' });
  }
  for (const [k, c] of small
    ? [['archer', 6]]
    : [
        ['archer', 14],
        ['spear', 10],
        ['swords', 6],
        ['mason', 1],
      ])
    go({ do: 'hire', kind: k, n: c });
  w.free = was;
  return bad;
}
