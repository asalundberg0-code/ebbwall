import { RULES } from './marches.js';
// What to do next (thirty-two steps, in order, never forced) and the small things that happen on the way.
import { Defs } from './defs.js';
import { stands, count } from './city.js';
import { tale_step } from './tales.js';
import { kinds } from './food.js';
import { first_step, named } from './first.js';
import { start_second } from './start.js';

const C = Defs.CITY, clamp = (v, a, b) => v < a ? a : v > b ? b : v, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const home = c => c.places.get('home');
const n = (c, k) => stands(c, home(c)).n[k] || 0;
const mine = (c, k) => c.mine(k).length;
const wall = c => { let l = 0; for (const q of c.land.pieces.values()) if (q.kind === 'wall' && !q.dead && q.place === 'home') l += q.w; return Math.floor(l); };
const units = (c, k) => { let m = 0; for (const q of c.places.values()) if (q.owner === 'you') m += k ? q.garrison[k] || 0 : count(q.garrison); for (const a of c.armies.values()) if (a.owner === 'you') m += k ? a.units[k] || 0 : count(a.units); return m; };

// id, text, help, how far, out of, gift
export const GOALS = [
  ['wood', 'Build a second woodcutter where the trees are thick', 'Wood builds everything at first.', c => n(c, 'woodcutter'), 2, { wood: 30 }],
  ['farm', 'Lay out a third farm', 'Forty people eat forty food a day. The harvest comes in autumn.', c => n(c, 'farm'), 3, { food: 40 }],
  ['homes', 'Build three more houses', 'People come while there are homes, food and good cheer.', c => n(c, 'house'), 8, { gold: 15 }],
  ['stone', 'Open a quarry near bare rock', 'Stone is for walls, wells and chapels.', c => n(c, 'quarry'), 1, { stone: 30 }],
  ['people55', 'Grow to 55 people', 'More homes, and keep them fed.', c => home(c).people, 55, { gold: 20 }],
  ['well', 'Dig a well', 'Clean water keeps a town well and puts out fires.', c => n(c, 'well'), 1, { gold: 10 }],
  ['market', 'Open a market', 'It earns gold, and there you can buy what you lack.', c => n(c, 'market'), 1, { gold: 25 }],
  ['bread', 'Bake your first bread: farm, mill, bakery', 'Grain becomes flour, flour becomes bread. Each step feeds more.', c => Math.min(1, n(c, 'mill')) + Math.min(1, n(c, 'bakery')) + ((home(c).ate?.bread || 0) > 0.02 ? 1 : 0), 3, { wood: 40 }],
  ['men20', 'Have 20 soldiers', 'Archers and spearmen are enough for a village.', c => units(c), 20, { gold: 20 }],
  ['wall', 'Raise 40 tiles of wall around your keep', 'Wood is quick. Stone lasts.', wall, 40, { stone: 40 }],
  ['village', 'First village: march out, or win their trust', 'Send an army, or gifts until they join you.', c => Math.max(mine(c, 'village'), c.count.joined), 1, { gold: 40 }],
  ['rule', 'Choose how to rule it', 'Hard, bought off, or one of their own in charge.', c => c.mine().some(q => q.id !== 'home' && q.kind !== 'site' && q.rule) ? 1 : 0, 1, {}],
  ['site', 'Hold the forest, the hills, the mine or the rich fields', 'Leave a few soldiers there. Carts bring the goods home.', c => mine(c, 'site'), 1, { gold: 25 }],
  ['barracks', 'Build a barracks', 'Beds for 12 more soldiers, and they are ready sooner.', c => n(c, 'barracks'), 1, { gold: 20 }],
  ['people100', 'Grow to 100 people', 'A tavern keeps a bigger town cheerful.', c => home(c).people, 100, { gold: 40 }],
  ['winter', 'Bring everybody through the first winter', 'Fill the granary and stack firewood.', c => c.year > 1 ? 1 : 0, 1, { food: 60 }],
  ['table', 'Three good kinds of food on the table', 'Bread, meat, fish, fruit, cheese, smoked food: many kinds, more cheer.', c => kinds(home(c)).length, 3, { gold: 40 }],
  ['cheer', 'Build a tavern and a chapel', 'Ale for the evening, bells for the morning.', c => Math.min(1, n(c, 'tavern')) + Math.min(1, n(c, 'chapel')), 2, { gold: 30 }],
  ['ruin', 'Take the old fort', 'Nobody holds it. Its walls can stand again.', c => mine(c, 'ruin'), 1, { stone: 80 }],
  ['villages3', 'Three villages under your banner', 'They send food, gold and a few beds for soldiers.', c => mine(c, 'village'), 3, { gold: 60 }],
  ['keep', 'Make your keep a great keep', 'Stronger, taller, and room for more soldiers.', c => stands(c, home(c)).stage, 2, { gold: 40 }],
  ['men70', 'Have 70 soldiers', 'A castle is not taken with twenty men.', c => units(c), 70, { iron: 40 }],
  ['ladders', 'Build ladders or a ram in camp', 'March to a castle, make camp, then build what the wall asks for.', c => c.flags.engines || 0, 1, { wood: 60 }],
  ['castle', 'First castle: take the home of a rival lord', 'Storm it, or surround it and wait.', c => c.held.castles, 1, { gold: 100 }],
  ['people200', 'Grow to 200 people', 'More farms, a mill, more homes.', c => home(c).people, 200, { gold: 60 }],
  ['streets', 'Ten stone houses', 'Homes grow by themselves when people are happy and stone is spare.', c => { let k = 0; for (const q of c.land.pieces.values()) if (q.sub === 'house' && q.level === 3) k++; return k; }, 10, { gold: 60 }],
  ['knights', 'Eight knights', 'They need a stable, iron and gold.', c => units(c, 'knight'), 8, { gold: 60 }],
  ['villages5', 'Five villages under your banner', 'The lords will not like it.', c => mine(c, 'village'), 5, { gold: 80 }],
  ['castle2', 'A second castle', 'Leave enough soldiers at home.', c => c.held.castles, 2, { gold: 150 }],
  ['ready', 'Be ready for the last war', `At ${RULES.leaguePercent} in every 100 fields, the lords join against you.`, c => c.last_war >= 1 ? 1 : 0, 1, { stone: 150, gold: 100 }],
  ['people400', 'A city of 400 people', 'Few in the land have ever seen one.', c => home(c).people, 400, { gold: 150 }],
  ['win', 'Win the last war, or hold every castle', 'Then the land is yours.', c => c.over === 'won' ? 1 : 0, 1, {}],
].map(([id, text, help, at, of, gift]) => ({ id, text, help, at, of, gift }));

