// The moments for which the clock stops by itself, and the card that stands there then. docs/full/play.md 6.4, docs/FULL.md 8.4.
//   stop_after(c, m, o) -> stop | null     asked after every step; m = how much news there was before it. o: { how: 'big' | 'attacks' | 'never', looking: you look at a fight }
//       It only looks: the rules never know that the clock stood. What was held back becomes a line of the feed (feed.js), what a card says is never a line too (is_told).
//       hands: a tool, an aim or a drawer is in use. While that is so, while a card is read, in a fight and QUIET seconds after its report nothing opens but the end and the great bomb;
//       MOST cards in an hour of your time, all others are lines. dropped(c) = what waited and found no room: lines as well
//   add_stop(id, (c, s) => ({ title, text, face, pic, facts, acts }))     other packages say what their stop looks like; what is left out stays as it was
//   stop = { id, title, text, p, place, lord, ask, slow, also: [text], acts: [{ n, t, s, cmd, go, gold, ask, off }] }
//   A letter that must be answered at once carries q.stop = one of the ids below; meeting a king is one by itself.
import { n_many } from '../../sim/leaf.js';
import { h, btn, ic, fill } from '../dom.js';
import { pc } from '../../sim/slots.js';
import { NEWS, weight_of } from '../../sim/news.js';
import { count } from '../../sim/city.js';
import { Defs } from '../../sim/defs.js';
import { rel } from '../../sim/power/relations.js';
import { save_key } from '../../sim/save.js';
import { FIRST } from '../../sim/scenes.js';
import { speaker } from '../../audio/hear.js';
import { art } from '../research_art.js';
import { woodcut } from './woodcut.js';
import { nemesis_card } from '../../sim/power/nemesis.js';
import { KINGDOMS } from '../../sim/power/kingdoms.js';
import { CALM as LAND } from '../../sim/power/realms.js';
import { crowns } from '../../sim/power/turn.js';
import { prize } from '../../sim/power/great.js';
import { days_to_calm } from '../../sim/hold.js';
import { great_fight, leads_other } from '../../sim/far.js';
import { comers } from '../../sim/next.js';
import { hold_odds, holders, fight_odds } from '../../sim/hold_odds.js';
import { OPKINDS, WAYS } from '../../sim/power/ops.js';
import { on_stop, page_of } from './pages.js';
import { portrait, option, dress_feed, more_answers } from './letter.js';

const ALWAYS = new Set(['eighth', 'seat', 'captive', 'castle', 'won', 'lostwar', 'war', 'great', 'league', 'attack', 'fight', 'age', 'yield', 'nemesis', 'dead', 'end', 'throne', 'mourn', 'back', 'avenged', 'betray', 'first', 'fell', 'cause']), // the others share one stop in GAP seconds of your time
  CALM = new Set(['meet', 'fell', 'castle', 'big', 'crisis', 'first', 'avenged']), // these leave room for the others in the hour
  SCENE = new Set(['eighth', 'captive', 'mourn', 'betray', 'throne', 'back', 'avenged', 'first', 'fell']), // great moments: a drawing over the card, and never two on one card
  KEEP = new Set(['seat', 'captive', 'war', 'great', 'league', 'nemesis', 'cause', 'won', 'lostwar', 'first', 'fell']), // why somebody is against you, and a great war won: never lost in an hour full of cards. It waits for room, and as it counts like all cards, a lesser one after it has no room
  FREE = new Set(['end', 'nuke', 'dead', 'seat', 'captive']), // never counted against the hour. The eighth crown too: it waits only for a fight you lead, and nothing stands on its card but itself
  SLOW = new Set(['attack', 'war', 'fight']), // after these the clock goes on at 1x
  BREAKS_IN = new Set(['nuke', 'end']), // these come even while you lead a fight
  NOW = new Set(['attack', 'lost']), // when no card may come a red line at once is worth more than a card too late
  PROUD = new Set(['seat', 'captive']), // the end of the very fight that is over: the quiet after a fight does not hold them back. They waited 20 seconds of a running clock, and a player who reads pages meanwhile never has them
  QUIET = 20, // seconds after a fight and its report
  LOOK = 4, // the thing itself is seen before a card speaks of it
  MOST = 6, // cards in an hour
  MOST_CALM = 4, // so many of the calm ones, and of ordinary fights and reports: small things leave room for the great ones
  NEXT = 45, // seconds between two scenes
  RANK = ['end', 'nuke', 'dead', 'seat', 'captive', 'lost', 'fight', 'attack', 'mourn', 'betray', 'war', 'great', 'league', 'throne', 'back', 'nemesis', 'cause', 'won', 'lostwar', 'yield', 'crisis', 'age', 'avenged', 'first', 'meet', 'fell', 'castle', 'big'],
  GAP = 300,
  HOUR = 3600,
  FIGHTS = 4, // fight stops in an hour; after that only sieges and capitals
  OFFER = 3, // after so many the card offers to stop for fewer
  SMALL = 25, // men on both sides together
  SURE = 0.9;
const CUT = { lostwar: 'mourn', seat: 'eighth', captive: 'yield', castle: 'taken', won: 'eighth', great: 'war', league: 'war', war: 'war' }; // card -> a drawing woodcut.js knows
const LETTER = {}; // a letter by itself: { kind: id }. Kings you meet stand in the strip like all others

// what the page remembers of a campaign. In the save are only the cards that wait and when the last ones came (save_key below): after a load the worst is one stop too many
const MEM = new WeakMap(),
  TOLD = new WeakSet();
