// Fleets and harbours on the screen. The rules are sim/fleet.js, the pictures view/sea_view.js; this file only asks and says.
//   cards 'fleet' (yours), 'foe_fleet', 'quay', 'shipyard'
//   page 'harbour:<place>'   build ships, put to sea with men and a hero        page 'harbour:<place>:aboard:<fleet>'  men onto a fleet that lies there
//   sea_send(k, a, p, hit, then)   a right click, or "Go or attack" and a click, with a fleet chosen (called by ui/send.js)
import { fight_go } from '../sim/news_go.js';
import { n_many } from '../sim/leaf.js';
import { h, btn, ic, fill } from './dom.js';
import { ways_out } from '../sim/way_out.js';
import { way_buttons } from './play/way_buttons.js';
import { add_page } from './play/pages.js';
import { add_card } from '../sim/cards.js';
import { known_place } from '../sim/fog.js';
import { SHIPS, SHIP_ROLES } from '../sim/ships.js';
import * as D from '../sim/defs.js';
import { ME, total } from '../app/campaign_game.js';
import * as Fleet from '../sim/fleet.js';

const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`,
  far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  low = (t) => t.charAt(0).toLowerCase() + t.slice(1),
  the = (t) => t.replace(/^The /, 'the '),
  dot = (t) => (/[.!?]$/.test(t) ? t : t + '.'),
  ship = (k) => SHIPS[k]?.[0] || k,
  room_of = (u) => Object.keys(u || {}).reduce((n, k) => n + (SHIPS[k] ? u[k] * SHIPS[k][9] : 0), 0),
  man = (k) => D.UNIT[k]?.name || k.charAt(0).toUpperCase() + k.slice(1);
const kinds_words = (L) => {
  const t = L.slice(0, 3).map(([k, n]) => `${n} ${low(ship(k))}${n > 1 ? 's' : ''}`);
  return (
    t.join(', ') +
    (L.length > 3
      ? ` and ${many(
          L.slice(3).reduce((s, [, n]) => s + n, 0),
          'more ship',
        )}`
      : '')
  );
};
// what a fleet does, in one line
export function fleet_does(c, a, L = Fleet.fleet_look(c, a)) {
  const at = the(c.places.get(L.at)?.name || '');
  if (L.does === 'fight') return 'In a fight';
  if (L.does === 'blockade') return `Closes the harbor of ${at}`;
  if (L.does === 'bombard') return `Fires at ${at}`;
  if (L.does === 'land') return `Puts men on the beach of ${at}`;
  if (L.does === 'sail') {
    const o = a.order?.do;
    if (o === 'patrol') return 'On patrol';
    if (o === 'home') return at ? `Sails home to ${at}` : 'Sails home';
    if (o === 'land') return `Sails to the beach of ${at}`;
    if (o === 'blockade') return `Sails to close the harbor of ${at}`;
    if (o === 'bombard') return `Sails to fire at ${at}`;
    return at ? `Sails to ${at}` : 'At sea, under way';
  }
  return a.order?.why ? a.order.why.replace(/\.$/, '') : 'Waits for your word';
}
// your harbour a fleet lies in or beside
const haven = (c, a) => {
  let best = null,
    d = 26;
  for (const pl of c.mine()) {
    if (!pl.ships && !c.land.places.get(pl.id)?.coast) continue;
    const H = Fleet.harbour_look?.(c, pl)?.here,
      e = H ? Math.min(far(H.sea, a.p), far(pl.p, a.p) - (pl.rim || 13)) : 99;
    if (e < d) ((d = e), (best = pl));
  }
  return best;
};

// ships with big guns: the nearest town of an enemy they can fire at, one press
function fire_at(c, a) {
  if (!Object.keys(a.units).some((k) => ['siege', 'main'].includes(SHIPS[k]?.[2]))) return null;
  const T = c
    ._list()
    .filter((t) => t.owner && t.owner !== ME && c.hostile(ME, t.owner) && c.land.places.get(t.id)?.coast && known_place(c, t.id))
    .sort((x, y) => far(x.p, a.p) - far(y.p, a.p))[0];
  return T
    ? { n: 'fire', t: `Fire at ${the(T.name)}`, s: 'Damages buildings and walls near the sea', ic: 'siege', cmd: { do: 'bombard', fleet: a.id, place: T.id } }
    : { n: 'fire', t: 'Fire at a town', off: 'We know no town of an enemy by the sea', ic: 'siege' };
}
add_card('fleet', (c, hit) => {
  const a = c.armies.get(hit.army),
    L = Fleet.fleet_look(c, a),
    hero = a.hero && c.heroes.get(a.hero),
    room = room_of(a.units),
    order = (o) => ({ army: a.id, ...o }),
    half = {},
    port = L.does === 'sail' ? null : haven(c, a);
  for (const k in a.units) if (a.units[k] > 1) half[k] = Math.floor(a.units[k] / 2);
  const hull = Math.round(L.hull * 100);
  return {
    key: 'fleet:' + a.id,
    title: a.name || 'Your fleet',
    sub: `${many(L.n, 'ship')}${hero ? `, led by ${hero.name}` : ''}`,
    face: a.hero || null,
    crest: a.hero ? '' : c.me,
    pic: 'fisher',
    facts: [
      { t: `${fleet_does(c, a, L)}. ${kinds_words(L.kinds)}`.slice(0, 94) },
      { t: hull > 94 ? 'The hulls are sound' : `Hulls: ${hull} of 100. They are repaired in a harbor`, bad: hull < 50 ? 1 : 0, bar: hull / 100 },
      { t: L.men ? `${L.men} of ${n_many(room, 'soldier')} aboard` : `Nobody aboard, room for ${n_many(room, 'soldier')}`, bad: 0 },
    ],
    acts: a.fight
      ? [
          { n: 'fight', t: 'Go there', s: 'See the fight and lead it.', ic: 'swords', go: fight_go(c, a.p) || `fly:${Math.round(a.p.x)},${Math.round(a.p.y)}`, gold: 1 },
          { n: 'leave', t: 'Leave the fight', s: 'Some will not get away.', ic: 'flag', cmd: order({ do: 'home' }) },
        ]
      : [
          { n: 'go', t: 'Sail or attack', s: 'Then click where to.', ic: 'swords', go: 'aim:go', gold: 1 },
          L.men
            ? { n: 'unload', t: port ? 'Send the men ashore' : 'Land the men here', ic: 'men', cmd: { do: 'unload', fleet: a.id } }
            : port && room
              ? { n: 'aboard', t: 'Take soldiers aboard', ic: 'men', go: `page:harbour:${port.id}:aboard:${a.id}` }
              : null,
          { n: 'home', t: 'Sail home', ic: 'home', cmd: order({ do: 'home' }) },
          { n: 'patrol', t: 'Patrol', s: 'Then click the other end.', ic: 'undo', go: 'aim:patrol' },
        ],
    more: a.fight
      ? []
      : [
          total(half)
            ? {
                n: 'split',
                t: 'Split in two',
                s: `${many(total(half), 'ship')} go their own way.`,
                ic: 'split',
                cmd: order({ do: 'split', units: half }),
              }
            : null,
          L.men && port && L.men < room
            ? { n: 'aboard', t: 'Take more soldiers aboard', ic: 'men', go: `page:harbour:${port.id}:aboard:${a.id}` }
            : null,
          fire_at(c, a),
          port ? { n: 'harbour', t: 'The harbor', ic: 'hammer', go: 'page:harbour:' + port.id } : null,
        ],
  };
});

add_card('foe_fleet', (c, hit) => {
  const a = c.armies.get(hit.army),
    L = Fleet.fleet_look(c, a),
    K = c.lords.get(a.owner),
    war = c.hostile('you', a.owner),
    to = c.places.get(a.order?.place),
    mine = [...c.armies.values()].filter((b) => b.owner === ME && b.sea && !b.fight).sort((x, y) => far(x.p, a.p) - far(y.p, a.p))[0],
    we = mine && Fleet.might ? Fleet.might(mine.units, mine.hull ?? 1) : 0,
    they = Fleet.might ? Fleet.might(a.units, a.hull ?? 1) : 0,
    odds =
      !mine || !they ? '' : we > they * 1.4 ? 'stronger than they are' : we > they * 0.8 ? 'about as strong as they are' : 'weaker than they are';
  return {
    key: 'foe_fleet:' + a.id,
    title: K ? `${K.short || K.name}'s fleet` : 'Sea robbers',
    sub: many(L.n, 'ship'),
    crest: K ? a.owner : '',
    pic: 'fisher',
    facts: [
      war
        ? { t: K ? 'You are at war' : 'They rob whoever they meet', bad: 1, why: K ? 'lord:' + K.id : '' }
        : { t: 'You are at peace', why: K ? 'lord:' + K.id : '' },
      war && to?.owner === ME && (a.seen || a.warned === to.id) ? { t: `They are coming to ${to.name}`, bad: 1 } : { t: kinds_words(L.kinds) },
      odds && war ? { t: `${mine.name}: ${odds}`, good: we > they * 1.4 ? 1 : 0, bad: we < they * 0.8 ? 1 : 0 } : null,
    ],
    acts: [
      war
        ? {
            n: 'hunt',
            t: mine ? `Send ${mine.name} at them` : 'Send ships at them',
            ic: 'swords',
            gold: 1,
            ...(mine ? { cmd: { do: 'march', army: mine.id, to: a.id } } : { off: 'You have no ships at sea. Build them in a harbor.' }),
          }
        : null,
      K ? { n: 'king', t: `Speak to ${K.short || K.name}`, ic: 'crownlord', go: 'world:kings:' + K.id } : null,
    ],
  };
});

