export const BALANCE_CONTRACT = 'balance-contract-v1';
export type BalancePiece = { id: string; mass: number; slots: number[]; initial: number | null; fixed: boolean };
export type BalanceLevel = { id: string; title: string; pieces: BalancePiece[]; pivots: number[]; initialPivot: number; tasks: {id: string; used: number}[] };
export type BalanceState = { level: number; p: number; positions: Record<string, number | null> };
export type BalanceAction = {type: 'place'; id: string; x: number | null} | {type: 'pivot'; p: number};
function freeze<T>(value: T): T { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; }
export const BALANCE_LEVELS: BalanceLevel[] = freeze([{"id":"B1","title":"一样重，摆两边","pieces":[{"id":"A","mass":1,"slots":[-4,-3,-2,-1,1,2,3,4],"initial":-2,"fixed":false},{"id":"B","mass":1,"slots":[-4,-3,-2,-1,1,2,3,4],"initial":null,"fixed":false}],"pivots":[0],"initialPivot":0,"tasks":[{"id":"balance","used":2}]},{"id":"B2","title":"轻块站远一点","pieces":[{"id":"A","mass":2,"slots":[-2,-1],"initial":-1,"fixed":false},{"id":"B","mass":1,"slots":[1,2,3,4],"initial":null,"fixed":false}],"pivots":[0],"initialPivot":0,"tasks":[{"id":"balance","used":2}]},{"id":"B3","title":"两块一起帮忙","pieces":[{"id":"F","mass":4,"slots":[-2],"initial":-2,"fixed":true},{"id":"A","mass":2,"slots":[1,2,3,4],"initial":null,"fixed":false},{"id":"B","mass":1,"slots":[1,2,3,4],"initial":null,"fixed":false}],"pivots":[0],"initialPivot":0,"tasks":[{"id":"balance","used":3}]},{"id":"B4","title":"支点也能挪","pieces":[{"id":"A","mass":1,"slots":[-4,-3,-2,-1],"initial":-3,"fixed":false},{"id":"F","mass":1,"slots":[1],"initial":1,"fixed":true}],"pivots":[-1,0,1],"initialPivot":0,"tasks":[{"id":"balance","used":2}]},{"id":"B5","title":"只添一块","pieces":[{"id":"F","mass":3,"slots":[-2],"initial":-2,"fixed":true},{"id":"A","mass":3,"slots":[1,2,3,4],"initial":null,"fixed":false},{"id":"B","mass":2,"slots":[1,2,3,4],"initial":null,"fixed":false},{"id":"C","mass":1,"slots":[1,2,3,4],"initial":null,"fixed":false}],"pivots":[0],"initialPivot":0,"tasks":[{"id":"one-extra","used":2}]},{"id":"B6","title":"同台两份委托","pieces":[{"id":"F","mass":4,"slots":[-4],"initial":-4,"fixed":true},{"id":"A","mass":3,"slots":[1,2,3,4],"initial":null,"fixed":false},{"id":"B","mass":2,"slots":[1,2,3,4],"initial":null,"fixed":false},{"id":"C","mass":1,"slots":[1,2,3,4],"initial":null,"fixed":false}],"pivots":[0],"initialPivot":0,"tasks":[{"id":"two-extra","used":3},{"id":"all-extra","used":4}]}]);
export const BALANCE_SOCKETS = freeze([-4,-3,-2,-1,1,2,3,4]);
export function createBalance(level = 1): BalanceState {
  if (!Number.isInteger(level) || level < 1 || level > 6) level = 1;
  const l = BALANCE_LEVELS[level - 1];
  return {level, p: l.initialPivot, positions: Object.fromEntries(l.pieces.map(v => [v.id, v.initial]))};
}
export function validBalance(value: unknown): value is BalanceState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const s = value as BalanceState;
  if (JSON.stringify(Object.keys(s).sort()) !== JSON.stringify(['level','p','positions']) || !Number.isInteger(s.level) || s.level < 1 || s.level > 6) return false;
  const l = BALANCE_LEVELS[s.level - 1];
  if (!Number.isInteger(s.p) || !l.pivots.includes(s.p) || !s.positions || typeof s.positions !== 'object' || Array.isArray(s.positions)) return false;
  if (JSON.stringify(Object.keys(s.positions).sort()) !== JSON.stringify(l.pieces.map(v => v.id).sort())) return false;
  const occupied: number[] = [];
  for (const v of l.pieces) {
    const x = s.positions[v.id];
    if (x !== null && (!Number.isInteger(x) || !v.slots.includes(x))) return false;
    if (v.fixed && x !== v.initial) return false;
    if (x !== null) occupied.push(x);
  }
  return occupied.length === new Set(occupied).size;
}
export function balanceLevel(s: BalanceState) { if (!validBalance(s)) throw Error('Invalid balance state'); return BALANCE_LEVELS[s.level - 1]; }
export function reduceBalance(s: BalanceState, action: unknown): BalanceState {
  const l = balanceLevel(s);
  if (!action || typeof action !== 'object' || Array.isArray(action)) return s;
  const a = action as BalanceAction;
  let next: BalanceState;
  if (a.type === 'place' && Object.keys(a).sort().join(',') === 'id,type,x') {
    const piece = l.pieces.find(v => v.id === a.id);
    if (!piece || piece.fixed || s.positions[a.id] === a.x) return s;
    next = {...s, positions: {...s.positions, [a.id]: a.x}};
  } else if (a.type === 'pivot' && Object.keys(a).sort().join(',') === 'p,type') {
    if (s.p === a.p) return s;
    next = {...s, p: a.p};
  } else return s;
  return validBalance(next) ? next : s;
}
export function balanceResult(s: BalanceState, task = 0) {
  const l = balanceLevel(s); if (!Number.isInteger(task) || !l.tasks[task]) throw Error('Invalid balance task');
  let left = 0, right = 0, used = 0;
  for (const v of l.pieces) {
    const x = s.positions[v.id]; if (x === null) continue;
    used++; const arm = x - s.p;
    if (arm < 0) left += v.mass * -arm; else right += v.mass * arm;
  }
  return {left, right, used, direction: Math.sign(right - left), balanced: left === right, qualified: left === right && left > 0 && used === l.tasks[task].used};
}
export function balanceSlot(x: number | null) { return x === null ? '材料盘' : x === 0 ? '中间' : `${x < 0 ? '左' : '右'}${['零','一','二','三','四'][Math.abs(x)]}`; }
export function balanceLocation(s: BalanceState, id: string) {
  balanceLevel(s); const x = s.positions[id];
  if (x === null) return '在材料盘';
  if (x === s.p) return `孔位${balanceSlot(x)}；在支点上，距0格`;
  return `孔位${balanceSlot(x)}；支点${x < s.p ? '左' : '右'}侧，距${Math.abs(x-s.p)}格`;
}
