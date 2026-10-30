import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {build} from 'esbuild';
import {bundleMiniProgram} from '../scripts/mini-bundle.mjs';
import {BALANCE_CATALOG} from '../scripts/balance-workshop-design-check.mjs';
import {balanceResult, createBalance} from '../packages/family/balance-workshop.ts';
const base='miniprogram/src/subpackages/balance-workshop/play/play';
const template=fs.readFileSync(base+'.wxml','utf8');
for(const e of template.matchAll(/{{([\s\S]*?)}}/g)) assert.doesNotMatch(e[1], /&(?:amp|lt|gt|quot);/);
function parseTemplate(text) {
  const root = { children: [] }, stack = [root];
  for (const match of text.matchAll(/<(\/)?([a-z][a-z-]*)([^>]*?)(\/?)>/g)) {
    if (match[1]) { assert.equal(stack.pop().name, match[2]); continue; }
    const attrs = Object.fromEntries([...match[3].matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map(m => [m[1], m[2] ?? true]));
    const node = { name: match[2], attrs, children: [] }; stack.at(-1).children.push(node); if (!match[4]) stack.push(node);
  }
  assert.equal(stack.length, 1); return root.children;
}
const templateNodes = parseTemplate(template);
function value(raw, scope) {
  if (typeof raw !== 'string') return raw;
  const whole = raw.match(/^{{([\s\S]*)}}$/);
  if (whole) return vm.runInNewContext('(' + whole[1] + ')', { ...scope });
  return raw.replace(/{{([\s\S]*?)}}/g, (_, expression) => String(vm.runInNewContext('(' + expression + ')', { ...scope })));
}
function visibleButtons(nodes, scope, includeDisabled = false, result = []) {
  let chain = false, matched = false;
  for (const node of nodes) {
    const a = node.attrs; let visible = true;
    if ('wx:if' in a) { chain = true; matched = visible = Boolean(value(a['wx:if'], scope)); }
    else if ('wx:elif' in a) { assert.ok(chain); visible = !matched && Boolean(value(a['wx:elif'], scope)); matched ||= visible; }
    else if ('wx:else' in a) { assert.ok(chain); visible = !matched; matched = true; }
    else { chain = false; matched = false; }
    if (!visible) continue;
    const render = local => {
      const disabled = Boolean(value(a.disabled, local));
      if (node.name === 'button' && a.bindtap && (!disabled || includeDisabled)) result.push({ handler: a.bindtap, disabled,
        dataset: Object.fromEntries(Object.entries(a).filter(([key]) => key.startsWith('data-')).map(([key, v]) => [key.slice(5), value(v, local)])) });
      visibleButtons(node.children, local, includeDisabled, result);
    };
    if ('wx:for' in a) value(a['wx:for'], scope).forEach((item, index) => render({ ...scope, [a['wx:for-item'] || 'item']: item, index })); else render(scope);
  }
  return result;
}
const bundle=await build({entryPoints:[base+'.ts'],bundle:true,write:false,format:'cjs',platform:'browser',target:'es2018',plugins:[{name:'runtime-simulation',setup(b){b.onResolve({filter:/family-runtime\.ts$/},()=>({path:'balance-runtime',external:true}));}}]});
function harness({large=false,queryFault=false,delayed=false,delayedPaint=false,readReason=null}={}) {
 let definition,epoch=0,prepared=false,restUntil=0,now=100000,serial=0;const intervals=new Map(),pending=[],layouts=[],measurements=[],navigation=[],budgetCalls=[];
 const rect={left:12,top:600,width:296,height:64},viewport={windowWidth:320,windowHeight:504,screenHeight:568,screenTop:64,statusBarHeight:20,safeArea:{bottom:568}};
 const snapshotCalls=[]; const fault={queryFault,delayed,delayedPaint,invalidRect:false,readReason,writeFault:false,snapshotFailures:new Set()};
 const runtime={readState:()=>({large:fault.readReason?false:large}),familyClearEpoch:()=>epoch,balancePrepared:()=>prepared,
 prepareBalance(e){if(fault.readReason || e!==epoch || restUntil>now)return false;prepared=true;return true;},
 childBudget(active){budgetCalls.push(active);return fault.readReason?null:{restUntil};},
 readStateChecked(){return fault.readReason?{ok:false,epoch,reason:fault.readReason}:{ok:true,epoch,source:'stored',state:{large,budget:{used:0,active:null,restUntil},limit:10}};},
 readFamilySnapshot(active){snapshotCalls.push({active});budgetCalls.push(active);const reason=fault.readReason || (fault.snapshotFailures.delete(snapshotCalls.length)?'read':null);return reason?{ok:false,epoch,reason}:{ok:true,epoch,state:{large},budget:{restUntil},persisted:!fault.writeFault};}};
 const forbidden=()=>{throw Error('Network/storage/permissions forbidden in this game');};
 const wx={getWindowInfo:()=>viewport,getSystemInfoSync:()=>viewport,reLaunch:o=>navigation.push(o),request:forbidden,downloadFile:forbidden,uploadFile:forbidden,setStorageSync:forbidden,getUserProfile:forbidden,
  createSelectorQuery(){if(fault.queryFault)throw Error('query fault');let callback;const q={select(){return q;},boundingClientRect(cb){callback=cb;return q;},exec(){const value=fault.invalidRect?{...rect,width:NaN}:{...rect},deliver=()=>callback(value);measurements.push(value);if(fault.delayed)pending.push(deliver);else deliver();return q;}};return q;}};
 class Clock extends Date {static now(){return now;}}
 const module={exports:{}};vm.runInNewContext(bundle.outputFiles[0].text,{Page:p=>definition=p,wx,module,exports:module.exports,Date:Clock,require:name=>{assert.equal(name,'balance-runtime');return runtime;},setInterval(fn){const id=++serial;intervals.set(id,fn);return id;},clearInterval:id=>intervals.delete(id)});
 const makePage=()=>{const page={...definition,data:structuredClone(definition.data)};page.setData=(patch,done)=>{Object.assign(page.data,patch);if(done&&fault.delayedPaint)layouts.push(done);else done?.();};page.onLoad();page.onShow();return page;};
 const p=makePage();
 const event=(data={})=>({currentTarget:{dataset:{token:p.data.token,...data}}});
 const buttons=disabled=>visibleButtons(templateNodes,p.data,disabled);
 const invoke=(handler,fields={})=>{const button=buttons(false).find(v=>v.handler===handler&&Object.entries(fields).every(([k,value])=>String(v.dataset[k])===String(value)));assert.ok(button,`${handler} ${JSON.stringify(fields)} must be visible and enabled in actual template`);p[handler]({currentTarget:{dataset:structuredClone(button.dataset)}});};
 const tap=(action,fields={})=>invoke('action',{action,...fields});
 const enter=()=>invoke('prepare');
 const place=(id,x)=>{invoke('select',{id});if(x===null)tap('rack');else invoke('destination',{x});tap('confirm');};
 const choose=id=>{tap('tools');invoke('chooseLevel',{level:id});};
 const touch=(handler,points,changed=points)=>p[handler]({...event(),touches:points.map(([x,y,identifier=1])=>({clientX:x+rect.left,clientY:y+rect.top,identifier})),changedTouches:changed.map(([x,y,identifier=1])=>({clientX:x+rect.left,clientY:y+rect.top,identifier}))});
 return {p,event,buttons,invoke,tap,enter,place,choose,touch,fault,rect,viewport,intervals,pending,layouts,measurements,navigation,budgetCalls,runtime,snapshotCalls,failSnapshot(n){fault.snapshotFailures.add(snapshotCalls.length+n);},
 newPage:makePage,flushLayouts(){for(let i=0;layouts.length;i++){assert.ok(i<20,'layout/measurement must settle without an infinite retry');layouts.shift()();}},
 advance(ms){now+=ms;},expire(){restUntil=now+5000;},clearEpoch(){epoch++;prepared=false;},unprepare(){prepared=false;},setLarge(value){large=value;}};
}

test('平衡Page六关实际WXML按钮主解与B6连续两委托，历史与当前结果分开',()=>{
 const h=harness();h.enter();assert.equal(h.p.data.selected,'B');
 for(const [i,l] of BALANCE_CATALOG.levels.entries()) {
  if(i)h.tap('next');assert.equal(h.p.data.level,i+1);
  for(const a of l.paths.main)if(a.type==='place')h.place(a.id,a.x);else{h.invoke('select',{id:'pivot'});h.invoke('destination',{x:a.p});h.tap('confirm');}
  assert.equal(h.p.data.solved,true);
 }
 h.tap('tools');h.invoke('commission',{task:1});h.tap('tools');
 assert.equal(h.p.data.solved,false);assert.equal(balanceResult(h.p._state,1).balanced,true);assert.match(h.p.data.feedback.join(''),/三块都要添上/);
 h.place('B',1);h.place('C',2);assert.equal(h.p.data.allDone,true);assert.equal(h.p.data.everText,'曾完成 2/2');
 h.place('C',3);assert.equal(h.p.data.solved,false);assert.equal(h.p.data.allDone,true);assert.equal(h.p.data.everText,'曾完成 2/2');
});
test('平衡Page预览合格不记完成，确认一次性，取消/取回/占用均不损坏库存',()=>{
 const h=harness();h.enter();const start=JSON.stringify(h.p._state);h.invoke('destination',{x:2});assert.equal(h.p.data.ready,true);assert.equal(h.p.data.previewing,true);assert.equal(JSON.stringify(h.p._state),start);assert.equal(h.p._ever[0],false);
 h.tap('cancel');assert.equal(h.p.data.previewing,false);assert.equal(JSON.stringify(h.p._state),start);
 h.invoke('destination',{x:2});const old=h.event({action:'confirm'});h.p.action(old);assert.equal(h.p._history.length,1);h.p.action(old);assert.equal(h.p._history.length,1);assert.equal(h.p.data.solved,true);
 h.invoke('select',{id:'A'});assert.equal(h.buttons(true).find(v=>v.handler==='destination'&&v.dataset.x===2).disabled,true);h.p.destination(h.event({x:2}));assert.equal(h.p._state.positions.A,-2);assert.equal(h.p.data.previewing,false);
 h.tap('rack');assert.equal(h.p._state.positions.A,-2);h.tap('confirm');assert.equal(h.p._state.positions.A,null);assert.equal(h.p.data.solved,false);assert.equal(h.p._ever[0],true);
});
test('平衡Page最终松手重新算孔，不沿用最后move；松手只试摆；多指start取消并重绘正式层',()=>{
 const h=harness();h.enter();const from=148,unit=(h.rect.width-48)/8;
 h.touch('touchStart',[[from,24]]);h.touch('touchMove',[[from+unit,24]]);assert.equal(h.p._preview.positions.B,1);
 h.touch('touchEnd',[],[[from+2*unit,24]]);assert.equal(h.p._preview.positions.B,2);assert.equal(h.p._state.positions.B,null);assert.equal(h.p.data.ready,true);assert.equal(h.p.data.dragging,false);
 h.tap('confirm');assert.equal(h.p._state.positions.B,2);
 h.advance(400);h.touch('touchStart',[[from,24]]);h.touch('touchMove',[[from+unit,24]]);assert.ok(h.p._preview);h.touch('touchStart',[[from+unit,24],[from,24,2]]);
 assert.equal(h.p._preview,null);assert.equal(h.p._gesture,null);assert.equal(h.p.data.layers.length,1);assert.equal(h.p.data.layers[0].preview,false);assert.equal(h.p._state.positions.B,2);
});
test('平衡Page无move的最终横移可试摆，最终越界/离轨/多指/纵滑不留预览',()=>{
 const h=harness();h.enter();const from=148,unit=(h.rect.width-48)/8;
 h.touch('touchStart',[[from,24]]);h.touch('touchEnd',[],[[from+2*unit,24]]);assert.equal(h.p._preview.positions.B,2);h.tap('cancel');
 for(const [x,y,remaining] of [[500,24,[]],[from+unit,150,[]],[from+unit,24,[[from,24,2]]]]) {
  h.touch('touchStart',[[from,24]]);h.touch('touchMove',[[from+unit,24]]);h.touch('touchEnd',remaining,[[x,y]]);assert.equal(h.p._state.positions.B,null);assert.equal(h.p._preview,null);
 }
 h.touch('touchStart',[[from,24]]);h.touch('touchEnd',[],[[from+unit,24],[from,24,2]]);assert.equal(h.p._preview,null);
 h.touch('touchStart',[[from,24]]);h.touch('touchMove',[[from,40]]);assert.equal(h.p._gesture,null);assert.equal(h.p.data.dragging,false);
});
test('平衡Page旧token不能污染新关/新手势，同触摸ID也拒绝',()=>{
 const h=harness();h.enter();const old=h.event();h.choose(4);h.invoke('select',{id:'pivot'});h.touch('touchStart',[[148,24]]);const gesture=h.p._gesture;
 const stale={...old,touches:[{identifier:1,clientX:190,clientY:624}],changedTouches:[{identifier:1,clientX:190,clientY:624}]};
 h.p.touchMove(stale);h.p.touchEnd({...stale,touches:[]});h.p.touchCancel(stale);assert.equal(h.p._gesture,gesture);assert.equal(h.p._preview,null);
 h.touch('touchEnd',[],[[117,24]]);assert.equal(h.p._preview.p,-1);assert.equal(h.p._state.p,0);h.tap('confirm');assert.equal(h.p._state.p,-1);
});
test('平衡Page撤销恢复全状态，重摆保留历史且只重置本关，选关保留内存',()=>{
 const h=harness();h.enter();h.place('B',2);h.choose(4);h.invoke('select',{id:'pivot'});h.invoke('destination',{x:-1});h.tap('confirm');
 assert.equal(h.p.data.solved,true);h.place('A',-1);assert.match(h.p.data.selectedText,/在支点上，距0格/);h.tap('undo');assert.equal(h.p._state.positions.A,-3);assert.equal(h.p._state.p,-1);h.tap('undo');assert.equal(h.p._state.p,0);
 h.choose(1);assert.equal(h.p._state.positions.B,2);for(let n=0;n<24;n++)h.place('B',n%2?2:1);assert.equal(h.p._history.length,20);
 h.tap('tools');h.tap('reset');assert.equal(h.p._history.length,0);assert.equal(h.p._state.positions.B,null);assert.equal(h.p._ever[0],true);
 h.choose(4);assert.equal(h.p._state.positions.A,-3);assert.equal(h.p._state.p,0);
});
test('平衡Page测量失败/无效矩形降级，六关按钮照常可解，恢复不丢状态',()=>{
 const h=harness({queryFault:true});h.enter();assert.equal(h.p.data.geometryError,true);
 for(const [i,l] of BALANCE_CATALOG.levels.entries()){
  if(i)h.choose(i+1);
  for(const a of l.paths.main)if(a.type==='place')h.place(a.id,a.x);else{h.invoke('select',{id:'pivot'});h.invoke('destination',{x:a.p});h.tap('confirm');}
  assert.equal(h.p.data.solved,true);assert.ok(h.p.data.details.length);assert.equal(h.p.data.geometryError,true);
 }
 const before=JSON.stringify(h.p._state);h.fault.queryFault=false;h.fault.invalidRect=true;h.tap('retry');assert.equal(h.p.data.geometryError,true);
 h.fault.invalidRect=false;h.tap('retry');assert.equal(h.p.data.geometryError,false);assert.equal(JSON.stringify(h.p._state),before);
});
test('平衡Page陈旧异步尺寸、resize、滚动和后台只保留正式状态',()=>{
 const h=harness();h.enter();h.place('B',1);h.fault.delayed=true;h.p.measureRail();const stale=h.pending.splice(0);h.p.onResize();const latest=h.pending.splice(0);h.fault.delayed=false;latest.forEach(fn=>fn());const rect=h.p._rail;stale.forEach(fn=>fn());assert.equal(h.p._rail,rect);
 h.invoke('destination',{x:2});h.p.onHide();assert.equal(h.p._preview,null);assert.equal(h.intervals.size,0);h.p.onShow();assert.equal(h.p._state.positions.B,1);assert.equal(h.p.data.previewing,false);
 h.touch('touchStart',[[148,24]]);h.touch('touchMove',[[179,24]]);h.rect.top-=100;h.p.onPageScroll();assert.equal(h.p._preview,null);assert.equal(h.p._rail.top,500);
 h.p.onUnload();assert.equal(h.p._state,null);assert.equal(Object.keys(h.p._saved).length,0);
});
test('平衡Page预算面板仍计时、真实休息守卫、epoch/准备失效清全部内存',()=>{
 const h=harness();h.enter();h.place('B',1);h.tap('tools');h.p.tick();assert.equal(h.budgetCalls.at(-1),true);h.tap('tools');h.invoke('destination',{x:2});
 h.expire();h.p.action(h.event({action:'confirm'}));assert.equal(h.p.data.view,'rest');assert.equal(h.p._state.positions.B,1);assert.equal(h.p._preview,null);
 h.advance(6000);h.p.tick();assert.equal(h.p.data.view,'play');const readCount=h.snapshotCalls.length;h.clearEpoch();h.p.tick();assert.equal(h.p.data.view,'unavailable');assert.equal(h.p._expired,true);assert.equal(h.snapshotCalls.length,readCount);assert.equal(h.p._state,null);assert.equal(h.p._history.length,0);assert.equal(Object.keys(h.p._saved).length,0);h.invoke('retryRead');assert.equal(h.p.data.view,'prepare');
 h.enter();h.unprepare();h.p.tick();assert.equal(h.p.data.view,'prepare');assert.equal(h.p._state,null);
});
test('平衡Page退出失败重新核预算，重复/后台/旧epoch失败不能复活',()=>{
 const h=harness();h.enter();h.p.home(h.event());assert.equal(h.p.data.view,'exit-pending');assert.equal(h.intervals.size,0);h.expire();h.navigation.at(-1).fail();assert.equal(h.p.data.view,'rest');assert.equal(h.intervals.size,1);
 h.navigation.at(-1).fail();assert.equal(h.intervals.size,1);h.p.home(h.event());const old=h.navigation.at(-1).fail;h.p.onHide();old();assert.equal(h.p._visible,false);assert.equal(h.intervals.size,0);
 h.p.onShow();h.p.home(h.event());h.clearEpoch();h.navigation.at(-1).fail();assert.equal(h.p._leaving,false);assert.equal(h.p.data.view,'unavailable');assert.equal(h.p._expired,true);assert.equal(h.p._state,null);assert.ok(h.buttons(false).some(b=>b.handler==='home'));assert.equal(h.intervals.size,0);h.invoke('retryRead');assert.equal(h.p.data.view,'rest');assert.equal(h.intervals.size,1);
});
test('平衡Page窄屏至宽屏大字、相邻配重和孔位宽度，独立正常分包仅引用唯一facade',async()=>{
 const h=harness();h.enter();h.choose(6);
 for(const [width,height] of [[240,532],[300,532],[301,532],[320,504],[375,603],[430,868]])for(const large of [false,true]){
  h.viewport.windowWidth=width;h.viewport.windowHeight=height;h.rect.width=Math.min(width-24,406);h.setLarge(large);h.p.onResize();assert.equal(h.p.data.width,h.rect.width);assert.equal(h.p.data.large,large);
  const cols=width<=300?2:4,buttonWidth=(h.p.data.width-8*(cols-1))/cols;assert.ok(buttonWidth>=48);assert.ok((large?44:36)+16<=buttonWidth);
  h.p._state={level:6,p:0,positions:{F:-4,A:2,B:3,C:4}};h.p.paint();const loads=h.p.data.layers[0].loads;const left=loads.map(v=>Number(v.style.match(/left:([\d.-]+)px/)[1])).sort((a,b)=>a-b);for(let i=1;i<left.length;i++)assert.ok(left[i]-left[i-1]>=(width<=300?22:28));
 }
 const css=fs.readFileSync(base+'.wxss','utf8');assert.match(css,/min-height:48px/);assert.match(css,/align-items:center;justify-content:center/);assert.match(css,/font-size:22px/);assert.match(css,/bw-slot-note\{height:24px/);assert.match(css,/bw-pivot-space\{min-height:76px/);assert.doesNotMatch(css,/height:\s*(?:568|504|1088)px/);assert.ok(!template.includes('catchtouchmove'));assert.ok(template.startsWith('<page-meta page-style="{{dragging?'));
 const source=path.resolve('miniprogram/src'),outdir=path.resolve('artifacts/balance-workshop-20261023/isolated/subpackages/balance-workshop');
 const result=await bundleMiniProgram({entryPoints:[path.resolve(base+'.ts')],outbase:path.resolve('miniprogram/src/subpackages/balance-workshop'),outdir,bridge:{source:path.join(source,'lib/family-runtime.ts'),target:path.resolve(outdir,'../../lib/family-runtime.js'),mainLib:path.join(source,'lib'),mainOutputs:new Set([path.resolve(outdir,'../../lib/family-runtime.js')])}});
 assert.ok(!Object.keys(result.metafile.inputs).some(v=>v.startsWith('miniprogram/src/lib/')));assert.ok(result.files.reduce((n,v)=>n+Buffer.byteLength(v.contents),0)<96*1024);
});

test('平衡Page准备与休息页退出失败有可见反馈；刷新清摆法但重新核真实休息',()=>{
 const h=harness();h.p.home(h.event());h.navigation.at(-1).fail();assert.match(h.p.data.notice,/没退出成功/);assert.equal(h.p.data.view,'prepare');
 h.enter();h.place('B',1);h.expire();h.p.onUnload();h.p.onShow();assert.equal(h.p.data.view,'rest');assert.equal(h.p._state.positions.B,null);assert.ok(h.budgetCalls.includes(false));
});

test('平衡Page旧B6第二委托在新epoch已重新准备时，回到第一关不会保留无效委托索引',()=>{
 const h=harness();h.enter();h.choose(6);h.tap('tools');h.invoke('commission',{task:1});h.tap('tools');h.p.onHide();h.clearEpoch();assert.equal(h.runtime.prepareBalance(1),true);h.p.onShow();assert.equal(h.p.data.level,1);assert.equal(h.p.data.task,0);assert.equal(h.p.data.selected,'B');assert.equal(h.p._state.positions.B,null);
});

// Independent review B1/B2: assert the visible recovery/action, not only private flags.
test('平衡Page旧epoch退出失败只本地解锁，显式重试后才读取新准备页',()=>{
 const h=harness();h.enter();h.place('B',1);h.p.home(h.event());const fail=h.navigation.at(-1).fail;h.clearEpoch();const reads=h.snapshotCalls.length;fail();
 assert.equal(h.p.data.view,'unavailable');assert.equal(h.p._expired,true);assert.equal(h.p._leaving,false);assert.equal(h.p._state,null);assert.equal(h.p._epoch,0);assert.equal(h.p._history.length,0);assert.equal(Object.keys(h.p._saved).length,0);assert.equal(h.intervals.size,0);assert.equal(h.snapshotCalls.length,reads);
 assert.match(h.p.data.notice,/没退出成功/);assert.ok(h.buttons(false).some(b=>b.handler==='home'));assert.ok(h.buttons(false).some(b=>b.handler==='retryRead'));
 const token=h.p.data.token;fail();assert.equal(h.p.data.token,token);assert.equal(h.intervals.size,0);assert.equal(h.snapshotCalls.length,reads);
 h.invoke('retryRead');assert.equal(h.p.data.view,'prepare');assert.equal(h.p._epoch,1);h.invoke('home');assert.equal(h.navigation.length,2);assert.equal(h.p.data.view,'exit-pending');
});
test('平衡Page新epoch已准备也不由旧fail创建新局，显式重试才按新预算重建',()=>{
 for(const rest of [false,true]) {
  const h=harness();h.enter();h.choose(6);h.place('A',4);h.place('B',2);h.tap('tools');h.invoke('commission',{task:1});h.tap('tools');h.p.home(h.event());h.clearEpoch();assert.equal(h.runtime.prepareBalance(1),true);if(rest)h.expire();const reads=h.snapshotCalls.length;h.navigation.at(-1).fail();
  assert.equal(h.p._leaving,false);assert.equal(h.p._expired,true);assert.equal(h.p._epoch,0);assert.equal(h.p._state,null);assert.equal(h.p.data.view,'unavailable');assert.equal(h.intervals.size,0);assert.equal(h.snapshotCalls.length,reads);assert.match(h.p.data.notice,/没退出成功/);
  h.invoke('retryRead');assert.equal(h.p._epoch,1);assert.equal(h.p._state.level,1);assert.equal(h.p._state.positions.B,null);assert.equal(h.p.data.task,0);assert.equal(h.p.data.selected,'B');assert.equal(h.p._ever.filter(Boolean).length,0);assert.equal(h.p.data.view,rest?'rest':'play');assert.ok(h.buttons(false).some(b=>b.handler==='home'));assert.equal(h.intervals.size,1);
 }
});
test('平衡Page旧请求的失败不能取消新请求，新epoch隐藏页也不由旧失败回调重建',()=>{
 const h=harness();h.enter();h.p.home(h.event());const old=h.navigation.at(-1).fail;h.p.onHide();h.clearEpoch();old();assert.equal(h.p._visible,false);assert.equal(h.intervals.size,0);
 h.p.onShow();h.invoke('home');const current=h.navigation.at(-1).fail,token=h.p.data.token;old();assert.equal(h.p.data.view,'exit-pending');assert.equal(h.p.data.token,token);assert.equal(h.intervals.size,0);
 current();assert.equal(h.p.data.view,'prepare');assert.ok(h.buttons(false).some(b=>b.handler==='home'));assert.equal(h.intervals.size,1);
});
test('平衡Page跳关只完成B6两委托时，动作与进度文案只表达本关完成',()=>{
 const h=harness();h.enter();h.choose(6);h.place('A',4);h.place('B',2);h.tap('tools');h.invoke('commission',{task:1});h.tap('tools');h.place('B',1);h.place('C',2);
 assert.equal(h.p.data.allDone,true);assert.deepEqual(Array.from(h.p.data.levels.filter(l=>l.ever),l=>l.id),[6]);
 const label=template.match(/<button wx:else[^>]*data-action="tools"[^>]*>([\s\S]*?)<\/button>/)?.[1];assert.ok(label);assert.equal(value(label,h.p.data),'选关再试');assert.doesNotMatch(template,/六关都试过了/);assert.match(template,/本关两份委托都曾完成/);
});

test('平衡Page确认行附近的反馈随试摆/确认/取消/失衡/撤销和占用拒绝同步',()=>{
 const h=harness();h.enter();assert.ok(Array.isArray(h.p.data.localFeedback),'confirmation needs local feedback');assert.match(h.p.data.localFeedback.join('；'),/先选一个孔试摆，再点放下/);
 const topBefore=JSON.stringify(h.p.data.feedback);h.invoke('destination',{x:2});assert.equal(JSON.stringify(h.p.data.feedback),topBefore);assert.match(h.p.data.localFeedback.join('；'),/B.*右二.*尚未放下/);assert.equal(h.p._state.positions.B,null);assert.doesNotMatch(h.p.data.localFeedback.join('；'),/当前委托已摆好/);
 h.tap('confirm');assert.match(h.p.data.localFeedback.join('；'),/B已放在右二/);assert.match(h.p.data.localFeedback.join('；'),/梁平了.*当前委托已摆好/);assert.match(h.p.data.feedback.join('；'),/梁平了/);assert.doesNotMatch(h.p.data.localFeedback.join('；'),/先选.*孔/);
 h.invoke('destination',{x:1});h.tap('cancel');assert.match(h.p.data.localFeedback.join('；'),/取消.*原位/);assert.match(h.p.data.localFeedback.join('；'),/梁平了/);assert.doesNotMatch(h.p.data.localFeedback.join('；'),/尚未放下/);
 h.invoke('destination',{x:1});h.tap('confirm');assert.match(h.p.data.localFeedback.join('；'),/B已放在右一/);assert.match(h.p.data.localFeedback.join('；'),/左边.*下沉/);assert.doesNotMatch(h.p.data.localFeedback.join('；'),/当前委托已摆好/);
 h.tap('undo');assert.match(h.p.data.localFeedback.join('；'),/已撤销/);assert.match(h.p.data.localFeedback.join('；'),/梁平了.*当前委托已摆好/);
 h.invoke('select',{id:'A'});h.p.destination(h.event({x:2}));assert.match(h.p.data.localFeedback.join('；'),/右二已有B.*A.*原位/);assert.doesNotMatch(h.p.data.localFeedback.join('；'),/占用、不可用，或/);
 assert.ok(template.indexOf('id="balanceLocalFeedback"')>template.indexOf('id="balanceRail"'),'local result must stay beside confirmation, below the drag rail');assert.match(template,/wx:for="{{localFeedback}}"/);
});
test('平衡Page孔位短状态与可访问原因保留，标准/大字两排和支点区等高且减少空占',()=>{
 const h=harness();h.enter();h.choose(2);h.invoke('select',{id:'B'});
 const unavailable=h.p.data.slots.find(v=>v.x===-4);assert.equal(unavailable.reason,'不可用');assert.match(unavailable.accessibilityLabel,/本关.*B.*不能/);h.p.destination(h.event({x:-4}));assert.match(h.p.data.localFeedback.join('；'),/本关.*B.*不能/);
 h.choose(1);const occupied=h.p.data.slots.find(v=>v.x===-2);assert.equal(occupied.reason,'已有A');assert.match(occupied.accessibilityLabel,/已有A/);
 const css=fs.readFileSync(base+'.wxss','utf8');assert.match(css,/bw-slot-note\{height:24px/);assert.match(css,/large \.bw-slot-note\{height:28px/);assert.match(css,/bw-pivot-space\{min-height:76px/);assert.match(css,/large \.bw-pivot-space\{min-height:80px/);assert.doesNotMatch(css,/bw-slot-note\{min-height:56px|bw-pivot-space\{min-height:108px/);
 for(const large of [false,true])for(const width of [320,375,430]) {const note=large?28:24,row=48+4+note,total=2*row+8;assert.equal(total,row+8+(large?80:76));assert.equal(224-total,large?56:64);const col=(Math.min(width-24,406)-24)/4;for(const s of h.p.data.slots)assert.ok(s.reason.length*(large?22:18)<=col);}
 h.choose(4);h.invoke('select',{id:'pivot'});assert.equal(h.p.data.slots.length,3);h.invoke('select',{id:'A'});assert.equal(h.p.data.slots.length,8);assert.match(css,/bw-slots\{[^}]*gap:8px/);
 assert.match(template,/aria-label="{{item.accessibilityLabel}}"/);assert.match(template,/梁下看孔位，配重上看份重/);assert.doesNotMatch(template,/圆片看份重|放下按钮才可用/);
});

test('平衡Page选中按钮的大字盒模型不增加高度，仍有清楚的选中描边',()=>{
 const css=fs.readFileSync(base+'.wxss','utf8'),selected=css.match(/\.bw button\.selected\{([^}]+)\}/)?.[1];assert.ok(selected);assert.match(selected,/border:2px solid/);assert.match(selected,/box-shadow:inset 0 0 0 1px/);assert.equal(28+2*8+2*2,48);
});

// Shared read-failure contract: these use explicit failure snapshots, not an always-valid budget mock.
test('平衡Page冷启动读取未知不抛错、不授予许可，保留可见重试与退出',()=>{
 const h=harness({large:true,readReason:'read'});assert.equal(h.p.data.view,'unavailable');assert.equal(h.p._state,null);assert.equal(h.runtime.balancePrepared(),false);assert.ok(h.buttons(false).some(v=>v.handler==='retryRead'));assert.ok(h.buttons(false).some(v=>v.handler==='home'));assert.match(h.p.data.readMessage,/读取/);
 h.p.prepare(h.event());assert.equal(h.p._state,null);assert.equal(h.runtime.balancePrepared(),false);
 h.invoke('home');h.navigation.at(-1).fail();assert.equal(h.p._leaving,false);assert.equal(h.p.data.view,'unavailable');assert.match(h.p.data.notice,/没退出成功/);assert.match(h.p.data.readMessage,/读取/);assert.ok(h.buttons(false).some(v=>v.handler==='home'));
 h.fault.readReason=null;h.expire();h.invoke('retryRead');assert.equal(h.p.data.view,'rest');assert.equal(h.p._state,null);h.advance(6000);h.p.tick();assert.equal(h.p.data.view,'prepare');h.enter();assert.equal(h.p.data.view,'play');assert.equal(h.p.data.large,true);
});
test('平衡Page热会话read/invalid/conflict保留六关正式布局历史，取消预览，恢复遵守真实休息与新字号',()=>{
 for(const reason of ['read','invalid','conflict']){
  const h=harness();h.enter();for(const [i,l] of BALANCE_CATALOG.levels.entries()){if(i)h.tap('next');for(const a of l.paths.main)if(a.type==='place')h.place(a.id,a.x);else{h.invoke('select',{id:'pivot'});h.invoke('destination',{x:a.p});h.tap('confirm');}}assert.equal(Object.keys(h.p._saved).length,5);h.tap('tools');h.invoke('commission',{task:1});h.tap('tools');h.invoke('select',{id:'C'});h.invoke('destination',{x:1});const old=h.event({action:'confirm'});
  const saved=JSON.stringify([h.p._state,h.p._history,h.p._saved,h.p._ever,h.p.data.task]);h.fault.readReason=reason;assert.doesNotThrow(()=>h.p.tick());assert.equal(h.p.data.view,'unavailable');assert.equal(h.p._preview,null);assert.equal(h.runtime.balancePrepared(),true);assert.equal(JSON.stringify([h.p._state,h.p._history,h.p._saved,h.p._ever,h.p.data.task]),saved);
  h.p.action(old);assert.equal(JSON.stringify([h.p._state,h.p._history,h.p._saved,h.p._ever,h.p.data.task]),saved);h.setLarge(true);h.p.onResize();assert.equal(h.p.data.large,false);assert.equal(h.p.data.view,'unavailable');
  h.expire();h.fault.readReason=null;h.invoke('retryRead');assert.equal(h.p.data.view,'rest');assert.equal(h.p.data.large,true);assert.equal(JSON.stringify([h.p._state,h.p._history,h.p._saved,h.p._ever,h.p.data.task]),saved);h.advance(6000);h.p.tick();assert.equal(h.p.data.view,'play');assert.equal(h.p._state.level,6);assert.equal(h.p.data.task,1);
 }
});
test('平衡Page恢复时第二个完整snapshot失败仍未知，不把首次读取的偏好拼成权限',()=>{
 const h=harness();assert.equal(h.runtime.prepareBalance(0),true);h.failSnapshot(2);const before=h.snapshotCalls.length;h.p.tick();assert.equal(h.p.data.view,'unavailable');assert.equal(h.p._state,null);assert.deepEqual(h.snapshotCalls.slice(before).map(v=>v.active),[false,true]);
 h.invoke('retryRead');assert.equal(h.p.data.view,'play');assert.equal(h.p._state.level,1);h.invoke('destination',{x:2});const state=JSON.stringify(h.p._state),old=h.event({action:'confirm'});h.failSnapshot(1);h.p.action(old);assert.equal(h.p.data.view,'unavailable');assert.equal(JSON.stringify(h.p._state),state);assert.equal(h.p._preview,null);h.invoke('retryRead');h.p.action(old);assert.equal(JSON.stringify(h.p._state),state);
});
test('平衡Page已可信读取但预算写失败可继续，不伪称保存，null纯结算不抛错',()=>{
 const h=harness();h.enter();h.fault.writeFault=true;h.p.tick();assert.equal(h.p.data.view,'play');assert.equal(h.p.data.budgetPending,true);h.place('B',2);assert.equal(h.p.data.solved,true);assert.ok(template.includes('{{budgetPending &&'));
 h.fault.readReason='read';assert.doesNotThrow(()=>h.p.onHide());h.p.onShow();assert.equal(h.p.data.view,'unavailable');assert.equal(h.p._state.positions.B,2);h.fault.readReason=null;h.fault.writeFault=false;h.invoke('retryRead');assert.equal(h.p.data.budgetPending,false);assert.equal(h.p._state.positions.B,2);
});
test('平衡Page读取失败不解锁新导航owner，当前可见退出失败仍能释放并重试',()=>{
 const h=harness();h.enter();h.place('B',1);h.invoke('home');const old=h.navigation.at(-1).fail;h.fault.readReason='read';h.p.onResize();old();assert.equal(h.p.data.view,'unavailable');assert.equal(h.p._leaving,false);assert.equal(h.p._state.positions.B,1);assert.match(h.p.data.notice,/没退出成功/);
 h.invoke('home');const current=h.navigation.at(-1).fail,token=h.p.data.token;old();assert.equal(h.p.data.view,'exit-pending');assert.equal(h.p._leaving,true);assert.equal(h.p.data.token,token);current();assert.equal(h.p.data.view,'unavailable');assert.ok(h.buttons(false).some(v=>v.handler==='home'));
 h.invoke('home');h.clearEpoch();h.navigation.at(-1).fail();assert.equal(h.p.data.view,'unavailable');assert.equal(h.p._expired,true);assert.equal(h.p._epoch,0);assert.equal(h.p._state,null);assert.equal(h.p._leaving,false);h.invoke('retryRead');assert.equal(h.p._epoch,1);assert.equal(h.p.data.view,'unavailable');assert.equal(h.p._expired,false);
});
test('平衡Page旧尺寸回调在恢复新session后不会先读取并使当前会话失效',()=>{
 const h=harness();h.enter();h.fault.delayed=true;h.p.measureRail();const stale=h.pending.splice(0);h.fault.readReason='read';h.p.tick();h.fault.readReason=null;h.invoke('retryRead');h.fault.readReason='read';const n=h.snapshotCalls.length,token=h.p.data.token;stale.forEach(fn=>fn());assert.equal(h.snapshotCalls.length,n);assert.equal(h.p.data.token,token);assert.equal(h.p.data.view,'play');
});

test('平衡Page可信自动恢复/真实休息结束后重新测量拖把手，不停在永久读取尺寸中',()=>{
 const h=harness();h.enter();h.fault.readReason='read';h.p.tick();assert.equal(h.p._rail,null);h.fault.readReason=null;h.p.tick();assert.equal(h.p.data.view,'play');assert.ok(h.p._rail);assert.equal(h.p.data.measuring,false);
 h.expire();h.p.tick();assert.equal(h.p.data.view,'rest');assert.equal(h.p._rail,null);h.advance(6000);h.p.tick();assert.equal(h.p.data.view,'play');assert.ok(h.p._rail);
});

// Execute actual normal-package outputs and one actual shared facade in one VM.
// Storage, clock, window queries and navigation below are synthetic only.
const realSource=path.resolve('miniprogram/src'),realOut=path.resolve('artifacts/balance-workshop-20261023/shared-read-r3/runtime-bundle');
const realMain=await bundleMiniProgram({entryPoints:[path.join(realSource,'lib/family-runtime.ts'),path.join(realSource,'lib/family.ts')],outbase:realSource,outdir:realOut,define:{__FAMILY_REVIEWED__:'false'}});
const realFacade=path.join(realOut,'lib/family-runtime.js');
const realGame=await bundleMiniProgram({entryPoints:[path.resolve(base+'.ts')],outbase:path.resolve('miniprogram/src/subpackages/balance-workshop'),outdir:path.join(realOut,'subpackages/balance-workshop'),bridge:{source:path.join(realSource,'lib/family-runtime.ts'),target:realFacade,mainLib:path.join(realSource,'lib'),mainOutputs:new Set(realMain.files.map(v=>path.resolve(v.path)))}});
assert.ok(!Object.keys(realGame.metafile.inputs).some(v=>path.resolve(v).startsWith(path.join(realSource,'lib')+path.sep)),'actual subpackage must share main facade');
const realOutputs=new Map([...realMain.files,...realGame.files].map(v=>[path.resolve(v.path),v.contents]));
const fixtureRecord=(extra={})=>({ready:true,playReady:true,role:'parent',age:'preschool',large:true,soundEnabled:true,limit:10,stories:{synthetic:{kind:'fixture'}},favorites:[],gardenLayout:Array(9).fill(null),budget:{used:0,active:null,restUntil:0},...extra});
function realHarness({record=fixtureRecord(),read=false,write=false,prepared=false,failSnapshotStart=false}={}) {
 const storage=new Map([['family-play:v1',structuredClone(record)]]),fault={read,write,failReads:new Set()};let now=1000,definition,serial=0,reads=0,writes=0;
 const cache=new Map(),intervals=new Map(),navigation=[],pending=[];const viewport={windowWidth:375,windowHeight:603,screenHeight:667,screenTop:64,statusBarHeight:20,safeArea:{bottom:667}};
 const frames=[];const wx={env:{USER_DATA_PATH:'/synthetic'},getFileSystemManager:()=>({accessSync(){throw Error('synthetic missing');},unlinkSync(){throw Error('No actual files');}}),
  getStorageSync(key){reads++;if(fault.read||fault.failReads.delete(reads))throw Error('synthetic read failure');return structuredClone(storage.get(key));},
  setStorageSync(key,value){writes++;if(fault.write)throw Error('synthetic write failure');storage.set(key,structuredClone(value));},removeStorageSync:key=>storage.delete(key),showToast(){},
  getWindowInfo:()=>viewport,getSystemInfoSync:()=>viewport,reLaunch:o=>navigation.push(o),
  createSelectorQuery(){let callback;const q={select(){return q;},boundingClientRect(cb){callback=cb;return q;},exec(){callback({left:12,top:600,width:351,height:64});return q;}};return q;}};
 class Clock extends Date {static now(){return now;}}
 const context=vm.createContext({wx,Page:d=>definition=d,Date:Clock,requestAnimationFrame:fn=>{frames.push(fn);return frames.length;},cancelAnimationFrame(){},setInterval(fn){const n=++serial;intervals.set(n,fn);return n;},clearInterval:n=>intervals.delete(n)});
 function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file).exports;assert.ok(realOutputs.has(file),'require must stay inside actual bundle closure');const module={exports:{}};cache.set(file,module);const run=vm.runInContext('(function(module,exports,require){'+realOutputs.get(file)+'\n})',context);run(module,module.exports,id=>load(path.resolve(path.dirname(file),id)));return module.exports;}
 const api=load(realFacade),owner=load(path.join(realOut,'lib/family.js'));assert.equal(owner.familyClearEpoch,api.familyClearEpoch);assert.equal(owner.readFamilySnapshot,api.readFamilySnapshot);assert.equal(typeof api.readFamilySnapshot,'function');if(prepared)assert.equal(api.prepareBalance(api.familyClearEpoch()),true);if(failSnapshotStart)fault.failReads.add(reads+2);
 load(path.join(realOut,'subpackages/balance-workshop/play/play.js'));const p={...definition,data:structuredClone(definition.data)};p.setData=(patch,done)=>{Object.assign(p.data,patch);done?.();};p.onLoad();p.onShow();
 const event=(fields={})=>({currentTarget:{dataset:{token:p.data.token,...fields}}});
 const buttons=()=>visibleButtons(templateNodes,p.data,false);
 const invoke=(handler,fields={})=>{const b=buttons().find(v=>v.handler===handler&&Object.entries(fields).every(([k,x])=>String(v.dataset[k])===String(x)));assert.ok(b,handler+' must be visible and enabled');p[handler]({currentTarget:{dataset:structuredClone(b.dataset)}});};
 const tap=action=>invoke('action',{action}),place=(id,x)=>{invoke('select',{id});invoke('destination',{x});tap('confirm');};
 const touch=(handler,points,changed=points)=>p[handler]({...event(),touches:points.map(([clientX,clientY,identifier=7])=>({clientX,clientY,identifier})),changedTouches:changed.map(([clientX,clientY,identifier=7])=>({clientX,clientY,identifier}))});
 return {p,api,owner,storage,fault,cache,intervals,navigation,event,buttons,invoke,tap,place,touch,frames,enter:()=>invoke('prepare'),pending,advance(ms){now+=ms;},stats(){return {reads,writes,now};}};
}
test('平衡真实bundle冷读失败与双故障零默认写入，保留记录且可退出；只写失败可信可玩',()=>{
 for(const write of [false,true]){
  const original=fixtureRecord({budget:{used:600000,active:null,restUntil:61000}}),h=realHarness({record:original,read:true,write});assert.equal(h.p.data.view,'unavailable');assert.equal(h.p._state,null);assert.equal(h.stats().writes,0);assert.equal(h.api.prepareBalance(0),false);assert.equal(h.api.balancePrepared(),false);assert.deepEqual(h.storage.get('family-play:v1'),original);
  h.invoke('home');h.navigation.at(-1).fail();assert.equal(h.p._leaving,false);assert.equal(h.p.data.view,'unavailable');assert.ok(h.buttons().some(v=>v.handler==='home'));assert.equal(h.stats().writes,0);
  h.fault.read=false;h.invoke('retryRead');assert.equal(h.p.data.view,'rest');assert.equal(h.p.data.large,true);assert.equal(h.storage.get('family-play:v1').budget.restUntil,61000);assert.deepEqual(h.storage.get('family-play:v1').stories,original.stories);
 }
 const h=realHarness({write:true});assert.equal(h.p.data.view,'prepare');h.enter();assert.equal(h.p.data.view,'play');assert.equal(h.p.data.budgetPending,true);h.place('B',2);assert.equal(h.p.data.solved,true);h.fault.write=false;h.p.tick();assert.equal(h.p.data.budgetPending,false);assert.deepEqual(h.storage.get('family-play:v1').stories,fixtureRecord().stories);
 assert.equal(h.cache.get(realFacade).exports,h.api);
});
test('平衡真实bundle热读取故障暂停3秒结算且不补算10秒不可用间隔，正式布局/偏好故事保留',()=>{
 const h=realHarness();h.enter();h.place('B',1);const formal=JSON.stringify([h.p._state,h.p._history,h.p._saved,h.p._ever]);h.advance(3000);h.fault.read=true;h.fault.write=true;const before=h.stats().writes;h.p.tick();assert.equal(h.p.data.view,'unavailable');assert.equal(h.p.data.large,true);assert.equal(h.api.balancePrepared(),true);assert.equal(h.api.prepareBalance(0),false);assert.equal(h.api.balancePrepared(),true);assert.equal(h.stats().writes,before);assert.equal(JSON.stringify([h.p._state,h.p._history,h.p._saved,h.p._ever]),formal);
 h.advance(10000);h.p.tick();h.p.onHide();h.p.onShow();assert.equal(h.p.data.view,'unavailable');assert.equal(h.stats().writes,before);
 const raw=h.storage.get('family-play:v1');h.storage.set('family-play:v1',{...raw,role:'caregiver',large:false,stories:{...raw.stories,second:{kind:'new-fixture'}}});h.fault.read=false;h.invoke('retryRead');assert.equal(h.p.data.view,'play');assert.equal(h.p.data.large,false);assert.equal(h.p.data.budgetPending,true);h.fault.write=false;h.p.tick();assert.equal(h.p.data.budgetPending,false);assert.equal(h.storage.get('family-play:v1').budget.used,3000);assert.equal(JSON.stringify([h.p._state,h.p._history,h.p._saved,h.p._ever]),formal);
 h.advance(2000);h.p.onHide();assert.equal(h.storage.get('family-play:v1').budget.used,5000);assert.equal(h.storage.get('family-play:v1').role,'caregiver');assert.ok(h.storage.get('family-play:v1').stories.synthetic);assert.ok(h.storage.get('family-play:v1').stories.second);assert.equal(h.storage.get('family-play:v1').budget.active,null);
});
test('平衡真实bundle第二读失败不得开始活动，真实休息恢复不清空或延长，clear仍真正失效',()=>{
 const h=realHarness({prepared:true,failSnapshotStart:true,record:fixtureRecord({budget:{used:12000,active:null,restUntil:0}})});assert.equal(h.p.data.view,'unavailable');assert.equal(h.p._state,null);assert.equal(h.storage.get('family-play:v1').budget.used,12000);assert.equal(h.storage.get('family-play:v1').budget.active,null);h.invoke('retryRead');assert.equal(h.p.data.view,'play');assert.equal(h.p.data.large,true);
 const rest=realHarness({prepared:true,record:fixtureRecord({budget:{used:600000,active:null,restUntil:61000}})});assert.equal(rest.p.data.view,'rest');const state=JSON.stringify(rest.p._state);rest.fault.read=true;rest.p.tick();assert.equal(rest.p.data.view,'unavailable');rest.advance(5000);rest.fault.read=false;rest.invoke('retryRead');assert.equal(rest.p.data.view,'rest');assert.equal(rest.storage.get('family-play:v1').budget.restUntil,61000);assert.equal(JSON.stringify(rest.p._state),state);rest.advance(60000);rest.p.tick();assert.equal(rest.p.data.view,'play');assert.equal(rest.storage.get('family-play:v1').budget.restUntil,0);
 h.fault.read=true;h.p.tick();assert.equal(h.owner.clearFamily(),true);h.p.tick();assert.equal(h.p.data.view,'unavailable');assert.equal(h.p._epoch,0);assert.equal(h.p._expired,true);assert.equal(h.p._state,null);assert.equal(h.storage.has('family-play:v1'),false);h.fault.read=false;h.invoke('retryRead');assert.equal(h.p._epoch,1);assert.equal(h.p.data.view,'prepare');assert.equal(h.api.balancePrepared(),false);
});
test('平衡真实bundle预算基底冲突保持未知与正式布局，当前退出失败解锁而旧fail不解新请求',()=>{
 const h=realHarness();h.enter();h.place('B',1);h.advance(3000);h.fault.read=true;h.p.tick();const raw=h.storage.get('family-play:v1');h.storage.set('family-play:v1',{...raw,budget:{used:100,active:null,restUntil:0}});const before=h.stats().writes;h.fault.read=false;h.invoke('retryRead');assert.equal(h.p.data.view,'unavailable');assert.match(h.p.data.readMessage,/冲突/);assert.equal(h.stats().writes,before);assert.equal(h.p._state.positions.B,1);
 h.invoke('home');const old=h.navigation.at(-1).fail;old();assert.equal(h.p._leaving,false);assert.equal(h.p.data.view,'unavailable');assert.match(h.p.data.notice,/没退出成功/);h.invoke('home');const current=h.navigation.at(-1).fail,token=h.p.data.token;old();assert.equal(h.p._leaving,true);assert.equal(h.p.data.token,token);current();assert.equal(h.p._leaving,false);assert.ok(h.buttons().some(v=>v.handler==='home'));
});

test('平衡真实bundle无效顶层与同epoch异常缺失均保持未知，不能回写默认新档',()=>{
 const invalid=realHarness({record:false});assert.equal(invalid.p.data.view,'unavailable');assert.equal(invalid.stats().writes,0);assert.equal(invalid.storage.get('family-play:v1'),false);assert.equal(invalid.p._state,null);
 const h=realHarness();h.enter();h.place('B',1);h.storage.delete('family-play:v1');const n=h.stats().writes;h.p.tick();assert.equal(h.p.data.view,'unavailable');assert.equal(h.stats().writes,n);assert.equal(h.storage.has('family-play:v1'),false);assert.equal(h.p._state.positions.B,1);assert.equal(h.api.balancePrepared(),true);
});

test('平衡r4真实bundle clear后旧退出fail零读取零写入不重建记录，显式隐藏重试不复活页面',()=>{
 const h=realHarness();h.enter();h.invoke('home');const fail=h.navigation.at(-1).fail;h.owner.clearFamily();h.advance(17);const before=h.stats();fail();assert.equal(h.stats().writes,before.writes);assert.equal(h.stats().reads,before.reads);assert.equal(h.storage.has('family-play:v1'),false);assert.equal(h.p._leaving,false);assert.equal(h.p.data.view,'unavailable');assert.ok(h.buttons().some(v=>v.handler==='home'));assert.ok(h.buttons().some(v=>v.handler==='retryRead'));
 const retry=h.event();h.p.onHide();const hidden=h.stats();h.p.retryRead(retry);assert.equal(h.p._visible,false);assert.equal(h.stats().writes,hidden.writes);assert.equal(h.stats().reads,hidden.reads);
});
test('平衡r4真实bundle 新epoch活动后旧fail/旧hide/旧timer不暂停新预算',()=>{
 const h=realHarness();h.enter();const timer=Array.from(h.intervals.values())[0];h.invoke('home');const fail=h.navigation.at(-1).fail;h.owner.clearFamily();assert.equal(h.owner.patchState({ready:true,playReady:true,limit:10}),true);assert.equal(h.api.readFamilySnapshot(true).ok,true);h.advance(1017);const before=h.stats(),budget=structuredClone(h.storage.get('family-play:v1').budget);fail();timer();h.p.onHide();assert.equal(h.stats().writes,before.writes);assert.equal(h.stats().reads,before.reads);assert.deepEqual(h.storage.get('family-play:v1').budget,budget);
});
test('平衡r4真实bundle 跨毫秒60move/10measure/20纯绘制零预算写，当前timer/end仍结算',()=>{
 const h=realHarness();h.enter();h.touch('touchStart',[[180,620]]);assert.ok(h.p._gesture);const formal=JSON.stringify(h.p._state),before=h.stats();
 for(let i=0;i<60;i++){h.advance(17);h.touch('touchMove',[[190+i%20,620]]);}for(let i=0;i<10;i++){h.advance(19);h.p.measureRail();}for(let i=0;i<20;i++){h.advance(23);h.p.paint();}
 assert.equal(h.stats().writes,before.writes);assert.equal(JSON.stringify(h.p._state),formal);assert.equal(h.frames.length,0,'native-view balance schedules no RAF callbacks');
 Array.from(h.intervals.values())[0]();assert.equal(h.storage.get('family-play:v1').budget.used,h.stats().now-1000);h.advance(137);h.touch('touchEnd',[],[[250,620]]);assert.equal(h.storage.get('family-play:v1').budget.used,h.stats().now-1000);assert.equal(JSON.stringify(h.p._state),formal);assert.ok(h.p._preview);
});
test('平衡r4真实bundle 当前预览checked读取故障暂停且恢复，旧token仍零读写',()=>{
 const h=realHarness();h.enter();h.touch('touchStart',[[180,620]]);const old=h.event({id:'B'});h.advance(3000);h.fault.read=true;const before=h.stats();h.touch('touchMove',[[200,620]]);assert.equal(h.p.data.view,'unavailable');assert.equal(h.p._preview,null);assert.equal(h.p._state.positions.B,null);assert.equal(h.stats().writes,before.writes);h.advance(10000);h.fault.read=false;h.invoke('retryRead');assert.equal(h.storage.get('family-play:v1').budget.used,3000);const current=h.stats();h.p.select(old);assert.equal(h.stats().writes,current.writes);assert.equal(h.stats().reads,current.reads);
});

test('平衡r4真实bundle 旧触摸ID即使带当前dataset也先拒绝，不读取或取消新手势',()=>{
 const h=realHarness();h.enter();h.touch('touchStart',[[180,620,9]]);const gesture=h.p._gesture;h.fault.read=true;h.advance(17);const before=h.stats();h.touch('touchMove',[[200,620,7]]);h.touch('touchEnd',[],[[200,620,7]]);h.touch('touchCancel',[],[[200,620,7]]);assert.equal(h.stats().reads,before.reads);assert.equal(h.stats().writes,before.writes);assert.equal(h.p._gesture,gesture);
 h.touch('touchMove',[[200,620,9]]);assert.equal(h.p.data.view,'unavailable');assert.equal(h.p._gesture,null);
});

test('平衡BW-1近确认试摆数值来自完整布局，B3距离与B4双力臂可区分且未提交',()=>{
 const h=harness({large:true});h.enter();h.choose(3);
 const now='现在（按水平位置比较）：左作用8，右作用0';
 assert.equal(h.p.data.resultText,now);
 for(const [x,right] of [[1,2],[2,4],[3,6]]){
  h.invoke('destination',{x});
  assert.equal(h.p.data.resultText,now);
  assert.equal(h.p.data.localFeedback[1],`试摆：左作用8，右作用${right}，尚未放下`);
  assert.match(h.p.data.localFeedback[2],/点放下后：左边作用大，会向下沉.*配重都放上梁/);
  assert.equal(h.p._state.positions.A,null);assert.equal(h.p._ever[0],false);
  assert.ok(h.buttons().some(b=>b.handler==='action'&&b.dataset.action==='confirm'));
  h.tap('cancel');assert.equal(h.p.data.resultText,now);assert.doesNotMatch(h.p.data.localFeedback.join('；'),/试摆：左作用|尚未放下/);
 }
 h.choose(4);h.invoke('select',{id:'pivot'});
 for(const [x,left,right] of [[-1,2,2],[1,4,0]]){
  h.invoke('destination',{x});assert.equal(h.p.data.resultText,'现在（按水平位置比较）：左作用3，右作用1');
  assert.equal(h.p.data.localFeedback[1],`试摆：左作用${left}，右作用${right}，尚未放下`);
  assert.equal(h.p._state.p,0);assert.equal(h.p._ever[0],false);
  const confirmText=template.match(/data-action="confirm"[^>]*>([^<]+)<\/button>/)[1];
  assert.equal(value(confirmText,h.p.data),'挪好支点');
  assert.match(h.p.data.localFeedback[2],/^点挪好支点后：/);
  if(x===-1){assert.match(h.p.data.localFeedback[2],/点挪好支点后：会摆平，符合当前委托/);assert.doesNotMatch(h.p.data.localFeedback.join('；'),/已完成|已摆好/);}
  else {assert.match(h.p.data.details.join('；'),/F.*在支点上，距0格/);assert.match(h.p.data.localFeedback[2],/左边作用大，会向下沉/);}
  h.tap('cancel');
 }
 h.invoke('destination',{x:-1});h.tap('confirm');assert.equal(h.p.data.resultText,'现在（按水平位置比较）：左作用2，右作用2');assert.equal(h.p._ever[0],true);
 assert.doesNotMatch(h.p.data.localFeedback.join('；'),/试摆：左作用|尚未放下/);
});

test('平衡BW-1取回、拒绝、后台、拖动与B6平衡用量不足都保留正式和未提交边界',()=>{
 const h=harness();h.enter();h.place('B',2);
 h.tap('rack');assert.equal(h.p.data.localFeedback[1],'试摆：左作用2，右作用0，尚未放下');assert.equal(h.p.data.resultText,'现在（按水平位置比较）：左作用2，右作用2');
 assert.equal(h.p._state.positions.B,2);h.tap('confirm');assert.equal(h.p.data.resultText,'现在（按水平位置比较）：左作用2，右作用0');assert.equal(h.p._state.positions.B,null);
 h.invoke('destination',{x:2});h.p.destination(h.event({x:-2}));assert.equal(h.p.data.previewing,false);assert.doesNotMatch(h.p.data.localFeedback.join('；'),/试摆：左作用|尚未放下/);assert.match(h.p.data.resultText,/左作用2，右作用0/);
 h.invoke('destination',{x:2});h.p.onHide();h.p.onShow();assert.equal(h.p.data.previewing,false);assert.doesNotMatch(h.p.data.localFeedback.join('；'),/试摆：左作用|尚未放下/);assert.match(h.p.data.resultText,/左作用2，右作用0/);
 const from=148,unit=(h.rect.width-48)/8,beforeDrag=JSON.stringify(h.p.data.localFeedback);h.touch('touchStart',[[from,24]]);h.touch('touchMove',[[from+unit,24]]);
 assert.equal(h.p.data.ready,false);assert.equal(h.p._preview.positions.B,1);assert.equal(JSON.stringify(h.p.data.localFeedback),beforeDrag,'visible projection waits for release');
 h.touch('touchEnd',[],[[from+2*unit,24]]);assert.equal(h.p.data.ready,true);assert.match(h.p.data.localFeedback[2],/点放下后/);assert.equal(h.p._state.positions.B,null);h.tap('cancel');
 h.advance(400);h.choose(4);h.invoke('select',{id:'pivot'});const beforePivotDrag=JSON.stringify(h.p.data.localFeedback);
 h.touch('touchStart',[[from,24]]);h.touch('touchMove',[[from-unit,24]]);
 assert.equal(h.p.data.ready,false);assert.equal(h.p._preview.p,-1);assert.equal(JSON.stringify(h.p.data.localFeedback),beforePivotDrag);assert.equal(h.p._state.p,0);
 h.touch('touchEnd',[],[[from-unit,24]]);assert.equal(h.p.data.ready,true);assert.match(h.p.data.localFeedback[2],/^点挪好支点后：/);assert.equal(h.p._state.p,0);h.tap('cancel');
 h.advance(400);h.choose(6);h.place('A',4);h.tap('tools');h.invoke('commission',{task:1});h.tap('tools');h.invoke('select',{id:'B'});h.invoke('destination',{x:2});
 assert.equal(h.p.data.localFeedback[1],'试摆：左作用16，右作用16，尚未放下');assert.match(h.p.data.localFeedback[2],/梁会平.*三块都要添上/);assert.doesNotMatch(h.p.data.localFeedback.join('；'),/符合当前委托|已完成|已摆好/);
 assert.equal(h.p.data.resultText,'现在（按水平位置比较）：左作用16，右作用12');assert.equal(h.p._ever[1],false);assert.equal(h.p.data.solved,false);
});

test('平衡BW-1最长近确认反馈按流式布局增长，不增固定高度或paint滚动动作',()=>{
 const css=fs.readFileSync(base+'.wxss','utf8'),source=fs.readFileSync(base+'.ts','utf8');
 const rule=css.match(/\.bw-local-feedback\{([^}]+)\}/)[1];assert.match(rule,/flex-direction:column/);assert.match(rule,/min-height:48px/);assert.doesNotMatch(rule,/(?:^|;)height:|max-height:|overflow:hidden/);
 assert.match(css,/overflow-wrap:anywhere/);const paint=source.slice(source.indexOf("  paint("),source.indexOf('  measureRail()'));
 assert.doesNotMatch(paint,/pageScrollTo|scroll-into-view|scrollTop/);
 assert.ok(template.indexOf('data-action="confirm"')<template.indexOf('id="balanceLocalFeedback"'));
 assert.ok(template.indexOf('id="balanceLocalFeedback"')<template.indexOf('data-action="undo"'));
 // 320px / 22px font: content296; the added numeric feedback may wrap,
 // so it is allowed to wrap beyond one 28px line. No height cap implies natural growth;
 // this is a static capacity contract, not native scrolling/hitbox evidence.
 assert.ok([... '试摆：左作用16，右作用16，尚未放下'].length*22>296);assert.equal((296-8)/2,144);
});

// Interpret actual template conditions/loop scopes; this is not native layout.
function renderedElements(nodes,scope,result=[]) {
 let chain=false,matched=false;
 for(const node of nodes){
  const a=node.attrs;let show=true;
  if('wx:if' in a){chain=true;matched=show=Boolean(value(a['wx:if'],scope));}
  else if('wx:elif' in a){assert.ok(chain);show=!matched&&Boolean(value(a['wx:elif'],scope));matched||=show;}
  else if('wx:else' in a){assert.ok(chain);show=!matched;matched=true;}
  else{chain=false;matched=false;}
  if(!show)continue;
  const render=local=>{result.push({name:node.name,attrs:Object.fromEntries(Object.entries(a).filter(([k])=>!k.startsWith('wx:')).map(([k,v])=>[k,value(v,local)]))});renderedElements(node.children,local,result);};
  if('wx:for' in a)value(a['wx:for'],scope).forEach((item,index)=>render({...scope,[a['wx:for-item']||'item']:item,index}));else render(scope);
 }
 return result;
}
const images=p=>renderedElements(templateNodes,p.data).filter(n=>n.name==='image');
const numeric=(style,key)=>Number(style.match(new RegExp(`${key}:([\\d.-]+)px`))[1]);

test('木工桌正式/试摆分场景，B4零力臂可达，回退位置与当前/曾完成不混合',()=>{
 const h=harness({queryFault:true});h.enter();h.choose(4);h.invoke('select',{id:'pivot'});h.invoke('destination',{x:1});
 assert.equal(h.p._state.p,0);assert.equal(h.p._preview.p,1);assert.equal(h.p.data.layers.length,2);
 const [now,trial]=h.p.data.layers;
 assert.match(now.pivotText,/现在支点在中/);assert.match(trial.pivotText,/试摆支点在右一/);
 assert.doesNotMatch(now.details.join('；'),/F.*距0格/);assert.match(trial.details.join('；'),/F.*在支点上，距0格/);
 assert.equal(images(h.p).length,0);assert.equal(h.buttons().filter(b=>b.dataset.action==='retry').length,1);
 assert.equal(h.p._ever[0],false);h.tap('confirm');assert.equal(h.p._state.p,1);assert.equal(h.p.data.layers.length,1);assert.match(h.p.data.localFeedback[0],/支点已挪到右一/);
 h.invoke('destination',{x:-1});h.tap('cancel');assert.equal(h.p._state.p,1);assert.match(h.p.data.localFeedback[0],/试摆已取消/);
 h.tap('undo');assert.equal(h.p._state.p,0);assert.match(h.p.data.localFeedback[0],/已撤销上一步/);
 h.fault.queryFault=false;h.tap('retry');assert.equal(h.p.data.geometryError,false);assert.ok(images(h.p).length>0);
 h.invoke('destination',{x:-1});h.tap('cancel');assert.equal(h.p._state.p,0);assert.match(h.p.data.localFeedback[0],/已取消/);
 h.choose(2);h.place('B',2);h.place('B',1);assert.equal(h.p.data.solved,false);assert.equal(h.p.data.allDone,true);assert.ok(h.buttons().some(b=>b.dataset.action==='next'));
 const sceneNodes=renderedElements(templateNodes,h.p.data).filter(n=>String(n.attrs.class||'').split(' ').includes('bw-scene'));
 assert.equal(sceneNodes.length,1);assert.doesNotMatch(fs.readFileSync(base+'.wxss','utf8'),/\.bw-scene[^}]*position:absolute|\.has-preview \.official/);
});

test('木工桌各层连杆接真实倾斜孔，240相邻块不重叠，真实p旋转而非中心旋转',()=>{
 const h=harness();h.enter();
 for(const width of [240,300,301,375]){
  h.viewport.windowWidth=width;h.p.onResize();h.choose(4);h.invoke('select',{id:'pivot'});h.invoke('destination',{x:1});
  assert.equal(h.p.data.width,width-24);assert.equal(h.p.data.narrow,width<=300);
  for(const [i,scene] of h.p.data.layers.entries()){
   const state=i?h.p._preview:h.p._state,p=16+(state.p+4)*(h.p.data.width-32)/8,angle=balanceResult(state,0).direction*8*Math.PI/180;
   assert.equal(numeric(scene.pivot,'left')+48,p);assert.equal(numeric(scene.pin,'left')+4,p);
   assert.ok(scene.beam.includes(`transform-origin:${p-4}px 50%`));assert.equal(numeric(scene.beam,'left'),4);
   for(const load of scene.loads){
    const w=numeric(load.style,'width'),x=numeric(load.style,'left')+w/2,y=numeric(load.style,'top')+72,arm=(state.positions[load.id]-state.p)*(h.p.data.width-32)/8;
    assert.ok(Math.abs(x-(p+arm*Math.cos(angle)))<1e-9);assert.ok(Math.abs(y-(130+arm*Math.sin(angle)))<1e-9);
    assert.ok(x-w/2>=0&&x+w/2<=h.p.data.width);assert.ok(y-72>=26&&y<=203);
   }
  }
 }
 h.viewport.windowWidth=220;h.p.onResize();assert.equal(h.p.data.fits,false);assert.equal(images(h.p).length,0);h.choose(1);h.place('B',2);assert.equal(h.p.data.solved,true);
});

test('木工桌真实模板逐素材回退，模拟artError不触碰输入/预算且后继确认仍完成',()=>{
 const h=harness();assert.equal(images(h.p).length,0);h.enter();h.invoke('destination',{x:2});
 const state=JSON.stringify(h.p._state),preview=JSON.stringify(h.p._preview),token=h.p.data.token,measure=h.p._measure,budget=h.budgetCalls.length,intervals=h.intervals.size;
 for(const asset of ['beam','weight','pivot','pin']){
  const image=images(h.p).find(v=>v.attrs['data-asset']===asset);assert.ok(image);
  h.p.artError({currentTarget:{dataset:{page:image.attrs['data-page'],epoch:image.attrs['data-epoch'],asset}}});
  assert.equal(images(h.p).filter(v=>v.attrs['data-asset']===asset).length,0);assert.equal(h.p.data.geometryError,false);
  assert.equal(h.p.data.token,token);assert.equal(h.p._measure,measure);assert.equal(h.budgetCalls.length,budget);assert.equal(h.intervals.size,intervals);
  assert.equal(JSON.stringify(h.p._state),state);assert.equal(JSON.stringify(h.p._preview),preview);
 }
 assert.equal(images(h.p).length,0);h.tap('confirm');assert.equal(h.p._state.positions.B,2);assert.equal(h.p.data.solved,true);h.tap('undo');assert.equal(h.p._state.positions.B,null);
 h.tap('tools');assert.equal(images(h.p).length,0);h.tap('tools');h.expire();h.p.tick();assert.equal(h.p.data.view,'rest');assert.equal(images(h.p).length,0);
});

test('木工桌装饰迟到失败按真实Page/epoch隔离，隐藏期不抢输入，销毁后拒绝',()=>{
 const h=harness();h.enter();const event=asset=>({currentTarget:{dataset:{page:h.p.data.artPage,epoch:h.p.data.artEpoch,asset}}});
 const old=event('beam');h.p.artError(event('unknown'));assert.equal(Object.keys(h.p.data.artFailures).length,0);
 h.p.artError({currentTarget:{dataset:{...old.currentTarget.dataset,page:999}}});assert.equal(Object.keys(h.p.data.artFailures).length,0);
 h.p.onHide();const token=h.p.data.token,budget=h.budgetCalls.length;h.p.artError(old);assert.equal(h.p.data.artFailures.beam,true);assert.equal(h.p.data.token,token);assert.equal(h.budgetCalls.length,budget);
 h.p.onShow();h.clearEpoch();h.p.artError(event('weight'));assert.equal(h.p.data.artFailures.weight,undefined);
 h.p.onShow();assert.equal(Object.keys(h.p.data.artFailures).length,0);assert.equal(h.p.data.artEpoch,1);h.p.artError(old);assert.equal(Object.keys(h.p.data.artFailures).length,0);
 const current=event('pin');h.p.onUnload();h.p.artError(current);assert.equal(Object.keys(h.p.data.artFailures).length,0);
 const next=h.newPage();assert.notEqual(next.data.artPage,h.p.data.artPage);next.artError(current);assert.equal(Object.keys(next.data.artFailures).length,0);
});

test('木工桌F1手势锁定整幅投影，松手重排后只接受提交布局的新把手',()=>{
 const projection=p=>JSON.stringify(Object.fromEntries(Object.entries(p.data).filter(([k])=>!['token','ready','dragging'].includes(k))));
 for(const existingTrial of [false,true]){
  const h=harness();h.enter();if(existingTrial)h.invoke('destination',{x:1});
  const shown=projection(h.p),rail=h.p._rail,queries=h.measurements.length,from=148,unit=(rail.width-48)/8;
  h.touch('touchStart',[[from,24]]);assert.equal(projection(h.p),shown);assert.equal(h.p.data.ready,false);
  h.touch('touchMove',[[from+unit,24]]);assert.equal(h.p._preview.positions.B,1);assert.equal(projection(h.p),shown);assert.equal(h.p._rail,rail);assert.equal(h.measurements.length,queries);
  h.fault.delayedPaint=true;h.touch('touchEnd',[],[[from+2*unit,24]]);
  assert.equal(h.p._preview.positions.B,2);assert.equal(h.p._state.positions.B,null);assert.equal(h.p.data.layers.length,2);assert.equal(h.p._rail,null);assert.equal(h.p._layoutPending,true);
  h.touch('touchStart',[[from,24]]);assert.equal(h.p._gesture,null,'a pending layout has no valid rail');
  h.rect.top+=existingTrial?36:350;h.fault.delayed=true;h.flushLayouts();assert.equal(h.p._rail,null);assert.equal(h.pending.length,1);
  h.pending.shift()();assert.equal(h.p._rail.top,h.rect.top);assert.notEqual(h.p._rail.top,rail.top);assert.equal(h.p._layoutPending,false);
  h.fault.delayed=false;h.fault.delayedPaint=false;h.tap('confirm');assert.equal(h.p._state.positions.B,2);assert.equal(h.p.data.solved,true);
 }
 const h=harness();h.enter();h.touch('touchStart',[[148,24]]);h.touch('touchMove',[[180,130]]);assert.equal(h.p._gesture,null);assert.equal(h.p._preview,null);assert.equal(h.p._state.positions.B,null);
 h.advance(400);h.invoke('destination',{x:2});h.tap('confirm');assert.equal(h.p.data.solved,true);
});

test('木工桌F1文字回退恢复时不发布旧矩形，完整场景布局提交后重测才能拖动',()=>{
 const h=harness({queryFault:true,delayedPaint:true});h.enter();h.flushLayouts();assert.equal(h.p.data.geometryError,true);assert.equal(h.p._rail,null);
 h.fault.queryFault=false;h.fault.delayed=true;h.rect.top=410;h.tap('retry');assert.equal(h.measurements.length,0);h.flushLayouts();assert.equal(h.pending.length,1);
 h.pending.shift()();assert.equal(h.p.data.geometryError,false);assert.equal(h.p._rail,null,'fallback rectangle must not become a full-scene rail');assert.equal(h.p._layoutPending,true);
 h.rect.top=950;h.flushLayouts();assert.equal(h.pending.length,1);h.pending.shift()();assert.equal(h.p._rail.top,950);
 h.fault.delayed=false;h.fault.delayedPaint=false;h.touch('touchStart',[[148,24]]);h.touch('touchEnd',[],[[148+2*(h.rect.width-48)/8,24]]);
 assert.equal(h.p._preview.positions.B,2);assert.equal(h.p._state.positions.B,null);h.tap('confirm');assert.equal(h.p.data.solved,true);
});

test('木工桌F1旧布局提交与旧查询不能覆盖重排、隐藏恢复、销毁后的布局',()=>{
 const h=harness();h.enter();h.fault.delayed=true;h.p.onPageScroll();const oldQuery=h.pending.shift();
 h.fault.delayedPaint=true;h.invoke('destination',{x:2});assert.equal(h.p._rail,null);oldQuery();assert.equal(h.p._rail,null);
 const stalePaints=h.layouts.splice(0);h.p.onHide();h.p.onShow();h.rect.top=920;const before=h.measurements.length;
 stalePaints.forEach(f=>f());assert.equal(h.measurements.length,before);h.flushLayouts();assert.equal(h.pending.length,1);h.pending.shift()();assert.equal(h.p._rail.top,920);
 h.invoke('destination',{x:2});const obsolete=h.layouts.splice(0);h.p.onUnload();const count=h.measurements.length;obsolete.forEach(f=>f());assert.equal(h.measurements.length,count);assert.equal(h.p._rail,null);
 const e=harness({delayedPaint:true});e.enter();const oldEpoch=e.layouts.splice(0);e.clearEpoch();oldEpoch.forEach(f=>f());assert.equal(e.measurements.length,0);
 e.p.onShow();e.enter();e.flushLayouts();assert.equal(e.p.data.artEpoch,1);assert.ok(e.p._rail);assert.equal(e.p._preview,null);
});

test('木工桌把手的可见内容不随测量结果或选中物改变，成功测量后不会再换行重排',()=>{
 const rail=template.match(/<view id="balanceRail"[^>]*>([\s\S]*?)<\/view>/)[1];
 assert.doesNotMatch(rail,/{{|wx:if|wx:elif|wx:else/);
 assert.match(rail,/<text>横向拖这里<\/text><text>松手后查看试摆<\/text>/);
 const css=fs.readFileSync(base+'.wxss','utf8'),unavailable=css.match(/\.bw-rail\.unavailable\{([^}]+)\}/)[1];
 assert.deepEqual(unavailable.split(';').filter(Boolean).map(v=>v.split(':')[0]).sort(),['background','border-color','color']);
 assert.match(template,/id="balanceRail"[^>]*aria-disabled="{{geometryError \|\| measuring}}"/);
 const h=harness({large:true,delayedPaint:true});h.enter();h.rect.height=76;h.flushLayouts();
 assert.equal(h.p.data.measuring,false);assert.equal(h.p._rail.height,76);
 h.touch('touchStart',[[148,70]]);assert.ok(h.p._gesture,'the measured lower half remains a valid start');
 h.touch('touchEnd',[],[[148+2*(h.rect.width-48)/8,70]]);h.flushLayouts();h.tap('confirm');assert.equal(h.p.data.solved,true);
});

test('木工桌预算保存提示增删会废弃旧把手，取消在途手势但保留已松手的试摆',()=>{
 const h=harness({delayedPaint:true,delayed:true});h.enter();h.flushLayouts();h.pending.shift()();
 const tick=()=>{h.advance(1000);for(const run of h.intervals.values())run();};
 for(const failed of [true,false]){
  const old=h.p._rail;h.touch('touchStart',[[148,24]]);h.touch('touchMove',[[180,24]]);assert.ok(h.p._gesture);assert.ok(h.p._preview);
  h.fault.writeFault=failed;tick();assert.equal(h.p.data.budgetPending,failed);assert.equal(h.p._gesture,null);assert.equal(h.p._preview,null);assert.equal(h.p._state.positions.B,null);
  assert.equal(h.p._rail,null);assert.equal(h.p._layoutPending,true);assert.match(h.p.data.notice,/提示更新，试摆已取消/);
  h.touch('touchEnd',[],[[210,24]]);assert.equal(h.p._preview,null);
  h.rect.top+=failed?180:-180;h.flushLayouts();assert.equal(h.pending.length,1);h.pending.shift()();assert.equal(h.p._rail.top,h.rect.top);assert.notEqual(h.p._rail.top,old.top);
 }
 h.invoke('destination',{x:2});h.flushLayouts();h.pending.shift()();const trial=h.p._preview,official=h.p._state;
 h.fault.writeFault=true;tick();assert.equal(h.p._preview,trial);assert.equal(h.p._state,official);assert.equal(h.p._rail,null);
 h.rect.top+=180;h.flushLayouts();h.pending.shift()();h.tap('confirm');assert.equal(h.p._state.positions.B,2);assert.equal(h.p.data.solved,true);
 h.flushLayouts();h.pending.shift()();h.fault.writeFault=false;tick();h.flushLayouts();h.pending.shift()();
 h.touch('touchStart',[[148,24]]);assert.ok(h.p._gesture,'a new gesture can start after persistence recovers');h.touch('touchCancel',[]);assert.equal(h.p._gesture,null);
 const start=harness();start.enter();start.fault.writeFault=true;start.touch('touchStart',[[148,24]]);
 assert.equal(start.p._gesture,null,'a receipt changed during admission cannot reuse the pre-tick point');assert.ok(start.p._rail);
 start.touch('touchStart',[[148,24]]);assert.ok(start.p._gesture,'the next touch can use the replacement rail');
});
