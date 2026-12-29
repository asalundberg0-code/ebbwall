// Eight painted views, one for each kingdom: its land, its light and its first castle. For the page where you choose who you will be.
// paint_realm is sent to a worker as text, so everything it needs stands inside it: no names from outside, no page.

// g: a 2D context, w wide and w * 9 / 16 high. make(w, h) gives another canvas. The scene is thought in 1600 x 900.
export function paint_realm(g, id, w, make) {
  const W = 1600,
    H = 900,
    S = w / W,
    PI = Math.PI;
  let seed = 7;
  for (const q of id) seed = (seed * 31 + q.charCodeAt(0)) >>> 0;
  const rnd = () => {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    r = (a, b) => a + (b - a) * rnd(),
    bell = () => (rnd() + rnd() + rnd()) / 1.5 - 1,
    pick = (l) => l[Math.floor(rnd() * l.length)],
    clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
    rgb = (c) => (typeof c === 'string' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c),
    mix = (a, b, t) => {
      const p = rgb(a),
        q = rgb(b);
      return p.map((v, i) => v + (q[i] - v) * t);
    },
    lift = (c, k) => mix(c, k > 0 ? '#ffffff' : '#000000', Math.abs(k)),
    css = (c, a = 1) => {
      const q = rgb(c);
      return `rgba(${q[0] | 0},${q[1] | 0},${q[2] | 0},${a})`;
    },
    hash = (n) => {
      const x = Math.sin(n * 127.1) * 43758.5453;
      return x - Math.floor(x);
    },
    n1 = (x, s = 0) => {
      const i = Math.floor(x),
        f = x - i,
        u = f * f * (3 - 2 * f);
      return hash(i + s * 57.3) * (1 - u) + hash(i + 1 + s * 57.3) * u;
    },
    fbm = (x, s = 0, o = 4) => {
      let v = 0,
        a = 0.5;
      for (let i = 0; i < o; i++, x *= 2.07, a /= 2) v += a * n1(x, s + i);
      return v * 2 - 1;
    };
  g.setTransform(S, 0, 0, S, 0, 0);
  g.lineCap = g.lineJoin = 'round';
  let sun = -1; // the light comes from the left (-1) or from the right (1)

  // ---- small tools
  const line = (y0, y1, stops, x0 = 0, x1 = 0) => {
      const q = g.createLinearGradient(x0, y0, x1, y1);
      for (const [at, c, a] of stops) q.addColorStop(at, css(c, a ?? 1));
      return q;
    },
    poly = (pts, fill) => {
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      if (fill) {
        g.fillStyle = Array.isArray(fill) ? css(fill) : fill;
        g.fill();
      }
    },
    blob = (x, y, rx, ry, c, a = 1, hard = 0) => {
      g.save();
      g.translate(x, y);
      g.scale(rx, ry);
      const q = g.createRadialGradient(0, 0, hard, 0, 0, 1);
      q.addColorStop(0, css(c, a));
      if (!hard) q.addColorStop(0.5, css(c, a * 0.36));
      q.addColorStop(1, css(c, 0));
      g.fillStyle = q;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    },
    oval = (x, y, rx, ry, c, a = 1, turn = 0) => {
      g.fillStyle = css(c, a);
      g.beginPath();
      g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), turn, 0, 7);
      g.fill();
    },
    stroke = (pts, c, wide, a = 1) => {
      g.strokeStyle = css(c, a);
      g.lineWidth = wide;
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    },
    glow = (f, mode = 'screen') => {
      g.save();
      g.globalCompositeOperation = mode;
      f();
      g.restore();
    },
    sky = (stops, to = 640) => {
      g.fillStyle = line(0, to, stops);
      g.fillRect(0, 0, W, H);
    },
    sunny = (x, y, rad, c, k = 1) =>
      glow(() => {
        blob(x, y, 900, 620, c, 0.34 * k);
        blob(x, y, 360, 300, c, 0.5 * k);
        blob(x, y, rad * 3, rad * 3, lift(c, 0.4), 0.8 * k);
        blob(x, y, rad, rad, '#fffbe8', 1, 0.75);
      }),
    // heaped clouds: dark bellies first, light on the side of the sun
    cloud = (x, y, wide, high, lit, dark, a = 1) => {
      const L = [];
      const n = 26 + Math.round(wide / 9);
      for (let i = 0; i < n; i++) {
        const u = bell(),
          top = Math.pow(1 - Math.min(1, Math.abs(u)), 0.7) * (0.65 + 0.5 * n1(u * 5 + x, 3));
        const v = rnd() * top;
        L.push([x + u * wide, y - v * high, (0.1 + 0.16 * rnd()) * high * (1.25 - v * 0.4) + 6]);
      }
      L.sort((p, q) => p[1] - q[1]);
      for (const [p, q, s] of L) {
        const t = clamp((y - q) / high);
        blob(p, q, s * 1.7, s * 1.05, mix(dark, lit, 0.1 + 0.5 * t), a * 0.85, 0.55);
        blob(p + sun * s * 0.42, q - s * 0.36, s * 1.05, s * 0.72, lit, a * (0.3 + 0.6 * t), 0.42);
      }
      blob(x, y + high * 0.08, wide * 1.05, high * 0.16, dark, a * 0.5);
    },
    streaks = (y0, y1, c, n, a, len = 300) => {
      for (let i = 0; i < n; i++) {
        const y = r(y0, y1);
        blob(r(-50, W + 50), y, r(0.4, 1) * len, r(3, 11), c, a * r(0.4, 1));
      }
    },
    haze = (y, high, c, a) => {
      g.fillStyle = line(y - high, y + high, [
        [0, c, 0],
        [0.5, c, a],
        [1, c, 0],
      ]);
      g.fillRect(0, y - high, W, high * 2);
    },
    // a broken line from a to b
    crag = (a, b, rough, n = 5) => {
      let L = [a, b];
      for (let k = 0; k < n; k++) {
        const M = [L[0]];
        for (let i = 1; i < L.length; i++) {
          const [x0, y0] = L[i - 1],
            [x1, y1] = L[i],
            d = Math.hypot(x1 - x0, y1 - y0) * rough;
          M.push([(x0 + x1) / 2 + r(-d, d), (y0 + y1) / 2 + r(-d, d) * 0.5], L[i]);
        }
        L = M;
      }
      return L;
    },
    // one mountain: a light side, a dark side, ribs of rock, snow. foot: the colour of the air at its foot
    mountain = (x, y, wide, high, o) => {
      const B = y + high,
        L = crag([x, y], [x - wide * 0.5, B], 0.09),
        Rr = crag([x, y], [x + wide * 0.5, B], 0.09),
        M = crag([x, y], [x + wide * (o.lean ?? 0.06), B], 0.17),
        left = [...L, ...[...M].reverse()],
        right = [...M, ...[...Rr].reverse()],
        side = (lit, dark, foot = 1) => {
          const A = sun < 0 ? left : right,
            D = sun < 0 ? right : left,
            air = o.air ?? 0.92;
          poly(
            D,
            line(y, B, [
              [0, dark],
              [1, mix(dark, o.foot, air * foot)],
            ]),
          );
          poly(
            A,
            line(y, B, [
              [0, lit],
              [1, mix(lit, o.foot, air * foot)],
            ]),
          );
        },
        ribs = (lit, dark, n, a) => {
          for (let i = 0; i < n; i++) {
            const s = rnd() < 0.5 ? -1 : 1,
              t = Math.pow(rnd(), 0.8) * 0.8,
              q = M[Math.floor(t * (M.length - 1))],
              far = r(0.05, 0.32) * wide * (0.3 + t),
              p0 = [q[0] + s * far * r(0, 0.7), q[1] + r(-0.02, 0.1) * high],
              l = r(0.06, 0.2) * high,
              edge = wide * 0.5 * clamp((p0[1] - y) / high);
            if (Math.abs(p0[0] - x) > edge * 0.82) continue;
            const c = s === sun ? dark : lit;
            poly(
              [p0, [p0[0] + s * l * 0.5, p0[1] + l], [p0[0] + s * l * 0.32 - s * 5, p0[1] + l * 0.7], [p0[0] - s * l * 0.1, p0[1] + l * 0.5]],
              css(mix(c, o.foot, clamp((p0[1] - y) / high) * 0.7), a),
            );
          }
        };
      side(o.lit, o.dark);
      g.save();
      poly([...L, ...[...Rr].reverse()]);
      g.clip();
      ribs(o.lit, o.dark, 46, 0.5);
      if (o.snow) {
        const line1 = [];
        for (let i = 0; i <= 26; i++) {
          const u = i / 26;
          line1.push([x - wide * 0.55 + u * wide * 1.1, y + high * o.snow * (0.55 + 0.75 * n1(u * 9 + x, 8)) + (i % 2 ? high * 0.09 : -high * 0.04)]);
        }
        poly([[x - wide, y - 50], ...line1, [x + wide, y - 50]]);
        g.clip();
        side(o.white ?? '#fbf7ee', o.blue ?? '#93a9c6', 0.55);
        ribs(o.white ?? '#fbf7ee', o.blue ?? '#93a9c6', 26, 0.7);
      }
      g.restore();
    },
    // ground: f(x) is its upper edge. Brush strokes in the colours of pal, larger the nearer
    ground = (f, c0, c1, pal, n, o = {}) => {
      const P = [[-20, H + 20]];
      for (let x = -20; x <= W + 20; x += 10) P.push([x, f(x)]);
      P.push([W + 20, H + 20]);
      let lo = H;
      for (const p of P) lo = Math.min(lo, p[1]);
      const deep = o.deep ?? H - lo;
      g.save();
      poly(
        P,
        line(lo, lo + deep, [
          [0, c0],
          [1, c1],
        ]),
      );
      g.clip();
      for (let i = 0; i < n; i++) {
        const x = r(-20, W + 20),
          t = Math.pow(rnd(), o.pow ?? 1.5),
          y = f(x) + t * deep,
          k = 0.25 + t * 1.5,
          l = r(10, 34) * k * (o.len ?? 1),
          sl = (f(x + 8) - f(x - 8)) / 16;
        stroke(
          [
            [x, y],
            [x + l, y + sl * l * (1 - t * 0.6)],
          ],
          pick(pal),
          r(1.2, 4.2) * k * (o.fat ?? 1),
          (o.a ?? 0.3) * r(0.5, 1),
        );
      }
      if (o.rim) {
        g.lineWidth = 3;
        g.strokeStyle = css(o.rim, 0.7);
        g.beginPath();
        P.slice(1, -1).forEach(([x, y], i) => (i ? g.lineTo(x, y + 1) : g.moveTo(x, y + 1)));
        g.stroke();
      }
      g.restore();
    },
    // ---- trees
    pine = (x, y, h, c, lit, snow) => {
      stroke(
        [
          [x, y],
          [x, y - h * 0.3],
        ],
        '#3a2a20',
        h * 0.05,
      );
      const n = 7;
      for (let i = 0; i < n; i++) {
        const t = i / n,
          yy = y - h * 0.12 - h * 0.86 * t,
          s = h * 0.23 * (1 - t) + h * 0.025,
          d = h * 0.24;
        poly(
          [
            [x, yy - d],
            [x + s, yy + r(-2, 2)],
            [x + s * 0.4, yy - d * 0.1],
            [x, yy + d * 0.08],
            [x - s * 0.5, yy - d * 0.1],
            [x - s, yy + r(-2, 2)],
          ],
          css(mix(c, lit, 0.12 * t)),
        );
        poly(
          [
            [x, yy - d],
            [x + sun * s, yy],
            [x + sun * s * 0.35, yy - d * 0.2],
          ],
          css(snow || lit, snow ? 0.85 : 0.55),
        );
      }
    },
    leafy = (x, y, h, c, lit, o = {}) => {
      const cr = h * (o.wide ?? 0.36);
      stroke(
        [
          [x, y],
          [x + r(-2, 2), y - h * 0.5],
        ],
        o.trunk || '#3d2b1c',
        h * 0.055,
      );
      const n = o.n ?? 54;
      for (let i = 0; i < n; i++) {
        const a = rnd() * 7,
          d = Math.sqrt(rnd()),
          px = x + Math.cos(a) * d * cr,
          py = y - h * 0.66 + Math.sin(a) * d * h * (o.tall ?? 0.32),
          t = clamp(0.5 + ((px - x) * sun) / cr / 2.4 - (py - y + h * 0.66) / h);
        oval(px, py, h * r(0.04, 0.09), h * r(0.035, 0.07), mix(c, lit, clamp(t * 1.1 + r(-0.18, 0.12))), 0.92, r(-0.5, 0.5));
      }
    },
    // a cypress or a poplar: one flame of leaves
    poplar = (x, y, h, c, lit) => {
      oval(x + h * 0.08, y, h * 0.16, h * 0.02, '#1c1410', 0.35);
      stroke(
        [
          [x, y],
          [x, y - h * 0.14],
        ],
        '#3a2819',
        h * 0.035,
      );
      const w2 = h * 0.12;
      for (let i = 0; i < 90; i++) {
        const t = Math.pow(rnd(), 0.85),
          u = r(-1, 1),
          k = Math.sin(PI * Math.pow(t, 0.62)) * w2;
        oval(
          x + u * k,
          y - h * (0.07 + 0.9 * t),
          h * r(0.012, 0.024),
          h * r(0.03, 0.06),
          mix(c, lit, clamp(0.35 + u * sun * 0.45 + r(-0.15, 0.15))),
          0.95,
          u * 0.25,
        );
      }
    },
    palm = (x, y, h, c, lit) => {
      const lean = r(-0.12, 0.12) * h,
        P = [];
      for (let i = 0; i <= 8; i++) P.push([x + lean * Math.pow(i / 8, 2), y - (h * i) / 8]);
      stroke(P, '#4a3427', h * 0.045);
      const [tx, ty] = P[8];
      for (let i = 0; i < 11; i++) {
        const a = -PI * 1.08 + (i / 10) * PI * 1.16,
          l = h * r(0.34, 0.44),
          Q = [];
        for (let k = 0; k <= 6; k++) {
          const t = k / 6;
          Q.push([tx + Math.cos(a) * l * t, ty + Math.sin(a) * l * t * 0.7 + t * t * l * 0.55]);
        }
        const col = Math.cos(a) * sun > 0.1 ? lit : c;
        stroke(Q, col, h * 0.022);
        for (let k = 1; k <= 6; k++)
          for (const s of [-1, 1]) stroke([Q[k], [Q[k][0] + s * h * 0.03 + Math.cos(a) * h * 0.03, Q[k][1] + h * 0.065]], col, h * 0.012, 0.9);
      }
    },
    grass = (y0, y1, n, pal, high, lean = 0.25) => {
      const L = Array.from({ length: n }, () => [r(-20, W + 20), y0 + (y1 - y0) * Math.pow(rnd(), 0.8)]).sort((a, b) => a[1] - b[1]);
      for (const [x, y] of L) {
        const k = 0.35 + (0.9 * (y - y0)) / (y1 - y0),
          h = high * k * r(0.6, 1.25),
          b = (lean + fbm(x / 170, 5, 2) * 0.35) * h;
        g.strokeStyle = css(pick(pal), r(0.6, 1));
        g.lineWidth = r(1.2, 2.9) * k;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + b * 0.2, y - h * 0.65, x + b, y - h);
        g.stroke();
      }
    },
    // ---- stone and timber
    shade = (x0, x1, c, k = 1) => {
      const q = g.createLinearGradient(sun < 0 ? x0 : x1, 0, sun < 0 ? x1 : x0, 0);
      q.addColorStop(0, css(lift(c, 0.2 * k)));
      q.addColorStop(0.28, css(lift(c, 0.12 * k)));
      q.addColorStop(0.62, css(lift(c, -0.2 * k)));
      q.addColorStop(1, css(lift(c, -0.5 * k)));
      return q;
    },
    stones = (x0, x1, y0, y1, c) => {
      const n = Math.min(260, ((x1 - x0) * (y1 - y0)) / 55);
      for (let i = 0; i < n; i++) {
        const x = r(x0 + 1, x1 - 5),
          y = y0 + Math.round(r(0, y1 - y0 - 3) / 5) * 5;
        g.fillStyle = css(rnd() < 0.5 ? lift(c, 0.3) : lift(c, -0.45), 0.24);
        g.fillRect(x, y, Math.min(r(3, 8), x1 - x), 2.2);
      }
    },
    teeth = (x0, x1, y, size, fill) => {
      g.fillStyle = fill;
      const n = Math.max(2, Math.round((x1 - x0) / size / 2)),
        s = (x1 - x0) / (n * 2 - 1);
      for (let i = 0; i < n; i++) g.fillRect(x0 + i * 2 * s, y - size * 1.05, s, size * 1.1);
    },
    windowed = (x, y, s, lit) => {
      if (lit) glow(() => blob(x, y - s, s * 5, s * 5, lit, 0.55));
      g.fillStyle = lit ? css(lift(lit, 0.35)) : 'rgba(28,18,22,.82)';
      g.beginPath();
      g.moveTo(x - s * 0.5, y);
      g.lineTo(x - s * 0.5, y - s * 1.3);
      g.quadraticCurveTo(x, y - s * 2.2, x + s * 0.5, y - s * 1.3);
      g.lineTo(x + s * 0.5, y);
      g.fill();
    },
    flag = (x, y, s, c1, c2, dir = 1) => {
      stroke(
        [
          [x, y],
          [x, y - s * 1.5],
        ],
        '#3a2a22',
        Math.max(1.2, s * 0.06),
      );
      const Y = y - s * 1.46,
        wave = (t) => Math.sin(t * 4.4 + x) * s * 0.09;
      const T = [],
        B = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        T.push([x + dir * s * 1.25 * t, Y + wave(t) + t * s * 0.1]);
        B.push([x + dir * s * 1.25 * t, Y + s * 0.62 + wave(t) - t * s * 0.02]);
      }
      B[8][0] += dir * s * 0.1;
      T[8][0] += dir * s * 0.1;
      const cut = [x + dir * s * 0.95, (T[8][1] + B[8][1]) / 2];
      poly([...T, cut, ...B.reverse()], css(c1));
      g.save();
      g.clip();
      stroke(
        T.map(([a, b]) => [a, b + s * 0.31]),
        c2,
        s * 0.15,
      );
      g.fillStyle = 'rgba(0,0,0,.22)';
      g.fillRect(x + (dir > 0 ? s * 0.42 : -s * 0.75), Y - s, s * 0.3, s * 3);
      g.restore();
    },
    ROOF = {
      cone: (x, y, w2, h, c) => {
        poly(
          [
            [x - w2, y],
            [x, y - h],
            [x + w2, y],
          ],
          shade(x - w2, x + w2, c, 1.1),
        );
        for (let i = 0; i < 7; i++) {
          const t = r(0.1, 0.9);
          stroke(
            [
              [x + (r(-1, 1) * w2 * t) / 1.1, y - h * (1 - t)],
              [x + (r(-1, 1) * w2 * t) / 1.1, y - h * (1 - t) + 3],
            ],
            lift(c, r(-0.4, 0.3)),
            1.4,
            0.5,
          );
        }
        oval(x, y, w2, Math.max(1.5, w2 * 0.13), lift(c, -0.55), 0.8);
      },
      dome: (x, y, w2, h, c) => {
        const D = (k) => {
          g.beginPath();
          g.moveTo(x - w2 * k, y);
          g.bezierCurveTo(x - w2 * 1.25 * k, y - h * 0.6, x - w2 * 0.35 * k, y - h * 0.82, x, y - h);
          g.bezierCurveTo(x + w2 * 0.35 * k, y - h * 0.82, x + w2 * 1.25 * k, y - h * 0.6, x + w2 * k, y);
          g.closePath();
        };
        D(1);
        g.fillStyle = shade(x - w2, x + w2, c, 1.15);
        g.fill();
        g.save();
        g.clip();
        for (const k of [-0.6, -0.2, 0.25, 0.65]) {
          g.strokeStyle = css(lift(c, k * sun > 0 ? 0.35 : -0.35), 0.4);
          g.lineWidth = 1.5;
          D(k);
          g.stroke();
        }
        blob(x + sun * w2 * 0.45, y - h * 0.5, w2 * 0.35, h * 0.3, '#fff6da', 0.55);
        g.restore();
        stroke(
          [
            [x, y - h],
            [x, y - h * 1.28],
          ],
          '#e8c25a',
          Math.max(1.4, w2 * 0.07),
        );
        oval(x, y - h * 1.2, w2 * 0.1, w2 * 0.1, '#ffe08a');
      },
    },
    // a round tower standing on y. o: c roof roofc rh (height of the roof) win flag teeth
    tower = (x, y, wide, h, o) => {
      const a = x - wide / 2,
        b = x + wide / 2,
        t = y - h,
        k = wide * 0.09,
        s = shade(a, b, o.c);
      poly(
        [
          [a - k * 0.6, y],
          [a, t],
          [b, t],
          [b + k * 0.6, y],
        ],
        s,
      );
      stones(a, b, t, y, rgb(o.c));
      if (o.teeth !== 0) {
        const e = wide * 0.17;
        g.fillStyle = shade(a - k, b + k, o.c, 1.05);
        g.fillRect(a - k, t - e, wide + 2 * k, e * 1.2);
        g.fillStyle = 'rgba(20,12,14,.35)';
        g.fillRect(a - k, t + e * 0.2, wide + 2 * k, 2);
        if (!o.roof || o.teeth) teeth(a - k, b + k, t - e, wide * 0.14, shade(a - k, b + k, o.c, 1.05));
      }
      const top = t - (o.teeth !== 0 ? wide * 0.17 : 0);
      if (o.roof) ROOF[o.roof](x, top + 1, wide * (o.eave ?? 0.68), o.rh ?? wide * 1.2, o.roofc);
      for (let i = 0; i < (o.win ?? 2); i++) windowed(x + sun * wide * (0.12 - 0.3 * (i % 2)), t + h * (0.24 + 0.27 * i), wide * 0.11, o.lit);
      if (o.flag) flag(x, o.roof ? top - (o.rh ?? wide * 1.2) : top, o.flag, ...o.cloth, o.dir ?? 1);
    },
    // a square house of stone or a keep: front, and a side in the shade
    keep = (x, y, wide, h, deep, o) => {
      const f = sun < 0 ? 1 : -1,
        a = x - wide / 2,
        b = x + wide / 2,
        t = y - h,
        e = sun < 0 ? b : a,
        up = deep * 0.16;
      poly(
        [
          [e, y],
          [e, t],
          [e + f * deep, t - up],
          [e + f * deep, y - up],
        ],
        line(t, y, [
          [0, lift(o.c, -0.42)],
          [1, lift(o.c, -0.55)],
        ]),
      );
      g.fillStyle = line(t, y, [
        [0, lift(o.c, 0.13)],
        [1, lift(o.c, -0.16)],
      ]);
      g.fillRect(a, t, wide, h);
      stones(a, b, t, y, rgb(o.c));
      if (o.teeth !== 0) {
        const s = o.size ?? Math.min(12, wide * 0.09);
        g.fillStyle = css(lift(o.c, 0.2));
        g.fillRect(a - 2, t - s * 0.5, wide + 4, s * 0.7);
        teeth(a - 2, b + 2, t - s * 0.4, s, css(lift(o.c, 0.16)));
        for (let i = 0, n = Math.max(2, Math.round(deep / s / 2)); i < n; i++) {
          const u = (i + 0.2) / n,
            u2 = u + 0.5 / n;
          poly(
            [
              [e + f * deep * u, t - up * u + 1],
              [e + f * deep * u, t - up * u - s],
              [e + f * deep * u2, t - up * u2 - s],
              [e + f * deep * u2, t - up * u2 + 1],
            ],
            css(lift(o.c, -0.4)),
          );
        }
      }
      const n = o.win ?? 3;
      for (let j = 0; j < (o.rows ?? 1); j++)
        for (let i = 0; i < n; i++) windowed(a + (wide * (i + 0.5)) / n, t + h * (0.32 + j * 0.27), o.ws ?? Math.min(8, wide * 0.05), o.lit);
    },
    wall = (x0, x1, y0, y1, h, c, o = {}) => {
      poly(
        [
          [x0, y0],
          [x1, y1],
          [x1, y1 - h],
          [x0, y0 - h],
        ],
        line(Math.min(y0, y1) - h, Math.max(y0, y1), [
          [0, lift(c, o.dark ? -0.25 : 0.1)],
          [1, lift(c, o.dark ? -0.45 : -0.2)],
        ]),
      );
      const n = Math.max(3, Math.round((x1 - x0) / 13)),
        m = Math.min(220, ((x1 - x0) * h) / 60);
      for (let i = 0; i < m; i++) {
        const u = rnd() * 0.97;
        g.fillStyle = css(lift(c, rnd() < 0.5 ? 0.25 : -0.5), 0.22);
        g.fillRect(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - 4 - rnd() * (h - 6), r(3, 8), 2.2);
      }
      for (let i = 0; i < n; i++) {
        const u = i / n,
          X = x0 + (x1 - x0) * u,
          Y = y0 + (y1 - y0) * u - h;
        g.fillStyle = css(lift(c, o.dark ? -0.2 : 0.14));
        g.fillRect(X, Y - 7, ((x1 - x0) / n) * 0.55, 8);
      }
    },
    gate = (x, y, s, lit) => {
      g.fillStyle = lit ? css(mix(lit, '#2a1010', 0.45)) : '#1f1413';
      g.beginPath();
      g.moveTo(x - s * 0.5, y);
      g.lineTo(x - s * 0.5, y - s * 0.8);
      g.quadraticCurveTo(x, y - s * 1.6, x + s * 0.5, y - s * 0.8);
      g.lineTo(x + s * 0.5, y);
      g.fill();
      if (lit) glow(() => blob(x, y - s * 0.4, s * 2, s * 1.6, lit, 0.5));
    },
    // a small house, gable to the light. o: c (walls) roof (colour) lit steep
    house = (x, y, s, o) => {
      const f = -sun,
        hh = s * 0.52,
        up = s * (o.steep ?? 0.55),
        long = s * (o.long ?? 1.05),
        gw = s * 0.62,
        e = x + f * gw;
      poly(
        [
          [e, y],
          [e, y - hh],
          [e + f * long, y - hh - s * 0.05],
          [e + f * long, y - s * 0.05],
        ],
        css(lift(o.c, -0.34)),
      );
      poly(
        [
          [x, y],
          [x, y - hh],
          [x + (f * gw) / 2, y - hh - up],
          [e, y - hh],
          [e, y],
        ],
        css(lift(o.c, 0.1)),
      );
      if (o.beams)
        for (const q of [0.05, 0.5, 0.95])
          stroke(
            [
              [x + f * gw * q, y],
              [x + f * gw * q, y - hh - (q === 0.5 ? up * 0.8 : 0)],
            ],
            '#3a2618',
            s * 0.045,
          );
      const v = s * 0.09;
      poly(
        [
          [x + (f * gw) / 2 - f * v, y - hh - up - v * 0.4],
          [x + (f * gw) / 2 + f * long, y - hh - up - s * 0.05],
          [e + f * long + f * v, y - hh - s * 0.05 + v],
          [e + f * v, y - hh + v],
        ],
        line(y - hh - up, y - hh, [
          [0, lift(o.roof, 0.08)],
          [1, lift(o.roof, -0.32)],
        ]),
      );
      stroke(
        [
          [x - f * v, y - hh + v],
          [x + (f * gw) / 2, y - hh - up - v * 0.3],
          [e + f * v * 0.6, y - hh + v],
        ],
        lift(o.roof, 0.28),
        s * 0.07,
      );
      windowed(x + (f * gw) / 2, y - hh * 0.35, s * 0.085, o.lit);
      if (o.lit) windowed(e + f * long * 0.45, y - hh * 0.3, s * 0.075, o.lit);
    },
    smoke = (x, y, high, wide, c, a, lean = 0.4) => {
      for (let i = 0; i < 26; i++) {
        const t = i / 26;
        blob(x + lean * high * t * t + r(-1, 1) * wide * t, y - high * t, wide * (0.25 + t), wide * (0.2 + 0.7 * t), c, a * (1 - t) * r(0.5, 1), 0.1);
      }
    },
    birds = (x, y, n, s, c, spread = 120) => {
      for (let i = 0; i < n; i++) {
        const X = x + bell() * spread,
          Y = y + bell() * spread * 0.4,
          k = s * r(0.6, 1.2);
        g.strokeStyle = css(c, 0.9);
        g.lineWidth = Math.max(1, k * 0.13);
        g.beginPath();
        g.moveTo(X - k, Y - k * r(0.1, 0.5));
        g.quadraticCurveTo(X - k * 0.4, Y - k * 0.45, X, Y);
        g.quadraticCurveTo(X + k * 0.4, Y - k * 0.45, X + k, Y - k * r(0.1, 0.5));
        g.stroke();
      }
    },
    // what stands above the line y comes back in the water under it
    mirror = (y, high, a, tint) => {
      const c = make(W / 2, Math.ceil(high / 2)),
        x = c.getContext('2d');
      x.setTransform(1, 0, 0, -1, 0, high / 2);
      x.drawImage(g.canvas, 0, (y - high) * S, W * S, high * S, 0, 0, W / 2, high / 2);
      g.save();
      g.globalAlpha = a;
      for (let i = 0; i < high; i += 4) g.drawImage(c, 0, i / 2, W / 2, 2, Math.sin(i * 0.5 + i * i * 0.004) * (1 + i * 0.022), y + i, W, 4.4);
      g.restore();
      g.fillStyle = line(y, y + high, [
        [0, tint, 0.12],
        [1, tint, 0.72],
      ]);
      g.fillRect(0, y, W, high + 1);
    },
    ripples = (y0, y1, n, c, a, len = 46) => {
      for (let i = 0; i < n; i++) {
        const t = Math.pow(rnd(), 1.4),
          y = y0 + t * (y1 - y0),
          x = r(-20, W),
          l = r(0.3, 1) * len * (0.3 + 1.5 * t);
        stroke(
          [
            [x, y],
            [x + l / 2, y + r(-1, 1) * (0.4 + t * 1.5)],
            [x + l, y],
          ],
          c,
          0.8 + 2 * t,
          a * r(0.3, 1),
        );
      }
    },
    horse = (x, y, s, c, o = {}) => {
      g.save();
      g.translate(x, y);
      g.scale(s * (o.dir ?? 1), s);
      const d = lift(c, -0.35),
        leg = (p, k, col) => {
          stroke(p.slice(0, 2), col, k);
          stroke(p.slice(1), col, k * 0.62);
        },
        j = () => r(-0.03, 0.03);
      leg(
        [
          [0.24, 0.06],
          [0.44 + j(), 0.24 + j()],
          [0.62 + j(), 0.2 + j()],
        ],
        0.075,
        d,
      );
      leg(
        [
          [-0.24, 0.06],
          [-0.4 + j(), 0.2 + j()],
          [-0.62 + j(), 0.26 + j()],
        ],
        0.09,
        d,
      );
      g.strokeStyle = css(lift(c, -0.6));
      g.lineWidth = 0.07;
      g.beginPath();
      g.moveTo(-0.36, -0.08);
      g.quadraticCurveTo(-0.56, -0.2, -0.76, 0.02 + j());
      g.stroke();
      oval(0, 0, 0.32, 0.135, c);
      oval(0.23, -0.02, 0.145, 0.15, c);
      oval(-0.24, -0.02, 0.155, 0.155, c);
      poly(
        [
          [0.16, -0.13],
          [0.3, -0.27],
          [0.45, -0.4],
          [0.54, -0.33],
          [0.42, -0.12],
          [0.35, 0.05],
        ],
        css(c),
      );
      poly(
        [
          [0.43, -0.42],
          [0.5, -0.43],
          [0.62, -0.33],
          [0.71, -0.23],
          [0.67, -0.18],
          [0.52, -0.27],
        ],
        css(c),
      );
      poly(
        [
          [0.44, -0.4],
          [0.45, -0.5],
          [0.5, -0.42],
        ],
        css(d),
      );
      g.strokeStyle = css(lift(c, -0.62));
      g.lineWidth = 0.055;
      for (let i = 0; i < 5; i++) {
        const t = i / 5;
        g.beginPath();
        g.moveTo(0.45 - 0.27 * t, -0.42 + 0.26 * t);
        g.lineTo(0.33 - 0.27 * t, -0.42 + 0.27 * t + j());
        g.stroke();
      }
      leg(
        [
          [0.27, 0.08],
          [0.38 + j(), 0.3 + j()],
          [0.54 + j(), 0.38 + j()],
        ],
        0.08,
        c,
      );
      leg(
        [
          [-0.27, 0.07],
          [-0.32 + j(), 0.28 + j()],
          [-0.52 + j(), 0.4 + j()],
        ],
        0.1,
        c,
      );
      g.globalAlpha = 0.28;
      oval(-0.02, -0.105, 0.28, 0.022, o.lit ?? lift(c, 0.4));
      g.globalAlpha = 1;
      if (o.rider) {
        poly(
          [
            [-0.07, -0.08],
            [-0.05, -0.42],
            [0.09, -0.44],
            [0.13, -0.08],
          ],
          css(o.rider),
        );
        stroke(
          [
            [0.02, -0.1],
            [0.1, 0.02],
            [0.04, 0.16],
          ],
          lift(o.rider, -0.4),
          0.08,
        );
        stroke(
          [
            [0.04, -0.36],
            [0.22, -0.26],
          ],
          lift(o.rider, 0.1),
          0.06,
        );
        oval(0.04, -0.52, 0.065, 0.075, '#d9a27c');
        oval(0.03, -0.565, 0.075, 0.05, '#4a2a1c');
        stroke(
          [
            [0.2, 0.08],
            [0.24, -1.02],
          ],
          '#4a2f1c',
          0.025,
        );
      }
      g.restore();
      if (o.rider && o.cloth) flag(x + (o.dir ?? 1) * 0.235 * s, y - 0.6 * s, s * 0.3, ...o.cloth, -(o.dir ?? 1));
    },
    ship = (x, y, s, o) => {
      const d = o.dir ?? 1,
        X = (u) => x + d * u * s;
      if (o.long) {
        poly(
          [
            [X(-0.62), y - s * 0.42],
            [X(-0.5), y - s * 0.12],
            [X(0.5), y - s * 0.12],
            [X(0.66), y - s * 0.5],
            [X(0.52), y + s * 0.02],
            [X(-0.48), y + s * 0.02],
          ],
          css(o.hull),
        );
        for (let i = 0; i < 7; i++) oval(X(-0.4 + i * 0.13), y - s * 0.12, s * 0.055, s * 0.055, i % 2 ? o.cloth[0] : o.cloth[1]);
      } else {
        g.beginPath();
        g.moveTo(X(-0.6), y - s * 0.34);
        g.lineTo(X(-0.36), y - s * 0.32);
        g.lineTo(X(-0.32), y - s * 0.17);
        g.quadraticCurveTo(X(0.15), y - s * 0.12, X(0.66), y - s * 0.3);
        g.quadraticCurveTo(X(0.5), y + s * 0.03, X(0.3), y + s * 0.05);
        g.lineTo(X(-0.42), y + s * 0.05);
        g.quadraticCurveTo(X(-0.58), y - s * 0.05, X(-0.6), y - s * 0.34);
        g.fillStyle = line(y - s * 0.34, y + s * 0.05, [
          [0, lift(o.hull, 0.15)],
          [1, lift(o.hull, -0.5)],
        ]);
        g.fill();
        stroke(
          [
            [X(-0.55), y - s * 0.15],
            [X(0.1), y - s * 0.07],
            [X(0.52), y - s * 0.17],
          ],
          o.cloth[0],
          s * 0.04,
        );
      }
      const mast = (u, h, wide) => {
        stroke(
          [
            [X(u), y - s * 0.1],
            [X(u), y - s * h],
          ],
          '#4b3423',
          s * 0.03,
        );
        if (o.furled)
          stroke(
            [
              [X(u - wide * 0.55), y - s * h * 0.84],
              [X(u + wide * 0.55), y - s * h * 0.84],
            ],
            lift(o.sail, -0.1),
            s * 0.055,
          );
        else {
          g.beginPath();
          g.moveTo(X(u - wide * 0.5), y - s * h * 0.92);
          g.lineTo(X(u + wide * 0.5), y - s * h * 0.92);
          g.quadraticCurveTo(X(u + wide * 0.86), y - s * h * 0.6, X(u + wide * 0.56), y - s * h * 0.32);
          g.quadraticCurveTo(X(u), y - s * h * 0.24, X(u - wide * 0.5), y - s * h * 0.32);
          g.quadraticCurveTo(X(u - wide * 0.16), y - s * h * 0.6, X(u - wide * 0.5), y - s * h * 0.92);
          g.fillStyle = shade(X(u - wide * 0.6), X(u + wide * 0.8), o.sail, 0.6);
          g.fill();
          if (o.stripe) {
            g.save();
            g.clip();
            for (let i = -3; i < 5; i++) {
              g.fillStyle = css(o.stripe, 0.75);
              g.fillRect(X(u) + i * s * 0.17, y - s * h, s * 0.08, s * h);
            }
            g.restore();
          }
        }
        flag(X(u), y - s * h + s * 0.02, s * 0.13, ...o.cloth, d);
      };
      if (o.long) mast(0, 1.05, 0.6);
      else {
        mast(0.12, 1.25, 0.6);
        mast(-0.32, 0.95, 0.4);
        stroke(
          [
            [X(0.6), y - s * 0.28],
            [X(0.88), y - s * 0.46],
          ],
          '#4b3423',
          s * 0.03,
        );
      }
    },
    folk = (x, y, s, c) => {
      oval(x + s * 0.3, y, s * 0.4, s * 0.09, '#1a1210', 0.35);
      poly(
        [
          [x - s * 0.2, y],
          [x - s * 0.15, y - s * 0.68],
          [x + s * 0.15, y - s * 0.68],
          [x + s * 0.2, y],
        ],
        css(c),
      );
      oval(x, y - s * 0.82, s * 0.12, s * 0.14, '#d3a07a');
    },
    // ---- last strokes: a soft shine round what is light, the weave of the canvas, darker corners
    finish = (o = {}) => {
      const a = make(200, 113),
        x = a.getContext('2d'),
        b = make(50, 29),
        y = b.getContext('2d');
      x.imageSmoothingQuality = y.imageSmoothingQuality = g.imageSmoothingQuality = 'high';
      x.drawImage(g.canvas, 0, 0, 200, 113);
      y.drawImage(a, 0, 0, 50, 29);
      g.save();
      g.globalCompositeOperation = 'soft-light';
      g.globalAlpha = o.soft ?? 0.42;
      g.drawImage(a, 0, 0, W, H);
      g.globalCompositeOperation = 'screen';
      g.globalAlpha = o.shine ?? 0.16;
      g.drawImage(b, 0, 0, W, H);
      g.restore();
      const n = make(256, 256),
        z = n.getContext('2d'),
        d = z.createImageData(256, 256);
      for (let i = 0; i < 65536; i++) {
        const u = i % 256,
          v = i >> 8,
          k = 128 + (rnd() - 0.5) * 92 + ((u ^ v) & 1 ? 9 : -9) + ((u >> 1) % 2 ? 6 : -6);
        d.data.set([k, k, k, 255], i * 4);
      }
      z.putImageData(d, 0, 0);
      g.save();
      g.globalCompositeOperation = 'overlay';
      g.globalAlpha = 0.17;
      g.fillStyle = g.createPattern(n, 'repeat');
      g.fillRect(0, 0, W, H);
      g.restore();
      const q = g.createRadialGradient(W * 0.42, H * 0.5, H * 0.45, W * 0.45, H * 0.5, W * 0.72);
      q.addColorStop(0, 'rgba(14,6,4,0)');
      q.addColorStop(1, 'rgba(14,6,4,.55)');
      g.fillStyle = q;
      g.fillRect(0, 0, W, H);
    };

  // ---------------------------------------------------------------- the eight lands
  const LAND = {
    // the Old Fields: late light on wheat, a white castle over its village
    crown() {
      const C = ['#D9B23C', '#7B1E3A'];
      sky([
        [0, '#4a7cb0'],
        [0.38, '#a6bfc6'],
        [0.68, '#f7d9a0'],
        [1, '#ffc678'],
      ]);
      sunny(250, 400, 34, '#ffca70');
      cloud(1120, 400, 330, 240, '#fff3d6', '#b59fa6');
      cloud(420, 330, 210, 110, '#fff0cc', '#c7aea6', 0.85);
      cloud(760, 372, 150, 60, '#fff0cc', '#cbb2a4', 0.8);
      streaks(300, 470, '#fff0c8', 12, 0.4);
      const far = (y, a, s) => (x) => y + fbm(x / 340, s) * a;
      ground(far(478, 40, 2), '#93aebb', '#b8c4ae', ['#a9bcb8', '#8aa5b0'], 200, { deep: 90, a: 0.3 });
      ground(far(510, 34, 9), '#8fa98a', '#c3c07c', ['#a5b57c', '#7f9c74', '#cfc682'], 500, { deep: 120 });
      haze(520, 50, '#ffe7b0', 0.6);
      const hill = (x) => 610 - 118 * Math.exp(-Math.pow((x - 560) / 330, 2)) + fbm(x / 260, 4) * 16;
      ground(hill, '#a9b25a', '#7f8f3c', ['#c5c266', '#8da048', '#6f8636', '#d8cf7c'], 1500, { deep: 220 });
      // the castle
      const c = '#e6d3ad',
        rf = '#7d3550',
        T = (x, y, w2, h, o = {}) => tower(x, y, w2, h, { c, roof: 'cone', roofc: rf, rh: w2 * 1.75, cloth: C, ...o });
      blob(610, 512, 300, 40, '#4c4a22', 0.5);
      T(520, 472, 34, 120);
      T(640, 470, 34, 128, { flag: 22 });
      keep(585, 482, 92, 118, 40, { c, rows: 2, win: 4 });
      T(588, 392, 40, 66, { flag: 34, rh: 84 });
      T(700, 488, 40, 98);
      T(455, 492, 42, 92);
      wall(440, 580, 506, 516, 46, c);
      wall(580, 742, 516, 502, 46, c, { dark: 1 });
      T(440, 508, 46, 82, { flag: 20 });
      T(744, 506, 46, 78, { flag: 20 });
      T(556, 520, 36, 80, { rh: 54 });
      T(612, 520, 36, 80, { rh: 54 });
      wall(566, 602, 520, 520, 56, c);
      gate(584, 521, 24);
      for (let i = 0; i < 46; i++) {
        const x = r(415, 775);
        if (Math.abs(x - 584) > 30) leafy(x, hill(x) + r(3, 12), r(13, 26), '#55702c', '#b5bd57', { n: 16, wide: 0.5 });
      }
      for (let i = 0; i < 16; i++) {
        // fields far off, each ploughed its own way
        const x = r(-40, 1560),
          y = r(560, 612);
        if (x > 180 && x < 930) continue;
        const a = r(60, 150),
          q = [
            [x, y],
            [x + a, y - r(4, 12)],
            [x + a * 1.25, y + 12],
            [x + a * 0.2, y + 20],
          ];
        poly(q, css(pick(['#d9b84e', '#9fae4c', '#c39a48', '#e6cf78']), 0.75));
        for (let k = 1; k < 6; k++)
          stroke(
            [
              [x + (a * k) / 6, y - k],
              [x + a * 0.2 + (a * 1.05 * k) / 6, y + 19 - k],
            ],
            '#7a6a2a',
            1.2,
            0.4,
          );
      }
      // the road, the village, orchards
      for (const [wd, col, a] of [
        [15, '#9b8350', 0.7],
        [11, '#dcc88c', 1],
      ])
        for (let i = 0; i < 40; i++) {
          const t = i / 40,
            f = (u) => [584 + Math.sin(u * 5.2) * 90 * u + u * 90, 521 + u * 260],
            [x0, y0] = f(t),
            [x1, y1] = f(t + 1 / 40);
          stroke(
            [
              [x0, y0],
              [x1, y1],
            ],
            col,
            wd * (0.55 + t * 3.2),
            a,
          );
        }
      const V = [];
      for (let i = 0; i < 26; i++) V.push([r(250, 960), r(560, 652)]);
      V.sort((a, b) => a[1] - b[1]);
      for (const [x, y] of V) {
        const s = 14 + (y - 545) * 0.24;
        if (Math.abs(x - 640) < 46 + (y - 540) * 0.6) continue;
        oval(x + 14, y, s * 1.5, s * 0.18, '#3d3f1c', 0.4);
        house(x, y, s, { c: '#eadbb8', roof: pick(['#a5573a', '#8f4a36', '#b9803f']), beams: s > 26 });
        if (rnd() < 0.5) leafy(x - s * 1.1, y + 4, s * 1.7, '#4f6a2a', '#b9c25a');
      }
      house(842, 600, 40, { c: '#efe2c2', roof: rf, long: 1.5 });
      tower(838, 601, 20, 62, { c: '#efe2c2', roof: 'cone', roofc: rf, rh: 44, teeth: 0, win: 1 });
      // striped fields and the wheat in front
      const near = (x) => 676 + fbm(x / 300, 12) * 22 + (x > 700 ? (x - 700) * -0.05 : 0);
      ground(near, '#d5b04c', '#a4742a', ['#efcf72', '#c89a3e', '#f7e096', '#a87c2e'], 1700, { deep: 230, fat: 1.2 });
      for (let i = 0; i < 9; i++) leafy(r(20, 1600), 682 + r(0, 16), r(48, 86), '#43602a', '#c1bf58');
      for (let i = 0; i < 5; i++) folk(r(380, 900), r(716, 760), r(20, 28), pick(['#8a3a2c', '#476a8a', '#d9c9a0', '#5f6e3a']));
      grass(730, 930, 2600, ['#e9c463', '#c7943a', '#f8e09a', '#9a6c28', '#d9ab4a'], 78, 0.22);
      for (let i = 0; i < 70; i++) oval(r(0, W), r(740, 890), r(3, 6), r(2.5, 5), '#c93a26', 0.9);
      birds(900, 300, 9, 11, '#4a4652');
      finish();
    },

    // the Long Grass: a camp of round tents in the evening, and the herd coming home
    horse() {
      const C = ['#C98F2B', '#6B2B1A'];
      sky([
        [0, '#3f4f7e'],
        [0.32, '#a76f7a'],
        [0.62, '#ee9a55'],
        [0.86, '#ffcd74'],
        [1, '#ffe2a0'],
      ]);
      sunny(330, 512, 44, '#ffb257', 1.1);
      cloud(1180, 380, 420, 250, '#ffd19a', '#7d566b');
      cloud(620, 292, 260, 88, '#ffc78e', '#8d5d6d', 0.8);
      streaks(250, 500, '#ffd79a', 26, 0.55, 380);
      streaks(210, 380, '#7a4d68', 14, 0.35, 300);
      ground((x) => 528 + fbm(x / 420, 3) * 26, '#a7737a', '#d09a5e', ['#b98068', '#96677a'], 300, { deep: 80 });
      haze(545, 50, '#ffd48a', 0.75);
      const plain = (x) => 566 + fbm(x / 500, 6) * 20 - 46 * Math.exp(-Math.pow((x - 720) / 260, 2));
      ground(plain, '#d9a24a', '#8a5a26', ['#f0c266', '#b97f36', '#ffd98a', '#8e5c2a', '#caa04c'], 2600, { fat: 0.9, len: 1.2, rim: '#ffe0a0' });
      // tents and the hall
      const tent = (x, y, s, band) => {
        oval(x + s * 0.5, y, s * 1.5, s * 0.16, '#4a2a18', 0.5);
        g.fillStyle = shade(x - s, x + s, '#ead9b8', 1);
        g.fillRect(x - s, y - s * 0.62, s * 2, s * 0.62);
        g.fillStyle = shade(x - s, x + s, band, 1);
        g.fillRect(x - s, y - s * 0.66, s * 2, s * 0.13);
        g.fillRect(x - s, y - s * 0.24, s * 2, s * 0.07);
        g.beginPath();
        g.moveTo(x - s * 1.08, y - s * 0.6);
        g.quadraticCurveTo(x - s * 0.62, y - s * 1.08, x, y - s * 1.24);
        g.quadraticCurveTo(x + s * 0.62, y - s * 1.08, x + s * 1.08, y - s * 0.6);
        g.closePath();
        g.fillStyle = shade(x - s, x + s, '#f1e4c8', 1.1);
        g.fill();
        for (const k of [-0.7, -0.35, 0, 0.35, 0.7])
          stroke(
            [
              [x + k * s * 0.12, y - s * 1.22],
              [x + k * s * 1.05, y - s * 0.61],
            ],
            band,
            s * 0.03,
            0.6,
          );
        oval(x, y - s * 1.24, s * 0.17, s * 0.06, '#5a3420');
        gate(x + s * 0.12, y, s * 0.36, '#ffb45a');
      };
      const L = [];
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * 2 * PI;
        L.push([720 + Math.cos(a) * r(170, 330), 578 + Math.sin(a) * r(18, 46)]);
      }
      L.sort((a, b) => a[1] - b[1]);
      const tents = (f) => L.filter(f).forEach(([x, y]) => tent(x, y, 15 + (y - 530) * 0.2, pick(['#8a3322', '#c98f2b', '#6b2b1a'])));
      tents((p) => p[1] < 582);
      // the hall of the riders: a great tent roof on posts
      const X = 720,
        Y = 582;
      oval(X + 40, Y, 190, 16, '#4a2a18', 0.5);
      tower(X - 112, Y, 30, 92, { c: '#a6754a', roof: 'cone', roofc: '#a5742e', rh: 46, flag: 26, cloth: C });
      tower(X + 112, Y, 30, 92, { c: '#a6754a', roof: 'cone', roofc: '#a5742e', rh: 46, flag: 26, cloth: C });
      g.fillStyle = shade(X - 100, X + 100, '#b98a58', 1);
      g.fillRect(X - 98, Y - 54, 196, 54);
      for (let i = 0; i <= 10; i++)
        stroke(
          [
            [X - 96 + i * 19.2, Y],
            [X - 96 + i * 19.2, Y - 54],
          ],
          '#5b3820',
          4,
        );
      g.beginPath();
      g.moveTo(X - 126, Y - 46);
      g.quadraticCurveTo(X - 60, Y - 84, X - 30, Y - 150);
      g.lineTo(X + 30, Y - 150);
      g.quadraticCurveTo(X + 60, Y - 84, X + 126, Y - 46);
      g.closePath();
      g.fillStyle = shade(X - 126, X + 126, '#d9a348', 1.05);
      g.fill();
      for (let i = -5; i <= 5; i++)
        stroke(
          [
            [X + i * 5.6, Y - 148],
            [X + i * 11, Y - 92],
            [X + i * 24, Y - 47],
          ],
          '#7a4a1e',
          2,
          0.5,
        );
      ROOF.cone(X, Y - 148, 40, 62, '#a5742e');
      flag(X, Y - 208, 44, ...C);
      gate(X, Y, 40, '#ffb45a');
      tents((p) => p[1] >= 582);
      for (const x of [420, 446, 1010, 1040, 1066]) poplar(x, 590 + r(-4, 4), r(90, 130), '#5a5230', '#e2b04e');
      smoke(600, 560, 150, 20, '#ffdcb0', 0.35, 0.9);
      smoke(860, 566, 130, 18, '#ffdcb0', 0.3, 0.9);
      // dust and the herd
      for (let i = 0; i < 30; i++) blob(r(120, 940), r(690, 742), r(50, 130), r(14, 34), '#ffd998', 0.24);
      const Hh = [];
      for (let i = 0; i < 17; i++) Hh.push([170 + i * 47 + r(-20, 20), r(650, 728)]);
      Hh.sort((a, b) => a[1] - b[1]);
      Hh.forEach(([x, y], i) => {
        const s = 46 + (y - 645) * 0.44;
        oval(x, y + s * 0.42, s * 0.6, s * 0.06, '#5a3216', 0.5);
        horse(x, y, s, pick(['#7a4324', '#4b2c1c', '#a8672f', '#c9a06a', '#2f211c', '#8a4d28']), {
          lit: '#ffd28c',
          ...(i % 5 === 3 ? { rider: '#8a3322', cloth: C } : {}),
        });
      });
      for (let i = 0; i < 18; i++) blob(r(60, 760), r(716, 768), r(40, 110), r(10, 24), '#ffe2ae', 0.3);
      grass(752, 935, 2900, ['#e0a848', '#a96e2c', '#ffd98c', '#7a4a20', '#c98a3a'], 104, 0.5);
      birds(980, 260, 6, 13, '#3c2c3c');
      finish();
    },

    // the High Steps: a stair of fortresses against the snow
    stone() {
      const C = ['#6E7F96', '#E4DFD2'];
      sun = -1;
      sky([
        [0, '#2f5688'],
        [0.5, '#7fa9ca'],
        [0.85, '#d6e2e2'],
        [1, '#f4ead4'],
      ]);
      sunny(160, 250, 26, '#ffe6b0', 0.7);
      streaks(150, 330, '#ffffff', 16, 0.5, 330);
      const m = { lit: '#8fa3bd', dark: '#566d90', foot: '#c9d8de', snow: 0.6 };
      for (const [x, y, a, b] of [
        [90, 270, 560, 380],
        [1040, 200, 620, 450],
        [1330, 240, 520, 420],
        [1560, 190, 560, 460],
        [360, 250, 520, 420],
      ])
        mountain(x, y, a, b, m);
      haze(600, 120, '#dfe8e6', 0.85);
      mountain(680, 60, 900, 640, { lit: '#8791a0', dark: '#3f4d66', foot: '#b9c8cd', snow: 0.42, air: 0.75, lean: 0.1 });
      mountain(1240, 300, 700, 440, { lit: '#7b879a', dark: '#3d4a62', foot: '#b3c3c8', snow: 0.3, air: 0.7 });
      haze(640, 90, '#dbe6e6', 0.7);
      // the spur that carries the city
      const rock = '#6d7687',
        step = (x0, x1, y, h) => {
          const P = crag([x0, y], [x0 - 26, y + h], 0.12, 4),
            Q = crag([x1, y], [x1 + 30, y + h], 0.12, 4);
          poly([...P, ...Q.reverse()], shade(x0 - 20, x1 + 30, rock, 0.9));
          for (let i = 0; i < (x1 - x0) / 5; i++) {
            const x = r(x0, x1),
              yy = y + r(0, h * 0.75);
            poly(
              [
                [x, yy],
                [x + r(4, 12), yy + r(4, 10)],
                [x + r(-3, 5), yy + r(16, 40)],
              ],
              css(rnd() < 0.5 ? '#98a1ae' : '#3b4456', 0.45),
            );
          }
          stroke(
            [
              [x0, y],
              [x1, y],
            ],
            '#eef2f0',
            4,
            0.85,
          );
        };
      const c = '#9aa0a8',
        K = (x, y, w2, h, d, o = {}) => keep(x, y, w2, h, d, { c, lit: '#ffcf7a', ...o }),
        block = (x, y, w2, h, o = {}) => {
          K(x, y, w2, h, w2 * 0.42, { win: 2, ...o });
          if (o.roof) {
            const e = x + w2 / 2,
              d = w2 * 0.42;
            poly(
              [
                [x - w2 / 2 - 4, y - h],
                [x - w2 * 0.2, y - h - w2 * 0.72],
                [x + w2 * 0.2, y - h - w2 * 0.72],
                [e + 3, y - h],
              ],
              css('#5c7090'),
            );
            poly(
              [
                [e + 3, y - h],
                [x + w2 * 0.2, y - h - w2 * 0.72],
                [x + w2 * 0.42, y - h - w2 * 0.76],
                [e + d + 3, y - h - d * 0.16],
              ],
              css('#36435c'),
            );
            stroke(
              [
                [x - w2 * 0.46, y - h - 3],
                [x - w2 * 0.2, y - h - w2 * 0.7],
                [x + w2 * 0.2, y - h - w2 * 0.7],
              ],
              '#eef4f6',
              4,
              0.9,
            );
          }
        };
      g.save(); // the whole city a little smaller, so that its flags stand free under the faces of the page
      g.translate(680 * 0.18, 610 * 0.18);
      g.scale(0.82, 0.82);
      step(560, 730, 372, 160);
      block(640, 374, 84, 142, { rows: 2, win: 3, roof: 1 });
      flag(640, 172, 40, ...C);
      block(566, 380, 40, 84, { roof: 1 });
      block(728, 380, 42, 92);
      flag(734, 288, 22, ...C);
      step(470, 850, 456, 180);
      block(500, 458, 54, 96, { roof: 1 });
      wall(520, 830, 460, 460, 52, c);
      block(620, 462, 52, 74);
      block(720, 462, 52, 74, { roof: 1 });
      block(842, 462, 56, 112);
      flag(842, 350, 26, ...C);
      step(380, 960, 548, 200);
      block(402, 552, 64, 104);
      flag(402, 448, 26, ...C);
      wall(430, 950, 552, 552, 58, c);
      for (const x of [500, 590, 790, 880]) block(x, 556, 46, 82, { win: 1, roof: x === 590 || x === 790 });
      block(964, 552, 68, 122, { rows: 2 });
      gate(692, 552, 34, '#ffc873');
      // the great stair
      for (let i = 0; i < 30; i++) {
        const t = i / 30;
        g.fillStyle = css(lift('#b9bcc0', -0.35 * (i % 2)));
        g.fillRect(676 - t * 26, 552 + i * 5.4, 34 + t * 52, 5.6);
      }
      // falls of water
      for (const [x, y, h] of [
        [905, 556, 150],
        [398, 562, 150],
      ])
        for (let i = 0; i < 34; i++) {
          const u = r(-7, 7),
            t = r(0, 0.6);
          stroke(
            [
              [x + u, y + h * t],
              [x + u * 1.25, y + h * (t + r(0.2, 0.4))],
            ],
            i % 3 ? '#e6f1f6' : '#a9c6d8',
            r(1.5, 4),
            0.5,
          );
          if (i < 6) blob(x, y + h, 34, 16, '#f4fafb', 0.5);
        }
      g.restore();
      for (let i = 0; i < 24; i++) blob(r(250, 1100), r(690, 740), r(80, 190), r(16, 40), '#eef4f3', 0.42);
      const slope = (x) => 716 + fbm(x / 240, 5) * 44 - (x < 420 ? (420 - x) * 0.18 : 0) - (x > 1000 ? (x - 1000) * 0.12 : 0);
      ground(slope, '#7d8f8a', '#2c3b3c', ['#93a59c', '#546a62', '#748a80', '#334643'], 1300, { rim: '#f0f4ee' });
      const P = [];
      for (let i = 0; i < 74; i++) {
        const x = r(-10, 1610);
        P.push([x, slope(x) + Math.pow(rnd(), 1.3) * 170]);
      }
      P.sort((a, b) => a[1] - b[1]);
      for (const [x, y] of P) {
        const k = clamp((y - 660) / 210);
        if (Math.abs(x - 680) < 120 && y < 800) continue;
        pine(x, y, 44 + k * 120, mix('#54706c', '#16292a', k), mix('#93aaa0', '#4e6c5c', k), y < 760 ? '#eaf1f0' : '');
      }
      birds(420, 330, 5, 15, '#2c3a52', 90);
      finish({ shine: 0.1 });
    },

    // the Thousand Quays: a white town, green water, sails
    sea() {
      const C = ['#2F86A6', '#F2E6C8'];
      sky(
        [
          [0, '#2a7fb8'],
          [0.5, '#7fc3d8'],
          [0.9, '#dff0e4'],
          [1, '#fdf3d8'],
        ],
        560,
      );
      sunny(300, 190, 30, '#fff0c0', 0.75);
      cloud(1230, 440, 400, 210, '#ffffff', '#9dbccb');
      cloud(170, 452, 240, 90, '#ffffff', '#a9c6d0', 0.9);
      cloud(840, 350, 180, 60, '#ffffff', '#b4d0d8', 0.8);
      ground((x) => 522 + fbm(x / 300, 3) * 34 + (x < 900 ? 30 : 0), '#7fa9b4', '#a5c4c0', ['#92b8bb', '#6f9caa'], 200, { deep: 70 });
      g.fillStyle = line(540, H, [
        [0, '#8ecfcf'],
        [0.25, '#3fa3ac'],
        [1, '#0d4f66'],
      ]);
      g.fillRect(0, 540, W, H);
      ripples(545, 640, 300, '#d8f4ee', 0.5, 30);
      // the headland, houses climbing it
      const head = (x) => 640 - 238 * Math.exp(-Math.pow((x - 500) / 250, 2)) - 30 * Math.exp(-Math.pow((x - 820) / 90, 2)) + fbm(x / 90, 7) * 9;
      const P = [[60, 622]];
      for (let x = 60; x <= 1010; x += 8) P.push([x, Math.min(620, head(x))]);
      P.push([1010, 622]);
      poly(
        P,
        line(400, 620, [
          [0, '#93a05c'],
          [0.6, '#b3a56e'],
          [1, '#c9b384'],
        ]),
      );
      g.save();
      g.clip();
      for (let i = 0; i < 700; i++) {
        const x = r(60, 1010),
          y = r(400, 620);
        stroke(
          [
            [x, y],
            [x + r(6, 18), y + r(-3, 3)],
          ],
          pick(['#6f8a45', '#c9c07c', '#5b7a3f', '#d9c894']),
          r(1.5, 4),
          0.45,
        );
      }
      g.restore();
      const cube = (x, y, s, o = {}) => {
        keep(x, y, s, s * r(0.8, 1.35), s * 0.5, {
          c: pick(['#f6efe0', '#efe3cd', '#f3e0c4', '#e9e6de']),
          teeth: 0,
          win: s > 24 ? 3 : 2,
          ws: s * 0.09,
          ...o,
        });
      };
      const Q = [];
      for (let i = 0; i < 88; i++) {
        const x = r(190, 850);
        Q.push([x, head(x) + 14 + Math.pow(rnd(), 0.8) * (606 - head(x))]);
      }
      Q.sort((a, b) => a[1] - b[1]);
      // the palace of the traders on top
      const c = '#f4ead6',
        T = (x, y, w2, h, o = {}) => tower(x, y, w2, h, { c, roof: 'dome', roofc: '#4aa08e', rh: w2 * 0.95, eave: 0.56, cloth: C, ...o });
      T(432, 424, 34, 82);
      T(574, 428, 34, 86);
      keep(504, 430, 132, 74, 16, { c, rows: 1, win: 6 });
      T(504, 360, 66, 24, { rh: 62, win: 0, teeth: 0 });
      T(462, 432, 26, 118, { flag: 30 });
      T(546, 432, 26, 118, { flag: 30 });
      for (const [x, y] of Q) {
        const s = 17 + (y - 420) * 0.11;
        if (rnd() < 0.24) leafy(x, y, s * 1.8, '#3f6a3c', '#a9bf5c', { n: 16 });
        else if (rnd() < 0.3) house(x, y, s, { c: '#f4ead8', roof: pick(['#c8683f', '#b9573a', '#4a9a8c']) });
        else {
          cube(x, y, s);
          if (rnd() < 0.18) ROOF.dome(x, y - s * 0.95, s * 0.42, s * 0.42, '#4aa08e');
        }
      }
      // quay and light tower
      wall(150, 930, 636, 636, 26, '#cbb894');
      g.fillStyle = css('#e5d6b2');
      g.fillRect(150, 606, 780, 5);
      for (let i = 0; i < 26; i++) folk(r(170, 920), 611 + r(0, 3), r(11, 15), pick(['#2f86a6', '#b8503a', '#e6d7b0', '#6a5a8a', '#d9a53c']));
      poly(
        [
          [930, 640],
          [952, 598],
          [1040, 596],
          [1066, 640],
        ],
        line(596, 640, [
          [0, '#bca982'],
          [1, '#6d6656'],
        ]),
      );
      tower(998, 602, 40, 176, { c: '#fbf4e4', win: 3 });
      tower(998, 420, 24, 26, { c: '#f4e2b8', roof: 'dome', roofc: '#4aa08e', rh: 22, teeth: 0, win: 0, flag: 24, cloth: C });
      glow(() => blob(998, 408, 70, 60, '#fff0b0', 0.8));
      mirror(637, 170, 0.55, '#1b7488');
      ripples(640, 880, 900, '#c6f0ea', 0.42, 60);
      ripples(660, 890, 420, '#0c4a60', 0.35, 80);
      const F = { hull: '#7a4a2c', sail: '#f6ead0', cloth: C };
      ship(268, 668, 62, { ...F, furled: 1 });
      ship(400, 672, 70, { ...F, furled: 1, dir: -1 });
      ship(1180, 604, 54, { ...F });
      ship(1330, 582, 34, { ...F });
      ship(80, 590, 32, { ...F, dir: -1 });
      for (const [x, y, s] of [
        [690, 742, 170],
        [200, 768, 130],
      ]) {
        oval(x, y + 6, s * 0.75, s * 0.06, '#083a4c', 0.45);
        ship(x, y, s, { ...F, stripe: x === 200 ? '#2f86a6' : '' });
        for (let i = 0; i < 34; i++)
          stroke(
            [
              [x + r(-0.8, 0.8) * s, y + r(4, 16)],
              [x + r(-0.7, 0.9) * s + 20, y + r(4, 16)],
            ],
            '#f2fffb',
            r(1, 3),
            0.5,
          );
      }
      birds(620, 270, 11, 14, '#ffffff', 260);
      birds(860, 640, 5, 17, '#ffffff', 120);
      finish({ shine: 0.1 });
    },

    // the Wet Woods: lanterns over still water
    fen() {
      const C = ['#3F6F4A', '#CBBF8F'];
      sky(
        [
          [0, '#4d6f66'],
          [0.4, '#93b08e'],
          [0.75, '#dfe0a8'],
          [1, '#f4ecbc'],
        ],
        600,
      );
      sunny(520, 330, 40, '#f6efb0', 0.95);
      const wood = (y, h, c, n, air) => {
        for (let i = 0; i < n; i++) {
          const x = r(-30, W + 30),
            k = h * r(0.7, 1.25);
          stroke(
            [
              [x, y + 10],
              [x + r(-8, 8), y - k],
            ],
            c,
            r(4, 13) * (h / 260),
            air,
          );
          for (let j = 0; j < 9; j++) blob(x + bell() * k * 0.24, y - k * r(0.55, 1.12), k * r(0.1, 0.2), k * r(0.06, 0.12), c, air * 0.8, 0.3);
        }
      };
      wood(560, 330, '#a9bf9a', 34, 0.55);
      haze(520, 130, '#f0ecc0', 0.6);
      wood(585, 380, '#7d9c7c', 26, 0.7);
      haze(570, 90, '#eef0c8', 0.62);
      // the town on posts
      const y0 = 622,
        plank = '#6d5238',
        moss = '#5f7d44',
        hut = (x, y, s, o = {}) => {
          const w2 = s,
            h = s * (o.h ?? 0.75),
            up = s * (o.up ?? 0.8);
          for (let i = 0; i <= 4; i++)
            stroke(
              [
                [x - w2 * 0.46 + (i * w2 * 0.92) / 4, y],
                [x - w2 * 0.5 + (i * w2) / 4, y + (o.post ?? 40)],
              ],
              '#33271c',
              s * 0.055,
            );
          g.fillStyle = shade(x - w2 / 2, x + w2 / 2, plank, 1);
          g.fillRect(x - w2 / 2, y - h, w2, h);
          for (let i = 0; i < 9; i++)
            stroke(
              [
                [x - w2 / 2 + (i * w2) / 8, y],
                [x - w2 / 2 + (i * w2) / 8, y - h],
              ],
              '#2f2116',
              1.3,
              0.5,
            );
          // a roof that hangs far over
          g.beginPath();
          g.moveTo(x - w2 * 0.86, y - h * 0.72);
          g.quadraticCurveTo(x - w2 * 0.28, y - h - up * 0.32, x, y - h - up);
          g.quadraticCurveTo(x + w2 * 0.28, y - h - up * 0.32, x + w2 * 0.86, y - h * 0.72);
          g.quadraticCurveTo(x, y - h * 0.98, x - w2 * 0.86, y - h * 0.72);
          g.fillStyle = shade(x - w2 * 0.8, x + w2 * 0.8, moss, 1.1);
          g.fill();
          g.save();
          g.clip();
          for (let i = 0; i < s * 1.2; i++) {
            const a = r(-0.8, 0.8) * w2,
              b = y - h - up * r(0, 1) * (1 - Math.abs(a / w2));
            stroke(
              [
                [x + a, b],
                [x + a * 1.08, b + s * 0.09],
              ],
              pick(['#9db368', '#3f5a30', '#7f9a50', '#c0c67e']),
              2,
              0.5,
            );
          }
          g.restore();
          windowed(x - w2 * 0.22, y - h * 0.18, s * 0.1, '#ffbe58');
          windowed(x + w2 * 0.2, y - h * 0.18, s * 0.1, '#ffbe58');
        };
      for (const [x, y, s] of [
        [300, 588, 44],
        [386, 582, 50],
        [902, 584, 48],
        [986, 590, 42],
        [824, 578, 44],
        [470, 576, 46],
      ])
        hut(x, y, s, { post: 34 });
      // the round towers of living wood
      for (const [x, h, w2] of [
        [560, 150, 44],
        [748, 164, 46],
      ]) {
        tower(x, y0, w2, h, { c: '#77603f', roof: 'cone', roofc: moss, rh: 92, eave: 0.95, teeth: 0, win: 3, lit: '#ffbe58', flag: 26, cloth: C });
      }
      hut(654, 604, 150, { h: 0.62, up: 0.95, post: 24 });
      hut(654, 470, 74, { h: 0.6, up: 1.15, post: 34 });
      flag(654, 342, 34, ...C);
      hut(520, 612, 62, { post: 22 });
      hut(800, 612, 64, { post: 22 });
      // bridges and lanterns
      for (const [a, b, y] of [
        [250, 470, 598],
        [840, 1050, 600],
        [470, 840, 616],
      ]) {
        stroke(
          [
            [a, y],
            [(a + b) / 2, y + 7],
            [b, y],
          ],
          '#4a3826',
          6,
        );
        for (let x = a; x <= b; x += 22) {
          stroke(
            [
              [x, y - 14],
              [x, y + 28],
            ],
            '#3a2b1d',
            2.6,
          );
        }
        for (let x = a + 11; x <= b; x += 44) {
          glow(() => blob(x, y - 16, 30, 30, '#ffb347', 0.8));
          oval(x, y - 16, 3.6, 4.6, '#fff0b8');
        }
      }
      for (let i = 0; i < 16; i++) blob(r(120, 1200), r(610, 640), r(90, 210), r(9, 22), '#f2f0cc', 0.4);
      g.fillStyle = '#39533f';
      g.fillRect(0, 640, W, H);
      mirror(640, 262, 0.8, '#33503f');
      ripples(645, 860, 420, '#e8ecc0', 0.3, 80);
      glow(() => blob(560, 700, 150, 60, '#f6efb0', 0.35));
      // rays through the crowns
      glow(() => {
        for (let i = 0; i < 8; i++) {
          const x = 330 + i * 74 + r(-20, 20),
            wd = r(14, 46),
            to = x + (x - 420) * 1.1 + 60;
          poly(
            [
              [x, -10],
              [x + wd * 0.4, -10],
              [to + wd * 2, 700],
              [to, 700],
            ],
            line(0, 700, [
              [0, '#fff6c0', 0.17],
              [0.6, '#fff6c0', 0.09],
              [1, '#fff6c0', 0],
            ]),
          );
        }
      });
      // great trunks to both sides
      const trunk = (x, w2, c, lit) => {
        const L = crag([x - w2 * 0.5, -20], [x - w2 * 0.75, 920], 0.025, 5),
          Rr = crag([x + w2 * 0.5, -20], [x + w2 * 0.8, 920], 0.025, 5);
        const q = g.createLinearGradient(x - w2, 0, x + w2, 0);
        q.addColorStop(0, css(x < 500 ? c : lit));
        q.addColorStop(0.5, css(c));
        q.addColorStop(1, css(x < 500 ? lit : c));
        poly([...L, ...Rr.reverse()], q);
        for (let i = 0; i < 60; i++) {
          const yy = r(0, 830),
            xx = x + r(-0.45, 0.45) * w2;
          stroke(
            [
              [xx, yy],
              [xx + r(-4, 4), yy + r(20, 70)],
            ],
            rnd() < 0.5 ? '#17201a' : '#6f8350',
            r(1.5, 5),
            0.4,
          );
        }
      };
      trunk(60, 100, '#22302a', '#6f8458');
      trunk(1490, 130, '#22302a', '#6f8458');
      trunk(1260, 60, '#2c3d33', '#7e9464');
      for (let i = 0; i < 260; i++) {
        const s = rnd() < 0.42 ? -1 : 1,
          x = s < 0 ? Math.abs(bell()) * 330 : W - Math.abs(bell()) * 470,
          y = Math.abs(bell()) * 250;
        oval(x, y, r(14, 40), r(7, 17), pick(['#24382b', '#36513a', '#5d7a44', '#1b2b23']), 0.85, r(-0.6, 0.6));
      }
      for (let i = 0; i < 26; i++) {
        const x = rnd() < 0.4 ? r(0, 260) : r(1130, 1600),
          y = r(140, 260);
        stroke(
          [
            [x, y - 60],
            [x + r(-5, 5), y + r(20, 110)],
          ],
          '#5d7a44',
          r(1.5, 3),
          0.7,
        );
      }
      // the heron, and reeds
      const hx = 212,
        hy = 734;
      stroke(
        [
          [hx - 4, hy - 40],
          [hx - 7, hy + 40],
        ],
        '#2b2a26',
        3.4,
      );
      stroke(
        [
          [hx + 7, hy - 40],
          [hx + 9, hy + 40],
        ],
        '#2b2a26',
        3.4,
      );
      g.beginPath();
      g.moveTo(hx - 62, hy - 28);
      g.quadraticCurveTo(hx - 24, hy - 92, hx + 24, hy - 86);
      g.quadraticCurveTo(hx + 44, hy - 70, hx + 24, hy - 46);
      g.quadraticCurveTo(hx - 8, hy - 22, hx - 62, hy - 28);
      g.fillStyle = line(hy - 92, hy - 22, [
        [0, '#8fa0a0'],
        [1, '#33454f'],
      ]);
      g.fill();
      g.strokeStyle = '#a9b6b2';
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(hx + 22, hy - 76);
      g.bezierCurveTo(hx + 58, hy - 98, hx + 4, hy - 128, hx + 34, hy - 154);
      g.stroke();
      oval(hx + 38, hy - 157, 12, 7.5, '#d3dbd4', 1, 0.1);
      stroke(
        [
          [hx + 46, hy - 157],
          [hx + 88, hy - 149],
        ],
        '#d99a3a',
        4,
      );
      stroke(
        [
          [hx + 38, hy - 162],
          [hx + 6, hy - 172],
        ],
        '#26323a',
        3.2,
      );
      oval(hx + 41, hy - 158, 1.8, 1.8, '#1b1a18');
      grass(752, 940, 1300, ['#4a6238', '#2c4029', '#8a9a55', '#1f2f22', '#6b7f42'], 128, 0.12);
      for (let i = 0; i < 44; i++) {
        const x = r(0, W),
          y = r(690, 800);
        stroke(
          [
            [x, y + 90],
            [x + 5, y],
          ],
          '#5a6b3a',
          2.4,
        );
        stroke(
          [
            [x + 4, y + 14],
            [x + 5, y - 12],
          ],
          '#5a3a20',
          7,
        );
      }
      finish({ shine: 0.2 });
    },

    // the Smoke Hills: forges under a mountain that never sleeps
    ember() {
      const C = ['#B23A1E', '#2A2326'];
      sun = 1;
      sky([
        [0, '#241827'],
        [0.4, '#6a2b33'],
        [0.72, '#c9522f'],
        [1, '#ffab58'],
      ]);
      for (let i = 0; i < 60; i++) {
        const t = i / 60;
        blob(980 - t * t * 760 + r(-50, 50), 190 - t * 150 + r(-24, 24), 50 + t * 210, 44 + t * 90, mix('#7a4a48', '#241820', r(0, 1)), 0.62, 0.3);
        if (i < 26) glow(() => blob(980 - t * t * 760, 214 - t * 140, 60 + t * 120, 26 + t * 30, '#ff6a2a', 0.3 * (1 - t)));
      }
      streaks(380, 540, '#ffb765', 20, 0.4, 330);
      for (const [x, y, a, b] of [
        [170, 420, 620, 240],
        [1480, 360, 640, 300],
      ])
        mountain(x, y, a, b, { lit: '#8c4a48', dark: '#4a2a3a', foot: '#d9774a', air: 0.7 });
      // the fire mountain
      const m = [980, 216];
      mountain(m[0], m[1] - 34, 1150, 460, { lit: '#8a4438', dark: '#33202c', foot: '#b0523a', air: 0.62, lean: -0.05 });
      blob(m[0], m[1] - 28, 70, 30, '#1d1218', 0.9, 0.5);
      glow(() => {
        blob(m[0], m[1] - 20, 190, 120, '#ff7a30', 0.95);
        blob(m[0], m[1] - 14, 60, 26, '#ffe0a0', 1);
      });
      const lava = (x, y, l, wide, side) => {
        const P = [[x, y]];
        for (let i = 0; i < 16; i++) P.push([P[i][0] + side * r(2, 13) + r(-9, 9), P[i][1] + l / 16]);
        P.slice(1).forEach((q, i) => {
          const k = 1 - i / 17;
          glow(() => stroke([P[i], q], '#ff4a1a', wide * 6 * k, 0.2));
          stroke([P[i], q], '#f0561c', wide * 1.3 * k + 0.6, 0.4 + 0.5 * k);
          stroke([P[i], q], '#ffd27a', wide * 0.5 * k, k);
        });
      };
      lava(974, 200, 250, 5, -0.5);
      lava(990, 200, 190, 4.4, 0.9);
      lava(966, 204, 110, 3.4, -1.2);
      lava(984, 204, 130, 2.6, 0.2);
      for (let i = 0; i < 90; i++) {
        const a = r(-2.6, -0.5),
          d = r(20, 190);
        stroke(
          [
            [m[0] + Math.cos(a) * d, m[1] + Math.sin(a) * d],
            [m[0] + Math.cos(a) * (d + 7), m[1] + Math.sin(a) * (d + 7)],
          ],
          '#ffc064',
          r(1, 2.6),
          r(0.4, 1),
        );
      }
      haze(600, 90, '#ff9a55', 0.4);
      const hill = (x) => 640 - 90 * Math.exp(-Math.pow((x - 540) / 340, 2)) + fbm(x / 200, 5) * 26;
      ground(hill, '#8a4634', '#2c1a1e', ['#b8623c', '#5c2f2c', '#d98a4c', '#3d2226'], 1500);
      // the terraces of the forge city
      const c = '#a2573f',
        O = { c, lit: '#ffb347' };
      const T = (x, y, w2, h, o = {}) => tower(x, y, w2, h, { ...O, cloth: C, ...o });
      T(470, 430, 44, 116, { flag: 28, dir: -1 });
      T(640, 430, 44, 136, { flag: 28, dir: -1 });
      keep(556, 434, 132, 96, 50, { ...O, rows: 2, win: 5 });
      T(556, 340, 74, 40, { win: 0, roof: 'cone', roofc: '#5a2a24', rh: 58, flag: 40, dir: -1 });
      wall(388, 726, 494, 494, 58, c);
      for (const x of [388, 474, 640, 728]) T(x, 498, 42, 84, { win: 1 });
      wall(300, 822, 564, 564, 62, c);
      for (const x of [300, 398, 500, 612, 716, 824])
        T(x, 570, 48, 92, { win: 1, roof: x === 398 || x === 716 ? 'cone' : '', roofc: '#5a2a24', rh: 40 });
      gate(556, 566, 44, '#ff9a3c');
      // forges: great chimneys
      for (const [x, y, h] of [
        [350, 520, 150],
        [770, 520, 168],
        [806, 530, 120],
        [684, 452, 110],
        [428, 452, 104],
      ]) {
        poly(
          [
            [x - 13, y],
            [x - 8, y - h],
            [x + 8, y - h],
            [x + 13, y],
          ],
          shade(x - 13, x + 13, '#7a3e32'),
        );
        g.fillStyle = '#3a1f1c';
        g.fillRect(x - 10, y - h - 5, 20, 7);
        glow(() => blob(x, y - h - 8, 42, 40, '#ff8a3a', 0.9));
        smoke(x, y - h - 10, 190, 26, '#3a262a', 0.5, -0.7);
        for (let i = 0; i < 12; i++) oval(x + r(-34, 14), y - h - r(6, 90), r(0.8, 2), r(0.8, 2), '#ffce78');
      }
      const V = [];
      for (let i = 0; i < 34; i++) V.push([r(180, 1000), r(596, 694)]);
      V.sort((a, b) => a[1] - b[1]);
      for (const [x, y] of V) {
        const s = 18 + (y - 590) * 0.2;
        if (Math.abs(x - 556) < 30 + (y - 570) * 0.4) continue;
        if (rnd() < 0.3) poplar(x, y, s * 2.8, '#1f1d1a', '#8a5a32');
        else keep(x, y, s, s * r(0.6, 0.9), s * 0.6, { c: '#9a5a42', teeth: 0, win: 2, ws: s * 0.1, lit: rnd() < 0.75 ? '#ffb347' : '' });
      }
      for (let i = 0; i < 26; i++) {
        const t = i / 26;
        stroke(
          [
            [556 + Math.sin(t * 4) * 60 * t, 568 + t * 220],
            [556 + Math.sin((t + 0.04) * 4) * 60 * (t + 0.04), 568 + (t + 0.04) * 220],
          ],
          '#d98a58',
          14 + t * 46,
          0.8,
        );
      }
      ground((x) => 752 + fbm(x / 180, 8) * 40, '#3a2224', '#140c10', ['#6a3a30', '#24151a', '#8a4a34'], 900, { rim: '#ff9a55' });
      for (let i = 0; i < 12; i++) poplar(r(0, 1600), r(770, 830), r(120, 190), '#120e10', '#6a4228');
      for (let i = 0; i < 7; i++) folk(r(500, 640), r(720, 770), r(26, 34), pick(['#5a2a24', '#8a3a22', '#33242a']));
      for (let i = 0; i < 120; i++) oval(r(0, W), r(140, 800), r(0.8, 2.6), r(0.8, 2.6), '#ffbf6a', r(0.3, 0.9));
      finish({ shine: 0.24 });
    },

    // the Dry Terraces: the hour when the lenses are uncovered
    star() {
      const C = ['#5A4B9A', '#E7C96A'];
      sun = 1;
      sky([
        [0, '#171a4a'],
        [0.4, '#4a3d86'],
        [0.7, '#a8628c'],
        [0.92, '#f2a07c'],
        [1, '#ffd09a'],
      ]);
      for (let i = 0; i < 520; i++) {
        const y = Math.pow(rnd(), 1.5) * 430;
        oval(r(0, W), y, r(0.6, 1.9), r(0.6, 1.9), pick(['#ffffff', '#ffe9c0', '#c9d6ff']), clamp(1.1 - y / 420) * r(0.4, 1));
      }
      g.save();
      g.translate(700, 170);
      g.rotate(-0.3);
      for (let i = 0; i < 260; i++) blob(bell() * 900, bell() * 60, r(16, 60), r(8, 26), pick(['#b9a6e8', '#8f8ae0', '#f0c0d8']), 0.07);
      for (let i = 0; i < 420; i++) oval(bell() * 900, bell() * 56, r(0.4, 1.3), r(0.4, 1.3), '#ffffff', r(0.3, 0.9));
      g.restore();
      glow(() => {
        blob(1180, 520, 760, 260, '#ff9c6a', 0.5);
        blob(330, 268, 90, 90, '#cfd6ff', 0.6);
      });
      g.fillStyle = '#fdf6e0';
      g.beginPath();
      g.arc(330, 268, 27, 0.35, PI * 1.55);
      g.quadraticCurveTo(312, 268, 330 + 27 * Math.cos(0.35), 268 + 27 * Math.sin(0.35));
      g.fill();
      streaks(420, 540, '#ffb48a', 18, 0.4, 360);
      ground((x) => 520 + fbm(x / 260, 4) * 60, '#6a4a86', '#c07a80', ['#80588c', '#5a4080'], 260, { deep: 110 });
      haze(570, 60, '#ffb890', 0.5);
      // table mountains cut into steps
      const terr = (x, y, w2, n, c) => {
        for (let i = 0; i < n; i++) {
          const a = w2 * (0.45 + (0.55 * (i + 1)) / n),
            yy = y + i * 24;
          poly(
            [
              [x - a * 0.5, yy],
              [x + a * 0.5, yy],
              [x + a * 0.5 + 12, yy + 26],
              [x - a * 0.5 - 12, yy + 26],
            ],
            shade(x - a / 2, x + a / 2, c, 0.9),
          );
          stroke(
            [
              [x - a * 0.5, yy],
              [x + a * 0.5, yy],
            ],
            '#ffcf9c',
            3.4,
            0.8,
          );
          for (let k = 0; k < a / 13; k++) oval(x + r(-0.48, 0.48) * a, yy - 2, r(4, 9), r(3, 6), pick(['#5a6a4a', '#77804e', '#3f5248']), 0.85);
        }
      };
      terr(1190, 500, 420, 6, '#a8687a');
      terr(120, 520, 420, 6, '#8a5578');
      const base = (x) => 650 + fbm(x / 300, 9) * 18;
      ground(base, '#c98a70', '#5a3550', ['#e9b088', '#a0647a', '#f4c898', '#7a4a66'], 1100, { rim: '#ffd9a8' });
      terr(620, 520, 620, 6, '#c08a80');
      // the city of domes
      const c = '#efdcc6',
        T = (x, y, w2, h, o = {}) =>
          tower(x, y, w2, h, { c, lit: '#ffd070', roof: 'dome', roofc: '#5d9a90', rh: w2 * 1.05, eave: 0.6, cloth: C, ...o });
      T(408, 540, 40, 92);
      T(838, 540, 40, 88);
      wall(400, 846, 548, 548, 52, c);
      keep(500, 526, 90, 62, 40, { c, teeth: 0, win: 4, lit: '#ffd070' });
      ROOF.dome(500, 464, 40, 52, '#5d9a90');
      keep(744, 526, 96, 70, 40, { c, teeth: 0, win: 4, lit: '#ffd070' });
      ROOF.dome(744, 456, 42, 56, '#5d9a90');
      T(560, 522, 24, 142, { teeth: 0, flag: 0 });
      T(688, 522, 24, 142, { teeth: 0 });
      // the great observatory
      tower(624, 526, 92, 150, { c, lit: '#ffd070', win: 3 });
      ROOF.dome(624, 362, 58, 78, '#c9a24a');
      poly(
        [
          [616, 360],
          [650, 300],
          [662, 310],
          [640, 360],
        ],
        css('#1b1838'),
      );
      stroke(
        [
          [628, 344],
          [690, 262],
        ],
        '#5a3a24',
        17,
      );
      stroke(
        [
          [628, 344],
          [690, 262],
        ],
        '#e8bf5e',
        11,
      );
      stroke(
        [
          [682, 272],
          [694, 257],
        ],
        '#fff0b8',
        17,
      );
      flag(624, 262, 34, ...C, -1);
      for (const [x, y, s] of [
        [440, 580, 34],
        [520, 592, 40],
        [596, 586, 34],
        [690, 594, 40],
        [776, 584, 34],
        [842, 598, 38],
        [380, 604, 36],
        [470, 632, 46],
        [566, 640, 44],
        [676, 642, 48],
        [790, 636, 46],
        [890, 640, 42],
        [330, 648, 44],
      ]) {
        keep(x, y, s, s * r(0.6, 0.85), s * 0.6, {
          c: pick(['#ecd3ba', '#dfbfa6', '#f3e2cc']),
          teeth: 0,
          win: 2,
          ws: s * 0.09,
          lit: rnd() < 0.8 ? '#ffd070' : '',
        });
        if (rnd() < 0.4) ROOF.dome(x, y - s * 0.68, s * 0.34, s * 0.36, pick(['#5d9a90', '#7a68b8', '#c9a24a']));
      }
      // the ring that follows the stars
      g.save();
      g.translate(960, 640);
      for (const [a, b, t] of [
        [62, 62, 0],
        [62, 20, 0.5],
        [22, 62, 0.35],
      ]) {
        g.strokeStyle = '#6a4420';
        g.lineWidth = 8;
        g.beginPath();
        g.ellipse(0, -84, a, b, t, 0, 7);
        g.stroke();
        g.strokeStyle = '#f0c96a';
        g.lineWidth = 4.4;
        g.stroke();
      }
      g.restore();
      stroke(
        [
          [960, 642],
          [960, 574],
        ],
        '#8a6030',
        9,
      );
      oval(960, 556, 9, 9, '#fff0b8');
      glow(() => blob(960, 556, 60, 60, '#ffd070', 0.6));
      ground((x) => 712 + fbm(x / 330, 14) * 40, '#8a5468', '#2a1c3a', ['#8f5a6a', '#5a3858', '#a56c70', '#43294a'], 1200, {
        rim: '#ffc89a',
        len: 1.6,
      });
      const camel = (x, y, s) => {
        const k = '#4a2c3a';
        oval(x, y - s * 0.62, s * 0.42, s * 0.2, k);
        oval(x - s * 0.04, y - s * 0.84, s * 0.17, s * 0.17, k);
        for (const d of [-0.3, -0.2, 0.22, 0.32])
          stroke(
            [
              [x + d * s, y - s * 0.6],
              [x + d * s + r(-3, 3), y],
            ],
            k,
            s * 0.075,
          );
        stroke(
          [
            [x + s * 0.36, y - s * 0.62],
            [x + s * 0.56, y - s * 0.66],
            [x + s * 0.64, y - s * 1.06],
          ],
          k,
          s * 0.11,
        );
        oval(x + s * 0.72, y - s * 1.08, s * 0.14, s * 0.065, k);
        oval(x - s * 0.02, y - s * 0.92, s * 0.2, s * 0.08, pick(['#b8503a', '#e7c96a', '#5a4b9a']));
      };
      for (let i = 0; i < 6; i++) camel(330 + i * 84, 738 + Math.sin(i) * 7, 54);
      for (const [x, y, h] of [
        [60, 790, 250],
        [130, 800, 200],
        [1060, 730, 130],
        [1100, 742, 160],
        [270, 720, 110],
        [1420, 800, 260],
        [1330, 790, 190],
      ])
        palm(x, y, h, '#22303a', '#566048');
      finish({ shine: 0.2 });
    },

    // the White North: a hall, a fire, and the lights
    frost() {
      const C = ['#A9C9D6', '#33404F'];
      sun = 1;
      sky(
        [
          [0, '#071633'],
          [0.5, '#143a5e'],
          [0.85, '#3f7c94'],
          [1, '#8fc0c4'],
        ],
        590,
      );
      for (let i = 0; i < 420; i++) oval(r(0, W), Math.pow(rnd(), 1.3) * 420, r(0.6, 1.8), r(0.6, 1.8), '#ffffff', r(0.3, 1));
      // curtains of light
      glow(() => {
        for (const [y, c0, c1, s, a] of [
          [330, '#5dffb0', '#3ad0c8', 1, 0.2],
          [270, '#7dffc4', '#6a7cff', 6, 0.17],
          [390, '#48e8a8', '#4a90ff', 11, 0.12],
        ])
          for (let x = -20; x < W + 20; x += 4) {
            const b = y + fbm(x / 420, s, 3) * 150,
              h = 150 + 190 * n1(x / 46, s) * (0.5 + n1(x / 210, s + 3)),
              q = g.createLinearGradient(0, b - h, 0, b + 26),
              k = a * (0.4 + 1.5 * n1(x / 24, s + 5)) * (0.3 + 1.2 * n1(x / 260, s + 7));
            q.addColorStop(0, css(c1, 0));
            q.addColorStop(0.55, css(c1, k));
            q.addColorStop(0.88, css(c0, k * 2.4));
            q.addColorStop(1, css(c0, 0));
            g.fillStyle = q;
            g.fillRect(x, b - h, 4, h + 26);
          }
      });
      const m = { lit: '#5f86a0', dark: '#1d3a58', foot: '#6fa3b2', white: '#dff0f2', blue: '#5a86a8', snow: 0.95, air: 0.7 };
      for (const [x, y, a, b] of [
        [150, 330, 560, 270],
        [430, 370, 420, 230],
        [1050, 310, 520, 290],
        [1390, 260, 640, 340],
        [780, 400, 380, 200],
      ])
        mountain(x, y, a, b, m);
      haze(592, 40, '#a9dadc', 0.6);
      mirror(596, 180, 0.75, '#0f3550');
      ripples(600, 780, 340, '#a9e8dc', 0.35, 70);
      for (let i = 0; i < 34; i++) {
        const x = r(800, 1600),
          y = r(612, 760),
          s = 10 + (y - 600) * 0.28;
        poly(
          [
            [x - s * 1.4, y],
            [x - s * 0.6, y - s * 0.34],
            [x + s, y - s * 0.3],
            [x + s * 1.6, y + s * 0.05],
            [x + s * 0.4, y + s * 0.3],
          ],
          css('#d3eaf0', 0.92),
        );
        stroke(
          [
            [x - s * 1.2, y + s * 0.08],
            [x + s * 0.4, y + s * 0.34],
            [x + s * 1.5, y + s * 0.1],
          ],
          '#4b88a0',
          s * 0.16,
          0.8,
        );
      }
      // the shore of snow
      const shore = (x) => (x < 960 ? 604 - 66 * Math.exp(-Math.pow((x - 500) / 330, 2)) + fbm(x / 150, 6) * 12 : 604 + (x - 960) * 1.1);
      const snowy = ['#ffffff', '#9fc4d8', '#cfe4ec', '#7ba6c2'];
      ground(shore, '#dcebf0', '#6d9ab8', snowy, 1500, { deep: 330, a: 0.4, len: 1.5 });
      ship(1085, 672, 110, { long: 1, hull: '#4a3324', sail: '#dfe8e6', stripe: '#8a3a34', cloth: C, dir: -1 });
      const timber = '#6b4a33',
        slate = '#3c5068',
        W1 = '#ffb452';
      // stave hall: roof over roof, snow on each
      const roofs = (x, y, w2, h, n) => {
        g.fillStyle = shade(x - w2 / 2, x + w2 / 2, timber, 1);
        g.fillRect(x - w2 * 0.42, y - h * 0.34, w2 * 0.84, h * 0.34);
        for (let i = 0; i <= 14; i++)
          stroke(
            [
              [x - w2 * 0.42 + (i * w2 * 0.84) / 14, y],
              [x - w2 * 0.42 + (i * w2 * 0.84) / 14, y - h * 0.34],
            ],
            '#2f1e16',
            2.4,
            0.6,
          );
        // tier over tier, steep, the snow still on them
        for (let i = 0; i < n; i++) {
          const t = i / n,
            a = w2 * 0.54 * (1 - t * 0.92),
            yy = y - h * 0.3 - t * h * 0.62,
            u = i === n - 1 ? h * 0.36 : h * 0.31,
            b = i === n - 1 ? 0 : a * 0.42;
          if (i) {
            g.fillStyle = shade(x - a, x + a, timber, 1);
            g.fillRect(x - a * 0.72, yy - h * 0.02, a * 1.44, h * 0.09);
            for (const k of [-0.4, 0, 0.4]) windowed(x + k * a, yy + h * 0.05, w2 * 0.018, W1);
          }
          poly(
            [
              [x - a, yy + h * 0.03],
              [x - b, yy - u],
              [x + b, yy - u],
              [x + a, yy + h * 0.03],
            ],
            shade(x - a, x + a, slate, 1),
          );
          g.save();
          g.clip();
          const P = [[x - b - 4, yy - u - 4]];
          for (let k = 0; k <= 12; k++) P.push([x - a + (2 * a * k) / 12, yy - u * (0.18 + 0.4 * n1(k * 0.9 + i * 7, 2)) + (k % 2 ? 5 : -5)]);
          P.push([x + b + 4, yy - u - 4]);
          poly(P, shade(x - a, x + a, '#c3dbe6', 0.75));
          for (let k = 0; k < 26; k++) {
            const px = x + r(-1, 1) * a,
              py = yy - r(0, 0.5) * u;
            stroke(
              [
                [px, py],
                [px + (px - x) * 0.05, py + 8],
              ],
              '#22334a',
              1.4,
              0.5,
            );
          }
          g.restore();
          stroke(
            [
              [x - a - 3, yy + h * 0.035],
              [x + a + 3, yy + h * 0.035],
            ],
            '#f4fafc',
            5,
          );
          for (const s of [-1, 1]) {
            // crossed beams with the head of a beast
            stroke(
              [
                [x + s * a, yy + h * 0.03],
                [x + s * (a + 9), yy + h * 0.03 - 11],
                [x + s * (a + 17), yy + h * 0.03 - 12],
              ],
              '#54382a',
              4,
            );
          }
        }
        stroke(
          [
            [x - 13, y - h * 1.12],
            [x + 5, y - h * 1.06],
          ],
          '#54382a',
          4,
        );
        stroke(
          [
            [x + 13, y - h * 1.12],
            [x - 5, y - h * 1.06],
          ],
          '#54382a',
          4,
        );
        for (const k of [-0.28, -0.14, 0.14, 0.28]) windowed(x + k * w2, y - h * 0.1, w2 * 0.026, W1);
        gate(x, y, w2 * 0.12, W1);
      };
      const T = (x, y, w2, h, o = {}) => {
        keep(x, y, w2, h, w2 * 0.45, { c: '#8593a2', lit: W1, win: 2, rows: 2, ...o });
        stroke(
          [
            [x - w2 / 2 - 3, y - h - 4],
            [x + w2 / 2 + 3, y - h - 4],
          ],
          '#f4fafc',
          5,
        );
      };
      T(356, 556, 50, 122);
      flag(356, 430, 28, ...C);
      T(704, 556, 52, 134);
      flag(704, 418, 28, ...C);
      wall(330, 740, 566, 566, 34, '#8593a2');
      roofs(530, 566, 250, 268, 3);
      flag(530, 284, 36, ...C);
      const V = [];
      for (let i = 0; i < 22; i++) V.push([r(170, 900), r(592, 690)]);
      V.sort((a, b) => a[1] - b[1]);
      for (const [x, y] of V) {
        const s = 24 + (y - 590) * 0.26;
        if (Math.abs(x - 530) < 40 + (y - 566) * 0.3) continue;
        blob(x, y, s * 1.6, s * 0.24, '#33587a', 0.6);
        house(x, y, s, { c: '#6b4a33', roof: '#e4f0f4', steep: 0.95, lit: W1 });
        if (rnd() < 0.5) smoke(x - s * 0.6, y - s * 1.3, 90, 10, '#cfe6ea', 0.35, 0.5);
      }
      // the fire before the hall
      glow(() => {
        blob(530, 640, 300, 90, '#ff9a3c', 0.55);
        blob(530, 626, 60, 60, '#ffc060', 0.9);
      });
      for (let i = 0; i < 22; i++) {
        const x = 530 + bell() * 15,
          h = r(12, 42) * (1 - Math.abs(x - 530) / 26);
        poly(
          [
            [x - 5, 640],
            [x + r(-3, 3), 640 - h],
            [x + 5, 640],
          ],
          css(pick(['#ff7a24', '#ffb83c', '#fff0a8']), 0.85),
        );
      }
      for (const [x, y] of [
        [484, 650],
        [500, 660],
        [566, 658],
        [584, 648],
        [548, 668],
      ])
        folk(x, y, 29, pick(['#33404f', '#6b3a2c', '#4a5a68', '#2b2f3a']));
      ground((x) => 744 + fbm(x / 260, 15) * 40 + (x > 960 ? (x - 960) * 0.02 : 0), '#a9cbdc', '#33587c', snowy, 900, {
        len: 2,
        a: 0.35,
        rim: '#f4fbfd',
      });
      for (let i = 0; i < 26; i++) {
        const x = i < 15 ? r(-10, 290) : r(1120, 1620),
          y = r(760, 850);
        pine(x, y, r(100, 220), '#15304a', '#2d566c', '#d9ecf2');
      }
      for (let i = 0; i < 260; i++) oval(r(0, W), r(0, H), r(0.8, 3), r(0.8, 3), '#ffffff', r(0.25, 0.8));
      finish({ shine: 0.2 });
    },
  };
  LAND[id]();
}

