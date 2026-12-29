// The Guide of the full game: eight chapters. The old valley keeps guide.js; the screen (ui/guide.js) asks book_of(c) which of the two it opens.
// RULE as in guide.js: never type a number, in digits or in letters, into a sentence. Write ${...} with a value of the rules. test/lessons.mjs looks for it.
//   page(chapter, id, { title, pic, words(), facts(), show, now(c), also, small })   small: found by search, links and F, but not in the list at the left
//   Other files may add pages with full_page(...), the same way. A sentence about something that is not in the game yet has no place here.
import { n_many } from './leaf.js';
import { Defs as D } from './defs.js';
import { AGE } from './ages/all.js';
import { TECH, best_research, learn_rate, QUEUE } from './research.js';
import { age_door, opened } from './ages.js';
import { seat } from './seat.js';
import { count, stands } from './city.js';
import { aims_now } from './aims.js';
import { problems } from './problems.js';
import { reach } from './hold.js';
import { JOBS8, MODES, PRESETS, rows_of } from './council/jobs.js';
import { DEALS, rel } from './power/relations.js';
import { at_war } from './power/wars.js';
import { MISSIONS, spy_places } from './power/spies.js';
import { STRATS } from './strategy.js';
import { POWERS } from './powers.js';
import { ROLES, UNITS, row_of } from './units.js';
import { SHIPS, SHIP_ROLES } from './ships.js';
import { WAYS } from './ways.js';
import { PLANES, SATS } from './air.js';
import { NUKE } from './nuke.js';
import { BLOCKS, ROLES as CITY_ROLES } from './districts.js';
import { KEYS, COMFORTS } from './goods_table.js';
import { DANGERS } from './danger.js';
import { CRISES } from './crisis.js';
import { ship_view } from './ship.js';
import { WONDERS } from './wonders.js';
import { TIERS } from './upgrade.js';
import { KINGDOMS } from './power/kingdoms.js';
import { fog_map } from './fog.js';

const C = D.CITY,
  T = C.trade,
  H = D.HOUSE,
  F = D.WAR.form,
  chapters = [],
  pages = new Map();
export const FULL = { chapters, pages };
const chapter = (id, title, pic, line, front) => chapters.push({ id, title, pic, line, front, pages: [] });
export function full_page(ch, id, o) {
  pages.set(id, { id, chapter: ch, words: () => [], facts: () => [], ...o });
  if (!o.small) chapters.find((c) => c.id === ch).pages.push(id);
}
const page = full_page,
  low = (s) => s.charAt(0).toLowerCase() + s.slice(1),
  up = (s) => s.charAt(0).toUpperCase() + s.slice(1),
  dot = (s) => (/[.!?]$/.test(s) ? s : s + '.'),
  t1 = (x) => Math.round(x * 10) / 10,
  mins = (s) => (s < 100 ? `${Math.round(s)} seconds` : `${t1(s / 60)} minutes`),
  L = (id, w) => `[[${id}${w ? '|' + w : ''}]]`,
  and = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1)),
  pay = (o) =>
    Object.entries(o || {})
      .filter(([, n]) => n > 0)
      .map(([k, n]) => `${t1(n)} ${k}`)
      .join(', ') || 'nothing',
  names = (t) => t.replace(/[a-z]+/g, (k) => low((ROLES[k] || ROLES[k.replace(/s$/, '')])?.name || k)), // 'pierce, raiders' as the page calls them
  mine = (c) => c._list().filter((q) => q.owner === 'you' && q.kind !== 'site'),
  age_name = (n) => AGE[n - 1].name;

// ================================================================ first days
chapter('first', 'First days', 'sun', 'What this is, and what to do first', { keep: 1 });
page('first', 'x_start', {
  title: 'What you are doing here',
  pic: { keep: 1 },
  also: 'start help goal win beginner story',
  words: () => [
    `You rule a small castle and a handful of people. Feed them, build, learn, make friends or enemies, and take land. You go through ${AGE.length} ages, from ${low(age_name(1))} to ${low(age_name(AGE.length))}.`,
    `${Object.keys(KINGDOMS).length - 1} other rulers want the same. They build, learn and fight as you do, and they remember what you did to them.`,
    `Nobody has to do everything. ${L('x_ticks', 'Your council')} takes over whatever bores you.`,
  ],
});
page('first', 'x_end', {
  title: 'How it ends',
  pic: { icon: 'crown' },
  also: 'win victory end finish colony ship stars crowns launch fly last age rival',
  words: () => [
    `The great end is ${low(AGE.at(-1).project.name)} of ${low(age_name(AGE.length))}. Build its parts, let it fly, and your story is told in a book.`,
    'If all the other crowns are yours or follow you before that, you may go to the stars sooner. Kingdom, Learning tells you when.',
    'Another ruler may build his own ship. You see the signs early enough to do something about it.',
  ],
  now: (c) => (ship_view(c).can ? 'she can fly.' : `you live in ${low(age_name(c.age))}.`),
});
page('first', 'x_aims', {
  title: 'The line at the top',
  pic: { icon: 'flag' },
  also: 'next aim aims what now lesson learn todo bored',
  words: () => [
    'It always says what is worth doing next. Press it, and it takes you there or opens what you need.',
    'The small button beside it shows all your aims: one for your cities, one for the world, one for the next age. Each pays something when it is reached.',
    'When it says Learn, it shows you something new, and the button you need glows. The little X means later. Press it again another day, and that lesson never comes back.',
  ],
  now: (c) => aims_now(c)[0]?.text || '',
});
page('first', 'x_time', {
  title: 'Time',
  pic: { icon: 'skip' },
  also: 'speed pause stop fast skip clock day season year wait waiting',
  words: () => [
    `A day lasts ${mins(C.day)} at normal speed. Space stops the clock, and you can build and give orders while it stands.`,
    'You never have to sit and wait. Press N, or the arrows beside the speeds, and time runs until something happens that needs you.',
    `Time moves through the seasons on its own: ${and(C.seasons.map(low))}.`,
  ],
  facts: () => [
    ['A day', mins(C.day)],
    ['A season', `${C.season} days`],
  ],
  now: (c) => `It is ${low(C.seasons[c.season])}, day ${c.day}.`,
});
page('first', 'x_card', {
  title: 'Click a thing',
  pic: { icon: 'looks' },
  also: 'card panel click select info buttons why reasons',
  words: () => [
    'Click a house, a wall, an army or a city. A card opens at the left with what matters about it and a few things you can do. The gold button is the one most people want.',
    'Click a line on the card, and it says why: every number has its reasons, and what would make it better.',
    'More on the card shows the rest. Esc closes it.',
  ],
});
page('first', 'x_now', {
  title: 'Letters and news',
  pic: { icon: 'bell' },
  also: 'now letter question answer message popup news right side',
  words: () => [
    'What waits for an answer stands at the right of the screen, a few lines at most. Nothing opens by itself. Click a line when you like.',
    'Each answer says what it costs and what will come of it. Later is a fine answer too, but some lines have a clock beside them.',
    'Below them is the news. A click on one takes you to where it happened.',
  ],
});
page('first', 'x_undo', {
  title: 'Mistakes',
  pic: { icon: 'undo' },
  also: 'undo redo remove sell delete wrong error save',
  words: () => [
    'Cmd Z takes back what you built, and Shift Cmd Z redoes it. X removes a building, and most of its price comes back.',
    'The game saves itself as you play.',
  ],
});
page('first', 'x_lost', {
  title: 'If you lose your castle',
  pic: { icon: 'crown' },
  also: 'lose lost game over defeat exile capital fallen',
  words: () => [
    'It is not the end. While you own another place, your court moves there and you rule on.',
    'Without any place you go into exile. A king who likes you, or a free village, takes you in, and there are several ways back. Old subjects who loved you may rise for you.',
  ],
});

