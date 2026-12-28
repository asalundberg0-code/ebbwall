// One player's run, and keeping it safe.
// Each of the three places has two files, slotN-a and slotN-b. A save always goes into the file that is NOT the newest whole one,
// and is read back before it counts, so a power cut can only ever hurt the file being written. Damaged and replaced castles are copied aside, never deleted.
import { World } from '../sim/world.js';
import { Campaign } from './which.js';

const MAGIC='EBB4';
// two 32-bit sums (cyrb53 style): enough to notice any half-written or altered file
export function sum(s) { let a=0xdeadbeef, b=0x41c6ce57; for (let i=0;i<s.length;i++) { const c=s.charCodeAt(i); a=Math.imul(a^c,2654435761); b=Math.imul(b^c,1597334677); } a=Math.imul(a^a>>>16,2246822507)^Math.imul(b^b>>>13,3266489909); b=Math.imul(b^b>>>16,2246822507)^Math.imul(a^a>>>13,3266489909); return (b>>>0).toString(16).padStart(8,'0')+(a>>>0).toString(16).padStart(8,'0'); }
export const pack=d=>{ const s=d.camp_text?JSON.stringify({ ...d, camp:0, camp_text:undefined }).replace('"camp":0',()=>'"camp":'+d.camp_text):JSON.stringify(d); return `${MAGIC} ${s.length} ${sum(s)}\n${s}`; };
export function unpack(t) { if (typeof t!=='string'||!t) return null; const i=t.indexOf('\n'), m=/^EBB4 (\d+) ([0-9a-f]{16})$/.exec(t.slice(0,i)); if (!m) return null; const s=t.slice(i+1); if (s.length!==+m[1]||sum(s)!==m[2]) return null; try { const d=JSON.parse(s); return d&&(d.world||d.camp)?d:null; } catch { return null; } }

export class Session {
  constructor(slot,mode,seed,world) { this.slot=slot; this.mode=mode; this.seed=seed; this.world=world; this.camp=null; this.flow=null; this.sum=null; this.siege=1; this.before=null; this.history=[]; this.freeN=1; this.played=0; this.saved=0; this.n=0; this.tries=0; this.cam=null; }
  static start(slot,mode,seed) { if (mode==='campaign') { const s=new Session(slot,mode,seed,null); s.camp=new Campaign(seed); s.world=s.camp.land; return s; } const w=new World(seed); w.free=mode==='free'; return new Session(slot,mode,seed,w); }
  toDict() { if (this.mode==='campaign') { if (this.flow) { this.cam=this.flow.cam(); this.sum=this.flow.sum(); } return { v:1, mode:this.mode, seed:this.seed, camp:this.flow?this.flow.toDict():this.camp.toDict(), sum:this.sum, played:this.played, saved:this.saved, n:this.n, cam:this.cam }; } return { v:1, mode:this.mode, seed:this.seed, siege:this.siege, world:this.world.toDict(), before:this.before, history:this.history, freeN:this.freeN, played:this.played, saved:this.saved, n:this.n, tries:this.tries, cam:this.cam }; }
  static fromDict(d,slot) { if (d.mode==='campaign') { const s=new Session(slot,d.mode,d.seed,null); s.camp=Campaign.fromDict(d.camp); s.world=s.camp.land; for (const k of ['sum','played','saved','n','cam']) if (d[k]!==undefined) s[k]=d[k]; return s; } const s=new Session(slot,d.mode,d.seed,World.fromDict(d.world)); for (const k of ['siege','before','history','freeN','played','saved','n','tries','cam']) if (d[k]!==undefined) s[k]=d[k]; return s; }
}

// for a save in the middle of play: the land goes in as text that is made only once (half the time of toDict)
const quick=s=>{ if (s.mode!=='campaign'||!s.camp.toText||s.flow&&!s.flow.toText) return s.toDict(); if (s.flow) { s.cam=s.flow.cam(); s.sum=s.flow.sum(); } return { v:1, mode:s.mode, seed:s.seed, camp:0, camp_text:s.flow?s.flow.toText():s.camp.toText(), sum:s.sum, played:s.played, saved:s.saved, n:s.n, cam:s.cam }; };

