import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { createPacking, packingStep, packingValid, packingLegal, packingSweep, packingComplete, PACKING_LEVELS, type PackingLayout, type PackingState, type PackingId, type PackingPosition, type PackingMission } from '../packages/family/packing-box.ts';
import { drawPacking } from '../miniprogram/src/subpackages/packing-box/play/scene.ts';
const fixture = JSON.parse(fs.readFileSync(new URL('./family-packing-box-certificates.json', import.meta.url), 'utf8'));
const sorted = (v: unknown): unknown => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a],[b]) => a.localeCompare(b, 'en')).map(([k,v]) => [k,sorted(v)])) : v;
const hash = (s: PackingState) => { const { level: _, ...rest } = s; return createHash('sha256').update(JSON.stringify(sorted(rest))).digest('hex'); };
// Rectangular interval oracle and first-empty-cell tiling enumeration share no product geometry.
const sizes: Record<string, [number,number]> = { mat:[2,2],tube:[1,3],box:[1,2],book:[1,1],cup:[1,1],ball:[1,1],gap:[1,1] };
function rect(id: string,p: PackingPosition) { const [a,b]=sizes[id], [w,h]=p[2]?[b,a]:[a,b];return [p[0],p[1],p[0]+w,p[1]+h]; }
function hit(a:number[],b:number[]) { return Math.max(a[0],b[0])<Math.min(a[2],b[2])&&Math.max(a[1],b[1])<Math.min(a[3],b[3]); }
function block(layout: PackingLayout,k:PackingId) {
 const a=rect(k,layout[k]!);return Object.entries(layout).filter(([j,p])=>{if(j===k||!p)return false;const b=rect(j,p);return Math.max(a[0],b[0])<Math.min(a[2],b[2])&&b[1]>=a[3];}).map(([j,p])=>({id:j,d:rect(j,p!)[1]-a[3]}));
}
function enumerate(level:number) {
 const L=PACKING_LEVELS[level-1], [W,H]=L.board, ids:string[]=[...L.pieces], result:PackingLayout[]=[];
 if(ids.reduce((n,k)=>n+sizes[k][0]*sizes[k][1],0)<W*H)ids.push('gap');
 function fill(layout:Record<string,PackingPosition>,rs:number[][],left:string[]) {
  let free:number[]|undefined;
  for(let y=0;y<H&&!free;y++)for(let x=0;x<W;x++)if(!rs.some(([a,b,c,d])=>a<=x&&x<c&&b<=y&&y<d)){free=[x,y];break;}
  if(!free){assert.equal(left.length,0);const {gap:_,...actual}=layout;result.push(actual);return;}
  for(const k of left)for(let r=0;r<(sizes[k][0]===sizes[k][1]?1:2);r++){
   const p:PackingPosition=[free[0],free[1],r as 0|1],a=rect(k,p);
   if(a[2]<=W&&a[3]<=H&&!rs.some(b=>hit(a,b)))fill({...layout,[k]:p},[...rs,a],left.filter(j=>j!==k));
  }
 }
 fill({},[],ids);return result;
}
function oraclePossible(layout:PackingLayout,m:PackingMission,removed:PackingId[]=[]) :boolean {
 if((m==='matOnly'&&removed.length===1)||(m==='bookCup'&&removed.length===6))return true;
 for(const [raw,p] of Object.entries(layout)) {
  const k=raw as PackingId;if(!p||(m==='matOnly'&&k!=='mat')||(m==='bookCup'&&removed.length<2&&k!=='book'&&k!=='cup')||block(layout,k).length)continue;
  if(oraclePossible({...layout,[k]:null},m,[...removed,k]))return true;
 }return false;
}
function productPossible(s:PackingState):boolean {
 if(s.trial?.done)return true;
 for(const k of PACKING_LEVELS[s.level-1].pieces){const next=packingStep(s,{op:'take',id:k});if((next.result==='taken'||next.result==='passed')&&productPossible(next.state))return true;}
 return false;
}
test('独立已批16条334步研究证书逐步对应真实产品规则，输入不可变',()=>{
 let steps=0;
 for(const c of fixture.certificates){let s=createPacking(c.level);assert.equal(hash(s),c.initialHash,c.name);
  for(const expected of c.steps){const before=structuredClone(s),r=packingStep(s,expected.action);assert.deepEqual(s,before);assert.equal(r.result,expected.result,c.name);s=r.state;assert.ok(packingValid(s));assert.equal(hash(s),expected.afterHash,c.name);steps++;}
 }assert.equal(steps,334);
});
test('独立区间oracle枚举4/96/552布局，3312扫掠与140/276/68完整策略集合',()=>{
 const layouts=enumerate(3);assert.equal(enumerate(1).length,4);assert.equal(enumerate(2).length,96);assert.equal(layouts.length,552);
 let first=0,mat=0,both=0,sweeps=0;
 for(const layout of layouts){const s={...createPacking(3),layout};assert.ok(packingValid(s));
  for(const k of PACKING_LEVELS[2].pieces){const expected=block(layout,k),actual=packingSweep(s,k),distance=expected.length?Math.min(...expected.map(x=>x.d)):null;
   assert.deepEqual(actual,{blockers:expected.map(x=>x.id).sort(),nearest:expected.filter(x=>x.d===distance).map(x=>x.id).sort(),distance});sweeps++;}
  const p4=packingStep({...s,level:4},{op:'start',mission:'bookCup'}).state,p5=packingStep({...s,level:5},{op:'start',mission:'matOnly'}).state;
  const a=oraclePossible(layout,'bookCup'),b=oraclePossible(layout,'matOnly');assert.equal(productPossible(p4),a);assert.equal(productPossible(p5),b);
  if(a)first++;if(b)mat++;if(a&&b)both++;
 }assert.deepEqual([first,mat,both,sweeps],[140,276,68,3312]);
});
test('坏输入、重复事件与损坏状态拒绝，稀疏间隔阻挡及正方形朝向边界',()=>{
 const s=createPacking(1);
 for(const a of [null,{}, {op:'preview',id:'__proto__',at:[0,0,0]},{op:'preview',id:'book',at:[0,0,1]},{op:'preview',id:'book',at:[NaN,0,0]}, {op:'preview',id:'book',at:[.5,0,0]},{op:'preview',id:'mat',at:[0,0,2]}, {op:'stow',id:'ghost'},{op:'take',id:'book'}])assert.equal(packingStep(s,a).state,s);
 for(const bad of [{...s,layout:{...s.layout,ghost:null}},{...s,layout:{...s.layout,mat:[0,0,0],book:[0,0,0]}},{...s,passes:{pack:-1}},{...s,history:[{}]},{...s,revision:Infinity}]){
  assert.equal(packingValid(bad),false);assert.equal(packingStep(bad as PackingState,{op:'checkPack'}).result,'invalid-state');
 }
 const sparse={...createPacking(3),layout:{mat:null,tube:null,box:null,book:[0,0,0],cup:[1,1,0],ball:[0,2,0]} as PackingLayout};
 assert.ok(packingLegal(PACKING_LEVELS[2],sparse.layout));assert.deepEqual(packingSweep(sparse,'book'),{blockers:['ball'],nearest:['ball'],distance:1});
 let p=packingStep(s,{op:'preview',id:'mat',at:[0,0,0]}).state;p=packingStep(p,{op:'commit'}).state;const rev=p.revision;
 p=packingStep(p,{op:'commit'}).state;assert.equal(p.revision,rev);assert.equal(packingComplete(p),false);
});
test('画布实际CSS坐标绘制中文18/22，失败由Page处理；绘制不改变规则',()=>{
 for(const width of [296,351,384])for(const large of [false,true]){
  const fonts:string[]=[],ctx=new Proxy({},{set(_t,k,v){if(k==='font')fonts.push(String(v));return true;},get:()=>()=>{}}) as CanvasRenderingContext2D;
  const s=createPacking(6),before=structuredClone(s);drawPacking(ctx,s,{width,large,selected:'mat'});assert.deepEqual(s,before);assert.equal(fonts.length,6);assert.ok(fonts.every(f=>f===`${large?22:18}px sans-serif`));
 }
});
