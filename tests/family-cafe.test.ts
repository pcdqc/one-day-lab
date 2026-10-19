import assert from 'node:assert/strict';
import test from 'node:test';
import { cafeFeedback, createCafe, reduceCafe } from '../packages/family/cafe.ts';
import type { CafeAction, CafeRole, CafeState } from '../packages/family/cafe.ts';
import type { Counts, GuestId, Orders } from '../packages/family/kitchen.ts';

const guests = ['rabbit', 'bear'] as const;
const foods = ['apple', 'strawberry'] as const;
const roles = ['child', 'family'] as const;
const count = (apple: number, strawberry: number): Counts => ({ apple, strawberry });
const empty: Orders = { rabbit: count(0, 0), bear: count(0, 0) };
// 独立列举全部1–3份配方，避免借实施函数生成测试预期。
const recipes = [count(1, 0), count(0, 1), count(2, 0), count(1, 1), count(0, 2), count(3, 0), count(2, 1), count(1, 2), count(0, 3)];
const sample: Orders = { rabbit: count(1, 2), bear: count(2, 0) };
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}
function fill(state: CafeState, orders: Orders, first: GuestId = 'rabbit'): CafeState {
  let next = state;
  const second = first === 'rabbit' ? 'bear' : 'rabbit';
  for (const guest of [first, second] as const) {
    next = reduceCafe(freeze(next), { type: 'select', guest });
    for (const food of foods) for (let i = 0; i < orders[guest][food]; i++) next = reduceCafe(freeze(next), { type: 'add', guest, food });
  }
  return next;
}
function order(orders: Orders = sample, role: CafeRole = 'child'): CafeState {
  return fill(createCafe(role), orders);
}
function cook(orders: Orders = sample, role: CafeRole = 'child'): CafeState {
  return reduceCafe(reduceCafe(order(orders, role), { type: 'commit' }), { type: 'start' });
}
function serve(state: CafeState, guest: GuestId): CafeState {
  return reduceCafe(reduceCafe(freeze(state), { type: 'select', guest }), { type: 'serveGuest', guest });
}
function finish(state: CafeState): CafeState {
  return serve(serve(fill(state, state.orders), 'rabbit'), 'bear');
}

test('默认订单、角色归一与每次独立作品；角色只在编单时修改且保留作品', () => {
  const initial = createCafe();
  assert.deepEqual(initial, { orderer: 'child', phase: 'order', selected: 'rabbit', orders: empty, plates: empty, receipts: { rabbit: 'editing', bear: 'editing' }, help: false });
  assert.notStrictEqual(initial.orders, initial.plates);
  assert.notStrictEqual(initial.orders.rabbit, initial.orders.bear);
  assert.notStrictEqual(createCafe().orders.rabbit, initial.orders.rabbit);
  for (const invalid of [null, 0, '', 'adult', {}, ['family'], new String('family')]) assert.equal(createCafe(invalid as CafeRole).orderer, 'child');
  const authored = freeze(order());
  const changed = reduceCafe(authored, { type: 'role', role: 'family' });
  assert.equal(changed.orderer, 'family');
  assert.strictEqual(changed.orders, authored.orders);
  assert.strictEqual(changed.plates, authored.plates);
  assert.equal(changed.selected, authored.selected);
  assert.strictEqual(reduceCafe(changed, { type: 'role', role: 'family' }), changed);
});

