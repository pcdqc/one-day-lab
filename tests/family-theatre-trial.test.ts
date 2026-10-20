import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { createTrial, normalizeTrial, reduceTrial, trialSummary, TRIAL_COUNT_LIMIT } from '../packages/family/theatre-trial.ts';
import type { TheatreTrial, TrialEvent } from '../packages/family/theatre-trial.ts';
const d0 = '2026-10-01';
function event(state: TheatreTrial, type: TrialEvent['type'], date = d0, round = 1): TheatreTrial {
  return reduceTrial(state, { type, date, round } as TrialEvent);
}
function enabled(): TheatreTrial { return event(createTrial(), 'enable'); }
function observing(): TheatreTrial { return event(event(enabled(), 'roundStart'), 'roundComplete'); }
function candidate(): TheatreTrial { return event(observing(), 'observe', '2026-10-09'); }
function valid(): TheatreTrial { return event(candidate(), 'confirmIntegrity', '2026-10-09'); }
function frozen<T>(value: T): T { return Object.freeze(value); }

test('默认关闭；拒绝/空打开/恢复和开启前开局不会回填', () => {
  let s = createTrial();
  for (const type of ['observe', 'roundStart', 'roundAction', 'roundComplete', 'disable'] as const) s = event(s, type);
  assert.deepEqual(s, createTrial());
  s = event(s, 'enable');
  assert.equal(s.status, 'waiting');
  s = event(s, 'roundComplete');
  s = event(s, 'roundAction');
  assert.equal(s.completed, 0);
  assert.equal(s.started, 0);
  assert.equal(s.firstCompletedDate, null);
  assert.equal(trialSummary(s).denominator, 0);
});

test('D0/D1/D7/D8候选、成人确认，n/N仅成熟有效窗', () => {
  let s = observing();
  assert.equal(s.firstCompletedDate, d0);
  assert.equal(s.status, 'observing');
  s = event(s, 'observe', '2026-10-02');
  assert.equal(s.returnBits, 0);
  s = event(s, 'roundStart', '2026-10-02', 2);
  s = event(s, 'roundAction', '2026-10-02', 2);
  s = event(s, 'roundComplete', '2026-10-02', 2);
  s = event(s, 'roundStart', '2026-10-08', 3);
  s = event(s, 'roundAction', '2026-10-08', 3);
  assert.equal(s.returnBits, 65);
  assert.equal(trialSummary(s).denominator, 0);
  assert.equal(event(s, 'confirmIntegrity', '2026-10-08').status, 'observing');
  s = event(s, 'observe', '2026-10-09');
  assert.equal(s.status, 'candidate');
  assert.equal(trialSummary(s).candidate, 1);
  assert.equal(trialSummary(s).eligible, false);
  assert.equal(trialSummary(s).returned, 0);
  s = event(s, 'confirmIntegrity', '2026-10-09');
  assert.equal(s.status, 'mature');
  assert.equal(trialSummary(s).matureValid, 1);
  assert.equal(trialSummary(s).returned, 1);
  assert.equal(trialSummary(s).denominator, 1);
  assert.deepEqual(event(s, 'roundStart', '2026-10-10', 4), s);
});

test('未打开几天是正常成熟候选，无法确认可报告缺失，不变成未返玩', () => {
  let s = event(observing(), 'observe', '2026-11-10');
  assert.equal(s.status, 'candidate');
  assert.equal(trialSummary(s).missing, 0);
  assert.equal(trialSummary(s).denominator, 0);
  s = event(s, 'reportMissing', '2026-11-10');
  assert.equal(s.status, 'missing');
  assert.equal(s.missingReason, 'reported');
  assert.deepEqual(event(s, 'confirmIntegrity', '2026-11-10'), s);
  assert.equal(trialSummary(s).denominator, 0);
});

test('同轮开始、完成、动作去重；旧轮不能改新轮或触发日期异常', () => {
  let s = enabled();
  s = event(s, 'roundStart');
  assert.deepEqual(event(s, 'roundStart'), s);
  s = reduceTrial(s, { type: 'roundAction', date: d0, round: 1, kind: 'variant' });
  assert.equal(s.variantAttempts, 1);
  assert.deepEqual(reduceTrial(s, { type: 'roundAction', date: d0, round: 1, kind: 'variant' }), s);
  s = event(s, 'roundComplete');
  assert.deepEqual(event(s, 'roundComplete'), s);
  s = event(s, 'roundStart', '2026-10-02', 2);
  for (const type of ['roundStart', 'roundAction', 'roundComplete'] as const) assert.deepEqual(event(s, type, 'bad-date', 1), s);
  assert.equal(s.started, 2);
  assert.equal(s.completed, 1);
});

