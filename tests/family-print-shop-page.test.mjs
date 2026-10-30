import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import path from 'node:path';
import fs from 'node:fs';
import { bundleMiniProgram } from '../scripts/mini-bundle.mjs';
import { PRINT_RESEARCH } from './family-print-shop-fixtures.mjs';
const source=path.resolve('miniprogram/src'),evidenceRoot=path.resolve(process.env.PRINT_SHOP_TEST_OUTPUT_DIR||'artifacts/print-shop-20261022'),outdir=path.join(evidenceRoot,'page-test-bundle');
fs.mkdirSync(evidenceRoot,{recursive:true});
const plain=x=>JSON.parse(JSON.stringify(x));
const contractMock=process.env.PRINT_SHOP_SNAPSHOT_CONTRACT_MOCK==='1',baselineR5=process.env.PRINT_SHOP_PAGE_BASELINE_R5==='1';
if(contractMock)console.log('# r6 CONTRACT MOCK: Page is real; new shared snapshot API is a test-only shim, not actual shared integration evidence.');
let built;
async function bundles(){return built??=(async()=>{
 const define={__EVENTS_ENDPOINT__:'""',__FAMILY_REVIEWED__:'false'};
 // The extra family.ts entry exposes the real shared epoch/clear helpers to
 // this isolated harness. It shares the exact same bundled module as facade.
 const main=await bundleMiniProgram({entryPoints:[path.join(source,'lib/family-runtime.ts'),path.join(source,'lib/family.ts')],outbase:source,outdir,define});
 const sub=await bundleMiniProgram({entryPoints:[path.join(source,'subpackages/print-shop/play/play.ts')],outbase:path.join(source,'subpackages/print-shop'),outdir:path.join(outdir,'subpackages/print-shop'),define,bridge:{source:path.join(source,'lib/family-runtime.ts'),target:path.join(outdir,'lib/family-runtime.js'),mainLib:path.join(source,'lib'),mainOutputs:new Set(main.files.map(f=>f.path))}});
 return{main,sub};})();}