const mem = (c) => {
  let M = MEM.get(c);
  if (!M) MEM.set(c, (M = { last: -1e9, armies: new Map(), asks: new Set(), places: new Map(), seen: new Set(), called: new Set(), words: new Set(), fights: [], wait: [], cards: [], back: [], quiet: -1e9 }));
  return M;
};
export const is_told = (n) => TOLD.has(n);
// Letters are left out: they are in the save themselves and ask for their card again. What waits is a page's matter, the rules never read it.
save_key('stops', {
  pack: (v, c) => {
    const M = MEM.get(c),
      wait = (M?.wait || []).filter((s) => !s.ask).slice(-MOST);
    // the quiet after a fight too: it says when a waiting fight is handed on (an order), and that must be the same after a load
    return wait.length || M?.cards.length || M?.quiet > pc(c) ? { wait, cards: M.cards, ...(M.quiet > pc(c) && { quiet: M.quiet }), ...(M.morning > pc(c) && { morning: M.morning }) } : undefined;
  },
  unpack: (p, c) => {
    const M = mem(c);
    M.wait = [...(p?.wait || [])];
    M.cards = [...(p?.cards || [])];
    if (p?.quiet > 0) M.quiet = p.quiet;
    if (p?.morning > 0) M.morning = p.morning;
    for (const s of M.wait) if (s.n) TOLD.add(s.n);
  },
});
// ----- quiet, and how many -----
export const is_quiet = (c) => pc(c) < mem(c).quiet;
export const hush = (c, s = QUIET) => void (mem(c).quiet = Math.max(mem(c).quiet, pc(c) + s));
// The first seconds of a new age belong to the land: no card, no fight that asks, no report. What waits comes after it, a fight goes on under the general (jump.js)
export const morning = (c) => pc(c) < (mem(c).morning || 0);
export function morning_begins(c, s = 30) {
  mem(c).morning = pc(c) + s;
  hush(c, s);
}
export function count_card(c) {
  const L = mem(c).cards;
  L.push(pc(c));
  while (L.length && pc(c) - L[0] >= HOUR) L.shift();
}
export const cards_in_hour = (c) => mem(c).cards.filter((t) => pc(c) - t < HOUR).length;
export const has_room = (c, most = MOST) => cards_in_hour(c) < most;
export const dropped = (c) => mem(c).back.splice(0);
export const lost_lately = (c, place) => c.t - (mem(c).places.get(place) ?? -1e9) < 60;
export const fight_stops = (c) => mem(c).fights.filter((t) => pc(c) - t < HOUR).length;

// ---------------------------------------------------------------- what happened
const near = (a, b, r) => !!a && !!b && Math.hypot(a.x - b.x, a.y - b.y) < r;
const place_at = (c, p) => (p ? [...c.places.values()].find((q) => near(q.p, p, 1.5)) : null);
const lord_in = (c, text) => [...c.lords.values()].find((l) => l.name && text.includes(l.name))?.id || '';
const TITLE = {
  war: 'War',
  lost: 'You have lost a place',
  betray: 'Betrayed',
  fell: 'A kingdom is gone',
  age: 'A new age',
  yield: 'A king gives up',
  won: 'The great war is won',
  great: 'The great war of this age',
  lostwar: 'The great war is lost',
  seat: 'A capital is yours',
  captive: 'A king is your prisoner',
  castle: 'A castle is yours',
  league: 'A league against you',
  nemesis: 'A sworn enemy',
  cause: 'A broken oath',
  throne: 'A new ruler',
  mourn: 'One of yours is dead',
  back: 'Your sworn enemy is back',
  avenged: 'Avenged',
  first: 'A new invention',
  dead: 'Your ruler is dead',
  nuke: 'The great bomb',
  crisis: 'Hard times',
  end: 'Everything has changed',
  eighth: 'The whole land is yours',
  big: 'News',
};
// a line with weight 3 -> stop, or null when it is not worth one (then it is a line)
function moment(c, M, n) {
  const id = n.stop || NEWS[n.e]?.stop || 'big', // n.stop: a line that names its own card (great.js)
    pl = place_at(c, n.p);
  if (id === 'eighth') return 'told'; // stop_after has it already
  if (id === 'meet') {
    // the letter that comes with it says it all, now or as soon as there is room for it
    if ([...c.asks, ...(c.play?.wait || [])].some((q) => q.kind === 'meet' && q.text.startsWith(n.text))) return 'told';
    return null;
  }
  if (id === 'attack') {
    const a = [...c.armies.values()].find((a) => a.owner !== 'you' && near(a.p, n.p, 0.5) && c.places.get(a.order?.place)?.owner === 'you');
    if (!a) return { id, title: 'They are coming', text: n.text, p: n.p, place: '' };
    if (M.armies.get(a.id) === a.order.place) return 'told'; // the card has said it; that they stand there now is told by the fight
    const to = c.places.get(a.order.place),
      men = comers(c, a).reduce((m, b) => m + count(b.units), 0); // all who come together: the first of three armies is not the storm
    if (men <= 100 && !['home', 'castle'].includes(to.kind) && to.id !== c.play?.seat) return null;
    M.armies.set(a.id, to.id);
    if (men <= 100 && men * 3 <= count(to.garrison)) return null; // a handful before a full wall
    return {
      id,
      army: a.id,
      place: to.id,
      lord: c.lords.has(a.owner) ? a.owner : '',
      p: a.p,
      title: `${to.name} will be attacked`,
      text: coming(c, a, men),
    };
  }
  if (id === 'lost') {
    const k = pl?.id || n.text;
    if (c.t - (M.places.get(k) ?? -1e9) < 240) return 'told';
    M.places.set(k, c.t);
    return { id, place: pl?.id || '', p: n.p, title: pl ? `${pl.name} is lost` : TITLE.lost, text: n.text, lord: lord_in(c, n.text) };
  }
  // a seat or a castle has fallen to you (realms.js realm_taken). How it fell was said in the same second by whoever took it: those words go on the card, and are no line beside it
  if (id === 'seat' || id === 'castle') {
    const q = c.places.get(n.place),
      how = c.news.filter((x) => x !== n && x.t === n.t && ['taken', 'hold', 'siege'].includes(x.e) && near(x.p, n.p, 20));
    if (q?.owner !== 'you') return null;
    for (const x of how) TOLD.add(x);
    return { id, title: id === 'seat' ? `The capital ${q.name} is yours` : `${q.name} is yours`, seat: n.seat ? 1 : 0, text: [...how.map((x) => x.text).filter((t) => t !== `${q.name} is yours!`), was_theirs(q.name, n.text)].join(' '), p: n.p, place: q.id, lord: n.lord || '' };
  }
  // kings swear together against you: its own card. As 'war' it named one of them, who is no enemy yet, and so a card that had to wait was dropped (holds)
  if (id === 'war' && n.e === 'league' && c.league?.against === 'you' && c.league.members)
    return { id: 'league', title: TITLE.league, text: n.text, p: null, place: '', lord: c.league.lead };
  if (id === 'war') {
    const L = [...c.lords.values()].filter((l) => l.alive && c.hostile('you', l.id)),
      lord = lord_in(c, n.text);
    return { id, title: L.length > 1 && L.some((l) => l.id === lord) ? 'Another king against you' : TITLE.war, text: n.text, p: n.p, place: '', lord };
  }
  const who = n.who && ((c.folk?.get(n.who) || c.heroes?.get(n.who))?.name || '');
  return {
    ...{ id, title: (n.tech && FIRST[n.tech]) || (who && `${who} is dead`) || TITLE[id] || TITLE.big, text: n.text, p: n.p, place: pl?.id || '' },
    ...{ lord: n.lord || (n.tech || n.who ? '' : lord_in(c, n.text)), ...(n.who && { face: n.who }), ...(n.tech && { tech: n.tech }), ...(n.heir && { heir: 1 }), ...(n.score && { score: n.score, gold: n.gold }) },
  };
}
function coming(c, a, men) {
  const s = c.eta(a) + Math.max(0, (a.hold || 0) - c.t),
    m = Math.round(s / 60),
    about = men < 20 ? men : `about ${Math.round(men / 5) * 5}`;
  return `${c.who(a.owner)}: ${n_many(about, 'man', 'men')}${s < 30 ? ', already close' : m < 2 ? ', a minute away' : `, ${n_many(m, 'minute')} away`}.`;
}

