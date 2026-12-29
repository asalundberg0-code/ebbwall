// What happens to the people you know, and asks something of you. Some choices come back years later: later() plants them, and the text names what you chose.
// A tale: when(c) -> x (who and what it is about, plain and saved) or null; text(c, x); opts(c, x) -> options.
// An option: O(id, words, help, {cost, give, risk, later, say, note, act}). The numbers are added to the help from what is really given, so they cannot lie.
// Rhythm: one question at a time, at least 200 quiet seconds after each answer, never during a fight of yours or with enemies near home.
import { n_many } from './leaf.js';
import { lady as old_lady } from './marches.js';
import { leader_of } from './power/kingdoms.js';
import { Defs } from './defs.js';
import { stands, count } from './city.js';
import { ask_player, add_ask } from './decide.js';
import { feel_add } from './lords.js';
import {
  rnd,
  pick,
  between,
  turn,
  home,
  season_n,
  age,
  grown,
  alive,
  person,
  join,
  tell_of,
  tie,
  untie,
  tie_of,
  wife_of,
  sway,
  holder,
  work_of,
  take_post,
  leave_post,
  dismiss,
  candidates,
  open_posts,
  job_says,
  ruler,
  reign,
  TRAITS,
  JOBS,
  he,
  him,
  his,
  He,
  the,
  child_word,
  rename,
  free_name,
  leaf,
  face_of,
  sgn,
} from './people.js';
import {
  annal,
  fall_ill,
  heirs,
  name_heir,
  raise_child,
  foster_lord,
  RAISE,
  wed,
  match_says,
  single,
  when_was,
  kin_of,
  children,
  die,
} from './family.js';
import { seat_id } from './seat.js';

const C = Defs.CITY,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const O = (id, text, help, o = {}) => ({ id, text, help, ...o });
const r5 = (n) => Math.max(5, Math.round(n / 5) * 5),
  z = (c) => clamp(home(c).people / 60, 0.7, 2.8);
const P = (c, id) => c.folk.get(id),
  N = (c, id) => c.folk.get(id)?.name || 'somebody',
  J = (c, job) => holder(c, job),
  T_ = (c, job) => {
    const p = J(c, job);
    return p ? the(p) : `the ${JOBS[job].word}`;
  },
  Nm = (c, job) => J(c, job)?.name || `the ${JOBS[job].word}`;
const id = (p) => p?.id || '',
  has = (c, k) => stands(c, home(c)).n[k] || 0,
  // the full game has other kings; the tales about the old lords stay in the old valley
  lord = (c, k) => {
    const l = !c.full && c.lords.get(k);
    return l?.alive ? l : null;
  },
  friend = (c, k) => {
    const l = lord(c, k);
    return l && !l.at_war ? l : null;
  };
const Cap = (s) => s.charAt(0).toUpperCase() + s.slice(1),
  lady = (l) => (l._c ? (l.leader || leader_of(l.id, l.tech.age)).sex === 'f' : old_lady(l)), // _c: a king of the full game
  lhis = (l) => (lady(l) ? 'her' : 'his'),
  lhim = (l) => (lady(l) ? 'her' : 'him'),
  lhe = (l) => (lady(l) ? 'she' : 'he');
const then = (c, x) => `in the ${when_was(c, x.day)}`,
  tw = (p) => p.traits.map((t) => TRAITS[t].name.toLowerCase()).join(' and ');
const days_left = (c) => 3 - (c.day % 3),
  hero = (c, k) => {
    const h = c.heroes.get(k);
    return h && !h.dead && !h.hurt && h.place === seat_id(c) ? h : null;
  };
const village = (c) => {
  const L = [...c.places.values()].filter((q) => q.kind === 'village'),
    f = L.filter((q) => !q.owner);
  return pick(c, f.length ? f : L);
};
const foe = (c) => [...c.lords.values()].filter((l) => l.alive).sort((a, b) => a.feel - b.feel)[0] || null;
const known = (c) => [...c.folk.values()].filter((p) => alive(p) && !p.away && grown(c, p) && p.id !== c.house.ruler);
export const banish = (c, p) => {
  leave_post(c, p);
  p.gone = c.day;
  if (p.kin) p.turned_away = 1;
};