export class Saves {
  constructor(store,clock=()=>Date.now()) { this.store=store; this.clock=clock; this.line=Promise.resolve(); this.problem=''; }
  // reads and writes wait their turn
  queue(f) { const p=this.line.then(f); this.line=p.catch(()=>{}); return p; }
  async both(slot) { const out=[]; for (const e of ['a','b']) { const name=`slot${slot}-${e}`; let t=null; try { t=await this.store.read(name); } catch {} out.push({ name, text:t, d:unpack(t), hurt:!!t&&!unpack(t) }); } return out.sort((x,y)=>(y.d?.n??-1)-(x.d?.n??-1)); }
  save(s) { s.saved=this.clock(); const d=quick(s);     // taken now, written in turn
    return this.queue(async()=>{ try { const k=this.last?.slot===s.slot?this.last:null; this.last=null; let name, n;     // both files are read and checked once; after a whole save it is known which one is the newest
      if (k) { name=`slot${s.slot}-${k.name.endsWith('a')?'b':'a'}`; n=k.n; } else { const [best,other]=await this.both(s.slot), to=best.d?other:best; if (to.hurt) await this.aside(to,s.slot,'damaged'); name=to.name; n=best.d?.n??0; }
      s.n=d.n=Math.max(s.n,n)+1; const text=pack(d); await this.store.write(name,text); const ok=await this.store.read(name)===text; if (ok) this.last={ slot:s.slot, name, n:s.n }; return ok; } catch { return false; } }); }
  aside(f,slot,why) { return this.store.write(`slot${slot}-${why}-${this.clock()}-${f.name.slice(-1)}`,f.text); }
  load(slot) { return this.queue(async()=>{ this.last=null; const fs=await this.both(slot); let s=null; const hurt=fs.filter(f=>f.hurt);
      for (const f of fs) if (f.d) { try { s=Session.fromDict(f.d,slot); s.n=f.d.n; break; } catch { hurt.push(f); } }
      for (const f of hurt) { try { await this.aside(f,slot,'damaged'); await this.store.write(f.name,''); } catch {} }
      if (s&&hurt.length) s.note='One save file was damaged and has been put aside. This is your newest whole castle.';
      if (!s&&hurt.length) this.problem=`The castle in place ${slot} was damaged and could not be read. It has been put aside, not deleted. You can start a new one there.`;
      return s; }); }
  // for the title: nothing on disk changes
  peek(slot) { return this.queue(async()=>{ const [f,g]=await this.both(slot); if (!f.d) return f.hurt||g.hurt?{ slot, bad:true }:{ slot, empty:true }; const d=f.d; if (d.mode==='campaign') return { slot, mode:d.mode, played:d.played, saved:d.saved, sum:d.sum, look:d.sum?.look }; return { slot, mode:d.mode, siege:d.siege, played:d.played, saved:d.saved, look:d.world.look, pieces:d.world.pieces.length }; }); }
  async all() { return [await this.peek(1),await this.peek(2),await this.peek(3)]; }
  async latest() { let b=0,t=-1; for (const p of await this.all()) if (p.saved>t) { t=p.saved; b=p.slot; } return b; }
  // a replaced castle goes aside first
  clear(slot) { return this.queue(async()=>{ this.last=null; for (const f of await this.both(slot)) if (f.text) { await this.aside(f,slot,'old'); await this.store.write(f.name,''); } }); }
}

export const DEFAULTS={ master:.8, sfx:.8, music:.6, air:.7, sharp:'auto', cool:false, setv:1, arrive:true, edge:false, calm:true, fightcam:true, shake:true, war:1, tips:true, talk:'normal', scenes:true, nearmap:true, mapview:'places', seen:[] };
export async function loadSettings(store) { const out=structuredClone(DEFAULTS); try { const d=JSON.parse(await store.read('settings')||'{}'); for (const k in out) if (typeof d[k]===typeof out[k]) out[k]=d[k]; if (!d.setv&&out.sharp==='low') out.sharp='auto'; /* once: the soft picture was a cure for the old slowness */ out.setv=1; } catch {} if (![1,2,4,8,16].includes(out.war)) out.war=1; return out; }
export const saveSettings=(store,s)=>Promise.resolve(store.write('settings',JSON.stringify(s))).catch(()=>{});