// ---------------------------------------------------------------- fights: 'Stop me for' in the Army drawer
const men_of = (c, f) => count(c._units(f, 0)) + count(c._units(f, 1));
const loved = (c, f) =>
  f.a.flat().some((id) => {
    const a = c.armies.get(id);
    return a?.owner === 'you' && (Object.keys(a.fame || {}).length > 0 || c.house?.lead?.army === id);
  });
const siege_of = (f) => f.kind === 'storm' && f.owner[0] === 'you';
export function fight_counts(c, f, had = 0) {
  if (f.show || great_fight(c, f)) return true;
  if (men_of(c, f) < SMALL) return false;
  const g = f.wait?.odds?.mid ?? f.wait?.plan?.odds?.mid,
    odds = g ?? (f.guess ? (f.owner[1] === 'you' ? f.guess.win : 1 - f.guess.win) : undefined),
    pl = c.places.get(f.place),
    siege = f.kind === 'storm' && (pl?.kind === 'castle' || pl?.kind === 'home' || pl?.id === c.play?.seat),
    S = c.play?.stop_for || {};
  if (S.every && siege_of(f) && had < 2) return true; // your own place, and not one after the other: you want to see it, also when it is as good as won
  if (odds > SURE) return false;
  if (S.siege && siege) return true;
  if (had >= FIGHTS) return false;
  return !!((S.risky && odds < 0.5) || (S.loved && loved(c, f)) || S.every);
}
// " near Noonspire": a fight in the open has a name on the map too
function close_to(c, p) {
  const q = c._list().filter((q) => q.kind !== 'site').sort((a, b) => Math.hypot(a.p.x - p.x, a.p.y - p.y) - Math.hypot(b.p.x - p.x, b.p.y - p.y))[0];
  return q ? ` near ${q.name}` : '';
}
const looks = (c, s) => {
  const O = fight_odds(c, c.fights.find((f) => f.id === s.fight));
  return O ? [{ t: `Your chance: ${O.say}`, bad: O.win < 0.5 }] : [];
};
// The fight you said you would lead (or watch) begins: the clock stops, whatever is open, and the card takes you there. Never is it only a line.
function your_fight(c, M, eye) {
  for (const f of c.fights) {
    if (!f.call || f.wait || !f.owner.includes('you') || M.called.has(f.id)) continue;
    M.called.add(f.id);
    if (!['lead', 'watch'].includes(f.how) || near(f.p, eye, 26)) continue; // you gave it away, or you are there already
    const s = f.owner.indexOf('you'),
      pl = c.places.get(f.place);
    return {
      id: 'lead',
      fight: f.id,
      p: f.p,
      place: f.place,
      lord: c.lords.has(f.owner[1 - s]) ? f.owner[1 - s] : '',
      slow: 1,
      how: f.how,
      title: pl ? `The fight for ${pl.name} begins` : `Your fight${close_to(c, f.p)} begins`,
      text: `${count(c._units(f, s))} of your men against ${count(c._units(f, 1 - s))}. ${f.how === 'lead' ? 'They wait for you.' : 'You wanted to watch.'}`,
    };
  }
  return null;
}
// An attack of yours stands before the place and asks what now: the clock waits while the card is open, and the card says where. Hands that are full keep it back until 15 s before the end.
function your_word(c, M, how, hold) {
  if (how === 'never') return null;
  for (const o of c.ops?.values?.() || []) {
    // on the way they hear that far more stand there: the clock waits only when the chance has fallen under one half
    const T = (o.by || 'you') === 'you' && !o.result && o.trouble,
      say = T && T.key === 'changed' && !T.easy && T.pick === undefined && `${o.id}:${T.pc}`;
    if (say && !M.words.has(say) && !(hold && T.pc + 60 - pc(c) > 15)) {
      M.words.add(say);
      if (!has_room(c, MOST_CALM)) continue; // in an hour full of cards it is only a question beside the clock, like the one below
      count_card(c);
      const pl = c.places.get(o.to),
        a = c.armies.get(o.armies[0]);
      return { id: 'word', op: o.id, on: 1, p: a?.p || pl.p, place: pl.id, lord: c.lords.has(pl.owner) ? pl.owner : '', title: `${pl.name}: more men than you knew`, text: T.text };
    }
    if ((o.by || 'you') !== 'you' || o.result || o.stage !== 'choose' || !o.till_pc || M.words.has(o.id) || (hold && o.till_pc - pc(c) > 15)) continue;
    M.words.add(o.id);
    if (!has_room(c)) continue; // the hour is full: the line about it stands in the feed, and without a word the captain decides
    count_card(c);
    const pl = c.places.get(o.to);
    return {
      id: 'word',
      op: o.id,
      p: pl.p,
      place: pl.id,
      lord: c.lords.has(pl.owner) ? pl.owner : '',
      title: `${pl.name}: your men wait for your word`,
      text: `${o.men || 0} of your men stand before it. ${o.stages.find((q) => q.id === 'choose')?.text || 'What now?'}`,
    };
  }
  return null;
}
function other_fight(c, M, f) {
  if (M.told_f?.has(f.id)) return;
  (M.told_f ||= new Set()).add(f.id);
  const s = f.owner.indexOf('you'),
    pl = c.places.get(f.place),
    mine = pl?.owner === 'you',
    O = fight_odds(c, f),
    n = (i) => count(c._units(f, i));
  M.back.push({
    ...{ e: 'attack', kind: 'bad', w: 3, p: f.p, go: '', t: c.t },
    text: `${pl ? (mine ? `${pl.name} is attacked` : `Your men stand before ${pl.name}`) : `Another fight${close_to(c, f.p)}`}: ${n(s)} of your men against ${n(1 - s)}${O ? `, ${O.say} to ${mine ? 'hold' : 'win'}` : ''}. It waits until you are done here.`,
  });
}
// great_fight: your capital, a castle, more than 100 men. It always asks and is not counted. While you lead another one (busy) nothing opens: it waits (far.js wait_step), a line says so with the chance, and it asks when you are done
function waiting_fight(c, M, how, m, later, busy = false) {
  for (const f of c.fights) {
    if (!f.wait || !f.owner.includes('you') || M.seen.has(f.id)) continue;
    const great = great_fight(c, f);
    if (busy && leads_other(c, f)) {
      if (great && how !== 'never') other_fight(c, M, f);
      continue;
    }
    if (busy && !(great && f.owner[0] === 'you')) continue; // you only look on at a fight of your general
    if (later && f.wait.until - c.t > 6) continue; // your hands are full: they line up a little longer
    M.seen.add(f.id);
    const had = fight_stops(c),
      pl = c.places.get(f.place);
    // in an hour full of cards the general leads; the last card is kept for your own walls
    if (how === 'never' || !fight_counts(c, f, had) || !(f.show || great || has_room(c, siege_of(f) ? MOST : MOST_CALM)))
      return { id: 'leave', cmd: { do: 'fight', id: f.id, how: 'leave' }, slow: great ? 1 : 0 };
    if (!great) {
      M.fights.push(pc(c));
      count_card(c);
    }
    if (M.fights.length > 20) M.fights.shift();
    for (const n of c.news.slice(m)) if (n.e === 'fight' && near(n.p, f.p, 2)) TOLD.add(n);
    const foe = f.owner[0] === 'you' ? 1 : 0,
      n = (s) => count(c._units(f, s));
    return {
      id: 'fight',
      fight: f.id,
      p: f.p,
      place: f.place,
      lord: c.lords.has(f.owner[foe]) ? f.owner[foe] : '',
      slow: 1,
      title: pl ? `The fight for ${pl.name}` : `A fight in the open${close_to(c, f.p)}`,
      text: `${n(1 - foe)} of your men against ${n(foe)}. How will you fight?`,
      offer: !great && had + 1 >= OFFER && !!c.play?.stop_for?.every,
    };
  }
  return null;
}

