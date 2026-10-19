/** 同机轮流小店纯规则；交接、收到和换人均由显式动作推进。 */
import type { Counts, FoodId, GuestId, Orders } from './kitchen.ts';

export type CafeRole = 'child' | 'family';
export type CafePhase = 'order' | 'handoff' | 'cook' | 'served';
export interface CafeState {
  readonly orderer: CafeRole;
  readonly phase: CafePhase;
  readonly selected: GuestId | null;
  readonly orders: Orders;
  readonly plates: Orders;
  readonly receipts: Readonly<Record<GuestId, 'editing' | 'retry' | 'received'>>;
  readonly help: boolean;
}
export type CafeAction =
  | { type: 'role'; role: CafeRole }
  | { type: 'select'; guest: GuestId }
  | { type: 'add' | 'remove'; guest: GuestId; food: FoodId }
  | { type: 'replace'; guest: GuestId; from: FoodId; to: FoodId }
  | { type: 'commit' | 'start' | 'editOrder' | 'swap' | 'help' }
  | { type: 'serveGuest' | 'takeBack'; guest: GuestId };
export interface CafeFeedback {
  readonly ready: boolean;
  readonly matched: boolean;
  readonly guests: Readonly<Record<GuestId, {
    readonly matched: boolean;
    readonly missing: Counts;
    readonly extra: Counts;
  }>>;
}
const isRole = (value: unknown): value is CafeRole => value === 'child' || value === 'family';
const isGuest = (value: unknown): value is GuestId => value === 'rabbit' || value === 'bear';
const isFood = (value: unknown): value is FoodId => value === 'apple' || value === 'strawberry';
const has = (value: object, key: string): boolean => Object.prototype.hasOwnProperty.call(value, key);
const plain = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)
  && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const empty = (): Orders => ({ rabbit: { apple: 0, strawberry: 0 }, bear: { apple: 0, strawberry: 0 } });
const receipts = (): CafeState['receipts'] => ({ rabbit: 'editing', bear: 'editing' });
const total = (value: Counts): number => value.apple + value.strawberry;
const ready = (orders: Orders): boolean => total(orders.rabbit) >= 1 && total(orders.rabbit) <= 3 && total(orders.bear) >= 1 && total(orders.bear) <= 3;
const same = (a: Counts, b: Counts): boolean => a.apple === b.apple && a.strawberry === b.strawberry;
const copyOrders = (orders: Orders): Orders => ({ rabbit: { ...orders.rabbit }, bear: { ...orders.bear } });
const reedit = (state: CafeState, orderer: CafeRole): CafeState => ({
  ...state, orderer, phase: 'order', selected: 'rabbit', plates: empty(), receipts: receipts(), help: false,
});

export function createCafe(orderer: CafeRole = 'child'): CafeState {
  return { orderer: isRole(orderer) ? orderer : 'child', phase: 'order', selected: 'rabbit', orders: empty(), plates: empty(), receipts: receipts(), help: false };
}

export function cafeFeedback(state: CafeState): CafeFeedback {
  const feedback = (guest: GuestId): CafeFeedback['guests'][GuestId] => {
    const order = state.orders[guest];
    const plate = state.plates[guest];
    return {
      matched: same(order, plate),
      missing: { apple: Math.max(0, order.apple - plate.apple), strawberry: Math.max(0, order.strawberry - plate.strawberry) },
      extra: { apple: Math.max(0, plate.apple - order.apple), strawberry: Math.max(0, plate.strawberry - order.strawberry) },
    };
  };
  const guests = { rabbit: feedback('rabbit'), bear: feedback('bear') };
  return { ready: ready(state.orders), matched: guests.rabbit.matched && guests.bear.matched, guests };
}

export function reduceCafe(state: CafeState, action: CafeAction): CafeState {
  if (!plain(action) || !has(action, 'type')) return state;
  switch (action.type) {
    case 'role':
      return state.phase === 'order' && has(action, 'role') && isRole(action.role) && action.role !== state.orderer ? { ...state, orderer: action.role } : state;
    case 'select':
      return (state.phase === 'order' || state.phase === 'cook') && has(action, 'guest') && isGuest(action.guest)
        && state.receipts[action.guest] !== 'received' && action.guest !== state.selected ? { ...state, selected: action.guest } : state;
    case 'replace': {
      if (state.phase !== 'order' || !has(action, 'guest') || !has(action, 'from') || !has(action, 'to')
        || !isGuest(action.guest) || !isFood(action.from) || !isFood(action.to) || action.from === action.to) return state;
      const value = state.orders[action.guest];
      if (value[action.from] < 1) return state;
      return {
        ...state,
        orders: { ...state.orders, [action.guest]: { ...value, [action.from]: value[action.from] - 1, [action.to]: value[action.to] + 1 } },
      };
    }
    case 'add':
    case 'remove': {
      if ((state.phase !== 'order' && state.phase !== 'cook') || !has(action, 'guest') || !has(action, 'food') || !isGuest(action.guest) || !isFood(action.food)) return state;
      const ordering = state.phase === 'order';
      if (!ordering && state.receipts[action.guest] === 'received') return state;
      const field = ordering ? 'orders' : 'plates';
      const value = state[field][action.guest];
      if (action.type === 'add' ? action.guest !== state.selected || total(value) >= (ordering ? 3 : 4) : value[action.food] === 0) return state;
      return {
        ...state,
        [field]: { ...state[field], [action.guest]: { ...value, [action.food]: value[action.food] + (action.type === 'add' ? 1 : -1) } },
        receipts: !ordering && state.receipts[action.guest] === 'retry' ? { ...state.receipts, [action.guest]: 'editing' } : state.receipts,
      };
    }
    case 'commit':
      return state.phase === 'order' && ready(state.orders)
        ? { ...state, phase: 'handoff', selected: null, orders: copyOrders(state.orders), plates: empty(), receipts: receipts(), help: false } : state;
    case 'start':
      return state.phase === 'handoff' ? { ...state, phase: 'cook' } : state;
    case 'serveGuest': {
      if (state.phase !== 'cook' || !has(action, 'guest') || !isGuest(action.guest) || action.guest !== state.selected || state.receipts[action.guest] === 'received') return state;
      const receipt = same(state.orders[action.guest], state.plates[action.guest]) ? 'received' : 'retry';
      if (state.receipts[action.guest] === receipt) return state;
      const nextReceipts = { ...state.receipts, [action.guest]: receipt };
      const served = nextReceipts.rabbit === 'received' && nextReceipts.bear === 'received';
      return { ...state, receipts: nextReceipts, selected: receipt === 'received' ? null : state.selected, phase: served ? 'served' : 'cook', help: served ? false : state.help };
    }
    case 'takeBack':
      return state.phase === 'cook' && has(action, 'guest') && isGuest(action.guest) && state.receipts[action.guest] === 'received'
        ? { ...state, selected: action.guest, receipts: { ...state.receipts, [action.guest]: 'editing' } } : state;
    case 'editOrder':
      return state.phase === 'handoff' || state.phase === 'cook' || state.phase === 'served' ? reedit(state, state.orderer) : state;
    case 'swap':
      return state.phase === 'served' ? reedit(state, state.orderer === 'child' ? 'family' : 'child') : state;
    case 'help':
      return state.phase === 'cook' ? { ...state, help: !state.help } : state;
    default:
      return state;
  }
}
