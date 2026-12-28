// What won or lost a fight, in words, from what was counted in it. Used by field.js (counted man by man) and quick.js (from its sums).
// deed[side][key] = harm this side did (or was spared) by it, in men's worth.
import { WAR } from './defs.js';

const SAY = {
  arrows: ['Arrows of {A} found {n} men', 1], bolts: ['Crossbow bolts of {A} went through armour', 1], charge: ['The charge of {a} horses broke men', 1], stop: ['Horses ran onto the spears and pikes of {A}', 1.2],
  flank: ['{A} struck from the side and from behind', 1.2], wedge: ['The wedge of {A} broke the line', 1.3], shields: ['The shield wall of {A} stopped arrows', 1], loose: ['Loose ranks saved {A} from arrows', 0.9],
  ambush: ['The ambush: {A} struck first', 1.6], raid: ['{A} fell on sleeping men', 1.6], rank: ['{A} were the more seasoned men', 1.3], gear: ['{A} had better weapons and armour', 1.3],
  hill: ['{A} fought from higher ground', 1.2], oil: ['Boiling oil of {A} at the gate', 1.5], stakes: ['Horses ran onto the stakes of {A}', 1.5], ditch: ['The burning ditch of {A}', 1.5], stones: ['Stones thrown by {A}', 1],
  walls: ['{A} fought from walls and towers', 0.9], sap: ['Sappers of {A} dug and burned', 1.4], blades: ['{A} were stronger hand to hand', 0.6], number: ['{A} were more', 0.8], hunger: ['Hungry and short of all: {A} fought badly', 1.3], kinds: ['{A} had the right soldiers against theirs', 1], hero: ['A hero led {A}', 1],
};
// men fallen by arrows are told as a number; the rest speak for themselves
export function why_of(deed, you, over, came, lost = came) {
  const me = you === 0 || you === 1 ? you : over, out = [], name = (s, cap) => you === 0 || you === 1 ? (s === you ? (cap ? 'Your men' : 'your men') : (cap ? 'Their men' : 'their men')) : s === 0 ? (cap ? 'The defenders' : 'the defenders') : (cap ? 'The attackers' : 'the attackers');
  const own = s => you === 0 || you === 1 ? (s === you ? 'your' : 'their') : s === 0 ? "the defenders'" : "the attackers'";
  const small = Math.max(0.6, 0.03 * Math.min(came[0] || 1, came[1] || 1));
  for (const s of [0, 1]) for (const k in deed[s]) {
    if (!SAY[k]) continue;
    let v = Math.min(deed[s][k], came[1 - s] || 1) - (['arrows', 'charge', 'rank', 'gear', 'flank', 'stones', 'shields', 'loose'].includes(k) ? deed[1 - s][k] || 0 : 0);       // both did it: only what one did more
    if (v < small) continue;
    const who = k === 'hunger' ? 1 - s : s, text = SAY[k][0].replace('{n}', String(Math.max(1, Math.round(Math.min(deed[s][k], lost[1 - s]))))).replace(/^\{A\}/, name(who, true)).replace(/\{A\}/, name(who, false)).replace('{a}', own(who));
    out.push({ text: text + '.', n: Math.round((s === me ? v : -v) * 10) / 10, v: v * SAY[k][1] });
  }
  return out.sort((a, b) => b.v - a.v || (a.text < b.text ? -1 : 1)).slice(0, 4).map(({ text, n }) => ({ text, n }));
}
// Prisoners: of those the beaten side lost alive, how many the winner takes.
export function taken_of(gone, horse, castle) { const u = {}, f = castle ? WAR.taken.castle : horse ? WAR.taken.horse : WAR.taken.foot; for (const k in gone) if (!k.startsWith('hero_')) { const n = Math.round(gone[k] * f); if (n > 0) u[k] = n; } return u; }
// What rank, gear, supply and food make of the men of one side: shares of harm and health, spirit added, speed. null = nothing special.
export function side_of(s) {
  if (!s.rank && !s.gear && !s.arts && s.supply === undefined && s.fed === undefined) return null;
  const c = (v, a, b, d) => Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d, sup = c(s.supply ?? 1, 0, 1, 1), fed = c(s.fed ?? 0.5, 0, 1, 0.5), w = c(s.gear?.weapon ?? 0, 0, 2, 0), a = c(s.gear?.armour ?? 0, 0, 2, 0);
  const W = s.home && s.arts?.wall || null, F = k => s.arts?.[k] || ONE;
  return { art: k => F(k)[0] * (W ? W[0] : 1), hide: k => F(k)[1] * (W ? W[1] : 1), stone: s.arts?.stone || 1, rank: k => c(s.rank?.[k] ?? 0, 0, 3, 0), gear: 1 + WAR.gear.weapon.harm * w, coat: 1 + WAR.gear.armour.health * a, harm: 1 - WAR.supply.harm * (1 - sup), nerve: (W?.[2] || 0) - WAR.supply.nerve * (1 - sup) + WAR.fed.nerve * (fed - 0.5) * 2, speed: 1 - WAR.supply.speed * (1 - sup) };
}
const ONE = [1, 1];       // what the inventions of its owner make of a kind: harm, health (research.js war_arts)
// The shape a kind begins in, from side.form.
export function form_of(s, k) { const f = s.form && (typeof s.form === 'string' ? s.form : s.form[k]), F = f && WAR.form[f]; return F && F.gap && (!F.who || F.who.includes(k)) ? f : 'line'; }
