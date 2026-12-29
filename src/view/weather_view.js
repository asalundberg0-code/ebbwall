// The weather as it is drawn: what falls and blows near the eye, clouds over the lands where the weather is bad when you look from far up, lightning.
// One mesh, one draw call, one shader for all of it: near the eye its quads are drops, flakes, grains of sand or ash; from far up some of them are clouds.
//   new WeatherView(stage)   .start(c) a campaign begins, .off() none   .look(given) -> the kind the light goes by   .frame(dt, dist)   .hear(sound)
// The light of each kind is a row in render.js (lightAt). In the full game the sky is that of the land you look at (sim/sky.js), in a fight that of the fight.
import * as THREE from 'three';
import { U, DECL } from './gl.js';
import { flashes, flash_ok } from './age_look.js';
import { kind_at } from '../sim/sky.js';
import { REGION_ORDER } from '../sim/earth.js';

const MOST = 3600,
  PUFFS = 14, // clouds over one land
  UP = 150, // tiles: from here on up you see the clouds from above
  STAY = 0.35; // seconds the eye must rest beyond a border before the light changes
// n quads · fall, drift tiles a second · long 0 = round · wide · swirl · box tiles · al · sheet: how many of them are wide veils of it · c colour, times the light of the sky
const FALL = {
  rain: { n: 2600, fall: 15, drift: 2.4, long: 0.55, wide: 0.0007, swirl: 0, box: 34, al: 0.36, c: [1, 1, 1] },
  storm: { n: 3600, fall: 17, drift: 8.5, long: 0.8, wide: 0.0008, swirl: 0, box: 34, al: 0.42, c: [1, 1, 1.05] },
  snow: { n: 3400, fall: 1.9, drift: 0.9, long: 0, wide: 0.0038, swirl: 0.5, box: 44, al: 0.95, c: [1.5, 1.5, 1.5] },
  blizzard: { n: 3600, fall: 3.4, drift: 11, long: 0, wide: 0.0042, swirl: 0.8, box: 44, al: 0.95, sheet: 90, c: [1.35, 1.4, 1.5] },
  dust: { n: 3600, fall: 0.5, drift: 13, long: 0.2, wide: 0.0011, swirl: 0.6, box: 44, al: 0.75, sheet: 110, c: [1.25, 0.86, 0.5] },
  ashfall: { n: 3000, fall: 0.9, drift: 0.7, long: 0, wide: 0.0034, swirl: 0.7, box: 44, al: 0.95, sheet: 25, c: [0.17, 0.155, 0.155] },
  fog_ice: { n: 2000, fall: 0.12, drift: 0.8, long: 0, wide: 0.0018, swirl: 0.35, box: 48, al: 0.85, sheet: 70, c: [1.15, 1.3, 1.5] },
  mist: { n: 90, fall: 0, drift: 0.7, long: 0, wide: 0.001, swirl: 0.3, box: 48, al: 0.8, sheet: 90, c: [1.15, 1.18, 1.2] },
};
// colour and thickness of the clouds seen from above
const CLOUD = {
  rain: [0.5, 0.56, 0.66, 0.62],
  storm: [0.27, 0.31, 0.4, 0.85],
  snow: [0.95, 0.98, 1.05, 0.7],
  blizzard: [0.82, 0.88, 1, 0.88],
  mist: [0.86, 0.88, 0.9, 0.42],
  fog_ice: [0.82, 0.92, 1.05, 0.5],
  dust: [0.98, 0.72, 0.42, 0.72],
  ashfall: [0.36, 0.33, 0.34, 0.7],
};
const toward = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

