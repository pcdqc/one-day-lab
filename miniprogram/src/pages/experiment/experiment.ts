import { lesson } from "../../lib/lesson.ts";
import { loadCheckIns, loadPracticePlan, saveCheckIn, savePracticePlan } from "../../lib/storage.ts";
import { activeDayDistance, dayDistance, localDay, practiceSummary, windowCheckIns, type CheckInStatus, type PracticePlan } from "../../../../packages/learning/src/index.ts";

Page({
  data: { lesson, cueIndex: 0, cue: "", action: lesson.practice.action, minimum: lesson.practice.minimum,
    plan: null as PracticePlan | null, todayStatus: "" as CheckInStatus | "", note: "", notes: [] as Array<{ day: string; note: string }>,
    summary: { opportunities: 0, did: 0, missed: 0, noOpportunity: 0, daysObserved: 0, complete: false }, editing: true },
  onShow() { this.refresh(); },
  refresh() {
    const plan = loadPracticePlan(lesson.id, lesson.version) ?? null;
    const today = localDay(new Date());
    const checkIns = loadCheckIns();
    const current = checkIns.find((entry) => entry.lessonId === lesson.id && entry.contentVersion === lesson.version && entry.cycleId === plan?.cycleId && entry.day === today);
    const todayStatus = current?.status ?? "";
    this.setData({ plan, todayStatus, summary: plan ? practiceSummary(plan, loadCheckIns(), today) : this.data.summary,
      note: current?.note ?? "", notes: plan ? windowCheckIns(plan, checkIns, today).filter((entry) => entry.note).map((entry) => ({ day: entry.day, note: entry.note ?? "" })) : [],
      cue: plan?.cue ?? lesson.practice.cueOptions[this.data.cueIndex], action: plan?.action ?? lesson.practice.action,
      minimum: plan?.minimum ?? lesson.practice.minimum, editing: !plan });
  },
  chooseCue(event: WechatMiniprogram.PickerChange) {
    const index = Number(event.detail.value);
    if (Number.isInteger(index) && lesson.practice.cueOptions[index]) this.setData({ cueIndex: index, cue: lesson.practice.cueOptions[index] });
  },
  setCue(event: WechatMiniprogram.Input) { this.setData({ cue: event.detail.value }); },
  setAction(event: WechatMiniprogram.Input) { this.setData({ action: event.detail.value }); },
  setMinimum(event: WechatMiniprogram.Input) { this.setData({ minimum: event.detail.value }); },
  edit() { this.setData({ editing: true }); },
  savePlan() {
    const cue = this.data.cue.trim().slice(0, 80);
    const action = this.data.action.trim().slice(0, 120);
    const minimum = this.data.minimum.trim().slice(0, 80);
    if (!cue || !action || !minimum) { wx.showToast({ title: "请填好三个小步骤", icon: "none" }); return; }
    const previous = loadPracticePlan(lesson.id, lesson.version);
    const pausedDays = (previous?.pausedDays ?? 0) + (previous?.paused && previous.pausedOn ? Math.max(0, dayDistance(previous.pausedOn, localDay(new Date()))) : 0);
    savePracticePlan({ lessonId: lesson.id, contentVersion: lesson.version, cue, action, minimum,
      startedOn: previous?.startedOn ?? localDay(new Date()), cycleId: previous?.cycleId ?? Date.now(),
      paused: false, pausedDays });
    this.refresh(); wx.showToast({ title: "实验已保存", icon: "success" });
  },
  checkIn(event: WechatMiniprogram.TouchEvent) {
    const status = event.currentTarget.dataset.status as CheckInStatus;
    if (!["did", "missed", "no-opportunity"].includes(status)) return;
    const plan = loadPracticePlan(lesson.id, lesson.version);
    if (!plan || plan.paused) return;
    const today = localDay(new Date());
    const elapsed = activeDayDistance(plan, today);
    if (elapsed < 0 || elapsed > 6) return;
    const previous = loadCheckIns().find((entry) => entry.lessonId === lesson.id && entry.contentVersion === lesson.version && entry.cycleId === plan.cycleId && entry.day === today);
    saveCheckIn({ lessonId: lesson.id, contentVersion: lesson.version, cycleId: plan.cycleId, day: today, status, note: previous?.note });
    this.refresh();
  },
  setNote(event: WechatMiniprogram.Input) { this.setData({ note: event.detail.value }); },
  saveNote() {
    const plan = loadPracticePlan(lesson.id, lesson.version);
    if (!plan) return;
    const day = localDay(new Date());
    const current = loadCheckIns().find((entry) => entry.lessonId === lesson.id && entry.contentVersion === lesson.version && entry.cycleId === plan.cycleId && entry.day === day);
    if (!current) return;
    saveCheckIn({ ...current, note: this.data.note.trim().slice(0, 80) });
    this.refresh(); wx.showToast({ title: "已保存在本机", icon: "success" });
  },
  pause() {
    const plan = loadPracticePlan(lesson.id, lesson.version);
    if (!plan) return;
    const today = localDay(new Date());
    if (plan.paused) {
      const pausedDays = plan.pausedDays + Math.max(0, dayDistance(plan.pausedOn ?? today, today));
      const { pausedOn: _pausedOn, ...rest } = plan;
      savePracticePlan({ ...rest, paused: false, pausedDays });
    } else savePracticePlan({ ...plan, paused: true, pausedOn: today });
    this.refresh();
  },
  restartWeek() {
    const plan = loadPracticePlan(lesson.id, lesson.version);
    if (!plan) return;
    wx.showModal({ title: "开始新的一周？", content: "上周记录仍留在本机，但本页只显示新一周的尝试。", success: (result) => {
      if (result.confirm) { const { pausedOn: _pausedOn, ...rest } = plan;
        savePracticePlan({ ...rest, startedOn: localDay(new Date()), cycleId: Date.now(), paused: false, pausedDays: 0 }); this.refresh(); }
    } });
  }
});
