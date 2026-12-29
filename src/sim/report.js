// After a fight: what the report says besides the bare numbers (docs/full/war.md 9.3). war.js makes the entry of c.reports, report_more fills in the rest; the page is ui/war_report.js.
//   report_more(c, f, r, R)   adds to R: f place how op sea secs · line [[yours, theirs], ..] at most POINTS, 1 = all that came · turns [{t, text, good}] · choices, powers [{t, text, paid, by}] ·
//                             orders: how many you gave · felled [[{kind, n, name}], ..]: who felled whom, yours first · open: 1 = the wall or the gate was down
//                             strat [yours, theirs] · mine, his: who came · honours [text] · key, cause (one of CAUSES in ops.js, '' if you won) · lost: share of yours that fell
// The words of the report are in lesson.js, because war.js loads this file and may not load the plans of strategy.js so early.
import { role_of, row_of } from './units.js';
import { count } from './city.js';

const POINTS = 48,
  LOOK = 25, // seconds after a choice until one can say what came of it
  MOVED = 0.04, // of everything that came
  TURNS = 4;

// What can decide a fight, by the keys of deeds.js. cause: what the council remembers when it was done to you.
//   you / they: the sentence when it helped you / them; hurt: [you, they], the milder one for the side that did not win · fix: a line of FIX · text: how the rows of quick fights, which carry no key, are recognised
export const KEYS = {
  number: { cause: 'few', fix: 'more', text: /were more\.$/ },
  strat: { cause: 'flank', fix: 'plan', text: /right answer/ },
  arrows: {
    cause: 'shot',
    fix: 'riders',
    you: 'Your archers wore them down.',
    hurt: ['Your archers hurt them.', 'Their archers hurt you.'],
    they: 'Their archers wore you down.',
    text: /^Arrows of/,
  },
  bolts: {
    cause: 'shot',
    fix: 'riders',
    you: 'Your crossbows went through their armor.',
    they: 'Their crossbows went through your armor.',
    text: /^Crossbow bolts/,
  },
  shots: {
    cause: 'shot',
    fix: 'riders',
    you: 'Your guns won it.',
    hurt: ['Your guns hurt them.', 'Their guns hurt you.'],
    they: 'Their guns shot you down.',
  },
  stones: {
    cause: 'shot',
    fix: 'throwers',
    you: 'Your stone throwers broke them.',
    hurt: ['Your stone throwers hurt them.', 'Their stone throwers hurt you.'],
    they: 'Their stone throwers broke you.',
    text: /^Stones thrown/,
  },
  shells: {
    cause: 'shot',
    fix: 'spread',
    you: 'Your shells tore them apart.',
    hurt: ['Your shells hurt them.', 'Their shells hurt you.'],
    they: 'Their shells tore you apart.',
  },
  barrage: { cause: 'shot', fix: 'spread', you: 'Your barrage hit them hard.', they: 'Their barrage hit you hard.' },
  pin: { cause: 'shot', fix: 'spread', you: 'Your fire held them on the ground.', they: 'Their fire held you on the ground.' },
  cover: { cause: 'shot', fix: 'spread', you: 'Your men had better cover.', they: 'Their men had better cover.' },
  shields: {
    cause: 'heavy',
    fix: 'pierce',
    you: 'Your shield wall held.',
    hurt: ['Your shield wall stopped arrows.', 'Their shield wall stopped arrows.'],
    they: 'You could not break their shield wall.',
    text: /shield wall/,
  },
  loose: {
    cause: 'heavy',
    fix: 'close',
    you: 'Your loose ranks escaped their arrows.',
    hurt: ['Your loose ranks escaped arrows.', 'Their loose ranks escaped arrows.'],
    they: 'Your arrows found nobody.',
    text: /^Loose ranks/,
  },
  guns_first: { cause: 'shot', fix: 'guns', you: 'You silenced their guns first.', they: 'They silenced your guns first.' },
  charge: {
    cause: 'horse',
    fix: 'spears',
    you: 'Your horses broke them.',
    hurt: ['Your horses hurt them.', 'Their horses hurt you.'],
    they: 'Their horses broke you.',
    text: /^The charge of/,
  },
  stop: {
    cause: 'heavy',
    fix: 'keep_horses',
    you: 'Your spears stopped their horses.',
    they: 'Their spears stopped your horses.',
    text: /onto the spears/,
  },
  charge_side: { cause: 'flank', fix: 'sides', you: 'Your charge hit them where it hurt.', they: 'Their charge hit you where it hurt.' },
  flank: { cause: 'flank', fix: 'sides', you: 'You struck their side and back.', they: 'They struck your side and back.', text: /from the side/ },
  hole: { cause: 'flank', fix: 'reserve', you: 'You broke through their line.', they: 'They broke through your line.' },
  wedge: { cause: 'heavy', fix: 'reserve', you: 'Your wedge split their line.', they: 'Their wedge split your line.', text: /^The wedge/ },
  ambush: { cause: 'flank', fix: 'scout', you: 'Your ambush caught them.', they: 'You walked into an ambush.', text: /^The ambush/ },
  raid: { cause: 'dark', fix: 'watch', you: 'You caught them asleep.', they: 'They caught you asleep.', text: /sleeping men/ },
  night: { cause: 'dark', fix: 'day', you: 'You saw better in the dark.', they: 'You fought half blind in the dark.' },
  rank: { cause: 'heavy', fix: 'old', you: 'Your men had more practice.', they: 'Their men had more practice.', text: /seasoned/ },
  gear: {
    cause: 'heavy',
    fix: 'smith',
    you: 'You had better weapons and armor.',
    they: 'They had better weapons and armor.',
    text: /better weapons/,
  },
  blades: { cause: 'heavy', fix: 'answer', you: 'Your men were stronger up close.', they: 'Their men were stronger up close.', text: /hand to hand/ },
  kinds: { cause: 'heavy', fix: 'answer', you: 'You had the right soldiers.', they: 'You had the wrong soldiers.', text: /right soldiers/ },
  hill: { cause: 'heavy', fix: 'hill', you: 'You held the high ground.', they: 'They held the high ground.', text: /higher ground/ },
  walls: {
    cause: 'walls',
    fix: 'walls',
    you: 'Your walls held.',
    hurt: ['Your walls cost them men.', 'Their walls cost you men.'],
    they: 'Their walls held.',
    text: /walls and towers/,
  },
  oil: {
    cause: 'walls',
    fix: 'walls',
    you: 'Your boiling oil stopped them.',
    hurt: ['Your boiling oil cost them men.', 'Their boiling oil cost you men.'],
    they: 'Their boiling oil stopped you at the gate.',
    text: /^Boiling oil/,
  },
  ditch: {
    cause: 'walls',
    fix: 'walls',
    you: 'Your burning ditch stopped them.',
    hurt: ['Your burning ditch cost them men.', 'Their burning ditch cost you men.'],
    they: 'Their burning ditch stopped you.',
    text: /burning ditch/,
  },
  stakes: {
    cause: 'walls',
    fix: 'keep_horses',
    you: 'Their horses ran onto your stakes.',
    they: 'Your horses ran onto their stakes.',
    text: /stakes/,
  },
  sap: { cause: 'heavy', fix: 'diggers', you: 'Your sappers opened the way.', they: 'Their sappers opened the way.', text: /^Sappers/ },
  mines: { cause: 'no_way', fix: 'scout', you: 'Your mines stopped them.', they: 'You walked into their mines.' },
  hunger: {
    cause: 'hungry',
    fix: 'food',
    you: 'They were hungry and fought badly.',
    they: 'Your men were hungry and fought badly.',
    text: /^Hungry/,
  },
  supply: { cause: 'hungry', fix: 'food', you: 'They were short of supplies.', they: 'You were short of supplies.' },
  hero: {
    cause: 'heavy',
    fix: 'hero',
    you: 'Your hero carried the day.',
    hurt: ['Your hero fought well.', 'Their hero fought well.'],
    they: 'Their hero carried the day.',
    text: /^A hero led/,
  },
  reserve: { cause: 'flank', fix: 'reserve', you: 'Your reserve came at the right moment.', they: 'Their reserve came at the right moment.' },
  rally: { cause: 'heavy', fix: 'reserve', you: 'Your men turned around and stood again.', they: 'Their men turned around and stood again.' },
  tanks: {
    cause: 'heavy',
    fix: 'spears',
    you: 'Your machines drove through them.',
    hurt: ['Your machines hurt them.', 'Their machines hurt you.'],
    they: 'Their machines drove through you.',
  },
  stopped_tanks: { cause: 'heavy', fix: 'keep_tanks', you: 'You stopped their machines.', they: 'They stopped your machines.' },
  fire: { cause: 'shot', fix: 'spread', you: 'Your flames drove them out.', they: 'Their flames drove you out.' },
  air: { cause: 'air', fix: 'sky', you: 'You ruled the sky.', they: 'They ruled the sky.' },
  drones: { cause: 'air', fix: 'sky', you: 'Your drones took out their guns.', they: 'Their drones took out your guns.' },
  orbit: { cause: 'air', fix: 'spread', you: 'Your strike from orbit broke them.', they: 'Their strike from orbit broke you.' },
  ship: { cause: 'sea', fix: 'shore', you: 'Your ships fired from the water.', they: 'Their ships fired from the water.' },
  landing: { cause: 'sea', fix: 'shore', you: 'You got enough men ashore.', they: 'They got enough men ashore.' },
  coast: { cause: 'sea', fix: 'shore', you: 'Your guns on the coast stopped their boats.', they: 'Their guns on the coast stopped your boats.' },
  board: { cause: 'sea', fix: 'plan', you: 'You boarded their ships.', they: 'They boarded your ships.' },
  torpedo: { cause: 'sea', fix: 'plan', you: 'Your torpedoes sank them.', they: 'Their torpedoes sank you.' },
};
export const folk = (k) => {
  const n = (row_of(k)?.name || 'men').toLowerCase();
  return n.endsWith('man') ? n.slice(0, -3) + 'men' : n.endsWith('men') || n.endsWith('s') ? n : n + 's';
};
export const key_of = (x) => (KEYS[x.key] ? x.key : Object.keys(KEYS).find((k) => KEYS[k].text?.test(x.text)) || '');

