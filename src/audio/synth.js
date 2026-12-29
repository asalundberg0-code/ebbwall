// Every sound of the game is made here by arithmetic: no files, nothing loaded. forge() stands alone on purpose: it closes over nothing,
// so that its own text can run in a Worker (see bank.js) and the pictures never wait for it. The same code makes the sounds in node for the tests.
// make(key) is a generator: it pauses between small pieces of work, for the case that there is no Worker. It ends with { hz, a, loop:[from,to] in seconds or null }.
export function forge() {
  const PI = Math.PI,
    PI2 = PI * 2,
    pitch = (m) => 440 * 2 ** ((m - 69) / 12),
    clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const dice = (s) => {
    let a = 7;
    for (const c of s) a = (a * 31 + c.charCodeAt(0)) | 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const buf = (s, R) => new Float32Array(Math.ceil(s * R));

  // ---------- filters over a whole buffer. ring=true: the buffer is a loop, so it runs round twice and the seam cannot be heard
  function low(a, R, f, ring) {
    const k = 1 - Math.exp((-PI2 * f) / R);
    let y = 0;
    for (let q = ring ? 0 : 1; q < 2; q++)
      for (let i = 0; i < a.length; i++) {
        y += k * (a[i] - y);
        if (q) a[i] = y;
      }
    return a;
  }
  function high(a, R, f, ring) {
    const k = 1 - Math.exp((-PI2 * f) / R);
    let y = 0;
    for (let q = ring ? 0 : 1; q < 2; q++)
      for (let i = 0; i < a.length; i++) {
        y += k * (a[i] - y);
        if (q) a[i] -= y;
      }
    return a;
  }
  // resonances added together: [[hertz, sharpness, loudness]..], dry = how much of the raw sound stays
  function body(a, R, M, dry = 0, ring = false) {
    const n = a.length,
      o = new Float32Array(n);
    if (dry) for (let i = 0; i < n; i++) o[i] = a[i] * dry;
    for (const [f, q, g] of M) {
      if (f > R * 0.45) continue;
      const w = Math.tan((PI * f) / R),
        k = 1 / q,
        a1 = 1 / (1 + w * (w + k)),
        a2 = w * a1,
        a3 = w * a2;
      let s1 = 0,
        s2 = 0;
      for (let p = ring ? 0 : 1; p < 2; p++)
        for (let i = 0; i < n; i++) {
          const v3 = a[i] - s2,
            v1 = a1 * s1 + a2 * v3,
            v2 = s2 + a2 * s1 + a3 * v3;
          s1 = 2 * v1 - s1;
          s2 = 2 * v2 - s2;
          if (p) o[i] += v1 * k * g;
        }
    }
    return o;
  }
  const mix = (a, b, g = 1, at = 0) => {
    for (let i = 0, j = at | 0; i < b.length && j < a.length; i++, j++) a[j] += b[i] * g;
    return a;
  };

  // ---------- building blocks. Each adds to a buffer from `at` seconds on; past the end it wraps round, so loops have no seam and short sounds are given room enough
  // a breath of noise through one moving band: attack, then falling away
  function puff(a, R, r, at, len, f0, f1, q, g, atk = 0.002, pow = 2) {
    const z = a.length,
      i0 = Math.round(at * R),
      n = (len * R) | 0,
      na = Math.max(1, atk * R);
    let s1 = 0,
      s2 = 0,
      a1 = 0,
      a2 = 0,
      a3 = 0;
    const k = 1 / q;
    for (let i = 0; i < n; i++) {
      if ((i & 31) === 0) {
        const u = i / n,
          w = Math.tan((PI * Math.min(f0 * (f1 / f0) ** u, R * 0.45)) / R);
        a1 = 1 / (1 + w * (w + k));
        a2 = w * a1;
        a3 = w * a2;
      }
      const v3 = r() * 2 - 1 - s2,
        v1 = a1 * s1 + a2 * v3,
        v2 = s2 + a2 * s1 + a3 * v3;
      s1 = 2 * v1 - s1;
      s2 = 2 * v2 - s2;
      const u = i / n;
      a[(i0 + i) % z] += v1 * k * Math.min(1, i / na) * (1 - u) ** pow * g;
    }
  }
  // one ringing part of a struck thing
  function mode(a, R, at, f, t60, g) {
    if (f > R * 0.45) return;
    const z = a.length,
      i0 = Math.round(at * R),
      n = Math.min(z, (t60 * 1.15 * R) | 0),
      rr = 10 ** (-3 / (t60 * R)),
      w = (PI2 * f) / R,
      c = 2 * rr * Math.cos(w),
      d = rr * rr;
    let y1 = 0,
      y2 = (-Math.sin(w) * g) / rr;
    for (let i = 0; i < n; i++) {
      const y = c * y1 - d * y2;
      y2 = y1;
      y1 = y;
      a[(i0 + i) % z] += y;
    }
  }
  const modes = (a, R, at, f, L, g) => {
    for (const [q, v, t] of L) mode(a, R, at, f * q, t, v * g);
  };
  // a skin or a heavy body: a low tone that sinks
  function thump(a, R, at, f0, f1, dec, g, atk = 0.0015) {
    const z = a.length,
      i0 = Math.round(at * R),
      n = (dec * 7 * R) | 0;
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / R;
      ph += (PI2 * (f1 + (f0 - f1) * Math.exp(-t * 26))) / R;
      a[(i0 + i) % z] += Math.sin(ph) * Math.exp(-t / dec) * Math.min(1, t / atk) * Math.min(1, (n - i) / 200) * g;
    }
  }
  // a small moving tone: birds, ticks, bubbles
  function chirp(a, R, at, len, f0, f1, g, bend = 1, trem = 0) {
    const z = a.length,
      i0 = Math.round(at * R),
      n = (len * R) | 0;
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      ph += (PI2 * (f0 + (f1 - f0) * u ** bend)) / R;
      const e = Math.sin(PI * Math.min(1, u * 1.0)) ** 0.7;
      a[(i0 + i) % z] += (Math.sin(ph) + 0.12 * Math.sin(2 * ph)) * e * (trem ? 0.6 + 0.4 * Math.sin((PI2 * trem * i) / R) : 1) * g;
    }
  }
  // a plucked string (Karplus and Strong, tuned to a fraction of a sample): soft 0..1 = finger or quill, pick = where it is plucked
  function string(a, R, r, at, len, f, t60, g, soft, pick, damp = 0.5) {
    const P = R / f,
      rho = 10 ** (-3 / (f * t60)),
      N = Math.floor(P - damp - 0.1),
      d = P - damp - N,
      c = (1 - d) / (1 + d),
      ring = new Float32Array(N),
      ex = new Float32Array(N),
      pk = Math.max(1, Math.round(pick * N));
    let lp = 0,
      m = 0;
    for (let q = 0; q < 2; q++)
      for (let i = 0; i < N; i++) {
        lp += (1 - soft) * ((q ? ex[i] : (ex[i] = r() * 2 - 1)) - lp);
        if (q) ring[i] = lp;
      }
    for (let i = 0; i < N; i++) {
      ex[i] = ring[i];
      m += ring[i] / N;
    }
    let e = 0;
    for (let i = 0; i < N; i++) {
      ring[i] = ex[i] - m - (ex[(i - pk + N) % N] - m) * 0.92;
      e += ring[i] ** 2;
    }
    e = 1 / Math.sqrt(e / N + 1e-9);
    const z = a.length,
      i0 = Math.round(at * R),
      n = Math.min(z, (len * R) | 0),
      nf = Math.min(n, (0.05 * R) | 0);
    let k = 0,
      x1 = 0,
      y1 = 0,
      z1 = 0;
    for (let i = 0; i < n; i++) {
      const x = ring[k],
        y = ((1 - damp) * x + damp * x1) * rho,
        v = c * y + y1 - c * z1;
      x1 = x;
      y1 = y;
      z1 = v;
      ring[k] = v;
      if (++k === N) k = 0;
      a[(i0 + i) % z] += x * e * g * Math.min(1, (n - i) / nf);
    }
  }
  // a skin with its overtones
  const SKIN = [
    [1.593, 0.5, 0.55],
    [2.135, 0.36, 0.42],
    [2.295, 0.26, 0.4],
    [2.653, 0.22, 0.33],
    [2.917, 0.18, 0.28],
    [3.5, 0.12, 0.22],
    [4.1, 0.08, 0.16],
  ];
  function drum(a, R, r, at, f, g, ring = 0.35, hard = 0.5) {
    thump(a, R, at, f * 1.55, f, ring * 0.42, g);
    for (const [q, v, t] of SKIN)
      mode(a, R, at, f * q * (1 + 0.012 * (r() - 0.5)), ring * t * 2.2, v * g * (0.35 + 0.75 * hard) * (0.75 + 0.5 * r()));
    puff(a, R, r, at, 0.018 + 0.02 * (1 - hard), 900 + 2200 * hard, 500, 0.7, g * 0.8 * hard, 0.0006);
    puff(a, R, r, at, 0.07, f * 5, f * 2.5, 0.8, g * 0.5, 0.001);
  }
  // a lip horn of bone or brass: the harder it is blown the brighter it gets. many = how many blow
  function horn(a, R, r, at, len, f, g, br = 1, o = {}) {
    const z = a.length,
      i0 = Math.round(at * R),
      n = (len * R) | 0,
      K = Math.min(16, Math.floor((R * 0.42) / f)),
      atk = o.atk ?? 0.07,
      rel = o.rel ?? 0.14,
      scoop = o.scoop ?? 0.05,
      A = new Float64Array(K + 1);
    let ph = r(),
      wob = 0,
      n1 = 0;
    const vr = 4.6 + r() * 1.3,
      vd = o.vib ?? 0.0025;
    for (let i = 0; i < n; i++) {
      const t = i / R;
      if ((i & 31) === 0) {
        const e = Math.min(1, t / atk) ** 1.3 * Math.min(1, (len - t) / rel),
          over = 1 + 0.35 * Math.exp(-t * 9) * Math.min(1, t / atk),
          b = br * over * (0.25 + 0.75 * e);
        for (let k = 1; k <= K; k++)
          A[k] = e * (1 - Math.exp(-t / (atk * 0.25 * (1 + k * 0.22)))) * Math.exp((-(k - 1) * 0.46) / b) * (k === 1 ? 1.15 : 1) * g * 0.42;
        wob += 0.04 * ((r() - 0.5) * 0.006 - wob);
      }
      ph += (f * (1 - scoop * Math.exp(-t * 24) + vd * Math.sin(PI2 * vr * t) * Math.min(1, t * 1.6) + wob)) / R;
      const x = PI2 * (ph % 1),
        c = 2 * Math.cos(x);
      let s0 = 0,
        s1 = Math.sin(x),
        v = A[1] * s1;
      for (let k = 2; k <= K; k++) {
        const s = c * s1 - s0;
        s0 = s1;
        s1 = s;
        v += A[k] * s;
      }
      n1 += 0.3 * (r() * 2 - 1 - n1);
      a[(i0 + i) % z] += v + n1 * A[1] * 0.05;
    }
  }
  // a throat: pulses and breath through three moving resonances. o: f0 f1 f2 = pitch at start, middle, end; V0 V1 = vowels; air = breath; rough
  const AH = [720, 1180, 2600],
    OH = [470, 820, 2450],
    EE = [320, 2150, 2950],
    EH = [540, 1750, 2500],
    OO = [330, 760, 2300],
    UH = [600, 1050, 2400],
    MM = [250, 900, 2100];
  function voice(a, R, r, at, len, o) {
    const z = a.length,
      i0 = Math.round(at * R),
      n = (len * R) | 0,
      W = o.g ?? 1,
      V0 = o.V0 ?? AH,
      V1 = o.V1 ?? V0,
      air = o.air ?? 0.25,
      rough = o.rough ?? 0,
      T = o.tract ?? 1,
      q = o.q ?? 7,
      S = [0, 0, 0, 0, 0, 0],
      C = [];
    let p = r(),
      lp = 0,
      jit = 0;
    const f0 = o.f0,
      f1 = o.f1 ?? f0,
      f2 = o.f2 ?? f1,
      atk = o.atk ?? 0.03,
      rel = o.rel ?? 0.08,
      vib = o.vib ?? 0,
      vr = o.vr ?? 5.5,
      sy = o.syll ?? 0;
    for (let i = 0; i < n; i++) {
      const u = i / n,
        t = i / R;
      if ((i & 63) === 0) {
        const m = o.path ? o.path(u) : u;
        for (let k = 0; k < 3; k++) {
          const f = (V0[k] + (V1[k] - V0[k]) * m) * T,
            w = Math.tan((PI * Math.min(f, R * 0.45)) / R),
            kk = 1 / q;
          const a1 = 1 / (1 + w * (w + kk));
          C[k] = [a1, w * a1, w * w * a1, kk];
        }
        jit += 0.3 * ((r() - 0.5) * (0.02 + rough * 0.14) - jit);
      }
      const f =
        (u < 0.4 ? f0 + (f1 - f0) * Math.sin(((PI / 2) * u) / 0.4) : f1 + (f2 - f1) * ((u - 0.4) / 0.6) ** 1.5) *
        (1 + jit + vib * Math.sin(PI2 * vr * t));
      const dp = f / R;
      p += dp;
      if (p >= 1) p -= 1;
      let s = 2 * p - 1;
      if (p < dp) {
        const x = p / dp;
        s -= x + x - x * x - 1;
      } else if (p > 1 - dp) {
        const x = (p - 1) / dp;
        s -= x * x + x + x + 1;
      }
      if (rough) s *= 1 - 0.55 * rough * (Math.sin(PI2 * f * 0.5 * t) > 0 ? 1 : 0);
      lp += 0.35 * (s - lp);
      const x = lp * (1 - air * 0.5) + (r() * 2 - 1) * air * (0.6 + 0.4 * s);
      let v = 0;
      for (let k = 0; k < 3; k++) {
        const c = C[k],
          s1 = S[k * 2],
          s2 = S[k * 2 + 1],
          v3 = x - s2,
          v1 = c[0] * s1 + c[1] * v3,
          v2 = s2 + c[1] * s1 + c[2] * v3;
        S[k * 2] = 2 * v1 - s1;
        S[k * 2 + 1] = 2 * v2 - s2;
        v += v1 * c[3] * (k === 0 ? 1 : k === 1 ? 0.62 : 0.3);
      }
      let e = Math.min(1, t / atk) * Math.min(1, (len - t) / rel);
      if (sy) e *= 0.25 + 0.75 * Math.abs(Math.sin(PI * sy * t));
      a[(i0 + i) % z] += v * e * W * 1.7;
    }
  }
  // metal on metal: many parts that do not fit together
  function clang(a, R, r, at, g, lo, hi, t, n = 11) {
    for (let i = 0; i < n; i++) {
      const f = lo * (hi / lo) ** ((i + r() * 0.9) / n);
      mode(a, R, at + r() * 0.0012, f, t * (0.45 + 0.9 * r()) * (lo / f) ** 0.35, ((g * (0.35 + 0.65 * r())) / Math.sqrt(n)) * 1.5);
    }
  }
  const rattle = (a, R, r, at, len, n, f0, f1, g, t = 0.012) => {
    for (let i = 0; i < n; i++) {
      const x = at + len * r() ** 1.5;
      mode(a, R, x, f0 + (f1 - f0) * r(), t * (1 + 3 * r()), g * (0.3 + 0.7 * r()) * (1 - ((x - at) / len) * 0.7));
    }
  };
  const wood = (a, R, r, at, f, g, t = 0.09) => {
    modes(
      a,
      R,
      at,
      f * (1 + 0.05 * (r() - 0.5)),
      [
        [1, 1, t],
        [1.72, 0.7, t * 0.8],
        [2.61, 0.5, t * 0.6],
        [3.9, 0.35, t * 0.45],
        [5.4, 0.2, t * 0.35],
      ],
      g,
    );
    puff(a, R, r, at, 0.012, 2600, 1200, 0.6, g * 0.6, 0.0005);
  };
  const rubble = (a, R, r, at, len, n, g) => {
    for (let i = 0; i < n; i++) {
      const x = at + len * r() ** 1.4,
        s = 0.4 + 0.6 * r(),
        v = g * s * (1 - (0.6 * (x - at)) / len);
      puff(a, R, r, x, 0.03 + 0.09 * r(), R > 30000 ? 1900 * (1.4 - s) + 300 : 1500, 260, 0.8, v, 0.001);
      if (r() < 0.35) thump(a, R, x, 160 * (1.5 - s), 75, 0.03, v * 0.8);
    }
  };

  // ---------- the instruments: a few notes of each are made, the ones between are played a little faster or slower
  // sustained ones have an attack and then a stretch that repeats exactly (every part of it fits a whole number of times), so a note can last as long as the score says
  const PIPES = { hz: 32000, A: 0.8, L: 2 };
  const INST = {
    lute: { hz: 32000, lo: 38, hi: 86, step: 3 },
    harp: { hz: 32000, lo: 38, hi: 86, step: 4 },
    dulcimer: { hz: 32000, lo: 50, hi: 89, step: 3 },
    pipe: { ...PIPES, lo: 60, hi: 87, step: 3 },
    fiddle: { ...PIPES, lo: 55, hi: 85, step: 3 },
    viol: { ...PIPES, lo: 38, hi: 65, step: 3 },
    viols: { ...PIPES, lo: 38, hi: 77, step: 3 },
    choir: { hz: 24000, A: 1, L: 4, lo: 38, hi: 66, step: 4 },
    hum: { hz: 16000, A: 1, L: 4, lo: 41, hi: 73, step: 4 },
    horn: { hz: 32000, A: 0.7, L: 2, lo: 38, hi: 77, step: 3 },
    horns: { hz: 32000, A: 0.7, L: 2, lo: 38, hi: 77, step: 3 },
    shawm: { ...PIPES, A: 0.5, lo: 59, hi: 83, step: 3 },
    glass: { hz: 32000, A: 2, L: 4, lo: 50, hi: 90, step: 5 },
    wheel: { hz: 24000, A: 0.8, L: 4, lo: 38, hi: 57, step: 5 },
    war: { hz: 32000, takes: 4 },
    frame: { hz: 32000, takes: 5 },
    tap: { hz: 32000, takes: 5 },
    tabor: { hz: 32000, takes: 5 },
    jing: { hz: 44100, takes: 4 },
    clap: { hz: 32000, takes: 4 },
    toll: { hz: 24000, takes: 1 },
    bells: { hz: 32000, lo: 62, hi: 81, step: 5 },
  };
  const LUTE = [
      [112, 5, 0.55],
      [196, 7, 0.6],
      [322, 8, 0.45],
      [486, 6, 0.4],
      [790, 5, 0.3],
      [1280, 3, 0.22],
    ],
    HARP = [
      [90, 3, 0.5],
      [170, 4, 0.6],
      [300, 4, 0.4],
      [520, 3, 0.3],
    ],
    ZITHER = [
      [260, 6, 0.4],
      [540, 5, 0.4],
      [1100, 4, 0.35],
      [2300, 3, 0.3],
    ];
  const FID = [
      [275, 7, 1],
      [460, 9, 1.35],
      [556, 10, 1.15],
      [880, 5, 0.8],
      [1320, 4, 0.7],
      [2450, 2.2, 0.42],
      [3500, 3, 0.1],
    ],
    VIO = [
      [104, 5, 1.1],
      [182, 7, 1.25],
      [236, 7, 1],
      [410, 5, 0.9],
      [690, 4, 0.8],
      [1450, 2.4, 0.7],
      [2300, 2.4, 0.3],
    ];
  // a bow on a string, or several players: saw waves with their own small unrest, through the box of the instrument
  function* bow(R, r, m, n, Ln, L, B, o) {
    const a = new Float32Array(n),
      f0 = Math.round(pitch(m) * L) / L;
    for (let p = 0; p < o.n; p++) {
      const f = f0 + (o.n > 1 ? [0, 1, -1, 2][p] / L : 0),
        vr = Math.round((4.9 + r() * 1.1) * L) / L,
        vd = o.vib * (0.8 + 0.4 * r()),
        nz = Float32Array.from({ length: Ln }, () => r() * 2 - 1),
        ph0 = r(),
        atk = o.atk * (0.85 + 0.3 * r());
      let ph = ph0,
        y = 0;
      for (let i = 0; i < n; i++) {
        const t = i / R,
          v = Math.min(1, Math.max(0, (t - 0.12) * 2.6));
        ph += (f * (1 + vd * v * Math.sin(PI2 * vr * t + ph0 * 6) - 0.012 * Math.exp(-t * 30))) / R;
        if (ph >= 1) ph -= 1;
        const dp = f / R;
        let s = 2 * ph - 1;
        if (ph < dp) {
          const x = ph / dp;
          s -= x + x - x * x - 1;
        } else if (ph > 1 - dp) {
          const x = (ph - 1) / dp;
          s -= x * x + x + x + 1;
        }
        y += o.dark * (s + nz[i % Ln] * (0.1 + 0.35 * Math.exp(-t * 22)) * (0.5 + 0.5 * s) - y);
        a[i] += y * (1 - Math.exp((-t / atk) * 2.3)) * (1 + 0.05 * v * Math.sin(PI2 * vr * t + ph0 * 6 + 1));
      }
      yield;
    }
    return body(a, R, B, o.dry);
  }
  // gut under a fingertip, not a wire under a nail: softer above hz, and no jump at the very start
  const touch = (a, R, hz) => {
    low(a, R, hz);
    low(a, R, hz * 2);
    const n = (R * 0.0012) | 0;
    for (let i = 0; i < n; i++) a[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / n);
  };
  function* note(ins, m, k) {
    const I = INST[ins],
      R = I.hz,
      r = dice(ins + m + '.' + k),
      f = pitch(m),
      L = I.L,
      n = I.A ? Math.round((I.A + L) * R) + 2 : 0,
      Ln = L * R;
    let a;
    switch (ins) {
      case 'lute': {
        const len = clamp(3.4 - (m - 38) * 0.04, 1.5, 3.4);
        a = buf(len, R);
        string(a, R, r, 0, len, f * 1.0009, 4.2 - (m - 38) * 0.045, 0.62, 0.42, 0.14);
        string(a, R, r, 0.004, len, f * 0.9989, 3.9 - (m - 38) * 0.045, 0.45, 0.48, 0.17);
        if (m < 53) string(a, R, r, 0.006, len * 0.8, f * 2.001, 2.4, 0.2, 0.4, 0.14);
        a = body(a, R, LUTE, 0.8);
        puff(a, R, r, 0, 0.012, 2600, 1500, 0.7, 0.32, 0.0006);
        touch(a, R, 4300);
        break;
      }
      case 'harp': {
        const len = clamp(4.6 - (m - 38) * 0.055, 1.8, 4.6);
        a = buf(len, R);
        string(a, R, r, 0, len, f, 5.5 - (m - 38) * 0.06, 0.8, 0.72, 0.32);
        a = body(a, R, HARP, 0.85);
        low(a, R, 5200);
        puff(a, R, r, 0, 0.02, 900, 500, 0.7, 0.1, 0.002);
        touch(a, R, 5000);
        break;
      }
      case 'dulcimer': {
        const len = clamp(4.2 - (m - 50) * 0.05, 1.9, 4.2);
        a = buf(len, R);
        for (const c of [1, 1.0016, 0.9987]) {
          string(a, R, r, 0.001 * r(), len, f * c, 6 - (m - 50) * 0.07, 0.42, 0.12, 0.09, 0.32);
          yield;
        }
        a = body(a, R, ZITHER, 0.7);
        wood(a, R, r, 0, 900, 0.1, 0.02);
        touch(a, R, 3600);
        break;
      }
      case 'pipe': {
        a = new Float32Array(n);
        const g = Math.round(f * L) / L,
          vr = 5,
          nz = body(
            low(
              Float32Array.from({ length: Ln }, () => r() * 2 - 1),
              R,
              6500,
              true,
            ),
            R,
            [
              [g, 9, 1.6],
              [g * 2, 8, 1],
              [2600, 1.2, 0.35],
            ],
            0,
            true,
          );
        let ph = 0;
        const H = [0, 1, 0.3, 0.2, 0.055, 0.03, 0.012];
        for (let i = 0; i < n; i++) {
          const t = i / R,
            v = clamp((t - 0.22) * 2.4, 0, 1),
            e = 1 - Math.exp(-t * 34),
            q = Math.sin(PI2 * vr * t);
          ph += (g * (1 + 0.0042 * v * q - 0.022 * Math.exp(-t * 38))) / R;
          const x = PI2 * (ph % 1),
            c = 2 * Math.cos(x);
          let s0 = 0,
            s1 = Math.sin(x),
            w = s1;
          const up = 1 + 1.6 * Math.exp(-t * 26);
          for (let h = 2; h < 7; h++) {
            const s = c * s1 - s0;
            s0 = s1;
            s1 = s;
            w += H[h] * s * (1 + 0.35 * v * q) * (h === 2 ? up : 1);
          }
          a[i] = w * e * (1 + 0.07 * v * q) + nz[i % Ln] * (0.1 + 0.55 * Math.exp(-t * 24) * Math.min(1, t * 200)) * Math.min(1, t * 300);
        }
        break;
      }
      case 'fiddle':
        a = yield* bow(R, r, m, n, Ln, L, FID, { n: 1, vib: 0.0062, atk: 0.12, dark: 0.3, dry: 0.12 });
        low(a, R, 2400);
        break;
      case 'viol':
        a = yield* bow(R, r, m, n, Ln, L, VIO, { n: 1, vib: 0.0048, atk: 0.1, dark: 0.42, dry: 0.12 });
        low(a, R, 5000);
        break;
      case 'viols':
        a = yield* bow(R, r, m, n, Ln, L, m > 57 ? FID : VIO, { n: 3, vib: 0.0045, atk: 0.17, dark: 0.36, dry: 0.1 });
        low(a, R, 4600);
        break;
      // men singing on one vowel, each with his own throat; hum = closed lips
      case 'choir':
      case 'hum': {
        const hum = ins === 'hum',
          N = hum ? 5 : 7,
          g0 = Math.round(f * L) / L;
        a = new Float32Array(n);
        for (let p = 0; p < N; p++) {
          const b = new Float32Array(n),
            g = g0 + ([0, 1, -1, 2, -2, 0, 1][p] * (f > 150 ? 1 : 0.0)) / L + (f > 150 ? 0 : [0, 0.25, -0.25, 0.5, -0.5, 0, 0.25][p]),
            vr = Math.round((4.6 + r() * 1.4) * L) / L,
            vd = 0.004 + 0.005 * r(),
            t0 = r() * 0.05,
            q0 = r();
          let ph = r(),
            y = 0;
          const nz = Float32Array.from({ length: Ln }, () => r() * 2 - 1);
          for (let i = 0; i < n; i++) {
            const t = i / R,
              v = clamp((t - 0.25) * 1.8, 0, 1);
            ph += (g * (1 + vd * v * Math.sin(PI2 * (vr * t + q0)) - 0.02 * Math.exp(-t * 12))) / R;
            if (ph >= 1) ph -= 1;
            const dp = g / R;
            let s = 2 * ph - 1;
            if (ph < dp) {
              const x = ph / dp;
              s -= x + x - x * x - 1;
            } else if (ph > 1 - dp) {
              const x = (ph - 1) / dp;
              s -= x * x + x + x + 1;
            }
            y += (hum ? 0.16 : 0.3) * (s + nz[i % Ln] * (hum ? 0.05 : 0.1) - y);
            b[i] = y * (1 - Math.exp(-Math.max(0, t - t0) / 0.13));
          }
          yield;
          const k = 0.94 + 0.12 * r(),
            F = hum
              ? [
                  [250, 4, 1.2],
                  [900, 5, 0.18],
                  [2100, 6, 0.05],
                ]
              : [
                  [455, 6, 1.2],
                  [800, 7, 0.9],
                  [2450, 8, 0.34],
                  [2850, 8, 0.26],
                ];
          mix(
            a,
            body(
              b,
              R,
              F.map(([q, w, v]) => [q * k, w, v]),
              0.03,
            ),
            1 / N,
          );
          yield;
        }
        break;
      }
      // horn = one, rather soft; horns = three, loud
      case 'horn':
      case 'horns': {
        const many = ins === 'horns',
          g = Math.round(f * L) / L;
        a = new Float32Array(n);
        for (let p = 0; p < (many ? 3 : 1); p++) {
          const h = g + (many ? [0, 1, -1][p] / L : 0),
            K = Math.min(16, Math.floor((R * 0.42) / f)),
            br = many ? 1.45 : 0.85,
            atk = many ? 0.045 : 0.07,
            A = new Float64Array(K + 1),
            t0 = p * 0.011;
          let ph = r();
          const nz = Float32Array.from({ length: Ln }, () => r() * 2 - 1);
          let nl = 0;
          const vr = [4.5, 5, 5.5][p];
          for (let i = 0; i < n; i++) {
            const t = Math.max(0, i / R - t0);
            if ((i & 31) === 0) {
              const e = 1 - Math.exp((-t / atk) * 2),
                b = br * (1 + 0.4 * Math.exp(-t * 8) * Math.min(1, t / atk)) * (0.25 + 0.75 * e);
              for (let k = 1; k <= K; k++)
                A[k] = e * (1 - Math.exp(-t / (atk * 0.3 * (1 + k * 0.2)))) * Math.exp((-(k - 1) * 0.44) / b) * (k === 1 ? 0.75 : 1);
            }
            ph += (h * (1 - 0.045 * Math.exp(-t * 26) + 0.0022 * clamp((t - 0.3) * 2, 0, 1) * Math.sin((PI2 * vr * i) / R))) / R;
            const x = PI2 * (ph % 1),
              c = 2 * Math.cos(x);
            let s0 = 0,
              s1 = Math.sin(x),
              v = A[1] * s1;
            for (let k = 2; k <= K; k++) {
              const s = c * s1 - s0;
              s0 = s1;
              s1 = s;
              v += A[k] * s;
            }
            nl += 0.25 * (nz[i % Ln] - nl);
            a[i] += v + nl * 0.05 * A[1];
          }
          yield;
        }
        a = body(
          a,
          R,
          [
            [420, 1.4, 0.5],
            [1100, 1.6, 0.35],
          ],
          0.8,
        );
        break;
      }
      // a loud reed for dancing
      case 'shawm': {
        a = new Float32Array(n);
        const g = Math.round(f * L) / L;
        let ph = 0,
          y = 0;
        for (let i = 0; i < n; i++) {
          const t = i / R,
            v = clamp((t - 0.12) * 3, 0, 1);
          ph += (g * (1 + 0.005 * v * Math.sin(PI2 * 5.5 * t) - 0.03 * Math.exp(-t * 40))) / R;
          ph %= 1;
          const d = 0.18,
            sw = (p) => {
              const dp = g / R;
              let s = 2 * p - 1;
              if (p < dp) {
                const x = p / dp;
                s -= x + x - x * x - 1;
              } else if (p > 1 - dp) {
                const x = (p - 1) / dp;
                s -= x * x + x + x + 1;
              }
              return s;
            };
          y += 0.6 * (sw(ph) - sw((ph + d) % 1) - y);
          a[i] = y * (1 - Math.exp(-t * 55));
        }
        a = body(
          a,
          R,
          [
            [620, 3, 0.6],
            [1150, 4, 1.1],
            [2700, 4, 0.7],
          ],
          0.25,
        );
        low(a, R, 6500);
        break;
      }
      // a wet finger on glass: winter
      case 'glass': {
        a = new Float32Array(n);
        const g = Math.round(f * L) / L;
        for (const [q, v, s] of [
          [1, 1, 0.25],
          [1, 0.5, 0.5],
          [2, 0.16, 0.75],
          [3, 0.05, 0.25],
        ]) {
          const h = g * q + (s === 0.5 ? 0.25 : 0);
          for (let i = 0; i < n; i++) {
            const t = i / R;
            a[i] += Math.sin(PI2 * h * t) * v * (1 - Math.exp(-2 * (t / 0.55) ** 1.6)) * (1 + 0.22 * Math.sin(PI2 * s * t + q));
          }
          yield;
        }
        break;
      }
      // the drone of a wheel fiddle: root and fifth, with its buzz
      case 'wheel': {
        a = new Float32Array(n);
        const g = Math.round(f * L) / L,
          nz = Float32Array.from({ length: Ln }, () => r() * 2 - 1);
        for (const [q, v] of [
          [1, 1],
          [1.5, 0.7],
          [2, 0.45],
        ]) {
          const h = Math.round(g * q * L) / L + (q === 2 ? 0.25 : 0);
          let ph = r(),
            y = 0;
          for (let i = 0; i < n; i++) {
            const t = i / R;
            ph += h / R;
            if (ph >= 1) ph -= 1;
            y += 0.3 * (2 * ph - 1 + nz[i % Ln] * 0.08 - y);
            a[i] += y * v * (1 - Math.exp(-t * 7)) * (1 + 0.09 * Math.sin(PI2 * 1.5 * t + q));
          }
          yield;
        }
        a = body(
          a,
          R,
          [
            [150, 3, 0.8],
            [330, 4, 0.8],
            [700, 4, 0.55],
            [1600, 3, 0.4],
          ],
          0.18,
        );
        low(a, R, 3400);
        break;
      }
      case 'war':
        a = buf(2.2, R);
        drum(a, R, r, 0, 46 + k * 0.8, 1, 0.95, 0.35);
        thump(a, R, 0, 95, 36, 0.34, 0.7);
        puff(a, R, r, 0.004, 0.4, 260, 120, 0.7, 0.35, 0.004);
        break;
      case 'frame':
        a = buf(1.1, R);
        drum(a, R, r, 0, 84 + k * 1.3, 1, 0.42, 0.42);
        break;
      case 'tap':
        a = buf(0.35, R);
        drum(a, R, r, 0, 190 + k * 9, 0.5, 0.1, 0.9);
        wood(a, R, r, 0, 700 + k * 40, 0.35, 0.03);
        break;
      case 'tabor':
        a = buf(0.6, R);
        drum(a, R, r, 0, 150 + k * 4, 1, 0.2, 0.75);
        for (let i = 0; i < 5; i++) puff(a, R, r, 0.002 + i * 0.007, 0.13, 3800, 2800, 0.6, 0.22, 0.001);
        break;
      case 'jing':
        a = buf(0.6, R);
        for (let i = 0; i < 9; i++) {
          const t = r() * 0.045;
          mode(a, R, t, 5200 + r() * 6800, 0.1 + 0.28 * r(), 0.3 * (0.4 + 0.6 * r()));
          mode(a, R, t, 3900 + r() * 2600, 0.06 + 0.1 * r(), 0.14);
        }
        puff(a, R, r, 0, 0.05, 7800, 6500, 0.8, 0.3, 0.001);
        break;
      case 'clap':
        a = buf(0.4, R);
        for (let i = 0; i < 7; i++) puff(a, R, r, r() * 0.028, 0.035, 900 + r() * 900, 800, 1.6, 0.5 * (0.5 + 0.5 * r()), 0.0006);
        puff(a, R, r, 0.02, 0.14, 1300, 900, 1, 0.16, 0.004);
        break;
      case 'toll':
        a = buf(10, R);
        modes(
          a,
          R,
          0,
          147,
          [
            [0.5, 0.75, 10],
            [0.503, 0.35, 9],
            [1, 0.8, 6.5],
            [1.19, 0.62, 5.2],
            [1.193, 0.3, 5],
            [1.5, 0.25, 3.4],
            [2, 0.72, 3.6],
            [2.007, 0.3, 3.4],
            [2.52, 0.2, 2],
            [2.66, 0.22, 1.8],
            [3.01, 0.26, 1.5],
            [4.02, 0.17, 1],
            [5.2, 0.1, 0.7],
            [6.4, 0.07, 0.5],
          ],
          0.3,
        );
        puff(a, R, r, 0, 0.03, 1400, 900, 0.7, 0.35, 0.0008);
        break;
      case 'bells':
        a = buf(5, R);
        modes(
          a,
          R,
          0,
          f,
          [
            [0.5, 0.45, 5],
            [1, 0.8, 3.6],
            [1.004, 0.25, 3.4],
            [1.2, 0.5, 2.8],
            [1.5, 0.2, 2],
            [2, 0.7, 2.1],
            [2.009, 0.25, 2],
            [2.66, 0.18, 1.1],
            [3.01, 0.22, 0.9],
            [4.05, 0.14, 0.6],
            [5.4, 0.08, 0.4],
          ],
          0.3,
        );
        puff(a, R, r, 0, 0.012, 3600, 2400, 0.6, 0.25, 0.0005);
        break;
    }
    high(a, R, 28); // even loudness from note to note: the ear counts the middle more than the bass
    let e = 0;
    const from = I.A ? (I.A * R) | 0 : 0,
      to = I.A ? n : Math.min(a.length, (0.45 * R) | 0);
    if (!I.takes) {
      let y = 0;
      for (let i = from; i < to; i++) {
        y += 0.045 * (a[i] - y);
        e += (a[i] - 0.6 * y) ** 2;
      }
      e = 0.16 / Math.sqrt(e / (to - from) + 1e-12);
    } else {
      for (const v of a) e = Math.max(e, Math.abs(v));
      e = 0.8 / e;
    }
    let pk = 0;
    for (const v of a) pk = Math.max(pk, Math.abs(v));
    e = Math.min(e, 0.95 / pk);
    const z = a.length;
    for (let i = 0; i < z; i++) a[i] *= e;
    if (!I.A) for (let i = 0; i < R * 0.02; i++) a[z - 1 - i] *= i / (R * 0.02);
    return { hz: R, a, loop: I.A ? [I.A, I.A + L] : null };
  }

  // ---------- single sounds. `takes` = how many different ones are made, so that nothing repeats like a machine
  const W = 44100,
    S = {
      // the screen
      click: [
        1,
        (a, R, r) => {
          wood(a, R, r, 0, 980, 0.6, 0.03);
        },
        0.09,
      ],
      page: [
        3,
        (a, R, r, k) => {
          puff(a, R, r, 0, 0.26, 620 + k * 90, 1500 + k * 120, 1.1, 0.8, 0.08, 1.6);
          puff(a, R, r, 0.17, 0.12, 1700, 800, 0.9, 0.4, 0.02);
          rattle(a, R, r, 0.05, 0.2, 5, 1100, 2100, 0.05, 0.004);
          low(a, R, 2600);
        },
        0.36,
      ],
      undo: [
        1,
        (a, R, r) => {
          puff(a, R, r, 0, 0.18, 900, 2400, 0.8, 0.8, 0.06);
        },
        0.22,
      ],
      no: [
        1,
        (a, R, r) => {
          wood(a, R, r, 0, 170, 0.9, 0.12);
          wood(a, R, r, 0.09, 140, 0.8, 0.14);
        },
        0.35,
      ],
      coin: [
        3,
        (a, R, r, k) => {
          for (let i = 0; i < 4; i++) {
            const t = i * 0.045 + r() * 0.02,
              f = 2700 + r() * 1500;
            mode(a, R, t, f, 0.28, 0.5);
            mode(a, R, t, f * 1.52, 0.18, 0.3);
            mode(a, R, t, f * 2.31, 0.1, 0.2);
          }
        },
        0.5,
      ],
      news: [
        2,
        (a, R, r, k) => {
          string(a, R, r, 0, 1.5, pitch(62), 2.4, 0.6, 0.5, 0.2);
          string(a, R, r, 0.13, 1.5, pitch(69 + (k ? 3 : 0)), 2.2, 0.55, 0.5, 0.2);
        },
        1.7,
      ],
      choice: [
        1,
        (a, R, r) => {
          [62, 69, 74, 76].forEach((m, i) => string(a, R, r, i * 0.16, 2.6 - i * 0.1, pitch(m), 4, 0.55, 0.66, 0.3));
          mode(a, R, 0.62, pitch(64) * 4, 1.4, 0.05);
        },
        3.1,
      ],
      // hands at work
      place: [
        3,
        (a, R, r, k) => {
          thump(a, R, 0, 150, 62, 0.07, 0.9);
          wood(a, R, r, 0.004, 240 + k * 30, 0.5, 0.07);
          puff(a, R, r, 0, 0.11, 700, 260, 0.7, 0.35);
          rubble(a, R, r, 0.05, 0.2, 4, 0.12);
          low(a, R, 2400);
        },
        0.45,
      ],
      paint: [
        2,
        (a, R, r, k) => {
          thump(a, R, 0, 130 + 12 * k, 70, 0.035, 0.8);
          puff(a, R, r, 0, 0.2, 340, 480 + 60 * k, 0.8, 0.5, 0.04);
          low(a, R, 1500);
        },
        0.3,
      ],
      hammer: [
        4,
        (a, R, r, k) => {
          clang(a, R, r, 0, 0.6, 980 + k * 70, 3900, 0.4, 9);
          modes(
            a,
            R,
            0,
            2210 + k * 90,
            [
              [1, 0.5, 0.8],
              [1.62, 0.3, 0.5],
            ],
            0.7,
          );
          thump(a, R, 0, 190, 95, 0.03, 0.5);
          puff(a, R, r, 0, 0.01, 2600, 1500, 0.6, 0.5, 0.0004);
          low(a, R, 3200);
        },
        0.95,
      ],
      mallet: [
        3,
        (a, R, r, k) => {
          wood(a, R, r, 0, 430 + k * 55, 0.9, 0.08);
          thump(a, R, 0, 170, 90, 0.025, 0.5);
        },
        0.25,
      ],
      chop: [
        3,
        (a, R, r, k) => {
          wood(a, R, r, 0, 290 + k * 24, 0.8, 0.11);
          puff(a, R, r, 0, 0.05, 1600, 600, 0.7, 0.9, 0.0006);
          thump(a, R, 0, 150, 80, 0.04, 0.5);
          rattle(a, R, r, 0.03, 0.14, 4, 600, 1600, 0.12);
        },
        0.35,
      ],
      treefall: [
        1,
        (a, R, r) => {
          for (let i = 0; i < 22; i++) {
            const t = 0.9 * (i / 22) ** 0.6;
            wood(a, R, r, t + r() * 0.02, 380 + r() * 500, 0.12 + 0.02 * i, 0.03);
          }
          puff(a, R, r, 0.5, 1.2, 500, 1500, 0.6, 0.5, 0.5);
          thump(a, R, 1.55, 120, 44, 0.16, 1);
          puff(a, R, r, 1.55, 0.7, 900, 250, 0.6, 0.9, 0.004);
          rubble(a, R, r, 1.6, 0.6, 14, 0.3);
        },
        2.7,
      ],
      pick: [
        3,
        (a, R, r, k) => {
          clang(a, R, r, 0, 0.5, 1700 + k * 160, 7000, 0.18, 7);
          puff(a, R, r, 0, 0.03, 2600, 1200, 0.7, 0.8, 0.0005);
          rubble(a, R, r, 0.03, 0.25, 6, 0.35);
        },
        0.45,
      ],
      saw: [
        2,
        (a, R, r, k) => {
          for (let i = 0; i < 4; i++) {
            const up = i % 2;
            puff(a, R, r, i * 0.31, 0.27, up ? 1300 : 950, up ? 900 : 1500, 1.6, 0.8, 0.05, 1);
            for (let j = 0; j < 14; j++) puff(a, R, r, i * 0.31 + 0.02 + j * 0.016, 0.012, 2200, 1500, 1, 0.25);
          }
        },
        1.35,
      ],
      cart: [
        2,
        (a, R, r, k) => {
          for (let i = 0; i < 13; i++) {
            const t = i * 0.2 + r() * 0.06;
            thump(a, R, t, 110, 60, 0.03, 0.35 + 0.3 * r());
            wood(a, R, r, t + 0.01, 300 + r() * 260, 0.2 * r(), 0.05);
          }
          for (let j = 0; j < 3; j++)
            for (let i = 0; i < 16; i++) mode(a, R, 0.3 + j * 0.9 + i * 0.013, 620 + 40 * Math.sin(i * 0.4) + j * 30, 0.02, 0.1);
          puff(a, R, r, 0, 2.7, 300, 260, 0.5, 0.35, 0.5, 0.8);
        },
        2.9,
      ],
      creak: [
        3,
        (a, R, r, k) => {
          let t = 0.02;
          const f = 360 + k * 60;
          for (let i = 0; i < 40 && t < 0.95; i++) {
            const u = i / 40;
            modes(
              a,
              R,
              t,
              f + 110 * Math.sin(u * 3.1),
              [
                [1, 0.5, 0.03],
                [2.3, 0.35, 0.025],
                [3.8, 0.2, 0.02],
              ],
              0.8 * Math.sin(PI * u) + 0.1,
            );
            t += 0.018 + 0.012 * Math.abs(Math.sin(i * 0.7)) + 0.006 * r();
          }
        },
        1.1,
      ],
      bakebell: [
        1,
        (a, R, r) => {
          for (const t of [0, 0.23])
            modes(
              a,
              R,
              t,
              1240,
              [
                [1, 0.8, 1.1],
                [2.71, 0.35, 0.6],
                [5.1, 0.12, 0.3],
              ],
              t ? 0.6 : 0.9,
            );
        },
        1.4,
      ],
      bubble: [
        2,
        (a, R, r) => {
          for (let i = 0; i < 20; i++) {
            const f = 170 + r() * 260;
            chirp(a, R, r() * 1.8, 0.05 + 0.06 * r(), f, f * 1.8, 0.3 + 0.5 * r());
          }
        },
        2,
      ],
      // beasts
      moo: [
        2,
        (a, R, r, k) => {
          voice(a, R, r, 0, 1.5 + k * 0.2, {
            f0: 104,
            f1: 142 - k * 8,
            f2: 92,
            V0: MM,
            V1: [430, 820, 2100],
            path: (u) => Math.min(1, u * 2.2) * (1 - Math.max(0, u - 0.8) * 3),
            air: 0.18,
            tract: 0.86,
            atk: 0.2,
            rel: 0.35,
            rough: 0.12,
            q: 6,
          });
          low(a, R, 1900);
        },
        1.9,
      ],
      baa: [
        3,
        (a, R, r, k) => {
          const f = 300 + k * 45;
          voice(a, R, r, 0, 0.7 + r() * 0.2, {
            f0: f,
            f1: f * 1.05,
            f2: f * 0.86,
            V0: EH,
            V1: [640, 1650, 2700],
            air: 0.3,
            vib: 0.045,
            vr: 9.5,
            atk: 0.05,
            rel: 0.14,
            rough: 0.2,
          });
        },
        1,
      ],
      pig: [
        2,
        (a, R, r, k) => {
          for (let i = 0; i < 3 + k; i++)
            voice(a, R, r, i * 0.24 + r() * 0.05, 0.14, {
              f0: 92,
              f1: 120,
              f2: 80,
              V0: [420, 1100, 2300],
              V1: OO,
              air: 0.8,
              rough: 0.9,
              atk: 0.02,
              rel: 0.06,
            });
        },
        1.2,
      ],
      hen: [
        3,
        (a, R, r, k) => {
          const n = 3 + k;
          for (let i = 0; i < n; i++)
            voice(a, R, r, i * 0.19 + r() * 0.04, i === n - 1 && k ? 0.26 : 0.07, {
              f0: 480,
              f1: i === n - 1 && k ? 760 : 560,
              f2: 430,
              V0: [900, 1700, 3100],
              air: 0.25,
              atk: 0.008,
              rel: 0.03,
              g: 0.6 + 0.4 * r(),
              q: 4,
            });
        },
        1.3,
      ],
      cock: [
        1,
        (a, R, r) => {
          const c = (t, l, x, y, z, g) =>
            voice(a, R, r, t, l, {
              f0: x,
              f1: y,
              f2: z,
              V0: [950, 1750, 3000],
              V1: [1150, 2100, 3300],
              air: 0.16,
              atk: 0.015,
              rel: 0.05,
              g,
              q: 4,
              rough: 0.15,
            });
          c(0, 0.13, 520, 640, 600, 0.7);
          c(0.19, 0.12, 600, 720, 680, 0.8);
          c(0.36, 0.3, 720, 880, 830, 1);
          c(0.68, 0.95, 860, 920, 520, 1);
        },
        1.8,
      ],
      dog: [
        3,
        (a, R, r, k) => {
          for (let i = 0; i < [2, 3, 1][k]; i++)
            voice(a, R, r, i * (0.27 + 0.08 * r()), 0.13, {
              f0: 270 - k * 40,
              f1: 400 - k * 60,
              f2: 210,
              V0: [620, 1200, 2600],
              V1: OH,
              air: 0.5,
              atk: 0.006,
              rel: 0.07,
              rough: 0.5,
              q: 4,
            });
        },
        1.1,
      ],
      whinny: [
        1,
        (a, R, r) => {
          voice(a, R, r, 0, 1.35, { f0: 620, f1: 920, f2: 360, V0: EH, V1: OH, air: 0.35, vib: 0.09, vr: 9, atk: 0.05, rel: 0.3, rough: 0.3, q: 4 });
          puff(a, R, r, 1.25, 0.35, 700, 400, 1, 0.6, 0.03);
        },
        1.7,
      ],
      snort: [
        2,
        (a, R, r, k) => {
          puff(a, R, r, 0, 0.42, 500 + k * 100, 280, 0.9, 1, 0.04, 1.5);
          for (let i = 0; i < 9; i++) puff(a, R, r, 0.05 + i * 0.034, 0.025, 420, 300, 1.5, 0.7);
        },
        0.6,
      ],
      owl: [
        2,
        (a, R, r, k) => {
          const h = (t, l, g) => {
            chirp(a, R, t, l, k ? 395 : 372, k ? 370 : 352, g, 1.4);
            puff(a, R, r, t, l, 420, 380, 4, 0.12 * g, 0.05, 1);
          };
          h(0, 0.32, 0.8);
          h(0.62, 0.13, 0.55);
          h(0.8, 0.12, 0.6);
          h(1.0, 0.62, 1);
        },
        1.8,
      ],
      wolf: [
        1,
        (a, R, r) => {
          voice(a, R, r, 0, 3.6, {
            f0: 240,
            f1: 430,
            f2: 300,
            V0: OO,
            V1: OH,
            path: (u) => Math.sin(PI * u),
            air: 0.12,
            vib: 0.006,
            vr: 4.4,
            atk: 0.5,
            rel: 0.9,
          });
          voice(a, R, r, 1.1, 3, { f0: 260, f1: 365, f2: 240, V0: OO, V1: OO, air: 0.14, atk: 0.5, rel: 0.8, g: 0.5 });
          low(a, R, 1500);
        },
        4.3,
      ],
      raven: [
        3,
        (a, R, r, k) => {
          for (let i = 0; i < 2 + (k > 1); i++)
            voice(a, R, r, i * 0.42, 0.26 + 0.05 * k, {
              f0: 300 - k * 20,
              f1: 270,
              f2: 220,
              V0: [900, 1500, 2600],
              V1: UH,
              air: 0.6,
              rough: 0.8,
              atk: 0.02,
              rel: 0.08,
              q: 4,
            });
        },
        1.5,
      ],
      geese: [
        1,
        (a, R, r) => {
          for (let i = 0; i < 24; i++)
            voice(a, R, r, r() * 3.8, 0.13 + 0.08 * r(), {
              f0: 380 + r() * 160,
              f1: 560 + r() * 120,
              f2: 420,
              V0: [800, 1500, 2600],
              air: 0.2,
              atk: 0.02,
              rel: 0.05,
              g: 0.3 + 0.5 * r() * Math.sin((PI * i) / 24),
              q: 4,
              rough: 0.3,
            });
          low(a, R, 3000);
        },
        4.3,
      ],
      cuckoo: [
        1,
        (a, R, r) => {
          for (let i = 0; i < 4; i++) {
            const g = 0.6 + 0.13 * Math.min(i, 2);
            chirp(a, R, i * 1.12, 0.2, 672, 655, g, 1);
            chirp(a, R, i * 1.12 + 0.33, 0.34, 532, 520, g, 1);
          }
        },
        4.7,
      ],
      lark: [
        2,
        (a, R, r, k) => {
          let t = 0;
          while (t < 4.2) {
            const f = 2900 + 1500 * r(),
              n = 2 + ((r() * 6) | 0),
              d = 0.045 + 0.05 * r(),
              up = r() > 0.5 ? 1.25 : 0.8,
              g = 0.35 + 0.4 * Math.sin((PI * t) / 4.4);
            for (let i = 0; i < n && t < 4.3; i++) {
              chirp(a, R, t, d, f, f * up, g, 1.2);
              t += d * 1.12;
            }
            t += 0.02 + 0.05 * r();
          }
        },
        4.6,
      ],
      blackbird: [
        4,
        (a, R, r, k) => {
          let t = 0;
          const N = [
            [0, 0.26],
            [4, 0.2],
            [7, 0.3],
            [5, 0.18],
            [9, 0.26],
            [2, 0.3],
          ];
          for (let i = 0; i < 4 + (k % 2); i++) {
            const [s, l] = N[(i * (k + 2) + k) % 6],
              f = 1500 * 2 ** (s / 12);
            chirp(a, R, t, l, f * (r() > 0.5 ? 0.93 : 1.06), f, 0.5, 0.6, 27);
            puff(a, R, r, t, l, f, f, 9, 0.5, l * 0.3, 1);
            t += l * (0.95 + 0.3 * r());
          }
          for (let i = 0; i < 7; i++) chirp(a, R, t + i * 0.04, 0.035, 2900 + r() * 1000, 2500 + r() * 1000, 0.12);
          low(a, R, 2600);
        },
        2.1,
      ],
      robin: [
        2,
        (a, R, r, k) => {
          let t = 0;
          while (t < 1.9) {
            const f = 3400 + 1900 * r(),
              d = 0.05 + 0.1 * r();
            chirp(a, R, t, d, f, f * (0.75 + 0.5 * r()), 0.5 + 0.3 * r(), 1.3);
            t += d + 0.02 + (r() < 0.2 ? 0.16 : 0);
          }
        },
        2.3,
      ],
      sparrow: [
        4,
        (a, R, r, k) => {
          for (let i = 0, t = 0; i < 2 + k; i++) {
            chirp(a, R, t, 0.045 + 0.02 * r(), 3500 + r() * 600, 2700 + r() * 500, 0.6 + 0.3 * r(), 0.7);
            puff(a, R, r, t, 0.05, 3400, 2700, 4, 0.5, 0.01);
            t += 0.13 + 0.12 * r();
          }
          low(a, R, 3000);
        },
        1.1,
      ],
      swift: [
        2,
        (a, R, r, k) => {
          for (let q = 0; q < 3; q++) chirp(a, R, q * 0.16 + r() * 0.1, 0.75, 4700 + q * 330, 4100 + q * 260, 0.4, 1, 34);
        },
        1.3,
      ],
      rooks: [
        1,
        (a, R, r) => {
          for (let i = 0; i < 15; i++)
            voice(a, R, r, r() * 3.4, 0.2 + 0.1 * r(), {
              f0: 330 + r() * 80,
              f1: 300,
              f2: 240,
              V0: [1000, 1600, 2700],
              V1: UH,
              air: 0.6,
              rough: 0.6,
              atk: 0.02,
              rel: 0.07,
              g: 0.25 + 0.5 * r(),
              q: 4,
            });
          low(a, R, 2600);
        },
        4,
      ],
      // people
      child: [
        4,
        (a, R, r, k) => {
          const c = (t, l, x, y, z, v, g = 1) =>
            voice(a, R, r, t, l, { f0: x, f1: y, f2: z, V0: v, V1: AH, tract: 1.28, air: 0.2, atk: 0.02, rel: 0.07, vib: 0.01, g });
          if (k === 0) for (let i = 0; i < 6; i++) c(i * 0.16, 0.11, 430 + 20 * i, 540 - 14 * i, 400, EH, 0.9 - 0.1 * i);
          else if (k === 1) {
            c(0, 0.22, 380, 560, 470, EH);
            c(0.3, 0.5, 470, 640, 390, EE);
          } else if (k === 2) {
            for (let i = 0; i < 4; i++) c(i * 0.14, 0.1, 520, 600, 480, AH, 0.6 + 0.1 * i);
            c(0.62, 0.4, 440, 680, 520, AH);
          } else {
            c(0, 0.18, 420, 470, 420, OH);
            c(0.24, 0.2, 470, 520, 400, EH);
            c(0.6, 0.35, 400, 590, 480, EE);
          }
          low(a, R, 1700);
        },
        1.3,
      ],
      laugh: [
        3,
        (a, R, r, k) => {
          const f = [150, 230, 185][k];
          for (let i = 0; i < 7; i++)
            voice(a, R, r, i * 0.155, 0.12, {
              f0: f * (1.25 - 0.06 * i),
              f1: f * (1.3 - 0.06 * i),
              f2: f * (1.05 - 0.05 * i),
              V0: k === 1 ? EH : AH,
              air: 0.45,
              atk: 0.02,
              rel: 0.05,
              g: 0.95 - 0.1 * i,
              tract: k === 1 ? 1.12 : 1,
            });
        },
        1.3,
      ],
      hawker: [
        4,
        (a, R, r, k) => {
          const f = [165, 215, 140, 250][k],
            c = (t, l, x, y, v, w) =>
              voice(a, R, r, t, l, {
                f0: f * x,
                f1: f * x * 1.05,
                f2: f * y,
                V0: v,
                V1: w,
                air: 0.14,
                atk: 0.03,
                rel: 0.08,
                vib: 0.012,
                tract: k % 2 ? 1.14 : 1,
              });
          if (k % 2) {
            c(0, 0.28, 1, 1.1, EH, EE);
            c(0.32, 0.7, 1.33, 1.12, AH, OH);
          } else {
            c(0, 0.2, 1.1, 1.1, OH, AH);
            c(0.24, 0.2, 1.1, 1, EH, EE);
            c(0.5, 0.8, 1.45, 1.05, AH, AH);
          }
          low(a, R, 2100);
        },
        1.5,
      ],
      cough: [
        2,
        (a, R, r, k) => {
          for (let i = 0; i < 2 + k; i++)
            voice(a, R, r, i * 0.34 + r() * 0.05, 0.17, {
              f0: 150 - k * 20,
              f1: 125,
              f2: 95,
              V0: UH,
              V1: OH,
              air: 0.95,
              atk: 0.006,
              rel: 0.1,
              rough: 0.7,
              g: 1 - 0.2 * i,
            });
        },
        1.2,
      ],
      baby: [
        2,
        (a, R, r, k) => {
          for (let i = 0; i < 3; i++)
            voice(a, R, r, i * 0.72, 0.6, {
              f0: 430,
              f1: 560 + k * 40,
              f2: 400,
              V0: EH,
              V1: AH,
              tract: 1.45,
              air: 0.22,
              atk: 0.07,
              rel: 0.14,
              vib: 0.02,
              vr: 7,
              g: 0.8,
            });
        },
        2.3,
      ],
      sob: [
        1,
        (a, R, r) => {
          for (let i = 0; i < 4; i++)
            voice(a, R, r, i * 0.4, 0.3, {
              f0: 330 - i * 18,
              f1: 380 - i * 24,
              f2: 260,
              V0: UH,
              V1: MM,
              tract: 1.12,
              air: 0.55,
              atk: 0.05,
              rel: 0.1,
              g: 0.9 - 0.15 * i,
            });
        },
        1.8,
      ],
      // hits: each is made of a body, something hard, and a scrape or a grunt behind it
      sword: [
        6,
        (a, R, r, k) => {
          clang(a, R, r, 0, 0.62, 900 + k * 85, 8600, 0.42 + 0.05 * (k % 3), 12);
          clang(a, R, r, 0.014 + 0.012 * r(), 0.3, 2100, 9500, 0.18, 6);
          thump(a, R, 0, 210, 100, 0.022, 0.6);
          puff(a, R, r, 0, 0.016, 5200, 3000, 0.6, 0.9, 0.0004);
          puff(a, R, r, 0.02, 0.14 + 0.03 * k, 5600, 3000, 1.8, 0.24, 0.02);
        },
        0.75,
      ],
      shield: [
        6,
        (a, R, r, k) => {
          wood(a, R, r, 0, 175 + k * 17, 1, 0.1);
          thump(a, R, 0, 175, 68, 0.045, 1);
          puff(a, R, r, 0, 0.05, 1700, 500, 0.6, 0.9, 0.0006);
          modes(
            a,
            R,
            0.001,
            640 + k * 40,
            [
              [1, 0.22, 0.12],
              [2.4, 0.14, 0.08],
              [3.7, 0.1, 0.06],
            ],
            0.8,
          );
          rattle(a, R, r, 0.02, 0.1, 5, 1500, 3600, 0.08);
        },
        0.36,
      ],
      mail: [
        5,
        (a, R, r, k) => {
          clang(a, R, r, 0, 0.4, 520 + k * 45, 3600, 0.11, 8);
          thump(a, R, 0, 150, 62, 0.05, 0.9);
          puff(a, R, r, 0, 0.05, 1300, 420, 0.7, 0.9, 0.0008);
          rattle(a, R, r, 0.006, 0.17, 26, 2600, 7400, 0.16, 0.008);
        },
        0.36,
      ],
      flesh: [
        5,
        (a, R, r, k) => {
          thump(a, R, 0, 130 - k * 4, 52, 0.055, 1.1);
          puff(a, R, r, 0, 0.09, 650, 190, 0.8, 1.2, 0.001);
          puff(a, R, r, 0.012, 0.08, 2100, 900, 0.9, 0.25, 0.006);
        },
        0.32,
      ],
      spear: [
        4,
        (a, R, r, k) => {
          puff(a, R, r, 0, 0.09, 1100, 2600, 1, 0.4, 0.04);
          wood(a, R, r, 0.05, 520 + k * 50, 0.5, 0.05);
          thump(a, R, 0.055, 140, 58, 0.045, 1);
          puff(a, R, r, 0.055, 0.07, 900, 300, 0.8, 0.9, 0.001);
          rattle(a, R, r, 0.06, 0.1, 9, 2400, 5200, 0.09, 0.007);
        },
        0.42,
      ],
      axe: [
        4,
        (a, R, r, k) => {
          thump(a, R, 0, 160, 58, 0.06, 1);
          wood(a, R, r, 0, 205 + k * 18, 0.8, 0.13);
          clang(a, R, r, 0, 0.24, 700, 3000, 0.12, 5);
          puff(a, R, r, 0, 0.05, 1900, 500, 0.6, 1, 0.0005);
          rattle(a, R, r, 0.03, 0.16, 6, 500, 1500, 0.13);
        },
        0.45,
      ],
      arrow: [
        6,
        (a, R, r, k) => {
          string(a, R, r, 0, 0.16, 128 + k * 9, 0.09, 0.8, 0.5, 0.4);
          wood(a, R, r, 0, 480 + k * 40, 0.3, 0.03);
          puff(a, R, r, 0.012, 0.32, 3300 - k * 160, 1300, 1.4, 0.42, 0.03, 1.6);
        },
        0.42,
      ],
      thud: [
        5,
        (a, R, r, k) => {
          wood(a, R, r, 0, 330 + k * 42, 0.8, 0.05);
          thump(a, R, 0, 190, 95, 0.022, 0.7);
          puff(a, R, r, 0, 0.03, 2200, 800, 0.6, 0.9, 0.0005);
          for (let i = 0; i < 6; i++) mode(a, R, 0.012 + i * 0.021, 118 + k * 8, 0.03, 0.22 * (1 - i / 7));
        },
        0.3,
      ],
      xbow: [
        4,
        (a, R, r, k) => {
          wood(a, R, r, 0, 270 + k * 30, 0.9, 0.05);
          string(a, R, r, 0, 0.2, 96 + k * 6, 0.1, 0.8, 0.35, 0.5);
          clang(a, R, r, 0, 0.22, 1500, 5200, 0.08, 5);
          puff(a, R, r, 0.02, 0.24, 2700, 1300, 1.4, 0.36, 0.02, 1.6);
        },
        0.42,
      ],
      bolt: [
        3,
        (a, R, r, k) => {
          thump(a, R, 0, 150, 54, 0.07, 1.1);
          wood(a, R, r, 0, 150 + k * 14, 0.9, 0.16);
          string(a, R, r, 0, 0.5, 61 + k * 3, 0.3, 0.7, 0.5, 0.4);
          puff(a, R, r, 0.03, 0.5, 1900, 600, 1.2, 0.5, 0.04, 1.5);
        },
        0.75,
      ],
      sling: [
        2,
        (a, R, r, k) => {
          for (let i = 0; i < 9; i++) wood(a, R, r, i * 0.035 + r() * 0.01, 220 + r() * 160, 0.2 + 0.05 * i, 0.06);
          thump(a, R, 0.36, 130, 44, 0.12, 1.1);
          wood(a, R, r, 0.36, 128, 1, 0.22);
          puff(a, R, r, 0.3, 0.7, 350, 1000, 0.9, 0.7, 0.12, 1.5);
        },
        1.3,
      ],
      stone: [
        4,
        (a, R, r, k) => {
          thump(a, R, 0, 135, 50, 0.075, 1);
          puff(a, R, r, 0, 0.12, 1500, 380, 0.6, 1.2, 0.0008);
          modes(
            a,
            R,
            0,
            410 + k * 35,
            [
              [1, 0.3, 0.08],
              [1.9, 0.22, 0.06],
              [3.1, 0.18, 0.05],
            ],
            1,
          );
          rubble(a, R, r, 0.05, 0.55, 13, 0.42);
        },
        0.85,
      ],
      boulder: [
        3,
        (a, R, r, k) => {
          thump(a, R, 0, 100, 33, 0.22, 1.3);
          thump(a, R, 0.012, 170, 64, 0.07, 0.8);
          puff(a, R, r, 0, 0.5, 1300, 140, 0.5, 1.6, 0.001);
          rubble(a, R, r, 0.05, 1.35, 34, 0.55);
        },
        2.1,
      ],
      ram: [
        4,
        (a, R, r, k) => {
          thump(a, R, 0, 105, 41 + k, 0.17, 1.3);
          wood(a, R, r, 0, 96 + k * 5, 1, 0.3);
          wood(a, R, r, 0.004, 235 + k * 16, 0.5, 0.14);
          puff(a, R, r, 0, 0.12, 800, 220, 0.6, 1.1, 0.001);
          clang(a, R, r, 0.03, 0.14, 420, 2400, 0.25, 6);
          rattle(a, R, r, 0.06, 0.35, 10, 300, 1100, 0.14, 0.02);
        },
        1.1,
      ],
      // the great events: a crack, the fall, the ground, dust and small stones running after
      crash: [
        2,
        (a, R, r, k) => {
          puff(a, R, r, 0, 0.12, 1500, 500, 0.5, 0.8, 0.002);
          thump(a, R, 0, 110, 38, 0.2, 1);
          puff(a, R, r, 0.05, 2.6, 420, 110, 0.5, 1.5, 0.25, 1.3);
          for (let i = 0; i < 6; i++) {
            const t = 0.18 + i * 0.17 + r() * 0.08;
            thump(a, R, t, 100, 30 + r() * 8, 0.24, 1.2 - 0.08 * i);
            puff(a, R, r, t, 0.35, 1500, 240, 0.5, 1 - 0.08 * i, 0.002);
          }
          rubble(a, R, r, 0.15, 3.1, 70, 0.34);
          puff(a, R, r, 0.6, 3, 700, 240, 0.4, 0.2, 0.7, 1.2);
          low(a, R, 2300);
        },
        4.1,
      ],
      gatefall: [
        2,
        (a, R, r, k) => {
          for (let i = 0; i < 9; i++) wood(a, R, r, i * 0.026 + r() * 0.02, 300 + r() * 700, 0.6, 0.07);
          clang(a, R, r, 0.05, 0.4, 300, 3400, 0.9, 12);
          thump(a, R, 0.1, 115, 40, 0.2, 1.1);
          for (let i = 0; i < 14; i++) wood(a, R, r, 0.15 + r() * 0.6, 150 + r() * 380, 0.55 * (1 - i / 18), 0.12);
          thump(a, R, 0.62, 92, 30, 0.32, 1.5);
          puff(a, R, r, 0.62, 0.6, 1200, 160, 0.5, 1.4, 0.002);
          wood(a, R, r, 0.62, 82, 1.1, 0.42);
          clang(a, R, r, 0.64, 0.3, 240, 2100, 0.7, 9);
          rattle(a, R, r, 0.7, 1.4, 46, 350, 2200, 0.2, 0.03);
          rubble(a, R, r, 0.75, 1.6, 30, 0.35);
        },
        3.1,
      ],
      splinter: [
        2,
        (a, R, r, k) => {
          for (let i = 0; i < 16; i++) wood(a, R, r, (i / 16) ** 1.7 * 0.6, 260 + r() * 900, 0.7 * (1 - i / 20), 0.06);
          thump(a, R, 0.05, 130, 48, 0.11, 1);
          puff(a, R, r, 0, 0.35, 1700, 350, 0.5, 1, 0.002);
          rattle(a, R, r, 0.1, 0.9, 24, 400, 1700, 0.2, 0.02);
        },
        1.5,
      ],
      ladder: [
        2,
        (a, R, r, k) => {
          wood(a, R, r, 0, 190 + k * 20, 0.9, 0.14);
          wood(a, R, r, 0.09, 260, 0.6, 0.1);
          thump(a, R, 0, 140, 60, 0.05, 0.7);
          rattle(a, R, r, 0.05, 0.4, 9, 300, 900, 0.2, 0.03);
        },
        0.75,
      ],
      splash: [
        2,
        (a, R, r, k) => {
          thump(a, R, 0, 160, 60, 0.05, 0.6);
          puff(a, R, r, 0, 0.6, 600, 1700, 0.6, 1, 0.02);
          for (let i = 0; i < 14; i++) {
            const f = 380 + r() * 500;
            chirp(a, R, 0.06 + r() * 0.6, 0.05 + 0.05 * r(), f, f * 1.7, 0.18 + 0.16 * r());
          }
        },
        1,
      ],
      whoosh: [
        2,
        (a, R, r, k) => {
          puff(a, R, r, 0, 1.4, 260, 1000, 0.5, 1.3, 0.12);
          puff(a, R, r, 0.03, 1.5, 110, 170, 0.6, 1.5, 0.15);
          for (let i = 0; i < 26; i++) puff(a, R, r, 0.15 + r() * 1.2, 0.01 + 0.02 * r(), 1500 + r() * 2600, 1200, 0.6, 0.5 * r());
        },
        1.8,
      ],
      oil: [
        2,
        (a, R, r, k) => {
          puff(a, R, r, 0, 0.8, 380, 900, 0.7, 0.7, 0.14);
          puff(a, R, r, 0.4, 2.1, 5200, 2600, 0.5, 0.9, 0.08, 1.4);
          for (let i = 0; i < 60; i++) puff(a, R, r, 0.45 + r() ** 1.6 * 1.9, 0.006 + 0.02 * r(), 2200 + r() * 3600, 1500, 0.6, 0.6 * r());
        },
        2.7,
      ],
      // men
      cry: [
        8,
        (a, R, r, k) => {
          const f = [128, 150, 172, 140, 196, 118, 162, 185][k],
            V = [AH, UH, EH, OH, AH, UH, AH, EH][k];
          voice(a, R, r, 0, 0.22 + 0.05 * (k % 4) + (k > 5 ? 0.35 : 0), {
            f0: f * 1.05,
            f1: f * (k > 5 ? 1.75 : 1.4),
            f2: f * (k % 2 ? 0.7 : 0.95),
            V0: V,
            V1: k % 3 ? UH : OH,
            air: 0.45,
            atk: 0.012,
            rel: 0.1,
            rough: 0.3,
            q: 5,
          });
          low(a, R, 1900);
        },
        0.8,
      ],
      grunt: [
        6,
        (a, R, r, k) => {
          const f = [96, 112, 104, 128, 90, 120][k];
          voice(a, R, r, 0, 0.11 + 0.03 * (k % 3), {
            f0: f * 1.2,
            f1: f * 1.35,
            f2: f * 0.85,
            V0: UH,
            V1: k % 2 ? OH : EH,
            air: 0.6,
            atk: 0.008,
            rel: 0.06,
            rough: 0.3,
            q: 5,
          });
          low(a, R, 1300);
        },
        0.3,
      ],
      shout: [
        3,
        (a, R, r, k) => {
          for (let v = 0; v < 16; v++) {
            const f = 105 + r() * 110;
            voice(a, R, r, r() * 0.2, 0.6 + r() * 0.5, {
              f0: f,
              f1: f * (1.35 + 0.3 * r()),
              f2: f * 0.9,
              V0: r() > 0.4 ? AH : OH,
              V1: AH,
              air: 0.3,
              atk: 0.05,
              rel: 0.25,
              rough: 0.4,
              tract: 0.94 + 0.14 * r(),
              g: 0.35 + 0.2 * r(),
              q: 5,
            });
          }
        },
        1.6,
      ],
      cheer: [
        2,
        (a, R, r, k) => {
          for (let v = 0; v < 26; v++) {
            const f = 115 + r() * 150,
              t = r() * 0.5 + (v % 2) * 0.75;
            voice(a, R, r, t, 0.7 + r() * 0.7, {
              f0: f,
              f1: f * (1.6 + 0.3 * r()),
              f2: f * (1.2 + 0.3 * r()),
              V0: r() > 0.6 ? EH : AH,
              V1: r() > 0.5 ? AH : EE,
              air: 0.25,
              atk: 0.08,
              rel: 0.35,
              rough: 0.25,
              tract: 0.94 + 0.2 * r(),
              g: 0.26 + 0.16 * r(),
              q: 5,
            });
          }
          for (let i = 0; i < 30; i++) wood(a, R, r, 0.5 + r() * 1.9, 300 + r() * 500, 0.05, 0.05);
        },
        3.1,
      ],
      panic: [
        2,
        (a, R, r, k) => {
          for (let v = 0; v < 17; v++) {
            const f = 130 + r() * 130;
            voice(a, R, r, r() * 1.3, 0.25 + r() * 0.4, {
              f0: f * 1.3,
              f1: f * 1.6,
              f2: f * 0.8,
              V0: r() > 0.5 ? AH : EH,
              V1: UH,
              air: 0.5,
              atk: 0.02,
              rel: 0.12,
              rough: 0.5,
              g: 0.35 + 0.2 * r(),
              q: 5,
            });
          }
          for (let i = 0; i < 34; i++) {
            const t = r() * 1.9;
            puff(a, R, r, t, 0.07, 500, 240, 0.7, 0.3);
          }
          rattle(a, R, r, 0, 1.9, 40, 2400, 6000, 0.06, 0.008);
        },
        2.4,
      ],
      hoof: [
        4,
        (a, R, r, k) => {
          const g = 0.105 + 0.008 * k;
          for (let q = 0; q < 3; q++)
            for (const [t, v] of [
              [0, 0.7],
              [1, 0.85],
              [1.9, 1],
            ]) {
              const at = q * g * 3.7 + t * g;
              thump(a, R, at, 190 + r() * 40, 82, 0.03, v * 0.9);
              wood(a, R, r, at, 410 + r() * 90, 0.3 * v, 0.03);
              puff(a, R, r, at, 0.05, 900, 300, 0.7, 0.5 * v);
            }
        },
        1.5,
      ],
      feet: [
        3,
        (a, R, r, k) => {
          for (let i = 0; i < 44; i++) {
            const t = (i % 2) * 0.56 + 0.06 * r() + 0.01;
            puff(a, R, r, t, 0.09, 420 + r() * 420, 200, 0.8, 0.45 * (0.5 + r() * 0.5));
            if (r() < 0.4) thump(a, R, t, 120, 64, 0.02, 0.22);
          }
          rattle(a, R, r, 0.02, 0.18, 10, 2600, 5600, 0.05, 0.007);
          rattle(a, R, r, 0.58, 0.18, 10, 2600, 5600, 0.05, 0.007);
        },
        1.25,
      ],
      fall: [
        3,
        (a, R, r, k) => {
          thump(a, R, 0, 120, 48, 0.07, 1);
          puff(a, R, r, 0, 0.16, 500, 160, 0.7, 1);
          rattle(a, R, r, 0.01, 0.3, 16, 1800, 5200, 0.13, 0.01);
          wood(a, R, r, 0.12, 300, 0.2, 0.06);
        },
        0.6,
      ],
      // bells and horns that mean something. attack: up a fifth (the first two notes of the theme). danger: one hard note, three times, and a sour one. retreat: down, and down. won: the theme, bright. lost: it falls apart
      bell: [
        1,
        (a, R, r) => {
          modes(
            a,
            R,
            0,
            440,
            [
              [0.5, 0.45, 5],
              [1, 0.8, 3.4],
              [1.005, 0.3, 3.2],
              [1.2, 0.5, 2.7],
              [1.5, 0.2, 1.8],
              [2, 0.7, 2],
              [2.01, 0.25, 1.9],
              [2.66, 0.16, 1],
              [3.01, 0.22, 0.9],
              [4.05, 0.12, 0.6],
            ],
            0.32,
          );
          puff(a, R, r, 0, 0.014, 3400, 2200, 0.6, 0.22, 0.0005);
        },
        4.6,
      ],
      alarm: [
        1,
        (a, R, r) => {
          for (let i = 0; i < 9; i++)
            modes(
              a,
              R,
              i * 0.4 + (i % 2) * 0.035,
              523,
              [
                [0.5, 0.3, 2.2],
                [1, 0.8, 1.7],
                [1.19, 0.5, 1.4],
                [2, 0.7, 1],
                [2.74, 0.35, 0.6],
                [4.1, 0.2, 0.4],
              ],
              (i % 2 ? 0.6 : 0.85) * (i > 6 ? 0.7 : 1) * 0.6,
            );
        },
        5.4,
      ],
      horn_near: [
        1,
        (a, R, r) => {
          for (const d of [0, 0.45]) {
            horn(a, R, r, 0, 0.62, pitch(50) + d, 0.62, 0.85, { atk: 0.09 });
            horn(a, R, r, 0.6, 1.95, pitch(57) + d, 0.72, 0.95, { rel: 0.8, atk: 0.09 });
          }
          horn(a, R, r, 0.62, 1.9, pitch(45), 0.4, 1, { rel: 0.3 });
        },
        2.7,
      ],
      horn_far: [
        1,
        (a, R, r) => {
          horn(a, R, r, 0, 0.7, pitch(50), 0.7, 0.8);
          horn(a, R, r, 0.68, 2, pitch(57), 0.8, 0.8, { rel: 0.5 });
          low(a, R, 1100);
        },
        2.9,
      ],
      danger: [
        1,
        (a, R, r) => {
          for (let i = 0; i < 3; i++) for (const d of [0, 0.6]) horn(a, R, r, i * 0.3, 0.22, pitch(50) + d, 0.7, 1, { atk: 0.04, rel: 0.07 });
          for (const d of [0, 0.6]) {
            horn(a, R, r, 0.9, 1.5, pitch(50) + d, 0.6, 1, { rel: 0.6 });
            horn(a, R, r, 0.94, 1.46, pitch(56) + d, 0.45, 1, { rel: 0.6 });
          }
        },
        2.6,
      ],
      retreat: [
        1,
        (a, R, r) => {
          for (const [t, l, m] of [
            [0, 0.5, 57],
            [0.5, 0.5, 53],
            [1, 0.5, 57],
            [1.5, 1.6, 50],
          ]) {
            horn(a, R, r, t, l, pitch(m), 0.7, 1.2, { rel: l > 1 ? 0.6 : 0.1 });
            horn(a, R, r, t + 0.01, l, pitch(m - 12), 0.3, 0.8, { rel: l > 1 ? 0.6 : 0.1 });
          }
        },
        3.3,
      ],
      horn_raid: [
        1,
        (a, R, r) => {
          for (const d of [0, 0.7]) {
            horn(a, R, r, 0, 0.4, pitch(45) + d, 0.7, 1.1);
            horn(a, R, r, 0.38, 1.7, pitch(51) + d, 0.75, 1.1, { rel: 0.7, scoop: 0.1 });
          }
          horn(a, R, r, 0.4, 1.65, pitch(39), 0.5, 1.3, { rel: 0.3 });
        },
        2.4,
      ],
      horn_win: [
        1,
        (a, R, r) => {
          for (const [t, l, m] of [
            [0, 0.3, 62],
            [0.3, 0.75, 69],
            [1.05, 0.28, 67],
            [1.33, 0.28, 66],
            [1.61, 0.3, 64],
            [1.95, 1.9, 66],
          ]) {
            horn(a, R, r, t, l, pitch(m), 0.55, 0.85, { rel: l > 1 ? 1.1 : 0.1, atk: 0.06 });
            horn(a, R, r, t + 0.008, l, pitch(m - (m === 66 && l > 1 ? 4 : m === 69 ? 7 : 5)), 0.3, 0.75, { rel: l > 1 ? 1.1 : 0.1, atk: 0.07 });
          }
          horn(a, R, r, 1.95, 1.9, pitch(50), 0.35, 0.7, { rel: 1.1 });
          for (const t of [0, 0.3, 1.95]) thump(a, R, t, 120, 48, 0.16, 0.5);
        },
        4.1,
      ],
      horn_lose: [
        1,
        (a, R, r) => {
          for (const [t, l, m] of [
            [0, 0.5, 50],
            [0.5, 1.1, 57],
            [1.7, 0.8, 55],
            [2.6, 2, 52],
          ]) {
            horn(a, R, r, t, l, pitch(m), 0.6, 0.8, { rel: l > 0.9 ? 0.5 : 0.1 });
          }
          horn(a, R, r, 2.62, 2, pitch(40), 0.5, 0.7, { rel: 0.8 });
        },
        4.9,
      ],
      // a knife in the dark: a breath, a low string that is struck, a bell far off
      murder: [
        1,
        (a, R, r) => {
          puff(a, R, r, 0, 0.5, 500, 2600, 1.4, 0.35, 0.35, 1);
          thump(a, R, 0.5, 90, 37, 0.4, 1.1);
          for (const m of [38, 39, 45]) string(a, R, r, 0.5, 3.4, pitch(m), 4, 0.6, 0.3, 0.08);
          modes(
            a,
            R,
            0.52,
            147,
            [
              [0.5, 0.4, 4],
              [1, 0.4, 3],
              [1.19, 0.4, 2.6],
              [2, 0.25, 1.6],
            ],
            0.4,
          );
          voice(a, R, r, 0.56, 0.5, { f0: 170, f1: 190, f2: 95, V0: UH, air: 0.9, atk: 0.02, rel: 0.3, g: 0.35 });
          low(a, R, 4200);
        },
        4.6,
      ],
      thunder: [
        3,
        (a, R, r, k) => {
          if (k === 0) puff(a, R, r, 0, 0.3, 2600, 500, 0.5, 0.8, 0.002);
          for (let i = 0; i < 9; i++) {
            const t = (k ? 0.2 : 0.02) + i * 0.34 * (0.6 + 0.8 * r());
            puff(a, R, r, t, 1.6 + r(), 190 + r() * 110, 55, 0.6, 1.3 * (1 - i / 12), 0.12 + 0.1 * r(), 1.6);
          }
          thump(a, R, 0.05, 60, 30, 0.5, 0.8);
          low(a, R, k ? 420 : 900);
        },
        5.4,
      ],
      gust: [
        3,
        (a, R, r, k) => {
          const f = 300 + k * 110;
          puff(a, R, r, 0, 3.4, f, f * 1.7, 3.5, 1, 1.3, 1.2);
          puff(a, R, r, 0.4, 3, f * 2.1, f * 2.9, 5, 0.4, 1.2, 1.3);
        },
        3.8,
      ],
    };

  // ---------- sounds that go on: name -> seconds, hertz, how
  const talk = (a, R, r, n, span, o = {}) => {
    for (let v = 0; v < n; v++) {
      const man = r() < (o.men ?? 0.6),
        f = (man ? 95 + r() * 60 : 180 + r() * 80) * (o.up ?? 1),
        t = r() * span,
        l = 0.35 + r() * 1.1;
      voice(a, R, r, t, l, {
        f0: f * 1.1,
        f1: f * (1.05 + 0.25 * r()),
        f2: f * 0.85,
        V0: [AH, OH, EH, EE, UH][(r() * 5) | 0],
        V1: [OH, AH, EE, UH, EH][(r() * 5) | 0],
        path: (u) => 0.5 + 0.5 * Math.sin(u * l * 24 + v),
        air: 0.22,
        atk: 0.05,
        rel: 0.12,
        syll: 3.4 + r() * 2,
        tract: man ? 0.96 + 0.08 * r() : 1.12 + 0.08 * r(),
        g: (o.g ?? 0.3) * (0.35 + 0.65 * r()),
        q: 5,
      });
    }
  };
  const hush = (a, R, r, f, g = 1) => {
    let y = 0;
    for (let i = 0; i < a.length; i++) a[i] += (r() * 2 - 1) * g;
    low(a, R, f, true);
  };
  const sway = (a, k) => {
    const n = a.length;
    for (let i = 0; i < n; i++) {
      const t = (PI2 * i) / n;
      let e = 0;
      for (const [m, p, v] of k) e += v * Math.sin(m * t + p);
      a[i] *= Math.max(0.05, 1 + e);
    }
  };
  const LOOPS = {
    wind: [
      14,
      16000,
      function* (a, R, r) {
        hush(a, R, r, 420);
        low(a, R, 520, true);
        high(a, R, 60, true);
        sway(a, [
          [2, 0, 0.3],
          [3, 1.1, 0.25],
          [7, 2.2, 0.16],
        ]);
      },
    ],
    howl: [
      13,
      16000,
      function* (a, R, r) {
        hush(a, R, r, 900);
        const n = a.length,
          o = new Float32Array(n);
        for (const [f, m, p, g] of [
          [430, 2, 0, 1],
          [610, 3, 1, 0.7],
          [840, 5, 2, 0.45],
        ]) {
          let s1 = 0,
            s2 = 0;
          for (let q = 0; q < 2; q++)
            for (let i = 0; i < n; i++) {
              const t = (PI2 * i) / n,
                w = Math.tan((PI * f * (1 + 0.16 * Math.sin(m * t + p) + 0.05 * Math.sin(m * 4 * t))) / R),
                k = 1 / 16,
                a1 = 1 / (1 + w * (w + k)),
                v3 = a[i] - s2,
                v1 = a1 * s1 + w * a1 * v3,
                v2 = s2 + w * a1 * s1 + w * w * a1 * v3;
              s1 = 2 * v1 - s1;
              s2 = 2 * v2 - s2;
              if (q) o[i] += v1 * k * g * (0.45 + 0.55 * Math.sin(m * t + p + 0.6));
            }
          yield;
        }
        for (let i = 0; i < n; i++) a[i] = o[i] * 5 + a[i] * 0.1;
      },
    ],
    leaves: [
      11,
      32000,
      function* (a, R, r) {
        hush(a, R, r, 6500);
        high(a, R, 1300, true);
        yield;
        sway(a, [
          [2, 0, 0.35],
          [3, 1.7, 0.3],
          [5, 0.4, 0.2],
          [11, 2, 0.12],
        ]);
      },
    ],
    river: [
      9,
      24000,
      function* (a, R, r) {
        hush(a, R, r, 1500, 0.7);
        high(a, R, 240, true);
        yield;
        const s = a.length / R;
        for (let i = 0; i < 420; i++) {
          const f = 330 + r() * 900;
          chirp(a, R, r() * s, 0.03 + 0.06 * r(), f, f * (1.2 + 0.6 * r()), 0.05 + 0.13 * r());
          if (i % 60 === 0) yield;
        }
        sway(a, [
          [2, 0, 0.1],
          [5, 1, 0.08],
        ]);
      },
    ],
    rain: [
      8,
      32000,
      function* (a, R, r) {
        hush(a, R, r, 8000, 0.55);
        high(a, R, 1100, true);
        yield;
        const s = a.length / R;
        for (let i = 0; i < 900; i++) {
          puff(a, R, r, r() * s, 0.004 + 0.01 * r(), 2600 + r() * 4200, 2000, 0.8, 0.5 * r() ** 2, 0.0006);
          if (i % 90 === 0) yield;
        }
        sway(a, [
          [2, 0, 0.08],
          [3, 1, 0.07],
        ]);
      },
    ],
    // rain that runs from thatch and shingle: lower, with drops that fall into barrels
    roofs: [
      9,
      24000,
      function* (a, R, r) {
        hush(a, R, r, 2300, 0.6);
        high(a, R, 300, true);
        yield;
        const s = a.length / R;
        for (let i = 0; i < 520; i++) {
          puff(a, R, r, r() * s, 0.008 + 0.02 * r(), 700 + r() * 1500, 500, 1.1, 0.5 * r() ** 2, 0.0008);
          if (i % 80 === 0) yield;
        }
        for (let i = 0; i < 34; i++) {
          const f = 520 + r() * 700,
            t = r() * s;
          chirp(a, R, t, 0.07, f, f * 1.5, 0.2 * (0.4 + 0.6 * r()));
          mode(a, R, t, f * 0.8, 0.12, 0.07);
        }
      },
    ],
    fire: [
      7,
      32000,
      function* (a, R, r) {
        hush(a, R, r, 420, 0.8);
        const s = a.length / R;
        yield;
        for (let i = 0; i < 230; i++) {
          puff(a, R, r, r() * s, 0.003 + 0.02 * r(), 900 + r() * 4200, 900, 0.7, 1.1 * r() ** 2, 0.0005);
          if (i % 50 === 0) yield;
        }
        sway(a, [
          [5, 0, 0.14],
          [9, 1, 0.12],
        ]);
      },
    ],
    crickets: [
      8,
      32000,
      function* (a, R, r) {
        const s = a.length / R;
        for (let c = 0; c < 6; c++) {
          const f = 3900 + c * 230 + r() * 90,
            n = Math.round(s / (0.52 + 0.08 * c));
          for (let q = 0; q < n; q++)
            for (let i = 0; i < 3; i++) chirp(a, R, ((q + c * 0.13) * s) / n + i * 0.036, 0.026, f, f * 0.99, 0.3 - 0.035 * c);
          yield;
        }
      },
    ],
    frogs: [
      10,
      24000,
      function* (a, R, r) {
        const s = a.length / R;
        for (let c = 0; c < 5; c++) {
          const f = 190 + c * 47;
          let t = r();
          while (t < s - 1) {
            const n = 2 + ((r() * 4) | 0);
            for (let i = 0; i < n; i++)
              voice(a, R, r, t + i * 0.21, 0.13, {
                f0: f,
                f1: f * 1.12,
                f2: f * 0.95,
                V0: [700, 1500, 2600],
                V1: OH,
                air: 0.2,
                rough: 0.7,
                atk: 0.02,
                rel: 0.05,
                g: 0.5 - 0.07 * c,
                q: 4,
              });
            t += n * 0.21 + 0.7 + r() * 2.2;
          }
          yield;
        }
      },
    ],
    // people at market: talk, baskets, a stall being knocked together
    market: [
      14,
      24000,
      function* (a, R, r) {
        const s = a.length / R;
        for (let i = 0; i < 9; i++) {
          talk(a, R, r, 9, s, { g: 0.3 });
          yield;
        }
        for (let i = 0; i < 26; i++) {
          wood(a, R, r, r() * s, 240 + r() * 500, 0.12 * r(), 0.06);
          if (i % 5 === 0) mode(a, R, r() * s, 2800 + r() * 1500, 0.2, 0.04);
        }
        low(a, R, 4200, true);
      },
    ],
    // the few who are left, or who are up early: single low voices with gaps
    few: [
      13,
      24000,
      function* (a, R, r) {
        const s = a.length / R;
        talk(a, R, r, 13, s, { g: 0.34, up: 0.92 });
        yield;
        for (let i = 0; i < 16; i++) puff(a, R, r, r() * s, 0.1, 480, 240, 0.8, 0.2 * r());
        low(a, R, 3000, true);
      },
    ],
    tavern: [
      13,
      24000,
      function* (a, R, r) {
        const s = a.length / R;
        for (let i = 0; i < 5; i++) {
          talk(a, R, r, 10, s, { men: 0.8, g: 0.34, up: 1.12 });
          yield;
        }
        for (let q = 0; q < 5; q++) {
          const t = r() * s,
            f = 130 + r() * 90;
          for (let i = 0; i < 6; i++)
            voice(a, R, r, t + i * 0.15, 0.11, {
              f0: f * (1.3 - 0.05 * i),
              f1: f * 1.3,
              f2: f,
              V0: AH,
              air: 0.4,
              atk: 0.02,
              rel: 0.05,
              g: 0.4 - 0.04 * i,
            });
        }
        for (let i = 0; i < 13; i++) {
          const t = r() * s;
          wood(a, R, r, t, 520 + r() * 300, 0.28 * r(), 0.04);
          mode(a, R, t, 1900 + r() * 900, 0.09, 0.06);
        }
        for (let i = 0; i < 26; i++) thump(a, R, (i * s) / 26, 105, 62, 0.035, i % 4 === 0 ? 0.34 : 0.2);
        low(a, R, 2300, true);
      },
    ],
    // a mill: the wheel comes round every 3.2 seconds, water, wood and stone
    mill: [
      9.6,
      24000,
      function* (a, R, r) {
        hush(a, R, r, 900, 0.42);
        high(a, R, 130, true);
        const n = a.length,
          s = n / R;
        for (let i = 0; i < n; i++) a[i] *= 1 + 0.42 * Math.sin((PI2 * 24 * i) / n);
        yield;
        for (let w = 0; w < 3; w++)
          for (let i = 0; i < 8; i++) {
            const t = w * 3.2 + i * 0.4;
            thump(a, R, t, 96, 58, 0.045, 0.34);
            wood(a, R, r, t + 0.02, 180 + 20 * (i % 3), 0.24, 0.08);
            if (i === 2 || i === 6) for (let j = 0; j < 12; j++) mode(a, R, t + 0.1 + j * 0.016, 470 + 60 * Math.sin(j * 0.3), 0.022, 0.06);
          }
        puff(a, R, r, 0, s, 170, 175, 1.2, 0);
      },
    ],
    bees: [
      7,
      24000,
      function* (a, R, r) {
        const n = a.length,
          s = n / R;
        for (let b = 0; b < 7; b++) {
          const f = Math.round((190 + r() * 70) * s) / s,
            m = 1 + ((r() * 3) | 0),
            p = r() * 6,
            d = 0.012;
          let ph = 0;
          for (let i = 0; i < n; i++) {
            const t = (PI2 * i) / n;
            ph += (f * (1 + d * Math.sin(m * 3 * t + p))) / R;
            const x = (ph % 1) * 2 - 1;
            a[i] += x * 0.2 * Math.max(0, Math.sin(m * t + p)) ** 2;
          }
          yield;
        }
        low(a, R, 1600, true);
        high(a, R, 150, true);
      },
    ],
    // a fight heard from outside it: the breath and shout of many, and the din of what they hold
    roar: [
      11,
      24000,
      function* (a, R, r) {
        hush(a, R, r, 700, 0.1);
        const s = a.length / R;
        for (let v = 0; v < 110; v++) {
          const f = 95 + r() * 120,
            l = 0.4 + r() * 1.2;
          voice(a, R, r, r() * s, l, {
            f0: f,
            f1: f * (1.2 + 0.5 * r()),
            f2: f * 0.85,
            V0: r() > 0.5 ? AH : OH,
            V1: r() > 0.5 ? UH : AH,
            air: 0.4,
            atk: 0.1,
            rel: 0.25,
            rough: 0.5,
            tract: 0.92 + 0.16 * r(),
            g: 0.12 + 0.2 * r(),
            q: 4,
          });
          if (v % 11 === 0) yield;
        }
        low(a, R, 2600, true);
      },
    ],
    fray: [
      9,
      32000,
      function* (a, R, r) {
        const s = a.length / R;
        for (let i = 0; i < 150; i++) {
          const t = r() * s,
            k = r(),
            g = 0.12 + 0.3 * r() ** 2;
          if (k < 0.4) clang(a, R, r, t, g, 900 + r() * 600, 7000, 0.22, 7);
          else if (k < 0.75) {
            wood(a, R, r, t, 170 + r() * 150, g * 1.2, 0.08);
            thump(a, R, t, 150, 70, 0.04, g);
          } else {
            thump(a, R, t, 120, 55, 0.05, g * 1.3);
            rattle(a, R, r, t, 0.1, 8, 2500, 6000, g * 0.3, 0.007);
          }
          if (i % 15 === 0) yield;
        }
        low(a, R, 5200, true);
      },
    ],
    // many feet, some hooves, leather and iron: an army on the road
    column: [
      8.96,
      24000,
      function* (a, R, r) {
        const s = a.length / R;
        for (let i = 0; i < 16; i++) {
          const t = i * 0.56;
          for (let j = 0; j < 22; j++) {
            puff(a, R, r, t + 0.07 * r() + 0.01, 0.09, 360 + r() * 380, 180, 0.8, 0.3 * (0.4 + 0.6 * r()));
          }
          thump(a, R, t + 0.03, 95, 55, 0.03, 0.45);
          rattle(a, R, r, t, 0.3, 9, 2200, 5200, 0.05, 0.007);
          if (i % 4 === 0) yield;
        }
        for (let i = 0; i < 9; i++) wood(a, R, r, r() * s, 300 + r() * 300, 0.1, 0.06);
      },
    ],
  };

  // A nearer throat than voice(): the folds open and close (no saw), five resonances as narrow as in a head, breath only while they are open, no two beats alike
  function throat(a, R, r, at, len, o) {
    const i0 = Math.round(at * R),
      n = Math.min(a.length - i0, (len * R) | 0),
      T = o.tract,
      WIDE = [75, 95, 130, 210, 280].map((x) => x * (1 + o.air)),
      GAIN = [1, 0.72, 0.42, 0.24, 0.14],
      S = new Float64Array(10),
      C = [];
    let p = 0,
      jit = 0,
      beat = 1,
      open = 0.62,
      tilt = 0,
      br = 0;
    for (let i = 0; i < n; i++) {
      const t = i / R,
        u = i / n;
      if ((i & 63) === 0) {
        const m = o.path(u);
        for (let k = 0; k < 5; k++) {
          const f = (k < 3 ? o.V0[k] + (o.V1[k] - o.V0[k]) * m : [0, 0, 0, 3450, 4300][k]) * T * (1 + 0.012 * Math.sin(t * 19 + k)),
            w = Math.tan((PI * Math.min(f, R * 0.45)) / R),
            q = WIDE[k] / f,
            a1 = 1 / (1 + w * (w + q));
          C[k] = [a1, w * a1, w * w * a1, q];
        }
        jit += 0.25 * ((r() - 0.5) * (0.03 + o.rough * 0.08) - jit);
      }
      const f = (u < 0.4 ? o.f0 + (o.f1 - o.f0) * Math.sin((PI2 / 4) * (u / 0.4)) : o.f1 + (o.f2 - o.f1) * ((u - 0.4) / 0.6) ** 1.5) * (1 + jit + o.vib * Math.sin(PI2 * o.vr * t));
      p += f / R;
      if (p >= 1) {
        p -= 1;
        beat = 1 - (0.12 + 0.5 * o.rough) * r();
        open = 0.58 + 0.16 * o.air + 0.06 * r();
      }
      const x = p / open,
        g = x < 1 ? (2 * x - 3 * x * x) * beat : 0;
      tilt += o.edge * (g - tilt);
      br += 0.5 * (r() * 2 - 1 - br);
      const e = Math.min(1, t / o.atk) ** 1.5 * Math.min(1, (len - t) / o.rel) ** 1.2,
        inp = tilt + br * o.air * (x < 1 ? 0.55 : 0.12);
      let v = 0;
      for (let k = 0; k < 5; k++) {
        const c = C[k],
          v3 = inp - S[k * 2 + 1],
          v1 = c[0] * S[k * 2] + c[1] * v3,
          v2 = S[k * 2 + 1] + c[1] * S[k * 2] + c[2] * v3;
        S[k * 2] = 2 * v1 - S[k * 2];
        S[k * 2 + 1] = 2 * v2 - S[k * 2 + 1];
        v += v1 * c[3] * GAIN[k] * (k & 1 ? -1 : 1);
      }
      a[i0 + i] += v * e * o.g * 3;
    }
  }

  // ---------- the rulers speak: made-up syllables, never a word. o: hz and rate (syllables a second) of this ruler, colour, n syllables, mood, years, tract (a longer throat is darker), seed.
  // Each colour: throat, breath, roughness, sharpness of the mouth, vowels, what a syllable begins with, how much of its time it sounds, how far the pitch swings, where the top is cut
  const COLOURS = {
    bright: { tract: 1.17, air: 0.14, rough: 0, q: 7, V: [EE, EH, AH], on: 'tkdlh', full: 0.72, swing: 0.24, top: 7600 },
    deep: { tract: 0.84, air: 0.1, rough: 0.1, q: 6, V: [OH, UH, OO], on: 'bdgmr', full: 0.8, swing: 0.07, top: 2600 },
    smooth: { tract: 1.12, air: 0.16, rough: 0, q: 6, V: [AH, EH, OO, EE], on: 'lmnl', full: 0.98, swing: 0.17, top: 5200 },
    breathy: { tract: 1.08, air: 0.72, rough: 0, q: 4.5, V: [UH, OO, EH], on: 'hsfw', full: 0.92, swing: 0.09, top: 5600 },
    rough: { tract: 0.95, air: 0.24, rough: 0.34, q: 5, V: [AH, UH, EH], on: 'kgrb', full: 0.7, swing: 0.16, top: 4600 },
    clear: { tract: 1.16, air: 0.06, rough: 0, q: 9, V: [EE, EH, AH, EE], on: 'tdnl', full: 0.82, swing: 0.12, top: 6600 },
    low: { tract: 1.0, air: 0.2, rough: 0.04, q: 6, V: [OO, OH, MM, UH], on: 'mnhw', full: 0.96, swing: 0.06, top: 2900 },
    round: { tract: 0.93, air: 0.08, rough: 0, q: 6.5, V: [OH, OO, UH, OH], on: 'wbml', full: 0.92, swing: 0.3, top: 3000 },
  };
  // pitch, pace, loudness, how the line ends
  const MOOD = {
    warm: [1, 1, 1, 1.1],
    cool: [0.97, 0.95, 0.9, 0.95],
    cross: [1.05, 1.1, 1.12, 0.8],
    afraid: [1.1, 1.14, 0.8, 1.14],
    gloating: [1.02, 0.9, 1.05, 0.86],
  };
  function* speak(o) {
    const R = 24000,
      C = COLOURS[o.colour] ?? COLOURS.clear,
      [mp, mr, ml, me] = MOOD[o.mood] ?? MOOD.cool,
      r = dice('speak' + o.seed),
      n = clamp(Math.round(o.n ?? 5), 2, 9),
      old = clamp(((o.years ?? 40) - 56) / 14, 0, 1),
      hz = o.hz * mp,
      step = 1 / (o.rate * mr * (1 - 0.12 * old)),
      W = [];
    let sum = 0;
    for (let i = 0; i < n; i++) sum += W[i] = (0.78 + 0.44 * r()) * (i === n - 1 ? 1.3 : 1);
    const a = buf(n * step + 0.2, R),
      peak = (r() * Math.max(1, n - 1)) | 0;
    let t = 0.02,
      last = '',
      v0 = null;
    for (let i = 0; i < n; i++) {
      const len = (W[i] / sum) * n * step,
        u = n > 1 ? i / (n - 1) : 0;
      let on = C.on[(r() * C.on.length) | 0],
        V = C.V[(r() * C.V.length) | 0];
      if (on === last) on = C.on[(C.on.indexOf(on) + 1) % C.on.length];
      if (V === v0) V = C.V[(C.V.indexOf(V) + 1) % C.V.length];
      last = on;
      v0 = V;
      const f = hz * (1.05 - 0.1 * u) * (1 + C.swing * (i === peak ? 0.8 : r() - 0.55)) * (i === n - 1 ? (1 + me) / 2 : 1),
        nose = on === 'm' || on === 'n',
        hiss = { s: [5200, 6000, 0.3], f: [3000, 3600, 0.24], h: [1500, 1300, 0.26], t: [3800, 3000, 0.3], k: [2100, 1500, 0.34] }[on],
        stop = { b: 420, d: 1700, g: 1150, k: 1500, t: 2600 }[on],
        wait = hiss && !stop ? 0.055 : stop ? 0.03 : 0;
      if (hiss) puff(a, R, r, t, wait + 0.03, hiss[0], hiss[1], 1.4, hiss[2] * 0.9, 0.012, 1);
      if (stop) puff(a, R, r, t + 0.012, 0.022, stop, stop * 0.8, 2, 0.6, 0.001, 2);
      throat(a, R, r, t + wait, Math.max(0.07, len * C.full - wait), {
        f0: f * (stop ? 0.95 : 1),
        f1: f * (1 + C.swing * 0.25 * (r() - 0.3)),
        f2: f * (i === n - 1 ? me : 0.96),
        V0: nose ? MM : on === 'w' ? OO : on === 'l' ? EH : on === 'r' ? UH : on === 'd' || on === 't' ? EE : V,
        V1: V,
        path: (x) => Math.min(1, x * (nose ? 3.2 : 5)) * (1 - 0.25 * x),
        air: C.air + 0.12 * old,
        rough: C.rough + 0.05 * old,
        tract: C.tract * (o.tract ?? 1),
        edge: C.top > 4000 ? 0.6 : 0.34,
        vib: 0.004 + 0.014 * old + (o.mood === 'afraid' ? 0.012 : 0),
        vr: 5.2 + r(),
        atk: stop ? 0.012 : 0.035,
        rel: Math.min(0.09, len * 0.35),
        g: (0.85 + 0.3 * r()) * (i === peak ? 1.12 : 1) * (1 - 0.15 * u),
      });
      t += len;
      yield;
    }
    high(a, R, 75);
    // a hall about him
    const dry = a.slice();
    for (const [d, g] of [
      [0.019, 0.16],
      [0.031, 0.13],
      [0.047, 0.1],
      [0.071, 0.07],
      [0.103, 0.05],
    ])
      mix(a, dry, g, d * R);
    low(a, R, C.top);
    low(a, R, C.top * 1.6);
    let e = 0,
      k = 0,
      pk = 0;
    for (const v of a) {
      pk = Math.max(pk, Math.abs(v));
      if (Math.abs(v) > 1e-4) {
        e += v * v;
        k++;
      }
    }
    const g = Math.min((0.1 * ml) / Math.sqrt(e / k), 0.7 / pk),
      z = a.length;
    for (let i = 0; i < z; i++) a[i] *= g * Math.min(1, i / 60, (z - 1 - i) / (R * 0.03));
    return { hz: R, a, loop: null };
  }

  // ---------- the tune of your house in the clothes of a later age (score.js HOUSE). a, r: how it comes and goes; tau: how it dies away, 0 = held; P: [times the pitch, loudness, own tau]; tick: the finger or the hammer
  const WEAR = {
    quill: {
      a: 0.002,
      r: 0.12,
      tau: 0.5,
      tick: 0.12,
      P: [
        [1, 0.9],
        [2, 0.8, 0.4],
        [3, 0.6, 0.3],
        [4, 0.42, 0.22],
        [5, 0.3, 0.17],
        [6, 0.2, 0.12],
        [8, 0.1, 0.08],
      ],
    },
    oboe: {
      a: 0.05,
      r: 0.09,
      vib: 0.006,
      P: [
        [1, 0.5],
        [2, 0.8],
        [3, 0.7],
        [4, 0.34],
        [5, 0.18],
        [6, 0.1],
        [7, 0.05],
      ],
    },
    gamba: {
      a: 0.09,
      r: 0.18,
      vib: 0.003,
      P: [
        [1, 1],
        [2, 0.55],
        [3, 0.36],
        [4, 0.18],
        [5, 0.1],
      ],
    },
    piano: {
      a: 0.004,
      r: 0.22,
      tau: 1.1,
      tick: 0.05,
      P: [
        [1, 1],
        [1.0012, 0.5],
        [2.001, 0.5, 0.7],
        [3.004, 0.28, 0.5],
        [4.01, 0.16, 0.34],
        [5.02, 0.1, 0.22],
        [6.03, 0.06, 0.15],
      ],
    },
    brass: {
      a: 0.09,
      r: 0.15,
      vib: 0.003,
      P: [
        [1, 0.8],
        [2, 0.7],
        [3, 0.45],
        [4, 0.24],
        [5, 0.12],
        [6, 0.05],
      ],
    },
    mute: {
      a: 0.05,
      r: 0.12,
      vib: 0.007,
      P: [
        [1, 0.4],
        [2, 0.55],
        [3, 0.7],
        [4, 0.5],
        [5, 0.34],
        [6, 0.18],
        [7, 0.09],
      ],
    },
    strings: {
      a: 0.35,
      r: 0.5,
      vib: 0.002,
      P: [
        [1, 0.7],
        [1.004, 0.6],
        [2, 0.4],
        [2.007, 0.3],
        [3, 0.18],
        [4, 0.07],
      ],
    },
    tine: {
      a: 0.006,
      r: 0.3,
      tau: 1.2,
      trem: 4.6,
      P: [
        [1, 1],
        [1.002, 0.3],
        [2, 0.2, 0.8],
        [4, 0.05, 0.3],
        [7, 0.1, 0.09],
      ],
    },
    bass: {
      a: 0.012,
      r: 0.12,
      tau: 0.8,
      P: [
        [1, 1],
        [2, 0.32, 0.4],
        [3, 0.12, 0.2],
      ],
    },
    nylon: {
      a: 0.003,
      r: 0.2,
      tau: 0.6,
      tick: 0.06,
      P: [
        [1, 1],
        [2, 0.5, 0.4],
        [3, 0.25, 0.25],
        [4, 0.12, 0.15],
      ],
    },
    felt: {
      a: 0.012,
      r: 0.3,
      tau: 0.9,
      tick: 0.04,
      P: [
        [1, 1],
        [2, 0.3, 0.5],
        [3, 0.08, 0.25],
      ],
    },
    warm: {
      a: 0.8,
      r: 1.1,
      P: [
        [1, 1],
        [0.996, 0.6],
        [2, 0.25],
        [2.006, 0.2],
        [3, 0.07],
      ],
    },
    blip: {
      a: 0.01,
      r: 0.1,
      tau: 0.2,
      P: [
        [1, 1],
        [2, 0.2, 0.1],
      ],
    },
    breath: {
      a: 1,
      r: 1.5,
      vib: 0.002,
      P: [
        [1, 0.7],
        [1.005, 0.5],
        [2, 0.5],
        [1.994, 0.35],
        [3, 0.22],
        [4, 0.05],
      ],
    },
    bowl: {
      a: 0.32,
      r: 1.2,
      vib: 0.0015,
      P: [
        [1, 1],
        [1.0015, 0.6],
        [2.76, 0.09],
        [4, 0.05],
      ],
    },
    silver: {
      a: 0.003,
      r: 0.8,
      tau: 1.4,
      tick: 0.04,
      P: [
        [1, 1],
        [2, 0.5, 0.8],
        [3, 0.22, 0.5],
        [4, 0.12, 0.3],
        [5, 0.06, 0.2],
      ],
    },
    snare: { noise: 0.16 },
  };
  // o: { notes: [{ t, d, m, v, ins }], secs, room: seconds of echo }. Pauses every few thousand samples, so that it can be made beside the game
  function* tune(o) {
    const R = 16000,
      a = buf(o.secs, R),
      r = dice('tune' + o.secs);
    for (const { t, d, m, v, ins } of o.notes) {
      const I = WEAR[ins];
      if (I.noise) {
        puff(a, R, r, t, I.noise, 3400, 2300, 0.7, v * 0.6, 0.004, 2);
        yield;
        continue;
      }
      let e = 0;
      for (const [, g] of I.P) e += g * g;
      const f = pitch(m),
        from = Math.round(t * R),
        hold = Math.max(d, I.a * 1.2),
        n = Math.min(a.length - from, Math.round((hold + I.r * 2) * R)),
        up = Math.max(1, Math.min(I.a, hold * 0.5) * R),
        off = hold * R,
        out = 1 / (I.r * 2 * R),
        ph = r() * 6;
      for (const [k, g0, own = I.tau] of I.P) {
        const h = f * k;
        if (h > 7200) continue;
        const loss = own ? Math.exp(-1 / (own * (60 / Math.max(40, m)) ** 1.5 * R)) : 1;
        let x = 0,
          y = 1,
          c = 0,
          s = 0,
          g = (g0 * v) / Math.sqrt(e);
        for (let i = 0; i < n; i++) {
          if ((i & 31) === 0) {
            const q = i / R,
              w = ((PI2 * h) / R) * (1 + (I.vib ?? 0) * Math.min(1, q * 2) * Math.sin(PI2 * 5 * q + ph));
            c = Math.cos(w);
            s = Math.sin(w);
          }
          const z = x * c + y * s;
          y = y * c - x * s;
          x = z;
          let q = x * g;
          if (i < up) q *= 0.5 - 0.5 * Math.cos((PI * i) / up);
          else if (i > off) q *= (1 - (i - off) * out) ** 2;
          if (I.trem) q *= 1 + 0.12 * Math.sin((PI2 * I.trem * i) / R);
          a[from + i] += q;
          g *= loss;
          if ((i & 8191) === 8191) {
            if (g < 1e-4) break;
            yield;
          }
        }
      }
      if (I.tick) puff(a, R, r, t, 0.03, 2600, 900, 1, v * I.tick, 0.001, 3);
      yield;
    }
    // the room: four echoes that go round and lose their edge
    const dry = a.slice();
    for (const D of [1033, 1171, 1297, 1429]) {
      const L = new Float32Array(D),
        back = 10 ** ((-3 * D) / R / (o.room ?? 1.6));
      let y = 0,
        j = 0;
      for (let i = 0; i < a.length; i++) {
        const v = L[j];
        y += 0.42 * (v - y);
        L[j] = dry[i] + y * back;
        a[i] += v * 0.1;
        if (++j === D) j = 0;
        if ((i & 32767) === 32767) yield;
      }
    }
    high(a, R, 40);
    let e = 0,
      pk = 0;
    for (const v of a) {
      e += v * v;
      pk = Math.max(pk, Math.abs(v));
    }
    const g = Math.min(0.057 / Math.sqrt(e / a.length), 0.85 / pk),
      z = a.length;
    for (let i = 0; i < z; i++) a[i] *= g * Math.min(1, i / 100, (z - 1 - i) / (R * 0.6));
    return { hz: R, a, loop: null };
  }

  const PADS = 0.05,
    KEYS = [];
  const span = (I) => {
    const L = [];
    if (I.takes) for (let k = 0; k < I.takes; k++) L.push(k);
    else for (let m = I.lo; m <= I.hi; m += I.step) L.push(m);
    return L;
  };
  for (const n in S) if (S[n][1]) for (let k = 0; k < S[n][0]; k++) KEYS.push('s:' + n + ':' + k);
  for (const n in LOOPS) KEYS.push('l:' + n + ':0');
  for (const n in INST) for (const k of span(INST[n])) KEYS.push('i:' + n + ':' + k);
  // nothing starts with a jump: the first half thousandth of a second comes in softly
  function* make(key) {
    if (key[0] === 'r') {
      const [, n, R] = key.split(':'),
        L = room(+R, ...ROOMS[n]),
        a = new Float32Array(L[0].length * 2);
      a.set(L[0]);
      a.set(L[1], L[0].length);
      return { hz: +R, a, loop: null };
    }
    const s = yield* make0(key),
      n = (s.hz * 0.0005) | 0;
    if (key[0] !== 'l') for (let i = 0; i < n; i++) s.a[i] *= (i + 0.5) / n;
    return s;
  }
  // Told by ear: what is held or hisses is louder than its peak says
  const SOFT = { page: 0.42, alarm: 0.45, horn_far: 0.45, paint: 0.5, place: 0.62, undo: 0.6, horn_near: 0.42, danger: 0.5, horn_raid: 0.45, horn_win: 0.4, horn_lose: 0.55, retreat: 0.5, crash: 0.75, hawker: 0.7, blackbird: 0.4, sparrow: 0.36, lark: 0.3, robin: 0.36, child: 0.28, laugh: 0.24, baby: 0.4, dog: 0.6, hen: 0.4, panic: 0.6, shout: 0.6, cheer: 0.7, cart: 0.7, hammer: 0.8, swift: 0.4 };
  function* make0(key) {
    const [t, n, x] = key.split(':'),
      k = +x;
    if (t === 'i') {
      const I = INST[n];
      return yield* note(n, I.takes ? 0 : k, I.takes ? k : 0);
    }
    const r = dice(key);
    if (t === 'l') {
      const [sec, R, f] = LOOPS[n],
        a = buf(sec, R);
      yield* f(a, R, r);
      let e = 0,
        pk = 0,
        m = 0;
      for (const v of a) m += v / a.length;
      for (let i = 0; i < a.length; i++) {
        a[i] -= m;
        e += a[i] ** 2;
        pk = Math.max(pk, Math.abs(a[i]));
      }
      const g = Math.min(0.12 / Math.sqrt(e / a.length), 0.9 / pk);
      for (let i = 0; i < a.length; i++) a[i] *= g;
      return { hz: R, a, loop: [0, a.length / R] };
    }
    const [, f, sec] = S[n],
      a = buf(sec + PADS, W);
    f(a, W, r, k);
    high(a, W, 22);
    let pk = 0;
    const z = a.length;
    for (const v of a) pk = Math.max(pk, Math.abs(v));
    const g = (0.89 * (SOFT[n] ?? 1)) / pk;
    for (let i = 0; i < z; i++) a[i] *= g * Math.min(1, (z - 1 - i) / (W * 0.02));
    return { hz: W, a, loop: null };
  }
  // the room: early echoes, then a tail whose high part dies first. Two different sides make it wide
  function room(R, sec, o = {}) {
    const n = (sec * R) | 0,
      out = [];
    for (let c = 0; c < 2; c++) {
      const r = dice('room' + c + (o.name || '')),
        a = new Float32Array(n);
      let y = 0;
      for (let i = 0; i < n; i++) {
        const u = i / n,
          k = (o.hi ?? 0.75) * (1 - u) ** 1.4 + 0.05;
        y += k * (r() * 2 - 1 - y);
        a[i] = (y * 10 ** (-3 * u) * Math.min(1, i / (R * (o.pre ?? 0.018))) * 0.55) / Math.sqrt(k);
      }
      for (let q = 0; q < (o.early ?? 8); q++) {
        const i = ((0.007 + 0.062 * r()) * R) | 0;
        a[i] += (r() > 0.5 ? 1 : -1) * (0.9 - q * 0.07) * (o.first ?? 1);
      }
      let e = 0;
      for (const v of a) e += v * v;
      e = 1 / Math.sqrt(e);
      for (let i = 0; i < n; i++) a[i] *= e;
      out.push(a);
    }
    return out;
  }
  const ROOMS = {
    hall: [2.7, { name: 'hall', hi: 0.62, pre: 0.022 }],
    yard: [1.7, { name: 'yard', hi: 0.42, pre: 0.03, early: 10, first: 1.3 }],
    lane: [0.9, { name: 'lane', hi: 0.4, pre: 0.012, early: 9, first: 1.4 }],
  };
  return {
    make,
    talk: speak,
    tune,
    COLOURS: Object.keys(COLOURS),
    WEAR: Object.keys(WEAR),
    room,
    ROOMS,
    KEYS,
    INST,
    TAKES: Object.fromEntries(
      Object.entries(S)
        .filter(([, v]) => v[1])
        .map(([n, v]) => [n, v[0]]),
    ),
    LOOPS: Object.keys(LOOPS),
    span,
    pitch,
  };
}
export const bakeAll = (key, F = forge()) => {
  const g = F.make(key);
  let s;
  do s = g.next();
  while (!s.done);
  return s.value;
};
