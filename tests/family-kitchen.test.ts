import assert from 'node:assert/strict';
import test from 'node:test';
import { createKitchen, kitchenFeedback, makeKitchenTasks, reduceKitchen } from '../packages/family/kitchen.ts';
import type { Counts, FoodId, GuestId, KitchenAction, KitchenLevel, KitchenState, KitchenTask, Orders } from '../packages/family/kitchen.ts';

const guests = ['rabbit', 'bear'] as const;
const foods = ['apple', 'strawberry'] as const;
type Vector = readonly [number, number];
const simple: readonly Vector[] = [[0, 1], [0, 2], [1, 0], [2, 0]];
const complex: readonly Vector[] = [[0, 2], [0, 3], [1, 1], [1, 2], [2, 0], [2, 1], [3, 0]];
const count = ([apple, strawberry]: Vector): Counts => ({ apple, strawberry });
const vector = (value: Counts): Vector => [value.apple, value.strawberry];
const key = (orders: Orders): string => JSON.stringify([vector(orders.rabbit), vector(orders.bear)]);
const mixed = (v: Vector): boolean => v[0] !== 0 && v[1] !== 0;
const equal = (a: Vector, b: Vector): boolean => a[0] === b[0] && a[1] === b[1];
function referencePool(level: KitchenLevel): Orders[] {
  const result: Orders[] = [];
  for (const a of level === 1 ? simple : complex) for (const b of level === 1 ? simple : complex) {
    const valid = level === 1 ? (a[0] === 0) !== (b[0] === 0) : !equal(a, b) && (mixed(a) || mixed(b));
    if (valid) {
      const orders = { rabbit: count(a), bear: count(b) };
      if (level !== 3 || referenceChanges(orders).length > 0) result.push(orders);
    }
  }
  return result;
}
// 独立列出替后可能配方，再按两个分量差恰好±1判断；不用实施模块的候选函数。
function referenceChanges(orders: Orders): NonNullable<KitchenTask['changedOrder']>[] {
  const result: NonNullable<KitchenTask['changedOrder']>[] = [];
  for (const guest of guests) for (const target of complex) {
    const before = vector(orders[guest]);
    if (Math.abs(target[0] - before[0]) !== 1 || target[0] + target[1] !== before[0] + before[1]) continue;
    const other = vector(orders[guest === 'rabbit' ? 'bear' : 'rabbit']);
    if (!equal(target, other) && (mixed(target) || mixed(other))) result.push({ guest, order: count(target) });
  }
  return result;
}
function task(orders: Orders, level: KitchenLevel = 2, changedOrder: KitchenTask['changedOrder'] = null): KitchenTask {
  return { rules: 2, level, orders, changedOrder };
}
const sample = task({ rabbit: count([1, 2]), bear: count([2, 0]) });
function start(value: KitchenTask = sample): KitchenState {
  const state = createKitchen(value);
  assert.ok(state);
  return state;
}
function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const nested of Object.values(value)) deepFreeze(nested);
    Object.freeze(value);
  }
  return value;
}
function fill(state: KitchenState, orders: Orders): KitchenState {
  let current = state;
  for (const guest of guests) {
    current = reduceKitchen(current, { type: 'select', guest });
    for (const food of foods) for (let i = 0; i < orders[guest][food]; i++) current = reduceKitchen(current, { type: 'add', guest, food });
  }
  return current;
}

