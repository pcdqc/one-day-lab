import { catalog, readState, needAdult, sourceCards, goHome } from "../../lib/family.ts";

function explain(id: string) {
  const unit = catalog.units.find(u => u.id === id);
  if (!unit) return null;
  const answer = unit.options.find(o => o.id === unit.answer);
  const cards = sourceCards(unit.sourceIds);
  const sources = (unit.supports ?? []).flatMap(support => {
    const source = cards.find(s => s.id === support.sourceId);
    if (!source) return [];
    return [{ ...source, expanded: false, claimLocator: support.locator, claimSummary: support.summary, claimBoundary: support.boundary,
      relationshipLabel: ({ supports: "支持这项主张", limits: "限制适用范围", contradicts: "相反证据" } as Record<string,string>)[support.relationship] ?? "相关资料" }];
  });
  return { ...unit, answerExpanded: false, answerText: answer?.text ?? "", answerReason: answer?.feedback ?? "", sources };
}

Page({
  data: {
    large: false,
    title: "答案与依据",
    story: false,
    units: [] as NonNullable<ReturnType<typeof explain>>[],
  },
  onLoad(q: Record<string, string | undefined> = {}) {
    const story = catalog.stories.find(s => s.id === q.story);
    const ids = story ? story.unitIds : q.unit ? [q.unit] : [];
    const units = ids.map(explain).filter((u): u is NonNullable<typeof u> => u !== null);
    this.setData({ title: story ? story.title + " · 方法依据" : "答案与依据", story: !!story, units });
  },
  onShow() {
    if (!needAdult()) return;
    this.setData({ large: readState().large });
  },
  toggleSource(e: WechatMiniprogram.BaseEvent) {
    const { unit, source } = e.currentTarget.dataset;
    this.setData({ units: this.data.units.map(u => u.id !== unit ? u : {
      ...u, sources: u.sources.map(s => s.id !== source ? s : { ...s, expanded: !s.expanded }),
    }) });
  },
  toggleAnswer(e: WechatMiniprogram.BaseEvent) {
    const { unit } = e.currentTarget.dataset;
    this.setData({ units: this.data.units.map(u => u.id === unit ? { ...u, answerExpanded: !u.answerExpanded } : u) });
  },
  back() {
    wx.navigateBack({ fail: goHome });
  },
});
