// Losing the capital, or everything: exile, the ways back and their price, and places that rise for you. docs/full/power.md 14.3, play.md 12.4.
//   lost_seat(c, lost)       realms.js, when no place is left to rule from: c.play.exile begins
//   exile_step(c)            every two seconds: food, hunger, new men, jobs, risings, and the end of it as soon as a place is yours
//   exile_view(c)            for the pages: { host, by, text, men, gold, now, ways: [{ way, name, price, gain, ok, why, cmd }] } or null
//   fate_calm(c, pl)         rows for calm_step: your old places do not get used to the new ruler
//   heart(c, pl, by)         { nerve, guards } in a fight for a place that was yours
//   {do:'exile', way}        rise (place) | pact | serve | oath | join;   later, with a debt from a pact: pay (place) | break
// c.play.exile = { t, host, stage, at, lost, by, bands, gone, jobs, job, pact, rise, ask }
//   host = id of a king, '' = a free village or the woods. stage: 'choose' | 'busy'. at = the place where you live, and c.play.seat too.
// c.play.debt = { to, until, more } what you owe after a pact. c.play.safe = until then no king plans anything new against you.
// What can be lost for good: gold, stores, all of the council but two, and the love of old places, which ends after LOVE days.
import { n_many } from './leaf.js';
import { Defs } from './defs.js';
import { count } from './city.js';
import { power } from './lords.js';
import { cost_of_age } from './eras.js';
import { pick_kind } from './units.js';
import { on_slot, power_event } from './slots.js';
import { ask_player, add_ask } from './decide.js';
import { add_aims } from './aims.js';
import { add_news } from './news.js';
import { reveal, known_place } from './fog.js';
import { army_new, gear0 } from './war.js';
import { court, seat_id } from './seat.js';
import { sway } from './people.js';
import { JOBS8 } from './council/jobs.js';
import { rel, feel_add2, hand_over } from './power/relations.js';
import { at_war, war_start } from './power/wars.js';
import { places_of, seat_of } from './power/realms.js';

const DAY = Defs.CITY.day,
  MEN = [40, 28, 18, 12], // the band, and what still comes after each one that is lost
  SAFE = 900,
  LOVE = 20, // days an old place waits for you; your own people wait twice as long
  NEAR = 60, // so close you must stand when a place rises
  RISES = 15, // calm under which it does
  STIR = 60, // gold in the first age
  STIR_DAYS = 3,
  JOB_DAYS = 8,
  DEBT_DAYS = 12,
  FED = 120, // so many of your men the host feeds
  V = (x, y) => ({ x, y }),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  no = (why) => ({ ok: false, why }),
  coin = (c, n) => Math.round(n * cost_of_age(c.age_of('you'))),
  by_id = (a, b) => (a.id < b.id ? -1 : 1);

add_news({ exile: { w: 2, stop: 'end' }, rising: { w: 2 } });

// ---------------------------------------------------------------- what they feel
const once = (c, pl) => pl.kind !== 'site' && (pl.id === 'home' || !!c.play?.aimed?.n['lost:' + pl.id]);
const loves = (c, pl) => once(c, pl) && pl.owner !== 'you' && c.t - (pl.rule_t || 0) < LOVE * DAY * (pl.folk_of === c.me ? 2 : 1);
export function fate_calm(c, pl) {
  const x = c.play?.exile;
  if (!x || !pl.owner || pl.owner === 'you' || !loves(c, pl)) return [];
  const rows = [{ text: 'They wait for their old ruler', n: -4 }];
  if (x.rise?.place === pl.id && c.t < x.rise.until) rows.push({ text: 'Your friends are at work there', n: -20 });
  return rows;
}
// Guards among people who love somebody else fight badly, and your men know every street.
export function heart(c, pl, by) {
  if (!c.full || by !== 'you' || !pl.owner || !loves(c, pl)) return null;
  return { nerve: pl.id === 'home' ? 0.2 : 0.1, guards: -0.3 };
}

