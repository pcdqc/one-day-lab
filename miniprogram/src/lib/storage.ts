import { BASE_STATE, type Run } from "../../../packages/engine/src/index.ts";

const runKey = (scenarioId: string) => `one-day-lab:run:${scenarioId}`;
const ACTIONS_KEY = "one-day-lab:actions";
const INTEREST_KEY = "one-day-lab:interest";
export type SavedAction = { scenarioId: string; contentVersion: number; scenarioTitle: string; text: string; savedAt: number };
export type FeedbackRating = "helpful" | "unclear" | "unrealistic";
export type Interest = "explore" | "create" | "train";
type SavedFeedback = { scenarioId: string; contentVersion: number; startedAt: number; rating: FeedbackRating };
const feedbackKey = (scenarioId: string) => `one-day-lab:feedback:${scenarioId}`;

export function saveRun(run: Run): void { wx.setStorageSync(runKey(run.scenarioId), run); }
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
