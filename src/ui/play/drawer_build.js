// The Build drawer: what is needed first, then at most eight tiles in a tab. The price comes from a preview, and what stands in the way is said before the click.
//   needed(c, pl)                      at most three things worth building here now, each with its reason. No page in it, so tests can read it
//   tile_state(c, pl, tile, kind)      { cost, off: why not at all, short: [[good, how much]], wait: days, near: what the ground lacks }
//   add_tile(tab, tile, at)            a tile of another file. tile = { id, kinds } or { id, name, pic, words, state(c, pl) -> { cost, off }, pick(hud) }
//   add_build_tab(t)                   a tab of another file ('districts'): { id, name, at, open(c, pl), first(c, pl), make(ui, box) -> { draw(), close() } }
// A tile holds one thing in all its forms: what a later age brings takes the same tile. With more than one to choose from, a small row under the tiles asks which.
import { name_of } from '../../sim/goods.js';
import { late_needs } from '../../sim/way_out.js';
import { Defs, price } from '../opt.js';
import { h, ic, btn, fill, good_icon } from '../dom.js';
import { add_page } from './pages.js';
import { stands, needs } from '../../sim/city.js';
import { problems_last, span } from '../../sim/problems.js';
import { PROJECT, project_view } from '../../sim/projects.js';
import { bill_words } from '../../sim/project_card.js';
import { flow_all, fits, tenth } from '../../sim/explain.js';
import { joined, may_stand, room_for, built } from '../../sim/realm.js';
import { opened, needs_text } from '../../sim/ages.js';
import { dock_near, dock_spot, harbour_of } from '../../sim/waters.js';
import { seat, seat_id } from '../../sim/seat.js';
import { to_city } from '../../sim/districts.js';
import { era_name } from '../../sim/growth.js';
import { renew_line } from '../../sim/next.js';
import { WONDERS } from '../../sim/wonders.js';
import { first_line, first_pair } from '../../sim/ways.js';
import { helps } from '../../sim/worth.js';
import { Small } from '../../view/small.js';
import { no_model } from '../../view/pieces.js';

const H = Defs.HOUSE,
  KINDS = ['stone', 'wood', 'iron', 'food', 'gold'],
  r0 = Math.round,
  cap = (s) => s.charAt(0).toUpperCase() + s.slice(1),
  dot = (s) => (/[.!?]$/.test(s) ? s : s + '.'),
  first = (s) => (String(s).match(/^.*?[.!?](?= |$)/) || [s])[0];

// ---------------------------------------------------------------- the tables
const T = (id, ...kinds) => ({ id, kinds: kinds.length ? kinds : [id] });
export const BUILD = {
  homes: [
    T('house', 'house', 'spire'),
    T('well', 'well', 'firehouse'),
    T('tavern', 'tavern', 'playhouse', 'stadium'),
    T('chapel', 'chapel', 'infirmary'),
    T('school', 'scriptorium', 'observatory', 'hightech', 'mindlab', 'academy2'),
    T('garden'),
    T('shelter', 'shelter', 'weather_mast'),
    T('court', 'court', 'telegraph_office', 'broadcast'),
  ],
  food: [
    T('farm'),
    T('mill'),
    T('bakery'),
    T('granary'),
    T('pasture'),
    { ...T('herds', 'butcher', 'dairy', 'smokehouse'), name: 'Meat, cheese' },
    { ...T('wild', 'hunter', 'fisher', 'orchard'), name: 'Wild food' },
    { ...T('beer', 'hopfield', 'brewery'), name: 'Beer' },
  ],
  work: [
    T('woodcutter'),
    T('quarry'),
    T('mine', 'mine', 'scrap', 'recycle', 'skydock'),
    T('market', 'market', 'bank', 'company', 'stockhouse'),
    T('storehouse', 'storehouse', 'depot'),
    T('workshop', 'workshop', 'steelworks', 'chipworks'),
    { ...T('power', 'coalplant', 'oilplant', 'wind', 'reactor', 'fusion'), name: 'Power' },
    { ...T('fuel', 'kiln', 'refinery', 'coal_oil', 'seawater', 'seawell'), name: 'Fuel' },
  ],
  war: [
    T('barracks'),
    T('smithy', 'smithy', 'gunfoundry', 'tankworks', 'robotworks'),
    T('stable', 'stable', 'stud'),
    T('yard'),
    T('watchtower', 'watchtower', 'radar'),
    T('bell', 'bell', 'aaguns', 'drone_nest', 'shield', 'cyberhall', 'citydome'),
    { ...T('powder', 'powdermill', 'nitre'), name: 'Powder' },
    { ...T('sky', 'airfield', 'silo', 'launchpad', 'dropbase', 'skylance'), name: 'Air and sky' },
  ],
  walls: [
    {
      id: 'wall',
      name: 'Wall',
      tool: 'walls',
      words: 'Closes the ring around your city. Drag, or click from corner to corner. The price is for 10 steps.',
    },
    { id: 'tower', name: 'Tower', tool: 'towers', words: 'Sees and shoots far. Archers climb it by themselves.' },
    { id: 'gate', name: 'Gate', tool: 'gates', words: 'Your people pass, enemies do not. Put it on a wall.' },
    { id: 'moat', name: 'Moat', tool: 'ground', set: { what: 'moat' }, words: 'Nobody crosses it until diggers fill it in. Drag to dig.' },
    { id: 'marsh', name: 'Marsh', tool: 'ground', set: { what: 'marsh' }, words: 'Enemies go at half speed here. Drag to make it.' },
    { id: 'trap', name: 'Traps', tool: 'ground', set: { what: 'trap' }, words: 'Hidden, and only enemies walk into them.' },
    { ...T('fort', 'bastion', 'redoubt', 'bunker'), name: 'Fort' },
  ],
  roads: [T('quay'), T('shipyard'), T('station'), T('airport')],
  great: [],
};
const TABS = [
  { id: 'needed', name: 'Needed' },
  { id: 'homes', name: 'Homes' },
  { id: 'food', name: 'Food' },
  { id: 'work', name: 'Work' },
  { id: 'war', name: 'Army' },
  { id: 'walls', name: 'Walls' },
  { id: 'roads', name: 'Roads, ports' },
  { id: 'great', name: 'Great works' },
];
export const MOST = 8;
// the first page: what is needed, and under it these, each a picture and a word. [tab, word, the piece that is its picture]
const GROUPS = [
  ['homes', 'Homes', 'house'],
  ['food', 'Food', 'farm'],
  ['work', 'Work', 'woodcutter'],
  ['walls', 'Walls, towers', 'tower'],
  ['war', 'Army', 'barracks'],
  ['roads', 'Roads, ports', ''],
];
export function add_tile(tab, tile, at = 99) {
  const L = BUILD[tab];
  if (!L) throw new Error(`No tab ${tab} for a tile`);
  if (L.some((t) => t.id === tile.id)) throw new Error(`Tile ${tab}:${tile.id} comes twice`);
  if (L.length >= MOST) throw new Error(`Tab ${tab} is full: at most ${MOST} tiles`);
  L.splice(at, 0, tile);
}
export function add_build_tab(t) {
  if (TABS.some((x) => x.id === t.id)) throw new Error(`Tab build:${t.id} comes twice`);
  TABS.splice(t.at ?? 1, 0, t);
}
// one short sentence each; the others say their own help
const WORDS = {
  house: 'A home for five people. Happy people make it bigger by themselves.',
  well: 'Fires near it go out sooner.',
  market: 'Earns gold every day, and lets you buy and sell.',
  barracks: 'Beds for 12 more soldiers.',
  yard: 'Mending costs less and goes faster.',
  mill: 'Grinds grain into flour: 40% more meals. One serves four farms.',
  bakery: 'Bakes flour into bread: a quarter more meals, and people love it.',
  scriptorium: 'Scribes write books. That is how you learn new inventions.',
  tavern: 'People love it. One serves 80.',
  chapel: 'Lifts hearts and heals grief. One serves 120.',
  granary: 'Room for 500 more food. You want it before winter.',
  smithy: 'Soldiers are ready twice as fast and need half the iron.',
  stable: 'Room for 8 horses: knights and light riders.',
  bell: 'Calls people to arms before a storm.',
  butcher: 'Makes 60% more meals of animals and game.',
  smokehouse: 'Smoked meat and fish keep. Nothing goes bad.',
  hunter: 'Brings game from thick woods in every season.',
  fisher: 'Fish in every season. Needs water nearby.',
  orchard: 'Fruit in summer and autumn, with few workers.',
  hopfield: 'Hops for the brewery. Nobody can eat them.',
  brewery: 'Makes beer from hops. A tavern with beer is loved more.',
  mine: 'Digs iron for swords and knights. Only where there is ore.',
};
export const words_of = (k) => WORDS[k] || first(WONDERS[k]?.gives || H[k]?.help || '');
const NO_GROUND = {
  mine: 'No ore near',
  quarry: 'No rock near',
  fisher: 'No water near',
  hunter: 'No thick woods',
  woodcutter: 'No trees near',
  quay: 'No free shore',
  shipyard: 'No free shore',
};
const AT_SHORE = { quay: 1, shipyard: 1 };
// a place at the sea without room there says which one has it
function shore_words(c, pl, kind) {
  if (kind === 'shipyard' && !harbour_of(c, pl)) return `${pl.name} needs a dock first.`;
  const q = dock_near(c, pl, kind);
  return `No free shore at ${pl.name}. ${q ? `The nearest place of yours that has some is ${q.name}.` : 'None of your places has any.'}`;
}

