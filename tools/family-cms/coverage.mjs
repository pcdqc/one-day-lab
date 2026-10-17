// Counts recorded relationships, not independent evidence or educational value.
// The CMS validates the library before displaying it; missing links are still
// handled here so incomplete fixtures cannot inflate supporting-source counts.
export function contentCoverage(library) {
  const knowledge = library.knowledge ?? [], questions = library.questions ?? [];
  const sources = new Map((library.sources ?? []).map(row => [row.id, row]));
  const byKnowledge = new Map(knowledge.map(row => [row.id, row]));
  const questionIds = new Map(knowledge.map(row => [row.id, new Set()]));
  for (const question of questions) questionIds.get(question.knowledgeId)?.add(question.id);
  const knowledgeRows = knowledge.map(row => {
    const supports = row.supports ?? [];
    const sourceIds = [...new Set(supports
      .filter(s => s?.relationship === 'supports' && sources.has(s.sourceId))
      .map(s => s.sourceId))];
    const missingSourceIds = [...new Set(supports
      .filter(s => s?.sourceId && !sources.has(s.sourceId)).map(s => s.sourceId))];
    return { knowledgeId: row.id, sourceIds, missingSourceIds,
      questionIds: [...questionIds.get(row.id)],
      needsVerification: row.verification !== 'source-checked' };
  });
  const sourceRows = [...sources.keys()].map(sourceId => ({ sourceId, knowledgeIds: [], questionIds: [] }));
  const bySource = new Map(sourceRows.map(row => [row.sourceId, row]));
  for (const row of knowledgeRows) {
    for (const sourceId of row.sourceIds) {
      bySource.get(sourceId).knowledgeIds.push(row.knowledgeId);
      bySource.get(sourceId).questionIds.push(...row.questionIds);
    }
  }
  const supportLinks = sourceRows.reduce((sum, row) => sum + row.knowledgeIds.length, 0);
  for (const row of sourceRows) {
    row.questionIds = [...new Set(row.questionIds)];
    row.share = supportLinks ? row.knowledgeIds.length / supportLinks : 0;
  }
  sourceRows.sort((a, b) => b.knowledgeIds.length - a.knowledgeIds.length || a.sourceId.localeCompare(b.sourceId));
  const byAge = (library.ages ?? []).map(age => {
    const items = knowledge.filter(row => row.age === age.id);
    const ageQuestions = questions.filter(row => row.age === age.id);
    return { ageId: age.id, label: age.label, knowledge: items.length,
      scenarios: (library.scenarios ?? []).filter(row => row.age === age.id).length,
      questions: ageQuestions.length,
      // projectLibrary projects every question with its referenced knowledge;
      // readiness and verification are not publication filters.
      appQuestions: ageQuestions.filter(row => byKnowledge.has(row.knowledgeId)).length,
      needsVerification: items.filter(row => row.verification !== 'source-checked').length,
      questionsNeedingVerification: ageQuestions.filter(row => byKnowledge.get(row.knowledgeId)?.verification !== 'source-checked').length };
  });
  return { byAge, sourceRows, supportLinks,
    singleSourceKnowledge: knowledgeRows.filter(row => row.sourceIds.length === 1),
    supportGaps: knowledgeRows.filter(row => !row.sourceIds.length || row.missingSourceIds.length) };
}
