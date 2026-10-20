import assert from 'node:assert/strict';
import test from 'node:test';
import { createTheatre, reduceTheatre, getTheatreFrame, getTheatreComparison, THEATRE_DIRECTOR_LINES, THEATRE_CHAPTERS } from '../packages/family/theatre.ts';
import type { TheatreAction, TheatreChapterId, TheatreEvent, TheatreState } from '../packages/family/theatre.ts';
const scripts: Record<TheatreChapterId, TheatreEvent[]> = {
  first: ['drop', 'dock'], core: ['give', 'drop', 'dock', 'tie'], return: ['give', 'return', 'drop', 'dock', 'tie'],
};
function planned(chapter: TheatreChapterId, events = scripts[chapter]): TheatreState {
  return events.reduce((state, event) => reduceTheatre(state, { type: 'append', event }), createTheatre(chapter));
}
function act(state: TheatreState, action: unknown) { return reduceTheatre(state, action as TheatreAction); }
function watching(chapter: TheatreChapterId): TheatreState {
  let state = reduceTheatre(planned(chapter), { type: 'rehearse' });
  state = reduceTheatre(state, { type: 'select-location', location: 'dock' });
  return reduceTheatre(state, { type: 'watch' });
}
function run(chapter: TheatreChapterId): TheatreState {
  let state = watching(chapter);
  for (let i = 0; i < scripts[chapter].length; i++) state = reduceTheatre(state, { type: 'advance' });
  return state;
}
function permutations<T>(items: readonly T[]): T[][] {
  return items.length ? items.flatMap((item, index) => permutations(items.filter((_, i) => i !== index)).map(rest => [item, ...rest])) : [[]];
}

