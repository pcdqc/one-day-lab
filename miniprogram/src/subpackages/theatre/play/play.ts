import { readFamilySnapshot, childBudget, familyClearEpoch, prepareTheatre, theatreTrialEvent } from '../../../lib/family-runtime.ts';
import { THEATRE_CHAPTERS, THEATRE_EVENTS, createTheatre, reduceTheatre, getTheatreFrame, getTheatreComparison, THEATRE_DIRECTOR_LINES, type TheatreComparison, type TheatreState, type TheatreAction, type TheatreChapterId, type TheatreEvent, type TheatreMethod } from '../../../../../packages/family/theatre.ts';
type Panel = 'read'|'arrange'|'predict'|'watch'|'method'|'places'|'result'|'help'|'hint'|'stage'|'origin'|'director'|'compare';
const shortNames:Record<TheatreEvent,string>={give:'交给阿青',return:'还给阿禾',drop:'木剑掉下',dock:'船到码头',tie:'系上红绳'};
const locations=[{id:'willow',name:'柳树下'},{id:'bridge',name:'石桥下'},{id:'dock',name:'码头边'}];
const guideSteps=[
 {title:'先听纸偶说经过',copy:'读当前这句话。其他线索随时能翻，也可以先看舞台认一认人。',example:'阿禾在船尾，阿青在船头。'},
 {title:'选一拍，上移或下移',copy:'每个动作已经摆好了，只是顺序被打乱。点选一张卡，再用上移、下移调整。不用拖动，也不用重新填一遍。',example:'① 船到码头　② 木剑掉下\n选第②拍，点上移。'},
 {title:'演出前，先放一个猜想',copy:'想想掉下时谁拿着木剑、那个人对着岸边哪里。选一个地方再开演；只是猜想，可以改，不扣分。',example:'柳树下？石桥下？码头边？'},
 {title:'自己点下一拍，再想办法找回',copy:'每点一次，纸偶演一个动作。木剑落下后藏在布海里。演完选办法去找；没找到，换地方再试。',example:'船返回，或请岸上纸偶接力。\n两种办法都可以试。'},
];
const chapters=THEATRE_CHAPTERS.map(c=>({id:c.id,title:c.id==='first'?'两个动作练手':c.id==='core'?'木剑失踪记':'多了一句归还'}));
function today(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
Page({
 _trial:null as {enabled:boolean;round:number}|null,
 _epoch:-1,_session:0,_visible:false,_round:0,_kind:'rehearsal' as 'rehearsal'|'variant'|'alternative',
 _game:null as TheatreState|null,_panel:'read' as Panel,_focus:'top' as 'top'|'selected',_returnPanel:null as Panel|null,_selected:null as TheatreEvent|null,
 _previousWork:null as TheatreState|null,_directorLine:'core' as 'core'|'return',_compareSide:'return' as 'core'|'return',
 _lastFeedback:null as TheatreState['feedback'],_previousMethod:null as TheatreMethod|null,_auto:false,_playRun:0,
 _clock:null as ReturnType<typeof setInterval>|null,_play:null as ReturnType<typeof setTimeout>|null,
 data:{view:'cover',trialSaveFailed:false,large:false,ready:false,token:0,poster:true,coRead:false,guideStep:0,guideSteps,help:0,restSeconds:0,
  directorLines:THEATRE_DIRECTOR_LINES,directorLine:'core',directorReplay:false,canCompare:false,comparison:null as TheatreComparison|null,comparisonLabel:'',comparisonHolder:'',comparisonPlace:'',comparisonSide:'return',
  panel:'read' as Panel,scrollTarget:'',game:null as TheatreState|null,chapter:THEATRE_CHAPTERS[0],chapters,locations,
  clue:'',clueIndex:0,clueText:'',clueCount:0,selectedIndex:0,selectedName:'',canUp:false,canDown:false,
  plan:[] as {id:TheatreEvent;name:string;full:string;index:number;selected:boolean}[],
  stepNo:1,stepTitle:'读线索',task:'',primaryLabel:'开始排这出戏',primaryDisabled:false,secondaryLabel:'',
  showStage:false,optionalStage:false,currentLine:'',boatLeft:18,rope:false,heldBy:'ahe',showSword:false,swordLeft:0,
  shoreHelper:false,helperLeft:0,guessLeft:0,guessName:'',showGuess:false,foundLine:'',feedback:'',feedbackClue:'',conflictIndex:-1,
  contextLabel:'舞台',contextPanel:'stage',isOverlay:false,nextShort:'双人上场',nextChapter:'core',nextLabel:'换两位纸偶，再演一出',autoPlaying:false,returnLabel:'',
 },
 onLoad(){this._epoch=familyClearEpoch();},
 onShow(){
  this.stopTimers();this._visible=true;++this._session;const epoch=familyClearEpoch();
  if(this._epoch!==epoch){this._game=null;this._previousWork=null;this._round=0;this._selected=null;this._returnPanel=null;this._panel='read';this.setData({view:'cover',game:null,guideStep:0,help:0,comparison:null,canCompare:false,directorReplay:false});}
  this._epoch=epoch;this.setData({token:this._session});this.tick();this._clock=setInterval(()=>this.tick(),1000);if(this._game)this.paint();
 },
 alive(){return this._visible&&this._epoch===familyClearEpoch();},
 eventOk(e:WechatMiniprogram.TouchEvent){return this.alive()&&String(e.currentTarget.dataset.token)===String(this._session);},
 playAllowed(){return this.tick()&&this.alive()&&this.data.view==='play'&&this.data.ready;},
 gate(e:WechatMiniprogram.TouchEvent,panels?:Panel[]){return this.eventOk(e)&&this.data.view==='play'&&this.data.guideStep===0&&this.playAllowed()&&(!panels||panels.includes(this._panel));},
 clearPlayback(){++this._playRun;if(this._play!==null)clearTimeout(this._play);this._play=null;},
 stopPlay(){this._auto=false;this.clearPlayback();},
 stopTimers(){this.stopPlay();if(this._clock!==null)clearInterval(this._clock);this._clock=null;},
 onHide(){const active=this.alive()&&this._clock!==null;this._visible=false;++this._session;this.stopTimers();if(this._game?.phase==='rehearsing')this._game=reduceTheatre(this._game,{type:'pause'});if(active)childBudget(false);if(this._game)this.paint();},
 onUnload(){this.onHide();this._previousWork=null;this._game=null;this.setData({game:null,comparison:null,canCompare:false,directorReplay:false});},
 readUnavailable(){
   this.stopPlay();if(this._game?.phase==='rehearsing')this._game=reduceTheatre(this._game,{type:'pause'});
   if(this.data.view!=='pending')++this._session;
   this.setData({view:'pending',guideStep:0,help:0,token:this._session});
 },
 tick(){
  if(!this.alive()){this.stopTimers();return false;}
  const snapshot=readFamilySnapshot(this._game!==null&&this.data.view!=='rest'&&this.data.ready);
  if(!snapshot.ok){this.readUnavailable();return false;}
  this._trial=snapshot.state.theatreTrial;this.setData({large:snapshot.state.large,ready:snapshot.state.theatreReady});
  const b=snapshot.budget;
  if(b.restUntil>Date.now()){this.stopPlay();if(this._game?.phase==='rehearsing')this._game=reduceTheatre(this._game,{type:'pause'});if(this.data.view!=='rest')++this._session;this.setData({view:'rest',guideStep:0,help:0,restSeconds:Math.ceil((b.restUntil-Date.now())/1000),token:this._session});}
  else if(this.data.view==='rest'||this.data.view==='pending'||(!snapshot.state.theatreReady&&this.data.view!=='cover')){++this._session;this.setData({view:this._game&&snapshot.state.theatreReady?'play':'cover',restSeconds:0,token:this._session});}
  if(this._game)this.paint();return true;
 },
 retryRead(e:WechatMiniprogram.TouchEvent){if(this.eventOk(e))this.tick();},
 recordTrial(event:Parameters<typeof theatreTrialEvent>[0]){if(this.data.view!=='play')return;if(!theatreTrialEvent(event,this._epoch)){this.setData({trialSaveFailed:true});this.tick();}},

 start(e:WechatMiniprogram.TouchEvent){
  if(!this.eventOk(e)||this.data.guideStep!==0||this.data.view!=='cover')return;
  if(!this.tick()||this.data.view!=='cover')return;
  if(!this.data.ready&&!prepareTheatre(this._epoch)){this.readUnavailable();return;}
  this.setData({ready:true});if(this._clock===null)this._clock=setInterval(()=>this.tick(),1000);
  if(!this.tick()||(this.data.view as string)==='rest')return;
  this.setData({view:'play',ready:true,guideStep:0,help:0});this.newRound(e.currentTarget.dataset.id==='first'?'first':'core','rehearsal');if((this.data.view as string)==='play')this.tick();
 },
 newRound(chapter:TheatreChapterId,kind:'rehearsal'|'variant'|'alternative',previous:TheatreState|null=null){
  if(!this.playAllowed())return;this.startTrialRound();if(this.data.view!=='play')return;
  this.stopPlay();++this._session;this._previousMethod=null;let g=createTheatre(chapter);
  // One deliberately unsorted queue; initial setup is not a player action.
  const replay=chapter==='return'&&previous?.chapter==='core'&&getTheatreComparison(previous)!==null;
  this._previousWork=replay?previous:null;this._directorLine='core';this._compareSide='return';
  for(const event of replay?[...previous!.plan,'return' as const]:THEATRE_CHAPTERS.find(c=>c.id===chapter)!.events)g=reduceTheatre(g,{type:'append',event});
  this._game=g;this._kind=kind;this._panel='read';this._returnPanel=null;this._selected=replay?'return':g.plan[0]??null;this._lastFeedback=null;
  this.setData({help:0,guideStep:0,clue:chapter==='return'?'return':''});this.paint();
 },
 startTrialRound(){if(!this.playAllowed())return;const t=this._trial;if(!t)return;this._round=t.enabled?t.round+1:0;if(this._round)this.recordTrial({type:'roundStart',round:this._round,date:today()});},
 coRead(e:WechatMiniprogram.TouchEvent){if(this.eventOk(e)&&this.data.guideStep===0&&this.data.view==='cover')this.setData({coRead:!this.data.coRead});},
 switchPanel(panel:Panel,focus:'top'|'selected'='top'){this._panel=panel;this._focus=focus;++this._session;this.paint();},
 peek(e:WechatMiniprogram.TouchEvent){
  if(!this.gate(e))return;const to=e.currentTarget.dataset.panel;if(to==='places'&&this._panel==='method'&&this._game?.phase==='search'){this.switchPanel('places');return;}if(!['read','stage','origin'].includes(to)||['hint','origin','stage','director','compare'].includes(this._panel)||(this._panel==='help'&&to!=='read'))return;
  this.stopPlay();if(this._game?.phase==='rehearsing')this._game=reduceTheatre(this._game,{type:'pause'});
  if(to==='read'&&this._panel==='arrange'&&this._game?.feedback?.clueId)this.setData({clue:this._game.feedback.clueId});
  if(!this._returnPanel)this._returnPanel=this._panel;this.switchPanel(to as Panel);
 },
 returnFromPeek(){const to=this._returnPanel??(this._game?.phase==='planning'?'arrange':this._game?.phase==='predicting'?'predict':this._game?.phase==='rehearsing'?'watch':this._game?.phase==='search'?'method':'result');this._returnPanel=null;this.switchPanel(to,to==='arrange'?'selected':'top');},
 clueAction(e:WechatMiniprogram.TouchEvent){
  if(!this.gate(e,['read']))return;const chapter=THEATRE_CHAPTERS.find(c=>c.id===this._game!.chapter)!;let index=this.data.clueIndex;
  if(e.currentTarget.dataset.direction==='next')index=(index+1)%chapter.clues.length;else if(e.currentTarget.dataset.direction==='back')index=(index-1+chapter.clues.length)%chapter.clues.length;else {const found=chapter.clues.findIndex(c=>c.id===e.currentTarget.dataset.id);if(found<0)return;index=found;}
  this.setData({clue:chapter.clues[index].id});++this._session;this.paint();
 },
 selectBeat(e:WechatMiniprogram.TouchEvent){if(!this.gate(e,['arrange'])||this._game?.phase!=='planning')return;const index=e.currentTarget.dataset.index;if(typeof index!=='number'||!Number.isInteger(index)||index<0||index>=this._game.plan.length)return;this._selected=this._game.plan[index];this._focus='selected';++this._session;this.paint();},
 moveBeat(e:WechatMiniprogram.TouchEvent){
  if(!this.gate(e,['arrange'])||this._game?.phase!=='planning')return;const from=this._game.plan.indexOf(this._selected!);const direction=e.currentTarget.dataset.direction;if(direction!=='up'&&direction!=='down')return;this.apply({type:'move',from,to:from+(direction==='up'?-1:1)});
 },
 apply(action:TheatreAction){
  if(!this.playAllowed())return;
  const before=this._game;if(!before)return;const next=reduceTheatre(before,action);if(next===before)return;this._game=next;if(action.type==='move')this._focus='selected';++this._session;
  const meaningful=(action.type==='move'&&next.plan!==before.plan)||(action.type==='select-location'&&next.location!==before.location)||(action.type==='select-method'&&next.method!==before.method);
  if(meaningful&&this._round){const kind=this._kind==='alternative'?(action.type==='select-method'&&next.method!==this._previousMethod?'alternative':'rehearsal'):this._kind;this.recordTrial({type:'roundAction',round:this._round,date:today(),kind});}
  if(action.type==='pause'||action.type==='edit')this.stopPlay();
  if(next.phase!==before.phase){this._focus='top';this._returnPanel=null;this._panel=next.phase==='planning'?'arrange':next.phase==='predicting'?'predict':next.phase==='rehearsing'?'watch':next.phase==='search'?'method':'result';}
  if(next.feedback!==before.feedback&&next.feedback?.eventIndex!==undefined){this._focus='selected';this._selected=next.plan[next.feedback.eventIndex]??this._selected;}
  if(next.phase==='complete'&&before.phase!=='complete'&&this._round)this.recordTrial({type:'roundComplete',round:this._round,date:today()});
  this.paint();
 },
 action(e:WechatMiniprogram.TouchEvent){
  if(!this.gate(e)||!this._game)return;const d=e.currentTarget.dataset;
  if(d.action==='location'&&['predict','places'].includes(this._panel)&&locations.some(x=>x.id===d.id))this.apply({type:'select-location',location:d.id});
  if(d.action==='method'&&this._panel==='method'&&['boat','shore'].includes(d.id))this.apply({type:'select-method',method:d.id});
  if(d.action==='edit'&&['predict','watch','method','places','help'].includes(this._panel)){this.stopPlay();if(this._game.paused)this._game=reduceTheatre(this._game,{type:'resume'});this.apply({type:'edit'});}
  if(d.action==='places'&&this._panel==='method')this.switchPanel('places');
 },
 primary(e:WechatMiniprogram.TouchEvent){
  if(!this.eventOk(e))return;
  if(this.data.guideStep){if(this.data.view==='play'&&!this.playAllowed())return;if(this.data.guideStep<4)this.setData({guideStep:this.data.guideStep+1,token:++this._session,scrollTarget:'th-top-'+this._session});else this.closeGuide(e);return;}
  if(!this.gate(e)||!this._game)return;
  switch(this._panel){
   case 'read':if(this._returnPanel)this.returnFromPeek();else this.switchPanel('arrange',this._previousWork?'selected':'top');break;
   case 'director':if(this._directorLine==='return'&&this._game.chapter==='core'&&getTheatreComparison(this._game))this.newRound('return','variant',this._game);break;
   case 'compare':this.switchPanel('result');break;
   case 'arrange':this.apply({type:'rehearse'});break;
   case 'predict':this.apply({type:'watch'});if(this._game.phase==='rehearsing')this.apply({type:'pause'});break;
   case 'watch':if(this._auto)this.apply({type:'pause'});else this.step(e);break;
   case 'places':this.switchPanel('method');break;
   case 'method':if(this._game.feedback&&this._game.location&&this._game.method)this.switchPanel('places');else this.apply({type:'search'});break;
   case 'help':case 'hint':case 'stage':case 'origin':this.returnFromPeek();break;
   case 'result':this.home(e);break;
  }
 },
 step(e:WechatMiniprogram.TouchEvent){if(!this.gate(e,['watch'])||this._game?.phase!=='rehearsing')return;this.stopPlay();if(this._game.paused)this._game=reduceTheatre(this._game,{type:'resume'});this.apply({type:'advance'});if(this._game.phase==='rehearsing')this.apply({type:'pause'});},
 auto(e:WechatMiniprogram.TouchEvent){if(!this.gate(e,['watch'])||this._game?.phase!=='rehearsing')return;if(this._auto){this.apply({type:'pause'});return;}this.apply({type:'resume'});this._auto=true;this.paint();this.schedule();},
 schedule(){
  this.clearPlayback();const session=this._session,epoch=this._epoch,run=this._playRun;
  const timer=setTimeout(()=>{if(this._play!==timer||run!==this._playRun||!this._auto||!this.alive()||session!==this._session||epoch!==familyClearEpoch()||this.data.view!=='play'||this.data.guideStep||this._panel!=='watch')return;this._play=null;if(!this.playAllowed()||!this._game)return;this.apply({type:'advance'});if(this._game.phase==='rehearsing'&&this._auto)this.schedule();else{this._auto=false;this.paint();}},1800);this._play=timer;
 },
 another(e:WechatMiniprogram.TouchEvent){if(!this.gate(e,['result'])||this._game?.phase!=='complete')return;this.stopPlay();this._previousMethod=this._game.method;this._kind='alternative';this.apply({type:'another-method'});this.startTrialRound();this.paint();},
 chapterAction(e:WechatMiniprogram.TouchEvent){if(!this.gate(e,['result'])||this._game?.phase!=='complete')return;const id=e.currentTarget.dataset.id;if(this._game.chapter==='core'||id!=='core')return;this.newRound(id as TheatreChapterId,id==='return'?'variant':'rehearsal');},
 director(e:WechatMiniprogram.TouchEvent){
  if(!this.gate(e,['result'])||this._game?.chapter!=='core'||!getTheatreComparison(this._game))return;
  this._directorLine='core';this.switchPanel('director');
 },
 chooseLine(e:WechatMiniprogram.TouchEvent){
  if(!this.gate(e,['director'])||this._game?.chapter!=='core'||this._game.phase!=='complete')return;
  const id=e.currentTarget.dataset.id;if(id!=='core'&&id!=='return')return;this._directorLine=id;++this._session;this.paint();
 },
 cancelDirector(e:WechatMiniprogram.TouchEvent){if(this.gate(e,['director']))this.switchPanel('result');},
 compare(e:WechatMiniprogram.TouchEvent){
  if(!this.gate(e,['result'])||this._game?.chapter!=='return'||!this._previousWork||!getTheatreComparison(this._previousWork)||!getTheatreComparison(this._game))return;
  this._compareSide='return';this.switchPanel('compare');
 },
 compareTurn(e:WechatMiniprogram.TouchEvent){
  if(!this.gate(e,['compare'])||this._game?.phase!=='complete'||!this._previousWork)return;
  const id=e.currentTarget.dataset.id;if(id!=='core'&&id!=='return')return;this._compareSide=id;++this._session;this.paint();
 },
 guide(e:WechatMiniprogram.TouchEvent){if(!this.eventOk(e)||(this.data.view==='rest'||this.data.view==='pending')||(this.data.view==='play'&&!this.playAllowed()))return;this.stopPlay();if(this._game?.phase==='rehearsing')this._game=reduceTheatre(this._game,{type:'pause'});this.setData({guideStep:1,token:++this._session,scrollTarget:'th-top-'+this._session});if(this._game)this.paint();},
 guideTurn(e:WechatMiniprogram.TouchEvent){if(!this.eventOk(e)||!this.data.guideStep||(this.data.view==='rest'||this.data.view==='pending')||(this.data.view==='play'&&!this.playAllowed()))return;const direction=e.currentTarget.dataset.direction;if(direction!=='back'&&direction!=='next')return;this.setData({guideStep:Math.max(1,Math.min(4,this.data.guideStep+(direction==='back'?-1:1))),token:++this._session,scrollTarget:'th-top-'+this._session});},
 closeGuide(e:WechatMiniprogram.TouchEvent){if(!this.eventOk(e)||!this.data.guideStep||(this.data.view==='rest'||this.data.view==='pending')||(this.data.view==='play'&&!this.playAllowed()))return;this.setData({guideStep:0,token:++this._session});if(this._game)this.paint();},
 helpMenu(e:WechatMiniprogram.TouchEvent){if(!this.gate(e,['read','arrange','predict','watch','method','places','result']))return;this.stopPlay();if(this._game?.phase==='rehearsing')this._game=reduceTheatre(this._game,{type:'pause'});if(!this._returnPanel)this._returnPanel=this._panel;this.switchPanel('help');},
 helpAction(e:WechatMiniprogram.TouchEvent){if(!this.gate(e,['read','arrange','predict','watch','method','places','help','hint']))return;this.stopPlay();if(this._game?.phase==='rehearsing')this._game=reduceTheatre(this._game,{type:'pause'});if(this._panel!=='hint'){if(!this._returnPanel)this._returnPanel=this._panel;this.setData({help:1});this.switchPanel('hint');}else{this.setData({help:Math.min(3,this.data.help+1)});++this._session;this.paint();}},
 paint(){
  const g=this._game;if(!g)return;const chapter=THEATRE_CHAPTERS.find(c=>c.id===g.chapter)!,frame=getTheatreFrame(g),found=g.phase==='complete';
  const clue=g.feedback!==this._lastFeedback&&g.feedback?.clueId?g.feedback.clueId:(chapter.clues.some(c=>c.id===this.data.clue)?this.data.clue:chapter.clues[0].id);this._lastFeedback=g.feedback;
  const ci=Math.max(0,chapter.clues.findIndex(c=>c.id===clue)),si=Math.max(0,g.plan.indexOf(this._selected!));
  const guessed=locations.find(l=>l.id===g.location)?.name??'还没放猜想';const at=g.location==='bridge'?55:g.location==='dock'?86:18;
  const stepNo=this._panel==='read'||this._panel==='stage'?1:g.phase==='planning'?2:g.phase==='predicting'?3:g.phase==='rehearsing'?4:5;
  const completed=getTheatreComparison(g),previous=this._previousWork?getTheatreComparison(this._previousWork):null;
  const canCompare=g.chapter==='return'&&!!completed&&!!previous;
  const comparison=this._panel==='compare'&&canCompare?(this._compareSide==='core'?previous:completed):null;
  const comparisonHolder=comparison?.beforeDrop.holder==='aqing'?'阿青':'阿禾';
  const comparisonPlace=locations.find(l=>l.id===comparison?.droppedAt)?.name??'';
  const stepTitle=['读线索','排顺序','猜地点','演一遍','找木剑'][stepNo-1];
  const labels:Record<Panel,string>={director:this._directorLine==='return'?'用这句排一遍 →':'请选择另一句',compare:'回到我的结局',read:this._returnPanel?'回到刚才的操作':this._previousWork?'去放好新增的一拍 →':'开始排这出戏 →',arrange:g.feedback?'调整后再试 →':'顺序排好了 →',predict:g.location?`就猜${guessed}，开演`:'先放一个地点猜想',watch:this._auto?'暂停演出':g.frame===0?'演第1拍 →':'演下一拍 →',method:g.feedback?'换个地方再试 →':g.method?'用这个办法去找 →':'先选一种找回办法',places:'就去这个地方 →',result:'这次先谢幕',help:'回到刚才的操作',hint:'回去试试',stage:'回到刚才的操作',origin:'回到我的结局'};
  const line=g.frame?({give:'阿青接住了木剑。',return:'阿禾又接回了木剑。',drop:'扑通！木剑藏进布海里了。',dock:'船走到了码头，岸边没有跟着走。',tie:'红绳系好了，船停在这里。'}[g.plan[g.frame-1]]):'按“演第1拍”，纸偶才会开始。';
  const actualName=g.stage.droppedAt==='bridge'?'石桥下':'柳树下';
  // Re-sending scroll-into-view on each clock paint pulls native scrolling back to the anchor.
  const scrollTarget=(this.data.guideStep||this._panel!=='arrange'||this._focus==='top'?'th-top':`th-beat-${g.plan[si]}`)+'-'+this._session;
  this.setData({...(scrollTarget!==this.data.scrollTarget?{scrollTarget}:{}),directorLine:this._directorLine,directorReplay:!!this._previousWork,canCompare,comparison,comparisonHolder:comparison?comparisonHolder:'',comparisonPlace,comparisonLabel:comparison?(this._compareSide==='core'?'刚才那句':'改后这句'):'',comparisonSide:this._compareSide,
   panel:this._panel,game:{...g,stage:frame.stage},chapter,token:this._session,clue,clueIndex:ci,clueCount:chapter.clues.length,clueText:chapter.clues[ci].text,
   selectedIndex:si,selectedName:shortNames[g.plan[si]],canUp:si>0,canDown:si<g.plan.length-1,
   plan:g.plan.map((id,index)=>({id,name:shortNames[id],full:THEATRE_EVENTS[id],index,selected:id===this._selected})),
   stepNo,stepTitle,primaryLabel:labels[this._panel],primaryDisabled:(this._panel==='director'&&this._directorLine!=='return')||(this._panel==='predict'&&!g.location)||(this._panel==='method'&&!g.method),
   task:this._panel==='arrange'?'点选一拍，再用上移／下移换位置。':this._panel==='predict'?'先猜一猜，掉下时木剑会留在哪儿？':this._panel==='method'?'地点有了，你想用哪种办法？':'',
   showStage:['predict','watch','method','places','result','stage','compare'].includes(this._panel)&&!this.data.guideStep,optionalStage:this._panel==='read',
   currentLine:line,boatLeft:comparison?18:found&&g.method==='boat'?18:frame.stage.boat==='dock'?54:18,rope:comparison?comparison.beforeDrop.redRope:found&&g.method==='boat'?false:frame.stage.redRope,
   heldBy:comparison?(comparison.beforeDrop.holder??''):found?(g.method==='boat'?(g.stage.droppedAt==='bridge'?'aqing':'ahe'):'ahe'):(frame.stage.holder??''),showSword:false,swordLeft:found?(g.stage.droppedAt==='bridge'?55:18):0,
   shoreHelper:!comparison&&found&&g.method==='shore',helperLeft:found?at:0,showGuess:!!g.location&&!found&&this._panel!=='read',guessLeft:at,guessName:guessed,
   foundLine:found?`掉下时${g.stage.droppedAt==='bridge'?'阿青':'阿禾'}拿着，留在${actualName}。`:'',
   feedback:g.feedback?.message??'',feedbackClue:g.feedback?.clueId?chapter.clues.find(c=>c.id===g.feedback!.clueId)?.text??'':'',conflictIndex:g.feedback?.eventIndex??-1,
   contextLabel:this._panel==='read'?'舞台':this._panel==='result'?'原典':this._panel==='method'&&!g.feedback?'改地点':'线索',contextPanel:this._panel==='read'?'stage':this._panel==='result'?'origin':this._panel==='method'&&!g.feedback?'places':'read',isOverlay:['help','hint','stage','origin','director','compare'].includes(this._panel),
   nextShort:g.chapter==='first'?'双人上场':g.chapter==='core'?'多一句归还':'交接再试',nextChapter:g.chapter==='first'?'core':g.chapter==='core'?'return':'core',nextLabel:g.chapter==='first'?'换两位纸偶，再演一出':g.chapter==='core'?'阿青多说了一句，再试试':'再试交接那一出',autoPlaying:this._auto,returnLabel:this._returnPanel?'回到刚才的操作':'',
  });
 },
 home(e:WechatMiniprogram.TouchEvent){if(!this.eventOk(e))return;this._previousWork=null;this.setData({comparison:null,canCompare:false,directorReplay:false});wx.reLaunch({url:'/pages/family-home/family-home'});},
 posterError(){this.setData({poster:false});},
 onShareAppMessage(){return {title:'纸上戏班：先猜一猜，再把木剑找回来',path:'/pages/family-home/family-home'};},
});
