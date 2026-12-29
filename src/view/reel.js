// The reel: motions worked out once and kept as numbers in one picture on the graphics chip. A crowd then only says "motion 12, two thirds through".
// class Reel: add(rows, fill, {loop, seam}) -> where the motion begins (its first line). fill(x, out) writes rows*4 numbers for the moment x (0..1) · get(line, x, row, i): one number back (for the few things the page itself must know)
// REEL: the lines for a vertex shader: at one moment `take(k)` gives four numbers of row k, already blended from the last motion into this one
import * as THREE from 'three';
export const FR = 32;
const W = FR + 1,
  TALL = 8192, // no picture on a chip may be taller than 16384 points: past this the motions go on in a second column
  half = THREE.DataUtils.toHalfFloat,
  full = THREE.DataUtils.fromHalfFloat;
export class Reel {
  constructor(h = 2048) {
    this.y = 0;
    this.n = 0;
    this.u = { value: null };
    this.make(h);
  }
  make(h) {
    const c = Math.ceil(h / TALL),
      d = new Uint16Array(W * h * 4),
      old = this.d;
    if (old && (this.c || 1) === c) d.set(old);
    else if (old) for (let y = 0; y < this.y; y++) d.set(old.subarray(this.o(y, 0), this.o(y, 0) + W * 4), ((y % TALL) * c + Math.floor(y / TALL)) * W * 4);
    this.c = c;
    this.u.value?.dispose();
    const t = new THREE.DataTexture(d, W * c, h / c, THREE.RGBAFormat, THREE.HalfFloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    this.d = d;
    this.h = h;
    this.u.value = t;
    this.fresh = true;
  }
  // where moment f of line y lies among the numbers
  o(y, f) {
    return (((y % TALL) * this.c + Math.floor(y / TALL)) * W + f) * 4;
  }
  // seam: this share of the loop is blended into its beginning, for motions that do not close by themselves
  add(rows, fill, o = {}) {
    if (this.y + rows > this.h) this.make(this.h * 2);
    const y = this.y,
      a = new Float32Array(rows * 4),
      b = new Float32Array(rows * 4),
      s = o.seam || 0;
    this.y += rows;
    this.n++;
    for (let f = 0; f <= FR; f++) {
      const x = o.loop && f === FR ? 0 : f / FR;
      a.fill(0);
      fill(x, a);
      if (o.loop && s && x > 1 - s) {
        b.fill(0);
        fill(x - 1, b);
        const k = (x - 1 + s) / s;
        for (let i = 0; i < a.length; i++) if (!(o.whole && o.whole(i))) a[i] += (b[i] - a[i]) * k;
      }
      for (let r = 0; r < rows; r++) for (let i = 0; i < 4; i++) this.d[this.o(y + r, f) + i] = half(a[r * 4 + i]);
    }
    const t = this.u.value;
    if (!this.fresh) for (let r = 0; r < rows; r++) t.addUpdateRange(this.o(y + r, 0), W * 4);
    t.needsUpdate = true;
    t.onUpdate = () => {
      this.fresh = false;
    };
    return y;
  }
  at(y, f, row, i) {
    return full(this.d[this.o(y + row, f) + i]);
  }
  get(y, x, row, i) {
    const q = (x - Math.floor(x)) * FR,
      f = Math.floor(q),
      a = this.at(y, f, row, i);
    return a + (this.at(y, f + 1, row, i) - a) * (q - f);
  }
}
// The numbers of one thing in a crowd: 8 x 4. Written once a step of the game (20 a second); the chip draws all that lies between.
//   aP0 place and yaw a step ago · aP1 now · aM motion, how far through it a step ago and now, the motion before · aN how far that one was, share of the new motion a step ago and now, lift of the body (a saddle)
//   aS size, seed, width, way he falls · aT first colour, bits · aU second colour, sign · aV depends on the build (men: blow a step ago, now, its way)
export const CELL = 32,
  CELLS = ['aP0', 'aP1', 'aM', 'aN', 'aS', 'aT', 'aU', 'aV'];
export const REEL = `in vec4 aP0,aP1,aM,aN,aS,aT,aU,aV; uniform float uMix; uniform vec4 uEyeT; uniform highp sampler2D uReel;
vec4 reelAt(float y,float ph,float k){ vec2 s=vec2(textureSize(uReel,0)); float l=y+k,c=floor(l/s.y); return textureLod(uReel,vec2((c*${W}.+fract(ph)*${FR}.+.5)/s.x,(l-c*s.y+.5)/s.y),0.); }
float reelBits(float y,float ph){ int h=textureSize(uReel,0).y,l=int(y+.5); return texelFetch(uReel,ivec2(l/h*${W}+int(fract(ph)*${FR}.+.5),l%h),0).w; }
vec4 take(float k){ vec4 a=reelAt(aM.x,mix(aM.y,aM.z,uMix),k); float w=mix(aN.y,aN.z,uMix); if(w<.998) a=mix(reelAt(aM.w,aN.x,k),a,w); return a; }
float bigger(vec3 at){ return 1.+uEyeT.w*smoothstep(24.,78.,distance(at,uEyeT.xyz)); }`;
