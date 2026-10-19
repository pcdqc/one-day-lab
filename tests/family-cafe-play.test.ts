import assert from 'node:assert/strict';
import test from 'node:test';
import { cafeBeats, cafePlay, cafeTrick } from '../packages/family/cafe-play.ts';
import type { CafeGuestPlay } from '../packages/family/cafe-play.ts';
import { cafeFeedback, createCafe, reduceCafe } from '../packages/family/cafe.ts';
import type { CafeRole, CafeState } from '../packages/family/cafe.ts';
import type { Counts, FoodId, GuestId, Orders } from '../packages/family/kitchen.ts';

const guests = ['rabbit', 'bear'] as const;
const roles = ['child', 'family'] as const;
const phases = ['order', 'handoff', 'cook', 'served'] as const;
const selectedGuests = [null, 'rabbit', 'bear'] as const;
const receipts = ['editing', 'retry', 'received'] as const;
const empty: Counts = { apple: 0, strawberry: 0 };
const emptyPlates: Orders = { rabbit: empty, bear: empty };
// 独立列出九种合法配方及完整拍序；旧造型名称与符号继续保持。
const recipes = [
  { counts: { apple: 1, strawberry: 0 }, trick: 'round', title: '圆圆滚球', symbols: ['round'], beats: [{ key: 'apple0', food: 'apple', shape: 'round' }] },
  { counts: { apple: 2, strawberry: 0 }, trick: 'round', title: '圆圆滚球', symbols: ['round'], beats: [{ key: 'apple0', food: 'apple', shape: 'round' }, { key: 'apple1', food: 'apple', shape: 'round' }] },
  { counts: { apple: 3, strawberry: 0 }, trick: 'round', title: '圆圆滚球', symbols: ['round'], beats: [{ key: 'apple0', food: 'apple', shape: 'round' }, { key: 'apple1', food: 'apple', shape: 'round' }, { key: 'apple2', food: 'apple', shape: 'round' }] },
  { counts: { apple: 0, strawberry: 1 }, trick: 'roof', title: '尖尖小屋', symbols: ['roof'], beats: [{ key: 'strawberry0', food: 'strawberry', shape: 'roof' }] },
  { counts: { apple: 0, strawberry: 2 }, trick: 'roof', title: '尖尖小屋', symbols: ['roof'], beats: [{ key: 'strawberry0', food: 'strawberry', shape: 'roof' }, { key: 'strawberry1', food: 'strawberry', shape: 'roof' }] },
  { counts: { apple: 0, strawberry: 3 }, trick: 'roof', title: '尖尖小屋', symbols: ['roof'], beats: [{ key: 'strawberry0', food: 'strawberry', shape: 'roof' }, { key: 'strawberry1', food: 'strawberry', shape: 'roof' }, { key: 'strawberry2', food: 'strawberry', shape: 'roof' }] },
  { counts: { apple: 1, strawberry: 1 }, trick: 'round-roof', title: '变个造型', symbols: ['round', 'roof'], beats: [{ key: 'apple0', food: 'apple', shape: 'round' }, { key: 'strawberry0', food: 'strawberry', shape: 'roof' }] },
  { counts: { apple: 1, strawberry: 2 }, trick: 'round-roof', title: '变个造型', symbols: ['round', 'roof'], beats: [{ key: 'apple0', food: 'apple', shape: 'round' }, { key: 'strawberry0', food: 'strawberry', shape: 'roof' }, { key: 'strawberry1', food: 'strawberry', shape: 'roof' }] },
  { counts: { apple: 2, strawberry: 1 }, trick: 'round-roof', title: '变个造型', symbols: ['round', 'roof'], beats: [{ key: 'apple0', food: 'apple', shape: 'round' }, { key: 'apple1', food: 'apple', shape: 'round' }, { key: 'strawberry0', food: 'strawberry', shape: 'roof' }] },
] as const;

function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

function assertRecipe(actual: CafeGuestPlay, expected: typeof recipes[number], guest: GuestId): void {
  assert.equal(actual.guest, guest);
  assert.equal(actual.trick, expected.trick);
  assert.equal(actual.title, expected.title);
  assert.deepEqual(actual.symbols, expected.symbols);
  assert.deepEqual(actual.beats, expected.beats);
}