// Small steps that a bigger deed has left behind: they are skipped without a gift, so the line on screen stays worth reading.
const BEHIND = { village: ['wood', 'farm', 'stone', 'men20'], castle: GOALS.slice(0, GOALS.findIndex(g => g.id === 'castle')).map(g => g.id).filter(k => k !== 'rule'), castle2: ['people200', 'streets', 'knights', 'villages5'] };

// The goal on screen is the first one not done. What you do early counts at once.
export function goal_step(c) {
  const D = c.goals_done;
  const check = i => {
    const g = GOALS[i];
    if (!g || D[g.id]) return;
    if (g.at(c) < g.of) return;
    D[g.id] = Math.round(c.t) || 1;
    const S = home(c).store, got = Object.keys(g.gift).map(k => `${g.gift[k]} ${k}`).join(' and ');
    for (const k in g.gift) S[k] += g.gift[k];
    if (c.n > 0) c.tell('goal', `Done: ${g.text.charAt(0).toLowerCase() + g.text.slice(1)}.${got ? ` The people bring ${got}.` : ''}`, home(c).p, 'good');
  };
  check(c.goal_n); check(Math.floor(c.n / 20) % GOALS.length);
  for (const k in BEHIND) { const g = GOALS.find(q => q.id === k); if (D[k] || g.at(c) >= g.of) { if (!D[k]) check(GOALS.indexOf(g)); for (const q of BEHIND[k]) D[q] ||= -1; } }
  while (GOALS[c.goal_n] && D[GOALS[c.goal_n].id]) c.goal_n++;
  const g = GOALS[c.goal_n];
  c.goal = g ? { id: g.id, text: g.text, help: g.help, done: Math.min(g.of, g.at(c)), of: g.of, n: c.goal_n + 1, total: GOALS.length }
    : { id: 'free', text: 'The land is yours. Build whatever you like.', help: '', done: 1, of: 1, n: GOALS.length, total: GOALS.length };
}