test('9配方81有序对含同单、纯品、混合，两角色及双向编单/送出均主动交接收到', () => {
  assert.equal(recipes.length, 9);
  const pairs = new Set<string>();
  for (const rabbit of recipes) for (const bear of recipes) {
    const orders = { rabbit, bear };
    pairs.add(JSON.stringify(orders));
    for (const role of roles) for (const first of guests) {
      const second = first === 'rabbit' ? 'bear' : 'rabbit';
      const authored = fill(createCafe(role), orders, first);
      assert.deepEqual(authored.orders, orders);
      assert.equal(authored.phase, 'order');
      assert.equal(cafeFeedback(authored).ready, true);
      assert.strictEqual(reduceCafe(authored, { type: 'start' }), authored);
      const handed = reduceCafe(freeze(authored), { type: 'commit' });
      assert.equal(handed.phase, 'handoff');
      assert.equal(handed.selected, null);
      assert.equal(handed.orderer, role);
      assert.deepEqual(handed.orders, orders);
      assert.notStrictEqual(handed.orders, authored.orders);
      for (const guest of guests) assert.notStrictEqual(handed.orders[guest], authored.orders[guest]);
      assert.deepEqual(handed.plates, empty);
      assert.strictEqual(reduceCafe(handed, { type: 'serveGuest', guest: first }), handed);
      const cooking = reduceCafe(freeze(handed), { type: 'start' });
      assert.equal(cooking.phase, 'cook');
      assert.equal(cooking.selected, null);
      assert.deepEqual(cooking.plates, empty);
      assert.strictEqual(reduceCafe(cooking, { type: 'add', guest: first, food: 'apple' }), cooking);
      const matched = fill(cooking, orders, first);
      assert.equal(cafeFeedback(matched).matched, true);
      assert.equal(matched.phase, 'cook');
      assert.deepEqual(matched.receipts, { rabbit: 'editing', bear: 'editing' });
      const received = serve(matched, first);
      assert.equal(received.phase, 'cook');
      assert.equal(received.selected, null);
      assert.equal(received.receipts[first], 'received');
      assert.equal(received.receipts[second], 'editing');
      const served = serve(received, second);
      assert.equal(served.phase, 'served');
      assert.equal(served.selected, null);
      assert.deepEqual(served.receipts, { rabbit: 'received', bear: 'received' });
      assert.equal(served.orderer, role);
    }
  }
  assert.equal(pairs.size, 81);
});

test('编单每客上限3、空单不能交接，非选客可取回而不偷偷切换客人', () => {
  let state = createCafe();
  assert.strictEqual(reduceCafe(state, { type: 'commit' }), state);
  assert.strictEqual(reduceCafe(state, { type: 'remove', guest: 'rabbit', food: 'apple' }), state);
  assert.strictEqual(reduceCafe(state, { type: 'select', guest: 'rabbit' }), state);
  assert.strictEqual(reduceCafe(state, { type: 'add', guest: 'bear', food: 'apple' }), state);
  for (let i = 0; i < 3; i++) state = reduceCafe(freeze(state), { type: 'add', guest: 'rabbit', food: 'apple' });
  assert.deepEqual(state.orders.rabbit, count(3, 0));
  assert.strictEqual(reduceCafe(state, { type: 'add', guest: 'rabbit', food: 'strawberry' }), state);
  assert.strictEqual(reduceCafe(state, { type: 'commit' }), state);
  state = reduceCafe(state, { type: 'select', guest: 'bear' });
  state = reduceCafe(state, { type: 'remove', guest: 'rabbit', food: 'apple' });
  assert.equal(state.selected, 'bear');
  assert.deepEqual(state.orders.rabbit, count(2, 0));
  state = reduceCafe(state, { type: 'add', guest: 'bear', food: 'strawberry' });
  assert.equal(cafeFeedback(state).ready, true);
  state = reduceCafe(state, { type: 'remove', guest: 'bear', food: 'strawberry' });
  assert.equal(cafeFeedback(state).ready, false);
  assert.strictEqual(reduceCafe(state, { type: 'commit' }), state);
});

test('错送按种显示缺多并保留两盘，容量4与真实编辑仅清目标retry', () => {
  let state = fill(cook(), { rabbit: count(2, 1), bear: count(1, 1) });
  state = serve(serve(state, 'rabbit'), 'bear');
  assert.deepEqual(state.receipts, { rabbit: 'retry', bear: 'retry' });
  assert.deepEqual(cafeFeedback(state), {
    ready: true, matched: false,
    guests: { rabbit: { matched: false, missing: count(0, 1), extra: count(1, 0) }, bear: { matched: false, missing: count(1, 0), extra: count(0, 1) } },
  });
  assert.strictEqual(reduceCafe(state, { type: 'serveGuest', guest: 'bear' }), state);
  assert.strictEqual(reduceCafe(state, { type: 'serveGuest', guest: 'rabbit' }), state);
  const previous = state;
  state = reduceCafe(freeze(state), { type: 'remove', guest: 'rabbit', food: 'apple' });
  assert.strictEqual(state.orders, previous.orders);
  assert.strictEqual(state.plates.bear, previous.plates.bear);
  assert.deepEqual(state.receipts, { rabbit: 'editing', bear: 'retry' });
  assert.equal(state.selected, 'bear');
  state = reduceCafe(state, { type: 'add', guest: 'bear', food: 'apple' });
  state = reduceCafe(state, { type: 'add', guest: 'bear', food: 'apple' });
  assert.deepEqual(state.plates.bear, count(3, 1));
  assert.deepEqual(state.receipts, { rabbit: 'editing', bear: 'editing' });
  state = serve(state, 'bear');
  assert.strictEqual(reduceCafe(state, { type: 'add', guest: 'bear', food: 'apple' }), state);
  assert.notStrictEqual(reduceCafe(state, { type: 'remove', guest: 'rabbit', food: 'strawberry' }), state);
  state = reduceCafe(state, { type: 'remove', guest: 'bear', food: 'strawberry' });
  assert.deepEqual(state.plates.bear, count(3, 0));
  state = serve(state, 'bear');
  assert.strictEqual(reduceCafe(state, { type: 'remove', guest: 'bear', food: 'strawberry' }), state);
  assert.equal(state.receipts.bear, 'retry');
});

