import { validateFamily, validateContrastPilots } from './family-schema.mjs';
export const COLLECTIONS = ['books', 'knowledge', 'scenarios', 'questions', 'sources'];
// Editorial notes/status do not change a published question. Canonicalize keys
// as form reconstruction and imported JSON need not retain object key order.
function contentIdentity(value) {
    if (Array.isArray(value)) return value.map(contentIdentity);
    if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(k => [k, contentIdentity(value[k])]));
    return value;
}
export function versionedRow(row, previous) {
    const content = value => {
        const copy = { ...value };
        for (const key of ['version', 'note', 'readiness', 'verification', 'checkedBy', 'checkedAt']) delete copy[key];
        return JSON.stringify(contentIdentity(copy));
    };
    return { ...row, version: previous ? previous.version + (content(row) === content(previous) ? 0 : 1) : 1 };
}
// Verification survives unchanged content, never an inherited badge on new wording.
// Editors recheck the saved revision in a separate, explicit verification update.
export function resetChangedSourceChecks(draft, previous) {
    const affected = new Set();
    const oldKnowledge = new Map(previous.knowledge.map(row => [row.id, row]));
    for (const row of draft.knowledge) {
        const old = oldKnowledge.get(row.id);
        if (old && versionedRow(row, old).version !== old.version) affected.add(row.id);
    }
    const sourceContent = source => JSON.stringify(contentIdentity(Object.fromEntries(Object.entries(source)
        .filter(([key, value]) => key !== 'checkedAt' && value !== undefined && value !== '' && !(Array.isArray(value) && !value.length)))));
    const oldSources = new Map(previous.sources.map(row => [row.id, row]));
    const changed = new Set(draft.sources.filter(row => oldSources.has(row.id)
        && sourceContent(row) !== sourceContent(oldSources.get(row.id))).map(row => row.id));
    let added = true;
    while (added) {
        added = false;
        for (const source of draft.sources) {
            if (!changed.has(source.id) && source.dependsOn?.some(id => changed.has(id))) {
                changed.add(source.id); added = true;
            }
        }
    }
    for (const knowledge of draft.knowledge)
        if (oldKnowledge.has(knowledge.id) && knowledge.supports.some(support => changed.has(support.sourceId))) affected.add(knowledge.id);
    draft.knowledge = draft.knowledge.map(knowledge => affected.has(knowledge.id)
        ? { ...knowledge, verification: 'needs-review', checkedBy: '', checkedAt: '' } : knowledge);
    return affected;
}
export function publicationIdentity(library) {
    return JSON.stringify(contentIdentity(projectLibrary(library)));
}
export function projectLibrary(library) {
    const knowledge = new Map(library.knowledge.map(k => [k.id, k]));
    const runtime = new Map();
    for (const q of library.questions)
        if (!runtime.has(q.knowledgeId) || q.runtimeId === q.knowledgeId)
            runtime.set(q.knowledgeId, q.runtimeId);
    const units = library.questions.map(q => {
        const k = knowledge.get(q.knowledgeId);
        return { id: q.runtimeId, version: q.version, age: q.age, topic: k.topic,
            title: q.title, claim: k.claim, action: k.action, boundary: q.boundary,
            sourceIds: [...new Set(k.supports.map(s => s.sourceId))],
            locator: k.supports.map(s => `${s.sourceId}: ${s.locator}`).join('；'),
            evidence: k.evidence, question: q.prompt, options: q.options, answer: q.answer,
            supports: k.supports, knowledgeId: k.id, questionId: q.id, scenarioId: q.scenarioId };
    });
    return { catalog: { version: library.contentVersion, status: 'draft', editor: library.editor,
            rights: library.rights, ages: library.ages, units,
            stories: library.stories.map(s => ({ ...s, unitIds: s.unitIds.map(id => runtime.get(id)) })),
            coop: library.coop,
            ...(Object.hasOwn(library, 'contrastPilots') ? { contrastPilots: library.contrastPilots } : {}) }, sources: library.sources };
}
export function migrateLibrary(catalog, sources, books = []) {
    return { schemaVersion: 1, revision: 1, contentVersion: catalog.version,
        status: 'draft', editor: catalog.editor, rights: catalog.rights, ages: catalog.ages,
        books, sources, knowledge: catalog.units.map(u => ({ id: u.id, version: u.version,
            title: u.title, age: u.age, topic: u.topic, claim: u.claim, action: u.action,
            boundary: u.boundary, evidence: u.evidence, verification: 'needs-review',
            supports: u.sourceIds.map(sourceId => ({ sourceId, locator: u.locator,
                relationship: 'supports', summary: u.claim, boundary: u.boundary })),
            note: catalog.reviewNotes?.[u.id] ?? '' })),
        scenarios: catalog.units.map(u => ({ id: `scene-${u.id}`, version: 1,
            title: u.title, age: u.age, topic: u.topic, trigger: u.question,
            roles: ['caregiver'], difficulty: u.question, goal: u.action, constraints: u.boundary,
            knowledgeIds: [u.id], readiness: 'migrated', note: '由旧问答迁移，待逐条改写为更具体的日常场景；不计入新增场景产量。' })),
        questions: catalog.units.map(u => ({ id: `q-${u.id}`, runtimeId: u.id,
            version: u.version, title: u.title, age: u.age, knowledgeId: u.id,
            scenarioId: `scene-${u.id}`, prompt: u.question, options: u.options,
            answer: u.answer, boundary: u.boundary, readiness: 'migrated', note: '' })),
        stories: catalog.stories, coop: catalog.coop };
}
const text = (v, max = 2000) => typeof v === 'string' && !!v.trim() && v.length <= max;
const object = v => v && typeof v === 'object' && !Array.isArray(v);
const https = v => { try {
    const u = new URL(v);
    return u.protocol === 'https:' && !u.username && !u.password;
}
catch {
    return false;
} };
const date = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
const normalized = v => String(v).normalize('NFKC').replace(/[\s\p{P}]/gu, '').toLowerCase();
export function validateLibrary(library) {
    const errors = [], fail = (ok, msg) => { if (!ok)
        errors.push(msg); };
    if (!object(library))
        return ['内容库必须是对象'];
    fail(library.schemaVersion === 1, '不支持的内容库结构版本');
    fail(library.status === 'draft', '内容库必须保持draft');
    fail(Number.isInteger(library.revision) && library.revision > 0, '内容库修订号无效');
    fail(Number.isInteger(library.contentVersion) && library.contentVersion > 0, '发布内容版本无效');
    fail(text(library.editor, 80) && text(library.rights), '编辑者或权利说明缺失');
    const maps = {};
    for (const name of COLLECTIONS) {
        if (!Array.isArray(library[name]))
            errors.push(`${name} 必须是数组`);
        maps[name] = new Map();
        for (const row of Array.isArray(library[name]) ? library[name] : []) {
            if (!object(row)) {
                errors.push(`${name} 条目格式无效`);
                continue;
            }
            fail(typeof row.id === 'string' && /^[a-z][a-z0-9-]{0,49}$/.test(row.id) && !maps[name].has(row.id), `${name} ID重复或无效: ${row.id}`);
            maps[name].set(row.id, row);
            fail(text(row.title, 500), `${row.id} 缺少标题`);
        }
    }
    if (errors.length)
        return errors;
    const ages = new Set(['baby', 'toddler', 'preschool', 'primary', 'junior', 'teen', 'adult']);
    const ref = (name, id, label) => fail(maps[name].has(id), `${label} 引用不存在: ${name}/${id}`);
    const refs = (name, ids, label) => {
        fail(Array.isArray(ids) && ids.length > 0 && new Set(ids).size === ids.length, `${label} 关联列表无效`);
        for (const id of Array.isArray(ids) ? ids : [])
            ref(name, id, label);
    };
    const seenBooks = new Set();
    for (const b of library.books) {
        fail(Array.isArray(b.authors) && b.authors.length > 0 && b.authors.every(v => text(v, 150)), `${b.id} 作者无效`);
        fail(https(b.metadataUrl) && date(b.checkedAt), `${b.id} 元数据网址或核对日期无效`);
        fail(['metadata-only', 'metadata-and-contents', 'excerpt', 'full-text'].includes(b.access), `${b.id} 阅读范围无效`);
        fail(b.status === 'candidate' && b.claimEligible === false, `${b.id} 书目不能直接变成主张证据，请另建具体来源与定位`);
        fail(text(b.topic) && text(b.notes), `${b.id} 缺少主题或核对说明`);
        const key = normalized(b.title);
        fail(!seenBooks.has(key), `${b.id} 重复作品标题（译本/版次请合并到原作品）`);
        seenBooks.add(key);
    }
    for (const s of library.sources) {
        if (s.bookId)
            ref('books', s.bookId, s.id);
        if (s.dependsOn !== undefined) {
            fail(Array.isArray(s.dependsOn), `${s.id} 来源依赖应为数组`);
            for (const id of Array.isArray(s.dependsOn) ? s.dependsOn : []) {
                ref('sources', id, s.id);
                fail(id !== s.id, `${s.id} 不能自引用`);
            }
        }
    }
    for (const name of ['knowledge', 'scenarios', 'questions']) {
        for (const row of library[name]) {
            fail(ages.has(row.age), `${row.id} 年龄无效`);
            fail(Number.isInteger(row.version) && row.version > 0, `${row.id} 版本无效`);
            fail(row.note === undefined || (typeof row.note === 'string' && row.note.length <= 4000), `${row.id} 备注无效`);
        }
    }
    const claims = new Set();
    for (const k of library.knowledge) {
        for (const f of ['topic', 'claim', 'action', 'boundary', 'evidence'])
            fail(text(k[f], 500), `${k.id} 缺少或过长: ${f}`);
        fail(['needs-review', 'source-checked'].includes(k.verification), `${k.id} 核验状态无效`);
        fail(Array.isArray(k.supports) && k.supports.length > 0, `${k.id} 缺少具体依据`);
        fail(Array.isArray(k.supports) && k.supports.some(s => s?.relationship === 'supports'), `${k.id} 至少需有支持主张的依据`);
        for (const s of Array.isArray(k.supports) ? k.supports : []) {
            if (!object(s)) {
                errors.push(`${k.id} 依据格式无效`);
                continue;
            }
            ref('sources', s.sourceId, k.id);
            for (const f of ['locator', 'summary', 'boundary'])
                fail(text(s[f], 500), `${k.id} 依据缺少 ${f}`);
            fail(['supports', 'limits', 'contradicts'].includes(s.relationship), `${k.id} 依据关系无效`);
        }
        if (k.verification === 'source-checked')
            fail(text(k.checkedBy, 80) && date(k.checkedAt), `${k.id} 需记录核对者与日期（不等于发布签收）`);
        const key = normalized(k.claim);
        fail(!claims.has(key), `${k.id} 主张文字重复`);
        claims.add(key);
    }
    const triggers = new Set();
    for (const s of library.scenarios) {
        for (const f of ['topic', 'trigger', 'difficulty', 'goal', 'constraints'])
            fail(text(s[f]), `${s.id} 缺少 ${f}`);
        fail(Array.isArray(s.roles) && s.roles.length > 0 && s.roles.every(v => ['parent', 'grandparent', 'caregiver', 'child', 'sibling', 'teacher'].includes(v)), `${s.id} 角色无效`);
        fail(['migrated', 'edited'].includes(s.readiness), `${s.id} 编辑状态无效`);
        refs('knowledge', s.knowledgeIds, s.id);
        for (const id of Array.isArray(s.knowledgeIds) ? s.knowledgeIds : [])
            fail(!maps.knowledge.has(id) || maps.knowledge.get(id).age === s.age, `${s.id} 关联知识年龄不同，需明确另建适龄条目`);
        const key = normalized(s.trigger);
        fail(!triggers.has(key), `${s.id} 场景触发文字重复`);
        triggers.add(key);
    }
    const runtimeIds = new Set(), prompts = new Set();
    for (const q of library.questions) {
        ref('knowledge', q.knowledgeId, q.id);
        ref('scenarios', q.scenarioId, q.id);
        const k = maps.knowledge.get(q.knowledgeId), s = maps.scenarios.get(q.scenarioId);
        fail(!k || k.age === q.age, `${q.id} 知识年龄不匹配`);
        fail(!s || (s.age === q.age && Array.isArray(s.knowledgeIds) && s.knowledgeIds.includes(q.knowledgeId)), `${q.id} 场景年龄或知识关联不匹配`);
        fail(typeof q.runtimeId === 'string' && /^[a-z][a-z0-9-]{0,49}$/.test(q.runtimeId) && !runtimeIds.has(q.runtimeId), `${q.id} 运行标识重复或无效`);
        runtimeIds.add(q.runtimeId);
        fail(text(q.prompt, 500) && text(q.boundary, 500), `${q.id} 题干或边界无效`);
        fail(['migrated', 'edited'].includes(q.readiness), `${q.id} 编辑状态无效`);
        const key = normalized(q.prompt);
        fail(!prompts.has(key), `${q.id} 题干文字重复`);
        prompts.add(key);
    }
    if (!Array.isArray(library.stories) || !Array.isArray(library.coop))
        errors.push('缺少剧情或合作任务');
    for (const s of Array.isArray(library.stories) ? library.stories : []) {
        if (!object(s)) {
            errors.push('剧情格式错误');
            continue;
        }
        refs('knowledge', s.unitIds, s.id);
        for (const id of Array.isArray(s.unitIds) ? s.unitIds : [])
            fail(library.questions.some(q => q.knowledgeId === id), `${s.id} 引用的知识没有可访问题目`);
    }
    if (Object.hasOwn(library, 'contrastPilots'))
        errors.push(...validateContrastPilots(library.contrastPilots, id => {
            const question = maps.questions.get(id);
            return question ? [question] : [];
        }));
    if (!errors.length) {
        const { catalog, sources } = projectLibrary(library);
        errors.push(...validateFamily(catalog, sources));
    }
    return errors;
}
export function libraryStats(library) {
    return { books: library.books.length,
        excerpts: library.books.filter(b => ['excerpt', 'full-text'].includes(b.access)).length,
        knowledge: library.knowledge.length,
        sourceChecked: library.knowledge.filter(k => k.verification === 'source-checked').length,
        scenarios: library.scenarios.length,
        editedScenarios: library.scenarios.filter(s => s.readiness === 'edited').length,
        questions: library.questions.length,
        editedQuestions: library.questions.filter(q => q.readiness === 'edited').length,
        appQuestions: projectLibrary(library).catalog.units.length,
        signed: 0 };
}