// ---------------------------------------------------------------- after every step
// is a card that waited still true? What is over is thrown away
function holds(c, s) {
  if (s.ask) return c.asks.some((q) => q.id === s.ask);
  if (s.army) return c.armies.get(s.army)?.order?.place === s.place && c.places.get(s.place)?.owner === 'you';
  const l = s.lord && c.lords.get(s.lord);
  if (s.id === 'cause') return c.places.get(s.place)?.owner === '';
  if (s.id === 'seat' || s.id === 'castle') return c.places.get(s.place)?.owner === 'you';
  if (s.id === 'league') return c.league?.against === 'you' && !c.league.over;
  if (s.id === 'great') return ['word', 'on'].includes(c.brain?.great?.stage);
  if (s.id === 'yield' || s.id === 'betray') return !s.lord || !!l?.alive; // in exile nobody asks for terms
  if (s.id === 'attack') return !s.place || c.places.get(s.place)?.owner === 'you';
  if (s.id === 'lost') return !s.place || c.places.get(s.place)?.owner !== 'you'; // you have it back
  if (s.id === 'nemesis' && s.n?.kind === 'bad') return !s.lord || (c.nemesis?.who === s.lord && c.nemesis.stage === 'sworn');
  return s.id !== 'war' || !s.lord || c.hostile('you', s.lord);
}
// A capital that fell by an order of yours (given at the peace table, handed over in a letter) is told between two steps, where stop_after never looks: it waits for its card like the others.
export function catch_seat(c, L, how = 'big') {
  if (!c.full || (how || 'big') !== 'big') return;
  const M = mem(c);
  for (const n of L) {
    if (n.stop !== 'seat' || TOLD.has(n)) continue;
    const s = moment(c, M, n);
    if (!s || s === 'told') continue;
    TOLD.add(n);
    M.wait.push({ ...s, n, held: 1, from: pc(c) + 1 });
  }
}
// a fight you lead or watch. (c.busy_fight is also true while one waits for this very stop.)
const leads = (c) => leads_other(c);
export function stop_after(c, m, { how = 'big', looking = false, reading = false, hands = false, eye = null, report = false } = {}) {
  if (c.over && !c.play_on) return null; // the last page says it
  const M = mem(c),
    busy = looking || leads(c),
    now = pc(c),
    out = [];
  for (const n of c.news.slice(m))
    if (n.e === 'eighth') {
      TOLD.add(n);
      M.wait.unshift({ id: 'eighth', held: 1, title: TITLE.eighth, text: n.text, p: n.p, place: '' });
    }
  const early = morning(c),
    first = early ? null : your_fight(c, M, eye);
  if (first) return first; // the news of this step are read in the feed
  const eighth = !busy && M.wait.some((s) => s.id === 'eighth'),
    word = busy || eighth || early ? null : your_word(c, M, how, reading || hands);
  if (word) return word;
  if (busy) hush(c);
  const full = reading || hands,
    hold = full || now < M.quiet;
  for (let i = m; i < c.news.length; i++) {
    const n = c.news[i];
    if ((n.w ?? weight_of(n.e, n.kind)) < 3) continue;
    const s = moment(c, M, n);
    if (s === 'told') TOLD.add(n);
    else if (s) out.push({ ...s, n });
  }
  for (const q of c.asks) {
    const id = q.stop || LETTER[q.kind];
    if (!id || M.asks.has(q.id)) continue;
    M.asks.add(q.id);
    if (how === 'big') out.push({ id, ask: q.id, lord: q.lord, ...(q.who && !q.lord && { face: q.who }), title: id === 'captive' ? `${c.who(q.lord)} is your prisoner` : q.lord ? c.who(q.lord) : q.x?.name && id === 'mourn' ? `${q.x.name} is dead` : TITLE[id], text: q.text, p: q.p || null });
  }
  if (eighth) {
    const s = M.wait.find((x) => x.id === 'eighth');
    M.wait = M.wait.filter((x) => x !== s);
    // before the space age the choice that comes with it stands on the same card: the end, or on to the stars
    const q = how === 'big' && c.asks.find((q) => q.kind === 'stars');
    if (q) (M.asks.add(q.id), (s.ask = q.id), (s.also = ['What do you do with a whole world?']));
    for (const x of out) if (how === 'big' && !NOW.has(x.id)) (x.n && TOLD.add(x.n), M.wait.push({ ...x, held: 1, from: now + LOOK }));
    M.last = now;
    return s;
  }
  const go = [];
  for (const s of out) {
    if (how === 'never' && s.id !== 'end') continue;
    if (how === 'attacks' && !['attack', 'end'].includes(s.id)) continue;
    if (PROUD.has(s.id) && hold && !busy) {
      if (s.n) TOLD.add(s.n);
      M.wait.push({ ...s, held: 1, from: now + LOOK }); // first you see your flag go up
      continue;
    }
    if (hold && !BREAKS_IN.has(s.id)) {
      if (NOW.has(s.id)) continue;
      if (s.n) TOLD.add(s.n);
      M.wait.push({ ...s, held: 1, ...(PROUD.has(s.id) && { from: now + LOOK }) });
      continue;
    }
    if (s.id === 'lost') {
      if (s.n) TOLD.add(s.n);
      M.wait.push({ ...s, held: 1, from: now + LOOK }); // first you see it fall
      continue;
    }
    go.push(s);
  }
  const later_ = hold && !full && !busy ? M.wait.filter((s) => !PROUD.has(s.id)) : [];
  if ((!hold || (!full && !busy)) && M.wait.length) {
    M.wait = M.wait.filter((s) => !later_.includes(s));
    const still = M.wait.splice(0).filter((s) => {
      if (holds(c, s)) return true;
      if (s.n && !s.ask) (TOLD.delete(s.n), M.back.push(s.n)); // over before it could be shown: a line
      return false;
    });
    // the page of the victory comes first, then what you won by it (report: war_report.js has one that waits)
    const soon = (s) => s.from > now || (report && PROUD.has(s.id));
    go.push(...still.filter((s) => !soon(s)));
    M.wait.push(...still.filter(soon), ...later_);
  }
  go.sort((a, b) => RANK.indexOf(a.id) - RANK.indexOf(b.id));
  const L = go.filter((s) => {
    if (FREE.has(s.id)) return true;
    if (KEEP.has(s.id)) {
      if (has_room(c, MOST)) return true;
      if (s.n) TOLD.add(s.n);
      M.wait.push({ ...s, held: 1 });
      return false;
    }
    const gap = !ALWAYS.has(s.id) && !s.held;
    if (!has_room(c, CALM.has(s.id) ? MOST_CALM : MOST) || (gap && now - M.last < GAP)) {
      // a line. One that has waited was kept from the feed until now; a letter stands in the strip anyway
      if (s.held && s.n) {
        TOLD.delete(s.n);
        M.back.push(s.n);
      }
      return false;
    }
    return true;
  });
  const s = L[0];
  if (!s && early) return null;
  if (!s) return waiting_fight(c, M, how, m, hold || report || M.wait.some((x) => PROUD.has(x.id)), busy); // the banner, the report and the card of what you won come before the next fight
  count_card(c);
  M.last = now;
  // two at once: one card. A second letter waits in the strip like any other
  const more = L.slice(1),
    later = more.filter((x) => SCENE.has(x.id) || (x.id === 'war' && s.id !== 'war' && !(x.lord && x.lord === s.lord)));
  for (const x of later) M.wait.push({ ...x, held: 1, from: now + NEXT });
  s.also = more
    .filter((x) => !x.ask && !later.includes(x))
    .map((x) => x.text);
  for (const x of L) if (x.n) TOLD.add(x.n);
  delete s.n;
  if (SLOW.has(s.id)) s.slow = 1;
  return s;
}

