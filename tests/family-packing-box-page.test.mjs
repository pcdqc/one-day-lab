import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { build, transform } from 'esbuild';
import { loadFamily } from '../scripts/family-content.mjs';
import { bundleMiniProgram } from '../scripts/mini-bundle.mjs';
const source=path.resolve('miniprogram/src'), out=path.resolve('artifacts/packing-box-20261023/in-memory-bundle');
const base=path.join(source,'subpackages/packing-box/play/play');
// Missing generated JSON is projected from the same canonical loader IN MEMORY.
// Shared files are unchanged; real family.ts/runtime.ts are bundled once, not mocked.
const main=await build({entryPoints:[path.join(source,'lib/family-runtime.ts'),path.join(source,'lib/family.ts')],outdir:path.join(out,'lib'),bundle:true,splitting:true,format:'esm',platform:'browser',target:'es2018',write:false,metafile:true,define:{__FAMILY_REVIEWED__:'false'},plugins:[{name:'canonical-publication-in-memory',setup(b){b.onResolve({filter:/family-publication\.json$/},()=>({path:'publication',namespace:'canonical'}));b.onLoad({filter:/.*/,namespace:'canonical'},()=>({contents:JSON.stringify(loadFamily()),loader:'json'}));}}]});
const mainFiles=await Promise.all(main.outputFiles.map(async f=>({path:f.path,contents:(await transform(f.text,{format:'cjs',target:'es2018'})).code})));
const sub=await bundleMiniProgram({entryPoints:[base+'.ts'],outbase:path.join(source,'subpackages/packing-box'),outdir:path.join(out,'subpackages/packing-box'),define:{},bridge:{source:path.join(source,'lib/family-runtime.ts'),target:path.join(out,'lib/family-runtime.js'),mainLib:path.join(source,'lib'),mainOutputs:new Set(mainFiles.map(f=>f.path))}});
const template=fs.readFileSync(base+'.wxml','utf8');
function parse(text){const root={children:[]},stack=[root];for(const match of text.matchAll(/<\/?[\w-]+(?:[^>"']|"[^"]*"|'[^']*')*>/g)){
 const tag=match[0],[,closing,name]=tag.match(/^<(\/?)([\w-]+)/);if(closing){assert.equal(stack.pop().name,name);continue;}
 const attrs=Object.fromEntries([...tag.slice(name.length+1).matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map(m=>[m[1],m[2]??true]));
 const node={name,attrs,children:[]};stack.at(-1).children.push(node);if(!tag.endsWith('/>'))stack.push(node);
}assert.equal(stack.length,1);return root.children;}
const nodes=parse(template),plain=v=>JSON.parse(JSON.stringify(v));
function value(raw,scope){if(typeof raw!=='string')return raw;const m=raw.match(/^{{([\s\S]*)}}$/);if(m)return vm.runInNewContext('('+m[1]+')',{...scope});return raw.replace(/{{([\s\S]*?)}}/g,(_,e)=>String(vm.runInNewContext('('+e+')',{...scope})));}
function buttons(nodes,scope,result=[],disabled=false,containers=[]){let chain=false,matched=false;for(const n of nodes){const a=n.attrs;if(n.name==='template'&&a.name)continue;let show=true;
 if('wx:if'in a){chain=true;matched=show=Boolean(value(a['wx:if'],scope));}else if('wx:elif'in a){assert.ok(chain);show=!matched&&Boolean(value(a['wx:elif'],scope));matched||=show;}else if('wx:else'in a){assert.ok(chain);show=!matched;matched=true;}else{chain=false;matched=false;}if(!show)continue;
 const render=local=>{if(n.name==='template'&&a.is){const t=nodesRoot.find(x=>x.name==='template'&&x.attrs.name===a.is);const data=vm.runInNewContext('({'+a.data.slice(2,-2)+'})',{...local});buttons(t.children,{...local,...data},result,disabled,containers);return;}
  if(n.name==='button'&&a.bindtap&&(disabled||!value(a.disabled,local)))result.push({handler:a.bindtap,className:value(a.class||'',local),containers:[...containers],dataset:Object.fromEntries(Object.entries(a).filter(([k])=>k.startsWith('data-')).map(([k,v])=>[k.slice(5),value(v,local)]))});buttons(n.children,local,result,disabled,a.id?[...containers,a.id]:containers);};
 if('wx:for'in a)value(a['wx:for'],scope).forEach((item,index)=>render({...scope,[a['wx:for-item']||'item']:item,[a['wx:for-index']||'index']:index}));else render(scope);
}return result;}
const nodesRoot=nodes;
const expressionCache=new Map();
function fastValue(raw,scope){
 if(typeof raw!=='string')return raw;
 const m=raw.match(/^{{([\s\S]*)}}$/);if(!m)return raw;
 if(!expressionCache.has(m[1]))expressionCache.set(m[1],Function('scope','with(scope){return ('+m[1]+')}'));
 return expressionCache.get(m[1])(scope);
}
// Structural mount model follows the actual WXML branches/template invocation path.
// Detached contexts stay callable: drawing without throwing does not prove visibility.
function canvasMounts(children,scope,prefix='root',result={canvas:null,fallback:false}){
 let chain=false,matched=false;
 children.forEach((n,index)=>{const a=n.attrs;let show=true;
  if(n.name==='template'&&a.name)return;
  if('wx:if'in a){chain=true;matched=show=Boolean(fastValue(a['wx:if'],scope));}
  else if('wx:elif'in a){assert.ok(chain);show=!matched&&Boolean(fastValue(a['wx:elif'],scope));matched||=show;}
  else if('wx:else'in a){assert.ok(chain);show=!matched;matched=true;}
  else{chain=false;matched=false;}if(!show)return;
  const key=prefix+'/'+index;
  if(n.name==='canvas'&&a.id==='packingCanvas'){assert.equal(result.canvas,null,'one mounted packing Canvas');result.canvas=key;return;}
  if(String(a.class||'').split(' ').includes('pb-native-tiles')){result.fallback=true;return;}
  if(n.name==='template'&&a.is){const t=nodesRoot.find(x=>x.name==='template'&&x.attrs.name===a.is);canvasMounts(t.children,scope,key+'/template:'+a.is,result);return;}
  // Canvas and fallback are not inside a repeated row. Avoid simulating irrelevant cell loops.
  if('wx:for'in a)return;
  canvasMounts(n.children,scope,key,result);
 });return result;
}
let snapshotModeReported=false;
function harness({coldReadFault=false,seed=null}={}){
 const files=new Map([...mainFiles,...sub.files].map(f=>[f.path,f.contents])),cache=new Map(),storage=new Map(),navigation=[],intervals=new Map(),pending=[];
 let definition,activePage,now=Date.UTC(2026,9,23,0),id=0,writes=0,draws=0,nodeId=0,pageRuntime,reads=0;
 const doms=new WeakMap(),contexts=new WeakMap();const fault={delay:false,query:false,draw:false,storage:false,write:false,failAtRead:0,navThrow:false};
 const viewport={windowWidth:320,windowHeight:568,screenHeight:632,screenTop:64,statusBarHeight:20,pixelRatio:2,safeArea:{bottom:632}};
 const rect={left:12,top:100,width:296,height:222};
 function reconcile(p){
  const next=canvasMounts(nodes,p.data),previous=doms.get(p)||{key:null,node:null,history:[]};
  if(next.canvas!==previous.key){
   if(previous.node)previous.node.mounted=false;
   let node=null;
   if(next.canvas){node={identity:++nodeId,mounted:true,draws:0};const target=node;
    const ctx=new Proxy({},{get:()=>()=>{draws++;target.draws++;if(fault.draw)throw Error('draw failure');},set:()=>true});
    contexts.set(ctx,node);node.getContext=()=>ctx;previous.history.push(node);
   }
   previous.key=next.canvas;previous.node=node;
  }
  previous.fallback=next.fallback;doms.set(p,previous);activePage=p;
 }
 const forbidden=()=>{throw Error('Network forbidden');};
 const wx={env:{USER_DATA_PATH:'/mock'},getWindowInfo:()=>viewport,getSystemInfoSync:()=>viewport,
  getStorageSync:k=>{reads++;if(fault.storage||reads===fault.failAtRead)throw Error('storage read');return structuredClone(storage.get(k));},setStorageSync:(k,v)=>{writes++;if(fault.write)throw Error('storage write');storage.set(k,structuredClone(v));},removeStorageSync:k=>storage.delete(k),
  getFileSystemManager:()=>({accessSync(){throw Error('no avatar');}}),showToast(){},reLaunch:o=>{if(fault.navThrow)throw Error('navigation failure');navigation.push(o);},request:forbidden,downloadFile:forbidden,uploadFile:forbidden,connectSocket:forbidden,
  createSelectorQuery(){if(fault.query)throw Error('query failure');let selector,callback,fields=false;const q={select(s){selector=s;return q;},fields(){fields=true;return q;},boundingClientRect(f){callback=f;return q;},exec(f){const captured=doms.get(activePage)?.node,width=activePage?.data.width||296,height=activePage?.data.height||222;const deliver=()=>{if(fields)f([{node:captured,width,height}]);else callback?.({...rect});};if(fault.delay)pending.push(deliver);else deliver();return q;}};return q;}
 };
 class Clock extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}}
 const context=vm.createContext({wx,Date:Clock,Page:p=>{definition=p;},setInterval:f=>{const n=++id;intervals.set(n,f);return n;},clearInterval:n=>intervals.delete(n),console});
 function load(file){if(cache.has(file))return cache.get(file).exports;assert.ok(files.has(file),file);const module={exports:{}};cache.set(file,module);vm.runInContext('(function(require,module,exports){'+files.get(file)+'\n})',context)(specifier=>{const resolved=path.resolve(path.dirname(file),specifier);return resolved===path.join(out,'lib/family-runtime.js')&&pageRuntime?pageRuntime:load(resolved);},module,module.exports);return module.exports;}
 const runtime=load(path.join(out,'lib/family-runtime.js')),family=load(path.join(out,'lib/family.js'));
 const realSnapshot=typeof runtime.readFamilySnapshot==='function';
 assert.equal(realSnapshot,true,'Parent must provide real readFamilySnapshot; final checks cannot fall back to a mock');
 pageRuntime=runtime;
 if(!snapshotModeReported){console.log('# packing snapshot mode: '+'REAL parent facade; no contract mock fallback');snapshotModeReported=true;}
 if(seed)storage.set('family-play:v1',{...plain(family.readState()),...plain(seed)});
 fault.storage=coldReadFault;
 load(path.join(out,'subpackages/packing-box/play/play.js'));
 function page(){const p={...definition,data:structuredClone(definition.data)};p.setData=(patch,done)=>{Object.assign(p.data,patch);reconcile(p);done?.();};reconcile(p);p.onLoad();p.onShow();return p;}
 const p=page();
 const event=(extra={})=>({currentTarget:{dataset:{token:p.data.token,...extra}}});
 const available=(includeDisabled=false)=>buttons(nodes,p.data,[],includeDisabled);
 const tap=(handler,extra={})=>{const b=available().find(b=>b.handler===handler&&Object.entries(extra).every(([k,v])=>String(b.dataset[k])===String(v)));assert.ok(b,handler+JSON.stringify(extra)+' visible enabled');p[handler]({currentTarget:{dataset:plain(b.dataset)}});};
 const action=a=>tap('action',{action:a});
 const choose=n=>{action('tools');action('levels');tap('pickLevel',{level:n});tap('confirmLevel');};
 const place=(k,at)=>{tap('select',{id:k});if(at[2])action('rotate');tap('cell',{x:at[0],y:at[1]});action('commit');};
 const stow=k=>{tap('select',{id:k});action('stow');};
 const B={mat:[0,1,0],tube:[0,0,1],box:[3,0,0],book:[2,2,0],cup:[3,2,0],ball:[2,1,0]};
 const repack=layout=>{for(const k of Object.keys(p._states[p._current].layout))if(p._states[p._current].layout[k])stow(k);for(const [k,at]of Object.entries(layout))place(k,at);};
 const take=k=>{tap('select',{id:k});action('take');};
 const touch=(phase,pts,changed=pts,token=p.data.token)=>p[phase]({currentTarget:{dataset:{token}},touches:pts.map(([x,y,identifier=1])=>({clientX:x+rect.left,clientY:y+rect.top,identifier})),changedTouches:changed.map(([x,y,identifier=1])=>({clientX:x+rect.left,clientY:y+rect.top,identifier}))});
 return{p,event,tap,action,choose,place,stow,repack,take,touch,buttons:available,B,runtime,family,realSnapshot,storage,navigation,viewport,rect,fault,pending,intervals,page,advance:ms=>{now+=ms;},expire:()=>{const snap=pageRuntime.readFamilySnapshot(true);assert.equal(snap.ok,true);now+=snap.state.limit*60000+1;},get writes(){return writes;},get reads(){return reads;},get draws(){return draws;},visual(){const d=doms.get(p);return{current:d.node,bound:p._ctx?contexts.get(p._ctx):null,fallback:d.fallback,history:d.history};}};
}
test('真实facade与真实WXML按钮走完六关，先后/只取/同版双委托及选关保存',()=>{
 const h=harness(),{p}=h;h.tap('prepare');
 h.place('mat',[0,0,0]);h.place('book',[2,0,0]);h.place('cup',[2,1,0]);h.action('checkPack');assert.ok(p.data.complete);
 h.action('next');h.place('tube',[0,0,1]);h.action('checkPack');assert.ok(p.data.complete);
 h.action('next');h.action('start');h.take('book');assert.match(p.data.notice,/球挡/);h.take('ball');h.take('book');assert.ok(p.data.complete);
 h.action('next');h.action('start');h.take('ball');assert.match(p.data.notice,/先拿书和杯/);h.action('return');h.stow('book');h.stow('ball');h.place('book',[2,2,0]);h.place('ball',[2,1,0]);h.action('start');for(const k of ['cup','book','ball','box','mat','tube'])h.take(k);assert.ok(p.data.complete);
 h.action('next');h.action('start');h.take('book');assert.match(p.data.notice,/其余五件/);h.take('mat');assert.match(p.data.notice,/挡/);h.action('return');h.repack(h.B);h.action('start');h.take('mat');assert.ok(p.data.complete);
 h.action('next');h.repack(h.B);h.tap('chooseMission',{mission:'matOnly'});h.action('start');h.take('mat');assert.equal(p.data.complete,false);h.action('return');h.tap('chooseMission',{mission:'bookCup'});h.action('start');for(const k of ['book','cup','mat','ball','box','tube'])h.take(k);assert.ok(p.data.complete);
 const state=plain(p._states[6]);h.choose(3);h.choose(6);assert.deepEqual(plain(p._states[6]),state);assert.ok(p.data.complete);
});
test('NAV-PREPARE与NAV-PLAY当前失败结清busy；真实休息决定rest，不吞prepared=false',()=>{
 const h=harness(),{p}=h;assert.equal(p.data.view,'prepare');h.tap('home');assert.equal(p.data.navBusy,true);h.navigation[0].fail();assert.equal(p.data.view,'prepare');assert.equal(p._session,null);assert.equal(p.data.navBusy,false);assert.match(p.data.notice,/未退出/);
 h.tap('prepare');const sid=p._session;h.place('mat',[0,0,0]);const state=plain(p._states);h.tap('home');h.expire();h.navigation[1].fail();assert.equal(p._session,sid);assert.equal(p.data.view,'rest');assert.equal(p.data.navBusy,false);assert.deepEqual(plain(p._states),state);assert.match(p.data.notice,/未退出/);
 const budget=plain(h.family.readState().budget);h.tap('home');h.navigation[2].fail();assert.equal(p.data.view,'rest');assert.equal(h.family.readState().budget.restUntil,budget.restUntil);
});
test('e1关6部分通过→hide→e2→show→重新准备清全关；旧退出/取物不复活',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.choose(6);h.repack(h.B);h.action('start');for(const k of ['book','cup','mat','ball','box','tube'])h.take(k);
 assert.equal(p.data.complete,false);const old=plain(p._states),sid=p._session,oldEvent=h.event({action:'return'});h.tap('home');const oldNav=h.navigation[0];p.onHide();assert.deepEqual(plain(p._states),old);
 assert.equal(h.family.clearFamily(),true);p.onShow();assert.equal(p.data.view,'prepare');assert.equal(p._session,null);assert.deepEqual(plain(p._states),{});oldNav.fail();assert.equal(p.data.view,'prepare');
 h.tap('home');const newNav=h.navigation[1];oldNav.fail();assert.equal(p.data.navBusy,true);newNav.fail();assert.equal(p.data.navBusy,false);
 h.tap('prepare');assert.notEqual(p._session,sid);assert.equal(p._current,1);p.action(oldEvent);h.choose(6);assert.deepEqual(plain(p._states[6].layout),{mat:[0,0,0],tube:[3,0,0],box:[2,0,0],book:[0,2,0],cup:[1,2,0],ball:[2,2,0]});assert.deepEqual(plain(p._states[6].passes),{});assert.equal(p._states[6].everComplete,false);assert.equal(p._states[6].trial,null);assert.equal(p._states[6].history.length,0);
});
test('同epoch hide/show保正式进度与历史，refresh新Page固定初态且不重置真实休息',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.choose(3);h.action('start');h.take('ball');const old=plain(p._states),sid=p._session;p.onHide();p.onShow();assert.equal(p._session,sid);assert.deepEqual(plain(p._states),old);
 h.expire();p.sync();assert.equal(p.data.view,'rest');const until=h.family.readState().budget.restUntil;const fresh=h.page();assert.equal(fresh.data.view,'rest');assert.equal(fresh._current,1);assert.deepEqual(plain(fresh._states[3].trial),null);assert.equal(h.family.readState().budget.restUntil,until);
 h.advance(600001);p.sync();assert.equal(p.data.view,'play');assert.deepEqual(plain(p._states),old);
});
test('试摆取消、编辑清戳、撤销不复活、重摆确认/取消与旧按钮token',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.place('mat',[0,0,0]);h.place('book',[2,0,0]);h.place('cup',[2,1,0]);h.action('checkPack');assert.ok(p.data.complete);
 h.tap('select',{id:'book'});h.tap('cell',{x:2,y:0});h.action('cancel');assert.ok(p.data.complete);
 h.stow('book');assert.equal(p.data.complete,false);assert.equal(p._states[1].everComplete,true);h.action('undo');assert.equal(p.data.complete,false);assert.deepEqual(plain(p._states[1].passes),{});
 const before=plain(p._states[1]),old=h.event({action:'undo'});h.action('tools');h.action('reset-panel');h.action('close');assert.deepEqual(plain(p._states[1]),before);p.action(old);assert.deepEqual(plain(p._states[1]),before);
 h.action('tools');h.action('reset-panel');h.action('reset-confirm');assert.deepEqual(plain(p._states[1].layout),{mat:null,book:null,cup:null});assert.equal(p._states[1].everComplete,true);
});
test('拖动最终end重算；多指/cancel正式重绘；旧取消不干扰新手势',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.tap('select',{id:'book'});h.action('drag');assert.ok(p.data.dragArmed);const old=plain(p._states[1].layout);
 h.touch('touchStart',[[30,30]]);h.touch('touchMove',[[30,30]]);h.touch('touchEnd',[],[[220,30]]);assert.deepEqual(plain(p._states[1].preview.at),[2,0,0]);assert.deepEqual(plain(p._states[1].layout),old);h.action('cancel');
 h.advance(500);h.tap('select',{id:'book'});h.action('drag');h.touch('touchStart',[[30,30]]);h.touch('touchMove',[[130,30]]);const draws=h.draws;h.touch('touchMove',[[130,30],[30,30,2]]);assert.equal(p._gesture,null);assert.equal(p._states[1].preview,null);assert.deepEqual(plain(p._states[1].layout),old);assert.ok(h.draws>draws);
 h.advance(500);h.tap('select',{id:'book'});h.action('drag');h.touch('touchStart',[[30,30,7]]);const oldToken=p.data.token;h.touch('touchCancel',[],[[30,30,7]]);h.action('drag');h.touch('touchStart',[[30,30,8]]);const g=p._gesture;h.touch('touchCancel',[],[[30,30,7]],oldToken);assert.equal(p._gesture,g);h.touch('touchEnd',[],[[-20,30,8]]);assert.equal(p._states[1].preview,null);
});
test('resize/scroll/后台取消试摆且保正式状态；延迟绘制与Canvas失败可降级恢复',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.place('book',[0,0,0]);const formal=plain(p._states[1].layout);h.tap('select',{id:'cup'});h.tap('cell',{x:1,y:0});p.onResize();assert.equal(p._states[1].preview,null);assert.deepEqual(plain(p._states[1].layout),formal);
 h.fault.delay=true;p.releaseCanvas();p.initCanvas();assert.ok(h.pending.length);p.onHide();h.pending.splice(0).forEach(f=>f());assert.equal(p._ctx,null);p.onShow();h.pending.splice(0).forEach(f=>f());
 h.fault.delay=false;h.fault.draw=true;p.draw();assert.equal(p.data.canvasError,true);assert.equal(p._states[1].preview,null);assert.deepEqual(plain(p._states[1].layout),formal);assert.equal(p.data.tiles.length,1,'降级保留完整书套托，不把占格画成多件物品');h.fault.draw=false;h.action('retry-canvas');assert.equal(p.data.canvasError,false);assert.ok(p._ctx);
 for(const [w,height]of [[320,568],[375,667],[430,932]])for(const large of [false,true]){h.viewport.windowWidth=w;h.viewport.windowHeight=height;h.family.patchState({large});p.onResize();assert.ok(p.data.cellSize>=48);assert.equal(p.data.large,large);assert.ok(p.data.fits);}
});
test('prepare旧导航null owner不能匹配新session；重复失败不能清新busy',()=>{
 const h=harness(),{p}=h;h.tap('home');const old=h.navigation[0];p.onHide();p.onShow();h.tap('prepare');h.tap('home');const current=h.navigation[1];old.fail();assert.equal(p.data.navBusy,true);current.fail();assert.equal(p.data.navBusy,false);h.tap('home');old.fail();current.fail();assert.equal(p.data.navBusy,true);h.navigation[2].fail();assert.equal(p.data.navBusy,false);
});
test('旧Canvas回调先核epoch；首次查询失败仍有原生格位；拖动滚动取消重绘正式态',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.fault.delay=true;p.releaseCanvas();p.initCanvas();h.family.clearFamily();h.pending.splice(0).forEach(f=>f());assert.equal(p._session,null);assert.equal(p.data.view,'pending');assert.equal(h.storage.has('family-play:v1'),false,'stale query cannot recreate cleared records');
 h.fault.delay=false;p.retry(h.event());assert.equal(p.data.view,'prepare');h.fault.query=true;h.tap('prepare');assert.equal(p.data.canvasError,true);h.place('mat',[0,0,0]);assert.equal(p.data.tiles.length,1);assert.equal(p.data.tiles[0].width,p.data.cellSize*2-8);
 h.fault.query=false;h.action('retry-canvas');h.tap('select',{id:'book'});h.action('drag');h.touch('touchStart',[[25,25]]);h.touch('touchMove',[[220,25]]);assert.ok(p._states[1].preview);const draws=h.draws;p.scroll();assert.equal(p._gesture,null);assert.equal(p._states[1].preview,null);assert.ok(h.draws>draws);assert.equal(p._states[1].layout.book,null);
});
test('拖动松手从合法move改为越界不沿用旧候选；hide和真实休息保正式且清试摆',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.tap('select',{id:'book'});h.action('drag');h.touch('touchStart',[[25,25]]);h.touch('touchMove',[[220,25]]);h.touch('touchEnd',[],[[400,25]]);assert.equal(p._states[1].preview,null);assert.equal(p._states[1].layout.book,null);
 h.advance(500);h.tap('select',{id:'book'});h.tap('cell',{x:2,y:0});const s=plain(p._states[1].layout);p.onHide();p.onShow();assert.equal(p._states[1].preview,null);assert.deepEqual(plain(p._states[1].layout),s);
 h.tap('select',{id:'book'});h.tap('cell',{x:2,y:0});h.expire();p.sync();assert.equal(p.data.view,'rest');assert.equal(p._states[1].preview,null);assert.deepEqual(plain(p._states[1].layout),s);
});

