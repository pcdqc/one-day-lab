import assert from 'node:assert/strict';
import test from 'node:test';
import { cafeDuetFrames, cafeDuetScenes, cafeDuetDraftScenes } from '../packages/family/cafe-duet.ts';
import type { CafeDuetResult, CafeDuetScene } from '../packages/family/cafe-duet.ts';
import type { Orders } from '../packages/family/kitchen.ts';

// 独立列举九种配方、来源拍序和81对作品，不能从被测函数生成预期。
const recipes = [
  { counts: { apple: 1, strawberry: 0 }, shapes: ['round'] },
  { counts: { apple: 0, strawberry: 1 }, shapes: ['roof'] },
  { counts: { apple: 2, strawberry: 0 }, shapes: ['round', 'round'] },
  { counts: { apple: 1, strawberry: 1 }, shapes: ['round', 'roof'] },
  { counts: { apple: 0, strawberry: 2 }, shapes: ['roof', 'roof'] },
  { counts: { apple: 3, strawberry: 0 }, shapes: ['round', 'round', 'round'] },
  { counts: { apple: 2, strawberry: 1 }, shapes: ['round', 'round', 'roof'] },
  { counts: { apple: 1, strawberry: 2 }, shapes: ['round', 'roof', 'roof'] },
  { counts: { apple: 0, strawberry: 3 }, shapes: ['roof', 'roof', 'roof'] },
] as const;
const results: Readonly<Record<string, CafeDuetResult>> = {
  F: 'friend', K: 'kite', S: 'shelter', r: 'solo-round', t: 'solo-roof',
};
const pairResults = [
  ['F', 'S', 'Fr', 'Ft', 'St', 'Frr', 'Frt', 'Ftt', 'Stt'],
  ['S', 'K', 'Sr', 'St', 'Kt', 'Srr', 'Srt', 'Stt', 'Ktt'],
  ['Fr', 'Sr', 'FF', 'FS', 'SS', 'FFr', 'FFt', 'FSt', 'SSt'],
  ['Ft', 'St', 'FS', 'FK', 'SK', 'FSr', 'FSt', 'FKt', 'SKt'],
  ['St', 'Kt', 'SS', 'SK', 'KK', 'SSr', 'SSt', 'SKt', 'KKt'],
  ['Frr', 'Srr', 'FFr', 'FSr', 'SSr', 'FFF', 'FFS', 'FSS', 'SSS'],
  ['Frt', 'Srt', 'FFt', 'FSt', 'SSt', 'FFS', 'FFK', 'FSK', 'SSK'],
  ['Ftt', 'Stt', 'FSt', 'FKt', 'SKt', 'FSS', 'FSK', 'FKK', 'SKK'],
  ['Stt', 'Ktt', 'SSt', 'SKt', 'KKt', 'SSS', 'SSK', 'SKK', 'KKK'],
] as const;

function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

for (const [rabbitIndex, rabbit] of recipes.entries()) for (const [bearIndex, bear] of recipes.entries()) {
  test(`九配方81对：兔${rabbitIndex + 1}、熊${bearIndex + 1}的作品、左右来源与全局帧序`, () => {
    const orders = freeze({ rabbit: rabbit.counts, bear: bear.counts });
    const before = JSON.stringify(orders);
    const expected: CafeDuetScene[] = [...pairResults[rabbitIndex][bearIndex]].map((code, index) => ({
      index, rabbit: rabbit.shapes[index] ?? null, bear: bear.shapes[index] ?? null, result: results[code],
    }));
    assert.equal(expected.length, Math.max(rabbit.shapes.length, bear.shapes.length));
    assert.deepEqual(cafeDuetScenes(orders), expected);
    const frames = cafeDuetFrames(orders);
    assert.deepEqual(frames, expected.flatMap((scene, index) => [
      { index: index * 2, scene, step: 'take' },
      { index: index * 2 + 1, scene, step: 'join' },
    ]));
    assert.equal(JSON.stringify(orders), before);
  });
}

test('左右反向保留圆尖所属客人；短单尾段留空且不循环', () => {
  assert.deepEqual(cafeDuetScenes({ rabbit: recipes[0].counts, bear: recipes[8].counts }), [
    { index: 0, rabbit: 'round', bear: 'roof', result: 'shelter' },
    { index: 1, rabbit: null, bear: 'roof', result: 'solo-roof' },
    { index: 2, rabbit: null, bear: 'roof', result: 'solo-roof' },
  ]);
  assert.deepEqual(cafeDuetScenes({ rabbit: recipes[5].counts, bear: recipes[1].counts }), [
    { index: 0, rabbit: 'round', bear: 'roof', result: 'shelter' },
    { index: 1, rabbit: 'round', bear: null, result: 'solo-round' },
    { index: 2, rabbit: 'round', bear: null, result: 'solo-round' },
  ]);
  assert.deepEqual(cafeDuetScenes({ rabbit: recipes[1].counts, bear: recipes[0].counts }), [
    { index: 0, rabbit: 'roof', bear: 'round', result: 'shelter' },
  ]);
});

