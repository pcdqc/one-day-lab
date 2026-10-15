import { lesson } from "../../lib/lesson.ts";
import { loadLessonRun, saveLessonRun } from "../../lib/storage.ts";
import type { LeadId, LessonRun, ResponseId } from "../../../../packages/learning/src/index.ts";

const fresh = (): LessonRun => ({ lessonId: lesson.id, contentVersion: lesson.version, startedAt: Date.now() });
const emptyOutcome = { headline: "", result: "", reaction: "", takeaway: "" };
const leadIds: LeadId[] = ["original", "organizer", "forwarder"];
const responseIds: ResponseId[] = ["cancel", "uncertain", "silence"];

type Invite = { leadId: LeadId; responseId: ResponseId };
function parseInvite(raw?: string): Invite | null {
  const parts = raw?.split(".");
  if (!parts || parts.length !== 3 || parts[0] !== String(lesson.version)
    || !leadIds.includes(parts[1] as LeadId) || !responseIds.includes(parts[2] as ResponseId)) return null;
  return { leadId: parts[1] as LeadId, responseId: parts[2] as ResponseId };
}

Page({
  data: {
    lesson, stage: 0, selectedLead: "" as LeadId | "", selectedResponse: "" as ResponseId | "",
    signal: "", reveal: "", followUp: "", selectedResponseLabel: "",
    responseChoices: [] as Array<{ id: ResponseId; label: string; intent: string; message: string }>,
    outcome: emptyOutcome, invite: null as Invite | null, inviteLeadLabel: "", inviteResponseLabel: "", inviteHeadline: "", samePath: false,
    transferId: "", transferFeedback: "", transferCorrect: false
  },
  onLoad(options?: { challenge?: string }) {
    this.setData({ invite: parseInvite(options?.challenge) });
    this.restore(loadLessonRun(lesson.id, lesson.version) ?? fresh(), true);
  },
  restore(run: LessonRun, showCompletedComparison = false) {
    const lead = lesson.story.leads.find((item) => item.id === run.leadId);
    const response = lesson.story.responses.find((item) => item.id === run.responseId);
    const outcome = lead && response ? lesson.story.outcomes[lead.id as LeadId][response.id as ResponseId] : undefined;
    const transfer = lesson.transfer.options.find((item) => item.id === run.transferId);
    const invite = this.data.invite;
    const inviteLead = lesson.story.leads.find((item) => item.id === invite?.leadId);
    const inviteResponse = lesson.story.responses.find((item) => item.id === invite?.responseId);
    this.setData({ stage: showCompletedComparison && invite && outcome ? 3 : run.transferId ? 4 : outcome ? 3 : lead ? 2 : 1,
      selectedLead: (lead?.id ?? "") as LeadId | "", selectedResponse: (response?.id ?? "") as ResponseId | "",
      signal: lead?.signal ?? "", reveal: lead?.reveal ?? "", followUp: lead?.followUp ?? "",
      selectedResponseLabel: response?.label ?? "",
      responseChoices: lead ? lesson.story.responses.map((item) => ({ id: item.id as ResponseId, label: item.label,
        intent: item.intent, message: item.messageByLead?.[lead.id as LeadId] ?? item.message })) : [],
      outcome: outcome ?? emptyOutcome, transferId: transfer?.id ?? "", transferFeedback: transfer?.feedback ?? "",
      transferCorrect: transfer?.id === lesson.transfer.answerId,
      inviteLeadLabel: inviteLead?.label ?? "", inviteResponseLabel: inviteResponse?.label ?? "",
      inviteHeadline: invite ? lesson.story.outcomes[invite.leadId][invite.responseId].headline : "",
      samePath: Boolean(invite && invite.leadId === run.leadId && invite.responseId === run.responseId) });
  },
  chooseLead(event: WechatMiniprogram.TouchEvent) {
    const id = event.currentTarget.dataset.id as LeadId;
    if (!leadIds.includes(id)) return;
    const run = loadLessonRun(lesson.id, lesson.version) ?? fresh();
    run.leadId = id; delete run.responseId; delete run.transferId;
    saveLessonRun(run); this.restore(run);
  },
  chooseResponse(event: WechatMiniprogram.TouchEvent) {
    const id = event.currentTarget.dataset.id as ResponseId;
    if (!responseIds.includes(id)) return;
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
  onShareAppMessage() {
    const run = loadLessonRun(lesson.id, lesson.version);
    const challenge = run?.leadId && run.responseId ? `?challenge=${lesson.version}.${run.leadId}.${run.responseId}` : "";
    return { title: "同一张「活动取消」截图，你会怎么处理？", path: `/pages/lesson/lesson${challenge}` };
  }
});
