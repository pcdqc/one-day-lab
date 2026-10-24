import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {transformSync} from 'esbuild';

const code=transformSync(fs.readFileSync('miniprogram/src/subpackages/print-shop/play/reveal.ts','utf8'),{loader:'ts',format:'cjs'}).code;
function harness(){
 let now=1000,id=0,current=true;const timers=new Map(),renders=[],finishes=[],module={exports:{}};
 vm.runInNewContext(code,{module,exports:module.exports,setTimeout:(f,delay)=>{timers.set(++id,{f,delay});return id;},clearTimeout:id=>timers.delete(id)});
 const driver=module.exports.printReveal({current:()=>current,now:()=>now,render:(p,ack)=>renders.push({p,ack}),finish:d=>finishes.push(d)});
 const fire=delay=>{const entry=[...timers].find(([,t])=>t.delay===delay);assert.ok(entry);timers.delete(entry[0]);entry[1].f();};
 return{driver,timers,renders,finishes,fire,time:t=>now=t,invalidate:()=>current=false};
}
test('print view animation waits for each acknowledgement and ignores duplicate acknowledgements',()=>{
 const h=harness();h.driver.start();h.driver.start();assert.equal(h.renders.length,1);assert.equal(h.renders[0].p,0);assert.equal(h.timers.size,1);
 h.renders[0].ack();h.renders[0].ack();assert.equal(h.timers.size,2);h.time(1210);h.fire(16);assert.equal(h.renders[1].p,.5);assert.equal(h.timers.size,1);
 h.time(1420);h.renders[1].ack();h.renders[1].ack();h.fire(16);assert.equal(h.renders[2].p,1);assert.deepEqual(h.finishes,[]);
 h.renders[2].ack();h.renders[2].ack();assert.deepEqual(h.finishes,[false]);assert.equal(h.timers.size,0);
});
for(const stage of ['layout','initial-ack','frame-ack','last-ack'])test(`print view watchdog bounds missing ${stage}, late acknowledgement cannot restart`,()=>{
 const h=harness();if(stage!=='layout')h.driver.start();if(stage==='frame-ack'||stage==='last-ack'){h.renders[0].ack();h.time(stage==='last-ack'?1420:1210);h.fire(16);}
 h.fire(1500);assert.deepEqual(h.finishes,[true]);assert.equal(h.timers.size,0);for(const r of h.renders)r.ack();h.driver.start();assert.equal(h.timers.size,0);assert.deepEqual(h.finishes,[true]);
});
test('print view progress never reverses when wall clock moves backwards; watchdog bounds stalled clock',()=>{
 const h=harness();h.driver.start();h.renders[0].ack();h.time(1210);h.fire(16);h.renders[1].ack();h.time(900);h.fire(16);assert.deepEqual(h.renders.map(r=>r.p),[0,.5,.5]);h.renders[2].ack();h.fire(1500);assert.deepEqual(h.finishes,[true]);assert.equal(h.timers.size,0);
});
for(const mode of ['cancel','stale'])test(`print view ${mode} rejects captured timers and acknowledgements`,()=>{
 const h=harness();h.driver.start();const timers=[...h.timers.values()];if(mode==='cancel')h.driver.cancel();else h.invalidate();h.renders[0].ack();for(const t of timers)t.f();h.driver.complete(true);assert.deepEqual(h.finishes,[]);assert.equal(h.renders.length,1);
});
