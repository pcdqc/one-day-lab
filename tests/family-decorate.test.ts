import assert from 'node:assert/strict';
import test from 'node:test';
import { availableDecorations, normalizeGarden, reduceGarden } from '../packages/family/decorate.ts';
import type { DecorationId, GardenAction, GardenCell, GardenLayout } from '../packages/family/decorate.ts';

const basics: readonly DecorationId[] = ['sprout', 'tree', 'sun'];
const rewards: readonly DecorationId[] = ['kitchen', 'train', 'garden', 'team'];
const all: readonly DecorationId[] = [...basics, ...rewards];
const empty = (): GardenLayout => Array<GardenCell>(9).fill(null);
const place = (index: number, decoration: GardenCell): GardenAction => ({ type: 'place', index, decoration });

test('零奖励基础三种可用，全部奖励组合按固定顺序去重且不消耗', () => {
  for (let mask = 0; mask < 16; mask++) {
    const earned = Object.freeze(rewards.filter((_, index) => mask & (1 << index)));
    const noisy = Object.freeze([...earned].reverse().flatMap(id => [id, id]));
    const expected = [...basics, ...earned];
    assert.deepEqual(availableDecorations(earned), expected);
    assert.deepEqual(availableDecorations(noisy), expected);
    for (const id of all) for (let index = 0; index < 9; index++) {
      const layout = Object.freeze(empty());
      const next = reduceGarden(layout, place(index, id), availableDecorations(earned));
      if (expected.includes(id)) {
        assert.notStrictEqual(next, layout);
        assert.deepEqual(next, Array.from({ length: 9 }, (_, cell) => cell === index ? id : null));
      } else assert.strictEqual(next, layout);
    }
    assert.deepEqual(availableDecorations(earned), expected);
  }
});

test('奖励仅接受严格字符串，不接受对象、原型名或字符串强转', () => {
  const dirty = Object.freeze(['sun', 'sprout', 'team', new String('kitchen'), ['train'], { toString: () => 'garden' }, '__proto__', 'constructor', null, 0, 'TEAM']);
  assert.deepEqual(availableDecorations(dirty as readonly string[]), [...basics, 'team']);
  for (const invalid of [null, undefined, 'kitchen', {}, new Set(['kitchen'])]) {
    assert.deepEqual(availableDecorations(invalid as readonly string[]), basics);
  }
  const inherited = Array<string>(1);
  Object.setPrototypeOf(inherited, Object.assign(Object.create(Array.prototype), { 0: 'kitchen' }));
  assert.deepEqual(availableDecorations(inherited), basics);
});

test('恢复始终返回新九格，缺失/非数组/错误长度全部归空', () => {
  for (const raw of [undefined, null, {}, 'sprout', Array(8).fill('sprout'), Array(10).fill('sprout'), { length: 9, 0: 'sprout' }]) {
    const first = normalizeGarden(raw, rewards);
    assert.deepEqual(first, empty());
    assert.notStrictEqual(first, normalizeGarden(raw, rewards));
  }
  const raw = Object.freeze([...all, null, 'sprout']);
  const next = normalizeGarden(raw, rewards);
  assert.deepEqual(next, raw);
  assert.notStrictEqual(next, raw);
  assert.deepEqual(raw, [...all, null, 'sprout']);
});

test('恢复逐格保留合法材料，只清除未知、未获奖励、稀疏或脏值', () => {
  const raw = Object.freeze(['sprout', 'kitchen', 'train', new String('tree'), ['sun'], '__proto__', undefined, null, 'team']);
  assert.deepEqual(normalizeGarden(raw, ['team']), ['sprout', null, null, null, null, null, null, null, 'team']);
  assert.deepEqual(normalizeGarden(Object.freeze(Array(9).fill('garden')), []), empty());
  assert.deepEqual(normalizeGarden(Object.freeze(Array(9).fill('garden')), ['garden']), Array(9).fill('garden'));
  const sparse = Array(9);
  sparse[4] = 'tree';
  Object.setPrototypeOf(sparse, Object.assign(Object.create(Array.prototype), { 0: 'sun' }));
  assert.deepEqual(normalizeGarden(sparse, []), [null, null, null, null, 'tree', null, null, null, null]);
  assert.equal(Object.prototype.hasOwnProperty.call(sparse, 0), false);
});

