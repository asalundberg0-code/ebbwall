// The bar of a fight in the full game, on land and at sea alike (docs/full/war.md 7 and 8). class FightHud stands where GroupBar (orders.js) stands in the old campaign:
//   set(f | null) · frame() · fightKey(k) · heard(e, f) -> true when its words were said here · aimed(m) a click for a blow that falls on a place · el
// What is on the screen, and never more than one thing to decide:
//   top      who is winning: a rope between the two sides, how many stand, and the one reason that counts most now
//   below it one line at a time of what just happened (talk)
//   bottom   the four powers, the best one glows. While the general asks, his question stands under the top line, the picture goes slowly, and everything can still be pressed.
//   left     who leads; when you lead your groups, those you took have a gold rim. Orders come up only for the groups you chose.
// Nothing in here changes a rule: everything goes through b.order, k.tell and c.do({do:'fight'}).
// balance, words_of, why_now and talk need no page: tests read them.
import { old_words } from '../sim/leaf.js';
import { h, btn, ic, fill } from './dom.js';
import { icon, crest } from './icons.js';
import { PIC, many } from './opt.js';
import { row_of } from '../sim/units.js';
import { ship_row } from '../sim/sea.js';
import { hero_button, duel_button, DEEDS } from '../sim/leaders.js';
import { kingdom_of } from '../sim/power/kingdoms.js';
import { saveSettings } from '../app/session.js';
import { boon_fight } from '../sim/boon.js';
import { FIGHT } from '../sim/ranged.js';
import { fight_odds } from '../sim/hold_odds.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  cap = (t) => t && t[0].toUpperCase() + t.slice(1),
  many_ = (w, n) => `${n} ${w}${n === 1 ? '' : 's'}`,
  stands = (g) => g.alive > 0 && !g.quit && g.state !== 'rout';

// ---------------------------------------------------------------- who is winning, and why
// Measured with test/fight_play.mjs rules: how often the word at half time names the winner.
export const ROPE = { steep: 2.6, back: 0.33 };
// The same for a storm, fitted to 140 storms played to the end: k for the strength of both, wall while there is no way in, none more when they have nothing left to
// open one with (then they go home), clock as the hour nears at which a storm ends, lost for the men they have lost (whoever loses many goes home).
export const STORM = { k: 2, open: -0.34, wall: 1.76, none: 0.71, clock: [120, 0.52], lost: 2.2 };
const strength = (b, s) => {
  if (b.sea) return b._worth(s);
  let v = 0;
  for (const g of b.groups) if (g.side === s && stands(g)) v += (b.minds[s]?.power?.([g]) ?? g.alive * 10) * (g.state === 'back' ? ROPE.back : 1);
  return v;
};
// Read only: script.breached() would write into the fight, and then what one looks at would change how it goes.
const hole = (b) => (b.broke || []).some((q) => !q.roof && ['wall', 'gate'].includes(b.w?.pieces.get(q.id)?.kind));
export const walls_hold = (b) => !!b.home && !b.sea && !b.bare && !b.open_ && !b.minds[0]?.script?.opened && !b.minds[1]?.script?.opened;
// Whether they still have something that brings them in: a ladder, a ram, a tower, a stone thrower at work, a tunnel.
const tools = (b) =>
  b.engines.some((e) => e.state !== 'dead' && !e.spent && (['ladder', 'ram', 'tower'].includes(e.kind) || (e.kind === 'thrower' && e.state === 'work'))) || b.plan_waits?.() === 'mine';
// How well a castle holds: 0 is even, more is good for those inside. v: the strength of both.
const inside = (b, v) => {
  let n = 0,
    left = 0;
  for (const g of b.groups)
    if (g.side === 1) {
      n += g.n0 || g.start || g.alive;
      if (stands(g)) left += g.alive;
    }
  const late = Math.max(0, (b.t - STORM.clock[0]) / (FIGHT.storm.end - STORM.clock[0])),
    shut = !walls_hold(b) ? 0 : STORM.wall + (tools(b) ? STORM.clock[1] * late * late : STORM.none);
  return STORM.k * Math.log(v[0] / v[1]) + STORM.open + shut + STORM.lost * Math.log(Math.max(1, n) / Math.max(1, Math.min(n, left)));
};
// 0 to 1: how it stands for side s. Not a promise: what each side can still do now, walls counted while they hold.
export function balance(b, s = b.you) {
  if (b.over !== '') return b.over === s ? 1 : 0;
  const v = [strength(b, 0), strength(b, 1)];
  if (!v[s]) return 0;
  if (!v[1 - s]) return 1;
  if (b.hot && b.home && !b.sea) {
    const p = 1 / (1 + Math.exp(-inside(b, v)));
    return s === 0 ? p : 1 - p;
  }
  return 1 / (1 + (v[1 - s] / v[s]) ** ROPE.steep);
}
export const words_of = (p) =>
  p >= 0.8
    ? 'You are winning'
    : p >= 0.6
      ? 'You have the upper hand'
      : p > 0.4
        ? 'It hangs in the balance'
        : p > 0.2
          ? 'They have the upper hand'
          : 'You are losing';
// before the first blow nobody is winning or losing
export const met = (b) => b.over !== '' || (b.sea ? (b.report().why || []).length > 0 : !(b.last_blow === 0) || b.t > 90);
// At a wall, for 20 seconds nobody of those outside moves and no blow falls: why, once for each such stretch. mem is kept by whoever asks.
// You inside: what they wait for. You outside, and it is your own plan that waits: the same, with how long it still takes where that is known.
export const STILL = {
  secs: 20,
  0: {
    mine: 'They dig under your wall, and that takes a while. Run out and stop them, or wait where it will fall.',
    guns: 'Their guns work on your wall. The others wait for a hole.',
    gather: 'They gather before your wall. In a moment they come together.',
    hour: 'They stand out of reach and get ready. They come when their plan says so.',
    '': 'Nobody attacks. If it stays like this, they go home.',
  },
  1: {
    mine: 'Your men dig under the wall. The others wait until it falls',
    guns: 'Your guns work on the wall. The others wait for a hole',
    gather: 'Your men gather before the wall. In a moment they go together',
    hour: 'Your men wait: your plan sends them at its hour',
    '': 'Your men stand and wait. Choose them and press Storm',
  },
};
const still_left = (s) => (s === null || s === undefined ? '' : s < 45 ? ': less than a minute more' : `: about ${Math.round(s / 60)} ${Math.round(s / 60) === 1 ? 'minute' : 'minutes'} more`);
export function still_word(b, mem) {
  if (b.sea || !b.home || ![0, 1].includes(b.you) || b.over !== '') return '';
  const L = b.groups.filter((g) => g.side === 1 && g.alive > 0);
  if (!mem.p || mem.blow !== b.last_blow || L.length !== mem.p.length || L.some((g, i) => Math.hypot(g.p.x - mem.p[i][0], g.p.y - mem.p[i][1]) > 1.5)) {
    Object.assign(mem, { p: L.map((g) => [g.p.x, g.p.y]), blow: b.last_blow, t: b.t, said: false });
    return '';
  }
  if (mem.said || b.t - mem.t < STILL.secs) return '';
  mem.said = true;
  const w = b.plan_waits?.() || '';
  return b.you ? `${STILL[1][w]}${w === 'mine' || w === 'hour' ? still_left(b.plan_wait_left?.()) : ''}.` : STILL[0][w];
}
// "the gate", "the inner gate", "the wall": what your men stand before, said the same everywhere. Inner: another gate of the place lies further out.
export function piece_word(b, q) {
  const what = { gate: 'gate', wall: 'wall', tower: 'tower' }[q?.kind];
  if (!what) return 'the hall';
  const at = Math.hypot(q.p.x - b.door.x, q.p.y - b.door.y);
  let far = 0;
  for (const z of b.w.pieces.values()) if (z.kind === 'gate' && b._its?.(z.id)) far = Math.max(far, Math.hypot(z.p.x - b.door.x, z.p.y - b.door.y));
  return `the ${far > at + 5 ? 'inner ' : ''}${what}`;
}
const share_left = (q) => Math.max(1, Math.ceil((100 * q.hp) / (q.hp_max || q.hp)));
// You storm: what most of your men are held up by now, how much of it is left, and what helps. mem is kept by whoever asks. '' while they are on their way or already fight inside.
export function storm_word(b, mem) {
  if (b.sea || !b.home || b.you !== 1 || b.over !== '' || !b.engines) return '';
  const L = b.groups.filter((g) => g.side === 1 && g.alive > 0 && !g.engine && !['rout', 'back'].includes(g.state) && !g.quit && b._cls(g) !== 4),
    all = L.reduce((n, g) => n + g.alive, 0);
  if (!all) return '';
  // the piece that holds up the most of them
  const at = new Map();
  for (const g of L) {
    const o = !g.free && g.state !== 'march' && g.plan?.obs?.find((x) => !x.done && x.how !== 'fill'),
      q = o && o.pid > 0 && b.w.pieces.get(o.pid);
    if (!q || q.dead || q.dist(g.p) > 22) continue;
    const x = at.get(q.id) || { q, how: o.how, n: 0, party: g.party };
    x.n += g.alive;
    at.set(q.id, x);
  }
  const X = [...at.values()].sort((x, y) => y.n - x.n)[0];
  if (!X || X.n < all * 0.3) return '';
  const { q, how } = X,
    what = piece_word(b, q),
    live = (k) => b.engines.filter((e) => e.kind === k && e.state !== 'dead' && b.groups[e.group]?.side === 1 && b.groups[e.group].alive > 0),
    ram = live('ram'),
    hit = ram.find((e) => e.state === 'work' && e.target === q.id),
    up = b.engines.some((e) => e.kind === 'ladder' && e.state === 'up' && b._same_wall(e.target, q.id));
  if (mem.id !== q.id) Object.assign(mem, { id: q.id, t: b.t, hp: q.hp });
  // at the pace of the last half minute
  const lost = mem.hp - q.hp,
    left = lost > 0 && b.t - mem.t > 12 ? (q.hp * (b.t - mem.t)) / lost : Infinity,
    long = b.t - mem.t > 25 && left > 240;
  if (b.t - mem.t > 40) Object.assign(mem, { t: b.t - 20, hp: q.hp + lost / 2 });
  const time = left < 45 ? ', and it falls in a moment' : left < 240 ? `, about ${Math.max(1, Math.round(left / 60))} more ${Math.round(left / 60) > 1 ? 'minutes' : 'minute'}` : '';
  if (how === 'ladder' && up) return `They climb ${what} one after another. The others wait for their turn.`;
  if (how === 'ladder' && live('ladder').length) return `They wait for the ladders at ${what}.`;
  if (hit) return `The ram hits ${what}: ${share_left(q)}% left${time}.${long ? (live('ladder').some((e) => e.state !== 'up') ? ' That takes long. More, Ladder: up the wall beside it.' : ' That takes long. Fall back out of their shot until it breaks.') : ''}`;
  if (how === 'ram' && ram.length) return `They wait for the ram at ${what}: ${share_left(q)}% left.`;
  if (how === 'thrower') return `Your guns hit ${what}: ${share_left(q)}% left${time}.`;
  if (how === 'tower') return `They wait for the siege tower at ${what}.`;
  const help = live('ladder').some((e) => e.state !== 'up') ? 'More, Ladder: up the wall beside it' : ram.length ? 'Choose the ram too, then Storm' : 'No ladder and no ram is left. Fall back and bring new ones';
  return `They hack at ${what}: ${share_left(q)}% left${time}.${left < 120 ? '' : ` ${help}.`}`;
}
// the few that are worth looking for: heroes, machines, guns
export const few = (g) => {
  const R = row_of(g.kind);
  return g.kind?.startsWith?.('hero_') ? 3 : g.engine ? 0 : R?.body === 'steel' ? 2 : ['gun', 'siege'].includes(R?.role) || R?.body === 'gun' ? 1 : 0;
};
export const word_now = (b, p) =>
  met(b) ? words_of(p) : p >= 0.6 ? 'You are the stronger side' : p <= 0.4 ? 'They are the stronger side' : 'An even fight';
export const heads = (b, s) => {
  let n = 0;
  for (const g of b.groups) if (g.side === s && stands(g)) n += g.alive; // also those who push a ram or serve a gun
  return Math.round(n * (b.scale || 1));
};
// The report speaks of what was. While they fight it is.
const NOW = {
  were: 'are',
  was: 'is',
  had: 'have',
  fought: 'fight',
  struck: 'strike',
  led: 'leads',
  stopped: 'stops',
  saved: 'save',
  fell: 'fall',
  dug: 'dig',
};
export const now_ = (t) => t.replace(/^The plan of (\w+) men/, (_, w) => `${cap(w)} plan`).replace(/[a-z]+/g, (w) => NOW[w] || w);
// 'Arrows of your men found 15 men.' is no English for a glance
const plain = (t) =>
  t
    .replace(/^(Arrows|Shells|Mines|Crossbow bolts|Stones thrown|The guns|The charge) (?:of|by) (your|their) (?:men|archers) (?:found|find) (.+)$/i, (_, w, y, r) => `${cap(y)} ${w.replace(/^The /, '').toLowerCase()} hit ${r}`)
    .replace(/^(Your|Their) men (?:had|have) more men/, (_, y) => `${y === 'Your' ? 'You' : 'They'} have more men`);