test('独立穷举有序池8/30/26、全部合法改单，以及全部非候选替代', () => {
  for (const [level, size] of [[1, 8], [2, 30], [3, 26]] as const) {
    const pool = referencePool(level);
    assert.equal(pool.length, size);
    for (const orders of pool) {
      const changes = referenceChanges(orders);
      if (level === 3) {
        for (const change of changes) {
          const state = start(deepFreeze(task(orders, level, change)));
          const next = reduceKitchen(state, { type: 'changeOrder' });
          assert.deepEqual(kitchenFeedback(next).orders, { ...orders, [change.guest]: change.order });
          assert.deepEqual(state.task.orders, orders);
        }
        for (const guest of guests) for (let apple = 0; apple <= 4; apple++) for (let strawberry = 0; strawberry <= 4; strawberry++) {
          const order = { apple, strawberry };
          const valid = changes.some(change => change.guest === guest && equal(vector(change.order), vector(order)));
          assert.equal(createKitchen(task(orders, level, { guest, order })) !== null, valid);
        }
      } else {
        assert.ok(createKitchen(task(orders, level)));
        assert.equal(createKitchen(task(orders, level, changes[0] ?? { guest: 'rabbit', order: count([1, 1]) })), null);
      }
    }
  }
  const expected = [referencePool(1), referencePool(2), referencePool(3)].map(pool => new Set(pool.map(key)));
  // 包括空配方、总量超限、同配方和同种食物；构造器必须恰好接受有限池。
  for (let ra = 0; ra <= 4; ra++) for (let rs = 0; rs <= 4; rs++) for (let ba = 0; ba <= 4; ba++) for (let bs = 0; bs <= 4; bs++) {
    const orders = { rabbit: count([ra, rs]), bear: count([ba, bs]) };
    for (const level of [1, 2, 3] as const) {
      const changedOrder = level === 3 ? referenceChanges(orders)[0] ?? null : null;
      assert.equal(createKitchen(task(orders, level, changedOrder)) !== null, expected[level - 1].has(key(orders)));
    }
  }
});

// 独立Python整数LCG参考计算的固定夹具：显式配方列表、整数mod 2^32，未调用实施函数。
// 每行前四数为兔/熊apple、strawberry；第三档再附guest(0兔1熊)与替后两个分量。
const fixed = [
  { level: 1, seed: 1, rows: [[0,1,1,0], [2,0,0,2], [0,2,1,0], [2,0,0,1], [0,2,2,0]] },
  { level: 1, seed: 999999999, rows: [[2,0,0,2], [0,1,1,0], [1,0,0,1], [0,2,1,0], [2,0,0,1]] },
  { level: 2, seed: 1, rows: [[1,1,2,1], [3,0,1,2], [1,2,3,0], [2,1,1,2], [0,3,1,1]] },
  { level: 2, seed: 999999999, rows: [[1,2,0,2], [0,2,2,1], [2,0,1,1], [2,0,2,1], [3,0,1,1]] },
  { level: 3, seed: 1, rows: [[1,1,1,2,1,0,3], [2,1,1,1,1,0,2], [0,3,1,1,0,1,2], [2,1,2,0,0,1,2], [2,1,3,0,0,1,2]] },
  { level: 3, seed: 999999999, rows: [[2,1,0,2,1,1,1], [1,1,3,0,1,2,1], [3,0,1,2,0,2,1], [1,2,2,1,0,0,3], [2,1,2,0,0,1,2]] },
];
test('固定seed消费映射：先方向、A/B洗牌、五题后才依序抽改单', () => {
  for (const fixture of fixed) {
    const expected = fixture.rows.map(row => task(
      { rabbit: count([row[0], row[1]]), bear: count([row[2], row[3]]) }, fixture.level as KitchenLevel,
      row.length === 7 ? { guest: guests[row[4]], order: count([row[5], row[6]]) } : null,
    ));
    assert.deepEqual(makeKitchenTasks(fixture.level, fixture.seed), expected);
  }
});

test('多seed生成始终合法、五题不重复且镜像方向交替，输入seed和level归一', () => {
  for (const level of [1, 2, 3] as const) {
    const expected = new Set(referencePool(level).map(key));
    const observed = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      const tasks = makeKitchenTasks(level, seed);
      assert.equal(tasks.length, 5);
      assert.equal(new Set(tasks.map(value => key(value.orders))).size, 5);
      const directions = tasks.map(({ orders }) => orders.rabbit.apple < orders.bear.apple || (orders.rabbit.apple === orders.bear.apple && orders.rabbit.strawberry < orders.bear.strawberry));
      for (let i = 0; i < 5; i++) {
        const value = tasks[i];
        assert.ok(createKitchen(value));
        assert.ok(expected.has(key(value.orders)));
        observed.add(key(value.orders));
        if (i) assert.notEqual(directions[i], directions[i - 1]);
      }
    }
    assert.deepEqual(observed, expected);
  }
  for (const level of [0, 4, -1, 1.5, NaN, Infinity]) assert.deepEqual(makeKitchenTasks(level, 1), makeKitchenTasks(1, 1));
  for (const seed of [0, NaN, Infinity, 4294967296]) assert.deepEqual(makeKitchenTasks(3, seed), makeKitchenTasks(3, 1));
  assert.deepEqual(makeKitchenTasks(2, -1), makeKitchenTasks(2, 4294967295));
  assert.deepEqual(makeKitchenTasks(2, 1.8), makeKitchenTasks(2, 1));
});