// ================================================================ cities
chapter('city', 'Cities', 'house', 'Homes, work, mood, walls and roads', { build: 'house', level: 3 });
page('city', 'x_build', {
  title: 'Building',
  pic: { build: 'woodcutter' },
  also: 'build improve upgrade modernize modernise old renew better level place',
  words: () => [
    `Press Build. The first tab, Needed, shows what helps your city most now, and the land shows a good spot for it.`,
    'You need not build everything new. Click a building and press Improve: it gives more in about the same space. The last step is a choice between ways to go.',
    'In later ages houses turn modern by themselves. For the other buildings there is a button in Kingdom, Cities. The streets around your first castle stay as they are.',
  ],
  show: { go: 'build:needed' },
  now: (c) => problems(c)[0]?.title || 'Nothing is missing.',
});
page('city', 'x_folk', {
  title: 'People and homes',
  pic: { build: 'house' },
  also: 'people grow growth population homes beds room houses workers work hands jobs idle',
  words: () => [
    `People come when there is an open home, enough food and a fair mood. A house has room for ${C.house[1]} of them, and better houses for more.`,
    `Of ${10} people about ${Math.round(C.workers * 10)} can work. They go to the trades by themselves, food first. On the card of a building you can ask for more hands or fewer.`,
    `As a place grows, it gets another name: ${and(TIERS.map((t) => low(t.name)))}.`,
  ],
  facts: () => TIERS.map((t) => [t.name, t.from ? `from ${n_many(t.from, 'person', 'people')}` : 'at first']),
  now: (c) => `${Math.round(seat(c).people)} people live in ${seat(c).name}, and there is room for ${Math.round(seat(c).room)}.`,
});
page('city', 'x_mood', {
  title: 'Mood',
  pic: { build: 'tavern' },
  also: 'happy unhappy happiness angry joy mood feast tavern chapel smile face',
  words: () => [
    'The small face at the top shows how your people feel. Happy people grow in number and make their houses bigger. Unhappy ones leave, and in the end they rise against you.',
    `Many kinds of ${L('x_food', 'food')}, a tavern, a chapel, low ${L('x_gold', 'taxes')} and ${L('x_treats', 'treats')} lift it. Hunger, heavy taxes, lost fights and smoke press it down.`,
    'Click the city, then the line about the mood: there stands every reason, with its number.',
  ],
  show: { go: 'why:mood:' },
  now: (c) => `The mood in ${seat(c).name} is ${Math.round(seat(c).mood)} of ${100}.`,
});
page('city', 'x_districts', {
  title: 'Painting districts',
  pic: { icon: 'house' },
  also: 'district districts blocks paint zones homes works gardens smoke smog city big',
  words: () => [
    `From ${low(age_name(2))} on you paint a big city. In Build, Districts, pick a type and drag over empty ground. The blocks build themselves, and they fill with people.`,
    'Factories make smoke, so keep them away from homes, or put gardens between them.',
    `You can also just say what a city is for, on its card: ${and(Object.values(CITY_ROLES).map((r) => low(r.name)))}. Then it paints by itself.`,
  ],
  facts: () => Object.values(BLOCKS).map((b) => [b.name, b.does]),
});
page('city', 'x_walls', {
  title: 'Walls, towers and gates',
  pic: { gate: 'twin' },
  also: 'wall walls gate gates tower towers moat ring gap closed defend defense protect trap traps',
  words: () => [
    'In Build, Walls, drag from corner to corner. A wall helps only when it goes all the way around. A small gap is as good as an open door.',
    'Every ring needs a gate, or your own people cannot reach their fields. It opens for them and for nobody else.',
    'Towers see and shoot far, and archers climb them by themselves. A moat stops engines until diggers have filled it in. When guns come, round towers and low, thick walls hold longest.',
  ],
  show: { go: 'build:walls' },
});
page('city', 'x_roads', {
  title: 'Roads and rails',
  pic: { icon: 'map' },
  also: 'road roads rail rails railway train station highway bridge street way trade carts fast travel',
  words: () => [
    'In Build, Roads, take the road, then click the places at its ends. The way finds itself, and you see the price before you say yes.',
    `Soldiers and carts go ${WAYS.road.speed} times as fast on it. A cut road or rail stops everything that runs there, so guard the long ones.`,
    'Rails need a station at both ends.',
  ],
  facts: () =>
    ['road', 'paved', 'rail', 'highway', 'maglev']
      .filter((k) => WAYS[k])
      .map((k) => [WAYS[k].name, `${WAYS[k].motor ? `${WAYS[k].speed} times as fast, motors ${WAYS[k].motor}` : `${WAYS[k].speed} times as fast`}`]),
  show: { go: 'build:roads' },
});
page('city', 'x_many', {
  title: 'Many cities at once',
  pic: { icon: 'house' },
  also: 'cities list check many order all together overview empire',
  words: () => [
    'Kingdom, Cities shows all your places, the troubled ones first, each with a button that fixes its worst trouble.',
    'Check several and give one order to all of them: tax, meals, who runs them, a guard.',
  ],
  show: { go: 'kingdom:cities' },
  now: (c) => `You own ${mine(c).length} ${mine(c).length === 1 ? 'place' : 'places'}.`,
});
page('city', 'x_hold', {
  title: 'Holding what you took',
  pic: { unit: 'spear' },
  also: 'unrest calm rebel rebels revolt rising taken conquered occupy rule governor headman hard hand gifts far reach',
  words: () => [
    'People who were taken by force are restless. Say on the card of the place how you rule them: with gifts, through their own headman, or with a hard hand. A hard hand brings gold, and hate.',
    'Guards, food, a road and time calm them. World, Map, Unrest paints the places that are angry. If nothing is done, they rise and drive you out.',
    `Your word reaches only so many places. Beyond that, let the ${L('x_ticks', 'council')} decide there, or seat a governor.`,
  ],
  now: (c) => reach(c).text,
});
page('city', 'x_villages', {
  title: 'Villages that belong to nobody',
  pic: { build: 'farm' },
  also: 'village join gift free neutral friendly talk without fight',
  words: () => [
    'You can take them, but you need not. Click one and send a gift, and they like you more. When they like you enough, ask them to join, and they come without a fight and stay calm.',
    'The card shows how close they are. Kings court the same villages.',
  ],
});
page('city', 'x_sky', {
  title: 'Weather and dangers',
  pic: { icon: 'winter' },
  also: 'weather rain storm snow winter cold sky fire flood plague disaster danger earthquake warning',
  words: () => [
    `In winter fields rest and homes burn wood. Fill the ${L('b_granary', 'granary')} in autumn.`,
    'Rain, mist, snow and heat differ from land to land. They slow armies, hide them, spoil shots and change the harvest.',
    'Before something bad comes, you see a sign, and the line at the top says how long you have. Click the place: one button does what helps most.',
  ],
  facts: () =>
    Object.values(DANGERS)
      .slice(0, 12)
      .map((d) => [d.name, d.help]),
});

