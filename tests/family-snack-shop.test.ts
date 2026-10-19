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
function pressAll(state: SnackShopState): SnackShopState {
  return state.recipe.reduce((current, food, index) => reduceSnackShop(freeze(current), { type: 'press', index, food }), state);
}
function recipe(...foods: SnackFood[]): SnackShopState {
  return foods.reduce((state, food) => reduceSnackShop(freeze(state), { type: 'add', food }), createSnackShop());
}

test('空台独立、最多三份；取回按索引保留真实加入顺序', () => {
  const empty = freeze(createSnackShop());
  assert.deepEqual(empty, { phase: 'editing', recipe: [], method: null, consumed: 0, pressedIndices: [] });
  assert.notStrictEqual(createSnackShop().recipe, empty.recipe);
  assert.deepEqual(snackShopView(empty), { recipe: [], remaining: [], total: 0, remainingCount: 0, fillPercent: 0, mashColors: [], makingPieces: [], makingColors: [], makingPercent: 0 });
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
  assert.deepEqual(ready, { phase: 'ready', recipe: ['apple', 'strawberry', 'apple'], method: 'skewer', consumed: 0, pressedIndices: [] });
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
  assert.deepEqual(finished, { phase: 'finished', recipe: authored.recipe, method: 'skewer', consumed: 3, pressedIndices: [] });
  assert.deepEqual(snackShopView(finished).remaining, []);
  assert.equal(snackShopView(finished).remainingCount, 0);
  assert.equal(snackShopView(finished).fillPercent, 0);
  assert.strictEqual(reduceSnackShop(finished, { type: 'taste' }), finished);
});

test('果泥杯按总份下降到空杯，原配色构成不随取食次序改变', () => {
  const made = pressAll(reduceSnackShop(recipe('strawberry', 'apple'), { type: 'make', method: 'mash' }));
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
  const single = reduceSnackShop(pressAll(reduceSnackShop(recipe('apple'), { type: 'make', method: 'mash' })), { type: 'serve' });
  assert.equal(reduceSnackShop(single, { type: 'taste' }).phase, 'finished');
});

test('成品各阶段重做保原配料，回工作台后才能改配料并换做法', () => {
  const ready = reduceSnackShop(recipe('apple', 'strawberry'), { type: 'make', method: 'skewer' });
  const tasted = reduceSnackShop(reduceSnackShop(ready, { type: 'serve' }), { type: 'taste' });
  const finished = reduceSnackShop(tasted, { type: 'taste' });
  for (const state of [ready, tasted, finished]) {
    const edited = freeze(reduceSnackShop(freeze(state), { type: 'remake' }));
    assert.deepEqual(edited, { phase: 'editing', recipe: ['apple', 'strawberry'], method: null, consumed: 0, pressedIndices: [] });
    assert.strictEqual(edited.recipe, state.recipe);
    assert.strictEqual(reduceSnackShop(edited, { type: 'remake' }), edited);
    const changed = reduceSnackShop(edited, { type: 'remove', index: 0 });
    const remade = pressAll(reduceSnackShop(changed, { type: 'make', method: 'mash' }));
    assert.deepEqual(remade, { phase: 'ready', recipe: ['strawberry'], method: 'mash', consumed: 0, pressedIndices: [0] });
    assert.equal(snackShopView(remade).fillPercent, 100);
  }
});

