import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { loadLibrary } from '../scripts/family-content.mjs';
import { validateLibrary, projectLibrary, migrateLibrary, libraryStats, versionedRow } from '../scripts/family-library.mjs';
import { importLibrary } from '../scripts/family-import.mjs';
const library = loadLibrary();
test('四类内容关联有效，旧题标识/剧情/发布版本保留，候选阅读不虚增核验进度', () => {
    assert.deepEqual(validateLibrary(library), []);
    const { catalog, sources } = projectLibrary(library);
    for (let n = 1; n <= 28; n++) {
        const id = `k${String(n).padStart(2, '0')}`;
        const q = library.questions.find(q => q.runtimeId === id);
        assert.ok(q, `保留原有${id}`);
        assert.equal(q.knowledgeId, id);
        assert.equal(catalog.units.find(u => u.id === id).questionId, q.id);
    }
    for (const s of catalog.stories)
        for (const id of s.unitIds)
            assert.ok(catalog.units.some(u => u.id === id));
    assert.equal(libraryStats(library).appQuestions, library.questions.length);
    assert.equal(libraryStats(library).signed, 0);
    assert.ok(library.books.every(b => b.claimEligible === false));
    const migrated = migrateLibrary(catalog, sources);
    assert.deepEqual(migrated.questions.map(q => q.runtimeId), catalog.units.map(u => u.id));
});
test('无效引用、适龄错配、重复内容、答案和依据缺口均不能导入', () => {
    for (const mutate of [
        x => x.knowledge[0].supports[0].sourceId = 'missing',
        x => x.knowledge[0].supports[0].locator = '',
        x => x.knowledge[0].supports = null,
        x => { x.knowledge[0].verification = 'source-checked'; delete x.knowledge[0].checkedBy; },
        x => { x.knowledge[0].verification = 'source-checked'; delete x.knowledge[0].checkedAt; },
        x => x.knowledge[1].claim = x.knowledge[0].claim,
        x => x.questions[0].knowledgeId = 'missing',
        x => x.questions[0].scenarioId = 'missing',
        x => x.questions[0].age = 'adult',
        x => x.questions[0].answer = 'missing',
        x => x.questions[0].options = null,
        x => x.questions[1].runtimeId = x.questions[0].runtimeId,
        x => x.questions[1].prompt = x.questions[0].prompt,
        x => x.scenarios[0].knowledgeIds = {},
        x => x.scenarios[1].trigger = x.scenarios[0].trigger,
        x => x.stories[0].unitIds = null,
        x => x.books[0].claimEligible = true,
        x => x.books[0].checkedAt = '2026-02-31',
        x => x.books[0].metadataUrl = 'javascript:alert(1)',
        x => x.sources[0].dependsOn = {},
        x => x.status = 'approved',
    ]) {
        const x = structuredClone(library);
        mutate(x);
        assert.ok(validateLibrary(x).length);
    }
});
test('整库原子导入：保存失败/旧修订/并发锁/坏关系均保留原文件，元数据编辑不重置剧情版本', () => {
    const dir = fs.mkdtempSync(join(tmpdir(), 'family-library-')), target = join(dir, 'library.json'), input = join(dir, 'draft.json');
    const initial = JSON.stringify(library);
    fs.writeFileSync(target, initial);
    const save = x => fs.writeFileSync(input, JSON.stringify(x));
    try {
        let draft = structuredClone(library);
        draft.books[0].notes += ' 待补版本。';
        save(draft);
        assert.throws(() => importLibrary(input, target, { ...fs, renameSync() { throw Error('fixture disk error'); } }), /disk error/);
        assert.equal(fs.readFileSync(target, 'utf8'), initial);
        assert.deepEqual(fs.readdirSync(dir).sort(), ['draft.json', 'library.json']);
        draft.questions[0].knowledgeId = 'missing';
        save(draft);
        assert.throws(() => importLibrary(input, target), /引用不存在/);
        assert.equal(fs.readFileSync(target, 'utf8'), initial);
        draft = structuredClone(library);
        draft.questions[0].runtimeId = 'new-runtime';
        save(draft);
        assert.throws(() => importLibrary(input, target), /标识映射/);
        draft = structuredClone(library);
        draft.books[0].notes += ' 待补版本。';
        save(draft);
        fs.writeFileSync(target + '.import-lock', 'fixture');
        assert.throws(() => importLibrary(input, target), /EEXIST/);
        assert.equal(fs.readFileSync(target, 'utf8'), initial);
        fs.unlinkSync(target + '.import-lock');
        const imported = importLibrary(input, target);
        assert.equal(imported.revision, library.revision + 1);
        assert.equal(imported.contentVersion, library.contentVersion);
        assert.throws(() => importLibrary(input, target), /旧修订/);
        draft = structuredClone(imported);
        draft.questions[0].options[0].feedback += ' 这是编辑说明。';
        save(draft);
        const updated = importLibrary(input, target);
        assert.equal(updated.contentVersion, library.contentVersion + 1);
        assert.equal(updated.questions[0].runtimeId, library.questions[0].runtimeId);
    }
    finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});
