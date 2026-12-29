// The Guide: chapters and pages. A page is data; its words are functions, so every number is read from the rules at the moment you open it.
// RULE: never type a number, in digits or in letters, into a sentence here. Write ${...} with a value of Defs. test/teach.mjs looks for it.
//   chapter(id, title, pic, line)       one more chapter
//   page(chapter, id, { ... })          one more page: { title, pic, words: () => [sentences], facts: () => [[name, value]], show, now: c => '', also: 'other search words' }
//   [[page]] or [[page|words]] in a sentence is a link. show: what "Show me in my city" opens (the same shapes as in explain.js).
//   pic: { build: kind } | { unit: kind } | { tower: shape, roof, arm } | { wall: mat, top } | { gate: style } | { keep: n } | { engine: kind } | { face: 'steward' } | { icon: name }
import { n_many } from './leaf.js';
import { problems_now } from './problems.js';
import { work_table } from './work.js';
import { watch_words, WATCH, WATCH_FACT, HOLDS } from './watch.js';
import { lady } from './marches.js';
import { Defs as D } from './defs.js';
import { stands, plural } from './city.js';
import { LORDS, WEIGHT } from './lords.js';
import { OFFERS, GEAR, REACH, BAG, LEARN } from './war.js';
import { CHAIN } from './food.js';
import { UPGRADES, SLOW, HANDS, KEEPS, level_counts } from './upgrade.js';
import { sums, sign, explain, wall_tiles, flow_all, on_the_way } from './explain.js';
import { VILLAGE, linked, built, joined } from './realm.js';
import { OFFICES, LIMITS, KEEPS as SAVED, seated, title as office_title, who as sits, kept as is_kept, sentence } from './council.js';
import { LEVELS } from './difficulty.js';
import { HOSTS, MOST, reign, coming } from './endless.js';
import { AGES, TECH, ART, LINES, QUEUE as ROW, learning, learn_rate, wait_for, standings } from './research.js';
import { WONDERS, KINDS as WORKS, HANDS as WHANDS, ENVY, ARENA, building as at_work, owner_of } from './wonders.js';
import { seat } from './seat.js';

const C = D.CITY,
  T = C.trade,
  H = D.HOUSE,
  U = D.UNIT,
  E = D.ENGINE,
  W = D.WAR,
  F = C.food,
  R = D.REALM;
export const CHAPTERS = [],
  PAGES = new Map();
export function chapter(id, title, pic, line) {
  const c = { id, title, pic, line, pages: [] };
  CHAPTERS.push(c);
  return c;
}
export function page(ch, id, o) {
  const p = { id, chapter: ch, words: () => [], facts: () => [], ...o };
  PAGES.set(id, p);
  CHAPTERS.find((c) => c.id === ch).pages.push(id);
  return p;
}

// ---------------------------------------------------------------- numbers in words
const pc = (x) => Math.round(x * 100),
  up = (x) => pc(x - 1),
  dn = (x) => pc(1 - x),
  t1 = (x) => Math.round(x * 10) / 10,
  some = (n, w) => `${t1(n)} ${n === 1 ? w : w + 's'}`;
const pay = (k) => {
  const o = Object.keys(k || {})
    .filter((g) => k[g])
    .map((g) => `${t1(k[g])} ${g}`);
  return o.length ? o.join(', ') : 'nothing';
};
const mins = (s) => (s < 100 ? `${Math.round(s)} seconds` : `${t1(s / 60)} minutes`);
const each = (L) => L.map((n, i) => `${C.seasons[i]} ${n}`).join(', ');
const home = (c) => seat(c),
  have = (c, k) => stands(c, home(c)).n[k] || 0;
const link = (id, w) => `[[${id}${w ? '|' + w : ''}]]`,
  join = (L) => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' and ' + L.at(-1));

// ================================================================ the first days
chapter('begin', 'The first days', 'sun', 'What this is, and what to do first');
page('begin', 'what', {
  title: 'What you are doing here',
  pic: { keep: 1 },
  also: 'start help goal win lose beginner',
  words: () => [
    'You own a keep, a few houses and a handful of people. Feed them, house them, and more will come. With more people you can keep soldiers, and with soldiers you can take villages, and in the end the castles of the other lords.',
    `You win when all the castles are yours, or when you beat the ${link('lastwar', 'last war')}. You lose only one way: somebody takes your home.`,
    `There is no hurry. ${link('time', 'Time')} can stand still whenever you want, and nobody serious comes for your home in the early days. Build first.`,
  ],
  show: { place: 1 },
});
page('begin', 'first', {
  title: 'Your first day',
  pic: { build: 'woodcutter' },
  also: 'opening order beginner what to build first',
  words: () => [
    `Start with wood. A second ${link('b_woodcutter', 'woodcutter')} where the trees are thick pays for itself within a day, and everything else costs wood.`,
    `Then one more ${link('b_farm', 'farm')}, and a few ${link('b_house', 'houses')} ahead of the people. After that a ${link('b_quarry', 'quarry')}, a ${link('b_market', 'market')} and a ${link('b_well', 'well')}, in any order you like.`,
    `Soldiers and a wall can wait until the houses stand, but not forever. By the first ${link('winter', 'winter')} you want both, and a full storehouse.`,
  ],
  show: { build: 'woodcutter' },
});
page('begin', 'look', {
  title: 'Looking around',
  pic: { icon: 'map' },
  also: 'camera move zoom turn map keys mouse',
  words: () => [
    'Hold the mouse button on the grass and pull, or use W A S D. The wheel goes closer. Q and E turn the land.',
    'H brings you home from anywhere. M shows the whole land, and a click on it takes you there.',
    'P hides everything but the picture. It is worth doing in the evening light.',
  ],
});
page('begin', 'time', {
  title: 'Time, and skipping it',
  pic: { icon: 'skip' },
  also: 'speed pause fast skip ahead clock',
  words: () => [
    `A day lasts ${mins(C.day)} at normal speed. Space stops the clock, and you can build and give orders while it stands still.`,
    'Plus and minus make it faster and slower. The arrows beside the speeds skip ahead: to the morning, to the harvest, or until somebody needs you.',
    'Skipping stops by itself when an enemy comes, when people ask you something, or when food runs short. Nothing else changes the speed: a fight goes on at the one you chose, so slow it down when you want to watch it.',
  ],
  facts: () => [
    ['A day', mins(C.day)],
    ['A season', some(C.season, 'day')],
    ['A year', some(C.season * C.seasons.length, 'day')],
    ['The day begins at', `${C.start_hour} o'clock`],
  ],
});
page('begin', 'seasons', {
  title: 'The seasons',
  pic: { icon: 'autumn' },
  also: 'spring summer autumn harvest year',
  words: () => [
    `Each season lasts ${some(C.season, 'day')}. Farms give a little in spring and summer, most of the year's food in autumn, and nothing at all in winter.`,
    'So the year has a rhythm. Build fields in spring, make room in summer, carry it all home in autumn, and live on it in winter. If you count your food in summer you will worry. If you do not count it in autumn you will worry in winter.',
  ],
  facts: () => [
    ['One farm in a day', each(T.farm.season)],
    ['One pasture', each(T.pasture.season)],
    ['One hunter', each(T.hunter.season)],
  ],
  now: (c) => `It is ${C.seasons[c.season]} now, in year ${c.year}.`,
});
page('begin', 'winter', {
  title: 'Getting through winter',
  pic: { icon: 'winter' },
  also: 'cold firewood freeze starving',
  words: () => [
    `In winter the fields rest and every person burns ${C.winter_wood} wood a day. A town that enters winter with a full storehouse and a stack of wood hardly notices. One that does not will freeze and starve at the same time.`,
    `Aim for a full ${link('b_granary', 'granary')} when the leaves fall. Pastures, hunters and fishermen go on working in the snow, so a little of each is worth more than one more farm.`,
    `If it goes wrong: ${link('rations', 'small rations')} first, then buy food at the ${link('b_market', 'market')}. Both are quicker than any building.`,
  ],
  now: (c) => {
    const h = home(c),
      w = Math.round(h.people * C.winter_wood * C.season);
    return `Your ${Math.floor(h.people)} people would burn about ${w} wood in a winter. You have ${Math.floor(h.store.wood)}.`;
  },
  show: { why: 'food' },
});
page('begin', 'map', {
  title: 'The map of the land',
  pic: { icon: 'map' },
  also: 'map overview jump alarm back armies places march distance',
  words: () => [
    'M opens the big map. The wheel goes closer, pulling moves it, a click takes you there. The colors show who holds the land.',
    'Rest the pointer on a place or an army to read who that is and how strong. If nobody of yours has seen them close, it is a guess. With an army chosen you also read how long it would march.',
    'Right-click sends the chosen army there, as on the land. You see how a fight would probably end, and can have them storm the place or surround it.',
    'The round map shows the land near you; its button or the wheel shows all of it. Points on the rim lead to your home, fights and danger.',
    'At the bottom left: home (H), your places (Y), your armies (Tab), a fight (period), the last alarm (O), and back to where you were (comma).',
  ],
});
page('begin', 'keys', {
  title: 'Keys worth knowing',
  pic: { icon: 'menu' },
  also: 'keyboard shortcuts controls',
  words: () => [
    'Space stops the clock. H goes home, a comma takes you back, M shows the map, L the lords, I the builders, Z everything you own, T all the numbers, G this Guide.',
    'Question mark opens the Guide at whatever the pointer rests on. It works on buildings, buttons and numbers.',
    "Return presses the bright button on the steward's card, N the other one, C folds the card or calls your steward. Escape always takes one step back, and never loses anything.",
  ],
});
page('begin', 'undo', {
  title: 'Mistakes',
  pic: { icon: 'undo' },
  also: 'undo remove sell refund delete demolish',
  words: () => [
    'Command Z takes back what you just built, at full price. X is the tool that removes things: click one, or drag a box over many.',
    `Older buildings give back ${pc(D.OLD_REFUND)} percent of their price. That is a fair price for a better street.`,
  ],
  show: { tab: 'remove' },
});
page('begin', 'saving', {
  title: 'Saving',
  pic: { icon: 'keep' },
  also: 'save load quit',
  words: () => [
    'The campaign saves itself, about once a minute and whenever something big happens. Quit whenever you like.',
    'A fight is not saved while it runs. If you leave in the middle of one, you come back to the moment before it began.',
    'If the game ever stops by itself, open it again and it goes back to your last save and says so.',
  ],
});
page('begin', 'picture', {
  title: 'A smooth picture',
  pic: { icon: 'keep' },
  also: 'slow lag hot heat fan battery sharp fast auto cool settings',
  words: () => [
    'Under Settings, Picture on Auto keeps the game smooth by itself: it draws a little softer when much is going on, and sharper again when it is quiet. Leave it there.',
    'Is the Mac getting warm? Turn on Cool Mac. The game moves a little less smoothly and needs much less power. Nothing else in the game changes.',
  ],
});