// ---------------------------------------------------------------- the tales
export const TALES = {
  loaf: {
    when: (c) => c.day > 1 && (c.season === 3 || home(c).food_days < 5) && {},
    w: 2,
    text: () =>
      'Tib, nine years old, was caught in the storehouse with a loaf under his shirt. He says it is for his sister. The guard has asked around. There is no sister.',
    opts: (c) => [
      O('work', 'Give him work in the kitchen', 'He eats where you can see him.', {
        cost: { gold: 10 },
        later: ['loaf_back', 24, 32, { how: 'work' }],
        say: 'Tib starts on Monday. The cook has counted the spoons.',
      }),
      O('keep', 'Let him keep the loaf', 'By Thursday there will be a good many boys with sisters.', {
        cost: { food: r5(14 * z(c)) },
        give: { joy: 4, why: 'The loaf' },
        say: 'Tib walks home slowly, so that everybody sees the loaf.',
      }),
      O('no', 'Take the loaf back', 'Bread is bread. He will remember it.', {
        later: ['loaf_back', 24, 32, { how: 'no' }],
        say: 'Tib hands it over. There is a bite out of it.',
      }),
    ],
  },
  loaf_back: {
    back: 1,
    who: (c) => [id(J(c, 'steward'))],
    text: (c, x) =>
      x.how === 'work'
        ? `You gave Tib work in the kitchen ${then(c, x)}, for stealing a loaf. He is a grown man now. He taught himself to read from old bills, and he has found something in the books of ${T_(c, 'steward')}.`
        : `Robbers stopped one of your carts. Their leader asked whose it was, and then he gave the driver a loaf. "Tell them it is from Tib," he said. "They took one off me ${then(c, x)}. Tell them there is a bite out of it."`,
    opts: (c, x) => {
      const s = J(c, 'steward');
      return x.how === 'work'
        ? [
            O('post', 'Make Tib steward', `Skill 8, faithful and clever.${s ? ` ${s.name} loses the post.` : ''}`, {
              act: () => {
                if (s) {
                  dismiss(c, s);
                  sway(c, s, '!tib', 'Shamed by a kitchen boy', -12);
                }
                const t = join(c, person(c, { name: 'Tib', sex: 'm', age: 19, skill: 8, traits: ['faithful', 'clever'] }));
                take_post(c, t, 'steward');
                tell_of(c, t, 'Once stole a loaf, and was given work for it.');
              },
              say: 'Tib has moved into the counting room. He keeps a loaf on the desk.',
              note: 'Made a kitchen boy steward.',
            }),
            O('quiet', s ? `Speak to ${s.name} alone` : 'Fix the accounts', 'What was missing comes back.', {
              give: { gain: { gold: r5(45 * z(c)) }, folk: s ? [[s.id, -10, 'You found the hole in the books']] : [] },
              say: 'The hole is closed. Tib was asked to forget where it was.',
            }),
            O('no', 'Tell him to stick to the kitchen', 'Nothing changes. He goes on reading.', { say: 'Tib says yes, and goes on reading.' }),
          ]
        : [
            O('men', 'Offer him a place in the watch', 'He brings his friends. They know the roads.', {
              cost: { gold: 30 },
              give: { men: { swords: 2, spear: 4 } },
              say: 'Six men came in at dusk. Tib went to look at the storehouse first.',
            }),
            O('hunt', 'Send men after him', 'He has made good money this year.', {
              risk: {
                p: 0.35,
                text: 'that he sees them first and 3 of your men fall',
                bad: { men: { spear: -3 }, grief: 3 },
                good: { gain: { gold: r5(50 * z(c)) } },
                say: 'Tib knew they were coming. He left a loaf on the road, and arrows behind it.',
              },
              say: 'They found the camp, the purse and the fire, still warm. Not Tib.',
            }),
            O('let', 'Let it go', 'The cart is gone.', { give: { gain: { food: -r5(20 * z(c)) } }, say: 'You ate the loaf. It was a fair one.' }),
          ];
    },
  },

  wolves: {
    when: (c) => c.season === 3 && J(c, 'huntsman') && !J(c, 'huntsman').ill && { a: id(J(c, 'huntsman')) },
    w: 2,
    who: (c, x) => [x.a],
    text: (c, x) => `Wolves have come down to the sheep. ${T_(c, 'huntsman')} wants six men, three nights and no advice.`,
    opts: (c, x) => [
      O('men', `Give ${him(P(c, x.a))} the men`, 'Meat, skins and quiet.', {
        give: { gain: { food: r5(35 * z(c)) }, folk: [[x.a, 8, 'You trusted the hunt to me']] },
        risk: {
          p: 0.2,
          text: `that ${N(c, x.a)} comes back badly hurt`,
          bad: {},
          act: () => fall_ill(c, P(c, x.a), 'wound'),
          say: `Five of the wolves are dead. ${N(c, x.a)} was carried home on the same pole.`,
        },
        say: `Three nights later there were seven skins on the gate. ${N(c, x.a)} slept for two days.`,
      }),
      O('fire', 'Fires and tar along the sheep pens', 'The wolves go and trouble somebody else.', {
        cost: { wood: r5(25 * z(c)) },
        say: 'The hills glowed all night. In the morning the tracks led east, toward Lord Aldous.',
      }),
      O('no', 'Let the shepherds manage', 'They have sticks.', {
        give: { gain: { food: -r5(22 * z(c)) }, folk: [[x.a, -8, 'You laughed about the wolves']] },
        say: 'The shepherds managed. The sheep did not.',
      }),
    ],
  },

  field: {
    when: (c) => (c.season === 0 || c.season === 1) && has(c, 'farm') && {},
    who: (c) => [id(J(c, 'reeve'))],
    text: () =>
      'Somebody moves the stone between two fields every night. The fields belong to two brothers who have not spoken since their father died, except through the dog.',
    opts: (c) => [
      O('wall', 'Make them build a wall there, together', 'It may take them years. They will remember whose idea it was.', {
        cost: { stone: 25 },
        later: ['field_back', 18, 26, { how: 'wall' }],
        say: 'On the first day they laid one stone each, at opposite ends.',
      }),
      O('half', 'Split the land down the middle', 'Fair, so both will be angry.', {
        give: { mood: -2, folk: [[id(J(c, 'reeve')), 6, 'You left the measuring to me']] },
        say: 'The dog has moved in with the neighbors.',
      }),
      O('one', 'Give it to the one with children', 'The other has a long memory.', {
        give: { joy: 3, why: 'The field' },
        later: ['field_back', 17, 25, { how: 'one' }],
        say: 'Five children cheered. One man went indoors and shut the window.',
      }),
    ],
  },
  field_back: {
    back: 1,
    text: (c, x) =>
      x.how === 'wall'
        ? `The two brothers have finished their wall, the one you made them build together ${then(c, x)}. It is the best wall in the valley. There is a gate in the middle of it, and a bench.`
        : `The brother who got nothing when you gave the field away, ${then(c, x)}, has dug a ditch. The water that used to run to the fields now runs to his cabbages.`,
    opts: (c, x) =>
      x.how === 'wall'
        ? [
            O('masons', 'Ask them to build for you', 'Two good masons, who talk all day.', {
              give: { men: { mason: 2 } },
              say: 'They argue about every stone. The stones are very straight.',
            }),
            O('sit', 'Go and sit on the bench', 'An afternoon gone.', {
              give: { joy: 11, why: "The brothers' wall" },
              say: 'They sat on either side of you. The dog lay on all six feet.',
              note: 'Sat on a bench between two brothers.',
            }),
          ]
        : [
            O('buy', 'Buy him a field of his own', 'Late, but a field.', {
              cost: { gold: 35 },
              give: { joy: 6, why: 'The second field' },
              say: 'He filled the ditch in the same night. He has sent cabbages.',
            }),
            O('fill', 'Send soldiers with shovels', 'It is quickly done, and everybody watches.', {
              give: { mood: -5 },
              say: 'The ditch is gone. He stood there with his hat on until they had finished.',
            }),
            O('leave', 'Let him have the water', 'The fields go thirsty this season.', {
              give: { gain: { food: -r5(25 * z(c)) } },
              say: 'They are, it must be said, enormous cabbages.',
            }),
          ],
  },

  soldier: {
    when: (c) => c.day > 2 && J(c, 'captain') && {},
    who: (c) => [id(J(c, 'captain'))],
    text: (c) =>
      `A man with one hand stands at the gate. He lost the other, he says, for your father. ${T_(c, 'captain')} says there are three of these every summer, and your father only had the one war.`,
    opts: (c) => [
      O('bed', 'Give him a bed by the small gate', 'One more mouth, and stories every night. He may stay for years.', {
        cost: { food: r5(12 * z(c)) },
        later: ['soldier_back', 17, 26, {}],
        say: 'He sleeps badly, he says. He will stay awake, if that is all right.',
      }),
      O('gold', 'Give him a pension', 'He may be lying. You will never know.', {
        cost: { gold: 25 },
        give: { joy: 4, why: 'The old soldier' },
        say: 'He counted it with the one hand, very fast.',
      }),
      O('no', 'Wish him a good road', 'The captain nods.', {
        give: { folk: [[id(J(c, 'captain')), 7, 'You listened about the beggars']] },
        say: 'He saluted with the hand he didn’t have.',
      }),
    ],
  },
  soldier_back: {
    back: 1,
    who: (c) => [id(J(c, 'captain'))],
    text: (c, x) =>
      `Somebody opened the small gate from inside last night. Three men with knives got as far as the stairs. The old soldier you gave a bed ${then(c, x)} was awake. He never slept much. He held the stairs with one hand until the guard came, and then he sat down, and that was all.`,
    opts: (c, x) => {
      const l = foe(c);
      return [
        O('house', 'Bury him with your own family', 'The great houses will talk.', {
          give: { joy: 9, why: 'The old soldier', feel: lord(c, 'crag') ? { crag: [-4, 'You bury beggars among lords'] } : {} },
          say: 'The stone says: He was here.',
          note: 'Buried a one-handed soldier among the family.',
        }),
        O('find', 'Find out who paid the three', 'It costs a purse to ask.', {
          cost: { gold: 30 },
          risk: {
            p: 0.4,
            text: 'that nobody knows',
            bad: {},
            good: { gain: { gold: 90 }, feel: l ? { [l.id]: [-6, 'You asked about three men with knives'] } : {} },
            say: 'Nobody knows, and everybody knows somebody who does.',
          },
          say: l
            ? `The purse they carried was sewn at the house of ${l.name}. ${Cap(lhe(l))} has sent gold, so that you stop asking.`
            : 'An old enemy paid, and pays again so that you stop asking.',
        }),
        O('men', 'Bury him with the soldiers', 'Every one of them will come.', {
          give: { joy: 3, why: 'The old soldier', folk: [[id(J(c, 'captain')), 14, 'You buried him as one of ours']] },
          say: 'They came in their good boots. Somebody had polished his.',
        }),
      ];
    },
  },

  bell: {
    when: (c) => has(c, 'chapel') && J(c, 'priest') && J(c, 'smith') && home(c).store.iron >= 20 && {},
    w: 2,
    who: (c) => [id(J(c, 'priest')), id(J(c, 'smith'))],
    text: (c) =>
      `There is iron to spare for one thing. ${T_(c, 'priest')} wants a bell, so that God knows where to look. ${T_(c, 'smith')} wants to make spearheads, in case He is looking somewhere else.`,
    opts: (c) => {
      const a = id(J(c, 'priest')),
        b = id(J(c, 'smith'));
      return [
        O('bell', 'Cast a bell', 'It can be heard in three villages.', {
          cost: { iron: 20 },
          give: {
            joy: 6,
            why: 'The new bell',
            folk: [
              [a, 15, 'You gave iron for the bell'],
              [b, -10, 'You gave my iron to the chapel'],
            ],
          },
          later: ['bell_back', 17, 26, { how: 'bell' }],
          say: 'It is a little flat. Nobody has told the priest.',
          note: 'Gave iron for a bell.',
        }),
        O('spears', 'Make the spearheads', 'And five who want to carry them.', {
          cost: { iron: 20 },
          give: {
            men: { spear: 5 },
            people: -5,
            folk: [
              [b, 15, 'You gave iron for spears'],
              [a, -12, 'You chose spears over the bell'],
            ],
          },
          later: ['bell_back', 17, 26, { how: 'spears' }],
          say: 'Five spears, very sharp. The priest rang a cooking pot on Sunday.',
        }),
        O('keep', 'Keep the iron', 'Two people agree at last: about you.', {
          give: {
            folk: [
              [a, -5, 'No bell'],
              [b, -5, 'No spears'],
            ],
          },
          say: 'They left together, talking. It was not a bad result.',
        }),
      ];
    },
  },
  bell_back: {
    back: 1,
    who: (c) => [id(J(c, 'captain'))],
    text: (c, x) =>
      x.how === 'bell'
        ? `Fire, at the worst hour of the night. The bell you gave iron for ${then(c, x)} woke the whole town, and by dawn there was a line of buckets from the water to the last door. Eleven roofs are gone. Everybody who lived under them is here.`
        : `Robbers came over the east wall on a night without a moon. The five you gave spears to ${then(c, x)}, when you refused the bell, were standing on it. There was nothing to ring, so one of them beat his helmet with a ladle.`,
    opts: (c, x) =>
      x.how === 'bell'
        ? [
            O('roofs', 'Give timber for the roofs', 'Better ones, while you are at it.', {
              cost: { wood: r5(45 * z(c)) },
              give: { joy: 11, why: 'The roofs' },
              say: 'The first beam went up before the ashes were cold.',
            }),
            O('soup', 'Open the storehouse to them', 'They sleep in the chapel, under the bell.', {
              cost: { food: r5(25 * z(c)) },
              give: { joy: 7, why: 'Soup after the fire', folk: [[id(J(c, 'priest')), 8, 'The chapel was full, and useful']] },
              say: 'Somebody has scratched eleven names into the rim of the bell.',
            }),
            O('bed', 'Thank the bell-ringer and go to bed', 'They have neighbors.', {
              give: { mood: -4 },
              say: 'They do have neighbors. The neighbors talked about you all night.',
            }),
          ]
        : [
            O('purse', 'A purse for each of the five', 'Word gets around about that sort of thing.', {
              cost: { gold: 25 },
              give: { joy: 5, why: 'The night on the wall', folk: [[id(J(c, 'captain')), 12, 'You paid the five']] },
              say: 'Four bought boots. One bought a bell, a very small one.',
            }),
            O('ladle', 'Hang the ladle over the gate', 'The captain thinks it undignified.', {
              give: { joy: 8, why: 'The ladle', folk: [[id(J(c, 'captain')), -6, 'A ladle, over my gate']] },
              say: 'New men have to salute it.',
              note: 'Hung a ladle over the gate, in honor.',
            }),
            O('no', 'They did what they are paid for', 'So they did.', {
              give: { mood: -2 },
              say: 'They said so themselves, later, in the tavern, several times.',
            }),
          ],
  },

  low_love: {
    when: (c) => {
      for (const a of kin_of(c))
        if (a.id !== c.house.ruler && single(c, a) && age(c, a) < 36 && !a.turned_away) {
          const b = known(c).find(
            (q) => q.job && !q.kin && q.sex !== a.sex && !wife_of(c, q) && Math.abs(age(c, q) - age(c, a)) < 15 && q.job !== 'priest',
          );
          if (b) return { a: a.id, b: b.id };
        }
      return null;
    },
    w: 3,
    who: (c, x) => [x.a, x.b],
    text: (c, x) =>
      `${N(c, x.a)} has been to see ${the(P(c, x.b))} four evenings this week. It was about ${{ steward: 'the taxes', captain: 'the guard roster', smith: 'a nail', brewer: 'hops', healer: 'a cough', builder: 'mortar', huntsman: 'partridges', reeve: 'turnips', trader: 'the price of wool' }[P(c, x.b)?.job] || 'the weather'}, ${he(P(c, x.a))} says. ${N(c, x.b)} has started washing ${his(P(c, x.b))} neck.`,
    opts: (c, x) => [
      O('yes', 'Let them marry', 'A wedding for love. The great houses will smile behind their hands.', {
        cost: { gold: 20 },
        give: { feelall: [-5, 'A marriage beneath your house'], joy: 0 },
        act: () => {
          const a = P(c, x.a),
            b = P(c, x.b);
          if (single(c, a) && alive(b) && !wife_of(c, b)) {
            const j = b.job;
            wed(c, a, b, { kind: 'love', lord: '', cost: 0, dowry: 0, quiet: 1 });
            if (j) take_post(c, b, j);
          }
        },
        say: '',
      }),
      O('no', '"Not while I live"', 'Said in front of everybody. Neither of them will forget it.', {
        give: {
          folk: [
            [x.a, -36, `You forbade ${him(P(c, x.a))} to marry ${N(c, x.b)}`, '!forbid'],
            [x.b, -20, `You kept ${N(c, x.a)} from ${him(P(c, x.b))}`],
          ],
        },
        later: ['low_love_back', 16, 25, { a: x.a, b: x.b, an: N(c, x.a), bn: N(c, x.b), by: c.house.ruler, r: ruler(c)?.name }],
        say: 'Nobody spoke until the plates were cleared.',
        note: `Forbade ${N(c, x.a)} to marry ${the(P(c, x.b))}.`,
      }),
      O('wait', 'Say nothing', 'These things pass, or they do not.', {
        risk: {
          p: 0.5,
          even: 1,
          text: 'that they marry without asking',
          bad: { mood: 2 },
          act: () => {
            const a = P(c, x.a),
              b = P(c, x.b);
            if (single(c, a) && alive(b) && !wife_of(c, b)) {
              const j = b.job;
              wed(c, a, b, { kind: 'love', lord: '', cost: 0, dowry: 0, quiet: 1 });
              if (j) take_post(c, b, j);
            }
          },
          say: `They were married on a Tuesday, by a priest from another village. ${N(c, x.a)} told you at breakfast.`,
        },
        say: 'It passed. For a month there was a lot of sighing on the stairs.',
      }),
    ],
  },
  low_love_back: {
    back: 1,
    who: (c, x) => [x.a, x.b],
    text: (c, x) => {
      const a = P(c, x.a),
        b = P(c, x.b),
        same = x.by === c.house.ruler,
        you = x.a === c.house.ruler;
      return !alive(a)
        ? `Among ${x.an}'s things there was a bundle of letters to ${x.bn}, none of them sent. The first one begins with the words that were said ${then(c, x)}: "Not while I live."`
        : you
          ? `"Not while I live," ${x.r} told you, when you wanted to marry ${x.bn} ${then(c, x)}. ${x.r} is dead. This morning there was a jar of honey on your table, with no letter. You know the handwriting on the lid.`
          : same
            ? `"Not while I live," you told ${x.an} ${then(c, x)}, about ${x.bn}. ${x.an} never married. ${He(a)} lays a second place at the table every evening, and nobody has ever said a word about it.`
            : `"Not while I live," ${x.r} told ${x.an} ${then(c, x)}. ${x.r} is dead now. ${x.an} came to see you this morning before breakfast, in ${his(a)} good clothes, about ${x.bn}.`;
    },
    opts: (c, x) => {
      const a = P(c, x.a),
        b = P(c, x.b),
        can = alive(a) && alive(b) && single(c, a) && !wife_of(c, b);
      return !alive(a)
        ? [
            O('give', `Take the letters to ${x.bn}`, 'If there is still somebody to take them to.', {
              give: { joy: 5, why: 'The letters', folk: alive(b) ? [[x.b, 20, 'You brought the letters']] : [] },
              say: 'The light was on all night in that house.',
            }),
            O('burn', 'Burn them unread', 'Nobody has to know.', { say: 'They burned quickly. There were more than you had thought.' }),
          ]
        : [
            can
              ? O('wed', 'Send for the priest', 'Late is late, and not never.', {
                  cost: { gold: 20 },
                  give: { folk: [[x.a, 45, 'You put it right']] },
                  act: () => {
                    delete a.feels['!forbid'];
                    const j = b.job;
                    wed(c, a, b, { kind: 'love', lord: '', cost: 0, dowry: 0, quiet: 1 });
                    if (j) take_post(c, b, j);
                  },
                  say: '',
                  note: `Married ${x.an} and ${x.bn}, after all those years.`,
                })
              : O('sorry', 'Say that it was wrong', `${x.bn} is ${alive(b) ? 'married now' : 'gone'}. It still has to be said.`, {
                  give: { joy: 3, why: 'A word said late', folk: [[x.a, 32, 'Somebody said it was wrong']] },
                  act: () => {
                    delete a.feels['!forbid'];
                  },
                  say: 'It took one minute. It had needed years.',
                }),
            O('no', 'Leave it buried', 'Some doors are painted shut.', {
              give: { folk: [[x.a, -16, 'Nobody ever said sorry', '!forbid']] },
              say: 'The second plate is still there in the evenings.',
            }),
          ];
    },
  },

  cart: {
    when: (c) => home(c).people > 45 && J(c, 'healer') && !J(c, 'healer').ill && { v: village(c)?.id },
    w: 2,
    who: (c) => [id(J(c, 'healer'))],
    text: (c) =>
      `A cart stands at the gate with a whole family in it, coughing. ${T_(c, 'healer')} says it is the fever. The smallest one is waving at the guard.`,
    opts: (c, x) => {
      const n = Math.max(2, Math.round(home(c).people * 0.05));
      return [
        O('barn', 'Let them into the barn by the wall', 'Straw, soup and a door between.', {
          cost: { food: r5(12 * z(c)) },
          risk: {
            p: 0.3,
            text: `that the fever gets in and ${n_many(n, 'person', 'people')} die`,
            bad: { people: -n, grief: 6 },
            say: 'The barn door was not enough of a door. The family lived. Others did not.',
          },
          later: ['cart_back', 18, 26, { how: 'in', v: x.v }],
          say: 'They stayed eleven days. When they left, the smallest one waved again.',
        }),
        O('healer', `Send ${Nm(c, 'healer')} out to them`, 'With blankets, and gold for the road.', {
          cost: { gold: 15 },
          give: { folk: [[id(J(c, 'healer')), 8, 'You let me go out to them']] },
          risk: {
            p: 0.25,
            text: `that ${Nm(c, 'healer')} catches it`,
            bad: {},
            act: () => fall_ill(c, J(c, 'healer'), 'fever'),
            say: 'They drove off sitting up. The healer walked home, and then lay down.',
          },
          later: ['cart_back', 18, 26, { how: 'in', v: x.v }],
          say: 'They drove off sitting up, all of them.',
        }),
        O('shut', 'Keep the gate shut', 'Nobody inside falls ill. Somebody will remember.', {
          give: { mood: -4 },
          later: ['cart_back', 18, 26, { how: 'shut', v: x.v }],
          say: 'The cart stood there until evening. The guard asked for another post.',
          note: 'Kept the gate shut on a sick family.',
        }),
      ];
    },
  },
  cart_back: {
    back: 1,
    text: (c, x) => {
      const v = c.places.get(x.v)?.name || 'the hills';
      return x.how === 'in'
        ? `A woman has come from ${v} with four carts of grain. She was here once before, she says, ${then(c, x)}, in one cart, coughing, and you helped. She says you will not remember. The guard does. He was waved at.`
        : `Nobody in ${v} will sell you a sack this year. The woman who speaks for them came here once with a sick family, ${then(c, x)}, and you kept the gate shut. "There were six of us," she says. "One used to wave."`;
    },
    opts: (c, x) => {
      const v = x.v,
        nm = c.places.get(v)?.name || 'the village';
      return x.how === 'in'
        ? [
            O('all', 'Take it, and thank her', 'Four carts, full to the boards.', {
              give: { gain: { food: r5(70 * z(c)) }, vfeel: { [v]: 12 } },
              say: 'She stayed for supper. She looked at the barn for a while on the way out.',
            }),
            O('half', 'Take half: they have winters too', 'She will tell them that.', {
              give: { gain: { food: r5(35 * z(c)) }, vfeel: { [v]: 30 }, joy: 4, why: 'The grain that came back' },
              say: `In ${nm} they say it word for word: they have winters too.`,
            }),
          ]
        : [
            O('go', 'Go there yourself', 'Without soldiers, and with your hat in your hand.', {
              risk: {
                p: 0.4,
                text: 'that they shut the gate on you',
                bad: { vfeel: { [v]: -8 }, joy: 2, why: 'You went yourself' },
                good: { vfeel: { [v]: 30 }, joy: 5, why: 'You went yourself' },
                say: 'They kept the gate shut. You stood there until evening. It seemed fair.',
              },
              say: 'She let you in. There were six chairs at the table, and five were used.',
              note: `Went to ${nm} to say sorry.`,
            }),
            O('gold', 'Send gold', 'They will take it.', {
              cost: { gold: 40 },
              give: { vfeel: { [v]: 14 } },
              say: 'They took it. They built a barn with it, by their gate, with a good stove.',
            }),
            O('no', 'Buy somewhere else', 'It is only grain.', {
              give: { vfeel: { [v]: -20 }, gain: { food: -r5(15 * z(c)) } },
              say: 'It is only grain. It is more expensive, and comes from farther away.',
            }),
          ];
    },
  },

  bear: {
    when: (c) => has(c, 'tavern') && {},
    w: 2,
    who: (c) => [id(J(c, 'huntsman'))],
    text: () => 'The traveling show cannot pay the inn. They offer you the bear instead. He is old, he likes porridge, and he answers to Gerald.',
    opts: (c) => [
      O('keep', 'Keep Gerald', 'He may live for years. So may the porridge.', {
        cost: { food: r5(16 * z(c)) },
        give: { joy: 7, why: 'The bear' },
        later: ['bear_back', 16, 25, { how: 'keep' }],
        say: 'Gerald has been given the old wash house. He has looked at the bath, and got in.',
      }),
      ...(friend(c, 'vale')
        ? [
            O('gift', 'Send him to Sir Rowan, with a ribbon', 'He has always wanted one.', {
              cost: { gold: 8 },
              give: { feel: { vale: [11, 'You sent a bear'] } },
              later: ['bear_back', 16, 25, { how: 'gift' }],
              say: 'Sir Rowan has written back. It is mostly exclamation marks.',
            }),
          ]
        : []),
      O('wild', 'Let him go in the woods', 'He looked at the trees as if somebody had left them there.', {
        give: { folk: [[id(J(c, 'huntsman')), -5, 'You put a tame bear in my wood']] },
        later: ['bear_back', 16, 25, { how: 'wild' }],
        say: 'Gerald sat at the edge of the wood until dark. Then he went in, a bit at a time.',
      }),
    ],
  },
  bear_back: {
    back: 1,
    text: (c, x) =>
      x.how === 'gift' && friend(c, 'vale')
        ? 'Sir Rowan writes about the bear you sent him. He is very fond of Gerald. So was his brother-in-law, who went in to feed him on a bet. He asks, as one friend to another, what you mean to do about the brother-in-law.'
        : x.how === 'gift'
          ? `Gerald is back, the bear you sent to Sir Rowan ${then(c, x)}. Things have changed at Valemont, and nobody there makes porridge. He has walked the whole way. He is still wearing some of the ribbon.`
          : x.how === 'keep'
            ? 'Thieves came over the yard wall last night and landed on Gerald, the bear you took in from the show. He only wanted to know if they had porridge. One of them has confessed to things nobody had asked about.'
            : `There is a bear on the green. He sat down among the children and opened his mouth. It is Gerald, whom you let go in the woods ${then(c, x)}, and he has come about the porridge.`,
    opts: (c, x) =>
      x.how === 'gift' && friend(c, 'vale')
        ? [
            O('pay', 'Pay for the arm', 'It is still attached, mostly.', {
              cost: { gold: 40 },
              give: { feel: { vale: [9, 'You paid for the arm'] } },
              say: 'The brother-in-law has bought a very fine glove.',
            }),
            O('joke', 'Write that Gerald was provoked', 'He laughs easily. His wife does not.', {
              risk: {
                p: 0.45,
                text: 'that she opens the letter',
                bad: { feel: { vale: [-12, 'Your joke about the arm'] } },
                good: { feel: { vale: [14, 'Your joke about the arm'] } },
                say: 'She opened the letter.',
              },
              say: 'He has had your letter framed.',
            }),
            O('no', 'Do not answer', 'He will notice.', {
              give: { feel: { vale: [-7, 'You did not answer about the arm'] } },
              say: 'There has been no more news of the brother-in-law, or of Gerald.',
            }),
          ]
        : x.how === 'keep'
          ? [
              O('fest', 'Double porridge, and a medal', 'He will eat the ribbon.', {
                cost: { food: r5(14 * z(c)) },
                give: { joy: 9, why: 'Gerald' },
                say: 'He ate the ribbon. He is keeping the medal.',
              }),
              O('clean', 'Let the thieves clean his yard', 'They will pay to be moved to a cell.', {
                give: { gain: { gold: r5(25 * z(c)) }, joy: 3, why: 'Gerald' },
                say: 'They lasted until Wednesday.',
              }),
            ]
          : [
              O('food', 'Find him some', 'Old friends eat free.', {
                cost: { food: r5(16 * z(c)) },
                give: { joy: 10, why: 'Gerald came back' },
                say: 'He has gone back to the wash house as if he had only been out for the day.',
                note: 'Took back a bear.',
              }),
              O('walk', `Ask ${Nm(c, 'huntsman')} to walk him home`, 'They know each other.', {
                give: { joy: 3, why: 'Gerald came by', folk: [[id(J(c, 'huntsman')), 6, 'The bear and I had a talk']] },
                say: 'They went off up the hill together. One of them was talking.',
              }),
            ],
  },

  sunday: {
    when: (c) => J(c, 'priest') && J(c, 'brewer') && has(c, 'tavern') && has(c, 'chapel') && !wife_pair(c, 'priest', 'brewer') && {},
    w: 2,
    who: (c) => [id(J(c, 'priest')), id(J(c, 'brewer'))],
    text: (c) =>
      `${T_(c, 'priest')} says the tavern opens before church is over. ${T_(c, 'brewer')} says church goes on until the tavern shuts. Both have brought witnesses. The witnesses have been drinking.`,
    opts: (c) => {
      const a = id(J(c, 'priest')),
        b = id(J(c, 'brewer'));
      return [
        O('church', 'The tavern waits for the last amen', 'The sermons get longer.', {
          give: {
            mood: -2,
            folk: [
              [a, 15, 'You closed the tavern on Sunday'],
              [b, -14, 'You closed me on Sunday'],
            ],
          },
          act: () => tie(c, P(c, a), P(c, b), 'feud', 45),
          say: 'Last Sunday the amen came at three in the afternoon.',
        }),
        O('ale', 'The tavern may open', 'The sermons get louder.', {
          give: {
            joy: 4,
            why: 'Sunday ale',
            folk: [
              [b, 15, 'You let me open on Sunday'],
              [a, -14, 'You let them drink through the sermon'],
            ],
          },
          act: () => tie(c, P(c, a), P(c, b), 'feud', 45),
          say: 'The priest now preaches with the windows open, toward the tavern.',
        }),
        O('table', 'Lock them in one room until they agree', 'With bread, and one cup.', {
          risk: {
            p: 0.45,
            text: 'that they come out worse than they went in',
            bad: {
              folk: [
                [a, -5, 'You locked me in'],
                [b, -5, 'You locked me in'],
              ],
            },
            act: () => tie(c, P(c, a), P(c, b), 'feud', 60),
            say: 'They agreed on one thing, which was about you.',
          },
          good_act: () => {
            untie(P(c, a), P(c, b), 'feud');
            tie(c, P(c, a), P(c, b), 'friend', 60);
          },
          say: 'They came out at midnight, arm in arm, and neither could say who had won.',
        }),
      ];
    },
  },

  hidden: {
    when: (c) => c.season === 2 && J(c, 'reeve') && has(c, 'farm') > 2 && {},
    w: 2,
    who: (c) => [id(J(c, 'reeve'))],
    text: (c) =>
      `${T_(c, 'reeve')} has found grain under the floors of nine farms. They always hide a little, ${he(J(c, 'reeve'))} says. Their grandmothers did it. ${He(J(c, 'reeve'))} also says that this is not a little.`,
    opts: (c) => [
      O('all', 'Take it for the storehouse', 'They hid it because they were afraid of winter.', {
        give: { gain: { food: r5(55 * z(c)) }, mood: -7, folk: [[id(J(c, 'reeve')), -8, 'You made me empty the farms']] },
        say: 'Nine floors were nailed down again. Some of the nails were bent.',
        note: 'Took the hidden grain of nine farms.',
      }),
      O('half', 'Take half, and promise it back in spring', 'You give your word. In spring they will come for it.', {
        give: { gain: { food: r5(30 * z(c)) } },
        later: ['hidden_back', 5, 8, { n: r5(30 * z(c)), spring: 1 }],
        say: 'Nine farmers shook your hand and then looked at theirs.',
      }),
      O('no', 'You saw nothing', 'They will know that you did.', {
        give: { joy: 6, why: 'The grain nobody saw', folk: [[id(J(c, 'reeve')), 8, 'You looked the other way with me']] },
        say: 'There was a cake on the steps next morning. It was rather a large cake.',
      }),
    ],
  },
  hidden_back: {
    back: 2,
    text: (c, x) =>
      `Nine farms have sent nine people with nine empty sacks. ${Cap(then(c, x))} you took half their grain and gave your word that they would have it back for the sowing.`,
    opts: (c, x) => [
      O('full', 'Fill the sacks', 'To the top.', {
        cost: { food: x.n },
        give: { joy: 9, why: 'You kept your word' },
        say: 'They filled the ninth sack twice, because the bottom came out. Nobody laughed until they were around the corner.',
        note: 'Gave back the seed grain, as promised.',
      }),
      O('half', 'Half now, and the rest at harvest', 'It is something.', {
        cost: { food: r5(x.n / 2) },
        give: { mood: -3 },
        say: 'They looked into the sacks for some time.',
      }),
      O('no', 'The winter was longer than the promise', 'It was. So is their memory.', {
        give: { mood: -10 },
        say: 'They folded the sacks very small. Next autumn the grain will be better hidden.',
      }),
    ],
  },

  rider: {
    when: (c) => c.season === 3 && lord(c, 'crag') && lord(c, 'ember') && {},
    w: 2,
    text: () =>
      'A rider was dug out of the snow alive, with a letter from Lord Aldous to Morrec Ember inside his shirt. The seal is whole. He has two fingers fewer than yesterday, and he keeps asking about the letter.',
    opts: (c) => [
      O('read', 'Open it over the kettle', 'They mean you, whatever it says. You will be ready.', {
        risk: {
          p: 0.33,
          text: 'that the seal shows it',
          bad: { feel: { crag: [-14, 'You read his letters'] } },
          say: 'You know what they plan, and when. But the wax ran, and Lord Aldous looks at seals.',
        },
        act: () => {
          for (const k of ['crag', 'ember']) {
            const l = lord(c, k);
            if (l && !l.plan) l.next += 700;
          }
        },
        say: 'They meant to share your fields between them this spring. You have doubled the guard on one road, and they have thought better of it.',
      }),
      O('warm', 'Warm him, feed him, send him on', 'With the letter, unopened. He will remember it.', {
        give: { feel: { crag: [9, 'You saved his rider'] } },
        later: ['rider_back', 17, 26, {}],
        say: 'He rode off in your second-best cloak.',
      }),
      O('burn', 'Drop it in the fire', 'He will get the blame.', {
        give: { mood: -1 },
        act: () => {
          const l = lord(c, 'ember');
          if (l && !l.plan) l.next += 400;
        },
        say: 'It burned blue. He watched it go, and then asked if there was work here.',
      }),
    ],
  },
  rider_back: {
    back: 1,
    who: (c) => [id(J(c, 'captain'))],
    text: (c, x) =>
      `The man you dug out of the snow ${then(c, x)} is ${lord(c, 'crag') ? 'an officer at High Crag now. He has ridden all night to sit in your kitchen with his eight fingers around a cup. His lord means to come for you, he says, and he thought of the soup' : 'at the gate, with his eight fingers around the reins. High Crag has no lord to serve anymore. He says he has thought of your soup for years'}.`,
    opts: (c) => {
      const l = lord(c, 'crag'),
        k = J(c, 'captain');
      return [
        O('stay', 'Give him the watch', `Captain with skill 8, brave and faithful.${k ? ` ${k.name} loses the post.` : ''}`, {
          give: { feel: l ? { crag: [-14, 'You took in his officer'] } : {} },
          act: () => {
            if (k) dismiss(c, k);
            const p = join(c, person(c, { sex: 'm', age: 34, skill: 8, traits: ['brave', 'faithful'] }));
            take_post(c, p, 'captain');
            tell_of(c, p, 'Was dug out of the snow here, long ago, and has eight fingers.');
          },
          say: 'He has asked for his old cloak back. It was your cloak.',
        }),
        l
          ? O('back', 'Thank him, and send him home before he is missed', 'Now you know the day.', {
              act: () => {
                if (!l.plan) l.next += 900;
              },
              say: 'Lord Aldous found your walls full of men on the right morning, and changed his mind.',
            })
          : O('horse', 'Give him a bed and a horse', 'He goes where he likes.', {
              cost: { gold: 15 },
              give: { joy: 4, why: 'The man from the snow' },
              say: 'He stayed for the soup.',
            }),
        l
          ? O('tell', 'Write to Lord Aldous about him', 'Nobody will ever bring you a warning again.', {
              give: { feel: { crag: [20, 'You told him about a traitor'] }, mood: -5 },
              say: 'Lord Aldous thanks you. He does not say what became of the man, and you did not ask.',
            })
          : O('no', 'Send him on', 'You have soldiers enough.', { give: { mood: -2 }, say: 'He finished the soup first.' }),
      ];
    },
  },

  scales: {
    when: (c) => J(c, 'steward') && J(c, 'trader') && c.day > 8 && !J(c, 'steward').traits.includes('faithful') && {},
    w: 2,
    who: (c) => [id(J(c, 'trader')), id(J(c, 'steward'))],
    text: (c) =>
      `${T_(c, 'trader')} has weighed the steward's weights. They are light. ${Nm(c, 'steward')} has been profiting from it, and so, if you look at it a certain way, have you.`,
    opts: (c) => {
      const s = J(c, 'steward'),
        t = J(c, 'trader');
      return [
        O('out', `Dismiss ${s?.name}`, 'What was found in the mattress goes to the storehouse.', {
          give: { gain: { gold: r5(35 * z(c)) }, joy: 5, why: 'Honest weights' },
          act: () => s && dismiss(c, s),
          say: 'It was a very uncomfortable mattress, by all accounts.',
        }),
        O('fix', 'New weights, and no more said', `${s?.name} will owe you something.`, {
          give: {
            folk: [
              [id(s), 12, 'You kept it quiet'],
              [id(t), -6, 'You kept it quiet'],
            ],
          },
          act: () => {
            if (s) s.skill = Math.min(9, s.skill + 1);
          },
          say: `${s?.name} works very hard this season. Skill +1.`,
        }),
        O('share', 'Keep the weights, and half', 'Weights last for years. So does talk.', {
          give: { gain: { gold: r5(60 * z(c)) }, folk: [[id(t), -12, 'You are in it too']] },
          later: ['scales_back', 16, 25, {}],
          say: 'Nothing was written down.',
          note: 'Was in on the light weights at the market.',
        }),
      ];
    },
  },
  scales_back: {
    back: 1,
    who: (c) => [id(J(c, 'steward'))],
    text: (c, x) =>
      `A woman bought an old weight from a peddler and has put it on the well, next to an honest one. It is one of the light ones, from ${when_was(c, x.day)}. The whole market has been to look. They know who kept the other half.`.replace(
        'from ',
        'from the ',
      ),
    opts: (c) => {
      const s = J(c, 'steward');
      return [
        O('pay', 'Pay it back, in the open', 'A long line, and all of them can count.', {
          cost: { gold: r5(75 * z(c)) },
          give: { joy: 9, why: 'You paid it back' },
          say: 'It took two days. One old man brought a coin back: you had overpaid him.',
          note: 'Paid back what the light weights had taken.',
        }),
        ...(s
          ? [
              O('blame', `Blame ${s.name}`, 'Some will believe it.', {
                give: { mood: -3 },
                act: () => {
                  dismiss(c, s);
                  sway(c, s, '!blame', 'You let me carry the blame'.replace('me', him(s)), -15);
                },
                say: `${s.name} looked at you, not at them, the whole time.`,
              }),
            ]
          : []),
        O('let', 'Let them look', 'It is only a piece of iron.', {
          give: { mood: -9 },
          say: 'The two weights are still there. Children pretend to be you.',
        }),
      ];
    },
  },

  bow: {
    when: (c) => {
      const r = ruler(c),
        k = r && children(c, r).find((p) => age(c, p) >= 6 && age(c, p) < 14 && !p.away && !p.said);
      return k ? { a: k.id } : null;
    },
    w: 4,
    who: (c, x) => [x.a],
    text: (c, x) => `At supper ${N(c, x.a)}, who is ${age(c, P(c, x.a))}, wanted to know why people bow to you. Everybody stopped eating.`,
    opts: (c, x) => {
      const k = P(c, x.a),
        said = (t, w) => () => {
          if (!k) return;
          k.said = w;
          k.said_day = c.day;
          k.traits = [t, ...k.traits.filter((y) => y !== t)].slice(0, 2);
          tell_of(c, k, `Asked at supper why people bow, and was told: "${w}"`);
        },
        g = `What ${he(k)} hears now stays:`;
      return [
        O('feed', '"Because we feed them. If we stop, so will they."', `${g} ${he(k)} grows up kind.`, {
          act: said('kind', 'Because we feed them. If we stop, so will they.'),
          say: `${k?.name} looked at the bread for a while, and then passed it down the table.`,
        }),
        O('men', '"Because we have the soldiers."', `${g} ${he(k)} grows up hard.`, {
          act: said('hard', 'Because we have the soldiers.'),
          say: `${k?.name} counted the soldiers in the room. There were two.`,
        }),
        O('shoes', '"So that they can see our shoes."', `${g} ${he(k)} grows up merry.`, {
          act: said('merry', 'So that they can see our shoes.'),
          say: `${k?.name} has started to polish ${his(k)} shoes.`,
        }),
      ];
    },
  },

  brother: {
    when: (c) => c.day > 5 && hero(c, 'ysolt') && lord(c, 'crag') && {},
    w: 2,
    heroes: ['ysolt'],
    text: (c) =>
      `Ysolt has never asked you for anything. This morning she asked for a horse. Her brother has run away from Lord Aldous's army, and he is walking home ${['through the rain', 'through the heat', 'through the mud', 'through the snow'][c.season]} in his socks.`,
    opts: (c) => [
      O('horse', 'Give her your own horse', 'He can use a sword. Lord Aldous will hear of it.', {
        cost: { gold: 20 },
        give: { men: { swords: 2 }, feel: { crag: [-9, 'You hid a deserter'] } },
        act: () => {
          const h = c.heroes.get('ysolt');
          if (h) h.xp = (h.xp || 0) + 1;
        },
        say: 'They came back on one horse, not talking, both grinning. He has brought a friend.',
      }),
      O('buy', 'Write to Lord Aldous, and pay for him', 'He likes things to be paid for.', {
        cost: { gold: 45 },
        give: { men: { swords: 1 }, feel: { crag: [7, 'You paid for a deserter'] } },
        say: 'The answer was a receipt.',
      }),
      O('no', 'We do not hide deserters', 'She will say "of course", and nothing else.', {
        give: { mood: -3, feel: { crag: [9, 'You sent back a deserter'] }, folk: [[id(J(c, 'captain')), 5, 'You keep the rules']] },
        say: '"Of course," she said.',
      }),
    ],
  },

  oak: {
    when: (c) => c.season === 0 && c.day > 3 && J(c, 'builder') && {},
    w: 2,
    who: (c) => [id(J(c, 'builder'))],
    text: (c) =>
      `The old oak on the green is splitting the wall of the bakehouse. ${T_(c, 'builder')} wants it down. Most people over fifty had their first kiss under it, and some of them have come to say so.`,
    opts: (c) => [
      O('move', 'Move the wall', 'It is only a wall.', {
        cost: { stone: r5(20 * z(c)) },
        give: { joy: 6, why: 'The old oak', folk: [[id(J(c, 'builder')), -5, 'You moved a wall for a tree']] },
        say: 'The bakehouse has a corner in it now, and in the corner there is a seat.',
      }),
      O('cut', 'Cut it down', 'A great deal of wood, and a great deal of light.', {
        give: { gain: { wood: r5(65 * z(c)) }, mood: -6, folk: [[id(J(c, 'builder')), 10, 'You saw sense about the oak']] },
        later: ['oak_back', 17, 26, {}],
        say: 'It took four men a day. Nobody spoke much. The green looks bigger, and not better.',
        note: 'Cut down the old oak.',
      }),
      O('wait', 'Wait and see', 'It has stood for three hundred years.', {
        risk: {
          p: 0.4,
          text: 'that the bakehouse wall comes down first',
          bad: { gain: { stone: -r5(25 * z(c)), food: -r5(20 * z(c)) } },
          say: 'The wall went at four in the morning, with the bread in it.',
        },
        say: 'The wall holds. The baker has put a flower pot in the crack.',
      }),
    ],
  },
  oak_back: {
    back: 1,
    text: (c, x) =>
      `Somebody has put an acorn into the stump of the old oak every year since you had it cut down, ${then(c, x)}. This year one has come up. It is as tall as a thumb, and has a fence.`,
    opts: (c) => [
      O('guard', 'Put a guard on it', 'One man, all day, for an oak.', {
        cost: { gold: 10 },
        give: { joy: 9, why: 'The little oak' },
        say: 'He has been told to salute if it moves.',
        note: 'Put a guard on an acorn.',
      }),
      O('more', 'Plant forty more along the road', 'Shade, for people who are not born yet.', {
        cost: { gold: 30 },
        give: { joy: 6, why: 'The forty oaks', vall: 5 },
        say: 'An old woman asked when they would be ready. She was told. She planted hers anyway.',
      }),
      O('luck', 'Leave it its luck', 'As with the rest of us.', {
        give: { joy: 2, why: 'The little oak' },
        say: 'So far the goats have not noticed.',
      }),
    ],
  },

  barn: {
    when: (c) => {
      const l = foe(c);
      return c.count.won > 0 && l && (l.lost || 0) > 0 && c.day - (c.house.won ?? -99) < 14 ? { l: l.id, n: free_name(c, 'f') } : null;
    },
    w: 3,
    text: (c, x) =>
      `A widow called ${x.n} has had a wounded enemy in her barn since the last fight. He is one of ${lord(c, x.l)?.short || 'theirs'}${lord(c, x.l) ? "'s men" : ''}. She ought to have told you. Since then, the neighbors say, she has been singing.`,
    opts: (c, x) => [
      O('leave', 'You heard nothing', 'He may live here for years.', {
        give: { joy: 3, why: 'The man in the barn', folk: [[id(J(c, 'captain')), -6, 'An enemy in a barn, and you smiled']] },
        later: ['barn_back', 16, 25, { l: x.l, n: x.n }],
        say: 'The singing goes on. It is not good singing.',
      }),
      O('sell', 'Sell him back', 'He has a mother too, and she has money.', {
        give: { gain: { gold: 40 }, mood: -3 },
        say: `They picked him up on Friday. ${x.n} has shut the barn door.`,
      }),
      O('guard', 'Put him in your own guard', 'He says he likes it here.', {
        give: { men: { spear: 1 } },
        risk: {
          p: 0.25,
          text: 'that he goes home and talks',
          bad: { men: { spear: -1 } },
          act: () => {
            const l = lord(c, x.l);
            if (l) l.next = Math.min(l.next, c.t + 120);
          },
          say: 'He was gone in a week, and he had walked along every wall first.',
        },
        say: `He stands on the east wall and looks at one particular barn.`,
      }),
    ],
  },
  barn_back: {
    back: 1,
    text: (c, x) => {
      const l = lord(c, x.l),
        q = c.places.get(x.l);
      return `The man from ${x.n}'s barn, whom you left in peace ${then(c, x)}, mends roofs now. He has three children and a terrible singing voice. ${l ? `Last night he drew something for you in spilled beer: ${q.name}, and the drain that nobody guards.` : `He used to serve at ${q?.name || 'a castle'}, and he knows where its last lord hid the silver.`}`;
    },
    opts: (c, x) => {
      const l = lord(c, x.l),
        q = c.places.get(x.l),
        n = q ? count(q.garrison) : 0;
      return [
        l
          ? O('drain', 'Send six quiet men', 'They cannot take the castle. They can take the food and the sleep of everybody in it.', {
              risk: {
                p: 0.35,
                text: 'that they do not come back',
                bad: { men: { spear: -6 }, grief: 4, feel: { [x.l]: [-10, 'Men came up the drain'] } },
                act: () => {},
                say: 'Somebody was guarding the drain after all.',
              },
              good_act: () => {
                for (const k in q.garrison) q.garrison[k] = Math.ceil(q.garrison[k] * 0.78);
              },
              say: `The bowstrings were cut and the storehouse was on fire before anybody woke. A fifth of ${lhis(l)} men have gone home.`,
            })
          : O('plate', 'Go and dig', 'In the old kitchen, he says, under the third stone.', {
              give: { gain: { gold: r5(45 * z(c)) } },
              say: 'It was the fourth stone.',
            }),
        l
          ? O('gift', `Send ${l.short} the drawing`, `As a present. ${Cap(lhe(l))} will understand it.`, {
              give: { feel: { [x.l]: [18, 'You told of the open drain'] } },
              act: () => {
                if (!l.plan) l.next += 700;
              },
              say: `${l.short} has sent a mason to the drain and a cheese to you.`,
            })
          : O('share', 'Tell him to keep it', 'Three children eat a lot.', {
              give: { joy: 6, why: 'The roofer' },
              say: `${x.n} has a new roof, and there is a barn with curtains.`,
            }),
        O('wipe', 'Wipe the table', 'He looks relieved.', {
          give: { joy: 4, why: 'The roofer' },
          say: 'He mended your roof for nothing. It leaks only a little.',
        }),
      ];
    },
  },

  graves: {
    when: (c) => home(c).grief > 5 && c.day > 3 && {},
    w: 2,
    text: () => 'The gravedigger is paid by the grave. This year he has bought a cow. People have noticed the cow.',
    opts: (c) => [
      O('week', 'Pay him by the week', 'Then he won’t have to hope for anything.', {
        cost: { gold: 20 },
        give: { joy: 6, why: "The gravedigger's wages" },
        say: 'He seems happier too. He has called the cow Sunday.',
      }),
      O('widows', 'Give the milk to the widows', 'He keeps the cow, and does the milking.', {
        give: { mood: 2, gain: { food: 10 }, grief: 2 },
        say: 'He goes around every morning with the can, in his black hat. People have asked him to change the hat.',
      }),
      O('no', 'A man may own a cow', 'He may. They will go on looking at it.', {
        give: { mood: -4 },
        say: 'Somebody has hung a small wreath on the cow.',
      }),
    ],
  },

  rations: {
    when: (c) => {
      const h = home(c),
        left = days_left(c);
      return c.season === 3 && h.food_days < left + 2 && h.store.food < h.people * 4 && h.store.food > 5 && h.people > 30
        ? { n: Math.max(1, Math.round(h.food_days)) }
        : null;
    },
    w: 9,
    who: (c) => [id(J(c, 'reeve'))],
    text: (c, x) =>
      `${Cap(T_(c, 'reeve'))} counted the food twice, and then went outside for a while. There is food for ${x.n === 1 ? 'one day' : `${n_many(x.n, 'day')}`}. The winter has not finished with us.`,
    opts: (c) => {
      const n = r5(home(c).people * 0.8),
        g = r5(home(c).people * 0.7);
      return [
        O('same', 'Everybody eats the same, and so do you', 'Thin soup, at your own table, where they can see it. They will remember.', {
          give: { gain: { food: n }, mood: -4 },
          later: ['rations_back', 16, 25, { how: 'same' }],
          say: 'The spoons were very loud. You could hear people counting, and nobody was given more.',
          note: 'Ate thin soup with everybody else in a hungry winter.',
        }),
        O('buy', 'Buy grain, whatever it costs', 'It costs that.', {
          cost: { gold: g },
          give: { gain: { food: r5(home(c).people * 1.4) } },
          say: 'It came on sleds, at night, and people walked beside it all the way to the granary.',
        }),
        O('first', 'Soldiers and workers first', 'It saves more. They will remember that too.', {
          give: { gain: { food: r5(home(c).people * 1.3) }, mood: -10 },
          later: ['rations_back', 16, 25, { how: 'first' }],
          say: 'It worked. The old ones said they were not hungry, all of them, in the same voice.',
          note: 'Fed the soldiers first in a hungry winter.',
        }),
      ];
    },
  },
  rations_back: {
    back: 1,
    who: (c) => [id(J(c, 'captain'))],
    text: (c, x) =>
      x.how === 'same'
        ? `${Cap(then(c, x))} you ate the same thin soup as everybody. Tonight an old woman put her bowl on your table, the one from that winter. Behind her stands a line of people that goes out of the door. They have come to ask what you need.`
        : `${Cap(then(c, x))} the soldiers ate first. The bakers have served them last ever since. Today a baker threw a loaf at ${T_(c, 'captain')}, in front of the chapel, and the whole street clapped.`,
    opts: (c, x) => {
      const n = Math.round(clamp(5 * z(c), 5, 14));
      return x.how === 'same'
        ? [
            O('spears', 'Spears', 'Not one of them has held one.', {
              give: { men: { spear: n }, people: -n },
              say: 'They learn quickly. The old woman wanted one as well.',
            }),
            O('hands', 'Hands', 'A week from everybody.', {
              give: { gain: { wood: r5(60 * z(c)), stone: r5(45 * z(c)) } },
              say: 'They sang while they worked. It was a song about soup.',
            }),
            O('nothing', 'Nothing. Sit down and eat', 'All of them.', {
              cost: { food: r5(30 * z(c)) },
              give: { joy: 14, why: 'The night of the bowls' },
              say: 'Nobody could find a clean bowl by the end of it.',
              note: 'Sat the whole street down to supper.',
            }),
          ]
        : [
            O('sorry', 'Say from the chapel steps that it was wrong', 'The soldiers will hear it too.', {
              give: { joy: 9, why: 'You said it was wrong', folk: [[id(J(c, 'captain')), -12, 'You said sorry for feeding us']] },
              say: 'It was very quiet. Then somebody held out a loaf, and this time by hand.',
              note: 'Said sorry for the winter when the soldiers ate first.',
            }),
            O('fine', 'Fine the baker', 'A loaf is a loaf, and a captain is a captain.', {
              give: { gain: { gold: 15 }, mood: -7, folk: [[id(J(c, 'captain')), 10, 'You stood by the watch']] },
              say: 'The fine was paid by the street, in very small coins.',
            }),
            O('eat', 'Pick up the loaf and eat it', 'In front of everybody.', {
              give: { joy: 3, why: 'You ate the loaf', folk: [[id(J(c, 'captain')), -4, 'It was my head']] },
              say: 'It was a good loaf. You said so. Nobody clapped, but nobody left.',
            }),
          ];
    },
  },

  seal: {
    when: (c) => {
      const p = P(c, c.house.heir),
        r = ruler(c);
      return p && r && alive(p) && !p.away && age(c, p) >= 15 && age(c, p) < 45 && age(c, r) > 43 && !c.house.regent ? { a: p.id } : null;
    },
    w: 4,
    who: (c, x) => [x.a],
    text: (c, x) =>
      `You have started to sign things without reading them. ${N(c, x.a)} has started to read them first, and has found two mistakes and a cousin who does not exist.`,
    opts: (c, x) => {
      const p = P(c, x.a);
      return [
        O('seal', `Give ${him(p)} the seal for a season`, `${He(p)} learns to rule: skill +2. It will cost something.`, {
          cost: { gold: r5(30 * z(c)) },
          give: { skill: [[x.a, 2]], folk: [[x.a, 14, 'You trusted me with the seal'.replace('me', him(p))]] },
          say: `${p?.name} has bought a bridge. It is a good bridge. There is no river near it.`,
          note: `Let ${N(c, x.a)} hold the seal.`,
        }),
        O('both', 'Read them together, in the evenings', `Slower, and warmer: skill +1.`, {
          give: { skill: [[x.a, 1]], folk: [[x.a, 18, 'The evenings with the papers']], mood: -1 },
          say: `Mostly you talked about ${his(p)} grandfather.`,
        }),
        O('no', 'Read them yourself from now on', 'You are not that old.', {
          give: { folk: [[x.a, -10, 'You took the papers back']], joy: 2, why: 'You read every paper' },
          say: 'You are that old. But you found a third mistake.',
        }),
      ];
    },
  },

  ghosts: {
    when: (c) => c.season === 2 && has(c, 'mill') && {},
    w: 2,
    who: (c) => [id(J(c, 'huntsman'))],
    text: (c) =>
      `The mill has been turning at night with nobody in it. ${J(c, 'priest') ? T_(c, 'priest') : 'The oldest farmer'} says it is a ghost. ${T_(c, 'huntsman')} says it is two ghosts, and that one of them giggles.`,
    opts: (c) => [
      O('wed', 'Announce a wedding', 'Two names, to be filled in by morning.', {
        cost: { gold: 15 },
        give: { joy: 9, why: 'The mill wedding', people: 1 },
        say: 'Three couples came forward. It was a busier mill than anybody knew.',
      }),
      O('priest', `Send ${J(c, 'priest') ? Nm(c, 'priest') : 'somebody'} in with a candle`, 'Slowly, and singing, so that they hear.', {
        give: { mood: 3, folk: [[id(J(c, 'priest')), -7, 'You sent me into the mill at night']] },
        say: 'Whoever it was went out of the back window. One shoe has been turned in.',
      }),
      O('leave', 'Leave the dead in peace', 'The flour is very fine this year.', {
        give: { people: 2 },
        say: 'In the summer the miller had twins to christen, and no questions were asked.',
      }),
    ],
  },

  basket: {
    when: (c) => (c.season === 0 || c.season === 1) && c.house.tree.length < 36 && { sex: rnd(c) < 0.6 ? 'f' : 'm' },
    w: 2,
    who: (c) => [id(J(c, 'healer'))],
    text: (c, x) =>
      `There was a flour basket on the keep steps this morning with a baby in it, and a ring. The baby is asleep. The ring is too good for the basket.`,
    opts: (c, x) => {
      const k = known(c)
          .filter((p) => p.job && !p.kin && age(c, p) < 50 && p.job !== 'priest')
          .sort((a, b) => b.mood - a.mood)[0],
        nm = x.sex === 'f' ? 'Linnet' : 'Perrin',
        L = (how) => ['basket_back', 36, 46, { how, n: nm, sex: x.sex, k: id(k), kn: k?.name || '' }];
      return [
        O(
          'house',
          `Bring ${x.sex === 'f' ? 'her' : 'him'} up as your own`,
          'A ward of the house, who could even follow you one day. Somebody may ask about the ring.',
          {
            cost: { gold: 15 },
            give: { joy: 6, why: 'The child in the basket' },
            later: L('house'),
            act: () => {
              const b = person(c, { sex: x.sex, name: nm, age: 0, skill: 3, traits: [] });
              b.kin = 'child';
              b.ward = 1;
              b.of = [c.house.ruler];
              join(c, b);
              c.house.tree.push(leaf(b, b.of));
              tell_of(c, b, 'Came in a flour basket, with a ring.');
              x.id = b.id;
            },
            say: `${nm} it is, then. ${x.sex === 'f' ? 'She' : 'He'} slept through all of it.`,
            note: `Took in ${nm}, who came in a basket.`,
          },
        ),
        ...(k
          ? [
              O(
                'folk',
                `Give ${x.sex === 'f' ? 'her' : 'him'} to ${the(k)}`,
                `Who has already been asked to stop holding ${x.sex === 'f' ? 'her' : 'him'}. Somebody may ask about the ring.`,
                {
                  give: { folk: [[k.id, 24, `You gave me ${nm}`.replace('me', him(k))]] },
                  later: L('folk'),
                  say: `${k.name} went home very slowly, looking at every stone on the path.`,
                },
              ),
            ]
          : []),
        O('sell', 'Sell the ring and pay a nurse', 'There is a good one by the bridge.', {
          give: { gain: { gold: 30 }, mood: -2 },
          say: 'The ring sold for more than the nurse cost. It has been talked about.',
        }),
      ];
    },
  },
  basket_back: {
    back: 1,
    who: (c, x) => [x.id, x.k].filter(Boolean),
    text: (c, x) => {
      const l = lord(c, 'vale'),
        g = x.sex === 'f';
      return `${l ? 'A knight has come from Valemont' : 'An old knight has come, who served at Valemont when there was a lord there'}, about a ring. His sister lost it, he says, ${then(c, x)}, and something else with it. ${x.n}, who came to you in a flour basket and ${x.how === 'house' ? 'grew up at your table' : `grew up with ${x.kn}`}, is on the stairs and has heard every word.`;
    },
    opts: (c, x) => {
      const l = lord(c, 'vale'),
        g = x.sex === 'f',
        h_ = g ? 'her' : 'him',
        H_ = g ? 'she' : 'he',
        go = () => {
          const p = x.id && P(c, x.id);
          if (alive(p)) {
            p.gone = c.day;
            p.turned_away = 1;
            if (c.house.heir === p.id) c.house.heir = '';
          }
        };
      return [
        O('ask', `Let ${x.n} choose`, `${Cap(H_)} is old enough to be asked.`, {
          risk: {
            p: 0.5,
            even: 1,
            text: `that ${H_} goes with him`,
            bad: {
              grief: 4,
              gain: { gold: 60 },
              ...(l ? { feel: { vale: [16, 'You let his niece go home'.replace('niece', g ? 'niece' : 'nephew')] } } : {}),
            },
            act: go,
            say: `${x.n} went. ${Cap(H_)} took the basket. A purse came back with the rider.`,
          },
          good: { joy: 9, why: `${x.n} stayed` },
          say: `"I have supper on," said ${x.n}, and went back up the stairs.`,
        }),
        O('give', `Send ${h_} home to ${g ? 'her' : 'his'} people`, 'It is a great house, and they have been looking for a long time.', {
          give: { mood: -6, gain: { gold: 40 }, ...(l ? { feel: { vale: [22, 'You brought his family back'] } } : {}) },
          act: go,
          say: `${x.n} did not wave. The ring did not fit anymore.`,
        }),
        O('lie', 'Say the ring was found in a ditch', `The knight looks at ${x.n}. ${x.n} has his nose.`, {
          give: { joy: 4, why: `${x.n} stayed`, ...(l ? { feel: { vale: [-12, 'You lied about the ring'] } } : {}) },
          act: () => {
            const p = P(c, x.id || x.k);
            if (p) sway(c, p, 'ring', `You kept ${x.n}`, 15);
          },
          say: 'He thanked you, very politely, and rode home the long way.',
        }),
      ];
    },
  },

  payday: {
    when: (c) => c.day - (c.house.fallen ?? -99) < 5 && c.count.lost + c.count.won > 1 && { n: free_name(c, 'f') },
    w: 3,
    who: (c) => [id(J(c, 'captain'))],
    text: (c, x) =>
      `${x.n}'s husband fell on a Thursday. Soldiers are paid on Fridays. The paymaster has explained it to her twice, and now she has come to have it explained by you.`,
    opts: (c) => [
      O('year', 'Pay her the year', 'The soldiers will hear of it before she is home.', {
        cost: { gold: 25 },
        give: { joy: 5, why: "The widow's pay", folk: [[id(J(c, 'captain')), 12, "You paid a dead man's year of pay"]] },
        say: 'She counted out one week, and tried to give back the rest.',
      }),
      O('week', 'Pay her the week', 'It is what she came for.', {
        cost: { gold: 3 },
        give: { mood: 1 },
        say: 'She signed for it. The paymaster has been moved to turnips.',
      }),
      O('no', 'Explain it to her', 'You will hear yourself doing it.', {
        give: { mood: -5, folk: [[id(J(c, 'captain')), -10, 'You explained Friday to a widow']] },
        say: 'She said she understood. That was the worst of it.',
      }),
    ],
  },

  flood: {
    when: (c) => c.season === 0 && (c.weather === 'rain' || c.day > 11) && J(c, 'builder') && {},
    w: 2,
    who: (c) => [id(J(c, 'builder'))],
    text: (c) => `The river is two fingers below the bank, and ${T_(c, 'builder')} has stopped making jokes.`,
    opts: (c) => {
      const f = r5(45 * z(c)),
        n = Math.max(1, Math.round(2 * z(c)));
      return [
        O('dig', 'Everybody out with shovels', 'Beams, stones, and all night.', {
          cost: { wood: r5(28 * z(c)), stone: r5(12 * z(c)) },
          give: { folk: [[id(J(c, 'builder')), 8, 'You came out with a shovel']] },
          say: 'It held, by one finger. The builder has made a joke. It was about mud.',
        }),
        O('move', 'Carry the food uphill', 'The low houses must take care of themselves.', {
          give: { mood: -5 },
          say: 'The grain is dry. In the low houses the chairs were hung from the beams, and people sat on the beams.',
        }),
        O('trust', 'It has never come over yet', 'So they say. The oldest of them is sixty.', {
          risk: {
            p: 0.4,
            text: `that it does: ${f} food and ${n} ${n === 1 ? 'life' : 'lives'}`,
            bad: { gain: { food: -f }, people: -n, grief: 5 },
            say: 'It came over at three in the morning, without any noise.',
          },
          say: 'It stopped at one finger, looked in, and went away again.',
        }),
      ];
    },
  },

  drought: {
    when: (c) => c.season === 1 && J(c, 'reeve') && J(c, 'brewer') && has(c, 'tavern') && {},
    w: 2,
    who: (c) => [id(J(c, 'reeve')), id(J(c, 'brewer'))],
    text: (c) =>
      `No rain for three weeks. The water that is left can go to the fields or to the brewery. ${T_(c, 'reeve')} and ${T_(c, 'brewer')} have both come early, and each is surprised to see the other.`,
    opts: (c) => {
      const a = id(J(c, 'reeve')),
        b = id(J(c, 'brewer'));
      return [
        O('field', 'To the fields', 'Dry throats, full barns.', {
          give: {
            gain: { food: r5(35 * z(c)) },
            mood: -3,
            folk: [
              [a, 8, 'You gave water to the fields'],
              [b, -12, 'You left the vats dry'],
            ],
          },
          say: 'The tavern sold milk for a month. People remember where they were.',
        }),
        O('deep', 'Dig the well deeper', 'It takes everybody, and nobody thanks you until August.', {
          cost: { gold: 20, stone: 20 },
          give: { joy: 3, why: 'The deep well' },
          say: 'At forty feet it came up cold. The brewer and the reeve drank from the same bucket, not at the same time.',
        }),
        O('beer', 'To the brewery', 'If it must be hot.', {
          give: {
            gain: { food: -r5(28 * z(c)) },
            joy: 9,
            why: 'Cold beer',
            folk: [
              [b, 8, 'You saved the beer'],
              [a, -12, 'You watered the beer and not the barley'],
            ],
          },
          say: 'The barley died of thirst, so there is no beer next year. The reeve has pointed this out.',
        }),
      ];
    },
  },

  mock_king: {
    when: (c) => c.season === 2 && c.day > 5 && {},
    w: 2,
    text: () =>
      'On the last night of the harvest the town bakes a bean into a cake, and whoever finds it is king until morning. This year it is the gravedigger. His first law is that you pay taxes.',
    opts: (c) => [
      O('pay', 'Pay up, on your knees', 'His hand is out.', {
        cost: { gold: r5(25 * z(c)) },
        give: { joy: 12, why: 'The bean king' },
        say: 'He bought the whole town a drink with it, and pardoned the goose.',
      }),
      O('turnip', 'Pay him in turnips', 'He never said in what.', {
        cost: { food: r5(18 * z(c)) },
        give: { joy: 7, why: 'The bean king' },
        say: 'He accepted them one by one, with a word for each.',
      }),
      O('hat', 'Take back the hat', 'It is late, and it is your hat.', { give: { mood: -6 }, say: 'The cake was finished in silence.' }),
    ],
  },

  soup_boy: {
    when: (c) => (c.count.lost > 0 || [...c.lords.values()].some((l) => l.at_war)) && J(c, 'captain') && c.day > 6 && {},
    w: 3,
    who: (c) => [id(J(c, 'captain'))],
    text: (c) =>
      `A soldier of nineteen ran from the wall when the horns blew, and came back for supper. ${T_(c, 'captain')} says the rule for that is a rope. The boy has asked if he may finish his soup first.`,
    opts: (c) => {
      const k = id(J(c, 'captain'));
      return [
        O('pots', 'A year of scrubbing pots', 'The others will see him every day.', {
          give: { joy: 4, why: 'The boy with the soup', folk: [[k, -10, 'You let a runaway live']] },
          say: 'They are the cleanest pots in the land. He sings, unfortunately.',
        }),
        O('front', 'Put him in the front rank', 'Next time the horns blow, he will be standing nearest.', {
          risk: {
            p: 0.4,
            text: 'that he runs again, and three go with him',
            bad: { men: { spear: -3 }, folk: [[k, -6, 'I said rope']] },
            say: 'He ran. Three others had been waiting for somebody to go first.',
          },
          good: { men: { swords: 1 }, folk: [[k, 5, 'The boy stood']] },
          say: 'He stood. He threw up on his boots, and he stood.',
        }),
        O('rope', 'The rope', 'Nobody will run for a long time. Somebody will remember.', {
          give: { people: -1, mood: -4, grief: 3, men: { spear: 2 }, folk: [[k, 12, 'You kept the rule']] },
          later: ['eggs_back', 17, 26, {}],
          say: 'He finished the soup. Two men who had been thinking of leaving have signed up again.',
          note: 'Hanged a boy of nineteen for running.',
        }),
      ];
    },
  },
  eggs_back: {
    back: 1,
    text: (c, x) =>
      `The woman who brings your eggs did not put them down today. "My son was nineteen," she said. "It was the ${when_was(c, x.day)}. You let him finish his soup." She has been bringing your eggs every morning since then. Then she put them down.`,
    opts: (c) => [
      O('name', 'Ask her his name', 'And have it read out in the chapel, with the others who fell.', {
        give: { joy: 7, why: 'The name that was read', folk: [[id(J(c, 'captain')), -8, 'You read a runaway among the fallen']] },
        say: 'It was Colin. The whole town stood. She brought the eggs the next morning, as always.',
        note: 'Had the name of a hanged boy read in the chapel.',
      }),
      O('gold', 'Give her a pension', 'She has never asked for anything.', {
        cost: { gold: 30 },
        give: { mood: 1 },
        say: 'You found it on the step in the morning, beside the eggs, all of it.',
      }),
      O('rule', 'Say that the rule was the rule', 'It was.', { give: { mood: -7 }, say: 'She nodded. There are no eggs anymore.' }),
    ],
  },

  book: {
    when: (c) => {
      const A = c.annals.at(-1),
        b = A?.lines
          .filter((l) =>
            /^(Lost|Led the army and lost|Forbade|Fed the soldiers|Hanged|Cut down|A hungry|Kept the gate|Took the hidden|Was in on)/.test(l.text),
          )
          .at(-1);
      return has(c, 'chapel') && J(c, 'priest') && b ? { what: b.text.replace(/\.$/, '') } : null;
    },
    w: 3,
    who: (c) => [id(J(c, 'priest'))],
    text: (c, x) =>
      `${T_(c, 'priest')} is writing down the story of your house and has come to this line: "${x.what}." He asks, without looking up, how you would like it to go on.`.replace(
        'He asks',
        `${He(J(c, 'priest'))} asks`,
      ),
    opts: (c, x) => {
      const k = id(J(c, 'priest')),
        L = (how) => ['book_back', 17, 26, { how, what: x.what }];
      return [
        O('true', 'As it was', 'People will read it when you are dead. Some sooner.', {
          give: { joy: 3, why: 'An honest book', folk: [[k, 10, 'You let me write it as it was']] },
          later: L('true'),
          say: 'The pen went on for a long time. You did not ask to see it.',
          note: 'Had the truth written down.',
        }),
        O('better', 'A little better than it was', 'A gold edge on the page. People will read it when you are dead.', {
          cost: { gold: 12 },
          give: { joy: 7, why: 'A fine story', folk: [[k, -6, 'You had me lie in good ink']] },
          later: L('better'),
          say: 'It is very well written. There is a white horse in it now.',
        }),
        O('blank', 'Leave the page empty', 'Everybody will know what is not on it.', {
          give: { mood: -2 },
          say: 'The empty page has been numbered.',
        }),
      ];
    },
  },
  book_back: {
    back: 1,
    who: (c) => [id(J(c, 'priest'))],
    text: (c, x) =>
      x.how === 'true'
        ? `A clerk has ridden in from ${lord(c, 'fen') ? 'Fenwick Hold. Lady Maud has heard that there is a house with a book in which it admits to things, and she would like a copy' : 'the coast. There is a story going around of a house with a book in which it admits to things, and he would like a copy'}. He has already found the page: "${x.what}." You had it written as it was, ${then(c, x)}.`
        : `Children in the yard are playing "${x.what}", the way the book tells it, with a white horse. An old man stopped to watch. He was there. He has asked to see whoever ordered that page, ${then(c, x)}.`,
    opts: (c, x) =>
      x.how === 'true'
        ? [
            O('copy', 'Let him copy all of it', 'Every line.', {
              give: { feelall: [5, 'You tell the truth, even in ink'] },
              say: 'He stayed nine days. On the last one he asked if he might write the ending of one sentence, and was told no.',
            }),
            O('sell', 'Sell him the copy', 'Ink is expensive.', { give: { gain: { gold: 45 } }, say: 'He paid by the page, and skipped nothing.' }),
            O('shut', 'Shut the book', 'It was for the family.', { give: { joy: 4, why: 'The book stayed here' }, say: 'He bowed, to the book.' }),
          ]
        : [
            O('fix', 'Have the page written again', 'With him in the chair beside the pen.', {
              cost: { gold: 10 },
              give: { joy: 8, why: 'The page was put right' },
              say: 'There was no horse, it turns out. There was a mule, and it left early.',
              note: 'Had a page of the book put right.',
            }),
            O('drink', 'Pour him something and listen', 'It is not for the book.', {
              cost: { food: 5 },
              give: { joy: 3, why: 'An old man was heard', folk: [[id(J(c, 'captain')), 6, 'You listened to the old one']] },
              say: 'It took until midnight. The children had stopped playing and sat under the table.',
            }),
            O('play', 'Children need something to play', 'So they do.', {
              give: { mood: -4 },
              say: 'He watched to the end. "Who are you?" he asked the horse.',
            }),
          ],
  },

  chair: {
    when: (c) => friend(c, 'crag') && c.day > 4 && {},
    w: 2,
    text: () =>
      'Lord Aldous has sent you a chair. It is a handsome chair. One leg is shorter than the others. Nobody can say if this is an insult, and three people have fallen off trying to find out.',
    opts: (c) => [
      O('table', 'Send him a table to match', 'He owns a level.', {
        cost: { gold: 15 },
        risk: {
          p: 0.45,
          text: 'that he has no sense of humor at all',
          bad: { feel: { crag: [-12, 'You sent a crooked table'] } },
          good: { feel: { crag: [15, 'You sent a crooked table'] } },
          say: 'He has sent the table back, with the legs in a separate package.',
        },
        say: 'It is said that something happened to his face. One servant swears it was a smile.',
      }),
      O('sit', 'Thank him, and sit on it', 'At every meal, in front of his messenger.', {
        give: { feel: { crag: [8, 'You sat on his chair'] }, joy: 1, why: 'The chair' },
        say: 'You have got the knack of it now. It is all in the left hip.',
      }),
      O('back', 'Send it back', 'Without a note.', {
        give: { feel: { crag: [-7, 'You sent back his chair'] }, joy: 5, why: 'You sent back the chair' },
        say: 'He has written to ask what was wrong with it.',
      }),
    ],
  },

  knocking: {
    when: (c) => has(c, 'quarry') && J(c, 'builder') && !J(c, 'builder').ill && c.day > 4 && {},
    w: 2,
    who: (c) => [id(J(c, 'builder'))],
    text: () => 'The quarry face came down at noon. Three men are behind it, and they are knocking.',
    opts: (c) => {
      const r = ruler(c),
        b = J(c, 'builder'),
        kid = r && !grown(c, r);
      return [
        O('all', 'Everybody digs, all night', `${b?.name} goes in first.`, {
          cost: { wood: r5(30 * z(c)) },
          give: { joy: 7, why: 'The three came out' },
          risk: {
            p: 0.25,
            text: `that ${b?.name} is hurt`,
            bad: {},
            act: () => fall_ill(c, b, 'wound'),
            say: 'The three walked out. The roof came down on the last man in, and that was the builder.',
          },
          say: 'They came out at dawn, one after another, asking what all the fuss was about.',
        }),
        ...(kid || r?.ill
          ? []
          : [
              O('you', 'Go down there yourself', 'With a lamp and a shovel. People will tell it for years.', {
                give: { joy: 15, why: 'You went in yourself' },
                risk: {
                  p: 0.17,
                  text: 'that the roof finds you',
                  bad: {},
                  act: () => fall_ill(c, ruler(c), 'wound'),
                  say: 'You got the three out. They got you out.',
                },
                say: 'The first thing the first man said was a very rude word. Then he saw who it was.',
                note: 'Dug three men out of the quarry by hand.',
              }),
            ]),
        O('slow', 'Dig slowly, and prop as you go', 'Nobody else is hurt that way.', {
          risk: {
            p: 0.5,
            even: 1,
            text: 'that it takes too long, and 3 people die',
            bad: { people: -3, grief: 8 },
            say: 'On the second day the knocking stopped.',
          },
          say: 'On the second day somebody knocked back from very close by.',
        }),
      ];
    },
  },

  hammer: {
    when: (c) => c.year >= 3 && hero(c, 'bram') && J(c, 'builder') && {},
    w: 3,
    heroes: ['bram'],
    who: (c) => [id(J(c, 'builder'))],
    text: () => 'Bram has dropped his hammer twice this week. He says it is a bad hammer. It is the one his father gave him.',
    opts: (c) => [
      O('hands', 'Find him a pair of young hands', 'He will be rude to them. They will learn everything.', {
        cost: { gold: 20 },
        give: { skill: [[id(J(c, 'builder')), 1]] },
        say: 'He has shouted at the boy every day for a month, and yesterday he let him hold the hammer.',
      }),
      O('new', 'Give him a new hammer', 'Both of you will know.', {
        cost: { iron: 5 },
        give: { joy: 3, why: "Bram's hammer" },
        say: 'He weighed it, and thanked you, and hung it on the wall beside the old one.',
      }),
      O('bad', 'Say it does look like a bad hammer', 'He would like that.', {
        risk: {
          p: 0.33,
          text: 'that he drops it from a roof',
          bad: { gain: { wood: -r5(25 * z(c)), stone: -10 } },
          say: 'It went through two floors and a table. He was very quiet about it.',
        },
        good: { mood: 1 },
        say: '"I always said so," said Bram.',
      }),
    ],
  },

  cheap: {
    when: (c) => lord(c, 'vale') && lord(c, 'ember') && c.day > 5 && {},
    w: 2,
    who: (c) => [id(J(c, 'steward'))],
    text: () =>
      "A man without a name is selling grain at a quarter of the price. The sacks have Sir Rowan's horse on them. The man says that horses are very common.",
    opts: (c) => {
      const f = r5(80 * z(c)),
        g = r5(14 * z(c));
      return [
        O('buy', 'Buy it, and turn the sacks inside out', 'Morrec Ember is a good friend to people who do not ask.', {
          cost: { gold: g },
          give: { gain: { food: f }, feel: { ember: [6, 'You buy and do not ask'] } },
          risk: {
            p: 0.4,
            text: 'that Sir Rowan hears of it',
            bad: { feel: { vale: [-16, 'You ate his stolen grain'] } },
            say: 'One sack had not been turned. Sir Rowan was shown it by somebody who hoped to be thanked.',
          },
          say: 'It was very good grain. It would be.',
        }),
        O('tell', 'Buy half, and write to Sir Rowan', 'He will be grateful. Morrec will not.', {
          cost: { gold: r5(g / 2) },
          give: { gain: { food: r5(f / 2) }, feel: { vale: [13, 'You told him about his grain'], ember: [-10, 'You talk too much'] } },
          say: 'Sir Rowan says to keep the grain. The man without a name has left without his hat.',
        }),
        O('no', 'Send him on', 'Somebody else will eat it.', { say: 'Somebody else is eating it.' }),
      ];
    },
  },

  // ---------------------------------------------------------------- the family's own matters
  raise: {
    matter: 1,
    when: (c, x) => alive(P(c, x.a)) && !P(c, x.a).raised && age(c, P(c, x.a)) < 14 && x,
    who: (c, x) => [x.a],
    text: (c, x) => {
      const p = P(c, x.a);
      return `${p.name} is ${['', '', '', '', '', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][age(c, p)] || age(c, p)}. ${turn(c, 'raise', [`${He(p)} can get onto the stable roof, and has no plan for getting down.`, `${He(p)} has taught the dog to open the pantry.`, `${He(p)} has asked the priest where the first priest came from, and will not let it go.`, `Yesterday ${he(p)} sold a visitor his own hat.`, `${He(p)} has declared war on the geese, and is losing.`, `${He(p)} has cut the hair of three other children. They had not asked.`, `${He(p)} knows a word that nobody admits to having taught ${him(p)}.`, `${He(p)} has buried the good spoons, and drawn a map, and lost the map.`])} It is time somebody brought ${him(p)} up.`;
    },
    opts: (c, x) => {
      const p = P(c, x.a),
        l = foster_lord(c),
        L = [];
      for (const k of ['captain', 'steward', 'priest']) {
        const t = holder(c, k);
        if (t)
          L.push(
            O(
              k,
              `With ${the(t)}`,
              `${{ captain: 'Up at five, a wooden sword, bad words.', steward: 'Math, seals, and what people really mean.', priest: 'Letters, and the names of the poor.' }[k]} ${RAISE[k].words}.`,
              {
                cost: RAISE[k].gold ? { gold: RAISE[k].gold } : null,
                act: () => raise_child(c, P(c, x.a), k),
                say: {
                  captain: turn(c, 'r_c', [
                    `${p?.name} has a wooden sword, and the kitchen has fewer cups.`,
                    `${p?.name} has learned to fall off a horse on the proper side.`,
                    `${p?.name} salutes the cat.`,
                  ]),
                  steward: turn(c, 'r_s', [
                    `${p?.name} has corrected a bill. It was in our favor before.`,
                    `${p?.name} has asked what you do all day, and written it down.`,
                    `${p?.name} now charges the other children for the swing.`,
                  ]),
                  priest: turn(c, 'r_p', [
                    `${p?.name} has given away a coat. It was yours.`,
                    `${p?.name} can read, and has read out what it says on the back of the statue.`,
                    `${p?.name} has prayed for the cook, aloud, by name.`,
                  ]),
                }[k],
              },
            ),
          );
      }
      if (l && L.length > 2) L.splice(2, 1);
      if (l)
        L.push(
          O('lord', `With ${l.name}`, `Away for years. ${RAISE.lord.words}. If you go to war with ${lhim(l)}, ${he(p)} comes home distant.`, {
            give: { feel: { [l.id]: [0, ''] } },
            act: () => raise_child(c, P(c, x.a), 'lord', l),
            say: turn(c, 'r_l', [
              `${p?.name} left on the big horse, very upright, as far as the bend.`,
              `${p?.name} packed a stone from the yard. Nobody asked.`,
              `${p?.name} waved until the hill was in the way, and then, you think, a little longer.`,
            ]),
          }),
        );
      L.push(
        O('home', 'At home, with you', `${RAISE.home.words}. ${He(p)} will never forget it.`, {
          act: () => raise_child(c, P(c, x.a), 'home'),
          say: turn(c, 'r_h', [
            `${p?.name} has a chair of ${his(p)} own at the council, and sits in it with both feet on the table, as you do.`,
            `${p?.name} comes along everywhere, and asks what that is for.`,
            `${p?.name} knows all the words of the song about the miller. You did not teach ${him(p)}. Not all of them.`,
          ]),
        }),
      );
      return L;
    },
  },
  heir: {
    matter: 1,
    when: (c, x) => !alive(P(c, c.house.heir)) && heirs(c).length && x,
    who: (c) =>
      heirs(c)
        .slice(0, 3)
        .map((p) => p.id),
    text: (c, x) =>
      x.ill
        ? `${T_(c, 'healer')} has asked everybody to leave the room except the clerk. There ought to be a name on the paper, ${he(J(c, 'healer'))} says. Just in case.`
        : `You are ${age(c, ruler(c))}. ${turn(c, 'heir', ['Nobody says anything. But the tailor asked yesterday, in passing, whose shoulders he should cut the next cloak for.', 'At the council somebody said "later", and then "one day", and then looked at the ceiling. They would like a name.', 'The clerk has left a sheet of paper on your table with one line on it: "To be followed by". He has also left the pen.'])}`,
    opts: (c) => {
      const L = heirs(c).slice(0, 3),
        mine = (p) => p.of?.includes(c.house.ruler);
      return [
        ...L.map((p) => {
          const hurt = L.filter((q) => q !== p && grown(c, q) && mine(q) && (!mine(p) || q.born < p.born));
          return O(
            'h' + p.id,
            `${p.name}, ${mine(p) ? `your ${p.ward ? 'ward' : child_word(p)}` : p.kin === 'sibling' ? `your ${p.sex === 'f' ? 'sister' : 'brother'}` : 'of your family'}, ${age(c, p)}`,
            grown(c, p)
              ? `Skill ${p.skill}, ${tw(p)}.${hurt.length ? ` ${hurt.map((q) => q.name).join(' and ')} will take it hard, and may turn against you.` : ''}`
              : `Still a child: until 18 somebody else would rule.${hurt.length ? ` ${hurt.map((q) => q.name).join(' and ')} will take it hard.` : ''}`,
            {
              act: () => {
                const q = P(c, p.id);
                if (alive(q) && heirs(c).includes(q)) name_heir(c, q);
              },
              say: '',
            },
          );
        }),
        O('no', 'Leave the paper empty', 'If you die, the nearest takes the chair, and the city is less sure of it.', {
          say: 'The clerk blotted the empty page, from habit.',
        }),
      ];
    },
  },
  ill: {
    matter: 1,
    urgent: 1,
    when: (c, x) => ruler(c)?.id === x.a && ruler(c).ill && x,
    who: (c, x) => [x.a, id(J(c, 'healer'))],
    text: (c, x) => {
      const v = turn(c, 'ill', [0, 1, 2]),
        p = P(c, x.a),
        H = J(c, 'healer'),
        n = H ? H.name : 'The healer',
        d = Math.max(1, Math.round((p.ill?.p || 0) * 10));
      return `${{ age: [`You did not come down to breakfast, and nobody can remember that happening before. ${n} says you need rest. ${n}'s face says something else.`, `You sat down on the stairs this morning and could not think of a reason to get up. ${n} has listened to your chest for a long time, twice.`, `Your hand shook so much that the seal came out as two seals. ${n} says it is nothing, and has moved into the next room.`][v], fever: `You have a fever. Last night you signed a law about geese. ${n} has taken the pen away.`, wound: `The wound is not deep. ${n} keeps saying so, to everybody, and that is how you know.`, poison: `It was in the cup. ${n} got most of it out of you, and will not say how much most is.` }[x.what]} As it stands: ${d} in 10 that you do not get up again.`;
    },
    opts: (c, x) => {
      const p = P(c, x.a),
        q = p.ill?.p || 0.3,
        H = J(c, 'healer'),
        k = clamp(0.75 - 0.05 * ((H ? work_of(c, H) : 3) - 3), 0.4, 0.8),
        say = (v) => `${Math.max(1, Math.round(v * 10))} in 10`,
        set = (m) => () => {
          const i = P(c, x.a)?.ill;
          if (i) i.p = clamp(i.p * m, 0.02, 0.97);
        };
      return [
        O('cure', H ? `Let ${H.name} try everything` : 'Send for a healer from the coast', `The danger falls to ${say(q * k)}.`, {
          cost: { gold: 35 },
          risk: {
            p: 0.15,
            text: `that it does harm, and the danger rises to ${say(Math.min(0.97, q * 1.2))}`,
            bad: {},
            act: set(1.2 / k),
            say: 'It was green, and it did not agree with you.',
          },
          act: set(k),
          say: 'It was green. You will not be asked what was in it.',
        }),
        O(
          'rest',
          'Stay in bed, and let others sign',
          `The danger falls to ${say(q * 0.72)}. The city is less sure of itself: mood -4 for a few days.`,
          {
            act: () => {
              set(0.72)();
              if (!c.house.shock) c.house.shock = { t: c.t, days: 5, n: -4, tax: 0, text: 'You are ill, and others sign' };
            },
            say: 'You have been told about it, all day long, by visitors.',
          },
        ),
        O('up', 'Get up. There is work', `People see you, and are glad. The danger rises to ${say(Math.min(0.97, q * 1.2))}.`, {
          give: { joy: 6, why: 'You got up' },
          act: set(1.2),
          say: 'You walked once around the green. It took all morning, and everybody had time to say something.',
        }),
      ];
    },
  },
  post: {
    matter: 1,
    when: (c, x) => open_posts(c).includes(x.job) && x,
    who: () => [],
    text: (c, x) => {
      const w = JOBS[x.job].word;
      return x.dead
        ? `${x.dead} is ${x.how === 'dead' ? 'buried' : 'gone'}, and ${{ steward: 'the keys lie on the table', captain: 'the watch has nobody to complain about', reeve: 'the fields are asking', huntsman: 'the dogs sit by the door', healer: 'people are being brave about their teeth', builder: 'the scaffolding stands empty', priest: 'the candles are being lit by whoever is tall', brewer: 'the vats are getting ideas', smith: 'the forge is cold', trader: 'the stalls have crept into the road' }[x.job]}. Who should be ${w} now?`
        : `${{ steward: 'Nobody has the keys.', captain: 'The watch is watching itself.', reeve: 'Nobody walks the fields.', huntsman: 'There are deer on the green.', healer: 'The town has no healer.', builder: 'The masons ask who gives the orders.', priest: 'The chapel stands, and has a very good echo. It needs somebody to speak in it.', brewer: 'The tavern has a roof, a counter and eleven regulars. It has no beer.', smith: 'The forge is built and the fire is lit. Nobody in the smithy can make a nail.', trader: 'Two men have both put a stall on the same spot, and both have a permit.' }[x.job]} Who should be ${w}?`;
    },
    opts: (c, x) =>
      x.c.map((p, i) =>
        O('c' + i, `${p.name}, ${age(c, p)}`, `Skill ${p.skill}: ${lower(job_says(x.job, p.skill))}. ${Cap(tw(p))}. ${p.line || ''}`, {
          act: () => {
            if (holder(c, x.job)) return;
            const q = P(c, p.id) || join(c, p);
            if (!alive(q)) return;
            take_post(c, q, x.job);
            if (p.after && P(c, p.after)) {
              q.ties.push({ to: p.after, kind: 'kin', n: 60 });
            }
            delete q.line;
            delete q.after;
            sway(c, q, 'post', 'You gave a post', 10);
          },
          say: starts[(p.face.seed || 0) % starts.length].replace('*', p.name),
        }),
      ),
  },
  birth: {
    matter: 1,
    when: (c, x) => alive(P(c, x.a)) && age(c, P(c, x.a)) < 3 && x,
    who: (c, x) => [x.a],
    text: (c, x) => {
      const p = P(c, x.a),
        g = p.sex === 'f' ? 'girl' : 'boy';
      return (
        turn(c, 'birth', [
          `A ${g}. ${He(p)} has a great deal to say already.`,
          `A ${g}, with everybody's nose, depending on who is asked.`,
          `A ${g}. ${He(p)} arrived in the middle of a council, and was the best part of it.`,
          `A ${g}, small and furious.`,
        ]) + ` What should ${he(p)} be called?`
      );
    },
    opts: (c, x) => {
      const p = P(c, x.a),
        sex = p.sex,
        L = [],
        k = known(c)
          .filter((q) => q.sex === sex && q.job && !q.kin)
          .sort((a, b) => b.mood - a.mood)[0],
        d = [...c.folk.values()].filter((q) => q.dead && q.kin && q.sex === sex).at(-1),
        set = (n) => () => {
          const q = P(c, x.a);
          if (q) rename(c, q, n);
        };
      if (d)
        L.push(
          O('dead', `${d.name}, after the one who is gone`, 'The old people will like it.', {
            give: { joy: 4, why: 'A name came back' },
            act: set(d.name),
            say: `So there is a ${d.name} in the keep again. Somebody cried, and blamed the smoke.`,
          }),
        );
      if (k)
        L.push(
          O('folk', `${k.name}, after ${the(k)}`, `${k.name} would walk into the sea for you.`, {
            give: { folk: [[k.id, 26, `You named a child after ${him(k)}`]] },
            act: set(k.name),
            say: `${k.name} has told everybody, twice.`,
          }),
        );
      L.push(
        O('own', `${p.name}, a name of ${his(p)} own`, 'Nothing to live up to.', {
          give: { joy: 2, why: 'A child in the keep' },
          say: `${p.name}, then. It suits ${him(p)}, or will.`,
        }),
      );
      return L;
    },
  },
  proposal: {
    matter: 1,
    when: (c, x) => alive(P(c, x.a)) && single(c, P(c, x.a)) && c.house.offers[x.a]?.list.length && x,
    who: (c, x) => [x.a, ...c.house.offers[x.a].list.map((o) => o.person || o.id)],
    text: (c, x) => {
      const p = P(c, x.a),
        you = p.id === c.house.ruler,
        r = ruler(c);
      return you
        ? turn(c, 'letters_you', [
            `There are letters beside your plate. You eat alone, and the people who write them know it.`,
            `Somebody has counted your chairs again. There are letters.`,
            `The letters are back. The clerk has sorted them by handwriting, and then by smell.`,
            `Three people have written to say how well you look. They would like to look at you for longer.`,
          ])
        : turn(c, 'letters', [
            `${p.name} is ${age(c, p)}, and the letters have started. One smells of roses. ${p.name} has read that one more than once.`,
            `Three people have asked for ${p.name} this month. ${p.name} says there is no hurry, and has bought a mirror.`,
            `A boat came with a portrait for ${p.name}, and one came back for ${his(p)}. Neither looks much like them.`,
            `${p.name} is still at the table when everybody has gone, reading letters. Some are good. One has a drawing of a cow.`,
            `The mail is late, because the rider stopped to ask what ${p.name} is like. People have begun to wonder about ${him(p)}, in three different houses.`,
            `The pile of letters about ${p.name} is higher than the inkwell. ${He(p)} would like to be asked too, for once.`,
          ]);
    },
    opts: (c, x) => {
      const p = P(c, x.a),
        H = c.house.offers[x.a];
      if (!H) return [O('no', 'Not this year', '')];
      return [
        ...H.list
          .filter((o) => o.kind !== 'house' || friend(c, o.lord))
          .map((o, i) => {
            const q = o.person || P(c, o.id);
            return O(
              'm' + o.id,
              `${q.name}, ${age(c, q)}, ${o.kind === 'house' ? `of ${c.lords.get(o.lord).name}'s house` : o.kind === 'gold' ? `a merchant's ${child_word(q)}` : q.job ? `the ${JOBS[q.job].word}, for love` : 'for love'}`,
              `${Cap(tw(q))}. ${q.line ? q.line + ' ' : ''}${match_says(c, p, o)}.`,
              {
                cost: o.cost ? { gold: o.cost } : null,
                act: () => {
                  const a = P(c, x.a),
                    b = P(c, o.id) || o.person;
                  if (alive(a) && single(c, a) && alive(b) && !wife_of(c, b)) wed(c, a, b, o);
                },
                say: '',
              },
            );
          }),
        O('no', 'Not this year', 'There will be other letters. There will not be other years.', {
          give: { folk: p.id === c.house.ruler ? [] : [[x.a, -4, 'You said no to all of them']] },
          say: 'The letters were answered politely, and the roses were kept.',
        }),
      ];
    },
  },
  cup: {
    matter: 1,
    urgent: 1,
    when: (c, x) => {
      const a = P(c, x.a);
      if (!alive(a) || a.away || a.id === c.house.ruler || a.mood > 40) return null;
      if (!x.b) {
        const b = known(c)
          .filter((q) => q !== a && q.mood > 30)
          .sort((p, q) => p.mood - q.mood)[0];
        if (!b) return null;
        x.b = b.id;
        x.flip = rnd(c) < 0.5 ? 1 : 0;
      }
      return x;
    },
    who: (c, x) => (x.flip ? [x.b, x.a] : [x.a, x.b]),
    text: (c, x) => {
      const [p, q] = (x.flip ? [x.b, x.a] : [x.a, x.b]).map((i) => P(c, i));
      return `The old dog under your table is dead. It had your supper, because you were late. The cook remembers two people in the kitchen: ${the(p)}, who wanted a knife sharpened, and ${the(q)}, who wanted nothing in particular. One of them has a reason to hate you. You had better know which.`;
    },
    opts: (c, x) => {
      const say = (i, ok) => {
          const p = P(c, i);
          return ok
            ? `There was a small bottle in ${his(p)} boot. ${p.name} said nothing, all the way to the gate.`
            : `${p.name} wept, and then stopped, and looked at you in a way you will not forget. It was not ${him(p)}. The other one is still in the house.`;
        },
        one = (i) => {
          const p = P(c, i),
            ok = i === x.a;
          return O('t' + i, `Send away ${p.name}`, `If you are right, it is over. If not, you have made an enemy, and still have the first.`, {
            act: () => {
              const q = P(c, i);
              if (ok) {
                banish(c, q);
                tell_of(c, q, 'Was sent away, for what was in the cup.');
                annal(c, `Sent ${q.name} away for the poisoned cup.`, 4);
                c.house.cup = 0;
              } else {
                dismiss(c, q);
                sway(c, q, '!cup', 'You called me a poisoner'.replace('me', him(q)), -35);
                if (rnd(c) < 0.35) fall_ill(c, ruler(c), 'poison');
              }
            },
            say: say(i, ok),
          });
        },
        L = (x.flip ? [x.b, x.a] : [x.a, x.b]).map(one);
      return [
        ...L,
        O('wait', 'Say nothing, and eat from the common pot', 'Everybody will ask why.', {
          risk: {
            p: 0.33,
            text: 'that it is tried again, and you drink it',
            bad: {},
            act: () => fall_ill(c, ruler(c), 'poison'),
            say: 'It was not in the pot. It was in the cup.',
          },
          say: 'Nothing happened. You notice that you count people now, when you come into a room.',
        }),
      ];
    },
  },
  passed_over: {
    matter: 1,
    when: (c, x) => {
      const p = P(c, x.a);
      return alive(p) && !p.away && p.id !== c.house.ruler && p.id !== c.house.heir ? x : null;
    },
    who: (c, x) => [x.a],
    text: (c, x) => {
      const p = P(c, x.a);
      return `${p.name} has moved into the rooms above the gate and eats with the watch. They laugh at ${his(p)} jokes, which were never good before.${alive(P(c, c.house.heir)) ? ` ${N(c, c.house.heir)}, who is to have the chair, has stopped going down there.` : ''}`;
    },
    opts: (c, x) => {
      const p = P(c, x.a),
        v =
          c._list().find((q) => q.owner === 'you' && q.kind === 'village' && q.rule !== 'local') ||
          c._list().find((q) => q.owner === 'you' && q.kind === 'village'),
        B = (how) => ['passed_back', 16, 26, { a: x.a, n: p?.name, sex: p?.sex, how }];
      return [
        ...(v
          ? [
              O(
                'land',
                `Give ${him(p)} ${v.name} to rule`,
                `Less gold from there, and a calmer place. ${He(p)} would have something of ${his(p)} own.`,
                {
                  give: { folk: [[x.a, 46, `You gave me ${v.name}`.replace('me', him(p))]] },
                  act: () => {
                    const q = P(c, x.a);
                    if (q) delete q.feels['!passed'];
                    if (v.owner === 'you') {
                      v.rule = 'local';
                      v.rule_t = c.t;
                      v.unrest = 0;
                      v.mood = Math.max(v.mood, 50);
                    }
                  },
                  say: `${p?.name} has already moved the pigsty.`,
                  note: `Gave ${v.name} to ${p?.name}.`,
                },
              ),
            ]
          : []),
        O('gold', 'Gold, a good horse and an open road', `${He(p)} goes, and may come back.`, {
          cost: { gold: 60 },
          act: () => {
            const q = P(c, x.a);
            if (alive(q)) {
              banish(c, q);
              tell_of(c, q, 'Rode off with gold and a good horse.');
            }
          },
          later: B('gold'),
          say: `${p?.name} turned around once, at the bridge, to look at the walls, not at you.`,
          note: `Sent ${p?.name} into the world with sixty gold.`,
        }),
        O('watch', `Have ${him(p)} watched`, `By the men who laugh at ${his(p)} jokes.`, {
          give: { folk: [[x.a, -10, 'You had me watched'.replace('me', him(p)), '!passed']] },
          risk: {
            p: 0.35,
            text: `that ${he(p)} is gone one morning, with five of the watch`,
            bad: { men: { spear: -3, archer: -2 } },
            act: () => {
              const q = P(c, x.a);
              if (alive(q)) {
                banish(c, q);
                tell_of(c, q, 'Left in the night, with five of the watch.');
                annal(c, `${q.name} left in the night with five of the watch.`, 3);
              }
            },
            later: B('angry'),
            say: `${p?.name} is gone, and five beds in the guardhouse are cold.`,
          },
          say: `The reports are very short. "Laughed. Ate. Laughed."`,
        }),
      ];
    },
  },
  passed_back: {
    back: 1,
    matter: 1,
    when: (c, x) => x,
    who: (c, x) => [x.a],
    text: (c, x) => {
      const g = x.sex === 'f',
        mine = c.annals.at(-1);
      return x.how === 'gold'
        ? `${x.n} is at the gate, who was passed over and sent off with gold and a good horse, ${then(c, x)}. It is the same horse. There are eight men behind ${g ? 'her' : 'him'} with good swords. "I am not here for the chair," ${g ? 'she' : 'he'} says. "I was passing." There is nothing out here to be passing.`
        : `${x.n} is back, who was watched instead of asked, and left in the night with five of the guard, ${then(c, x)}. There are sixty with ${g ? 'her' : 'him'} now. ${g ? 'She' : 'He'} has sent in a plate, a clean one, and the words: "Half."`;
    },
    opts: (c, x) => {
      const p = P(c, x.a),
        g = x.sex === 'f',
        h_ = g ? 'her' : 'him',
        home_ = (n) => () => {
          const q = P(c, x.a);
          if (!q || q.dead) return;
          q.gone = null;
          q.turned_away = 0;
          q.away = '';
          q.turned = 0;
          delete q.feels['!passed'];
          sway(c, q, 'back', 'You opened the gate', n);
          if (n > 0) tell_of(c, q, 'Came home.');
        };
      return x.how === 'gold'
        ? [
            O('in', 'Supper, and the old room', `${x.n} is of the house again, and could follow you.`, {
              cost: { food: r5(20 * z(c)) },
              give: {
                men: { swords: 6 },
                joy: 5,
                why: `${x.n} came home`,
                folk: alive(P(c, c.house.heir)) ? [[c.house.heir, -10, `${x.n} is back`]] : [],
              },
              act: home_(30),
              say: `The old room was a storehouse for onions. ${x.n} said it smelled better than before.`,
              note: `Opened the gate to ${x.n}.`,
            }),
            O('part', 'Talk at the gate, and part well', 'The horse is given a rest and the men a meal.', {
              give: { joy: 2, why: 'A good evening at the gate' },
              say: `${x.n} left at sunrise, passing.`,
            }),
          ]
        : [
            O('half', 'Fill the plate', 'Gold is only gold.', {
              cost: { gold: r5(80 * z(c)) },
              give: { mood: -3 },
              say: `${x.n} sent the plate back. It had been washed.`,
            }),
            O('talk', 'Go out alone and talk', `${g ? 'She' : 'He'} was a child in this house.`, {
              risk: {
                p: 0.25,
                text: 'that somebody behind them shoots',
                bad: {},
                act: () => fall_ill(c, ruler(c), 'wound'),
                say: `It was not ${x.n}. It was a boy with a bow who had never seen a ruler. ${x.n} carried you in.`,
              },
              give: { men: { spear: 8 }, joy: 6, why: 'You went out alone' },
              act: home_(25),
              say: `Nobody heard what was said. It took an hour, and then both of you were laughing at something, and then you were not.`,
              note: `Went out alone to ${x.n}, and brought ${h_} home.`,
            }),
            O('shut', 'Keep the gate shut', 'They have no ladders. They have torches.', {
              give: { gain: { food: -r5(45 * z(c)), wood: -r5(25 * z(c)) }, mood: -5 },
              say: 'The barns outside burned until morning. From the wall you could see who held the first torch, and that the hand shook.',
            }),
          ];
    },
  },
  foster_home: {
    matter: 1,
    back: 1,
    when: (c, x) => alive(P(c, x.a)) && x,
    who: (c, x) => [x.a],
    text: (c, x) => {
      const p = P(c, x.a),
        q = c.places.get(x.lord);
      return `${p.name} is home. You sent ${him(p)} to ${q.name} as a child. ${He(p)} cuts bread the way they do it there, and calls that place "at home" and then stops. ${lord(c, x.lord) ? `There is a letter from ${c.lords.get(x.lord).name}, and ${he(p)} has clearly read it.` : ''}`.trim();
    },
    opts: (c, x) => {
      const p = P(c, x.a),
        l = lord(c, x.lord);
      return [
        l
          ? O('read', 'Read the letter aloud at supper', 'It is a kind letter, and a long one.', {
              give: { feel: { [x.lord]: [10, `You raised a child together`] }, joy: 3, why: 'The letter' },
              say: `There was a part about a pony that made ${p?.name} leave the room.`,
            })
          : O('ask', 'Ask what it was like', 'It may take all night.', { give: { folk: [[x.a, 14, 'You asked']] }, say: 'It took all night.' }),
        ...(l
          ? [
              O('walls', 'Ask about their walls', `${He(p)} knows where every guard sleeps.`, {
                give: { folk: [[x.a, -14, 'You asked about their walls first']] },
                act: () => {
                  if (!l.plan) l.next += 900;
                },
                say: `${p?.name} told you, looking at the table. You will know for a while when they ride, and they will not find you asleep.`,
              }),
            ]
          : []),
        O('miss', 'Say that the house was quiet', 'It was.', {
          give: { folk: [[x.a, 24, 'You said the house was quiet']] },
          say: `"It is a small house," said ${p?.name}, and looked at all of it.`,
        }),
      ];
    },
  },
  first_day: {
    matter: 1,
    back: 1,
    when: (c, x) => ruler(c)?.id === x.a && x,
    who: (c, x) => [x.a],
    text: (c, x) =>
      x.said
        ? `The first morning in the chair. You once asked at supper why people bow, ${`in the ${when_was(c, x.day)}`}, and ${x.old} told you: "${x.said}" Now the first of them is at the door, with his hat in his hand. He bows.`
        : `The first morning in the chair. ${turn(c, 'cushion', [`It still has ${x.old}'s cushion on it.`, `Somebody has turned it a little toward the window, the way ${x.old} liked it.`, `There is an apple core down the side of it. It can only be ${x.old}'s.`])} The first man is at the door, with his hat in his hand. He wants to know if what ${x.old} promised him still counts.`,
    opts: (c, x) => [
      O('all', 'Everything that was promised still counts', 'There will be a line by noon.', {
        cost: { gold: r5(28 * z(c)) },
        give: { joy: 10, why: 'You kept the old promises', posts: [8, 'You kept the old promises'] },
        say: `${x.old} had promised a good deal. One man had been promised a goat, in writing.`,
      }),
      O('look', 'Every promise will be looked at', 'Some of them were never made.', {
        give: { gain: { gold: r5(30 * z(c)) }, posts: [-6, 'You counted the old promises'] },
        say: 'Half of them were not true. Nobody has forgotten which half you asked about.',
      }),
      O('bow', 'Bow back, and ask him his name', 'The great houses will hear of it by Sunday.', {
        give: { joy: 7, why: 'You bowed back', feelall: [-3, 'You bow to farmers'] },
        say: 'His name was Wilfred. He forgot what he had come for.',
        note: 'Bowed to a farmer on the first day.',
      }),
    ],
  },
  old_servant: {
    matter: 1,
    back: 1,
    when: (c, x) => x,
    text: (c, x) =>
      `There is a new inn on the road, called The Empty Chair. It belongs to ${x.n}, whom you removed from a post. The sign has a face on it. It is yours, and it is a good likeness, seen from below.`,
    opts: (c, x) => [
      O('eat', 'Stop there for supper', 'And pay what is asked.', {
        cost: { gold: 12 },
        give: { joy: 7, why: 'You ate at The Empty Chair' },
        say: `${x.n} brought the soup without a word. There was no spit in it. You had wondered, and it showed, and that made you both laugh.`,
      }),
      O('sign', 'Buy the sign', 'At any price. It will be any price.', {
        cost: { gold: 30 },
        give: { mood: 1 },
        say: 'There is a new sign. It is larger.',
      }),
      O('no', 'Have it taken down', 'At night, by men in soft boots.', {
        give: { mood: -5 },
        say: 'The nail is still there. People point at the nail.',
      }),
    ],
  },
};
const starts = [
  '* starts tomorrow.',
  '* asked where the key is, and started.',
  '* has moved the furniture already.',
  '* was up before you this morning.',
  '* has rolled up both sleeves.',
  '* said thank you, and then: "Who did it like this before?"',
  '* has asked for a second candle.',
  '* starts today. It could not wait, apparently.',
];
const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const wife_pair = (c, a, b) => {
  const p = J(c, a),
    q = J(c, b);
  return !!p && !!q && wife_of(c, p) === q;
};