test('空单无造型或拍序；九种订单各有明确且互异的先圆后尖拍序', () => {
  assert.equal(cafeTrick(freeze(empty)), null);
  assert.deepEqual(cafeBeats(freeze(empty)), []);
  const initial = freeze(createCafe());
  const play = cafePlay(initial);
  assert.deepEqual(play.rabbit, { guest: 'rabbit', trick: null, title: '', symbols: [], beats: [], posture: 'selected', canPerform: false });
  assert.deepEqual(play.bear, { guest: 'bear', trick: null, title: '', symbols: [], beats: [], posture: 'idle', canPerform: false });
  assert.equal(recipes.length, 9);
  const sequences = new Set<string>();
  for (const recipe of recipes) {
    const before = JSON.stringify(recipe.counts);
    const beats = cafeBeats(freeze(recipe.counts));
    assert.equal(cafeTrick(recipe.counts), recipe.trick);
    assert.deepEqual(beats, recipe.beats);
    assert.equal(new Set(beats.map(beat => beat.key)).size, beats.length);
    sequences.add(JSON.stringify(beats));
    assert.equal(JSON.stringify(recipe.counts), before);
  }
  assert.equal(sequences.size, 9);
});

test('81有序配方对在两角色、各阶段与选中状态下独立预告，摆对未送也不能演', () => {
  const pairs = new Set<string>();
  for (const rabbit of recipes) for (const bear of recipes) {
    const orders = { rabbit: rabbit.counts, bear: bear.counts };
    pairs.add(JSON.stringify(orders));
    for (const orderer of roles) for (const phase of phases) for (const selected of selectedGuests) for (const plates of [orders, emptyPlates]) for (const help of [false, true]) {
      const state = freeze({ ...createCafe(orderer), orders, plates, phase, selected, help });
      const before = JSON.stringify(state);
      assert.equal(cafeFeedback(state).matched, plates === orders);
      const play = cafePlay(state);
      assertRecipe(play.rabbit, rabbit, 'rabbit');
      assertRecipe(play.bear, bear, 'bear');
      for (const guest of guests) {
        assert.equal(play[guest].posture, selected === guest ? 'selected' : 'idle');
        assert.equal(play[guest].canPerform, false);
      }
      assert.equal(JSON.stringify(state), before);
    }
  }
  assert.equal(pairs.size, 81);
});

test('真实回执仅在装盘或完成生效；收到和错送高于选中，各客互不影响', () => {
  const orders = { rabbit: recipes[6].counts, bear: recipes[3].counts };
  // 明确的阶段/回执真值表，不从投影的条件计算预期。
  const expected = {
    order: { editing: null, retry: null, received: null },
    handoff: { editing: null, retry: null, received: null },
    cook: { editing: null, retry: 'retry', received: 'received' },
    served: { editing: null, retry: 'retry', received: 'received' },
  } as const;
  for (const orderer of roles) for (const phase of phases) for (const selected of selectedGuests) {
    for (const rabbit of receipts) for (const bear of receipts) for (const help of [false, true]) {
      const state: CafeState = freeze({ ...createCafe(orderer), orders, plates: emptyPlates, phase, selected, receipts: { rabbit, bear }, help });
      const before = JSON.stringify(state);
      const play = cafePlay(state);
      for (const guest of guests) {
        const posture = expected[phase][state.receipts[guest]];
        assert.equal(play[guest].posture, posture ?? (selected === guest ? 'selected' : 'idle'));
        assert.equal(play[guest].canPerform, posture === 'received');
        const other = guest === 'rabbit' ? 'bear' : 'rabbit';
        const changedOther = cafePlay(freeze({ ...state, orders: { ...orders, [other]: empty }, receipts: { ...state.receipts, [other]: 'editing' } }));
        assert.deepEqual(changedOther[guest], play[guest]);
      }
      assertRecipe(play.rabbit, recipes[6], 'rabbit');
      assertRecipe(play.bear, recipes[3], 'bear');
      assert.equal(JSON.stringify(state), before);
    }
  }
});

