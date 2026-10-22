import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),key='family-play:v1';
const bundle=await build({stdin:{contents:`import * as api from './miniprogram/src/lib/family.ts';import './miniprogram/src/pages/family-home/family-home.ts';import './miniprogram/src/pages/family-mine/family-mine.ts';import './miniprogram/src/pages/family-adult/family-adult.ts';export {api};`,resolveDir:root},bundle:true,format:'cjs',platform:'browser',write:false,define:{__FAMILY_REVIEWED__:'false'}});
function harness(){
 const storage=new Map(),faults={read:false,remove:false},definitions=[],navigation=[],callbacks=[],modals=[];let reads=0,writes=0,time=Date.UTC(2026,9,23,1);
 class ClockDate extends Date{constructor(...a){super(...(a.length?a:[time]));}static now(){return time;}}
 const wx={env:{USER_DATA_PATH:'/synthetic'},getFileSystemManager:()=>({accessSync(){throw Error('No synthetic avatar');}}),canIUse:()=>false,
 getStorageSync(k){if(k===key){reads++;if(faults.read)throw Error('Synthetic read failure');}return structuredClone(storage.get(k));},setStorageSync(k,v){writes++;storage.set(k,structuredClone(v));},removeStorageSync:k=>{if(faults.remove)throw Error('Synthetic clear failure');storage.delete(k);},
 navigateTo:o=>navigation.push(o),navigateBack:o=>navigation.push(o),reLaunch:o=>navigation.push(o),showToast(){},showModal:o=>modals.push(o),pageScrollTo(){}};
 const mod={exports:{}};vm.runInNewContext(bundle.outputFiles[0].text,{wx,module:mod,exports:mod.exports,Page:d=>definitions.push(d),Date:ClockDate,console});const api=mod.exports.api;
 function page(name){const d=definitions[['home','mine','adult'].indexOf(name)],p={...d,data:structuredClone(d.data)};p.setData=(patch,cb)=>{Object.assign(p.data,patch);if(cb)callbacks.push(cb);};p.onLoad?.({});return p;}
 function queuedRetry(name,p){const xml=readFileSync(`${root}miniprogram/src/pages/family-${name}/family-${name}.wxml`,'utf8');const tag=[...xml.matchAll(/<button\b[^>]*>/g)].map(m=>m[0]).find(s=>/bindtap="retry(?:Storage|Read)"/.test(s));assert.ok(tag);const handler=tag.match(/bindtap="([^"]+)"/)[1];const dataset={};for(const [,k,v]of tag.matchAll(/data-([\w-]+)="{{(\w+)}}"/g))dataset[k.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=p.data[v];return()=>p[handler]({currentTarget:{dataset}});}
 return {api,page,queuedRetry,storage,faults,navigation,modals,advance:n=>{time+=n;},flush:()=>{while(callbacks.length)callbacks.shift()();},get reads(){return reads;},get writes(){return writes;}};
}
const plain=x=>JSON.parse(JSON.stringify(x));
function prepare(h,name){h.api.patchState({ready:true,playReady:true});if(name==='adult')h.api.grantAdult();if(name==='mine')h.api.setTheatreTrial(true,h.api.familyClearEpoch());const p=h.page(name);p.onShow();if(name==='home')p.setData({activity:'motion'});return p;}
for(const name of ['home','mine','adult'])test(`${name} 实际pending按钮在真正hide后迟到重试零读取零写且不激活`,()=>{
 const h=harness(),p=prepare(h,name);h.faults.read=true;p.retryStorage();assert.equal(p.data.storageUnavailable,true);const retry=h.queuedRetry(name,p);p.onHide();h.faults.read=false;h.advance(name==='mine'?86400000:1000);h.api.readFamilySnapshot(true);
 const reads=h.reads,writes=h.writes,state=plain(h.storage.get(key));retry();h.flush();assert.equal(h.reads,reads,'隐藏后的外部重试不读取');assert.equal(h.writes,writes,'隐藏后的外部重试不写入');assert.deepEqual(plain(h.storage.get(key)),state);if(name==='adult'){assert.equal(p.storyVisible,false);assert.equal(p.contrastVisible,false);}
});
for(const name of ['home','mine','adult']){
 test(`${name} 当前可见pending可恢复，同页新pending拒绝旧按钮且零读零写`,()=>{
  const h=harness(),p=prepare(h,name);h.faults.read=true;p.retryStorage();const old=h.queuedRetry(name,p);h.faults.read=false;old();assert.equal(p.data.storageUnavailable,false);assert.equal(p._readShown,true);
  h.faults.read=true;p.retryStorage();const current=h.queuedRetry(name,p),reads=h.reads,writes=h.writes;h.faults.read=false;old();assert.equal(h.reads,reads);assert.equal(h.writes,writes);assert.equal(p.data.storageUnavailable,true);current();assert.equal(p.data.storageUnavailable,false);
 });
 for(const boundary of ['unload','clear'])test(`${name} ${boundary}先拒旧pending按钮，不读新owner、不改预算或统计`,()=>{
  const h=harness(),p=prepare(h,name);h.faults.read=true;p.retryStorage();const retry=h.queuedRetry(name,p);h.faults.read=false;
  if(boundary==='unload')p.onUnload();else h.api.clearFamily();
  h.api.patchState({ready:true,playReady:true});h.api.grantAdult();h.api.readFamilySnapshot(true);h.advance(1000);
  const state=plain(h.storage.get(key)),reads=h.reads,writes=h.writes;retry();h.flush();assert.equal(h.reads,reads);assert.equal(h.writes,writes);assert.deepEqual(plain(h.storage.get(key)),state);
  if(name==='adult'){assert.equal(p.storyVisible,false);assert.equal(p.contrastVisible,false);}
 });
 test(`${name} 真正重新show后旧pending身份不匹配当前新pending`,()=>{
  const h=harness(),p=prepare(h,name);h.faults.read=true;p.retryStorage();const old=h.queuedRetry(name,p);p.onHide();p.onShow();const current=h.queuedRetry(name,p);h.faults.read=false;const reads=h.reads,writes=h.writes;old();assert.equal(h.reads,reads);assert.equal(h.writes,writes);current();assert.equal(p.data.storageUnavailable,false);
 });
}
test('成人Page真实可见性独立于故障关闭的故事/对照可见性，重试保留正式草稿',()=>{
 const h=harness(),story=h.api.catalog.stories[0];h.api.patchState({ready:true,age:story.age});h.api.grantAdult();const p=h.page('adult');p.onShow();p.openStory({currentTarget:{dataset:{id:story.id}}});const run=plain(p.data.run);
 h.faults.read=true;p.retryStorage();assert.equal(p.storyVisible,false);assert.equal(p.contrastVisible,false);assert.equal(p._readShown,true);const retry=h.queuedRetry('adult',p);h.faults.read=false;retry();assert.equal(p.storyVisible,true);assert.equal(p.contrastVisible,true);assert.deepEqual(plain(p.data.run),run);
});
test('首页当前pending重试和Aa内部刷新都不解除正在进行的导航锁',()=>{
 const h=harness(),p=prepare(h,'home');p.setData({activity:''});p.road();assert.equal(h.navigation.length,1);h.faults.read=true;p.retryStorage();const retry=h.queuedRetry('home',p);h.faults.read=false;retry();p.large();p.road();assert.equal(h.navigation.length,1);assert.equal(p._foxNavigating,true);
});
test('我的当前页面成功clear后同步当前epoch，紧接读取失败仍可重试且拒旧按钮',()=>{
 const h=harness(),p=prepare(h,'mine');h.faults.read=true;p.retryStorage();const beforeClear=h.queuedRetry('mine',p);h.faults.read=false;p.clear();h.faults.read=true;h.modals[0].success({confirm:true});
 assert.equal(p._readShown,true);assert.equal(p._readEpoch,h.api.familyClearEpoch());assert.equal(p.data.storageUnavailable,true);const current=h.queuedRetry('mine',p);
 h.faults.read=false;const reads=h.reads,writes=h.writes;beforeClear();assert.equal(h.reads,reads);assert.equal(h.writes,writes);current();assert.equal(p.data.storageUnavailable,false);assert.equal(h.storage.has(key),false);
 h.faults.read=true;p.retryStorage();const hidden=h.queuedRetry('mine',p);p.onHide();h.faults.read=false;const stoppedReads=h.reads,stoppedWrites=h.writes;hidden();assert.equal(h.reads,stoppedReads);assert.equal(h.writes,stoppedWrites);assert.equal(p._readShown,false);
});
test('我的失败clear保持epoch和当前重试身份；隐藏期间成功clear不伪造显示',()=>{
 const h=harness(),p=prepare(h,'mine');h.faults.read=true;p.retryStorage();const retry=h.queuedRetry('mine',p),epoch=p._readEpoch,token=p.data.readToken;h.faults.remove=true;p.clear();h.modals[0].success({confirm:true});
 assert.equal(h.api.familyClearEpoch(),epoch);assert.equal(p._readEpoch,epoch);assert.equal(p.data.readToken,token);assert.equal(p._readShown,true);h.faults.remove=false;h.faults.read=false;retry();assert.equal(p.data.storageUnavailable,false);
 h.faults.read=true;p.retryStorage();p.clear();p.onHide();const hiddenEpoch=p._readEpoch,readsBeforeClear=h.reads;h.modals[1].success({confirm:true});assert.equal(p._trialVisible,false);assert.equal(h.reads,readsBeforeClear,"隐藏clear不读取或刷新戏班");assert.equal(p._readShown,false);assert.equal(p._readEpoch,hiddenEpoch);const pending=h.queuedRetry('mine',p);h.faults.read=false;const reads=h.reads,writes=h.writes;pending();assert.equal(h.reads,reads);assert.equal(h.writes,writes);assert.equal(p._readShown,false);
});
