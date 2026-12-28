// All sound of the game. Nothing is loaded: synth.js makes every sound, score.js holds the music, band.js plays it, town.js is the city and the land, hear.js tells what is going on.
// The game needs: mood({..}) or mood(state, danger), play(name, loudness, pitch, side), cue(name), play_events(events, focus, dist, yaw), tick(dt). An unknown name does nothing.
import { Bank, synth } from './bank.js';
import { Band } from './band.js';
import { Town } from './town.js';
import { KINDS } from '../sim/battle.js';
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v, R=Math.random, pick=(...L)=>L[R()*L.length|0];
export const NAMES=Object.keys(synth.TAKES);
const LIMIT={ battle:26, city:12, screen:8 }, BEASTS=new Set(['moo','baa','pig','hen','cock','dog','bakebell','bubble']), HORNS=new Set(['horn_near','horn_far','danger','retreat','horn_raid','horn_win','horn_lose']);
// old names that other parts still use
const ALIAS={ sword:'sword', arrow:'arrow', thud:'thud', hammer:'hammer', xbow:'xbow', alarm:'alarm' };
const kinds=(...L)=>new Set(L.map(n=>KINDS.indexOf(n))), HEAVY=kinds('armoured','captain','guard','redlord','lord','knight','hero_ysolt','hero_bram'), SPEARS=kinds('spear','pike','rider'), AXES=kinds('raider','digger','crew','sapper','mason'), KNIVES=kinds('archer','bowman','crossbow','scout','hero_wren');
// how many of a kind may be heard in a second, and at once: the rest is in the din
const FLOW={ hit:[10,4], arrow:[6,3], shot:[7,4], death:[4,3], wall:[5,3], other:[6,4] };
const NUM=new Set(['season','hour','height','people','cheer','hunger','grief','unrest','danger','heat','tide','battle','men','blows','feet','fires']);
export const CUES=['wedding','birth','funeral','heir','feast_start','harvest_home','murder','choice','page_turn','victory','defeat'];

