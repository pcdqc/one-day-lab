import assert from 'node:assert/strict';
import test from 'node:test';
import { createTheatre, reduceTheatre, getTheatreFrame, THEATRE_CHAPTERS } from '../packages/family/theatre.ts';
import type { TheatreAction, TheatreChapterId, TheatreEvent, TheatreState } from '../packages/family/theatre.ts';
const scripts: Record<TheatreChapterId, TheatreEvent[]> = {
  first: ['drop', 'dock'], core: ['give', 'drop', 'dock', 'tie'], return: ['give', 'return', 'drop', 'dock', 'tie'],
};
function planned(chapter: TheatreChapterId, events = scripts[chapter]): TheatreState {
  return events.reduce((state, event) => reduceTheatre(state, { type: 'append', event }), createTheatre(chapter));
}
function act(state: TheatreState, action: unknown) { return reduceTheatre(state, action as TheatreAction); }
function run(chapter: TheatreChapterId): TheatreState {
  let state = reduceTheatre(planned(chapter), { type: 'rehearse' });
  for (let i = 0; i < scripts[chapter].length; i++) state = reduceTheatre(state, { type: 'advance' });
  return state;
}
function permutations<T>(items: readonly T[]): T[][] {
  return items.length ? items.flatMap((item, index) => permutations(items.filter((_, i) => i !== index)).map(rest => [item, ...rest])) : [[]];
}

test('三档全部146种完整排列：仅证词一致的计划能开演；错误保留作品并定位最早冲突', () => {
  let total = 0;
  for (const chapter of ['first', 'core', 'return'] as const) {
    for (const events of permutations(scripts[chapter])) {
      total++;
      const initial = planned(chapter, events);
      const result = reduceTheatre(initial, { type: 'rehearse' });
      const correct = JSON.stringify(events) === JSON.stringify(scripts[chapter]);
      assert.equal(result.phase, correct ? 'rehearsing' : 'planning');
      assert.deepEqual(result.plan, events);
      assert.equal(result.stage.droppedAt, null);
      if (!correct) assert.ok(result.feedback?.clueId);
    }
  }
  assert.equal(total, 146);
  const wrong = reduceTheatre(planned('core', ['tie', 'dock', 'drop', 'give']), { type: 'rehearse' });
  assert.equal(wrong.feedback?.clueId, 'rope');
  const returned = reduceTheatre(planned('return', ['return', 'give', 'drop', 'dock', 'tie']), { type: 'rehearse' });
  assert.equal(returned.feedback?.clueId, 'return');
});

test('逐拍纸偶持剑与落点同时间带联动，最后合法一拍后才开放寻找', () => {
  let state = planned('core');
  assert.equal(getTheatreFrame(state).stage.droppedAt, null);
  assert.equal(act(state, { type: 'search' }), state);
  state = reduceTheatre(state, { type: 'rehearse' });
  assert.equal(state.frame, 0);
  state = reduceTheatre(state, { type: 'advance' });
  assert.equal(state.stage.holder, 'aqing');
  assert.equal(state.stage.droppedAt, null);
  state = reduceTheatre(state, { type: 'advance' });
  assert.equal(state.stage.holder, null);
  assert.equal(state.stage.droppedAt, 'bridge');
  assert.equal(state.stage.boat, 'river');
  assert.equal(state.phase, 'rehearsing');
  state = reduceTheatre(state, { type: 'advance' });
  assert.equal(state.stage.boat, 'dock');
  assert.equal(state.stage.droppedAt, 'bridge');
  assert.equal(state.phase, 'rehearsing');
  state = reduceTheatre(state, { type: 'advance' });
  assert.equal(state.stage.redRope, true);
  assert.equal(state.phase, 'search');
  assert.equal(reduceTheatre(state, { type: 'advance' }), state);
  assert.equal(run('first').stage.droppedAt, 'willow');
  let returned = reduceTheatre(planned('return'), { type: 'rehearse' });
  returned = reduceTheatre(returned, { type: 'advance' });
  assert.equal(returned.stage.holder, 'aqing');
  returned = reduceTheatre(returned, { type: 'advance' });
  assert.equal(returned.stage.holder, 'ahe');
  returned = reduceTheatre(returned, { type: 'advance' });
  assert.equal(returned.stage.droppedAt, 'willow');
  assert.equal(run('return').stage.droppedAt, 'willow');
});

