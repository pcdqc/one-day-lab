import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { resolve } from 'node:path';

// Real page and shared runtime, one in-memory bundle. Fixtures live only in
// this VM Map; no device storage, account, configuration or real budget access.
const names = ['kids','team','cafe','snack-shop'];
const key = 'family-play:v1';
const bundles = new Map(await Promise.all(names.map(async name => {
  const output = await build({ stdin: { contents: `import * as family from './miniprogram/src/lib/family.ts'; import './miniprogram/src/pages/family-${name}/family-${name}.ts'; export { family };`, resolveDir: resolve('.') }, bundle:true, write:false, platform:'browser', format:'cjs', define:{__FAMILY_REVIEWED__:'false'} });
  return [name,output.outputFiles[0].text];
})));
const plain = value => JSON.parse(JSON.stringify(value));
function harness(name, fixture = {}) {
  const storage = new Map([[key,{ playReady:true, soundEnabled:false, limit:5, large:true, stickers:['train'], stories:{ synthetic:{ kept:true } }, budget:{used:0,active:null,restUntil:0}, ...fixture }]]);
  let definition, now=1000, next=0, reads=0,writes=0;
  const fault = { read:false, write:false, failAt:0 }, routes=[], timers=new Map(), rendered=[], audio=[];
  const flush = () => { while(rendered.length) rendered.shift()(); };
  const wx = {
    env:{USER_DATA_PATH:'/synthetic'},getFileSystemManager:()=>({accessSync(){throw Error('No synthetic avatar');}}),
    getStorageSync(k){reads++;if(fault.read||reads===fault.failAt)throw Error('Synthetic read failure');return structuredClone(storage.get(k));},
    setStorageSync(k,v){if(fault.write)throw Error('Synthetic write failure');writes++;storage.set(k,structuredClone(v));},removeStorageSync:k=>storage.delete(k),
    showToast(){},pageScrollTo(){},navigateTo:o=>routes.push(o),navigateBack:o=>routes.push(o),reLaunch:o=>routes.push(o),
    onAudioInterruptionBegin(){},offAudioInterruptionBegin(){},setInnerAudioOption(){},
    createInnerAudioContext(){const a={src:'',play(){},stop(){a.stops++;},destroy(){},onError(){},stops:0};audio.push(a);return a;},
  };
  class Clock extends Date { constructor(...a){super(...(a.length?a:[now]));} static now(){return now;} }
  const module={exports:{}};
  vm.runInNewContext(bundles.get(name),{module,exports:module.exports,Page:p=>{definition=p;},wx,Date:Clock,console,
    setInterval:f=>{timers.set(++next,f);return next;},clearInterval:id=>timers.delete(id),setTimeout:f=>{timers.set(++next,f);return next;},clearTimeout:id=>timers.delete(id)});
  const p={...definition,data:structuredClone(definition.data)};
  p.setData=(patch,done)=>{Object.assign(p.data,patch);if(done)rendered.push(done);};
  p.onLoad({});
  const event=(data={})=>({currentTarget:{dataset:{storageToken:p.data.storageToken,taskToken:p.data.taskToken,taskIndex:p.data.index,taskId:p.data.task?.id,cafeToken:p.data.cafeToken,snackToken:p.data.snackToken,gardenToken:p.data.gardenToken,...data}}});
  function enter() {
    p.onShow();flush();
    if(name==='kids')p.begin('train',1,123);
    if(name==='team'){p.selectMission(p.data.missions[0].id);p.start();}
    if(name==='cafe')p.cafeAction(event({action:'begin'}));
    flush();
  }
  const formal=()=>plain(name==='kids'?{task:p.data.task,tasks:p.data.tasks,index:p.data.index,garden:p.data.gardenLayout,maker:p.data.makerPattern}:name==='team'?{mission:p.data.mission,task:p.data.task,index:p.data.index,motionMoves:p.data.motion.slots,plates:p.data.plates}:name==='cafe'?p.data.cafe:p.data.shop);
  return {p,storage,fault,routes,timers,audio,flush,event,enter,formal,api:module.exports.family,advance:ms=>{now+=ms;},failAfter:n=>{fault.failAt=reads+n;},get writes(){return writes;},get now(){return now;}};
}
for(const name of names) {
  test(`${name} 首次读取未知不导航、不写默认记录，重试只依真实准备和休息`,()=>{
    const h=harness(name,{budget:{used:300000,active:null,restUntil:61000}}), original=structuredClone(h.storage.get(key));
    h.fault.read=true;h.p.onShow();h.flush();
    assert.equal(h.p.data.storageUnavailable,true);assert.equal(h.p._visible,false);assert.equal(h.routes.length,0);assert.equal(h.writes,0);assert.deepEqual(h.storage.get(key),original);
    assert.equal(h.timers.size,0);h.fault.read=false;h.p.retryStorage(h.event());h.flush();
    assert.equal(h.p.data.storageUnavailable,false);assert.equal(h.routes.length,0);
    assert.equal(name==='team'?h.p.data.rest:h.p.data.view==='rest',true);
    assert.equal(h.storage.get(key).budget.restUntil,61000);
    h.p.onHide();
  });
  test(`${name} 已玩进度遇读失败暂停，迟到回调不能操作；恢复保正式进度且不补计故障间隔`,()=>{
    const h=harness(name);h.enter();const formal=h.formal(), oldCallbacks=[...h.timers.values()];
    const beforeWrites=h.writes;h.advance(2000);h.fault.read=true;h.p.clock();h.flush();
    assert.equal(h.p.data.storageUnavailable,true);assert.equal(h.p._visible,false);assert.equal(h.timers.size,0);assert.deepEqual(h.formal(),formal);
    oldCallbacks.forEach(f=>f());h.flush();assert.deepEqual(h.formal(),formal);assert.equal(h.writes,beforeWrites);assert.equal(h.routes.length,0);
    h.advance(10000);h.fault.read=false;h.p.retryStorage(h.event());h.flush();
    assert.equal(h.p.data.storageUnavailable,false);assert.deepEqual(h.formal(),formal);assert.equal(h.storage.get(key).stories.synthetic.kept,true);assert.equal(h.storage.get(key).large,true);
    assert.equal(h.storage.get(key).budget.used,2000);h.p.onHide();
  });
  test(`${name} 同次动作后续读取失败也拒绝变更，已知未准备才沿用门禁导航`,()=>{
    const h=harness(name);h.enter();
    if(name==='kids'){h.p.menu();h.flush();}
    const formal=h.formal();h.failAfter(2);
    if(name==='kids')h.p.gardenAction(h.event({action:'open'}));
    if(name==='team')h.p.choose(h.event({index:h.p.data.task.answer}));
    if(name==='cafe')h.p.cafeAction(h.event({action:'select',guest:'rabbit'}));
    if(name==='snack-shop')h.p.snackAction(h.event({action:'add',food:'apple'}));
    h.flush();assert.equal(h.p.data.storageUnavailable,true);assert.deepEqual(h.formal(),formal);assert.equal(h.routes.length,0);
    const clean=harness(name,{playReady:false});clean.p.onShow();clean.flush();assert.equal(clean.p.data.storageUnavailable,false);assert.equal(clean.routes.length,1);assert.match(clean.routes[0].url,/prepare=1/);
    h.p.onHide();
  });
  test(`${name} 页面隐藏结算可忽略null，真实清除后的重试不会复活旧会话`,()=>{
    const h=harness(name);h.enter();const old=h.formal();h.fault.read=true;assert.doesNotThrow(()=>h.p.onHide());h.flush();assert.deepEqual(h.formal(),old);
    h.fault.read=false;assert.equal(h.api.clearFamily(),true);h.p.onShow();h.flush();assert.equal(h.routes.length,1);assert.match(h.routes[0].url,/prepare=1/);assert.equal(h.p.data.storageUnavailable,false);
  });
  test(`${name} 读取失败视图只有明确重试入口，正常控件处于互斥分支`,()=>{
    const xml=readFileSync(`miniprogram/src/pages/family-${name}/family-${name}.wxml`,'utf8');
    assert.match(xml,/^<view wx:if="{{storageUnavailable}}"/);if(name==='cafe') { assert.match(xml,/data-action="retry-storage" data-cafe-token="{{cafeToken}}" catchtap="cafeAction"/); }
    else assert.match(xml,/bindtap="retryStorage"/);assert.match(xml,/<block wx:else>/);assert.match(xml,/游戏已暂停/);
  });
}
for(const name of names) {
  test(`${name} 无效顶层记录也是未知，不写回或清空当前正式作品`,()=>{
    const h=harness(name);h.enter();const formal=h.formal();h.storage.set(key,false);const writes=h.writes;
    h.p.clock();h.flush();assert.equal(h.p.data.storageUnavailable,true);assert.deepEqual(h.formal(),formal);assert.equal(h.writes,writes);assert.equal(h.storage.get(key),false);assert.equal(h.routes.length,0);
  });
  test(`${name} 故障检测恰好耗尽真实预算，恢复不延长既定休息`,()=>{
    const h=harness(name,{budget:{used:299000,active:null,restUntil:0}});h.enter();h.advance(2000);h.fault.read=true;h.p.clock();h.flush();
    assert.equal(h.p.data.storageUnavailable,true);h.advance(10000);h.fault.read=false;h.p.retryStorage(h.event());h.flush();
    assert.equal(name==='team'?h.p.data.rest:h.p.data.view==='rest',true);
    const until=h.storage.get(key).budget.restUntil;assert.equal(until,603000);h.p.clock();assert.equal(h.storage.get(key).budget.restUntil,until);h.p.onHide();
  });
}
test('儿童奖励写失败保留未保存反馈，只在明确重试后进入已保存完成页',()=>{
  const h=harness('kids',{stickers:[]});h.enter();h.p.setData({tasks:[],index:0});h.fault.write=true;h.p.task();h.flush();
  assert.equal(h.p.data.rewardPending,true);assert.notEqual(h.p.data.view,'done');assert.match(h.p.data.feedback,/未保存/);
  h.fault.write=false;h.p.retryReward();h.flush();assert.equal(h.p.data.rewardPending,false);assert.equal(h.p.data.view,'done');assert.equal(h.storage.get(key).stickers.filter(x=>x==='train').length,1);
});
test('合作奖励写失败仍可在菜单明确重试，切新活动和清除均使旧奖励入口失效',()=>{
  const h=harness('team',{stickers:[]});h.enter();h.p.setData({rewardPending:true});h.fault.write=true;h.p.retryReward();
  assert.equal(h.p.data.rewardPending,true);assert.match(h.p.data.feedback,/未保存/);
  h.fault.write=false;h.p.menu();h.flush();h.p.retryReward();h.flush();assert.equal(h.p.data.view,'done');assert.equal(h.p.data.rewardPending,false);assert.deepEqual(h.storage.get(key).stickers,['team']);
  h.p.setData({rewardPending:true});h.p.selectMission('motion');h.flush();assert.equal(h.p.data.rewardPending,false);
  h.p.setData({rewardPending:true});h.api.clearFamily();h.p.clock();h.flush();assert.equal(h.p.data.rewardPending,false);
});
for(const name of names) {
  test(`${name} 首次权限预读成功但完整snapshot读取失败，不拼接许可或默认预算`,()=>{
    const h=harness(name);h.failAfter(3);h.p.onShow();h.flush();
    assert.equal(h.p.data.storageUnavailable,true);assert.equal(h.p._visible,false);assert.equal(h.routes.length,0);assert.equal(h.writes,0);
    assert.deepEqual(h.storage.get(key).budget,{used:0,active:null,restUntil:0});
  });
  test(`${name} 已知撤销playReady只停旧会话，零预算写入且旧timer不导航`,()=>{
    const h=harness(name);h.enter();const callbacks=[...h.timers.values()];
    const revoked={...h.storage.get(key),playReady:false};h.storage.set(key,structuredClone(revoked));const writes=h.writes;
    h.p.clock();callbacks.forEach(f=>f());h.flush();assert.equal(h.writes,writes);assert.deepEqual(h.storage.get(key),revoked);assert.equal(h.routes.length,0);assert.equal(h.p._visible,false);
  });
}
test('小店读取重试只接受pending当前身份，失败重试/恢复/后台后旧点击都无效',()=>{
  const h=harness('cafe');h.enter();const formal=h.formal(),oldToken=h.p.data.cafeToken;
  h.fault.read=true;h.p.clock();h.flush();const token=h.p.data.cafeToken;
  assert.notEqual(token,oldToken);const writes=h.writes;
  h.p.cafeAction(h.event({action:'retry-storage',cafeToken:oldToken}));assert.equal(h.p.data.cafeToken,token);assert.equal(h.writes,writes);
  h.p.cafeAction(h.event({action:'retry-storage',cafeToken:token}));h.flush();assert.equal(h.p.data.storageUnavailable,true);assert.deepEqual(h.formal(),formal);
  const current=h.event({action:'retry-storage'});h.fault.read=false;h.p.cafeAction(current);h.flush();assert.equal(h.p.data.storageUnavailable,false);assert.deepEqual(h.formal(),formal);
  h.p.cafeAction(current);assert.equal(h.p.data.storageUnavailable,false);
  h.fault.read=true;h.p.clock();const hidden=h.event({action:'retry-storage'});h.p.onHide();h.fault.read=false;const stoppedWrites=h.writes;h.p.cafeAction(hidden);h.flush();assert.equal(h.p._visible,false);assert.equal(h.writes,stoppedWrites);
});
test('点心移动及迟到测量只checked读取，零预算写；读失败取消手势保成品，旧move不能复活',()=>{
  const h=harness('snack-shop');h.enter();
  for(const data of [{action:'add',food:'apple'},{action:'make',method:'mash'},{action:'press',index:0,food:'apple'},{action:'serve'}]) {h.p.snackAction(h.event(data));h.flush();}
  assert.equal(h.p.data.shop.phase,'served');const shop=h.formal();
  const gesture={kind:'mash',loaded:false,token:h.p.data.snackToken,show:h.p._showRun,clear:h.p._clearEpoch,finger:{id:1,x:0,y:0},latest:{id:1,x:0,y:0},origin:{x:0,y:0},moved:false,geometry:null};
  h.p._drag=gesture;const move={...h.event(),touches:[{identifier:1,clientX:20,clientY:30}]};const writes=h.writes,budget=structuredClone(h.storage.get(key).budget);
  h.advance(5);h.p.dragMove(move);assert.deepEqual(plain(gesture.latest),{id:1,x:20,y:30});assert.equal(h.writes,writes);assert.deepEqual(h.storage.get(key).budget,budget);assert.equal(h.p.dragCurrent(gesture),true);assert.equal(h.writes,writes);
  h.fault.read=true;h.p.dragMove(move);h.flush();assert.equal(h.p.data.storageUnavailable,true);assert.equal(h.p._drag,null);assert.deepEqual(h.formal(),shop);assert.equal(h.writes,writes);
  h.fault.read=false;h.p.retryStorage(h.event());h.flush();const recovered=h.writes;h.p.dragMove(move);assert.equal(h.p._drag,null);assert.equal(h.writes,recovered);assert.deepEqual(h.formal(),shop);
});
test('点心未来或旧声音身份在任何可信读取和预算写前拒绝，当前身份读失败才暂停',()=>{
  const h=harness('snack-shop');h.enter();const token=h.p.data.snackToken,writes=h.writes;
  h.advance(25);h.p.soundAction(h.event({snackToken:token+1,enabled:'off'}));assert.equal(h.writes,writes);assert.equal(h.p.data.storageUnavailable,false);
  h.fault.read=true;h.p.soundAction(h.event({snackToken:token-1,enabled:'off'}));assert.equal(h.p.data.storageUnavailable,false);assert.equal(h.writes,writes);
  h.p.soundAction(h.event({snackToken:token,enabled:'off'}));assert.equal(h.p.data.storageUnavailable,true);assert.equal(h.writes,writes);
});
for(const name of names) {
  test(`${name} 读取故障暂停与真正hide分开，隐藏后的排队重试不写或抢预算`,()=>{
    const h=harness(name);h.enter();const formal=h.formal();h.fault.read=true;h.p.clock();h.flush();
    assert.equal(h.p._shown,true);assert.equal(h.p._visible,false);const queued=h.event({action:'retry-storage'});
    h.p.onHide();assert.equal(h.p._shown,false);h.fault.read=false;h.api.readFamilySnapshot(true);h.advance(1000);
    const budget=structuredClone(h.storage.get(key).budget),writes=h.writes;
    h.p.retryStorage(queued);if(name==='cafe')h.p.cafeAction(queued);h.p.retryStorage(h.event());h.p.resumeStorage();h.flush();
    assert.equal(h.p._visible,false);assert.equal(h.p._shown,false);assert.equal(h.timers.size,0);assert.equal(h.writes,writes);assert.deepEqual(h.storage.get(key).budget,budget);assert.deepEqual(h.formal(),formal);
  });
  test(`${name} 同页旧retry身份和跨clear旧epoch在snapshot前拒绝，当前可见pending仍能恢复`,()=>{
    const h=harness(name);h.enter();h.fault.read=true;h.p.clock();const old=h.event();h.fault.read=false;h.p.retryStorage(h.event());h.flush();assert.equal(h.p.data.storageUnavailable,false);
    h.fault.read=true;h.p.clock();const pending=h.event(),writes=h.writes;h.fault.read=false;h.p.retryStorage(old);assert.equal(h.writes,writes);assert.equal(h.p.data.storageUnavailable,true);
    h.api.clearFamily();h.api.patchState({playReady:true});h.api.readFamilySnapshot(true);const owned=structuredClone(h.storage.get(key).budget),count=h.writes;
    h.advance(1000);h.p.retryStorage(pending);h.p.retryStorage(h.event());h.p.resumeStorage();h.flush();assert.equal(h.writes,count);assert.deepEqual(h.storage.get(key).budget,owned);assert.equal(h.p._visible,false);assert.equal(h.timers.size,0);
    h.p.onShow();h.flush();assert.equal(h.p._shown,true);assert.equal(h.p.data.storageUnavailable,false);assert.equal(h.p._visible,true);h.p.onHide();
  });
  test(`${name} 旧Page真正hide不结算清除后新owner，当前正式hide仍结算最后活动`,()=>{
    const h=harness(name);h.enter();h.api.clearFamily();h.api.patchState({playReady:true});h.api.readFamilySnapshot(true);h.advance(1000);
    const budget=structuredClone(h.storage.get(key).budget),writes=h.writes;h.p.onHide();h.flush();assert.equal(h.writes,writes);assert.deepEqual(h.storage.get(key).budget,budget);
    const live=harness(name);live.enter();live.advance(2000);live.p.onHide();assert.equal(live.storage.get(key).budget.used,2000);assert.equal(live.storage.get(key).budget.active,null);
  });
}
for(const name of names)test(`${name} 同epoch真正隐藏后的旧权限回调不暂停另一前台owner`,()=>{
  const h=harness(name);h.enter();h.p.onHide();const formal=h.formal();h.api.readFamilySnapshot(true);h.advance(1000);
  const budget=structuredClone(h.storage.get(key).budget),writes=h.writes;
  if(h.p.validSession)assert.equal(h.p.validSession(),false);h.p.clock();h.p.resumeStorage();
  if(name==='snack-shop')assert.equal(h.p.soundCurrent(h.p._soundActive,h.p._showRun,h.p._clearEpoch),false);
  h.flush();assert.equal(h.writes,writes);assert.deepEqual(h.storage.get(key).budget,budget);assert.deepEqual(h.formal(),formal);assert.equal(h.p._shown,false);assert.equal(h.p._visible,false);assert.equal(h.timers.size,0);
});
test('团队当前退出内部pause后仍复核许可并导航一次，真正hide后的旧退出零写',()=>{
 const h=harness('team');h.enter();h.advance(1000);h.p.home();h.flush();assert.equal(h.routes.length,1);assert.equal(h.storage.get(key).budget.active,null);assert.equal(h.storage.get(key).budget.used,1000);assert.equal(h.p._visible,false);
 h.p.onHide();h.api.readFamilySnapshot(true);h.advance(1000);const budget=structuredClone(h.storage.get(key).budget),writes=h.writes;h.p.home();h.flush();assert.equal(h.routes.length,1);assert.equal(h.writes,writes);assert.deepEqual(h.storage.get(key).budget,budget);
});
