// The top of the screen: the strip (your city, your goods, the season) and under it the one next line, a lesson or else the first aim.
// Nothing is touched while nothing changed: each part keeps a key of what it shows.
import { SEASONS } from '../../app/campaign_game.js';
import { flow_all, trouble, tenth } from '../../sim/explain.js';
import { aims_now } from '../../sim/aims.js';
import { dawn_line } from './jump.js';
import { great_score, threat_line, alarm_line, project_line, hands_line, crown_line, war_line, gold_line, rest_line, renew_line, gate_line } from '../../sim/next.js';
import { sky_line, sky_words } from '../../sim/sky.js';
import { danger_line } from '../../sim/danger.js';
import { crisis_line } from '../../sim/crisis.js';
import { open_letter } from './letter.js';
import { opening_line } from '../../sim/opening.js';
import { prep_line } from '../../sim/power/ops.js';
import { year_of } from '../../sim/eras.js';
import { KINGDOMS } from '../../sim/power/kingdoms.js';
import { h, ic, btn, fill, resting } from '../dom.js';
import { crest } from '../icons.js';
const plain = Math.floor,
  cap = (s) => s[0].toUpperCase() + s.slice(1),
  short = (n) => (n < 10000 ? plain(n).toLocaleString('en-US') : `${n < 1e5 ? tenth(n / 1000) : Math.round(n / 1000)}k`),
  daily = (n) => (n < 10 ? n : n < 1000 ? Math.round(n) : `${n < 10000 ? tenth(n / 1000) : Math.round(n / 1000)}k`);
// goods shown after food and gold, by age; what nobody has yet is left out
const SHOWN = ['wood', 'stone', 'iron'];
// a small face for the mood, 0 to 100
export const mood_face = (n, size = 22) => {
  const c = n >= 60 ? '#9fc35f' : n >= 38 ? '#e2b04a' : '#e0705a',
    y = n >= 60 ? 3.4 : n >= 38 ? 0.4 : -2.8;
  return `<svg class="ic" width="${size}" height="${size}" viewBox="-12 -12 24 24"><circle r="10.4" fill="${c}" stroke="#2a1708" stroke-width="1.6"/><circle cx="-3.7" cy="-2.6" r="1.5" fill="#2a1708"/><circle cx="3.7" cy="-2.6" r="1.5" fill="#2a1708"/><path d="M-5 ${4.6 - y / 2.4}Q0 ${4.6 + y} 5 ${4.6 - y / 2.4}" fill="none" stroke="#2a1708" stroke-width="1.8" stroke-linecap="round"/></svg>`;
};

