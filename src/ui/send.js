// "Go there" means "take it": what an order to a place that is not yours turns into, the card that asks first when it looks bad or breaks a truce,
// what the panel of an army says and offers on the way, and "Where to?" when an army marches out.
import { h, btn, ic, fill, rule } from './dom.js';
import { ME, total } from '../app/campaign_game.js';
import { forecast, known, heads } from '../sim/war.js';
import { why_waits } from '../sim/watch.js';
import { sea_send } from './fleet.js';
import { left_of } from '../sim/mapfacts.js';
import { about_min } from '../sim/leaf.js';
import './air.js';

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  r0 = Math.round;
export const RISKY = 0.25; // below this chance he is asked first
const KIND = { castle: 'Castle', village: 'Village', ruin: 'Old fort', site: 'Open ground', home: 'Home' };
export const chance = (c, who, t) => forecast(c, who, t, known(c, t).sure ? {} : { rough: true });
const bad = (F) => !!F?.foe && F.win < RISKY;

// Take a place, walking there first if need be. The order goes at once, unless the forecast is bad or your word would be broken: then a small card asks. then(r) hears of the order that was given.
export function take(k, a, pl, then) {
  const ui = k.g.ui,
    cmd = { do: 'storm', army: a.id, place: pl.id },
    q = k.ask(cmd),
    name = a.name || 'Your army';
  const go = (what = cmd, snd = 'horn_near') => {
    const r = k.act(what);
    if (r.ok) {
      k.g.sound.play(snd, 0.4);
      then?.(r);
    }
    return r;
  };
  // in the full game an attack is planned first, on one page (ui/plan.js); what the army does on the way there is its business
  if (ui.full && pl.owner !== ME && !k.c.ops?.some((o) => !o.result && o.armies.includes(a.id))) {
    ui.go(`plan:${pl.id}:${a.id}`);
    return { ok: false, asked: true, why: '' };
  }
  if (!q.ok) return go();
  const F = chance(k.c, a, pl),
    risk = bad(F),
    word = q.why;
  if (!risk && !word) return go();
  const s = k.ask({ do: 'surround', army: a.id, place: pl.id }),
    pick = (t, kind, n, f) =>
      btn(t, kind, { cls: 'wide', n }, () => {
        ui.closeMenu();
        f();
      });
  ui.sheet('', (box) =>
    fill(
      box,
      h('h1', {}, risk ? `Take ${pl.name}?` : 'Break your word?'),
      h(
        'div',
        { style: 'max-width:360px;text-align:center', 'data-n': 'take-why' },
        [
          word,
          risk ? `The guess: a win in ${r0(F.win * 100)} of 100 tries. ${name} may lose ${F.losses[0]} to ${F.losses[1]} of its ${F.mine} men.` : '',
        ]
          .filter(Boolean)
          .join(' '),
      ),
      h(
        'div.col',
        { style: 'gap:8px' },
        pick('Take it anyway', 'red', 'take-yes', () => go()),
        pick('Camp beside it', 'oak', 'take-camp', () => go({ do: 'march', army: a.id, place: pl.id }, 'horn_far')),
        word || !s.ok ? null : pick('Surround it', 'oak', 'take-surround', () => go({ do: 'surround', army: a.id, place: pl.id }, 'drum_near')),
        pick('No', 'oak', 'take-no', () => {}),
      ),
    ),
  );
  return { ok: false, asked: true, why: '' };
}
// a right click with an army chosen
export function send(k, a, p, hit = {}, then) {
  if (a.sea) return sea_send(k, a, p, hit, then);
  if (k.c.armies.get(hit.army)?.sea && k.c.armies.get(hit.army).owner === ME) {
    // soldiers sent to your own ships go aboard
    const r = k.act({ do: 'load', fleet: hit.army, army: a.id });
    if (r.ok) then?.(r);
    return r;
  }
  const pl = hit.place && !(hit.army && hit.army !== a.id) ? k.c.places.get(hit.place) : null,
    ping = () => k.g.ui.ping?.(p);
  if (pl && pl.owner !== ME && !a.fight)
    return take(k, a, pl, (r) => {
      ping();
      then?.(r);
    });
  const cmd =
    hit.army && hit.army !== a.id
      ? { do: 'march', army: a.id, to: hit.army }
      : pl
        ? { do: 'march', army: a.id, place: pl.id }
        : { do: 'march', army: a.id, p };
  const r = k.act(cmd);
  if (r.ok) {
    k.g.sound.play('horn_far', 0.35, 1.3);
    ping();
    then?.(r);
    if (!r.asked && k.c.armies.get(a.id)?.order?.do === 'march') way_say(k, a);
  }
  return r;
}
// How long the way is, and whose walls it passes. The way itself may be found a moment later: then it is said then.
export function past(c, a) {
  const from = a.p,
    end = a.path.at(-1),
    out = [];
  let p = from;
  for (const q of a.path) {
    const n = Math.max(1, Math.ceil(far(p, q) / 6));
    for (let i = 1; i <= n; i++) {
      const x = { x: p.x + ((q.x - p.x) * i) / n, y: p.y + ((q.y - p.y) * i) / n };
      if (far(x, from) < 20 || far(x, end) < 20) continue;
      for (const pl of c.places.values()) if (pl.owner && pl.owner !== ME && c.hostile(pl.owner, ME) && total(pl.garrison) > 0 && !out.includes(pl) && far(x, pl.p) < (pl.r || 12) + 14) out.push(pl);
    }
    p = q;
  }
  return out;
}
function way_say(k, a, tries = 6) {
  const c = k.c;
  if (!a.path?.length || a.fight) return;
  if (a.path[0].to) return void (tries && setTimeout(() => way_say(k, a, tries - 1), 500));
  const L = past(c, a),
    t = `${a.name} is there in ${about_min(left_of(c, a))}.`;
  k.g.ui.say(L.length ? `${t} The way leads past enemies: ${L.slice(0, 2).map((q) => q.name).join(' and ')}.` : t, !!L.length);
}