// ---------------------------------------------------------------- the fall
const bands = (c) => [...c.armies.values()].filter((a) => a.owner === 'you' && !a.sea);
const king = (c, id) => c.lords.get(id);
// Who takes you in: the king you swore to, else the one who likes you best and did not do it; else the nearest free village; else the woods.
function find_host(c, by, p, not = '') {
  const can = (l) => l.alive && l.id !== by && l.id !== not && !at_war(c, 'you', l.id) && seat_of(c, l.id)?.owner === l.id,
    L = [...c.lords.values()].filter((l) => can(l) && rel(c, l.id, 'you').met && rel(c, l.id, 'you').feel > -25);
  L.sort((a, b) => (b.id === c.you.over) - (a.id === c.you.over) || rel(c, b.id, 'you').feel - rel(c, a.id, 'you').feel || by_id(a, b));
  if (L.length) return { host: L[0].id, at: seat_of(c, L[0].id) };
  const near = (ok) =>
    c
      ._list()
      .filter((q) => q.id !== not && ok(q))
      .sort((a, b) => dist(a.p, p) - dist(b.p, p) || by_id(a, b))[0];
  return {
    host: '',
    at:
      near((q) => !q.owner && q.kind === 'village') ||
      near((q) => !q.owner && q.kind !== 'castle') ||
      near((q) => q.owner !== by) ||
      near(() => true),
  };
}
function settle(c, x, h) {
  const was = seat_id(c);
  x.host = h.host;
  x.at = c.play.seat = h.at.id;
  x.came = c.t;
  for (const o of c.heroes.values()) if (!o.dead && !o.army && (o.place === was || c.places.get(o.place)?.owner !== 'you')) o.place = x.at;
  reveal(c, h.at.p, 24);
}
// realms.js: the capital fell, but you have other places. Your council takes it badly.
export function seat_moved(c) {
  for (const j of JOBS8) {
    const p = c.folk.get(c.council?.seat?.[j.id]);
    if (p) sway(c, p, 'fallen', 'The capital fell', -10);
  }
}
const lives = (c, x) => (x.host ? `at the court of ${c.who(x.host)}` : c.places.get(x.at).owner ? 'in the woods' : `in ${c.places.get(x.at).name}`);

export function lost_seat(c, lost) {
  if (!c.play) return;
  const x = (c.play.exile = {
    ...{ t: c.t, host: '', stage: 'choose', at: '', came: c.t, lost: lost.id, by: lost.owner || '' },
    ...{ bands: 0, gone: 0, jobs: 0, job: null, pact: null, rise: null, ask: 0, n: (c.play.exile?.n || 0) + 1 },
  });
  c.play.debt = null;
  c.play.safe = c.t + SAFE;
  for (const q of places_of(c, 'you')) c._own(q, ''); // camps run by themselves
  settle(c, x, find_host(c, x.by, lost.p));
  c.play.aims = [];
  const left = scatter(c);
  c.vault.store.gold = Math.max(0, c.vault.store.gold * 0.1) + coin(c, 100);
  new_band(c, x);
  c.tell(
    'exile',
    `${lost.name} is lost, and with it the last of your land. You live ${lives(c, x)} now, with a few men and a little gold.${left ? ` ${left} of your council have gone their own way.` : ''}`,
    c.places.get(x.at).p,
    'bad',
    2,
  );
}
// Two stay, the most loyal. The others are gone for good. Your family and your heroes never leave.
function scatter(c) {
  const seats = c.council?.seat || {},
    house = new Set((c.house?.tree || []).map((p) => p.id)),
    L = JOBS8.map((j) => c.folk.get(seats[j.id])).filter((p, i, A) => p && !p.dead && !p.gone && !house.has(p.id) && A.indexOf(p) === i);
  L.sort((a, b) => b.mood - a.mood || by_id(a, b));
  for (const p of L.slice(2)) p.gone = c.day;
  return Math.max(0, L.length - 2);
}
function new_band(c, x) {
  const men = MEN[Math.min(x.bands, MEN.length - 1)],
    at = c.places.get(x.at),
    have = bands(c).reduce((n, a) => n + count(a.units), 0);
  x.gone = 0;
  if (have >= men * 2) return; // an army of yours is still in the field
  const u = {},
    put = (role, n) => {
      const k = pick_kind(c, 'you', role) || pick_kind(c, 'you', 'line');
      if (k) u[k] = (u[k] || 0) + n;
    };
  put('line', men - Math.round(men * 0.4));
  put('shot', Math.round(men * 0.4));
  const h = [...c.heroes.values()].filter((o) => !o.dead && !o.army).sort((a, b) => b.level - a.level || by_id(a, b))[0],
    p = c.gate_of(at),
    id = c.next++;
  c.flags.armies_you = (c.flags.armies_you || 0) + 1;
  const a = army_new({
    ...{ id, owner: 'you', name: 'The faithful', units: u, engines: {}, making: null, plans: [], hero: h ? h.id : '' },
    ...{ p: V(p.x, p.y), q: V(p.x, p.y), path: [], order: { do: 'camp', place: '', p: V(p.x, p.y) }, food: 2, camp: true, fight: 0 },
    ...{ speed: 1.6, seen: true, warned: '', warned_t: 0, hold: 0, safe: 0, follow: 0, join: 0, loot: null, from: at.id },
    ...{ vet: {}, names: {}, fame: {}, gear: gear0(), supply: 1, fed: 0.5 },
  });
  if (h) {
    h.army = id;
    h.place = '';
    h.hurt = 0;
  }
  c.armies.set(id, a);
  a.speed = c.speed_of(a);
}
const strongest = (c) =>
  bands(c)
    .filter((a) => !a.fight)
    .sort((a, b) => power(b.units) - power(a.units) || a.id - b.id)[0] || null;

