import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { KNOWLEDGE_CARDS, type CardProgress } from '../packages/family/knowledge-graph.ts';
import {
  createLocalSyncAdapter, createProfileId, decodeTransferCode, DEFAULT_HOUSE_NAME, emptyPlayLabStats,
  emptyProfileMeta, encodeTransferCode, mergeKnowledgeStates, mergePlayLabStats, mergeSnapshots,
  PROFILE_SCHEMA_VERSION, sanitizeHouseName, TRANSFER_CODE_PREFIX, type UnifiedFamilySnapshot,
} from '../packages/family/profile-sync.ts';

function snapshot(overrides: Partial<UnifiedFamilySnapshot> = {}): UnifiedFamilySnapshot {
  return {
    version: 1, profileId: 'fam-test', houseName: '星星屋🌱', role: 'parent', age: 'preschool',
    large: false, limit: 10, favorites: [], stickers: [], updatedAt: 1,
    playLab: emptyPlayLabStats(1), knowledge: { version: 1, cards: {} }, ...overrides,
  };
}

function progress(overrides: Partial<CardProgress> = {}): CardProgress {
  return { level: 0, seen: 0, streak: 0, wrong: 0, lastDay: '', ...overrides };
}

test('档案默认值、匿名 ID 和小屋名按 Unicode 码点清理', () => {
  assert.equal(PROFILE_SCHEMA_VERSION, 1);
  assert.equal(sanitizeHouseName('  星\u0000星\u0085屋🌱  '), '星星屋🌱');
  assert.equal(sanitizeHouseName('十二个字可以保留到这里🌱外'), '十二个字可以保留到这里🌱');
  assert.equal(sanitizeHouseName(' \t\u007f '), DEFAULT_HOUSE_NAME);
  assert.equal(sanitizeHouseName(3), DEFAULT_HOUSE_NAME);
  assert.match(createProfileId(123, 0.5), /^fam-[a-z0-9]+$/);
  assert.equal(createProfileId(123, 0.5), createProfileId(123, 0.5));
  assert.notEqual(createProfileId(123, 0.5), createProfileId(123, 0.25));
  const meta = emptyProfileMeta(123);
  assert.deepEqual(meta, { version: 1, profileId: meta.profileId, houseName: DEFAULT_HOUSE_NAME, updatedAt: 123 });
  assert.deepEqual(emptyPlayLabStats(123),
    { version: 1, trainTickets: 0, leverMaxLevel: 0, shadowMaxLevel: 0, updatedAt: 123 });
});

test('中文小屋名和 300 张实际知识卡往返，接受复制带来的换行和空白', () => {
  const cards = Object.fromEntries(KNOWLEDGE_CARDS.slice(0, 300).map(({ id }, i) =>
    [id, progress({ level: i % 2 === 0 ? 1 : 2, seen: i + 1, streak: i % 5, lastDay: '2026-12-16' })]));
  assert.equal(Object.keys(cards).length, 300);
  const source = snapshot({
    role: 'grandparent', age: 'primary', large: true, limit: 15, updatedAt: 1760000000123,
    favorites: ['单元甲', 'unit-b'], stickers: ['train', 'garden'],
    playLab: { version: 1, trainTickets: 20, leverMaxLevel: 4, shadowMaxLevel: 3, updatedAt: 1760000000100 },
    knowledge: { version: 1, cards },
  });
  const code = encodeTransferCode(source);
  assert.ok(code.startsWith(TRANSFER_CODE_PREFIX));
  assert.match(code, /^YQZD1-[A-Za-z0-9_-]+-[a-f0-9]{8}$/);
  assert.ok(code.length < 18 * 1024, `300 张卡的迁移码为 ${code.length} 字符`);
  const copied = code.replace(/.{52}/g, '$& \r\n\t');
  assert.deepEqual(decodeTransferCode(copied), { ok: true, snapshot: source });
});

test('五字段卡片元组跳过无进度卡，略去 wrong，并保留只见过的卡', () => {
  const source = snapshot({ knowledge: { version: 1, cards: {
    unseen: progress({ wrong: 3 }),
    seenOnly: progress({ seen: 1, streak: 2, wrong: 5, lastDay: '2026-12-15' }),
    lit: progress({ level: 1, wrong: 7 }),
    ['__proto__']: progress({ level: 2 }),
  } } });
  const result = decodeTransferCode(encodeTransferCode(source));
  assert.ok(result.ok);
  assert.deepEqual(result.snapshot.knowledge.cards, {
    seenOnly: progress({ seen: 1, streak: 2, lastDay: '2026-12-15' }),
    lit: progress({ level: 1 }),
    ['__proto__']: progress({ level: 2 }),
  });
  assert.deepEqual(mergeSnapshots(source, result.snapshot), source);
});