test('81配方对的所有合法替换原子保总数，满三份和未选客均可改且只复制目标路径', () => {
  let replacements = 0;
  for (const rabbit of recipes) for (const bear of recipes) for (const guest of guests) for (const from of foods) {
    const orders = { rabbit, bear };
    if (orders[guest][from] === 0) continue;
    const to = from === 'apple' ? 'strawberry' : 'apple';
    const other = guest === 'rabbit' ? 'bear' : 'rabbit';
    const state: CafeState = freeze({ ...order(orders, 'family'), selected: other, help: true });
    const before = JSON.stringify(state);
    const action = freeze({ type: 'replace', guest, from, to } as const);
    const changed = reduceCafe(state, action);
    const expected = { ...orders[guest], [from]: orders[guest][from] - 1, [to]: orders[guest][to] + 1 };
    assert.deepEqual(changed, { ...state, orders: { ...orders, [guest]: expected } });
    assert.equal(changed.orders[guest].apple + changed.orders[guest].strawberry, orders[guest].apple + orders[guest].strawberry);
    assert.notStrictEqual(changed, state);
    assert.notStrictEqual(changed.orders, state.orders);
    assert.notStrictEqual(changed.orders[guest], state.orders[guest]);
    assert.strictEqual(changed.orders[other], state.orders[other]);
    for (const field of ['plates', 'receipts', 'selected', 'orderer', 'phase', 'help'] as const) assert.strictEqual(changed[field], state[field]);
    assert.equal(JSON.stringify(state), before);
    assert.deepEqual(action, { type: 'replace', guest, from, to });
    replacements++;
  }
  assert.equal(replacements, 216);
});

test('替换只在编单生效，不需选客；交接、装盘、完成均同引用且不改盘或回执', () => {
  const authored = freeze({ ...order(), selected: null });
  const action = freeze({ type: 'replace', guest: 'rabbit', from: 'apple', to: 'strawberry' } as const);
  assert.deepEqual(reduceCafe(authored, action).orders.rabbit, count(0, 3));
  const handed = reduceCafe(authored, { type: 'commit' });
  const cooking = fill(reduceCafe(handed, { type: 'start' }), sample);
  const states = [handed, cooking, finish(reduceCafe(handed, { type: 'start' }))];
  assert.deepEqual(states.map(state => state.phase), ['handoff', 'cook', 'served']);
  for (const state of states) {
    freeze(state);
    const before = JSON.stringify(state);
    assert.strictEqual(reduceCafe(state, action), state);
    assert.equal(JSON.stringify(state), before);
  }
});

test('替换拒绝零来源、同物、缺失、非法及继承字段；无原型自有合法字段可用', () => {
  const state = freeze(order({ rabbit: count(3, 0), bear: count(0, 1) }));
  const valid = { type: 'replace', guest: 'rabbit', from: 'apple', to: 'strawberry' } as const;
  const invalid: unknown[] = [
    null, undefined, [], Object.assign([], valid), Object.create(valid),
    Object.assign(Object.create({ extra: true }), valid),
    { ...valid, from: 'strawberry', to: 'apple' }, { ...valid, to: 'apple' },
  ];
  for (const field of ['type', 'guest', 'from', 'to'] as const) {
    const missing: Record<string, unknown> = { ...valid };
    delete missing[field];
    invalid.push(missing, Object.assign(Object.create({ [field]: valid[field] }), missing));
    for (const value of [undefined, null, 0, {}, [], '__proto__', 'constructor', 'toString', ['apple'], new String(valid[field])]) invalid.push({ ...valid, [field]: value });
  }
  const before = JSON.stringify(state);
  for (const action of invalid) assert.strictEqual(reduceCafe(state, action as CafeAction), state);
  assert.equal(JSON.stringify(state), before);
  assert.deepEqual(reduceCafe(state, freeze(Object.assign(Object.create(null), valid))).orders.rabbit, count(2, 1));
});

