import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {build,transform} from 'esbuild';
import {bundleMiniProgram} from '../scripts/mini-bundle.mjs';
export async function buildRealWaterHarness(label){
 const root=process.cwd(),folder=path.join(root,'artifacts/water-share-20261023/implementation-04');fs.mkdirSync(folder,{recursive:true});
 const src=path.join(root,'miniprogram/src'),facade=path.join(src,'lib/family-runtime.ts'),family=path.join(src,'lib/family.ts');
 const localPublication=path.join(src,'lib/family-publication.json'),parentPublication=path.resolve(root,'../one-day-lab-cms-review-queue/miniprogram/src/lib/family-publication.json');
 const publicationPath=fs.existsSync(localPublication)?localPublication:parentPublication;assert.ok(fs.existsSync(publicationPath));
 const digest=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
 const dependencies=[facade,family,publicationPath].map(file=>({file,sha256:digest(file)}));const publication=JSON.parse(fs.readFileSync(publicationPath,'utf8'));
 const out=path.join(folder,'real-bundle-'+label),mainFile=path.join(out,'lib/family-runtime.js'),ownerFile=path.join(out,'lib/family.js');
 // Same ESM splitting -> packaged static CJS conversion as the real main builder.
 // Both actual entries must resolve to the same shared implementation instance.
 const main=await build({entryPoints:[facade,family],outbase:src,outdir:out,bundle:true,splitting:true,write:false,format:'esm',chunkNames:'shared/[name]-[hash]',platform:'browser',target:'es2018',charset:'utf8',metafile:true,define:{__FAMILY_REVIEWED__:'false'},plugins:[{name:'actual-readonly-static-publication',setup(b){b.onResolve({filter:/family-publication\.json$/},args=>{assert.equal(path.resolve(path.dirname(args.importer),args.path),localPublication);return {path:publicationPath};});}}]});
 const outputs=new Map();
 for(const f of main.outputFiles){const result=await transform(f.text,{format:'cjs',target:'es2018',charset:'utf8'});outputs.set(path.resolve(f.path),result.code);}
 const pageSource=path.join(src,'subpackages/water-share/play/play.ts');
 const sub=await bundleMiniProgram({entryPoints:[pageSource],outbase:path.dirname(path.dirname(pageSource)),outdir:path.join(out,'subpackages/water-share'),define:{__FAMILY_REVIEWED__:'false'},bridge:{source:facade,target:mainFile,mainLib:path.join(src,'lib'),mainOutputs:new Set(outputs.keys())}});
 for(const f of sub.files)outputs.set(path.resolve(f.path),f.contents);
 for(const [name,text]of outputs){fs.mkdirSync(path.dirname(name),{recursive:true});fs.writeFileSync(name,text);}
 for(const d of dependencies)assert.equal(digest(d.file),d.sha256,'Shared dependency changed during actual bundle generation');
 assert.equal(Object.keys(main.metafile.inputs).filter(n=>n.endsWith('/lib/family.ts')).length,1);
 assert.equal(Object.keys(sub.metafile.inputs).some(n=>n.startsWith('miniprogram/src/lib/')),false);
 const pageFile=sub.files.find(f=>f.path.endsWith('/play/play.js')).path;
 const report={scope:'actual-split-main-facade-and-owner-plus-bridged-normal-subpackage; synthetic Map/clock/view only',sharedAPIMocked:false,native:false,dependencies,staticPublicationSource:publicationPath,mainInputs:Object.keys(main.metafile.inputs),subpackageInputs:Object.keys(sub.metafile.inputs),mainFile,ownerFile,pageFile,outputs:[...outputs.keys()]};
 fs.writeFileSync(path.join(folder,'real-bundle-'+label+'.json'),JSON.stringify(report,null,2)+'\n');
 const KEY='family-play:v1',copy=x=>structuredClone(x);
 function harness({read=false,write=false,restUntil=0,missing=false}={}){
  let now=1000,definition,reads=0,writes=0,id=0;const storage=new Map([[KEY,{ready:true,playReady:true,role:'parent',age:'preschool',large:true,limit:10,favorites:[publication.catalog.units[0].id],stories:{synthetic:{step:2}},budget:{used:0,active:null,restUntil}}]]);if(missing)storage.clear();
  const faults={read,write,failReadAt:0,delayView:false,delayQuery:false},navigation=[],toasts=[],timers=new Map(),intervals=new Map(),callbacks=[],queries=[],cache=new Map();
  const wx={env:{USER_DATA_PATH:'/synthetic-only'},getFileSystemManager:()=>({accessSync(){throw Error('Synthetic missing');},unlinkSync(){throw Error('No actual files');}}),getStorageSync(k){if(k===KEY){reads++;if(faults.read||reads===faults.failReadAt)throw Error('Synthetic read');}return copy(storage.get(k));},setStorageSync(k,v){writes++;if(faults.write)throw Error('Synthetic write');storage.set(k,copy(v));},removeStorageSync:k=>storage.delete(k),showToast:o=>toasts.push(o),pageScrollTo(){},reLaunch:o=>navigation.push(o),getWindowInfo:()=>({windowWidth:375,windowHeight:603,screenHeight:667,screenTop:64,statusBarHeight:20,safeArea:{bottom:667}}),createSelectorQuery(){let cb;const q={selectAll(){return q;},boundingClientRect(f){cb=f;return q;},exec(){const deliver=()=>cb([0,1,2].map(i=>({left:12+i*117,top:150,width:109,height:144})));if(faults.delayQuery)queries.push(deliver);else deliver();return q;}};return q;},request(){throw Error('No network');},downloadFile(){throw Error('No network');},uploadFile(){throw Error('No network');},connectSocket(){throw Error('No network');}};
  class Clock extends Date{static now(){return now;}}
  const context=vm.createContext({wx,Date:Clock,console,Page:p=>{definition=p;},setInterval(f){const n=++id;intervals.set(n,f);return n;},clearInterval:n=>intervals.delete(n),setTimeout(f,ms){const n=++id;timers.set(n,{f,at:now+ms});return n;},clearTimeout:n=>timers.delete(n)});
  function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file).exports;assert.ok(outputs.has(file),file);const m={exports:{}};cache.set(file,m);vm.runInContext('(function(module,exports,require){'+outputs.get(file)+'\n})',context,{filename:file})(m,m.exports,specifier=>load(path.resolve(path.dirname(file),specifier)));return m.exports;}
  const api=load(mainFile),owner=load(ownerFile);assert.equal(api.readFamilySnapshot,owner.readFamilySnapshot);assert.equal(api.familyClearEpoch,owner.familyClearEpoch);load(pageFile);
  function newPage(){const q={...definition,data:copy(definition.data)};q.setData=(patch,done)=>{Object.assign(q.data,copy(patch));if(done){if(faults.delayView)callbacks.push(done);else done();}};q.onLoad();q.onShow();return q;}
  const p=newPage();const event=(data={},page=p)=>({currentTarget:{dataset:{token:page.data.token,...data}}});const action=a=>p.action(event({action:a}));
  const move=a=>{p.choose(event({id:a[0]}));p.choose(event({id:a[2]}));assert.ok(p._preview,a+' preview');action('confirm');};
  const switchTo=id=>{if(id==='L6b'&&p._current!=='L6a'&&p._current!=='L6b')switchTo('L6a');action('tools');p.chooseLevel(event({id}));action('switch');};
  const touch=(phase,source,points,changed=points)=>p[phase]({...event({id:source}),touches:points.map(([x,y,identifier=7])=>({clientX:x,clientY:y,identifier})),changedTouches:changed.map(([x,y,identifier=7])=>({clientX:x,clientY:y,identifier}))});
  return {p,api,owner,storage,faults,navigation,toasts,timers,intervals,callbacks,queries,event,action,move,switchTo,touch,newPage,reads:()=>reads,writes:()=>writes,stats:()=>({reads,writes}),budget:()=>copy(storage.get(KEY)?.budget),now:n=>{now=n;},advance:n=>{now+=n;},enter:()=>p.prepare(event()),retry:()=>p.retryRead(event()),formal:()=>copy(p._games),flush(){for(let n=0;callbacks.length||queries.length;n++){assert.ok(n<100);while(callbacks.length)callbacks.shift()();while(queries.length)queries.shift()();}}};
 }
 return {harness,report,folder};
}
