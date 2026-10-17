// Text-only editing helpers. Full-library validation remains the save gate.
export const sceneFields = ['scene', 'openScene', 'tightScene'];
export const cardFields = ['label', 'feedback', 'lowSpaceFeedback', 'lowTimeFeedback'];
export const textLabels = { scene: '场景', openScene: '空间充足附加文案', tightScene: '空间不足附加文案', label: '卡牌文字', feedback: '普通反馈', lowSpaceFeedback: '低空间反馈', lowTimeFeedback: '低余裕反馈' };
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
function keys(value, allowed) {
    if (!object(value) || Object.keys(value).some(key => !allowed.includes(key))) throw Error('无法编辑未知剧情结构或字段');
}
export function planLabel(when) { return when === null ? '无约定条件' : when === 'shared' ? '共同运料（shared）' : when === 'turns' ? '轮流使用（turns）' : '未知条件'; }
export function storyTargets(story) {
    keys(story, ['id', 'title', 'age', 'goal', 'unitIds', 'sourceIds', 'playPlanValues', 'rounds']);
    if (typeof story.id !== 'string' || !Array.isArray(story.rounds) || story.rounds.length !== 4) throw Error('无法定位剧情回合');
    const declared = Object.hasOwn(story, 'playPlanValues');
    if (declared && (!Array.isArray(story.playPlanValues) || story.playPlanValues.length !== 2 || new Set(story.playPlanValues).size !== 2 || story.playPlanValues.some(v => !['shared', 'turns'].includes(v)))) throw Error('未知约定声明');
    return story.rounds.flatMap((round, roundIndex) => {
        if (!object(round)) throw Error('无法定位剧情回合');
        const conditional = Object.hasOwn(round, 'variants');
        if (conditional) {
            keys(round, ['variants']);
            if (!declared || !Array.isArray(round.variants) || round.variants.length !== 2 || new Set(round.variants.map(v => v?.when)).size !== 2) throw Error('无法唯一定位条件变体');
        }
        return (conditional ? round.variants : [round]).map(content => {
            keys(content, [...sceneFields, 'options', ...(conditional ? ['when'] : [])]);
            if (conditional && !story.playPlanValues.includes(content.when)) throw Error('未知条件变体');
            if (!Array.isArray(content.options) || content.options.length !== 3 || new Set(content.options.map(c => c?.id)).size !== 3) throw Error('无法唯一定位卡牌');
            for (const card of content.options) {
                keys(card, ['id', 'style', 'cost', 'space', 'progress', 'setPlayPlan', ...cardFields]);
                if (typeof card.id !== 'string') throw Error('无法定位卡牌');
            }
            return { storyId: story.id, roundIndex, when: conditional ? content.when : null };
        });
    });
}
export function storyContent(story, target) {
    keys(target, ['storyId', 'roundIndex', 'when']);
    if (!storyTargets(story).some(t => t.storyId === target.storyId && t.roundIndex === target.roundIndex && t.when === target.when)) throw Error('编辑目标已失效，请重新选择');
    const round = story.rounds[target.roundIndex];
    return target.when === null ? round : round.variants.find(v => v.when === target.when);
}
export function patchStoryText(story, target, patch) {
    storyContent(story, target);
    keys(patch, [...sceneFields, 'options']);
    const next = structuredClone(story), content = storyContent(next, target);
    function assign(to, from, allowed) {
        for (const key of allowed) if (Object.hasOwn(from, key)) {
            if (typeof from[key] !== 'string') throw Error('剧情文案必须是字符串');
            to[key] = from[key]; // Preserve raw strings, including whitespace and temporarily invalid text.
        }
    }
    assign(content, patch, sceneFields);
    if (Object.hasOwn(patch, 'options')) {
        if (!Array.isArray(patch.options) || new Set(patch.options.map(c => c?.id)).size !== patch.options.length) throw Error('卡牌补丁无效');
        for (const edit of patch.options) {
            keys(edit, ['id', ...cardFields]);
            const card = content.options.find(c => c.id === edit.id);
            if (!card) throw Error('卡牌目标已失效');
            assign(card, edit, cardFields);
        }
    }
    return next;
}
export function diagnoseStoryText(story) {
    const issues = [], declared = Object.hasOwn(story, 'playPlanValues');
    for (const target of storyTargets(story)) {
        const content = storyContent(story, target);
        function check(value, field, limit, cardId) {
            const issue = message => issues.push({ ...target, ...(cardId === undefined ? {} : { cardId }), field, message });
            if (typeof value !== 'string' || !value.trim()) issue('不能为空');
            else if (value.length > limit) issue(`原始文本长度 ${value.length}，上限 ${limit}`);
        }
        for (const field of sceneFields) check(content[field], field, field === 'scene' ? 80 : 500);
        if (declared) for (const field of ['openScene', 'tightScene']) {
            if (typeof content.scene === 'string' && typeof content[field] === 'string' && (content.scene + ' ' + content[field]).length > 60)
                issues.push({ ...target, field, message: `场景＋空格＋附加文案长度 ${(content.scene + ' ' + content[field]).length}，上限 60` });
        }
        for (const card of content.options) for (const field of cardFields) check(card[field], field, field === 'label' ? (declared ? 12 : 30) : 500, card.id);
    }
    return issues;
}
export function cardRuleSummary(card) {
    return `风格 ${card.style} · ID ${card.id} · 耗时 ${card.cost} · 空间 ${card.space} · 推进 ${card.progress}；本牌执行后约定：${Object.hasOwn(card, 'setPlayPlan') ? planLabel(card.setPlayPlan) : '不改约定'}`;
}
