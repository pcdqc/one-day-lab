import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { reviewMatchesContent } from "../scripts/content-hash.mjs";

test("approval is bound to reviewed content and becomes stale after any edit", () => {
  const scenario = JSON.parse(readFileSync(new URL("../content/scenarios/entrepreneur.json", import.meta.url), "utf8"));
  assert.equal(reviewMatchesContent(scenario), true);
  scenario.nodes[0].choices[0].explanation = "未经复审的改动";
  assert.equal(reviewMatchesContent(scenario), false);
});