test('实际主动收到才可演；单客收到、另一客错送、取回与重编保留正确边界', () => {
  for (const role of roles) for (const first of guests) {
    const second = first === 'rabbit' ? 'bear' : 'rabbit';
    let state = createCafe(role);
    for (const guest of guests) {
      state = reduceCafe(freeze(state), { type: 'select', guest });
      state = reduceCafe(freeze(state), { type: 'add', guest, food: 'apple' });
    }
    state = reduceCafe(reduceCafe(freeze(state), { type: 'commit' }), { type: 'start' });
    state = reduceCafe(state, { type: 'select', guest: first });
    state = reduceCafe(state, { type: 'add', guest: first, food: 'apple' });
    assert.equal(cafeFeedback(state).guests[first].matched, true);
    assert.equal(cafePlay(freeze(state))[first].canPerform, false);
    state = reduceCafe(state, { type: 'serveGuest', guest: first });
    const received = cafePlay(freeze(state))[first];
    assert.equal(state.phase, 'cook');
    assert.equal(received.posture, 'received');
    assert.equal(received.canPerform, true);
    state = reduceCafe(reduceCafe(state, { type: 'select', guest: second }), { type: 'serveGuest', guest: second });
    assert.deepEqual(cafePlay(freeze(state))[first], received);
    assert.equal(cafePlay(state)[second].posture, 'retry');
    assert.equal(cafePlay(state)[second].canPerform, false);
    const taken = reduceCafe(freeze(state), { type: 'takeBack', guest: first });
    assert.equal(cafeFeedback(taken).guests[first].matched, true);
    assert.equal(cafePlay(freeze(taken))[first].posture, 'selected');
    assert.equal(cafePlay(taken)[first].canPerform, false);
    assert.deepEqual(cafePlay(taken)[second], cafePlay(state)[second]);
    state = reduceCafe(taken, { type: 'serveGuest', guest: first });
    state = reduceCafe(state, { type: 'select', guest: second });
    state = reduceCafe(state, { type: 'add', guest: second, food: 'apple' });
    state = reduceCafe(state, { type: 'serveGuest', guest: second });
    assert.equal(state.phase, 'served');
    for (const guest of guests) assert.equal(cafePlay(freeze(state))[guest].canPerform, true);
    const edited = reduceCafe(freeze(state), { type: 'editOrder' });
    const swapped = reduceCafe(state, { type: 'swap' });
    for (const next of [edited, swapped]) for (const guest of guests) {
      assert.equal(cafePlay(freeze(next))[guest].canPerform, false);
      assert.equal(cafePlay(next)[guest].trick, 'round');
    }
  }
});

test('同份数经不同实际点选路径得到相同拍序，不把点选顺序当表演顺序', () => {
  for (const role of roles) for (const guest of guests) for (const recipe of recipes) {
    const foods: FoodId[] = [
      ...Array<FoodId>(recipe.counts.apple).fill('apple'),
      ...Array<FoodId>(recipe.counts.strawberry).fill('strawberry'),
    ];
    let direct = reduceCafe(createCafe(role), { type: 'select', guest });
    let detour = reduceCafe(createCafe(role), { type: 'select', guest });
    detour = reduceCafe(freeze(detour), { type: 'add', guest, food: 'strawberry' });
    detour = reduceCafe(freeze(detour), { type: 'remove', guest, food: 'strawberry' });
    for (const food of foods) direct = reduceCafe(freeze(direct), { type: 'add', guest, food });
    for (const food of [...foods].reverse()) detour = reduceCafe(freeze(detour), { type: 'add', guest, food });
    assert.deepEqual(direct.orders[guest], recipe.counts);
    assert.deepEqual(detour.orders[guest], recipe.counts);
    assert.deepEqual(cafePlay(freeze(direct))[guest].beats, recipe.beats);
    assert.deepEqual(cafePlay(freeze(detour))[guest].beats, recipe.beats);
  }
});

test('重复读取冻结输入得到相同投影，每客每次的符号与拍序均独立', () => {
  const state = freeze({ ...createCafe(), orders: { rabbit: recipes[6].counts, bear: recipes[7].counts } });
  const before = JSON.stringify(state);
  const first = cafePlay(state);
  const second = cafePlay(state);
  assert.deepEqual(first, second);
  assert.notStrictEqual(first.rabbit.symbols, first.bear.symbols);
  assert.notStrictEqual(first.rabbit.symbols, second.rabbit.symbols);
  assert.notStrictEqual(first.rabbit.beats, first.bear.beats);
  assert.notStrictEqual(first.rabbit.beats, second.rabbit.beats);
  assert.notStrictEqual(first.rabbit.beats[0], second.rabbit.beats[0]);
  assert.notStrictEqual(first.rabbit.beats[0], first.bear.beats[0]);
  const beats = cafeBeats(state.orders.rabbit);
  assert.deepEqual(beats, first.rabbit.beats);
  assert.notStrictEqual(beats, first.rabbit.beats);
  assert.notStrictEqual(beats[0], first.rabbit.beats[0]);
  assert.equal(JSON.stringify(state), before);
});