// ================================================================ your city
chapter('city', 'Your city', 'house', 'People, homes, mood and money');
page('city', 'people', {
  title: 'How a city grows',
  pic: { build: 'house' },
  also: 'population growth new people arrive leave',
  words: () => [
    `New people walk in by themselves when all of this is true: a home stands empty, there is food for the next days, nobody is hungry, and the ${link('mood')} is above the point where people shrug and stay away.`,
    'The happier the town, the faster they come. So growth is not a button. Keep a few houses ahead, keep the storehouse full, and look after the mood.',
    'Do not grow faster than your fields. Every new face eats from the first evening.',
  ],
  show: { why: 'people' },
  now: (c) => {
    const e = explain(c, 'people');
    return `${e.head} ${e.go}`;
  },
});
page('city', 'homes', {
  title: 'Homes',
  pic: { build: 'house' },
  also: 'room housing level stone house better',
  words: () => [
    `A new ${link('b_house', 'house')} has room for ${C.house[1]}. If people are content and there is wood to spare, they enlarge it by themselves until it holds ${C.house[2]}. A happy, large town with spare stone builds stone houses, for ${C.house[3]}.`,
    `You need not order this, but you can, when you are in a hurry: click a house and [[upgrades|improve it]]. Good houses lift the mood, and a good mood brings better houses. It is the kindest circle in the game.`,
    `Your keep itself houses ${C.keep_room}.`,
  ],
  show: { why: 'homes' },
  now: (c) => `You have room for ${Math.round(home(c).room)} and ${Math.floor(home(c).people)} people.`,
});
page('city', 'work', {
  title: 'Work',
  pic: { icon: 'men' },
  also: 'jobs workers idle unemployed hands',
  words: () => [
    `About ${pc(C.workers)} percent of your people can work. They fill the jobs from the top of the list on your home's sheet, so when hands are short, the bottom of the list goes empty.`,
    'If something important stands still, press plus beside it. If many hands are idle, build something for them to do: idle people grow restless.',
    `Hands without a job still gather a little food in the woods, about ${C.gather} each, but not enough to feed themselves.`,
  ],
  show: { place: 1 },
  now: (c) => `${Math.round(home(c).idle || 0)} pairs of hands have no work now.`,
});
page('city', 'mood', {
  title: 'Mood',
  pic: { icon: 'heart' },
  also: 'happy unhappy angry content morale heart',
  words: () => [
    'Mood is a sum, and nothing about it is hidden. Click the heart at the top and you see every reason with its number.',
    `Early on, food and ${link('tax')} decide it. Later a town gets noisy, and noise takes a little more with every new street. A ${link('b_tavern', 'tavern')}, a ${link('b_chapel', 'chapel')}, good houses and a varied table are how you pay for being big.`,
    'Mood moves slowly toward the sum of its reasons, so what you fix today is felt tomorrow. When it falls, look for the largest red number. Do not cure a big trouble with a small kindness.',
  ],
  show: { why: 'mood' },
  now: (c) => {
    const s = sums(c, home(c));
    return `The mood is ${Math.round(home(c).mood)} and goes toward ${Math.round(s.mood)}.`;
  },
});
page('city', 'tax', {
  title: 'Tax',
  pic: { icon: 'gold' },
  also: 'money income gold taxes heavy light',
  words: () => [
    `Tax is gold from every head, every day, paid for with mood. ${C.tax[2].name} tax brings ${C.tax[2].gold} a head and costs ${-C.tax[2].mood} mood. ${C.tax[3].name} tax brings ${C.tax[3].gold} and costs ${-C.tax[3].mood}.`,
    `Most of the time ${C.tax[2].name.toLowerCase()} is right. Go lower when you want people to move in quickly. Heavy tax is for a war that must be paid for this week, and only when the mood can carry it.`,
    'If soldiers and tax pull in different directions, a second market often settles it.',
  ],
  facts: () => C.tax.map((t) => [t.name, `${t.gold} gold a head, mood ${sign(t.mood)}`]),
  show: { place: 1 },
  now: (c) =>
    `You charge ${C.tax[home(c).tax].name.toLowerCase()} tax. It brings about ${Math.round(home(c).people * C.tax[home(c).tax].gold)} gold a day.`,
});
page('city', 'water', {
  title: 'Fire and water',
  pic: { build: 'well' },
  also: 'fire burn well',
  words: () => [
    `Wood burns: walls, roofs, houses. A ${link('b_well', 'well')} puts fires out sooner within ${H.well.douse} tiles.`,
    'One in the middle of the houses is enough for a village. If you build wooden walls and expect fire, give them a well too.',
  ],
  show: { build: 'well' },
});
page('city', 'stores', {
  title: 'A full storehouse',
  pic: { build: 'storehouse' },
  also: 'storage capacity cap wasted full',
  words: () => [
    `Your keep holds ${C.cap.food} food and ${C.cap.goods} of each other good, and every castle, storehouse and granary you own adds room to the same ${link('treasury', 'store')}. What comes in above that is lost, quietly.`,
    `When a storehouse is full, build more, sell some at the ${link('b_market', 'market')}, or make room with a ${link('b_storehouse', 'storehouse')} or a ${link('b_granary', 'granary')}.`,
    'The best use of a full stone store is a wall. Stone lying in a yard has never stopped anybody.',
  ],
  show: { why: 'wood' },
});
page('city', 'trade', {
  title: 'Buying and selling',
  pic: { build: 'market' },
  also: 'market price buy sell trader',
  words: () => [
    'With a market you can buy what you lack and sell what you have too much of. Buying always costs more than you get for selling, so trade is for gaps, not for profit.',
    `Buying food in a bad winter is money well spent. Iron is worth buying for a few good swords long before you own a mine.`,
  ],
  facts: () => Object.keys(C.price).map((k) => [k[0].toUpperCase() + k.slice(1), `buy ${C.price[k][0]} (more in every later age), sell ${C.price[k][1]} gold`]),
  show: { market: 1 },
});
page('city', 'problems', {
  title: 'What goes wrong',
  pic: { icon: 'bell' },
  also: 'problem problems warning trouble cause fix list alarm',
  words: () => [
    'Under the goal at the top stands a small sign when something goes wrong. The number says how many things, the words name the worst, and red is worse than amber. Click it, or press the [ key.',
    'For each thing you see why, in the real numbers of your kingdom, when it hurts, and what helps. Fix it gives the order at once. Show me takes you there.',
    `A store that shrinks in ${C.seasons[3]} and still lasts until ${C.seasons[0]} is no trouble, so it is not on the list.`,
  ],
  now: (c) => {
    const L = problems_now(c);
    return L.length ? `The worst now: ${L[0].title}.` : 'Nothing is wrong right now.';
  },
});
page('city', 'workers', {
  title: 'Who works where',
  pic: { icon: 'men' },
  also: 'workers page trade plus minus limit jobs people come grow unemployed',
  words: () => [
    'Click the number of people at the top, or press the ] key. The page shows everybody: who works, who has no work, who is a child or old, and every trade with its jobs and what it makes.',
    'Plus and minus move people, and the page says where each comes from. If you make a trade smaller, its other jobs stay shut until you open them. The page marks such a trade, and a button gives the choice back.',
    'It also says why people have no work, which workplace to build first, and what keeps new people from coming.',
  ],
  now: (c) => work_table(c, 'all', true).why[0],
});
page('city', 'steward', {
  title: 'Your steward',
  pic: { face: 'steward' },
  also: 'advice help adviser aldith',
  words: () => [
    'Your steward stands in the corner and names what matters most now, with the numbers. Show me takes you there. Leave it means exactly that: the matter rests until it is clearly worse, or a year has passed.',
    'How much is said is up to you, in Settings: chatty, normal, only danger, or silent. Click the face at any time to ask.',
    'What you do well by yourself is no longer mentioned.',
  ],
});

// ================================================================ buildings
chapter('build', 'Buildings', 'hammer', 'What each one does, and when it is worth it');
const upg = (k, lv) => UPGRADES[k][lv];
page('build', 'upgrades', {
  title: 'Making buildings better',
  pic: { icon: 'hammer' },
  also: 'upgrade improve level builders line path choice better stronger wall tower gate',
  words: () => [
    'Click a building, a wall, a tower or a gate. The right side of its sheet says what the next level gives, what it costs and how long it takes.',
    `A farm at the next level gives ${upg('farm', 2).gain.rate}% of a new one, a wall ${upg('wall', 2).gain.strength}% of the strength. It takes stone and a little iron, but no ground and no more hands. When you have land and workers to spare, one more building is often cheaper.`,
    `Each place has ${HANDS} builders, and they do one job at a time. Meanwhile a building gives ${pc(SLOW.work)}% of its work, and a wall has ${pc(SLOW.fort)}% of its strength. Families make their own [[homes|houses]] bigger, at once.`,
    'The last level of the main buildings can be reached in different ways. You cannot change it later, so read them side by side.',
    `Press I to see what they build and what waits. There you can change the order or cancel a job. Stop early and nearly everything comes back; later it is less, but never under ${pc(1 - KEEPS)}%.`,
    'What is damaged waits until it is mended, and they go on with the next. In a siege all work stops.',
  ],
  facts: () => [
    ...['farm', 'market', 'barracks', 'wall', 'tower'].map((k) => [
      `${H[k]?.name || k[0].toUpperCase() + k.slice(1)}, second level`,
      `${pay(upg(k, 2).cost)}; ${mins(upg(k, 2).time)}`,
    ]),
    ['A bigger home', pay(upg('house', 2).cost)],
  ],
  now: (c) => {
    const L = level_counts(c, home(c)),
      n = (i) => L.reduce((a, o) => a + o.levels[i], 0),
      w = home(c).upgrades?.length || 0;
    return `At home ${n(1)} stand at the second level and ${n(2)} at the last. ${w ? `The builders have ${some(w, 'work')} to do.` : 'The builders are free.'}`;
  },
});
const B = {
  scriptorium: [
    'Scribes sit here with ink on their fingers and find out how things are done. It brings most of your learning, and learning brings inventions.',
    'Build it once people are fed and housed. The earlier it stands, the more it gives you over the years.',
  ],
  house: [
    'Room for people, and nothing else, which is quite enough. Build a few ahead of need, close to the keep and to each other, and leave space for a street.',
    'When the last bed is taken, growth stops that same day.',
  ],
  farm: [
    'The cheapest food there is, on open, rich ground. The label at your pointer says how good the soil is, and good soil is worth a longer walk.',
    'Nearly everything comes in autumn. A town that lives on farms alone needs a big store, and strong nerves in winter.',
  ],
  woodcutter: [
    'Put it where the trees are thick. The label tells you how good a spot is. Trees thin out over the years, so an old one slowly gives less.',
    'The best first building in almost every game. When everything you want waits for wood, build one more.',
  ],
  quarry: [
    'It needs bare rock nearby, which often lies some way from the keep. Distance costs nothing, so follow the good ground.',
    'Build one early: walls, wells and chapels all wait for it. One is enough for a long time, unless you want a great deal of wall.',
  ],
  mill: [
    'Makes flour from grain, and more meals come out than went in. It is worth having from the moment you own more than a few farms.',
    'It rests when the fields do, so grind through the autumn.',
  ],
  bakery: [
    'Bread feeds more than flour, and people like it far better than porridge. This is the step where farming begins to feel rich.',
    'It is of no use without a mill, and hungry for hands. Give it a full mill first.',
  ],
  mine: [
    'The only place iron comes from, except the market. It must stand on ore, and ore is rare.',
    'Worth it once you want swordsmen in numbers. For a handful, buying iron is cheaper.',
  ],
  market: [
    'Gold every day, and more for every person who shops there. It also lets you buy and sell.',
    'Build it early. Friendly villages and lords bring their own coins to it, which is one more reason to stay on good terms.',
  ],
  tavern: [
    'Nothing lifts the mood so well for its price. Build one when the town is big enough to be noisy, and another whenever the first is crowded.',
    'With beer from a brewery it does even more.',
  ],
  chapel: [
    'Lifts the mood, and helps people get over their dead after a war. It takes a good deal of stone.',
    'After the tavern, before the first big war.',
  ],
  granary: [
    'Room for the harvest. If the autumn does not fit, it is lost, so build this in summer and not in winter.',
    'The first one is worth more than any farm you could build instead.',
  ],
  storehouse: [
    'Room for wood, stone and iron. Useful when you save for something large, such as a greater keep.',
    'If you only want to stop wasting, selling at the market is quicker.',
  ],
  smithy: [
    'Soldiers get ready sooner, cost less gold and need less iron. It also makes better weapons and armor for everybody.',
    'Build it before your first real army, not after. It pays for itself before your army is large.',
  ],
  barracks: [
    'Beds for soldiers, and they are ready sooner. Without free beds no soldiers can be trained.',
    'Your keep has enough beds for the first village. Build this when you are told that every bed is taken.',
  ],
  stable: [
    'Knights and light riders need it. Both cost a lot, so this is for a rich town.',
    'Riders win in open country. If your enemies sit behind walls, spend the gold on swords.',
  ],
  yard: ['Masons mend faster and cheaper. Its worth shows on the day after a storm.', 'Skip it while your walls are short.'],
  well: [
    'Clean water for a small price. Without one a growing town becomes ill-tempered.',
    'It also puts out fires nearby. Set it among the houses.',
  ],
  watchtower: [
    'Sees armies from much farther away, so you hear of them while there is still time to close the gate and call people home.',
    'One, before you have enemies worth the name.',
  ],
  bell: [
    'When it rings before a storm, more townspeople take up spears, and robbers carry off less.',
    'Cheap, and good for a town with many people and few soldiers.',
  ],
  pasture: [
    'Meat and milk all year, a little less in the snow. It needs much room and few hands, which is just the opposite of a workshop.',
    'The best second kind of food. A butcher makes far more of it.',
  ],
  hunter: [
    'Game from deep woods in every season. Huts close together share the same animals, so keep them apart.',
    'Cheap and early. It feeds a few, but it feeds them in winter.',
  ],
  butcher: [
    'Makes many more meals from the same animals. It needs pastures or hunters to bring them.',
    'Build it as soon as a second herd stands. Before that it stands idle.',
  ],
  smokehouse: [
    'Fresh meat and fish go bad within days. Smoked, they keep until you need them.',
    'Worth it when the food store shows more fresh food than people eat. It also counts as one more kind on the table.',
  ],
  fisher: [
    'Fish all year, as long as the hut is beside water. If you have no river, dig a pond with Moat and build beside it.',
    'It wants more hands than a hunter, and gives more for them.',
  ],
  orchard: [
    'Fruit for a single pair of hands. Trees need time before they bear fully, so plant them long before you want the fruit.',
    'The best answer when you have land but nobody to work it.',
  ],
  dairy: [
    'Makes cheese from the milk of your pastures. Cheese keeps, and people count it as one more kind of food.',
    'It adds food out of nothing new, as long as there is milk.',
  ],
  hopfield: [
    'Grows hops, for beer. Nobody can eat them, so make sure the bread is safe first.',
    'Useless without a brewery. Together they are a luxury for a town that already eats well.',
  ],
  brewery: ['Turns hops into beer, and beer makes every tavern better.', 'A good way to buy mood when the town is large and taxes cannot go lower.'],
};
const DOES = {
  house: () => [['Room', `${C.house[1]} people, later ${C.house[2]} and ${C.house[3]}`]],
  granary: () => [['Room for food', `+${C.cap.granary}`]],
  storehouse: () => [['Room for each good', `+${C.cap.storehouse}`]],
  barracks: () => [['Beds', H.barracks.room]],
  well: () => [['Puts out fires within', some(H.well.douse, 'tile')]],
  yard: () => [['Mending costs less by', `${pc(H.yard.mend)}%`]],
  tavern: () => [['Serves', `${T.tavern.serves} people`]],
  chapel: () => [['Serves', `${T.chapel.serves} people`]],
  mill: () => [['Serves', some(T.mill.farms, 'farm')]],
};
const STEP = {
  farm: 'mill',
  mill: 'bakery',
  bakery: 'farm',
  pasture: 'butcher',
  butcher: 'pasture',
  dairy: 'pasture',
  smokehouse: 'hunter',
  hunter: 'butcher',
  fisher: 'smokehouse',
  orchard: 'variety',
  hopfield: 'brewery',
  brewery: 'tavern',
  tavern: 'brewery',
  smithy: 'u_swords',
  barracks: 'soldiers',
  stable: 'u_knight',
  well: 'water',
  chapel: 'mood',
  scriptorium: 'research',
  market: 'trade',
  granary: 'winter',
  storehouse: 'stores',
  house: 'homes',
  woodcutter: 'g_wood',
  quarry: 'g_stone',
  mine: 'g_iron',
  yard: 'mending',
  watchtower: 'homeguard',
  bell: 'levy',
};
for (const k of C.kinds)
  page('build', 'b_' + k, {
    title: H[k].name,
    pic: { build: k },
    also: k + ' building ' + H[k].help,
    words: () => {
      const s = STEP[k],
        to = PAGES.get('b_' + s) || PAGES.get(s);
      return [...(B[k] || [H[k].help]), ...(to ? [`See also: [[${to.id}]].`] : [])];
    },
    facts: () => {
      const t = T[k],
        o = [['Price', pay(H[k].cost)]];
      if (t?.jobs) o.push(['Work for', some(t.jobs, 'person').replace('persons', 'people')]);
      if (t?.season) o.push(['In a day', each(t.season)]);
      else if (t?.day && t.good) o.push(['In a day', `${t.day} ${t.good}`]);
      else if (t?.day) o.push(['Takes in, a day', `up to ${t.day}`]);
      if (t?.more) o.push(['Adds to it', `${pc(t.more)}%`]);
      if (t?.milk) o.push(['Milk, in a day', each(t.milk)]);
      if (t?.beer) o.push(['Beer from one hop', t.beer]);
      if (t?.apart) o.push(['Keep apart by', some(t.apart, 'tile')]);
      if (CHAIN[k]?.from) o.push(['Needs', join(CHAIN[k].from.map((x) => H[x].name.toLowerCase()))]);
      if (t?.rest) o.push(['In winter', 'it rests']);
      o.push(...(DOES[k]?.() || []));
      return o;
    },
    show: { build: k },
    now: (c) => {
      const n = have(c, k);
      return n ? `You have ${n}.` : 'You have none yet.';
    },
  });

