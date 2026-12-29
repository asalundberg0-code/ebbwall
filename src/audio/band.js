// The band: decides what is played and when, and gives every note to its player. It changes piece on a bar, remembers what it chose, and leaves silence between the calm pieces.
import { PIECES, CALM, arrange } from './score.js';
import { sampleKey, pieceKeys, synth } from './bank.js';
// where each player sits: loudness, left or right, how much of the hall one hears, how long a note rings on
const SEAT = {
  lute: [0.78, -0.22, 0.2, 0.22],
  harp: [0.72, 0.3, 0.28, 0.9],
  dulcimer: [0.66, 0.18, 0.34, 1.2],
  pipe: [0.5, -0.08, 0.3, 0.05],
  fiddle: [0.5, 0.22, 0.28, 0.08],
  viol: [0.62, -0.3, 0.24, 0.1],
  viols: [0.52, 0.1, 0.36, 0.22],
  choir: [0.62, 0, 0.46, 0.3],
  hum: [0.6, -0.05, 0.42, 0.35],
  horn: [0.56, 0.34, 0.44, 0.12],
  horns: [0.6, 0.3, 0.34, 0.12],
  shawm: [0.36, -0.34, 0.26, 0.05],
  glass: [0.4, 0.05, 0.46, 0.7],
  wheel: [0.44, -0.12, 0.16, 0.4],
  war: [1.05, 0, 0.3, 0],
  frame: [0.62, 0.16, 0.18, 0],
  tap: [0.5, -0.2, 0.2, 0],
  tabor: [0.5, -0.26, 0.2, 0],
  jing: [0.36, 0.36, 0.2, 0],
  clap: [0.5, -0.1, 0.24, 0],
  toll: [0.7, 0.12, 0.5, 0],
  bells: [0.42, 0.2, 0.5, 1.5],
};
const AHEAD = 0.9,
  RANK = (id) =>
    id === 'battle' || id === 'lastwar'
      ? 4
      : id === 'victory' || id === 'defeat' || id === 'ended'
        ? 3
        : id === 'near'
          ? 2
          : SPECIAL.has(id) || id.startsWith('king_')
            ? 1
            : 0,
  SPECIAL = new Set(['wedding', 'birth', 'funeral', 'heir', 'feast', 'march', 'title', 'house']);

