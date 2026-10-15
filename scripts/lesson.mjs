import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const root = fileURLToPath(new URL("..", import.meta.url));
export const lessonPath = join(root, "content", "lessons", "check-before-deciding.json");
export const readLesson = () => JSON.parse(readFileSync(lessonPath, "utf8"));
export function hashLesson(lesson) {
  const { review: _review, reviewStatus: _status, ...content } = lesson;
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}
export function validReviewedAt(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)
    || !Number.isFinite(Date.parse(value))) return false;
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const calendar = new Date(Date.UTC(year, month - 1, day));
  return calendar.getUTCFullYear() === year && calendar.getUTCMonth() + 1 === month && calendar.getUTCDate() === day;
}
export function validateLesson(lesson) {
  const errors = [];
  const nonempty = (value) => typeof value === "string" && value.trim().length > 0;
  if (!nonempty(lesson?.id) || !Number.isInteger(lesson?.version) || lesson.version < 1) errors.push("lesson id/version invalid");
  if (!["draft", "approved"].includes(lesson?.reviewStatus)) errors.push("lesson reviewStatus invalid");
  for (const key of ["title", "promise", "disclaimer", "principle", "boundary"]) if (!nonempty(lesson?.[key])) errors.push(`lesson ${key} missing`);
  if (!Array.isArray(lesson?.sources) || lesson.sources.length < 1 || lesson.sources.some((source) => !nonempty(source.id) || !nonempty(source.title) || !/^https:\/\//.test(source.url))) errors.push("lesson sources invalid");
  const story = lesson?.story;
  if (!story || !nonempty(story.setup) || !nonempty(story.firstQuestion) || !nonempty(story.secondQuestion)) errors.push("lesson story missing");
  if (lesson?.version >= 2 && (!nonempty(story?.screenshot) || !nonempty(story?.screenshotNote)
    || !Array.isArray(story?.chat) || story.chat.length < 2
    || story.chat.some((message) => !nonempty(message.speaker) || !nonempty(message.text)))) errors.push("lesson chat missing");
  const leads = story?.leads, responses = story?.responses;
  if (!Array.isArray(leads) || leads.length < 2 || new Set(leads.map((item) => item.id)).size !== leads.length || leads.some((item) => !nonempty(item.label) || !nonempty(item.cost) || !nonempty(item.reveal)
    || (lesson.version >= 2 && !nonempty(item.followUp)))) errors.push("lesson leads invalid");
  if (!Array.isArray(responses) || responses.length < 2 || new Set(responses.map((item) => item.id)).size !== responses.length || responses.some((item) => !nonempty(item.label) || !nonempty(item.intent)
    || (lesson.version >= 2 && (!nonempty(item.message) || item.messageByLead && Array.isArray(leads) && leads.some((lead) => !nonempty(item.messageByLead[lead.id])))))) errors.push("lesson responses invalid");
  if (Array.isArray(leads) && Array.isArray(responses)) {
    for (const lead of leads) for (const response of responses) {
      const outcome = story.outcomes?.[lead.id]?.[response.id];
      if (!outcome || ["headline", "result", "takeaway", ...(lesson.version >= 2 ? ["reaction"] : [])].some((key) => !nonempty(outcome[key]))) errors.push(`lesson outcome missing ${lead.id}/${response.id}`);
    }
    if (Object.keys(story.outcomes ?? {}).some((id) => !leads.some((item) => item.id === id))) errors.push("lesson unknown outcome lead");
  }
  const transfer = lesson?.transfer;
  if (!nonempty(transfer?.setup) || !nonempty(transfer?.question) || !Array.isArray(transfer?.options)
    || transfer.options.length < 2 || new Set(transfer.options.map((item) => item.id)).size !== transfer.options.length
    || transfer.options.some((item) => !nonempty(item.label) || !nonempty(item.feedback))
    || transfer.options.filter((item) => item.id === transfer.answerId).length !== 1) errors.push("lesson transfer invalid");
  const practice = lesson?.practice;
  if (!Array.isArray(practice?.cueOptions) || practice.cueOptions.length < 2 || practice.cueOptions.some((item) => !nonempty(item))
    || !nonempty(practice.action) || !nonempty(practice.minimum)) errors.push("lesson practice invalid");
  if (lesson?.reviewStatus === "approved" && (!nonempty(lesson.review?.reviewer)
    || !validReviewedAt(lesson.review?.reviewedAt) || lesson.review?.sourcesChecked !== true
    || lesson.review?.rightsChecked !== true || lesson.review?.contentHash !== hashLesson(lesson))) errors.push("lesson editor review missing or stale");
  return errors;
}
