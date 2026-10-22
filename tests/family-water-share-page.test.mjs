import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {build} from 'esbuild';
import {WATER_CATALOG} from '../scripts/water-share-design-check.mjs';
const base='miniprogram/src/subpackages/water-share/play/play';
const template=fs.readFileSync(base+'.wxml','utf8');
for(const m of template.matchAll(/{{([\s\S]*?)}}/g))assert.doesNotMatch(m[1],/&(?:amp|lt|gt|quot);/);
const root={children:[]},stack=[root];
for(const m of template.matchAll(/<(\/)?([a-z][a-z-]*)([^>]*?)(\/?)>/g)){
 if(m[1]){assert.equal(stack.pop().name,m[2]);continue;}
 const attrs=Object.fromEntries([...m[3].matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map(a=>[a[1],a[2]??true]));assert.ok(!(attrs['wx:else']&&attrs['wx:for']),'else and for must not share a node');
 const n={name:m[2],attrs,children:[]};stack.at(-1).children.push(n);if(!m[4])stack.push(n);
}
assert.equal(stack.length,1);
function val(a,s){if(typeof a!=='string')return a;const m=a.match(/^{{([\s\S]*)}}$/);return m?vm.runInNewContext('('+m[1]+')',s):a.replace(/{{([\s\S]*?)}}/g,(_,x)=>String(vm.runInNewContext('('+x+')',s)));}
function buttons(nodes,s,result=[]){for(const n of nodes){const a=n.attrs;if(a['wx:if']&&!val(a['wx:if'],s))continue;const render=scope=>{if(n.name==='button'&&a.bindtap&&!val(a.disabled,scope))result.push({handler:a.bindtap,dataset:Object.fromEntries(Object.entries(a).filter(([k])=>k.startsWith('data-')).map(([k,v])=>[k.slice(5),val(v,scope)]))});buttons(n.children,scope,result);};if(a['wx:for'])val(a['wx:for'],s).forEach((item,index)=>render({...s,item,index}));else render(s);}return result;}
const bundle=await build({entryPoints:[base+'.ts'],bundle:true,write:false,format:'cjs',platform:'browser',target:'es2018',plugins:[{name:'explicit-simulated-shared-runtime',setup(b){b.onResolve({filter:/family-runtime\.ts$/},()=>({path:'test-runtime',external:true}));}}]});
const copy=x=>structuredClone(x);
function harness(){
 let definition,epoch=0,prepared=false,restUntil=0,now=100000,large=false,id=0;
 const callbacks=[],queries=[],timers=new Map(),intervals=new Map(),navigation=[],toasts=[],budgets=[];
 const fault={setData:0,allSetData:false,delay:false,queryDelay:false,queryFail:false};
 const rects=[0,1,2].map(i=>({left:12+i*101,top:150,width:93,height:144}));
 const runtime={readState:()=>({large}),childBudget(active){budgets.push(active);return {restUntil};},familyClearEpoch:()=>epoch,waterSharePrepared:()=>prepared,prepareWaterShare(e){if(e!==epoch)return false;prepared=true;return true;}};
 const forbidden=()=>{throw Error('Network forbidden in water game');};
 const wx={getWindowInfo:()=>({windowWidth:320,windowHeight:504,screenHeight:568,screenTop:64,statusBarHeight:20,safeArea:{bottom:568}}),pageScrollTo(){},showToast:o=>toasts.push(o),reLaunch:o=>navigation.push(o),request:forbidden,downloadFile:forbidden,uploadFile:forbidden,connectSocket:forbidden,
  createSelectorQuery(){if(fault.queryFail)throw Error('query failure');let cb;const q={selectAll(){return q;},boundingClientRect(f){cb=f;return q;},exec(){const deliver=()=>cb(copy(rects));if(fault.queryDelay)queries.push(deliver);else deliver();return q;}};return q;}};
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
 return {p,tap,action,move,switchTo,event,touch,rects,fault,callbacks,queries,timers,navigation,toasts,budgets,intervals,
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
 h.fault.delay=true;h.p.onResize();assert.equal(h.p._rendering,true);h.clear();h.p.tick();h.flush();assert.equal(h.p.data.view,'prepare');assert.equal(Object.keys(h.p._games).length,0);assert.equal(h.p._rendering,false);h.p.action(old);assert.equal(h.p.data.view,'prepare');
});
test('setData fallback acknowledges full snapshot before unlocking; double failure freezes but tools retries',()=>{
 const h=harness();h.enter();h.tap('choose',{id:'S'});h.tap('choose',{id:'A'});h.fault.setData=1;h.fault.delay=true;h.p.action(h.event({action:'confirm'}));assert.equal(h.p._rendering,true);assert.equal(h.p._numeric,true);assert.deepEqual(copy(h.p.game().state.v),[2,4,0]);h.p.choose(h.event({id:'S'}));assert.equal(h.p._selected,'');h.flush();assert.equal(h.p._rendering,false);assert.equal(h.p.data.numeric,true);
 h.fault.delay=false;h.fault.allSetData=true;h.p.onResize();assert.equal(h.p._fault,true);const frozen=copy(h.p.game());h.p.choose(h.event({id:'S'}));assert.deepEqual(copy(h.p.game()),frozen);h.fault.allSetData=false;h.p.action(h.event({action:'tools'}));assert.equal(h.p._fault,false);assert.equal(h.p.data.tools,true);
});
test('old delayed successful draw cannot acknowledge a newer fallback; hide and unload invalidate callbacks',()=>{
 const h=harness();h.enter();h.fault.delay=true;h.p.onResize();h.advance(1501);assert.equal(h.p._numeric,true);const old=h.callbacks.shift();old();assert.equal(h.p._rendering,true);h.flush();assert.equal(h.p._rendering,false);
 h.p.onResize();h.p.onHide();h.flush();assert.equal(h.p._visible,false);assert.equal(h.p._rendering,false);h.p.onUnload();assert.equal(Object.keys(h.p._games).length,0);
});
test('exit failure rechecks epoch and rest instead of reopening old game',()=>{
 const h=harness();h.enter();h.move('S>A');h.p.home();h.expire();h.navigation.at(-1).fail();assert.equal(h.p.data.view,'rest');assert.deepEqual(copy(h.p.game().state.v),[2,4,0]);h.advance(6000);h.p.tick();h.p.home();h.clear();h.navigation.at(-1).fail();assert.equal(h.p.data.view,'prepare');assert.equal(Object.keys(h.p._games).length,0);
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
