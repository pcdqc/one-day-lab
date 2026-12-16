// Pure offline game engines for the 3 tactile knowledge-play toys in subpackages/play-lab:
// 1. 成语接龙小火车 (Idiom Solitaire Train — powered by all 2,032 offline idioms)
// 2. 小小杠杆天平 (Wooden Lever Balance — real torque physics: weight × peg distance)
// 3. 光影魔法剧场 (Light & Shadow Theater — real geometric light-angle & distance projection)
// Strictly anonymous, offline-first, deterministic, and zero tracking.

import { CORE_CARDS, IDIOM_CARDS, type KnowledgeCard } from './knowledge-graph.ts';

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function stripToneSyllable(py: string): string {
  return py
    .trim()
    .toLowerCase()
    .replace(/[āáǎà]/g, 'a')
    .replace(/[ēéěè]/g, 'e')
    .replace(/[īíǐì]/g, 'i')
    .replace(/[ōóǒò]/g, 'o')
    .replace(/[ūúǔù]/g, 'u')
    .replace(/[ǖǘǚǜü]/g, 'v');
}

// ============================================================================
// 1. 成语接龙小火车 (IDIOM SOLITAIRE WOODEN TRAIN)
// ============================================================================

export type TrainOption = {
  id: string;
  title: string;
  pinyin: string;
  memoryLine: string;
  correct: boolean;
  matchType: 'exact' | 'homophone' | 'decoy';
};

export type TrainStep = {
  prevCard: KnowledgeCard;
  tailChar: string;
  tailPinyin: string;
  tailSyllable: string;
  answerCard: KnowledgeCard;
  matchType: 'exact' | 'homophone';
  options: TrainOption[];
};

export type TrainRoute = {
  startCard: KnowledgeCard;
  steps: TrainStep[];
  allCards: KnowledgeCard[];
};

type IndexedIdiom = {
  card: KnowledgeCard;
  headChar: string;
  tailChar: string;
  headPinyin: string;
  tailPinyin: string;
  headSyl: string;
  tailSyl: string;
  priority: number;
};

let cachedIndex: {
  all: IndexedIdiom[];
  byHeadChar: Map<string, IndexedIdiom[]>;
  byHeadSyl: Map<string, IndexedIdiom[]>;
  starters: IndexedIdiom[];
} | null = null;

function getSolitaireIndex() {
  if (cachedIndex) return cachedIndex;
  const coreSet = new Set(CORE_CARDS.map(c => c.id));
  const all: IndexedIdiom[] = [];
  const byHeadChar = new Map<string, IndexedIdiom[]>();
  const byHeadSyl = new Map<string, IndexedIdiom[]>();

  for (let i = 0; i < IDIOM_CARDS.length; i++) {
    const card = IDIOM_CARDS[i];
    if (!card.chars || !card.pinyin) continue;
    const syls = card.pinyin.trim().split(/\s+/);
    if (syls.length !== 4) continue;
    const item: IndexedIdiom = {
      card,
      headChar: card.chars[0],
      tailChar: card.chars[3],
      headPinyin: syls[0],
      tailPinyin: syls[3],
      headSyl: stripToneSyllable(syls[0]),
      tailSyl: stripToneSyllable(syls[3]),
      priority: coreSet.has(card.id) ? 3 : i < 280 ? 2 : 1,
    };
    all.push(item);
    const hc = byHeadChar.get(item.headChar) ?? [];
    hc.push(item);
    byHeadChar.set(item.headChar, hc);
    const hs = byHeadSyl.get(item.headSyl) ?? [];
    hs.push(item);
    byHeadSyl.set(item.headSyl, hs);
  }

  // Prefer familiar idioms that have at least 2 outgoing chain targets
  const starters = all.filter(it => (byHeadSyl.get(it.tailSyl)?.length ?? 0) >= 2 && it.priority >= 2);
  cachedIndex = { all, byHeadChar, byHeadSyl, starters: starters.length ? starters : all };
  return cachedIndex;
}