// The one reason to show: the heaviest that speaks for whoever is ahead.
export function why_now(b, p = balance(b), s = b.you) {
  const n = [heads(b, s), heads(b, 1 - s)],
    L = b.report().why || [],
    q = (p >= 0.6 ? L.filter((x) => x.n > 0) : p <= 0.4 ? L.filter((x) => x.n < 0) : L).slice().sort((x, y) => Math.abs(y.n) - Math.abs(x.n))[0];
  if (q && !/ were more\.$/.test(q.text)) return plain(now_(q.text));
  const w = b.sea ? 'ships' : 'men';
  if (walls_hold(b) && !hole(b) && (s ? p < 0.6 : p > 0.4)) return s ? 'Their walls still hold.' : 'Your walls still hold.';
  if (p >= 0.6 && n[0] > n[1]) return `You have more ${w}.`;
  if (p <= 0.4 && n[1] > n[0]) return `They have more ${w}.`;
  if (p >= 0.6) return 'Your side is the stronger one.';
  if (p <= 0.4) return 'Their side is the stronger one.';
  return L.length || (b.sea && b.t > 45) ? 'Neither side gives way yet.' : b.sea ? 'The fleets close in.' : 'The lines have not met yet.';
}

// ---------------------------------------------------------------- what just happened, in one line
const lower = (t) => t.toLowerCase();
export function folk(kind, name = '') {
  if (kind?.startsWith('hero_')) return name || 'hero';
  const n = ship_row(kind)?.name || row_of(kind)?.name || '';
  if (!n) return many(kind || 'men', 2);
  return lower(/man$/.test(n) ? n.slice(0, -3) + 'men' : /(men|s)$/.test(n) ? n : n + 's');
}
// e -> {t, good, w, p, hold} or null. w: 1 only when nothing else is said, 3 always. good: 1 for you, -1 against you, 0 neither
// the first men of a storm who stand on the wall: how many, and where. Read only.
export function on_wall(b) {
  if (!b.home || b.sea || !b.at || !b.live) return null;
  let n = 0,
    p = null;
  const of_it = (q) => ['wall', 'gate', 'tower'].includes(q?.kind) && (!b.w.place || !q.place || q.place === b.w.place); // not the wall of a castle next door
  for (const i of b.live) {
    if (b.team[i] !== 1 || b.act[i] >= 9 || !(b.at[i] > 0) || !of_it(b.w.pieces.get(b.at[i]))) continue;
    n++;
    p ||= { x: b.px[i], y: b.py[i] };
  }
  return n > 2 ? { n, p } : null;
}
export function talk(b, e, name = () => '') {
  const s = b.you,
    G = b.groups[e.group],
    side = e.side ?? G?.side ?? e.team,
    mine = side === s,
    A = mine ? 'Your' : 'Their',
    named = (g) => g.kind.startsWith?.('hero_') && Object.entries(b.heroes?.[g.side] || {}).find(([id]) => 'hero_' + id === g.kind)?.[1]?.name,
    who = G ? named(G) || `${A} ${folk(G.kind)}` : '',
    to = b.groups[e.to],
    p = e.p,
    say = (t, good, w) => ({ t: t.replace('ran onto the spears of', age_of(b) > 2 ? 'ran into the fire of' : 'ran onto the spears of'), good, w, p });
  if (s < 0) return null;
  if (G?.engine && ['balk', 'line_break', 'pinned', 'rally', 'charge'].includes(e.e)) return null; // the men of a ram or a tower: its loss is told by engine_down
  switch (e.e) {
    case 'crash_in': {
      if (!G || !to) return null;
      const T = named(to) || `${mine ? 'their' : 'your'} ${folk(to.kind)}`;
      if (e.how === 'stopped') return say(`${who} ran onto the spears of ${T}!`, mine ? -1 : 1, 2);
      if (e.how === 'front') return G.alive < 6 ? null : say(`${who} crash into ${T}.`, mine ? 1 : -1, 1);
      return say(`${who} hit ${T} from ${e.how === 'side' ? 'the side' : 'behind'}!`, mine ? 1 : -1, 3);
    }
    case 'charge': // from a group on the land, from the ships as a power
      return G && G.alive > 5 && !mine
        ? say(`${who} charge${to ? ` at ${named(to) || 'your ' + folk(to.kind)}` : ''}!`, -1, 1)
        : e.power && !mine
          ? say('They close in at full speed!', -1, 2)
          : null;
    case 'balk':
      return who ? say(mine ? `${who} are close to running.` : `${who} waver.`, mine ? -1 : 1, 2) : null;
    case 'line_break':
      return who ? say(b.sea ? `${who} turn and flee!` : `${who} ${e.gone ? 'break and run' : 'give way'}!`, mine ? -1 : 1, 3) : null;
    case 'rally':
      if (G) return say(`${who} stand again.`, mine ? 1 : -1, 2);
      return mine ? null : say(b.sea ? 'All hands: they put their fires out.' : 'They rally their men.', -1, 2);
    case 'pinned':
      return who ? say(`${who} ${mine ? 'lie flat under fire and cannot charge.' : 'keep their heads down.'}`, mine ? -1 : 1, 2) : null;
    case 'empty':
      return who ? say(`${who} have nothing left to shoot.`, mine ? -1 : 1, 2) : null;
    case 'dug':
      return who && mine ? say(`${who} have dug in.`, 1, 2) : null;
    case 'gave_back':
      return who ? say(`${who} stood under fire. Your general has them again.`, 0, 3) : null;
    case 'power':
      if (mine) return null;
      return say(
        {
          reserve: 'They send their reserve!',
          volley: 'They all shoot at once!',
          smoke: 'They hide in smoke.',
          broadside: 'All their guns at once!',
          decoys: 'Decoys: your missiles go astray.',
        }[e.power] || 'They try something.',
        -1,
        2,
      );
    case 'mark':
      return mine
        ? say('It is on its way.', 1, 1)
        : say(
            `${{ smoke: 'They lay smoke', paradrop: 'Men will land there' }[e.do] || 'Fire is coming down'}. ${e.do === 'smoke' ? '' : 'Get out of the ring!'}`.trim(),
            -1,
            3,
          );
    case 'orbital':
      return say(mine ? 'Light falls from the sky.' : 'They strike from the sky!', mine ? 1 : -1, 3);
    case 'breach':
      b.open_ = true; // for walls_hold, nothing in the fight reads it
      return say('The wall is down!', s ? 1 : -1, 3);
    case 'gate_down':
      b.open_ = true;
      return say('The gate is broken!', s ? 1 : -1, 3);
    case 'collapse':
      return say('A tower falls!', s ? 1 : -1, 2);
    case 'ladder_up':
      return say(s ? 'Your ladder stands.' : 'A ladder at your wall!', s ? 1 : -1, 1);
    case 'ladder_down':
      return say(s ? 'They threw your ladder down.' : 'Their ladder is thrown down.', s ? -1 : 1, 2);
    case 'engine_down':
      return say(`${s ? 'Your' : 'Their'} ${many(e.kind, 1)} is lost.`, s ? -1 : 1, 2);
    case 'keep':
      return say(s ? 'Your men are at their door!' : 'They are at your door!', s ? 1 : -1, 3);
    case 'yield':
      return say(s ? 'They have had enough and open the doors.' : 'The doors are opened.', s ? 1 : -1, 3);
    case 'help':
      return say(mine ? `Help has come: ${e.n} ${b.sea ? (e.n === 1 ? 'ship' : 'ships') : (e.n === 1 ? 'man' : 'men')}!` : `${e.n} more of them arrive.`, mine ? 1 : -1, 3);
    case 'retreat':
      return mine ? null : say('They give up and go home.', 1, 3);
    case 'ambush':
      return say(mine ? 'They walked into your ambush!' : 'An ambush!', mine ? 1 : -1, 3);
    case 'hero_deed':
      return mine ? null : say(`${e.name || 'Their leader'}: ${lower(DEEDS[e.role]?.[0] || 'now')}!`, -1, 2);
    case 'duel': {
      const [a, z] = [e.name || (mine ? 'Your leader' : 'Their leader'), e.foe || (mine ? 'their leader' : 'your leader')],
        t = {
          call: `${a} calls ${z} out.`,
          meet: `${a} and ${z} go for each other. Make room!`,
          fight: `${a} and ${z} cross swords!`,
          end: `${a} has beaten ${z}!`,
          refuse: `${a} will not fight ${z}.`,
          off: 'The duel comes to nothing.',
        }[e.what];
      return t ? say(t, e.what === 'end' ? (mine ? 1 : -1) : 0, 3) : null;
    }
    case 'hero':
    case 'hero_down': {
      const n = name(e.id) || (mine ? 'Your hero' : 'Their hero');
      return say(e.state === 'dead' || e.e === 'hero_down' ? `${n} has fallen.` : `${n} is hurt and carried off.`, mine ? -1 : 1, 3);
    }
    // on the water
    case 'sink': {
      const k = b.groups[b.group[e.i]]?.kind;
      return say(`${A} ${lower(ship_row(k)?.name || 'ship')} goes down!`, mine ? -1 : 1, 2);
    }
    case 'flag_lost':
      return say(mine ? 'Your flagship is lost!' : 'Their flagship is lost!', mine ? -1 : 1, 3);
    case 'taken_ship':
      return say(mine ? 'You took one of their ships!' : 'They took one of your ships.', mine ? 1 : -1, 3);
    case 'board':
      return say(mine ? 'Your men jump over to their ship.' : 'They board one of yours!', mine ? 1 : -1, 1);
    case 'planes_lost':
      return say(`${mine ? 'You' : 'They'} lost ${e.n === 1 ? 'a plane' : e.n + ' planes'}.`, mine ? -1 : 1, 1);
  }
  return null;
}

// ---------------------------------------------------------------- signs
const G = (d, more = '') =>
    `<svg viewBox="0 0 32 32" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/>${more}</svg>`,
  solid = (d) => `<path d="${d}" fill="currentColor" stroke="none"/>`,
  HULL = 'M5 20H27L23 26H9Z';
export const SIGN = {
  war_cry: G('M4 7Q7 20 19 19L27 11V27L19 23Q5 25 4 7ZM11 18V23'),
  iron_will: G('M16 3L27 7V16Q26 25 16 29Q6 25 5 16V7ZM10 16H22M16 10V22'),
  override: G('M9 9H23V23H9ZM13 9V4M19 9V4M13 28V23M19 28V23M4 4L28 28'),
  rally: G('M11 28V5M21 23Q24 21 25 18M20 28Q27 26 29 20', solid('M12 5C17 2 20 9 27 5V16C20 20 17 12 12 16Z')),
  charge: G('M4 8L15 16L4 24M13 8L24 16L13 24', solid('M22 8L31 16L22 24L25 16Z')),
  reserve: G('M16 21V9M11 14L16 8.5L21 14', '<path d="M5 5Q16 8 27 5C28 17 24 25 16 29C8 25 4 17 5 5Z"/>'),
  volley: G(
    'M4 21Q11 6 22 13M8 27Q15 12 26 19M3 14Q9 1 19 7',
    solid('M25 15L18 14L22 9Z') + solid('M29 21L22 20L26 15Z') + solid('M22 9L15 8L19 3Z'),
  ),
  smoke: G('M6 25H26', solid('M9 23A5 5 0 0 1 8 13A6.5 6.5 0 0 1 20 9A5.5 5.5 0 0 1 25 14A4.6 4.6 0 0 1 24 23Z')),
  barrage: G('M16 29V25M7 28L10 25M25 28L22 25M4 21H8M28 21H24', solid('M16 3C20 6 20.500 11 20 17H12C11.500 11 12 6 16 3Z')),
  airstrike: G(
    'M10 26V29M16 27V30M22 26V29',
    solid('M16 2L18.500 10L30 16V19L18.500 16.500L18 21L21 23.500H11L14 21L13.500 16.500L2 19V16L13.500 10Z'),
  ),
  shipfire: G('M14 19V7M14 8L21 14H14M24 9L28 5M26 13H30', solid(HULL)),
  paradrop: G(
    'M4 13L16 25L28 13M11 13L16 25L21 13',
    solid('M3 13C4 1 28 1 29 13Q24 9.500 20.500 13Q16 9.500 11.500 13Q8 9.500 3 13Z') + solid('M13 24H19V30H13Z'),
  ),
  missile: G('M9 23L4 28M13 25L10 29M7 19L3 22', solid('M28 4C20 4 13 10 9 17L15 23C22 19 28 12 28 4Z')),
  drones: G(
    'M8 8L24 24M24 8L8 24',
    `<circle cx="7" cy="7" r="4"/><circle cx="25" cy="7" r="4"/><circle cx="7" cy="25" r="4"/><circle cx="25" cy="25" r="4"/>${solid('M12 12H20V20H12Z')}`,
  ),
  orbital: G('M16 11V25M10 27Q16 31 22 27M5 24Q16 34 27 24', solid('M12 3H20V9H12Z') + solid('M2 4H10V8H2Z') + solid('M22 4H30V8H22Z')),
  broadside: G('M16 19V5M16 6L24 13H16M9 27L6 31M16 27V31M23 27L26 31', solid(HULL)),
  decoys: G(
    'M16 27V18M16 18L7 9M16 18L25 9M16 18V6',
    solid('M7 9L3 10L6 3L11 6Z') + solid('M25 9L29 10L26 3L21 6Z') + solid('M16 6L12 6L16 0L20 6Z'),
  ),
  ship: G('M15 19V5M15 6L23 13H15', solid(HULL)),
  hand: G('M6 17V28H26V17', solid('M16 2L25 12H19V22H13V12H7Z')),
};
const ROLE_PIC = {
  line: 'spear',
  shot: 'archer',
  assault: 'swords',
  hunter: 'pike',
  shock: 'knight',
  raider: 'rider',
  pierce: 'crossbow',
  gun: 'thrower',
  engineer: 'hammer',
};
// whoever shoots with powder or light carries a gun on his sign, and no spear or bow
const GUNS = new Set(['ball', 'burst', 'bolt', 'beam']),
  gun_of = (r) => (r?.age > 1 && r.body === 'foot' && GUNS.has(r.weapon) && (r.role === 'line' || r.role === 'shot') ? 'musket' : ROLE_PIC[r?.role]);
