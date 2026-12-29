// Things to be seen on the land that ask for your word and are no letters: a cart in the ditch, a stranger at the gate, smoke in the hills, a fair.
// The pace keeper brings them (source see_<id>). Each stands at a place of yours until you choose, or for two days. What they are and say: sights_table.js.
//   c.play.sights = [{ n, id, place, lord, until, name, text }]     c.play.due = [{ t, id, way, good, place, lord }]: what comes back later
//   order { do: 'sight', n, pick }         a choice; the price comes out of the stores of your seat
//   sight_at(c, place) -> what stands there or null         sheet 'sight' of the card of the place: place:<id>:sight
import { n_many } from './leaf.js';
import { SIGHTS, SEEN } from './sights_table.js';
import { add_source, words_for, words_used } from './pace.js';
import { add_news } from './news.js';
import { on_slot } from './slots.js';
import { on_card } from './cards.js';
import { seat } from './seat.js';
import { cost_of_age, ERA } from './eras.js';
import { rumours, reveal } from './fog.js';
import { pick_kind } from './units.js';
import { rel, feel_add2, faith_add } from './power/relations.js';
import { at_war } from './power/wars.js';
import { count } from './city.js';

const DAY = 240,
  STAY = 2 * DAY,
  OPEN = 3, // so many at once
  no = (why) => ({ ok: false, why }),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  yours = (c) => c._list().filter((q) => q.owner === 'you' && q.kind !== 'site'),
  open = (c) => (c.play.sights ||= []);