test('观察中关闭/退出留下缺失，重开等下一新轮首完，不复活旧窗', () => {
  for (const type of ['disable', 'withdraw'] as const) {
    let s = event(observing(), type);
    assert.equal(s.status, 'missing');
    assert.equal(s.enabled, false);
    assert.equal(s.interruptions, 1);
    assert.equal(trialSummary(s).denominator, 0);
    assert.deepEqual(event(s, 'roundStart', '2026-10-02', 2), s);
    s = event(s, 'enable', '2026-10-03');
    assert.equal(s.status, 'waiting');
    assert.equal(s.firstCompletedDate, null);
    s = event(s, 'roundComplete', '2026-10-03');
    assert.equal(s.status, 'waiting');
    s = event(s, 'roundStart', '2026-10-03', 2);
    s = event(s, 'roundComplete', '2026-10-03', 2);
    assert.equal(s.firstCompletedDate, '2026-10-03');
    assert.equal(s.interruptions, 1);
    assert.equal(trialSummary(s).missingReasons.length, 1);
  }
});

test('候选关闭失去资格，已确认成熟关闭保留有效历史且不采新行为', () => {
  assert.equal(event(candidate(), 'disable', '2026-10-09').status, 'missing');
  const s = event(valid(), 'disable', '2026-10-09');
  assert.equal(s.enabled, false);
  assert.equal(trialSummary(s).denominator, 1);
  assert.deepEqual(event(s, 'roundStart', '2026-10-10', 2), s);
  assert.deepEqual(event(s, 'enable', '2026-10-10'), s);
});

test('写失败强制缺失关闭，重复失败不重复算中断，确认不能修复', () => {
  for (const initial of [enabled(), observing(), candidate(), valid()]) {
    let s = event(initial, 'writeFailure', 'bad-date');
    assert.equal(s.status, 'missing');
    assert.equal(s.enabled, false);
    assert.equal(s.missingReason, 'writeFailure');
    assert.equal(trialSummary(s).denominator, 0);
    const count = s.interruptions;
    s = event(s, 'writeFailure');
    assert.equal(s.interruptions, count);
    assert.deepEqual(event(s, 'confirmIntegrity'), s);
    assert.deepEqual(event(s, 'roundComplete', d0, 1), s);
  }
});

test('自然日不受DST/跨年影响，闰年真实日期、倒退与异常输入', () => {
  for (const [start, next] of [['2026-12-31', '2027-01-08'], ['2024-02-28', '2024-03-07'], ['2026-03-07', '2026-03-15']]) {
    let s = event(event(event(createTrial(), 'enable', start), 'roundStart', start), 'roundComplete', start);
    s = event(s, 'observe', next);
    assert.equal(s.status, 'candidate');
  }
  for (const date of ['2026-02-29', '2024-02-30', '0000-01-01', '2026-13-01', '2026-1-01', '2026-10-01Z', '', 0, NaN, Infinity, null]) {
    const s = event(observing(), 'observe', date as string);
    assert.equal(s.missingReason, 'dateInvalid');
    assert.equal(s.enabled, false);
  }
  assert.equal(event(observing(), 'observe', '2026-09-30').missingReason, 'dateReversed');
  assert.equal(event(createTrial(), 'enable', '2024-02-29').status, 'waiting');
});

test('严格版本/结构/字段/原型归一化、未知字段不写回', () => {
  const s = observing();
  assert.deepEqual(normalizeTrial({ ...s, answer: '不可保存' }), s);
  const bad = [null, [], {}, { ...s, version: 'theatre-r0' }, { ...s, enabled: 1 }, { ...s, started: 9 },
    { ...s, returnBits: 128 }, { ...s, completed: NaN }, { ...s, round: Infinity }, { ...s, firstCompletedDate: '2026-02-29' },
    { ...s, status: '__proto__' }, { ...s, integrityConfirmed: true }, { ...s, status: 'candidate' },
    Object.create(s), Object.assign(Object.create({ evil: true }), s), { ...s, missingReason: 'custom' }];
  for (const value of bad) assert.deepEqual(normalizeTrial(value), createTrial());
  const accessor = { ...s };
  Object.defineProperty(accessor, 'started', { get() { throw new Error('禁止getter'); } });
  assert.deepEqual(normalizeTrial(accessor), createTrial());
  assert.deepEqual(normalizeTrial(Object.assign(Object.create(null), s)), s);
});

