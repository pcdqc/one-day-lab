import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoad, reduceRoad, roadStock, ROAD_PADS, type RoadState, type Road, type Pad } from '../packages/family/road-delivery.ts';
import { drawRoad } from '../miniprogram/src/subpackages/road-delivery/play/scene.ts';

function layout(s: RoadState, tiles: Array<Road | null>) {
  for (const pad of ROAD_PADS) s = reduceRoad(s, { type: 'remove', pad: pad.id });
  for (const [i, pad] of ROAD_PADS.entries()) if (tiles[i]) s = reduceRoad(s, { type: 'place', pad: pad.id, road: tiles[i]! });
  return s;
}
function drive(s: RoadState) {
  s = reduceRoad(s, { type: 'run' });
  for (let i = 0; i < 64 && s.running; i++) s = reduceRoad(s, { type: 'step' });
  assert.equal(s.running, false); return s;
}
const first = (s = createRoad()) => {
  s = drive(layout(s, ['EW', null, 'NE', 'SW', null]));
  assert.equal(s.status, 'pickup'); assert.equal(s.owner, 'car');
  s = reduceRoad(s, { type: 'move', from: 'C', to: 'B' });
  s = reduceRoad(s, { type: 'rotate', pad: 'B' });
  s = reduceRoad(s, { type: 'rotate', pad: 'B' });
  return drive(s);
};
test('首份实际停车搬用身后道路，交接唯一伞；旧布局不能完成归还', () => {
  let s = first(); assert.equal(s.status, 'complete'); assert.equal(s.owner, 'grandma');
  const tiles = structuredClone(s.tiles); s = reduceRoad(s, { type: 'next' });
  assert.deepEqual(s.tiles, tiles); assert.equal(s.mission, 2); assert.equal(s.owner, 'grandma');
  s = drive(s); assert.equal(s.status, 'gap'); assert.equal(s.owner, 'grandma');
});
test('归还外侧与中央两种计划均可行，已走D可重接且不掉头', () => {
  for (const central of [false, true]) {
    let s = reduceRoad(first(), { type: 'next' });
    s = drive(layout(s, central ? ['ES', 'SW', null, 'NS', null] : ['EW', null, null, 'ES', 'WN']));
    assert.equal(s.status, 'pickup'); assert.equal(s.owner, 'car');
    assert.equal(s.car.entry, central ? 'N' : 'S');
    const car = structuredClone(s.car);
    s = layout(s, central ? [null, null, 'NE', 'EW', 'WN'] : ['EW', 'SW', null, 'ES', null]);
    assert.deepEqual(s.car, car); s = drive(s);
    assert.equal(s.status, 'complete'); assert.equal(s.owner, 'rabbit');
  }
});
test('空车先到收件人不累计成功；取伞后移错前路停真实断口且伞留车', () => {
  let s = reduceRoad(first(), { type: 'next' });
  s = drive(layout(s, ['EW', null, 'NE', 'SW', null]));
  assert.equal(s.status, 'empty'); assert.equal(s.owner, 'grandma'); assert.deepEqual([s.car.x, s.car.y], [0, 1]);
  s = drive(s); assert.equal(s.status, 'gap'); assert.equal(s.owner, 'grandma');
  s = drive(layout(createRoad(), ['EW', null, 'NE', 'SW', null]));
  s = reduceRoad(s, { type: 'remove', pad: 'A' });
  s = drive(s); assert.equal(s.status, 'gap'); assert.equal(s.owner, 'car'); assert.equal(s.car.edge, 'E');
  s = reduceRoad(s, { type: 'restart' }); assert.equal(s.owner, 'rabbit'); assert.deepEqual([s.car.x, s.car.y], [2, 3]);
});
test('路块守恒、拒绝占格替换/库存透支/车底编辑；取消非规则动作不改状态', () => {
  let s = layout(createRoad(), ['EW', null, 'NE', 'SW', null]);
  assert.deepEqual(roadStock(s), { curve: 0, straight: 1 });
  for (const action of [{ type: 'place', pad: 'B', road: 'NE' }, { type: 'place', pad: 'A', road: 'NS' }, { type: 'move', from: 'C', to: 'D' }, { type: 'place', pad: '__proto__', road: 'NS' }])
    assert.equal(reduceRoad(s, action as never), s);
  s = reduceRoad(reduceRoad(s, { type: 'run' }), { type: 'step' });
  s = reduceRoad(s, { type: 'pause' });
  for (const action of [{ type: 'remove', pad: 'D' }, { type: 'rotate', pad: 'D' }, { type: 'move', from: 'D', to: 'B' }]) assert.equal(reduceRoad(s, action as never), s);
});
test('输入不可变，所有合法摆放/搬动/旋转/撤回保持库存与所有者', () => {
  let s = createRoad();
  for (let n = 0; n < 400; n++) {
    const before = structuredClone(s), pad = ROAD_PADS[n % 5].id, road = (['NE', 'ES', 'SW', 'WN', 'NS', 'EW'] as Road[])[n % 6];
    const action = n % 4 === 0 ? { type: 'remove' as const, pad } : n % 4 === 1 ? { type: 'place' as const, pad, road } : n % 4 === 2 ? { type: 'rotate' as const, pad } : { type: 'move' as const, from: pad, to: ROAD_PADS[(n + 1) % 5].id as Pad };
    const next = reduceRoad(s, action); assert.deepEqual(s, before); s = next;
    const stock = roadStock(s); assert.ok(stock.curve >= 0 && stock.curve <= 2 && stock.straight >= 0 && stock.straight <= 2); assert.equal(s.owner, 'rabbit');
  }
});
test('人物与车站中文按实际画布宽度投影，标准18/大字22 CSS px', () => {
  for (const width of [240,296,320,360]) for (const large of [false,true]) {
    let font='';const labels:Array<[string,number]>=[];
    const ctx=new Proxy({}, {set:(_target,key,value)=>{if(key==='font')font=String(value);return true;},get:(_target,key)=>key==='fillText'?(label:string)=>labels.push([label,parseFloat(font)*width/500]):()=>{}}) as CanvasRenderingContext2D;
    drawRoad(ctx,createRoad(),{width,large});
    for(const label of ['小兔','奶奶','车站'])assert.ok(labels.some(([text,size])=>text===label&&Math.abs(size-(large?22:18))<.001),`${width}/${large}/${label}`);
  }
});
