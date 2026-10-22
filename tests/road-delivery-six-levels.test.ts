import test from 'node:test';
import assert from 'node:assert/strict';
// The standalone verifier is intentionally JavaScript so it can also be run
// directly without a build or application/bootstrap side effects.
// @ts-expect-error standalone verification module has no declaration file
import { checkDefinitions, checkReplays, checkRecoveryAndBoundaries } from '../scripts/road-delivery-six-levels-check.mjs';

test('六关定义与批准R4一致，车站/门口/人物/站牌与纸槽坐标合法', () => {
  assert.equal(checkDefinitions(),6);
});
test('真实reducer逐动作回放24份独立委托及24份真实继承接续；静态道路不足以直通', () => {
  const result=checkReplays();
  assert.equal(result.independent,24); assert.equal(result.continuations,24);
  assert.equal(result.levels.length,6);
  for(const l of result.levels) for(const path of l.static) assert.equal(path.feasible,0);
});
test('六关两份重试回到实际车站并保留道路，拒绝恶意槽与车下编辑，编辑不移车或伞', () => {
  const result=checkRecoveryAndBoundaries(); assert.ok(result.locked>0);assert.ok(result.restarts>0);
});
