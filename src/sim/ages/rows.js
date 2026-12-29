// The row makers of the seven age files, so that every age has the same shapes. No rules here.
// One invention. line: food build trade war mind (the first age keeps its old id `stone` for build); col 1..5 (6 only for printing); fx: small effects, world.md 7.1.
export const T = (id, name, line, col, needs, fx, does, story = '', lane) => ({
  id,
  name,
  line,
  col,
  needs,
  fx,
  does,
  story,
  ...(lane !== undefined && { lane }),
});
// One building. at (optional, all must hold): in 'castle' | 'free' (a castle or capital, a free city) · one (one in the kingdom) · with (needs this building in the place) · near 'water'.
// price is the base price: stone, wood, iron x ERA.mat and gold x ERA.cost of its age. most: in one place, 0 = any number.
// tag (optional): what it is to other parts of the rules, with a number, summed in stands(c, pl).tag (war.md 17): field (room for planes) · silo (room for missiles) · works, mounts (trains guns; tanks and cars) ·
//   beds (for soldiers) · sky (guns against planes) · dome (missile shields: strikes it stops) · homes (people it holds) · launch, lance, drop (room for satellites, the Sky Lance, drop ships) · orbit (cheaper by price.orbit)
export const B = (id, name, w, d, price, jobs, fx, most, does, at = null, tag = null) => ({ id, name, w, d, price, jobs, fx, most, does, at, tag });
// One great work, final numbers. needs: inventions; days: with all hands and goods.
// at (optional): near 'water' | 'river' | 'strait' (it must stand beside that) · foot [w, d]: the ground it takes, where that is less than the work itself
export const W = (id, name, needs, days, whole, w, d, h, fx, does, at = null) => ({ id, name, needs, days, whole, w, d, h, fx, does, at });
// Where a huge project may stand (`where` of a project), read by projects.js. All that is said must hold:
//   seat: your capital · site: a ground with this good · kinds: kinds of place · border: tiles to the next place of another king · port: open water within so many tiles of a port
//   far, through: a line of at least so many tiles through so many places of yours · hubs, tier, regions, learn: so many cities of that size, in so many regions, with a building that
//   brings so much learning (or 4 learning blocks) · calm: the yards of `parts` stand in places of yours at least so calm
// One siege event: two answers, both can be right. {place} and {king} in a text are filled in.
// when, all must hold: way 'guns' | 'mine' | 'ring' (what you do now) · men (you have at least so many) · season · sky [kinds] · star (star-shaped walls) ·
//   guns (you have siege engines) · rail (a rail runs in) · coast · relief (friends of his can come) · spirit [from, to] · ring [from, to] · until (last age it makes sense in) ·
//   his (the place is at least of this age) · machines (you have tanks or other machines) · water (a river, a marsh or the sea lies beside it)
// answers [text, effect]. Effects, all optional:
//   price, gain {goods}: base numbers like a building's · wait: seconds in which your way of siege stands still · stop: this way is closed for good · half: seconds your guns work at half
//   spirit: points · ring: added to 0..1 · food: seconds of food in the place · wall: share of the chosen front that falls · nerve: percent for your men until the siege ends
//   lose, foe: share of your men, of his men · guns: share of your engines lost · intel: level · faith, feel: points (feel: with all other kings) · calm: points when you take the place
//   fight: 'sally' | 'relief' | 'night' · storm: you storm now · open: 'gate' or 'wall' stands open for the storm · end: you march off · chance: { p, yes: effect, no: effect }
export const S = (id, when, text, answers) => ({ id, when, text, answers });
