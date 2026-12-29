// More causes for the pace keeper (pace.js): what wars, spies, held places, projects, the council, finds, heroes, trade and sieges put before you.
// Every source looks at something that is really so, gives two good answers, and something can be seen to happen after either.
//   letter(id, o)   a question in the Now strip.  o.see(c) -> null or { v, opts, x, p, lord, about }; v = what the texts are filled with
//   sign(id, o)     something that stands on the land: one line that leads to a place or an army whose card holds the choice.  o.see(c) -> null or { v, p, about }
//   o.texts         one for each time in an age (never the same twice), so their number is the top number too
// `see` only looks: no c.rnd(), nothing written. Letters of this file take silence as no answer: nothing happens.
import { n_many } from './leaf.js';
import { add_source, words_for, words_used } from './pace.js';
import { ask_player, add_ask } from './decide.js';
import { add_news } from './news.js';
import { seat, seat_id } from './seat.js';
import { cost_of_age } from './eras.js';
import { pc } from './slots.js';
import { hard, kings_do } from './difficulty.js';
import { known_place, reveal, rumours, sees } from './fog.js';
import { intel_of, intel_set } from './intel.js';
import { KEY_GOODS } from './goods_table.js';
import { name_of, sellers, price_key, key_room, deposits_of, dig_cost } from './goods.js';
import { project_share, project_known, PROJECT } from './projects.js';
import { pick_kind } from './units.js';
import { rel, feel_add2, faith_add, allies, dep, deal_score, DEALS } from './power/relations.js';
import { at_war, war_of, score_for, war_start, over_of } from './power/wars.js';
import { strength } from './power/realms.js';
import { agents_of, MISSIONS } from './power/spies.js';
import { one, sits, skill_of } from './council/members.js';
import { JOBS8 } from './council/jobs.js';
import { heads, about, vet_drop } from './war.js';
import { sway } from './people.js';
import { count } from './city.js';

const DAY = 240,
  up = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1),
  low = (s) => s.charAt(0).toLowerCase() + s.slice(1),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  kings = (c) => [...c.lords.values()].filter((l) => l.alive !== false && l.state !== 'fallen' && rel(c, 'you', l.id).met),
  yours = (c) => c._list().filter((q) => q.owner === 'you' && q.kind !== 'site'),
  held = (c) => yours(c).filter((q) => q.id !== seat_id(c) && !q.siege),
  gold = (c) => seat(c).store.gold,
  // a price in the money of this age
  coins = (c, n) => Math.round((n * cost_of_age(c.age)) / 5) * 5,
  good = (key) => low(name_of(key)),
  far = (c, p) => yours(c).reduce((n, q) => Math.min(n, dist(q.p, p)), 1e9),
  short = (c, id) => c.lords.get(id)?.short || c.who(id),
  rules = (c, id) => {
    const l = c.lords.get(id);
    return !!l && l.alive !== false && l.state !== 'fallen';
  },
  // beds for so many of n new soldiers
  bedded = (c, n) => Math.max(0, Math.min(n, Math.floor(c.room_left())));

// ---------------------------------------------------------------- the two doors
// an answer that is an order: its price and whether it can be given come from the order itself; after = the line that tells it is done
function order(c, id, text, cmd, help, after = '') {
  const r = c.preview({ ...cmd, hand: 'answer' });
  return r.ok && { id, text, help: help || r.why || '', cost: r.cost, cmd, ...(after && { say: after }) };
}
// an answer whose doing stands in DOES
const say = (id, text, help, n = 0) => ({ id, text, help, ...(n && { cost: { gold: n } }) });
export const DOES = {}; // letter -> { answer: fn(c, x, q) }

function letter(id, { texts, see, does = {}, gone, ...o }) {
  const kind = 'm_' + id.replace(':', '_'),
    L = texts.map((t) => ({ say: t }));
  DOES[kind] = does;
  add_source({
    id,
    max: L.length,
    ...o,
    more: 1,
    about: (c, x) => x.about,
    when(c) {
      if (!words_for(c, kind, L)) return null;
      const x = see(c);
      if (!x) return null;
      const opts = x.opts.filter(Boolean);
      // somebody who can only say no has nothing to decide
      return opts.filter((a) => a.id !== 'no').length > 1 && opts.some((a) => a.id !== 'no' && (a.cost?.gold || 0) <= gold(c))
        ? { ...x, opts }
        : null;
    },
    make(c, x) {
      const n = ask_player(c, {
        kind,
        key: x.about ? `${kind}:${x.about}` : kind,
        size: { small: 1, mid: 2, big: 3 }[o.size || 'mid'],
        lord: x.lord || '',
        p: x.p || null,
        x: x.x || {},
        never: true,
        text: words_for(c, kind, L).say(x.v || {}),
        options: x.opts.slice(0, 3),
      });
      if (n) words_used(c, kind);
      return n;
    },
  });
  add_ask(kind, {
    never: true,
    late() {},
    gone,
    answer: (c, q, a) => {
      // false: nothing came of it, and what was paid comes back
      if (does[a.id]?.(c, q.x, q, a) === false) seat(c).store.gold += a.cost?.gold || 0;
    },
  });
}
function sign(id, { texts, see, ...o }) {
  const L = texts.map((t) => ({ say: t }));
  add_source({
    id,
    max: L.length,
    ...o,
    more: 1,
    sign: 1,
    about: (c, x) => x.about,
    when: (c) => (words_for(c, 'm_' + id, L) ? see(c) : null),
    make(c, x) {
      const text = words_for(c, 'm_' + id, L).say(x.v);
      c.tell('sign', text, x.p, o.need === 'threat' ? 'warn' : '');
      if (c.news.at(-1)?.text !== text) return 0; // the news keeps 300 lines, so its length says nothing
      words_used(c, 'm_' + id);
      return 1;
    },
  });
}
add_news({ sign: { w: 2, cat: 'wars' }, beat: { w: 1, cat: 'mine' } });
const tell = (c, text, p = null, kind = 'good') => c.tell('beat', text, p, kind, 1);
const pay = (c, id, n) => void (c.lords.get(id).gold += n);

// ================================================================ wars of others
// Two kings you know who fight each other, and neither fights you.
function pair(c) {
  const K = kings(c).filter((l) => !at_war(c, 'you', l.id));
  for (const a of K) for (const b of K) if (a.id < b.id && at_war(c, a.id, b.id)) return [a, b];
  return null;
}
letter('two_ask', {
  gone: (c, q) => !rules(c, q.x.a) || !rules(c, q.x.b) || !at_war(c, q.x.a, q.x.b) || at_war(c, 'you', q.x.a) || at_war(c, 'you', q.x.b),
  texts: [
    (v) => `Two riders stand in your yard and do not look at each other. ${v.a} and ${v.b} are at war, and both want your gold.`,
    (v) => `${v.a} writes that ${v.b} started it. ${v.b} writes the same about ${v.a}. Both ask what your friendship costs.`,
    (v) => `The war between ${v.a} and ${v.b} eats money. Whoever you pay now will not forget it, and neither will the other.`,
    (v) => `Two envoys have met on your stairs. One serves ${v.a}, one serves ${v.b}, and the vase is broken. Both ask for gold.`,
    (v) => `${v.a} sends a song about friendship. ${v.b} sends a bill for the last war. They fight each other, and each wants your help.`,
    (v) => `Whoever has your purse behind him will win, say ${v.a} and ${v.b}. It is the only thing they agree on.`,
  ],
  see(c) {
    const P = pair(c);
    if (!P) return null;
    const [a, b] = P,
      n = coins(c, 60),
      help = (x, y) => `${short(c, x.id)} gets the gold and likes you 14 more. ${short(c, y.id)} likes you 10 less.`;
    return {
      v: { a: c.who(a.id), b: c.who(b.id) },
      about: `${a.id}|${b.id}`,
      x: { a: a.id, b: b.id, n },
      opts: [
        say('a', `Pay ${short(c, a.id)}`, help(a, b), n),
        say('b', `Pay ${short(c, b.id)}`, help(b, a), n),
        say(
          'both',
          'Take gold from both',
          `Each pays you up to ${n} gold for a promise. A 50/50 chance that they compare letters: then both like you 15 less.`,
        ),
      ],
    };
  },
  does: (() => {
    const side = (c, x, a, b) => {
      pay(c, a, x.n);
      feel_add2(c, a, 'you', 'side', 'Paid for our war', 14);
      feel_add2(c, b, 'you', 'side', 'Paid for the enemy', -10);
      tell(c, `${short(c, a)} buys spears with your gold. ${short(c, b)} has heard of it.`);
    };
    return {
      a: (c, x) => side(c, x, x.a, x.b),
      b: (c, x) => side(c, x, x.b, x.a),
      both(c, x) {
        let sum = 0;
        for (const id of [x.a, x.b]) {
          const l = c.lords.get(id),
            n = Math.floor(clamp(l.gold / 3, 0, x.n));
          l.gold -= n;
          sum += n;
        }
        seat(c).store.gold += sum;
        const out = c.rnd() < 0.5;
        if (out) {
          for (const id of [x.a, x.b]) feel_add2(c, id, 'you', 'side', 'Took gold from both sides', -15);
          faith_add(c, 'you', -6, 'Took gold from both sides');
        }
        tell(
          c,
          `${sum} gold from both sides. ${out ? 'They have compared letters, and they are furious.' : 'Nobody has noticed.'}`,
          null,
          out ? 'bad' : 'good',
        );
      },
    };
  })(),
});

// A castle whose men are away in their king's other war.
sign('open_back', {
  kind: 'war',
  texts: [
    (v) => `${v.king} has sent the men of ${v.place} to the war with ${v.foe}. Only ${v.n} are left on its walls.`,
    (v) => `Cart drivers say you can hear your own steps in ${v.place}. ${up(v.n)}, no more, and ${v.king} is far away fighting ${v.foe}.`,
    (v) => `The gate of ${v.place} is guarded by ${v.n}. Everybody else marches against ${v.foe}.`,
    (v) => `${v.place} lies nearly empty while ${n_many(v.king, 'fight')} ${v.foe}. It will not stay so.`,
    (v) => `In ${v.place} the cook stands guard, because ${v.king} needs every man against ${v.foe}. On the walls: ${v.n}.`,
    (v) => `Laundry hangs on the battlements of ${v.place}. The soldiers are away, fighting ${v.foe} for ${v.king}. Left behind: ${v.n}.`,
    (v) => `${v.foe} keeps ${v.king} busy, and ${v.place} sleeps with the window open. Guards: ${v.n}.`,
    (v) => `Your scouts counted the men in ${v.place} twice, because they did not believe it: ${v.n}. The rest fight ${v.foe}.`,
  ],
  see(c) {
    let best = null;
    for (const l of kings(c)) {
      const foe = kings(c).find((o) => o !== l && at_war(c, o.id, l.id));
      if (!foe || allies(c, 'you').includes(l.id)) continue;
      for (const q of c._list()) {
        if (q.owner !== l.id || q.kind !== 'castle' || q.siege || !known_place(c, q.id)) continue;
        const n = count(q.garrison),
          d = far(c, q.p);
        if (n < 14 + 4 * c.age && d < 260 && (!best || d < best.d)) best = { d, n, q, l, foe };
      }
    }
    return (
      best && {
        v: { king: c.who(best.l.id), place: best.q.name, foe: short(c, best.foe.id), n: heads(about(best.n)) },
        p: best.q.p,
        about: best.q.id,
      }
    );
  },
});

// Two others lie before the same walls: help one, strike the winner, or take the time.
sign('siege_far', {
  kind: 'siege',
  need: 'chance',
  size: 'small',
  pull: 8,
  every: 700,
  texts: [
    (v) => `${v.by} is besieging ${v.place}, which belongs to ${v.of}. Whoever wins will be tired.`,
    (v) => `Smoke over ${v.place}: ${v.by} wants it, ${v.of} holds it, and nobody is looking your way.`,
    (v) => `Bread runs short in ${v.place}. ${v.by} waits outside, ${v.of} has not come. You could.`,
    (v) => `${v.by} has dug in around ${v.place}. ${v.of} would thank anybody who helps, and so would ${v.by}.`,
    (v) => `You can see the camp fires around ${v.place} from your hills. ${v.by} is outside, ${v.of} inside, and both are hungry.`,
    (v) => `${v.by} throws stones at ${v.place}. ${v.of} throws them back. It could go on like this until somebody else comes.`,
    (v) => `The road to ${v.place} is closed. ${v.by} closed it, ${v.of} wants it open, and you have an army.`,
    (v) => `In ${v.place} they eat the horses of ${v.of}. ${v.by} has begun to eat his own. A third guest would find the table empty.`,
  ],
  see(c) {
    const q = c
      ._list()
      .filter((p) => p.siege && p.owner !== 'you' && c.lords.has(p.owner) && c.lords.has(p.siege.by) && known_place(c, p.id) && far(c, p.p) < 320)
      .sort((a, b) => far(c, a.p) - far(c, b.p))[0];
    if (!q || ![q.owner, q.siege.by].every((id) => rel(c, 'you', id).met)) return null;
    return { v: { by: c.who(q.siege.by), of: c.who(q.owner), place: q.name }, p: q.p, about: q.id };
  },
});

