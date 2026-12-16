import test from 'node:test';
import assert from 'node:assert/strict';
import { CARD_BY_ID } from '../packages/family/knowledge-graph.ts';
import {
  buildTrainRoute,
  checkShadowMatch,
  computeLeverPhysics,
  computeShadowProjection,
  generateEndlessLeverLevel,
  hasLeverSolution,
  LEVER_LEVELS,
  SHADOW_LEVELS,
  stripToneSyllable,
} from '../packages/family/play-lab.ts';

test('成语接龙小火车：50 组随机种子均可生成 5 节无死路且选项唯一合法的列车', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const route = buildTrainRoute(seed, 4);
    assert.equal(route.steps.length, 4);
    assert.equal(route.allCards.length, 5);
    const seen = new Set(route.allCards.map(c => c.id));
    assert.equal(seen.size, 5, `seed ${seed} produced duplicate idiom in train`);

    for (const step of route.steps) {
      assert.equal(step.options.length, 3);
      const correctOpts = step.options.filter(o => o.correct);
      assert.equal(correctOpts.length, 1);
      // Verify the correct option actually chains by exact char or homophone syllable
      const ans = step.answerCard;
      const ansHeadChar = ans.chars![0];
      const ansHeadSyl = stripToneSyllable((ans.pinyin ?? '').split(/\s+/)[0]);
      if (step.matchType === 'exact') {
        assert.equal(ansHeadChar, step.tailChar);
      } else {
        assert.equal(ansHeadSyl, step.tailSyllable);
      }
      // Verify neither decoy accidentally chains
      for (const opt of step.options) {
        if (opt.correct) continue;
        const decoyHeadSyl = stripToneSyllable(opt.pinyin.split(/\s+/)[0]);
        assert.notEqual(decoyHeadSyl, step.tailSyllable, `seed ${seed} decoy ${opt.title} collides with tail ${step.tailSyllable}`);
      }
    }
  }
});

test('小小杠杆天平：全部 10 关与 20 关随机挑战均有力矩正解，且关联知识星图卡片全部存在', () => {
  assert.equal(LEVER_LEVELS.length, 10);
  for (const level of LEVER_LEVELS) {
    assert.ok(CARD_BY_ID[level.knowledgeId], `missing knowledgeId ${level.knowledgeId} on lever level ${level.id}`);
    assert.ok(hasLeverSolution(level), `lever level ${level.id} (${level.title}) has no valid solution!`);
  }
  // Level 3 exact physics check: elephant(6)@2 balanced by bunny(3)@4
  const lv3 = LEVER_LEVELS[2];
  const tilted = computeLeverPhysics(lv3.leftItems, []);
  assert.equal(tilted.leftTorque, 12);
  assert.equal(tilted.balanced, false);
  assert.ok(tilted.beamAngleDeg < 0);
  const balanced = computeLeverPhysics(lv3.leftItems, [{ peg: 4, kind: 'bunny', name: '小兔', weight: 3 }]);
  assert.equal(balanced.rightTorque, 12);
  assert.equal(balanced.balanced, true);
  assert.equal(balanced.beamAngleDeg, 0);
  assert.equal(balanced.pointerAngleDeg, 0);

  for (let seed = 1; seed <= 20; seed++) {
    const endless = generateEndlessLeverLevel(seed);
    assert.ok(hasLeverSolution(endless), `endless lever seed ${seed} unsolvable`);
    assert.ok(CARD_BY_ID[endless.knowledgeId]);
  }
});

test('光影魔法剧场：全部 10 关几何投影规律正确（正午最短、近灯更大、对侧投影），且关联星图卡片存在', () => {
  assert.equal(SHADOW_LEVELS.length, 10);
  const dawn = computeShadowProjection(0, 1);
  const noon = computeShadowProjection(2, 1);
  const dusk = computeShadowProjection(4, 1);
  assert.equal(dawn.direction, 'right');
  assert.equal(noon.direction, 'center');
  assert.equal(dusk.direction, 'left');
  assert.ok(noon.widthPct < dawn.widthPct && noon.widthPct < dusk.widthPct);

  const near = computeShadowProjection(1, 0);
  const far = computeShadowProjection(1, 2);
  assert.ok(near.widthPct > far.widthPct);

  for (const level of SHADOW_LEVELS) {
    assert.ok(CARD_BY_ID[level.knowledgeId], `missing knowledgeId ${level.knowledgeId} on shadow level ${level.id}`);
    assert.ok(
      level.startAngle !== level.targetAngle || (level.showDistanceControl && level.startDist !== level.targetDist),
      `shadow level ${level.id} starts already solved!`,
    );
    const hit = checkShadowMatch(level, level.targetAngle, level.targetDist);
    assert.equal(hit.matched, true);
    const miss = checkShadowMatch(level, level.startAngle, level.startDist);
    assert.equal(miss.matched, false);
  }
});