// ---------------------------------------------------------------- when it is over
const ran = (u) => Object.fromEntries(Object.entries(u || {}).filter(([k, n]) => n > 0 && !k.startsWith('hero_')));
function thin(L) {
  if (L.length <= POINTS) return L;
  return Array.from({ length: POINTS }, (_, i) => L[Math.round((i * (L.length - 1)) / (POINTS - 1))]);
}
// Did the balance move your way in the seconds after it?
function paid(L, every, t) {
  const at = (s) => L[Math.min(L.length - 1, Math.max(0, Math.round(s / every)))],
    a = at(t),
    b = at(t + LOOK);
  if (!a || a === b) return 0;
  const d = b[0] - b[1] - (a[0] - a[1]);
  return d > MOVED ? 1 : d < -MOVED ? -1 : 0;
}
export function report_more(c, f, r, R, was) {
  const me = f.owner.indexOf('you'),
    turn = (q) => (me ? [q[1], q[0]] : [q[0], q[1]]),
    line = (r.line || []).map(turn),
    secs = Math.round(r.t || 0),
    every = line.length > 1 ? Math.max(1, secs / (line.length - 1)) : 5,
    why = Array.isArray(r.why) ? r.why : [];
  Object.assign(R, {
    f: f.id,
    place: f.place || '',
    how: f.how || '',
    op: c.ops?.find((o) => o.by === 'you' && o.armies?.some((id) => f.a[me].includes(id)))?.id ?? 0,
    side: me,
    secs,
    line: thin(line),
    turns: (r.turns || []).slice(0, TURNS).map((q) => ({ t: q.t, text: q.text, good: q.side === me })),
    choices: (r.choices || [])
      .filter((q) => (q.side ?? me) === me)
      .slice(0, 6)
      .map((q) => ({ t: q.t, text: q.text, did: q.did || '', by: q.by || '', paid: q.paid ?? paid(line, every, q.t) })),
    powers: (r.powers || [])
      .filter((q) => q.side === me)
      .slice(0, 6)
      .map((q) => ({ t: q.t, text: q.text, paid: q.paid })),
    strat: turn(r.strat || ['', '']).map((x) => x || ''),
    mine: ran(was[me]),
    his: ran(was[1 - me]),
    honours: honours(c, f),
    ...(c.play?.open?.on && c.play.open.x.turn && f.a.flat().includes(c.play.open.x.raid) && { ranout: 1 }), // the first raid: you met them at the broken gate
    orders: f.gave || 0,
    ...(f.fell?.length && { dead: f.fell.slice(0, 3) }), // heroes of yours who died in it
    felled: turn(r.felled || [[], []]).map((L) => L.sort((a, b) => b.n - a.n || (a.kind < b.kind ? -1 : 1)).slice(0, 4)),
    ...((r.broke || []).some((q) => !q.roof && ['wall', 'gate'].includes(c.land.pieces.get(q.id)?.kind)) && { open: 1 }),
    ...(f.raid && r.burnt > 0.5 && { camp: 1 }), // a night raid, and the camp burned: whoever holds the field afterwards, that was what they came for
    lost: R.had[0] ? Math.round((R.fell[0] / R.had[0]) * 100) / 100 : 0,
    ...(r.sea && { sea: 1 }),
    ...(r.scale > 1 && { scale: r.scale }),
  });
  if (f.fell?.length) R.mourn = [...f.fell]; // your heroes who died in it: said before all else
  R.age = c.age;
  R.key = decides(R, why, R.won);
  if (r.timed) R.timed = r.timed; // the clock ended it, with nobody clearly ahead
  R.but = R.won ? decides(R, why, false) : '';
  R.cause = R.won ? '' : cause_of(R, r.heroes?.[me]);
  return R;
}
export const share = (u, ...roles) => {
  const all = count(u);
  return all ? Object.keys(u).reduce((n, k) => n + (roles.includes(role_of(k)) ? u[k] : 0), 0) / all : 0;
};
// What decided it for one side (good = yours). Rows that tell of the same thing count together: short of supplies and hungry are one reason, not two small ones.
// Better weapons and more practice show in every arrow and every blow, which are counted as arrows and blows: so what is left for themselves counts more.
// The measure: of two equal armies the one with the best weapons and armor lost 27 of 60 men and the other 43, instead of 36 and 37. That is 16 men, and 3.2 were counted. Old soldiers: 31 and 44, and 3.4 were counted.
const SAME = { supply: 'hunger', bolts: 'arrows', charge_side: 'charge', hole: 'flank', kinds: 'blades', oil: 'walls', ditch: 'walls' },
  ROOT = { gear: 5, rank: 4, hole: 0.5 }; // men who go through a gap are counted by the head, and a gap is mostly what another reason has made: 170 against 44 "broke through"
