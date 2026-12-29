// Kingdom > Council: who does what. One row for each job, three boxes: They do it / Ask me / I do it. docs/full/power.md 11.1, docs/FULL.md 8.4.
// Under the rows: every attack of yours that is under way, your standing answers, and what nobody may spend.
//   council_view(c, {place, open})   everything the page shows, as plain data (tests read it; the page draws only when it changed)
// kingdom:council:<place> opens the four jobs of one city, kingdom:council:<job> the job with its cities.
// The page changes nothing itself: orders row, always, member. A question of the council is never repeated here, it waits in the Now strip.
import { n_many } from '../../sim/leaf.js';
import { free_by_aim } from '../../sim/wings.js';
import { h, btn, fill, ic } from '../dom.js';
import { add_tab } from '../play/pages.js';
import { Defs } from '../../sim/defs.js';
import { DEALS } from '../../sim/power/relations.js';
import { op_view } from '../../sim/power/ops.js';
import { alive, grown, TRAITS } from '../../sim/people.js';
import { who, loyalty, price } from '../../sim/council.js';
import * as MEM from '../../sim/council/members.js';
import { small_matter, price as cost_words } from '../../sim/council/props.js';
import { LIMIT } from '../../sim/council/gate.js';
import { JOB, MODES, KEEPS, NOT_THEIRS, rows_of, presets_of, mode_of } from '../../sim/council/jobs.js';

