// Thinks for the attackers. A map of danger from what can be seen, a price for every way in, the cheapest for the
// main body and a clearly different one for the rest. Hidden pits and unlit tar are not known to it until used.
import { Defs } from './defs.js';
import { N, HALF, V, dist } from './piece.js';
import { seek } from './seek.js';

const T = N * N,
  FAMS = ['axe', 'ladder', 'ram', 'tower', 'thrower'];
const cx = (t) => (t % N) + 0.5 - HALF,
  cy = (t) => ((t / N) | 0) + 0.5 - HALF;

// One thing in the way on a plan's path: a piece to pass or water to fill.
export class Ob {
  i0 = 0; // last free path index before it
  i1 = 0; // first free path index behind it
  pid = 0; // 0 = water
  how = 'axe'; // axe ram ladder tower thrower fill
  tiles = [];
  side = [];
  k = 0; // tiles filled so far
  prog = 0;
  done = false;
  stage = 0; // path index where the others wait
  spots = 0; // engines given a place here
}
export class Plan {
  kind = ''; // gap axe ladder ram tower thrower
  main = true;
  at = 0;
  path = [];
  tiles = [];
  obs = [];
  cost = 0;
  why = '';
  target = 0;
  t = 0;
  res = ''; // how it went, for the page after the siege
}

export class Commander {
  danger = new Float32Array(T);
  plans = []; // every plan ever taken, oldest first
  known_bad = []; // {p, r, d, until} places where traps went off
  _mind = new Map(); // piece id -> seeded liking, so the same castle is not always hit the same way
  W = new Float64Array(T);

  constructor(b) {
    this.b = b;
    this.look();
  }

  // Danger = harm per second your weapons do to one man standing there, as far as can be seen.
  look() {
    const b = this.b,
      per = new Map();
    this.danger.fill(0);
    for (const i of b.own)
      if ((b.kind[i] === 0 || b.kind[i] === 18) && b.act[i] < 10) {
        if (b.at[i] === 0) this._stamp(b.px[i], b.py[i], 10, 1.4);
        else per.set(b.at[i], (per.get(b.at[i]) || 0) + 1);
      }
    for (const [id, c] of per) {
      const q = b.w.pieces.get(id);
      this._stamp(q.p.x, q.p.y, b.reach_of(12, q.h, true), 1.6 * c);
    }
    for (const g of b.guns)
      if (!g.dead && g.dmg > 0)
        this._stamp(g.p.x, g.p.y, b.reach_of(g.range, g.h, true), (g.dmg / Math.max(1, g.every)) * (g.arm === 'crossbow' ? 1.6 : 2.5));
    for (const k of this.known_bad) if (b.t < k.until) this._stamp(k.p.x, k.p.y, k.r, k.d);
  }
  _stamp(x, y, r, v) {
    const d = this.danger,
      r2 = r * r;
    for (let j = Math.max(0, Math.floor(y + HALF - r)), j1 = Math.min(N - 1, Math.floor(y + HALF + r)); j <= j1; j++) {
      const dy = j + 0.5 - HALF - y,
        s = r2 - dy * dy;
      if (s <= 0) continue;
      const h = Math.sqrt(s);
      for (let i = Math.max(0, Math.floor(x + HALF - h)), i1 = Math.min(N - 1, Math.floor(x + HALF + h)); i <= i1; i++) d[j * N + i] += v;
    }
  }

  // tools: {men, axe (harm a second by about ten men), ram, ladder (highest reach or 0), ladders, tower, thrower, fill (diggers)}
  price(q, fam, tools) {
    const b = this.b,
      hp = q.hp * (b.stout || 1); // in a storm walls and gates stand that much longer (field.js _strike_piece): the ladder, or the gate, before a hole in a thick wall
    let best = hp / b.soft(q, 'axe') / Math.max(4, tools.axe) + 8;
    if (q.kind === 'house') return best + 10;
    if (fam === 'ram' && tools.ram > 0) best = Math.min(best, hp / b.soft(q, 'ram') / (18 * Math.min(2, tools.ram)) + 14);
    else if (fam === 'thrower' && tools.thrower > 0) best = Math.min(best, (0.6 * hp) / b.soft(q, 'stone') / (8 * tools.thrower) + 10);
    else if (fam === 'ladder' && q.kind === 'wall' && q.h <= tools.ladder)
      best = Math.min(best, 26 + q.h * 3 + 40 / Math.max(1, tools.ladders) + 2.5 * b.men_on(q.id));
    else if (fam === 'tower' && tools.tower > 0 && q.kind === 'wall' && q.h <= 4.6) best = Math.min(best, 30 + 1.5 * b.men_on(q.id));
    return best;
  }

