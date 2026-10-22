import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
import {bundleMiniProgram} from '../scripts/mini-bundle.mjs';

// Real shared implementation + normal-package bridge. Only device I/O is a synthetic Map.
const root=process.cwd(),folder=path.join(root,'artifacts/water-share-20261023/implementation-03');
const facade=path.join(root,'miniprogram/src/lib/family-runtime.ts');
const family=path.join(root,'miniprogram/src/lib/family.ts');
const localPublication=path.join(root,'miniprogram/src/lib/family-publication.json');
const parentPublication=path.resolve(root,'../one-day-lab-cms-review-queue/miniprogram/src/lib/family-publication.json');
const publicationPath=fs.existsSync(localPublication)?localPublication:parentPublication;
assert.ok(fs.existsSync(publicationPath),'actual parent static publication is required; do not invent a runtime/content fixture');
const digest=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const dependencies=[facade,family,publicationPath].map(file=>({file,sha256:digest(file)}));
const publication=JSON.parse(fs.readFileSync(publicationPath,'utf8'));
const out=path.join(folder,'real-bundle'),mainFile=path.join(out,'lib/family-runtime.js');
const main=await build({entryPoints:[facade],outfile:mainFile,bundle:true,write:false,format:'cjs',platform:'browser',target:'es2018',metafile:true,define:{__FAMILY_REVIEWED__:'false'},plugins:[{name:'actual-readonly-static-publication',setup(b){b.onResolve({filter:/family-publication\.json$/},args=>{
 const expected=path.resolve(path.dirname(args.importer),args.path);assert.equal(expected,localPublication);return {path:publicationPath};
});}}]});
fs.mkdirSync(path.dirname(mainFile),{recursive:true});fs.writeFileSync(mainFile,main.outputFiles[0].contents);
const pageSource=path.join(root,'miniprogram/src/subpackages/water-share/play/play.ts');
const sub=await bundleMiniProgram({entryPoints:[pageSource],outbase:path.dirname(path.dirname(pageSource)),outdir:path.join(out,'subpackages/water-share'),define:{__FAMILY_REVIEWED__:'false'},bridge:{source:facade,target:mainFile,mainLib:path.join(root,'miniprogram/src/lib'),mainOutputs:new Set([mainFile])}});
for(const file of sub.files){fs.mkdirSync(path.dirname(file.path),{recursive:true});fs.writeFileSync(file.path,file.contents);}
for(const d of dependencies)assert.equal(digest(d.file),d.sha256,'dependency changed during real bundle generation');
const pageFile=sub.files.find(f=>f.path.endsWith('/play/play.js'));assert.ok(pageFile);
assert.equal(Object.keys(main.metafile.inputs).filter(n=>n.endsWith('/lib/family.ts')).length,1);
assert.equal(Object.keys(sub.metafile.inputs).some(n=>n.startsWith('miniprogram/src/lib/')),false);
const report={scope:'actual-shared-facade-and-bridged-normal-subpackage-in-VM-with-synthetic-Map',sharedAPIMocked:false,native:false,dependencies,staticPublicationSource:publicationPath,staticPublicationNote:publicationPath===localPublication?'local generated publication':'read-only actual parent generated static publication; no local shared file was generated/copied',mainInputs:Object.keys(main.metafile.inputs),subpackageInputs:Object.keys(sub.metafile.inputs),mainFile,pageFile:pageFile.path};
fs.writeFileSync(path.join(folder,'real-bundle.json'),JSON.stringify(report,null,2)+'\n');
const KEY='family-play:v1',copy=x=>structuredClone(x),observations=[];
function harness({read=false,write=false,restUntil=0,missing=false}={}){
 let now=1000,definition,reads=0,writes=0,facadeRequires=0,id=0;
 const storage=new Map([[KEY,{ready:true,playReady:true,role:'parent',age:'preschool',large:true,limit:10,favorites:[publication.catalog.units[0].id],stories:{synthetic:{step:2}},budget:{used:0,active:null,restUntil}}]]);
 if(missing)storage.clear();
 const faults={read,write,failReadAt:0},toasts=[],navigation=[],timers=new Map(),intervals=new Map();
 const wx={env:{USER_DATA_PATH:'/synthetic-only'},getFileSystemManager:()=>({accessSync(){throw Error('Synthetic missing file');}}),
  getStorageSync(k){if(k===KEY){reads++;if(faults.read||reads===faults.failReadAt)throw Error('Synthetic read failure');}return copy(storage.get(k));},
  setStorageSync(k,v){writes++;if(faults.write)throw Error('Synthetic write failure');storage.set(k,copy(v));},removeStorageSync:k=>storage.delete(k),showToast:o=>toasts.push(o),
  getWindowInfo:()=>({windowWidth:375,windowHeight:603,screenHeight:667,screenTop:64,statusBarHeight:20,safeArea:{bottom:667}}),pageScrollTo(){},reLaunch:o=>navigation.push(o),
  createSelectorQuery(){let cb;const q={selectAll(){return q;},boundingClientRect(f){cb=f;return q;},exec(){cb([0,1,2].map(i=>({left:12+i*117,top:150,width:109,height:144})));return q;}};return q;},
  request(){throw Error('No network');},downloadFile(){throw Error('No network');},uploadFile(){throw Error('No network');},connectSocket(){throw Error('No network');}};
 class Clock extends Date{static now(){return now;}}
 const mainModule={exports:{}},context=vm.createContext({wx,Date:Clock,console,Page:p=>{definition=p;},setInterval(f){const n=++id;intervals.set(n,f);return n;},clearInterval:n=>intervals.delete(n),setTimeout(f,ms){const n=++id;timers.set(n,{f,at:now+ms});return n;},clearTimeout:n=>timers.delete(n)});
 context.module=mainModule;context.exports=mainModule.exports;vm.runInContext(main.outputFiles[0].text,context,{filename:mainFile});const api=mainModule.exports;
 assert.equal(typeof api.readFamilySnapshot,'function');assert.equal(typeof api.readStateChecked,'function');
 const pageModule={exports:{}};context.module=pageModule;context.exports=pageModule.exports;context.require=specifier=>{assert.equal(path.resolve(path.dirname(pageFile.path),specifier),mainFile);facadeRequires++;return api;};
 vm.runInContext(pageFile.contents,context,{filename:pageFile.path});assert.equal(facadeRequires,1);
 const p={...definition,data:copy(definition.data)};p.setData=(patch,done)=>{Object.assign(p.data,copy(patch));done?.();};p.onLoad();p.onShow();
 const event=data=>({currentTarget:{dataset:{token:p.data.token,...data}}});
 const action=a=>p.action(event({action:a}));
 const move=a=>{p.choose(event({id:a[0]}));p.choose(event({id:a[2]}));assert.ok(p._preview,a+' preview');action('confirm');};
 const switchTo=id=>{if(id==='L6b'&&p._current!=='L6a'&&p._current!=='L6b')switchTo('L6a');action('tools');p.chooseLevel(event({id}));action('switch');};
 return {p,api,storage,faults,toasts,navigation,reads:()=>reads,writes:()=>writes,event,action,move,switchTo,now:n=>{now=n;},enter:()=>p.prepare(event()),retry:()=>p.retryRead(event()),formal:()=>copy(p._games)};
}

