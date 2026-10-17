import { validateLibrary, libraryStats, versionedRow, resetChangedSourceChecks } from '/family-library.mjs';
import { questionReviewQueue, questionReviewStats } from '/review-queue.mjs';
import { contentCoverage } from '/coverage.mjs';
import { compareLibraries } from '/family-changes.mjs';
import { createChangesView } from '/changes-view.mjs';
import { sceneFields, cardFields, textLabels, planLabel, storyTargets, storyContent, patchStoryText, diagnoseStoryText, cardRuleSummary } from '/story-editor.mjs';
const $ = s => document.querySelector(s);
const labels = { books: '书目', knowledge: '知识', scenarios: '场景', questions: '题目', sources: '来源', stories: '剧情文案' };
let library, kind = 'knowledge', selected = '', draftRow = null, dirty = false, unexported = false, page = 1;
let imported = false, importRun = 0;
let comparisonBase = null, comparisonBaseOrigin = '', changeEpoch = 0, changeReport = null, comparisonReplaced = false;
let storyEpoch = 0, storyCursor = null, storyInputs = [], storyIssues = [];
const size = 20;
const el = (tag, text) => { const n = document.createElement(tag); if (text !== undefined)
    n.textContent = text; return n; };
const say = (s, error = false) => { $('#status').textContent = s; $('#status').className = error ? 'error' : ''; };
const changesView = createChangesView(document, { panel: $('#changes'), summary: $('#changes-summary'), notice: $('#changes-notice'), body: $('#changes-body') });
changesView.dirty(false);
function setDirty(value) { dirty = value; changesView.dirty(dirty); }
function refreshChanges() {
    if (!comparisonBase || !library) return;
    const snapshot = library, epoch = changeEpoch;
    let error = null;
    try { changeReport = compareLibraries(comparisonBase, snapshot); }
    catch (failure) { changeReport = null; error = failure; }
    changesView.update(changeReport, error, {
        origin: comparisonBaseOrigin, before: comparisonBase, after: snapshot, epoch, replaced: comparisonReplaced,
    }, (type, id) => {
        if (changeEpoch !== epoch || library !== snapshot || !changeReport || type === 'coop') return;
        const row = library[type]?.find(r => r.id === id);
        if (!row || !openRow(type, row)) return;
        $('#changes').open = false;
        $('#itemTitle').scrollIntoView({ block: 'start' });
        $('#itemTitle').focus({ preventScroll: true });
    });
    changesView.dirty(dirty);
}
const options = {
    age: () => library.ages.map(a => [a.id, `${a.label} · ${a.stage}`]),
    access: () => [['metadata-only', '仅元数据'], ['metadata-and-contents', '元数据与目录'], ['excerpt', '已读节选/部分章节'], ['full-text', '已读合法全文']],
    verification: () => [['needs-review', '待逐条核对'], ['source-checked', '已记录来源核对（不等于签收）']],
    readiness: () => [['migrated', '旧内容迁移，待编辑'], ['edited', '已编辑，未真人签收']],
    knowledgeId: () => library.knowledge.map(x => [x.id, `${x.id} · ${x.title}`]),
    scenarioId: () => library.scenarios.map(x => [x.id, `${x.id} · ${x.title}`]),
};
const fields = {
    books: [['title', '原作品名称'], ['authors', '作者（每行一位）', 'lines'], ['publisher', '出版者（未核实可留空）'], ['editionYear', '本版年份（未核实可留空）'], ['originalYear', '原版年份（未核实可留空）'], ['isbn', '本版ISBN（未核实可留空）'], ['metadataUrl', '出版/机构元数据网址'], ['topic', '主题'], ['checkedAt', '核对日期 YYYY-MM-DD'], ['access', '实际阅读范围', 'select'], ['notes', '核对范围、版次关系和缺口', 'area']],
    knowledge: [['title', '知识标题'], ['age', '适用年龄', 'select'], ['topic', '主题'], ['claim', '具体主张', 'area'], ['action', '编辑转化：可以怎样尝试', 'area'], ['boundary', '适用条件与边界', 'area'], ['evidence', '类型：研究、指南、作者观点及编辑转化'], ['verification', '来源核对进度', 'select'], ['checkedBy', '实际核对者（核对后填写）'], ['checkedAt', '实际核对日期（核对后填写）'], ['note', '编辑备注', 'area']],
    scenarios: [['title', '场景标题'], ['age', '适用年龄', 'select'], ['topic', '主题'], ['trigger', '具体触发', 'area'], ['roles', '参与者：parent/grandparent/caregiver/child/sibling/teacher（每行一项）', 'lines'], ['difficulty', '可观察的困难', 'area'], ['goal', '希望解决什么', 'area'], ['constraints', '现实限制与适龄边界', 'area'], ['knowledgeIds', '关联知识ID（每行一项）', 'lines'], ['readiness', '编辑进度', 'select'], ['note', '编辑备注', 'area']],
    questions: [['title', '题目标题'], ['age', '适用年龄', 'select'], ['knowledgeId', '主要知识', 'select'], ['scenarioId', '日常场景', 'select'], ['prompt', '题干', 'area'], ['boundary', '本题适用边界', 'area'], ['readiness', '编辑进度', 'select'], ['note', '编辑备注', 'area']],
    sources: [['title', '资料名称'], ['publisher', '机构/作者'], ['url', '原始资料HTTPS网址'], ['evidence', '资料类型'], ['locator', '已读范围与具体位置', 'area'], ['boundary', '证据限制', 'area'], ['checkedAt', '核对日期'], ['access', '实际访问范围'], ['bookId', '关联书目ID（非书籍资料可留空）'], ['dependsOn', '依赖的其他来源ID（每行一项；同源不算独立验证）', 'lines']],
};
function field(name, label, value, type = 'text', choices) {
    const box = el('label', label), input = el(type === 'select' ? 'select' : ['area', 'lines'].includes(type) ? 'textarea' : 'input');
    input.name = name;
    if (type === 'select')
        for (const [id, text] of choices ?? options[name]()) {
            const o = el('option', text);
            o.value = id;
            input.append(o);
        }
    input.value = Array.isArray(value) ? value.join('\n') : (value ?? '');
    box.append(input);
    return box;
}
function gap(row, type = kind) { return type === 'books' ? !['excerpt', 'full-text'].includes(row.access) : type === 'knowledge' ? row.verification !== 'source-checked' : ['scenarios', 'questions'].includes(type) ? row.readiness !== 'edited' : false; }
function renderSummary() { const s = libraryStats(library), review = questionReviewStats(library); $('#summary').textContent = `候选作品 ${s.books}/100（读过节选或全文 ${s.excerpts}） · 知识 ${s.knowledge}/2000–3000（记录核对 ${s.sourceChecked}） · 场景 ${s.scenarios}/1000（已编辑 ${s.editedScenarios}） · 题目 ${s.questions}/5000（编辑完成 ${review.edited}；关联知识待来源核对 ${review.needsKnowledgeVerification}） · 小程序可访问 ${s.appQuestions} · 本库未签收。题目编辑和记录来源核对均不等于真人签收；本统计不判断证据真伪、权利或是否可发布。`; renderCoverage(); renderContrastPilots(); refreshChanges(); }
function coverageLink(type, id) {
    const row = library[type].find(item => item.id === id);
    const button = el('button', `${labels[type]}：${row?.title ?? id}`);
    button.type = 'button';
    button.disabled = !row;
    const sourceLibrary = library;
    button.onclick = () => {
        if (library !== sourceLibrary) return;
        if (!openRow(type, row)) return;
        $('#coverage').open = false;
        $('#itemTitle').scrollIntoView({ block: 'start' });
        $('#itemTitle').focus({ preventScroll: true });
    };
    return button;
}
// The authoring path remains complete-library CLI import, never a CMS editor.
function renderContrastPilots() {
    const root = $('#contrast-pilots-body'), snapshot = library, epoch = changeEpoch;
    root.replaceChildren(el('p', '固定两组、每组两题，非新增题。原知识核对不代表新总结通过；新增总结待核对。修改经完整库JSON与CLI原子导入，不能在此签收。'));
    if (!library.contrastPilots) { root.append(el('p', '尚无试点')); return; }
    function reference(type, id) {
        const row = snapshot[type].find(r => r.id === id), button = el('button', `${labels[type]}：${id} · ${row?.title ?? '未找到'}`);
        button.type = 'button'; button.disabled = !row;
        button.onclick = () => {
            if (library !== snapshot || changeEpoch !== epoch || !row || !openRow(type, row)) return;
            $('#contrast-pilots').open = false;
            $('#itemTitle').scrollIntoView({ block: 'start' });
            $('#itemTitle').focus({ preventScroll: true });
        };
        return button;
    }
    for (const pilot of library.contrastPilots) {
        const section = el('section'), knowledge = library.knowledge.find(k => k.id === pilot.knowledgeId);
        section.append(el('h3', `${pilot.id} · ${pilot.title}`), reference('knowledge', pilot.knowledgeId),
            el('p', `知识核对记录：${knowledge?.verification ?? '缺失'}；不等于新总结核对或真人签收。`));
        pilot.items.forEach((item, index) => {
            const question = library.questions.find(q => q.id === item.questionId);
            section.append(el('h4', `固定第${index + 1}题 · ${item.condition}`), reference('questions', item.questionId),
                el('p', item.action), el('p', `完整原题边界：${question?.boundary ?? '缺失'}`));
        });
        section.append(el('p', pilot.summary), el('p', '这是给定情境下的编辑建议，不保证现实中的反应或学习结果。'));
        root.append(section);
    }
}
function renderCoverage() {
    const coverage = contentCoverage(library), root = $('#coverage-body');
    root.replaceChildren(el('p', '按当前页面已保存的整库草稿统计，未保存编辑不计入。可访问题数指此草稿投影到小程序后的数量，不代表已发布；多题关联同一知识不会增加知识数。待来源核对仅按已有记录字段统计。'));
    const scroll = el('div'), table = el('table'), head = el('thead'), header = el('tr'), body = el('tbody');
    scroll.className = 'coverage-table';
    table.append(el('caption', '各年龄内容数量'));
    for (const title of ['年龄', '知识', '场景', '题目', '可访问题', '待来源核对知识', '关联待核对知识的题目']) {
        const cell = el('th', title); cell.scope = 'col'; header.append(cell);
    }
    head.append(header);
    for (const row of coverage.byAge) {
        const tr = el('tr'), title = el('th', row.label); title.scope = 'row'; tr.append(title);
        for (const key of ['knowledge', 'scenarios', 'questions', 'appQuestions', 'needsVerification', 'questionsNeedingVerification']) tr.append(el('td', row[key]));
        body.append(tr);
    }
    table.append(head, body); scroll.append(table); root.append(scroll);
    root.append(el('p', '以下只统计标为“支持”且来源存在的关系；同一知识重复引用同一来源只计一次，限制与相反证据不计为支持。同来源多题不算独立证据，多来源也不自动代表强证据。本视图不判断证据真伪、教育效果或签收结论。'));
    function group(title) {
        const details = el('details'), list = el('ul');
        details.append(el('summary', title), list); root.append(details); return list;
    }
    const singles = group(`单一支持来源的知识（${coverage.singleSourceKnowledge.length}）`);
    for (const row of coverage.singleSourceKnowledge) {
        const li = el('li');
        li.append(coverageLink('knowledge', row.knowledgeId), coverageLink('sources', row.sourceIds[0]), el('span', `关联 ${row.questionIds.length} 题${row.missingSourceIds.length ? '；另有缺失来源，请检查下方关系缺口' : ''}`));
        singles.append(li);
    }
    if (!coverage.singleSourceKnowledge.length) singles.append(el('li', '暂无单一支持来源的知识；不代表证据充分。'));
    const usage = group(`来源使用集中度（${coverage.sourceRows.length} 份来源）`);
    usage.before(el('p', `占比按“来源—知识”去重支持关系计算，共 ${coverage.supportLinks} 条；关联题数单列，不作为权重或证据份数。来源之间的依赖未合并为独立证据。`));
    for (const row of coverage.sourceRows) {
        const li = el('li');
        li.append(coverageLink('sources', row.sourceId), el('span', `支持 ${row.knowledgeIds.length} 条知识 · 关联 ${row.questionIds.length} 题 · 关系占比 ${(row.share * 100).toFixed(1)}%`));
        usage.append(li);
    }
    if (coverage.supportGaps.length) {
        const gaps = group(`支持关系缺口（${coverage.supportGaps.length} 条知识）`);
        for (const row of coverage.supportGaps) {
            const li = el('li');
            li.append(coverageLink('knowledge', row.knowledgeId), el('span', [!row.sourceIds.length ? '无可定位的支持来源' : '', row.missingSourceIds.length ? `缺失来源：${row.missingSourceIds.join('、')}` : ''].filter(Boolean).join('；')));
            gaps.append(li);
        }
    }
}
function renderList() {
    if (!library) return;
    const q = $('#search').value.trim().toLowerCase(), age = $('#age').value, topic = $('#topic').value.trim(), stage = $('#stage').value;
    const review = new Map(questionReviewQueue(library).map(item => [item.questionId, item]));
    const knowledge = new Map(library.knowledge.map(row => [row.id, row]));
    const topicFor = row => kind === 'questions' ? knowledge.get(row.knowledgeId)?.topic ?? '' : row.topic ?? '';
    const rows = library[kind].filter(r => (!q || JSON.stringify(r).toLowerCase().includes(q)) && (!age || r.age === age) && (!topic || topicFor(r).includes(topic)) && (!stage || (stage === 'knowledge-gap' ? kind === 'questions' && review.get(r.id)?.needsKnowledgeVerification : stage === 'gap' ? gap(r) : !gap(r))));
    const pages = Math.max(1, Math.ceil(rows.length / size));
    page = Math.min(page, pages);
    $('#list').replaceChildren();
    for (const r of rows.slice((page - 1) * size, page * size)) {
        const suffix = kind === 'questions' && review.get(r.id)?.needsKnowledgeVerification ? ' · 关联知识待来源核对' : '';
        const b = el('button', `${r.id} · ${r.title}${suffix}`);
        b.className = r.id === selected ? 'selected' : '';
        const sourceLibrary = library, listKind = kind;
        b.onclick = () => { if (library === sourceLibrary && kind === listKind) openRow(listKind, r); };
        $('#list').append(b);
    }
    $('#count').textContent = `${rows.length} / ${library[kind].length} 条`;
    $('#page').textContent = `${page} / ${pages}`;
    $('#prev').disabled = page === 1;
    $('#next').disabled = page === pages;
}
function link(type, id) { const row = library[type].find(r => r.id === id); if (!row)
    return; const b = el('button', `${labels[type]}：${row.title}`), sourceLibrary = library, epoch = storyEpoch; b.type = 'button'; b.onclick = () => { if (library === sourceLibrary && epoch === storyEpoch) openRow(type, row); }; $('#links').append(b); }