// ----- the panel of an army -----
const GOES = { storm: (n) => `They go to take ${n}.`, surround: (n) => `They go to surround ${n}.`, raid: (n) => `They go to raid ${n}.` };
// why it stands still, or what it goes to do
export function waits(c, a) {
  if (a.fight) return null;
  const n = c.places.get(a.order?.place)?.name,
    t = a.path?.length ? n && GOES[a.order.do]?.(n) : why_waits(c, a);
  return t ? h('span', { 'data-n': 'army-why' }, t) : null;
}
export const waitKey = (a) => [a.order?.why, a.order?.do, a.order?.place, !!a.path?.length];
// Camp beside it, or Surround: always there while they are on the way to somebody's place
export function others(k, a, act, T) {
  const t = T || k.c.places.get(a.order?.place);
  if (!t || t.owner === ME || a.fight || (!T && !a.path?.length)) return null;
  const s = k.ask({ do: 'surround', army: a.id, place: t.id }),
    on = a.order?.place === t.id ? a.order.do : '',
    B = (words, what, n, pic, tip, o = {}) =>
      btn(
        words,
        'parch',
        { ic: pic, icSize: 17, cls: 'sm.grow', tip, n, picked: on === what, ...o },
        act({ do: what, place: t.id }, what === 'march' ? 'horn_far' : 'drum_near'),
      );
  const camp = B('Camp beside it', 'march', 'camp-beside', 'camp', 'They move close, stop out of range, and wait for your word.', {
    picked: on === 'march' || on === 'camp',
  });
  if (T) return camp;
  return h(
    'div.row',
    { style: 'gap:6px', 'data-n': 'on-the-way' },
    on === 'storm'
      ? null
      : btn('Take it', 'red', { ic: 'swords', icSize: 17, cls: 'sm.grow', n: 'take-it' }, () => {
          take(k, a, t);
        }),
    camp,
    t.kind === 'site'
      ? null
      : B('Surround', 'surround', 'way-surround', 'siege', s.ok ? 'Nothing goes in. In the end hunger opens the gate.' : s.why, { off: !s.ok }),
  );
}

