// Two things the opening asks of the rules (docs in opening.js). A file of its own with hardly any imports, because campaign.js and power/brain.js load it.
import { n_many } from './leaf.js';
import { place } from './atlas.js';
import { seat, seat_id } from './seat.js';
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function opening_sack(c, pl, a) {
  const O = c.play?.open;
  if (!O?.on || a?.owner !== 'robbers' || pl.id !== seat_id(c)) return false;
  const x = O.x,
    S = seat(c).store,
    gold = Math.min(60, Math.floor(S.gold));
  let burnt = 0;
  for (const q of [...c.land.of_place(pl.id)])
    if (burnt < 2 && q.sub === 'house' && !q.dead) {
      q.hp = 0;
      q.dead = true;
      burnt++;
    }
  c.land.rev++;
  c._stands.delete(pl.id);
  S.gold -= gold;
  pl.garrison = { spear: 6, archer: 5, mason: 1 }; // those who were only hurt
  pl.siege = null;
  x.sacked = 1;
  for (const b of [...c.armies.values()]) if (b.owner === 'robbers' && !b.fight && dist(b.p, pl.p) < 40) c.armies.delete(b.id);
  c.tell('raid', `They got in. ${n_many(burnt, 'hut')} burn and ${gold} gold is gone. But they are gone too, and we are still here.`, pl.p, 'bad');
  return true;
}

// no king takes the free castles of your own region before second 7,400, about minute 90 as people play: the first siege is yours
export const opening_keeps = (c, id) => {
  const q = c.t < 7400 && c.play?.open.x.castle && place(c, id);
  return !!q && q.kind === 'castle' && q.region === c.me && !q.owner;
};
