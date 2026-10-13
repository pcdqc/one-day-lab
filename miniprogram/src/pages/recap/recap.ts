import { compareEnding, debrief } from "../../../../packages/engine/src/index.ts";
import { track } from "../../lib/analytics.ts";
import { getScenario } from "../../lib/content.ts";
import { getActions, loadFeedback, loadRun, saveAction, saveFeedback, type FeedbackRating } from "../../lib/storage.ts";

const METRIC_NAMES: Record<string, string> = { time: "时间", energy: "精力", cash: "资源", knowledge: "认知", optionality: "选择空间", creation: "创造" };
const STAGE_NAMES: Record<string, string> = { morning: "早晨", noon: "中午", evening: "傍晚", night: "夜晚" };
const FEEDBACK_NAMES: Record<FeedbackRating, string> = { helpful: "有帮助", unclear: "解释不清", unrealistic: "情境不真实" };
const FEEDBACK_OPTIONS = Object.entries(FEEDBACK_NAMES).map(([value, label]) => ({ value, label }));

Page({
  data: {
    id: "", title: "", strongest: "", tradeoff: "", action: "", disclaimer: "", saved: false,
    feedback: "" as FeedbackRating | "", feedbackOptions: FEEDBACK_OPTIONS,
    alternativeChoice: "", alternativeExplanation: "", alternativeAction: "", alternativeUnavailableReason: "",
    alternativeMetrics: [] as Array<{ name: string; current: number; alternative: number }>,
    alternativeSources: [] as Array<{ title: string; url: string }>,
    decisions: [] as Array<{ stage: string; choice: string; explanation: string; sources: Array<{ title: string; url: string }> }>
  },
  onLoad(query: Record<string, string | undefined>) {
    const scenario = getScenario(query.id ?? "");
    if (!scenario) { wx.switchTab({ url: "/pages/index/index" }); return; }
    const run = loadRun(scenario.id, scenario.version);
    if (!run || run.currentNodeId !== null) { wx.redirectTo({ url: `/pages/intro/intro?id=${scenario.id}` }); return; }
    try {
      const result = debrief(scenario, run);
      let alternative: ReturnType<typeof compareEnding> = undefined;
      let alternativeUnavailableReason = "";
      try {
        alternative = compareEnding(scenario, run);
        if (!alternative) alternativeUnavailableReason = "本次条件下没有可用的夜晚对照。";
      } catch {
        alternativeUnavailableReason = "这份本机进度无法生成对照；原复盘仍可查看，也可以重新体验。";
      }
      this.setData({
        id: scenario.id, title: scenario.title, action: result.action, disclaimer: scenario.disclaimer,
        saved: getActions().some((item) => item.scenarioId === scenario.id && item.contentVersion === scenario.version && item.text === result.action),
        feedback: loadFeedback(scenario.id, scenario.version, run.startedAt) ?? "",
        alternativeChoice: alternative?.choice ?? "", alternativeExplanation: alternative?.explanation ?? "",
        alternativeAction: alternative?.action ?? "",
        alternativeUnavailableReason,
        alternativeMetrics: alternative?.metrics.map((item) => ({ name: METRIC_NAMES[item.metric], current: item.current, alternative: item.alternative })) ?? [],
        alternativeSources: alternative?.sourceIds.map((id) => scenario.sources.find((source) => source.id === id))
          .filter((source) => source !== undefined).map((source) => ({ title: source.title, url: source.url })) ?? [],
        strongest: `${METRIC_NAMES[result.strongest.metric]} ${result.strongest.delta >= 0 ? "+" : ""}${result.strongest.delta}`,
        tradeoff: `${METRIC_NAMES[result.tradeoff.metric]} ${result.tradeoff.delta >= 0 ? "+" : ""}${result.tradeoff.delta}`,
        decisions: result.decisions.map((item) => ({ stage: STAGE_NAMES[item.stage], choice: item.choice, explanation: item.explanation,
          sources: item.sourceIds.map((id) => scenario.sources.find((source) => source.id === id))
            .filter((source) => source !== undefined).map((source) => ({ title: source.title, url: source.url })) }))
      });
    } catch {
      wx.showToast({ title: "复盘不可用，请重新体验", icon: "none" });
      wx.redirectTo({ url: `/pages/intro/intro?id=${scenario.id}` });
    }
  },
  save() {
    const scenario = getScenario(this.data.id);
    if (!scenario || this.data.saved || !this.data.action) return;
    saveAction({ scenarioId: scenario.id, contentVersion: scenario.version, scenarioTitle: scenario.title, text: this.data.action, savedAt: Date.now() });
    track("action_saved", scenario.id, scenario.version);
    this.setData({ saved: true });
    wx.showToast({ title: "已保存到我的行动", icon: "success" });
  },
  rate(event: WechatMiniprogram.TouchEvent) {
    const rating = event.currentTarget.dataset.value as FeedbackRating;
    if (!Object.prototype.hasOwnProperty.call(FEEDBACK_NAMES, rating)) return;
    const scenario = getScenario(this.data.id);
    const run = scenario && loadRun(scenario.id, scenario.version);
    if (!scenario || !run || run.currentNodeId !== null) return;
    saveFeedback({ scenarioId: scenario.id, contentVersion: scenario.version, startedAt: run.startedAt, rating });
    this.setData({ feedback: rating });
    wx.showToast({ title: "已保存在本机", icon: "none" });
  },
  copyFeedback() {
    const scenario = getScenario(this.data.id);
    const run = scenario && loadRun(scenario.id, scenario.version);
    if (!scenario || !run || run.currentNodeId !== null || !this.data.feedback) return;
    const path = run.steps.map((step) => `${step.nodeId}/${step.choiceId}`).join(" → ");
    const summary = `一日实验室体验反馈\n情境：${scenario.id} v${scenario.version}\n路径：${path}\n评价：${FEEDBACK_NAMES[this.data.feedback]}\n无姓名、设备标识或自由文本。`;
    wx.setClipboardData({ data: summary, success: () => wx.showToast({ title: "反馈摘要已复制", icon: "none" }) });
  },
  openSource(event: WechatMiniprogram.TouchEvent) {
    const url = event.currentTarget.dataset.url as string;
    wx.setClipboardData({ data: url, success: () => wx.showToast({ title: "来源链接已复制", icon: "none" }) });
  },
  restart() { wx.redirectTo({ url: `/pages/intro/intro?id=${this.data.id}` }); },
  onShareAppMessage() { return { title: `我体验了${this.data.title}，你会怎么选？`, path: `/pages/intro/intro?id=${this.data.id}` }; }
});