// ---------------------------------------------------------------- what can be done
const STOPS = {};
export function add_stop(id, make) {
  if (STOPS[id]) throw new Error(`add_stop: ${id} is there already`);
  STOPS[id] = make;
}
// the army that can be there first
export function helper(c, pl) {
  let best = null;
  for (const a of c.armies.values()) {
    if (a.owner !== 'you' || a.fight || a.sea || near(a.p, pl.p, 14)) continue;
    const s = (Math.hypot(a.p.x - pl.p.x, a.p.y - pl.p.y) * 1.3) / Math.max(0.3, a.speed || 1.7);
    if (!best || s < best.s) best = { a, s };
  }
  return best;
}
const him = (c, id) => (c.lords.get(id)?.leader?.sex === 'f' ? 'her' : 'him');
const rel_truce = (c, id) => rel(c, 'you', id)?.truce || 0;
const mins = (s) => (s < 50 ? 'less than a minute' : s < 100 ? 'about a minute' : `about ${Math.round(s / 60)} minutes`);
const GO_ON = { n: 'go-on', t: 'Go on' };
const fly = (p) => `fly:${Math.round(p.x)},${Math.round(p.y)}`;
export const FILM = { make: null, book: null }; // ending.js brings the map that grows, and the book
// The title says that it is yours, so the words begin with what it was (the line in the feed has no title and keeps its own words)
function was_theirs(name, text) {
  const head = `${name}, `,
    end = text.indexOf(', is yours.');
  if (!text.startsWith(head) || end < 0) return text;
  const what = text.slice(head.length, end),
    king = what.startsWith('the seat of ') ? what.slice(12) : '',
    rest = text.slice(end + 11).trim();
  return king && rest.startsWith(king + ' ') ? `It was ${what}, who ${rest.slice(king.length + 1)}` : `It ${what.startsWith('an old') ? 'is' : 'was'} ${what}. ${rest}`.trim();
}
// what is yours now, and how you will hold it: the answers of the letter of hold.js, here at once
const HOLD = [['buy', 'Win them over with gifts'], ['local', 'Leave it to one of their own'], ['hard', 'Rule hard']]; // prettier-ignore
// a capital: what its crown still needs and how long, and what it means in the great war
function crown_facts(c, q, s) {
  const out = [],
    calm = Math.round(q.calm ?? 100),
    l = c.lords.get(s.lord),
    cap = !!KINGDOMS[q.id],
    d = cap && calm < LAND.safe ? days_to_calm(c, q) : 0,
    G = c.brain?.great;
  if (cap)
    out.push({
      t:
        calm >= LAND.safe
          ? `${crowns(c).have} of ${crowns(c).of} crowns are yours now`
          : `For its crown the city must be calm. ${calm} of ${LAND.safe} now, ${d === Infinity ? 'and as it is they never calm down' : `about ${d < 1.25 ? 'a day' : `${Math.round(d)} days`} as it is`}. Gifts, a feast and guards help`,
    });
  if (G?.who === s.lord && G.capital === q.id && (G.stage === 'on' || G.stage === 'word' || G.how === 'you'))
    out.push({ t: G.how === 'you' ? 'With it the great war is won' : `In the great war it counts as a battle won: ${G.yours + (G.counted ? 0 : 1)} to ${G.his}. Two win the war` });
  else if (l?.alive && c.hostile('you', s.lord)) out.push({ t: `${l.name} fights on. Hold it well: ${him(c, s.lord) === 'her' ? 'she' : 'he'} will want it back` });
  return out;
}
function fallen(c, s) {
  const q = c.places.get(s.place);
  if (!q) return {};
  const ways = q.rule === '' ? HOLD.map(([how, t]) => ({ how, t, r: c.preview({ do: 'rule', place: q.id, how, hand: 'answer' }) })).filter((x) => x.r.ok) : [];
  return {
    facts: [
      { t: `Yours now: ${n_many(Math.floor(q.people || 0), 'person', 'people')}, ${Math.floor(q.store?.gold || 0)} gold, ${n_many(count(q.garrison), 'soldier')} hold it` },
      ...(s.id === 'seat' ? crown_facts(c, q, s) : []),
      ways.length ? { t: 'How will you hold it?' } : null,
    ].filter(Boolean),
    acts: ways.length ? [...ways.map((x, i) => ({ n: 'hold-' + x.how, t: x.t, s: x.r.why || '', cmd: { do: 'rule', place: q.id, how: x.how }, gold: i ? 0 : 1 })), { n: 'see', t: 'Show me', go: 'place:' + q.id }] : [{ n: 'see', t: 'Show me', go: 'place:' + q.id, gold: 1 }, GO_ON],
  };
}
const CARDS = {
  eighth: (c) => ({
    acts: [
      c.age >= 7 ? { n: 'ship', t: 'See the ship', go: 'kingdom:learning' } : null,
      { n: 'book', t: 'Open the book', s: 'How it came to this', book: 1 },
      { ...GO_ON, gold: 1 },
    ],
  }),
  attack(c, s) {
    const pl = c.places.get(s.place);
    if (!pl) return { acts: [{ n: 'see', t: 'Go there', go: s.p && fly(s.p), gold: 1 }, GO_ON] };
    const n = holders(c, pl),
      O = c.armies.has(s.army) && hold_odds(c, pl, c.armies.get(s.army)),
      H = helper(c, pl),
      cmd = H && { do: 'march', army: H.a.id, place: pl.id };
    return {
      facts: [n ? { t: `${n} ${n === 1 ? 'man guards' : 'men guard'} ${pl.name}` } : { t: `Nobody guards ${pl.name}`, bad: 1 }, O ? { t: `Your chance to hold it as things are: ${O.say}`, bad: O.win < 0.5 } : null].filter(Boolean),
      acts: [
        count(pl.garrison) && page_of('plan')
          ? { n: 'see', t: 'How will you hold it?', s: 'Your chance, and who stands where', go: 'plan:' + pl.id, gold: 1 }
          : { n: 'see', t: 'Go there', s: 'Look at it and give orders', go: 'place:' + pl.id, gold: 1 },
        H && c.preview(cmd).ok ? { n: 'help', t: `Send ${H.a.name}`, s: `${n_many(count(H.a.units), 'man', 'men')}, there in ${mins(H.s)}`, cmd } : null,
        { n: 'go-on', t: 'Leave it to the guards', s: 'The clock goes on' },
      ],
    };
  },
  seat: (c, s) => fallen(c, s),
  castle: (c, s) => fallen(c, s),
  captive: (c, s) => ({ ...nemesis_card(c), title: s.title, facts: [{ t: 'Beaten, and taken alive. What becomes of a king is for you to say' }] }),
  league(c) {
    const L = c.league,
      d = L ? Math.ceil((L.start - c.t) / Defs.CITY.day) : 0;
    return {
      facts: L ? [{ t: `${n_many(L.members.length, 'king')} have sworn. ${d > 0 ? `They march in ${n_many(d, 'day')}` : 'They march now'}`, bad: 1 }] : [],
      acts: [{ n: 'kings', t: 'See the kings', s: 'A good offer may win one of them over', go: 'world:kings', gold: 1 }, GO_ON],
    };
  },
  // the great war is lost: what it cost, how long the peace holds, and what is left to do
  lostwar(c, s) {
    const l = c.lords.get(s.lord),
      d = l ? Math.ceil(Math.max(0, (rel_truce(c, s.lord) - c.t) / Defs.CITY.day)) : 0,
      home = c.places.get(c.play?.seat);
    return {
      facts: [
        s.score ? { t: `It stood ${s.score[0]} to ${s.score[1]}`, bad: 1 } : null,
        s.gold ? { t: `It cost you ${s.gold} gold, and your people are sad for it`, bad: 1 } : null,
        d > 0 ? { t: `There is peace with ${l.name} for ${n_many(d, 'day')}. Use them` } : null,
      ].filter(Boolean),
      acts: [
        home ? { n: 'raise', t: 'Raise new men', s: `In ${home.name}, before the peace ends`, go: 'army:raise:' + home.id, gold: 1 } : null,
        l?.alive ? { n: 'see', t: `See ${him(c, s.lord)}`, s: 'What was taken, and how strong now', go: 'world:kings:' + s.lord } : null,
        GO_ON,
      ],
    };
  },
  // the page of the great war: its three fields, the days left, what you can do. The card of the announcement, and from the line on top and the headline at any time (great_stop)
  great(c) {
    const G = c.brain?.great,
      on = G && ['word', 'on'].includes(G.stage),
      d = on && G.stage === 'word' ? Math.max(1, Math.ceil((G.start - c.t) / Defs.CITY.day)) : 0,
      F = on ? G.front.map((id) => c.places.get(id)).filter(Boolean) : [],
      now = on && G.op && c.places.get(G.to), // where the battle that runs now is fought: not always the next name of the list
      X = on && prize(c, G),
      cap = X && c.places.get(X.place),
      next = (now?.owner === 'you' && now) || F.find((q, i) => i >= G.n && q.owner === 'you') || F.find((q) => q.owner === 'you'),
      aim = on && c.places.get(G.aim);
    if (!on) return { acts: [{ ...GO_ON, gold: 1 }] };
    return {
      facts: [
        { t: d ? `It begins in ${n_many(d, 'day')}. Whoever wins two of three battles has won the war` : `It stands ${G.yours} to ${G.his}. Whoever wins two of three battles has won the war`, bad: 1 },
        ...F.map((q, i) => (now && i === G.n ? now : q)).map((q, i) => ({ t: `${['First', 'Second', 'Third'][i]} field: ${q.name}, ${q.owner === 'you' ? `${n_many(count(q.garrison), 'man', 'men')} of yours guard it` : 'not yours any more'}${i < G.n ? ' (fought)' : q === now ? `. ${c.who(G.who)} marches on it now` : ''}`, bad: q.owner !== 'you' || count(q.garrison) < 20 ? 1 : 0 })),
        cap && X.won ? { t: `You took the capital ${cap.name}: it counts as a battle won` } : null,
        aim && aim.owner !== 'you' ? { t: `Take ${aim.name}${cap && !X.won && cap !== aim ? ` or the capital ${cap.name}` : ''} from ${c.who(G.who)} and it counts as a battle won` } : cap && !X.won ? { t: `Take the capital ${cap.name} and it counts as a battle won` } : null,
      ].filter(Boolean),
      acts: [
        next ? { n: 'guard', t: `Guard ${next.name}`, s: 'Send or raise men there', go: 'army:send:' + next.id, gold: 1 } : null,
        aim && aim.owner !== 'you' ? { n: 'plan', t: `Plan an attack on ${aim.name}`, go: 'plan:' + aim.id } : null,
        { n: 'see', t: `See ${him(c, G.who)}`, s: 'How strong, and what peace would cost', go: 'world:kings:' + G.who },
        GO_ON,
      ],
    };
  },
  war(c, s) {
    if (!s.lord) return { acts: [{ ...GO_ON, gold: 1 }] };
    const cmd = { do: 'deal', to: s.lord, kind: 'peace', days: 12 },
      r = c.preview(cmd),
      yes = r.ok && r.yes;
    const L = [...c.lords.values()].filter((l) => l.alive && c.hostile('you', l.id)).map((l) => l.name);
    return {
      facts: L.length > 1 ? [{ t: `Against you now: ${L.slice(0, -1).join(', ')} and ${L.at(-1)}`, bad: 1 }] : [],
      acts: [
        { n: 'see', t: `See ${him(c, s.lord)}`, s: 'The reasons, and what you can do', go: 'world:kings:' + s.lord, gold: 1 },
        yes ? { n: 'peace', t: 'Ask for peace', s: 'The answer would be yes', cmd } : null,
        GO_ON,
      ],
    };
  },
  lost(c, s) {
    const pl = c.places.get(s.place),
      R = pl && [...(c.reports || [])].reverse().find((r) => !r.won && r.where === pl.name && c.t - r.t < 60),
      why = (R?.why || []).filter((r) => r.n < 0).slice(0, 3);
    return {
      facts: why.map((r) => ({ t: r.text, bad: 1 })),
      acts: [
        pl ? { n: 'back', t: 'Take it back', s: 'See what it needs', go: (page_of('plan') ? 'plan:' : 'place:') + pl.id, gold: 1 } : null,
        pl ? GO_ON : { ...GO_ON, gold: 1 },
      ],
    };
  },
  yield: (c, s) => ({ acts: [s.lord ? { n: 'see', t: `Hear ${him(c, s.lord)}`, go: 'world:kings:' + s.lord, gold: 1 } : null, GO_ON] }),
  nemesis: (c, s) => ({
    ...nemesis_card(c),
    acts: [c.nemesis?.who ? { n: 'see', t: `See ${him(c, c.nemesis.who)}`, go: 'world:kings:enemy' } : null, { ...GO_ON, gold: 1 }],
  }),
  cause: (c, s) => ({
    acts: [{ n: 'see', t: 'Plan the attack', s: 'What it needs, and what it costs', go: (page_of('plan') ? 'plan:' : 'place:') + s.place, gold: 1 }, GO_ON],
  }),
  word: (c, s) => {
    const op = [...c.ops.values()].find((o) => o.id === s.op),
      pick = (id) => ({ do: 'op_choice', id: s.op, pick: id });
    if (s.on)
      return {
        acts: [
          { n: 'op-on', t: 'Go on', s: 'They do what was planned', cmd: pick('on') },
          { n: 'op-wait', t: 'Wait here', s: 'Half a day in camp', cmd: pick('wait') },
          { n: 'op-home', t: 'Come home', s: 'Nobody is lost', cmd: pick('home'), gold: 1 },
        ],
      };
    return {
      acts: [
        ...(OPKINDS[op?.kind]?.ways || []).map((w) => ({ n: 'op-' + w, t: WAYS[w], s: w === op.way ? 'That was the plan' : '', cmd: pick(w), gold: w === op.way ? 1 : 0 })),
        { n: 'op-plan', t: 'Change the plan', s: 'Who stands where', go: 'plan:op' + s.op },
        { n: 'op-wait', t: 'Wait', s: 'Half a day in camp', cmd: pick('wait') },
        { n: 'op-home', t: 'Come home', s: 'Nobody is lost', cmd: pick('home') },
      ],
    };
  },
  lead: (c, s) => ({
    facts: looks(c, s),
    acts: [
      { n: 'go', t: s.how === 'lead' ? 'Go and lead them' : 'Go and watch', go: fly(s.p), gold: 1 },
      { n: 'leave', t: 'Let the general lead', s: 'You get his report', cmd: { do: 'fight', id: s.fight, how: 'leave' } },
    ],
  }),
  betray: (c, s) => {
    const r = c.hostile('you', s.lord) ? CARDS.war(c, s) : {};
    return { ...r, acts: r.acts || [s.lord ? { n: 'see', t: `See ${him(c, s.lord)}`, go: 'world:kings:' + s.lord, gold: 1 } : null, GO_ON] };
  },
  back: (c, s) => ({
    acts: [
      { n: 'see', t: `See ${him(c, s.lord)}`, s: 'What the two of you have been through', go: 'world:kings:enemy' },
      s.p ? { n: 'there', t: 'Show me where', go: s.place ? 'place:' + s.place : fly(s.p) } : null,
      { ...GO_ON, gold: 1 },
    ],
  }),
  mourn: (c, s) => ({
    facts: s.heir ? [{ t: 'Nobody is named to follow you now', bad: 1 }] : [],
    acts: [s.heir ? { n: 'heir', t: 'Choose another heir', go: 'kingdom:house', gold: 1 } : null, { ...GO_ON, ...(!s.heir && { gold: 1 }) }],
  }),
  throne: (c, s) => ({ acts: [{ n: 'see', t: `See ${him(c, s.lord)}`, go: 'world:kings:' + s.lord, gold: 1 }, GO_ON] }),
  first: (c, s) => ({
    acts: [s.tech === 'railway' ? { n: 'rail', t: 'Plan the first line', s: 'See the way and all it takes', go: 'rail', gold: 1 } : { n: 'see', t: 'See what is new', go: 'kingdom:learning', gold: 1 }, GO_ON],
  }),
  fell: (c, s) => ({ acts: [s.p ? { n: 'see', t: 'See the place', go: s.place ? 'place:' + s.place : fly(s.p), gold: 1 } : null, GO_ON] }),
  fight: (c, s) => ({
    facts: [...looks(c, s), ...(s.offer ? [{ t: 'Many fights lately. You can stop for the big ones only', tip: 1 }] : [])],
    acts: [
      { n: 'lead', t: 'Lead', s: 'You give the orders', cmd: { do: 'fight', id: s.fight, how: 'lead' }, go: fly(s.p), gold: 1 },
      { n: 'watch', t: 'Watch', s: 'Your general leads', cmd: { do: 'fight', id: s.fight, how: 'watch' }, go: fly(s.p) },
      { n: 'plan', t: 'Plan it first', s: 'Who stands where, and how they fight', go: 'plan:f' + s.fight },
      { n: 'leave', t: 'Leave', s: 'You get his report', cmd: { do: 'fight', id: s.fight, how: 'leave' } },
      s.offer
        ? { n: 'fewer', t: 'Stop only for big fights', s: 'And leave this one to the general', cmd: { do: 'stop_for', what: 'every', on: 0 } }
        : null,
    ],
  }),
};
// The great war as a card at any time: from the line on top and from the headline (hud.follow 'great'). null when there is none
export function great_stop(c) {
  const G = c.brain?.great,
    l = G && ['word', 'on'].includes(G.stage) && c.lords.get(G.who);
  if (!l) return null;
  const first = c.places.get(G.front?.[Math.min(G.n, G.front.length - 1)]);
  return { id: 'great', title: TITLE.great, text: G.stage === 'word' ? `${l.name} has called every soldier to the flag.` : `You are in the great war with ${l.name}.`, p: first?.p || null, place: '', lord: l.id };
}
// What becomes of a card when you are busy or the hour is full: the rule of docs/full/play.md 6.7, for the check that reads the table of news.js
export const stop_rule = (id) => ({ always: ALWAYS.has(id), keep: KEEP.has(id) || FREE.has(id), now: NOW.has(id), calm: CALM.has(id) });
export const waiting = (c) => mem(c).wait.map((s) => s.id);
export function card_of_stop(c, s) {
  const d = { ...s, facts: s.facts || [], ...(s.acts ? {} : CARDS[s.id]?.(c, s)), ...STOPS[s.id]?.(c, s) },
    q = s.ask && c.asks.find((q) => q.id === s.ask);
  if (q) return { ...d, q, acts: [...(d.id === 'eighth' ? d.acts.filter((a) => a?.book) : []), { n: 'later', t: 'Later' }] };
  d.acts = (d.acts || []).filter(Boolean);
  if (!d.acts.length)
    d.acts = [s.p ? { n: 'see', t: 'Show me', go: s.place ? 'place:' + s.place : fly(s.p) } : null, { ...GO_ON, gold: 1 }].filter(Boolean);
  return d;
}