test('每客人每种分别核对：互换、同总量错食物均重试，错单保留两盘', () => {
  const initial = start();
  const swapped = fill(initial, { rabbit: sample.orders.bear, bear: sample.orders.rabbit });
  const checked = reduceKitchen(deepFreeze(swapped), { type: 'serveGuest', guest: 'bear' });
  assert.equal(checked.phase, 'edit');
  assert.deepEqual(checked.receipts, { rabbit: 'editing', bear: 'retry' });
  assert.strictEqual(checked.plates, swapped.plates);
  assert.deepEqual(kitchenFeedback(checked).guests.rabbit, { matched: false, missing: count([0, 2]), extra: count([1, 0]) });
  assert.deepEqual(kitchenFeedback(checked).guests.bear, { matched: false, missing: count([1, 0]), extra: count([0, 2]) });
  assert.strictEqual(reduceKitchen(checked, { type: 'serveGuest', guest: 'bear' }), checked);
  assert.strictEqual(reduceKitchen(checked, { type: 'serveGuest', guest: 'rabbit' }), checked);
  const bothRetry = reduceKitchen(reduceKitchen(checked, { type: 'select', guest: 'rabbit' }), { type: 'serveGuest', guest: 'rabbit' });
  assert.deepEqual(bothRetry.receipts, { rabbit: 'retry', bear: 'retry' });
  const wrong = fill(initial, { rabbit: count([2, 1]), bear: count([1, 1]) });
  assert.equal(reduceKitchen(wrong, { type: 'serveGuest', guest: 'bear' }).phase, 'edit');
  assert.equal(kitchenFeedback(wrong).matched, false);
});

test('双向先后主动送餐：摆对不自动收到，最终两人收到才锁定全部操作', () => {
  for (const first of guests) {
    const second = first === 'rabbit' ? 'bear' : 'rabbit';
    const matched = fill(start(), sample.orders);
    assert.equal(kitchenFeedback(matched).matched, true);
    assert.equal(matched.phase, 'edit');
    assert.deepEqual(matched.receipts, { rabbit: 'editing', bear: 'editing' });
    const selected = reduceKitchen(matched, { type: 'select', guest: first });
    assert.strictEqual(reduceKitchen(selected, { type: 'serveGuest', guest: second }), selected);
    const received = reduceKitchen(deepFreeze(selected), { type: 'serveGuest', guest: first });
    assert.equal(received.phase, 'edit');
    assert.equal(received.selected, null);
    assert.equal(received.receipts[first], 'received');
    assert.equal(received.receipts[second], 'editing');
    for (const action of [{ type: 'select', guest: first }, { type: 'add', guest: first, food: 'apple' }, { type: 'remove', guest: first, food: 'apple' }, { type: 'serveGuest', guest: first }] as const) assert.strictEqual(reduceKitchen(received, action), received);
    const served = reduceKitchen(reduceKitchen(received, { type: 'select', guest: second }), { type: 'serveGuest', guest: second });
    assert.equal(served.phase, 'served');
    assert.equal(served.selected, null);
    assert.deepEqual(served.receipts, { rabbit: 'received', bear: 'received' });
    for (const guest of guests) for (const action of [{ type: 'select', guest }, { type: 'add', guest, food: 'apple' }, { type: 'remove', guest, food: 'apple' }, { type: 'serveGuest', guest }, { type: 'takeBack', guest }, { type: 'changeOrder' }] as const) assert.strictEqual(reduceKitchen(deepFreeze(served), action), served);
  }
});

