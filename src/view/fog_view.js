// The hidden map as it is drawn: clouds lie over the land nobody of yours has seen, and they part when somebody comes there. Land known but not in sight has a little less colour.
//   new FogView(stage)     .start(c) a campaign begins, .off() none; .frame(dt) every picture; .hold(to) keeps the eye near known land; .hidden(x, y) no name, tree or smoke there
// One small picture uFog, one dot a cell of sim/fog.js: r hidden, g in sight. gl.js asks it for the ground and for everything that stands on it.
import * as THREE from 'three';
import { U, DECL, FOG_GLSL } from './gl.js';
import { fog, seen } from './seen.js';
import { dt as picture } from './tex.js';
import { fog_map, fog_rev } from '../sim/fog.js';

const PART = 1.6, // seconds until the clouds have parted
  NEAR = 24, // tiles the eye may go beyond known land
  OVER = 260, // tiles of cloud beyond the edge
  STEP = 12;

export class FogView {
  constructor(stage) {
    this.stage = stage;
    this.c = null;
    this.hidden = (x, y) => this.want !== null && this.want[this.at(x, y)] === 0 && !this.open(x, y);
    this.part = null; // {x, y, r}: here the clouds stand aside while an attack is planned
    this.want = null; // 0 hidden, 1 known, 2 in sight
  }
  start(c) {
    this.off();
    const m = c.full ? fog_map(c) : null;
    if (!m || m.all) return;
    this.c = c;
    this.w = m.w;
    this.size = m.size;
    this.half = c.land.N / 2;
    this.want = m.at;
    this.rev = fog_rev(c);
    this.now = new Float32Array(m.w * m.h * 2);
    this.px = new Uint8Array(m.w * m.h * 4);
    this.near = new Int16Array(m.w * m.h);
    this.moving = false;
    for (let i = 0; i < m.at.length; i++) {
      this.now[i * 2] = m.at[i] ? 0 : 1;
      this.now[i * 2 + 1] = m.at[i] > 1 ? 1 : 0;
    }
    this.tex = picture(this.px, m.w, m.h);
    this.fill();
    this.reach();
    U.uFog.value = this.tex;
    U.uFogP.value.set(1, this.half, 1 / (m.w * m.size), m.size);
    fog.dark = this.hidden;
    seen.stale = true;
    this.sheet();
  }
  off() {
    if (!this.c) return;
    this.c = this.want = this.part = null;
    fog.dark = null;
    seen.stale = true;
    U.uFogP.value.x = 0;
    U.uFog.value = null;
    this.tex.dispose();
    this.stage.R.scene.remove(this.me);
    this.me.geometry.dispose();
    this.me.material.dispose();
    this.me = null;
  }
  at(x, y) {
    const n = this.w - 1,
      i = Math.max(0, Math.min(n, Math.floor((x + this.half) / this.size))),
      j = Math.max(0, Math.min(n, Math.floor((y + this.half) / this.size)));
    return j * this.w + i;
  }
  open(x, y) {
    const p = this.part;
    return !!p && Math.hypot(x - p.x, y - p.y) < p.r;
  }
  show(p, r) {
    if (!p && !this.part) return;
    this.part = p && { x: p.x, y: p.y, r };
    this.moving = true;
    seen.stale = true;
  }
  fill() {
    const { now, px } = this;
    for (let i = 0; i < now.length / 2; i++) {
      px[i * 4] = Math.round(now[i * 2] * 255);
      px[i * 4 + 1] = Math.round(now[i * 2 + 1] * 255);
    }
    this.tex.needsUpdate = true;
  }
  // for each cell the known one next to it, from cell to cell outwards
  reach() {
    const { near, want, w } = this,
      Q = [];
    near.fill(-1);
    for (let i = 0; i < want.length; i++)
      if (want[i]) {
        near[i] = i;
        Q.push(i);
      }
    for (let k = 0; k < Q.length; k++) {
      const i = Q[k],
        x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
        if (j >= 0 && j < near.length && near[j] < 0) {
          near[j] = near[i];
          Q.push(j);
        }
    }
  }
  frame(dt) {
    if (!this.c) return;
    this.me.material.depthWrite = U.uMap.value > 0.5; // from high up it is the paper itself, also where the sea has no ground under it
    const v = fog_rev(this.c);
    if (v !== this.rev) {
      this.rev = v;
      this.moving = true;
      seen.stale = true;
      this.reach();
    }
    if (!this.moving) return;
    const k = dt / PART,
      { now, want } = this;
    let on = false;
    for (let i = 0; i < want.length; i++) {
      const a = want[i] || (this.part && this.open(((i % this.w) + 0.5) * this.size - this.half, (Math.floor(i / this.w) + 0.5) * this.size - this.half)) ? 0 : 1,
        b = want[i] > 1 ? 1 : 0,
        o = i * 2;
      if (now[o] !== a) {
        now[o] = now[o] > a ? Math.max(a, now[o] - k) : Math.min(a, now[o] + k);
        on = true;
      }
      if (now[o + 1] !== b) {
        now[o + 1] = now[o + 1] > b ? Math.max(b, now[o + 1] - k) : Math.min(b, now[o + 1] + k);
        on = true;
      }
    }
    if (on) this.fill();
    this.moving = on;
  }
  // the eye stays near what is known; from high up one may look at the whole paper
  hold(to) {
    if (!this.c || to.dist > 190 || this.open(to.x, to.y)) return;
    const i = this.at(to.x, to.y),
      j = this.near[i];
    if (j < 0 || j === i) return;
    const s = this.size,
      h = s / 2,
      x = ((j % this.w) + 0.5) * s - this.half,
      y = (Math.floor(j / this.w) + 0.5) * s - this.half,
      dx = to.x - Math.max(x - h, Math.min(x + h, to.x)),
      dy = to.y - Math.max(y - h, Math.min(y + h, to.y)),
      d = Math.hypot(dx, dy);
    if (d <= NEAR) return;
    to.x -= dx * (1 - NEAR / d);
    to.y -= dy * (1 - NEAR / d);
  }
  // the clouds: one cloth over the whole land, high where it is dark and down on the ground at the edge
  sheet() {
    const R = this.half + OVER,
      n = Math.ceil((R * 2) / STEP) + 1,
      P = new Float32Array(n * n * 3),
      I = [];
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        P[(j * n + i) * 3] = -R + i * STEP;
        P[(j * n + i) * 3 + 2] = -R + j * STEP;
        if (i && j) {
          const a = j * n + i;
          I.push(a - n - 1, a - 1, a, a - n - 1, a, a - n);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setIndex(I);
    this.me = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        uniforms: U,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: `${DECL} uniform sampler2D uFog; uniform vec4 uFogP; out vec3 vW;
void main(){ vec2 p=position.xz; float f=smoothstep(.50,1.,textureLod(uFog,(p+uFogP.y)*uFogP.z,0.).r); vec2 t=uTime*vec2(.0009,.0005);
  float h=textureLod(uNa,p*.0051+t,0.).r*.65+textureLod(uNa,p*.0137-t,0.).g*.35; vW=vec3(p.x,f*(3.2+15.*smoothstep(.25,.75,h))-.6*(1.-f)+6.*f*uMap,p.y); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
        fragmentShader: `${DECL} ${FOG_GLSL} in vec3 vW; out vec4 o; void main(){ float f=textureLod(uFog,(vW.xz+uFogP.y)*uFogP.z,0.).r; if(f<.35) discard; vec4 n=fogNa(vW.xz,.019,vec2(uTime*.0016),distance(cameraPosition,vW)); float al=smoothstep(.42,.80,f+(n.r-.5)*.42+(n.g-.5)*.2); al*=smoothstep(.4,.62,f); if(al<.004||(uMap>.5&&al<.5)) discard; o=vec4(fogCol(vW)*al,al); }`,
      }),
    );
    this.me.frustumCulled = false;
    this.me.renderOrder = 8;
    this.stage.R.scene.add(this.me);
  }
}
