// Questions for the player. They wait as lines in the Now strip and never open by themselves. docs/FULL.md 4.3, 4.7, 8.4; docs/full/play.md 6.3.
//   ask_player(c, { kind, text, options, who, lord, p, size: 1|2|3, ttl, x, never })  -> id, or 0 = not now, try again later
//       options: 2 or 3 of { id, text, help, cost, cmd, say }. The last one is the careful one: it happens when a letter that was seen is not answered.
//       cmd: an order that is run when this is chosen; it takes its own price, so cost beside it is only for showing.
//   add_ask(kind, { answer(c, q, o), late(c, q), gone(c, q), never })   what an answer does; silence, if that is something else than the last option;
//       true when the reason is gone; no standing answer for this kind
//   now_list(c)       the open decisions, biggest first, at most 3
//   cannot(c, q, o)   why this answer cannot be given now, or ''
// A letter lives on the player's clock, from the moment the page has shown it ({do:'mark', k:'ask:<id>'}). Never shown: it goes without a trace.
import { on_slot, pc } from './slots.js';
import { may_ask, hour_free, beat, in_fight } from './pace.js';
import { seat, purse as gold_of } from './seat.js';
import { small_matter } from './council/props.js';
// Nothing else is imported on purpose: many files ask while they are being loaded.

const OPEN = 3, // letters in the strip
  WAIT = 6, // and behind it
  TTL = 240,
  UNSEEN = 900, // after so long nobody is going to look at it any more
  AIR = 15, // between an answer and the next letter that waits
  THRICE = 3;

// var: other files may call these while this one is still being loaded
var kinds, hands;
// { settle } from lords.js: answers of questions the old way; { story_step } from goals.js
export function hand_in(fns) {
  hands = { ...hands, ...fns };
}
function known() {
  return (kinds ||= new Map());
}
export function add_ask(kind, how = {}) {
  if (known().has(kind)) throw new Error(`add_ask: ${kind} is there already`);
  kinds.set(kind, how);
}

export const ask_kinds = () => [...known()]; // for tests: [kind, how]

// ---------------------------------------------------------------- standing answers
// What a letter is about: the same key means the same question again.
export const ask_key = (q) => q.key || (typeof q.x?.kind === 'string' ? `${q.kind}:${q.x.kind}` : q.kind);
const NEVER = ['war', 'peace', 'join_war', 'ally', 'defend', 'marriage', 'league', 'leave_league', 'heir', 'bet', 'oath', 'tale'];
const may_always = (q) => {
  const x = q.x || {};
  return !(
    q.never ||
    (q.size || 1) > 2 ||
    known().get(q.kind)?.never ||
    NEVER.includes(q.kind) ||
    NEVER.includes(x.kind) ||
    x.place ||
    x.give?.place ||
    x.want?.place
  );
};
const count = (c, q, o) => {
  if (!may_always(q)) return;
  const S = c.play.same,
    key = ask_key(q),
    n = S[key]?.[0] === o.id ? S[key][1] + 1 : 1;
  delete S[key]; // the newest stands last
  S[key] = [o.id, n];
  for (const k of Object.keys(S).slice(0, -40)) delete S[k];
};

// ---------------------------------------------------------------- asking
const store = (c) => gold_of(c),
  poor = (c, cost) => Object.keys(cost || {}).find((k) => !((purse(c, k)[k] || 0) >= cost[k]));
// where a good lies: food, wood, stone, iron and gold in the store of your seat (in exile in your own purse), key goods (oil, steel ...) in the vault
export const purse = (c, k) => (k in store(c) || !c.vault ? store(c) : (c.vault.keys ||= {}));
export function cannot(c, q, o) {
  if (!o.cmd) return '';
  const r = c.preview({ ...o.cmd, hand: 'answer' });
  return r.ok ? '' : r.why || 'That cannot be done now.';
}
export const silent = (q) => q.options.findLast((o) => !o.cost && !o.cmd) || q.options.at(-1);

