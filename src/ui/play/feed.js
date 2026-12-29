// The right side of the screen: the Now strip (all open decisions, nowhere else) and under it at most three lines of news. docs/full/play.md 6.1, 6.3, 6.5.
//   Lines        what is shown when, without a page: tests drive it with a clock of their own
//   Feed(hud)    draws both; made by CampaignGame.enter. news(n) one piece of news · answer(q, o) gives an answer · glow(key) points at a line · back() folds the open one
// Nothing here is said twice: a card of stop.js, a letter in the strip and a line are never about the same words.
import { h, btn, fill } from '../dom.js';
import { now_list, cannot, ask_key } from '../../sim/decide.js';
import { NEWS, weight_of } from '../../sim/news.js';
import { go_of, act_of } from '../../sim/news_go.js';
import { whole_row } from '../../sim/council/props.js';
import { mode_of } from '../../sim/council/jobs.js';
import { OPKINDS, WAYS } from '../../sim/power/ops.js';
import { pc } from '../../sim/slots.js';
import { is_told } from './stop.js';
import { open_report, report_near } from '../war_report.js';
import { dress_feed, small_face, option, choice, price, silence, is_long, open_letter, more_answers } from './letter.js';

const MOST = 3,
  EVERY = 2.5, // seconds between two new lines
  STALE = 20, // what found no room for so long is only in the News tab
  STAY = { 1: 9, 2: 60 },
  RED = 18, // a small line that is bad news
  JOIN = 20, // seconds, yours or the game's, in which lines of one group become one
  HOUR = 3600,
  SPAN = 600, // lines are counted over ten minutes of your time, at every speed, so that a busy hour stays under 90. What finds no room is in the News tab
  FEW = 11, // small ones,
  LOUD = 14, // and all but those that cannot wait (must in news.js: an attack, a fight of yours, hunger)
  FULL = 80,
  HAND = 2500; // ms after the last move of the pointer over the lines
const WORDS = { build: 'building', raise: 'group of soldiers', army: 'army', taken: 'place', fight: 'fight' },
  more = (grp, n) =>
    WORDS[grp]
      ? `And ${n} more ${n === 1 ? WORDS[grp] : WORDS[grp].replace(/y$/, 'ie').replace('group', 'groups') + (grp === 'raise' ? '' : 's')}.`
      : '';
const DARK = new Set(['lost', 'raid', 'robbed', 'starve', 'revolt', 'betray', 'warn', 'beaten', 'leave', 'supply', 'attack', 'comes', 'nuke', 'flipped']);
export const is_bad = (n) => ['bad', 'warn'].includes(n.kind) || (DARK.has(n.e) && !n.good);