page('city', 'x_crisis', {
  title: 'The trouble of an age',
  pic: { icon: 'bell' },
  also: `crisis trouble ${Object.values(CRISES)
    .map((x) => x.name.toLowerCase())
    .join(' ')}`,
  words: () => [
    'Once in an age something big may happen to everybody. First comes a sign, then a letter with a few ways to meet it, each with its price and its chance.',
    'It always comes to an end. How you met it, people remember.',
  ],
  facts: () => Object.values(CRISES).map((x) => [x.name, up(age_name(x.age))]),
});

// ================================================================ goods and trade
chapter('goods', 'Goods and trade', 'coinbag', 'Food, gold, what each age runs on', { build: 'market' });
page('goods', 'x_food', {
  title: 'Food',
  pic: { build: 'bakery' },
  also: 'food hungry hunger starving farm farms bread meals rations eat granary winter small meals',
  words: () => [
    `Everybody eats, soldiers too. The number beside the food at the top is what is left over each day, and the ${L('b_granary', 'granary')} decides how much can wait for winter.`,
    `A ${L('b_mill', 'mill')} and a ${L('b_bakery', 'bakery')} make more meals out of the same grain. Fish, meat and fruit are eaten gladly: many kinds lift the ${L('x_mood', 'mood')}.`,
    'When it runs short, first cut rations on the city card, then buy food, then build. That order is the quickest.',
  ],
  facts: () => [
    ...C.seasons.map((s, i) => [`A farm in ${low(s)}`, `${T.farm.season[i]} a day`]),
    ...C.rations.map((r) => [`${r.name} meals`, `mood ${r.mood > 0 ? '+' : ''}${r.mood}`]),
  ],
  show: { go: 'why:food:' },
  now: (c) => {
    const d = seat(c).food_days;
    return d < 99 ? `the food in ${seat(c).name} lasts ${Math.floor(d)} days.` : `${seat(c).name} has food for a long time.`;
  },
});
page('goods', 'x_gold', {
  title: 'Gold and taxes',
  pic: { icon: 'coinbag' },
  also: 'gold money tax taxes income wages poor rich pay treasury',
  words: () => [
    'Gold comes from taxes, markets, trade pacts and tribute. It goes to soldiers, learning and building.',
    `The tax is on each city card. The more you take, the worse the ${L('x_mood', 'mood')}. Light is a good place to begin.`,
    'If gold falls every day, look at your soldiers first: each of them is paid every day, also when he sleeps.',
  ],
  facts: () => C.tax.map((t) => [`Tax: ${low(t.name)}`, `mood ${t.mood > 0 ? '+' : ''}${t.mood}`]),
  show: { go: 'why:gold:' },
  now: (c) => `You have ${Math.floor(seat(c).store.gold)} gold in ${seat(c).name}.`,
});
page('goods', 'x_trade', {
  title: 'Buying and selling',
  pic: { build: 'market' },
  also: 'trade market buy sell price merchant caravan exchange stock',
  words: () => [
    `With a ${L('b_market', 'market')} you can buy and sell. World, Trade shows every good in one table: what you have, what a day brings, the price, and who sells it.`,
    'What you buy is there at once. The rare goods cost more when few people have them.',
    `A ${L('x_kings', 'trade pact')} with a king brings gold to both of you, every day, and costs nothing.`,
  ],
  facts: () => Object.entries(C.price).map(([k, p]) => [up(k), `buy ${p[0]}, sell ${p[1]}`]),
  show: { go: 'world:trade' },
});
page('goods', 'x_keys', {
  title: 'What each age runs on',
  pic: { build: 'mine' },
  also: 'key goods coal oil steel iron copper saltpeter horses rubber uranium chips deposit resource resources lack',
  words: () => [
    'Every age needs goods that lie only in some places: powder for guns, coal for trains, oil for tanks. Without them the best soldiers cannot be raised.',
    'Find a deposit on the map and build a mine there, buy from a king, or take the place. For most of them there is also a poor way to make a little at home.',
  ],
  facts: () => Object.values(KEYS).map((k) => [k.name, k.use]),
  show: { go: 'world:trade' },
});
page('goods', 'x_treats', {
  title: 'Treats from other lands',
  pic: { icon: 'crown' },
  also: 'comfort comforts luxury wine furs silk salt silver treat treats goods happy',
  words: () => [
    `Wine, furs, glass and the like make people glad. Each land has its own, so you get most of them through ${L('x_kings', 'trade pacts')} and roads.`,
    'World, Trade shows on the right which treats reach your people and which are missing.',
  ],
  facts: () =>
    Object.values(COMFORTS)
      .slice(0, 14)
      .map((k) => [k.name, KINGDOMS[k.region] ? up(KINGDOMS[k.region].land) : 'Later ages']),
});
page('goods', 'x_power', {
  title: 'Power',
  pic: { build: 'coalplant' },
  also: 'power electricity energy light lights coal plant reactor blackout machines',
  words: () => [
    `From ${low(age_name(3))} on, works and later whole cities need power. When there is too little, modern work gets slower everywhere.`,
    'Build, Work, Power has the power houses. Each burns something, except wind. The old ones smoke.',
  ],
  facts: () => ['coalplant', 'oilplant', 'wind', 'reactor', 'fusion'].map((k) => [H[k].name, dot(String(H[k].help).split('. ')[0])]),
});