// ---------------------------------------------------------------- numbers in words
const pl = {
  spear: ['spearman', 'spearmen'],
  archer: ['archer', 'archers'],
  swords: ['swordsman', 'swordsmen'],
  mason: ['mason', 'masons'],
  knight: ['knight', 'knights'],
};
export function says(c, g) {
  if (!g) return '';
  const w = [],
    put = (n, t) => {
      if (n) w.push(t);
    };
  for (const k in g.gain || {}) put(g.gain[k], `${sgn(g.gain[k])} ${k}`);
  for (const k in g.men || {}) put(g.men[k], `${sgn(g.men[k])} ${pl[k]?.[Math.abs(g.men[k]) === 1 ? 0 : 1] || k}`);
  put(g.people, `${sgn(g.people)} ${Math.abs(g.people) === 1 ? 'person' : 'people'}`);
  put(g.mood, `mood ${sgn(g.mood)}`);
  put(g.joy, `mood +${g.joy} for some days`);
  put(g.grief, `mood ${-g.grief} for some days`);
  for (const k in g.feel || {}) put(g.feel[k][0], `${c.lords.get(k)?.short} ${sgn(g.feel[k][0])}`);
  if (g.feelall) put(g.feelall[0], `every lord ${sgn(g.feelall[0])}`);
  for (const k in g.vfeel || {}) put(g.vfeel[k], `${c.places.get(k)?.name} ${sgn(g.vfeel[k])}`);
  put(g.vall, `every free village +${g.vall}`);
  for (const [i, n] of g.folk || []) if (P(c, i)) put(n, `${N(c, i)} ${sgn(n)}`);
  if (g.posts) put(g.posts[0], `everybody with a post ${sgn(g.posts[0])}`);
  return w.length ? Cap(w.join(', ')) + '.' : '';
}
const odds = (r) =>
  r.even
    ? 'An even chance'
    : `A risk, ${r.p < 0.18 ? '1 in 6' : r.p < 0.22 ? '1 in 5' : r.p < 0.29 ? '1 in 4' : r.p < 0.36 ? '1 in 3' : r.p < 0.43 ? '2 in 5' : '1 in 2'},`;
