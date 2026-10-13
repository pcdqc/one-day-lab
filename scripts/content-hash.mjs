import { createHash } from "node:crypto";

export function hashScenario(scenario) {
  const { review: _review, reviewStatus: _status, ...content } = scenario;
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}

export function reviewMatchesContent(scenario) {
  return scenario.review?.contentHash === hashScenario(scenario);
}
