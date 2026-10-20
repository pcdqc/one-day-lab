import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import path from 'node:path';import fs from 'node:fs';import os from 'node:os';
import {bundleMiniProgram} from '../scripts/mini-bundle.mjs';
const source=path.resolve('miniprogram/src'),app=JSON.parse(fs.readFileSync(path.join(source,'app.json'),'utf8'));
const outdir=path.join(os.tmpdir(),'family-theatre-actual-bundle');
let built;
async function bundles(){
 if(built)return built;
 const define={__EVENTS_ENDPOINT__:'""',__FAMILY_REVIEWED__:'false'};
 const main=await bundleMiniProgram({entryPoints:[path.join(source,'app.ts'),...app.pages.map(p=>path.join(source,p+'.ts')),path.join(source,'lib/family-runtime.ts')],outbase:source,outdir,define});
 const sub=await bundleMiniProgram({entryPoints:[path.join(source,'subpackages/theatre/play/play.ts')],outbase:path.join(source,'subpackages/theatre'),outdir:path.join(outdir,'subpackages/theatre'),define,bridge:{source:path.join(source,'lib/family-runtime.ts'),target:path.join(outdir,'lib/family-runtime.js'),mainLib:path.join(source,'lib'),mainOutputs:new Set(main.files.map(f=>f.path))}});
 return built={main,sub};
}
async function harness(){
 const {main,sub}=await bundles(),files=new Map([...main.files,...sub.files].map(f=>[f.path,f.contents])),cache=new Map(),defs=new Map(),storage=new Map(),timeouts=new Map(),intervals=new Map(),navigation=[],toasts=[];
 let definition,now=new Date(2026,9,20,10).getTime(),id=0,writes=0;const fault={write:false};
 class ClockDate extends Date{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}}
 const wx={env:{USER_DATA_PATH:'/mock'},canIUse:()=>false,getFileSystemManager:()=>({accessSync(){throw Error('None');}}),getStorageSync:k=>structuredClone(storage.get(k)),setStorageSync(k,v){writes++;if(fault.write)throw Error('Full');storage.set(k,structuredClone(v));},removeStorageSync:k=>storage.delete(k),showToast:x=>toasts.push(x.title),showModal:o=>o.success({confirm:true}),pageScrollTo(){},navigateTo:o=>navigation.push(o),reLaunch:o=>navigation.push(o),navigateBack(){},onAudioInterruptionBegin(){},offAudioInterruptionBegin(){},request(){throw Error('Network forbidden');}};
 const context=vm.createContext({wx,Date:ClockDate,App(){},Page:p=>definition=p,setTimeout:f=>{const n=++id;timeouts.set(n,f);return n;},clearTimeout:n=>timeouts.delete(n),setInterval:f=>{const n=++id;intervals.set(n,f);return n;},clearInterval:n=>intervals.delete(n)});
 function load(file){if(cache.has(file))return cache.get(file).exports;assert.ok(files.has(file),'packaged import '+file);const m={exports:{}};cache.set(file,m);vm.runInContext('(function(require,module,exports){'+files.get(file)+'\n})',context)(s=>{assert.ok(s.startsWith('.'));return load(path.resolve(path.dirname(file),s));},m,m.exports);return m.exports;}
 function page(name){const file=name==='theatre'?path.join(outdir,'subpackages/theatre/play/play.js'):path.join(outdir,'pages/family-'+name+'/family-'+name+'.js');if(!defs.has(file)){definition=null;load(file);assert.ok(definition);defs.set(file,definition);}const def=defs.get(file),p={...def,data:structuredClone(def.data)};p.setData=(v,cb)=>{Object.assign(p.data,v);cb?.();};p.onLoad?.();p.onShow?.();return p;}
 const api=load(path.join(outdir,'lib/family-runtime.js'));
 const event=(p,data={})=>({currentTarget:{dataset:{token:p.data.token??p.data.trialToken,...data}}});
 const action=(p,a,data={})=>p.action(event(p,{action:a,...data}));
 const scripts={first:['drop','dock'],core:['give','drop','dock','tie'],return:['give','return','drop','dock','tie']};
 const primary=p=>p.primary(event(p));
 function play(chapter='first'){const p=page('theatre');p.start(event(p,{id:chapter==='first'?'first':'core'}));if(chapter==='return')p.newRound('return','variant');return p;}
 function arrange(p,chapter=p.data.game.chapter){
  if(p.data.panel==='read')primary(p);assert.equal(p.data.panel,'arrange');
  for(let to=0;to<scripts[chapter].length;to++){let from=p.data.game.plan.indexOf(scripts[chapter][to]);p.selectBeat(event(p,{index:from}));while(from>to){p.moveBeat(event(p,{direction:'up'}));from--;}}
 }
 function predict(p,chapter=p.data.game.chapter,location=chapter==='core'?'bridge':'willow'){arrange(p,chapter);primary(p);assert.equal(p.data.panel,'predict');p.action(event(p,{action:'location',id:location}));primary(p);assert.equal(p.data.panel,'watch');assert.equal(p.data.game.paused,true);}
 function show(p){for(let i=0;i<p.data.game.plan.length;i++)primary(p);assert.equal(p.data.panel,'method');}
 function solve(p,chapter=p.data.game.chapter,method='boat'){predict(p,chapter);show(p);p.action(event(p,{action:'method',id:method}));primary(p);assert.equal(p.data.game.phase,'complete');}
 return {main,sub,files,cache,api,storage,fault,wx,page,play,solve,arrange,predict,show,primary,event,action,advance:n=>{now+=n;},timeouts,intervals,navigation,toasts,writes:()=>writes};
}
test('真实主包/分包共用唯一缓存，所有旧页可加载',async()=>{
 const h=await harness();assert.equal(Object.values(h.main.metafile.outputs).filter(o=>Object.keys(o.inputs).some(i=>i.endsWith('/lib/family.ts'))).length,1);
 assert.ok(!Object.keys(h.sub.metafile.inputs).some(i=>i.includes('miniprogram/src/lib/')));for(const route of app.pages)assert.doesNotThrow(()=>h.page(route.split('/')[1].replace('family-','')));
});
test('从封面到三出戏及另一办法的完整真实操作链，变式改变因果结果',async()=>{
 const h=await harness(),p=h.play();assert.equal(p.data.panel,'read');const trace=[];
 for(const chapter of ['first','core','return']){if(chapter==='core')p.chapterAction(h.event(p,{id:chapter}));if(chapter==='return'){p.director(h.event(p));p.chooseLine(h.event(p,{id:'return'}));h.primary(p);}trace.push({chapter,entry:p.data.panel,plan:Array.from(p.data.game.plan)});h.predict(p,chapter);assert.equal(p.data.game.stage.droppedAt,null);assert.equal(p.data.showSword,false);h.show(p);assert.equal(p.data.game.stage.droppedAt,null);assert.equal(p.data.swordLeft,0);h.action(p,'method',{id:'boat'});h.primary(p);assert.equal(p.data.game.phase,'complete');assert.equal(p.data.game.stage.droppedAt,chapter==='core'?'bridge':'willow');assert.equal(p.data.boatLeft,18);const plan=JSON.stringify(p.data.game.plan);p.another(h.event(p));assert.equal(p.data.panel,'method');assert.equal(p.data.game.method,null);h.action(p,'method',{id:'shore'});h.primary(p);assert.equal(p.data.shoreHelper,true);assert.equal(p.data.boatLeft,54);assert.equal(JSON.stringify(p.data.game.plan),plan);}
 assert.equal(trace.length,3);
});
test('队列只预摆打乱动作，不计玩家有效行为；选择后上下移保持同一张卡',async()=>{
 const h=await harness();h.api.setTheatreTrial(true,h.api.familyClearEpoch());const p=h.play('core');assert.deepEqual(Array.from(p.data.game.plan),['tie','drop','give','dock']);assert.equal(h.api.readTheatreTrial().started,1);assert.equal(h.api.readTheatreTrial().completed,0);assert.equal(h.api.readTheatreTrial().roundActionBits,0);
 h.primary(p);p.selectBeat(h.event(p,{index:2}));assert.equal(h.api.readTheatreTrial().roundActionBits,0);p.moveBeat(h.event(p,{direction:'up'}));assert.equal(p.data.selectedIndex,1);assert.equal(p.data.plan[1].id,'give');assert.ok(h.api.readTheatreTrial().roundActionBits>0);p.moveBeat(h.event(p,{direction:'down'}));assert.equal(p.data.selectedIndex,2);
});
test('先猜再演，不能空猜想或越过阶段；默认主动逐拍不挂播放timer',async()=>{
 const h=await harness(),p=h.play('core');h.arrange(p);h.primary(p);assert.equal(p.data.panel,'predict');assert.equal(p.data.primaryDisabled,true);h.primary(p);assert.equal(p.data.game.phase,'predicting');h.action(p,'method',{id:'boat'});assert.equal(p.data.game.method,null);p.step(h.event(p));assert.equal(p.data.game.frame,0);h.action(p,'location',{id:'dock'});h.primary(p);assert.equal(p.data.game.location,'dock');assert.equal(p.data.game.paused,true);assert.equal(h.timeouts.size,0);h.primary(p);assert.equal(p.data.game.frame,1);assert.equal(p.data.game.paused,true);assert.equal(h.timeouts.size,0);
});
test('猜错不清作品、不强迫重演；改地点后原办法仍可主动找回',async()=>{
 const h=await harness(),p=h.play('core');h.predict(p,'core','dock');h.show(p);h.action(p,'method',{id:'boat'});h.primary(p);assert.equal(p.data.game.phase,'search');assert.ok(p.data.feedback);assert.equal(p.data.swordLeft,0);const before=JSON.stringify(p.data.game.plan),frame=p.data.game.frame;
 assert.equal(p.data.primaryLabel,'换个地方再试 →');h.primary(p);assert.equal(p.data.panel,'places');h.action(p,'location',{id:'bridge'});h.primary(p);assert.equal(p.data.panel,'method');assert.equal(p.data.game.method,'boat');h.primary(p);assert.equal(p.data.game.phase,'complete');assert.equal(JSON.stringify(p.data.game.plan),before);assert.equal(p.data.game.frame,frame);
});
test('排序冲突聚焦孩子那一拍，允许重读其他句，时钟不抢回线索',async()=>{
 const h=await harness(),p=h.play('core');h.primary(p);h.primary(p);assert.equal(p.data.panel,'arrange');assert.equal(p.data.conflictIndex,0);assert.equal(p.data.selectedIndex,0);const clue=p.data.feedbackClue;assert.ok(clue.includes('码头'));
 p.peek(h.event(p,{panel:'read'}));p.clueAction(h.event(p,{id:'river'}));p.tick();assert.equal(p.data.clue,'river');h.primary(p);assert.equal(p.data.panel,'arrange');assert.equal(p.data.selectedIndex,0);h.arrange(p);assert.equal(p.data.feedback,'');h.primary(p);assert.equal(p.data.panel,'predict');
});
test('自动演出需主动选择；后台、读线索、帮助均停止且不自动续播',async()=>{
 const h=await harness(),p=h.play();h.predict(p);p.auto(h.event(p));assert.equal(h.timeouts.size,1);const old=[...h.timeouts.values()][0];p.onHide();p.onShow();assert.equal(p.data.game.paused,true);assert.equal(h.timeouts.size,0);old();assert.equal(p.data.game.frame,0);
 p.auto(h.event(p));p.peek(h.event(p,{panel:'read'}));assert.equal(h.timeouts.size,0);assert.equal(p.data.game.paused,true);h.primary(p);assert.equal(p.data.panel,'watch');assert.equal(h.timeouts.size,0);p.auto(h.event(p));p.guide(h.event(p));assert.equal(h.timeouts.size,0);p.closeGuide(h.event(p));assert.equal(h.timeouts.size,0);
});
test('旧自动回调不能摘新播放句柄或跳帧，暂停后无残留',async()=>{
 const h=await harness(),p=h.play();h.predict(p);p.auto(h.event(p));const old=[...h.timeouts.values()][0];p.guide(h.event(p));p.closeGuide(h.event(p));p.auto(h.event(p));const fresh=[...h.timeouts.values()][0];old();assert.equal(p.data.game.frame,0);h.primary(p);assert.equal(h.timeouts.size,0);fresh();assert.equal(p.data.game.frame,0);p.auto(h.event(p));[...h.timeouts.values()][0]();assert.equal(p.data.game.frame,1);
});
test('前台说明与演出使用同一预算，休息后停在同一步等主动继续',async()=>{
 const h=await harness(),p=h.play();h.predict(p);p.guide(h.event(p));h.advance(10*60000+1);p.tick();assert.equal(p.data.view,'rest');assert.equal(p.data.guideStep,0);const frame=p.data.game.frame;h.primary(p);assert.equal(p.data.game.frame,frame);h.advance(10*60000+1);p.tick();assert.equal(p.data.view,'play');assert.equal(p.data.panel,'watch');assert.equal(p.data.game.paused,true);assert.equal(h.timeouts.size,0);h.primary(p);assert.equal(p.data.game.frame,1);
});
test('当前屏之外的事件和旧主按钮不能跳步，peek返回保作品与选中卡',async()=>{
 const h=await harness(),p=h.play('core'),old=h.event(p);h.action(p,'location',{id:'bridge'});assert.equal(p.data.game.location,null);p.moveBeat(h.event(p,{direction:'up'}));assert.deepEqual(Array.from(p.data.game.plan),['tie','drop','give','dock']);h.primary(p);p.primary(old);assert.equal(p.data.panel,'arrange');p.selectBeat(h.event(p,{index:2}));const plan=JSON.stringify(p.data.game.plan);p.peek(h.event(p,{panel:'stage'}));p.moveBeat(h.event(p,{direction:'up'}));h.primary(p);assert.equal(p.data.panel,'arrange');assert.equal(p.data.selectedIndex,2);assert.equal(JSON.stringify(p.data.game.plan),plan);
});
test('四步说明独立；进入退出轮代次，旧准备/选卡/下一拍不能穿越说明',async()=>{
 const h=await harness(),cover=h.page('theatre'),start=h.event(cover);cover.guide(h.event(cover));for(let i=0;i<3;i++)cover.primary(h.event(cover));assert.equal(cover.data.guideStep,4);cover.primary(h.event(cover));cover.start(start);assert.equal(cover.data.game,null);assert.equal(h.api.readState().theatreReady,false);
 const p=h.play();h.primary(p);const stale=h.event(p,{index:1});p.guide(h.event(p));p.closeGuide(h.event(p));p.selectBeat(stale);assert.equal(p.data.selectedIndex,0);assert.equal(p.data.panel,'arrange');assert.equal(p.data.game.frame,0);
});
test('共享清除后旧页面的首事件/预算/帮助/自动回调零写，不侵入freshPeer',async()=>{
 const h=await harness(),old=h.play();h.predict(old);old.auto(h.event(old));const callback=[...h.timeouts.values()][0],stale=h.event(old,{panel:'read'});h.page('mine').clear();const fresh=h.play(),plan=JSON.stringify(fresh.data.game.plan),writes=h.writes(),nav=h.navigation.length;
 old.primary(stale);old.tick();old.peek(stale);old.guide(stale);old.onHide();callback();old.home(stale);assert.equal(h.writes(),writes);assert.equal(h.navigation.length,nav);assert.equal(JSON.stringify(fresh.data.game.plan),plan);assert.equal(fresh.data.panel,'read');
});
test('统计写失败屏障跨主/子页生效，其他预算恢复不复活旧有效窗',async()=>{
 const h=await harness();h.api.setTheatreTrial(true,h.api.familyClearEpoch());const p=h.play();h.solve(p);h.fault.write=true;h.api.theatreTrialEvent({type:'observe',date:'2026-10-21'},h.api.familyClearEpoch());assert.equal(h.api.readTheatreTrial().status,'missing');assert.equal(h.api.readTheatreTrial().enabled,false);h.fault.write=false;h.api.childBudget(false);assert.equal(h.storage.get('family-play:v1').theatreTrial.status,'missing');h.advance(9*86400000);h.page('mine');h.api.confirmTheatreIntegrity(true,h.api.familyClearEpoch());assert.equal(h.api.readTheatreTrial().status,'missing');
});
test('旧r1记录不能续算r2，仍默认关闭且拒绝自动建立新窗口',async()=>{
 const h=await harness();h.api.setTheatreTrial(true,h.api.familyClearEpoch());h.solve(h.play());const old=structuredClone(h.storage.get('family-play:v1'));old.theatreTrial.version='theatre-r1';const fresh=await harness();fresh.storage.set('family-play:v1',old);fresh.page('mine');assert.equal(fresh.api.readTheatreTrial().version,'theatre-r2');assert.equal(fresh.api.readTheatreTrial().enabled,false);assert.equal(fresh.api.readTheatreTrial().started,0);assert.equal(fresh.api.readTheatreTrial().firstCompleted,false);
});
test('关闭写失败即时禁记，冷启不确定窗只候选，真正另一办法才计有效尝试',async()=>{
 const h=await harness();h.api.setTheatreTrial(true,h.api.familyClearEpoch());const p=h.play();h.solve(p);p.another(h.event(p));h.action(p,'method',{id:'boat'});h.primary(p);assert.equal(h.api.readTheatreTrial().alternativeAttempts,0);p.another(h.event(p));h.action(p,'method',{id:'shore'});assert.equal(h.api.readTheatreTrial().alternativeAttempts,1);h.primary(p);h.fault.write=true;assert.equal(h.api.setTheatreTrial(false,h.api.familyClearEpoch()),false);assert.equal(h.api.readTheatreTrial().enabled,false);
 const cold=await harness();cold.storage.set('family-play:v1',structuredClone(h.storage.get('family-play:v1')));cold.advance(9*86400000);const mine=cold.page('mine');assert.equal(mine.data.trial.candidate,1);assert.equal(mine.data.trial.denominator,0);
});
test('旧游戏→新分步戏班→旧游戏沿用唯一失败预算与休息',async()=>{
 const h=await harness(),home=h.page('home');home.kids();home.confirmPlay();h.storage.get('family-play:v1').limit=5;const old=h.page('kids');old.begin('garden',1,123,1);h.advance(120000);old.clock();old.onHide();const p=h.play();assert.equal(h.api.childBudget(true).used,120000);h.fault.write=true;h.advance(60000);p.tick();p.onHide();h.fault.write=false;const back=h.page('kids');back.begin('garden',1,456,1);assert.equal(h.api.childBudget(true).used,180000);h.advance(120001);back.clock();assert.ok(h.api.childBudget(false).restUntil>0);
});
test('分包只能经生成的facade读取主缓存，拒绝重复运行时',async()=>{
 const {main}=await bundles(),bridge={source:path.join(source,'lib/family-runtime.ts'),target:path.join(outdir,'lib/family-runtime.js'),mainLib:path.join(source,'lib'),mainOutputs:new Set()};await assert.rejects(bundleMiniProgram({entryPoints:[path.join(source,'subpackages/theatre/play/play.ts')],outbase:source,outdir:path.join(outdir,'bad'),define:{},bridge}));await assert.rejects(bundleMiniProgram({entryPoints:[path.join(source,'pages/family-kids/family-kids.ts')],outbase:source,outdir:path.join(outdir,'bad'),define:{__FAMILY_REVIEWED__:'false'},bridge:{...bridge,mainOutputs:new Set(main.files.map(f=>f.path))}}),/duplicate main runtime/);
});
test('戏班样式隔离全局；单一工作滚动区与固定主操作结构，不再有双动作列表',()=>{
 const sheet=fs.readFileSync(path.join(source,'subpackages/theatre/play/play.wxss'),'utf8'),global=fs.readFileSync(path.join(source,'app.wxss'),'utf8'),wxml=fs.readFileSync(path.join(source,'subpackages/theatre/play/play.wxml'),'utf8');const names=s=>new Set([...s.matchAll(/\.([A-Za-z][\w-]*)/g)].map(m=>m[1]));assert.deepEqual([...names(sheet)].filter(c=>names(global).has(c)),[]);assert.equal((wxml.match(/<scroll-view\b/g)||[]).length,1);assert.equal((wxml.match(/class="th-footer"/g)||[]).length,1);assert.ok(!wxml.includes('palette'));assert.equal(JSON.parse(fs.readFileSync(path.join(source,'subpackages/theatre/play/play.json'),'utf8')).disableScroll,true);
});
test('原生滚动焦点跟随选中卡，错误回到原句，变式先给新证词',async()=>{
 const h=await harness(),p=h.play('core');h.primary(p);p.selectBeat(h.event(p,{index:3}));assert.equal(p.data.scrollTarget,`th-beat-dock-${p.data.token}`);p.moveBeat(h.event(p,{direction:'up'}));assert.equal(p.data.scrollTarget,`th-beat-dock-${p.data.token}`);h.primary(p);assert.equal(p.data.scrollTarget,`th-beat-tie-${p.data.token}`);assert.ok(p.data.feedbackClue);const r=h.play('return');assert.equal(r.data.clue,'return');assert.ok(r.data.clueText.includes('归还'));
});
test('真实页头帮助菜单区分操作与推理，返回原步骤不偷播、不改猜想',async()=>{
 const h=await harness(),p=h.play('core');h.predict(p);const plan=JSON.stringify(p.data.game.plan),guess=p.data.game.location;p.auto(h.event(p));p.helpMenu(h.event(p));assert.equal(p.data.panel,'help');assert.equal(h.timeouts.size,0);p.guide(h.event(p));p.closeGuide(h.event(p));assert.equal(p.data.panel,'help');p.helpAction(h.event(p));assert.equal(p.data.panel,'hint');h.primary(p);assert.equal(p.data.panel,'watch');assert.equal(p.data.game.paused,true);assert.equal(h.timeouts.size,0);assert.equal(JSON.stringify(p.data.game.plan),plan);assert.equal(p.data.game.location,guess);
});

