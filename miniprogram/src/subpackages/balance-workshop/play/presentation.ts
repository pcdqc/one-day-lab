import {balanceLevel, balanceResult, balanceSlot, type BalanceState} from '../../../../../packages/family/balance-workshop.ts';
export const TASKS = ['把另一块放上去，让梁摆平','两块不一样重，让梁摆平','两块都添上，合起来帮忙','挪支点，或挪配重，让梁摆平','只添一块，让梁摆平','同一工作台，试两份委托'];
export function taskLabel(s: BalanceState, task: number) {
  if (s.level === 6) return task === 0 ? '添两块，留一块' : '三块全用';
  return TASKS[s.level-1];
}
export function feedback(s: BalanceState, task: number) {
  const r=balanceResult(s,task), target=balanceLevel(s).tasks[task].used;
  const lines=[r.balanced ? '梁平了' : `${r.direction < 0 ? '左' : '右'}边作用大，向下沉`];
  if (r.qualified) lines.push('这份委托摆好了，可以继续试别的摆法');
  else if (r.used!==target) lines.push(s.level===6 ? (task===0 ? '只添两块，留一块在材料盘' : '三块都要添上') : s.level===5 ? '只添一块，多的拿回材料盘' : '把这关的配重都放上梁');
  else if (s.level===1 || s.level===2) lines.push('看看两块离支点有多远');
  else if (s.level===4) lines.push('支点变了，两边距离也会变');
  else lines.push('换一个孔，或换块配重再看');
  return lines;
}
export function fixedText(s: BalanceState) { return balanceLevel(s).pieces.filter(v=>v.fixed).map(v=>`${v.id}固定：${v.mass}份重，${balanceSlot(s.positions[v.id])}`).join('；'); }