// ---------------------------------------------------------------- what can be had, at what price
export const kinds_of = (c, pl, tile) => (tile.kinds || []).filter((k) => H[k] && may_stand(pl, k) && opened(c, k)); // what a later age will bring is not shown before
const age_here = (c, k) => (H[k]?.age || 1) <= c.age_of('you');
// the one a tile shows when nobody has chosen: the first that can be had, else the first of this age that must be learned
const best_of = (c, pl, tile) => kinds_of(c, pl, tile)[0] || (tile.kinds || []).find((k) => H[k] && may_stand(pl, k) && age_here(c, k));
const PLAIN = new Set(['stone', 'wood', 'iron', 'food', 'gold']);
// the goods that have no picture of their own are said in words
const bill_rare = (W) => {
  const L = Object.keys(W).filter((k) => !PLAIN.has(k));
  return L.length ? `Also ${bill_words(Object.fromEntries(L.map((k) => [k, W[k]])))}. ` : '';
};
// the huge project of the age, while it can be begun here: begun with carts, not bought
const huge_here = (c, pl) => {
  const V = c.full && c.projects ? project_view(c) : null;
  return V && !V.on && V.can?.ok && V.can.places?.includes(pl.id) && !['sea', 'line'].includes(PROJECT[V.id].kind)
    ? [{ id: V.id, kinds: [V.id], great: 1, huge: 1, name: V.name, words: `${bill_rare(PROJECT[V.id].whole)}Carts bring it bit by bit; what the town needs stays.` }]
    : [];
};
export function tiles_of(c, pl, tab) {
  if (tab === 'great') {
    const huge = huge_here(c, pl);
    if (huge.length) return [...huge, ...works_of(c, pl).slice(-(MOST - 1))];
    return works_of(c, pl);
  }
  return (BUILD[tab] || []).filter((t) => (t.kinds ? best_of(c, pl, t) : !t.show || t.show(c, pl)));
}
function works_of(c, pl) {
  {
    const stand = new Set(c.wonders.map((w) => w.kind));
    return pl.kind !== 'home' && pl.kind !== 'castle'
      ? []
      : Object.keys(WONDERS)
          .filter((k) => !stand.has(k) && (WONDERS[k].age || 1) <= c.age_of('you'))
          .slice(-MOST)
          .map((k) => ({ id: k, kinds: [k], great: 1 }));
  }
}
const flow_of = (c, pl) => (joined(c, pl) ? flow_all(c) : pl.flow) || {};
export function lacks(c, pl, cost) {
  const F = flow_of(c, pl),
    short = [];
  let wait = 0;
  for (const g in cost) {
    const n = Math.ceil(cost[g] - (pl.store[g] || 0) - 1e-6);
    if (n <= 0) continue;
    short.push([g, n]);
    wait = Math.max(wait, F[g] > 0.05 ? n / F[g] : Infinity);
  }
  return { short, wait };
}
// a piece of the walls: its price comes from a preview on free ground outside; a gate is asked for in a wall of yours
function wall_cost(c, pl, tool) {
  const at = (x, y) => ({ x: pl.p.x + x, y: pl.p.y + y }),
    ask = (cmd) => c.preview({ do: 'build', place: pl.id, cmd }),
    R = (pl.rim || 20) + 14;
  if (tool.do === 'paint') return Defs.PAINT[tool.g]?.cost || {};
  if (tool.do === 'gate') {
    for (const q of c.land.pieces.values())
      if (q.kind === 'wall' && !q.dead && q.place === pl.id) {
        const r = ask({ ...tool, p: { x: (q.a.x + q.b.x) / 2, y: (q.a.y + q.b.y) / 2 } });
        if (r.ok) return r.cost;
      }
    return price(tool);
  }
  let r;
  for (const [x, y] of [
    [R, 0],
    [0, R],
    [-R, 0],
    [0, -R],
  ]) {
    r = ask(tool.do === 'wall' ? { ...tool, a: at(x, y), b: at(x + 10, y) } : { ...tool, p: at(x, y), angle: 0 });
    if (r.ok || /^Not enough/.test(r.why)) return r.cost;
  }
  return tool.do === 'wall' ? price(tool) : r.cost;
}
export function tile_state(c, pl, tile, kind, tool) {
  let cost = {},
    off = '';
  if (tile.huge) return { cost: Object.fromEntries(Object.entries(PROJECT[kind].whole).filter(([k]) => PLAIN.has(k))), off: '', short: [], wait: 0 };
  if (tile.state) ({ cost = {}, off = '' } = tile.state(c, pl));
  else if (tile.tool) {
    if (pl.kind === 'site' && !c.land.keep(pl.id)) off = 'Build a barracks first';
    else if (pl.siege) off = 'Not while enemies are at the gate';
    else cost = wall_cost(c, pl, tool);
  } else {
    const r = c.preview({ do: 'build', place: pl.id, cmd: { do: 'house', kind, p: pl.p, angle: 0 } });
    cost = r.cost;
    // without a price it is not the spot under the keep that is wrong
    if (!r.ok && !Object.keys(cost).length) off = opened(c, kind) ? r.why : needs_text(c, kind);
  }
  off = off
    .replace(/\.$/, '')
    .replace(/^Needs: (.)(.*)$/, (_, a, b) => `Learn ${a.toLowerCase()}${b} first`)
    .replace(/^Your builders must learn (.*) first$/, 'Learn $1 first');
  return { cost: Object.fromEntries(Object.entries(cost).filter(([, n]) => n > 0.4)), off, ...lacks(c, pl, cost) };
}
const first_rail = (c) => c.full && opened(c, 'rail') && first_line(c) && !!first_pair(c);
const say_short = (S, most = 3) =>
  S.short.length
    ? `${S.short
        .slice(0, most)
        .map(([g, n]) => `${n} ${g}`)
        .join(' and ')} short, ${Number.isFinite(S.wait) ? span(S.wait) : 'and none comes in'}`
    : '';

