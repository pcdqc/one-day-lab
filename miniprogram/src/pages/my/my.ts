import { analyticsAvailable, analyticsEnabled, setAnalyticsEnabled } from "../../lib/analytics.ts";
import { clearLocalData, getActions, type SavedAction } from "../../lib/storage.ts";

Page({
  data: { actions: [] as Array<SavedAction & { dateText: string }>, analyticsAvailable, analyticsEnabled: false },
  onShow() { this.setData({ actions: getActions().map((action) => ({ ...action, dateText: new Date(action.savedAt).toLocaleDateString("zh-CN") })),
    analyticsEnabled: analyticsEnabled() }); },
  toggleAnalytics() {
    const enabled = !this.data.analyticsEnabled;
    setAnalyticsEnabled(enabled);
    this.setData({ analyticsEnabled: enabled });
  },
  clear() {
    wx.showModal({ title: "清除本机记录？", content: "主题兴趣、体验进度、行动卡、复盘评价及匿名统计授权都会从这台设备移除，无法恢复。", confirmText: "清除", confirmColor: "#b64237",
      success: (result) => { if (result.confirm) { clearLocalData(); this.setData({ actions: [], analyticsEnabled: false }); wx.showToast({ title: "已清除", icon: "success" }); } }
    });
  }
});
