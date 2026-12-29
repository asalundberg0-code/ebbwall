// Puts the right screen up and owns what lies over all of them: menu, settings, tips, short notes, keys.
import { n_many } from '../sim/leaf.js';
import { full_ending } from './play/ending.js';
import { fightKey, watchKey } from './war.js';
import { h, btn, rule, fill, onClick } from './dom.js';
import { BuildHud, TABS } from './build.js';
import { SiegeHud, AfterHud } from './siege.js';
import { TitleHud } from './title.js';
import { MapView } from './map.js';
import { Hands } from './hands.js';
import { CityHud, LTABS } from './city.js';
import { Orders } from './orders.js';
import { LordsPage, MarketPage } from './lords.js';
import { StatsPage } from './stats.js';
import { ProblemsPage } from './problems.js';
import { WorkersPage } from './workers.js';
import { CouncilPage, levelPage } from './council.js';
import { reign } from '../sim/endless.js';
import { LandMap } from './bigmap.js';
import { WideMap } from './landmap.js';
import { JUMP_KEYS } from './jumps.js';
import { ArmyPage } from './wings.js';
import { Folk } from './folk.js';
import { saveSettings } from '../app/session.js';
import { GuidePage, page_here } from './guide.js';
import { TALK } from './steward.js';
import { start_of } from '../sim/start.js';
import { ResearchPage } from './research.js';
import { WondersPage } from './wonders.js';
import { PlayHud } from './play/hud.js';
import { ways_out, still_short } from '../sim/way_out.js';
import { BUILD } from './play/drawer_build.js';
import { way_buttons } from './play/way_buttons.js';
import { op_at } from '../sim/power/ops.js';
import { DOORS, PageFrame, page_of, arg_of, stops, plainStop } from './play/pages.js';

const TIPS = {
  start: ['Your land', 'That is your keep. If they take it, you lose the siege. Choose Walls below and draw a ring around it.'],
  move: ['Looking around', 'Drag the land to move. Pinch or scroll to zoom in. Q and E turn.'],
  wall: ['Laying a wall', 'Drag on the grass and let go. It goes on from its end, so you can click your way around. Esc stops.'],
  gate: ['Leave a way in', 'A ring needs a gate. Choose Gates and put one on a wall.'],
  tower: ['Raising a tower', 'Drop it on a wall. The higher it is, the farther it shoots. R turns it.'],
  paint: ['Soft ground and water', 'Marsh slows them. A moat stops them until they fill it. You pay for every tile.'],
  pick: [
    'Change anything',
    'Click a piece to make it higher, change its top or color, or remove it. Until the next siege you get the full price back.',
  ],
  men: ['Men for the walls', 'You have beds for more soldiers. Archers on walls do much of the work. Find them under Soldiers.'],
  army: ['No hurry', 'The red arrow on the map shows where they come from. They wait until you press Let them come.'],
  siege: ['Now watch', 'Your men find their own posts. Space stops the clock, F makes it faster. Click a line on the left to go there.'],
  after: ['Mend and learn', 'Read why they came that way. Mend what broke, then make that side better.'],
  lost: ['It happens', 'You lose nothing. You are back just before this army. Try something different on the side they chose.'],
};

// the campaign's tips: [title, words, when it helps, when it is learned]. k = CampaignGame
const did = (k, ...n) => n.some((x) => k.did[x]),
  LT = {
    c_start: [
      'How to build',
      'Choose a tool below and move over the grass: the label says how good the ground is there. Click to build. Or press the gold line at the top, and a ring shows a good spot.',
      () => true,
      (k) => did(k, 'b_woodcutter'),
    ],
    c_farm: [
      'Farms and seasons',
      'Open, flat ground gives the most. Most of the food comes in autumn, and nothing grows in winter, so fill the storehouse in time.',
      (k) => did(k, 'b_woodcutter'),
      (k) => did(k, 'b_farm'),
    ],
    c_house: [
      'Room to grow',
      'New people move in by themselves while there are free homes and food. R turns a house before you set it down.',
      (k) => did(k, 'b_farm'),
      (k) => k.did.b_house > 1,
    ],
    c_place: [
      'How they feel',
      'Click the name of your home at the top. It shows the mood and why, who works where, and the tax.',
      (k) => k.did.b_house > 1,
      (k, u) => u.hud.left?.startsWith?.('place') || did(k, 'tax', 'jobs'),
    ],
    c_wall: [
      'How walls go',
      'Drag on the grass, or click from corner to corner. Leave room for the town, and put a gate in the ring.',
      (k) => k.c.goal?.id === 'wall' || k.c.t > 700,
      (k) => did(k, 'b_wall'),
    ],
    c_men: [
      'Soldiers',
      'Plus raises one, +5 raises five. They eat and cost gold every day, so not too many.',
      (k) => k.c.goal?.id === 'men20' || did(k, 'b_wall'),
      (k) => did(k, 'raise'),
    ],
    c_send: [
      'An army goes out',
      'In Soldiers, press Send an army out. A free village near you would be a good first prize. Leave some at home.',
      (k) => k.c.goal?.id === 'village',
      (k) => did(k, 'army'),
    ],
    c_march: [
      'Leading an army',
      'With your army chosen, right-click a place and they go and take it. Right-click the land and they march there. Tab jumps to your next army.',
      (k) => !!k.armyNow(),
      (k) => did(k, 'march', 'storm'),
    ],
    c_storm: [
      'At their gates',
      'Your army is close enough. Storm it now, or surround it and wait until they are hungry.',
      (k) => {
        const a = k.armyNow();
        return !!a && !a.fight && k.targets(a).some((t) => k.ask({ do: 'storm', army: a.id, place: t.id }).ok);
      },
      (k) => did(k, 'storm', 'surround'),
    ],
    c_fight: [
      'Your orders',
      'Your men are chosen. Right-click the ground to go there, or an enemy to attack. Drag a box to choose only some.',
      (k, u) => !!u.orders.war(),
      (k) => did(k, 'order'),
    ],
    c_line: [
      'A better line',
      'Hold the right button and drag to set how wide they stand. Space stops the clock, and you can still give orders.',
      (k, u) => !!u.orders.war() && k.did.order > 1,
      (k, u) => !u.orders.war() || k.lines > 0,
    ],
    c_map: [
      'The whole land',
      'Press M for the big map. Click on it to go there.',
      (k) => k.c.t > 240 && k.did.b_house > 1,
      (k, u) => !!u.big || did(k, 'map'),
    ],
    c_lords: [
      'The lords',
      'They remember what you do. Open Lords to see how they feel and to send a gift or a threat.',
      (k) => k.c.t > 800,
      (k) => did(k, 'talk', 'lords'),
    ],
  };

