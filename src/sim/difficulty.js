// How hard the land is. Everything a level changes is said on the screen (tells()); nothing else is different. Normal is 1 everywhere: the game as it always was.
// c.level is saved; it can be changed at any time by the order { do:'level', to } and holds from then on.
// Only the full game reads the second half of each row: deal: points a king wants more in every deal · race: how fast rivals learn · itch: how restless a long quiet makes them ·
// calm: how fast taken places grow calm · spies: how often they spy on you · sign: seconds of the player's clock between the first sign of an attack and the blow ·
// wars: [ages 1 and 2, later] kings who attack you by their own choice at once · first: no raid, attack on a village, attack on the capital before these seconds ·
// does: what kings do on this level and on no lighter one (sources of beats_more.js), way: the same in words ·
// margin: how much stronger than needed a king wants to be · guess: how wrong his estimate may be (power.md 4.4, 12.7)
export const LEVELS = {
  easy: {
    name: 'Easy',
    line: 'Weaker lords, small raids, mild winters. Time to build and look around.',
    gold: 0.75,
    men: 0.72,
    raid: 0.6,
    rest: 1.5,
    warn: 130,
    league: 5,
    host: 0.75,
    robbers: 0.6,
    pay: 0.8,
    cold: 0.6,
    feel: 6,
    more: 0,
    invade: 0.75,
    deal: -8,
    race: 0.85,
    itch: 0.5,
    calm: 1.3,
    spies: 0.5,
    sign: 200,
    wars: [1, 1],
    first: [1200, 2400, 7000],
    test: [2700, 3500],
    margin: 1.5,
    guess: 0.3,
    does: 'sorry',
    way: 'A king who loses a fight against you offers gold for peace.',
  },
  normal: {
    name: 'Normal',
    line: 'The game as it was made. Lords who mean it, and time to get ready.',
    gold: 1,
    men: 1,
    raid: 1,
    rest: 1,
    warn: 80,
    league: 3,
    host: 1,
    robbers: 1,
    pay: 1,
    cold: 1,
    feel: 0,
    more: 0,
    invade: 1,
    deal: 0,
    race: 1,
    itch: 1,
    calm: 1,
    spies: 1,
    sign: 120,
    wars: [1, 2],
    first: [640, 1100, 4300],
    test: [1600, 2600],
    margin: 1.25,
    guess: 0.18,
    does: '',
    way: 'One king attacks at a time, two from the third age on, and each says why.',
  },
  hard: {
    name: 'Hard',
    line: 'Stronger lords who come more often, bigger raids, colder winters.',
    gold: 1.2,
    men: 1.22,
    raid: 1.35,
    rest: 0.75,
    warn: 70,
    league: 3,
    host: 1.15,
    robbers: 1.3,
    pay: 1.12,
    cold: 1.4,
    feel: -5,
    more: 0,
    invade: 1.25,
    deal: 6,
    race: 1.1,
    itch: 1.3,
    calm: 0.9,
    spies: 1.3,
    sign: 90,
    wars: [2, 2],
    first: [500, 900, 3400],
    test: [1200, 2000],
    margin: 1.1,
    guess: 0.1,
    does: 'behind',
    way: 'While your army is outside a town, a neighbor raids behind your back.',
  },
  brutal: {
    name: 'Brutal',
    line: 'Two lords at once, huge raids, short warnings. For when Hard is too easy.',
    gold: 1.45,
    men: 1.5,
    raid: 1.8,
    rest: 0.55,
    warn: 60,
    league: 2,
    host: 1.35,
    robbers: 1.7,
    pay: 1.25,
    cold: 1.8,
    feel: -10,
    more: 1,
    invade: 1.6,
    deal: 12,
    race: 1.2,
    itch: 1.6,
    calm: 0.8,
    spies: 1.6,
    sign: 70,
    wars: [2, 3],
    first: [400, 700, 2600],
    test: [900, 1500],
    margin: 1,
    guess: 0.05,
    does: 'behind common',
    way: 'Your enemies join hands: whoever fights you soon brings an ally, and they raid you from behind.',
  },
};
// "Go back to before the fight" (app/before.js): not on the two hardest
export const can_go_back = (level) => !['hard', 'brutal'].includes(level);
export const back_words = (level) => (can_go_back(level) ? 'After a lost fight you can go back to before it.' : 'A lost fight stays lost: you cannot go back to before it.');
export const LEVEL_IDS = Object.keys(LEVELS);
export const hard = (c) => LEVELS[c.level] || LEVELS.normal;
export const kings_do = (c, what) => hard(c).does.split(' ').includes(what);
// firewood: the level, and a hard winter that was foretold (endless.js)
export const frost = (c) => hard(c).cold * (c.endless?.frost > c.t ? c.endless.cold : 1);
const pc = (x) => `${x > 1 ? '+' : ''}${Math.round((x - 1) * 100)}%`;
// all of it in plain rows, for the menu and the Guide: [what, how]
export function tells(id, full = false) {
  const L = LEVELS[id],
    one = (x, t) => (x === 1 ? 'as made' : `${pc(x)}${t || ''}`);
  if (full)
    return [
      ['What kings do', L.way],
      ['Soldiers of a king', one(L.men)],
      ['Gold of the kings', one(L.gold)],
      ['Kings who attack you at once', L.wars[0] === L.wars[1] ? `${L.wars[0]}` : `${L.wars[0]}, from the third age ${L.wars[1]}`],
      ['Warning of an attack', `${L.sign} seconds`],
      ['No attack on your capital before', `${Math.round(L.first[2] / 60)} minutes`],
      ['Somebody tries your soldiers', `within ${Math.round((L.test[1] + 900) / 60)} minutes, then again and again`],
      ['How fast kings learn', one(L.race)],
      ['What kings ask in a deal', L.deal ? `${L.deal > 0 ? 'more' : 'less'}: ${Math.abs(L.deal)} points` : 'as made'],
      ['How soon a long peace ends', one(L.itch)],
      ['How fast taken places calm down', one(L.calm)],
      ['Spies against you', one(L.spies)],
      ['Men in a robber band', one(L.robbers)],
      ['Pay of your soldiers', one(L.pay)],
      ['Firewood in winter', one(L.cold)],
    ];
  return [
    ['Soldiers of a lord', one(L.men)],
    ['Gold of the lords', one(L.gold)],
    ['Men in a raid', one(L.raid)],
    ['Men in a robber band', one(L.robbers)],
    ['Rest between attacks', one(L.rest)],
    ['Lords at once', L.more ? 'one more' : 'as made'],
    ['Warning of an attack', `${L.warn} seconds`],
    ['Before the last war', `${L.league} days`],
    ['Army of the last war', one(L.host)],
    ['Pay of your soldiers', one(L.pay)],
    ['Firewood in winter', one(L.cold)],
    ['Foes after the victory', one(L.invade)],
    ['How lords feel', L.feel ? `${L.feel > 0 ? '+' : ''}${L.feel}` : 'as made'],
  ];
}
export function level_order(c, cmd, by) {
  if (by !== 'you' || !Object.hasOwn(LEVELS, cmd.to ?? '')) return { ok: false, why: 'Easy, Normal, Hard or Brutal?' };
  if ((c.level || 'normal') === cmd.to) return { ok: false, why: `It is ${LEVELS[cmd.to].name} now.` };
  return {
    ok: true,
    act: () => {
      c.level = cmd.to;
      if (c.t > 1) {
        const H = (c.reign_levels ||= []);
        H.push([Math.round(c.t), cmd.to]);
        if (H.length > 20) H.splice(1, 1);
      }
    },
  };
}
