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
};
export type CheckIn = { lessonId: string; contentVersion: number; cycleId: number; day: string; status: CheckInStatus; note?: string };
export type LessonRun = { lessonId: string; contentVersion: number; leadId?: LeadId; responseId?: ResponseId; transferId?: string; startedAt: number };

export const localDay = (date: Date): string => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const dayDistance = (start: string, end: string): number => {
  const a = Date.parse(`${start}T00:00:00Z`);
  const b = Date.parse(`${end}T00:00:00Z`);
  return Number.isFinite(a) && Number.isFinite(b) ? Math.round((b - a) / 86400000) : NaN;
};
export function windowCheckIns(plan: PracticePlan, checkIns: CheckIn[], today: string): CheckIn[] {
  const elapsed = dayDistance(plan.startedOn, today);
  if (!Number.isFinite(elapsed) || elapsed < 0) return [];
  return checkIns.filter((entry) => entry.lessonId === plan.lessonId && entry.contentVersion === plan.contentVersion && entry.cycleId === plan.cycleId
    && dayDistance(plan.startedOn, entry.day) >= 0 && dayDistance(plan.startedOn, entry.day) <= Math.min(elapsed, 6));
}
export function practiceSummary(plan: PracticePlan, checkIns: CheckIn[], today: string) {
  const entries = windowCheckIns(plan, checkIns, today);
  const opportunities = entries.filter((entry) => entry.status !== "no-opportunity").length;
  const did = entries.filter((entry) => entry.status === "did").length;
  const elapsed = dayDistance(plan.startedOn, today);
  return { opportunities, did, missed: opportunities - did, noOpportunity: entries.length - opportunities,
    daysObserved: Number.isFinite(elapsed) ? Math.max(0, Math.min(7, elapsed + 1)) : 0,
    complete: elapsed >= 7 };
}
