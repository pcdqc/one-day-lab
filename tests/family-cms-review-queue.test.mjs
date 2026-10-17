import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from '../scripts/family-content.mjs';
import { questionReviewQueue, questionReviewStats } from '../tools/family-cms/review-queue.mjs';

test('题目审核队列将题目编辑进度与关联知识来源核对分开', () => {
  const library = loadLibrary();
  const draft = structuredClone(library);
  const question = draft.questions[0];
  question.readiness = 'edited';
  draft.knowledge.find(item => item.id === question.knowledgeId).verification = 'needs-review';

  const row = questionReviewQueue(draft).find(item => item.questionId === question.id);
  assert.deepEqual(row, {
    questionId: question.id,
    questionReadiness: 'edited',
    knowledgeId: question.knowledgeId,
    knowledgeVerification: 'needs-review',
    sourceIds: draft.knowledge.find(item => item.id === question.knowledgeId).supports.map(item => item.sourceId),
    needsKnowledgeVerification: true,
  });
  assert.equal(questionReviewStats(draft).needsKnowledgeVerification > 0, true);
  assert.equal(questionReviewStats(draft).edited > 0, true);
});

test('题目审核队列把缺失知识作为待核对而不推断证据或签收结论', () => {
  const queue = questionReviewQueue({ questions: [{ id: 'q-one', knowledgeId: 'missing', readiness: 'edited' }], knowledge: [] });
  assert.deepEqual(queue[0], {
    questionId: 'q-one',
    questionReadiness: 'edited',
    knowledgeId: 'missing',
    knowledgeVerification: 'missing',
    sourceIds: [],
    needsKnowledgeVerification: true,
  });
});