function parseTemplate(source=fs.readFileSync('miniprogram/src/subpackages/print-shop/play/play.wxml','utf8')){const root={children:[]},stack=[root];for(const token of source.matchAll(/<\/?[\w-]+(?:[^>"']|"[^"]*"|'[^']*')*>/g)){
 const tag=token[0],[,closing,name]=tag.match(/^<(\/?)([\w-]+)/);if(closing){assert.equal(stack.pop().name,name);continue;}const attrs={};for(const a of tag.slice(name.length+1).matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g))attrs[a[1]]=a[2]??a[3]??true;assert.ok(!('wx:for'in attrs&&('wx:else'in attrs||'wx:elif'in attrs)),'WCC: for must be nested inside an else/elif container');const siblings=stack.at(-1).children;if('wx:else'in attrs||'wx:elif'in attrs){const previous=siblings.at(-1)?.attrs;assert.ok(previous&&('wx:if'in previous||'wx:elif'in previous),'WCC: else/elif requires an adjacent if/elif sibling');}const node={name,attrs,children:[]};siblings.push(node);if(!tag.endsWith('/>'))stack.push(node);
 }assert.equal(stack.length,1);return root.children;}
const template=parseTemplate();
function materialSectionNodes(nodes,scope){
 for(const n of nodes){
  if(n.children.some(c=>c.attrs.id==='printMaterials'))return n.children.filter(c=>!('wx:if'in c.attrs)||value(c.attrs['wx:if'],scope)).map(c=>c.attrs.id||c.attrs.class||c.name);
  const found=materialSectionNodes(n.children,scope);if(found)return found;
 }
}
const value=(v,scope)=>typeof v!=='string'?v:/^{{[\s\S]*}}$/.test(v)?vm.runInNewContext('('+v.slice(2,-2)+')',scope):v.replace(/{{([\s\S]*?)}}/g,(_,s)=>String(vm.runInNewContext('('+s+')',scope)));
function controls(nodes,scope,result=[]){let chain=false,matched=false;for(const n of nodes){const a=n.attrs;let visible=true;if('wx:if'in a){chain=true;matched=visible=Boolean(value(a['wx:if'],scope));}else if('wx:elif'in a){assert.ok(chain);visible=!matched&&Boolean(value(a['wx:elif'],scope));matched||=visible;}else if('wx:else'in a){assert.ok(chain);visible=!matched;matched=true;}else{chain=false;matched=false;}if(!visible)continue;
 const render=local=>{if(n.name==='button'&&a.bindtap&&!value(a.disabled,local))result.push({handler:a.bindtap,event:{currentTarget:{dataset:Object.fromEntries(Object.entries(a).filter(([k])=>k.startsWith('data-')).map(([k,v])=>[k.slice(5),value(v,local)]))}}});controls(n.children,local,result);};
 if('wx:for'in a){const items=value(a['wx:for'],scope);assert.ok(Array.isArray(items));items.forEach((item,index)=>render({...scope,[a['wx:for-item']||'item']:item,[a['wx:for-index']||'index']:index}));}else render(scope);
 }return result;}
async function harness({large=false,width=320,surface=false,height=360}={}){
 const {main,sub}=await bundles(),files=new Map([...main.files,...sub.files].map(f=>[f.path,f.contents])),cache=new Map(),storage=new Map(),clocks=new Map(),frames=new Map(),watchdogs=new Map(),pendingQueries=[],navigation=[],scrolls=[],scrollCallbacks=[],viewCallbacks=[],events=[],snapshotCalls=[];
 const fault={layout:false,headerHeight:64,dockHeight:null,query:!surface,delay:false,draw:false,write:false,scrollDelay:false,scrollFail:false,viewDelay:false,read:false,snapshotReason:null,prepareRead:false,snapshotFailAt:0,readAt:0};let frameOrigin=null;let currentPage=null;let facadeOverride=null,snapshotCount=0,readCount=0,writeAttempts=0,definition,now=Date.UTC(2026,9,22,2),id=0,draws=0;
 const rect={left:16,top:166,width:width-32,height:Math.round((width-32)*.65)};
 const viewport={windowWidth:width,windowHeight:height,screenHeight:height+64,screenTop:64,statusBarHeight:20,pixelRatio:2};
 class Clock extends Date{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}}
 const forbidden=()=>{throw Error('Network/permission calls forbidden');};
 const wx={getWindowInfo:()=>viewport,getSystemInfoSync:()=>viewport,
 getStorageSync:key=>{if(key==='family-play:v1'){readCount++;if(fault.read||fault.readAt===readCount)throw Error('mock storage read unavailable');}return structuredClone(storage.get(key));},setStorageSync:(key,data)=>{writeAttempts++;if(fault.write)throw Error('mock storage full');storage.set(key,structuredClone(data));},removeStorageSync:key=>storage.delete(key),
 env:{USER_DATA_PATH:'/mock-only'},getFileSystemManager:()=>({accessSync(){throw Error('no mock avatar');}}),canIUse:()=>false,showToast(){},
 reLaunch:options=>navigation.push(options),pageScrollTo:options=>{scrolls.push(options);events.push({type:'scroll',selector:options.selector,duration:options.duration,at:now});const complete=()=>{events.push({type:'scroll-finished',selector:options.selector,at:now});if(fault.scrollFail)options.fail?.({errMsg:'mock scroll failure'});else options.success?.({errMsg:'pageScrollTo:ok'});options.complete?.({errMsg:'pageScrollTo:ok'});};if(fault.scrollDelay)scrollCallbacks.push(complete);else complete();},
 createSelectorQuery(){if(fault.query)throw Error('mock no surface');const selections=[];let selected;
  const q={select(selector){assert.ok(['#printRoot','#printHeader','#printDock','#printNotice','#printSurface'].includes(selector));selected={selector,fields:false};selections.push(selected);return q;},fields(){selected.fields=true;return q;},boundingClientRect(f){selected.callback=f;return q;},exec(f){
   const result=selections.map(item=>{
    if(item.selector==='#printRoot')return fault.layout?null:{left:0,top:0,width:viewport.windowWidth,height:viewport.windowHeight};
    if(item.selector==='#printHeader')return{left:0,top:0,width:viewport.windowWidth,height:fault.headerHeight};
    if(item.selector==='#printDock')return{left:0,top:0,width:viewport.windowWidth,height:fault.dockHeight??(currentPage?.data.inspectReadonly?72:currentPage?.data.large?(viewport.windowWidth<360?144:112):96)};
    if(item.selector==='#printNotice')return currentPage?.data.budgetUnsaved?{left:0,top:64,width:viewport.windowWidth,height:72}:null;
    if(currentPage&&(currentPage._layoutPending||!currentPage._surfaceReady))Object.assign(rect,{left:(viewport.windowWidth-currentPage.data.width)/2,width:currentPage.data.width,height:currentPage.data.height});
    return{...rect};
   });
   const run=()=>{selections.forEach((item,i)=>item.callback?.(result[i]));f?.(result);};if(fault.delay)pendingQueries.push(run);else run();}};return q;},
 request:forbidden,downloadFile:forbidden,uploadFile:forbidden,connectSocket:forbidden,authorize:forbidden,getUserProfile:forbidden};
 const context=vm.createContext({wx,Date:Clock,Page:p=>definition=p,setInterval:f=>{const n=++id;clocks.set(n,f);return n;},clearInterval:n=>clocks.delete(n),setTimeout:(f,delay)=>{const n=++id;if(delay===1500){frameOrigin=null;watchdogs.set(n,f);}else{frameOrigin??=now;const origin=frameOrigin;frames.set(n,time=>{if(typeof time==='number')now=Math.max(now,origin+time);events.push({type:'frame',time,at:now});f();});}return n;},clearTimeout:n=>{frames.delete(n);watchdogs.delete(n);},fetch:forbidden});
 function load(file){if(cache.has(file))return cache.get(file).exports;assert.ok(files.has(file),file);const module={exports:{}};cache.set(file,module);vm.runInContext('(function(require,module,exports){'+files.get(file)+'\n})',context)(specifier=>{assert.ok(specifier.startsWith('.'));const resolved=path.resolve(path.dirname(file),specifier);return facadeOverride&&resolved===path.join(outdir,'lib/family-runtime.js')?facadeOverride:load(resolved);},module,module.exports);return module.exports;}
 const api=load(path.join(outdir,'lib/family-runtime.js')),family=load(path.join(outdir,'lib/family.js'));
 if(large){const state=api.readState();storage.set('family-play:v1',{...state,large:true});}
 if(!contractMock)assert.equal(typeof api.readFamilySnapshot,'function','r6 shared dependency snapshot missing; explicit CONTRACT_MOCK is simulation only');
 facadeOverride=new Proxy(api,{get(target,key){
  if(key==='readFamilySnapshot')return active=>{
   snapshotCalls.push(active);snapshotCount++;
   if(!contractMock)return target.readFamilySnapshot(active);
   const reason=fault.snapshotReason||(fault.read||fault.snapshotFailAt===snapshotCount?'read':null);
   if(reason)return{ok:false,epoch:target.familyClearEpoch(),reason};
   const state=target.readState(),budget=target.childBudget(active);return{ok:true,epoch:target.familyClearEpoch(),state:{...state,budget},budget,persisted:!fault.write};
  };
  if(contractMock&&key==='childBudget')return active=>fault.read?null:target.childBudget(active);
  if(contractMock&&key==='preparePrintShop')return epoch=>fault.read||fault.prepareRead?false:target.preparePrintShop(epoch);
  return Reflect.get(target,key);
 }});
 if(baselineR5)files.set(path.join(outdir,'subpackages/print-shop/play/play.js'),fs.readFileSync('artifacts/print-shop-20261022/page-r5-before-r6.js','utf8'));

 load(path.join(outdir,'subpackages/print-shop/play/play.js'));assert.ok(definition);
 function page(){const p={...definition,data:{...(baselineR5?{readFailureReason:'',budgetUnsaved:false}:{}),...structuredClone(definition.data)}};p.setData=(patch,callback)=>{if(patch.paperFrame){if(fault.draw)throw Error('mock view frame failure');draws++;events.push({type:'draw',at:now,frame:structuredClone(patch.paperFrame)});}Object.assign(p.data,patch);if(callback){if(fault.viewDelay)viewCallbacks.push(callback);else callback();}};currentPage=p;p.onLoad();p.onShow();return p;}
 function credential(p,handler,match={}){const c=controls(template,plain(p.data)).find(c=>c.handler===handler&&Object.entries(match).every(([k,v])=>c.event.currentTarget.dataset[k]===v));assert.ok(c,`enabled WXML control ${handler}:${JSON.stringify(match)} at ${p.data.game?.level}/${p.data.game?.phase}/${p.data.inspection}`);return structuredClone(c.event);}
 function flushQueries(){let n=0;while(pendingQueries.length){assert.ok(n++<30);pendingQueries.shift()();}}
 function flushViewsUntil(check){let n=0;while(!check()&&viewCallbacks.length){assert.ok(n++<30);viewCallbacks.shift()();}}
 function flush(){let n=0;while(frames.size&&n<8){const pending=[...frames.values()];frames.clear();for(const f of pending)f(n++*1000);}assert.equal(frames.size,0);}
 function tap(p,handler,match={}){p[handler](credential(p,handler,match));flush();}
 const act=(p,a)=>tap(p,'action',{action:a});
 const select=(p,level)=>{act(p,'tools');tap(p,'level',{level});};
 const enter=()=>{const p=page();if(p.data.view==='prepare')tap(p,'prepare');return p;};
 const cycle=p=>{act(p,'ink');act(p,'cover');act(p,'lift');};
 const place=(p,glyph,slot)=>{tap(p,'material',{glyph});tap(p,'cell',{slot});};
 const touch=(p,phase,points,changed=points,extra={})=>p['touch'+phase]({currentTarget:{dataset:{token:p.data.token,...extra}},touches:points.map(([x,y,identifier=1])=>({clientX:x,clientY:y,identifier})),changedTouches:changed.map(([x,y,identifier=1])=>({clientX:x,clientY:y,identifier}))});
 return{watchdogs,flushQueries,flushViewsUntil,api:facadeOverride,family,storage,snapshotCalls,snapshotCount:()=>snapshotCount,readCount:()=>readCount,writeCount:()=>writeAttempts,pendingQueries,fault,frames,clocks,navigation,scrolls,scrollCallbacks,viewCallbacks,events,viewport,rect,page,enter,tap,act,select,cycle,place,touch,credential,flush,advance:ms=>now+=ms,drawCount:()=>draws};
}
for(const width of [320,375,430])for(const large of [false,true])test(`实际WXML按钮驱动六关证书 ${width}/${large?'22px':'18px'}（模拟，非原生）`,async()=>{
 const h=await harness({width,large}),p=h.enter();assert.equal(p.data.large,large);assert.equal(p.data.surfaceError,true);
 for(const level of [1,2,3,4,5,6]){
  if(level!==1)h.select(p,level);
  const witness=PRINT_RESEARCH.witnesses.find(w=>w.level===level&&(level!==2||w.name.includes('wrong direction')));
  for(const a of witness.actions){if(a[0]==='place')h.place(p,a[1],a[2]);else if(a[0]==='remove'){h.tap(p,'cell',{slot:a[1]});h.act(p,'remove');}else if(a[0]==='plate')h.tap(p,'plate',{plate:a[1]});else if(a[0]==='offset')h.tap(p,'position',{dx:a[1],dy:a[2]});else if(a[0]==='deliver'&&!p.data.canDeliver){assert.match(p.data.currentStatus,/还不符合/);assert.ok(p.data.feedback);}
   else h.act(p,a[0]);}
  assert.equal(p.data.complete,true,`level ${level}`);if(level===6){const first=plain(p.data.game.accepted.home);h.act(p,'new');assert.equal(p.data.complete,true);assert.equal(p.data.game.sheet.length,0);assert.deepEqual(plain(p.data.game.accepted.home),first);}
 }
 assert.ok(h.scrolls.length>0);assert.ok(h.scrolls.every(s=>['#printWork','#printResult'].includes(s.selector)));assert.equal(h.api.readState().budget.active!==null,true);assert.equal(Object.keys(h.api.readState()).some(k=>/print|sheet/i.test(k)),false);
});
test('Page两种双页交付顺序、红先黑先，以及只读和当前操作分离',async()=>{
 const h=await harness(),p=h.enter();h.select(p,6);
 for(const [glyph,next]of [['山',false],['家',true]]){if(next){h.act(p,'new');h.tap(p,'cell',{slot:0});h.act(p,'remove');h.place(p,glyph,0);}else for(const [slot,g]of [glyph,'回','鸟','小'].entries())h.place(p,g,slot);h.cycle(p);h.act(p,'deliver');}
 assert.equal(p.data.complete,true);const saved=plain(p.data.game);h.tap(p,'inspect',{inspection:'hill'});assert.equal(p.data.inspectReadonly,true);assert.equal(p.data.canNew,false);p.commit({type:'new'});assert.deepEqual(plain(p.data.game),saved);h.tap(p,'inspect',{inspection:'work'});h.tap(p,'inspect',{inspection:'plate'});assert.equal(p.data.editable,false);h.tap(p,'inspect',{inspection:'work'});h.select(p,5);
 h.tap(p,'plate',{plate:'flower'});h.tap(p,'position',{dx:0,dy:0});h.cycle(p);h.act(p,'continue');const first=plain(p.data.game.sheet);h.tap(p,'plate',{plate:'frame'});h.cycle(p);assert.deepEqual(plain(p.data.game.sheet[0]),first[0]);h.act(p,'deliver');assert.equal(p.data.complete,true);
});
test('倒鸟与B3错序不准交，B4只换一字、样页与上一页不变',async()=>{
 const h=await harness(),p=h.enter();h.select(p,2);h.act(p,'turn');h.act(p,'ink');const s=plain(p.data.game);h.tap(p,'plate',{plate:'right'});assert.deepEqual(plain(p.data.game),s);h.act(p,'cover');h.act(p,'lift');assert.equal(p.data.canDeliver,false);assert.match(p.data.feedback,/脚在上面/);
 h.select(p,3);for(const [slot,g]of ['小','鸟','回','家'].entries())h.place(p,g,slot);h.cycle(p);assert.equal(p.data.canDeliver,false);assert.match(p.data.feedback,/字位/);
 h.select(p,4);const reference=plain(p.data.game.reference);h.tap(p,'cell',{slot:0});h.act(p,'remove');h.place(p,'山',0);assert.deepEqual(plain(p.data.game.slots),['山','回','鸟','小']);h.cycle(p);h.act(p,'deliver');assert.deepEqual(plain(p.data.game.reference),reference);
});
test('纸木工作台：满槽先取回、空盘实体归还和已交缩略快照独立（页面模拟）',async()=>{
 const h=await harness({width:240,large:true}),p=h.enter();h.select(p,4);
 const findSurface=nodes=>{for(const n of nodes){if(n.attrs.id==='printSurface')return n;const found=findSurface(n.children);if(found)return found;}};
 const surfaceLabel=()=>value(findSurface(template).attrs['aria-label'],plain(p.data));
 assert.match(surfaceLabel(),/选字和字槽按钮同样可用/);
 assert.equal(p.data.layoutFixed,false);assert.match(p.data.selection,/先点有字的槽/);
 assert.deepEqual(plain(p.data.tray).map(t=>t.glyph),['山']);
 h.tap(p,'material',{glyph:'山'});assert.match(p.data.selection,/先取消选择/);h.act(p,'cancel');
 h.tap(p,'cell',{slot:0});assert.equal(p.data.canRemove,true);h.act(p,'remove');
 assert.equal(p.data.game.slots[0],null);assert.ok(p.data.tray.some(t=>t.glyph==='家'));
 h.place(p,'山',0);h.tap(p,'cell',{slot:0});h.act(p,'cancel');
 assert.equal(p.data.selected,null);assert.equal(p.data.game.slots[0],'山');assert.ok(!p.data.tray.some(t=>t.glyph==='山'));
 h.select(p,3);for(const [slot,glyph] of ['家','回','鸟','小'].entries())h.place(p,glyph,slot);
 assert.equal(p.data.tray.length,0);assert.match(p.data.inPlateText,/家/);
 assert.equal(controls(template,plain(p.data)).filter(c=>c.handler==='material').length,0);
 assert.match(surfaceLabel(),/字盘空了.*取回字盘/);assert.doesNotMatch(surfaceLabel(),/选字和字槽按钮/);
 h.tap(p,'cell',{slot:0});h.act(p,'remove');assert.deepEqual(plain(p.data.tray).map(t=>t.glyph),['家']);
 assert.match(surfaceLabel(),/选字和字槽按钮同样可用/);assert.equal(controls(template,plain(p.data)).filter(c=>c.handler==='material').length,1);
 h.select(p,6);for(const [slot,glyph] of ['家','回','鸟','小'].entries())h.place(p,glyph,slot);
 h.cycle(p);h.act(p,'deliver');const home=plain(p.data.shelves.find(t=>t.id==='home').runs);assert.ok(home.length);
 assert.deepEqual(plain(p.data.shelves.find(t=>t.id==='hill').runs),[]);
 h.act(p,'new');h.tap(p,'cell',{slot:0});h.act(p,'remove');h.place(p,'山',0);h.cycle(p);h.act(p,'deliver');
 assert.deepEqual(plain(p.data.shelves.find(t=>t.id==='home').runs),home);
 assert.notDeepEqual(plain(p.data.shelves.find(t=>t.id==='hill').runs),home);
 h.tap(p,'inspect',{inspection:'home'});const saved=plain(p.data.game);
 assert.match(surfaceLabel(),/只读查看。点回到工作纸继续/);assert.doesNotMatch(surfaceLabel(),/选字|印刷动作/);
 assert.equal(controls(template,plain(p.data)).filter(c=>['material','cell','action'].includes(c.handler)).length,1); // header tools only
 p.commit({type:'new'});assert.deepEqual(plain(p.data.game),saved);h.tap(p,'inspect',{inspection:'work'});
 assert.match(surfaceLabel(),/印刷动作在下方/);assert.doesNotMatch(surfaceLabel(),/选字|只读查看/);
 h.select(p,1);assert.doesNotMatch(surfaceLabel(),/选字|字槽/);h.act(p,'cover');assert.doesNotMatch(surfaceLabel(),/选字|字槽/);
 assert.match(fs.readFileSync('miniprogram/src/subpackages/print-shop/play/play.wxml','utf8'),/wx:if="{{!tray.length}}"/);
});
test('覆纸期间后台/resize/工具/降级保留pending；旧token与重复揭纸不能添层',async()=>{
 const h=await harness({surface:true}),p=h.enter();h.act(p,'ink');const old=h.credential(p,'action',{action:'cover'});h.act(p,'cover');const pending=plain(p.data.game.pending);p.action(old);assert.deepEqual(plain(p.data.game.pending),pending);p.onHide();assert.equal(h.clocks.size,0);p.action(h.credential({...p,data:{...p.data,token:p.data.token}},'action',{action:'lift'}));assert.equal(p.data.game.phase,'covered');p.onShow();assert.deepEqual(plain(p.data.game.pending),pending);p.onResize();assert.deepEqual(plain(p.data.game.pending),pending);h.act(p,'tools');h.act(p,'tools');assert.deepEqual(plain(p.data.game.pending),pending);h.fault.query=true;p.initSurface();assert.equal(p.data.surfaceError,true);assert.deepEqual(plain(p.data.game.pending),pending);const lift=h.credential(p,'action',{action:'lift'});p.action(lift);p.action(lift);assert.equal(p.data.game.sheet.length,1);assert.equal(p.data.game.pending,null);
});
test('切关隔离、清epoch/冷Page不保存，晚到Canvas测量不能覆盖新关',async()=>{
 const h=await harness({surface:true}),p=h.enter();h.act(p,'ink');h.act(p,'cover');const paper=plain(p.data.game);h.select(p,6);h.place(p,'小',3);h.select(p,1);assert.deepEqual(plain(p.data.game),paper);
 h.fault.delay=true;p.onResize();assert.ok(h.pendingQueries.length);h.select(p,5);const current=plain(p.data.game);h.flushQueries();assert.deepEqual(plain(p.data.game),current);assert.equal(p._level,5);
 const old=h.credential(p,'action',{action:'ink'});assert.equal(h.family.clearFamily(),true);p.action(old);assert.deepEqual(plain(p.data.game),current);p.onShow();assert.equal(p.data.view,'prepare');assert.equal(p.data.game,null);assert.equal(h.api.printShopPrepared(),false);assert.equal(h.api.prepareRoad(h.api.familyClearEpoch()),true);assert.equal(h.api.printShopPrepared(),false);
 h.tap(p,'prepare');h.act(p,'ink');p.onUnload();const next=h.page();assert.equal(next.data.game.ink,false);assert.equal(next.data.game.level,1);assert.equal(next.data.game.sheet.length,0);
});
test('共享预算真实函数模拟到休息边界、恢复；退出失败及旧fail不能回写新会话',async()=>{
 const h=await harness(),p=h.enter();h.act(p,'ink');h.act(p,'cover');const snapshot=plain(p.data.game);h.advance(10*60_000);p.tick();assert.equal(p.data.view,'rest');assert.deepEqual(plain(p.data.game),snapshot);h.advance(10*60_000);p.tick();assert.equal(p.data.view,'play');assert.deepEqual(plain(p.data.game),snapshot);h.act(p,'lift');
 h.tap(p,'home');assert.equal(p._leaving,true);const failed=h.navigation.at(-1);failed.fail();assert.equal(p._leaving,false);assert.match(p.data.notice,/返回/);assert.equal(h.clocks.size,1);h.tap(p,'home');const second=h.navigation.at(-1);p.onHide();p.onShow();const token=p.data.token;second.fail();assert.equal(p.data.token,token);assert.equal(p._leaving,false);
});
test('拖动、Canvas点槽、纵滚与触摸取消保持材料；降级同样可完成',async()=>{
 const h=await harness({surface:true}),p=h.enter();h.select(p,3);Object.assign(h.rect,{height:p.data.height});
 h.tap(p,'material',{glyph:'家'});h.touch(p,'Start',[slotPoint(h,p,0)]);h.touch(p,'End',[],[slotPoint(h,p,0)]);assert.equal(p.data.game.slots[0],'家');
 h.touch(p,'Start',[slotPoint(h,p,0)]);h.touch(p,'Move',[slotPoint(h,p,1)]);h.touch(p,'End',[],[slotPoint(h,p,1)]);assert.equal(p.data.game.slots[0],null);assert.equal(p.data.game.slots[1],'家');
 const snapshot=plain(p.data.game);h.touch(p,'Start',[slotPoint(h,p,1)]);h.touch(p,'Cancel',[]);h.touch(p,'End',[],[slotPoint(h,p,2)]);assert.deepEqual(plain(p.data.game),snapshot);
 h.touch(p,'Start',[slotPoint(h,p,1)]);p.onPageScroll();h.touch(p,'End',[],[slotPoint(h,p,2)]);assert.deepEqual(plain(p.data.game),snapshot);
 h.touch(p,'Start',[slotPoint(h,p,1),[...slotPoint(h,p,1),2]]);h.touch(p,'End',[],[slotPoint(h,p,2)]);assert.deepEqual(plain(p.data.game),snapshot);
 assert.ok(p.data.runs.length||p.data.reliefRuns.length||p.data.covered);assert.equal(h.frames.size,0);
});
test('页面保留正常滚动和未拦截纵向手势（模板检查不代替原生）',()=>{
 const config=JSON.parse(fs.readFileSync('miniprogram/src/subpackages/print-shop/play/play.json','utf8'));assert.equal(config.disableScroll,false);
 const wxml=fs.readFileSync('miniprogram/src/subpackages/print-shop/play/play.wxml','utf8');assert.ok(!wxml.includes('catchtouchmove'));parseTemplate(wxml);
});

test('延迟Canvas初始化跨普通动作仍绘制最新状态，跨退出/换关仍拒绝旧测量',async()=>{
 const h=await harness({surface:true});h.fault.delay=true;const p=h.enter();assert.ok(h.pendingQueries.length);h.act(p,'ink');const snapshot=plain(p.data.game);h.flushQueries();assert.ok(p._surfaceReady);assert.ok(p.data.runs.length||p.data.reliefRuns.length||p.data.covered);assert.deepEqual(plain(p.data.game),snapshot);assert.equal(p.data.game.ink,true);
 p.onResize();const stale=[...h.pendingQueries];h.pendingQueries.length=0;p.onHide();for(const f of stale)f();assert.equal(p._surfaceReady,false);assert.equal(h.frames.size,0);
});


test('模板reader拒绝WCC报错的同节点else/for及断开的条件分支',()=>{
 const bad='<view wx:if="{{covered}}"></view><view wx:else wx:for="{{runs}}"></view>';
 assert.throws(()=>parseTemplate(bad),/WCC: for must be nested/);
 assert.throws(()=>parseTemplate('<view wx:if="{{ok}}"></view><view wx:elif="{{other}}" wx:for="{{items}}"></view>'),/WCC: for must be nested/);
 assert.throws(()=>parseTemplate('<view wx:if="{{ok}}"></view><view></view><view wx:else></view>'),/adjacent/);
 assert.throws(()=>parseTemplate('<view wx:if="{{ok}}"></view><view wx:else></view><view wx:else></view>'),/adjacent/);
 const valid=parseTemplate('<view wx:if="{{covered}}"></view><block wx:else><view wx:for="{{runs}}"></view></block>');
 assert.equal(valid[1].name,'block');assert.equal(valid[1].children[0].attrs['wx:for'],'{{runs}}');
});

// Coordinates are page coordinates; final release deliberately differs from the
// last move. These assert formal slots, selected material, ghost and tap effects.
const slotPoint=(h,p,slot)=>[h.rect.left+(12+(p.data.width-24)/4*(slot+.5))*h.rect.width/p.data.width,h.rect.top+h.rect.height/2];
for(const ending of ['remaining-finger','two-ended','cancel','second-start','second-move'])test(`当前手势${ending}取消且后续合成tap不能选字或放字（模拟）`,async()=>{
 const h=await harness({surface:true}),p=h.enter();h.select(p,3);
 const source=[50,h.rect.top+p.data.height+40],dest=slotPoint(h,p,0),before=plain(p.data.game);
 h.touch(p,'Start',[source],[source],{glyph:'家'});h.touch(p,'Move',[dest]);assert.ok(p.data.ghost);
 if(ending==='remaining-finger')h.touch(p,'End',[[...dest,2]],[dest]);
 if(ending==='two-ended')h.touch(p,'End',[],[dest,[...dest,2]]);
 if(ending==='cancel')h.touch(p,'Cancel',[]);
 if(ending==='second-start'){h.touch(p,'Start',[dest,[...dest,2]]);h.touch(p,'End',[],[dest]);}
 if(ending==='second-move'){h.touch(p,'Move',[dest,[...dest,2]]);h.touch(p,'End',[],[dest]);}
 assert.deepEqual(plain(p.data.game),before);assert.equal(p._drag,null);assert.equal(p.data.ghost,null);
 h.tap(p,'material',{glyph:'家'});h.tap(p,'cell',{slot:0});assert.equal(p.data.material,null);assert.equal(p.data.selected,null);assert.deepEqual(plain(p.data.game),before);
 h.advance(351);h.place(p,'家',0);assert.equal(p.data.game.slots[0],'家');
});
for(const phase of ['Start','Move','End','Cancel'])test(`旧token touch${phase}不得清掉新手势、拖影或改正式状态（模拟）`,async()=>{
 const h=await harness({surface:true}),p=h.enter();h.select(p,3);const old=p.data.token;p.onResize();h.tap(p,'material',{glyph:'家'});
 const start=slotPoint(h,p,0),last=slotPoint(h,p,1),final=slotPoint(h,p,2);
 h.touch(p,'Start',[start]);h.touch(p,'Move',[last]);const drag=p._drag,snapshot=plain(p.data),ignore=p._ignoreTapUntil;
 h.touch(p,phase,[],[final],{token:old});assert.equal(p._drag,drag);assert.deepEqual(plain(p.data),snapshot);assert.equal(p._ignoreTapUntil,ignore);
 h.touch(p,'End',[],[final]);assert.deepEqual(plain(p.data.game.slots),[null,null,'家',null]);assert.equal(p.data.ghost,null);
});
test('最终松手坐标决定落槽；无move仍识别拖放，回程仍是拖放而非点击（模拟）',async()=>{
 const h=await harness({surface:true}),p=h.enter();h.select(p,3);
 const start=[50,h.rect.top+p.data.height+40],one=slotPoint(h,p,1),two=slotPoint(h,p,2);
 h.touch(p,'Start',[start],[start],{glyph:'家'});h.touch(p,'End',[],[two]);assert.deepEqual(plain(p.data.game.slots),[null,null,'家',null]);
 h.advance(351);h.touch(p,'Start',[two]);h.touch(p,'Move',[one]);h.touch(p,'End',[],[two]);assert.deepEqual(plain(p.data.game.slots),[null,null,'家',null]);assert.equal(p.data.selected,null);
 h.advance(351);h.touch(p,'Start',[two]);h.touch(p,'Move',[one]);h.touch(p,'End',[],[[h.rect.left-5,h.rect.top+30]]);assert.deepEqual(plain(p.data.game.slots),[null,null,'家',null]);assert.match(p.data.notice,/没有放进槽/);
 h.advance(351);h.place(p,'回',1);const before=plain(p.data.game);h.touch(p,'Start',[two]);h.touch(p,'Move',[slotPoint(h,p,0)]);h.touch(p,'End',[],[one]);assert.deepEqual(plain(p.data.game),before);assert.match(p.data.notice,/已有字/);
});

test('触摸结束身份/坐标缺失取消，单指轻点仍可选字；普通tick不抢滚（模拟）',async()=>{
 const h=await harness({surface:true}),p=h.enter();h.select(p,3);const source=[50,h.rect.top+p.data.height+40],dest=slotPoint(h,p,0);
 for(const changed of [[[...dest,2]],[],[[NaN,dest[1]]]]){
  const before=plain(p.data.game);h.touch(p,'Start',[source],[source],{glyph:'家'});h.touch(p,'Move',[dest]);h.touch(p,'End',[],changed);assert.deepEqual(plain(p.data.game),before);assert.equal(p._drag,null);assert.equal(p.data.ghost,null);h.tap(p,'material',{glyph:'家'});assert.equal(p.data.material,null);h.advance(351);
 }
 h.touch(p,'Start',[source],[source],{glyph:'家'});h.touch(p,'End',[],[source]);h.tap(p,'material',{glyph:'家'});assert.equal(p.data.material,'家');
 const n=h.scrolls.length;p.tick();p.tick();assert.equal(h.scrolls.length,n);
});
test('动作滚动到工作面或结果；结果按钮在材料前，模型尺寸覆盖320/375/430及大字',async()=>{
 const estimates=[];
 for(const width of [320,375,430])for(const large of [false,true]){
  const h=await harness({width,large,surface:true}),p=h.enter();assert.ok(p.data.height>=112&&p.data.height<=220);estimates.push({viewportWidth:width,viewportHeight:h.viewport.windowHeight,font:large?22:18,stageWidth:p.data.width,stageHeight:p.data.height});
  assert.ok(p.data.stageHeight>p.data.height,'the printable inner surface stays inside the platen');
  assert.equal(controls(template,plain(p.data)).some(c=>c.event.currentTarget.dataset.action==='new'),true);
  h.act(p,'cover');assert.equal(h.scrolls.at(-1).selector,'#printWork');h.act(p,'lift');assert.equal(h.scrolls.at(-1).selector,'#printResult');assert.match(p.data.feedback,/没有墨/);
  const c=controls(template,plain(p.data)),newIndex=c.findIndex(c=>c.event.currentTarget.dataset.action==='new');assert.ok(newIndex>=0);
  h.act(p,'new');assert.equal(h.scrolls.at(-1).selector,'#printWork');h.act(p,'ink');assert.equal(h.scrolls.at(-1).selector,'#printWork');h.act(p,'cover');h.act(p,'lift');h.act(p,'deliver');assert.equal(h.scrolls.at(-1).selector,'#printResult');assert.match(p.data.notice,/书架/);
  h.select(p,3);h.cycle(p);const all=controls(template,plain(p.data));assert.ok(all.some(c=>c.event.currentTarget.dataset.action==='new'));
 }
 fs.writeFileSync(path.join(evidenceRoot,'layout-model-r3.json'),JSON.stringify({status:'VM dimension model only; no native text wrapping, visibility or touch geometry proof',estimates},null,2)+'\n');
 const wxml=fs.readFileSync('miniprogram/src/subpackages/print-shop/play/play.wxml','utf8'),css=fs.readFileSync('miniprogram/src/subpackages/print-shop/play/play.wxss','utf8');assert.ok(wxml.indexOf('ps-flip-guide')<wxml.indexOf('ps-stage'));assert.ok(wxml.indexOf('id="printResult"')<wxml.indexOf('ps-slot-row'));assert.match(wxml,/>印版<.*>纸背<.*>印面</);assert.match(wxml,/沿左边翻开/);assert.ok(!css.includes('text-decoration:underline'));
});

test('审查原始复现：版上有墨字块拖动，控件外第二指仍在，版面/墨和合成tap均不变',async()=>{
 const h=await harness({surface:true}),p=h.enter();h.select(p,3);h.place(p,'家',0);h.act(p,'ink');
 const before=plain(p.data.game),start=slotPoint(h,p,0),dest=slotPoint(h,p,1);
 h.touch(p,'Start',[start]);h.touch(p,'Move',[dest]);h.touch(p,'End',[[1000,1000,2]],[dest]);
 h.tap(p,'cell',{slot:1});h.tap(p,'material',{glyph:'鸟'});assert.deepEqual(plain(p.data.game),before);assert.equal(p.data.game.ink,true);assert.equal(p.data.selected,null);assert.equal(p.data.material,null);
});
for(const change of ['level','hide','resize','motion'])test(`揭纸旧RAF跨${change}不再绘制或更改新状态（实际Page回调模拟）`,async()=>{
 const h=await harness({surface:true}),p=h.enter();h.act(p,'ink');h.act(p,'cover');p.action(h.credential(p,'action',{action:'lift'}));assert.equal(h.frames.size,1);
 const first=[...h.frames.values()][0];h.frames.clear();first(0);const old=[...h.frames.values()][0];assert.equal(typeof old,'function');
 if(change==='level')h.select(p,3);if(change==='hide')p.onHide();if(change==='resize')p.onResize();if(change==='motion'){p.data.motion=false;p.draw(true);assert.equal(h.frames.size,0);}
 const before=plain(p.data),draws=h.drawCount();old(300);old(600);assert.equal(h.drawCount(),draws);assert.deepEqual(plain(p.data),before);
});

test('多指取消后迟到的最后松手仍抑制合成tap，新单指手势可恢复（模拟）',async()=>{
 const h=await harness({surface:true}),p=h.enter();h.select(p,3);const source=[50,h.rect.top+p.data.height+40],dest=slotPoint(h,p,0),before=plain(p.data.game);
 h.touch(p,'Start',[source],[source],{glyph:'家'});h.touch(p,'Move',[dest]);h.touch(p,'End',[[...dest,2]],[dest]);h.advance(1000);
 h.touch(p,'End',[],[[...dest,2]]);h.tap(p,'material',{glyph:'家'});h.tap(p,'cell',{slot:0});assert.deepEqual(plain(p.data.game),before);assert.equal(p.data.material,null);
 h.advance(351);h.touch(p,'Start',[source],[source],{glyph:'家'});h.touch(p,'End',[],[dest]);assert.equal(p.data.game.slots[0],'家');
});

for(const level of [3,6])test(`r5复现B${level}：先定位画布再启动420ms翻页，关键左翻完成后才滚结果（调度模拟）`,async()=>{
 const h=await harness({surface:true}),p=h.enter();h.select(p,level);for(const [slot,g]of ['家','回','鸟','小'].entries())h.place(p,g,slot);h.act(p,'ink');h.act(p,'cover');
 h.scrolls.length=0;h.events.length=0;h.fault.scrollDelay=true;
 p.action(h.credential(p,'action',{action:'lift'}));assert.equal(p.data.game.phase,'revealed');
 assert.deepEqual(h.scrolls.map(s=>[s.selector,s.duration]),[['#printWork',0]]);assert.equal(h.frames.size,0,'do not start before surface scroll completes');
 h.advance(100);h.scrollCallbacks.shift()();assert.equal(h.frames.size,1);assert.equal(p.data.busy,true);
 const snapshot=plain(p.data.game);
 let previousTime=0;for(const time of [0,160,189,303,361,419]){h.advance(time-previousTime);previousTime=time;const f=[...h.frames.values()][0];h.frames.clear();f(time);assert.equal(p.data.busy,true);assert.equal(h.scrolls.length,1,'no result scroll during hinge/front/translation frames');}
 const last=[...h.frames.values()][0];h.frames.clear();h.advance(1);last(420);assert.equal(p.data.busy,false);assert.deepEqual(h.scrolls.map(s=>s.selector),['#printWork','#printResult']);
 const finalDraw=h.events.findLastIndex(e=>e.type==='draw'),result=h.events.findIndex(e=>e.type==='scroll'&&e.selector==='#printResult');assert.ok(result>finalDraw);assert.deepEqual(plain(p.data.game),snapshot);
 const count=h.scrolls.length,draws=h.drawCount();last(840);assert.equal(h.scrolls.length,count);assert.equal(h.drawCount(),draws,'completed RAF is terminal');
 fs.writeFileSync(path.join(evidenceRoot,`reveal-scroll-r5-b${level}.json`),JSON.stringify({status:'Page scheduler simulation only, not native visibility evidence',events:h.events},null,2)+'\n');
});

test('r5揭纸等待视图确认和工作面定位；完成帧后再确认结果视图才滚反馈',async()=>{
 const h=await harness({surface:true}),p=h.enter();h.select(p,6);h.act(p,'ink');h.act(p,'cover');h.scrolls.length=0;
 h.fault.viewDelay=true;h.fault.scrollDelay=true;p.action(h.credential(p,'action',{action:'lift'}));assert.equal(h.scrolls.length,0);assert.equal(h.frames.size,0);assert.equal(h.viewCallbacks.length,1);
 h.flushViewsUntil(()=>h.scrolls.length>0);assert.deepEqual(h.scrolls.map(s=>s.selector),['#printWork']);assert.equal(h.frames.size,0);
 h.scrollCallbacks.shift()();h.flushViewsUntil(()=>h.frames.size>0);let f=[...h.frames.values()][0];h.frames.clear();f(0);h.flushViewsUntil(()=>h.frames.size>0);f=[...h.frames.values()][0];h.frames.clear();f(420);assert.equal(p.data.busy,true,'final frame must be acknowledged before finishing');h.viewCallbacks.shift()();
 assert.equal(p.data.busy,false);assert.equal(h.frames.size,0);assert.equal(h.scrolls.length,1,'final view acknowledgement still pending');assert.equal(h.viewCallbacks.length,1);
 h.viewCallbacks.shift()();assert.deepEqual(h.scrolls.map(s=>s.selector),['#printWork','#printResult']);
});
for(const change of ['hide','resize','tools','level','epoch','new','rest','redraw'])test(`r5迟到揭纸调度跨${change}：布局/滚动/RAF/结果确认均不影响新状态`,async()=>{
 for(const stage of ['layout','scroll','frame','result-ack']){
  const h=await harness({surface:true}),p=h.enter();h.select(p,3);h.act(p,'ink');h.act(p,'cover');
  h.fault.viewDelay=stage==='layout';h.fault.scrollDelay=stage==='scroll';p.action(h.credential(p,'action',{action:'lift'}));let late;
  if(stage==='layout')late=h.viewCallbacks.shift();
  if(stage==='scroll')late=h.scrollCallbacks.shift();
  if(stage==='frame'||stage==='result-ack'){
   const first=[...h.frames.values()][0];h.frames.clear();first(0);const frame=[...h.frames.values()][0];h.frames.clear();
   if(stage==='frame')late=()=>frame(420);else{h.fault.viewDelay=true;frame(420);late=h.viewCallbacks.shift();}
  }
  assert.equal(typeof late,'function',stage);
  if(change==='hide')p.onHide();if(change==='resize')p.onResize();if(change==='tools')h.act(p,'tools');if(change==='level')h.select(p,5);
  if(change==='epoch'){assert.equal(h.family.clearFamily(),true);p.onShow();}if(change==='new')h.act(p,'new');if(change==='rest'){h.advance(10*60_000);p.tick();assert.equal(p.data.view,'rest');}if(change==='redraw')p.draw();
  const snapshot=plain(p.data),scrolls=h.scrolls.length,draws=h.drawCount(),frames=h.frames.size;
  late();late();assert.equal(h.scrolls.length,scrolls,stage);assert.equal(h.drawCount(),draws,stage);assert.equal(h.frames.size,frames,stage);assert.deepEqual(plain(p.data),snapshot,stage);
 }
});
for(const mode of ['motion-off','surface-fallback','position-failed','draw-failed'])test(`r5 ${mode}直接提供正确印迹和结果，无悬挂或迟到滚动`,async()=>{
 const h=await harness({surface:mode!=='surface-fallback'}),p=h.enter();h.select(p,3);for(const [slot,g]of ['家','回','鸟','小'].entries())h.place(p,g,slot);h.act(p,'ink');h.act(p,'cover');
 if(mode==='motion-off')p.data.motion=false;if(mode==='position-failed')h.fault.scrollFail=true;
 h.scrolls.length=0;p.action(h.credential(p,'action',{action:'lift'}));
 if(mode==='draw-failed'){h.fault.draw=true;const old=[...h.frames.values()][0];h.frames.clear();old(0);const count=h.scrolls.length;old(420);assert.equal(h.scrolls.length,count);assert.match(p.data.notice,/动效暂时不可用/);}
 assert.equal(p.data.busy,false);assert.equal(h.frames.size,0);assert.equal(p.data.game.sheet.length,1);assert.equal(p.data.canDeliver,true);assert.match(p.data.feedback,/可以交/);assert.equal(h.scrolls.at(-1).selector,'#printResult');
 if(mode==='motion-off'||mode==='surface-fallback')assert.deepEqual(h.scrolls.map(s=>s.selector),['#printResult']);
 const count=h.scrolls.length;p.tick();assert.equal(h.scrolls.length,count);
});

test('r6 cold读取未知不准备、不伪造休息，可见重试且可退出，恢复读取才准备',async()=>{
 const h=await harness({surface:true});h.fault.read=true;const before=plain([...h.storage]);
 const writes=h.writeCount(),p=h.page();assert.equal(h.writeCount(),writes);assert.equal(p.data.view,'unavailable');assert.equal(p._game,null);assert.equal(h.api.printShopPrepared(),false);assert.equal(p.data.restSeconds,0);assert.deepEqual(plain([...h.storage]),before);
 assert.ok(h.credential(p,'retryRead'));const stale={currentTarget:{dataset:{token:p.data.token}}};p.prepare(stale);assert.equal(h.api.printShopPrepared(),false);h.tap(p,'home');const fail=h.navigation.at(-1);assert.ok(fail);fail.fail();assert.equal(p.data.view,'unavailable');assert.match(p.data.notice,/返回/);assert.ok(h.credential(p,'retryRead'));
 h.fault.read=false;h.tap(p,'retryRead');assert.equal(p.data.view,'prepare');h.tap(p,'prepare');assert.equal(p.data.view,'play');assert.equal(h.api.printShopPrepared(),true);
});
test('r6 warm读取未知保留各关、pending纸与已交书架；取消选择拖影且恢复实际会话',async()=>{
 const h=await harness({surface:true}),p=h.enter();h.select(p,6);for(const [slot,g]of ['家','回','鸟','小'].entries())h.place(p,g,slot);h.cycle(p);h.act(p,'deliver');h.act(p,'new');h.act(p,'ink');h.act(p,'cover');
 const game=plain(p._game),games=plain(p._games),storage=plain([...h.storage]),level=p._level,writes=h.writeCount();h.fault.read=true;p.tick();assert.equal(h.writeCount(),writes);
 assert.equal(p.data.view,'unavailable');assert.equal(p.data.restSeconds,0);assert.equal(p._level,level);assert.deepEqual(plain(p._game),game);assert.deepEqual(plain(p._games),games);assert.deepEqual(plain([...h.storage]),storage);assert.equal(p.data.ghost,null);assert.equal(p.data.selected,null);assert.equal(p.data.material,null);assert.equal(h.frames.size,0);assert.equal(h.api.printShopPrepared(),true);
 h.fault.read=false;h.tap(p,'retryRead');assert.equal(p.data.view,'play');assert.deepEqual(plain(p._game),game);h.act(p,'lift');assert.equal(p.data.game.sheet.length,1);assert.deepEqual(plain(p.data.game.accepted),game.accepted);
});

test('r6许可两次读取第二次失败不能上墨；准备helper失败也不授予新许可',async()=>{
 const h=await harness({surface:true}),p=h.enter(),before=plain(p._game);const old=h.credential(p,'action',{action:'ink'});
 if(contractMock)h.fault.snapshotFailAt=h.snapshotCount()+2;else h.fault.readAt=h.readCount()+2;
 p.action(old);assert.equal(p.data.view,'unavailable');assert.deepEqual(plain(p._game),before);assert.equal(p.data.game.ink,false);
 h.fault.snapshotFailAt=0;h.fault.readAt=0;h.tap(p,'retryRead');assert.equal(p.data.view,'play');p.action(old);assert.deepEqual(plain(p._game),before,'old token remains invalid after recovery');
 const cold=await harness(),q=cold.page();if(contractMock)cold.fault.prepareRead=true;else cold.fault.readAt=cold.readCount()+2;
 cold.tap(q,'prepare');assert.equal(cold.api.printShopPrepared(),false);assert.equal(q._game,null);assert.ok(['prepare','unavailable'].includes(q.data.view));
});
test('r6读写双故障不覆盖记录；恢复读仍写失败可玩但明确未保存，完全恢复清提示',async()=>{
 const h=await harness({surface:true,large:true}),p=h.enter();h.act(p,'ink');h.act(p,'cover');const game=plain(p._game),stored=plain([...h.storage]);
 h.fault.read=true;h.fault.write=true;h.advance(1000);p.tick();p.tick();assert.equal(p.data.view,'unavailable');assert.deepEqual(plain([...h.storage]),stored);assert.deepEqual(plain(p._game),game);assert.equal(p.data.large,true);
 p.onHide();p.onShow();assert.equal(p.data.view,'unavailable');assert.deepEqual(plain(p._game),game);
 h.fault.read=false;h.tap(p,'retryRead');assert.equal(p.data.view,'play');assert.equal(p.data.budgetUnsaved,true);assert.equal(p.data.large,true);assert.deepEqual(plain(p._game),game);
 h.fault.write=false;h.advance(1000);p.tick();assert.equal(p.data.budgetUnsaved,false);h.act(p,'lift');assert.equal(p.data.game.sheet.length,1);
});
test('r6实际休息读取未知不伪造/解除，恢复依同一真实截止时间，期满恢复盖纸状态',async()=>{
 const h=await harness({surface:true}),p=h.enter();h.act(p,'ink');h.act(p,'cover');h.advance(10*60_000);p.tick();assert.equal(p.data.view,'rest');const before=plain(p._game),seconds=p.data.restSeconds,deadline=h.storage.get('family-play:v1').budget.restUntil;
 h.fault.read=true;p.tick();assert.equal(p.data.view,'unavailable');assert.equal(p.data.restSeconds,0);assert.deepEqual(plain(p._game),before);h.advance(1000);p.tick();assert.equal(p.data.view,'unavailable');
 h.fault.read=false;h.tap(p,'retryRead');assert.equal(p.data.view,'rest');assert.equal(p.data.restSeconds,seconds-1);assert.equal(h.storage.get('family-play:v1').budget.restUntil,deadline);assert.deepEqual(plain(p._game),before);
 h.advance(seconds*1000);p.tick();assert.equal(p.data.view,'play');assert.equal(p.data.game.phase,'covered');h.act(p,'lift');assert.equal(p.data.game.sheet.length,1);
});
for(const stage of ['layout','scroll','frame','result-ack'])test(`r6读取故障在揭纸${stage}阻止迟到绘制/滚动，恢复不重放动画或添纸层`,async()=>{
 const h=await harness({surface:true}),p=h.enter();h.select(p,6);for(const [slot,g]of ['家','回','鸟','小'].entries())h.place(p,g,slot);h.act(p,'ink');h.act(p,'cover');
 h.fault.viewDelay=stage==='layout';h.fault.scrollDelay=stage==='scroll';p.action(h.credential(p,'action',{action:'lift'}));let late;
 if(stage==='layout')late=h.viewCallbacks.shift();if(stage==='scroll')late=h.scrollCallbacks.shift();
 if(stage==='frame'||stage==='result-ack'){const first=[...h.frames.values()][0];h.frames.clear();first(0);const frame=[...h.frames.values()][0];h.frames.clear();if(stage==='frame')late=()=>frame(420);else{h.fault.viewDelay=true;frame(420);late=h.viewCallbacks.shift();}}
 const game=plain(p._game),scrolls=h.scrolls.length,draws=h.drawCount();h.fault.read=true;late();assert.equal(p.data.view,'unavailable');assert.equal(h.scrolls.length,scrolls);assert.equal(h.drawCount(),draws);assert.deepEqual(plain(p._game),game);assert.equal(h.frames.size,0);
 late();h.fault.read=false;h.fault.viewDelay=false;h.fault.scrollDelay=false;h.tap(p,'retryRead');assert.equal(p.data.view,'play');assert.deepEqual(plain(p._game),game);assert.equal(h.frames.size,0);const recoveredDraws=h.drawCount(),recoveredScrolls=h.scrolls.length;late();assert.equal(h.drawCount(),recoveredDraws);assert.equal(h.scrolls.length,recoveredScrolls);
});
test('r6拖动松手时读失败仅取消瞬态，旧token不能提交；清除epoch仍作废正式状态',async()=>{
 const h=await harness({surface:true}),p=h.enter();h.select(p,3);h.place(p,'家',0);h.act(p,'ink');const before=plain(p._game),start=slotPoint(h,p,0),end=slotPoint(h,p,1),old=h.credential(p,'cell',{slot:1});
 h.touch(p,'Start',[start]);h.touch(p,'Move',[end]);assert.ok(p.data.ghost);h.fault.read=true;h.touch(p,'End',[],[end]);assert.equal(p.data.view,'unavailable');assert.deepEqual(plain(p._game),before);assert.equal(p._drag,null);assert.equal(p.data.ghost,null);p.cell(old);assert.deepEqual(plain(p._game),before);
 h.fault.read=false;h.tap(p,'retryRead');assert.deepEqual(plain(p._game),before);assert.equal(h.family.clearFamily(),true);p.onShow();assert.equal(p._game,null);assert.equal(p.data.view,'prepare');assert.equal(h.api.printShopPrepared(),false);
});
for(const reason of ['invalid','conflict'])test(`r6 ${reason}未知不当未准备或休息，重试不覆盖正式纸页`,async()=>{
 const h=await harness({surface:true}),p=h.enter();h.act(p,'ink');h.act(p,'cover');const before=plain(p._game),stored=structuredClone(h.storage.get('family-play:v1'));
 if(contractMock)h.fault.snapshotReason=reason;
 else if(reason==='invalid')h.storage.set('family-play:v1',false);
 else{h.fault.write=true;h.advance(1000);p.tick();h.fault.write=false;h.storage.set('family-play:v1',{...stored,budget:{used:7,active:null,restUntil:stored.budget.restUntil+60000}});}
 p.tick();assert.equal(p.data.view,'unavailable');assert.equal(p.data.readFailureReason,reason);assert.equal(h.api.printShopPrepared(),true);assert.equal(p.data.restSeconds,0);assert.deepEqual(plain(p._game),before);
 const raw=plain(h.storage.get('family-play:v1'));h.tap(p,'retryRead');assert.equal(p.data.view,'unavailable');assert.deepEqual(plain(h.storage.get('family-play:v1')),raw);
});

test('r6同一Page六关不同阶段均跨读失败保留，恢复后逐关取回不替换正式会话',async()=>{
 const h=await harness({surface:true}),p=h.enter();
 for(const level of [1,2,3,4,5,6]){
  if(level!==1)h.select(p,level);
  if(level===1){h.act(p,'ink');h.act(p,'cover');}
  if(level===2){h.act(p,'turn');h.act(p,'ink');}
  if(level===3)h.place(p,'小',0);
  if(level===4){h.tap(p,'cell',{slot:0});h.act(p,'remove');h.place(p,'山',0);h.act(p,'ink');h.act(p,'cover');}
  if(level===5){h.cycle(p);h.act(p,'continue');}
  if(level===6){for(const [slot,g]of ['家','回','鸟','小'].entries())h.place(p,g,slot);h.cycle(p);h.act(p,'deliver');h.act(p,'new');h.act(p,'ink');h.act(p,'cover');}
 }
 const games=plain(p._games),current=plain(p._game),writes=h.writeCount();h.fault.read=true;p.tick();p.onHide();p.onShow();p.onResize();assert.equal(p.data.view,'unavailable');assert.deepEqual(plain(p._games),games);assert.deepEqual(plain(p._game),current);assert.equal(h.writeCount(),writes);
 h.fault.read=false;h.tap(p,'retryRead');for(const level of [1,2,3,4,5,6]){h.select(p,level);assert.deepEqual(plain(p._game),games[level]);}
});
test('r6真实共享预算1/4/14/16秒：未知间隔不计时，恢复读取保留最新偏好作品',async()=>{
 if(contractMock)return; // The API shim cannot prove shared budget accounting.
 const h=await harness({surface:true});h.advance(1000);const p=h.enter();h.act(p,'ink');h.act(p,'cover');
 const stored=structuredClone(h.storage.get('family-play:v1')),firstFavorite=h.family.catalog.units[0].id;
 h.advance(3000);h.fault.read=true;const writes=h.writeCount();p.tick();assert.equal(p.data.view,'unavailable');assert.equal(h.writeCount(),writes);
 h.advance(10000);p.tick();p.onHide();p.onShow();assert.equal(h.writeCount(),writes);
 h.storage.set('family-play:v1',{...stored,large:true,limit:15,favorites:[firstFavorite],stories:{syntheticRecovery:{text:'合成作品保留断言'}}});
 h.fault.read=false;h.tap(p,'retryRead');assert.equal(p.data.view,'play');assert.equal(p.data.large,true);let actual=h.storage.get('family-play:v1');assert.equal(actual.budget.used,3000);assert.equal(actual.limit,15);assert.deepEqual(actual.favorites,[firstFavorite]);assert.equal(actual.stories.syntheticRecovery.text,'合成作品保留断言');
 h.advance(2000);p.onHide();actual=h.storage.get('family-play:v1');assert.equal(actual.budget.used,5000);assert.equal(actual.budget.active,null);assert.equal(actual.large,true);assert.equal(actual.stories.syntheticRecovery.text,'合成作品保留断言');
});
test('r6晚到Canvas测量读失败不当画布故障，恢复不会接收旧测量',async()=>{
 const h=await harness({surface:true}),p=h.enter();h.act(p,'ink');h.act(p,'cover');const before=plain(p._game);h.fault.delay=true;p.onResize();const old=h.pendingQueries.shift();assert.equal(typeof old,'function');const draws=h.drawCount();h.fault.read=true;old();assert.equal(p.data.view,'unavailable');assert.equal(p.data.surfaceError,false);assert.equal(h.drawCount(),draws);assert.deepEqual(plain(p._game),before);
 h.fault.read=false;h.fault.delay=false;h.tap(p,'retryRead');assert.equal(p.data.view,'play');const after=h.drawCount();old();assert.equal(h.drawCount(),after);assert.deepEqual(plain(p._game),before);
});

test('r6可信重读触发大字重排时，旧按钮/拖动不得继续提交到新token',async()=>{
 for(const source of ['action','touch']){
  const h=await harness({surface:true}),p=h.enter();h.select(p,3);h.place(p,'家',0);const before=plain(p._game),start=slotPoint(h,p,0),end=slotPoint(h,p,1),old=h.credential(p,'action',{action:'ink'});
  if(source==='touch'){h.touch(p,'Start',[start]);h.touch(p,'Move',[end]);assert.ok(p.data.ghost);}
  const stored=structuredClone(h.storage.get('family-play:v1'));h.storage.set('family-play:v1',{...stored,large:true});
  if(source==='action')p.action(old);else h.touch(p,'End',[],[end]);
  assert.equal(p.data.large,true);assert.deepEqual(plain(p._game),before,source);assert.equal(p.data.ghost,null);assert.equal(p._drag,null);
 }
});

for(const kind of ['move','measure','RAF'])test(`r7跨毫秒${kind}高频只读，正式局面与预算不变且零预算写`,async()=>{
 const h=await harness({surface:true}),p=h.enter();h.select(p,3);h.place(p,'家',0);
 let count,run;
 if(kind==='move'){const start=slotPoint(h,p,0);h.touch(p,'Start',[start]);count=60;run=i=>h.touch(p,'Move',[[start[0]+12+i,start[1]]]);}
 if(kind==='measure'){count=10;run=()=>p.measureRect();}
 if(kind==='RAF'){h.act(p,'ink');h.act(p,'cover');p.action(h.credential(p,'action',{action:'lift'}));count=20;run=i=>{const f=[...h.frames.values()][0];assert.equal(typeof f,'function');h.frames.clear();f(i*16);};}
 const before=plain(p._game),budget=plain(h.storage.get('family-play:v1').budget),writes=h.writeCount(),reads=h.readCount();
 for(let i=0;i<count;i++){h.advance(kind==='RAF'?16:1);run(i);}
 const result={kind,count,writes:h.writeCount()-writes,reads:h.readCount()-reads,formalStateUnchanged:JSON.stringify(plain(p._game))===JSON.stringify(before)};
 fs.writeFileSync(path.join(evidenceRoot,`high-frequency-r7-${kind}.json`),JSON.stringify(result,null,2)+'\n');
 assert.equal(result.writes,0);assert.equal(result.formalStateUnchanged,true);assert.deepEqual(plain(h.storage.get('family-play:v1').budget),budget);
 if(kind==='move'){h.advance(1);h.touch(p,'End',[],[slotPoint(h,p,1)]);assert.deepEqual(plain(p._game.slots),[null,'家',null,null]);assert.ok(h.writeCount()>writes);assert.equal(h.storage.get('family-play:v1').budget.used,61);}
 else{h.advance(1000-(kind==='RAF'?320:10));const clock=[...h.clocks.values()][0];assert.equal(typeof clock,'function');clock();assert.ok(h.writeCount()>writes);assert.equal(h.storage.get('family-play:v1').budget.used,1000);}
});
test('r7清除后旧timer/tick/输入/测量/RAF先拒绝，零读写且不创建记录；新会话预算不受影响',async()=>{
 const h=await harness({surface:true}),old=h.enter();h.select(old,3);h.place(old,'家',0);h.act(old,'ink');h.act(old,'cover');
 const clock=[...h.clocks.values()][0];h.fault.viewDelay=true;h.fault.scrollDelay=true;old.action(h.credential(old,'action',{action:'lift'}));const layout=h.viewCallbacks.shift();layout();h.flushViewsUntil(()=>h.scrollCallbacks.length>0);const position=h.scrollCallbacks.shift();position();h.flushViewsUntil(()=>h.frames.size>0);const frame=[...h.frames.values()][0];h.frames.clear();
 h.fault.delay=true;old.measureRect();const measure=h.pendingQueries.shift();const event={currentTarget:{dataset:{token:old.data.token,action:'new',slot:0,glyph:'小'}},touches:[],changedTouches:[]};
 const replay=()=>{for(const call of [()=>clock(),()=>old.tick(),()=>layout(),()=>position(),()=>frame(420),()=>measure(),()=>old.action(event),()=>old.cell(event),()=>old.touchStart(event),()=>old.touchMove(event),()=>old.touchEnd(event),()=>old.touchCancel(event),()=>old.prepare(event),()=>old.retryRead(event),()=>old.home(event)]){h.advance(1);call();}};
 assert.equal(h.family.clearFamily(),true);const writes=h.writeCount(),reads=h.readCount();replay();assert.equal(h.writeCount(),writes);assert.equal(h.readCount(),reads);assert.equal(h.storage.has('family-play:v1'),false);
 h.fault.viewDelay=false;h.fault.scrollDelay=false;h.fault.delay=false;const current=h.enter();const state=plain(current._game),budget=plain(h.storage.get('family-play:v1').budget),w=h.writeCount(),r=h.readCount();replay();old.onHide();assert.equal(h.writeCount(),w);assert.equal(h.readCount(),r);assert.deepEqual(plain(h.storage.get('family-play:v1').budget),budget);assert.deepEqual(plain(current._game),state);
});

for(const route of ['rest','tools','level','prepared','restart'])test(`r7从${route}进入有效游玩立即开始计时，不因渲染只读漏掉首段`,async()=>{
 const h=await harness({surface:true});let p;
 if(route==='prepared'){assert.equal(h.api.preparePrintShop(h.api.familyClearEpoch()),true);p=h.page();}
 else{p=h.enter();if(route==='rest'){h.advance(10*60_000);p.tick();assert.equal(p.data.view,'rest');h.advance(10*60_000);p.tick();}else{h.act(p,'tools');h.advance(1000);if(route==='tools')h.act(p,'tools');else if(route==='restart')h.act(p,'restart');else h.tap(p,'level',{level:3});}}
 assert.equal(p.data.view,'play');assert.equal(p.data.tools,false);const before=h.storage.get('family-play:v1').budget.used;assert.notEqual(h.storage.get('family-play:v1').budget.active,null);
 h.advance(1000);p.onHide();assert.equal(h.storage.get('family-play:v1').budget.used,before+1000);
});

test('r7纯预览读失败零写并按真实1/4/14/16秒暂停恢复，不漏正式计时',async()=>{
 const h=await harness({surface:true});h.advance(1000);const p=h.enter();h.select(p,3);h.place(p,'家',0);const before=plain(p._game),start=slotPoint(h,p,0),end=slotPoint(h,p,1);h.touch(p,'Start',[start]);
 h.advance(3000);h.fault.read=true;const writes=h.writeCount();h.touch(p,'Move',[end]);assert.equal(h.writeCount(),writes);assert.equal(p.data.view,'unavailable');assert.equal(p._visible,true);assert.equal(p.data.ghost,null);assert.deepEqual(plain(p._game),before);
 h.advance(10000);p.tick();assert.equal(h.writeCount(),writes);h.fault.read=false;h.tap(p,'retryRead');assert.equal(p.data.view,'play');assert.equal(h.storage.get('family-play:v1').budget.used,3000);
 h.advance(2000);p.onHide();assert.equal(h.storage.get('family-play:v1').budget.used,5000);
});
test('r7真实隐藏与读取未知分别处理；旧retry/clock不能复活或干扰新可见会话',async()=>{
 const h=await harness({surface:true}),p=h.enter();h.fault.read=true;p.tick();assert.equal(p.data.view,'unavailable');assert.equal(p._visible,true);const retry=h.credential(p,'retryRead'),oldClock=[...h.clocks.values()][0];p.onHide();assert.equal(p._visible,false);
 h.fault.read=false;let w=h.writeCount(),r=h.readCount();p.retryRead(retry);p.retryRead({currentTarget:{dataset:{token:p.data.token}}});oldClock();assert.equal(p._visible,false);assert.equal(p.data.view,'unavailable');assert.equal(h.writeCount(),w);assert.equal(h.readCount(),r);
 p.onShow();assert.equal(p.data.view,'play');const budget=plain(h.storage.get('family-play:v1').budget);w=h.writeCount();r=h.readCount();h.advance(1);oldClock();p.retryRead(retry);assert.equal(h.writeCount(),w);assert.equal(h.readCount(),r);assert.deepEqual(plain(h.storage.get('family-play:v1').budget),budget);
 h.advance(999);[...h.clocks.values()][0]();assert.equal(h.storage.get('family-play:v1').budget.used,1000);
});
test('r7只读检查遇可信未来休息不写预算，定时器自然到期后正常开始计时',async()=>{
 const h=await harness({surface:true}),p=h.enter();const before=plain(p._game),stored=structuredClone(h.storage.get('family-play:v1')),rest={used:600000,active:null,restUntil:stored.budget.active+1000};h.storage.set('family-play:v1',{...stored,budget:rest});const w=h.writeCount();p.measureRect();assert.equal(p.data.view,'rest');assert.equal(h.writeCount(),w);assert.deepEqual(plain(h.storage.get('family-play:v1').budget),rest);assert.deepEqual(plain(p._game),before);
 h.advance(1001);[...h.clocks.values()][0]();assert.equal(p.data.view,'play');assert.notEqual(h.storage.get('family-play:v1').budget.active,null);h.advance(1000);p.onHide();assert.equal(h.storage.get('family-play:v1').budget.used,1000);
});
test('r7读取未知中的导航锁与旧退出fail保持隔离，清除后旧fail不写新预算',async()=>{
 const h=await harness({surface:true}),p=h.enter();h.act(p,'ink');h.act(p,'cover');const game=plain(p._game);h.fault.read=true;p.tick();const old=h.credential(p,'home'),w=h.writeCount();p.home(old);const first=h.navigation.at(-1);p.home(old);p.tick();p.retryRead({currentTarget:{dataset:{token:p.data.token}}});assert.equal(h.navigation.length,1);assert.equal(p._leaving,true);assert.equal(h.writeCount(),w);
 first.fail();assert.equal(p._leaving,false);assert.equal(p.data.view,'unavailable');assert.match(p.data.notice,/返回/);assert.deepEqual(plain(p._game),game);h.tap(p,'home');const second=h.navigation.at(-1),token=p.data.token;first.fail();assert.equal(p._leaving,true);assert.equal(p.data.token,token);second.fail();assert.equal(p._leaving,false);
 h.fault.read=false;h.tap(p,'home');const oldFail=h.navigation.at(-1).fail;assert.equal(h.family.clearFamily(),true);const current=h.enter(),budget=plain(h.storage.get('family-play:v1').budget),writes=h.writeCount(),reads=h.readCount();h.advance(1);oldFail();assert.equal(h.writeCount(),writes);assert.equal(h.readCount(),reads);assert.deepEqual(plain(h.storage.get('family-play:v1').budget),budget);assert.equal(current.data.view,'play');
});

// quality-r6 approved PR-1/2/3: use enabled controls expanded from actual WXML.
const newControls=p=>controls(template,plain(p.data)).filter(c=>c.handler==='action'&&c.event.currentTarget.dataset.action==='new');
for(const ink of [false,true])for(const surface of [false,true])test(`quality-r6 B5 ${ink?'有墨':'空白'}首层续套直接换纸，单入口/精确保留 320大字 surface=${surface}`,async()=>{
 const h=await harness({large:true,width:320,surface}),p=h.enter();h.select(p,5);h.tap(p,'plate',{plate:'flower'});h.tap(p,'position',{dx:0,dy:-2});
 if(ink)h.act(p,'ink');h.act(p,'cover');assert.equal(newControls(p).length,0);const covered=plain(p._game);p.action({currentTarget:{dataset:{token:p.data.token,action:'new'}}});assert.deepEqual(plain(p._game),covered);
 h.act(p,'lift');assert.equal(newControls(p).length,1);assert.equal(p.data.game.sheet[0].pixels.length>0,ink);
 h.act(p,'continue');assert.equal(newControls(p).length,1);assert.equal(p.data.surfaceError,!surface);const before=plain(p._game),event=h.credential(p,'action',{action:'new'});
 h.act(p,'ink');p.action(event);assert.equal(p.data.game.ink,true,'old token cannot clear paper');
 h.act(p,'new');assert.equal(p.data.game.phase,'open');assert.deepEqual(plain(p.data.game),{...before,sheet:[],pending:null,ink:false});assert.equal(newControls(p).length,1);assert.match(p.data.notice,/新纸放好了/);assert.equal(h.scrolls.at(-1).selector,'#printWork');
});
for(const mode of ['readonly','tools','hidden','rest','unknown'])test(`quality-r6 B5新入口复用守卫 ${mode}`,async()=>{
 const h=await harness(),p=h.enter();h.select(p,5);h.cycle(p);h.act(p,'continue');const event=h.credential(p,'action',{action:'new'});
 if(mode==='readonly'){p.setData({inspection:'plate'});p.paint();}
 if(mode==='tools')h.act(p,'tools');
 if(mode==='hidden')p.onHide();
 if(mode==='rest'){h.advance(10*60_000);p.tick();assert.equal(p.data.view,'rest');}
 if(mode==='unknown'){h.fault.read=true;p.tick();assert.equal(p.data.view,'unavailable');}
 const before=plain(p._game);p.action(event);p.action({currentTarget:{dataset:{token:p.data.token,action:'new'}}});assert.deepEqual(plain(p._game),before);
 if(mode!=='hidden')assert.equal(newControls(p).length,0);
});
for(const first of ['家','山'])test(`quality-r6 B6 ${first}先：结果缺页、重复拒绝、齐套及只读快照`,async()=>{
 const h=await harness({large:true,width:320}),p=h.enter();h.select(p,6);for(const [slot,g]of [first,'回','鸟','小'].entries())h.place(p,g,slot);
 h.cycle(p);h.act(p,'deliver');const second=first==='家'?'山':'家',saved=plain(p._game.accepted);
 assert.equal(p.data.notice,`已交《小鸟回${first}》，还差《小鸟回${second}》。`);assert.doesNotMatch(p.data.feedback,/还差/,'notice already carries progress without duplicate prose');
 assert.equal(h.scrolls.at(-1).selector,'#printResult');assert.equal(p.data.canDeliver,false);p.action({currentTarget:{dataset:{token:p.data.token,action:'deliver'}}});assert.match(p.data.notice,/已经交过/);assert.match(p.data.notice,new RegExp(`还差《小鸟回${second}》`));assert.deepEqual(plain(p._game.accepted),saved);
 h.tap(p,'inspect',{inspection:first==='家'?'home':'hill'});assert.equal(p.data.inspectReadonly,true);assert.doesNotMatch(p.data.feedback,/可以交到/);h.tap(p,'inspect',{inspection:'work'});
 h.act(p,'new');assert.deepEqual(plain(p._game.accepted),saved);h.tap(p,'cell',{slot:0});h.act(p,'remove');h.place(p,second,0);h.cycle(p);h.act(p,'deliver');assert.equal(p.data.notice,'两页已交齐。');assert.doesNotMatch(p.data.feedback,/还差|还需要另一页/);assert.equal(p.data.complete,true);
 p.action({currentTarget:{dataset:{token:p.data.token,action:'deliver'}}});assert.match(p.data.notice,/两页已交齐/);assert.doesNotMatch(p.data.notice,/还需要另一页/);assert.equal(Object.keys(p._game.accepted).length,2);assert.deepEqual(plain(p._game.accepted[first==='家'?'home':'hill']),saved[first==='家'?'home':'hill']);
 h.select(p,4);const reference=plain(p._game.reference);h.tap(p,'inspect',{inspection:'reference'});assert.equal(p.data.inspectReadonly,true);assert.deepEqual(plain(p._game.reference),reference);assert.doesNotMatch(p.data.feedback,/还差/);
});
for(const plate of ['left','right'])for(const turned of [false,true])test(`quality-r6 B2 Page纸上快照 ${plate}/${turned}`,async()=>{
 const h=await harness({large:true,width:320}),p=h.enter();h.select(p,2);h.tap(p,'plate',{plate});if(turned)h.act(p,'turn');h.cycle(p);
 const right=plate==='left'?!turned:turned;assert.match(p.data.feedback,new RegExp(`这张嘴朝${right?'右':'左'}，脚在${turned?'上面':'下面'}`));assert.equal(p.data.canDeliver,right&&!turned);
 const sheet=plain(p._game.sheet);h.tap(p,'inspect',{inspection:'plate'});assert.deepEqual(plain(p._game.sheet),sheet);h.tap(p,'inspect',{inspection:'work'});assert.match(p.data.feedback,new RegExp(`脚在${turned?'上面':'下面'}`));h.act(p,'new');h.act(p,'turn');assert.equal(sheet[0].rotation,turned?1:0);
});

test('quality-r6 B5换新纸保留已交红花快照，改版不改变旧纸；B6重复试印仍显示实际缺页',async()=>{
 const h=await harness({width:320,large:true}),p=h.enter();h.select(p,5);h.cycle(p);h.act(p,'continue');const first=plain(p._game.sheet[0]);h.tap(p,'plate',{plate:'flower'});h.tap(p,'position',{dx:0,dy:0});assert.deepEqual(plain(p._game.sheet[0]),first);h.cycle(p);h.act(p,'deliver');const accepted=plain(p._game.accepted);h.act(p,'new');h.cycle(p);h.act(p,'continue');h.act(p,'ink');const before=plain(p._game);h.act(p,'new');assert.deepEqual(plain(p._game),{...before,sheet:[],pending:null,ink:false});assert.deepEqual(plain(p._game.accepted),accepted);
 h.select(p,6);for(const [slot,g]of ['家','回','鸟','小'].entries())h.place(p,g,slot);h.cycle(p);h.act(p,'deliver');h.act(p,'new');h.cycle(p);assert.equal(p.data.notice,'');assert.match(p.data.feedback,/还差《小鸟回山》/);assert.equal(p.data.canDeliver,false);
});

test('print-v2 actual measured viewport/dock, safe inset once, short or failed layout falls back to flow',async()=>{
 const h=await harness({width:375,height:603,large:true,surface:true}),p=h.enter();
 assert.equal(p.data.layoutFixed,true);assert.equal(p.data.centralHeight,427);
 h.viewport.safeArea={bottom:647};p.onResize();assert.equal(p.data.safe,20);assert.equal(p.data.centralHeight,407);
 h.fault.headerHeight=300;p.reflow();assert.equal(p.data.layoutFixed,false);
 h.fault.headerHeight=64;h.fault.layout=true;p.reflow();assert.equal(p.data.layoutFixed,false);h.select(p,3);assert.equal(p.data.directTouch,false);
 h.place(p,'家',0);assert.equal(p.data.game.slots[0],'家');
 h.fault.layout=false;p.reflow();assert.equal(p.data.layoutFixed,true);assert.equal(p.data.directTouch,true);
});

test('print-v2 48px applies to both actual slot axes; 240 uses buttons and two-column presentation',async()=>{
 for(const width of [240,320,375]){
  const h=await harness({width,height:603,large:true,surface:true}),p=h.enter();h.select(p,6);
  assert.equal(p.data.directTouch,width>=320);assert.equal(p.data.narrow,width<300);assert.equal(p.data.layoutFixed,width>=300);
  if(width>=320){
   const slot=(p.data.width-24)/4;assert.ok(slot>=48);
   h.rect.width=p.data.width*47.99/slot;p.measureRect();assert.equal(p.data.directTouch,false);
   h.rect.width=p.data.width;h.rect.height=p.data.height*47.99/slot;p.measureRect();assert.equal(p.data.directTouch,false);
   h.rect.height=p.data.height;p.measureRect();assert.equal(p.data.directTouch,true);
  }
  if(width===240){const before=plain(p._game),source=[50,h.rect.top+p.data.height+40];h.touch(p,'Start',[source],[source],{glyph:'家'});h.touch(p,'End',[],[slotPoint(h,p,0)]);assert.equal(p._drag,null);assert.deepEqual(plain(p._game),before);}
  h.place(p,'家',0);h.tap(p,'cell',{slot:0});assert.equal(p.data.canRemove,true);h.act(p,'remove');assert.equal(p.data.game.slots[0],null);
 }
});

test('print-v2 fixed scrolling, readonly and phase replacement preserve snapshots and reject old actions',async()=>{
 const h=await harness({width:375,height:603,large:true,surface:true}),p=h.enter();h.select(p,4);
 const reference=plain(p._game.reference),stale=h.credential(p,'action',{action:'ink'});
 h.tap(p,'inspect',{inspection:'reference'});assert.equal(p.data.layoutFixed,true);assert.equal(p.data.scrollTarget,'printWork');assert.equal(p.data.dock.length,1);
 p.action(stale);assert.deepEqual(plain(p._game.reference),reference);assert.equal(p.data.game.ink,false);
 h.tap(p,'inspect',{inspection:'work'});h.act(p,'ink');h.act(p,'cover');const pending=plain(p._game.pending),cover=h.credential(p,'action',{action:'lift'});
 h.act(p,'lift');assert.equal(p.data.scrollTarget,'printResult');assert.deepEqual(plain(p._game.sheet[0]),pending);p.action(cover);assert.equal(p._game.sheet.length,1);assert.equal(p.data.dock.filter(x=>x.primary).length,1);
});

test('print-v2 scroll cancels current drag and its follow-up tap cannot clear the paper',async()=>{
 const h=await harness({width:375,height:603,surface:true}),p=h.enter();h.select(p,6);h.place(p,'家',0);h.act(p,'ink');
 const before=plain(p._game),start=slotPoint(h,p,0),dest=slotPoint(h,p,1);
 h.touch(p,'Start',[start]);h.touch(p,'Move',[dest]);assert.ok(p.data.ghost);p.onWorkScroll();h.touch(p,'End',[],[dest]);h.act(p,'new');
 assert.deepEqual(plain(p._game),before);assert.equal(p.data.ghost,null);h.advance(351);h.act(p,'new');assert.equal(p._game.ink,false);assert.deepEqual(plain(p._game.slots),before.slots);
});

test('print-v2 late platen success or failure does not restart a reveal or change printed layers',async()=>{
 for(const failure of [false,true]){
  const h=await harness({width:375,height:603,surface:true}),p=h.enter();h.act(p,'ink');h.act(p,'cover');p.action(h.credential(p,'action',{action:'lift'}));
  const paper=plain(p._game.sheet),frameIds=[...h.frames.keys()];assert.equal(p.data.busy,true);
  if(failure)p.artFailed({currentTarget:{dataset:{art:'platen'}}});else p.artLoaded();
  assert.deepEqual([...h.frames.keys()],frameIds);assert.deepEqual(plain(p._game.sheet),paper);h.flush();assert.equal(p.data.busy,false);
  h.act(p,'new');assert.equal(p.data.platenError,failure);assert.equal(p.data.platenReady,!failure);
 }
});

test('print-v2 a newly visible unsaved notice recomputes central height; unknown state is scrollable',async()=>{
 const h=await harness({width:375,height:603,large:true,surface:true}),p=h.enter();assert.equal(p.data.centralHeight,427);
 h.fault.write=true;h.advance(1000);p.tick();assert.equal(p.data.budgetUnsaved,true);assert.equal(p.data.centralHeight,347);
 h.fault.read=true;p.tick();assert.equal(p.data.view,'unavailable');assert.equal(p.data.layoutFixed,false);
});

for(const order of ['old-first','new-first'])test(`print-v2r1 scroll rect ${order} rejects obsolete geometry and touches`,async()=>{
 const h=await harness({width:375,height:603,surface:true}),p=h.enter();h.select(p,6);h.tap(p,'material',{glyph:'家'});
 const before=plain(p._game),oldPoint=slotPoint(h,p,0);h.fault.delay=true;p.onWorkScroll();const a=h.pendingQueries.shift();
 h.rect.top+=360;p.onWorkScroll();const b=h.pendingQueries.shift();
 if(order==='old-first'){a();assert.equal(p._rect,null);assert.equal(p.data.directTouch,false);h.touch(p,'Start',[oldPoint]);assert.equal(p._drag,null);b();}else{b();a();}
 assert.equal(p._rect.top,h.rect.top);assert.equal(p.data.directTouch,true);h.touch(p,'Start',[oldPoint]);h.touch(p,'End',[],[oldPoint]);assert.deepEqual(plain(p._game),before);
 const fresh=slotPoint(h,p,0);h.touch(p,'Start',[fresh]);h.touch(p,'End',[],[fresh]);assert.equal(p._game.slots[0],'家');
});

test('print-v2r1 surface initialization cannot reinstall a rect invalidated by scroll or window change',async()=>{
 const h=await harness({width:375,height:603,surface:true}),p=h.enter();h.select(p,6);h.fault.delay=true;p.initSurface();const init=h.pendingQueries.shift();
 h.rect.top+=120;p.onWorkScroll();const scroll=h.pendingQueries.shift();scroll();init();assert.equal(p._rect.top,h.rect.top);h.flushQueries();assert.equal(p._rect.top,h.rect.top);
 p.onWorkScroll();const stale=h.pendingQueries.shift();h.viewport.windowWidth=320;stale();assert.equal(p._rect,null);assert.equal(p.data.directTouch,false);
});

test('print-v2r1 lift draws only the back until layout and work scroll settle, then reveals once',async()=>{
 const h=await harness({width:375,surface:true}),p=h.enter();h.act(p,'ink');h.act(p,'cover');h.events.length=0;h.fault.delay=true;h.fault.scrollDelay=true;
 p.action(h.credential(p,'action',{action:'lift'}));const paper=plain(p._game.sheet),ink=()=>h.events.filter(e=>e.type==='draw'&&e.frame?.face==='front');
 assert.equal(ink().length,0);h.flushQueries();assert.equal(h.frames.size,0);assert.equal(ink().length,0);assert.ok(h.events.some(e=>e.type==='draw'&&e.frame?.face==='back'));
 h.scrollCallbacks.shift()();assert.equal(h.frames.size,1);const first=[...h.frames.values()][0];h.frames.clear();first(0);assert.equal(ink().length,0);
 const last=[...h.frames.values()][0];h.frames.clear();last(420);assert.equal(p.data.paperFrame,null);assert.equal(p.data.pendingBack,false);assert.ok(p.data.runs.length>0);const fills=ink().length;last(840);assert.equal(ink().length,fills);assert.equal(h.frames.size,0);assert.deepEqual(plain(p._game.sheet),paper);assert.equal(paper.length,1);
});

for(const waiting of ['view','query'])test(`print-v2r1 platen failure during ${waiting} wait preserves layout and lift continuation`,async()=>{
 const h=await harness({width:375,height:603,surface:true}),p=h.enter();h.act(p,'ink');h.act(p,'cover');
 h.fault.viewDelay=waiting==='view';h.fault.delay=waiting==='query';p.action(h.credential(p,'action',{action:'lift'}));assert.equal(p._layoutPending,true);assert.equal(p.data.busy,false);
 const gen=p._drawGen,paper=plain(p._game.sheet);p.artFailed({currentTarget:{dataset:{art:'platen'}}});assert.equal(p._drawGen,gen);assert.equal(p._layoutPending,true);
 h.fault.viewDelay=false;h.flushViewsUntil(()=>!h.viewCallbacks.length);h.flushQueries();assert.equal(p._layoutPending,false);assert.equal(p._layoutTrusted,true);assert.equal(h.frames.size,1);h.flush();assert.equal(p.data.busy,false);assert.equal(p.data.scrollTarget,'printResult');assert.equal(p.data.platenError,true);assert.deepEqual(plain(p._game.sheet),paper);
});

test('print-v2r1 a selection during measurement restarts layout and preserves the pending surface rebuild',async()=>{
 const h=await harness({width:375,height:603,surface:true}),p=h.enter();h.select(p,6);h.fault.delay=true;p.reflow();h.pendingQueries.shift()();assert.equal(p._layoutPending,true);
 h.tap(p,'material',{glyph:'家'});assert.equal(p.data.material,'家');p.artFailed({currentTarget:{dataset:{art:'platen'}}});h.flushQueries();assert.equal(p._layoutPending,false);assert.equal(p.data.directTouch,true);h.tap(p,'material',{glyph:'家'});assert.equal(p.data.material,'家');
});

for(const stage of ['layout','surface'])for(const action of ['plate','offset'])test(`print-v2r2 unchanged ${action} during ${stage} keeps the live measurement`,async()=>{
 const h=await harness({width:375,height:603,surface:true}),p=h.enter();h.select(p,action==='plate'?2:5);if(action==='offset')h.tap(p,'plate',{plate:'flower'});
 const game=plain(p._game);let after=0;h.fault.delay=true;p.reflow(()=>after++);if(stage==='surface')h.pendingQueries.shift()();assert.equal(p._layoutPending,true);
 const gen=p._drawGen,session=p._session;
 if(action==='plate')h.tap(p,'plate',{plate:p._game.plate});else h.tap(p,'position',{dx:p._game.offset[0],dy:p._game.offset[1]});
 assert.equal(p._drawGen,gen);assert.equal(p._session,session);assert.equal(p._layoutPending,true);h.flushQueries();assert.equal(after,1);assert.equal(p._layoutPending,false);assert.equal(p._layoutTrusted,true);assert.ok(p._surfaceReady);assert.deepEqual(plain(p._game),game);
});

test('print-v2r2 a repeated lift cannot cancel the active reveal or duplicate the impression',async()=>{
 const h=await harness({width:375,height:603,surface:true}),p=h.enter();h.act(p,'ink');h.act(p,'cover');p.action(h.credential(p,'action',{action:'lift'}));
 const game=plain(p._game),frames=[...h.frames.keys()],gen=p._drawGen;p.commit({type:'lift'});assert.equal(p._drawGen,gen);assert.equal(p.data.busy,true);assert.deepEqual([...h.frames.keys()],frames);h.flush();assert.equal(p.data.busy,false);assert.deepEqual(plain(p._game),game);assert.equal(p._game.sheet.length,1);
});

for(const stage of ['layout','scroll','frame'])test(`print-v3 missing ${stage} callback settles once and late work cannot resurrect animation`,async()=>{
 const h=await harness({surface:true,width:375,height:360}),p=h.enter();h.act(p,'ink');h.act(p,'cover');
 h.fault.delay=stage==='layout';h.fault.scrollDelay=stage==='scroll';p.action(h.credential(p,'action',{action:'lift'}));
 const paper=plain(p._game.sheet),late=stage==='layout'?h.pendingQueries.shift():stage==='scroll'?h.scrollCallbacks.shift():[...h.frames.values()][0];
 assert.equal(typeof late,'function');const watchdog=[...h.watchdogs.values()][0];assert.equal(typeof watchdog,'function');watchdog();
 assert.equal(p.data.busy,false);assert.equal(p.data.pendingBack,false);assert.equal(p.data.paperFrame,null);assert.match(p.data.notice,/动效暂时不可用/);assert.equal(h.frames.size,0);
 const focused=h.scrolls.filter(s=>s.selector==='#printResult').length;late(420);late(840);assert.equal(h.frames.size,0);assert.equal(h.scrolls.filter(s=>s.selector==='#printResult').length,focused);assert.deepEqual(plain(p._game.sheet),paper);
});

test('print-v3 actual WXML hides ink on first revealed commit, has one native surface and exposes no frame nodes to accessibility',async()=>{
 const h=await harness({surface:true}),p=h.enter();h.act(p,'ink');h.act(p,'cover');
 const states=[],setData=p.setData;p.setData=(patch,ack)=>{setData(patch,ack);if(p.data.game?.phase==='revealed')states.push(plain(p.data));};
 h.fault.delay=true;p.action(h.credential(p,'action',{action:'lift'}));assert.ok(states.length);assert.equal(states[0].pendingBack,true);
 const walk=nodes=>nodes.flatMap(n=>[n,...walk(n.children)]),nodes=walk(template);assert.equal(nodes.filter(n=>n.name==='canvas').length,0);
 const surface=nodes.find(n=>n.attrs.id==='printSurface'),back=surface.children.find(n=>n.attrs.class==='ps-start-back'),flip=surface.children.find(n=>n.attrs.class==='ps-flipping-paper');
 assert.equal(value(back.attrs['wx:if'],states[0]),true);assert.equal(back.attrs['aria-hidden'],'true');assert.equal(flip.attrs['aria-hidden'],'true');
 const front=walk(flip.children).find(n=>n.attrs.class==='ps-ink-run');assert.match(front.attrs.style,/item.left-paperLeft/);assert.match(front.attrs.style,/item.top-paperTop/);
 assert.doesNotMatch(front.attrs.style,/scaleX\(-1\)|rotate/);assert.ok(states[0].runs.length>0,'real snapshot exists but first visible branch is its back');
});

 test('print-v3 frame rejects a changed native window before resize callback',async()=>{
 const h=await harness({surface:true}),p=h.enter();h.act(p,'ink');h.act(p,'cover');p.action(h.credential(p,'action',{action:'lift'}));const frame=[...h.frames.values()][0],count=h.drawCount();h.viewport.windowWidth=240;h.frames.clear();frame(210);assert.equal(h.drawCount(),count);p.onResize();assert.equal(h.frames.size,0);assert.equal(p.data.busy,false);assert.equal(p.data.paperFrame,null);assert.equal(p.data.directTouch,false);
});

test('print material section remains stable while scroll measurement is pending',async()=>{
 const h=await harness({large:true,width:375,height:603,surface:true}),p=h.enter();h.select(p,6);
 h.place(p,'家',0);h.tap(p,'cell',{slot:0});assert.equal(p.data.directTouch,true);
 const before=materialSectionNodes(template,plain(p.data));h.fault.delay=true;p.onWorkScroll();assert.equal(p.data.directTouch,false);
 assert.deepEqual(materialSectionNodes(template,plain(p.data)),before,'measurement-only state must not insert a row above remove/cancel');
 h.act(p,'cancel');assert.equal(p.data.selected,null);h.flushQueries();assert.equal(p.data.directTouch,false,'old-session measurement cannot restore touch');
 p.onWorkScroll();h.flushQueries();assert.equal(p.data.directTouch,true);
 assert.deepEqual(materialSectionNodes(template,plain(p.data)),before);
});
