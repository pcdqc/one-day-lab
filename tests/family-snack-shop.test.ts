import assert from 'node:assert/strict';
import test from 'node:test';
import { createSnackShop, reduceSnackShop, snackShopView } from '../packages/family/snack-shop.ts';
import type { SnackFood, SnackShopAction, SnackShopState } from '../packages/family/snack-shop.ts';

function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}
function recipe(...foods: SnackFood[]): SnackShopState {
  return foods.reduce((state, food) => reduceSnackShop(freeze(state), { type: 'add', food }), createSnackShop());
}

test('空台独立、最多三份；取回按索引保留真实加入顺序', () => {
  const empty = freeze(createSnackShop());
  assert.deepEqual(empty, { phase: 'editing', recipe: [], method: null, consumed: 0 });
  assert.notStrictEqual(createSnackShop().recipe, empty.recipe);
  assert.deepEqual(snackShopView(empty), { recipe: [], remaining: [], total: 0, remainingCount: 0, fillPercent: 0, mashColors: [] });
  assert.strictEqual(reduceSnackShop(empty, { type: 'make', method: 'skewer' }), empty);
  assert.strictEqual(reduceSnackShop(empty, { type: 'make', method: 'mash' }), empty);
  const full = freeze(recipe('strawberry', 'apple', 'strawberry'));
  assert.strictEqual(reduceSnackShop(full, { type: 'add', food: 'apple' }), full);
  const removed = reduceSnackShop(full, { type: 'remove', index: 1 });
  assert.deepEqual(removed.recipe, ['strawberry', 'strawberry']);
  const appended = reduceSnackShop(freeze(removed), { type: 'add', food: 'apple' });
  assert.deepEqual(appended.recipe, ['strawberry', 'strawberry', 'apple']);
  assert.deepEqual(full.recipe, ['strawberry', 'apple', 'strawberry']);
});

test('串先制作再送出；每口移除实际取食端，最后保留空签且不自动重开', () => {
  const authored = freeze(recipe('apple', 'strawberry', 'apple'));
  const ready = freeze(reduceSnackShop(authored, { type: 'make', method: 'skewer' }));
  assert.deepEqual(ready, { phase: 'ready', recipe: ['apple', 'strawberry', 'apple'], method: 'skewer', consumed: 0 });
  assert.strictEqual(ready.recipe, authored.recipe);
  assert.strictEqual(reduceSnackShop(ready, { type: 'taste' }), ready);
  let served = freeze(reduceSnackShop(ready, { type: 'serve' }));
  assert.equal(served.phase, 'served');
  const initialView = snackShopView(served);
  assert.deepEqual(initialView.recipe, [
    { key: 0, index: 0, food: 'apple', icon: '🍎', name: '苹果' },
    { key: 1, index: 1, food: 'strawberry', icon: '🍓', name: '草莓' },
    { key: 2, index: 2, food: 'apple', icon: '🍎', name: '苹果' },
  ]);
  served = freeze(reduceSnackShop(served, { type: 'taste' }));
  assert.equal(served.phase, 'served');
  assert.equal(served.consumed, 1);
  assert.deepEqual(snackShopView(served).remaining, initialView.recipe.slice(1));
  served = freeze(reduceSnackShop(served, { type: 'taste' }));
  assert.deepEqual(snackShopView(served).remaining, [initialView.recipe[2]]);
  const finished = freeze(reduceSnackShop(served, { type: 'taste' }));
  assert.deepEqual(finished, { phase: 'finished', recipe: authored.recipe, method: 'skewer', consumed: 3 });
  assert.deepEqual(snackShopView(finished).remaining, []);
  assert.equal(snackShopView(finished).remainingCount, 0);
  assert.equal(snackShopView(finished).fillPercent, 0);
  assert.strictEqual(reduceSnackShop(finished, { type: 'taste' }), finished);
});

