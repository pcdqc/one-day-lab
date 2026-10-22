import test from 'node:test';
import assert from 'node:assert/strict';
import {checkWaterDesign,WATER_CATALOG} from '../scripts/water-share-design-check.mjs';
import {createWater,createWaterSession,waterTransition,waterCommit,waterUndo,waterRecall,waterSessionValid,waterSolved,waterValid,waterFeedback} from '../packages/family/water-share.ts';
const act=(s,a)=>{const r=waterCommit(s,a);assert.equal(r.result.ok,true,a);assert.equal(waterSessionValid(r.session),true);return r.session;};
test('actual TS: independent 300-state / 4047-action domain and 14 approved traces',()=>{assert.equal(checkWaterDesign().comparisons,4047);});
test('one-step undo and delivery checkpoints stay consistent; rejects do not consume recovery',()=>{
 let s=createWaterSession('L6b');s=act(s,'A>B');const beforeP=structuredClone(s.state);s=act(s,'A>P');
 const checkpoint=structuredClone(s);assert.equal(s.deliveries.length,1);
 const rejected=waterCommit(s,'B>P');assert.equal(rejected.session,s);assert.equal(rejected.result.ok,false);assert.deepEqual(s,checkpoint);
 s=act(s,'B>A');s=act(s,'A>S');s=act(s,'S>B'); // several later pours, still one delivery checkpoint
 s=waterRecall(s);assert.deepEqual(s.state,beforeP);assert.equal(s.deliveries.length,0);assert.equal(s.previous,null);
 s=act(s,'A>P');s=act(s,'B>Q');assert.equal(s.deliveries.length,2);assert.equal(waterSolved(s.state),true);
 const solved=structuredClone(s);s=waterUndo(s);assert.equal(s.deliveries.length,1);assert.equal(s.previous,null);assert.equal(s.ever,true);assert.equal(waterSolved(s.state),false);
 s=waterRecall(s);assert.deepEqual(s.state,beforeP);assert.equal(s.deliveries.length,0);
 s=waterRecall(solved);assert.equal(s.deliveries.length,1);s=waterRecall(s);assert.deepEqual(s.state,beforeP);
});
test('L5 early-three dead end is restored exactly before delivery, no refill or blanket three-first prohibition',()=>{
 let s=createWaterSession('L5');s=act(s,'S>B');const before=structuredClone(s.state);s=act(s,'B>Q');assert.match(waterFeedback(s.state).join(' '),/退回/);
 s=waterRecall(s);assert.deepEqual(s.state,before);assert.equal(s.state.v.concat(s.state.d).reduce((a,b)=>a+b,0),8);
 let alternate=createWaterSession('L5');for(const a of WATER_CATALOG.variants.find(l=>l.id==='L5').strategies[1])alternate=act(alternate,a);assert.equal(waterSolved(alternate.state),true);
});
test('corruption, invalid actions and duplicate deliveries never manufacture water or success',()=>{
 const s=createWater('L4');
 for(const v of [[-1,0,0],[NaN,0,0],[Infinity,0,0],[10.5,0,0],[11,0,0],[0,0,0]]){const bad={...s,v};assert.equal(waterValid(bad),false);assert.equal(waterSolved(bad),false);assert.equal(waterTransition(bad,'S>A').ok,false);}
 for(const a of [null,{},[],5,'S>A:4','P>A','S>Q','S > A'])assert.equal(waterTransition(s,a).ok,false);
 let g=createWaterSession('L6a');g=act(g,'A>P');const before=structuredClone(g);assert.equal(waterCommit(g,'S>P').result.ok,false);assert.deepEqual(g,before);
 g.deliveries[0].v[0]++;assert.equal(waterSessionValid(g),false);assert.equal(waterCommit(g,'S>A').result.ok,false);
});
test('every primary-trace edge can undo one step including delivered-water stack and completion marker',()=>{
 for(const l of WATER_CATALOG.variants){let g=createWaterSession(l.id);for(const a of l.strategies[0]){const before=structuredClone(g);g=act(g,a);const undone=waterUndo(g);assert.deepEqual(undone.state,before.state);assert.deepEqual(undone.deliveries,before.deliveries);assert.equal(undone.previous,null);}}
});
