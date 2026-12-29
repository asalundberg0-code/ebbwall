// The members of the council: who sits where, what they can do, what became of what they did, what they learn, and how they go. docs/full/power.md 11.4.
// A chair (council.seat {job: pid}) is filled by itself while its row is on "They do it" or "Ask me": the best free one of your people takes it.
// You may put somebody else there, pay, talk or dismiss: order { do:'member', what:'seat'|'dismiss'|'talk'|'pay', job, who }.
//   member_of(c, job)      all a page shows of who sits there, or null
//   choices_of(c, job)     three to choose from: { ...one, line }
//   skill_of(c, pid, job)  1..10, with skill_rows(c, pid, job) behind it; effects_of(skill) = what it does: wait, waste, error, looks
//   judged(c, job, n, key) a number as this member sees it: a poor one is further off. The same question gets the same answer for a day
//   knows_how(c, job, key) does he avoid this mistake: because he is good enough, or because it was made before (KNOW, council.lessons)
//   learn_from(c, job, { ok, key, text, try, what, gold, men, n })   something he did came to its end
//   join_pool(c, { name, sex, face, skill, mood, traits, line, arts })   a stranger who would serve: a prisoner, a leader who gave up
// Nothing here writes when it is only looked at: what somebody can do is worked out from who he is until he sits down.
// council.mem[pid] = { art, xp, rec, log, since, raise, unpaid, warn, turned, due }, council.pool = [person], council.empty = {job: since},
// council.paid = day of the last wages, council.begged = when somebody last asked for a reward
import { n_many } from '../leaf.js';
import { Defs } from '../defs.js';
import { cost_of_age } from '../eras.js';
import { alive, grown, age, sway, tell_of, candidates, person, join, He } from '../people.js';
import { add_ask, ask_player } from '../decide.js';
import { on_event, power_event, council_is, turn_is } from '../slots.js';
import { king } from '../face.js';
import { net_of } from '../power/spies.js';
import { rel } from '../power/relations.js';
import { JOBS8, JOB, mode_of, kingdom_mode, is_open } from './jobs.js';
import { act_failed, tried_well } from './gate.js';

const DAY = Defs.CITY.day,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  low = (s) => (s ? s[0].toLowerCase() + s.slice(1) : s),
  no = (why) => ({ ok: false, why }),
  chest = (c) => (c.places.get(c.play?.seat || 'home') || c.places.get('home')).store,
  coin = (c) => cost_of_age(c.age_of?.('you') || 1);
export const LIST = { log: 8, lessons: 40, mem: 24, pool: 3, due: 12 };
const TAKES_OVER = DAY, // so long a chair you emptied waits for your choice
  XP = 25, // for one result; a bad one teaches double
  BEG = 1800,
  TURNS = 26, // under this mood somebody may listen to a rival
  NET = 40;