// Where it would stand. The search costs up to some milliseconds, so it is asked for one tile at a time and kept until the land changes.
const grounds = new WeakMap(),
  ground_of = (c) => grounds.get(c) || (grounds.set(c, new Ground(c)), grounds.get(c));
class Ground {
  constructor(c) {
    this.c = c;
    this.L = new Map();
  }
  of(pl, kind) {
    const k = pl.id + kind,
      o = this.L.get(k);
    return o && (o.rev === this.c.land.rev || o.t > this.c.n - 200) ? o : null;
  }
  find(pl, kind) {
    const D = AT_SHORE[kind] && dock_spot(this.c, pl, kind);
    if (AT_SHORE[kind]) {
      const o = { rev: this.c.land.rev, t: this.c.n, p: D?.p || null, angle: D?.angle || 0, words: D ? '' : shore_words(this.c, pl, kind) };
      this.L.set(pl.id + kind, o);
      return o;
    }
    const o = { rev: this.c.land.rev, t: this.c.n, p: this.c.spot(pl, kind, { inner: pl.kind === 'site' ? 5 : 7, tries: 120 }) };
    this.L.set(pl.id + kind, o);
    return o;
  }
}

// ---------------------------------------------------------------- what is needed
function why_need(c, pl, k) {
  const s = stands(c, pl).n,
    F = flow_of(c, pl),
    free = Math.floor(pl.room - pl.people),
    n = (g) => tenth(F[g] || 0);
  switch (k) {
    case 'house':
      return free <= 0
        ? 'No free homes: nobody new can come.'
        : `Only ${free} free ${free === 1 ? 'bed' : 'beds'} in the homes. More people can come with more homes.`;
    case 'woodcutter':
    case 'quarry': {
      const g = k === 'quarry' ? 'stone' : 'wood';
      return F[g] > 0.05 ? `Only ${n(g)} ${g} a day comes in.` : `No ${g} comes in.`;
    }
    case 'well':
      return 'There is no well yet: a fire would spread.';
    case 'market':
      return s.market ? 'More people than your markets can serve.' : 'There is no market yet. It earns gold every day.';
    case 'tavern':
      return s.tavern ? 'Not everybody finds a seat in the tavern.' : 'People have nowhere to meet. It lifts their mood.';
    case 'chapel':
      return s.chapel ? 'The chapel is too small for so many.' : 'There is no chapel yet. It lifts hearts and heals grief.';
    case 'granary':
      return 'Food storage is too small for winter.';
    case 'storehouse':
      return 'The stores are nearly full. What comes in is lost.';
  }
  return F.food < 0 ? `You eat ${tenth(-F.food)} more food a day than comes in.` : 'More food, so that more people can live here.';
}
export function needed(c, pl, most = 3) {
  const out = [],
    put = (kind, why, bad = 0) => {
      if (out.length >= most || !kind || out.some((x) => x.kind === kind)) return;
      if (kind === 'districts') return void out.push({ kind, tab: 'districts', tile: { id: 'districts', name: 'District' }, why, bad });
      if (kind === 'wall') return void out.push({ kind, tab: 'walls', tile: BUILD.walls[0], why, bad });
      const tab = tab_with(kind),
        tile = tab && BUILD[tab].find((t) => t.kinds?.includes(kind));
      if (!tile || !opened(c, kind) || !fits(c, pl, kind)) return;
      const G = ground_of(c);
      if (NO_GROUND[kind] && !(G.of(pl, kind) || G.find(pl, kind)).p) return; // no rock, no quarry
      const S = tile_state(c, pl, tile, kind);
      if (!S.off) out.push({ kind, tab, tile, why: dot(why), bad, S });
    };
  for (const x of problems_last(c)) {
    if (x.place && x.place !== pl.id) continue;
    for (const f of [x.fix, ...(x.more || [])]) {
      if (!f) continue;
      const at = f.build?.place || f.cmd?.place || x.place || pl.id,
        k = f.build?.kind || (f.cmd?.do === 'build' && f.cmd.cmd?.kind) || (f.show?.tab === 'walls' ? 'wall' : '');
      if (k && at === pl.id) {
        put(k, x.title || x.text, x.bad);
        break;
      }
    }
  }
  const late = late_needs(c, pl);
  for (const x of late) put(x.kind, x.why);
  for (const k of needs(c, pl)) if (out.length < most && !(k === 'house' && late.some((x) => x.kind === 'districts')) && helps(c, pl, k).ok) put(k, why_need(c, pl, k));
  return out;
}
const tab_with = (kind) => (WONDERS[kind] || PROJECT[kind] ? 'great' : Object.keys(BUILD).find((t) => BUILD[t].some((x) => x.kinds?.includes(kind))));

