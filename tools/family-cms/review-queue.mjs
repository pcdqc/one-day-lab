// Editorial queue only. It reports recorded workflow fields and deliberately
// does not infer whether a source proves a claim or whether a release is ready.
export function questionReviewQueue(library) {
  const knowledge = new Map((library.knowledge ?? []).map(row => [row.id, row]));
  return (library.questions ?? []).map(question => {
    const item = knowledge.get(question.knowledgeId);
    const sourceIds = [...new Set((item?.supports ?? []).map(support => support?.sourceId).filter(Boolean))];
    return {
      questionId: question.id,
      questionReadiness: question.readiness,
      knowledgeId: question.knowledgeId,
      knowledgeVerification: item?.verification ?? 'missing',
      sourceIds,
      needsKnowledgeVerification: item?.verification !== 'source-checked',
    };
  });
}

export function questionReviewStats(library) {
  const queue = questionReviewQueue(library);
  return {
    total: queue.length,
    edited: queue.filter(item => item.questionReadiness === 'edited').length,
    needsKnowledgeVerification: queue.filter(item => item.needsKnowledgeVerification).length,
  };
}