export const pic_of = (g) => PIC[typeof g.engine === 'string' ? g.engine : g.kind] ?? gun_of(row_of(g.kind)) ?? 'men';
const face_of = (g, size) =>
  ship_row(g.kind)
    ? h('span.ico', { style: `width:${size}px;height:${size}px`, html: SIGN.ship })
    : ic(pic_of(g), size);

// Under a grey power stands why, in two or three words; the whole sentence comes when you point at it or press it.
const SHORT = [
  [/^Used up/, 'Used up'],
  [/^No engineers/, 'No engineers'],
  [/^Nobody is in reserve/, 'No reserve'],
  [/^Too far|near enough/, 'Too far away'],
  [/catch their breath/, 'Out of breath'],
  [/^They lie flat/, 'Pinned down'],
  [/Rally them first/, 'Rally first'],
  [/at their posts/, 'At their posts'],
  [/^Only shooters/, 'Only shooters'],
  [/your reserve/, 'In reserve'],
  [/busy at the wall/, 'At the wall'],
  [/hero has fallen/, 'Hero is dead'],
  [/flagship/, 'No flagship'],
  [/dropped/, 'Nobody left'],
];
const short = (q) => SHORT.find(([r]) => r.test(q.why))?.[1] || '';

// The word that is called when a power goes, and its sound
const CALL = {
  rally: ['Stand with me!', ['horn_near', 0.8], ['cheer', 0.7]],
  charge: ['Charge!', ['shout', 0.95], ['hoof', 0.9], ['horn_near', 0.5]],
  reserve: ['Reserve, forward!', ['drum_near', 0.9], ['shout', 0.6]],
  volley: ['All together!', ['arrow', 0.9], ['whoosh', 0.8]],
  broadside: ['All together!', ['boulder', 0.9], ['whoosh', 0.8]],
  '': ['', ['whoosh', 0.9], ['horn_far', 0.5]],
};

// What the one line says while a button glows
const ADVICE = {
  rally: 'Your men are giving way. Rally them!',
  charge: 'Their side is open. Charge now!',
  reserve: 'Now they need your reserve!',
  volley: 'They stand close together. Shoot now!',
  smoke: 'They shoot at your men. Hide them!',
  barrage: 'They stand close together. Guns, now!',
  airstrike: 'There is a good target for your planes!',
  paradrop: 'Their back is open. Drop men there!',
  broadside: 'They are in reach. All guns now!',
  decoys: 'Missiles are coming. Send decoys!',
};

const ADVICE_SEA = {
  rally: 'Your ships burn or run. All hands!',
  charge: 'You are stronger. Close in now!',
  reserve: 'Send in the ships you kept back!',
  smoke: 'They hit you hard. Hide in smoke!',
};
// On the land the rows say themselves when it is a good moment. At sea: what a good admiral looks at (sea.js _buttons).
export function good_at_sea(b, s, id) {
  if (id === 'rally')
    return b.live.some((i) => b.team[i] === s && ((b.burn[i] > b.t + 4 && b.row(i).age < 3) || (b.flee[i] && !b.free_[i] && b.hull(i) > 0.14)));
  if (id === 'reserve') return b.strength(s) < 0.92 || b.strength(1 - s) < 0.85;
  if (id === 'charge') return b._worth(s) > 1.1 * b._worth(1 - s) && b.minds[s]._gap() < 0.8 * b.u_range[b.kind[Math.max(0, b.flag[s])]];
  if (id === 'broadside') return b.bearing(s) > 0.5;
  if (id === 'smoke') return b.strength(s) < 0.8 && b._worth(s) < b._worth(1 - s);
  return id === 'decoys' && b.shots.some((q) => q.team !== s && (q.kind === 'planes' || q.kind === 'missile'));
}

// ---------------------------------------------------------------- orders for the groups you chose
// [name in data-n, words, icon, tip, what to tell, more]. aim: the next click on the land says where
const O = (n, t, pic, tip, cmd, x) => ({ n, t, pic, tip, cmd, ...x });
export function orders_for(k) {
  const b = k.fight?.battle,
    sort = b?.sea ? 'sea' : k.sort(),
    hold = O('hold', 'Hold', 'stand', 'Stand here and give no ground', { do: 'hold' }),
    att = O('attack', 'Attack', 'swords', 'Go for whoever is nearest. Or right-click an enemy', { do: 'attack' }),
    back = O('back', 'Fall back', 'back', 'Draw back, away from the enemy', { do: 'back' }),
    shape = (id, t, pic, tip) => O('form-' + id, t, pic, tip, { do: 'form', form: id }, { form: id });
  if (sort === 'sea')
    return [
      [
        att,
        O('cross', 'Cross their bow', 'charge', 'Pass in front of them: all your guns, few of theirs', { do: 'cross' }),
        ...(age_of(b) <= 3 ? [O('board', 'Board', 'men', 'Hook on and take the ship', { do: 'board' })] : []),
        { ...hold, tip: 'Stay about here' },
        { ...back, tip: 'Turn away from them' },
      ],
      [
        shape('line', 'One behind the other', 'line', 'All guns to the side'),
        shape('front', 'Side by side', 'pause', 'Bows to the enemy'),
        shape('loose', 'Far apart', 'spread', 'Hard to burn, hard to help'),
      ],
    ];
  const shapes = [
    shape('wedge', 'Wedge', 'wedge', old_words('Breaks into a line. For horses and swords', age_of(b))),
    shape('shields', 'Shields', 'shields', old_words('Stops arrows, walks slowly', age_of(b))),
    shape('loose', 'Spread', 'spread', old_words('Fewer are hit by arrows and shells', age_of(b))),
  ];
  if (sort === 'walls')
    return [
      [
        O('back', 'To their posts', 'tower', 'Back to the walls and towers', { do: 'back' }),
        hold,
        { ...att, t: 'Run out', tip: 'Out at whoever is nearest' },
        ...works(b),
      ],
      shapes,
    ];
  if (sort === 'storm')
    return [
      [
        O('storm', 'Storm', 'keep', 'Take the place. They choose the way and the tools', () => ({ do: 'storm', p: b.door ?? { x: 0, y: 0 } })),
        { ...att, tip: 'At whoever is nearest. Or right-click a wall, a gate or an enemy' },
        hold,
        back,
      ],
      [
        ...(k.has('ladder') ? [O('ladder', 'Ladder', 'ladder', 'Then click the wall to climb', null, { aim: 'ladder' })] : []),
        ...(k.has('ram') ? [O('ram', 'Ram here', 'ram', 'Then click a gate or a wall', null, { aim: 'ram' })] : []),
        ...(k.walled() ? [O('fill', 'Fill the moat', 'moat', 'Then click the water', null, { aim: 'fill' })] : []),
        ...shapes.slice(1),
      ],
    ];
  return [
    [
      att,
      O('round-L', 'Round left', 'undo', 'All the way around, then into their back', { do: 'round', side: 'L' }),
      O('round-R', 'Round right', 'redo', 'All the way around, then into their back', { do: 'round', side: 'R' }),
      hold,
      back,
    ],
    [
      ...(b?.groups.some((g) => k.sel.has(g.id) && g.kind.startsWith('hero_')) && !b.duel && !b.duels?.length
        ? [O('duel', 'Call him out', 'swords', 'Your leader against theirs, man to man. Once in a fight', { do: 'duel' }, { work: true })]
        : []),
      O('dig', 'Dig in', 'ditch', 'A bank of earth against shots. Takes a while', { do: 'dig' }),
      O('cover', 'Take cover', 'wall', 'Behind the nearest wood, wall or hole', { do: 'cover' }),
      ...shapes,
    ],
  ];
}
const age_of = (b) => b.age || 1;
const works = (b) =>
  [
    ['pour', 'oil', 'Pour the oil', 'On whoever stands before the gate'],
    ['light', 'ditch', 'Light the ditch', 'Burns once. Not in rain'],
  ].flatMap(([id, kind, t, tip]) =>
    (b.works || []).some((q) => q.kind === kind && q.state === 'ready') ? [O(id, t, kind, tip, { do: id }, { work: true })] : [],
  );

// ---------------------------------------------------------------- the bar
const WAYS = { lead: 'You lead', watch: 'You watch', leave: 'Your general leads' };
export class FightHud {
  constructor(ui) {
    this.ui = ui;
    this.g = ui.game;
    this.k = this.g.camp;
    dress();
    this.fh = true;
    this.key = '';
    this.lines = [];
    // top: the rope
    this.top = h(
      'div.fhtop',
      { hidden: true },
      h(
        'div.fhrope.board',
        { 'data-n': 'fight-rope' },
        (this.meS = h('div.fhside')),
        h(
          'div.fhmid',
          {},
          h('div.fhbar', {}, (this.fillE = h('i.fhfill')), h('i.fhhalf'), (this.knot = h('i.fhknot'))),
          (this.wordE = h('b.fhword', { 'data-n': 'fight-word' })),
          (this.whyE = h('div.fhwhy', { 'data-n': 'fight-why' })),
          (this.oddsE = h('div.fhodds', { 'data-n': 'fight-odds' })),
        ),
        (this.heS = h('div.fhside.he')),
      ),
      (this.lineE = h('div.fhline', { hidden: true, 'data-n': 'fight-line' })),
    );
    this.skipE = btn('Skip to the first shot', 'brass', { cls: 'sm.fhskip', n: 'first-shot', hidden: true, tip: 'Or press Enter. The clock runs until they meet. Your general leads them there' }, () => (this.k.rush = this.b));
    this.skipE.hidden = true;
    this.top.append(this.skipE); // the question comes below it, see this.ask
    // bottom middle: powers or a question
    this.say_ = h('div.fhsay', { 'data-n': 'fight-say' });
    this.row = h('div.fhpowers');
    this.ask = h('div.fhask.sheet', { hidden: true, 'data-n': 'moment' });
    this.top.append(this.ask); // up here it shuts nothing: the powers and the orders stay
    this.orders = h('div.fhorders.board', { hidden: true });
    this.el = h('div.fhlow', { hidden: true }, this.orders, this.say_, this.row);
    // bottom left: who leads, and the groups
    this.lead = h('div.fhlead.board');
    this.cards = h('div.fhcards');
    this.nextB = btn('Next group', 'oak', { cls: 'sm', key: 'Tab', n: 'next-group', tip: 'Go from group to group. Heroes, machines and guns come first' }, () => this.next());
    this.leftE = h('div.fhleft', { hidden: true }, this.cards, this.nextB, this.lead);
    // over the land: where it is about, a ring for a blow, a great word
    this.pin = h('div.fhpin', { hidden: true }, h('i'));
    this.ring = h('div.fhring', { hidden: true });
    this.falls = h('div.fhfalls');
    this.call = h('div.fhcall', { hidden: true });
    this.end = h('div.fhend', { hidden: true, 'data-n': 'fight-end' });
  }
  get b() {
    return this.f?.battle;
  }
  get how() {
    return this.f?.how || 'leave';
  }
  set(f) {
    const hud = this.ui.hud?.el;
    if (hud && this.top.parentNode !== hud) hud.append(this.falls, this.ring, this.pin, this.top, this.leftE, this.call, this.end);
    if (!f || f !== this.f) this.slow(false);
    this.f = f;
    for (const e of [this.el, this.top, this.leftE]) e.hidden = !f;
    this.key = this.keyL = this.keyO = this.keyP = this.keyQ = '';
    this.q = null;
    this.over_ = '';
    this.more = false;
    this.lines = [];
    this.lineE.hidden = this.pin.hidden = this.ring.hidden = this.call.hidden = this.ask.hidden = true;
    this.falls.replaceChildren();
    this.ui.orders.aim = '';
    if (!f) return;
    this.end.hidden = true;
    // the same fight again, when the view had lost it for a moment: what was chosen and what glowed stays
    if (this.was_ === f.id) for (const i of this.sel_ || []) this.k.sel.add(i);
    else {
      this.k.sel.clear();
      this.pick0 = -1; // the group that was chosen for you when you took command, until you choose or order yourself
      this.hint = null;
      if (f.how === 'lead') this.pick();
      this.selWas = [...this.k.sel].join(); // both sides are shown first (FightView.meet)
      this.seen = true;
      this.fresh = false;
      this.gone_ = 0;
      this.crews = new Map();
      this.still_ = {};
    }
    this.was_ = f.id;
    const b = f.battle,
      c = this.k.c,
      side = (e, s) => {
        const o = f.owner[s],
          K = kingdom_of(c, o);
        fill(
          e,
          h('span.fhcrest', { html: K?.look?.hex ? crest(K.look, 34) : icon('skull', 34) }),
          h('div', {}, h('small', {}, o === 'you' ? 'You' : cap(c.who(o))), (e.n = h('b'))),
        );
      };
    side(this.meS, b.you);
    side(this.heS, 1 - b.you);
    this.at = this.shown = null;
    this.born = performance.now();
    this.eye = false;
    this.dress_row();
    this.frame();
  }