// ================================================================ food
chapter('food', 'Food and goods', 'food', 'From grain to feast, and what else fills a storehouse');
page('food', 'chains', {
  title: 'From the field to the table',
  pic: { build: 'bakery' },
  also: 'chain food production grain flour bread',
  words: () => [
    `Raw food feeds people, but not well. Each step makes more meals from the same field: a ${link('b_mill', 'mill')} adds ${pc(T.mill.more)} percent to grain, a ${link('b_bakery', 'bakery')} ${pc(T.bakery.more)} percent to flour, a ${link('b_butcher', 'butcher')} ${pc(T.butcher.more)} percent to meat.`,
    'So before you lay out yet another farm, ask whether the last one is used properly. Workshops need little land and work under a roof.',
    'If a link of the chain is missing, a small icon appears over the waiting building. Click it to see why.',
  ],
  show: { why: 'food' },
});
page('food', 'rations', {
  title: 'Rations',
  pic: { icon: 'food' },
  also: 'small normal generous meals eat less',
  words: () => [
    `Everybody eats ${C.eats} food a day, soldiers too. ${C.rations[0].name} rations need only ${pc(C.rations[0].eats)} percent of that and cost ${-C.rations[0].mood} mood. ${C.rations[2].name} ones cost ${up(C.rations[2].eats)} percent more and give ${C.rations[2].mood}.`,
    'Small rations are a bridge over a bad winter, not a way of life. Go back as soon as the storehouse allows it.',
    'Generous rations make sense right after a rich harvest that would not fit into the storehouse anyway.',
  ],
  facts: () => C.rations.map((r) => [r.name, `${pc(r.eats)}% of a meal, mood ${sign(r.mood)}`]),
  show: { why: 'food' },
  now: (c) => `You give ${C.rations[home(c).rations ?? 1].name.toLowerCase()} rations now.`,
});
page('food', 'variety', {
  title: 'A varied table',
  pic: { build: 'orchard' },
  also: 'variety kinds of food happy',
  words: () => [
    'People get tired of the same bowl. Bread, meat, fish, fruit, cheese and smoked food each count once, and every new kind on the table lifts the mood.',
    `The first few kinds matter most. A gain of ${C.variety[3]} mood for a table that is only a few kinds of food is a bargain compared with any tavern.`,
    'A kind counts when a fair part of the meals is made of it. A single fish for the whole town impresses nobody.',
  ],
  facts: () => C.variety.slice(1).map((n, i) => [some(i + 1, 'kind'), `mood ${sign(n)}`]),
  show: { why: 'food' },
});
page('food', 'spoil', {
  title: 'What goes bad',
  pic: { build: 'smokehouse' },
  also: 'spoil rot fresh keep',
  words: () => [
    'Fresh meat, fish and fruit do not wait for you. Grain, flour, bread, cheese and smoked food do.',
    `Eat the fresh things and store the dry ones. If much fresh food sits in the food store, build a ${link('b_smokehouse', 'smokehouse')}.`,
  ],
  facts: () =>
    Object.keys(F)
      .filter((k) => F[k].spoils)
      .map((k) => [F[k].name, `${pc(F[k].spoils)}% is lost each day`]),
});
const FOODS = {
  bread: 'The heart of a good table. It keeps, it fills, and people love it.',
  meat: 'Loved by everybody, but it will not last the week. Let a butcher make more of it, and smoke what is left.',
  fish: 'Comes in every season. Goes bad faster than anything else.',
  fruit: 'Summer and autumn only. A cheap way to one more kind on the table.',
  cheese: 'Milk that has learned patience. Keeps through the winter.',
  smoked: 'Meat and fish that wait until you need them. Not much of a treat, but it is there in the snow.',
  plain: 'What was in the stores before anybody sorted them, and what is gathered in the woods.',
  flour: 'Better than grain, not yet bread. People eat it if they must.',
  grain: 'What comes from the field. It can be eaten as porridge, and nobody thanks you for it.',
};
const FROM = {
  bread: 'bakery',
  meat: 'pasture',
  fish: 'fisher',
  fruit: 'orchard',
  cheese: 'dairy',
  smoked: 'smokehouse',
  flour: 'mill',
  grain: 'farm',
};
for (const k of Object.keys(FOODS))
  page('food', 'f_' + k, {
    title: F[k].name,
    pic: FROM[k] ? { build: FROM[k] } : { icon: 'food' },
    also: 'food good',
    words: () => [FOODS[k], ...(FROM[k] ? [`It comes from the ${link('b_' + FROM[k], H[FROM[k]].name.toLowerCase())}.`] : [])],
    facts: () => [
      ['How much people like it', `${F[k].like} of ${Math.max(...Object.values(F).map((x) => x.like))}`],
      ['How good a meal it is', `${pc(F[k].good)} of ${pc(1)}`],
      ['Goes bad', F[k].spoils ? `${pc(F[k].spoils)}% a day` : 'never'],
    ],
    show: { why: 'food' },
    now: (c) => {
      const n = home(c).larder?.[k];
      return n >= 1 ? `${Math.floor(n)} in your food store.` : '';
    },
  });
page('food', 'f_beer', {
  title: 'Hops and beer',
  pic: { build: 'brewery' },
  also: 'beer hops ale',
  words: () => [
    `Neither fills a stomach. Beer in a ${link('b_tavern', 'tavern')} adds ${C.beer.mood} to the mood for everybody the tavern serves.`,
    'Grow hops only when the bread is safe.',
  ],
  facts: () => [
    ['One guest drinks, a day', C.beer.drinks],
    ['Most beer you can keep', C.beer.cap],
  ],
  show: { build: 'brewery' },
});
const G = {
  wood: [
    'Everything begins with it: houses, farms, spears, ladders, and the fire in winter. You will never have quite enough in the first year.',
    () => `It comes from a ${link('b_woodcutter', 'woodcutter')}.`,
  ],
  stone: [
    'For walls that last, wells, chapels and the greater keep. It is not urgent on the first day, and very urgent on the day somebody marches.',
    () => `It comes from a ${link('b_quarry', 'quarry')}.`,
  ],
  iron: [
    'For swords, bolts and better weapons. You can win your first villages without any.',
    () => `It comes from a ${link('b_mine', 'mine')}, or from the ${link('b_market', 'market')}.`,
  ],
  gold: [
    'Pays soldiers every day, buys what you lack, and softens lords and villages. A heap of it makes others hungry, so do not just sit on it.',
    () => `It comes from ${link('tax')}, the ${link('b_market', 'market')} and your villages.`,
  ],
};
for (const k of Object.keys(G))
  page('food', 'g_' + k, {
    title: k[0].toUpperCase() + k.slice(1),
    pic: { icon: k },
    also: 'good resource ' + k,
    words: () => [G[k][0], G[k][1]()],
    facts: () => (C.price[k] ? [['At the market', `buy for ${C.price[k][0]} (more in every later age), sell for ${C.price[k][1]} gold`]] : []),
    show: { why: k },
    now: (c) => {
      const f = joined(c, home(c)) ? flow_all(c)[k] : sums(c, home(c)).f[k];
      return `You have ${Math.floor(home(c).store[k])}, and ${sign(f)} a day.`;
    },
  });
page('food', 'g_food', {
  title: 'Food',
  pic: { icon: 'food' },
  also: 'hungry meals eat stores',
  words: () => [
    `Click the food number at the top: it tells you how long the food lasts, season by season, and why. That line is worth more than the number itself.`,
    `A number that falls in summer can be fine, because the harvest is coming. A number that falls in autumn never is. Read about ${link('chains', 'the way from field to table')} and ${link('winter', 'the winter')}.`,
  ],
  show: { why: 'food' },
  now: (c) => explain(c, 'food', joined(c, home(c)) ? 'all' : 'home').go,
});

