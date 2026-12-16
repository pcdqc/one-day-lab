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
  milestoneFor,
  pickCalmRecommendations,
  progressiveAtlasCards,
  progressOf,
  recordAtlasQuiz,
  recordIdiomAttempt,
  searchKnowledge,
  summarizeKnowledge,
} from '../packages/family/knowledge-graph.ts';

test('知识星图包含 2,060 张跨学科离线卡片（2,032 成语 + 28 互动小考卡），所有关联边与活字题库合法无重复', () => {
  assert.equal(KNOWLEDGE_HALLS.length, 4);
  assert.equal(KNOWLEDGE_CARDS.length, 2060);
  assert.equal(IDIOM_CARDS.length, 2032);
  assert.equal(cardsForHall('science').length, 14);
  assert.equal(cardsForHall('culture').length, 9);
  assert.equal(cardsForHall('emotion').length, 5);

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
      assert.ok(card.pinyin && card.chars);
      assert.equal(card.chars.length, 4);
      assert.equal(card.chars.join(''), card.title, `${card.id} chars must match exact 4-char title`);
      const tray = createTileTray(card, 1);
      assert.equal(tray.length, 8);
      for (const ch of card.chars) {
        assert.ok(tray.some(t => t.char === ch), `${card.id} missing char ${ch}`);
      }
      if (card.distractors) {
        for (const d of card.distractors) {
          assert.ok(!card.chars.includes(d), `${card.id} distractor ${d} overlaps target chars`);
        }
      }
    } else {
      assert.ok(card.quiz, `${card.id} non-idiom card must include interactive 10s quiz`);
      assert.equal(card.quiz.options.length, 2);
      assert.ok(card.quiz.answerIndex === 0 || card.quiz.answerIndex === 1);
      assert.ok(card.quiz.question.length > 0 && card.quiz.praise.length > 0 && card.quiz.gentleHint.length > 0);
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

test('全部主题跨四类交错出题、同日连刷不立刻复读、次日触发间隔复习且星图小考可盖朱红印', () => {
  let state = emptyKnowledgeState();
  // Round 1 in 全部主题 must cover all 4 idiom themes
  const r1 = buildPressSession(state, { theme: '全部主题', today: '2026-12-16', size: 5 });
  assert.equal(r1.length, 5);
  const r1Themes = new Set(r1.map(s => s.card.subtag));
  assert.equal(r1Themes.size, 4, `Round 1 should span all 4 themes, got ${[...r1Themes].join(',')}`);

  // Solve all 5 cleanly on Day 1
  for (const item of r1) {
    state = recordIdiomAttempt(state, item.card.id, true, false, '2026-12-16').state;
  }

  // Same-day Round 2 surfaces 5 fresh idioms rather than immediately repeating clean Round 1 cards
  const r2SameDay = buildPressSession(state, { theme: '全部主题', today: '2026-12-16', size: 5 });
  assert.equal(r2SameDay.length, 5);
  const r1Ids = new Set(r1.map(s => s.card.id));
  assert.ok(r2SameDay.every(s => !r1Ids.has(s.card.id) && !s.isReview), 'Same-day clean round 2 should serve fresh cards');

  // Next day triggers spaced review (up to 2 due level-1 cards from Day 1 + 3 fresh cards)
  const r2NextDay = buildPressSession(state, { theme: '全部主题', today: '2026-12-17', size: 5 });
  assert.equal(r2NextDay.filter(s => s.isReview).length, 2);
  assert.equal(r2NextDay.filter(s => !s.isReview).length, 3);

  // Interactive Atlas 10-second quiz promotes science card directly to level 2 (朱红印记牢)
  const wrongQ = recordAtlasQuiz(state, 'sci-cloud-to-rain', false, '2026-12-16');
  assert.equal(wrongQ.level, 1);
  assert.equal(wrongQ.leveledUp, false);
  const rightQ = recordAtlasQuiz(wrongQ.state, 'sci-cloud-to-rain', true, '2026-12-16');
  assert.equal(rightQ.level, 2);
  assert.equal(rightQ.leveledUp, true);

  // Calm recommendation cap (1 on stamped card, <=2 on Atlas web) & gradual "慢慢点亮" grid
  const sampleCard = CARD_BY_ID['idiom-wei-yu-chou-mou'];
  assert.equal(pickCalmRecommendations(sampleCard, state, 1).length, 1);
  assert.equal(pickCalmRecommendations(sampleCard, state, 2).length, 2);

  const prog = progressiveAtlasCards('all', rightQ.state, 6);
  assert.equal(prog.unlitCards.length, 6);
  assert.ok(prog.remainingUnlit > 2000);

  // Staged milestone scaling & offline search (Chinese + pinyin initials)
  assert.equal(milestoneFor(0).stage, 1);
  assert.equal(milestoneFor(0).target, 20);
  assert.equal(milestoneFor(25).stage, 2);
  assert.equal(milestoneFor(25).target, 60);
  assert.ok(searchKnowledge('画龙点睛', 'all', 5).some(c => c.title === '画龙点睛'));
  assert.ok(searchKnowledge('hldj', 'all', 5).some(c => c.title === '画龙点睛'));
  assert.ok(searchKnowledge('司南', 'all', 5).some(c => c.id === 'cul-compass'));
  // Encoded Chinese query parameter (WeChat navigateTo) must resolve cleanly
  const encodedFocus = buildPressSession(state, { focusId: encodeURIComponent('lex-画龙点睛'), size: 5 });
  assert.equal(encodedFocus[0].card.title, '画龙点睛');
});