const rank = (l) => l.w + (l.must ? 1 : 0);
export class Lines {
  constructor() {
    this.list = []; // on the screen: { id, text, w, bad, good, p, end, grp, n, from }
    this.wait = [];
    this.next = 0;
    this.hist = []; // when lines came, for the last hour
    this.id = 0;
  }
  // t: seconds that only the player feels. quick: 4x or skipping, then only what matters. at: seconds of the game
  add(n, t, { quick = false, at = 0 } = {}) {
    const W = n.w ?? weight_of(n.e, n.kind),
      w = Math.min(2, W);
    if (!n.text || w < 1 || (quick && w < 2 && !n.now)) return null;
    const grp = NEWS[n.e]?.grp || '',
      bad = is_bad(n),
      must = W > 2 || !!n.must || (n.go === 'great' && w > 1) || NEWS[n.e]?.must === 2 || (!!NEWS[n.e]?.must && bad), // a card that found no room, and what the teller marks: it waits for as long as it takes
      all = [...this.list, ...this.wait];
    if (all.some((l) => l.text === n.text)) return null;
    const same = grp && all.find((l) => l.grp === grp && l.bad === bad && (at - l.at < JOIN || t - l.from < JOIN) && (WORDS[grp] || !l.on));
    if (same) {
      same.n++;
      same.w = Math.max(same.w, w);
      same.must ||= must;
      same.say = [same.text, more(grp, same.n)].filter(Boolean).join(' ');
      if (same.on) same.end = Math.max(same.end, t + STAY[1]);
      return same;
    }
    const l = {
      id: ++this.id,
      text: n.text,
      say: n.text,
      e: n.e,
      w,
      must,
      bad,
      good: !bad && (n.good || n.kind === 'good'),
      p: n.p || null,
      ...(n.go !== undefined && { go: n.go }),
      grp,
      n: 0,
      at,
      from: t,
      on: false,
      glow: !!n.glow,
    };
    if (n.now) this.show(l, t);
    else this.wait.push(l);
    return l;
  }
  show(l, t) {
    l.on = true;
    l.end = t + (l.w > 1 ? STAY[2] : l.bad ? RED : STAY[1]);
    l.since = t;
    if (this.list.length >= MOST) this.list.splice(this.list.indexOf(this.least()), 1);
    this.list.push(l);
    this.hist.push(t);
    this.next = t + EVERY;
  }
  // which of three makes room: the smallest, then the oldest
  least() {
    return this.list.reduce((a, b) => (rank(b) < rank(a) || (rank(b) === rank(a) && b.since < a.since) ? b : a));
  }
  shown(t, secs = HOUR) {
    let n = 0;
    for (const x of this.hist) if (t - x < secs) n++;
    return n;
  }
  // dt, only when a fight is led: good news waits until it is over. A line that comes while you lead is gone when you look up
  // aside: ids of lines a drawer pushed off the screen. Their time stands
  rest(ids, dt) {
    for (const l of this.list) if (ids.has(l.id)) (l.end += dt), (l.since += dt);
  }
  hold(dt) {
    for (const l of this.wait)
      if (!l.bad && l.w > 1) {
        l.from += dt;
        l.must = true;
      }
  }
  tick(t, fight = false) {
    this.list = this.list.filter((l) => t < l.end);
    while (this.hist.length && t - this.hist[0] >= HOUR) this.hist.shift();
    if (!this.wait.length) return;
    this.wait = this.wait.filter((l) => t - l.from < (l.must && l.w > 1 ? HOUR : l.w > 1 ? HOUR / 30 : STALE));
    if (t < this.next || !this.wait.length) return;
    const free = fight ? this.wait.filter((l) => l.bad) : this.wait;
    if (!free.length) return;
    const l = free.reduce((a, b) => (rank(b) > rank(a) ? b : a)); // of two as loud the older one
    if (!l.must && (this.shown(t, SPAN) >= (l.w < 2 ? FEW : LOUD) || this.shown(t) >= FULL)) return;
    if (this.list.length >= MOST) {
      const x = this.least();
      if (rank(x) > rank(l) || (rank(x) === rank(l) && t - x.since < STAY[1])) return;
    }
    this.wait.splice(this.wait.indexOf(l), 1);
    this.show(l, t);
  }
  drop(id) {
    this.list = this.list.filter((l) => l.id !== id);
  }
}

const min_left = (s) => (s > 90 ? `${Math.round(s / 60)} minutes left` : s > 45 ? 'a minute left' : 'less than a minute left');
export class Feed {
  constructor(hud) {
    dress_feed();
    this.hud = hud;
    this.ui = hud.ui;
    this.k = hud.k;
    this.c = hud.c;
    this.lines = new Lines();
    this.open = ''; // key of the decision that is unfolded
    this.key = this.lkey = '';
    this.t = this.last = 0;
    this.clock = 0; // stands while a page covers the lines
    this.box = h('div.nowbox', { hidden: true, 'data-n': 'now' });
    this.news_ = h('div.feedbox');
    this.over = -1e9; // when the pointer last moved over these lines: nothing slides under a hand
    for (const e of [this.box, this.news_]) for (const k of ['pointermove', 'pointerdown']) e.addEventListener(k, () => (this.over = performance.now()));
    hud.right.replaceChildren(this.box, this.news_);
    hud.feed = this;
    // words of a fight, and whoever else still uses the old way
    hud.happen = (key, text, p, bad) => this.news({ e: 'fight_word', text, p, kind: bad ? 'bad' : '', w: bad ? 2 : 1, now: 1 });
    const esc = (e) => {
      if (!this.box.isConnected && this.ui.hud !== hud) return removeEventListener('keydown', esc, true);
      if (e.key !== 'Escape' || !this.open || this.ui.menu || this.ui.big || e.repeat) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      this.ui.shutT = performance.now();
      this.back();
    };
    addEventListener('keydown', esc, true);
  }
  // ----- news -----
  news(n) {
    if (is_told(n)) return null;
    return this.lines.add(n, this.clock, { quick: this.k.skip || this.ui.game.speed >= 4, at: this.c.t });
  }
  // the clock was stopped for this line: at once and with a shine
  point(n) {
    return this.news({ ...n, text: n.text, now: 1, glow: 1, w: 2 });
  }
  glow(key) {
    this.lit = key;
    this.key = '';
  }

