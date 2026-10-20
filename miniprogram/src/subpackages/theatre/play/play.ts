import { readState, childBudget, familyClearEpoch, prepareTheatre, theatreTrialEvent, readTheatreTrial } from '../../../lib/family-runtime.ts';
import { THEATRE_CHAPTERS, THEATRE_EVENTS, createTheatre, reduceTheatre, type TheatreState, type TheatreAction, type TheatreChapterId, type TheatreEvent, type TheatreLocation, type TheatreMethod } from '../../../../../packages/family/theatre.ts';
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
const locations = [{id:'willow',name:'柳树下'},{id:'bridge',name:'石桥下'},{id:'dock',name:'码头边'}];
const guideSteps = [
  {title:'先读纸偶的话',copy:'先看线索。比如：船到码头以后，才系红绳。这句话告诉你两个动作的先后。'},
  {title:'点动作，排出故事顺序',copy:'点下面的动作卡，它就会放进顺序里。排反了，点“上移”；不想要这一拍，点“取回”。'},
  {title:'开演，看看发生什么',copy:'排满后，点“照这个顺序演一遍”。纸偶会按你的顺序行动。可以暂停、看下一拍，或回去改。'},
  {title:'选地点，再选找回办法',copy:'想想木剑掉下时在谁手里、那个人对着哪里。选地点，再选让船返回或请岸上纸偶接力，最后点“去找木剑”。'},
];
const chapterLabels = { first:'先试两拍', core:'木剑失踪记', return:'换一句证词' };
Page({
  _epoch: -1, _session: 0, _visible:false, _round:0, _kind:'rehearsal' as 'rehearsal'|'variant'|'alternative',
  _game:null as TheatreState|null, _lastFeedback:null as TheatreState["feedback"], _playRun:0, _previousMethod:null as TheatreMethod|null,
  _clock:null as ReturnType<typeof setInterval>|null,
  _play:null as ReturnType<typeof setTimeout>|null,
  data:{ view:'cover', large:false, ready:false, token:0, poster:true, coRead:false, help:0, guideStep:0, guideSteps, clue:'', clueLabels:{holder:'谁拿木剑',handoff:'交给了谁',return:'归还给谁',river:'岸边在哪',travel:'船何时走',rope:'何时系绳'}, restSeconds:0,
    game:null as TheatreState|null, chapter:THEATRE_CHAPTERS[0], labels:chapterLabels, locations,
    chapters:THEATRE_CHAPTERS.map(c=>({id:c.id,title:chapterLabels[c.id]})),
    palette:[] as {id:TheatreEvent;name:string;used:boolean}[], plan:[] as {id:TheatreEvent;name:string;index:number}[],
    currentLine:'先听听两位纸偶怎么说。',boatLeft:40,swordLeft:20,rope:false, showSword:false, heldBy:'ahe',
  },
  onLoad(){ this._epoch=familyClearEpoch(); },
  onShow(){
    this.stopTimers(); this._visible=true; ++this._session;
    const epoch=familyClearEpoch();
    if(this._epoch!==epoch){this._game=null;this._round=0;this.setData({view:'cover',game:null,help:0,guideStep:0});}
    this._epoch=epoch;
    const s=readState(); this.setData({large:s.large,ready:s.theatreReady,token:this._session});
    if(s.theatreReady){ this.tick(); this._clock=setInterval(()=>this.tick(),1000); }
  },
  alive(){return this._visible&&this._epoch===familyClearEpoch();},
  playAllowed(){this.tick();return this.alive()&&this.data.view==='play'&&readState().theatreReady;},
  eventOk(e:WechatMiniprogram.TouchEvent){return this.alive()&&String(e.currentTarget.dataset.token)===String(this._session);},
  stopPlay(){++this._playRun;if(this._play!==null)clearTimeout(this._play);this._play=null;},
  stopTimers(){this.stopPlay();if(this._clock!==null)clearInterval(this._clock);this._clock=null;},
  onHide(){
    const active=this.alive()&&this._clock!==null;
    this._visible=false; ++this._session; this.stopTimers();
    if(this._game?.phase==='rehearsing')this._game=reduceTheatre(this._game,{type:'pause'});
    if(active)childBudget(false);
    if(this._game)this.paint();
  },
  onUnload(){this.onHide();},
  tick(){
    if(!this.alive()){this.stopTimers();return;}
    const b=childBudget(true);
    if(b.restUntil>Date.now()){
      this.stopPlay(); if(this._game?.phase==='rehearsing')this._game=reduceTheatre(this._game,{type:'pause'});
      this.setData({view:'rest',guideStep:0,help:0,restSeconds:Math.ceil((b.restUntil-Date.now())/1000)});
    }else if(this.data.view==='rest')this.setData({view:this._game?'play':'cover',restSeconds:0});
    if(this._game)this.paint();
  },
  start(e:WechatMiniprogram.TouchEvent){
    if(!this.eventOk(e)||this.data.guideStep!==0)return;
    if(!readState().theatreReady&&!prepareTheatre(this._epoch))return;
    this.tick();if(this.data.view==='rest')return;
    this.setData({view:'play',ready:true,help:0,guideStep:0});
    this.newRound(e.currentTarget.dataset.id==='first'?'first':'core','rehearsal'); this.tick();
    if(this._clock===null)this._clock=setInterval(()=>this.tick(),1000);
  },
  newRound(chapter:TheatreChapterId,kind:'rehearsal'|'variant'|'alternative'){
    this.stopPlay();++this._session;this._previousMethod=null;this._game=createTheatre(chapter);this._kind=kind;this.startTrialRound();this.setData({help:0,guideStep:0,clue:''});this.paint();
  },
  startTrialRound(){
    const t=readTheatreTrial();this._round=t.enabled?t.round+1:0;
    if(this._round)theatreTrialEvent({type:'roundStart',round:this._round,date:today()},this._epoch);
  },
  coRead(e:WechatMiniprogram.TouchEvent){if(this.eventOk(e)&&this.data.guideStep===0)this.setData({coRead:!this.data.coRead});},
  chapterAction(e:WechatMiniprogram.TouchEvent){
    if(!this.eventOk(e)||this.data.view!=='play'||this.data.guideStep!==0||!this.playAllowed())return;
    const id=e.currentTarget.dataset.id;
    if(!THEATRE_CHAPTERS.some(c=>c.id===id))return;
    this.newRound(id as TheatreChapterId,id==='return'?'variant':'rehearsal');
  },
  clueAction(e:WechatMiniprogram.TouchEvent){
    if(!this.eventOk(e)||this.data.view!=='play'||this.data.guideStep!==0||!this.playAllowed())return;
    const id=e.currentTarget.dataset.id;
    if(this.data.chapter.clues.some(c=>c.id===id))this.setData({clue:id});
  },
  action(e:WechatMiniprogram.TouchEvent){
    if(!this.eventOk(e)||this.data.view!=='play'||this.data.guideStep!==0||!this.playAllowed()||!this._game)return;
    const d=e.currentTarget.dataset;let action:TheatreAction|null=null;
    if(d.action==='append'&&Object.prototype.hasOwnProperty.call(THEATRE_EVENTS,d.id))action={type:'append',event:d.id as TheatreEvent};
    if(d.action==='remove'&&typeof d.index==='number')action={type:'remove',index:d.index};
    if(d.action==='up'&&typeof d.index==='number')action={type:'move',from:d.index,to:d.index-1};
    if(d.action==='location'&&locations.some(x=>x.id===d.id))action={type:'select-location',location:d.id as TheatreLocation};
    if(d.action==='method'&&['boat','shore'].includes(d.id))action={type:'select-method',method:d.id as TheatreMethod};
    if(['rehearse','pause','resume','edit','search'].includes(d.action))action={type:d.action} as TheatreAction;
    if(!action)return;
    if(action.type==='edit'&&this._game.paused)this._game=reduceTheatre(this._game,{type:'resume'});
    const before=this._game;this._game=reduceTheatre(before,action);
    const changed = this._game!==before;
    const meaningful = changed && (['append','remove','move'].includes(action.type)
      || (action.type==='select-location' && before.location!==this._game.location)
      || (action.type==='select-method' && before.method!==this._game.method));
    if(meaningful&&this._round){
      const kind=this._kind==='alternative'
        ? action.type==='select-method'&&this._game.method!==this._previousMethod?'alternative':'rehearsal'
        : this._kind;
      theatreTrialEvent({type:'roundAction',round:this._round,date:today(),kind},this._epoch);
    }
    if(changed)++this._session;
    if(action.type==='pause'||action.type==='edit')this.stopPlay();
    this.paint();
    if((action.type==='rehearse'||action.type==='resume')&&this._game.phase==='rehearsing'&&!this._game.paused)this.schedule();
    if(this._game.phase==='complete'&&before.phase!=='complete'&&this._round)theatreTrialEvent({type:'roundComplete',round:this._round,date:today()},this._epoch);
  },
  schedule(){
    this.stopPlay();const session=this._session,epoch=this._epoch,run=this._playRun;
    const timer=setTimeout(()=>{
      if(this._play!==timer||run!==this._playRun||!this.alive()||session!==this._session||epoch!==familyClearEpoch()||this.data.view!=='play')return;
      this._play=null;
      if(!this.playAllowed()||!this._game)return;
      this._game=reduceTheatre(this._game,{type:'advance'});this.paint();
      if(this._game.phase==='rehearsing'&&!this._game.paused)this.schedule();
    },900);
    this._play=timer;
  },
  step(e:WechatMiniprogram.TouchEvent){
    if(!this.eventOk(e)||this.data.view!=='play'||this.data.guideStep!==0||!this.playAllowed()||this._game?.phase!=='rehearsing')return;
    this.stopPlay();let g=reduceTheatre(this._game,{type:'resume'});g=reduceTheatre(g,{type:'advance'});
    this._game=g.phase==='rehearsing'?reduceTheatre(g,{type:'pause'}):g;this.paint();
  },
  another(e:WechatMiniprogram.TouchEvent){
    if(!this.eventOk(e)||this.data.view!=='play'||this.data.guideStep!==0||!this.playAllowed()||this._game?.phase!=='complete')return;
    this.stopPlay();++this._session;this._previousMethod=this._game.method;this._game=reduceTheatre(this._game,{type:'another-method'});this._kind='alternative';this.startTrialRound();this.paint();
  },
  guide(e:WechatMiniprogram.TouchEvent){
    if(!this.eventOk(e)||this.data.view==='rest'||(this.data.view==='play'&&!this.playAllowed()))return;
    this.stopPlay();if(this._game?.phase==='rehearsing')this._game=reduceTheatre(this._game,{type:'pause'});
    this.setData({guideStep:1,help:0,token:++this._session});if(this._game)this.paint();
  },
  guideTurn(e:WechatMiniprogram.TouchEvent){
    if(!this.eventOk(e)||this.data.guideStep===0||this.data.view==='rest'||(this.data.view==='play'&&!this.playAllowed()))return;
    const direction=e.currentTarget.dataset.direction;if(direction!=='next'&&direction!=='back')return;
    this.setData({guideStep:Math.max(1,Math.min(4,this.data.guideStep+(direction==='next'?1:-1)))});
  },
  closeGuide(e:WechatMiniprogram.TouchEvent){
    if(!this.eventOk(e)||this.data.guideStep===0||this.data.view==='rest'||(this.data.view==='play'&&!this.playAllowed()))return;
    this.setData({guideStep:0,token:++this._session});if(this._game)this.paint();
  },
  helpAction(e:WechatMiniprogram.TouchEvent){
    if(!this.eventOk(e)||this.data.view!=='play'||this.data.guideStep!==0||!this.playAllowed())return;
    this.stopPlay();if(this._game?.phase==='rehearsing')this._game=reduceTheatre(this._game,{type:'pause'});
    this.setData({help:(this.data.help+1)%4});this.paint();
  },
  paint(){
    const g=this._game;if(!g)return;
    const chapter=THEATRE_CHAPTERS.find(c=>c.id===g.chapter)!;
    const last=g.frame?THEATRE_EVENTS[g.plan[g.frame-1]]:'';
    const found=g.phase==='complete';
    const clue=g.feedback!==this._lastFeedback&&g.feedback?.clueId?g.feedback.clueId:(chapter.clues.some(c=>c.id===this.data.clue)?this.data.clue:chapter.clues[0].id);
    this._lastFeedback=g.feedback;
    this.setData({game:g,chapter,token:this._session,
      clue,
      palette:chapter.events.map(id=>({id,name:THEATRE_EVENTS[id],used:g.plan.includes(id)})),
      plan:g.plan.map((id,index)=>({id,name:THEATRE_EVENTS[id],index})),
      currentLine:g.phase==='planning'?'读证词，把每一拍放进时间带。':g.phase==='rehearsing'?(g.paused?'演出暂停了，按自己的节奏继续。':last||'幕布拉开，演出开始。'):found?'你给故事演出了一个新结局。':'木剑留在原格。选个办法，把它找回来。',
      boatLeft:found&&g.method==='boat'?18:g.stage.boat==='dock'?54:18,
      swordLeft:g.stage.droppedAt==='bridge'?55:18,rope:g.stage.redRope,
      showSword:!!g.stage.droppedAt&&!found,heldBy:found?'found':g.stage.holder??'',
    });
  },
  home(e:WechatMiniprogram.TouchEvent){if(!this.eventOk(e))return;wx.reLaunch({url:'/pages/family-home/family-home'});},
  posterError(){this.setData({poster:false});},
  onShareAppMessage(){return {title:'纸上戏班：读线索，给故事换一种办法',path:'/pages/family-home/family-home'};},
});
