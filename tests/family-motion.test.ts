import assert from 'node:assert/strict';
import test from 'node:test';
import { createMotion, reduceMotion, motionFrame, motionActor } from '../packages/family/motion.ts';
import type { MoveId, MotionAction, MotionState } from '../packages/family/motion.ts';

const options: readonly MoveId[] = ['clap', 'wave', 'palms'];
function composition(moves: readonly MoveId[]): MotionState {
  let state = createMotion();
  if (moves.length === 3) state = reduceMotion(state, { type: 'length', value: 3 });
  for (const move of moves) state = reduceMotion(state, { type: 'pick', move });
  return state;
}
function freezeState(state: MotionState): MotionState {
  Object.freeze(state.moves);
  if (state.challenge) { Object.freeze(state.challenge.moves); Object.freeze(state.challenge); }
  return Object.freeze(state);
}
function finish(state: MotionState): MotionState {
  let current = reduceMotion(state, { type: 'play' });
  for (let beat = 0; beat < state.length * 2; beat++) current = reduceMotion(current, { type: 'tick' });
  return current;
}

test('全部9个两节与27个三节作品，两组重复且每个缺口只有一个动作答案（共99个缺口）', () => {
  const works: MoveId[][] = [];
  for (const a of options) for (const b of options) {
    works.push([a, b]);
    for (const c of options) works.push([a, b, c]);
  }
  assert.equal(works.filter(work => work.length === 2).length, 9);
  assert.equal(works.filter(work => work.length === 3).length, 27);
  let gaps = 0;
  for (const moves of works) {
    const state = freezeState(composition(moves));
    assert.deepEqual(state.moves, moves);
    assert.deepEqual(motionFrame(state).map(beat => beat.move), [...moves, ...moves]);
    for (let gap = 0; gap < moves.length; gap++) {
      gaps++;
      const challenge = freezeState(reduceMotion(state, { type: 'challenge', gap }));
      assert.notStrictEqual(challenge.challenge?.moves, state.moves);
      const frame = motionFrame(challenge);
      assert.deepEqual(frame.slice(0, moves.length).map(beat => beat.move), moves);
      assert.deepEqual(frame.map(({ position, group, sourceIndex }) => [position, group, sourceIndex]),
        Array.from({ length: moves.length * 2 }, (_, i) => [i, i < moves.length ? 0 : 1, i % moves.length]));
      assert.equal(frame[moves.length + gap].move, null);
      assert.equal(frame.filter(beat => beat.move === null).length, 1);
      const attempts = options.map(move => reduceMotion(challenge, { type: 'answer', move }));
      assert.equal(attempts.filter(attempt => attempt.phase === 'challenge-result').length, 1);
      assert.equal(attempts.find(attempt => attempt.phase === 'challenge-result')?.challenge?.picked, moves[gap]);
      const right = reduceMotion(challenge, { type: 'answer', move: moves[gap] });
      assert.deepEqual(motionFrame(right).map(beat => beat.move), [...moves, ...moves]);
      assert.equal(challenge.challenge?.status, 'open');
    }
  }
  assert.equal(gaps, 99);
});

