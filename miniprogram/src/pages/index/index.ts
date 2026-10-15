import { scenarios } from "../../lib/content.ts";
import { loadInterest, loadLessonRun, loadRun, saveInterest, type Interest } from "../../lib/storage.ts";
import { lesson } from "../../lib/lesson.ts";

const MATCHES: Record<Interest, string> = { explore: "global-explorer", create: "patient-creator", train: "scientific-training" };
const INTERESTS: Array<{ value: Interest; label: string }> = [
  { value: "explore", label: "探索机会" }, { value: "create", label: "动手创作" }, { value: "train", label: "训练恢复" }
];

Page({
  data: { interest: "" as Interest | "", interests: INTERESTS, lesson, lessonAction: "接手这条消息 ↗",
    cards: [] as Array<{ id: string; title: string; premise: string; tag: string; progress: string; actionLabel: string; recommended: boolean }> },
  onShow() {
    const interest = loadInterest();
    const lessonRun = loadLessonRun(lesson.id, lesson.version);
    const recommendedId = interest ? MATCHES[interest] : "";
    const ordered = [...scenarios].sort((a, b) => Number(b.id === recommendedId) - Number(a.id === recommendedId) || a.order - b.order);
    this.setData({ interest,
      lessonAction: lessonRun?.responseId ? "查看我的结局 ↗" : lessonRun?.leadId ? "继续处理这条消息 ↗" : "接手这条消息 ↗",
      cards: ordered.map((scenario) => {
      const run = loadRun(scenario.id, scenario.version);
      return {
        id: scenario.id, title: scenario.title, premise: scenario.premise, tag: scenario.coverTag,
        recommended: scenario.id === recommendedId,
        progress: run ? (run.currentNodeId === null ? "已完成 · 可查看复盘" : `进行中 · ${run.steps.length}/4`) : "约 8–12 分钟",
        actionLabel: run ? (run.currentNodeId === null ? "查看复盘 →" : "继续 →") : "开始 →"
      };
    }) });
  },
  setInterest(event: WechatMiniprogram.TouchEvent) {
    const value = event.currentTarget.dataset.value as Interest;
    if (!Object.prototype.hasOwnProperty.call(MATCHES, value)) return;
    saveInterest(this.data.interest === value ? "" : value);
    this.onShow();
  },
  open(event: WechatMiniprogram.TouchEvent) {
    const id = event.currentTarget.dataset.id as string;
    wx.navigateTo({ url: `/pages/intro/intro?id=${encodeURIComponent(id)}` });
  },
  openLesson() { wx.navigateTo({ url: "/pages/lesson/lesson" }); },
  openExperiment() { wx.navigateTo({ url: "/pages/experiment/experiment" }); },
  onShareAppMessage() { return { title: "先获取信息，再做决定｜一日实验室", path: "/pages/index/index" }; }
});