page('food', 'treasury', {
  title: 'One storehouse for all you own',
  pic: { icon: 'cart' },
  also: 'treasury shared common store stores everything cart carts send goods places',
  words: () => [
    'Home, castles, villages and camps share one storehouse. Wood cut in one place builds a wall in another, and one harvest feeds them all. You never have to send goods to a place of yours.',
    `The numbers at the top are that storehouse. Click one to see what each place adds and uses. Press Z, or the button beside the name, for ${link('own', 'everything you own')} in one list.`,
    `More places also means more mouths at one table. When the food runs out, it runs out for everybody. Only a place that is ${link('cutoff', 'surrounded')} is on its own.`,
  ],
  show: { why: 'food' },
  now: (c) => {
    const n = linked(c).length;
    return n > 1 ? `${n_many(n, 'place')} share your storehouse now.` : 'You hold one place now.';
  },
});
// ================================================================ mood reasons
chapter('why', 'What people feel', 'heart', 'Every line on the mood sheet, and what to do about it');
// [id, title, the line as the game writes it (a test for it), words]
export const MOODS = [
  [
    'starving',
    'People are starving',
    /^People are starving/,
    () => [
      'The worst line there is. People leave, soldiers desert, and it grows worse with every hour.',
      `Small ${link('rations')} at once, then buy food at the ${link('b_market', 'market')}. Farms are the answer for next year, not for tonight.`,
    ],
    { why: 'food' },
  ],
  [
    'low',
    'Food is running low',
    /^Food is (nearly gone|running low)/,
    () => [
      'People can see the back wall of the storehouse. They do not need to be hungry to be afraid of it.',
      `Look at ${link('g_food', 'where the food goes')}. If the harvest is close, wait. If not, act now.`,
    ],
    { why: 'food' },
  ],
  [
    'fed',
    'Enough to eat',
    /^(Enough to eat|Full larders)/,
    () => ['Nobody cheers for enough, but they do for a full food store. Several days of food for everybody turns the first line into the better one.'],
    { why: 'food' },
  ],
  [
    'table',
    'What is on the table',
    /^On the table/,
    () => [`Different kinds of good food. Read ${link('variety')}: the next new kind is often the cheapest mood you can buy.`],
    { why: 'food' },
  ],
  [
    'meals',
    'Small or generous meals',
    /^(Small|Generous) rations/,
    () => [`Your own choice, and the quickest one to change. See ${link('rations')}.`],
    { why: 'food' },
  ],
  [
    'nohomes',
    'Not enough homes',
    /^Not enough homes/,
    () => [
      'More people than beds. It happens after refugees, or when houses burn. The more people without a home, the heavier it weighs.',
      `Build ${link('b_house', 'houses')}. This line disappears as soon as they are built.`,
    ],
    { build: 'house' },
  ],
  [
    'houses',
    'Better houses',
    /^Better houses/,
    () => [
      `Houses grow by themselves when people are content and there is wood, later stone, to spare. See ${link('homes')}.`,
      'So keep a little wood in the storehouse, even when you have plans for all of it.',
    ],
    { why: 'homes' },
  ],
  [
    'idle',
    'Too many without work',
    /^Too many without work/,
    () => [`Idle hands in a larger town. Build something with jobs in it, or recruit some of them as soldiers. See ${link('work')}.`],
    { tab: 'work' },
  ],
  [
    'taxed',
    'Tax',
    /tax$/i,
    () => [`The price of your gold. Before you lower it, check if a tavern would carry the weight instead. See ${link('tax')}.`],
    { place: 1 },
  ],
  [
    'ale',
    'The tavern',
    /^The tavern/,
    () => [
      `It counts in full only when it has room for everybody and somebody works in it. One ${link('b_tavern', 'tavern')} serves ${T.tavern.serves}.`,
    ],
    { build: 'tavern' },
  ],
  [
    'bells',
    'The chapel',
    /^The (new )?chapel/,
    () => [`One ${link('b_chapel', 'chapel')} serves ${T.chapel.serves}. It also makes grief pass sooner.`],
    { build: 'chapel' },
  ],
  [
    'beer',
    'Beer in the tavern',
    /^Beer in the tavern/,
    () => [`Up to ${C.beer.mood} more, as long as the barrels are not dry. Beer comes from a ${link('b_brewery', 'brewery')}.`],
    { build: 'brewery' },
  ],
  [
    'clean',
    'Clean water',
    /clean water/i,
    () => ['A single well is enough for this line. Without one, a town of some size turns sour.'],
    { build: 'well' },
  ],
  [
    'noise',
    'A big, noisy city',
    /^A big, noisy city/,
    () => [
      'It grows with every person past the size of a village, and it never goes away. It is the reason why big cities need taverns, chapels, stone houses and a rich table.',
      'So do not ask how to get rid of it. Ask what you have built to pay for it.',
    ],
    { why: 'mood' },
  ],
  [
    'cold',
    'Freezing, no firewood',
    /^Freezing/,
    () => [`Winter, and no wood left. Buy some, sell nothing, and build another ${link('b_woodcutter', 'woodcutter')}. See ${link('winter')}.`],
    { build: 'woodcutter' },
  ],
  [
    'village',
    'Village life',
    /^Village life/,
    () => [
      `Villages are content with little. They do not ask for taverns, only to be ruled decently and left in peace. If you build one up, a tavern or a chapel cheers it as it cheers a town. See ${link('buildvillage')}.`,
    ],
    null,
  ],
  [
    'siege',
    'Enemies around you',
    /^(Enemies all around|Enemies are close)/,
    () => ['People feel better the moment the enemy is gone, and not before. Drive them off, or wait them out.', `See ${link('homeguard')}.`],
    { tab: 'soldiers' },
  ],
  [
    'safe',
    'Soldiers keep them safe',
    /^Soldiers keep them safe/,
    () => [
      'A fair number of soldiers at home for the size of the town. It disappears when the whole army marches out, which is one more reason to leave some behind.',
    ],
    { tab: 'soldiers' },
  ],
  [
    'grief',
    'Mourning the dead',
    /^Mourning/,
    () => [`It follows every bloody day, and fades by itself. A ${link('b_chapel', 'chapel')} helps. So does winning with fewer dead.`],
    { build: 'chapel' },
  ],
  [
    'joy',
    'Good days',
    /^(Good days|The great feast|A good evening|You forgave|The healers|Kind words|Your gifts|A child was born|The dog at the gate)/,
    () => ['Something nice happened: a feast, a gift, a kind answer. It fades within days, so save such things for when they are needed.'],
    null,
  ],
  [
    'hard',
    'Ruled hard',
    /^(Ruled hard|Afraid of your soldiers)/,
    () => [`They pay more and hate you for it. Soldiers in the village keep the lid on, until they march away. See ${link('ruling')}.`],
    null,
  ],
  [
    'local',
    'One of their own in charge',
    /^One of their own/,
    () => [`The gentle way to hold a village: less gold, less trouble. See ${link('ruling')}.`],
    null,
  ],
  ['paid', 'You paid them well', /^You paid them well/, () => [`Gifts bought you a quiet village. It costs once. See ${link('ruling')}.`], null],
  [
    'waiting',
    'Waiting to hear how you will rule',
    /^Waiting to hear/,
    () => ['A place you have just taken waits for a word from you. Any answer is better than none.'],
    null,
  ],
];
for (const [id, title, , words, show] of MOODS)
  page('why', 'm_' + id, {
    title,
    pic: show?.build ? { build: show.build } : { icon: id === 'cold' ? 'winter' : 'heart' },
    also: 'mood reason',
    words,
    show,
    now: (c) => {
      const r = MOODS.find((m) => m[0] === id)[2],
        w = (home(c).why || []).filter((x) => r.test(x.text));
      return w.length ? `At home now: ${w.map((x) => `${x.text} ${sign(x.n)}`).join(', ')}.` : '';
    },
  });
export const mood_page = (text) => {
  const m = MOODS.find((m) => m[2].test(text));
  return m ? 'm_' + m[0] : 'mood';
};

// ================================================================ walls
chapter('learn', 'Learning and great works', 'book', 'New inventions, and the buildings people will talk about forever');
page('learn', 'research', {
  title: 'What your scholars study',
  pic: { build: 'scriptorium' },
  also: 'research invention tree technology science scholars book age learning',
  words: () => [
    `Press R, or click the small book on the left. The sheet shows ${AGES[0].techs.length} inventions in ${AGES[0].lines.length} lines, the simple ones on the left. Click one and your scholars begin. If something must come before it, they study that first.`,
    `Up to ${ROW} more wait in line, so you can choose once and forget about it for days. What you have learned stays learned, even when you change your mind halfway.`,
    `Rest the pointer on an invention to read what it would do for you, in the numbers of your own kingdom. You cannot have everything soon, so begin with what hurts most.`,
    'At the end of the sheet stands a shut door. Behind it lies the age of gunpowder, which is not in the game yet.',
  ],
  facts: () => AGES[0].lines.map(([l, n]) => [n, some(AGES[0].techs.filter((x) => x.line === l).length, 'invention')]),
  now: (c) => {
    const R = c.research,
      n = R.done.length;
    return `You know ${some(n, 'invention')}.${R.now ? ` Your scholars study ${TECH[R.now].name.toLowerCase()}.` : ' Your scholars wait for your word.'}`;
  },
});
page('learn', 'learning', {
  title: 'Where learning comes from',
  pic: { build: 'scriptorium', level: 3 },
  also: 'learning scriptorium chapel school copy house faster scribes',
  words: () => [
    `A ${link('b_scriptorium', 'scriptorium')} is the heart of it: its scribes bring most of your learning, and more when you improve it. A second one in the same town finds fewer people who can read, so put the next one in a castle you have taken.`,
    `Every ${link('b_chapel', 'chapel')} adds a little, in villages too. While enemies stand around a place, it learns slowly.`,
    `Some inventions help with the others: spectacles, the university and printing. And in a castle you take, you find one thing its lord knew and you did not.`,
  ],
  facts: () => [
    ['One scriptorium, a day', T.scriptorium ? String(D.HOUSE.scriptorium.help.match(/\d+/)?.[0] || '') : ''],
    ['With spectacles, times', ART.glasses.rate],
    ['University, each great place', ART.university.each],
  ],
  now: (c) => {
    const L = [];
    learning(c, L);
    return `You learn ${t1(learn_rate(c))} a day. ${L.slice(0, 4)
      .map((x) => `${x.text}: ${t1(x.n)}`)
      .join('. ')}.`;
  },
  show: { build: 'scriptorium' },
});
page('learn', 'ahead', {
  title: 'What the lords know',
  pic: { icon: 'crownlord' },
  also: 'rivals ahead lords learn',
  words: () => [
    'The other lords learn as well, each in his own order. Whoever knows the longbow or plate armor sends better soldiers, and you meet them on the field.',
    `The sheet of inventions shows at the bottom who knows most. Once you have paper, every invention costs you ${ART.paper.cheap} percent less learning.`,
  ],
  now: (c) =>
    `Now: ${standings(c)
      .slice(0, 4)
      .map((l) => `${l.name} ${l.n}`)
      .join(', ')}.`,
});
page('learn', 'wonders', {
  title: 'The great works',
  pic: { build: 'cathedral', level: 9 },
  also: 'wonder cathedral tower arena library palace harbor great work monument',
  words: () => [
    `There are ${WORKS.length} great works, and each can stand only once in the whole land. Every one gives something that no other building gives. You find them under the Great works button, on the sheet of inventions.`,
    `First learn what the builders need, then choose the ground, at home or at a castle of yours. After that you need do nothing: carts bring stone, wood and gold from all your places, and up to ${WHANDS} people of the town work there. They always leave a little in the storehouse for you.`,
    'If you need everything for a war, let the builders rest, and tell them to go on afterwards. You can build only one at a time.',
    `When about ${pc(ENVY.at)} percent is built, a lord who does not love you may grow envious. You are told, and at least a day later he may march. A gift, a truce or a good wall calms him.`,
    'A storm damages the work, and masons mend it. Whoever takes the place owns the work and what it gives, and that is true for you as well.',
  ],
  facts: () => WORKS.map((k) => [WONDERS[k].name, `${WONDERS[k].why}, about ${WONDERS[k].days} days`]),
  now: (c) => {
    const W = at_work(c),
      n = c.wonders.filter((w) => w.done && owner_of(c, w) === 'you').length;
    return W ? `Your ${WONDERS[W.kind].name}: ${Math.floor(W.p * 100)} of ${100} built.` : n ? `You own ${n}.` : 'You have none yet.';
  },
});
for (const k of WORKS)
  page('learn', 'w_' + k, {
    title: WONDERS[k].name,
    pic: { build: k, level: 9 },
    also: 'great work wonder',
    words: () => [
      WONDERS[k].gives,
      WONDERS[k].line,
      `Your builders must know ${join(WONDERS[k].needs.map((n) => TECH[n].name.toLowerCase()))}. Read how it is built under ${link('wonders')}.`,
    ],
    facts: () => [
      ['In all', pay(WONDERS[k].whole)],
      ['To begin', pay(WONDERS[k].cost)],
      ['With all hands', some(WONDERS[k].days, 'day')],
      ['Ground it needs', `${WONDERS[k].w} by ${WONDERS[k].d} tiles`],
    ],
    now: (c) => {
      const W = c.wonders.find((w) => w.kind === k);
      return W ? `It ${W.done ? 'stands' : 'is being built'} at ${c.places.get(W.place).name}.` : 'Nobody has built it yet.';
    },
  });

