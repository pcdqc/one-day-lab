// document is supplied by the caller; this module never reads or writes the editor.
export function createChangesView(document, { panel, summary, notice, body }) {
  const names = { books: '书目', sources: '来源', knowledge: '知识', scenarios: '场景', questions: '题目', stories: '剧情', coop: '合作任务', units: '应用题目' };
  const kinds = { added: '新增', removed: '删除', modified: '修改' };
  const node = (tag, text) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = String(text); return n; };
  const value = v => typeof v === 'string' ? v : JSON.stringify(v, null, 2);
  let current = null, openRow = null, rendered = false, generation = 0;
  function lazy(parent, title, build) {
    const details = node('details'); details.append(node('summary', title));
    let done = false;
    const epoch = generation;
    details.ontoggle = () => { if (epoch === generation && details.open && !done) { done = true; build(details); } };
    parent.append(details);
  }
  function text(parent, label, v) {
    parent.append(node('h4', label), node('pre', value(v)));
  }
  function link(parent, type, id) {
    if (!names[type] || type === 'coop') return;
    const callback = openRow;
    const button = node('button', `查看当前${names[type]}：${id}`);
    button.type = 'button'; button.onclick = () => callback?.(type, id);
    parent.append(button);
  }
  function fields(parent, changes) {
    for (const f of changes) lazy(parent, f.field, section => {
      text(section, '之前', f.beforePresent ? f.before : '（字段不存在）');
      text(section, '当前', f.afterPresent ? f.after : '（字段不存在）');
    });
  }
  function collection(parent, type, change, projected = false) {
    lazy(parent, `${names[type]}：${change.rows.length} 条变化${change.order ? '，顺序有变化' : ''}`, section => {
      for (const row of change.rows) lazy(section, `${kinds[row.kind]} · ${row.id}`, detail => {
        if (row.kind !== 'removed') link(detail, type === 'units' ? 'questions' : type, row.questionId ?? row.id);
        if (projected) detail.append(node('p', '这是当前内存草稿的应用投影；不代表已导入或发布。'));
        fields(detail, row.fields);
      });
      if (change.order) text(section, '集合顺序（前后）', change.order);
      if (!change.rows.length && !change.order) section.append(node('p', '此集合无变化。'));
    });
  }
  function render() {
    if (!panel.open || rendered || !current) return;
    rendered = true;
    const report = current;
    body.append(node('p', report.notice));
    lazy(body, `整库字段：${report.rootChanges.length} 项变化`, section => fields(section, report.rootChanges));
    for (const [type, change] of Object.entries(report.collections)) collection(body, type, change);
    lazy(body, `应用投影：${report.projection.changed ? '有变化' : '无变化'}`, section => {
      section.append(node('p', '按当前内存库实际投影比较；CLI导入后的版本由导入器决定。'));
      fields(section, report.projection.metadataChanges);
      for (const [type, change] of Object.entries(report.projection.collections)) collection(section, type, change, true);
    });
    lazy(body, `按已记录关联可能需要查看：${report.impact.sourceChanges.length} 份来源变化`, section => {
      section.append(node('p', '日期变化也列关联；不代表记录失效或证据独立。两侧依赖分别计算，未记录依赖不代表不存在。之前的关联仅供历史查阅。'));
      for (const source of report.impact.sourceChanges) lazy(section, `${kinds[source.kind]} · ${source.id}`, detail => {
        text(detail, '变化字段', source.fields);
        text(detail, '之前的关联（只读历史）', source.before);
        text(detail, '当前的关联', source.after);
        for (const [key, type] of [['sourceIds', 'sources'], ['knowledgeIds', 'knowledge'], ['questionIds', 'questions'], ['storyIds', 'stories']])
          for (const id of source.after[key]) link(detail, type, id);
      });
    });
    lazy(body, `相对基线重置推算与当前核对状态`, section => {
      section.append(node('p', `当前待来源核对知识总数：${report.impact.currentNeedsReviewCount}。下列推算不改当前记录；期间可能已另行复核，记录真实性仍须人工核实，不等于发布签收。`));
      text(section, '按现有导入规则相对基线会重置的旧知识', report.impact.resetRelativeToBase);
      for (const state of report.impact.knowledgeStates) lazy(section, `${state.id} · ${state.status === 'added' ? '新增' : state.status === 'removed' ? '已删除' : '存续'}`, detail => {
        text(detail, '当前记录（删除项无当前记录）', state);
        if (state.status !== 'removed') link(detail, 'knowledge', state.id);
      });
    });
    lazy(body, `题目边界与来源上下文：${report.questionContexts.length} 题`, section => {
      section.append(node('p', '知识边界、题目边界与实际应用边界分别展示，不判断语义包含关系，不自动同步边界。'));
      for (const context of report.questionContexts) lazy(section, context.id, detail => {
        for (const side of ['before', 'after']) {
          const c = context[side];
          lazy(detail, side === 'before' ? '之前（只读历史）' : '当前', part => {
            if (!c) { part.append(node('p', '此侧不存在该题目。')); return; }
            const labels = { questionId: '题目ID', runtimeId: '运行ID', title: '标题', knowledgeId: '知识ID', knowledgeBoundary: '知识边界', scenarioId: '场景ID', scenarioConstraints: '场景限制', questionBoundary: '题目边界', unitBoundary: '实际应用边界', supports: '主张与来源关系及针对主张的边界', sources: '来源资料、已读范围与来源全局边界' };
            for (const [key, v] of Object.entries(c)) text(part, labels[key] ?? key, v);
            if (side === 'after') { link(part, 'questions', c.questionId); link(part, 'knowledge', c.knowledgeId); link(part, 'scenarios', c.scenarioId); }
          });
        }
      });
    });
  }
  panel.ontoggle = render;
  return {
    dirty(dirty) { notice.textContent = dirty ? '有未保存输入：变化清单仍只比较已保存的页面草稿。' : '未保存表单不计入；未写仓库；不是签收。关闭页面后本次比较基线不会恢复。'; },
    update(report, error, meta, navigate) {
      generation++; current = report; openRow = navigate; rendered = false; body.replaceChildren();
      summary.textContent = `${meta.origin} · 基线 r${meta.before.revision} / ${meta.before.contentVersion} → 当前 r${meta.after.revision} / ${meta.after.contentVersion} · 保存代次 ${meta.epoch} · ${meta.replaced ? '当前为整库替换后的快照；' : ''}${error ? '无法比较' : report.sameSnapshot ? '快照无变化' : '快照有变化'}`;
      if (error) {
        // Only fixed, non-content error categories cross this boundary.
        const capacity = error.code === 'COMPARE_LIMIT';
        body.append(node('p', capacity ? '无法比较：超出比较容量。当前草稿和编辑状态保留，可继续编辑或导出。若本批变化跨度过大，可在CLI选择更近的完整有效基线；若单份库本身超限，本版本暂不支持，请使用整库审核包与人工逐项核对。' : '无法比较：快照或比较处理失败。当前草稿和编辑状态保留，可继续编辑、校验和导出。'));
        if (capacity) body.append(node('p', `限制项：${error.limit}；上限：${error.maximum}`));
      } else render();
    },
  };
}
