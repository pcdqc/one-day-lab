import assert from 'node:assert/strict';
import test from 'node:test';
import { cafeFeedback, createCafe, reduceCafe, type CafeState } from '../packages/family/cafe.ts';
import { cafePlay } from '../packages/family/cafe-play.ts';
import { cafePerformanceAllowed, cafeView, type CafeCurrent, type CafeGuestView, type CafePurpose } from '../packages/family/cafe-view.ts';
import type { Counts, FoodId, GuestId } from '../packages/family/kitchen.ts';

const guests = ['rabbit', 'bear'] as const;
const roles = ['child', 'family'] as const;
const hidden = { rabbit: false, bear: false };
const shown = { rabbit: true, bear: true };
const zero = { apple: 0, strawberry: 0 };
// 九种真实配方与独立列出的完整拍序，不使用投影函数生成预期。
const recipes = [
  { counts: { apple: 1, strawberry: 0 }, shapes: ['round'] },
  { counts: { apple: 2, strawberry: 0 }, shapes: ['round', 'round'] },
  { counts: { apple: 3, strawberry: 0 }, shapes: ['round', 'round', 'round'] },
  { counts: { apple: 0, strawberry: 1 }, shapes: ['roof'] },
  { counts: { apple: 0, strawberry: 2 }, shapes: ['roof', 'roof'] },
  { counts: { apple: 0, strawberry: 3 }, shapes: ['roof', 'roof', 'roof'] },
  { counts: { apple: 1, strawberry: 1 }, shapes: ['round', 'roof'] },
  { counts: { apple: 1, strawberry: 2 }, shapes: ['round', 'roof', 'roof'] },
  { counts: { apple: 2, strawberry: 1 }, shapes: ['round', 'round', 'roof'] },
] as const;

function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}
function assertHidden(view: CafeGuestView): void {
  assert.equal(view.answerVisible, false);
  assert.equal(view.order, null);
  assert.equal(view.play.trick, null);
  assert.equal(view.play.title, '');
  assert.deepEqual(view.play.symbols, []);
  assert.deepEqual(view.play.beats, []);
  assert.deepEqual(view.missing, zero);
  assert.deepEqual(view.extra, zero);
}
function assertNeutral(view: CafeGuestView): void {
  assert.equal(view.displayTrick, 'none');
  assert.equal(view.currentShape, null);
  assert.equal(view.currentLabel, '');
}

test('九配方81有序对、双角色：作者可见，交接完全隐藏，照图保留原事实', () => {
  const pairs = new Set<string>();
  for (const rabbit of recipes) for (const bear of recipes) {
    const orders = { rabbit: rabbit.counts, bear: bear.counts };
    pairs.add(JSON.stringify(orders));
    for (const orderer of roles) for (const phase of ['order', 'handoff', 'cook', 'served'] as const) {
      const state = freeze({ ...createCafe(orderer), phase, orders, plates: { rabbit: { apple: 0, strawberry: 1 }, bear: { apple: 1, strawberry: 0 } } });
      const before = JSON.stringify(state);
      const picture = cafeView(state, 'picture', hidden);
      const mystery = cafeView(state, 'mystery', hidden);
      for (const guest of guests) {
        assert.equal(picture[guest].answerVisible, true);
        assert.deepEqual(picture[guest].order, orders[guest]);
        assert.deepEqual(picture[guest].play, cafePlay(state)[guest]);
        assert.deepEqual(picture[guest].missing, cafeFeedback(state).guests[guest].missing);
        assert.deepEqual(picture[guest].extra, cafeFeedback(state).guests[guest].extra);
        assertNeutral(picture[guest]);
        assert.equal(picture[guest].canRequest, false);
        assert.equal(picture[guest].canReveal, false);
        if (phase === 'order') {
          assert.deepEqual(mystery[guest].order, orders[guest]);
          assert.deepEqual(mystery[guest].play.beats.map(beat => beat.shape), guest === 'rabbit' ? rabbit.shapes : bear.shapes);
        } else assertHidden(mystery[guest]);
        assertNeutral(mystery[guest]);
      }
      assert.equal(JSON.stringify(state), before);
    }
  }
  assert.equal(pairs.size, 81);
});

