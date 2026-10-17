import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { contentCoverage } from '../tools/family-cms/coverage.mjs';
import { loadLibrary } from '../scripts/family-content.mjs';
import { projectLibrary } from '../scripts/family-library.mjs';
import { makeServer } from '../tools/family-cms/server.mjs';

const support = (sourceId, relationship = 'supports') => ({ sourceId, relationship });
function fixture() {
  return {
    ages: [{ id: 'baby', label: '0–2岁' }, { id: 'adult', label: '成年' }, { id: 'teen', label: '12–18岁' }],
    sources: [{ id: 's1' }, { id: 's2', dependsOn: ['s1'] }, { id: 'unused' }],
    knowledge: [
      { id: 'k1', age: 'baby', verification: 'needs-review', supports: [support('s1'), support('s1'), support('s2', 'limits')] },
      { id: 'k2', age: 'adult', verification: 'source-checked', supports: [support('s1'), support('s2')] },
    ],
    scenarios: [{ id: 'scene1', age: 'baby' }],
    questions: [
      { id: 'q1', age: 'baby', knowledgeId: 'k1', readiness: 'edited' },
      { id: 'q2', age: 'baby', knowledgeId: 'k1', readiness: 'migrated' },
      { id: 'q3', age: 'adult', knowledgeId: 'k2' },
    ],
  };
}

test('年龄覆盖分开统计知识、场景、题目和待核对数量，多题不膨胀知识数', () => {
  const library = fixture(), before = structuredClone(library);
  const coverage = contentCoverage(library);
  assert.deepEqual(coverage.byAge, [
    { ageId: 'baby', label: '0–2岁', knowledge: 1, scenarios: 1, questions: 2, appQuestions: 2, needsVerification: 1, questionsNeedingVerification: 2 },
    { ageId: 'adult', label: '成年', knowledge: 1, scenarios: 0, questions: 1, appQuestions: 1, needsVerification: 0, questionsNeedingVerification: 0 },
    { ageId: 'teen', label: '12–18岁', knowledge: 0, scenarios: 0, questions: 0, appQuestions: 0, needsVerification: 0, questionsNeedingVerification: 0 },
  ]);
  assert.deepEqual(library, before, '只读统计不修改库或核对状态');
});

test('重复支持只计一次，限制不增支持来源数，集中度以知识关系而非题数为权重', () => {
  const coverage = contentCoverage(fixture());
  assert.deepEqual(coverage.singleSourceKnowledge, [
    { knowledgeId: 'k1', sourceIds: ['s1'], missingSourceIds: [], questionIds: ['q1', 'q2'], needsVerification: true },
  ]);
  assert.equal(coverage.supportLinks, 3);
  assert.deepEqual(coverage.sourceRows, [
    { sourceId: 's1', knowledgeIds: ['k1', 'k2'], questionIds: ['q1', 'q2', 'q3'], share: 2 / 3 },
    { sourceId: 's2', knowledgeIds: ['k2'], questionIds: ['q3'], share: 1 / 3 },
    { sourceId: 'unused', knowledgeIds: [], questionIds: [], share: 0 },
  ]);
  // dependsOn is preserved in the input, not converted into a claim of independence.
  assert.equal(coverage.singleSourceKnowledge.some(row => row.knowledgeId === 'k2'), false);
});

test('缺失来源、缺失关系、仅限制或相反证据不伪装成支持，缺失知识题目仍待核对', () => {
  const library = fixture();
  library.knowledge[0].supports.push(support('missing'), support('missing'), null, {});
  library.knowledge.push(
    { id: 'empty', age: 'baby' },
    { id: 'limits', age: 'adult', supports: [support('s1', 'limits'), support('s2', 'contradicts'), { sourceId: 'unused' }] },
    { id: 'dangling', age: 'adult', supports: [support('gone')] },
  );
  library.questions.push({ id: 'orphan', age: 'baby', knowledgeId: 'absent' });
  const coverage = contentCoverage(library);
  assert.deepEqual(coverage.supportGaps.map(row => [row.knowledgeId, row.sourceIds, row.missingSourceIds]), [
    ['k1', ['s1'], ['missing']], ['empty', [], []], ['limits', [], []], ['dangling', [], ['gone']],
  ]);
  assert.deepEqual(coverage.singleSourceKnowledge[0].missingSourceIds, ['missing']);
  assert.equal(coverage.supportLinks, 3);
  assert.equal(coverage.byAge[0].questions, 3);
  assert.equal(coverage.byAge[0].appQuestions, 2);
  assert.equal(coverage.byAge[0].questionsNeedingVerification, 3);
});

test('无内容或无支持时占比为零，不产生NaN或虚构单来源知识', () => {
  assert.deepEqual(contentCoverage({}), { byAge: [], sourceRows: [], supportLinks: 0, singleSourceKnowledge: [], supportGaps: [] });
  const coverage = contentCoverage({ sources: [{ id: 'unused' }], knowledge: [{ id: 'empty' }] });
  assert.equal(coverage.sourceRows[0].share, 0);
  assert.equal(coverage.singleSourceKnowledge.length, 0);
  assert.equal(coverage.supportGaps.length, 1);
});

test('真实库的逐年龄可访问题数与现有投影一致，不按编辑或核对进度过滤', () => {
  const library = loadLibrary(), units = projectLibrary(library).catalog.units;
  const coverage = contentCoverage(library);
  for (const row of coverage.byAge) {
    assert.equal(row.appQuestions, units.filter(unit => unit.age === row.ageId).length);
    assert.equal(row.questions, library.questions.filter(question => question.age === row.ageId).length);
  }
  assert.equal(coverage.byAge.reduce((sum, row) => sum + row.knowledge, 0), library.knowledge.length);
  assert.equal(coverage.byAge.reduce((sum, row) => sum + row.appQuestions, 0), units.length);
});

test('本机CMS提供覆盖模块，覆盖与长摘要默认折叠且不新增写入入口', async () => {
  const server = makeServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    const response = await fetch(url + '/coverage.mjs');
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /javascript/);
    assert.match(await response.text(), /export function contentCoverage/);
    const html = await (await fetch(url + '/')).text();
    assert.match(html, /<details class="summary"><summary>整库摘要/);
    assert.match(html, /<details id="coverage" class="summary">/);
    assert.equal((await fetch(url + '/coverage.mjs', { method: 'POST', body: '{}' })).status, 404);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});
