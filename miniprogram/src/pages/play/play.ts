import { available, choose, getNode, type Run } from "../../../../packages/engine/src/index.ts";
import { track } from "../../lib/analytics.ts";
import { getScenario } from "../../lib/content.ts";
import { loadRun, saveRun } from "../../lib/storage.ts";

const STAGE_NAMES: Record<string, string> = { morning: "早晨", noon: "中午", evening: "傍晚", night: "夜晚" };
const METRIC_NAMES: Record<string, string> = { time: "时间", energy: "精力", cash: "资源", knowledge: "认知", optionality: "选择空间", creation: "创造" };

Page({
  data: {
    id: "", title: "", stage: "", progress: "", progressPercent: 0, nodeTitle: "", text: "", constraints: "",
    choices: [] as Array<{ id: string; text: string; disabled: boolean; reason: string }>,
    metrics: [] as Array<{ name: string; value: number }>, busy: false
  },
  onLoad(query: Record<string, string | undefined>) {
    const scenario = getScenario(query.id ?? "");
    if (!scenario) { wx.showToast({ title: "情境不存在", icon: "none" }); wx.navigateBack(); return; }
    this.setData({ id: scenario.id, title: scenario.title });
    this.renderRun();
  },
  renderRun() {
    const scenario = getScenario(this.data.id);
    if (!scenario) return;
    const run = loadRun(scenario.id, scenario.version);
    if (!run) { wx.redirectTo({ url: `/pages/intro/intro?id=${scenario.id}` }); return; }
    if (run.currentNodeId === null) { wx.redirectTo({ url: `/pages/recap/recap?id=${scenario.id}` }); return; }
    const node = getNode(scenario, run.currentNodeId);
    if (!node) { wx.showToast({ title: "进度异常，请重新开始", icon: "none" }); return; }
    this.setData({
      stage: STAGE_NAMES[node.stage], progress: `${run.steps.length + 1} / 4`, progressPercent: (run.steps.length + 1) * 25, nodeTitle: node.title,
      text: node.text, constraints: node.constraints,
      choices: node.choices.map((choice) => ({ id: choice.id, text: choice.text, disabled: !available(choice, run.state),
        reason: available(choice, run.state) ? "" : "当前时间或预算不足" })),
      metrics: Object.entries(run.state).map(([key, value]) => ({ name: METRIC_NAMES[key], value }))
    });
  },
  select(event: WechatMiniprogram.TouchEvent) {
    if (this.data.busy) return;
    const scenario = getScenario(this.data.id);
    if (!scenario) return;
    const run = loadRun(scenario.id, scenario.version);
    if (!run || !run.currentNodeId) return;
    const node = getNode(scenario, run.currentNodeId);
    const choiceId = event.currentTarget.dataset.id as string;
    const selected = node?.choices.find((choice) => choice.id === choiceId);
    if (!node || !selected) return;
    let next: Run;
    try { next = choose(scenario, run, choiceId); }
    catch { wx.showToast({ title: "这个选项暂不可用", icon: "none" }); return; }
    this.setData({ busy: true });
    saveRun(next);
    track("checkpoint_complete", scenario.id, scenario.version, node.stage);
    if (next.currentNodeId === null) track("run_complete", scenario.id, scenario.version);
    wx.showModal({
      title: "这一步的影响", content: selected.explanation, showCancel: false, confirmText: "继续",
      complete: () => { this.setData({ busy: false }); this.renderRun(); }
    });
  },
  onShareAppMessage() { return { title: `我在体验${this.data.title}`, path: `/pages/intro/intro?id=${this.data.id}` }; }
});