function assertMountedPainting(h,label){
 const {p}=h,v=h.visual();
 if(p.data.canvasReady&&!p.data.native&&!p.data.canvasError){
  assert.ok(v.current,label+': a current mounted node must exist');
  assert.equal(v.bound,v.current,label+': context must belong to mounted node, not detached predecessor');
  assert.equal(v.current.mounted,true);assert.ok(v.current.draws>0,label+': current node painted');
 }else assert.equal(v.fallback,true,label+': native formal fallback visible while not bound');
}
const exitModes={
 '合法松手':h=>h.touch('touchEnd',[],[[220,25]]),
 '箱外松手':h=>h.touch('touchEnd',[],[[400,25]]),
 '取消按钮':h=>h.action('cancel'),
 '多指move':h=>h.touch('touchMove',[[220,25],[25,25,2]]),
 '多指start':h=>h.touch('touchStart',[[220,25],[25,25,2]]),
 'touchcancel':h=>h.touch('touchCancel',[],[[220,25]]),
 '滚动取消':h=>h.p.scroll(),
 'hide/show':h=>{h.p.onHide();h.p.onShow();},
 'resize':h=>h.p.onResize(),
};
for(const [name,exit]of Object.entries(exitModes))test('PB-CODE-01节点身份：'+name+'后继续点按画在当前挂载Canvas',()=>{
 const h=harness();h.tap('prepare');h.place('mat',[0,0,0]);h.tap('select',{id:'book'});h.action('drag');
 h.touch('touchStart',[[25,25]]);h.touch('touchMove',[[220,25]]);assertMountedPainting(h,'during drag');
 exit(h);assert.equal(h.p.data.dragArmed,false);assertMountedPainting(h,'after '+name);
 h.advance(500);h.tap('select',{id:'cup'});h.tap('cell',{x:2,y:1});h.action('commit');
 assert.deepEqual(plain(h.p._states[1].layout.cup),[2,1,0]);assertMountedPainting(h,'continued tap after '+name);
});
test('PB-CODE-01节点身份：旧查询返回脱离节点时保留fallback，不覆盖新节点绑定',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.place('mat',[0,0,0]);h.fault.delay=true;
 p.releaseCanvas();p.initCanvas();const old=h.visual().current;assert.equal(h.visual().fallback,true);
 p.onHide();p.onShow();assert.notEqual(h.visual().current,old);assert.equal(old.mounted,false);
 h.pending.shift()();assert.equal(p._ctx,null);assert.equal(p.data.canvasReady,false);assert.equal(h.visual().fallback,true);
 h.pending.splice(0).forEach(f=>f());assertMountedPainting(h,'new binding');assert.notEqual(h.visual().bound,old);
});

