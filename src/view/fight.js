// The weight of a fight, and where it is. Nothing in here changes the rules: it reads the battle and keeps small offsets of its own for the picture.
// class Blows: new Blows() · start(b, kinds) · step(b, mix, dt, fx, eye): finds every blow that lands (who, whom), pushes, jolts, sparks · fling(man, way, power, up): thrown off his feet · per man: ox, oz (moved so far), oy (how high he flies), hit (0..1 how shaken), dir (where the blow drove him), since(i)
// cue(name, x, z, more): a new moment of the picture, in battle places: blow, crash_in, volley, volley_land, flag_down, flag_up, burst, recoil, cheer. Stage.cues holds them until somebody takes them (sound)
// action(b): {x, y, r, hot, n, a, d} the middle and size of what happens now, how many fight, the way from your men to theirs and how far apart
// class After: a fight that is over goes on in the picture for a few seconds: those who won cheer, the others run
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  STRIKE = 3,
  SHOOT = 4,
  FLEE = 9,
  DIE = 10,
  GONE = 11;
export const cues = [];
export const cue = (e, x, z, more) => {
  if (cues.length < 80) cues.push({ e, p: { x, y: z }, ...more });
};
export const HEAVY = new Set(['swords', 'armoured', 'knight', 'hero_ysolt', 'hero_bram', 'captain', 'guard', 'redlord', 'lord']),
  HORSED = new Set(['knight', 'rider']);
// a hold of the picture on the greatest blows, and a shake: both off when the player wants a calm picture
export const calm = { hold: 0, on: true, rest: 0 };
export const hold = (k) => {
  if (calm.on && calm.rest <= 0) {
    calm.hold = Math.max(calm.hold, k);
    calm.rest = 2.2;
  }
};

