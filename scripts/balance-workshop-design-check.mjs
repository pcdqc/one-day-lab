import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {BALANCE_LEVELS, BALANCE_CONTRACT, createBalance, validBalance, reduceBalance, balanceResult} from '../packages/family/balance-workshop.ts';
// Frozen reviewed fixture. Independent oracle never calls product validity or moment functions.
export const BALANCE_CATALOG = {"version":"balance-contract-v1","status":"draft-awaiting-independent-plan-review","model":{"slots":[-4,-3,-2,-1,1,2,3,4],"beamMass":0,"uniformGravity":true,"pointLoads":true,"oneLoadPerSocket":true,"displayAngle":"sign only, -8/0/+8 degrees; not a physical settled angle","rack":null},"levels":[{"id":"B1","title":"一样重，摆两边","pieces":[{"id":"A","mass":1,"slots":[-4,-3,-2,-1,1,2,3,4],"initial":-2,"fixed":false},{"id":"B","mass":1,"slots":[-4,-3,-2,-1,1,2,3,4],"initial":null,"fixed":false}],"pivots":[0],"initialPivot":0,"tasks":[{"id":"balance","used":2}],"paths":{"main":[{"type":"place","id":"B","x":2}],"alternative":[{"type":"place","id":"A","x":-1},{"type":"place","id":"B","x":1}],"counterexample":[{"type":"place","id":"B","x":1}],"recovery":[{"type":"place","id":"B","x":2}]}},{"id":"B2","title":"轻块站远一点","pieces":[{"id":"A","mass":2,"slots":[-2,-1],"initial":-1,"fixed":false},{"id":"B","mass":1,"slots":[1,2,3,4],"initial":null,"fixed":false}],"pivots":[0],"initialPivot":0,"tasks":[{"id":"balance","used":2}],"paths":{"main":[{"type":"place","id":"B","x":2}],"alternative":[{"type":"place","id":"A","x":-2},{"type":"place","id":"B","x":4}],"counterexample":[{"type":"place","id":"B","x":1}],"recovery":[{"type":"place","id":"B","x":2}]}},{"id":"B3","title":"两块一起帮忙","pieces":[{"id":"F","mass":4,"slots":[-2],"initial":-2,"fixed":true},{"id":"A","mass":2,"slots":[1,2,3,4],"initial":null,"fixed":false},{"id":"B","mass":1,"slots":[1,2,3,4],"initial":null,"fixed":false}],"pivots":[0],"initialPivot":0,"tasks":[{"id":"balance","used":3}],"paths":{"main":[{"type":"place","id":"A","x":2},{"type":"place","id":"B","x":4}],"alternative":[{"type":"place","id":"A","x":3},{"type":"place","id":"B","x":2}],"counterexample":[{"type":"place","id":"A","x":2},{"type":"place","id":"B","x":3}],"recovery":[{"type":"place","id":"B","x":4}]}},{"id":"B4","title":"支点也能挪","pieces":[{"id":"A","mass":1,"slots":[-4,-3,-2,-1],"initial":-3,"fixed":false},{"id":"F","mass":1,"slots":[1],"initial":1,"fixed":true}],"pivots":[-1,0,1],"initialPivot":0,"tasks":[{"id":"balance","used":2}],"paths":{"main":[{"type":"pivot","p":-1}],"alternative":[{"type":"place","id":"A","x":-1}],"counterexample":[{"type":"pivot","p":1}],"recovery":[{"type":"pivot","p":-1}]}},{"id":"B5","title":"只添一块","pieces":[{"id":"F","mass":3,"slots":[-2],"initial":-2,"fixed":true},{"id":"A","mass":3,"slots":[1,2,3,4],"initial":null,"fixed":false},{"id":"B","mass":2,"slots":[1,2,3,4],"initial":null,"fixed":false},{"id":"C","mass":1,"slots":[1,2,3,4],"initial":null,"fixed":false}],"pivots":[0],"initialPivot":0,"tasks":[{"id":"one-extra","used":2}],"paths":{"main":[{"type":"place","id":"A","x":2}],"alternative":[{"type":"place","id":"B","x":3}],"counterexample":[{"type":"place","id":"C","x":4}],"recovery":[{"type":"place","id":"C","x":null},{"type":"place","id":"A","x":2}]}},{"id":"B6","title":"同台两份委托","pieces":[{"id":"F","mass":4,"slots":[-4],"initial":-4,"fixed":true},{"id":"A","mass":3,"slots":[1,2,3,4],"initial":null,"fixed":false},{"id":"B","mass":2,"slots":[1,2,3,4],"initial":null,"fixed":false},{"id":"C","mass":1,"slots":[1,2,3,4],"initial":null,"fixed":false}],"pivots":[0],"initialPivot":0,"tasks":[{"id":"two-extra","used":3},{"id":"all-extra","used":4}],"paths":{"main":[{"type":"place","id":"A","x":4},{"type":"place","id":"B","x":2}],"alternative":[{"type":"place","id":"A","x":2},{"type":"place","id":"B","x":3},{"type":"place","id":"C","x":4}],"counterexample":[{"type":"place","id":"A","x":4},{"type":"place","id":"B","x":2},{"type":"place","id":"C","x":1}],"recovery":[{"type":"place","id":"C","x":null}]},"secondTaskPaths":{"main":[{"type":"place","id":"A","x":2},{"type":"place","id":"B","x":3},{"type":"place","id":"C","x":4}],"alternative":[{"type":"place","id":"A","x":4},{"type":"place","id":"B","x":1},{"type":"place","id":"C","x":2}],"counterexample":[{"type":"place","id":"A","x":4},{"type":"place","id":"B","x":2}],"recovery":[{"type":"place","id":"B","x":1},{"type":"place","id":"C","x":2}]},"commissionContinuation":[{"type":"place","id":"B","x":1},{"type":"place","id":"C","x":2}]}]};
export function statesFor(level,index) {
  const states=[];
  function enumerate(i,positions,p) {
    if(i===level.pieces.length) {states.push({level:index+1,p,positions}); return;}
    const v=level.pieces[i];
    for(const x of v.fixed?[v.initial]:[null,...v.slots]) {
      if(x!==null && Object.values(positions).includes(x)) continue;
      enumerate(i+1,{...positions,[v.id]:x},p);
    }
  }
  for(const p of level.pivots) enumerate(0,{},p);
  return states;
}
export function oracleResult(level,s,task=0) {
  const units=[],xs=[];
  for(const v of level.pieces) {const x=s.positions[v.id]; if(x===null) continue; xs.push(x); for(let k=0;k<v.mass;k++) units.push(x);}
  const signed=units.reduce((sum,x)=>sum+x-s.p,0), both=xs.some(x=>x<s.p)&&xs.some(x=>x>s.p);
  return {direction:Math.sign(signed),used:xs.length,qualified:signed===0&&both&&xs.length===level.tasks[task].used,signed};
}
export const key=s=>JSON.stringify([s.p,...Object.keys(s.positions).sort().map(k=>s.positions[k])]);
export function probes(level) {
  return [null,[],true,{}, {type:'pivot',p:0,extra:1},{type:'place',id:'missing',x:1},{type:'place',id:[],x:1},
    ...[-2,-1,0,1,2,NaN,Infinity,true,null,{}].map(p=>({type:'pivot',p})),
    ...level.pieces.flatMap(v=>[null,-5,-4,-3,-2,-1,0,1,2,3,4,5,NaN,Infinity,true,1.5,'2',[],{}].map(x=>({type:'place',id:v.id,x})))];
}
function referenceMove(level,s,a,legal) {
  if(!a || typeof a!=='object' || Array.isArray(a)) return s;
  let candidate;
  if(a.type==='pivot' && Object.keys(a).sort().join(',')==='p,type' && Number.isInteger(a.p)) candidate={...s,p:a.p};
  else if(a.type==='place' && Object.keys(a).sort().join(',')==='id,type,x' && typeof a.id==='string' && level.pieces.some(v=>v.id===a.id&&!v.fixed) && (a.x===null||Number.isInteger(a.x))) candidate={...s,positions:{...s.positions,[a.id]:a.x}};
  return candidate && legal.has(key(candidate)) ? candidate : s;
}
export function checkBalanceDesign() {
  assert.equal(BALANCE_CONTRACT,BALANCE_CATALOG.version);
  const expected=BALANCE_CATALOG.levels.map(({id,title,pieces,pivots,initialPivot,tasks})=>({id,title,pieces,pivots,initialPivot,tasks}));
  assert.deepEqual(BALANCE_LEVELS,expected,'reviewed contract changed');
  return BALANCE_CATALOG.levels.map((l,i)=>{
    const states=statesFor(l,i), legal=new Set(states.map(key)), edges=new Map(states.map(s=>[key(s),new Set()])); let transitions=0;
    const solutions=l.tasks.map(()=>0);
    for(const s of states) {
      assert.ok(validBalance(s));
      l.tasks.forEach((_,task)=>{const actual=balanceResult(s,task),ref=oracleResult(l,s,task);
        assert.equal(actual.direction,ref.direction); assert.equal(actual.right-actual.left,ref.signed); assert.equal(actual.used,ref.used); assert.equal(actual.qualified,ref.qualified);
        if(actual.qualified) solutions[task]++;
      });
      for(const a of probes(l)) {
        const old=structuredClone(s), next=reduceBalance(s,a), ref=referenceMove(l,s,a,legal);
        assert.deepEqual(s,old); assert.deepEqual(next,ref); assert.deepEqual(reduceBalance(next,a),next);
        if(key(next)!==key(s)) {transitions++; edges.get(key(s)).add(key(next));}
      }
    }
    const reached=new Set([key(createBalance(i+1))]),queue=[...reached];
    for(let n=0;n<queue.length;n++) for(const neighbor of edges.get(queue[n])) if(!reached.has(neighbor)) {reached.add(neighbor);queue.push(neighbor);}
    assert.equal(reached.size,states.length);
    for(const [from,tos] of edges) for(const to of tos) assert.ok(edges.get(to).has(from),'cannot undo legal placement');
    for(const task of l.tasks.keys()) assert.equal(balanceResult(createBalance(i+1),task).qualified,false);
    for(const [task,count] of solutions.entries()) assert.ok(count>0,`${l.id}/${task} no solution`);
    return {id:l.id,legal:states.length,reachable:reached.size,solutions,transitions};
  });
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(checkBalanceDesign(),null,2));