// ---------------------------------------------------------------- the ways back
const old_places = (c) => c._list().filter((q) => q.owner && loves(c, q));
const here = (c, x) => c.places.get(x.at);
const war_k = (pl) => (pl.kind === 'castle' || pl.kind === 'home' ? 2 : 1.2); // walls
const need = (pl) => power(pl.garrison) * war_k(pl);
// where a rising has the best chance
function best_rise(c, x) {
  const p = here(c, x).p,
    score = (q) => (q.people || 30) * 0.35 - power(q.garrison) * 0.7 - q.calm * 0.5 - dist(q.p, p) / 20 + (q.id === 'home' ? 15 : 0);
  return (
    old_places(c)
      .filter((q) => !(c.t - q.rose < 6 * DAY))
      .sort((a, b) => score(b) - score(a) || by_id(a, b))[0] || null
  );
}
// what the host wants taken: the weakest place of his enemies, of the king who drove you out, or one that listens to nobody
function best_job(c, x) {
  const p = here(c, x).p,
    seats = new Set([...c.lords.values()].map((l) => l.seat)),
    ok = (q) =>
      q.kind !== 'site' &&
      q.kind !== 'ruin' &&
      q.owner !== x.host &&
      !seats.has(q.id) &&
      !once(c, q) &&
      dist(q.p, p) < 260 &&
      (!q.owner || q.owner === x.by || at_war(c, x.host, q.owner));
  return (
    c
      ._list()
      .filter(ok)
      .sort((a, b) => need(a) + dist(a.p, p) / 8 - need(b) - dist(b.p, p) / 8 || by_id(a, b))[0] || null
  );
}
// Men of the host go over to you, at most `share` of those in his capital. Answers how many.
function lend(c, x, share, want) {
  const G = here(c, x).garrison,
    a = strongest(c);
  let left = Math.min(want, Math.floor(count(G) * share)),
    n = 0;
  if (!a) return 0;
  for (const k of Object.keys(G).sort((p, q) => G[q] - G[p] || (p < q ? -1 : 1))) {
    const m = Math.min(left, Math.ceil(G[k] * share));
    if (m <= 0) continue;
    G[k] -= m;
    if (!G[k]) delete G[k];
    a.units[k] = (a.units[k] || 0) + m;
    left -= m;
    n += m;
  }
  return n;
}
// A roof he can give: his weakest village, else a free one nearby
function gift_of(c, x) {
  const p = here(c, x).p,
    his = places_of(c, x.host).filter((q) => q.kind !== 'site' && q.id !== x.at && !q.siege),
    free = c._list().filter((q) => !q.owner && q.kind === 'village' && !q.siege),
    villages = his.filter((q) => q.kind === 'village');
  if (villages.length && his.length >= 3) return villages.sort((a, b) => (a.people || 0) - (b.people || 0) || by_id(a, b))[0];
  return free.sort((a, b) => dist(a.p, p) - dist(b.p, p) || by_id(a, b))[0] || his[0] || null;
}
const give = (c, pl) => (pl.owner ? hand_over(c, pl.id, 'you') : c._take(pl, 'you', null));