// ================================================================ learning and ages
chapter('learn', 'Learning and ages', 'book', 'Inventions, great works and the next age', { build: 'scriptorium' });
page('learn', 'x_learn', {
  title: 'Inventions',
  pic: { build: 'scriptorium' },
  also: 'learn learning research study technology tech invention science books school',
  words: () => [
    `Kingdom, Learning shows what can be found out. Press an invention and your people study it. You can line up ${QUEUE}.`,
    `Scribes and schools make it faster. Shortest way fills the list with what the next ${L('x_ages', 'age')} asks for.`,
    'What other kings know already is cheaper for you, and spies can steal a part of it.',
  ],
  show: { go: 'kingdom:learning' },
  now: (c) =>
    c.research?.now
      ? `your people study ${TECH[c.research.now].name}.`
      : best_research(c)
        ? 'nobody studies anything.'
        : `learning grows by ${t1(learn_rate(c))} a day.`,
});
page('learn', 'x_ages', {
  title: 'The ages',
  pic: { icon: 'sun' },
  also: `age ages era next advance ${AGE.map((a) => a.name.toLowerCase()).join(' ')}`,
  words: () => [
    'A new age brings new soldiers, buildings, ways and goods, and your cities change their look. Nothing you own is lost.',
    `To step into it you need enough inventions, some of them the great ones, and the huge ${L('x_project', 'project')} of your age. Kingdom, Learning shows what is still missing.`,
    'Then you choose who of your family rules in the new age. Other kings go on too, each at his own speed.',
  ],
  facts: () => AGE.map((a) => [a.name, a.project?.name || '']),
  now: (c) =>
    `you live in ${low(age_name(c.age))}. ${age_door(c)
      .rows.map((r) => `${r.text || r.name || ''}: ${Math.floor(r.n)} of ${r.of}`)
      .filter((s) => !s.startsWith(':'))
      .join(', ')}`,
});
page('learn', 'x_project', {
  title: 'The huge project of an age',
  pic: { icon: 'mason' },
  also: 'project great bell engine railway net ladder ship steps carts huge gate',
  words: () => [
    `Each age has one. It is built in ${AGE[0].project.steps.length} steps, and carts bring what it needs. Halfway through, a problem comes up, and you choose how to handle it.`,
    'Others see it grow, and some will try to stop it. Guard the road the carts use. If it stands still, the card says why.',
  ],
  facts: () => AGE.map((a) => [a.project.name, pay({ stone: a.project.whole.stone, gold: a.project.whole.gold })]),
});
page('learn', 'x_works', {
  title: 'Great works',
  pic: { icon: 'crown' },
  also: 'wonder wonders great works tower arena library palace cathedral',
  words: () => [
    'Great works are not needed, but each gives something nobody else has. They take days, much stone and quiet.',
    'In Build, Great works, you see what each gives before you begin. In each age, whoever is first has it for himself for a while.',
  ],
  facts: () =>
    Object.values(WONDERS)
      .slice(0, 14)
      .map((w) => [w.name, w.why || dot(String(w.gives).split('. ')[0])]),
  show: { go: 'build:great' },
});

