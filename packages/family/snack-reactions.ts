import type { SnackFood, SnackShopState } from './snack-shop.ts';

export const SNACK_BEAT_MS = 320;
export const SNACK_PHRASE_KEYS = Object.freeze(['a', 's', 'aa', 'as', 'sa', 'ss', 'aaa', 'aas', 'asa', 'ass', 'saa', 'sas', 'ssa', 'sss'] as const);
export type SnackPhraseKey = typeof SNACK_PHRASE_KEYS[number];
export interface SnackReaction {
  readonly foods: readonly SnackFood[];
  readonly key: SnackPhraseKey;
  readonly durationMs: number;
  readonly finalPose: SnackFood;
  readonly label: string;
}
const isFood = (food: unknown): food is SnackFood => food === 'apple' || food === 'strawberry';
export function reactionSoundForPress(food: SnackFood): SnackPhraseKey {
  return food === 'apple' ? 'a' : 's';
}

/** Only complete, internally consistent post-taste states describe a performance. */
export function reactionForTaste(after: SnackShopState): SnackReaction | null {
  if (!after || !Array.isArray(after.recipe) || !Array.isArray(after.pressedIndices)
    || after.recipe.length < 1 || after.recipe.length > 3 || !after.recipe.every(isFood)
    || !Number.isInteger(after.consumed) || after.consumed < 1 || after.consumed > after.recipe.length
    || (after.phase !== 'served' && after.phase !== 'finished')
    || (after.phase === 'finished') !== (after.consumed === after.recipe.length)) return null;
  let foods: SnackFood[];
  if (after.method === 'skewer') {
    if (after.pressedIndices.length !== 0) return null;
    foods = [after.recipe[after.consumed - 1]];
  } else if (after.method === 'mash') {
    if (after.pressedIndices.length !== after.recipe.length
      || new Set(after.pressedIndices).size !== after.recipe.length
      || !after.pressedIndices.every(index => Number.isInteger(index) && index >= 0 && index < after.recipe.length)) return null;
    foods = after.pressedIndices.map(index => after.recipe[index]);
  } else return null;
  const key = foods.map(food => reactionSoundForPress(food)).join('') as SnackPhraseKey;
  return { foods, key, durationMs: foods.length * SNACK_BEAT_MS, finalPose: foods[foods.length - 1],
    label: foods.map(food => food === 'apple' ? '苹果动作' : '草莓动作').join('、') };
}
export function reactionPose(shop: SnackShopState): SnackFood | null {
  return reactionForTaste(shop)?.finalPose ?? null;
}