test('UI r3：箱口后直接操作、材料随后；试摆动作同区；完成主行动及编辑失效',()=>{
 assert.ok(template.indexOf('class="pb-exit"')<template.indexOf('id="packingWork"'));
 assert.ok(template.indexOf('id="packingWork"')<template.indexOf('class="pb-pieces"'));
 assert.ok(template.indexOf('class="pb-work-feedback"')<template.indexOf('class="pb-pieces"'));
 assert.equal((template.match(/id="packingBoard"/g)||[]).length,1,'stable board owns one template instance');
 const h=harness(),{p}=h;h.tap('prepare');assert.equal(p.data.showStatus,false);assert.equal(p.data.notice,'');
 h.tap('select',{id:'mat'});assert.equal(p.data.scrollTarget,'boxFocus','selection returns to the box and adjacent immediate controls');h.tap('cell',{x:2,y:0});assert.match(p.data.workFeedback,/超出箱边/);
 for(const action of ['commit','cancel','rotate']){const b=h.buttons(true).find(x=>x.handler==='action'&&x.dataset.action===action);assert.ok(b.containers.includes('packingWork'),action+' is in the selection workbench');}
 h.action('cancel');h.tap('cell',{x:0,y:0});h.action('commit');h.place('book',[2,0,0]);h.place('cup',[2,1,0]);h.action('checkPack');
 const next=h.buttons().find(x=>x.dataset.action==='next'),check=h.buttons().find(x=>x.dataset.action==='checkPack');
 assert.ok(next.containers.includes('packingResult'));assert.match(next.className,/pb-primary/);assert.doesNotMatch(check.className,/pb-primary/);assert.equal(p.data.scrollTarget,'packingResult');
 h.stow('book');assert.equal(p.data.complete,false);assert.ok(!h.buttons().some(x=>x.dataset.action==='next'));assert.match(p.data.status,/曾完成/);
});
test('UI r2：两份结果与整关独立、无第7关；长拒绝反馈不截断且贴近试拿按钮',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.choose(6);h.repack(h.B);h.tap('chooseMission',{mission:'matOnly'});h.action('start');
 h.take('book');assert.equal(p.data.workFeedback,p.data.notice);assert.match(p.data.workFeedback,/只拿垫.*其余五件必须留在原位/);
 assert.ok(h.buttons().find(x=>x.dataset.action==='take').containers.includes('packingWork'));
 h.take('mat');assert.equal(p.data.complete,false);assert.deepEqual(plain(p.data.missions.map(x=>x.status)),['待试','已试好']);
 h.action('return');h.tap('chooseMission',{mission:'bookCup'});h.action('start');for(const k of ['book','cup','mat','ball','box','tube'])h.take(k);
 assert.equal(p.data.complete,true);assert.equal(p.data.nextLevel,0);assert.ok(!h.buttons().some(x=>x.dataset.action==='next'));
 assert.deepEqual(plain(p.data.missions.map(x=>x.status)),['已试好','已试好']);
 const tube=p.data.pieces.find(x=>x.id==='tube');assert.equal(tube.shapeWidth/tube.shapeHeight,3,'taken tray preserves snapshot orientation; collision model unaffected');
});
test('PK-1：收回/放下/未变/非法反馈与实际状态一致，返回仍恢复整份快照',()=>{
 const h=harness(),{p}=h;h.tap('prepare');
 h.tap('select',{id:'book'});const onTable=plain(p._states[1]);p.action(h.event({action:'stow'}));
 assert.equal(p.data.workFeedback,'书已在桌面，位置没变。');assert.deepEqual(plain(p._states[1]),onTable);
 h.place('mat',[0,0,0]);h.place('book',[2,0,0]);h.place('cup',[2,1,0]);
 const packed=plain(p._states[1]);h.stow('book');
 assert.equal(p.data.workFeedback,'书已收回桌面。');assert.equal(p._states[1].layout.book,null);assert.equal(p.data.selected,'');
 assert.equal(p._states[1].revision,packed.revision+1);assert.equal(p._states[1].history.length,packed.history.length+1);assert.deepEqual(plain(p._states[1].passes),{});
 h.place('book',[2,0,0]);assert.equal(p.data.workFeedback,'已放好。');
 h.tap('select',{id:'book'});h.tap('cell',{x:0,y:0});const badPreview=plain(p._states[1]);p.action(h.event({action:'commit'}));
 assert.deepEqual(plain(p._states[1]),badPreview);assert.match(p.data.workFeedback,/碰到其他物件/);h.action('cancel');
 const beforeInvalid=plain(p._states[1]);p.apply({op:'stow',id:'unknown'});
 assert.deepEqual(plain(p._states[1]),beforeInvalid);assert.equal(p.data.workFeedback,'当前步骤不能这样操作，请查看操作条件。');assert.doesNotMatch(p.data.workFeedback,/undefined|已收回|已放好/);
 h.stow('book');h.action('undo');assert.equal(p.data.workFeedback,'已撤销摆放。这是新装法，需要重新试拿。');assert.deepEqual(plain(p._states[1].layout),packed.layout);
 h.choose(3);const original=plain(p._states[3].layout);h.action('start');h.take('ball');h.action('return');
 assert.equal(p.data.workFeedback,'已按这次装法放回全部物件。');assert.deepEqual(plain(p._states[3].layout),original);assert.equal(p._states[3].trial,null);
});
test('PK-1：真编辑才清当前戳并提示重试；曾完成和旧关/失效事件不冒充当前动作',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.place('mat',[0,0,0]);h.place('book',[2,0,0]);h.place('cup',[2,1,0]);h.action('checkPack');
 const completed=plain(p._states[1]);h.place('book',[2,0,0]);
 assert.equal(p.data.workFeedback,'位置和朝向没变，试拿结果保留。');assert.equal(p._states[1].revision,completed.revision);assert.deepEqual(plain(p._states[1].passes),completed.passes);assert.equal(p.data.complete,true);
 h.stow('book');assert.equal(p.data.workFeedback,'书已收回桌面。装法改变，原来的试拿结果需要重试。');assert.deepEqual(plain(p._states[1].passes),{});assert.equal(p.data.complete,false);assert.equal(p._states[1].everComplete,true);assert.match(p.data.status,/曾完成/);
 h.tap('select',{id:'book'});const old=h.event({action:'stow'});h.choose(2);const second=plain(p._states[2]),feedback=p.data.workFeedback;p.action(old);
 assert.deepEqual(plain(p._states[2]),second);assert.equal(p.data.workFeedback,feedback);assert.doesNotMatch(p.data.workFeedback,/书已收回/);
 h.choose(1);h.place('book',[2,0,0]);assert.equal(p.data.workFeedback,'已放好。','everComplete alone does not imply a current stamp was cleared');assert.equal(p.data.complete,false);
 h.action('checkPack');h.stow('cup');assert.equal(p.data.workFeedback,'杯已收回桌面。装法改变，原来的试拿结果需要重试。');
 h.tap('select',{id:'cup'});const repeated=plain(p._states[1]);p.action(h.event({action:'stow'}));assert.equal(p.data.workFeedback,'杯已在桌面，位置没变。');assert.deepEqual(plain(p._states[1]),repeated);
 const hidden=h.event({action:'stow'});p.onHide();const hiddenState=plain(p._states),hiddenFeedback=p.data.workFeedback;p.action(hidden);assert.deepEqual(plain(p._states),hiddenState);assert.equal(p.data.workFeedback,hiddenFeedback);
});
test('snapshot Page：cold pending可退出；读失败与当前导航失败同时可见且零默认写入',()=>{
 const h=harness({coldReadFault:true}),{p}=h;assert.equal(p.data.view,'pending');assert.equal(p._epoch,h.runtime.familyClearEpoch());assert.equal(p._session,null);assert.equal(h.writes,0);
 h.tap('home');const first=h.navigation[0];assert.equal(p.data.navBusy,true);p.sync();assert.equal(p.data.navBusy,true);first.fail();
 assert.equal(p.data.navBusy,false);assert.equal(p.data.view,'pending');assert.match(p.data.readIssue,/读不到/);assert.match(p.data.notice,/未退出/);assert.equal(h.writes,0);
 h.tap('home');const second=h.navigation[1];first.fail();assert.equal(p.data.navBusy,true);second.fail();assert.equal(p.data.navBusy,false);
 h.fault.storage=false;p.retry(h.event());assert.equal(p.data.view,'prepare');assert.equal(p._session,null);assert.equal(p.data.readIssue,'');
});
for(const writeFails of [false,true])test('snapshot Page：warm pending保全关/mission/正式状态，读写故障='+writeFails,()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.choose(6);h.repack(h.B);h.tap('chooseMission',{mission:'matOnly'});h.action('start');h.take('mat');
 const sid=p._session,mission=p.data.mission,before=plain(p._states),saved=plain(h.storage.get('family-play:v1')),writes=h.writes;
 h.fault.storage=true;h.fault.write=writeFails;assert.equal(p.sync(),false);assert.equal(p.data.view,'pending');assert.equal(p._session,sid);assert.equal(p.data.mission,mission);assert.deepEqual(plain(p._states),before);assert.deepEqual(plain(h.storage.get('family-play:v1')),saved);assert.equal(h.writes,writes);
 h.tap('home');h.navigation[0].fail();assert.match(p.data.readIssue,/读不到/);assert.match(p.data.notice,/未退出/);assert.equal(p.data.navBusy,false);
 h.fault.storage=false;p.sync();assert.notEqual(p.data.view,'pending');assert.equal(p._session,sid);assert.deepEqual(plain(p._states),before);
 h.fault.write=false;p.sync();assert.deepEqual(plain(p._states),before);
});
test('snapshot Page：未知取消试摆不清正式局面或准备；恢复仍回真实休息和原偏好/记录',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.place('book',[0,0,0]);h.tap('select',{id:'cup'});h.tap('cell',{x:1,y:0});const before=plain(p._states);before[1].preview=null;const sid=p._session,old=h.event({action:'commit'});
 h.fault.storage=true;p.sync();p.action(old);assert.deepEqual(plain(p._states),before);assert.equal(p._session,sid);assert.equal(h.runtime.packingPrepared(),true);
 h.fault.storage=false;p.sync();h.family.patchState({large:true,stories:{syntheticKept:{done:true}}});h.expire();p.sync();assert.equal(p.data.view,'rest');const saved=plain(h.storage.get('family-play:v1')),until=saved.budget.restUntil;
 h.fault.storage=true;const writes=h.writes;p.sync();assert.equal(p.data.view,'pending');assert.equal(p.data.large,true);assert.equal(h.writes,writes);assert.deepEqual(plain(h.storage.get('family-play:v1')),saved);
 h.fault.storage=false;h.fault.write=true;p.sync();assert.equal(p.data.view,'rest');assert.equal(p.data.large,true);assert.equal(h.family.readState().budget.restUntil,until);
 h.fault.write=false;p.sync();assert.equal(p.data.view,'rest');assert.deepEqual(plain(h.family.readState().stories),saved.stories);assert.equal(h.family.readState().budget.restUntil,until);
});
test('snapshot Page：pending时真实clear仍清旧session，旧导航fail不能碰新请求',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.place('book',[0,0,0]);h.tap('home');const old=h.navigation[0];h.fault.storage=true;p.sync();assert.equal(p.data.navBusy,true);
 assert.equal(h.family.clearFamily(),true);p.sync();assert.equal(p._session,null);assert.deepEqual(plain(p._states),{});assert.equal(p.data.view,'pending');
 h.tap('home');const current=h.navigation[1];old.fail();assert.equal(p.data.navBusy,true);current.fail();assert.equal(p.data.navBusy,false);assert.match(p.data.readIssue,/会话已变化/);assert.equal(h.storage.has('family-play:v1'),false);
 h.fault.storage=false;p.retry(h.event());assert.equal(p.data.view,'prepare');assert.equal(p._session,null);
});