// ================================================================ soldiers and fights
chapter('war', 'Soldiers and fights', 'swords', 'Raise, plan, fight, besiege, fly and sail', { unit: 'swords' });
page('war', 'x_men', {
  title: 'Soldiers',
  pic: { unit: 'spear' },
  also: 'soldier soldiers raise army recruit unit units kinds train guns men wages refit old',
  words: () => [
    'Press Army. There you raise soldiers, see your armies and send them. Soldiers are people of the city, so it has fewer hands while they serve.',
    'There is no best soldier. Each kind beats some and fears others, so mix them: some who hold, some who shoot, some who are fast.',
    'In a new age old soldiers stay useful for a while. Refit gives them the new arms for less than new men cost.',
  ],
  facts: () => Object.values(ROLES).map((r) => [r.name, `${r.words} Beats ${names(r.wins)}. Fears ${names(r.loses)}.`]),
  show: { go: 'army' },
  now: (c) =>
    `you have ${n_many([...c.armies.values()].filter((a) => a.owner === 'you' && !a.sea).reduce((n, a) => n + count(a.units), 0), 'soldier')} in the field and ${mine(c).reduce((n, q) => n + count(q.garrison), 0)} at home.`,
});
page('war', 'x_look', {
  title: 'Scouts and the dark map',
  pic: { unit: 'scout' },
  also: 'scout scouts explore see fog dark map unknown spy look hidden',
  words: () => [
    'What none of your people have seen is dark on the map. Send a scout or an army there, and it opens.',
    'Look at a place before you attack it: its card has the button Send scouts. What they saw grows old, so do not wait too long.',
    'Woods hide men. An army with a scout is hard to surprise.',
  ],
  now: (c) => {
    const m = fog_map(c);
    let n = 0;
    for (const v of m.at) if (v) n++;
    return `you have seen ${Math.round((n / m.at.length) * 100)} percent of the world.`;
  },
});
page('war', 'x_plan', {
  title: 'Planning a battle',
  pic: { icon: 'siege' },
  also: 'plan planning battle attack strategy strategies forecast chance odds zones arrows general table',
  words: () => [
    'Click an enemy place and press Plan an attack. The general has a plan ready, so you may simply press Go.',
    'If you like to do it yourself: choose a strategy, drag your men to other zones, say who goes first and who waits. The chance comes from practice fights run behind the scenes, so watch how it moves.',
    'Below it is what is missing, each with a button to fix it. You can lead the fight, watch it, or leave it to the general.',
  ],
  facts: () =>
    Object.values(STRATS)
      .slice(0, 10)
      .map((s) => [s.name, s.words]),
});
page('war', 'x_strats', {
  title: 'All strategies',
  pic: { icon: 'wedge' },
  also: 'strategy strategies tactics ambush hammer anvil breakthrough feint night',
  words: () => ['Each strategy beats some and loses to others. The plan page shows which ones your troops can use, and why the others are locked.'],
  facts: () => Object.values(STRATS).map((s) => [s.name, s.words]),
});
page('war', 'x_fight', {
  title: 'In a fight',
  pic: { unit: 'swords' },
  also: 'fight battle lead command watch general group groups orders retreat run flee powers rally charge give back',
  words: () => [
    'Your general leads as long as you do not. Press Take command, choose a group on the left, and right-click where it should go. He leads all the others. Give back returns them to him.',
    'Men who lose heart run. A hit from the side or back breaks their nerve fastest; a nearby hero restores it.',
    `The big buttons are your ${L('x_powers', 'powers')}. When one glows, it is worth using now. The flag takes your men home, and that is better than losing them all.`,
  ],
});
page('war', 'x_powers', {
  title: 'Powers in a fight',
  pic: { icon: 'flag' },
  also: 'power powers rally charge volley smoke barrage air strike drop missile orbit ability abilities hero',
  words: () => ['You have a few of them in each fight, the later ones only in later ages. They need time before they can be used again.'],
  facts: () => Object.values(POWERS).map((p) => [p.name, p.words || p.tip || p.help]),
});
page('war', 'x_shapes', {
  title: 'How men stand',
  pic: { unit: 'pike' },
  also: 'formation formations shape line wedge shields loose arrows ambush',
  words: () => [
    'Choose a group in a fight and press More. The shape says what they are good at. They need a moment to change it, so do not do it when the enemy is close.',
  ],
  facts: () => ['line', 'wedge', 'shields', 'loose'].filter((k) => F[k]).map((k) => [F[k].name, F[k].help]),
});
page('war', 'x_siege', {
  title: 'Taking walls',
  pic: { engine: 'ram' },
  also: 'siege storm starve surround ladder ram walls gate castle engines cannon hunger',
  words: () => [
    'Your army camps before the walls, and then you choose. Storming the walls is quick and costs men. Starving them out is slow, and you must feed your own men too.',
    'You need something against the wall: ladders, a ram for the gate, later cannon. The planning page counts what is there and makes the rest.',
    'In the fight, choose a group and press Storm: they use a ladder, ram, or wall gap on their own. Send them one after the other.',
  ],
  facts: () => Object.values(D.ENGINE).map((e) => [e.name, dot(String(e.help || e.words || '').split('. ')[0])]),
});
page('war', 'x_heroes', {
  title: 'Heroes',
  pic: { unit: 'knight' },
  also: 'hero heroes captain leader lead famous marshal prisoner level',
  words: () => [
    'A hero gives heart to the men nearby, and grows better with every fight. Kingdom, Heroes shows them all, and a click sends one to an army.',
    'They can fall or be caught. The marshals of the kings are people too: they remember who beat them, and they come back for you.',
  ],
  show: { go: 'kingdom:heroes' },
  now: (c) =>
    and(
      [...c.heroes.values()]
        .filter((h) => !h.dead)
        .slice(0, 4)
        .map((h) => h.name),
    ) + ' serve you.',
});
page('war', 'x_sea', {
  title: 'The sea',
  pic: { icon: 'gull' },
  also: 'sea ship ships fleet harbor dock shipyard landing beach blockade sail navy boat boats',
  words: () => [
    'A place at the sea needs a dock for ships and a shipyard to build them. The dock card opens the harbor.',
    'Put soldiers aboard, put to sea, then click a coast. They land there, and castles are often weakest on that side.',
    'A fleet outside a harbor closes it: no trade, no food, no help. Your own harbors can be closed too.',
  ],
  facts: () =>
    Object.values(SHIP_ROLES)
      .map((r) => [r.name, r.words || r.does || ''])
      .filter((r) => r[1]),
});
page('war', 'x_air', {
  title: 'The air and beyond',
  pic: { build: 'airfield' },
  also: 'air plane planes airfield bomber fighter missile drone satellite orbit lance bomb raid shelter flak',
  words: () => [
    `From ${low(age_name(4))} on you can fly. Build an airfield, then planes on its card. Fighters guard what lies in their reach by themselves. The others fly when you send them, from the same card.`,
    'Against planes: fighters of your own, guns that point at the sky, and shelters for your people. Radar warns you earlier.',
    'Later come missiles, drones and things that circle above the land.',
  ],
  facts: () => [
    ...Object.entries(PLANES).map(([k, p]) => [p.names.find(Boolean) || up(k), p.words]),
    ...Object.values(SATS).map((s) => [s.name, s.words]),
  ],
});
page('war', 'x_bomb', {
  title: 'The great bomb',
  pic: { build: 'silo' },
  also: 'nuclear nuke atom bomb great bomb silo shelter winter poison missile',
  words: () => [
    `In ${low(age_name(5))} kings can make a bomb that ends a city. Whoever uses it pays for it: every ruler turns against him, the ground is poisoned, and the sun may stay away.`,
    `Then nobody makes peace or trades with him for ${NUKE.join / D.CITY.day / D.CITY.season} seasons. For ${NUKE.sad / D.CITY.day / D.CITY.season} seasons his soldiers go home one by one and the places he took grow restless. After that his land heals.`,
    'To make one: World, Kings, choose a ruler. Under the line about great bombs stands what is missing: the knowledge, a missile silo or an airfield, uranium.',
    `When one is made ready against you, you see it before it flies, and a letter asks what to do. ${L('b_shelter', 'Shelters')} save people.`,
  ],
});
page('war', 'x_tired', {
  title: 'People tire of war',
  pic: { icon: 'bell' },
  also: 'weary tired war long peace protest people see',
  words: () => [
    'A long war with many dead makes your people tired of it. The mood falls and new soldiers cost more. In modern times they see everything, and it goes faster.',
    `Win quickly, or offer ${L('x_kings', 'peace')}. Bombs on cities make it worse, also for you.`,
  ],
  now: (c) => ((c.weary?.you || 0) > 20 ? 'people are tired of war.' : 'nobody complains about the war.'),
});

