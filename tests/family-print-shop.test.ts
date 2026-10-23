import test from 'node:test';
import assert from 'node:assert/strict';
import { PRINT_RESEARCH as research } from './family-print-shop-fixtures.mjs';
import { createPrint, reducePrint, printPlateMask, printMatch, printComplete, printStock, printVerdict, printActionReason, printDeliveryProgress, printGlyph, printTextMask, PRINT_LEVELS, type PrintState, type PrintAction, type PrintLevel, type Glyph, type Slot } from '../packages/family/print-shop.ts';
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

test('未上墨凸面压边只在原掩码内部；Canvas和替代视图同源，纸页与上墨不带压边',async()=>{
 const {printScene,printRuns,printReliefRuns,printMetrics,drawPrint}=await import('../miniprogram/src/subpackages/print-shop/play/scene.ts');
 const state=createPrint(1),mask=printPlateMask(state),scene=printScene(state,'work'),m=printMetrics(scene,343,158),before=structuredClone(state);
 const edges=printReliefRuns(scene,343,158);assert.ok(edges.length>0);assert.equal(mask.width,9);assert.equal(mask.height,9);
 for(const r of edges)for(const [x,y]of [[r.left+.0001,r.top+.0001],[r.left+r.width-.0001,r.top+r.height-.0001]]){const cell=Math.floor((y-m.y)/m.unit)*mask.width+Math.floor((x-m.x)/m.unit);assert.ok(mask.pixels.includes(cell));}
 const fills:Array<{left:number;top:number;width:number;height:number;color:string}>=[];
 const ctx=new Proxy({fillStyle:''},{get(o,key){if(key==='fillStyle')return o.fillStyle;if(key==='fillRect')return(left:number,top:number,width:number,height:number)=>fills.push({left,top,width,height,color:o.fillStyle});return()=>{};},set(o,key,value){if(key==='fillStyle')o.fillStyle=value;return true;}}) as unknown as CanvasRenderingContext2D;
 drawPrint(ctx,scene,343,158);assert.deepEqual(fills.filter(r=>['#BBA074','#624A2F'].includes(r.color)),edges.map(({key,...r})=>r));assert.deepEqual(state,before);
 const inked=reducePrint(state,{type:'ink'});assert.deepEqual(printRuns(printScene(inked,'work'),343,158).map(({color,...r})=>r),printRuns(scene,343,158).map(({color,...r})=>r));
 for(const s of [inked,...[run(state,cycle),run(inked,cycle)]]){assert.deepEqual(printReliefRuns(printScene(s,'work'),343,158),[]);}
});

test('揭纸实际绘制：有符号左翻、先纸背后印面、左侧展开再移阅读位且关键帧不裁切',async()=>{
 const {printScene,printMetrics,printRevealFrame,drawPrint}=await import('../miniprogram/src/subpackages/print-shop/play/scene.ts');
 for(const level of [1,3,5,6] as const)for(const [width,height]of [[288,112],[343,158],[398,183]]){
  const s=run(level===3||level===6?run(createPrint(level),home):createPrint(level),cycle),scene=printScene(s,'work'),m=printMetrics(scene,width,height),snapshot=structuredClone(s);
  for(const progress of [0,.09,.18,.3,.449,.451,.6,.719,.72,.86,.99,1]){
   const frame=printRevealFrame(scene,width,height,progress);assert.ok(frame.left>=-.0001&&frame.left+frame.width<=width+.0001);assert.ok(frame.top>=0&&frame.top+frame.height<=height+.0001);
   let matrix=[1,0,0,1,0,0],saved:number[][]=[],color='';const fills:Array<{color:string;left:number;right:number;top:number;bottom:number}>=[],scales:number[]=[];
   const ctx={clearRect(){},strokeRect(){},save(){saved.push([...matrix]);},restore(){matrix=saved.pop()!;},translate(x:number,y:number){matrix[4]+=matrix[0]*x;matrix[5]+=matrix[3]*y;},scale(x:number,y:number){scales.push(x);matrix[0]*=x;matrix[3]*=y;},set fillStyle(v:string){color=v;},set strokeStyle(v:string){},set lineWidth(v:number){},fillRect(x:number,y:number,w:number,h:number){const a=matrix[0]*x+matrix[4],b=matrix[0]*(x+w)+matrix[4],t=matrix[3]*y+matrix[5],bottom=matrix[3]*(y+h)+matrix[5];fills.push({color,left:Math.min(a,b),right:Math.max(a,b),top:t,bottom});}} as unknown as CanvasRenderingContext2D;
   drawPrint(ctx,scene,width,height,progress);for(const r of fills){assert.ok(r.left>=-.1&&r.right<=width+.1);assert.ok(r.top>=-.1&&r.bottom<=height+.1);}
   if(progress<.45)assert.ok(fills.some(r=>r.color==='#EDEADB'));else assert.ok(!fills.some(r=>r.color==='#EDEADB'));
   if(progress>.45&&progress<.72){assert.ok(scales[0]<0);assert.ok(frame.left+frame.width<=frame.hingeX+.0001);const ink=fills.filter(r=>r.color==='#173B57');assert.ok(ink.every(r=>r.right<=frame.hingeX+.1));}
  }
  const opened=printRevealFrame(scene,width,height,.72),translated=printRevealFrame(scene,width,height,.86),read=printRevealFrame(scene,width,height,1);assert.ok(opened.left<translated.left);assert.ok(Math.abs(opened.width-translated.width)<.0001);assert.ok(Math.abs(translated.left+translated.width/2-width/2)<.0001);assert.ok(Math.abs(read.left-m.x)<.0001);assert.ok(Math.abs(read.width-m.w)<.0001);assert.deepEqual(s,snapshot);
 }
});