// ---------------------------------------------------------------- the card
const SIGN = {
  word: 'swords',
  lead: 'swords',
  attack: 'swords',
  fight: 'swords',
  war: 'swords',
  seat: 'crownlord',
  captive: 'crownlord',
  castle: 'flag',
  league: 'swords',
  great: 'swords',
  lostwar: 'flag',
  lost: 'flag',
  betray: 'swords',
  age: 'book',
  dead: 'crownlord',
  fell: 'crownlord',
  yield: 'crownlord',
  nemesis: 'crownlord',
  cause: 'flag',
  eighth: 'crownlord',
};
export function make_stop(ui, box, s, go_on) {
  dress_feed();
  const c = ui.game.camp.c,
    d = card_of_stop(c, s),
    q = d.q;
  box.classList.add('stopcard', 'st-' + s.id);
  if (q) ui.hud.feed?.mark(q.id); // it is seen
  const run = (a) => {
    go_on();
    if (a.cmd) ui.game.camp.act(a.cmd);
    if (a.book) FILM.book?.(ui);
    if (a.go) ui.full ? ui.hud.follow(a.go) : ui.go(a.go);
  };
  // the greatest news wear the drawing that a death and a new throne wear: a capital, the great war, a league
  const cut = (CUT[s.id] || (SCENE.has(s.id) && s.id !== 'first')) && h('div.stopcut');
  if (cut) cut.innerHTML = woodcut(CUT[s.id] || s.id, c.age, 'kings');
  const film = s.id === 'eighth' && FILM.make?.(c, q ? 170 : 300); // with a choice under it the card is higher: the map is smaller, so that all of it stands on a small screen
  const pic = (d.cut || d.tech) && h('div.stopcut.big');
  if (pic) pic.innerHTML = d.cut || art(d.tech, 480, 200, true);
  if (SCENE.has(s.id) && s.lord && s.id !== 'fell' && s.id !== 'avenged' && c.lords.get(s.lord)?.alive) ui.game.sound.talk?.(s.lord, { ...speaker(c, s.lord), mood: s.id === 'throne' ? 'cool' : 'cross' });
  fill(
    box,
    film || pic || cut || null,
    h(
      'div.stophead',
      {},
      pic ? null : d.face || d.lord ? portrait(ui, d.face || d.lord, 112) : h('span.stopsign', {}, ic(d.pic || SIGN[s.id] || 'bell', 56)),
      h('div.grow', {}, h('h1', {}, d.title), h('div.stoptext', {}, d.text || ''), ...(s.also || []).map((t) => h('div.stopalso', {}, t))),
    ),
    d.facts?.length ? h('div.stopfacts', {}, ...d.facts.map((f) => h('div' + (f.bad ? '.bad' : ''), {}, /[.!?]$/.test(f.t) ? f.t : f.t + '.'))) : null,
    q
      ? h(
          'div.nowopts',
          {},
          ...q.options.map((o) =>
            option(ui, q, o, () => {
              go_on();
              ui.hud.feed.answer(q, o);
            }),
          ),
          more_answers.get(q.kind)?.(ui),
        )
      : null,
    h(
      'div.stopacts',
      {},
      ...d.acts.map((a) => {
        const b = btn('', a.gold ? 'brass' : 'oak', { cls: 'big', off: a.off, tip: a.off || undefined, n: 'stop-' + a.n }, () => run(a));
        b.append(h('span', {}, a.t, a.s ? h('small', {}, a.s) : null));
        return b;
      }),
    ),
  );
}
on_stop({ after: stop_after, make: make_stop });