  // ----- once a picture -----
  frame() {
    const f = this.f,
      n = performance.now();
    if (!this.end.hidden && n > this.endT) this.end.hidden = true;
    if (!this.end.hidden && this.endOf && this.k.c.reports?.at(-1)?.f === this.endOf.f.id) {
      this.end.lastChild.textContent = this.toll(this.endOf.b, this.endOf.f);
      this.endOf = null;
    }
    if (!f) return;
    this.over_land();
    if (n < this.t && this.key) return;
    this.t = n + 120;
    this.key = 'x';
    const b = f.battle;
    for (const i of [...this.k.sel]) if (!this.k.able().some((g) => g.id === i)) this.k.sel.delete(i);
    // a fight you only watch: the eye goes where the fighting is, until you take it back
    if (!this.eye && n - this.born > 2600) {
      this.eye = true;
      const fv = this.g.stage.fv;
      if (this.how === 'watch' && fv && !fv.watching && !(this.g.stage.cam.acts?.() < 2.5)) fv.watch(true);
    }
    if (this.pick0 >= 0 && this.how === 'lead' && !this.k.sel.size && !this.k.able().some((g) => g.id === this.pick0)) this.pick(); // they ran: the next ones
    this.gates(b);
    this.crew(b);
    this.waits(b);
    this.finale(b);
    this.follow(b);
    this.hints(b);
    this.walk(b);
    this.sel_ = [...this.k.sel];
    this.rope(b, n);
    this.first_up(b);
    this.ticker(n);
    this.question(b);
    this.left(b);
    this.powers(b);
    this.strip(b);
  }

  // ----- who is winning -----
  rope(b, n) {
    if (n < this.ropeT && this.shown) return;
    this.ropeT = n + 450;
    const p = balance(b),
      w = word_now(b, p),
      O = fight_odds(this.k.c, this.f), // what the general said when it began
      o = O ? `At the start: ${O.say} for you` : '';
    if (o !== this.oddsIs) this.oddsE.textContent = this.oddsIs = o;
    this.at = this.at === null ? p : this.at + (p - this.at) * 0.45;
    const x = clamp(this.at, 0.03, 0.97) * 100;
    this.fillE.style.width = x + '%';
    this.knot.style.left = x + '%';
    for (const [e, s] of [
      [this.meS, b.you],
      [this.heS, 1 - b.you],
    ]) {
      const t = heads(b, s);
      if (e.was === t && e.n.textContent) continue;
      if (e.was > t && e.n.textContent) restart(e.n, 'less');
      e.was = t;
      e.n.textContent = t;
    }
    // a word must last three seconds before another one takes its place, so that it does not flicker
    // and it must have been true for a while: "You are losing" longer than the others
    if (w !== this.cand) [this.cand, this.candT] = [w, n + (w === 'You are losing' ? 5000 : 1200)];
    if (!this.shown || (w !== this.shown && n > this.wordT && n > this.candT)) {
      this.shown = w;
      this.wordT = n + 3000;
      this.wordE.textContent = w;
      this.top.dataset.w = p >= 0.6 ? 'good' : p <= 0.4 ? 'bad' : 'even';
      this.whyT = 0;
    }
    if (n > (this.whyT || 0)) {
      this.whyT = n + 2500;
      const y = why_now(b, p);
      if (y !== this.whyIs) this.whyE.textContent = this.whyIs = y;
    }
  }

  // ----- one line at a time -----
  // Called for every event of the fight you look at. True: it was said here, and nowhere else.
  heard(e, f) {
    if (f !== this.f && f.battle !== this.b) return false;
    const b = f.battle;
    if (e.p && b.you >= 0 && e.e === 'power') this.wave(e, e.side === b.you);
    if (e.e === 'end') {
      this.finish(b, f);
      return true;
    }
    if (e.e === 'answer' && e.side === b.you) {
      const L = b.choices?.filter((q) => q.side === b.you),
        q = L?.at(-1);
      if (q && e.by !== 'you' && this.how !== 'leave') this.tell({ t: `Your general: ${q.did.toLowerCase()}.`, good: 0, w: 3, p: null });
      return true;
    }
    if (e.side === b.you && this.how !== 'lead' && (e.e === 'power' || (e.e === 'rally' && !('group' in e)) || (e.e === 'charge' && e.power))) {
      this.tell({ t: `Your general: ${(CALL[e.power || e.e] || CALL[''])[0].toLowerCase() || 'now'}`, good: 1, w: 2, p: e.p });
      return true;
    }
    const q = talk(b, e, (id) => this.k.c.heroes?.get(id)?.name);
    if (q) this.tell(q);
    return !!q || ['hero', 'help', 'yield', 'retreat'].includes(e.e);
  }
  // a ring runs over the ground from where a power was called: yours blue, theirs red. (Rallies and blows from afar have theirs in view/war_fx.js.)
  wave(e, good) {
    const w = (this.waves ||= [0, 1, 2].map(() => this.falls.parentNode.insertBefore(h('div.fhground', { hidden: true }, h('i')), this.falls))),
      x = w[(this.waveN = ((this.waveN || 0) + 1) % 3)];
    x.className = 'fhground ' + (good ? 'good' : 'bad');
    x.hidden = false;
    this.circle(x, this.k.world(e.p), Math.max(5, e.r || 7));
    restart(x, 'in');
  }
  first_up(b) {
    if (this.upOf === b || b.you < 0 || b.over) return;
    const W = on_wall(b);
    if (!W) return;
    this.upOf = b;
    this.tell({ t: b.you === 1 ? 'Your first men are on the wall!' : 'Their first men are on your wall!', good: b.you === 1 ? 1 : -1, w: 4, p: this.k.world(W.p), look: 1 });
  }
  tell(q) {
    q.at = performance.now();
    if (this.lines.some((x) => x.t === q.t) || (this.lineIs === q.t && q.at < this.lineT + 6000)) return;
    this.lines.push(q);
    this.lines.sort((x, y) => y.w - x.w || x.at - y.at);
    this.lines.length = Math.min(3, this.lines.length);
  }
  ticker(n) {
    const now = this.lineNow;
    this.lines = this.lines.filter((q) => n - q.at < 1500 + q.w * 1500);
    const q = this.lines[0];
    if (!this.lineE.hidden && n > this.lineT) {
      this.lineE.hidden = true;
      this.lineNow = null;
    }
    if (!q || this.q || (now && !this.lineE.hidden && (n < this.lineT - 1300 || q.w <= now.w) && !(q.w > now.w && n > this.lineT - 2300))) return;
    this.lines.shift();
    this.lineNow = q;
    this.lineIs = q.t;
    this.lineT = n + 2600 + q.w * 400;
    this.lineE.className = 'fhline ' + (q.good > 0 ? 'good' : q.good < 0 ? 'bad' : '');
    this.lineE.textContent = q.t;
    if (q.look) {
      this.lineT += 3500;
      this.lineE.append(btn('Look', 'brass', { cls: 'sm', n: 'line-look' }, () => this.k.fly(q.p, 26)));
    }
    this.lineE.hidden = false;
    restart(this.lineE, 'in');
  }
  finish(b, f) {
    if (this.over_ || b.you < 0) return;
    this.over_ = 'x';
    this.slow(false);
    const won = b.over === b.you,
      P = this.k.c.places.get(f.place)?.name,
      castle = !!b.home && P,
      t = b.sea
        ? won
          ? 'The sea is yours'
          : 'The sea is theirs'
        : castle
          ? b.you
            ? won
              ? `${P} is yours`
              : `${P} still stands`
            : won
              ? `${P} stands`
              : `${P} has fallen`
          : won
            ? 'The field is yours'
            : 'The field is lost';
    fill(
      this.end,
      h('b', {}, t),
      h(
        'span',
        {},
        this.toll(b, f),
      ),
    );
    this.endOf = { b, f };
    this.end.className = 'fhend ' + (won ? 'good' : 'bad');
    this.end.hidden = false;
    this.endT = performance.now() + 5200;
  }

  // The same number as in the report: once that is written, its own.
  toll(b, f) {
    const R = this.k.c.reports?.findLast?.((q) => q.f === f.id),
      own = (o) => Object.entries(o || {}).reduce((n, [k, v]) => n + (k.startsWith('hero_') ? 0 : v), 0),
      S = R ? null : b.report().sides[b.you],
      had = R ? R.had[0] : own(S.came),
      fell = R ? R.fell[0] : own(S.dead);
    return fell >= had ? 'Nobody of yours is left.' : `${fell ? `${fell} of your ${had}` : 'None of your'} ${b.sea ? 'ships' : 'men'} ${b.sea ? 'sank' : 'fell'}.`;
  }

  // ----- the general asks -----
  question(b) {
    const q = this.how === 'leave' || b.over !== '' ? null : b.minds?.[b.you]?.question?.() || null,
      key = q ? q.id + q.until : '';
    if (key !== this.keyQ) {
      this.keyQ = key;
      this.q = q;
      this.slow(!!q);
      this.ask.hidden = !q;
      this.el.classList.toggle('asks', !!q);
      this.leftE.classList.toggle('asks', !!q); // 1 and 2 are the answers now, not the groups
      this.pin.hidden = !q?.p;
      if (q) {
        this.lineE.hidden = true;
        this.asked = performance.now();
        const one = (a, t, K) =>
          btn(t, a === q.best ? 'brass' : 'oak', { cls: 'fhans' + (a === q.best ? '.best' : ''), tip: a === q.best ? 'Your general does this if you say nothing' : '', key: K, n: 'moment-' + a }, () => performance.now() - this.asked > 500 && this.answer(a)); // a click that was meant for what stood there before is no answer
        fill(
          this.ask,
          h('h3', {}, q.text),
          h('div.fhtwo', {}, one(0, q.a, '1'), one(1, q.b, '2')),
          h('div.fhleftt', {}, (this.timeE = h('i'))),
        );
        restart(this.ask, 'in');
        this.g.sound.play('bell', 0.45);
      }
    }
    if (this.q) this.timeE.style.transform = `scaleX(${clamp((this.q.until - b.t) / 6, 0, 1)})`;
  }
  answer(a) {
    const q = this.q;
    if (!q) return;
    const r = this.b.order({ do: 'moment', id: q.id, a });
    this.tell({ t: r?.ok ? `You: ${(a ? q.b : q.a).toLowerCase()}.` : r?.why || 'Too late.', good: r?.ok ? 1 : 0, w: 3, p: q.p });
    if (r?.ok) this.g.sound.play(a ? 'drum_near' : 'horn_near', 0.6);
    this.key = '';
  }
  // the picture goes at a quarter of its pace while a question stands
  slow(on) {
    if (on === !!this.slowed) return;
    this.slowed = on;
    this.k.slow = on;
  }

