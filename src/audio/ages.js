// The sounds of the later ages: shots, streets, fights, clicks and music. Nothing is made when this file is loaded.
// forge_age(forge) closes over nothing, like forge() of synth.js, so that its text can run in a Worker. SOUNDS[id] = { age, kind, seconds, make }:
// make() yields between pieces of work and returns { hz, a, loop }. kind: 'one' a shot, 'bed' a loop, 'music'.
// Which of them stands for which name, and how loud, is told in age_sound.js. Medieval beds and music are here too, but the game keeps its old ones.
import { forge } from './synth.js';

export function forge_age(forge) {
  const tau = 2 * Math.PI;
  const pitch = (m) => 440 * 2 ** ((m - 69) / 12);
  function dice(id) {
    let seed = 7;
    for (const c of id) seed = (Math.imul(seed, 31) + c.charCodeAt(0)) | 0;
    return () => {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return (seed >>> 0) / 4294967296;
    };
  }

  // Score in seconds. Each sound has its own stream, so changing the order of the bakes
  // (or loading a save several ages in) gives exactly the same waveforms.
  class Track {
    constructor(id) {
      this.r = dice(id);
      this.events = [];
    }
    tone(at, len, f, to, gain, shape = {}) {
      this.events.push({ at, len, f, to, gain, ...shape });
    }
    air(at, len, f, to, gain, shape = {}) {
      this.events.push({ at, len, f, to, gain, q: 0.8, ...shape });
    }
    sample(at, len, key, speed, gain) {
      this.events.push({ at, len, key, speed, gain });
    }
  }

  // All sources go through the same attack/release. A tail crossing a bar line or
  // the end of a street continues into the beginning, including its filter state.
  function draw(a, hz, wrap, r, event, sample) {
    const { at, len, f, to, gain, q, speed, attack = 0.002, release = len * 0.24, decay, glide, pulse, vibrato } = event;
    const first = Math.round(at * hz),
      n = Math.round(len * hz);
    const count = wrap ? n : Math.min(n, a.length - first);
    const rise = 1 / (attack * hz),
      fall = 1 / (release * hz);
    const loss = decay ? Math.exp(-1 / (hz * decay)) : 1;
    let amp = gain,
      j = first % a.length;
    if (sample) {
      const rate = (sample.hz * speed) / hz,
        src = sample.a;
      let pos = 0;
      for (let i = 0; i < count; i++) {
        const p = pos | 0;
        if (p >= src.length - 1) break;
        const v = src[p] + (src[p + 1] - src[p]) * (pos - p);
        a[j] += v * amp * Math.min(1, i * rise, (n - 1 - i) * fall);
        if (++j === a.length) j = 0;
        pos += rate;
        amp *= loss;
      }
      return;
    }

    // Update the controls every 24 samples. Interpolate the blade envelope
    // and keep phase and filter state continuous between blocks.
    let phase = 0,
      s1 = 0,
      s2 = 0,
      mod = pulse ? 1 - pulse[1] : 1;
    for (let i = 0; i < count;) {
      const t = i / hz,
        stop = Math.min(i + 24, count);
      let freq = f + (to - f) * (glide ? 1 - Math.exp(-t / glide) : i / n);
      if (vibrato) freq *= 1 + vibrato[1] * Math.sin(tau * vibrato[0] * t);
      const step = (tau * freq) / hz;
      const next = pulse ? 1 - pulse[1] * (0.5 + 0.5 * Math.cos((tau * pulse[0] * stop) / hz)) : 1;
      const slope = (next - mod) / (stop - i);
      if (q) {
        // Two integrators, band pass output. Compensate for the narrowing
        // bandwidth as a rumble falls, so the low end doesn't disappear.
        const k = Math.tan(step / 2),
          c = 1 / (1 + k * (k + 1 / q)),
          level = 0.7 / Math.sqrt(k * q);
        for (; i < stop; i++) {
          const b = c * (s1 + k * (2 * r() - 1 - s2));
          s1 = 2 * b - s1;
          s2 += 2 * k * b;
          a[j] += b * level * amp * mod * Math.min(1, i * rise, (n - 1 - i) * fall);
          if (++j === a.length) j = 0;
          mod += slope;
          amp *= loss;
        }
      } else {
        // A second order oscillator between control points.
        let prev = Math.sin(phase - step),
          v = Math.sin(phase);
        const c = 2 * Math.cos(step);
        phase += (stop - i) * step;
        for (; i < stop; i++) {
          const y = c * v - prev;
          prev = v;
          v = y;
          a[j] += y * amp * mod * Math.min(1, i * rise, (n - 1 - i) * fall);
          if (++j === a.length) j = 0;
          mod += slope;
          amp *= loss;
        }
      }
    }
  }

  function* render(id, kind, seconds, score) {
    const loop = kind !== 'one',
      hz = loop ? 16000 : 24000;
    const a = new Float32Array(Math.round(seconds * hz)),
      track = new Track(id);
    score(track);
    // Reuse a few older effects, also synthesised here on demand. Drop them after this mix.
    const cache = new Map();
    let synth;
    for (const e of track.events) {
      if (e.key && !cache.has(e.key)) {
        synth ??= forge();
        cache.set(e.key, yield* synth.make(e.key));
      }
      draw(a, hz, loop, track.r, e, cache.get(e.key));
      yield;
    }

    // Music stands in a room: four echoes that lose their edge and run round with the loop
    if (kind === 'music') {
      const dry = a.slice();
      for (const D of [1033, 1171, 1297, 1429]) {
        const L = new Float32Array(D),
          back = 10 ** ((-3 * D) / hz / 1.7);
        let y = 0,
          j = 0;
        for (let i = -hz * 2; i < a.length; i++) {
          const v = L[j];
          y += 0.4 * (v - y);
          L[j] = dry[i < 0 ? i + a.length : i] + y * back;
          if (i >= 0) a[i] += v * 0.13;
          if (++j === D) j = 0;
          if ((i & 32767) === 32767) yield;
        }
      }
    }

    // Same peak and bed reference as synth.js. Leave room under dialogue and
    // battle for the music. Cap sustained effects separately from sharp attacks.
    let sum = 0,
      weight = 0,
      peak = 0,
      energy = 0;
    const edge = (i) => (loop ? 1 : Math.min(1, i / (hz * 0.0005), (a.length - 1 - i) / (hz * 0.02)));
    for (let i = 0; i < a.length; i++) {
      const w = edge(i);
      sum += a[i] * w;
      weight += w;
    }
    const dc = sum / weight;
    for (let i = 0; i < a.length; i++) {
      const v = (a[i] - dc) * edge(i);
      a[i] = v;
      peak = Math.max(peak, Math.abs(v));
      energy += v * v;
    }
    yield;
    const target = kind === 'music' ? 0.057 : loop ? 0.12 : 0.16;
    const scale = Math.min((loop ? 0.9 : 0.89) / peak, target / Math.sqrt(energy / a.length));
    for (let i = 0; i < a.length; i++) a[i] *= scale;
    return { hz, a, loop: loop ? [0, seconds] : null };
  }

  const AGE_SOUNDS = Object.create(null);
  function add(id, age, kind, seconds, score) {
    AGE_SOUNDS[id] = { age, kind, seconds, make: () => render(id, kind, seconds, score) };
  }

  // Impacts: fast pressure front, falling body and scattered returns.
  function hit(w, t, f, g, decay) {
    w.tone(t, 6 * decay, f * 2.5, f, g, { glide: 0.022, decay });
    w.air(t, 4 * decay, f * 6, f * 1.4, 0.75 * g, { glide: 0.05, decay });
  }
  function metal(w, t, f, g, tail = 0.3) {
    for (const p of [1, 1.49, 2.38, 3.12, 4.17]) {
      w.tone(t, tail, f * p, f * p, g / p, { decay: tail / (5 * Math.sqrt(p)), attack: 0.0006 });
    }
    w.air(t, 0.035, 3600, 900, g, { decay: 0.008, attack: 0.0005 });
  }
  function gun(w, t, f, g, powder = false) {
    const d = powder ? 0.1 : 0.041;
    w.air(t, 0.045, powder ? 1900 : 2900, 700, 0.8 * g, { attack: 0.0003, decay: 0.01 });
    hit(w, t + 0.003, f, g * 0.85, d);
    w.air(t + 0.006, 6 * d, 1150, 180, g, { decay: d, glide: d });
    w.air(t + 0.12 + w.r() * 0.09, 0.56, 730, 220, 0.24 * g, { attack: 0.014, decay: 0.16 });
  }
  function boom(w, t, f, g, far = false) {
    if (!far) {
      w.air(t, 0.2, 1900, 380, 0.6 * g, { decay: 0.038, attack: 0.001 });
      hit(w, t + 0.008, f, g, 0.18);
    }
    w.air(t, 1.9, far ? 165 : 640, f, g * 1.4, { attack: far ? 0.07 : 0.005, glide: 0.13, decay: 0.42 });
    for (let i = 0; i < 5; i++) {
      w.air(t + 0.09 + 0.16 * i + w.r() * 0.1, 1.4, f * (2 + w.r()), 38, (0.74 * g) / (1 + 0.45 * i), { attack: 0.06, decay: 0.41 });
    }
  }
  function burst(w, t, count, g) {
    for (let i = 0; i < count; i++) {
      const at = t + i * 0.086 + w.r() * 0.004;
      gun(w, at, 126 + w.r() * 24, g * (0.76 + 0.24 * w.r()));
      metal(w, at + 0.05, 790, 0.12 * g, 0.065);
    }
  }
  function whistle(w, t, len, g) {
    w.tone(t, len, 1910, 385, g, { attack: len * 0.85, release: 0.055, vibrato: [14, 0.015] });
    w.air(t, len, 2850, 660, g, { q: 6, attack: len * 0.93, release: 0.04 });
  }
  function beam(w, t, g) {
    for (const p of [1, 1.012, 2.5]) {
      w.tone(t, 0.55, 1860 * p, 95 * p, (0.5 * g) / p, { glide: 0.082, decay: 0.13, pulse: [42, 0.37] });
    }
    w.air(t, 0.4, 2900, 150, 0.6 * g, { q: 3, glide: 0.07, decay: 0.12 });
    hit(w, t + 0.052, 84, 0.52 * g, 0.073);
  }
  function launch(w, rocket) {
    const rise = rocket ? 0.62 : 0.05,
      k = rocket ? 1 : 0.55; // a missile is gone in a second and a half
    hit(w, 0, rocket ? 43 : 95, 0.8, rocket ? 0.28 : 0.08);
    w.air(0, 2.87 * k, 820, 140, rocket ? 1 : 0.8, { attack: rise, release: 1.6 * k, pulse: [19, 0.17] });
    w.air(0, 2.89 * k, 67, 190, rocket ? 1.7 : 1, { attack: rise * 0.7, release: 1.8 * k });
    w.air(rise, 1.94 * k, 1900, 380, 0.24, { attack: 0.12, release: 1.6 * k });
    if (rocket) w.tone(rise, 1.8, 90, 240, 0.14, { attack: 0.18, release: 1.1 });
  }

  add('musket_volley', 'gunpowder', 'one', 1.65, (w) => {
    for (let i = 0; i < 12; i++) gun(w, 0.04 + 0.55 * w.r() ** 2, 88 + w.r() * 62, 0.65 + w.r() * 0.35, true);
    metal(w, 0, 660, 0.35, 0.08);
  });
  add('cannon', 'gunpowder', 'one', 2.48, (w) => {
    boom(w, 0, 63, 1);
    metal(w, 0.014, 183, 0.55, 0.7);
    w.sample(0.23, 1.3, 's:creak:0', 0.8, 0.45);
  });
  add('broadside', 'gunpowder', 'one', 2.95, (w) => {
    for (let i = 0; i < 8; i++) boom(w, 0.14 * i + w.r() * 0.07, 54 + 22 * w.r(), 0.6 + w.r() * 0.4);
    w.sample(0.5, 2.35, 's:splash:0', 0.61, 1.2);
  });
  add('rifle', 'industrial', 'one', 1.13, (w) => {
    gun(w, 0, 143, 1);
    for (const t of [0.37, 0.46, 0.62]) metal(w, t, 620 + w.r() * 760, 0.14, 0.12);
  });
  add('machine_gun', 'worldwar', 'one', 1.94, (w) => {
    burst(w, 0, 6, 1);
    burst(w, 0.81, 5, 0.92);
  });
  add('artillery_far', 'worldwar', 'one', 2.87, (w) => {
    boom(w, 0, 49, 1, true);
    boom(w, 0.65, 57, 0.42, true);
  });
  add('artillery_near', 'worldwar', 'one', 2.65, (w) => {
    whistle(w, 0, 0.32, 0.25);
    boom(w, 0.28, 51, 1);
    w.sample(0.36, 2.2, 's:splinter:0', 0.85, 0.73);
  });
  add('shell_whistle', 'worldwar', 'one', 1.56, (w) => whistle(w, 0, 1.54, 1));
  add('big_explosion', 'worldwar', 'one', 2.97, (w) => {
    boom(w, 0, 41, 1);
    boom(w, 0.24, 60, 0.63);
    w.air(0.11, 2.8, 1260, 120, 0.9, { attack: 0.06, decay: 0.55 });
    for (let i = 0; i < 18; i++) hit(w, 0.13 + w.r() ** 2 * 1.95, 57 + w.r() * 85, 0.25, 0.075);
    for (let i = 0; i < 19; i++) metal(w, 0.25 + w.r() * 1.5, 350 + w.r() * 1300, 0.08, 0.2);
  });
  add('nuclear_blast', 'worldwar', 'one', 8, (w) => {
    boom(w, 0, 38, 1);
    // The second front builds behind the crack. Long turbulent wake, no steady sub tone.
    w.air(0.19, 7.8, 131, 33, 1.8, { attack: 0.28, decay: 2.8, release: 2.6, pulse: [1.3, 0.27] });
    w.air(0.32, 7.6, 670, 64, 0.85, { attack: 0.35, glide: 1.3, decay: 2.2 });
    w.tone(0.16, 5, 76, 29, 0.68, { attack: 0.12, glide: 0.54, decay: 1.5 });
    for (const t of [1.3, 2.1, 3.6, 4.45]) boom(w, t, 42, 0.23, true);
  });
  add('missile_launch', 'modern', 'one', 1.65, (w) => launch(w, false));
  add('rocket_launch', 'space', 'one', 2.92, (w) => launch(w, true));
  add('energy_weapon', 'future', 'one', 1.1, (w) => {
    beam(w, 0, 1);
    beam(w, 0.18, 0.22);
    beam(w, 0.39, 0.075);
  });

  // Engines share a firing rate and its harmonics. Tracks, blades and rail joints
  // have their own cadence, independent of the pitch of the motor.
  function motor(w, t, len, f, to, g, pulse, attack = 0.12) {
    const shape = { attack, release: len * 0.32, pulse, vibrato: [5.4, 0.009] };
    for (const p of [1, 2, 3, 5, 8]) w.tone(t, len, f * p, to * p, g / Math.sqrt(p), shape);
    w.air(t, len, 5 * f, 4 * to, 1.25 * g, shape);
  }
  function wheels(w, t, n, g) {
    for (let i = 0; i < n; i++) {
      const at = t + 0.33 * i;
      for (const x of [at, at + 0.096]) {
        hit(w, x, 90, g, 0.032);
        metal(w, x, 384, 0.42 * g, 0.14);
      }
    }
  }
  function steam(w, t, n, g) {
    for (let i = 0; i < n; i++) {
      const at = t + i * (0.32 - i * 0.008);
      hit(w, at, 69, g * 0.61, 0.067);
      w.air(at, 0.26, 900, 340, g * (i % 2 ? 0.74 : 1), { attack: 0.024, decay: 0.103 });
    }
  }
  function horn(w, t, len, notes, g, breath) {
    for (const f of notes) {
      const at = t + w.r() * 0.046;
      const shape = { attack: 0.096, release: len * 0.27, glide: 0.055, vibrato: [4.3 + w.r(), breath ? 0.006 : 0.0015] };
      for (let p = 1; p <= (breath ? 3 : 8); p++) {
        w.tone(at, len, 0.91 * f * p, f * p, g / (breath ? p * p : Math.sqrt(p)), shape);
      }
      w.air(at, len, f * 4, f * 3, (breath ? 0.45 : 0.17) * g, shape);
    }
  }
  function pass(w, t, len, f, g) {
    motor(w, t, len, f, f * 0.7, g, [31, 0.16], len * 0.46);
    w.air(t, len, 1470, 530, 1.8 * g, { attack: len * 0.51, release: len * 0.47 });
  }
  add('tank_engine', 'worldwar', 'one', 2.85, (w) => {
    motor(w, 0, 2.85, 36, 56, 0.7, [15, 0.59]);
    for (let i = 0; i < 31; i++) {
      const t = 0.08 + i * 0.081 + w.r() * 0.01;
      metal(w, t, 270 + w.r() * 90, 0.42, 0.12);
      w.air(t, 0.115, 1950, 110, 0.82, { decay: 0.052 });
    }
  });
  add('truck', 'worldwar', 'one', 2.75, (w) => {
    motor(w, 0, 1.4, 48, 91, 0.58, [21, 0.32]);
    motor(w, 1.23, 1.5, 57, 73, 0.64, [17, 0.32]);
    w.air(1.12, 0.38, 3200, 840, 0.63, { attack: 0.02 });
    w.air(0, 2.75, 620, 350, 0.48, { attack: 0.44 });
  });
  add('train', 'industrial', 'one', 2.96, (w) => {
    wheels(w, 0.04, 8, 0.88);
    w.air(0, 2.95, 117, 92, 1.3, { attack: 0.4 });
    horn(w, 0.28, 1.11, [395, 493, 596], 0.36, true);
    horn(w, 1.64, 0.5, [384, 480, 573], 0.33, true);
  });
  add('steam_engine', 'industrial', 'one', 2.85, (w) => {
    steam(w, 0, 12, 1);
    w.air(1.94, 0.9, 3300, 1160, 0.58, { attack: 0.12, release: 0.6 });
  });
  add('factory', 'industrial', 'one', 2.87, (w) => {
    motor(w, 0, 2.86, 51, 51, 0.5, [7, 0.39]);
    for (let i = 0; i < 4; i++) {
      const t = 0.09 + i * 0.68;
      hit(w, t, 66, 0.9, 0.09);
      metal(w, t + 0.025, 205, 0.16, 0.4);
      w.air(t + 0.3, 0.3, 700, 420, 0.3, { attack: 0.08 });
    }
  });
  add('car_traffic', 'modern', 'one', 2.95, (w) => {
    pass(w, 0, 1.82, 109, 0.57);
    pass(w, 0.54, 2.38, 75, 0.4);
    pass(w, 1.7, 1.24, 136, 0.5);
    horn(w, 1.13, 0.28, [410, 512], 0.13, false);
  });
  add('propeller_plane', 'worldwar', 'one', 2.91, (w) => {
    motor(w, 0, 2.9, 93, 66, 0.75, [35, 0.76], 1.04);
    motor(w, 0.04, 2.85, 94.5, 67.5, 0.42, [36, 0.62], 1.12);
  });
  add('jet', 'modern', 'one', 2.96, (w) => {
    for (const f of [1670, 1785, 3340]) w.tone(0, 2.75, f, 0.48 * f, 0.15, { attack: 1.06, release: 1.6 });
    w.air(0, 2.73, 2900, 370, 1, { attack: 1.05, release: 1.55 });
    w.air(0.72, 2.22, 490, 74, 1.7, { attack: 0.54, release: 1.55 });
  });
  add('helicopter', 'modern', 'one', 2.86, (w) => {
    motor(w, 0, 2.85, 58, 53, 0.6, [12, 0.85], 0.42);
    w.tone(0, 2.83, 790, 730, 0.15, { attack: 0.59, pulse: [49, 0.6] });
    for (let i = 0; i < 32; i++) w.air(i / 12, 0.071, 440, 83, 1.55, { attack: 0.008, decay: 0.032 });
  });
  // a siren turned by hand: it climbs, holds and sinks; round and far off, never a whine
  add('siren', 'worldwar', 'one', 2.98, (w) => {
    for (const [d, g] of [
      [1, 0.6],
      [1.006, 0.3],
      [1.5, 0.16],
    ])
      for (const [p, v] of [
        [1, 1],
        [2, 0.3],
        [3, 0.1],
      ]) {
        const f = 330 * d * p;
        w.tone(0, 1.7, f * 0.55, f, g * v, { glide: 0.42, attack: 0.5, release: 0.55 });
        w.tone(1.15, 1.8, f, f * 0.6, g * v, { attack: 0.55, release: 1.25 });
      }
    w.air(0.1, 2.8, 420, 300, 0.12, { attack: 0.9, release: 1.5 });
  });
  add('drone_swarm', 'future', 'one', 2.88, (w) => {
    for (let i = 0; i < 9; i++) {
      const f = 168 + w.r() * 124,
        to = f * (0.7 + w.r() * 0.56);
      const shape = { attack: 0.32 + w.r(), release: 0.54, vibrato: [2 + 3 * w.r(), 0.035], pulse: [25 + w.r() * 32, 0.48] };
      for (const p of [1, 2, 4]) w.tone(i * 0.079, 2.18, f * p, to * p, 1 / p, shape);
    }
  });
  add('robot_step', 'future', 'one', 1.02, (w) => {
    w.tone(0, 0.26, 460, 1180, 0.27, { attack: 0.043, pulse: [48, 0.47] });
    w.air(0.06, 0.24, 1540, 3900, 0.33, { q: 6 });
    hit(w, 0.25, 58, 1, 0.103);
    metal(w, 0.26, 241, 0.68, 0.52);
    metal(w, 0.34, 580, 0.37, 0.18);
    w.air(0.42, 0.55, 2450, 830, 0.42, { decay: 0.16 });
  });

  // Water, signals and wordless transmissions.
  function wash(w, at, g) {
    w.air(at, 2.75, 191, 89, g, { attack: 0.64, release: 1.92 });
    w.air(at + 0.32, 2.44, 830, 3100, g * 0.75, { attack: 0.48, release: 1.96 });
    for (let i = 0; i < 55; i++) {
      const f = 570 + w.r() * 2100;
      w.tone(at + 0.4 + 1.81 * w.r(), 0.052, f, f * 1.35, g * 0.16, { decay: 0.013 });
    }
  }
  add('wave_wash', 'medieval', 'one', 2.8, (w) => wash(w, 0, 1));
  add('harbour', 'medieval', 'one', 2.98, (w) => {
    wash(w, 0.04, 0.52);
    w.sample(0, 2.73, 's:creak:0', 0.7, 0.74);
    w.sample(0.73, 2.2, 's:splash:0', 0.62, 0.63);
    for (const t of [0.41, 1.67]) {
      w.tone(t, 0.52, 1260, 690, 0.18, { attack: 0.17, vibrato: [6, 0.043] });
      w.air(t, 0.44, 2330, 1480, 0.21, { attack: 0.13, q: 7 });
    }
  });
  add('sail_bell', 'medieval', 'one', 2.93, (w) => {
    metal(w, 0, 768, 0.92, 1.97);
    metal(w, 0.57, 768, 1, 2.34);
    for (const t of [0, 0.57]) w.tone(t, 2.3, 386, 386, 0.4, { decay: 0.44 });
  });
  add('steam_horn', 'industrial', 'one', 2.8, (w) => {
    w.air(0, 2.72, 1320, 410, 0.35, { attack: 0.08 });
    horn(w, 0.14, 2.24, [179, 226, 269], 0.72, true);
  });
  add('modern_horn', 'modern', 'one', 2.83, (w) => horn(w, 0, 2.76, [81, 102.5, 121], 1, false));
  add('sonar', 'worldwar', 'one', 2.54, (w) => {
    for (const t of [0, 0.58, 1.17]) {
      const g = Math.exp(-2.1 * t);
      w.tone(t, 1.34, 1170, 1040, g, { glide: 0.019, decay: 0.26 });
      w.tone(t, 0.82, 2083, 2083, 0.14 * g, { decay: 0.13 });
    }
  });
  add('radio_chatter', 'worldwar', 'one', 2.59, (w) => {
    for (const t of [0, 1.35]) {
      w.air(t, 1.2, 2170, 1420, 0.28);
      w.air(t + 1, 0.19, 3100, 950, 0.91, { decay: 0.056 });
      for (const dt of [0.054, 0.21, 0.45, 0.57, 0.79]) {
        const f = (t ? 176 : 122) + w.r() * 25;
        const vowel = 420 + 440 * w.r();
        // Only harmonics between the radio's cutoffs. Change vowel on each squelch.
        for (let p = 3; p * f < 2650; p++) {
          const g = 0.48 / (1 + ((p * f - vowel) / 160) ** 2) + 0.22 / (1 + ((p * f - 1570) / 270) ** 2);
          w.tone(t + dt, 0.1 + w.r() * 0.08, f * p, f * p * (dt > 0.5 ? 0.87 : 1.08), g, { attack: 0.016 });
        }
      }
    }
  });

  // The two city layers can run on Town's existing gain ramps. Bake both once,
  // then use cityLevels(mood.people) for [city_AGE, bustle_AGE] as the city grows.
  function cityLevels(people = 40) {
    const life = Math.min(1, Math.sqrt(Math.max(0, people) / 260));
    return [0.18 + 0.16 * life, 0.49 * life * life];
  }

  function hooves(w, at, g) {
    for (let i = 0; i < 8; i++) {
      const t = at + 0.185 * i + (i % 2) * 0.039;
      hit(w, t, 145 + 43 * w.r(), g, 0.025);
      w.air(t, 0.082, 1200, 390, g, { decay: 0.025 });
    }
  }
  function smith(w, at, g) {
    for (const t of [0, 0.35, 0.98]) metal(w, at + t, 598 + 29 * w.r(), g, 0.52);
  }
  function shuttle(w, at, g) {
    w.air(at, 2.68, 520, 220, g, { attack: 1.12, release: 1.5 });
    for (const f of [265, 398, 803]) w.tone(at, 2.7, f * 0.5, f * 0.47, 0.12 * g, { attack: 1.07, release: 1.56 });
  }
  function lock(w, at, g) {
    w.air(at, 0.78, 2500, 480, g, { attack: 0.16 });
    metal(w, at + 0.68, 270, g * 0.69);
    hit(w, at + 0.71, 60, g, 0.09);
  }
  function blades(w, at, g) {
    hit(w, at, 103, g, 0.05);
    metal(w, at + 0.024, 760 + w.r() * 940, g, 0.32);
    metal(w, at + 0.29, 1030 + w.r() * 440, g * 0.48, 0.21);
  }
  const convoy = (w, t, g) => pass(w, t, 2.9, 72 + w.r() * 38, g * 0.49);
  const rail = (w, t, g) => wheels(w, t, 6, g);
  const mill = (w, t, g) => steam(w, t, 7, g);
  const volley = (w, t, g) => {
    for (let i = 0; i < 5; i++) gun(w, t + w.r() * 0.39, 107, g * 0.61, true);
  };
  const salvo = (w, t, g) => burst(w, t, 3 + Math.floor(4 * w.r()), g);
  const flyby = (w, t, g) => {
    w.air(t, 2.4, 1610, 107, g, { attack: 1.14, release: 1.2 });
    w.tone(t, 2.4, 1130, 462, 0.23 * g, { attack: 1.09, release: 1.27 });
  };
  const orbital = (w, t, g) => {
    w.tone(t, 1.3, 132, 1040, g * 0.42, { attack: 0.95, pulse: [28, 0.8] });
    boom(w, t + 1.16, 44, g * 0.69, true);
  };

  function cries(w, t, g) {
    for (const k of [1, 4, 7]) w.sample(t + w.r() * 0.39, 0.94, 's:cry:' + k, 0.76 + 0.35 * w.r(), g);
  }
  const bombard = (w, t, g) => boom(w, t, 43 + 17 * w.r(), g, true);
  const fieldGun = (w, t, g) => {
    bombard(w, t, g);
    metal(w, t, 178, g * 0.43, 0.69);
  };
  const places = {
    // Air band, machinery hum, street, extra activity, skirmish, distant answer, background
    medieval: [520, 0, hooves, smith, blades, hooves, cries],
    gunpowder: [380, 0, smith, hooves, volley, blades, fieldGun],
    industrial: [245, 51, mill, rail, (w, t, g) => gun(w, t, 132, g), volley, bombard],
    worldwar: [175, 63, rail, convoy, salvo, (w, t, g) => whistle(w, t, 1.12, g), bombard],
    modern: [305, 100, convoy, flyby, salvo, flyby, bombard],
    future: [410, 147, shuttle, convoy, beam, salvo, flyby],
    space: [160, 82, lock, shuttle, orbital, beam, shuttle],
  };

  // What goes on all the time in a street of each age: even, so that it is no surf, and of its time
  const under = {
    medieval() {},
    gunpowder(w, busy) {
      for (let i = 0; i < 20; i++) {
        const t = i * 0.6 + 0.4 * w.r();
        hit(w, t, 190 + 30 * w.r(), busy ? 0.05 : 0.03, 0.02);
        w.air(t, 0.07, 800, 360, busy ? 0.05 : 0.03, { decay: 0.03 });
      }
    },
    // a mill engine: one stroke a second, and its breath
    industrial(w, busy) {
      const g = busy ? 0.75 : 0.55;
      for (let i = 0; i < 12; i++) {
        if (i % 2 === 0) hit(w, i, 56, 0.1 * g, 0.07);
        w.air(i, 0.9, 420, 260, 0.5 * g, { attack: 0.2, release: 0.6 });
        w.air(i + 0.5, 0.8, 640, 380, 0.3 * g, { attack: 0.2, release: 0.5 });
      }
    },
    // motors that stand and run
    worldwar(w, busy) {
      for (let i = 0; i < 4; i++)
        for (const [f, g] of [
          [47, 0.5],
          [94, 0.4],
          [141, 0.2],
          [235, 0.08],
        ])
          w.tone(i * 3, 6, f, f, g * (busy ? 1 : 0.7), { attack: 3, release: 3, pulse: [11, 0.45] });
      for (let i = 0; i < 4; i++) w.air(i * 3, 6, 200, 190, 0.2, { attack: 3, release: 3, pulse: [11, 0.6] });
    },
    // tyres on asphalt, two streets away
    modern(w, busy) {
      for (let i = 0; i < 4; i++) {
        w.air(i * 3, 6, 330, 320, 0.2, { attack: 3, release: 3, q: 0.5 });
        w.air(i * 3, 6, 110, 108, 0.7, { attack: 3, release: 3 });
      }
      for (let i = 0; i < (busy ? 5 : 2); i++) pass(w, i * (busy ? 2.4 : 6), 3.4, 70 + 22 * w.r(), 0.3);
    },
    // power in the walls: a soft chord that breathes
    future(w) {
      for (let i = 0; i < 4; i++)
        [110, 165, 220, 277, 330].forEach((f, k) => w.tone(i * 3, 6, f, f, [0.3, 0.24, 0.2, 0.09, 0.08][k], { attack: 3, release: 3, pulse: [(k + 2) / 6, 0.35] }));
    },
    // air pumps of a station, and the hull
    space(w) {
      for (let i = 0; i < 4; i++) {
        [55, 82.5, 110, 165].forEach((f, k) => w.tone(i * 3, 6, f, f, [0.4, 0.34, 0.2, 0.08][k], { attack: 3, release: 3, pulse: [(k + 1) / 6, 0.3] }));
        w.air(i * 3, 2.6, 520, 760, 0.16, { attack: 1.2, release: 1.3, q: 2 });
      }
    },
  };
  function street(w, [band, hum, work, traffic], busy, age) {
    // Long overlapping patches of air, close talk and distant movement.
    for (let i = 0; i < 5; i++) {
      const t = 2.4 * i;
      w.air(t, 5.4, band * (1 + 0.15 * w.r()), band * 0.95, busy ? 0.07 : 0.1, { attack: 2.65, release: 2.75 });
      if (hum) w.tone(t, 4.9, hum, hum * 1.018, 0.08, { attack: 2.3, release: 2.6, pulse: [3.2, 0.34] });
    }
    under[age](w, busy);
    for (let i = 0; i < (busy ? 30 : 6); i++) {
      const t = w.r() * 12,
        f = 99 + w.r() * 135;
      const shape = { attack: 0.21, release: 0.35, pulse: [3 + 2 * w.r(), 0.87] };
      for (const p of [2, 3, 5]) w.tone(t, 0.98, f * p, (f - 17 + 30 * w.r()) * p, 0.22 / p, shape);
      w.air(t, 1.04, 600, 380, 0.16, { ...shape, q: 3 });
    }
    for (let i = 0; i < (busy ? 5 : 2); i++) {
      const t = (i + w.r() * 0.67) * (busy ? 2.4 : 6);
      (busy ? traffic : work)(w, t, (0.48 + w.r() * 0.25) * (work === smith ? 0.1 : 0.4)); // a hammer in a loop is heard as a loop
    }
  }
  function battle(w, [, , , , clash, reply, distance]) {
    for (let i = 0; i < 8; i++) {
      const t = 1.41 * i + 0.53 * w.r();
      w.air(t, 3.8, 285, 98, 0.68, { attack: 1.38, release: 2.38 });
      clash(w, t, 0.57 + w.r() * 0.39);
      if (i % 2) reply(w, t + 0.66, 0.49);
      else distance(w, t + w.r() * 0.76, 0.68);
    }
  }

  // Instrument profiles: attack, decay time constant (zero sustains), partials.
  // A partial can have its own damping, so struck notes lose their edge first.
  const voices = {
    lute: [
      0.003,
      0.42,
      [
        [1, 1],
        [1.002, 0.5],
        [2, 0.53, 0.21],
        [3, 0.32, 0.15],
        [5, 0.13, 0.07],
      ],
    ],
    recorder: [
      0.073,
      0,
      [
        [1, 1],
        [2, 0.13],
        [3, 0.19],
        [4, 0.05],
      ],
    ],
    viol: [
      0.26,
      0,
      [
        [1, 1],
        [1.006, 0.44],
        [2, 0.52],
        [3, 0.34],
        [5, 0.09],
      ],
    ],
    quill: [
      0.002,
      0.37,
      [
        [1, 1],
        [2.003, 0.74],
        [3.007, 0.52, 0.22],
        [4.01, 0.38, 0.16],
        [7, 0.25, 0.06],
      ],
    ],
    piano: [
      0.009,
      0.86,
      [
        [1, 1],
        [1.0016, 0.51],
        [2.002, 0.36, 0.3],
        [3.009, 0.12, 0.16],
        [4.02, 0.06, 0.08],
      ],
    ],
    celesta: [
      0.006,
      0.54,
      [
        [1, 1],
        [2.01, 0.18],
        [5.43, 0.36, 0.13],
      ],
    ],
    brass: [
      0.16,
      0,
      [
        [1, 0.83],
        [2, 0.64],
        [3, 0.31],
        [4, 0.12],
        [5, 0.04],
      ],
    ],
    vibes: [
      0.008,
      1.13,
      [
        [1, 1],
        [4, 0.15, 0.28],
        [9.98, 0.06, 0.082],
      ],
    ],
    bass: [
      0.026,
      0.62,
      [
        [1, 1],
        [2, 0.37],
        [3, 0.2, 0.19],
      ],
    ],
    tine: [
      0.011,
      0.92,
      [
        [1, 1],
        [2, 0.24],
        [3, 0.13],
        [7.012, 0.17, 0.12],
      ],
    ],
    pad: [
      0.58,
      0,
      [
        [1, 1],
        [0.995, 0.42],
        [2.005, 0.27],
        [3, 0.12],
      ],
    ],
    crystal: [
      0.054,
      0.73,
      [
        [1, 1],
        [1.003, 0.3],
        [2, 0.2, 0.4],
        [3, 0.07, 0.2],
      ],
    ],
    choir: [
      0.65,
      0,
      [
        [1, 0.65],
        [1.004, 0.42],
        [2, 0.52],
        [2.008, 0.37],
        [3, 0.31],
        [4, 0.09],
      ],
    ],
    glass: [
      0.21,
      1.74,
      [
        [1, 1],
        [1.001, 0.56],
        [2, 0.17],
        [4.003, 0.08],
      ],
    ],
  };
  const STRINGS = { zither: ['dulcimer', 50, 3, 1.5], viols: ['viols', 38, 3, 1], guitar: ['lute', 38, 3, 1.5] };
  function note(w, ins, t, len, m, g) {
    if (STRINGS[ins]) {
      const [n, lo, step, v] = STRINGS[ins],
        k = lo + Math.round((m - lo) / step) * step;
      w.events.push({ at: t, len: Math.min(len, 2.7), key: `i:${n}:${k}`, speed: 2 ** ((m - k) / 12), gain: g * v, release: len * 0.35 });
      return;
    }
    const [attack, decay, partials] = voices[ins],
      f = pitch(m);
    const vibrato = decay ? null : [4.4 + w.r(), 0.0022];
    if (ins === 'recorder') w.air(t, len, f * 4, f * 3, g * 0.1, { attack, release: len * 0.4, q: 2 });
    if (ins === 'lute' || ins === 'quill') w.air(t, 0.04, 2400, 750, g * 0.19, { decay: 0.009 });
    const scoop = ins === 'brass' ? 0.96 : ins === 'choir' ? 0.988 : 1;
    for (const [p, gain, damping = decay] of partials) {
      if (p * f > 7400) continue;
      w.tone(t, len, f * p * scoop, f * p, g * gain, {
        glide: scoop === 1 ? 0 : attack * 0.66,
        attack: Math.min(attack, len / 4),
        decay: damping,
        release: len * (decay ? 0.27 : 0.4),
        vibrato,
        pulse: ins === 'vibes' ? [4.3, 0.21] : null,
      });
    }
  }

  // Eight bars each. Bass and answering line in semitones from home.
  // A missing answer leaves a breath. The last bar rings into the first.
  const scores = {
    // Bar length, home, accompaniment, lead, bass line, first and second answers, offbeat
    medieval: [4.5, 50, 'lute', 'recorder', [0, 0, 5, 3, 0, 5, -2, 0], [7, 12, 14, 10, 7, 17, 14, 12], [10, null, 12, 7, 15, 15, 10, null], 0.5],
    gunpowder: [4, 48, 'viol', 'quill', [0, 3, -2, 0, 5, 3, -5, 0], [15, 10, 14, 7, 12, 15, 14, 7], [12, 15, 17, null, 17, 10, 11, 12], 0.375],
    industrial: [4.25, 51, 'piano', 'piano', [0, 7, 5, 0, 9, 4, 5, 7], [16, 14, 9, 7, 12, 11, 9, 14], [19, 11, 12, null, 16, 14, null, 11], 0.625],
    worldwar: [5, 46, 'brass', 'piano', [0, -2, -4, -5, 0, 3, 5, -5], [7, 10, 15, 14, 12, 10, 12, 7], [12, null, 12, 10, 15, 7, 14, null], 0.5],
    modern: [4, 45, 'bass', 'tine', [0, 5, 3, -2, 0, 3, 5, 7], [19, 15, 14, 10, 12, 19, 17, 14], [15, 12, null, 14, 15, 22, 12, null], 0.625],
    future: [4.75, 49, 'pad', 'crystal', [0, 7, 9, 4, 2, 9, 7, 0], [16, 11, 9, 16, 14, 21, 19, 12], [14, 7, 12, null, 9, 16, 14, null], 0.375],
    space: [6, 43, 'choir', 'glass', [0, 5, 10, 3, 0, -2, 5, 0], [12, 19, 17, 15, 10, 14, 12, 7], [19, null, 22, 19, 15, null, 17, null], 0.5],
  };
  // What the left hand does, by age: broken chords of a harpsichord, a waltz in a parlour, brushes and a plucked bass, a guitar over a slow beat, a machine that counts, far lights.
  // Only root, fifth and octave: they fit every tune note.
  const pluck = (w, ins, at, len, m, g) => note(w, ins, at + 0.022 * w.r(), len, m, g * (0.65 + 0.6 * w.r())); // a hand, no clockwork
  const manner = {
    medieval() {},
    gunpowder(w, t, bar, root) {
      [0, 7, 12, 7, 0, 7, 12, 19].forEach((x, k) => pluck(w, 'zither', t + (k * bar) / 8, bar * 0.4, root + 12 + x, k % 4 ? 0.13 : 0.2));
    },
    industrial(w, t, bar, root) {
      for (let k = 0; k < 6; k++) {
        const at = t + (k * bar) / 6;
        if (k % 3) for (const x of [7, 12]) pluck(w, 'piano', at, bar * 0.14, root + 12 + x, 0.11);
        else pluck(w, 'piano', at, bar * 0.4, root + (k ? 7 : 0), 0.24);
      }
    },
    worldwar(w, t, bar, root) {
      for (let k = 0; k < 4; k++) {
        const at = t + (k * bar) / 4;
        pluck(w, 'bass', at, bar * 0.24, root + [0, 7, 12, 7][k], 0.24);
      }
    },
    modern(w, t, bar, root) {
      [0, 12, 19, 12, 7, 12, 19, 12].forEach((x, k) => pluck(w, 'guitar', t + (k * bar) / 8, bar * 0.5, root + x, 0.2));
      for (const k of [0, 0.5]) hit(w, t + k * bar, 52, 0.13, 0.06);
    },
    future(w, t, bar, root) {
      [0, 7, 12, 19, 24, 19, 12, 7, 0, 7, 12, 19].forEach((x, k) => pluck(w, 'crystal', t + (k * bar) / 12, bar * 0.16, root + 12 + x, 0.09));
    },
    space(w, t, bar, root) {
      pluck(w, 'glass', t + bar * 0.55, bar * 0.8, root + 36, 0.07);
      pluck(w, 'glass', t + bar * 0.8, bar * 0.8, root + 43, 0.05);
    },
  };
  function music(w, [bar, home, low, high0, bass, line, answer, off], age) {
    const high = { gunpowder: 'viols' }[age] ?? high0,
      up = age === 'worldwar' ? 12 : 0,
      loud = { gunpowder: 1.1, worldwar: 0.7, industrial: 0.8 }[age] ?? 1;
    for (let i = 0; i < 8; i++) {
      const t = i * bar,
        root = home + bass[i],
        v = 0.8 + 0.2 * w.r();
      const own = age !== 'medieval';
      manner[age](w, t, bar, root);
      note(w, low, t, bar * 1.12, root, (own ? (age === 'worldwar' ? 0.15 : 0.24) : 0.46) * v);
      note(w, low, t + bar * 0.25, bar * 0.87, root + 7, (own ? 0.14 : 0.26) * v);
      if (!own) note(w, low, t + bar * 0.67, bar * 0.65, root + 12, 0.23);
      const at = t + bar * (i % 3 === 1 ? 0.21 : 0.09);
      note(w, high, at, bar * (answer[i] === null ? 0.86 : off + 0.14), home + up + line[i], 0.45 * v * loud);
      if (answer[i] !== null) note(w, high, at + bar * off, bar * 0.56, home + up + answer[i], 0.31 * v * loud);
    }
  }

  for (const [age, place] of Object.entries(places)) {
    const score = scores[age],
      [bar, home, , , , line] = score,
      lead = { industrial: 'celesta', worldwar: 'vibes' }[age] ?? score[3];
    add('city_' + age, age, 'bed', 12, (w) => street(w, place, false, age));
    add('bustle_' + age, age, 'bed', 12, (w) => street(w, place, true, age));
    add('battle_' + age, age, 'bed', 11.28, (w) => battle(w, place));
    add('music_' + age, age, 'music', 8 * bar, (w) => music(w, score, age));
    add('chime_' + age, age, 'one', 0.79, (w) => {
      note(w, lead, 0, 0.32, home + line[0] + 12, 0.71);
      note(w, lead, 0.105, 0.66, home + 24, 1);
    });
  }

  // ----- more of the street: what tells one age from the next
  add('press', 'gunpowder', 'one', 2.4, (w) => {
    for (let i = 0; i < 3; i++) {
      const t = i * 0.78;
      w.sample(t, 0.5, 's:creak:0', 1.25, 0.5);
      hit(w, t + 0.36, 92, 0.8, 0.06);
      w.air(t + 0.37, 0.1, 1500, 400, 0.7, { decay: 0.03 });
      w.air(t + 0.55, 0.2, 2900, 1700, 0.3, { attack: 0.06 });
    }
  });
  add('coach', 'gunpowder', 'one', 2.9, (w) => {
    hooves(w, 0, 0.8);
    hooves(w, 1.45, 0.62);
    for (let i = 0; i < 9; i++) metal(w, 0.1 + i * 0.29 + w.r() * 0.05, 1720 + w.r() * 260, 0.04, 0.3);
    w.air(0, 2.9, 200, 160, 0.4, { attack: 0.7, release: 1.2 });
  });
  add('street_radio', 'worldwar', 'one', 2.95, (w) => {
    // a dance band behind a window: only the middle of the sound comes through
    const bar = [57, 60, 64, 67, 69, 67, 64, 60];
    for (let i = 0; i < 8; i++) {
      const t = 0.05 + i * 0.33 + (i % 2) * 0.07;
      for (const p of [2, 3, 4]) w.tone(t, 0.3, pitch(bar[i]) * p, pitch(bar[i]) * p, 0.5 / p, { attack: 0.03, release: 0.14 });
      if (i % 2) for (const m of [57, 60, 64]) w.tone(t, 0.12, pitch(m) * 2, pitch(m) * 2, 0.16, { decay: 0.05 });
      w.air(t, 0.07, 1900, 1500, 0.16, { decay: 0.02 });
    }
    w.air(0, 2.9, 1500, 1400, 0.1, { attack: 0.2, release: 0.5 });
  });
  add('crossing', 'modern', 'one', 2.2, (w) => {
    for (let i = 0; i < 6; i++) w.tone(i * 0.36, 0.09, 960, 960, 0.6, { attack: 0.006, release: 0.03 });
    w.air(0, 2.1, 300, 220, 0.18, { attack: 0.5, release: 0.9 });
  });
  add('tram', 'future', 'one', 2.9, (w) => {
    shuttle(w, 0, 0.7);
    for (const [t, m] of [
      [0.9, 76],
      [1.15, 81],
    ])
      note(w, 'crystal', t, 1.1, m, 0.42);
  });
  add('officer_whistle', 'industrial', 'one', 1.25, (w) => {
    for (const [t, len] of [
      [0, 0.22],
      [0.3, 0.85],
    ])
      for (const f of [1650, 1745]) w.tone(t, len, f * 0.96, f, 0.6, { attack: 0.02, release: 0.09, glide: 0.03, pulse: [31, 0.55] });
    w.air(0, 1.2, 2600, 2400, 0.08, { attack: 0.02 });
  });
  // the horn of the army in later ages: a bugle, then two soft notes of a loudspeaker
  add('bugle', 'industrial', 'one', 2.3, (w) => {
    for (const [t, len, m] of [
      [0, 0.24, 58],
      [0.26, 0.24, 58],
      [0.52, 1.6, 65],
    ])
      for (const [p, g] of [
        [1, 0.7],
        [2, 0.55],
        [3, 0.3],
        [4, 0.13],
        [5, 0.05],
      ])
        w.tone(t, len, pitch(m) * p * 0.985, pitch(m) * p, g, { glide: 0.03, attack: 0.045, release: len * 0.5, vibrato: [5, 0.003] });
  });
  add('call_tone', 'modern', 'one', 1.9, (w) => {
    for (const [t, m] of [
      [0, 62],
      [0.42, 69],
    ])
      for (const [p, g] of [
        [1, 1],
        [2, 0.22],
        [3, 0.08],
      ])
        w.tone(t, 1.4, pitch(m) * p, pitch(m) * p, g, { attack: 0.03, decay: 0.42, release: 0.5 });
  });
  // ----- more of the fight
  add('shell_burst', 'industrial', 'one', 1.7, (w) => {
    hit(w, 0, 62, 1, 0.12);
    w.air(0, 1.2, 1500, 120, 1.2, { attack: 0.002, glide: 0.09, decay: 0.2 });
    for (let i = 0; i < 9; i++) w.air(0.12 + w.r() * 0.8, 0.12, 900 + w.r() * 900, 300, 0.24, { decay: 0.03 });
  });
  add('flamer', 'worldwar', 'one', 1.9, (w) => {
    w.air(0, 1.85, 420, 900, 1.2, { attack: 0.12, release: 0.8, pulse: [17, 0.35] });
    w.air(0.05, 1.8, 130, 90, 1.1, { attack: 0.2, release: 0.9 });
  });
  add('orbital_strike', 'space', 'one', 2.98, (w) => {
    w.tone(0, 0.5, 2400, 180, 0.4, { glide: 0.16, attack: 0.02, pulse: [40, 0.5] });
    boom(w, 0.16, 38, 1.1);
    w.air(0.2, 2.7, 210, 45, 1.2, { attack: 0.2, decay: 0.9, release: 1.2 });
    w.tone(0.18, 2.4, 66, 31, 0.6, { attack: 0.05, glide: 0.4, decay: 0.8 });
  });
  // ----- under the finger: a short dry touch in the matter of the age
  const touch = {
    gunpowder: (w) => {
      w.air(0, 0.05, 3600, 2500, 0.8, { attack: 0.008, q: 1.6 });
      w.air(0.055, 0.045, 2900, 3900, 0.6, { attack: 0.01, q: 1.6 });
    },
    industrial: (w) => {
      hit(w, 0, 210, 0.6, 0.012);
      metal(w, 0.006, 930, 0.5, 0.08);
    },
    worldwar: (w) => {
      metal(w, 0, 1480, 0.4, 0.05);
      metal(w, 0.045, 1180, 0.32, 0.05);
    },
    modern: (w) => {
      hit(w, 0, 260, 0.6, 0.009);
      w.air(0, 0.03, 1900, 1200, 0.6, { decay: 0.007 });
    },
    future: (w) => {
      for (const f of [2093, 3140]) w.tone(0, 0.13, f, f, 0.5, { attack: 0.002, decay: 0.022 });
    },
    space: (w) => {
      w.air(0, 0.2, 1300, 2100, 0.3, { attack: 0.05, release: 0.12 });
      w.tone(0.01, 0.2, 1046, 1046, 0.6, { attack: 0.03, release: 0.13 });
    },
  };
  for (const [age, f] of Object.entries(touch)) add('click_' + age, age, 'one', 0.24, f);

  // ----- more music. Two further quiet pieces for each age, one for danger that is near and one for a fight.
  // Every note is counted from home; the bass carries open fifths, so a tune note stands on 0 3 4 7 9 10 or 12 above it, or passes.
  const more = {
    gunpowder: [
      [
        [0, 5, 3, -2, 0, 8, 7, 0],
        [12, 8, 7, 10, 15, 12, 14, 12],
        [7, 12, 10, 14, null, 15, 10, null],
      ],
      [
        [0, 7, 8, 3, 5, 0, 7, 0],
        [15, 14, 12, 7, 8, 12, 10, 7],
        [12, 10, null, 10, 12, 15, 14, null],
      ],
    ],
    industrial: [
      [
        [0, 9, 5, 7, 0, 2, 7, 0],
        [7, 12, 14, 11, 16, 14, 11, 12],
        [12, 16, null, 14, 19, 17, 14, null],
      ],
      [
        [0, 5, 0, 7, 9, 5, 7, 0],
        [19, 17, 16, 14, 12, 9, 11, 7],
        [16, 21, null, 11, 16, 12, 14, null],
      ],
    ],
    worldwar: [
      [
        [0, 8, 5, 7, 0, 3, 7, 0],
        [12, 15, 8, 14, 7, 10, 14, 12],
        [null, 12, null, 10, 15, null, 10, null],
      ],
      [
        [0, -2, 3, 0, 5, 8, 7, 0],
        [3, 5, 7, 12, 8, 12, 10, 7],
        [7, 10, null, 15, null, 15, 14, null],
      ],
    ],
    modern: [
      [
        [0, -4, 3, -2, 0, -4, 5, 7],
        [15, 12, 10, 14, 19, 15, 17, 14],
        [12, 15, 14, null, 22, 20, null, 10],
      ],
      [
        [0, 3, 5, 0, 8, 3, 7, 0],
        [7, 10, 12, 15, 12, 7, 10, 12],
        [10, 14, 15, null, 15, 10, null, 19],
      ],
    ],
    future: [
      [
        [0, 5, 9, 7, 0, 2, 5, 7],
        [12, 9, 16, 14, 19, 14, 12, 11],
        [16, 12, null, 11, 16, 17, null, 14],
      ],
      [
        [0, 4, 9, 5, 0, 7, 5, 0],
        [19, 16, 12, 9, 16, 14, 17, 12],
        [12, 11, 16, null, 19, null, 12, 7],
      ],
    ],
    space: [
      [
        [0, 7, 5, 0, -2, 5, 3, 0],
        [19, 14, 12, 16, 10, 17, 15, 12],
        [null, 10, 17, null, 14, null, 19, null],
      ],
      [
        [0, 3, -2, 5, 0, 10, 5, 0],
        [7, 15, 14, 12, 19, 17, 21, 19],
        [12, null, 10, null, 16, 14, null, 12],
      ],
    ],
  };
  // Skin, snare and iron by age, all from the same three strokes.
  function beat(w, t, kind, g) {
    if (kind === 'deep') hit(w, t, 58, g, 0.11);
    else if (kind === 'snare') {
      hit(w, t, 185, 0.4 * g, 0.03);
      w.air(t, 0.2, 2600, 1500, 0.55 * g, { attack: 0.001, decay: 0.045 });
    } else metal(w, t, 1900, 0.16 * g, 0.12);
  }
  // Low repeated notes with a line that climbs and falls back. fight: a drum on every stroke, a second voice, shorter bars.
  function alarm(w, age, fight) {
    const [, home, low, high] = scores[age],
      steps = fight ? [0, 0, 3, 0, 5, 3, -2, 0, 0, 0, 3, 5, 8, 7, 3, -2] : [0, 0, 1, 0, 3, 0, -2, -1, 0, 0, 3, 0],
      bar = fight ? 2 : 2.6,
      long = !voices[low][1];
    steps.forEach((s, i) => {
      const t = i * bar,
        root = home + s;
      if (long) note(w, low, t, bar * 1.05, root, fight ? 0.42 : 0.4);
      for (let k = 0; k < (fight ? 8 : 4); k++) {
        const at = t + (k * bar) / (fight ? 8 : 4);
        if (!long) note(w, low, at, bar * 0.3, root + (k % 4 === 3 ? 12 : 0), 0.3 + (k % 4 ? 0 : 0.14));
        else hit(w, at, 73, k % 4 ? 0.1 : 0.2, 0.05);
      }
      beat(w, t, 'deep', fight ? 0.62 : 0.34);
      if (fight) {
        for (const [k, x, g] of [
          [3, 'snare', 0.2],
          [4, 'snare', 0.42],
          [6, 'deep', 0.4],
          [7, 'snare', 0.26],
        ])
          beat(w, t + (k * bar) / 8, x, g);
        for (let k = 0; k < 4; k++) beat(w, t + (k * bar) / 4, 'iron', 0.5);
      }
      if (i % (fight ? 2 : 3) === (fight ? 0 : 1)) {
        const up = fight ? [0, 7, 12, 10, 12, 15, 12, 7][(i / 2) | 0] : [7, 8, 10, 7][(i / 3) | 0];
        note(w, high, t + bar * 0.25, bar * 1.1, home + 12 + up, 0.34);
        if (fight) note(w, high, t + bar * 1.25, bar * 0.6, home + 12 + up - (i % 4 ? 2 : 5), 0.26);
      }
    });
  }
  for (const [age, two] of Object.entries(more)) {
    const [bar, home, low, high, , , , off] = scores[age];
    two.forEach(([bass, line, answer], i) => {
      const b = bar * (i ? 1.08 : 0.94);
      add(`music${i + 2}_${age}`, age, 'music', Math.round(8 * b * 100) / 100, (w) =>
        music(w, [b, home + (i ? 2 : -2), low, high, bass, line, answer, off], age),
      );
    });
    add('near_' + age, age, 'music', 31.2, (w) => alarm(w, age, false));
    add('war_' + age, age, 'music', 32, (w) => alarm(w, age, true));
  }

  return { SOUNDS: AGE_SOUNDS, cityLevels, TUNES: { scores, more } };
}
export const { SOUNDS: AGE_SOUNDS, cityLevels, TUNES } = forge_age(forge);

// All of one age at once, into a bank (tests). In the game age_sound.js makes only what is used, one sound at a time.
export function* bakeAge(age, bank) {
  for (const [id, sound] of Object.entries(AGE_SOUNDS)) {
    if (sound.age !== age) continue;
    const key = (sound.kind === 'one' ? 's:' : 'l:') + id + ':0';
    if (!bank.has(key) && !bank.raw.has(key)) bank.keep(key, yield* sound.make());
  }
}
