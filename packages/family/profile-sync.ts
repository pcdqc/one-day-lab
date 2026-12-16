import type { CardProgress, KnowledgeState } from './knowledge-graph.ts';
import type { Age, Role } from './src/index.ts';

export const PROFILE_SCHEMA_VERSION = 1;
export const DEFAULT_HOUSE_NAME = '我们的小屋';
export const TRANSFER_CODE_PREFIX = 'YQZD1-';

export type ProfileMeta = { version: 1; profileId: string; houseName: string; updatedAt: number };
export type PlayLabStats = {
  version: 1; trainTickets: number; leverMaxLevel: number; shadowMaxLevel: number; updatedAt: number;
};
export type UnifiedFamilySnapshot = ProfileMeta & {
  role: Role; age: Age; large: boolean; limit: 5 | 10 | 15;
  favorites: string[]; stickers: string[]; playLab: PlayLabStats; knowledge: KnowledgeState;
};

const ROLES: readonly Role[] = ['parent', 'grandparent', 'caregiver'];
const AGES: readonly Age[] = ['baby', 'toddler', 'preschool', 'primary', 'junior', 'teen', 'adult'];
const LIMITS = [5, 10, 15] as const;
const max = Math.max;
const validCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

export function sanitizeHouseName(raw: unknown): string {
  const clean = typeof raw === 'string' ? raw.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim() : '';
  return Array.from(clean).slice(0, 12).join('').trim() || DEFAULT_HOUSE_NAME;
}

export function createProfileId(now = Date.now(), rand = Math.random()): string {
  return `fam-${now.toString(36)}${Math.floor(rand * 2 ** 48).toString(36).padStart(10, '0')}`;
}

export function emptyProfileMeta(now = Date.now()): ProfileMeta {
  return { version: 1, profileId: createProfileId(now), houseName: DEFAULT_HOUSE_NAME, updatedAt: now };
}

export function emptyPlayLabStats(now = Date.now()): PlayLabStats {
  return { version: 1, trainTickets: 0, leverMaxLevel: 0, shadowMaxLevel: 0, updatedAt: now };
}

export function mergePlayLabStats(a: PlayLabStats, b: PlayLabStats): PlayLabStats {
  return {
    version: 1,
    trainTickets: max(a.trainTickets, b.trainTickets),
    leverMaxLevel: max(a.leverMaxLevel, b.leverMaxLevel),
    shadowMaxLevel: max(a.shadowMaxLevel, b.shadowMaxLevel),
    updatedAt: max(a.updatedAt, b.updatedAt),
  };
}

export function mergeKnowledgeStates(a: KnowledgeState, b: KnowledgeState): KnowledgeState {
  const cards: KnowledgeState['cards'] = Object.create(null);
  for (const [id, next] of [...Object.entries(a.cards), ...Object.entries(b.cards)]) {
    const previous = cards[id];
    cards[id] = previous ? {
      level: previous.level > next.level ? previous.level : next.level,
      seen: max(previous.seen, next.seen),
      streak: max(previous.streak, next.streak),
      wrong: max(previous.wrong, next.wrong),
      lastDay: previous.lastDay > next.lastDay ? previous.lastDay : next.lastDay,
    } : { ...next };
  }
  return { version: 1, cards: { ...cards } };
}

export function mergeSnapshots(local: UnifiedFamilySnapshot, incoming: UnifiedFamilySnapshot): UnifiedFamilySnapshot {
  const localTime = validCount(local.updatedAt) ? local.updatedAt : 0;
  const incomingTime = validCount(incoming.updatedAt) ? incoming.updatedAt : 0;
  function pick<T extends string | number | boolean>(a: T, b: T, valid: (value: T) => boolean, fallback: T): T {
    if (!valid(a)) return valid(b) ? b : fallback;
    if (!valid(b)) return a;
    return localTime === incomingTime ? (a > b ? a : b) : (localTime > incomingTime ? a : b);
  }
  return {
    version: 1,
    profileId: local.profileId > incoming.profileId ? local.profileId : incoming.profileId,
    houseName: pick(sanitizeHouseName(local.houseName), sanitizeHouseName(incoming.houseName),
      name => name !== DEFAULT_HOUSE_NAME, DEFAULT_HOUSE_NAME),
    role: pick(local.role, incoming.role, value => ROLES.includes(value), 'parent'),
    age: pick(local.age, incoming.age, value => AGES.includes(value), 'preschool'),
    large: pick(local.large, incoming.large, value => typeof value === 'boolean', false),
    limit: pick(local.limit, incoming.limit, value => LIMITS.includes(value), 10),
    favorites: [...new Set([...local.favorites, ...incoming.favorites])].sort(),
    stickers: [...new Set([...local.stickers, ...incoming.stickers])].sort(),
    playLab: mergePlayLabStats(local.playLab, incoming.playLab),
    knowledge: mergeKnowledgeStates(local.knowledge, incoming.knowledge),
    updatedAt: max(localTime, incomingTime),
  };
}