// q.holds 1: somebody stands still until you answer. It goes before the rest between letters, not before the number in an hour: until then he waits, and a line has said so.
// q.holds 2: they stand before the walls. It needs only a free place.
const place_free = (c) => c.asks.length < OPEN && !in_fight(c);
export const can_hold = (c, holds = 1, size = 2) => !!c.play && place_free(c) && (holds > 1 || hour_free(c, size));
export function ask_player(c, q) {
  const P = c.play;
  if (!P || c.over === 'lost') return 0;
  if (!q.text || !q.options?.length) throw new Error(`ask_player: ${q.kind} has no words or no answers`);
  q = { lord: '', who: '', size: 1, ttl: TTL, ...q, key: ask_key(q), door: 1 };
  const always = may_always(q) && q.options.find((o) => o.id === c.council?.always?.[q.key]);
  if (always && !poor(c, always.cost) && !cannot(c, q, always)) {
    q.id = c.next++;
    if (!always.cmd) for (const k in always.cost || {}) purse(c, k)[k] -= always.cost[k];
    c.tell('council', `${line(q.text)} As always: ${stop(always.text)}`, q.p || null, '', 1);
    does(c, q, always);
    return q.id;
  }
  // the opening keeps its own time; a crisis never waits behind other letters, the next line already says that it waits; nor does a king in chains in your hall
  const now = q.kind === 'crisis' || q.kind === 'stars' || q.kind === 'nemesis_end' || (((P.open?.on && q.kind.startsWith('open_')) || may_ask(c, q.key, q.size)) && c.asks.length < OPEN) || (!!q.holds && can_hold(c, q.holds, q.size));
  if (!now && q.size < 3) return 0; // whoever asks tries again; only what cannot be asked twice waits here
  if (!now && P.wait.length >= WAIT && !q.urgent) return 0; // urgent: whoever asks takes it out of the line at once (nuke.js)
  q.id = c.next++;
  q.at = pc(c);
  if (now) put(c, q);
  else P.wait.push(q);
  return q.id;
}
function put(c, q) {
  q.at = c.play.asked = pc(c);
  q.until = c.t + q.ttl;
  c.asks.push(q);
  c.tell('ask', q.text, q.p || seat(c).p, 'ask');
  beat(c, 'ask', q);
}