const port_card = (kind, words) =>
  add_card(kind, (c, hit) => {
    const q = c.land.pieces.get(hit.piece),
      pl = c.places.get(q.place),
      H = Fleet.harbour_look?.(c, pl),
      n = total(H?.ships || {}),
      j = H?.dock?.[0];
    return {
      key: 'piece:' + q.id,
      title: D.HOUSE[kind]?.name || (kind === 'quay' ? 'Dock' : 'Shipyard'),
      sub: pl.name,
      pic: 'fisher',
      facts: [
        H?.shut ? { t: H.shut.replace(/\.$/, ''), bad: 1 } : { t: words },
        { t: n ? `${many(n, 'ship')} ${n === 1 ? 'lies' : 'lie'} here` : 'No ships of war lie here' },
        j ? { t: `Being built: ${low(ship(j.kind))}`, bar: 1 - j.t / (j.of || 1) } : null,
      ],
      acts: [
        { n: 'harbour', t: 'Ships and harbor', ic: 'hammer', go: 'page:harbour:' + pl.id, gold: 1 },
        { n: 'remove', t: 'Remove', ic: 'remove', cmd: { do: 'build', place: q.place, cmd: { do: 'sell', ids: [q.id] } } },
      ],
    };
  });
port_card('quay', 'Ships tie up here. Traders bring gold');
port_card('shipyard', 'Ships are built and mended here');

