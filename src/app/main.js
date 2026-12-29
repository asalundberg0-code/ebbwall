// Starts the game in the page, runs the only frame loop, and reads test options from the address.
import { earth_kept } from './earth_kept.js';
import { begin } from '../view/budget.js';
import * as V from '../view/stage.js';
import { PlainStage } from '../ui/plain_stage.js';
import { Game, STEP } from './game.js';
import { UI } from '../ui/ui.js';
import { skin } from '../ui/skin.js';
import { Sound } from '../audio/sound.js';
import { pickStore, memoryStore } from './store.js';
import { Saves, Session, loadSettings, DEFAULTS } from './session.js';
import { World } from '../sim/world.js';
import { Armies } from '../sim/armies.js';
import { Bots } from '../sim/bots.js';
import { build } from './samples.js';
import { FIGHT } from '../sim/ranged.js';
import { comeback } from './comeback.js';
import { flashes } from '../view/age_look.js';
import { skin_age } from '../ui/play/skin_age.js';

const Q = new URLSearchParams(location.search),
  test = Q.has('scene') || Q.has('test'),
  canvas = document.getElementById('stage'),
  root = document.getElementById('ui');
async function start() {
  skin();
  skin_age(root);
  const store = test ? memoryStore() : pickStore(),
    saves = new Saves(store),
    settings = test
      ? {
          ...structuredClone(DEFAULTS),
          tips: Q.has('tips'),
          talk: Q.get('talk') || 'silent',
          arrive: Q.has('arrive'),
          sharp: Q.get('sharp') || 'high',
        }
      : await loadSettings(store);
  let stage;
  if (V.Stage && !Q.has('plain')) stage = new V.Stage(canvas);
  else stage = new PlainStage(canvas);
  const sound = new Sound(),
    ui = new UI(root, canvas),
    game = new Game({ stage, sound, ui, saves, settings });
  ui.start(game);
  sound.set_volumes(settings);
  // picture sharpness: Auto gives up a little when frames take too long and takes it back slowly
  let sharp = 1;
  const setSharp = (v) => {
      if (v !== sharp) {
        sharp = v;
        if (v) stage.set_sharp?.(v);
      }
    },
    cool = () => settings.cool && !test;
  ui.onSettings = (k) => {
    if (stage.cam) stage.cam.edge = settings.edge;
    stage.fv?.set({ cam: settings.fightcam, shake: settings.shake });
    flashes.on = settings.flash !== false;
    FIGHT.figures = settings.men;
    if (k === 'sharp' || k === 'cool' || !k) {
      stage.cool = cool();
      setSharp(cool() ? (settings.sharp === 'low' ? 0.55 : 0.72) : { auto: 0, high: 1, low: 0.55 }[settings.sharp]);
    }
  };
  ui.onSettings();
  const back = comeback({ game, ui, store, canvas });
  window.G = {
    game,
    ui,
    stage,
    sound,
    saves,
    times: null,
    saveNow: async () => {
      const ok = await game.saveNow();
      await back.end();
      return ok;
    },
  }; // the app asks for this when it closes
  if (!Q.has('mute')) {
    sound.ready();
    sound.bake();
  } else sound.wake = () => {}; // the first press would open the sound device, which holds the page for up to a second
  if (window.mac && !Q.has('mute')) sound.wake();
  // on the title the castle stands to the right of the words
  const aside = (on) => {
    const c = stage.cam.camera;
    if (!c?.setViewOffset) return;
    on ? c.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.17, 0, innerWidth, innerHeight) : c.clearViewOffset();
  };
  ui.aside = aside;
  addEventListener('resize', () => {
    stage.resize?.();
    aside(game.state === 'title');
  });
  document.addEventListener('visibilitychange', () => {
    sound.hush(document.hidden);
    if (document.hidden) {
      if ((game.state === 'siege' || game.state === 'land') && !game.paused && !test) game.pause();
      game.saveNow();
    }
  });
  addEventListener('pagehide', (e) => {
    game.saveNow();
    if (store.kind === 'browser' && !e.persisted) back.end();
  });
  let last = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop);
    if (stage.cool && now - last < 25) return;
    /* Cool Mac: every second picture */ const raw = (now - last) / 1000,
      dt = Math.min(0.1, Math.max(0, raw));
    last = now;
    const t0 = begin();
    try {
      game.frame(dt);
      ui.frame(dt);
      stage.frame?.(dt);
      sound.tick(dt);
    } catch (e) {
      fault(e);
    }
    G.times?.push([raw * 1000, performance.now() - t0]);
    if (settings.sharp === 'auto' && !stage.cool) stage.pace?.(raw, performance.now() - t0);
    back.frame();
  };
  await earth_kept();
  await game.title();
  const early = Q.get('scene') === 'land' && Q.has('full'); // the way a player comes in: behind the loading picture, with the loop running
  if (early) requestAnimationFrame(loop);
  if (Q.has('scene')) await scene(game, ui, stage);
  else if (!test) await back.back().catch(fault);
  if (!early) requestAnimationFrame(loop);
  G.ready = true;
}
let faults = 0;
function fault(e) {
  console.error(e);
  if (faults++ < 1) window.G?.ui.say('Something went wrong. Your castle is safe. If the screen freezes, close the game and open it again.', true);
}