test('主动选盘、连续增减、容量4、按种取回非选盘，仅真实编辑清本客重试', () => {
  let state = start();
  assert.equal(state.selected, null);
  assert.deepEqual(state.receipts, { rabbit: 'editing', bear: 'editing' });
  assert.deepEqual(state.plates, { rabbit: count([0, 0]), bear: count([0, 0]) });
  assert.strictEqual(reduceKitchen(state, { type: 'add', guest: 'rabbit', food: 'apple' }), state);
  state = reduceKitchen(state, { type: 'select', guest: 'rabbit' });
  assert.strictEqual(reduceKitchen(state, { type: 'select', guest: 'rabbit' }), state);
  assert.strictEqual(reduceKitchen(state, { type: 'add', guest: 'bear', food: 'apple' }), state);
  for (const food of ['apple', 'strawberry', 'apple', 'strawberry'] as const) state = reduceKitchen(deepFreeze(state), { type: 'add', guest: 'rabbit', food });
  assert.deepEqual(state.plates.rabbit, count([2, 2]));
  state = reduceKitchen(state, { type: 'serveGuest', guest: 'rabbit' });
  assert.strictEqual(reduceKitchen(state, { type: 'add', guest: 'rabbit', food: 'apple' }), state);
  state = reduceKitchen(state, { type: 'select', guest: 'bear' });
  state = reduceKitchen(state, { type: 'serveGuest', guest: 'bear' });
  assert.deepEqual(state.receipts, { rabbit: 'retry', bear: 'retry' });
  assert.strictEqual(reduceKitchen(state, { type: 'remove', guest: 'bear', food: 'apple' }), state);
  state = reduceKitchen(deepFreeze(state), { type: 'remove', guest: 'rabbit', food: 'strawberry' });
  assert.equal(state.selected, 'bear');
  assert.deepEqual(state.receipts, { rabbit: 'editing', bear: 'retry' });
  assert.deepEqual(state.plates.rabbit, count([2, 1]));
  state = reduceKitchen(state, { type: 'remove', guest: 'rabbit', food: 'strawberry' });
  assert.deepEqual(state.plates.rabbit, count([2, 0]));
  assert.strictEqual(reduceKitchen(state, { type: 'remove', guest: 'rabbit', food: 'strawberry' }), state);
  state = reduceKitchen(state, { type: 'add', guest: 'bear', food: 'strawberry' });
  state = reduceKitchen(state, { type: 'add', guest: 'bear', food: 'strawberry' });
  assert.deepEqual(state.plates.bear, count([0, 2]));
  assert.deepEqual(state.receipts, { rabbit: 'editing', bear: 'editing' });
});

test('拿回来改保留食物并选中，独立保留另一位重试，摆对仍须重新送出', () => {
  for (const guest of guests) {
    const other = guest === 'rabbit' ? 'bear' : 'rabbit';
    let state = fill(start(), sample.orders);
    state = reduceKitchen(reduceKitchen(state, { type: 'select', guest }), { type: 'serveGuest', guest });
    state = reduceKitchen(state, { type: 'remove', guest: other, food: 'apple' });
    state = reduceKitchen(reduceKitchen(state, { type: 'select', guest: other }), { type: 'serveGuest', guest: other });
    assert.equal(state.receipts[other], 'retry');
    const taken = reduceKitchen(deepFreeze(state), { type: 'takeBack', guest });
    assert.strictEqual(taken.plates, state.plates);
    assert.strictEqual(taken.task, state.task);
    assert.equal(taken.selected, guest);
    assert.equal(taken.receipts[guest], 'editing');
    assert.equal(taken.receipts[other], 'retry');
    assert.equal(kitchenFeedback(taken).guests[guest].matched, true);
    assert.equal(taken.phase, 'edit');
    assert.strictEqual(reduceKitchen(taken, { type: 'takeBack', guest }), taken);
    const resent = reduceKitchen(deepFreeze(taken), { type: 'serveGuest', guest });
    assert.equal(resent.receipts[guest], 'received');
    assert.equal(resent.receipts[other], 'retry');
    assert.equal(resent.phase, 'edit');
  }
});