test('真实snapshot：prepare读取未知拒绝新许可但不撤销既有准备',()=>{
 const h=harness(),{p}=h;h.tap('prepare');const sid=p._session,before=plain(p._states);h.fault.storage=true;
 assert.equal(h.runtime.preparePacking(h.runtime.familyClearEpoch()),false);assert.equal(h.runtime.packingPrepared(),true);p.sync();assert.equal(p.data.view,'pending');assert.equal(p._session,sid);assert.deepEqual(plain(p._states),before);
 h.fault.storage=false;p.sync();assert.equal(p.data.view,'play');assert.equal(p._session,sid);
});
test('真实snapshot：稳定Page sync只有一次可信读取，单次读取失败零写且能恢复',()=>{
 const h=harness(),{p}=h;h.tap('prepare');const start=h.reads;p.sync();assert.equal(h.reads-start,1);
 const writes=h.writes,before=plain(p._states);h.fault.failAtRead=h.reads+1;assert.equal(p.sync(),false);assert.equal(p.data.view,'pending');assert.equal(h.writes,writes);assert.deepEqual(plain(p._states),before);
 p.sync();assert.equal(p.data.view,'play');assert.deepEqual(plain(p._states),before);
});
test('真实snapshot：invalid不覆盖非缺失记录，pending仍可退出',()=>{
 const h=harness(),{p}=h;h.tap('prepare');const sid=p._session,before=plain(p._states);h.storage.set('family-play:v1',[]);const writes=h.writes;
 p.sync();assert.equal(p.data.view,'pending');assert.match(p.data.readIssue,/无法识别/);assert.equal(h.writes,writes);assert.deepEqual(h.storage.get('family-play:v1'),[]);assert.equal(p._session,sid);assert.deepEqual(plain(p._states),before);
 h.tap('home');h.navigation[0].fail();assert.equal(p.data.navBusy,false);assert.match(p.data.notice,/未退出/);
});
test('真实snapshot：脏预算恢复遇到冲突不盲写、不清正式进度',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.place('book',[0,0,0]);const before=plain(p._states),sid=p._session;
 h.advance(1000);h.fault.storage=true;p.sync();h.fault.storage=false;
 const raw=plain(h.storage.get('family-play:v1'));raw.budget={...raw.budget,used:raw.budget.used+17};h.storage.set('family-play:v1',raw);const writes=h.writes;
 p.sync();assert.equal(p.data.view,'pending');assert.match(p.data.readIssue,/正在变化/);assert.equal(h.writes,writes);assert.deepEqual(plain(h.storage.get('family-play:v1')),raw);assert.equal(p._session,sid);assert.deepEqual(plain(p._states),before);
});
test('真实snapshot：异步Canvas查询遇读取故障不绑定旧节点，恢复重建当前节点',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.place('book',[0,0,0]);const formal=plain(p._states);h.fault.delay=true;p.releaseCanvas();p.initCanvas();h.fault.storage=true;h.pending.shift()();
 assert.equal(p.data.view,'pending');assert.equal(p._ctx,null);assert.equal(p.data.canvasReady,false);assert.deepEqual(plain(p._states),formal);
 h.fault.storage=false;h.fault.delay=false;p.sync();assertMountedPainting(h,'after read recovery');assert.deepEqual(plain(p._states),formal);
});
test('真实snapshot Page计时：1s开始、4s故障、14s恢复、16s停止仅计5s',()=>{
 const h=harness(),{p}=h;h.advance(1000);h.tap('prepare');h.advance(3000);h.fault.storage=true;const writes=h.writes;p.sync();assert.equal(p.data.view,'pending');assert.equal(h.writes,writes);
 h.advance(10000);p.sync();assert.equal(h.writes,writes);h.fault.storage=false;p.sync();assert.equal(p.data.view,'play');assert.equal(h.family.readState().budget.used,3000);
 h.advance(2000);p.onHide();assert.equal(h.family.readState().budget.used,5000);const budget=plain(h.family.readState().budget);p.onHide();assert.deepEqual(plain(h.family.readState().budget),budget);
});