test('排错时保留整队列，可选择另一拍纠正；按需读冲突原句再回原卡',async()=>{
 const h=await harness(),p=h.play('core');h.primary(p);h.primary(p);assert.equal(p.data.primaryLabel,'调整后再试 →');assert.equal(p.data.plan.length,4);p.selectBeat(h.event(p,{index:3}));assert.equal(p.data.plan[3].id,'dock');const before=JSON.stringify(p.data.game.plan);p.peek(h.event(p,{panel:'read'}));assert.equal(p.data.clue,p._game.feedback.clueId);assert.ok(p.data.clueText.includes('码头'));p.clueAction(h.event(p,{direction:'next'}));h.primary(p);assert.equal(p.data.selectedIndex,3);assert.equal(JSON.stringify(p.data.game.plan),before);p.moveBeat(h.event(p,{direction:'up'}));assert.equal(p.data.plan[2].id,'dock');assert.equal(p.data.feedback,'');
 const wxml=fs.readFileSync(path.join(source,'subpackages/theatre/play/play.wxml'),'utf8');assert.ok(!wxml.includes('!feedback || item.selected'));assert.ok(wxml.indexOf('class="th-conflict"')<wxml.indexOf('<scroll-view'));assert.ok(wxml.includes('看原句'));
});
test('共读选择带入局内具体分角色提示，未选择时不出现',async()=>{
 const h=await harness(),p=h.page('theatre');assert.equal(p.data.coRead,false);p.coRead(h.event(p));p.start(h.event(p));assert.equal(p.data.panel,'read');assert.equal(p.data.coRead,true);const wxml=fs.readFileSync(path.join(source,'subpackages/theatre/play/play.wxml'),'utf8');assert.ok(wxml.includes('wx:if="{{coRead}}" class="th-coread"'));assert.ok(wxml.includes('一个人读这句，另一个人指一指谁在做什么；下一句换人。'));
});

