// What the machines of one field can do now, for its card (ui/air.js): the raids in reach, best first, each ready to order; and what is too far, with the cure.
//   sky_plan(c, place, roles) -> { n, reach, now: [{ id, name, x }], far: [{ id, name, d, reach, cure }], why }      changes nothing
//   x = a row of air.js air_choices (its cmd is the order) · cure = { do: 'move' | 'field' | 'land' | 'none', id, name, cmd } · why = nothing at all can be hit, because ...
import { dist } from './piece.js';
import { air_choices, base_look, room_of } from './air.js';
import { known_place } from './fog.js';

export const SKY_PLAN = { look: 8, now: 6, far: 3 }; // targets that are looked at closely, shown in reach, shown out of reach
const last = new WeakMap(); // a card asks many times a second, the answer holds for one
export function sky_plan(c, place, roles) {
  const key = place + roles.join(),
    old = last.get(c);
  if (old?.key === key && c.n >= old.n && c.n - old.n < 20 && old.air === JSON.stringify(c.places.get(place)?.air)) return old.out;
  const out = make(c, place, roles);
  last.set(c, { key, n: c.n, air: JSON.stringify(c.places.get(place)?.air), out });
  return out;
}
function make(c, place, roles) {
  const pl = c.places.get(place),
    K = (base_look(c, place)?.kinds || []).filter((k) => roles.includes(k.role) && k.n > 0 && !['eye', 'fighter'].includes(k.role)),
    reach = Math.max(0, ...K.map((k) => k.range)),
    out = { n: K.reduce((n, k) => n + k.n, 0), reach, now: [], far: [], why: '' };
  if (!K.length) return { ...out, why: 'Nothing that strikes stands ready here' };
  const foes = [
    ...c._list().filter((t) => t.owner && t.owner !== 'you' && c.hostile('you', t.owner) && known_place(c, t.id)),
    ...[...c.armies.values()].filter((a) => c.lords.has(a.owner) && c.hostile('you', a.owner) && a.seen && !a.fight),
  ]
    .map((t) => ({ t, d: dist(t.p, pl.p) }))
    .sort((a, b) => a.d - b.d || (String(a.t.id) < String(b.t.id) ? -1 : 1));
  if (!foes.length) return { ...out, why: 'We are at war with nobody whose places we know' };
  const only = { from: place, roles: K.map((k) => k.role) };
  for (const { t, d } of foes.filter((q) => q.d <= reach).slice(0, SKY_PLAN.look)) {
    const x = air_choices(c, 'you', t.id, only)[0];
    if (x) out.now.push({ id: t.id, name: t.kind ? t.name : `${c.who(t.owner)}: an army`, d, x });
  }
  out.now.sort((a, b) => b.x.score - a.x.score || a.d - b.d);
  out.now.length = Math.min(out.now.length, SKY_PLAN.now);
  const best = K.reduce((a, b) => (b.range > a.range ? b : a));
  for (const { t, d } of foes.filter((q) => q.d > reach && q.t.kind).slice(0, SKY_PLAN.far))
    out.far.push({ id: t.id, name: t.name, d, reach, cure: cure(c, pl, t, best) });
  return out;
}
// The nearest place of yours from which they would reach it
function cure(c, from, t, k) {
  const mine = c
      .mine()
      .filter((q) => q !== from && !q.siege && q.kind !== 'site')
      .map((q) => ({ q, d: dist(q.p, t.p) }))
      .sort((a, b) => a.d - b.d || (a.q.id < b.q.id ? -1 : 1)),
    near = mine.filter((x) => x.d <= k.range);
  if (!['missile', 'drone'].includes(k.role))
    for (const { q } of near) {
      const cmd = { do: 'air', from: from.id, role: k.role, n: k.n, mission: 'move', target: q.id };
      if (room_of(c, q).field && c.preview(cmd).ok) return { do: 'move', id: q.id, name: q.name, cmd };
    }
  if (near.length) return { do: 'field', id: near[0].q.id, name: near[0].q.name };
  return { do: 'none' };
}
