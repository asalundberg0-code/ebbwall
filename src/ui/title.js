import { h, btn, rule, fill } from './dom.js';
import { cloth } from './build.js';
import { cap } from './opt.js';
import { SEASONS } from '../app/campaign_game.js';
export class TitleHud {
  constructor(ui) { this.ui=ui; const g=this.g=ui.game, P=this.P=g.places, live=P.filter(p=>p.saved).sort((a,b)=>b.saved-a.saved)[0], b=(t,k,pic,f,n)=>btn(t,k,{ ic:pic, cls:'big', n },f);
    this.side=h('div.saves.sheet.col',{ hidden:true, style:'gap:10px' });
    this.el=h('div.hud',{},h('div.title',{},h('h1',{},'Ebbwall'),h('div.sub.it',{},'Build it. Then see if it holds.'),live?b('Continue','brass','play',()=>g.openGame(live.slot),'continue'):null,b('The Long Campaign',live?'oak':'brass','crownlord',()=>this.fresh('campaign'),'new-campaign'),b('The Twelve Sieges','oak','swords',()=>this.fresh('twelve'),'new-twelve'),b('Free Build','oak','wall',()=>this.fresh('free'),'new-free'),b('Your castles','oak','keep',()=>this.slots(''),'castles'),b('The Guide','oak','guide',()=>ui.openGuide(),'guide'),b('Settings','oak','menu',()=>ui.openMenu('settings'),'settings'),window.mac?b('Quit','oak','cross',()=>window.mac.quit(),'quit'):null),this.side);
    if (g.saves.problem) { this.tell(g.saves.problem); g.saves.problem=''; } }
  tell(t) { this.side.hidden=false; fill(this.side,h('h2',{},'A word about your save'),rule(),h('div',{ style:'font-size:18px' },t),btn('Good','brass',{ n:'side-close', style:'align-self:flex-start;width:120px' },()=>this.side.hidden=true)); }
  // a new castle goes into the first empty place; only when all three are full must you choose
  fresh(mode) { const e=this.P.find(p=>p.empty); if (e) this.g.newGame(e.slot,mode); else this.slots(mode); }
  slots(mode) { const g=this.g, on=t=>new Date(t).toLocaleString('en-GB',{ day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' }); this.side.hidden=false;
    fill(this.side,h('h2',{ style:'font-size:28px' },mode?'All three places are full':'Your castles'),mode?h('div.it',{},'Choose the one to replace. The old castle is put aside, not deleted.'):null,rule(),...this.P.map(p=>{ const act=mode?btn('Replace','red',{ n:'replace-'+p.slot },()=>g.newGame(p.slot,mode)):p.empty||p.bad?btn('New','parch',{ n:'slot-'+p.slot },()=>g.newGame(p.slot,'campaign')):btn('Open','brass',{ n:'slot-'+p.slot },()=>g.openGame(p.slot)); act.style.width='98px'; act.style.minHeight='42px';
      return h('div.row.slot',{},h('span.ico',{ style:p.look?'':'opacity:.25', html:cloth(p.look??{ banner:'long', sign:'', c1:'sand', c2:'sand' },64) }),h('div.grow',{},...(p.empty?[h('div.it',{ style:'font-size:19px' },'Empty')]:p.bad?[h('b',{ style:'font-size:19px;color:var(--red)' },'Damaged'),h('div.it',{},'It will be put aside, not deleted.')]:[h('b',{ style:'font-size:19px' },p.mode==='campaign'?'The Long Campaign':p.mode==='free'?'Free Build':p.siege<=12?'The Twelve Sieges':'Beyond the twelve'),h('div',{ style:'color:var(--ink2)' },p.mode==='campaign'?`${cap(SEASONS[p.sum?.season??0])}, year ${p.sum?.year??1}. ${p.sum?.people??0} people, ${p.sum?.places??1} ${p.sum?.places>1?'places':'place'}.`:`${p.mode==='free'?'':`Army ${p.siege} next. `}${p.pieces} ${p.pieces===1?'piece':'pieces'}.`),h('div',{ style:'color:var(--ink2);font-size:15px' },on(p.saved))])),act); }),btn('Close','parch',{ n:'side-close', style:'align-self:flex-start;width:110px' },()=>this.side.hidden=true)); }
  frame() {}
}
