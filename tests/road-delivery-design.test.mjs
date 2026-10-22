import test from 'node:test';
import assert from 'node:assert/strict';
import {checkRoadDesign} from '../scripts/road-delivery-design-check.mjs';
test('独立设计枚举3751合法布局及六段证书',()=>{const r=checkRoadDesign();assert.equal(r.layouts,3751);assert.deepEqual(r.staticSuccess,[0,0]);assert.equal(r.normalizedForReturn,3751);});