test('越阶段与非法动作同引用，冻结输入及投影均不修改作品', () => {
  const editing = recipe('strawberry', 'apple');
  const making = reduceSnackShop(editing, { type: 'make', method: 'mash' });
  const ready = pressAll(making);
  const served = reduceSnackShop(ready, { type: 'serve' });
  const finished = reduceSnackShop(reduceSnackShop(served, { type: 'taste' }), { type: 'taste' });
  const invalid: unknown[] = [
    null, undefined, [], {}, { type: 'unknown' }, Object.create({ type: 'taste' }),
    { type: 'add', food: 'pear' }, { type: 'add', food: ['apple'] }, { type: 'add' },
    { type: 'make', method: 'blend' }, { type: 'make', method: new String('mash') }, { type: 'make' },
    { type: 'remove' }, ...[-1, 2, 3, 0.5, NaN, Infinity, '0', null].map(index => ({ type: 'remove', index })),
    Object.assign(Object.create({ food: 'apple' }), { type: 'add' }),
  ];
  for (const state of [editing, making, ready, served, finished]) {
    freeze(state);
    const before = JSON.stringify(state);
    for (const action of invalid) assert.strictEqual(reduceSnackShop(state, action as SnackShopAction), state);
    snackShopView(state);
    assert.equal(JSON.stringify(state), before);
  }
  for (const state of [making, ready, served, finished]) {
    for (const action of [{ type: 'add', food: 'apple' }, { type: 'remove', index: 0 }, { type: 'make', method: 'skewer' }] as const) {
      assert.strictEqual(reduceSnackShop(state, freeze(action)), state);
    }
  }
  for (const state of [editing, making, served, finished]) assert.strictEqual(reduceSnackShop(state, { type: 'serve' }), state);
  assert.strictEqual(reduceSnackShop(editing, { type: 'taste' }), editing);
  const valid = freeze({ type: 'add', food: 'apple' } as const);
  assert.deepEqual(reduceSnackShop(freeze(createSnackShop()), valid).recipe, ['apple']);
  assert.deepEqual(valid, { type: 'add', food: 'apple' });
});

test('三份先压中间苹果：只改变对应实物和颜色，制作进度与消费投影独立', () => {
  const editing = freeze(recipe('strawberry', 'apple', 'strawberry'));
  const making = freeze(reduceSnackShop(editing, { type: 'make', method: 'mash' }));
  assert.equal(making.phase, 'making');
  assert.deepEqual(making.pressedIndices, []);
  assert.equal(snackShopView(making).makingPercent, 0);
  assert.deepEqual(snackShopView(making).makingColors, []);
  const before = JSON.stringify(making);
  const action = freeze({ type: 'press', index: 1, food: 'apple' } as const);
  const pressed = freeze(reduceSnackShop(making, action));
  assert.equal(pressed.phase, 'making');
  assert.strictEqual(pressed.recipe, editing.recipe);
  assert.deepEqual(pressed.pressedIndices, [1]);
  assert.equal(pressed.consumed, 0);
  const view = snackShopView(pressed);
  assert.deepEqual(view.makingPieces, [
    { key: 0, index: 0, food: 'strawberry', icon: '🍓', name: '草莓', pressed: false, color: '#c94d66' },
    { key: 1, index: 1, food: 'apple', icon: '🍎', name: '苹果', pressed: true, color: '#ed8554' },
    { key: 2, index: 2, food: 'strawberry', icon: '🍓', name: '草莓', pressed: false, color: '#c94d66' },
  ]);
  assert.deepEqual(view.makingColors, [{ key: 1, food: 'apple', color: '#ed8554' }]);
  assert.equal(view.makingPercent, 1 / 3 * 100);
  assert.deepEqual(view.recipe, snackShopView(editing).recipe);
  assert.deepEqual(view.remaining, view.recipe);
  assert.equal(view.total, 3);
  assert.equal(view.remainingCount, 3);
  assert.equal(view.fillPercent, 100);
  assert.deepEqual(view.mashColors, snackShopView(editing).mashColors);
  assert.strictEqual(reduceSnackShop(pressed, action), pressed);
  assert.equal(JSON.stringify(making), before);
  assert.deepEqual(action, { type: 'press', index: 1, food: 'apple' });
});