test('改单仅一次、只重置目标收到或重试，保留另一位选中与重试及两盘', () => {
  for (const guest of guests) {
    const other = guest === 'rabbit' ? 'bear' : 'rabbit';
    const value = task({ rabbit: count([1, 1]), bear: count([1, 2]) }, 3, { guest, order: guest === 'bear' ? count([0, 3]) : count([2, 0]) });
    const matched = fill(start(value), value.orders);
    let state = reduceKitchen(reduceKitchen(matched, { type: 'select', guest }), { type: 'serveGuest', guest });
    state = reduceKitchen(state, { type: 'remove', guest: other, food: 'apple' });
    state = reduceKitchen(reduceKitchen(state, { type: 'select', guest: other }), { type: 'serveGuest', guest: other });
    const changed = reduceKitchen(deepFreeze(state), { type: 'changeOrder' });
    assert.strictEqual(changed.plates, state.plates);
    assert.strictEqual(changed.task, state.task);
    assert.equal(changed.selected, other);
    assert.equal(changed.receipts[guest], 'editing');
    assert.equal(changed.receipts[other], 'retry');
    assert.equal(changed.orderChanged, true);
    assert.equal(changed.phase, 'edit');
    assert.strictEqual(reduceKitchen(changed, { type: 'changeOrder' }), changed);
    assert.deepEqual(changed.task.orders, value.orders);
    assert.equal(kitchenFeedback(changed).guests[guest].matched, false);
    let retry = reduceKitchen(reduceKitchen(start(value), { type: 'select', guest }), { type: 'serveGuest', guest });
    retry = reduceKitchen(retry, { type: 'changeOrder' });
    assert.equal(retry.receipts[guest], 'editing');
    // 改单命中尚未收到者，另一位已收到的盘和回执保持。
    const otherReceived = reduceKitchen(reduceKitchen(matched, { type: 'select', guest: other }), { type: 'serveGuest', guest: other });
    const targetRetry = reduceKitchen(reduceKitchen(reduceKitchen(otherReceived, { type: 'remove', guest, food: 'apple' }), { type: 'select', guest }), { type: 'serveGuest', guest });
    const changedRetry = reduceKitchen(deepFreeze(targetRetry), { type: 'changeOrder' });
    assert.equal(changedRetry.receipts[guest], 'editing');
    assert.equal(changedRetry.receipts[other], 'received');
    assert.equal(changedRetry.selected, guest);
    assert.strictEqual(changedRetry.plates, targetRetry.plates);
    const changedInitial = reduceKitchen(start(value), { type: 'changeOrder' });
    const after = fill(changedInitial, kitchenFeedback(changedInitial).orders);
    const first = reduceKitchen(reduceKitchen(after, { type: 'select', guest }), { type: 'serveGuest', guest });
    assert.equal(first.phase, 'edit');
    assert.equal(reduceKitchen(reduceKitchen(first, { type: 'select', guest: other }), { type: 'serveGuest', guest: other }).phase, 'served');
    // 可跳过改单，按原订单逐一送出；最终锁定也禁止改单。
    const originalFirst = reduceKitchen(matched, { type: 'serveGuest', guest: 'bear' });
    const originalServed = reduceKitchen(reduceKitchen(originalFirst, { type: 'select', guest: 'rabbit' }), { type: 'serveGuest', guest: 'rabbit' });
    assert.equal(originalServed.phase, 'served');
    assert.strictEqual(reduceKitchen(originalServed, { type: 'changeOrder' }), originalServed);
  }
  for (const level of [1, 2] as const) {
    const state = start(makeKitchenTasks(level, 1)[0]);
    assert.strictEqual(reduceKitchen(state, { type: 'changeOrder' }), state);
  }
});

