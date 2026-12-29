// The great moments of a long game: who tells them, and what you can do about them. The card is src/ui/play/stop.js, the drawing woodcut.js.
//   throne_scene(c, l, was, child, bond)   a king is dead who mattered to you. bond: 'foe' | 'friend'. False: no letter could be written, say it as a line
//   hero_scene(c, h, text, p)              one of your heroes fell: a letter, how he is buried
//   great(c, e, text, p, kind, more)       a line with weight 3 that carries more for its card: { who, lord, tech, heir }
//   FIRST[tech] = title                    inventions that change how the world looks
// Events: throne, mourn (yours is dead), back (your sworn enemy has men again), avenged, first
import { add_news } from './news.js';
import { add_ask, ask_player } from './decide.js';
import { feel_add2 } from './power/relations.js';
import { cost_of_age } from './eras.js';
import { Defs } from './defs.js';
import { seat } from './seat.js';

const DAY = Defs.CITY.day;
add_news({
  throne: { w: 3, cat: 'kings', stop: 'throne' },
  mourn: { w: 3, cat: 'mine', stop: 'mourn' },
  back: { w: 3, cat: 'kings', stop: 'back' },
  avenged: { w: 3, cat: 'wars', stop: 'avenged' },
  first: { w: 3, cat: 'learning', stop: 'first' },
});
export const FIRST = {
  matchlock: 'Your first muskets',
  railway: 'Your first railway',
  tank: 'Your first tanks',
  flight: 'Your first warplanes',
  missiles: 'Your first missiles',
  robots: 'Your first robots',
  lance: 'A weapon in the sky',
};
export function great(c, e, text, p, kind, more = {}) {
  c.tell(e, text, p, kind, 3);
  const n = c.news.at(-1);
  if (n?.text === text) Object.assign(n, more);
}

// ---------------------------------------------------------------- a new face on a throne
const WREATH = 12,
  STIR = 10, // calm lost in each of their places
  STIR_FEEL = -15;
export function throne_scene(c, l, was, child, bond) {
  const foe = bond === 'foe',
    peace = { do: 'deal', to: l.id, kind: 'peace', days: 12 },
    r = foe ? c.preview(peace) : null,
    gold = Math.round(15 * cost_of_age(c.age)),
    o = [];
  // a grown heir who makes no peace: nothing to decide, so it is a line (their page still says who sits there)
  if (!child && !(r?.ok && r.yes)) {
    c.tell('throne', was, null, '', 2);
    return true;
  }
  if (r?.ok && r.yes) o.push({ id: 'peace', text: 'Offer peace', help: 'Twelve days of peace. The answer would be yes.', cmd: peace });
  o.push({ id: 'wreath', text: 'Send a wreath', help: `They think ${WREATH} better of you.`, cost: { gold } });
  if (foe) o.push({ id: 'stir', text: 'Stir up trouble', help: `Each of their places loses ${STIR} calm. They think ${-STIR_FEEL} worse of you.` });
  o.push({ id: 'wait', text: foe ? 'Wait and see' : 'Mourn in silence', help: 'Nothing changes.' });
  return ask_player(c, {
    kind: 'throne',
    stop: 'throne',
    lord: l.id,
    size: 3,
    ttl: 2 * DAY,
    never: true,
    x: { foe },
    text: `${was} ${foe ? (child ? "What do you do about a child on your enemy's throne?" : 'A new face, and the old war. What do you do?') : 'You have lost a friend. What do you send?'}`,
    options: o,
  });
}
add_ask('throne', {
  answer(c, q, o) {
    const l = c.lords.get(q.lord);
    if (!l?.alive) return;
    if (o.id === 'wreath') feel_add2(c, l.id, 'you', 'wreath', 'You sent a wreath', WREATH);
    if (o.id === 'stir') {
      for (const pl of c.places.values()) if (pl.owner === l.id) pl.calm = Math.max(0, (pl.calm ?? 100) - STIR);
      feel_add2(c, l.id, 'you', 'stir', 'You stirred up their people in the days of mourning', STIR_FEEL);
    }
  },
});

// ---------------------------------------------------------------- one of your heroes
const RITE = 6; // mood
export function hero_scene(c, h, text, p) {
  return ask_player(c, {
    kind: 'mourn',
    stop: 'mourn',
    who: h.id,
    size: 3,
    ttl: 2 * DAY,
    never: true,
    p,
    x: { name: h.name },
    text,
    options: [
      { id: 'rite', text: 'The whole city walks behind the coffin', help: `The mood of your people: ${RITE} more for a while.`, cost: { gold: Math.round(25 * cost_of_age(c.age)) } },
      { id: 'quiet', text: 'A quiet grave at the wall', help: 'It costs nothing.' },
    ],
  });
}
add_ask('mourn', {
  answer(c, q, o) {
    if (o.id !== 'rite') return;
    const h = seat(c);
    h.joy = Math.min(16, (h.joy || 0) + RITE);
    h.joy_why = `They said goodbye to ${q.x.name} together`;
  },
});
