import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {build} from 'esbuild';
import {createWater,waterTransition,waterSolved,waterSessionValid} from '../packages/family/water-share.ts';
import {WATER_CATALOG} from '../scripts/water-share-design-check.mjs';
const base='miniprogram/src/subpackages/water-share/play/play';
const template=fs.readFileSync(base+'.wxml','utf8');
for(const m of template.matchAll(/{{([\s\S]*?)}}/g))assert.doesNotMatch(m[1],/&(?:amp|lt|gt|quot);/);
const root={children:[]},stack=[root];
for(const m of template.matchAll(/<(\/)?([a-z][a-z-]*)([^>]*?)(\/?)>/g)){
 if(m[1]){const closed=stack.pop();assert.equal(closed.name,m[2]);if(closed.name==='text')closed.text=template.slice(closed.contentStart,m.index);continue;}
 const attrs=Object.fromEntries([...m[3].matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map(a=>[a[1],a[2]??true]));assert.ok(!(attrs['wx:else']&&attrs['wx:for']),'else and for must not share a node');
 const n={name:m[2],attrs,children:[],contentStart:m.index+m[0].length};stack.at(-1).children.push(n);if(!m[4])stack.push(n);
}
assert.equal(stack.length,1);
function val(a,s){if(typeof a!=='string')return a;const m=a.match(/^{{([^{}]*)}}$/);return m?vm.runInNewContext('('+m[1]+')',s):a.replace(/{{([\s\S]*?)}}/g,(_,x)=>String(vm.runInNewContext('('+x+')',s)));}
function buttons(nodes,s,result=[]){for(const n of nodes){const a=n.attrs;if(a['wx:if']&&!val(a['wx:if'],s))continue;const render=scope=>{if(n.name==='button'&&a.bindtap&&!val(a.disabled,scope))result.push({handler:a.bindtap,dataset:Object.fromEntries(Object.entries(a).filter(([k])=>k.startsWith('data-')).map(([k,v])=>[k.slice(5),val(v,scope)]))});buttons(n.children,scope,result);};if(a['wx:for'])val(a['wx:for'],s).forEach((item,index)=>render({...s,item,index}));else render(s);}return result;}
// Resolve text only in the currently visible WXML branch; model fields alone are not visible feedback.
function visibleText(nodes,scope,result=[]){for(const n of nodes){const a=n.attrs;if(a['wx:if']&&!val(a['wx:if'],scope))continue;const render=local=>{if(n.name==='text')result.push(val(n.text||'',local));visibleText(n.children,local,result);};if(a['wx:for'])val(a['wx:for'],scope).forEach((item,index)=>render({...scope,item,index}));else render(scope);}return result;}
const bundle=await build({entryPoints:[base+'.ts'],bundle:true,write:false,format:'cjs',platform:'browser',target:'es2018',plugins:[{name:'explicit-simulated-shared-runtime',setup(b){b.onResolve({filter:/family-runtime\.ts$/},()=>({path:'test-runtime',external:true}));}}]});
const copy=x=>structuredClone(x);
function harness(options={}){
 let definition,epoch=0,prepared=false,restUntil=0,now=100000,large=false,id=0,queryCount=0;
 const snapshots=[],checkedReads=[],displayReads=[],prepareCalls=[];
 const callbacks=[],queries=[],timers=new Map(),intervals=new Map(),navigation=[],toasts=[],budgets=[];
 const fault={setData:0,allSetData:false,delay:false,queryDelay:false,queryFail:false,read:!!options.readFail,reason:options.reason||'read',failAt:0,persisted:true,prepareFail:false,settleNull:false,snapshotEpoch:null};
 const rects=[0,1,2].map(i=>({left:12+i*101,top:150,width:93,height:144}));
 const runtime={readStateChecked(){checkedReads.push(true);if(fault.read)return {ok:false,epoch,reason:fault.reason};return {ok:true,epoch:fault.snapshotEpoch??epoch,source:'stored',state:{large,playReady:true,budget:{used:0,active:null,restUntil}}};},readState(){displayReads.push(true);return {large:false};},
  readFamilySnapshot(active){const call={active,epoch};snapshots.push(call);if(fault.read||snapshots.length===fault.failAt){call.ok=false;return {ok:false,epoch,reason:fault.reason};}call.ok=true;const budget={used:0,active:active&&restUntil<=now?now:null,restUntil};return {ok:true,epoch:fault.snapshotEpoch??epoch,state:{large,playReady:true,budget:copy(budget)},budget,persisted:fault.persisted};},
  childBudget(active){budgets.push(active);return fault.read||fault.settleNull?null:{restUntil};},familyClearEpoch:()=>epoch,waterSharePrepared:()=>prepared,
  prepareWaterShare(e){prepareCalls.push(e);if(e!==epoch||fault.read||fault.prepareFail)return false;prepared=true;return true;}};
 const forbidden=()=>{throw Error('Network forbidden in water game');};
 const wx={getWindowInfo:()=>({windowWidth:options.width||320,windowHeight:504,screenHeight:568,screenTop:64,statusBarHeight:20,safeArea:{bottom:568}}),pageScrollTo(){},showToast:o=>toasts.push(o),reLaunch:o=>navigation.push(o),request:forbidden,downloadFile:forbidden,uploadFile:forbidden,connectSocket:forbidden,
  createSelectorQuery(){if(fault.queryFail)throw Error('query failure');let cb;const q={selectAll(){return q;},boundingClientRect(f){cb=f;return q;},exec(){queryCount++;const deliver=()=>cb(copy(rects));if(fault.queryDelay)queries.push(deliver);else deliver();return q;}};return q;}};
 class Clock extends Date{static now(){return now;}}
 const module={exports:{}};
 vm.runInNewContext(bundle.outputFiles[0].text,{Page:p=>{definition=p;},wx,module,exports:module.exports,require(name){assert.equal(name,'test-runtime');return runtime;},Date:Clock,setInterval(f){const n=++id;intervals.set(n,f);return n;},clearInterval(n){intervals.delete(n);},setTimeout(f,ms){const n=++id;timers.set(n,{f,at:now+ms});return n;},clearTimeout(n){timers.delete(n);}});
 const p={...definition,data:copy(definition.data)};
 p.setData=(patch,done)=>{if(fault.allSetData||fault.setData-->0)throw Error('setData failure');Object.assign(p.data,copy(patch));if(done){if(fault.delay)callbacks.push(done);else done();}};
 p.onLoad();p.onShow();
 const event=(data={})=>({currentTarget:{dataset:{token:p.data.token,...data}}});
 const tap=(handler,data={})=>{const b=buttons(root.children,p.data).find(x=>x.handler===handler&&Object.entries(data).every(([k,v])=>String(x.dataset[k])===String(v)));assert.ok(b,handler+' '+JSON.stringify(data)+' visible/enabled in actual WXML');p[handler]({currentTarget:{dataset:copy(b.dataset)}});};
 const action=a=>tap('action',{action:a});
 const move=code=>{const [a,b]=code.split('>');tap('choose',{id:a});tap('choose',{id:b});action('confirm');};
 const switchTo=id=>{if(id==='L6b'&&p._current!=='L6a'&&p._current!=='L6b')switchTo('L6a');action('tools');tap('chooseLevel',{id});action('switch');};
 const touch=(handler,source,points,changed=points)=>p[handler]({...event({id:source}),touches:points.map(([x,y,identifier=1])=>({clientX:x,clientY:y,identifier})),changedTouches:changed.map(([x,y,identifier=1])=>({clientX:x,clientY:y,identifier}))});
 return {p,tap,action,move,switchTo,event,touch,rects,fault,callbacks,queries,timers,navigation,toasts,budgets,intervals,snapshots,checkedReads,displayReads,prepareCalls,runtime,queryCount:()=>queryCount,elapse:ms=>{now+=ms;},now:()=>now,restDeadline:()=>restUntil,text:()=>visibleText(root.children,p.data).join('\n'),buttons:()=>buttons(root.children,p.data),
  newPage(){const q={...definition,data:copy(definition.data)};q.setData=(patch,done)=>{Object.assign(q.data,copy(patch));done?.();};q.onLoad();q.onShow();return q;},
  enter(){tap('prepare');},flush(){for(let limit=0;callbacks.length||queries.length;limit++){assert.ok(limit<100);while(callbacks.length)callbacks.shift()();while(queries.length)queries.shift()();}},
  advance(ms){now+=ms;for(const [n,t]of [...timers])if(t.at<=now){timers.delete(n);t.f();}},expire(){restUntil=now+5000;},clear(){epoch++;prepared=false;},unprepare(){prepared=false;},large(v){large=v;}};
}
test('actual WXML pure-tap execution of all fourteen traces, independent L6 ledgers and ever/current',()=>{
 for(const l of WATER_CATALOG.variants)for(const path of l.strategies){const h=harness();h.enter();h.switchTo(l.id);for(const a of path)h.move(a);assert.equal(h.p.data.solved,true,l.id);assert.deepEqual(copy(h.p.game().state.v),l.goal);assert.deepEqual(copy(h.p.game().state.d),l.targets);h.action('undo');assert.equal(h.p.data.solved,false);assert.equal(h.p.game().ever,true);}
 const h=harness();h.enter();h.switchTo('L6a');h.move('A>P');h.switchTo('L6b');assert.deepEqual(copy(h.p.game().state.v),[4,4,0]);assert.deepEqual(copy(h.p.game().state.d),[0,0]);h.switchTo('L6a');assert.deepEqual(copy(h.p.game().state.d),[4,0]);
});
test('preview, cancel, old token, duplicate commit and rejection preserve water and undo',()=>{
 const h=harness();h.enter();const initial=copy(h.p.game());h.tap('choose',{id:'S'});h.tap('choose',{id:'A'});assert.deepEqual(copy(h.p.game()),initial);const old=h.event({action:'confirm'});h.action('cancel');h.p.action(old);assert.deepEqual(copy(h.p.game()),initial);h.move('S>A');const state=copy(h.p.game());h.p.action(old);assert.deepEqual(copy(h.p.game()),state);h.tap('choose',{id:'S'});h.tap('choose',{id:'A'});assert.deepEqual(copy(h.p.game()),state);assert.equal(h.p.data.canUndo,true);h.action('undo');assert.deepEqual(copy(h.p.game().state),initial.state);
});
test('L5 dead end recalls complete pre-delivery snapshot after later pours; undo delivery pops stack',()=>{
 const h=harness();h.enter();h.switchTo('L5');h.move('S>B');const before=copy(h.p.game().state);h.move('B>Q');h.move('S>A');h.move('A>B');h.action('tools');h.action('recall');h.action('apply-confirm');assert.deepEqual(copy(h.p.game().state),before);assert.equal(h.p.game().deliveries.length,0);assert.equal(h.p.game().previous,null);
 h.move('B>Q');h.action('undo');assert.deepEqual(copy(h.p.game().state),before);assert.equal(h.p.game().deliveries.length,0);
});
test('final touch endpoint remeasured, not last move target; grip tap selects; synthetic tap does nothing',()=>{
 const h=harness();h.enter();h.touch('touchStart','S',[[40,320]]);h.touch('touchMove','S',[[240,210]]);h.touch('touchEnd','S',[],[[140,210]]);assert.equal(h.p._preview.action,'S>A');assert.deepEqual(copy(h.p.game().state.v),[6,0,0]);h.p.noop();h.action('confirm');assert.deepEqual(copy(h.p.game().state.v),[2,4,0]);h.tap('choose',{id:'S'});assert.equal(h.p._selected,'S');h.tap('choose',{id:'S'});
 h.touch('touchStart','S',[[40,320]]);h.touch('touchEnd','S',[],[[40,320]]);assert.equal(h.p._selected,'S');
});
test('multi-touch/outside/cancel and delayed old layout callbacks clear trial and cannot commit',()=>{
 const h=harness();h.enter();const before=copy(h.p.game());h.touch('touchStart','S',[[40,320]]);h.touch('touchMove','S',[[140,210],[200,210,2]]);assert.equal(h.p._gesture,null);assert.equal(h.p.data.dragging,false);assert.deepEqual(copy(h.p.game()),before);
 h.touch('touchStart','S',[[40,320]]);h.touch('touchMove','S',[[140,210]]);h.touch('touchEnd','S',[],[[500,500]]);assert.equal(h.p._preview,null);
 h.touch('touchStart','S',[[40,320]]);h.fault.queryDelay=true;h.touch('touchMove','S',[[140,210]]);h.touch('touchEnd','S',[],[[140,210]]);h.p.onResize();h.flush();assert.equal(h.p._preview,null);assert.deepEqual(copy(h.p.game()),before);
});
test('epoch/preparation/real rest are rechecked before actions; stale callbacks cannot unlock new view',()=>{
 const h=harness();h.enter();h.tap('choose',{id:'S'});h.tap('choose',{id:'A'});const old=h.event({action:'confirm'});h.expire();h.p.action(old);assert.equal(h.p.data.view,'rest');assert.deepEqual(copy(h.p.game().state.v),[6,0,0]);h.advance(6000);h.p.tick();assert.equal(h.p.data.view,'play');assert.equal(h.p._preview,null);
 h.fault.delay=true;h.p.onResize();assert.equal(h.p._rendering,true);h.clear();h.p.tick();h.flush();assert.equal(h.p.data.view,'expired');assert.equal(Object.keys(h.p._games).length,0);assert.equal(h.p._rendering,false);h.p.action(old);assert.equal(h.p.data.view,'expired');
});
test('setData fallback acknowledges full snapshot before unlocking; double failure freezes but tools retries',()=>{
 const h=harness();h.enter();h.tap('choose',{id:'S'});h.tap('choose',{id:'A'});h.fault.setData=1;h.fault.delay=true;h.p.action(h.event({action:'confirm'}));assert.equal(h.p._rendering,true);assert.equal(h.p._numeric,true);assert.deepEqual(copy(h.p.game().state.v),[2,4,0]);h.p.choose(h.event({id:'S'}));assert.equal(h.p._selected,'');h.flush();assert.equal(h.p._rendering,false);assert.equal(h.p.data.numeric,true);
 h.fault.delay=false;h.fault.allSetData=true;h.p.onResize();assert.equal(h.p._fault,true);const frozen=copy(h.p.game());h.p.choose(h.event({id:'S'}));assert.deepEqual(copy(h.p.game()),frozen);h.fault.allSetData=false;h.p.action(h.event({action:'tools'}));assert.equal(h.p._fault,false);assert.equal(h.p.data.tools,true);
});
test('old delayed successful draw cannot acknowledge a newer fallback; hide and unload invalidate callbacks',()=>{
 const h=harness();h.enter();h.fault.delay=true;h.p.onResize();h.advance(1501);assert.equal(h.p._numeric,true);const old=h.callbacks.shift();old();assert.equal(h.p._rendering,true);h.flush();assert.equal(h.p._rendering,false);
 h.p.onResize();h.p.onHide();h.flush();assert.equal(h.p._visible,false);assert.equal(h.p._rendering,false);h.p.onUnload();assert.equal(Object.keys(h.p._games).length,0);
});
test('exit failure preserves same-epoch rest; expired epoch recovers locally with a usable exit instead of acquiring newer budget',()=>{
 const h=harness();h.enter();h.move('S>A');h.p.home(h.event());h.expire();h.navigation.at(-1).fail();assert.equal(h.p.data.view,'rest');assert.deepEqual(copy(h.p.game().state.v),[2,4,0]);h.advance(6000);h.p.tick();h.p.home(h.event());h.clear();h.navigation.at(-1).fail();assert.equal(h.p.data.view,'expired');assert.equal(Object.keys(h.p._games).length,0);assert.equal(h.p._leaving,false);h.tap('home');assert.equal(h.navigation.length,3);
});
test('corrupt live state blocks input and explicit reset rebuilds only current variant',()=>{
 const h=harness();h.enter();h.p.game().state.v[0]=99;h.p.render();assert.equal(h.p.data.broken,true);h.action('tools');h.action('reset');h.action('apply-confirm');assert.deepEqual(copy(h.p.game().state.v),[6,0,0]);assert.equal(h.p.data.broken,false);
});

test('drop query never returns: bounded cancellation restores official state and next tap works',()=>{
 const h=harness();h.enter();h.touch('touchStart','S',[[40,320]]);h.touch('touchMove','S',[[140,210]]);h.fault.queryDelay=true;h.touch('touchEnd','S',[],[[140,210]]);assert.equal(h.p._gesture.ending,true);h.advance(1501);assert.equal(h.p._gesture,null);h.fault.queryDelay=false;h.flush();assert.equal(h.p._preview,null);h.tap('choose',{id:'S'});assert.equal(h.p._selected,'S');assert.deepEqual(copy(h.p.game().state.v),[6,0,0]);
});

test('hide/show cancels short-lived selected/preview feedback, retains formal water only',()=>{
 const h=harness();h.enter();h.tap('choose',{id:'S'});h.tap('choose',{id:'A'});h.p.onHide();h.p.onShow();assert.equal(h.p._preview,null);assert.equal(h.p._selected,'');assert.doesNotMatch(h.p.data.feedback.join(' '),/已选|试倒还没/);assert.deepEqual(copy(h.p.game().state.v),[6,0,0]);
});
test('large text cancels trial; zero-volume source and invalid numeric state cannot start a drag',()=>{
 const h=harness();h.enter();h.tap('choose',{id:'S'});h.tap('choose',{id:'A'});h.large(true);h.p.tick();assert.equal(h.p.data.large,true);assert.equal(h.p._preview,null);h.touch('touchStart','A',[[140,320]]);assert.equal(h.p._gesture,null);h.p.game().state.v[0]=99;h.touch('touchStart','S',[[40,320]]);assert.equal(h.p._gesture,null);
});

test('shared workbench shows trial readings only during preview and keeps formal water through cancel and commit',()=>{
 for(const width of [240,257,258,259,320,375,584]){
  const h=harness({width});assert.equal(byClass(h,'workbench-wall').length,0);h.enter();h.large(true);h.p.tick();
  const nodes=()=>elements(h),by=c=>byClass(h,c);
  const materials=()=>nodes().filter(n=>n.name==='image'&&/workbench-/.test(n.attrs.src));
  assert.equal(by('scene-material').length,1);assert.equal(materials().length,3);
  for(const n of materials()){assert.equal(n.attrs['aria-hidden'],'true');assert.equal(n.attrs.mode,'scaleToFill');assert.ok(!Object.keys(n.attrs).some(k=>/^(bind|catch)/.test(k)));}
  h.action('tools');assert.equal(materials().length,0);h.action('tools');assert.equal(materials().length,3);
  assert.equal(by('bench-ledge').length,1);assert.equal(by('preview-label').length,0);assert.equal(by('preview-value').length,0);assert.equal(by('legend').length,0);
  assert.doesNotMatch(h.text(),/未试倒|—/);
  h.tap('choose',{id:'S'});h.tap('choose',{id:'A'});
  assert.deepEqual(by('water-amount').map(n=>n.text),['6格','0格','0格']);
  assert.deepEqual(by('preview-label').map(n=>n.text),['试倒后','试倒后','试倒后']);
  assert.deepEqual(by('preview-value').map(n=>n.text),['2格','4格','0格']);assert.equal(by('legend').length,1);assert.equal(h.p.data.solved,false);
  assert.deepEqual(copy(h.p.game().state.v),[6,0,0]);h.action('cancel');
  assert.equal(by('preview-label').length,0);assert.equal(by('preview-value').length,0);assert.equal(by('legend').length,0);assert.deepEqual(copy(h.p.game().state.v),[6,0,0]);
  h.tap('choose',{id:'S'});h.tap('choose',{id:'A'});h.action('confirm');assert.deepEqual(copy(h.p.game().state.v),[2,4,0]);assert.equal(by('preview-label').length,0);
  h.p.artFailed(h.event());assert.equal(by('scene-material').length,0);assert.equal(by('bench-ledge').length,0);assert.equal(nodes().filter(n=>n.name==='image').length,0);assert.equal(by('water-amount').length,3);assert.ok(h.buttons().some(b=>b.handler==='choose'));
  h.fault.setData=1;h.p.onResize();assert.equal(h.p.data.numeric,true);assert.equal(by('scene-material').length,0);assert.equal(by('bench-ledge').length,0);assert.equal(by('grip').length,0);assert.match(h.text(),/拖动暂不可用/);assert.match(h.text(),/可重试图形显示/);
  h.expire();h.p.tick();assert.equal(h.p.data.view,'rest');assert.equal(materials().length,0);
 }
});

test('second finger also cancels an existing tap preview, leaving no ghost or consumed next tap',()=>{
 const h=harness();h.enter();h.tap('choose',{id:'S'});h.tap('choose',{id:'A'});h.p.surfaceTouch({...h.event(),touches:[{identifier:1},{identifier:2}]});assert.equal(h.p._preview,null);assert.equal(h.p.data.previewing,false);h.tap('choose',{id:'S'});assert.equal(h.p._selected,'S');
});

test('L4 reserve rejection is an all-or-nothing visible refusal and preserves the last undo',()=>{
 const h=harness();h.enter();h.switchTo('L4');for(const a of ['S>A','A>B','B>S','A>B'])h.move(a);const before=copy(h.p.game());h.tap('choose',{id:'S'});h.tap('choose',{id:'A'});assert.deepEqual(copy(h.p.game()),before);assert.equal(h.p._preview,null);assert.match(h.p.data.feedback.join(' '),/只剩3格.*至少要留4格.*没倒/);assert.equal(h.p.data.canUndo,true);h.action('undo');assert.deepEqual(copy(h.p.game().state.v),[8,2,0]);
});
test('pending level cancel leaves effective state untouched and reset changes only the current trial',()=>{
 const h=harness();h.enter();h.move('S>A');const first=copy(h.p.game());h.action('tools');h.tap('chooseLevel',{id:'L3'});assert.equal(h.p._current,'L1');h.action('tools');assert.deepEqual(copy(h.p.game()),first);h.switchTo('L6a');h.move('A>P');h.switchTo('L6b');h.move('A>B');h.action('tools');h.action('reset');h.action('apply-confirm');assert.deepEqual(copy(h.p.game().state.v),[4,4,0]);h.switchTo('L6a');assert.deepEqual(copy(h.p.game().state.d),[4,0]);h.switchTo('L1');assert.deepEqual(copy(h.p.game()),first);
});
test('fresh Page discards old trial but reads the same real rest deadline; it does not prepare through rest',()=>{
 const h=harness();h.enter();h.move('S>A');h.expire();h.p.onUnload();const q=h.newPage();assert.equal(q.data.view,'rest');assert.equal(q.data.restSeconds,5);assert.equal(Object.keys(q._games).length,0);q.prepare({currentTarget:{dataset:{token:q.data.token}}});assert.equal(q.data.view,'rest');h.advance(6000);q.tick();assert.equal(q.data.view,'play');assert.deepEqual(copy(q.game().state.v),[6,0,0]);q.onUnload();
});

test('delayed render release rechecks preparation and delayed drop rechecks real rest before exposing actions',()=>{
 const h=harness();h.enter();h.fault.delay=true;h.p.onResize();h.unprepare();h.flush();assert.equal(h.p.data.view,'prepare');assert.equal(Object.keys(h.p._games).length,0);
 const q=harness();q.enter();q.touch('touchStart','S',[[40,320]]);q.touch('touchMove','S',[[140,210]]);q.fault.queryDelay=true;q.touch('touchEnd','S',[],[[140,210]]);q.expire();q.fault.queryDelay=false;q.flush();assert.equal(q.p.data.view,'rest');assert.equal(q.p._preview,null);assert.deepEqual(copy(q.p.game().state.v),[6,0,0]);
});

test('W1 numeric fallback preserves visible rule refusal, success, undo and delivery recovery feedback',()=>{
 const h=harness();h.enter();h.fault.setData=1;h.p.onResize();assert.equal(h.p.data.numeric,true);
 h.switchTo('L4');for(const a of ['S>A','A>B','B>S','A>B'])h.move(a);const before=copy(h.p.game());h.tap('choose',{id:'S'});h.tap('choose',{id:'A'});
 assert.match(h.text(),/只剩3格.*至少要留4格.*没倒/);assert.deepEqual(copy(h.p.game()),before);h.action('undo');assert.match(h.text(),/已撤回这一步/);
 h.switchTo('L5');h.move('S>B');assert.match(h.text(),/水罐向小杯倒3格/);h.move('B>Q');assert.match(h.text(),/桌上5格，已交3格，共8格/);assert.match(h.text(),/退回最近交付前/);h.action('tools');h.action('recall');h.action('apply-confirm');assert.match(h.text(),/已退回二号盒交付前/);assert.deepEqual(copy(h.p.game().state.v),[5,0,3]);assert.equal(h.p.data.numeric,true);
});
test('W2 current exit failure is visible in prepare, rest, tools and bench with a retry path; old requests stay inert',()=>{
 for(const view of ['prepare','rest','tools','bench']){
  const h=harness();if(view!=='prepare')h.enter();if(view==='rest'){h.expire();h.p.tick();}if(view==='tools')h.action('tools');const before=copy(h.p._games);
  h.tap('home');const first=h.navigation.at(-1);first.fail();assert.match(h.text(),/未退出/);assert.match(h.text(),/重试|再试/);assert.deepEqual(copy(h.p._games),before);assert.equal(h.p._leaving,false);
  h.tap('home');assert.equal(h.navigation.length,2);first.fail();assert.equal(h.p._leaving,true);h.navigation.at(-1).fail();assert.equal(h.p._leaving,false);assert.match(h.text(),/未退出/);
  h.p.onHide();const notice=copy(h.p.data);first.fail();assert.deepEqual(copy(h.p.data),notice);
 }
});
test('W3 old cancellation and another finger cancellation cannot cancel the new gesture; current cancel redraws official state',()=>{
 const h=harness();h.enter();const old=h.event({id:'S'});h.touch('touchStart','S',[[40,320]]);h.p.onHide();h.p.onShow();h.touch('touchStart','S',[[40,320]]);const g=h.p._gesture,before=copy(h.p.game()),token=h.p._session;
 h.p.touchCancel(old);assert.equal(h.p._gesture,g);assert.equal(h.p._session,token);assert.equal(h.p.data.dragging,true);
 h.p.touchCancel({...h.event({id:'S'}),touches:[],changedTouches:[{identifier:999}]});assert.equal(h.p._gesture,g);
 h.touch('touchCancel','S',[],[[40,320]]);assert.equal(h.p._gesture,null);assert.equal(h.p.data.dragging,false);assert.equal(h.p.data.previewing,false);assert.deepEqual(copy(h.p.game()),before);h.tap('choose',{id:'S'});assert.equal(h.p._selected,'S');
});
test('W3 stale terminal/multitouch events are rejected before current-gesture cancellation',()=>{
 const h=harness();h.enter();const old=h.event({id:'S'});h.p.onHide();h.p.onShow();h.touch('touchStart','S',[[40,320]]);const g=h.p._gesture;
 h.p.touchEnd({...old,touches:[],changedTouches:[{identifier:1,clientX:140,clientY:210}]});assert.equal(h.p._gesture,g);
 h.p.touchMove({...old,touches:[{identifier:1},{identifier:2}]});assert.equal(h.p._gesture,g);
 h.p.touchStart({...old,touches:[{identifier:1},{identifier:2}]});assert.equal(h.p._gesture,g);
 h.p.surfaceTouch({...old,touches:[{identifier:1},{identifier:2}]});assert.equal(h.p._gesture,g);h.touch('touchCancel','S',[],[[40,320]]);
});

test('W3 current cancel remains immediate while its gesture render acknowledgement is pending',()=>{
 const h=harness();h.enter();const before=copy(h.p.game());h.fault.delay=true;h.touch('touchStart','S',[[40,320]]);assert.ok(h.p._gesture);assert.equal(h.p._rendering,true);h.touch('touchCancel','S',[],[[40,320]]);assert.equal(h.p._gesture,null);h.flush();assert.equal(h.p.data.dragging,false);assert.deepEqual(copy(h.p.game()),before);
});

test('UI-P2a delivered boxes stop accepting water by current ledger and reopen after undo or recall despite ever',()=>{
 const h=harness();h.enter();h.switchTo('L6b');h.move('A>B');h.move('A>P');
 const available=id=>h.buttons().some(b=>b.handler==='choose'&&b.dataset.id===id);
 assert.equal(available('P'),false);assert.equal(available('Q'),true);assert.match(h.text(),/已交齐/);assert.deepEqual(copy(h.p.game().state.d),[1,0]);
 h.move('B>Q');assert.equal(h.p.game().ever,true);assert.equal(available('Q'),false);h.action('undo');assert.equal(h.p.game().ever,true);assert.equal(available('P'),false);assert.equal(available('Q'),true);
 h.action('tools');h.action('recall');h.action('apply-confirm');assert.equal(available('P'),true);assert.equal(available('Q'),true);assert.deepEqual(copy(h.p.game().state.d),[0,0]);
});
test('UI-P2b feedback names the actual pour or delivery and keeps outcome and next action out of feedback',()=>{
 const h=harness();h.enter();h.move('S>A');assert.deepEqual(copy(h.p.data.feedback),['水罐向大杯倒4格','桌上6格，已交0格，共6格']);
 h.switchTo('L6b');for(const a of ['A>B','A>P','B>Q'])h.move(a);assert.deepEqual(copy(h.p.data.feedback),['小杯向二号盒交3格','桌上4格，已交4格，共8格']);assert.doesNotMatch(h.p.data.feedback.join(' '),/当前|曾完成|下一关|点有水/);
});
test('UI-P2b L6 points to the named unfinished commission and then offers replay after both were completed',()=>{
 const h=harness();h.enter();h.switchTo('L6a');for(const a of ['A>P','S>A','A>Q'])h.move(a);assert.equal(h.p.data.nextLabel,'试试留四委托');assert.doesNotMatch(h.text(),/下一关/);h.action('next');for(const a of ['A>B','A>P','B>Q'])h.move(a);assert.equal(h.p.data.nextLabel,'再玩另一份委托');assert.doesNotMatch(h.text(),/下一关/);
 const q=harness();q.enter();q.switchTo('L6b');for(const a of ['A>B','A>P','B>Q'])q.move(a);assert.equal(q.p.data.nextLabel,'试试分完委托');assert.equal(q.p.data.completed,0);
});

test('P1 cold unknown read/invalid/conflict blocks preparation, shows retry and never uses display fallback',()=>{
 for(const reason of ['read','invalid','conflict']){const h=harness({readFail:true,reason});assert.equal(h.p.data.view,'unavailable');assert.equal(Object.keys(h.p._games).length,0);assert.match(h.text(),/无法读取|无法确认/);assert.match(h.text(),/还没有开始新的工作台/);assert.equal(h.p.data.hasFormal,false);assert.ok(h.buttons().some(b=>b.handler==='retryRead'));assert.ok(h.buttons().some(b=>b.handler==='home'));h.p.prepare(h.event());assert.equal(h.prepareCalls.length,0);h.p.tick();assert.equal(h.p.data.view,'unavailable');assert.equal(h.displayReads.length,0);assert.ok(h.snapshots.every(x=>x.active===false));h.fault.read=false;h.tap('retryRead');assert.equal(h.p.data.view,'prepare');h.enter();assert.equal(h.p.data.view,'play');}
});
test('P1 hot unknown preserves every formal level, delivery, undo and ever; cancels trial and rejects old token after recovery',()=>{
 const h=harness();h.enter();for(const id of ['L1','L2','L3','L4','L5']){h.switchTo(id);h.move(WATER_CATALOG.variants.find(l=>l.id===id).strategies[0][0]);}h.switchTo('L6b');h.move('A>B');h.move('A>P');h.tap('choose',{id:'S'});h.tap('choose',{id:'A'});const before=copy(h.p._games),old=h.event({action:'confirm'});h.fault.read=true;h.p.action(old);assert.equal(h.p.data.view,'unavailable');assert.deepEqual(copy(h.p._games),before);assert.equal(h.p.data.hasFormal,true);assert.match(h.text(),/本次正式工作台和交付进度保留/);assert.equal(h.p._current,'L6b');assert.equal(h.p._preview,null);assert.equal(h.p._selected,'');assert.equal(h.p._gesture,null);assert.equal(h.runtime.waterSharePrepared(),true);h.fault.read=false;h.tap('retryRead');assert.equal(h.p.data.view,'play');assert.deepEqual(copy(h.p._games),before);h.p.action(old);assert.deepEqual(copy(h.p._games),before);h.action('undo');assert.deepEqual(copy(h.p.game().state.d),[0,0]);assert.equal(h.displayReads.length,0);
});
test('P1 unavailable recovery preserves real rest deadline and begins activity only on a fresh successful active snapshot',()=>{
 const h=harness();h.enter();h.move('S>A');h.expire();h.p.tick();assert.equal(h.p.data.view,'rest');const before=copy(h.p._games),deadline=h.restDeadline();h.fault.read=true;h.p.tick();assert.equal(h.p.data.view,'unavailable');assert.deepEqual(copy(h.p._games),before);assert.equal(h.restDeadline(),deadline);h.advance(1000);h.fault.read=false;h.tap('retryRead');assert.equal(h.p.data.view,'rest');assert.equal(h.p.data.restSeconds,4);assert.equal(h.snapshots.at(-1).active,false);h.advance(5000);h.p.tick();assert.equal(h.p.data.view,'play');assert.equal(h.snapshots.at(-1).active,true);assert.deepEqual(copy(h.p._games),before);assert.equal(h.restDeadline(),deadline);
});
test('P1 failure of the fresh activation snapshot cannot borrow permission from the successful recovery snapshot',()=>{
 const h=harness();h.enter();h.move('S>A');const before=copy(h.p._games);h.fault.read=true;h.p.tick();h.fault.read=false;h.fault.failAt=h.snapshots.length+2;h.tap('retryRead');assert.equal(h.p.data.view,'unavailable');assert.deepEqual(copy(h.p._games),before);assert.deepEqual(h.snapshots.slice(-2).map(x=>[x.active,x.ok]),[[false,true],[true,false]]);assert.equal(h.p._preview,null);h.tap('retryRead');assert.equal(h.p.data.view,'play');assert.deepEqual(copy(h.p._games),before);
});
test('P1 failed new preparation has visible retry, while unknown never revokes an old preparation marker',()=>{
 const h=harness();h.fault.prepareFail=true;h.enter();assert.equal(h.p.data.view,'prepare');assert.equal(Object.keys(h.p._games).length,0);assert.match(h.text(),/尚未准备好/);h.fault.prepareFail=false;h.enter();const calls=h.prepareCalls.length;h.fault.read=true;h.p.tick();h.p.prepare(h.event());assert.equal(h.prepareCalls.length,calls);assert.equal(h.runtime.waterSharePrepared(),true);assert.equal(h.p.data.view,'unavailable');
});
test('P1 unknown permits exit, handles nullable pure settle and shows navigation failure alongside read failure',()=>{
 const h=harness({readFail:true});h.fault.settleNull=true;h.tap('home');h.navigation.at(-1).fail();assert.equal(h.p.data.view,'unavailable');assert.equal(h.p._leaving,false);assert.match(h.text(),/未退出/);assert.match(h.text(),/无法读取/);assert.ok(h.buttons().some(b=>b.handler==='retryRead'));h.tap('home');assert.equal(h.navigation.length,2);h.p.onHide();assert.ok(h.budgets.every(x=>x===false));
});
test('P1 read failure cancels pending gesture/query without dropping formal state; late callback cannot resurrect trial',()=>{
 const h=harness();h.enter();h.move('S>A');const before=copy(h.p._games);h.touch('touchStart','S',[[40,320]]);h.touch('touchMove','S',[[240,210]]);h.fault.queryDelay=true;h.touch('touchEnd','S',[],[[240,210]]);h.fault.read=true;h.p.tick();assert.equal(h.p.data.view,'unavailable');h.fault.queryDelay=false;h.flush();assert.equal(h.p._preview,null);assert.equal(h.p._gesture,null);assert.deepEqual(copy(h.p._games),before);h.fault.read=false;h.tap('retryRead');assert.equal(h.p.data.view,'play');assert.deepEqual(copy(h.p._games),before);
});
test('P1 known write failure stays playable but says unsaved; preferences come only from the same checked snapshot',()=>{
 const h=harness();h.enter();h.large(true);h.fault.persisted=false;h.p.tick();assert.equal(h.p.data.view,'play');assert.equal(h.p.data.large,true);assert.equal(h.p.data.storageUnsaved,true);assert.match(h.text(),/当前计时尚未保存/);h.move('S>A');const before=copy(h.p._games);h.fault.read=true;h.p.tick();assert.equal(h.p.data.view,'unavailable');assert.equal(h.p.data.large,true);assert.deepEqual(copy(h.p._games),before);assert.equal(h.displayReads.length,0);h.fault.read=false;h.fault.persisted=true;h.tap('retryRead');assert.equal(h.p.data.storageUnsaved,false);assert.equal(h.p.data.large,true);assert.deepEqual(copy(h.p._games),before);
});
test('P1 snapshot epoch mismatch is unknown, but actual reliable clear invalidates old formal sessions even during unknown',()=>{
 const h=harness();h.enter();h.move('S>A');const before=copy(h.p._games);h.fault.snapshotEpoch=1;h.p.tick();assert.equal(h.p.data.view,'unavailable');assert.deepEqual(copy(h.p._games),before);h.fault.snapshotEpoch=null;h.fault.read=true;h.clear();h.p.tick();assert.equal(h.p.data.view,'expired');assert.equal(Object.keys(h.p._games).length,0);h.fault.read=false;const calls=h.snapshots.length;h.p.retryRead(h.event());assert.equal(h.snapshots.length,calls);assert.equal(h.p.data.view,'expired');const next=h.newPage();assert.equal(next.data.view,'prepare');assert.equal(Object.keys(next._games).length,0);
});

// Enumerate actual forward-reachable states, then reverse from solved states. This solver is test-only.
function forwardDeadPaths(id){
 const key=s=>JSON.stringify([s.v,s.d]),states=[createWater(id)],paths=[[]],index=new Map([[key(states[0]),0]]),edges=[];
 for(let i=0;i<states.length;i++){
  edges[i]=[];
  for(const a of ['S','A','B'])for(const b of ['S','A','B','P','Q']){
   const r=waterTransition(states[i],a+'>'+b);if(!r.ok)continue;
   let j=index.get(key(r.state));if(j===undefined){j=states.length;index.set(key(r.state),j);states.push(r.state);paths.push([...paths[i],a+'>'+b]);}edges[i].push(j);
  }
 }
 const canSolve=new Set(states.flatMap((s,i)=>waterSolved(s)?[i]:[]));let changed=true;
 while(changed){changed=false;edges.forEach((es,i)=>{if(!canSolve.has(i)&&es.some(j=>canSolve.has(j))){canSolve.add(i);changed=true;}});}
 return states.flatMap((s,i)=>canSolve.has(i)?[]:[{state:s,path:paths[i]}]);
}
function qualityPage(id,numeric=false){
 const h=harness();h.large(true);h.enter();
 if(id==='L6b'){h.switchTo('L6a');for(const a of ['A>P','S>A','A>Q'])h.move(a);assert.equal(h.p.data.solved,true);}
 h.switchTo(id);
 if(numeric){h.fault.setData=1;h.p.onResize();assert.equal(h.p.data.numeric,true);}
 return h;
}
test('WA-1 all forward-dead states in both variants retain visible recovery and exact real checkpoints in normal/numeric',()=>{
 for(const id of ['L5','L6b']){
  const dead=forwardDeadPaths(id);assert.equal(dead.length,8,id);
  for(const numeric of [false,true])for(const {state,path} of dead){
   const h=qualityPage(id,numeric);
   for(const a of path){h.move(a);assert.equal(waterSessionValid(h.p.game()),true);assert.equal(h.p.data.broken,false);}
   assert.deepEqual(copy(h.p.game().state),state);assert.equal(h.p.data.large,true);
   assert.match(h.text(),/照现在的分法量不出1格；可在“操作”里退回最近交付前。/);
   assert.equal(h.p.data.numeric,numeric);assert.equal(h.p.data.canRecall,true);
   const formal=copy(h.p.game()),checkpoint=copy(formal.deliveries.at(-1));
   // The warning is a projection; redraw and cancelled confirmation must not alter any water/history.
   h.p.render();assert.deepEqual(copy(h.p.game()),formal);
   h.action('tools');h.action('recall');assert.match(h.text(),/之后的量取也会撤回/);h.action('cancel-confirm');assert.deepEqual(copy(h.p.game()),formal);
   h.action('recall');h.action('apply-confirm');
   assert.deepEqual(copy(h.p.game().state),checkpoint);assert.equal(waterSessionValid(h.p.game()),true);assert.equal(h.p.game().deliveries.length,formal.deliveries.length-1);
   assert.equal(h.p.game().state.v.concat(h.p.game().state.d).reduce((a,b)=>a+b,0),8);
   if(id==='L6b'){assert.equal(h.p._games.L6a.ever,true);assert.equal(waterSolved(h.p._games.L6a.state),true);}
  }
 }
});
test('WA-1 solvable three-first, no delivery, both deliveries, L6a and corrupt sessions never receive the dead-region advice',()=>{
 for(const id of ['L5','L6b'])for(const numeric of [false,true]){
  const h=qualityPage(id,numeric);assert.equal(h.p.data.recoveryHint,'');
  const path=id==='L5'?['S>A','A>B','B>S','A>B','S>A','A>B','B>S','A>B','B>Q']:['A>B','B>Q'];
  for(const a of path)h.move(a);
  assert.deepEqual(copy(h.p.game().state.v),[4,1,0]);assert.deepEqual(copy(h.p.game().state.d),[0,3]);assert.equal(h.p.data.recoveryHint,'');h.move('A>P');assert.equal(h.p.data.solved,true);assert.equal(h.p.data.recoveryHint,'');
 }
 const a=qualityPage('L6a');assert.equal(a.p.data.recoveryHint,'');a.move('A>B');assert.equal(a.p.data.recoveryHint,'');
 const broken=qualityPage('L5');broken.move('S>B');broken.move('B>Q');assert.ok(broken.p.data.recoveryHint);
 // Negative boundary only: deliberately corrupt the checkpoint list and require the existing broken-state recovery.
 broken.p.game().deliveries=[];broken.p.render();assert.equal(broken.p.data.broken,true);assert.equal(broken.p.data.recoveryHint,'');assert.match(broken.text(),/这份状态无法继续/);
});
test('WA-2 completed comparison is historical, limited to both L6 variants, survives undo/reset and numeric display',()=>{
 const phrase='曾完成的两份对照：每份8格。分完交8、留0；留四交4、留4。';
 for(const first of ['L6a','L6b'])for(const numeric of [false,true]){
  const h=harness();h.large(true);h.enter();
  if(numeric){h.fault.setData=1;h.p.onResize();assert.equal(h.p.data.numeric,true);}
  h.switchTo(first);for(const a of first==='L6a'?['A>P','S>A','A>Q']:['A>B','A>P','B>Q'])h.move(a);
  assert.equal(h.p.data.comparisonText,'');assert.doesNotMatch(h.text(),/曾完成的两份对照/);
  h.action('next');for(const a of first==='L6a'?['A>B','A>P','B>Q']:['A>P','S>A','A>Q'])h.move(a);
  assert.equal(h.p.data.solved,true);assert.equal(h.p.data.comparisonText,phrase);assert.match(h.text(),/曾完成的两份对照：每份8格/);
  h.action('undo');assert.equal(h.p.data.solved,false);assert.equal(h.p.data.comparisonText,phrase);assert.match(h.text(),/当前尚未全部合格/);assert.equal(h.p.data.completed,1);
  h.action('tools');h.action('reset');h.action('apply-confirm');assert.equal(h.p.data.solved,false);assert.equal(h.p.data.comparisonText,phrase);assert.equal(h.p.data.numeric,numeric);
  h.switchTo('L1');assert.equal(h.p.data.comparisonText,'');assert.doesNotMatch(h.text(),/曾完成的两份对照/);
 }
});
test('WA-2 does not forbid the common A>B start of the longer valid L6a solution or merge its water with L6b',()=>{
 const h=harness();h.enter();h.switchTo('L6a');
 for(const a of ['A>B','B>A','A>P','S>A','A>Q'])h.move(a);
 assert.equal(h.p.data.solved,true);const a=copy(h.p.game());h.action('next');assert.deepEqual(copy(h.p.game().state.v),[4,4,0]);assert.deepEqual(copy(h.p.game().state.d),[0,0]);assert.equal(h.p.data.comparisonText,'');
 for(const code of ['A>B','B>Q','A>P'])h.move(code);
 assert.equal(h.p.data.solved,true);assert.deepEqual(copy(h.p._games.L6a),a);assert.equal(h.p.data.completed,1);assert.doesNotMatch(h.text(),/节水|消耗更少|必须改变首步/);
});

function dragRacePage(){
 const h=harness();h.enter();h.switchTo('L6a');for(const a of ['A>P','S>A','A>Q'])h.move(a);h.action('next');for(const a of ['A>B','B>Q','A>P'])h.move(a);h.action('undo');
 assert.deepEqual(copy(h.p.game().state.v),[4,1,0]);assert.deepEqual(copy(h.p.game().state.d),[0,3]);return h;
}
const dragStart=h=>h.touch('touchStart','A',[[159,320]]);
const dragMove=h=>h.touch('touchMove','A',[[58,220]]);
const dragEnd=h=>h.touch('touchEnd','A',[],[[58,220]]);
function releaseViews(h){for(let i=0;h.callbacks.length;i++){assert.ok(i<30);h.callbacks.shift()();}}
function queuedDrag(second=false){const h=dragRacePage();h.fault.delay=true;dragStart(h);if(second)h.callbacks.shift()();dragMove(h);dragEnd(h);assert.ok(h.p._drop);return h;}
test('drag r7 both pending ack stages queue one final point; one measured preview and explicit-only water commit',()=>{
 for(const second of [false,true]){
  const h=dragRacePage(),formal=copy(h.p._games);let previews=0;const original=h.p.preview;h.p.preview=function(a){previews++;return original.call(this,a);};
  h.fault.delay=true;dragStart(h);if(second)h.callbacks.shift()();dragMove(h);
  const reads=h.snapshots.length,queries=h.queryCount();dragEnd(h);assert.equal(h.snapshots.length,reads+1,'one physical end authorization');
  const drop=h.p._drop,deadline=drop.deadline;assert.equal(drop.gesture.ending,true);assert.equal(h.p._preview,null);assert.deepEqual(copy(h.p._games),formal);
  h.touch('touchEnd','A',[],[[260,210]]);assert.equal(h.p._drop,drop);assert.equal(drop.deadline,deadline);assert.equal(h.snapshots.length,reads+1);
  h.fault.queryDelay=true;let lastRelease;while(h.callbacks.length){lastRelease=h.callbacks.shift();lastRelease();}
  assert.equal(h.queryCount(),queries+1,'release owns only one terminal measurement');assert.equal(h.queries.length,1);assert.equal(h.p._preview,null);
  lastRelease();assert.equal(h.queryCount(),queries+1,'duplicate release does not issue another query');
  const query=h.queries.shift();query();query();h.fault.queryDelay=false;h.flush();
  assert.equal(previews,1);assert.equal(h.p._drop,null);assert.equal(h.p._dropTimer,null);assert.equal(h.p._preview.action,'A>S');assert.deepEqual(copy(h.p._games),formal);assert.equal(h.snapshots.length,reads+1,'release/query do not replay permit');
  h.action('cancel');assert.deepEqual(copy(h.p._games),formal);h.fault.delay=false;h.flush();
  dragStart(h);dragMove(h);dragEnd(h);assert.equal(h.p._preview.action,'A>S');h.action('confirm');assert.deepEqual(copy(h.p.game().state.v),[5,0,0]);assert.deepEqual(copy(h.p.game().state.d),[0,3]);
 }
});
test('drag r7 global busy input remains blocked while a terminal point waits, and later independent taps work',()=>{
 const h=queuedDrag(),formal=copy(h.p._games),drop=h.p._drop;
 h.action('tools');assert.equal(h.p._tools,false);assert.equal(h.p._drop,drop);assert.deepEqual(copy(h.p._games),formal);
 h.fault.delay=false;h.flush();assert.equal(h.p._preview.action,'A>S');h.action('cancel');h.tap('choose',{id:'A'});assert.equal(h.p._selected,'A');h.tap('choose',{id:'S'});assert.equal(h.p._preview.action,'A>S');
});
test('drag r7 uses one deadline through release and query, including expired callbacks before timeout dispatch',()=>{
 for(const elapsed of [1499,1500,1501]){
  const h=dragRacePage(),formal=copy(h.p._games);dragStart(h);dragMove(h);h.fault.queryDelay=true;dragEnd(h);
  const deadline=h.p._drop.deadline,timer=h.p._dropTimer;assert.equal(h.timers.get(timer).at,deadline);h.elapse(elapsed);h.queries.shift()();
  if(elapsed<1500)assert.equal(h.p._preview.action,'A>S');else{assert.equal(h.p._preview,null);assert.equal(h.p._drop,null);assert.match(h.text(),/位置没有及时更新/);}
  assert.deepEqual(copy(h.p._games),formal);
 }
 const h=queuedDrag(),deadline=h.p._drop.deadline,timer=h.p._dropTimer;h.elapse(1000);h.fault.queryDelay=true;releaseViews(h);
 assert.equal(h.p._drop.deadline,deadline);assert.equal(h.p._dropTimer,timer);assert.equal(h.timers.get(timer).at,deadline);
 h.elapse(500);h.queries.shift()();assert.equal(h.p._preview,null);assert.equal(h.p._drop,null);h.flush();assert.equal(h.p._preview,null);
 const late=queuedDrag();const release=late.callbacks.at(-1);late.advance(1501);release();late.flush();assert.equal(late.p._drop,null);assert.equal(late.p._preview,null);
});
test('drag r7 identity invalidation drops every pending point and late callbacks do not authorize old work',()=>{
 const cases=[
  ['scroll even at zero',h=>h.p.onPageScroll({scrollTop:0})],['resize',h=>h.p.onResize()],['new gesture while ending',h=>dragStart(h)],
  ['touchcancel',h=>h.touch('touchCancel','A',[],[[159,320]])],
  ['multitouch',h=>h.p.surfaceTouch({...h.event(),touches:[{identifier:1},{identifier:2}]})],
  ['hide/show',h=>{h.p.onHide();h.p.onShow();}],['new visible Page',h=>h.newPage()],
  ['unload',h=>h.p.onUnload()],['exit',h=>h.p.home(h.event())],
  ['rest',h=>{h.expire();h.p.tick();}],['unprepared',h=>{h.unprepare();h.p.tick();}],
  ['epoch clear',h=>{h.clear();h.p.tick();}],['unknown',h=>{h.fault.read=true;h.p.tick();}],
  ['unrelated render',h=>h.p.render()],
 ];
 for(const [name,invalidate] of cases){
  const h=queuedDrag();invalidate(h);assert.equal(h.p._drop,null,name);assert.equal(h.p._dropTimer,null,name);assert.equal(h.p._gesture,null,name);
  const snapshots=h.snapshots.length,formal=copy(h.p._games);h.fault.delay=false;h.flush();
  assert.equal(h.p._preview,null,name);assert.equal(h.snapshots.length,snapshots,name+' late release no permit');assert.deepEqual(copy(h.p._games),formal,name);
 }
});
test('drag r7 tools, switching and fresh official action cancel a measured pending request before late query',()=>{
 for(const edit of ['tools','switch','commit']){
  const h=queuedDrag();h.fault.queryDelay=true;releaseViews(h);const old=h.queries.shift();assert.ok(h.p._drop.measuring);
  h.fault.queryDelay=false;h.fault.delay=false;
  if(edit==='commit'){h.tap('choose',{id:'S'});assert.equal(h.p._drop,null);assert.equal(h.p._preview.action,'A>S');h.action('confirm');assert.deepEqual(copy(h.p.game().state.v),[5,0,0]);}
  else{h.action('tools');assert.equal(h.p._drop,null);if(edit==='switch'){h.tap('chooseLevel',{id:'L2'});h.action('switch');assert.equal(h.p._current,'L2');}}
  const formal=copy(h.p._games),preview=copy(h.p._preview);old();h.flush();assert.deepEqual(copy(h.p._games),formal);assert.deepEqual(copy(h.p._preview),preview);
 }
});
test('drag r7 digit fallback reprojects cleaned formal state instead of replaying the old drag patch',()=>{
 const h=queuedDrag(),formal=copy(h.p._games);h.advance(1501);assert.equal(h.p._numeric,true);assert.equal(h.p._drop,null);assert.equal(h.p._gesture,null);assert.equal(h.p.data.dragging,false);assert.equal(h.p.data.selected,'');assert.doesNotMatch(h.p.data.actionHint,/握住|已选/);assert.equal(h.p.data.previewing,false);h.flush();assert.equal(h.p._preview,null);assert.deepEqual(copy(h.p._games),formal);
 const fail=dragRacePage(),before=copy(fail.p._games);fail.fault.allSetData=true;dragStart(fail);dragEnd(fail);assert.equal(fail.p._fault,true);assert.equal(fail.p._drop,null);assert.equal(fail.p._gesture,null);assert.deepEqual(copy(fail.p._games),before);
});
test('drag r7 final coordinates, rejected payloads and source/target alternatives retain original boundaries',()=>{
 const invalid=[
  h=>h.touch('touchEnd','A',[[58,220]],[[58,220]]),
  h=>h.touch('touchEnd','A',[],[[58,220,99]]),
  h=>h.p.touchEnd({...h.event({id:'A'}),touches:[],changedTouches:[{identifier:1,pageX:58,pageY:220}]}),
  h=>h.touch('touchEnd','S',[],[[58,220]]),
 ];
 for(const end of invalid){const h=dragRacePage(),formal=copy(h.p._games);dragStart(h);dragMove(h);end(h);assert.equal(h.p._drop,null);assert.equal(h.p._preview,null);assert.deepEqual(copy(h.p._games),formal);}
 const final=queuedDrag();final.fault.queryDelay=true;releaseViews(final);const query=final.queries.shift();final.rects[0].left=400;query();assert.equal(final.p._preview,null);assert.match(final.text(),/没有倒水，可以重新试倒/);
 const fresh=dragRacePage();dragStart(fresh);fresh.touch('touchMove','A',[[260,210]]);dragEnd(fresh);assert.equal(fresh.p._preview.action,'A>S','use end rather than last move');
 const tap=dragRacePage();dragStart(tap);tap.touch('touchEnd','A',[],[[159,320]]);assert.equal(tap.p._selected,'A');assert.equal(tap.p._preview,null);
 const same=dragRacePage();dragStart(same);same.touch('touchMove','A',[[159,220]]);same.touch('touchEnd','A',[],[[159,220]]);assert.equal(same.p._preview,null);
 const empty=dragRacePage();empty.touch('touchStart','B',[[260,320]]);assert.equal(empty.p._gesture,null);assert.match(empty.text(),/这里没有水/);
 const full=harness();full.enter();full.move('S>A');full.touch('touchStart','S',[[40,320]]);full.touch('touchMove','S',[[140,210]]);full.touch('touchEnd','S',[],[[140,210]]);assert.equal(full.p._preview,null);assert.match(full.text(),/目标已经满了/);
});
test('drag r7 authorization time counts toward the original end deadline, not a renewed timer',()=>{
 const h=dragRacePage(),formal=copy(h.p._games);dragStart(h);dragMove(h);
 const original=h.runtime.readFamilySnapshot;h.runtime.readFamilySnapshot=function(active){h.elapse(1500);return original(active);};dragEnd(h);
 assert.equal(h.p._drop,null);assert.equal(h.p._dropTimer,null);assert.equal(h.p._preview,null);assert.match(h.text(),/位置没有及时更新/);assert.deepEqual(copy(h.p._games),formal);
});
test('drag r7 late old background query cannot steal the owned final measurement or overwrite its result',()=>{
 const h=dragRacePage(),formal=copy(h.p._games);h.fault.queryDelay=true;h.p.measure();const old=h.queries.shift();
 h.fault.delay=true;dragStart(h);dragMove(h);dragEnd(h);releaseViews(h);assert.equal(h.queries.length,1);const final=h.queries.shift();
 old();assert.equal(h.p._preview,null);assert.ok(h.p._drop);final();h.fault.queryDelay=false;h.flush();assert.equal(h.p._preview.action,'A>S');old();assert.equal(h.p._preview.action,'A>S');assert.deepEqual(copy(h.p._games),formal);
});
test('drag r7 unknown/unprepared/rest at physical end never become a busy-only queued request',()=>{
 for(const invalidate of [h=>{h.fault.read=true;},h=>h.unprepare(),h=>h.expire()]){
  const h=dragRacePage();h.fault.delay=true;dragStart(h);dragMove(h);invalidate(h);dragEnd(h);assert.equal(h.p._drop,null);assert.equal(h.p._gesture,null);assert.equal(h.p._preview,null);h.flush();assert.equal(h.p._preview,null);
 }
});
test('drag r7 a readonly check crossing the deadline cannot consume a late final point',()=>{
 const h=dragRacePage(),formal=copy(h.p._games);dragStart(h);dragMove(h);h.fault.queryDelay=true;dragEnd(h);h.elapse(1490);
 const original=h.runtime.readStateChecked;h.runtime.readStateChecked=()=>{h.elapse(10);return original();};h.queries.shift()();
 assert.equal(h.p._drop,null);assert.equal(h.p._preview,null);assert.match(h.text(),/位置没有及时更新/);assert.deepEqual(copy(h.p._games),formal);
});

function visibleElements(nodes,scope,result=[]){for(const n of nodes){if(n.attrs['wx:if']&&!val(n.attrs['wx:if'],scope))continue;const render=local=>{result.push({name:n.name,text:n.name==='text'?val(n.text||'',local):'',attrs:Object.fromEntries(Object.entries(n.attrs).map(([k,v])=>[k,val(v,local)]))});visibleElements(n.children,local,result);};if(n.attrs['wx:for'])val(n.attrs['wx:for'],scope).forEach((item,index)=>render({...scope,item,index}));else render(scope);}return result;}
const elements=h=>visibleElements(root.children,h.p.data);
const byClass=(h,c)=>elements(h).filter(n=>String(n.attrs.class||'').split(' ').includes(c));

test('water art V2 same-unit formal fill and source/target ghosts retain stable geometry in actual template',()=>{
 for(const width of [240,320,375,430]){
  const h=harness({width});h.enter();h.large(true);h.p.tick();
  const slotBefore=byClass(h,'slot').map(n=>n.attrs.style);assert.equal(byClass(h,'preview-label').length,0);
  h.tap('choose',{id:'S'});h.tap('choose',{id:'A'});
  assert.deepEqual(copy(h.p.game().state.v),[6,0,0]);assert.deepEqual(copy(h.p.data.vessels.map(v=>v.previewAmount)),[2,4,0]);
  assert.deepEqual(byClass(h,'slot').map(n=>n.attrs.style),slotBefore);assert.deepEqual(byClass(h,'preview-label').map(n=>n.attrs.style),Array(3).fill(`height:${h.p.data.previewLabelHeight}px`));
  assert.equal(byClass(h,'ghost').length,3);assert.deepEqual(copy(h.p.data.vessels.map(v=>v.ghost)),['bottom:24px','bottom:48px','bottom:0px']);
  assert.deepEqual(copy(h.p.data.vessels.map(v=>v.cup)),['height:72px','height:48px','height:24px']);assert.match(h.p.data.vessels[0].fill,/height:72px/);
  assert.match(h.text(),/试倒预览 · 尚未移水/);assert.match(h.text(),/试倒后/);h.action('cancel');assert.equal(byClass(h,'ghost').length,0);assert.equal(byClass(h,'preview-label').length,0);assert.deepEqual(byClass(h,'slot').map(n=>n.attrs.style),slotBefore);
 }
});
test('water art errors only remove decoration, old callbacks are inert, numeric fallback keeps point actions and recovery',()=>{
 const h=harness();h.enter();const formal=copy(h.p.game());const old=h.event();h.tap('choose',{id:'S'});h.p.artFailed(old);assert.equal(h.p.data.artError,false);
 h.fault.setData=1;assert.doesNotThrow(()=>h.p.artFailed(h.event()));assert.deepEqual(copy(h.p.game()),formal);h.p.artFailed(h.event());assert.equal(h.p.data.artError,true);assert.deepEqual(copy(h.p.game()),formal);assert.equal(elements(h).filter(n=>n.name==='image').length,0);assert.equal(byClass(h,'liquid').length,3);
 h.fault.setData=1;h.p.onResize();assert.equal(h.p.data.numeric,true);assert.equal(byClass(h,'grip').length,0);assert.equal(byClass(h,'number-slot').length,3);assert.match(h.text(),/拖动暂不可用/);assert.doesNotMatch(h.text(),/实色是当前水量/);
 h.touch('touchStart','S',[[50,300,1]]);assert.equal(h.p._gesture,null);h.move('S>A');assert.deepEqual(copy(h.p.game().state.v),[2,4,0]);h.action('tools');assert.ok(h.buttons().some(b=>b.dataset.action==='graphics'));h.action('graphics');assert.equal(h.p.data.numeric,false);assert.deepEqual(copy(h.p.game().state.v),[2,4,0]);
});
test('water quiet rest truthfully distinguishes no formal session and retained session without visible seconds',()=>{
 const h=harness();h.expire();h.p.tick();assert.equal(h.p.data.view,'rest');assert.match(h.text(),/休息结束后，可以开始准备/);assert.doesNotMatch(h.text(),/还有.*秒|正式水量和交付都留着/);
 h.advance(5001);h.p.tick();h.enter();h.move('S>A');const formal=copy(h.p.game());h.expire();h.p.tick();assert.match(h.text(),/正式水量和交付都留着/);assert.doesNotMatch(h.text(),/还有.*秒/);assert.deepEqual(copy(h.p.game()),formal);assert.equal(byClass(h,'slot').length,0);
});

test('water grip has one geometry source; bottom inside/outside and scrolled final points respect the full 56px target',()=>{
 for(const scrolled of [false,true])for(const inside of [false,true]){
  const h=harness();h.enter();assert.equal(h.p.data.gripGap,8);assert.equal(h.p.data.gripHeight,56);assert.match(byClass(h,'grip')[0].attrs.style,/height:56px;margin-top:8px/);
  if(scrolled){h.rects.forEach(r=>r.top-=70);h.p.onPageScroll();}
  const r=h.rects[0],bottom=r.top+r.height,nearBottom=bottom+h.p.data.gripGap+h.p.data.gripHeight-.25;
  h.touch('touchStart','S',[[50,nearBottom,1]]);h.touch('touchEnd','S',[],[[50,inside?nearBottom:nearBottom+.5,1]]);
  assert.equal(h.p._selected,inside?'S':'');assert.deepEqual(copy(h.p.game().state.v),[6,0,0]);assert.equal(h.p._preview,null);
 }
});
test('query throw and undersized geometry enter an acknowledged numeric fallback once, preserve formal state and recover',()=>{
 for(const failure of ['throw','rect']){
  const h=harness();h.enter();h.move('S>A');const formal=copy(h.p.game());
  if(failure==='throw')h.fault.queryFail=true;else h.rects[0].width=47;
  h.fault.delay=true;h.p.onPageScroll();assert.equal(h.p._numeric,true);assert.equal(h.p._rendering,true);assert.deepEqual(copy(h.p.game()),formal);
  h.flush();assert.equal(h.p._rendering,false);assert.equal(byClass(h,'grip').length,0);assert.match(h.text(),/已切到数字工作台/);
  const queries=h.queryCount();h.p.onPageScroll();assert.equal(h.queryCount(),queries);assert.equal(h.p._rendering,false);
  h.fault.delay=false;h.move('A>B');assert.deepEqual(copy(h.p.game().state.v),[2,2,2]);h.action('tools');h.fault.queryFail=false;h.rects[0].width=93;h.action('graphics');assert.equal(h.p._numeric,false);assert.equal(h.p._rendering,false);assert.deepEqual(copy(h.p.game().state.v),[2,2,2]);
 }
});
test('late invalid measurement cannot put a newer level or hidden page into numeric fallback',()=>{
 for(const hide of [false,true]){
  const h=harness();h.enter();h.fault.queryDelay=true;h.p.onPageScroll();const late=h.queries.shift();h.fault.queryDelay=false;
  if(hide)h.p.onHide();else h.switchTo('L2');const formal=copy(h.p.game()),token=h.p._session;h.rects[0].width=20;late();assert.equal(h.p._numeric,false);assert.equal(h.p._session,token);assert.deepEqual(copy(h.p.game()),formal);
 }
});
