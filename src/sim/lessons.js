// One small thing at a time, learned by doing it (docs/full/play.md 7). A lesson is the one line at the top of the screen, the real button glows, and it is over when the player has done it.
//   add_lessons([{ id, age, pri, basic, fight, when(c) -> x | null, say(c, x), light, go, by(cmd, c), is(c, x), saw, page, well }])
//     when: does it matter now? x = plain data the lesson is about. When it no longer does, the lesson goes away and may come back.
//     by: the order that is the lesson. It counts whenever it is given, also before: whoever knows a thing is never taught it.
//     is: the land shows that it is done, for what is no order. saw: name of a thing the page has to show (ui/play/teach.js SAW tells us)
//     light: names of buttons, the last step first; the first one on the screen glows. go: where a press on the line leads, as in the cards
//     basic: left out for whoever ticked "I have played Ebbwall". fight: only in a fight you lead or watch. well: what is said when it is done
//   lesson_now(c)       { id, say, light, go, page, fight } or null. Changes nothing
//   lesson_heard(c, cmd)       campaign.do tells every order of yours here
//   order learn { id, how: 'done' | 'skip' } · { ids, how: 'known' }     skip = later; twice later = never again
// State: c.play.learned = {id: day}, c.play.teach = { id, x, at, gap, later: {id: n}, rest: {id: when again}, well, well_at }. All times on the player's clock.
import { Defs } from './defs.js';
import { on_slot, pc } from './slots.js';
import { stands, count } from './city.js';
import { seat, seat_id } from './seat.js';
import { place } from './atlas.js';
import { opened, age_door } from './ages.js';
import { rows_of, is_open } from './council/jobs.js';
import { rel } from './power/relations.js';
import { at_war } from './power/wars.js';
import { row_of, pick_kind } from './units.js';
import { harbour_of, dock_spot } from './waters.js';
import { known_place } from './fog.js';
import { intel_of } from './intel.js';
import { joined_by } from './ways.js';
import { ringed } from './walls.js';
import { old_buildings, era_of } from './growth.js';
import { upgrade_info } from './upgrade.js';
import { spy_places } from './power/spies.js';
import { sat_of } from './air.js';
import { KEY_GOODS } from './goods_table.js';
import { name_of } from './goods.js';
import { reach } from './hold.js';
import { ship_view } from './ship.js';
import { crisis_now } from './leaf.js';
import { best_research } from './research.js';

const PAUSE = 90, // seconds between two lessons
  FIRST = 25, // after the opening
  STAND = 150, // so long it stands there, then it waits for another day
  AGAIN = 600,
  FIGHT = { pause: 14, stand: 40, again: 60 };

// var: other files may bring lessons while this one is still being loaded
export var LESSONS = LESSONS || [];
var ROW = ROW || {};
export function add_lessons(rows) {
  LESSONS ||= [];
  ROW ||= {};
  for (const r of rows) {
    if (ROW[r.id]) throw new Error(`add_lessons: ${r.id} is there already`);
    LESSONS.push((ROW[r.id] = { age: 1, pri: 5, light: [], well: 'Good. You will not hear about it again.', ...r }));
  }
  LESSONS.sort((a, b) => b.pri - a.pri || (a.id < b.id ? -1 : 1));
}

// ---------------------------------------------------------------- small questions
// Only what is in the save: never problems(), which remembers for the page and is slow
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  P = (c, id) => c.places.get(id),
  name = (c, x) => P(c, x.id)?.name || 'it',
  mine = (c) => c._list().filter((q) => q.owner === 'you' && q.kind !== 'site'),
  armies = (c) => [...c.armies.values()].filter((a) => a.owner === 'you'),
  near = (c, ok) => {
    const s = seat(c).p;
    let best = null;
    for (const q of c._list()) if (q.owner !== 'you' && known_place(c, q.id) && ok(q) && (!best || dist(q.p, s) < dist(best.p, s))) best = q;
    return best ? { id: best.id } : null;
  },
  has_kind = (c, kind) => mine(c).find((q) => stands(c, q).n[kind]),
  met = (c, ok) => {
    for (const l of c.lords.values()) if (l.alive && rel(c, 'you', l.id).met && ok(l, rel(c, l.id, 'you'))) return { id: l.id };
    return null;
  },
  builds =
    (...kinds) =>
    (m) =>
      m.do === 'build' && kinds.includes(m.cmd?.kind),
  role = (r) => (m) => m.do === 'raise' && row_of(m.kind)?.role === r,
  can_raise = (r) => (c) => {
    const k = pick_kind(c, 'you', r);
    return k && row_of(k)?.role === r && c.preview({ do: 'raise', place: seat_id(c), kind: k, n: 1 }).ok ? { k } : null;
  },
  raise_light = (c, x) => [`raise-${x.k}-1`, `raise-${x.k}-5`, 'door-army'],
  tile = (tab, id) => [`tile-${id}`, `build-tab-${tab}`, 'door-build'],
  low = (s) => s.charAt(0).toLowerCase() + s.slice(1);

