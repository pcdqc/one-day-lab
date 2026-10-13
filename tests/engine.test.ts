import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { BASE_STATE, available, choose, compareEnding, debrief, getNode, startRun, type Run, type Scenario } from "../packages/engine/src/index.ts";
import { validateScenario } from "../packages/engine/src/validate.ts";

const directory = new URL("../content/scenarios/", import.meta.url).pathname;
const scenarios: Scenario[] = readdirSync(directory).filter((name) => name.endsWith(".json"))
  .map((name) => JSON.parse(readFileSync(join(directory, name), "utf8")) as Scenario);

test("every published scenario is valid and every path reaches a four-step debrief", () => {
  for (const scenario of scenarios) {
    assert.deepEqual(validateScenario(scenario), [], scenario.id);
    assert.equal(scenario.reviewStatus, "approved");
    let completed = 0;
    const actions = new Set<string>();
    const walk = (run: Run) => {
      if (run.currentNodeId === null) {
        assert.equal(run.steps.length, 4, scenario.id);
        const result = debrief(scenario, run);
        const alternative = compareEnding(scenario, run);
        assert.equal(result.decisions.length, 4);
        assert.ok(alternative, `${scenario.id}: an alternative ending is available`);
        assert.notEqual(alternative.action, result.action);
        assert.ok(alternative.metrics.length > 0);
        assert.ok(result.decisions.every((decision) => decision.sourceIds.length > 0));
        assert.ok(result.action.length > 10);
        assert.ok(result.tradeoff.delta < 0, `${scenario.id}: recap must show a real cost`);
        actions.add(result.action);
        assert.ok(Object.values(run.state).every((value) => value >= 0 && value <= 10));
        completed++;
        return;
      }
      const node = getNode(scenario, run.currentNodeId);
      assert.ok(node, `${scenario.id}: missing current node`);
      for (const choice of node.choices) walk(choose(scenario, run, choice.id, 1234));
    };
    walk(startRun(scenario, 1000));
    assert.ok(completed >= 2, `${scenario.id}: at least two complete routes`);
    assert.ok(actions.size >= 2, `${scenario.id}: different endings need different next actions`);
  }
});

test("choices are immutable, deterministic, and reject invalid transitions", () => {
  const scenario = scenarios[0];
  const first = startRun(scenario, 1000);
  const choice = getNode(scenario, first.currentNodeId!)!.choices[0];
  const a = choose(scenario, first, choice.id, 2000);
  const b = choose(scenario, first, choice.id, 2000);
  assert.deepEqual(a, b);
  assert.deepEqual(first.state, BASE_STATE);
  assert.equal(first.steps.length, 0);
  assert.throws(() => choose(scenario, first, "unknown"), /Choice not found/);
  assert.throws(() => choose({ ...scenario, version: scenario.version + 1 }, first, choice.id), /version mismatch/);
});

test("validator catches a broken link before content reaches the app", () => {
  const scenario = structuredClone(scenarios[0]);
  scenario.nodes[0].choices[0].nextNodeId = "missing";
  assert.ok(validateScenario(scenario).some((error) => error.includes("missing next node")));
  scenario.nodes[0].choices[0].sourceIds = [];
  assert.ok(validateScenario(scenario).some((error) => error.includes("needs a source")));
  scenario.nodes.find((node) => node.stage === "night")!.choices[0].nextAction = "";
  assert.ok(validateScenario(scenario).some((error) => error.includes("needs a next action")));
});

test("every constraint profile preserves at least one choice through every route", () => {
  for (const scenario of scenarios) for (const time of ["short", "standard"] as const) for (const budget of ["tight", "standard"] as const) {
    const walk = (run: Run) => {
      if (run.currentNodeId === null) { assert.equal(run.steps.length, 4); return; }
      const node = getNode(scenario, run.currentNodeId)!;
      const open = node.choices.filter((choice) => available(choice, run.state));
      assert.ok(open.length > 0, `${scenario.id}: no available choice for ${time}/${budget}`);
      for (const choice of open) walk(choose(scenario, run, choice.id, 2000));
    };
    walk(startRun(scenario, 1000, { time, budget }));
  }
});