test('有限上限、非法事件/轮号拒绝、冻结输入与事件纯确定性', () => {
  let s = enabled();
  for (let round = 1; round <= 30; round++) {
    s = event(s, 'roundStart', d0, round);
    s = reduceTrial(s, { type: 'roundAction', date: d0, round, kind: 'alternative' });
    s = event(s, 'roundComplete', d0, round);
  }
  assert.equal(s.started, TRIAL_COUNT_LIMIT);
  assert.equal(s.completed, TRIAL_COUNT_LIMIT);
  assert.equal(s.alternativeAttempts, TRIAL_COUNT_LIMIT);
  for (let i = 0; i < 20; i++) { s = event(s, 'disable'); s = event(s, 'enable'); }
  assert.equal(s.interruptions, TRIAL_COUNT_LIMIT);
  assert.deepEqual(normalizeTrial(s), s);
  const before = frozen(observing());
  for (const round of [-1, 0, 0.5, NaN, Infinity, '2', Number.MAX_SAFE_INTEGER + 1]) {
    assert.deepEqual(event(before, 'roundStart', d0, round as number), before);
  }
  const invalid = [{ type: 'unknown', date: d0 }, { type: 'roundAction', date: d0 },
    { type: 'roundStart', date: d0 }, { type: 'roundAction', date: d0, round: 1, kind: '__proto__' },
    Object.create({ type: 'observe', date: 'bad' })];
  for (const action of invalid) assert.deepEqual(reduceTrial(before, action as TrialEvent), before);
  const action = frozen({ type: 'roundStart', date: '2026-10-02', round: 2 } as const);
  assert.deepEqual(reduceTrial(before, action), reduceTrial(before, action));
  assert.deepEqual(before, observing());
});

 test('只将新轮首个有效动作的自然日记返玩，帮助/观察及跨日续轮不算', () => {
  let s = event(observing(), 'roundStart', d0, 2);
  s = event(s, 'roundAction', d0, 2);
  s = reduceTrial(s, { type: 'roundAction', date: '2026-10-02', round: 2, kind: 'variant' });
  assert.equal(s.returnBits, 0);
  assert.equal(s.variantAttempts, 1);
  s = event(s, 'roundComplete', '2026-10-02', 2);
  s = event(s, 'roundStart', '2026-10-02', 3);
  s = event(s, 'roundAction', '2026-10-02', 3);
  assert.equal(s.returnBits, 1);
});

test('所有可生成状态都可归一化原样往返，恢复不产生新行为', () => {
  const dates = ['2026-10-01', '2026-10-02', '2026-10-08', '2026-10-09', '2026-10-10'];
  let states = [createTrial()];
  for (let step = 0; step < 5; step++) {
    const next: TheatreTrial[] = [];
    for (const s of states) {
      for (const type of ['enable', 'disable', 'withdraw', 'observe', 'roundStart', 'roundAction', 'roundComplete', 'confirmIntegrity', 'writeFailure', 'reportMissing'] as const) {
        const actual = event(s, type, dates[step], type === 'roundStart' ? s.round + 1 : s.round);
        assert.deepEqual(normalizeTrial(JSON.parse(JSON.stringify(actual))), actual);
        assert.deepEqual(trialSummary(actual), trialSummary(normalizeTrial(actual)));
        if (next.length < 200) next.push(actual);
      }
    }
    states = next;
  }
});

test('跨realm原生JSON存储对象可恢复，class/custom原型和伪造Object拒绝', () => {
  const s = observing();
  const foreign = runInNewContext('JSON.parse(serialized)', { serialized: JSON.stringify(s) });
  assert.notEqual(Object.getPrototypeOf(foreign), Object.prototype);
  assert.deepEqual(normalizeTrial(foreign), s);
  const crossEvent = runInNewContext('({ type: "observe", date: "2026-10-09" })');
  assert.equal(reduceTrial(foreign, crossEvent).status, 'candidate');
  class TrialRecord { constructor() { Object.assign(this, s); } }
  assert.deepEqual(normalizeTrial(new TrialRecord()), createTrial());
  const fakeObject = function Object() {};
  Object.setPrototypeOf(fakeObject.prototype, null);
  assert.deepEqual(normalizeTrial(Object.assign(Object.create(fakeObject.prototype), s)), createTrial());
});