// ================================================================ kings
chapter('kings', 'Kings', 'crownlord', 'Friends, enemies, deals and spies', { icon: 'crownlord' });
page('kings', 'x_kings', {
  title: 'Talking to kings',
  pic: { icon: 'crownlord' },
  also: 'king kings talk deal deals diplomacy peace pact alliance ally friend gift trade truce embargo embassy',
  words: () => [
    'World, Kings shows the rulers you have met. Choose one, and choose what to say. Before you send it, you see whether he would agree, and why not.',
    'He looks at what you did, not at what you say: gifts, kept words, common enemies help. Broken pacts and attacks on his friends are remembered for a long time.',
    'You can also hurt a king without a war, by stopping all trade with him.',
  ],
  facts: () =>
    ['gift', 'trade', 'pass', 'defend', 'ally', 'truce', 'peace', 'goods', 'marriage', 'tribute', 'embargo', 'sorry'].map((k) => [
      DEALS[k].name,
      DEALS[k].line,
    ]),
  show: { go: 'world:kings' },
  now: (c) => {
    const n = [...c.lords.values()].filter((l) => l.alive && rel(c, 'you', l.id).met).length;
    return `you have met ${n} of ${c.lords.size} rulers.`;
  },
});
page('kings', 'x_wars', {
  title: 'Why wars begin, and end',
  pic: { icon: 'swords' },
  also: 'war declare reason why attack enemy enemies peace end kneel vassal oath league strongest',
  words: () => [
    'Kings go to war for a reason. You see most of them coming: he likes you less, his armies gather, spies tell you.',
    'If you grow much stronger than all others, they may team up against you. Friends and kept words hold that off.',
    'A war ends with peace, with land, or with a king who kneels. One who kneels pays you and follows you to war, as long as he fears or likes you.',
  ],
  now: (c) => {
    const w = [...c.lords.values()].filter((l) => l.alive && at_war(c, 'you', l.id)).map((l) => l.short || l.name);
    return w.length ? `you are at war with ${and(w)}.` : 'you are at war with nobody.';
  },
});
page('kings', 'x_realms', {
  title: 'Who they are',
  pic: { icon: 'crown' },
  also: `kingdom kingdoms rulers people realm lands ${Object.values(KINGDOMS)
    .map((k) => `${k.name} ${k.ruler}`)
    .join(' ')
    .toLowerCase()}`,
  words: () => ['Each kingdom has its own land, its own treats, something it is good at and something it is bad at. The one you rule has them too.'],
  facts: () => Object.values(KINGDOMS).map((k) => [`${up(k.land)}: ${k.ruler}`, `${k.nature}. Likes: ${low(k.like)}.`]),
});
page('kings', 'x_spies', {
  title: 'Spies',
  pic: { icon: 'looks' },
  also: 'spy spies agent secret steal letters gate sabotage hack hacking guard traitor',
  words: () => [
    `With a ${L('b_tavern', 'tavern')} you can hire one. World, Kings, Spies: send him to a king and give him work. The chance shows on the button.`,
    'The longer he sits there quietly, the better his chances. If he is caught, the king knows it was you, and you can pay to get him back.',
    'A spy at home catches theirs.',
  ],
  facts: () => Object.values(MISSIONS).map((m) => [m.name, m.line]),
  now: (c) => `you have ${n_many((c.spies?.agents || []).filter((a) => a.of === 'you').length, 'spie')}, and room for ${spy_places(c)}.`,
});
page('kings', 'x_family', {
  title: 'Your family',
  pic: { icon: 'crown' },
  also: 'family house ruler heir children marriage marry child wedding son daughter die death king queen',
  words: () => [
    'You are the head of a house. You can marry, also into the house of a king, and that makes peace easier. Children grow up as you raise them: for war, for words or for works.',
    `A ruler who leads his men in person helps them much, and may fall. Then the heir takes over. With each new ${L('x_ages', 'age')} you choose who comes next.`,
  ],
  show: { go: 'kingdom' },
});