// ---------------------------------------------------------------- small pictures of the real things, one after the other
// A picture that was made once stands there at once; the others come one in a turn, those still on the page first.
const todo = [],
  done = new Map(),
  NO_ICON = {
    garden: 'farm',
    shelter: 'house',
    court: 'terms',
    quay: 'fisher',
    shipyard: 'fisher',
    workshop: 'hammer',
    station: 'cart',
    airport: 'flag',
  };
let busy = false;
function turn() {
  let f;
  while ((f = todo.shift()) && !f.e.isConnected);
  busy = !!f;
  if (!f) return;
  f.draw();
  setTimeout(turn, 12);
}
export function picture(ui, spec, w, hh, other = 'house') {
  const era = ui.game.camp?.c?.full ? ui.game.camp.c.age_of('you') - 1 : 0;
  if (spec?.build && era > 0 && !spec.level) spec = { ...spec, era }; // as it is built in this age
  const e = h('span.dpic', { style: `width:${w}px;height:${hh}px` }),
    k = Math.min(2, window.devicePixelRatio || 1),
    look = ui.game.world.look,
    key = JSON.stringify([spec, w, hh, look]);
  const show = (from) => {
    if (!from) return fill(e, ic(NO_ICON[other] || other, Math.min(w, hh) * 0.7)); // not modelled yet: a sign stands in
    const v = h('canvas', { width: from.width, height: from.height });
    v.getContext('2d').drawImage(from, 0, 0);
    fill(e, v);
  };
  if (done.has(key)) return (show(done.get(key)), e);
  todo.push({
    e,
    draw() {
      let from = null;
      if (done.has(key)) return show(done.get(key));
      try {
        const S = (ui.small ??= ui.game.stage.small ? ui.game.stage.small : ui.game.stage.R ? new Small(ui.game.stage) : null);
        if (S) {
          S.look = look;
          from = S.draw(spec, r0(w * k), r0(hh * k));
          if (no_model.has(spec.build)) from = null;
        }
      } catch {
        from = null;
      }
      // the canvas may be used again for the next picture: keep one of our own
      if (from) {
        const v = h('canvas', { width: from.width, height: from.height });
        v.getContext('2d').drawImage(from, 0, 0);
        from = v;
      }
      if (done.size > 150) done.clear();
      done.set(key, from);
      show(from);
    },
  });
  if (!busy) {
    busy = true;
    setTimeout(turn, 0);
  }
  return e;
}
const spec_of = (tile, kind, o) =>
  kind
    ? { build: kind, ...((WONDERS[kind] || PROJECT[kind]) && { level: 9 }) }
    : tile.id === 'wall'
      ? { wall: o.walls.mat, top: o.walls.top, h: Defs.WALL_H[o.walls.h].h }
      : tile.id === 'tower'
        ? { tower: o.towers.shape, roof: o.towers.roof, arm: o.towers.arm }
        : tile.id === 'gate'
          ? { gate: o.gates.style }
          : tile.id === 'trap'
            ? { trap: 'spikes' }
            : null;
export const costs = (cost, short = [], size = 15) =>
  h(
    'span.dcost',
    {},
    ...KINDS.concat(Object.keys(cost).filter((g) => !KINDS.includes(g)))
      .filter((g) => cost[g] > 0)
      .map((g) =>
        h('span' + (short.some((x) => x[0] === g) ? '.short' : ''), { 'data-tip': name_of(g) }, ic(good_icon(g), size), String(Math.ceil(cost[g] - 1e-6))),
      ),
  );