export class TopBar {
  constructor(hud) {
    this.hud = hud;
    this.ui = hud.ui;
    this.c = hud.c;
    this.k = hud.k;
    this.open = false;
    this.newT = 0; // when the line began to say something else
    this.city = btn('', 'none', { cls: 'tcity', n: 'city' }, () => this.toCity());
    this.goods = btn('', 'none', { cls: 'tgoods', n: 'goods', tip: 'Your goods, and what they gain or lose in a day. Click to trade.' }, () =>
      hud.follow('world:trade'),
    );
    this.date = h('div.tdate');
    this.towns = h('div.towns.board.col', { hidden: true });
    this.strip = h('div.strip.board', {}, h('div.tcitybox', {}, this.city, this.towns), h('i.tsep'), this.goods, h('i.tsep'), this.date);
    this.next = btn('', 'none', { cls: 'nextline', n: 'next' }, () => performance.now() - this.newT > 500 && this.act()); // the second half of a double click never does what the line says next
    this.arrow = btn('', 'none', { ic: 'plus', icSize: 14, cls: 'nextall', tip: 'All your aims', n: 'next-all' }, () => this.side());
    this.list = h('div.aims.sheet.col', { hidden: true });
    this.line = h('div.nextbox', {}, this.next, this.arrow, this.list);
    this.el = h('div.topbar', {}, this.strip, this.line);
    // more than one city: the others hang under the name while the pointer is there
    const box = this.towns.parentNode;
    box.addEventListener('pointerenter', () => this.showTowns(true));
    box.addEventListener('pointerleave', () => this.showTowns(false));
    const away = (e) => {
      if (!this.el.isConnected) return removeEventListener('pointerdown', away);
      if (this.open && !this.line.contains(e.target)) this.shut();
    };
    addEventListener('pointerdown', away);
  }
  mine() {
    return this.k.mine().filter((p) => p.kind !== 'site');
  }
  toCity(id = this.k.here().id) {
    const p = this.c.places.get(id);
    if (this.hud.hit?.place === id) return this.hud.closeCard();
    this.k.fly(p.p, 46);
    this.hud.showCard({ place: id });
  }
  showTowns(v) {
    const L = v ? this.mine() : [];
    this.towns.hidden = L.length < 2;
    if (L.length < 2) return;
    const here = this.k.here().id;
    fill(
      this.towns,
      ...L.slice(0, 12).map((p) => {
        const bad = (trouble(this.c, p)[0]?.bad || 0) >= 50,
          b = btn('', 'oak', { cls: 'town', picked: p.id === here, n: 'town-' + p.id }, () => {
            this.towns.hidden = true;
            this.k.fly(p.p, 46);
            this.hud.showCard({ place: p.id });
          });
        b.append(
          h('span.ico', { html: mood_face(p.mood, 20) }),
          h('span.grow', {}, p.name),
          bad ? h('i.dotbad') : '',
          h('span.n', {}, plain(p.people)),
        );
        return b;
      }),
      ...(L.length > 12
        ? [btn(`All ${L.length} places`, 'parch', { cls: 'town', n: 'town-all' }, () => ((this.towns.hidden = true), this.ui.page('kingdom', 'cities')))]
        : []),
    );
  }
  refresh() {
    const c = this.c,
      p = this.k.here(),
      n = this.mine().length,
      ck = [p.name, plain(p.people), Math.round(p.mood / 4), n > 1].join();
    if (ck !== this.ck) {
      this.ck = ck;
      if (n > 1)
        delete this.city.dataset.tip; // with more cities their list opens here
      else this.city.dataset.tip = `${p.name}: what it needs, and what you can do there`;
      const look = KINGDOMS[c.me]?.look;
      fill(
        this.city,
        look ? h('span.ico', { html: crest(look, 27) }) : null,
        h('b.tname' + (p.name.length > 11 ? '.long' : ''), {}, p.name),
        n > 1 ? h('span.tmore', {}, '\u25be') : null,
        h('span.tpeople', {}, ic('men', 17), String(plain(p.people)), h('span.ico', { html: mood_face(p.mood) })),
      );
    }
    const F = flow_all(c),
      L = ['food', 'gold', ...SHOWN].map((g) => [g, plain(c.wealth(g)), tenth(F[g] || 0)]),
      gk = L.join();
    if (gk !== this.gk) {
      this.gk = gk;
      fill(
        this.goods,
        ...L.map(([g, v, f]) => {
          const low = f < 0 && v + f * 6 < 0;
          return h(
            'span.tgood' + (low ? '.low' : ''),
            { 'data-tip': `${v} ${g}, ${f < 0 ? `${-f} less` : `${f} more`} each day${low ? '. It runs out soon' : ''}` },
            ic(g, 22),
            h('b', {}, short(v)),
            h('i' + (f < 0 ? '.down' : '.up'), {}, f ? `${f > 0 ? '+' : '\u2212'}${daily(Math.abs(f))}` : ''),
          );
        }),
      );
    }
    const s = c.season,
      y = year_of(c),
      sky = sky_words(c, p.p),
      dk = `${s},${y},${sky}`;
    if (dk !== this.dk) {
      this.dk = dk;
      fill(this.date, ic(SEASONS[s], 21), h('span', {}, `${cap(SEASONS[s])} ${y}`));
      this.date.dataset.tip =
        [
          'Spring: farms grow slowly.',
          'Summer: farms grow well.',
          'Autumn: the harvest. Most food comes now.',
          'Winter: fields rest and homes burn wood.',
        ][s] + ` ${sky}`;
    }
    this.nextRefresh();
  }
  nextRefresh() {
    const c = this.c,
      now = performance.now();
    // the war is looked at every other second: it asks about many places
    if (now > (this.wt || 0)) {
      this.wt = now + 2000;
      this.threat = threat_line(c) || alarm_line(c); // what changes what you should do now: before every chance, lesson and weather
      this.gate = gate_line(c);
      this.war = this.threat || project_line(c) || hands_line(c) || crown_line(c) || war_line(c);
      this.renew = this.war ? null : dawn_line(c) || (c.day % 3 === 0 ? renew_line(c) : null); // one day in three, so that it never stands before the aims for good
      this.gold = gold_line(c, !!this.gold);
    }
    const story = opening_line(c),
      own = story && (story.step !== 'wait' || story.at) ? story : null, // between two steps of the beginning the line says what is worth doing
      X = own ? null : this.threat || (this.gate ? null : danger_line(c) || crisis_line(c) || this.gold), // a danger goes before everything but a step of the beginning
      gate = own || X ? null : this.gate, // the way to a new age is open: only an enemy at the wall is more pressing
      prep = own || X || gate ? null : prep_line(c), // your attack that gets ready
      l = own || (X || gate || prep ? null : this.hud.teach?.now()),
      W = X || gate || prep || (l ? null : sky_line(c)), // the weather, for as long as it is new and matters
      A = l ? null : W || this.war || this.renew || aims_now(c)[0] || rest_line(c), // never empty
      key = l ? 'l' + l.id + l.say : A.id + A.text + A.at + A.hot;
    if (this.open) this.fillList();
    if (key !== this.nk && this.nk && [this.next, this.arrow].includes(resting())) return; // the mouse is on it: it goes on saying, and doing, what it says
    this.now = l ? { lesson: l } : A;
    if (key === this.nk) return;
    if (this.nk) this.newT = now;
    this.nk = key;
    this.line.classList.toggle('story', !!l); // two lines of words
    this.line.classList.toggle('well', !!l?.well);
    this.line.classList.toggle('lesson', !!l && !l.well);
    this.line.classList.toggle('hot', !!A?.hot);
    fill(
      this.next,
      h('i', {}, l?.well ? 'Done' : l ? 'Learn' : A.tag || (X ? 'Danger' : W ? 'Sky' : 'Next')),
      h('span.grow', {}, l ? l.say : A.text),
      A && A.of > 1 ? h('span.nof', {}, `${plain(A.at)} of ${A.of}`) : null,
      h('span.ngo', {}, '\u203a'),
    );
    fill(this.arrow, ic(l ? 'cross' : 'menu', l ? 12 : 15));
    this.arrow.dataset.tip = l?.step ? 'Leave this out' : l ? 'Later' : 'All your aims';
  }
  act(a = this.now) {
    this.shut();
    if (!a) return;
    if (a.lesson?.step) return this.hud.story.go(a.lesson);
    if (a.lesson) return this.hud.teach.go(a.lesson);
    // "it waits for your answer" opens the letter itself
    if (/^crisis:.*:ask$/.test(a.id)) {
      const q = this.c.asks.find((x) => x.kind === 'crisis');
      return q ? open_letter(this.ui, q.id) : this.ui.say('The letter is still on its way. It will lie at the right.');
    }
    if (/^crisis:/.test(a.id)) return this.ui.page('crisis'); // who, how long, what helps: flying to your own castle answers nothing
    // a fight at a place of yours: you take the orders and stand there
    if (a.fight) this.k.act({ do: 'fight', id: a.fight, how: 'lead' }, true);
    if (a.p) this.k.fly(a.p, 46);
    if (a.go) this.hud.follow(a.go);
  }
  side() {
    if (this.now?.lesson) {
      if (this.now.lesson.step) this.k.act({ do: 'open', what: 'later' });
      else this.hud.teach.away(this.now.lesson);
      this.nk = '';
      return this.nextRefresh();
    }
    if (this.open) return this.shut();
    this.open = true;
    this.lk = '';
    this.list.hidden = false;
    this.arrow.classList.add('on');
    this.fillList();
    this.ui.game.sound.play('page', 0.4);
  }
  shut() {
    if (!this.open) return false;
    this.open = false;
    this.list.hidden = true;
    this.arrow.classList.remove('on');
    return true;
  }
  fillList() {
    const W = great_score(this.c),
      L = [...(W ? [{ ...W, group: 'war', at: 0, of: 1, pay: '', hot: true }] : []), ...aims_now(this.c)],
      key = JSON.stringify([L, this.c.day]);
    if (key === this.lk) return;
    this.lk = key;
    const GROUP = { city: ['For your cities', 'house'], age: ['For your age', 'book'], world: ['For your kingdom', 'flag'], war: ['The great war of this age', 'swords'] };
    fill(
      this.list,
      ...L.flatMap((a, i) => {
        const [name, pic] = GROUP[a.group] || GROUP.world,
          swap = a.group === 'age' || a.group === 'war' ? null : { do: 'aim', what: 'swap', group: a.group },
          can = swap && this.k.ask(swap);
        const b = btn('', 'none', { cls: 'aim' + (a.hot ? ' hot' : ''), n: 'aim-' + a.group }, () => this.act(a));
        b.append(
          h('span.aimpic', {}, ic(pic, 24)),
          h(
            'span.grow',
            {},
            h('small', {}, name),
            h('b', {}, a.text),
            h('span.aimwhy', {}, a.why),
            a.of > 1 ? h('span.aimbar', {}, h('i', { style: `width:${Math.min(100, (100 * a.at) / a.of)}%` })) : null,
          ),
          h('span.ngo', {}, '\u203a'),
        );
        return [
          i ? h('div.rule') : null,
          b,
          h(
            'div.row.aimfoot',
            {},
            h('span.grow', {}, a.pay ? `Reward: ${a.pay}` : ''),
            can?.ok
              ? btn('Another one', 'parch', { cls: 'sm', n: 'swap-' + a.group }, () => {
                  this.k.act(swap);
                  this.lk = this.nk = '';
                  this.nextRefresh();
                })
              : null,
          ),
        ];
      }),
      L.length ? null : h('div', {}, 'Nothing presses. Do as you like.'),
    );
  }
}
