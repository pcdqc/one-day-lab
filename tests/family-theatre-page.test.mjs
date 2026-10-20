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
 function play(chapter='first'){
  const p=page('theatre');p.start(event(p,{id:chapter}));if(chapter==='return')p.chapterAction(event(p,{id:chapter}));return p;
 }
 function solve(p,chapter='first',method='boat'){
  const plans={first:['drop','dock'],core:['give','drop','dock','tie'],return:['give','return','drop','dock','tie']};
  for(const x of plans[chapter])action(p,'append',{id:x});action(p,'rehearse');for(const x of plans[chapter])p.step(event(p));
  assert.equal(p.data.game.phase,'search');action(p,'location',{id:chapter==='core'?'bridge':'willow'});action(p,'method',{id:method});action(p,'search');assert.equal(p.data.game.phase,'complete');
 }
 return {main,sub,files,cache,api,storage,fault,wx,page,play,solve,event,action,advance:n=>{now+=n;},timeouts,intervals,navigation,toasts,writes:()=>writes};
}
test('真实主包/子包只共享唯一family，通过嵌套输出引用到主facade，所有旧页可加载',async()=>{
 const h=await harness();const {main,sub}=h;
 assert.equal(Object.values(main.metafile.outputs).filter(o=>Object.keys(o.inputs).some(i=>i.endsWith('/lib/family.ts'))).length,1);
 assert.ok(!Object.keys(sub.metafile.inputs).some(i=>i.includes('miniprogram/src/lib/')));
 assert.match(sub.files[0].contents,/require\("\.\.\/\.\.\/\.\.\/lib\/family-runtime\.js"\)/);
 for(const route of app.pages)assert.doesNotThrow(()=>h.page(route.split('/')[1].replace('family-','')));
 assert.equal([...h.cache.keys()].filter(x=>x===path.join(outdir,'lib/family-runtime.js')).length,1);
});
test('真实Page独立学龄确认、三档完整排演与双结局，帮助不替代完成',async()=>{
 const h=await harness();const home=h.page('home');home.kids();home.confirmPlay();assert.equal(h.api.readState().playReady,true);assert.equal(h.api.readState().theatreReady,false);
 const p=h.play();assert.equal(h.api.readState().theatreReady,true);p.helpAction(h.event(p));assert.equal(p.data.game.phase,'planning');assert.equal(p.data.game.plan.length,0);
 h.solve(p);p.another(h.event(p));assert.equal(p.data.game.phase,'search');h.action(p,'method',{id:'shore'});h.action(p,'search');assert.equal(p.data.game.phase,'complete');assert.equal(p.data.game.method,'shore');
 for(const ch of ['core','return']){p.chapterAction(h.event(p,{id:ch}));h.solve(p,ch);assert.equal(p.data.game.stage.droppedAt,ch==='core'?'bridge':'willow');}
});
test('后台暂停不续播，活动到期阻止旧播放和新动作，正常休息后主动继续',async()=>{
 const h=await harness(),p=h.play();h.action(p,'append',{id:'drop'});h.action(p,'append',{id:'dock'});h.action(p,'rehearse');assert.equal(h.timeouts.size,1);
 const old=[...h.timeouts.values()][0];p.onHide();assert.equal(h.timeouts.size,0);p.onShow();assert.equal(p.data.game.paused,true);old();assert.equal(p.data.game.frame,0);
 h.advance(10*60000+1);p.tick();assert.equal(p.data.view,'rest');const frame=p.data.game.frame;h.action(p,'resume');assert.equal(p.data.game.frame,frame);
 h.advance(10*60000+1);p.tick();assert.equal(p.data.view,'play');assert.equal(h.timeouts.size,0);h.action(p,'resume');assert.equal(h.timeouts.size,1);
});
test('真实共同cache清除后首旧事件/预算/后台/播放回调零写零导航，不干扰新页',async()=>{
 const h=await harness(),old=h.play();h.action(old,'append',{id:'drop'});h.action(old,'append',{id:'dock'});h.action(old,'rehearse');const callback=[...h.timeouts.values()][0],e=h.event(old,{action:'append',id:'drop'});
 const oldTimers=new Set(h.intervals.keys());const mine=h.page('mine');mine.clear();const fresh=h.play();const baseline=h.writes(),nav=h.navigation.length,freshTimers=[...h.intervals.keys()].filter(id=>!oldTimers.has(id));
 old.action(e);old.tick();old.onHide();callback();old.home(e);assert.equal(h.writes(),baseline);assert.equal(h.navigation.length,nav);assert.deepEqual([...h.intervals.keys()],freshTimers);assert.equal(fresh.data.game.plan.length,0);
});
test('统计失败跨主/子页保持缺失，预算/偏好恢复不复活旧窗，成人记录默认关',async()=>{
 const h=await harness();assert.equal(h.api.readTheatreTrial().enabled,false);h.api.setTheatreTrial(true,h.api.familyClearEpoch());const p=h.play();h.solve(p);assert.equal(h.api.readTheatreTrial().status,'observing');
 h.fault.write=true;h.api.theatreTrialEvent({type:'observe',date:'2026-10-21'},h.api.familyClearEpoch());assert.equal(h.api.readTheatreTrial().status,'missing');assert.equal(h.api.readTheatreTrial().enabled,false);
 h.fault.write=false;h.api.childBudget(false);assert.equal(h.storage.get('family-play:v1').theatreTrial.status,'missing');h.advance(9*86400000);h.page('mine');assert.equal(h.api.readTheatreTrial().status,'missing');h.api.confirmTheatreIntegrity(true,h.api.familyClearEpoch());assert.equal(h.api.readTheatreTrial().status,'missing');
 h.api.setTheatreTrial(true,h.api.familyClearEpoch());assert.equal(h.api.readTheatreTrial().status,'waiting');
});
test('分包直接打入family和未经生成facade的依赖拒绝',async()=>{
 const {main}=await bundles(),bridge={source:path.join(source,'lib/family-runtime.ts'),target:path.join(outdir,'lib/family-runtime.js'),mainLib:path.join(source,'lib'),mainOutputs:new Set()};
 await assert.rejects(bundleMiniProgram({entryPoints:[path.join(source,'subpackages/theatre/play/play.ts')],outbase:source,outdir:path.join(outdir,'bad'),define:{},bridge}));
 await assert.rejects(bundleMiniProgram({entryPoints:[path.join(source,'pages/family-kids/family-kids.ts')],outbase:source,outdir:path.join(outdir,'bad'),define:{__FAMILY_REVIEWED__:'false'},bridge:{...bridge,mainOutputs:new Set(main.files.map(f=>f.path))}}),/duplicate main runtime/);
});
test('旧游戏→分包→旧游戏共享失败预算，没有第二计时器副本',async()=>{
 const h=await harness(),home=h.page('home');home.kids();home.confirmPlay();h.storage.get('family-play:v1').limit=5;
 const old=h.page('kids');old.begin('garden',1,123,1);h.advance(120000);old.clock();old.onHide();const p=h.play();assert.equal(h.api.childBudget(true).used,120000);
 h.fault.write=true;h.advance(60000);p.tick();p.onHide();h.fault.write=false;const back=h.page('kids');back.begin('garden',1,456,1);assert.equal(h.api.childBudget(true).used,180000);
 h.advance(120001);back.clock();assert.ok(h.api.childBudget(false).restUntil>0);assert.equal(h.api.readState().budget.used,300000);
});
test('关闭写失败立即禁记；冷启旧窗只能候选，不能自动算完整有效',async()=>{
 const h=await harness();h.api.setTheatreTrial(true,h.api.familyClearEpoch());const p=h.play();h.solve(p);h.fault.write=true;assert.equal(h.api.setTheatreTrial(false,h.api.familyClearEpoch()),false);assert.equal(h.api.readTheatreTrial().enabled,false);
 const cold=await harness();cold.storage.set('family-play:v1',structuredClone(h.storage.get('family-play:v1')));cold.advance(9*86400000);const mine=cold.page('mine');assert.equal(mine.data.trial.candidate,1);assert.equal(mine.data.trial.denominator,0);assert.equal(mine.data.trial.matureValid,0);
 mine.integrityTrial(cold.event(mine,{token:mine.data.trialToken,id:'no'}));assert.equal(cold.api.readTheatreTrial().status,'missing');
 h.fault.write=false;h.api.childBudget(false);assert.equal(h.storage.get('family-play:v1').theatreTrial.status,'missing');
});
test('同页后台/重演/换章后旧播放回调不得摘新句柄或跳新一拍',async()=>{
 const h=await harness(),p=h.play();h.action(p,'append',{id:'drop'});h.action(p,'append',{id:'dock'});h.action(p,'rehearse');const old=[...h.timeouts.values()][0];
 p.onHide();p.onShow();h.action(p,'resume');const fresh=[...h.timeouts.values()][0];old();h.action(p,'pause');assert.equal(h.timeouts.size,0);assert.equal(p.data.game.frame,0);
 h.action(p,'resume');assert.equal(h.timeouts.size,1);old();assert.equal(p.data.game.frame,0);fresh();assert.equal(p.data.game.frame,0);
 const active=[...h.timeouts.values()][0];p.chapterAction(h.event(p,{id:'core'}));for(const id of ['give','drop','dock','tie'])h.action(p,'append',{id});h.action(p,'rehearse');active();assert.equal(p.data.game.frame,0);assert.equal(h.timeouts.size,1);
 const previous=[...h.timeouts.values()][0];h.action(p,'edit');h.action(p,'rehearse');previous();assert.equal(p.data.game.frame,0);assert.equal(h.timeouts.size,1);
});
test('换办法仅在主动选不同方法时计尝试；原地点/原方法不冒充另一种',async()=>{
 const h=await harness();h.api.setTheatreTrial(true,h.api.familyClearEpoch());const p=h.play();h.solve(p);assert.equal(h.api.readTheatreTrial().alternativeAttempts,0);
 p.another(h.event(p));h.action(p,'location',{id:'willow'});assert.equal(h.api.readTheatreTrial().alternativeAttempts,0);h.action(p,'method',{id:'boat'});h.action(p,'search');assert.equal(h.api.readTheatreTrial().alternativeAttempts,0);
 p.another(h.event(p));h.action(p,'method',{id:'shore'});assert.equal(h.api.readTheatreTrial().alternativeAttempts,1);h.action(p,'search');assert.equal(p.data.game.phase,'complete');
});
test('错误聚焦后仍可自主重读其他证词，预算时钟不会每秒抢回线索',async()=>{
 const h=await harness(),p=h.play('core');for(const id of ['dock','give','drop','tie'])h.action(p,'append',{id});h.action(p,'rehearse');assert.equal(p.data.clue,'travel');
 p.clueAction(h.event(p,{id:'river'}));p.tick();assert.equal(p.data.clue,'river');h.action(p,'rehearse');assert.equal(p.data.clue,'travel');
});
test('封面四步操作说明不启动游戏；翻页有界，退出不代填答案',async()=>{
 const h=await harness(),p=h.page('theatre');assert.equal(p.data.guideStep,0);const started=h.api.readTheatreTrial().started;
 p.guide(h.event(p));assert.equal(p.data.guideStep,1);assert.equal(p.data.view,'cover');assert.equal(p.data.game,null);
 p.start(h.event(p));assert.equal(p.data.game,null);assert.equal(h.api.readState().theatreReady,false);
 p.guideTurn(h.event(p,{direction:'back'}));assert.equal(p.data.guideStep,1);
 for(let i=0;i<6;i++)p.guideTurn(h.event(p,{direction:'next'}));assert.equal(p.data.guideStep,4);
 p.guideTurn(h.event(p,{direction:'bad'}));assert.equal(p.data.guideStep,4);p.closeGuide(h.event(p));
 assert.equal(p.data.guideStep,0);assert.equal(p.data.game,null);assert.equal(h.timeouts.size,0);assert.equal(h.api.readTheatreTrial().started,started);
 p.start(h.event(p));assert.equal(p.data.game.chapter,'core');assert.equal(p.data.game.plan.length,0);
});
test('排演中打开操作说明只暂停，后台业务入口不改作品或换章，退出不自动续播',async()=>{
 const h=await harness(),p=h.play();h.action(p,'append',{id:'drop'});h.action(p,'append',{id:'dock'});h.action(p,'rehearse');const old=[...h.timeouts.values()][0];
 p.guide(h.event(p));assert.equal(p.data.game.paused,true);assert.equal(h.timeouts.size,0);const frozen=JSON.stringify(p.data.game),clue=p.data.clue;
 h.action(p,'edit');p.step(h.event(p));p.chapterAction(h.event(p,{id:'core'}));p.clueAction(h.event(p,{id:'travel'}));p.another(h.event(p));p.helpAction(h.event(p));old();
 assert.equal(JSON.stringify(p.data.game),frozen);assert.equal(p.data.clue,clue);assert.equal(p.data.help,0);
 for(let i=0;i<3;i++)p.guideTurn(h.event(p,{direction:'next'}));p.onHide();p.onShow();assert.equal(p.data.guideStep,4);p.closeGuide(h.event(p));assert.equal(p.data.game.paused,true);assert.equal(h.timeouts.size,0);
 h.action(p,'resume');assert.equal(h.timeouts.size,1);
});
test('操作说明计入既有活动预算；休息与跨页清除后旧说明事件不能复活作品',async()=>{
 const h=await harness(),p=h.play();p.guide(h.event(p));h.advance(10*60000+1);p.tick();assert.equal(p.data.view,'rest');assert.equal(p.data.guideStep,0);
 p.guideTurn(h.event(p,{direction:'next'}));p.closeGuide(h.event(p));assert.equal(p.data.view,'rest');assert.equal(p.data.guideStep,0);
 h.advance(10*60000+1);p.tick();p.guide(h.event(p));const stale=h.event(p,{direction:'next'});h.page('mine').clear();const fresh=h.play(),writes=h.writes();
 p.guideTurn(stale);p.closeGuide(stale);p.guide(stale);assert.equal(h.writes(),writes);assert.equal(fresh.data.guideStep,0);assert.equal(fresh.data.game.plan.length,0);
});
test('舞台停靠时人物不越边，船返回后两种落点都恢复原船位',async()=>{
 const h=await harness();for(const chapter of ['first','core','return']){
  const p=h.play(chapter);h.solve(p,chapter);assert.equal(p.data.boatLeft,18);
  p.another(h.event(p));assert.equal(p.data.boatLeft,54);h.action(p,'method',{id:'shore'});h.action(p,'search');assert.equal(p.data.boatLeft,54);
  for(const width of [320,375,430]){const stage=width-2*(width<=350?12:16)-8;const front=stage*(p.data.boatLeft+37)/100;assert.ok(front+12<=stage,'dock front puppet inside stage');}
 }
});
test('戏班类名与主包全局样式隔离，说明及入口不再依赖共享标题间距',()=>{
 const sheet=fs.readFileSync(path.join(source,'subpackages/theatre/play/play.wxss'),'utf8'),global=fs.readFileSync(path.join(source,'app.wxss'),'utf8');
 const names=s=>new Set([...s.matchAll(/\.([A-Za-z][\w-]*)/g)].map(m=>m[1]));const own=names(sheet),shared=names(global);
 assert.deepEqual([...own].filter(c=>shared.has(c)),[]);assert.ok([...own].every(c=>c==='theatre'||c.startsWith('th-')));
 const wxml=fs.readFileSync(path.join(source,'subpackages/theatre/play/play.wxml'),'utf8');
 assert.ok(wxml.indexOf('bindtap="start"')<wxml.indexOf('class="th-poster"'),'primary entry precedes poster');
 assert.ok(wxml.indexOf('class="th-stage-caption"')>wxml.indexOf('class="th-found-stamp"'));
});
test('打开和退出操作说明各轮事件代次，前后旧动作/换章/准备不能穿越说明',async()=>{
 const h=await harness(),cover=h.page('theatre'),oldStart=h.event(cover);cover.guide(h.event(cover));cover.closeGuide(h.event(cover));cover.start(oldStart);assert.equal(cover.data.game,null);assert.equal(h.api.readState().theatreReady,false);
 const p=h.play();h.action(p,'append',{id:'drop'});const oldAppend=h.event(p,{action:'append',id:'dock'}),oldChapter=h.event(p,{id:'core'}),before=p.data.token;
 p.guide(h.event(p));assert.notEqual(p.data.token,before);const fromGuide=h.event(p);p.closeGuide(h.event(p));assert.notEqual(p.data.token,fromGuide.currentTarget.dataset.token);
 p.action(oldAppend);p.chapterAction(oldChapter);p.guide(fromGuide);assert.deepEqual(Array.from(p.data.game.plan),['drop']);assert.equal(p.data.game.chapter,'first');assert.equal(p.data.guideStep,0);
 h.action(p,'append',{id:'dock'});assert.deepEqual(Array.from(p.data.game.plan),['drop','dock']);
});