/** Build a guaranteed-solvable N-carriage idiom train route with 3 non-ambiguous wooden rail-car choices per step. */
export function buildTrainRoute(seed: number, stepCount = 4): TrainRoute {
  const idx = getSolitaireIndex();
  const s = Math.abs(Math.floor(seed)) + 1;

  // Try deterministic starter slots until a full chain of `stepCount` steps succeeds
  for (let attempt = 0; attempt < 40; attempt++) {
    const startIdx = hashSeed(`train-start:${s}:${attempt}`) % idx.starters.length;
    const start = idx.starters[startIdx];
    const usedIds = new Set<string>([start.card.id]);
    const steps: TrainStep[] = [];
    let cur = start;
    let ok = true;

    for (let step = 0; step < stepCount; step++) {
      const exactCandidates = (idx.byHeadChar.get(cur.tailChar) ?? []).filter(c => !usedIds.has(c.card.id));
      const homoCandidates = (idx.byHeadSyl.get(cur.tailSyl) ?? []).filter(
        c => !usedIds.has(c.card.id) && c.headChar !== cur.tailChar,
      );

      let chosen: IndexedIdiom | null = null;
      let matchType: 'exact' | 'homophone' = 'exact';
      // Pick candidate that ALSO has outgoing continuations if not the last step
      const pickBest = (pool: IndexedIdiom[]): IndexedIdiom | null => {
        if (!pool.length) return null;
        const sorted = [...pool].sort((a, b) => {
          const aCont = step < stepCount - 1 && (idx.byHeadSyl.get(a.tailSyl)?.length ?? 0) >= 2 ? 1 : 0;
          const bCont = step < stepCount - 1 && (idx.byHeadSyl.get(b.tailSyl)?.length ?? 0) >= 2 ? 1 : 0;
          if (bCont !== aCont) return bCont - aCont;
          if (b.priority !== a.priority) return b.priority - a.priority;
          return hashSeed(`pick:${s}:${step}:${a.card.id}`) - hashSeed(`pick:${s}:${step}:${b.card.id}`);
        });
        return sorted[0];
      };

      // Mix exact matches (preferred) and homophone matches naturally
      if (exactCandidates.length > 0) {
        chosen = pickBest(exactCandidates);
        matchType = 'exact';
      } else if (homoCandidates.length > 0) {
        chosen = pickBest(homoCandidates);
        matchType = 'homophone';
      }

      if (!chosen) {
        ok = false;
        break;
      }

      usedIds.add(chosen.card.id);

      // Build 2 plausible, unambiguous decoys whose head syllable does NOT match cur.tailSyl
      const decoys: IndexedIdiom[] = [];
      const decoyUsed = new Set<string>([...usedIds]);
      const decoyBase = hashSeed(`decoy:${s}:${step}:${chosen.card.id}`);
      for (let t = 0; t < 60 && decoys.length < 2; t++) {
        const cand = idx.starters[(decoyBase + t * 17) % idx.starters.length];
        if (!decoyUsed.has(cand.card.id) && cand.headSyl !== cur.tailSyl && cand.headChar !== cur.tailChar) {
          decoyUsed.add(cand.card.id);
          decoys.push(cand);
        }
      }
      if (decoys.length < 2) {
        for (let t = 0; t < idx.all.length && decoys.length < 2; t++) {
          const cand = idx.all[(decoyBase + t * 31) % idx.all.length];
          if (!decoyUsed.has(cand.card.id) && cand.headSyl !== cur.tailSyl && cand.headChar !== cur.tailChar) {
            decoyUsed.add(cand.card.id);
            decoys.push(cand);
          }
        }
      }

      const rawOptions: TrainOption[] = [
        {
          id: chosen.card.id,
          title: chosen.card.title,
          pinyin: chosen.card.pinyin ?? '',
          memoryLine: chosen.card.memoryLine,
          correct: true,
          matchType,
        },
        ...decoys.map(d => ({
          id: d.card.id,
          title: d.card.title,
          pinyin: d.card.pinyin ?? '',
          memoryLine: d.card.memoryLine,
          correct: false,
          matchType: 'decoy' as const,
        })),
      ];
      rawOptions.sort((a, b) => hashSeed(`opt:${s}:${step}:${a.id}`) - hashSeed(`opt:${s}:${step}:${b.id}`));

      steps.push({
        prevCard: cur.card,
        tailChar: cur.tailChar,
        tailPinyin: cur.tailPinyin,
        tailSyllable: cur.tailSyl,
        answerCard: chosen.card,
        matchType,
        options: rawOptions,
      });
      cur = chosen;
    }

    if (ok && steps.length === stepCount) {
      return {
        startCard: start.card,
        steps,
        allCards: [start.card, ...steps.map(st => st.answerCard)],
      };
    }
  }

  throw new Error('Failed to build solvable idiom train route');
}