// ---------------------------------------------------------------- the first age
add_lessons([
  {
    id: 'aims',
    pri: 99,
    basic: 1,
    when: (c) => (c.play.aims.length ? {} : null),
    say: () => 'You are free now. This line always says what is worth doing next. Press it to see all three aims.',
    go: 'aims',
    saw: 'aims',
    page: 'x_aims',
    well: 'Three aims, and nobody to hurry you.',
  },
  {
    id: 'council',
    pri: 90,
    basic: 1,
    // the opening has asked about the farms: this one is about the next job, and shows the page
    when: (c) => {
      const r = c.t > c.play.open.x.over + 200 && rows_of(c).find((q) => q.open && q.id !== 'food' && q.mode === 'me');
      return r ? { id: r.id } : null;
    },
    say: (c, x) =>
      `You do not have to do it all. Let somebody look after the ${low(rows_of(c).find((r) => r.id === x.id)?.name || 'work')}: check "They do it".`,
    light: (c, x) => [`row-${x.id}-do`, 'tab-kingdom-council', 'door-kingdom'],
    go: 'kingdom:council',
    by: (m, c) => !c.play.open.on && (m.do === 'row' || m.do === 'member'),
    page: 'x_ticks',
    well: 'They do it now. You can take it back with one check.',
  },
  {
    id: 'learn',
    pri: 88,
    basic: 1,
    when: (c) => (c.research && !c.research.now && !c.research.queue.length && best_research(c) ? {} : null),
    say: () => 'Nobody studies anything now. Choose a new invention and press it.',
    light: ['shortest', 'tab-kingdom-learning', 'door-kingdom'],
    go: 'kingdom:learning',
    by: (m, c) => !c.play.open.on && m.do === 'research', // the letter of the opening does not show the page
    page: 'x_learn',
    well: 'The old people have begun to read. Loudly.',
  },
  {
    id: 'meals',
    pri: 86,
    basic: 1,
    when: (c) => (seat(c).food_days < 3 && seat(c).rations > 0 ? { id: seat_id(c) } : null),
    say: (c) => `Food for ${Math.max(0, Math.floor(seat(c).food_days))} day/days only. Small meals make it last: press your city, More, then Small.`,
    light: ['card-rations-0', 'card-more', 'city'],
    go: (c, x) => 'place:' + x.id,
    by: (m) => m.do === 'rations',
    page: 'x_food',
    well: 'They grumble, but they eat every day.',
  },
  {
    id: 'tax',
    pri: 80,
    basic: 1,
    when: (c) =>
      seat(c).mood < 48 && seat(c).tax > 1
        ? { id: seat_id(c), n: 1 }
        : seat(c).store.gold < 60 && seat(c).tax < 2 && seat(c).mood > 62
          ? { id: seat_id(c), n: 2 }
          : null,
    say: (c, x) =>
      x.n === 1
        ? 'Your people are unhappy. Lower the tax for a while: press your city, then Light.'
        : 'Gold is short and people are happy. A fair tax will not hurt them: press your city, then Fair.',
    light: (c, x) => [`card-tax-${x.n}`, 'city'],
    go: (c, x) => 'place:' + x.id,
    by: (m) => m.do === 'tax',
    page: 'x_gold',
    well: 'Taxes and moods pull on the same rope. Look at both.',
  },
  {
    id: 'why',
    pri: 70,
    basic: 1,
    when: (c) => (seat(c).mood < 60 ? { id: seat_id(c) } : null),
    say: (c) => `Mood ${Math.round(seat(c).mood)} of 100. Why? Press your city, then the line about the mood. Every such line has its reasons.`,
    light: ['fact-0', 'city'],
    go: (c, x) => 'place:' + x.id,
    saw: 'why',
    page: 'x_mood',
    well: 'That works for food, gold and soldiers too.',
  },
  {
    id: 'trade',
    pri: 66,
    basic: 1,
    when: (c) => (has_kind(c, 'market') && c.preview({ do: 'trade', place: seat_id(c), buy: 'wood', n: 10 }).ok ? {} : null),
    say: () => 'Your market is open. Buy what you lack there, and sell what you have too much of.',
    light: ['buy-wood', 'tab-world-trade', 'door-world'],
    go: 'world:trade',
    by: (m) => m.do === 'trade' || m.do === 'buy_key',
    page: 'x_trade',
    well: 'Fair weight, more or less.',
  },
  {
    id: 'gate',
    pri: 84,
    basic: 1,
    when(c) {
      const q = mine(c).find((q) => ringed(c.land, q) && ![...c.land.of_place(q.id)].some((k) => k.kind === 'gate' && !k.dead));
      return q ? { id: q.id } : null;
    },
    say: (c, x) => `The wall of ${name(c, x)} has no gate, so nobody gets out to the fields. Put a gate on it.`,
    light: tile('walls', 'gate'),
    go: (c, x) => `at:${x.id}:build:walls`,
    by: (m) => m.do === 'build' && m.cmd?.do === 'gate',
    page: 'x_walls',
    well: 'It opens for your own people and for nobody else.',
  },
  {
    id: 'improve',
    pri: 55,
    basic: 1,
    when(c) {
      if (seat(c).upgrades?.length) return null;
      // the first of these that stands is enough to ask: the price is the same for all of a kind, and asking is slow
      const L = c.land.of_place(seat_id(c)).filter((q) => !q.dead && (q.level || 1) === 1),
        q = ['woodcutter', 'farm', 'quarry'].map((k) => L.find((x) => x.sub === k)).find(Boolean),
        o = q && upgrade_info(c, q.id)?.options?.[0];
      if (o && c.preview(o.order).ok) return { id: seat_id(c), q: q.id, k: q.sub };
      return null;
    },
    say: (c, x) => `You need not build everything new. Press this ${low(Defs.HOUSE[x.k].name)}, then Improve: it will bring more.`,
    light: ['card-improve'],
    go: (c, x) => 'piece:' + x.q,
    at: (c, x) => c.land.pieces.get(x.q)?.p,
    by: (m) => m.do === 'upgrade' || m.do === 'upgrade_all',
    page: 'x_build',
    well: 'It has two steps to go. The second is always a choice.',
  },
  {
    id: 'road',
    pri: 60,
    when(c) {
      const s = seat(c),
        q = mine(c)
          .filter((q) => q !== s && dist(q.p, s.p) < 220 && !joined_by(c, s.id, q.id))
          .sort((a, b) => dist(a.p, s.p) - dist(b.p, s.p))[0];
      return q && s.store.stone > 90 && !c.ways.some((w) => w.owner === 'you' && w.kind !== 'track') ? { id: q.id } : null;
    },
    say: (c, x) => `A road to ${name(c, x)} makes soldiers and carts twice as fast. Pick the road tool, then press both places.`,
    light: tile('roads', 'way_road'),
    go: 'build:roads',
    by: (m) => m.do === 'way',
    page: 'x_roads',
    well: 'Your enemies may use it too. Such is life.',
  },
  {
    id: 'look',
    pri: 72,
    when(c) {
      const q = place(c, c.play.open.x.castle);
      return q && q.owner !== 'you' && intel_of(c, 'you', q.id).lvl < 3 && c.preview({ do: 'scout', target: q.id }).ok ? { id: q.id } : null;
    },
    say: (c, x) => `Who sits in ${name(c, x)}, and how many? Send scouts to count them before you send soldiers.`,
    light: ['card-look', 'plan-scout'],
    go: (c, x) => 'place:' + x.id,
    by: (m) => m.do === 'scout',
    page: 'x_look',
    well: 'They will be back soon. What they saw grows old, so do not wait too long.',
  },
  {
    id: 'plan',
    pri: 62,
    when(c) {
      const q = place(c, c.play.open.x.castle);
      return q && q.owner !== 'you' && !q.siege && !c.ops.some((o) => o.by === 'you' && !o.result) && c.play.learned.look !== undefined
        ? { id: q.id }
        : null;
    },
    say: (c, x) => `Plan it before you march. This table shows your chance at ${name(c, x)}, what is missing, and a button to fix it.`,
    light: ['plan-go'],
    go: (c, x) => 'plan:' + x.id,
    saw: 'plan',
    by: (m) => m.do === 'op_go',
    page: 'x_plan',
    well: 'Try another strategy there and watch the chance change.',
  },
  {
    id: 'siege',
    pri: 92,
    when(c) {
      const o = c.ops.find((o) => o.by === 'you' && o.stage === 'choose' && !o.result);
      return o ? { id: o.to, op: o.id } : null;
    },
    say: (c, x) => `Your men stand around ${name(c, x)}. Storm the walls now, or let hunger do the work? Answer at the right.`,
    light: (c, x) => [`now-op-${x.op}`],
    go: (c, x) => 'place:' + x.id,
    by: (m) => ['op_choice', 'siege', 'storm'].includes(m.do),
    page: 'x_siege',
    well: 'Hunger costs time, a storm costs men. Both work.',
  },
  {
    id: 'hold',
    pri: 91,
    when(c) {
      const q = mine(c).find((q) => q.rule === '' && q.id !== seat_id(c) && !q.siege);
      return q ? { id: q.id } : null;
    },
    say: (c, x) => `${name(c, x)} is yours, but its people are not yet. Say how you will rule them: gifts, their own headman, or a hard hand.`,
    light: ['card-local', 'card-buy'],
    go: (c, x) => 'place:' + x.id,
    by: (m) => m.do === 'rule',
    page: 'x_hold',
    well: 'Now give it time, food and a few guards.',
  },
  {
    id: 'unrest',
    pri: 78,
    when(c) {
      const q = mine(c).find((q) => q.id !== seat_id(c) && q.rule !== '' && (q.calm ?? 100) < 45);
      return q ? { id: q.id } : null;
    },
    say: (c, x) => `${name(c, x)} is restless. The map can show where people are angry: press Unrest.`,
    light: ['view-unrest', 'tab-world-map', 'door-world'],
    go: 'world:map',
    saw: 'unrest',
    page: 'x_hold',
    well: 'Red places need guards, food or a kinder hand.',
  },
  {
    id: 'join',
    pri: 58,
    when: (c) =>
      near(c, (q) => q.kind === 'village' && q.owner === '' && !q.siege && c.preview({ do: 'talk', place: q.id, what: 'gift', gold: 40 }).ok),
    say: (c, x) => `${name(c, x)} belongs to nobody. A gift makes them like you, and one day they join you without a fight.`,
    light: ['card-join', 'card-gift'],
    go: (c, x) => 'place:' + x.id,
    by: (m, c) => m.do === 'talk' && !m.lord && (m.what === 'join' || c.places.get(m.place)?.owner !== 'you'),
    page: 'x_villages',
    well: 'Friends are cheaper than soldiers.',
  },
  {
    id: 'kings',
    pri: 57,
    when: (c) => met(c, (l, r) => !at_war(c, 'you', l.id) && r.feel > -10 && !rel(c, 'you', l.id).pact.trade),
    say: (c, x) => `${c.who(x.id)} is not your enemy yet. Ask for a trade pact: gold for both of you, every day.`,
    light: ['talk-trade', 'door-world'],
    go: (c, x) => 'world:kings:' + x.id,
    by: (m, c) => m.do === 'deal' && (m.by || 'you') === 'you',
    page: 'x_kings',
    well: 'A no costs nothing. Ask again when they like you more.',
  },
  {
    id: 'hero',
    pri: 54,
    when(c) {
      const h = [...c.heroes.values()].find((h) => !h.dead && !h.hurt && !h.army),
        a = h && armies(c).find((a) => !a.hero && !a.sea && !a.fight && a.order?.do !== 'explore' && count(a.units) >= 8);
      return a && c.preview({ do: 'hero', hero: h.id, army: a.id }).ok ? { h: h.id, a: a.id } : null;
    },
    say: (c, x) =>
      `${c.heroes.get(x.h)?.name} has nobody to lead. Send ${c.heroes.get(x.h)?.sex === 'm' ? 'him' : 'a hero'} along with this army: men fight better that way.`,
    light: (c, x) => [`lead-${x.h}`, `army-row-${x.a}`, 'door-army'],
    go: (c, x) => 'army:send:' + x.a,
    by: (m) => m.do === 'hero',
    page: 'x_heroes',
    well: 'They stand straighter already.',
  },
  {
    id: 'general',
    pri: 52,
    when: (c) => (is_open(c, 'war') && !c.council.seat?.war ? {} : null),
    say: () => 'You have no general. Give somebody the seat: a good one moves sooner and makes fewer mistakes in a fight.',
    light: ['member-war', 'tab-kingdom-council', 'door-kingdom'],
    go: 'kingdom:council',
    by: (m) => m.do === 'member' && m.what === 'seat',
    is: (c) => !!c.council.seat?.war,
    page: 'x_people',
    well: 'Each battle teaches a little more.',
  },
  {
    id: 'many',
    pri: 45,
    when: (c) => (mine(c).length >= 5 ? {} : null),
    say: () => 'You have many places now. Check several in this list and give one order to all of them.',
    light: ['tick-all', 'tab-kingdom-cities', 'door-kingdom'],
    go: 'kingdom:cities',
    by: (m) => m.do === 'many',
    page: 'x_many',
    well: 'One word, many doors.',
  },
  {
    id: 'spies',
    pri: 40,
    when: (c) =>
      spy_places(c) && c.spies?.offer?.length && met(c, () => true) && c.preview({ do: 'spy', what: 'hire', id: c.spies.offer[0].id }).ok
        ? met(c, () => true)
        : null,
    say: () => 'Somebody quiet is looking for work. A spy sees what kings hide: hire one under Kings, Spies.',
    light: (c) => [`spy-hire-${c.spies?.offer?.[0]?.id ?? 0}`, 'king-spies', 'door-world'],
    go: (c, x) => 'world:kings:' + x.id,
    by: (m) => m.do === 'spy',
    page: 'x_spies',
    well: 'You did not hear it from me.',
  },
  {
    id: 'quay',
    pri: 50,
    when(c) {
      const q = mine(c).find(
        (q) =>
          !harbour_of(c, q) && dock_spot(c, q),
      );
      return q ? { id: q.id } : null;
    },
    say: (c, x) => `${name(c, x)} lies at the sea. A dock on the shore opens it for ships.`,
    light: tile('roads', 'quay'),
    go: (c, x) => `at:${x.id}:build:roads`,
    by: builds('quay'),
    page: 'x_sea',
    well: 'The gulls have found it already.',
  },
  {
    id: 'ship',
    pri: 51,
    when(c) {
      const q = has_kind(c, 'shipyard');
      return q && harbour_of(c, q) && !q.dock?.length && !count(q.ships) ? { id: q.id } : null;
    },
    say: (c, x) => `The shipyard of ${name(c, x)} waits for work. Build your first ship there.`,
    light: (c) => ['ship-build-cog', 'ship-build-cutter', 'card-harbour'],
    go: (c, x) => 'page:harbour:' + x.id,
    by: (m) => m.do === 'fleet' && m.what === 'build',
    page: 'x_sea',
    well: 'She will float. The carpenter is almost sure.',
  },
  {
    id: 'aboard',
    pri: 49,
    when(c) {
      const q = mine(c).find((q) => count(q.ships) > 0 && harbour_of(c, q));
      return q ? { id: q.id } : null;
    },
    say: (c, x) => `Ships lie ready in ${name(c, x)}. Put soldiers aboard and send them to sea: walls are often weak on that side.`,
    light: ['sea-go', 'card-harbour'],
    go: (c, x) => 'page:harbour:' + x.id,
    by: (m) => ['load', 'land'].includes(m.do) || (m.do === 'fleet' && m.units),
    page: 'x_sea',
    well: 'Click a coast to send them there.',
  },
  {
    id: 'project',
    pri: 75,
    when(c) {
      const [a, , r] = age_door(c).rows;
      return r && a.n >= a.of && r.n === 0 && !c.projects?.you?.id && c.preview({ do: 'project', what: 'start' }).ok ? {} : null;
    },
    say: () => 'One huge project opens the door to the next age. It takes five steps, and carts must reach it safely. Begin it.',
    light: ['project-start', 'tab-kingdom-learning', 'door-kingdom'],
    go: 'project',
    by: (m) => m.do === 'project',
    page: 'x_project',
    well: 'Other kings will hear of it. Keep an eye on the roads.',
  },
  {
    id: 'age',
    pri: 95,
    when: (c) => (age_door(c).ok && c.age < 7 ? {} : null),
    say: () => 'All is ready for a new age. You choose who of your family rules in it, and nothing you built is lost.',
    light: ['age-begin', 'age-go', 'tab-kingdom-learning', 'door-kingdom'],
    go: 'age',
    by: (m) => m.do === 'age',
    page: 'x_ages',
    well: 'The old crown fits.',
  },
]);

