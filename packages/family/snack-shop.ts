/** 水果点心店纯规则；制作、送出、尝和重做均由主动操作推进。 */
export type SnackFood = 'apple' | 'strawberry';
export type SnackMethod = 'skewer' | 'mash';
export interface SnackShopState {
  readonly phase: 'editing' | 'making' | 'ready' | 'served' | 'finished';
  readonly recipe: readonly SnackFood[];
  readonly method: SnackMethod | null;
  readonly consumed: number;
  readonly pressedIndices: readonly number[];
}
export type SnackShopAction =
  | { type: 'add'; food: SnackFood }
  | { type: 'remove'; index: number }
  | { type: 'make'; method: SnackMethod }
  | { type: 'press'; index: number; food: SnackFood }
  | { type: 'serve' }
  | { type: 'taste' }
  | { type: 'remake' };
export interface SnackPiece {
  readonly key: number;
  readonly index: number;
  readonly food: SnackFood;
  readonly icon: string;
  readonly name: string;
}
export interface SnackShopView {
  readonly recipe: SnackPiece[];
  readonly remaining: SnackPiece[];
  readonly total: number;
  readonly remainingCount: number;
  readonly fillPercent: number;
  readonly makingPieces: (SnackPiece & { pressed: boolean; color: string })[];
  readonly makingColors: { key: number; food: SnackFood; color: string }[];
  readonly makingPercent: number;
  readonly mashColors: { key: number; food: SnackFood; color: string }[];
  readonly patternLabel: string;
  readonly moustacheSize: number;
}
const foodColor = (food: SnackFood): string => food === 'apple' ? '#ed8554' : '#c94d66';
const isFood = (value: unknown): value is SnackFood => value === 'apple' || value === 'strawberry';
const isMethod = (value: unknown): value is SnackMethod => value === 'skewer' || value === 'mash';
const has = (value: object, key: string): boolean => Object.prototype.hasOwnProperty.call(value, key);
const plain = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)
  && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

export function createSnackShop(): SnackShopState {
  return { phase: 'editing', recipe: [], method: null, consumed: 0, pressedIndices: [] };
}

export function reduceSnackShop(state: SnackShopState, action: SnackShopAction): SnackShopState {
  if (!plain(action) || !has(action, 'type')) return state;
  switch (action.type) {
    case 'add':
      return state.phase === 'editing' && state.recipe.length < 3 && has(action, 'food') && isFood(action.food)
        ? { ...state, recipe: [...state.recipe, action.food] } : state;
    case 'remove':
      return state.phase === 'editing' && has(action, 'index') && Number.isInteger(action.index)
        && action.index >= 0 && action.index < state.recipe.length
        ? { ...state, recipe: state.recipe.filter((_, index) => index !== action.index) } : state;
    case 'make':
      return state.phase === 'editing' && state.recipe.length >= 1 && state.recipe.length <= 3
        && has(action, 'method') && isMethod(action.method)
        ? { ...state, phase: action.method === 'mash' ? 'making' : 'ready', method: action.method, pressedIndices: [] } : state;
    case 'press': {
      if (state.phase !== 'making' || !has(action, 'index') || !Number.isInteger(action.index)
        || action.index < 0 || action.index >= state.recipe.length || !has(action, 'food')
        || !isFood(action.food) || state.recipe[action.index] !== action.food
        || state.pressedIndices.includes(action.index)) return state;
      const pressedIndices = [...state.pressedIndices, action.index];
      return { ...state, pressedIndices, phase: pressedIndices.length === state.recipe.length ? 'ready' : 'making' };
    }
    case 'serve':
      return state.phase === 'ready' ? { ...state, phase: 'served' } : state;
    case 'taste': {
      if (state.phase !== 'served') return state;
      const consumed = state.consumed + 1;
      return { ...state, consumed, phase: consumed === state.recipe.length ? 'finished' : 'served' };
    }
    case 'remake':
      return state.phase === 'making' || state.phase === 'ready' || state.phase === 'served' || state.phase === 'finished'
        ? { ...state, phase: 'editing', method: null, consumed: 0, pressedIndices: [] } : state;
    default:
      return state;
  }
}

export function snackShopView(state: SnackShopState): SnackShopView {
  const recipe = state.recipe.map((food, index): SnackPiece => ({
    key: index, index, food, icon: food === 'apple' ? '🍎' : '🍓', name: food === 'apple' ? '苹果' : '草莓',
  }));
  const total = recipe.length;
  const remainingCount = total - state.consumed;
  const completedMash = state.method === 'mash'
    && (state.phase === 'ready' || state.phase === 'served' || state.phase === 'finished');
  const mashColors = (completedMash ? state.pressedIndices : state.recipe.map((_, key) => key))
    .map(key => ({ key, food: state.recipe[key], color: foodColor(state.recipe[key]) }));
  return {
    recipe,
    remaining: recipe.slice(state.consumed),
    total,
    remainingCount,
    fillPercent: total === 0 ? 0 : remainingCount / total * 100,
    makingPieces: recipe.map(piece => ({ ...piece, pressed: state.pressedIndices.includes(piece.index), color: foodColor(piece.food) })),
    makingColors: state.pressedIndices.map(key => ({ key, food: state.recipe[key], color: foodColor(state.recipe[key]) })),
    makingPercent: total === 0 ? 0 : state.pressedIndices.length / total * 100,
    // 完成果泥保留完整压序花纹，不随逐口消耗删去某种水果。
    mashColors,
    patternLabel: completedMash ? mashColors.map(({ food }) => food === 'apple' ? '苹果圈纹' : '草莓籽纹').join('、') : '',
    moustacheSize: state.method === 'mash' && (state.phase === 'served' || state.phase === 'finished')
      && state.consumed > 0 ? state.consumed : 0,
  };
}