test('真实snapshot：cold pending退出同步抛错同样解除busy并同时显示读取/退出失败',()=>{
 const h=harness({coldReadFault:true}),{p}=h;h.fault.navThrow=true;h.tap('home');assert.equal(p.data.view,'pending');assert.equal(p.data.navBusy,false);assert.equal(p._request,null);assert.match(p.data.readIssue,/读不到/);assert.match(p.data.notice,/未退出/);assert.equal(h.writes,0);
 h.fault.storage=false;h.fault.navThrow=false;p.retry(h.event());assert.equal(p.data.view,'prepare');h.tap('home');assert.equal(p.data.navBusy,true);h.navigation[0].fail();assert.equal(p.data.navBusy,false);
});
test('真实snapshot：拖动坐标测量回调先遇读取未知，不绑定旧几何或复活试摆',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.place('mat',[0,0,0]);h.tap('select',{id:'book'});const before=plain(p._states);h.fault.delay=true;h.action('drag');assert.ok(h.pending.length>=2);
 h.fault.storage=true;h.pending.pop()();assert.equal(p.data.view,'pending');assert.equal(p._rect,null);assert.equal(p._ctx,null);assert.equal(p.data.dragArmed,false);assert.deepEqual(plain(p._states),before);
 h.fault.storage=false;h.fault.delay=false;p.sync();h.pending.splice(0).forEach(f=>f());assert.equal(p.data.view,'play');assert.equal(p._rect,null);assertMountedPainting(h,'recovered after stale drag measurement');assert.deepEqual(plain(p._states),before);
});
test('r3旧epoch：clear后旧action与Canvas查询不创建新默认记录',()=>{
 for(const kind of ['action','canvas']){
  const h=harness(),{p}=h;h.tap('prepare');h.place('book',[0,0,0]);let invoke;
  if(kind==='action'){const old=h.event({action:'undo'});invoke=()=>p.action(old);}else{h.fault.delay=true;p.releaseCanvas();p.initCanvas();invoke=h.pending.shift();assert.ok(invoke);}
  h.family.clearFamily();const writes=h.writes;h.advance(1);invoke();assert.equal(h.writes,writes,kind+' stale event writes nothing');assert.equal(h.storage.has('family-play:v1'),false);assert.equal(p._session,null);
 }
});
test('r3旧回调：新会话active时旧timer/退出fail零写且不改当前预算',()=>{
 const h=harness(),{p}=h;h.tap('prepare');const oldTimer=[...h.intervals.values()][0];h.tap('home');const oldFail=h.navigation[0].fail;
 p.onHide();h.family.clearFamily();p.onShow();h.tap('prepare');const sid=p._session,budget=plain(h.storage.get('family-play:v1').budget),writes=h.writes;
 h.advance(1);oldTimer();h.advance(1);oldFail();assert.equal(h.writes,writes);assert.deepEqual(plain(h.storage.get('family-play:v1').budget),budget);assert.equal(p._session,sid);assert.equal(p.data.view,'play');
});
test('r3高频：跨毫秒60move/10measure/20绘制帧不改正式状态且零预算写',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.place('mat',[0,0,0]);h.tap('select',{id:'book'});h.action('drag');h.touch('touchStart',[[25,25]]);
 const {preview:_,...formal}=plain(p._states[1]),writes=h.writes,budget=plain(h.storage.get('family-play:v1').budget);
 for(let n=0;n<60;n++){h.advance(1);h.touch('touchMove',[[210+n%10,25]]);}
 for(let n=0;n<10;n++){h.advance(1);p.measureDrag();}
 for(let n=0;n<20;n++){h.advance(1);p.draw();}
 const {preview:__,...after}=plain(p._states[1]);assert.deepEqual(after,formal);assert.equal(h.writes,writes);assert.deepEqual(plain(h.storage.get('family-play:v1').budget),budget);
 h.touch('touchEnd',[],[[220,25]]);assert.ok(h.writes>writes,'current end still settles real elapsed time');assert.ok(h.family.readState().budget.used>=90);
});
test('r3隐藏retry：读取失败不是hide，真正hide后显式retry零读写不复活',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.fault.storage=true;p.sync();assert.equal(p._visible,true);assert.equal(p.data.view,'pending');p.onHide();h.fault.storage=false;
 const reads=h.reads,writes=h.writes;h.advance(1);p.retry(h.event());assert.equal(p._visible,false);assert.equal(h.reads,reads);assert.equal(h.writes,writes);p.onShow();assert.equal(p.data.view,'play');
});
test('r3正常计时：当前timer继续结算；epoch屏障只允许当前显式retry重新启动',()=>{
 const h=harness(),{p}=h;h.advance(1000);h.tap('prepare');const clock=[...h.intervals.values()][0];h.advance(1000);clock();assert.equal(h.family.readState().budget.used,1000);
 const old=h.event({action:'undo'});h.family.clearFamily();p.action(old);assert.equal(p._epochInvalid,true);assert.equal(h.intervals.size,0);assert.equal(h.storage.has('family-play:v1'),false);
 p.retry(h.event());assert.equal(p.data.view,'prepare');assert.equal(p._epochInvalid,false);assert.equal(h.intervals.size,1);h.tap('prepare');h.advance(1000);[...h.intervals.values()][0]();assert.equal(h.family.readState().budget.used,1000);
});