test('真实单份替换让共同作品依次由小伙伴变屋顶下的球再变风筝', () => {
  const initial = freeze({ rabbit: { apple: 1, strawberry: 0 }, bear: { apple: 1, strawberry: 0 } });
  const bearChanged = freeze({ ...initial, bear: { apple: 0, strawberry: 1 } });
  const bothChanged = freeze({ ...bearChanged, rabbit: { apple: 0, strawberry: 1 } });
  assert.deepEqual(cafeDuetScenes(initial), [{ index: 0, rabbit: 'round', bear: 'round', result: 'friend' }]);
  assert.deepEqual(cafeDuetScenes(bearChanged), [{ index: 0, rabbit: 'round', bear: 'roof', result: 'shelter' }]);
  assert.deepEqual(cafeDuetScenes(bothChanged), [{ index: 0, rabbit: 'roof', bear: 'roof', result: 'kite' }]);
});

test('任一客空单或非法计数都没有场次和帧', () => {
  const invalid = [
    { apple: 0, strawberry: 0 }, { apple: -1, strawberry: 2 }, { apple: 2, strawberry: -1 },
    { apple: 0.5, strawberry: 1 }, { apple: 1, strawberry: 0.5 },
    { apple: 4, strawberry: 0 }, { apple: 0, strawberry: 4 }, { apple: 2, strawberry: 2 },
    { apple: NaN, strawberry: 1 }, { apple: 1, strawberry: NaN },
    { apple: Infinity, strawberry: 0 }, { apple: 0, strawberry: -Infinity },
    { apple: '1', strawberry: 0 }, { apple: 1, strawberry: null },
    { apple: 1 }, null, undefined,
  ];
  for (const counts of invalid) for (const guest of ['rabbit', 'bear'] as const) {
    const orders = freeze({ rabbit: recipes[0].counts, bear: recipes[0].counts, [guest]: counts }) as Orders;
    assert.deepEqual(cafeDuetScenes(orders), []);
    assert.deepEqual(cafeDuetFrames(orders), []);
  }
  const empty = freeze({ rabbit: { apple: 0, strawberry: 0 }, bear: { apple: 0, strawberry: 0 } });
  assert.deepEqual(cafeDuetScenes(empty), []);
  assert.deepEqual(cafeDuetFrames(empty), []);
});

test('草图允许尚空的一方且保留真实来源，完整81对与真实场次一致但不放宽播放', () => {
  const empty = { apple: 0, strawberry: 0 };
  assert.deepEqual(cafeDuetDraftScenes(freeze({ rabbit: empty, bear: empty })), []);
  for (const recipe of recipes) for (const guest of ['rabbit', 'bear'] as const) {
    const other = guest === 'rabbit' ? 'bear' : 'rabbit';
    const orders = freeze({ rabbit: empty, bear: empty, [guest]: recipe.counts });
    const scenes = cafeDuetDraftScenes(orders);
    assert.equal(scenes.length, recipe.counts.apple + recipe.counts.strawberry);
    assert.ok(scenes.every(s => s[other] === null && s[guest] !== null));
    assert.deepEqual(scenes.map(s => s[guest]), recipe.shapes);
    assert.deepEqual(cafeDuetScenes(orders), []);
    assert.deepEqual(cafeDuetFrames(orders), []);
  }
  for (const rabbit of recipes) for (const bear of recipes) {
    const orders = freeze({ rabbit: rabbit.counts, bear: bear.counts });
    assert.deepEqual(cafeDuetDraftScenes(orders), cafeDuetScenes(orders));
  }
});

test('草图拒绝负数分数过量和非法计数，冻结输入不变', () => {
  const empty = { apple: 0, strawberry: 0 };
  for (const invalid of [null, undefined, {}, {apple:-1,strawberry:2}, {apple:0.5,strawberry:1}, {apple:4,strawberry:0}, {apple:2,strawberry:2}, {apple:'1',strawberry:0}, {apple:NaN,strawberry:0}, {apple:Infinity,strawberry:0}]) {
    for (const guest of ['rabbit','bear'] as const) assert.deepEqual(cafeDuetDraftScenes(freeze({ rabbit: empty, bear: empty, [guest]: invalid }) as Orders), []);
  }
});
