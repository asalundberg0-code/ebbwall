// The city and the land by ear: what goes on (loops) and what happens now and then (shots), all from one mood object. Few people or no bread: the same street, but thin.
import { beds, street, LOOPS, SOUNDS } from './age_sound.js';
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
  ramp = (v, a, b) => clamp((v - a) / (b - a));
// a loop with itself, half a turn later, on the other side
function wide(A, B) {
  const n = B.b.length;
  if (!B.b.getChannelData) return B.b;
  const a = B.b.getChannelData(0),
    b = A.createBuffer(2, n, B.b.sampleRate),
    h = n >> 1;
  b.copyToChannel(a, 0);
  b.copyToChannel(a.subarray(h), 1, 0);
  b.copyToChannel(a.subarray(0, h), 1, n - h);
  return b;
}
// The beds that never stop. A listener heard them as one hiss in every age: their top is cut, they lie lower and they breathe,
// so that the single sounds which tell the age stand over them
const BED_TOP = 1700,
  BED = 0.45;
const is_bed = (k) => ['wind', 'river', 'leaves', 'market', 'few'].includes(k) || k.startsWith('city_') || k.startsWith('bustle_');
export class Town {
  constructor(S) {
    this.S = S;
    this.loops = {};
    this.next = {};
    this.hour = null;
    this.rang = -99;
    this.busy = 0;
  }
  // how loud every loop wants to be: name -> [loudness, side]. Told apart from playing so that a test can read it
  want(M) {
    const n = M.near ?? {},
      g = (k) => n[k]?.[0] ?? 0,
      p = (k) => n[k]?.[1] ?? 0,
      h = M.hour ?? 12,
      s = M.season ?? 1,
      up = ramp(M.height ?? 40, 24, 130),
      rain = M.weather === 'rain',
      snow = M.weather === 'snow',
      cold = s === 3,
      war = M.battle ? 1 : 0,
      hide = war ? 0.12 : M.danger > 0.55 ? 0.35 : 1,
      day = ramp(h, 5.4, 7.2) * (1 - ramp(h, 19, 20.8)),
      eve = ramp(h, 17, 18.6) * (1 - ramp(h, 22.6, 23.6)),
      life = Math.sqrt(clamp((M.people ?? 40) / 260, 0.02, 1)),
      fed = 1 - 0.8 * (M.hunger || 0),
      joy = (0.35 + 0.65 * (M.cheer ?? 0.6)) * (1 - 0.5 * (M.grief || 0)),
      W = {};
    W.wind = [
      (0.055 + 0.28 * up) * (snow ? 0.55 : 1) * (M.weather === 'mist' ? 0.5 : 1) + (rain ? 0.1 : 0) + (cold ? 0.05 : 0) + (M.gale ? 0.2 : 0),
      0,
    ];
    W.howl = [cold ? (0.07 + 0.2 * up) * (snow ? 0.6 : 1) : up > 0.6 ? 0.05 * (up - 0.4) : 0, 0.1];
    if (M.gale) W.howl[0] = Math.max(W.howl[0], 0.2);
    W.leaves = [g('woods') * (cold ? 0.05 : s === 2 ? 0.34 : 0.26) * (1 - 0.4 * up), p('woods')];
    W.river = [g('water') * (cold ? 0.14 : 0.2), p('water')];
    W.rain = [rain ? 0.24 * (1 - 0.45 * g('homes')) : 0, 0];
    W.roofs = [rain ? 0.08 + 0.32 * Math.min(1, g('homes') * 2.2) : 0, p('homes')];
    W.crickets = [!rain && !cold && s > 0 ? (M.night ? (s === 1 ? 0.2 : 0.1) : eve * 0.05 * (s === 1)) : 0, -0.2];
    W.frogs = [M.night && !rain && (s === 0 || s === 1) ? Math.min(0.24, g('water') * 0.5 + g('marsh') * 0.8) : 0, p('water') || p('marsh')];
    W.bees = [day * (s < 2 && !rain ? 0.3 : 0) * g('bees'), p('bees')];
    W.market = [hide * day * life * fed * joy * (rain ? 0.6 : 1) * (g('market') * 0.4 + g('homes') * 0.1), p('market')];
    W.few = [
      hide * (0.3 + 0.7 * day) * g('homes') * (M.night ? 0.06 : 0.06 + 0.2 * (1 - fed) + 0.1 * (cold ? 1 : 0)) * (0.4 + 0.6 * life),
      p('homes'),
    ];
    W.tavern = [hide * eve * g('tavern') * 0.62 * joy * (0.35 + 0.65 * fed), p('tavern')];
    W.mill = [hide * (0.25 + 0.75 * day) * g('mill') * 0.5 * (cold ? 0.6 : 1), p('mill')];
    W.fire = [Math.min(0.5, (M.fires || 0) * 0.05 + (M.fires ? 0.1 : 0)) + (M.feast ? 0.14 : 0) + (cold && eve ? 0.1 * g('homes') : 0), 0];
    const men = clamp((M.men || 0) / 220),
      hit = clamp((M.blows || 0) / 46);
    W.roar = [war ? 0.1 + 0.42 * Math.sqrt(men) * (0.35 + 0.65 * hit) : 0, 0];
    W.fray = [war ? 0.52 * Math.sqrt(hit) * (0.5 + 0.5 * men) : 0, 0];
    W.column = [Math.max(war ? 0.3 * clamp((M.feet || 0) / 90) * (1 - 0.6 * hit) : 0, (n.column?.[0] ?? 0) * 0.62), n.column?.[1] ?? 0];
    return W;
  }
  // things that happen: [name, times a minute, loudness, side, more]
  events(M) {
    const n = M.near ?? {},
      g = (k) => n[k]?.[0] ?? 0,
      p = (k) => n[k]?.[1] ?? 0,
      h = M.hour ?? 12,
      s = M.season ?? 1,
      up = ramp(M.height ?? 40, 24, 130),
      low = 1 - 0.75 * up,
      rain = M.weather === 'rain',
      snow = M.weather === 'snow',
      cold = s === 3,
      war = !!M.battle,
      day = ramp(h, 5.4, 7) * (1 - ramp(h, 19, 20.6)),
      dawn = ramp(h, 4.4, 5.4) * (1 - ramp(h, 7.4, 9)),
      work = ramp(h, 6.2, 7.5) * (1 - ramp(h, 17.6, 19)),
      life = Math.sqrt(clamp((M.people ?? 40) / 260, 0.02, 1)),
      hun = M.hunger || 0,
      joy = (M.cheer ?? 0.6) * (1 - hun) * (1 - (M.grief || 0) * 0.7),
      E = [];
    const add = (name, rate, v, pan, x) => {
        if (rate > 0 && v > 0.012) E.push([name, rate, v, pan, x]);
      },
      any = () => Math.random() * 1.7 - 0.85;
    if (rain) add('thunder', (s === 1 ? 1.7 : 0.7) * (M.night ? 1.3 : 1) * (war ? 1.6 : 1), 0.55, any() * 0.5, { far: 0.4 });
    add('gust', (cold ? 2.2 : 0.7) + up * 1.6, (0.09 + 0.14 * up) * (snow ? 0.5 : 1), any());
    if (war) return E;
    // birds tell the season and the hour
    if (!rain && !snow) {
      const b = low * (0.6 + 0.4 * g('woods'));
      if (s < 2) {
        add('blackbird', dawn * 9 + day * (s === 0 ? 3 : 1.2), 0.15 * b, any(), { far: 0.35 });
        add('sparrow', day * (2 + 3 * g('homes')), 0.11 * low, any());
        add('lark', day * (s === 0 ? 2.4 : 1.5) * (1 - g('homes') * 0.6), 0.07, any(), { far: 0.6 });
      }
      if (s === 0) add('cuckoo', day * (0.8 + g('woods')), 0.12 * b, any(), { far: 0.7 });
      if (s === 1) add('swift', day * 1.2, 0.035, any(), { far: 0.6 });
      if (s === 2) {
        add('rooks', day * 1.6 + dawn * 2, 0.13, any(), { far: 0.6 });
        add('geese', day * 0.9, 0.15, any() * 0.6, { far: 0.6 });
        add('robin', day * 2.6, 0.09 * low, any());
        add('sparrow', day * 3, 0.09 * low, any());
      }
      if (cold) {
        add('raven', day * (1.5 + 2.5 * hun), 0.14, any(), { far: 0.5 });
        add('robin', day * 1.3, 0.08 * low, any());
      }
      add('owl', M.night ? 1.5 : 0, 0.12 * (cold ? 0.8 : 1), any(), { far: 0.55 });
      add('wolf', M.night && cold ? 0.7 + g('woods') * 0.5 : 0, 0.15, any(), { far: 1 });
    }
    add('cock', dawn * 3.2 * Math.min(1, g('homes') * 2.5 + g('fields')), 0.17 * low, p('homes'), { far: 0.3 });
    add('hen', day * 1.5 * g('homes') * fedly(hun), 0.12 * low, p('homes') + any() * 0.4);
    add('pig', day * 4 * g('pigs') + day * 0.8 * g('homes') * fedly(hun), 0.14 * low, p('pigs'));
    add('dog', (day * 0.4 + (M.night ? 0.5 : 0.1)) * Math.min(1, g('homes') * 2), 0.12 * low, p('homes') + any() * 0.5, { far: M.night ? 0.5 : 0.2 });
    add('moo', day * 4.5 * g('beasts'), 0.2, p('beasts'));
    add('baa', day * 6 * g('beasts'), 0.17, p('beasts'));
    add('whinny', day * 1.3 * g('horses'), 0.17, p('horses'));
    add('snort', 4 * g('horses'), 0.15, p('horses'));
    add('hoof', day * 2 * g('horses'), 0.12, p('horses'));
    // work
    add('smithy', work * 5 * g('smithy'), 0.22 * Math.min(1, g('smithy') * 1.4), p('smithy'), { beat: 'hammer' });
    add('wood', work * 7 * g('wood'), 0.24 * Math.min(1, g('wood') * 1.4), p('wood'), { beat: 'chop' });
    add('treefall', work * 0.35 * g('wood'), 0.3, p('wood'));
    add('quarry', work * 8 * g('quarry'), 0.22 * Math.min(1, g('quarry') * 1.5), p('quarry'), { beat: 'pick' });
    add('building', work * 8 * g('build'), 0.2, p('build'), { beat: Math.random() < 0.6 ? 'mallet' : 'saw' });
    add('bakebell', dawn * 3 * g('bakery'), 0.13, p('bakery'));
    add('bubble', day * 2.4 * g('brew'), 0.15, p('brew'));
    add('cart', day * life * (1.6 * g('carts') + 0.5 * g('homes') + 0.3 * g('market')), 0.16 * low, p('carts') || p('homes'));
    add('drill', work * 2.2 * g('drill'), 0.15, p('drill'), { beat: 'shield' });
    // people: laughing when things go well, coughing when they do not
    add('hawker', day * 3.4 * g('market') * life * (1 - hun) * (rain ? 0.5 : 1), 0.14 * low, p('market') + any() * 0.4, { far: 0.4 });
    add('child', day * 0.5 * g('homes') * life * joy * (rain || (snow && !cold) ? 0.4 : 1), 0.12 * low, p('homes') + any() * 0.5, { far: 0.5 });
    add('laugh', (day * 0.5 + ramp(h, 17, 19) * (1 - ramp(h, 22, 23.5)) * 5 * g('tavern')) * g('homes') * joy, 0.12 * low, p('homes') + any() * 0.4);
    add('cough', (cold ? 2.2 : 0.15) * g('homes') * life + 7 * hun * g('homes'), 0.13 * low, p('homes') + any() * 0.5);
    add('baby', (0.2 + 1.6 * hun) * g('homes') * life, 0.09 * low, p('homes') + any() * 0.4);
    add('sob', (2.4 * (M.grief || 0) + 1.5 * hun) * g('homes'), 0.1 * low, p('homes'));
    if ((M.unrest || 0) > 0.3) add('shout', 2.6 * M.unrest * g('homes'), 0.14 * low, p('homes'));
    if (M.feast) {
      add('cheer', 5, 0.22 * low, p('homes'));
      add('laugh', 9, 0.15 * low, any() * 0.5);
    }
    return E;
    function fedly(x) {
      return 1 - 0.85 * x;
    }
  }
  // the chapel rings at six, at noon, at six in the evening, and once for the night. Told by how many and how fast
  bells(M) {
    const h = M.hour,
      was = this.hour;
    this.hour = h;
    if (was === null || h === undefined || M.battle) return;
    for (const [at, n, gap, v] of [
      [6, 3, 1.5, 0.9],
      [12, 6, 1.15, 1],
      [18, 4, 2.1, 0.9],
      [21, 1, 0, 0.75],
    ])
      if (was < at && h >= at && h - was < 3) {
        const c = M.near?.chapel,
          v0 = (c?.[0] ?? 0) * 1.1 + (M.state === 'land' ? 0.06 * (M.near?.homes?.[0] ?? 0) : 0);
        if (v0 < 0.012 || this.S.now() - this.rang < 24) return;
        this.rang = this.S.now();
        for (let i = 0; i < n; i++)
          this.S.shot('bell', {
            v: Math.min(0.42, v0) * v,
            pan: c?.[1] ?? 0,
            bus: 'city',
            far: c ? clamp(0.75 - c[0]) : 0.8,
            delay: i * gap,
            pitch: at === 21 ? 0.75 : at === 18 ? 0.89 : 1,
            hold: true,
            age: 1,
          });
        return;
      }
  }
  sources() {
    let n = 0;
    for (const k in this.loops) n += this.loops[k].s.length;
    return n;
  }
  // the full game has few voices: only the loudest loops, and one that plays gives way only to one that is clearly louder
  loudest(W) {
    const L = Object.keys(W).sort((a, b) => W[b][0] * (this.loops[b] ? 1.3 : 1) - W[a][0] * (this.loops[a] ? 1.3 : 1));
    for (let i = LOOPS; i < L.length; i++) W[L[i]][0] = 0;
    for (const k in this.loops) if (!W[k]) W[k] = [0, 0]; // of an age that is over
    return W;
  }
  // the works whistle at seven in the morning and in the evening
  whistle(M, was) {
    for (const at of [7, 19])
      if (was !== null && was < at && M.hour >= at && M.hour - was < 3 && !M.battle)
        this.S.shot('steam_horn', {
          v: 0.22 * clamp((M.near?.homes?.[0] ?? 0) * 1.5),
          pan: M.near?.homes?.[1] ?? 0,
          bus: 'city',
          far: 0.6,
          hold: true,
        });
  }
  // ten times a second
  tick(dt, M) {
    const S = this.S,
      live = S.live,
      n = live ? S.ages.near(M.here || 1) : 1, // the age of the street you look at
      W = live ? this.loudest(beds(this.want(M), M, n, M.age || 1, S.bank)) : this.want(M),
      was = this.hour;
    S.hushCity(M.weather === 'snow' ? 2300 : M.season === 3 ? 6500 : M.weather === 'mist' ? 4200 : 16000, ramp(M.height ?? 40, 24, 150));
    for (const k in W) this.loop(k, W[k][0], W[k][1], dt);
    if (n < 7 || (M.hour > 11 && M.hour < 13)) this.bells(M);
    else this.hour = M.hour;
    if (n === 3) this.whistle(M, was);
    if (S.busy('city') > 7) return;
    let quiet = 1;
    for (const [name, rate, v, pan, x = {}] of street(this.events(M), M, n, S.bank)) {
      if (Math.random() >= (rate * dt) / 60 || (this.next[name] ?? -9) > S.now()) continue;
      this.next[name] =
        S.now() + (x.gap ?? (name === 'gust' ? 5 : x.beat ? 4.5 : name === 'geese' || name === 'rooks' || name === 'thunder' ? 9 : 1.1));
      this.act(name, v, pan, x);
      if (--quiet < 0) break;
    }
  }
  // work has a rhythm: a few strokes, then a rest
  act(name, v, pan, x) {
    const S = this.S,
      far = x.far ?? clamp(0.35 - v),
      R = Math.random;
    if (x.beat === 'hammer') {
      const n = 3 + ((R() * 3) | 0),
        g = 0.56 + R() * 0.08;
      for (let i = 0; i < n; i++) {
        S.shot('hammer', { v: v * (0.85 + 0.3 * R()), pan, bus: 'city', far, delay: i * g });
        if (i % 2 === 0) for (const q of [0.42, 0.68]) S.shot('hammer', { v: v * 0.26, pan, bus: 'city', far, delay: (i + q) * g, pitch: 1.22 });
      }
      return true;
    }
    if (x.beat) {
      const n = x.beat === 'saw' ? 1 : x.beat === 'pick' ? 3 + ((R() * 3) | 0) : 3 + ((R() * 4) | 0),
        g = x.beat === 'chop' ? 0.86 : x.beat === 'pick' ? 0.7 : 0.42;
      for (let i = 0; i < n; i++) S.shot(x.beat, { v: v * (0.8 + 0.35 * R()), pan, bus: 'city', far, delay: i * g * (0.96 + 0.08 * R()) });
      return true;
    }
    return S.shot(name, { v: v * (0.75 + 0.4 * R()), pan: clamp(pan, -1, 1), bus: 'city', far });
  }
  // each loop runs twice, half a turn apart, one to the left and one to the right: wide, and the turn is never noticed. Silent ones are taken away
  loop(k, v, pan, dt) {
    const S = this.S,
      A = S.A;
    let l = this.loops[k];
    if (!l) {
      if (v < 0.008) return;
      const B = S.bank.buf.get('l:' + k + ':0');
      if (!B) {
        if (!SOUNDS[k]) S.bank.need(['l:' + k + ':0']);
        return;
      }
      if (S.live && (this.sources() >= LOOPS || !S.make_way())) return;
      const g = A.createGain(),
        bed = is_bed(k);
      g.gain.value = 0;
      let into = g;
      if (bed)
        for (const q of [0.54, 1.31]) {
          const f = A.createBiquadFilter();
          f.type = 'lowpass';
          f.frequency.value = BED_TOP;
          f.Q.value = 20 * Math.log10(q);
          f.connect(into);
          into = f;
        }
      g.connect(['roar', 'fray'].includes(k) || k.startsWith('battle_') || (k === 'column' && S.M?.battle) ? S.din : S.city);
      // the full game: one source with two sides, the same loop half a turn apart; the old one: two sources
      const s = (S.live ? [0] : [-1, 1]).map((side, i) => {
        const b = A.createBufferSource(),
          p = A.createStereoPanner();
        b.buffer = S.live ? wide(A, B) : B.b;
        b.loop = true;
        b.playbackRate.value = i ? 1 : 0.985;
        b.connect(p);
        p.connect(into);
        b.start(S.live ? A.currentTime + 0.03 : 0, (Math.random() * 0.4 + i * 0.5) * B.b.duration);
        return [b, p, side];
      });
      l = this.loops[k] = { g, s, v: 0, off: 0, bed, at: Math.random() * 60 };
    }
    const slow = k === 'roar' || k === 'fray' || k.startsWith('battle_') ? 0.9 : 1.5;
    l.v += (v - l.v) * (1 - Math.exp(-dt / slow));
    // two slow waves that never meet: between a half and the whole
    l.at += dt;
    const air = l.bed ? BED * (0.76 + 0.15 * Math.sin(l.at * 0.61) + 0.09 * Math.sin(l.at * 0.23)) * 1.15 : 1;
    l.g.gain.setTargetAtTime(l.v * 0.72 * air, A.currentTime, l.bed ? 0.4 : 0.12);
    for (const [, p, side] of l.s) p.pan.setTargetAtTime(clamp(pan * 0.6 + side * 0.55, -1, 1), A.currentTime, 0.3);
    if (v < 0.004 && l.v < (S.live ? 0.012 : 0.004)) {
      l.off += dt;
      if (l.off > (S.live ? 0.4 : 2)) {
        for (const [b, p] of l.s) {
          b.stop();
          b.disconnect();
          p.disconnect();
        }
        l.g.disconnect();
        delete this.loops[k];
      }
    } else l.off = 0;
  }
}
