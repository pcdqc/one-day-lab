// Product checks and isolated packaging. Never reads project/AppID configuration.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { bundleMiniProgram } from './mini-bundle.mjs';
import { createPrint, reducePrint, printMatch, printGlyph, GLYPHS, GLYPH_ASSETS } from '../packages/family/print-shop.ts';
import { PRINT_RESEARCH } from '../tests/family-print-shop-fixtures.mjs';
const root=path.resolve('.'),own='artifacts/print-shop-20261022',source=path.join(root,'miniprogram/src'),output=path.join(root,own,'isolated-bundle');
const cycle=[{type:'ink'},{type:'cover'},{type:'lift'}];
const enumerate=(ids)=>{const result=[];function visit(slots,left){if(slots.length===4){result.push(slots);return;}visit([...slots,null],left);for(const id of left)visit([...slots,id],left.filter(x=>x!==id));}visit([],ids);return result;};
const layouts={};
for(const level of [3,4,6]){let home=0,hill=0,missing=0;const states=enumerate(level===3?GLYPHS.filter(g=>g!=='山'):GLYPHS);for(const slots of states){let s=createPrint(level);if(level===4)for(let slot=0;slot<4;slot++)s=reducePrint(s,{type:'remove',slot});for(const [slot,glyph]of slots.entries())if(glyph)s=reducePrint(s,{type:'place',glyph,slot});for(const a of cycle)s=reducePrint(s,a);const id=printMatch(s);if(id==='home')home++;if(id==='hill')hill++;if(id&&slots.includes(null))missing++;}assert.equal(home,1);assert.equal(hill,level===3?0:1);assert.equal(missing,0);layouts[level]={layouts:states.length,home,hill,incompleteAccepted:missing};}
const glyphChecks=[];
for(const glyph of GLYPHS){const m=printGlyph(glyph,true),expected=new Set(PRINT_RESEARCH.glyphMasks[glyph]);for(let y=0;y<15;y++)for(let x=0;x<15;x++)assert.equal(m.pixels.includes(y*15+x),expected.has(`${14-x},${y}`));const asset=fs.readFileSync(path.join(source,'subpackages/print-shop/assets',`type-${GLYPH_ASSETS[glyph]}.svg`),'utf8');assert.ok(!/<script|<foreignObject|\bon[a-z]+\s*=|(?:href|src)\s*=/i.test(asset));const actual=[...asset.matchAll(/<rect x="(\d+)" y="(\d+)" width="1" height="1"\/>/g)].map(v=>Number(v[2])*15+Number(v[1])).sort((a,b)=>a-b);assert.deepEqual(actual,m.pixels);glyphChecks.push(glyph);}
const define={__EVENTS_ENDPOINT__:'""',__FAMILY_REVIEWED__:'false'};
const main=await bundleMiniProgram({entryPoints:[path.join(source,'lib/family-runtime.ts')],outbase:source,outdir:output,define});
const subRoot=path.join(source,'subpackages/print-shop'),subOutput=path.join(output,'subpackages/print-shop');
const sub=await bundleMiniProgram({entryPoints:[path.join(subRoot,'play/play.ts')],outbase:subRoot,outdir:subOutput,define,bridge:{source:path.join(source,'lib/family-runtime.ts'),target:path.join(output,'lib/family-runtime.js'),mainLib:path.join(source,'lib'),mainOutputs:new Set(main.files.map(f=>f.path))}});
// Fixed, owned manifest: no repository-wide traversal and no config discovery.
const resources=['play/play.wxml','play/play.wxss','play/play.json',...GLYPHS.map(g=>`assets/type-${GLYPH_ASSETS[g]}.svg`)];
for(const f of [...main.files,...sub.files]){fs.mkdirSync(path.dirname(f.path),{recursive:true});fs.writeFileSync(f.path,f.contents);}
for(const rel of resources){const to=path.join(subOutput,rel);fs.mkdirSync(path.dirname(to),{recursive:true});fs.copyFileSync(path.join(subRoot,rel),to);}
const byteFiles=[...sub.files.map(f=>({path:path.relative(subOutput,f.path),bytes:Buffer.byteLength(f.contents)})),...resources.map(rel=>({path:rel,bytes:fs.statSync(path.join(subRoot,rel)).size}))];
const packageBytes=byteFiles.reduce((n,f)=>n+f.bytes,0);assert.ok(packageBytes<=96*1024,`print-shop ${packageBytes} > experimental 96KiB`);
const files=['packages/family/print-shop.ts',...resources.map(p=>'miniprogram/src/subpackages/print-shop/'+p),'miniprogram/src/subpackages/print-shop/play/play.ts','miniprogram/src/subpackages/print-shop/play/scene.ts','tests/family-print-shop.test.ts','tests/family-print-shop-page.test.mjs','tests/family-print-shop-fixtures.mjs','tests/family-print-shop-fixtures.d.mts','scripts/print-shop-design-check.mjs'];
const manifest=files.map(rel=>{const b=fs.readFileSync(path.join(root,rel));return{path:rel,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')};});
const report={revision:'print-shop-implementation-r3-touch-layout',contract:'print-shop-contract-v1',model:'print-shop-design-model-v1-p2-r1',status:'isolated product simulation and package evidence only; native/code review pending',layouts,glyphChecks,subpackage:{bytes:packageBytes,experimentLimit:96*1024,files:byteFiles,runtimeDuplicated:false},main:{isolatedRuntimeBytes:main.files.reduce((n,f)=>n+Buffer.byteLength(f.contents),0),integratedDelta:'pending parent integration; isolated facade is not a main-package delta'},files:manifest,native:'not executed',officialWxmlWxssCompiler:'not executed by this script; official compiler evidence is tracked separately'};
fs.mkdirSync(path.join(root,own),{recursive:true});fs.writeFileSync(path.join(root,own,'implementation-evidence.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({revision:report.revision,layouts,glyphs:glyphChecks.length,subpackageBytes:packageBytes,subpackageLimit:96*1024,status:report.status}));
