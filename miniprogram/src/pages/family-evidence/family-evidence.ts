import { catalog, readStateChecked, familyClearEpoch, needAdult, sourceCards, goHome } from "../../lib/family.ts";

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
  _visible: false, _epoch: -1, _session: 0,
  data: {
    accessReady: false, storageUnavailable: false, token: 0,
    large: false,
    title: "答案与依据",
    story: false,
    units: [] as NonNullable<ReturnType<typeof explain>>[],
  },
  onLoad(q: Record<string, string | undefined> = {}) {
    const story = catalog.stories.find(s => s.id === q.story);
    const ids = story ? story.unitIds : q.unit ? [q.unit] : [];
    const units = ids.map(explain).filter((u): u is NonNullable<typeof u> => u !== null);
    this.setData({ title: story ? story.title + " · 方法依据" : "答案与依据", story: !!story, units, accessReady: false, token: ++this._session });
  },
  onShow() {
    this._visible = true; this._epoch = familyClearEpoch();
    this.setData({ accessReady: false, token: ++this._session });
    this.refreshAccess();
  },
  onHide() { this._visible = false; this.setData({ accessReady: false, token: ++this._session }); },
  onUnload() { this.onHide(); },
  refreshAccess() {
    if (!this._visible || this._epoch !== familyClearEpoch()) return false;
    const result = readStateChecked();
    if (!result.ok) {
      if (!this.data.storageUnavailable) ++this._session;
      this.setData({ accessReady: false, storageUnavailable: true, token: this._session });
      return false;
    }
    if (!needAdult(result)) {
      this.setData({ accessReady: false, storageUnavailable: false, token: ++this._session });
      return false;
    }
    if (this.data.storageUnavailable) ++this._session;
    this.setData({ accessReady: true, storageUnavailable: false, large: result.state.large, token: this._session });
    return true;
  },
  current(e: WechatMiniprogram.BaseEvent) {
    return this._visible && this._epoch === familyClearEpoch()
      && String(e.currentTarget.dataset.token) === String(this._session);
  },
  retryRead(e: WechatMiniprogram.BaseEvent) { if (this.current(e)) this.refreshAccess(); },
  permitted(e: WechatMiniprogram.BaseEvent) {
    return this.current(e) && this.data.accessReady && this.refreshAccess() && this.current(e);
  },
  toggleSource(e: WechatMiniprogram.BaseEvent) {
    if (!this.permitted(e)) return;
    const { unit, source } = e.currentTarget.dataset;
    this.setData({ units: this.data.units.map(u => u.id !== unit ? u : {
      ...u, sources: u.sources.map(s => s.id !== source ? s : { ...s, expanded: !s.expanded }),
    }) });
  },
  toggleAnswer(e: WechatMiniprogram.BaseEvent) {
    if (!this.permitted(e)) return;
    const { unit } = e.currentTarget.dataset;
    this.setData({ units: this.data.units.map(u => u.id === unit ? { ...u, answerExpanded: !u.answerExpanded } : u) });
  },
  back() {
    wx.navigateBack({ fail: goHome });
  },
});
