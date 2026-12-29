// Words and small sums for fame.js: roles, natures, names, what a marshal says. Light on purpose: war.js and realms.js read it while they are being loaded.
import { POWER } from './leaf.js';
import { role_of } from './units.js';

// ---------------------------------------------------------------- words
export const HERO_ROLES = {
  captain: { age: 1, name: 'The captain', help: 'Soldiers near them hold their nerve.', of: ['line', 'assault', 'pierce'] },
  builder: { age: 1, name: 'The builder', help: 'Siege engines work faster beside them.', of: ['engineer', 'siege'] },
  scout: { age: 1, name: 'The scout', help: 'Sees far, and leads attacks at night.', of: ['hunter', 'shot'] },
  rider: { age: 1, name: 'The rider', help: 'Riders near them strike harder.', of: ['shock', 'raider'] },
  gunner: { age: 2, name: 'The gunner', help: 'Shells from guns near them land closer to target.', of: ['gun', 'siege'] },
  engineer: { age: 5, name: 'The engineer', help: 'Mends machines while they fight.', of: ['engineer', 'shock'] },
};
export const TRAITS = {
  bold: 'Calls their leaders out.',
  careful: 'Leaves early when it goes badly.',
  loved: 'The men stand firmer.',
  feared: 'Enemies lose heart at the sight.',
  proud: 'Never gives the order to leave.',
  lucky: 'Seldom dies of a wound.',
  tough: 'Takes more blows.',
  blade: 'Hard to beat in a duel.',
  patient: 'Can use their special move twice.',
  quick: 'Learns fast.',
};
export const NOT_BOTH = { bold: 'careful', careful: 'proud', loved: 'feared' };
export const BYNAMES =
  'Ashdown Blackwater Coldbrook Hartshorn Longstride Merrow Oakhand Redfern Saltmarsh Stonebow Tallow Underhill Whitlock Wolfsden Greyfell Hawkridge Ironmoor Larkspur Nightingale Ravensway Thornbury Winterbourne Eastlake Farrow'.split(
    ' ',
  );
export const DARK =
  'Gallowglen Bitterhelm Crowmantle Dreadmoor Hollowgate Sablehand Grimwater Ironbrand Vexley Wormwood Blackthorn Skarrow Nettlebane Harrowgate Coldiron Duskwald'.split(
    ' ',
  );
export const UNIT_NAMES = {
  shot: ['Gray Geese', 'Long Shadows', 'Quiet Rain', 'Ash Bows', 'Far Sighted', 'Hail Sisters', 'Blue Feathers', 'Patient Ones'],
  line: ['Old Oaks', 'Iron Hedge', 'Stubborn Ones', 'Last Wall', 'Mill Brothers', 'Deep Roots', 'Harbor Boys', 'Nine Doors'],
  assault: ['Red Gloves', 'Ember Cats', 'Broken Bells', 'Night Smiths', 'First Ladder', 'Loud Ones', 'Chain Dogs', 'Salt Teeth'],
  horse: ['Winter Foxes', 'Thunder Mares', 'White Spurs', 'Long Riders', 'Burning Hooves', 'Dust Makers', 'Storm Herd', 'Morning Charge'],
  work: ['Moles', 'Lucky Hands', 'Mud Kings', 'Lantern Men', 'Black Kettles', 'Big Voices', 'Rope and Nail', 'Tar Barrels'],
};
export const GROUP = { shot: 'shot', hunter: 'shot', line: 'line', pierce: 'line', assault: 'assault', shock: 'horse', raider: 'horse' };
export const STYLE_ROLE = { vale: 'rider', ember: 'rider', fen: 'scout', holt: 'scout', tor: 'builder' };

