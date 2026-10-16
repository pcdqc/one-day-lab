import { catalog, readState, needAdult, sourceCards, goHome } from "../../lib/family.ts";

function explain(id: string) {
  const unit = catalog.units.find(u => u.id === id);
  if (!unit) return null;
  const answer = unit.options.find(o => o.id === unit.answer);
  return { ...unit, answerText: answer?.text ?? "", answerReason: answer?.feedback ?? "", sources: sourceCards(unit.sourceIds) };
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
  back() {
    wx.navigateBack({ fail: goHome });
  },
});
