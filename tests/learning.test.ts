import assert from "node:assert/strict";
import test from "node:test";
import { dayDistance, practiceSummary, resumedPausedDays, type PracticePlan, type CheckIn } from "../packages/learning/src/index.ts";

const plan: PracticePlan = { lessonId: "check-before-deciding", contentVersion: 1, cue: "见到截图时",
  action: "核对原始链接", minimum: "问链接在哪里", startedOn: "2026-10-15", cycleId: 1, paused: false, pausedDays: 0 };
const entry = (day: string, status: CheckIn["status"], cycleId = 1): CheckIn => ({ lessonId: plan.lessonId, contentVersion: 1, cycleId, day, status });

test("seven-day experiment counts opportunities, not streaks, and separates weeks", () => {
  const entries = [entry("2026-10-15", "did"), entry("2026-10-16", "no-opportunity"), entry("2026-10-17", "missed"), entry("2026-10-15", "did", 2)];
  assert.deepEqual(practiceSummary(plan, entries, "2026-10-17"), { opportunities: 2, did: 1, missed: 1, noOpportunity: 1, daysObserved: 3, complete: false });
  assert.equal(practiceSummary(plan, entries, "2026-10-21").complete, false, "day seven still accepts a record");
  assert.equal(practiceSummary(plan, entries, "2026-10-22").complete, true);
  assert.equal(dayDistance("2026-10-15", "2026-10-22"), 7);
});

test("pause excludes paused days and resumes remaining practice days", () => {
  const paused = { ...plan, paused: true, pausedOn: "2026-10-16" };
  assert.equal(practiceSummary(paused, [entry("2026-10-15", "did")], "2026-10-23").complete, false);
  const resumed = { ...plan, pausedDays: 7 };
  assert.equal(practiceSummary(resumed, [entry("2026-10-15", "did")], "2026-10-23").daysObserved, 2);
  assert.equal(practiceSummary(resumed, [entry("2026-10-15", "did")], "2026-10-29").complete, true);
});

test("a logged pause day is not counted twice after resuming", () => {
  const paused = { ...plan, paused: true, pausedOn: "2026-10-16" };
  const checkIns = [entry("2026-10-15", "did"), entry("2026-10-16", "did"), entry("2026-10-23", "did")];
  const resumed = { ...plan, pausedDays: resumedPausedDays(paused, checkIns, "2026-10-23") };
  assert.equal(resumed.pausedDays, 6);
  assert.equal(practiceSummary(resumed, checkIns, "2026-10-23").daysObserved, 3);
  assert.equal(practiceSummary(resumed, checkIns, "2026-10-28").complete, true);
  const extra = Array.from({ length: 8 }, (_, index) => entry(`2026-10-${String(15 + index).padStart(2, "0")}`, "did"));
  assert.equal(practiceSummary(plan, extra, "2026-10-23").did, 7);
});
