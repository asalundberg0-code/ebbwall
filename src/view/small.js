// Small pictures of single things, made by the game's own shapes, colours and light: a building, a tower, three soldiers, a ram.
// A gun, a tank or a robot stands there itself, with one man beside it.
// new Small(stage) · draw(spec, w, h) gives a canvas. Nothing is made before the first picture is asked for, and nothing is drawn unless somebody asks.
//   spec: { build: kind } { unit: kind } { engine: kind } { tower: shape, roof, arm } { wall: mat, top, h } { gate: style } { keep: 1..3 } { trap: kind } { block: { kind, era, region, makes }, tall }
import * as THREE from 'three';
import { U, mat } from './gl.js';
import { KitSet } from './kit.js';
import { compose, joints, pier } from './pieces.js';
import { Props } from './fx.js';
import { part, M } from './models.js';
import { Soldiers, cutNow } from './soldiers.js';
import { HORSE } from './war_men.js';
import { SiegeDraw } from './siege.js';
import { Piece } from '../sim/piece.js';
import { wonder_kind, wonder_top } from './wonders.js';
import { SURFACES } from './ages/models_of.js';
import { block_rows } from './blocks.js';
import { Exhibit } from './machine_kinds.js';
const KINDS = [
    'archer',
    'spear',
    'swords',
    'mason',
    'raider',
    'bowman',
    'footman',
    'armoured',
    'crew',
    'knight',
    'crossbow',
    'pike',
    'rider',
    'scout',
    'sapper',
  ],
  RIDE = HORSE,
  bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
// a machine is seen a little from the front, turned to the right; the eye stands at EYE
const EYE = 0.42,
  TURN = EYE + 1.05,
  wide = (z) => z.d * Math.sin(TURN - EYE) + z.w * Math.cos(TURN - EYE);
const V = (x, y, z) => new THREE.Vector3(x, y, z),
  LAMP = { uNight: 0, uWet: 0, uSnow: 0, uAut: 0, uBare: 0, uSpring: 0, uMoon: 0, uMap: 0, uCutK: 0, uDyn: 0, uCloudK: 0 },
  LIGHT = { uSun: V(-0.55, 0.62, 0.56).normalize(), uSunC: V(3.9, 3.2, 2.3), uSkyA: V(0.56, 0.63, 0.78), uGndA: V(0.32, 0.27, 0.2) };