export class Band {
  constructor(A, bank, out, hall) {
    Object.assign(this, { A, bank, out, hall });
    this.seats = {};
    this.live = [];
    this.now = null;
    this.queue = [];
    this.rest = 0;
    this.seed = 1 + ((Math.random() * 997) | 0);
    this.last = '';
    this.danger = 0;
    this.dangerT = 0;
    this.warT = 0;
    this.war = false;
    this.close = false;
    this.wait = [];
    this.takes = {};
    this.season = -1;
    this.log = [];
    this.marchT = -1e9;
    this.old = {};
  }
  seat(ins) {
    let s = this.seats[ins];
    if (s) return s;
    const A = this.A,
      [v, pan, wet] = SEAT[ins],
      g = A.createGain(),
      p = A.createStereoPanner(),
      w = A.createGain();
    g.gain.value = v;
    p.pan.value = pan;
    w.gain.value = wet;
    g.connect(p);
    p.connect(this.out);
    p.connect(w);
    w.connect(this.hall);
    return (this.seats[ins] = g);
  }
  far() {
    if (this.farSeat) return this.farSeat;
    const A = this.A,
      f = A.createBiquadFilter(),
      w = A.createGain(),
      g = A.createGain();
    f.type = 'lowpass';
    f.frequency.value = 950;
    w.gain.value = 0.9;
    g.gain.value = 0.35;
    f.connect(g);
    g.connect(this.out);
    f.connect(w);
    w.connect(this.hall);
    return (this.farSeat = f);
  }
  // one note
  strike(e, t, loud = 1) {
    const A = this.A,
      take = (this.takes[e.ins] = (this.takes[e.ins] ?? -1) + 1 + (e.m === null && Math.random() < 0.4 ? 1 : 0)),
      S = this.bank.buf.get(sampleKey(e.ins, e.m, take));
    if (!S) return;
    const I = synth.INST[e.ins],
      s = A.createBufferSource(),
      g = A.createGain(),
      rel = SEAT[e.ins][3],
      v = e.v * loud;
    s.buffer = S.b;
    const k = +sampleKey(e.ins, e.m, take).split(':')[2];
    s.playbackRate.value = I.takes ? 1 + (Math.random() - 0.5) * 0.03 : 2 ** ((e.m - k) / 12) * (1 + (Math.random() - 0.5) * 0.0016);
    s.connect(g);
    g.connect(e.far ? this.far() : this.seat(e.ins));
    let end;
    if (S.loop) {
      s.loop = true;
      s.loopStart = S.loop[0];
      s.loopEnd = S.loop[1];
      const d = Math.max(0.06, e.d - (e.slur ? 0 : 0.02)),
        off = e.slur ? 0.09 : 0;
      if (off) {
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(v * 0.92, t + 0.035);
      } else {
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(v * 0.95, t + 0.004);
      }
      if (d > 0.7) {
        g.gain.linearRampToValueAtTime(v * 1.06, t + d * 0.5);
        g.gain.linearRampToValueAtTime(v * 0.8, t + d);
      } else g.gain.setValueAtTime(v * 0.92, t + Math.max(0.04, d));
      g.gain.setTargetAtTime(0, t + Math.max(0.045, d) + 0.001, rel);
      end = t + d + rel * 7 + 0.05;
      s.start(t, off);
      s.stop(end);
    } else {
      const len = S.b.duration / s.playbackRate.value;
      g.gain.setValueAtTime(v, t);
      if (rel && e.d + rel < len) g.gain.setTargetAtTime(0, t + e.d + rel * 0.5, rel);
      end = Math.min(t + len, rel ? t + e.d + rel * 8 : 1e9);
      s.start(t);
      if (rel) s.stop(end);
    }
    const x = { s, g, end, t };
    s.onended = () => {
      s.disconnect();
      g.disconnect();
      const i = this.live.indexOf(x);
      if (i >= 0) this.live.splice(i, 1);
    };
    this.live.push(x);
  }
  // everybody lowers his instrument within `sec`
  hush(sec) {
    const t = this.A.currentTime;
    for (const x of this.live) {
      x.g.gain.cancelScheduledValues(t);
      if (x.t > t) {
        try {
          x.s.stop(t);
        } catch {}
        continue;
      }
      x.g.gain.setTargetAtTime(0, t, sec / 3);
      try {
        x.s.stop(t + sec * 1.7);
      } catch {}
    }
    this.wait = [];
    this.now = null;
  }
  begin(id, t) {
    this.seed++;
    const P = arrange(id, this.seed);
    this.now = { id, P, bar: 0, t, on: {}, round: P.round, loops: 0 };
    this.last = id;
    this.log.push([+t.toFixed(2), id]);
    if (this.log.length > 60) this.log.shift();
  }
  // ask for a piece: it comes at the next good moment. now = it may break off a calm one
  ask(id, delay = 0) {
    if (!PIECES[id]) return false;
    if (this.now?.id === id || this.queue.some((q) => q.id === id)) return false;
    this.bank.need(pieceKeys(id));
    this.queue.push({ id, at: this.A.currentTime + delay, till: this.A.currentTime + delay + 40 });
    return true;
  }
  // is this line of the piece playing in this bar? It stays as it was unless the heat has really changed; tunes come in and go out only at a phrase
  plays(e, N, phrase, M) {
    if (e.layer === undefined) return true;
    const k = e.ins + e.what.slice(0, 9) + (e.tide || 0),
      was = N.on[k];
    if (was !== undefined && N.at?.[k] === N.count) return was;
    (N.at ??= {})[k] = N.count;
    const tune = e.what === 'tune' || /:/.test(e.what),
      h = Math.max(M.heat || 0, N.P.floor);
    if (was !== undefined && tune && !phrase) return was;
    if (was === undefined && tune && !phrase) return false;
    let on = h >= e.layer - (was ? 0.14 : 0);
    if (e.tide === 1 && (M.tide || 0) < (was ? -0.38 : -0.22)) on = false;
    if (e.tide === -1 && (M.tide || 0) >= (was ? -0.1 : -0.22) && N.id !== 'lastwar') on = false;
    return (N.on[k] = on);
  }
  // what the hour wants to hear
  calm(M) {
    const s = ['spring', 'summer', 'autumn', 'winter'][M.season ?? 0],
      L =
        M.state === 'title'
          ? ['title', 'day']
          : M.feast
            ? ['feast']
            : (M.grief || 0) > 0.5
              ? CALM.grief
              : (M.hunger || 0) > 0.45
                ? M.season === 3
                  ? ['hunger', 'winter']
                  : CALM.hunger
                : M.night
                  ? CALM.night
                  : M.state === 'land' || M.season !== undefined
                    ? CALM[s]
                    : ['day', 'summer'];
    if (L.length === 1 || (M.state === 'title' && !this.log.length)) return L[0];
    const other = L.filter((x) => x !== this.last);
    return other.length === L.length ? (Math.random() < 0.65 ? L[0] : L[1]) : other[(Math.random() * other.length) | 0];
  }
  tick(dt, M) {
    const A = this.A,
      t = A.currentTime,
      war = (M.battle || 0) > 0 && t >= (this.truce || 0);
    // memory: war begins at once and ends after a breath; danger has to last before it is believed, and to be gone for a while before it is forgotten
    if (war) {
      this.warT = t;
      this.war = true;
    } else if (this.war && t - this.warT > 2.5) {
      this.war = false;
      if ((M.danger || 0) < 0.2) this.close = false;
    }
    const D = M.danger || 0,
      told = this.queue.some((x) => x.id === 'victory' || x.id === 'defeat');
    if (D >= 0.2) {
      if (!this.close) {
        this.dangerT += dt;
        if (this.dangerT > 1.6) {
          this.close = true;
          this.dangerT = 0;
        }
      } else this.dangerT = 0;
    } else if (D < 0.12 && this.close) {
      this.dangerT += dt;
      if (this.dangerT > 11) {
        this.close = false;
        this.dangerT = 0;
      }
    } else if (!this.close) this.dangerT = 0;
    if (M.march && !this.old.march && t - this.marchT > 240 && !this.war && !this.close) {
      this.marchT = t;
      this.ask('march', 0.5);
    }
    if (M.feast && !this.old.feast) this.rest = Math.min(this.rest, t + 1);
    if (this.season !== M.season && M.season !== undefined) {
      if (this.season >= 0 && !M.quiet) this.rest = Math.min(this.rest, t + 5);
      this.season = M.season;
    }
    if (this.old.state && this.old.state !== M.state && (this.old.state === 'title' || M.state === 'title')) {
      if (this.now && RANK(this.now.id) < 2) this.hush(3.5);
      this.rest = t + (M.state === 'title' ? 1.5 : 9);
      this.queue = [];
    }
    this.old = { march: M.march, feast: M.feast, state: M.state };
    this.queue = this.queue.filter((q) => q.till > t);
    const N = this.now,
      q = this.queue.find((q) => q.at <= t + 0.3),
      top = q && (!this.war || q.id === 'victory' || q.id === 'defeat') ? q : null;
    let want = top ? top.id : this.war ? (M.last ? 'lastwar' : 'battle') : (this.close || M.state === 'seen') && !told ? 'near' : null;
    const rank = want ? RANK(want) : 0;
    if (want && (!N || N.id !== want)) {
      const mine = N ? RANK(N.id) : -1;
      if ((!N || rank > mine || N.round) && this.bank.ready(pieceKeys(want))) {
        let at = t + 0.12;
        if (N && N.round) {
          at = Math.max(at, Math.min(N.t, t + 3.2));
          this.wait = this.wait.filter((w) => w.t < at - 0.02);
          for (const x of this.live)
            if (x.t >= at - 0.02) {
              try {
                x.s.stop(t);
              } catch {}
            }
        } else if (N) {
          this.hush(rank >= 2 ? 0.7 : 1.6);
          at = t + (rank >= 2 ? 0.35 : 1.4);
        }
        this.now = null;
        this.begin(want, at);
        if (top) {
          this.queue = this.queue.filter((x) => x !== top);
          if (RANK(want) === 3) {
            this.war = this.close = false;
            this.truce = t + 6;
          }
        }
      } else if (!this.bank.ready(pieceKeys(want))) this.bank.need(pieceKeys(want));
    } else if (!want && N?.round) {
      const at = Math.max(t + 0.05, Math.min(N.t, t + 3.2)),
        was = N.id;
      this.wait = this.wait.filter((w) => w.t < at - 0.02);
      this.now = null;
      if (was !== 'near' && this.bank.ready(pieceKeys('ended'))) this.begin('ended', at);
      else this.rest = at + 16;
    } else if (!N && !want && t >= this.rest && M.state) {
      const id = this.calm(M);
      if (this.bank.ready(pieceKeys(id))) this.begin(id, t + 0.2);
      else this.bank.need(pieceKeys(id));
    }
    // write the next bars down a little ahead of time, then hand out the notes that are due
    const C = this.now;
    if (C)
      while (C.t < t + AHEAD) {
        if (C.bar >= C.P.bars.length) {
          if (C.round) {
            C.bar = 0;
            C.loops++;
          } else {
            const calm = RANK(C.id) === 0 || C.id === 'title' || C.id === 'house' || C.id.startsWith('king_');
            this.rest =
              C.t +
              (C.id === 'ended' ? 12 : M.feast ? 7 : calm ? (M.quiet ? 90 + Math.random() * 90 : 38 + Math.random() * 42) : 22 + Math.random() * 10);
            this.now = null;
            break;
          }
        }
        const B = C.P.bars[C.bar];
        C.count = (C.count || 0) + 1;
        if (C.t < t - 0.2) C.t = t + 0.05;
        for (const e of B.ev)
          if (this.plays(e, C, B.phrase, M))
            this.wait.push({ e, t: C.t + (e.t - B.t), id: C.id, v: C.round ? 0.46 + 0.28 * Math.max(M.heat || 0, C.P.floor) : 1 });
        C.t += B.len;
        C.bar++;
      }
    if (this.wait.length) {
      const keep = [];
      let n = 0;
      for (const w of this.wait)
        if (w.t < t + 0.45 && n < 26) {
          if (w.t > t - 0.06) {
            this.strike(w.e, Math.max(w.t, t + 0.002), w.v);
            n++;
          }
        } else keep.push(w);
      this.wait = keep;
    }
  }
}
