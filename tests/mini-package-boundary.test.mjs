import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import vm from 'node:vm';
import {bundleMiniProgram} from '../scripts/mini-bundle.mjs';
test('多嵌套分包入口共享chunk中的主facade也逐输出正确重定位',async()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'mini-facade-'));
 try{
  const source=path.join(temp,'src'),mainLib=path.join(source,'lib'),sub=path.join(source,'sub'),out=path.join(temp,'out');fs.mkdirSync(mainLib,{recursive:true});fs.mkdirSync(path.join(sub,'a/deep'),{recursive:true});fs.mkdirSync(path.join(sub,'b'),{recursive:true});
  const facade=path.join(mainLib,'family-runtime.ts');fs.writeFileSync(facade,'let value=0; export const next=()=>++value;');
  fs.writeFileSync(path.join(sub,'shared.ts'),'import {next} from "../lib/family-runtime.ts";export const read=()=>next();');
  fs.writeFileSync(path.join(sub,'a/deep/one.ts'),'import {read} from "../../shared.ts";export const use=()=>read();');fs.writeFileSync(path.join(sub,'b/two.ts'),'import {read} from "../shared.ts";export const use=()=>read();');
  const main=await bundleMiniProgram({entryPoints:[facade],outbase:source,outdir:out});
  const child=await bundleMiniProgram({entryPoints:[path.join(sub,'a/deep/one.ts'),path.join(sub,'b/two.ts')],outbase:sub,outdir:path.join(out,'sub'),bridge:{source:facade,target:path.join(out,'lib/family-runtime.js'),mainLib,mainOutputs:new Set(main.files.map(f=>f.path))}});
  const files=new Map([...main.files,...child.files].map(f=>[f.path,f.contents])),cache=new Map();function load(p){if(cache.has(p))return cache.get(p).exports;assert.ok(files.has(p));const m={exports:{}};cache.set(p,m);vm.runInNewContext('(function(require,module,exports){'+files.get(p)+'})')((i)=>load(path.resolve(path.dirname(p),i)),m,m.exports);return m.exports;}
  assert.equal(load(path.join(out,'sub/a/deep/one.js')).use(),1);assert.equal(load(path.join(out,'sub/b/two.js')).use(),2);assert.ok(child.files.some(f=>f.path.includes('/shared/')));
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
test('依赖图未列出的import变量、require变量和require别名仍必须拒绝',async()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'mini-dynamic-'));
 try{
  const lib=path.join(temp,'lib');fs.mkdirSync(lib);const facade=path.join(lib,'family-runtime.ts');fs.writeFileSync(facade,'export const x=1;');const out=path.join(temp,'out');const main=await bundleMiniProgram({entryPoints:[facade],outbase:temp,outdir:out});
  const bridge={source:facade,target:path.join(out,'lib/family-runtime.js'),mainLib:lib,mainOutputs:new Set(main.files.map(f=>f.path))};
  for(const body of ['export const load=()=>import(globalThis.target);','export const load=()=>require(globalThis.target);','const alias=require;export const load=()=>alias(globalThis.target);']){
   const entry=path.join(temp,'page.ts');fs.writeFileSync(entry,body);
   for(const b of [undefined,bridge])await assert.rejects(bundleMiniProgram({entryPoints:[entry],outbase:temp,outdir:path.join(out,'sub'),bridge:b}),/Dynamic import|Non-static require/);
  }
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