export const sight_at = (c, place) => c.play?.sights?.find((s) => s.place === place) || null;
// one short line for each sentence, as cards want it
export const lines = (text) => text.split(/(?<=[.!?])\s+(?=[A-Z"])/).map((t) => t.replace(/\.$/, ''));
const fill = (c, text, s) =>
  text
    .replaceAll('{place}', c.places.get(s.place)?.name || 'your town')
    .replaceAll('{king}', s.lord ? c.who(s.lord) : 'a king')
    .replaceAll('{season}', c.season_name.toLowerCase());

// ---------------------------------------------------------------- what an effect is worth now, in words, and done
const GOODS = ['gold', 'food', 'wood', 'stone'];
// where nothing is left to find or nobody studies, something else comes instead
function real(c, fx) {
  const o = { ...fx };
  if (o.find && !rumours(c).length) {
    delete o.find;
    o.learn = 30;
  }
  if (o.learn && !c.research?.now) {
    o.joy = (o.joy || 0) + Math.round(o.learn / 9);
    delete o.learn;
  }
  for (const k in o) {
    if (k === 'gold') o[k] = Math.round((o[k] * cost_of_age(c.age)) / 5) * 5;
    else if (GOODS.includes(k)) o[k] = Math.round(o[k] * ERA.mat[c.age - 1]);
    else if (k === 'learn') o[k] = Math.round(o[k] * cost_of_age(c.age));
    else if (k === 'men' && o[k] > 0) o[k] += c.age - 1;
  }
  return o;
}
const low = (t) => t.charAt(0).toLowerCase() + t.slice(1),
  more = (n) => `${Math.abs(n)} ${n > 0 ? 'more' : 'less'}`;
function words(c, fx, s, cost = true) {
  const at = c.places.get(s.place)?.name,
    L = [];
  for (const k of GOODS)
    if (fx[k] > 0 || (fx[k] && cost)) L.push(`${more(fx[k]).replace(' more', '')} ${k}`.replace(/^(\d+) less (\w+)$/, '$1 $2 less'));
  if (fx.men) L.push(fx.men > 0 ? `${n_many(fx.men, 'soldier')} more in ${at}` : `${n_many(-fx.men, 'soldier does', 'soldiers do')} not come back`);
  if (fx.people) L.push(`${Math.abs(fx.people)}% ${fx.people > 0 ? 'more' : 'fewer'} people in ${at}`);
  if (fx.joy) L.push(`mood ${more(fx.joy)}`);
  if (fx.learn) L.push(`${fx.learn} learning`);
  if (fx.find) L.push('a piece of unknown land on your map');
  if (fx.king) L.push(`${c.lords.get(s.lord)?.short || 'that ruler'} likes you ${more(fx.king)}`);
  if (fx.faith) L.push(`your word is worth ${more(fx.faith)}`);
  const t = L.join(', ');
  return t && t[0].toUpperCase() + t.slice(1);
}
function help(c, way, s) {
  const now = words(c, real(c, way.fx), s, false),
    L = way.later;
  if (!L) return now + '.';
  const in_ = `In ${L.days === 1 ? 'a day' : L.days + ' days'}`,
    good = low(words(c, real(c, L.good.fx), s)),
    bad = L.bad && low(words(c, real(c, L.bad.fx), s));
  return `${now ? now + '. ' : ''}${in_}${L.odds < 100 ? `, ${L.odds} in 100` : ''}: ${good}.${L.odds < 100 ? ` Or ${bad || 'nothing'}.` : ''}`;
}
function does(c, fx, s, why) {
  const h = seat(c),
    pl = c.places.get(s.place)?.owner === 'you' ? c.places.get(s.place) : h;
  if (!h) return;
  for (const k of GOODS) if (fx[k]) h.store[k] = Math.max(0, (h.store[k] || 0) + fx[k]);
  if (fx.men > 0) {
    const k = pick_kind(c, 'you', 'line') || 'spear';
    pl.garrison[k] = (pl.garrison[k] || 0) + fx.men;
  } else if (fx.men)
    for (let n = -fx.men; n > 0; n--) {
      const k = Object.keys(pl.garrison).sort((a, b) => pl.garrison[b] - pl.garrison[a] || (a < b ? -1 : 1))[0];
      if (!(pl.garrison[k] > 0)) break;
      if (!--pl.garrison[k]) delete pl.garrison[k];
    }
  if (fx.people) pl.people = Math.max(1, pl.people + Math.sign(fx.people) * Math.max(1, Math.round((pl.people * Math.abs(fx.people)) / 100)));
  if (fx.joy > 0) {
    pl.joy = Math.min(20, (pl.joy || 0) + fx.joy);
    pl.joy_why = why;
  } else if (fx.joy) pl.mood = Math.max(0, pl.mood + fx.joy);
  if (fx.learn && c.research?.now) c.research.points += fx.learn;
  if (fx.king && c.lords.get(s.lord)?.alive) feel_add2(c, s.lord, 'you', 'sight_' + s.id, why, fx.king, 16);
  if (fx.faith) faith_add(c, 'you', fx.faith, why);
  if (fx.find) {
    const r = rumours(c).sort((a, b) => dist(a.p, h.p) - dist(b.p, h.p) || (a.id < b.id ? -1 : 1))[0],
      q = r && [...c.land.places.values()].find((x) => x.region === r.id);
    if (q) reveal(c, { x: q.p.x, y: q.p.y }, 30, 'Your guest');
  }
}

// ---------------------------------------------------------------- coming
// The king nearest to a place of yours, and that place
function border(c, L) {
  let best = null;
  for (const l of c.lords.values()) {
    const p = l.alive !== false && l.state !== 'fallen' && c.places.get(l.seat)?.p;
    if (!p || !rel(c, 'you', l.id).met || at_war(c, 'you', l.id)) continue;
    for (const q of L) {
      const d = dist(q.p, p);
      if (!best || d < best.d) best = { d, place: q.id, lord: l.id };
    }
  }
  return best;
}
const texts = (c, id) => SEEN[c.age][id].slice(1).map((say) => ({ say }));
Object.keys(SIGHTS).forEach((id, i) => {
  const T = SIGHTS[id],
    key = 'see_' + id;
  add_source({
    id: key,
    kind: key,
    need: T.need,
    size: 'small',
    pull: T.need === 'threat' ? 8 : -3,
    every: 1800, // five texts then last for most of an age
    max: Math.min(...Object.values(SEEN).map((A) => A[id].length - 1)),
    sign: 1,
    more: 1,
    when(c) {
      if ((c.play.sights?.length || 0) >= OPEN || !words_for(c, key, texts(c, id))) return null;
      const L = yours(c).filter((q) => !q.siege && !sight_at(c, q.id) && q.people > 0);
      if (!L.length) return null;
      const b = T.where === 'border' || T.king ? border(c, L) : null;
      if (T.where === 'border') return b && { place: b.place, lord: b.lord };
      return T.king && !b ? null : { place: L[(c.play.beat.n + i) % L.length].id, lord: b?.lord || '' };
    },
    make(c, x) {
      const s = { n: c.next, id, place: x.place, lord: x.lord, until: Math.round(c.t + STAY), name: SEEN[c.age][id][0], text: '' };
      s.text = fill(c, words_for(c, key, texts(c, id)).say, s);
      c.tell('sight', s.text, c.places.get(s.place).p, T.need === 'threat' ? 'warn' : '');
      if (c.news.at(-1)?.text !== s.text) return 0;
      c.next++;
      words_used(c, key);
      open(c).push(s);
      return 1;
    },
  });
});
add_news({ sight: { w: 1, cat: 'mine' }, sight_end: { w: 1, cat: 'mine' } });
const end = (c, s, text, good) => c.tell('sight_end', fill(c, text, s), c.places.get(s.place)?.p || null, good);

// ---------------------------------------------------------------- choosing
export const SIGHTS_ops = {
  weight: { sight: 2 },
  sight(c, cmd) {
    const s = c.play?.sights?.find((q) => q.n === cmd.n),
      way = s && SIGHTS[s.id].ways.find((w) => w.id === cmd.pick);
    if (!s) return no('That is over.');
    if (!way) return no('Choose one of the two.');
    const h = seat(c),
      fx = real(c, way.fx),
      cost = {};
    if (!h) return no('Your storehouse is empty now.');
    for (const k of GOODS) if (fx[k] < 0) cost[k] = -fx[k];
    for (const k in cost)
      if ((h.store[k] || 0) < cost[k]) return { ...no(`It takes ${cost[k]} ${k} and you have ${Math.floor(h.store[k] || 0)}.`), cost };
    if (fx.men < 0 && count(c.places.get(s.place).garrison) < 2 - fx.men) return { ...no('There are too few soldiers there.'), cost };
    return {
      ok: true,
      why: help(c, way, s),
      cost,
      act: () => {
        c.play.sights = open(c).filter((q) => q !== s);
        does(c, fx, s, s.name);
        const L = way.later,
          said = words(c, fx, s);
        if (L)
          (c.play.due ||= []).push({
            t: Math.round(c.t + L.days * DAY),
            id: s.id,
            way: way.id,
            good: c.rnd() * 100 < L.odds ? 1 : 0,
            place: s.place,
            lord: s.lord,
            name: s.name,
          });
        end(c, s, `{place}, ${s.name.toLowerCase()}: ${way.text.toLowerCase()}. ${said}.`, 'good');
      },
    };
  },
};

// Every four seconds: what nobody looked at goes away, and what was chosen comes back.
export function sight_step(c) {
  const P = c.play;
  if (!P) return;
  for (const s of (P.sights || []).filter((q) => c.t >= q.until || c.places.get(q.place)?.owner !== 'you')) {
    P.sights = P.sights.filter((q) => q !== s);
    const M = SIGHTS[s.id].miss;
    if (!M || c.t < s.until) continue;
    does(c, real(c, M.fx), s, s.name);
    end(c, s, M.text, 'bad');
  }
  for (const s of (P.due || []).filter((q) => c.t >= q.t)) {
    P.due = P.due.filter((q) => q !== s);
    const L = SIGHTS[s.id]?.ways.find((w) => w.id === s.way)?.later,
      R = L && (s.good ? L.good : L.bad);
    if (!R) continue;
    const fx = real(c, R.fx),
      said = words(c, fx, s),
      paid = fx.gold < 0 && (seat(c)?.store.gold || 0) < -fx.gold;
    does(c, fx, s, s.name);
    if (paid) faith_add(c, 'you', -6, 'Did not pay a debt');
    end(
      c,
      s,
      `${R.text}${said ? ` ${said}.` : ''}${paid ? ' You could not pay it all, and everybody knows.' : ''}`,
      s.good && !(fx.gold < 0) ? 'good' : 'bad',
    );
  }
}
on_slot('sight_step', sight_step);

// ---------------------------------------------------------------- the card
const ICON = { cart: 'cart', guest: 'men', smoke: 'warning', sick: 'warning' };
for (const kind of ['city', 'taken'])
  on_card(kind, (c, hit, x, card) => {
    const pl = c.places.get(hit.place || c.land.pieces.get(hit.piece)?.place),
      s = pl && sight_at(c, pl.id);
    if (!c.full || !s) return card;
    if (x === 'sight')
      return {
        key: `place:${pl.id}:sight`,
        title: s.name,
        sub: pl.name,
        crest: c.me,
        pic: card.pic,
        back: 1,
        facts: lines(s.text).map((t) => ({ t })),
        acts: SIGHTS[s.id].ways.map((w) => ({
          n: 'sight-' + w.id,
          t: fill(c, w.text, s),
          s: help(c, w, s),
          ic: ICON[s.id] || 'flag',
          cmd: { do: 'sight', n: s.n, pick: w.id },
        })),
        more: [],
      };
    if (x) return card;
    const L = card.acts.filter(Boolean),
      M = (card.more || []).filter(Boolean),
      last = L.length > 3 ? L.pop() : null;
    return {
      ...card,
      acts: [{ n: 'sight', t: s.name, s: 'They wait for your word', ic: ICON[s.id] || 'flag', go: 'card:sight' }, ...L],
      more: last ? [...M.slice(0, 3), last] : M,
    };
  });