// ================================================================ council
chapter('council', 'Council', 'steward', 'Who does what you do not want to do', { face: 'steward' });
page('council', 'x_ticks', {
  title: 'The boxes to check',
  pic: { face: 'steward' },
  also: 'council check box boxes automatic auto delegate steward help they do it ask me i do it settings',
  words: () => [
    `Kingdom, Council has a row for each thing that must be looked after. In each you check ${and(Object.values(MODES).map((m) => `"${m}"`))}.`,
    'With "Ask me" they come with a plan and wait for your yes. Small, cheap buildings they put up without asking. You can change a check at any time, and also only for one city.',
    'The aim beside a row says what they should look for. What you do yourself they never undo.',
  ],
  facts: () => JOBS8.map((j) => [`${j.name}: ${low(j.title)}`, j.does]),
  show: { go: 'kingdom:council' },
  now: (c) => {
    const n = rows_of(c)
      .filter((r) => r.mode === 'do')
      .map((r) => low(r.name));
    return n.length ? `they look after ${and(n)}.` : 'you do everything yourself.';
  },
});
page('council', 'x_presets', {
  title: 'How much you want to do',
  pic: { icon: 'crown' },
  also: 'preset presets rule alone general builder big things easy less work bored too much',
  words: () => ['Above the rows are a few presets to share the work. One click sets all the boxes, and you can change each of them afterwards.'],
  facts: () =>
    Object.values(PRESETS).map((p) => {
      const n = JOBS8.filter((j) => p.rows[j.id] === 'do').map((j) => low(j.name));
      return [p.name, n.length ? `They do: ${n.join(', ')}` : 'You do everything'];
    }),
  show: { go: 'kingdom:council' },
});
page('council', 'x_people', {
  title: 'Who sits there',
  pic: { icon: 'men' },
  also: 'member members counselor general steward treasurer scholar warden seat skill person choose dismiss wages',
  words: () => [
    'Each row has a chair. If you put nobody there, the best of your people sits down. Press the face, or the plus, to choose for yourself.',
    'A good one is quicker, wastes less and makes fewer mistakes. They learn from what goes wrong, so a poor general may become a good one.',
    'They want to be paid. Children of your house can take a chair too.',
  ],
  show: { go: 'kingdom:council' },
});

// ================================================================ keys
const KEYROWS = [
  /* keys */ ['1 2 3 4', 'Build, Army, Kingdom, World'],
  ['Space', 'Stop the clock'],
  ['+ and -', 'Faster and slower'],
  ['N', 'On until something happens'],
  ['M', 'The map of the world'],
  ['H', 'Go home'],
  ['Tab', 'Your next army'],
  ['Y', 'Your next place'],
  [', (comma)', 'Back to where you were'],
  ['W A S D, arrows', 'Move over the land'],
  ['Q and E', 'Turn the land'],
  ['Wheel', 'Closer and farther'],
  ['R', 'Turn what you build'],
  ['X', 'Remove'],
  ['Cmd Z', 'Undo'],
  ['Return', 'The gold button'],
  ['F or ?', 'This Guide, about what you point at'],
  ['P', 'Hide everything for a picture'],
  ['Esc', 'Close, put down'] /* end */,
];
chapter('keys', 'Keys', 'wedge', 'Mouse and keys, and this Guide', { icon: 'flag' });
page('keys', 'x_mouse', {
  title: 'Keys and mouse',
  pic: { icon: 'map' },
  also: 'key keys keyboard mouse shortcut shortcuts camera move zoom turn controls control',
  words: () => [
    'Everything can be done with the mouse. Hold the button on the grass and pull to move, turn the wheel to go closer.',
    'Click your army, then right-click where it should go. On an enemy place, that opens the plan.',
  ],
  facts: () => KEYROWS,
});
page('keys', 'x_fightkeys', {
  title: 'Keys in a fight',
  pic: { unit: 'archer' },
  also: 'fight keys groups number hero power keyboard',
  words: () => ['Space stops the clock in a fight too, and you can give all your orders while everybody stands still.'],
  facts: () => [
    ['Numbers', 'Choose a group'],
    ['Drag a box', 'Choose men'],
    ['Right click', 'Go there, or attack'],
    ['Z X C V', 'Your powers'],
    ['B', 'What your hero can do'],
    ['G', 'Give back to the general'],
  ],
});
page('keys', 'x_guide', {
  title: 'This Guide',
  pic: { icon: 'book' },
  also: 'guide help search question manual',
  words: () => [
    'Point at anything and press F: the Guide opens at the page about it. Or type a word into the field above.',
    'Every number here is read from the rules of the game when you open the page. Words in another color lead to another page.',
  ],
});