  // ----- who leads, and the groups -----
  left(b) {
    const k = this.k,
      how = this.how,
      L = k.groups(),
      mine = L.filter((g) => g.by === 'you'),
      key = how + mine.length + '/' + L.length + '|' + this.f.general?.[b.you]?.name;
    if (key !== this.keyL) {
      this.keyL = key;
      const G = this.f.general?.[b.you],
        name = G?.name && G.name !== 'Your general' ? G.name : 'your general';
      fill(
        this.lead,
        h(
          'div.grow.fhwho',
          {},
          h('b', { 'data-n': 'fight-how' }, WAYS[how]),
          h(
            'span',
            {},
            how !== 'lead' ? cap(name) : mine.length ? `${mine.length} of ${L.length} groups are yours` : `${cap(name)} moves the others`,
          ),
        ),
        how === 'lead'
          ? mine.length
            ? btn(
                'Give back',
                'oak',
                { cls: 'sm', key: 'G', n: 'give-back', tip: 'The chosen groups go back to your general. With nobody chosen: all of them' },
                () => this.give(),
              )
            : btn('Only watch', 'oak', { cls: 'sm', n: 'only-watch', tip: 'Your general gives the orders. He asks you when it matters' }, () =>
                this.way('watch'),
              )
          : btn(
              'Take command',
              'brass',
              { cls: 'sm', key: 'T', n: 'take-command', tip: 'You give the orders. Whom you leave alone, your general moves' },
              () => this.way('lead'),
            ),
        how === 'leave'
          ? btn('Watch', 'oak', { cls: 'sm', n: 'only-watch', tip: 'He leads, and asks you when it matters' }, () => this.way('watch'))
          : null,
        b.home && b.you === 0
          ? null
          : btn('', 'oak', { ic: 'flag', icSize: 17, cls: 'sq', n: 'retreat', tip: 'Leave the field' }, () =>
              this.ui.sure('Leave the field?', `Your ${b.sea ? 'ships turn' : 'men break off'} and run. Some will not get away.`, 'Leave', () =>
                k.leave(),
              ),
            ),
      );
    }
    const show = how === 'lead' ? L.slice(0, 14) : [];
    this.C ||= [];
    while (this.C.length < show.length) this.C.push(this.card(this.C.length));
    // The cards stay and only change their face: men fall many times a second, and a button that is made anew under the finger is never pressed.
    this.C.forEach((x, i) => {
      const g = show[i];
      x.hidden = !g;
      if (!g) return;
      const on = k.sel.has(g.id),
        num = String(k.num(g.id, i) || ''),
        n = Math.round(g.alive * (b.scale || 1)),
        m = heart(b, g),
        state = g.state === 'rout' ? 'ran' : g.state === 'back' ? 'back' : '',
        key = `${g.id} ${g.kind} ${state} ${g.by} ${on} ${num} ${n} ${Math.round(m * 12)}`;
      if (key === x.was) return;
      x.was = key;
      if (x.g !== g) {
        x.g = g;
        x.face.replaceChildren(face_of(g, 24));
        x.few = few(g);
      }
      x.className = `k oak fhcard ${state}${x.few ? ' few' : ''}${g.by === 'you' ? ' mine' : ''}${on ? ' on' : ''}`;
      x.disabled = state === 'ran';
      x.setAttribute('aria-pressed', String(on));
      x.key_.textContent = num;
      x.n_.textContent = n;
      x.nerve.className = 'nerve' + (m < 0.4 ? ' low' : '');
      x.nerve.firstChild.style.width = Math.round(100 * m) + '%';
      x.dataset.tip = `${cap(g.engine ? many(g.engine === true ? g.kind : g.engine, 2) : folk(g.kind, Object.entries(b.heroes?.[g.side] || {}).find(([id]) => 'hero_' + id === g.kind)?.[1]?.name))}${{ ran: ': they are running', back: ': they fall back and take no orders' }[state] || (m < 0.4 ? ': close to running' : '')}. ${g.by === 'you' ? 'You lead them' : 'Your general leads them'}`;
    });
  }
  // Tab: from group to group, the few that count most first (heroes, machines, guns). You see them, and when you lead they are chosen.
  next() {
    const k = this.k,
      L = k.able().sort((x, y) => few(y) - few(x) || (x.engine ? 1 : 0) - (y.engine ? 1 : 0) || x.id - y.id);
    if (!L.length) return;
    const g = L[(L.findIndex((q) => q.id === this.at_) + 1) % L.length];
    this.at_ = g.id;
    if (this.how === 'lead') k.toggle([g.id]);
    this.selWas = [...k.sel].join();
    this.g.stage.fv.go(k.world(g.p), this.up(g), 0.9);
    this.g.sound.play('click', 0.5);
    this.key = '';
  }
  // one card for a group. Twice quickly: all of its kind. With Shift: these too
  card(i) {
    const k = this.k,
      x = btn('', 'oak', { cls: 'fhcard', n: 'group-' + i }, (ev) => {
        const g = x.g,
          t = performance.now(),
          twice = t - (this.lastC || 0) < 380 && this.lastG === g.id;
        this.lastC = t;
        this.lastG = g.id;
        const L = twice ? k.able().filter((q) => q.kind === g.kind) : [g];
        k.toggle(
          L.map((q) => q.id),
          ev.shiftKey,
        );
        this.key = '';
      });
    x.append((x.key_ = h('i.key')), (x.face = h('span.fhface')), (x.n_ = h('b')), (x.nerve = h('span.nerve', {}, h('i'))));
    this.cards.append(x);
    return x;
  }
  way(how) {
    const r = this.k.act({ do: 'fight', id: this.f.id, how });
    if (!r?.ok) return;
    if (how !== 'lead') this.k.sel.clear();
    else {
      if (!this.k.sel.size) this.pick();
      this.selWas = [...this.k.sel].join(); // the picture stays, unless none of them is in it
      this.seen = true;
      this.gone_ = 0;
      this.fresh = false;
    }
    const fv = this.g.stage.fv;
    if (fv && (how === 'watch') !== !!fv.watching) fv.watch(how === 'watch');
    this.g.sound.play(how === 'lead' ? 'horn_near' : 'drum_near', 0.6);
    this.key = '';
  }
  give() {
    const s = this.k.sel;
    if (!s.size || (this.auto && !this.k.groups().some((g) => g.by === 'you'))) return this.way('watch');
    this.b.order({ do: 'give', groups: [...s] });
    s.clear();
    this.g.sound.play('click', 0.6);
    this.key = '';
  }

  // Whoever takes command has somebody to command: the biggest group is chosen, the orders are there at once. Nobody is taken from the general by it.
  pick() {
    const k = this.k,
      worth = (g) => (this.k.fight && this.inside(g) ? 2000 : 0) + (g.engine || g.kind.startsWith?.('hero_') ? 0 : 1000) + (k.sort() === 'walls' && this.shoots(g) ? 0 : 500) + g.alive,
      g = this.b?.over === '' && k.able().sort((x, y) => worth(y) - worth(x) || x.id - y.id)[0];
    if (!g) return;
    k.sel.clear();
    k.sel.add(g.id);
    this.pick0 = g.id;
    this.key = '';
  }
  shoots(g) {
    return ['shot', 'pierce', 'gun', 'siege'].includes(row_of(g.kind)?.role);
  }
  // What is being broken, over the thing itself: how much of it is left, and a jolt at every blow. Also the goal of the ram you have chosen, before its first blow.
  gates(b) {
    const L = [];
    if (!b.sea && b.home && b.over === '' && this.how !== 'leave') {
      const add = (id) => {
        const q = b.w.pieces.get(id);
        if (q && !q.dead && q.hp > 0 && ['gate', 'wall', 'tower', 'keep'].includes(q.kind) && !L.includes(q)) L.push(q);
      };
      const R = this.ram(b);
      if (R?.id) add(R.id);
      [...(b._hit_t || [])].filter(([, t]) => b.t - t < 9).sort((x, y) => y[1] - x[1]).forEach(([id]) => {
        const q = b.w.pieces.get(id);
        if (L.length < 2 && q?.hp < (q?.hp_max || 0) * 0.97) add(id); // a scratch is no news
      });
    }
    this.gauge ||= [0, 1].map(() => {
      const e = h('div.fhgate', { hidden: true }, h('div', {}, h('b'), h('span.fhgbar', {}, h('i'))));
      this.falls.before(e);
      return e;
    });
    this.gauge.forEach((e, i) => {
      const q = L[i];
      e.hidden = !q;
      if (!q) return void (e.q = null);
      const n = Math.max(1, Math.ceil((100 * q.hp) / (q.hp_max || q.hp))),
        t = `${{ gate: 'Gate', wall: 'Wall', tower: 'Tower', keep: 'Hall door' }[q.kind]} ${n}%`;
      if (e.q === q && e.hp > q.hp + 0.01) restart(e.firstChild, 'hit');
      e.hp = q.hp;
      if (e.q !== q || e.was !== t) {
        e.q = q;
        e.was = t;
        e.dataset.n = 'gauge-' + q.kind;
        e.querySelector('b').textContent = t;
        e.querySelector('i').style.width = n + '%';
      }
    });
  }
  waits(b) {
    const t = this.how !== 'leave' && still_word(b, (this.still_ ||= {}));
    if (t) this.tell({ t, good: 0, w: 3, p: b.door });
  }
  // The men at a ram or a tower are shot: said in time, with who can take their place (field.js _recruit takes them from the same party). And when it is too late.
  crew(b) {
    if (!b.home || b.you !== 1 || b.over !== '' || this.how === 'leave' || walls_hold(b) === false) return;
    this.crews ||= new Map();
    for (const e of b.engines || []) {
      if (e.kind !== 'ram' && e.kind !== 'tower') continue;
      const g = b.groups[e.group],
        name = e.kind === 'ram' ? 'the ram' : 'the siege tower',
        was = this.crews.get(e.id) || { told: 0 };
      this.crews.set(e.id, was);
      if (!g || was.told > 1) continue;
      const foot = b.groups.filter((q) => q.side === b.you && q !== g && !q.engine && q.alive > 3 && q.state !== 'rout' && !q.quit && !q.kind.startsWith('hero_') && b._cls(q) !== 4),
        best = foot.sort((x, y) => this.shoots(x) - this.shoots(y) || y.alive - x.alive)[0];
      if (e.state === 'dead') {
        was.told = 2;
        if (!g.alive || g.state === 'rout')
          this.tell({ t: `Nobody is left at ${name}. ${best ? `${cap(folk(best.kind))} can hack the gate: choose them, then Storm.` : 'Fall back while you can.'}`, good: -1, w: 3, p: e.p });
      } else if (!was.told && g.alive <= e.need * 0.7 && b.t - g.hurt_t < 5 && !foot.some((q) => g.party && q.party === g.party)) {
        was.told = 1;
        if (best) this.tell({ t: `They shoot the men at ${name}: ${g.alive} left. Choose it with your ${folk(best.kind)}, then Storm: they push too.`, good: -1, w: 3, p: e.p });
      }
    }
  }
  // the ram you have chosen: what it is told to break, and what it does now
  ram(b) {
    const e = b.engines?.find((e) => e.kind === 'ram' && e.state !== 'dead' && this.k.sel.has(e.group) && b.groups[e.group]?.side === b.you),
      g = e && b.groups[e.group];
    if (!g) return null;
    const id = (e.state === 'work' && !b.w.pieces.get(e.target)?.dead && e.target) || g.plan?.obs?.find((o) => !o.done && o.pid > 0)?.pid || g.party?.piece || 0,
      q = b.w.pieces.get(id),
      what = piece_word(b, q);
    if (!q || q.dead) return g.by === 'you' && !g.way ? { id: 0, t: 'The ram has nothing to break now. Press Storm.' } : null;
    return {
      id,
      t: e.state === 'work' ? `The ram hits ${what}: ${Math.max(1, Math.ceil((100 * q.hp) / (q.hp_max || q.hp)))}% left.` : ['wait', 'stuck'].includes(e.state) ? `The ram stands still. Press Storm, and it goes to ${what}.` : `The ram is on its way to ${what}.`,
    };
  }
  // The last of a fight is seen: when it is nearly decided the eye goes to where they still fight. Whoever has just moved it himself keeps it, and nobody is asked twice.
  finale(b) {
    const cam = this.g.stage.cam,
      fv = this.g.stage.fv,
      came = (s) => Object.entries(b.tally?.[s]?.came || {}).reduce((n, [k, v]) => n + (k.startsWith('hero_') ? 0 : v), 0);
    if (b.sea || this.fin === b || this.q || !fv || b.over !== '' || !met(b) || this.g.settings.fightcam === false) return;
    if (![0, 1].some((s) => heads(b, s) < came(s) * 0.4)) return;
    if (fv.watching) return void (this.fin = b);
    if (this.ui.menu || this.ui.big || this.ui.orders.aim || cam.man || !(cam.acts() > 6)) return;
    this.fin = b;
    fv.watch(true);
  }
  // The long way to the wall: one press, and the clock runs until the first shot. The same steps as ever, only faster.
  walk(b) {
    const on = b.over === '' && !b.sea && b.last_blow === 0 && b.t > 2 && !this.q && this.how !== 'leave' && !this.k.rush;
    if (this.skipE.hidden === on) this.skipE.hidden = !on;
  }
  // still the group that was chosen for you
  get auto() {
    return this.pick0 >= 0 && this.k.sel.size === 1 && this.k.sel.has(this.pick0);
  }
  // One order at the right moment. In the first raid of a game when the gate falls; in the open once, in your first fight there.
  hints(b) {
    const k = this.k,
      s = this.g.settings,
      did = k.did.order || 0;
    if (this.hint && (this.hint.did !== did || b.t > this.hint.to || this.how !== 'lead' || b.over !== '')) {
      if (this.hint.once) {
        s.fhinted = 1; // seen to its end, or followed
        saveSettings(this.g.saves.store, s);
      }
      this.hint = null;
      this.key = '';
    }
    if (this.hint || this.how !== 'lead' || this.q || b.sea || b.over !== '') return;
    const x = k.c.play?.open?.x,
      L = k.able().filter((g) => k.sel.has(g.id)),
      say = (id, to, t) => (this.hint = { n: id, t, did, to: b.t + to });
    if (k.sort() === 'walls') {
      if (!x?.bar || !k.c.play.open.on || this.barred === x.bar || !b.w?.pieces.get(x.bar)?.dead) return;
      this.barred = x.bar;
      // all who fight hand to hand: one press sends them
      if (!L.length || this.auto) {
        for (const g of k.able()) if (!this.shoots(g) && !g.engine) k.sel.add(g.id);
      }
      return void say('attack', 25, 'The gate is down! Press "Run out" and meet them there.');
    }
    if (k.sort() !== 'open' || s.fhinted || !L.length) return;
    let g = L[0];
    const up = (q) => q.alive > 0 && q.state !== 'rout' && !q.quit && !q.engine,
      mid = (S) => {
        let x = 0,
          y = 0,
          m = 0;
        for (const q of b.groups)
          if (q.side === S && up(q)) {
            x += q.p.x * q.alive;
            y += q.p.y * q.alive;
            m += q.alive;
          }
        return { x: x / (m || 1), y: y / (m || 1) };
      },
      they = b.groups.filter((q) => q.side !== b.you && up(q)),
      held = they.some((q) => q.busy > 0.15) && b.groups.some((q) => q.side === b.you && q !== g && up(q) && q.busy > 0.15),
      near = Math.min(...they.map((q) => Math.hypot(q.p.x - g.p.x, q.p.y - g.p.y)));
    // still the choice that was made for you: then whoever is free and fights hand to hand, horses first
    if (held && this.auto && (this.shoots(g) || g.busy > 0.1)) {
      const free = k.able().filter((q) => q.state === 'work' && !q.engine && !this.shoots(q) && !(q.busy > 0.1) && !q.kind.startsWith?.('hero_')),
        horse = (q) => (['shock', 'raider'].includes(row_of(q.kind)?.role) ? 100 : 0);
      g = free.sort((x, y) => horse(y) + y.alive - horse(x) - x.alive || x.id - y.id)[0] || g;
      if (!this.shoots(g) && !(g.busy > 0.1)) {
        k.sel.clear();
        k.sel.add((this.pick0 = g.id));
      }
    }
    if (g.busy > 0.1 || g.state !== 'work' || !they.length) return;
    if (held && !this.shoots(g)) {
      const u = mid(b.you),
        t = mid(1 - b.you),
        side = (g.p.x - t.x) * -(t.y - u.y) + (g.p.y - t.y) * (t.x - u.x); // as _o_round in field.js
      say(side < 0 ? 'round-L' : 'round-R', 12, `Their front is busy. Press "Round ${side < 0 ? 'left' : 'right'}": into their back!`);
    } else if (near < 13 && !this.shoots(g) && b.t > 12) say('attack', 12, 'They are close. Press "Attack": whoever strikes first strikes harder.');
    if (this.hint) this.hint.once = 1;
  }
  // When all the chosen men walk out of the picture the view goes after them. Never against the hand: whoever moves the view himself away from them has it his way until he has seen them again.
  follow(b) {
    const st = this.g.stage,
      cam = st.cam,
      k = this.k;
    if (this.how !== 'lead' || !k.sel.size || this.g.settings.fightcam === false || this.ui.menu || this.ui.big || this.ui.orders.aim)
      return;
    if (cam.move || cam.eye || cam.man) return void (this.eyeAt = null);
    const F = cam.focus,
      E = this.eyeAt,
      hand =
        cam.drag ||
        cam.keys.size ||
        (E && (Math.hypot(E.x - F.x, E.y - F.y) > 0.4 || Math.abs(E.d - cam.dist) > 1 || Math.abs(E.w - cam.yaw) > 0.03));
    this.eyeAt = { x: F.x, y: F.y, d: cam.dist, w: cam.yaw };
    const L = k.able().filter((g) => k.sel.has(g.id));
    if (!L.length) return;
    const n = performance.now(),
      key = [...k.sel].join();
    // chosen just now (also when you take command): the eye goes to them, unless they are seen already
    if (key !== this.selWas) {
      this.selWas = key;
      this.seen = !hand;
      this.gone_ = hand ? 0 : n - 500;
      this.fresh = !hand; // chosen just now they stand near the middle, later anywhere in the picture will do
    }
    if (n < (this.lookT || 0)) return;
    this.lookT = n + 240;
    if (L.some((g) => this.inside(g, this.fresh ? 0.22 : 0))) {
      this.fresh = false;
      this.seen = true;
      this.gone_ = 0;
      return;
    }
    if (hand) this.seen = false; // the view went away from them, not they from the view
    if (!this.seen) return;
    this.gone_ ||= n;
    if (n - this.gone_ < 500) return;
    this.gone_ = 0;
    this.fresh = false;
    this.go_to(L);
  }
  // seen: in the free part of the picture, not behind the bar and not behind a wall
  inside(g, rim = 0) {
    const st = this.g.stage,
      p = this.k.world(g.p),
      s = st.screen_of(p, 0.8);
    return !!s && !s.behind && s.x > 40 + innerWidth * rim && s.x < innerWidth * (1 - rim) - 40 && s.y > 150 + innerHeight * rim * 0.6 && s.y < innerHeight - 210 && st.cam.dist < 75 && !(this.b.home && performance.now() - (this.wentT || -1e5) > 8000 && st.fv?.hid_(p, this.up(g)));
  }
  up(g) {
    const b = this.b,
      i = g.men?.find((q) => b.act[q] < 9),
      p = this.k.world(g.p);
    return Math.max(1, (i >= 0 ? b.pz?.[i] || 0 : 0) - (this.g.stage.w?.height?.(p) || 0) + 1);
  }
  go_to(L) {
    const g = [...L].sort((x, y) => y.alive - x.alive)[0]; // the biggest of them: the middle of men who stand apart is an empty field
    const F = L.filter((q) => Math.hypot(q.p.x - g.p.x, q.p.y - g.p.y) < 14);
    let x = 0,
      y = 0,
      m = 0;
    for (const q of F) {
      x += q.p.x * q.alive;
      y += q.p.y * q.alive;
      m += q.alive;
    }
    this.wentT = performance.now(); // no better view was found: for walls alone it does not turn again and again
    this.g.stage.fv.go(this.k.world({ x: x / m, y: y / m }), this.up(g));
  }