const BASE64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function utf8Encode(value: string): number[] {
  const bytes: number[] = [];
  for (const char of value) {
    const cp = char.codePointAt(0)!;
    if (cp < 0x80) bytes.push(cp);
    else if (cp < 0x800) bytes.push(0xc0 | (cp >> 6), 0x80 | (cp & 63));
    else {
      if (cp < 0x10000) bytes.push(0xe0 | (cp >> 12));
      else bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63));
      bytes.push(0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
    }
  }
  return bytes;
}

function utf8Decode(bytes: number[]): string {
  let value = '';
  for (let i = 0; i < bytes.length;) {
    const lead = bytes[i++];
    const count = lead < 0x80 ? 0 : lead < 0xe0 ? 1 : lead < 0xf0 ? 2 : 3;
    const min = [0, 0x80, 0x800, 0x10000][count];
    let cp = lead & (count === 0 ? 0x7f : 0x7f >> (count + 1));
    if ((lead >= 0x80 && lead < 0xc2) || lead > 0xf4 || i + count > bytes.length) throw new Error();
    for (let j = 0; j < count; j++) {
      const tail = bytes[i++];
      if ((tail & 0xc0) !== 0x80) throw new Error();
      cp = (cp << 6) | (tail & 63);
    }
    if (cp < min || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) throw new Error();
    value += String.fromCodePoint(cp);
  }
  return value;
}

function base64urlEncode(bytes: number[]): string {
  let payload = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1] || 0, c = bytes[i + 2] || 0;
    payload += BASE64URL[a >> 2] + BASE64URL[((a & 3) << 4) | (b >> 4)];
    if (i + 1 < bytes.length) payload += BASE64URL[((b & 15) << 2) | (c >> 6)];
    if (i + 2 < bytes.length) payload += BASE64URL[c & 63];
  }
  return payload;
}

function base64urlDecode(payload: string): number[] {
  if (payload.length % 4 === 1) throw new Error();
  const bytes: number[] = [];
  let bits = 0, available = 0;
  for (const char of payload) {
    bits = (bits << 6) | BASE64URL.indexOf(char);
    available += 6;
    if (available >= 8) {
      available -= 8;
      bytes.push(bits >> available);
      bits &= (1 << available) - 1;
    }
  }
  if (bits !== 0) throw new Error();
  return bytes;
}

function crc32(bytes: number[]): string {
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return ((crc ^ -1) >>> 0).toString(16).padStart(8, '0');
}

export function encodeTransferCode(snapshot: UnifiedFamilySnapshot): string {
  const { profileId, houseName, role, age, large, limit, favorites, stickers, playLab, knowledge, updatedAt } = snapshot;
  const cards: [string, CardProgress['level'], number, number, string][] = [];
  for (const id of Object.keys(knowledge.cards).sort()) {
    const { level, seen, streak, lastDay } = knowledge.cards[id];
    if (level > 0 || seen > 0) cards.push([id, level, seen, streak, lastDay]);
  }
  const json = JSON.stringify([PROFILE_SCHEMA_VERSION, profileId, sanitizeHouseName(houseName), role, age, large,
    limit, favorites, stickers, [playLab.trainTickets, playLab.leverMaxLevel, playLab.shadowMaxLevel, playLab.updatedAt],
    cards, updatedAt]);
  // Older JSON.stringify implementations can emit lone surrogates directly.
  const bytes = utf8Encode(json.replace(/[\ud800-\udbff][\udc00-\udfff]|[\ud800-\udfff]/g,
    char => char.length === 2 ? char : '\\u' + char.charCodeAt(0).toString(16)));
  return `${TRANSFER_CODE_PREFIX}${base64urlEncode(bytes)}-${crc32(bytes)}`;
}