// ---------------------------------------------------------------- a war of yours: end it, widen it, or go on
letter('war_thing:course', {
  every: 700,
  texts: [
    (v) => `Your captains count the days of the war with ${v.king} on a stick. It is a long stick. ${v.how}`,
    (v) => `A priest offers to carry a letter to ${v.king}. A sergeant offers to carry an axe. ${v.how}`,
    (v) => `The road to ${v.king} is worn deep by boots. ${v.how} How should it go on?`,
    (v) => `Mothers stand at your gate and ask how long the war with ${v.king} will last. ${v.how}`,
    (v) => `There is quiet between the lines, and men on both sides sing the same song. ${v.how}`,
    (v) => `${v.king} has not answered for days. ${v.how} Now is the time to change something.`,
    (v) => `Your smiths have run out of iron and jokes. The war with ${v.king} goes on. ${v.how}`,
    (v) => `A captain has written to his wife that he will be home soon. He has written it six times. ${v.how} The foe is ${v.king}.`,
    (v) => `Somebody has drawn the war with ${v.king} on the wall of the tavern. You are too small in it. ${v.how}`,
    (v) => `Crows sit on the milestones on the road to ${v.king}. ${v.how} They do not mind who wins.`,
    (v) => `A soldier has swapped his bread for an egg with a soldier of ${v.king}. The captains ask what comes next. ${v.how}`,
    (v) => `At your table one half says "more", the other half says "enough". They mean the war with ${v.king}. ${v.how}`,
  ],
  see(c) {
    for (const l of kings(c)) {
      const w = war_of(c, 'you', l.id);
      if (!w || c.t - w.t < DAY) continue;
      const s = score_for(c, w, 'you'),
        K = kings(c).filter((o) => o !== l && !at_war(c, 'you', o.id)),
        foe = K.find((o) => at_war(c, o.id, l.id)),
        friend = !foe && K.find((o) => deal_score(c, 'you', o.id, { kind: 'join_war', x: l.id }).yes),
        yes = deal_score(c, 'you', l.id, { kind: 'peace', days: 6 }).yes,
        n = coins(c, 60),
        m = bedded(c, 4 + 2 * c.age);
      return {
        v: { king: c.who(l.id), how: s > 15 ? 'You are winning.' : s < -15 ? 'You are losing.' : 'Nobody is winning.' },
        about: l.id,
        lord: l.id,
        x: { foe: foe?.id, l: l.id, n, m },
        opts: [
          order(
            c,
            'peace',
            'Offer peace',
            { do: 'deal', to: l.id, kind: 'peace', days: 6 },
            yes ? 'It looks as if they would agree. You keep what you hold.' : 'They will probably say no, and see that you are tired.',
          ),
          foe && say('pay', `Pay ${short(c, foe.id)}`, `They fight ${short(c, l.id)} too. Your gold keeps them at it, and they like you 10 more.`, n),
          friend &&
            order(
              c,
              'call',
              `Call ${short(c, friend.id)}`,
              { do: 'deal', to: friend.id, kind: 'join_war', x: l.id },
              'They would come. A war with more sides is a bigger war.',
            ),
          m > 0
            ? say('drill', 'Fight on, and arm more men', `${n_many(m, 'more soldier')} in ${seat(c).name}, at once.`, n)
            : say('hold', 'Fight on', 'Nothing changes. There is no bed for more soldiers.'),
        ],
      };
    }
    return null;
  },
  does: {
    pay(c, x) {
      pay(c, x.foe, x.n);
      feel_add2(c, x.foe, 'you', 'side', 'Paid for our war', 10);
      tell(c, `${short(c, x.foe)} takes the gold and goes on fighting ${short(c, x.l)}.`);
    },
    drill: (c, x) => levy(c, x.m || 4 + 2 * c.age),
  },
  gone: (c, q) => !at_war(c, 'you', q.x.l) || (!!q.x.foe && !at_war(c, q.x.foe, q.x.l)),
});
// They sleep in your beds like all others: who finds none goes home again.
function levy(c, n) {
  const h = seat(c),
    m = enlist(c, h, n);
  tell(
    c,
    m ? `${n_many(m, 'new soldier stands', 'new soldiers stand')} in ${h.name}. Weapon drill starts at sunrise.` : NO_BED,
    h.p,
    m ? 'good' : 'warn',
  );
  return !!m;
}
const NO_BED = 'There is no bed left for another soldier. They have gone home again, and it costs you nothing.';
function enlist(c, q, n) {
  const k = pick_kind(c, 'you', 'line') || 'spear',
    m = bedded(c, n);
  if (m) q.garrison[k] = (q.garrison[k] || 0) + m;
  return m;
}

// ---------------------------------------------------------------- prisoners eat your bread
letter('captives', {
  kind: 'prison',
  need: 'people',
  size: 'small',
  every: 900,
  texts: [
    (v) => `${up(v.n)} men of ${v.king} sit in your cellars and eat your bread. What should become of them?`,
    (v) => `The prisoners from ${v.king} have begun to sing at night. ${up(v.n)} voices. Your people want them gone, one way or another.`,
    (v) => `A jailer asks for more straw. He guards ${n_many(v.n, 'man', 'men')} of ${v.king}, and some of them are good soldiers.`,
    (v) => `${v.king} has not asked for the ${n_many(v.n, 'man', 'men')} in your prison. They have noticed.`,
    (v) => `One of the prisoners has carved a chess game out of old bread. ${up(v.n)} men of ${v.king} are waiting for your move.`,
    (v) =>
      `The wives of ${n_many(v.n, 'man has', 'men have')} written to you. They live in the land of ${v.king}, and their spelling is better than his.`,
    (v) => `Your cellar is full: ${n_many(v.n, 'man', 'men')} of ${v.king}, and no room for the cheese.`,
    (v) => `The prisoners play ball in the yard, ${n_many(v.n, 'man', 'men')} of ${v.king}. Your guards have lost twice.`,
  ],
  see(c) {
    const P = (c.prisoners || []).find((p) => count(p.units) > 2 && c.lords.get(p.lord)?.alive && !c.asks.some((q) => q.lord === p.lord));
    if (!P) return null;
    const o = (how, text, help) => order(c, how, text, { do: 'prisoners', lord: P.lord, how }, help);
    return {
      v: { n: count(P.units), king: c.who(P.lord) },
      about: P.lord,
      x: { l: P.lord },
      opts: [
        o('ransom', 'Sell them back', 'Gold now. Half of them will stand against you again.'),
        o('recruit', 'Ask who would serve you', 'Some join your garrison. The others stay where they are.'),
        o('release', 'Send them home', 'Their king and their families think better of you.'),
      ],
    };
  },
  gone: (c, q) => !c.prisoners.some((p) => p.lord === q.x.l),
});

// ================================================================ spies
const SECRET = ['steal', 'rob', 'whisper', 'split', 'letters'];
letter('spy_job', {
  kind: 'spy',
  need: 'chance',
  size: 'small',
  pull: 5,
  every: 700,
  gone: (c, q) => !agents_of(c, 'you').some((a) => a.id === q.x.id && a.at === q.x.at && !a.job && !a.held),
  texts: [
    (v) => `${v.spy} writes from ${v.king}'s town, between the lines of a cake recipe: two doors stand open, and there is time for one.`,
    (v) => `A button comes in the mail. It means that ${v.spy} is ready, and that nobody at ${v.king}'s court suspects anything.`,
    (v) => `"I know the cook, and I know the clerk," writes ${v.spy} from the court of ${v.king}. "Whom should I use?"`,
    (v) => `${v.spy} has been laughing at ${v.king}'s jokes for days and would like something to do.`,
    (v) => `The lamp in ${v.spy}'s window burns twice. Something can be done at ${v.king}'s court tonight.`,
    (v) => `${v.spy} is now godfather to a child at the court of ${v.king}. People tell a godfather everything.`,
    (v) => `A laundry list has come from ${v.king}'s town. Three shirts and a sock mean: ${v.spy} can start tonight.`,
    (v) => `${v.spy} has found a cellar window at ${v.king}'s court that nobody shuts. What should come out of it?`,
    (v) => `${v.king} has praised ${v.spy} for honest work. This is a good moment for the other kind.`,
    (v) => `"They have given me a key," writes ${v.spy} from the court of ${v.king}. "They think it is for the garden."`,
  ],
  see(c) {
    for (const a of agents_of(c, 'you')) {
      if (a.held || a.job || a.at === 'home' || a.at === 'you' || a.heat > 60) continue;
      const L = [];
      for (const what of SECRET) {
        const cmd = { do: 'spy', what, id: a.id },
          r = c.preview({ ...cmd, hand: 'answer' });
        if (r.ok && r.chance >= 30)
          L.push({
            id: what,
            text: MISSIONS[what].name,
            help: `${r.chance} in 100. ${r.line}`,
            cost: r.cost,
            cmd,
            say: `${a.name} has begun. You will hear how it went.`,
          });
        if (L.length > 1) break;
      }
      if (L.length > 1)
        return {
          v: { spy: a.name, king: c.who(a.at) },
          about: a.at,
          x: { id: a.id, at: a.at },
          opts: [...L, say('no', 'Only watch', 'Your spy network there keeps growing.')],
        };
    }
    return null;
  },
});
letter('spy_send', {
  kind: 'spy',
  need: 'chance',
  size: 'small',
  every: 900,
  gone: (c, q) => !agents_of(c, 'you').some((a) => a.id === q.x.id && a.at === 'home' && !a.job && !a.held),
  texts: [
    (v) => `${v.spy} sits in your kitchen and knows everybody's secrets by now. Time for another kitchen.`,
    (v) => `${v.spy} has packed: a fiddle, a false beard, and no letters. Where to?`,
    (v) => `A merchant would take ${v.spy} along and ask nothing. He passes two courts.`,
    (v) => `"I am getting fat here," says ${v.spy}. "Send me somewhere."`,
    (v) => `${v.spy} has learned to snore in three languages and wants to use them.`,
    (v) => `A traveling choir needs one more voice. ${v.spy} cannot sing, but nobody will ask.`,
    (v) => `${v.spy} asks for a new name, a new hat and a direction.`,
    (v) => `Your gardener has noticed that ${v.spy} cannot tell a rose from a cabbage. It is time to go.`,
  ],
  see(c) {
    const a = agents_of(c, 'you').find((x) => x.at === 'home' && !x.job && !x.held);
    if (!a) return null;
    const K = kings(c).filter((l) => !agents_of(c, 'you').some((x) => x.at === l.id)),
      angry = [...K].sort((p, q) => rel(c, p.id, 'you').feel - rel(c, q.id, 'you').feel)[0],
      strong = K.filter((l) => l !== angry).sort((p, q) => strength(c, q.id) - strength(c, p.id))[0],
      go = (l, help) =>
        l &&
        order(
          c,
          l.id,
          `To ${short(c, l.id)}`,
          { do: 'spy', what: 'send', id: a.id, to: l.id },
          help,
          `${a.name} is on the road to ${short(c, l.id)}.`,
        );
    return {
      v: { spy: a.name },
      x: { id: a.id },
      opts: [
        go(angry, 'Likes you least. You would see trouble coming.'),
        go(strong, 'The strongest of the others. There is most to learn and to take.'),
        order(
          c,
          'guard',
          'Stay and guard us',
          { do: 'spy', what: 'guard', id: a.id },
          'Foreign spies fail more often here, and are caught.',
          `${a.name} stays, and looks at every new face twice.`,
        ),
      ],
    };
  },
});