export class UI {
  constructor(root, canvas) {
    this.root = root;
    this.canvas = canvas;
    this.hud = null;
    this.menu = null;
    this.map = null;
    this.big = null;
    this.tipKey = '';
    this.opt = {
      walls: { mat: 'stone', h: 'normal', top: 'battlements' },
      towers: { shape: 'round', h: 6, roof: 'open', arm: 'archers' },
      gates: { style: 'plain' },
      marsh: { r: 2.5 },
      moat: { r: 1.6 },
      traps: { kind: 'spikes' },
      inside: { kind: 'barracks' },
      remove: { what: 'pieces', r: 1.6 },
    };
    this.nudgeT = 0;
    this.actT = performance.now();
    this.onSettings = () => {};
  }
  start(game) {
    this.game = game;
    this.folk = new Folk(this);
    this.orders = new Orders(this);
    this.hands = new Hands(this, this.canvas);
    onClick(() => {
      game.sound.wake();
      game.sound.play('click', 0.45);
    });
    const tt = h('div', { id: 'tt', hidden: true });
    document.body.append(tt);
    let on = null,
      hit = null; // where the last press was: a button drawn anew under a hand that rests says nothing again
    document.addEventListener(
      'click',
      (e) => {
        hit = [e.clientX, e.clientY];
        tt.hidden = true;
      },
      true,
    );
    // one small label for everything with data-tip
    document.addEventListener('pointerover', (e) => {
      const t = e.target.closest?.('[data-tip]');
      if (t === on) return;
      on = t;
      if (!t || (hit && Math.hypot(e.clientX - hit[0], e.clientY - hit[1]) < 3)) {
        tt.hidden = true;
        return;
      }
      hit = null;
      tt.textContent = t.dataset.tip;
      tt.hidden = false;
      const r = t.getBoundingClientRect(),
        b = tt.getBoundingClientRect();
      let x = Math.max(6, Math.min(r.left + r.width / 2 - b.width / 2, innerWidth - b.width - 6)),
        y = (t.closest('.acts')?.previousElementSibling ?? t).getBoundingClientRect().top - b.height - 8;
      if (y < 4 || t.closest('.goal')) y = r.bottom + 12;
      const side = t.closest('.panel,.tray');
      if (side) {
        x = side.getBoundingClientRect().right + 8;
        y = Math.max(6, Math.min(r.top + r.height / 2 - b.height / 2, innerHeight - b.height - 6));
      }
      tt.style.transform = `translate(${x | 0}px,${y | 0}px)`;
    });
    this.hideTip = () => {
      if (on && !on.isConnected) {
        on = null;
        tt.hidden = true;
      }
    };
    addEventListener('keydown', (e) => {
      this.actT = performance.now();
      this.key(e);
    });
    addEventListener(
      'pointerdown',
      () => {
        this.actT = performance.now();
        game.sound.wake();
        game.skip();
      },
      true,
    );
    addEventListener('wheel', () => game.skip(), { capture: true, passive: true });
  }