test('已确认读者再次进入封面或读入口说明，不消耗游戏时长',async()=>{
 const h=await harness();h.api.prepareTheatre(h.api.familyClearEpoch());const p=h.page('theatre');assert.equal(p.data.view,'cover');h.advance(11*60000);for(const tick of [...h.intervals.values()])tick();assert.equal(p.data.view,'cover');assert.equal(h.api.readState().budget.used,0);p.guide(h.event(p));h.advance(11*60000);for(const tick of [...h.intervals.values()])tick();assert.equal(p.data.view,'cover');p.closeGuide(h.event(p));p.start(h.event(p));assert.equal(p.data.view,'play');h.solve(p,'core');assert.equal(p.data.game.phase,'complete');
});
test('首次确认恰逢已有休息时倒计时仍运行，到期回入口主动开始',async()=>{
 const h=await harness();h.storage.set('family-play:v1',{theatreReady:false,limit:10,budget:{used:600000,active:null,restUntil:new Date(2026,9,20,10).getTime()+10000}});const p=h.page('theatre');p.start(h.event(p));assert.equal(p.data.view,'rest');assert.equal(p.data.game,null);assert.ok(h.intervals.size>0);h.advance(11000);for(const tick of [...h.intervals.values()])tick();assert.equal(p.data.view,'cover');assert.equal(h.api.readState().budget.used,0);p.start(h.event(p));h.solve(p,'core');assert.equal(p.data.game.phase,'complete');
});
test('冷启动不把上个进程活动时间戳到现在的间隔算作游戏，已用时仍保留',async()=>{
 const h=await harness();const now=new Date(2026,9,20,10).getTime();h.storage.set('family-play:v1',{theatreReady:true,limit:10,budget:{used:120000,active:now-86400000,restUntil:0}});const p=h.page('theatre');assert.equal(p.data.view,'cover');assert.equal(h.api.readState().budget.used,120000);assert.equal(h.api.readState().budget.active,null);p.start(h.event(p));assert.equal(p.data.view,'play');h.advance(1000);p.tick();assert.equal(h.api.readState().budget.used,121000);
});