// ================================================================ places you hold
letter('hold_word', {
  kind: 'hold',
  need: 'people',
  size: 'small',
  pull: -5,
  every: 500,
  texts: [
    (v) => `${v.place} is neither friend nor foe. People there watch what you do next.`,
    (v) => `The square of ${v.place} is empty where their old king's statue stood. Somebody has put flowers there.`,
    (v) => `The baker of ${v.place} has named a loaf after you. It is a small one, and rather hard.`,
    (v) => `Your governor in ${v.place} writes that they pay, and that nobody says good morning.`,
    (v) => `An old woman from ${v.place} walked for a day to ask what you mean to do with them.`,
    (v) => `The young men of ${v.place} have started to wear the old colors again, under their coats.`,
    (v) => `The church bell of ${v.place} rings a little late since you came. Only a little, and every day.`,
    (v) => `The children of ${v.place} play war. Nobody wants to be you.`,
    (v) => `In ${v.place} they have painted over your coat of arms. Badly, so that you can see both.`,
    (v) => `The mayor of ${v.place} bows very low, and takes a long time to come up again.`,
    (v) => `A wedding in ${v.place}: they drank to the couple, to the harvest, and then somebody looked at your governor.`,
    (v) => `The shoemaker of ${v.place} makes boots for your soldiers. All of them pinch.`,
  ],
  see(c) {
    const q = held(c)
      .filter((p) => p.rule !== '' && p.calm >= 25 && p.calm < 70)
      .sort((a, b) => a.calm - b.calm || (a.id < b.id ? -1 : 1))[0];
    if (!q) return null;
    const m = bedded(c, 3 + c.age),
      o = (id, text, more, help, after) => order(c, id, text, { do: 'rule', place: q.id, ...more }, help, after);
    return {
      v: { place: q.name },
      p: q.p,
      about: q.id,
      x: { place: q.id, m },
      opts: [
        ...[
          o(
            'king',
            'Put their old king back in stone',
            { statue: 'king' },
            'They calm down every day. Your own people grumble a little.',
            `The masons of ${q.name} are looking for a good stone.`,
          ),
          o(
            'food',
            'Send them food',
            { food: true },
            '+6 calm at once, paid from your storehouse.',
            `Bread carts roll into ${q.name}. Somebody waves.`,
          ),
          o(
            'buy',
            'Win them with gifts',
            { how: 'buy' },
            '+15 calm at once, but less tax from there.',
            `Gifts are handed out in ${q.name}, one for every door.`,
          ),
          o(
            'hard',
            'Show them soldiers',
            { how: 'hard' },
            'More gold, and no trouble for some days. They will remember it.',
            `Soldiers stand at every corner of ${q.name}. It is very quiet.`,
          ),
        ]
          .filter(Boolean)
          .slice(0, 2),
        m > 0 && say('men', 'Take their young men into service', `${m} of them become ${m === 1 ? 'a soldier' : 'soldiers'} there. −6 calm.`),
      ],
    };
  },
  does: {
    men(c, x) {
      const q = c.places.get(x.place),
        m = enlist(c, q, x.m || 3 + c.age);
      if (!m) return (tell(c, NO_BED, q.p, 'warn'), false);
      q.calm = Math.max(0, q.calm - 6);
      tell(
        c,
        `${n_many(m, 'young man', 'young men')} of ${q.name} ${m === 1 ? 'carries' : 'carry'} your colors now. Their mothers do not wave.`,
        q.p,
        '',
      );
    },
  },
  gone: (c, q) => c.places.get(q.x.place)?.owner !== 'you',
});
// A free village that has begun to like you, and does not know yet whether that is enough.
sign('lean', {
  kind: 'place',
  need: 'chance',
  size: 'small',
  every: 500,
  texts: [
    (v) => `The elders of ${v.place} talk about you half the night. ${v.how}`,
    (v) => `${v.place} has cleared the road to your side of the hill. ${v.how}`,
    (v) => `Two men from ${v.place} looked at your walls today and counted. ${v.how}`,
    (v) => `In ${v.place} they ask what you would do if robbers came. ${v.how}`,
    (v) => `${v.place} has no lord, and cannot stay so forever. ${v.how}`,
    (v) => `A girl from ${v.place} has brought you a basket of eggs, and counted your towers on the way. ${v.how}`,
    (v) => `${v.place} has painted its gate in your colors. It may be chance. ${v.how}`,
    (v) => `The priest of ${v.place} has asked how you spell your name. ${v.how}`,
    (v) => `In ${v.place} they have started to swear by you, and not at you. ${v.how}`,
    (v) => `The people of ${v.place} have had a meeting in the barn. It was about you, and it was loud. ${v.how}`,
    (v) => `${v.place} sends its sick to your doctors and its cheese to your market. ${v.how}`,
  ],
  see(c) {
    const q = c
      ._list()
      .filter((p) => p.kind === 'village' && !p.owner && !p.siege && known_place(c, p.id) && (p.feel || 0) > -20 && far(c, p.p) < 180)
      .sort((a, b) => far(c, a.p) - far(c, b.p) - ((a.feel || 0) - (b.feel || 0)) * 2 || (a.id < b.id ? -1 : 1))[0];
    if (!q) return null;
    const how =
      q.feel >= 45 ? 'They would join you, if you asked. Or you could simply march in.' : 'A gift would win them; soldiers would be quicker.';
    return { v: { place: q.name, how }, p: q.p, about: q.id };
  },
});
// Ground with something in it that belongs to nobody.
sign('free_land', {
  kind: 'find',
  need: 'chance',
  size: 'small',
  every: 600,
  texts: [
    (v) => `Nobody holds ${v.place}. ${v.king} is nearer to it than you would like.`,
    (v) => `The camp at ${v.place} is cold and the tools still lie there. ${v.king} will not leave them for long.`,
    (v) => `A stray dog guards ${v.place}, alone. Ten men could take it, and so could the ten men of ${v.king}.`,
    (v) => `Whoever puts a flag on ${v.place} first will have what lies in it. ${v.king} has flags too.`,
    (v) => `Somebody has left a door open in ${v.place}, and nobody has shut it for weeks. ${v.king} knows it too.`,
    (v) => `The maps of ${v.king} show ${v.place} in pale colors, with a question mark. Yours do the same.`,
    (v) => `Grass grows over the path to ${v.place}. A few men and a flag, and it is yours. ${v.king} has men.`,
    (v) => `There is a sign at ${v.place}: owner wanted. ${v.king} can read.`,
  ],
  see(c) {
    const q = c
        ._list()
        .filter((p) => (p.kind === 'site' || p.kind === 'ruin') && !p.owner && !p.siege && known_place(c, p.id) && far(c, p.p) < 200)
        .sort((a, b) => far(c, a.p) - far(c, b.p) || (a.id < b.id ? -1 : 1))[0],
      near = (l) => c._list().reduce((n, p) => (p.owner === l.id ? Math.min(n, dist(p.p, q.p)) : n), 1e9),
      l = q && kings(c).sort((a, b) => near(a) - near(b))[0];
    return q ? { v: { place: q.name, king: l ? c.who(l.id) : 'Some other ruler' }, p: q.p, about: q.id } : null;
  },
});
// Something of a king's that hardly anybody guards.
sign('prize', {
  kind: 'raid',
  need: 'chance',
  size: 'small',
  every: 600,
  texts: [
    (v) => `${v.place} pays ${v.king} well, and ${v.n} guard it. One night would do. The anger would last longer.`,
    (v) => `Your scouts slept a whole night in ${v.place} and nobody asked who they were. It belongs to ${v.king}. Guards: ${v.n}.`,
    (v) => `A carter says the gate of ${v.place} is held shut with a rope. ${v.king} saves on soldiers there: ${v.n}.`,
    (v) => `${v.place} lies close to your border and far from ${v.king}. ${up(v.n)} would stand in the way.`,
    (v) => `${v.king} has forgotten ${v.place}, or so it looks. ${up(v.n)}, and a sleepy dog.`,
    (v) => `The guards of ${v.place} have been invited to a wedding. Left behind: ${v.n}. ${v.king} does not know yet.`,
    (v) => `The wall of ${v.place} has a hole, and the hole has a path. ${v.king} has promised to mend it. Guards: ${v.n}.`,
    (v) => `In ${v.place} they are still waiting for the soldiers that ${v.king} promised last year. So far it has ${v.n}.`,
    (v) => `Three roads lead to ${v.place}, and ${v.king} watches one. Your scouts took the other two. Guards: ${v.n}.`,
    (v) => `The barns of ${v.place} are full and the watchtower is empty. It belongs to ${v.king}. Guards: ${v.n}.`,
    (v) => `The captain of ${v.place} has gone fishing, and ${v.king} pays him for it. On duty: ${v.n}.`,
    (v) => `A peddler sold playing cards to the guards of ${v.place}. They have not looked up since. ${v.king} would be angry. Guards: ${v.n}.`,
    (v) => `${v.place} has a new gate, but ${v.king} has forgotten to send the lock. Behind it: ${v.n}.`,
    (v) => `Your people sell butter in ${v.place} and look around while they do it. It belongs to ${v.king}. Guards: ${v.n}.`,
  ],
  see(c) {
    const K = new Set(kings(c).map((l) => l.id)),
      ally = allies(c, 'you');
    let best = null;
    for (const q of c._list()) {
      if (q.kind === 'castle' || !K.has(q.owner) || ally.includes(q.owner) || q.siege || !known_place(c, q.id)) continue;
      const n = count(q.garrison),
        d = far(c, q.p);
      if (n < 5 + 3 * c.age && d < 170 && (!best || d < best.d)) best = { d, n, q };
    }
    return best && { v: { place: best.q.name, king: c.who(best.q.owner), n: heads(about(best.n)) }, p: best.q.p, about: best.q.id };
  },
});
// An army of yours that stands about.
sign('idle_army', {
  kind: 'army',
  need: 'people',
  size: 'small',
  every: 700,
  texts: [
    (v) => `${v.army} has nothing to do and plays cards for buttons. March, or go home and save the bread?`,
    (v) => `The cooks of ${v.army} ask how long they will stay. They would like to know before they plant onions.`,
    (v) => `${v.army} stands in the grass and waits for a word from you: on, or home.`,
    (v) => `Somebody in ${v.army} has built a very good bench. They have been there too long.`,
    (v) => `${v.army} has adopted a goat. It has a rank by now. Give them something to do, or send them home.`,
    (v) => `The peasants thank ${v.army} for its help with the hay. That is not what you pay them for.`,
    (v) => `${v.army} has run out of songs and has begun again with the first one.`,
    (v) => `The boots of ${v.army} have never been so clean. The bread bill has never been so high.`,
    (v) => `Mushrooms grow between the tents of ${v.army}.`,
    (v) => `Two men of ${v.army} have opened a small tavern. The others are its customers. All day.`,
    (v) => `${v.army} has dug a ditch, and filled it in again, and is digging it now for the third time.`,
    (v) => `The captain of ${v.army} writes that all is quiet. He has written it every day, with fewer words each time.`,
  ],
  see(c) {
    const a = [...c.armies.values()].find(
      (x) =>
        x.owner === 'you' &&
        !x.fight &&
        !x.sea &&
        !x.hold &&
        x.order?.do === 'camp' &&
        !(x.path?.length > 0) &&
        !c.places.get(x.order.place)?.siege &&
        count(x.units) > 9,
    );
    return a ? { v: { army: a.name }, p: { x: a.p.x, y: a.p.y }, about: 'a' + a.id } : null;
  },
});
// A place of yours with nobody on the walls, and somebody who is no friend not far from it.
sign('thin', {
  kind: 'guard',
  need: 'threat',
  size: 'small',
  pull: 10,
  every: 600,
  texts: [
    (v) => `${up(v.n)} on the walls of ${v.place}, and ${v.king} is an hour away. Send men, or let it go and keep them together.`,
    (v) => `Riders of ${v.king} looked at ${v.place} from the hill today and took their time. ${up(v.n)} looked back.`,
    (v) => `The gate of ${v.place} squeaks, and only ${v.n} to oil it. ${v.king} must hear it by now.`,
    (v) => `${v.place} asks for soldiers. It has ${v.n}, and ${v.king} is close.`,
    (v) => `Children play on the walls of ${v.place}, and that is all. Soldiers: ${v.n}. ${v.king} lives next door.`,
    (v) => `A thief climbed over the wall of ${v.place} last night, and back again, with a clock. Guards: ${v.n}. ${v.king} has better climbers.`,
    (v) => `${v.king} has asked a peddler how many men stand in ${v.place}. The peddler has told him: ${v.n}.`,
    (v) => `In ${v.place} they have put helmets on broomsticks along the wall. Real guards: ${v.n}. ${v.king} is not far away.`,
    (v) => `The watch in ${v.place} sleeps in shifts, and the shifts are long. Guards: ${v.n}. ${v.king} never sleeps much.`,
    (v) => `From ${v.place} you can see the towers of ${v.king}. And from there they can see you: ${v.n}.`,
    (v) => `The mayor of ${v.place} has had his silver sent to his sister. On the walls: ${v.n}. Next door: ${v.king}.`,
  ],
  see(c) {
    const foes = kings(c).filter((l) => at_war(c, 'you', l.id) || rel(c, l.id, 'you').feel < -15);
    if (!foes.length) return null;
    let best = null;
    for (const q of yours(c)) {
      const n = count(q.garrison);
      if (q.siege || n >= 4 + 2 * c.age) continue;
      for (const p of c._list()) {
        const l = p.kind === 'castle' && foes.find((f) => f.id === p.owner),
          d = l && dist(p.p, q.p);
        if (l && d < 150 && known_place(c, p.id) && (!best || d < best.d)) best = { d, q, l, n };
      }
    }
    return best && { v: { place: best.q.name, king: c.who(best.l.id), n: heads(about(best.n)) }, p: best.q.p, about: best.q.id };
  },
});

// ================================================================ huge projects
letter('project_pace', {
  kind: 'project',
  need: 'wonder',
  size: 'small',
  pull: -5,
  every: 1300,
  texts: [
    (v) => `The builders of ${v.work} have blisters and opinions. They could go faster, for money. They could also use a day off.`,
    (v) => `Your master builder counts on his fingers and runs out of them. ${v.work} can be hurried, or done well rested.`,
    (v) => `The whole town walks out on Sundays to look at ${v.work}. The men who build it would rather sleep.`,
    (v) => `Somebody has carved a rude picture of the overseer on ${v.work}. The men are tired. Or bored.`,
    (v) => `Two teams race each other on ${v.work}. The left side is a little higher now.`,
    (v) => `The cook on the building site of ${v.work} has run away. He could not look at any more beans.`,
    (v) => `${up(v.work)} casts a shadow on the market now. The market women want to know how long it will take.`,
    (v) => `The foreman of ${v.work} has dreamed that it was finished. He cried when he woke up.`,
  ],
  see(c) {
    const P = c.projects?.you,
      A = P && PROJECT[P.id];
    if (!A || P.done || P.paused || P.trouble === 'open' || P.until > c.t) return null;
    return {
      v: { work: low(A.name).replace(/^the /, 'the ') },
      p: c.places.get(P.place)?.p,
      opts: [
        P.hurry
          ? order(
              c,
              'slow',
              'Back to the usual pace',
              { do: 'project', what: 'go' },
              'It costs no more than planned from now on.',
              'The builders put the torches out and go home at dusk.',
            )
          : order(c, 'hurry', 'Hurry', { do: 'project', what: 'hurry' }, '', 'Torches burn on the building site tonight.'),
        say('rest', 'A day off for everybody', 'The work stands still for a day. The mood in your capital rises by 8.'),
        say('no', 'Go on like this', 'Nothing changes.'),
      ],
    };
  },
  does: {
    rest(c) {
      const h = seat(c),
        P = c.projects?.you;
      if (P) P.until = c.t + DAY;
      h.joy = Math.min(20, (h.joy || 0) + 8);
      h.joy_why = 'A day off';
      tell(c, `A day without hammers. ${h.name} sleeps late.`, h.p);
    },
  },
  gone: (c) => !c.projects?.you || c.projects.you.done,
});
letter('age_near', {
  every: 1500,
  texts: [
    (v) => `${v.king} has done half of ${v.work}. When it stands, a new age begins there first.`,
    (v) => `Travelers from ${v.king} talk of nothing but ${v.work}. It is further along than yours.`,
    (v) => `The masons of ${v.king} sing at work, and they sing faster every week. ${up(v.work)} is half done.`,
    (v) => `${v.king} has already ordered the flowers for ${v.work}. The feast will come before yours, if nothing happens.`,
    (v) => `Your scouts have drawn ${v.work} from a hill in the land of ${v.king}. The paper was too small.`,
  ],
  see(c) {
    const l = kings(c)
      .filter((o) => project_known(c, o.id) && !c.projects?.[o.id]?.done && project_share(c, o.id) >= 0.45)
      .sort((a, b) => project_share(c, b.id) - project_share(c, a.id))[0];
    if (!l || at_war(c, 'you', l.id)) return null;
    const key = KEY_GOODS[c.age].filter((k) => (c.vault.keys[k] || 0) >= 14).sort((a, b) => c.vault.keys[b] - c.vault.keys[a])[0],
      n = Math.floor(Math.min(coins(c, 150), l.gold * 0.5));
    return {
      v: { king: c.who(l.id), work: low(PROJECT[c.projects[l.id].id].name) },
      about: l.id,
      lord: l.id,
      x: { l: l.id, key, n },
      opts: [
        key && n > 20 && say('sell', `Sell them 8 ${good(key)}`, `${n} gold for you. They get done sooner, and like you 6 more.`),
        say(
          'bribe',
          'Pay their carters to get lost',
          'Their work stands still for two days. A 1-in-3 chance they find out: they like you 14 less.',
          coins(c, 80),
        ),
        order(c, 'hurry', 'Hurry our own work', { do: 'project', what: 'hurry' }, '', 'Torches burn on the building site tonight.'),
        say('no', 'Let them build', 'Nothing changes.'),
      ],
    };
  },
  does: {
    sell(c, x) {
      const l = c.lords.get(x.l),
        P = c.projects[x.l],
        n = Math.min(x.n, Math.floor(l.gold));
      if ((c.vault.keys[x.key] || 0) < 8 || !P) return;
      c.vault.keys[x.key] -= 8;
      l.keys[x.key] = (l.keys[x.key] || 0) + 8;
      l.gold -= n;
      seat(c).store.gold += n;
      P.p = Math.min(0.99, P.p + 0.25);
      feel_add2(c, x.l, 'you', 'sold', 'Helped with the great work', 6);
      tell(c, `${short(c, x.l)} pays ${n} gold, and the work there goes on faster.`);
    },
    bribe(c, x) {
      const P = c.projects[x.l],
        out = c.rnd() < 1 / 3;
      if (P) P.until = Math.max(P.until || 0, c.t + 2 * DAY);
      if (out) feel_add2(c, x.l, 'you', 'spy', 'Paid our carters', -14);
      tell(c, `The carts of ${short(c, x.l)} have lost their way for two days.${out ? ' One carter has talked.' : ''}`, null, out ? 'bad' : 'good');
    },
  },
  gone: (c, q) => !c.projects?.[q.x.l] || !!c.projects[q.x.l].done,
});

