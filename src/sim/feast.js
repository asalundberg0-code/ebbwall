// Feasts: a reason, food, guests. How likely it is to go well can be read before, reason by reason. A feast may be meant to decide something.
import { lady } from './marches.js';
import { Defs } from './defs.js';
import { stands, count, take_food } from './city.js';
import { feel_add, peace } from './lords.js';
import { rnd, home, season_n, alive, grown, holder, work_of, ruler, reign, sway, tie, untie, tie_of, tell_of, the, age, turn } from './people.js';
import { single, make_offers, annal } from './family.js';

const C = Defs.CITY,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  no = (why) => ({ ok: false, why });
export const TABLE = [
  { name: 'Bread and soup', food: 0.4, gold: 5, n: -1, joy: 5 },
  { name: 'A good table', food: 0.8, gold: 15, n: 1, joy: 9 },
  { name: 'Everything you have', food: 1.4, gold: 35, n: 3, joy: 14 },
];
// why you invite. on = is it true now
export const REASONS = {
  harvest: { name: 'Harvest home', on: (c) => c.season === 2, text: 'The harvest is in' },
  midwinter: { name: 'Midwinter', on: (c) => c.season === 3, text: 'The middle of the winter' },
  victory: { name: 'A victory', on: (c) => c.day - (c.house.won ?? -99) <= 3, text: 'You won a fight' },
  wedding: { name: 'A wedding', on: (c) => c.day - (c.house.wed ?? -99) <= 3, text: 'There was a wedding' },
  birth: { name: 'A child', on: (c) => c.day - (c.house.born ?? -99) <= 3, text: 'A child was born' },
  funeral: { name: 'For the dead', on: (c) => home(c).grief > 8, text: 'There is somebody to remember' },
  none: { name: 'No reason at all', on: () => true, text: '' },
};
export const AIMS = { '': 'A good evening', match: 'A match for one of the family', truce: 'A truce', feud: 'The end of a quarrel' };
export const feast_reasons = (c) => Object.keys(REASONS).filter((k) => REASONS[k].on(c));
// Everything about a feast before it is held: {ok, why, cost, rows: [{text, n}], chance 0..1, good, bad}. Changes nothing.
export function feast_look(c, cmd) {
  const h = home(c),
    H = c.house,
    T = TABLE[cmd.food],
    G = cmd.guests ?? [],
    aim = cmd.aim ?? '',
    rows = [],
    put = (text, n) => {
      if (n) rows.push({ text, n });
    };
  if (!T) return no('Soup, a good table, or everything you have?');
  if (typeof cmd.reason !== 'string' || !Object.hasOwn(REASONS, cmd.reason)) return no('What is the reason?');
  if (!REASONS[cmd.reason].on(c)) return no('That is no reason just now.');
  if (typeof aim !== 'string' || !Object.hasOwn(AIMS, aim)) return no('What should the evening decide?');
  if (c.full && aim) return no('Only a good evening. Kings make their deals on their own page.');
  if (!Array.isArray(G) || G.length > 6 || new Set(G).size !== G.length) return no('Up to six guests at your own table.');
  const who = [],
    lords = [];
  for (const id of G) {
    const p = c.folk.get(id),
      l = c.lords.get(id);
    if (p) {
      if (!alive(p) || p.away || !grown(c, p)) return no(`${p.name} cannot come.`);
      if (p.id === H.ruler) return no('You are there anyway.');
      who.push(p);
    } else if (l) {
      if (!l.alive) return no(`${l.name} rules nothing anymore.`);
      lords.push(l);
    } else return no('Nobody has that name.');
  }
  if (H.table) return no('A feast is already being prepared.');
  if (c.day - H.fed < 3)
    return no(
      'The last feast was three days ago or less. Heads still ache.'.replace(
        'three days ago or less',
        c.day === H.fed ? 'today' : c.day - H.fed === 1 ? 'yesterday' : 'two days ago',
      ),
    );
  if (h.siege) return no('Not while enemies are at the gate.');
  if (c.last_war === 2 && lords.length) return no('No lord comes to your table in the final war.');
  for (const l of lords)
    if (l.at_war && aim !== 'truce') return no(`${l.short} is at war with you. Only a truce would bring ${lady(l) ? 'her' : 'him'} here.`);
  if (aim === 'truce' && lords.length !== 1) return no("Invite only one lord, not another king's.");
  if (aim === 'truce' && lords[0].truce > c.t + 600) return no('You have a truce already.');
  const match = aim === 'match' ? c.folk.get(cmd.who) : null;
  if (aim === 'match' && !(match && match.kin && single(c, match)))
    return no('A match for whom? It must be somebody of your family, grown and single.');
  let pair = null;
  for (const a of who) for (const b of who) if (a.id < b.id && tie_of(a, b.id, 'feud')) pair ||= [a, b];
  if (aim === 'feud' && !pair) return no('Ask two people who are quarreling.');
  const mouths = Math.floor(h.people),
    food = Math.round(mouths * T.food),
    gold = T.gold + 10 * lords.length,
    cost = { food, gold },
    r = reign(c),
    t = r?.traits || [];
  put(T.name, T.n);
  if (cmd.reason !== 'none') put(REASONS[cmd.reason].text, 2);
  else put('Nobody knows what it is for', -1);
  if (h.hungry > 0.05) put('People are hungry and watch you eat', -5);
  else if (h.food_days < 5 && cmd.food > 0) put('They count what you are eating', -2);
  if (t.includes('merry')) put(`${r.name} is merry`, 2);
  if (t.includes('kind') || t.includes('generous')) put(`${r.name} fills the plates of others first`, 1);
  if (t.includes('hot')) put(`${r.name} has a temper after the third cup`, -1);
  if (t.includes('gloomy')) put(`${r.name} makes a speech`, -1);
  const b = holder(c, 'brewer');
  if (b) put(`${the(b)}`, Math.round((work_of(c, b) - 5) / 2));
  else if (!stands(c, h).n.tavern) put('No tavern: the ale is bought, and thin', -1);
  for (const a of who) {
    for (const q of who) if (a.id < q.id && tie_of(a, q.id, 'feud')) put(`${a.name} and ${q.name} at one table`, aim === 'feud' ? -1 : -3);
    if (a.mood < 26) put(`${a.name} is bitter`, -2);
  }
  for (const l of lords) {
    const n = l.feel < -30 ? -3 : l.feel < 0 ? -1 : l.feel > 25 ? 1 : 0;
    put(`${l.short} ${n < 0 ? 'does not like you' : 'likes you'}`, n);
  }
  if (lords.length > 1 && lords.some((l) => lords.some((o) => l.foes[o.id] > 0))) put('Two lords who are at war with each other', -4);
  if (c.danger_near(h)) put('Enemies are close', -3);
  if (c.day - H.fed < 7) put('So soon after the last one', -2);
  if (h.grief > 8 && cmd.reason !== 'funeral') put('The city is mourning', -2);
  if (match) put('Everybody knows what it is for', -1);
  if (aim === 'truce') put('Old blood', lords[0].at_war ? -2 : -1);
  const sum = rows.reduce((a, x) => a + x.n, 0),
    chance = clamp(1 / (1 + Math.exp(-sum * 0.5)), 0.05, 0.95),
    odds = Math.round(chance * 10);
  const good = {
    '': `Mood +${T.joy} for some days${who.length ? ', and your guests like you more' : ''}`,
    match: `Mood +${T.joy}, and new letters for ${match?.name}: the best house at half price`,
    truce: `Mood +${T.joy}, and a truce with ${lords[0]?.short} for half a year`,
    feud: `Mood +${T.joy}, and ${pair ? `${pair[0].name} and ${pair[1].name} are friends` : ''}`,
  }[aim];
  const bad = {
    '': 'Mood -2, and a story people will tell',
    match: `Mood -2, and ${match?.name} will not speak to you for a while`,
    truce: `Mood -2, and ${lords[0]?.short} likes you 12 less`,
    feud: 'Mood -2, and the quarrel is worse than before',
  }[aim];
  const base = { rows, chance, good, bad, cost, odds, why: `${odds} in 10 that it goes well. If so: ${good}. If not: ${bad}.` };
  if (h.store.food < food) return { ...base, ok: false, why: `It takes ${food} food, and you have ${Math.floor(h.store.food)}.` };
  if (h.store.gold < gold) return { ...base, ok: false, why: `It takes ${gold} gold at home.` };
  return { ...base, ok: true };
}
export function feast_order(c, cmd, by) {
  if (by !== 'you') return no('You cannot invite yourself.');
  const L = feast_look(c, cmd);
  if (!L.ok) return { ok: false, why: L.why, cost: L.cost || {} };
  return {
    ok: true,
    cost: L.cost,
    why: L.why,
    act: () => {
      const h = home(c),
        H = c.house,
        got = take_food(c, h, L.cost.food);
      h.store.gold -= L.cost.gold;
      H.fed = c.day;
      H.table = {
        reason: cmd.reason,
        food: cmd.food,
        guests: [...(cmd.guests || [])],
        aim: cmd.aim || '',
        who: cmd.who || '',
        chance: L.chance,
        worst: L.rows.filter((x) => x.n < 0).sort((a, x) => a.n - x.n)[0]?.text || '',
        good: got.good,
        t0: c.t,
        t1: c.t + 75,
      };
      H.rites.push({ kind: 'feast', who: H.table.guests, t0: c.t, t1: c.t + 100 });
      c.tell(
        'feast',
        turn(c, 'tables', [
          'Tables are carried out. The whole street can smell it.',
          'Every bench in the town is on the green. So is everybody who owns one.',
          'The ovens have been going since four. Dogs are arriving from other villages.',
          'Somebody is tuning a fiddle. Somebody else is asking him to stop.',
          'The long table is laid, and the first pie has already gone missing.',
        ]),
        h.p,
        'good',
      );
    },
  };
}
// The end of the evening.
export function feast_step(c) {
  const H = c.house,
    F = H.table;
  if (!F || c.t < F.t1) return;
  H.table = null;
  const h = home(c),
    T = TABLE[F.food],
    well = rnd(c) < F.chance,
    who = F.guests.map((id) => c.folk.get(id)).filter(alive),
    l = c.lords.get(F.guests.find((id) => c.lords.has(id))),
    m = c.folk.get(F.who),
    say = (s) => c.tell('feast', s, h.p, well ? 'good' : 'bad');
  let pair = null;
  for (const a of who) for (const b of who) if (a.id < b.id && tie_of(a, b.id, 'feud')) pair ||= [a, b];
  if (well) {
    h.joy = Math.min(20, h.joy + T.joy);
    h.joy_why = 'The feast';
    for (const p of who) sway(c, p, 'feast', 'A place at your table', 12);
    if (l && F.aim !== 'truce') feel_add(c, l.id, 'feast', 'A good evening at your table', 10);
  } else {
    h.mood = Math.max(0, h.mood - 2);
    if (l && F.aim !== 'truce') feel_add(c, l.id, 'feast', 'A bad evening at your table', -8);
  }
  if (F.aim === 'match' && m && single(c, m)) {
    if (well) {
      const best = [...c.lords.values()].filter((x) => x.alive && !x.at_war).sort((a, b) => (b === l) - (a === l) || b.feel - a.feel)[0];
      make_offers(c, m, best?.id);
      say(`They danced until the candles were gone. New letters have come for ${m.name}, and one house asks only half the price.`);
    } else {
      sway(c, m, 'match', 'You showed me to the guests like a horse'.replace('me', m.sex === 'f' ? 'her' : 'him'), -18);
      say(`${m.name} saw through it by the soup, and left with the bread.`);
    }
  } else if (F.aim === 'truce' && l) {
    if (l.alive && well) {
      peace(c, l, C.day * 6);
      feel_add(c, l.id, 'peace', 'You shared bread', 12);
      annal(c, `Made a truce with ${l.short} over supper.`, 3);
      say(`${l.short} put ${lady(l) ? 'her' : 'his'} knife down beside the plate and left it there. You have a truce for half a year.`);
    } else if (l.alive) {
      feel_add(c, l.id, 'feast', 'A bad evening at your table', -12);
      say(`${l.short} stood up before the meat. The horses were already saddled.`);
    }
  } else if (F.aim === 'feud' && pair) {
    const [a, b] = pair;
    if (well) {
      untie(a, b, 'feud');
      tie(c, a, b, 'friend', 60);
      for (const p of pair) {
        sway(c, p, 'feast', 'You ended the quarrel', 10);
        tell_of(c, p, `Made it up with ${(p === a ? b : a).name} at your table.`);
      }
      say(`Somewhere after the cheese ${a.name} passed ${b.name} the salt. That was all, and it was enough.`);
    } else {
      tie(c, a, b, 'feud', 85);
      say(`${a.name} threw the first dumpling. ${b.name} threw the dish.`);
    }
  } else if (well)
    say(
      turn(c, 'feastgood', [
        'Somebody fell in the well and came out singing.',
        'The old ones danced, and the young ones watched and learned.',
        'By midnight three strangers had sworn to be brothers. By morning they had to be told.',
        'The speech was short, and was cheered for it.',
        'Two people who had not danced for years danced, not with each other, and then with each other.',
        'Children fell asleep under the tables, and were carried home by the wrong parents.',
        'There was enough. People went home saying so, as if it were a rare thing. It is.',
      ]),
    );
  else
    say(
      `It did not go well. ${F.worst ? `${F.worst}: that is what people talk about` : turn(c, 'feastbad', ['It rained into the soup', 'The fish was a mistake', 'Somebody sang all eleven verses', 'The tent came down on the speech', 'The ale ran out at eight', 'Somebody said what everybody was thinking'])}.`,
    );
  if (well && F.food === 2) annal(c, `Gave a feast that emptied the storehouse and filled the streets.`, 1.5);
}
export { count, season_n, age, ruler };
