import { startStory, resolveStoryRound, availableCards, playCard } from "./story.mjs";
import { makeKitchenTasks, type KitchenTask } from "../kitchen.ts";
export { startStory, resolveStoryRound, availableCards, playCard };
export type Age =
  | "baby"
  | "toddler"
  | "preschool"
  | "primary"
  | "junior"
  | "teen"
  | "adult";
export type Role = "parent" | "grandparent" | "caregiver";
export type Game = "kitchen" | "train" | "garden";
export interface Option {
  id: string;
  text: string;
  feedback: string;
}
export interface ContrastItem {
  questionId: string;
  condition: string;
  action: string;
}
export interface ContrastPilot {
  id: "recall" | "example";
  knowledgeId: string;
  title: string;
  items: ContrastItem[];
  summary: string;
}
export interface Unit {
  questionId?: string;
  knowledgeId?: string;
  scenarioId?: string;
  id: string;
  version: number;
  age: Age;
  topic: string;
  title: string;
  claim: string;
  action: string;
  boundary: string;
  sourceIds: string[];
  locator: string;
  evidence: string;
  question: string;
  options: Option[];
  answer: string;
  supports?: { sourceId: string; locator: string; relationship: string; summary: string; boundary: string }[];
}
export type PlayPlan = "shared" | "turns";
export interface Card {
  id: string;
  style: string;
  label: string;
  cost: number;
  space: number;
  progress: number;
  feedback: string;
  lowSpaceFeedback: string;
  lowTimeFeedback: string;
  setPlayPlan?: PlayPlan;
}
export interface RoundContent {
  scene: string;
  openScene: string;
  tightScene: string;
  options: Card[];
}
export type Round = RoundContent | { variants: (RoundContent & { when: PlayPlan })[] };
export interface Story {
  id: string;
  age: Age;
  title: string;
  goal: string;
  unitIds: string[];
  sourceIds: string[];
  rounds: Round[];
  playPlanValues?: PlayPlan[];
}
export interface StoryRun {
  storyId: string;
  version: number;
  turn: number;
  time: number;
  space: number;
  progress: number;
  last: string;
  playPlan?: PlayPlan;
  log: { cardId: string; label: string; feedback: string }[];
}
export const GAMES: Game[] = ["kitchen", "train", "garden"];
export const AGES: Age[] = [
  "baby",
  "toddler",
  "preschool",
  "primary",
  "junior",
  "teen",
  "adult",
];
export function storyEnding(run: StoryRun): { title: string; text: string } {
  if (run.progress >= 5)
    return {
      title: "一起向前了一步",
      text: "这次你推进了眼前的事。回看一下，哪些部分可以再交还给对方？",
    };
  if (run.space >= 4)
    return {
      title: "留出了回应的空间",
      text: "这一路你更重视留出回应时间。回看最后的信号，再决定继续、调整安排，还是结束活动。",
    };
  return {
    title: "先停一停，换条路线",
    text: "这次既有赶时间，也有没说清的地方。可以回看回应，试试另一种安排。",
  };
}
export function restoreStory(
  story: Story,
  version: number,
  raw: unknown,
): StoryRun | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as StoryRun;
  if (
    r.storyId !== story.id ||
    r.version !== version ||
    !Array.isArray(r.log) ||
    r.log.length > 4
  )
    return null;
  let replay = startStory(story, version);
  try {
    for (const entry of r.log) {
      const c = availableCards(story, replay).find(
        (c) => c.id === entry.cardId,
      );
      if (!c) return null;
      replay = playCard(story, replay, c.id);
    }
    return replay;
  } catch {
    return null;
  }
}
export function rng(seed: number) {
  let x = seed >>> 0 || 1;
  return () => {
    x = (Math.imul(1664525, x) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}
export function shuffled<T>(values: readonly T[], seed: number): T[] {
  const out = [...values],
    random = rng(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
export interface Task {
  id: string;
  game: Game;
  target: number;
  visual: string[];
  gapIndex?: number; // train only: one empty slot in the complete visual sequence
  options: string[];
  answer: string;
  reference: string;
  symbol: string;
  kitchen?: KitchenTask;
}
const WORDS = [
  { word: "山", symbol: "⛰" },
  { word: "水", symbol: "💧" },
  { word: "日", symbol: "☀" },
  { word: "月", symbol: "☾" },
  { word: "木", symbol: "🌳" },
];
export function makeTasks(game: Game, level: number, seed: number, kitchenRules: 1 | 2 = 1): Task[] {
  if (game === "kitchen" && kitchenRules !== 1 && kitchenRules !== 2) return [];
  if (game === "kitchen" && kitchenRules === 2) return makeKitchenTasks(level, seed).map((kitchen, index) => ({
    id: `k${index}`, game: "kitchen", target: 0, visual: [], options: [], answer: "", reference: "", symbol: "🍎", kitchen,
  }));
  const safeLevel = [1, 2, 3].includes(level) ? level : 1;
  const random = rng(seed);
  const words = shuffled(WORDS, seed);
  return Array.from({ length: 5 }, (_, i) => {
    if (game === "kitchen") {
      const max = safeLevel === 1 ? 3 : safeLevel === 2 ? 5 : 10;
      const target = 1 + Math.floor(random() * max);
      return {
        id: `k${i}`,
        game,
        target,
        visual: Array(target).fill("●"),
        options: [],
        answer: String(target),
        reference: "",
        symbol: ["🍎", "🍓", "🍊"][i % 3],
      };
    }
    if (game === "train") {
      const patterns = [
        ["●", "▲"],
        ["●", "●", "▲"],
        ["●", "▲", "■"],
      ];
      const shift = Math.floor(random() * 3);
      const shapes = ["●", "▲", "■"];
      const pattern = patterns[safeLevel - 1].map(
        (v) => shapes[(shapes.indexOf(v) + shift) % 3],
      );
      // First puzzle continues the train; later puzzles cover the whole group.
      // This schedule consumes no RNG calls, preserving shape/option ordering.
      const gapIndex = (pattern.length === 2 ? [4, 3, 2, 3, 4] : [6, 4, 5, 3, 5])[i];
      const visual = Array.from(
        { length: pattern.length * 2 + 1 },
        (_, n) => n === gapIndex ? "" : pattern[n % pattern.length],
      );
      return {
        id: `t${i}`,
        game,
        target: 0,
        visual,
        gapIndex,
        options: shuffled(["●", "▲", "■"], seed + i),
        answer: pattern[gapIndex % pattern.length],
        reference: "",
        symbol: "🚂",
      };
    }
    const item = words[i];
    return {
      id: `g${i}`,
      game,
      target: 0,
      visual: [],
      options: shuffled(
        [
          item.word,
          ...words
            .filter((w) => w.word !== item.word)
            .slice(0, 2)
            .map((w) => w.word),
        ],
        seed + i,
      ),
      answer: item.word,
      reference: item.word,
      symbol: item.symbol,
    };
  });
}
export type Invite =
  | { game: Game; level: number; seed: number; kitchenRules?: never }
  | { game: "kitchen"; level: number; seed: number; kitchenRules: 2 };
export function parseInvite(
  value: unknown,
  version: number,
): Invite | null {
  if (typeof value !== "string" || value.length > 45) return null;
  const m = /^(\d+)\.(kitchen|train|garden)\.([123])\.([1-9]\d{0,8})(?:\.(k2))?$/.exec(
    value,
  );
  if (!m || Number(m[1]) !== version) return null;
  if (m[5]) return m[2] === "kitchen" ? { game: "kitchen", level: Number(m[3]), seed: Number(m[4]), kitchenRules: 2 } : null;
  return { game: m[2] as Game, level: Number(m[3]), seed: Number(m[4]) };
}
export function formatInvite(invite: Invite, version: number): string | null {
  if (!invite || typeof invite !== "object" || Array.isArray(invite) ||
    !Number.isSafeInteger(version) || version < 1 || !GAMES.includes(invite.game) ||
    ![1, 2, 3].includes(invite.level) || !Number.isSafeInteger(invite.seed) || invite.seed < 1 || invite.seed > 999999999 ||
    (invite.kitchenRules !== undefined && (invite.game !== "kitchen" || invite.kitchenRules !== 2))) return null;
  const value = `${version}.${invite.game}.${invite.level}.${invite.seed}${invite.kitchenRules === 2 ? ".k2" : ""}`;
  return parseInvite(value, version) ? value : null;
}
export interface Budget {
  used: number;
  active: number | null;
  restUntil: number;
}
export function tickBudget(b: Budget, now: number, limit: number): Budget {
  const used =
    Math.max(0, b.used) + (b.active === null ? 0 : Math.max(0, now - b.active));
  if (b.restUntil > 0 && now >= b.restUntil)
    return { used: 0, active: null, restUntil: 0 };
  if (used >= limit && b.restUntil === 0)
    return { used: limit, active: null, restUntil: now + 10 * 60_000 };
  return {
    used: Math.min(used, limit),
    active: b.active === null ? null : now,
    restUntil: b.restUntil,
  };
}
