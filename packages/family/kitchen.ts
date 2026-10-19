/** 双客人小厨房纯规则；界面、计时、示范与奖励由调用者管理。 */
export type FoodId = 'apple' | 'strawberry';
export type GuestId = 'rabbit' | 'bear';
export type KitchenLevel = 1 | 2 | 3;
export type Counts = Readonly<Record<FoodId, number>>;
export type Orders = Readonly<Record<GuestId, Counts>>;
export interface KitchenTask {
  readonly rules: 2;
  readonly level: KitchenLevel;
  readonly orders: Orders;
  readonly changedOrder: { readonly guest: GuestId; readonly order: Counts } | null;
}
export interface KitchenState {
  readonly task: KitchenTask;
  readonly selected: GuestId | null;
  readonly plates: Orders;
  readonly orderChanged: boolean;
  readonly phase: 'edit' | 'served';
  readonly receipts: Readonly<Record<GuestId, 'editing' | 'retry' | 'received'>>;
}
export type KitchenAction =
  | { type: 'select'; guest: GuestId }
  | { type: 'add'; guest: GuestId; food: FoodId }
  | { type: 'remove'; guest: GuestId; food: FoodId }
  | { type: 'serveGuest'; guest: GuestId }
  | { type: 'takeBack'; guest: GuestId }
  | { type: 'changeOrder' };
export interface KitchenFeedback {
  readonly orders: Orders;
  readonly matched: boolean;
  readonly guests: Readonly<Record<GuestId, {
    readonly matched: boolean;
    readonly missing: Counts;
    readonly extra: Counts;
  }>>;
}
const guests = ['rabbit', 'bear'] as const;
const foods = ['apple', 'strawberry'] as const;
const isGuest = (value: unknown): value is GuestId => value === 'rabbit' || value === 'bear';
const isFood = (value: unknown): value is FoodId => value === 'apple' || value === 'strawberry';
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const has = (value: object, key: string): boolean => Object.prototype.hasOwnProperty.call(value, key);
const own = (value: Record<string, unknown>, keys: readonly string[]): boolean => keys.every(key => has(value, key));
const counts = (value: unknown): value is Counts => record(value) && own(value, foods) && foods.every(food => typeof value[food] === 'number' && Number.isInteger(value[food]) && (value[food] as number) >= 0);
const copyCounts = (value: Counts): Counts => ({ apple: value.apple, strawberry: value.strawberry });
const copyOrders = (value: Orders): Orders => ({ rabbit: copyCounts(value.rabbit), bear: copyCounts(value.bear) });
const same = (a: Counts, b: Counts): boolean => a.apple === b.apple && a.strawberry === b.strawberry;
const mixed = (value: Counts): boolean => value.apple > 0 && value.strawberry > 0;
const compare = (a: Counts, b: Counts): number => a.apple - b.apple || a.strawberry - b.strawberry;
function recipe(value: Counts, level: KitchenLevel): boolean {
  const total = value.apple + value.strawberry;
  return level === 1 ? total >= 1 && total <= 2 && !mixed(value) : total >= 2 && total <= 3;
}
function legalOrders(orders: Orders, level: KitchenLevel): boolean {
  return recipe(orders.rabbit, level) && recipe(orders.bear, level) && !same(orders.rabbit, orders.bear)
    && (level === 1 ? (orders.rabbit.apple > 0) !== (orders.bear.apple > 0) : mixed(orders.rabbit) || mixed(orders.bear));
}
function candidates(orders: Orders): NonNullable<KitchenTask['changedOrder']>[] {
  const result: NonNullable<KitchenTask['changedOrder']>[] = [];
  for (const guest of guests) for (const food of foods) {
    if (orders[guest][food] === 0) continue;
    const other = food === 'apple' ? 'strawberry' : 'apple';
    const order = { ...orders[guest], [food]: orders[guest][food] - 1, [other]: orders[guest][other] + 1 };
    if (legalOrders({ ...orders, [guest]: order }, 2)) result.push({ guest, order });
  }
  return result;
}
function orderPool(level: KitchenLevel): Orders[] {
  const recipes: Counts[] = [];
  for (let apple = 0; apple <= 3; apple++) for (let strawberry = 0; strawberry <= 3; strawberry++) {
    const value = { apple, strawberry };
    if (recipe(value, level)) recipes.push(value);
  }
  const pool: Orders[] = [];
  for (const rabbit of recipes) for (const bear of recipes) {
    const orders = { rabbit, bear };
    if (legalOrders(orders, level) && (level !== 3 || candidates(orders).length > 0)) pool.push(orders);
  }
  return pool;
}

export function makeKitchenTasks(level: number, seed: number): KitchenTask[] {
  const normalized: KitchenLevel = level === 2 || level === 3 ? level : 1;
  let x = (seed >>> 0) || 1;
  const random = (): number => { x = (Math.imul(1664525, x) + 1013904223) >>> 0; return x / 4294967296; };
  const pool = orderPool(normalized);
  const a = pool.filter(orders => compare(orders.rabbit, orders.bear) < 0);
  const b = pool.filter(orders => compare(orders.rabbit, orders.bear) > 0);
  const startA = random() < 0.5;
  for (const group of [a, b]) for (let i = group.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [group[i], group[j]] = [group[j], group[i]];
  }
  const positions = [0, 0];
  const selected: Orders[] = [];
  for (let i = 0; i < 5; i++) {
    const side = (i % 2 === 0) === startA ? 0 : 1;
    selected.push([a, b][side][positions[side]++]);
  }
  return selected.map(orders => {
    const options = normalized === 3 ? candidates(orders) : [];
    const changedOrder = normalized === 3 ? options[Math.floor(random() * options.length)] : null;
    return { rules: 2, level: normalized, orders: copyOrders(orders), changedOrder: changedOrder ? { guest: changedOrder.guest, order: copyCounts(changedOrder.order) } : null };
  });
}