test('果泥杯按总份下降到空杯，原配色构成不随取食次序改变', () => {
  const made = reduceSnackShop(recipe('strawberry', 'apple'), { type: 'make', method: 'mash' });
  const served = freeze(reduceSnackShop(made, { type: 'serve' }));
  const colors = [
    { key: 0, food: 'strawberry', color: '#c94d66' },
    { key: 1, food: 'apple', color: '#ed8554' },
  ];
  assert.equal(snackShopView(served).fillPercent, 100);
  const tasted = freeze(reduceSnackShop(served, { type: 'taste' }));
  assert.equal(tasted.method, 'mash');
  assert.equal(tasted.phase, 'served');
  assert.equal(snackShopView(tasted).fillPercent, 50);
  assert.equal(snackShopView(tasted).remainingCount, 1);
  assert.deepEqual(snackShopView(tasted).mashColors, colors);
  const finished = freeze(reduceSnackShop(tasted, { type: 'taste' }));
  assert.equal(finished.phase, 'finished');
  assert.equal(snackShopView(finished).fillPercent, 0);
  assert.deepEqual(snackShopView(finished).mashColors, colors);
  assert.equal(snackShopView(finished).total, 2);
  const single = reduceSnackShop(reduceSnackShop(recipe('apple'), { type: 'make', method: 'mash' }), { type: 'serve' });
  assert.equal(reduceSnackShop(single, { type: 'taste' }).phase, 'finished');
});

test('成品各阶段重做保原配料，回工作台后才能改配料并换做法', () => {
  const ready = reduceSnackShop(recipe('apple', 'strawberry'), { type: 'make', method: 'skewer' });
  const tasted = reduceSnackShop(reduceSnackShop(ready, { type: 'serve' }), { type: 'taste' });
  const finished = reduceSnackShop(tasted, { type: 'taste' });
  for (const state of [ready, tasted, finished]) {
    const edited = freeze(reduceSnackShop(freeze(state), { type: 'remake' }));
    assert.deepEqual(edited, { phase: 'editing', recipe: ['apple', 'strawberry'], method: null, consumed: 0 });
    assert.strictEqual(edited.recipe, state.recipe);
    assert.strictEqual(reduceSnackShop(edited, { type: 'remake' }), edited);
    const changed = reduceSnackShop(edited, { type: 'remove', index: 0 });
    const remade = reduceSnackShop(changed, { type: 'make', method: 'mash' });
    assert.deepEqual(remade, { phase: 'ready', recipe: ['strawberry'], method: 'mash', consumed: 0 });
    assert.equal(snackShopView(remade).fillPercent, 100);
  }
});

test('越阶段与非法动作同引用，冻结输入及投影均不修改作品', () => {
  const editing = recipe('strawberry', 'apple');
  const ready = reduceSnackShop(editing, { type: 'make', method: 'mash' });
  const served = reduceSnackShop(ready, { type: 'serve' });
  const finished = reduceSnackShop(reduceSnackShop(served, { type: 'taste' }), { type: 'taste' });
  const invalid: unknown[] = [
    null, undefined, [], {}, { type: 'unknown' }, Object.create({ type: 'taste' }),
    { type: 'add', food: 'pear' }, { type: 'add', food: ['apple'] }, { type: 'add' },
    { type: 'make', method: 'blend' }, { type: 'make', method: new String('mash') }, { type: 'make' },
    { type: 'remove' }, ...[-1, 2, 3, 0.5, NaN, Infinity, '0', null].map(index => ({ type: 'remove', index })),
    Object.assign(Object.create({ food: 'apple' }), { type: 'add' }),
  ];
  for (const state of [editing, ready, served, finished]) {
    freeze(state);
    const before = JSON.stringify(state);
    for (const action of invalid) assert.strictEqual(reduceSnackShop(state, action as SnackShopAction), state);
    snackShopView(state);
    assert.equal(JSON.stringify(state), before);
  }
  for (const state of [ready, served, finished]) {
    for (const action of [{ type: 'add', food: 'apple' }, { type: 'remove', index: 0 }, { type: 'make', method: 'skewer' }] as const) {
      assert.strictEqual(reduceSnackShop(state, freeze(action)), state);
    }
  }
  for (const state of [editing, served, finished]) assert.strictEqual(reduceSnackShop(state, { type: 'serve' }), state);
  assert.strictEqual(reduceSnackShop(editing, { type: 'taste' }), editing);
  const valid = freeze({ type: 'add', food: 'apple' } as const);
  assert.deepEqual(reduceSnackShop(freeze(createSnackShop()), valid).recipe, ['apple']);
  assert.deepEqual(valid, { type: 'add', food: 'apple' });
});
