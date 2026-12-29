// Everything you see. new Stage(canvas), then call frame(dt) once for every picture. The other names are in docs/ARCHITECTURE.md.
// frame() draws; draw_battle() only moves the battle's people and machines, so call it before frame().
import { Small } from './small.js';
import { spent } from './budget.js';
import { arts_of } from './arts.js';
import * as THREE from 'three';
import { U, mat, lamps, Sprites, DECL, SKY } from './gl.js';
import { paint, leaves, noise } from './tex.js';
import { KitSet, shape, ahead, idx, ROOFS, has_shape, lay } from './kit.js';
import { compose, joints, pier } from './pieces.js';
import { Dress, DRESS_SHAPES } from './dress.js';
import { YARD_SHAPES } from './yards.js';
import { Land } from './land.js';
import { look as looked } from './seen.js';
import { CamRig } from './cam.js';
import { Render } from './render.js';
import { Soldiers } from './soldiers.js';
import { SiegeDraw } from './siege.js';
import { Fx, paintMat, MINE } from './fx.js';
import { March } from './march.js';
import { Piece } from '../sim/piece.js';
import { by } from '../sim/walls.js';
import { Defs } from '../sim/defs.js';
import { People } from './people.js';
import { Rites } from './rites.js';
import { Camps } from './camps.js';
import { Orders } from './marks.js';
import { Names, Towns } from './places.js';
import { Blocks } from './blocks.js';
import { CITY_SHAPES } from './city.js';
import { SURFACES, stat as MADE } from './ages/models_of.js';
import { rows_of } from './ages/pieces_age.js';
import { FIELD, GROWS, grow, idle, year, foodSound, seaward } from './food.js';
import { LORD_LOOK } from '../sim/castles.js';
import { WAR_SHAPES, gateOf, tip, swung } from './war_kit.js';
import { Crew, crane } from './crew.js';
import { SeaView } from './sea_view.js';
import { WaysView } from './ways_view.js';
import { WarFx } from './war_fx.js';
import { SkyView } from './sky_view.js';
import { FightView } from './fight_view.js';
import { tall } from './levels.js';
import { FogView } from './fog_view.js';
import { WeatherView } from './weather_view.js';
import { danger_fire } from './danger_view.js';
import { flag_of, fog_rev } from '../sim/fog.js';
import { siteStep, FORT_SHAPES } from './levels_fort.js';
import { look_level } from '../sim/upgrade.js';
const PV = new THREE.Matrix4();
const NIL = { x: 0, y: 0 },
  COL = (k) => U.uPal.value[idx({ c1: k }).c1],
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
export class Cloths {
  constructor(scene, cap, cast) {
    this.cap = cap;
    const s = new THREE.PlaneGeometry(1, 1, 12, 8).toNonIndexed();
    s.translate(0.5, -0.5, 0);
    const n = s.attributes.position.count,
      g = s;
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    g.setAttribute('mt', new THREE.BufferAttribute(new Float32Array(n).fill(6), 1));
    this.k = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.l = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    g.setAttribute('iK', this.k);
    g.setAttribute('iL', this.l);
    this.me = new THREE.InstancedMesh(g, mat({ CLOTH: 1 }, { side: THREE.DoubleSide }), cap);
    this.me.frustumCulled = false;
    this.me.cast = cast;
    this.me.count = 0;
    scene.add(this.me);
    this.o = new THREE.Object3D();
    this.n = 0;
  }
  put([x, y, z, w, h, ry, hang, seed, shape, sign, c1, c2, base, top]) {
    if (this.n >= this.cap) return;
    const i = this.n++,
      o = this.o;
    o.position.set(x - (hang ? (Math.cos(ry) * w) / 2 : 0), y, z + (hang ? (Math.sin(ry) * w) / 2 : 0));
    o.rotation.set(0, ry, 0);
    o.scale.set(w, h, 1);
    o.updateMatrix();
    this.me.setMatrixAt(i, o.matrix);
    this.k.setXYZW(i, hang, seed, shape, sign);
    this.l.setXYZW(i, c1, c2, base, top - base);
  }
  end() {
    this.me.count = this.n;
    this.me.visible = this.n > 0;
    this.n = 0;
    this.me.instanceMatrix.needsUpdate = this.k.needsUpdate = this.l.needsUpdate = true;
  }
}
const fill = (set, list) => {
  for (const e of list) for (const [k, r] of e) set.add(k, r);
};
const HOUSES = Defs.HOUSE;
const HEAVY = new Set(['p_flow', 'p_cabb', 'p_cart', 'p_logs', 'p_wood']); // these have a plain form for usual height
const SMALL = /^(torch|knob|stick|w_|quoin|p_(barrel|crate|bench|wood|garden|line|scare)|tipsh|prop|pend|spikes|u_(shield|iron|mason|ladder|timber))/,
  MID = /^(m:|curb|butt|pierp|pierf|band|floor|pole|p_|a_|u_(cap|cope|dorm|butt|post|band|tarp|stones|buttc|postc|pcap)|v_tband)/;