// ================================================================ the council
const JOB_WISH = {
  food: 'full barns first',
  gold: 'a big market day',
  build: 'more houses',
  learn: 'more books',
  guard: 'more men on the walls',
  war: 'an army that marches',
  words: 'more letters and gifts',
  spies: 'gold for quiet friends',
};
letter('quarrel', {
  gone: (c, q) => sits(c, q.x.ja) !== q.x.a || sits(c, q.x.jb) !== q.x.b,
  texts: [
    (v) => `${v.a} wants ${v.wa}. ${v.b} wants ${v.wb}. They no longer eat at the same table.`,
    (v) => `${v.a} has called ${v.b} a fool, in front of the cook. It was about ${v.wa}. ${v.b} still says: ${v.wb}.`,
    (v) => `The council sat until midnight. ${v.a}: ${v.wa}. ${v.b}: ${v.wb}. A chair is broken.`,
    (v) => `${v.a} and ${v.b} have both left a note on your pillow. One says: ${v.wa}. The other says: ${v.wb}.`,
    (v) => `${v.a} and ${v.b} write each other letters, from one end of the table to the other. ${up(v.wa)}! No, ${v.wb}!`,
    (v) => `There was a bet between ${v.a} and ${v.b} on what you would say. ${v.a} hopes for ${v.wa}, ${v.b} for ${v.wb}.`,
    (v) => `The servants carry the soup around ${v.a} and ${v.b} in a wide circle. It is about ${v.wa} or ${v.wb}.`,
  ],
  see(c) {
    const L = JOBS8.map(({ id }) => ({ job: id, p: one(c, sits(c, id)) })).filter((o) => o.p?.person && !o.p.fresh && JOB_WISH[o.job]);
    if (L.length < 2) return null;
    // the two who are least content
    L.sort((a, b) => a.p.mood - b.p.mood || (a.job < b.job ? -1 : 1));
    const [a, b] = L,
      name = (o) => o.p.name,
      n = coins(c, 40),
      o = (id, x, y) => say(id, `${name(x)} is right`, `${n} gold for that, and ${name(x)} is 14 happier. ${name(y)} is 8 less happy.`, n);
    if (a.p === b.p) return null;
    return {
      v: { a: name(a), b: name(b), wa: JOB_WISH[a.job], wb: JOB_WISH[b.job] },
      about: [a.job, b.job].sort().join('|'),
      x: { a: a.p.id, b: b.p.id, ja: a.job, jb: b.job },
      opts: [o('a', a, b), o('b', b, a), say('none', 'Send both out', 'Costs nothing. Both are 5 less happy.')],
    };
  },
  does: (() => {
    const right = (c, x, a, b, job) => {
      const h = seat(c),
        P = (id) => c.folk.get(id);
      if (P(a)) sway(c, P(a), 'quarrel', 'You took my side', 14);
      if (P(b)) sway(c, P(b), 'quarrel', 'You took the other side', -8);
      if (job === 'war' || job === 'guard') return levy(c, 3 + c.age);
      if (job === 'learn' && c.research.now) c.research.points += 10 * cost_of_age(c.age);
      else if (job === 'food') h.store.food += 60;
      else if (job === 'build') h.store.wood += 40;
      else if (job === 'words') for (const l of kings(c)) feel_add2(c, l.id, 'you', 'gifts', 'Friendly letters and gifts', 4);
      else if (job === 'spies') for (const l of kings(c)) c.spies.nets['you|' + l.id] = Math.min(100, (c.spies.nets['you|' + l.id] || 0) + 8);
      else ((h.joy = Math.min(20, (h.joy || 0) + 6)), (h.joy_why = 'Market day'));
      tell(c, `${P(a)?.name || 'One of them'} gets ${JOB_WISH[job]}, as far as the gold goes.`);
    };
    return {
      a: (c, x) => right(c, x, x.a, x.b, x.ja),
      b: (c, x) => right(c, x, x.b, x.a, x.jb),
      none(c, x) {
        for (const id of [x.a, x.b]) if (c.folk.get(id)) sway(c, c.folk.get(id), 'quarrel', 'You sent me out', -5);
        tell(c, 'Both have left by different doors.', null, '');
      },
    };
  })(),
});
letter('gifted', {
  gone: (c, q) => sits(c, q.x.job) !== q.x.o || !(c.council.pool || []).some((p) => p.id === q.x.p),
  texts: [
    (v) => `${v.who} looks for a master. People say there is nobody better, and ${v.who} says so too.`,
    (v) => `${v.who} has been seen with two of your clerks, laughing at your accounts. Such a head would be of use.`,
    (v) => `${v.who} would serve you, or somebody else by Friday.`,
    (v) => `${v.who} has corrected a mistake in your accounts, through the window, in passing.`,
    (v) => `Three of your neighbors have made ${v.who} an offer. The answer to all of them was your address.`,
    (v) => `${v.who} beat your whole council at chess last night, all at the same time.`,
  ],
  see(c) {
    let best = null;
    for (const p of c.council?.pool || [])
      for (const { id } of JOBS8) {
        const o = one(c, sits(c, id)),
          gain = o ? skill_of(c, p.id, id) - skill_of(c, o.id, id) : 0;
        if (gain >= 2 && (!best || gain > best.gain)) best = { p, job: id, o, gain };
      }
    if (!best) return null;
    const n = coins(c, 45);
    return {
      v: { who: best.p.name },
      x: { p: best.p.id, o: best.o.id, n, job: best.job },
      opts: [
        order(
          c,
          'seat',
          `Take the place of ${best.o.name}`,
          { do: 'member', what: 'seat', job: best.job, who: best.p.id },
          `Much better at it. ${best.o.name} will not forgive you soon.`,
          `${best.p.name} has moved in and already moved the desk.`,
        ),
        say('loyal', `Stand by ${best.o.name}`, `${n} gold for lessons. ${best.o.name} is 16 happier, and the stranger goes elsewhere.`, n),
        say('no', 'Not now', 'Nothing changes.'),
      ],
    };
  },
  does: {
    loyal(c, x) {
      const o = c.folk.get(x.o);
      if (o) sway(c, o, 'loyal', 'You stood by me', 16);
      c.council.pool = (c.council.pool || []).filter((p) => p.id !== x.p);
      tell(c, `${o?.name || 'Your counselor'} walks taller today. The stranger has taken the road.`);
    },
  },
});

// ================================================================ finds, rumours and people on the road
letter('scout_find', {
  texts: [
    (v) => `A shepherd has seen something ${v.way} of ${v.place} and will not say what. He looks frightened, and pleased.`,
    (v) => `Birds circle every evening over the same spot ${v.way} of ${v.place}. No road goes there.`,
    (v) => `A child has come home from the hills ${v.way} of ${v.place} with an old coin in their shoe.`,
    (v) => `There are lights at night ${v.way} of ${v.place}. Nobody lives there.`,
    (v) => `A map in a dead man's coat has an X on it, ${v.way} of ${v.place}.`,
    (v) => `The hunters no longer go ${v.way} of ${v.place}. They say the ground sounds hollow.`,
    (v) => `A dog has dug all night ${v.way} of ${v.place}, and now nobody can call it away from there.`,
    (v) => `The old song of ${v.place} has a verse that nobody sings aloud. It says: go ${v.way}, and count the stones.`,
    (v) => `After the last storm the water ${v.way} of ${v.place} runs red. It smells of iron, or of something older.`,
    (v) => `Two brothers from ${v.place} went ${v.way} to look for a sheep. They came back rich, and will not talk to each other.`,
    (v) => `A traveler asked the way in ${v.place}, went ${v.way}, and left his spade behind on purpose, it seems.`,
    (v) => `Snow never stays on one hill ${v.way} of ${v.place}. The children say that somebody lives under it.`,
  ],
  see(c) {
    let best = null;
    for (const f of c.land.finds || []) {
      if (c.finds[f.id]) continue;
      const d = far(c, f);
      if (d < 260 && (!best || d < best.d)) best = { d, f };
    }
    if (!best) return null;
    const { f } = best,
      q = yours(c).sort((a, b) => dist(a.p, f) - dist(b.p, f))[0],
      dx = f.x - q.p.x,
      dy = f.y - q.p.y,
      way = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'east' : 'west') : dy > 0 ? 'south' : 'north',
      n = coins(c, 35);
    return {
      v: { way, place: q.name },
      p: q.p,
      x: { f: f.id, n },
      opts: [
        order(
          c,
          'go',
          'Send a scout',
          { do: 'explore', p: { x: f.x, y: f.y } },
          'One man goes and looks. What he finds is yours.',
          'A scout has packed bread for three days and gone.',
        ),
        say('sell', 'Sell the story', `A merchant pays ${n} gold today, and digs there himself.`),
        say('no', 'Leave it', 'It may still lie there later.'),
      ],
    };
  },
  does: {
    sell(c, x) {
      c.finds[x.f] = { t: c.t, how: 'sold' };
      seat(c).store.gold += x.n;
      tell(c, `${x.n} gold for a story. The merchant was in a great hurry.`);
    },
  },
  gone: (c, q) => !!c.finds[q.x.f],
});
letter('map_seller', {
  kind: 'find',
  need: 'wonder',
  size: 'small',
  every: 1100,
  fresh: 1,
  gone: (c, q) => !rumours(c).some((r) => r.id === q.x.r),
  texts: [
    (v) => `A peddler unrolls a map of ${v.land}. Half of it is wine. He wants gold for the other half.`,
    (v) => `A sailor with one boot has been in ${v.land} and would draw it for you, for the price of a boot. A golden one.`,
    (v) => `"${v.text}" says a monk who has walked through ${v.land}. He carries a drawing.`,
    (v) => `An old soldier fought in ${v.land} and remembers every hill, if he is paid.`,
    (v) => `A woman has embroidered ${v.land} on a tablecloth, with every bridge. She has walked over all of them.`,
    (v) => `Two brothers sell the same map of ${v.land}. The rivers do not agree, but the towns do.`,
    (v) => `A boy has drawn ${v.land} from the stories of his grandfather. The old man nods at every hill.`,
    (v) => `A cook from ${v.land} has quarreled with his master. He would show you every back door, for a price.`,
  ],
  see(c) {
    const at = seat(c).p,
      r = rumours(c).sort((a, b) => dist(a.p, at) - dist(b.p, at) || (a.id < b.id ? -1 : 1))[0];
    if (!r) return null;
    const land = [...c.land.places.values()].find((q) => q.region === r.id);
    return {
      v: { land: r.name || 'a land you have never seen', text: r.text },
      about: r.id,
      x: { r: r.id, p: { x: land?.p.x ?? r.p.x, y: land?.p.y ?? r.p.y } },
      opts: [
        say('buy', 'Buy the map', 'You see a piece of that land at once, and who lives there.', coins(c, 45)),
        order(
          c,
          'go',
          'Send a scout instead',
          { do: 'explore', p: r.p },
          'It takes him some days, and he sees the whole way there.',
          'Your scout has gone where the map would have been cheaper.',
        ),
        say('no', 'Send him on', 'Nothing changes.'),
      ],
    };
  },
  does: { buy: (c, x) => void reveal(c, x.p, 34, 'The map you bought') },
});
letter('stranger', {
  gone: (c) => !!seat(c).siege,
  texts: [
    (v) => `${up(v.n)} people sit on their bundles before your gate. The war of ${v.a} and ${v.b} has burned their village.`,
    (v) => `A long line of carts comes from the war between ${v.a} and ${v.b}. ${up(v.n)} people, two cows, one clock.`,
    (v) => `${up(v.n)} strangers ask for a roof. They have seen what ${v.a} and ${v.b} do to each other.`,
    (v) =>
      `A school without a school house has arrived: ${n_many(v.n, 'person', 'people')} with one blackboard. They have run from ${v.a} and ${v.b}.`,
    (v) => `${up(v.n)} people have slept in your ditch and thanked you for it this morning. Behind them ${v.a} and ${v.b} are still fighting.`,
    (v) =>
      `An old man leads ${n_many(v.n, 'person', 'people')} to your gate. "${v.a} took the barn, ${v.b} took the cow," he says. "We took the road."`,
  ],
  see(c) {
    const P = pair(c),
      h = seat(c);
    if (!P || h.siege) return null;
    const n = Math.round(6 + h.people * 0.04),
      men = bedded(c, Math.max(2, Math.round(n / 4)));
    return {
      v: { n, a: c.who(P[0].id), b: c.who(P[1].id) },
      p: h.p,
      x: { n, men, food: n * 4 },
      opts: [
        h.store.food > n * 8 && say('in', 'Let them in', `${n_many(n, 'person', 'people')} more. They eat ${n * 4} food today, and beds get short.`),
        men > 0 && say('men', 'Only those who can fight', `${n_many(men, 'soldier')} more. Your people find it hard: −4 mood.`),
        say('gold', 'Give them gold for the road', 'Everybody hears of it: your word is worth 4 more.', coins(c, 30)),
      ],
    };
  },
  does: {
    in(c, x) {
      const h = seat(c);
      h.people += x.n;
      h.store.food = Math.max(0, h.store.food - x.food);
      tell(c, `${n_many(x.n, 'person has', 'people have')} found a corner in ${h.name}. The clock already hangs in the tavern.`, h.p);
    },
    men(c, x) {
      const h = seat(c);
      h.mood = Math.max(0, h.mood - 4);
      return levy(c, x.men);
    },
    gold(c) {
      faith_add(c, 'you', 4, 'Helped people on the road');
      tell(c, 'They bless you and go on. Travelers tell it in every inn.');
    },
  },
});

// ================================================================ heroes and rivals
// The marshal of a king you fight, seen with an army that can be beaten.
sign('marshal', {
  kind: 'rival',
  need: 'threat',
  size: 'mid',
  pull: 12,
  w: 1.2,
  every: 700,
  texts: [
    (v) => `${v.who} is out there with ${v.n}, and has been seen. Meet them now, or close the gates.`,
    (v) => `The banner of ${v.who} stands on open ground, ${v.n} around it. ${v.king} will not send them alone twice.`,
    (v) => `${v.who} sleeps in a tent tonight, with ${v.n}. You know which hill.`,
    (v) => `Your watchmen know the horse: ${v.who}, with ${v.n}.`,
    (v) => `${v.who} has made camp with ${v.n} and is drinking to your health. From quite near.`,
    (v) => `A shepherd sold ${v.who} a sheep, and sells you the place where it was eaten. There are ${v.n} there.`,
    (v) => `${v.who} has lost the way, or wants you to think so. With ${v.n}, on open ground.`,
    (v) => `You can hear the drum of ${v.who} from your walls. ${up(v.n)}, says the watch, and ${v.king} is far away.`,
  ],
  see(c) {
    for (const l of kings(c)) {
      const m = l.marshal,
        a = m && at_war(c, 'you', l.id) && m.state === 'free' && c.armies.get(m.army);
      if (a && !a.fight && sees(c, 'you', a.p) && far(c, a.p) < 200)
        return { v: { who: m.name, king: c.who(l.id), n: heads(about(count(a.units))) }, p: { x: a.p.x, y: a.p.y }, about: l.id };
    }
    return null;
  },
});
letter('hero_time', {
  kind: 'hero',
  need: 'people',
  size: 'small',
  pull: -5,
  every: 900,
  texts: [
    (v) => `${v.hero} has polished the same helmet three times today. Peace does not agree with everybody.`,
    (v) => `${v.hero} asks for something to do, before something is done to the furniture.`,
    (v) => `The children follow ${v.hero} through the streets and want to hear about the last fight. For the ninth time.`,
    (v) => `${v.hero} is bored and good at everything. That is a dangerous mixture.`,
    (v) => `${v.hero} stands at the window and looks at the road.`,
    (v) => `${v.hero} has arm-wrestled the whole guard, and then the blacksmith, and is now looking at the ox.`,
    (v) => `A poet has asked ${v.hero} for a new adventure. The old one has only four verses.`,
    (v) => `${v.hero} has started to give advice to the cook. The cook asks you for help.`,
    (v) => `There is a dent in the great hall. ${v.hero} says it was there before.`,
    (v) => `Somebody has named a horse after ${v.hero}. It will not stand still either.`,
  ],
  see(c) {
    const h = [...c.heroes.values()]
      .filter((x) => !x.dead && !x.hurt && !x.army && c.places.get(x.place)?.owner === 'you')
      .sort((a, b) => b.level - a.level || (a.id < b.id ? -1 : 1))[0];
    if (!h) return null;
    const q = held(c).sort((a, b) => a.calm - b.calm || (a.id < b.id ? -1 : 1))[0],
      n = bedded(c, 2 + h.level + c.age);
    return {
      v: { hero: h.name },
      about: h.id,
      p: c.places.get(h.place).p,
      x: { hero: h.id, place: q?.id, n },
      opts: [
        q && q.calm < 90 && say('ride', `Ride through ${q.name}`, `People there want to see a hero: calm 10 more.`),
        n > 0 && say('drill', 'Teach the young ones', `${n_many(n, 'recruit finishes', 'recruits finish')} training today.`, coins(c, 30)),
        say('story', 'Tell stories in the tavern', 'Mood in your capital: 5 more for some days.'),
      ],
    };
  },
  does: {
    ride(c, x) {
      const q = c.places.get(x.place);
      q.calm = Math.min(100, q.calm + 10);
      tell(c, `All of ${q.name} stood in the street when ${c.heroes.get(x.hero).name} rode by.`, q.p);
    },
    drill: (c, x) => levy(c, x.n),
    story(c, x) {
      const h = seat(c);
      h.joy = Math.min(20, (h.joy || 0) + 5);
      h.joy_why = 'Stories of a hero';
      tell(c, `The tavern was full until morning. ${c.heroes.get(x.hero).name} won every fight again, and two new ones.`, h.p);
    },
  },
  gone: (c, q) => !c.heroes.get(q.x.hero) || c.heroes.get(q.x.hero).dead || (q.x.place && c.places.get(q.x.place)?.owner !== 'you'),
});

