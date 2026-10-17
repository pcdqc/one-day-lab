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
export interface Unit {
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
}
export interface Round {
  scene: string;
  openScene: string;
  tightScene: string;
  options: Card[];
}
export interface Story {
  id: string;
  age: Age;
  title: string;
  goal: string;
  unitIds: string[];
  sourceIds: string[];
  rounds: Round[];
}
export interface StoryRun {
  storyId: string;
  version: number;
  turn: number;
  time: number;
  space: number;
  progress: number;
  last: string;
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
export function startStory(story: Story, version: number): StoryRun {
  return {
    storyId: story.id,
    version,
    turn: 0,
    time: 8,
    space: 2,
    progress: 0,
    last: "",
    log: [],
  };
}
export function availableCards(story: Story, run: StoryRun): Card[] {
  return (story.rounds[run.turn]?.options ?? []).filter(
    (c) => c.style !== run.last,
  );
}
export function playCard(story: Story, run: StoryRun, id: string): StoryRun {
  if (run.storyId !== story.id || run.turn >= story.rounds.length)
    throw Error("本局已结束");
  const card = availableCards(story, run).find((c) => c.id === id);
  if (!card) throw Error("请选当前可用的回应");
  let progress = card.progress;
  let feedback = card.feedback;
  if (card.style === "help" && run.space <= 1) {
    progress = 1;
    feedback = card.lowSpaceFeedback;
  }
  if (card.style === "listen" && run.time <= 2) {
    progress = 0;
    feedback = card.lowTimeFeedback;
  }
  return {
    ...run,
    turn: run.turn + 1,
    time: Math.max(0, run.time - card.cost),
    space: Math.max(0, Math.min(8, run.space + card.space)),
    progress: run.progress + progress,
    last: card.style,
    log: [...run.log, { cardId: card.id, label: card.label, feedback }],
  };
}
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
  options: string[];
  answer: string;
  reference: string;
  symbol: string;
}
const WORDS = [
  { word: "山", symbol: "⛰" },
  { word: "水", symbol: "💧" },
  { word: "日", symbol: "☀" },
  { word: "月", symbol: "☾" },
  { word: "木", symbol: "🌳" },
];
export function makeTasks(game: Game, level: number, seed: number): Task[] {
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
      const length = pattern.length * 2;
      const visual = Array.from(
        { length },
        (_, n) => pattern[n % pattern.length],
      );
      return {
        id: `t${i}`,
        game,
        target: 0,
        visual,
        options: shuffled(["●", "▲", "■"], seed + i),
        answer: pattern[0],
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
export function parseInvite(
  value: unknown,
  version: number,
): { game: Game; level: number; seed: number } | null {
  if (typeof value !== "string" || value.length > 45) return null;
  const m = /^(\d+)\.(kitchen|train|garden)\.([123])\.([1-9]\d{0,8})$/.exec(
    value,
  );
  if (!m || Number(m[1]) !== version) return null;
  return { game: m[2] as Game, level: Number(m[3]), seed: Number(m[4]) };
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
