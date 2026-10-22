import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {build} from 'esbuild';
import {loadFamily} from '../scripts/family-content.mjs';
const bundled=await build({entryPoints:['miniprogram/src/lib/family.ts'],bundle:true,format:'cjs',platform:'browser',target:'es2018',write:false,define:{__FAMILY_REVIEWED__:'false'},plugins:[{name:'canonical-publication-in-memory',setup(b){b.onResolve({filter:/family-publication\.json$/},()=>({path:'publication',namespace:'canonical'}));b.onLoad({filter:/.*/,namespace:'canonical'},()=>({contents:JSON.stringify(loadFamily()),loader:'json'}));}}]});
function harness(){
 const saved=new Map(),notices=[];let readsFail=false,writesFail=false,writes=0,removeFail=false;let now=1792713600000;
 class Clock extends Date {constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}}
 const wx={env:{USER_DATA_PATH:'/mock'},getStorageSync:k=>{if(readsFail)throw Error('mock read unavailable');return structuredClone(saved.get(k));},setStorageSync:(k,v)=>{if(writesFail)throw Error('mock write unavailable');writes++;saved.set(k,structuredClone(v));},removeStorageSync:k=>{if(removeFail)throw Error('mock remove unavailable');saved.delete(k);},showToast:o=>notices.push(o),getFileSystemManager:()=>({accessSync(){throw Error('no mock avatar');}})};
 const module={exports:{}};vm.runInNewContext(bundled.outputFiles[0].text,{module,exports:module.exports,wx,Date:Clock,console});const api=module.exports;
 const initial=structuredClone({...api.readState(),large:true,limit:15,stickers:['garden'],stories:{preserved:{turn:3}},budget:{used:45000,active:null,restUntil:now+5000}});
 saved.set('family-play:v1',structuredClone(initial));
 return{api,initial,saved,notices,get writes(){return writes;},advance(ms){now+=ms;},failRead(v=true){readsFail=v;},failWrite(v=true){writesFail=v;},failRemove(v=true){removeFail=v;}};
}
test('读取故障不能用默认状态覆盖偏好、故事与真实休息快照',()=>{
 const h=harness();h.failRead();assert.equal(h.api.patchState({large:false}),false);
 assert.equal(h.writes,0);assert.deepEqual(h.saved.get('family-play:v1'),h.initial);
 h.failRead(false);assert.equal(h.api.patchState({large:false}),true);
 const after=h.saved.get('family-play:v1');assert.equal(after.large,false);assert.deepEqual(after.stories,h.initial.stories);assert.deepEqual(after.budget,h.initial.budget);
});
test('预算同步在读取失败且写入可用时不持久化默认预算',()=>{
 const h=harness();h.failRead();try{h.api.childBudget(false);}catch{}
 assert.equal(h.writes,0);assert.deepEqual(h.saved.get('family-play:v1'),h.initial);
 h.failRead(false);const budget=h.api.childBudget(false);assert.equal(budget.restUntil,h.initial.budget.restUntil);assert.equal(budget.used,h.initial.budget.used);assert.equal(h.saved.get('family-play:v1').large,true);
});
test('花园保存读取失败时不覆盖已存快照，读写恢复后仍保留原记录',()=>{
 const h=harness();h.failRead();h.failWrite();assert.equal(h.api.saveGarden(Array(9).fill(null)),false);
 h.failWrite(false);assert.equal(h.api.saveGarden(Array(9).fill(null)),false);
 assert.equal(h.writes,0);assert.deepEqual(h.saved.get('family-play:v1'),h.initial);
 h.failRead(false);assert.deepEqual(JSON.parse(JSON.stringify(h.api.readState().stories)),h.initial.stories);
});

