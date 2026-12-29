// Saving and opening a campaign, the old valley and the full game (docs/FULL.md 3.4).
// A package of the full game asks for its own key from its own file: save_key('name', { fresh, pack, unpack, lay }).
//   fresh(c)     its default, at the start and when an older save has none
//   pack(v, c)   what is written, plain data (left out: the value as it stands). Never changes v
//   unpack(p, c) the value again out of what was written
//   lay(c)       puts the ground that follows from it into c.land.lay(...), before the ground of the save is read
import { make_place, all_trades } from './city.js';
import { make_lords, share_step } from './lords.js';
import { GOALS } from './goals.js';
import { make_folk } from './people.js';
import { tales0 } from './tales.js';
import { even } from './food.js';
import { relink, joined } from './realm.js';
import { far_open, far_pack } from './far.js';
import { general_knows } from './general.js';
import { mode_of } from './council/jobs.js';
import { skill_of } from './council/members.js';
import { roads_new, redo_of } from './roads.js';
import { council_wake } from './council.js';
import { research_new } from './research.js';
import { war_new } from './war.js';
import { restore_builders } from './upgrade.js';
import { VALLEY } from './marches.js';
import { FRESH, full_state } from './worldsum.js';
import { RIDE } from './roadnet.js'; // lay_ways of ways.js, see there
import { lay_blocks } from './districts.js';
import { lay_towns } from './towns.js';
import { ways_opened } from './ways.js';
import { seat, seat_id } from './seat.js';

const V = (x, y) => ({ x, y });
general_knows({ mode_of, skill_of });

// var: a file may ask for its key while this one is still being loaded
var own;
export function saved_keys() {
  return (own ||= new Map());
}
export function save_key(name, how = {}) {
  if (saved_keys().has(name)) throw new Error(`Two files save the key ${name}`);
  saved_keys().set(name, how);
}
const full_keys = () => new Set([...Object.keys(FRESH), ...saved_keys().keys()]);

function read_full(c, d) {
  c.me = d.me;
  for (const k of full_keys()) {
    if (d[k] === undefined) continue;
    const f = saved_keys().get(k)?.unpack;
    c[k] = f ? f(d[k], c) : d[k];
  }
  full_state(c);
}
// The ground that follows from lists. Ways and districts have their names in FULL.md 4.6, others bring a lay of their own.
function lay_all(c, land) {
  c.land = land;
  lay_towns(c);
  lay_blocks(c);
  RIDE.lay_ways(c);
  for (const h of saved_keys().values()) h.lay?.(c);
}

// ---------------------------------------------------------------- writing
export function toDict(c) {
  c.make();
  if (!c.full && c.fights.some((f) => f.battle) && c.before_fight) return c.before_fight;
  return copy(c, c.land.toDict());
}
// The same as text, for a save in the middle of play: made once and not copied twice.
export function toText(c) {
  c.make();
  return !c.full && c.fights.some((f) => f.battle) && c.before_fight ? JSON.stringify(c.before_fight) : JSON.stringify(plain(c, c.land.toDict()));
}
// The same text in small parts, for the save before a fight (app/before.js). Nothing may change in between.
export function* text_parts(c) {
  c.make();
  const d = plain(c, null),
    out = [];
  let n = 0;
  yield;
  for (const k in d) {
    let v = d[k];
    if (k === 'land') {
      v = yield* c.land.dict_parts();
      if (c.full) v.bag = { stone: 0, wood: 0, gold: 0 };
      yield;
    }
    const s = JSON.stringify(v);
    if (s === undefined) continue;
    out.push(`${JSON.stringify(k)}:${s}`);
    if ((n += s.length) > 80000) {
      n = 0;
      yield;
    }
  }
  return `{${out.join()}}`;
}
export const copy = (c, land) => JSON.parse(JSON.stringify(plain(c, land)));
// The same in small parts, with the land. Nothing may change in between: only while a fight is set up, see campaign.js.
export function* copy_parts(c) {
  const d = plain(c, null),
    o = {};
  yield;
  let n = 0;
  for (const k in d) {
    if (k === 'land') {
      o.land = yield* c.land.dict_parts(); // all its own, nothing in it changes with the land
      yield;
      continue;
    }
    const s = JSON.stringify(d[k]);
    if (s === undefined) continue;
    o[k] = JSON.parse(s);
    if ((n += s.length) > 80000) {
      n = 0;
      yield;
    }
  }
  return o;
}
export function plain(c, land) {
  const d = { v: 1, plus: 1, land };
  if (c.full) {
    full_state(c);
    d.full = true;
    if (land) land.bag = { stone: 0, wood: 0, gold: 0 }; // filled from the store before every use, also by a mere look: not state
    d.me = c.me;
  }
  for (const k of PLAIN) d[k] = c[k];
  if (c.full)
    for (const k of full_keys()) {
      const f = saved_keys().get(k)?.pack;
      d[k] = f ? f(c[k], c) : c[k];
    }
  d.redo = redo_of(c);
  for (const k of MAPS) d[k] = [...c[k].values()];
  d.carts = d.carts.map((k) => ({ ...k, path: k.path.flatMap((q) => [q.x, q.y]) })); // long ways, as plain numbers: a third of the room
  d.places = d.places.map((q) => {
    if (!joined(c, q)) return q;
    const o = { ...q, store: null };
    delete o.larder;
    return o;
  }); // theirs are in the vault
  d.fights = c.fights.map((f) => ({
    ...f,
    battle: null,
    win: null,
    in: f.far ? f.in : undefined,
    gone: f.far ? f.gone : undefined,
    far: f.far ? far_pack(c, f) : undefined,
  }));
  return d;
}