test('独立回执锁住已收到盘；取回只清目标回执且保留食物，仍须主动重送', () => {
  for (const first of guests) {
    const second = first === 'rabbit' ? 'bear' : 'rabbit';
    let state = fill(cook(), sample);
    state = serve(state, first);
    state = reduceCafe(state, { type: 'remove', guest: second, food: 'apple' });
    state = serve(state, second);
    assert.equal(state.receipts[second], 'retry');
    for (const action of [{ type: 'select', guest: first }, { type: 'add', guest: first, food: 'apple' }, { type: 'remove', guest: first, food: 'apple' }, { type: 'serveGuest', guest: first }] as const) assert.strictEqual(reduceCafe(state, action), state);
    const taken = reduceCafe(freeze(state), { type: 'takeBack', guest: first });
    assert.strictEqual(taken.plates, state.plates);
    assert.strictEqual(taken.orders, state.orders);
    assert.equal(taken.selected, first);
    assert.equal(taken.receipts[first], 'editing');
    assert.equal(taken.receipts[second], 'retry');
    assert.equal(cafeFeedback(taken).guests[first].matched, true);
    assert.strictEqual(reduceCafe(taken, { type: 'takeBack', guest: first }), taken);
    assert.equal(reduceCafe(taken, { type: 'serveGuest', guest: first }).receipts[first], 'received');
  }
});

test('帮助仅主动切换、不代填/收到，最终收到关闭帮助；served锁操作', () => {
  let state = cook();
  const helped = reduceCafe(freeze(state), { type: 'help' });
  assert.equal(helped.help, true);
  for (const field of ['orders', 'plates', 'receipts', 'selected', 'phase'] as const) assert.strictEqual(helped[field], state[field]);
  state = reduceCafe(helped, { type: 'help' });
  assert.deepEqual(state, cook());
  state = finish(reduceCafe(state, { type: 'help' }));
  assert.equal(state.help, false);
  for (const guest of guests) for (const action of [{ type: 'select', guest }, { type: 'add', guest, food: 'apple' }, { type: 'remove', guest, food: 'apple' }, { type: 'serveGuest', guest }, { type: 'takeBack', guest }] as const) assert.strictEqual(reduceCafe(freeze(state), action), state);
  for (const action of [{ type: 'help' }, { type: 'commit' }, { type: 'start' }, { type: 'role', role: 'family' }] as const) assert.strictEqual(reduceCafe(state, action), state);
});

test('交接/装盘/完成均可同人重编，订单保留且清盘/回执/帮助；完成后自愿换人', () => {
  for (const role of roles) {
    const handed = reduceCafe(order(sample, role), { type: 'commit' });
    const cooking = serve(reduceCafe(fill(reduceCafe(handed, { type: 'start' }), sample), { type: 'help' }), 'rabbit');
    const served = serve(cooking, 'bear');
    for (const state of [handed, cooking, served]) {
      const edited = reduceCafe(freeze(state), { type: 'editOrder' });
      assert.equal(edited.phase, 'order');
      assert.equal(edited.selected, 'rabbit');
      assert.equal(edited.orderer, role);
      assert.strictEqual(edited.orders, state.orders);
      assert.deepEqual(edited.plates, empty);
      assert.deepEqual(edited.receipts, { rabbit: 'editing', bear: 'editing' });
      assert.equal(edited.help, false);
      assert.strictEqual(reduceCafe(edited, { type: 'editOrder' }), edited);
    }
    const swapped = reduceCafe(freeze(served), { type: 'swap' });
    assert.deepEqual(swapped, { ...createCafe(role === 'child' ? 'family' : 'child'), orders: sample });
    assert.strictEqual(swapped.orders, served.orders);
    assert.strictEqual(reduceCafe(swapped, { type: 'swap' }), swapped);
    const changed = reduceCafe(swapped, { type: 'remove', guest: 'rabbit', food: 'strawberry' });
    assert.deepEqual(changed.orders, { rabbit: count(1, 1), bear: sample.bear });
    assert.equal(changed.phase, 'order');
    for (const state of [createCafe(role), handed, cooking]) assert.strictEqual(reduceCafe(state, { type: 'swap' }), state);
  }
});

