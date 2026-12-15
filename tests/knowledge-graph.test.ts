import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPressSession,
  CARD_BY_ID,
  cardForRadioSky,
  cardsForHall,
  createTileTray,
  emptyKnowledgeState,
  IDIOM_CARDS,
  KNOWLEDGE_CARDS,
  KNOWLEDGE_HALLS,
  markCardExplored,
  progressOf,
  recordIdiomAttempt,
  summarizeKnowledge,
} from '../packages/family/knowledge-graph.ts';

test('知识星图包含 48 张跨学科有机互联卡片，所有关联边与活字题库合法无重复', () => {
  assert.equal(KNOWLEDGE_HALLS.length, 4);
  assert.equal(KNOWLEDGE_CARDS.length, 48);
  assert.equal(IDIOM_CARDS.length, 32);
  assert.equal(cardsForHall('science').length, 8);
  assert.equal(cardsForHall('culture').length, 5);
  assert.equal(cardsForHall('emotion').length, 3);

  const ids = new Set<string>();
  for (const card of KNOWLEDGE_CARDS) {
    assert.ok(!ids.has(card.id), `duplicate id: ${card.id}`);
    ids.add(card.id);
    assert.ok(card.title.length > 0 && card.memoryLine.length > 0 && card.story.length > 0);
    assert.ok(card.related.length >= 2, `${card.id} needs >=2 related links`);
    for (const link of card.related) {
      assert.ok(CARD_BY_ID[link.id], `dangling link ${card.id} -> ${link.id}`);
      assert.notEqual(link.id, card.id, `self link on ${card.id}`);
      assert.ok(link.reason.length > 0);
    }
    if (card.hall === 'idiom') {
      assert.ok(card.pinyin && card.chars && card.distractors);
      assert.equal(card.chars.length, 4);
      assert.equal(card.distractors.length, 4);
      const tray = createTileTray(card, 1);
      assert.equal(tray.length, 8);
      for (const ch of card.chars) {
        assert.ok(tray.some(t => t.char === ch), `${card.id} missing char ${ch}`);
      }
      // Distractors must never overlap target chars
      for (const d of card.distractors) {
        assert.ok(!card.chars.includes(d), `${card.id} distractor ${d} overlaps target chars`);
      }
    }
  }
});

test('温故知新复习引擎与三阶点亮记忆度正确工作并支持无限复玩', () => {
  let state = emptyKnowledgeState();
  const s0 = summarizeKnowledge(state);
  assert.equal(s0.lit, 0);
  assert.equal(s0.mastered, 0);

  // First wrong attempt records wrong count without lighting up
  const rWrong = recordIdiomAttempt(state, 'idiom-wei-yu-chou-mou', false, false, '2026-12-14');
  state = rWrong.state;
  assert.equal(progressOf(state, 'idiom-wei-yu-chou-mou').wrong, 1);
  assert.equal(progressOf(state, 'idiom-wei-yu-chou-mou').level, 0);

  // Next session prioritizes wrong card as review + fills up to 5 cards
  const session1 = buildPressSession(state, { today: '2026-12-14', size: 5 });
  assert.equal(session1.length, 5);
  assert.equal(session1[0].card.id, 'idiom-wei-yu-chou-mou');
  assert.equal(session1[0].isReview, true);

  // Correct without hint twice promotes level 0 -> 1 -> 2 (朱红印记牢)
  const r1 = recordIdiomAttempt(state, 'idiom-wei-yu-chou-mou', true, false, '2026-12-14');
  assert.equal(r1.level, 1);
  assert.equal(r1.leveledUp, true);
  const r2 = recordIdiomAttempt(r1.state, 'idiom-wei-yu-chou-mou', true, false, '2026-12-15');
  assert.equal(r2.level, 2);
  assert.equal(r2.leveledUp, true);
  state = r2.state;

  // Non-idiom exploration lights level 1, cross-day revisit promotes level 2
  state = markCardExplored(state, 'sci-cloud-to-rain', '2026-12-14');
  assert.equal(progressOf(state, 'sci-cloud-to-rain').level, 1);
  state = markCardExplored(state, 'sci-cloud-to-rain', '2026-12-15');
  assert.equal(progressOf(state, 'sci-cloud-to-rain').level, 2);

  const s1 = summarizeKnowledge(state);
  assert.equal(s1.lit, 2);
  assert.equal(s1.mastered, 2);

  // Mood Radio weather cross-links resolve cleanly
  for (const sky of ['sun', 'cloud', 'rain', 'wind']) {
    const linked = cardForRadioSky(sky);
    assert.ok(linked && linked.related.length >= 2);
  }
});