test('导演选择可取消而不改作品或轮次，确认才沿用原队列加一拍；旧事件不能重复确认',async()=>{
 const h=await harness();h.api.setTheatreTrial(true,h.api.familyClearEpoch());const p=h.play('core');h.solve(p,'core','shore');const game=p._game,round=h.api.readTheatreTrial().round,writes=h.writes();
 p.director(h.event(p));assert.equal(p.data.panel,'director');assert.equal(p.data.primaryDisabled,true);assert.equal(p._game,game);assert.equal(h.api.readTheatreTrial().round,round);h.primary(p);assert.equal(p.data.panel,'director');p.cancelDirector(h.event(p));assert.equal(p.data.panel,'result');assert.equal(p._game,game);assert.equal(h.api.readTheatreTrial().round,round);
 p.chapterAction(h.event(p,{id:'return'}));assert.equal(p._game,game);p.director(h.event(p));p.chooseLine(h.event(p,{id:'return'}));const stale=h.event(p);h.primary(p);assert.equal(p.data.panel,'read');assert.equal(p.data.clue,'return');assert.deepEqual(Array.from(p.data.game.plan),[...game.plan,'return']);assert.equal(p.data.selectedIndex,4);assert.equal(p.data.game.location,null);assert.equal(p.data.game.method,null);assert.equal(p.data.comparison,null);assert.equal(p.data.canCompare,false);assert.equal(h.api.readTheatreTrial().round,round+1);assert.equal(h.api.readTheatreTrial().roundActionBits,0);p.primary(stale);assert.equal(p.data.panel,'read');h.primary(p);assert.equal(p.data.panel,'arrange');assert.equal(p.data.selectedIndex,4);h.primary(p);assert.equal(p.data.panel,'arrange');assert.ok(p.data.feedback);assert.ok(h.writes()>=writes);
});
test('改一句后错猜原位修正；两次已完成作品在同舞台对比，不把接力后的阿禾当原持剑人',async()=>{
 for(const method of ['boat','shore']){
  const h=await harness(),p=h.play('core');h.solve(p,'core','shore');p.director(h.event(p));p.chooseLine(h.event(p,{id:'return'}));h.primary(p);h.predict(p,'return','bridge');h.show(p);h.action(p,'method',{id:method});h.primary(p);assert.equal(p.data.game.phase,'search');assert.equal(p.data.comparison,null);p.compare(h.event(p));assert.equal(p.data.panel,'method');h.primary(p);h.action(p,'location',{id:'willow'});h.primary(p);h.primary(p);assert.equal(p.data.game.phase,'complete');assert.equal(p.data.canCompare,true);const game=p._game;
  p.compare(h.event(p));assert.equal(p.data.panel,'compare');assert.equal(p.data.comparison.beforeDrop.holder,'ahe');assert.equal(p.data.heldBy,'ahe');assert.equal(p.data.boatLeft,18);assert.equal(p.data.rope,false);assert.equal(p.data.shoreHelper,false);assert.equal(p.data.comparisonPlace,'柳树下');const stale=h.event(p,{id:'return'});p.compareTurn(h.event(p,{id:'core'}));assert.equal(p.data.heldBy,'aqing');assert.equal(p.data.comparisonPlace,'石桥下');assert.equal(p._game,game);p.compareTurn(stale);assert.equal(p.data.comparisonSide,'core');h.primary(p);assert.equal(p.data.panel,'result');assert.equal(p.data.comparison,null);p.another(h.event(p));assert.equal(p.data.canCompare,false);assert.equal(p.data.comparison,null);p.compare(h.event(p));assert.equal(p.data.panel,'method');
 }
});
test('导演和比较的帮助/后台/休息/清除与旧事件守卫；浏览比较不记有效行为',async()=>{
 const h=await harness();h.api.setTheatreTrial(true,h.api.familyClearEpoch());const p=h.play('core');h.solve(p,'core');p.director(h.event(p));p.chooseLine(h.event(p,{id:'return'}));const confirm=h.event(p);p.guide(h.event(p));p.primary(confirm);p.chooseLine(h.event(p,{id:'core'}));assert.equal(p.data.panel,'director');p.closeGuide(h.event(p));p.primary(confirm);assert.equal(p.data.panel,'director');h.primary(p);h.solve(p,'return');const trial=JSON.stringify(h.api.readTheatreTrial());p.compare(h.event(p));p.compareTurn(h.event(p,{id:'core'}));h.primary(p);assert.equal(JSON.stringify(h.api.readTheatreTrial()),trial);
 p.compare(h.event(p));const old=h.event(p,{id:'return'});p.onHide();p.compareTurn(old);p.onShow();assert.equal(p.data.panel,'compare');assert.equal(p.data.comparisonSide,'return');assert.equal(h.timeouts.size,0);p.compareTurn(h.event(p,{id:'core'}));h.advance(10*60000+1);p.tick();assert.equal(p.data.view,'rest');p.compareTurn(h.event(p,{id:'return'}));assert.equal(p.data.comparisonSide,'core');h.advance(10*60000+1);p.tick();assert.equal(p.data.view,'play');assert.equal(p.data.panel,'compare');assert.equal(h.timeouts.size,0);
 const stale=h.event(p,{id:'return'});h.page('mine').clear();const writes=h.writes();p.compareTurn(stale);p.cancelDirector(stale);p.director(stale);p.chooseLine(stale);p.primary(stale);assert.equal(h.writes(),writes);p.onShow();assert.equal(p.data.view,'cover');assert.equal(p.data.game,null);assert.equal(p.data.comparison,null);assert.equal(p._previousWork,null);
});
test('普通新轮、退出和卸载清掉内存比较；旧作品不串入其他章',async()=>{
 const h=await harness(),p=h.play('core');h.solve(p,'core');p.director(h.event(p));p.chooseLine(h.event(p,{id:'return'}));h.primary(p);assert.ok(p._previousWork);p.newRound('return','variant');assert.equal(p._previousWork,null);assert.equal(p.data.directorReplay,false);h.solve(p,'return');assert.equal(p.data.canCompare,false);p.newRound('core','rehearsal');h.solve(p,'core');p.director(h.event(p));p.chooseLine(h.event(p,{id:'return'}));h.primary(p);p.home(h.event(p));assert.equal(p._previousWork,null);assert.equal(p.data.comparison,null);p.onUnload();assert.equal(p._game,null);
});

test('每秒预算刷新不重发同一滚动锚点，保留玩家手动滚动；主动换页/选拍仍聚焦',async()=>{
 const h=await harness(),p=h.play('core');let updates=[];const set=p.setData;p.setData=(v,cb)=>{updates.push(v);set(v,cb);};
 p.tick();p.tick();assert.ok(updates.length>0);assert.ok(updates.every(v=>!Object.hasOwn(v,'scrollTarget')),'unchanged scroll-into-view must not be sent on clock paints');
 updates=[];h.primary(p);assert.ok(updates.some(v=>Object.hasOwn(v,'scrollTarget')));updates=[];p.selectBeat(h.event(p,{index:3}));assert.ok(updates.some(v=>v.scrollTarget===`th-beat-dock-${p.data.token}`));updates=[];p.tick();assert.ok(updates.every(v=>!Object.hasOwn(v,'scrollTarget')));
});