test('编辑保留范围内作品，轮流角色按车厢，换人保留作品且清播放/挑战', () => {
  let state = createMotion();
  assert.deepEqual(state.moves, [null, null]);
  assert.equal(state.cursor, -1);
  let outOfOrder = reduceMotion(state, { type: 'length', value: 3 });
  outOfOrder = reduceMotion(outOfOrder, { type: 'slot', index: 1 });
  outOfOrder = reduceMotion(outOfOrder, { type: 'pick', move: 'palms' });
  assert.equal(outOfOrder.slot, 2);
  outOfOrder = reduceMotion(outOfOrder, { type: 'pick', move: 'wave' });
  assert.equal(outOfOrder.slot, 0);
  assert.equal(motionActor(state, 0), 'adult');
  assert.equal(motionActor(state, 1), 'child');
  state = reduceMotion(state, { type: 'pick', move: 'clap' });
  assert.equal(state.slot, 1);
  state = reduceMotion(state, { type: 'length', value: 3 });
  assert.deepEqual(state.moves, ['clap', null, null]);
  assert.equal(motionActor(state, 2), 'adult');
  state = reduceMotion(state, { type: 'pick', move: 'wave' });
  assert.equal(state.slot, 2);
  state = reduceMotion(state, { type: 'pick', move: 'palms' });
  assert.equal(state.slot, 2);
  state = reduceMotion(state, { type: 'slot', index: 0 });
  state = reduceMotion(state, { type: 'pick', move: 'wave' });
  assert.deepEqual(state.moves, ['wave', 'wave', 'palms']);
  const previous = freezeState(state);
  state = reduceMotion(state, { type: 'length', value: 2 });
  assert.deepEqual(state.moves, ['wave', 'wave']);
  assert.deepEqual(previous.moves, ['wave', 'wave', 'palms']);
  state = reduceMotion(state, { type: 'length', value: 3 });
  assert.deepEqual(state.moves, ['wave', 'wave', null]);
  state = reduceMotion(state, { type: 'slot', index: 2 });
  state = reduceMotion(state, { type: 'length', value: 2 });
  assert.equal(state.slot, 1);
  state = reduceMotion(finish(state), { type: 'swap' });
  assert.equal(state.leader, 'child');
  assert.equal(motionActor(state, 0), 'child');
  assert.equal(motionActor(state, 1), 'adult');
  assert.equal(state.phase, 'edit');
  assert.equal(state.cursor, -1);
  assert.equal(state.challenge, null);
  assert.deepEqual(state.moves, ['wave', 'wave']);
  assert.equal(reduceMotion(state, { type: 'swap' }).leader, 'adult');
});

test('播放首拍立即显示、暂停续当前拍、重播和有限tick保留末拍', () => {
  const external: [MoveId, MoveId] = ['clap', 'wave'];
  const playingSnapshot = reduceMotion({ ...createMotion(), moves: external }, { type: 'play' });
  external[0] = 'palms';
  assert.deepEqual(playingSnapshot.moves, ['clap', 'wave']);
  for (const moves of [['clap', 'wave'], ['palms', 'wave', 'clap']] as const) {
    let state = reduceMotion(composition(moves), { type: 'play' });
    assert.equal(state.cursor, 0);
    state = reduceMotion(state, { type: 'tick' });
    state = freezeState(reduceMotion(state, { type: 'pause' }));
    assert.equal(state.cursor, 1);
    assert.strictEqual(reduceMotion(state, { type: 'tick' }), state);
    state = reduceMotion(state, { type: 'resume' });
    assert.equal(state.cursor, 1);
    state = reduceMotion(reduceMotion(state, { type: 'pause' }), { type: 'replay' });
    assert.equal(state.cursor, 0);
    for (let i = 1; i < moves.length * 2; i++) {
      state = reduceMotion(state, { type: 'tick' });
      assert.equal(state.cursor, i);
      assert.equal(state.phase, 'playing');
    }
    state = reduceMotion(state, { type: 'tick' });
    assert.equal(state.phase, 'finished');
    assert.equal(state.cursor, moves.length * 2 - 1);
    for (let i = 0; i < 20; i++) assert.strictEqual(reduceMotion(state, { type: 'tick' }), state);
    assert.equal(reduceMotion(state, { type: 'play' }).cursor, 0);
  }
});

test('逐步不自动续播，末拍后再次点击走完，回去修改清除进度', () => {
  let state = composition(['clap', 'clap', 'palms']);
  for (let i = 0; i < 6; i++) {
    state = reduceMotion(freezeState(state), { type: 'step' });
    assert.equal(state.phase, 'paused');
    assert.equal(state.cursor, i);
    assert.strictEqual(reduceMotion(state, { type: 'tick' }), state);
  }
  state = reduceMotion(state, { type: 'step' });
  assert.equal(state.phase, 'finished');
  assert.equal(state.cursor, 5);
  assert.equal(reduceMotion(state, { type: 'step' }).cursor, 0);
  state = reduceMotion(state, { type: 'edit' });
  assert.equal(state.cursor, -1);
  assert.deepEqual(state.moves, ['clap', 'clap', 'palms']);
});

