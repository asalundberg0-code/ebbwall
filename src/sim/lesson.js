// The report of a fight in words: why it ended so, and the one thing to do better next time (docs/full/war.md 9.3). R = an entry of c.reports that report.js has filled in.
//   head_of(R)            the one sentence that says why
//   rows_of(R)            [{ text, n }] what decided it, at most four: what helped the winner first, n > 0 = it helped you
//   lesson_for(c, R)      { text, fix: { text, go } | { role } | null, plan? }
//   fix_now(c, fix)       the button under it, with what you can pay for now
import { STRATS, strat_ok } from './strategy.js';
import { old_words, n_many } from './leaf.js';
import { SEA_STRATS, strats_at_sea } from './sea.js';
import { pick_kind, role_of } from './units.js';
import { KEYS, answer_to, folk, key_of, share } from './report.js';
import { seat } from './seat.js';

// role: which soldiers the button trains · go: 'plan' the planning screen for this place, else where hud.follow leads
const FIX = {
  riders: { text: 'Send horses at their archers. They cannot fight up close.', role: 'raider' },
  spears: { text: 'Put {k} in front. They stop a charge.', role: 'hunter' },
  pierce: { text: 'Bring {k}. They go through shields and armor.', role: 'pierce' },
  sides: { text: 'Put {k} on both wings, so that nobody gets behind you.', role: 'hunter' },
  throwers: { text: 'Send horses around to their throwers, or stand further apart.', role: 'raider' },
  guns: { text: 'Bring more guns, and keep them behind your men.', role: 'gun' },
  diggers: { text: 'Watch the foot of your walls and strike at men who dig.', role: 'assault' },
  sky: { text: 'Bring {k}. They shoot down what flies.', role: 'sky' },
  spread: { text: 'Stay in cover, and silence their guns first.', role: 'gun' },
  close: { text: 'Do not shoot at loose ranks. Send men in close.', role: 'assault' },
  old: { text: 'Men who live through fights get better. Bring your old soldiers.', role: 'line' },
  hero: { text: 'Send a hero with your men.', go: 'army' },
  reserve: { text: 'Keep some men back, and send them where the line breaks.', go: 'plan' },
  keep_horses: { text: 'Keep your horses away from spears. Send them around to the archers.', go: 'plan' },
  keep_tanks: { text: 'Send men ahead of your machines.', go: 'plan' },
  hill: { text: 'Let them come to you, or go around the hill.', go: 'plan' },
  scout: { text: 'Send a scout ahead before your army goes.', go: 'plan' },
  day: { text: 'Attack by day, or bring scouts.', go: 'plan' },
  watch: { text: 'Leave more men on guard at night.', role: 'line' },
  walls: { text: 'Break the wall first with engines, or starve them out.', go: 'plan' },
  smith: { text: 'Let your smithy make better weapons and armor.', go: 'build:war' },
  food: { text: 'March with full supplies, and stay where your carts can reach you.', go: 'build:food' },
  shore: { text: 'Rule the water first, or fight away from the coast.', go: 'plan' },
};
const many = (n, w) => `${n} ${n === 1 ? w.replace(/men$/, 'man').replace(/s$/, '') : w}`,
  strats = (R) => (R.sea ? SEA_STRATS : STRATS);

