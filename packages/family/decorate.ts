/** 小花园纯规则；保存、选材与单步撤回由调用者管理。 */
export type DecorationId = 'sprout' | 'tree' | 'sun' | 'kitchen' | 'train' | 'garden' | 'team';
export type GardenCell = DecorationId | null;
export type GardenLayout = readonly GardenCell[];
export type GardenAction = { type: 'place'; index: number; decoration: GardenCell };

const basic = ['sprout', 'tree', 'sun'] as const;
const rewards = ['kitchen', 'train', 'garden', 'team'] as const;
const has = (value: object, key: PropertyKey): boolean => Object.prototype.hasOwnProperty.call(value, key);
const isDecoration = (value: unknown): value is DecorationId => typeof value === 'string'
  && (basic.some(id => id === value) || rewards.some(id => id === value));
const contains = (values: unknown, value: string): boolean => Array.isArray(values)
  && values.some((entry, index) => has(values, index) && entry === value);
const allowed = (value: unknown, available: readonly DecorationId[]): value is GardenCell => value === null
  || (isDecoration(value) && contains(available, value));

export function availableDecorations(earned: readonly string[]): readonly DecorationId[] {
  return [...basic, ...rewards.filter(id => contains(earned, id))];
}

export function normalizeGarden(raw: unknown, earned: readonly string[]): GardenLayout {
  const available = availableDecorations(earned);
  if (!Array.isArray(raw) || raw.length !== 9) return Array<GardenCell>(9).fill(null);
  return Array.from({ length: 9 }, (_, index) => has(raw, index) && allowed(raw[index], available) ? raw[index] : null);
}

export function reduceGarden(layout: GardenLayout, action: GardenAction, available: readonly DecorationId[]): GardenLayout {
  if (!Array.isArray(layout) || layout.length !== 9 || !Array.isArray(available)) return layout;
  for (let index = 0; index < 9; index++) {
    if (!has(layout, index) || !allowed(layout[index], available)) return layout;
  }
  if (action === null || typeof action !== 'object' || Array.isArray(action)
    || !has(action, 'type') || !has(action, 'index') || !has(action, 'decoration')
    || action.type !== 'place' || !Number.isInteger(action.index) || action.index < 0 || action.index > 8
    || !allowed(action.decoration, available) || layout[action.index] === action.decoration) return layout;
  const next = [...layout];
  next[action.index] = action.decoration;
  return next;
}