const JOINT = new Set(['wall', 'gate', 'tower']);
const pack = (m) => {
  const o = [];
  for (const [k, r] of m) o.push([k, Float32Array.from(r)]);
  return o;
};

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.selScene = new THREE.Scene();
    this.R = new Render(canvas, this.scene, this.selScene);
    this.t = 0;
    this.w = null;
    this.size0 = { w: 1440, h: 900 };
    this.sharp = 1;
    this.cap = 1.5;
    U.uSig.value = ((u) => (u.uMark || u.uSign).value)(paintMat('PROP', '').uniforms);
    this.land = new Land(this.scene);
    this.towns = new Towns();
    this.blocks = new Blocks(this.scene); // painted city districts
    this.wait1 = new Set(); // models of the ages that wait to be made
    const kit = mat({ KIT: 1 }, SURFACES);
    this.solid = new KitSet(this.scene, kit, { cast: 1, order: -1 });
    this.move = new KitSet(this.scene, mat({ KIT: 2 }, SURFACES), { cast: 2, moves: true });
    const gm = kit.make(
      { KIT: 1, GHOST: 1 },
      {
        transparent: true,
        depthWrite: true,
        premultipliedAlpha: true,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      },
    );
    this.ghost = new KitSet(this.scene, gm, { order: 7, room: 50 });
    this.outline = new KitSet(this.selScene, kit.make({ KIT: 1, FLAT: 1 }, { depthTest: false, depthWrite: false, side: THREE.DoubleSide }), {
      room: 50,
    });
    this.cloths = new Cloths(this.scene, 900, 2);
    this.flames = new Sprites(this.scene, 1500, 10);
    this.orders = new Orders(this.scene);
    this.ways = new WaysView(this.scene);
    this.people = new People(this.scene);
    this.rites = new Rites(this.scene, this.people);
    this.crew1 = new Crew(this.rites);
    this.people.hush = (p) => this.rites.hush(p);
    this.names = new Names();
    this.fog = new FogView(this);
    this.R.over = this.names.scene;
    this.march = new March(this.scene);
    this.camps = new Camps(this.scene, this.march);
    this.people.watch.march = this.march;
    this.people.watch.sunk = (x, y, z, top) => this.sunk(x, y, z, top);
    this.c = null;
    this.snow = this.snowTo = 0;
    this.burns = [];
    this.aside = 0;
    const k0 = new Set(this.scene.children);
    this.men = new Soldiers(this.scene);
    this.siege = new SiegeDraw(this.scene);
    this.fx = new Fx(this.scene);
    this.war = new WarFx(this.scene, this.fx);
    this.sea = new SeaView(this.scene);
    this.sea.stage = this;
    this.sky = new SkyView(this); // planes, missiles, satellites
    this.crew = this.scene.children.filter((c) => !k0.has(c));
    const tg = new THREE.PlaneGeometry(0.94, 0.94);
    tg.rotateX(-Math.PI / 2);
    this.tiles = new THREE.InstancedMesh(
      tg,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        uniforms: U,
        transparent: true,
        depthWrite: false,
        vertexShader: 'out vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }',
        fragmentShader:
          DECL +
          'in vec2 u; out vec4 o; void main(){ vec2 q=abs(u-.5); float e=max(q.x,q.y); o=vec4(uGhost.rgb*mix(1.5,.8,uNight),.13+.26*smoothstep(.41,.47,e)); }',
      }),
      4000,
    );
    this.tiles.count = 0;
    this.tiles.visible = false;
    this.tiles.frustumCulled = false;
    this.tiles.renderOrder = 7;
    this.scene.add(this.tiles);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(800, 32, 20),
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: U,
        vertexShader: 'out vec3 d; void main(){ d=position; gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww; }', // behind everything, however high one flies
        fragmentShader:
          DECL +
          SKY +
          'in vec3 d; out vec4 o; void main(){ vec3 q=normalize(d); vec3 c=skyCol(q,1.); c=mix(hazeCol(q),c,smoothstep(-.02,.13,q.y)); o=vec4(c,1.); }',
      }),
    );
    dome.frustumCulled = false;
    dome.renderOrder = 8;
    this.scene.add(dome);
    this.weather = new WeatherView(this);
    this.cam = new CamRig(this, canvas);
    this.orders.cam = this.cam.camera;
    this.fv = new FightView(this);
    this.R.prime(this.cam.camera);
    U.uPaint.value = paint();
    U.uLeaf.value = leaves();
    U.uNa.value = noise();
    this.parts = new Map();
    this.sel = 0;
    this.hide = null;
    this.lift = new Map();
    this.battle = null;
    this.pin = null;
    let d0 = null;
    const at = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    canvas.addEventListener('pointerdown', (e) => {
      d0 = e.button === 0 ? at(e) : null;
    });
    canvas.addEventListener('pointerup', (e) => {
      const p = at(e);
      if (this.battle && d0 && Math.hypot(p.x - d0.x, p.y - d0.y) < 6) this.pin = this.under(p);
      d0 = null;
    });
    this.stat = {};
    this.resize();
  }
  resize() {
    const c = this.canvas,
      w = c.clientWidth || innerWidth,
      h = c.clientHeight || innerHeight;
    this.size0 = { w, h };
    this.R.size(w, h, Math.min(devicePixelRatio || 1, this.cap) * (this.sharp < 0.6 ? 0.8 : 1), this.sharp < 0.6 ? this.sharp / 0.8 : this.sharp);
    const k = this.cam.camera;
    k.aspect = w / h;
    k.updateProjectionMatrix();
  }
  // 1 = full, .55 = soft and quick. The size of the screen's own dots counts too, up to cap
  set_sharp(v) {
    this.sharp = clamp(v, 0.4, 1);
    this.resize();
  }
  // looks after itself (R.busy: the card was still at work on the last picture when this one began): raw = seconds since the last picture, js = how much of it (ms) was script. Gives up a little sharpness when pictures come late, takes it back bit by bit, and stops trying what did not work
  pace(raw, js) {
    const a = (this.auto ??= { k: 1, s: 0, n: 0, j: 0, calm: 0, wait: 5, up: 0 });
    if (this.sharp !== a.k) this.set_sharp(a.k);
    if (raw > 0.1 || (this.painted === undefined && this.coming)) return;
    a.s += raw * 1000;
    a.j += js;
    if (this.R.busy()) a.b = (a.b || 0) + 1;
    if (++a.n < 45) return;
    const ms = a.s / a.n,
      j = a.j / a.n,
      late = (a.b || 0) / a.n;
    a.s = a.j = a.n = a.b = 0;
    if (a.up > 0) a.up--;
    if (ms > 18.4 && j < 12) {
      if (a.up > 0) a.wait = Math.min(120, a.wait * 2);
      a.up = a.calm = 0;
      a.k = Math.max(0.6, a.k - clamp((ms - 16.7) * 0.012, 0.04, 0.12));
    } else if (late > 0.5 && j < 12 && a.k > 0.6) {
      /* the card is only just ready in time: a little less, before a picture comes late */ if (a.up > 0) a.wait = Math.min(120, a.wait * 2);
      a.up = a.calm = 0;
      a.k = Math.max(0.6, a.k - 0.03);
    } else if (ms < 17.4 && late < 0.1 && a.k < 1 && ++a.calm >= a.wait) {
      a.calm = 0;
      a.up = 4;
      a.k = Math.min(1, a.k + 0.05);
    }
    this.set_sharp(a.k);
  }
  set_light(name, sec = 0) {
    this.hourly = 0;
    this.R.setLight(name, sec);
    this.season(1.5, 'clear', 1);
  }
  // your age, 1..7: colour, haze and brush of the whole picture change over so many seconds (age_look.js), from `at` outwards
  set_age(n, sec = 0, at = null) {
    this.R.set_age(n, sec, at);
  }
  // hour 0..24, season 0..4 (1.5 = the middle of summer; a whole number counts as its middle), weather clear | rain | mist | snow, or one of sky.js
  set_hour(h, season = 1, weather = 'clear') {
    if (this.c) season = this.seasonOf(this.c);
    else if (Number.isInteger(season)) season += 0.5;
    this.hourly = 1;
    weather = this.weather.look(weather); // the sky of the land you look at
    this.R.setHour(h, season, weather);
    this.season(season, weather, this.cold1 !== this.w);
    this.cold1 = this.w;
  }
  seasonOf(c) {
    const n = typeof c.season === 'number' ? c.season : Math.max(0, ['spring', 'summer', 'autumn', 'winter'].indexOf(c.season));
    const f = ((((c.day || 0) % 3) + (c.hour || 0) / 24) / 3) % 1;
    return n + ((c.day || 0) < 3 ? 0.22 + f * 0.78 : f);
  } // the first spring starts green, later ones thaw
  season(S, weather, now) {
    const u = U,
      g = u.uCrop.value;
    u.uAut.value = ss(1.85, 2.35, S) * (1 - ss(2.85, 3.1, S));
    u.uBare.value = S > 2 ? ss(2.72, 3.1, S) : S < 0.4 ? 1 - ss(0, 0.2, S) : 0;
    u.uSpring.value = ss(0.08, 0.4, S) * (1 - ss(0.95, 1.35, S));
    g.set(
      S < 2 ? 0.1 + 0.75 * ss(0.15, 1.6, S) + 0.15 * ss(1.6, 2, S) : S < 3 ? 1 - 0.86 * ss(2.5, 2.62, S) : 0.08,
      S < 3 ? ss(1.5, 2.05, S) : 0.6,
      S > 2 ? ss(2.5, 2.68, S) * (1 - ss(2.93, 3.03, S)) : 0,
      u.uNight.value,
    );
    this.snowTo = weather === 'snow' || weather === 'blizzard' ? 1 : S >= 3 ? 0.78 * ss(3, 3.12, S) : S < 0.14 ? 0.5 * (1 - ss(0, 0.14, S)) : 0;
    if (now) {
      this.snow = this.snowTo;
      u.uSnow.value = this.snow;
    }
  }

  // ---- the world
  show_world(w) {
    for (const _ of this.showing_world(w));
  }
  *showing_world(w) {
    if (this.c && this.c.land !== w) this.leave();
    this.w = w;
    this.big = w.layout === 'land';
    this.cam.land(w.HALF);
    this.parts.clear();
    this.jparts = new Map();
    this.dparts = new Map();
    this.dress = new Dress();
    this.burns = [];
    this.lift.clear();
    this.hide = null;
    this.select(0);
    this.lit1 = this.puffs = null;
    this.rings?.clear();
    this._w?.clear();
    this.fx.clear?.();
    yield* this.land.showing(w);
    this.towns.clear();
    this.blocks.clear();
    if (!this.c) {
      this.names.clear();
      U.uMap.value = U.uL.value.w = 0;
    }
    this.rev = this.grev = -1;
    this.clear_ghost();
    this.lkOf = null;
    this.run1 = this.dput = null;
    this.torWas = null;
    this.grev = w.ground_rev;
    if (this.land.update()) this.R.stale = true;
    this.rev = w.rev;
    yield* this.pieces(true);
    this.cam.fy = Math.max(0, w.height(this.cam.focus));
  }
  // What was built, torn down, opened or grown is seen at once. Everything else (health, colours, the plants of the year) is looked through a little in each picture: pieces_on().
  // all = nothing is left for later
  update_world(all) {
    const w = this.w;
    if (!w) return;
    const t0 = performance.now();
    if (this.grev !== w.ground_rev || this.land.treeN !== w.trees.length || this.land.treeR !== w.tree_rev) {
      this.grev = w.ground_rev;
      if (this.land.update()) this.R.stale = true;
    }
    if (this.rev !== w.rev) {
      this.rev = w.rev;
      for (const _ of this.pieces(all));
    } else if (all) this.pieces_on(1e9);
    this.stat.rebuild = performance.now() - t0;
  }
  // does a house stand against the next one? 1 left, 2 right, 3 both
  row(q) {
    return q.sub === 'house' ? rows_of(this.w).get(q.id) || 0 : 0;
  }
  // rulers in bronze stand by the keep, in a village by its well: ids of kings and whether each is one of here
  statues(q) {
    if (q.kind !== 'keep' && q.sub !== 'well') return null;
    const pl = this.c?.places?.get(q.place),
      l = pl?.statues;
    if (!l?.length || (q.sub === 'well' && pl.kind !== 'village' && pl.kind !== 'site')) return null;
    return l;
  }
  info(q, w) {
    const st = this.steps.get(q.id),
      gate = q.sub === 'oil' ? gateOf(q, w) : null;
    return {
      wide: q.kind === 'gate' ? this.leaf?.get(q.id) || 0 : 0,
      gate,
      gateY: gate && w.height(gate.p),
      torch: q.kind === 'wall' && q.w > 2 ? (st ? 2 : 1) : 0,
      cloth: q.kind === 'wall' && q.id % 3 === 0,
      stairs: st,
      statues: this.statues(q),
      row: this.row(q),
      reach: this.reach(q, w),
      pr: q.kind === 'gate' || q.kind === 'keep' ? 3 : q.kind === 'tower' ? 2 : q.id % 2,
    };
  }
  reach(q, w) {
    if (q.kind !== 'gate' || q.sub !== 'bridge') return 0;
    if (!w.bridge_tiles(q).length) return 2.4;
    const f = q.f();
    for (let s = q.d / 2 + 0.5; s < q.d / 2 + 6; s += 0.25) {
      const g = w.ground_at({ x: q.p.x + f.x * s, y: q.p.y + f.y * s });
      if (g === 5) {
        let e = s;
        while (e < q.d / 2 + 6 && w.ground_at({ x: q.p.x + f.x * e, y: q.p.y + f.y * e }) === 5) e += 0.25;
        return clamp(e - q.d / 2 + 0.5, 2.4, 5.5);
      }
    }
    return 3;
  }
  // the look of a piece: its place's stone and roofs, its owner's cloth
  look_of(q) {
    const w = this.w;
    if (!q.place || !w.places) return w.look_of(q);
    const k = q.place;
    let l = this.looks.get(k);
    if (!l) {
      const pl = w.places.get(k),
        o = pl?.owner,
        own = o === 'you' ? w.places.get('home')?.look : w.places.get(o)?.look || LORD_LOOK[o];
      l = {
        base: { ...(this.towns.looks.has(k) ? { ...pl?.look, ...this.towns.looks.get(k) } : pl?.look || w.look), region: pl?.region, folk: k !== 'home' },
        over: own ? { c1: own.c1, c2: own.c2, sign: own.sign, banner: own.banner } : o === '' ? { c1: 'sand', c2: 'white', sign: 'key' } : {},
      };
      this.looks.set(k, l);
    }
    return { ...l.base, ...q.look, ...l.over };
  }
  roofs(q, l) {
    return (
      {
        honey: ['clay', 'plum', 'moss'],
        grey: ['moss', 'slate', 'straw'],
        white: ['slate', 'copper', 'clay'],
        red: ['clay', 'plum', 'straw'],
        dark: ['slate', 'plum', 'moss'],
      }[l.stone] || ['clay']
    )
      .concat(l.roof)
      .map((k) => 8 + Math.max(0, ROOFS.indexOf(k)));
  }
  // the looks of the places, as text: which of them are not as they were?
  colours() {
    const w = this.w,
      old = this.lkOf,
      now = (this.lkOf = new Map([['', JSON.stringify(w.look)]])),
      home = JSON.stringify(w.places?.get('home')?.look || ''),
      ch = new Set();
    MINE.look = w.places?.get('home')?.look || null; // a single castle without a land keeps its own
    for (const p of w.places?.values() || []) now.set(p.id, p.owner + JSON.stringify(p.look || '') + (p.owner === 'you' ? home : ''));
    for (const [k, v] of now) if (old?.get(k) !== v) ch.add(k);
    if (ch.size) this.looks = new Map();
    return ch;
  }
  // slices only for the loading picture, see showing()
  *pieces(all) {
    const w = this.w,
      P = this.parts,
      list = [...w.pieces.values()],
      farms = [],
      stairs = w.stairs();
    this.looks ??= new Map();
    if (this.stairsOf !== stairs) {
      this.stairsOf = stairs;
      this.steps = new Map();
      for (const s of stairs) if (s.kind === 'stairs') this.steps.set(s.id, s);
    }
    year.c = this.c;
    if (all || !this.lkOf) this.painted1 = this.colours();
    let moved = false,
      n = 0;
    this.wallsCh = !!all;
    for (const q of list) {
      if (all && ++n % 40 === 0) yield;
      const o = P.get(q.id);
      if (q.sub === 'farm' || q.sub === 'hopfield') farms.push(q);
      if (!o || o.q !== q || o.dead !== q.dead || o.level !== q.level || o.open !== q.open || o.raised !== q.raised)
        moved = this.piece(q, null) || moved;
    }
    for (const [id, o] of P)
      if (w.pieces.get(id) !== o.q) {
        if (JOINT.has(o.q.kind)) this.wallsCh = true;
        P.delete(id);
        moved = true;
      }
    if (this.wallsCh) moved = this.piers(list) || moved;
    this.wallsCh = false;
    this.farms = farms;
    if (all) {
      yield;
      this.till();
      yield;
    }
    this.land.yards(list);
    if (this.land.slow)
      while (this.land.work) {
        this.land.wear_on(4);
        yield;
      }
    if (moved) yield* this.refilling(true);
    if (all) yield;
    if (this.sel && (moved || !P.has(this.sel))) this.select(this.sel);
    // the rest later. While one look through is still running, the next one waits for it
    if (this.run1) this.run2 = true;
    else this.run1 = this.look_through();
    if (all) this.pieces_on(1e9);
  }
  // the fields follow in the picture after the pieces
  till() {
    if (!this.farms) return;
    this.land.fields(
      this.farms.map((q) => ({ p: q.p, w: q.w - 0.5, d: q.d - 0.5, angle: q.angle, dead: q.dead, crop: q.sub === 'farm' ? q.id % 4 : 4 })),
    );
    this.farms = null;
  }
  pieces_on(ms) {
    const t = performance.now();
    while (this.run1 && performance.now() - t < ms)
      if (this.run1.next().done) {
        this.run1 = this.run2 ? this.look_through() : null;
        this.run2 = false;
      }
  }
  *look_through() {
    const w = this.w,
      P = this.parts,
      list = [...w.pieces.values()];
    const ch = this.painted1 || this.colours();
    this.painted1 = null;
    yield;
    if (this.c && grow(this.seasonOf(this.c)))
      for (const q of list)
        if (GROWS.has(q.sub)) {
          const o = P.get(q.id);
          if (o) o.st = -1;
        } // the plants of the new part of the year
    let moved = false,
      n = 0;
    this.wallsCh = false;
    for (const q of list) {
      if (this.w !== w) return;
      if (w.pieces.get(q.id) !== q) continue;
      const made = MADE.made;
      if (this.piece(q, ch)) {
        moved = true;
        n += MADE.made > made ? 96 : 24; // a new model is work enough for one picture
      }
      if (++n >= 96) {
        n = 0;
        yield;
      }
    }
    const walls = this.wallsCh || [...ch].some((k) => list.some((q) => JOINT.has(q.kind) && (q.place || '') === k));
    if (walls) moved = this.piers([...w.pieces.values()]) || moved;
    if (moved) {
      yield;
      this.refill(true);
      if (this.sel) this.select(this.sel);
    }
  }
  // one piece made anew, if it is not as it was drawn. ch = the places whose colours changed. True when it was
  piece(q, ch) {
    const w = this.w,
      P = this.parts,
      st = this.steps.has(q.id) ? 1 : 0,
      hp = q.dead ? 0 : Math.ceil((12 * q.hp) / Math.max(q.hp_max, 0.001)),
      o = P.get(q.id);
    if (q.kind === 'gate' && q.sub === 'bridge' && !q.dead) {
      if (!this.lift.has(q.id)) this.lift.set(q.id, q.raised ? 1 : 0);
    }
    if (
      o &&
      o.q === q &&
      o.hp === hp &&
      q.sub !== 'oil' &&
      q.sub !== 'ditch' &&
      o.dead === q.dead &&
      o.open === q.open &&
      o.raised === q.raised &&
      o.level === q.level &&
      o.era === q.era &&
      o.row === this.row(q) &&
      o.sta === (this.statues(q)?.length || 0) &&
      o.wk === siteStep(q, look_level) &&
      o.ar === arts_of(q) &&
      o.st === st &&
      !ch?.has(q.place || '') &&
      (q.sub !== 'bridge' || o.gr === this.grev) &&
      (this.big || o.sig === q.sig())
    )
      return false;
    if (o && !o.dead && (q.dead || hp < o.hp) && this.c && q.kind === 'house' && !this.battle)
      this.burn(q.p, q.dead ? 70 : 35, FIELD.has(q.sub) ? 2.6 : 1.3);
    const l = this.look_of(q),
      i = this.info(q, w);
    i.lift = this.lift.get(q.id);
    i.turn = seaward(q, w);
    if (q.place) i.roofs = this.roofs(q, l);
    const n = compose(q, l, w.height(q.p), i);
    n.rows = pack(n.out);
    if (this.big && w.places?.get(q.place)?.kind === 'ruin' && !w.places.get(q.place).owner) n.torches = n.cloths = n.smoke = [];
    Object.assign(n, {
      q,
      hp,
      dead: q.dead,
      open: q.open,
      raised: q.raised,
      level: q.level,
      era: q.era,
      sta: this.statues(q)?.length || 0,
      row: this.row(q),
      wk: siteStep(q, look_level),
      ar: arts_of(q),
      st,
      gr: this.grev,
      sig: this.big ? '' : q.sig(),
      sq: this.square(q.p),
    });
    if (o && (o.level < q.level || (o.era || 0) < (q.era || 0)) && !o.dead && !q.dead)
      (this.puffs ??= []).push({ x: q.p.x, y: w.height(q.p), z: q.p.y, w: q.w, d: q.d, h: tall(q), a: q.angle, t: this.t });
    P.set(q.id, n);
    if (JOINT.has(q.kind) && (!o || o.q !== q || o.hp !== hp || o.dead !== q.dead)) this.wallsCh = true;
    return true;
  }
  // the drawn parts of one piece of a town that is not on the land yet, and of the posts of its walls (places.js: Towns)
  town_part(q) {
    const w = this.w,
      l = this.look_of(q),
      i = this.info(q, w);
    if (q.place) i.roofs = this.roofs(q, l);
    const n = compose(q, l, q.base ?? w.height(q.p), i); // base: what stands on the sea
    n.rows = pack(n.out);
    return { rows: n.rows, torches: [], cloths: n.cloths, glow: [], smoke: n.smoke, sails: n.sails, sq: this.square(q.p) };
  }
  *town_posts(list) {
    for (const j of joints(list)) {
      const m = pier(j, (q) => this.look_of(q), this.w.height({ x: j.x, y: j.z }));
      if (m) yield { rows: pack(m), torches: [], cloths: [], glow: [], smoke: [], sails: [], sq: this.square({ x: j.x, y: j.z }) };
    }
  }
  // the posts where walls meet
  piers(list) {
    const w = this.w,
      J = this.jparts,
      seen = new Set();
    let moved = false;
    for (const j of joints(list)) {
      const id = 'j' + Math.round(j.x * 20) + ',' + Math.round(j.z * 20),
        key = j.w
          .map(
            (v) =>
              v.q.id +
              ':' +
              v.q.h +
              v.q.mat +
              v.q.top +
              v.q.level +
              v.q.dead +
              v.a.toFixed(2) +
              Math.ceil((12 * v.q.hp) / Math.max(v.q.hp_max, 0.001)) +
              JSON.stringify(v.q.look) +
              this.lkOf.get(v.q.place || ''),
          )
          .join('/');
      seen.add(id);
      const o = J.get(id);
      if (o && o.key === key) continue;
      const m = pier(j, (q) => this.look_of(q), w.height({ x: j.x, y: j.z }));
      J.set(id, {
        key,
        rows: m ? pack(m) : [],
        torches: [],
        cloths: [],
        glow: [],
        smoke: [],
        sails: [],
        sq: this.square({ x: j.x, y: j.z }),
        ids: j.w.map((v) => v.q.id),
      });
      moved = true;
    }
    for (const id of [...J.keys()])
      if (!seen.has(id)) {
        J.delete(id);
        moved = true;
      }
    return moved;
  }
  // what lies about between the houses (dress.js), one bundle for each square of the land. Made anew after a building, a little in each picture
  dressing(ms) {
    const D = this.dress,
      La = this.land;
    if (La.work || !La.wr) return;
    if (this.run1 && !this.warmth) return;
    /* a felled tree alone can wait up to 20 seconds */ const dk = La.yardKey + this.w.tree_rev;
    if ((!this.battle || !D.key) && dk !== D.key && (!D.key || La.yardKey !== this.dyard || this.t - this.dtime > 20)) {
      this.dyard = La.yardKey;
      this.dtime = this.t;
      D.plan(this.w, La.wr, dk);
    }
    if (this.dput) {
      const t = performance.now();
      while (performance.now() - t < ms)
        if (this.dput.next().done) {
          this.dput = null;
          break;
        }
      return;
    }
    if (D.work(ms)) this.dput = this.lay_out(D.list);
    if (this.dput && this.warmth) for (; this.dput;) this.dput = this.dput.next().done ? null : this.dput;
  }
  *lay_out(list) {
    const w = this.w,
      B = new Map();
    let n = 0;
    for (const q of list) {
      if (++n % 300 === 0) yield;
      const s = this.square(q),
        y = q.h ?? w.height(q),
        st = q.st || [0, 5, 11, 16, 19];
      let m = B.get(s);
      if (!m) B.set(s, (m = new Map()));
      let r = m.get(q.k);
      if (!r) m.set(q.k, (r = []));
      const f = (q.x * 7.13 + q.y * 3.71) % 1;
      r.push(q.x, y, q.y, q.a, q.s, q.s, q.s, 0, st[0], st[1], st[2], 0, q.x, q.y, y, 1.2, 0, Math.abs(f), st[3], st[4]);
    }
    const out = new Map(),
      was = this.dparts;
    let any = B.size !== was.size;
    for (const [s, m] of B) {
      if (++n % 6 === 0) yield;
      const rows = pack(m),
        o = was.get('d' + s);
      // a square where nothing changed keeps its rows
      const same =
        o &&
        o.rows.length === rows.length &&
        o.rows.every(([k, r], i) => k === rows[i][0] && r.length === rows[i][1].length && r.every((v, e) => v === rows[i][1][e]));
      if (!same) any = true;
      out.set('d' + s, same ? o : { rows, torches: [], cloths: [], glow: [], smoke: [], sails: [], sq: s });
    }
    if (this.w !== w || !any) return;
    yield;
    this.dparts = out;
    this.refill(false);
  }
  square(p) {
    const L = this.land,
      K = L.K,
      c = (v) => clamp(((v + L.HF) / 31) | 0, 0, K - 1);
    return c(p.y) * K + c(p.x);
  }
  // hand the drawn parts of all squares in sight to the graphics card: near ones whole, far ones without their small things
  // a model of the ages at this distance. While the game runs, one that is not made yet waits its turn (models_on) and its far form stands in
  model_at(k, l) {
    const n = l ? k + '~' + l : k;
    if (l > 1 || has_shape(n) || !this.painted) return n;
    this.wait1.add(n);
    return k + '~2';
  }
  models_on(ms) {
    if (!this.wait1.size) return;
    const t = performance.now();
    for (const k of this.wait1) {
      lay(k);
      if (!k.includes('~')) lay(k + '~1');
      this.wait1.delete(k);
      if (performance.now() - t > ms) break;
    }
    if (!this.wait1.size || (this.t2 = (this.t2 || 0) + 1) % 12 === 0) this.refill(false);
  }
  refill(all) {
    for (const _ of this.refilling(all));
  }
  // in slices only behind the loading picture: new shapes are made here
  *refilling(all) {
    let nth = 0;
    const S = this.solid,
      h = this.hide,
      tor = [],
      sq = this.land.squares,
      big = this.big;
    S.begin();
    this.glows = [];
    this.smokes = [];
    this.sails = [];
    for (const m of [this.parts, this.jparts, this.dparts, this.towns.parts, this.blocks.parts])
      for (const [id, c] of m) {
        if (h && (h.has(id) || (c.ids && c.ids.every((i) => h.has(i))))) continue;
        if (this.land.slow && ++nth % 6 === 0) yield;
        if (all) for (const t of c.torches) tor.push(t);
        const l = big ? sq[c.sq].now : 0;
        if (l < 0 || (l && c.near)) continue;
        const f = l * 2 + (this.land.hi ? 1 : 0),
          to = (c.rows.fine ??= []);
        // which shape each row goes to at this distance is worked out once
        let L = to[f];
        if (!L) {
          let late = false;
          L = c.rows
            .filter(([k]) => !(l && ((m === this.dparts && k[0] === 'K') || SMALL.test(k) || (l > 1 && MID.test(k)))))
            .map(([k, r]) => [
              S.pool(k[0] === 'K' ? ((n) => ((late ||= this.wait1.has(l ? k + '~' + l : k)), n))(this.model_at(k, l)) : k.startsWith('p_') ? (this.land.hi && HEAVY.has(k) ? k + '~2' : k) : l && !k.includes('shaft') ? k + '~' + l : k),
              r,
            ]);
          if (!late) to[f] = L;
        }
        for (const [p, r] of L)
          S.put(p, r);
        if (l < 2) for (const v of c.cloths) this.cloths.put(v);
        for (const g of c.glow) this.glows.push(g);
        if (l < 1) for (const g of c.smoke) this.smokes.push(g);
        for (const g of c.sails) if (!g.turn || l < 2) this.sails.push(g);
      }
    S.end();
    this.cloths.end();
    this.blocks.show(this);
    if (all) {
      // what stands in the light of torches, by square, and a number for all of it
      const occ = new Map();
      let sum = tor.length;
      for (const q of this.w.pieces.values()) {
        if (q.dead || q.kind === 'trap' || FIELD.has(q.sub) || (h && h.has(q.id))) continue;
        const k = Math.floor(q.p.x / 24) * 4096 + Math.floor(q.p.y / 24),
          l = occ.get(k);
        l ? l.push(q) : occ.set(k, [q]);
        sum =
          (Math.imul(sum, 31) + q.id * 13 + Math.round(q.h * 20) + Math.round(q.w * 70) + Math.round(q.p.x * 9) + Math.round((q.angle || 0) * 50)) |
          0;
      }
      const T = this.torWas;
      if (!T || T.sum !== sum || T.l.some((t, i) => t !== tor[i])) {
        this.torWas = { sum, l: tor };
        this.occ = occ;
        this.R.eyeAt = this.cam.focus;
        this.R.setTorches(
          tor,
          (l, o, at, n) => this.block(l, o, at, n),
          (l) => this.shades(l),
        );
      }
      this.takenAt = null;
      this.land.gx = 1e9;
    }
    this.R.stale = true;
  }
  // tiles near the eye where no grass grows
  floors() {
    const f = this.cam.focus;
    if (this.takenAt && Math.hypot(f.x - this.takenAt.x, f.y - this.takenAt.y) < 9) return this.taken;
    this.takenAt = { x: f.x, y: f.y };
    const s = (this.taken = new Set()),
      w = this.w,
      N = w.N,
      HF = N / 2;
    for (const q of w.pieces.values()) {
      if (Math.abs(q.p.x - f.x) > 48 || Math.abs(q.p.y - f.y) > 48) continue;
      for (const t of q.tiles()) s.add(t);
      if (q.kind === 'gate') {
        const f = q.f(),
          r = q.side(),
          L = q.sub === 'bridge' ? this.reach(q, w) + 0.6 : 1.2;
        for (let d = q.d / 2; d < q.d / 2 + L; d += 0.5)
          for (let k = -1; k <= 1; k += 0.5) {
            const x = Math.floor(q.p.x + f.x * d + r.x * k + HF),
              y = Math.floor(q.p.y + f.y * d + r.y * k + HF);
            if (x >= 0 && y >= 0 && x < N && y < N) s.add(y * N + x);
          }
      }
    }
    return s;
  }
  // how fine each square of the land is drawn, or -1 when it is out of the picture
  sight() {
    const cam = this.cam.camera,
      c = cam.position,
      k = (this._k ??= {}),
      hi = this.big && this.cam.dist > (this.land.hi ? 45 : 49);
    if (hi !== !!this.land.hi) {
      this.land.hi = hi;
      this.land.view = null;
    }
    if (
      this.land.view !== null &&
      !this.land.redo &&
      k.f === this.force &&
      Math.abs(k.x - c.x) + Math.abs(k.y - c.y) + Math.abs(k.z - c.z) < 1.2 &&
      Math.abs(k.w - this.cam.yaw) < 0.02 &&
      Math.abs(k.p - this.cam.pitch) < 0.02
    )
      return;
    k.f = this.force;
    k.p = this.cam.pitch;
    k.x = c.x;
    k.y = c.y;
    k.z = c.z;
    k.w = this.cam.yaw;
    let changed;
    if (this.force !== undefined) changed = this.land.look(() => this.force);
    else if (!this.big) changed = this.land.look(() => 0);
    else {
      const F = (this._F ??= new THREE.Frustum()),
        B = (this._B ??= new THREE.Box3()),
        m = (this._M ??= new THREE.Matrix4());
      F.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse.copy(cam.matrixWorld).invert()));
      changed = this.land.look((s) => {
        const r = s.wide ? 40 : 25;
        B.min.set(s.x - r, -3, s.z - r);
        B.max.set(s.x + r, Math.max(s.wide ? 24 : 26, (s.top || 0) + 10), s.z + r);
        if (!F.intersectsBox(B)) return -1;
        const d = Math.hypot(c.x - s.x, c.y - 4, c.z - s.z) - 18;
        s.dq = d;
        return d < 74 ? 0 : d < 140 ? 1 : 2;
      });
    }
    if (changed && this.big && this.parts.size) this.refill(false);
  }
  // is this place sunk out of the way just now? The same sum as cutAt in gl.js
  sunk(x, y, z, top) {
    const u = U.uCutK.value;
    if (u < 0.05) return 0;
    const c = this.cam.camera.position,
      f = U.uFocus.value,
      vx = c.x - f.x,
      vz = c.z - f.z,
      L = Math.max(Math.hypot(vx, vz), 0.1),
      dx = vx / L,
      dz = vz / L,
      rx = x - f.x,
      rz = z - f.z,
      al = rx * dx + rz * dz,
      lat = Math.abs(-rx * dz + rz * dx),
      ln = f.y + (Math.max(al - 1.5, 0) * (c.y - f.y)) / L;
    return u * ss(1.7, 3.1, al) * (1 - ss(L + 2.5, L + 4.5, al)) * (1 - ss(3.1, 4.7 + L * 0.06, lat)) * ss(ln - 0.2, ln + 0.6, y + top);
  }
  // what stands within reach of a torch
  round(l) {
    const out = [],
      a = Math.floor(l.x / 24),
      b = Math.floor(l.z / 24);
    for (let i = a - 1; i <= a + 1; i++)
      for (let j = b - 1; j <= b + 1; j++)
        for (const q of this.occ.get(i * 4096 + j) || []) if (Math.hypot(q.p.x - l.x, q.p.y - l.z) < 8 + Math.max(q.w, q.d) * 0.72) out.push(q);
    return out;
  }
  // a number for everything that can stand in the light of a torch
  shades(l) {
    let n = 7;
    for (const q of this.round(l))
      n = (Math.imul(n, 31) + q.id * 13 + Math.round(q.h * 20) + Math.round(q.w * 10) * 7 + Math.round((q.angle || 0) * 50)) | 0;
    return n;
  }
  // how far a torch's light gets in each direction before something tall stops it
  block(l, out, at, n) {
    const near = this.round(l),
      w = this.w;
    for (let a = 0; a < n; a++) {
      const an = ((a + 0.5) / n - 0.5) * 2 * Math.PI,
        dx = -Math.sin(an),
        dz = -Math.cos(an);
      let D = 99,
        Y = -9;
      for (const q of near) {
        const top = w.height(q.p) + q.h + (q.kind === 'wall' || q.kind === 'tower' ? 0.35 : 0.2);
        if (top < l.y - 0.4) continue;
        const x = l.x - q.p.x,
          z = l.z - q.p.y;
        let t;
        if (q.is_round()) {
          const b = x * dx + z * dz,
            r = q.w / 2 - 0.18,
            c = x * x + z * z - r * r,
            s = b * b - c;
          if (s < 0) continue;
          t = -b - Math.sqrt(s);
          if (c < 0) continue;
        } else {
          const c = Math.cos(q.angle),
            s = Math.sin(q.angle),
            u = x * c - z * s,
            v = x * s + z * c,
            du = dx * c - dz * s,
            dv = dx * s + dz * c,
            hu = q.w / 2 - (q.kind === 'wall' ? -0.02 : 0.12),
            hv = q.d / 2 - 0.02;
          const t1 = (-hu - u) / du,
            t2 = (hu - u) / du,
            t3 = (-hv - v) / dv,
            t4 = (hv - v) / dv,
            a0 = Math.max(Math.min(t1, t2), Math.min(t3, t4)),
            a1 = Math.min(Math.max(t1, t2), Math.max(t3, t4));
          if (a1 < 0 || a0 > a1) continue;
          t = a0;
        }
        if (t < 0.03) continue;
        if (t < D) {
          D = t;
          Y = top;
        }
      }
      out[at + a * 4] = D;
      out[at + a * 4 + 1] = Y;
    }
  }

  // ---- building help
  set_ghost(pv, ok) {
    const w = this.w;
    if (!w) return;
    const g = U.uGhost.value;
    ok ? g.set(0.42, 1.0, 0.5, 1) : g.set(1.35, 0.2, 0.12, 1);
    const S = this.ghost;
    S.begin();
    const L = pv.pieces || [];
    for (const q of L) {
      const c = compose(q, this.look_of(q), w.height(q.p), {
        ...(q.sub === 'oil' ? this.info(q, w) : {}),
        reach: this.reach(q, w),
        turn: seaward(q, w),
      });
      for (const [k, r] of c.out) S.add(k, r);
    }
    if (L.length)
      for (const j of joints(L)) {
        const m = pier(j, (q) => this.look_of(q), w.height({ x: j.x, y: j.z }));
        if (m) for (const [k, r] of m) S.add(k, r);
      }
    S.end();
    const T = pv.tiles || [],
      o = (this._o ??= new THREE.Matrix4()),
      N = w.N,
      HF = N / 2;
    let n = 0;
    for (const t of T) {
      if (n >= 4000) break;
      const x = (t % N) - HF + 0.5,
        y = ((t / N) | 0) - HF + 0.5;
      o.makeTranslation(x, w.height({ x, y }) + 0.1, y);
      this.tiles.setMatrixAt(n++, o);
    }
    this.tiles.count = n;
    this.tiles.visible = n > 0;
    if (n) this.tiles.instanceMatrix.needsUpdate = true;
    const c = pv.cmd;
    if (c?.do === 'paint') U.uBrush.value.set(c.to.x, c.to.y, c.r || 1.5, 1);
    else U.uBrush.value.z = 0;
    const gone = ok && pv.gone?.length ? pv.gone : null,
      k = gone ? gone.join() : '';
    if (k !== (this.hideK || '')) {
      this.hideK = k;
      this.hide = gone ? new Set(gone) : null;
      this.refill(true);
    }
  }
  clear_ghost() {
    this.ghost.begin();
    this.ghost.end();
    this.tiles.visible = false;
    U.uBrush.value.z = 0;
    if (this.hide) {
      this.hide = null;
      this.hideK = '';
      if (this.w) this.refill(true);
    }
  }
  select(id) {
    this.sel = id || 0;
    const S = this.outline,
      c = this.parts.get(this.sel);
    S.begin();
    if (c) for (const [k, r] of c.rows) S.add(k, r);
    else this.sel = 0;
    S.end();
    this.R.selOn = this.sel ? 1 : 0;
  }

  // ---- the battle
  start_battle(b) {
    this.fv.start(b);
    this.battle = b;
    this.marked = null;
    this.pin = null;
    for (const c of this.crew) c.visible = true;
    this.select(0);
    this.clear_ghost();
    if (b.sea) this.sea.start(b, this);
    else {
      this.men.start(b);
      this.siege.start(b);
      this.fx.start(b);
      this.war.start(b, this);
    }
    this.update_world(true);
  }
  // b.off = where the fight lies on the land; everything in b is local to it
  draw_battle(b, mix, dt) {
    if (this.battle !== b) this.start_battle(b);
    if (this.fv.held(b)) return;
    this.mix = mix;
    if (b.off && this.w.sync && b.w !== this.w) this.w.sync(b.w || b.world);
    if (b.sea) {
      for (const e of b.events) this.sea.event(e);
      this.sea.choose(this.hover()?.group ?? this.pin?.group ?? null);
      this.sea.draw(b, mix, dt);
    } else {
      for (const e of b.events) {
        this.fx.event(e);
        this.war.event(e);
      }
      this.men.draw(b, mix, dt);
      this.point(b);
      this.siege.draw(b, mix, dt);
      this.war.draw(b, dt, mix);
      this.fx.draw(b, mix, dt);
    }
    this.fv.draw(b, dt);
    this.shake = true;
    if (this.w && (this.rev !== this.w.rev || this.grev !== this.w.ground_rev)) this.update_world();
  }
  // what the pointer is on in a siege: an engine, a group of theirs, or a piece of the castle. A click keeps it marked, a click on nothing lets go
  under(s) {
    const b = this.battle,
      O = b?.off || NIL,
      w = b?.off ? b.w || b.world || this.w : this.w;
    if (!s) return null;
    if (!b) return this.c ? this.over(s) : null;
    const k = this.size0.h / (2 * Math.tan((this.cam.camera.fov * Math.PI) / 360)),
      c = this.cam.camera.position;
    let best = null,
      bd = 1;
    const near = (x, z, y, r, o) => {
      x += O.x;
      z += O.y;
      const q = this.screen_of({ x, y: z }, y);
      if (q.behind) return;
      const px = Math.max(13, (r * k) / Math.hypot(c.x - x, c.y - y, c.z - z)),
        d = Math.hypot(q.x - s.x, q.y - s.y) / px;
      if (d < bd) {
        bd = d;
        best = o;
      }
    };
    for (const e of b.engines)
      if (e.state !== 'dead') near(e.p.x, e.p.y, e.kind === 'tower' ? 1.9 : 1, e.kind === 'tower' ? 1.7 : 1.1, { engine: e.id });
    // thousands of men, in every picture: the same sum without making anything
    const m = PV.multiplyMatrices(this.cam.camera.projectionMatrix, this.cam.camera.matrixWorldInverse).elements,
      sw = this.size0.w,
      sh = this.size0.h;
    let man = -1;
    for (let i = 0; i < b.n; i++) {
      if (!(b.team[i] === 1 || this.c) || b.act[i] >= 9) continue;
      const x = b.px[i] + O.x,
        y = b.pz[i] + 0.45,
        z = b.py[i] + O.y,
        v = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (v < 0.1) continue;
      const dx = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / v) * 0.5 * sw + 0.5 * sw - s.x,
        dy = 0.5 * sh - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / v) * 0.5 * sh - s.y,
        px = Math.max(13, ((b.sea ? 2 : 0.6) * k) / v),
        d = Math.sqrt(dx * dx + dy * dy) / px;
      if (d < bd) {
        bd = d;
        man = i;
      }
    }
    if (man >= 0) best = { group: b.group[man] };
    if (best) return best;
    if (this.c) {
      const o = this.over(s, 1);
      if (o) return o;
    }
    const id = this.piece_at(s);
    return id ? { piece: id } : null;
  }
  // on the land: an army, a cart, the name of a place, or a piece
  over(s, only) {
    const M = this.march,
      k = this.size0.h / (2 * Math.tan((this.cam.camera.fov * Math.PI) / 360)),
      c = this.cam.camera.position;
    let best = null,
      bd = 1;
    for (const q of M?.spots() || []) {
      const v = this.screen_of({ x: q.x, y: q.z === undefined ? q.y : q.z }, 0.5);
      if (v.behind) continue;
      const px = Math.max(q.army ? 17 : 12, ((q.r || 1.5) * k) / Math.hypot(c.x - q.x, c.y, c.z - (q.z === undefined ? q.y : q.z))),
        d = Math.hypot(v.x - s.x, v.y - s.y) / px;
      if (d < bd) {
        bd = d;
        best = q.army ? { army: q.army } : { cart: q.cart };
      }
    }
    if (best || only) return best;
    const n = this.names.at(s);
    if (n) return { place: n };
    const id = this.piece_at(s);
    if (id && this.cam.dist < 120) return { piece: id, place: this.w.pieces.get(id)?.place || undefined };
    const g = this.ground_at(s);
    if (g && this.w.places)
      for (const p of this.w.places.values())
        if (p.kind !== 'site' && Math.hypot(p.p.x - g.x, p.p.y - g.y) < Math.min(p.r || 12, 20)) return { place: p.id };
    return id ? { piece: id } : null;
  }
  // what the pointer is on: looked for when the pointer or the view moved, else ten times a second (the men walk)
  hover() {
    const s = this.cam.drag ? null : this.cam.ptr;
    if (!s) return null;
    const e = this.cam.camera.matrixWorld.elements,
      H = (this._hover ??= {}),
      now = performance.now(),
      key = [s.x, s.y, e[12], e[13], e[14], e[8], e[10]].join();
    if (H.b !== this.battle || H.key !== key || now - H.t >= 100) {
      H.b = this.battle;
      H.key = key;
      H.t = now;
      H.v = this.under(s);
    }
    return H.v;
  }
  point(b) {
    const O = b.off || NIL,
      h = this.hover(),
      p = this.pin;
    this.men.choose(h?.group ?? p?.group ?? null);
    this.siege.hover(h?.engine ?? p?.engine ?? null);
    for (const id of new Set([h?.piece, p?.piece])) {
      const q = id && this.w.pieces.get(id);
      if (q && !q.dead && (q.hp < q.hp_max || id === p?.piece))
        this.fx.bar(
          q.p.x - O.x,
          this.w.height(q.p) + q.h + (q.kind === 'tower' ? 2.6 : q.kind === 'keep' ? 2 : 1.1),
          q.p.y - O.y,
          q.hp / q.hp_max,
          1,
        );
    }
  }
  end_battle() {
    if (this.fv.linger()) return;
    this.battle = null;
    if (!this.c) {
      this.order = null;
      this.orders.clear();
    }
    this.pin = null;
    this.men.choose(null);
    this.siege.hover(null);
    this.fx.clear?.();
    for (const s of [this.men, this.siege, this.sea]) s.clear?.();
    lamps.moving.length = 0;
    for (const c of this.crew) c.visible = false;
  }

  // ---- the long campaign
  // everything is built and sent to the graphics card here, so that the first look at a street, a fight or a storm does not stutter
  // In slices when showing() was run for it before (game.js prepare, behind the loading picture); show_campaign does what is left of it.
  show_campaign(c) {
    if (this.shown !== c) for (const _ of this.showing(c));
    else if (this.slices) for (const _ of this.slices);
    this.shown = this.slices = null;
  }
  // Until its end no picture is drawn: half a land is nothing to look at.
  prepare(c) {
    this.shown = c;
    return (this.slices = this.showing(c));
  }
  *showing(c) {
    if (this.c && this.c !== c) {
      // another game: nothing of the old one stays. What prepare() noted stays
      const { shown, slices } = this;
      this.battle = null;
      this.fv.stop(); // else it may hold on to the old fight
      this.end_battle();
      this.leave();
      this.shown = shown;
      this.slices = slices;
    }
    this.c = c;
    this.land.slow = true;
    try {
      yield* this.showing_world(c.land);
      this.fog.start(c);
      this.weather.start(c);
      this.march.start(c);
      yield;
      this.ownK = '';
      this.owners(c);
      while (this.land.tint || this.names.want) {
        this.land.owners_on(4);
        this.names.more(6);
        yield;
      }
      this.set_hour(c.hour ?? 12, 1, c.weather || 'clear');
      yield;
      yield* this.warming();
      this.march.draw(c, 0, 1e-4, { hide: new Set() }); // every camp is laid out once
      yield;
    } finally {
      this.land.slow = false;
    }
    this.slices = null;
  }
  hear(sound, dt) {
    if (this.c && !this.battle) foodSound(sound, this.c, this.cam, dt);
  }
  // a bakery, smokehouse or brewery without work has no smoke
  still(q) {
    const p = this.c?.places?.get(q.place);
    return !!p && idle(p, q);
  }
  leave() {
    this.shown = this.slices = null;
    this.fog.off();
    this.weather.off();
    this.fv.stop();
    this.set_age(1);
    this.c = null;
    this.march.clear();
    this.sky.clear();
    this.sea.leave();
    this.ways.clear();
    this.names.clear();
    this.people.clear();
    this.rites.clear();
    this.camps.clear();
    this.order = null;
    this.orders.clear();
    this.burns = [];
    this.season(1.5, 'clear', 1);
    U.uMap.value = U.uL.value.w = 0;
  }
  *warming() {
    const S = this.solid,
      t0 = performance.now(),
      keep = new Set();
    if (!this.battle) {
      this.land.wear_on(200);
      this.dressing(1);
      for (let i = 0; i < 400 && (this.dress.run || this.dput); i++) {
        yield;
        this.dressing(8);
      }
    }
    if (this.c && this.blocks.step(this, this.c, 0, true)) this.refill(false);
    for (const m of [this.parts, this.jparts, this.blocks.parts]) for (const c of m.values()) for (const [k] of c.rows) keep.add(k);
    for (const k of DRESS_SHAPES) keep.add(k);
    let n = 0;
    for (const k of keep) {
      if (++n % 4 === 0) yield;
      S.pool(k);
      if (!k.includes('shaft') && !k.startsWith('p_')) {
        S.pool(k + '~1');
        S.pool(k + '~2');
      } else if (HEAVY.has(k)) S.pool(k + '~2');
    }
    this.move.pool('c_sails');
    this.move.pool('c_sails~1');
    for (const k of ['w_pot', 'c_belling']) this.move.pool(k);
    for (const k of [...WAR_SHAPES, ...YARD_SHAPES])
      if (k !== 'w_pot' && k !== 'c_belling') {
        S.pool(k);
        S.pool(k + '~1');
        S.pool(k + '~2');
        if (++n % 4 === 0) yield;
      }
    S.cold = this.move.cold = true;
    this.land.cold = true;
    this.land.view = null;
    this.weather.me.visible = true;
    this.names.ready(this.R.r, 99);
    yield;
    if (this.land.wild)
      for (const s of this.land.squares) {
        this.land.kept(s); // the first of the pictures below shows every square
        if (++n % 8 === 0) yield;
      }
    yield;
    if (this.slices) {
      // the card's driver makes the shaders side by side; whoever draws before they are done stands still
      this.R.prime(this.cam.camera);
      yield;
      (this.small ??= new Small(this)).prime();
      yield;
      const end = performance.now() + 8000;
      while (this.R.r.info.programs.some((q) => !q.isReady()) && performance.now() < end) yield 'later';
      this.small.draw({ build: 'house' }, 60, 44); // the first one takes its shaders into use
      yield;
    }
    this.land.every(true);
    for (const l of [2, 1, 0]) {
      this.force = l;
      this.warmth = 1;
      this.frame(1e-4);
      this.warmth = 0;
      yield;
    }
    this.land.every(false);
    this.force = undefined;
    this.warmth = 0;
    S.cold = this.move.cold = false;
    this.land.cold = false;
    this.land.view = null;
    this.stat.warm = performance.now() - t0;
    this.coming = this.shapes();
  }
  // what is not in the picture yet but may come: every city building, ruins of all that stands, towers and keeps the lords may add. Made a few at a time while the game runs
  *shapes() {
    const seen = new Set(),
      done = function* (k) {
        if (seen.has(k)) return;
        seen.add(k);
        if (k.startsWith('c_')) {
          ahead(k);
          yield;
        }
        shape(k);
        yield;
        if (!k.includes('shaft')) {
          shape(k + '~1');
          yield;
          shape(k + '~2');
          yield;
        }
      };
    for (const k of [...CITY_SHAPES, ...FORT_SHAPES]) yield* done(k);
    const l = { ...this.w.look, crown: 'square', window: 'slit' },
      one = function* (o, look = l) {
        const q = Object.assign(
          new Piece(),
          { id: 1, mat: 'stone', top: 'battlements', shape: 'round', roof: 'open', arm: 'archers', hp: 1, hp_max: 1, look: {} },
          o,
        );
        q.p ??= { x: 0, y: 0 };
        if (q.kind === 'wall' || q.kind === 'gate') {
          q.a = { x: -2, y: 0 };
          q.b = { x: 2, y: 0 };
        }
        let c;
        try {
          q.fit();
          q.hp = q.hp_max * (o.share ?? 1);
          q.dead = !!o.dead;
          c = compose(q, look, 0, { reach: 2 });
        } catch {
          return;
        }
        for (const [k] of c.out) yield* done(k);
      };
    for (const dead of [true, false]) {
      for (const mat of ['stone', 'wood']) for (const top of ['plain', 'battlements', 'roofed']) yield* one({ kind: 'wall', h: 2.6, mat, top, dead });
      for (const sub of ['plain', 'twin', 'bridge']) yield* one({ kind: 'gate', sub, dead });
      if (!dead) for (const sub of ['plain', 'twin', 'bridge']) yield* one({ kind: 'gate', sub, level: 3 });
      for (const sub of ['square', 'round', 'hall']) for (const stage of [1, 2, 3]) yield* one({ kind: 'keep', sub, stage, dead });
      for (const sub of [...Object.keys(HOUSES), 'bell']) yield* one({ kind: 'house', sub, dead, place: 'x' });
      for (const sub of ['spikes', 'pit', 'tar', 'oil', 'stakes', 'ditch']) yield* one({ kind: 'trap', sub, dead });
    }
    for (const sh of ['round', 'square', 'eight', 'wide'])
      for (const roof of ['open', 'cone', 'pyramid', 'hoarding'])
        for (const arm of ['archers', 'crossbow', 'thrower', 'pots', 'beacon']) yield* one({ kind: 'tower', shape: sh, roof, arm, h: 6 });
    for (const sh of ['round', 'square', 'eight', 'wide'])
      for (const roof of ['open', 'hoarding']) yield* one({ kind: 'tower', shape: sh, roof, h: 6, level: 3 });
    for (const crown of ['round', 'square', 'swallow', 'smooth'])
      for (const window of ['slit', 'cross', 'arch', 'lit'])
        yield* one({ kind: 'tower', shape: 'square', h: 6, share: 0.3 }, { ...l, crown, window });
  }
  owners(c) {
    const w = this.w,
      pl = c.places || w.places,
      L = (this.ownL ??= []),
      lk = w.places?.get('home')?.look;
    const fr = fog_rev(c);
    let n = 0,
      same = !!this.ownK && this.ownW === w && this.fogR === fr;
    this.fogR = fr;
    for (const p of pl.values()) {
      if (L[n] !== p.owner) {
        L[n] = p.owner;
        same = false;
      }
      n++;
    }
    if (lk)
      for (const k of ['c1', 'c2', 'sign', 'banner']) {
        if (L[n] !== lk[k]) {
          L[n] = lk[k];
          same = false;
        }
        n++;
      }
    if (same) return;
    this.ownK = 1;
    this.ownW = w;
    const own = (id) => {
      const o = c.full ? flag_of(c, id).owner : (pl.get(id)?.owner ?? w.places?.get(id)?.owner);
      if (!o) return null;
      const l = o === 'you' ? w.places?.get('home')?.look || w.look : w.places?.get(o)?.look || LORD_LOOK[o];
      if (!l) return null;
      const a = COL(l.c1),
        b = COL(l.c2);
      return { c1: [a.x, a.y, a.z], c2: [b.x, b.y, b.z] };
    };
    this.land.owners((id) => own(id)?.c1);
    this.names.set(
      [...(w.places || pl).values()]
        .map((p) => ({
          id: p.id,
          name: pl.get(p.id)?.name || p.name,
          kind: p.kind,
          p: { x: p.p.x, y: p.p.y },
          ...(p.kind === 'site' ? {} : own(p.id) || {}),
        }))
        .concat(this.land.wild?.marks || [])
        .filter((p) => !this.fog.hidden(p.p.x, p.p.y)),
      this.land.slow ? 3 : undefined,
    );
  }
  draw_campaign(c, mix, dt) {
    if (this.shown && this.shown !== c) return; // another land is being laid out
    if (this.c !== c) this.show_campaign(c);
    this.marching = [c, mix];
    this.owners(c);
    this.set_hour(c.hour ?? 12, 0, c.weather || 'clear');
    if (grow(this.seasonOf(c))) {
      for (const o of this.parts.values()) if (GROWS.has(o.q.sub)) o.st = -1;
      if (this.run1) this.run2 = true;
      else this.run1 = this.look_through();
    }
    const hide = new Set();
    if (this.battle) for (const f of c.fights || []) if (f.battle === this.battle) for (const l of f.a || []) for (const id of l) hide.add(id);
    this.fv.hide(c, hide);
    this.ways.draw(c, this, dt, hide);
    this.camps.draw(c, dt, { dist: this.cam.dist, x: this.cam.focus.x, z: this.cam.focus.y }); // before the march: its crowd draws the people
    this.march.draw(c, mix, dt, { hide, army: this.order?.army });
    this.sea.land(c, dt, this.march, { dist: this.cam.dist });
    this.sky.land(c, dt);
    this.people.draw(c, dt, {
      closed: this.shutG,
      yaw: this.cam.yaw,
      fight: (c.fights || []).find((f) => f.battle === this.battle && f.battle)?.place,
    });
    this.crew1.draw(c, dt, { x: this.cam.focus.x, z: this.cam.focus.y }, this.cam.dist);
    this.rites.draw(c, dt, { fight: (c.fights || []).find((f) => f.battle === this.battle && f.battle)?.place });
    if (this.battle && !(c.fights || []).some((f) => f.battle === this.battle)) this.end_battle();
    this.fv.after_draw(dt);
  }
  // fire on a house or a field for so many seconds
  burn(p, sec = 40, size = 1.5) {
    const o = this.burns.find((b) => Math.hypot(b.x - p.x, b.y - p.y) < 1);
    if (o) {
      o.till = Math.max(o.till, this.t + sec);
      return;
    }
    let q = null;
    if (size < 2)
      for (const z of this.w.pieces.values())
        if (z.kind === 'house' && Math.abs(z.p.x - p.x) < 0.6 && Math.abs(z.p.y - p.y) < 0.6) {
          q = z;
          break;
        }
    this.burns.push({ x: p.x, y: p.y, from: this.t, till: this.t + sec, s: size, q });
  }
  // {selected: [group ids], army: id, line: {a, b, n, ok}, way: [{x, y}], to: {x, y}, bad}. Points in land measure; null takes all away
  set_orders(o) {
    this.order = o;
    this.orders.set(o);
  }
  drawOrders(dt) {
    const O = this.orders,
      b = this.battle,
      c = this.c;
    this.ways.later(O.flat, this);
    if (c && this.marching) O.land(c, dt, this.march, !!b);
    if (b && (b.off || this.order)) O.battle(b, this.mix ?? 1, dt);
  }

  // ---- one picture
  frame(dt) {
    if (!this.w || (this.slices && !this.warmth)) return;
    const busy = this.land.work || this.dress.run || this.dput || this.run1;
    /* one piece of left-over work in a picture, never all at once */ if (!busy && !this.warmth) {
      this.land.ahead(this.cam.focus.x, this.cam.focus.y, 0.6);
      this.names.ready(this.R.r);
    }
    // when a square is always being worked on somewhere, shapes still get their turn in every picture that has room
    if (this.coming && (!busy || spent() < 5) && !this.warmth && (this.seen || 0) > 8) {
      const t = performance.now();
      while (performance.now() - t < (this.battle ? 1 : busy ? 1.5 : 3.5))
        if (this.coming.next().done) {
          this.coming = null;
          break;
        }
    }
    if (!this.painted && !this.warmth && (this.seen = (this.seen || 0) + 1) > 20 && !busy && !this.coming)
      this.painted = !U.uPaint.value.fine(this.battle ? 1.5 : 4);
    dt = Math.min(dt, 0.1);
    this.t += dt;
    U.uTime.value += dt;
    const R = this.R,
      cam = this.cam,
      W = this.warmth;
    R.stepLight(dt);
    R.ages.watch(this.war.blasts.flash);
    R.stepAge(dt);
    this.sky.light(dt);
    const wait = !W && spent() > 9; // a full picture already: the slow work takes a small step only
    this.land.wear_on(wait ? 0.2 : 1.5);
    this.land.owners_on(wait ? 0.2 : 1.2);
    this.dressing(wait ? 0.2 : 1);
    U.uCrop.value.w = U.uNight.value;
    if (this.snow !== this.snowTo) {
      this.snow += clamp(this.snowTo - this.snow, -dt * 0.05, dt * 0.07);
      U.uSnow.value = this.snow;
    }
    if (cam.idle) cam.to.yaw = cam.yaw += dt * 0.03;
    this.fv.frame(dt);
    this.fog.hold(cam.to);
    cam.step(dt);
    this.fog.frame(dt);
    if (this.shake) {
      this.shake = false;
      this.fx.shake?.(cam.camera);
    }
    if (this.rev !== this.w.rev || this.grev !== this.w.ground_rev || this.land.treeR !== this.w.tree_rev) {
      // what the rules changed may come up to four pictures later, when this one is full; what the player does calls update_world() itself
      if (W || spent() < 7 || (this.held1 = (this.held1 || 0) + 1) > 4) {
        this.held1 = 0;
        this.update_world(!!W);
      }
    } else if (this.farms) this.till();
    else this.pieces_on(W ? 1e9 : spent() > 9 ? 0.3 : 1.5);
    // models of the ages, one at a time; on a slow computer at least every fourth picture
    if (this.wait1.size && (W || spent() < 7 || (this.held2 = (this.held2 || 0) + 1) > 3)) {
      this.held2 = 0;
      this.models_on(W ? 1e9 : 1);
    }
    this.bridges(dt);
    this.doors(dt);
    this.works();
    const f = cam.focus,
      d = cam.dist;
    U.uFocus.value.set(f.x, cam.fy + 0.9, f.y);
    U.uCutK.value = 1 - ss(21, 27, d);
    if (this.big) {
      const mp = ss(150, 265, d);
      if (mp > 0.4 !== this.land.map > 0.4) {
        this.R.stale = true;
        this.land.view = null;
        this._k && (this._k.x = 1e9);
      }
      this.land.map = U.uMap.value = mp;
      U.uL.value.w = this.c ? ss(58, 130, d) * 0.9 : 0;
    }
    this.pointer(dt);
    this.sight();
    this.land.near(f.x, f.y, d, d < 48 ? this.floors() : null);
    if (looked(cam.camera, d)) {
      this.land.cull();
      this.solid.cull();
    }
    /* numbers go to the card before the picture is begun, not in the middle of it */ if (this.solid.me.visible)
      this.R.r.initTexture(this.solid.u.value);
    if (!W) this.weather.frame(dt, d);
    this.wind(dt);
    this.fire();
    this.drawOrders(dt);
    if (this.c) this.names.draw(this, dt);
    this.land.sea.step(this.c, this.mix ?? 1, dt);
    if (this.c && this.looks && this.towns.step(this, this.c, W ? 12 : wait ? 0.3 : 2)) this.refill(false);
    if (this.c && this.looks && this.blocks.step(this, this.c, wait ? 1 : 3)) this.refill(false);
    R.draw(cam);
  }
  // with a tool or an order in hand, what stands in front of the pointer sinks out of the way
  pointer(dt) {
    const c = this.cam,
      v = U.uPtr.value,
      want = (c.hand || this.order?.selected?.length) && c.ptr && !c.drag && c.dist < 70 && this.aside !== null;
    const g = want ? this.ground_at(c.ptr) : null;
    if (g) {
      const k = v.w < 0.02 ? 1 : 1 - Math.exp(-dt * 16);
      v.x += (g.x - v.x) * k;
      v.z += (g.y - v.z) * k;
      v.y = this.w.height(g) + 0.2;
    }
    v.w = clamp(v.w + (g ? dt * 4 : -dt * 5), 0, 1);
  }
  wind(dt) {
    const S = this.move,
      t = this.t;
    S.begin();
    for (const m of this.sails || []) {
      if (m.crane) {
        if (Math.abs(m.x - this.cam.focus.x) + Math.abs(m.z - this.cam.focus.y) < 150) crane(S, m, t);
        continue;
      }
      if (m.turn) {
        // sails and wheels of the ages: name#n of ages/models_of.js
        if (Math.abs(m.x - this.cam.focus.x) + Math.abs(m.z - this.cam.focus.y) > 150) continue;
        const r = (t * m.turn.v * (m.turn.x ? 1 : 1 + 0.4 * U.uWet.value) + m.x) % 6.2832;
        S.add(m.k, [m.x, m.y, m.z, m.turn.x ? m.a : m.a - Math.PI / 2, m.sc, m.sc, m.sc, 0, m.st.stone, m.st.timber, m.st.roof, 0, m.p[0], m.p[1], m.y0, m.top, r, 0.5, m.st.c1, m.st.c2]); // prettier-ignore
        continue;
      }
      if (m.k) {
        const u = m.k === 'w_pot' ? tip(this.war.since(m.id)) : swung(t - (this.rings?.get(m.id)?.[0] ?? -99), this.rings?.get(m.id)?.[1] || 0);
        S.add(m.k, [m.x, m.y, m.z, m.a, 1, 1, 1, 0, m.st.stone, m.st.timber, m.st.roof, 0, m.p[0], m.p[1], m.y0, m.top, u, 0.5, m.st.c1, m.st.c2]);
        continue;
      }
      const v = 0.55 + 0.25 * Math.sin(t * 0.11 + m.x) + U.uWet.value * 0.5;
      m.r = (m.r ?? m.x) + 0;
      const a = (this._w ??= new Map());
      const id = m.x + ',' + m.z;
      let r = a.get(id) ?? m.x;
      r = (r + dt * v) % 6.2832;
      a.set(id, r);
      S.add('c_sails', [
        m.x + Math.sin(m.a) * 0,
        m.y,
        m.z,
        m.a - Math.PI / 2,
        m.sc || 1,
        m.sc || 1,
        m.sc || 1,
        0,
        m.st.stone,
        m.st.timber,
        m.st.roof,
        0,
        m.p[0],
        m.p[1],
        m.y0,
        m.top,
        r,
        0.5,
        m.st.c1,
        m.st.c2,
      ]);
    }
    S.end();
  }
  // the alarm: bells in and round a place swing for so many seconds. Gives back whether there is one
  ring(p, sec = 14, r = 45) {
    let n = 0;
    for (const m of this.sails || [])
      if (m.k === 'c_belling' && Math.hypot(m.x - p.x, m.z - p.y) < r) {
        n++;
        const o = (this.rings ??= new Map()).get(m.id);
        if (!o || this.t > o[0] + o[1]) this.rings.set(m.id, [this.t, sec]);
      }
    if (n && !(this.t < this.tolled)) {
      this.tolled = this.t + 45;
      this.toll?.(p);
    }
    return n > 0;
  }
  // builders at work: what they have done shows in nine steps. Only the one piece is made anew
  works() {
    const l = this.c?._builders;
    if (!l?.size) return;
    let n = 0;
    for (const pl of l) {
      const q = this.w.pieces.get(pl.upgrades?.[0]),
        o = q && this.parts.get(q.id);
      if (!o || o.wk === siteStep(q, look_level)) continue;
      const i = this.info(q, this.w);
      i.lift = this.lift.get(q.id);
      i.turn = seaward(q, this.w);
      if (q.place) i.roofs = this.roofs(q, this.look_of(q));
      const c = compose(q, this.look_of(q), this.w.height(q.p), i);
      this.parts.set(q.id, { ...o, ...c, q, wk: siteStep(q, look_level), rows: pack(c.out) });
      n++;
      if (this.sel === q.id) this.select(q.id);
    }
    if (n) this.refill(false);
  }
  // the leaves of the gates: open in peace, shut when enemies are near, in a siege and in a fight (then the fight itself opens them)
  doors(dt) {
    const c = this.c;
    if (!c || !this.big) return;
    const L = (this.leaf ??= new Map());
    if (this.doorOf !== c) {
      this.doorOf = c;
      L.clear();
      this.doorT = 0;
      this.doorR = -1;
    }
    if (this.doorR !== this.w.rev) {
      this.doorR = this.w.rev;
      this.doorL = [...this.w.pieces.values()].filter((q) => q.kind === 'gate' && !q.dead);
    }
    if ((this.doorT -= dt) <= 0) {
      this.doorT = 0.9;
      const S = (this.closed = new Set());
      for (const id of new Set(this.doorL.map((q) => q.place))) {
        const pl = c.places.get(id);
        if (!pl) continue;
        let no = !!pl.siege || c.fights.some((f) => f.place === id);
        if (!no)
          for (const a of c.armies.values())
            if ((a.seen || a.owner === 'you') && !a.hid && c.hostile(a.owner, pl.owner) && by(this.w, pl, a.p, 20)) {
              no = true;
              break;
            }
        if (no) S.add(id);
      }
      const G = (this.shutG = new Set());
      for (const q of this.doorL) if (S.has(q.place)) G.add(q.id);
    }
    let any = false;
    const f = this.cam.focus;
    for (const q of this.doorL) {
      const to = this.closed.has(q.place) ? 0 : 1,
        v = L.get(q.id) ?? -1;
      if (v === to) continue;
      const n = v < 0 || Math.abs(q.p.x - f.x) + Math.abs(q.p.y - f.y) > 90 ? to : to > v ? Math.min(1, v + dt / 1.5) : Math.max(0, v - dt / 1.1);
      L.set(q.id, n);
      const o = this.parts.get(q.id);
      if (!o) {
        L.delete(q.id);
        continue;
      }
      const i = this.info(q, this.w);
      i.lift = this.lift.get(q.id);
      i.turn = seaward(q, this.w);
      if (q.place) i.roofs = this.roofs(q, this.look_of(q));
      const z = compose(q, this.look_of(q), this.w.height(q.p), i);
      this.parts.set(q.id, { ...o, ...z, rows: pack(z.out) });
      any = true;
    }
    if (any) this.refill(false);
  }
  bridges(dt) {
    let any = false;
    for (const [id, l] of this.lift) {
      const q = this.w.pieces.get(id);
      if (!q || q.dead) {
        this.lift.delete(id);
        continue;
      }
      const to = q.raised ? 1 : 0;
      if (l === to) continue;
      const n = to > l ? Math.min(1, l + dt / 1.8) : Math.max(0, l - dt / 1.1);
      this.lift.set(id, n);
      const o = this.parts.get(id);
      if (!o) continue;
      const i = this.info(q, this.w);
      i.lift = n;
      i.turn = seaward(q, this.w);
      if (q.place) i.roofs = this.roofs(q, this.look_of(q));
      const c = compose(q, this.look_of(q), this.w.height(q.p), i);
      this.parts.set(id, { ...o, ...c, rows: pack(c.out) });
      any = true;
      if (this.sel === id) this.select(id);
    }
    if (any) this.refill(false);
  }
  fire() {
    if ((this.flick = !this.flick) && this.lit1 && this.cam.dist > 18) {
      lamps.moving.push(...this.lit1);
      return;
    }
    const L0 = lamps.moving.length;
    this.fire1();
    this.lit1 = lamps.moving.slice(L0);
  }
  fire1() {
    const S = this.flames,
      t = this.t,
      n = U.uNight.value,
      on = ss(0.12, 0.22, n),
      c = this.cam.camera.position,
      F = this.cam.focus,
      far = (x, y, z) => Math.hypot(x - c.x, y - c.y, z - c.z);
    if (on > 0) {
      let i = 0;
      for (const l of this.R.all || []) {
        i++;
        if (l.bare || (l.o && this.sunk(...l.o) > 0.5)) continue;
        const d = this.big ? far(l.x, l.y, l.z) : 0;
        if (d > 170 || S.n > 900) continue;
        const f = 1 + 0.12 * Math.sin(t * 11 + i * 3),
          k = 1 + d * 0.006;
        const L = this.R.ages.lamp(l.x, l.z);
        if (d < 110 && L.fire) S.put(l.x, l.y - 0.02, l.z, 0.25 * f * on, 1, (i * 0.137) % 1, 1, 1, 1, 1);
        if (n > 0.3) S.put(l.x, l.y + 0.1, l.z, 1.5 * f * k, 0, 0, L.r, L.g, L.b, 0.5 * n);
      }
    }
    let i = 0;
    const gust = 1 + 0.35 * Math.sin(t * 0.23) + 0.2 * Math.sin(t * 0.61 + 1) + U.uWet.value * 0.6,
      smoke = (x, y, z, r, k, m, dark, sd) => {
        m = m < 10 ? Math.round(m * 1.1) : m;
        for (let q = 0; q < m; q++) {
          const a = (q / m + t * 0.075 + sd) % 1,
            w = Math.pow(a, 1.55) * (3.4 * r + 1.2) * gust;
          S.put(
            x + w + Math.sin(q * 3 + sd * 9 + a * 4) * 0.16 * (0.3 + a),
            y + Math.pow(a, 0.78) * (3.0 + r),
            z - w * 0.28 + Math.sin(q * 5 + a * 5) * 0.14 * a,
            r * (0.42 + a * 1.75),
            2,
            (q * 0.31 + sd) % 1,
            dark[0],
            dark[1],
            dark[2],
            k * 1.35 * Math.pow(1 - a, 1.25) * Math.min(1, a * 6),
          );
        }
      };
    const G1 = [0.4, 0.38, 0.36],
      G2 = [0.13, 0.12, 0.115];
    for (const g of this.glows || []) {
      i++;
      if (g.s > 0.5) {
        for (let k = 0; k < 5; k++)
          S.put(
            g.x + Math.sin(k * 2.4) * 0.24,
            g.y,
            g.z + Math.cos(k * 2.4) * 0.24,
            0.72 + 0.2 * Math.sin(t * 8 + k * 2),
            1,
            (k * 0.23) % 1,
            1,
            1,
            1,
            1,
          );
        S.put(g.x, g.y + 0.6, g.z, 3.4, 0, 0, 1, 0.4, 0.1, 0.35 + 0.3 * n);
        for (let k = 0; k < 9; k++) {
          const a = (k / 9 + t * 0.1) % 1;
          S.put(
            g.x + a * 2.2 + Math.sin(k * 3) * 0.2,
            g.y + 0.9 + a * 4.2,
            g.z - a * 0.5,
            0.4 + a * 1.5,
            2,
            (k * 0.31) % 1,
            0.22,
            0.2,
            0.19,
            0.5 * (1 - a) * Math.min(1, a * 8),
          );
        }
      } else {
        S.put(g.x, g.y + 0.05, g.z, 0.5, 0, 0, 1, 0.4, 0.1, 0.3 + 0.3 * n);
        S.put(g.x + 0.05 * Math.sin(t + i), g.y + 0.35 + 0.15 * Math.sin(t * 0.7 + i), g.z, 0.45, 2, (i * 0.3) % 1, 0.4, 0.38, 0.36, 0.18);
      }
    }
    for (const g of this.smokes || []) {
      i++;
      const d = far(g.x, g.y, g.z);
      if (d > 95 || S.n > 1150 || (g.w && this.still(g.w))) continue;
      const sd = (g.x * 0.37 + g.z * 0.71) % 1;
      if (sd < 0 && sd > -0.35) continue;
      smoke(g.x, g.y, g.z, 0.5 + g.k * 0.5, 0.3 * g.k * 2 * (1 - ss(70, 95, d)), d < 40 ? 6 : 4, G1, Math.abs(sd));
    }
    danger_fire(this, S, t, far);
    this.R.ages.smoke(this, S);
    this.sky.glow(S);
    // the mountain of fire smokes day and night, seen from afar
    const v = this.land.sea?.top;
    if (v && S.n < 1100 && !this.fog.hidden(v.x, v.z)) {
      const o = 1 - ss(260, 380, far(v.x, v.y, v.z));
      for (let q = 0; q < 16 && o > 0.02; q++) {
        const a = (q / 16 + t * 0.018) % 1,
          b = Math.pow(a, 1.4) * 17 * gust;
        S.put(
          v.x + b + Math.sin(q * 3 + a * 4) * 1.4 * (0.4 + a),
          v.y + 1 + Math.pow(a, 0.8) * 24,
          v.z - b * 0.3 + Math.sin(q * 5 + a * 3) * 1.2 * a,
          3.4 + a * 9,
          2,
          (q * 0.31) % 1,
          0.17,
          0.15,
          0.145,
          0.62 * o * Math.pow(1 - a, 1.2) * Math.min(1, a * 7),
        );
      }
    }
    if (this.puffs?.length) {
      this.puffs = this.puffs.filter((p) => t - p.t < 2.2);
      for (const p of this.puffs) {
        const a = (t - p.t) / 2.2;
        if (a < 0 || far(p.x, p.y, p.z) > 150 || S.n > 1100) continue;
        const m = Math.min(18, Math.round(6 + p.w + p.d)),
          C = Math.cos(p.a || 0),
          D = Math.sin(p.a || 0);
        for (let i = 0; i < m; i++) {
          const u = (i / m) * 6.2832,
            e = 1 + 0.35 * a,
            X = Math.sin(u) * p.w * 0.5 * e,
            Z = Math.cos(u) * p.d * 0.5 * e;
          S.put(
            p.x + C * X + D * Z,
            p.y + 0.3 + Math.pow(a, 0.6) * (0.5 + (i % 3) * 0.5) * Math.min(2, p.h * 0.35),
            p.z - D * X + C * Z,
            0.7 + a * 1.5 + (i % 2) * 0.3,
            2,
            (i * 0.29) % 1,
            0.74,
            0.66,
            0.53,
            0.62 * Math.pow(1 - a, 1.3) * Math.min(1, a * 14),
          );
        }
      }
    }
    this.burns = this.burns.filter((b) => t < b.till);
    for (const b of this.burns) {
      const d = far(b.x, 2, b.y);
      if (d > 190) continue;
      const k = ss(0, 5, t - b.from) * ss(0, 8, b.till - t),
        h = this.w.height(b),
        Q = b.q && !b.q.dead ? b.q : null,
        m = Math.round(4 + b.s * 4);
      if (Q) {
        const c = Math.cos(Q.angle || 0),
          s = Math.sin(Q.angle || 0),
          W = Q.w * 0.4,
          D = Q.d * 0.4,
          top = Q.level > 1 && Q.sub !== 'house' ? Math.max(Q.h, tall(Q) * 0.66) : Q.h;
        for (let q = 0; q < 15; q++) {
          const r = q < 6,
            u = r ? ((q + 0.5) / 6 - 0.5) * 2 * W * 0.8 : Math.sin(q * 2.1 + b.x) * W,
            v = r ? Math.sin(q * 1.7) * 0.35 : (q % 2 ? 1 : -1) * D * 1.08,
            y = r ? top + 0.45 + 0.35 * (q % 3) : top * (0.25 + 0.22 * (q % 3)),
            z = (r ? 1.15 : 0.72) * (0.82 + 0.22 * Math.sin(t * 7 + q * 2.3) + 0.12 * Math.sin(t * 13 + q)) * k;
          S.put(b.x + c * u + s * v, h + y, b.y - s * u + c * v, z, 1, (q * 0.23 + b.x) % 1, 1, 1, 1, 1);
        }
        S.put(b.x, h + top + 0.6, b.y, 4.2 * k, 0, 0, 1, 0.42, 0.1, 0.3 + 0.35 * n);
        for (let q = 0; q < 7; q++) {
          const a = (t * 0.32 + q * 0.143 + b.x) % 1;
          S.put(
            b.x + Math.sin(q * 5 + a * 6) * 0.7 + a * 1.6,
            h + top + 0.6 + a * 4.5,
            b.y + Math.cos(q * 3 + a * 5) * 0.7,
            0.05,
            0,
            0,
            3.2,
            1.3,
            0.3,
            1.6 * (1 - a) * k,
          );
        }
        smoke(b.x, h + top + 0.9, b.y, 1.75, 0.62 * k, 14, G2, 0.3);
        lamps.moving.push(
          { x: b.x + s * (D + 0.9), y: h + top * 0.6, z: b.y + c * (D + 0.9), k: 2.1 * k * (1 + 0.08 * Math.sin(t * 9) + 0.05 * Math.sin(t * 17)) },
          { x: b.x - s * (D + 0.9), y: h + top + 0.8, z: b.y - c * (D + 0.9), k: 1.7 * k * (1 + 0.08 * Math.sin(t * 8 + 2)) },
        );
        continue;
      }
      for (let q = 0; q < m; q++) {
        const a = q * 2.4 + b.x,
          r = Math.sqrt((q + 0.5) / m) * b.s;
        S.put(
          b.x + Math.sin(a) * r,
          h + (b.s < 2 ? 0.5 + (q % 3) * 0.5 : 0.1),
          b.y + Math.cos(a) * r,
          (0.9 + 0.35 * Math.sin(t * 8 + q * 2)) * k,
          1,
          (q * 0.23) % 1,
          1,
          1,
          1,
          1,
        );
      }
      S.put(b.x, h + 1, b.y, 5 * k, 0, 0, 1, 0.4, 0.1, 0.4 + 0.4 * n);
      smoke(b.x, h + 1.4, b.y, 1.3 + b.s * 0.3, 0.62 * k, 10, G2, 0.3);
      lamps.moving.push({ x: b.x, y: h + 1.4, z: b.y, k: 2.2 * k * (1 + 0.1 * Math.sin(t * 12)) });
    }
    S.end();
  }

  // ---- pointing. screen = {x, y} in page dots from the canvas corner
  ray(s) {
    const { w, h } = this.size0,
      c = this.cam.camera,
      o = c.position,
      d = new THREE.Vector3((s.x / w) * 2 - 1, 1 - (s.y / h) * 2, 0.5).unproject(c).sub(o).normalize();
    return { o, d };
  }
  plane_at(s, y = this.cam.fy) {
    const { o, d } = this.ray(s);
    if (d.y > -0.02) return null;
    const t = (y - o.y) / d.y;
    return t > 1200 ? null : { x: o.x + d.x * t, y: o.z + d.z * t };
  }
  ground_at(s) {
    const w = this.w,
      HF = w?.HALF;
    if (!w) return null;
    const { o, d } = this.ray(s),
      sunk = U.uCutK.value > 0.5 || U.uFight.value.w > 0.5;
    /* mountains in the way are drawn low then */ let t = 0,
      p = null;
    const at = (t) => ({ x: o.x + d.x * t, y: o.z + d.z * t }),
      up = (t) => {
        const q = at(t);
        return o.y + d.y * t - (Math.max(Math.abs(q.x), Math.abs(q.y)) < HF ? Math.max(sunk ? w.height(q) : this.land.top(q.x, q.y), -0.4) : 0);
      };
    if (d.y > -0.01) return null;
    t = Math.max(0, (o.y - (this.big ? 46 : 12)) / -d.y);
    let last = t;
    for (let i = 0; i < 400; i++) {
      const h = up(t);
      if (h <= 0.01) {
        let a = last,
          b = t;
        for (let k = 0; k < 12; k++) {
          const m = (a + b) / 2;
          up(m) > 0 ? (a = m) : (b = m);
        }
        p = at(b);
        break;
      }
      last = t;
      t += clamp(h * 0.7, 0.15, 6);
    }
    if (!p) return null;
    return { x: clamp(p.x, 0.1 - HF, HF - 0.1), y: clamp(p.y, 0.1 - HF, HF - 0.1) };
  }
  piece_at(s) {
    const w = this.w;
    if (!w) return 0;
    const { o, d } = this.ray(s);
    let best = 0,
      bt = 1e9;
    for (const q of w.pieces.values()) {
      if (this.big) {
        const X = q.p.x - o.x,
          Z = q.p.y - o.z,
          L = Math.hypot(d.x, d.z) || 1;
        if (Math.abs(X * d.z - Z * d.x) / L > q.w + q.d && Math.hypot(X, Z) > q.w + q.d) continue;
      }
      const y = w.height(q.p),
        h = q.dead
          ? 0.7
          : q.kind === 'trap'
            ? 0.5
            : (q.kind === 'house' ? Math.max(q.h + 1.2, q.level > 1 && !FIELD.has(q.sub) ? tall(q) * 0.92 : 0) : q.h) +
              (q.kind === 'house' ? 0 : q.kind === 'tower' && q.roof !== 'open' ? 2.4 : 0.9),
        e = q.kind === 'wall' ? 0.06 : 0;
      const c = Math.cos(q.angle),
        n = Math.sin(q.angle),
        x = o.x - q.p.x,
        z = o.z - q.p.y,
        u = [x * c - z * n, o.y - y, x * n + z * c],
        v = [d.x * c - d.z * n, d.y, d.x * n + d.z * c],
        B = [
          [-q.w / 2 - e, q.w / 2 + e],
          [-0.3, h],
          [-q.d / 2 - e, q.d / 2 + e],
        ];
      let a = 0,
        b = 1e9;
      for (let i = 0; i < 3; i++) {
        const t1 = (B[i][0] - u[i]) / v[i],
          t2 = (B[i][1] - u[i]) / v[i];
        a = Math.max(a, Math.min(t1, t2));
        b = Math.min(b, Math.max(t1, t2));
      }
      if (a <= b) {
        const k = a - (q.kind === 'wall' ? 0 : 0.4);
        if (k < bt) {
          bt = k;
          best = q.id;
        }
      }
    }
    if (best) return best;
    const g = this.ground_at(s);
    return g ? w.pick(g, 0.5) : 0;
  }
  screen_of(p, y = 0) {
    const v = new THREE.Vector3(p.x, (this.w ? this.w.height(p) : 0) + y, p.y).project(this.cam.camera);
    return { x: (v.x * 0.5 + 0.5) * this.size0.w, y: (0.5 - v.y * 0.5) * this.size0.h, behind: v.z > 1 };
  }
}
