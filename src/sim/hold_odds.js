// Your chance when somebody attacks you, said before and while it runs. No page in it.
//   hold_odds(c, pl, a)   army a and those who come with it against all who would stand in pl today: { win, lo, hi, men, say } or null. men = how many of yours that are. Kept for KEEP seconds
//   fight_odds(c, f)      the same for a fight that has begun: what it looked like at its start
import { count } from './city.js';
import { beside } from './walls.js';
import { comers } from './next.js';
import { odds_of, range10 } from './scry.js';

const KEEP = 60,
  OFF = 0.06, // even with everybody counted a fight has its luck
  BLIND = 0.15; // nobody has counted them
const MEM = new WeakMap();
const say_ = (lo, hi) => range10(Math.max(0.01, lo), Math.min(0.99, hi));
// those in the place and those who camp beside it: all of them fight
export const holders = (c, pl) => count(pl.garrison) + [...c.armies.values()].reduce((n, b) => n + (b.owner === pl.owner && !b.fight && !b.sea && beside(c.land, pl, b.p) ? count(b.units) : 0), 0);
export function hold_odds(c, pl, a) {
  if (!c.full || !pl || !a || pl.owner !== 'you') return null;
  const L = comers(c, a),
    men = holders(c, pl),
    key = [pl.id, men, ...L.map((b) => b.id + ':' + count(b.units))].join();
  let M = MEM.get(c);
  if (!M) MEM.set(c, (M = new Map()));
  const was = M.get(pl.id);
  if (was?.key === key && c.t - was.t < KEEP && c.t >= was.t) return was.r;
  const units = {},
    engines = {};
  for (const b of L) {
    for (const k in b.units) units[k] = (units[k] || 0) + b.units[k];
    for (const k in b.engines || {}) engines[k] = (engines[k] || 0) + b.engines[k];
  }
  let r = null;
  if (men && count(units))
    try {
      const o = odds_of(c, { by: 'you', kind: 'hold', to: pl.id, foe: { owner: a.owner, units, engines, hero: L.find((b) => b.hero)?.hero || '', p: a.p } }, { why: false }),
        off = L.every((b) => b.seen) ? OFF : BLIND;
      if (o) r = { win: o.win, lo: Math.min(o.lo ?? 1, o.win - off), hi: Math.max(o.hi ?? 0, o.win + off), men };
      if (r) r.say = say_(r.lo, r.hi);
    } catch {
      r = null; // no ground to fight on: then nothing is said
    }
  M.set(pl.id, { key, t: c.t, r });
  return r;
}
// "Go now with what we have": the chance with those who are there, by the plan of the attack
export function go_odds(c, op) {
  const A = (op?.armies || []).map((id) => c.armies.get(id)).filter(Boolean),
    pl = c.places.get(op?.to);
  if (!c.full || !A.length || !pl) return null;
  const key = 'go' + [op.id, op.way, count(pl.garrison), ...A.map((a) => a.id + ':' + count(a.units))].join();
  let M = MEM.get(c);
  if (!M) MEM.set(c, (M = new Map()));
  const was = M.get('go' + op.id);
  if (was?.key === key && c.t - was.t < KEEP && c.t >= was.t) return was.r;
  let r = null;
  try {
    const o = odds_of(c, { by: 'you', to: pl.id, armies: A.map((a) => a.id), plan: op.plan }, { why: false });
    if (o) r = { win: o.win, say: say_(Math.min(o.lo ?? 1, o.win - OFF), Math.max(o.hi ?? 0, o.win + OFF)) };
  } catch {
    r = null;
  }
  M.set('go' + op.id, { key, t: c.t, r });
  return r;
}
export function fight_odds(c, f) {
  const s = f?.owner?.indexOf('you') ?? -1;
  if (s < 0 || !f.guess) return null;
  const win = s ? f.guess.win : 1 - f.guess.win;
  return { win, say: `about ${Math.max(1, Math.min(9, Math.round(win * 10)))} in 10` };
}
