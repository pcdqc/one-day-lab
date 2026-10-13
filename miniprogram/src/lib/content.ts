import type { Scenario } from "../../../packages/engine/src/index.ts";
import { scenarios } from "./generated-content.ts";

export { scenarios };
export function getScenario(id: string): Scenario | undefined {
  return scenarios.find((scenario) => scenario.id === id && scenario.reviewStatus === "approved");
}
