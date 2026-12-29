// Heroes, famous units and the rival (rules: sim/fame.js). One tab of the Kingdom door, and one button with their faces at the top of the Army drawer that leads there.
//   hero_rows(c)   [{ id, name, role, level, good, deed, traits, did, where, tone, go }]    the living, the strongest first
//   flag_rows(c)   [{ name, who, line, did, lost, go }]                                     the living first, then the fallen
//   rival_row(c)   { lord, name, king, did, where, how, go, seed } or null
//   hero_badge(ui) the button for the drawer
// The first four need no page: tests read them.
import { n_many } from '../../sim/leaf.js';
import { h, btn, ic, fill } from '../dom.js';
import { crest } from '../icons.js';
import { add_tab } from './pages.js';
import { portrait } from './letter.js';
import { person_of } from '../faces.js';
import { folk } from '../fight_hud.js';
import { fame_of, rival_of, schools_of, hero_role, HERO_ROLES, TRAITS, FAME } from '../../sim/fame.js';
import { DEEDS } from '../../sim/leaders.js';
import { Defs } from '../../sim/defs.js';
import { KINGDOMS } from '../../sim/power/kingdoms.js';
import { JOB } from '../../sim/council/jobs.js';
import { known_place, sees } from '../../sim/fog.js';

const cap = (s) => s && s[0].toUpperCase() + s.slice(1),
  days = (n) => (n <= 1 ? 'a day' : `${n_many(n, 'day')}`),
  far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// "near Kingsbrook": only names you know
function near(c, p) {
  let best = null;
  for (const q of c.places.values()) if (q.name && (q.owner === 'you' || known_place(c, q.id)) && (!best || far(q.p, p) < far(best.p, p))) best = q;
  return best ? `near ${best.name}` : 'out in the land';
}
function where_of(c, x) {
  const a = x.army && c.armies.get(x.army),
    pl = c.places.get(x.place);
  if (a) return [a.fight ? `Fights ${near(c, a.p)}` : `Leads ${a.name || 'an army'}, ${near(c, a.p)}`, 'army:' + a.id];
  return pl ? [`In ${pl.name}`, 'place:' + pl.id] : ['On the way home', ''];
}
export function hero_rows(c) {
  return [...c.heroes.values()]
    .filter((x) => !x.dead)
    .sort((a, b) => (b.level || 1) - (a.level || 1))
    .map((x) => {
      const role = hero_role(x),
        [at, go] = where_of(c, x),
        R = x.record,
        n = R ? R.won + R.lost : 0;
      return {
        id: x.id,
        name: x.name,
        role: cap(HERO_ROLES[role].name.replace(/^The /, '')),
        level: x.level || 1,
        good: HERO_ROLES[role].help,
        deed: DEEDS[role],
        traits: (x.traits || []).map((t) => [cap(t), TRAITS[t]]),
        did: n ? `Led ${n === 1 ? 'one fight' : n + ' fights'}, won ${R.won === n && n > 1 ? 'all' : R.won || 'none'}.` : 'Has not led a fight yet.',
        where: x.hurt > 0 ? `${at}. Wounded, well in ${days(x.hurt)}` : at,
        tone: x.hurt > 0 ? 'bad' : '',
        go,
      };
    });
}
export function flag_rows(c) {
  return fame_of(c)
    .map((x) => {
      const last = x.honours.at(-1)?.for,
        a = c.armies.get(x.id);
      return {
        name: x.name,
        lost: x.lost,
        who: x.lost
          ? x.where
            ? `Fell at ${x.where}.${x.held ? ` ${x.held} has their flag.` : ''}`
            : 'Broken up. Their flag hangs in your hall.'
          : `${x.n} ${folk(x.kind)}, ${a ? near(c, a.p) : `in ${x.where}`}`,
        line: last ? last + '.' : '',
        did: x.fights ? `${x.fights === 1 ? 'One fight' : x.fights + ' fights'}, ${x.kills} beaten.` : '',
        go: x.lost ? '' : (a ? 'army:' : 'place:') + x.id,
        n: x.fights + x.honours.length * 10,
      };
    })
    .sort((a, b) => a.lost - b.lost || b.n - a.n);
}
// kings who were your enemies and serve you now: they stand with the heroes, for they lead your men
export function king_rows(c) {
  const seats = Object.entries(c.council?.seat || {}).map(([job, v]) => [job, typeof v === 'object' ? v?.who : v]);
  return [...(c.folk?.values() || []), ...(c.council?.pool || [])]
    .filter((p, i, L) => p.as?.king && !p.dead && p.gone === undefined && L.findIndex((q) => q.id === p.id) === i)
    .map((p) => {
      const job = seats.find(([, id]) => id === p.id)?.[0];
      return { id: p.id, name: p.name, p, was: c.lords.has(p.as.king) ? `Once king of ${KINGDOMS[p.as.king].name}` : 'Once a king', line: p.line || '', where: job ? `Your ${JOB[job]?.title?.toLowerCase() || 'council'}` : 'At your table, without an office', go: 'kingdom:council' };
    });
}
const OPEN = 'To catch them: beat them in the open by day, with four riders left.';
export function rival_row(c) {
  const m = rival_of(c);
  if (!m) return null;
  const a = m.army && c.armies.get(m.army),
    pl = c.places.get(m.place),
    left = Math.max(1, Math.ceil((m.back - c.t) / Defs.CITY.day)),
    o = { lord: m.lord, name: m.name, king: m.king, did: m.line, seed: m.seed, tie: m.tie, go: '' }; // no seed: the king himself, power/nemesis.js
  if (m.state === 'caught') return { ...o, where: 'In your prison.', how: m.how || `Their people get them out in ${days(left)} at the latest.` };
  if (m.state === 'away') return { ...o, where: 'In hiding.', how: `Back in about ${days(left)}. Be ready.` };
  if (a && sees(c, 'you', a.p)) return { ...o, where: `Leads an army ${near(c, a.p)}.`, how: OPEN, go: `fly:${a.p.x},${a.p.y}` };
  if (pl && known_place(c, pl.id))
    return { ...o, where: `In ${pl.name}.`, how: 'To catch them: close the ring around the walls before you storm.', go: 'place:' + pl.id };
  return { ...o, where: 'Nobody has seen where.', how: OPEN };
}

