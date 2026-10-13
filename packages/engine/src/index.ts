import { METRICS, type Choice, type Metric, type Profile, type Run, type Scenario, type State } from "./types.ts";
export type { Choice, Metric, Node, PathStep, Profile, Run, Scenario, Source, Stage, State } from "./types.ts";

export const BASE_STATE: State = { time: 8, energy: 6, cash: 5, knowledge: 2, optionality: 4, creation: 1 };

export function getNode(scenario: Scenario, id: string) {
  return scenario.nodes.find((node) => node.id === id);
}

export function available(choice: Choice, state: State): boolean {
  return Object.entries(choice.requires ?? {}).every(([key, minimum]) => state[key as Metric] >= (minimum ?? 0));
}

export function startRun(scenario: Scenario, now = Date.now(), profile: Profile = { time: "standard", budget: "standard" }): Run {
  if (scenario.reviewStatus !== "approved") throw new Error("Scenario is not approved");
  if (!getNode(scenario, scenario.startNodeId)) throw new Error("Missing start node");
  const initialState: State = { ...BASE_STATE, time: profile.time === "short" ? 4 : 8, cash: profile.budget === "tight" ? 2 : 5 };
  return {
    scenarioId: scenario.id,
    contentVersion: scenario.version,
    currentNodeId: scenario.startNodeId,
    state: { ...initialState }, initialState, profile,
    steps: [],
    startedAt: now
  };
}

export function choose(scenario: Scenario, run: Run, choiceId: string, now = Date.now()): Run {
  if (run.scenarioId !== scenario.id || run.contentVersion !== scenario.version) throw new Error("Content version mismatch");
  if (run.currentNodeId === null) throw new Error("Run is already complete");
  const node = getNode(scenario, run.currentNodeId);
  if (!node) throw new Error("Current node missing");
  const choice = node.choices.find((item) => item.id === choiceId);
  if (!choice) throw new Error("Choice not found");
  if (!available(choice, run.state)) throw new Error("Choice unavailable");
  if (choice.nextNodeId !== null && !getNode(scenario, choice.nextNodeId)) throw new Error("Next node missing");
  const state = { ...run.state };
  for (const metric of METRICS) {
    state[metric] = Math.max(0, Math.min(10, state[metric] + (choice.effects[metric] ?? 0) - (metric === "time" ? 1 : 0)));
  }
  const steps = [...run.steps, { nodeId: node.id, choiceId }];
  return {
    ...run,
    currentNodeId: choice.nextNodeId,
    state,
    steps,
    ...(choice.nextNodeId === null ? { finishedAt: now } : {})
  };
}

export function debrief(scenario: Scenario, run: Run) {
  if (run.scenarioId !== scenario.id || run.contentVersion !== scenario.version || run.currentNodeId !== null) {
    throw new Error("Completed run required");
  }
  const decisions = run.steps.map(({ nodeId, choiceId }) => {
    const node = getNode(scenario, nodeId);
    const choice = node?.choices.find((item) => item.id === choiceId);
    if (!node || !choice) throw new Error("Run contains invalid choice");
    return { stage: node.stage, title: node.title, choice: choice.text, explanation: choice.explanation, sourceIds: choice.sourceIds };
  });
  const ranked = METRICS.filter((metric) => metric !== "time").map((metric) => ({ metric, value: run.state[metric], delta: run.state[metric] - run.initialState[metric] }))
    .sort((a, b) => b.delta - a.delta || b.value - a.value);
  const lowest = ranked[ranked.length - 1];
  const tradeoff = lowest.delta < 0 ? lowest : {
    metric: "time" as Metric, value: run.state.time, delta: run.state.time - run.initialState.time
  };
  const last = run.steps[run.steps.length - 1];
  const ending = last && getNode(scenario, last.nodeId)?.choices.find((choice) => choice.id === last.choiceId);
  if (!ending?.nextAction || ending.nextNodeId !== null) throw new Error("Run has no next action");
  return { decisions, strongest: ranked[0], tradeoff, action: ending.nextAction, state: run.state };
}

export function compareEnding(scenario: Scenario, run: Run) {
  if (run.scenarioId !== scenario.id || run.contentVersion !== scenario.version || run.currentNodeId !== null || !run.steps.length) {
    throw new Error("Completed run required");
  }
  let prefix = startRun(scenario, run.startedAt, run.profile);
  for (const step of run.steps.slice(0, -1)) {
    if (prefix.currentNodeId !== step.nodeId) throw new Error("Run path mismatch");
    prefix = choose(scenario, prefix, step.choiceId, run.startedAt);
  }
  const last = run.steps[run.steps.length - 1];
  if (prefix.currentNodeId !== last.nodeId) throw new Error("Run path mismatch");
  const node = getNode(scenario, last.nodeId);
  if (!node) throw new Error("Ending node missing");
  const original = choose(scenario, prefix, last.choiceId, run.finishedAt ?? run.startedAt);
  if (original.currentNodeId !== null || METRICS.some((metric) => original.state[metric] !== run.state[metric])) {
    throw new Error("Run state mismatch");
  }
  const alternative = node.choices.find((choice) => choice.id !== last.choiceId && choice.nextNodeId === null && available(choice, prefix.state));
  if (!alternative?.nextAction) return undefined;
  const alternativeRun = choose(scenario, prefix, alternative.id, run.finishedAt ?? run.startedAt);
  return {
    choice: alternative.text,
    explanation: alternative.explanation,
    action: alternative.nextAction,
    sourceIds: alternative.sourceIds,
    metrics: METRICS.filter((metric) => run.state[metric] !== alternativeRun.state[metric])
      .map((metric) => ({ metric, current: run.state[metric], alternative: alternativeRun.state[metric] }))
  };
}