const WAYS = {
  pact: {
    name: 'A city for a city',
    price: () => `When you have land again, you owe him a place of yours within ${DEBT_DAYS} days`,
    gain: () => 'Almost half the men of his capital march with you, now',
    can(c, x) {
      if (!x.host) return 'No king has taken you in.';
      if (x.pact) return 'His men are with you already.';
      if (rel(c, x.host, 'you').feel < -10) return `${c.who(x.host)} does not trust you enough. Fight for him first.`;
      if (count(here(c, x).garrison) < 10) return `${c.who(x.host)} needs every man himself.`;
      return strongest(c) ? '' : 'You have no men to lead them.';
    },
    go(c, x) {
      const n = lend(c, x, 0.45, 400);
      x.pact = { to: x.host };
      c.tell('exile', `${n_many(n, 'man', 'men')} of ${c.who(x.host)} follow you now. Take a place, and give one for it.`, strongest(c)?.p || null, 'good', 2);
    },
  },
  rise: {
    name: 'Stir up an old place',
    price: (c, x, pl) => `${coin(c, STIR)} gold, and some of the people in ${pl?.name || 'the city'} will die for you`,
    gain: () => `It rises for you when its calm is under ${RISES} and your men stand within ${NEAR} tiles`,
    can(c, x, pl) {
      if (!pl) return 'No old place of yours waits for you anymore.';
      if (!loves(c, pl) || !pl.owner) return `Nobody in ${pl.name} waits for you.`;
      if (x.rise && c.t < x.rise.until) return `Your friends are at work in ${c.places.get(x.rise.place).name} already.`;
      if (c.t - pl.rose < 6 * DAY) return `${pl.name} has only just risen. They are afraid.`;
      return c.vault.store.gold < coin(c, STIR) ? `That takes ${coin(c, STIR)} gold.` : '';
    },
    go(c, x, pl) {
      c.vault.store.gold -= coin(c, STIR);
      x.rise = { place: pl.id, until: c.t + STIR_DAYS * DAY };
      c.tell('exile', `Your friends carry songs and knives into ${pl.name}. Bring your men close and wait.`, pl.p, '', 1);
    },
  },
  serve: {
    name: 'Fight for your host',
    price: () => 'Your men bleed for him, and what you take is his',
    gain: (c, x) => (x.jobs ? 'After this one he gives you a village' : 'Gold, more men and his trust; after two he gives you a village'),
    can(c, x) {
      if (!x.host) return 'No king has taken you in.';
      if (x.job) return `He waits for ${c.places.get(x.job.place).name}.`;
      if (!strongest(c)) return 'You have no men.';
      return best_job(c, x) ? '' : `${c.who(x.host)} has nothing for you to do.`;
    },
    go(c, x) {
      const q = best_job(c, x);
      x.job = { place: q.id, until: c.t + JOB_DAYS * DAY };
      reveal(c, q.p, 20);
      lend(c, x, 0.2, 15);
      c.tell('exile', `${c.who(x.host)} wants ${q.name} within ${JOB_DAYS} days. A few of his men come with you.`, q.p, '', 2);
    },
  },
  oath: {
    name: 'Kneel before your host',
    price: () => 'You are his man: a fifth of your gold and your soldiers when he calls',
    gain: () => 'A village to rule from, at once',
    can: (c, x) => (!x.host ? 'No king has taken you in.' : gift_of(c, x) ? '' : `${c.who(x.host)} has no village to give.`),
    go(c, x) {
      const pl = gift_of(c, x);
      Object.assign(c.you, { state: 'vassal', over: x.host });
      power_event(c, { kind: 'yielded', by: 'you', to: x.host, n: 0, x: { pick: 'oath' } });
      give(c, pl);
    },
  },
  join: {
    name: 'Become one of them',
    price: () => 'All your gold, and you rule a village and no city',
    gain: (c, x) => `${here(c, x).name} makes you its head`,
    can(c, x) {
      const q = here(c, x);
      if (x.host || q.owner || q.kind !== 'village') return 'Only a free village can do that.';
      const d = Math.ceil((x.came + 2 * DAY - c.t) / DAY);
      return d > 0 ? `They want to know you first: ${d} more ${d === 1 ? 'day' : 'days'}.` : '';
    },
    go(c, x) {
      c.vault.store.gold = 0;
      give(c, here(c, x));
    },
  },
};
const target = (c, x, way, id) => (way === 'rise' ? (id ? c.places.get(id) : best_rise(c, x)) : null);
function row(c, x, way, id) {
  const W = WAYS[way],
    pl = target(c, x, way, id),
    why = W.can(c, x, pl);
  return {
    ...{ way, name: way === 'rise' && pl ? `Stir up ${pl.name}` : W.name, price: W.price(c, x, pl), gain: W.gain(c, x, pl), ok: !why, why },
    cmd: { do: 'exile', way, ...(way === 'rise' && pl && { place: pl.id }) },
  };
}
export function exile_view(c) {
  const x = c.play?.exile;
  if (!x) return null;
  return {
    ...{ host: x.host, by: x.by, at: x.at, text: `You live ${lives(c, x)}.`, gold: Math.floor(c.vault.store.gold) },
    men: bands(c).reduce((n, a) => n + count(a.units), 0),
    now: now_text(c, x),
    ways: Object.keys(WAYS).map((w) => row(c, x, w)),
    offer: offers(c, x),
    story: story(c, x),
    has: still(c, x),
  };
}
// the two or three ways worth showing: what is possible, and when that is one alone the next one too, grey, with what it needs
function offers(c, x) {
  const order = x.bands >= 2 ? ['oath', 'join', 'rise', 'pact', 'serve'] : ['pact', 'rise', 'serve', 'join', 'oath'],
    all = order.map((w) => row(c, x, w)),
    L = all.filter((r) => r.ok).slice(0, 3);
  if (L.length < 2)
    L.push(...all.filter((r) => !r.ok && (r.way === 'join' ? !x.host && !here(c, x).owner : !!x.host || r.way === 'rise')).slice(0, 2 - L.length));
  return L.map((r) => ({ ...r, help: `${r.gain}. The price: ${r.price.charAt(0).toLowerCase() + r.price.slice(1)}.` }));
}
const story = (c, x) =>
  `${c.places.get(x.lost).name} was the last of your land${x.by ? `. It fell to ${c.who(x.by)}` : ''}.${x.host ? ` ${c.who(x.host)} feeds you and your men.` : ''}`;