export class Blows {
  constructor() {
    this.n = 0;
    this.b = null;
  }
  start(b) {
    this.b = b;
    this.n = 0;
    this.t = 0;
    this.room(Math.max(b.n, b.px.length));
    for (let i = 0; i < b.n; i++) this.seen[i] = b.act_t ? b.act_t[i] : 0;
    this.vol = [
      [0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0],
    ];
    this.crash = 0;
  }
  room(n) {
    for (const [k, v] of [
      ['ox', 0],
      ['oz', 0],
      ['oy', 0],
      ['vy', 0],
      ['vx', 0],
      ['vz', 0],
      ['hit', 0],
      ['dir', 0],
      ['at', -99],
      ['pow', 0],
      ['seen', 0],
      ['chg', 0],
      ['cnt', 0],
    ]) {
      const a = new Float32Array(n);
      if (v) a.fill(v);
      if (this[k] && this.b) a.set(this[k].subarray(0, Math.min(n, this[k].length)));
      this[k] = a;
    }
    this.n = n;
  }
  since(i) {
    return this.t - this.at[i];
  }
  // man f is driven along the way a with power k
  push(f, a, k) {
    this.vx[f] += Math.sin(a) * k * 1.75;
    this.vz[f] += Math.cos(a) * k * 1.75;
    const v = Math.hypot(this.vx[f], this.vz[f]);
    if (v > 4) {
      this.vx[f] *= 4 / v;
      this.vz[f] *= 4 / v;
    }
    this.hit[f] = Math.min(1.25, this.hit[f] * 0.5 + k * 0.75);
    this.dir[f] = a;
    this.pow[f] = k;
    this.at[f] = this.t;
  }
  // off his feet: the way a, up tiles a second
  fling(f, a, k, up) {
    this.push(f, a, k);
    if (this.oy[f] < 0.3) this.vy[f] = Math.max(this.vy[f], up);
  }
  step(b, mix, dt, o) {
    if (b !== this.b) this.start(b);
    if (b.n > this.n) this.room(Math.max(b.px.length, b.n + 64));
    this.t += dt;
    const { act, act_t, foe, cool, chg, px, py, pz, kind } = b,
      e = o.eye,
      fx = o.fx;
    let left = 16;
    if (act_t && foe && cool)
      for (let i = 0; i < b.n; i++) {
        const at = act_t[i];
        if (act[i] === STRIKE && at !== this.seen[i]) {
          this.seen[i] = at;
          const f = foe[i],
            every = b.u_every?.[kind[i]] || 1.4;
          if (f >= 0 && f < b.n && cool[i] - at > every * 0.8 && b.t - at < 0.5) {
            this.cnt[i]++;
            const K = o.kind(i),
              V = o.kind(f),
              ride = HORSED.has(K),
              rush = ride && this.chg[i] > 6;
            const a = Math.atan2(px[f] - px[i], py[f] - py[i]),
              k = rush ? 2.1 : HEAVY.has(K) ? 1.0 : 0.62;
            this.push(f, a, k);
            if (!rush) this.push2(i, a, 0.22);
            const d = (px[f] - e.x) ** 2 + (py[f] - e.z) ** 2 + (pz[f] - e.y) ** 2;
            if (left > 0 && d < 3600 && fx) {
              left--;
              const m = 0.45,
                x = px[f] - (px[f] - px[i]) * m,
                z = py[f] - (py[f] - py[i]) * m,
                y = pz[f];
              if (o.shield(V) || o.steel(V)) fx.sparks(x, y + 0.55, z, rush ? 9 : k > 0.9 ? 5 : 3, rush ? 3 : 1.9);
              if (k > 0.9 || fx.toss() < 0.4) fx.dust(px[f], y + 0.04, py[f], rush ? 7 : 1, rush ? 0.9 : 0.34);
              if (o.shield(V) && k > 0.9 && fx.toss() < 0.3) fx.splinters(x, y + 0.5, z, rush ? 5 : 1, 0.22, 1.6);
            }
            if (k > 0.9 && !rush && act[f] >= DIE) cue('blow', px[f], py[f], { kind: K });
            if (rush) {
              this.crash += 1;
              this.cx = px[f];
              this.cz = py[f];
              for (let j = 0; j < b.n; j++)
                if (j !== f && b.team[j] === b.team[f] && act[j] < DIE) {
                  const dx = px[j] - px[f],
                    dz = py[j] - py[f],
                    q = dx * dx + dz * dz;
                  if (q < 2.6) this.push(j, a + (dx * Math.cos(a) - dz * Math.sin(a)) * 0.5, 1.1 * (1 - q / 3.4));
                }
            }
          }
        }
        if (chg) this.chg[i] = chg[i];
      }
    if (this.crash > 0.01) {
      if (this.crash >= 1 && !(this.crashT > this.t)) {
        this.crashT = this.t + 1.6;
        this.toll = 0.22;
      }
      if (this.toll > 0 && (this.toll -= dt) <= 0) {
        this.toll = 0;
        const n = this.crash | 0;
        // in the full game the rules say when a line is struck (war_fx.js)
        if (n >= 2 && !b.hot) {
          cue('crash_in', this.cx, this.cz, { n });
          fx?.thud(this.cx, 0, this.cz, Math.min(0.42, 0.16 + n * 0.05));
          if (n >= 4) hold(0.05);
        }
      }
      this.crash *= Math.exp(-dt * 1.2);
    }
    const dm = Math.exp(-dt * 7),
      de = Math.exp(-dt * 5.2);
    for (let i = 0; i < b.n; i++) {
      if (!this.vx[i] && !this.ox[i] && !this.oz[i] && !this.vz[i] && !this.hit[i] && !this.vy[i] && !this.oy[i]) continue;
      const dead = act[i] >= DIE,
        s = dead ? 0 : 26;
      this.vx[i] = (this.vx[i] - this.ox[i] * s * dt) * dm;
      this.vz[i] = (this.vz[i] - this.oz[i] * s * dt) * dm;
      this.ox[i] += this.vx[i] * dt;
      this.oz[i] += this.vz[i] * dt;
      this.hit[i] *= de;
      if (this.vy[i] || this.oy[i]) {
        this.vy[i] -= 9.5 * dt;
        this.oy[i] += this.vy[i] * dt;
        if (this.oy[i] <= 0) this.oy[i] = this.vy[i] = 0;
      }
      if (this.hit[i] < 0.004 && Math.abs(this.vx[i]) + Math.abs(this.vz[i]) < 0.004) {
        this.hit[i] = 0;
        this.vx[i] = this.vz[i] = 0;
        if (!dead && Math.abs(this.ox[i]) + Math.abs(this.oz[i]) < 0.004) this.ox[i] = this.oz[i] = 0;
      }
    }
  }
  push2(i, a, k) {
    this.vx[i] += Math.sin(a) * k * 1.75;
    this.vz[i] += Math.cos(a) * k * 1.75;
  }
  // arrows that leave together, and come down together
  shot(side, x, z, land) {
    const v = this.vol?.[side];
    if (!v) return;
    if (land) {
      if (this.t - v[3] > 0.5) {
        v[3] = this.t;
        v[4] = 0;
      }
      if (++v[4] === 7) cue('volley_land', x, z, { side });
    } else {
      if (this.t - v[0] > 0.45) {
        v[0] = this.t;
        v[1] = 0;
      }
      if (++v[1] === 7) cue('volley', x, z, { side });
    }
  }
}