// A night raid burns the camp and goes home before all of them are up: whoever slept there holds the field, and has still lost his tents and food.
export const burned_ = (R) => !!R.camp && R.won === !R.side;
// "Their musketeers broke, then their halberdiers.": the lines that gave way, when no reason was counted for the winner
function broke_(R) {
  const L = (R.turns || []).filter((q) => q.good === R.won).map((q) => /^(?:Their|Your) (.+) broke\.?$/.exec(q.text)?.[1]).filter(Boolean);
  if (!L.length) return '';
  const [a, b] = [L.at(-2), L.at(-1)],
    whose = R.won ? 'Their' : 'Your';
  return `${whose} ${a || b} broke${a && a !== b ? `, then ${whose.toLowerCase()} ${b}` : ''}, and the others ran.`;
}
export const head_of = (R) => old_words(head_plain(R), R.age || 2);
function head_plain(R) {
  if (R.mourn) return `${R.mourn.join(' and ')} ${R.mourn.length > 1 ? 'are' : 'is'} dead. ${head_of({ ...R, mourn: null })}`;
  if (burned_(R)) return R.side ? 'You burned their camp, then left.' : 'They burned your camp, then left.';
  const k = R.key,
    w = R.sea ? 'ships' : 'men';
  if (R.won && R.fell && !R.fell[0] && !R.fell[1]) return 'They went home without a fight.';
  if (R.timed === 'tools') return R.won ? 'They had nothing left that gets over a wall or through it, and went home.' : 'Your men had nothing left that gets over a wall or through it, and went home. Bring ladders, a ram or stone throwers.';
  if (R.timed === 'shut') return R.won ? 'They were stronger, but found no way in.' : 'You were stronger, but your men found no way in. Bring more ladders, rams or stone throwers.';
  if (R.timed) return `They fought for a long time and neither side won. ${R.won ? 'The others' : 'Your men'} went back.`;
  if (R.won && R.open && KEYS[k] === KEYS.walls) return 'Your walls held them up, until the gate fell.';
  if (!R.won && R.open && KEYS[k] === KEYS.walls) return 'The wall came down, but they held the hole.';
  if (k === 'number') return R.won ? `You had more ${w}: ${R.had[0]} against ${R.had[1]}.` : `They had more ${w}: ${R.had[1]} against ${R.had[0]}.`;
  if (k === 'strat') {
    const [a, b] = strats_named(R);
    if (a && b) return R.won ? `Your plan “${a}” beat their “${b}”.` : `Their plan “${b}” beat your “${a}”.`;
    return R.won
      ? R.how === 'lead'
        ? 'Your plan was the better one.'
        : "Your general's plan was the better one."
      : 'Their plan was the better one.';
  }
  if (KEYS[k]) return KEYS[k][R.won ? 'you' : 'they'];
  if (R.had[0] !== R.had[1] && R.had[0] > R.had[1] === R.won) return head_of({ ...R, key: 'number' });
  const B = broke_(R);
  if (B) return B;
  return R.won ? `Your ${w} held out longer.` : `Their ${w} held out longer.`;
}
// Short and from your side: 'Their archers wore you down: 11 men.' instead of 'Arrows of their men found 11 men.'
export const rows_of = (R) => rows_plain(R).map((x) => ({ ...x, text: old_words(x.text, R.age || 2) }));
function rows_plain(R) {
  const L = R.why
      .filter((x) => x.text !== 'Everything else.')
      .map((x) => {
        const k = key_of(x),
          good = x.n > 0,
          n = x.text.match(/(\d+)( fresh)? (men|ships)\b/),
          t = k && ((good !== R.won && KEYS[k].hurt?.[good ? 0 : 1]) || head_of({ ...R, mourn: null, camp: 0, key: k, won: good, strat: ['', ''] }));
        return {
          n: x.n,
          text:
            !t || k === 'number'
              ? t || x.text
              : n
                ? `${t.slice(0, -1)}: ${n[1]} ${n[1] === '1' ? n[3].replace(/en$/, 'an').replace(/s$/, '') : n[3]}.`
                : t,
        };
      })
      .sort((a, b) => Math.abs(b.n) - Math.abs(a.n)),
    won = L.filter((x) => x.n > 0 === R.won),
    lost = L.filter((x) => x.n > 0 !== R.won);
  if (!L.length && R.had[0] !== R.had[1]) return [{ n: R.had[0] - R.had[1], text: head_of({ ...R, mourn: null, camp: 0, key: 'number', won: R.had[0] > R.had[1] }) }];
  // The fight counts many reasons and the report keeps the four largest (war.js add_up): the one the headline names may not be among them.
  // Then a fight you won showed three reasons, all for them. The headline's reason stands first, as long as the rest that was not listed.
  if (!won.length && lost.length) {
    const s = R.won ? 1 : -1,
      rest = Math.max(s * (R.why.find((x) => x.text === 'Everything else.')?.n || 0), s * ((R.total || 0) - lost.reduce((n, x) => n + x.n, 0)));
    won.push({ n: s * Math.max(1, Math.round(rest)), text: head_of({ ...R, mourn: null, camp: 0, strat: ['', ''] }) });
  }
  return [...won.slice(0, Math.max(3, 4 - lost.length)), ...lost].slice(0, 4);
}
// The names of both plans, '' where nobody had one.
// A plan of waiting (starve them) is no plan of a storm: whoever stormed did not fight by it, so it is not named.
export const strats_named = (R) => (R.strat || ['', '']).map((s) => (strats(R)[s]?.quiet ? '' : strats(R)[s]?.name || ''));
// Which plan of yours answers theirs.
export function plan_against(c, R) {
  const s = R.strat?.[1],
    age = c.age_of?.('you') || 1;
  if (!s) return null;
  if (R.sea) {
    const id = strats_at_sea(age, R.mine).find((id) => SEA_STRATS[id].beats.includes(s));
    return id ? { id, name: SEA_STRATS[id].name, his: SEA_STRATS[s]?.name } : null;
  }
  const mine = STRATS[R.strat[0]],
    id = Object.keys(STRATS).find(
      (id) =>
        strat_ok(id, age) && !STRATS[id].quiet && STRATS[id].beats.includes(s) && (!mine || STRATS[id].kinds.some((k) => mine.kinds.includes(k))),
    );
  return id ? { id, name: STRATS[id].name, his: STRATS[s]?.name } : null;
}
// What you have just done is not advised again: had horses, had spears, the wall was down ...
const HAD = {
  raider: ['shock', 'raider'],
  hunter: ['hunter'],
  pierce: ['pierce'],
  gun: ['gun', 'siege'],
  assault: ['assault'],
  sky: ['sky'],
  line: ['line'],
};
function did_it(R, id) {
  const F = FIX[id];
  if (!F) return false;
  if (id === 'walls') return !!R.open;
  if (id === 'hero') return Object.keys(R.felled?.[0] || {}).some((i) => R.felled[0][i].kind.startsWith('hero_'));
  return !!F.role && share(R.mine || {}, ...(HAD[F.role] || [F.role])) >= 0.1;
}
const SHOTS = ['arrows', 'shots', 'loose', 'number', 'pin', 'strat'];
const SHOOT = ['shot', 'pierce', 'gun', 'siege'],
  total = (L, ok) => L.reduce((n, q) => n + (ok(q) ? q.n : 0), 0);
