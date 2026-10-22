import test from 'node:test';
import assert from 'node:assert/strict';
import { PRINT_RESEARCH as research } from './family-print-shop-fixtures.mjs';
import { createPrint, reducePrint, printPlateMask, printMatch, printComplete, printStock, printGlyph, printTextMask, PRINT_LEVELS, type PrintState, type PrintAction, type PrintLevel, type Glyph, type Slot } from '../packages/family/print-shop.ts';
const points=(pixels:number[],width:number)=>pixels.map(p=>`${p%width},${Math.floor(p/width)}`);
const action=(a:unknown[]):PrintAction|null=>{
 const [type,...args]=a;
 if(type==='cancel')return null;
 if(type==='place')return{type,glyph:args[0] as Glyph,slot:args[1] as Slot};
 if(type==='remove')return{type,slot:args[0] as Slot};
 if(type==='plate')return{type,plate:args[0] as 'left'};
 if(type==='offset')return{type,dx:args[0] as 0,dy:args[1] as 0};
 return{type:type as 'ink'};
};
function brief(s:PrintState){return{phase:s.phase,slots:s.slots,stock:[3,4,6].includes(s.level)?printStock(s):[],plate:s.plate,rotation:s.rotation,offset:s.offset,ink:s.ink,sheetLayers:s.sheet.map(l=>({color:l.color,pixels:l.pixels.length})),match:printMatch(s),accepted:Object.keys(s.accepted)};}
const run=(s:PrintState,actions:PrintAction[])=>actions.reduce(reducePrint,s);
const cycle:PrintAction[]=[{type:'ink'},{type:'cover'},{type:'lift'}];
const home:PrintAction[]=(['家','回','鸟','小'] as Glyph[]).map((glyph,slot)=>({type:'place',glyph,slot:slot as Slot}));
for(const w of research.witnesses)test(`获批合同逐步证书：${w.name}`,()=>{
 let s=createPrint(w.level);assert.deepEqual(brief(s),w.trace[0].initial);
 for(let i=0;i<w.actions.length;i++){const a=action(w.actions[i]);const prev=s;s=a?reducePrint(s,a):s;assert.deepEqual(brief(s),w.trace[i+1].state,`step ${i+1} ${JSON.stringify(w.actions[i])}`);assert.equal(s!==prev,w.trace[i+1].changed);}
 assert.deepEqual(s.sheet.map(l=>({color:l.color,pixels:points(l.pixels,l.width)})),w.finalSheet.map((l:{color:string;pixels:string[]})=>({color:l.color,pixels:l.pixels})));
 for(const [id,layers]of Object.entries(s.accepted))assert.deepEqual(layers!.map(l=>points(l.pixels,l.width)),w.accepted[id].map((l:{pixels:string[]})=>l.pixels));
});
test('五字原创凸面及整版镜像与冻结的几何证据逐格相符',()=>{
 for(const id of ['小','鸟','回','家','山'] as Glyph[]){assert.deepEqual(points(printGlyph(id).pixels,15),research.glyphMasks[id]);const raw=new Set(research.glyphMasks[id]);const face=printGlyph(id,true);for(let y=0;y<15;y++)for(let x=0;x<15;x++)assert.equal(face.pixels.includes(y*15+x),raw.has(`${14-x},${y}`));}
 const plate=printTextMask(['家','回','鸟','小'],true),result:number[]=[];
 // Independent paper-side coordinate lookup: no product mirror helper.
 for(let y=0;y<17;y++)for(let x=0;x<68;x++)if(plate.pixels.includes(y*68+67-x))result.push(y*68+x);
 assert.deepEqual(result,printTextMask(['小','鸟','回','家']).pixels);
 const wrong=printTextMask(['家','回','鸟','小']);assert.notDeepEqual(wrong.pixels,plate.pixels);
});
test('P2：L/R × 两朝向 × 有墨无墨重选保持全部状态与印页',()=>{
 for(const plate of ['left','right'] as const)for(const rotation of [0,1])for(const ink of [false,true]){
  let s=run(createPrint(2),[{type:'plate',plate:'left'},...cycle,{type:'deliver'},{type:'new'},{type:'plate',plate}]);if(rotation)s=reducePrint(s,{type:'turn'});if(ink)s=reducePrint(s,{type:'ink'});
  const snapshot=structuredClone(s),selected=reducePrint(s,{type:'plate',plate});assert.equal(selected,s);assert.deepEqual(selected,snapshot);assert.equal(reducePrint(selected,{type:'plate',plate}),selected);
  const actual=run(selected,[{type:'cover'},{type:'lift'}]),control=run(snapshot,[{type:'cover'},{type:'lift'}]);assert.deepEqual(actual.sheet,control.sheet);assert.deepEqual(actual.accepted,snapshot.accepted);
 }
 let s=run(createPrint(2),[{type:'turn'},{type:'ink'}]);s=reducePrint(s,{type:'plate',plate:'right'});assert.equal(s.rotation,1);assert.equal(s.ink,true);
});
test('九个套准点实际逐像素：仅中心不碰黑框，黑/红先后均可',()=>{
 for(const dx of [-2,0,2] as const)for(const dy of [-2,0,2] as const){const s=run(createPrint(5),[...cycle,{type:'continue'},{type:'plate',plate:'flower'},{type:'offset',dx,dy},...cycle]);assert.equal(printMatch(s),dx===0&&dy===0?'flower':null);if(dx||dy)assert.ok(s.sheet[1].pixels.some(p=>p%11<=2||p%11>=8||Math.floor(p/11)<=2||Math.floor(p/11)>=8));}
});
test('覆纸是原子快照：墨已用，禁止改版，不能撤销已经压印的纸',()=>{
 let s=run(createPrint(6),[...home,{type:'ink'},{type:'cover'}]);assert.equal(s.ink,false);const snapshot=structuredClone(s);
 for(const a of [{type:'place',glyph:'山',slot:0},{type:'remove',slot:0},{type:'ink'},{type:'cover'},{type:'new'},{type:'deliver'}] as PrintAction[])assert.equal(reducePrint(s,a),s);
 assert.deepEqual(s,snapshot);s=reducePrint(s,{type:'lift'});const page=structuredClone(s.sheet);assert.equal(reducePrint(s,{type:'lift'}),s);assert.deepEqual(s.sheet,page);
});
test('已交页深复制，当前试印与已交齐分账；重印重复页不添交付',()=>{
 let s=run(createPrint(6),[...home,...cycle,{type:'deliver'}]);const first=structuredClone(s.accepted.home);assert.notEqual(s.accepted.home,s.sheet);assert.notEqual(s.accepted.home![0].pixels,s.sheet[0].pixels);assert.equal(printComplete(s),false);
 s=run(s,[{type:'new'},...cycle]);assert.equal(printMatch(s),'home');assert.equal(reducePrint(s,{type:'deliver'}),s);s=run(s,[{type:'new'},{type:'remove',slot:0},{type:'place',glyph:'山',slot:0},...cycle,{type:'deliver'}]);assert.deepEqual(s.accepted.home,first);assert.equal(printComplete(s),true);
 s=reducePrint(s,{type:'new'});assert.equal(printMatch(s),null);assert.equal(printComplete(s),true);assert.deepEqual(s.accepted.home,first);
});
test('库存不能复制、覆盖或跨关借用；真正改版清墨，相同定位保留墨',()=>{
 let s=reducePrint(createPrint(3),{type:'place',glyph:'小',slot:0});assert.equal(reducePrint(s,{type:'place',glyph:'小',slot:1}),s);assert.equal(reducePrint(s,{type:'place',glyph:'山',slot:1}),s);assert.equal(reducePrint(s,{type:'place',glyph:'鸟',slot:0}),s);
 s=reducePrint(s,{type:'ink'});assert.equal(reducePrint(s,{type:'remove',slot:0}).ink,false);
 let color=run(createPrint(5),[{type:'plate',plate:'flower'},{type:'ink'}]);assert.equal(reducePrint(color,{type:'offset',dx:2,dy:0}),color);assert.equal(reducePrint(color,{type:'offset',dx:0,dy:0}).ink,false);
 for(const l of PRINT_LEVELS){const state=createPrint(l.id);assert.equal(state.phase,'open');assert.equal(printComplete(state),false);assert.equal(state.sheet.length,0);assert.equal(state.accepted.home,undefined);}
});
test('原生替代视图逐格还原Canvas输入掩码，不使用正字字体替代反字或套偏',async()=>{
 const {printScene,printRuns,printMetrics}=await import('../miniprogram/src/subpackages/print-shop/play/scene.ts');
 for(const [level,width,height]of [[3,288,120],[5,288,187],[6,398,136]] as const){let s=createPrint(level as PrintLevel);if(level===3||level===6)s=run(s,home);else s=run(s,[{type:'plate',plate:'flower'}]);const scene=printScene(s,'work'),runs=printRuns(scene,width,height),m=printMetrics(scene,width,height);const restored=new Set<number>();for(const r of runs){const y=Math.round((r.top-m.y)/m.unit),start=Math.round((r.left-m.x)/m.unit),length=Math.round(r.width/m.unit);for(let x=start;x<start+length;x++)restored.add(y*scene.width+x);}assert.deepEqual([...restored].sort((a,b)=>a-b),printPlateMask(s).pixels);}
});