chapter('walls', 'Walls and towers', 'wall', 'How to be somewhere nobody wants to attack');
page('walls', 'wall', {
  title: 'Building a wall',
  pic: { wall: 'stone', top: 'battlements' },
  also: 'wall ring corner stone wood',
  words: () => [
    'Choose Walls, click where it begins, and click again at every corner. Leave more room inside than you need today, because towns grow and walls do not.',
    'In a fight you watch, it decides where they come. In every fight, watched or not, it makes your soldiers count for more, by its height and thickness and not by its length.',
    `Begin with wood if you are in a hurry. Click a piece later and turn it into stone. And leave a ${link('gate', 'gate')}.`,
  ],
  facts: () => Object.values(D.WALL).map((w) => [w.name, `${pay(w.cost)} for a tile, strength ${w.hp}`]),
  show: { tab: 'walls' },
  now: (c) => {
    const w = wall_tiles(c, home(c));
    return w.len ? `You have ${w.len} tiles of wall and ${some(w.towers, 'tower')}.` : 'You have no wall yet.';
  },
});
page('walls', 'height', {
  title: 'How high?',
  pic: { wall: 'stone', top: 'plain' },
  also: 'height low normal high ladder',
  words: () => [
    `A ladder climbs ${E.ladder.climb} high, a long ladder ${E.long_ladder.climb}, a siege tower ${E.tower.climb}. A ${D.WALL_H.high.name.toLowerCase()} wall laughs at the first and still fears the others.`,
    'High walls cost more for every tile. Make the side they come from high, and the rest normal.',
  ],
  facts: () => Object.values(D.WALL_H).map((w) => [w.name, `${w.h} high, ${pc(w.mul)}% of the price`]),
  show: { tab: 'walls' },
});
page('walls', 'tops', {
  title: 'The top of a wall',
  pic: { wall: 'stone', top: 'roofed' },
  also: 'battlements roofed cover plain',
  words: () => [
    'A bare wall is a shelf with your archers on it. Battlements hide much of each man for a little more stone, and are nearly always worth it.',
    'A roofed walk protects best but burns. Good against bowmen, bad against fire.',
  ],
  facts: () => Object.values(D.TOP).map((t) => [t.name, `stops ${pc(t.cover)}% of arrows${t.burns ? ', burns' : ''}`]),
  show: { tab: 'walls' },
});
page('walls', 'gate', {
  title: 'Gates',
  pic: { gate: 'plain' },
  also: 'gate door drawbridge twin',
  words: () => [
    'Your own people pass, enemies do not. It is also the weakest spot of any wall, so it is where the ram will go.',
    'That is useful: you know where to put the oil, the traps and the best soldiers. A twin gate is worth its price on the side where they come.',
    `A drawbridge needs a moat no wider than ${D.BRIDGE_REACH} tiles in front of it.`,
  ],
  facts: () => Object.values(D.GATE).map((g) => [g.name, `${pay(g.cost)}; strength ${g.hp}, ${some(g.places, 'archer')}`]),
  show: { tab: 'gates' },
});
page('walls', 'closed', {
  title: 'A closed ring',
  pic: { gate: 'twin' },
  also: 'closed ring gap through inside outside raiders cart army way',
  words: () => [
    `A ring with no gap keeps everybody out. No army and no cart gets through a wall, not even yours. They use the ${link('gate', 'gates')} on their side.`,
    'A ring without a gate shuts your own people in too. You are told once. Build a gate, and they walk on.',
    'Enemies who cannot get in come to a gate and storm it, surround you or go home. Raiders burn and rob what lies outside, and leave your storehouse alone.',
    'Your gates stand open in peace. They shut when enemies are near.',
    'A very large city does not fit on one field of battle. You then fight for the side where they come, and nobody can walk around it.',
  ],
  show: { tab: 'gates' },
});
page('walls', 'towers', {
  title: 'Towers',
  pic: { tower: 'round' },
  also: 'tower archers height range',
  words: () => [
    `Archers on a tower see farther: every step of height adds ${D.HEIGHT_REACH} tiles to a shot. Set towers so that each can shoot along the wall to the next.`,
    `A few towers at the corners do more than many in the middle. Give each a ${link('arms', 'weapon')} or plain archers.`,
  ],
  facts: () => [['Heights', D.TOWER_H.join(', ')]],
  show: { tab: 'towers' },
});
const TW = {
  round: 'Rams and stones slide off it. Take it where you expect to be hit.',
  square: 'The cheapest way to put archers up high. Take it where nobody will ram you.',
  eight: 'Neither the strongest nor the roomiest, but good at both. Looks the best, too.',
  wide: 'A platform for a stone thrower, or for a crowd of archers. It cannot be built very high.',
};
for (const k in D.TOWER)
  page('walls', 't_' + k, {
    title: D.TOWER[k].name,
    pic: { tower: k },
    also: 'tower shape',
    words: () => [TW[k]],
    facts: () => [
      ['Price', `${pay(D.TOWER[k].cost)}, more when higher`],
      ['Strength', D.TOWER[k].hp],
      ['Archers', D.TOWER[k].places],
      ['Highest', D.TOWER[k].h_max],
      ['Harm from rams', `${pc(D.TOWER[k].blunt)}%`],
    ],
    show: { tab: 'towers' },
  });
page('walls', 'roofs', {
  title: 'Tower roofs',
  pic: { tower: 'round', roof: 'hoarding' },
  also: 'roof cone pyramid hoarding open',
  words: () => [
    'Open takes every weapon. A roof hides your archers but leaves no room for a stone thrower or a beacon.',
    'The wooden gallery is the best place an archer can stand, until somebody brings fire.',
  ],
  facts: () =>
    Object.values(D.ROOF).map((r) => [
      r.name,
      `${pay(r.cost)}; stops ${pc(r.cover)}% of arrows${r.places ? `, ${n_many(sign(r.places), 'archer')}` : ''}${r.burns ? ', burns' : ''}`,
    ]),
  show: { tab: 'towers' },
});
page('walls', 'arms', {
  title: 'Weapons on towers',
  pic: { tower: 'wide', arm: 'thrower' },
  also: 'giant crossbow thrower fire pots beacon ballista catapult',
  words: () => [
    'Begin with archers, they cost nothing extra. Add a giant crossbow when siege engines come: it goes through several men and kills crews. Fire pots belong beside the gate, where rams stand. A stone thrower is for crowds.',
    'Every weapon needs a few soldiers to work it. A weapon without a crew is a decoration.',
  ],
  facts: () =>
    Object.values(D.ARM).map((a) => [
      a.name,
      `${pay(a.cost)}${a.crew ? `; crew ${a.crew}` : ''}, reaches ${a.range}${a.dmg ? `, hurts for ${a.dmg}` : ''}`,
    ]),
  show: { tab: 'towers' },
});
page('walls', 'traps', {
  title: 'Traps',
  pic: { trap: 'spikes' },
  also: 'spikes pit tar oil stakes ditch trap',
  words: () => [
    'Put traps where your archers can reach. A man who stands still in spikes is a man who can be hit.',
    'Boiling oil over a gate is the best of them, because everybody ends up at the gate. Stakes are only for horses. Fire does not burn in the rain.',
  ],
  facts: () => Object.getOwnPropertyNames(D.TRAP).map((k) => [D.TRAP[k].name, `${pay(D.TRAP[k].cost)}; hurts for ${D.TRAP[k].dmg}`]),
  show: { tab: 'ground' },
});
page('walls', 'moat', {
  title: 'Moat and marsh',
  pic: { icon: 'moat' },
  also: 'moat marsh water ditch ground',
  words: () => [
    `A moat stops everybody until diggers have filled it, which they do under your arrows. You pay ${pay(D.PAINT.moat.cost)} for each tile. Marsh only slows them, for ${pay(D.PAINT.marsh.cost)}.`,
    'Marsh in front of a wall, in reach of the towers, is the cheapest good defense there is.',
    'Both help in fights you watch. In fights you only hear about, the wall is what counts.',
  ],
  show: { tab: 'ground' },
});
page('walls', 'keep', {
  title: 'Your keep',
  pic: { keep: 2 },
  also: 'great keep royal keep upgrade',
  words: () => [
    'The heart of it all, and the last door. A greater keep is stronger and taller and has beds for more soldiers.',
    'It takes a great deal of stone. Do it when the walls stand and the storehouse is full, not instead of a wall.',
  ],
  facts: () => D.KEEP.stages.map((k) => [k.name, `${pay(k.cost)}; strength ${k.hp}, ${n_many(k.room, 'bed')}`]),
  show: { place: 1 },
});
page('walls', 'mending', {
  title: 'Mending',
  pic: { build: 'yard' },
  also: 'repair damage mason mend',
  words: () => [
    `After a fight, press Mend the walls on your home's sheet. Masons take the most needed piece first and pay with your stone and wood.`,
    `More ${link('u_mason', 'masons')} are faster, and a ${link('b_yard', "mason's yard")} saves ${pc(H.yard.mend)} percent of the price.`,
  ],
  show: { place: 1 },
});

