import { printPlateMask, type PrintLayer, type PrintMask, type PrintState } from '../../../../../packages/family/print-shop.ts';
export interface PrintScene { width:number; height:number; pixels:Array<{color:string;mask:PrintMask}>; plate:boolean; covered:boolean; text:boolean }
export interface MaskRun { key:string; left:number; top:number; width:number; height:number; color:string }
export function printScene(s:PrintState,inspection:string):PrintScene {
  const plate=inspection==='plate'||(inspection==='work'&&s.phase==='open');
  const covered=inspection==='work'&&s.phase==='covered';
  const shape=printPlateMask(s);
  let layers:PrintLayer[]=s.sheet;
  if(inspection==='reference')layers=s.reference;
  else if(inspection!=='work'&&inspection!=='plate')layers=s.accepted[inspection as keyof typeof s.accepted]||[];
  return {width:shape.width,height:shape.height,plate,covered,text:[3,4,6].includes(s.level),pixels:covered?[]:plate?[{color:s.ink?(s.plate==='flower'?'#B1394B':'#173B57'):'#876A43',mask:shape}]:layers.map(l=>({color:l.color==='red'?'#B1394B':'#173B57',mask:{width:l.width,height:l.height,pixels:l.pixels}}))};
}
export function printMetrics(scene:PrintScene,width:number,height:number) {
  const unit=Math.min((width-24)/scene.width,(height-24)/scene.height);
  return{unit,x:(width-scene.width*unit)/2,y:(height-scene.height*unit)/2,w:scene.width*unit,h:scene.height*unit};
}
export function printRuns(scene:PrintScene,width:number,height:number):MaskRun[] {
  const m=printMetrics(scene,width,height),runs:MaskRun[]=[];
  scene.pixels.forEach((l,layer)=>{const pixels=new Set(l.mask.pixels);for(let y=0;y<scene.height;y++)for(let x=0;x<scene.width;x++)if(pixels.has(y*scene.width+x)){
    const start=x;while(x+1<scene.width&&pixels.has(y*scene.width+x+1))x++;
    runs.push({key:`${layer}-${y}-${start}`,left:m.x+start*m.unit,top:m.y+y*m.unit,width:(x-start+1)*m.unit,height:m.unit,color:l.color});
  }});return runs;
}
export function drawPrint(ctx:CanvasRenderingContext2D,scene:PrintScene,width:number,height:number,progress=1) {
  const m=printMetrics(scene,width,height);
  ctx.clearRect(0,0,width,height);ctx.fillStyle=scene.plate?'#D9BE8F':'#FFFDF4';ctx.fillRect(0,0,width,height);
  ctx.strokeStyle=scene.plate?'#876A43':'#C8C4AB';ctx.lineWidth=1;ctx.strokeRect(m.x-3,m.y-3,m.w+6,m.h+6);
  if(scene.text&&scene.plate){ctx.strokeStyle='#B3976C';for(let i=1;i<4;i++){ctx.beginPath();ctx.moveTo(m.x+m.w*i/4,m.y);ctx.lineTo(m.x+m.w*i/4,m.y+m.h);ctx.stroke();}}
  // Ink geometry is already a snapshot. Animation only reveals its front;
  // no callback creates, mirrors, edits or delivers paper.
  if(scene.covered){ctx.fillStyle='#EDEADB';ctx.fillRect(m.x,m.y,m.w,m.h);ctx.fillStyle='#255F91';ctx.fillRect(m.x,m.y,Math.max(4,m.unit),m.h);return;}
  const drawing=printRuns(scene,width,height);
  ctx.save();
  if(progress<1&&!scene.plate){
    const visible=Math.max(.02,Math.abs(Math.cos(Math.PI*progress)));
    ctx.translate(m.x,m.y);ctx.scale(visible,1);ctx.translate(-m.x,-m.y);
    if(progress<.5){ctx.fillStyle='#EDEADB';ctx.fillRect(m.x,m.y,m.w,m.h);ctx.restore();return;}
  }
  if(scene.plate){ctx.shadowColor='#AF8E59';ctx.shadowBlur=0;ctx.shadowOffsetY=1;}
  for(const r of drawing){ctx.fillStyle=r.color;ctx.fillRect(r.left,r.top,r.width+.08,r.height+.08);}
  ctx.restore();
}