// The next step towards closing a harbor whose ships feed a place you surround: a button for the plan and for the siege under way, or null
export function harbor_step(k, pl, again) {
  const w = Fleet.way_to_close(k.c, pl);
  if (!w) return null;
  return btn(w.words, w.cmds ? 'brass' : 'parch', { cls: 'sm', n: 'plan-harbor', off: !w.cmds?.length, tip: w.tip }, () => {
    let r;
    for (const { then, to, ...cmd } of w.cmds) {
      r = k.act(cmd);
      if (r?.ok && then) r = k.act({ do: then, fleet: r.id, place: to });
      if (!r?.ok) return;
    }
    k.g.ui.say(`${w.words.replace(/^You have no dock: b/, 'B')}.`);
    again();
  });
}
// ---------------------------------------------------------------- where to
const BASE = ['food', 'wood', 'stone', 'iron', 'gold'];
export function sea_send(k, a, p, hit = {}, then) {
  const c = k.c,
    ui = k.g.ui,
    say = (r) => {
      if (r.ok) {
        k.g.sound.play('horn_far', 0.35, 1.1);
        ui.ping?.(p);
        then?.(r);
      }
      return r;
    };
  if (hit.army && hit.army !== a.id) return say(k.act({ do: 'march', army: a.id, to: hit.army }));
  const pl = hit.place && c.places.get(hit.place);
  if (!pl) return say(k.act({ do: 'march', army: a.id, p }));
  if (pl.owner === ME) return say(k.act({ do: 'march', army: a.id, place: pl.id }));
  // somebody else's town: what shall they do there?
  const q = (o) => ({ o, r: k.ask(o) }),
    L = [
      ['blockade', 'Close the harbor', 'No ship gets in or out. They run low on supplies.', q({ do: 'blockade', fleet: a.id, place: pl.id })],
      ['bombard', 'Fire at the town', 'Damages buildings and walls near the sea.', q({ do: 'bombard', fleet: a.id, place: pl.id })],
    ],
    land = k.ask({ do: 'land', fleet: a.id, place: pl.id }),
    beaches = land.beaches || [],
    word = [...L.map((x) => x[3].r), land].find((r) => r.ok && r.why)?.why || '';
  const line = (n, t, s, { o, r }) => {
    const b = btn('', 'parch', { off: !r.ok, cls: 'fl', n: 'sea-' + n }, () => {
      ui.closeMenu();
      say(k.act(o));
    });
    b.append(h('b', {}, t), h('small', {}, dot(r.ok ? s : r.why || 'Not now')));
    return b;
  };
  dress();
  ui.sheet('.flsend', (box) =>
    fill(
      box,
      h('h1', {}, pl.name),
      word ? h('div.flword', { 'data-n': 'sea-word' }, word) : null,
      h(
        'div.col',
        { style: 'gap:8px;width:100%' },
        ...L.map((x) => line(...x)),
        ...(land.ok || beaches.length
          ? beaches
              .slice(0, 3)
              .map((b) =>
                line(
                  'land-' + b.id,
                  `Land ${low(b.words || 'on the beach').split(',')[0]}`,
                  `${b.best ? 'The safest. ' : ''}${b.far < 20 ? 'Close to the town' : b.far < 32 ? 'A short march away' : 'Far and quiet'}. ${b.guns ? `${many(b.guns, 'coast gun')} can hit the boats` : 'No guns there'}`,
                  q({ do: 'land', fleet: a.id, place: pl.id, beach: b.id }),
                ),
              )
          : [line('land', 'Land the men', '', { o: null, r: land })]),
        line('near', 'Only sail near', 'They stop off the coast and wait.', q({ do: 'march', army: a.id, place: pl.id })),
      ),
      btn('Not now', 'oak', { n: 'sea-no' }, () => ui.closeMenu()),
    ),
  );
  return { ok: false, asked: true, why: '' };
}