// what is left to you, as rows: [picture, words]
function still(c, x) {
  const L = bands(c),
    men = L.reduce((n, a) => n + count(a.units), 0),
    old = old_places(c).filter((q) => heart(c, q, 'you'));
  return [
    ['men', men ? `${n_many(men, 'man', 'men')} who follow you` : 'No men now. Others will come'],
    ['gold', `${Math.floor(c.vault.store.gold)} gold`],
    ...(old.length ? [['flag', `${old.length === 1 ? old[0].name : `${n_many(old.length, 'place')}`} still ${old.length === 1 ? 'loves' : 'love'} you`]] : []),
  ];
}
// what stands between you and a place of your own at this moment
function now_text(c, x) {
  const name = (id) => c.places.get(id).name;
  if (!bands(c).length) return 'Wait for new men';
  if (x.job) return `Take ${name(x.job.place)} for ${c.who(x.host)}`;
  if (x.rise && c.t < x.rise.until) return `Camp near ${name(x.rise.place)} until it rises`;
  if (x.pact) return `Take ${name(aim_at(c, x).id)} with the men of ${c.who(x.pact.to)}`;
  return 'Find a way back';
}
// the place worth storming: an old one before a strange one, the weakest first
function aim_at(c, x) {
  const p = here(c, x).p,
    v = (q) => need(q) * (heart(c, q, 'you') ? 0.6 : 1) + dist(q.p, p) / 10 + (once(c, q) ? 0 : 40),
    ok = (q) =>
      q.kind !== 'site' &&
      (q.kind !== 'ruin' || once(c, q)) &&
      q.owner !== 'you' &&
      q.owner !== (x.host || '-') &&
      (once(c, q) || known_place(c, q.id)) &&
      (!q.owner || q.owner === x.by || at_war(c, 'you', q.owner));
  return (
    c
      ._list()
      .filter(ok)
      .sort((a, b) => v(a) - v(b) || by_id(a, b))[0] || c.places.get(x.lost)
  );
}

add_aims({
  exile: {
    group: 'world',
    w: 1000,
    again: 1,
    when: (c) => (c.play.exile ? { ex: c.play.exile.n } : null),
    still: (c) => !!c.play.exile,
    hot: () => true,
    text: (c) => now_text(c, c.play.exile),
    why: () => 'One place taken, given or risen, and you have land again.',
    at: () => 0,
    of: () => 1,
    go(c) {
      const x = c.play.exile;
      return 'place:' + (x.job?.place || (x.rise && c.t < x.rise.until && x.rise.place) || (x.pact ? aim_at(c, x).id : x.at));
    },
    p: (c) => here(c, c.play.exile).p,
  },
});

// ---------------------------------------------------------------- the letters
add_ask('exile', { never: true, late: () => {}, gone: (c) => c.play.exile?.stage !== 'choose' });
add_ask('exile_debt', { never: true, gone: (c) => !c.play.debt });
function ask_way(c, x) {
  if (c.t < x.ask || c.asks.some((q) => q.kind === 'exile') || c.play.wait.some((q) => q.kind === 'exile')) return;
  const L = offers(c, x);
  if (!L.some((r) => r.ok)) return void (x.ask = c.t + 60);
  const text = `${c.places.get(x.lost).name} is gone, and you live ${lives(c, x)}. How do you mean to come back?`,
    options = L.map((r) => ({
      id: r.way,
      text: r.name,
      help: r.help,
      cmd: r.cmd,
    }));
  if (ask_player(c, { kind: 'exile', stop: 'end', size: 3, ttl: 600, text, options, lord: x.host })) x.ask = c.t + 240;
}