  _weigh(fam, tools, avoid) {
    const b = this.b,
      W = this.W,
      shut = b.shut,
      danger = this.danger,
      sp = fam === 'ram' || fam === 'tower' ? b.heavy : b.foot,
      cost = new Map();
    for (const q of b.w.pieces.values()) {
      if (q.dead || !q.blocks()) continue;
      if (!this._mind.has(q.id)) this._mind.set(q.id, b.R(0.85, 1.18));
      cost.set(q.id, (this.price(q, fam, tools) * this._mind.get(q.id)) / Math.max(1, Math.round((q.kind === 'tower' ? q.w : q.d) || 1))); // for one tile of its depth
    }
    let least = Infinity;
    const fill = tools.fill > 0 ? 9 : 26;
    for (let t = 0; t < T; t++) {
      const s = shut[t];
      if (s === 3) {
        W[t] = 0;
        continue;
      }
      let c = s === 2 ? cost.get(b.pid_at[t]) || 20 : s === 1 ? fill : 1.5 / Math.max(sp[t], 0.1);
      c *= 1 + danger[t] * 0.1;
      if (s > 0 && avoid.length) {
        const x = cx(t),
          y = cy(t);
        for (const a of avoid)
          if (Math.abs(a.x - x) < 11 && Math.abs(a.y - y) < 11) {
            c = c * 3 + 40;
            break;
          }
      }
      W[t] = c = Math.max(1, c);
      if (c < least) least = c;
    }
    this.least = least;
  }

  _find(from, fam, tools, avoid) {
    this._weigh(fam, tools, avoid);
    const b = this.b,
      goal = b.door;
    return this._lay(fam, seek(this.W, b.tile(from.x, from.y), b.tile(goal.x, goal.y), this.least) || [b.tile(from.x, from.y)], tools);
  }
  // A plan from the tiles it crosses.
  _lay(fam, ids, tools) {
    const b = this.b,
      goal = b.door,
      shut = b.shut,
      W = this.W,
      pl = new Plan(),
      ts = [];
    pl.kind = fam;
    // no slipping between two water or wall tiles that only touch at a corner
    for (let k = 0; k < ids.length; k++) {
      const t = ids[k];
      if (k > 0) {
        const o = ids[k - 1],
          d = Math.abs(o - t);
        if (d !== 1 && d !== N) {
          const t1 = ((o / N) | 0) * N + (t % N),
            t2 = ((t / N) | 0) * N + (o % N);
          if (shut[t1] > 0 && shut[t2] > 0) {
            const c = shut[t1] <= shut[t2] ? t1 : t2;
            ts.push(c);
            pl.cost += W[c];
          }
          pl.cost += 0.41 * W[t];
        }
      }
      ts.push(t);
      pl.cost += W[t];
    }
    pl.tiles = ts;
    pl.path = ts.map((t) => V(cx(t), cy(t)));
    if (dist(pl.path[pl.path.length - 1], goal) < 2) pl.path[pl.path.length - 1] = V(goal.x, goal.y);
    this._obstacles(pl, tools);
    return pl;
  }