// ================================================================ trade and dependence
letter('two_buy', {
  kind: 'trade',
  need: 'chance',
  size: 'small',
  every: 700,
  gone: (c, q) => !rules(c, q.x.a) || !rules(c, q.x.b) || (c.vault.keys[q.x.key] || 0) < 8,
  texts: [
    (v) => `Your storehouse is full of ${v.good}. ${v.a} would pay well for some of it. ${v.b} would pay less, and be grateful.`,
    (v) => `Two buyers for one load of ${v.good}: ${v.a} brings a purse, ${v.b} brings a smile.`,
    (v) => `${v.b} is short of ${v.good} and says so. ${v.a} is short of it too, and sends gold instead of words.`,
    (v) => `The harbor master has two letters on one nail. ${v.a} wants your ${v.good}. ${v.b} needs it.`,
    (v) => `A cart of ${v.good} stands in your yard, and two envoys sit on it. ${v.a} has sent the fat one with the purse, ${v.b} the thin one.`,
    (v) => `${v.a} asks the price of ${v.good}. ${v.b} asks how your family is, and then the price of ${v.good}.`,
    (v) => `There is more ${v.good} here than you can use. ${v.a} offers more gold, ${v.b} a better memory.`,
    (v) => `Your clerk has two pens and two letters: ${v.good} for ${v.a}, or ${v.good} for ${v.b}.`,
  ],
  see(c) {
    const key = KEY_GOODS[c.age].filter((k) => (c.vault.keys[k] || 0) >= 18).sort((a, b) => c.vault.keys[b] - c.vault.keys[a])[0],
      K = key && kings(c).filter((l) => !at_war(c, 'you', l.id) && l.gold > 60),
      L = key && K.sort((a, b) => b.gold - a.gold);
    if (!key || L.length < 2) return null;
    const a = L[0],
      b = L.slice(1).sort((p, q) => strength(c, p.id) - strength(c, q.id))[0],
      each = price_key(c, key),
      n = Math.floor(Math.min(a.gold * 0.5, each * 12)),
      m = Math.floor(Math.min(b.gold * 0.4, each * 6));
    return {
      v: { good: good(key), a: c.who(a.id), b: c.who(b.id) },
      about: key,
      x: { key, a: a.id, b: b.id, n, m },
      opts: [
        say('a', `Sell to ${short(c, a.id)}`, `${n} gold for 8 ${good(key)}.`),
        say('b', `Sell to ${short(c, b.id)}`, `${m} gold for 8 ${good(key)}, and they like you 12 more.`),
        say('no', 'Keep it', 'You may need it yourself.'),
      ],
    };
  },
  does: (() => {
    const sell = (c, x, id, n, feel) => {
      const l = c.lords.get(id);
      if ((c.vault.keys[x.key] || 0) < 8 || !l.keys) return;
      n = Math.min(n, Math.floor(l.gold));
      c.vault.keys[x.key] -= 8;
      l.keys[x.key] = (l.keys[x.key] || 0) + 8;
      l.gold -= n;
      seat(c).store.gold += n;
      if (feel) feel_add2(c, id, 'you', 'sold', 'Sold when it was needed', feel);
      tell(c, `8 ${good(x.key)} go to ${short(c, id)}, ${n} gold comes back.`);
    };
    return { a: (c, x) => sell(c, x, x.a, x.n, 0), b: (c, x) => sell(c, x, x.b, x.m, 12) };
  })(),
});
letter('one_seller', {
  kind: 'trade',
  need: 'threat',
  size: 'small',
  pull: 5,
  every: 900,
  gone: (c, q) => dep(c, 'you', q.x.key, q.lord) < 0.2,
  texts: [
    (v) => `Nearly all your ${v.good} comes from ${v.king}. If they close the road, your workshops stand still.`,
    (v) => `A clerk has drawn a line under your ${v.good} and written one name beside it: ${v.king}.`,
    (v) => `${v.king} has asked in passing how you would manage without their ${v.good}. In passing.`,
    (v) => `Every load of ${v.good} in your storehouse has ${v.king}'s mark on it.`,
    (v) => `One bridge, one road, one seller: all your ${v.good} comes from ${v.king}.`,
    (v) => `The drivers who bring your ${v.good} have begun to put their feet on your table. ${v.king} sends them his regards.`,
    (v) => `If ${v.king} sneezes, you run out of ${v.good}. This week he has a cold.`,
    (v) => `Your workshops have a saint for ${v.good}. He looks a lot like ${v.king}.`,
  ],
  see(c) {
    for (const key of KEY_GOODS[c.age])
      for (const l of kings(c)) {
        if (dep(c, 'you', key, l.id) < 0.4) continue;
        const S = sellers(c, key),
          s = S.find((x) => x.king !== l.id),
          own = S.find((x) => x.king === l.id),
          more = own && Math.min(8, own.n, Math.floor(key_room(c) - (c.vault.keys[key] || 0))),
          n = s && Math.min(6, s.n, Math.floor(key_room(c) - (c.vault.keys[key] || 0))),
          g = coins(c, 40);
        return {
          v: { good: good(key), king: c.who(l.id) },
          about: key,
          lord: l.id,
          x: { key },
          opts: [
            n > 0 &&
              order(
                c,
                'other',
                `Buy from ${s.name}`,
                { do: 'buy_key', key, n, from: s.id },
                `${n_many(n, 'load')} from somebody else. You need ${short(c, l.id)} a little less.`,
                `${n} ${good(key)} have come from ${s.name}.`,
              ),
            !(n > 0) &&
              more > 0 &&
              order(
                c,
                'store',
                `Lay in ${more} more`,
                { do: 'buy_key', key, n: more, from: own.id },
                'If they close the road one day, you have time.',
                `${more} ${good(key)} are stacked to the roof, for bad days.`,
              ),
            order(
              c,
              'gift',
              `A gift for ${short(c, l.id)}`,
              { do: 'deal', to: l.id, kind: 'gift', give: { gold: g } },
              'Friends do not close roads.',
            ),
            say('no', 'It has gone well so far', 'Nothing changes.'),
          ],
        };
      }
    return null;
  },
});
letter('toll', {
  kind: 'trade',
  need: 'people',
  size: 'small',
  every: 1200,
  gone: (c, q) => !(rel(c, 'you', q.lord).pact.trade > c.t) || !!rel(c, 'you', q.lord).toll,
  texts: [
    (v) => `The carts of ${v.king} roll over your bridges all day and pay nothing. Your bridge keeper has bought a box with a slit in it.`,
    (v) => `More carts from ${v.king} than ever. The road is worn, and somebody has to pay for it.`,
    (v) => `Merchants of ${v.king} call your roads the best in the land. They would say so for nothing.`,
    (v) => `A wheel of ${v.king}'s has broken your best bridge, and the driver has complained about the bridge.`,
    (v) => `The children count the carts of ${v.king} on their way to school. They cannot count that far.`,
    (v) => `There is dust on every table along the road, and it is the dust of ${v.king}'s carts.`,
  ],
  see(c) {
    const l = kings(c).find((o) => rel(c, 'you', o.id).pact.trade > c.t && !rel(c, 'you', o.id).toll);
    if (!l) return null;
    const o = (x, text, help) => order(c, 't' + x, text, { do: 'deal', to: l.id, kind: 'toll', x }, help);
    return {
      v: { king: c.who(l.id) },
      about: l.id,
      lord: l.id,
      opts: [
        o(10, 'A small toll', '10 of every 100 gold. They will grumble.'),
        o(25, 'A high toll', '25 of every 100 gold. They will be angry, and trade less.'),
        say('free', 'Free roads, and tell everybody', `${short(c, l.id)} likes you 8 more.`),
      ],
    };
  },
  does: {
    free(c, x, q) {
      feel_add2(c, q.lord, 'you', 'roads', 'Their roads are free', 8);
      tell(c, `The merchants of ${short(c, q.lord)} drink to your roads.`);
    },
  },
});
letter('works:dig', {
  texts: [
    (v) => `The ground at ${v.place} is full of ${v.good}, and nobody digs. ${v.king} has asked whether their people may.`,
    (v) => `A goat has kicked a stone loose at ${v.place}. Under it: ${v.good}. ${v.king} heard of it before you did.`,
    (v) => `${v.place} sits on ${v.good} and grows cabbages. ${v.king} would pay to dig there for a while.`,
    (v) => `Your miners want to open the ground at ${v.place}. It is full of ${v.good}. So is ${v.king}’s letter, full of offers.`,
    (v) => `The water at ${v.place} tastes of ${v.good}. ${v.king} has asked for a second glass.`,
    (v) => `A farmer from ${v.place} has built his pigsty out of ${v.good}. An envoy of ${v.king} admired it for an hour.`,
    (v) => `Under ${v.place} lies more ${v.good} than anybody can carry. ${v.king} has offered to help with the carrying.`,
    (v) => `The well diggers of ${v.place} found ${v.good} and were angry, because they wanted water. ${v.king} was not angry at all.`,
  ],
  see(c) {
    const d = deposits_of(c).find((x) => x.key !== 'horses' && x.place.owner === 'you' && !(x.works > 0) && !x.place.siege && !x.place.lent),
      l =
        d &&
        kings(c)
          .filter((o) => !at_war(c, 'you', o.id))
          .sort((a, b) => b.gold - a.gold)[0];
    if (!l) return null;
    const n = Math.floor(Math.min(l.gold * 0.5, dig_cost(c, 'you').gold * 1.2));
    return {
      v: { good: good(d.key), place: d.place.name, king: c.who(l.id) },
      about: d.place.id,
      p: d.place.p,
      x: { place: d.place.id, l: l.id, key: d.key, n },
      opts: [
        order(c, 'dig', 'Dig ourselves', { do: 'dig_works', place: d.place.id }, '', `Your miners open the ground at ${d.place.name}.`),
        n > 10 && say('lend', `Let ${short(c, l.id)} dig first`, `${n} gold now, and they like you 8 more. They carry 16 ${good(d.key)} away.`),
        say('no', 'Leave it in the ground', 'It does not run away.'),
      ],
    };
  },
  does: {
    lend(c, x) {
      const l = c.lords.get(x.l),
        n = Math.min(x.n, Math.floor(l.gold));
      l.gold -= n;
      if (l.keys) l.keys[x.key] = (l.keys[x.key] || 0) + 16;
      seat(c).store.gold += n;
      feel_add2(c, x.l, 'you', 'dig', 'Let us dig on their land', 8);
      tell(c, `${n} gold for you. The miners of ${short(c, x.l)} sing in a language nobody here knows.`, c.places.get(x.place)?.p);
    },
  },
  gone: (c, q) => !rules(c, q.x.l) || c.places.get(q.x.place)?.owner !== 'you' || c.places.get(q.x.place).works > 0,
});

// ================================================================ the town and what it lacks
letter('need:mood', {
  texts: [
    (v) => `Nobody sings in ${v.place}. The tax man says it is the weather. The weather is fine.`,
    (v) => `Somebody has written a number on your gate in ${v.place}. It is the tax, and beside it stands a word.`,
    (v) => `The tavern keeper of ${v.place} says that people drink less and talk more. That is the wrong way around.`,
    (v) => `In ${v.place} they have hung a wreath on the tax house. It is not a birthday.`,
    (v) => `The barber of ${v.place} no longer talks to anybody. That has never happened before.`,
    (v) => `Your picture in ${v.place} has been given a mustache. Then horns. It is a good likeness, says the guard.`,
    (v) => `People in ${v.place} greet your tax man by closing the shutters, one after the other, all along the street.`,
    (v) => `The clown of ${v.place} has asked for other work. He says that nobody is left who laughs.`,
  ],
  see(c) {
    const q = yours(c)
      .filter((p) => p.mood < 46 && (p.tax ?? 0) > 0 && !p.siege && p.kind !== 'village')
      .sort((a, b) => a.mood - b.mood)[0];
    if (!q) return null;
    const n = coins(c, 35);
    return {
      v: { place: q.name },
      about: q.id,
      p: q.p,
      x: { place: q.id },
      opts: [
        order(
          c,
          'tax',
          'Lower the tax',
          { do: 'tax', place: q.id, level: q.tax - 1 },
          'The mood climbs day by day. You collect less gold every day.',
          `The tax in ${q.name} is lower. The tavern drinks to you.`,
        ),
        say('fair', 'Pay for a fair', 'Mood 10 more for some days. The tax stays.', n),
        say('no', 'They will get used to it', 'Nothing changes.'),
      ],
    };
  },
  does: {
    fair(c, x) {
      const q = c.places.get(x.place);
      q.joy = Math.min(20, (q.joy || 0) + 10);
      q.joy_why = 'The fair';
      tell(c, `A bear, a tightrope walker and far too much cake: ${q.name} has a fair.`, q.p);
    },
  },
  gone: (c, q) => c.places.get(q.x.place)?.owner !== 'you' || c.places.get(q.x.place).mood >= 60,
});
letter('need:food', {
  gone: (c) => !!seat(c).siege || seat(c).food_days >= 5,
  texts: [
    (v) => `Bread for ${v.days} in ${v.place}. The bakers have begun to weigh the crumbs.`,
    (v) => `The barns of ${v.place} echo. ${up(v.days)}, says the steward, and says it quietly.`,
    (v) => `Mice are leaving ${v.place}. There is food for ${v.days}.`,
    (v) => `In ${v.place} they have begun to call porridge a feast. There is food for ${v.days}.`,
    (v) => `The geese of ${v.place} have been given names, so that nobody eats them. It will not help for long: food for ${v.days}.`,
    (v) => `The line at the bakery of ${v.place} starts before the baker gets up. Food for ${v.days}.`,
    (v) => `The steward of ${v.place} has weighed the last sacks, and then he has weighed them again. Food for ${v.days}.`,
  ],
  see(c) {
    const h = seat(c);
    if (h.siege || !(h.food_days < 3) || (h.flow?.food ?? 0) >= 0) return null;
    const n = coins(c, 50),
      food = Math.round(h.people * 2);
    return {
      v: { place: h.name, days: h.food_days < 1 ? 'less than a day' : h.food_days < 2 ? 'a day' : 'two days' },
      p: h.p,
      x: { food },
      opts: [
        (h.rations ?? 1) > 0 &&
          order(
            c,
            'small',
            'Small meals',
            { do: 'rations', place: h.id, level: 0 },
            'The food lasts longer. The mood falls.',
            'The spoons in your town are smaller from today.',
          ),
        say('buy', `Buy ${food} food`, 'Carts come today, at a steep price for desperate people.', n),
        say('no', 'It will be enough', 'Nothing changes.'),
      ],
    };
  },
  does: {
    buy(c, x) {
      seat(c).store.food += x.food;
      tell(c, `${x.food} food sits in your yard. The merchants look very content.`, seat(c).p);
    },
  },
});
const OLD = ['wall', 'tower', 'gate', 'barracks', 'smithy', 'farm', 'mill', 'market', 'granary', 'scriptorium', 'woodcutter', 'quarry'];
letter('works:old', {
  ages: [2, 7],
  gone: (c, q) => c.places.get(q.x.place)?.owner !== 'you' || !!c.places.get(q.x.place).siege,
  texts: [
    (v) => `The masons of ${v.place} have time for one thing before the frost. Old ${v.a}, or old ${v.b}?`,
    (v) => `Two heaps of stone stand in the yard of ${v.place}, one for ${v.a}, one for ${v.b}. There is mortar for one.`,
    (v) => `A master builder passes through ${v.place}. He laughs at your ${v.a}. He laughs louder at your ${v.b}.`,
    (v) => `In ${v.place} they show visitors the ${v.a} and the ${v.b} as things from the time of their grandfathers.`,
    (v) => `The mayor of ${v.place} has drawn new ${v.a}. His wife has drawn new ${v.b}. Hers is better drawn.`,
    (v) => `A stone has fallen from the ${v.a} of ${v.place} into the soup of the mayor. He would rather have it from the ${v.b}.`,
    (v) => `Birds nest in the ${v.a} of ${v.place}, and mice in the ${v.b}. The masons could drive out one of them.`,
    (v) => `The oldest man in ${v.place} remembers when the ${v.a} and the ${v.b} were new. He was not impressed then either.`,
    (v) => `In ${v.place} the ${v.a} are held up by the ivy, and the ${v.b} by habit.`,
    (v) => `A visitor asked in ${v.place} whether the ${v.a} and the ${v.b} were ruins. They were in use at the time.`,
  ],
  see(c) {
    const all = (k) => (k === 'smithy' ? 'smithies' : k === 'granary' ? 'granaries' : k === 'quarry' ? 'quarries' : k === 'barracks' ? k : k + 's');
    // one place at a time, so that a look stays cheap: the next one with every beat
    const L = yours(c).filter((q) => q.kind !== 'village' && !q.siege),
      q = L[c.play.beat.n % L.length],
      opts = [];
    if (!q) return null;
    for (const kind of OLD) {
      const o = order(c, kind, `The ${all(kind)}`, { do: 'modernize', place: q.id, kind }, '', `Scaffolds go up in ${q.name}.`);
      if (o && Object.keys(o.cost || {}).every((g) => q.store?.[g] >= o.cost[g])) opts.push({ ...o, name: all(kind) });
      if (opts.length > 1) break;
    }
    if (opts.length < 2) return null;
    return {
      v: { place: q.name, a: opts[0].name, b: opts[1].name },
      about: q.id,
      p: q.p,
      x: { place: q.id },
      opts: [
        ...opts.map(({ name, ...o }) => ({ ...o, help: o.help || `New ${name} in ${q.name}.` })),
        say('no', 'Save the stone', 'Nothing changes.'),
      ],
    };
  },
});

