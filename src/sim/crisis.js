// The seven crises, one in each age at most: a sign, three ways with both ends said before you choose, an end that is felt. docs/full/play.md 11.4.
//   CRISES[id] = { age, name, sign, start, ways: [3], days, can, begin, step, end, late, after }     one table, one engine (crisis_step)
//       ways: { id, text, say(c, K) -> help, p(c, K) -> chance or 0, gold(c, K), need(c, K) -> why not, go(c, K) }. The last one is what silence means, and it can always be done
//       end(c, K) -> '' | 'won' | 'lost'; after `days` days late(c, K) says how it ended. So each of them ends in time
//   { do:'crisis', pick }     the answer of the letter. Chances and prices are those that stood in the letter
//   crisis_line(c)            { id, text, p, hot } for the next line, or null
//   crisis_now(c)  (leaf.js)  one is under way: then no danger comes and no bet can be dared, and the other way round
// c.crisis = { id, age, stage: 'sign' | 'on' | 'after', t, pick, x }, kept until the next one. Only plain things in x:
//   x = { t0: it began, t1: it ends at the latest, pc0, who, realms, W: {way: {p, gold, help}}, luck, wars: [[a, b]] it began, on: [rows that last], how, ... }
//   x.on = rows as in c.dangers.on ({ all | place, k, until | age, x: { work, mood, power, trade, text } }): danger.js adds them to the sums
// It comes only through the pace keeper. The luck follows from the seed: loading again never throws the dice twice. Who comes: crisis_force in power/race.js.
import { Defs } from './defs.js';
import { AGE_LEN, cost_of_age } from './eras.js';
import { crisis_now, n_many } from './leaf.js';
import { stands, count } from './city.js';
import { seat, seat_id } from './seat.js';
import { on_slot, pc, power_event, show } from './slots.js';
import { add_source, in_fight } from './pace.js';
import { ask_player, add_ask } from './decide.js';
import { add_news } from './news.js';
import { forget } from './upgrade.js';
import { vet_drop } from './war.js';
import { is_wonder } from './wonders.js';
import { intel_set } from './intel.js';
import { gets_through, sat_of } from './air.js';
import { NUKE, strike_now } from './nuke.js';
import { ruler, sway } from './people.js';
import { hard } from './difficulty.js';
import { fall_ill } from './family.js';
import { JOBS8 } from './council/jobs.js';
import { dice, one, sits, skill_at } from './council/members.js';
import { crisis_force } from './power/race.js';
import { road_before } from './power/ops.js';
import { levy, places_of, seat_of, strength } from './power/realms.js';
import { faith_add, feel_add2, hand, hand_over, meet, rel } from './power/relations.js';
import { perk } from './power/kingdoms.js';
import { at_war, kneel, over_of, war_start } from './power/wars.js';
import { crowns } from './power/turn.js';

add_news({ crisis: { w: 2, stop: 'crisis' } });
const DAY = Defs.CITY.day,
  MINUTE = AGE_LEN / 170, // an age is about 170 minutes of your time
  FROM = 77 * MINUTE, // in the age
  EARLY = 90 * MINUTE, // in the game
  SIGN = 2 * DAY,
  WAIT = 2 * DAY, // so much longer it waits for a fight of yours to end
  UNREAD = 300, // seconds of your clock a letter may wait for room
  TTL = 240,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  no = (why) => ({ ok: false, why }),
  E = (c) => cost_of_age(c.age),
  five = (n) => Math.round(n / 5) * 5;

// ---------------------------------------------------------------- chances, as people say them
const ODDS = [
  [1, 6],
  [1, 4],
  [1, 3],
  [2, 5],
  [1, 2],
  [3, 5],
  [2, 3],
  [3, 4],
  [4, 5],
  [9, 10],
].map(([a, b]) => ({ p: a / b, text: `${a} in ${b}` }));
const near = (p) => ODDS.reduce((a, o) => (Math.abs(o.p - p) < Math.abs(a.p - p) ? o : a));
const skill = (c, job) => skill_at(c, job) || 4; // nobody sits there: your clerks do what they can

// ---------------------------------------------------------------- who and where
const name = (c, id) => (id ? c.who(id) : 'Somebody');
const kings = (c) => [...c.lords.keys()].filter((id) => c.lords.get(id).alive && !over_of(c, id));
const lives = (c, id) => !!id && !!c.lords.get(id)?.alive;
const towns = (c) =>
  c
    ._list()
    .filter((q) => q.owner === 'you' && q.kind !== 'site')
    .sort((a, b) => b.people - a.people || (a.id < b.id ? -1 : 1));