test('挑战快照独立，错选可重试，提示不答题，跳过不成功，修改和换人清挑战', () => {
  const external: [MoveId, MoveId] = ['clap', 'wave'];
  const source: MotionState = { ...createMotion(), moves: external };
  let state = reduceMotion(source, { type: 'challenge', gap: 1 });
  external[1] = 'palms';
  assert.deepEqual(state.challenge?.moves, ['clap', 'wave']);
  assert.equal(motionFrame(state)[1].move, 'wave');
  state = reduceMotion(freezeState(state), { type: 'answer', move: 'clap' });
  assert.equal(state.phase, 'challenge');
  assert.equal(state.challenge?.status, 'wrong');
  const snapshot = state.challenge?.moves;
  state = reduceMotion(freezeState(state), { type: 'hint' });
  assert.strictEqual(state.challenge?.moves, snapshot);
  assert.equal(state.challenge?.gap, 1);
  assert.equal(state.challenge?.hint, true);
  assert.equal(state.challenge?.status, 'wrong');
  assert.equal(motionFrame(state)[3].move, null);
  const skipped = reduceMotion(state, { type: 'skip' });
  assert.equal(skipped.phase, 'challenge-result');
  assert.equal(skipped.challenge?.status, 'skipped');
  const edited = reduceMotion(state, { type: 'edit' });
  assert.equal(edited.challenge, null);
  assert.equal(edited.cursor, -1);
  const swapped = reduceMotion(skipped, { type: 'swap' });
  assert.equal(swapped.challenge, null);
  assert.equal(swapped.leader, 'child');
  state = reduceMotion(state, { type: 'answer', move: 'wave' });
  assert.equal(state.challenge?.status, 'right');
  assert.equal(state.challenge?.gap, 1);
});

test('非法载荷与阶段返回同一引用，所有转换不修改输入', () => {
  const edit = freezeState(composition(['clap', 'wave']));
  const playing = freezeState(reduceMotion(edit, { type: 'play' }));
  const paused = freezeState(reduceMotion(playing, { type: 'pause' }));
  const finished = freezeState(finish(edit));
  const challenge = freezeState(reduceMotion(edit, { type: 'challenge', gap: 0 }));
  const result = freezeState(reduceMotion(challenge, { type: 'skip' }));
  const allowed: Record<string, readonly MotionState[]> = {
    pick: [edit], slot: [edit], length: [edit], play: [edit, finished], pause: [playing],
    resume: [paused], replay: [paused], step: [edit, paused, finished], tick: [playing],
    challenge: [edit, paused, finished], answer: [challenge], hint: [challenge], skip: [challenge],
    edit: [paused, finished, challenge, result], swap: [edit, finished, result],
  };
  const actions: MotionAction[] = [
    { type: 'pick', move: 'palms' }, { type: 'slot', index: 1 }, { type: 'length', value: 3 },
    { type: 'play' }, { type: 'pause' }, { type: 'resume' }, { type: 'replay' }, { type: 'step' },
    { type: 'tick' }, { type: 'challenge', gap: 1 }, { type: 'answer', move: 'clap' },
    { type: 'hint' }, { type: 'skip' }, { type: 'edit' }, { type: 'swap' },
  ];
  for (const state of [edit, playing, paused, finished, challenge, result]) {
    const before = JSON.stringify(state);
    for (const action of actions) {
      const next = reduceMotion(state, Object.freeze(action));
      if (!allowed[action.type].includes(state)) assert.strictEqual(next, state, `${state.phase}/${action.type}`);
      assert.equal(JSON.stringify(state), before);
    }
    for (const invalid of [null, {}, { type: 'bogus' }, { type: 'pick', move: 'jump' },
      { type: 'answer', move: null }, { type: 'length', value: '3' }, { type: 'length', value: 4 },
      ...[-1, 3, 0.5, NaN, Infinity, '1', null].flatMap(index => [{ type: 'slot', index }, { type: 'challenge', gap: index }])]) {
      assert.strictEqual(reduceMotion(state, invalid as MotionAction), state);
    }
  }
  const incomplete = freezeState(createMotion());
  for (const action of [{ type: 'play' }, { type: 'step' }, { type: 'challenge', gap: 0 }] as const) {
    assert.strictEqual(reduceMotion(incomplete, action), incomplete);
  }
});