// ---------------------------------------------------------------- the ages after it
add_lessons([
  {
    id: 'districts',
    age: 2,
    pri: 82,
    when: (c) => (c.age >= 2 && seat(c).people >= 100 ? {} : null),
    say: () => 'A city this big is painted, not built house by house. Take Homes and drag over free ground.',
    light: ['paint-homes', 'build-tab-districts', 'build-tab-homes', 'door-build'],
    go: 'build:districts',
    by: (m) => m.do === 'district' && !!m.blocks,
    page: 'x_districts',
    well: 'The blocks fill by themselves.',
  },
  {
    id: 'modern',
    age: 2,
    pri: 48,
    when: (c) =>
      era_of(c, 'you') &&
      mine(c).some((q) => {
        if (q.siege || q.modern?.length) return false;
        const all = Object.values(stands(c, q).n).reduce((a, n) => a + n, 0);
        return old_buildings(c, q).n >= Math.max(2, all * 0.15);
      })
        ? {}
        : null,
    say: () => 'Many buildings are from the old days. Houses renew themselves, the rest waits for your word: press the button beside them.',
    light: ['fixall-old_buildings', 'tab-kingdom-cities', 'door-kingdom'],
    go: 'kingdom:cities',
    by: (m) => m.do === 'modernize',
    page: 'x_build',
    well: 'The oldest streets stay as they are.',
  },
  {
    id: 'guns',
    age: 2,
    pri: 65,
    when: (c) => (c.age >= 2 ? can_raise('gun')(c) : null),
    say: () => 'Old walls fall to cannon. Build a few cannon before your next siege, and keep men beside them.',
    light: raise_light,
    go: 'army:raise:home',
    by: role('gun'),
    page: 'x_men',
    well: 'Do not stand in front of them.',
  },
  {
    id: 'ally',
    age: 2,
    pri: 44,
    when: (c) => (c.age >= 2 ? met(c, (l, r) => r.feel >= 30 && !at_war(c, 'you', l.id) && !rel(c, 'you', l.id).pact.ally) : null),
    say: (c, x) => `${c.who(x.id)} likes you. An alliance means you fight your wars together. Ask.`,
    light: ['talk-ally', 'talk-defend', 'talk-more', 'door-world'],
    go: (c, x) => 'world:kings:' + x.id,
    by: (m) => m.do === 'deal' && ['ally', 'defend'].includes(m.kind),
    page: 'x_kings',
    well: 'They will call on you too. Come when they do.',
  },
  {
    id: 'keys',
    age: 2,
    pri: 63,
    when(c) {
      const k = c.age >= 2 && (KEY_GOODS[c.age] || []).find((k) => !(c.vault.keys[k] > 0) && !(c.vault.sum?.keys?.[k]?.got > 0));
      return k ? { k } : null;
    },
    say: (c, x) => `This age runs on ${low(name_of(x.k))}, and you have none. The list shows who sells it.`,
    light: (c, x) => [`buy-${x.k}`, 'tab-world-trade', 'door-world'],
    go: (c, x) => 'world:trade:' + x.k,
    by: (m) => m.do === 'buy_key' || (m.do === 'deal' && m.kind === 'goods'),
    page: 'x_keys',
    well: 'A mine of your own is better than a friendly price.',
  },
  {
    id: 'rail',
    age: 3,
    pri: 70,
    when: (c) => (opened(c, 'rail') && mine(c).length > 1 ? {} : null),
    say: () => 'Trains carry men and goods across the land in no time. See what the first railway takes.',
    light: () => tile('roads', 'way_rail'),
    go: 'rail',
    by: (m) => m.do === 'way' && m.kind === 'rail',
    page: 'x_roads',
    well: 'Guard them. A broken rail stops everything.',
  },
  {
    id: 'power',
    age: 3,
    pri: 74,
    when: (c) => (mine(c).some((q) => q.power?.need > 0 && q.power.part < 0.96) ? {} : null),
    say: () => 'Your machines stand still half the day: there is too little power. Build a power house.',
    light: ['door-build'],
    go: 'build:needed',
    by: builds('coalplant', 'oilplant', 'reactor', 'wind', 'fusion'),
    page: 'x_power',
    well: 'Light in every window.',
  },
  {
    id: 'smoke',
    age: 3,
    pri: 50,
    when: (c) =>
      c.age >= 3 && c.age <= 5 && (c.districts || []).some((d) => d.kind === 'works' && c.places.get(d.place)?.owner === 'you') ? {} : null,
    say: () => 'Factories smoke, and people beside them cough. Paint gardens between the works and the homes.',
    light: ['paint-green', 'build-tab-districts', 'build-tab-homes', 'door-build'],
    go: 'build:districts',
    by: (m, c) => m.do === 'district' && (m.kind === 'green' || c.districts?.find((d) => d.id === m.id)?.kind === 'green'),
    page: 'x_districts',
    well: 'You can hear birds again.',
  },
  {
    id: 'shells',
    age: 3,
    pri: 56,
    when: (c) => (c.age >= 3 ? can_raise('gun')(c) : null),
    say: () => 'Nobody runs over open ground against rifles anymore. Let big guns shoot first, then send the men.',
    light: raise_light,
    go: 'army:raise:home',
    by: (m, c) => c.age >= 3 && role('gun')(m),
    page: 'x_men',
    well: 'In a fight, their button is called Guns.',
  },
  {
    id: 'planes',
    age: 4,
    pri: 68,
    when(c) {
      const q = c.age >= 4 && (has_kind(c, 'airfield') || has_kind(c, 'airport'));
      return q ? { id: q.id } : null;
    },
    say: (c, x) => `The airfield of ${name(c, x)} is empty. Build planes there: they look, guard and strike by themselves or when you say so.`,
    light: ['card-buy-fighter', 'card-buy-eye'],
    go: (c, x) => 'kind:airfield,airport:' + x.id,
    by: (m) => m.do === 'air' && m.what === 'build',
    page: 'x_air',
    well: 'Look up.',
  },
  {
    id: 'airfield',
    age: 4,
    pri: 60,
    when: (c) => (opened(c, 'airfield') && !has_kind(c, 'airfield') ? {} : null),
    say: () => 'You know how to fly now. Build an airfield: enemies with planes will not wait for you.',
    light: tile('war', 'sky'),
    go: 'build:war:airfield',
    by: builds('airfield'),
    page: 'x_air',
    well: 'The cows have been told.',
  },
  {
    id: 'skyguns',
    age: 4,
    pri: 58,
    when: (c) => (opened(c, 'aaguns') && !has_kind(c, 'aaguns') && met(c, (l) => at_war(c, 'you', l.id)) ? {} : null),
    say: () => 'You are at war, and war comes from above now. Put guns that point at the sky beside your city.',
    light: tile('war', 'bell'),
    go: 'build:war:aaguns',
    by: builds('aaguns', 'shelter'),
    page: 'x_air',
    well: 'People sleep better under them.',
  },
  {
    id: 'highway',
    age: 5,
    pri: 52,
    when: (c) => (opened(c, 'highway') && mine(c).length > 1 ? {} : null),
    say: () => 'Trucks and tanks race along a highway. Pick the road tool and choose Highway.',
    light: ['way-kind-highway', ...tile('roads', 'way_road')],
    go: 'build:roads',
    by: (m) => m.do === 'way' && m.kind === 'highway',
    page: 'x_roads',
    well: 'Mind the toll booth.',
  },
  {
    id: 'governor',
    age: 5,
    pri: 47,
    when(c) {
      const L = c.age >= 5 ? reach(c).beyond : [];
      return L.length ? { id: L[0] } : null;
    },
    say: (c, x) => `Your word no longer reaches ${name(c, x)}. Let somebody decide there: check "They do it" for the cities far away.`,
    light: ['tab-kingdom-council', 'door-kingdom'],
    go: 'kingdom:council',
    by: (m) => (m.do === 'row' && !!m.place && m.mode === 'do') || (m.do === 'rule' && !!m.governor),
    page: 'x_hold',
    well: 'Somebody has to live there. Now somebody does.',
  },
  {
    id: 'embargo',
    age: 5,
    pri: 42,
    when: (c) => (c.age >= 5 ? met(c, (l, r) => r.feel < -20 && !at_war(c, 'you', l.id)) : null),
    say: (c, x) => `${c.who(x.id)} wishes you ill. You can hurt a king without a war: stop all trade with him.`,
    light: ['talk-embargo', 'talk-more', 'door-world'],
    go: (c, x) => 'world:kings:' + x.id,
    by: (m) => m.do === 'deal' && ['embargo', 'shut'].includes(m.kind),
    page: 'x_kings',
    well: 'It costs you a little too. It costs him more.',
  },
  {
    id: 'weary',
    age: 5,
    pri: 61,
    when: (c) => (c.age >= 5 && (c.weary?.you || 0) > 45 ? met(c, (l) => at_war(c, 'you', l.id)) : null),
    say: (c, x) => `Your people see this war every evening and are tired of it. Offer ${c.who(x.id)} peace, or end it fast.`,
    light: ['talk-peace', 'door-world'],
    go: (c, x) => 'world:kings:' + x.id,
    by: (m) => m.do === 'deal' && m.kind === 'peace',
    page: 'x_kings',
    well: 'Whatever he says, they saw you try.',
  },
  {
    id: 'drones',
    age: 6,
    pri: 55,
    when: (c) => (c.age >= 6 ? can_raise('raider')(c) : null),
    say: () => 'Machines go where men should not. Build some of the new ones and lose fewer people.',
    light: raise_light,
    go: 'army:raise:home',
    by: (m, c) => c.age >= 6 && m.do === 'raise' && row_of(m.kind)?.age >= 6,
    page: 'x_men',
    well: 'They do not write home, and nobody has to.',
  },
  {
    id: 'hack',
    age: 6,
    pri: 53,
    when: (c) => (c.age >= 6 && (c.spies?.agents || []).some((a) => a.of === 'you' && !a.job && !a.held) ? met(c, () => true) : null),
    say: (c, x) => `Your spies sit and wait. In this age one of them can stop a factory from a chair. Give them work.`,
    light: ['spy-begin', 'king-spies', 'door-world'],
    go: (c, x) => 'world:kings:' + x.id,
    by: (m) => m.do === 'spy' && !['hire', 'dismiss'].includes(m.what),
    page: 'x_spies',
    well: 'Somewhere a light went out.',
  },
  {
    id: 'satellite',
    age: 5,
    pri: 59,
    when(c) {
      const q = ['launchpad', 'dropbase', 'skylance', 'silo']
        .map((k) => has_kind(c, k))
        .find((q) => q && c.preview({ do: 'air', what: 'sat', from: q.id, kind: 'eye' }).ok);
      return q && !sat_of(c, 'you', 'eye') ? { id: q.id } : null;
    },
    say: () => 'You can put an eye into the sky. From there you see every army that moves.',
    light: ['card-sat-eye', 'card-sats'],
    go: (c, x) => 'kind:launchpad,dropbase,skylance,silo:' + x.id,
    by: (m) => m.do === 'air' && m.what === 'sat',
    page: 'x_air',
    well: 'Smile. It sees you too.',
  },
  {
    id: 'lance',
    age: 7,
    pri: 57,
    when(c) {
      const q = c.age >= 7 && has_kind(c, 'skylance');
      return q && !sat_of(c, 'you', 'lance') && c.preview({ do: 'air', what: 'sat', from: q.id, kind: 'lance' }).ok ? { id: q.id } : null;
    },
    say: () => 'The Sky Lance strikes from above the air. Every king will hate you for using it. Having it may be enough.',
    light: ['card-sat-lance', 'card-sats'],
    go: (c, x) => 'kind:skylance:' + x.id,
    by: (m) => m.do === 'air' && ((m.what === 'sat' && m.kind === 'lance') || m.role === 'lance'),
    page: 'x_air',
    well: 'It hangs there, very quiet.',
  },
  {
    id: 'stars',
    age: 7,
    pri: 96,
    when: (c) => (c.age >= 7 && !c.over && ship_view(c).can ? {} : null),
    say: () => 'The colony ship stands ready. When she flies, your story has a good end. She waits as long as you like.',
    light: ['ship-launch', 'tab-kingdom-learning', 'door-kingdom'],
    go: 'project',
    by: (m) => m.do === 'ship' && m.what === 'launch',
    page: 'x_end',
    well: 'Look up, all of you.',
  },
]);

