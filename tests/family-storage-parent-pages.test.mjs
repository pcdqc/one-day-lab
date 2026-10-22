import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),key='family-play:v1';
let bundle;
async function harness(){
 bundle??=build({stdin:{contents:`import * as api from './miniprogram/src/lib/family.ts';import './miniprogram/src/pages/family-home/family-home.ts';import './miniprogram/src/pages/family-mine/family-mine.ts';import './miniprogram/src/pages/family-adult/family-adult.ts';import './miniprogram/src/pages/family-evidence/family-evidence.ts';export {api};`,resolveDir:root},bundle:true,format:'cjs',platform:'browser',write:false,define:{__FAMILY_REVIEWED__:'false'}}).then(r=>r.outputFiles[0].text);
 const storage=new Map(),faults={read:false,write:false,nth:0},definitions=[],navigation=[],modals=[],toasts=[],callbacks=[];let reads=0,writes=0,time=Date.UTC(2026,9,23,1);
 class ClockDate extends Date{constructor(...args){super(...(args.length?args:[time]));}static now(){return time;}}
 const wx={env:{USER_DATA_PATH:'/synthetic'},getFileSystemManager:()=>({accessSync(){throw Error('Synthetic missing file');}}),canIUse:()=>false,
  getStorageSync(k){if(k===key){reads++;if(faults.read||reads===faults.nth)throw Error('Synthetic read failure');}return structuredClone(storage.get(k));},
  setStorageSync(k,v){if(faults.write)throw Error('Synthetic write failure');writes++;storage.set(k,structuredClone(v));},removeStorageSync(k){storage.delete(k);},
  navigateBack:x=>navigation.push(x),navigateTo:x=>navigation.push(x),reLaunch:x=>navigation.push(x),showModal:x=>modals.push(x),showToast:x=>toasts.push(x),pageScrollTo(){}};
 const mod={exports:{}};vm.runInNewContext(await bundle,{wx,module:mod,exports:mod.exports,Page:x=>definitions.push(x),Date:ClockDate,console});
 const api=mod.exports.api;
 function page(name){const definition=definitions[['home','mine','adult','evidence'].indexOf(name)],p=Object.assign({},definition,{data:structuredClone(definition.data)});p.setData=function(data,cb){Object.assign(this.data,data);if(cb)callbacks.push(cb);};if(p.onLoad)p.onLoad({});return p;}
 return {api,storage,faults,navigation,modals,toasts,page,writes:()=>writes,resetReads:()=>{reads=0;},advance:n=>time+=n,
  adult(story=false){const selected=story?api.catalog.stories[0]:api.catalog.units[0];assert.ok(selected);api.patchState({ready:true,age:selected.age});assert.equal(api.grantAdult(),true);const p=page('adult');p.onShow();return p;},
 };
}
const event=data=>({currentTarget:{dataset:data}});
const quizEvent=p=>event({quizToken:p.data.quizToken,quizIndex:p.data.qi,quizId:p.data.question?.id,id:p.data.question?.answer});
const storyEvent=p=>event({session:p.data.storySession,turn:p.data.storyTurn,id:p.data.cards[0]?.id});
const plain=x=>JSON.parse(JSON.stringify(x));
const evidenceEvent=(p,data={})=>event({token:p.data.token,...data});
// Conditional/loop projection of actual WXML, not a native-layout claim. It
// checks whether stale/default trial counts remain visible during a read fault.
async function visibleText(name,p){
 const xml=await readFile(new URL(`../miniprogram/src/pages/family-${name}/family-${name}.wxml`,import.meta.url),'utf8'),tree={children:[]},stack=[tree];let offset=0;
 for(const match of xml.matchAll(/{{[\s\S]*?}}|<\/?[A-Za-z][\w-]*(?=[\s/>])(?:[^>"']|"[^"]*"|'[^']*')*>/g)){
  if(match.index>offset)stack.at(-1).children.push({text:xml.slice(offset,match.index)});offset=match.index+match[0].length;const tag=match[0];
  if(tag.startsWith('{{')){stack.at(-1).children.push({text:tag});continue;}
  const name=tag.match(/^<\/?([\w-]+)/)[1];if(tag.startsWith('</')){assert.equal(stack.pop().name,name);continue;}
  const attrs=Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));if(/\bwx:else(?=[\s/>])/.test(tag))attrs['wx:else']=true;
  const node={name,attrs,children:[]};stack.at(-1).children.push(node);if(!tag.endsWith('/>'))stack.push(node);
 }
 assert.equal(stack.length,1);
 const value=(s,scope)=>s?.startsWith('{{')&&s.endsWith('}}')?Function('scope','with(scope){return ('+s.slice(2,-2)+')}')(scope):s;
 const text=(s,scope)=>s.replace(/{{[\s\S]*?}}/g,t=>String(value(t,scope)??''));
 function walk(nodes,scope){let matched=false,out='';for(const node of nodes){if('text'in node){out+=text(node.text,scope);continue;}const a=node.attrs;
  if('wx:if'in a){matched=!!value(a['wx:if'],scope);if(!matched)continue;}else if('wx:elif'in a){if(matched)continue;matched=!!value(a['wx:elif'],scope);if(!matched)continue;}else if('wx:else'in a){if(matched)continue;matched=true;}else matched=false;
  const rows=a['wx:for']?value(a['wx:for'],scope):[null];for(const [i,row]of rows.entries())out+=walk(node.children,a['wx:for']?{...scope,[a['wx:for-item']??'item']:row,[a['wx:for-index']??'index']:i}:scope);
 }return out;}return walk(tree.children,p.data);
}

test('首页Aa成功/失败刷新均不解除进行中的导航锁，旧请求失败后才可再次进入',async()=>{
 const h=await harness();h.api.patchState({ready:true,large:false});const p=h.page('home');p.onShow();p.road();assert.equal(h.navigation.length,1);const request=h.navigation[0];
 p.large();assert.equal(h.storage.get(key).large,true);h.api.patchState({large:false});p.large();assert.equal(h.storage.get(key).large,true,'Aa uses latest value even while route is locked');p.road();assert.equal(h.navigation.length,1,'Aa must not unlock in-flight route');
 h.faults.read=true;p.large();p.road();assert.equal(h.navigation.length,1,'failed Aa must not unlock in-flight route');h.faults.read=false;request.fail();p.road();assert.equal(h.navigation.length,2);
});
for(const destination of ['kids','team'])test(`首页${destination}第一读成功、第二读失败不得导航或覆盖准备偏好`,async()=>{
 const h=await harness();h.api.patchState({ready:true,playReady:true,large:true});const p=h.page('home');p.onShow();const before=plain(h.storage.get(key)),writes=h.writes();h.resetReads();h.faults.nth=2;p[destination]();assert.equal(h.navigation.length,0);assert.equal(p.data.storageUnavailable,true);assert.deepEqual(plain(h.storage.get(key)),before);assert.equal(h.writes(),writes);
});
test('首页准备已保存但紧接的预算读取失败时仍不得放行',async()=>{
 const h=await harness();h.api.patchState({ready:true});const p=h.page('home');p.onShow();p.kids();h.resetReads();h.faults.nth=2;p.confirmPlay();assert.equal(h.navigation.length,0);assert.equal(p.data.storageUnavailable,true);assert.equal(h.storage.get(key).playReady,true);
});
test('我的冷/热读取未知不显示有效零统计，旧开启状态与记录保留',async()=>{
 const cold=await harness(),c=cold.page('mine');cold.faults.read=true;c.onShow();assert.equal(c.data.storageUnavailable,true);const coldText=await visibleText('mine',c);assert.match(coldText,/暂时读不到/);assert.doesNotMatch(coldText,/开始\s*0|完成\s*0|七日有效样本/);assert.equal(cold.writes(),0);
 const h=await harness();assert.equal(h.api.setTheatreTrial(true,h.api.familyClearEpoch()),true);h.api.theatreTrialEvent({type:'roundStart',round:1,date:'2026-10-23'},h.api.familyClearEpoch());const p=h.page('mine');p.onShow();assert.equal(p.data.trial.started,1);const state=plain(h.storage.get(key)),trial=plain(p.data.trial);h.faults.read=true;p.onShow();assert.equal(p.data.storageUnavailable,true);assert.deepEqual(plain(p.data.trial),trial);assert.deepEqual(plain(h.storage.get(key)),state);assert.doesNotMatch(await visibleText('mine',p),/开始\s*1|七日有效样本|长按关闭试玩记录/);
 h.faults.read=false;p.retryStorage();assert.equal(p.data.storageUnavailable,false);assert.equal(p.data.trial.enabled,true);assert.equal(p.data.trial.started,1);
});
test('我的试验开关和Aa基于事务内最新值，保留期间新增的收藏与故事',async()=>{
 const h=await harness();h.api.setTheatreTrial(true,h.api.familyClearEpoch());const p=h.page('mine');p.onShow();assert.equal(p.data.trial.enabled,true);h.api.setTheatreTrial(false,h.api.familyClearEpoch());h.api.patchState({large:true,favorites:[h.api.catalog.units[0].id],stories:{latest:{turn:2}}});p.toggleTrial(event({token:p.data.trialToken}));assert.equal(h.storage.get(key).theatreTrial.enabled,true,'toggle latest disabled state, not stale enabled UI');p.large();assert.equal(h.storage.get(key).large,false);assert.deepEqual(plain(h.storage.get(key).favorites),[h.api.catalog.units[0].id]);assert.deepEqual(plain(h.storage.get(key).stories),{latest:{turn:2}});
});
test('我的清除成功后展示缺失新档不自动observe或重建记录',async()=>{
 const h=await harness();h.api.setTheatreTrial(true,h.api.familyClearEpoch());const p=h.page('mine');p.onShow();const writes=h.writes(),epoch=h.api.familyClearEpoch();p.clear();assert.equal(h.modals.length,1);h.modals[0].success({confirm:true});assert.equal(h.storage.has(key),false);assert.equal(h.api.familyClearEpoch(),epoch+1);assert.equal(h.writes(),writes);p.retryStorage();assert.equal(h.storage.has(key),false);assert.equal(h.writes(),writes);
});
test('成人页读失败停止故事动作并保留当前正式草稿，恢复后旧凭据不能提交',async()=>{
 const h=await harness(),p=h.adult(true);p.openStory(event({id:p.data.stories[0].id}));assert.equal(p.data.view,'story');p.card(storyEvent(p));p.nextScene(storyEvent(p));assert.equal(p.data.run.turn,1);const run=plain(p.data.run),old=storyEvent(p),writes=h.writes();h.faults.read=true;p.card(old);assert.equal(p.data.storageUnavailable,true);assert.deepEqual(plain(p.data.run),run);assert.equal(h.writes(),writes);p.onShow();assert.deepEqual(plain(p.data.run),run);h.faults.read=false;p.retryStorage();p.card(old);assert.deepEqual(plain(p.data.run),run);p.card(storyEvent(p));assert.equal(p.data.run.turn,run.turn+1);
});
test('成人页练习读取未知不继续答题，不清已有题目/答案进度；恢复后可继续',async()=>{
 const h=await harness(),p=h.adult();p.quiz();assert.equal(p.data.view,'quiz');p.answer(quizEvent(p));p.nextQuestion(quizEvent(p));assert.equal(p.data.firstRight,1);const question=p.data.question.id,quiz=plain(p.data.quiz),old=quizEvent(p),picked=p.data.picked;h.faults.read=true;p.answer(old);assert.equal(p.data.storageUnavailable,true);assert.equal(p.data.picked,picked);assert.equal(p.data.firstRight,1);assert.equal(p.data.question.id,question);assert.deepEqual(plain(p.data.quiz),quiz);h.faults.read=false;p.retryStorage();assert.equal(p.data.question.id,question);p.answer(quizEvent(p));assert.equal(p.data.picked,p.data.question.answer);
});
test('成人页收藏使用最新集合，不覆盖展示后新增的其他收藏/故事',async()=>{
 const h=await harness(),p=h.adult(),[a,b]=h.api.catalog.units;assert.ok(a&&b);h.api.patchState({favorites:[b.id],stories:{other:{turn:2}}});p.favorite(event({id:a.id}));assert.deepEqual(new Set(h.storage.get(key).favorites),new Set([a.id,b.id]));assert.deepEqual(plain(h.storage.get(key).stories),{other:{turn:2}});
});
test('成人页故事updater保留最新其他存档，保存失败草稿显式可重试且不会由预算代存',async()=>{
 const h=await harness(),p=h.adult(true);p.openStory(event({id:p.data.stories[0].id}));const id=p.data.run.storyId;h.api.patchState({stories:{other:{turn:2}},favorites:[h.api.catalog.units[0].id]});h.faults.write=true;p.card(storyEvent(p));assert.equal(p.data.storyUnsaved,true);const draft=plain(p.data.run);assert.equal(draft.turn,1);assert.equal(h.storage.get(key).stories[id],undefined);assert.match(await visibleText('adult',p),/当前情境进度未保存/);
 h.faults.read=true;p.retryStorySave();assert.equal(p.data.storyUnsaved,true);assert.deepEqual(plain(p.data.run),draft);h.faults.read=false;p.retryStorage();h.faults.write=false;h.api.childBudget(false);assert.equal(h.storage.get(key).stories[id],undefined,'budget recovery must not save failed draft');h.api.patchState(latest=>({stories:{...latest.stories,newer:{turn:3}}}));p.retryStorySave();assert.equal(p.data.storyUnsaved,false);assert.deepEqual(plain(h.storage.get(key).stories[id]),draft);assert.deepEqual(plain(h.storage.get(key).stories.other),{turn:2});assert.deepEqual(plain(h.storage.get(key).stories.newer),{turn:3});assert.deepEqual(plain(h.storage.get(key).favorites),[h.api.catalog.units[0].id]);
});

test('依据页冷读取未知隐藏正文与答案，允许返回，恢复授权后才可展开',async()=>{
 const h=await harness();h.api.patchState({ready:true});h.api.grantAdult();const p=h.page('evidence'),unit=h.api.catalog.units[0];p.onLoad({unit:unit.id});
 assert.equal(p.data.accessReady,false);assert.doesNotMatch(await visibleText('evidence',p),/背后的原理|例题与答案/);
 h.faults.read=true;const writes=h.writes();p.onShow();p.toggleAnswer(evidenceEvent(p,{unit:unit.id}));
 assert.equal(p.data.storageUnavailable,true);assert.equal(p.data.units[0].answerExpanded,false);assert.equal(h.writes(),writes);
 assert.match(await visibleText('evidence',p),/暂时无法读取|重试读取/);assert.doesNotMatch(await visibleText('evidence',p),/背后的原理|依据来自哪里/);
 p.back();assert.equal(h.navigation.length,1);h.faults.read=false;p.retryRead(evidenceEvent(p));assert.equal(p.data.accessReady,true);
 p.toggleAnswer(evidenceEvent(p,{unit:unit.id}));assert.equal(p.data.units[0].answerExpanded,true);assert.match(await visibleText('evidence',p),/例题与明确答案/);
});
test('依据页热故障收起可见资料但保留展开选择，恢复旧token不能展开或关闭内容',async()=>{
 const h=await harness();h.api.patchState({ready:true});h.api.grantAdult();const p=h.page('evidence'),unit=h.api.catalog.units[0];p.onLoad({unit:unit.id});p.onShow();
 const action=evidenceEvent(p,{unit:unit.id});p.toggleAnswer(action);const formal=plain(p.data.units),writes=h.writes();h.faults.read=true;p.toggleAnswer(action);
 assert.deepEqual(plain(p.data.units),formal);assert.equal(p.data.accessReady,false);assert.doesNotMatch(await visibleText('evidence',p),/例题与明确答案|背后的原理/);assert.equal(h.writes(),writes);
 h.faults.read=false;p.retryRead(evidenceEvent(p));p.toggleAnswer(action);assert.deepEqual(plain(p.data.units),formal);
 p.toggleAnswer(evidenceEvent(p,{unit:unit.id}));assert.equal(p.data.units[0].answerExpanded,false);
});
test('依据页隐藏后的重试和跨clear旧事件零写且不能重新激活资料，已知撤销仍走门禁',async()=>{
 const h=await harness();h.api.patchState({ready:true});h.api.grantAdult();const p=h.page('evidence'),unit=h.api.catalog.units[0];p.onLoad({unit:unit.id});p.onShow();
 h.faults.read=true;p.toggleAnswer(evidenceEvent(p,{unit:unit.id}));const retry=evidenceEvent(p);p.onHide();h.faults.read=false;const writes=h.writes();p.retryRead(retry);assert.equal(p._visible,false);assert.equal(p.data.accessReady,false);assert.equal(h.writes(),writes);
 p.onShow();const old=evidenceEvent(p,{unit:unit.id});h.api.clearFamily();h.api.patchState({ready:true});h.api.grantAdult();const newWrites=h.writes();p.toggleAnswer(old);assert.equal(h.writes(),newWrites);assert.equal(p.data.units[0].answerExpanded,false);
 p.onShow();h.api.revokeAdult();p.toggleAnswer(evidenceEvent(p,{unit:unit.id}));assert.equal(p.data.accessReady,false);assert.equal(p.data.units[0].answerExpanded,false);assert.ok(h.navigation.length>0);
});