const AC = {};
export function action(b, o = AC) {
  let n = 0,
    x = 0,
    y = 0,
    m = 0,
    X = 0,
    Y = 0,
    ux = 0,
    uy = 0,
    un = 0,
    tx = 0,
    ty = 0,
    tn = 0;
  const you = b.you >= 0 ? b.you : 0;
  for (let i = 0; i < b.n; i++) {
    const a = b.act[i];
    if (a >= FLEE) continue;
    const px = b.px[i],
      py = b.py[i],
      w = a === STRIKE ? 1 : a >= 5 && a <= 8 ? 0.35 : 0;
    X += px;
    Y += py;
    m++;
    if (w) {
      x += px * w;
      y += py * w;
      n += w;
    }
    if (b.team[i] === you) {
      ux += px;
      uy += py;
      un++;
    } else {
      tx += px;
      ty += py;
      tn++;
    }
  }
  if (!m) {
    o.n = 0;
    o.hot = 0;
    o.r = 10;
    o.x = o.x || 0;
    o.y = o.y || 0;
    o.a = o.a || 0;
    o.d = 0;
    return o;
  }
  o.hot = n;
  o.n = m;
  if (n > 2.5) {
    x /= n;
    y /= n;
  } else {
    x = X / m;
    y = Y / m;
  }
  let v = 0,
    c = 0,
    k = 0;
  const R = n > 2.5;
  for (let i = 0; i < b.n; i++) {
    const a = b.act[i];
    if (a >= FLEE || (R && a !== STRIKE && !(a >= 5 && a <= 8))) continue;
    const d = (b.px[i] - x) ** 2 + (b.py[i] - y) ** 2;
    if (R && d > 900) continue;
    v += d;
    k++;
  }
  o.x = x;
  o.y = y;
  o.r = clamp(Math.sqrt(v / Math.max(1, k)) * 1.55 + 2.5, 5, 26);
  if (un && tn) {
    const dx = ux / un - tx / tn,
      dy = uy / un - ty / tn;
    o.d = Math.hypot(dx, dy);
    if (o.d > 7 || (o.a === undefined && o.d > 1)) o.a = Math.atan2(dx, dy);
  } else o.d = 0;
  if (o.a === undefined) o.a = 0;
  return o;
}

// the last moment of a fight, from the battle as it stood. The battle itself is not touched: only copies of what moves
export class After {
  constructor(b, ids) {
    const c = (this.b = Object.create(b));
    this.of = b;
    this.ids = ids;
    for (const k of ['px', 'py', 'pz', 'act', 'face', 'act_t']) c[k] = b[k].slice();
    c.qx = c.px.slice();
    c.qy = c.py.slice();
    c.qz = c.pz.slice();
    c.shots = b.shots.slice();
    c.fires = b.fires.slice();
    c.events = [];
    c.quiet = false;
    c.t = b.t;
    c.ended = true;
    c.foe = null;
    this.won = b.won ?? b.over;
    if (typeof this.won !== 'number') this.won = b.over === 'taken' ? 1 : 0;
    this.t = 0;
    this.for = 9;
    let x = 0,
      y = 0,
      n = 0;
    for (let i = 0; i < b.n; i++)
      if (b.act[i] < DIE && b.team[i] === this.won) {
        x += b.px[i];
        y += b.py[i];
        n++;
      }
    this.p = { x: x / Math.max(1, n) + (b.off?.x || 0), y: y / Math.max(1, n) + (b.off?.y || 0) };
    this.n = n;
    this.mx = x / Math.max(1, n);
    this.my = y / Math.max(1, n);
  }
  step(dt) {
    const c = this.b;
    this.t += dt;
    c.t += dt;
    for (let i = 0; i < c.n; i++) {
      const a = c.act[i];
      c.qx[i] = c.px[i];
      c.qy[i] = c.py[i];
      c.qz[i] = c.pz[i];
      if (a >= DIE) continue;
      if (c.team[i] === this.won) {
        if (a !== 0) {
          c.act[i] = 0;
          c.act_t[i] = c.t;
        }
      } else {
        if (a !== FLEE) {
          c.act[i] = FLEE;
          c.act_t[i] = c.t;
          c.face[i] = Math.atan2(c.px[i] - this.mx, c.py[i] - this.my) + Math.sin(i * 7.1) * 0.4;
        }
        if (this.t > 4 + Math.sin(i * 3.3) * 1.5) c.act[i] = GONE;
      }
    }
    // runners go on along the way they face; `px` is where they are 1/20 s later, so that the legs move at the right speed
    for (let i = 0; i < c.n; i++)
      if (c.act[i] === FLEE) {
        const v = 2.7;
        c.qx[i] += 0;
        c.px[i] += Math.sin(c.face[i]) * v * dt;
        c.py[i] += Math.cos(c.face[i]) * v * dt;
        const w = c.w || c.world;
        if (w && c.pz[i] < w.height({ x: c.px[i], y: c.py[i] }) + 0.5) c.pz[i] = w.height({ x: c.px[i], y: c.py[i] });
        c.qx[i] = c.px[i] - Math.sin(c.face[i]) * v * 0.05;
        c.qy[i] = c.py[i] - Math.cos(c.face[i]) * v * 0.05;
      }
    return this.t < this.for;
  }
}
