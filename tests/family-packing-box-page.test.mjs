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
function buttons(nodes,scope,result=[],disabled=false){let chain=false,matched=false;for(const n of nodes){const a=n.attrs;if(n.name==='template'&&a.name)continue;let show=true;
 if('wx:if'in a){chain=true;matched=show=Boolean(value(a['wx:if'],scope));}else if('wx:elif'in a){assert.ok(chain);show=!matched&&Boolean(value(a['wx:elif'],scope));matched||=show;}else if('wx:else'in a){assert.ok(chain);show=!matched;matched=true;}else{chain=false;matched=false;}if(!show)continue;
 const render=local=>{if(n.name==='template'&&a.is){const t=nodesRoot.find(x=>x.name==='template'&&x.attrs.name===a.is);const data=vm.runInNewContext('({'+a.data.slice(2,-2)+'})',{...local});buttons(t.children,{...local,...data},result,disabled);return;}
  if(n.name==='button'&&a.bindtap&&(disabled||!value(a.disabled,local)))result.push({handler:a.bindtap,dataset:Object.fromEntries(Object.entries(a).filter(([k])=>k.startsWith('data-')).map(([k,v])=>[k.slice(5),value(v,local)]))});buttons(n.children,local,result,disabled);};
 if('wx:for'in a)value(a['wx:for'],scope).forEach((item,index)=>render({...scope,[a['wx:for-item']||'item']:item,[a['wx:for-index']||'index']:index}));else render(scope);
}return result;}
const nodesRoot=nodes;
function harness(){
 const files=new Map([...mainFiles,...sub.files].map(f=>[f.path,f.contents])),cache=new Map(),storage=new Map(),navigation=[],intervals=new Map(),pending=[];
 let definition,now=Date.UTC(2026,9,23,0),id=0,writes=0,draws=0;const fault={delay:false,query:false,draw:false,storage:false};
 const viewport={windowWidth:320,windowHeight:568,screenHeight:632,screenTop:64,statusBarHeight:20,pixelRatio:2,safeArea:{bottom:632}};
 const rect={left:12,top:100,width:296,height:222};
 const ctx=new Proxy({},{get:()=>()=>{draws++;if(fault.draw)throw Error('draw failure');},set:()=>true}),canvas={getContext:()=>ctx};
 const forbidden=()=>{throw Error('Network forbidden');};
 const wx={env:{USER_DATA_PATH:'/mock'},getWindowInfo:()=>viewport,getSystemInfoSync:()=>viewport,
  getStorageSync:k=>{if(fault.storage)throw Error('storage read');return structuredClone(storage.get(k));},setStorageSync:(k,v)=>{writes++;storage.set(k,structuredClone(v));},removeStorageSync:k=>storage.delete(k),
  getFileSystemManager:()=>({accessSync(){throw Error('no avatar');}}),showToast(){},reLaunch:o=>navigation.push(o),request:forbidden,downloadFile:forbidden,uploadFile:forbidden,connectSocket:forbidden,
  createSelectorQuery(){if(fault.query)throw Error('query failure');let selector,callback,fields=false;const q={select(s){selector=s;return q;},fields(){fields=true;return q;},boundingClientRect(f){callback=f;return q;},exec(f){const deliver=()=>{if(fields)f([{node:canvas,width:viewport.windowWidth-24,height:(viewport.windowWidth-24)/(definition?4:4)*3}]);else callback?.({...rect});};if(fault.delay)pending.push(deliver);else deliver();return q;}};return q;}
 };
 class Clock extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}}
 const context=vm.createContext({wx,Date:Clock,Page:p=>{definition=p;},setInterval:f=>{const n=++id;intervals.set(n,f);return n;},clearInterval:n=>intervals.delete(n),console});
 function load(file){if(cache.has(file))return cache.get(file).exports;assert.ok(files.has(file),file);const module={exports:{}};cache.set(file,module);vm.runInContext('(function(require,module,exports){'+files.get(file)+'\n})',context)(specifier=>load(path.resolve(path.dirname(file),specifier)),module,module.exports);return module.exports;}
 const runtime=load(path.join(out,'lib/family-runtime.js')),family=load(path.join(out,'lib/family.js'));load(path.join(out,'subpackages/packing-box/play/play.js'));
 function page(){const p={...definition,data:structuredClone(definition.data)};p.setData=(patch,done)=>{Object.assign(p.data,patch);done?.();};p.onLoad();p.onShow();return p;}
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
 return{p,event,tap,action,choose,place,stow,repack,take,touch,B,runtime,family,storage,navigation,viewport,rect,fault,pending,intervals,page,advance:ms=>{now+=ms;},expire:()=>{const s=family.readState();family.writeState({...s,budget:{used:0,active:null,restUntil:now+5000}});},get writes(){return writes;},get draws(){return draws;}};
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
 h.advance(6000);p.sync();assert.equal(p.data.view,'play');assert.deepEqual(plain(p._states),old);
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
 const h=harness(),{p}=h;h.tap('prepare');h.fault.delay=true;p.releaseCanvas();p.initCanvas();h.family.clearFamily();h.pending.splice(0).forEach(f=>f());assert.equal(p._session,null);assert.equal(p.data.view,'prepare');
 h.fault.delay=false;h.fault.query=true;h.tap('prepare');assert.equal(p.data.canvasError,true);h.place('mat',[0,0,0]);assert.equal(p.data.tiles.length,1);assert.equal(p.data.tiles[0].width,p.data.cellSize*2-8);
 h.fault.query=false;h.action('retry-canvas');h.tap('select',{id:'book'});h.action('drag');h.touch('touchStart',[[25,25]]);h.touch('touchMove',[[220,25]]);assert.ok(p._states[1].preview);const draws=h.draws;p.scroll();assert.equal(p._gesture,null);assert.equal(p._states[1].preview,null);assert.ok(h.draws>draws);assert.equal(p._states[1].layout.book,null);
});
test('拖动松手从合法move改为越界不沿用旧候选；hide和真实休息保正式且清试摆',()=>{
 const h=harness(),{p}=h;h.tap('prepare');h.tap('select',{id:'book'});h.action('drag');h.touch('touchStart',[[25,25]]);h.touch('touchMove',[[220,25]]);h.touch('touchEnd',[],[[400,25]]);assert.equal(p._states[1].preview,null);assert.equal(p._states[1].layout.book,null);
 h.advance(500);h.tap('select',{id:'book'});h.tap('cell',{x:2,y:0});const s=plain(p._states[1].layout);p.onHide();p.onShow();assert.equal(p._states[1].preview,null);assert.deepEqual(plain(p._states[1].layout),s);
 h.tap('select',{id:'book'});h.tap('cell',{x:2,y:0});h.expire();p.sync();assert.equal(p.data.view,'rest');assert.equal(p._states[1].preview,null);assert.deepEqual(plain(p._states[1].layout),s);
});