// 独立使用 Python UTF-8、urlsafe_b64encode 和 zlib.crc32 生成的协议向量。
const INTEROP_CODE = 'YQZD1-WzEsImZhbS10ZXN0Iiwi5pif5pif5bGL8J-MsSIsInBhcmVudCIsInByZXNjaG9vbCIsZmFsc2UsMTAsW10sW10sWzAsMCwwLDFdLFtdLDFd-e9caaec4';

test('编码与独立 UTF-8、Base64URL、CRC32 标准向量一致', () => {
  assert.equal(encodeTransferCode(snapshot()), INTEROP_CODE);
  assert.deepEqual(decodeTransferCode(INTEROP_CODE), { ok: true, snapshot: snapshot() });
});

test('拒绝空串、未知前缀、损坏格式、篡改负载及校验尾', () => {
  const badInputs = [
    ['', /请输入/],
    [' \r\n\t', /请输入/],
    [INTEROP_CODE.replace('YQZD1', 'YQZD2'), /版本/],
    [INTEROP_CODE.slice(0, -3), /格式/],
    [INTEROP_CODE.replace('WzEs', 'XzEs'), /校验失败/],
    [INTEROP_CODE.slice(0, -1) + '5', /校验失败/],
    ['YQZD1-ex-15d54739', /格式/], // 非零尾补位，解码字节与 ew 相同。
    ['YQZD1-wK8-cc4a7bc8', /格式/], // 校验正确的过长 UTF-8。
    ['YQZD1-ew-15d54739', /格式/], // 校验正确的截断 JSON。
    ['YQZD1-WzEsImZhbS10ZXN0IiwiXHU2NjFmXHU2NjFmXHU1YzRiXHVkODNjXHVkZjMxIiwicGFyZW50IiwicHJlc2Nob29sIixmYWxzZSwyMCxbXSxbXSxbMCwwLDAsMV0sW10sMV0-256a6b4d', /格式/],
  ] as const;
  for (const [code, reason] of badInputs) {
    const result = decodeTransferCode(code);
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.reason, reason);
  }
});

const a = snapshot({
  updatedAt: 10, profileId: 'fam-b', houseName: '旧时小屋', favorites: ['a', 'b'], stickers: ['train'],
  playLab: { version: 1, trainTickets: 8, leverMaxLevel: 1, shadowMaxLevel: 4, updatedAt: 9 },
  knowledge: { version: 1, cards: {
    same: progress({ level: 2, seen: 6, streak: 1, wrong: 4, lastDay: '2026-12-15' }),
    ['__proto__']: progress({ level: 1 }),
  } },
});
const b = snapshot({
  updatedAt: 20, profileId: 'fam-a', houseName: DEFAULT_HOUSE_NAME, role: 'caregiver', age: 'junior',
  limit: 5, large: true, favorites: ['b', 'c'], stickers: ['garden', 'train'],
  playLab: { version: 1, trainTickets: 5, leverMaxLevel: 3, shadowMaxLevel: 2, updatedAt: 8 },
  knowledge: { version: 1, cards: {
    same: progress({ level: 1, seen: 8, streak: 2, wrong: 2, lastDay: '2026-12-14' }),
    new: progress({ seen: 1 }),
  } },
});

test('单调进度合并逐字段取大，新快照和重放都不会倒退', () => {
  const before = structuredClone([a, b]);
  const playLab = mergePlayLabStats(a.playLab, b.playLab);
  assert.deepEqual(playLab, { version: 1, trainTickets: 8, leverMaxLevel: 3, shadowMaxLevel: 4, updatedAt: 9 });
  const knowledge = mergeKnowledgeStates(a.knowledge, b.knowledge);
  assert.deepEqual(knowledge.cards, {
    same: progress({ level: 2, seen: 8, streak: 2, wrong: 4, lastDay: '2026-12-15' }),
    ['__proto__']: progress({ level: 1 }),
    new: progress({ seen: 1 }),
  });
  assert.deepEqual(playLab, mergePlayLabStats(b.playLab, a.playLab));
  assert.deepEqual(knowledge, mergeKnowledgeStates(b.knowledge, a.knowledge));
  assert.deepEqual(mergePlayLabStats(playLab, playLab), playLab);
  assert.deepEqual(mergeKnowledgeStates(knowledge, knowledge), knowledge);
  assert.deepEqual(mergePlayLabStats(playLab, b.playLab), playLab);
  assert.deepEqual(mergeKnowledgeStates(knowledge, b.knowledge), knowledge);
  assert.deepEqual([a, b], before);
});

