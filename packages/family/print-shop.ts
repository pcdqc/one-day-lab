/** Original, finite relief-printing toy. All content remains draft. */
export type PrintLevel = 1 | 2 | 3 | 4 | 5 | 6;
export type Glyph = '小' | '鸟' | '回' | '家' | '山';
export type Plate = 'left' | 'right' | 'text' | 'frame' | 'flower';
export type PrintTarget = 'bird' | 'home' | 'hill' | 'flower';
export type PrintColor = 'black' | 'red';
export type Offset = -2 | 0 | 2;
export type Slot = 0 | 1 | 2 | 3;
export type PrintPhase = 'open' | 'covered' | 'revealed';
export type PrintAction =
  | { type: 'place'; glyph: Glyph; slot: Slot } | { type: 'remove'; slot: Slot }
  | { type: 'plate'; plate: Plate } | { type: 'offset'; dx: Offset; dy: Offset }
  | { type: 'turn' | 'ink' | 'cover' | 'lift' | 'continue' | 'new' | 'deliver' | 'restart' };
export interface PrintLayer {
  color: PrintColor; pixels: number[]; width: number; height: number;
  plate: Plate; rotation: 0 | 1; slots: Array<Glyph | null>; offset: [Offset, Offset]; ink: boolean;
}
export interface PrintState {
  level: PrintLevel; phase: PrintPhase; slots: Array<Glyph | null>; plate: Plate;
  rotation: 0 | 1; offset: [Offset, Offset]; ink: boolean;
  pending: PrintLayer | null; sheet: PrintLayer[];
  accepted: Partial<Record<PrintTarget, PrintLayer[]>>; reference: PrintLayer[];
}
export interface PrintMask { width: number; height: number; pixels: number[] }
export const PRINT_METADATA = {
  status: 'draft', age: '面向8–9岁中文短文读者及共读家庭，适龄尚待真人核实',
  notice: '当代虚构工艺体验，不是真实家庭日程或历史工坊复原；不代表学习效果。',
  boundary: '整面着墨、完美接触和九个定位点是游戏简化，不模拟刀具、晕墨、纸材与干燥。',
  sources: [
    { title: 'V&A · What is print?', url: 'https://www.vam.ac.uk/articles/what-is-print', claim: '凸版凸起处着墨，接触纸留下印迹。' },
    { title: 'Met · The Printed Image in China', url: 'https://www.metmuseum.org/exhibitions/listings/2012/printed-image-in-china', claim: '雕版上墨、覆纸取印；多色图版需要定位。' },
    { title: 'National Gallery Singapore · Is Making a Copy of Art Also Art?', url: 'https://www.nationalgallery.sg/sg/en/learn-about-art/intro-to-art/appreciating-the-art-of-art-forms/is-making-a-copy-of-art-also-art.html', claim: '独立汉字块能够组合与重新组合。' },
  ],
} as const;
export const PRINT_LEVELS: ReadonlyArray<{ id: PrintLevel; title: string; task: string; difference: string; targets: readonly PrintTarget[] }> = [
  { id: 1, title: '第一张鸟纹', task: '给小街印一只鸟。', difference: '先上墨，再看凸面留下什么。', targets: ['bird'] },
  { id: 2, title: '朝向看印页', task: '鸟嘴朝右，脚在下面。', difference: '换版或转半圈，试印看朝向。', targets: ['bird'] },
  { id: 3, title: '四字小印页', task: '印出《小鸟回家》。', difference: '用四个独立字块排版。', targets: ['home'] },
  { id: 4, title: '换一字', task: '这一张改成《小鸟回山》。', difference: '旧样页留着，只换需要的字。', targets: ['hill'] },
  { id: 5, title: '红花套黑框', task: '同一张纸：红花在黑框里，不要印到黑框上。', difference: '换两块图版，把位置套准。', targets: ['flower'] },
  { id: 6, title: '一套字，两张页', task: '用这一套字，交《小鸟回家》《小鸟回山》各一张。', difference: '两种先后都行，已交页要留住。', targets: ['home', 'hill'] },
];
export const GLYPHS: readonly Glyph[] = ['小', '鸟', '回', '家', '山'];
export const GLYPH_ASSETS: Record<Glyph, string> = { 小: 'xiao', 鸟: 'niao', 回: 'hui', 家: 'jia', 山: 'shan' };
type Point = readonly [number, number];
export const PRINT_STROKES: Record<Glyph, ReadonlyArray<ReadonlyArray<Point>>> = {
  小: [[[7,1],[7,12],[5,13]],[[4,5],[3,8],[1,10]],[[10,5],[11,8],[13,10]]],
  鸟: [[[6,0],[4,2]],[[4,2],[11,2],[11,7],[9,7]],[[4,2],[4,9],[12,9],[12,13],[10,14]],[[7,4],[8,5]],[[1,12],[9,12]]],
  回: [[[1,1],[13,1],[13,13],[1,13],[1,1]],[[5,5],[9,5],[9,9],[5,9],[5,5]]],
  家: [[[7,0],[8,1]],[[2,3],[12,3],[12,5]],[[2,3],[2,5]],[[4,6],[10,6]],[[7,6],[5,8],[2,9]],[[6,7],[8,9],[8,13],[6,14]],[[7,9],[4,11],[1,12]],[[8,11],[5,13],[3,14]],[[11,7],[9,9]],[[9,10],[11,12],[13,13]]],
  山: [[[7,1],[7,12]],[[2,5],[2,12],[12,12],[12,5]]],
};
const unique = (pixels: number[]) => [...new Set(pixels)].sort((a,b) => a-b);
function strokeMask(strokes: ReadonlyArray<ReadonlyArray<Point>>): PrintMask {
  const pixels: number[] = [];
  for (const stroke of strokes) for (let i=1;i<stroke.length;i++) {
    let [x,y]=stroke[i-1]; const [tx,ty]=stroke[i];
    const dx=Math.abs(tx-x),dy=-Math.abs(ty-y),sx=x<tx?1:-1,sy=y<ty?1:-1; let err=dx+dy;
    for (;;) { pixels.push(y*15+x); if(x===tx&&y===ty)break; const e=err*2;if(e>=dy){err+=dy;x+=sx;}if(e<=dx){err+=dx;y+=sy;} }
  }
  return { width:15,height:15,pixels:unique(pixels) };
}
export function mirrorPrint(mask: PrintMask): PrintMask {
  return { ...mask, pixels: unique(mask.pixels.map(p=>Math.floor(p/mask.width)*mask.width+mask.width-1-p%mask.width)) };
}
export function printGlyph(glyph: Glyph, face=false): PrintMask {
  const m=strokeMask(PRINT_STROKES[glyph]); return face?mirrorPrint(m):m;
}
export function printTextMask(slots: ReadonlyArray<Glyph | null>, face=false): PrintMask {
  return { width:68,height:17,pixels:unique(slots.flatMap((id,i)=>id?printGlyph(id,face).pixels.map(p=>(Math.floor(p/15)+1)*68+i*17+1+p%15):[])) };
}
const BIRD_ROWS = ['000000000','000001100','000011111','001111100','111101100','001111000','000110000','000101000','001001000'];
export function printBird(): PrintMask { return { width:9,height:9,pixels:BIRD_ROWS.flatMap((r,y)=>[...r].flatMap((c,x)=>c==='1'?[y*9+x]:[])) }; }
export function printFrame(): PrintMask {
  const p:number[]=[];for(let i=2;i<=8;i++)p.push(2*11+i,8*11+i,i*11+2,i*11+8);return{width:11,height:11,pixels:unique(p)};
}
export function printFlower(): PrintMask { return {width:11,height:11,pixels:[38,48,49,50,58,59,60,61,62,70,71,72,82]}; }
export function printPlateMask(s: PrintState): PrintMask {
  if(s.level<=2) { let m=s.plate==='left'?mirrorPrint(printBird()):printBird(); if(s.rotation)m={...m,pixels:unique(m.pixels.map(p=>80-p))};return m; }
  if(s.level===5){const m=s.plate==='frame'?printFrame():printFlower();return s.plate==='frame'?m:{...m,pixels:unique(m.pixels.map(p=>p+s.offset[0]+11*s.offset[1]))};}
  return printTextMask(s.slots,true);
}
const copyLayer=(l:PrintLayer):PrintLayer=>({...l,pixels:[...l.pixels],slots:[...l.slots],offset:[...l.offset]});
export function printStock(s:PrintState):Glyph[]{return GLYPHS.filter(id=>(s.level!==3||id!=='山')&&!s.slots.includes(id));}
function layerFrom(s:PrintState):PrintLayer {
  const m=printPlateMask(s);return { ...m,pixels:s.ink?mirrorPrint(m).pixels:[],color:s.plate==='flower'?'red':'black',plate:s.plate,rotation:s.rotation,slots:[...s.slots],offset:[...s.offset],ink:s.ink };
}
export function createPrint(level:PrintLevel=1):PrintState {
  const s:PrintState={level,phase:'open',slots:level===4?['家','回','鸟','小']:[null,null,null,null],plate:level===1?'left':level===2?'right':level===5?'frame':'text',rotation:0,offset:level===5?[2,0]:[0,0],ink:false,pending:null,sheet:[],accepted:{},reference:[]};
  if(level===4)s.reference=[layerFrom({...s,ink:true})];return s;
}
const same=(a:readonly number[],b:readonly number[])=>a.length===b.length&&a.every((v,i)=>v===b[i]);
export function printTargetMask(target:PrintTarget):PrintMask {return target==='bird'?printBird():target==='flower'?printFlower():printTextMask(target==='home'?['小','鸟','回','家']:['小','鸟','回','山']);}
export function printMatch(s:PrintState):PrintTarget|null {
  if(!s.sheet.length)return null;
  const black=unique(s.sheet.filter(l=>l.color==='black').flatMap(l=>l.pixels));
  const red=unique(s.sheet.filter(l=>l.color==='red').flatMap(l=>l.pixels));
  if(s.level===5)return s.sheet.length===2&&s.sheet.filter(l=>l.color==='black').length===1&&s.sheet.filter(l=>l.color==='red').length===1&&same(black,printFrame().pixels)&&same(red,printFlower().pixels)?'flower':null;
  if(s.sheet.length!==1||red.length)return null;
  return s.level<=2?(same(black,printBird().pixels)?'bird':null):same(black,printTargetMask('home').pixels)?'home':same(black,printTargetMask('hill').pixels)?'hill':null;
}
export function printComplete(s:PrintState):boolean{return PRINT_LEVELS[s.level-1].targets.every(id=>Boolean(s.accepted[id]));}
export const printTargetLabel=(id:PrintTarget)=>({bird:'右向鸟纹',home:'小鸟回家',hill:'小鸟回山',flower:'红花黑框'})[id];
/** B6 progress is derived from delivered snapshots, never from the current sheet. */
export function printDeliveryProgress(s:PrintState):string {
  const targets=PRINT_LEVELS[s.level-1].targets,remaining=targets.filter(id=>!s.accepted[id]);
  if(!remaining.length)return s.level===6?'两页已交齐。':'本关已交齐。';
  const delivered=targets.filter(id=>Boolean(s.accepted[id]));
  return `${delivered.length?`已交${delivered.map(id=>`《${printTargetLabel(id)}》`).join('')}，`:''}还差${remaining.map(id=>`《${printTargetLabel(id)}》`).join('')}。`;
}
export function printActionReason(s:PrintState,a:PrintAction):string|null {
  if(a.type==='restart')return null;
  if(a.type==='deliver') {
    if(s.phase!=='revealed')return '先揭纸，看看这一张。';
    const id=printMatch(s);if(!id||!PRINT_LEVELS[s.level-1].targets.includes(id))return printVerdict(s);
    return s.accepted[id]?(s.level===6?`《${printTargetLabel(id)}》已经交过。${printDeliveryProgress(s)}`:`《${printTargetLabel(id)}》已经交过，还需要另一页。`):null;
  }
  if(a.type==='lift')return s.phase==='covered'&&s.pending?null:'先覆纸压印，再揭纸。';
  if(a.type==='continue')return s.level===5&&s.phase==='revealed'&&s.sheet.length===1?null:'再套一版只用于这张纸的第一次印后。';
  if(a.type==='new')return s.phase==='covered'?'纸已经压在版上，先揭开再换新纸。':null;
  if(s.phase!=='open')return s.phase==='covered'?'纸盖着印版，先揭纸。':'先换新纸；套色可点“再套一版”保留这一张。';
  if(a.type==='place') {
    if(![3,4,6].includes(s.level)||!GLYPHS.includes(a.glyph)||!Number.isInteger(a.slot)||a.slot<0||a.slot>3)return '这件材料不能放在这里。';
    if(s.slots[a.slot])return '这里已有字，先取回字盘。';
    return printStock(s).includes(a.glyph)?null:'这块字已在版上，取回才能搬。';
  }
  if(a.type==='remove')return [3,4,6].includes(s.level)&&Number.isInteger(a.slot)&&a.slot>=0&&a.slot<4&&s.slots[a.slot]?null:'先选一个有字的槽。';
  if(a.type==='plate')return (s.level===2?['left','right']:s.level===5?['frame','flower']:[]).includes(a.plate)?null:'这一关使用台上这套材料。';
  if(a.type==='turn')return s.level===2?null:'这块版的上边已固定。';
  if(a.type==='offset')return s.level===5&&s.plate==='flower'&&[-2,0,2].includes(a.dx)&&[-2,0,2].includes(a.dy)?null:'先选红花版，再用九个定位点。';
  if(a.type==='cover')return s.sheet.length<(s.level===5?2:1)?null:'这张已印好，换新纸再印。';
  return a.type==='ink'?null:'这个动作现在不可用。';
}
export function reducePrint(s:PrintState,a:PrintAction):PrintState {
  if(printActionReason(s,a))return s;
  if(a.type==='restart')return createPrint(s.level);
  if(a.type==='plate'&&s.plate===a.plate)return s; // P2: same plate keeps rotation, ink and all pages.
  if(a.type==='offset'&&s.offset[0]===a.dx&&s.offset[1]===a.dy)return s;
  if(a.type==='ink'&&s.ink)return s;
  if(a.type==='place')return{...s,slots:s.slots.map((v,i)=>i===a.slot?a.glyph:v),ink:false};
  if(a.type==='remove')return{...s,slots:s.slots.map((v,i)=>i===a.slot?null:v),ink:false};
  if(a.type==='plate')return{...s,plate:a.plate,rotation:0,ink:false};
  if(a.type==='turn')return{...s,rotation:s.rotation?0:1,ink:false};
  if(a.type==='offset')return{...s,offset:[a.dx,a.dy],ink:false};
  if(a.type==='ink')return{...s,ink:true};
  if(a.type==='cover')return{...s,phase:'covered',pending:layerFrom(s),ink:false};
  if(a.type==='lift')return{...s,phase:'revealed',sheet:[...s.sheet,copyLayer(s.pending!)],pending:null};
  if(a.type==='continue')return{...s,phase:'open'};
  if(a.type==='new')return{...s,phase:'open',sheet:[],pending:null,ink:false};
  const id=printMatch(s)!;return{...s,accepted:{...s.accepted,[id]:s.sheet.map(copyLayer)}};
}
export function printVerdict(s:PrintState):string {
  if(s.phase!=='revealed')return s.phase==='covered'?'纸背朝上；揭开后看印面。':s.ink?'凸面已经上墨，可以覆纸压印。':'凸面还没有墨，可以先上墨，也能试一张空白。';
  if(!s.sheet.some(l=>l.pixels.length))return '纸上没有墨。换新纸，先上墨再印。';
  const id=printMatch(s);
  if(s.level===2){
    const l=s.sheet[0],mouthRight=(l.plate==='left')!==Boolean(l.rotation);
    const observed=`这张嘴朝${mouthRight?'右':'左'}，脚在${l.rotation?'上面':'下面'}。`;
    if(!id)return `${observed}要嘴朝右、脚在下面。从当前印版到印面是左右镜像，上下不变；转半圈会改变上下。换新纸后调整印版再试。`;
    return `${observed}${s.accepted.bird?'这一页已交过。':'符合委托，可以交到书架。'}`;
  }
  if(id&&PRINT_LEVELS[s.level-1].targets.includes(id))return s.accepted[id]?`这张符合《${printTargetLabel(id)}》，这一页已交过。`:`这张符合《${printTargetLabel(id)}》，可以交到书架。`;
  if(s.level===1){const l=s.sheet[0];return l.rotation?'脚在上面，还不能交。换新纸，把版转回来或换一块版。':'鸟嘴朝左，还不能交。换新纸，换一块版再印。';}
  if(s.level===5) {
    if(s.sheet.length===1)return '这张只有一种版，点“再套一版”，纸会保留。';
    if(!s.sheet.some(l=>l.color==='red')||!s.sheet.some(l=>l.color==='black'))return '这张少了一种颜色的图版。换新纸，两块版各印一次。';
    if(s.sheet.some(l=>!l.pixels.length))return '有一版没有印上墨。换新纸，每版都先上墨。';
    return '红花印到黑框上，或印出框外了。调整红花定位，换新纸重新套印。';
  }
  if(s.sheet[0].slots.some(v=>!v))return '纸上缺字。换新纸，把空槽补好再印。';
  if(s.level===4&&id==='home')return '这一张还是《小鸟回家》。换新纸，取回“家”，换“山”再印。';
  return '纸上的字还不符合委托。换新纸，按印页的左右方向改字位。';
}
