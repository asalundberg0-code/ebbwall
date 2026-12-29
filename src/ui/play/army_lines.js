// Small orders on the cards that only show where they can be given: two armies become one, new weapons for old soldiers, straw men, an avalanche.
import { n_many } from '../../sim/leaf.js';
import { on_card } from '../../sim/cards.js';
import { refits } from '../../sim/recruit.js';
import { PASSES } from '../../sim/danger.js';
import { count } from '../../sim/city.js';

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  bare = (t) => String(t || '').replace(/\.$/, ''),
  yours = (c) => [...c.armies.values()].filter((a) => a.owner === 'you'),
  // into the first free room of a card: four on top, four behind More
  put = (card, a) => (!a ? card : card.acts.filter(Boolean).length < 4 ? { ...card, acts: [...card.acts, a] } : (card.more || []).filter(Boolean).length < 4 ? { ...card, more: [...(card.more || []), a] } : card); // prettier-ignore

// ---------------------------------------------------------------- two become one
const NEAR = 60;
const mate = (c, a) => yours(c).filter((b) => b !== a && !b.fight && !b.sea === !a.sea && far(a.p, b.p) < NEAR).sort((x, y) => far(x.p, a.p) - far(y.p, a.p))[0]; // prettier-ignore
const join = (a, b, more = {}) => ({
  ...{ n: 'join', t: `Join ${b.name}`, s: a.join === b.id ? 'They are on their way to them' : `Together ${count(a.units) + count(b.units)} ${a.sea ? 'ships' : 'men'}`, ic: 'join' },
  ...{ cmd: { do: 'join', army: a.id, to: b.id }, go: 'army:' + b.id, ...more },
});
// Shift and a click on a second army of yours: the same card asks about the two
function two(c, a, x, card) {
  const b = c.armies.get(+x.slice(5));
  if (!b || b.owner !== 'you' || b === a) return card;
  return {
    ...card,
    ...{ key: `two:${a.id}:${b.id}`, title: `${a.name} and ${b.name}`, sub: `${count(a.units) + count(b.units)} in all`, back: 1, more: [], flag: '' },
    facts: [{ t: `${a.name} walks to ${b.name}, and they become one` }, a.hero && b.hero ? { t: `${c.heroes.get(b.hero)?.name} leads them. ${c.heroes.get(a.hero)?.name} goes home` } : null],
    acts: [join(a, b, { t: 'Become one army', gold: 1, off: b.fight ? 'They are in a fight.' : '' })],
  };
}

// ---------------------------------------------------------------- old soldiers made new: all with one press
export function refit_act(c, h) {
  if (!c.full || !refits(c, h).length) return null;
  const cmd = { do: 'refit', kind: 'all', ...(h.kind ? { place: h.id } : { army: h.id }) },
    p = c.preview(cmd);
  if (!p.ok && /must stand at|learning it/.test(p.why)) return null; // shown where it can be done
  return { n: 'refit', t: 'Better weapons', s: p.ok ? `For ${n_many(refits(c, h).reduce((s, r) => s + r.n, 0), 'man', 'men')}.` : '', tip: bare(p.why), ic: 'weapon', cmd, cost: p.cost, off: p.ok ? '' : p.why };
}

// ---------------------------------------------------------------- straw men, the mountain
const danger_near = (c, p) => [...c.armies.values()].some((b) => b.owner !== 'you' && c.hostile('you', b.owner) && far(b.p, p) < 90 && (b.seen || b.warned));
function feign_act(c, h) {
  const cmd = { do: 'feign', ...(h.kind ? { place: h.id } : { army: h.id }) };
  return danger_near(c, h.p) && c.preview(cmd).ok ? { n: 'feign', t: 'Set up straw men', s: 'From afar you look 50% stronger', ic: 'camp', cmd } : null;
}
function slide_act(c, p) {
  const q = PASSES.filter((q) => far(q.p, p) < 34).sort((x, y) => far(x.p, p) - far(y.p, p))[0],
    r = q && c.preview({ do: 'avalanche', pass: q.id });
  return r && (r.ok || /^(Your own men|Men of)/.test(r.why)) ? { n: 'avalanche', t: 'Bring the mountain down', s: bare(r.why), ic: 'hill', cmd: { do: 'avalanche', pass: q.id }, off: r.ok ? '' : r.why } : null; // prettier-ignore
}

on_card('army', (c, hit, x, card) => {
  const a = c.armies.get(hit.army);
  if (x?.startsWith?.('join.')) return two(c, a, x, card);
  if (x || !c.full || a.fight) return card;
  const b = mate(c, a);
  for (const act of [slide_act(c, a.p), refit_act(c, a), b && join(a, b), feign_act(c, a)]) card = put(card, act);
  return card;
});
on_card('fleet', (c, hit, x, card) => {
  const a = c.armies.get(hit.army);
  if (x?.startsWith?.('join.')) return two(c, a, x, card);
  const b = !x && c.full && !a.fight && mate(c, a);
  return b ? put(card, join(a, b)) : card;
});
on_card('foe', (c, hit, x, card) => {
  const a = c.armies.get(hit.army);
  return x || !c.full || !a || !c.hostile('you', a.owner) || !PASSES.some((q) => far(q.p, a.p) < 12) ? card : put(card, slide_act(c, a.p));
});
for (const kind of ['city', 'taken'])
  on_card(kind, (c, hit, x, card) => {
    const pl = c.places.get(hit.place || c.land.pieces.get(hit.piece)?.place);
    return x || !c.full || !pl ? card : put(put(card, refit_act(c, pl)), feign_act(c, pl));
  });