  // ----- orders for the chosen -----
  strip(b) {
    const k = this.k,
      on = k.sel.size > 0 && this.how !== 'leave',
      [L, M] = on ? orders_for(k) : [[], []],
      S = on ? k.able().filter((g) => k.sel.has(g.id)) : [],
      key = on
        ? [...k.sel].join() +
          this.more +
          this.hint?.n +
          this.ui.orders.aim +
          [...L, ...M].map((q) => q.n).join() +
          S.map((g) => (g.form || 'line') + g.order?.do).join() +
          k.able().length
        : '';
    if (key === this.keyO) return;
    this.keyO = key;
    this.orders.hidden = !on;
    if (!on) return void (this.more = false);
    const one = (q) =>
      btn(
        q.t,
        'oak',
        {
          ic: q.pic,
          icSize: 18,
          cls: 'fho' + (this.hint?.n === q.n ? '.calls' : ''),
          tip: q.tip,
          n: 'order-' + q.n,
          picked: q.aim
            ? this.ui.orders.aim === q.aim
            : q.form
              ? S.every((g) => (g.form || 'line') === q.form)
              : q.cmd?.do && S.every((g) => g.order?.do === q.cmd.do && !g.order.done && q.cmd.do !== 'back'),
        },
        () => {
          this.pick0 = -1;
          if (q.aim) this.ui.orders.aim = this.ui.orders.aim === q.aim ? '' : q.aim;
          else if (q.work) {
            const r = b.order(q.cmd);
            if (!r.ok) this.ui.say(r.why, true);
            this.g.sound.play(r.ok ? (q.n === 'duel' ? 'horn_near' : 'oil') : 'no', 0.6);
          } else
            k.tell(
              typeof q.cmd === 'function' ? q.cmd() : q.form && !b.sea && S.every((g) => g.form === q.form) ? { do: 'form', form: 'line' } : q.cmd,
            );
          this.key = '';
        },
      );
    fill(
      this.orders,
      this.more ? h('div.row', {}, ...M.map(one)) : null,
      h(
        'div.row',
        {},
        S.length < k.able().length
          ? btn(`Choose all ${k.able().length}`, 'oak', { cls: 'fho', n: 'order-all', tip: `Now ${S.length === 1 ? 'one group listens' : `${S.length} groups listen`}. After this the next order is for everybody` }, () => {
              this.pick0 = -1;
              for (const g of k.able()) k.sel.add(g.id);
              this.key = '';
            })
          : null,
        ...L.map(one),
        btn(this.more ? 'Less' : 'More', 'oak', { cls: 'fho', n: 'order-more', picked: this.more }, () => {
          this.more = !this.more;
          this.key = '';
        }),
      ),
    );
  }

  // ----- the four powers -----
  dress_row() {
    this.P = [0, 1, 2, 3].map((i) => {
      const e = btn('', 'none', { cls: 'fhp', n: 'power-' + i }, () => this.press(i));
      e.addEventListener('pointerenter', () => (this.over = i));
      e.addEventListener('pointerleave', () => this.over === i && (this.over = -1));
      e.append(
        (e.disc = h('span.fhdisc', {}, (e.sign = h('span.fhsign')), (e.sweep = h('i.fhsweep')), (e.wait = h('b.fhwait')))),
        h('i.key', {}, 'ZXCV'[i]),
        (e.name_ = h('span.fhname')),
        (e.no_ = h('small.fhno')),
      );
      e.style.setProperty('--i', i);
      return e;
    });
    this.over = -1;
    this.moreP = h('div.fhmore');
    // the deed of whoever leads, once in a fight: there only when somebody of name is on the field
    this.H = btn('', 'none', { cls: 'fhp.fhhero', n: 'power-hero' }, () => this.press('hero'));
    this.H.append(
      (this.H.disc = h('span.fhdisc', {}, h('span.fhsign', {}, ic('crownlord', 38)))),
      h('i.key', {}, 'B'),
      (this.H.name_ = h('span.fhname')),
    );
    this.H.addEventListener('pointerenter', () => (this.over = 'hero'));
    this.H.addEventListener('pointerleave', () => this.over === 'hero' && (this.over = -1));
    this.H.id_ = 'hero';
    this.duel = btn('', 'oak', { cls: 'fhduel', ic: 'swords', icSize: 18, n: 'duel', tip: 'Duel' }, () => {
      const r = this.how === 'lead' && this.b.order({ do: 'duel' }, this.b.you);
      if (!r) return;
      this.key = '';
      this.g.sound.play(r.ok ? 'horn_near' : 'no', 0.6);
      if (!r.ok) this.ui.say(r.why || 'Not now.', true);
    });
    fill(this.row, ...this.P, this.H, this.duel, this.moreP);
  }
  rows() {
    const b = this.b;
    if (!b || b.over !== '') return [];
    const R = [...(b.powers?.(b.you) || [])]; // a copy: the battle keeps its own rows for half a second
    if (b.sea) for (const q of R) q.good = q.ok && good_at_sea(b, b.you, q.id);
    const own = R[3] ? boon_fight(this.k.c, this.f) : []; // the powers of your house, as small buttons beside the four
    if (own.length) R[3] = { ...R[3], more: [...own, ...(R[3].more || [])] };
    return R;
  }
  powers(b) {
    const lead = this.how === 'lead',
      R = lead ? this.rows() : [],
      Q = lead && !b.sea && b.over === '' ? hero_button(b, b.you) : null; // he stands there also where no powers are
    this.row.hidden = !R.length && !Q;
    this.say_.hidden = this.row.hidden;
    this.el.classList.toggle('bare', this.row.hidden && !this.q); // the orders stand where they stand above the powers, so a click meant for one never lands on the other
    if (this.row.hidden) return;
    this.P.forEach((e, i) => (e.hidden = !R[i]));
    // only one of them may call for you
    const best = this.hint || this.q ? null : R.find((q) => q.ok && q.good) || (Q?.good ? Q : null),
      aim = this.ui.orders.aim;
    R.slice(0, 4).forEach((q, i) => {
      const e = this.P[i],
        st = q.ok ? (q === best ? 'best' : 'ready') : q.wait > 0 ? 'wait' : q.left <= 0 ? 'gone' : 'no',
        key = q.id + st + (aim === 'power:' + q.id);
      if (e.keyP !== key) {
        if (e.st === 'wait' && q.ok) {
          restart(e.disc, 'back_');
          this.g.sound.play('coin', 0.25, 1.4);
        }
        e.keyP = key;
        e.st = st;
        e.className = `k none fhp ${st} p-${q.id}${aim === 'power:' + q.id ? ' aims' : ''}`;
        if (e.id_ !== q.id) {
          e.id_ = q.id;
          e.sign.innerHTML = SIGN[q.id] || SIGN.charge;
          e.name_.textContent = q.name;
          e.dataset.power = q.id;
        }
      }
      const again = q.wait > 0 ? q.wait : 0,
        top = (e.most = again ? Math.max(e.most || 0, again) : 0);
      e.sweep.style.setProperty('--p', again ? (again / top) * 360 + 'deg' : '0deg');
      const w = again ? String(Math.ceil(again)) : q.left < 9 && q.left > 1 ? '' : '';
      if (e.wait.textContent !== w) e.wait.textContent = w;
      const no = q.ok || again ? '' : short(q);
      if (e.no_.textContent !== no) e.no_.textContent = no;
    });
    this.H.hidden = !Q;
    if (!Q) this.duel.hidden = true;
    if (Q) {
      const st = Q.ok ? (Q === best ? 'best' : 'ready') : 'gone',
        d = duel_button(b, b.you),
        key = [st, Q.name, Q.who, d?.ok && d.odds].join();
      if (this.H.keyP !== key) {
        this.H.keyP = key;
        this.H.className = `k none fhp fhhero ${st}`;
        this.H.name_.textContent = Q.name;
        if (this.H.who !== Q.who) fill(this.H.disc, this.ui.folk.pics.pic((this.H.who = Q.who), { size: 56 }));
        this.duel.hidden = !d?.ok;
        if (d?.ok) this.duel.dataset.tip = `Call ${d.foe} out. ${d.name} wins about ${d.odds} in 10`;
      }
    }
    const extra = (R[3]?.more || []).filter((q) => q.left > 0),
      mk = extra.map((q) => q.id + q.ok).join();
    if (mk !== this.keyP) {
      this.keyP = mk;
      fill(
        this.moreP,
        ...extra
          .slice(0, 6)
          .map((q) =>
            btn(
              '',
              'none',
              { cls: 'fhx' + (q.ok ? '' : '.no'), n: 'power-more-' + q.id, html: SIGN[q.id], tip: `${q.name}. ${q.ok ? q.words : q.why}` },
              () => this.press(q.id),
            ),
          ),
      );
    }
    const q = this.over === 'hero' ? Q : R[this.over] || null,
      a = aim.startsWith('power:') && this.row_of(aim.slice(6)),
      t = a
        ? `${a.name}: click where it shall fall, or press again.`
        : q
          ? q.ok
            ? `${q.name}. ${q.words}`
            : `${q.name}. ${q.why || 'Not now.'}`
          : best
            ? this.hint?.t || (b.sea && ADVICE_SEA[best.id]) || ADVICE[best.id] || `Now is a good moment: ${lower(best.name)}!`
            : this.hint?.t || (!b.sea && b.home && (storm_word(b, (this.storm_ ||= {})) || this.ram(b)?.t)) || '';
    if (t !== this.sayIs) {
      this.sayIs = t;
      this.say_.textContent = t;
      this.say_.classList.toggle('now', !a && !q && !!(best || this.hint));
    }
  }
  row_of(id) {
    if (id === 'hero') return this.b?.sea || this.b?.over !== '' ? null : hero_button(this.b, this.b.you);
    const R = this.rows();
    return typeof id === 'number' ? R[id] : R.find((q) => q.id === id) || R[3]?.more?.find((q) => q.id === id);
  }
  press(id, p) {
    const q = this.row_of(id),
      e = [...this.P, this.H].find((x) => x.id_ === q?.id),
      O = this.ui.orders,
      name = q && 'power:' + q.id;
    if (!q || this.how !== 'lead') return;
    if (!q.ok) {
      if (e) restart(e, 'shakes');
      this.g.sound.play('no', 0.5);
      this.ui.say(q.why || 'Not now.', true);
      return;
    }
    // a blow that falls on a place: the next click says where. The same button again: the general picks it.
    if (q.strike && !p && O.aim !== name) {
      O.aim = name;
      this.g.sound.play('click', 0.6);
      this.key = '';
      return;
    }
    O.aim = '';
    this.over = -1; // the line belongs to the next thing
    const sel = this.k.able().filter((g) => this.k.sel.has(g.id)),
      b = this.b,
      own = q.id === 'charge' && sel.length && !this.auto ? { groups: sel.map((g) => g.id) } : {},
      r = q.house ? this.k.act(q.house) : b.order({ do: 'power', power: q.id, ...own, ...(p ? { p } : {}) });
    this.key = '';
    if (!r?.ok) {
      if (e) restart(e, 'shakes');
      this.g.sound.play('no', 0.5);
      return void this.ui.say(r?.why || 'Not now.', true);
    }
    this.k.did.power = (this.k.did.power || 0) + 1;
    const C = CALL[q.id] || CALL[''];
    if (e) {
      e.most = 0;
      restart(e, 'goes');
    }
    this.call.textContent = C[0] || q.name + '!';
    this.call.className = 'fhcall c-' + q.id;
    this.call.hidden = false;
    restart(this.call, 'in');
    clearTimeout(this.callT);
    this.callT = setTimeout(() => (this.call.hidden = true), 1500);
    for (const [s, v] of C.slice(1)) this.g.sound.play(s, v);
    if (this.g.settings.shake !== false && !q.strike) restart(this.ui.root, 'fhjolt');
  }
  aimed(m) {
    const id = this.ui.orders.aim.slice(6),
      at = this.g.stage.ground_at(m);
    if (at) this.press(id, this.k.local(at));
  }