function decides(R, why, good) {
  const sum = {},
    top = {};
  for (const x of why) {
    const k = key_of(x);
    if (!k || x.n > 0 !== good) continue;
    const g = SAME[k] || k,
      n = Math.abs(x.n) * (ROOT[k] || 1);
    sum[g] = (sum[g] || 0) + n;
    if (!top[g] || n > top[g].n) top[g] = { k, n };
  }
  const g = Object.keys(sum).sort((a, b) => sum[b] - sum[a])[0];
  if (!g) return '';
  if (g !== 'blades') return top[g].k;
  // stronger up close: was it the horses, or what they ran into?
  const [us, them] = good ? [R.mine, R.his] : [R.his, R.mine];
  if (sum.charge && share(us, 'shock', 'raider') > 0.25) return 'charge';
  if (share(them, 'shock', 'raider') > 0.4 && share(us, 'hunter') > 0.3) return 'stop';
  return top[g].k;
}
// What stood most against your kind of army, when 'the right soldiers' or 'stronger up close' is all that was counted.
export function answer_to(R) {
  const u = R.his,
    horse = share(u, 'shock', 'raider'),
    shot = share(u, 'shot'),
    heavy = share(u, 'assault');
  return horse > 0.25 && horse >= heavy ? 'horse' : heavy > 0.25 ? 'heavy' : shot > 0.4 ? 'shot' : '';
}
function cause_of(R, hero) {
  const k = R.key;
  if (hero === 'dead' && (!k || k === 'hero')) return 'hero_fell';
  if (['kinds', 'blades', 'strat', ''].includes(k)) {
    const a = answer_to(R);
    return a || (k === 'blades' || k === 'kinds' ? 'heavy' : R.sea ? 'sea' : 'few');
  }
  if (k === 'arrows' && R.sea) return 'sea';
  return KEYS[k].cause;
}
// What was said of your men in this very fight: a new line on the flag of a famous unit (fame.js), and who are veterans since.
function honours(c, f) {
  const near = (n) => n.p && Math.hypot(n.p.x - f.p.x, n.p.y - f.p.y) < 30;
  return c.news
    .filter((n) => n.e === 'rank' && n.t === c.t && near(n))
    .map((n) => n.text.split(/(?<=\.) /)[0])
    .slice(0, 2);
}