// ================================================================ what kings and your own table do about you
// Another king has something to gain from a pact with you, and says so. You may ask for more.
const PACTS = ['trade', 'truce', 'pass', 'defend', 'ally'];
letter('letter', {
  texts: [
    (v) => `${v.king} has sent a rider, and the rider has brought wine. He speaks of one thing only: ${v.what}. ${v.line}`,
    (v) => `A long letter from ${v.king}. The weather, his horses, and on the last page: ${v.what}. ${v.line}`,
    (v) => `"We should not leave it to our sons," writes ${v.king}. He means this: ${v.what}. ${v.line}`,
    (v) => `The envoy of ${v.king} has practiced his bow. He offers ${v.what}. ${v.line}`,
    (v) => `${v.king} asks how you are. That has never happened before. Then comes ${v.what}. ${v.line}`,
    (v) => `Two sealed papers from ${v.king}, one for you, one to send back: ${v.what}. ${v.line}`,
    (v) => `A cousin of ${v.king} is passing through, he says. In his bag there is a paper: ${v.what}. ${v.line}`,
    (v) => `${v.king} has counted friends and found too few. The offer is ${v.what}. ${v.line}`,
    (v) => `Your clerks have read the letter from ${v.king} three times and find no trick. It is about ${v.what}. ${v.line}`,
    (v) => `The people of ${v.king} want it, he writes, and he wants it too: ${v.what}. ${v.line}`,
    (v) => `A short note from ${v.king}: "${up(v.what)}. Yes or no?" ${v.line}`,
    (v) => `${v.king} would like an answer before the week is out. The question is ${v.what}. ${v.line}`,
    (v) => `The envoy of ${v.king} waits in your hall and admires the ceiling. He has brought ${v.what}. ${v.line}`,
    (v) => `Somebody at the court of ${v.king} speaks well of you. The result lies on your table: ${v.what}. ${v.line}`,
    (v) => `${v.king} sends three horses and a sheet of paper. The horses are a gift, the paper is ${v.what}. ${v.line}`,
    (v) => `The rider from ${v.king} rode through the night, and fell asleep on your stairs. In his hand: ${v.what}. ${v.line}`,
    (v) => `${v.king} has had a dream about you, the letter says. It was a good one. He wakes up and offers ${v.what}. ${v.line}`,
    (v) => `Under the seal of ${v.king} stands ${v.what}, and under that in small letters: please. ${v.line}`,
    (v) => `${v.king} writes that walls are expensive and neighbors are cheap. The offer: ${v.what}. ${v.line}`,
    (v) => `A chest has come from ${v.king}. On top lie furs, at the bottom lies ${v.what}. ${v.line}`,
  ],
  see(c) {
    const K = kings(c).filter((l) => !at_war(c, 'you', l.id) && !c.asks.some((q) => q.lord === l.id)),
      n = coins(c, 40);
    // one king with every beat, so that a look stays cheap
    for (let i = 0; i < Math.min(2, K.length); i++) {
      const l = K[(c.play.beat.n + i) % K.length];
      for (const kind of PACTS) {
        const cmd = { do: 'deal', to: l.id, kind };
        if (!deal_score(c, 'you', l.id, { kind }).yes) continue;
        const yes = order(c, 'yes', 'Agree', cmd, DEALS[kind].line, '');
        if (!yes) continue;
        const more = deal_score(c, 'you', l.id, { kind, want: { gold: n } }).yes && l.gold >= n;
        return {
          v: {
            king: c.who(l.id),
            what: `${/^[aeiou]/i.test(DEALS[kind].name) ? 'an' : 'a'} ${low(DEALS[kind].name)}`.replace(/^an? (open|help)/, '$1'),
            line: DEALS[kind].line,
          },
          about: `${l.id}:${kind}`,
          lord: l.id,
          x: { l: l.id },
          opts: [
            yes,
            {
              id: 'more',
              text: `Yes, for ${n} gold`,
              help: more ? 'It looks as if they would pay it.' : 'They will probably say no, and then there is no pact.',
              cmd: { ...cmd, want: { gold: n } },
            },
            say('no', 'Say no', `${short(c, l.id)} likes you 4 less.`),
          ],
        };
      }
    }
    return null;
  },
  does: { no: (c, x) => feel_add2(c, x.l, 'you', 'refused', 'Turned down an offer', -4, 16) },
  gone: (c, q) => !c.lords.get(q.x.l)?.alive || at_war(c, 'you', q.x.l),
});

// He gathers men against a place of yours, and the signs have been seen. He comes when his time is up, whatever you answer or not, unless he is paid.
const coming = (c, kinds) =>
  (c.ops || []).find(
    (o) =>
      o.by !== 'you' &&
      !o.result &&
      o.stage === 'gather' &&
      o.signs?.[1] &&
      kinds.includes(o.kind) &&
      c.places.get(o.to)?.owner === 'you' &&
      rel(c, 'you', o.by).met,
  );
function threat(id, kinds, { texts, men, gold, sure, ...o }) {
  const n_men = (c) => men + 2 * c.age;
  letter(id, {
    texts,
    ...o,
    see(c) {
      const op = coming(c, kinds);
      if (!op) return null;
      const q = c.places.get(op.to),
        n = coins(c, gold);
      return {
        v: { king: c.who(op.by), place: q.name },
        about: q.id,
        lord: op.by,
        p: q.p,
        x: { op: op.id, to: q.id, n },
        opts: [
          say(
            'men',
            `Arm the people of ${q.name}`,
            `${n_many(n_men(c), 'more soldier stands', 'more soldiers stand')} there at once. They sleep in their own beds.`,
            coins(c, gold * 0.6),
          ),
          say(
            'pay',
            'Pay him to stay at home',
            `${Math.round(sure * 100)} in 100 that he keeps his word. If not, the gold is gone and he comes all the same.`,
            n,
          ),
          say('no', 'Let him come', `${n_many(count(q.garrison), 'soldier is', 'soldiers are')} in ${q.name} now.`),
        ],
      };
    },
    does: {
      men(c, x) {
        const q = c.places.get(x.to),
          k = pick_kind(c, 'you', 'line') || 'spear';
        q.garrison[k] = (q.garrison[k] || 0) + n_men(c);
        tell(c, `${n_many(n_men(c), 'man', 'men')} and women of ${q.name} have been given weapons and shown the wall.`, q.p);
      },
      pay(c, x, q) {
        pay(c, q.lord, x.n);
        if (c.rnd() < sure) {
          c.do({ do: 'op', id: x.op, what: 'stop', by: q.lord });
          tell(c, `${short(c, q.lord)} counts your gold and sends the men home. This time.`);
        } else tell(c, `${short(c, q.lord)} thanks you for the gold. The men keep on gathering.`, null, 'bad');
      },
    },
    gone: (c, q) => !c.ops.some((o) => o.id === q.x.op && !o.result && o.stage === 'gather') || c.places.get(q.x.to)?.owner !== 'you',
  });
}
threat('raid_sign', ['raid'], {
  men: 6,
  gold: 50,
  sure: 0.7,
  texts: [
    (v) => `Riders of ${v.king} have been seen counting the barns of ${v.place}. They were not buying.`,
    (v) => `The dogs of ${v.place} bark all night. Men of ${v.king} sleep in the woods there, without fires.`,
    (v) => `A boy from ${v.place} sold apples to soldiers of ${v.king}. They asked him which house has the cows.`,
    (v) => `${v.king} is handing out torches, and it is not dark yet. ${v.place} lies nearest.`,
    (v) => `Empty carts roll toward ${v.place}. ${v.king} means to bring them back full.`,
    (v) => `The miller of ${v.place} has buried his silver. He has a brother who serves ${v.king}.`,
    (v) => `In the woods near ${v.place} somebody has cooked for thirty. The spoons bear the mark of ${v.king}.`,
    (v) => `The ferryman has taken men of ${v.king} across, by night, without lanterns. They asked for ${v.place}.`,
    (v) => `In ${v.place} the cows are restless, and so is the watch. ${v.king} has bought a lot of rope.`,
    (v) => `A peddler has seen a list at the court of ${v.king}. On it: pigs, grain, candlesticks, ${v.place}.`,
    (v) => `There are fresh hoof marks all around ${v.place}. The shoes were made by the smith of ${v.king}.`,
    (v) => `A friend of the house writes: do not sleep in ${v.place} this week. He lives in the land of ${v.king}.`,
  ],
});
threat('king_moves', ['siege', 'take', 'landing'], {
  men: 12,
  gold: 130,
  sure: 0.55,
  texts: [
    (v) => `${v.king} is gathering an army, and all of its maps show ${v.place}.`,
    (v) => `The smiths of ${v.king} have made nothing but ladders for days. ${v.place} has walls to climb.`,
    (v) => `A deserter swears it on his mother: ${v.king} wants ${v.place}, and wants it soon.`,
    (v) => `The guests of ${v.king} drink to the fall of ${v.place}. It has not fallen yet.`,
    (v) => `${v.king} has called in every man who can hold a spoon. The road they are mending leads to ${v.place}.`,
    (v) => `Bakers in the land of ${v.king} bake bread that keeps for weeks. The sacks are marked ${v.place}.`,
    (v) => `${v.king} has kissed his children goodbye, and asked the way to ${v.place}.`,
    (v) => `A tailor has been told to sew a flag for the tower of ${v.place}. The order came from ${v.king}.`,
    (v) => `All the carts in the land of ${v.king} have been counted, greased and turned toward ${v.place}.`,
    (v) => `The fortune teller of ${v.king} has seen a great victory at ${v.place}. She was well paid for it.`,
  ],
});

// Somebody at your table listens to a rival's gold. The second sign has not come yet, or it has: then the next day may be the last.
const listening = (c) => JOBS8.map((j) => j.id).find((job) => c.council?.mem?.[sits(c, job)]?.warn >= 1 && one(c, sits(c, job))?.person);
letter('traitor', {
  max: 1, // once in an age, with one of these texts
  texts: [
    (v) => `${v.who} was seen at night with a stranger who paid for everything. Nobody else at your table knows it yet.`,
    (v) => `${v.who} has bought a house, a horse and a ring this month, on the wages you pay. Only you have counted.`,
    (v) => `A letter without a name lay under your plate: "Ask ${v.who} who pays for the wine."`,
    (v) => `${v.who} stops talking when you come in, and then talks about the weather. There is a new purse on the belt.`,
  ],
  see(c) {
    const job = listening(c);
    if (!job) return null;
    const who = sits(c, job),
      o = one(c, who),
      n = coins(c, 50);
    return {
      v: { who: o.name },
      about: String(who),
      x: { who, job },
      opts: [
        say('pay', 'Pay all debts, and say nothing', `${o.name} likes you 25 more.`, n),
        say(
          'watch',
          'Have every letter opened',
          `One chance in two to catch the messenger, with ${coins(c, 80)} gold on him. If not, ${o.name} finds out and likes you 10 less.`,
        ),
        order(c, 'out', 'Take the chair away', { do: 'member', what: 'dismiss', job }, 'Safe, and the chair is empty for a day.'),
      ],
    };
  },
  does: {
    pay: (c, x) => sway(c, one(c, x.who).person, 'debts', 'You paid the debts', 25),
    watch(c, x) {
      const o = one(c, x.who);
      if (c.rnd() < 0.5) {
        seat(c).store.gold += coins(c, 80);
        c.council.mem[x.who].warn = 0;
        sway(c, o.person, 'caught', 'You know, and said nothing', 12);
        tell(c, `The messenger ran into the arms of your guards, and his purse with him. ${o.name} is very polite today.`);
      } else {
        sway(c, o.person, 'opened', 'You open private letters', -10);
        tell(c, `The letters were about an aunt. ${o.name} knows that you read them.`, null, 'bad');
      }
    },
  },
  gone: (c, q) => sits(c, q.x.job) !== q.x.who,
});