test('阶段、双客回执、逐客揭单与global help真值表；handoff拒绝遗留揭单', () => {
  const expectations = {
    order: { editing: false, retry: false, received: false },
    handoff: { editing: false, retry: false, received: false },
    cook: { editing: true, retry: true, received: false },
    served: { editing: false, retry: false, received: false },
  } as const;
  for (const phase of ['order', 'handoff', 'cook', 'served'] as const)
    for (const rabbit of ['editing', 'retry', 'received'] as const)
      for (const bear of ['editing', 'retry', 'received'] as const)
        for (const revealed of [hidden, shown, { rabbit: true, bear: false }, { rabbit: false, bear: true }])
          for (const help of [false, true]) {
            const state = freeze({ ...createCafe(), phase, receipts: { rabbit, bear }, help,
              orders: { rabbit: recipes[6].counts, bear: recipes[3].counts } });
            const view = cafeView(state, 'mystery', freeze(revealed));
            for (const guest of guests) {
              const received = (phase === 'cook' || phase === 'served') && state.receipts[guest] === 'received';
              const visible = phase === 'order' || ((phase === 'cook' || phase === 'served') && (received || revealed[guest]));
              assert.equal(view[guest].answerVisible, visible);
              if (!visible) assertHidden(view[guest]);
              assert.equal(view[guest].canRequest, expectations[phase][state.receipts[guest]]);
              assert.equal(view[guest].canReveal, phase === 'cook' && !received && !revealed[guest]);
              assert.equal(view[guest].play.canPerform, received);
              assert.equal(cafePerformanceAllowed(state, 'picture', guest, 'result'), received);
              assert.equal(cafePerformanceAllowed(state, 'mystery', guest, 'result'), received);
              assert.equal(view[guest].play.posture, cafePlay(state)[guest].posture);
              assert.equal(view[guest].displayTrick, received ? cafePlay(state)[guest].trick : 'none');
            }
          }
});