test('构造器拒绝非法任务/计数/ID，显式字段必需，克隆每层以隔离外来修改', () => {
  const external = structuredClone(task({ rabbit: count([1, 1]), bear: count([1, 2]) }, 3, { guest: 'bear', order: count([0, 3]) }));
  const state = start(external);
  const snapshot = JSON.stringify(state);
  for (const [a, b] of [[state.task, external], [state.task.orders, external.orders], [state.task.orders.rabbit, external.orders.rabbit], [state.task.orders.bear, external.orders.bear], [state.task.changedOrder, external.changedOrder], [state.task.changedOrder!.order, external.changedOrder!.order]]) assert.notStrictEqual(a, b);
  (external.orders.rabbit as { apple: number }).apple = 99;
  (external.changedOrder!.order as { strawberry: number }).strawberry = 99;
  assert.equal(JSON.stringify(state), snapshot);
  const invalid: unknown[] = [null, undefined, [], 1, 'task', {}, { ...sample, rules: 1 }, { ...sample, level: '2' }, { ...sample, level: 0 }, { ...sample, changedOrder: undefined }, { ...sample, orders: [] }, { ...sample, orders: { rabbit: sample.orders.rabbit } }, { ...sample, level: 3 }, { ...sample, level: 3, changedOrder: { guest: '__proto__', order: count([1, 1]) } }];
  for (const bad of [-1, 0.5, Infinity, NaN, '1', null, [], {}]) invalid.push({ ...sample, orders: { ...sample.orders, rabbit: { apple: bad, strawberry: 2 } } });
  for (const bad of [[], {}, { apple: 1 }, { strawberry: 2 }, Object.create({ apple: 1, strawberry: 2 })]) invalid.push({ ...sample, orders: { ...sample.orders, rabbit: bad } });
  for (const guest of ['rabbit', 'bear', '__proto__', {}, 0, null, ['rabbit']]) {
    invalid.push({ ...sample, level: 3, changedOrder: { guest, order: count([1, 2]) } });
  }
  for (const value of invalid) assert.equal(createKitchen(value), null);
  assert.equal(createKitchen(Object.create(sample)), null);
});

test('非法action与ID、所有无变化返回同引用，所有操作均不修改冻结输入', () => {
  const initial = deepFreeze(start());
  const selected = deepFreeze(reduceKitchen(initial, { type: 'select', guest: 'rabbit' }));
  const checked = deepFreeze(reduceKitchen(selected, { type: 'serveGuest', guest: 'rabbit' }));
  const invalid: unknown[] = [null, undefined, [], 'serve', 1, {}, { type: 'serve' }, { type: 'unknown' }, { type: '__proto__' }, { type: {} }, { type: ['serve'] }, Object.assign([], { type: 'serve' }), Object.create({ type: 'serve' }), Object.assign(Object.create({ guest: 'rabbit' }), { type: 'select' }), Object.assign(Object.create({ guest: 'rabbit' }), { type: 'serveGuest' }), Object.assign(Object.create({ guest: 'rabbit' }), { type: 'takeBack' }), { type: 'serveGuest' }, { type: 'takeBack' }, Object.assign(Object.create({ guest: 'rabbit', food: 'apple' }), { type: 'add' })];
  for (const id of ['__proto__', 'constructor', 'toString', 0, 1, null, undefined, {}, [], ['rabbit'], new String('rabbit')]) {
    invalid.push({ type: 'serveGuest', guest: id }, { type: 'takeBack', guest: id }, { type: 'select', guest: id }, { type: 'add', guest: id, food: 'apple' }, { type: 'remove', guest: id, food: 'apple' });
  }
  for (const id of ['__proto__', 'constructor', 'pear', 0, null, undefined, {}, [], ['apple'], new String('apple')]) {
    invalid.push({ type: 'add', guest: 'rabbit', food: id }, { type: 'remove', guest: 'rabbit', food: id });
  }
  for (const state of [initial, selected, checked]) {
    const before = JSON.stringify(state);
    for (const action of invalid) assert.strictEqual(reduceKitchen(state, action as KitchenAction), state);
    for (const action of [{ type: 'select', guest: 'bear' }, { type: 'add', guest: 'rabbit', food: 'apple' }, { type: 'remove', guest: 'rabbit', food: 'apple' }, { type: 'serveGuest', guest: 'rabbit' }, { type: 'takeBack', guest: 'rabbit' }, { type: 'changeOrder' }] as const) {
      reduceKitchen(state, deepFreeze(action));
      assert.equal(JSON.stringify(state), before);
    }
  }
});