// Somebody you have a pact with is at war. Sworn friends call by themselves (relations.js): this is about those who may only ask.
letter('ally_calls', {
  texts: [
    (v) => `${v.foe} has marched against ${v.king}. You only have a pact with ${v.king}, not an oath. The envoy asks all the same.`,
    (v) => `The envoy of ${v.king} has mud up to his knees. "${v.foe} is in our fields. You owe us nothing. Will you come?"`,
    (v) => `${v.king} is fighting ${v.foe} and writes to everybody whose name he can spell. Yours is on the first page.`,
    (v) => `A pigeon has come from ${v.king}, with one feather less and one word on its leg: ${v.foe}. Your pact says nothing about pigeons.`,
    (v) => `${v.king} sends back your last gift. It is sold, the envoy says, for arrows against ${v.foe}. Would you send another one?`,
    (v) => `The bells ring in the land of ${v.king}, and it is not a feast day. ${v.foe} is coming. They look at your road.`,
  ],
  see(c) {
    for (const l of kings(c)) {
      if (at_war(c, 'you', l.id) || allies(c, 'you').includes(l.id)) continue;
      const P = rel(c, 'you', l.id).pact || {};
      if (![P.trade, P.pass, P.truce].some((t) => t > c.t)) continue;
      const foe = kings(c).find((o) => o !== l && at_war(c, o.id, l.id) && !at_war(c, 'you', o.id) && !allies(c, 'you').includes(o.id)),
        n = coins(c, 80);
      if (!foe || rel(c, 'you', foe.id).truce > c.t) continue;
      return {
        v: { king: c.who(l.id), foe: c.who(foe.id) },
        about: l.id,
        lord: l.id,
        x: { l: l.id, foe: foe.id, n },
        opts: [
          say('go', 'Go to war beside them', `War with ${short(c, foe.id)}. ${short(c, l.id)} likes you 25 more, and your word is worth 6 more.`),
          say('gold', 'Send gold', `${short(c, l.id)} likes you 12 more, ${short(c, foe.id)} likes you 8 less.`, n),
          say('no', 'Stay out of it', `${short(c, l.id)} likes you 6 less.`),
        ],
      };
    }
    return null;
  },
  does: {
    go(c, x) {
      faith_add(c, 'you', 6, 'Helped a friend in war');
      feel_add2(c, x.l, 'you', 'helped', 'Came to help in a war', 25);
      war_start(c, 'you', x.foe, { key: 'oath', text: `Came to help ${short(c, x.l)}` });
    },
    gold(c, x) {
      pay(c, x.l, x.n);
      feel_add2(c, x.l, 'you', 'side', 'Paid for our war', 12);
      feel_add2(c, x.foe, 'you', 'side', 'Paid for the enemy', -8);
      tell(c, `The gold is on the road to ${short(c, x.l)}, under a load of cabbages.`);
    },
    no: (c, x) => feel_add2(c, x.l, 'you', 'refused', 'Did not come', -6, 16),
  },
  gone: (c, q) => !at_war(c, q.x.l, q.x.foe) || at_war(c, 'you', q.x.foe) || at_war(c, 'you', q.x.l),
});

// ================================================================ what kings do on one level and not on the lighter ones (difficulty.js: does, way)
// Easy: who has lost a fight against you pays for peace. The letter is his own (relations.js).
add_source({
  id: 'sorry',
  more: 1,
  kind: 'words',
  need: 'people',
  w: 1.6,
  every: 900,
  max: 3,
  about: (c, x) => x.l,
  when(c) {
    if (!kings_do(c, 'sorry')) return null;
    const l = kings(c).find(
      (k) => at_war(c, 'you', k.id) && k.gold >= 20 && k.mem?.some((m) => m.who === 'you' && m.key === 'beat' && c.t - m.t < 2 * DAY),
    );
    return l ? { l: l.id, gold: Math.max(20, Math.min(coins(c, 120), Math.floor(l.gold / 2))) } : null;
  },
  make: (c, x) => c.do({ do: 'deal', by: x.l, to: 'you', kind: 'peace', give: { gold: x.gold }, days: 10 }).asked || 0,
});
// He sends riders against a village of yours: the planner gives the signs and the time, as with every raid. Never more wars of their choice than the level says.
function raider(c, no = '') {
  const F = hard(c);
  if (c.t < F.first[0] || c.play.exile || c.t < (c.play.safe || 0)) return null;
  const full = c.wars.filter((w) => !w.over && w.b.includes('you')).length >= F.wars[c.age < 3 ? 0 : 1],
    V = yours(c).filter((q) => q.kind === 'village' && !q.siege);
  if (!V.length) return null;
  for (const l of kings(c).sort((a, b) => rel(c, a.id, 'you').feel - rel(c, b.id, 'you').feel)) {
    if (l.id === no || over_of(c, l.id) || allies(c, 'you').includes(l.id) || rel(c, l.id, 'you').truce > c.t || rel(c, l.id, 'you').feel > 10)
      continue;
    if ((full && !at_war(c, l.id, 'you')) || (c.ops || []).some((o) => o.by === l.id && !o.result)) continue;
    const seat_ = c.places.get(l.seat);
    if (!seat_) continue;
    return {
      l: l.id,
      to: V.sort((a, b) => dist(a.p, seat_.p) - dist(b.p, seat_.p) || (a.id < b.id ? -1 : 1))
        .slice(0, 2)
        .map((q) => q.id),
    };
  }
  return null;
}
function ride(c, x, id, L, text) {
  const W = words_for(c, 'm_' + id, L);
  // he too must look before he rides: then it comes a little later
  if (W && x.to.every((to) => intel_of(c, x.l, c.places.get(to)).lvl < 1)) {
    if (!c.scouts?.some((q) => q.of === x.l) && !c.do({ do: 'scout', by: x.l, target: x.to[0] }).ok) intel_set(c, x.l, x.to[0], 1);
    return 0;
  }
  for (const to of W ? x.to : []) {
    if (!c.do({ do: 'op_go', by: x.l, kind: 'raid', to, mode: 'leave', start: 'now', reason: { key: 'land', text } }).ok) continue;
    const q = c.places.get(to);
    c.tell('sign', W.say({ king: c.who(x.l), place: q.name, ...x.v }), q.p, 'warn');
    words_used(c, 'm_' + id);
    return 1;
  }
  return 0;
}
const BEHIND = [
  (v) => `Your army lies before ${v.town}, and ${v.king} can count. Riders gather against ${v.place}.`,
  (v) => `${v.king} has waited until your soldiers were far away at ${v.town}. Now it is the turn of ${v.place}.`,
  (v) => `"Who guards ${v.place}?" asked ${v.king}. "Nobody, they are all at ${v.town}." The horses are being saddled.`,
].map((say) => ({ say }));
// Hard: your army lies before a town, so your back is open.
add_source({
  id: 'behind',
  more: 1,
  kind: 'war',
  need: 'threat',
  pull: 15,
  w: 1.6,
  clock: 1,
  sign: 1,
  every: 1500,
  max: BEHIND.length,
  when(c) {
    if (!kings_do(c, 'behind')) return null;
    const at = c._list().find((q) => q.siege?.by === 'you'),
      x = at && raider(c, at.owner);
    return x ? { ...x, v: { town: at.name } } : null;
  },
  make: (c, x) => ride(c, x, 'behind', BEHIND, 'Your army was far away'),
});
const COMMON = [
  (v) => `${v.king} and ${v.foe} have shaken hands over a map of your land. ${v.king} begins with ${v.place}.`,
  (v) => `${v.foe} no longer fights you alone. The banner of ${v.king} has been seen on the road to ${v.place}.`,
  (v) => `One war is work, two are trouble: ${v.king} has promised ${v.foe} to burn ${v.place}.`,
].map((say) => ({ say }));
// Brutal: who fights you finds a friend.
add_source({
  id: 'common',
  more: 1,
  kind: 'war',
  need: 'threat',
  pull: 20,
  w: 1.6,
  clock: 1,
  sign: 1,
  every: 2400,
  max: COMMON.length,
  when(c) {
    if (!kings_do(c, 'common')) return null;
    const foe = kings(c).find((l) => c.t - (war_of(c, 'you', l.id)?.t ?? c.t) >= DAY),
      x = foe && raider(c, foe.id);
    return x && !at_war(c, 'you', x.l) ? { ...x, v: { foe: c.who(foe.id) } } : null;
  },
  make: (c, x) => ride(c, x, 'common', COMMON, 'Joined hands against you'),
});

// ================================================================ who has won nearly everything (ages 4 to 7)
// No war that hurts, nobody angry, hardly a king left: these live on what a conqueror has. Beaten kings' men, new places, soldiers, the last thrones, machines.
const LATE = [4, 7],
  fallen = (c) => [...c.lords.values()].filter((l) => l.alive === false || l.state === 'fallen'),
  low_kings = (c) => fallen(c).length + kings(c).filter((l) => over_of(c, l.id) === 'you').length,
  // another one each time, so that no place or king is asked about twice in a row
  turn_of = (c, kind, L) => L[(c.play.beat?.n_age[`"m_${kind}`] || 0) % L.length],
  by_new = (a, b) => (b.mine_t || 0) - (a.mine_t || 0) || (a.id < b.id ? -1 : 1);
// say(m): the line for m men, so many as found a bed
function join_up(c, q, n, say) {
  const m = enlist(c, q, n);
  tell(c, m ? say(m) : NO_BED, q.p, m ? 'good' : 'warn');
  return !!m;
}
// men of a king who come to you: only who really stands in his capital, and only while it is his
function come_over(c, id, n, say) {
  const q = c.places.get(c.lords.get(id).seat),
    m = q?.owner === id ? off(q, bedded(c, n)) : 0;
  if (m) join_up(c, seat(c), m, say);
  else tell(c, `Nobody of ${short(c, id)} has come.`, null, 'warn');
}
function glad(c, q, why, n = 10) {
  q.joy = Math.min(20, (q.joy || 0) + n);
  q.joy_why = why;
}
const colder = (q, n) => void (q.calm = Math.max(0, (q.calm ?? 100) - n));
// gold out of a king's own chest
function chest(c, id, most) {
  const l = c.lords.get(id),
    n = Math.floor(clamp((l.gold || 0) / 3, 0, most));
  l.gold -= n;
  seat(c).store.gold += n;
  return n;
}

letter('old_officer', {
  kind: 'officer',
  need: 'people',
  ages: LATE,
  every: 900,
  texts: [
    (v) => `An officer of ${v.king} stands at your gate in his old coat. The war is over, and he can do nothing else.`,
    (v) => `"I fought you for ten years," says a captain who served ${v.king}. "I know what your men do wrong."`,
    (v) => `They have found the paymaster of ${v.king} in a barn near ${v.place}. He still has the books, and a key.`,
    (v) => `The last guards of ${v.king} have come down from the hills, thin and polite. They ask what happens now.`,
    (v) => `The old cook of ${v.king} knows where everybody hid, and what they hid. He would like a job.`,
    (v) => `A flag of ${v.king} hung over ${v.place} for one night. The officer who raised it has come to say so himself.`,
    (v) => `The driver of ${v.king} has turned up with the car, and the car is very heavy at the back.`,
    (v) => `Forty men who swore an oath to ${v.king} ask whether an oath ends when the king does.`,
  ],
  see(c) {
    const L = fallen(c)
      .map((l) => ({ l, q: held(c).find((p) => p.first === l.id) }))
      .filter((x) => x.q);
    if (!L.length) return null;
    const { l, q } = turn_of(c, 'old_officer', L),
      n = bedded(c, 4 + 2 * c.age),
      g = coins(c, 50);
    return {
      v: { king: c.who(l.id), place: q.name },
      p: q.p,
      about: l.id,
      x: { place: q.id, n, g },
      opts: [
        n > 0 && say('take', 'Take them into service', `${n_many(n, 'more soldier')} in ${q.name}, at once.`, coins(c, 45)),
        say('chest', 'Ask where the money is', `${g} gold from an old cellar. ${q.name} loses 8 calm.`),
        say('home', 'Give them a farm', `The mood in ${q.name} is 10 better for some days.`, coins(c, 15)),
      ],
    };
  },
  does: {
    take: (c, x) =>
      join_up(
        c,
        c.places.get(x.place),
        x.n,
        (m) => `${n_many(m, 'old enemy stands', 'old enemies stand')} guard in ${c.places.get(x.place).name}. They know every hole in the wall.`,
      ),
    chest(c, x) {
      const q = c.places.get(x.place);
      seat(c).store.gold += x.g;
      colder(q, 8);
      tell(c, `${x.g} gold lay behind the wine in ${q.name}. The people there had hoped you would not find it.`, q.p);
    },
    home(c, x) {
      const q = c.places.get(x.place);
      glad(c, q, 'Their soldiers are home');
      tell(c, `They plow their own fields near ${q.name} now, in very straight lines.`, q.p);
    },
  },
  gone: (c, q) => c.places.get(q.x.place)?.owner !== 'you',
});

letter('new_place', {
  kind: 'place',
  need: 'people',
  ages: LATE,
  every: 700,
  texts: [
    (v) => `The keys of ${v.place} lie on your desk. Nobody has told the people there what will change.`,
    (v) => `In ${v.place} they have counted the tax money and put it in a box with your name on it. The name is spelled wrong.`,
    (v) => `The mayor of ${v.place} asks for one kind word. The young men there ask for boots.`,
    (v) => `${v.place} has been yours long enough to complain. That is a good sign, says your clerk.`,
    (v) => `A band has learned your song in ${v.place}. They would like to know for which occasion.`,
    (v) => `There is a full treasury in ${v.place}, and a school with no roof. Both have written to you.`,
    (v) => `The people of ${v.place} have voted on what to ask you for. It was a tie.`,
    (v) => `A reporter in ${v.place} writes that nobody knows what you want there. Everybody has read it.`,
    (v) => `The stationmaster of ${v.place} has kept a carriage free for you since the day it became yours.`,
    (v) => `In ${v.place} the old street signs are still up. People ask whether to take them down, and who pays.`,
  ],
  see(c) {
    const L = held(c)
      .filter((q) => q.rule !== '' && (q.calm ?? 100) >= 25)
      .sort(by_new)
      .slice(0, 12);
    if (low_kings(c) < 2 || L.length < 4) return null;
    const q = turn_of(c, 'new_place', L),
      n = bedded(c, 3 + c.age),
      g = coins(c, 40);
    return {
      v: { place: q.name },
      p: q.p,
      about: q.id,
      x: { place: q.id, n, g },
      opts: [
        say('fair', 'Pay for a feast', `The mood in ${q.name} is 10 better for some days.`, coins(c, 30)),
        say('box', 'Bring the money home', `${g} gold at once. ${q.name} loses 10 calm.`),
        n > 0 && say('men', 'Take the young men', `${n} of them become soldiers there. ${q.name} loses 5 calm.`),
      ],
    };
  },
  does: {
    fair(c, x) {
      const q = c.places.get(x.place);
      glad(c, q, 'The feast you paid for');
      tell(c, `They danced in ${q.name} until the lamps went out, and then without lamps.`, q.p);
    },
    box(c, x) {
      const q = c.places.get(x.place);
      seat(c).store.gold += x.g;
      colder(q, 10);
      tell(c, `${x.g} gold has come from ${q.name}. No letter came with it.`, q.p);
    },
    men(c, x) {
      const q = c.places.get(x.place);
      colder(q, 5);
      join_up(c, q, x.n, (m) => `${n_many(m, 'young man of', 'young men of')} ${q.name} ${m === 1 ? 'has' : 'have'} new boots, and orders.`);
    },
  },
  gone: (c, q) => c.places.get(q.x.place)?.owner !== 'you',
});

