import assert from 'node:assert/strict';
import test from 'node:test';
import { projectSnackDrag } from '../packages/family/snack-drag.ts';
import type { SnackRect } from '../packages/family/snack-drag.ts';

const scene = Object.freeze({ left: 10, top: 20, width: 300, height: 240 });
const object = Object.freeze({ left: 100, top: 140, width: 80, height: 100 });
const fruit = Object.freeze({ left: 110, top: 150, width: 20, height: 20 });
const mouth = Object.freeze({ left: 200, top: 60, width: 60, height: 50 });
const origin = Object.freeze({ x: 0, y: 0 });

function project(x: number, y: number) {
  const result = projectSnackDrag(scene, object, fruit, mouth, origin, Object.freeze({ x, y }));
  assert.ok(result);
  return result;
}

test('冻结起始测量不变：向右向上举，视线朝实际第一颗水果', () => {
  const result = project(50, -60);
  assert.deepEqual(result, { offsetX: 50, offsetY: -60, followX: -0.4, followY: -0.125, inMouth: false });
  assert.deepEqual(object, { left: 100, top: 140, width: 80, height: 100 });
  assert.deepEqual(fruit, { left: 110, top: 150, width: 20, height: 20 });
  assert.deepEqual(origin, { x: 0, y: 0 });
  assert.deepEqual(project(50, -60), result);
});

test('完整拖动框在左、右、上、下及精确边界均留在场景内', () => {
  for (const [x, y, expectedX, expectedY] of [
    [-1000, 0, -90, 0], [1000, 0, 130, 0],
    [0, -1000, 0, -120], [0, 1000, 0, 20],
    [-90, -120, -90, -120], [130, 20, 130, 20],
  ]) {
    const result = project(x, y);
    assert.equal(result.offsetX, expectedX);
    assert.equal(result.offsetY, expectedY);
    assert.ok(object.left + result.offsetX >= scene.left);
    assert.ok(object.top + result.offsetY >= scene.top);
    assert.ok(object.left + object.width + result.offsetX <= scene.left + scene.width);
    assert.ok(object.top + object.height + result.offsetY <= scene.top + scene.height);
  }
});

test('按第一颗水果中心接取：整串中心在嘴区外仍能命中', () => {
  const result = project(110, -75);
  assert.equal(result.inMouth, true);
  assert.equal(result.followX, 0);
  assert.equal(result.followY, 0);
  assert.ok(object.top + object.height / 2 + result.offsetY > mouth.top + mouth.height);
});

test('整串中心在嘴区内，第一颗水果在外则不接取', () => {
  const result = project(90, -105);
  assert.equal(result.inMouth, false);
  assert.equal(object.left + object.width / 2 + result.offsetX, 230);
  assert.equal(object.top + object.height / 2 + result.offsetY, 85);
});

test('嘴区四条边包含在内，边外停留不接取', () => {
  for (const [x, y] of [[200, 85], [260, 85], [230, 60], [230, 110]]) {
    const targetFruit = { left: x - 10, top: y - 10, width: 20, height: 20 };
    assert.equal(projectSnackDrag(scene, object, targetFruit, mouth, origin, origin)?.inMouth, true);
  }
  for (const [x, y] of [[199.9, 85], [260.1, 85], [230, 59.9], [230, 110.1]]) {
    const targetFruit = { left: x - 10, top: y - 10, width: 20, height: 20 };
    assert.equal(projectSnackDrag(scene, object, targetFruit, mouth, origin, origin)?.inMouth, false);
  }
});

test('视线有界且右正、向上正，使用钳制后的真实水果位置', () => {
  const rightUp = project(1000, -1000);
  assert.ok(rightUp.followX > 0 && rightUp.followY > 0);
  const leftDown = project(-1000, 1000);
  assert.ok(leftDown.followX < 0 && leftDown.followY < 0);
  for (const result of [rightUp, leftDown]) {
    assert.ok(Math.abs(result.followX) <= 1);
    assert.ok(Math.abs(result.followY) <= 1);
  }
  assert.deepEqual(project(1000, -1000), project(130, -120));
});

test('停留后再次拖动只叠加新delta，测量已含旧offset且不漂移', () => {
  const first = project(50, -60);
  const parked = Object.freeze({ x: first.offsetX, y: first.offsetY });
  const parkedObject = Object.freeze({ ...object, left: object.left + parked.x, top: object.top + parked.y });
  const parkedFruit = Object.freeze({ ...fruit, left: fruit.left + parked.x, top: fruit.top + parked.y });
  const stationary = projectSnackDrag(scene, parkedObject, parkedFruit, mouth, parked, origin);
  assert.deepEqual(stationary, first);
  assert.deepEqual(projectSnackDrag(scene, parkedObject, parkedFruit, mouth, parked, { x: 60, y: -15 }), project(110, -75));
  assert.deepEqual(projectSnackDrag(scene, parkedObject, parkedFruit, mouth, parked, { x: 1000, y: -1000 }), project(130, -120));
});

test('非法矩形、非有限坐标、缺失或错误shape安全返回null', () => {
  const invalid = [null, undefined, {}, [], 'rect',
    { ...scene, left: NaN }, { ...scene, top: Infinity },
    { ...scene, width: -1 }, { ...scene, width: 0 },
    { ...scene, height: 0 }, { ...scene, height: -1 },
    { ...scene, width: Infinity }, { ...scene, height: NaN },
    { ...scene, left: '10' },
    { left: Number.MAX_VALUE, top: 0, width: Number.MAX_VALUE, height: 1 },
  ];
  for (let index = 0; index < 4; index++) {
    for (const bad of invalid) {
      const rects: SnackRect[] = [scene, object, fruit, mouth];
      rects[index] = bad as unknown as SnackRect;
      assert.equal(projectSnackDrag(rects[0], rects[1], rects[2], rects[3], origin, origin), null);
    }
  }
  for (const bad of [null, undefined, {}, [], 'point', { x: NaN, y: 0 }, { x: 0, y: Infinity }, { x: '0', y: 0 }]) {
    assert.equal(projectSnackDrag(scene, object, fruit, mouth, bad as typeof origin, origin), null);
    assert.equal(projectSnackDrag(scene, object, fruit, mouth, origin, bad as typeof origin), null);
  }
});

test('超大拖动框不可投影，等大框可精确归入场景', () => {
  assert.equal(projectSnackDrag(scene, { ...object, width: 301 }, fruit, mouth, origin, origin), null);
  assert.equal(projectSnackDrag(scene, { ...object, height: 241 }, fruit, mouth, origin, origin), null);
  const result = projectSnackDrag(scene, { ...scene }, fruit, mouth, origin, { x: 100, y: -100 });
  assert.ok(result);
  assert.equal(result.offsetX, 0);
  assert.equal(result.offsetY, 0);
});
