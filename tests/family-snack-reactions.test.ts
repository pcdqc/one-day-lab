import test from 'node:test';
import assert from 'node:assert/strict';
import { createSnackShop, reduceSnackShop, type SnackFood, type SnackShopState } from '../packages/family/snack-shop.ts';
import { SNACK_BEAT_MS, SNACK_PHRASE_KEYS, reactionForTaste, reactionPose, reactionSoundForPress } from '../packages/family/snack-reactions.ts';
const freeze = (state: SnackShopState): SnackShopState => Object.freeze({ ...state, recipe: Object.freeze([...state.recipe]), pressedIndices: Object.freeze([...state.pressedIndices]) });
const permutations = (indices: number[]): number[][] => indices.length === 0 ? [[]] : indices.flatMap(index => permutations(indices.filter(other => other !== index)).map(rest => [index, ...rest]));
for (const key of SNACK_PHRASE_KEYS) {
  const foods: SnackFood[] = [...key].map(letter => letter === 'a' ? 'apple' : 'strawberry');
  for (const method of ['skewer', 'mash'] as const) {
    const orders = method === 'mash' ? permutations(foods.map((_, i) => i)) : [[]];
    for (const order of orders) test(`${key} ${method} press ${order.join('')} preserves ordered full performances at every bite`, () => {
      let state = createSnackShop();
      for (const food of foods) state = reduceSnackShop(state, { type: 'add', food });
      assert.equal(reactionForTaste(freeze(state)), null); assert.equal(reactionPose(state), null);
      state = reduceSnackShop(state, { type: 'make', method });
      for (const index of order) { assert.equal(reactionForTaste(freeze(state)), null); state = reduceSnackShop(state, { type: 'press', index, food: foods[index] }); }
      state = reduceSnackShop(state, { type: 'serve' });
      assert.equal(reactionPose(freeze(state)), null);
      for (let bite = 0; bite < foods.length; bite++) {
        state = freeze(reduceSnackShop(state, { type: 'taste' }));
        const before = JSON.stringify(state);
        const expected = method === 'skewer' ? [foods[bite]] : order.map(index => foods[index]);
        const reaction = reactionForTaste(state)!;
        assert.deepEqual(reaction.foods, expected);
        assert.equal(reaction.key, expected.map(reactionSoundForPress).join(''));
        assert.equal(reaction.durationMs, expected.length * SNACK_BEAT_MS);
        assert.equal(reaction.finalPose, expected.at(-1)); assert.equal(reactionPose(state), expected.at(-1));
        assert.equal(reaction.label, expected.map(food => food === 'apple' ? '苹果动作' : '草莓动作').join('、'));
        assert.equal(JSON.stringify(state), before);
      }
      assert.equal(reactionPose(reduceSnackShop(state, { type: 'remake' })), null);
    });
  }
}
test('invalid or inconsistent states never produce a response', () => {
  const valid: SnackShopState = { phase: 'finished', recipe: ['apple'], method: 'mash', consumed: 1, pressedIndices: [0] };
  for (const patch of [{ consumed: 0 }, { consumed: NaN }, { consumed: 2 }, { consumed: 0.5 }, { phase: 'served' }, { phase: 'ready' }, { phase: 'editing' }, { phase: 'making' }, { method: null }, { recipe: [] }, { recipe: ['bogus'] }, { recipe: ['apple', 'apple', 'apple', 'apple'] }, { pressedIndices: [] }, { pressedIndices: [-1] }, { pressedIndices: [1] }, { pressedIndices: [0.5] }, { pressedIndices: [0, 0] }, { method: 'skewer' }]) {
    assert.equal(reactionForTaste({ ...valid, ...patch } as SnackShopState), null);
    assert.equal(reactionPose({ ...valid, ...patch } as SnackShopState), null);
  }
  assert.equal(reactionForTaste(null as never), null);
  assert.equal(reactionForTaste({ ...valid, recipe: null } as never), null);
});