// quality-r6: approved PR-2/3; expected orientation is independent of product mirror helpers.
test('quality-r6 B2四种实际印面诊断、唯一正确像素与旧纸快照',()=>{
 for(const plate of ['left','right'] as const)for(const rotation of [0,1]){
  let s=reducePrint(createPrint(2),{type:'plate',plate});if(rotation)s=reducePrint(s,{type:'turn'});s=run(s,cycle);
  const right=(plate==='left'&&rotation===0)||(plate==='right'&&rotation===1),down=rotation===0;
  assert.match(printVerdict(s),new RegExp(`这张嘴朝${right?'右':'左'}，脚在${down?'下面':'上面'}`));
  assert.equal(printMatch(s)==='bird',right&&down);
  if(!printMatch(s)){assert.match(printVerdict(s),/左右镜像，上下不变；转半圈会改变上下/);assert.doesNotMatch(printVerdict(s),/鸟纹甲|鸟纹乙|换一块版|转回来/);}
  const sheet=structuredClone(s.sheet);s=reducePrint(s,{type:'new'});s=reducePrint(s,{type:'turn'});assert.deepEqual(sheet[0].rotation,rotation);assert.notDeepEqual(s.rotation,sheet[0].rotation);
 }
});
test('quality-r6 B6缺页来自accepted：双顺序、重复、齐套及新纸不改变快照',()=>{
 for(const first of ['home','hill'] as const){
  const second=first==='home'?'hill':'home';let s=createPrint(6);
  for(const [slot,glyph]of [first==='home'?'家':'山','回','鸟','小'].entries())s=reducePrint(s,{type:'place',slot:slot as Slot,glyph:glyph as Glyph});
  s=run(s,[...cycle,{type:'deliver'}]);const saved=structuredClone(s.accepted);
  assert.match(printDeliveryProgress(s),new RegExp(`已交《小鸟回${first==='home'?'家':'山'}》，还差《小鸟回${second==='home'?'家':'山'}》`));
  assert.match(printActionReason(s,{type:'deliver'})!,new RegExp(`还差《小鸟回${second==='home'?'家':'山'}》`));assert.equal(reducePrint(s,{type:'deliver'}),s);
  s=run(s,[{type:'new'},...cycle]);assert.deepEqual(s.accepted,saved);assert.match(printDeliveryProgress(s),/还差/);
  s=run(s,[{type:'new'},{type:'remove',slot:0},{type:'place',slot:0,glyph:second==='home'?'家':'山'},...cycle,{type:'deliver'}]);
  assert.equal(printDeliveryProgress(s),'两页已交齐。');assert.match(printActionReason(s,{type:'deliver'})!,/两页已交齐/);assert.doesNotMatch(printVerdict(s),/还差|还需要另一页/);
  assert.deepEqual(s.accepted[first],saved[first]);assert.equal(printStock(s).length,1);
 }
});
