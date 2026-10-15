import { METRICS, type Scenario, type Stage } from "./types.ts";

const STAGES: Stage[] = ["morning", "noon", "evening", "night"];
const validId = (id: unknown) => typeof id === "string" && /^[a-z0-9][a-z0-9-]*$/.test(id);

export function validateScenario(scenario: Scenario): string[] {
  const errors: string[] = [];
  if (!validId(scenario.id)) errors.push("scenario id invalid");
  if (!Number.isInteger(scenario.version) || scenario.version < 1) errors.push("version must be positive integer");
  if (!Number.isInteger(scenario.order) || scenario.order < 1) errors.push("order must be positive integer");
  if (!scenario.title?.trim() || !scenario.premise?.trim() || !scenario.disclaimer?.trim()) errors.push("title, premise and disclaimer required");
  if (scenario.reviewStatus !== "approved" && scenario.reviewStatus !== "draft") errors.push("invalid review status");
  if (!Array.isArray(scenario.nodes) || !scenario.nodes.length) return [...errors, "nodes required"];
  const nodeIds = new Set<string>();
  const sourceIds = new Set<string>();
  for (const source of scenario.sources ?? []) {
    if (!validId(source.id) || sourceIds.has(source.id)) errors.push(`invalid or duplicate source ${source.id}`);
    sourceIds.add(source.id);
    if (!/^https:\/\//.test(source.url)) errors.push(`source ${source.id} must use https`);
    if (!source.title?.trim() || !source.note?.trim()) errors.push(`source ${source.id} needs title and note`);
  }
  for (const node of scenario.nodes) {
    if (!validId(node.id) || nodeIds.has(node.id)) errors.push(`invalid or duplicate node ${node.id}`);
    nodeIds.add(node.id);
  }
  if (!nodeIds.has(scenario.startNodeId)) errors.push("start node missing");
  for (const node of scenario.nodes) {
    if (!STAGES.includes(node.stage)) errors.push(`invalid stage in ${node.id}`);
    if (!node.title?.trim() || !node.text?.trim() || !node.constraints?.trim()) errors.push(`incomplete node ${node.id}`);
    if (!Array.isArray(node.choices) || node.choices.length < 2 || node.choices.length > 3) errors.push(`node ${node.id} needs 2-3 choices`);
    const choiceIds = new Set<string>();
    for (const choice of node.choices ?? []) {
      if (!validId(choice.id) || choiceIds.has(choice.id)) errors.push(`invalid or duplicate choice in ${node.id}`);
      choiceIds.add(choice.id);
      if (!choice.text?.trim() || !choice.explanation?.trim()) errors.push(`incomplete choice ${choice.id}`);
      if (choice.nextNodeId !== null && !nodeIds.has(choice.nextNodeId)) errors.push(`missing next node ${choice.nextNodeId}`);
      if (choice.nextNodeId === null && node.stage !== "night") errors.push(`early ending in ${node.id}`);
      if (choice.nextNodeId === null && !choice.nextAction?.trim()) errors.push(`choice ${choice.id} needs a next action`);
      if (choice.nextNodeId !== null && choice.nextAction !== undefined) errors.push(`choice ${choice.id} has an action before the ending`);
      if (choice.nextNodeId !== null) {
        const target = scenario.nodes.find((candidate) => candidate.id === choice.nextNodeId);
        if (target && STAGES.indexOf(target.stage) !== STAGES.indexOf(node.stage) + 1) errors.push(`invalid stage transition ${node.id} -> ${target.id}`);
      }
      for (const [metric, value] of Object.entries(choice.effects ?? {})) {
        if (!METRICS.includes(metric as (typeof METRICS)[number]) || !Number.isInteger(value) || Math.abs(value) > 5) errors.push(`invalid effect ${metric} in ${choice.id}`);
      }
      for (const [metric, value] of Object.entries(choice.requires ?? {})) {
        if (!METRICS.includes(metric as (typeof METRICS)[number]) || !Number.isInteger(value) || value < 0 || value > 10) errors.push(`invalid requirement ${metric} in ${choice.id}`);
      }
      if (!Array.isArray(choice.sourceIds) || choice.sourceIds.length === 0) errors.push(`choice ${choice.id} needs a source`);
      for (const sourceId of choice.sourceIds ?? []) if (!sourceIds.has(sourceId)) errors.push(`unknown source ${sourceId}`);
    }
  }
  const seen = new Set<string>();
  const visit = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    const node = scenario.nodes.find((item) => item.id === id);
    for (const choice of node?.choices ?? []) if (choice.nextNodeId) visit(choice.nextNodeId);
  };
  if (nodeIds.has(scenario.startNodeId)) visit(scenario.startNodeId);
  for (const id of nodeIds) if (!seen.has(id)) errors.push(`unreachable node ${id}`);
  if (!scenario.nodes.some((node) => node.stage === "night" && seen.has(node.id))) errors.push("no reachable ending");
  return errors;
}