// Who felled most of your men, when that says more than the count of reasons: { text, fix } or null
function killer(R) {
  const L = R.felled?.[1] || [],
    n = Math.max(
      R.fell[0],
      L.reduce((n, q) => n + q.n, 0),
    ),
    top = L[0];
  if (!top || n < 5) return null;
  if (top.kind.startsWith('hero_') && top.n >= Math.max(4, n * 0.3))
    return {
      text: `${top.name || 'Their leader'} alone felled ${top.n} of your men. Send your own hero, spears or archers there, not swords one by one.`,
      fix: { role: 'hunter' },
    };
  const shot = total(L, (q) => SHOOT.includes(role_of(q.kind)));
  if (shot < n * 0.5 || R.kind === 'storm' || (R.key && !SHOTS.includes(R.key))) return null; // men on a wall are not ridden down
  const horses = did_it(R, 'riders');
  return horses
    ? {
        text: `They shot ${shot} of your men, though you had horses. Keep them back until your front fights theirs, then ride around into the archers' backs.`,
        fix: null,
      }
    : { text: `They shot ${shot} of your men. Send horses around at their archers: they cannot fight up close.`, fix: { role: 'raider' } };
}
const PLAIN = { horse: 'spears', heavy: 'pierce', shot: 'riders' };
// A win that cost many men, or somebody of name, is never praised without a word on it.
export function lesson_for(c, R) {
  const L = counted(c, R);
  return { ...L, text: old_words(L.text, c.age || 1) };
}
const dear_ = (R) => R.won && R.had[0] > 3 && R.lost > 0.2;
function counted(c, R) {
  const L = lesson_plain(c, R);
  if (!R.won) return L;
  if (R.dead?.length)
    return {
      ...L,
      text: `${R.dead.join(' and ')} died for this. Next time keep your hero behind the line until theirs gives way.`,
      fix: null,
    };
  return dear_(R) ? { ...L, text: `It cost you ${R.fell[0]} of ${R.had[0]} ${R.sea ? 'ships' : 'men'}. ${L.text}` } : L;
}
function lesson_plain(c, R) {
  const won = R.won,
    dear = dear_(R),
    k = won ? R.but : R.key;
  if (burned_(R)) return { text: R.side ? 'Go for their food again when they camp. Hungry men fight badly.' : FIX.watch.text, fix: null };
  if (won && !dear) {
    if (R.fell && !R.fell[0] && !R.fell[1]) return { text: 'Nobody had to fight. Next time they may come with more.', fix: null };
    if (R.ranout) return { text: 'You ran out as the gate fell, and they fled at once. One order at the right moment does that.', fix: null };
    if (R.orders === 0 && !R.choices?.length && !R.powers?.length)
      return { text: 'Your general won this one. Take command next time: one order at the right moment saves men.', fix: null };
    if (R.mourn) return { text: `You won, but without ${R.mourn[0]}. Heroes last longer behind the front line than in it.`, fix: null };
    if (R.guess !== null && R.guess <= 45)
      return { text: `It looked like ${Math.max(1, Math.round(R.guess / 10))} in 10, and it went well. Do not count on that twice: send scouts, or bring more men.`, fix: null };
    return { text: 'That was well done. Do it the same way again.', fix: null };
  }
  const P = plan_against(c, R),
    again =
      R.place && c.places.get(R.place)?.owner !== 'you'
        ? { text: 'Plan it again', go: 'plan:' + R.place }
        : { text: 'Look at your army', go: 'army' };
  const K = !won && !R.sea && killer(R);
  if (K) return { text: K.text, fix: K.fix || again };
  // the heaviest reason that you have not answered already
  let id = KEYS[k]?.fix || '';
  if (!won && did_it(R, id))
    id =
      (R.why || [])
        .filter((x) => x.n < 0)
        .sort((a, b) => a.n - b.n)
        .map((x) => KEYS[key_of(x)]?.fix)
        .find((q) => q && q !== 'answer' && q !== 'plan' && !did_it(R, q)) || 'more';
  if (id === 'answer') {
    id = PLAIN[answer_to(R)] || 'more';
    if (R.tip && !won) return { text: R.tip, fix: id === 'more' ? again : { role: FIX[id].role } }; // his marshal's own weak side
  }
  if (id === 'walls' && R.side === 0) id = 'more';
  if (id === 'plan' || (!id && P)) {
    if (P) return { text: `Against “${P.his}”, choose “${P.name}”.`, fix: again, plan: P.id };
    id = 'more';
  }
  if (!id || id === 'more') {
    if (!won && R.side === 0 && R.kind === 'storm') {
      const n = Math.ceil((R.had[1] * 0.6) / 5) * 5;
      return {
        text: n > R.had[0] ? `Keep about ${n_many(n, 'man', 'men')} there, behind good walls.` : 'Make the walls stronger, and keep some men back.',
        fix: { role: 'line' },
      };
    }
    // one and a third of what they had, two and a half against walls
    const n = Math.ceil((R.had[1] * (R.side === 1 && R.kind === 'storm' ? 2 : 1.33)) / 5) * 5;
    if (n <= R.had[0]) return { text: won ? 'Keep some men back, and send them where the line breaks.' : FIX.reserve.text, fix: again };
    const w = R.sea ? 'ships' : 'men';
    return { text: `Bring about ${n} ${w} next time, or wait until they are fewer.`, fix: R.sea ? again : { role: 'line' } };
  }
  const F = FIX[id],
    kind = F.role && pick_kind(c, 'you', F.role);
  if (F.role && !kind) return { text: FIX.reserve.text, fix: again };
  return {
    text: F.text.replace('{k}', kind ? folk(kind) : ''),
    fix: F.role
      ? { role: F.role }
      : F.go === 'plan'
        ? again
        : { text: { army: 'Look at your army', 'build:war': 'Go to the smithy', 'build:food': 'See to your food' }[F.go], go: F.go },
  };
}
// The button under the lesson: { text, sub, cmd | go }. As many as you can pay for; if none, the page that says what is missing.
export function fix_now(c, fix) {
  if (!fix) return null;
  if (!fix.role) return { text: fix.text, sub: '', go: fix.go };
  const kind = pick_kind(c, 'you', fix.role),
    at = seat(c);
  if (at?.owner === 'you')
    for (const n of [20, 10, 5]) {
      const cmd = { do: 'raise', place: at.id, kind, n },
        r = c.preview(cmd);
      if (r.ok) return { text: `Train ${many(n, folk(kind))}`, cost: r.cost || {}, sub: `in ${at.name}`, cmd };
    }
  return { text: `Train ${folk(kind)}`, sub: 'See what it takes', go: 'army:raise' + (at ? ':' + at.id : '') };
}