// ---------------------------------------------------------------- in a fight you lead or watch
const fight_of = (c) =>
    c.fights.find((f) => f.owner.includes('you') && (f.how === 'lead' || f.how === 'watch') && f.battle && !f.sea && f.battle.over === ''),
  yours = (f) => f.battle.groups.filter((g) => g.side === f.owner.indexOf('you') && g.alive > 0 && !g.quit),
  heads = (f, s) => f.battle.groups.reduce((n, g) => n + (g.side === s && g.alive > 0 && !g.quit && g.state !== 'rout' ? g.alive : 0), 0),
  in_mine = (ok) => (c) => {
    const f = fight_of(c);
    return !!f && yours(f).some((g) => g.by === 'you' && ok(g));
  };
add_lessons([
  {
    id: 'f_lead',
    fight: 1,
    pri: 90,
    when: (c) => (fight_of(c)?.how === 'watch' ? {} : null),
    say: () => 'Your general leads. If you want to give orders yourself, press Take command. If not, just watch.',
    light: ['take-command'],
    by: (m) => m.do === 'fight' && m.how === 'lead',
    page: 'x_fight',
    well: 'They look at you now.',
  },
  {
    id: 'f_send',
    fight: 1,
    pri: 80,
    when: (c) => (fight_of(c)?.how === 'lead' ? {} : null),
    say: () => 'Choose a group at the left, then right-click where it should go. Your general moves all the others.',
    light: ['group-0'],
    is: in_mine((g) => !!g.order),
    page: 'x_fight',
    well: 'That is all there is to it. The rest is courage.',
  },
  {
    id: 'f_shape',
    fight: 1,
    pri: 60,
    when(c) {
      const f = fight_of(c);
      return f?.how === 'lead' && f.battle.groups.some((g) => g.side !== f.owner.indexOf('you') && g.alive > 0 && row_of(g.kind)?.role === 'shot')
        ? {}
        : null;
    },
    say: () => 'They have archers. Choose your men, press More, then Shields: most arrows will miss.',
    light: ['order-form-shields', 'order-more', 'group-0'],
    is: in_mine((g) => g.form && g.form !== 'line'),
    page: 'x_shapes',
    well: 'Slow, but whole.',
  },
  {
    id: 'f_wall',
    fight: 1,
    pri: 70,
    when(c) {
      const f = fight_of(c);
      return f?.how === 'lead' && f.owner[1] === 'you' && f.battle.home ? {} : null;
    },
    say: () => 'Walls do not open by themselves. Choose a group and press Storm: it takes ladder, ram or hole by itself.',
    light: ['order-storm', 'group-0'],
    is: in_mine((g) => ['storm', 'ladder', 'ram'].includes(g.order?.do)),
    page: 'x_siege',
    well: 'Send the next group a little later, not together.',
  },
  {
    id: 'f_back',
    fight: 1,
    pri: 95,
    when(c) {
      const f = fight_of(c),
        s = f?.owner.indexOf('you');
      return f && f.battle.t > 30 && !(f.battle.home && s === 0) && heads(f, s) * 2.2 < heads(f, 1 - s) ? {} : null;
    },
    say: () => 'This goes badly. The flag at the left takes your men off the field. Whoever lives can fight again.',
    light: ['retreat'],
    page: 'x_fight',
    by: (m, c) => m.do === 'home' && !!fight_of(c),
    well: 'They will remember that you brought them out.',
  },
  {
    id: 'f_give',
    fight: 1,
    pri: 50,
    when(c) {
      const f = fight_of(c);
      return f?.how === 'lead' && f.battle.t > 60 && yours(f).filter((g) => g.by === 'you').length > 1 ? {} : null;
    },
    say: () => 'Too much at once? Press Give back, and your general leads these groups again.',
    light: ['give-back'],
    by: (m) => m.do === 'give' || (m.do === 'fight' && m.how === 'watch'),
    is: (c) => {
      const f = fight_of(c);
      return !!f && !yours(f).some((g) => g.by === 'you');
    },
    page: 'x_fight',
    well: 'He nods and says nothing.',
  },
]);

