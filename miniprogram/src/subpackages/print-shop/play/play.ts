import { readStateChecked, readFamilySnapshot, childBudget, familyClearEpoch, printShopPrepared, preparePrintShop } from '../../../lib/family-runtime.ts';
import { createPrint, reducePrint, printActionReason, printVerdict, printMatch, printComplete, printStock, printTargetLabel, printDeliveryProgress, GLYPHS, GLYPH_ASSETS, PRINT_LEVELS, PRINT_METADATA, type PrintState, type PrintAction, type PrintLevel, type Glyph, type Plate, type Slot, type Offset, type PrintTarget } from '../../../../../packages/family/print-shop.ts';
import { printRevealFrame, printScene, printRuns, printReliefRuns, printMetrics, type PrintScene } from './scene.ts';
import { printReveal } from './reveal.ts';
import { printPlaten, printDock } from './presentation.ts';
type Input={currentTarget:{dataset:Record<string,unknown>};touches?:Touch[];changedTouches?:Touch[]};
type Touch={identifier:number;clientX?:number;clientY?:number;x?:number;y?:number};
type Rect={left:number;top:number;width:number;height:number};
type Drag={id:number;session:number;glyph:Glyph|null;from:Slot|null;tapSlot:Slot|null;x:number;y:number;moved:boolean};
const isSlot=(n:number):n is Slot=>Number.isInteger(n)&&n>=0&&n<4;
const isLevel=(n:number):n is PrintLevel=>Number.isInteger(n)&&n>=1&&n<=6;
type WindowInfo=Pick<WechatMiniprogram.SystemInfo,'windowWidth'|'windowHeight'|'screenHeight'|'statusBarHeight'|'safeArea'>&{screenTop?:number};
const windowKey=(i:WindowInfo)=>[i.windowWidth,i.windowHeight,i.screenHeight,i.screenTop,i.safeArea?.bottom].join(':');
const slots=['左一','左二','右二','右一'];
Page({
  _layoutGen:0,_rectGen:0,_layoutTrusted:false,_layoutPending:false,_pendingPlaten:false,_revealPending:false,
  _clockGen:0,_trusted:false,_resumePlay:false,_epoch:-1,_session:0,_visible:false,_leaving:false,_leaveRequest:0,_surfaceGen:0,_drawGen:0,
  _games:{} as Partial<Record<PrintLevel,PrintState>>,_level:1 as PrintLevel,_game:null as PrintState|null,
  _clock:null as ReturnType<typeof setInterval>|null,_surfaceReady:false,
  _focusedReveal:null as PrintState|null,_animation:null as ReturnType<typeof printReveal>|null,_revealSnapshot:null as {state:PrintState;scene:PrintScene;width:number;height:number;platenReady:boolean}|null,
  _rect:null as Rect|null,_drag:null as Drag|null,_ignoreTapUntil:0,_touchCancelled:false,
  data:{pendingBack:false,paperFrame:null as {style:string;face:string;markWidth:number}|null,paperLeft:0,paperTop:0,paperWidth:0,paperHeight:0,paperMarkWidth:4,surfaceBackground:'#d9be8f',layoutFixed:false,centralHeight:0,scrollTop:0,scrollTarget:'',directTouch:false,stageWidth:240,stageHeight:245.15625,innerLeft:31.87,innerTop:24.47,narrow:false,platenReady:false,platenError:false,clothError:false,dock:[] as ReturnType<typeof printDock>,dockReason:'',deliveryProgress:'',paperPreviewRuns:[] as ReturnType<typeof printRuns>,paperSummary:'',view:'prepare',readFailureReason:'',budgetUnsaved:false,large:false,token:0,restSeconds:0,tools:false,surfaceError:false,motion:true,busy:false,
    width:288,height:216,safe:0,game:null as PrintState|null,task:'',title:'',feedback:'',notice:'',inspection:'work',sceneTitle:'印版 · 凸面朝上',selected:null as Slot|null,material:null as Glyph|null,
    ghost:null as {asset:string;x:number;y:number}|null,runs:[] as ReturnType<typeof printRuns>,reliefRuns:[] as ReturnType<typeof printReliefRuns>,covered:false,plateSurface:true,textBoard:false,inPlateText:'',slots:[] as Array<Record<string,unknown>>,tray:[] as Array<Record<string,unknown>>,plates:[] as Array<Record<string,unknown>>,
    positions:[] as Array<Record<string,unknown>>,levels:[] as Array<Record<string,unknown>>,shelves:[] as Array<Record<string,unknown>>,metadata:PRINT_METADATA,
    editable:false,canInk:false,canCover:false,canLift:false,canDeliver:false,canContinue:false,canNew:false,canRemove:false,
    inkReason:'',coverReason:'',liftReason:'',currentStatus:'',selection:'',complete:false,hasReference:false,hasSheet:false,inspectReadonly:false,placementHint:'',
  },
  onLoad(){this._epoch=familyClearEpoch();this._games={};this._game=null;this._level=1;},
  alive(){return this._visible&&!this._leaving&&this._epoch===familyClearEpoch();},
  valid(e:Input){return this.alive()&&String(e.currentTarget.dataset.token)===String(this._session);},
  stopClock(){++this._clockGen;if(this._clock!==null)clearInterval(this._clock);this._clock=null;},
  startClock(){
    this.stopClock();if(!this.alive())return;const gen=this._clockGen,epoch=this._epoch;
    this._clock=setInterval(()=>{if(gen!==this._clockGen||epoch!==this._epoch||!this.alive())return;this.tick();},1000);
  },
  cancelDrag(){this._drag=null;if(this.data.ghost)this.setData({ghost:null});},
  stopDraw(preserve=false){++this._drawGen;if(!preserve){this._animation?.cancel();this._animation=null;this._revealSnapshot=null;this._revealPending=false;this.setData({paperFrame:null,pendingBack:false});}if(this.data.busy)this.setData({busy:false});},
  releaseSurface(){this._layoutPending=false;this._revealPending=false;++this._layoutGen;++this._rectGen;this._layoutTrusted=false;this.stopDraw();this.cancelDrag();++this._surfaceGen;this._surfaceReady=false;this._rect=null;this.setData({directTouch:false,layoutFixed:false,pendingBack:false,paperFrame:null});},
  dimensions(_large?:boolean){
    const api=wx as typeof wx&{getWindowInfo?:()=>WindowInfo};
    const info:WindowInfo=api.getWindowInfo?api.getWindowInfo():wx.getSystemInfoSync();
    // With no screen origin, reserve the known screen edge inset once. No
    // guessed navigation-bar height is added to the measured content root.
    const edge=Math.max(0,(info.screenHeight||0)-(info.safeArea?.bottom??info.screenHeight??0));
    const safe=Number.isFinite(info.screenTop)?Math.max(0,Math.min(info.screenHeight,info.screenTop!+info.windowHeight)-(info.safeArea?.bottom??info.screenHeight)):edge;
    return{...printPlaten(info.windowWidth||320,this._level),safe,layoutFixed:false,centralHeight:0};
  },
  reflow(after?:()=>void,reveal=false){
    if(!this.alive()||this.data.view!=='play'||this.data.tools)return;
    if(this._drag)this.cancelTouch();this.stopDraw(reveal);this._revealPending=reveal&&this.data.motion;this._rect=null;this._layoutTrusted=false;++this._surfaceGen;++this._rectGen;
    this._layoutPending=true;const gen=++this._layoutGen,epoch=this._epoch,session=++this._session;
    this.setData({directTouch:false,layoutFixed:false,token:session,pendingBack:this._revealPending,paperFrame:null});this.paint();
    const api=wx as typeof wx&{getWindowInfo?:()=>WindowInfo};
    const before=api.getWindowInfo?api.getWindowInfo():wx.getSystemInfoSync(),key=windowKey(before);
    const same=()=>this.alive()&&key===this.windowKey()&&gen===this._layoutGen&&epoch===this._epoch&&session===this._session&&this.data.view==='play'&&!this.data.tools;
    if(reveal&&this._revealSnapshot)this.armReveal(same);
    let settled=false;
    const finish=(rows?:Array<Rect|null>)=>{
      if(settled||!same()||!this.checkedPlay()||!same())return;settled=true;
      const now=api.getWindowInfo?api.getWindowInfo():wx.getSystemInfoSync();
      const [root,head,dock,notice]=rows||[],valid=(r:Rect|null|undefined)=>!!r&&Number.isFinite(r.width)&&Number.isFinite(r.height)&&r.width>0&&r.height>0;
      const trusted=key===windowKey(now)&&valid(root)&&valid(head)&&valid(dock)&&root!.width<=now.windowWidth+1&&root!.height<=now.screenHeight;
      this._layoutTrusted=trusted;
      const dims=this.dimensions(),available=trusted?root!.height-dims.safe-head!.height-dock!.height-(valid(notice)?notice!.height+8:0):0;
      this.setData({...dims,...(trusted?printPlaten(root!.width,this._level):{}),layoutFixed:trusted&&root!.width>=300&&available>=224,centralHeight:Math.max(0,available),token:session},()=>{
        if(!same()||!this.checkedPlay()||!same())return;this.paint();this.initSurface(after);
      });
    };
    this.setData({token:session},()=>{
      if(!same())return;
      try{const q=wx.createSelectorQuery();q.select('#printRoot').boundingClientRect();q.select('#printHeader').boundingClientRect();q.select('#printDock').boundingClientRect();q.select('#printNotice').boundingClientRect();q.exec((rows:Array<Rect|null>)=>finish(rows));}catch{finish();}
    });
  },
  scrollTo(selector:string,duration:number,success?:()=>void,fail?:()=>void){
    const session=this._session,epoch=this._epoch;
    const done=()=>{if(this.alive()&&session===this._session&&epoch===this._epoch&&this.checkedPlay()&&session===this._session){this.measureRect();success?.();}};
    if(this.data.layoutFixed){this.setData({scrollTarget:'',scrollTop:0},()=>{if(!this.alive()||session!==this._session)return;this.setData({scrollTarget:selector.slice(1)},done);});}
    else{try{wx.pageScrollTo({selector,duration,success:done,fail:()=>{if(this.alive()&&session===this._session)fail?.();}});}catch{fail?.();}}
  },
  updateDirectTouch(){
    const r=this._rect,s=this._game;
    if(!r||!s||!this._layoutTrusted||!this._trusted||this.data.inspection!=='work'||s.phase!=='open'||this.data.tools||this.data.view!=='play'||![3,4,6].includes(s.level)){if(this.data.directTouch)this.setData({directTouch:false});return;}
    const m=printMetrics(printScene(s,'work'),this.data.width,this.data.height);
    this.setData({directTouch:m.w/4*r.width/this.data.width>=48&&m.h*r.height/this.data.height>=48});
  },
  artLoaded(){if(!this.alive()||this.data.platenError)return;if(this.data.busy||this._revealSnapshot){this._pendingPlaten=true;return;}this.setData({platenReady:true});if(this.data.view==='play'&&!this._layoutPending)this.draw();},
  artFailed(e:Input){if(!this.alive())return;if(e.currentTarget.dataset.art==='cloth')this.setData({clothError:true});else{this._pendingPlaten=false;this.setData({platenError:true,platenReady:false});if(this.data.view==='play'&&!this.data.busy&&!this._layoutPending)this.draw();}},
  syncEpoch(){
    const epoch=familyClearEpoch();if(this._epoch===epoch)return;
    this.releaseSurface();this._epoch=epoch;this._games={};this._game=null;this._level=1;this._trusted=false;this._resumePlay=false;++this._session;
    this.setData({game:null,inspection:'work',selected:null,material:null,token:this._session});
  },
  unavailable(reason:'read'|'invalid'|'conflict'){
    this._trusted=false;
    if(this.data.view!=='unavailable'){
      this._resumePlay=this.data.view==='play'&&!this.data.tools;this.releaseSurface();++this._session;
      this.setData({view:'unavailable',tools:false,selected:null,material:null,inspection:'work',restSeconds:0,token:this._session});
    }
    this.setData({readFailureReason:reason,budgetUnsaved:false});
  },
  onShow(){
    this.stopClock();this.releaseSurface();this._visible=true;this._leaving=false;++this._session;++this._leaveRequest;this.syncEpoch();
    this.setData({...this.dimensions(),tools:false,surfaceError:false,selected:null,material:null,notice:'',token:this._session});
    this.tick(true);this.startClock();
  },
  onReady(){this.reflow();},
  onResize(){if(!this.alive())return;this.releaseSurface();++this._session;this.setData({...this.dimensions(),selected:null,material:null,token:this._session});if(this.tick()){this.paint();this.reflow();}},
  onHide(){const settle=this.alive()&&this._game!==null&&printShopPrepared();this._visible=false;++this._session;++this._leaveRequest;this.stopClock();this.releaseSurface();if(settle)childBudget(false);},
  onUnload(){this.onHide();this._games={};this._game=null;},
  tick(refresh=false){
    if(!this.alive()){this.stopClock();this.releaseSurface();return false;}
    const active=this._game!==null&&(this.data.view==='play'||this.data.view==='unavailable'&&this._resumePlay)&&!this.data.tools;
    let snapshot=readFamilySnapshot(active);
    if(!snapshot.ok){this.unavailable(snapshot.reason);return false;}
    if(snapshot.epoch!==this._epoch||snapshot.epoch!==familyClearEpoch()){this.unavailable('conflict');return false;}
    this._trusted=true;
    if(!printShopPrepared()){
      if(this._game){this.releaseSurface();this._games={};this._game=null;this._level=1;refresh=true;}
    }else if(!this._game){this._game=this._games[this._level]||createPrint(this._level);refresh=true;}
    let restSeconds=Math.max(0,Math.ceil((snapshot.budget.restUntil-Date.now())/1000));
    let view=restSeconds>0?'rest':this._game?'play':'prepare';
    let rebuild=refresh||view!==this.data.view||snapshot.state.large!==this.data.large;
    if(view==='play'&&!active&&(rebuild||!this.data.tools)){
      // A trusted rest/recovery/initial transition is now actually starting play.
      // Use the whole new snapshot; rendering must never start the budget clock.
      const started=readFamilySnapshot(true);
      if(!started.ok){this.unavailable(started.reason);return false;}
      if(started.epoch!==this._epoch||started.epoch!==familyClearEpoch()){this.unavailable('conflict');return false;}
      snapshot=started;restSeconds=Math.max(0,Math.ceil((snapshot.budget.restUntil-Date.now())/1000));
      view=restSeconds>0?'rest':this._game?'play':'prepare';
      rebuild=refresh||view!==this.data.view||snapshot.state.large!==this.data.large;
    }
    if(rebuild){this.releaseSurface();++this._session;}
    this._resumePlay=view==='play';
    const status={view,restSeconds,large:snapshot.state.large,readFailureReason:'',budgetUnsaved:!snapshot.persisted,token:this._session};
    if(rebuild)this.setData({...status,...this.dimensions(snapshot.state.large),tools:false,selected:null,material:null,inspection:'work'});
    else if(restSeconds!==this.data.restSeconds||status.budgetUnsaved!==this.data.budgetUnsaved||this.data.readFailureReason){const changed=status.budgetUnsaved!==this.data.budgetUnsaved;this.setData(status);if(changed&&view==='play'&&!this.data.tools)this.reflow();}
    if(rebuild){this.paint();if(view==='play')this.reflow();}
    return true;
  },
  retryRead(e:Input){if(!this.valid(e)||this.data.view!=='unavailable')return;this.tick(true);},
  prepare(e:Input){
    if(!this.valid(e)||this.data.view!=='prepare'||!this.tick()||!this.valid(e)||this.data.view!=='prepare')return;
    if(!preparePrintShop(this._epoch)){this.tick();if(this.data.view==='prepare')this.setData({notice:'暂时未能确认准备，请重试。'});return;}
    this._game=createPrint();this._level=1;this._games={};++this._session;this.setData({view:'play',token:this._session});this.tick(true);
  },
  checkedPlay(){
    // Pure preview/render permission: reject stale owners before any shared read.
    const session=this._session;
    if(!this.alive()||!this._game||this.data.view!=='play'||this.data.tools)return false;
    const checked=readStateChecked();
    if(!checked.ok){this.unavailable(checked.reason);return false;}
    if(session!==this._session||checked.epoch!==this._epoch||!this.alive()||!printShopPrepared())return false;
    if(checked.state.budget.restUntil>Date.now()){
      this.releaseSurface();++this._session;this._resumePlay=false;
      this.setData({view:'rest',restSeconds:Math.ceil((checked.state.budget.restUntil-Date.now())/1000),tools:false,selected:null,material:null,token:this._session});return false;
    }
    return true;
  },
  allowed(){const session=this._session;if(!this.alive()||!this._game||this.data.view!=='play'||!this.tick())return false;return session===this._session&&this.alive()&&this._trusted&&this.data.view==='play'&&Boolean(this._game)&&!this.data.tools;},
  paint(){
    const s=this._game;if(!s){this.setData({game:null,token:this._session});return;}
    this._games[s.level]=s;
    const inspection=this.data.inspection,readonly=inspection!=='work',active=this._trusted&&this.data.view==='play'&&!readonly&&!this.data.tools;
    const scene=printScene(s,inspection),editable=active&&s.phase==='open',metrics=printMetrics(scene,this.data.width,this.data.height),wood=this._revealSnapshot?.platenReady??(this.data.platenReady&&!this.data.platenError);
    const paperFirst=s.level===5&&s.sheet.length===1?'先点续套':'先换新纸';
    const inkReason=readonly?'只读查看':s.phase==='open'?(s.ink?'已上墨':'凸面着墨'):s.phase==='covered'?'纸盖着':paperFirst;
    const coverReason=readonly?'只读查看':s.phase==='open'?'压出印迹':s.phase==='covered'?'纸已盖好':paperFirst;
    const liftReason=readonly?'只读查看':s.phase==='covered'?'左翻看印面':s.phase==='open'?'先覆纸':'已经揭开';
    const match=printMatch(s),targets=PRINT_LEVELS[s.level-1].targets;
    const progress=s.level===6&&s.phase==='revealed'&&targets.some(id=>Boolean(s.accepted[id]))?printDeliveryProgress(s):'';
    const feedback=printVerdict(s)+(progress&&!this.data.notice.includes(progress)?progress:'');
    this.setData({dock:printDock(s,readonly,this._trusted&&this.data.view==='play'&&!this.data.tools),dockReason:readonly?'':s.phase==='open'?'覆纸也能试空白；先覆后揭。':s.phase==='covered'?'揭开后看印面。':'换纸保留版面与已交页。',deliveryProgress:s.level===6||printComplete(s)?printDeliveryProgress(s):'',paperPreviewRuns:printRuns(printScene({...s,phase:'revealed'},'work'),92,92),paperSummary:`工作纸保留${s.sheet.map(l=>l.color==='red'?'红色':'黑色').join('、')}印迹；下一版还没印。`,game:s,title:PRINT_LEVELS[s.level-1].title,task:PRINT_LEVELS[s.level-1].task,feedback:readonly?'这里只读查看，版面和纸页都不会改变。点“回到工作纸”继续。':feedback,token:this._session,
      paperLeft:metrics.x,paperTop:metrics.y,paperWidth:metrics.w,paperHeight:metrics.h,paperMarkWidth:Math.max(4,metrics.unit),surfaceBackground:scene.covered?'#DCC89B':scene.plate?(wood?'transparent':'#D9BE8F'):'#FFFDF4',editable,textBoard:scene.text,plateSurface:scene.plate,covered:scene.covered,runs:printRuns(scene,this.data.width,this.data.height),reliefRuns:printReliefRuns(scene,this.data.width,this.data.height),
      sceneTitle:readonly?inspection==='plate'?'只读 · 当前印版':inspection==='reference'?'只读 · 上一张样页':`只读 · 已交《${printTargetLabel(inspection as PrintTarget)}》`:s.phase==='open'?'印版 · 凸面朝上':s.phase==='covered'?'纸背 · 印面朝下':'这一张 · 印面朝上',
      inkReason,coverReason,liftReason,canInk:active&&!printActionReason(s,{type:'ink'})&&!s.ink,canCover:active&&!printActionReason(s,{type:'cover'}),canLift:active&&!printActionReason(s,{type:'lift'}),canDeliver:active&&!printActionReason(s,{type:'deliver'}),canContinue:active&&!printActionReason(s,{type:'continue'}),canNew:active&&!printActionReason(s,{type:'new'}),
      canRemove:editable&&this.data.selected!==null&&Boolean(s.slots[this.data.selected]),inspectReadonly:readonly,hasSheet:s.sheet.length>0,hasReference:s.reference.length>0,complete:printComplete(s),
      currentStatus:s.phase==='revealed'?match&&targets.includes(match)?`当前试印：符合《${printTargetLabel(match)}》${s.accepted[match]?'（这一页已交过）':'（尚未交付）'}`:'当前试印：还不符合委托':s.phase==='covered'?'当前纸还盖在版上，尚未揭开。':s.sheet.length?'这张纸保留了第一版，正在准备套印。':'这一张还未压印。',
      slots:s.slots.map((id,i)=>({slot:i,name:slots[i],glyph:id||'空',selected:this.data.selected===i})),
      inPlateText:s.slots.filter(Boolean).join('、'),
      tray:[3,4,6].includes(s.level)?printStock(s).map(id=>({glyph:id,asset:GLYPH_ASSETS[id],available:true,selected:this.data.material===id})):[],
      plates:(s.level===2?['left','right']:s.level===5?['frame','flower']:[]).map((p,i)=>({plate:p,name:s.level===2?(i===0?'鸟纹甲':'鸟纹乙'):p==='frame'?'黑框版':'红花版',selected:s.plate===p})),
      positions:[-2,0,2].flatMap(dy=>[-2,0,2].map(dx=>({key:`${dx},${dy}`,dx,dy,label:`${dy<0?'上':dy>0?'下':''}${dx<0?'左':dx>0?'右':''}`||'中',selected:s.offset[0]===dx&&s.offset[1]===dy}))),
      levels:PRINT_LEVELS.map(l=>({id:l.id,title:l.title,difference:l.difference,current:l.id===s.level,done:Boolean(this._games[l.id]&&printComplete(this._games[l.id]!))})),
      shelves:targets.map(id=>({id,label:printTargetLabel(id),delivered:Boolean(s.accepted[id]),runs:s.accepted[id]?printRuns(printScene(s,id),92,92):[]})),
      selection:this.data.material?`已拿起“${this.data.material}”${s.slots.every(Boolean)?'；槽都满了。先取消选择，再点有字的槽取回字盘。':'，点一个空槽。'}`:this.data.selected!==null?`${slots[this.data.selected]}：${s.slots[this.data.selected]||'空槽'}${s.slots[this.data.selected]?'，可取回字盘。':'。'}`:s.slots.every(Boolean)?'换字先点有字的槽，再取回字盘。':'点字盘里的字，再点空字槽。',
      placementHint:s.level===5?`红花版位置：${s.offset[0]<0?'左':s.offset[0]>0?'右':'中'}${s.offset[1]<0?'上':s.offset[1]>0?'下':''}。印页左右相反。`:s.level===2?`当前版${s.rotation?'已转半圈，脚在上边':'上边朝上'}。纸上左右会反过来。`:'',
    });
  },
  commit(a:PrintAction){
    if(!this.allowed()||this.data.inspection!=='work')return;
    const s=this._game!,reason=printActionReason(s,a),next=reducePrint(s,a);this.cancelDrag();
    if(next===s){this.setData({notice:reason||'当前状态保留。'});this.paint();return;}
    this.stopDraw();
    this._game=next;this._revealPending=a.type==='lift'&&this.data.motion;this._revealSnapshot=this._revealPending?{state:next,scene:printScene(next,'work'),width:this.data.width,height:this.data.height,platenReady:this.data.platenReady&&!this.data.platenError}:null;++this._session;this.setData({pendingBack:this._revealPending,paperFrame:null,notice:a.type==='deliver'?(next.level===6?printDeliveryProgress(next):`《${printTargetLabel(printMatch(next)!)}》已放到书架。`):a.type==='new'?'新纸放好了；版面和已交页保留。':a.type==='continue'?'这张纸保留着，换另一块版再上墨。':a.type==='restart'?'本关从初始材料重新开始。':'',inspection:'work',selected:null,material:null,token:this._session});
    this.paint();this.reflow(()=>{if(a.type==='lift')this.reveal();else{this.draw();if(['ink','cover','deliver','new','continue'].includes(a.type))this.scrollTo(a.type==='deliver'?'#printResult':'#printWork',this.data.motion?160:0);}},a.type==='lift');
  },
  choose(slot:Slot){if(!this.allowed()||this.data.inspection!=='work'||this._game?.phase!=='open')return;
    if(this.data.material){this.commit({type:'place',glyph:this.data.material,slot});return;}
    ++this._session;this.setData({selected:slot,material:null,notice:'',token:this._session});this.paint();if(this._layoutPending)this.reflow();else this.draw();
  },
  cell(e:Input){if(!this.valid(e)||Date.now()<this._ignoreTapUntil)return;const n=Number(e.currentTarget.dataset.slot);if(isSlot(n))this.choose(n);},
  material(e:Input){if(!this.valid(e)||Date.now()<this._ignoreTapUntil||!this.allowed()||this.data.inspection!=='work'||this._game?.phase!=='open')return;const g=e.currentTarget.dataset.glyph as Glyph;if(!GLYPHS.includes(g)||!printStock(this._game).includes(g))return;this.cancelDrag();++this._session;this.setData({material:g,selected:null,notice:'',token:this._session});this.paint();if(this._layoutPending)this.reflow();else this.draw();},
  plate(e:Input){if(!this.valid(e)||Date.now()<this._ignoreTapUntil)return;const p=e.currentTarget.dataset.plate;if(['left','right','frame','flower'].includes(String(p)))this.commit({type:'plate',plate:p as Plate});},
  position(e:Input){if(!this.valid(e)||Date.now()<this._ignoreTapUntil)return;const dx=Number(e.currentTarget.dataset.dx),dy=Number(e.currentTarget.dataset.dy);if([-2,0,2].includes(dx)&&[-2,0,2].includes(dy))this.commit({type:'offset',dx:dx as Offset,dy:dy as Offset});},
  inspect(e:Input){if(!this.valid(e)||Date.now()<this._ignoreTapUntil||!this.allowed())return;const mode=String(e.currentTarget.dataset.inspection),s=this._game!;
    if(mode!=='work'&&!(mode==='plate'&&s.phase==='revealed')&&!(mode==='reference'&&s.reference.length)&&!s.accepted[mode as PrintTarget])return;
    this.stopDraw();this.cancelDrag();++this._session;this.setData({inspection:mode,selected:null,material:null,notice:'',token:this._session});this.paint();this.reflow(()=>this.scrollTo('#printWork',0));
  },
  level(e:Input){if(!this.valid(e)||!this.alive()||this.data.view!=='play'||!this.data.tools)return;if(!this.tick()||!this.valid(e)||this.data.view!=='play')return;const id=Number(e.currentTarget.dataset.level);if(!isLevel(id))return;
    this.releaseSurface();this._level=id;this._game=this._games[id]||createPrint(id);++this._session;this.setData({...this.dimensions(),tools:false,surfaceError:false,inspection:'work',selected:null,material:null,notice:'',token:this._session});this.tick(true);
  },
  action(e:Input){
    if(!this.valid(e)||Date.now()<this._ignoreTapUntil||!this.alive()||this.data.view!=='play')return;if(!this.tick()||!this.valid(e)||this.data.view!=='play')return;
    const a=String(e.currentTarget.dataset.action);
    if(a==='tools'){this.releaseSurface();++this._session;this.setData({tools:!this.data.tools,selected:null,material:null,token:this._session});if(this.data.tools){this.tick();this.paint();}else this.tick(true);return;}
    if(a==='motion'){this.stopDraw();++this._session;this.setData({motion:!this.data.motion,token:this._session});this.paint();this.draw();return;}
    if(a==='surface'){this.releaseSurface();++this._session;this.setData({surfaceError:false,token:this._session});this.paint();this.initSurface();return;}
    if(a==='restart'&&this.data.tools){this._game=createPrint(this._level);this.releaseSurface();++this._session;this.setData({tools:false,inspection:'work',selected:null,material:null,notice:'本关的版面和印页都从头开始。',token:this._session});this.tick(true);return;}
    if(a==='cancel'){if(!this.allowed())return;this.cancelDrag();++this._session;this.setData({selected:null,material:null,notice:'已取消选择，版面和纸保留。',token:this._session});this.paint();if(this._layoutPending)this.reflow();else this.draw();return;}
    if(a==='remove'){if(this.data.selected!==null)this.commit({type:'remove',slot:this.data.selected});return;}
    if(['ink','cover','lift','continue','new','deliver','turn'].includes(a))this.commit({type:a as 'ink'});
  },
  surfaceFailed(){this._layoutPending=false;this._surfaceReady=false;this._rect=null;this._layoutTrusted=false;this.setData({surfaceError:true,directTouch:false,...(!this.data.surfaceError?{notice:'显示区域暂时无法测量，可用下方按钮继续。'}:{})});this.paint();},
  initSurface(after?:()=>void){
    if(!this.alive()||this.data.view!=='play'||this.data.tools)return;
    const gen=++this._surfaceGen,rectGen=++this._rectGen,epoch=this._epoch,session=this._session,key=this.windowKey();let settled=false;
    const finish=(r:Rect|null)=>{
      if(settled||!this.alive()||session!==this._session||gen!==this._surfaceGen||epoch!==this._epoch||key!==this.windowKey()||this.data.tools||this.data.view!=='play')return;
      if(!this.checkedPlay()||session!==this._session||gen!==this._surfaceGen||epoch!==this._epoch)return;settled=true;
      if(!r||!r.width||!r.height){this.surfaceFailed();after?.();return;}
      this._surfaceReady=true;this._layoutPending=false;this.setData({surfaceError:false});if(rectGen===this._rectGen){this._rect=r;this.updateDirectTouch();}else this.measureRect();this.draw(false,true);after?.();
    };
    try{wx.createSelectorQuery().select('#printSurface').boundingClientRect((r:Rect)=>finish(r)).exec();}catch{finish(null);}
  },
  windowKey(){const api=wx as typeof wx&{getWindowInfo?:()=>WindowInfo};return windowKey(api.getWindowInfo?api.getWindowInfo():wx.getSystemInfoSync());},
  armReveal(layoutCurrent:()=>boolean){
    const snapshot=this._revealSnapshot!;
    const same=()=>layoutCurrent()&&this._revealSnapshot===snapshot&&this._game===snapshot.state&&this.data.inspection==='work'&&this._game.phase==='revealed';
    const current=()=>same()&&this.checkedPlay()&&same();
    this._animation=printReveal({current,now:()=>Date.now(),
      render:(p,ack)=>{if(current())this.showFrame(snapshot.scene,snapshot.width,snapshot.height,p,ack);},
      finish:degraded=>{if(!current())return;if(this._layoutPending){++this._layoutGen;++this._surfaceGen;this._layoutTrusted=false;this._surfaceReady=false;this._rect=null;this.setData({directTouch:false});}this._revealPending=false;this._layoutPending=false;this._animation=null;this._revealSnapshot=null;this.setData({pendingBack:false,paperFrame:null,...(degraded?{notice:'揭纸动效暂时不可用，已显示这张印迹。'}:{})});this.focusResult();}
    });
  },
  showFrame(scene:PrintScene,width:number,height:number,p:number,ack?:()=>void){
    const m=printMetrics(scene,width,height),f=p<1&&!scene.plate&&!scene.covered?printRevealFrame(scene,width,height,p):null;
    const paperFrame=f?{face:f.face,markWidth:Math.max(4,m.unit),style:`left:${f.left}px;top:${f.top}px;width:${m.w}px;height:${m.h}px;transform:scale(${f.width/m.w},${f.height/m.h});`}:null;
    this.setData({pendingBack:false,paperFrame},ack);
  },
  focusResult(){
    if(!this._game||this._game.phase!=='revealed'||this._focusedReveal===this._game)return;this._focusedReveal=this._game;
    const epoch=this._epoch,session=this._session,gen=this._drawGen;
    this.setData({busy:false},()=>{
      if(!this.alive()||epoch!==this._epoch||session!==this._session||gen!==this._drawGen||this.data.view!=='play'||this.data.tools||this.data.inspection!=='work'||this._game?.phase!=='revealed')return;
      if(!this.checkedPlay()||epoch!==this._epoch||session!==this._session||gen!==this._drawGen)return;
      this.scrollTo('#printResult',this.data.motion?160:0);
    });
  },
  reveal(){
    if(!this.checkedPlay()||this._focusedReveal===this._game)return;
    if(!this._animation){this.draw(true);return;}
    const animation=this._animation,snapshot=this._revealSnapshot,epoch=this._epoch,session=this._session;
    const same=()=>this.alive()&&epoch===this._epoch&&session===this._session&&animation===this._animation&&snapshot===this._revealSnapshot&&this.data.view==='play'&&!this.data.tools&&this.data.inspection==='work';
    const current=()=>same()&&this.checkedPlay()&&same();
    if(!this.data.motion||!this._surfaceReady||snapshot?.width!==this.data.width||snapshot.height!==this.data.height){if(current())animation.complete();return;}
    this.setData({busy:true},()=>{if(current())this.scrollTo('#printWork',0,()=>{if(current())animation.start();},()=>{if(current())animation.complete(true);});});
  },
  draw(reveal=false,preservePending=false){
    if(!this.checkedPlay()||!this._game)return;
    if(preservePending&&this._revealPending&&this._revealSnapshot&&!reveal){const s=this._revealSnapshot;try{this.showFrame(s.scene,s.width,s.height,0);}catch{this._animation?.complete(true);}return;}
    if(reveal&&this._animation){this._animation.complete();return;}
    this.stopDraw();if(this._pendingPlaten){this._pendingPlaten=false;this.setData({platenReady:true});}
    this.showFrame(printScene(this._game,this.data.inspection),this.data.width,this.data.height,1);if(reveal)this.focusResult();
  },
  onPageScroll(){this.onWorkScroll();},
  onWorkScroll(){if(this._drag)this.cancelTouch();this._rect=null;this.setData({directTouch:false});this.measureRect();},
  measureRect(){const rectGen=++this._rectGen;if(!this.alive())return;const gen=this._surfaceGen,session=this._session,epoch=this._epoch,key=this.windowKey();
    const same=()=>this.alive()&&session===this._session&&epoch===this._epoch&&gen===this._surfaceGen&&rectGen===this._rectGen&&key===this.windowKey();
    try{wx.createSelectorQuery().select('#printSurface').boundingClientRect((r:Rect)=>{if(same()&&this.checkedPlay()&&same()){this._rect=r&&r.width>0&&r.height>0?r:null;this.updateDirectTouch();}}).exec();}catch{if(same()){this._rect=null;this.setData({directTouch:false});}}},
  point(t:Touch){const r=this._rect;if(!r)return null;const x=typeof t.clientX==='number'?(t.clientX-r.left)*this.data.width/r.width:t.x,y=typeof t.clientY==='number'?(t.clientY-r.top)*this.data.height/r.height:t.y;return typeof x==='number'&&typeof y==='number'&&Number.isFinite(x)&&Number.isFinite(y)?{x,y}:null;},
  pointSlot(p:{x:number;y:number}){if(!this._game)return null;const m=printMetrics(printScene(this._game,'work'),this.data.width,this.data.height),slot=Math.floor((p.x-m.x)/(m.w/4));return isSlot(slot)&&p.x>=m.x&&p.x<m.x+m.w&&p.y>=m.y&&p.y<=m.y+m.h?slot:null;},
  touchStart(e:Input){
    if(!this.valid(e)||!this.data.directTouch||!this.allowed()||this._game?.phase!=='open'||this.data.inspection!=='work'||![3,4,6].includes(this._level))return;
    if(e.touches?.length!==1){this.cancelTouch();return;}this._touchCancelled=false;this.cancelDrag();const t=e.touches[0],p=this.point(t);if(!p)return;
    const g=e.currentTarget.dataset.glyph as Glyph;let glyph:Glyph|null=null,from:Slot|null=null,tapSlot:Slot|null=null;
    if(GLYPHS.includes(g)&&printStock(this._game).includes(g))glyph=g;
    else if(!g){const slot=this.pointSlot(p);if(slot!==null){tapSlot=slot;from=this._game.slots[slot]?slot:null;glyph=this._game.slots[slot]||this.data.material;}}
    if(!glyph&&tapSlot===null)return;this._drag={id:t.identifier,session:this._session,glyph,from,tapSlot,x:p.x,y:p.y,moved:false};
  },
  cancelTouch(){this.cancelDrag();this._touchCancelled=true;this._ignoreTapUntil=Date.now()+350;},
  touchMove(e:Input){
    // A rejected old event must not clear a newer gesture or its preview.
    if(!this.valid(e))return;const d=this._drag;if(!d||d.session!==this._session)return;
    if(!this.checkedPlay()||e.touches?.length!==1){this.cancelTouch();return;}
    const t=e.touches[0],p=this.point(t);if(t.identifier!==d.id||!p){this.cancelTouch();return;}
    if(Math.hypot(p.x-d.x,p.y-d.y)>8)d.moved=true;
    if(d.moved&&d.glyph)this.setData({ghost:{asset:GLYPH_ASSETS[d.glyph],x:p.x-24,y:p.y-24}});
  },
  touchEnd(e:Input){
    if(!this.valid(e))return;const d=this._drag;
    if(!d){if(this._touchCancelled){this._ignoreTapUntil=Date.now()+350;if(e.touches?.length===0)this._touchCancelled=false;}return;}
    if(d.session!==this._session)return;
    // End is not necessarily the last finger, and a move event may be absent.
    if(!this.allowed()||e.touches?.length!==0||e.changedTouches?.length!==1){this.cancelTouch();return;}
    const t=e.changedTouches[0],p=this.point(t);if(t.identifier!==d.id||!p){this.cancelTouch();return;}
    this.cancelDrag();const moved=d.moved||Math.hypot(p.x-d.x,p.y-d.y)>8;
    if(!moved){if(d.tapSlot!==null)this.choose(d.tapSlot);return;}
    this._ignoreTapUntil=Date.now()+350;
    const slot=this.pointSlot(p);
    if(slot===null||!this.data.directTouch||!d.glyph){this.setData({notice:'没有放进槽里，字和纸都保留。'});return;}
    const s=this._game!;if(d.from===slot)return;if(s.slots[slot]){this.setData({notice:'这里已有字，先取回字盘。'});return;}
    if(d.from===null){this.commit({type:'place',glyph:d.glyph,slot});return;}
    // Atomic local move: do not publish the intermediate remove state.
    const next=reducePrint(reducePrint(s,{type:'remove',slot:d.from}),{type:'place',glyph:d.glyph,slot});
    if(next.slots[slot]!==d.glyph)return;this.stopDraw();this._game=next;++this._session;this.setData({selected:null,material:null,notice:'字块搬好了，重新上墨。',token:this._session});this.paint();this.draw();
  },
  touchCancel(e:Input){if(!this.valid(e))return;const d=this._drag;if(!d||d.session!==this._session)return;if(e.changedTouches?.length&&!e.changedTouches.some(t=>t.identifier===d.id))return;this.cancelTouch();},
  home(e:Input){
    if(!this.valid(e))return;const epoch=this._epoch,request=++this._leaveRequest,settle=this._game!==null&&printShopPrepared();
    this._leaving=true;++this._session;this.stopClock();this.releaseSurface();if(settle)childBudget(false);
    wx.reLaunch({url:'/pages/family-home/family-home',fail:()=>{if(!this._visible||!this._leaving||request!==this._leaveRequest||epoch!==this._epoch||epoch!==familyClearEpoch())return;this._leaving=false;++this._session;this.setData({notice:'暂时没能返回，可以再点退出。',token:this._session});this.tick();this.paint();this.initSurface();if(this._clock===null&&this.alive())this.startClock();}});
  },
});