test('读取失败只结算此前有效活动，不累计pending间隔或重复hide',()=>{
 const h=harness();h.saved.set('family-play:v1',{...h.initial,budget:{used:0,active:null,restUntil:0}});
 assert.equal(h.api.readFamilySnapshot(true).ok,true);h.advance(3000);h.failRead();
 assert.equal(h.api.readFamilySnapshot(true).ok,false);assert.equal(h.api.childBudget(false),null);
 h.advance(10000);assert.equal(h.api.childBudget(false),null);h.failRead(false);
 const recovered=h.api.readFamilySnapshot(false);assert.equal(recovered.ok,true);assert.equal(recovered.budget.used,3000);assert.equal(recovered.budget.active,null);
 h.api.readFamilySnapshot(true);h.advance(2000);assert.equal(h.api.childBudget(false).used,5000);assert.equal(h.api.childBudget(false).used,5000);
});
test('双故障恢复保留未来休息，返回对象不能污染可信缓存',()=>{
 const h=harness();const first=h.api.readFamilySnapshot(false);assert.equal(first.ok,true);first.budget.used=999999;first.state.budget.restUntil=0;
 h.failRead();h.failWrite();assert.equal(h.api.childBudget(true),null);h.advance(1000);h.failRead(false);
 const unsaved=h.api.readFamilySnapshot(false);assert.equal(unsaved.ok,true);assert.equal(unsaved.persisted,false);assert.equal(unsaved.budget.restUntil,h.initial.budget.restUntil);
 h.failWrite(false);const recovered=h.api.readFamilySnapshot(false);assert.equal(recovered.persisted,true);assert.equal(recovered.budget.restUntil,h.initial.budget.restUntil);assert.equal(h.saved.get('family-play:v1').large,true);
});
test('无数据与无效记录区分，已有记录异常缺失不能被创建默认档覆盖',()=>{
 for(const raw of [undefined,null,'']){const h=harness();h.saved.set('family-play:v1',raw);const r=h.api.readStateChecked();assert.equal(r.ok,true);assert.equal(r.source,'missing');}
 for(const raw of [false,0,[], 'bad']){const h=harness();h.saved.set('family-play:v1',raw);assert.equal(h.api.readStateChecked().ok,false);assert.equal(h.api.patchState({large:true}),false);assert.equal(h.writes,0);}
 const h=harness();assert.equal(h.api.readStateChecked().ok,true);h.saved.delete('family-play:v1');assert.equal(h.api.readStateChecked().reason,'conflict');assert.equal(h.api.patchState({large:true}),false);assert.equal(h.writes,0);
});
test('事务在成功读取后才派生集合，读取恢复不会重放失败补丁',()=>{
 const h=harness();let calls=0;const add=state=>{calls++;return{stories:{...state.stories,added:{turn:1}}};};
 h.failRead();assert.equal(h.api.patchState(add),false);assert.equal(calls,0);h.failRead(false);assert.equal(h.api.patchState(add),true);assert.equal(calls,1);
 assert.deepEqual(h.saved.get('family-play:v1').stories,{preserved:{turn:3},added:{turn:1}});
});
test('故障预算与底层新预算冲突时拒绝覆盖和玩法',()=>{
 const h=harness();h.saved.set('family-play:v1',{...h.initial,budget:{used:0,active:null,restUntil:0}});h.api.childBudget(true);h.advance(1000);h.failRead();h.api.childBudget(true);h.failRead(false);
 const changed={...h.saved.get('family-play:v1'),budget:{used:2000,active:null,restUntil:1792713610000}};h.saved.set('family-play:v1',changed);const before=h.writes;
 assert.equal(h.api.readFamilySnapshot(true).reason,'conflict');assert.equal(h.api.patchState({large:false}),false);assert.equal(h.writes,before);assert.deepEqual(h.saved.get('family-play:v1'),changed);
});
test('授权撤销在写失败时仍立即生效，读取未知也不新建准备许可',()=>{
 const h=harness();assert.equal(h.api.grantAdult(),true);assert.equal(h.api.adultAccess(),true);h.failWrite();assert.equal(h.api.revokeAdult(),false);assert.equal(h.api.adultAccess(),false);
 h.failWrite(false);assert.equal(h.api.adultAccess(),false);assert.equal(h.api.grantAdult(),true);assert.equal(h.api.adultAccess(),true);
 const epoch=h.api.familyClearEpoch();h.failRead();assert.equal(h.api.preparePacking(epoch),false);assert.equal(h.api.packingPrepared(),false);h.failRead(false);assert.equal(h.api.preparePacking(epoch),true);h.failRead();assert.equal(h.api.preparePacking(epoch),false);assert.equal(h.api.packingPrepared(),true);
});

