// A famous unit brings forward two of its own, and you choose who leads from now on. The question waits in the Now strip like every other one.
//   hero_offer(c, { role, place, unit })   true = somebody comes: asked for, or, when no question can wait, at once
// Everything about both is rolled when the question is put, so what stands in the letter is who comes.
import { add_ask, ask_player } from './decide.js';
import { face } from './face.js';
import { HERO_ROLES, TRAITS, FAME, hero_new, living, roles_now, traits, person_name } from './fame.js';
import { BYNAMES } from './fame_words.js';

const cap = (s) => s[0].toUpperCase() + s.slice(1),
  why = (unit) => `raised from the ranks of the ${unit}.`;
function somebody(c, role, not) {
  const sex = c.rnd() < 0.5 ? 'f' : 'm';
  let name = '';
  for (let i = 0; i < 6 && (!name || name === not); i++) name = person_name(c, c.me, sex, BYNAMES);
  return { role, sex, name, age: 20 + Math.floor(c.rnd() * 16), traits: traits(c), face: face(Math.floor(c.rnd() * 1e9)) };
}
export function hero_offer(c, o = {}) {
  if (living(c).length >= FAME.heroes) return false;
  const roles = roles_now(c),
    pick = (L) => L[Math.min(L.length - 1, Math.floor(c.rnd() * L.length))],
    first = roles.includes(o.role) ? o.role : pick(roles),
    A = somebody(c, first),
    B = somebody(c, pick(roles.filter((r) => r !== first)), A.name),
    word = (h) => ({
      text: h.name,
      who: { id: 'new:' + h.role, name: h.name, sex: h.sex, age: h.age, face: h.face },
      help: `${cap(HERO_ROLES[h.role].name.replace(/^The /, ''))}. ${HERO_ROLES[h.role].help} ${cap(h.traits[0])}: ${TRAITS[h.traits[0]].replace(/^./, (x) => x.toLowerCase())}`,
      say: '',
    });
  const id = ask_player(c, {
    kind: 'hero',
    size: 3, // it cannot be asked twice, so it waits if the strip is full
    never: true,
    x: { two: [A, B], place: o.place || '', unit: o.unit },
    text: `Two of the ${o.unit} have made a name for themselves. Who should lead for you?`,
    options: [
      { id: 'a', ...word(A) },
      { id: 'b', ...word(B) },
    ],
  });
  return !!id || !!hero_new(c, { ...A, place: o.place, why: why(o.unit) });
}
add_ask('hero', {
  never: true,
  answer(c, q, o) {
    const { two, place, unit } = q.x;
    hero_new(c, { ...two[o.id === 'a' ? 0 : 1], place: c.places.get(place)?.owner === 'you' ? place : '', why: why(unit) });
  },
  gone: (c) => living(c).length >= FAME.heroes,
});