// ============================================================================
// 2. 小小杠杆天平 (WOODEN LEVER BALANCE PHYSICS)
// ============================================================================

export type AnimalKind = 'duck' | 'bunny' | 'cat' | 'bear' | 'elephant';

export type LeverToken = {
  id: string;
  kind: AnimalKind;
  name: string;
  weight: number;
};

export type PegPlacement = {
  peg: 1 | 2 | 3 | 4;
  kind: AnimalKind;
  name: string;
  weight: number;
};

export type LeverLevel = {
  id: number;
  title: string;
  prompt: string;
  leftItems: readonly PegPlacement[];
  tray: readonly LeverToken[];
  hint: string;
  takeaway: string;
  knowledgeId: string;
  highlightPeg?: 1 | 2 | 3 | 4;
};

export const ANIMAL_META: Readonly<Record<AnimalKind, { name: string; defaultWeight: number }>> = {
  duck: { name: '小鸭', defaultWeight: 2 },
  bunny: { name: '小兔', defaultWeight: 3 },
  cat: { name: '小猫', defaultWeight: 4 },
  bear: { name: '小熊', defaultWeight: 6 },
  elephant: { name: '小象', defaultWeight: 6 },
};

function makeTray(kinds: readonly AnimalKind[]): LeverToken[] {
  return kinds.map((kind, i) => ({
    id: `${kind}-${i}`,
    kind,
    name: ANIMAL_META[kind].name,
    weight: ANIMAL_META[kind].defaultWeight,
  }));
}