const TONE = `precision highp float; in vec2 v; out vec4 o; uniform sampler2D t; void main(){ vec4 q=texture(t,v); vec3 c=q.rgb/max(q.a,.004)*.62; float l=dot(c,vec3(.2126,.7152,.0722)); c=max(vec3(0.),mix(vec3(l),c,1.10)); c=(c*(2.51*c+.10))/(c*(2.36*c+.60)+.14); c=clamp(c,0.,1.); c=mix(c,c*c*(3.-2.*c),.25); o=vec4(pow(c,vec3(1./2.2)),clamp(q.a,0.,1.)); }`;
export class Small {
  constructor(stage) {
    this.stage = stage;
    this.R = stage.R;
    this.kept = new Map();
  }
  make() {
    const S = (this.scene = new THREE.Scene());
    this.kit = new KitSet(S, mat({ KIT: 1 }, SURFACES), { cast: 1 });
    const none = () => {},
      fx = { puffs: { put: none }, splinters: none, dust: none, thud: none, bar: none, p: none };
    this.men = new Soldiers(S, { second: 1, cap: 12, flags: 1, kinds: KINDS, far: false });
    this.men.fx = fx;
    this.siege = new SiegeDraw(S, this.men, fx);
    this.machine = new Exhibit(S);
    this.floor = new Props(S, M([part(new THREE.CylinderGeometry(1, 0.97, 0.16, 56), '#4d5a31|0', [0, -0.085, 0])]), 2);
    this.cam = new THREE.PerspectiveCamera(26, 1.4, 0.5, 120);
    this.crop = new Props(
      S,
      M([
        part(new THREE.BoxGeometry(0.16, 0.42, 1), '#b98f35|6', [0, 0.21, 0]),
        part(new THREE.BoxGeometry(0.24, 0.1, 1), '#d0aa4c|6', [0, 0.44, 0]),
      ]),
      24,
    );
    this.sun = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 120);
    const s = (this.sh = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: true, format: THREE.RedFormat }));
    s.depthTexture = new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType);
    s.depthTexture.compareFunction = THREE.LessEqualCompare;
    s.depthTexture.magFilter = s.depthTexture.minFilter = THREE.LinearFilter;
    this.tone = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: { t: { value: null } },
      vertexShader: 'out vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: TONE,
    });
  }
  // While the loading picture is up: asks for all shaders of the small pictures at once, so that the first one does not hold the page (it did for 0.6 to 1.3 s).
  prime() {
    if (this.scene) return;
    this.make();
    const r = this.R.r,
      was = r.getRenderTarget(),
      T = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4 }),
      T8 = new THREE.WebGLRenderTarget(8, 8, { depthBuffer: false }),
      sw = [];
    r.setRenderTarget(T);
    r.compile(this.scene, this.cam);
    this.scene.traverse((q) => {
      if (q.isMesh && q.cast && q.material.depth) {
        sw.push([q, q.material]);
        q.material = q.material.depth;
      }
    });
    r.setRenderTarget(this.sh);
    r.compile(this.scene, this.sun);
    for (const [q, m] of sw) q.material = m;
    const m = this.R.quad.material;
    this.R.quad.material = this.tone;
    r.setRenderTarget(T8);
    r.compile(this.R.qs, this.R.qc);
    this.R.quad.material = m;
    r.setRenderTarget(was);
    T.dispose();
    T8.dispose();
  }
  // what stands in the picture: pieces round o, people, an engine; and how wide it is
  things(s, o) {
    const at = (x, y) => ({ x: o.x + x, y: o.z + y }),
      P = (k, x = 0, y = 0) => {
        const q = Object.assign(new Piece(), { p: at(x, y), hp: 1, hp_max: 1, id: 0, look: {} }, k);
        q.fit?.();
        q.hp = q.hp_max;
        return q;
      },
      out = [];
    let r = 2.4,
      tall = 2;
    if (s.build) {
      const q = P({ kind: 'house', sub: s.build, mat: 'wood', level: s.level || (s.build === 'house' ? 2 : 1), lot: s.lot || 0, angle: 0.0, ...(s.era && { era: s.era }) });
      out.push(q);
      r = Math.max(q.w, q.d) * 0.62 + 0.5;
      tall = Math.max(1.6, Math.min(q.w, q.d) * 0.8);
      tall += { watchtower: 4.6, bell: 3.4, mill: 1.8, smokehouse: 1, chapel: 1, tavern: 0.6, house: 0.4, scriptorium: 0.8 }[s.build] || 0;
      if (wonder_kind(s.build)) {
        tall = wonder_top(q) * 0.96;
        if (q.level < 9) q.id = 1;
      }
    } else if (s.block) {
      r = 4.3;
      tall = s.tall || 4;
    } else if (s.tower) {
      const q = P({
        kind: 'tower',
        shape: s.tower,
        roof: s.roof || 'open',
        arm: s.arm || 'archers',
        h: s.tower === 'wide' ? 6 : 8,
        top: 'battlements',
      });
      out.push(q);
      r = q.w * 0.5 + 1.8;
      tall = q.h + (s.roof && s.roof !== 'open' ? 3 : 1.4);
    } else if (s.keep) {
      const q = P({ kind: 'keep', sub: 'square', stage: s.keep });
      out.push(q);
      r = q.w * 0.62 + 1;
      tall = q.h + 4;
    } else if (s.wall || s.gate) {
      const w = s.wall || 'stone',
        top = s.top || 'battlements',
        h = s.h || 2.6,
        W = (a, b) => P({ kind: 'wall', mat: w, top, h, a: at(a, 0), b: at(b, 0), angle: 0 });
      if (s.gate) {
        const g = P({ kind: 'gate', sub: s.gate, top: 'battlements', a: at(-2, 0), b: at(2, 0), angle: 0, open: true });
        const d = g.w / 2;
        out.push(W(-d - 3, -d), g, W(d, d + 3));
        r = 5.7;
        tall = g.h + 1.2;
      } else {
        out.push(W(-3.6, -1.2), W(-1.2, 1.2), W(1.2, 3.6));
        r = 4.3;
        tall = h + 0.6;
      }
    } else if (s.trap) {
      const q = P({ kind: 'trap', sub: s.trap });
      out.push(q);
      r = Math.max(q.w, q.d) * 0.7 + 0.4;
      tall = 0.8;
    } else if (s.engine) {
      r = s.engine === 'tower' ? 2.9 : s.engine === 'thrower' ? 2.9 : 2.3;
      tall = s.engine === 'tower' ? 5.4 : s.engine === 'thrower' ? 3.8 : s.engine.includes('ladder') ? 1.2 : 2;
    } else if (s.unit && this.machine.size(s.unit)) {
      const z = this.machine.size(s.unit);
      r = wide(z) / 2 + 0.5;
      tall = Math.max(1.05, z.h);
    } else if (s.unit) {
      r = RIDE.has(s.unit) ? 1.75 : 1.3;
      tall = RIDE.has(s.unit) ? 1.5 : s.unit === 'pike' ? 1.5 : 1.0;
    }
    return { out, r, tall };
  }
  draw(s, w = 300, h = 210) {
    const key = JSON.stringify(s) + w + 'x' + h,
      old = this.kept.get(key);
    if (old) return old;
    if (!this.scene) this.make();
    const st = this.stage,
      r = this.R.r,
      eye = st.cam.camera.position,
      o = V(eye.x, eye.y - 1.6, eye.z - 5),
      keep = {};
    for (const k in LAMP) {
      keep[k] = U[k].value;
      U[k].value = LAMP[k];
    }
    for (const k in LIGHT) {
      keep[k] = U[k].value.clone();
      U[k].value.copy(LIGHT[k]);
    }
    for (const k of ['uSh']) keep[k] = U[k].value;
    const shM = U.uShM.value.clone(),
      foc = U.uFocus.value.clone(),
      ptr = U.uPtr.value.w,
      wasTarget = r.getRenderTarget(),
      clear = r.getClearAlpha();
    U.uPtr.value.w = 0;
    U.uFocus.value.copy(o);
    try {
      const { out, r: R, tall } = this.things(s, o),
        look = this.look || {
          stone: 'sand',
          timber: 'oak',
          roof: 'red',
          c1: 'navy',
          c2: 'gold',
          sign: 'heron',
          banner: 'long',
          crown: 'square',
          window: 'slit',
        };
      this.kit.begin();
      for (const q of out) for (const [k, a] of compose(q, look, o.y, { torch: 0, reach: 3 }).out) this.kit.add(k, a);
      if (s.block) for (const [k, a] of block_rows(s.block, o, look)) this.kit.add(k, a); // a painted district (blocks.js)
      if (out.length > 1)
        for (const j of joints(out)) {
          const m = pier(j, () => look, o.y);
          if (m) for (const [k, a] of m) this.kit.add(k, a);
        }
      this.kit.end();
      this.floor.n = 0;
      this.floor.mat(new THREE.Matrix4().compose(o, new THREE.Quaternion(), V(R, 1, R)), 0, 0.3, 0, 1, 1, 1, -1);
      this.floor.end();
      if (s.build === 'farm') {
        const q = out[0],
          n = 9;
        for (let i = 0; i < n; i++)
          this.crop.mat(
            new THREE.Matrix4().compose(
              V(o.x + (i / (n - 1) - 0.5) * q.w * 0.66, o.y, o.z + q.d * 0.04),
              new THREE.Quaternion(),
              V(1, 0.9 + (0.2 * (i % 3)) / 2, q.d * 0.5),
            ),
            0,
            (i * 0.31) % 1,
            0,
            1,
            1,
            1,
            -1,
          );
      }
      this.crop.end();
      const world = { height: () => o.y, pieces: new Map(), look };
      if (s.unit) {
        const z = this.machine.size(s.unit),
          who = z ? z.man : s.unit;
        if (!KINDS.includes(who)) (KINDS.push(who), cutNow(who));
        if (z) {
          const x = 0.36; // the machine to the right, the man to the left of it
          this.machine.show(s.unit, V(o.x + Math.cos(EYE) * x, o.y, o.z - Math.sin(EYE) * x), TURN, look);
        } else this.machine.clear();
        const m = z ? -(wide(z) / 2 + 0.02) : 0,
          L = z
            ? [[Math.cos(EYE) * m + 0.1, -Math.sin(EYE) * m + 0.25, 0.7]]
            : RIDE.has(s.unit)
              ? [
                  [-0.45, 0.1, 0.35],
                  [0.62, -0.45, 0.5],
                ]
              : [
                  [0, 0.32, 0.25],
                  [-0.62, -0.22, 0.55],
                  [0.6, -0.26, 0.0],
                ],
          n = L.length,
          b = { w: world, t: 3, kinds: KINDS, n, engines: [], shots: [], fires: [], events: [], groups: [], night: false };
        for (const k of ['px', 'py', 'pz', 'qx', 'qy', 'qz', 'face', 'hp', 'act_t']) b[k] = new Float32Array(n);
        for (const k of ['kind', 'team', 'act', 'group']) b[k] = new Uint8Array(n);
        L.forEach(([x, z, f], i) => {
          b.px[i] = b.qx[i] = o.x + x;
          b.py[i] = b.qy[i] = o.z + z;
          b.pz[i] = b.qz[i] = o.y;
          b.face[i] = f;
          b.hp[i] = 1;
          b.kind[i] = KINDS.indexOf(who);
          b.team[i] = ['raider', 'bowman', 'footman', 'armoured'].includes(s.unit) ? 1 : 0;
        });
        this.men.start(b);
        for (let i = 0; i < 4; i++) this.men.draw(b, 1, 0.05);
      } else {
        this.men.clear();
        this.machine.clear();
      }
      if (s.engine) {
        const b = {
          w: world,
          t: 0,
          quiet: 1,
          engines: [
            {
              id: 1,
              kind: s.engine,
              p: { x: o.x, y: o.z + (s.engine.includes('ladder') ? 1.2 : 0) },
              y: 0,
              angle: 0.7,
              hp: 100,
              hp_max: 100,
              state: 'wait',
              crew: 4,
              t0: 9,
              top: null,
              look: null,
            },
          ],
          fires: [],
        };
        this.siege.start(b);
        this.siege.draw(b, 1, 0.05);
      } else this.siege.clear();
      const c = this.sun,
        d = R + tall * 0.5 + 1,
        mid = V(o.x, o.y + tall * 0.45, o.z);
      c.left = c.bottom = -d * 1.3;
      c.right = c.top = d * 1.3;
      c.position.copy(mid).addScaledVector(U.uSun.value, 50);
      c.lookAt(mid);
      c.updateMatrixWorld();
      c.updateProjectionMatrix();
      U.uShM.value.copy(bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
      const sw = [];
      this.scene.traverse((q) => {
        if (!q.isMesh) return;
        sw.push([q, q.material, q.visible]);
        if (q.cast && q.visible && q.material.depth) q.material = q.material.depth;
        else q.visible = false;
      });
      U.uSh.value = this.sh.depthTexture;
      r.setRenderTarget(this.sh);
      r.clear(true, true, false);
      const own = U.uSh.value;
      U.uSh.value = keep.uSh;
      r.render(this.scene, c);
      U.uSh.value = own;
      for (const [q, m, v] of sw) {
        q.material = m;
        q.visible = v;
      }
      const a = w / h,
        cam = this.cam,
        half = Math.max((R * 1.04) / a, (tall * 0.96 + R * 0.62) / 2),
        dist = half / Math.tan((cam.fov * Math.PI) / 360) + R * 0.55,
        pitch = 0.42,
        yaw = EYE;
      cam.aspect = a;
      cam.updateProjectionMatrix();
      const look2 = V(o.x, o.y + tall * 0.4, o.z);
      cam.position.set(
        look2.x + Math.sin(yaw) * Math.cos(pitch) * dist,
        look2.y + Math.sin(pitch) * dist,
        look2.z + Math.cos(yaw) * Math.cos(pitch) * dist,
      );
      cam.lookAt(look2);
      cam.updateMatrixWorld();
      const T = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }),
        T8 = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
      r.setClearColor(0, 0);
      r.setRenderTarget(T);
      r.clear();
      r.render(this.scene, cam);
      this.tone.uniforms.t.value = T.texture;
      const q = this.R.quad.material;
      this.R.quad.material = this.tone;
      r.setRenderTarget(T8);
      r.clear();
      r.render(this.R.qs, this.R.qc);
      this.R.quad.material = q;
      const px = new Uint8Array(w * h * 4);
      r.readRenderTargetPixels(T8, 0, 0, w, h, px);
      T.dispose();
      T8.dispose();
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const g = cv.getContext('2d'),
        im = g.createImageData(w, h);
      for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
      g.putImageData(im, 0, 0);
      this.kept.set(key, cv);
      if (this.kept.size > 40) this.kept.delete(this.kept.keys().next().value);
      return cv;
    } finally {
      for (const k in LAMP) U[k].value = keep[k];
      for (const k in LIGHT) U[k].value.copy(keep[k]);
      U.uSh.value = keep.uSh;
      U.uShM.value.copy(shM);
      U.uFocus.value.copy(foc);
      U.uPtr.value.w = ptr;
      r.setClearColor(0, clear);
      r.setRenderTarget(wasTarget);
    }
  }
}