  // ----- on the land: the ring you aim with, blows on their way, the place a question is about -----
  over_land() {
    const st = this.g.stage,
      b = this.b,
      k = this.k,
      aim = this.ui.orders.aim;
    if (this.q?.p) this.put(this.pin, k.world(this.q.p), 1.2);
    // the bar over a wall: only in the free part of the picture, never over a card or a button
    for (const e of this.gauge || [])
      if (e.q && !e.hidden) {
        const y = (e.q.h || 2) + 1.4,
          s = st.screen_of(k.world(e.q.p), y),
          low = s && (s.x < 400 || s.x > innerWidth - 290 ? 290 : 240);
        this.put(e, k.world(e.q.p), y, 150);
        if (s && (s.x < 60 || s.x > innerWidth - 60 || s.y < 60 || s.y > innerHeight - low)) e.style.visibility = 'hidden';
      }
    const q = aim.startsWith('power:') ? this.row_of(aim.slice(6)) : null,
      at = q && this.ui.hands?.over && st.ground_at(this.ui.hands.m);
    this.ring.hidden = !at;
    if (at) this.circle(this.ring, at, q.r || 6);
    const S = b.strikes || [];
    while (this.falls.children.length < S.length) this.falls.append(h('div.fhfall', {}, h('b')));
    while (this.falls.children.length > S.length) this.falls.lastChild.remove();
    S.forEach((x, i) => {
      const e = this.falls.children[i];
      e.className = 'fhfall ' + (x.side === b.you ? 'good' : 'bad');
      this.put(e.firstChild, k.world(x.p), 0.5);
      const t = String(Math.max(0, Math.ceil(x.at - b.t)));
      if (e.firstChild.textContent !== t) e.firstChild.textContent = t;
    });
  }
  put(e, p, y, top = 130) {
    const s = this.g.stage.screen_of(p, y),
      off = !s || s.behind;
    e.style.visibility = off ? 'hidden' : '';
    if (!off) e.style.transform = `translate(${clamp(s.x, 40, innerWidth - 40).toFixed(1)}px,${clamp(s.y, top, innerHeight - 190).toFixed(1)}px)`;
  }
  // a circle on the ground as the eye sees it
  circle(e, p, r) {
    const st = this.g.stage,
      P = [0, 1, 2, 3].map((i) =>
        st.screen_of({ x: p.x + r * Math.cos((i * Math.PI) / 2 - st.cam.yaw), y: p.y + r * Math.sin((i * Math.PI) / 2 - st.cam.yaw) }, 0.1),
      ),
      w = Math.hypot(P[0].x - P[2].x, P[0].y - P[2].y),
      H = Math.hypot(P[1].x - P[3].x, P[1].y - P[3].y),
      x = (P[0].x + P[2].x) / 2,
      y = (P[1].y + P[3].y) / 2;
    e.style.cssText = `width:${w.toFixed(0)}px;height:${H.toFixed(0)}px;transform:translate(${(x - w / 2).toFixed(1)}px,${(y - H / 2).toFixed(1)}px)`;
  }

  // ----- keys: Z X C V, B, G, T; 1 and 2 answer a question, and nothing else does. True = used up -----
  fightKey(k) {
    const i = 'zxcv'.indexOf(k);
    if (this.q && (k === '1' || k === '2')) {
      if (performance.now() - this.asked > 1500) this.answer(+k - 1); // whoever was about to choose a group has not answered yet
      return true;
    }
    if (k === 'enter' && !this.skipE.hidden) {
      this.k.rush = this.b;
      return true;
    }
    if (i >= 0) {
      this.press(i);
      return true;
    }
    if (k === 'tab') this.next();
    else if (k === 'b' && this.how === 'lead') this.press('hero');
    else if (k === 'g' && this.how === 'lead') this.give();
    else if (k === 't' && this.how !== 'lead') this.way('lead');
    else return false;
    return true;
  }
}
const heart = (b, g) => clamp((g.nerve ?? 1) / (b.sea ? 1 : g.nerve0 || 0.6), 0, 1);
function restart(e, c) {
  e.classList.remove(c);
  void e.offsetWidth;
  e.classList.add(c);
}