// ================================================================ a page for each thing: found by search, links and F
const gives = (h) => dot(h.help || h.gives || h.name);
for (const k of Object.getOwnPropertyNames(H)) {
  const h = H[k];
  if (!h?.name || k === 'hall' || pages.has('b_' + k)) continue;
  page('city', 'b_' + k, {
    small: 1,
    title: h.name,
    pic: { build: k },
    also: `building house ${k}`,
    words: () => [gives(h), `See also ${L('x_build', 'building and improving')}.`],
    facts: () => [['Price', pay(h.cost)], h.jobs ? ['Hands', h.jobs] : null, ['Since', up(age_name(h.age || 1))]].filter(Boolean),
    now: (c) =>
      WONDERS[k]
        ? ''
        : opened(c, k)
          ? `${stands(c, seat(c)).n[k] || 0} ${(stands(c, seat(c)).n[k] || 0) === 1 ? 'stands' : 'stand'} in ${seat(c).name}.`
          : 'you cannot build it yet.',
  });
}
const KINDS = [...Object.keys(C.raise), ...Object.keys(UNITS)];
for (const k of KINDS) {
  const r = row_of(k);
  if (!r?.name || pages.has('u_' + k)) continue;
  const o = ROLES[r.role];
  page('war', 'u_' + k, {
    small: 1,
    title: r.name,
    pic: { unit: k },
    also: `soldier unit ${o?.name.toLowerCase() || ''}`,
    words: () => [
      o ? `${o.words} Beats ${names(o.wins)}. Fears ${names(o.loses)}.` : 'One of your soldiers.',
      `Raise them under Army. More about ${L('x_men', 'soldiers')}.`,
    ],
    facts: () => [o ? ['Kind', o.name] : null, ['Since', up(age_name(r.age || 1))]].filter(Boolean),
  });
}
for (const [k, s] of Object.entries(SHIPS))
  page('war', 's_' + k, {
    small: 1,
    title: Array.isArray(s) ? s[0] : s.name,
    pic: { icon: 'gull' },
    also: 'ship ships fleet',
    words: () => [
      `A ship of ${low(age_name((Array.isArray(s) ? s[1] : s.age) || 1))}. It is built in the harbor of a place with a shipyard. More about ${L('x_sea', 'the sea')}.`,
    ],
  });

// ---------------------------------------------------------------- which page is about it
const BY = [
  [/^(next|aim)/, 'x_aims'],
  [/^(city|town-)/, 'x_folk'],
  [/^(goods|buy-|sell-|trade-market|tab-world-trade|door-world$|card-trade)/, 'x_trade'],
  [/^(pause|skip|speed-)/, 'x_time'],
  [/^(now-|news)/, 'x_now'],
  [/^(paint-|build-tab-districts)/, 'x_districts'],
  [/^(tile-way|way-|build-tab-roads|tile-station)/, 'x_roads'],
  [/^(tile-(wall|gate|tower|moat|marsh|trap|fort)|build-tab-walls)/, 'x_walls'],
  [/^(tile-(quay|shipyard)|ship-|sea-|card-(harbour|aboard|unload))/, 'x_sea'],
  [/^(tile-(sky|airport)|air|card-(buy-|sat|air))/, 'x_air'],
  [/^build-tab-great/, 'x_works'],
  [/^build-tab-food/, 'x_food'],
  [/^build-tab-homes/, 'x_folk'],
  [/^tile-power/, 'x_power'],
  [/^(door-build|build-tab|need-|tile-|card-(improve|another|change|mend))/, 'x_build'],
  [/^card-tax/, 'x_gold'],
  [/^(card-rations)/, 'x_food'],
  [/^card-(who|work)/, 'x_folk'],
  [/^card-(buy|local|hard|rule|calm)$/, 'x_hold'],
  [/^card-(join|gift)/, 'x_villages'],
  [/^(card-(look|scout)|plan-scout)/, 'x_look'],
  [/^(plan|op-|target-|card-plan)/, 'x_plan'],
  [/^(card-siege)/, 'x_siege'],
  [/^card-king/, 'x_kings'],
  [/^(door-army|raise-|army-|card-(raise|go|home|camp|split|army|all)|march)/, 'x_men'],
  [/^(lead-|tab-kingdom-heroes)/, 'x_heroes'],
  [/^(tab-kingdom-learning|t-|first-|shortest)/, 'x_learn'],
  [/^project/, 'x_project'],
  [/^age/, 'x_ages'],
  [/^preset/, 'x_presets'],
  [/^member/, 'x_people'],
  [/^(tab-kingdom-council|row-|aim-|door-kingdom)/, 'x_ticks'],
  [/^(tab-kingdom-cities|tick-|fixall|many|line-|fix-)/, 'x_many'],
  [/^(king-spies|spy)/, 'x_spies'],
  [/^(tab-world-kings|king|talk)/, 'x_kings'],
  [/^view-unrest/, 'x_hold'],
  [/^(tab-world-map|view-|map)/, 'x_look'],
  [/^(order-form)/, 'x_shapes'],
  [/^(order-storm)/, 'x_siege'],
  [/^power-/, 'x_powers'],
  [/^(take-command|only-watch|give-back|retreat|group-|order-|moment)/, 'x_fight'],
  [/^(undo|redo|menu)/, 'x_mouse'],
];
export function full_page_for(n) {
  if (!n) return '';
  let m = /^(?:tile|need|first)-([a-z_0-9]+)/.exec(n);
  if (m && pages.has('b_' + m[1])) return 'b_' + m[1];
  m = /^raise-([a-z_0-9]+)-/.exec(n);
  if (m && pages.has('u_' + m[1])) return 'u_' + m[1];
  m = /^ship-build-([a-z_0-9]+)/.exec(n);
  if (m && pages.has('s_' + m[1])) return 's_' + m[1];
  return BY.find(([r]) => r.test(n))?.[1] || '';
}
export function full_page_of_piece(q) {
  if (!q) return '';
  if (['wall', 'tower', 'gate', 'trap'].includes(q.kind)) return 'x_walls';
  if (q.kind === 'keep') return 'x_folk';
  return pages.has('b_' + q.sub) ? 'b_' + q.sub : '';
}
// the card says "why:food" and the like
export const full_page_of_why = (w) =>
  ({
    food: 'x_food',
    gold: 'x_gold',
    mood: 'x_mood',
    homes: 'x_folk',
    people: 'x_folk',
    work: 'x_folk',
    soldiers: 'x_men',
    beds: 'x_men',
    strength: 'x_walls',
  })[w] || 'x_mood';