// ----- Where to? -----
// the nearest places that are not yours, and robbers you can see
export function goals(c, from, n = 5) {
  const L = [];
  for (const q of c.places.values()) if (q.owner !== ME) L.push({ id: q.id, name: q.name, t: q, d: far(q.p, from) });
  for (const a of c.armies.values())
    if (a.owner === 'robbers' && a.seen && !a.fight && far(a.p, from) < 140)
      L.push({ id: 'a' + a.id, name: 'The robbers', t: a, army: a.id, d: far(a.p, from) });
  return L.sort((x, y) => x.d - y.d || (x.id < y.id ? -1 : 1)).slice(0, n);
}
const holder = (c, t) =>
  t.kind ? `${KIND[t.kind]}, ${t.owner ? `held by ${c.who(t.owner)}` : total(t.garrison) ? 'free people' : 'held by nobody'}` : 'A camp of robbers';
export function whereTo(hud, S, p) {
  const c = hud.c,
    L = goals(c, p.p),
    who = { units: S.m, hero: S.hero, owner: ME, from: p.id, engines: {}, p: p.p },
    some = total(S.m) > 0;
  if (S.to && !L.some((x) => x.id === S.to)) S.to = '';
  const at = L.find((x) => x.id === S.to),
    say = (x) => {
      const F = some ? chance(c, who, x.t) : null,
        K = known(c, x.t);
      return `${holder(c, x.t)}, ${r0(x.d)} tiles away. ${K.n ? `${K.sure ? `${K.n} ${K.n === 1 ? 'man' : 'men'}` : heads(K.n)[0].toUpperCase() + heads(K.n).slice(1)}.` : 'Nobody guards it.'}${F?.foe ? ` ${F.word}: ${r0(F.win * 100)} in 100.` : ''}`;
    };
  return [
    h(
      'div',
      { 'data-n': 'where-to' },
      h('div.lab', {}, 'Where to?'),
      h(
        'div.row.wrap',
        { style: 'gap:5px' },
        ...L.map((x) =>
          btn(x.name, 'oak', { cls: 'sm', picked: S.to === x.id, tip: say(x), n: 'to-' + x.id }, () => {
            S.to = S.to === x.id ? '' : x.id;
            hud.fillTray();
          }),
        ),
        btn(
          'Wait outside',
          'oak',
          { cls: 'sm', picked: !S.to, tip: 'They stand ready at the gate until you send them somewhere.', n: 'to-none' },
          () => {
            S.to = '';
            hud.fillTray();
          },
        ),
      ),
    ),
    at ? h('div.info', { style: 'min-height:0', 'data-n': 'to-say' }, say(at)) : null,
  ];
}
export const toName = (hud, S, p) => {
  const x = S.to && goals(hud.c, p.p).find((q) => q.id === S.to);
  return !x ? 'March out' : x.army ? 'Go after them' : `Go and take ${x.name}`;
};
export const goalKey = (hud, p) => goals(hud.c, p.p).map((x) => [x.id, known(hud.c, x.t).n]);
// the army is made: off it goes
export function setOut(hud, S, id) {
  const k = hud.k,
    a = k.c.armies.get(id);
  if (!a || !S.to) return;
  if (S.to[0] === 'a' && k.c.armies.has(+S.to.slice(1))) {
    k.act({ do: 'march', army: id, to: +S.to.slice(1) });
    return;
  }
  const pl = k.c.places.get(S.to);
  if (pl && pl.owner !== ME)
    take(k, a, pl, () => {
      hud.panelKey = '';
      hud.fillPanel();
    });
}