export const LEVER_LEVELS: readonly LeverLevel[] = [
  {
    id: 1,
    title: '对称平衡',
    prompt: '小鸭坐在左边 2 号格，把另一只小鸭放到右边几号格就能稳稳平衡？',
    leftItems: [{ peg: 2, kind: 'duck', name: '小鸭', weight: 2 }],
    tray: makeTray(['duck', 'bunny', 'cat']),
    hint: '重量一样时，离中间支点的格数也一样就能平衡哦！',
    takeaway: '重量相同、离支点距离相同，左右力矩相等，木梁稳稳水平！',
    knowledgeId: 'sci-lever-power',
    highlightPeg: 2,
  },
  {
    id: 2,
    title: '轻巧借远距',
    prompt: '左边 1 号格坐着小猫（4），怎么用更轻的小鸭（2）把木梁压平？',
    leftItems: [{ peg: 1, kind: 'cat', name: '小猫', weight: 4 }],
    tray: makeTray(['duck', 'bunny', 'bear']),
    hint: '小鸭只有小猫一半重，往外多挪一倍距离（2 号格）试试看！',
    takeaway: '重量减半、距离加倍，照样能压平！这就是省力杠杆的秘密。',
    knowledgeId: 'sci-lever-power',
    highlightPeg: 2,
  },
  {
    id: 3,
    title: '小兔翘小象',
    prompt: '小象（6）坐左边 2 号格，放一只轻小兔（3）在右边几号格能把木梁压平？',
    leftItems: [{ peg: 2, kind: 'elephant', name: '小象', weight: 6 }],
    tray: makeTray(['duck', 'bunny', 'cat', 'bear']),
    hint: '左边是 6 × 2 = 12；小兔重 3，放在最远的 4 号格刚好 3 × 4 = 12！',
    takeaway: '离支点越远动力臂越长，轻巧小兔也能“举重若轻”翘起小象！',
    knowledgeId: 'idiom-ju-zhong-ruo-qing',
    highlightPeg: 4,
  },
  {
    id: 4,
    title: '一题多解',
    prompt: '小熊（6）坐在左边 1 号格，右边用小鸭（2）或小兔（3）都可以让天平平衡！',
    leftItems: [{ peg: 1, kind: 'bear', name: '小熊', weight: 6 }],
    tray: makeTray(['duck', 'bunny', 'cat']),
    hint: '左边力矩是 6 × 1 = 6：小兔（3）放 2 号格，或者小鸭（2）放 3 号格都行！',
    takeaway: '同一份力矩可以有多种搭配，动脑筋就能发现不同好办法！',
    knowledgeId: 'idiom-quan-heng-li-bi',
  },
  {
    id: 5,
    title: '双伙伴齐心',
    prompt: '小象（6）坐到了左边 3 号格！右边放两位小伙伴联手才能让木梁水平。',
    leftItems: [{ peg: 3, kind: 'elephant', name: '小象', weight: 6 }],
    tray: makeTray(['duck', 'bunny', 'cat', 'bear']),
    hint: '左边是 6 × 3 = 18：试试把小熊（6）放 2 号格（12），再放一只小兔（3）到 2 号格或小鸭（2）到 3 号格！',
    takeaway: '多个重物放在同一边时，力矩可以直接相加，齐心协力稳平衡！',
    knowledgeId: 'cul-steelyard',
  },
  {
    id: 6,
    title: '左边两伙伴',
    prompt: '左边 1 号格有小猫（4）、2 号格有小鸭（2），右边怎么摆出同样力矩？',
    leftItems: [
      { peg: 1, kind: 'cat', name: '小猫', weight: 4 },
      { peg: 2, kind: 'duck', name: '小鸭', weight: 2 },
    ],
    tray: makeTray(['duck', 'bunny', 'cat', 'bear']),
    hint: '先算左边总力矩：4×1 + 2×2 = 8；右边放小猫（4）到 2 号格，或小鸭（2）到 4 号格！',
    takeaway: '先把左边每个小伙伴的“重量 × 格数”加起来，再在右边凑出同总数！',
    knowledgeId: 'sci-lever-power',
  },
  {
    id: 7,
    title: '凑出十六',
    prompt: '小猫（4）坐最远的左边 4 号格（力矩 16），托盘里没有小猫，试试组合摆平！',
    leftItems: [{ peg: 4, kind: 'cat', name: '小猫', weight: 4 }],
    tray: makeTray(['duck', 'bunny', 'bear']),
    hint: '试试小熊（6）放 2 号格（12），还差 4，把小鸭（2）放 2 号格或放一只在 2 号格？每个孔只能放 1 只，试试小兔（3）放 4 号格（12）+ 小鸭（2）放 2 号格（4）！',
    takeaway: '灵活拆分目标数（16 = 12 + 4），像曹冲称象一样化整为零！',
    knowledgeId: 'cul-caochong',
  },
  {
    id: 8,
    title: '古人杆秤',
    prompt: '左边 1 号格挂大象（8）加 3 号格小鸭（2），调出总力矩 14 找准定盘星！',
    leftItems: [
      { peg: 1, kind: 'elephant', name: '小象', weight: 8 },
      { peg: 3, kind: 'duck', name: '小鸭', weight: 2 },
    ],
    tray: makeTray(['duck', 'bunny', 'cat', 'bear']),
    hint: '左边是 8×1 + 2×3 = 14：右边放小熊（6）在 2 号格（12）+ 小鸭（2）在 1 号格（2）刚好 14！',
    takeaway: '古人杆秤靠挪动小秤砣找到“定盘星”，让不等臂杠杆公平称重！',
    knowledgeId: 'cul-steelyard',
  },
  {
    id: 9,
    title: '小巧胜大重',
    prompt: '大象（8）坐在左边 2 号格（力矩 16），请只用轻伙伴在右边凑出平衡！',
    leftItems: [{ peg: 2, kind: 'elephant', name: '小象', weight: 8 }],
    tray: makeTray(['duck', 'bunny', 'cat']),
    hint: '小猫（4）放最远的 4 号格刚好 4×4 = 16，或者小猫（4）放 3 号格 + 小鸭（2）放 2 号格！',
    takeaway: '“权”是秤砣，“衡”是秤杆，巧用远端力臂就能以小博大！',
    knowledgeId: 'idiom-quan-heng-li-bi',
  },
  {
    id: 10,
    title: '巧称大象终极关',
    prompt: '终极挑战！大象（8）坐左边 3 号格（力矩 24），让黄铜定盘星回到正中央！',
    leftItems: [{ peg: 3, kind: 'elephant', name: '小象', weight: 8 }],
    tray: makeTray(['duck', 'bunny', 'cat', 'bear']),
    hint: '左边 8×3 = 24：把小熊（6）放在最远的 4 号格，或者小熊（6）放 3 号格 + 小兔（3）放 2 号格！',
    takeaway: '你已经完全掌握了杠杆原理：重量 × 格距，左右相等就平衡！',
    knowledgeId: 'cul-caochong',
  },
];

