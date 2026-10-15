import assert from "node:assert/strict";
import test from "node:test";
import { hashLesson, readLesson, validateLesson, validReviewedAt } from "../scripts/lesson.mjs";
import { validateRelease } from "../scripts/release.mjs";

const lesson = readLesson();

test("new lesson covers every two-choice result and has a valid transfer question", () => {
  assert.deepEqual(validateLesson(lesson), []);
  assert.equal(lesson.story.leads.length * lesson.story.responses.length, 9);
  for (const lead of lesson.story.leads) for (const response of lesson.story.responses) {
    assert.ok(lesson.story.outcomes[lead.id][response.id].takeaway);
    assert.ok(lesson.story.outcomes[lead.id][response.id].reaction);
    assert.ok(response.messageByLead?.[lead.id] || response.message);
  }
  assert.equal(lesson.story.chat.length, 2);
  assert.ok(lesson.story.leads.every((lead) => lead.followUp));
  const changed = structuredClone(lesson);
  delete changed.story.outcomes.forwarder.silence;
  assert.ok(validateLesson(changed).some((error) => error.includes("outcome missing")));
  assert.equal(hashLesson(lesson).length, 64);
});

test("release gate does not inherit old human signoff for draft lesson", () => {
  const approval = { scenarios: [], lessons: [{ lessonId: lesson.id, contentVersion: lesson.version, contentHash: hashLesson(lesson),
    reviewer: "Project owner", reviewedAt: "2026-10-15T12:00:00Z", sourcesChecked: true, rightsChecked: true }] };
  const draft = structuredClone(lesson); draft.reviewStatus = "draft"; delete draft.review;
  assert.ok(validateRelease([], approval, "wx123", [draft]).some((error) => error.includes("草稿")));
  const oldApproval = structuredClone(approval); oldApproval.lessons[0].contentVersion = 1;
  assert.ok(validateRelease([], oldApproval, "wx123", [draft]).some((error) => error.includes("草稿")));
  const changed = structuredClone(draft); changed.reviewStatus = "approved";
  changed.review = { reviewer: "Editor", reviewedAt: "2026-10-15T12:00:00Z", sourcesChecked: true, rightsChecked: true, contentHash: hashLesson(changed) };
  assert.deepEqual(validateRelease([], approval, "wx123", [changed]), []);
  delete changed.review.reviewedAt;
  assert.ok(validateLesson(changed).some((error) => error.includes("editor review")));
  changed.review.reviewedAt = "2026-10-15T12:00:00Z";
  assert.equal(validReviewedAt("2026-02-31T12:00:00Z"), false);
  changed.review.reviewedAt = "2026-02-31T12:00:00Z";
  assert.ok(validateRelease([], approval, "wx123", [changed]).some((error) => error.includes("审核已失效")));
  changed.review.reviewedAt = "2026-10-15T12:00:00Z";
  changed.story.setup += " 修改";
  changed.review.contentHash = hashLesson(changed);
  assert.ok(validateRelease([], approval, "wx123", [changed]).some((error) => error.includes("课程签收版本或摘要已失效")));
});