export function createKitchen(task: unknown): KitchenState | null {
  if (!record(task) || !own(task, ['rules', 'level', 'orders', 'changedOrder']) || task.rules !== 2 || (task.level !== 1 && task.level !== 2 && task.level !== 3)) return null;
  const orders = task.orders;
  if (!record(orders) || !own(orders, guests) || !counts(orders.rabbit) || !counts(orders.bear)) return null;
  const initial = { rabbit: orders.rabbit, bear: orders.bear };
  if (!legalOrders(initial, task.level)) return null;
  let changedOrder: KitchenTask['changedOrder'] = null;
  if (task.level === 3) {
    const change = task.changedOrder;
    if (!record(change) || !own(change, ['guest', 'order']) || !isGuest(change.guest) || !counts(change.order)) return null;
    if (!candidates(initial).some(candidate => candidate.guest === change.guest && same(candidate.order, change.order as Counts))) return null;
    changedOrder = { guest: change.guest, order: copyCounts(change.order) };
  } else if (task.changedOrder !== null) return null;
  return {
    task: { rules: 2, level: task.level, orders: copyOrders(initial), changedOrder },
    selected: null, plates: { rabbit: { apple: 0, strawberry: 0 }, bear: { apple: 0, strawberry: 0 } },
    orderChanged: false, phase: 'edit', receipts: { rabbit: 'editing', bear: 'editing' },
  };
}

export function kitchenFeedback(state: KitchenState): KitchenFeedback {
  const change = state.task.changedOrder;
  const orders = state.orderChanged && change ? { ...state.task.orders, [change.guest]: change.order } : state.task.orders;
  const feedback = (guest: GuestId): KitchenFeedback['guests'][GuestId] => {
    const missing = { apple: Math.max(0, orders[guest].apple - state.plates[guest].apple), strawberry: Math.max(0, orders[guest].strawberry - state.plates[guest].strawberry) };
    const extra = { apple: Math.max(0, state.plates[guest].apple - orders[guest].apple), strawberry: Math.max(0, state.plates[guest].strawberry - orders[guest].strawberry) };
    return { matched: same(orders[guest], state.plates[guest]), missing, extra };
  };
  const results = { rabbit: feedback('rabbit'), bear: feedback('bear') };
  return { orders, guests: results, matched: results.rabbit.matched && results.bear.matched };
}

export function reduceKitchen(state: KitchenState, action: KitchenAction): KitchenState {
  if (state.phase !== 'edit' || !record(action) || !has(action, 'type')) return state;
  switch (action.type) {
    case 'select':
      return has(action, 'guest') && isGuest(action.guest) && state.receipts[action.guest] !== 'received' && action.guest !== state.selected ? { ...state, selected: action.guest } : state;
    case 'add':
    case 'remove': {
      if (!own(action, ['guest', 'food']) || !isGuest(action.guest) || !isFood(action.food) || state.receipts[action.guest] === 'received') return state;
      const plate = state.plates[action.guest];
      if (action.type === 'add' ? action.guest !== state.selected || plate.apple + plate.strawberry >= 4 : plate[action.food] === 0) return state;
      return {
        ...state,
        plates: { ...state.plates, [action.guest]: { ...plate, [action.food]: plate[action.food] + (action.type === 'add' ? 1 : -1) } },
        receipts: state.receipts[action.guest] === 'retry' ? { ...state.receipts, [action.guest]: 'editing' } : state.receipts,
      };
    }
    case 'serveGuest': {
      if (!has(action, 'guest') || !isGuest(action.guest) || action.guest !== state.selected || state.receipts[action.guest] === 'received') return state;
      const receipt = kitchenFeedback(state).guests[action.guest].matched ? 'received' : 'retry';
      if (receipt === state.receipts[action.guest]) return state;
      const receipts = { ...state.receipts, [action.guest]: receipt };
      return { ...state, receipts, selected: receipt === 'received' ? null : state.selected, phase: receipts.rabbit === 'received' && receipts.bear === 'received' ? 'served' : 'edit' };
    }
    case 'takeBack':
      return has(action, 'guest') && isGuest(action.guest) && state.receipts[action.guest] === 'received'
        ? { ...state, selected: action.guest, receipts: { ...state.receipts, [action.guest]: 'editing' } } : state;
    case 'changeOrder': {
      const change = state.task.changedOrder;
      return state.task.level === 3 && change && !state.orderChanged
        ? { ...state, orderChanged: true, receipts: state.receipts[change.guest] === 'editing' ? state.receipts : { ...state.receipts, [change.guest]: 'editing' } } : state;
    }
    default:
      return state;
  }
}