function renderLinks(r) {
    $('#links').replaceChildren();
    if (kind === 'knowledge') {
        for (const s of r.supports ?? [])
            link('sources', s.sourceId);
        for (const q of library.questions.filter(q => q.knowledgeId === r.id))
            link('questions', q.id);
    }
    if (kind === 'scenarios')
        for (const id of r.knowledgeIds ?? [])
            link('knowledge', id);
    if (kind === 'questions') {
        link('knowledge', r.knowledgeId);
        link('scenarios', r.scenarioId);
        const item = questionReviewQueue(library).find(candidate => candidate.questionId === r.id);
        for (const sourceId of item?.sourceIds ?? [])
            link('sources', sourceId);
    }
    if (kind === 'stories') {
        for (const id of r.unitIds) link('knowledge', id);
        for (const id of r.sourceIds) link('sources', id);
    }
    if (kind === 'sources' && r.bookId)
        link('books', r.bookId);
    if (kind === 'books')
        for (const s of library.sources.filter(s => s.bookId === r.id))
            link('sources', s.id);
}
function renderReview(r) {
    const box = $('#review');
    if (kind !== 'questions') {
        box.hidden = true;
        return;
    }
    const item = questionReviewQueue(library).find(candidate => candidate.questionId === r.id);
    if (!item) {
        box.hidden = true;
        return;
    }
    const edited = item.questionReadiness === 'edited' ? '已编辑' : '待编辑';
    const checked = item.knowledgeVerification === 'source-checked';
    box.hidden = false;
    box.className = `review-status${checked ? ' checked' : ''}`;
    box.textContent = `题目编辑进度：${edited}。关联知识来源核对记录：${checked ? '已记录' : item.knowledgeVerification === 'missing' ? '关联知识缺失' : '待核对'}。可从下方打开关联知识和具体来源。编辑或来源核对记录不等于真人签收；此处不判断证据真伪、权利或是否可发布。`;
}
function renderComplex(r) {
    const root = $('#complex');
    root.replaceChildren();
    if (kind === 'knowledge') {
        root.append(el('h3', '逐项依据（每条对应具体主张）'));
        (r.supports ?? []).forEach((s, i) => {
            const box = el('div');
            box.className = 'source';
            box.dataset.support = String(i);
            box.append(field(`support-${i}-sourceId`, '来源', s.sourceId, 'select', library.sources.map(s => [s.id, `${s.id} · ${s.title}`])), field(`support-${i}-relationship`, '与主张的关系', s.relationship, 'select', [['supports', '支持'], ['limits', '限制'], ['contradicts', '相反证据']]), ...['locator', 'summary', 'boundary'].map((k, j) => field(`support-${i}-${k}`, ['具体位置', '支持或限制了哪项主张', '不能推出什么'][j], s[k], 'area')));
            const remove = el('button', '移除此依据');
            remove.type = 'button';
            remove.onclick = () => { readRow(); draftRow.supports.splice(i, 1); setDirty(true); renderComplex(draftRow); };
            box.append(remove);
            root.append(box);
        });
        const add = el('button', '增加一项依据 ＋');
        add.type = 'button';
        add.onclick = () => { readRow(); draftRow.supports.push({ sourceId: library.sources[0]?.id ?? '', relationship: 'supports', locator: '', summary: '', boundary: '' }); setDirty(true); renderComplex(draftRow); };
        root.append(add);
    }
    if (kind === 'questions') {
        root.append(el('h3', '选项与逐项解释'));
        for (const o of r.options) {
            const box = el('div');
            box.className = 'option';
            box.append(field(`option-${o.id}`, '选项 ' + o.id, o.text, 'area'), field(`feedback-${o.id}`, '选择后的解释', o.feedback, 'area'));
            root.append(box);
        }
        root.append(field('answer', '本题答案', r.answer, 'select', r.options.map(o => [o.id, o.id])));
    }
}
function resetStoryEditor() {
    storyEpoch++;
    storyCursor = null;
    storyInputs = [];
    storyIssues = [];
    $('#story-cancel').onclick = null;
}
function renderMode() {
    const story = kind === 'stories';
    $('#topic-filter').hidden = story;
    $('#stage-filter').hidden = story;
    $('#new').hidden = story;
    $('#save').hidden = false;
    $('#save').textContent = story ? '校验并保存本剧情草稿' : '校验并保存当前草稿';
    $('#story-cancel').hidden = !story;
    if (story) { $('#topic').value = ''; $('#stage').value = ''; }
}
function collectStoryText() {
    if (!storyCursor) throw Error('编辑目标已失效，请重新选择');
    const patch = { options: [] };
    for (const { rawValue, field, cardId } of storyInputs) {
        if (cardId === undefined) patch[field] = rawValue();
        else {
            let card = patch.options.find(c => c.id === cardId);
            if (!card) { card = { id: cardId }; patch.options.push(card); }
            card[field] = rawValue();
        }
    }
    draftRow = patchStoryText(draftRow, storyCursor, patch);
    setDirty(JSON.stringify(draftRow) !== JSON.stringify(library.stories.find(s => s.id === selected)));
}
function renderStoryEditor(target) {
    const token = ++storyEpoch;
    const current = () => token === storyEpoch && kind === 'stories' && selected === draftRow?.id;
    const root = $('#complex');
    root.replaceChildren();
    renderLinks(draftRow);
    storyInputs = [];
    $('#editor').onsubmit = e => { e.preventDefault(); if (current()) saveStory(); };
    $('#story-cancel').onclick = () => {
        if (!current()) return;
        collectStoryText();
        if (dirty && !confirm('放弃本剧情所有回合和条件变体的未保存文本？将恢复页面中最后保存的本剧情，其他已保存修改不受影响。')) return;
        draftRow = structuredClone(library.stories.find(s => s.id === selected));
        setDirty(false);
        storyIssues = [];
        renderStoryEditor(storyCursor);
        say('已恢复页面中最后保存的本剧情；尚未导出的其他修改保持。');
    };
    let targets, content;
    try {
        targets = storyTargets(draftRow);
        content = storyContent(draftRow, target ?? targets[0]);
        storyCursor = target ?? targets[0];
    } catch (error) {
        storyCursor = null;
        $('#save').hidden = true;
        $('#story-cancel').hidden = true;
        $('#editor').onsubmit = e => e.preventDefault();
        root.append(el('p', `当前剧情仅供查看：${error.message}。请使用对应版本的整库校验流程，原数据保留。`));
        return;
    }
    $('#save').hidden = false;
    const original = library.stories.find(s => s.id === selected);
    const changed = t => JSON.stringify(storyContent(draftRow, t)) !== JSON.stringify(storyContent(original, t));
    root.append(el('p', `年龄 ${library.ages.find(a => a.id === draftRow.age)?.label ?? draftRow.age} · 目标：${draftRow.goal}`));
    root.append(el('p', `只读约定声明：${draftRow.playPlanValues?.map(planLabel).join('、') ?? '无'}。本次模拟中的同意须由反馈说清，提议不等于已同意。结构有效不等于文案语义一致，修改后仍须人工审核。`));
    const nav = el('div'); nav.className = 'story-navigation';
    const roundBox = field('story-round', '回合', String(storyCursor.roundIndex), 'select', draftRow.rounds.map((r, i) => [String(i), `第 ${i + 1} 轮`]));
    const roundSelect = roundBox.querySelector('select');
    const variants = targets.filter(t => t.roundIndex === storyCursor.roundIndex);
    let variantSelect;
    const refreshMarkers = () => {
        for (const option of roundSelect.children) {
            const i = Number(option.value);
            option.textContent = `第 ${i + 1} 轮${targets.some(t => t.roundIndex === i && changed(t)) ? ' · 未保存' : ''}`;
        }
        if (variantSelect) for (const option of variantSelect.children)
            option.textContent = `${planLabel(option.value)}${variants.some(t => t.when === option.value && changed(t)) ? ' · 未保存' : ''}`;
    };
    function move(next) {
        if (!current()) return;
        try { collectStoryText(); renderStoryEditor(next); }
        catch (error) { say(error.message, true); }
    }
    roundSelect.onchange = () => {
        if (!current()) return;
        const choices = targets.filter(t => t.roundIndex === Number(roundSelect.value));
        const next = choices.find(t => t.when === storyCursor.when) ?? choices[0];
        if (!next) { say('回合已失效，请重新选择', true); return; }
        move(next);
    };
    nav.append(roundBox);
    if (storyCursor.when !== null) {
        const variantBox = field('story-variant', '条件变体', storyCursor.when, 'select', variants.map(t => [t.when, planLabel(t.when)]));
        variantSelect = variantBox.querySelector('select');
        variantSelect.onchange = () => {
            if (!current()) return;
            const next = variants.find(t => t.when === variantSelect.value);
            if (!next) { say('条件已失效，请重新选择', true); return; }
            move(next);
        };
        nav.append(variantBox);
    }
    root.append(nav, el('p', `正在编辑：第 ${storyCursor.roundIndex + 1} 轮 → ${planLabel(storyCursor.when)}`));
    const issueRoot = el('div'); issueRoot.className = 'story-errors'; root.append(issueRoot);
    for (const issue of storyIssues) {
        const button = el('button', `${draftRow.title} → 第 ${issue.roundIndex + 1} 轮 → ${planLabel(issue.when)}${issue.cardId ? ` → 卡牌 ${issue.cardId}` : ''} → ${textLabels[issue.field]}：${issue.message}`);
        button.type = 'button';
        button.onclick = () => {
            if (!current()) return;
            collectStoryText();
            renderStoryEditor({ storyId: issue.storyId, roundIndex: issue.roundIndex, when: issue.when });
            const input = storyInputs.find(item => item.field === issue.field && item.cardId === issue.cardId)?.input;
            input?.focus();
            input?.scrollIntoView({ block: 'center' });
        };
        issueRoot.append(button);
    }
    function addText(parent, fieldName, value, hint, cardId) {
        const box = field(`story-${cardId === undefined ? 'scene' : 'card-' + cardId}-${fieldName}`, textLabels[fieldName], value, 'area');
        const input = box.querySelector('textarea'), count = el('small');
        // Native textareas normalize line endings. Do not rewrite untouched raw text.
        const renderedValue = input.value, rawValue = () => input.value === renderedValue ? value : input.value;
        const limit = fieldName === 'scene' ? 80 : fieldName === 'label' ? (draftRow.playPlanValues ? 12 : 30) : 500;
        const updateCount = () => {
            const scene = storyInputs.find(item => item.field === 'scene' && item.cardId === undefined)?.rawValue() ?? content.scene;
            count.textContent = `原始长度 ${rawValue().length}/${limit}${draftRow.playPlanValues && ['openScene', 'tightScene'].includes(fieldName) ? ` · 场景＋空格＋本字段 ${(scene + ' ' + rawValue()).length}/60` : ''}`;
        };
        if (storyIssues.some(issue => issue.roundIndex === storyCursor.roundIndex && issue.when === storyCursor.when && issue.cardId === cardId && issue.field === fieldName)) {
            box.className = 'story-field-error';
            input.setAttribute('aria-invalid', 'true');
        }
        storyInputs.push({ input, field: fieldName, cardId, updateCount, rawValue });
        input.oninput = () => {
            if (!current()) return;
            try {
                collectStoryText();
                refreshMarkers();
                for (const item of storyInputs) item.updateCount();
            } catch (error) { say(error.message, true); }
        };
        box.append(count, el('small', hint));
        parent.append(box);
        updateCount();
    }
    for (const fieldName of sceneFields) addText(root, fieldName, content[fieldName], fieldName === 'scene' ? '场景原文，不自动截断或去除首尾空白。' : `${storyCursor.roundIndex === 0 ? '第1轮在游戏中不显示附加文案。' : '从第2轮起显示。'}${fieldName === 'openScene' ? '空间≥3' : '空间＜3'}时追加。`);
    for (const card of content.options) {
        const box = el('div'); box.className = 'option';
        box.append(el('h3', `卡牌 ${card.id}`), el('p', cardRuleSummary(card)));
        for (const fieldName of cardFields) addText(box, fieldName, card[fieldName], fieldName === 'label' ? '卡牌上显示的文字。' : fieldName === 'feedback' ? '默认反馈；符合以下条件时被对应反馈替换。' : fieldName === 'lowSpaceFeedback' ? (card.style === 'help' ? 'help 且出牌前空间≤1时替换普通反馈。' : '当前风格不会调用低空间反馈；字段仍原样保留、可编辑。') : (card.style === 'listen' ? 'listen 且出牌前余裕≤2时替换普通反馈。' : '当前风格不会调用低余裕反馈；字段仍原样保留、可编辑。'), card.id);
        root.append(box);
    }
    refreshMarkers();
}
function saveStory() {
    try {
        collectStoryText();
        storyIssues = diagnoseStoryText(draftRow);
        const candidate = structuredClone(library);
        if (candidate.stories.filter(s => s.id === selected).length !== 1) throw Error('编辑目标已失效，请重新选择');
        candidate.stories = candidate.stories.map(s => s.id === selected ? structuredClone(draftRow) : s);
        const errors = validateLibrary(candidate);
        if (errors.length || storyIssues.length) {
            renderStoryEditor(storyCursor);
            say([...storyIssues.map(issue => `${draftRow.title} → 第 ${issue.roundIndex + 1} 轮 → ${planLabel(issue.when)}${issue.cardId ? ` → 卡牌 ${issue.cardId}` : ''} → ${textLabels[issue.field]}：${issue.message}`), ...errors].join('\n'), true);
            return;
        }
        const changed = JSON.stringify(draftRow) !== JSON.stringify(library.stories.find(s => s.id === selected));
        if (changed) { library = candidate; unexported = true; }
        setDirty(false);
        renderStoryEditor(storyCursor);
        renderList();
        changeEpoch++;
        renderSummary();
        say(changed ? '已保存本剧情到页面草稿；请导出整库后再导入仓库。未签收或发布，结构校验不判断文案语义一致性。' : '本剧情文案未变化；此前尚未导出的修改保持。');
    } catch (error) { say(`未保存，原库和输入保留：${error.message}`, true); }
}

