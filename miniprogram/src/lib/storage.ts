import { BASE_STATE, type Run } from "../../../packages/engine/src/index.ts";
import { localDay, type CheckIn, type LessonRun, type PracticePlan } from "../../../packages/learning/src/index.ts";

const runKey = (scenarioId: string) => `one-day-lab:run:${scenarioId}`;
const ACTIONS_KEY = "one-day-lab:actions";
const INTEREST_KEY = "one-day-lab:interest";
const LESSON_RUN_KEY = "one-day-lab:lesson-run";
const PRACTICE_PLAN_KEY = "one-day-lab:practice-plan";
const CHECK_INS_KEY = "one-day-lab:check-ins";
export type SavedAction = { scenarioId: string; contentVersion: number; scenarioTitle: string; text: string; savedAt: number };
export type FeedbackRating = "helpful" | "unclear" | "unrealistic";
export type Interest = "explore" | "create" | "train";
type SavedFeedback = { scenarioId: string; contentVersion: number; startedAt: number; rating: FeedbackRating };
const feedbackKey = (scenarioId: string) => `one-day-lab:feedback:${scenarioId}`;

export function saveRun(run: Run): void { wx.setStorageSync(runKey(run.scenarioId), run); }
export function saveLessonRun(run: LessonRun): void { wx.setStorageSync(LESSON_RUN_KEY, run); }
export function loadLessonRun(lessonId: string, contentVersion: number): LessonRun | undefined {
  try {
    const value = wx.getStorageSync(LESSON_RUN_KEY) as LessonRun | undefined;
    if (value?.lessonId === lessonId && value.contentVersion === contentVersion && Number.isFinite(value.startedAt)
      && (!value.leadId || ["original", "organizer", "forwarder"].includes(value.leadId))
      && (!value.responseId || ["cancel", "uncertain", "silence"].includes(value.responseId))) return value;
  } catch { /* Corrupt local records must not block play. */ }
  return undefined;
}
export function savePracticePlan(plan: PracticePlan): void { wx.setStorageSync(PRACTICE_PLAN_KEY, plan); }
export function loadPracticePlan(lessonId: string, contentVersion: number): PracticePlan | undefined {
  try {
    const value = wx.getStorageSync(PRACTICE_PLAN_KEY) as PracticePlan | undefined;
    if (value?.lessonId === lessonId && value.contentVersion === contentVersion
      && /^\d{4}-\d{2}-\d{2}$/.test(value.startedOn) && Number.isFinite(value.cycleId) && typeof value.cue === "string"
      && typeof value.action === "string" && typeof value.minimum === "string" && typeof value.paused === "boolean"
      && (value.pausedDays === undefined || Number.isInteger(value.pausedDays) && value.pausedDays >= 0)
      && (!value.pausedOn || /^\d{4}-\d{2}-\d{2}$/.test(value.pausedOn))) {
      return { ...value, pausedDays: value.pausedDays ?? 0,
        pausedOn: value.paused ? value.pausedOn ?? localDay(new Date()) : undefined };
    }
  } catch { /* Corrupt local records must not block play. */ }
  return undefined;
}
export function loadCheckIns(): CheckIn[] {
  try {
    const value = wx.getStorageSync(CHECK_INS_KEY);
    return Array.isArray(value) ? value.filter((entry) => entry && typeof entry.day === "string" && Number.isFinite(entry.cycleId)
      && ["did", "missed", "no-opportunity"].includes(entry.status)) : [];
  } catch { return []; }
}
export function saveCheckIn(entry: CheckIn): void {
  const previous = loadCheckIns().filter((item) => !(item.lessonId === entry.lessonId && item.contentVersion === entry.contentVersion && item.cycleId === entry.cycleId && item.day === entry.day));
  wx.setStorageSync(CHECK_INS_KEY, [...previous, entry]);
}
export function loadInterest(): Interest | "" {
  try {
    const value = wx.getStorageSync(INTEREST_KEY);
    return value === "explore" || value === "create" || value === "train" ? value : "";
  } catch { return ""; }
}
export function saveInterest(value: Interest | ""): void {
  if (value) wx.setStorageSync(INTEREST_KEY, value);
  else wx.removeStorageSync(INTEREST_KEY);
}
export function loadRun(scenarioId: string, version: number): Run | undefined {
  try {
    const run = wx.getStorageSync(runKey(scenarioId)) as Run | undefined;
    if (run && run.scenarioId === scenarioId && run.contentVersion === version && Array.isArray(run.steps)
      && (typeof run.currentNodeId === "string" || run.currentNodeId === null)
      && run.state && Object.keys(BASE_STATE).every((key) => Number.isFinite(run.state[key as keyof Run["state"]]))
      && run.initialState && run.profile && Number.isFinite(run.startedAt)) return run;
  } catch { /* A corrupt local entry should never block a new experience. */ }
  return undefined;
}
export function getActions(): SavedAction[] {
  try {
    const actions = wx.getStorageSync(ACTIONS_KEY);
    return Array.isArray(actions) ? actions : [];
  } catch { return []; }
}
export function saveAction(action: SavedAction): void {
  const previous = getActions().filter((item) => item.scenarioId !== action.scenarioId);
  wx.setStorageSync(ACTIONS_KEY, [action, ...previous]);
}
export function loadFeedback(scenarioId: string, contentVersion: number, startedAt: number): FeedbackRating | undefined {
  try {
    const feedback = wx.getStorageSync(feedbackKey(scenarioId)) as SavedFeedback | undefined;
    if (feedback?.scenarioId === scenarioId && feedback.contentVersion === contentVersion && feedback.startedAt === startedAt
      && ["helpful", "unclear", "unrealistic"].includes(feedback.rating)) return feedback.rating;
  } catch { /* Feedback is optional and must never block a recap. */ }
  return undefined;
}
export function saveFeedback(feedback: SavedFeedback): void { wx.setStorageSync(feedbackKey(feedback.scenarioId), feedback); }
export function clearLocalData(): void {
  const info = wx.getStorageInfoSync();
  for (const key of info.keys) if (key.startsWith("one-day-lab:")) wx.removeStorageSync(key);
}