test('三档正确地点两种主动寻找都可谢幕；错误地点不清空，变式不能复用石桥', () => {
  for (const chapter of ['first', 'core', 'return'] as const) {
    for (const method of ['boat', 'shore'] as const) {
      let state = run(chapter);
      state = reduceTheatre(state, { type: 'select-method', method });
      state = reduceTheatre(state, { type: 'select-location', location: 'dock' });
      const wrong = reduceTheatre(state, { type: 'search' });
      assert.equal(wrong.phase, 'search');
      assert.deepEqual(wrong.plan, state.plan);
      assert.deepEqual(wrong.stage, state.stage);
      state = reduceTheatre(wrong, { type: 'select-location', location: chapter === 'core' ? 'bridge' : 'willow' });
      assert.equal(state.phase, 'search');
      state = reduceTheatre(state, { type: 'search' });
      assert.equal(state.phase, 'complete');
      assert.equal(state.method, method);
    }
  }
  let state = reduceTheatre(run('return'), { type: 'select-method', method: 'boat' });
  state = reduceTheatre(state, { type: 'select-location', location: 'bridge' });
  assert.equal(reduceTheatre(state, { type: 'search' }).phase, 'search');
  assert.equal(reduceTheatre(run('core'), { type: 'search' }).phase, 'search');
});

test('错误原位移位/撤回；编辑重置舞台不丢计划；排演及暂停冻结输入，无自动续播', () => {
  let state = planned('first', ['dock', 'drop']);
  state = reduceTheatre(state, { type: 'rehearse' });
  state = reduceTheatre(state, { type: 'move', from: 1, to: 0 });
  assert.deepEqual(state.plan, ['drop', 'dock']);
  assert.equal(state.feedback, null);
  state = reduceTheatre(state, { type: 'remove', index: 1 });
  assert.equal(reduceTheatre(state, { type: 'rehearse' }).phase, 'planning');
  state = reduceTheatre(state, { type: 'append', event: 'dock' });
  state = reduceTheatre(state, { type: 'rehearse' });
  for (const action of [{ type: 'append', event: 'give' }, { type: 'move', from: 1, to: 0 }, { type: 'remove', index: 0 }, { type: 'rehearse' }]) assert.equal(act(state, action), state);
  state = reduceTheatre(state, { type: 'advance' });
  const paused = reduceTheatre(state, { type: 'pause' });
  for (const action of [{ type: 'advance' }, { type: 'edit' }, { type: 'search' }, { type: 'append', event: 'dock' }]) assert.equal(act(paused, action), paused);
  state = reduceTheatre(paused, { type: 'resume' });
  assert.equal(state.frame, 1);
  state = reduceTheatre(state, { type: 'edit' });
  assert.equal(state.phase, 'planning');
  assert.deepEqual(state.plan, ['drop', 'dock']);
  assert.equal(state.stage.droppedAt, null);
  assert.equal(state.frame, 0);
  assert.equal(reduceTheatre(state, { type: 'advance' }), state);
  assert.deepEqual(reduceTheatre(state, { type: 'restart' }), createTheatre('first'));
});