const CSS = `
.pgbody.cc { display:flex; flex-direction:column; gap:8px; overflow:hidden; color:var(--cream); }
.cc .ccpre { display:flex; align-items:center; gap:7px; } .cc .ccpre > b { font-size:15px; margin-right:3px; } .cc .ccmix { padding:6px 12px; border:1.5px dashed #ffdf94; border-radius:6px; font-weight:700; font-size:15px; color:#ffe9b8; }
.cc .cctab { flex:0 1 auto; min-height:0; display:flex; flex-direction:column; padding:8px 14px 10px; } .cc .ccrows { position:relative; display:flex; flex-direction:column; overflow-y:auto; overflow-x:hidden; scrollbar-width:thin; min-height:0; }
.cc .ccr { display:grid; grid-template-columns:46px 196px minmax(0,1fr) 172px 78px 78px 78px 92px; gap:0 8px; align-items:center; box-sizing:border-box; }
.cc .cchead { position:sticky; top:0; z-index:4; flex:none; min-height:44px; background:var(--parch) 0 0/420px 420px; } .cc .cchead .cclead { grid-column:1 / 4; font-size:15.5px; line-height:1.2; } .cc .cchead .cclead b { display:block; font-size:18px; } .cc .ccgoal { align-self:end; padding:0 0 3px 4px; font:700 15px/1.1 Palatino,serif; } .cc .ccmode { display:flex; flex-direction:column; align-items:center; gap:1px; font:700 15px/1.1 Palatino,serif; white-space:nowrap; }
.cc .ccrow { flex:0 1 60px; min-height:46px; border-top:1px solid rgba(110,70,30,.32); position:relative; } .cc .ccrow.quiet .fpic { filter:grayscale(.8); opacity:.6; }
.cc .ccname b { display:block; font-size:18px; line-height:1.1; } .cc .ccname span, .cc .ccnow { font-size:14.5px; line-height:1.18; color:var(--ink2); } .cc .ccname span { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cc .ccsmall { display:flex; align-items:center; gap:6px; } .cc .ccsmall > span { flex:1; min-width:0; } .cc .ccyes { font-size:14px; padding:2px 10px; min-height:24px; } .cc .ccnow:has(.ccsmall) { display:block !important; }
.cc .ccnow { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; } .cc .ccbad { color:#7a1a10; font-weight:700; }
.cc .ccskill { display:flex; align-items:center; gap:9px; font-size:14px; color:var(--ink); white-space:nowrap; } .cc .pip10 { display:inline-flex; gap:2px; } .cc .pip10 i { width:7px; height:9px; border-radius:2px; background:rgba(90,52,16,.2); } .cc .pip10 i.on { background:#8a5a10; }
.cc .cctick { width:100%; height:44px; display:grid; place-items:center; padding:0; border:0; border-radius:7px; background:none; cursor:pointer; } .cc .cctick:hover { background:rgba(110,70,30,.14); }
.cc .cctick i { width:27px; height:27px; box-sizing:border-box; border:2.5px solid #6b4420; border-radius:5px; background:#fff6dd; display:grid; place-items:center; color:#fff; } .cc .cctick:hover i { border-color:#2b1606; } .cc .cctick svg { display:block; }
.cc .cctick.on.do { background:rgba(58,110,42,.24); } .cc .cctick.on.ask { background:rgba(186,120,14,.27); } .cc .cctick.on.me { background:rgba(38,82,124,.2); }
.cc .cctick.on.do i { background:#3a6e2a; border-color:#234618; } .cc .cctick.on.ask i { background:#a8690e; border-color:#6b4206; } .cc .cctick.on.me i { background:#26527c; border-color:#153350; }
.cc .cctick.like i { opacity:.5; }
.cc .ccrow .k.parch { font-size:14px; padding:3px 8px 4px; min-height:32px; } .cc .ccaim { width:100%; justify-content:space-between; } .cc .ccaim::after { content:''; border:5px solid transparent; border-top-color:#6b4420; margin-top:5px; } .cc .ccjob { display:grid; place-items:center; width:42px; height:42px; color:#6b4420; opacity:.75; } .cc .cccit { width:100%; }
.cc .cccity { flex:none; min-height:42px; background:rgba(110,70,30,.09); border-top:1px dotted rgba(110,70,30,.35); } .cc .cccity .cctick { height:36px; } .cc .cccity .ccname { grid-column:2 / 4; } .cc .cccity .ccname button { font:700 16px/1.1 Palatino,serif; color:var(--ink); background:none; border:0; padding:4px 0; cursor:pointer; text-decoration:underline; text-decoration-color:rgba(90,52,16,.4); }
.cc .ccpop { position:absolute; z-index:5; right:350px; top:46px; width:330px; padding:8px; display:flex; flex-direction:column; gap:5px; background:#f3e2bb; color:var(--ink); border:2px solid #6b4420; border-radius:7px; box-shadow:0 8px 22px rgba(30,12,0,.5); } .cc .ccpop.up { top:auto; bottom:46px; } .cc .ccpop .k { justify-content:flex-start; text-align:left; white-space:normal; } .cc .ccpop small { display:block; font-size:14px; font-weight:400; }
.cc .ccfoot { flex:none; display:flex; flex-direction:column; gap:6px; } .cc .ccline { display:flex; align-items:center; gap:10px; font-size:15px; line-height:1.2; } .cc .ccline .k { font-size:14px; min-height:32px; padding:3px 10px 4px; }
.cc .ccbar { flex:none; width:150px; height:10px; border-radius:5px; background:rgba(0,0,0,.45); border:1px solid #8b6229; overflow:hidden; } .cc .ccbar i { display:block; height:100%; background:#e0a848; }
.cc .ccsay { font-size:15.5px; min-height:19px; } .cc .ccsay.no { color:#ffb096; }
.cc .ccmany { max-height:132px; overflow:auto; display:grid; grid-template-columns:1fr 1fr; gap:5px 14px; padding:9px 12px; }
.cc .cccard { flex:1; min-height:0; display:grid; grid-template-columns:330px minmax(0,1fr); gap:20px; padding:18px 22px; font-size:16px; line-height:1.3; } .cc .cccard .cccol { display:flex; flex-direction:column; gap:9px; min-height:0; overflow:auto; scrollbar-width:thin; } .cc .cccard h2 { margin:0; font-size:25px; } .cc .cccard h3 { margin:0; }
.cc .ccact { display:grid; grid-template-columns:24px minmax(0,1fr) auto; gap:0 8px; align-items:start; padding:5px 0; border-bottom:1px solid rgba(110,70,30,.25); } .cc .ccact small { display:block; font-weight:400; font-size:14.5px; color:var(--ink2); } .cc .ccact time { font-size:14.5px; color:var(--ink2); }
.cc .k.ccwrap { white-space:normal; } .cc .ccpick { flex:1; min-height:0; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px; } .cc .ccpick .sheet { display:flex; flex-direction:column; align-items:center; gap:9px; text-align:center; font-size:16px; line-height:1.25; }
.cc .ccwhat { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px; margin-top:6px; } .cc .ccwhat .sheet { padding:14px 18px; font-size:16px; line-height:1.3; } .cc .ccwhat h3 { margin:0 0 4px; display:flex; gap:8px; align-items:center; }
.cc .k.ccgroup { flex:none; width:100%; min-height:46px; display:flex; align-items:center; justify-content:flex-start; gap:14px; margin-top:5px; font-size:15px; text-align:left; } .cc .ccgroup b { font-size:18px; min-width:210px; } .cc .ccgroup i { font-style:normal; } .cc .k.ccmore { justify-content:center; }
.cc .ccwait { padding:26px 30px; font-size:18px; line-height:1.4; max-width:760px; align-self:center; margin:auto; text-align:center; }
`;
let dressed = false;
function dress() {
  if (dressed) return;
  dressed = true;
  const s = document.createElement('style');
  s.textContent = CSS;
  document.head.append(s);
}

// ---------------------------------------------------------------- what the page says
// with more than a few jobs the rows are folded into these four; one is open at a time
const GROUPS = [
    ['house', 'Food and building', ['food', 'build']],
    ['purse', 'Gold and learning', ['gold', 'learn']],
    ['arms', 'Guard and war', ['guard', 'war']],
    ['abroad', 'Kings and spies', ['words', 'spies']],
  ],
  DOES = { do: 'They do it', ask: 'They ask you', me: 'You do it' };