// ---------------------------------------------------------------- the harbour
const CSS = `
.board.flsend { width:430px; } .flword { font-size:17px; text-align:center; } .k.fl { display:flex; flex-direction:column; align-items:flex-start; gap:2px; width:100%; padding:8px 14px 9px; text-align:left; } .k.fl b { font:700 18px/1.15 Palatino,serif; } .k.fl small { font:400 15px/1.2 Palatino,serif; color:var(--ink2); }
.harb { display:grid; grid-template-columns:1.25fr 1fr; gap:14px; height:100%; min-height:0; } .harb .sheet { padding:14px 18px; min-height:0; overflow-y:auto; display:flex; flex-direction:column; gap:8px; } .harb h2 { font-size:22px; } .harb .bad { color:#8a2115; font-weight:700; }
.shrow { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:4px 12px; align-items:center; padding:7px 0 8px; border-bottom:1px solid rgba(110,70,30,.28); } .shrow b { font:700 17px/1.15 Palatino,serif; } .shrow small { display:block; font:400 15px/1.2 Palatino,serif; color:var(--ink2); } .shrow .pcost { font-size:15px; white-space:nowrap; }
.shbar { height:7px; border-radius:4px; background:rgba(60,34,12,.22); overflow:hidden; margin-top:4px; } .shbar i { display:block; height:100%; background:#b8741a; }
.cnt { display:flex; gap:6px; align-items:center; } .cnt b { min-width:34px; text-align:center; font-size:18px; } .cnt .k { min-width:32px; min-height:32px; padding:2px 8px; } .shgo { margin-top:auto; padding-top:8px; }
`;
let dressed = false;
const dress = () => {
  if (dressed) return;
  dressed = true;
  document.head.append(h('style', {}, CSS));
};
class Harbour {
  constructor(ui, box, x) {
    dress();
    this.ui = ui;
    this.k = ui.game.camp;
    this.c = this.k.c;
    const [place, what, id] = String(x?.id ?? x ?? '').split(':');
    this.pl = this.c.places.get(place) || this.c.mine()[0];
    this.to = what === 'aboard' ? +id : 0;
    this.ships = {};
    this.men = {};
    this.hero = '';
    this.left = h('div.sheet');
    this.right = h('div.sheet');
    box.append(h('div.harb', {}, this.left, this.right));
  }
  draw() {
    const { c, pl } = this,
      H = Fleet.harbour_look?.(c, pl);
    if (!H) return;
    if (this.to && !c.armies.get(this.to)) this.to = 0; // the fleet you were loading is gone
    const heroes = [...c.heroes.values()].filter((q) => q.place === pl.id && !q.dead && !q.hurt).map((q) => q.id);
    if (this.hero && !heroes.includes(this.hero)) this.hero = '';
    const store = c.vault?.store || {},
      key = JSON.stringify([
        heroes,
        this.to && c.armies.get(this.to)?.units,
        this.cmd && this.k.ask(this.cmd).ok, // the price can be met now, or no longer
        H,
        this.ships,
        this.men,
        this.hero,
        pl.garrison,
        this.to,
        Object.values(store).map((v) => Math.floor(v / 10)),
        this.to && c.armies.get(this.to)?.cargo,
      ]);
    if (key === this.key || this.left.querySelector(':active') || this.right.querySelector(':active')) return;
    this.key = key;
    this.drawLeft(H);
    this.drawRight(H);
  }
  again() {
    this.key = '';
    this.draw();
  }
  drawLeft(H) {
    const { k, pl } = this,
      at = this.left.scrollTop;
    fill(
      this.left,
      h('h2', {}, `Build ships in ${pl.name}`),
      H.shut ? h('div.bad', { 'data-n': 'harbour-shut' }, dot(H.shut)) : null,
      ...H.dock.map((j, i) =>
        h(
          'div.shrow',
          {},
          h(
            'div',
            {},
            h('b', {}, `${j.n > 1 ? j.n + ' x ' : ''}${ship(j.kind)}`),
            h('div.shbar', {}, h('i', { style: `width:${i ? 0 : Math.round(100 * (1 - j.t / (j.of || 1)))}%` })),
          ),
          btn('Stop', 'parch', { cls: 'sm', n: 'ship-stop-' + i, tip: 'Most of the price comes back.' }, () => {
            k.act({ do: 'fleet', place: pl.id, what: 'stop', i });
            this.again();
          }),
        ),
      ),
      // what nobody here can build for a long time yet is not shown
      ...H.kinds
        .filter((q) => q.ok || SHIPS[q.id][1] <= (this.c.you?.tech?.age ?? 1) + 1)
        .map((q) =>
          h(
            'div.shrow',
            {},
            h(
              'div',
              {},
              h('b', {}, q.name),
              h('small', {}, q.ok ? `${SHIP_ROLES[q.role]?.words || ''}${q.men ? ` Room for ${q.men}.` : ''}${q.keep ? ` Costs ${q.keep} gold a day.` : ''}` : dot(q.why)),
              ...(q.ok ? [] : way_buttons(k, ways_out(k.c, q.why, 0, pl.id), () => this.again())),
            ),
            h(
              'div.col',
              { style: 'gap:3px;align-items:flex-end' },
              btn('Build', 'brass', { off: !q.ok, n: 'ship-build-' + q.id }, () => {
                k.act({ do: 'fleet', place: pl.id, what: 'build', kind: q.id, n: 1 });
                this.again();
              }),
              h('span.pcost', {}, ...Object.entries(q.cost || {}).filter(([, n]) => n >= 0.5).map(([g, n]) => h('span', {}, BASE.includes(g) ? ic(g, 15) : '', Math.ceil(n), BASE.includes(g) ? '' : ' ' + g))), // prettier-ignore
            ),
          ),
        ),
    );
    this.left.scrollTop = at;
  }
  count(of, id, most, words, sub, n) {
    const v = Math.min(of[id] || 0, most),
      set = (x) => {
        of[id] = Math.max(0, Math.min(most, x));
        this.again();
      };
    return h(
      'div.shrow',
      {},
      h('div', {}, h('b', {}, words), h('small', {}, sub)),
      h(
        'div.cnt',
        {},
        btn('\u2212', 'parch', { off: v < 1, n: `${n}-${id}-less` }, (e) => set(v - (e?.shiftKey ? 10 : of === this.men ? 5 : 1))),
        h('b', {}, v),
        btn('+', 'parch', { off: v >= most, n: `${n}-${id}-more` }, (e) => set(v + (e?.shiftKey ? 10 : of === this.men ? 5 : 1))),
        btn('All', 'parch', { off: v >= most, n: `${n}-${id}-all` }, () => set(most)),
      ),
    );
  }
  drawRight(H) {
    const { c, k, pl } = this,
      F = this.to ? c.armies.get(this.to) : null,
      at = this.right.scrollTop,
      take = (of, L) =>
        Object.fromEntries(
          Object.entries(of)
            .map(([q, n]) => [q, Math.min(n, L?.[q] || 0)])
            .filter(([, n]) => n > 0),
        ),
      ships = take(this.ships, H.ships),
      men = take(this.men, pl.garrison),
      room = F ? room_of(F.units) - (Fleet.aboard?.(F) || 0) : room_of(ships),
      cmd = F
        ? { do: 'load', fleet: F.id, units: men }
        : { do: 'fleet', place: pl.id, units: ships, cargo: { units: men, engines: {} }, hero: this.hero },
      any = F ? total(men) : total(ships),
      r = (this.cmd = any ? cmd : null) ? k.ask(cmd) : { ok: false, why: F ? 'Choose who goes aboard.' : 'Choose the ships.' },
      heroes = F ? [] : [...c.heroes.values()].filter((q) => q.place === pl.id && !q.dead && !q.hurt && (q.owner ?? ME) === ME).slice(0, 4),
      lie = Object.entries(H.ships).filter(([, n]) => n > 0);
    fill(
      this.right,
      h('h2', {}, F ? `Aboard ${F.name}` : 'Put to sea'),
      ...(F
        ? []
        : lie.map(([q, n]) =>
            this.count(this.ships, q, n, `${ship(q)}`, `${n} here${SHIPS[q]?.[9] ? `, room for ${SHIPS[q][9]} each` : ''}`, 'sea'),
          )),
      !F && !lie.length ? h('small', { style: 'font-size:16px' }, 'No ships of war lie here yet.') : null,
      room > 0 ? h('b', { style: 'font-size:17px', 'data-n': 'harbour-room' }, `Soldiers: ${total(men)} of ${room}`) : null,
      ...(room > 0 ? Object.entries(pl.garrison).filter(([, n]) => n > 0).map(([q, n]) => this.count(this.men, q, n, man(q), `${n} here`, 'men')) : []), // prettier-ignore
      heroes.length && any
        ? h('div.row', { style: 'gap:6px;flex-wrap:wrap' }, ...heroes.map((q) => btn(q.name, 'parch', { cls: 'sm', picked: this.hero === q.id, n: 'sea-hero-' + q.id }, () => ((this.hero = this.hero === q.id ? '' : q.id), this.again())))) // prettier-ignore
        : null,
      h(
        'div.shgo.col',
        { style: 'gap:5px' },
        !r.ok && any ? h('span.bad', { 'data-n': 'sea-why' }, dot(r.why)) : null,
        btn(F ? 'Take them aboard' : 'Put to sea', 'brass', { cls: 'wide', off: !r.ok, n: 'sea-go', tip: r.ok ? undefined : r.why }, () => {
          const e = k.act(cmd);
          if (!e.ok) return;
          k.g.sound.play('horn_far', 0.4, 1.1);
          this.ui.closeMenu();
          const id = F?.id || e.id;
          if (id) k.pick(id, true);
        }),
      ),
    );
    this.right.scrollTop = at;
  }
}
add_page('harbour', { title: 'Harbor', make: (ui, box, x) => new Harbour(ui, box, x) });
