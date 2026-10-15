// Injected at build time. It must also be an approved request domain in the Mini Program console.
declare const __EVENTS_ENDPOINT__: string;
const ENDPOINT = __EVENTS_ENDPOINT__;
const CONSENT_KEY = "one-day-lab:analytics-consent";
type EventName = "scenario_start" | "checkpoint_complete" | "run_complete" | "action_saved";
export const analyticsAvailable = Boolean(ENDPOINT);
export function analyticsEnabled(): boolean {
  try { return analyticsAvailable && wx.getStorageSync(CONSENT_KEY) === true; }
  catch { return false; }
}
export function setAnalyticsEnabled(enabled: boolean): void { wx.setStorageSync(CONSENT_KEY, enabled); }
export function track(event: EventName, scenarioId: string, contentVersion: number, stage?: string): void {
  if (!analyticsEnabled()) return;
  wx.request({
    url: `${ENDPOINT}/events`,
    method: "POST",
    data: { event, scenarioId, contentVersion, stage },
    header: { "content-type": "application/json" },
    timeout: 3000,
    fail() { /* Analytics is never a prerequisite for play. */ }
  });
}
