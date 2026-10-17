import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { loadLibrary } from '../scripts/family-content.mjs';
import { validateLibrary, projectLibrary, migrateLibrary, libraryStats, versionedRow, publicationIdentity, resetChangedSourceChecks } from '../scripts/family-library.mjs';
import { importLibrary } from '../scripts/family-import.mjs';
import { patchStoryText, storyTargets, storyContent } from '../tools/family-cms/story-editor.mjs';
import { startStory, availableCards, resolveStoryRound, playCard } from '../packages/family/src/story.mjs';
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

test('小卡车有限变体严格校验，坏数据原子拒绝，合法往返保留完整分支',()=>{
 const truck=x=>x.stories.find(s=>s.id==='truck');
 const cases=[
  s=>s.playPlanValues=['shared','unknown'],
  s=>s.playPlanValues=['shared','shared'],
  s=>s.playPlanValues=null,
  s=>delete s.playPlanValues,
  s=>s.rounds[1].options[0].setPlayPlan='unknown',
  s=>s.rounds[1].options[0].setState={x:'shared'},
  s=>s.rounds[2].variants[0].when={playPlan:'shared'},
  s=>s.rounds[2].variants[0].when='unknown',
  s=>s.rounds[2].variants[1].when='shared',
  s=>s.rounds[2].variants.pop(),
  s=>s.rounds[2].variants=null,
  s=>s.rounds[2].scene='不允许隐式回落',
  s=>s.rounds[2].variants[0].options.pop(),
  s=>s.rounds[2].variants[0].options[0].id='other',
  s=>s.rounds[2].variants.forEach(v=>v.options[0].id='other'),
  s=>s.rounds[2].variants[0].options[0].cost=9,
  s=>s.rounds[2].variants[0].options[0].cost=1,
  s=>s.rounds[2].variants[0].options[0].lowTimeFeedback='',
  s=>s.rounds[2].variants[0].options[0].style='help',
  s=>s.rounds[2].variants[0].options[0].next='arbitrary-node',
  s=>s.rounds[2].variants[0].options[0].label='长'.repeat(13),
  s=>s.rounds[2].variants[0].openScene='长'.repeat(61),
  s=>s.rounds[1].options.forEach(c=>delete c.setPlayPlan),
  s=>s.rounds[0]={variants:structuredClone(s.rounds[2].variants)},
 ];
 const dir=fs.mkdtempSync(join(tmpdir(),'family-story-import-')),target=join(dir,'library.json'),input=join(dir,'draft.json');
 const original=JSON.stringify(library);
 try{
  fs.writeFileSync(target,original);
  for(const mutate of cases){
   const draft=structuredClone(library);mutate(truck(draft));
   assert.ok(validateLibrary(draft).length,mutate.toString());
   fs.writeFileSync(input,JSON.stringify(draft));assert.throws(()=>importLibrary(input,target));
   assert.equal(fs.readFileSync(target,'utf8'),original);
  }
  const draft=structuredClone(library);
  truck(draft).rounds[2].variants[0].options[0].feedback+=' 本次为原创模拟。';
  fs.writeFileSync(input,JSON.stringify(draft));const saved=importLibrary(input,target);
  assert.equal(saved.revision,library.revision+1);assert.equal(saved.contentVersion,library.contentVersion+1);
  assert.deepEqual(truck(saved),truck(draft));
  assert.deepEqual(projectLibrary(saved).catalog.stories.find(s=>s.id==='truck'),truck(saved));
  for(const key of ['knowledge','questions','scenarios','books','sources','coop'])assert.deepEqual(saved[key],library[key]);
  assert.deepEqual(saved.stories.filter(s=>s.id!=='truck'),library.stories.filter(s=>s.id!=='truck'));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('旧无状态剧情可逐回合使用不同卡牌ID，整库导入与合法日志重放保持兼容',async()=>{
 const {startStory,availableCards,playCard,restoreStory}=await import('../packages/family/src/index.ts');
 const draft=structuredClone(library),shoes=draft.stories.find(s=>s.id==='shoes');
 shoes.rounds.forEach((r,i)=>r.options.forEach(c=>c.id=`r${i+1}-${c.id}`));
 assert.deepEqual(validateLibrary(draft),[]);
 const dir=fs.mkdtempSync(join(tmpdir(),'family-legacy-card-')),target=join(dir,'library.json'),input=join(dir,'draft.json');
 try{
  fs.writeFileSync(target,JSON.stringify(library));fs.writeFileSync(input,JSON.stringify(draft));
  const saved=importLibrary(input,target);const story=projectLibrary(saved).catalog.stories.find(s=>s.id==='shoes');
  assert.deepEqual(story,shoes);
  let prefixes=0;
  function walk(run){prefixes++;assert.deepEqual(restoreStory(story,saved.contentVersion,run),run);
   for(const c of availableCards(story,run))walk(playCard(story,run,c.id));}
  walk(startStory(story,saved.contentVersion));assert.equal(prefixes,46);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('CMS白名单文案经临时原子导入升发布版本，核对与规则轨迹保持，同内容再导入仅升revision',()=>{
 const draft=structuredClone(library);
 // Edit every permitted text for one ordinary story and both conditional branches.
 for(const id of ['shoes','truck']) {
  const index=draft.stories.findIndex(s=>s.id===id);
  for(const t of storyTargets(draft.stories[index])) {
   const c=storyContent(draft.stories[index],t);
   draft.stories[index]=patchStoryText(draft.stories[index],t,{
    scene:`${id}第${t.roundIndex+1}轮${t.when??'普通'}场景`,openScene:'空间足够时',tightScene:'空间不足时',
    options:c.options.map(card=>({id:card.id,label:`新${card.id}`,feedback:`${t.when}普通反馈${card.id}`,lowSpaceFeedback:`${t.when}低空间${card.id}`,lowTimeFeedback:`${t.when}低余裕${card.id}`})),
   });
  }
 }
 assert.deepEqual(validateLibrary(draft),[]);
 assert.notEqual(publicationIdentity(draft),publicationIdentity(library));
 assert.equal(resetChangedSourceChecks(draft,library).size,0);
 const dir=fs.mkdtempSync(join(tmpdir(),'family-cms-text-')),target=join(dir,'library.json'),input=join(dir,'draft.json');
 try {
  fs.writeFileSync(target,JSON.stringify(library));fs.writeFileSync(input,JSON.stringify(draft));
  const saved=importLibrary(input,target);
  assert.equal(saved.revision,library.revision+1);assert.equal(saved.contentVersion,library.contentVersion+1);
  for(const key of ['knowledge','questions','scenarios','books','sources','coop']) assert.equal(JSON.stringify(saved[key]),JSON.stringify(library[key]));
  assert.deepEqual(saved.stories,draft.stories);assert.ok(saved.stories.every(s=>!Object.hasOwn(s,'version')));
  const projected=projectLibrary(saved).catalog;
  for(const [id,paths] of [['shoes',[['guide','listen','help','listen']]],['truck',[['guide','listen','guide','help'],['guide','help','guide','help']]]]) {
   const before=library.stories.find(s=>s.id===id),after=projected.stories.find(s=>s.id===id);
   for(const path of paths) {
    let oldRun=startStory(before,library.contentVersion),newRun=startStory(after,library.contentVersion);
    for(const cardId of path) {
     assert.deepEqual(availableCards(before,oldRun).map(c=>c.id),availableCards(after,newRun).map(c=>c.id));
     const oldRound=resolveStoryRound(before,oldRun),newRound=resolveStoryRound(after,newRun);
     assert.notEqual(newRound.scene,oldRound.scene);
     const c=newRound.options.find(c=>c.id===cardId);
     const expectedFeedback=c.style==='help'&&newRun.space<=1?c.lowSpaceFeedback:c.style==='listen'&&newRun.time<=2?c.lowTimeFeedback:c.feedback;
     oldRun=playCard(before,oldRun,cardId);newRun=playCard(after,newRun,cardId);
     const state=({log,...rest})=>({...rest,cardIds:log.map(c=>c.cardId)});
     assert.deepEqual(state(newRun),state(oldRun));assert.equal(newRun.log.at(-1).feedback,expectedFeedback);assert.equal(newRun.log.at(-1).label,c.label);
    }
   }
  }
  fs.writeFileSync(input,JSON.stringify(saved));const repeated=importLibrary(input,target);
  assert.equal(repeated.revision,saved.revision+1);assert.equal(repeated.contentVersion,saved.contentVersion);assert.deepEqual(repeated.stories,saved.stories);
 } finally {fs.rmSync(dir,{recursive:true,force:true});}
});

// Minimal wording fixture: semantic editorial approval remains a separate gate.
const contrastFixture = () => [
    { id: 'recall', knowledgeId: 'k29', title: '复述卡住，两种情况', items: [
        { questionId: 'q-guided-blank', condition: '读懂了，却不知从哪里复述', action: '给一个具体问题，让孩子自己回想。' },
        { questionId: 'q-guided-words', condition: '关键词的意思还没懂', action: '先解释关键词，再让孩子试说一句。' }], summary: '先分清是想不起来，还是词义没懂，再决定怎样帮。' },
    { id: 'example', knowledgeId: 'k30', title: '解题练习，两种情况', items: [
        { questionId: 'q-example-start', condition: '刚学解法，看懂却不会起步', action: '看懂一个例题，紧接着自己试一道。' },
        { questionId: 'q-example-fade', condition: '已能独立完成并解释同类题', action: '逐渐减少示范，遇到新困难再帮一小步。' }], summary: '支持随当前困难调整：不会起步时给示范，熟练后留出独立尝试。' },
];
import { validateFamily } from '../scripts/family-schema.mjs';
test('条件对照：历史投影保持缺字段，新增结构严格、题目引用和年龄不可漂移', () => {
    const legacy = structuredClone(library);
    delete legacy.contrastPilots;
    assert.equal(Object.hasOwn(projectLibrary(legacy).catalog, 'contrastPilots'), false);
    const draft = structuredClone(legacy);
    draft.contrastPilots = contrastFixture();
    assert.deepEqual(validateLibrary(draft), []);
    assert.deepEqual(projectLibrary(draft).catalog.contrastPilots, draft.contrastPilots);
    for (const mutate of [
        x => x.contrastPilots = null,
        x => x.contrastPilots = [],
        x => x.contrastPilots.push(structuredClone(x.contrastPilots[0])),
        x => x.contrastPilots.reverse(),
        x => x.contrastPilots[0].items.reverse(),
        x => x.contrastPilots[0].items[1].questionId = x.contrastPilots[0].items[0].questionId,
        x => x.contrastPilots[0].items[0].questionId = 'missing',
        x => x.contrastPilots[0].knowledgeId = 'k30',
        x => x.contrastPilots[0].extra = true,
        x => x.contrastPilots[0].items[0].answer = 'a',
        x => x.contrastPilots[0].title = '   ',
        x => x.contrastPilots[0].title = '中'.repeat(25),
        x => x.contrastPilots[0].summary = '中'.repeat(101),
        x => x.contrastPilots[0].items[0].condition = '中'.repeat(37),
        x => x.contrastPilots[0].items[0].action = '中'.repeat(61),
        x => x.questions.find(q => q.id === 'q-guided-blank').age = 'teen',
        x => x.questions.find(q => q.id === 'q-guided-blank').knowledgeId = 'k30',
        x => x.questions = x.questions.filter(q => q.id !== 'q-guided-blank'),
        x => x.knowledge.find(k => k.id === 'k29').age = 'teen',
    ]) {
        const invalid = structuredClone(draft);
        mutate(invalid);
        assert.ok(validateLibrary(invalid).length);
    }
    const edge = structuredClone(draft);
    Object.assign(edge.contrastPilots[0], { title: ' 中' + '文'.repeat(22), summary: '中'.repeat(100) });
    Object.assign(edge.contrastPilots[0].items[0], { condition: '中'.repeat(36), action: '中'.repeat(60) });
    assert.deepEqual(validateLibrary(edge), []);
    assert.equal(projectLibrary(edge).catalog.contrastPilots[0].title[0], ' ');
});
test('条件对照：runtime只按唯一questionId解析，不能假设runtimeId相同', () => {
    const draft = structuredClone(library);
    draft.contrastPilots = contrastFixture();
    draft.questions.find(q => q.id === 'q-guided-blank').runtimeId = 'different-runtime';
    const { catalog, sources } = projectLibrary(draft);
    assert.deepEqual(validateFamily(catalog, sources), []);
    for (const mutate of [
        c => c.units.push({ ...c.units.find(u => u.questionId === 'q-guided-blank'), id: 'duplicate-question' }),
        c => delete c.units.find(u => u.questionId === 'q-guided-blank').questionId,
        c => delete c.units.find(u => u.questionId === 'q-guided-blank').knowledgeId,
        c => delete c.units.find(u => u.questionId === 'q-guided-blank').scenarioId,
        c => c.units.find(u => u.questionId === 'q-guided-blank').age = 'teen',
        c => c.units.find(u => u.questionId === 'q-guided-blank').knowledgeId = 'k30',
    ]) {
        const invalid = structuredClone(catalog);
        mutate(invalid);
        assert.ok(validateFamily(invalid, sources).some(e => e.includes('条件对照')));
    }
});
test('条件对照原子导入仅增加整库版本，旧对象/核对记录/计数不变', () => {
    const dir = fs.mkdtempSync(join(tmpdir(), 'family-contrast-')), target = join(dir, 'library.json'), input = join(dir, 'draft.json');
    const baseline = structuredClone(library);
    delete baseline.contrastPilots;
    fs.writeFileSync(target, JSON.stringify(baseline));
    const saveImport = draft => { fs.writeFileSync(input, JSON.stringify(draft)); return importLibrary(input, target); };
    try {
        const draft = structuredClone(baseline);
        draft.contrastPilots = contrastFixture();
        const first = saveImport(draft);
        assert.equal(first.revision, baseline.revision + 1);
        assert.equal(first.contentVersion, baseline.contentVersion + 1);
        for (const kind of ['books', 'knowledge', 'scenarios', 'questions', 'sources', 'stories', 'coop'])
            assert.deepEqual(first[kind], baseline[kind]);
        assert.deepEqual(libraryStats(first), libraryStats(baseline));
        const same = saveImport(first);
        assert.equal(same.revision, first.revision + 1);
        assert.equal(same.contentVersion, first.contentVersion);
        same.contrastPilots[0].summary += '再核对。';
        const revised = saveImport(same);
        assert.equal(revised.contentVersion, first.contentVersion + 1);
        assert.deepEqual(revised.knowledge, baseline.knowledge);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