test('clear失败保留旧epoch可信缓存，成功才清全部状态并拒绝旧事件',()=>{
 const h=harness();const e=h.api.familyClearEpoch();h.api.preparePacking(e);h.api.readFamilySnapshot(false);h.failRead();h.api.childBudget(false);h.failRead(false);
 h.failRemove();assert.equal(h.api.clearFamily(),false);assert.equal(h.api.familyClearEpoch(),e);assert.equal(h.api.packingPrepared(),true);assert.equal(h.api.readFamilySnapshot(false).budget.restUntil,h.initial.budget.restUntil);
 h.failRemove(false);assert.equal(h.api.clearFamily(),true);assert.equal(h.saved.has('family-play:v1'),false);assert.equal(h.api.packingPrepared(),false);h.failRead();assert.equal(h.api.readState().large,false);assert.equal(h.api.readStateChecked().ok,false);h.failRead(false);
 assert.equal(h.api.readStateChecked().source,'missing');assert.equal(h.api.preparePacking(e),false);assert.equal(h.api.setTheatreTrial(true,e),false);assert.equal(h.saved.has('family-play:v1'),false);
});
test('已获贴纸幂等成功无写入，读取未知仍不能确认奖励成功',()=>{
 const h=harness();assert.equal(h.api.addSticker('garden'),true);assert.equal(h.writes,0);h.failRead();assert.equal(h.api.addSticker('garden'),false);assert.equal(h.writes,0);
});
test('试验启停只派生一次可信读取，失败事件不重放且完整性缺失保留',()=>{
 const h=harness(),e=h.api.familyClearEpoch();assert.equal(h.api.toggleTheatreTrial(e),true);assert.equal(h.api.readTheatreTrial().enabled,true);
 h.failRead();assert.equal(h.api.theatreTrialEvent({type:'roundStart',round:1,date:'2026-10-23'},e),false);const writes=h.writes;h.failRead(false);assert.equal(h.api.patchState({large:false}),true);assert.equal(h.writes,writes+1);
 const trial=h.api.readTheatreTrial();assert.equal(trial.started,0);assert.equal(trial.status,'missing');assert.equal(trial.enabled,false);assert.equal(h.api.toggleTheatreTrial(e),true);assert.equal(h.api.readTheatreTrial().enabled,true);assert.equal(h.api.readTheatreTrial().started,0);assert.equal(h.api.toggleTheatreTrial(e),true);assert.equal(h.api.readTheatreTrial().enabled,false);
 const cold=harness();cold.saved.delete('family-play:v1');assert.equal(cold.api.theatreTrialEvent({type:'observe',date:'2026-10-23'},cold.api.familyClearEpoch()),true);assert.equal(cold.writes,0);
});

test('偏好限额成功保存后首次读取故障按最新可信限额结算',()=>{
 const h=harness();h.saved.set('family-play:v1',{...h.initial,limit:15,budget:{used:299000,active:null,restUntil:0}});h.api.childBudget(true);assert.equal(h.api.patchState({limit:5}),true);h.advance(2000);h.failRead();assert.equal(h.api.childBudget(true),null);h.failRead(false);
 const r=h.api.readFamilySnapshot(false);assert.equal(r.ok,true);assert.equal(r.budget.used,300000);assert.equal(r.budget.active,null);assert.ok(r.budget.restUntil>0);const until=r.budget.restUntil;h.advance(1000);assert.equal(h.api.childBudget(false).restUntil,until);
});
