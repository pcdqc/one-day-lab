import { lesson } from "../../lib/lesson.ts";
import { loadLessonRun, saveLessonRun } from "../../lib/storage.ts";
import type { LeadId, LessonRun, ResponseId } from "../../../../packages/learning/src/index.ts";

const fresh = (): LessonRun => ({ lessonId: lesson.id, contentVersion: lesson.version, startedAt: Date.now() });

Page({
  data: {
    lesson, stage: 0, selectedLead: "" as LeadId | "", selectedResponse: "" as ResponseId | "",
    signal: "", reveal: "", outcome: { headline: "", result: "", takeaway: "" },
    transferId: "", transferFeedback: "", transferCorrect: false
  },
  onLoad() { this.restore(loadLessonRun(lesson.id, lesson.version) ?? fresh()); },
  restore(run: LessonRun) {
    const lead = lesson.story.leads.find((item) => item.id === run.leadId);
    const response = lesson.story.responses.find((item) => item.id === run.responseId);
    const outcome = lead && response ? lesson.story.outcomes[lead.id as LeadId][response.id as ResponseId] : undefined;
    const transfer = lesson.transfer.options.find((item) => item.id === run.transferId);
    this.setData({ stage: run.transferId ? 4 : outcome ? 3 : lead ? 2 : 0,
      selectedLead: (lead?.id ?? "") as LeadId | "", selectedResponse: (response?.id ?? "") as ResponseId | "", signal: lead?.signal ?? "", reveal: lead?.reveal ?? "",
      outcome: outcome ?? { headline: "", result: "", takeaway: "" }, transferId: transfer?.id ?? "",
      transferFeedback: transfer?.feedback ?? "", transferCorrect: transfer?.id === lesson.transfer.answerId });
  },
  begin() { this.setData({ stage: 1 }); },
  chooseLead(event: WechatMiniprogram.TouchEvent) {
    const id = event.currentTarget.dataset.id as LeadId;
    if (!lesson.story.leads.some((item) => item.id === id)) return;
    const run = loadLessonRun(lesson.id, lesson.version) ?? fresh();
    run.leadId = id; delete run.responseId; delete run.transferId;
    saveLessonRun(run); this.restore(run);
  },
  chooseResponse(event: WechatMiniprogram.TouchEvent) {
    const id = event.currentTarget.dataset.id as ResponseId;
    if (!lesson.story.responses.some((item) => item.id === id)) return;
    const run = loadLessonRun(lesson.id, lesson.version);
    if (!run?.leadId) return;
    run.responseId = id; delete run.transferId;
    saveLessonRun(run); this.restore(run);
  },
  nextTransfer() { this.setData({ stage: 4 }); },
  chooseTransfer(event: WechatMiniprogram.TouchEvent) {
    const id = event.currentTarget.dataset.id as string;
    const option = lesson.transfer.options.find((item) => item.id === id);
    const run = loadLessonRun(lesson.id, lesson.version);
    if (!option || !run?.responseId) return;
    run.transferId = id; saveLessonRun(run); this.restore(run);
  },
  goPractice() { wx.navigateTo({ url: "/pages/experiment/experiment" }); },
  restart() { const run = fresh(); saveLessonRun(run); this.restore(run); },
  onShareAppMessage() { return { title: "一条截图，怎样做决定？", path: "/pages/lesson/lesson" }; }
});