test('重复摆放、覆盖和取回只改目标格，冻结输入不变且无变化同引用', () => {
  const available = Object.freeze([...all]);
  let layout = Object.freeze(empty());
  assert.strictEqual(reduceGarden(layout, Object.freeze(place(0, null)), available), layout);
  for (const id of all) {
    for (let index = 0; index < 9; index++) {
      const before = [...layout];
      const next = reduceGarden(layout, Object.freeze(place(index, id)), available);
      assert.deepEqual(layout, before);
      assert.equal(next[index], id);
      for (let other = 0; other < 9; other++) if (other !== index) assert.equal(next[other], before[other]);
      assert.strictEqual(reduceGarden(next, place(index, id), available), next);
      layout = Object.freeze(next);
    }
    assert.deepEqual(layout, Array(9).fill(id));
  }
  for (let index = 0; index < 9; index++) {
    const before = [...layout];
    const next = reduceGarden(layout, place(index, null), available);
    assert.notStrictEqual(next, layout);
    assert.deepEqual(layout, before);
    assert.equal(next[index], null);
    assert.strictEqual(reduceGarden(next, place(index, null), available), next);
    layout = Object.freeze(next);
  }
  assert.deepEqual(layout, empty());
  assert.deepEqual(available, all);
});

test('拒绝非法action、索引、ID及继承字段，均返回原引用', () => {
  const layout = Object.freeze(empty());
  const invalid: unknown[] = [undefined, null, [], 'place', 1, {}, { type: 'take', index: 0, decoration: null }, { type: '__proto__', index: 0, decoration: null }, { index: 0, decoration: 'sun' }, { type: 'place', decoration: 'sun' }, { type: 'place', index: 0 }, Object.create(place(0, 'sun')), Object.assign([], place(0, 'sun'))];
  for (const index of [-1, 9, 0.5, NaN, Infinity, -Infinity, '0', null, undefined, {}, [], new Number(0)]) invalid.push({ type: 'place', index, decoration: 'sun' });
  for (const decoration of ['__proto__', 'constructor', 'toString', 'unknown', '', undefined, 0, false, {}, ['sun'], new String('sun')]) invalid.push({ type: 'place', index: 0, decoration });
  for (const field of ['type', 'index', 'decoration']) {
    const action = place(0, 'sun');
    const own = { ...action } as Record<string, unknown>;
    delete own[field];
    invalid.push(Object.assign(Object.create({ [field]: action[field as keyof GardenAction] }), own));
  }
  for (const action of invalid) assert.strictEqual(reduceGarden(layout, action as GardenAction, all), layout);
});

test('运行时脏布局与无效可用材料不能绕过校验，九格每格都校验', () => {
  const invalid: unknown[] = [null, undefined, {}, 'garden', Array(8).fill(null), Array(10).fill(null), Array(9), { length: 9 }];
  for (let index = 0; index < 9; index++) for (const cell of ['unknown', '__proto__', new String('sun'), undefined, 0, {}, ['sun'], 'team']) {
    const layout = [...empty()] as unknown[];
    layout[index] = cell;
    invalid.push(Object.freeze(layout));
  }
  const inherited = Array(9);
  Object.setPrototypeOf(inherited, Object.assign(Object.create(Array.prototype), Object.fromEntries(Array.from({ length: 9 }, (_, index) => [index, null]))));
  invalid.push(inherited);
  for (const layout of invalid) assert.strictEqual(reduceGarden(layout as GardenLayout, place(0, 'sun'), basics), layout);
  const layout = Object.freeze(empty());
  for (const available of [undefined, null, {}, 'sun', ['__proto__'], [new String('sun')], [['sun']]]) {
    assert.strictEqual(reduceGarden(layout, place(0, 'sun'), available as readonly DecorationId[]), layout);
  }
  assert.strictEqual(reduceGarden(layout, place(0, '__proto__' as DecorationId), ['__proto__' as DecorationId]), layout);
});
