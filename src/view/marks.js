// What the player's orders look like on the ground: a ring under each chosen man, a line to where a group goes, the line you are dragging, a flag with the number of each group,
// and bars for health and nerve; for an army on the land its ring, its way and the place it goes to.
// class Orders: new Orders(scene) · set({selected:[group ids], army: id, line:{a, b} or null, keys:{1:[ids]}}) · battle(b, mix, dt) and land(campaign, dt, march) once a picture · clear()
import * as THREE from 'three';
import { U, DECL } from './gl.js';
import { warm, ownerLook, eyeAt } from './fx.js';
import { WarLand } from './war_land.js';
import { SHIPS } from '../sim/ships.js';
import { row_of } from '../sim/units.js';
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
// ---- flat on the ground: kind 0 ring, 1 dash of a line, 2 goal, 3 spot in a drag line, 4 a still bar, 5 a cross, 6 soft colour under a man, 7 an arrow head
class Flat {
  constructor(scene, cap) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    this.cap = cap;
    this.n = 0;
    this.g = g;
    this.b = ['iA', 'iB', 'iC'].map((k) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, a);
      return a;
    });
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -12,
      uniforms: U,
      vertexShader: `${DECL} in vec4 iA,iB,iC; out vec2 q; out vec4 c; flat out vec2 k; void main(){ q=position.xz; c=iB; k=iC.xy; float s=sin(iC.z),o=cos(iC.z); vec2 e=q*vec2(iA.w*iC.w,iA.w); vec3 p=iA.xyz+vec3(o*e.x+s*e.y,.07,-s*e.x+o*e.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader: `${DECL} in vec2 q; in vec4 c; flat in vec2 k; out vec4 o; void main(){ float r=length(q),w=fwidth(r)*1.2,f; if(k.x<.5){ float a=smoothstep(.98,.98-w-.04,r); f=a*smoothstep(.80-w,.84,r)+a*.10; } else if(k.x<1.5){ vec2 e=abs(q); float t=q.y*.5+.5; f=smoothstep(1.,.7,e.x)*smoothstep(1.,.85,e.y)*(.75+.25*sin(uTime*5.-k.y*1.4)); } else if(k.x<2.5){ float u=fract(uTime*.6); f=smoothstep(.10,.03,abs(r-.86))+smoothstep(.12,.0,abs(r-u*.8))*(1.-u)*.8+smoothstep(.20,.12,r); } else if(k.x<3.5) f=smoothstep(.95,.70,r)*.9; else if(k.x<4.5){ vec2 e=abs(q),v=fwidth(q)*1.5; f=smoothstep(1.,.96-v.x,e.x)*smoothstep(1.,.90-v.y,e.y)*(.70+.30*smoothstep(.55,.80,e.y)); } else if(k.x>6.5){ float e=abs(q.x)+q.y*.62-.60; f=smoothstep(.06,-.02,e)*smoothstep(-.52,-.44,e+.0)*step(-.75,q.y)+.35*smoothstep(-.44,-.52,e)*step(-.75,q.y); } else if(k.x>5.5) { f=(1.-smoothstep(.25,1.,r))*(1.-.45*uNight); } else { vec2 e=abs(vec2(q.x+q.y,q.x-q.y))*.7071; float d=min(e.x,e.y); f=smoothstep(.17,.12,d)*smoothstep(.98,.90,r)+.55*smoothstep(.30,.17,d)*smoothstep(1.,.90,r)*.4; } f*=c.a; if(f<.01) discard; vec3 g=c.rgb*(.35+.9*dot(uSkyA+uSunC*.6,vec3(.33))+uNight*.5)*(1.-.84*uSnow); o=vec4(g,min(1.,f*(1.+.8*uSnow))); }`,
    });
    this.me = new THREE.Mesh(g, m);
    this.me.frustumCulled = false;
    this.me.renderOrder = 6.2; // over the sea (5.9)
    scene.add(this.me);
    warm(this.me, (n) => (g.instanceCount = n));
  }
  put(x, y, z, s, r, g, b, a, kind = 0, seed = 0, yaw = 0, wide = 1) {
    if (this.n >= this.cap) return;
    const i = this.n++ * 4,
      [A, B, C] = this.b;
    A.array[i] = x;
    A.array[i + 1] = y;
    A.array[i + 2] = z;
    A.array[i + 3] = s;
    B.array[i] = r;
    B.array[i + 1] = g;
    B.array[i + 2] = b;
    B.array[i + 3] = a;
    C.array[i] = kind;
    C.array[i + 1] = seed;
    C.array[i + 2] = yaw;
    C.array[i + 3] = wide;
  }
  end() {
    const n = this.n;
    this.g.instanceCount = this.me.cold ? Math.max(1, n) : n;
    this.me.busy = n > 0;
    this.me.visible = n > 0 || !!this.me.cold;
    if (n)
      for (const a of this.b) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * 4);
        a.needsUpdate = true;
      }
    this.n = 0;
  }
}
// the soft colour under every man of a fight: written once a step of the game, moved between two steps by the chip
class Under {
  constructor(scene, cap) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    this.g = g;
    this.mix = { value: 1 };
    this.at = { value: new THREE.Vector2() };
    this.me = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -12,
        uniforms: { ...U, uMix: this.mix, uAt: this.at },
        // iA: where he was, where he is · iB: heights, size, colour (0 mine, 1 theirs, 2 theirs and aimed at) and how strong
        vertexShader: `${DECL} in vec4 iA,iB; uniform float uMix; uniform vec2 uAt; out vec2 q; flat out vec4 c; void main(){ q=position.xz; float k=floor(iB.w); c=vec4(k<.5?vec3(.16,.42,1.):k<1.5?vec3(1.,.13,.05):vec3(1.,.2,.05),fract(iB.w)); vec2 at=mix(iA.xy,iA.zw,uMix)+uAt; gl_Position=projectionMatrix*modelViewMatrix*vec4(at.x+q.x*iB.z,mix(iB.x,iB.y,uMix)+.04,at.y+q.y*iB.z,1.); }`,
        fragmentShader: `${DECL} in vec2 q; flat in vec4 c; out vec4 o; void main(){ float f=(1.-smoothstep(.25,1.,length(q)))*(1.-.45*uNight)*c.a; if(f<.01) discard; vec3 g=c.rgb*(.35+.9*dot(uSkyA+uSunC*.6,vec3(.33))+uNight*.5)*(1.-.84*uSnow); o=vec4(g,min(1.,f*(1.+.8*uSnow))); }`,
      }),
    );
    this.me.frustumCulled = false;
    this.me.renderOrder = 2.99;
    this.room(cap);
    scene.add(this.me);
    warm(this.me, (n) => (g.instanceCount = n));
    this.t = -1;
    this.n = 0;
  }
  room(cap) {
    this.cap = cap;
    this.d?.array && this.g.dispose();
    this.d = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * 8), 8, 1);
    this.d.setUsage(THREE.DynamicDrawUsage);
    this.g.setAttribute('iA', new THREE.InterleavedBufferAttribute(this.d, 4, 0));
    this.g.setAttribute('iB', new THREE.InterleavedBufferAttribute(this.d, 4, 4));
  }
  draw(b, mix, off, you, aim, far, w) {
    this.mix.value = mix;
    this.at.value.set(off.x, off.y);
    // the men have moved, or the eye has: the colour is stronger from far away
    if (b.t === this.t && Math.abs(far - this.far) < 0.02 && aim.size === this.aims) return;
    this.t = b.t;
    this.far = far;
    this.aims = aim.size;
    if (b.n > this.cap) this.room(b.n + 256);
    const D = this.d.array;
    let n = 0;
    for (let i = 0; i < b.n; i++) {
      if (b.act[i] >= 9) continue;
      const mine = b.team[i] === you,
        hot = !mine && aim.has(b.group[i]),
        x = b.px[i],
        y = b.py[i],
        z = b.pz[i];
      SPOT.x = x;
      SPOT.y = y;
      if (!hot && z > 0.4 && z > Math.max(w.height(SPOT), -0.1) + 0.5) continue; // not on a wall
      const o = n++ * 8;
      D[o] = b.qx[i];
      D[o + 1] = b.qy[i];
      D[o + 2] = x;
      D[o + 3] = y;
      D[o + 4] = b.qz[i];
      D[o + 5] = z;
      D[o + 6] = (MOUNT.has(b.kinds?.[b.kind[i]] ?? b.kind[i]) ? 1.15 : 0.7) * (1 + 0.25 * far);
      D[o + 7] = (mine ? 0 : hot ? 2 : 1) + (hot ? 0.42 : (mine ? 0.08 : 0.13) + (mine ? 0.1 : 0.19) * far);
    }
    this.n = n;
    this.show();
    if (n) {
      this.d.clearUpdateRanges();
      this.d.addUpdateRange(0, n * 8);
      this.d.needsUpdate = true;
    }
  }
  show() {
    const n = this.n;
    this.g.instanceCount = this.me.cold ? Math.max(1, n) : n;
    this.me.busy = n > 0;
    this.me.visible = n > 0 || !!this.me.cold;
  }
  none() {
    if (this.n || this.t !== -1) {
      this.n = 0;
      this.t = -1;
      this.show();
    }
  }
}
const SPOT = { x: 0, y: 0 };
// ---- small shields that face you: number or sign of the kind, and two bars under it
let atlas = null;
const ICON = [
  'archer',
  'spear',
  'swords',
  'knight',
  'mason',
  'crew',
  'raider',
  'bowman',
  'footman',
  'armoured',
  'digger',
  'captain',
  'guard',
  'redlord',
  'lord',
  'hero_ysolt',
  'hero_bram',
  'hero_wren',
  'ram',
  'tower',
  'thrower',
  'ladder',
  'shield',
  'crossbow',
  'pike',
  'rider',
  'scout',
  'sapper',
  'white',
  // ships by their work: sea.js
  'escort',
  'main',
  'siege',
  'under',
  'carry',
  'carrier',
  // later ages, by what they are: see later()
  'tank',
  'robot',
  'fieldgun',
  'rifle',
];
const SHIP_K = 2.2, // a ring round a ship is so much wider
  sea_icon = (kind) => ICON.indexOf(SHIPS[kind]?.[2]);
// soldiers of the later ages have no sign of their own: a tank, a robot, a gun, a rider, a rifle
const steel = (kind) => row_of(kind)?.body === 'steel',
  later = (kind) => {
    const r = row_of(kind);
    return !r ? 0 : ICON.indexOf(r.body === 'steel' ? 'tank' : /bot$/.test(kind) ? 'robot' : r.body === 'gun' ? 'fieldgun' : r.body === 'horse' ? 'rider' : r.age > 1 ? 'rifle' : 'footman');
  };
const LIFT = 0.85;
function paintAtlas() {
  if (atlas) return atlas;
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = g.strokeStyle = '#fff';
  g.lineCap = g.lineJoin = 'round';
  const cell = (i, f) => {
      g.save();
      g.translate((i % 8) * 128 + 64, ((i / 8) | 0) * 128 + 64);
      f();
      g.restore();
    },
    L = (w, ...p) => {
      g.lineWidth = w;
      g.beginPath();
      p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    },
    F = (...p) => {
      g.beginPath();
      p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fill();
    },
    A = (x, y, r, a = 0, b = 7, w = 0) => {
      g.beginPath();
      g.arc(x, y, r, a, b);
      if (w) {
        g.lineWidth = w;
        g.stroke();
      } else g.fill();
    };
  for (let i = 0; i < 10; i++)
    cell(i, () => {
      g.font = '700 104px Georgia, "Times New Roman", serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(i), 0, 6);
    });
  const sword = () => {
      L(12, [-30, 34], [26, -34]);
      L(10, [-34, 10], [-8, 34]);
    },
    bow = () => {
      A(-22, 0, 46, -1.15, 1.15, 9);
      L(4, [-3, -42], [-3, 42]);
      L(7, [-36, 0], [40, 0]);
      F([44, 0], [24, -11], [24, 11]);
    },
    spear = () => {
      L(8, [-34, 40], [22, -24]);
      F([40, -44], [10, -32], [28, -12]);
    },
    hammer = () => {
      L(11, [-28, 38], [12, -10]);
      g.save();
      g.translate(16, -16);
      g.rotate(-0.7);
      g.fillRect(-32, -16, 64, 30);
      g.restore();
    },
    axe = () => {
      L(10, [-24, 42], [14, -36]);
      F([6, -40], [44, -34], [38, 8], [-2, -16]);
    },
    helm = () => {
      F([-30, 38], [-32, -10], [-18, -36], [0, -42], [18, -36], [32, -10], [30, 38]);
      g.fillStyle = '#000';
      g.fillRect(-24, -8, 48, 9);
      g.fillRect(-4, -8, 8, 44);
      g.fillStyle = '#fff';
    },
    crown = () => F([-40, 32], [-44, -22], [-20, 4], [0, -36], [20, 4], [44, -22], [40, 32]),
    // a hull half as long as w, and what stands on it
    hull = (w, on) => {
      F([-w - 6, 10], [w + 6, 10], [w - 8, 34], [-w + 6, 34]);
      on();
    },
    star = () =>
      F(
        ...Array.from({ length: 10 }, (_, i) => {
          const r = i % 2 ? 17 : 44,
            a = (i * Math.PI) / 5;
          return [Math.sin(a) * r, -Math.cos(a) * r];
        }),
      );
  const D = {
    archer: bow,
    bowman: bow,
    spear,
    footman: spear,
    swords: sword,
    raider: axe,
    armoured: axe,
    guard: sword,
    mason: hammer,
    crew: () => {
      A(0, 0, 38, 0, 7, 10);
      for (let i = 0; i < 4; i++) L(7, [Math.cos(i * 0.785) * 34, Math.sin(i * 0.785) * 34], [-Math.cos(i * 0.785) * 34, -Math.sin(i * 0.785) * 34]);
    },
    digger: () => {
      L(10, [-32, -38], [8, 8]);
      F([-6, 20], [20, -6], [42, 30], [34, 42]);
    },
    captain: helm,
    redlord: crown,
    lord: crown,
    hero_ysolt: star,
    hero_bram: () => {
      star();
    },
    hero_wren: star,
    knight: () => {
      F([-26, 46], [-24, 8], [-44, 14], [-50, 0], [-20, -30], [-14, -46], [0, -34], [30, -20], [38, 46]);
    },
    ram: () => {
      L(20, [-40, 0], [24, 0]);
      F([48, 0], [24, -18], [24, 18]);
      L(6, [-26, -30], [-26, 0]);
      L(6, [10, -30], [10, 0]);
      L(8, [-38, -32], [24, -32]);
    },
    tower: () => {
      F([-26, 44], [-20, -20], [20, -20], [26, 44]);
      for (const x of [-22, -4, 14]) g.fillRect(x - 4, -40, 14, 22);
    },
    thrower: () => {
      L(9, [-30, 42], [0, -4], [30, 42]);
      L(10, [-38, 24], [36, -36]);
      A(38, -38, 12);
    },
    ladder: () => {
      L(8, [-18, 46], [-12, -46]);
      L(8, [18, 46], [12, -46]);
      for (let y = -32; y < 44; y += 18) L(7, [-15, y], [15, y]);
    },
    shield: () => F([-34, -38], [34, -38], [32, 8], [0, 46], [-32, 8]),
    crossbow: () => {
      L(12, [0, -40], [0, 44]);
      g.beginPath();
      g.moveTo(-46, 4);
      g.quadraticCurveTo(-34, -30, 0, -30);
      g.quadraticCurveTo(34, -30, 46, 4);
      g.lineWidth = 10;
      g.stroke();
      L(4, [-46, 4], [0, 16], [46, 4]);
    },
    pike: () => {
      for (const x of [-26, 0, 26]) {
        L(6, [x - 14, 46], [x + 8, -28]);
        F([x + 14, -48], [x - 1, -28], [x + 15, -24]);
      }
    },
    rider: () => {
      F([-22, 46], [-20, 12], [-40, 18], [-46, 4], [-18, -24], [-12, -40], [0, -29], [24, -14], [32, 46]);
      L(5, [14, -46], [46, -30]);
      L(5, [22, -30], [46, -14]);
    },
    white: () => {
      L(9, [-26, 46], [-26, -46]);
      g.beginPath();
      g.moveTo(-26, -44);
      g.bezierCurveTo(-4, -60, 10, -26, 42, -42);
      g.lineTo(36, 6);
      g.bezierCurveTo(8, 20, -4, -12, -26, 4);
      g.fill();
    },
    scout: () => {
      g.beginPath();
      g.moveTo(-50, 0);
      g.quadraticCurveTo(0, -48, 50, 0);
      g.quadraticCurveTo(0, 48, -50, 0);
      g.lineWidth = 9;
      g.stroke();
      A(0, 0, 15);
    },
    escort: () => hull(24, () => F([-4, -34], [30, 4], [-4, 4])),
    main: () => hull(46, () => (F([-26, -30], [2, 4], [-26, 4]), F([6, -46], [40, 4], [6, 4]))),
    siege: () => hull(40, () => (L(13, [-14, 4], [16, -26]), A(28, -38, 8))),
    under: () => {
      g.beginPath();
      g.ellipse(0, 12, 46, 15, 0, 0, 7);
      g.fill();
      L(9, [-6, 0], [-6, -22], [8, -22]);
      L(5, [-46, 40], [-22, 34], [0, 40], [22, 34], [46, 40]);
    },
    carry: () => hull(46, () => [-24, 0, 24].forEach((x) => (A(x, -20, 8), F([x - 9, 4], [x - 6, -10], [x + 6, -10], [x + 9, 4])))),
    carrier: () => {
      F([-52, -2], [54, -2], [40, 12], [-44, 12]);
      F([-36, 16], [34, 16], [24, 34], [-28, 34]);
      F([22, -34], [26, -6], [-10, -6]);
      L(6, [-24, -34], [6, -20]);
    },
    tank: () => {
      F([-50, 6], [50, 6], [38, 36], [-38, 36]);
      F([-26, 0], [-18, -24], [14, -24], [22, 0]);
      L(10, [14, -14], [56, -20]);
    },
    robot: () => {
      F([-22, -46], [22, -46], [22, -18], [-22, -18]);
      F([-34, -12], [34, -12], [24, 22], [-24, 22]);
      L(11, [-14, 24], [-18, 50]);
      L(11, [14, 24], [18, 50]);
    },
    fieldgun: () => {
      L(14, [-14, 10], [48, -26]);
      L(9, [-14, 14], [-50, 40]);
      A(-6, 20, 22);
    },
    rifle: () => {
      L(8, [-20, 14], [46, -36]);
      F([-14, 4], [-4, 18], [-38, 46], [-50, 28]);
    },
    sapper: () => {
      L(9, [-30, -40], [12, 12]);
      F([-2, 20], [22, -4], [44, 24], [42, 44], [22, 46]);
      L(8, [34, -14], [34, -30]);
      F([34, -50], [24, -34], [34, -24], [44, -34]);
    },
  };
  ICON.forEach((k, i) => cell(16 + i, D[k] || star));
  atlas = new THREE.CanvasTexture(c);
  atlas.flipY = false;
  atlas.colorSpace = THREE.NoColorSpace;
  atlas.anisotropy = 4;
  return atlas;
}
class Badges {
  constructor(scene, cap) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.cap = cap;
    this.n = 0;
    this.g = g;
    this.b = ['iA', 'iB', 'iC', 'iD'].map((k) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, a);
      return a;
    });
    const u = { ...U, uIcon: { value: paintAtlas() } };
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      uniforms: u,
      vertexShader: `${DECL} in vec4 iA,iB,iC,iD; out vec2 q; out vec4 a,b,c; flat out float t; void main(){ t=iD.z; if(t>2.5){ vec4 v=modelViewMatrix*vec4(iA.xyz,1.); float z=-v.z; vec2 g=iB.xy,n=normalize(vec2(g.y,-g.x)+1e-5); float h=position.y*.5+.5; q=vec2(position.x,h); a=iC; b=iC; c=iD; v.xy+=g*h+n*position.x*z*.0011*(1.+1.2*h); gl_Position=projectionMatrix*v; return; } q=position.xy*vec2(1.,1.36)-vec2(0.,.36); a=iB; b=iC; c=iD; vec4 v=modelViewMatrix*vec4(iA.xyz,1.); float s=clamp(iA.w*.26,-v.z*.0145*iA.w,-v.z*.030*iA.w); if(t>.5&&t<1.5) v.x+=s*.07*sin(uTime*31.+iA.x); v.xy+=position.xy*vec2(1.,1.36)*s+vec2(0.,1.45*s); gl_Position=projectionMatrix*v; }`,
      fragmentShader: `${DECL} uniform sampler2D uIcon; in vec2 q; in vec4 a,b,c; flat in float t; out vec4 o; float box(vec2 p,vec2 h,float r){ vec2 d=abs(p)-h+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
        float seg(vec2 p,vec2 a,vec2 b){ vec2 e=b-a; return length(p-a-e*clamp(dot(p-a,e)/dot(e,e),0.,1.)); }
        void main(){ if(t>2.5){ o=vec4(a.rgb,c.w*.85*smoothstep(1.,.5,abs(q.x))); return; } vec2 p=q; float s=max(abs(p.x)*1.02-.70,abs(p.y-.12)-.80); s=max(s,(abs(p.x)*.78-p.y*.62)-.56); float w=fwidth(q.y)*1.3; vec4 r=vec4(0.); float e=smoothstep(w,-w,s-.06); r=mix(r,vec4(.045,.035,.03,.92),e); r=mix(r,vec4(b.rgb*(b.a>.5?1.:.80),1.),smoothstep(w,-w,s+(b.a>.5?-.0:.03))); r=mix(r,vec4(a.rgb,1.),smoothstep(w,-w,s+.13)); if(t>.5&&t<1.5){ float g=.5+.5*sin(uTime*7.); r=mix(vec4(1.,.16,.05,(.35+.65*g)*smoothstep(.26,.04,s-.06)),r,e);  } vec2 t2=(vec2(p.x,-(p.y-.14))/1.30)*.5+.5; if(t2.x>0.&&t2.x<1.&&t2.y>0.&&t2.y<1.){ float i=a.w; vec2 u=(vec2(mod(i,8.),floor(i/8.))+t2)/8.; float k=textureGrad(uIcon,u,dFdx(p)*.048,dFdy(p)*.048).r; r=mix(r,vec4(b.rgb,1.),smoothstep(.35,.65,k)*e); }
          for(int j=0;j<2;j++){ float y=-1.10-float(j)*.30; vec2 z=p-vec2(0.,y); float d=box(z,vec2(.92,.115),.05); r=mix(r,vec4(.035,.028,.025,.92),smoothstep(w,-w,d)); float v=j==0?c.x:c.y; vec3 k=j==0?mix(vec3(.85,.16,.08),vec3(.36,.72,.22),smoothstep(.25,.7,v)):mix(vec3(.80,.35,.12),vec3(.42,.66,.95),smoothstep(.2,.55,v)); if(j==1&&v<.3) k*=.65+.5*sin(uTime*8.); float n=box(z+vec2(.86*(1.-v),0.),vec2(.86*v,.065),.02); r=mix(r,vec4(k,1.),smoothstep(w,-w,n)*step(.01,v)); }
          if(t>1.5||t>.5&&c.y<-.5){ vec2 z=p-vec2(.66,.66); float d=length(z)-.31; r=mix(r,vec4(.05,.03,.025,.95),smoothstep(w,-w,d)); r=mix(r,vec4(.78,.10,.05,1.),smoothstep(w,-w,d+.06)); float k=min(min(seg(z,vec2(-.15,-.15),vec2(.16,.16)),seg(z,vec2(.15,-.15),vec2(-.16,.16)))-.030,min(seg(z,vec2(-.17,-.04),vec2(-.04,-.17)),seg(z,vec2(.17,-.04),vec2(.04,-.17)))-.022); r=mix(r,vec4(1.,.95,.82,1.),smoothstep(w,-w,k)); } r.a*=c.w; if(r.a<.01) discard; o=vec4(pow(r.rgb,vec3(1.3))*1.05,r.a); }`,
    });
    this.me = new THREE.Mesh(g, m);
    this.me.frustumCulled = false;
    this.me.renderOrder = 20;
    scene.add(this.me);
    warm(this.me, (n) => (g.instanceCount = n));
  }
  stem(x, y, z, dx, dy, c, a) {
    if (this.n >= this.cap) return;
    const i = this.n++ * 4,
      [A, B, C, D] = this.b;
    A.array.set([x, y, z, 0], i);
    B.array.set([dx, dy, 0, 0], i);
    C.array.set([c[0], c[1], c[2], 0], i);
    D.array.set([0, 0, 3, a], i);
  }
  put(x, y, z, s, c1, icon, c2, on, health, nerve, a = 1, state = 0) {
    if (this.n >= this.cap) return;
    const i = this.n++ * 4,
      [A, B, C, D] = this.b;
    A.array.set([x, y, z, s], i);
    B.array.set([c1[0], c1[1], c1[2], icon], i);
    C.array.set([c2[0], c2[1], c2[2], on ? 1 : 0], i);
    D.array.set([health, nerve, state, a], i);
  }
  end() {
    Flat.prototype.end.call(this);
  }
}
const MOUNT = new Set(['knight', 'rider']),
  GO = [1.0, 0.86, 0.42],
  HIT = [1.0, 0.3, 0.14],
  LINE = [0.62, 0.95, 0.55],
  unit = (v) => (v === undefined || v === null ? 1 : v > 1.001 ? clamp(v / 100, 0, 1) : clamp(v, 0, 1));
export class Orders {
  constructor(scene) {
    this.flat = new Flat(scene, 2400);
    this.under = new Under(scene, 1024);
    this.badge = new Badges(scene, 160);
    this.o = { selected: [] };
    this.sel = new Set();
    this.hp = new Map();
    this.b = null;
    this.tag = new Map();
  }
  set(o) {
    this.o = o || {};
    this.sel = new Set(this.o.selected || []);
  }
  clear() {
    this.b = null;
    this.pins = [];
    this.hp.clear();
    this.tag.clear();
    this.under.none();
    this.flat.end();
    this.badge.end();
  }
  // a dashed line that lies on the ground, running from a to b
  line(w, a, b, c, x0, y0, al = 0.8) {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d < 0.8) return;
    const n = Math.min(70, Math.ceil(d / 0.95)),
      yaw = Math.atan2(b.x - a.x, b.y - a.y);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        x = a.x + (b.x - a.x) * t,
        y = a.y + (b.y - a.y) * t;
      this.flat.put(x + x0, Math.max(w.height({ x, y }), -0.1), y + y0, (d / n) * 0.32, ...c, al, 1, i, yaw, 0.34);
    }
  }
  // points are inside the battle, so everything is moved by its place on the land
  battle(b, mix, dt, flags = false) {
    if (b !== this.b) {
      this.clear();
      this.b = b;
    }
    const w = b.w || b.world,
      F = this.flat,
      off = b.off || { x: 0, y: 0 },
      X = off.x,
      Y = off.y,
      S = this.sel,
      e = eyeAt(),
      you = b.you ?? 0,
      h = (x, y) => Math.max(w.height({ x, y }), -0.1);
    // whom each group fights, a few times a second
    this.fT = (this.fT ?? 0) - dt;
    if (this.fT <= 0 || !this.vs) {
      this.fT = 0.4;
      this.vs = this.contacts(b);
    }
    const dist = this.cam ? Math.hypot(e.x - U.uFocus.value.x, e.y - U.uFocus.value.y, e.z - U.uFocus.value.z) : 40,
      ringA = 0.62 - 0.4 * ss(18, 44, dist),
      far = ss(12, 46, dist),
      aim = (this.aim ??= new Set());
    aim.clear();
    for (const g of b.groups)
      if (g && S.has(g.id)) {
        const o = g.order,
          v = this.vs.get(g.id);
        if (o && o.do === 'attack' && o.group !== undefined) aim.add(o.group);
        else if (v?.foe >= 0 && v.n > 1) aim.add(v.foe);
      }
    if (flags || b.sea) this.under.none(); // ships: sea_view.js
    else this.under.draw(b, mix, off, you, aim, far, w);
    if (!flags && S.size && !b.sea)
      for (let i = 0; i < b.n; i++) {
        if (b.act[i] >= 10 || !S.has(b.group[i])) continue;
        const x = b.qx[i] + (b.px[i] - b.qx[i]) * mix,
          y = b.qy[i] + (b.py[i] - b.qy[i]) * mix;
        F.put(x + X, b.pz[i], y + Y, MOUNT.has(b.kinds?.[b.kind[i]] ?? b.kind[i]) ? 0.62 : 0.36, ...GO, ringA);
      }
    if (!flags && !b.sea) this.shapes(b, mix, h, X, Y, far);
    const keys = {};
    for (const k in this.o.keys || {}) for (const id of this.o.keys[k] || []) keys[id] = +k;
    let nth = 0;
    const pins = (this.pins = []);
    const look = [0, 1].map((s) => ownerLook(b.owner?.[s] ?? (s === you ? 'you' : ''), b.land || w));
    for (const g of b.groups) {
      if (!g || !(g.alive > 0) || !g.p) continue;
      const side = g.side ?? g.team ?? 1,
        mine = side === you,
        on = S.has(g.id);
      if (mine) nth++;
      if (on && g.order && !flags) {
        const o = g.order,
          q =
            o.do === 'attack' && o.group !== undefined
              ? b.groups.find((x) => x.id === o.group)?.p
              : o.piece
                ? w.pieces?.get?.(o.piece)?.p || o.p
                : o.p,
          bad = o.do === 'attack' || o.do === 'storm' || o.do === 'ram' || o.do === 'ladder' || o.do === 'charge';
        if (q && q.x !== undefined) {
          const c = bad ? HIT : GO;
          this.line(w, g.p, q, c, X, Y);
          if (Math.hypot(q.x - g.p.x, q.y - g.p.y) > 0.8) {
            if (!bad && !g.engine && g.men?.length > 1 && g.way) this.stand(g, q, h, X, Y, c);
            else F.put(q.x + X, h(q.x, q.y), q.y + Y, 0.8, ...c, 0.95, 2);
          }
        }
      }
      // where the flag stands: over the middle of the group, moving softly
      let T = this.tag.get(g.id);
      if (!T) this.tag.set(g.id, (T = { x: g.p.x, y: g.p.y, a: 0 }));
      const k = 1 - Math.exp(-dt * 7);
      T.x += (g.p.x - T.x) * k;
      T.y += (g.p.y - T.y) * k;
      const dE = Math.hypot(T.x + X - e.x, T.y + Y - e.z),
        show = mine || on || dE < 60;
      T.a += ((show ? 1 : 0) - T.a) * Math.min(1, dt * 6 + 0.02);
      if (T.a < 0.03) continue;
      const eng = g.engine ? ICON.indexOf(g.engine) : -1,
        own = b.sea ? sea_icon(g.kind) : ICON.indexOf(g.kind),
        kind = eng >= 0 ? eng : Math.max(0, b.sea || own >= 0 ? own : later(g.kind)),
        big = !b.sea && steel(g.kind), // machines are found at a glance: their own sign, and larger
        num = big ? 0 : (keys[g.id] ?? (mine && nth <= 9 ? nth : 0)),
        L = look[side] || look[1],
        run = g.state === 'rout',
        nv = unit(g.nerve),
        v = this.vs.get(g.id),
        state = run ? 0 : nv < 0.32 ? 1 : v && v.n > 1 ? 2 : 0;
      const health = g.health !== undefined ? unit(g.health) : clamp(g.alive / Math.max(1, g.n0 || g.alive), 0, 1);
      pins.push({
        id: g.id,
        mine,
        T,
        x: T.x + X,
        z: T.y + Y,
        y: h(T.x, T.y) + (b.sea ? SHIP_K : big ? 1.9 : MOUNT.has(g.kind) ? 1.5 : 0.95),
        k: (mine ? (on ? 1.2 : 1.05) : 0.84) * (big ? 1.3 : 1),
        stem: L.c2,
        al: T.a * (run ? 0.8 : 1),
        rest: [
          run ? [0.3, 0.29, 0.28] : L.c1,
          run ? 16 + ICON.indexOf('white') : mine && num ? num : 16 + kind,
          run ? [0.95, 0.94, 0.9] : L.c2,
          on && !run,
          health,
          nv,
          T.a * (run ? 0.8 : mine || on ? 1 : 0.92),
          state,
        ],
      });
    }
    this.spread(pins, dt);
    for (const p of pins) if (p.S) this.badge.stem(p.ax, p.ay, p.az, p.u, p.v + p.S * p.d * 0.12, p.stem, p.al);
    for (const p of pins) this.badge.put(p.x, p.y, p.z, p.k, ...p.rest);
    if (!flags) {
      this.drag(w, X, Y);
      this.wish(w, X, Y);
    }
    this.flat.end();
    this.badge.end();
  }
  // group -> the group most of its men strike at, and how many do
  contacts(b) {
    const M = new Map(),
      f = b.foe;
    if (!f) return M;
    for (let i = 0; i < b.n; i++) {
      if (b.act[i] !== 3) continue;
      const j = f[i];
      if (j === undefined || j < 0 || j >= b.n) continue;
      const g = b.group[i],
        q = b.group[j];
      let m = M.get(g);
      if (!m) M.set(g, (m = { n: 0, foe: -1, c: new Map() }));
      m.n++;
      const k = (m.c.get(q) || 0) + 1;
      m.c.set(q, k);
      if (m.foe < 0 || k > m.c.get(m.foe)) m.foe = q;
    }
    return M;
  }
  // the ground a group will stand on: as wide and as deep as its line, with an arrow the way it will face
  stand(g, q, h, X, Y, c) {
    const n = g.men.length,
      wide = clamp(g.wide || Math.ceil(Math.sqrt(n * 2.2)), 1, n),
      gap = g.gap || 0.8,
      w = Math.max(1, (wide - 1) * gap + 0.9),
      d = Math.max(0.8, (Math.ceil(n / wide) - 1) * gap + 0.9),
      fc = g.order.face,
      a = fc && fc.x !== undefined ? Math.atan2(fc.x, fc.y) : Math.atan2(q.x - g.p.x, q.y - g.p.y),
      s = Math.sin(a),
      k = Math.cos(a),
      at = (u, v) => [q.x + k * u + s * v, q.y - s * u + k * v],
      bar = (A, B, r) => {
        const P = at(...A),
          Q = at(...B),
          L = Math.hypot(Q[0] - P[0], Q[1] - P[1]),
          m = Math.max(1, Math.ceil(L / 1.6)),
          yaw = Math.atan2(Q[0] - P[0], Q[1] - P[1]);
        for (let i = 0; i < m; i++) {
          const t = (i + 0.5) / m,
            x = P[0] + (Q[0] - P[0]) * t,
            y = P[1] + (Q[1] - P[1]) * t;
          this.flat.put(x + X, h(x, y) + 0.02, y + Y, (L / m) * 0.51, ...c, 0.95, 4, 0, yaw, r / ((L / m) * 0.51));
        }
      };
    const v = d / 2;
    bar([-w / 2, v], [w / 2, v], 0.15);
    bar([-w / 2, v], [-w / 2, -v], 0.06);
    bar([w / 2, v], [w / 2, -v], 0.06);
    bar([-w / 2, -v], [w / 2, -v], 0.06);
    const [x, y] = at(0, v + 0.95);
    this.flat.put(x + X, h(x, y) + 0.03, y + Y, 0.62, ...c, 1, 7, 0, a, 1);
  }
  // the shape a chosen group stands in, drawn round its feet: a bar for a line, an arrow head for a wedge, three thick sides for a shield wall, scattered spots for loose men
  shapes(b, mix, h, X, Y, far = 0) {
    const S = this.sel;
    if (!S.size) return;
    const G = (this.fg ??= new Map());
    G.clear();
    for (const g of b.groups)
      if (S.has(g.id) && g.form && g.alive > 0 && !(this.vs?.get(g.id)?.n > 2))
        G.set(g.id, { g, n: 0, x: 0, y: 0, s: 0, c: 0, u0: 9e9, u1: -9e9, v0: 9e9, v1: -9e9 });
    if (!G.size) return;
    const pos = (i, o) => {
        o[0] = b.qx[i] + (b.px[i] - b.qx[i]) * mix;
        o[1] = b.qy[i] + (b.py[i] - b.qy[i]) * mix;
      },
      o = [0, 0];
    for (let i = 0; i < b.n; i++) {
      if (b.act[i] >= 9) continue;
      const q = G.get(b.group[i]);
      if (!q) continue;
      pos(i, o);
      q.n++;
      q.x += o[0];
      q.y += o[1];
      q.s += Math.sin(b.face[i]);
      q.c += Math.cos(b.face[i]);
    }
    for (const q of G.values()) {
      if (!q.n) continue;
      q.x /= q.n;
      q.y /= q.n;
      let T = this.tag.get(q.g.id);
      const a = Math.atan2(q.s, q.c);
      if (T) {
        if (T.fa === undefined) T.fa = a;
        const d = a - T.fa;
        T.fa += (d - Math.round(d / 6.28318) * 6.28318) * 0.12;
        q.a = T.fa;
      } else q.a = a;
      q.sn = Math.sin(q.a);
      q.cs = Math.cos(q.a);
    }
    for (let i = 0; i < b.n; i++) {
      if (b.act[i] >= 9) continue;
      const q = G.get(b.group[i]);
      if (!q || !q.n) continue;
      pos(i, o);
      const dx = o[0] - q.x,
        dy = o[1] - q.y,
        u = dx * q.cs - dy * q.sn,
        v = dx * q.sn + dy * q.cs;
      if (Math.hypot(u, v) > 14) continue;
      q.u0 = Math.min(q.u0, u);
      q.u1 = Math.max(q.u1, u);
      q.v0 = Math.min(q.v0, v);
      q.v1 = Math.max(q.v1, v);
    }
    for (const q of G.values()) {
      if (!q.n || q.u1 < q.u0) continue;
      const m = MOUNT.has(q.g.kind) ? 1.35 : 0.75,
        u0 = q.u0 - m * 0.8,
        u1 = q.u1 + m * 0.8,
        v0 = q.v0 - m,
        v1 = q.v1 + m,
        w = u1 - u0,
        at = (u, v) => [q.x + q.cs * u + q.sn * v, q.y - q.sn * u + q.cs * v],
        bar = (a, c, r) => {
          const A = at(...a),
            B = at(...c),
            L = Math.hypot(B[0] - A[0], B[1] - A[1]),
            k = Math.max(1, Math.ceil(L / 2.2)),
            yaw = Math.atan2(B[0] - A[0], B[1] - A[1]);
          for (let i = 0; i < k; i++) {
            const t = (i + 0.5) / k,
              x = A[0] + (B[0] - A[0]) * t,
              y = A[1] + (B[1] - A[1]) * t;
            this.flat.put(x + X, h(x, y) + 0.02, y + Y, (L / k) * 0.51, ...GO, 0.55 - 0.2 * far, 4, 0, yaw, (r * 0.6) / ((L / k) * 0.51));
          }
        };
      const f = q.g.form;
      if (f === 'wedge') {
        const c = (u0 + u1) / 2,
          dp = Math.min(3.2, w * 0.42);
        bar([u0 - 0.1, v1 - dp * 0.55], [c, v1 + dp * 0.45], 0.13);
        bar([c, v1 + dp * 0.45], [u1 + 0.1, v1 - dp * 0.55], 0.13);
      } else if (f === 'shields') {
        bar([u0, v1], [u1, v1], 0.2);
        bar([u0, v1], [u0, v0], 0.12);
        bar([u1, v1], [u1, v0], 0.12);
        bar([u0, v0], [u1, v0], 0.08);
      } else if (f === 'loose') {
        const k = clamp(Math.round(w / 1.5), 3, 9);
        for (let i = 0; i <= k; i++)
          for (const v of [v1, v0]) {
            const [x, y] = at(u0 + (w * i) / k + (v === v0 ? (w / k) * 0.5 * (i < k ? 1 : 0) : 0), v);
            this.flat.put(x + X, h(x, y), y + Y, 0.17, ...GO, 0.9, 3);
          }
      } else bar([u0, v1], [u1, v1], 0.13);
    }
  }
  // No shield lies on another, of either side. It works in the picture itself: each shield is pulled to the men it belongs to and pushed off the others; it starts from where it stood a picture ago, so nothing jumps.
  // pins: {id, mine, x, y, z, k} = the men it belongs to; here they get their place, and s = half a width for a distance of 1
  spread(L, dt) {
    const c = this.cam;
    if (!L.length || !c) return;
    const M = c.matrixWorldInverse.elements,
      W = c.matrixWorld.elements,
      pull = 1 - Math.exp(-dt * 6);
    for (const p of L) {
      p.ax = p.x;
      p.ay = p.y;
      p.az = p.z;
      const x = M[0] * p.x + M[4] * p.y + M[8] * p.z + M[12],
        y = M[1] * p.x + M[5] * p.y + M[9] * p.z + M[13],
        z = -(M[2] * p.x + M[6] * p.y + M[10] * p.z + M[14]);
      p.d = z;
      if (z < 0.5) {
        p.S = 0;
        continue;
      }
      p.S = clamp((p.k * 0.26) / z, 0.0145 * p.k, 0.03 * p.k);
      const near = ss(2.2, 5, z);
      p.al *= near;
      p.rest[6] *= near;
      p.X0 = x / z;
      p.Y0 = y / z + p.S * (1.45 + LIFT);
      const T = p.T;
      if (T.ox === undefined) {
        T.ox = 0;
        T.oy = 0;
      }
      T.ox -= T.ox * pull;
      T.oy -= T.oy * pull;
      p.X = p.X0 + T.ox;
      p.Y = p.Y0 + T.oy;
      p.w = p.mine ? 0.3 : 0.7;
    }
    const Q = L.filter((p) => p.S > 0).sort((a, b) => a.X0 - b.X0 || a.id - b.id);
    // the pushing goes over all pairs up to 40 times, so it works on plain rows of numbers
    const n = Q.length;
    if (!(this.row?.length >= n * 4)) this.row = new Float64Array(n * 8);
    const R = this.row;
    for (let i = 0; i < n; i++) {
      const p = Q[i];
      R[i * 4] = p.X;
      R[i * 4 + 1] = p.Y;
      R[i * 4 + 2] = p.S;
      R[i * 4 + 3] = p.w;
    }
    let bad = true;
    for (let t = 0; t < 40 && bad; t++) {
      bad = false;
      for (let i = 0; i < n * 4; i += 4)
        for (let j = i + 4; j < n * 4; j += 4) {
          const s = R[i + 2] + R[j + 2],
            dx = R[j] - R[i],
            nx = s - Math.abs(dx);
          if (nx <= 1e-6) continue;
          const dy = R[j + 1] - R[i + 1],
            ny = s * 1.32 - Math.abs(dy);
          if (ny <= 1e-6) continue;
          bad = true;
          const k = R[i + 3] + R[j + 3];
          if (nx <= ny * 1.5) {
            const d = (dx || 1e-6) > 0 ? nx : -nx;
            R[i] -= ((d * R[i + 3]) / k) * 1.02;
            R[j] += ((d * R[j + 3]) / k) * 1.02;
          } else {
            const d = (dy || 1e-6) > 0 ? ny : -ny;
            R[i + 1] -= ((d * R[i + 3]) / k) * 1.02;
            R[j + 1] += ((d * R[j + 3]) / k) * 1.02;
          }
        }
    }
    for (let i = 0; i < n; i++) {
      Q[i].X = R[i * 4];
      Q[i].Y = R[i * 4 + 1];
    }
    // a knot that did not come loose: one after another goes to the nearest free spot
    if (bad) {
      const F = [];
      for (const p of [...Q].sort((a, b) => b.mine - a.mine || a.id - b.id)) {
        const free = (x, y) => F.every((o) => Math.abs(o.X - x) >= (o.S + p.S) * 0.999 || Math.abs(o.Y - y) >= (o.S + p.S) * 1.319);
        if (!free(p.X, p.Y)) {
          let best = null,
            bd = 1e9;
          for (const o of F) {
            const s = o.S + p.S;
            for (const [x, y] of [
              [o.X - s, p.Y],
              [o.X + s, p.Y],
              [p.X, o.Y + s * 1.32],
              [p.X, o.Y - s * 1.32],
              [o.X - s, o.Y],
              [o.X + s, o.Y],
              [o.X, o.Y + s * 1.32],
            ]) {
              const d = (x - p.X) ** 2 + (y - p.Y) ** 2;
              if (d < bd && free(x, y)) {
                bd = d;
                best = [x, y];
              }
            }
          }
          if (best) [p.X, p.Y] = best;
        }
        F.push(p);
      }
    }
    for (const p of Q) {
      p.T.ox = p.X - p.X0;
      p.T.oy = p.Y - p.Y0;
      const u = p.T.ox * p.d,
        v = (p.T.oy + LIFT * p.S) * p.d;
      p.x += W[0] * u + W[4] * v;
      p.y += W[1] * u + W[5] * v;
      p.z += W[2] * u + W[6] * v;
      p.s = p.S * Math.hypot(p.x - W[12], p.y - W[13], p.z - W[14]);
      p.u = u;
      p.v = v;
    }
  }
  // where the pointer would send them: {way:[{x,y}], to:{x,y}, bad}
  wish(w, X = 0, Y = 0) {
    const o = this.o,
      c = o.bad || o.ok === false ? HIT : GO,
      H = (x, y) => Math.max(w.height({ x: x - X, y: y - Y }), -0.1);
    if (o.way?.length > 1)
      for (let i = 1; i < o.way.length; i++) {
        const a = o.way[i - 1],
          b = o.way[i],
          d = Math.hypot(b.x - a.x, b.y - a.y),
          n = Math.min(60, Math.ceil(d / 1.1)),
          yaw = Math.atan2(b.x - a.x, b.y - a.y);
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n,
            x = a.x + (b.x - a.x) * t,
            y = a.y + (b.y - a.y) * t;
          this.flat.put(x, H(x, y), y, (d / n) * 0.32, ...c, 0.7, 1, k, yaw, 0.34);
        }
      }
    if (o.to) this.flat.put(o.to.x, H(o.to.x, o.to.y), o.to.y, 0.9, ...c, 0.95, 2);
  }
  drag(w, X, Y) {
    const l = this.o.line,
      a = l?.a || l?.from || l?.[0],
      b = l?.b || l?.to || l?.[1];
    if (!a || !b) return;
    const land = l.land !== false,
      col = l.ok === false || this.o.bad ? HIT : LINE,
      ox = land ? 0 : X,
      oy = land ? 0 : Y,
      d = Math.hypot(b.x - a.x, b.y - a.y),
      n = clamp(Math.round(d / 0.62), 1, 90),
      H = (x, y) => Math.max(w.height(land && X | Y ? { x: x - X, y: y - Y } : { x, y }), -0.1);
    if (l.n > 0) {
      const r = clamp(Math.floor(d / 0.75) + 1, 1, l.n),
        ux = d ? (b.x - a.x) / d : 1,
        uy = d ? (b.y - a.y) / d : 0,
        s = l.flip ? -1 : 1;
      for (let i = 0; i < Math.min(l.n, 300); i++) {
        const u = r > 1 ? ((i % r) / (r - 1)) * d : d / 2,
          q = ((i / r) | 0) * 0.8 * s,
          x = a.x + ux * u + uy * q,
          y = a.y + uy * u - ux * q;
        this.flat.put(x + ox, H(x, y), y + oy, 0.24, ...col, 0.9, 3);
      }
    } else
      for (let i = 0; i <= n; i++) {
        const x = a.x + ((b.x - a.x) * i) / n,
          y = a.y + ((b.y - a.y) * i) / n;
        this.flat.put(x + ox, H(x, y), y + oy, 0.21, ...col, 0.95, 3);
      }
    if (d > 1.2) {
      const mx = (a.x + b.x) / 2,
        my = (a.y + b.y) / 2,
        nx = (b.y - a.y) / d,
        ny = -(b.x - a.x) / d;
      for (let i = 0; i < 3; i++)
        this.flat.put(
          mx + nx * (0.7 + i * 0.55) + ox,
          H(mx, my),
          my + ny * (0.7 + i * 0.55) + oy,
          0.3 - 0.06 * i,
          ...col,
          0.9,
          1,
          i,
          Math.atan2(nx, ny),
          0.8 - 0.2 * i,
        );
    }
  }
  // the chosen army on the land
  land(c, dt, march, more = false) {
    const w = c.land,
      a = this.o.army && c.armies.get(this.o.army),
      s = march.arms.get(this.o.army);
    if (a && s && !a.fight) {
      const e = eyeAt(),
        h = (x, y) => Math.max(w.height({ x, y }), -0.1),
        d = Math.hypot(s.x - e.x, h(s.x, s.y) - e.y, s.y - e.z),
        k = clamp(d / 50, 1, 4);
      if (!a.sea) this.flat.put(s.x, h(s.x, s.y), s.y, 1.3 * k, ...GO, 0.9); // fleets: sea_view.js
      const P = [{ x: s.x, y: s.y }, ...(a.path || [])],
        bad = ['storm', 'surround', 'raid', 'night', 'take', 'attack'].includes(a.order?.do),
        col = bad ? HIT : GO;
      let left = 0,
        n = 0;
      const step = 1.5 * k;
      for (let i = 1; i < P.length && n < 320; i++) {
        const A = P[i - 1],
          B = P[i],
          l = Math.hypot(B.x - A.x, B.y - A.y);
        if (l < 0.01) continue;
        const yaw = Math.atan2(B.x - A.x, B.y - A.y);
        let q = step - left;
        while (q <= l && n < 320) {
          const x = A.x + ((B.x - A.x) * q) / l,
            y = A.y + ((B.y - A.y) * q) / l;
          if (n > 0) this.flat.put(x, h(x, y), y, 0.46 * k, ...col, 0.85, 1, n, yaw, 0.34);
          n++;
          q += step;
        }
        left = (left + l) % step;
      }
      const g = P.at(-1);
      if (P.length > 1) this.flat.put(g.x, h(g.x, g.y), g.y, 1.1 * k, ...col, 0.95, 2);
    }
    WarLand.marks(c, this.flat, march, this.o.army, GO);
    this.wish(w);
    if (!more) {
      this.flat.end();
      this.badge.end();
    }
  }
}