  // ----- each picture -----
  frame() {
    const n = performance.now();
    if (n < this.t) return;
    const ui = this.ui,
      dt = Math.min(1, (n - (this.last || n)) / 1000);
    this.t = n + 200;
    this.last = n;
    if (this.open && ui.menu) this.fold(); // a page came over it and holds the clock now
    if (this.open) ui.game.held = true;
    if (ui.menu) return;
    if (!this.open && n - this.over < HAND) return;
    // the lines are hidden while a decision is unfolded, so their time stands too
    if (!this.open) {
      const b = this.k.fight?.battle,
        led = !!b && b.you >= 0 && this.k.fight.how !== 'leave';
      if (led) this.lines.hold(dt);
      this.lines.tick((this.clock += dt), led);
    }
    if (this.off?.size) this.lines.rest(this.off, dt);
    this.strip();
    this.draw();
    this.aside();
  }
  // An open drawer has the screen: what would lie over it steps aside until it is shut. The smallest news go first, then the letters from below
  aside() {
    const D = this.hud.drawer,
      N = [...this.box.children],
      F = this.lines.list.map((l) => [l, this.els?.get(l.id)]).filter((x) => x[1]),
      all = [...N, ...F.map((x) => x[1])];
    this.off = new Set();
    if (this.open || !D || D.hidden) return void all.forEach((e) => e.classList.remove('aside'));
    const d = D.getBoundingClientRect(),
      r = this.box.parentNode.getBoundingClientRect();
    if (d.right <= r.left) return void all.forEach((e) => e.classList.remove('aside'));
    let room = d.top - r.top - 4;
    all.forEach((e) => e.classList.remove('aside'));
    const keep = [...F.filter((x) => x[0].bad && x[0].w > 1), ...N.map((e) => [null, e]), ...F.filter((x) => !(x[0].bad && x[0].w > 1)).sort((a, b) => rank(b[0]) - rank(a[0]) || b[0].since - a[0].since)];
    let n = 0;
    for (const [l, e] of keep) {
      const tall = e.offsetHeight + 8;
      if (n < 2 && tall <= room) {
        room -= tall;
        n++;
        continue;
      }
      e.classList.add('aside');
      if (l) this.off.add(l.id);
    }
  }
  list() {
    return now_list(this.c, 99);
  }
  strip() {
    const c = this.c,
      all = this.list(),
      L = all.slice(0, MOST),
      now = pc(c),
      open = this.open && all.find((x) => x.key === this.open);
    // a new question does not take away the one you are reading; one that is over lets the clock go again
    if (open && !L.includes(open)) L[MOST - 1] = open;
    else if (this.open && !open) {
      this.fold();
      if (!this.ui.menu) this.ui.game.held = false;
    }
    const key = JSON.stringify([
      L.map((x) => [x.key, x.text, x.always, this.open === x.key && [Math.round((x.ends - now) / 20), this.why(x)]]),
      all.length,
      this.lit,
    ]);
    if (key !== this.key && !(this.key && this.box.querySelector(':active'))) {
      this.key = key;
      this.box.hidden = !L.length;
      this.bars = [];
      const was = this.was || new Set();
      this.was = new Set(L.map((x) => x.key));
      this.fresh = (x) => !was.has(x.key);
      fill(this.box, ...L.map((x) => this.item(x)), all.length > MOST ? h('div.nowrest', {}, `${all.length - MOST} more wait`) : null);
      this.lit = '';
    }
    for (const [e, x] of this.bars || []) {
      const y = L.find((l) => l.key === x),
        left = y?.ends ? Math.max(0, Math.min(1, (y.ends - now) / this.life(y))) : 0,
        w = Math.round(left * 100) + '%';
      if (e.w !== w) e.style.width = e.w = w;
    }
    if (this.box.offsetWidth) for (const x of L) if (x.ask && !x.ends) this.mark(x.ask);
  }
  life(x) {
    return x.ask ? c_ask(this.c, x.ask)?.ttl || 240 : 300;
  }
  // a letter that was seen: from now on its time runs
  mark(id) {
    if (this.c.play.shown['ask:' + id] === undefined) this.k.note({ do: 'mark', k: 'ask:' + id });
  }
  // what an answer may cost or whether it can be given changes while it stands open
  why(x) {
    const q = x.ask && c_ask(this.c, x.ask);
    return q ? q.options.map((o) => cannot(this.c, q, o)).join() : '';
  }
  item(x) {
    const q = x.ask && c_ask(this.c, x.ask),
      on = this.open === x.key,
      full = on && q ? q.text : x.text,
      b = btn('', 'none', { cls: 'nowline', n: 'now-' + x.key.replace(':', '-'), tip: on ? undefined : 'Click to answer' }, () => this.click(x)),
      bar = h('i.nowtime'),
      e = h('div.nowitem' + (on ? '.open' : '') + (this.fresh(x) ? '.new' : '') + (this.lit === x.key ? '.glow' : ''), {}, b);
    b.append(small_face(this.ui, q, x), h('span.grow', {}, on ? this.head(x, q) : x.text), h('span.ngo', {}, '\u203a'));
    if (on) e.append(this.more(x, q, full));
    e.append(bar);
    this.bars.push([bar, x.key]);
    return e;
  }
  head(x, q) {
    return (q?.lord && this.c.who(q.lord)) || { prop: 'Your council asks', op: 'Your army asks' }[x.kind] || 'A question for you';
  }
  click(x) {
    const g = this.ui.game,
      q = x.ask && c_ask(this.c, x.ask);
    g.sound.play('page', 0.4);
    if (this.open === x.key) return this.back();
    if (q && is_long(q)) {
      this.back();
      return open_letter(this.ui, q.id);
    }
    this.open = x.key;
    g.held = true;
    this.key = '';
    this.strip();
  }
  fold() {
    this.open = '';
    this.key = '';
    this.over = -1e9;
  }
  // true if something was folded
  back() {
    if (!this.open) return false;
    this.fold();
    if (!this.ui.menu) this.ui.game.held = false;
    this.strip();
    return true;
  }
  // the unfolded part: the words, the answers, and what silence means
  more(x, q, text) {
    const c = this.c,
      left = x.ends ? min_left(x.ends - pc(c)) : '',
      foot = (t) =>
        h(
          'div.nowfoot',
          {},
          h('span', {}, [t, left && `${left[0].toUpperCase()}${left.slice(1)}.`].filter(Boolean).join(' ')),
          x.p ? btn('Show me', 'parch', { cls: 'sm', tip: 'The camera goes there', n: 'now-show' }, () => this.k.fly(x.p, 46)) : null, // never by itself: you may be with your army
          btn('Later', 'parch', { cls: 'sm', tip: 'Esc', n: 'now-later' }, () => this.back()),
        );
    if (q) {
      const o = x.always && q.options.find((o) => o.id === x.always);
      return h(
        'div.nowmore',
        {},
        h('div.nowtext', {}, text),
        h(
          'div.nowopts',
          {},
          ...q.options.map((o) => option(this.ui, q, o, () => this.pick(q, o))),
          more_answers.get(q.kind)?.(this.ui),
          o
            ? choice(
                `Always so: ${o.text}`,
                'You won’t get these letters again. Undo this in the council.',
                cannot(c, q, o),
                null,
                'answer-always',
                () => this.always(q, o),
              )
            : null,
        ),
        foot(silence(q, x.silent)),
      );
    }
    if (x.prop) {
      const p = c.council.props.find((p) => p.id === x.prop),
        say = (pick) => () => {
          const r = this.k.act({ do: 'prop', id: p.id, pick });
          if (r.ok && pick === 'always' && c.council.props.includes(p)) return void (this.key = ''); // he asks to be pressed again
          if (r.ok) this.back();
        },
        r = c.preview({ do: 'prop', id: p.id, pick: 'yes' });
      return h(
        'div.nowmore',
        {},
        h('div.nowtext', {}, dot(p.text)),
        ...(p.why || []).slice(0, 3).map((w) => h('div.nowwhy', {}, typeof w === 'string' ? w : w.text)),
        h(
          'div.nowopts',
          {},
          choice('Yes', p.gain, r.ok ? '' : r.why, price(r.cost || p.cost, !r.ok), 'prop-yes', say('yes'), true),
          p.other?.cmd ? choice(p.other.text, '', c.preview({ do: 'prop', id: p.id, pick: 'other' }).why, null, 'prop-other', say('other')) : null,
          choice('No', '', '', null, 'prop-no', say('no')),
          mode_of(c, p.job, p.place) === 'do'
            ? null
            : choice(
                p.sure ? 'Yes, let them do it all' : 'Stop asking me',
                `${p.sure ? 'Press again if that is right: they' : 'They'} do ${whole_row(c, p)}`,
                r.ok ? '' : r.why,
                null,
                'prop-always',
                say('always'),
              ),
        ),
        foot(''),
      );
    }
    const op = [...(c.ops?.values() || [])].find((o) => o.id === x.op),
      send = (pick) => () => this.k.act({ do: 'op_choice', id: op.id, pick }).ok && this.back(),
      ways = OPKINDS[op.kind]?.ways || [];
    return h(
      'div.nowmore',
      {},
      h('div.nowtext', {}, text),
      h(
        'div.nowopts',
        {},
        ...ways.map((w) => choice(WAYS[w], w === op.way ? 'That was the plan' : '', '', null, 'op-' + w, send(w))),
        c.places.get(op.to)?.siege?.by === 'you'
          ? choice('See the siege', 'Guns, a mine, terms and more', '', null, 'op-siege', () => {
              this.back();
              this.hud.follow(`place:${op.to}:siege`);
            })
          : null,
        choice('Change the plan', 'Who stands where, and how they fight', '', null, 'op-plan', () => this.ui.go('plan:op' + op.id)),
        choice('Wait', 'They stay in camp for half a day', '', null, 'op-wait', send('wait')),
        choice('Come home', 'The attack is off. Nobody is lost', '', null, 'op-home', send('home')),
      ),
      foot(''),
    );
  }