// ---------------------------------------------------------------- a place rises for you
function try_rise(c, x) {
  const L = bands(c);
  for (const pl of old_places(c)) {
    if (pl.calm >= RISES || c.t - pl.rose < 6 * DAY || c.fights.some((f) => f.place === pl.id)) continue;
    const men = L.filter((a) => !a.fight && dist(a.p, pl.p) < NEAR);
    if (!men.length) continue;
    const by = pl.owner,
      n = (pl.people || 30) * 0.35,
      mob = { spear: Math.round(n * 0.65), archer: Math.round(n * 0.35) },
      won = (power(mob) + men.reduce((s, a) => s + power(a.units), 0) * 0.5) * c.range(0.75, 1.2) > power(pl.garrison) * 0.7;
    pl.rose = c.t;
    pl.low = 0;
    // a rising you paid for somewhere else goes on
    if (!x.rise || x.rise.place === pl.id) {
      x.rise = null;
      x.stage = 'choose';
    }
    for (const a of men) for (const k in a.units) if (!(a.units[k] = Math.ceil(a.units[k] * (won ? 0.92 : 0.65)))) delete a.units[k];
    pl.people = Math.max(Math.min(pl.people, 10), Math.round(pl.people * (won ? 0.88 : 0.8)));
    pl.grief += won ? 6 : 15;
    if (!won) {
      pl.calm = 35;
      for (const k in pl.garrison) if (!(pl.garrison[k] = Math.floor(pl.garrison[k] * 0.75))) delete pl.garrison[k];
      c.tell('rising', `${pl.name} rose for you and was beaten down. Many are dead, and they will not dare it again soon.`, pl.p, 'bad', 2);
      power_event(c, { kind: 'revolt', by, to: '', place: pl.id, n: 0 });
      return;
    }
    c._take(pl, 'you', null);
    pl.garrison = mob;
    c.tell('rising', `${pl.name} rises and opens the gate for you! The soldiers of ${c.who(by)} are dead or gone.`, pl.p, 'good', 2);
    power_event(c, { kind: 'revolt', by, to: 'you', place: pl.id, n: 1 });
    return;
  }
}

// ---------------------------------------------------------------- the way home
// An empty ruin is a roof and no land: it counts when people have come to live there.
const is_land = (q) => q.kind !== 'site' && (q.kind !== 'ruin' || (q.people || 0) >= 30);
function came_back(c, x, pl) {
  if (seat_id(c) !== pl.id) court(c, pl);
  c.play.exile = null;
  c.play.safe = c.t + SAFE;
  c.play.aims = c.play.aims.filter((a) => a.id !== 'exile');
  guard(c, pl, 12);
  const joined = [];
  for (const q of old_places(c)) {
    if (joined.length > 2 || q.calm >= 50 || q.siege || dist(q.p, pl.p) > 100 || c.fights.some((f) => f.place === q.id)) continue;
    c._take(q, 'you', null);
    guard(c, q, 10);
    joined.push(q.name);
  }
  // plans that were made for these places before they were yours
  for (const o of [...(c.ops || [])])
    if (o.by !== 'you' && !o.result && c.places.get(o.to)?.owner === 'you') c.do({ do: 'op', by: o.by, id: o.id, what: 'stop' });
  if (x.pact && king(c, x.pact.to)?.alive) c.play.debt = { to: x.pact.to, until: c.t + DEBT_DAYS * DAY, more: 0 };
  c.tell(
    'exile',
    `You have land again. ${pl.name} is your capital now.${joined.length ? ` ${joined.join(' and ')} ${joined.length > 1 ? 'throw' : 'throws'} the soldiers out and ${joined.length > 1 ? 'join' : 'joins'} you.` : ''}${c.play.debt ? ` You owe ${c.who(c.play.debt.to)} a place within ${DEBT_DAYS} days.` : ''}`,
    pl.p,
    'good',
    2,
  );
}
function guard(c, pl, n) {
  const k = pick_kind(c, 'you', 'line') || 'spear',
    have = count(pl.garrison);
  if (have < n) pl.garrison[k] = (pl.garrison[k] || 0) + n - have;
}
function job_done(c, x, pl) {
  const men = { ...pl.garrison },
    a = strongest(c);
  hand_over(c, pl.id, x.host);
  pl.garrison = men; // whoever you left there stays, for him
  if (!count(men)) pl.garrison = { spear: 8, archer: 4 };
  x.job = null;
  x.jobs++;
  x.stage = 'choose';
  x.ask = 0;
  const gold = coin(c, 80),
    n = a ? lend(c, x, 0.25, 20) : 0;
  c.vault.store.gold += gold;
  feel_add2(c, x.host, 'you', 'served', 'You fought for him', 8);
  c.tell(
    'exile',
    `${pl.name} belongs to ${c.who(x.host)} now. He pays ${gold} gold${n ? `, and ${n} of his men stay with you` : ''}.`,
    pl.p,
    'good',
    2,
  );
  if (x.jobs < 2) return;
  const q = gift_of(c, x);
  if (q) give(c, q);
}