test('非法载荷和继承字段拒绝；无变化同引用，冻结输入和动作不被修改', () => {
  const invalid: unknown[] = [null, undefined, true, 1, 'help', [], {}, { type: 'unknown' }, { type: '__proto__' }, { type: {} }, { type: ['help'] }, Object.assign([], { type: 'help' })];
  for (const type of ['role', 'select', 'add', 'remove', 'serveGuest', 'takeBack', 'commit', 'start', 'editOrder', 'swap', 'help']) {
    invalid.push(Object.create({ type }), Object.assign(Object.create({ inherited: true }), { type }));
  }
  invalid.push({ type: 'role' }, Object.assign(Object.create({ role: 'family' }), { type: 'role' }));
  for (const type of ['select', 'add', 'remove', 'serveGuest', 'takeBack']) {
    invalid.push({ type }, Object.assign(Object.create({ guest: 'rabbit', food: 'apple' }), { type }));
    for (const guest of ['__proto__', 'constructor', 'toString', 0, null, undefined, {}, [], ['rabbit'], new String('rabbit')]) invalid.push({ type, guest, food: 'apple' });
  }
  for (const food of ['__proto__', 'pear', 0, null, undefined, {}, [], ['apple'], new String('apple')]) for (const type of ['add', 'remove']) invalid.push({ type, guest: 'rabbit', food });
  for (const role of ['adult', '__proto__', 0, null, undefined, {}, [], ['family'], new String('family')]) invalid.push({ type: 'role', role });
  invalid.push({ type: 'add', guest: 'rabbit' }, { type: 'remove', guest: 'rabbit' });
  const initial = createCafe();
  const handed = reduceCafe(order(), { type: 'commit' });
  const cooking = cook();
  const selected = reduceCafe(cooking, { type: 'select', guest: 'rabbit' });
  const retry = reduceCafe(selected, { type: 'serveGuest', guest: 'rabbit' });
  const states = [initial, order(), handed, cooking, selected, retry, finish(cooking)];
  const actions: CafeAction[] = [{ type: 'role', role: 'family' }, { type: 'commit' }, { type: 'start' }, { type: 'help' }, { type: 'editOrder' }, { type: 'swap' }];
  for (const guest of guests) actions.push({ type: 'select', guest }, { type: 'add', guest, food: 'apple' }, { type: 'remove', guest, food: 'apple' }, { type: 'serveGuest', guest }, { type: 'takeBack', guest });
  for (const state of states) {
    freeze(state);
    const before = JSON.stringify(state);
    for (const action of invalid) assert.strictEqual(reduceCafe(state, action as CafeAction), state);
    for (const action of actions) reduceCafe(state, freeze(action));
    cafeFeedback(state);
    assert.equal(JSON.stringify(state), before);
  }
  for (const state of [initial, handed]) assert.strictEqual(reduceCafe(state, { type: 'help' }), state);
  for (const action of [{ type: 'role', role: 'family' }, { type: 'commit' }, { type: 'add', guest: 'rabbit', food: 'apple' }, { type: 'remove', guest: 'rabbit', food: 'apple' }, { type: 'select', guest: 'rabbit' }] as const) assert.strictEqual(reduceCafe(handed, action), handed);
  assert.strictEqual(reduceCafe(retry, { type: 'remove', guest: 'rabbit', food: 'apple' }), retry);
  assert.strictEqual(reduceCafe(retry, { type: 'serveGuest', guest: 'rabbit' }), retry);
  assert.strictEqual(reduceCafe(selected, { type: 'select', guest: 'rabbit' }), selected);
  // 无原型的自有字段仍是合法显式动作。
  assert.equal(reduceCafe(initial, Object.assign(Object.create(null), { type: 'role', role: 'family' })).orderer, 'family');
});