  // ----- answers -----
  pick(q, o) {
    if (this.answer(q, o) !== null) this.back();
  }
  // gives it; what came of it is said once: here as a line, or (quiet) by the letter that asked. null = refused
  answer(q, o, quiet) {
    const c = this.c,
      n0 = c.news.length,
      r = this.k.act({ do: 'answer', ask: q.id, pick: o.id });
    if (!r.ok) return null;
    const N = c.news.slice(n0).filter((n) => n.text && n.e !== 'ask'),
      said = N.filter((n) => n.e === 'tale' || !quiet);
    for (const n of said) if ((n.w ?? 1) < 3) c.news.splice(c.news.indexOf(n), 1);
    const text = said
      .filter((n) => (n.w ?? 1) < 3 && (n.w ?? 1) > 0)
      .map((n) => n.text)
      .join(' ');
    if (!quiet && text) this.news({ e: 'tale', text, p: q.p || null, kind: said.some((n) => n.kind === 'bad') ? 'bad' : '', w: 1, now: 1 });
    this.key = '';
    return text;
  }
  always(q, o) {
    if (!this.k.act({ do: 'always', beat: ask_key(q), pick: o.id }).ok) return;
    this.pick(q, o);
  }

  // ----- lines -----
  draw() {
    const L = this.lines.list,
      key = L.map((l) => l.id + l.say).join('|');
    if (key === this.lkey) return;
    this.lkey = key;
    const old = this.els || new Map(),
      now = (this.els = new Map());
    for (const l of L) {
      let e = old.get(l.id);
      if (!e || e.say !== l.say) {
        const way = go_of(this.c, l),
          A = l.bad && l.w > 1 ? act_of(this.c, l) : null, // a warning names the one thing to do about it
          b = btn(
          '',
          'none',
          {
            cls: 'feedline' + (l.bad ? ' bad' : l.good ? ' good' : '') + (l.glow ? ' glow' : ''),
            tip: A ? A.t : way ? (/^(fly|place|army:)/.test(way) ? 'Go there' : 'Open its page') : 'Put it away',
            n: 'event',
          },
          () => this.go(l),
        );
        b.append(h('span.grow', {}, l.say), A ? h('span.ngo.nact', { 'data-n': 'event-act' }, A.t + ' \u203a') : way ? h('span.ngo', {}, '\u203a') : '');
        b.act = A;
        b.say = l.say;
        if (e) b.style.animation = 'none';
        else this.sound(l);
        e = b;
      }
      now.set(l.id, e);
      if (!e.isConnected) old.get(l.id) ? old.get(l.id).replaceWith(e) : this.news_.append(e); // the others are not touched: moving them would start their entrance again
    }
    for (const [id, e] of old) if (!now.has(id)) e.remove();
  }
  // a small line makes no noise
  sound(l) {
    const s = this.ui.game.sound;
    if (l.e === 'season') s.play('bell', 0.4);
    else if (l.w > 1) s.play(l.bad ? 'horn_near' : 'news', l.bad ? 0.4 : 0.35);
  }
  go(l) {
    this.lines.drop(l.id);
    this.els?.get(l.id)?.style.setProperty('visibility', 'hidden'); // its room stays until the hand is gone
    const R = l.p && report_near(this.c, l);
    if (R) return open_report(this.ui, R.id);
    const A = this.els?.get(l.id)?.act;
    if (A?.cmd && this.k.act(A.cmd).ok) return void this.ui.say(`${A.t.replace(/^Buy (\d+).*/, 'Bought: $1')}.`);
    const way = A?.go || go_of(this.c, l);
    if (way) this.hud.follow(way);
  }
}
const c_ask = (c, id) => c.asks.find((q) => q.id === id),
  dot = (t) => (/[.!?]"?$/.test(t) ? t : t + '.');
