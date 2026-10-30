import {readStateChecked, readFamilySnapshot, childBudget, familyClearEpoch, balancePrepared, prepareBalance} from '../../../lib/family-runtime.ts';
import {BALANCE_LEVELS, BALANCE_SOCKETS, createBalance, balanceLevel, reduceBalance, balanceResult, balanceSlot, balanceLocation, type BalanceState, type BalanceAction} from '../../../../../packages/family/balance-workshop.ts';
import {taskLabel, feedback, fixedText} from './presentation.ts';
type Touch = {identifier: number; clientX?: number; clientY?: number};
type Input = {currentTarget: {dataset: Record<string, unknown>}; touches?: Touch[]; changedTouches?: Touch[]};
type Rect = {left: number; top: number; width: number; height: number};
type Gesture = {id: number; session: number; selected: string; x: number; y: number; from: number; horizontal: boolean};
type Saved = {state: BalanceState; history: BalanceState[]; ever: boolean[]; task: number; started: boolean};
type WindowInfo = Pick<WechatMiniprogram.SystemInfo,'windowWidth'|'windowHeight'|'screenHeight'|'statusBarHeight'|'safeArea'> & {screenTop?: number};
type Scene = {id:string; preview:boolean; beam:string; pivot:string; pin:string; shadow:string; summary:string; pivotText:string; details:string[]; loads:{id:string;mass:number;style:string;fixed:boolean}[]};
const artRoot='/subpackages/balance-workshop/assets/woodwork/';
let pageSequence=0;
Page({
  _page:0, _destroyed:false,
  _expired:false, _clockGeneration:0, _readOk:false, _resumeView:'prepare', _epoch: -1, _session: 0, _visible: false, _leaving: false, _request: 0, _layout: 0, _measure: 0, _layoutPending:false,
  _state: null as BalanceState | null, _preview: null as BalanceState | null, _intent: null as BalanceAction | null,
  _started:false, _history: [] as BalanceState[], _ever: [false], _saved: {} as Record<number,Saved>,
  _gesture: null as Gesture | null, _rail: null as Rect | null, _ignoreTapUntil: 0,
  _clock: null as ReturnType<typeof setInterval> | null,
  data: {view:'prepare', expired:false, readMessage:'', hasGame:false, budgetPending:false, token:0, large:false, safe:0, width:296, narrow:false, fits:true, artRoot, artPage:0, artEpoch:-1, artFailures:{} as Record<string,boolean>, tools:false, about:false, task:0, selected:'B', level:1, title:'', taskText:'', fixed:'',
    feedback:[] as string[], localFeedback:[] as string[], notice:'', previewing:false, dragging:false, geometryError:false, measuring:true, restSeconds:0,
    selectedText:'', destination:'当前没有试摆', ready:false, canUndo:false, solved:false, allDone:false, everText:'', resultText:'', pivotText:'',
    objects:[] as {id:string; label:string; selected:boolean}[], slots:[] as {x:number; label:string; disabled:boolean; reason:string; accessibilityLabel:string; selected:boolean}[],
    details:[] as string[], holes:BALANCE_SOCKETS.map(x=>({x,label:['零','一','二','三','四'][Math.abs(x)],left:(x+4)/8*100})), layers:[] as Scene[],
    levels:[] as {id:number;title:string;ever:boolean;current:boolean}[], commissions:[] as {id:number;label:string;selected:boolean;ever:boolean}[]},
  onLoad() { this._page=++pageSequence; this._epoch=familyClearEpoch(); this.setData({artPage:this._page,artEpoch:this._epoch}); },
  artError(e:Input) {
    const d=e?.currentTarget?.dataset, key=String(d?.asset || '');
    if(this._destroyed || String(d?.page)!==String(this._page) || String(d?.epoch)!==String(this._epoch) || this._epoch!==familyClearEpoch()) return;
    if(!['beam','weight','pivot','pin'].includes(key) || this.data.artFailures[key]) return;
    // Decoration owns neither input nor model/clock/measurement lifetimes.
    this.setData({artFailures:{...this.data.artFailures,[key]:true}});
  },
  alive() { return this._visible && !this._leaving && !this._expired && this._epoch===familyClearEpoch(); },
  visibleInput(e:Input) { return this._visible && !this._leaving && String(e.currentTarget.dataset.token)===String(this._session); },
  valid(e: Input) { return this.alive() && String(e.currentTarget.dataset.token)===String(this._session); },
  canPlay():boolean { return this._readOk && this.alive() && this.data.view==='play' && balancePrepared() && this._state!==null; },
  playable():boolean { return this.tick() && this.canPlay(); },
  ready(e: Input, tools=false) { if (!this.valid(e)) return false; this.tick(); return this.valid(e) && this.canPlay() && (tools || !this.data.tools); },
  dimensions() {
    const api=wx as typeof wx & {getWindowInfo?:()=>WindowInfo}; const info:WindowInfo=api.getWindowInfo ? api.getWindowInfo() : wx.getSystemInfoSync();
    const top=info.screenTop ?? (info.statusBarHeight||0)+44;
    const viewport=info.windowWidth||320;
    return {width:Math.max(0,Math.min(viewport-24,406)),narrow:viewport<=300,fits:viewport>=240, safe:Math.max(0,Math.min(34,Math.min(info.screenHeight,top+info.windowHeight)-(info.safeArea?.bottom ?? info.screenHeight)))};
  },
  stopClock() { ++this._clockGeneration; if(this._clock!==null) clearInterval(this._clock); this._clock=null; },
  startClock() {
    this.stopClock(); if(!this.alive()) return;
    const generation=this._clockGeneration, request=this._request, epoch=this._epoch;
    this._clock=setInterval(()=>{
      if(!this._visible || this._leaving || generation!==this._clockGeneration || request!==this._request || epoch!==this._epoch) return;
      if(epoch!==familyClearEpoch()) {this.expireLocal(); return;}
      this.tick();
    },1000);
  },
  cancel(preserveDisplay=false) { this._gesture=null; this._preview=null; this._intent=null; this.setData({...(!preserveDisplay?{previewing:false}:{}),dragging:false}); },
  invalidate(preserveDisplay=false) { this.cancel(preserveDisplay); ++this._session; this.setData({token:this._session}); },
  releaseLayout() { ++this._layout; ++this._measure; this._rail=null; this._layoutPending=false; this.setData({measuring:true}); },
  clearGames() { this._started=false; this._state=null; this._history=[]; this._ever=[false]; this._saved={}; this.cancel(); },
  expireLocal() {
    // No checked read/snapshot here: this page no longer owns the shared epoch.
    // Only a new visible user retry or genuine onShow may adopt current state.
    this._expired=true; this._readOk=false; this.stopClock(); this.clearGames();
    this.invalidate(); this.releaseLayout(); this._resumeView='prepare';
    this.setData({view:'unavailable',expired:true,readMessage:'家庭设置已变化，本页操作已暂停。请重新确认，或退出。',hasGame:false,tools:false,about:false,task:0,selected:'B'});
  },
  frameReady():boolean {
    if(!this.canPlay()) return false;
    const checked=readStateChecked();
    if(this._epoch!==familyClearEpoch() || checked.epoch!==this._epoch) {this.expireLocal(); return false;}
    if(!checked.ok) {this.unavailable(checked.reason); return false;}
    if(!balancePrepared()) return false;
    const restSeconds=Math.max(0,Math.ceil((checked.state.budget.restUntil-Date.now())/1000));
    if(restSeconds>0) {this.invalidate(); this.releaseLayout(); this._resumeView='rest'; this.setData({view:'rest',restSeconds,tools:false,about:false}); return false;}
    if(checked.state.large!==this.data.large) {
      this.invalidate(); this.releaseLayout(); this.setData({large:checked.state.large}); this.paint('字号变了，试摆已取消'); return false;
    }
    return this.canPlay();
  },
  syncEpoch() {
    const epoch=familyClearEpoch();
    if(this._epoch===epoch) return;
    // Only a genuine in-memory clear invalidates formal games while reads fail.
    this.clearGames(); this._epoch=epoch; this._resumeView='prepare'; this._readOk=false;
    this.invalidate(); this.releaseLayout(); this.setData({tools:false,about:false,task:0,selected:'B',artEpoch:epoch,artFailures:{}});
  },
  unavailable(reason:'read'|'invalid'|'conflict') {
    this._readOk=false;
    if(this.data.view!=='unavailable') {this.invalidate(); this.releaseLayout();}
    this.setData({view:'unavailable',tools:false,about:false,hasGame:this._state!==null,
      readMessage:reason==='conflict'?'使用时间状态有冲突，操作已暂停。请重试或退出后重新进入。':reason==='invalid'?'家庭设置暂时无法确认，操作已暂停。':'暂时无法读取家庭设置与使用时间，操作已暂停。'});
  },
  onShow() {
    this.stopClock(); this.releaseLayout(); this._visible=true; this._leaving=false; ++this._request;
    this._expired=false; this._readOk=false; this.syncEpoch(); this.invalidate();
    this.setData({...this.dimensions(),tools:false,about:false,geometryError:false,expired:false,notice:''});
    this.tick(); if(this._readOk) {this.paint();} this.startClock();
  },
  onReady() { this.measureRail(); },
  onHide() {
    const settle=this.alive() && this._state!==null && balancePrepared();
    this._visible=false; this._readOk=false; ++this._request; this.invalidate(); this.stopClock(); this.releaseLayout(); if(settle) childBudget(false);
  },
  onUnload() { this._destroyed=true; this.onHide(); this.clearGames(); },
  onResize() {
    if(!this.alive()) return;
    this.invalidate(); this.releaseLayout(); this.setData(this.dimensions());
    if(this.frameReady()) {this.paint('尺寸变了，试摆已取消');}
  },
  onPageScroll() {
    if(!this.frameReady() || this.data.tools) return;
    if(this._gesture) {this.invalidate(); this.paint('没放下，配重还在原位'); return;}
    this._rail=null; this.measureRail();
  },
  tick():boolean {
    if(!this._visible || this._leaving || this._expired) return false;
    if(this._epoch!==familyClearEpoch()) {this.expireLocal(); return false;}
    const active=this._state!==null && balancePrepared() && (this.data.view==='play' || ((this.data.view==='unavailable' || this.data.view==='exit-pending') && this._resumeView==='play'));
    let snapshot=readFamilySnapshot(active);
    if(!snapshot.ok) {this.unavailable(snapshot.reason); return false;}
    if(snapshot.epoch!==familyClearEpoch()) {this.expireLocal(); return false;}
    // A known prepare/rest/pending view may now be eligible to play. A fresh
    // complete active snapshot must succeed; never splice its budget into prefs
    // from the first read, or begin activity using the last-good display value.
    if(!active && balancePrepared() && snapshot.budget.restUntil<=Date.now()) {
      snapshot=readFamilySnapshot(true);
      if(!snapshot.ok) {this.unavailable(snapshot.reason); return false;}
      if(snapshot.epoch!==familyClearEpoch()) {this.expireLocal(); return false;}
    }
    this._readOk=true;
    const prepared=balancePrepared();
    if(!prepared && this._state) {this.clearGames(); this.invalidate(); this.releaseLayout(); this.setData({task:0,selected:'B'});}
    if(prepared && !this._state) {this._state=createBalance(); this._ever=[false]; this.setData({task:0,selected:'B'});}
    const restSeconds=Math.max(0,Math.ceil((snapshot.budget.restUntil-Date.now())/1000));
    const view=restSeconds>0?'rest':this._state?'play':'prepare';
    const changed=view!==this.data.view || snapshot.state.large!==this.data.large;
    const budgetPending=!snapshot.persisted, bannerChanged=budgetPending!==this.data.budgetPending;
    const interrupted=!!this._gesture && bannerChanged;
    // A persistence receipt changes the header's height. Cancel a live finger
    // before publishing it; keep an already released trial when only this
    // receipt changes. Either way the previous viewport rectangle is obsolete.
    if(changed || bannerChanged) {if(changed || interrupted) this.invalidate(); this.releaseLayout();}
    this._resumeView=view;
    this.setData({view,large:snapshot.state.large,restSeconds,budgetPending,readMessage:'',hasGame:this._state!==null,
      ...(view!=='play'?{tools:false,about:false}:{})});
    if(changed || bannerChanged) this.paint(interrupted?'提示更新，试摆已取消，配重还在原位':this.data.notice);
    return this.canPlay();
  },
  retryRead(e:Input) {
    if(!this.visibleInput(e) || this.data.view!=='unavailable') return;
    if(!this._expired && this._epoch!==familyClearEpoch()) {this.expireLocal(); return;}
    if(this._expired) {this.onShow(); return;}
    this.tick();
    if(this._readOk) {this.paint('已重新读取，按当前使用时间继续');}
  },
  prepare(e: Input) {
    if(!this.valid(e)) return; this.tick();
    if(!this.valid(e) || !this._readOk || this.data.view!=='prepare') return;
    if(!prepareBalance(this._epoch)) {
      this.tick(); if(this._readOk && this.data.view==='prepare') this.setData({notice:'准备尚未确认，请重试'});
      return;
    }
    this.invalidate(); this.tick(); if(this._readOk) {this.paint();}
  },
  paint(notice='',measure=true) {
    const official=this._state; if(!official) return;
    // The whole visible projection is latched for one finger gesture. Neither
    // an inserted scene nor shrinking text below the rail may move its viewport.
    // Touchend updates the trial; no formal placement is committed here.
    if(this._gesture) {this.setData({token:this._session,ready:false}); return;}
    const l=balanceLevel(official), s=this._preview || official, task=this.data.task, current=balanceResult(official,task);
    const movable=l.pieces.filter(v=>!v.fixed), selected=(this.data.selected==='pivot' && l.pivots.length>1) || movable.some(v=>v.id===this.data.selected) ? this.data.selected : movable[0].id;
    this._ever[task] ||= current.qualified;
    const object=movable.find(v=>v.id===selected), pivot=selected==='pivot';
    const domains=pivot ? l.pivots : object!.slots;
    const slots=(pivot ? [-1,0,1] : BALANCE_SOCKETS).map(x=>{
      const occupant=l.pieces.find(v=>s.positions[v.id]===x && v.id!==selected);
      const disabled=!domains.includes(x) || (!pivot && !!occupant);
      const cause=!domains.includes(x)?`本关${selected}不能放在${balanceSlot(x)}`:!pivot && occupant?`${balanceSlot(x)}已有${occupant.id}`:'';
      return {x,label:balanceSlot(x),disabled,reason:!domains.includes(x)?'不可用':!pivot && occupant ? `已有${occupant.id}`:'',accessibilityLabel:`${balanceSlot(x)}，${cause || '可以试摆'}`,selected:!disabled && (pivot?s.p===x:s.positions[selected]===x)};
    });
    const selectedText=pivot ? `支点；现在${balanceSlot(official.p)}` : `${selected}，${object!.mass}份重；${balanceLocation(official,selected)}`;
    const destination=this._preview ? (pivot ? `试摆支点到${balanceSlot(s.p)}` : `试摆${selected}到${balanceSlot(s.positions[selected])}`) : '当前没有试摆';
    const outcome=(board:BalanceState,trial=false)=>{
      const r=balanceResult(board,task);
      let text=r.qualified?(trial?'会摆平，符合当前委托':'梁平了，当前委托已摆好'):r.balanced?(trial?'梁会平':'梁平了'):`${r.direction<0?'左':'右'}边作用大，${trial?'会向下沉':'向下沉'}`;
      if(r.used!==l.tasks[task].used) text+=`；${feedback(board,task)[1]}`;
      return text;
    };
    const trial=this._preview ? balanceResult(s,task) : null;
    const confirmLabel=pivot?'挪好支点':'放下';
    const localFeedback=trial?[destination,`试摆：左作用${trial.left}，右作用${trial.right}，尚未放下`,`${this._intent?`点${confirmLabel}后`:`松手后再点${confirmLabel}`}：${outcome(s,true)}`]:notice?[notice,`现在：${outcome(official)}`]:!this._started?[`先选一个孔试摆，再点${confirmLabel}`]:[`已选${pivot?'支点':selected}，可以换孔试摆`,`现在：${outcome(official)}`];
    const unit=(this.data.width-32)/8, pixel=(x:number)=>16+(x+4)*unit;
    const layer=(board:BalanceState, preview:boolean):Scene=>{
      const result=balanceResult(board,task),angle=result.direction*8,radians=angle*Math.PI/180;
      const axis=pixel(board.p),length=this.data.width-8,beamHeight=length*46/398,loadWidth=this.data.narrow?22:28;
      return {id:preview?'preview':'official',preview,
        beam:`left:4px;top:${130-beamHeight/2}px;width:${length}px;height:${beamHeight}px;transform-origin:${axis-4}px 50%;transform:rotate(${angle}deg);`,
        pivot:`left:${axis-48}px;top:120px;`,pin:`left:${axis-4}px;top:126px;`,shadow:`left:${axis-46}px;top:179px;`,
        summary:`${preview?'试摆':'现在'}：左作用${result.left}，右作用${result.right}；${outcome(board,preview)}`,
        pivotText:`${preview?'试摆':'现在'}支点在${balanceSlot(board.p)}；孔位名称固定，距离从支点算`,
        details:l.pieces.map(v=>`${v.id}，${v.mass}份重${v.fixed?'，固定':''}；${balanceLocation(board,v.id)}`),
        loads:l.pieces.filter(v=>board.positions[v.id]!==null).map(v=>{const x=board.positions[v.id]!;
          return {id:v.id,mass:v.mass,fixed:v.fixed,style:`left:${axis+(x-board.p)*unit*Math.cos(radians)-loadWidth/2}px;top:${130+(x-board.p)*unit*Math.sin(radians)-72}px;width:${loadWidth}px;`};})};
    };
    const allDone=l.tasks.every((_,i)=>this._ever[i]);
    this.releaseLayout(); this._layoutPending=true;
    const session=this._session,layout=this._layout,epoch=this._epoch;
    this.setData({token:this._session,selected,level:official.level,title:l.title,taskText:taskLabel(official,task),fixed:fixedText(official),
      feedback:feedback(official,task),localFeedback,notice,previewing:!!this._preview,
      selectedText,destination,ready:!!this._intent,canUndo:this._history.length>0,solved:current.qualified,allDone,
      everText:`曾完成 ${this._ever.filter(Boolean).length}/${l.tasks.length}`,resultText:`现在（按水平位置比较）：左作用${current.left}，右作用${current.right}`,
      pivotText:`支点在${balanceSlot(official.p)}；孔位名称固定，距离从支点算`,
      objects:[...movable.map(v=>({id:v.id,label:`${v.id} ${v.mass}份重`,selected:v.id===selected})),...(l.pivots.length>1?[{id:'pivot',label:'挪支点',selected:pivot}]:[])],slots,
      details:l.pieces.map(v=>`${v.id}，${v.mass}份重${v.fixed?'，固定':''}；${balanceLocation(s,v.id)}`),
      layers:this._preview?[layer(official,false),layer(s,true)]:[layer(official,false)],
      levels:BALANCE_LEVELS.map((v,i)=>({id:i+1,title:v.title,ever:i+1===official.level?allDone:!!this._saved[i+1]?.ever.every(Boolean),current:i+1===official.level})),
      commissions:l.tasks.map((_,i)=>({id:i,label:taskLabel(official,i),selected:i===task,ever:!!this._ever[i]}))},()=>{
        if(this._destroyed || !this.alive() || session!==this._session || layout!==this._layout || epoch!==this._epoch) return;
        this._layoutPending=false;
        if(measure) this.measureRail();
      });
  },
  measureRail() {
    if(this._layoutPending || !this.alive() || this.data.view!=='play' || this.data.tools || !this.frameReady()) return;
    const session=this._session, epoch=this._epoch, generation=this._layout, request=++this._measure;
    const accept=(value:unknown)=>{
      if(!this.alive() || this.data.tools || session!==this._session || epoch!==this._epoch || generation!==this._layout || request!==this._measure) return;
      if(!this.frameReady() || session!==this._session || generation!==this._layout || request!==this._measure) return;
      const r=value as Rect;
      if(!r || ![r.left,r.top,r.width,r.height].every(Number.isFinite) || r.width<=48 || r.height<48) {
        this._rail=null; if(this._gesture) this.invalidate(); this.setData({geometryError:true,measuring:false});
        // The fallback already explains measurement failure. Keep the actual
        // confirm/cancel/undo receipt beside the still-usable buttons.
        this.paint(this.data.notice || '图示尺寸未能读取，可以用孔位按钮继续',false); return;
      }
      // This rectangle belonged to the text fallback. Restoring the full scene
      // moves the rail, so accept a fresh rectangle after that layout commits.
      if(this.data.geometryError) {this.setData({geometryError:false}); this.paint(this.data.notice); return;}
      this._rail=r; this.setData({measuring:false});
    };
    try {wx.createSelectorQuery().select('#balanceRail').boundingClientRect(accept).exec();} catch {accept(null);}
  },
  setPreview(intent: BalanceAction) {
    if(!this._state) return;
    this._started=true; const next=reduceBalance(this._state,intent);
    this.invalidate();
    if(next===this._state) {this.paint(this.blockedReason(intent)); return;}
    this._intent=intent; this._preview=next; this.paint();
  },
  blockedReason(intent:BalanceAction) {
    const state=this._state!, l=balanceLevel(state);
    if(intent.type==='pivot') return l.pivots.includes(intent.p)?`支点已经在${balanceSlot(intent.p)}，没有挪动`:'这个支点位置本关不可用，没有挪动';
    const v=l.pieces.find(v=>v.id===intent.id);
    if(!v || v.fixed) return `${intent.id}不能移动，还在原位`;
    if(intent.x===null) return `${intent.id}已经在材料盘，没有移动`;
    if(!v.slots.includes(intent.x)) return `本关${intent.id}不能放在这个孔，仍在原位`;
    const occupant=l.pieces.find(v=>v.id!==intent.id && state.positions[v.id]===intent.x);
    if(occupant) return `${balanceSlot(intent.x)}已有${occupant.id}，${intent.id}还在原位`;
    return `${intent.id}已经在${balanceSlot(intent.x)}，没有移动`;
  },
  select(e: Input) {
    if(Date.now()<this._ignoreTapUntil || !this.ready(e)) return;
    const id=String(e.currentTarget.dataset.id), l=balanceLevel(this._state!);
    if(!(id==='pivot' && l.pivots.length>1) && !l.pieces.some(v=>v.id===id && !v.fixed)) return;
    this._started=true; this.invalidate(); this.setData({selected:id}); this.paint();
  },
  destination(e: Input) {
    if(!this.ready(e)) return;
    const x=Number(e.currentTarget.dataset.x);
    this.setPreview(this.data.selected==='pivot'?{type:'pivot',p:x}:{type:'place',id:this.data.selected,x});
  },
  changeLevel(id:number,reset=false) {
    if(!this.playable() || !Number.isInteger(id) || id<1 || id>6) return;
    const s=this._state!; this._saved[s.level]={state:s,history:this._history,ever:[...this._ever],task:this.data.task,started:this._started};
    const saved=reset?undefined:this._saved[id], oldEver=this._saved[id]?.ever;
    this.invalidate(); this.releaseLayout(); this._state=saved?.state || createBalance(id); this._history=saved?.history || []; this._started=saved?.started || false;
    this._ever=saved?.ever.slice() || (reset && oldEver ? oldEver.slice() : BALANCE_LEVELS[id-1].tasks.map(()=>false));
    this.setData({selected:id===1?'B':'A',task:saved?.task || 0,tools:false,about:false}); this.paint(reset?'已回开局，保留曾完成记录':'');
  },
  chooseLevel(e: Input) {if(this.ready(e,true) && this.data.tools) this.changeLevel(Number(e.currentTarget.dataset.level));},
  commission(e: Input) {
    if(!this.ready(e,true) || !this.data.tools || this._state!.level!==6) return;
    const task=Number(e.currentTarget.dataset.task); if(!Number.isInteger(task) || task<0 || task>1) return;
    this.invalidate(); this.setData({task}); this.paint('委托换好了，梁上配重保持原位');
  },
  action(e: Input) {
    if(!this.ready(e,true)) return; const a=e.currentTarget.dataset.action;
    if(a==='tools') {this.invalidate(); this.releaseLayout(); this.setData({tools:!this.data.tools,about:false}); this.paint(); return;}
    if(a==='about' && this.data.tools) {this.invalidate(); this.setData({about:!this.data.about}); this.paint(); return;}
    if(a==='reset' && this.data.tools) {this.changeLevel(this._state!.level,true); return;}
    if(this.data.tools) return;
    if(a==='cancel') {this.invalidate(); this.paint('试摆已取消，配重还在原位');}
    else if(a==='confirm') {
      const intent=this._intent, previous=this._state!; if(!intent) return;
      const next=reduceBalance(previous,intent); this.invalidate();
      if(next!==previous) {this._history=[...this._history.slice(-19),previous]; this._state=next; this.paint(intent.type==='pivot'?`支点已挪到${balanceSlot(intent.p)}`:intent.x===null?`${intent.id}已取回材料盘`:`${intent.id}已放在${balanceSlot(intent.x)}`);}
      else this.paint('这次没放下，配重还在原位');
    } else if(a==='rack' && this.data.selected!=='pivot') this.setPreview({type:'place',id:this.data.selected,x:null});
    else if(a==='undo') {
      const previous=this._history[this._history.length-1]; if(!previous) {this.paint('还没放下过，暂无可撤销步骤'); return;}
      this.invalidate(); this._history=this._history.slice(0,-1); this._state=previous; this.paint('已撤销上一步，当前委托重新检查');
    } else if(a==='next' && this.data.allDone && this._state!.level<6) this.changeLevel(this._state!.level+1);
    else if(a==='retry') {this.invalidate(); this.releaseLayout(); this.paint();}
  },
  point(t:Touch) {
    const r=this._rail; if(!r || !Number.isFinite(t.clientX) || !Number.isFinite(t.clientY)) return null;
    return {x:t.clientX!-r.left,y:t.clientY!-r.top};
  },
  touchStart(e: Input) {
    if(!this.valid(e) || !this.canPlay() || this.data.tools) return;
    if(e.touches?.length!==1) {this.invalidate(); this._ignoreTapUntil=Date.now()+350; this.paint('没放下，配重还在原位'); return;}
    const rail=this._rail, point=this.point(e.touches[0]); if(!point || point.x<0 || point.x>rail!.width || point.y<0 || point.y>rail!.height) return;
    if(!this.ready(e) || this._rail!==rail) return;
    this._started=true; this.invalidate(true); const selected=this.data.selected;
    this._gesture={id:e.touches[0].identifier,session:this._session,selected,x:point.x,y:point.y,from:selected==='pivot'?this._state!.p:(this._state!.positions[selected] ?? 0),horizontal:false};
    this.paint();
  },
  dragIntent(g:Gesture,point:{x:number;y:number}):BalanceAction|null {
    const r=this._rail!; if(point.y< -24 || point.y>r.height+24 || point.x<0 || point.x>r.width) return null;
    const wanted=g.from+(point.x-g.x)/(r.width-48)*8;
    const values=g.selected==='pivot'?[-1,0,1]:[...BALANCE_SOCKETS];
    if(wanted<values[0] || wanted>values[values.length-1]) return null;
    const x=values.sort((a,b)=>Math.abs(a-wanted)-Math.abs(b-wanted) || Math.abs(a-g.from)-Math.abs(b-g.from) || a-b)[0];
    return g.selected==='pivot'?{type:'pivot',p:x}:{type:'place',id:g.selected,x};
  },
  touchMove(e:Input) {
    if(!this.valid(e)) return; const g=this._gesture;
    if(!g || g.session!==this._session) return;
    if(e.touches?.length!==1) {if(e.touches?.some(t=>t.identifier===g.id)) this.touchCancel(); return;}
    if(e.touches[0].identifier!==g.id || !this.frameReady()) return;
    const p=this.point(e.touches[0]); if(!p) {this.touchCancel(e); return;}
    const dx=p.x-g.x, dy=p.y-g.y;
    if(!g.horizontal) {
      if(Math.abs(dy)>=8 && Math.abs(dy)>=Math.abs(dx)) {this.touchCancel(e); return;}
      if(Math.abs(dx)<8) return; g.horizontal=true; this.setData({dragging:true});
    }
    const intent=this.dragIntent(g,p);
    if(!intent) {this.touchCancel(e); return;}
    const next=reduceBalance(this._state!,intent); this._preview=next===this._state?null:next; this._intent=null;
    this.paint(next===this._state?this.blockedReason(intent):'');
  },
  touchEnd(e:Input) {
    if(!this.valid(e)) return; const g=this._gesture;
    if(!g || g.session!==this._session) return;
    const point=e.changedTouches?.find(t=>t.identifier===g.id); if(!point) return;
    if(e.changedTouches?.length!==1 || e.touches?.length) {this.touchCancel(); return;}
    if(!this.ready(e) || this._gesture!==g) return;
    const p=this.point(point);
    this._ignoreTapUntil=Date.now()+350;
    if(!p || e.changedTouches?.length!==1 || e.touches?.length || (!g.horizontal && (Math.abs(p.x-g.x)<8 || Math.abs(p.y-g.y)>=Math.abs(p.x-g.x)))) {this.touchCancel(e); return;}
    // Recompute from final touchend, including changes since the last move.
    const intent=this.dragIntent(g,p); this.invalidate();
    if(intent) this.setPreview(intent); else {this.paint('没放下，配重还在原位');}
  },
  touchCancel(e?:Input) {
    if(e && !this.valid(e)) return;
    const g=this._gesture; if(!g || g.session!==this._session) return;
    if(e?.changedTouches?.length && !e.changedTouches.some(t=>t.identifier===g.id)) return;
    if(!this.frameReady()) return;
    this.invalidate(); this._ignoreTapUntil=Date.now()+350; this.paint('没放下，配重还在原位');
  },
  home(e:Input) {
    if(!this.visibleInput(e)) return;
    if(!this._expired && this._epoch!==familyClearEpoch()) {this.expireLocal(); return;}
    const epoch=this._epoch, request=++this._request, settle=this.alive() && !!this._state && balancePrepared();
    this._leaving=true; this._readOk=false; this.stopClock(); this.invalidate(); this.releaseLayout(); this.setData({view:'exit-pending'}); if(settle) childBudget(false);
    const session=this._session, generation=this._layout;
    wx.reLaunch({url:'/pages/family-home/family-home',fail:()=>{
      if(!this._visible || !this._leaving || request!==this._request || session!==this._session || generation!==this._layout) return;
      if(this._expired || epoch!==familyClearEpoch() || epoch!==this._epoch) {
        this._leaving=false; ++this._request; this.expireLocal(); this.setData({notice:'没退出成功，家庭设置已变化；可以重新确认或再退出'}); return;
      }
      // Current same-owner failure may recover. Old epochs never read or settle
      // another session; their local exit/retry remains available above.
      this.onShow();
      this.setData({notice:'没退出成功，可以继续或再退出'}); this.paint('没退出成功，可以继续或再退出');
    }});
  },
});