// ---------------------------------------------------------------- away from the frame
export const WIDE = 2000,
  HIGH = 1125;
const blank = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
};
// Paints in a worker and gives a canvas for the page. No worker, or one that breaks: the page paints. close() gives the memory back.
export class RealmArt {
  constructor(here = false) {
    this.kept = new Map(); // id -> promise of a canvas
    this.wait = new Map();
    if (here || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return;
    try {
      const url = URL.createObjectURL(
        new Blob(
          [
            `const P=${paint_realm.toString()};const M=(w,h)=>new OffscreenCanvas(Math.ceil(w),Math.ceil(h));
onmessage=({data:id})=>{let b=null;try{const c=M(${WIDE},${HIGH});P(c.getContext('2d'),id,${WIDE},M);b=c.transferToImageBitmap()}catch(e){console.error(e)}postMessage({id,b},b?[b]:[])}`,
          ],
          { type: 'text/javascript' },
        ),
      );
      this.w = new Worker(url);
      this.w.onerror = () => this.fail();
      this.w.onmessage = ({ data: { id, b } }) => {
        URL.revokeObjectURL(url);
        const done = this.wait.get(id);
        this.wait.delete(id);
        if (!b) return done?.(this.here(id));
        const c = blank(b.width, b.height);
        c.getContext('2d').drawImage(b, 0, 0);
        b.close();
        done?.(c);
      };
    } catch {
      this.w = null;
    }
  }
  here(id) {
    const c = blank(WIDE, HIGH);
    paint_realm(c.getContext('2d'), id, WIDE, blank);
    return c;
  }
  fail() {
    this.w?.terminate();
    this.w = null;
    for (const [id, done] of this.wait) done(this.here(id));
    this.wait.clear();
  }
  get(id) {
    if (!this.kept.has(id))
      this.kept.set(
        id,
        this.w
          ? new Promise((f) => {
              this.wait.set(id, f);
              this.w.postMessage(id);
            })
          : new Promise((f) => setTimeout(() => f(this.here(id)), 0)),
      );
    return this.kept.get(id);
  }
  close() {
    this.w?.terminate();
    this.w = null;
    this.wait.clear();
    this.kept.clear();
  }
}