export class WeatherView {
  constructor(stage) {
    this.stage = stage;
    this.c = null;
    this.kind = this.given = 'clear';
    this.shown = ''; // what the quads are now
    this.al = 0;
    this.at = -1; // the land you look at
    this.gone = 0;
    this.flash = 0;
    this.next = 6;
    this.clap = -1;
    this.sum = '';
    const g = (this.geo = new THREE.InstancedBufferGeometry()),
      r = new Float32Array(MOST * 3);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < r.length; i++) {
      const s = Math.sin(i * 12.9898) * 43758.5453;
      r[i] = s - Math.floor(s);
    }
    g.setAttribute('iR', new THREE.InstancedBufferAttribute(r, 3));
    g.setAttribute('iP', (this.puffs = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4)));
    g.setAttribute('iC', (this.tints = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4)));
    g.instanceCount = 0;
    this.u = {
      wA: { value: new THREE.Vector4() }, // fall, drift, long, wide
      wB: { value: new THREE.Vector4() }, // swirl, box, how much of it, 1 = clouds
      wD: { value: new THREE.Vector2(1, 0) }, // where the wind blows to
      wC: { value: new THREE.Vector4(1, 1, 1, 0) }, // colour, how many are veils
    };
    const m = (this.me = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        uniforms: { ...U, ...this.u },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: `${DECL} uniform vec4 wA,wB,wC; uniform vec2 wD; in vec3 iR; in vec4 iP,iC; out float k; out vec2 q0; flat out vec4 vI; void main(){ q0=vec2(position.x,position.y*2.-1.); vI=iC; vec3 c=cameraPosition,w;
 if(wB.w>.5){ vec2 a=iP.xy+wD*sin(uTime*.05+iP.w*6.)*7.; w=vec3(a.x+q0.x*iP.z*1.25,30.+iP.w*5.,a.y+q0.y*iP.z); vI.w*=wB.z; k=iP.w; }
 else { vec3 B=vec3(wB.y,wB.y*.5,wB.y),q=iR*B; float sp=.85+.3*iR.z; q.y-=uTime*wA.x*sp; q.xz+=wD*uTime*wA.y*sp+wB.x*vec2(sin(uTime*.9+iR.z*40.),cos(uTime*.7+iR.y*40.)); q=mod(q-c+B*.5,B)-B*.5+c;
  vec3 v=normalize(q-c),d=normalize(vec3(-wD.x*wA.y,wA.x,-wD.y*wA.y)),s=normalize(cross(d,v)); float L=length(q-c);
  if(wA.z>0.) w=q+d*position.y*wA.z+s*position.x*max(.004,L*wA.w); else { float z=max(wA.w*8.5,L*wA.w)*(.7+.7*iR.y); w=q+cross(v,s)*q0.y*z+s*q0.x*z; }
  k=(1.-smoothstep(wB.y*.35,wB.y*.5,L))*smoothstep(3.,wA.z>0.?9.:5.,L)*(wA.z>0.?1.-position.y*.8:1.)*wB.z; 
  vI=vec4(0.,iR.xy,0.); if(float(gl_InstanceID)<wC.w){ vI.x=1.; vec3 h=vec3(wD.x,0.,wD.y); w=q+h*q0.x*7.+cross(v,h)*q0.y*2.6; k=(1.-smoothstep(wB.y*.35,wB.y*.5,L))*smoothstep(6.,14.,L)*wB.z; } }
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
        fragmentShader: `${DECL} uniform vec4 wA,wB,wC; in float k; in vec2 q0; flat in vec4 vI; out vec4 o; void main(){ float r2=dot(q0,q0);
 if(wB.w>.5){ if(r2>1.) discard; vec2 u=q0*.16+k*7.3; float n=texture(uNa,u+uTime*.0012).r*.62+texture(uNa,u*2.7-uTime*.002).g*.38,f=smoothstep(.12,.75,(1.-r2)*1.15+(n-.55)*1.9)*vI.w; if(f<.01) discard; o=vec4(vI.rgb*(uSkyA*.75+uSunC*.12)*(.72+.6*n),f); return; }
 if(vI.x>.5){ float n=texture(uNa,q0*vec2(.09,.05)+vI.yz).r; float f=(1.-r2)*smoothstep(.25,.8,n)*k*.8; if(r2>1.||f<.01) discard; o=vec4((uSkyA*1.25+uSunC*.22)*wC.rgb,f); return; }
 float r=wA.z>0.?1.:smoothstep(1.,.25,sqrt(r2)); if(r*k<.01) discard; o=vec4((uSkyA*1.6+uSunC*.3)*wC.rgb,k*r); }`,
      }),
    ));
    m.frustumCulled = false;
    m.renderOrder = 12;
    m.visible = false;
    stage.scene.add(m);
  }
  // ---- which sky
  start(c) {
    this.off();
    if (!c.full || !c.land.region) return;
    this.c = c;
    this.spots = this.spots_of(c.land);
    this.see(9);
  }
  off() {
    this.c = null;
    this.at = -1;
    this.sum = '';
    this.kind = 'clear';
    this.flash = 0;
    this.clap = -1;
    this.high = false;
  }
  // places for the clouds of every land, spread evenly: [x, z, size, turn] ...
  spots_of(land) {
    const L = REGION_ORDER.map(() => []),
      N = land.N,
      step = 24;
    for (let j = step / 2; j < N; j += step) for (let i = step / 2; i < N; i += step) L[land.region[j * N + i]].push(i - land.HALF, j - land.HALF);
    return L.map((a) => {
      const out = [],
        n = a.length / 2;
      for (let k = 0; k < Math.min(PUFFS, n); k++) {
        const i = Math.floor(((k * 0.618034) % 1) * n),
          s = 40 + 22 * ((k * 0.7548) % 1);
        out.push([a[i * 2], a[i * 2 + 1], s, (k * 0.5698) % 1]);
      }
      return out;
    });
  }
  white(kind, id) {
    return kind === 'storm' && this.c.season === 3 && (id === 'frost' || id === 'stone') ? 'blizzard' : kind;
  }
  see(dt) {
    const c = this.c,
      s = this.stage,
      b = s.battle,
      f = s.cam.focus;
    if (b && b.sky) {
      this.kind = b.sky === 'storm' && b.snow ? 'blizzard' : b.sky;
      if (b.wind) this.u.wD.value.set(Math.sin(b.wind.a), Math.cos(b.wind.a));
      return;
    }
    if (s.cam.dist > UP + 40 || (this.high && s.cam.dist > UP + 15)) {
      this.high = true;
      this.kind = 'clear'; // from up there each land has its own, seen as clouds
      return;
    }
    this.high = false;
    const land = c.land,
      t = land.tile(f),
      at = t < 0 ? this.at : land.region[t];
    if (at !== this.at) {
      this.gone += dt;
      if (this.at >= 0 && this.gone < STAY) return;
      this.at = at;
    }
    this.gone = 0;
    const id = REGION_ORDER[this.at],
      sky = c.sky?.[id];
    this.kind = this.white(kind_at(c, f), id);
    if (sky?.wind !== undefined) this.u.wD.value.set(Math.sin(sky.a), Math.cos(sky.a));
  }
  look(given) {
    this.given = given;
    return this.c ? this.kind : given;
  }
  // ---- a picture
  frame(dt, d) {
    const s = this.stage;
    if (this.c) this.see(dt);
    const kind = this.c ? this.kind : s.hourly ? this.given : U.uWet.value > 0.3 ? 'rain' : 'clear',
      up = !!this.c && !s.battle && d > UP,
      want = up ? 'clouds' : FALL[kind] && d < 120 ? kind : '';
    if (want !== this.shown) {
      this.al = toward(this.al, 0, dt * 2.5);
      if (this.al <= 0) this.turn(want);
    } else if (want) this.al = toward(this.al, 1, dt * (up ? 2 : 0.7));
    const on = this.al > 0.01 && this.geo.instanceCount > 0;
    if (up && this.shown === 'clouds') this.clouds();
    this.me.visible = on;
    if (on) this.u.wB.value.z = this.shown === 'clouds' ? this.al * Math.min(1, (d - UP) / 60) : this.al * FALL[this.shown].al;
    this.bolt(dt, kind);
  }
  turn(want) {
    this.shown = want;
    this.sum = '';
    const F = FALL[want];
    this.geo.instanceCount = F ? F.n : 0;
    if (!F) return void (this.u.wB.value.w = want ? 1 : 0);
    this.u.wA.value.set(F.fall, F.drift, F.long, F.wide);
    this.u.wB.value.set(F.swirl, F.box, 0, 0);
    this.u.wC.value.set(...F.c, F.sheet || 0);
  }
  // written anew only when the weather of a land has changed or you have found new land
  clouds() {
    const c = this.c;
    if (++this.beat % 30 && this.sum) return;
    this.beat = 0;
    let key = c.season === 3 ? 'w' : '';
    for (const id of REGION_ORDER) key += (c.sky?.[id]?.now || '') + ',';
    key += this.stage.fog.rev;
    if (key === this.sum) return;
    this.sum = key;
    const P = this.puffs.array,
      T = this.tints.array;
    let n = 0;
    REGION_ORDER.forEach((id, r) => {
      const C = CLOUD[this.white(c.sky?.[id]?.now, id)];
      if (!C) return;
      for (const q of this.spots[r]) {
        if (this.stage.fog.hidden(q[0], q[1])) continue;
        P.set(q, n * 4);
        T.set(C, n * 4);
        n++;
      }
    });
    this.geo.instanceCount = n;
    for (const a of [this.puffs, this.tints]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * 4);
      a.needsUpdate = true;
    }
  }
  beat = 0;
  // lightning: the whole sky is light for a moment, never more often than every 7 seconds
  bolt(dt, kind) {
    const was = this.flash;
    if (kind === 'storm' && (this.next -= dt) < 0) {
      this.next = 7 + 14 * Math.random();
      this.flash = flashes.on && flash_ok(true) ? 1 : 0.4;
      this.clap = this.stage.t + 0.5 + 1.8 * Math.random();
    }
    if (!this.flash && !was) return;
    this.flash = Math.max(0, this.flash - dt * 2.6);
    const f = this.flash * this.flash * 0.85;
    U.uSkyA.value.copy(this.stage.R.now.sky);
    U.uSkyA.value.x += f * 0.8;
    U.uSkyA.value.y += f * 0.9;
    U.uSkyA.value.z += f * 1.15;
  }
  hear(sound) {
    if (this.clap < 0 || this.stage.t < this.clap) return;
    this.clap = -1;
    sound.play?.('thunder', 0.5);
  }
}