export type LeverPhysicsState = {
  leftTorque: number;
  rightTorque: number;
  diff: number;
  balanced: boolean;
  beamAngleDeg: number;
  pointerAngleDeg: number;
};

export function computeLeverPhysics(
  leftItems: readonly PegPlacement[],
  rightItems: readonly PegPlacement[],
): LeverPhysicsState {
  const leftTorque = leftItems.reduce((sum, it) => sum + it.weight * it.peg, 0);
  const rightTorque = rightItems.reduce((sum, it) => sum + it.weight * it.peg, 0);
  const diff = rightTorque - leftTorque;
  const balanced = rightItems.length > 0 && diff === 0;
  const beamAngleDeg = Math.max(-13, Math.min(13, Number((diff * 1.15).toFixed(1))));
  const pointerAngleDeg = Math.max(-32, Math.min(32, Number((diff * 3.0).toFixed(1))));
  return { leftTorque, rightTorque, diff, balanced, beamAngleDeg, pointerAngleDeg };
}

/** Verify whether a level has at least one valid right-side placement (at most 1 token per peg). */
export function hasLeverSolution(level: LeverLevel): boolean {
  const target = level.leftItems.reduce((sum, it) => sum + it.weight * it.peg, 0);
  const tokens = level.tray;
  const usedPeg = [false, false, false, false, false];
  function dfs(idx: number, acc: number, placed: number): boolean {
    if (acc === target && placed > 0) return true;
    if (idx >= tokens.length || acc > target) return false;
    // Option A: skip this token
    if (dfs(idx + 1, acc, placed)) return true;
    // Option B: place on any free peg 1..4
    for (let peg = 1; peg <= 4; peg++) {
      if (usedPeg[peg]) continue;
      usedPeg[peg] = true;
      if (dfs(idx + 1, acc + tokens[idx].weight * peg, placed + 1)) {
        usedPeg[peg] = false;
        return true;
      }
      usedPeg[peg] = false;
    }
    return false;
  }
  return dfs(0, 0, 0);
}