const validId = (id: unknown): id is string => typeof id === 'string' && id.trim().length > 0;
const validIds = (ids: unknown): ids is string[] => Array.isArray(ids) && ids.every(validId);

export function decodeTransferCode(raw: string): { ok: true; snapshot: UnifiedFamilySnapshot } | { ok: false; reason: string } {
  const invalid = { ok: false, reason: '迁移码格式有误，请重新复制完整迁移码。' } as const;
  try {
    const code = raw.replace(/\s/g, '');
    if (!code) return { ok: false, reason: '请输入迁移码。' };
    if (!code.startsWith(TRANSFER_CODE_PREFIX)) return { ok: false, reason: '迁移码前缀或版本不受支持。' };
    const parts = /^([A-Za-z0-9_-]+)-([A-Fa-f0-9]{8})$/.exec(code.slice(TRANSFER_CODE_PREFIX.length));
    if (!parts) return invalid;
    const bytes = base64urlDecode(parts[1]);
    if (crc32(bytes) !== parts[2].toLowerCase()) return { ok: false, reason: '迁移码校验失败，请重新复制。' };
    const data = JSON.parse(utf8Decode(bytes));
    if (!Array.isArray(data) || data.length !== 12) return invalid;
    const [version, profileId, name, role, age, large, limit, favorites, stickers, stats, rows, updatedAt] = data;
    if (version !== PROFILE_SCHEMA_VERSION || !validId(profileId) || typeof name !== 'string' ||
        !ROLES.includes(role) || !AGES.includes(age) || typeof large !== 'boolean' || !LIMITS.includes(limit) ||
        !validIds(favorites) || !validIds(stickers) || !validCount(updatedAt) ||
        !Array.isArray(stats) || stats.length !== 4 || !stats.every(validCount) || !Array.isArray(rows)) return invalid;
    const [trainTickets, leverMaxLevel, shadowMaxLevel, playUpdatedAt] = stats;
    const cards: Record<string, CardProgress> = Object.create(null);
    for (const row of rows) {
      if (!Array.isArray(row) || row.length !== 5) return invalid;
      const [id, level, seen, streak, lastDay] = row;
      if (!validId(id) || cards[id] || (level !== 0 && level !== 1 && level !== 2) ||
          !validCount(seen) || !validCount(streak) || !(level > 0 || seen > 0) || typeof lastDay !== 'string') return invalid;
      cards[id] = { level, seen, streak, lastDay, wrong: 0 };
    }
    return { ok: true, snapshot: {
      version, profileId, houseName: sanitizeHouseName(name), role, age, large, limit, favorites, stickers, updatedAt,
      playLab: { version: 1, trainTickets, leverMaxLevel, shadowMaxLevel, updatedAt: playUpdatedAt },
      knowledge: { version: 1, cards: { ...cards } },
    } };
  } catch {
    return invalid;
  }
}

export interface SyncAdapter {
  readonly mode: 'local' | 'cloud-vip';
  readSnapshot(): UnifiedFamilySnapshot;
  saveSnapshot(next: UnifiedFamilySnapshot): boolean;
  sync?(): Promise<{ ok: boolean; merged?: UnifiedFamilySnapshot; reason?: string }>;
}

export function createLocalSyncAdapter(initial: UnifiedFamilySnapshot, storage?: {
  read(): UnifiedFamilySnapshot | undefined;
  write(snapshot: UnifiedFamilySnapshot): boolean;
}): SyncAdapter {
  let current = initial;
  function read() {
    current = storage?.read() ?? current;
    return current;
  }
  return {
    mode: 'local',
    readSnapshot() {
      try { return read(); } catch { return current; }
    },
    saveSnapshot(next) {
      try {
        const merged = mergeSnapshots(read(), next);
        if (storage && !storage.write(merged)) return false;
        current = merged;
        return true;
      } catch { return false; }
    },
  };
}
