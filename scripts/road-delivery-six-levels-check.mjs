// Independent frozen-certificate replay plus bounded degree-two path proof.
// Reads only the approved certificate and pure rule module: no wx/config/storage.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createRoad, reduceRoad, roadLevel, roadPads, roadPad, roadAt, roadStock, roadLocked, roadHouse } from '../packages/family/road-delivery.ts';

const certificate = JSON.parse(readFileSync(new URL('../docs/parent-child/road-delivery-six-levels-certificates-20261022.json', import.meta.url), 'utf8'));
const vectors = { N: [0,-1], E: [1,0], S: [0,1], W: [-1,0] };
const reverse = { N: 'S', S: 'N', E: 'W', W: 'E' };
const shapes = ['NS','EW','NE','ES','SW','WN'];
const key = p => p.join(',');
const kind = r => r === 'NS' || r === 'EW' ? 'straight' : 'curve';
const editing = a => ['place','remove','rotate','move'].includes(a.type);
function freeze(value) { if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.values(value).forEach(freeze); Object.freeze(value); } return value; }
function invariant(s, definition) {
  const expected = { ...definition.stock };
  assert.deepEqual(Object.keys(s.tiles).sort(), Object.keys(definition.pads).sort());
  for (const r of Object.values(s.tiles)) if (r) { assert.ok(shapes.includes(r)); expected[kind(r)]--; }
  assert.deepEqual(roadStock(s), expected);
  for (const k of ['curve','straight']) assert.ok(expected[k] >= 0 && expected[k] <= definition.stock[k]);
  assert.ok(['rabbit','grandma','car'].includes(s.owner));
}
export function checkedAction(s, action, definition = roadLevel(s)) {
  const snapshot = structuredClone(s), inputAction = structuredClone(action);
  freeze(s); freeze(action);
  const n = reduceRoad(s, action);
  assert.deepEqual(s, snapshot, 'reducer mutated its input'); assert.deepEqual(action, inputAction);
  invariant(n, definition);
  if (editing(action)) {
    assert.deepEqual(n.car, s.car, 'edit moved car'); assert.equal(n.owner, s.owner, 'edit created/moved umbrella');
    for (const [pad, p] of Object.entries(definition.pads)) if (p[0] === s.car.x && p[1] === s.car.y) {
      assert.equal(roadLocked(s, pad), true); assert.equal(n.tiles[pad], s.tiles[pad], 'edit changed locked road');
    }
  }
  return n;
}
export function replay(s, c, definition = roadLevel(s)) {
  const path = [[s.car.x,s.car.y]], stops = []; let edits = 0, pickupEntry;
  for (const [index, action] of c.actions.entries()) {
    const old = s; s = checkedAction(s, action, definition);
    if (editing(action)) { assert.notEqual(s, old, `certificate edit ${index} must take effect`); edits++; }
    if (action.type === 'step') {
      const moved = s.car.x !== old.car.x || s.car.y !== old.car.y;
      if (moved) {
        path.push([s.car.x,s.car.y]);
        const expected = c.path[path.length - 1]; assert.deepEqual(path.at(-1), expected, `real stop/path ${index}`);
        assert.equal(Math.abs(s.car.x-old.car.x)+Math.abs(s.car.y-old.car.y),1);
        assert.ok(roadAt(old, old.car.x, old.car.y)?.includes(reverse[s.car.entry]));
        assert.ok(roadAt(old, s.car.x, s.car.y)?.includes(s.car.entry));
      }
      if (old.running && !s.running) {
        stops.push({ status:s.status, at:[s.car.x,s.car.y], entry:s.car.entry, edge:s.car.edge, owner:s.owner });
        if (s.status === 'pickup') { assert.equal(s.owner,'car'); pickupEntry = s.car.entry; }
        else if (s.status === 'gap') {
          assert.deepEqual(s.car.x, old.car.x); assert.deepEqual(s.car.y, old.car.y);
          const [dx,dy] = vectors[s.car.edge]; assert.ok(!roadAt(s,s.car.x+dx,s.car.y+dy)?.includes(reverse[s.car.edge]));
          assert.equal(s.owner,old.owner);
        } else assert.equal(s.status,'complete','certificate must stop only at pickup, actual gap, or delivery');
      }
      if (old.owner !== s.owner) {
        const person = old.mission === 1 ? (s.owner === 'car' ? 'rabbit':'grandma') : (s.owner === 'car' ? 'grandma':'rabbit');
        assert.equal(roadHouse(s,s.car.x,s.car.y),person);
        if (s.owner === 'car') assert.equal(old.owner,person); else assert.equal(old.owner,'car');
      }
    }
  }
  assert.equal(s.status,'complete'); assert.equal(s.running,false);
  assert.equal(s.owner,s.mission === 1 ? 'grandma':'rabbit');
  assert.deepEqual(path,c.path); assert.equal(path.length-1,c.steps); assert.equal(stops.length,c.stops);
  assert.equal(pickupEntry,c.pickupEntry); assert.equal(edits,c.edits); assert.deepEqual(s.tiles,c.finalTiles);
  return { state:s, steps:path.length-1, stops, edits };
}