// ---------------------------------------------------------------- the drawer
const last = { tab: 'needed' };
class BuildDrawer {
  constructor(ui, box, x) {
    dress();
    this.ui = ui;
    this.hud = ui.hud;
    this.c = ui.game.camp.c;
    this.k = ui.game.camp;
    this.box = box;
    this.wrap = box.parentNode;
    this.wrap.classList.add('dwide');
    if (!this.hud.looks.hidden) this.hud.toggleLooks();
    this.ground = ground_of(this.c);
    this.pics = new Map();
    this.over = null;
    this.own = null;
    const [want, more] = String((x && typeof x === 'object' ? x.tab : x) || '').split(':');
    this.more = more; // for the tab of another file: what it should have in the hand
    this.tabs = h('div.dtabs');
    this.main = h('div.dmain');
    this.say = h('div.dsay');
    this.hold = h('div.dhold');
    fill(box, this.hold, this.tabs, this.main, this.say);
    const L = this.open_tabs();
    this.tab = L.some((t) => t.id === want) ? want : (L.find((t) => t.first?.(this.c, this.at())) || L[0]).id;
    // something was built, or taken back: look again at once
    this.up = () => setTimeout(() => this.box.isConnected && this.draw(), 60);
    addEventListener('pointerup', this.up);
  }
  at() {
    return this.k.here();
  }
  open_tabs() {
    const pl = this.at();
    return TABS.filter((t) => (t.make ? !t.open || t.open(this.c, pl) : t.id === 'needed' || tiles_of(this.c, pl, t.id).length));
  }
  go(tab) {
    if (tab === this.tab) return;
    this.hud.choose('');
    this.own?.close?.();
    this.own = null;
    this.tab = last.tab = tab;
    this.over = null;
    this.once = null;
    this.mk = '';
    this.draw();
  }
  // what is in the hand, as [tile, kind], whoever put it there
  held() {
    const t = this.hud.tab,
      o = this.hud.opt;
    if (!t || t === 'remove') return null;
    const w = BUILD.walls.find((x) => x.tool === t && (!x.set || x.set.what === o.ground.what));
    if (w) return ['walls', w, ''];
    const kind = o[t]?.kind,
      tab = kind && tab_with(kind);
    if (!tab) return null;
    return [tab, tab === 'great' ? { id: kind, kinds: [kind], great: 1 } : BUILD[tab].find((x) => x.kinds?.includes(kind)), kind];
  }
  draw() {
    const pl = this.at(),
      hand = this.held(),
      L = this.open_tabs();
    if (hand && !globalThis.unfold && hand[0] === 'great' && L.some((t) => t.id === 'roads')) hand[0] = 'roads';
    if (hand && !this.once && hand[0] !== this.tab && L.some((t) => t.id === hand[0])) {
      this.tab = last.tab = hand[0];
      this.mk = '';
    }
    if (!L.some((t) => t.id === this.tab)) this.tab = L[0].id;
    // one piece out of "Needed" is put down once
    if (this.once && this.count(this.once) !== this.once.n) {
      this.once = null;
      this.hud.choose('');
      return;
    }
    if (!hand) this.once = null;
    this.small(hand);
    this.head(pl, L);
    const own = TABS.find((t) => t.id === this.tab && t.make),
      gone = this.hud.tab === 'remove';
    if (own && !gone) {
      if (!this.own) {
        fill(this.main);
        this.own = own.make(this.ui, this.main, this.more);
        this.more = '';
        this.mk = '';
        fill(this.say);
        this.sk = '';
      }
      return this.own.draw?.();
    }
    if (gone) this.removing();
    else if (this.tab === 'needed') this.need(pl, hand);
    else this.tiles(pl, hand);
    this.tell(pl, hand);
  }
  // something is in the hand: one line is left of the drawer, so that the land is free to look at
  small(hand) {
    const on = !!hand && !globalThis.unfold;
    this.wrap.classList.toggle('dhand', on);
    if (!on) return void (this.hold.key && ((this.hold.key = ''), fill(this.hold)));
    this.over = null;
    const name = WONDERS[hand[2]]?.name || this.called(hand[2]) || hand[1]?.name || '',
      key = hand[1]?.id + name;
    if (this.hold.key === key) return;
    this.hold.key = key;
    fill(
      this.hold,
      h('b.dname', {}, name),
      h('span.grow', {}, hand[1]?.tool ? hand[1].words || 'Draw it on the land.' : 'Click the land. Good places glow. R turns it.'),
      btn('Back', 'oak', { cls: 'sm', tip: 'Put it down (Esc)', n: 'hand-down' }, () => this.hud.choose('')),
    );
  }
  count(o) {
    let n = 0;
    for (const q of this.c.land.pieces.values()) if (!q.dead && q.place === o.place && (q.sub === o.kind || q.kind === o.kind)) n++;
    return n;
  }
  // a part is drawn again only when it says something else, and never under a pressed finger
  // a function for a kid is only called when the part is drawn: tiles with pictures cost
  put(e, was, key, ...kids) {
    if (this[was] === key || (this[was] && e.querySelector(':active'))) return false;
    this[was] = key;
    fill(e, ...kids.map((k) => (typeof k === 'function' ? k() : k)));
    return true;
  }
  // the top of the drawer: nothing on the first page; on a group's page the way back (tests see every tab in a row)
  way(L, gone, pl = this.at()) {
    const tab = (id, words) =>
      btn(words, 'none', { cls: 'dtab' + (id === this.tab && !gone ? ' on' : ''), n: 'build-tab-' + id }, () =>
        gone && id === this.tab ? this.hud.choose('') : this.go(id),
      );
    if (globalThis.unfold) return L.map((t) => tab(t.id, t.name));
    if (this.tab === 'needed') return [];
    const name =
      this.tab === 'roads' && L.some((t) => t.id === 'great') ? 'Roads, great works' : GROUPS.find((g) => g[0] === this.tab)?.[1] || L.find((t) => t.id === this.tab)?.name;
    return [
      btn('Back', 'oak', { cls: 'sm', n: 'build-tab-needed' }, () => (gone ? this.hud.choose('') : this.go('needed'))),
      h('b.dname', {}, name),
      this.tab === 'homes' && L.some((t) => t.id === 'districts') ? tab('districts', this.small_town(pl)) : null,
    ];
  }
  small_town(pl) {
    const g = to_city(this.c, pl);
    return g ? `Districts: needs ${g.need} people, ${pl.name} has ${g.have}` : 'Paint districts';
  }
  // a building as it is called in this age: what you build now is a drill hall, no barracks
  called(kind) {
    return !H[kind] ? '' : this.c.full ? era_name(kind, this.c.age_of('you') - 1) : H[kind].name;
  }
  groups(L) {
    if (globalThis.unfold) return null;
    const has = (id) => L.some((t) => t.id === id);
    return h(
      'div.dgroups',
      {},
      ...GROUPS.filter(([id]) => has(id) || (id === 'roads' && has('great'))).map(([id, word, kind]) => {
        const to = has(id) ? id : 'great',
          b = btn('', 'none', { cls: 'dgroup', n: 'build-tab-' + to }, () => this.go(to));
        b.append(
          kind ? this.pic(spec_of(BUILD.walls.find((t) => t.id === kind) || { id: kind }, BUILD.walls.some((t) => t.id === kind) ? '' : kind, this.hud.opt), 64, 46, kind) : h('span.dpic', { style: 'width:64px;height:46px' }, ic('road', 32)),
          h('b', {}, id === 'roads' && has('great') ? 'Roads, great works' : word),
        );
        return b;
      }),
    );
  }
  head(pl, L) {
    const g = this.ui.game,
      can = [g.canUndo(), g.canRedo()],
      gone = this.hud.tab === 'remove',
      many = this.k.mine().length > 1,
      room = room_for(pl);
    if (!(performance.now() < this.oldT)) ((this.oldT = performance.now() + 3000), (this.old = pl.id === seat(this.c)?.id ? renew_line(this.c) : null));
    const old = this.old,
      key = [this.tab, can, gone, pl.id, room && built(this.c, pl), L.map((t) => t.id), old?.n, this.tab === 'homes' && this.small_town(pl)].join();
    if (this.hk === key) return;
    const tool = (n, pic, tip, on, off, act) => btn('', 'none', { ic: pic, icSize: 21, cls: 'dtool' + (on ? ' on' : ''), tip, off, n }, act);
    this.put(
      this.tabs,
      'hk',
      key,
      ...this.way(L, gone),
      old && this.tab === 'needed' ? btn('Make all new', 'brass', { cls: 'sm', n: 'build-renew', tip: `${old.n} buildings of ${pl.name} are from an older age, walls and castle too. See the price first` }, () => this.hud.follow(old.go)) : null,
      h('span.dwhere', {}, room ? `${pl.name}: ${built(this.c, pl)} of ${room}` : many ? pl.name : ''),
      can[0] ? tool('undo', 'undo', 'Take back', 0, 0, () => g.undo()) : null,
      can[1] ? tool('redo', 'redo', 'Do again', 0, 0, () => g.redo()) : null,
      tool('remove', 'remove', 'Remove (X)', gone, 0, () => this.hud.choose(gone ? '' : 'remove')),
      globalThis.unfold || this.tab === 'homes' ? tool('looks', 'looks', 'Colors and roofs', 0, 0, () => this.looks()) : null,
    );
  }
  looks() {
    const u = this.hud;
    u.shut();
    u.lk ??= u.doors.build;
    u.toggleLooks();
  }
  pic(spec, w, hh, other) {
    if (!spec) return h('span.dpic', { style: `width:${w}px;height:${hh}px` }, ic(other, hh * 0.72));
    return picture(this.ui, spec, w, hh, other);
  }
  // ----- the three things worth building -----
  need(pl, hand) {
    const L = needed(this.c, pl);
    this.needs = L;
    const key =
      'need' +
      pl.id +
      JSON.stringify(L.map((x) => [x.kind, x.why, x.S?.cost, x.S?.short.map((s) => s[0]), x.S && Number.isFinite(x.S.wait) && span(x.S.wait)])) +
      (hand?.[2] || hand?.[1].id || '');
    this.put(
      this.main,
      'mk',
      key + this.open_tabs().map((t) => t.id).join(),
      () => L.length
        ? h(
            'div.dneeds',
            {},
            ...L.map((x) => {
              const on = hand && (x.kind === hand[2] || x.kind === hand[1].id),
                b = btn('', 'none', { cls: 'dneed' + (on ? ' on' : '') + (x.S?.short.length ? ' dpoor' : ''), n: 'need-' + x.kind }, () =>
                  on ? this.hud.choose('') : this.take(pl, x),
                );
              b.append(
                this.pic(x.kind === 'districts' ? null : spec_of(x.tile, x.kind === 'wall' ? '' : x.kind, this.hud.opt), 84, 74, x.kind === 'districts' ? 'house' : x.kind),
                h(
                  'span.grow',
                  {},
                  h('span.dtop', {}, h('b', {}, this.called(x.kind) || x.tile.name), x.S ? costs(x.S.cost, x.S.short) : null),
                  h('span.dwhy', {}, x.S?.short.length ? cap(dot(say_short(x.S))) : x.why),
                ),
              );
              return b;
            }),
          )
        : this.c.play?.exile
          ? h('div.dwell', {}, h('b', {}, 'No land of your own.'), ' First find a way back.')
          : h('div.dwell', {}, h('b', {}, 'All is well here.'), ' Build what you like.'),
      () => this.groups(this.open_tabs()),
    );
  }
  // puts it in your hand and shows a good spot for it
  take(pl, x) {
    if (x.kind === 'districts') return this.go('districts');
    if (x.kind === 'wall') {
      this.go('walls');
      return this.choose(pl, x.tile, '');
    }
    this.once = { kind: x.kind, place: pl.id };
    this.once.n = this.count(this.once);
    this.choose(pl, x.tile, x.kind, true);
  }
  choose(pl, tile, kind, fly) {
    const u = this.hud;
    if (tile.pick) return tile.pick(u);
    if (tile.great) return u.greatAt(kind, pl);
    if (kind === 'station' && first_rail(this.c)) return BUILD.roads.find((t) => t.id === 'way_rail').pick(u); // the whole price of the first railway before the first station
    if (tile.tool) {
      if (tile.set) Object.assign(u.opt.ground, tile.set);
      return u.choose(tile.tool);
    }
    const tab = u.opt[tab_with(kind)] && !['walls', 'great'].includes(tab_with(kind)) ? tab_with(kind) : 'work';
    u.opt[tab].kind = kind;
    u.choose(tab);
    let { p, angle } = this.ground.of(pl, kind) || this.ground.find(pl, kind);
    u.shore = p && AT_SHORE[kind] ? { kind, p, angle } : null;
    if (!p) return;
    if (!u.shore && pl.id === seat_id(this.c) && u.behind(p, pl.p)) p = u.goodSpot({ do: 'house', kind }, 7, 32) || p;
    if (fly)
      u.k.fly({ x: (p.x * 1.4 + pl.p.x * 0.6) / 2, y: (p.y * 1.4 + pl.p.y * 0.6) / 2 }, Math.max(46, Math.hypot(p.x - pl.p.x, p.y - pl.p.y) * 1.7));
    u.spot(p);
  }
  // ----- the tiles of a tab -----
  tiles(pl, hand) {
    const c = this.c,
      o = this.hud.opt,
      with_great = !globalThis.unfold && this.tab === 'roads',
      L = [...tiles_of(c, pl, this.tab), ...(with_great ? tiles_of(c, pl, 'great') : [])].map((tile) => {
        const mine = hand && hand[1].id === tile.id,
          have = tile.great ? tile.kinds : kinds_of(c, pl, tile),
          kind = tile.kinds ? (mine && hand[2]) || (have.includes(this.pics.get(tile.id)) && this.pics.get(tile.id)) || best_of(c, pl, tile) : '',
          S = tile_state(c, pl, tile, kind, tile.tool && this.tool_of(tile)),
          G = kind && !S.off && NO_GROUND[kind] ? this.ground.of(pl, kind) : null;
        if (kind && NO_GROUND[kind] && !S.off && !G) this.seek(pl, kind);
        return { tile, kind, have, mine, S, near: G && !G.p ? NO_GROUND[kind] : '', far: G?.words };
      });
    this.L = L;
    // one reason on every tile is said once, under them
    this.same = L.length > 1 && L[0].S.off && L.every((x) => x.S.off === L[0].S.off) ? L[0].S.off : '';
    const key =
      this.tab +
      pl.id +
      JSON.stringify(L.map((x) => [x.tile.id, x.kind, x.mine, x.S.off, x.S.cost, x.S.short.map((s) => s[0]), this.wait(x), x.near])) +
      JSON.stringify([o.walls, o.towers, o.gates]);
    this.put(this.main, 'mk', key, () => h('div.dtiles', {}, ...L.map((x) => this.tile(pl, x))));
  }
  wait(x) {
    if (!x.S.short.length) return '';
    if (!Number.isFinite(x.S.wait)) return 'none comes in';
    const t = span(x.S.wait)
      .replace(/^about /, '')
      .replace(/^a day$/, '1 day');
    return /hours/.test(t) ? 'soon' : 'in ' + t;
  }
  tool_of(tile) {
    const o = this.hud.opt;
    if (tile.tool === 'walls') return { do: 'wall', ...o.walls };
    if (tile.tool === 'towers') return { do: 'tower', ...o.towers };
    if (tile.tool === 'gates') return { do: 'gate', ...o.gates };
    return tile.id === 'trap' ? { do: 'trap', kind: o.ground.kind } : { do: 'paint', g: tile.id, r: o.ground.r };
  }
  tile(pl, x) {
    const { tile, kind, S } = x,
      name = tile.name && x.have.length !== 1 ? (x.mine && kind ? this.called(kind) : tile.name) : WONDERS[kind]?.name || this.called(kind) || tile.name,
      ribbon = S.off ? '' : x.near || this.wait(x);
    const b = btn(
      '',
      'none',
      { cls: 'dtile' + (x.mine ? ' on' : '') + (S.off ? ' shut' : S.short.length ? ' dpoor' : ''), off: !!S.off, n: 'tile-' + tile.id },
      () => {
        if (x.mine) return this.hud.choose('');
        this.choose(pl, tile, kind);
      },
    );
    b.append(
      h(
        'span.dbox',
        {},
        this.pic(spec_of(tile, kind, this.hud.opt), 94, 50, tile.pic || kind || tile.id),
        ribbon ? h('i.dribbon', {}, ribbon) : null,
      ),
      h('b', {}, name),
      S.off ? h('span.doff', {}, this.same ? (/full/.test(this.same) ? 'No room' : 'Not now') : S.off) : costs(S.cost, S.short, 14),
    );
    // disabled buttons hear no pointer, so the box around it does
    const e = h('span.dcell', {}, b);
    e.addEventListener('pointerenter', () => ((this.over = tile.id), this.tell(pl, this.held())));
    e.addEventListener('pointerleave', () => ((this.over = null), this.tell(pl, this.held())));
    return e;
  }
  // one search in a turn, so that no picture waits for it
  seek(pl, kind) {
    if (this.seeking) return;
    this.seeking = setTimeout(() => {
      this.seeking = 0;
      if (!this.box.isConnected) return;
      this.ground.find(pl, kind);
      this.draw();
    }, 40);
  }
  removing() {
    this.L = null;
    const o = this.hud.opt.remove;
    this.put(
      this.main,
      'mk',
      'remove' + o.what + o.r,
      h(
        'div.dremove',
        {},
        h('span.ico', {}, ic('remove', 40)),
        h(
          'div.grow',
          {},
          h('b', {}, o.what === 'ground' ? 'Make dry ground again' : 'Take things down'),
          h(
            'div',
            {},
            o.what === 'ground'
              ? 'Drag over moat or marsh.'
              : 'Click a piece, or drag a box over many. You see what you get back before you say yes.',
          ),
        ),
        this.seg('what', o, [
          ['pieces', 'Buildings and walls'],
          ['ground', 'Moat and marsh'],
        ]),
        o.what === 'ground' ? this.seg('r', o, WIDTHS) : null,
      ),
    );
  }
  seg(key, o, items, then) {
    return h(
      'div.dseg',
      {},
      ...items.map(([v, t]) =>
        btn(t, 'none', { cls: 'seg' + (o[key] === v ? ' on' : ''), n: `pick-${key}-${v}` }, () => {
          o[key] = v;
          then?.(v);
          this.ui.hands.set(this.hud.tool());
          this.sk = '';
          this.draw();
        }),
      ),
    );
  }
  // ----- the line below: what the tile under the pointer, or in your hand, is for, and which of its forms -----
  tell(pl, hand) {
    const u = this.hud,
      x = this.L?.find((t) => t.tile.id === (this.over ?? hand?.[1].id)),
      o = u.opt;
    if (u.tab === 'remove') return void this.put(this.say, 'sk', 'remove', h('span.grow', {}, 'Undo brings everything back.'));
    if (this.tab === 'needed') {
      const t = hand
        ? 'Click the land to build it. The ring shows a good spot. R turns it.'
        : this.needs?.length
          ? 'The most useful things for now.'
          : '';
      return void this.put(this.say, 'sk', 'n' + t, h('span.grow', {}, t));
    }
    if (!x) {
      const t = this.same ? dot(this.same) : 'Choose what to build, then click the land.';
      return void this.put(this.say, 'sk', 'none' + t, h('span.grow' + (this.same ? '.warn' : ''), {}, t));
    }
    const S = x.S,
      words = x.tile.words || words_of(x.kind),
      line = S.off
        ? `${dot(S.off)} ${words}`
        : [x.far || (x.near ? `${x.near} ${pl.name}.` : ''), S.short.length ? cap(dot(say_short(S))) : '', words].filter(Boolean).join(' '),
      forms = x.mine ? this.forms(x) : [],
      key = [x.tile.id, x.kind, line, x.mine, JSON.stringify(x.mine ? [o.walls, o.towers, o.gates, o.ground] : 0)].join();
    this.put(
      this.say,
      'sk',
      key,
      h(
        'span.grow' + (S.off || S.short.length ? '.warn' : ''),
        {},
        line,
        x.mine && !S.off ? h('i', {}, x.tile.tool ? '' : ' Click the land. R turns it.') : null,
      ),
      ...forms,
    );
  }
  forms(x) {
    const u = this.hud,
      o = u.opt,
      id = x.tile.id,
      row = (t, e) => h('div.dform', {}, t ? h('span', {}, t) : null, e);
    if (x.have.length > 1)
      return [
        row(
          '',
          h(
            'div.dseg',
            {},
            ...x.have.map((k) =>
              btn(this.called(k), 'none', { cls: 'seg' + (k === x.kind ? ' on' : ''), n: 'kind-' + k }, () => {
                this.pics.set(id, k);
                this.choose(this.at(), x.tile, k);
              }),
            ),
          ),
        ),
      ];
    if (id === 'wall')
      return [
        row(
          '',
          this.seg('mat', o.walls, [
            ['wood', 'Wood'],
            ['stone', 'Stone'],
          ]),
        ),
        row('Height', this.seg('h', o.walls, names(Defs.WALL_H))),
      ];
    if (id === 'tower')
      return [
        row(
          '',
          this.seg(
            'shape',
            o.towers,
            names(Defs.TOWER).map(([k, t]) => [k, t.replace(/ tower$/, '').replace('Eight-sided', 'Eight')]),
            (v) => {
              if (!Defs.TOWER[v].heavy && Defs.ARM[o.towers.arm].heavy) o.towers.arm = 'archers';
              u.fit();
            },
          ),
        ),
        row(
          'Height',
          this.seg(
            'h',
            o.towers,
            Defs.TOWER_H.filter((n) => n <= Defs.TOWER[o.towers.shape].h_max).map((n) => [n, String(n)]),
          ),
        ),
        row(
          'Weapon',
          this.seg('arm', o.towers, names(Defs.ARM), () => u.fit()),
        ),
      ];
    if (id === 'gate')
      return [
        row(
          '',
          this.seg(
            'style',
            o.gates,
            names(Defs.GATE).map(([k, t]) => [k, t.replace(/ gate$/, '')]),
          ),
        ),
      ];
    if (id === 'trap')
      return [
        row(
          '',
          this.seg(
            'kind',
            o.ground,
            [...Object.keys(Defs.TRAP), ...Object.keys(Defs.WAR.work)].map((k) => [k, Defs.TRAP[k].name]),
          ),
        ),
      ];
    if (id === 'moat' || id === 'marsh') return [row('Brush', this.seg('r', o.ground, WIDTHS))];
    return [];
  }
  close() {
    removeEventListener('pointerup', this.up);
    clearTimeout(this.seeking);
    this.own?.close?.();
    this.wrap.classList.remove('dwide', 'dhand');
    if (this.hud.tab) this.hud.choose('');
  }
}
const WIDTHS = [
    [1, 'Small'],
    [1.6, 'Middle'],
    [2.5, 'Large'],
    [4, 'Huge'],
  ],
  names = (t) => Object.keys(t).map((k) => [k, t[k].name]);