// ---------------------------------------------------------------- faces
export function rival_face(ui, r, size) {
  const c = ui.game.camp.c,
    l = c.lords.get(r.lord),
    m = l?.marshal,
    own = r.seed === undefined && l?.leader?.face?.n ? l.leader.face : undefined;
  return ui.folk.pics.pic(person_of(r.lord, { era: c.age_of(r.lord), marshal: r.seed, name: r.name, sex: m?.sex, age: m?.age, face: own }), { size });
}
export function hero_badge(ui) {
  const c = ui.game.camp.c,
    L = hero_rows(c),
    r = rival_row(c),
    n = flag_rows(c).filter((x) => !x.lost).length;
  if (!L.length && !n && !r) return null;
  dress();
  const b = btn('', 'none', { cls: 'hbadge', n: 'army-heroes', tip: 'Your heroes, famous units and your rival' }, () => ui.go('kingdom:heroes'));
  b.append(...L.slice(0, 4).map((x) => portrait(ui, x.id, 28)));
  if (r) b.append(h('span.hfoe', {}, rival_face(ui, r, 28)));
  b.append(h('span', {}, 'Heroes'));
  return b;
}
export const badge_key = (c) => JSON.stringify([hero_rows(c).map((x) => x.id), rival_row(c)?.name, flag_rows(c).some((x) => !x.lost)]);

