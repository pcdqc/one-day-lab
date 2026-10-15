import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { hashScenario } from "../scripts/content-hash.mjs";
import { validateRelease } from "../scripts/release.mjs";

const scenario = JSON.parse(readFileSync(new URL("../content/scenarios/creator.json", import.meta.url), "utf8"));
const approval = () => ({ scenarios: [{ scenarioId: scenario.id, contentVersion: scenario.version,
  contentHash: hashScenario(scenario), reviewer: "Content owner", reviewedAt: "2026-10-13T12:00:00Z",
  sourcesChecked: true, rightsChecked: true }] });

test("release gate rejects visitor AppID and requires independent exact-content signoff", () => {
  // The local gate cannot authenticate AppID ownership; the platform check remains external.
  assert.deepEqual(validateRelease([scenario], approval(), "wx123"), []);
  assert.ok(validateRelease([scenario], approval(), "touristappid").some((error) => error.includes("AppID")));
  assert.ok(validateRelease([scenario], undefined, "wx123").some((error) => error.includes("签收")));
  const selfSigned = approval();
  selfSigned.scenarios[0].reviewer = scenario.review.reviewer;
  assert.ok(validateRelease([scenario], selfSigned, "wx123").some((error) => error.includes("不同")));
  const changed = approval();
  changed.scenarios[0].contentHash = "stale";
  assert.ok(validateRelease([scenario], changed, "wx123").some((error) => error.includes("失效")));
  const editedScenario = structuredClone(scenario);
  editedScenario.nodes[0].text = "未经复核的编辑";
  assert.ok(validateRelease([editedScenario], approval(), "wx123").some((error) => error.includes("编辑审核已失效")));
  const invalidEditorTime = structuredClone(scenario);
  invalidEditorTime.review.reviewedAt = "2026-02-31T12:00:00Z";
  assert.ok(validateRelease([invalidEditorTime], approval(), "wx123").some((error) => error.includes("编辑审核已失效")));
});