function help_of(c, o) {
  const cost = o.cost
      ? Object.keys(o.cost)
          .filter((k) => o.cost[k])
          .map((k) => `${o.cost[k]} ${k}`)
      : [],
    r = o.risk,
    bad = r ? says(c, r.bad).replace(/\.$/, '') : '';
  return [
    o.help,
    cost.length ? `Costs ${cost.join(' and ')}.` : '',
    says(c, o.give),
    r?.good ? `If it goes well: ${lower(says(c, r.good))}` : '',
    r ? `${odds(r)} ${r.text}${bad && !/\d/.test(r.text) ? `: ${lower(bad)}` : ''}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
}
function apply(c, g) {
  if (!g) return;
  const h = home(c);
  for (const k in g.gain || {}) h.store[k] = Math.max(0, h.store[k] + g.gain[k]);
  if (g.people) h.people = Math.max(10, h.people + g.people);
  if (g.mood) h.mood = clamp(h.mood + g.mood, 0, 100);
  if (g.joy) {
    h.joy = Math.min(20, h.joy + g.joy);
    h.joy_why = g.why || 'A good day';
  }
  if (g.grief) h.grief += g.grief;
  for (const k in g.men || {}) {
    const n = Math.max(0, (h.garrison[k] || 0) + g.men[k]);
    if (n) h.garrison[k] = n;
    else delete h.garrison[k];
  }
  for (const k in g.feel || {}) if (g.feel[k][0]) feel_add(c, k, 'tale' + (c.tales.n % 5), g.feel[k][1], g.feel[k][0]);
  if (g.feelall) for (const l of c.lords.values()) feel_add(c, l.id, 'tale' + (c.tales.n % 5), g.feelall[1], g.feelall[0]);
  for (const k in g.vfeel || {}) {
    const q = c.places.get(k);
    if (q) {
      if (q.owner) q.mood = clamp(q.mood + g.vfeel[k] * 0.3, 0, 100);
      else q.feel = clamp(q.feel + g.vfeel[k], -100, 100);
    }
  }
  if (g.vall) for (const q of c.places.values()) if (q.kind === 'village' && !q.owner) q.feel = clamp(q.feel + g.vall, -100, 100);
  for (const [i, n, t, key] of g.folk || []) {
    const p = P(c, i);
    if (p) {
      sway(c, p, key || 'tale' + (c.tales.n % 7), t, n);
    }
  }
  if (g.posts) for (const p of c.folk.values()) if (p.job) sway(c, p, 'first', g.posts[1], g.posts[0]);
  for (const [i, n] of g.skill || []) {
    const p = P(c, i);
    if (alive(p)) p.skill = clamp(p.skill + n, 1, 9);
  }
}

// ---------------------------------------------------------------- when they are told
export const tales0 = (c) => ({ n: 0, next: c.t + 330, hush: 0, done: {}, seeds: [], queue: [], log: [], posts: {} });
export function later(c, tale, a, b, x = {}) {
  const T = c.tales;
  if (T.seeds.some((s) => s.id === tale) && !TALES[tale].matter) return;
  T.seeds.push({ id: tale, day: c.day + Math.round(between(c, a, b)), x: { ...x, day: c.day } });
}
export function ask_soon(c, tale, x = {}, first = 0) {
  const T = c.tales;
  if (T.queue.some((q) => q.id === tale && q.x.a === x.a)) return;
  T.queue.push({ id: tale, x, first, t: c.t });
  T.queue.sort((p, q) => q.first - p.first || p.t - q.t);
}
add_ask('tale', { answer: (c, q, o) => tale_answer(c, q, o), never: true });
const calm = (c) =>
  !c.fights.some((f) => f.owner.includes('you')) && !home(c).siege && !c.danger_near(home(c)) && !(c.last_war === 2 && c.league.stage === 'march');
// Puts one tale before the player. False when it does not fit just now.
export function tell_tale(c, tale, x = {}) {
  const D = TALES[tale],
    T = c.tales;
  if (!D) return false;
  const y = D.when && (!D.back || D.matter) ? D.when(c, x) : x;
  if (!y) return false;
  const opts = D.opts(c, y),
    who = (D.who?.(c, y) || [])
      .map((p) => (typeof p === 'string' ? c.folk.get(p) : p))
      .concat(tale === 'post' ? y.c : [])
      .filter(Boolean);
  const options = opts.map((o) => {
    const { id, text, cost, give, risk, later: l, say, note } = o,
      r = risk && { p: risk.p, bad: risk.bad, good: risk.good, say: risk.say, later: risk.later };
    return { id, text, help: help_of(c, o), cost: cost || null, give, risk: r, later: l, say, note };
  });
  const q = {
    lord: '',
    kind: 'tale',
    tale,
    x: y,
    text: D.text(c, y),
    until: c.t + 240,
    back: D.back ? 1 : 0,
    faces: who.map((p) => ({ id: p.id, name: p.name, sex: p.sex, age: age(c, p), face: p.face })),
    heroes: D.heroes || [],
    options,
  };
  if (c.full) {
    if (!ask_player(c, q)) return false;
  } else {
    c.asks.push({ id: c.next++, ...q });
    c.tell('ask', q.text, home(c).p, 'ask');
  }
  if (!D.matter) T.done[tale] = c.day;
  T.n++;
  return true;
}
// The full game: one story, when goals.js finds the time for it. true = it was told.
// What concerns the family and the posts is asked by heirs.js there. The people in the tales are of the old days, so new ones begin in the first two ages only.
const FAMILY = new Set(['raise', 'heir', 'ill', 'post', 'birth', 'proposal', 'cup', 'passed_over', 'passed_back', 'foster_home']);
export function tale_full(c) {
  const T = c.tales;
  if (T.queue.length) T.queue = T.queue.filter((q) => !FAMILY.has(q.id));
  if (T.queue.length) {
    const q = T.queue[0];
    if (tell_tale(c, q.id, q.x)) return !!T.queue.shift();
  }
  for (const s of T.seeds) {
    if (c.day < s.day || (s.x.spring && c.season !== 0 && c.day <= s.day + 9)) continue;
    if (!FAMILY.has(s.id) && tell_tale(c, s.id, s.x)) return !!T.seeds.splice(T.seeds.indexOf(s), 1);
    if (c.day > s.day + 12) return void T.seeds.splice(T.seeds.indexOf(s), 1);
  }
  if (c.age > 2) return false;
  const can = [];
  for (const k in TALES) {
    const D = TALES[k];
    if (D.back || D.matter || T.done[k] !== undefined) continue;
    const x = D.when(c);
    if (x) for (let i = 0; i < (D.w || 1); i++) can.push([k, x]);
  }
  if (!can.length) return false;
  const [k, x] = pick(c, can);
  return tell_tale(c, k, x);
}
// Called once a second by goals.js before the small events. H = c.happen: they wait while a tale is told.
export function tale_step(c, H) {
  const T = c.tales;
  if (!T || c.over === 'lost') return;
  if (c.asks.length) {
    T.hush = c.t + 70;
    return;
  }
  if (c.t < T.hush) {
    H.next = Math.max(H.next, T.hush);
    return;
  }
  if (!calm(c)) {
    H.next = Math.max(H.next, c.t + 10);
    return;
  }
  const told = (gap) => {
    H.next = Math.max(H.next, c.t + between(c, 240, 400));
    T.next = Math.max(T.next, c.t + gap);
  };
  if (c.t < 300) return;
  while (T.queue.length) {
    const q = T.queue[0];
    if (q.first < 2 && c.t < q.t + 40) break;
    T.queue.shift();
    if (tell_tale(c, q.id, q.x)) return told(240);
  }
  // an empty post
  for (const job of open_posts(c)) {
    const t = (T.posts[job] ||= c.t);
    if (c.t - t < 60) continue;
    delete T.posts[job];
    const d = P(c, c.house.empty?.[job]);
    const L = candidates(c, job, d?.dead ? d : null);
    if (tell_tale(c, 'post', { job, c: L, dead: d?.name || '', how: d?.dead ? 'dead' : 'gone' })) return told(200);
  }
  if (c.t < T.next || (c.last_war === 1 && c.league.start - c.t < 200)) return;
  const due = T.seeds.filter((s) => c.day >= s.day && (!s.x.spring || c.season === 0 || c.day > s.day + 9))[0];
  if (due) {
    T.seeds.splice(T.seeds.indexOf(due), 1);
    if (tell_tale(c, due.id, due.x)) return told(between(c, 330, 560));
  }
  const can = [];
  for (const k in TALES) {
    const D = TALES[k];
    if (D.back || D.matter || T.done[k] !== undefined) continue;
    const x = D.when(c);
    if (x) for (let i = 0; i < (D.w || 1); i++) can.push([k, x]);
  }
  if (can.length) {
    const [k, x] = pick(c, can);
    if (tell_tale(c, k, x)) return told(between(c, 340, 600));
  }
  T.next = c.t + 60;
}
export function tale_answer(c, q, o) {
  const D = TALES[q.tale],
    T = c.tales;
  if (!D) return;
  T.log.push([c.day, q.tale, o.id]);
  if (T.log.length > 90) T.log.shift();
  T.hush = c.t + 200; // most of a day of peace after an answer

  const live = D.opts(c, q.x).find((y) => y.id === o.id),
    bad = o.risk ? rnd(c) < o.risk.p : false;
  let say = o.say;
  apply(c, o.give);
  live?.act?.();
  if (o.risk) {
    if (bad) {
      apply(c, o.risk.bad);
      live?.risk?.act?.();
      say = o.risk.say;
      if (o.risk.later) later(c, ...o.risk.later);
    } else {
      apply(c, o.risk.good);
      live?.good_act?.();
    }
  }
  if (o.later) later(c, o.later[0], o.later[1], o.later[2], { ...o.later[3], ...(q.x.id ? { id: q.x.id } : {}) });
  if (o.note && !(bad && o.risk)) annal(c, o.note, 3);
  else if (o.note) annal(c, o.note, 2);
  if (say) c.tell('tale', say, home(c).p, bad ? 'bad' : '');
}
export { die, face_of, reign };
