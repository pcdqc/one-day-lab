import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {build} from 'esbuild';import {fileURLToPath} from 'node:url';
const key='family-play:v1';
async function harness(){
  const storage=new Map(),faults={write:false,read:false,remove:false},toasts=[];let now=1000;const mod={exports:{}};
  class ClockDate extends Date{static now(){return now;}}
  const wx={env:{USER_DATA_PATH:'/local'},getFileSystemManager:()=>({accessSync(){throw Error('Missing');}}),
    getStorageSync(k){if(faults.read)throw Error('Read');return structuredClone(storage.get(k));},
    setStorageSync(k,v){if(faults.write)throw Error('Full');storage.set(k,structuredClone(v));},
    removeStorageSync(k){if(faults.remove&&k===key)throw Error('Busy');storage.delete(k);},showToast:x=>toasts.push(x.title)};
  const built=await build({entryPoints:[fileURLToPath(new URL('../miniprogram/src/lib/family.ts',import.meta.url))],bundle:true,format:'cjs',platform:'browser',write:false,define:{__FAMILY_REVIEWED__:'false'}});
  vm.runInNewContext(built.outputFiles[0].text,{wx,module:mod,exports:mod.exports,Date:ClockDate});
  return {api:mod.exports,storage,faults,toasts,advance:n=>{now+=n;}};
}
test('本机花园只恢复严格九格和已获得材料，保存使用最新记录且不覆盖偏好',async()=>{
  const {api,storage}=await harness();assert.deepEqual(Array.from(api.readState().gardenLayout),Array(9).fill(null));
  for(const raw of [undefined,null,{},[],Array(8).fill('tree'),Array(10).fill('tree')]){storage.set(key,{gardenLayout:raw});assert.deepEqual(Array.from(api.readState().gardenLayout),Array(9).fill(null));}
  storage.set(key,{stickers:['train','train',{toString(){return 'garden';}},'unknown'],gardenLayout:['train','garden','sprout','tree','sun',0,{},null,'__proto__']});
  // Storage only contains JSON-like values in production; the read normalizer
  // must not coerce object IDs even when an in-memory fixture supplies one.
  const raw=storage.get(key);raw.stickers[2]={};
  assert.deepEqual(Array.from(api.readState().stickers),['train','train']);assert.deepEqual(Array.from(api.readState().gardenLayout),['train',null,'sprout','tree','sun',null,null,null,null]);
  const layout=['sun',null,null,null,'tree',null,null,null,'train'];api.patchState({role:'grandparent',soundEnabled:true,limit:5});const budget={used:345,active:null,restUntil:0};storage.set(key,{...storage.get(key),budget});
  assert.equal(api.saveGarden(layout),true);assert.equal(storage.get(key).role,'grandparent');assert.equal(storage.get(key).soundEnabled,true);assert.deepEqual(storage.get(key).budget,budget);assert.deepEqual(storage.get(key).gardenLayout,layout);
  for(const invalid of [null,[],Array(9).fill('garden'),Array(9).fill({}),Array(9),{length:9}])assert.equal(api.saveGarden(invalid),false);
  assert.deepEqual(storage.get(key).gardenLayout,layout);
});
test('作品保存失败不混入预算兜底，恢复时钟或偏好写入不替作品保存',async()=>{
  const {api,storage,faults,advance}=await harness();api.patchState({ready:true,playReady:true,limit:5});const original=storage.get(key).gardenLayout,layout=['tree',null,null,null,null,null,null,null,null];
  faults.write=true;api.childBudget(true);assert.equal(api.saveGarden(layout),false);advance(120000);api.childBudget(true);assert.deepEqual(storage.get(key).gardenLayout,original);
  faults.write=false;api.patchState({role:'caregiver'});api.childBudget(true);assert.deepEqual(storage.get(key).gardenLayout,original);assert.equal(storage.get(key).budget.used,120000);
  assert.equal(api.saveGarden(layout),true);assert.equal(storage.get(key).role,'caregiver');assert.deepEqual(storage.get(key).gardenLayout,layout);
});
test('预算首次写失败仍累计，成功清除才作废预算和作品',async()=>{
  const {api,storage,faults,advance,toasts}=await harness();api.patchState({ready:true,playReady:true,limit:5});faults.write=true;
  const returned=api.childBudget(true);returned.used=999999;advance(120000);assert.equal(api.childBudget(false).used,120000);api.childBudget(true);assert.equal(toasts.length,1,'连续预算失败只提示一次');
  advance(180001);const rest=api.childBudget(true);assert.equal(rest.used,300000);assert.ok(rest.restUntil>0);
  const epoch=api.familyClearEpoch();faults.remove=true;assert.equal(api.clearFamily(),false);assert.equal(api.familyClearEpoch(),epoch);assert.equal(api.childBudget(false).restUntil,rest.restUntil);
  faults.write=false;api.childBudget(false);assert.equal(storage.get(key).budget.restUntil,rest.restUntil);
  faults.remove=false;assert.equal(api.clearFamily(),true);assert.equal(api.familyClearEpoch(),epoch+1);assert.equal(storage.has(key),false);assert.deepEqual(Array.from(api.readState().gardenLayout),Array(9).fill(null));
  assert.equal(api.childBudget(false).used,0);assert.equal(api.childBudget(false).restUntil,0);
});
test('失败预算续算读取最新限额，恢复保存后不重复计算旧间隔',async()=>{
  const {api,storage,faults,advance}=await harness();api.patchState({limit:5});faults.write=true;api.childBudget(true);advance(120000);api.childBudget(true);
  faults.write=false;api.patchState({limit:10});faults.write=true;advance(180001);const b=api.childBudget(true);assert.equal(b.used,300001);assert.equal(b.restUntil,0);
  faults.write=false;api.childBudget(true);assert.equal(storage.get(key).budget.used,300001);advance(1000);api.childBudget(false);assert.equal(storage.get(key).budget.used,301001);
});

test('冷启动丢弃旧活动时间戳而保已用时；首写失败后仍按当前进程累计',async()=>{
 const h=await harness();h.storage.set(key,{limit:10,budget:{used:120000,active:1,restUntil:0}});h.advance(86400000);h.faults.write=true;const b=h.api.childBudget(true);assert.equal(b.used,120000);assert.equal(b.restUntil,0);h.advance(5000);assert.equal(h.api.childBudget(true).used,125000);h.faults.write=false;assert.equal(h.api.childBudget(false).used,125000);assert.equal(h.storage.get(key).budget.used,125000);assert.equal(h.storage.get(key).budget.active,null);
});
test('冷启动保留真正休息及到期复位，已结算用满也不能绕过',async()=>{
 const h=await harness();h.storage.set(key,{limit:5,budget:{used:300000,active:null,restUntil:61000}});assert.equal(h.api.childBudget(true).restUntil,61000);h.advance(60000);assert.equal(h.api.childBudget(false).restUntil,0);assert.equal(h.api.readState().budget.used,0);const full=await harness();full.storage.set(key,{limit:5,budget:{used:300000,active:null,restUntil:0}});assert.equal(full.api.childBudget(false).restUntil,601000);
});