// ================================================================ soldiers
chapter('men', 'Soldiers', 'swords', 'Who is good against whom');
page('men', 'soldiers', {
  title: 'Raising soldiers',
  pic: { unit: 'spear' },
  also: 'recruit army raise wage pay beds',
  words: () => [
    'Every soldier is one of your people. He eats, he wants his pay each day, and he no longer works. So an army is paid for by a city, and never the other way around.',
    `A good start is as many archers as spearmen. The archers do the harm, the spearmen make sure they can. Add ${link('u_swords', 'swordsmen')} when there is iron.`,
    `They need beds: in your keep, in ${link('b_barracks', 'barracks')}, and a few in every village. If too many are of one kind, that kind gets more expensive.`,
  ],
  show: { tab: 'soldiers' },
  now: (c) => `You have ${some(c.soldiers(), 'soldier')} and ${Math.max(0, Math.round(c.room_left()))} free beds.`,
});
const S = {
  archer: [
    'The backbone of every defense. On a wall or a tower archers win fights nobody else could, and in the open they need somebody to stand in front of them.',
    'As many as all the others together, more if you mean to stay behind walls. Keep horses away from them.',
  ],
  spear: [
    'Cheap, steady, and good against horses. Spearmen hold the wall and push ladders away.',
    'Always have as many as archers. Do not expect them to beat swordsmen.',
  ],
  swords: [
    'The best on foot. They close gaps, hold the door, and get through armor that turns arrows.',
    'Worth their iron as soon as you attack others. Against a crowd of spears on open ground they are your best answer.',
  ],
  knight: [
    'One knight is worth several men on foot, and he costs like it. A charge into archers or tired foot soldiers decides a fight.',
    'Never ride into spears, pikes or stakes. Horses are of little use against a wall.',
  ],
  mason: ['Does not fight. Mends walls after a storm, and shores them up during one.', 'A few are enough. More when you have a lot of wall.'],
  crew: [
    'Builds and pushes rams, ladders and throwers. Without them engines come together slowly and nobody works them.',
    'A handful, just before you march on a castle.',
  ],
  crossbow: [
    'A bolt goes through armor. Slow to load, helpless when somebody reaches him.',
    'Raise a few when armored men come for you, and put them on a wall.',
  ],
  pike: [
    'Stops any horse and keeps swords at a distance. Slow to turn, and arrows find him easily.',
    'For the lord who loves his horses. Useless against bowmen.',
  ],
  rider: [
    'The fastest in the land. Rides down archers in the open, catches anyone who runs, and is home before anybody asks.',
    'For robbers, carts and archers. Not for walls, not for pikes.',
  ],
  scout: [
    'Sees far and finds men who hide. With a scout in camp, no ambush and no night raid finds you asleep.',
    'At least one in every army that goes far. He pays for himself the first time.',
  ],
  sapper: [
    'Digs under walls, hacks through gates, fills moats, and burns engines. Hardly fights.',
    'Bring a few to a castle with a moat or a thick gate, and let others protect them.',
  ],
  bowman: ["The lords' archer. Does not shoot quite as far as yours.", 'Battlements and your own archers up high deal with him.'],
  footman: ["The lords' foot soldier: spear, shield, and a ladder on his shoulder.", 'Push the ladders away and shoot him on the way in.'],
  armoured: [
    'Slow, and arrows bounce off. He needs swords, bolts, oil or a marsh.',
    'If you see many of them, raise swordsmen and crossbowmen, not more archers.',
  ],
  raider: [
    'An axe and little else. Quick, brave until it hurts, and bad for wooden walls.',
    'Archers behind any wall beat raiders. Behind a stone wall they do it without losses.',
  ],
};
for (const k of [...W.kinds, 'raider', 'bowman', 'footman', 'armoured'])
  page('men', 'u_' + k, {
    title: U[k]?.name || 'Knight',
    pic: { unit: k },
    also: `soldier unit ${plural(k)} ${W.kinds.includes(k) ? '' : 'enemy lord'}`,
    words: () => S[k],
    facts: () => {
      const u = U[k],
        o = [];
      if (C.raise[k]) o.push(['Price', pay(C.raise[k])], ['Pay', `${C.wage[k]} gold a day`], ['Ready in', mins(C.raise_time[k])]);
      if (u) {
        o.push(['Health', u.hp], [u.range ? 'An arrow hurts for' : 'A blow hurts for', `${u.dmg}, every ${n_many(u.every, 'second')}`]);
        if (u.range) o.push(['Shoots', some(u.range, 'tile')]);
        o.push(['Armor stops', `${pc(u.armour)}%`], ['Walks, runs', `${u.speed}, ${u.run} tiles a second`]);
      }
      return o;
    },
    show: W.kinds.includes(k) ? { raise: k } : null,
    now: (c) => {
      if (!W.kinds.includes(k)) return '';
      const n = home(c).garrison[k] || 0;
      return n ? `${n} at home.` : 'None at home.';
    },
  });
page('men', 'ranks', {
  title: 'Old soldiers',
  pic: { icon: 'rank' },
  also: 'veteran rank experience famous seasoned',
  words: () => [
    `Anyone who survives a fight learns something. From ${W.rank.names[1].toLowerCase()} to ${W.rank.names[3].toLowerCase()} each step adds ${pc(W.rank.harm)} percent harm, ${pc(W.rank.health)} percent health, and steadier nerves.`,
    'New men water a group down. So do not throw veterans at a gate that hunger would open for you.',
    'The best of them get a name of their own. You will remember it.',
  ],
  facts: () => W.rank.names.map((n, i) => [n, i ? `from ${W.rank.from[i]} points per soldier` : 'everybody begins here']),
});
page('men', 'gear', {
  title: 'Better weapons and armor',
  pic: { build: 'smithy' },
  also: 'smithy upgrade weapons armor',
  words: () => [
    `Click your ${link('b_smithy', 'smithy')}. Each step of weapons adds ${pc(W.gear.weapon.harm)} percent harm, each step of armor ${pc(W.gear.armour.health)} percent health, for everybody who rests there.`,
    'It is expensive for a handful of men and cheap for an army.',
  ],
  facts: () =>
    ['weapon', 'armour'].flatMap((k) =>
      GEAR[k].map((g, i) => g && [W.gear[k].names[i], `${g.iron} iron, ${g.gold} gold, ${mins(g.time)}`]).filter(Boolean),
    ),
  show: { build: 'smithy' },
});
page('men', 'heroes', {
  title: 'Ysolt, Bram and Wren',
  pic: { icon: 'ysolt' },
  also: 'hero leader captain builder scout ysolt bram wren',
  words: () => [
    'Friends of your house. Each can lead an army, or stay and look after a place.',
    'Ysolt is the captain: soldiers near her hold their nerve. Send her where it will be hard. Bram is the builder: engines and walls are built faster with him, so take him to castles. Wren is the scout: she sees armies from far away, and leads attacks at night.',
    'They can be wounded, and they can die. Then they are gone.',
  ],
  now: (c) =>
    [...c.heroes.values()]
      .map((x) => `${x.name}: ${x.dead ? 'dead' : x.hurt ? 'wounded' : x.army ? 'with an army' : 'at ' + (c.places.get(x.place)?.name || 'home')}`)
      .join('. ') + '.',
});

// ================================================================ war
chapter('war', 'War', 'shield', 'Marching, fighting, taking and holding');
page('war', 'homeguard', {
  title: 'When they come for you',
  pic: { gate: 'twin' },
  also: 'defend defense attack siege enemy raid',
  words: () => [
    'You are warned when an army comes for one of your places. Call your own army home, get behind the gate to close it, and raise whoever there is time for.',
    `Soldiers behind a wall are worth far more than in front of it. Unless you are clearly stronger, let them come.`,
    'If you are surrounded and strong, ride out. If you are surrounded and fed, wait: their bread runs out too.',
  ],
  show: { why: 'strength' },
  now: (c) => `Your home is worth ${Math.round(c.strength_at(home(c)))} in a fight now.`,
});
page('war', 'watch', {
  title: 'The watch on the walls',
  pic: { unit: 'archer' },
  also: 'guard archers walls patrol shoot barracks towers bows',
  words: () => [
    `Your soldiers find their places by themselves. In peace ${pc(WATCH.bows)} percent of the archers and ${pc(WATCH.poles)} percent of the spearmen stand on the walls, towers and gates. The others rest in the barracks and the yard.`,
    `When an enemy is in sight, every archer and ${pc(WATCH.foot)} percent of the others rush to the walls. You need not give an order.`,
    `Whoever comes within bowshot of a wall is shot at: about ${WATCH_FACT.bow} tiles from a wall, more from a high tower, less at night, in rain and in mist. Stone throwers and giant crossbows on towers shoot too. It wears an army down, by ${pc(WATCH.share)} percent at most. It does not win the fight for you.`,
    'Lords do the same. If your army stands too near the castle of an enemy, it is shot at and steps back out of reach.',
  ],
  now: (c) => watch_words(c, home(c)),
});
page('war', 'levy', {
  title: 'Townspeople with spears',
  pic: { build: 'bell' },
  also: 'levy militia people fight bell',
  words: () => [
    `When your home is stormed, some of your people take up spears beside the soldiers, more of them if they like you. An ${link('b_bell', 'alarm bell')} calls even more.`,
    'They are not soldiers, and they are your farmers. Every one who falls is missed at harvest.',
  ],
  now: (c) => {
    const n = c.levy_of(home(c));
    return n ? `${n} would stand up today.` : '';
  },
});
page('war', 'march', {
  title: 'Sending an army',
  pic: { icon: 'flag' },
  also: 'army march send order camp',
  words: () => [
    'Open Soldiers, press Send an army out, and choose who goes. You can pick where right away: the nearest places are listed. With the army chosen, right-click a place that is not yours and they go and take it. Right-click the land and they only march there. Tab goes from army to army, Shift Tab back. It works on the map too.',
    'If the odds are bad, or you would break a truce, you are asked first. Camp beside it and Surround are always there in the panel of the army.',
    `When a place is taken, some of the men stay to hold it: ${HOLDS.village} in a village, ${HOLDS.castle} in a castle or an old fort, ${HOLDS.site} at a camp, but never more than ${pc(HOLDS.share)} percent of the army. The rest wait for you, and their panel always says why they stand still.`,
    'Leave enough at home. Lords notice empty walls sooner than you do.',
  ],
  show: { tab: 'soldiers' },
});
page('war', 'supply', {
  title: 'Bread on the road',
  pic: { icon: 'cart' },
  also: 'supply food army carts hungry road',
  words: () => [
    `An army carries food for 4 to ${BAG} days, as much as its way needs. Within ${REACH} tiles of your home or a castle with food, carts bring more. Beyond that it eats what it carries.`,
    `Hungry soldiers walk up to ${pc(W.supply.speed)} percent slower, hit ${pc(W.supply.harm)} percent weaker and lose heart. At nothing left, they leave.`,
    'That bread comes out of your one storehouse, so an army eats from the same table as your towns.',
    'An enemy on the road behind you cuts the bread off. Put a guard or a patrol there, or do it to him first.',
  ],
  now: (c) => {
    const a = [...c.armies.values()].filter((x) => x.owner === 'you');
    return a.map((x) => `${x.name}: food for ${t1(x.food)} days.`).join(' ');
  },
});
page('war', 'fight', {
  title: 'In a fight',
  pic: { unit: 'swords' },
  also: 'battle orders control groups click',
  words: () => [
    'Your men are chosen when it begins. Right-click the ground to send them there, right-click an enemy to attack. Drag a box to choose some, or press the number on their card.',
    'Space stops the clock, and you can still give orders. Use it. Nobody gives you a prize for being quick.',
    'Simple things win most fights: keep archers behind others, hit from the side, and do not chase those who run unless you have horses.',
    'Or do nothing. Soldiers know their trade and fight on their own.',
  ],
});
page('war', 'forms', {
  title: 'Shapes',
  pic: { icon: 'wedge' },
  also: 'formation line wedge shield wall loose',
  words: () => [
    `Changing formation takes ${some(W.form.time, 'second')}, and they are clumsy while they do it. So decide before you meet.`,
    `Under arrows: ${link('s_shields', 'shield wall')} or ${link('s_loose', 'loose')}. To break a line: ${link('s_wedge', 'wedge')}. If you do not know: ${link('s_line', 'line')}.`,
  ],
});
const SH = {
  line: ['The plain one, good at nothing and bad at nothing. Archers stay in it nearly always.'],
  wedge: [
    'A point that goes through lines and shield walls. Its sides are open, so do not use it when others can come around.',
    'Swordsmen in a wedge against a shield wall is the best trade in the book.',
  ],
  shields: [
    'Slow, and blocks most arrows from the front. Walk your spearmen in it up to archers, or hold a road with it.',
    'It breaks when a wedge hits it, or anybody from the side.',
  ],
  loose: [
    'Wide gaps, so arrows and stones find air. Weak when it comes to blows, and horses ride straight through.',
    'For crossing open ground under fire. Close up before you arrive.',
  ],
};
for (const k of Object.keys(SH))
  page('war', 's_' + k, {
    title: W.form[k].name,
    pic: { icon: { line: 'line', wedge: 'wedge', shields: 'shields', loose: 'spread' }[k] },
    also: 'formation shape',
    words: () => SH[k],
    facts: () => {
      const f = W.form[k];
      return [
        ['Speed', `${pc(f.speed)}%`],
        ['Harm from arrows', `${pc(f.arrow)}%`],
        ['Harm from blows', `${pc(f.blow)}%`],
        ['Harm from the side', `${pc(f.side)}%`],
        ['Harm it does', `${pc(f.harm)}%`],
      ];
    },
  });