// ---------------------------------------------------------------- reading. C and parts come from campaign.js, which this file does not import
export function fromDict(d, C, parts) {
  d = JSON.parse(JSON.stringify(d));
  const c = new C(d.seed, true, { full: d.full });
  for (const k of PLAIN) c[k] = d[k];
  if (c.full) read_full(c, d);
  c.land = parts.loadLand(d.land, c.full ? (land) => lay_all(c, land) : null);
  c.council ||= null;
  c.level ||= 'normal';
  c.endless ||= null;
  for (const k of d.carts || []) if (typeof k.path?.[0] === 'number') k.path = k.path.flatMap((x, i, L) => (i % 2 ? [] : [V(x, L[i + 1])]));
  for (const k of MAPS) c[k] = new Map((d[k] || []).map((x) => [x.id, x]));
  for (const pl of c.places.values())
    if (!pl.store) {
      pl.store = c.vault.store;
      if (pl.kind !== 'site') pl.larder = c.vault.larder;
    }
  c.fights = d.fights;
  full_state(c);
  roads_new(c, d);
  if (d.land.n === VALLEY) {
    const added = new Set(),
      state = c._rng;
    for (const q of c.land.places.values())
      if (!c.places.has(q.id)) {
        added.add(q.id);
        c.places.set(q.id, make_place(q));
      }
    make_lords(c, added);
    if (c.last_war)
      for (const id of added) {
        const l = c.lords.get(id);
        if (l) l.apart = true;
      } // the last war was sworn before they were heard of: it goes on without them
    for (const id of added) c._place_step(c.places.get(id), 0.001);
    c._rng = state;
    share_step(c);
    if (c.goal && ['ready', 'win'].includes(c.goal.id)) {
      const { text, help } = GOALS.find((g) => g.id === c.goal.id);
      Object.assign(c.goal, { text, help });
    }
  }
  for (const pl of c.places.values()) {
    const q = c.land.places.get(pl.id);
    if (q) q.owner = pl.owner;
    if (pl.id === seat_id(c)) pl.hist ||= [];
  }
  if (!d.plus) for (const pl of c.places.values()) if (pl.owner === 'you' && pl.want?.farm === 1) delete pl.want.farm; // older saves: plus in winter had pinned the farmers at 1
  const hm = seat(c),
    old = hm?.owner === 'you' && !('larder' in hm); // a home that has fallen has none either
  for (const pl of c.places.values()) {
    if (pl.order) all_trades(pl.order);
    even(pl);
  } // older saves: all food becomes mixed stores
  relink(c);
  if (old) c.goal_n = 0; // new goals stand early in the list: those done are passed over at once
  c.works ||= [];
  c.wonders ||= [];
  research_new(c);
  war_new(c);
  c._fresh();
  restore_builders(c);
  if (!c.tales) c.tales = tales0(c);
  if (!c.house) make_folk(c, true);
  c._warm();
  council_wake(c);
  full_state(c);
  if (c.full) ways_opened(c); // last: nothing above may move the ground any more
  far_open(c);
  return c;
}

export const PLAIN = [
  'research',
  'wonders',
  'works',
  'seed',
  'n',
  't',
  '_rng',
  'next',
  'day',
  'weather',
  'weather_t',
  'asks',
  'flags',
  'league',
  'count',
  'goal_n',
  'goals_done',
  'goal',
  'share',
  'last_war',
  'over',
  'play_on',
  'held',
  'last_news',
  '_broke_t',
  'happen',
  'house',
  'annals',
  'tales',
  'prisoners',
  'reports',
  'mercy',
  'vault',
  'council',
  'level',
  'reign_levels',
  'endless',
];
export const MAPS = ['places', 'armies', 'carts', 'lords', 'heroes', 'folk'];