// Every static two-port layout reached from a station with a dead outside port
// has one simple forward path. Enumerate those paths, not 7^padCount layouts.
// Each visited pad gets exactly the two ports demanded by the path; unvisited
// pads can only add inventory cost and cannot make an over-budget path valid.
export function staticPaths(d, mission) {
  const source = key(mission === 1 ? d.rabbit:d.grandma), target = key(mission === 1 ? d.grandma:d.rabbit);
  const pads = new Map(Object.entries(d.pads).map(([id,p])=>[key(p),id]));
  let candidates=0, feasible=0, expanded=0;
  const costs=[];
  function walk(p, entry, visited, counts, picked) {
    expanded++; assert.ok(expanded<100000,'bounded simple-path enumeration');
    const at=key(p); if (visited.has(at)) return;
    if (!(at in d.fixed) && !pads.has(at)) return;
    if (at===source) picked=true;
    if (at===target) { if (picked) { candidates++; costs.push({...counts}); if(counts.curve<=d.stock.curve&&counts.straight<=d.stock.straight)feasible++; } return; }
    const nextVisited=new Set(visited); nextVisited.add(at);
    const fixed=d.fixed[at];
    for(const exit of Object.keys(vectors)) {
      if(exit===entry)continue;
      if(fixed&&(!fixed.includes(entry)||!fixed.includes(exit)))continue;
      const shape=shapes.find(r=>r.includes(entry)&&r.includes(exit));
      const nextCounts={...counts}; if(pads.has(at))nextCounts[kind(shape)]++;
      const [dx,dy]=vectors[exit]; walk([p[0]+dx,p[1]+dy],reverse[exit],nextVisited,nextCounts,picked);
    }
  }
  walk(d.station.position,d.station.entry,new Set(),{curve:0,straight:0},false);
  assert.ok(candidates>0,'must have geometric source→recipient route');
  assert.equal(feasible,0,'no inventory-valid unchanged layout can complete this mission');
  return {mission,candidates,feasible,expanded,costs};
}