// ---------------------------------------------------------------- answering
// lords.js calls this for every answer, after the price is paid. true = it was asked here and all is done.
export function answered(c, q, o) {
  if (!c.play) return false;
  delete c.play.shown['ask:' + q.id];
  c.play.asked = pc(c);
  if (!q.door) return false;
  count(c, q, o);
  hands.written?.(c, q, o); // the book of ship.js
  does(c, q, o);
  return true;
}
function does(c, q, o) {
  if (o.cmd) {
    const r = c.do({ ...o.cmd, hand: 'answer' });
    if (!r.ok) c.tell('ask', `Nothing came of it. ${r.why}`, q.p || null, 'bad', 1);
  }
  known().get(q.kind)?.answer?.(c, q, o);
  if (o.say && !q.tale) c.tell('tale', o.say, q.p || null);
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1),
  stop = (s) => s + (/[.!?]"?$/.test(s) ? '' : '.');
function drop(c, q) {
  c.asks.splice(c.asks.indexOf(q), 1);
  delete c.play.shown['ask:' + q.id];
}
function too_late(c, q) {
  drop(c, q);
  c.play.asked = pc(c);
  const how = known().get(q.kind),
    from = c.lords.get(q.lord);
  if (how?.late) {
    c.tell('ask', `${from ? `The letter from ${from.name}` : 'A question'} was left without an answer.`, q.p || null, '', 1);
    return void how.late(c, q);
  }
  const o = silent(q);
  c.tell('ask', `You gave no answer. ${stop(o.text)}`, q.p || null, '', 1);
  if (q.door) does(c, q, o);
  else hands.settle(c, q, o, from, seat(c));
}
function gone(c, q) {
  if (q.lord && !q.fallen && !c.lords.get(q.lord)?.alive) return true; // fallen: he has no land left and still speaks
  const p = q.who && c.folk?.get(q.who);
  return !!(p && (p.dead || p.gone)) || !!known().get(q.kind)?.gone?.(c, q);
}
// Nobody has time for letters while he leads or watches a fight.
const fighting = (c) => c.fights.some((f) => f.owner.includes('you') && f.how && f.how !== 'leave');

export function decide_step(c, dt) {
  const P = c.play,
    now = pc(c),
    tempo = P.beat.tempo || 1,
    busy = fighting(c);
  for (const q of [...c.asks]) {
    // old files still put their questions here themselves
    q.ttl ||= TTL;
    q.at ??= now;
    q.key ||= ask_key(q);
    q.size ||= 1;
    const k = 'ask:' + q.id;
    if (gone(c, q)) drop(c, q);
    else if (P.shown[k] === undefined) {
      q.until = c.t + q.ttl * tempo;
      if (now - q.at > UNSEEN) drop(c, q);
    } else {
      if (busy) P.shown[k] += dt / tempo;
      const left = P.shown[k] + q.ttl - now;
      q.until = c.t + Math.max(0, left) * tempo;
      if (left <= 0) too_late(c, q);
    }
  }
  for (const k in P.shown) if (k.startsWith('ask:') && !c.asks.some((q) => 'ask:' + q.id === k)) delete P.shown[k];
  if (P.wait.length) P.wait = P.wait.filter((q) => !gone(c, q) && now - q.at <= UNSEEN);
  if (P.wait.length && c.asks.length < OPEN && now - P.asked >= AIR && !busy && hour_free(c, P.wait[0].size)) put(c, P.wait.shift());
  hands.story_step(c);
}
on_slot('decide_step', decide_step);

// ---------------------------------------------------------------- what is open
// The first sentences that fit on one line of the strip; the whole letter opens on a click.
const LINE = 110;
function line(text) {
  if (text.length <= LINE) return text;
  const S = text.match(/[^.!?]+[.!?]+["']?\s*/g) || [text];
  let out = '';
  for (const s of S) {
    if ((out + s).trim().length > LINE) break;
    out += s;
  }
  return out.trim() || text.slice(0, text.lastIndexOf(' ', LINE - 3)) + '...';
}
// { key, kind, text, size, ends, p } and ask, prop or op: the id. ends = on the player's clock, 0 = its time does not run yet.
// A letter also says what silence means (silent) and, after the same answer three times, which one may stand for good (always: id of the answer).
export function now_list(c, most = OPEN) {
  if (!c.play) return [];
  const out = [],
    now = pc(c),
    tempo = c.play.beat.tempo || 1,
    until = (t) => (t ? now + Math.max(0, t - c.t) / tempo : 0);
  for (const q of c.asks) {
    const seen = c.play.shown['ask:' + q.id],
      S = c.play.same[ask_key(q)];
    out.push({
      key: 'ask:' + q.id,
      kind: q.kind,
      text: line(q.text),
      size: q.size || 1,
      ends: seen === undefined ? 0 : seen + (q.ttl || TTL),
      p: q.p || null,
      ask: q.id,
      silent: known().get(q.kind)?.late ? 'If you say nothing, the letter goes unanswered.' : `If you say nothing: ${stop(silent(q).text)}`,
      always: S?.[1] >= THRICE && may_always(q) && q.options.some((o) => o.id === S[0]) ? S[0] : '',
    });
  }
  for (const r of (c.council?.props || []).filter((p) => !small_matter(c, p)))
    out.push({ key: 'prop:' + r.id, kind: 'prop', text: line(r.text || ''), size: r.size || 1, ends: r.until || 0, p: r.p || null, prop: r.id });
  for (const o of c.ops?.values() || [])
    if (o.by === 'you' && o.stage === 'choose' && !o.result && !o.answer) {
      // an attack that is over, or has its answer, asks nothing
      const said = o.stages?.find((s) => s.id === 'choose')?.text,
        text = (said !== 'Waiting for your word' && said) || `Your men stand before ${c.places.get(o.to)?.name || 'the walls'}. What now?`;
      out.push({ key: 'op:' + o.id, kind: 'op', text: line(cap(text)), size: 2, ends: until(o.until), p: c.places.get(o.to)?.p || null, op: o.id });
    }
  return out.sort((a, b) => b.size - a.size || (a.ends || 1e9) - (b.ends || 1e9)).slice(0, most);
}