test('任意压序按原索引区分同名水果，只有末份主动压下才成品', () => {
  const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (const order of orders) {
    const authored = freeze(recipe('strawberry', 'apple', 'strawberry'));
    let state = freeze(reduceSnackShop(authored, { type: 'make', method: 'mash' }));
    for (const [step, index] of order.entries()) {
      assert.strictEqual(reduceSnackShop(state, { type: 'serve' }), state);
      assert.strictEqual(reduceSnackShop(state, { type: 'taste' }), state);
      state = freeze(reduceSnackShop(state, { type: 'press', index, food: authored.recipe[index] }));
      assert.equal(state.phase, step === 2 ? 'ready' : 'making');
      assert.equal(state.consumed, 0);
      assert.strictEqual(state.recipe, authored.recipe);
      assert.deepEqual(state.pressedIndices, order.slice(0, step + 1));
      assert.deepEqual(snackShopView(state).makingColors.map(piece => piece.key), order.slice(0, step + 1));
      assert.deepEqual(snackShopView(state).makingPieces.map(piece => piece.pressed),
        [0, 1, 2].map(key => order.slice(0, step + 1).includes(key)));
    }
    const served = freeze(reduceSnackShop(state, { type: 'serve' }));
    const tasted = freeze(reduceSnackShop(served, { type: 'taste' }));
    const finished = freeze(reduceSnackShop(reduceSnackShop(tasted, { type: 'taste' }), { type: 'taste' }));
    for (const current of [state, served, tasted, finished]) {
      const view = snackShopView(current);
      assert.equal(view.makingPercent, 100);
      assert.equal(view.fillPercent, (3 - current.consumed) / 3 * 100);
      assert.deepEqual(view.remaining, view.recipe.slice(current.consumed));
      assert.deepEqual(view.mashColors, snackShopView(authored).mashColors);
      assert.strictEqual(reduceSnackShop(current, { type: 'press', index: 0, food: 'strawberry' }), current);
    }
  }
});

test('非法压制同引用；半途换做法清制作进度并保原序制作串', () => {
  const editing = freeze(recipe('strawberry', 'apple', 'strawberry'));
  const making = freeze(reduceSnackShop(editing, { type: 'make', method: 'mash' }));
  const invalid: unknown[] = [
    { type: 'press' }, { type: 'press', index: 0 }, { type: 'press', food: 'strawberry' },
    { type: 'press', index: 1, food: 'strawberry' }, { type: 'press', index: 0, food: 'apple' },
    { type: 'press', index: 0, food: 'pear' }, { type: 'press', index: 0, food: new String('strawberry') },
    ...[-1, 3, 0.5, NaN, Infinity, '0', null].map(index => ({ type: 'press', index, food: 'strawberry' })),
    Object.assign(Object.create({ index: 0 }), { type: 'press', food: 'strawberry' }),
    Object.assign(Object.create({ food: 'strawberry' }), { type: 'press', index: 0 }),
  ];
  const partial = freeze(reduceSnackShop(making, { type: 'press', index: 2, food: 'strawberry' }));
  for (const state of [making, partial]) {
    const before = JSON.stringify(state);
    for (const action of invalid) assert.strictEqual(reduceSnackShop(state, action as SnackShopAction), state);
    assert.strictEqual(reduceSnackShop(state, { type: 'taste' }), state);
    assert.equal(JSON.stringify(state), before);
  }
  assert.strictEqual(reduceSnackShop(editing, { type: 'press', index: 0, food: 'strawberry' }), editing);
  const remade = freeze(reduceSnackShop(partial, { type: 'remake' }));
  assert.deepEqual(remade, { phase: 'editing', recipe: ['strawberry', 'apple', 'strawberry'], method: null, consumed: 0, pressedIndices: [] });
  assert.strictEqual(remade.recipe, partial.recipe);
  assert.deepEqual(partial.pressedIndices, [2]);
  assert.equal(snackShopView(remade).makingPercent, 0);
  assert.deepEqual(snackShopView(remade).makingColors, []);
  assert.ok(snackShopView(remade).makingPieces.every(piece => !piece.pressed));
  const skewer = freeze(reduceSnackShop(remade, { type: 'make', method: 'skewer' }));
  assert.equal(skewer.phase, 'ready');
  assert.deepEqual(skewer.pressedIndices, []);
  assert.deepEqual(snackShopView(skewer).recipe.map(piece => piece.food), ['strawberry', 'apple', 'strawberry']);
  assert.strictEqual(reduceSnackShop(skewer, { type: 'press', index: 0, food: 'strawberry' }), skewer);
});