// ---------------------------------------------------------------- the debt
const payable = (c) => {
  const L = places_of(c, 'you').filter((q) => q.kind !== 'site' && q.id !== seat_id(c) && !q.siege);
  return L.sort((a, b) => (b.kind === 'castle') - (a.kind === 'castle') || (b.people || 0) - (a.people || 0) || by_id(a, b));
};
function debt_step(c) {
  const D = c.play.debt;
  if (!king(c, D.to)?.alive || at_war(c, 'you', D.to)) return void (c.play.debt = null);
  if (c.t < D.until - DAY) return;
  const L = payable(c);
  let asked = [...c.asks, ...c.play.wait].some((q) => q.kind === 'exile_debt');
  if (!L.length && c.t > D.until && !D.more) {
    D.more = 1;
    D.until = c.t + DEBT_DAYS * DAY;
    feel_add2(c, D.to, 'you', 'debt', 'You still owe him a place', -10);
    c.tell(
      'exile',
      `${c.who(D.to)} waits for his place. You have none to give, so he waits ${DEBT_DAYS} more days, and no longer.`,
      null,
      'warn',
      2,
    );
  } else if (L.length && !asked) {
    const opt = (q) => ({
        id: q.id,
        text: `Give ${q.name}`,
        help: q.kind === 'castle' ? 'He is content.' : 'A village. He had hoped for more.',
        cmd: { do: 'exile', way: 'pay', place: q.id },
      }),
      options = [
        { id: 'break', text: 'Break your word', help: 'It means war, and every king hears of it.', cmd: { do: 'exile', way: 'break' } },
        opt(L[0]),
      ];
    if (L.length > 1) options.push(opt(L.at(-1)));
    asked = !!ask_player(c, {
      kind: 'exile_debt',
      size: 3,
      lord: D.to,
      options,
      text: `${c.who(D.to)} gave you men when you had nothing. Now he asks for the place you promised.`,
    });
    if (!asked) {
      // no letter has room: nobody breaks a word he was not asked about
      D.until = Math.max(D.until, c.t - DAY);
      if (!D.said) c.tell('exile', `${c.who(D.to)} wants the place you promised. The letter comes as soon as you have answered others.`, null, 'warn', 2);
      D.said = 1;
    }
  }
  if (c.play.debt && c.t > D.until + 2 * DAY && !asked) broke(c);
}
function broke(c) {
  const to = c.play.debt.to;
  c.play.debt = null;
  power_event(c, { kind: 'deal_broken', by: 'you', to, x: { kind: 'ally' } });
  war_start(c, to, 'you', { key: 'faith_broken' });
}

// ---------------------------------------------------------------- every two seconds
export function exile_step(c, dt = 2) {
  if (c.play?.debt) debt_step(c);
  const x = c.play?.exile;
  if (!x) return;
  const mine = places_of(c, 'you').filter(is_land);
  // a host who is gone or your foe gets nothing more: what you just took is your own then
  const good = !x.host || (!!king(c, x.host)?.alive && here(c, x).owner === x.host && !at_war(c, 'you', x.host));
  let own = mine.find((q) => q.id !== x.job?.place) || (good ? null : mine[0]) || null;
  if (!own && mine.length) {
    job_done(c, x, mine[0]);
    own = places_of(c, 'you').find(is_land) || null;
  }
  if (own) return came_back(c, x, own);
  const at = here(c, x),
    d = dt / DAY;
  // a host who fell, turned on you or has had enough of you
  if (x.host ? !king(c, x.host)?.alive || at.owner !== x.host || at_war(c, 'you', x.host) || rel(c, x.host, 'you').feel < -40 : at.owner && !x.wild) {
    const old = x.host;
    settle(c, x, find_host(c, x.by, at.p, old || at.id));
    x.wild = !x.host && here(c, x).owner ? 1 : 0;
    x.job = null;
    x.stage = 'choose';
    x.ask = 0;
    c.tell('exile', `You had to move on. You live ${lives(c, x)} now.`, here(c, x).p, 'warn', 2);
    return;
  }
  // bread for so many; more than that go hungry like any army without a land. Friends send a little gold
  let fed = FED;
  const L = bands(c).sort((a, b) => a.id - b.id);
  for (const a of L) if ((fed -= count(a.units)) >= 0) a.food = Math.max(a.food, 2);
  c.vault.store.gold += coin(c, 10) * d;
  if (x.host && c.t - x.came > 10 * DAY) feel_add2(c, x.host, 'you', 'guest', 'A guest who stays too long', -2 * d, 60);
  if (!L.length) {
    if (!x.gone) {
      x.gone = c.t;
      x.bands++;
      x.job = null;
      x.stage = 'choose';
      c.tell(
        'exile',
        `Your band is no more. ${x.bands > 1 ? 'Fewer come each time.' : 'Some who love you will find you, but fewer than before.'}`,
        at.p,
        'bad',
        2,
      );
    } else if (c.t - x.gone > DAY / 2 && !(x.end > 1)) {
      if (x.end) x.end = 2; // the last who come, ship.js
      new_band(c, x);
      c.tell('exile', `${MEN[Math.min(x.bands, MEN.length - 1)]} men have found their way to you.`, at.p, 'good', 1);
    }
    return;
  }
  if (x.job && c.t > x.job.until) {
    feel_add2(c, x.host, 'you', 'late', 'You did not do what you promised', -8);
    c.tell('exile', `${c.who(x.host)} has waited long enough for ${c.places.get(x.job.place).name}. The job is off.`, at.p, 'warn', 1);
    x.job = null;
    x.stage = 'choose';
  }
  if (x.job && c.places.get(x.job.place).owner === x.host) x.job = null; // he has it already
  if (x.rise && c.t > x.rise.until) x.rise = null;
  if (!x.job && !x.rise && !x.pact) x.stage = 'choose';
  try_rise(c, x);
  if (x.stage === 'choose' && c.play.exile) ask_way(c, x);
}
on_slot('exile_step', exile_step);