/** Generate an endless solvable random lever challenge after Level 10. */
export function generateEndlessLeverLevel(seed: number): LeverLevel {
  const s = Math.abs(Math.floor(seed)) + 11;
  const tray = makeTray(['duck', 'bunny', 'cat', 'bear']);
  const presets: readonly { peg: 1 | 2 | 3 | 4; kind: AnimalKind; weight: number }[] = [
    { peg: 2, kind: 'cat', weight: 4 },
    { peg: 3, kind: 'cat', weight: 4 },
    { peg: 2, kind: 'bear', weight: 6 },
    { peg: 3, kind: 'bear', weight: 6 },
    { peg: 2, kind: 'elephant', weight: 8 },
    { peg: 3, kind: 'elephant', weight: 8 },
    { peg: 4, kind: 'bunny', weight: 3 },
  ];
  const pick = presets[hashSeed(`endless-lever:${s}`) % presets.length];
  const target = pick.weight * pick.peg;
  return {
    id: s,
    title: '自由力矩挑战',
    prompt: `${ANIMAL_META[pick.kind].name}（${pick.weight}）坐左边 ${pick.peg} 号格（力矩 ${target}），在右边摆出平衡吧！`,
    leftItems: [{ peg: pick.peg, kind: pick.kind, name: ANIMAL_META[pick.kind].name, weight: pick.weight }],
    tray,
    hint: `目标总力矩是 ${target}，记住“重量 × 格数”，可以 1 只也可以 2 只小伙伴联手哦！`,
    takeaway: `左右力矩都等于 ${target}！你已经能心算杠杆平衡啦！`,
    knowledgeId: s % 2 === 0 ? 'sci-lever-power' : 'cul-steelyard',
  };
}

// ============================================================================
// 3. 光影魔法剧场 (LIGHT & SHADOW PUPPET OPTICS THEATER)
// ============================================================================

export type SunAngleMeta = {
  index: 0 | 1 | 2 | 3 | 4;
  label: string;
  sundialHour: string;
  lampLeftPct: number;
  lampTopPct: number;
  rayRotateDeg: number;
  direction: 'left' | 'center' | 'right';
  lengthFactor: number;
};

export type DistMeta = {
  index: 0 | 1 | 2;
  label: string;
  scaleFactor: number;
  puppetScale: number;
};

export const SUN_ANGLES: readonly SunAngleMeta[] = [
  { index: 0, label: '清晨', sundialHour: '辰时 · 早晨', lampLeftPct: 14, lampTopPct: 34, rayRotateDeg: -34, direction: 'right', lengthFactor: 1.55 },
  { index: 1, label: '上午', sundialHour: '巳时 · 上午', lampLeftPct: 30, lampTopPct: 18, rayRotateDeg: -17, direction: 'right', lengthFactor: 0.95 },
  { index: 2, label: '正午', sundialHour: '午时 · 正午', lampLeftPct: 50, lampTopPct: 11, rayRotateDeg: 0, direction: 'center', lengthFactor: 0.42 },
  { index: 3, label: '下午', sundialHour: '未时 · 下午', lampLeftPct: 70, lampTopPct: 18, rayRotateDeg: 17, direction: 'left', lengthFactor: 0.95 },
  { index: 4, label: '傍晚', sundialHour: '申时 · 傍晚', lampLeftPct: 86, lampTopPct: 34, rayRotateDeg: 34, direction: 'left', lengthFactor: 1.55 },
];

export const SHADOW_DISTANCES: readonly DistMeta[] = [
  { index: 0, label: '近灯影大', scaleFactor: 1.32, puppetScale: 1.12 },
  { index: 1, label: '标准', scaleFactor: 1.0, puppetScale: 1.0 },
  { index: 2, label: '远灯影小', scaleFactor: 0.72, puppetScale: 0.88 },
];

export type ShadowProjection = {
  leftPct: number;
  widthPct: number;
  lampLeftPct: number;
  lampTopPct: number;
  rayRotateDeg: number;
  direction: 'left' | 'center' | 'right';
  sundialHour: string;
  puppetScale: number;
  sizeDesc: string;
};