// ---------------------------------------------------------------- things that happen
const LIST = {
  refugees: { when: c => home(c).room > home(c).people - 4, make: c => { const k = 5 + Math.floor(c.rnd() * 6); return [`${k} people stand at the gate. Their village burned down.`, [['yes', 'Take them in', `${k} more people, and ${k * 4} food for the first days`, { food: k * 4 }, { people: k }], ['no', 'Send them on', 'Your people will not be proud of it.', null, { mood: -5 }]]]; } },
  feast: { when: c => c.t > 700 && home(c).store.food > home(c).people * 2, make: c => { const f = Math.round(home(c).people * 0.8); return ['The harvest girls want a feast on the green.', [['yes', 'A great feast', `${f} food. They will sing about it for days.`, { food: f }, { joy: 14, why: 'The great feast' }], ['small', 'A small one', `${Math.round(f / 3)} food. A good evening.`, { food: Math.round(f / 3) }, { joy: 5, why: 'A good evening' }], ['no', 'Not now', 'They go back to work, muttering.', null, { mood: -3 }]]]; } },
  trader: { when: c => c.t > 500, make: c => { const k = c.pick(['iron', 'stone', 'food', 'wood']), m = { iron: 24, stone: 90, food: 130, wood: 110 }[k], g = Math.round(m * C.price[k][0] * 0.6); return [`A trader has ${m} ${k} left on his wagon and wants to go home.`, [['yes', `Buy it all`, `${g} gold for ${m} ${k}. A good price.`, { gold: g }, { gain: { [k]: m } }], ['no', 'Wish him a safe road', 'Nothing changes.', null, {}]]]; } },
  buyer: { when: c => home(c).store.wood > 220 || home(c).store.stone > 260, make: c => { const S = home(c).store, k = S.wood > S.stone ? 'wood' : 'stone', m = Math.round(S[k] * 0.4 / 10) * 10, g = Math.round(m * C.price[k][0] * 0.75); return [`A shipbuilder down the river needs ${m} ${k}.`, [['yes', 'Sell it', `You get ${g} gold.`, { [k]: m }, { gain: { gold: g } }], ['no', 'Keep it', 'Nothing changes.', null, {}]]]; } },
  fever: { when: c => home(c).people > 60, make: c => { const well = n(c, 'well') > 0, k = Math.round(home(c).people * (well ? 0.04 : 0.09)); return ['A fever goes from house to house.', [['yes', 'Pay healers', '40 gold. Most will be well in a week.', { gold: 40 }, { joy: 4, why: 'The healers came' }], ['no', 'Let it pass', `Perhaps ${k} will die.${well ? '' : ' With clean water it would be fewer.'}`, null, { people: -k, grief: 8 }]]]; } },
  smith: { when: c => c.t > 1500, make: () => ['A smith with a good name is looking for work.', [['yes', 'Give him work', '35 gold. He brings 30 iron.', { gold: 35 }, { gain: { iron: 30 } }], ['no', 'Send him on', 'Nothing changes.', null, {}]]] },
  tax_men: { when: c => home(c).tax >= 2 && c.t > 900, make: () => ['The oldest farmer asks you to forget the tax for this month.', [['yes', 'Forget it', '30 gold less for you, and goodwill all round.', { gold: 30 }, { joy: 9, why: 'You forgave the tax' }], ['no', 'Tax is tax', 'He puts his hat back on.', null, { mood: -5 }]]] },
  volunteers: { when: c => c.room_left() > 6 && c.t > 800 && home(c).people > 45, make: c => ['Six young people want to carry a spear for you.', [['yes', 'Give them spears', '10 gold and 6 fewer hands at work.', { gold: 10 }, { people: -6, men: { spear: 6 } }], ['no', 'Send them back to the fields', 'Their mothers are glad.', null, { joy: 2, why: 'Kind words' }]]] },
  tools: { when: c => n(c, 'quarry') + n(c, 'woodcutter') > 2, make: () => ['The workers say their axes and picks are worn out.', [['yes', 'New ones for everybody', '8 iron. You get 80 wood and 60 stone from the extra work.', { iron: 8 }, { gain: { wood: 80, stone: 60 } }], ['no', 'They will do', 'They will not.', null, { mood: -3 }]]] },
};
const ROBBERS = { from: 760 };