test('闭集输入、对象ID、原型值、重复、非法索引、未知帮助均拒绝；输入冻结可复现', () => {
  for (const id of ['constructor', '__proto__', 'toString', {}, null, 1]) assert.throws(() => createTheatre(id as TheatreChapterId), RangeError);
  const initial = planned('core');
  assert.ok(Object.isFrozen(initial));
  assert.ok(Object.isFrozen(initial.plan));
  assert.ok(Object.isFrozen(initial.stage));
  const invalid = [null, [], {}, { type: 'help' }, { type: '__proto__' }, { type: 'append', event: 'give' },
    ...['constructor', '__proto__', 'toString', {}, ['drop'], null].map(event => ({ type: 'append', event })),
    ...[-1, 0.5, NaN, Infinity, '0', {}, 4].flatMap(index => [{ type: 'remove', index }, { type: 'move', from: index, to: 0 }, { type: 'move', from: 0, to: index }]),
    Object.create({ type: 'restart' }), Object.assign(Object.create({ index: 0 }), { type: 'remove' }),
  ];
  for (const action of invalid) assert.equal(act(initial, action), initial);
  const action = Object.freeze({ type: 'rehearse' as const });
  assert.deepEqual(reduceTheatre(initial, action), reduceTheatre(initial, action));
  assert.equal(initial.phase, 'planning');
  const search = run('core');
  for (const value of ['constructor', '__proto__', {}, null]) {
    assert.equal(act(search, { type: 'select-location', location: value }), search);
    assert.equal(act(search, { type: 'select-method', method: value }), search);
  }
  const duplicate = { ...initial, plan: ['give', 'give', 'dock', 'tie'] as const };
  assert.equal(reduceTheatre(duplicate, { type: 'rehearse' }).phase, 'planning');
  const unknown = { ...initial, plan: ['constructor', 'drop', 'dock', 'tie'] as unknown as TheatreEvent[] };
  assert.equal(reduceTheatre(unknown, { type: 'rehearse' }).phase, 'planning');
});

test('draft原创来源与原典卡独立于主库；道具盘不泄露完整顺序，状态不预告答案', () => {
  for (const chapter of THEATRE_CHAPTERS) {
    assert.equal(chapter.metadata.status, 'draft');
    assert.equal(chapter.metadata.contentVersion, 'theatre-r1');
    assert.equal(chapter.metadata.sourceId, 'R14');
    assert.match(chapter.metadata.sourceUrl, /ID=43/);
    assert.match(chapter.originalCard.adaptation, /不是原故事/);
    assert.notDeepEqual(chapter.events, scripts[chapter.id]);
    assert.equal(getTheatreFrame(createTheatre(chapter.id)).stage.droppedAt, null);
    assert.ok(Object.isFrozen(chapter.clues));
  }
});


test('主动另一解法仅从未暂停谢幕进入寻找，保留已演作品并等待主动选方法与寻找', () => {
  const planning = planned('core');
  const rehearsing = reduceTheatre(planning, { type: 'rehearse' });
  const search = run('core');
  for (const state of [planning, rehearsing, search]) {
    assert.equal(reduceTheatre(state, { type: 'another-method' }), state);
  }
  let complete = reduceTheatre(search, { type: 'select-location', location: 'bridge' });
  complete = reduceTheatre(complete, { type: 'select-method', method: 'boat' });
  complete = reduceTheatre(complete, { type: 'search' });
  assert.equal(complete.phase, 'complete');
  const paused = reduceTheatre(complete, { type: 'pause' });
  assert.equal(reduceTheatre(paused, { type: 'another-method' }), paused);
  const resumed = reduceTheatre(paused, { type: 'resume' });
  let next = reduceTheatre(resumed, { type: 'another-method' });
  assert.equal(next.phase, 'search');
  assert.equal(next.plan, complete.plan);
  assert.equal(next.stage, complete.stage);
  assert.equal(next.frame, complete.frame);
  assert.equal(next.location, complete.location);
  assert.equal(next.method, null);
  assert.equal(next.feedback, null);
  assert.equal(reduceTheatre(next, { type: 'search' }).phase, 'search');
  next = reduceTheatre(next, { type: 'select-method', method: 'shore' });
  assert.equal(next.phase, 'search');
  next = reduceTheatre(next, { type: 'search' });
  assert.equal(next.phase, 'complete');
  assert.equal(next.method, 'shore');
  assert.match(next.feedback!.message, /岸上纸偶接力/);
});
