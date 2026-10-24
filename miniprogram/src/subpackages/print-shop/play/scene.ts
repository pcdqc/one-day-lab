import { printPlateMask, type PrintLayer, type PrintMask, type PrintState } from '../../../../../packages/family/print-shop.ts';
export interface PrintScene { width:number; height:number; pixels:Array<{color:string;mask:PrintMask}>; plate:boolean; covered:boolean; text:boolean; relief:boolean }
export interface MaskRun { key:string; left:number; top:number; width:number; height:number; color:string }
export function printScene(s:PrintState,inspection:string):PrintScene {
  const plate=inspection==='plate'||(inspection==='work'&&s.phase==='open');
  const covered=inspection==='work'&&s.phase==='covered';
  const shape=printPlateMask(s);
  let layers:PrintLayer[]=s.sheet;
  if(inspection==='reference')layers=s.reference;
  else if(inspection!=='work'&&inspection!=='plate')layers=s.accepted[inspection as keyof typeof s.accepted]||[];
  return {width:shape.width,height:shape.height,plate,covered,relief:plate&&!s.ink,text:[3,4,6].includes(s.level),pixels:covered?[]:plate?[{color:s.ink?(s.plate==='flower'?'#B1394B':'#173B57'):'#876A43',mask:shape}]:layers.map(l=>({color:l.color==='red'?'#B1394B':'#173B57',mask:{width:l.width,height:l.height,pixels:l.pixels}}))};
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
// Shallow bevels stay inside the existing raised mask. Paper and ink never
// receive relief; these strokes cannot become part of an impression snapshot.
export function printReliefRuns(scene:PrintScene,width:number,height:number):MaskRun[] {
  if(!scene.relief)return [];
  const m=printMetrics(scene,width,height),edge=Math.min(1.5,m.unit/6),runs:MaskRun[]=[];
  const pixels=new Set(scene.pixels[0]?.mask.pixels||[]);
  for(const i of pixels){const x=i%scene.width,y=Math.floor(i/scene.width),left=m.x+x*m.unit,top=m.y+y*m.unit;
    const add=(side:string,l:number,t:number,w:number,h:number,color:string)=>runs.push({key:`relief-${i}-${side}`,left:l,top:t,width:w,height:h,color});
    if(y===0||!pixels.has(i-scene.width))add('top',left,top,m.unit,edge,'#BBA074');
    if(x===0||!pixels.has(i-1))add('left',left,top,edge,m.unit,'#BBA074');
    if(y===scene.height-1||!pixels.has(i+scene.width))add('bottom',left,top+m.unit-edge,m.unit,edge,'#624A2F');
    if(x===scene.width-1||!pixels.has(i+1))add('right',left+m.unit-edge,top,edge,m.unit,'#624A2F');
  }return runs;
}
export function printRevealFrame(scene:PrintScene,width:number,height:number,progress:number) {
  const m=printMetrics(scene,width,height),p=Math.max(0,Math.min(1,progress));
  // Fit both sides of the left hinge inside the canvas even for four wide slots.
  const compact=Math.min(1,(width-24)/(2*m.w)),center=width/2;
  let left:number,top:number,signedScaleX:number,scaleY:number,hingeX:number,face:'back'|'front',phase:'settle'|'turn'|'read';
  if(p<.18){const t=p/.18;scaleY=1+(compact-1)*t;signedScaleX=scaleY;left=m.x+(center-m.x)*t;hingeX=left;top=m.y+(m.h-m.h*scaleY)/2;face='back';phase='settle';}
  else if(p<.72){const t=(p-.18)/.54;scaleY=compact;signedScaleX=Math.cos(Math.PI*t)*compact;hingeX=center;left=hingeX+Math.min(0,signedScaleX*m.w);top=m.y+(m.h-m.h*scaleY)/2;face=t<.5?'back':'front';phase='turn';}
  else{const t=Math.min(1,(p-.72)/.28),readingLeft=m.x+(1-compact)*m.w/2;
    // First translate the fully opened sheet at a fixed size; only then expand
    // about the reading center. Wide text sheets must visibly translate too.
    if(t<.5){scaleY=compact;left=(center-compact*m.w)*(1-t*2)+readingLeft*t*2;}
    else{scaleY=compact+(1-compact)*(t*2-1);left=m.x+(1-scaleY)*m.w/2;}
    signedScaleX=-scaleY;hingeX=left+m.w*scaleY;top=m.y+(m.h-m.h*scaleY)/2;face='front';phase='read';}
  return{phase,face,hingeX,signedScaleX,scaleY,left,top,width:Math.abs(signedScaleX)*m.w,height:scaleY*m.h};
}
export function drawPrint(ctx:CanvasRenderingContext2D,scene:PrintScene,width:number,height:number,progress=1,woodArt=false) {
  const m=printMetrics(scene,width,height);
  ctx.clearRect(0,0,width,height);if(!scene.plate||!woodArt){ctx.fillStyle=scene.covered?'#DCC89B':scene.plate?'#D9BE8F':'#FFFDF4';ctx.fillRect(0,0,width,height);}
  ctx.strokeStyle=scene.plate?'#876A43':'#C8C4AB';ctx.lineWidth=1;ctx.strokeRect(m.x-3,m.y-3,m.w+6,m.h+6);
  if(scene.text&&scene.plate){ctx.strokeStyle='#B3976C';for(let i=1;i<4;i++){ctx.beginPath();ctx.moveTo(m.x+m.w*i/4,m.y);ctx.lineTo(m.x+m.w*i/4,m.y+m.h);ctx.stroke();}}
  // Ink geometry is already a snapshot. Animation only reveals its front;
  // no callback creates, mirrors, edits or delivers paper.
  if(scene.covered){ctx.fillStyle='#EDEADB';ctx.fillRect(m.x,m.y,m.w,m.h);ctx.fillStyle='#255F91';ctx.fillRect(m.x,m.y,Math.max(4,m.unit),m.h);return;}
  const drawing=printRuns(scene,width,height);
  ctx.save();
  if(progress<1&&!scene.plate){
    const f=printRevealFrame(scene,width,height,progress);
    ctx.translate(f.hingeX,f.top);ctx.scale(f.signedScaleX,f.scaleY);ctx.translate(-m.x,-m.y);
    if(f.face==='back'){ctx.fillStyle='#EDEADB';ctx.fillRect(m.x,m.y,m.w,m.h);ctx.fillStyle='#255F91';ctx.fillRect(m.x,m.y,Math.max(4,m.unit),m.h);ctx.fillRect(m.x+m.w/2-4,m.y-5,8,3);ctx.restore();return;}
    // The revealed snapshot is already in reading order. Counter-reflect its
    // local face while the physical sheet has a negative signed hinge scale.
    ctx.translate(2*m.x+m.w,0);ctx.scale(-1,1);
    ctx.fillStyle='#FFFDF4';ctx.fillRect(m.x,m.y,m.w,m.h);
  }
  for(const r of drawing){ctx.fillStyle=r.color;ctx.fillRect(r.left,r.top,r.width+.08,r.height+.08);}
  if(progress<1&&!scene.plate){ctx.fillStyle='#255F91';ctx.fillRect(m.x+m.w/2-4,m.y-5,8,3);}
  for(const r of printReliefRuns(scene,width,height)){ctx.fillStyle=r.color;ctx.fillRect(r.left,r.top,r.width,r.height);}
  ctx.restore();
}
