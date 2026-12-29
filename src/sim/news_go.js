// Where a notice leads: to the page or the card on which one can do something about it. Used by the lines at the right (feed.js) and by the News tab.
//   go_of(c, n) -> a route for hud.follow, or '' when there is nothing to do and nowhere to go. n = { e, text, p, go }; go = a route the teller gave himself
import { NEWS } from './news.js';
import { ways_out } from './way_out.js';
import { allies } from './power/relations.js';

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  NEAR = 22; // tiles round a place that are "there"

// the king whose name comes first in the words; name of the land counts as well
function king_in(c, text) {
  let best = '',
    at = 1e9;
  for (const l of c.lords.values()) {
    const marshal = l.marshal?.name;
    for (const w of [l.name, marshal]) {
      const i = w ? text.indexOf(w) : -1;
      if (i >= 0 && i < at) {
        at = i;
        best = l.id;
      }
    }
  }
  return best;
}
// the newest person of that name who still lives: a child bears the name of its grandfather
function person_in(c, text) {
  let best = null;
  for (const p of c.folk?.values() || []) {
    if (p.dead || p.gone || !p.name || !text.includes(p.name)) continue;
    if (!best || p.name.length > best.name.length || (p.name.length === best.name.length && (p.age ?? 0) < (best.age ?? 0))) best = p;
  }
  return best?.id || '';
}
function place_at(c, p) {
  if (!p) return '';
  let best = '',
    d = NEAR;
  for (const q of c.places.values()) {
    const e = far(q.p, p) - (q.r || 0) * 0.6;
    if (e < d) {
      d = e;
      best = q.id;
    }
  }
  return best;
}
const army_at = (c, p, text) => {
  let best = 0,
    d = 1e9;
  for (const a of c.armies.values()) {
    if (a.owner !== 'you') continue;
    const e = (p ? far(a.p, p) : 500) - (a.name && text.includes(a.name) ? 1000 : 0);
    if (e < d && (e < NEAR || e < 0)) {
      d = e;
      best = a.id;
    }
  }
  return best;
};

const FIGHTS = ['fight', 'attack', 'warn', 'siege', 'army', 'arrive', 'raise'];
// the fight of yours that runs there now, for its card and its notices
export const fight_go = (c, p) => {
  const f = p && c.fights.find((f) => f.owner?.includes('you') && far(f.p, p) < NEAR);
  return f ? `fly:${Math.round(f.p.x)},${Math.round(f.p.y)}` : '';
};
const spot = (c, n) => {
    const id = place_at(c, n.p);
    if (id && ['siege', 'warn', 'attack'].includes(n.e) && c.places.get(id).siege) return `place:${id}:siege`;
    if (id && n.e === 'sight' && c.play?.sights?.some((s) => s.place === id)) return `place:${id}:sight`;
    return id ? 'place:' + id : n.p ? `fly:${Math.round(n.p.x)},${Math.round(n.p.y)}` : '';
  },
  king = (c, n) => {
    const id = king_in(c, n.text);
    return id ? `world:kings:${id}` : n.p ? spot(c, n) : 'world:kings';
  },
  town = (c, n) => {
    const a = [...c.armies.values()].find((x) => x.owner === 'you' && x.name && n.text.includes(x.name));
    return a ? 'army:' + a.id : spot(c, n) || 'kingdom:cities';
  },
  army = (c, n) => {
    const id = army_at(c, n.p, n.text);
    return id ? 'army:' + id : spot(c, n) || 'army';
  },
  to = (route) => () => route,
  house = (c, n) => {
    const id = person_in(c, n.text);
    return 'kingdom:house' + (id ? ':' + id : '');
  },
  learn = to('kingdom:learning'),
  work = to('kingdom:learning:project'),
  spies = to('world:kings:spies'),
  none = to('');
