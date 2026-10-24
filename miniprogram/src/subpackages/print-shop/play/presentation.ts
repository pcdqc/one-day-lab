import { printActionReason, type PrintState } from '../../../../../packages/family/print-shop.ts';

// The empty platen is cropped independently of every printable mark.
export function printPlaten(rootWidth:number,level:number) {
  const text=[3,4,6].includes(level),stageWidth=Math.max(1,Math.min(rootWidth-(text?16:32),text?312:240));
  const stageHeight=stageWidth*523/512;
  return {stageWidth,stageHeight,innerLeft:stageWidth*151/1137,innerTop:stageHeight*116/1162,
    width:stageWidth*830/1137,height:stageHeight*870/1162,narrow:rootWidth<300};
}

export function printDock(s:PrintState,readonly:boolean,active:boolean) {
  const primary=readonly?'back':s.phase==='open'?(s.ink?'cover':'ink'):s.phase==='covered'?'lift':s.level===5&&s.sheet.length===1?'continue':!printActionReason(s,{type:'deliver'})?'deliver':'new';
  const choices:Array<[string,'ink'|'cover'|'lift'|'continue'|'new'|'deliver'|'back']>=readonly?[['回到工作纸','back']]:s.phase==='open'?[['上墨','ink'],['覆纸','cover'],['揭纸','lift']]:s.phase==='covered'?[['揭纸','lift']]:s.level===5&&s.sheet.length===1?[['再套印','continue'],['换新纸','new'],['交这张','deliver']]:[['换新纸','new'],['交这张','deliver']];
  return choices.map(([label,action])=>({label,action,primary:action===primary,
    enabled:action==='back'?active:active&&!printActionReason(s,{type:action})&&!(action==='ink'&&s.ink),
    aria:action==='continue'?'再套一版，保留这张纸':action==='cover'?'覆纸压印':label}));
}