export function computeShadowProjection(
  angleIndex: 0 | 1 | 2 | 3 | 4,
  distIndex: 0 | 1 | 2,
): ShadowProjection {
  const ang = SUN_ANGLES[angleIndex] ?? SUN_ANGLES[2];
  const dist = SHADOW_DISTANCES[distIndex] ?? SHADOW_DISTANCES[1];
  const rawWidth = Math.round(24 * ang.lengthFactor * dist.scaleFactor);
  const widthPct = Math.max(10, Math.min(44, rawWidth));
  let leftPct = 50 - Math.round(widthPct / 2);
  if (ang.direction === 'right') leftPct = 49;
  else if (ang.direction === 'left') leftPct = 51 - widthPct;

  const sizeDesc = widthPct <= 14 ? '缩到最短' : widthPct <= 26 ? '长短适中' : widthPct <= 35 ? '修长明显' : '拉到最长';
  return {
    leftPct,
    widthPct,
    lampLeftPct: ang.lampLeftPct,
    lampTopPct: ang.lampTopPct,
    rayRotateDeg: ang.rayRotateDeg,
    direction: ang.direction,
    sundialHour: ang.sundialHour,
    puppetScale: dist.puppetScale,
    sizeDesc,
  };
}

export type ShadowLevel = {
  id: number;
  title: string;
  prop: 'bamboo' | 'sundial';
  prompt: string;
  startAngle: 0 | 1 | 2 | 3 | 4;
  startDist: 0 | 1 | 2;
  targetAngle: 0 | 1 | 2 | 3 | 4;
  targetDist: 0 | 1 | 2;
  showDistanceControl: boolean;
  takeaway: string;
  knowledgeId: string;
};