export function happen_step(c) {
  first_step(c); start_second(c);
  const H = c.happen ||= { next: 260, last: '', robbers: 1300, n: 0 };
  for (const q of [...c.asks]) if (c.t > q.until) { c.asks.splice(c.asks.indexOf(q), 1); const o = q.options.at(-1); answer_late(c, q, o); }
  if (c.over === 'lost') return;
  tale_step(c, H);
  if (c.t > H.next) {
    H.next = c.t + 30;
    if (!c.asks.length && !c.fights.length && (c.last_war !== 2 || c.league.stage === 'rest')) {
      const can = Object.keys(LIST).filter(k => k !== H.last && LIST[k].when(c));
      if (can.length) {
        const k = c.pick(can), [text, opts] = LIST[k].make(c); H.last = k; H.n++; H.next = c.t + c.range(200, 380);
        c.asks.push({ id: c.next++, lord: '', kind: k, text, until: c.t + 150, options: opts.map(([id, t, help, cost, gives]) => ({ id, text: t, help, cost, gives })) });
        c.tell('ask', text, home(c).p, 'ask');
      }
    }
  }
  if (c.t > H.robbers) robbers(c, H);
}
import { settle } from './lords.js';
import { council_answer } from './council.js';
import { hard } from './difficulty.js';
function answer_late(c, q, o) { settle(c, q, o, c.lords.get(q.lord), home(c)); }
export function happen_answer(c, q, o) {
  if (q.council) return council_answer(c, q, o);
  named(c, q, o);
  const g = o.gives || {}, h = home(c);
  if (g.gain) for (const k in g.gain) h.store[k] += g.gain[k];
  if (g.people) h.people = Math.max(10, h.people + g.people);
  if (g.mood) h.mood = clamp(h.mood + g.mood, 0, 100);
  if (g.joy) { h.joy = Math.min(20, h.joy + g.joy); h.joy_why = g.why; }
  if (g.grief) h.grief += g.grief;
  if (g.men) for (const k in g.men) h.garrison[k] = (h.garrison[k] || 0) + g.men[k];
}

// Robbers sit by a road and wait for carts until somebody drives them off.
function robbers(c, H) {
  H.robbers = c.t + c.range(700, 1300);
  let have = 0; for (const a of c.armies.values()) if (a.owner === 'robbers') { have++; if (c.t - a.born > 1500) c.armies.delete(a.id); }
  if (have || c.last_war === 2) return;
  const spots = c.land.roads.filter(r => r.len > 40), r = spots.length ? c.pick(spots) : null;
  if (!r) return;
  const at = r.pts[Math.floor(r.pts.length * c.range(0.4, 0.6))];
  for (const q of c.places.values()) if (q.kind !== 'site' && dist(q.p, at) < q.rim + 12) { H.robbers = c.t + 40; return; }
  const m = Math.round(clamp(5 + c.t / 700, 5, 16) * hard(c).robbers), id = c.next++, p = { x: at.x, y: at.y };
  c.armies.set(id, { id, owner: 'robbers', name: 'Robbers', units: { raider: m, bowman: Math.floor(m / 3) }, engines: {}, making: null, plans: [], hero: '', p, q: { ...p }, path: [], order: { do: 'camp', place: '', p: { ...p } }, food: 9, camp: true, fight: 0, speed: 1.6, seen: false, warned: '', warned_t: 0, hold: 0, safe: 0, follow: 0, join: 0, loot: null, from: '', born: c.t });
  const near = [...c.places.values()].filter(q => q.kind === 'village').sort((a, b) => dist(a.p, p) - dist(b.p, p))[0];
  if (dist(p, home(c).p) < 130 || c.mine().some(q => dist(q.p, p) < 60)) c.tell('robbed', `Robbers have made camp on the road${near ? ' near ' + near.name : ''}. No cart is safe there. Drive them off.`, p, 'warn');
}