// ---------------------------------------------------------------- the page
class HeroesTab {
  constructor(ui, box) {
    dress();
    this.ui = ui;
    this.c = ui.game.camp.c;
    this.el = h('div.heroes', { 'data-n': 'heroes' });
    box.append(this.el);
  }
  go(to) {
    this.ui.closeMenu();
    if (to.startsWith('fly:')) this.ui.go(to);
    else this.ui.hud.follow(to);
  }
  draw() {
    const c = this.c,
      R = rival_row(c),
      H = hero_rows(c),
      F = flag_rows(c),
      S = schools_of(c),
      K = king_rows(c),
      key = JSON.stringify([R, H, F, S, K.map((x) => [x.id, x.where])]);
    if (key === this.key || (this.key && this.el.querySelector(':active'))) return;
    this.key = key;
    const y = this.el.querySelector('.hflags')?.scrollTop || 0;
    fill(
      this.el,
      this.rival(R),
      h(
        'div.hcols',
        {},
        h(
          'div.col',
          {},
          h('h2', {}, 'Heroes', h('small', {}, `${H.length} of ${FAME.heroes}`)),
          h('div.hgrid', {}, ...H.map((x) => this.hero(x)), ...K.map((x) => this.king(x))),
          S.length ? h('div.hnote', {}, `Schools: ${S.map((s) => s.name.replace(/^The /, '')).join(', ')}. New ones start at level 3.`) : null,
          H.length ? null : h('div.hnote', {}, 'None are left. Famous units bring forward new ones.'),
        ),
        h(
          'div.col',
          {},
          h('h2', {}, 'Famous units'),
          h(
            'div.hflags',
            {},
            ...(F.length ? F.map((x) => this.flag(x)) : [h('div.hnote', {}, 'None yet. Soldiers who live through many fights get a name.')]),
          ),
        ),
      ),
    );
    this.el.querySelector('.hflags').scrollTop = y;
  }
  rival(r) {
    if (!r) return h('div.hrival.none', {}, h('b', {}, 'No rival yet.'), ' Whoever beats you, or gets away from you, will be remembered here.');
    return h(
      'div.hrival',
      { 'data-n': 'rival' },
      rival_face(this.ui, r, 84),
      h(
        'div.grow',
        {},
        h('h2', {}, r.name, h('span.hcrest', { html: crest(KINGDOMS[r.lord].look, 24) }), h('small', {}, r.tie || `your rival, serves ${r.king}`)),
        h('div', {}, r.did),
      ),
      h('div.hhow', {}, h('b', {}, r.where), h('div', {}, r.how)),
      this.c.nemesis?.who === r.lord ? btn('Between you two', 'oak', { n: 'rival-story' }, () => this.ui.go('world:kings:enemy')) : null,
      r.go ? btn('Show me', 'brass', { n: 'rival-show' }, () => this.go(r.go)) : null,
    );
  }
  king(x) {
    const b = btn('', 'none', { cls: 'hhero', n: 'king-' + x.id }, () => this.go(x.go));
    b.append(portrait(this.ui, x.p, 72), h('span.grow', {}, h('b', {}, x.name), h('i', {}, x.was), h('span', {}, x.line), h('span.hat', {}, x.where)));
    return b;
  }
  hero(x) {
    const b = btn('', 'none', { cls: 'hhero', n: 'hero-' + x.id, off: !x.go, tip: `Once in a fight, "${x.deed[0]}": ${x.deed[1]}` }, () =>
      this.go(x.go),
    );
    b.append(
      portrait(this.ui, x.id, 72),
      h(
        'span.grow',
        {},
        h('b', {}, x.name),
        h('i', {}, `${x.role}, level ${x.level}`),
        h('span', {}, x.good),
        x.traits.length ? h('span.htraits', {}, ...x.traits.map(([t, w]) => h('em', { 'data-tip': w }, t))) : null,
        h('span.hdid', {}, x.did),
        h('span.hat' + (x.tone ? '.bad' : ''), {}, x.where),
      ),
    );
    return b;
  }
  flag(x) {
    const b = btn('', 'none', { cls: 'hflag' + (x.lost ? ' lost' : ''), n: 'flag-' + x.name.replace(/\W+/g, '-').toLowerCase(), off: !x.go }, () =>
      this.go(x.go),
    );
    b.append(
      ic('flag', 28),
      h(
        'span.grow',
        {},
        h('b', {}, x.name),
        h('span', {}, x.who),
        x.line || x.did ? h('span.hdid', {}, [x.line, x.did].filter(Boolean).join(' ')) : null,
      ),
    );
    return b;
  }
  back() {
    return false;
  }
  close() {}
}
add_tab('kingdom', { id: 'heroes', name: 'Heroes', order: 25, make: (ui, box, arg) => new HeroesTab(ui, box, arg) });