  // ----- screens -----
  screen(s) {
    this.root.classList.remove('war');
    if (!this.game.cover) this.uncover();
    this.closeMenu();
    this.closeBig();
    this.hud?.spot?.(null);
    this.hud?.el.remove();
    this.tipDrop();
    this.mark?.remove();
    this.mark = null;
    this.map = null;
    this.game.stage.clear_ghost();
    this.hud = null;
    const full = (this.full = s === 'land' && !!this.game.camp.c.full && !/[?&]hud=old/.test(location.search)),
      H = { title: TitleHud, build: BuildHud, siege: SiegeHud, after: AfterHud, land: full ? PlayHud : CityHud }[s];
    this.root.classList.toggle('play', full);
    if (!full) delete this.root.dataset.age;
    this.hud = new H(this);
    this.root.prepend(this.hud.el);
    if (s !== 'title') {
      const m = btn('', 'oak', { ic: 'menu', cls: 'sq.menuk', tip: 'Menu (Esc)', n: 'menu' }, () => this.openMenu());
      this.hud.el.append(m);
    }
    if (s === 'build' || s === 'siege') {
      this.map = new MapView(this, 186, true);
      this.hud.el.append(this.map.el);
    } else if (s === 'land') {
      this.map = new LandMap(this, innerHeight < 840 ? 150 : 170, true);
      this.hud.el.append(this.map.el);
      this.map.el.classList.add('land');
      this.hud.el.append(...this.map.buttons);
      this.wide_ = null;
      this.hud.speedEl.style.bottom = this.map.size + 34 + 'px';
    }
    this.photo(false);
    this.game.stage.cam.idle = s === 'title';
    this.aside?.(s === 'title');
    if (s !== 'build') this.hands.tool = null;
    this.orders.stop();
    this.orders.aim = '';
    // the full game asks who you are before the land is there, and no letter opens by itself
    const first = this.folk.askFirst;
    if (full) this.folk.askFirst = false;
    this.folk.screen(s);
    this.folk.askFirst = first;
    if (full) this.folk.tale.t = Infinity;
  }
  frame(dt) {
    this.hud?.frame(dt);
    this.paged?.frame(performance.now());
    this.folk.frame(dt);
    this.hands.frame();
    this.map?.frame();
    this.big?.map.frame();
    this.hideTip();
    const n = performance.now();
    if (this.noteEl && n > this.noteT) {
      this.noteEl.remove();
      this.noteEl = null;
    }
    if (this.offer && n > (this.offerLook || 0)) {
      this.offerLook = n + 500;
      if (!this.offered(n)) this.offer = void this.offer.remove();
    }
    this.nudge(dt);
  }
  tool(t) {
    if (this.hud?.choose && !t) this.hud.choose('');
    else this.hands.set(t);
  }
  stopHands() {
    this.hands.stop();
  }
  // ----- the campaign's own pages -----
  // a word while the big land is made; the picture is drawn once before the work begins
  async wait(t) {
    this.closeMenu();
    const e = h('div.veil.waiting', {}, h('div.col', { style: 'align-items:center' }, h('h1', {}, t), h('div.waitbar', {}, h('i'))));
    this.root.append(e);
    this.waited?.();
    setTimeout(() => e.isConnected && this.waited && !this.game.cover && e.remove(), 20000);
    await new Promise((r) => {
      setTimeout(r, 400); // a hidden window draws nothing and would wait for ever
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0)));
    });
    this.waited = () => e.remove();
  }
  // the game has opened and the page answers
  uncover() {
    this.waited?.();
    this.waited = null;
  }
  sheet(cls, make, final) {
    this.closeMenu();
    this.game.held = true;
    const box = h('div.board.nails.col' + cls, { style: 'gap:12px;align-items:center' });
    this.menu = h(
      'div.veil',
      {
        onpointerdown: (e) => {
          if (e.target === this.menu && !final) this.closeMenu();
        },
      },
      box,
    );
    this.final = !!final;
    this.root.append(this.menu);
    make(box);
  }
  // every page and drawer of the full game: 'build' 'army' 'kingdom' 'world', or one that add_page knows. x = 'tab', 'tab:id' or { tab, id }
  page(name, x) {
    if (!this.full) return;
    // a place that is attacked already shows that attack, never a new plan
    const run = name === 'plan' && this.game.camp?.c.places.has(arg_of(x).tab || x?.to) && op_at(this.game.camp.c, arg_of(x).tab || x.to);
    if (run) return this.page('army', 'op:' + run.id);
    if (name === 'plan' && !page_of('plan')) return this.page('army', 'plan:' + (x?.to ?? x)); // until PLANPAGE brings the planning screen
    if (DOORS.find((d) => d.id === name)?.drawer) {
      this.closeMenu();
      this.closeBig();
      return this.hud.toggleDrawer(name, x);
    }
    if (this.paged?.name === name && arg_of(x).tab) return this.paged.open(x);
    this.hud.shut();
    this.closeBig();
    this.sheet('', (box) => (this.paged = new PageFrame(this, box, name, x)));
    this.game.sound.play('page', 0.6);
  }
  // where a button of a card leads: 'build:homes:house' 'army:raise:home' 'plan:crag' 'kingdom:council' 'world:kings:sea' 'page:plan:x' 'tool:remove' 'fly:12,40'
  go(to) {
    const [what, a = '', ...r] = to.split(':'),
      rest = r.join(':'),
      hud = this.hud;
    if (what === 'at') {
      // 'at:crag:build:roads': a button that names a place acts in that place, not where the eye happens to stand
      const k = this.game.camp,
        pl = k.c.places.get(a);
      if (pl && k.here().id !== a) k.fly(pl.p, 46, true);
      hud.follow(rest);
    } else if (what === 'fly') {
      const [x, y] = a.split(',').map(Number);
      this.closeMenu();
      this.game.camp.fly({ x, y }, 46);
    } else if (what === 'tool' || (what === 'build' && hud.opt[a])) {
      this.closeMenu();
      if (rest && hud.opt[a]) hud.opt[a].kind = rest;
      hud.choose(a);
    } else if (what === 'rail') {
      // the railway in the hand, with its whole price
      this.closeMenu();
      BUILD.roads.find((t) => t.id === 'way_rail').pick(hud);
    } else if (what === 'page') this.page(a, rest);
    else this.page(what, a + (rest ? ':' + rest : ''));
  }
  // the clock has stopped by itself: s says why and what can be done. After it the clock goes on, at 1x if s.slow
  openStop(s) {
    const g = this.game,
      go_on = () => {
        this.closeMenu();
        if (s.slow && g.speed > 1) g.setSpeed(1);
      };
    this.sheet('', (box) => (stops.make ?? plainStop)(this, box, s, go_on), true);
    g.sound.play('bell', 0.5);
  }
  openLords(id) {
    this.game.camp.did.lords = 1;
    this.sheet('.wideb', (box) => new LordsPage(this, box, id));
    this.game.sound.play('page', 0.6);
  }
  openCouncil(tab) {
    this.sheet('.wideb', (box) => (this.council = new CouncilPage(this, box, tab)));
    this.game.sound.play('page', 0.6);
  }
  openProblems(id) {
    this.sheet('.wideb', (box) => new ProblemsPage(this, box, id));
    this.game.sound.play('page', 0.6);
  }
  openWorkers(id) {
    this.sheet('.wideb', (box) => new WorkersPage(this, box, id));
    this.game.sound.play('page', 0.6);
  }
  openResearch() {
    this.sheet('', (box) => new ResearchPage(this, box));
    this.game.sound.play('page', 0.6);
  }
  openWonders() {
    this.sheet('', (box) => new WondersPage(this, box));
    this.game.sound.play('page', 0.6);
  }
  openArmy() {
    this.sheet('.wideb', (box) => new ArmyPage(this, box));
    this.game.sound.play('page', 0.6);
  }
  openStats(tab) {
    this.sheet('.wideb', (box) => new StatsPage(this, box, tab));
    this.game.sound.play('page', 0.6);
  }
  // the Guide: from the menu, the title, the small question marks, and G or ? (the page about what the pointer rests on)
  openGuide(id) {
    const cam = this.game.stage.cam,
      on = cam.on;
    this.sheet('.wideb', (box) => (this.guide = new GuidePage(this, box, id)));
    cam.on = false;
    this.guide.leave = () => (cam.on = on);
    this.game.sound.play('page', 0.6);
  }
  guideKey(e, k) {
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    if (this.guide) return this.guide.key(k);
    if (this.full && k === 'g') return false;
    if (this.menu || e.repeat || !(k === 'g' || k === '?' || k === 'f1')) return false;
    this.openGuide(k === 'g' ? '' : page_here(this));
    return true;
  }
  openMarket(id) {
    this.sheet('', (box) => new MarketPage(this, box, id));
  }
  sure(t, words, yes, f) {
    this.sheet('', (box) =>
      fill(
        box,
        h('h1', {}, t),
        h('div', { style: 'max-width:340px;text-align:center' }, words),
        h(
          'div.row',
          {},
          btn(yes, 'red', { cls: 'big', n: 'sure-yes' }, () => {
            this.closeMenu();
            f();
          }),
          btn('No', 'oak', { cls: 'big', n: 'sure-no' }, () => this.closeMenu()),
        ),
      ),
    );
  }
  ending(how) {
    if (this.game.camp.c.full) return full_ending(this, how);
    const g = this.game,
      k = g.camp,
      won = how === 'won',
      s = k.sum(),
      slot = g.session.slot,
      R = won ? null : reign(k.c);
    this.sheet(
      '',
      (box) =>
        fill(
          box,
          h('h1', { style: 'font-size:46px' }, won ? 'The land is yours' : 'Ebbwall has fallen'),
          h(
            'div',
            { style: 'max-width:420px;text-align:center;font-size:18px' },
            won
              ? `The land is yours. It took ${n_many(s.day, 'day')}, and ${s.people} people call you their lord.`
              : R
                ? `${k.c.house.name ? `The house of ${k.c.house.name}` : 'You'} held the land ${R.years} years after the victory, beat ${R.beaten} foes, and fell at last. ${R.score} points. Your last save is from before this fight, if you want to try it another way.`
                : 'They took your home. Your last save is from before this fight, so you can try it another way.',
          ),
          won
            ? h(
                'div.it',
                { style: 'max-width:440px;text-align:center' },
                'You can play on: from now on ever stronger foes come over the borders, each with a warning. How long can you hold it?',
              )
            : null,
          rule(),
          h(
            'div.row',
            {},
            won
              ? btn('Play on', 'brass', { cls: 'big', n: 'play-on' }, () => {
                  k.c.play_on = true;
                  this.closeMenu();
                })
              : btn('Go back to before it', 'brass', { cls: 'big', n: 'go-back' }, () => {
                  this.closeMenu();
                  g.openGame(slot);
                }),
            btn('Read the chronicle', 'oak', { cls: 'big', n: 'end-book' }, () => this.folk.chronicle(0, how)),
            btn('To the title', 'oak', { cls: 'big', n: 'end-title' }, () => {
              this.closeMenu();
              g.title();
            }),
          ),
        ),
      true,
    );
  }
  fight(f) {
    if (this.game.state !== 'land') return;
    if (this.tipKey?.startsWith('c_')) this.tipDrop();
    this.orders.stop();
    this.orders.aim = '';
    this.hud.setFight(f);
    if (f) this.game.sound.play('horn_near', 0.5);
  }
  photo(on) {
    const k = this.game?.camp;
    if (k) k.photo = on;
    this.root.classList.toggle('photo', !!on);
  }
  // a small mark where an order went
  ping(p, red) {
    if (this.big?.map.ping) return this.big.map.ping(p, red);
    const s = this.game.stage.screen_of(p, 0.2);
    if (!s || s.behind) return;
    const e = h('div.ping' + (red ? '.bad' : ''), { style: `left:${s.x | 0}px;top:${s.y | 0}px` });
    this.root.append(e);
    setTimeout(() => e.remove(), 650);
  }
  card() {
    if (this.tipKey && this.tipState !== this.game.state) this.tipDrop();
    this.hud?.card?.();
  }
  // a glowing ring round the point where the wall began
  ringMark(p, on) {
    const s = p && this.game.stage.screen_of(p, 0.6);
    if (!s || s.behind) {
      this.mark?.remove();
      this.mark = null;
      return;
    }
    if (!this.mark?.isConnected) {
      this.mark = h('div.ringmark');
      this.root.append(this.mark);
    }
    this.mark.classList.toggle('on', !!on);
    this.mark.style.transform = `translate(${s.x | 0}px,${s.y | 0}px)`;
  }
  refresh() {
    this.hud?.refresh?.();
  }
  close() {
    this.hud?.closePiece?.();
  }
  select(id) {
    if (!this.hud?.openPiece) return;
    if (!id || this.game.world.pieces.get(id)?.dead) {
      this.hud.closePiece();
      return;
    }
    if (!this.hud.looks.hidden) this.hud.toggleLooks();
    this.hud.closePiece();
    this.hud.openPiece(id);
    this.game.sound.play('click', 0.5);
    if (this.tipKey === 'pick') this.tipDone();
  }
  clock() {
    this.hud?.clock?.();
  }
  happen(...a) {
    this.hud?.happen?.(...a);
  }
  settings(k) {
    this.onSettings(k);
  }
  made(c) {
    if ({ wall: 'wall', gate: 'gate', tower: 'tower', paint: 'paint', hire: 'men' }[c.do] === this.tipKey) this.tipDone();
    const s = this.game.sound,
      r = 0.93 + Math.random() * 0.14;
    if (['wall', 'tower', 'gate', 'house', 'trap', 'keep'].includes(c.do)) {
      s.play('place', 0.8, r);
      if (c.do !== 'trap') setTimeout(() => s.play('hammer1', 0.35, r), 160);
    } else if (c.do === 'paint') s.play('paint', 0.35, r);
    else if (c.do === 'sell') {
      s.play('hammer2', 0.7, r * 0.8);
      s.play('stone', 0.4, r);
      setTimeout(() => s.play('coin', 0.45), 140);
    } else if (c.do === 'hire') s.play('coin', 0.5);
    else if (c.do === 'change') s.play('hammer2', 0.4, r);
  }
  say(t, bad) {
    if (!t) return;
    // "Not enough steel": the ways out stand beside it as buttons (way_out.js)
    const g = this.game.camp,
      L = bad && g?.c ? ways_out(g.c, t) : [],
      n = performance.now();
    // a message with a button waits for the player: other words stand under it
    if (this.offer && (L.length || !this.offered(n))) this.offer = void this.offer.remove();
    if (this.noteEl !== this.offer) this.noteEl?.remove();
    const e = h('div.note.board' + (bad ? '.bad' : '') + (this.offer ? '.under' : ''), {}, t),
      off = () => {
        e.remove();
        if (this.offer === e) this.offer = null;
        if (this.noteEl === e) this.noteEl = null;
      };
    this.noteEl = e;
    this.noteT = n + 2000 + t.length * 45;
    if (L.length) {
      e.append(...way_buttons(g, L, off), btn('', 'none', { ic: 'cross', icSize: 11, cls: 'notex', tip: 'Close', n: 'note-close' }, off));
      this.offer = e;
      this.offerT = n;
      this.offerSay = t;
      this.noteT = Infinity;
    }
    this.root.append(e);
  }
  // does the message with a button still stand? At least 12 seconds, then for as long as it is true
  offered(n) {
    const c = this.game.camp?.c;
    return !!c && this.offer.isConnected && (n - this.offerT < 12000 || still_short(c, this.offerSay));
  }

  // why the clock stopped by itself: a line that stays a while, and a click on it goes there
  stopped(t, p) {
    this.say(t);
    this.noteT += 6000;
    if (p) {
      const e = this.noteEl;
      e.classList.add('go');
      e.addEventListener('click', () => {
        this.game.camp?.fly(p, 46);
        e.remove();
      });
    }
  }
  // taking away: many pieces, or one that matters, are asked for first
  remove(ids) {
    const g = this.game,
      T = g.taking(ids),
      n = T.ids.length,
      go = () => {
        this.hands.stop();
        if (!g.takeAway(T.ids).ok) this.hands.dirty = true;
      };
    if (!n) {
      if (T.why) {
        this.say(T.why, true);
        g.sound.play('no', 0.4);
      }
      return;
    }
    if (n < 6 && !T.heed.length) return go();
    this.hud?.mark?.(null);
    this.sure(
      n > 1 ? `Remove ${n_many(n, 'piece')}?` : `Remove the ${T.name.toLowerCase()}?`,
      [...T.heed, T.note, T.back ? T.back + '.' : '', 'Undo brings ' + (n > 1 ? 'them all' : 'it') + ' back.'].filter(Boolean).join(' '),
      'Remove',
      go,
    );
  }

  // ----- the smallest thing first -----
  // Esc closes one thing. Pressed once more by mistake it does not open the menu: for half a second after something was closed it does nothing
  back() {
    const n = performance.now(),
      just = n - (this.shutT ?? -1e9) < 500;
    if (this.closeTop(just)) this.shutT = n;
  }
  // true if there was something to close
  closeTop(just) {
    const g = this.game,
      u = this.hud,
      k = g.camp;
    if (this.root.classList.contains('photo')) this.photo(false);
    else if (this.menu) {
      if (!this.final && !(this.council && this.council.back()) && !this.paged?.back() && !this.folk.back()) this.closeMenu();
    } else if (k?.skip) k.endSkip('');
    else if (u?.ck?.shut()) return true;
    else if (this.big) this.closeBig();
    else if (u?.jumps?.shut()) return true;
    else if (this.full && !this.hands.tool && !u.tab && !this.orders.aim && (u.open_?.back() || u.shut())) return true;
    else if (this.orders.aim) {
      this.orders.aim = '';
      u.showGroups();
    } else if (this.hands.busy()) this.hands.stop();
    else if (this.hands.tool || u?.tab) u.choose('');
    else if (u?.id) u.closePiece();
    else if (u?.looks && !u.looks.hidden) u.toggleLooks();
    else if (k && (u.left || k.armyNow())) {
      k.pick(0);
      u.closeLeft();
    } else if (this.full && u.closeCard()) return true;
    else if (k?.sel.size && k.fight) k.toggle([]);
    else if (g.state === 'seen') g.keepBuilding();
    else if (g.state === 'title') {
      if (u.side) u.side.hidden = true;
    } else {
      if (!just) this.openMenu();
      return false;
    }
    return true;
  }
  key(e) {
    const g = this.game,
      k = e.key.toLowerCase();
    if (e.target.tagName === 'INPUT' && k !== 'escape') return;
    if ((!this.full || this.folk.scenes.on) && this.folk.key(e, k)) {
      e.preventDefault();
      return;
    }
    if (k === 'escape') {
      if (!e.repeat && !(!this.menu && g.stage.fv?.free()) && !g.skip()) this.back();
      e.preventDefault();
      return;
    }
    if (this.root.classList.contains('photo')) {
      if (!'wasdqe'.includes(k) && !k.startsWith('arrow')) {
        this.photo(false);
        e.preventDefault();
      }
      return;
    }
    if ((!this.orders.war() && this.guideKey(e, k)) || (this.guide && this.guideKey(e, k))) {
      e.preventDefault();
      return;
    }
    // 1 to 4 lead from one page to the next, not only from the land. A question or a menu keeps them for itself
    if (this.full && this.paged && this.menu && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !this.orders.war()) {
      const d = /^Digit[1-9]$/.test(e.code) ? DOORS[+e.code[5] - 1] : null;
      if (d) {
        if (this.paged.name === d.id) this.closeMenu();
        else this.page(d.id);
        e.preventDefault();
        return;
      }
    }
    if (this.menu || g.state === 'title') return;
    if (g.camp && (this.full ? this.playKey(e, k) : this.landKey(e, k))) {
      e.preventDefault();
      return;
    }
    if (this.guideKey(e, k)) {
      e.preventDefault();
      return;
    }
    if (g.skip()) {
      e.preventDefault();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && k === 'z') {
      e.shiftKey ? g.redo() : g.undo();
      e.preventDefault();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const u = this.hud,
      p = u?.id ? g.world.pieces.get(u.id) : null;
    if (k === 'm') this.toggleMap();
    else if (k === 'h') g.stage.cam.jump({ x: 0, y: 0 }, 38);
    else if (k === ' ') {
      g.pause();
      e.preventDefault();
    } else if (g.state === 'siege' && this.speedKey(k)) return;
    else if (k === 'x') this.removeKey();
    else if (k === 'r') {
      const a = Math.PI / 8;
      if (p) {
        if (p.kind === 'tower') g.change(p.id, { angle: (p.angle + a) % (Math.PI * 2) });
      } else {
        this.hands.turn = (this.hands.turn + a) % (Math.PI * 2);
        this.hands.dirty = true;
      }
    } else if (k === 'backspace' || k === 'delete') p ? this.remove(u.whole ? g.joined(p.id) : [p.id]) : this.removeKey();
    else if (k >= '1' && k <= '8' && g.state === 'build') {
      const t = TABS[+k - 1][0];
      u.choose(u.tab === t ? '' : t);
    }
  }

  speedKey(k) {
    const g = this.game,
      d = { '+': 1, '=': 1, '-': -1, _: -1 }[k];
    if (d) g.shift(d);
    else if (k === 'f') g.faster();
    else return false;
    return true;
  }
  removeKey() {
    const u = this.hud;
    if (u?.choose) {
      u.closePiece?.();
      u.choose(u.tab === 'remove' ? '' : 'remove');
    }
  }

  // the keys of the full game: few, the same in every age. True = used up, also for a letter that means nothing here
  playKey(e, k) {
    const c = this.game.camp,
      u = this.hud,
      war = this.orders.war(),
      plain = !e.metaKey && !e.ctrlKey && !e.altKey;
    if (!e.repeat && this.big?.map.key?.(e, k)) return true;
    if (war && plain && !e.repeat && fightKey(u.gb, k)) return true;
    if (e.repeat && k === 'tab' && war) return true; // in a fight Tab goes to the next group, once a press: held down it must not fly to an army on the land
    if (e.repeat && k !== 'tab') return false;
    const d = /^Digit[1-9]$/.test(e.code) ? +e.code[5] : 0;
    if (d && war) {
      if (plain) c.recall(d);
      else if (c.sel.size) c.store(d);
      return true;
    }
    if (!plain) return false;
    if (d) {
      if (DOORS[d - 1]) this.page(DOORS[d - 1].id);
      return true;
    }
    if (k !== 'f' && this.speedKey(k)) return true;
    if (k === 'tab' || k === 'h' || k === 'y' || k === ',') return u.jumps.key(e, k);
    if (k === 'm') this.page('world', 'map');
    else if (k === 'n') c.skipTo('need');
    else if (k === 'p') this.photo(true);
    else if (k === 'f' || k === '?' || k === 'f1') this.openGuide(page_here(this));
    else if (k === 'enter' && war) return true; // a card that is hidden while you fight is not pressed
    else if (k === 'enter') this.root.querySelector('.playcard:not([hidden]) .k.brass:not(:disabled)')?.click();
    else return /^[a-z0-9.;[\]]$/.test(k) && !'wasdqerx'.includes(k);
    return true;
  }
  // keys that mean something else on the big land
  landKey(e, k) {
    const g = this.game,
      c = g.camp,
      u = this.hud,
      war = this.orders.war();
    if (!e.repeat && this.big?.map.key?.(e, k)) return true;
    if (war && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat && u.gb && fightKey(u.gb, k)) return true;
    if (e.repeat && k === 'tab' && war) return true; // in a fight Tab goes to the next group, once a press: held down it must not fly to an army on the land
    if (e.repeat && k !== 'tab') return false;
    const d = /^Digit[1-9]$/.test(e.code) ? +e.code[5] : 0;
    if (d && war) {
      if (e.ctrlKey || e.metaKey) {
        if (c.sel.size) c.store(d);
      } else c.recall(d);
      return true;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    if (d) {
      const t = LTABS[d - 1][0];
      u.choose(u.tab === t ? '' : t);
      return true;
    }
    if (this.speedKey(k)) return true;
    switch (k) {
      case 'enter':
      case 'n':
      case 'c':
        return !!u.stew?.hit(k);
      case 'tab':
      case 'h':
      case 'y':
      case 'o':
      case '.':
      case ',':
        return u.jumps.key(e, k);
      case 'j':
      case 'u':
        return watchKey(this, k);
      case 'v':
        c.slow = !c.slow;
        this.say(c.slow ? 'Slow motion. Press V again for normal speed.' : 'Normal speed.');
        return true;
      case 'p':
        this.photo(true);
        return true;
      case 'l':
        this.openLords();
        return true;
      case '[':
        this.openProblems();
        return true;
      case ']':
        this.openWorkers();
        return true;
      case '0':
        this.openCouncil();
        return true;
      case ';':
        this.openArmy();
        return true;
      case 'i':
        u.upg?.open(undefined, true);
        return true;
      case 't':
        this.openStats();
        return true;
      case 'r':
        if (this.hands.tool || u.id || u.tab) return false;
        this.openResearch();
        return true;
      case 'z':
        this.openStats('places');
        return true;
      case 'm':
        c.did.map = 1;
        this.toggleMap();
        return true;
    }
    return false;
  }

  // ----- large map -----
  toggleMap() {
    if (this.big) return this.closeBig();
    if (!['build', 'seen', 'siege', 'land'].includes(this.game.state)) return;
    if (this.game.camp) {
      const m = (this.wide_ ??= new WideMap(this));
      this.big = { el: m.el, map: m };
      this.hud.jumps?.shut();
      this.root.append(m.el);
      m.open();
      return;
    }
    const s = Math.min(innerHeight * 0.74, 720) | 0,
      m = new MapView(this, s, false),
      el = h(
        'div.bigmap',
        {
          onpointerdown: (e) => {
            if (e.target === el) this.closeBig();
          },
        },
        h('div.board.nails', { style: 'padding:18px' }, m.el),
      );
    this.big = { el, map: m };
    this.root.append(el);
  }
  closeBig() {
    const b = this.big;
    this.big = null;
    if (b?.map.shut) b.map.shut();
    else b?.el.remove();
  }

  // ----- menu -----
  openMenu(page = 'menu') {
    this.closeMenu();
    this.game.held = true;
    this.box = h('div.board.nails.col', { style: 'gap:12px;align-items:center' });
    this.menu = h('div.veil', {}, this.box);
    this.root.append(this.menu);
    this.from = page;
    page === 'settings' ? this.settingsPage() : this.menuPage();
  }
  closeMenu() {
    this.paged?.close();
    this.paged = null;
    this.guide?.leave();
    this.guide = null;
    this.council = null;
    if (this.menu) this.shutT = performance.now();
    this.menu?.remove();
    this.menu = null;
    this.final = false;
    this.folk?.closed();
    if (this.game) this.game.held = !!this.folk?.tale.open;
  }
  leaf(t, ...k) {
    fill(this.box, h('h1', {}, t), h('div', { style: 'align-self:stretch' }, rule()), ...k);
  }
  wide(t, n, f, kind = 'oak') {
    return btn(t, kind, { cls: 'big.wide', n }, f);
  }
  async leave(quit) {
    const g = this.game;
    if (g.state === 'siege') g.giveUpQuietly();
    await this.wait('Saving...'); // said before the work begins: it takes some seconds
    await g.title();
    this.uncover();
    if (quit) window.mac.quit();
  }
  settingsPage() {
    const S = this.game.settings,
      g = this.game,
      kids = [];
    for (const [k, t] of [
      ['master', 'All sound'],
      ['sfx', 'Fighting and building'],
      ['music', 'Music'],
      ['air', 'Wind, birds and rain'],
      ['voice', 'Voices of the rulers'],
    ]) {
      const n = h('span', { style: 'width:32px;text-align:right' }, Math.round(S[k] * 100)),
        i = h('input', {
          type: 'range',
          min: 0,
          max: 100,
          step: 5,
          value: S[k] * 100,
          'aria-label': t,
          'data-n': 'vol-' + k,
          style: `--v:${S[k] * 100}%`,
        });
      i.addEventListener('input', () => {
        n.textContent = i.value;
        i.style.setProperty('--v', i.value + '%');
        g.set(k, i.value / 100);
      });
      i.addEventListener('change', () => i.blur());
      kids.push(h('span', {}, t), h('div.row', {}, i, n));
    }
    const pick = (t, k, o, st) =>
      kids.push(
        h('span', {}, t),
        h(
          'div.row',
          {},
          ...o.map(([v, n]) =>
            btn(n, 'oak', { picked: S[k] === v, n: `set-${k}-${v}`, style: st || 'min-width:72px' }, () => {
              g.set(k, v);
              this.settingsPage();
            }),
          ),
        ),
      );
    pick('Picture', 'sharp', [
      ['auto', 'Auto'],
      ['high', 'Sharp'],
      ['low', 'Fast'],
    ]);
    // the rest is for whoever wants it: behind one button
    const first = kids.length;
    pick('Cool Mac: less heat, a little less smooth', 'cool', [
      [true, 'On'],
      [false, 'Off'],
    ]);
    pick('Move at the screen edge', 'edge', [
      [true, 'On'],
      [false, 'Off'],
    ]);
    if (!this.full)
      pick('Watch them arrive', 'arrive', [
        [true, 'On'],
        [false, 'Off'],
      ]);
    pick('Scenes in the city', 'scenes', [
      [true, 'On'],
      [false, 'Off'],
    ]);
    pick('Move to a fight that starts', 'fightcam', [
      [true, 'On'],
      [false, 'Off'],
    ]);
    pick('Shake on the greatest blows', 'shake', [
      [true, 'On'],
      [false, 'Off'],
    ]);
    pick('Bright flashes', 'flash', [
      [true, 'On'],
      [false, 'Off'],
    ]);
    if (this.full)
      pick(
        'Most soldiers in one battle',
        'men',
        [
          [600, '600'],
          [1000, '1,000'],
          [1500, '1,500'],
          [2000, '2,000'],
        ],
        'min-width:0;padding:4px 9px 5px',
      );
    if (this.full)
      pick(
        'Stop the clock for',
        'halt',
        [
          ['big', 'Big moments'],
          ['attacks', 'Only attacks'],
          ['never', 'Never'],
        ],
        'min-width:0;padding:4px 9px 5px',
      );
    // the full game has no steward who talks, and its lessons are its own (play/teach.js)
    if (!this.full) {
      pick('Tips', 'tips', [
        [true, 'On'],
        [false, 'Off'],
      ]);
      pick('Your steward', 'talk', TALK, 'min-width:0;flex:none;padding:4px 9px 5px');
      kids.at(-1).style.flexWrap = 'wrap';
    }
    if (this.full && !this.setmore) {
      const keep = kids.slice(first).reduce((L, e, n, all) => (n % 2 === 0 && all[n + 1]?.querySelector('[data-n^="set-halt-"]') ? [...L, e, all[n + 1]] : L), []);
      kids.length = first;
      kids.push(...keep);
    }
    if (this.full)
      kids.push(
        h('span', {}, 'Picture and fights'),
        h('div.row', {}, btn(this.setmore ? 'Less' : 'More', 'oak', { n: 'set-more', picked: !!this.setmore }, () => ((this.setmore = !this.setmore), this.settingsPage()))),
      );
    if (window.mac)
      kids.push(
        h('span', {}, 'Screen'),
        h(
          'div.row',
          {},
          btn('Full screen', 'oak', { n: 'full' }, () => window.mac.full()),
        ),
      );
    this.leaf(
      'Settings',
      h('div.set', innerHeight < 960 && innerWidth > 1150 ? { style: 'grid-template-columns:auto auto auto auto;column-gap:22px' } : {}, ...kids),
      this.wide('Done', 'done', () => (this.from === 'settings' ? this.closeMenu() : this.menuPage()), 'brass'),
    );
  }
  keysPage() {
    if (this.game.camp) return this.landKeys();
    this.leaf(
      'Keys and mouse',
      h(
        'div.keys',
        {},
        ...[
          ['W A S D or arrows', 'Move over the land'],
          ['Drag with no tool', 'Move over the land'],
          ['Two fingers or wheel', 'Closer and farther'],
          ['Q and E', 'Turn'],
          ['1 to 8', 'Choose what to build'],
          ['Drag, or click twice', 'Lay a wall. It goes on from its end'],
          ['Esc or right click', 'Put the tool down'],
          ['R', 'Turn a tower or a house'],
          ['X or Delete', 'Remove: click, or drag a box'],
          ['Cmd Z, Shift Cmd Z', 'Undo and redo'],
          ['Space', 'Stop and start the siege'],
          ['+ and -', 'Siege faster and slower, up to 16x'],
          ['M', 'Large map'],
          ['H', 'Go to the keep'],
        ].flatMap(([a, b]) => [h('b', {}, a), h('span', {}, b)]),
      ),
      this.wide('Back', 'back', () => this.menuPage(), 'brass'),
    );
  }
  landKeys() {
    if (this.full) return this.playKeys();
    this.leaf(
      'Keys and mouse',
      h(
        'div.keys.four',
        {},
        ...[
          ['W A S D, arrows', 'Move over the land'],
          ['Wheel, two fingers', 'Closer and farther'],
          ['Q and E', 'Turn'],
          ['M', 'The map of the land'],
          ...JUMP_KEYS,
          ['[', 'What goes wrong, and what helps'],
          [']', 'Who works where, and how people come'],
          ['L', 'The lords'],
          ['0', 'Your council and standing orders'],
          [';', 'Your army: guards and field armies'],
          ['I', 'The builders and their works'],
          ['Z', 'Everything you own'],
          ['T', 'Stats: all numbers'],
          ['U', 'Your house and people'],
          ['K', 'The chronicle'],
          ['B', 'A feast'],
          ['N', 'Follow somebody'],
          ['1 to 9', 'Choose what to build'],
          ['Esc', 'Put it down, close it'],
          ['R', 'What you learn; with a building in hand: turn it'],
          ['X or Delete', 'Remove: click, or drag a box'],
          ['Cmd Z', 'Undo'],
          ['Space', 'Stop the clock'],
          ['+ and -', 'Faster and slower'],
          ['V', 'Slow motion'],
          ['P', 'Hide all this for a picture'],
          ['G, or ? on a thing', 'The Guide, and the page about it'],
          ['Return, N and C', 'Yes, no and fold for the steward'],
          ['Right click', 'March there, take that place'],
          ['In a fight: drag a box', 'Choose men'],
          ['J', 'Watch the fight'],
          ['U', 'Follow one man'],
          ['Double click', 'All of that kind'],
          ['Shift click', 'Add to the chosen'],
          ['Drag right button', 'How wide they stand'],
          ['1 to 9', 'Choose a group'],
          ['Ctrl 1 to 9', 'Give chosen men a number'],
        ].flatMap(([a, b]) => [h('b', {}, a), h('span', {}, b)]),
      ),
      this.wide('Back', 'back', () => this.menuPage(), 'brass'),
    );
  }
  playKeys() {
    this.leaf(
      'Keys and mouse',
      h(
        'div.keys.four',
        {},
        ...[
          ['1 2 3 4', 'Build, Army, Kingdom, World'],
          ['M', 'The map of the world'],
          ['Space', 'Stop the clock'],
          ['+ and -', 'Faster and slower'],
          ['N', 'On until something happens'],
          ['Tab', 'Your next army'],
          ['Y', 'Your next place'],
          ['H', 'Go home'],
          [', (comma)', 'Back to where you were'],
          ['W A S D, arrows', 'Move over the land'],
          ['Q and E', 'Turn'],
          ['Wheel, two fingers', 'Closer and farther'],
          ['R', 'Turn what you build'],
          ['X or Delete', 'Remove: click, or drag a box'],
          ['Cmd Z, Shift Cmd Z', 'Undo and redo'],
          ['Return', 'The gold button of the card'],
          ['F or ?', 'Help about what you point at'],
          ['P', 'Hide all this for a picture'],
          ['Esc', 'Put it down, close it'],
          ['Right click', 'March there, take that place'],
          ['In a fight: 1 to 9', 'Choose a group'],
          ['In a fight: Tab', 'Go to your next group'],
          ['In a fight: drag a box', 'Choose men'],
        ].flatMap(([a, b]) => [h('b', {}, a), h('span', {}, b)]),
      ),
      this.wide('Back', 'back', () => this.menuPage(), 'brass'),
    );
  }
  menuPage() {
    if (this.game.camp) return this.landMenu();
    this.from = 'menu';
    const g = this.game,
      war = g.state === 'siege';
    this.leaf(
      'Rest a moment',
      this.wide(war ? 'Back to the siege' : 'Back to the castle', 'back', () => this.closeMenu(), 'brass'),
      this.wide('The Guide', 'guide', () => this.openGuide()),
      this.wide('Settings', 'settings', () => this.settingsPage()),
      this.wide('Keys and mouse', 'keys', () => this.keysPage()),
      war
        ? this.wide('Stop this siege', 'stop', () => {
            this.closeMenu();
            g.giveUp();
          })
        : null,
      this.wide('Save and go to the title', 'to-title', () => this.leave(false)),
      window.mac ? this.wide('Save and quit', 'quit', () => this.leave(true)) : null,
      war
        ? h('div.it.dim', { style: 'width:310px' }, 'A siege is not saved halfway. You come back to just before it, with your castle whole.')
        : null,
    );
  }

  landMenu() {
    this.from = 'menu';
    const g = this.game,
      c = g.camp.c,
      war = !c.full && !!c.before_fight && c.fights.length > 0;
    this.leaf(
      'Rest a moment',
      this.wide('Back to the land', 'back', () => this.closeMenu(), 'brass'),
      this.wide('The Guide', 'guide', () => this.openGuide()),
      this.full
        ? null
        : start_of(c)
          ? this.wide('Stop the guided start', 'start-stop', () => {
              this.closeMenu();
              this.hud.stew.stop();
            })
          : this.wide('Guided start', 'start-begin', () => {
              this.closeMenu();
              this.hud.stew.begin();
            }),
      this.wide('How hard', 'level', () => this.sheet('.wideb', (box) => levelPage(this, box))),
      this.wide('Settings', 'settings', () => this.settingsPage()),
      this.wide('Keys and mouse', 'keys', () => this.keysPage()),
      this.wide('Save and go to the title', 'to-title', () => this.leave(false)),
      window.mac ? this.wide('Save and quit', 'quit', () => this.leave(true)) : null,
      war
        ? h('div.it.dim', { style: 'width:310px' }, 'A fight is not saved halfway. If you leave now, you come back to just before it began.')
        : null,
    );
  }

  // ----- tips, one at a time, each only once -----
  tip(k) {
    const S = this.game.settings;
    if (!S.tips || S.seen.includes(k) || this.tipKey || !this.hud) return;
    const T = LT[k] ?? TIPS[k];
    this.tipKey = k;
    this.tipT = performance.now();
    const st = (this.tipState = this.game.state);
    const c = this.game.stage.cam;
    this.tipCam = [c.focus.x, c.focus.y, c.dist, c.yaw];
    this.tipEl = h(
      'div.tipbox.sheet.col' + (st === 'after' ? '.rt' : ''),
      {},
      h('h3', {}, T[0]),
      h('div', {}, T[1]),
      h(
        'div.row',
        {},
        btn('Got it', 'brass', { n: 'tip-ok' }, () => this.tipDone()),
        btn('No more tips', 'parch', { n: 'tip-off' }, () => {
          this.tipDone();
          this.game.set('tips', false);
        }),
      ),
    );
    st === 'land' ? this.hud.right.prepend(this.tipEl) : ((st === 'build' && this.hud.right) || this.hud.el).append(this.tipEl);
  }
  // another tool or state begins: the note goes; one that was up only for a moment may come back another time
  tipDrop() {
    if (this.tipKey && performance.now() - this.tipT > 6000) this.tipDone();
    else {
      this.tipEl?.remove();
      this.tipEl = null;
      this.tipKey = '';
    }
  }
  tipOver(tab) {
    if (this.game.camp) return;
    if (tab && this.tipKey === 'start') this.tipDone();
    else if (tab && this.tipKey) this.tipDrop();
  }
  tipDone() {
    const S = this.game.settings;
    if (this.tipKey && !S.seen.includes(this.tipKey)) {
      S.seen.push(this.tipKey);
      saveSettings(this.game.saves.store, S);
    }
    this.tipEl?.remove();
    this.tipEl = null;
    this.tipKey = '';
  }
  landTips(dt) {
    const g = this.game,
      k = g.camp,
      S = g.settings;
    if (!S.tips || this.menu || (this.nudgeT += dt) < 0.5) return;
    this.nudgeT = 0;
    if (this.tipKey) {
      const T = LT[this.tipKey];
      if (T[3](k, this) || performance.now() - this.tipT > 70000) {
        this.tipDone();
        this.nudgeT = -2;
      }
      return;
    }
    for (const q in LT)
      if (
        (S.talk === 'silent' || /^c_(send|march|storm|fight|line)$/.test(q)) &&
        !start_of(k.c) &&
        !S.seen.includes(q) &&
        LT[q][2](k, this) &&
        !LT[q][3](k, this)
      )
        return this.tip(q);
  }
  nudge(dt) {
    const g = this.game,
      S = g.settings;
    if (g.state === 'land') return this.full ? undefined : this.landTips(dt);
    if (this.tipKey) {
      const c = g.stage.cam,
        m = this.tipCam,
        age = performance.now() - this.tipT;
      if (
        (this.tipKey === 'move' &&
          age > 1500 &&
          Math.hypot(c.focus.x - m[0], c.focus.y - m[1]) + Math.abs(c.dist - m[2]) * 0.5 + Math.abs(c.yaw - m[3]) * 20 > 5) ||
        age > (this.tipKey === 'start' ? 60000 : 25000)
      )
        this.tipDone();
      return;
    }
    if (this.hands.busy()) return;
    if (!S.tips || g.state !== 'build' || (this.nudgeT += dt) < 1) return;
    this.nudgeT = 0;
    const n = {};
    for (const p of g.world.pieces.values()) n[p.kind] = (n[p.kind] || 0) + 1;
    if (S.seen.includes('start') && !n.wall) this.tip('move');
    else if (n.wall > 9 && !n.gate) this.tip('gate');
    else if (n.wall > 4) this.tip('pick');
    if (n.wall > 9 && n.tower && g.world.soldiers() < g.world.room() - 4) this.tip('men');
  }
}