test('三档全部146种完整排列：合法计划先猜再演并能找回；错误保留作品并定位最早冲突', () => {
  let total = 0;
  for (const chapter of ['first', 'core', 'return'] as const) {
    for (const events of permutations(scripts[chapter])) {
      total++;
      const initial = planned(chapter, events);
      const result = reduceTheatre(initial, { type: 'rehearse' });
      const correct = JSON.stringify(events) === JSON.stringify(scripts[chapter]);
      assert.equal(result.phase, correct ? 'predicting' : 'planning');
      assert.deepEqual(result.plan, events);
      assert.equal(result.stage.droppedAt, null);
      if (!correct) {
        assert.ok(result.feedback?.clueId);
        const eventIndex = result.feedback?.eventIndex;
        assert.ok(Number.isInteger(eventIndex) && eventIndex! >= 0 && eventIndex! < events.length);
        // 三章证词均约束成唯一完整顺序，最早偏离该顺序的事件就是首个冲突。
        assert.equal(eventIndex, events.findIndex((event, index) => event !== scripts[chapter][index]));
        const conflict = events[eventIndex!];
        assert.equal(result.feedback?.clueId, conflict === 'tie' ? 'rope' : conflict === 'dock' ? 'travel' : chapter === 'return' ? 'return' : 'handoff');
      }
      if (correct) {
        let state = reduceTheatre(result, { type: 'select-location', location: chapter === 'core' ? 'bridge' : 'willow' });
        state = reduceTheatre(state, { type: 'watch' });
        for (const _event of events) state = reduceTheatre(state, { type: 'advance' });
        assert.equal(state.phase, 'search');
        state = reduceTheatre(state, { type: 'select-method', method: 'boat' });
        assert.equal(reduceTheatre(state, { type: 'search' }).phase, 'complete');
      }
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
  assert.equal(state.phase, 'predicting');
  assert.equal(state.frame, 0);
  state = reduceTheatre(state, { type: 'select-location', location: 'dock' });
  state = reduceTheatre(state, { type: 'watch' });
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
  assert.equal(state.location, 'dock');
  assert.equal(reduceTheatre(state, { type: 'advance' }), state);
  assert.equal(run('first').stage.droppedAt, 'willow');
  let returned = watching('return');
  returned = reduceTheatre(returned, { type: 'advance' });
  assert.equal(returned.stage.holder, 'aqing');
  returned = reduceTheatre(returned, { type: 'advance' });
  assert.equal(returned.stage.holder, 'ahe');
  returned = reduceTheatre(returned, { type: 'advance' });
  assert.equal(returned.stage.droppedAt, 'willow');
  assert.equal(run('return').stage.droppedAt, 'willow');
});

test('必须主动猜地点才能watch，不能靠advance、寻找或选方法绕过；暂停不自动开演', () => {
  const planning = planned('core');
  assert.equal(reduceTheatre(planning, { type: 'watch' }), planning);
  let state = reduceTheatre(planning, { type: 'rehearse' });
  assert.equal(state.phase, 'predicting');
  assert.equal(state.location, null);
  assert.equal(state.method, null);
  assert.equal(state.frame, 0);
  assert.equal(getTheatreFrame(state).canWatch, false);
  assert.equal(getTheatreFrame(state).canSearch, false);
  for (const action of [{ type: 'advance' }, { type: 'search' }, { type: 'select-method', method: 'boat' }]) assert.equal(act(state, action), state);
  const unchosen = reduceTheatre(state, { type: 'watch' });
  assert.equal(unchosen.phase, 'predicting');
  assert.equal(unchosen.location, null);
  assert.deepEqual(unchosen.stage, state.stage);
  assert.equal(unchosen.plan, state.plan);
  assert.ok(unchosen.feedback?.message);
  assert.equal(Object.prototype.hasOwnProperty.call(unchosen.feedback!, 'eventIndex'), false);
  state = reduceTheatre(unchosen, { type: 'select-location', location: 'willow' });
  assert.equal(state.feedback, null);
  assert.equal(getTheatreFrame(state).canWatch, true);
  const paused = reduceTheatre(state, { type: 'pause' });
  assert.equal(getTheatreFrame(paused).canWatch, false);
  for (const action of [{ type: 'watch' }, { type: 'advance' }, { type: 'select-location', location: 'bridge' }, { type: 'edit' }]) assert.equal(act(paused, action), paused);
  state = reduceTheatre(paused, { type: 'resume' });
  assert.equal(state.phase, 'predicting');
  assert.equal(state.frame, 0);
  state = reduceTheatre(state, { type: 'watch' });
  assert.equal(state.phase, 'rehearsing');
  assert.equal(state.location, 'willow');
  assert.equal(state.method, null);
  assert.equal(state.paused, false);
  assert.equal(state.frame, 0);
  assert.deepEqual(state.stage, createTheatre('core').stage);
  assert.equal(getTheatreFrame(state).canWatch, false);
  assert.equal(reduceTheatre(state, { type: 'watch' }), state);
  assert.equal(reduceTheatre(state, { type: 'select-location', location: 'bridge' }), state);
  const search = run('core');
  assert.equal(reduceTheatre(search, { type: 'watch' }), search);
});

test('猜想可反复改且不评判，寻找时原地改猜想不丢整段作品', () => {
  let state = reduceTheatre(planned('core'), { type: 'rehearse' });
  const plan = state.plan;
  const initialStage = state.stage;
  for (const location of ['bridge', 'willow', 'dock'] as const) {
    state = reduceTheatre(state, { type: 'select-location', location });
    assert.equal(state.phase, 'predicting');
    assert.equal(state.location, location);
    assert.equal(state.feedback, null);
    assert.equal(state.plan, plan);
    assert.equal(state.stage, initialStage);
    assert.equal(state.frame, 0);
  }
  state = reduceTheatre(state, { type: 'watch' });
  for (const _event of state.plan) state = reduceTheatre(state, { type: 'advance' });
  assert.equal(state.location, 'dock');
  assert.equal(state.feedback, null);
  state = reduceTheatre(state, { type: 'select-method', method: 'shore' });
  const searched = reduceTheatre(state, { type: 'search' });
  assert.equal(searched.phase, 'search');
  state = reduceTheatre(searched, { type: 'select-location', location: 'bridge' });
  assert.equal(state.plan, searched.plan);
  assert.equal(state.stage, searched.stage);
  assert.equal(state.frame, searched.frame);
  assert.equal(state.method, 'shore');
  assert.equal(state.feedback, null);
  assert.equal(state.phase, 'search');
  assert.equal(reduceTheatre(state, { type: 'search' }).phase, 'complete');
});

test('公开舞台直到找回才展示落点，真实事实仍留在引擎；另一方法重新隐藏落点', () => {
  for (const chapter of ['first', 'core', 'return'] as const) {
    let state = reduceTheatre(planned(chapter), { type: 'rehearse' });
    assert.equal(getTheatreFrame(state).stage.droppedAt, null);
    state = reduceTheatre(state, { type: 'select-location', location: chapter === 'core' ? 'bridge' : 'willow' });
    state = reduceTheatre(state, { type: 'watch' });
    for (const _event of state.plan) {
      state = reduceTheatre(state, { type: 'advance' });
      const frame = getTheatreFrame(state);
      assert.equal(frame.stage.droppedAt, null);
      assert.equal(frame.canSearch, state.phase === 'search');
      assert.ok(Object.isFrozen(frame.stage));
    }
    const actualLocation = chapter === 'core' ? 'bridge' : 'willow';
    assert.equal(state.stage.droppedAt, actualLocation);
    assert.equal(getTheatreFrame(reduceTheatre(state, { type: 'pause' })).canSearch, false);
    state = reduceTheatre(state, { type: 'select-method', method: 'boat' });
    state = reduceTheatre(state, { type: 'search' });
    assert.equal(state.phase, 'complete');
    assert.equal(getTheatreFrame(state).stage.droppedAt, actualLocation);
    assert.equal(getTheatreFrame(state).canSearch, false);
    assert.equal(getTheatreFrame(state).canWatch, false);
    assert.equal(reduceTheatre(state, { type: 'watch' }), state);
    state = reduceTheatre(state, { type: 'another-method' });
    assert.equal(state.stage.droppedAt, actualLocation);
    assert.equal(getTheatreFrame(state).stage.droppedAt, null);
    assert.equal(state.method, null);
    assert.equal(reduceTheatre(state, { type: 'search' }).phase, 'search');
  }
});

test('预测、演出、寻找均可回编辑：保留时间带并清空帧、舞台和选择', () => {
  for (const state of [reduceTheatre(planned('core'), { type: 'rehearse' }), watching('core'), run('core')]) {
    const edited = reduceTheatre(state, { type: 'edit' });
    assert.equal(edited.phase, 'planning');
    assert.equal(edited.plan, state.plan);
    assert.equal(edited.frame, 0);
    assert.deepEqual(edited.stage, createTheatre('core').stage);
    assert.equal(edited.location, null);
    assert.equal(edited.method, null);
    assert.equal(edited.feedback, null);
    assert.ok(Object.isFrozen(edited));
    assert.ok(Object.isFrozen(edited.stage));
    assert.equal(reduceTheatre(edited, { type: 'rehearse' }).phase, 'predicting');
  }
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
      assert.equal(wrong.location, 'dock');
      assert.equal(wrong.method, method);
      assert.equal(Object.prototype.hasOwnProperty.call(wrong.feedback!, 'eventIndex'), false);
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
  const incomplete = reduceTheatre(state, { type: 'rehearse' });
  assert.equal(incomplete.phase, 'planning');
  assert.equal(Object.prototype.hasOwnProperty.call(incomplete.feedback!, 'eventIndex'), false);
  state = reduceTheatre(state, { type: 'append', event: 'dock' });
  state = reduceTheatre(state, { type: 'rehearse' });
  for (const action of [{ type: 'append', event: 'give' }, { type: 'move', from: 1, to: 0 }, { type: 'remove', index: 0 }, { type: 'rehearse' }]) assert.equal(act(state, action), state);
  state = reduceTheatre(state, { type: 'select-location', location: 'dock' });
  state = reduceTheatre(state, { type: 'watch' });
  state = reduceTheatre(state, { type: 'advance' });
  const paused = reduceTheatre(state, { type: 'pause' });
  for (const action of [{ type: 'advance' }, { type: 'watch' }, { type: 'edit' }, { type: 'search' }, { type: 'append', event: 'dock' }, { type: 'select-location', location: 'willow' }, { type: 'select-method', method: 'shore' }]) assert.equal(act(paused, action), paused);
  state = reduceTheatre(paused, { type: 'resume' });
  assert.equal(state.frame, 1);
  state = reduceTheatre(state, { type: 'edit' });
  assert.equal(state.phase, 'planning');
  assert.deepEqual(state.plan, ['drop', 'dock']);
  assert.equal(state.stage.droppedAt, null);
  assert.equal(state.frame, 0);
  assert.equal(state.location, null);
  assert.equal(state.method, null);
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
  const predicting = reduceTheatre(initial, { type: 'rehearse' });
  for (const value of ['constructor', '__proto__', 'toString', {}, ['willow'], null, undefined, 1]) {
    for (const state of [predicting, search]) assert.equal(act(state, { type: 'select-location', location: value }), state);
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
    assert.equal(chapter.metadata.contentVersion, 'theatre-r2');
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
  const predicting = reduceTheatre(planning, { type: 'rehearse' });
  const rehearsing = watching('core');
  const search = run('core');
  for (const state of [planning, predicting, rehearsing, search]) {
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

test('导演比较只重放合法已完成作品，落剑前持剑事实不受找回方法影响', () => {
  for (const chapter of ['core', 'return'] as const) {
    for (const method of ['boat', 'shore'] as const) {
      const searching = run(chapter);
      for (const state of [createTheatre(chapter), planned(chapter), watching(chapter), searching]) assert.equal(getTheatreComparison(state), null);
      let complete = reduceTheatre(searching, {type:'select-location', location:chapter==='core'?'bridge':'willow'});
      complete = reduceTheatre(complete, {type:'select-method', method});
      complete = reduceTheatre(complete, {type:'search'});
      const snap = getTheatreComparison(complete)!;
      assert.equal(snap.beforeDrop.holder, chapter==='core'?'aqing':'ahe');
      assert.equal(snap.beforeDrop.boat, 'river');
      assert.equal(snap.beforeDrop.droppedAt, null);
      assert.equal(snap.droppedAt, complete.stage.droppedAt);
      assert.equal(snap.line, THEATRE_DIRECTOR_LINES[chapter]);
      assert.ok(Object.isFrozen(snap) && Object.isFrozen(snap.beforeDrop));
      assert.equal(getTheatreComparison(reduceTheatre(complete, {type:'another-method'})), null);
      for (const patch of [{frame:0}, {plan:[...complete.plan].reverse()}, {location:'dock'}, {method:null}, {stage:{...complete.stage, droppedAt:'dock'}}, {stage:{...complete.stage, holder:'ahe'}}]) assert.equal(getTheatreComparison({...complete,...patch} as TheatreState),null);
    }
  }
  assert.equal(getTheatreComparison(run('first')), null);
});