  _obstacles(pl, tools) {
    const b = this.b,
      shut = b.shut,
      ts = pl.tiles,
      m = ts.length;
    let i = 1;
    while (i < m) {
      const s = shut[ts[i]];
      if (s !== 1 && s !== 2) {
        i++;
        continue;
      }
      const o = new Ob();
      o.i0 = i - 1;
      if (s === 2) {
        o.pid = b.pid_at[ts[i]];
        while (i < m && shut[ts[i]] === 2 && b.pid_at[ts[i]] === o.pid) i++;
        o.how = this._how(b.w.pieces.get(o.pid), pl.kind, tools);
      } else {
        o.how = 'fill';
        while (i < m && shut[ts[i]] === 1) o.tiles.push(ts[i++]);
        for (let k = 0; k < o.tiles.length; k++) {
          // one tile wider, so more than one man can cross
          const t = o.tiles[k],
            p = pl.path[Math.min(o.i0 + 2 + k, m - 1)],
            q = pl.path[o.i0 + k];
          const t2 = t + (Math.abs(p.y - q.y) > Math.abs(p.x - q.x) ? 1 : N);
          if (t2 < T && shut[t2] === 1 && !o.tiles.includes(t2) && !o.side.includes(t2)) o.side.push(t2);
        }
      }
      o.i1 = Math.min(i, m - 1);
      // wait far enough back, and where few arrows fall
      const lo = pl.obs.length ? pl.obs[pl.obs.length - 1].i1 : 0,
        back = o.how === 'thrower' ? 14 : 7;
      let j = o.i0;
      while (j > lo && o.i0 - j < back) j--;
      let calm = j;
      while (calm > lo && o.i0 - calm < 22 && this.danger[ts[calm]] > 6) calm--;
      if (o.i0 - calm < 22) j = calm;
      while (j < o.i0 && shut[ts[j]] !== 0) j++;
      o.stage = j;
      pl.obs.push(o);
      if (pl.target === 0 && o.pid > 0) pl.target = o.pid;
    }
  }

  _how(q, fam, tools) {
    if (fam === 'ladder' && q.kind === 'wall' && q.h <= tools.ladder && tools.ladders > 0) return 'ladder';
    if (fam === 'tower' && q.kind === 'wall' && q.h <= 4.6 && tools.tower > 0) return 'tower';
    if (fam === 'ram' && tools.ram > 0 && q.kind !== 'house') return 'ram';
    if (fam === 'thrower' && tools.thrower > 0 && q.kind !== 'house') return 'thrower';
    return 'axe';
  }

  // The best way in from here. Always answers. avoid: points where the other body already crosses.
  choose(from, tools, avoid = [], not_kind = '') {
    let best = null;
    for (const fam of FAMS) {
      if (fam === 'ladder' ? tools.ladders <= 0 : fam !== 'axe' && tools[fam] <= 0) continue;
      const pl = this._find(from, fam, tools, avoid);
      let c = pl.cost * this.b.R(0.93, 1.07);
      if (fam === not_kind) c = c * 1.25 + 10;
      if (fam !== 'axe' && !this._uses(pl, fam)) c += 4; // the tool is not needed on this way
      if (!best || c < best.cost) {
        pl.cost = c;
        best = pl;
      }
      if (!pl.obs.length) break; // an open way: nothing to compare
    }
    if (!best.obs.length) best.kind = 'gap';
    else if (!this._uses(best, best.kind)) best.kind = 'axe';
    best.t = this.b.t;
    best.why = this.reason(best);
    return best;
  }
  // The way in through one chosen piece (or, for a moat, one chosen water tile) and on to the keep. Always answers.
  through(from, tools, q, at, only = '') {
    const b = this.b,
      A = b.tile(from.x, from.y),
      B = b.tile(b.door.x, b.door.y);
    let fam = only || 'axe';
    if (!only && q) {
      let least = Infinity;
      for (const f of FAMS)
        if (f === 'ladder' ? tools.ladders > 0 : f === 'axe' || tools[f] > 0) {
          const c = this.price(q, f, tools);
          if (c < least - 0.01) {
            least = c;
            fam = f;
          }
        }
    }
    this._weigh(fam, tools, []);
    const W = this.W,
      tiles = new Set();
    let mid = -1,
      md = Infinity;
    const see = (t) => {
      tiles.add(t);
      const d = (cx(t) - at.x) ** 2 + (cy(t) - at.y) ** 2;
      if (d < md) {
        md = d;
        mid = t;
      }
    };
    if (q) {
      for (const t of q.tiles()) if (b.shut[t] === 2 && b.pid_at[t] === q.id) see(t);
    } else for (let t = 0; t < T; t++) if (b.shut[t] === 1 && Math.abs(cx(t) - at.x) + Math.abs(cy(t) - at.y) < 7) see(t);
    if (mid < 0) return this.choose(from, tools);
    const keep = new Float64Array(tiles.size),
      own = [...tiles];
    own.forEach((t, k) => {
      keep[k] = W[t];
      if (q) W[t] = 1;
    });
    for (let t = 0; t < T; t++) if (b.shut[t] === 2 && !tiles.has(t)) W[t] += 400; // through this one and no other
    const one = seek(W, A, mid);
    for (let t = 0; t < T; t++) if (b.shut[t] === 2 && !tiles.has(t)) W[t] -= 400;
    const two = one && seek(W, mid, B);
    if (!two) return this.choose(from, tools);
    own.forEach((t, k) => {
      W[t] = keep[k];
    });
    const pl = this._lay(fam, one.concat(two.slice(1)), tools);
    if (!pl.obs.length) pl.kind = 'gap';
    else if (!this._uses(pl, fam)) pl.kind = 'axe';
    pl.t = b.t;
    if (q) pl.target = q.id;
    pl.why = this.reason(pl);
    return pl;
  }
  _uses(pl, fam) {
    return pl.obs.some((o) => o.how === fam);
  }