export function checkDefinitions() {
  assert.equal(certificate.designRevision,'candidate-r4-station-sign-fixed-link-3C2S');
  assert.equal(certificate.levels.length,6);
  for(const {definition:d} of certificate.levels) {
    const {missions,...approved}=d; assert.deepEqual(roadLevel(d.id),approved,'production definition must equal approved R4');
    assert.deepEqual(missions,[{source:'rabbit',recipient:'grandma'},{source:'grandma',recipient:'rabbit'}]);
    const valid=p=>p.every(Number.isInteger)&&p[0]>=0&&p[0]<5&&p[1]>=0&&p[1]<d.height;
    for(const [position,road] of Object.entries(d.fixed)) { assert.ok(valid(position.split(',').map(Number))); assert.ok(shapes.includes(road)); }
    const occupied=[...Object.keys(d.fixed),...Object.values(d.pads).map(key)];
    assert.equal(new Set(occupied).size,occupied.length);
    for(const p of [...Object.values(d.pads),d.station.position,d.rabbit,d.grandma,d.portraits.rabbit,d.portraits.grandma,d.stationSign])assert.ok(valid(p));
    for(const p of [d.station.position,d.rabbit,d.grandma])assert.ok(d.fixed[key(p)],'station/doors must be fixed roads');
    const decorations=[d.portraits.rabbit,d.portraits.grandma,d.stationSign].map(key);
    assert.equal(new Set(decorations).size,3); for(const p of decorations)assert.ok(!occupied.includes(p),'portrait/sign overlaps road');
    assert.ok(d.fixed[key(d.station.position)].includes(d.station.entry));
    const [dx,dy]=vectors[d.station.entry]; assert.ok(!occupied.includes(key([d.station.position[0]+dx,d.station.position[1]+dy])),'station entry must be a dead end');
    const s=createRoad(d.id); invariant(s,d);
    assert.deepEqual(roadPads(s).map(p=>[p.id,p.x,p.y]),Object.entries(d.pads).map(([id,[x,y]])=>[id,x,y]));
    for(const [id,[x,y]]of Object.entries(d.pads))assert.equal(roadPad(x,y,s)?.id,id);
    for(const p of [[-1,0],[5,0],[0,-1],[0,d.height],[.5,0]])assert.equal(roadPad(...p,s),undefined);
  }
  return 6;
}
function drive(s,d) { s=checkedAction(s,{type:'run'},d); for(let i=0;i<128&&s.running;i++)s=checkedAction(s,{type:'step'},d);assert.equal(s.running,false);return s; }
export function checkReplays() {
  let independent=0,continuations=0; const levels=[];
  for(const l of certificate.levels) {
    const d=l.definition, first=[];
    assert.deepEqual(l.missions.map(m=>[m.mission,m.certificates.length]),[[1,2],[2,2]]);
    assert.deepEqual(l.continuation.map(c=>`${c.firstStrategy}:${c.secondStrategy}`).sort(),['0:0','0:1','1:0','1:1']);
    for(const m of l.missions)for(const c of m.certificates) {
      // Independent mission 2 is explicitly a simulated at-station start.
      let s=createRoad(d.id); if(m.mission===2)s={...s,mission:2,owner:'grandma'};
      const r=replay(s,c,d); independent++; if(m.mission===1)first.push(r.state);
    }
    const inherited=[];
    for(const continuation of l.continuation) {
      const completed=first[continuation.firstStrategy];
      const s=checkedAction(completed,{type:'next'},d);
      assert.equal(s.mission,2); assert.equal(s.owner,'grandma'); assert.deepEqual(s.tiles,completed.tiles);
      assert.equal(s.status,'ready'); assert.equal(s.running,false); assert.deepEqual(s.seen,[]);
      assert.deepEqual(s.car,{x:d.station.position[0],y:d.station.position[1],entry:d.station.entry,edge:null});
      const old=drive(s,d); assert.notEqual(old.status,'complete','old first route must not directly return umbrella');
      inherited.push({firstStrategy:continuation.firstStrategy,status:old.status,owner:old.owner,at:[old.car.x,old.car.y]});
      replay(s,continuation.certificate,d); continuations++;
      // Constructive recovery from each inherited layout through real edits.
      let normalized=s;
      for(const pad of Object.keys(d.pads))normalized=checkedAction(normalized,{type:'remove',pad},d);
      assert.deepEqual(roadStock(normalized),d.stock);
      for(const [pad,road]of Object.entries(d.initial))normalized=checkedAction(normalized,{type:'place',pad,road},d);
      replay(normalized,l.missions[1].certificates[continuation.secondStrategy],d);
    }
    levels.push({level:d.id,static:l.missions.map(m=>staticPaths(d,m.mission)),inherited});
  }
  assert.equal(independent,24); assert.equal(continuations,24);
  const sixth=certificate.levels[5].missions[1].certificates;
  assert.deepEqual(sixth.map(c=>[c.steps,c.stops]),[[9,3],[13,2]]);
  return {independent,continuations,levels};
}
export function checkRecoveryAndBoundaries() {
  let locked=0,restarts=0;
  for(const l of certificate.levels) {
    const d=l.definition;
    for(const mission of [1,2]) {
      let s=createRoad(d.id);if(mission===2)s={...s,mission:2,owner:'grandma'};
      assert.equal(checkedAction(s,{type:'next'},d),s,'next before completion must be inert');
      for(const pad of ['__proto__','constructor','toString','Z',-1,null])for(const type of ['place','rotate','remove','move']) {
        const a=type==='move'?{type,from:pad,to:'A'}:{type,pad,road:'NS'};assert.equal(checkedAction(s,a,d),s);
        if(type==='move')assert.equal(checkedAction(s,{type,from:'A',to:pad},d),s);
      }
      const empty=Object.keys(d.pads).find(p=>!s.tiles[p]);
      assert.equal(checkedAction(s,{type:'place',pad:empty,road:'NESW'},d),s);
      for(const c of l.missions[mission-1].certificates) {
        let current=s;
        for(const action of c.actions) {
          current=checkedAction(current,action,d);
          if(current.status!=='complete') {
            const restarted=checkedAction(current,{type:'restart'},d); restarts++;
            assert.deepEqual(restarted.tiles,current.tiles);assert.equal(restarted.owner,mission===1?'rabbit':'grandma');
            assert.deepEqual(restarted.car,{x:d.station.position[0],y:d.station.position[1],entry:d.station.entry,edge:null});
            assert.equal(restarted.status,'ready');assert.equal(restarted.running,false);assert.deepEqual(restarted.seen,[]);
            const paused=checkedAction(current,{type:'pause'},d);
            for(const [pad,p]of Object.entries(d.pads))if(p[0]===paused.car.x&&p[1]===paused.car.y) {
              locked++;
              for(const a of [{type:'remove',pad},{type:'rotate',pad},{type:'place',pad,road:'NE'},{type:'move',from:pad,to:Object.keys(d.pads).find(id=>id!==pad)},{type:'move',from:Object.keys(d.pads).find(id=>id!==pad),to:pad}])assert.equal(checkedAction(paused,a,d),paused);
            }
            if(current.running)for(const pad of Object.keys(d.pads))assert.equal(checkedAction(current,{type:'remove',pad},d),current);
          }
        }
        for(const type of ['run','step','restart','pause'])assert.equal(checkedAction(current,{type},d),current,'complete is stable');
        if(mission===2)assert.equal(checkedAction(current,{type:'next'},d),current,'second completion cannot create mission 3');
      }
      // Legal edits across all pads include straight/curve rotation and moves.
      for(let n=0;n<100;n++) {
        const ids=Object.keys(d.pads),pad=ids[n%ids.length],to=ids[(n+1)%ids.length];
        const action=[{type:'remove',pad},{type:'place',pad,road:shapes[n%6]},{type:'rotate',pad},{type:'move',from:pad,to}][n%4];
        s=checkedAction(s,action,d);
      }
    }
  }
  assert.ok(locked>0);assert.ok(restarts>0);return {locked,restarts};
}
export function checkSixLevels() { return {definitions:checkDefinitions(),...checkReplays(),recovery:checkRecoveryAndBoundaries(),scope:'Actual pure reducer and independent static-path proof only; no native or human acceptance.'}; }
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(checkSixLevels(),null,2));