page('war', 'tricks', {
  title: 'Ambush, raid, patrol',
  pic: { icon: 'moon' },
  also: 'ambush night raid patrol guard hide woods',
  words: () => [
    'In a wood, an army can hide. Whoever walks past is struck before he has formed a line. Lords do it too, unless you have a scout.',
    `A night raid burns tents and food. It works best when nobody there keeps watch. Struck asleep, men take ${t1(W.raid.struck)} times the harm for the first moments.`,
    'A patrol walks between points you click and chases off whoever is weaker. It is the way to keep a road open.',
  ],
});
page('war', 'storm', {
  title: 'Storm or surround',
  pic: { engine: 'ram' },
  also: 'siege castle attack assault surround starve',
  words: () => [
    'A village falls to a simple assault. A castle asks for more. You have a choice.',
    `Storm it when you are clearly stronger and have ${link('engines', 'engines')}. It is quick and bloody.`,
    'Surround it when you have time and bread. Nothing goes in, their food runs down, and hunger opens gates that rams cannot. Make sure nobody comes up behind you.',
  ],
  show: null,
});
page('war', 'engines', {
  title: 'Siege engines',
  pic: { engine: 'tower' },
  also: 'ram ladder siege tower thrower shield engine',
  words: () => [
    'March to a castle, make camp, and build what the wall asks for. The place shows how high its walls are.',
    'A ram for the gate and a few ladders are enough for most. Ladders are cheap and reach normal walls. For high walls bring long ladders or a tower.',
    'Everything burns, so bring big shields and your own archers against theirs.',
  ],
});
const EN = {
  ram: 'Breaks gates, and walls if you let it. Everybody shoots at it. Bring a second if you can.',
  ladder: 'Cheap, quick, and enough for any wall of normal height. Bring several, because some will be pushed over.',
  long_ladder: 'For high walls. Needs more hands and falls just as easily. Look at the gate first: a ram is often the shorter way.',
  tower: 'Rolls up to the wall and drops a bridge on it. Slow and expensive, but the men in it arrive fresh and dry. A moat stops it.',
  thrower: 'Breaks walls from where arrows do not reach. Slow work. Good when you have time and they do not.',
  shield: 'A wall of planks for your archers to walk behind. Cheap, and it saves lives.',
};
for (const k in E)
  page('war', 'e_' + k, {
    title: E[k].name,
    pic: { engine: k },
    also: 'siege engine',
    words: () => [EN[k]],
    facts: () => [
      ['Price in camp', C.engine[k] ? `${C.engine[k].wood} wood` : 'nothing'],
      ['Built in', mins(C.engine[k]?.time || 0)],
      ['Crew', `${E[k].crew}, at least ${E[k].min_crew}`],
      ['Strength', E[k].hp],
      ...(E[k].climb ? [['Climbs', E[k].climb]] : []),
      ...(E[k].dmg ? [['Hurts walls for', `${E[k].dmg}, every ${E[k].every} seconds`]] : []),
    ],
  });
page('war', 'terms', {
  title: 'Talking at the gate',
  pic: { icon: 'terms' },
  also: 'terms surrender offer mercy pay',
  words: () => [
    'Before a gate you can offer terms. They listen when you are stronger, when they are hungry, and when no help is coming. The card shows each reason with its number.',
    'A castle won with words has whole walls and living people. It is the best way to take one, and the slowest.',
    'Keep your word and later gates open sooner.',
  ],
  facts: () => Object.values(OFFERS).map((o) => [o.name, o.help]),
});
page('war', 'prisoners', {
  title: 'Prisoners',
  pic: { icon: 'prisoners' },
  also: 'prisoner ransom release recruit',
  words: () => [
    'Sell them back for gold, take some of them into your own army, or let them go and be known for it.',
    'Gold when you are poor, soldiers when you have beds, mercy when that lord might still be a friend. Do not wait too long: they slip away.',
  ],
});
page('war', 'cutoff', {
  title: 'What a siege cuts off',
  pic: { keep: 2 },
  also: 'siege surrounded cut off own storehouse share hunger',
  words: () => [
    'When enemies surround a place of yours, no cart gets in or out. It takes a share of the storehouse with it and lives on that, and the rest of you live on what is left.',
    'So a full storehouse at the first alarm is worth a wall. While it is cut off, the top of the screen shows its own small store when you look at it. What it needs to build or to raise soldiers must come from there.',
    'A village that is surrounded cannot work its fields, so all its people eat from that share. Drive the enemy off, and what is left goes back into the shared storehouse.',
  ],
  now: (c) => {
    const n = c.mine().filter((p) => p.siege);
    return n.length ? `${join(n.map((p) => p.name))}: cut off now.` : 'Nothing of yours is cut off now.';
  },
});
page('war', 'ruling', {
  title: 'Holding what you take',
  pic: { build: 'house' },
  also: 'rule village hard buy local revolt',
  words: () => [
    'A place you take asks how you will rule it. Hard: more gold, hatred, and one day a revolt. Win them over: gold now, peace from the first day. Leave it to a local: less gold for you, and he may turn one day.',
    'With gold in the chest, win them over. Without it, leave it to a local. Hard is for a place you do not mean to keep.',
    `From that day it is yours like home: it shares your ${link('treasury', 'store')}, and you can build there. Leave a few soldiers. Empty villages change hands.`,
  ],
  now: (c) => {
    const n = c.mine('village').length;
    return n ? `${some(n, 'village')} ${n === 1 ? 'flies' : 'fly'} your banner.` : 'You hold no village yet.';
  },
});

// ================================================================ the land
chapter('land', 'The land and its lords', 'crownlord', 'Who lives out there, and what they want');
page('land', 'villages', {
  title: 'Villages',
  pic: { build: 'farm' },
  also: 'village join gift trust take',
  words: () => [
    'Each sends you some of what it makes, food or wood or stone or gold, and a few beds for soldiers. Some have no lord. Those are your first prizes.',
    'Take one with soldiers, or bring gifts until they trust you and join. Gifts take longer, nobody dies, and they are content from the first day.',
    `Once it is yours you can ${link('buildvillage', 'build there')}, and what it makes goes into your one storehouse.`,
    'Drive off robbers nearby and they will like you for nothing.',
  ],
  show: null,
});
page('land', 'buildvillage', {
  title: 'Building in your villages',
  pic: { build: 'house' },
  also: 'build village upgrade grow homes work tax barracks soldiers walls',
  words: () => [
    `Go to a village of yours and build, as at home. You pay from your one storehouse. There is room for ${R.village.buildings} buildings of yours, up to ${R.village.reach} tiles from the middle. Walls, towers and gates do not count.`,
    `The first ${VILLAGE} people live off the village itself, as they always did. Whoever comes after them needs homes and work, eats from your storehouse and pays your ${link('tax')}, like people in a town. So build houses and workplaces together.`,
    `With a ${link('b_barracks', 'barracks')} you can raise soldiers there. A ${link('b_smithy', 'smithy')}, a ${link('b_stable', 'stable')} and a keep belong to a city or a castle.`,
    `A rich village draws eyes. Lords would rather take a full barn than an empty one, so guard what you build up. A wall helps only when the ring is closed.`,
  ],
  now: (c) =>
    c
      .mine('village')
      .map((p) => `${p.name}: ${built(c, p)} of ${R.village.buildings} buildings.`)
      .join(' '),
});
page('land', 'camps', {
  title: 'Guarded camps',
  pic: { build: 'watchtower' },
  also: 'camp site guarded fortify barracks watchtower wall gap',
  words: () => [
    `Forest, hills, mine and fields can be made safe. Build a ${link('b_barracks', 'barracks')} there first: it becomes the heart of the camp. Then add a watchtower, a well, a storehouse, walls, towers, gates and traps.`,
    `There is room for ${R.site.buildings} buildings, up to ${R.site.reach} tiles from the middle. Nobody lives there, so soldiers must come from another place. With too few of them the work goes slowly.`,
    'Close the ring. While somebody can still walk in, the walls of a camp or a village count for nothing, and your soldiers fight in front of the hall. The place tells you when its walls have a gap.',
  ],
  now: (c) =>
    c
      .mine('site')
      .map((p) => `${p.name}: ${built(c, p)} of ${R.site.buildings} buildings.`)
      .join(' '),
});
page('land', 'own', {
  title: 'Everything you own',
  pic: { icon: 'stats' },
  also: 'list places realm overview trouble all',
  words: () => [
    'Press Z, or the button beside the name of the place at the top. You see your one storehouse, what it gains or loses in a day, and a line for every place.',
    'Places with trouble stand first, with the reason in plain words. Click a name and you are there.',
  ],
  show: null,
  now: (c) => `You hold ${some(c.mine().length, 'place')}.`,
});
page('land', 'sites', {
  title: 'Forest, hills, mine and fields',
  pic: { build: 'mine' },
  also: 'site resource great forest stone hills red pits long acres',
  words: () => [
    'Places where nobody lives, rich in one thing. Whoever leaves a few soldiers there gets it, by cart.',
    `You can also turn one into a ${link('camps', 'guarded camp')}, with walls of its own.`,
    'Take the one you lack. The mine is worth most to a town without ore. Carts can be robbed, so keep the road quiet.',
  ],
});
page('land', 'ruin', {
  title: 'The old fort',
  pic: { tower: 'square' },
  also: 'ruin fort',
  words: () => [
    "Nobody holds it, and its walls can stand again. It makes a good second base on the way to somebody else's castle.",
    'Lords want it too, so leave soldiers there or leave it alone.',
  ],
});
page('land', 'robbers', {
  title: 'Robbers',
  pic: { unit: 'raider' },
  also: 'robbers bandits carts road',
  words: () => [
    `Your places share one ${link('treasury', 'store')}, but what a village or a camp makes by itself still comes home by cart. Until a cart leaves, it lies in their yard.`,
    'Robbers camp beside a road and take what those carts carry. They do not go away for a long time, unless you drive them off.',
    'Send a good part of your soldiers with a hero. It is safe practice, there is gold in their camp, and villages nearby will thank you.',
  ],
});
page('land', 'lords', {
  title: 'What the lords think of you',
  pic: { icon: 'crownlord' },
  also: 'diplomacy feeling friend enemy war truce peace gift threat',
  words: () => [
    'Press L. Each lord has a feeling about you, and every reason stands beside it. They remember gifts, insults, kept words and broken ones.',
    'You cannot be friends with all of them. Choose whom to keep warm with gifts, and prepare for the one who is always hungry.',
    'The bigger you get, the less they like it. A truce buys days, and days are what a builder needs.',
  ],
  show: { lords: 1 },
  now: (c) =>
    [...c.lords.values()]
      .filter((l) => l.alive)
      .map((l) => `${l.short} ${sign(l.feel)}`)
      .join(', ') + '.',
});
const LW = {
  fen: [
    'Slow to anger, and faithful. If you want one friend, make it her. A gift early in the game is remembered.',
    'Her home is hidden behind a marsh, so marching on her is slow and wet work. Leave her for last.',
  ],
  crag: [
    'He counts stones, coins and insults. He rarely attacks first, but when he comes his armor turns arrows.',
    'Swordsmen and crossbows for his armored men. Do not threaten him unless you mean it.',
  ],
  vale: [
    'Rich and generous, with knights. He respects those who fight well, even against him.',
    'Pikes, spears and stakes against his horses. His wealth makes his castle a fine prize.',
  ],
  ember: [
    'Greedy, quick, and his truce is only as long as his patience. He is likely to be your first enemy, whatever you do.',
    'His raiders hate stone walls. Build one on his side, beat him once, and he becomes careful.',
  ],
  mere: [
    'She lives from tolls and counts everything. Pay well and she is a calm neighbor, but a town surrounded earns her nothing, and she knows it.',
    'Her castle stands in water, so bring men who can fill a moat, or starve her out. In the open, bring as many archers as spears.',
  ],
  holt: [
    'Quiet, and quick to act when you leave a road unwatched. She is neither greedy nor very faithful.',
    'Her walls are wood and burn well. Her archers wait in the trees, so march with a scout, and bring horses for the open field.',
  ],
  tor: [
    'Proud and faithful. Few come over the passes, so he seldom comes down either. An insult stays with him.',
    'Few men, nearly all in mail: crossbows, with pikes before them. Take bread with you, for the way over the mountains is long.',
  ],
};
for (const id in LORDS)
  page('land', 'l_' + id, {
    title: LORDS[id].name,
    pic: { icon: 'crownlord' },
    also: 'lord enemy ' + LORDS[id].short,
    words: () => [LORDS[id].line, ...LW[id]],
    facts: () => [
      ['Greed', `${pc(LORDS[id].greed)} of ${pc(1)}`],
      ['Courage', `${pc(LORDS[id].courage)} of ${pc(1)}`],
      ['Pride', `${pc(LORDS[id].pride)} of ${pc(1)}`],
      ['Keeps their word'.replace('his', lady({ id }) ? 'her' : 'his'), `${pc(LORDS[id].trust)} of ${pc(1)}`],
      ['Soldiers', join(Object.keys(LORDS[id].mix).map(plural))],
    ],
    show: { lord: id },
    now: (c) => {
      const l = c.lords.get(id);
      return !l || c.full ? '' : !l.alive ? 'Rules nothing anymore.' : `Feels ${sign(l.feel)} about you${l.at_war ? ', and you are at war' : ''}.`;
    },
  });
