import test from 'node:test';
import assert from 'node:assert/strict';
import {BALANCE_LEVELS,createBalance,validBalance,reduceBalance,balanceResult,balanceLocation} from '../packages/family/balance-workshop.ts';
import {BALANCE_CATALOG,checkBalanceDesign,statesFor,oracleResult} from '../scripts/balance-workshop-design-check.mjs';

test('平衡台真实TS规则与获批目录及独立单位质量oracle逐状态/动作相符',()=>{
 const summary=checkBalanceDesign();
 assert.deepEqual(summary.map(l=>[l.legal,l.reachable,l.solutions]),[[73,73,[8]],[15,15,[2]],[21,21,[2]],[15,15,[2]],[73,73,[2]],[73,73,[1,2]]]);
 assert.equal(summary.reduce((n,l)=>n+l.transitions,0),2484);
});
test('平衡台全部主解、不同解、错误反例与原位恢复轨迹由真实reducer重放',()=>{
 for(const [i,l] of BALANCE_CATALOG.levels.entries()) {
  const replay=(actions,start=createBalance(i+1),task=0)=>{let s=start;for(const a of actions){const before=structuredClone(s),next=reduceBalance(s,a);assert.notEqual(next,s);assert.deepEqual(s,before);s=next;const ref=oracleResult(l,s,task);assert.equal(balanceResult(s,task).qualified,ref.qualified);}return s;};
  const main=replay(l.paths.main);assert.ok(balanceResult(main).qualified);
  const alternate=replay(l.paths.alternative,undefined,i===5?1:0);assert.ok(balanceResult(alternate,i===5?1:0).qualified);assert.notDeepEqual(main,alternate);
  const wrong=replay(l.paths.counterexample);assert.equal(balanceResult(wrong).qualified,false);assert.ok(balanceResult(replay(l.paths.recovery,wrong)).qualified);
  if(i===5){assert.equal(balanceResult(main,1).qualified,false);assert.ok(balanceResult(replay(l.commissionContinuation,main,1),1).qualified);}
 }
});
test('平衡台移动支点只改变力臂，支点与孔重合时距0且不计该侧作用',()=>{
 const s=createBalance(4),before=structuredClone(s),next=reduceBalance(s,{type:'pivot',p:-1});
 assert.deepEqual(s,before);assert.deepEqual(next.positions,s.positions);assert.equal(balanceResult(next).left,2);assert.equal(balanceResult(next).right,2);
 const zero=reduceBalance(next,{type:'place',id:'A',x:-1});assert.match(balanceLocation(zero,'A'),/在支点上，距0格/);assert.equal(balanceResult(zero).left,0);assert.equal(balanceResult(zero).right,2);
});
test('平衡台同重不等力矩、用料不同即使梁平也不能满足委托',()=>{
 let s=reduceBalance(createBalance(),{type:'place',id:'B',x:1});assert.deepEqual([balanceResult(s).left,balanceResult(s).right],[2,1]);
 s=createBalance(6);s=reduceBalance(s,{type:'place',id:'A',x:4});s=reduceBalance(s,{type:'place',id:'B',x:2});assert.ok(balanceResult(s).qualified);assert.equal(balanceResult(s,1).balanced,true);assert.equal(balanceResult(s,1).qualified,false);
});
test('平衡台损坏状态拒绝，固定目录不能由外部改写，动作绝不增减库存',()=>{
 for(let n=1;n<=6;n++) {
  const s=createBalance(n);for(const broken of [{...s,positions:{...s.positions,clone:1}},{...s,p:NaN},{...s,level:1.5},{...s,positions:[]},{...s,extra:1}]){assert.equal(validBalance(broken),false);assert.throws(()=>reduceBalance(broken,{type:'pivot',p:0}),/Invalid/);}
  for(const state of statesFor(BALANCE_CATALOG.levels[n-1],n-1)) assert.deepEqual(Object.keys(state.positions).sort(),BALANCE_LEVELS[n-1].pieces.map(v=>v.id).sort());
 }
 const inherited=Object.assign(Object.create({A:-2,B:2}),{'A,B':1});assert.equal(validBalance({level:1,p:0,positions:inherited}),false);
 assert.throws(()=>BALANCE_LEVELS[0].pieces[0].mass=999,TypeError);
 assert.equal(createBalance(99).level,1);assert.equal(createBalance(NaN).level,1);
});