test('r3跨Page：新epoch新页活动时旧hide/事件/Canvas/clock/fail全部零读写',()=>{
 const h=harness(),old=h.p;h.tap('prepare');h.place('book',[0,0,0]);const action=h.event({action:'undo'}),clock=[...h.intervals.values()][0];h.tap('home');const fail=h.navigation[0].fail;
 h.fault.delay=true;old.releaseCanvas();old.initCanvas();const canvas=h.pending.shift();assert.ok(canvas);h.family.clearFamily();h.fault.delay=false;
 const fresh=h.page();fresh.prepare({currentTarget:{dataset:{token:fresh.data.token}}});assert.equal(fresh.data.view,'play');
 const budget=plain(h.storage.get('family-play:v1').budget),writes=h.writes,reads=h.reads;h.fault.storage=true;
 for(const invoke of [()=>old.action(action),canvas,clock,fail,()=>old.onHide(),()=>old.retry({currentTarget:{dataset:{token:old.data.token}}})]){h.advance(1);invoke();}
 assert.equal(h.writes,writes);assert.equal(h.reads,reads);assert.deepEqual(plain(h.storage.get('family-play:v1').budget),budget);assert.equal(fresh.data.view,'play');assert.notEqual(fresh._session,null);
});

test('窗边B：窄屏格位、正式/试摆旋转与命中平面使用同一尺寸',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.choose(2);
 for(const [viewport,width,rim] of [[375,270,16],[320,270,16],[240,216,8]]){
  h.viewport.windowWidth=viewport;p.onResize();assert.equal(p.data.width,width);assert.equal(p.data.height,width/2);assert.equal(p.data.cellSize,width/4);assert.equal(p.data.rim,rim);assert.ok(p.data.fits);
 }
 h.tap('select',{id:'tube'});h.tap('cell',{x:0,y:0});assert.equal(p.data.previewValid,false);assert.equal(p._states[2].layout.tube,null);
 assert.ok(!h.buttons().some(x=>x.dataset.action==='commit'));h.action('rotate');assert.equal(p.data.previewValid,true);
 const ghost=plain(p.data.previewTile);assert.equal(ghost.id,'tube');assert.equal(ghost.width,p.data.cellSize*3-6);assert.equal(ghost.height,p.data.cellSize-6);assert.match(ghost.sprite,/rotate\(90deg\)/);
 h.action('commit');assert.deepEqual(plain(p._states[2].layout.tube),[0,0,1]);const tile=p.data.tiles.find(x=>x.id==='tube');assert.equal(tile.width,p.data.cellSize*3-8);assert.equal(tile.height,p.data.cellSize-8);assert.match(tile.sprite,/rotate\(90deg\)/);
 assert.equal(p.data.previewTile,null);assertMountedPainting(h,'rotated confirmation');
});
test('窗边B：零距离仍有阻挡线，空通道到最近障碍或出口，试拿只移前沿',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.choose(6);assert.equal(p.data.frameParts.length,9);h.tap('chooseMission',{mission:'matOnly'});h.action('start');h.tap('select',{id:'mat'});
 assert.equal(p.data.frameParts.length,6);assert.ok(p.data.frameParts.every(x=>!x.id.startsWith('2')));assert.equal(p.data.sweepBand,null);assert.equal(p.data.blockerLine.top,p.data.cellSize*2-2.5);
 assert.ok(h.buttons().some(x=>x.dataset.action==='take'),'blocked attempt remains enabled for model feedback');const before=plain(p._states[6]);h.action('take');assert.deepEqual(plain(p._states[6]),before);assert.match(p.data.workFeedback,/挡在垫前面/);
 h.action('return');h.repack(h.B);h.tap('chooseMission',{mission:'bookCup'});h.action('start');h.take('book');h.take('cup');h.tap('select',{id:'box'});
 assert.equal(p.data.blockerLine,null);assert.equal(p.data.sweepBand.top,p.data.cellSize*2);assert.equal(p.data.sweepBand.height,p.data.cellSize,'null distance means free path to exit, not zero');
 assert.equal(p.data.sweepBand.left,p.data.cellSize*3+3);assert.equal(p.data.trialDone,false);h.action('return');assert.equal(p.data.frameParts.length,9);
});
test('窗边B：装饰失败不依赖输入token，不写游戏/预算；旧页旧epoch及销毁事件拒绝',()=>{
 const h=harness(),{p}=h;h.tap('prepare');const error=asset=>({currentTarget:{dataset:{page:p.data.artPage,epoch:p.data.artEpoch,asset}}});
 const old=error('mat');h.tap('select',{id:'mat'});const state=plain(p._states),writes=h.writes,token=p.data.token;
 p.artError(old);assert.equal(p.data.artFailures.mat,true);assert.equal(p.data.token,token);assert.equal(h.writes,writes);assert.deepEqual(plain(p._states),state);
 h.tap('cell',{x:0,y:0});h.action('commit');assert.deepEqual(plain(p._states[1].layout.mat),[0,0,0],'failed image does not block next genuine action');
 const hidden=error('cup');p.onHide();const hiddenState=plain(p._states),hiddenWrites=h.writes;p.artError(hidden);assert.equal(p.data.artFailures.cup,true);assert.deepEqual(plain(p._states),hiddenState);assert.equal(h.writes,hiddenWrites);p.onShow();
 const next=h.page();next.artError(error('book'));assert.ok(!next.data.artFailures.book,'old Page cannot hide successor asset');
 const oldEpoch=error('book');assert.equal(h.family.clearFamily(),true);p.onShow();p.artError(oldEpoch);assert.ok(!p.data.artFailures.book);
 const destroyed=error('ball');p.onUnload();p.artError(destroyed);assert.ok(!p.data.artFailures.ball);
});


