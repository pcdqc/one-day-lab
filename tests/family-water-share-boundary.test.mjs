import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {buildRealWaterHarness} from './family-water-share-runtime-harness.mjs';
const {harness,folder}=await buildRealWaterHarness('boundary');
const KEY='family-play:v1',copy=x=>structuredClone(x),observations=[];
const zero=(h,before)=>{assert.equal(h.writes()-before.writes,0,'stale/pure event must write zero');};
test('r4 old exit failure after clear creates no record; new epoch active budget is untouched',()=>{
 for(const active of [false,true]){const h=harness();h.enter();h.p.home(h.event());const fail=h.navigation.at(-1).fail;assert.equal(h.owner.clearFamily(),true);if(active){assert.equal(h.owner.patchState({ready:true,playReady:true,limit:10}),true);h.api.readFamilySnapshot(true);}h.advance(1000);const before=h.stats(),budget=h.budget();fail();zero(h,before);assert.equal(h.reads()-before.reads,0);assert.deepEqual(h.budget(),budget);if(!active)assert.equal(h.storage.has(KEY),false);observations.push({id:'old-exit',newEpochActive:active,writes:0,recordRecreated:false});}
});
test('r4 old onHide after new epoch activation and duplicate hide perform no settlement',()=>{
 const h=harness();h.enter();h.owner.clearFamily();h.owner.patchState({ready:true,playReady:true,limit:10});h.api.readFamilySnapshot(true);h.advance(1000);const before=h.stats(),budget=h.budget();h.p.onHide();zero(h,before);assert.equal(h.reads()-before.reads,0);assert.deepEqual(h.budget(),budget);h.advance(1000);const again=h.stats();h.p.onHide();zero(h,again);assert.deepEqual(h.budget(),budget);observations.push({id:'old-hide',writes:0});
});
test('r4 stale token and hidden retry are rejected before any checked or budget read',()=>{
 const h=harness();h.enter();const old=h.event({id:'S'});h.p.onHide();h.p.onShow();h.advance(1);const before=h.stats();h.p.choose(old);zero(h,before);assert.equal(h.reads()-before.reads,0);
 h.faults.read=true;h.p.tick();assert.equal(h.p.data.view,'unavailable');const retry=h.event();h.p.onHide();h.faults.read=false;h.advance(1);const hidden=h.stats();h.p.retryRead(retry);zero(h,hidden);assert.equal(h.reads()-hidden.reads,0);assert.equal(h.p._visible,false);observations.push({id:'stale-hidden',writes:0,reads:0});
});
test('r4 cross-ms 60 pure moves,10 measurements,20 view-ack frames cause zero budget writes and no formal change',()=>{
 const h=harness();h.enter();h.touch('touchStart','S',[[30,320]]);assert.ok(h.p._gesture);const formal=h.formal();const groups=[];
 for(const [name,n,fn]of [['move',60,i=>h.touch('touchMove','S',[[50+i,320]])],['measure',10,()=>h.p.measure()],['viewAckFrame',20,()=>h.p.render()]]){const before=h.stats();for(let i=0;i<n;i++){h.advance(1);fn(i);}const writes=h.writes()-before.writes;assert.equal(writes,0,name);assert.deepEqual(h.formal(),formal);groups.push({name,events:n,writes});}
 observations.push({id:'pure-frames',groups,note:'No RAF engine in water-share;20 actual render/ack callbacks tested instead.'});
 h.now(2000);h.intervals.values().next().value();assert.equal(h.budget().used,1000);h.now(2100);h.touch('touchEnd','S',[],[[160,200]]);assert.ok(h.p._preview);assert.equal(h.budget().used,1100);h.now(2200);h.action('confirm');assert.deepEqual(Array.from(h.p.game().state.v),[2,4,0]);assert.equal(h.budget().used,1200);h.now(2300);h.p.onHide();assert.equal(h.budget().used,1300);assert.equal(h.budget().active,null);
});
test('r4 old timer and delayed view callback cannot settle a new visible session',()=>{
 const h=harness();h.enter();const timer=h.intervals.values().next().value;h.p.onHide();h.p.onShow();h.advance(1000);const before=h.stats(),budget=h.budget();timer();zero(h,before);assert.equal(h.reads()-before.reads,0);assert.deepEqual(h.budget(),budget);h.intervals.values().next().value();assert.equal(h.budget().used,1000);
 h.faults.delayView=true;h.p.render();const ack=h.callbacks.shift();h.owner.clearFamily();h.owner.patchState({ready:true,playReady:true,limit:10});h.api.readFamilySnapshot(true);h.advance(1);const stale=h.stats(),current=h.budget();ack();zero(h,stale);assert.equal(h.reads()-stale.reads,0);assert.deepEqual(h.budget(),current);observations.push({id:'old-timer-view',writes:0});
});
test('r4 new same-epoch visible Page owns activity; previous exit failure and hide cannot pause it',()=>{
 const h=harness();h.enter();h.p.home(h.event());const fail=h.navigation.at(-1).fail;h.advance(1000);const next=h.newPage();assert.equal(next.data.view,'play');const before=h.stats(),budget=h.budget();h.advance(1);fail();zero(h,before);assert.equal(h.reads()-before.reads,0);assert.deepEqual(h.budget(),budget);const hidden=h.stats();h.p.onHide();zero(h,hidden);assert.deepEqual(h.budget(),budget);observations.push({id:'new-visible-owner',writes:0});
});
test('r4 readonly frame failure pauses once, preserves formal state and current retry/timer resume normal accounting',()=>{
 const h=harness();h.enter();h.move('S>A');h.touch('touchStart','S',[[30,320]]);const formal=h.formal();h.now(4000);h.faults.read=true;const before=h.stats();h.touch('touchMove','S',[[70,320]]);zero(h,before);assert.equal(h.p.data.view,'unavailable');assert.equal(h.p._visible,true);assert.equal(h.p._gesture,null);assert.deepEqual(h.formal(),formal);h.now(14000);h.faults.read=false;h.retry();assert.equal(h.p.data.view,'play');assert.equal(h.budget().used,3000);h.now(16000);h.p.tick();h.p.onHide();assert.equal(h.budget().used,5000);assert.deepEqual(h.formal(),formal);observations.push({id:'current-fault-recovery',used:5000,formalRetained:true});
});
process.on('exit',()=>fs.writeFileSync(path.join(folder,'boundary-observations.json'),JSON.stringify({scope:'Actual main/facade singleton,normal bundle and synthetic Map/time only',expectedCases:7,completedCases:observations.filter(x=>x.id!=='old-exit').length+(observations.some(x=>x.id==='old-exit')?1:0),observations},null,2)+'\n'));