const LAST = 8, // acts on the card of a member
  FEW = 4, // rows on the page before the ways to rule are offered
  ATTACKS = 2, // lines for attacks before "and more"
  HEADS = { do: 'men', ask: 'terms', me: 'crownlord' },
  WHAT = {
    do: 'They decide and act alone, and pay from your storehouse.',
    ask: 'They tell you what they would do and wait for your yes. Only small, cheap buildings they put up by themselves.',
    me: 'Nobody touches it. You decide and give every order.',
  },
  PIC = { food: 'food', build: 'hammer', gold: 'gold', learn: 'book', guard: 'shield', war: 'swords', words: 'terms', spies: 'scout' };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`,
  cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : ''),
  ago = (c, t) => {
    const d = Math.floor((c.t - t) / Defs.CITY.day);
    return d < 1 ? 'today' : d === 1 ? 'yesterday' : `${n_many(d, 'day')} ago`;
  };
const sits = (c, job) => {
  const s = c.council?.seat?.[job];
  return (s && typeof s === 'object' ? s.who : s) || '';
};
// The marks explained: what went badly and why (the last three he remembers), and what went best
export function marks(M) {
  const R = M?.rec || {},
    dot = (t) => (/[.!?]$/.test(t) ? t : t + '.'),
    bad = new Map();
  for (const x of [...(M?.log || [])].reverse()) if (x.ok === false && bad.size < 3 && !bad.has(x.text)) bad.set(x.text, x.why);
  if (R.worst && !bad.size) bad.set(R.worst, '');
  if (!R.n) return '';
  const L = [...bad].map(([t, why]) => (why && why !== t ? `${t}: ${why[0].toLowerCase()}${dot(why.slice(1))}` : dot(t)));
  return [L.length ? `Went badly: ${L.join(' ')}` : R.bad ? '' : 'Nothing has gone badly.', R.best ? `Went well: ${dot(R.best)}` : ''].filter(Boolean).join(' ');
}
// Somebody who sits there, or could, in one shape: member_of and choices_of of members.js say it; what they leave out stays empty.
export function member(c, job, id = '') {
  const sat = !id,
    o = (sat && MEM['member_of']?.(c, job)) || null,
    pid = id || sits(c, job),
    p = pid && (o || who(c, pid, job));
  if (!p) return null;
  const M = c.council.mem?.[pid] || {},
    R = M.rec || {},
    skill = Math.round(o?.skill ?? MEM.skill_of(c, pid, job));
  return {
    id: pid,
    name: p.name,
    traits: p.traits || [],
    mood: Math.round(p.mood),
    loyal: p.loyal || loyalty(p.mood),
    skill,
    record: R.n ? `${R.good || 0} of ${R.n} jobs went well` : 'No result yet',
    marks: marks(M),
    now: o?.now || '',
    waits: o?.waits || '',
    lack_at: o?.lack_at || '',
    warn: o?.warn || '',
    words: o?.words || [],
    wage: o?.pay || 0,
    line: '',
  };
}
// three to choose from, each with the person to paint
export function choices(c, job) {
  const L = MEM['choices_of']?.(c, job);
  if (L) return L.map((o) => ({ ...o, wage: o.pay || 0, mood: Math.round(o.mood), loyal: o.loyal || loyalty(o.mood) }));
  const taken = new Set(Object.keys(c.council.seat || {}).map((j) => sits(c, j))),
    ids = [...c.folk.values()].filter((p) => alive(p) && grown(c, p) && !p.away && !p.turned_away && p.id !== c.house.ruler).map((p) => p.id);
  for (const x of c.heroes.values()) if (!x.dead) ids.push(x.id);
  return ids
    .filter((id) => !taken.has(id))
    .map((id) => member(c, job, id))
    .filter(Boolean)
    .sort((a, b) => b.skill - a.skill || b.mood - a.mood || (a.id < b.id ? -1 : 1))
    .slice(0, 3);
}

// letters you answer always the same way, in words. A key is 'kind' or 'kind:what'
const LETTER = {
  refugees: ['People without a home', { yes: 'take them in', no: 'send them on' }],
  feast: ['They want a feast', { yes: 'a great feast', small: 'a small one', no: 'not now' }],
  trader: ['A trader sells cheaply', { yes: 'buy it all', no: 'no, thank you' }],
  buyer: ['Somebody wants to buy', { yes: 'sell it', no: 'keep it' }],
  fever: ['A fever', { yes: 'pay healers', no: 'let it pass' }],
  smith: ['A smith looks for work', { yes: 'give him work', no: 'send him on' }],
  tax_men: ['They ask for a month without tax', { yes: 'forget the tax', no: 'tax is tax' }],
  volunteers: ['Volunteers', { yes: 'take them', no: 'send them home' }],
  tools: ['Worn out tools', { yes: 'buy new ones', no: 'not now' }],
};
export function answer_words(key, pick) {
  const [kind, what] = key.split(':'),
    L = LETTER[kind],
    said = L?.[1][pick] || { yes: 'yes', no: 'no' }[pick] || pick.replace(/_/g, ' ');
  if (kind === 'deal') return [`A king offers: ${(DEALS[what]?.name || 'a deal').toLowerCase()}`, said];
  return [L?.[0] || cap((what || kind).replace(/_/g, ' ')), said];
}
const attacks = (c) =>
  (c.ops || [])
    .filter((o) => o.by === 'you' && !o.result)
    .map((o) => {
      const { id, title, text, bar, left, p } = op_view(c, o);
      return {
        id,
        title,
        text: left > 5 ? `${text}, ${left < 90 ? `${n_many(left, 'second')}` : `${Math.round(left / 60)} minutes`} more` : text,
        bar,
        p,
        theirs: o.hand === 'council',
      };
    });
function now_text(c, r, mode, place, m) {
  if (mode === 'ask') {
    const n = (c.council.props || []).filter((p) => p.job === r.id && (!place || p.place === place) && !small_matter(c, p)).length;
    return n ? `${plural(n, 'question waits', 'questions wait')} for your answer on the map.` : (m?.lack_at && (!place || place === m.lack_at) && m.waits) || 'Asks you before anything is done.';
  }
  const today = (c.council.log || []).filter((l) => l.by === r.id && (!place || l.place === place) && Math.floor(l.day) === Math.floor(c.day)),
    waits = m?.waits && (!place || place === m.lack_at) ? m.waits : '';
  // everything of the day, the last first: what was sold is one line with its whole number
  if (today.length && !waits) {
    // the same good sold in two cities is one line too
    const sum = new Map();
    for (const l of today.toReversed()) {
      const [, verb, n, good] = l.text.match(/^(Sold|Bought) (\d+) (.+)$/) || [];
      const k = verb ? verb + good : `${l.text}|${l.place}`,
        old = sum.get(k);
      sum.set(k, verb ? { verb, good, n: (old?.n || 0) + +n } : { t: `${l.text}${l.n > 1 ? ` (${l.n} times)` : ''}` });
    }
    const L = [...sum.values()].map((x) => x.t || `${x.verb} ${x.n} ${x.good}`);
    return `Today: ${L.slice(0, 3).map((t, i) => (i ? t[0].toLowerCase() + t.slice(1) : t)).join(', ')}${L.length > 3 ? `, and ${L.length - 3} more` : ''}.`;
  }
  if (m?.now && (!place || place === m.lack_at)) return m.now;
  const last = (c.council.log || []).findLast((l) => l.by === r.id && (!place || l.place === place));
  if (!last || c.t - last.t > 3 * Defs.CITY.day) return 'Nothing needs doing just now.';
  const at = !place && c.places.get(last.place)?.name;
  return `${last.text}${at && !last.text.includes(at) ? ` in ${at}` : ''}, ${ago(c, last.t)}.`;
}
export function council_view(c, { place = '', open = '' } = {}) {
  const K = c.council || {},
    pl = place && c.places.get(place),
    here = pl?.owner === 'you' ? place : '',
    rows = rows_of(c)
      .filter((r) => r.open && (!here || r.city))
      .map((r) => {
        const mode = here ? mode_of(c, r.id, here) : r.mode,
          own = here ? !!r.cities.find((q) => q.place === here)?.own : false,
          theirs = mode !== 'me' || (!here && r.cities.some((q) => q.mode !== 'me')),
          m = member(c, r.id);
        return {
          id: r.id,
          name: r.name,
          title: r.title,
          does: r.does,
          mode,
          own,
          theirs,
          m,
          aim: r.aim,
          aim_text: r.aim_text,
          warn: here ? '' : r.warn,
          asks: mode === 'ask' && (K.props || []).some((p) => p.job === r.id && (!here || p.place === here)),
          small: (K.props || []).find((p) => p.job === r.id && (!here || p.place === here) && small_matter(c, p)) || null,
          now: mode === 'me' ? '' : now_text(c, r, mode, here, m),
          differ: r.cities.filter((q) => q.differs).length,
          many: !here && r.cities.length > 1,
          cities: !here && open === r.id ? [...r.cities].sort((a, b) => b.differs - a.differs || (a.name < b.name ? -1 : 1)) : [],
        };
      }),
    n = { do: 0, ask: 0, me: 0 };
  for (const r of rows) n[r.mode]++;
  return {
    place: here,
    place_name: here ? pl.name : '',
    rows,
    n,
    presets: !here && rows.length >= FEW ? presets_of(c) : [],
    attacks: here ? [] : attacks(c),
    always: Object.entries(K.always || {}).map(([key, pick]) => ({ key, words: answer_words(key, pick) })),
    keep: K.keep ?? LIMIT.keep,
    more: rows.length < (here ? Object.values(JOB).filter((j) => j.city).length : Object.keys(JOB).length),
  };
}
// "You do 5 jobs. They do 2. 1 asks you first."
export const share = (n, place = '') =>
  !n.do && !n.ask
    ? `You do everything ${place ? `in ${place} ` : ''}yourself.`
    : [n.me ? `You do ${n.me}.` : 'You do none yourself.', n.do ? `They do ${n.do}.` : '', n.ask ? `For ${n.ask} they ask you first.` : '']
        .filter(Boolean)
        .join(' ');
// ---------------------------------------------------------------- the page
class CouncilTab {
  // a question about small money is answered here, in its row
  small(p) {
    const r = this.c.preview({ do: 'prop', id: p.id, pick: 'yes' }),
      say = (pick, t) =>
        btn(t, 'parch', { cls: 'ccyes', n: `small-${pick}-${p.job}`, off: pick === 'yes' && !r.ok, tip: pick === 'yes' && !r.ok ? r.why : undefined }, () => this.order({ do: 'prop', id: p.id, pick }));
    return h('span.ccsmall', {}, h('span', {}, `${r.cost ? p.text + cost_words(r.cost) : p.line || p.text} `), say('yes', 'Yes'), say('no', 'No'));
  }
  constructor(ui, box, arg) {
    dress();
    this.ui = ui;
    this.k = ui.game.camp;
    this.pics = ui.folk.pics;
    this.box = box;
    box.classList.add('cc');
    this.place = this.c.places.has(arg) ? arg : ''; // one city
    this.open = JOB[arg]?.city ? arg : ''; // the row whose cities are shown
    this.aim = ''; // the row whose aims are shown
    this.card = ''; // the member who is looked at
    this.pick = ''; // the seat that is to be filled
    this.said = null;
    this.list = false; // standing answers unfolded
    this.grp = GROUPS.find((g) => g[2].includes(arg))?.[0] || ''; // the group that is open
    this.more = !!JOB[arg]?.city; // the button for each city apart
    this.sure = false;
    this.key = '';
    box.addEventListener(
      'pointerdown',
      (this.away = (e) => {
        if (this.aim && !e.target.closest('.ccpop,.ccaim')) this.to({ aim: '' });
      }),
    );
  }
  get c() {
    return this.k.c;
  }
  // another view of the page
  to(o) {
    Object.assign(this, { said: null, sure: false, aim: '' }, o);
    this.draw();
  }
  order(cmd, after = {}) {
    const r = this.k.act(cmd, true); // what a carried out order has to say, it says itself
    this.ui.game.sound.play(r.ok ? 'click' : 'no', 0.45);
    Object.assign(this, { aim: '', sure: false, said: r.ok ? null : { ok: false, text: r.why } }, r.ok ? after : {});
    this.draw();
    return r;
  }
  back() {
    for (const k of ['aim', 'pick', 'card', 'list', 'open', 'grp', 'place'])
      if (this[k]) {
        this.to({ [k]: '' });
        return true;
      }
    return false;
  }
  close() {
    this.box.classList.remove('cc');
    this.box.removeEventListener('pointerdown', this.away);
  }
  draw() {
    const V = council_view(this.c, this);
    this.V = V;
    const extra = this.pick ? choices(this.c, this.pick) : this.card ? this.about(this.card) : null,
      key = JSON.stringify([V, extra, this.aim, this.card, this.pick, this.said, this.list, this.sure, this.grp, this.more], (k, v) => (k === 'person' ? undefined : v));
    if (key === this.key) return;
    this.key = key;
    const at = this.box.querySelector('.ccrows')?.scrollTop || 0;
    fill(
      this.box,
      ...(this.pick ? this.choose(extra) : this.card ? this.person(extra) : this.rows(V)),
      this.said ? h('div.ccsay' + (this.said.ok ? '' : '.no'), { 'data-n': 'council-said' }, this.said.text) : null,
    );
    const L = this.box.querySelector('.ccrows');
    if (L) L.scrollTop = at;
  }

  // ----- the rows -----
  rows(V) {
    if (!V.rows.length)
      return [
        h(
          'div.sheet.ccwait',
          {},
          h('h2', {}, 'You do everything yourself'),
          'When there is more to do than you like, helpers come to this page, one job at a time. You check who does it: they do it, they ask you, or you do it.',
        ),
      ];
    const mix = V.presets.length && !V.presets.some((p) => p.on);
    return [
      V.place
        ? h(
            'div.ccpre',
            {},
            h('b.grow', {}, `Only ${V.place_name}. What you check here is for this place alone.`),
            btn('The whole kingdom', 'oak', { n: 'council-all', ic: 'back', icSize: 16 }, () => this.to({ place: '' })),
          )
        : null,
      V.presets.length
        ? h(
            'div.ccpre',
            {},
            h('b', {}, 'Check all at once:'),
            ...V.presets.map((p) => btn(p.name, 'oak', { picked: p.on, n: 'preset-' + p.id }, () => this.order({ do: 'row', preset: p.id }))),
            mix ? h('span.ccmix', { 'data-n': 'preset-mix' }, 'Your own mix') : null,
          )
        : null,
      h(
        'div.sheet.cctab',
        {},
        h(
          'div.ccrows',
          {},
          h(
            'div.ccr.cchead',
            {},
            h(
              'div.cclead',
              {},
              h('b', {}, 'Who does it? Check one box in each row.'),
              h('span', { 'data-n': 'council-share' }, share(V.n, V.place_name)),
            ),
            h('div.ccgoal', {}, V.rows.some((r) => r.theirs) && !V.place ? 'Their goal' : ''),
            ...Object.keys(MODES).map((m) => h('div.ccmode', { 'data-tip': WHAT[m] }, ic(HEADS[m], 20), h('span', {}, MODES[m]))),
          ),
          ...(V.rows.length <= FEW || globalThis.unfold
            ? V.rows.flatMap((r, i) => [this.row(V, r, i), ...r.cities.map((q) => this.city(r, q))])
            : this.groups(V)),
        ),
      ),
      // room enough: say what the boxes mean
      V.rows.length <= FEW
        ? h('div.ccwhat', {}, ...Object.keys(MODES).map((m) => h('div.sheet', {}, h('h3', {}, ic(HEADS[m], 22), MODES[m]), WHAT[m])))
        : null,
      this.foot(V),
    ];
  }
  groups(V) {
    const open = this.grp;
    return GROUPS.flatMap(([id, name, jobs]) => {
      const L = V.rows.filter((r) => jobs.includes(r.id));
      if (!L.length) return [];
      const same = L.every((r) => r.mode === L[0].mode),
        wait = L.some((r) => r.asks || r.warn),
        head = btn('', 'parch', { cls: 'ccgroup', n: 'group-' + id, picked: open === id }, () => this.to({ grp: open === id ? '' : id, open: '' }));
      head.append(
        h('b', {}, name),
        h('span.grow', {}, L.map((r) => r.name).join(', ')),
        h('span' + (wait ? '.ccbad' : ''), {}, wait ? 'Waits for you' : same ? DOES[L[0].mode] : 'Some theirs, some yours'),
        h('i', {}, open === id ? '\u25b4' : '\u25be'),
      );
      return open === id ? [head, ...L.flatMap((r) => [this.row(V, r, V.rows.indexOf(r)), ...r.cities.map((q) => this.city(r, q))])] : [head];
    }).concat(
      !V.place && V.rows.some((r) => r.many)
        ? btn(this.more ? 'Hide the cities' : 'Set each city apart', 'parch', { cls: 'ccgroup ccmore', n: 'council-more' }, () => this.to({ more: !this.more, open: '' }))
        : [],
    );
  }
  ticks(job, mode, cmd, n, like = false) {
    return Object.keys(MODES).map((m) => {
      const on = m === mode,
        b = h(
          `button.cctick.${m}${on ? '.on' : ''}${on && like ? '.like' : ''}`,
          {
            type: 'button',
            role: 'radio',
            'aria-checked': String(on),
            'aria-label': `${JOB[job].name}: ${MODES[m]}`,
            'data-n': `${n}-${m}`,
            onclick: () => {
              b.blur();
              if (!on || like) this.order(cmd(m));
            },
          },
          h('i', {}, on ? ic('check', 20) : null),
        );
      b.tabIndex = -1;
      return b;
    });
  }
  row(V, r, i) {
    const m = r.m,
      face = m
        ? this.pics.face(m.id, { size: 42, n: 'member-' + r.id, tip: `${m.name}: skill, deeds, pay` }, () => this.to({ card: r.id }))
        : r.theirs
          ? btn('', 'parch', { ic: 'plus', icSize: 18, cls: 'sq', n: 'member-' + r.id, tip: `Choose a ${r.title.toLowerCase()}` }, () =>
              this.to({ pick: r.id }),
            )
          : h('span.ccjob', {}, ic(PIC[r.id], 28));
    return h(
      'div.ccr.ccrow' + (r.theirs ? '' : '.quiet'),
      { 'data-row': r.id },
      face,
      h('div.ccname', {}, h('b', {}, r.name), h('span', {}, r.theirs ? `${r.title}: ${m ? m.name : 'nobody yet'}` : 'You')),
      r.theirs
        ? h(
            'div',
            {},
            m ? h('div.ccskill', {}, pips(m.skill), h('span', { 'data-tip': m.marks || undefined, 'data-n': 'marks-' + r.id }, m.record)) : h('div.ccskill', {}, 'The best of your people will do it.'),
            h(
              'div.ccnow',
              {},
              m?.warn || r.warn ? h('span.ccbad', {}, `${m?.warn || r.warn} `) : null,
              r.small ? this.small(r.small) : r.mode === 'me' ? 'You do it, but not in every place.' : m || r.asks ? r.now : 'Or choose somebody yourself with +.',
            ),
          )
        : h('div.ccnow', {}, r.does),
      (r.theirs || r.id === 'guard') && !V.place // the guards follow this choice also when you see to them yourself
        ? btn(r.aim_text || JOB[r.id].aims.find(([id]) => id === r.aim)?.[1] || 'Aim', 'parch', { cls: 'ccaim', n: 'aim-' + r.id }, () => this.to({ aim: this.aim === r.id ? '' : r.id }))
        : h('span'),
      ...this.ticks(r.id, r.mode, (mode) => ({ do: 'row', job: r.id, mode, ...(V.place && { place: V.place }) }), 'row-' + r.id),
      V.place
        ? r.own
          ? btn('Like the rest', 'parch', { cls: 'cccit', n: 'same-' + r.id, tip: 'Follow the checks of the whole kingdom again' }, () =>
              this.order({ do: 'row', job: r.id, place: V.place, same: true }),
            )
          : h('span')
        : r.many && (this.more || globalThis.unfold || r.differ)
          ? btn(r.differ ? `${r.differ} differ` : 'Cities', 'parch', { cls: 'cccit', picked: this.open === r.id, n: 'cities-' + r.id }, () => {
              this.to({ open: this.open === r.id ? '' : r.id });
              // its cities stand right below it
              const L = this.box.querySelector('.ccrows'),
                e = this.open && L.querySelector(`[data-row="${r.id}"]`);
              if (e) L.scrollTop = e.offsetTop - L.firstChild.offsetHeight;
            })
          : h('span'),
      this.aim === r.id
        ? h(
            'div.ccpop' + (i >= V.rows.length / 2 && V.rows.length > 3 ? '.up' : ''),
            {},
            ...JOB[r.id].aims.map(([id, t, line]) => {
              const F = r.id === 'guard' && free_by_aim(this.c),
                d = F ? `${line} ${F[id]} of ${F.T} soldiers free to march.` : line;
              const b = btn('', 'parch', { picked: id === r.aim, n: `aim-${r.id}-${id}` }, () => this.order({ do: 'row', job: r.id, aim: id }));
              b.append(h('span', {}, t, h('small', {}, d)));
              return b;
            }),
          )
        : null,
    );
  }
  city(r, q) {
    return h(
      'div.ccr.cccity',
      { 'data-city': q.place },
      h('span'),
      h('div.ccname', {}, h('button', { type: 'button', 'data-n': 'city-' + q.place, onclick: () => this.to({ place: q.place, open: '' }) }, q.name)),
      h('span.ccnow', {}, q.own ? 'Your own choice here' : 'Same as the kingdom'),
      // the same box as the kingdom's means: follow the kingdom
      ...this.ticks(
        r.id,
        q.mode,
        (mode) => ({ do: 'row', job: r.id, place: q.place, ...(mode === r.mode ? { same: true } : { mode }) }),
        `city-${r.id}-${q.place}`,
      ),
      q.own
        ? btn('Like the rest', 'parch', { cls: 'cccit', n: `same-${r.id}-${q.place}`, tip: 'Follow the kingdom again' }, () =>
            this.order({ do: 'row', job: r.id, place: q.place, same: true }),
          )
        : h('span'),
    );
  }
  foot(V) {
    const A = V.attacks,
      n = V.always.length;
    return h(
      'div.ccfoot',
      {},
      ...A.slice(0, ATTACKS).map((o, i) =>
        h(
          'div.ccline',
          { 'data-n': 'attack-' + o.id },
          ic('swords', 20),
          h('b', {}, `${o.theirs ? 'Your general. ' : ''}${o.title}`),
          h('span.ccbar', {}, h('i', { style: `width:${Math.round(o.bar * 100)}%` })),
          h('span.grow', {}, `${cap(o.text)}${i === ATTACKS - 1 && A.length > ATTACKS ? `. And ${A.length - ATTACKS} more.` : ''}`),
          btn('Open it', 'oak', { n: 'attack-open-' + o.id, tip: 'What they wait for, go now, call it off' }, () => this.ui.page('army', 'op:' + o.id)),
          o.p ? btn('Show me', 'oak', { n: 'attack-go-' + o.id }, () => this.ui.go(`fly:${o.p.x},${o.p.y}`)) : null,
        ),
      ),
      this.list && n
        ? h(
            'div.sheet.ccmany',
            {},
            ...V.always.map((a) =>
              h(
                'div.ccline',
                {},
                h('span.grow', {}, `${a.words[0]}: `, h('b', {}, a.words[1])),
                btn('Ask me again', 'parch', { n: 'always-' + a.key }, () => this.order({ do: 'always', beat: a.key, off: true })),
              ),
            ),
          )
        : null,
      h(
        'div.ccline',
        {},
        h('span.grow', {}, V.more && !V.place ? 'More jobs come to this page as your kingdom grows. ' : '', NOT_THEIRS),
        n ? btn(`Letters answered for you: ${n}`, 'oak', { picked: this.list, n: 'always-list' }, () => this.to({ list: !this.list })) : null,
        V.rows.some((r) => r.theirs)
          ? btn(
              V.keep ? `They never spend your last ${V.keep}` : 'They may spend everything',
              'oak',
              { n: 'council-keep', tip: 'Of gold, wood and stone. Click for another number.' },
              () => this.order({ do: 'row', keep: KEEPS[(KEEPS.findIndex((x) => x >= V.keep) + 1) % KEEPS.length] }),
            )
          : null,
      ),
    );
  }

  // ----- one member -----
  about(job) {
    const c = this.c,
      m = member(c, job);
    if (!m) return null;
    const M = c.council.mem?.[m.id] || {},
      look = (what) => {
        const r = c.preview({ do: 'member', what, job, who: m.id });
        return { ok: r.ok, why: r.why || '', cost: price(r.cost) };
      };
    return {
      ...m,
      since: M.since === undefined ? '' : ago(c, M.since),
      log: (M.log || [])
        .slice(-LAST)
        .reverse()
        .map((l) => ({ text: l.text, why: l.why || '', ok: l.ok, when: ago(c, l.t) })),
      lessons: (c.council.lessons || [])
        .filter((l) => l.job === job || l.by === m.id)
        .map((l) => l.text)
        .slice(-4)
        .reverse(),
      talk: look('talk'),
      pay: look('pay'),
    };
  }
  person(m) {
    const job = this.card,
      J = JOB[job];
    if (!m) {
      this.card = '';
      return this.rows(this.V);
    }
    const act = (what, words, r) =>
      btn(r.ok ? words + (r.cost ? `: ${r.cost}` : '') : r.why, 'parch', { off: !r.ok, cls: 'ccwrap', n: 'member-' + what }, () =>
        this.order({ do: 'member', what, job, who: m.id }),
      );
    return [
      h(
        'div.sheet.cccard',
        {},
        h(
          'div.cccol',
          {},
          h(
            'div.row',
            { style: 'gap:14px' },
            this.pics.pic(m.id, { size: 104, mood: m.mood }),
            h('div', {}, h('h2', {}, m.name), h('div', {}, J.title), h('div' + (m.mood < 32 ? '.ccbad' : '.it'), {}, m.loyal)),
          ),
          h('div.ccskill', { style: 'font-size:16px' }, pips(m.skill), `Skill ${m.skill} of 10`),
          h('div', {}, ...m.words.map((t) => h('div', {}, t)), m.wage ? h('div', {}, `Costs ${m.wage} gold a day.`) : null),
          m.warn ? h('div.ccbad', {}, m.warn) : null,
          ...m.traits.filter((t) => TRAITS[t]).map((t) => h('div.it', {}, `${TRAITS[t].name}. ${TRAITS[t].line}`)),
          act('talk', 'Talk', m.talk),
          act('pay', 'Raise the pay', m.pay),
          btn('Replace', 'brass', { n: 'member-replace' }, () => this.to({ pick: job })),
          btn(this.sure ? 'Press again to dismiss' : 'Dismiss', this.sure ? 'red' : 'parch', { n: 'member-dismiss' }, () => {
            if (this.sure) this.order({ do: 'member', what: 'dismiss', job, who: m.id }, { card: '' });
            else {
              const r = this.c.preview({ do: 'member', what: 'dismiss', job, who: m.id });
              this.to({ sure: true, said: r.why ? { ok: true, text: r.why } : null });
            }
          }),
        ),
        h(
          'div.cccol',
          {},
          h('h3', { 'data-tip': m.marks || undefined }, `What ${m.name.split(' ')[0]} did last. ${m.record}`),
          ...(m.log.length
            ? m.log.map((l) =>
                h(
                  'div.ccact',
                  {},
                  l.ok === true ? ic('check', 18) : l.ok === false ? ic('cross', 16) : h('span'),
                  h('div' + (l.ok === false ? '.ccbad' : ''), {}, l.text, l.why ? h('small', {}, l.why) : null),
                  h('time', {}, l.when),
                ),
              )
            : [h('div.it', {}, 'Nothing yet.')]),
          m.lessons.length ? h('h3', { style: 'margin-top:8px' }, 'Learned from mistakes') : null,
          ...m.lessons.map((t) => h('div', {}, t)),
        ),
      ),
      h(
        'div.ccline',
        {},
        btn('Back to all jobs', 'oak', { ic: 'back', icSize: 16, n: 'council-back' }, () => this.to({ card: '' })),
      ),
    ];
  }

  // ----- three to choose from -----
  choose(L) {
    const job = this.pick,
      J = JOB[job];
    return [
      h(
        'div.ccpre',
        {},
        h('b.grow', {}, `Who should be your ${J.title.toLowerCase()}? ${J.does}.`),
        btn('Back', 'oak', { ic: 'back', icSize: 16, n: 'council-back' }, () => this.to({ pick: '' })),
      ),
      L.length
        ? h(
            'div.ccpick',
            {},
            ...L.map((m) =>
              h(
                'div.sheet',
                { 'data-pick': m.id },
                this.pics.pic(m.person || m.id, { size: 120, mood: m.mood }),
                h('h3', {}, m.name),
                h('div.ccskill', {}, pips(m.skill), `Skill ${m.skill} of 10`),
                h('div', {}, m.loyal),
                m.line ? h('b', {}, m.line) : null,
                m.wage ? h('div', {}, `Costs ${m.wage} gold a day`) : null,
                ...m.traits.filter((t) => TRAITS[t]).map((t) => h('div.it', {}, `${TRAITS[t].name}. ${TRAITS[t].line}`)),
                h('div.grow'),
                btn(`Choose ${m.name.split(' ')[0]}`, 'brass', { n: 'seat-' + m.id }, () =>
                  this.order({ do: 'member', what: 'seat', job, who: m.id }, { pick: '', card: '' }),
                ),
              ),
            ),
          )
        : h('div.sheet.ccwait', {}, 'Nobody is free just now. Dismiss somebody from another job, or wait for new people.'),
    ];
  }
}
const pips = (n) => h('span.pip10', { 'data-tip': `Skill ${n} of 10` }, ...Array.from({ length: 10 }, (_, i) => h('i' + (i < n ? '.on' : ''))));

add_tab('kingdom', {
  id: 'council',
  name: 'Council',
  order: 20,
  badge: (c) => c.council?.props?.length || 0,
  make: (ui, box, arg) => new CouncilTab(ui, box, arg),
});