test('新增有效题目进入小程序发布目录，不只是CMS统计增加', () => {
    const draft = structuredClone(library), original = draft.questions[0];
    draft.questions.push({ ...structuredClone(original), id: 'q-test-only', runtimeId: 'q-test-only', prompt: '测试夹具：在相同支持条件下应选择哪个回应？', readiness: 'edited' });
    assert.deepEqual(validateLibrary(draft), []);
    const output = projectLibrary(draft);
    assert.equal(output.catalog.units.length, library.questions.length + 1);
    assert.ok(output.catalog.units.some(q => q.id === 'q-test-only'));
    // Original story references retain their legacy IDs even after more questions
    // are added to the same knowledge item.
    assert.deepEqual(output.catalog.stories, projectLibrary(library).catalog.stories);
});

test('CMS题目备注、编辑状态或无变化保存不升级发布版本，实际改题才升级',()=>{
 const dir=fs.mkdtempSync(join(tmpdir(),'family-editor-version-')),target=join(dir,'library.json'),input=join(dir,'draft.json');
 try{
  fs.writeFileSync(target,JSON.stringify(library));
  let current=structuredClone(library);
  for(const edit of [q=>q,q=>({...q,note:'内部备注'}),q=>({...q,readiness:'edited'}),q=>({...q,options:q.options.map((o,i)=>i?o:{...o,feedback:o.feedback+' 编辑澄清。'})})]){
   const draft=structuredClone(current),old=draft.questions[0];
   draft.questions[0]=versionedRow(edit(old),old);
   const changed=draft.questions[0].options[0].feedback!==old.options[0].feedback;
   assert.equal(draft.questions[0].version,old.version+(changed?1:0));
   fs.writeFileSync(input,JSON.stringify(draft));const imported=importLibrary(input,target);
   assert.equal(imported.contentVersion,current.contentVersion+(changed?1:0));
   current=imported;
  }
  const draft=structuredClone(current);draft.questions[0].note+='另一个外部编辑器';draft.questions[0].version+=10;
  draft.questions[0].options=draft.questions[0].options.map(o=>Object.fromEntries(Object.entries(o).reverse()));
  fs.writeFileSync(input,JSON.stringify(draft));const imported=importLibrary(input,target);
  assert.equal(imported.contentVersion,current.contentVersion);
  assert.equal(imported.questions[0].version,current.questions[0].version);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('CLI导入与CMS共用核对失效规则，外部整库不能给新主张沿用旧核对',()=>{
 const dir=fs.mkdtempSync(join(tmpdir(),'family-check-expiry-')),target=join(dir,'library.json'),input=join(dir,'draft.json');
 const save=draft=>fs.writeFileSync(input,JSON.stringify(draft));
 try{
  fs.writeFileSync(target,JSON.stringify(library));
  let draft=structuredClone(library);draft.knowledge[0].claim+=' 修改后的主张。';save(draft);
  let current=importLibrary(input,target);
  assert.equal(current.knowledge[0].verification,'needs-review');assert.equal(current.knowledge[0].checkedBy,'');
  const contentVersion=current.contentVersion,knowledgeVersion=current.knowledge[0].version;
  draft=structuredClone(current);Object.assign(draft.knowledge[0],{verification:'source-checked',checkedBy:'明确复核测试',checkedAt:'2026-10-17'});save(draft);
  current=importLibrary(input,target);
  assert.equal(current.knowledge[0].verification,'source-checked');assert.equal(current.contentVersion,contentVersion);assert.equal(current.knowledge[0].version,knowledgeVersion);
  draft=structuredClone(current);
  const source=draft.sources.find(s=>s.id===draft.knowledge[0].supports[0].sourceId);
  source.url='https://example.org/changed-source';save(draft);current=importLibrary(input,target);
  assert.equal(current.knowledge[0].verification,'needs-review');
  assert.deepEqual(validateLibrary(current),[]);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