// ---------------------------------------------------------------- the order
export const FATE_ops = {
  weight: { exile: 3 },
  exile(c, cmd, by) {
    if (!c.full || by !== 'you' || !c.play) return no('Only you can do that.');
    const D = c.play.debt;
    if (cmd.way === 'pay' || cmd.way === 'break') {
      if (!D) return no('You owe nobody a place.');
      if (cmd.way === 'break')
        return { ok: true, why: `${c.who(D.to)} will come for it with an army, and nobody trusts your word anymore.`, act: () => broke(c) };
      const pl = payable(c).find((q) => q.id === cmd.place);
      if (!pl) return no('Choose a place of yours that is not your capital.');
      return {
        ok: true,
        why: `${pl.name} goes to ${c.who(D.to)}.`,
        act() {
          c.play.debt = null;
          hand_over(c, pl.id, D.to);
          feel_add2(c, D.to, 'you', 'debt', 'You kept your word', pl.kind === 'castle' ? 15 : 5);
        },
      };
    }
    const x = c.play.exile;
    if (!x) return no('You have land of your own.');
    if (!Object.hasOwn(WAYS, cmd.way || '')) return no('Choose a way back.');
    if (cmd.place !== undefined && !c.places.has(cmd.place)) return no('No such place.');
    const r = row(c, x, cmd.way, cmd.place);
    if (!r.ok) return no(r.why);
    return {
      ok: true,
      why: `${r.gain}. The price: ${r.price}.`,
      cost: cmd.way === 'rise' ? { gold: coin(c, STIR) } : {},
      act() {
        x.stage = 'busy';
        WAYS[cmd.way].go(c, x, target(c, x, cmd.way, cmd.place));
      },
    };
  },
};

// ---------------------------------------------------------------- what a sensible player does
export function bot_fate(c, style = 'steady') {
  const x = c.play?.exile;
  if (!x) {
    const D = c.play?.debt,
      q = D && payable(c).at(-1);
    return q && style !== 'gambler' ? c.do({ do: 'exile', way: 'pay', place: q.id }) : null;
  }
  const a = strongest(c);
  if (!a) return null;
  if (!x.job && !x.pact && !x.rise) {
    const L = exile_view(c).ways.filter((w) => w.ok),
      want = c.t - x.t > 5 * DAY || x.bands > 1 ? ['join', 'oath'] : style === 'diplomat' ? ['serve', 'pact', 'rise'] : ['pact', 'rise', 'serve'],
      w = want.map((k) => L.find((r) => r.way === k)).find(Boolean) || L[0];
    if (w) return c.do(w.cmd);
  }
  const to = x.job ? c.places.get(x.job.place) : x.rise ? c.places.get(x.rise.place) : x.pact ? aim_at(c, x) : null;
  if (!to) return null;
  if (!x.job && x.rise) {
    if (dist(a.p, to.p) < NEAR - 15 || a.path.length) return null;
    const d = dist(a.p, to.p),
      k = (NEAR - 20) / d;
    return c.do({ do: 'march', army: a.id, p: V(to.p.x + (a.p.x - to.p.x) * k, to.p.y + (a.p.y - to.p.y) * k) });
  }
  if (a.path.length || a.order?.do === 'storm') return null;
  if (power(a.units) > need(to) * 0.8 || x.job) return c.do({ do: 'storm', army: a.id, place: to.id });
  const r = row(c, x, 'rise');
  return r.ok ? c.do(r.cmd) : null;
}