// ---------------------------------------------------------------- one a time
const on = (c) => c.full && c.play && !c.play.open.on && !!c.play.open.x.over;
const T_ = (c) => c.play.teach;
const knows = (c, id) => c.play.learned[id] !== undefined;
const text = (v, c, x) => (typeof v === 'function' ? v(c, x) : v);

function learn(c, id, how) {
  if (knows(c, id)) return;
  c.play.learned[id] = c.day;
  const T = T_(c);
  if (T?.id !== id) return;
  const r = ROW[id];
  T.id = '';
  T.x = null;
  T.gap = pc(c) + (r.fight ? FIGHT.pause : PAUSE);
  T.well = how === 'done' ? id : '';
  T.well_at = pc(c);
}
function later(c) {
  const T = T_(c),
    id = T.id,
    r = ROW[id];
  T.later[id] = (T.later[id] || 0) + 1;
  if (T.later[id] > 1) return learn(c, id, 'skip');
  T.id = '';
  T.x = null;
  T.rest[id] = pc(c) + (r.fight ? FIGHT.again : AGAIN);
  T.gap = pc(c) + (r.fight ? FIGHT.pause : PAUSE);
}
// every order of yours goes by here: what you do without being told, nobody has to tell you
export function lesson_heard(c, cmd) {
  if (!c.play || cmd.op) return;
  for (const r of LESSONS) if (r.by && !knows(c, r.id) && r.by(cmd, c)) learn(c, r.id, 'done');
}
export function lesson_step(c) {
  if (!on(c)) return;
  const now = pc(c);
  let T = T_(c);
  if (!T) {
    T = c.play.teach = { id: '', x: null, at: 0, gap: now + FIRST, later: {}, rest: {}, well: '', well_at: 0 };
    if (c.play.open.short) for (const r of LESSONS) if (r.basic) learn(c, r.id, 'known');
  }
  const war = !!c.fights.length && !!fight_of(c),
    r = ROW[T.id];
  if (T.id && !r) T.id = '';
  if (r) {
    if (r.is?.(c, T.x)) return learn(c, r.id, 'done');
    if (now - T.at > (r.fight ? FIGHT.stand : STAND) && (r.fight || !(war || c.dangers?.now || crisis_now(c)))) return later(c);
    if (!!r.fight !== war) {
      // a fight comes between: the lesson makes room for the lessons of a fight and comes again after it, not counted as seen
      ((T.id = ''), (T.x = null));
      return;
    }
    if (!r.fight && (c.dangers?.now || crisis_now(c))) return void (T.at += 1 / (c.play.beat?.tempo || 1)); // not shown, so it does not grow old
    if (Math.round(c.t) % 4 === 0 && !r.when(c)) {
      T.id = '';
      T.x = null;
      T.rest[r.id] = now + 60;
      T.gap = Math.max(T.gap, now + 20);
    }
    return;
  }
  if (now < T.gap && !(war && T.gap - now > FIGHT.pause)) return;
  if (!war && Math.round(c.t) % 4) return;
  for (const r of LESSONS) {
    if (!!r.fight !== war || r.age > c.age || knows(c, r.id) || T.rest[r.id] > now) continue;
    const x = r.when(c);
    if (!x) continue;
    if (r.is?.(c, x)) {
      learn(c, r.id, 'done');
      continue;
    }
    T.id = r.id;
    T.x = x;
    T.at = now;
    T.well = '';
    return;
  }
}
on_slot('lesson_step', lesson_step);

