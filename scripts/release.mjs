import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { hashScenario, reviewMatchesContent } from "./content-hash.mjs";
import { hashLesson, readLesson, validateLesson } from "./lesson.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const scenarioDir = join(root, "content", "scenarios");
const approvalFile = join(root, "content", "release-approvals.json");

export function validateRelease(scenarios, approvals, appId, lessons = []) {
  const errors = [];
  if (typeof appId !== "string" || !appId.trim() || appId === "touristappid") errors.push("非游客 AppID 未配置");
  const records = approvals?.scenarios;
  if (!Array.isArray(records)) return [...errors, "缺少独立内容签收清单"];
  const expected = new Set(scenarios.map((scenario) => scenario.id));
  for (const scenario of scenarios) {
    if (scenario.reviewStatus !== "approved" || !reviewMatchesContent(scenario)) errors.push(`${scenario.id}: 编辑审核已失效`);
    const matching = records.filter((record) => record?.scenarioId === scenario.id);
    if (matching.length !== 1) { errors.push(`${scenario.id}: 需要一条独立签收记录`); continue; }
    const record = matching[0];
    if (record.contentVersion !== scenario.version || record.contentHash !== hashScenario(scenario)) errors.push(`${scenario.id}: 签收版本或摘要已失效`);
    if (typeof record.reviewer !== "string" || !record.reviewer.trim()
      || record.reviewer.trim().toLocaleLowerCase() === scenario.review?.reviewer?.trim().toLocaleLowerCase()) {
      errors.push(`${scenario.id}: 需要与编辑者不同的具名审核人`);
    }
    if (typeof record.reviewedAt !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(record.reviewedAt) || !Number.isFinite(Date.parse(record.reviewedAt))) {
      errors.push(`${scenario.id}: 缺少有效审核时间`);
    }
    if (record.sourcesChecked !== true || record.rightsChecked !== true) errors.push(`${scenario.id}: 来源与权利未完成签收`);
  }
  for (const record of records) if (!expected.has(record?.scenarioId)) errors.push(`未知情境签收: ${String(record?.scenarioId)}`);
  for (const lesson of lessons) {
    if (lesson.reviewStatus !== "approved" || validateLesson(lesson).length) errors.push(`${lesson.id}: 新课程仍为草稿或编辑审核已失效`);
    const matching = Array.isArray(approvals?.lessons) ? approvals.lessons.filter((record) => record?.lessonId === lesson.id) : [];
    if (matching.length !== 1) { errors.push(`${lesson.id}: 需要一条独立课程签收记录`); continue; }
    const record = matching[0];
    if (record.contentVersion !== lesson.version || record.contentHash !== hashLesson(lesson)) errors.push(`${lesson.id}: 课程签收版本或摘要已失效`);
    if (typeof record.reviewer !== "string" || !record.reviewer.trim() || record.reviewer.trim().toLocaleLowerCase() === lesson.review?.reviewer?.trim().toLocaleLowerCase()) errors.push(`${lesson.id}: 需要与编辑者不同的具名审核人`);
    if (typeof record.reviewedAt !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(record.reviewedAt) || !Number.isFinite(Date.parse(record.reviewedAt))) errors.push(`${lesson.id}: 缺少有效审核时间`);
    if (record.sourcesChecked !== true || record.rightsChecked !== true) errors.push(`${lesson.id}: 来源与权利未完成签收`);
  }
  for (const record of Array.isArray(approvals?.lessons) ? approvals.lessons : []) if (!lessons.some((lesson) => lesson.id === record?.lessonId)) errors.push(`未知课程签收: ${String(record?.lessonId)}`);
  return errors;
}

const scenarioFiles = () => readdirSync(scenarioDir).filter((name) => name.endsWith(".json")).sort();
const scenarios = () => scenarioFiles().map((name) => JSON.parse(readFileSync(join(scenarioDir, name), "utf8")));
const command = process.argv[2];
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  if (command === "packet") {
    const packet = { scenarios: scenarios().map((scenario) => ({
      scenarioId: scenario.id, contentVersion: scenario.version, contentHash: hashScenario(scenario),
      reviewer: "", reviewedAt: "", sourcesChecked: false, rightsChecked: false
    })), lessons: [{ lessonId: readLesson().id, contentVersion: readLesson().version, contentHash: hashLesson(readLesson()),
      reviewer: "", reviewedAt: "", sourcesChecked: false, rightsChecked: false }] };
    process.stdout.write(`${JSON.stringify(packet, null, 2)}\n`);
  } else if (command === "check") {
    const approvals = existsSync(approvalFile) ? JSON.parse(readFileSync(approvalFile, "utf8")) : undefined;
    const config = JSON.parse(readFileSync(join(root, "project.config.json"), "utf8"));
    const errors = validateRelease(scenarios(), approvals, config.appid, [readLesson()]);
    if (errors.length) { process.stderr.write(`${errors.join("\n")}\n`); process.exitCode = 1; }
    else process.stdout.write("内容签收、摘要和非游客 AppID 配置检查通过；AppID 归属仍须在微信公众平台核实，并完成真机、分享与审核。\n");
  } else throw new Error("Usage: node scripts/release.mjs packet|check");
}
