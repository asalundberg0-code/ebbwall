// The clock's buttons: stop, five speeds and, on the land, the way to skip ahead. The siege and the campaign share them.
import { h, btn, ic, fill } from './dom.js';
import { SPEEDS } from '../app/game.js';
export const SKIPS=[['morning','To morning','sun','Until the sun comes up'],['harvest','To the harvest','autumn','Until autumn begins'],['need','Until I am needed','bell','Until something asks for you']];

export class Clock {
  constructor(ui,el,big) { this.ui=ui; this.g=ui.game; this.el=el; this.big=big; this.open=false; this.shown=''; this.t=0; }
  draw() { const g=this.g, k=g.camp, s=this.big?'min-height:46px;font-size:18px;min-width:':''; if (k?.skip) { this.open=false; fill(this.el,h('div.skipping.board.row',{},ic('skip',18),this.words=h('span.grow'),btn('Stop','brass',{ ic:'pause', icSize:14, cls:'sm', tip:'Stop here (Space)', n:'skip-stop' },()=>k.endSkip('')))); this.shown=''; this.el.classList.remove('stop'); return this.tell(true); }
    this.words=null; this.now=null; const war=!!k?.warNow?.(); if (war) this.open=false;
    fill(this.el,btn(this.big?(g.paused?'Go on':'Pause'):'','brass',{ ic:g.paused?'play':'pause', icSize:this.big?17:16, cls:this.big?'':'sq', tip:'Stop or go on (Space)', style:this.big?s+'122px':undefined, n:'pause' },()=>g.pause()),...SPEEDS.map(v=>{ const b=btn(v+'x','oak',{ cls:this.big?'':'sq', picked:g.speed===v, tip:'Speed (+ and -)', style:this.big?s+'58px':undefined, n:'speed-'+v },()=>g.setSpeed(v)); if (g.speed===v) this.now=b.querySelector('span'); return b; }),
      k?btn('','oak',{ ic:'skip', icSize:17, cls:'sq', picked:this.open, off:war, tip:war?'Not during a fight of yours':this.open?undefined:'Skip ahead', n:'skip' },()=>{ this.open=!this.open; this.draw(); }):null,
      this.open?h('div.skips.board.col',{},...SKIPS.map(([id,t,pic,tip])=>{ const no=k.noSkip(id); return btn(t,'oak',{ ic:pic, icSize:18, off:!!no, tip:no||tip, n:'skip-'+id },()=>{ this.open=false; k.skipTo(id); }); })):null);
    this.shown=''; this.el.classList.toggle('stop',g.paused); this.tell(true); }
  // what the clock really does, when the Mac cannot keep up
  tell(now) { const n=performance.now(); if (!now&&n<this.t) return; this.t=n+400; const g=this.g, k=g.camp, r=g.realSpeed(), v=g.speed, t=r&&r<v*.88?`${v}x, really ${r<3?Math.round(r*10)/10:Math.round(r)}x`:v+'x', e=this.words??this.now, w=this.words?`${k.skipWords()}, ${t}`:t; if (e&&w!==this.shown) { this.shown=w; e.textContent=w; } }
  shut() { if (this.open) { this.open=false; this.draw(); return true; } return false; }
}