test('档案明细取集合并，偏好按时间选择，已取名小屋保留自定义名', () => {
  const merged = mergeSnapshots(a, b);
  assert.deepEqual(merged, mergeSnapshots(b, a));
  assert.deepEqual(merged, mergeSnapshots(merged, merged));
  assert.deepEqual(merged, mergeSnapshots(merged, a));
  assert.equal(merged.profileId, 'fam-b');
  assert.equal(merged.role, 'caregiver');
  assert.equal(merged.age, 'junior');
  assert.equal(merged.large, true);
  assert.equal(merged.limit, 5);
  assert.equal(merged.updatedAt, 20);
  assert.equal(merged.houseName, '旧时小屋');
  assert.deepEqual(merged.favorites, ['a', 'b', 'c']);
  assert.deepEqual(merged.stickers, ['garden', 'train']);
  assert.equal(mergeSnapshots(a, { ...b, houseName: '新时小屋' }).houseName, '新时小屋');
  const seed = snapshot({ profileId: createProfileId(0, 0) });
  assert.equal(mergeSnapshots(seed, b).profileId, b.profileId);
});

test('设置同时间按值决胜，损坏的新设置回退到合法旧值', () => {
  const tied = { ...b, updatedAt: a.updatedAt, houseName: '新时小屋' };
  assert.deepEqual(mergeSnapshots(a, tied), mergeSnapshots(tied, a));
  const invalid = {
    ...b, role: 'unknown', age: 'unknown', large: 1, limit: 0, houseName: ' \u0000 ',
  } as unknown as UnifiedFamilySnapshot;
  const { role, age, large, limit, houseName } = mergeSnapshots(a, invalid);
  assert.deepEqual({ role, age, large, limit, houseName }, {
    role: a.role, age: a.age, large: a.large, limit: a.limit, houseName: a.houseName,
  });
});

test('本地适配器读取最新已存档案，合并保存并在失败后保留可读数据', () => {
  let stored: UnifiedFamilySnapshot | undefined;
  let failure: 'none' | 'read' | 'write' | 'reject' = 'none';
  let writes = 0;
  const adapter = createLocalSyncAdapter(a, {
    read() {
      if (failure === 'read') throw new Error('unavailable');
      return stored;
    },
    write(next) {
      writes++;
      if (failure === 'write') throw new Error('quota');
      if (failure === 'reject') return false;
      stored = next;
      return true;
    },
  });
  assert.equal(adapter.mode, 'local');
  assert.equal(adapter.sync, undefined);
  assert.deepEqual(adapter.readSnapshot(), a);
  stored = b;
  assert.equal(adapter.saveSnapshot(a), true);
  const merged = mergeSnapshots(a, b);
  assert.deepEqual(stored, merged);
  for (const mode of ['read', 'write', 'reject'] as const) {
    failure = mode;
    assert.equal(adapter.saveSnapshot(snapshot({ favorites: ['next'] })), false);
    assert.deepEqual(adapter.readSnapshot(), merged);
    assert.deepEqual(stored, merged);
  }
  assert.equal(writes, 3);
  failure = 'none';
  assert.equal(adapter.saveSnapshot(snapshot({ favorites: ['next'] })), true);
  assert.deepEqual(adapter.readSnapshot().favorites, ['a', 'b', 'c', 'next']);
  const memory = createLocalSyncAdapter(a);
  assert.equal(memory.saveSnapshot(b), true);
  assert.deepEqual(memory.readSnapshot(), merged);
});

test('实现维持 250 行以内并且无平台专属编解码 API', () => {
  const source = readFileSync(new URL('../packages/family/profile-sync.ts', import.meta.url), 'utf8');
  assert.ok(source.trimEnd().split('\n').length <= 250);
  assert.doesNotMatch(source, /\b(?:Buffer|btoa|atob|TextEncoder|TextDecoder)\b/);
});