export class Sound {
  constructor(ctx=null) { this.vol={ master:.8, sfx:.8, music:.6, air:.7 }; this.voices=[]; this.lastTake={}; this.lastAt={}; this.M={ state:'title', danger:0 }; this.danger=0; this.near=0; this.night=this.rain=false; this.sky=''; this.flow={}; this.slow=0; this.hornAt=-9; this.A=ctx; this.offline=!!ctx?.startRendering; this.bank=new Bank(); if (ctx) this.graph(); }
  // ----- starting: ready() builds the desk silently while the game loads; the browser allows sound only after a press, the Mac app at once
  bake(only) { return this.bank.bake(only); }
  ready() { if (!this.A) { const C=globalThis.AudioContext||globalThis.webkitAudioContext; if (!C) return; this.A=new C(); this.graph(); } }
  wake() { this.ready(); if (!this.A) return; if (this.A.state==='suspended'&&!this.hushed) this.A.resume(); }
  hush(on) { this.hushed=on; if (this.A) on?this.A.suspend():this.A.resume(); }
  runs() { return !!this.A&&(this.offline||this.A.state==='running'); }
  now() { return this.A?.currentTime??0; }
  // ----- the desk: four groups (music, battle, city, screen) behind the three sliders and the master; a limiter, and an edge that nothing passes
  graph() { const A=this.bank.A=this.A, gain=(to,v=1)=>{ const g=A.createGain(); g.gain.value=v; if (to) g.connect(to); return g; }, low=(f,to)=>{ const b=A.createBiquadFilter(); b.type='lowpass'; b.frequency.value=f; b.Q.value=.4; if (to) b.connect(to); return b; }, rooms=this.bank.rooms={}, room=(n,to,v)=>{ const c=A.createConvolver(), k=`r:${n}:${A.sampleRate}`; c.normalize=false; c.connect(gain(to,v)); rooms[k]=c; if (this.offline) { const g=synth.make(k); this.bank.cook(k,g.next().value); } return c; };
    const edge=A.createWaveShaper(), n=2048, cv=new Float32Array(n*2+1); for (let i=-n;i<=n;i++) { const x=i/n*1.5, q=Math.abs(x); cv[i+n]=Math.sign(x)*(q<.6?q:.6+.27*Math.tanh((q-.6)/.27)); } edge.curve=cv; const into=gain(edge,1/1.5), lim=A.createDynamicsCompressor(); lim.threshold.value=-8; lim.knee.value=7; lim.ratio.value=9; lim.attack.value=.003; lim.release.value=.22; const trim=gain(into,.76); lim.connect(trim); edge.connect(A.destination);
    this.master=gain(lim); this.sfx=gain(this.master); this.music=gain(this.master); this.air=gain(this.master);
    // each group has a second handle, for stepping back when something great happens; the sliders are never touched by it
    this.fight=gain(this.sfx,1.15); this.din=gain(this.fight,.7); this.screen=gain(this.sfx,.62); this.step={ music:gain(this.music), city:gain(this.air), din:this.din }; this.band0=gain(this.step.music,1.25); this.cityLow=low(16000,this.step.city); this.city=gain(this.cityLow,.72);
    const hall=room('hall',this.band0,.85), yard=room('yard',this.fight,.9), lane=room('lane',this.city,.7);
    const way=(to,hz,dry,echo,wet)=>{ const f=low(hz), d=gain(to,dry), w=gain(echo,wet); f.connect(d); f.connect(w); return f; }; this.ways={ battle:[way(this.fight,15000,1,yard,.10),way(this.fight,4200,.9,yard,.30),way(this.fight,1300,.8,yard,.75)], city:[way(this.city,14000,1,lane,.16),way(this.city,4200,.85,lane,.4),way(this.city,1500,.7,lane,.9)], screen:[this.screen,this.screen,this.screen] };
    this.band=new Band(A,this.bank,this.band0,hall); this.town=new Town(this); this.bank.take(A); this.set_volumes(this.vol); }
  set_volumes(v) { for (const k in this.vol) if (v?.[k]!==undefined) this.vol[k]=+v[k]; if (this.A) for (const [n,k] of [[this.master,'master'],[this.sfx,'sfx'],[this.music,'music'],[this.air,'air']]) this.offline?n.gain.value=this.vol[k]**2:n.gain.setTargetAtTime(this.vol[k]**2,this.A.currentTime,.04); }
  // everything else steps back for `sec`, so that a great moment has room
  room(deep=1,sec=1.2) { const t=this.now(); if (t<(this.roomTill||0)-sec*.5) return; this.roomTill=t+sec; if (deep>=1) this.aweTill=t+sec*.8; for (const [k,db] of [['music',-10],['city',-14],['din',-12]]) { const g=this.step[k].gain, base=k==='din'?.7:1; g.cancelScheduledValues(t); g.setTargetAtTime(base*10**(db*deep/20),t,.025); g.setTargetAtTime(base,t+sec,.55); } }
  hushCity(f,up) { this.cityLow.frequency.setTargetAtTime(Math.min(f,16000*(1-up)+2600*up),this.now(),.6); }
  busy(bus) { let n=0; const t=this.now(); for (const x of this.voices) if (x.bus===bus&&x.at<=t+.1) n++; return n; }
  // ----- one sound. Never the same take twice running, never quite the same pitch or strength. far 0..1: duller and more echo
  shot(name,o={}) { if (!this.runs()) return false; const raw=name.includes(':'), n=raw?1:Object.hasOwn(synth.TAKES,name)?synth.TAKES[name]:0; if (!n) return false; let v=(o.v??1)*(raw?1:.93+.14*R()), bus=o.bus??'screen'; if (!(v>=.01)) return false; if (bus==='battle'&&!o.hold&&this.now()<(this.aweTill||0)) v*=.4; let k=0; if (n>1) { k=R()*n|0; if (k===this.lastTake[name]) k=(k+1+(R()*(n-1)|0))%n; this.lastTake[name]=k; } const S=this.bank.buf.get(raw?name:`s:${name}:${k}`); if (!S) return false;
    const A=this.A, t=A.currentTime+(o.delay||0), all=this.voices.filter(x=>x.bus===bus), L=all.filter(x=>!x.hold); if (o.hold&&all.length>=LIMIT[bus]+22) return false; if (!o.hold&&L.length>=LIMIT[bus]) { let q=null; for (const x of L) if (!q||x.v<q.v) q=x; if (q.v>=v) return false; q.g.gain.setTargetAtTime(0,A.currentTime,.02); try { q.s.stop(A.currentTime+.08); } catch {} this.voices.splice(this.voices.indexOf(q),1); }
    const s=A.createBufferSource(), g=A.createGain(), p=A.createStereoPanner(), far=o.far||0; s.buffer=S.b; s.playbackRate.value=(o.pitch??1)*(raw?1:.965+.07*R()); g.gain.value=v; p.pan.value=clamp(o.pan||0,-1,1)*.85; s.connect(g); g.connect(p); p.connect(this.ways[bus][far<.22?0:far<.58?1:2]); const x={ s, g, v, bus, at:t, hold:o.hold }; s.onended=()=>{ s.disconnect(); g.disconnect(); p.disconnect(); const i=this.voices.indexOf(x); if (i>=0) this.voices.splice(i,1); }; this.voices.push(x); s.start(t); return true; }
  // the call the screens have always used
  play(name,v=1,pitch=1,pan=0,far=false) { if (!this.runs()||typeof name!=='string') return false; const short=name.replace(/\d$/,''), nm=Object.hasOwn(ALIAS,short)?ALIAS[short]:name, t=this.now(); if (!(v>=.02)) return false; if (nm==='song_win') return this.cue('victory'); if (nm==='song_loss') return this.cue('defeat'); if (nm==='drum_far'||nm==='drum_near') return this.drums(v,nm==='drum_far'||far); if (t-(this.lastAt[nm]??-9)<.04) return false; this.lastAt[nm]=t;
    if (HORNS.has(nm)) return this.horn(nm,v,pan,far||nm==='horn_far'?.6:.1); return this.shot(nm,{ v, pitch, pan, bus:BEASTS.has(nm)?'city':'screen', far:far?.7:0 }); }
  // horns speak one at a time. A won or lost battle is told by its music too
  horn(nm,v,pan=0,far=.1) { const t=this.now(), end=nm==='horn_win'||nm==='horn_lose'; if (t-this.hornAt<(end?.5:2.6)) return false; if (!this.shot(nm,{ v, pan, bus:'battle', far, hold:true })) return false; this.hornAt=t; this.room(.6,1.4); if (end&&t-(this.toldAt??-999)>150) { this.toldAt=t; this.band.ask(nm==='horn_win'?'victory':'defeat',nm==='horn_win'?3.4:4); } return true; }
  drums(v,far) { let k=R()*4|0; for (const [t,q] of [[0,1],[.55,.55],[.82,.6],[1.1,1],[1.65,.6]]) this.shot(`i:war:${k++%4}`,{ v:v*q*.9, bus:'battle', far:far?.7:.1, delay:t, hold:true }); return true; }
  // ----- moments with a name. Others call these; a name that is not here does nothing
  cue(name) { try { if (!this.runs()||!CUES.includes(name)) return false; const t=this.now(); if (t-(this.lastAt['cue'+name]??-99)<(name==='page_turn'||name==='choice'?.12:20)) return false; this.lastAt['cue'+name]=t; const ring=(L,gap,v)=>L.forEach((m,i)=>this.shot('i:bells:'+m,{ v:v*(.8+.3*R()), bus:'city', far:.3, delay:i*gap+R()*.02, pan:(i%4-1.5)*.25, hold:true })), toll=(n,gap,v)=>{ for (let i=0;i<n;i++) this.shot('i:toll:0',{ v, bus:'city', far:.3, delay:i*gap, hold:true }); };
      switch (name) { case 'page_turn': return this.shot('page',{ v:.6 }); case 'choice': this.room(.35,1.2); return this.shot('choice',{ v:.5 });
        case 'wedding': ring([77,72,67,62,77,67,72,62,77,72,67,62,72,77,62,67],.36,.30); this.shot('cheer',{ v:.26, bus:'city', far:.3, delay:3.2 }); return this.band.ask('wedding',5.6), true;
        case 'birth': this.shot('i:bells:77',{ v:.24, bus:'city', far:.3, hold:true }); this.shot('baby',{ v:.17, bus:'city', delay:1.3, far:.2 }); return this.band.ask('birth',3.4), true;
        case 'funeral': this.room(.5,8); toll(3,3.4,.55); return this.band.ask('funeral',8.5), true; case 'heir': toll(1,1,.42); return this.band.ask('heir',2.2), true;
        case 'feast_start': this.shot('cheer',{ v:.4, bus:'city', far:.1 }); for (let i=0;i<8;i++) this.shot(`i:clap:${i%4}`,{ v:.3+.03*i, bus:'city', delay:1.1+i*.27, hold:true }); return this.band.ask('feast',3.2), true;
        case 'harvest_home': this.shot('cart',{ v:.34, bus:'city' }); ring([62,67,72,77,72,67],.3,.26); this.shot('cheer',{ v:.42, bus:'city', far:.1, delay:.9 }); return this.band.ask('feast',3.6), true;
        case 'murder': this.room(1,3.2); return this.shot('murder',{ v:.8, bus:'battle', hold:true }); case 'victory': return this.band.ask('victory'), true; case 'defeat': return this.band.ask('defeat'), true; } } catch { } return false; }
  // ----- what is going on. One object from hear.js; or, as before, a state and how much danger there is
  mood(m,danger=0) { if (m&&typeof m==='object') { for (const k in m) { let v=m[k]; if (NUM.has(k)&&v!==undefined&&!Number.isFinite(v=+v)) continue; if (k==='season'&&v!==undefined) v=((v|0)%4+4)%4; this.M[k]=k==='near'?v||{}:v; } return; } this.M.state=String(m); this.danger=clamp(+danger||0); if (m!=='land') { if (m!=='siege') Object.assign(this.M,{ battle:0, blows:0, men:0, feet:0 }); this.M.danger=m==='seen'?.3:this.danger; this.M.heat=Math.max(this.danger,m==='seen'?.25:0); } }
  scene(o) { if (o&&typeof o==='object') this.mood({ season:o.season, last:o.last, march:o.march }); }
  set_air(night,rain,sky) { this.night=!!night; this.rain=!!rain; this.sky=sky??(night?'night':rain?'rain':''); if (this.M.state!=='land') { this.M.night=this.night; this.M.weather=rain?'rain':this.sky==='mist'?'mist':'clear'; } }
  approach(n) { this.near=clamp(+n||0); }        // 0 the army is far off .. 1 it is at the walls
  fires(n) { this.M.fires=+n||0; }
  // ----- a fight, blow by blow. The nearest are heard, each by its weapon, what it met and where it fell; the crowd behind them is the din of town.js
  may(f) { const [rate,most]=FLOW[f]??FLOW.other, t=this.now(), o=this.flow[f]??={ n:most, t }; o.n=Math.min(most,o.n+(t-o.t)*rate); o.t=t; if (o.n<1) return false; o.n--; return true; }
  play_events(evs,focus={ x:0,y:0 },dist=40,yaw=0) { if (!this.runs()||!evs?.length) return; const rx=Math.cos(yaw), ry=-Math.sin(yaw), up=dist*.42, you=this.M.you??0, L=[]; for (const e of evs) { const p=e.p||focus, dx=p.x-focus.x, dy=(p.z??p.y)-focus.y, r=Math.hypot(dx,dy,up); L.push([r,(dx*rx+dy*ry)/(14+up*.5),e]); } L.sort((a,b)=>a[0]-b[0]);
    for (const [r,pan0,e] of L) { const g=1/(1+(r/30)**2), far=clamp((r-15)/75), pan=clamp(pan0,-1,1), wait=Math.min(.22,r/200)+R()*.045, on=(n,v,x={})=>this.shot(n,{ bus:'battle', v:v*(x.flat??g*(x.hold?1:.55)), pan, far, ...x, delay:wait+(x.delay||0) }), fam=f=>this.may(f), ground=e.p?this.M.floor?.({ x:e.p.x, y:e.p.z??e.p.y })??'':'';
      switch (e.e) {
        case 'hit': case 'strike': case 'clash': if (e.kind&&e.kind!=='melee') { if (!fam('arrow')) break; on('thud',.42); if (R()<.35) on('flesh',.3); break; } if (!fam('hit')) break; { const w=e.w??-1, iron=e.f!==undefined?HEAVY.has(e.f):R()<.25, n=SPEARS.has(w)?(iron?pick('mail','spear'):'spear'):AXES.has(w)?pick('axe','axe','shield'):KNIVES.has(w)?pick('flesh','thud'):iron?pick('sword','sword','mail'):pick('shield','sword','flesh','shield'), pitch=ground==='hard'?1.05:ground==='mud'?.94:1; on(n,.62,{ pitch }); if (iron&&n!=='sword') on('sword',.2,{ pitch:1.1 }); if (R()<.4) on('grunt',.34,{ delay:.03, pitch:.94+.14*R() }); if (ground==='mud'&&R()<.3) on('splash',.14,{ pitch:1.4 }); } break;
        case 'shot': case 'shoot': case 'arrow': case 'loose': if (!fam('shot')) break; e.kind==='bolt'?on('bolt',.7):e.kind==='stone'?on('sling',.8):e.kind==='pot'||e.kind==='fire'?on('sling',.4,{ pitch:1.35 }):on(e.quarrel?'xbow':'arrow',e.quarrel?.5:.42); break;
        case 'death': if (!fam('death')) break; on('cry',.5,{ pitch:.92+.2*R() }); on('fall',.42,{ delay:.24 }); break;
        case 'crash_in': this.room(.4,1); on('spear',.8); on('splinter',.4,{ delay:.05 }); on('whinny',.45,{ delay:.18 }); on('panic',.4,{ delay:.3 }); break; case 'volley_land': if (fam('arrow')) { on('thud',.5); on('thud',.38,{ delay:.07 }); } break;
        case 'flag_down': on('shout',.4,{ pitch:.86 }); break; case 'flag_up': on('shout',.5); break; case 'recoil': on('creak',.55,{ pitch:.7 }); break; case 'cheer': on('cheer',.5,{ flat:.25+.4*g }); break;
        case 'stone_hit': on('boulder',.95,{ hold:true }); break; case 'pit': on('splinter',.5); on('cry',.6,{ pitch:.85, delay:.15 }); on('cry',.4,{ delay:.4 }); break;
        case 'wall_hit': case 'gate_hit': case 'keep_hit': if (e.by==='ram') { on('ram',1.15,{ hold:true }); break; } if (!fam('wall')) break; on(e.by==='axe'?'axe':(e.dmg??0)>40?'boulder':e.e==='gate_hit'?'axe':'stone',(e.dmg??0)>40?.95:.6); break; case 'ram': on('ram',1.1); break;
        case 'breach': case 'collapse': this.room(1,2.2); on('crash',1,{ flat:Math.min(1.7,.7+2.1*g), pitch:e.e==='collapse'?.9:1, hold:true }); on('i:war:0',1,{ flat:.35+.5*g, hold:true, pitch:.8 }); on(you===1?'cheer':'panic',.5,{ flat:.2+.4*g, delay:1.7 }); this.tell(you===1?'horn_near':'danger',.42,2.4); break;
        case 'gate_down': case 'keep': this.room(1,1.9); on('gatefall',1,{ flat:Math.min(1.7,.7+2.1*g), hold:true }); on('splinter',.8,{ flat:.3+.7*g, hold:true }); on('shout',.55,{ flat:.25+.4*g, delay:.9 }); this.tell(you===1?'horn_near':'danger',.45,2); break;
        case 'ladder_up': on('ladder',.8); on('shout',.42,{ delay:.2 }); break; case 'tower_up': on('ladder',1,{ pitch:.62 }); on('creak',.7,{ pitch:.6 }); on('shout',.6,{ delay:.4 }); break; case 'ladder_down': on('creak',.6); on('ladder',.8,{ delay:.7, pitch:.9 }); on('cry',.5,{ delay:.35 }); break;
        case 'engine_down': on('splinter',1,{ flat:.25+.7*g, hold:true }); break; case 'stuck': on('creak',.6,{ pitch:.7 }); break; case 'bridge': on('creak',.8,{ pitch:.55 }); if (e.down) on('gatefall',.35,{ delay:.8 }); break;
        case 'leader': { const mine=e.side===you&&e.side!==undefined; on(mine?'panic':'cheer',.6,{ flat:.3+.3*g, delay:.4 }); if (mine) this.tell('danger',.35,1.2); break; }
        case 'rout': { const mine=(e.team??1)===you; on('panic',.7,{ flat:.2+.5*g }); if (mine) this.tell('retreat',.42,.6); else on('cheer',.5,{ flat:.18+.4*g, delay:1 }); break; }
        case 'retreat': this.tell('retreat',.45,.1,e.side===you?.1:.65); if (e.side!==you) this.shot('cheer',{ v:.4, bus:'battle', far:.2, delay:1.4 }); break;
        case 'help': this.tell(e.side===you?'horn_near':'danger',.45,.1,.6); if (e.side===you) this.shot('cheer',{ v:.34, bus:'battle', far:.3, delay:1.8 }); break; case 'yield': case 'end': this.shot(e.e==='yield'||e.side===you?'cheer':'panic',{ v:.42, bus:'battle', far:.2, delay:.4 }); break;
        case 'hero': on('cry',.8,{ flat:.6, pitch:.86 }); if (e.state==='dead') this.shot('i:toll:0',{ v:.4, bus:'battle', far:.4, delay:.8, hold:true }); break;
        case 'splash': case 'fill': case 'filled': if (fam('other')) on('splash',.6); break; case 'pour': this.room(.5,1.2); on('oil',.85,{ flat:.3+.55*g }); on('cry',.6,{ delay:.8 }); on('cry',.5,{ delay:1.1, pitch:1.15 }); break;
        case 'ditch': case 'burn': case 'tar': case 'fire': case 'pot': if (fam('other')) { on('whoosh',.9,{ flat:.25+.7*g }); if (e.e==='tar') on('cry',.55,{ delay:.6 }); } break;
        case 'stakes': on('spear',.7); on('whinny',.3,{ delay:.1 }); break; case 'ambush': this.horn('horn_raid',.5,pan*.5,.2); on('shout',.6,{ flat:.4 }); break; case 'wake': on('shout',.45); this.shot('alarm',{ v:.24, bus:'battle', far:.5, delay:.5 }); break; case 'sap': on(pick('pick','mallet'),.4,{ pitch:.62 }); break;
        case 'horn': if ((this.lastAt.battleHorn??-99)<this.now()-60) { this.lastAt.battleHorn=this.now(); this.tell(you===1?'horn_near':'danger',.5,.1,.45); } else this.tell('horn_far',.4,.1,.6); break; } } }
  // a horn that comes a little later, if none has spoken by then
  tell(nm,v,delay,far=.25) { const t=this.now(); if (t+delay-this.hornAt<2.6) return false; this.hornAt=t+delay; return this.shot(nm,{ v, bus:'battle', far, delay, hold:true }); }
  // ----- each picture
  tick(dt) { if (!this.runs()) return; this.band.tick(dt,this.M); this.slow+=dt; if (this.slow>=.1) { this.town.tick(this.slow,this.M); this.slow=0; } }
}