  // What the rest of a plan costs from here; Infinity when something new stands in it.
  left(pl, from, tools) {
    const b = this.b;
    this._weigh(pl.kind === 'gap' ? 'axe' : pl.kind, tools, []);
    let c = 0;
    for (let k = b._nearest(pl.path, from.x, from.y); k < pl.tiles.length; k++) {
      const s = b.shut[pl.tiles[k]];
      if (s === 3 && k < pl.tiles.length - 1) return Infinity;
      if (s && !pl.obs.some((o) => !o.done && k > o.i0 && k < o.i1)) return Infinity;
      c += this.W[pl.tiles[k]];
    }
    return c;
  }

  // Where a plan crosses, for keeping two plans apart.
  crossings(pl) {
    const r = pl.obs.map((o) => pl.path[o.i0]);
    if (!r.length && pl.path.length > 14) r.push(pl.path[pl.path.length - 14]);
    return r;
  }

  static compass(d) {
    const a = (Math.atan2(d.x, d.y) + Math.PI * 2) % (Math.PI * 2);
    return ['south', 'southeast', 'east', 'northeast', 'north', 'northwest', 'west', 'southwest'][Math.round(a / (Math.PI / 4)) % 8];
  }
  say(q) {
    const k = this.b.keep.p,
      where = Commander.compass(V(q.p.x - k.x, q.p.y - k.y));
    if (q.kind === 'wall') return `the ${q.h < 2.2 ? 'low ' : q.h > 3 ? 'high ' : ''}${q.mat === 'wood' ? 'wood' : 'stone'} wall in the ${where}`;
    if (q.kind === 'gate') return `the ${where} gate`;
    if (q.kind === 'tower') return `the ${{ round: 'round', square: 'square', eight: 'eight-sided', wide: 'wide' }[q.shape]} tower in the ${where}`;
    if (q.kind === 'house') return `the ${Defs.HOUSE[q.sub].name.toLowerCase()} in their way`;
    return 'the keep';
  }
  reason(pl) {
    const b = this.b,
      k = b.keep.p,
      wet = pl.obs.reduce((s, o) => s + (o.how === 'fill' ? o.tiles.length : 0), 0);
    const tail = wet ? `, after filling ${wet} ${wet === 1 ? 'tile' : 'tiles'} of moat` : '';
    const side = (p) => Commander.compass(V(p.x - k.x, p.y - k.y));
    if (!pl.obs.length) return `an open way to the keep from the ${side(pl.path[Math.max(0, pl.path.length - 12)])}: they could walk in`;
    if (pl.target === 0) return `nothing but water in the ${side(pl.path[pl.obs[0].i0])}${tail}`;
    const o = pl.obs.find((o) => o.pid === pl.target) || pl.obs[0],
      q = b.w.pieces.get(pl.target),
      calm = this.danger[pl.tiles[o.i0]] < 5;
    const s = {
      ladder: ': their ladders reach it' + (calm ? ' and few of yours can shoot there' : ''),
      ram: ': the weakest thing their ram could get to',
      tower: ': firm ground for their siege tower',
      thrower: ': their stone throwers can break it from far off',
      axe: q.kind === 'wall' && q.mat === 'wood' ? ': axes go through wood' : ': they had no better tool, so they hacked at it',
    }[o.how];
    return this.say(q) + s + tail;
  }
}
