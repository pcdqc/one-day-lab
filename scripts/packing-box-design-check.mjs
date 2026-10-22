import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { loadFamily } from './family-content.mjs';
import { bundleMiniProgram } from './mini-bundle.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const page='miniprogram/src/subpackages/packing-box/play/play';
export async function checkPackingDesign({revision='r1'}={}){
 assert.match(revision,/^r[1-9][0-9]*$/);
 const read=p=>fs.readFileSync(path.join(root,p),'utf8'),wxml=read(page+'.wxml'),css=read(page+'.wxss'),source=read(page+'.ts');
 for(const e of wxml.matchAll(/{{([\s\S]*?)}}/g))assert.doesNotMatch(e[1],/&(?:amp|lt|gt|quot);/,'WCC must receive actual expressions');
 for(const node of wxml.matchAll(/<[\w-]+(?:[^>"']|"[^"]*"|'[^']*')*>/g))assert.ok(!(node[0].includes('wx:else')&&node[0].includes('wx:for')),'no else/for on one node');
 assert.match(css,/font:18px/);assert.match(css,/\.pb-large\{font-size:22px/);assert.match(css,/min-height:48px/);assert.match(css,/min-width:48px/);
 assert.match(css,/align-items:center;justify-content:center/);assert.match(css,/\.pb-scroll\{flex:1;min-height:0;height:0\}/);
 assert.match(wxml,/scroll-y="{{true}}"/);assert.match(wxml,/盖已合上 · 透明剖面/);assert.match(wxml,/正面箱口/);
 assert.doesNotMatch(source,/setStorage|removeStorage|downloadFile|uploadFile|connectSocket|wx\.request|from ['"].*lib\/family\.ts/);
 const publication=path.join(root,'miniprogram/src/lib/family-publication.json'),body=JSON.stringify(loadFamily());
 const options={strict:true,noEmit:true,target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext,moduleResolution:ts.ModuleResolutionKind.Bundler,allowImportingTsExtensions:true,resolveJsonModule:true,skipLibCheck:true,types:['node','wechat-miniprogram']};
 const host=ts.createCompilerHost(options),oldExists=host.fileExists,oldRead=host.readFile,oldSource=host.getSourceFile;
 // Exact canonical generation projection, without writing parent-owned lib JSON.
 host.fileExists=p=>path.resolve(p)===publication||oldExists(p);
 host.readFile=p=>path.resolve(p)===publication?body:oldRead(p);
 host.getSourceFile=(p,version,onError,create)=>path.resolve(p)===publication?ts.createSourceFile(p,body,version,true,ts.ScriptKind.JSON):oldSource(p,version,onError,create);
 const roots=['packages/family/packing-box.ts',page+'.ts','miniprogram/src/subpackages/packing-box/play/scene.ts'].map(p=>path.join(root,p));
 const program=ts.createProgram(roots,options,host),diagnostics=ts.getPreEmitDiagnostics(program);
 assert.equal(diagnostics.length,0,ts.formatDiagnosticsWithColorAndContext(diagnostics,{getCanonicalFileName:p=>p,getCurrentDirectory:()=>root,getNewLine:()=> '\n'}));
 const output=path.join(root,'artifacts/packing-box-20261023',revision==='r1'?'engineering':'engineering-'+revision,'owned-build');
 const facade=path.join(root,'miniprogram/src/lib/family-runtime.ts'),facadeOut=path.join(output,'lib/family-runtime.js');
 const sub=await bundleMiniProgram({entryPoints:[path.join(root,page+'.ts')],outbase:path.join(root,'miniprogram/src/subpackages/packing-box'),outdir:path.join(output,'subpackages/packing-box'),define:{},bridge:{source:facade,target:facadeOut,mainLib:path.join(root,'miniprogram/src/lib'),mainOutputs:new Set([facadeOut])}});
 // This isolates the owned closure. Actual main facade integration is exercised in Page tests;
 // the complete app route/cumulative package budget remains a parent integration check.
 const bytes=sub.files.reduce((n,f)=>n+Buffer.byteLength(f.contents),0)+['.json','.wxml','.wxss'].reduce((n,e)=>n+Buffer.byteLength(read(page+e)),0);
 assert.ok(bytes<=96*1024,`${bytes} exceeds owned-subpackage experiment budget`);
 for(const f of sub.files){fs.mkdirSync(path.dirname(f.path),{recursive:true});fs.writeFileSync(f.path,f.contents);}
 for(const e of ['.json','.wxml','.wxss']){const dest=path.join(output,'subpackages/packing-box/play/play'+e);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,read(page+e));}
 const viewports=[320,375,430].map(width=>({width,boardWidth:Math.min(width-24,384),fourColumnCell:Math.min(width-24,384)/4}));
 assert.ok(viewports.every(v=>v.fourColumnCell>=48));
 return {typecheck:'owned rules/Page/scene and actual imported shared dependency graph; exact canonical publication projected in memory',typeDiagnostics:0,ownedSubpackageBytes:bytes,mainRuntimeDuplicated:false,viewports,nativeLayout:'not measured; requires parent UI evidence',fullAppBuild:'not run: shared generated files and routes remain parent-owned'};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(await checkPackingDesign({revision:process.argv.find(a=>a.startsWith('--revision='))?.slice(11)||'r1'}),null,2));