test('real Map: cold read failure with writes available preserves stored preference/story/rest, refuses new preparation and retries to real rest',()=>{
 const empty=harness({missing:true});assert.equal(empty.p.data.view,'prepare');assert.equal(Object.keys(empty.p._games).length,0);empty.enter();assert.equal(empty.p.data.view,'play');
 const h=harness({read:true,restUntil:61000}),raw=copy(h.storage.get(KEY));assert.equal(h.p.data.view,'unavailable');assert.equal(h.writes(),0);assert.equal(h.api.prepareWaterShare(h.api.familyClearEpoch()),false);assert.equal(h.api.waterSharePrepared(),false);assert.equal(h.api.childBudget(false),null);assert.deepEqual(h.storage.get(KEY),raw);h.now(14000);h.p.tick();assert.equal(h.writes(),0);h.faults.read=false;h.retry();assert.equal(h.p.data.view,'rest');assert.equal(h.p.data.restSeconds,47);assert.equal(h.storage.get(KEY).budget.restUntil,61000);assert.equal(h.storage.get(KEY).large,true);assert.deepEqual(h.storage.get(KEY).stories,raw.stories);observations.push({id:'cold-read-real-rest',zeroFailureWrites:true,trueMissingRequiresExplicitPrepare:true,restUntil:61000,restSeconds:47});
});
test('real Map: hot failure settles to detection once, excludes unknown interval and preserves formal delivery/history and records',()=>{
 const h=harness();h.enter();h.move('S>A');h.switchTo('L6b');h.move('A>B');h.move('A>P');h.p.choose(h.event({id:'S'}));h.p.choose(h.event({id:'A'}));assert.ok(h.p._preview);const formal=h.formal(),stored=copy(h.storage.get(KEY)),writes=h.writes();assert.equal(h.p.game().deliveries.length,1);h.now(4000);h.faults.read=true;h.p.tick();assert.equal(h.p.data.view,'unavailable');assert.equal(h.writes(),writes);assert.deepEqual(h.storage.get(KEY),stored);assert.deepEqual(h.formal(),formal);h.now(14000);h.p.tick();assert.equal(h.writes(),writes);h.faults.read=false;h.retry();assert.equal(h.p.data.view,'play');assert.equal(h.storage.get(KEY).budget.used,3000);assert.equal(h.storage.get(KEY).budget.active,14000);assert.deepEqual(h.formal(),formal);h.now(16000);h.p.onHide();assert.equal(h.storage.get(KEY).budget.used,5000);assert.equal(h.storage.get(KEY).budget.active,null);h.p.onUnload();assert.equal(h.storage.get(KEY).budget.used,5000);assert.equal(h.storage.get(KEY).large,true);assert.deepEqual(h.storage.get(KEY).stories,stored.stories);assert.deepEqual(h.storage.get(KEY).favorites,stored.favorites);observations.push({id:'hot-timeline',failureAt:4000,recoveryAt:14000,settleAt:16000,used:5000,noDoubleSettle:true,deliveryCheckpointPreserved:true,multipleFormalLevelsPreserved:true});
});
test('real Map: combined failures, read-only recovery and full recovery preserve latest non-budget fields without replaying the unavailable gap',()=>{
 const h=harness();h.enter();const formal=h.formal();h.faults.write=true;h.now(2000);h.p.tick();assert.equal(h.p.data.storageUnsaved,true);h.now(4000);h.faults.read=true;h.p.tick();assert.equal(h.p.data.view,'unavailable');const stored=copy(h.storage.get(KEY));h.storage.set(KEY,{...stored,large:false,stories:{...stored.stories,laterSynthetic:{step:9}}});h.now(14000);h.faults.read=false;h.retry();assert.equal(h.p.data.view,'play');assert.equal(h.p.data.storageUnsaved,true);assert.equal(h.p.data.large,false);assert.deepEqual(h.formal(),formal);h.faults.write=false;h.now(16000);h.p.tick();h.p.onHide();assert.equal(h.storage.get(KEY).budget.used,5000);assert.equal(h.storage.get(KEY).large,false);assert.deepEqual(h.storage.get(KEY).stories.laterSynthetic,{step:9});assert.deepEqual(h.formal(),formal);observations.push({id:'read-write-recovery',used:5000,newerPreferenceRetained:true,newerStoryRetained:true});
});
test('real Map: next complete read failure after a successful input snapshot cannot borrow authority or write defaults',()=>{
 const h=harness();h.enter();const formal=h.formal();h.faults.failReadAt=h.reads()+2;h.p.choose(h.event({id:'S'}));assert.equal(h.p.data.view,'unavailable');assert.equal(h.p._selected,'');assert.equal(h.p._preview,null);assert.deepEqual(h.formal(),formal);assert.equal(h.storage.get(KEY).large,true);assert.deepEqual(h.storage.get(KEY).stories.synthetic,{step:2});observations.push({id:'nth-read',view:'unavailable',formalRetained:true});
});
test('real Map: invalid data and dirty-budget conflict stay unavailable without a default overwrite or lost formal state',()=>{
 const bad=harness();bad.enter();const before=bad.formal(),raw=copy(bad.storage.get(KEY)),writes=bad.writes();bad.storage.set(KEY,0);bad.p.tick();assert.equal(bad.p.data.view,'unavailable');assert.equal(bad.writes(),writes);assert.equal(bad.storage.get(KEY),0);assert.deepEqual(bad.formal(),before);
 const h=harness();h.enter();const formal=h.formal();h.now(4000);h.faults.read=true;h.p.tick();const changed={...h.storage.get(KEY),budget:{...h.storage.get(KEY).budget,used:42}};h.storage.set(KEY,changed);const count=h.writes();h.faults.read=false;h.retry();assert.equal(h.p.data.view,'unavailable');assert.match(h.p.data.readIssue,/计时/);assert.equal(h.writes(),count);assert.deepEqual(h.storage.get(KEY),changed);assert.deepEqual(h.formal(),formal);observations.push({id:'invalid-and-conflict',invalidZeroRetained:true,conflictZeroWrites:true});
});
test('real Map: failed helper retains old preparation; nullable exit settle and failed navigation keep both recovery paths visible',()=>{
 const h=harness();h.enter();h.move('S>A');const formal=h.formal();h.faults.read=true;assert.equal(h.api.prepareWaterShare(h.api.familyClearEpoch()),false);assert.equal(h.api.waterSharePrepared(),true);h.p.tick();assert.equal(h.p.data.view,'unavailable');h.p.home();h.navigation.at(-1).fail();assert.equal(h.p._leaving,false);assert.equal(h.p.data.view,'unavailable');assert.match(h.p.data.exitNotice,/未退出/);assert.match(h.p.data.readIssue,/无法读取/);assert.deepEqual(h.formal(),formal);assert.equal(h.api.childBudget(false),null);observations.push({id:'prepared-and-exit',oldPreparedRetained:true,formalRetained:true,unknownAndNavigationFailureVisible:true});
});
process.on('exit',()=>{fs.writeFileSync(path.join(folder,'real-map-observations.json'),JSON.stringify({scope:report.scope,expectedCases:6,completedCases:observations.length,observations},null,2)+'\n');});