// {me} the marshal, {place}, {hero}, {unit}, {n}. Taken in turn, so that no sentence comes twice before all have been said.
export const SPEECH = {
  meet: [
    'I am {me}. Remember it. You will say it often.',
    'They told me you were taller.',
    'So this is the famous one. I will be done here by supper.',
    'My king wanted {place}. I wanted you.',
    'Count your men tonight. I have counted them already.',
    'You have a fine house. I shall sleep in it.',
    'Nobody has beaten me yet. You may be the first to try twice.',
    'I bring no letter. I am the letter.',
  ],
  again: [
    'You let me live. That was kind, and stupid.',
    'I have thought of you every night since we last met.',
    'You beat me with a trick. I know the trick now.',
    'You thought I was finished. So did I. It passed.',
    'Escape number {n} was the hardest. There will be no need of another.',
    'They laughed at me at home. They will not laugh after today.',
    'I still have the wound. I look at it when I need to be angry.',
    'This time I have brought somebody who knows your ways: me.',
  ],
  hero: [
    '{hero} asked for you at the end. Did nobody tell you?',
    'I wear the belt of {hero}. It fits me well.',
    '{hero} was brave. It did not help.',
    'Have you found anybody to replace {hero}? I thought not.',
  ],
  flag: [
    'The flag of the {unit} hangs over my horse trough.',
    'My dogs sleep on the flag of the {unit}.',
    'I have brought the flag of the {unit}. Come and take it.',
    'The {unit} ran well, those who still could.',
  ],
  won: [
    'Tell them who did this to you. Tell them slowly.',
    'You fought well enough to be remembered, by me at least.',
    'That was for the last time.',
    'Go home. I know the way there.',
    'I had hoped for more from you.',
    'Bury them deep. I shall come this way again.',
  ],
  fled: [
    'This is not over!',
    'You should have closed the gap.',
    'Enjoy it. I am a patient hater.',
    'You have my camp. You do not have me.',
    'Look at my face. You will see it again.',
    'One horse is all I need.',
  ],
  caught: [
    'Well? Get on with it.',
    'My king will pay. He always pays, and then he always comes.',
    'You were lucky. Say it. No? I will say it for you.',
    'I would not have let you live. Think of that while you choose.',
  ],
  kin: [
    'You killed {hero}. I am the one who has come about it.',
    '{hero} taught me to ride. Today I show you what else.',
    'I have sworn on the grave of {hero}. You know what I have sworn.',
  ],
};
export const MARKS = ['a scar across the face', 'gray hair', 'a limp', 'a black banner', 'an empty sleeve'];

export const legend = (c) => (c.legend ||= { n: 0, units: {}, fallen: [], deeds: [], stone: [], said: {} });

const used_names = (c) => {
  const L = legend(c),
    out = new Set([...Object.keys(L.units), ...L.fallen.map((x) => x.name)]);
  for (const h of [...c.places.values(), ...c.armies.values()]) for (const k in h.names) out.add(h.names[k]);
  return out;
};
// A name nobody has borne, for the full game. Called by war.js.
export function unit_name(c, k) {
  const used = used_names(c),
    L = UNIT_NAMES[GROUP[role_of(k)] || 'work'],
    at = Math.floor(c.seed * 7 + c.n) % L.length;
  for (const word of ['', 'New ', 'Young ', 'Third '])
    for (let i = 0; i < L.length; i++) {
      const s = word + L[(at + i) % L.length];
      if (!used.has(s)) return s;
    }
  return `${L[at]} of the ${c.legend.n++}th`;
}
// Called by war.js when men go over with their name. `had` = the name that was there already.
export function fame_move(from, to, k) {
  const r = from.fame?.[k];
  if (!r) return;
  delete from.fame[k];
  const F = (to.fame ||= {});
  if (F[k] && F[k].name !== r.name)
    (to.fame_two ||= []).push(r); // fame_step has the campaign at hand and joins them
  else F[k] = r;
}
export function strength_of(units) {
  let p = 0;
  for (const k in units) p += units[k] * (POWER[k] ?? 1);
  return p;
}
