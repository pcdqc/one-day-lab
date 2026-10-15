export type LeadId = "original" | "organizer" | "forwarder";
export type ResponseId = "cancel" | "uncertain" | "silence";
export type CheckInStatus = "did" | "missed" | "no-opportunity";
export type PracticePlan = {
  lessonId: string;
  contentVersion: number;
  cue: string;
  action: string;
  minimum: string;
  startedOn: string;
  cycleId: number;
  paused: boolean;
  pausedDays: number;
  pausedOn?: string;
};
export type CheckIn = { lessonId: string; contentVersion: number; cycleId: number; day: string; status: CheckInStatus; note?: string };
export type LessonRun = { lessonId: string; contentVersion: number; leadId?: LeadId; responseId?: ResponseId; transferId?: string; startedAt: number };

export const localDay = (date: Date): string => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const dayDistance = (start: string, end: string): number => {
  const a = Date.parse(`${start}T00:00:00Z`);
  const b = Date.parse(`${end}T00:00:00Z`);
  return Number.isFinite(a) && Number.isFinite(b) ? Math.round((b - a) / 86400000) : NaN;
};
export const activeDayDistance = (plan: PracticePlan, today: string): number => dayDistance(plan.startedOn, today)
  - plan.pausedDays - (plan.paused && plan.pausedOn ? Math.max(0, dayDistance(plan.pausedOn, today)) : 0);
export function resumedPausedDays(plan: PracticePlan, checkIns: CheckIn[], today: string): number {
  if (!plan.pausedOn) return plan.pausedDays;
  const span = Math.max(0, dayDistance(plan.pausedOn, today));
  const loggedOnPauseDay = checkIns.some((entry) => entry.lessonId === plan.lessonId
    && entry.contentVersion === plan.contentVersion && entry.cycleId === plan.cycleId && entry.day === plan.pausedOn);
  return plan.pausedDays + Math.max(0, span - (span > 0 && loggedOnPauseDay ? 1 : 0));
}
export function windowCheckIns(plan: PracticePlan, checkIns: CheckIn[], today: string): CheckIn[] {
  const elapsed = activeDayDistance(plan, today);
  if (!Number.isFinite(elapsed) || elapsed < 0) return [];
  return checkIns.filter((entry) => entry.lessonId === plan.lessonId && entry.contentVersion === plan.contentVersion && entry.cycleId === plan.cycleId
    && dayDistance(plan.startedOn, entry.day) >= 0 && dayDistance(entry.day, today) >= 0)
    .sort((a, b) => a.day.localeCompare(b.day)).slice(0, 7);
}
export function practiceSummary(plan: PracticePlan, checkIns: CheckIn[], today: string) {
  const entries = windowCheckIns(plan, checkIns, today);
  const opportunities = entries.filter((entry) => entry.status !== "no-opportunity").length;
  const did = entries.filter((entry) => entry.status === "did").length;
  const elapsed = activeDayDistance(plan, today);
  return { opportunities, did, missed: opportunities - did, noOpportunity: entries.length - opportunities,
    daysObserved: Number.isFinite(elapsed) ? Math.max(0, Math.min(7, elapsed + 1)) : 0,
    complete: elapsed >= 7 };
}
