import {
  emptyKnowledgeState,
  markCardExplored,
  recordAtlasQuiz,
  recordIdiomAttempt,
  summarizeKnowledge,
  type KnowledgeState,
} from '../../../../packages/family/knowledge-graph.ts';
import { leanLaunch } from '../../lib/family-runtime.ts';

export const KNOWLEDGE_STORAGE_KEY = 'family-knowledge:v1';

export function localDayStamp(now = Date.now()): string {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function normalizeState(raw: unknown): KnowledgeState {
  if (!raw || typeof raw !== 'object' || (raw as { version?: unknown }).version !== 1) {
    return emptyKnowledgeState();
  }
  const rawCards = (raw as { cards?: unknown }).cards;
  if (!rawCards || typeof rawCards !== 'object') return emptyKnowledgeState();
  const cards: KnowledgeState['cards'] = {};
  for (const [id, value] of Object.entries(rawCards as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue;
    const v = value as Record<string, unknown>;
    const level = v.level === 2 ? 2 : v.level === 1 ? 1 : 0;
    const seen = typeof v.seen === 'number' && v.seen >= 0 ? Math.floor(v.seen) : 0;
    const streak = typeof v.streak === 'number' && v.streak >= 0 ? Math.floor(v.streak) : 0;
    const wrong = typeof v.wrong === 'number' && v.wrong >= 0 ? Math.floor(v.wrong) : 0;
    const lastDay = typeof v.lastDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.lastDay) ? v.lastDay : '';
    cards[id] = { level, seen, streak, wrong, lastDay };
  }
  return { version: 1, cards };
}

export function readKnowledgeState(): KnowledgeState {
  try {
    return normalizeState(wx.getStorageSync(KNOWLEDGE_STORAGE_KEY));
  } catch {
    return emptyKnowledgeState();
  }
}

export function saveKnowledgeState(state: KnowledgeState): boolean {
  try {
    wx.setStorageSync(KNOWLEDGE_STORAGE_KEY, state);
    return true;
  } catch {
    return false;
  }
}

export function exploreKnowledgeCard(id: string, now = Date.now()) {
  const next = markCardExplored(readKnowledgeState(), id, localDayStamp(now));
  saveKnowledgeState(next);
  return { state: next, summary: summarizeKnowledge(next) };
}

export function submitIdiomAttempt(id: string, correct: boolean, usedHint: boolean, now = Date.now()) {
  const result = recordIdiomAttempt(readKnowledgeState(), id, correct, usedHint, localDayStamp(now));
  saveKnowledgeState(result.state);
  return { ...result, summary: summarizeKnowledge(result.state) };
}

export function submitAtlasQuiz(id: string, correct: boolean, now = Date.now()) {
  const result = recordAtlasQuiz(readKnowledgeState(), id, correct, localDayStamp(now));
  saveKnowledgeState(result.state);
  return { ...result, summary: summarizeKnowledge(result.state) };
}

const IDIOM_ASSETS = leanLaunch ? '/assets/idiom-press' : '/subpackages/idiom-press/assets';

export function hallIconFor(hall: string, radioSky?: string): string {
  if (hall === 'science' && radioSky === 'rain') return '/assets/mood-radio/sky-rain.png';
  if (hall === 'science' && radioSky === 'sun') return '/assets/mood-radio/sky-sun.png';
  if (hall === 'science' && radioSky === 'wind') return '/assets/mood-radio/sky-wind.png';
  if (hall === 'science') return `${IDIOM_ASSETS}/hall-science.png`;
  if (hall === 'culture') return `${IDIOM_ASSETS}/hall-culture.png`;
  if (hall === 'emotion') return '/assets/mood-radio/radio-shell.png';
  return `${IDIOM_ASSETS}/seal-set.png`;
}

export function hallNameFor(hall: string): string {
  if (hall === 'science') return '自然科学馆';
  if (hall === 'culture') return '历史民俗馆';
  if (hall === 'emotion') return '情绪沟通馆';
  return '成语汉字馆';
}

export function hallShortFor(hall: string): string {
  if (hall === 'science') return '科学';
  if (hall === 'culture') return '民俗';
  if (hall === 'emotion') return '电台';
  return '成语';
}