export const SHADOW_LEVELS: readonly ShadowLevel[] = [
  {
    id: 1,
    title: '太阳与影子对面站',
    prop: 'bamboo',
    prompt: '早晨太阳从左边升起！把太阳挪到合适位置，让长长影子铺进右侧金色虚线框。',
    startAngle: 3,
    startDist: 1,
    targetAngle: 0,
    targetDist: 1,
    showDistanceControl: false,
    takeaway: '光沿直线传播，太阳在左（东），影子就会朝右（西）拉得长长的！',
    knowledgeId: 'idiom-li-gan-jian-ying',
  },
  {
    id: 2,
    title: '正午最短',
    prop: 'bamboo',
    prompt: '快到中午啦！把小太阳挪到合适的角度，让小竹竿的影子刚好缩进脚底金色虚线框里。',
    startAngle: 0,
    startDist: 1,
    targetAngle: 2,
    targetDist: 1,
    showDistanceControl: false,
    takeaway: '正午太阳高挂头顶，几乎垂直照下来，影子就缩得最短！',
    knowledgeId: 'sci-shadow-length',
  },
  {
    id: 3,
    title: '夕阳斜照',
    prop: 'bamboo',
    prompt: '太阳快落山啦！把太阳挪到右侧低空，让竹竿影子长长地伸向左边！',
    startAngle: 1,
    startDist: 1,
    targetAngle: 4,
    targetDist: 1,
    showDistanceControl: false,
    takeaway: '傍晚太阳贴近西边地平线斜射，影子翻到了东边而且再次拉长！',
    knowledgeId: 'sci-day-night',
  },
  {
    id: 4,
    title: '近灯变巨人',
    prop: 'bamboo',
    prompt: '上午阳光斜照时，怎么把小兔和竹竿的影子变大，刚好填满宽宽的虚线框？',
    startAngle: 1,
    startDist: 2,
    targetAngle: 1,
    targetDist: 0,
    showDistanceControl: true,
    takeaway: '物体离光源越近，挡住的光线角度越大，投出的影子就越巨大！',
    knowledgeId: 'sci-shadow-length',
  },
  {
    id: 5,
    title: '远灯变迷你',
    prop: 'bamboo',
    prompt: '下午太阳斜照，把影子调到合适方向和精巧大小，藏进左侧短虚线框里！',
    startAngle: 0,
    startDist: 0,
    targetAngle: 3,
    targetDist: 2,
    showDistanceControl: true,
    takeaway: '离光源越远，挡住的光锥越窄，影子就会乖乖缩小！',
    knowledgeId: 'idiom-zao-bi-tou-guang',
  },
  {
    id: 6,
    title: '古人日晷 · 午时',
    prop: 'sundial',
    prompt: '欢迎来到古代日晷台！请调动太阳角度，把日晷影针精准对准「午时 · 正午」。',
    startAngle: 4,
    startDist: 1,
    targetAngle: 2,
    targetDist: 1,
    showDistanceControl: false,
    takeaway: '古人没有电子表，全靠观察日晷上太阳影子的角度辨认时辰！',
    knowledgeId: 'cul-sundial',
  },
  {
    id: 7,
    title: '古人日晷 · 辰时',
    prop: 'sundial',
    prompt: '早读时间「辰时」到啦！太阳刚升起，让日晷投出右侧长影报时吧！',
    startAngle: 2,
    startDist: 1,
    targetAngle: 0,
    targetDist: 1,
    showDistanceControl: false,
    takeaway: '“一寸光阴一寸金”里的光阴，原本就是日晷上太阳影子的挪动！',
    knowledgeId: 'idiom-yi-cun-guang-yin',
  },
  {
    id: 8,
    title: '古人日晷 · 申时',
    prop: 'sundial',
    prompt: '放学回家「申时」到啦！挪动太阳，让日晷影针指向西斜的傍晚刻度。',
    startAngle: 1,
    startDist: 1,
    targetAngle: 4,
    targetDist: 1,
    showDistanceControl: false,
    takeaway: '太阳东升西落，日晷影子就像天然时钟指针一样匀速滑过刻度盘！',
    knowledgeId: 'cul-sundial',
  },
  {
    id: 9,
    title: '晨光巨人影',
    prop: 'bamboo',
    prompt: '综合魔法！同时调好「太阳角度」和「灯与木偶距离」，投影出右侧超长巨人影！',
    startAngle: 2,
    startDist: 2,
    targetAngle: 0,
    targetDist: 0,
    showDistanceControl: true,
    takeaway: '低角度斜照 + 靠近光源 = 超级修长的皮影巨人！回家拿手电筒试试看！',
    knowledgeId: 'idiom-li-gan-jian-ying',
  },
  {
    id: 10,
    title: '迷你正午影',
    prop: 'bamboo',
    prompt: '终极魔法！把太阳和距离调到配合最默契的位置，投影出脚底最迷你的小影圈！',
    startAngle: 4,
    startDist: 0,
    targetAngle: 2,
    targetDist: 2,
    showDistanceControl: true,
    takeaway: '头顶直射 + 远离光源 = 最小最圆的影子，你已是光影小魔法师！',
    knowledgeId: 'sci-shadow-length',
  },
];

export function checkShadowMatch(
  level: ShadowLevel,
  angleIndex: 0 | 1 | 2 | 3 | 4,
  distIndex: 0 | 1 | 2,
): { matched: boolean; feedback: string } {
  const angleOk = angleIndex === level.targetAngle;
  const distOk = !level.showDistanceControl || distIndex === level.targetDist;
  if (angleOk && distOk) {
    return { matched: true, feedback: level.takeaway };
  }
  if (!angleOk) {
    const curDir = SUN_ANGLES[angleIndex].direction;
    const wantDir = SUN_ANGLES[level.targetAngle].direction;
    if (curDir !== wantDir) {
      return { matched: false, feedback: '影子方向还没对上哦！记住光沿直线走，影子总躲在太阳对面～' };
    }
    return { matched: false, feedback: '方向对了！再把太阳往高一点或低一点挪一格试试看～' };
  }
  return { matched: false, feedback: '太阳角度已经完全对了！再调一下「灯与木偶距离」让影子大小刚好吻合～' };
}