add_page('build', { title: 'Build', make: (ui, box, x) => new BuildDrawer(ui, box, x) });

// ---------------------------------------------------------------- how both drawers look
const CSS = `
#ui.play .drawer.dwide { width:900px; left:min(50%,calc(100vw - 678px)); height:auto; min-height:150px; padding:11px 18px 13px; } #ui.play .drawer.dwide .pgbody { overflow:visible; display:flex; flex-direction:column; gap:9px; }
.dtabs { display:flex; align-items:center; gap:2px; height:32px; } .k.none.dtab { height:32px; padding:0 11px 2px; font:400 17px/1 Luminari,Palatino,serif; color:var(--cream2); white-space:nowrap; border-radius:6px 6px 0 0; } .dtab:hover { color:#fff3d6; background:rgba(255,214,140,.12); } .dtab.on { color:var(--gold); box-shadow:inset 0 -3px 0 #e9bd68; }
.dgroups { display:grid; grid-template-columns:repeat(6,1fr); gap:8px; margin-top:8px; } .k.none.dgroup { flex-direction:column; align-items:center; gap:3px; min-height:80px; padding:5px 4px 6px; border-radius:8px; color:var(--ink); background:linear-gradient(#f1dfb6,#d8ba85); box-shadow:inset 0 0 0 1px rgba(255,246,214,.7),0 0 0 1.5px #5d3b12,0 3px 6px rgba(10,4,0,.4); } .dgroup b { font:700 15px/1.05 Palatino,serif; } .dgroup:hover { filter:brightness(1.06); } .dname { font:400 19px/1 Luminari,Palatino,serif; color:var(--gold); margin:0 8px; }
.dwhere { flex:1; text-align:right; padding-right:8px; font:italic 15px/1 Palatino,serif; color:var(--cream2); text-wrap:balance; } .k.none.dtool { width:34px; height:32px; justify-content:center; border-radius:6px; color:var(--cream); } .dtool:hover:not(:disabled) { background:rgba(255,214,140,.2); } .dtool:disabled { opacity:.35; filter:none; } .dtool.on { background:#96301f; box-shadow:0 0 0 1.5px #ffd9a8; }
.dtiles { display:grid; grid-template-columns:repeat(8,1fr); gap:7px; } .dcell { display:flex; min-width:0; } .k.none.dtile { width:100%; min-height:102px; flex-direction:column; align-items:center; justify-content:flex-start; gap:3px; padding:3px 3px 6px; border-radius:7px; color:var(--ink); text-align:center; background:linear-gradient(#f1dfb6,#d8ba85); box-shadow:inset 0 0 0 1px rgba(255,246,214,.7),0 0 0 1.5px #5d3b12,0 3px 6px rgba(10,4,0,.4); } .dtile b { font:700 15px/1.05 Palatino,serif; }
.dtile:hover:not(:disabled), .dneed:hover { filter:brightness(1.06); transform:translateY(-1px); } .dtile.on, .dneed.on { box-shadow:inset 0 0 0 1px #fff3c9,0 0 0 3px #ffdc86,0 0 16px rgba(255,208,110,.6) !important; } .dtile.shut { filter:none; color:rgba(47,32,19,.85); background:linear-gradient(#cdbb95,#b39c70); } .dtile.shut .dpic { opacity:.45; filter:saturate(.3); }
.dbox { position:relative; display:block; } .dpic { display:grid; place-items:center; overflow:hidden; color:#5b3513; --hole:#ecd8ab; --shade:rgba(58,32,10,.45); } .dpic canvas { width:100%; height:100%; display:block; } .dribbon { position:absolute; left:50%; bottom:-1px; transform:translateX(-50%); padding:1px 7px 2px; border-radius:9px; background:#7a2316; color:#ffe9cf; font:600 14px/1.05 Palatino,serif; white-space:nowrap; } .doff { font:400 14px/1.05 Palatino,serif; color:#6d190e; }
.dhold { display:none; align-items:center; gap:10px; font:400 16px/1.2 Palatino,serif; color:var(--cream); } .dhold .dname { margin:0 4px 0 0; } .dhand .dhold { display:flex; } .dhand :is(.dtabs,.dmain), .dhand .dsay:not(:has(.dform)), .dhand .dsay > .grow { display:none; }
#ui.play .drawer.dwide.dhand.dhand { min-height:0 !important; height:auto; padding:7px 14px 8px; }
#ui.play .drawer.dwide:has([data-n^='build-tab']) { min-height:240px; display:flex; flex-direction:column; } #ui.play .drawer.dwide:has([data-n^='build-tab']) .pgbody { flex:1; } .drawer.dwide .dsay:last-child { margin-top:auto; }
.dcost { display:inline-flex; flex-wrap:wrap; justify-content:center; gap:1px 6px; font:600 14px/1.1 Palatino,serif; } .dcost > span { display:inline-flex; align-items:center; gap:2px; } .dcost .short { color:#a01e0f; font-weight:700; }
.dsay { display:flex; flex-wrap:wrap; align-items:center; gap:6px 14px; min-height:22px; font:400 16px/1.2 Palatino,serif; color:var(--cream); } .dsay .grow { min-width:240px; } .dsay i { color:var(--cream2); } .dsay .warn { color:#ffd3bd; } .dform { display:flex; align-items:center; gap:7px; color:var(--cream2); font-size:15px; }
.dseg { display:flex; border:1.5px solid #8d673a; border-radius:7px; overflow:hidden; color:var(--ink); background:linear-gradient(#f3e2bb,#dcc190); } .dseg .k.none.seg { min-height:28px; padding:2px 9px 3px; white-space:nowrap; }
.k.none.seg.on:hover:not(:disabled) { background:linear-gradient(#a06c35,#7d4e21); color:#fff1cb; }
.dneeds { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; } .k.none.dneed { min-height:92px; align-items:center; gap:10px; padding:8px 12px 8px 8px; border-radius:8px; color:var(--ink); text-align:left; background:linear-gradient(#f3e2bb,#dcbf8b); box-shadow:inset 0 0 0 1px rgba(255,246,214,.7),0 0 0 1.5px #5d3b12,0 3px 6px rgba(10,4,0,.4); } .dneed .grow { display:flex; flex-direction:column; gap:5px; min-width:0; } .dtop { display:flex; flex-direction:column; align-items:flex-start; gap:3px; } .dtop b { font:400 20px/1 Luminari,Palatino,serif; color:#3b1d08; } .dwhy { font:400 15px/1.18 Palatino,serif; } .dneed.dpoor .dwhy { color:#7a1a10; }
.dwell { min-height:92px; display:grid; place-content:center; text-align:center; font-size:18px; color:var(--cream); } .dwell b { font:400 24px/1.3 Luminari,Palatino,serif; color:var(--gold); }
.dremove { display:flex; align-items:center; gap:14px; min-height:92px; font:400 16px/1.25 Palatino,serif; color:var(--cream); } .dremove b { font:400 21px/1.2 Luminari,Palatino,serif; color:var(--gold); }
`;
let on = false;
export function dress() {
  if (on) return;
  on = true;
  document.head.append(h('style', {}, CSS));
}
