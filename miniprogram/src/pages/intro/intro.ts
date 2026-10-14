import { getScenario } from "../../lib/content.ts";
import { loadRun, saveRun } from "../../lib/storage.ts";
import { startRun } from "../../../../packages/engine/src/index.ts";
import { track } from "../../lib/analytics.ts";
import type { Scenario } from "../../../../packages/engine/src/index.ts";

Page({
  data: { id: "", title: "", premise: "", disclaimer: "", sources: [] as Scenario["sources"], hasProgress: false, hasCompleted: false,
    time: "standard" as "short" | "standard", budget: "standard" as "tight" | "standard" },
  onLoad(query: Record<string, string | undefined>) {
    const scenario = getScenario(query.id ?? "");
    if (!scenario) { wx.showToast({ title: "情境暂不可用", icon: "none" }); wx.switchTab({ url: "/pages/index/index" }); return; }
    const run = loadRun(scenario.id, scenario.version);
    this.setData({ id: scenario.id, title: scenario.title, premise: scenario.premise,
      disclaimer: scenario.disclaimer, sources: scenario.sources,
      hasProgress: Boolean(run && run.currentNodeId !== null), hasCompleted: Boolean(run && run.currentNodeId === null) });
  },
  start() {
    const scenario = getScenario(this.data.id);
    if (!scenario) return;
    saveRun(startRun(scenario, Date.now(), { time: this.data.time, budget: this.data.budget }));
    track("scenario_start", scenario.id, scenario.version);
    wx.redirectTo({ url: `/pages/play/play?id=${scenario.id}` });
  },
  setTime(event: WechatMiniprogram.TouchEvent) { this.setData({ time: event.currentTarget.dataset.value as "short" | "standard" }); },
  setBudget(event: WechatMiniprogram.TouchEvent) { this.setData({ budget: event.currentTarget.dataset.value as "tight" | "standard" }); },
  resume() { wx.redirectTo({ url: `/pages/play/play?id=${this.data.id}` }); },
  viewRecap() { wx.redirectTo({ url: `/pages/recap/recap?id=${this.data.id}` }); },
  openSource(event: WechatMiniprogram.TouchEvent) {
    const url = event.currentTarget.dataset.url as string;
    wx.setClipboardData({ data: url, success: () => wx.showToast({ title: "来源链接已复制", icon: "none" }) });
  },
  onShareAppMessage() { return { title: `体验${this.data.title}`, path: `/pages/intro/intro?id=${this.data.id}` }; }
});
