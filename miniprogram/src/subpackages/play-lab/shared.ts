import {
  emptyKnowledgeState,
  getCard,
  markCardExplored,
  pickCalmRecommendations,
  recordAtlasQuiz,
  summarizeKnowledge,
  type KnowledgeCard,
  type KnowledgeState,
} from '../../../../packages/family/knowledge-graph.ts';
import { knowledgeAtlasUrl } from '../../lib/family-runtime.ts';

const KNOWLEDGE_STORAGE_KEY = 'family-knowledge:v1';
const PLAYLAB_STATS_KEY = 'family-playlab:v1';

export type LocalPlayLabStats = {
  version: 1;
  trainTickets: number;
  leverMaxLevel: number;
  shadowMaxLevel: number;
  updatedAt: number;
};

function readPlayLabStats(): LocalPlayLabStats {
  try {
    const raw = wx.getStorageSync(PLAYLAB_STATS_KEY) as Partial<LocalPlayLabStats> | undefined;
    if (!raw || raw.version !== 1) return { version: 1, trainTickets: 0, leverMaxLevel: 0, shadowMaxLevel: 0, updatedAt: 0 };
    return {
      version: 1,
      trainTickets: typeof raw.trainTickets === 'number' && raw.trainTickets >= 0 ? Math.floor(raw.trainTickets) : 0,
      leverMaxLevel: typeof raw.leverMaxLevel === 'number' && raw.leverMaxLevel >= 0 ? Math.floor(raw.leverMaxLevel) : 0,
      shadowMaxLevel: typeof raw.shadowMaxLevel === 'number' && raw.shadowMaxLevel >= 0 ? Math.floor(raw.shadowMaxLevel) : 0,
      updatedAt: typeof raw.updatedAt === 'number' && raw.updatedAt >= 0 ? Math.floor(raw.updatedAt) : 0,
    };
  } catch {
    return { version: 1, trainTickets: 0, leverMaxLevel: 0, shadowMaxLevel: 0, updatedAt: 0 };
  }
}

function writePlayLabStats(next: LocalPlayLabStats): void {
  try { wx.setStorageSync(PLAYLAB_STATS_KEY, next); } catch { /* ignore quota */ }
}

export function recordTrainTicket(): void {
  const cur = readPlayLabStats();
  writePlayLabStats({ ...cur, trainTickets: cur.trainTickets + 1, updatedAt: Date.now() });
}

export function recordLeverProgress(levelId: number): void {
  const cur = readPlayLabStats();
  const capped = Math.min(10, Math.max(0, Math.floor(levelId)));
  if (capped <= cur.leverMaxLevel) return;
  writePlayLabStats({ ...cur, leverMaxLevel: capped, updatedAt: Date.now() });
}

export function recordShadowProgress(levelId: number): void {
  const cur = readPlayLabStats();
  const capped = Math.min(10, Math.max(0, Math.floor(levelId)));
  if (capped <= cur.shadowMaxLevel) return;
  writePlayLabStats({ ...cur, shadowMaxLevel: capped, updatedAt: Date.now() });
}

export function localDayStamp(now = Date.now()): string {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function readKnowledgeState(): KnowledgeState {
  try {
    const raw = wx.getStorageSync(KNOWLEDGE_STORAGE_KEY) as { version?: unknown; cards?: Record<string, Record<string, unknown>> } | undefined;
    if (!raw || raw.version !== 1 || !raw.cards || typeof raw.cards !== 'object') return emptyKnowledgeState();
    const cards: KnowledgeState['cards'] = {};
    for (const [id, v] of Object.entries(raw.cards)) {
      if (!v || typeof v !== 'object') continue;
      cards[id] = {
        level: v.level === 2 ? 2 : v.level === 1 ? 1 : 0,
        seen: typeof v.seen === 'number' && v.seen >= 0 ? Math.floor(v.seen) : 0,
        streak: typeof v.streak === 'number' && v.streak >= 0 ? Math.floor(v.streak) : 0,
        wrong: typeof v.wrong === 'number' && v.wrong >= 0 ? Math.floor(v.wrong) : 0,
        lastDay: typeof v.lastDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.lastDay) ? v.lastDay : '',
      };
    }
    return { version: 1, cards };
  } catch {
    return emptyKnowledgeState();
  }
}

export function saveKnowledgeState(state: KnowledgeState): void {
  try {
    wx.setStorageSync(KNOWLEDGE_STORAGE_KEY, state);
  } catch {
    /* ignore storage quota failure */
  }
}

export function lightUpKnowledge(id: string, promoteMastered = false) {
  const day = localDayStamp();
  let state = readKnowledgeState();
  state = promoteMastered
    ? recordAtlasQuiz(state, id, true, day).state
    : markCardExplored(state, id, day);
  saveKnowledgeState(state);
  return { state, summary: summarizeKnowledge(state) };
}

export function lightUpMany(ids: readonly string[]) {
  const day = localDayStamp();
  let state = readKnowledgeState();
  for (const id of ids) {
    state = markCardExplored(state, id, day);
  }
  saveKnowledgeState(state);
  return { state, summary: summarizeKnowledge(state) };
}

export function calmLinkFor(cardId: string): { id: string; title: string; hallLabel: string; reason: string } | null {
  const card = getCard(cardId);
  if (!card) return null;
  const state = readKnowledgeState();
  const rec = pickCalmRecommendations(card, state, 1)[0];
  const target: KnowledgeCard = rec ? rec.card : card;
  const hallLabel =
    target.hall === 'science'
      ? '自然科学馆'
      : target.hall === 'culture'
        ? '历史民俗馆'
        : target.hall === 'emotion'
          ? '情绪沟通馆'
          : '成语汉字馆';
  return {
    id: target.id,
    title: target.title,
    hallLabel,
    reason: rec && rec.reason && !rec.reason.includes(target.title) ? rec.reason : target.memoryLine,
  };
}

export function directKnowledgeCard(cardId: string): { id: string; title: string; hallLabel: string; memoryLine: string } | null {
  const card = getCard(cardId);
  if (!card) return null;
  const hallLabel =
    card.hall === 'science'
      ? '自然科学馆'
      : card.hall === 'culture'
        ? '历史民俗馆'
        : card.hall === 'emotion'
          ? '情绪沟通馆'
          : '成语汉字馆';
  return {
    id: card.id,
    title: card.title,
    hallLabel,
    memoryLine: card.memoryLine,
  };
}

export function openAtlasCard(id?: string) {
  const url = id ? `${knowledgeAtlasUrl}?id=${encodeURIComponent(id)}` : knowledgeAtlasUrl;
  wx.navigateTo({
    url,
    fail: () => wx.showToast({ title: '星图暂未打开，请重试', icon: 'none' }),
  });
}

export function playWoodenCue(
  holder: { _audio: WechatMiniprogram.InnerAudioContext | null },
  enabled: boolean,
  kind: 'tap' | 'win' | 'bump',
) {
  if (!enabled) return;
  try {
    holder._audio ??= wx.createInnerAudioContext();
    holder._audio.stop();
    holder._audio.src =
      kind === 'win'
        ? '/assets/family-audio/melody.wav'
        : kind === 'bump'
          ? '/assets/family-audio/clap.wav'
          : '/assets/family-audio/wave.wav';
    holder._audio.play();
  } catch {
    /* optional sound */
  }
}
