import { analyticsAvailable, analyticsEnabled, setAnalyticsEnabled } from "../../lib/analytics.ts";
import { clearLocalData, getActions, loadCheckIns, loadPracticePlan, type SavedAction } from "../../lib/storage.ts";
import { lesson } from "../../lib/lesson.ts";
import { localDay, practiceSummary, type PracticePlan } from "../../../../packages/learning/src/index.ts";

Page({
  data: { actions: [] as Array<SavedAction & { dateText: string }>, analyticsAvailable, analyticsEnabled: false,
    lesson, plan: null as PracticePlan | null, practiceText: "" },
  onShow() { this.setData({ actions: getActions().map((action) => ({ ...action, dateText: new Date(action.savedAt).toLocaleDateString("zh-CN") })),
    analyticsEnabled: analyticsEnabled(), plan: loadPracticePlan(lesson.id, lesson.version) ?? null,
    practiceText: (() => { const plan = loadPracticePlan(lesson.id, lesson.version); if (!plan) return "";
      const summary = practiceSummary(plan, loadCheckIns(), localDay(new Date()));
      return `已遇到 ${summary.opportunities} 次机会 · 尝试 ${summary.did} 次${summary.complete ? " · 本周可复盘" : ""}`; })() }); },
  openExperiment() { wx.navigateTo({ url: "/pages/experiment/experiment" }); },
  copySource(event: WechatMiniprogram.TouchEvent) {
    const url = event.currentTarget.dataset.url as string;
    if (lesson.sources.some((source) => source.url === url)) wx.setClipboardData({ data: url });
  },
  toggleAnalytics() {
    const enabled = !this.data.analyticsEnabled;
    setAnalyticsEnabled(enabled);
    this.setData({ analyticsEnabled: enabled });
  },
  clear() {
    wx.showModal({ title: "清除本机记录？", content: "主题兴趣、体验进度、一周计划与尝试记录、行动卡、复盘评价及匿名统计授权都会从这台设备移除，无法恢复。", confirmText: "清除", confirmColor: "#b64237",
      success: (result) => { if (result.confirm) { clearLocalData(); this.setData({ actions: [], plan: null, practiceText: "", analyticsEnabled: false }); wx.showToast({ title: "已清除", icon: "success" }); } }
    });
  }
});