const CSS = `
#ui.play.war .cards, #ui.play.war .newslines > :not(.bad, .red) { display:none; } #ui.play.war .note { top:auto; bottom:236px; } #ui.play.war .pmapin .playcard:not([hidden]) { display:block; } #ui.play.war:has(.veil .pgframe) .fhtop { display:none; }
.fhtop { position:absolute; left:50%; top:10px; transform:translateX(-50%); display:flex; flex-direction:column; align-items:center; gap:8px; pointer-events:none !important; z-index:4; } .fhtop[hidden], .fhlow[hidden], .fhleft[hidden], .fhask[hidden], .fhorders[hidden], .fhpowers[hidden], .fhcall[hidden], .fhend[hidden], .fhring[hidden], .fhpin[hidden], .fhline[hidden], .fhskip[hidden], .fhsay[hidden] { display:none; }
.fhrope { display:flex; align-items:center; gap:14px; padding:7px 14px 8px; border-width:2px; border-radius:12px; }
.fhside { display:flex; align-items:center; gap:9px; width:122px; } .fhside.he { flex-direction:row-reverse; text-align:right; } .fhside > div { min-width:0; } .fhside small { display:block; font:400 14px/1.1 Palatino,serif; color:var(--cream2); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:80px; } .fhside b { display:block; font:400 26px/1 Luminari,Palatino,serif; color:#fff0cf; font-variant-numeric:tabular-nums; } .fhside b.less { animation:fhless .5s; } @keyframes fhless { 0% { color:#ff8a63; transform:scale(1.12); } }
.fhmid { width:360px; text-align:center; } .fhbar { position:relative; height:13px; border-radius:7px; background:linear-gradient(#d4583a,#8f2518); box-shadow:inset 0 2px 4px rgba(0,0,0,.5),0 0 0 1.5px #2a1406,0 0 0 2.5px #b98a43; margin:3px 0 6px; } .fhfill { position:absolute; left:0; top:0; bottom:0; border-radius:7px 0 0 7px; background:linear-gradient(#7fb4dd,#2f689b); box-shadow:inset 0 2px 3px rgba(255,255,255,.3); transition:width .6s ease-out; } .fhhalf { position:absolute; left:50%; top:-3px; bottom:-3px; width:2px; margin-left:-1px; background:rgba(255,240,205,.55); } .fhknot { position:absolute; top:50%; width:15px; height:15px; margin:-7.5px; transform:rotate(45deg); background:linear-gradient(135deg,#fff0c4,#c08a35); box-shadow:0 0 0 1.5px #3a200c,0 2px 4px rgba(0,0,0,.6); transition:left .6s ease-out; }
.fhword { font:400 21px/1.1 Luminari,Palatino,serif; color:#fff0cf; text-shadow:0 1px 2px #000; } .fhtop[data-w=good] .fhword { color:#bfe08a; } .fhtop[data-w=bad] .fhword { color:#ff9d7c; } .fhwhy { font:400 15px/1.2 Palatino,serif; color:var(--cream); min-height:18px; } .fhodds { font:400 14px/1.15 Palatino,serif; color:var(--cream2); } .fhodds:empty { display:none; }
.fhline button { pointer-events:auto; margin:-2px -8px -2px 12px; } .fhline { padding:6px 20px 8px; border-radius:20px; font:700 18px/1.15 Palatino,serif; color:#fff3d9; background:rgba(26,13,4,.8); box-shadow:0 0 0 1.5px rgba(217,171,87,.75),0 4px 12px rgba(0,0,0,.4); } .fhline.good { box-shadow:0 0 0 2px #93bb55,0 4px 12px rgba(0,0,0,.4); } .fhline.bad { background:rgba(74,14,6,.86); box-shadow:0 0 0 2px #e8735a,0 4px 12px rgba(0,0,0,.4); } .fhline.in { animation:fhdrop .22s ease-out; } @keyframes fhdrop { from { transform:scale(.9); opacity:0; } }

.fhlow { display:flex; flex-direction:column; align-items:center; gap:7px; pointer-events:none !important; } .fhlow > * { pointer-events:auto; }
.fhsay { min-height:22px; pointer-events:none !important; font:600 16px/1.2 Palatino,serif; color:#fff0cf; text-shadow:0 1px 3px #000,0 0 8px #000; text-align:center; max-width:470px; } .fhsay.now { color:#ffe08c; }
.fhpowers { position:relative; display:flex; gap:12px; align-items:flex-start; min-height:134px; } .fhlow.bare:has(.fhorders:not([hidden])) { padding-bottom:170px; } .k.none.fhp { width:104px; flex-direction:column; gap:5px; justify-content:flex-start; }
.fhdisc { --c:#7b4a1c; position:relative; width:74px; height:74px; border-radius:50%; display:grid; place-items:center; color:#fff3d6; background:radial-gradient(circle at 38% 26%,color-mix(in srgb,var(--c),#fff 34%),var(--c) 56%,color-mix(in srgb,var(--c),#000 45%)); box-shadow:0 0 0 3px #f0cd85,0 0 0 5px #5d3b12,0 5px 13px rgba(8,3,0,.65); transition:transform .12s,filter .2s; } .fhsign { width:42px; height:42px; filter:drop-shadow(0 2px 2px rgba(0,0,0,.55)); }
.p-rally .fhdisc { --c:#2f689b; } .p-charge .fhdisc { --c:#a63324; } .p-reserve .fhdisc { --c:#5f7d35; } .p-smoke .fhdisc { --c:#66707a; } .p-volley .fhdisc, .p-broadside .fhdisc { --c:#8a5a1c; } :is(.p-barrage,.p-airstrike,.p-shipfire,.p-missile,.p-paradrop,.p-drones,.p-orbital,.p-decoys) .fhdisc { --c:#5a4a86; }
.fhname { font:400 17px/1.05 Luminari,Palatino,serif; color:var(--gold); text-shadow:0 1px 2px #000,0 0 7px #000; text-align:center; } .fhno { font:600 14px/1 Palatino,serif; color:#ffc9a8; text-shadow:0 1px 2px #000,0 0 6px #000; white-space:nowrap; } .fhno:empty { display:none; } .k.oak.fhcard.few { border-color:#8fd0ff; background:linear-gradient(#35566f,#1c3040); } .k.oak.fhcard.few.mine { border-color:#ffd877; } .k.oak.fhcard.few.on { background:linear-gradient(#e0aa4e,#9c6420); } .fhgate { position:absolute; left:0; top:0; pointer-events:none; } .fhgate[hidden] { display:none; } .fhgate > div { position:absolute; transform:translate(-50%,-100%); width:112px; padding:3px 7px 6px; border-radius:6px; background:rgba(26,13,4,.82); box-shadow:0 0 0 1.5px #d9ab57; text-align:center; } .fhgate b { font:700 15px/1.2 Palatino,serif; color:#fff0cf; } .fhgbar { display:block; height:8px; margin-top:2px; border-radius:4px; background:#3a1a10; overflow:hidden; } .fhgbar i { display:block; height:100%; background:linear-gradient(#ffb35a,#d0582a); transition:width .25s; } .fhgate .hit { animation:fhgate .3s; } @keyframes fhgate { 0% { box-shadow:0 0 0 4px #fff3c4; margin-top:5px; } 50% { margin-top:-4px; } } .k.brass.fhskip { pointer-events:auto; } .fhleft > .k.sm { align-self:flex-start; padding-left:44px; } .fhp .key { left:12px; top:-3px; z-index:2; width:23px; height:23px; display:grid; place-items:center; border-radius:50%; background:#2a1406; box-shadow:0 0 0 1.5px #d9ab57; color:#fff0cf; font:700 14px/1 Palatino,serif; }
.fhp:hover:not(.gone) .fhdisc { transform:translateY(-3px) scale(1.04); } .fhp:active .fhdisc { transform:translateY(2px) scale(.93); } .fhp:is(.no,.gone,.wait) .fhsign { opacity:.42; } .fhp:is(.no,.gone) .fhdisc { filter:saturate(.25) brightness(.62); } .fhp:is(.no,.gone) .fhname { opacity:.75; } .fhp.gone .fhdisc { box-shadow:0 0 0 3px #8d7a55,0 0 0 5px #3a2a14; }
.fhsweep { position:absolute; inset:0; border-radius:50%; background:conic-gradient(rgba(8,3,0,.72) var(--p,0deg),transparent 0); } .fhwait { position:absolute; font:400 28px/1 Luminari,Palatino,serif; color:#fff; text-shadow:0 1px 4px #000; }
.fhp.best .fhdisc { animation:fhbest 1.1s ease-in-out infinite; } @keyframes fhbest { 0%,100% { box-shadow:0 0 0 4px #ffe49a,0 0 0 6px #6b4518,0 0 14px 3px rgba(255,208,100,.55); } 50% { transform:scale(1.07); box-shadow:0 0 0 5px #fff3c4,0 0 0 7px #6b4518,0 0 32px 12px rgba(255,208,100,.85); } } .fhpowers:has(.best) .ready .fhdisc { filter:saturate(.75) brightness(.8); } .fhp.aims .fhdisc { box-shadow:0 0 0 4px #fff,0 0 22px 8px rgba(255,150,90,.8); }
.fhp.goes .fhdisc { animation:fhgo .5s cubic-bezier(.2,1.7,.4,1); } @keyframes fhgo { 0% { transform:scale(.76); filter:brightness(2.4); } 45% { transform:scale(1.2); filter:brightness(1.5); } } .fhp.goes::after { content:""; position:absolute; left:15px; top:0; width:74px; height:74px; border-radius:50%; border:5px solid #ffe49a; animation:fhwave .7s ease-out forwards; pointer-events:none; } @keyframes fhwave { to { transform:scale(3.1); opacity:0; border-width:1px; } } .k.none.fhhero { position:absolute; right:100%; top:10px; margin-right:2px; width:92px; } .fhpowers { min-height:112px; } .fhpowers > [hidden] { display:none; } .fhhero .fpic { border-radius:50%; overflow:hidden; } .k.oak.fhduel { position:absolute; right:100%; top:-26px; margin-right:-4px; width:36px; height:36px; padding:0; border-radius:50%; justify-content:center; } .fhhero .fhdisc { --c:#a87618; width:60px; height:60px; } .fhhero .fhsign { display:grid; place-items:center; } .fhhero.goes::after { left:16px; width:60px; height:60px; } .fhhero .fhname { font-size:15px; } .fhask.shakes, .fhp.shakes { animation:fhno .3s; } @keyframes fhno { 25% { transform:translateX(-7px); } 60% { transform:translateX(6px); } } .fhdisc.back_ { animation:fhgo .45s ease-out; }
.fhmore { position:absolute; left:100%; top:8px; margin-left:4px; display:grid; grid-template-rows:36px 36px; grid-auto-flow:column; gap:7px; } .k.none.fhx { width:36px; height:36px; padding:7px; border-radius:50%; color:#fff3d6; background:#5a4a86; box-shadow:0 0 0 2px #d9ab57,0 2px 6px rgba(0,0,0,.6); } .fhx.no { filter:saturate(.2) brightness(.6); } .fhx .ico { width:100%; height:100%; }
.fhask { width:500px; box-sizing:border-box; padding:9px 20px 10px; text-align:center; pointer-events:auto; } .fhask h3 { font-size:22px; margin:0 0 7px; } .fhtwo { display:flex; gap:14px; } .k.fhans { flex:1; min-height:44px; font-size:18px; padding:5px 24px 7px; } .k.fhans .key { left:9px; top:7px; font-size:14px; } .fhans.best { box-shadow:0 0 0 3px #ffe08c,0 0 18px rgba(255,200,80,.7),inset 0 1px 0 #fff0c4; } .fhleftt { height:6px; margin:9px 0 0; border-radius:3px; background:rgba(80,45,14,.25); overflow:hidden; } .fhleftt i { display:block; height:100%; background:linear-gradient(90deg,#c08a35,#a63324); transform-origin:left; } .fhhint { font-size:14px; } .fhask.in { animation:fhrise .28s cubic-bezier(.2,1.3,.4,1); } @keyframes fhrise { from { transform:translateY(46px) scale(.94); opacity:0; } }
.fhorders { display:flex; flex-direction:column; gap:6px; padding:7px 9px; border-width:2px; max-width:632px; box-sizing:border-box; } .fhorders .row { justify-content:center; gap:5px; flex-wrap:wrap; } .k.oak.fho.calls { animation:fhcalls 1s ease-in-out infinite; } @keyframes fhcalls { 0%,100% { box-shadow:0 0 0 2px #ffe49a,0 0 8px 2px rgba(255,208,100,.6); } 50% { box-shadow:0 0 0 3px #fff3c4,0 0 20px 8px rgba(255,208,100,.9); } } .k.oak.fho { height:36px; padding:3px 8px 5px; font-size:15px; gap:4px; white-space:nowrap; }

.fhleft { position:absolute; left:16px; bottom:14px; width:344px; display:flex; flex-direction:column; gap:8px; pointer-events:none !important; } .fhleft > * { pointer-events:auto; } .fhlead { display:flex; align-items:center; gap:7px; padding:7px 10px 8px 14px; border-width:2px; flex-wrap:wrap; } .fhlead > .fhwho { flex:1 1 165px; min-width:0; } .fhwho b { display:block; font:400 19px/1.1 Luminari,Palatino,serif; color:var(--gold); white-space:nowrap; } .fhwho span { display:block; font:400 14px/1.15 Palatino,serif; color:var(--cream2); } .fhlead .k { flex:none; white-space:nowrap; } .fhlead .k:has(.key) { padding-left:27px; } .fhlead .k .key { left:9px; top:50%; transform:translateY(-50%); font-size:15px; opacity:.8; }
.fhcards { display:flex; flex-wrap:wrap; gap:5px; } @media (max-width:1330px) { .fhcards { max-width:245px; } } .k.oak.fhcard { position:relative; width:45px; height:62px; padding:8px 0 9px; flex-direction:column; gap:0; justify-content:center; border-width:2px; border-color:#6b4a22; opacity:.9; } .fhcard b { font:700 15px/1 Palatino,serif; } .fhcard[hidden] { display:none; } .fhleft.asks .fhcard .key { visibility:hidden; } .fhface { display:flex; } .fhcard .key { left:3px; top:1px; font-size:14px; } .k.oak.fhcard.mine { border-color:#ffd877; opacity:1; box-shadow:0 0 7px rgba(255,205,100,.55); } .k.oak.fhcard.on { background:linear-gradient(#e0aa4e,#9c6420); color:#fff; } .fhcard.back { animation:fhblink .7s infinite alternate; } @keyframes fhblink { to { border-color:#ff7a55; } } .fhcard.ran { opacity:.35; } .fhcard .nerve { position:absolute; left:5px; right:5px; bottom:4px; height:4px; border-radius:2px; background:rgba(0,0,0,.6); overflow:hidden; } .fhcard .nerve i { display:block; height:100%; background:#93bb55; } .fhcard .nerve.low i { background:#ff6a48; }

.fhpin { position:absolute; left:0; top:0; width:0; height:0; pointer-events:none !important; } .fhpin i { position:absolute; left:-17px; bottom:6px; width:34px; height:34px; border-radius:50% 50% 50% 0; transform:rotate(-45deg); background:radial-gradient(circle,#fff6d8 0 24%,#d9a03c 27%); box-shadow:0 0 0 2px #3a200c,0 0 16px 4px rgba(255,214,120,.8); animation:fhbob .5s infinite alternate ease-in-out; } @keyframes fhbob { to { bottom:16px; } }
.fhfalls { position:absolute; inset:0; pointer-events:none !important; } .fhfall b { position:absolute; left:0; top:0; margin:-20px; z-index:1; width:40px; height:40px; display:grid; place-items:center; border-radius:50%; font:400 23px/1 Luminari,Palatino,serif; color:#fff; background:rgba(120,22,8,.85); box-shadow:0 0 0 2.5px #ff9d7c; } .fhfall.good b { background:rgba(30,72,110,.85); box-shadow:0 0 0 2.5px #9cc9ec; }
.fhring { position:absolute; left:0; top:0; box-sizing:border-box; border-radius:50%; border:3px dashed #ffe49a; background:radial-gradient(rgba(255,140,70,.36),rgba(255,140,70,.1)); box-shadow:0 0 16px rgba(255,170,80,.7),inset 0 0 14px rgba(255,170,80,.5); pointer-events:none !important; }
.fhground { position:absolute; left:0; top:0; pointer-events:none !important; } .fhground[hidden] { display:none; } .fhground i { position:absolute; inset:0; border-radius:50%; border:6px solid #9cd0ff; box-shadow:0 0 18px #6fb2f0,inset 0 0 26px rgba(130,190,245,.7); opacity:0; } .fhground.bad i { border-color:#ff8d66; box-shadow:0 0 18px #e8573a,inset 0 0 26px rgba(240,100,70,.6); } .fhground.in i { animation:fhground 1s ease-out; } @keyframes fhground { 0% { transform:scale(.08); opacity:1; } 60% { opacity:.85; } 100% { transform:scale(1); opacity:0; } }
.fhcall { position:absolute; left:0; right:0; bottom:248px; text-align:center; pointer-events:none !important; font:400 58px/1 Luminari,Palatino,serif; color:#ffe9b0; text-shadow:0 2px 0 #6b2b10,0 4px 14px rgba(0,0,0,.85),0 0 34px rgba(255,160,60,.7); } .fhcall.in { animation:fhcall 1.45s cubic-bezier(.15,1.1,.3,1) forwards; } @keyframes fhcall { 0% { transform:scale(2.1); opacity:0; letter-spacing:.2em; } 14% { transform:scale(1); opacity:1; letter-spacing:.01em; } 72% { opacity:1; transform:scale(1.03); } 100% { opacity:0; transform:scale(1.1) translateY(-16px); } }
.fhend { position:absolute; left:50%; top:30%; transform:translateX(-50%); padding:20px 60px 24px; text-align:center; pointer-events:none !important; background:linear-gradient(90deg,transparent,rgba(20,9,2,.86) 18% 82%,transparent); animation:in .35s; } .fhend b { display:block; white-space:nowrap; font:400 50px/1.1 Luminari,Palatino,serif; color:#ffe9b0; } .fhend.bad b { color:#ffab8d; } .fhend span { font:400 19px/1.3 Palatino,serif; color:var(--cream); }
#ui.fhjolt { animation:fhjolt .28s; } @keyframes fhjolt { 20% { transform:translate(4px,-3px); } 45% { transform:translate(-4px,3px); } 70% { transform:translate(2px,2px); } }
@media (prefers-reduced-motion:reduce) { #ui.fhjolt, .fhp.best .fhdisc, .fhpin i, .fhcard.back, .k.oak.fho.calls { animation:none; } }
@media (max-width:1300px) { .fhleft { width:318px; } .k.none.fhp { width:96px; } .fhpowers { gap:8px; } }
`;
let on = false;
function dress() {
  if (on || typeof document === 'undefined') return;
  on = true;
  const s = document.createElement('style');
  s.textContent = CSS;
  document.head.append(s);
}
