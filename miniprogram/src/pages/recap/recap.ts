import { debrief } from "../../../../packages/engine/src/index.ts";
import { track } from "../../lib/analytics.ts";
import { getScenario } from "../../lib/content.ts";
import { loadRun, saveAction } from "../../lib/storage.ts";

const METRIC_NAMES: Record<string, string> = { time: "时间", energy: "精力", cash: "资源", knowledge: "认知", optionality: "选择空间", creation: "创造" };
const STAGE_NAMES: Record<string, string> = { morning: "早晨", noon: "中午", evening: "傍晚", night: "夜晚" };

Page({
  data: {
    id: "", title: "", strongest: "", tradeoff: "", action: "", disclaimer: "", saved: false,
    decisions: [] as Array<{ stage: string; choice: string; explanation: string; sources: Array<{ title: string; url: string }> }>
  },
  onLoad(query: Record<string, string | undefined>) {
    const scenario = getScenario(query.id ?? "");
    if (!scenario) { wx.switchTab({ url: "/pages/index/index" }); return; }
    const run = loadRun(scenario.id, scenario.version);
    if (!run || run.currentNodeId !== null) { wx.redirectTo({ url: `/pages/intro/intro?id=${scenario.id}` }); return; }
    try {
      const result = debrief(scenario, run);
      this.setData({
        id: scenario.id, title: scenario.title, action: result.action, disclaimer: scenario.disclaimer,
        strongest: `${METRIC_NAMES[result.strongest.metric]} ${result.strongest.delta >= 0 ? "+" : ""}${result.strongest.delta}`,
        tradeoff: `${METRIC_NAMES[result.tradeoff.metric]} ${result.tradeoff.delta >= 0 ? "+" : ""}${result.tradeoff.delta}`,
        decisions: result.decisions.map((item) => ({ stage: STAGE_NAMES[item.stage], choice: item.choice, explanation: item.explanation,
          sources: item.sourceIds.map((id) => scenario.sources.find((source) => source.id === id))
            .filter((source) => source !== undefined).map((source) => ({ title: source.title, url: source.url })) }))
      });
    } catch { wx.showToast({ title: "复盘不可用，请重新体验", icon: "none" }); }
  },
  save() {
    const scenario = getScenario(this.data.id);
    if (!scenario) return;
    saveAction({ scenarioId: scenario.id, scenarioTitle: scenario.title, text: scenario.actionPrompt, savedAt: Date.now() });
    track("action_saved", scenario.id, scenario.version);
    this.setData({ saved: true });
    wx.showToast({ title: "已保存到我的行动", icon: "success" });
  },
  openSource(event: WechatMiniprogram.TouchEvent) {
    const url = event.currentTarget.dataset.url as string;
    wx.setClipboardData({ data: url, success: () => wx.showToast({ title: "来源链接已复制", icon: "none" }) });
  },
  restart() { wx.redirectTo({ url: `/pages/intro/intro?id=${this.data.id}` }); },
  onShareAppMessage() { return { title: `我体验了${this.data.title}，你会怎么选？`, path: `/pages/intro/intro?id=${this.data.id}` }; }
});