// More soldiers than the wars that are left need.
letter('many_men', {
  kind: 'army',
  need: 'people',
  ages: LATE,
  every: 1200,
  texts: [
    (v) => `${n_many(v.n, 'soldier')} sit in ${v.place} and wait for a war that is somewhere else. They have painted the barracks twice.`,
    (v) => `The general in ${v.place} has asked for an enemy. If there is none, he would take a parade.`,
    (v) => `In ${v.place} ${n_many(v.n, 'soldier')} eat breakfast, and then they wait for lunch.`,
    (v) => `The soldiers in ${v.place} have started a choir, a newspaper and a quarrel about both. There are ${v.n} of them.`,
    (v) => `Every second letter from the barracks in ${v.place} asks the same thing: when may we go home?`,
    (v) => `Your officers in ${v.place} fight the last war again every evening, with salt and pepper. They always win.`,
    (v) => `The paymaster has worked out what ${n_many(v.n, 'soldier')} in ${v.place} cost while they wait. He had to sit down.`,
    (v) => `A sergeant in ${v.place} has taught his men to knit. The socks are good. The drill is not.`,
  ],
  see(c) {
    const L = yours(c)
      .filter((q) => !q.siege && count(q.garrison) >= 12 * c.age)
      .sort((a, b) => count(b.garrison) - count(a.garrison) || (a.id < b.id ? -1 : 1))
      .slice(0, 4);
    if (low_kings(c) < 2 || !L.length) return null;
    const q = turn_of(c, 'many_men', L),
      n = 2 * c.age,
      g = coins(c, 30);
    return {
      v: { place: q.name, n: count(q.garrison) },
      p: q.p,
      about: q.id,
      x: { place: q.id, n, g },
      opts: [
        say('home', `Send ${n_many(n, 'man', 'men')} home`, `They need no pay and no bread any more, and you save ${g} gold today.`),
        say(
          'parade',
          'Hold a parade',
          `The mood in ${q.name} is 10 better for some days, and every king who is no friend likes you 4 less.`,
          coins(c, 35),
        ),
      ],
    };
  },
  does: {
    home(c, x) {
      const q = c.places.get(x.place);
      const n = off(q, x.n);
      seat(c).store.gold += Math.round((x.g * n) / x.n);
      tell(c, `${n_many(n, 'man', 'men')} have gone home from ${q.name}. Some doors were opened by children who did not know them.`, q.p);
    },
    parade(c, x) {
      const q = c.places.get(x.place);
      glad(c, q, 'The parade');
      for (const l of kings(c)) if (rel(c, l.id, 'you').feel < 30) feel_add2(c, l.id, 'you', 'parade', 'Showed off the army', -4, 12);
      tell(c, `The whole of ${q.name} stood at the road and waved. The foreign envoys counted.`, q.p);
    },
  },
  gone: (c, q) => c.places.get(q.x.place)?.owner !== 'you',
});
// n men leave, from the largest group first -> how many really did
function off(q, n) {
  let gone = 0;
  while (n > 0) {
    const [k, m] = Object.entries(q.garrison).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0] || [];
    if (!m) break;
    const go = Math.min(n, m);
    vet_drop(q, { [k]: go }); // their ranks and names go with them
    q.garrison[k] = m - go;
    if (!q.garrison[k]) delete q.garrison[k];
    n -= go;
    gone += go;
  }
  return gone;
}

letter('last_king', {
  kind: 'words',
  need: 'chance',
  ages: LATE,
  every: 800,
  pull: 10,
  texts: [
    (v) => `${v.king} has taken the maps off the wall. There was too much of your color on them.`,
    (v) => `At the court of ${v.king} they lay the table for all the old kings. Most of the chairs stay empty.`,
    (v) => `${v.king} has asked a fortune teller who comes next. She gave the money back.`,
    (v) => `The envoy of ${v.king} smiles all the time now. He used to do that only before a war.`,
    (v) => `Soldiers of ${v.king} have been seen at your border without rifles. They asked about the food.`,
    (v) => `${v.king} has moved the treasury to a train. The engine is always warm.`,
    (v) => `A present has come from ${v.king}: a clock. It is five minutes to twelve on it, and it does not run.`,
    (v) => `${v.king} has stopped calling you names in public. In private there are new ones.`,
  ],
  see(c) {
    const L = kings(c).filter((l) => !over_of(c, l.id));
    if (low_kings(c) < 3 || !L.length) return null;
    const l = turn_of(c, 'last_king', L),
      n = bedded(c, 4 + c.age),
      g = coins(c, 90),
      home = c.places.get(l.seat),
      name = short(c, l.id);
    return {
      v: { king: c.who(l.id) },
      about: l.id,
      lord: l.id,
      x: { l: l.id, n, g },
      opts: [
        l.gold >= 60 && say('gold', 'Let them pay for quiet', `Up to ${g} gold from their treasury. ${name} likes you 10 less.`),
        n > 0 &&
          home?.owner === l.id &&
          count(home.garrison) > 3 * n &&
          say('men', 'Open the border at night', `${n_many(n, 'soldier')} of ${name} change sides. ${name} likes you 12 less.`),
        say('gift', 'Send a friendly gift', `${name} likes you 14 more.`, coins(c, 50)),
        say('no', 'Say nothing', 'Nothing changes.'),
      ],
    };
  },
  does: {
    gold(c, x) {
      const n = chest(c, x.l, x.g);
      feel_add2(c, x.l, 'you', 'squeezed', 'Took money for quiet', -10, 30);
      tell(c, `${n} gold from ${short(c, x.l)}, in small notes. The envoy did not smile this time.`);
    },
    men(c, x) {
      feel_add2(c, x.l, 'you', 'lured', 'Took in their deserters', -12, 36);
      come_over(c, x.l, x.n, (m) => `${n_many(m, 'soldier')} of ${short(c, x.l)} walked over in the dark. They have brought their own spoons.`);
    },
    gift(c, x) {
      feel_add2(c, x.l, 'you', 'gift', 'A friendly gift', 14, 42);
      tell(c, `${short(c, x.l)} has shown your gift to the whole court, and had it searched first.`);
    },
  },
  gone: (c, q) => c.lords.get(q.x.l)?.alive === false || !!over_of(c, q.x.l),
});

letter('vassal_talk', {
  kind: 'vassal',
  need: 'people',
  ages: LATE,
  every: 900,
  texts: [
    (v) => `${v.king} kneels to you and still wears the crown. Today the question is what that crown is worth to you.`,
    (v) => `${v.king} asks for an evening with you, without clerks. There will be fish.`,
    (v) => `The people of ${v.king} pay two rulers now, and have begun to compare them.`,
    (v) => `${v.king} has sent you a list of everything that was done for you this year. It is long, and all of it is true.`,
    (v) => `The tailor of ${v.king} asks how low a crown should sit in your hall. He means it kindly.`,
    (v) => `${v.king} has kept a few soldiers too many, and told you so. That is either honest or clever.`,
    (v) => `In the land of ${v.king} your picture hangs beside the old one. Yours is a little higher.`,
    (v) => `${v.king} has named a bridge after you. It is the one your army came over.`,
  ],
  see(c) {
    const L = kings(c).filter((l) => over_of(c, l.id) === 'you');
    if (!L.length) return null;
    const l = turn_of(c, 'vassal_talk', L),
      n = bedded(c, 4 + 2 * c.age),
      g = coins(c, 80),
      name = short(c, l.id),
      home = c.places.get(l.seat);
    return {
      v: { king: c.who(l.id) },
      about: l.id,
      lord: l.id,
      x: { l: l.id, n, g },
      opts: [
        l.gold >= 60 && say('gold', 'Ask for more gold', `Up to ${g} gold from their treasury. ${name} likes you 8 less.`),
        n > 0 &&
          home?.owner === l.id &&
          count(home.garrison) > 2 * n &&
          say('men', 'Ask for soldiers', `${n} of them come to you. ${name} likes you 6 less.`),
        say('gift', 'Give something back', `${name} likes you 12 more.`, coins(c, 40)),
        say('no', 'Leave it as it is', 'Nothing changes.'),
      ],
    };
  },
  does: {
    gold(c, x) {
      const n = chest(c, x.l, x.g);
      feel_add2(c, x.l, 'you', 'squeezed', 'Asked for more gold', -8, 24);
      tell(c, `${short(c, x.l)} has sent ${n} gold and a very short letter.`);
    },
    men(c, x) {
      feel_add2(c, x.l, 'you', 'lured', 'Took soldiers', -6, 18);
      come_over(
        c,
        x.l,
        x.n,
        (m) => `${n_many(m, 'soldier has', 'soldiers have')} come from ${short(c, x.l)} to ${seat(c).name}. The salute is the wrong way around.`,
      );
    },
    gift(c, x) {
      feel_add2(c, x.l, 'you', 'gift', 'You gave something back', 12, 36);
      tell(c, `${short(c, x.l)} read your letter twice, and then aloud.`);
    },
  },
  gone: (c, q) => over_of(c, q.x.l) !== 'you',
});

// Robots and drones, once they are invented: work, people or guards.
letter('machines', {
  kind: 'machines',
  need: 'wonder',
  ages: [6, 7],
  every: 700,
  texts: [
    (v) => `The machines in ${v.place} have finished the work of a week. It is Tuesday, and the people stand beside them.`,
    (v) => `A robot in ${v.place} has asked for the next task forty times. Nobody had thought of a next task.`,
    (v) => `In ${v.place} a drone brings the bread now. The baker's boy watches it from the window.`,
    (v) => `The night shift in ${v.place} has no lamps any more. The machines do not need them.`,
    (v) => `Somebody in ${v.place} has put a hat on a robot, and somebody else has thrown a stone at it.`,
    (v) => `The machines in ${v.place} have worked out that they need no foreman. The foreman has written to you.`,
    (v) => `Children in ${v.place} have taught a robot to play tag. It is very good, and it does not stop.`,
    (v) => `A drone has counted everything in ${v.place}, down to the spoons. What should it count next?`,
    (v) => `In ${v.place} a machine has mended another machine, and nobody had told it to.`,
    (v) => `The oldest robot in ${v.place} has worked for a year without a break. The people want to give it a day off.`,
  ],
  see(c) {
    if (!['robots', 'drones'].some((k) => c.research?.done?.includes(k))) return null;
    const L = yours(c)
      .filter((q) => (q.kind === 'castle' || q.kind === 'home') && !q.siege)
      .sort((a, b) => (b.people || 0) - (a.people || 0) || (a.id < b.id ? -1 : 1))
      .slice(0, 8);
    if (!L.length) return null;
    const q = turn_of(c, 'machines', L),
      n = bedded(c, 2 + c.age),
      g = coins(c, 45);
    return {
      v: { place: q.name },
      p: q.p,
      about: q.id,
      x: { place: q.id, n, g },
      opts: [
        say('work', 'Let them do all the work', `${g} gold at once. The mood in ${q.name} is 6 worse for some days.`),
        say('people', 'Give the people the day off', `The mood in ${q.name} is 10 better for some days.`, coins(c, 25)),
        n > 0 && say('guard', 'Put them on the wall', `${n} more guards in ${q.name}, at once.`, coins(c, 50)),
      ],
    };
  },
  does: {
    work(c, x) {
      const q = c.places.get(x.place);
      seat(c).store.gold += x.g;
      q.joy = (q.joy || 0) - 6;
      q.joy_why = 'Machines took the work';
      tell(c, `${x.g} gold, earned in one night in ${q.name}. In the morning the people stood at the gate and were not needed.`, q.p, '');
    },
    people(c, x) {
      const q = c.places.get(x.place);
      glad(c, q, 'A day off');
      tell(c, `All of ${q.name} went to the river. The machines waved, because somebody had taught them to.`, q.p);
    },
    guard: (c, x) =>
      join_up(
        c,
        c.places.get(x.place),
        x.n,
        (m) => `${n_many(m, 'new guard stands', 'new guards stand')} on the wall of ${c.places.get(x.place).name}. Nobody has seen one blink.`,
      ),
  },
  gone: (c, q) => c.places.get(q.x.place)?.owner !== 'you',
});

// The nearest castle of a king who is not your friend: where the war could go next.
sign('next_wall', {
  kind: 'war',
  need: 'chance',
  size: 'mid',
  pull: 12,
  ages: LATE,
  every: 800,
  texts: [
    (v) => `Your generals have pushed all the little flags on the map toward ${v.place}. It belongs to ${v.king}.`,
    (v) => `From your last watchtower you can see the lights of ${v.place}. ${v.king} has not turned them off.`,
    (v) => `The road to ${v.place} has been mended, on your side. ${v.king} has noticed the good road.`,
    (v) => `${v.place} is the nearest castle that is not yours. ${v.king} knows that as well as you do.`,
    (v) => `A colonel has bet his horse that ${v.place} falls within a week. ${v.king} has bet more than that.`,
    (v) => `They dig new trenches around ${v.place}. ${v.king} reads your newspapers.`,
    (v) => `Your scouts have drawn ${v.place} from three sides. The fourth side is a lake, or a trap of ${v.king}.`,
    (v) => `${v.king} has sent the good silver away from ${v.place}. The soldiers have stayed.`,
  ],
  see(c) {
    const K = new Set(
        kings(c)
          .filter((l) => !over_of(c, l.id) && !allies(c, 'you').includes(l.id))
          .map((l) => l.id),
      ),
      L = c
        ._list()
        .filter((q) => q.kind === 'castle' && K.has(q.owner) && !q.siege && known_place(c, q.id))
        .map((q) => ({ q, d: far(c, q.p) }))
        .sort((a, b) => a.d - b.d || (a.q.id < b.q.id ? -1 : 1))
        .slice(0, 3);
    if (low_kings(c) < 2 || !L.length) return null;
    const { q } = turn_of(c, 'next_wall', L);
    return { v: { place: q.name, king: c.who(q.owner) }, p: q.p, about: q.id };
  },
});
// A place of yours with hardly a guard, far from the others: robbers and rebels look for those.
sign('bare', {
  kind: 'guard',
  need: 'people',
  size: 'small',
  ages: LATE,
  every: 800,
  texts: [
    (v) => `${v.place} has ${v.n} for the whole wall. They wave to each other in the evening.`,
    (v) => `Nobody has asked for a pass in ${v.place} for weeks. Guards there: ${v.n}.`,
    (v) => `The guardhouse of ${v.place} has been rented to a barber. Guards left: ${v.n}.`,
    (v) => `${v.place} lies far behind your armies, and it has been forgotten a little. On watch: ${v.n}.`,
    (v) => `The alarm bell of ${v.place} is used for lunch. Soldiers there: ${v.n}.`,
    (v) => `Strangers slept in the watchtower of ${v.place}, and nobody woke them. Guards: ${v.n}.`,
    (v) => `In ${v.place} the mayor locks the gate himself, after supper. Soldiers: ${v.n}.`,
    (v) => `The list of guards in ${v.place} fits on a stamp: ${v.n}.`,
  ],
  see(c) {
    const L = held(c)
      .filter((q) => (q.kind === 'castle' || q.kind === 'village') && count(q.garrison) < 2 + c.age)
      .sort((a, b) => dist(b.p, seat(c).p) - dist(a.p, seat(c).p) || (a.id < b.id ? -1 : 1))
      .slice(0, 8);
    if (low_kings(c) < 2 || !L.length) return null;
    const q = turn_of(c, 'bare', L);
    return { v: { place: q.name, n: heads(about(count(q.garrison))) }, p: q.p, about: q.id };
  },
});
