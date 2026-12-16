import {
  createLocalSyncAdapter,
  createProfileId,
  decodeTransferCode,
  DEFAULT_HOUSE_NAME,
  emptyPlayLabStats,
  encodeTransferCode,
  mergeSnapshots,
  sanitizeHouseName,
  type PlayLabStats,
  type ProfileMeta,
  type SyncAdapter,
  type UnifiedFamilySnapshot,
} from '../../../packages/family/profile-sync.ts';
import type { KnowledgeState } from '../../../packages/family/knowledge-graph.ts';
import type { Age, Role } from '../../../packages/family/src/index.ts';

type FamilyStateLike = {
  role: Role;
  age: Age;
  large: boolean;
  limit: number;
  favorites: string[];
  stickers: string[];
};

export const PROFILE_META_KEY = 'family-profile:v1';
export const PLAYLAB_STATS_KEY = 'family-playlab:v1';
export const KNOWLEDGE_STORAGE_KEY = 'family-knowledge:v1';

export function readProfileMeta(): ProfileMeta {
  try {
    const raw = wx.getStorageSync(PROFILE_META_KEY) as Partial<ProfileMeta> | undefined;
    if (raw && raw.version === 1 && typeof raw.profileId === 'string' && raw.profileId.trim()) {
      return {
        version: 1,
        profileId: raw.profileId.trim(),
        houseName: sanitizeHouseName(raw.houseName),
        updatedAt: typeof raw.updatedAt === 'number' && raw.updatedAt >= 0 ? Math.floor(raw.updatedAt) : 0,
      };
    }
  } catch {
    /* ignore storage error, return read-only default */
  }
  return { version: 1, profileId: '', houseName: DEFAULT_HOUSE_NAME, updatedAt: 0 };
}

export function saveHouseName(rawName: string): { ok: boolean; meta: ProfileMeta } {
  const existing = readProfileMeta();
  const next: ProfileMeta = {
    version: 1,
    profileId: existing.profileId || createProfileId(),
    houseName: sanitizeHouseName(rawName),
    updatedAt: Date.now(),
  };
  try {
    wx.setStorageSync(PROFILE_META_KEY, next);
    return { ok: true, meta: next };
  } catch {
    return { ok: false, meta: existing };
  }
}

export function readPlayLabStats(): PlayLabStats {
  try {
    const raw = wx.getStorageSync(PLAYLAB_STATS_KEY) as Partial<PlayLabStats> | undefined;
    if (raw && raw.version === 1) {
      return {
        version: 1,
        trainTickets: typeof raw.trainTickets === 'number' && raw.trainTickets >= 0 ? Math.floor(raw.trainTickets) : 0,
        leverMaxLevel: typeof raw.leverMaxLevel === 'number' && raw.leverMaxLevel >= 0 ? Math.floor(raw.leverMaxLevel) : 0,
        shadowMaxLevel: typeof raw.shadowMaxLevel === 'number' && raw.shadowMaxLevel >= 0 ? Math.floor(raw.shadowMaxLevel) : 0,
        updatedAt: typeof raw.updatedAt === 'number' && raw.updatedAt >= 0 ? Math.floor(raw.updatedAt) : 0,
      };
    }
  } catch {
    /* ignore storage read failure */
  }
  return emptyPlayLabStats(0);
}

function readKnowledgeRaw(): KnowledgeState {
  try {
    const raw = wx.getStorageSync(KNOWLEDGE_STORAGE_KEY) as { version?: unknown; cards?: Record<string, Record<string, unknown>> } | undefined;
    if (!raw || raw.version !== 1 || !raw.cards || typeof raw.cards !== 'object') {
      return { version: 1, cards: {} };
    }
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
    return { version: 1, cards: {} };
  }
}

export function buildUnifiedSnapshot(state: FamilyStateLike, ensureId = false): UnifiedFamilySnapshot {
  const meta = readProfileMeta();
  let profileId = meta.profileId;
  if (!profileId && ensureId) {
    profileId = createProfileId();
    try {
      wx.setStorageSync(PROFILE_META_KEY, { ...meta, profileId, updatedAt: meta.updatedAt || Date.now() });
    } catch {
      /* continue with transient id */
    }
  }
  const playLab = readPlayLabStats();
  const knowledge = readKnowledgeRaw();
  const limit: 5 | 10 | 15 = state.limit === 5 ? 5 : state.limit === 15 ? 15 : 10;
  return {
    version: 1,
    profileId: profileId || createProfileId(0, 0),
    houseName: meta.houseName,
    role: state.role,
    age: state.age,
    large: state.large,
    limit,
    favorites: [...state.favorites],
    stickers: [...state.stickers],
    playLab,
    knowledge,
    updatedAt: Math.max(meta.updatedAt, playLab.updatedAt),
  };
}

export function exportFamilyTransferCode(state: FamilyStateLike): string {
  const snap = buildUnifiedSnapshot(state, true);
  if (snap.updatedAt === 0) snap.updatedAt = Date.now();
  return encodeTransferCode(snap);
}

export function createClientSyncAdapter(
  readFamily: () => FamilyStateLike,
  applyFamilyPatch: (patch: Partial<FamilyStateLike>) => boolean,
): SyncAdapter {
  const read = (): UnifiedFamilySnapshot => buildUnifiedSnapshot(readFamily(), false);
  const write = (merged: UnifiedFamilySnapshot): boolean => {
    const okFamily = applyFamilyPatch({
      role: merged.role,
      age: merged.age,
      large: merged.large,
      limit: merged.limit,
      favorites: merged.favorites,
      stickers: merged.stickers,
    });
    if (!okFamily) return false;
    try {
      wx.setStorageSync(PROFILE_META_KEY, {
        version: 1,
        profileId: merged.profileId,
        houseName: merged.houseName,
        updatedAt: merged.updatedAt,
      });
      wx.setStorageSync(PLAYLAB_STATS_KEY, merged.playLab);
      wx.setStorageSync(KNOWLEDGE_STORAGE_KEY, merged.knowledge);
      return true;
    } catch {
      return false;
    }
  };
  return createLocalSyncAdapter(read(), { read, write });
}

export function importFamilyTransferCode(
  rawCode: string,
  readFamily: () => FamilyStateLike,
  applyFamilyPatch: (patch: Partial<FamilyStateLike>) => boolean,
):
  | { ok: true; houseName: string; litCount: number; trainTickets: number; leverMaxLevel: number; shadowMaxLevel: number }
  | { ok: false; reason: string } {
  const decoded = decodeTransferCode(rawCode);
  if (!decoded.ok) return decoded;
  const local = buildUnifiedSnapshot(readFamily(), false);
  const merged = mergeSnapshots(local, decoded.snapshot);
  const adapter = createClientSyncAdapter(readFamily, applyFamilyPatch);
  if (!adapter.saveSnapshot(merged)) {
    return { ok: false, reason: '本机存储写入失败，请稍后重试。' };
  }
  const litCount = Object.values(merged.knowledge.cards).filter(c => c.level >= 1).length;
  return {
    ok: true,
    houseName: merged.houseName,
    litCount,
    trainTickets: merged.playLab.trainTickets,
    leverMaxLevel: merged.playLab.leverMaxLevel,
    shadowMaxLevel: merged.playLab.shadowMaxLevel,
  };
}