test('九配方81对双角色的隐藏request仅当前客一拍，无总数、组合或未来；停后中性', () => {
  for (const rabbit of recipes) for (const bear of recipes) for (const orderer of roles) {
    const state = freeze({ ...createCafe(orderer), phase: 'cook' as const, orders: { rabbit: rabbit.counts, bear: bear.counts } });
    for (const guest of guests) {
      const other = guest === 'rabbit' ? 'bear' : 'rabbit';
      const recipe = guest === 'rabbit' ? rabbit : bear;
      assert.equal(cafePerformanceAllowed(state, 'mystery', guest, 'request'), true);
      for (let index = 0; index < recipe.shapes.length; index++) {
        const shape = recipe.shapes[index];
        const view = cafeView(state, 'mystery', hidden, { guest, purpose: 'request', index });
        assertHidden(view[guest]);
        assertHidden(view[other]);
        assertNeutral(view[other]);
        assert.equal(view[guest].currentShape, shape);
        assert.equal(view[guest].displayTrick, shape);
        assert.equal(view[guest].currentLabel, `第${index + 1}拍，${shape === 'round' ? '圆圆' : '尖尖'}`);
        assert.doesNotMatch(JSON.stringify(view), /round-roof|圆圆滚球|尖尖小屋|变个造型|共|\//);
      }
      assertNeutral(cafeView(state, 'mystery', hidden, null)[guest]);
      assertNeutral(cafeView(state, 'mystery', hidden)[guest]);
    }
  }
});

test('已揭仍可request重看；收到仅result，静态收到造型和完整拍序保留', () => {
  const state = freeze({ ...createCafe(), phase: 'cook' as const, orders: { rabbit: recipes[7].counts, bear: recipes[3].counts } });
  const revealed = { rabbit: true, bear: false };
  const view = cafeView(state, 'mystery', revealed, { guest: 'rabbit', purpose: 'request', index: 1 });
  assert.equal(view.rabbit.canRequest, true);
  assert.equal(view.rabbit.canReveal, false);
  assert.equal(view.rabbit.currentLabel, '第2/3拍，尖尖');
  assert.deepEqual(view.rabbit.play, cafePlay(state).rabbit);
  assertHidden(view.bear);
  const received: CafeState = freeze({ ...state, receipts: { rabbit: 'received', bear: 'editing' } });
  for (const mode of ['picture', 'mystery'] as const) {
    assert.equal(cafePerformanceAllowed(received, mode, 'rabbit', 'request'), false);
    assert.equal(cafePerformanceAllowed(received, mode, 'rabbit', 'result'), true);
    const result = cafeView(received, mode, hidden, { guest: 'rabbit', purpose: 'result', index: 2 });
    assert.equal(result.rabbit.currentLabel, '第3/3拍，尖尖');
    assert.equal(result.rabbit.currentShape, 'roof');
    assert.equal(cafeView(received, mode, hidden).rabbit.displayTrick, 'round-roof');
  }
  const taken = reduceCafe(received, { type: 'takeBack', guest: 'rabbit' });
  const takenView = cafeView(taken, 'mystery', revealed);
  assert.equal(takenView.rabbit.answerVisible, true);
  assert.equal(takenView.rabbit.canRequest, true);
  assert.equal(takenView.rabbit.canReveal, false);
  assert.equal(takenView.rabbit.play.canPerform, false);
  assertNeutral(takenView.rabbit);
  assertHidden(takenView.bear);
});

test('无效目的、客人、越界/小数/非有限索引与过期阶段不投影当前拍', () => {
  const state = freeze({ ...createCafe(), phase: 'cook' as const, orders: { rabbit: recipes[6].counts, bear: recipes[3].counts } });
  const invalid: CafeCurrent[] = [
    ...[-1, 2, 100, 0.5, NaN, Infinity, -Infinity].map(index => ({ guest: 'rabbit' as const, purpose: 'request' as const, index })),
    { guest: 'rabbit', purpose: 'result', index: 0 },
    { guest: 'rabbit', purpose: 'unknown' as CafePurpose, index: 0 },
    { guest: 'constructor' as GuestId, purpose: 'request', index: 0 },
  ];
  for (const current of invalid) for (const guest of guests) {
    const view = cafeView(state, 'mystery', hidden, freeze(current));
    assertHidden(view[guest]);
    assertNeutral(view[guest]);
  }
  assert.equal(cafePerformanceAllowed(state, 'mystery', 'constructor' as GuestId, 'request'), false);
  assert.equal(cafePerformanceAllowed(state, 'mystery', 'rabbit', 'unknown' as CafePurpose), false);
  for (const phase of ['order', 'handoff', 'served'] as const) for (const guest of guests) {
    const next = freeze({ ...state, phase });
    assertNeutral(cafeView(next, 'mystery', shown, { guest, purpose: 'request', index: 0 })[guest]);
  }
  assertNeutral(cafeView(state, 'picture', hidden, { guest: 'rabbit', purpose: 'request', index: 0 }).rabbit);
});

test('空拍序无法request，初态与未收到的可见作者单都无静态答案造型', () => {
  for (const mode of ['picture', 'mystery'] as const) {
    const initial = freeze(createCafe());
    assert.deepEqual(cafeView(initial, mode, hidden).rabbit.play.beats, []);
    const cooking = freeze({ ...initial, phase: 'cook' as const });
    assert.equal(cafePerformanceAllowed(cooking, mode, 'rabbit', 'request'), false);
    assertNeutral(cafeView(cooking, mode, hidden, { guest: 'rabbit', purpose: 'request', index: 0 }).rabbit);
    const author = freeze({ ...initial, orders: { rabbit: recipes[6].counts, bear: recipes[3].counts } });
    assert.equal(cafeView(author, mode, hidden).rabbit.answerVisible, true);
    assertNeutral(cafeView(author, mode, hidden).rabbit);
  }
});

test('真实收到只揭该客，重试不揭单，全局帮助不泄差额', () => {
  let state: CafeState = { ...createCafe(), phase: 'cook', selected: 'rabbit',
    orders: { rabbit: recipes[6].counts, bear: recipes[3].counts } };
  state = reduceCafe(state, { type: 'serveGuest', guest: 'rabbit' });
  const retry = cafeView(freeze(reduceCafe(state, { type: 'help' })), 'mystery', hidden);
  assert.equal(retry.rabbit.play.posture, 'retry');
  assertHidden(retry.rabbit);
  assertHidden(retry.bear);
  state = reduceCafe(state, { type: 'add', guest: 'rabbit', food: 'apple' });
  state = reduceCafe(state, { type: 'add', guest: 'rabbit', food: 'strawberry' });
  state = reduceCafe(state, { type: 'serveGuest', guest: 'rabbit' });
  const received = cafeView(freeze(state), 'mystery', hidden);
  assert.equal(received.rabbit.answerVisible, true);
  assert.deepEqual(received.rabbit.order, recipes[6].counts);
  assert.deepEqual(received.rabbit.missing, zero);
  assert.equal(received.rabbit.canReveal, false);
  assertHidden(received.bear);
});

test('不同实际添加路径同counts同投影；深冻结状态/揭单/当前拍可重复读取且不修改', () => {
  for (const role of roles) for (const recipe of recipes) {
    const foods: FoodId[] = [...Array<FoodId>(recipe.counts.apple).fill('apple'), ...Array<FoodId>(recipe.counts.strawberry).fill('strawberry')];
    function build(path: readonly FoodId[]): CafeState {
      let state = createCafe(role);
      for (const guest of guests) {
        state = reduceCafe(freeze(state), { type: 'select', guest });
        for (const food of path) state = reduceCafe(freeze(state), { type: 'add', guest, food });
      }
      return reduceCafe(reduceCafe(freeze(state), { type: 'commit' }), { type: 'start' });
    }
    const direct = freeze(build(foods));
    const reverse = freeze(build([...foods].reverse()));
    const revealed = freeze({ rabbit: true, bear: false });
    const current = freeze({ guest: 'bear' as const, purpose: 'request' as const, index: 0 });
    const before = JSON.stringify({ direct, reverse, revealed, current });
    assert.deepEqual(direct.orders.rabbit, recipe.counts satisfies Counts);
    assert.deepEqual(cafeView(direct, 'mystery', revealed, current), cafeView(reverse, 'mystery', revealed, current));
    assert.deepEqual(cafeView(direct, 'mystery', revealed, current), cafeView(direct, 'mystery', revealed, current));
    assert.equal(JSON.stringify({ direct, reverse, revealed, current }), before);
  }
});