export function lesson_now(c) {
  const T = c.play && T_(c),
    r = T && ROW[T.id];
  if (!r || !on(c) || (!r.fight && (c.dangers?.now || crisis_now(c)))) return null; // these have their own words
  return {
    ...{ id: r.id, teach: 1, fight: r.fight || 0, page: r.page || '', say: r.say(c, T.x) },
    ...{ light: text(r.light, c, T.x), go: text(r.go, c, T.x) || '', at: text(r.at, c, T.x) || null, saw: r.saw || '' },
  };
}
// what is said when one is done, and when that was (the player's clock)
export const lesson_well = (c) => {
  const T = c.play?.teach;
  return T?.well && ROW[T.well]?.well ? { id: T.well, say: ROW[T.well].well, at: T.well_at } : null;
};
export const saw_open = (c) => LESSONS.filter((r) => r.saw && !knows(c, r.id));

export const LESSONS_ops = {
  weight: { learn: 0 },
  learn(c, cmd, by) {
    if (!c.play || by !== 'you') return { ok: false, why: 'There is nothing to learn here.' };
    if (cmd.how === 'known') {
      const L = (Array.isArray(cmd.ids) ? cmd.ids : []).filter((id) => typeof id === 'string' && Object.hasOwn(ROW, id));
      return { ok: true, act: () => L.forEach((id) => learn(c, id, 'known')) };
    }
    const id = cmd.id;
    if (typeof id !== 'string' || !Object.hasOwn(ROW, id)) return { ok: false, why: 'Nobody teaches that.' };
    if (cmd.how === 'skip') return T_(c)?.id === id ? { ok: true, act: () => later(c) } : { ok: false, why: 'That is over.' };
    return { ok: true, act: () => learn(c, id, 'done') };
  },
};