// every kind that has a page of its own; all others go to their spot on the land
export const GO = {
  ...{ spy: spies, spy_done: spies, spy_caught: spies, spy_hit: spies },
  ...{ invent: learn, first: learn, learn, age: learn },
  ...{ project: work, rival_project: work, ship: work, ship_big: work },
  ...{ birth: house, family: house, heir: house, ill: house, death: house, dead: house, mourn: (c, n) => (n.who && c.heroes.has(n.who) ? 'kingdom:heroes' : house(c, n)), wedding: house },
  ...{ boon: to('kingdom:house'), bet: to('kingdom:house'), trophy: to('kingdom:house:trophies') },
  ...{ people: to('kingdom:council'), council: to('kingdom:council') },
  ...{ hero: to('kingdom:heroes'), rank: to('kingdom:heroes'), unitlost: to('kingdom:heroes'), duel: to('kingdom:heroes') },
  ...{ war: king, peace: king, betray: king, league: king, gift: king, deal: king, lords: king, meet: king, yield: king, fell: king },
  ...{ their_way: king, nemesis: king, throne: king, back: king, avenged: king, rival: (c, n) => (n.p ? spot : king)(c, n), prisoners: king },
  ...{ leave: town, starve: town, warn: town, rule: town, hold: town, revolt: town, feast: town, crisis: town, coin: to('world:trade') },
  ...{ army, arrive: army, supply: army, find: army, raise: army, ice: army, weary: army },
  ...{ exile: (c) => (c.play?.exile ? 'kingdom:exile' : ''), power: to('world:map') },
  ...{ goal: none, season: none, snow: none, harvest: none, ask: none },
};
export function go_of(c, n) {
  if (n.go !== undefined) return n.go || '';
  const w = (FIGHTS.includes(n.e) && fight_go(c, n.p)) || (GO[n.e] || spot)(c, n);
  if (w || ['goal', 'season', 'snow', 'harvest', 'ask'].includes(n.e)) return w || '';
  const id = king_in(c, n.text); // no spot of its own, but a king has done it
  return id ? 'world:kings:' + id : '';
}
// The one thing to do about a warning, named on its box: send who can come, call an ally, or go there.
//   act_of(c, n) -> { t, go, cmd? } | null     n = a line that is bad news. Looks only.
const DANGER = ['attack', 'siege', 'warn', 'lost', 'raid', 'revolt', 'flipped'];
export function act_of(c, n) {
  const way = go_of(c, n);
  if (!way) return null;
  // what runs out is bought from the box itself
  const good = n.e === 'short' && /^world:trade:(\w+)$/.exec(way)?.[1],
    w = good && ways_out(c, good, 40).find((x) => x.id === 'buy');
  if (w) return { t: w.btn, go: way, cmd: w.cmd };
  const id = DANGER.includes(n.e) ? place_at(c, n.p) : '',
    pl = id && c.places.get(id);
  if (n.e === 'attack') {
    // the page "If they come to ...": your chance, your men on the walls, three ways to hold it
    const a = [...c.armies.values()].find((a) => a.owner !== 'you' && a.seen && n.p && far(a.p, n.p) < 30 && c.places.get(a.order?.place)?.owner === 'you'),
      q = a ? c.places.get(a.order.place) : pl;
    if (c.full && q?.owner === 'you' && !q.siege && Object.values(q.garrison).some((v) => v > 0)) return { t: 'Your chance', go: 'plan:' + q.id };
  }
  if (pl?.owner === 'you') {
    // "no army of yours can be there in time" (war.js in_time) and "Send help" on one box would be two truths
    const out = !/no army of yours can be there in time/i.test(n.text) && [...c.armies.values()].some((a) => a.owner === 'you' && !a.sea && !a.fight && far(a.p, pl.p) > 14),
      friend = !out && c.full && allies(c, 'you').map((id) => c.lords.get(id)).find((l) => l?.alive);
    if (out) return { t: 'Send help', go: 'army:send:' + pl.id };
    if (friend) return { t: 'Call an ally', go: 'world:kings:' + friend.id };
  }
  return { t: /^world:kings/.test(way) ? 'See who' : /^(fly|place|army)/.test(way) ? 'Go there' : 'Open', go: way };
}
export const go_kinds = () => Object.keys(NEWS);