// ?scene=title|build|seen|siege|after &castle=show|small|wood|<bot> &n=5 &t=40 &cam=x,y,dist,yaw &light=night &free=1 &tab=walls &piece=wall &looks=1 &lost=1
async function scene(g, ui, stage) {
  const what = Q.get('scene');
  if (what === 'title') return;
  if (what === 'land') return land(g, ui, stage);
  const n = +Q.get('n') || 1,
    c = Q.get('castle') || 'show';
  const s = Session.start(1, Q.has('free') ? 'free' : 'twelve', +Q.get('seed') || 7);
  s.siege = n;
  s.freeN = n;
  const w = s.world;
  if (c !== 'none') {
    if ([...Bots.GOOD, ...Bots.CHEAT].includes(c)) {
      const bot = Bots.make(c);
      w.free = true;
      for (let k = 1; k <= Math.min(n, 12); k++) bot.turn(w, Armies.siege(k));
      w.free = s.mode === 'free';
    } else build(w, c);
  }
  g.auto = what !== 'siege';
  g.session = s;
  g.world = w;
  g.enterBuild(true);
  if (Q.has('tab')) ui.hud.choose(Q.get('tab'));
  if (Q.has('looks')) ui.hud.toggleLooks();
  if (Q.has('piece')) {
    const p = [...w.pieces.values()].find((p) => p.kind === Q.get('piece'));
    if (p) {
      stage.cam.jump(p.p, 34);
      ui.select(p.id);
    }
  }
  if (['seen', 'siege', 'after'].includes(what)) g.look();
  if (['siege', 'after'].includes(what)) {
    g.letThemCome();
    const T = what === 'after' ? 1e9 : +Q.get('t') || 0;
    let i = 0;
    while (!g.battle.over && g.battle.t < T && i++ < 60000) {
      g.battle.step();
      const e = g.battle.events.splice(0);
      if (e.length) g.news(e);
    }
    g.auto = true;
    stage.set_light(g.army.night ? 'night' : g.army.rain ? 'rain' : g.army.mist ? 'mist' : 'day', 0);
    if (what === 'after') g.finish(Q.has('lost') ? false : g.battle.over !== 'taken');
  }
  if (Q.has('light')) stage.set_light(Q.get('light'), 0);
  if (Q.has('cam')) {
    const [x, y, d, yaw] = Q.get('cam').split(',').map(Number);
    stage.cam.jump({ x, y }, d);
    if (yaw !== undefined && !Number.isNaN(yaw)) stage.cam.yaw = yaw;
  }
}
// ?scene=land &seed= &t=seconds &tab=homes &place=home &fight=1 &lords=1 &army=1 &full=1 &king=sea &open=1|short: tells the beginning
async function land(g, ui, stage) {
  g.auto = false;
  if (Q.has('full')) {
    await ui.wait('A new land is being made');
    await g.newLand('full1', +Q.get('seed') || 7, {
      full: true,
      kingdom: Q.get('king') || undefined,
      open: Q.has('open'),
      short: Q.get('open') === 'short',
    });
  } else {
    const s = Session.start(1, 'campaign', +Q.get('seed') || 7);
    g.session = s;
    g.world = s.world;
    g.enterLand();
  }
  const k = g.camp,
    c = k.c;
  for (let i = 0, n = (+Q.get('t') || 0) * 20; i < n; i++) {
    c.step();
    if (c.news.length > 40) c.news.splice(0, 30);
  }
  if (Q.has('tab')) ui.hud.choose(Q.get('tab'));
  if (Q.has('place')) ui.hud.showPlace(Q.get('place'));
  if (Q.has('lords')) ui.openLords();
  if (Q.has('map')) ui.toggleMap();
  if (Q.has('cam')) {
    const [x, y, d, yaw] = Q.get('cam').split(',').map(Number);
    stage.cam.jump({ x, y }, d);
    if (yaw) stage.cam.yaw = yaw;
  }
}
start().catch((e) => {
  console.error(e);
  root.innerHTML =
    '<div style="position:absolute;inset:0;display:grid;place-items:center;font-size:20px">The game could not start on this computer.</div>';
});
