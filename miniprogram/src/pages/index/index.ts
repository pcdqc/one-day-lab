import { scenarios } from "../../lib/content.ts";
import { loadRun } from "../../lib/storage.ts";

Page({
  data: { cards: [] as Array<{ id: string; title: string; premise: string; tag: string; progress: string }> },
  onShow() {
    this.setData({ cards: scenarios.map((scenario) => {
      const run = loadRun(scenario.id, scenario.version);
      return {
        id: scenario.id, title: scenario.title, premise: scenario.premise, tag: scenario.coverTag,
        progress: run ? (run.currentNodeId === null ? "已完成 · 可重新体验" : `进行中 · ${run.steps.length}/4`) : "约 8–12 分钟"
      };
    }) });
  },
  open(event: WechatMiniprogram.TouchEvent) {
    const id = event.currentTarget.dataset.id as string;
    wx.navigateTo({ url: `/pages/intro/intro?id=${encodeURIComponent(id)}` });
  },
  onShareAppMessage() { return { title: "一日实验室：用一天体验不同选择", path: "/pages/index/index" }; }
});
