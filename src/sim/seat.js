// Where you rule. docs/FULL.md 6.3. Your first capital has the place id 'home' for ever; when it is lost or you move, c.play.seat names another place.
// So: 'where I rule' = seat(c) or seat_id(c), 'mine' = pl.owner === 'you', and the word 'home' only for the place with that id. No imports here, so anybody may load it.
export const seat_id = (c) => c.play?.seat || 'home';
export const seat = (c) => c.places.get(seat_id(c));
// The gold you can spend. In exile the seat is the place of your host, and his stores are not yours.
export const purse = (c) => (c.play?.exile ? c.vault.store : seat(c).store);
export const is_seat = (c, pl) => pl.id === seat_id(c);
// You rule from here now (power/realms.js calls it when your capital falls or comes back). The heroes of the old hall come along, and nobody governs the place where you live yourself.
export function court(c, to) {
  const old = seat_id(c);
  c.play.seat = to.id;
  to.rule = 'held';
  to.hist ||= [];
  for (const h of c.heroes.values()) if (h.place === old && !h.dead) h.place = to.id;
  if (c.council?.seat) delete c.council.seat[to.id];
}
// Is there another place of yours to rule from?
export const other_seat = (c, not) => c._list().some((q) => q.owner === 'you' && q !== not && q.kind !== 'site');
