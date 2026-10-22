import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {waterTransition,waterSolved,waterValid,createWater} from '../packages/family/water-share.ts';
export const WATER_CATALOG = {
  "revision": "water-share-plan-r1",
  "status": "draft-awaiting-independent-astra",
  "unit": "virtual-equal-volume-cell",
  "vessels": [
    "S",
    "A",
    "B"
  ],
  "variants": [
    {
      "id": "L1",
      "level": 1,
      "title": "先分两杯",
      "capacity": [
        6,
        4,
        2
      ],
      "initial": [
        6,
        0,
        0
      ],
      "targets": [],
      "reserve": 0,
      "goal": [
        0,
        4,
        2
      ],
      "strategies": [
        [
          "S>A",
          "S>B"
        ],
        [
          "S>B",
          "S>A"
        ]
      ],
      "counter": {
        "prefix": [
          "S>A",
          "A>B"
        ],
        "recovery": "undo-last"
      }
    },
    {
      "id": "L2",
      "level": 2,
      "title": "还装得下多少",
      "capacity": [
        7,
        5,
        3
      ],
      "initial": [
        2,
        5,
        0
      ],
      "targets": [],
      "reserve": 0,
      "goal": [
        0,
        4,
        3
      ],
      "strategies": [
        [
          "S>B",
          "A>B"
        ],
        [
          "A>B",
          "S>A"
        ]
      ],
      "counter": {
        "prefix": [],
        "reject": "S>A",
        "reason": "full-target",
        "recovery": "continue"
      }
    },
    {
      "id": "L3",
      "level": 3,
      "title": "两边各四格",
      "capacity": [
        8,
        5,
        3
      ],
      "initial": [
        8,
        0,
        0
      ],
      "targets": [],
      "reserve": 0,
      "goal": [
        4,
        4,
        0
      ],
      "strategies": [
        [
          "S>A",
          "A>B",
          "B>S",
          "A>B",
          "S>A",
          "A>B",
          "B>S"
        ],
        [
          "S>B",
          "B>A",
          "S>B",
          "B>A",
          "A>S",
          "B>A",
          "S>B",
          "B>A"
        ]
      ],
      "counter": {
        "prefix": [
          "S>A",
          "A>B",
          "B>S",
          "A>B",
          "S>A",
          "A>B"
        ],
        "recovery": "continue"
      }
    },
    {
      "id": "L4",
      "level": 4,
      "title": "留住罐底四格",
      "capacity": [
        10,
        5,
        3
      ],
      "initial": [
        10,
        0,
        0
      ],
      "targets": [
        4
      ],
      "reserve": 4,
      "goal": [
        6,
        0,
        0
      ],
      "strategies": [
        [
          "S>B",
          "B>A",
          "S>B",
          "B>A",
          "A>S",
          "B>A",
          "S>B",
          "B>A",
          "A>P"
        ],
        [
          "S>A",
          "A>B",
          "A>S",
          "B>A",
          "S>B",
          "B>A",
          "A>S",
          "B>A",
          "S>B",
          "B>A",
          "A>P"
        ]
      ],
      "counter": {
        "prefix": [
          "S>A",
          "A>B",
          "B>S",
          "A>B"
        ],
        "reject": "S>A",
        "reason": "reserve-floor",
        "recovery": "continue"
      }
    },
    {
      "id": "L5",
      "level": 5,
      "title": "先量哪一份",
      "capacity": [
        8,
        5,
        3
      ],
      "initial": [
        8,
        0,
        0
      ],
      "targets": [
        1,
        3
      ],
      "reserve": 0,
      "goal": [
        4,
        0,
        0
      ],
      "strategies": [
        [
          "S>B",
          "B>A",
          "S>B",
          "B>A",
          "A>S",
          "B>P",
          "S>B",
          "B>Q"
        ],
        [
          "S>A",
          "A>B",
          "B>S",
          "A>B",
          "S>A",
          "A>B",
          "B>S",
          "A>B",
          "B>Q",
          "A>P"
        ]
      ],
      "counter": {
        "prefix": [
          "S>B",
          "B>Q"
        ],
        "recovery": "delivery-checkpoint",
        "deadEnd": true
      }
    },
    {
      "id": "L6a",
      "level": 6,
      "title": "同台换委托·分完",
      "capacity": [
        8,
        5,
        3
      ],
      "initial": [
        4,
        4,
        0
      ],
      "targets": [
        4,
        4
      ],
      "reserve": 0,
      "goal": [
        0,
        0,
        0
      ],
      "strategies": [
        [
          "A>P",
          "S>A",
          "A>Q"
        ],
        [
          "A>Q",
          "S>A",
          "A>P"
        ]
      ],
      "counter": {
        "prefix": [
          "A>B"
        ],
        "reject": "A>P",
        "reason": "wrong-amount",
        "recovery": "continue"
      }
    },
    {
      "id": "L6b",
      "level": 6,
      "title": "同台换委托·留四",
      "capacity": [
        8,
        5,
        3
      ],
      "initial": [
        4,
        4,
        0
      ],
      "targets": [
        1,
        3
      ],
      "reserve": 0,
      "goal": [
        4,
        0,
        0
      ],
      "strategies": [
        [
          "A>B",
          "A>P",
          "B>Q"
        ],
        [
          "A>B",
          "B>Q",
          "A>P"
        ]
      ],
      "counter": {
        "prefix": [],
        "reject": "A>P",
        "reason": "wrong-amount",
        "recovery": "continue"
      }
    }
  ]
};
export function waterOracle(l,s,a){
  const fail=reason=>({ok:false,reason});
  if(!s||!Array.isArray(s.v)||!Array.isArray(s.d)||s.v.length!==3||s.d.length!==l.targets.length||s.v.some((n,i)=>!Number.isSafeInteger(n)||n<0||n>l.capacity[i])||s.d.some((n,i)=>n!==0&&n!==l.targets[i])||s.v[0]<l.reserve||s.v.concat(s.d).reduce((x,y)=>x+y,0)!==l.initial.reduce((x,y)=>x+y,0))return fail('invalid-state');
  if(typeof a!=='string'||a.length!==3||a[1]!=='>'||!['S','A','B'].includes(a[0])||!['S','A','B',...['P','Q'].slice(0,l.targets.length)].includes(a[2]))return fail('invalid-action');
  const v=[...s.v],d=[...s.d],i={S:0,A:1,B:2}[a[0]],j={S:0,A:1,B:2}[a[2]];let amount=0;
  if(j!==undefined){if(i===j)return fail('same-vessel');if(v[i]===0)return fail('empty-source');if(v[j]===l.capacity[j])return fail('full-target');while(v[i]>0&&v[j]<l.capacity[j]){v[i]--;v[j]++;amount++;}if(v[0]<l.reserve)return fail('reserve-floor');}
  else{const k=a[2]==='P'?0:1;if(i===0)return fail('source-not-cup');if(d[k])return fail('already-delivered');if(v[i]!==l.targets[k])return fail('wrong-amount');while(v[i]){v[i]--;d[k]++;amount++;}}
  return {ok:true,state:{variant:l.id,v,d},amount};
}
export function checkWaterDesign(){
  let comparisons=0,domainStates=0,traces=0;const rows=[];
  for(const l of WATER_CATALOG.variants){
    let count=0;
    const expected={variant:l.id,v:l.initial,d:l.targets.map(()=>0)};assert.deepEqual(createWater(l.id),expected);
    for(let mask=0;mask<2**l.targets.length;mask++)for(let x=0;x<=l.capacity[0];x++)for(let y=0;y<=l.capacity[1];y++)for(let z=0;z<=l.capacity[2];z++){
      const s={variant:l.id,v:[x,y,z],d:l.targets.map((t,k)=>(mask>>k)&1?t:0)};
      if(x<l.reserve||s.v.concat(s.d).reduce((a,b)=>a+b,0)!==l.initial.reduce((a,b)=>a+b,0))continue;
      assert.equal(waterValid(s),true);domainStates++;count++;
      assert.equal(waterSolved(s),JSON.stringify(s.v)===JSON.stringify(l.goal)&&JSON.stringify(s.d)===JSON.stringify(l.targets));
      for(const a of ['S','A','B'])for(const b of ['S','A','B',...['P','Q'].slice(0,l.targets.length)]){const action=a+'>'+b,before=JSON.stringify(s);assert.deepEqual(waterTransition(s,action),waterOracle(l,s,action),`${l.id} ${before} ${action}`);assert.equal(JSON.stringify(s),before);comparisons++;}
    }
    for(const path of l.strategies){let s=createWater(l.id);for(const a of path){const actual=waterTransition(s,a),expected=waterOracle(l,s,a);assert.deepEqual(actual,expected);assert.equal(actual.ok,true);s=actual.state;}assert.equal(waterSolved(s),true);traces++;}
    rows.push({id:l.id,domainStates:count,strategyLengths:l.strategies.map(p=>p.length)});
  }
  assert.equal(domainStates,300);assert.equal(comparisons,4047);assert.equal(traces,14);
  return {scope:'actual-TypeScript-rule-versus-independent-unit-oracle',domainStates,comparisons,traces,variants:rows};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(checkWaterDesign(),null,2));