const big = (c) => towns(c).filter((q) => q.kind !== 'village' || q === seat(c));
const list = (L) => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`);
const all_feel = (c, n, text, but = '') => {
  for (const id of c.lords.keys()) if (id !== but && rel(c, id, 'you').met) feel_add2(c, id, 'you', 'crisis', text, n);
};
function truce(c, id, days) {
  meet(c, id, 'you');
  for (const r of [rel(c, id, 'you'), rel(c, 'you', id)]) r.truce = Math.max(r.truce, c.t + days * DAY);
  const l = c.lords.get(id);
  if (l.goal?.to === 'you') l.goal = null;
}
// wars that begin inside f are wars of this crisis, and end with it
function wars_in(c, K, f) {
  const ids = ['you', ...c.lords.keys()],
    was = new Set(),
    pairs = (g) => ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => at_war(c, a, b) && g(a, b)));
  pairs((a, b) => was.add(a + b));
  f();
  pairs((a, b) => !was.has(a + b) && K.x.wars.push([a, b]));
}
function peace(c, K, id = '') {
  for (const [a, b] of K.x.wars)
    if ((!id || a === id || b === id) && at_war(c, a, b)) power_event(c, { kind: 'peace', by: b, to: a, n: 6, x: { truce: 6, told: 1 } });
  if (id) K.x.wars = K.x.wars.filter((w) => !w.includes(id));
}
const his_ops = (c, id, to) => (c.ops || []).filter((o) => !o.result && o.by === id && c.places.get(o.to)?.owner === to);
const go_home = (c, id) => his_ops(c, id, 'you').forEach((o) => c.do({ do: 'op', id: o.id, what: 'stop', by: id }));
// Each king who comes has a turn of his own: three war plans in one step were 28 ms.
function call(c, K, id, text, to = '') {
  if (!K.x.go?.some((g) => g.by === id && (g.to || '') === to)) (K.x.go ||= []).push({ by: id, text, ...(to && { to }) });
}
const SHARE = 0.16, // of your strength: so many come to each of the two places
  BREAK = 0.35, // the pact breaks when less than this part of its soldiers is left
  plus_men = (g, u) => {
    for (const k in u) g[k] = (g[k] || 0) + u[k];
  };
// The kings of the pact come for two walled places of yours at once, never for the seat: those that lie nearest to them and are held by the fewest
function strikes(c, K, L) {
  const seat_ = seat_id(c),
    hit = (c.ops || []).filter((o) => !o.result && L.includes(o.by) && c.places.get(o.to)?.owner === 'you'),
    P = towns(c).filter((q) => q.id !== seat_ && !q.siege && ['castle', 'home'].includes(q.kind) && !hit.some((o) => o.to === q.id)),
    by_might = [...L].sort((a, b) => strength(c, b) - strength(c, a) || (a < b ? -1 : 1));
  for (let i = hit.length; i < 2 && P.length; i++) {
    const id = by_might.find((k) => !hit.some((o) => o.by === k) && !K.x.go?.some((g) => g.by === k)) || by_might[0],
      at = seat_of(c, id)?.p;
    if (!at) break;
    const worth = (q) => Math.hypot(q.p.x - at.x, q.p.y - at.y) * (1 + count(q.garrison) / 60),
      q = P.reduce((a, b) => (worth(b) < worth(a) ? b : a));
    P.splice(P.indexOf(q), 1);
    // They share their soldiers: each strike gets an army of its own out of all their villages, twice at most for each king
    const from = places_of(c, id)
        .filter((x) => x.kind !== 'site' && !x.siege)
        .sort((a, b) => Math.hypot(a.p.x - q.p.x, a.p.y - q.p.y) - Math.hypot(b.p.x - q.p.x, b.p.y - q.p.y) || (a.id < b.id ? -1 : 1))[0],
      more = Math.round(strength(c, 'you') * SHARE * hard(c).host),
      n = ((K.x.sent ||= {})[id] = (K.x.sent[id] || 0) + 1);
    if (from && n <= 2) plus_men(from.garrison, levy(c, id, more));
    (K.x.host ||= {})[id] = Math.round(more * 1.1);
    intel_set(c, id, q.id, 3);
    call(c, K, id, 'The pact strikes in two places at once', q.id);
  }
}
function call_step(c, K) {
  const g = K.x.go[0];
  if (lives(c, g.by) && (g.ways = (g.ways || 0) + 1) <= 3) return void road_before(c, g.by, g.to || seat_id(c)); // first the roads, one in a turn: always three, or a loaded game would differ
  K.x.go.shift();
  if (!K.x.go.length) delete K.x.go;
  if (!lives(c, g.by)) return;
  if (g.to) c.do({ do: 'op_go', by: g.by, kind: 'siege', to: g.to, reason: { key: 'crisis', text: g.text } });
  else if (at_war(c, g.by, 'you') && march(c, g.by, g.text)) (K.x.came ||= {})[g.by] = 1;
}
function march(c, id, text) {
  if (his_ops(c, id, 'you').length) return true;
  intel_set(c, id, seat_id(c), 3); // who buys that much flour has counted your men first
  return c.do({ do: 'op_go', by: id, kind: 'siege', to: seat_id(c), reason: { key: 'crisis', text } }).ok;
}

// ---------------------------------------------------------------- what lasts, and what is hurt
const lasts = (K, x, how) => void K.x.on.push({ k: 1, x, ...how });
const over = (K) => void (K.x.on = K.x.on.filter((e) => e.age));
function lose_men(c, h, share) {
  const u = h.units || h.garrison,
    gone = {};
  for (const k in u) {
    const n = k.startsWith('hero_') ? 0 : Math.min(u[k], Math.floor(u[k] * share + c.rnd()));
    if (n > 0) gone[k] = n;
  }
  if (count(gone) >= count(u)) return 0; // somebody always comes through
  vet_drop(h, gone);
  for (const k in gone) if (!(u[k] -= gone[k])) delete u[k];
  return count(gone);
}
// share of the people, and so many houses. Answers how many died
function strike(c, pl, share, houses, wreck = 0.6) {
  const L = c.land.at_place(pl.id).filter((q) => q.kind === 'house' && !q.dead && !is_wonder(q.sub)),
    n = Math.min(Math.max(0, Math.floor(pl.people) - 12), Math.floor(pl.people * share + c.rnd())),
    hit = new Set();
  for (let i = 0; i < houses && L.length; i++) {
    const q = L.splice(Math.floor(c.rnd() * L.length), 1)[0];
    q.hp = Math.max(0, q.hp - q.hp_max * wreck);
    if (q.hp <= 0) q.dead = true;
    hit.add(q.id);
    show(c, 'fire', q.p.x, q.p.y);
  }
  if (hit.size) {
    c.land.rev++;
    c._stands?.delete(pl.id);
    forget(c.land, hit, true);
  }
  if (n > 0) {
    pl.people -= n;
    pl.grief = Math.min(25, (pl.grief || 0) + 3 + (60 * n) / (pl.people + n));
  }
  return Math.max(0, n);
}
const calm = (pl, n) => void (pl.calm = clamp((pl.calm ?? 100) + n, 0, 100));
const say = (c, text, p = null, kind = '', w = 2) => c.tell('crisis', text, p, kind, w);
const planes = (c, id) => places_of(c, id).reduce((n, q) => n + ['fighter', 'strike', 'bomber'].reduce((m, k) => m + (q.air?.[k] || 0), 0), 0);
function burn_planes(c, id, share) {
  let n = 0;
  for (const q of places_of(c, id))
    for (const k of ['fighter', 'strike', 'bomber']) {
      const m = Math.ceil((q.air?.[k] || 0) * share);
      if (m) ((q.air[k] -= m), (n += m));
    }
  return n;
}

// The Winter Siege. How strong the two together are goes by how strong you were when the flour was bought, and by the level; whoever trains after the sign is better off.
// The foe brings six parts, his friend four (ops.js takes K.x.host for what each needs). Whoever comes also climbs the wall: nobody goes home without a fight.
const WINTER = { least: 24, base: 18, per: 0.75, share: [0.6, 0.4], alone: 0.75, enough: 0.6 };
function hosts(c, K) {
  const L = K.x.realms;
  K.x.all ??= Math.max(WINTER.least, WINTER.base + WINTER.per * strength(c, 'you')) * (hard(c).host ?? 1);
  K.x.host = Object.fromEntries(L.map((id, i) => [id, K.x.all * (L.length < 2 ? WINTER.alone : (WINTER.share[i] ?? 0.4))]));
  K.x.enough = Math.max(15, five(K.x.all * WINTER.enough));
}
const enough = (c, K) => `About ${K.x.enough} soldiers inside are enough to hold ${seat(c).name}, and you have ${count(seat(c).garrison)} there`;

// ---------------------------------------------------------------- the seven
const food_words = (c) => (seat(c).food_days > 30 ? 'You have food enough' : `Your food lasts ${Math.floor(seat(c).food_days || 0)} days`);
const table = {
  winter: {
    age: 1,
    name: 'The Winter Siege',
    days: 8,
    can: (c) => crisis_force(c, 1).realms.length > 0,
    sign: (c, K) =>
      `Carts of flour roll on the roads of ${name(c, K.x.realms[0])}${K.x.realms[1] ? ` and of ${name(c, K.x.realms[1])}` : ''}. Nobody buys that much flour for peace. ${enough(c, K)}. Two days are left.`,
    start: (c, K) =>
      `${list(K.x.realms.map((id) => name(c, id)))} ${K.x.realms.length > 1 ? 'come together' : 'comes'} for ${seat(c).name}. They want to sit before your gates until you are weak, and then climb the wall. ${enough(c, K)}.`,
    line: (c, K) => (K.pick === 'gates' && count(seat(c).garrison) >= K.x.enough ? food_words(c) : enough(c, K)),
    ways: [
      {
        id: 'meet',
        text: 'Meet them on the road',
        need: (c, K) => (K.x.realms.length < 2 ? 'Only one of them comes.' : ''),
        say: (c, K) =>
          `Your riders break the bridges: ${name(c, K.x.realms[1])} comes 2 days late, and you can fight them one after the other. But both come fresh and well fed. Right if you have an army.`,
        go(c, K) {
          wars_in(c, K, () => K.x.realms.forEach((id) => war_start(c, id, 'you', { key: 'crisis', text: 'They think winter will open your gates' })));
          K.x.late = { [K.x.realms[1]]: c.t + 2 * DAY };
        },
      },
      {
        id: 'buy',
        text: 'Buy the friend off',
        gold: (c) => 200 * E(c),
        need: (c, K) => (K.x.realms.length < 2 || !lives(c, K.x.realms[1]) ? 'Only one of them comes, and he does not want gold.' : ''),
        p: (c, K) => (K.x.realms[1] ? 0.75 + rel(c, K.x.realms[1], 'you').feel / 200 : 0),
        say: (c, K, o) =>
          `${o} that ${name(c, K.x.realms[1])} takes the gold and stays at home for 6 days. If not, he keeps it and comes. ${name(c, K.x.realms[0])} comes anyway and will remember it.`,
        go(c, K, won) {
          const [foe, friend] = K.x.realms;
          hand(c, 'you', friend, { gold: K.x.W.buy.gold });
          feel_add2(c, foe, 'you', 'crisis', 'Bought his friend', -10);
          if (won) {
            feel_add2(c, friend, 'you', 'crisis', 'Your gold was good', 8);
            truce(c, friend, 6);
            K.x.realms = [foe];
          }
          say(
            c,
            won ? `${name(c, friend)} has counted your gold twice and stays at home.` : `${name(c, friend)} has kept your gold, and comes.`,
            null,
            won ? 'good' : 'bad',
          );
          wars_in(c, K, () => K.x.realms.forEach((id) => war_start(c, id, 'you', { key: 'crisis', text: 'He thinks winter will open your gates' })));
        },
      },
      {
        id: 'gates',
        text: 'Shut the gates',
        say: (c) =>
          `Whoever lies before your walls loses ${c.season === 3 ? 14 : 8} in 100 men each day to the cold. After 8 days they go home. ${food_words(c)}: if it runs out sooner, they win.`,
        go(c, K) {
          for (const id of K.x.realms) intel_set(c, id, seat_id(c), 3);
          wars_in(c, K, () => crisis_force(c, 1, 'go'));
        },
      },
    ],
    step(c, K) {
      const day = Math.floor((c.t - K.x.t1) / DAY);
      if (K.x.day === day) return;
      K.x.day = day;
      const H = seat(c);
      let dead = 0;
      if (K.pick === 'gates')
        for (const a of c.armies.values())
          if (K.x.realms.includes(a.owner) && !a.fight && Math.hypot(a.p.x - H.p.x, a.p.y - H.p.y) < 40)
            dead += lose_men(c, a, (c.season === 3 ? 0.14 : 0.08) * perk(c, a.owner, 'cold'));
      if (dead) say(c, `The night was cold before your walls. ${dead} of them did not get up.`, H.p, 'good', 1);
      for (const id of K.x.realms)
        if (lives(c, id) && at_war(c, id, 'you') && !((K.x.late?.[id] || 0) > c.t) && !K.x.beat?.[id])
          call(c, K, id, 'They think winter will open your gates');
    },
    end(c, K) {
      if (seat_id(c) !== K.x.home) return 'lost';
      if (K.pick === 'gates' && seat(c).siege && !(seat(c).store.food >= 1)) return 'lost'; // as the letter said
      // who came and has no attack left has been beaten
      const beat = (K.x.beat ||= {});
      for (const id of K.x.realms)
        if (!lives(c, id) || !at_war(c, id, 'you') || (K.x.came?.[id] && !his_ops(c, id, 'you').length && !H_siege(c))) beat[id] = 1;
      return K.x.realms.every((id) => beat[id]) ? 'won' : '';
    },
    late: () => 'won',
    after(c, K, how) {
      if (how === 'won') all_feel(c, 8, 'Held out through the winter');
      return how === 'won'
        ? `The road before ${seat(c).name} is empty. They came for your bread and leave their tents behind. Every court has heard who held out.`
        : `Your old capital has fallen. The gates stand open and strangers eat your bread. But winter ends for them too, and you are still here.`;
    },
  },

  knife: {
    age: 2,
    name: 'The Knife',
    days: 1,
    can: () => true,
    sign: () => 'A letter without a name lies on your pillow. "Count the people who eat with you. One of them has been paid."',
    start: (c, K) =>
      `Somebody close to you has been paid${lives(c, K.x.who) ? ', and the gold comes from another court' : ''}. It will happen tonight. What do you do?`,
    line: () => 'Nobody sleeps tonight',
    begin: (c) => void crisis_force(c, 2, 'go'),
    ways: [
      {
        id: 'trap',
        text: 'Set a trap',
        p: (c) => 0.5 + 0.03 * (skill(c, 'words') - 4),
        say: (c, K, o) =>
          `${o} that he walks into it. Then you decide what happens to him. If not, he sees the trap and the knife finds one of your council.`,
        go: (c, K, won) => void (K.x.luck = won),
      },
      {
        id: 'away',
        text: 'Send all away and start anew',
        say: () =>
          'No danger at all. But for 2 days your council does nothing, you do everything by hand, and those who were honest will not forget it.',
        go(c, K) {
          c.council.dark = c.t + 2 * DAY;
          members(c).forEach((p) => sway(c, p, 'crisis', 'You sent me away with the traitor', -10));
          K.x.luck = true;
        },
      },
      {
        id: 'trust',
        text: 'Trust them',
        p: (c) => 0.66 + 0.03 * (skill(c, 'guard') - 4),
        say: (c, K, o) =>
          `Two guards at every door. ${o} that they stop the knife, and your council will love you for it. If not, you are wounded, and a wound can kill.`,
        go(c, K, won) {
          K.x.luck = won;
          members(c).forEach((p) => sway(c, p, 'crisis', 'You trusted us that night', 15));
        },
      },
    ],
    // in the trap: a second letter
    second: {
      text: (c, K) =>
        `He is caught, with the knife in his sleeve. ${lives(c, K.x.who) ? `The gold came from ${name(c, K.x.who)}. ` : ''}What should happen to him?`,
      ways: [
        {
          id: 'hang',
          text: 'Hang him',
          say: () => 'Your capital sleeps better: calm +10, and nobody tries it again soon. Every ruler thinks 3 less of you.',
          go(c) {
            calm(seat(c), 10);
            all_feel(c, -3, 'Hanged a man at night');
          },
        },
        {
          id: 'name',
          text: 'Let him speak before all courts',
          need: (c, K) => (lives(c, K.x.who) ? '' : 'Nobody sent him.'),
          say: (c, K) => `The word of ${name(c, K.x.who)} is worth 35 less, and all others think worse of him. He will hate you for it.`,
          go(c, K) {
            const id = K.x.who;
            faith_add(c, id, -35, 'Paid for a knife');
            for (const o of c.lords.keys()) if (o !== id) feel_add2(c, o, id, 'crisis', 'Paid for a knife', -12);
            feel_add2(c, id, 'you', 'crisis', 'Shamed him before all', -20);
            (c.spies.proof ||= []).push({ of: 'you', realm: id, key: 'betray', t: c.t });
            if (c.spies.proof.length > 12) c.spies.proof.shift();
          },
        },
        {
          id: 'back',
          text: 'Send him back alive',
          say: (c, K) =>
            lives(c, K.x.who)
              ? `${name(c, K.x.who)} is ashamed and keeps the peace for 12 days. Nobody else will ever hear of it.`
              : 'He may go. Your council thinks well of you.',
          go(c, K) {
            if (!lives(c, K.x.who)) return members(c).forEach((p) => sway(c, p, 'crisis', 'You were kind to a traitor', 5));
            feel_add2(c, K.x.who, 'you', 'crisis', 'Sent his man back alive', 12);
            if (!at_war(c, K.x.who, 'you')) truce(c, K.x.who, 12);
          },
        },
      ],
    },
    end(c, K) {
      if (K.x.fate) return 'won';
      if (c.t < K.x.t0 + DAY / 2 || K.x.ask2) return '';
      if (K.x.luck) {
        if (K.pick !== 'trap') return 'won';
        K.x.ask2 = 1;
        prices(c, K, R_of(K).second.ways);
        return '';
      }
      const L = members(c);
      if (K.pick === 'trap' && L.length) {
        const p = L[Math.floor(c.rnd() * L.length)];
        K.x.hurt = p.name;
        fall_ill(c, p, 'wound');
      } else if (ruler(c)) fall_ill(c, ruler(c), 'wound');
      return 'lost';
    },
    late: () => 'won',
    after(c, K, how) {
      if (how === 'lost' && lives(c, K.x.who)) faith_add(c, K.x.who, -35, 'Paid for a knife');
      else if (K.x.who && c.lords.get(K.x.who)?.goal?.kind === 'betray') c.lords.get(K.x.who).goal = null;
      if (how === 'lost')
        return `The knife came from behind the curtain. ${K.x.hurt ? `${K.x.hurt} stood in the way and is wounded` : 'You are wounded'}. Now everybody knows who paid for it, and what that word is worth.`;
      return {
        trap: 'The night is over and the trap has closed. The knife hangs on your wall now. You sit down to breakfast, and everybody waits until you eat.',
        away: 'The rooms are empty and nothing has happened. The man with the knife went away with the others. In two days new people sit at your table.',
        trust:
          'He came, and four hands held him before he reached you. They were the hands you trusted. Nobody at your table will forget that night.',
      }[K.pick];
    },
  },

  strike: {
    age: 3,
    name: 'The Great Strike',
    days: 5,
    can: (c) => big(c).length > 0,
    sign: () => 'They sing in the yards after work. The songs are new, and somebody has paid for the printing.',
    start: (c, K) =>
      `The factories are stopped in ${list(K.x.places.map((id) => c.places.get(id).name))}. They want shorter days. Somebody abroad pays for their bread.`,
    line: (c, K) => `${Math.round(100 * (K.x.back || 0))} of 100 are back at work`,
    begin(c, K) {
      K.x.places = big(c)
        .slice(0, 4)
        .map((q) => q.id);
      for (const place of K.x.places) lasts(K, { work: -0.8, text: 'The great strike' }, { place, until: c.t + 12 * DAY });
    },
    ways: [
      {
        id: 'shorter',
        text: 'Shorter days',
        say: () => 'They are back in half a day. All work produces 10% less for the rest of this age, and the mood is 10 better everywhere.',
        go: (c, K) => ((K.x.speed = 1), lasts(K, { work: -0.1, mood: 10, text: 'Shorter days' }, { all: 1, age: c.age })),
      },
      {
        id: 'paymaster',
        text: 'Find the paymaster',
        need: (c, K) => (lives(c, K.x.who) ? '' : 'Nobody pays them. They mean it.'),
        say: (c, K) =>
          `The works stand still for 3 days. Then you have proof against ${name(c, K.x.who)}: he pays up to ${150 * E(c)} gold, his word is worth 20 less, and you may go to war with good reason.`,
        go: (c, K) => void (K.x.speed = 1 / 6),
      },
      {
        id: 'guards',
        text: 'Guards at the gate',
        say: () => 'Work goes on tomorrow, all of it. The calm of these cities falls by 20, and calm cities are what keep rebels away.',
        go(c, K) {
          K.x.speed = 0.5;
          for (const id of K.x.places) if (c.places.get(id).owner === 'you') calm(c.places.get(id), -20);
        },
      },
    ],
    step: (c, K, dt) => void (K.x.back = Math.min(1, (K.x.back || 0) + (K.x.speed * dt) / DAY)),
    end: (c, K) => (K.x.back >= 0.5 ? 'won' : ''),
    late: () => 'won',
    after(c, K) {
      const id = K.x.who;
      if (K.pick === 'paymaster' && lives(c, id)) {
        const gold = Math.floor(Math.min(150 * E(c), c.lords.get(id).gold));
        if (gold > 0) hand(c, id, 'you', { gold });
        faith_add(c, id, -20, 'Paid for a strike');
        feel_add2(c, 'you', id, 'crisis', 'Paid for a strike', -20);
        (c.spies.proof ||= []).push({ of: 'you', realm: id, key: 'fire', t: c.t });
        if (c.spies.proof.length > 12) c.spies.proof.shift();
        return `The wheels turn again. In the cellar of an inn your people found the purse, with the seal of ${name(c, id)} on it. ${gold > 0 ? `${gold} gold came with the excuse` : 'He is very sorry'}.`;
      }
      return K.pick === 'shorter'
        ? 'The wheels turn again, and at five they stop. In the evening there is light in the gardens. They have put your picture up in the factories, and nobody told them to.'
        : 'The wheels turn again. Nobody sings. The guards at the gate do not look up when the workers pass.';
    },
  },

  raids: {
    age: 4,
    name: 'The Night Raids',
    days: 6,
    can: (c) => crisis_force(c, 4).realms.length > 0 && kings(c).length > 1,
    sign: () => 'At the border the lamps go out, one village after the other. On both sides men look at the sky.',
    start: (c, K) =>
      `The world has split in two. ${list(K.x.realms.map((id) => name(c, id)))} ${K.x.realms.length > 1 ? 'stand' : 'stands'} on one side${K.x.us.length ? `, ${list(K.x.us.map((id) => name(c, id)))} on the other` : ''}. Tonight the first machines are in the air.`,
    line: (c, K) => `${K.x.nights || 0} nights of bombs so far`,
    begin(c, K) {
      // two sides: when nobody stands against the strongest, those who like him least do
      const [head, ...them] = K.x.realms;
      K.x.us = kings(c).filter((id) => !K.x.realms.includes(id));
      if (!K.x.us.length) {
        them.sort((a, b) => rel(c, b, head).feel - rel(c, a, head).feel || (a < b ? -1 : 1));
        K.x.us = them.splice(Math.floor(them.length / 2));
        K.x.realms = [head, ...them];
      }
      K.x.had = [blocs(c, K.x.realms), blocs(c, K.x.us)];
    },
    ways: [
      {
        id: 'join',
        text: 'Join the bloc against them',
        say: (c, K) =>
          `War with ${list(K.x.realms.map((id) => name(c, id)))} for 6 days. They bomb you every night. ${K.x.us.length ? 'The others fight beside you and think 12 better of you' : 'Nobody stands beside you'}. What you take is yours.`,
        go(c, K) {
          split(c, K, ['you', ...K.x.us]);
          for (const id of K.x.us) feel_add2(c, id, 'you', 'crisis', 'Stood beside us in the raids', 12);
          K.x.by = [...K.x.realms];
        },
      },
      {
        id: 'first',
        text: 'Strike their airfields first',
        p: (c) => 0.5 + 0.04 * (skill(c, 'war') - 4),
        need: (c) => (planes(c, 'you') >= 4 ? '' : `It takes 4 war planes. You have ${planes(c, 'you')}.`),
        say: (c, K, o) =>
          `War with ${list(K.x.realms.map((id) => name(c, id)))}. ${o} that most of their planes burn on the ground, and no bomb falls on you. If not, half of yours are lost and they come every night. All others think 8 less of you.`,
        go(c, K, won) {
          split(c, K, ['you', ...K.x.us]);
          for (const id of K.x.us) feel_add2(c, id, 'you', 'crisis', 'Struck without a word', -8);
          let n = 0;
          if (won) for (const id of K.x.realms) n += burn_planes(c, id, 0.8);
          else n = burn_planes(c, 'you', 0.5);
          K.x.by = won ? [] : [...K.x.realms];
          say(
            c,
            won ? 'Their airfields burn. Tonight nobody flies.' : `They were awake. ${n} of your planes did not come back.`,
            null,
            won ? 'good' : 'bad',
          );
        },
      },
      {
        id: 'stay',
        text: 'Stay out and go under the ground',
        say: () =>
          'No war for you. Both sides buy from you: a fifth more gold for 6 days. Both may hit you by night, but in the shelters only half as many die.',
        go(c, K) {
          split(c, K, K.x.us);
          lasts(K, { trade: 0.2, text: 'Both sides buy from you' }, { all: 1, until: c.t + 6 * DAY });
          K.x.by = [...K.x.realms, ...K.x.us];
          K.x.care = 0.5;
        },
      },
    ],
    step(c, K) {
      const day = Math.floor((c.t - K.x.t1) / DAY);
      if (!c.night || K.x.day === day || in_fight(c)) return;
      K.x.day = day;
      const L = K.x.by.filter((id) => lives(c, id)),
        T = towns(c).slice(0, 5);
      if (!L.length || !T.length) return;
      const by = L[Math.floor(c.rnd() * L.length)],
        pl = T[Math.floor(c.rnd() * T.length)],
        part = gets_through(c, { by, to: 'you', target: pl.id, role: 'bomber', n: 8, esc: 2, p: pl.p, real: 1 }).through;
      K.x.nights = (K.x.nights || 0) + 1;
      if (part < 0.1) return say(c, `Machines of ${name(c, by)} came over ${pl.name} by night. Your guns turned them all away.`, pl.p, 'good', 1);
      show(c, 'blast', pl.p.x, pl.p.y, 1, 6);
      const n = strike(c, pl, 0.04 * part * (1 - (K.x.care || 0)), Math.ceil(4 * part));
      calm(pl, -5);
      pl.bombed = { by, n: Math.min(45, (pl.bombed?.by === by ? pl.bombed.n : 0) + 8), t: c.t };
      power_event(c, { kind: 'raid', by, to: 'you', place: pl.id, n, x: { air: 1 } });
      say(c, `Bombs of ${name(c, by)} fell on ${pl.name} by night. ${n ? `${n_many(n, 'person', 'people')} died.` : 'Everybody was under the ground.'}`, pl.p, 'bad');
    },
    end(c, K) {
      const now = [blocs(c, K.x.realms), blocs(c, K.x.us)];
      if (!kings(c).some((id) => K.x.realms.includes(id))) return 'won';
      return now.some((n, i) => K.x.had[i] >= 4 && n === 0) ? 'won' : '';
    },
    late: () => 'won',
    after(c, K) {
      const n = K.x.nights || 0;
      return `The lamps are lit again along the border. ${n ? `${n} ${n === 1 ? 'night' : 'nights'} of bombs are over` : 'No bomb fell on you'}, and those who fought sign a truce of 6 days. ${K.pick === 'stay' ? 'You have fought nobody, and both sides owe you money.' : 'What was taken stays taken.'}`;
    },
  },

  sixdays: {
    age: 5,
    name: 'Six Days',
    days: 6,
    can: (c) => crisis_force(c, 5).realms.length > 0,
    sign: (c, K) => `Your scouts have seen a round door in the ground, in the land of ${name(c, K.x.who)}. This morning it stood open.`,
    start: (c, K) => `${name(c, K.x.who)} has a hand on the great switch and gives the world six days. "Then we shall see who is afraid."`,
    line: (c, K) => `${name(c, K.x.who)} still has a hand on the switch`,
    ways: [
      {
        id: 'sit',
        text: 'Sit down between them',
        gold: (c) => 60 * E(c),
        p: (c) => 0.5 + 0.05 * (skill(c, 'words') - 4),
        say: (c, K, o) =>
          `${o} that you talk him out of it in 2 days, and every ruler thinks 15 better of you. If not, he feels lectured: on the sixth day it is 1 in 4 that it flies at you.`,
        go(c, K, won) {
          K.x.luck = won;
          K.x.risk = won ? 0 : 0.25;
        },
      },
      {
        id: 'give',
        text: 'Give in, one thing',
        say: (c, K) => {
          const pl = gift(c);
          return `No bomb, for certain. ${pl ? `${name(c, K.x.who)} gets ${pl.name}` : `${name(c, K.x.who)} gets ${Math.floor(seat(c).store.gold / 3)} gold`}, and all others think 5 less of you.`;
        },
        go(c, K) {
          const pl = gift(c);
          if (pl) hand_over(c, pl.id, K.x.who);
          else hand(c, 'you', K.x.who, { gold: Math.floor(seat(c).store.gold / 3) });
          feel_add2(c, K.x.who, 'you', 'crisis', 'Gave in', 10);
          all_feel(c, -5, 'Gave in to the bomb', K.x.who);
          truce(c, K.x.who, 6);
          K.x.risk = 0;
        },
      },
      {
        id: 'ready',
        text: 'Stand ready',
        say: (c) => {
          const pl = target(c);
          return `You give nothing. 1 in 6 that it flies on the sixth day, at ${pl.name}: ${Math.round(NUKE.people * 10)} in 10 people there would die, and the land around is poisoned for 6 seasons. If it does not, he has lost face and your word is worth 10 more.`;
        },
        go: (c, K) => void (K.x.risk = 1 / 6),
      },
    ],
    end(c, K) {
      if (!lives(c, K.x.who)) return 'won';
      if (K.pick === 'give') return 'won';
      return K.pick === 'sit' && K.x.luck && c.t > K.x.t2 + 2 * DAY ? 'won' : '';
    },
    late(c, K) {
      if (dice(c.seed, c.me, 'crisis', 'switch') >= K.x.risk) return 'won';
      const pl = target(c);
      K.x.hit = pl.name;
      K.x.dead = strike_now(c, K.x.who, pl.id, 'the six days are over').people; // one rule for every such bomb: nuke.js
      return 'lost';
    },
    after(c, K, how) {
      if (how === 'lost')
        return `On the sixth day it flew. ${K.x.hit} is a field of ash, and ${K.x.dead} people are dead. No court in the world opens its door to ${name(c, K.x.who)} now.`;
      if (K.pick === 'sit' && K.x.luck) all_feel(c, 15, 'Sat down between us');
      if (K.pick === 'ready') faith_add(c, 'you', 10, 'Did not give in to the bomb');
      return {
        sit: K.x.luck
          ? 'It took two nights and all your coffee. The round door in the ground is shut. Every ruler has written to you today, and none of them asked for anything.'
          : 'He did not like your words, but the sixth day went by. The round door in the ground is shut. Children were taken to see the sunset.',
        give: `The round door in the ground is shut. ${name(c, K.x.who)} smiles in every newspaper. You have paid, and everybody is alive.`,
        ready: 'The sixth day went by like any other. The round door in the ground is shut. Everybody saw who blinked, and it was not you.',
      }[K.pick];
    },
  },

  quiet: {
    age: 6,
    name: 'The Quiet Morning',
    days: 2,
    can: () => true,
    sign: () => 'The clocks in your capital show different hours. The engineers laugh about it, but they have stopped going home.',
    start: () => 'This morning it is quiet. The machines stand still, the screens are gray, and your council has no orders and no answers.',
    line: (c, K) => ({ hand: 'You rule by hand', plugs: 'The power is off', ask: 'Their scholars are at work' })[K.pick],
    begin(c, K) {
      c.council.dark = c.t + 6 * DAY; // until you have chosen
      K.x.still = c.t + DAY; // the kings too, half as long as you (brain.js)
      lasts(K, { work: -0.5, text: 'The machines stand still' }, { all: 1, until: c.t + 6 * DAY });
    },
    ways: [
      {
        id: 'plugs',
        text: 'Pull the plugs',
        say: () => 'Your council is back at once. But there is no power for a day, and all work produces a third less until then.',
        go(c, K) {
          over(K);
          c.council.dark = 0;
          lasts(K, { work: -0.33, power: -1, text: 'The plugs are pulled' }, { all: 1, until: c.t + DAY });
          K.x.t2 = c.t + DAY;
        },
      },
      {
        id: 'ask',
        text: 'Ask those who know',
        need: (c, K) =>
          !lives(c, K.x.who) ? 'Nobody else knows more than you.' : at_war(c, K.x.who, 'you') ? `You are at war with ${name(c, K.x.who)}.` : '',
        say: (c, K) =>
          `The scholars of ${name(c, K.x.who)} fix it in half a day. You owe them: ${owed(c)} gold a day for 6 days, and they think 8 better of you.`,
        go(c, K) {
          meet(c, 'you', K.x.who);
          rel(c, 'you', K.x.who).flow.push({ gold: owed(c), goods: {}, until: c.t + 6 * DAY });
          feel_add2(c, K.x.who, 'you', 'crisis', 'Asked us for help', 8);
          K.x.t2 = c.t + DAY / 2;
          c.council.dark = K.x.t2;
        },
      },
      {
        id: 'hand',
        text: 'Rule by hand',
        say: () => 'Work goes on by hand, with no loss and no price. But for 2 days your council does nothing, and every order is yours.',
        go(c, K) {
          over(K);
          K.x.t2 = c.t + 2 * DAY;
          c.council.dark = K.x.t2;
        },
      },
    ],
    end: (c, K) => (c.t >= K.x.t2 ? 'won' : ''),
    late: () => 'won',
    after(c, K) {
      c.council.dark = 0;
      return {
        plugs: 'All the lights came on at once, and everybody cheered. The clocks show the same hour again. Nobody can say what it was.',
        ask: `The scholars of ${name(c, K.x.who)} have packed their bags. The clocks show the same hour again. They did not tell you what it was, but they smiled.`,
        hand: 'For two days you ran a kingdom with paper and shouting. The clocks show the same hour again. Some clerks have kept their pencils.',
      }[K.pick];
    },
  },

  pact: {
    age: 7,
    name: 'The Last Pact',
    days: 10,
    can: (c) => kings(c).length > 0,
    sign: () => 'The same flag hangs in every port that is not yours. Nobody there wants to say what it means.',
    start: (c, K) =>
      `${list(K.x.realms.map((id) => name(c, id)))} ${K.x.realms.length > 1 ? 'have sworn' : 'has sworn'} one oath: you shall not have the world.`,
    line: (c, K) => `The pact stands at ${pact_share(K)} of 100. It breaks below ${100 * BREAK}`,
    ways: [
      {
        id: 'letters',
        text: 'Break them one by one',
        gold: (c) => 300 * E(c),
        p: (c, K) => 0.6 + 0.04 * (skill(c, 'words') - 4) + rel(c, best(c, K), 'you').feel / 300,
        say: (c, K, o) =>
          `${o} that ${name(c, best(c, K))} takes your terms, kneels to you and keeps the crown. If not, the gold is gone. ${K.x.realms.length > 1 ? 'The others go to war with you, and every 2 days one more may leave them.' : 'There is war then.'}`,
        go(c, K, won) {
          const id = best(c, K);
          seat(c).store.gold -= K.x.W.letters.gold;
          if (won) {
            leaves(c, K, id);
            kneel(c, id, 'you', 'oath');
          }
          say(
            c,
            won ? `${name(c, id)} has read your letter to the end and leaves the pact.` : `${name(c, id)} has read your letter aloud to the others.`,
            null,
            won ? 'good' : 'bad',
          );
          to_war(c, K);
          K.x.next = c.t + 2 * DAY;
        },
      },
      {
        id: 'above',
        text: 'From above',
        need: (c) => (sat_of(c, 'you', 'lance') ? '' : 'You have no Sky Lance in orbit.'),
        say: () =>
          'Fire falls on every capital of the pact, and half the soldiers there are gone at once. Their people will hate you: calm drops 15 there, and every ruler thinks 20 less of you.',
        go(c, K) {
          to_war(c, K);
          for (const id of K.x.realms) {
            const q = seat_of(c, id);
            if (!q) continue;
            lose_men(c, q, 0.5);
            q.calm = Math.min(q.calm ?? 100, 15);
            show(c, 'ring', q.p.x, q.p.y, 12, 6);
          }
          all_feel(c, -20, 'Fire from the sky');
        },
      },
      {
        id: 'battle',
        text: 'One great battle',
        say: (c) =>
          `You call them out, and all of them march on ${seat(c).name}. It costs nothing, and everything is decided on one field. Right if your armies are the strongest.`,
        go(c, K) {
          to_war(c, K);
          K.x.call = 1;
        },
      },
    ],
    step(c, K) {
      const L = K.x.realms.filter((id) => lives(c, id) && at_war(c, id, 'you'));
      const day = Math.floor((c.t - K.x.t1) / DAY);
      if (K.x.day !== day) {
        K.x.day = day;
        if (K.x.call) for (const id of L) call(c, K, id, 'Everybody stands together once more');
        if (L.length && K.x.t1 - c.t > DAY) strikes(c, K, L);
        K.x.left = L.reduce((n, id) => n + strength(c, id), 0) / Math.max(1, K.x.pw);
      }
      if (K.x.next && c.t >= K.x.next && L.length > 1) {
        K.x.next = c.t + 2 * DAY;
        const id = best(c, K, L);
        if (dice(c.seed, c.me, 'crisis', 'leave', id, Math.floor(c.t / DAY)) < 0.5) {
          peace(c, K, id);
          leaves(c, K, id);
          truce(c, id, 12);
          say(c, `${name(c, id)} leaves the pact and promises 12 days of quiet.`, null, 'good');
        }
      }
    },
    end: (c, K) => (c.play.exile ? 'lost' : K.x.left < BREAK || !K.x.realms.some((id) => lives(c, id) && at_war(c, id, 'you')) ? 'won' : ''),
    late: () => 'won',
    after(c, K, how) {
      return how === 'won'
        ? `The pact is broken. ${!K.x.realms.length ? 'Nobody is left in it' : K.x.left < BREAK ? 'Those who are left don’t have enough soldiers to hold one another up' : 'Nobody could feed so many soldiers any longer'}. The flags come down in the ports, one after the other.`
        : 'The pact has won its war. Your flag comes down. But those who only stood together against you will not stand together for long.';
    },
  },
};
for (const id in table) table[id].id = id;
export const CRISES = table;
const R_of = (K) => CRISES[K.id];
const for_age = (age) => Object.values(CRISES).find((R) => R.age === age);
const H_siege = (c) => !!seat(c).siege || c.fights.some((f) => f.place === seat_id(c));
// people of your council who are flesh and blood, no heroes
const members = (c) => [...new Set(JOBS8.map((j) => sits(c, j.id)))].map((pid) => one(c, pid)?.person).filter((p) => p && c.folk?.has(p.id));
const blocs = (c, L) => L.reduce((n, id) => n + planes(c, id), 0);
const target = (c) => towns(c).find((q) => q !== seat(c)) || seat(c);
const gift = (c) => towns(c).findLast((q) => q !== seat(c) && q.kind === 'village' && !q.siege) || null;
const owed = (c) => 20 * E(c);
// everybody on this side goes to war with the head of the other, and you with all of it
const split = (c, K, L) =>
  wars_in(c, K, () => {
    for (const a of L)
      for (const b of a === 'you' ? K.x.realms : K.x.realms.slice(0, 1)) war_start(c, b, a, { key: 'crisis', text: 'The world has split in two' });
  });
const best = (c, K, L = K.x.realms) => L.reduce((a, id) => (a && rel(c, a, 'you').feel >= rel(c, id, 'you').feel ? a : id), '');
function leaves(c, K, id) {
  K.x.realms = K.x.realms.filter((o) => o !== id); // what he had counts as broken off: pw stays
}
const to_war = (c, K) =>
  wars_in(c, K, () =>
    K.x.realms.forEach((id) => war_start(c, id, 'you', { key: 'crisis', text: 'Everybody who is left stands together once more' })),
  );

// ---------------------------------------------------------------- when it comes
const dared = (c) => (c.bets || []).some((b) => b.state === 'offered' || (b.state === 'open' && b.kind !== 'loan')); // a loan runs for nine days: that is no drama
const pressed = (c, own = 0) =>
  (own ? !!c.busy_fight || c.fights.some((f) => c.places.get(f.place)?.owner === 'you') : in_fight(c)) ||
  c._list().some((q) => q.siege && (q.owner === 'you' || (!own && q.siege.by === 'you'))) ||
  (c.queue?.length || 0) > 0;
// The Last Pact comes from the fifth crown on, once, while three of them still live
const PACT = { age: 2, crowns: 5, kings: 3 },
  last_kings = (c) => c.age >= PACT.age && !c.play.pact && !c.ship?.eighth && // after the eighth crown pretenders rise, and no Pact
     kings(c).length >= PACT.kings && crowns(c).have >= PACT.crowns;
export function crisis_next(c) {
  if (!c.full || crisis_now(c) || c.over || c.play?.exile || !c.council) return null;
  if (last_kings(c)) return null; // pact_next has the word
  if (c.crisis?.age === c.age) return null;
  const into = c.t - (c.play.arc.age_t[c.age - 1] ?? 0),
    R = for_age(c.age);
  if (!R || into < FROM - SIGN || c.t < EARLY - SIGN || (R.id === 'pact' && c.play.pact)) return null;
  if (c.dangers?.now || dared(c) || pressed(c) || c.danger_near(seat(c)) || !R.can(c)) return null;
  return { id: R.id };
}
// With the fifth crown the last kings swear, in whatever age that is, also when this age has had its own hard time. What you besiege does not put it off:
// who conquers always besieges somebody
export const pact_next = (c) =>
  !c.full || crisis_now(c) || c.over || c.play?.exile || !c.council || !last_kings(c) || c.dangers?.now || dared(c) || pressed(c, 1) || c.danger_near(seat(c))
    ? null
    : { id: 'pact' };
export function crisis_start(c, x) {
  const R = CRISES[x?.id];
  if (!R || crisis_now(c)) return 0;
  const K = (c.crisis = { id: R.id, age: c.age, stage: 'sign', t: c.t, pick: '', x: { on: (c.crisis?.x.on || []).filter((e) => (e.age ? e.age === c.age : c.t < e.until)), wars: [] } });
  if (R.id === 'pact') c.play.pact = 1;
  cast(c, K);
  say(c, R.sign(c, K), seat(c).p, 'warn');
  power_event(c, { kind: 'crisis', by: 'you', x: { id: R.id, stage: 'sign' } });
  return 1;
}
// Who swears: the strongest first, until together they are a good deal stronger than you, two at least. All seven at once would be no fight any more
function sworn(c, L) {
  const you = strength(c, 'you') * 1.25;
  let n = 0;
  return [...L].sort((a, b) => strength(c, b) - strength(c, a) || (a < b ? -1 : 1)).filter((id, i) => (i < 2 || n < you) && ((n += strength(c, id)), true));
}
function cast(c, K) {
  const F = crisis_force(c, R_of(K).age);
  if (K.id === 'pact') F.realms = sworn(c, F.realms);
  Object.assign(K.x, { realms: F.realms, who: F.realms[0] || '', home: seat_id(c), pw: F.realms.reduce((n, id) => n + strength(c, id), 0) });
  if (K.id === 'winter') hosts(c, K);
}
add_source({ id: 'crisis', sign: 1, when: crisis_next, make: crisis_start });
add_source({ id: 'pact', kind: 'world', need: 'threat', size: 'big', pull: 25, every: 0, max: 1, w: 3, clock: 1, sign: 1, when: pact_next, make: crisis_start });

// ---------------------------------------------------------------- the letter
// Prices, chances and words are fixed when the letter is written: what was shown is what is done.
function prices(c, K, W) {
  for (const w of W) {
    const o = w.p && near(clamp(w.p(c, K), 0.25, 0.9));
    (K.x.W ||= {})[w.id] = {
      p: o ? o.p : 0,
      odds: o ? o.text : '',
      gold: w.gold ? five(w.gold(c, K)) : 0,
      help: w.need?.(c, K) || w.say(c, K, o?.text),
    };
  }
}
const ways_now = (K) => (K.stage !== 'on' ? [] : !K.pick ? R_of(K).ways : K.x.ask2 && !K.x.fate ? R_of(K).second.ways : []);
const letter = (c) => [...c.asks, ...c.play.wait].some((q) => q.kind === 'crisis');
function write(c, K) {
  const R = R_of(K),
    text = K.pick ? R.second.text(c, K) : R.start(c, K);
  return ask_player(c, {
    ...{ kind: 'crisis', key: `crisis:${K.id}${K.pick ? 2 : ''}`, size: 3, never: true, stop: 'crisis', ttl: TTL, p: seat(c).p },
    x: { crisis: K.id, n: K.pick ? 2 : 1 },
    text: K.pick ? text : `${R.name}. ${text}`,
    options: ways_now(K)
      .filter((w) => !w.need?.(c, K) || !K.pick)
      .map((w) => {
        const o = K.x.W[w.id];
        return { id: w.id, text: w.text, help: o.help, odds: o.odds, cost: o.gold ? { gold: o.gold } : {}, cmd: { do: 'crisis', pick: w.id } };
      }),
  });
}
add_ask('crisis', {
  never: true,
  gone: (c, q) => c.crisis?.id !== q.x.crisis || !ways_now(c.crisis).length || (q.x.n === 2) !== !!c.crisis.pick,
});
function silent(c, K) {
  const W = ways_now(K);
  for (let i = W.length - 1; i >= 0; i--) if (c.do({ do: 'crisis', pick: W[i].id }).ok) return;
}
export const CRISIS_ops = {
  weight: { crisis: 3 },
  crisis(c, cmd, by) {
    if (by !== 'you' || cmd.hand === 'council') return no('That is yours alone to decide.');
    const K = c.crisis,
      w = K && ways_now(K).find((q) => q.id === cmd.pick),
      o = w && K.x.W[w.id];
    if (!o) return no('There is nothing to decide here now.');
    const why = w.need?.(c, K),
      cost = o.gold ? { gold: o.gold } : {},
      poor = c._pay(seat(c), cost);
    if (why) return no(why);
    if (poor) return poor;
    return {
      ok: true,
      why: o.help,
      cost,
      act: () => {
        const won = !o.p || dice(c.seed, c.me, 'crisis', K.id, w.id) < o.p;
        if (K.pick) K.x.fate = w.id;
        else {
          K.pick = w.id;
          K.x.t0 = K.x.t2 = c.t;
          K.x.t1 = K.id === 'sixdays' ? K.x.open + 6 * DAY : c.t + R_of(K).days * DAY;
          if (K.x.t1 <= c.t) K.x.t1 = c.t + 1;
        }
        if (o.gold && !PAYS.has(w.id)) seat(c).store.gold -= o.gold;
        w.go(c, K, won);
        power_event(c, { kind: 'crisis', by: 'you', x: { id: K.id, stage: 'pick', pick: w.id } });
      },
    };
  },
};
const PAYS = new Set(['buy', 'letters']); // their go() moves the gold itself

// ---------------------------------------------------------------- how it runs
function begin(c, K) {
  const R = R_of(K);
  if (!R.can(c)) return finish(c, K, 'off');
  cast(c, K); // two days have passed
  K.stage = 'on';
  Object.assign(K.x, { open: c.t, pc0: pc(c) });
  R.begin?.(c, K);
  prices(c, K, R.ways);
  write(c, K);
  power_event(c, { kind: 'crisis', by: 'you', x: { id: K.id, stage: 'on' } });
}
function finish(c, K, how) {
  const R = R_of(K);
  if (how !== 'off' && K.stage === 'on') {
    const text = how === 'exile' ? 'You have lost your land, and this trouble belongs to others now.' : R.after(c, K, how);
    for (const id of K.x.realms) if (lives(c, id)) go_home(c, id);
    peace(c, K);
    if (c.council?.dark && K.pick !== 'away') c.council.dark = 0;
    say(c, text, seat(c)?.p || null, how === 'won' ? 'good' : 'bad', 3);
    if (how === 'won') power_event(c, { kind: 'trophy', by: 'you', x: { crisis: R.age } });
  } else say(c, 'The signs meant nothing after all. Everybody breathes again.', null, 'good', 1);
  over(K);
  K.stage = 'after';
  // only what somebody may still ask for
  K.x = { on: K.x.on, wars: [], how, end: c.t };
  power_event(c, { kind: 'crisis', by: 'you', x: { id: K.id, stage: 'after', how } });
}
export function crisis_step(c, dt = 6) {
  const K = c.crisis;
  if (!K || !c.full) return;
  if (K.x.on.length) K.x.on = K.x.on.filter((e) => (e.age ? e.age === c.age : c.t < e.until));
  if (K.stage === 'after') return;
  if (c.over === 'lost' || c.play.exile) return finish(c, K, K.stage === 'on' ? (K.id === 'winter' && K.pick ? 'lost' : 'exile') : 'off');
  if (K.stage === 'sign') {
    if (c.t >= K.t + SIGN && (!pressed(c, K.id === 'pact') || c.t >= K.t + SIGN + WAIT)) begin(c, K);
    return;
  }
  if (K.x.go) call_step(c, K);
  if (ways_now(K).length) {
    if (letter(c)) {
      // no room for it in the strip for too long: then silence is the answer
      const unread = ![...c.asks].some((q) => q.kind === 'crisis' && c.play.shown['ask:' + q.id] !== undefined);
      if (unread && pc(c) - K.x.pc0 > UNREAD) silent(c, K);
    } else if (pc(c) - K.x.pc0 > UNREAD || !write(c, K)) {
      if (pc(c) - K.x.pc0 > UNREAD) silent(c, K);
    }
    if (!K.pick) return;
  }
  const R = R_of(K);
  R.step?.(c, K, dt);
  const was = K.x.ask2,
    how = R.end(c, K) || (c.t >= K.x.t1 && !(K.x.ask2 && !K.x.fate) ? R.late(c, K) : '');
  if (how) finish(c, K, how);
  else if (K.x.ask2 && !was) {
    K.x.pc0 = pc(c);
    write(c, K);
  }
}
on_slot('crisis_step', crisis_step);

// ---------------------------------------------------------------- the next line, and a test player
export function crisis_line(c) {
  const K = c.crisis;
  if (!c.full || !crisis_now(c)) return null;
  const R = R_of(K),
    left = Math.ceil((K.x.t1 - c.t) / DAY);
  if (K.stage === 'sign')
    return {
      id: `crisis:${K.id}:sign`,
      p: seat(c)?.p || null,
      text: K.x.enough ? `${R.name} is coming. ${enough(c, K)}.` : `${R.name} is coming. Look at your walls, your food and your gold.`,
      hot: 1,
    };
  if (ways_now(K).length) return { id: `crisis:${K.id}:ask`, p: seat(c)?.p || null, text: `${R.name}: it waits for your answer.`, hot: 1 };
  return {
    id: `crisis:${K.id}:${K.pick}:${left}`,
    p: seat(c)?.p || null,
    text: `${R.name}: ${left} ${left === 1 ? 'day' : 'days'} at most. ${R.line(c, K)}.`,
    hot: 1,
  };
}
// How strong the pact still is, 0 to 100. They may have armed since the oath: more than whole it cannot be.
const pact_share = (K) => clamp(Math.round(100 * (K.x.left ?? 1)), 0, 100);
// Everything the page of a hard time shows (ui/play/crisis_page.js), or null
export function crisis_view(c) {
  const K = c.crisis,
    l = c.full && crisis_now(c) && crisis_line(c);
  if (!l) return null;
  const R = R_of(K),
    pact = K.id === 'pact' && K.stage === 'on',
    more = pact && (K.x.left ?? 1) > 1.05,
    left = Math.max(1, Math.ceil((K.x.t1 - c.t) / DAY)),
    ids = K.x.realms || [],
    men = (id) => {
      let n = 0;
      for (const q of c._list()) if (q.owner === id) n += count(q.garrison);
      for (const a of c.armies.values()) if (a.owner === id) n += count(a.units);
      return n;
    },
    all = Math.max(1, ids.reduce((n, id) => n + strength(c, id), 0));
  return {
    id: K.id,
    name: R.name,
    left: K.stage === 'on' && K.pick ? `${left} ${left === 1 ? 'day' : 'days'} at most` : '',
    text: K.stage === 'sign' ? l.text : pact ? R.start(c, K) : K.pick ? `${R.line(c, K)}.` : l.text,
    share: pact ? pact_share(K) : null,
    share_text: more ? 'They have as many soldiers as on the day of the oath, or more. Below 35 the pact breaks.' : 'Compared with their soldiers on the day of the oath. Below 35 the pact breaks.',
    who_title: pact ? 'Who is in it' : 'Who has a hand in it',
    who: ids
      .filter((id) => c.lords.get(id)?.alive)
      .map((id) => {
        const met = rel(c, 'you', id).met,
          seat_ = seat_of(c, id);
        return {
          id,
          met,
          name: name(c, id),
          lines: [
            pact ? `${Math.round((100 * strength(c, id)) / all)} in 100 of its strength, about ${near_n(men(id))} men` : at_war(c, id, 'you') ? 'At war with you' : 'Not at war with you',
            ...(seat_ && pact ? [`${at_war(c, id, 'you') ? 'At war with you' : 'No longer at war with you'}. Capital: ${seat_.name}`] : []),
          ],
        };
      }),
    ways_title: pact ? 'What weakens it' : '',
    ways: pact
      ? [
          'Every soldier of theirs who falls. Meet their armies, or take the places where their garrisons stand.',
          'Every ruler who leaves it. Peace with one takes all of that army out, and a ruler who kneels to you is out for good.',
          'Fire from a Sky Lance on their capitals, if you have one in orbit.',
          `Time. In ${left} ${left === 1 ? 'day' : 'days'} it falls apart by itself, if you still stand.`,
        ]
      : [],
  };
}
const near_n = (n) => (n < 20 ? n : n < 200 ? Math.round(n / 5) * 5 : Math.round(n / 50) * 50);
const LIKES = {
  raider: ['meet', 'trap', 'guards', 'join', 'ready', 'plugs', 'battle', 'hang'],
  gambler: ['buy', 'trap', 'paymaster', 'first', 'sit', 'plugs', 'above', 'name'],
  diplomat: ['buy', 'trap', 'shorter', 'stay', 'sit', 'ask', 'letters', 'back'],
  builder: ['gates', 'away', 'shorter', 'stay', 'give', 'ask', 'letters', 'back'],
};
export function bot_crisis(c, style = 'steady') {
  const K = c.crisis;
  if (style === 'idle' || !K || !letter(c)) return null;
  const W = ways_now(K),
    w =
      W.find((q) => LIKES[style]?.includes(q.id) && c.preview({ do: 'crisis', pick: q.id }).ok) ||
      W.findLast((q) => c.preview({ do: 'crisis', pick: q.id }).ok);
  return w ? c.do({ do: 'crisis', pick: w.id }) : null;
}