const CSS = `
.heroes { height:100%; box-sizing:border-box; display:flex; flex-direction:column; gap:12px; font:400 16px/1.22 Palatino,serif; color:var(--cream); }
.heroes h2 { font:400 23px/1.1 Luminari,Palatino,serif; color:var(--gold); text-align:left; margin:0; } .heroes h2 small { margin-left:10px; font:400 16px/1 Palatino,serif; color:var(--cream2); } .hcrest { display:inline-block; width:24px; height:24px; margin:0 0 -5px 9px; }
.hrival { flex:none; display:flex; align-items:center; gap:16px; padding:10px 16px 10px 12px; border-radius:9px; background:linear-gradient(90deg,rgba(134,30,14,.62),rgba(60,18,8,.5)); box-shadow:inset 0 0 0 1.5px rgba(232,115,90,.55); } .hrival .fpic { box-shadow:0 0 0 2px #e8735a; } .hrival.none { display:block; background:rgba(12,5,0,.3); box-shadow:none; color:var(--cream2); } .hrival h2 { margin-bottom:4px; } .hhow { width:330px; } .hhow b { color:#ffd9a8; } .hrival .k { flex:none; }
.hcols { flex:1; min-height:0; display:grid; grid-template-columns:minmax(0,1.75fr) minmax(0,1fr); gap:20px; } .hcols > .col { min-height:0; gap:8px; align-items:stretch; }
.hgrid { display:grid; grid-template-columns:1fr 1fr; gap:9px; align-content:start; min-height:0; overflow:auto; scrollbar-width:thin; }
.k.none.hhero, .k.none.hflag { align-items:flex-start; gap:12px; padding:9px 11px 10px; border-radius:8px; text-align:left; background:rgba(12,5,0,.32); box-shadow:inset 0 0 0 1px rgba(233,189,104,.22); } .k.none.hhero:hover:not(:disabled), .k.none.hflag:hover:not(:disabled) { background:rgba(255,214,140,.15); }
.hhero > .grow, .hflag > .grow { display:flex; flex-direction:column; gap:2px; min-width:0; } .hhero b, .hflag b { font:400 20px/1.1 Luminari,Palatino,serif; color:var(--gold); } .hhero i { font-style:italic; color:var(--cream2); } .hdid { color:var(--cream2); } .hat { font-weight:700; } .hat.bad { color:#ffab92; }
.htraits { display:flex; gap:6px; margin:1px 0; } .htraits em { padding:1px 9px 2px; border-radius:9px; font:400 15px/1.2 Palatino,serif; color:#fff0cf; background:rgba(233,189,104,.22); }
.hflags { display:flex; flex-direction:column; gap:7px; min-height:0; overflow:auto; scrollbar-width:thin; } .hflags > * { flex:none; } .k.none.hflag { width:100%; } .hflag.lost { opacity:.72; } .hflag.lost > .ico { filter:grayscale(1); } .hnote { color:var(--cream2); font-style:italic; }
.k.none.hbadge { gap:4px; padding:2px 9px 2px 4px; border-radius:8px; font:400 16px/1 Palatino,serif; color:var(--cream); box-shadow:inset 0 0 0 1px rgba(233,189,104,.35); } .hbadge:hover { background:rgba(255,214,140,.17); } .hbadge > span:last-child { margin-left:4px; } .hfoe { display:grid; margin-left:4px; box-shadow:0 0 0 2px #e8735a; }
.pcflag { display:flex; align-items:flex-start; gap:7px; font:600 15px/1.2 Palatino,serif; color:#7a3a14; }
.k.opt > .fpic { flex:none; }
.ntags { position:absolute; inset:0; overflow:hidden; pointer-events:none !important; } .ntag { position:absolute; left:0; top:0; white-space:nowrap; } .ntag > span { position:absolute; transform:translate(-50%,-100%); display:flex; align-items:center; gap:4px; padding:2px 9px 3px 6px; border-radius:5px; font:700 15px/1.1 Palatino,serif; color:#fff0cf; background:rgba(26,13,4,.74); box-shadow:0 0 0 1px rgba(217,171,87,.8); } .ntag.go > span { pointer-events:auto !important; cursor:pointer; } .ntag.go > span:hover { filter:brightness(1.35); } .ntag.on > span { color:#2a1406; background:rgba(255,216,119,.94); } .ntag.foe > span { background:rgba(92,18,8,.82); box-shadow:0 0 0 1px #e8735a; }
`;
let on = false;
export function dress() {
  if (on || typeof document === 'undefined') return;
  on = true;
  document.head.append(h('style', {}, CSS));
}
