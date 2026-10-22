import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),key='family-play:v1';
const pages=[
 {name:'road',path:'road-delivery/play/play',prepare:'prepareRoad',action:{action:'rotate'}},
 {name:'fox',path:'paper-fox/play/play',prepare:'preparePaperFox',action:{action:'open-book'}},
 {name:'hide',path:'paper-fox/hide/hide',prepare:'preparePaperHide',action:{action:'book'}},
 {name:'theatre',path:'theatre/play/play',prepare:null,action:{action:'location',id:'bridge'}},
];
const bundles=new Map();
async function harness(spec){
 if(!bundles.has(spec.path))bundles.set(spec.path,build({stdin:{contents:`import * as api from './miniprogram/src/lib/family.ts';import './miniprogram/src/subpackages/${spec.path}.ts';export {api};`,resolveDir:root},bundle:true,format:'cjs',platform:'browser',write:false,define:{__FAMILY_REVIEWED__:'false'}}).then(r=>r.outputFiles[0].text));
 const storage=new Map(),faults={read:false,write:false,nth:0},timers=new Map(),callbacks=[],navigations=[];let page,reads=0,writes=0,time=1000,id=0;
 class ClockDate extends Date{static now(){return time;}}
 const wx={env:{USER_DATA_PATH:'/local'},getFileSystemManager:()=>({accessSync(){throw Error('Missing synthetic file');}}),
 getStorageSync(k){reads++;if(faults.read||reads===faults.nth)throw Error('Synthetic read');return structuredClone(storage.get(k));},setStorageSync(k,v){if(faults.write)throw Error('Synthetic write');writes++;storage.set(k,structuredClone(v));},removeStorageSync(k){storage.delete(k);},showToast(){},
 getSystemInfoSync:()=>({windowWidth:375,windowHeight:700,screenHeight:744,statusBarHeight:20,pixelRatio:1,safeArea:{bottom:744}}),
 createSelectorQuery(){const query={select(){return query;},fields(){return query;},boundingClientRect(cb){if(cb)callbacks.push(()=>cb(null));return query;},exec(cb){if(cb)callbacks.push(()=>cb([]));return query;}};return query;},reLaunch(x){navigations.push(x);}};
 const mod={exports:{}};vm.runInNewContext(await bundles.get(spec.path),{wx,module:mod,exports:mod.exports,Page:x=>{page=x;},Date:ClockDate,setInterval:fn=>{timers.set(++id,fn);return id;},clearInterval:id=>timers.delete(id),setTimeout:fn=>{timers.set(++id,fn);return id;},clearTimeout:id=>timers.delete(id),console});
 page.data=structuredClone(page.data);page.setData=function(data,cb){Object.assign(this.data,data);if(cb)callbacks.push(cb);};page.onLoad();
 const api=mod.exports.api,event=(data={})=>({currentTarget:{dataset:{token:page._session,...data}},touches:[],changedTouches:[]});
 return {page,api,storage,faults,event,navigations,callbacks,writes:()=>writes,resetReads:()=>{reads=0;},advance:n=>time+=n,
 prepare(){api.patchState({ready:true,playReady:true,theatreReady:true,large:true,limit:5});if(spec.prepare)assert.equal(api[spec.prepare](api.familyClearEpoch()),true);},
 show(){page.onShow();if(spec.name==='theatre'&&page.data.view==='cover')page.start(event({id:'first'}));},
 flush(){let count=0;while(callbacks.length&&count++<40)callbacks.shift()();assert.ok(count<40,'bounded callbacks');}};
}
for(const spec of pages){
 test(`${spec.name} 冷读取失败可见且可退出，不授予新会话或写默认记录`,async()=>{
  const h=await harness(spec);h.faults.read=true;h.page.onShow();assert.equal(h.page.data.view,'pending');assert.equal(h.page._game,null);assert.equal(h.writes(),0);
  h.page[spec.name==='theatre'?'start':'prepare'](h.event());assert.equal(h.page._game,null);assert.equal(h.writes(),0);
  h.page.home(h.event());assert.equal(h.navigations.length,1);
 });
 test(`${spec.name} 热故障停操作并保留正式状态，恢复可信偏好和准备状态`,async()=>{
  const h=await harness(spec);h.prepare();h.show();assert.equal(h.page.data.view,'play');assert.ok(h.page._game);
  const game=JSON.stringify(h.page._game),before=structuredClone(h.storage.get(key)),writes=h.writes(),old=h.event(spec.action);
  if(spec.name==='road')h.page._levels[6]={game:structuredClone(h.page._game),tried:true};
  const levels=spec.name==='road'?JSON.stringify(h.page._levels):null;
  h.faults.read=true;h.page.tick();assert.equal(h.page.data.view,'pending');assert.equal(JSON.stringify(h.page._game),game);assert.equal(h.writes(),writes);assert.deepEqual(h.storage.get(key),before);
  h.page.action(old);assert.equal(JSON.stringify(h.page._game),game);h.page.onShow();assert.equal(h.page.data.view,'pending');assert.equal(JSON.stringify(h.page._game),game);
  if(levels)assert.equal(JSON.stringify(h.page._levels),levels);
  h.advance(12000);h.page.onHide();assert.equal(h.writes(),writes);h.faults.read=false;h.show();h.flush();assert.equal(h.page.data.view,'play');assert.equal(h.page.data.large,true);assert.equal(JSON.stringify(h.page._game),game);
  assert.ok(h.storage.get(key).budget.used<12000,'unavailable interval is not added');
 });
 test(`${spec.name} 未知不伪装真实休息，重读保留原休息而不重置正式状态`,async()=>{
  const h=await harness(spec);h.prepare();const raw=h.storage.get(key);raw.budget={used:300000,active:null,restUntil:61000};h.storage.set(key,raw);h.page.onShow();assert.equal(h.page.data.view,'rest');
  const game=JSON.stringify(h.page._game);h.faults.read=true;h.page.tick();assert.equal(h.page.data.view,'pending');assert.equal(JSON.stringify(h.page._game),game);
  h.advance(5000);h.faults.read=false;h.page.retryRead(h.event());assert.equal(h.page.data.view,'rest');assert.equal(h.storage.get(key).budget.restUntil,61000);
 });
}
test('道路第二次权限读取失败不会提交编辑，保留所有关卡',async()=>{
 const h=await harness(pages[0]);h.prepare();h.show();h.page.data.selected='A';h.page.paint();const game=JSON.stringify(h.page._game);h.resetReads();h.faults.nth=2;h.page.action(h.event({action:'rotate'}));assert.equal(h.page.data.view,'pending');assert.equal(JSON.stringify(h.page._game),game);
});
test('清除epoch成功后，pending旧手势/异步回调不得复活正式状态',async()=>{
 for(const spec of pages){const h=await harness(spec);h.prepare();h.show();h.faults.read=true;h.page.tick();const old=h.event(spec.action);h.faults.read=false;assert.equal(h.api.clearFamily(),true);h.flush();h.page.action(old);h.page.onShow();assert.equal(h.page._game,null);assert.notEqual(h.page.data.view,'play');}
});
for(const spec of pages)test(`${spec.name} 准备helper的第二次真实读取失败显式pending且不授予许可`,async()=>{
 const h=await harness(spec);h.api.patchState({ready:true,playReady:true,large:true});h.page.onShow();assert.equal(h.page.data.view,spec.name==='theatre'?'cover':'prepare');
 h.resetReads();h.faults.nth=2;h.page[spec.name==='theatre'?'start':'prepare'](h.event());assert.equal(h.page.data.view,'pending');assert.equal(h.page._game,null);
 if(spec.prepare)assert.equal(h.api[spec.prepare.replace(/^prepare/,'').replace(/^./,c=>c.toLowerCase())+'Prepared'](),false);
 else assert.equal(h.storage.get(key).theatreReady,false);
});
for(const spec of [pages[0],pages[2]])test(`${spec.name} 晚Canvas测量重新遇读取故障时停止绑定且保留正式游戏`,async()=>{
 const h=await harness(spec);h.prepare();h.show();const game=JSON.stringify(h.page._game);h.faults.read=true;h.flush();assert.equal(h.page.data.view,'pending');assert.equal(h.page._canvas,null);assert.equal(JSON.stringify(h.page._game),game);
});
test('戏班读取未知保留已开启试验和轮次，写失败明确未保存且不恢复重放事件',async()=>{
 const h=await harness(pages[3]);h.prepare();assert.equal(h.api.setTheatreTrial(true,h.api.familyClearEpoch()),true);h.show();assert.equal(h.page._round,1);
 const game=JSON.stringify(h.page._game),round=h.page._round;h.faults.read=true;h.page.tick();assert.equal(h.page.data.view,'pending');assert.equal(h.page._round,round);assert.equal(JSON.stringify(h.page._game),game);
 h.faults.read=false;h.page.retryRead(h.event());assert.equal(h.page.data.view,'play');assert.equal(h.storage.get(key).theatreTrial.enabled,true);
 const failed=await harness(pages[3]);failed.prepare();assert.equal(failed.api.setTheatreTrial(true,failed.api.familyClearEpoch()),true);failed.faults.write=true;failed.show();assert.equal(failed.page.data.trialSaveFailed,true);assert.equal(failed.page.data.view,'play');
 failed.faults.write=false;failed.page.tick();assert.equal(failed.storage.get(key).theatreTrial.round,0,'failed roundStart is not replayed on budget recovery');
});

for(const spec of pages)test(`${spec.name} 无效现存记录走未知分支，不覆写为默认或伪造休息`,async()=>{
 const h=await harness(spec);h.storage.set(key,false);h.page.onShow();assert.equal(h.page.data.view,'pending');assert.equal(h.writes(),0);assert.equal(h.storage.get(key),false);
});
test('未知提示/重试位于真实页面分支，正常玩法与假休息分支不同时出现',async()=>{
 for(const spec of pages){const xml=await readFile(new URL(`../miniprogram/src/subpackages/${spec.path}.wxml`,import.meta.url),'utf8');assert.match(xml,/view==='pending'/);assert.match(xml,/bindtap="retryRead"/);assert.match(xml,/暂时无法读取/);
  if(spec.name==='road')assert.ok(xml.indexOf('rd-read-pending')>xml.lastIndexOf('</template>'));
  if(spec.name==='road'||spec.name==='hide')assert.match(xml,/wx:elif="\{\{view!=='pending'\}\}"/);
  if(spec.name==='fox')assert.match(xml,/wx:elif="\{\{view==='play' && game\}\}"/);
 }
});