test('PB-B-CODE-01：本地背景走真实image分支，仅活跃场景挂载且失败不挡操作',()=>{
 const style=fs.readFileSync(base+'.wxss','utf8');assert.doesNotMatch(style,/url\(\s*['"]?\/?subpackages\//);
 const root=nodes.find(n=>n.name==='view'),image=root.children.find(n=>n.name==='image'&&n.attrs.class==='pb-room-art');assert.ok(image);assert.equal(image.attrs.binderror,'artError');assert.equal(image.attrs['aria-hidden'],'true');assert.equal(image.attrs['data-asset'],'room');assert.equal(image.attrs.mode,'widthFix');
 const h=harness(),{p}=h;const shown=()=>fastValue(image.attrs['wx:if'],p.data);assert.equal(shown(),false);h.tap('prepare');assert.equal(shown(),true);assert.equal(value(image.attrs.src,p.data),'/subpackages/packing-box/assets/window-corner/background.jpg');
 for(const patch of [{view:'rest'},{view:'prepare'},{view:'pending'},{panel:'help'},{native:true},{canvasError:true}])assert.equal(fastValue(image.attrs['wx:if'],{...p.data,...patch}),false);
 const state=plain(p._states),writes=h.writes;p.artError({currentTarget:{dataset:{page:p.data.artPage,epoch:p.data.artEpoch,asset:'room'}}});assert.equal(shown(),false);assert.deepEqual(plain(p._states),state);assert.equal(h.writes,writes);
 h.place('book',[0,0,0]);assert.deepEqual(plain(p._states[1].layout.book),[0,0,0]);assertMountedPainting(h,'background failure leaves next input and Canvas intact');
});
