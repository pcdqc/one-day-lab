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
function harness({large=false,queryFault=false,delayed=false}={}) {
 let definition,epoch=0,prepared=false,restUntil=0,now=100000,serial=0;const intervals=new Map(),pending=[],navigation=[],budgetCalls=[];
 const rect={left:12,top:600,width:296,height:64},viewport={windowWidth:320,windowHeight:504,screenHeight:568,screenTop:64,statusBarHeight:20,safeArea:{bottom:568}};
 const fault={queryFault,delayed,invalidRect:false};
 const runtime={readState:()=>({large}),familyClearEpoch:()=>epoch,balancePrepared:()=>prepared,prepareBalance(e){if(e!==epoch||restUntil>now)return false;prepared=true;return true;},childBudget(active){budgetCalls.push(active);return {restUntil};}};
 const forbidden=()=>{throw Error('Network/storage/permissions forbidden in this game');};
 const wx={getWindowInfo:()=>viewport,getSystemInfoSync:()=>viewport,reLaunch:o=>navigation.push(o),request:forbidden,downloadFile:forbidden,uploadFile:forbidden,setStorageSync:forbidden,getUserProfile:forbidden,
  createSelectorQuery(){if(fault.queryFault)throw Error('query fault');let callback;const q={select(){return q;},boundingClientRect(cb){callback=cb;return q;},exec(){const value=fault.invalidRect?{...rect,width:NaN}:{...rect},deliver=()=>callback(value);if(fault.delayed)pending.push(deliver);else deliver();return q;}};return q;}};
 class Clock extends Date {static now(){return now;}}
 const module={exports:{}};vm.runInNewContext(bundle.outputFiles[0].text,{Page:p=>definition=p,wx,module,exports:module.exports,Date:Clock,require:name=>{assert.equal(name,'balance-runtime');return runtime;},setInterval(fn){const id=++serial;intervals.set(id,fn);return id;},clearInterval:id=>intervals.delete(id)});
 const p={...definition,data:structuredClone(definition.data)};p.setData=(patch,done)=>{Object.assign(p.data,patch);done?.();};p.onLoad();p.onShow();
 const event=(data={})=>({currentTarget:{dataset:{token:p.data.token,...data}}});
 const buttons=disabled=>visibleButtons(templateNodes,p.data,disabled);
 const invoke=(handler,fields={})=>{const button=buttons(false).find(v=>v.handler===handler&&Object.entries(fields).every(([k,value])=>String(v.dataset[k])===String(value)));assert.ok(button,`${handler} ${JSON.stringify(fields)} must be visible and enabled in actual template`);p[handler]({currentTarget:{dataset:structuredClone(button.dataset)}});};
 const tap=(action,fields={})=>invoke('action',{action,...fields});
 const enter=()=>invoke('prepare');
 const place=(id,x)=>{invoke('select',{id});if(x===null)tap('rack');else invoke('destination',{x});tap('confirm');};
 const choose=id=>{tap('tools');invoke('chooseLevel',{level:id});};
 const touch=(handler,points,changed=points)=>p[handler]({...event(),touches:points.map(([x,y,identifier=1])=>({clientX:x+rect.left,clientY:y+rect.top,identifier})),changedTouches:changed.map(([x,y,identifier=1])=>({clientX:x+rect.left,clientY:y+rect.top,identifier}))});
 return {p,event,buttons,invoke,tap,enter,place,choose,touch,fault,rect,viewport,intervals,pending,navigation,budgetCalls,runtime,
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
 h.advance(6000);h.p.tick();assert.equal(h.p.data.view,'play');h.clearEpoch();h.p.tick();assert.equal(h.p.data.view,'prepare');assert.equal(h.p._state,null);assert.equal(h.p._history.length,0);assert.equal(Object.keys(h.p._saved).length,0);
 h.enter();h.unprepare();h.p.tick();assert.equal(h.p.data.view,'prepare');assert.equal(h.p._state,null);
});
test('平衡Page退出失败重新核预算，重复/后台/旧epoch失败不能复活',()=>{
 const h=harness();h.enter();h.p.home(h.event());assert.equal(h.p.data.view,'exit-pending');assert.equal(h.intervals.size,0);h.expire();h.navigation.at(-1).fail();assert.equal(h.p.data.view,'rest');assert.equal(h.intervals.size,1);
 h.navigation.at(-1).fail();assert.equal(h.intervals.size,1);h.p.home(h.event());const old=h.navigation.at(-1).fail;h.p.onHide();old();assert.equal(h.p._visible,false);assert.equal(h.intervals.size,0);
 h.p.onShow();h.p.home(h.event());h.clearEpoch();h.navigation.at(-1).fail();assert.equal(h.p._leaving,false);assert.equal(h.p.data.view,'rest');assert.equal(h.p._state,null);assert.ok(h.buttons(false).some(b=>b.handler==='home'));assert.equal(h.intervals.size,1);
});
test('平衡Page三视口大字、相邻配重圆片和孔位宽度，独立正常分包仅引用唯一facade',async()=>{
 const h=harness();h.enter();h.choose(6);
 for(const [width,height] of [[320,504],[375,603],[430,868]])for(const large of [false,true]){
  h.viewport.windowWidth=width;h.viewport.windowHeight=height;h.rect.width=Math.min(width-24,406);h.setLarge(large);h.p.onResize();assert.equal(h.p.data.width,h.rect.width);assert.equal(h.p.data.large,large);
  const buttonWidth=(h.p.data.width-24)/4;assert.ok(buttonWidth>=68);assert.ok((large?44:36)+16<=buttonWidth);
  h.p._state={level:6,p:0,positions:{F:-4,A:2,B:3,C:4}};h.p.paint();const loads=h.p.data.layers[0].loads;const left=loads.map(v=>Number(v.style.match(/left:([\d.-]+)px/)[1])).sort((a,b)=>a-b);for(let i=1;i<left.length;i++)assert.ok(left[i]-left[i-1]>=28);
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
test('平衡Page当前退出请求在新epoch失败后回到可重试准备页，旧摆法与历史不能复活',()=>{
 const h=harness();h.enter();h.place('B',1);h.p.home(h.event());const fail=h.navigation.at(-1).fail;h.clearEpoch();fail();
 assert.equal(h.p.data.view,'prepare');assert.equal(h.p._leaving,false);assert.equal(h.p._state,null);assert.equal(h.p._epoch,1);assert.equal(h.p._history.length,0);assert.equal(Object.keys(h.p._saved).length,0);assert.equal(h.intervals.size,1);
 assert.match(h.p.data.notice,/没退出成功/);assert.ok(h.buttons(false).some(b=>b.handler==='home'));assert.ok(h.buttons(false).some(b=>b.handler==='prepare'));
 const token=h.p.data.token;fail();assert.equal(h.p.data.token,token);assert.equal(h.intervals.size,1);
 h.invoke('home');assert.equal(h.navigation.length,2);assert.equal(h.p.data.view,'exit-pending');
});
test('平衡Page新epoch已重新准备且当前退出失败时创建新局，并重核休息后保留再退出出口',()=>{
 for(const rest of [false,true]) {
  const h=harness();h.enter();h.choose(6);h.place('A',4);h.place('B',2);h.tap('tools');h.invoke('commission',{task:1});h.tap('tools');h.p.home(h.event());h.clearEpoch();assert.equal(h.runtime.prepareBalance(1),true);if(rest)h.expire();h.navigation.at(-1).fail();
  assert.equal(h.p._leaving,false);assert.equal(h.p._epoch,1);assert.equal(h.p._state.level,1);assert.equal(h.p._state.positions.B,null);assert.equal(h.p.data.task,0);assert.equal(h.p.data.selected,'B');assert.equal(h.p._ever.filter(Boolean).length,0);assert.equal(h.p.data.view,rest?'rest':'play');
  assert.match(h.p.data.notice,/没退出成功/);assert.ok(h.buttons(false).some(b=>b.handler==='home'));assert.equal(h.intervals.size,1);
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
