// How hard the land is. Everything a level changes is said on the screen (tells()); nothing else is different. Normal is 1 everywhere: the game as it always was.
// c.level is saved; it can be changed at any time by the order { do:'level', to } and holds from then on.
export const LEVELS = {
  easy:   { name: 'Easy', line: 'Weaker lords, small raids, mild winters. Time to build and look around.',
    gold: 0.75, men: 0.72, raid: 0.6, rest: 1.5, warn: 130, league: 5, host: 0.75, robbers: 0.6, pay: 0.8, cold: 0.6, feel: 6, more: 0, invade: 0.75 },
  normal: { name: 'Normal', line: 'The game as it was made. Lords who mean it, and time to get ready.',
    gold: 1, men: 1, raid: 1, rest: 1, warn: 80, league: 3, host: 1, robbers: 1, pay: 1, cold: 1, feel: 0, more: 0, invade: 1 },
  hard:   { name: 'Hard', line: 'Stronger lords who come more often, bigger raids, colder winters.',
    gold: 1.2, men: 1.22, raid: 1.35, rest: 0.75, warn: 70, league: 3, host: 1.15, robbers: 1.3, pay: 1.12, cold: 1.4, feel: -5, more: 0, invade: 1.25 },
  brutal: { name: 'Brutal', line: 'Two lords at once, great raids, short warnings. For when Hard is too easy.',
    gold: 1.45, men: 1.5, raid: 1.8, rest: 0.55, warn: 60, league: 2, host: 1.35, robbers: 1.7, pay: 1.25, cold: 1.8, feel: -10, more: 1, invade: 1.6 },
};
export const LEVEL_IDS = Object.keys(LEVELS);
export const hard = c => LEVELS[c.level] || LEVELS.normal;
// firewood: the level, and a hard winter that was foretold (endless.js)
export const frost = c => hard(c).cold * (c.endless?.frost > c.t ? c.endless.cold : 1);
const pc = x => `${x > 1 ? '+' : ''}${Math.round((x - 1) * 100)}%`;
// all of it in plain rows, for the menu and the Guide: [what, how]
export function tells(id) {
  const L = LEVELS[id], one = (x, t) => x === 1 ? 'as made' : `${pc(x)}${t || ''}`;
  return [['Soldiers of a lord', one(L.men)], ['Gold of the lords', one(L.gold)], ['Men in a raid', one(L.raid)], ['Men in a robber band', one(L.robbers)], ['Rest between attacks', one(L.rest)], ['Lords at once', L.more ? 'one more' : 'as made'],
    ['Warning of an attack', `${L.warn} seconds`], ['Before the last war', `${L.league} days`], ['Army of the last war', one(L.host)], ['Pay of your soldiers', one(L.pay)], ['Firewood in winter', one(L.cold)], ['Foes after the victory', one(L.invade)], ['How lords feel', L.feel ? `${L.feel > 0 ? '+' : ''}${L.feel}` : 'as made']];
}
export function level_order(c, cmd, by) {
  if (by !== 'you' || !Object.hasOwn(LEVELS, cmd.to ?? '')) return { ok: false, why: 'Easy, Normal, Hard or Brutal?' };
  if ((c.level || 'normal') === cmd.to) return { ok: false, why: `It is ${LEVELS[cmd.to].name} now.` };
  return { ok: true, act: () => { c.level = cmd.to; if (c.t > 1) { const H = c.reign_levels ||= []; H.push([Math.round(c.t), cmd.to]); if (H.length > 20) H.splice(1, 1); } } };
}