function openRow(type, r, isNew = false) {
    if (dirty && !confirm('当前编辑未保存，放弃后切换？'))
        return;
    if (type !== kind) {
        for (const id of ['age', 'topic', 'search', 'stage'])
            $('#' + id).value = '';
        page = 1;
    }
    resetStoryEditor();
    kind = type;
    renderMode();
    $('#editor').onsubmit = saveRow;
    $('#kind').value = kind;
    selected = isNew ? '' : r.id;
    draftRow = structuredClone(r);
    setDirty(false);
    $('#editor').hidden = false;
    $('#empty').hidden = true;
    $('#itemTitle').textContent = isNew ? `新增${labels[kind]}` : r.title;
    $('#meta').textContent = `稳定ID ${r.id} · 内容库修订 ${library.revision}${r.runtimeId ? ` · 兼容标识 ${r.runtimeId}` : ''}`;
    $('#fields').replaceChildren();
    for (const [name, label, type] of fields[kind] ?? []) {
        const box = field(name, label, r[name], type);
        if (kind === 'questions' && name === 'knowledgeId' && !isNew) {
            box.querySelector('select').disabled = true;
            box.append(el('small', '已有题目的知识映射保持稳定；需要不同知识时请新增题目。'));
        }
        $('#fields').append(box);
    }
    renderReview(r);
    if (kind === 'stories') renderStoryEditor();
    else { renderLinks(r); renderComplex(r); }
    renderList();
    return true;
}
function readRow() {
    const form = new FormData($('#editor'));
    for (const [name, , type] of fields[kind] ?? []) {
        if (kind === 'questions' && name === 'knowledgeId' && selected) continue;
        const val = String(form.get(name) ?? '').trim();
        draftRow[name] = type === 'lines' ? val.split('\n').map(s => s.trim()).filter(Boolean) : val;
    }
    if (kind === 'knowledge')
        draftRow.supports = [...document.querySelectorAll('[data-support]')].map(box => { const i = box.dataset.support; return Object.fromEntries(['sourceId', 'relationship', 'locator', 'summary', 'boundary'].map(k => [k, String(form.get(`support-${i}-${k}`) ?? '').trim()])); });
    if (kind === 'questions') {
        draftRow.answer = String(form.get('answer'));
        draftRow.options = draftRow.options.map(o => ({ ...o, text: String(form.get(`option-${o.id}`) ?? '').trim(), feedback: String(form.get(`feedback-${o.id}`) ?? '').trim() }));
    }
    return draftRow;
}
$('#editor').oninput = () => { if (kind !== 'stories') setDirty(true); };
function saveRow(e) {
    e.preventDefault();
    if (kind === 'stories') return;
    readRow();
    const candidate = structuredClone(library);
    let row = structuredClone(draftRow);
    const previous = library[kind].find(r => r.id === selected);
    if (['knowledge', 'scenarios', 'questions'].includes(kind))
        row = versionedRow(row, previous);
    candidate[kind] = selected ? candidate[kind].map(r => r.id === selected ? row : r) : [...candidate[kind], row];
    const affectedChecks = resetChangedSourceChecks(candidate, library);
    const errors = validateLibrary(candidate);
    if (errors.length) {
        say(errors.slice(0, 30).join('\n'), true);
        return;
    }
    library = candidate;
    setDirty(false);
    unexported = true;
    openRow(kind, library[kind].find(r => r.id === row.id));
    changeEpoch++;
    renderSummary();
    say('已保存到页面草稿；请导出整库后再导入仓库。未签收或发布。' +
        (affectedChecks.size ? ` ${affectedChecks.size}条关联知识已转为待来源核对；重新核对后再填写核对者、日期并标记。` : ''));
}
$('#editor').onsubmit = saveRow;
$('#new').onclick = () => {
    if (kind === 'stories') { say('剧情文案仅支持编辑已有故事。', true); return; }
    if (!library) { say('内容库尚未载入，可稍后再试或导入整库。', true); return; }
    const id = `${kind.slice(0, 3)}-${crypto.randomUUID().slice(0, 8)}`, age = $('#age').value || 'preschool';
    const row = { id, title: '', version: 1, age, topic: '', note: '' };
    if (kind === 'books')
        Object.assign(row, { authors: [], status: 'candidate', claimEligible: false, access: 'metadata-only', notes: '', checkedAt: new Date().toISOString().slice(0, 10) });
    if (kind === 'knowledge')
        Object.assign(row, { verification: 'needs-review', supports: [{ sourceId: library.sources[0]?.id ?? '', relationship: 'supports', locator: '', summary: '', boundary: '' }] });
    if (kind === 'scenarios')
        Object.assign(row, { roles: ['caregiver'], knowledgeIds: [], readiness: 'edited' });
    if (kind === 'questions')
        Object.assign(row, { runtimeId: id, knowledgeId: library.knowledge.find(k => k.age === age)?.id ?? '', scenarioId: library.scenarios.find(s => s.age === age)?.id ?? '', options: ['a', 'b', 'c'].map(id => ({ id, text: '', feedback: '' })), answer: 'a', readiness: 'edited' });
    openRow(kind, row, true);
};
$('#kind').onchange = () => { if (dirty && !confirm('当前编辑未保存，放弃后切换？')) {
    $('#kind').value = kind;
    return;
} resetStoryEditor(); draftRow = null; kind = $('#kind').value; renderMode(); selected = ''; setDirty(false); $('#editor').hidden = true; $('#empty').hidden = false; $('#age').value = ''; $('#topic').value = ''; $('#search').value = ''; $('#stage').value = ''; page = 1; renderList(); };
for (const name of ['age', 'topic', 'search', 'stage'])
    $('#' + name).oninput = () => { page = 1; renderList(); };