// ---------------------------------------------------------------- what somebody can do
const ARTS = ['craft', 'land', 'coin', 'mind', 'wall', 'sword', 'tongue', 'shadow'];
// a post in the city, the kind of a hero: what he is good at
const POST = {
  steward: 'land',
  captain: 'wall',
  reeve: 'land',
  huntsman: 'shadow',
  healer: 'mind',
  builder: 'craft',
  priest: 'tongue',
  brewer: 'tongue',
  smith: 'craft',
  trader: 'coin',
};
const HERO = {
  ysolt: { sword: 8, wall: 8, land: 4, traits: ['brave', 'faithful'] },
  bram: { craft: 8, wall: 6, land: 6, traits: ['careful', 'faithful'] },
  wren: { shadow: 8, mind: 6, tongue: 6, sword: 5, traits: ['clever', 'patient'] },
};
const TRAIT = {
  brave: 'sword',
  careful: 'wall',
  patient: 'mind',
  clever: 'mind',
  kind: 'tongue',
  merry: 'tongue',
  greedy: 'coin',
  hard: 'sword',
  proud: 'tongue',
};
const HOUSE = { war: ['sword', 'wall'], words: ['tongue', 'shadow', 'coin'], works: ['land', 'craft', 'mind'] };
// a number 0..1 out of words: the same words, the same number. For looks, which must never use up chance
export function dice(...words) {
  let h = 2166136261;
  for (const ch of words.join('|')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
const pool = (c) => c.council?.pool || [];
// one shape for people of the city, heroes and strangers
export function one(c, pid) {
  if (!pid) return null;
  const h = c.heroes?.get(pid);
  if (h)
    return h.dead
      ? null
      : {
          id: pid,
          name: h.name,
          sex: h.sex || (pid === 'bram' ? 'm' : 'f'),
          traits: HERO[pid]?.traits || ['brave'],
          hero: h,
          mood: 78,
          person: null,
        };
  const p = c.folk?.get(pid) || pool(c).find((x) => x.id === pid);
  return p && alive(p) && !p.away
    ? { id: pid, name: p.name, sex: p.sex, traits: p.traits, hero: null, mood: p.mood, person: p, fresh: !c.folk.has(pid) }
    : null;
}
export function arts_of(c, o) {
  const m = c.council?.mem?.[o.id];
  if (m?.art) return m.art;
  const p = o.person,
    H = HERO[o.id],
    art = {},
    S = p && c.house2?.skills?.[o.id],
    best = p?.art0 || POST[p?.job] || TRAIT[o.traits.find((t) => TRAIT[t])] || ARTS[Math.floor(dice(o.id, 'best') * ARTS.length)];
  for (const a of ARTS) {
    const less = a === best ? 0 : 1 + Math.floor(dice(o.id, a) * 5);
    art[a] = H ? H[a] || 3 : o.hero ? (a === 'sword' ? 7 : 3) : clamp(Math.round(p.arts?.[a] ?? p.skill - less), 1, 10);
  }
  if (S) for (const k in HOUSE) for (const a of HOUSE[k]) if (S[k]) art[a] = clamp(Math.round(S[k]), 1, 10); // a grown child of the house
  return art;
}
export function skill_rows(c, pid, job) {
  const o = one(c, pid),
    J = JOB[job],
    rows = [];
  if (!o || !J) return rows;
  const put = (text, n) => n && rows.push({ text, n });
  put(
    { craft: 'Craft', land: 'Land', coin: 'Coin', mind: 'Learning', wall: 'Walls', sword: 'War', tongue: 'Words', shadow: 'Secrets' }[J.art],
    arts_of(c, o)[J.art],
  );
  put('Clever', o.traits.includes('clever') ? 1 : 0);
  put('Ill', o.person?.ill ? -2 : 0);
  put('Old', o.person && age(c, o.person) > 62 ? -1 : 0);
  return rows;
}
export function skill_of(c, pid, job) {
  const R = skill_rows(c, pid, job);
  return R.length
    ? clamp(
        R.reduce((n, r) => n + r.n, 0),
        1,
        10,
      )
    : 0;
}
export const effects_of = (s) => ({ wait: clamp(11 - 0.7 * s, 4, 10), waste: Math.max(0, 6 - s) * 0.03, error: (22 - 2 * s) / 100, looks: 3 + s });
export const sits = (c, job) => {
  const s = c.council?.seat?.[job];
  return typeof s === 'string' ? s : '';
};
export const chair_of = (c, pid) => JOBS8.find((j) => sits(c, j.id) === pid)?.id || '';
export const skill_at = (c, job) => skill_of(c, sits(c, job), job);
export function judged(c, job, n, key = '') {
  const pid = sits(c, job);
  if (!pid) return n;
  return n * (1 + effects_of(skill_of(c, pid, job)).error * (2 * dice(pid, job, key, c.day) - 1) * 2);
}

// ---------------------------------------------------------------- mistakes, and who still makes them
// from: with this skill nobody makes it any more. Everybody else makes it until it has happened once; then the council remembers.
export const KNOW = {
  'build:hands': { job: 'build', from: 6, text: 'Build no workplace while nobody is free to work there.' },
  'build:rooms': { job: 'build', from: 5, text: 'Build homes only when there is work for more people.' },
  'gold:mood': { job: 'gold', from: 6, text: 'Look at what a tax does to the mood before raising it.' },
  'gold:sold': { job: 'gold', from: 5, text: 'Keep goods for the builders before selling the rest.' },
  'food:winter': { job: 'food', from: 6, text: 'No big meals before the winter storehouse is full.' },
  'guard:odds': { job: 'guard', from: 6, text: 'Ride out only when we are clearly stronger.' },
  'guard:pay': { job: 'guard', from: 5, text: 'Raise only guards we can pay.' },
  'war:pay': { job: 'war', from: 5, text: 'Raise only soldiers we can pay.' },
  'war:odds': { job: 'war', from: 7, text: 'March only when we are clearly stronger.' },
  'words:ask': { job: 'words', from: 5, text: 'Ask a king only for what he is ready to give.' },
  'spies:odds': { job: 'spies', from: 6, text: 'Send nobody on a mission that will probably fail.' },
};
export const lesson_of = (c, key) => (c.council?.lessons || []).find((l) => l.key === key) || null;
export const knows_how = (c, job, key) => skill_at(c, job) >= (KNOW[key]?.from ?? 0) || !!lesson_of(c, key);
// Three bad ends in a row: he touches only what cannot wait, until something goes well again.
export const shaken = (c, job) => (c.council?.mem?.[sits(c, job)]?.rec.row || 0) <= -3;

// ---------------------------------------------------------------- the record
const rec0 = () => ({ n: 0, good: 0, bad: 0, gold: 0, men: 0, row: 0, best: '', worst: '' });
export function record_of(c, pid) {
  const r = { ...rec0(), ...c.council?.mem?.[pid]?.rec };
  r.text = r.n ? `${r.good} of ${n_many(r.n, 'job')} went well` : 'No result yet';
  return r;
}
export function note(c, job, text, why = '', ok = null) {
  const m = c.council?.mem?.[sits(c, job)];
  if (!m) return;
  m.log.push({ t: Math.round(c.t), text, why, ok });
  if (m.log.length > LIST.log) m.log.shift();
}
export function learn_from(c, job, r) {
  const K = c.council,
    pid = sits(c, job),
    m = K?.mem?.[pid];
  if (!m) return;
  const R = m.rec,
    o = one(c, pid),
    a = JOB[job].art;
  R.n++;
  R[r.ok ? 'good' : 'bad']++;
  R.row = r.ok ? Math.max(0, R.row) + 1 : Math.min(0, R.row) - 1;
  R.gold += Math.round(r.gold || 0);
  R.men += Math.round(r.men || 0);
  if (r.what) R[r.ok ? 'best' : 'worst'] = r.what;
  const l = m.log.findLast((x) => x.text === r.what && x.ok === null);
  if (l) {
    l.ok = r.ok;
    if (!r.ok && r.text) l.why = r.text;
  } else if (r.what) note(c, job, r.what, r.text || '', r.ok);
  if (o?.person) sway(c, o.person, 'work', r.ok ? 'The work goes well' : 'The work goes badly', r.ok ? 1 : -1);
  if (m.art[a] < 10) {
    m.xp[a] = (m.xp[a] || 0) + XP * (r.ok ? 1 : 2);
    if (m.xp[a] >= 100 * m.art[a]) {
      m.xp[a] = 0;
      m.art[a]++;
      c.tell(
        'council',
        `${o?.name || 'Somebody'}, your ${low(JOB[job].title)}, has become better at the work: ${skill_of(c, pid, job)} of 10.`,
        null,
        'good',
        0,
      );
    }
  }
  if (r.ok) {
    if (r.try) tried_well(c, r.try);
    return;
  }
  if (r.try) act_failed(c, r.try, r.text, true);
  if (r.key) {
    const L = (K.lessons ||= []),
      old = L.find((x) => x.key === r.key);
    if (old) {
      old.n++;
      old.t = Math.round(c.t);
    } else {
      L.push({ key: r.key, text: KNOW[r.key]?.text || r.text || '', t: Math.round(c.t), by: o?.name || '', job, n: 1 });
      if (L.length > LIST.lessons) L.shift();
      if (KNOW[r.key]) c.tell('council', `${o?.name || 'Your council'} has learned: ${low(KNOW[r.key].text)}`, null, '', 0);
    }
  }
  if (R.row === -3)
    c.tell(
      'council',
      `Three things in a row went wrong for ${o?.name}, your ${low(JOB[job].title)}. ${He(o)} now does only what cannot wait. You can put somebody else there.`,
      null,
      'warn',
      1,
    );
}

// ---------------------------------------------------------------- who could sit there
const busy = (c, pid) => !!chair_of(c, pid);
function free(c) {
  const L = [];
  for (const p of c.folk?.values() || []) if (alive(p) && grown(c, p) && !p.away && p.id !== c.house?.ruler && !p.turned_away) L.push(p.id);
  for (const h of c.heroes?.values() || []) if (!h.dead) L.push(h.id);
  for (const p of pool(c)) L.push(p.id);
  return L.filter((id) => !busy(c, id))
    .map((id) => one(c, id))
    .filter(Boolean);
}
const fit = (c, o, job) => skill_of(c, o.id, job) + (o.mood - 50) / 25 - (o.fresh ? 0.3 : 0),
  first = (f) => (a, b) => f(b) - f(a) || (a.id < b.id ? -1 : 1);
// the best one, a loyal one, and one who is great at something, with a flaw
export function choices_of(c, job) {
  if (!JOB[job]) return [];
  const L = free(c).sort(first((o) => fit(c, o, job))),
    out = [];
  const take = (o, line) => {
    if (!o || out.length > 2) return;
    out.push({ ...view(c, o, job), line });
    L.splice(L.indexOf(o), 1);
  };
  take(L[0], 'The best you have for this.');
  take([...L].filter((o) => o.person && skill_of(c, o.id, job) > 2).sort(first((o) => o.mood))[0], 'Loyal, and glad to be asked.');
  const top = (o) => Math.max(...Object.values(arts_of(c, o)));
  const odd = [...L].sort(first((o) => top(o) + skill_of(c, o.id, job) / 5))[0];
  take(odd, odd && skill_of(c, odd.id, job) < top(odd) - 1 ? 'Very good at something else.' : 'Good, and knows it.');
  return out;
}
export const loyal_word = (n) => (n >= 70 ? 'Loyal to the bone' : n >= 48 ? 'Loyal' : n >= 32 ? 'Doubts you' : 'Close to leaving');
// A small kingdom pays small wages: the full price only from RICH people on. Else three members would eat all the gold of the first city.
const RICH = 300,
  size = (c) => clamp(c._list().reduce((n, q) => n + (q.owner === 'you' && q.kind !== 'site' ? q.people : 0), 0) / RICH, 0.1, 1);
export const pay_of = (c, pid, job) =>
  Math.max(1, Math.round((4 + 2 * skill_of(c, pid, job)) * coin(c) * size(c) * (1 + 0.25 * (c.council?.mem?.[pid]?.raise || 0))));
export const talk_cost = (c) => Math.round(30 * coin(c));
// what all who work cost in a day: [{job, name, n}]
export const wages_of = (c) =>
  JOBS8.filter((j) => sits(c, j.id) && works(c, j.id)).map((j) => ({
    job: j.id,
    name: one(c, sits(c, j.id))?.name || '',
    n: pay_of(c, sits(c, j.id), j.id),
  }));
function view(c, o, job) {
  const s = skill_of(c, o.id, job);
  return {
    id: o.id,
    job,
    name: o.name,
    sex: o.sex,
    hero: !!o.hero,
    person: o.person,
    fresh: !!o.fresh,
    skill: s,
    skill_rows: skill_rows(c, o.id, job),
    arts: { ...arts_of(c, o) },
    traits: o.traits,
    mood: Math.round(o.mood),
    loyal: loyal_word(o.mood),
    pay: pay_of(c, o.id, job),
    effects: effects_of(s),
    words: effect_words(s),
  };
}
export function effect_words(s) {
  const e = effects_of(s);
  return [
    `Does something every ${Math.round(e.wait)} seconds at most.`,
    e.waste ? `Wastes ${Math.round(e.waste * 100)}% of what is spent.` : 'Wastes nothing.',
    `Guesses are up to ${Math.round(e.error * 200)}% off.`,
    s < 5 ? 'Still makes beginners’ mistakes.' : s < 7 ? 'Makes few mistakes.' : 'Makes hardly any mistakes.',
  ];
}
// what somebody needs badly and cannot get (think.js)
const lack_of = (c, W) => (W?.lack?.until > c.t ? W.lack.why : '');
export function member_of(c, job) {
  const o = one(c, sits(c, job)),
    m = o && c.council.mem?.[o.id];
  if (!o || !m) return null;
  const W = c.council.work?.[job],
    lack = lack_of(c, W);
  return {
    ...view(c, o, job),
    title: JOB[job].title,
    record: record_of(c, o.id),
    log: [...m.log].reverse(),
    lessons: (c.council.lessons || []).filter((l) => l.job === job).map((l) => ({ text: l.text, by: l.by, n: l.n })),
    now: lack || (W?.now && c.t - W.now.t < DAY / 2 ? W.now.text : W?.need || 'Nothing to do just now.'),
    waits: lack || W?.need || '',
    lack_at: lack ? W.lack.place : '',
    shaken: shaken(c, job),
    warn: m.warn ? SIGNS[Math.min(m.warn, 2) - 1] : '',
    talk: talk_cost(c),
  };
}

// for the list of problems: who is on it, and what he waits for. The shape of status() in council_goals.js
const ON = { food: 'food', build: 'build', gold: 'goods', guard: 'soldiers', war: 'soldiers' };
export function members_status(c) {
  return JOBS8.filter((j) => sits(c, j.id) && works(c, j.id)).map((j) => {
    const W = c.council.work?.[j.id];
    return {
      office: j.id,
      name: one(c, sits(c, j.id))?.name || '',
      topic: ON[j.id] || j.id,
      place: '',
      doing: W?.now && c.t - W.now.t < DAY / 2 ? W.now.text + '.' : '',
      blocked: lack_of(c, W) || W?.need || '',
      eta: null,
      goal: 0,
    };
  });
}

// ---------------------------------------------------------------- sitting down, and going
// does his row, anywhere, say more than "I do it"?
export function works(c, job) {
  if (kingdom_mode(c, job) !== 'me') return true;
  for (const p in c.council?.city || {}) if (mode_of(c, job, p) !== 'me') return true;
  return false;
}
export function seat_member(c, job, pid) {
  const K = c.council,
    o = one(c, pid);
  if (!K || !JOB[job] || !o) return false;
  if (o.fresh) {
    K.pool = pool(c).filter((p) => p.id !== pid);
    delete o.person.keep;
    o.person.story ||= [];
    join(c, o.person);
  }
  const was = chair_of(c, pid);
  if (was) unseat(c, was);
  const M = (K.mem ||= {}),
    m = (M[pid] ||= { art: { ...arts_of(c, o) }, xp: {}, rec: rec0(), log: [], raise: 0, unpaid: 0, warn: 0, turned: 0, due: [] });
  m.since = Math.round(c.t);
  m.warn = 0;
  K.seat[job] = pid;
  delete K.empty?.[job];
  delete K.work?.[job];
  if (o.person) sway(c, o.person, 'council', 'You trusted them with an office', 14);
  const old = Object.keys(M).filter((id) => !busy(c, id));
  while (Object.keys(M).length > LIST.mem && old.length) delete M[old.shift()];
  return true;
}
function unseat(c, job) {
  const K = c.council,
    m = K.mem?.[sits(c, job)];
  if (m) {
    m.due = m.due.filter((d) => d.job !== job);
    m.warn = 0;
  }
  delete K.seat[job];
  delete K.work?.[job];
}
// You take the office away. He says so in the tavern.
export function fire(c, job) {
  const pid = sits(c, job),
    o = one(c, pid);
  if (!pid) return false;
  unseat(c, job);
  (c.council.empty ||= {})[job] = Math.round(c.t);
  if (o?.person) {
    sway(c, o.person, '!council', 'You took the office away', -25);
    tell_of(c, o.person, `Was your ${low(JOB[job].title)}, until you had enough.`);
    c.tell('people', `${o.name} tells the whole tavern why you are wrong.`, null, '', 0);
  }
  return true;
}
// Once a second: chairs whose row is ticked are filled, those of the dead are emptied. At most one a second.
export function chairs_step(c) {
  const K = c.council;
  for (const { id: job, title } of JOBS8) {
    const pid = sits(c, job);
    if (K.seat[job] !== undefined && !pid) delete K.seat[job]; // a chair of the old council
    if (pid && !one(c, pid)) {
      const p = c.folk.get(pid) || c.heroes.get(pid);
      unseat(c, job);
      c.tell('council', `${p?.name || `Your ${low(title)}`} can no longer serve as your ${low(title)}.`, null, 'warn', 1);
      return true;
    }
    if (pid || !is_open(c, job) || !works(c, job) || c.t - (K.empty?.[job] ?? -1e9) < TAKES_OVER) continue;
    const L = free(c).sort(first((o) => fit(c, o, job)));
    if ((!L.length || skill_of(c, L[0].id, job) < 4) && strangers(c, job)) return true; // next second they are among those to choose from
    if (!L.length) continue;
    seat_member(c, job, L[0].id);
    c.tell('council', `${L[0].name} is now your ${low(title)}: skill ${skill_of(c, L[0].id, job)} of 10. You can choose somebody else.`, null, '', 1);
    return true;
  }
  return false;
}
// everybody sits down at once, on every open row without somebody
export function seat_all(c) {
  for (const { id: job } of JOBS8) {
    if (sits(c, job) || !is_open(c, job)) continue;
    const L = free(c).sort(first((o) => fit(c, o, job)));
    if (L.length) seat_member(c, job, L[0].id);
  }
}
// people from outside who would do it, when there is nobody good at home
function strangers(c, job) {
  const K = c.council;
  if (!c.house || pool(c).some((p) => p.art0 === JOB[job].art) || pool(c).filter((p) => p.keep).length >= LIST.pool) return false;
  const L = candidates(c, 'steward').slice(0, 2);
  for (const p of L) p.art0 = JOB[job].art;
  K.pool = crowd([...pool(c), ...L]);
  return L.length > 0;
}
function crowd(L) {
  while (L.length > LIST.pool)
    L.splice(
      Math.max(
        0,
        L.findIndex((p) => !p.keep),
      ),
      1,
    );
  return L;
}
export function king_face(c, l) {
  const K = king(l.id, c.age_of(l.id));
  return { king: l.id, sex: l.leader.sex || K.sex, age: K.age, face: l.leader.face?.n ? l.leader.face : K.face, job: K.job };
}
export function join_pool(c, x) {
  const K = c.council;
  if (!K || !c.house) return '';
  const p = person(c, { name: x.name, sex: x.sex, face: x.face, skill: x.skill ?? 7, traits: x.traits, age: x.age });
  p.mood = x.mood ?? p.mood;
  if (x.mood !== undefined) p.feels.past = { text: 'Has not forgotten who you are', n: x.mood - 50 };
  if (x.arts) p.arts = x.arts;
  if (x.art) p.art0 = x.art;
  if (x.as) p.as = x.as; // he was a king: the same face at your table (ui/pics.js)
  p.line = x.line || '';
  p.keep = 1; // hired strangers make room for these
  K.pool = crowd([...pool(c), p]);
  return p.id;
}

// ---------------------------------------------------------------- once a day: wages, moods, and who is tempted
const SIGNS = ['The reports come late, and some pages are missing.', 'New clothes, and nobody knows who paid for them.'];
const tempter = (c) => {
  let best = '',
    n = NET - 0.001;
  for (const l of c.lords.values())
    if (l.alive && rel(c, 'you', l.id).met && net_of(c, l.id, 'you') > n) {
      n = net_of(c, l.id, 'you');
      best = l.id;
    }
  return best;
};
export function members_day(c) {
  const K = c.council,
    S = chest(c),
    age_now = c.age_of?.('you') || 1,
    foe = tempter(c);
  let gone = false; // one a day
  for (const { id: job, title } of JOBS8) {
    const pid = sits(c, job),
      m = K.mem?.[pid],
      o = pid && one(c, pid);
    if (!o || !m || !works(c, job)) continue;
    if (c.t - m.since < DAY / 2) continue; // came today
    const n = pay_of(c, pid, job);
    if (S.gold >= n) {
      S.gold -= n;
      m.rec.gold -= n;
      m.unpaid = 0;
    } else if (++m.unpaid >= 2 && o.person) {
      sway(c, o.person, 'wage', 'You owe them their pay', -10);
      if (m.unpaid === 2) c.tell('council', `${o.name}, your ${low(title)}, has not been paid for two days.`, null, 'warn', 1);
    }
    if (!o.person) continue;
    if (o.person.mood < TURNS && foe && m.turned !== age_now) {
      if (m.warn >= 2) {
        if (!gone) turn(c, job, o, m, foe, age_now);
        gone = true;
        continue;
      }
      m.warn++;
      c.tell('council', `${o.name}, your ${low(title)}: ${low(SIGNS[m.warn - 1])}`, null, 'warn', 2);
    } else m.warn = 0;
  }
}
// He goes over to a rival. Two signs came before, and you could have paid, talked, or dismissed him.
function turn(c, job, o, m, foe, now) {
  const K = c.council,
    S = chest(c),
    home = c.places.get(c.play?.seat || 'home') || c.places.get('home'),
    who = c.who(foe),
    how = job === 'guard' || job === 'war' ? 'gate' : dice(o.id, 'turn', c.day) < 0.5 ? 'plans' : 'gold';
  m.turned = now;
  let text;
  if (how === 'gate') {
    if (c.spies) (c.spies.gates ||= []).push({ of: foe, place: home.id, until: c.t + 12 * DAY });
    text = `He has shown ${who} how to open a gate of ${home.name}. Watch it for 12 days.`;
  } else if (how === 'plans') text = `${who} now knows how many soldiers stand in ${home.name}.`;
  else {
    const n = Math.floor(S.gold * 0.15);
    S.gold -= n;
    text = `${n} gold is gone too.`;
  }
  if (o.sex === 'f') text = text.replace(/^He /, 'She ');
  unseat(c, job);
  (K.empty ||= {})[job] = Math.round(c.t);
  const p = o.person;
  if (p.job && c.house.posts[p.job] === p.id) c.house.posts[p.job] = 0;
  p.job = '';
  p.gone = { day: c.day, how: 'betrayed', to: foe };
  c.tell('betray', `${o.name}, your ${low(JOB[job].title)}, has gone over to ${who}. ${text}`, home.p, 'bad', 3);
  power_event(c, { kind: 'member_left', by: foe, to: 'you', place: home.id, x: { who: o.id, job, how } });
}

// ---------------------------------------------------------------- ten good things in a row: somebody asks for a reward
add_ask('member', {
  never: true,
  gone: (c, q) => sits(c, q.x.job) !== q.x.who,
  late() {}, // no answer is no insult
  answer(c, q, o) {
    const x = one(c, q.x.who);
    if (!x?.person) return;
    if (o.id === 'yes') sway(c, x.person, 'gift', 'You paid well for good work', 18);
    else sway(c, x.person, 'refused', 'You refused a reward', -8);
  },
});
export function beg_step(c) {
  const K = c.council;
  if (c.t - (K.begged ?? 0) < BEG) return;
  let best = null;
  for (const { id: job } of JOBS8) {
    const m = K.mem?.[sits(c, job)];
    if (m && m.rec.row >= 10 && one(c, sits(c, job))?.person && (!best || m.rec.row > best.m.rec.row)) best = { job, m };
  }
  if (!best) return;
  const o = one(c, sits(c, best.job)),
    n = talk_cost(c) * 2;
  const id = ask_player(c, {
    kind: 'member',
    key: 'member:reward',
    who: o.id,
    text: `${best.m.rec.row} things in a row went well for ${o.name}, your ${low(JOB[best.job].title)}. ${He(o)} asks for a reward.`,
    x: { who: o.id, job: best.job },
    options: [
      { id: 'yes', text: `Give ${n} gold`, help: `${He(o)} will not forget it.`, cost: { gold: n } },
      { id: 'no', text: 'Not now', help: `${He(o)} likes you a little less.` },
    ],
  });
  if (!id) return;
  K.begged = Math.round(c.t);
  best.m.rec.row = 0;
}

// ---------------------------------------------------------------- what happens in the world and says something about them
on_event('council', (c, e) => {
  const K = c.council;
  if (!K) return;
  if (e.kind === 'age' && e.by === 'you' && K.lessons)
    K.lessons = K.lessons.sort((a, b) => b.n - a.n || b.t - a.t).slice(0, Math.ceil(K.lessons.length / 2)); // those who come after know half of it
  if (e.kind === 'yielded' && e.to === 'you' && e.x?.pick === 'spare') {
    // a king you let live may serve you: good at war, and he has not forgotten (wars.js)
    const l = c.lords.get(e.by);
    if (l)
      join_pool(c, {
        name: l.name,
        sex: l.leader?.sex || l.sex,
        ...(l.leader && { as: king_face(c, l) }),
        skill: l.skill,
        mood: l.loyal,
        traits: ['proud', 'brave'],
        art: 'sword',
        age: 45,
        line: 'Ruled a kingdom, until you took it.',
      });
  }
  if (e.kind === 'spy_done' && e.by === 'you' && works(c, 'spies')) learn_from(c, 'spies', { ok: true, what: 'A mission went well' });
  if (e.kind === 'spy_caught' && e.by === 'you' && works(c, 'spies'))
    learn_from(c, 'spies', { ok: false, key: 'spies:odds', what: 'A spy was caught', text: 'The spy was caught.' });
  if (e.kind === 'taken' && e.to === 'you' && e.by !== 'you' && mode_of(c, 'guard', e.place) === 'do')
    learn_from(c, 'guard', { ok: false, what: `Lost ${c.places.get(e.place)?.name}`, text: 'The enemy was stronger than the guards.' });
});

// ---------------------------------------------------------------- orders
export const MEMBERS_ops = {
  weight: { member: 2 },
  member(c, cmd, by) {
    if (by !== 'you') return no('This is your council.');
    const K = c.council,
      J = Object.hasOwn(JOB, cmd.job ?? '') ? JOB[cmd.job] : JOB[chair_of(c, cmd.who)];
    if (!K || !c.full) return no('There is no council yet.');
    if (!J) return no('Which job?');
    const pid = sits(c, J.id),
      o = one(c, pid),
      m = K.mem?.[pid],
      T = low(J.title);
    if (cmd.what === 'seat') {
      const x = one(c, cmd.who);
      if (!is_open(c, J.id)) return no(`${J.name} comes on the council page when it first matters.`);
      if (!x) return no('Choose somebody.');
      if (cmd.who === pid) return no(`${x.name} sits there already.`);
      if (cmd.who === c.house?.ruler) return no('You rule. Somebody else must do this.');
      if (x.person && !grown(c, x.person)) return no(`${x.name} is too young.`);
      const was = chair_of(c, cmd.who);
      return {
        ok: true,
        why: was ? `Then nobody is your ${low(JOB[was].title)}.` : '',
        act: () => {
          if (o?.person) sway(c, o.person, 'council', 'You took the office away', -10);
          if (pid) unseat(c, J.id);
          if (was) (K.empty ||= {})[was] = Math.round(c.t);
          seat_member(c, J.id, cmd.who);
          c.tell('council', `${x.name} is now your ${T}.`, null, 'good', 0);
        },
      };
    }
    if (!o || !m) return no(`You have no ${T}.`);
    if (cmd.what === 'dismiss')
      return {
        ok: true,
        why: `${o.name} will not like it. Choose somebody within a day, or the best one left takes the chair.`,
        act: () => void fire(c, J.id),
      };
    if (cmd.what === 'talk' || cmd.what === 'pay') {
      const gold = cmd.what === 'talk' ? talk_cost(c) : 0;
      if (!o.person) return no(`${o.name} needs no kind words.`);
      if (cmd.what === 'talk' && c.t - (m.talked ?? -DAY) < DAY) return no('You already talked today. Try again tomorrow.');
      if (cmd.what === 'pay' && m.raise >= 3) return no(`${o.name} earns enough.`);
      if (chest(c).gold < gold) return no(`That takes ${gold} gold.`);
      return {
        ok: true,
        cost: gold ? { gold } : {},
        why: gold ? '' : `${o.name} gets 25% more pay from now on.`,
        act: () => {
          chest(c).gold -= gold;
          if (cmd.what === 'talk') {
            m.talked = Math.round(c.t);
            sway(c, o.person, 'talk', 'You took the time to talk', 12);
          } else {
            m.raise++;
            sway(c, o.person, 'raise', 'You raised the pay', 18);
          }
          c.tell('people', `${o.name} thinks better of you: ${low(loyal_word(o.person.mood))}.`, null, '', 0);
        },
      };
    }
    return no('Choose, dismiss, talk to or pay somebody.');
  },
};
turn_is({ arts_of, join_pool, note, one, record_of, seat_member, sits }); // for power/turn.js
council_is({ seat_all, status: members_status, title: (job) => JOB[job]?.title || '', order: (c, cmd, by) => MEMBERS_ops.member(c, cmd, by) });
