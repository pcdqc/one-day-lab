import { drawRoad } from '../miniprogram/src/subpackages/road-delivery/play/scene.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoad, reduceRoad, ROAD_TASKS, type RoadState, type Road } from '../packages/family/road-delivery.ts';
import { roadRecovery, roadFeedback, roadTaskParts, type RoadNotice } from '../miniprogram/src/subpackages/road-delivery/play/presentation.ts';
const none = { active: false, material: null, selected: null } as const;
const at = (x: number, y: number, entry: RoadState['car']['entry'], tiles: RoadState['tiles']): RoadState => ({...createRoad(),status:'gap',owner:'car',car:{x,y,entry,edge:null},tiles});

test('局部恢复判定不根据库存判断可修，不修改真实状态', () => {
  const s=at(0,1,'N',{A:'SW',B:'SW',C:null,D:'NS',E:null}),before=structuredClone(s);
  assert.equal(roadRecovery(s),'edit');assert.deepEqual(s,before);
  const fixed=reduceRoad(reduceRoad(s,{type:'move',from:'A',to:'C'}),{type:'rotate',pad:'C'}); // C WN: not yet connected on entering N? N is connected, so the NEXT step is connected.
  assert.equal(roadRecovery(fixed),'connected');assert.deepEqual(s,before);
  assert.match(roadFeedback(fixed,true,none,'' )[0],/眼前的路接上/);
});
test('界外与不可放路草地必须重试，车底没有合法进入端口亦需重试', () => {
  for(const s of [at(0,2,'N',{A:null,B:null,C:'WN',D:'NS',E:null}),at(4,2,'E',{A:null,B:null,C:null,D:'NS',E:'ES'}),at(2,2,'S',{A:null,B:null,C:null,D:'EW',E:null})]) {
    const before=structuredClone(s);assert.equal(roadRecovery(s),'station');assert.deepEqual(roadFeedback(s,true,none,''),['这里不能原地改通。','还伞重试，道路保留。']);assert.deepEqual(s,before);
  }
});
test('任务片段逐字保留委托且称谓为整片段', () => {
  for(const mission of [1,2] as const){const parts=roadTaskParts(mission);assert.equal(parts.join(''),ROAD_TASKS[mission]);assert.ok(parts.includes('奶奶家')||parts.includes('奶奶。'));parts[0]='tampered';assert.equal(roadTaskParts(mission).join(''),ROAD_TASKS[mission]);}
});
test('所有反馈组合保持两行短句，不把邻格接通宣称为送达', () => {
  const states:RoadState[]=[];
  for(const status of ['ready','moving','paused','pickup','empty','gap','loop','complete'] as const)for(const mission of [1,2] as const)for(const owner of ['rabbit','grandma','car'] as const)states.push({...createRoad(),status,mission,owner,running:status==='moving'});
  states.push(at(0,1,'N',{A:'SW',B:'SW',C:null,D:'NS',E:null}));
  for(const s of states)for(const tried of [false,true])for(const material of [null,'NS','SW'] as Array<Road|null>)for(const selected of [null,'A','C'] as const)for(const notice of ['','invalid','locked','cancelled'] as RoadNotice[]) {
    const lines=roadFeedback(s,tried,{active:true,material,selected},notice);assert.equal(lines.length,2);
    for(const line of lines)assert.ok([...line].length<=12,`${[...line].length}: ${line}`);
    if(s.status==='gap')assert.doesNotMatch(lines.join(''),/路线正确|可以送达/);
  }
});

test('修后只抑制旧断口标记，不改变车辆停点、状态或唯一所有者', () => {
  const s=at(0,1,'N',{A:'SW',B:'SW',C:null,D:'NS',E:null});s.car.edge='S';
  for(const suppress of [false,true]) {
    const before=structuredClone(s);let color='',circles=0;
    const ctx=new Proxy({}, {set:(_t,k,v)=>{if(k==='strokeStyle')color=String(v);return true;},get:(_t,k)=>k==='arc'?()=>{if(color==='#ac6637')circles++;}:()=>{}}) as CanvasRenderingContext2D;
    drawRoad(ctx,s,{suppressGapMarker:suppress});assert.equal(circles,suppress?0:1);assert.deepEqual(s,before);
  }
});