page('land', 'learn', {
  title: 'The lords learn',
  pic: { icon: 'crownlord' },
  also: 'ai enemy adapt',
  words: () => [
    `From day ${LEARN} on they fight in new ways: other soldiers, night raids, ambushes, an army on your supply road. And they answer what you do. If you fill your walls with archers, expect armor.`,
    'So do not own only one kind of soldier, and keep a scout.',
  ],
});
page('land', 'share', {
  title: 'How much of the land is yours',
  pic: { icon: 'map' },
  also: 'share land power size victory',
  words: () => [
    'Castles weigh the most, by far. Then your home, then the old fort, villages and the rich sites.',
    'As your share grows, the lords grow nervous. When you hold much of it they stop quarreling with each other and start on you.',
  ],
  facts: () =>
    Object.keys(WEIGHT).map((k) => [
      { home: 'Your home', castle: 'A castle', village: 'A village', ruin: 'The old fort', site: 'A site' }[k],
      `weighs ${WEIGHT[k]}`,
    ]),
  now: (c) => `You hold ${pc(c.share)} percent now.`,
});
page('land', 'lastwar', {
  title: 'The last war',
  pic: { keep: 3 },
  also: 'league end final win war',
  words: () => [
    'When you hold a large part of the land, or when you have been rich and quiet for too long, the lords who are left swear to stop you together. You are told days before.',
    'Use those days. Fill the granary, bring the armies home, mend the walls, raise all the troops you can afford. They come in waves, and between the waves you can breathe and mend.',
    'Beat them and the land is yours. Or be quicker, and take all the castles before it comes to that.',
  ],
  now: (c) => (c.last_war ? 'It has come.' : ''),
});

// ---------------------------------------------------------------- finding pages
// ================================================================ people in charge
chapter('council', 'People in charge', 'men', 'Let others do the work, and say how');
page('council', 'council', {
  title: 'Your council',
  pic: { icon: 'men' },
  also: 'steward general treasurer scholar office delegate automatic help run',
  words: () => [
    'Press 0 to open it. Every office does one part of the work: the steward builds and feeds, the general looks after soldiers and walls, the treasurer after tax and trade.',
    'You give them goals, the most important first: food, people, an army, a place to take. All of them work on the first goal together, and what it does not need goes to the next. They pay for everything like you do, and never spend more than you allow.',
    'Under each goal you see who works on it, what stops them, and when it is done.',
    'You can still do anything yourself. They do not undo it, and they never tear down a building of yours. If you change one tax, the meals, the jobs of one trade or the walls of one place by hand, that one thing is yours until you give it back under Who runs what. If a limit you set long ago starves the city, the steward lifts it and tells you.',
    'They bring you only the big questions: a war, an empty chair, an empty chest. The small ones at the door they answer themselves, if you let them.',
  ],
  facts: () => Object.values(OFFICES).map((o) => [o.name, o.does]),
  now: (c) => {
    const L = seated(c);
    return L.length
      ? `Now in office: ${join(L.slice(0, 4).map((id) => `${sits(c, c.council.seat[id].who ?? c.council.seat[id], id)?.name || 'nobody'} (${office_title(c, id)})`))}.`
      : 'Nobody holds an office now. You do it all yourself.';
  },
});
page('council', 'holders', {
  title: 'Whom to choose',
  pic: { icon: 'crownlord' },
  also: 'skill loyalty manner governor candidate',
  words: () => [
    'Skill makes somebody quicker, and a good one wastes less of what he spends. It also shows in the choices.',
    'The manner matters too. A careful one keeps more back, a bold one marches sooner, a kind one taxes less, a greedy one more.',
    'They are real people of your city. They are glad when you choose them and hurt when you send them away, and somebody who feels badly treated works slowly and may ask for more. If one of them dies, you choose again.',
    'A governor builds in one place, and nobody else builds there. Where there is no governor the steward builds, and always in your home city. A place marked hands off is left to you.',
  ],
});
page('council', 'limits', {
  title: 'How much they may spend',
  pic: { icon: 'gold' },
  also: 'reserve limit budget spending',
  words: () => [
    '"A little" and "Half" are measured by the day: that part of the storehouse is theirs to use, and what they leave today they may use tomorrow.',
    '"All but" means they may use everything except a reserve of gold, wood and stone. You choose how large it is.',
  ],
  facts: () => [...Object.values(LIMITS).map((l) => [l[0], l[1]]), ['Reserves to choose from', SAVED.join(', ')]],
});
page('council', 'orders', {
  title: 'Standing orders',
  pic: { icon: 'flag' },
  also: 'keep archers rebuild robbers buy iron always',
  words: () => [
    'An order you put together from a few words, and that holds until you take it away: how many archers stand in a village, what is bought when it runs low, whether they ride out against robbers.',
    'A green dot means it is being kept. A red one comes with the reason, and the reason tells you what is missing. Somebody has to hold the office that carries it out.',
    'To take a place, add it to the goals. Everybody helps until the general is strong enough. Then he marches, and leaves a guard behind.',
  ],
  now: (c) => {
    const L = (c.council?.orders || []).filter((o) => !o.paused && !o.goal),
      b = L.find((o) => !is_kept(c, o).ok);
    return !L.length
      ? 'You have given none so far.'
      : b
        ? `Not kept now: ${sentence(c, b)} ${is_kept(c, b).why}`
        : 'All of your orders are being kept.';
  },
});
page('council', 'levels', {
  title: 'How hard the land is',
  pic: { icon: 'swords' },
  also: 'difficulty easy normal hard brutal',
  words: () => [
    'You choose it on the first screen, and you can change it later in the menu. It counts from that moment on.',
    'The lords play by the same rules as you on every level. What changes is listed in the menu, line by line, and nothing else does.',
  ],
  facts: () => Object.values(LEVELS).map((l) => [l.name, l.line]),
  now: (c) => `This land is ${LEVELS[c.level || 'normal'].name.toLowerCase()}.`,
});
page('council', 'endless', {
  title: 'After the victory',
  pic: { icon: 'crownlord' },
  also: 'endless play on score invasion claimant rebel hard winter',
  words: () => [
    'When the land is yours you can play on. Then the world beyond the borders wakes up: peoples who want your valley, somebody who says your chair is his, a lord who breaks his oath, a winter to be afraid of.',
    'Each one is announced days before, with a name, a banner, a number and a place. Each is stronger than the last, and each leaves something behind when you beat it.',
    'An invading army goes home when it has lost too many, or when it has stood before your walls for too long. What it took stays taken until you win it back.',
    'Years, beaten foes, places and people make your score. It ends when your home falls. Press 0, then How far you came, to see it all.',
  ],
  facts: () => [['The most men in one host', String(MOST)], ...Object.values(HOSTS).map((x) => [x.who[0], `${x.people}, ${x.from}`])],
  now: (c) => {
    const R = reign(c);
    return R ? `${R.score} points so far.${coming(c)[0] ? ` Coming: ${coming(c)[0].name}.` : ''}` : '';
  },
});

export const title_of = (id, P = PAGES) => P.get(id)?.title || '';
const plain = (s) => s.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, id, w) => w || title_of(id).toLowerCase());
export const text_of = (p) => p.words().map(plain).join(' ');
// what a sentence is made of: text and links
export function pieces(s, P = PAGES) {
  const out = [];
  let at = 0;
  for (const m of s.matchAll(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g)) {
    if (m.index > at) out.push({ text: s.slice(at, m.index) });
    out.push({ text: m[2] || title_of(m[1], P).toLowerCase(), to: m[1] });
    at = m.index + m[0].length;
  }
  if (at < s.length) out.push({ text: s.slice(at) });
  return out;
}
export function search(q, P = PAGES) {
  const w = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!w.length) return [];
  const out = [];
  for (const p of P.values()) {
    const t = p.title.toLowerCase(),
      a = (p.also || '').toLowerCase(),
      x = text_of(p).toLowerCase();
    let v = 0;
    for (const k of w) {
      const s = t === k ? 30 : t.startsWith(k) ? 14 : t.includes(k) ? 9 : a.split(/\s+/).some((y) => y.startsWith(k)) ? 5 : x.includes(k) ? 1 : 0;
      if (!s) {
        v = 0;
        break;
      }
      v += s;
    }
    if (v) out.push([v, p]);
  }
  return out.sort((a, b) => b[0] - a[0]).map((x) => x[1]);
}
// the page for a button (its data-n), a piece on the land, or a number
const BY = {
  problems: 'problems',
  'p-work': 'workers',
  'to-problems': 'problems',
  'to-workers': 'workers',
  study: 'research',
  slot: 'research',
  rate: 'learning',
  who: 'ahead',
  'works-great': 'wonders',
  'great-other': 'wonders',
  'p-builders': 'upgrades',
  works: 'upgrades',
  'stats-levels': 'upgrades',
  map: 'map',
  bigmap: 'map',
  'jump-list': 'map',
  place: 'work',
  goal: 'first',
  menu: 'keys',
  skip: 'time',
  pause: 'time',
  lords: 'lords',
  council: 'council',
  'ctab-people': 'council',
  'ctab-orders': 'orders',
  'ctab-did': 'council',
  'ctab-far': 'endless',
  level: 'levels',
  stats: 'keys',
  looks: 'keep',
  undo: 'undo',
  redo: 'undo',
  send: 'march',
  own: 'own',
  cart: 'treasury',
  'jump-own': 'own',
  'stats-places': 'own',
  'why-own': 'own',
  'build-here': 'buildvillage',
  gap: 'camps',
  half: 'camps',
  'room-left': 'buildvillage',
  'land-row': 'robbers',
  market: 'trade',
  mend: 'mending',
  'keep-sheet': 'keep',
  'tab-homes': 'homes',
  'tab-food': 'chains',
  'tab-work': 'g_wood',
  'tab-war': 'b_barracks',
  'tab-walls': 'wall',
  'tab-towers': 'towers',
  'tab-gates': 'gate',
  'tab-ground': 'moat',
  'tab-soldiers': 'soldiers',
  'tab-remove': 'undo',
  'num-people': 'people',
  'num-mood': 'mood',
  'num-homes': 'homes',
  'num-work': 'work',
  'num-soldiers': 'soldiers',
  'num-beds': 'b_barracks',
  'num-strength': 'homeguard',
  'why-homes': 'homes',
  'night-raid': 'tricks',
  surround: 'storm',
  storm: 'storm',
  terms: 'terms',
  'p-soldiers': 'soldiers',
  steward: 'steward',
};
export function page_for(n) {
  if (!n) return '';
  if (BY[n]) return BY[n];
  if (/^(jump|map|view)-/.test(n)) return 'map';
  const [a, ...r] = n.split('-'),
    b = r.join('-'),
    t = (id) => (PAGES.has(id) ? id : '');
  if (a === 'great') return t('w_' + b);
  if (a === 'num') return t('g_' + b);
  if (['homes', 'food', 'work', 'war'].includes(a)) return t('b_' + b);
  if (a === 'job') return t('b_' + r[0]) || 'work';
  if (a === 'raise') return t('u_' + r[0]);
  if (a === 'tax') return 'tax';
  if (a === 'rations') return 'rations';
  if (a === 'speed' || a === 'skip') return 'time';
  if (a === 'form') return t('s_' + b);
  if (a === 'gear') return 'gear';
  if (a === 'engine') return t('e_' + r[0]) || 'engines';
  if (a === 'rule') return 'ruling';
  if (a === 'prison') return 'prisoners';
  if (a === 'up' || a === 'q' || a === 'k') return 'upgrades';
  return '';
}
export function page_of_piece(q) {
  if (!q) return '';
  if (q.kind === 'keep') return 'keep';
  if (q.kind === 'wall') return 'wall';
  if (q.kind === 'tower') return PAGES.has('t_' + q.shape) ? 't_' + q.shape : 'towers';
  if (q.kind === 'gate') return 'gate';
  if (q.kind === 'trap') return 'traps';
  return PAGES.has('w_' + q.sub) ? 'w_' + q.sub : PAGES.has('b_' + q.sub) ? 'b_' + q.sub : '';
}
