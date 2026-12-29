// What the ways of late_ways.js need, how fast they go and when they are the right ones. siege.js asks; the numbers stand in the rows.
import { n_many } from './leaf.js';
import { LATE_WAYS } from './late_ways.js';
import { row_of } from './units.js';
import { air_reach, gets_through, sat_of, air_spent } from './air.js';

export const LATE = { hands: 2, planes: 2, fast: 3, drop: 4, swarm: 2, sky: 0.4, full: 4, lift: 8, slow: 0.4 };
// sky: of ten machines so many must get through, or nobody flies · full: so many planes go at full pace · lift: transports that come with a landing · slow: pace on ground that is bad for it
const plan_of = (c, pl) => c.land.places?.get(pl.id)?.plan || '';
const some = (L, ok) => L.reduce((n, a) => n + Object.keys(a.units).reduce((m, k) => m + (ok(row_of(k)) ? a.units[k] : 0), 0), 0);
export const lands = (r) => !!r && (!!r.drop || (r.age >= 6 && r.role === 'assault')); // the same as flies() in strategy.js
const planes = (c, by, p) => ['strike', 'bomber'].map((k) => air_reach(c, by, p, k)).filter(Boolean).sort((a, b) => b.n - a.n)[0] || null;
const through = (c, by, pl, role, n) => gets_through(c, { by, to: pl.owner, target: pl.id, role, n, p: pl.p }).through;

export const late_here = (c, by, id) => !!LATE_WAYS[id] && LATE_WAYS[id].from <= (c.age_of?.(by) || 1);
// 1 = this ground asks for it, -1 = it is slow work here, 0 = as good as anywhere
export const late_fit = (c, pl, id) => {
  const W = LATE_WAYS[id],
    g = plan_of(c, pl);
  return !W ? 0 : W.best.includes(g) ? 1 : W.bad.includes(g) ? -1 : 0;
};
// Why it is not possible now, or ''. L: the armies round the place.
export function late_need(c, pl, id, L, by) {
  const W = LATE_WAYS[id];
  if (!late_here(c, by, id)) return 'Nobody knows how to do that yet.';
  const few = (n, want, what) => (n < want ? `That needs ${want} ${what}. You have ${n} here.` : '');
  switch (W.needs) {
    case 'engineer':
      return few(some(L, (r) => r?.role === 'engineer'), LATE.hands, 'engineers');
    case 'fast':
      return planes(c, by, pl.p) ? '' : few(some(L, (r) => r?.role === 'raider' || r?.role === 'shock'), LATE.fast, 'fast cars or tanks');
    case 'planes': {
      const b = planes(c, by, pl.p);
      if (!b || b.n < LATE.planes) return `That needs ${LATE.planes} bombers at an airfield in range.`;
      if (through(c, by, pl, b.role, b.n) >= LATE.sky) return '';
      let n = b.n + 1;
      while (n < 24 && through(c, by, pl, b.role, n) < LATE.sky) n++;
      return n < 24 ? `Their sky guns would shoot down most of ${n_many(b.n, 'plane')}. Bring ${n}.` : 'Their sky guns would shoot down most of your planes.';
    }
    case 'drop':
      return (
        few(some(L, lands), LATE.drop, 'soldiers who can land from the air') ||
        (through(c, by, pl, 'bomber', LATE.lift) < LATE.sky ? 'Their sky guns would shoot down most of them.' : '')
      );
    case 'drones': {
      const b = air_reach(c, by, pl.p, 'drone');
      return b && b.n >= 1 ? '' : 'You have no swarm of drones that reaches them.';
    }
    case 'lance': {
      const S = sat_of(c, by, 'lance');
      return !S ? 'You have no lance in the sky.' : S.next > c.t ? 'It strikes once a day. Wait until it is overhead again.' : '';
    }
  }
  return '';
}
// How fast it goes: 1 = W.secs
export function late_pace(c, pl, id, L, by) {
  const W = LATE_WAYS[id];
  if (!W) return 1;
  let k = late_fit(c, pl, id) < 0 ? LATE.slow : 1;
  if (W.needs === 'engineer') k *= Math.min(1.5, Math.max(0.5, some(L, (r) => r?.role === 'engineer') / 6));
  if (W.needs === 'planes') {
    const b = planes(c, by, pl.p);
    if (b) k *= Math.min(1.5, b.n / LATE.full) * through(c, by, pl, b.role, b.n);
  }
  return Math.max(0.1, k);
}
// It is ready: fuel, shells and lost machines are paid as after a battle.
export function late_done(c, pl, id, by) {
  const W = LATE_WAYS[id];
  if (W?.fly) air_spent(c, { owner: [pl.owner, by], p: pl.p }, [{}, { ...W.fly }]);
}
// Has the siege made ready what this ground asks for in a later age?
export const late_right = (c, pl, s) => Object.keys(s?.own || {}).some((id) => s.own[id].ready && late_fit(c, pl, id) > 0 && (id !== 'cut' || s.spirit < 55));