$('#prev').onclick = () => { page--; renderList(); };
$('#next').onclick = () => { page++; renderList(); };
$('#export').onclick = () => {
    if (!library) { say('内容库尚未载入，可稍后再试或导入整库。', true); return; }
    if (dirty) {
        say('请先保存当前编辑。', true);
        return;
    }
    const errors = validateLibrary(library);
    if (errors.length) {
        say(errors.join('\n'), true);
        return;
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(library, null, 2) + '\n'], { type: 'application/json' })), a = el('a');
    a.href = url;
    a.download = `family-library-r${library.revision}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    unexported = false;
    say('已导出整库。运行 npm run family:import -- 文件路径，完成校验后一次导入；再检查修改和独立评审。');
};
function replaceLibrary(candidate, fromImport) {
    if (!comparisonBase) {
        comparisonBase = structuredClone(candidate);
        comparisonBaseOrigin = fromImport ? '首次导入文件为起点，未与仓库比较' : '启动读取的本机库';
    } else if (fromImport) comparisonReplaced = true;
    changeEpoch++;
    resetStoryEditor();
    draftRow = null;
    renderMode();
    library = candidate;
    selected = '';
    setDirty(false);
    unexported = fromImport;
    page = 1;
    $('#editor').hidden = true;
    $('#empty').hidden = false;
    for (const id of ['topic', 'search', 'stage']) $('#' + id).value = '';
    const allAges = el('option', '全部年龄'); allAges.value = '';
    $('#age').replaceChildren(allAges);
    for (const a of library.ages) {
        const option = el('option', a.label); option.value = a.id;
        $('#age').append(option);
    }
    $('#age').value = '';
    renderList();
    renderSummary();
}
$('#import').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const run = ++importRun;
    try {
        if (f.size > 32 * 1024 * 1024) throw Error('整库超过32MiB编辑上限');
        const contents = await f.text();
        if (run !== importRun) return;
        const candidate = JSON.parse(contents);
        const errors = validateLibrary(candidate);
        if (errors.length) throw Error(errors.slice(0, 30).join('\n'));
        if (!confirm('替换当前页面草稿？尚未导出的修改会丢失。')) return;
        imported = true;
        replaceLibrary(candidate, true);
        say('整库已载入页面，尚未写入仓库。');
    } catch (error) {
        if (run === importRun) say(`导入失败，原草稿保留：${error.message}`, true);
    } finally {
        if (run === importRun) e.target.value = '';
    }
};
window.addEventListener('beforeunload', e => { if (dirty || unexported) {
    e.preventDefault();
    e.returnValue = '';
} });
async function initialize() {
    try {
        const response = await fetch('/library.json');
        if (!response.ok) throw Error('读取失败');
        const candidate = await response.json();
        // A successful file import owns the page, even if startup finishes later.
        if (imported) return;
        const errors = validateLibrary(candidate);
        if (errors.length) throw Error(errors.join('\n'));
        replaceLibrary(candidate, false);
        say(`载入内容库修订 ${library.revision}；候选书目不代表已读，来源核对不等于真人签收。`);
    } catch (error) {
        if (!imported) say(`加载失败：${error.message}`, true);
    }
}
const ready = initialize();
