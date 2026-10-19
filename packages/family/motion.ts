/** 动作火车纯规则；计时、声音、家庭确认与贴纸由调用者管理。 */
export type MoveId = 'clap' | 'wave' | 'palms';
export type Actor = 'adult' | 'child';
export type MotionMoves = readonly [MoveId | null, MoveId | null] | readonly [MoveId | null, MoveId | null, MoveId | null];
export type MotionPhase = 'edit' | 'playing' | 'paused' | 'finished' | 'challenge' | 'challenge-result';
export interface MotionChallenge {
  readonly moves: readonly MoveId[];
  readonly gap: number;
  readonly status: 'open' | 'wrong' | 'right' | 'skipped';
  readonly picked: MoveId | null;
  readonly hint: boolean;
}
export interface MotionState {
  readonly length: 2 | 3;
  readonly moves: MotionMoves;
  readonly leader: Actor;
  readonly slot: number;
  readonly phase: MotionPhase;
  readonly cursor: number;
  readonly challenge: MotionChallenge | null;
}
export type MotionAction =
  | { readonly type: 'pick'; readonly move: MoveId }
  | { readonly type: 'slot'; readonly index: number }
  | { readonly type: 'length'; readonly value: 2 | 3 }
  | { readonly type: 'challenge'; readonly gap: number }
  | { readonly type: 'answer'; readonly move: MoveId }
  | { readonly type: 'play' | 'pause' | 'resume' | 'replay' | 'step' | 'tick' | 'hint' | 'skip' | 'edit' | 'swap' };
export interface MotionBeat {
  /** 整列的零起始拍号。 */
  readonly position: number;
  readonly group: 0 | 1;
  readonly sourceIndex: number;
  readonly move: MoveId | null;
}
const isMove = (value: unknown): value is MoveId => value === 'clap' || value === 'wave' || value === 'palms';
const other = (actor: Actor): Actor => actor === 'adult' ? 'child' : 'adult';
const validIndex = (index: unknown, length: number): index is number => typeof index === 'number' && Number.isInteger(index) && index >= 0 && index < length;
const complete = (state: MotionState): boolean => state.moves.every(isMove);
const copyMoves = (moves: MotionMoves): [MoveId | null, MoveId | null] | [MoveId | null, MoveId | null, MoveId | null] => moves.length === 2 ? [moves[0], moves[1]] : [moves[0], moves[1], moves[2]];

export function createMotion(leader: Actor = 'adult'): MotionState {
  return { length: 2, moves: [null, null], leader: leader === 'child' ? 'child' : 'adult', slot: 0, phase: 'edit', cursor: -1, challenge: null };
}

export function motionActor(state: MotionState, slot: number): Actor {
  return validIndex(slot, state.length) && slot % 2 === 1 ? other(state.leader) : state.leader;
}

export function motionFrame(state: MotionState): readonly MotionBeat[] {
  const moves = state.challenge?.moves ?? state.moves;
  const frame: MotionBeat[] = [];
  for (const group of [0, 1] as const) {
    for (let sourceIndex = 0; sourceIndex < state.length; sourceIndex++) {
      const hidden = group === 1 && state.challenge?.gap === sourceIndex && state.challenge.status !== 'right';
      frame.push({ position: group * state.length + sourceIndex, group, sourceIndex, move: hidden ? null : moves[sourceIndex] ?? null });
    }
  }
  return frame;
}

export function reduceMotion(state: MotionState, action: MotionAction): MotionState {
  if (!action || typeof action !== 'object') return state;
  switch (action.type) {
    case 'pick': {
      if (state.phase !== 'edit' || !isMove(action.move)) return state;
      const moves = copyMoves(state.moves);
      moves[state.slot] = action.move;
      let slot = state.slot;
      for (let offset = 1; offset < state.length; offset++) {
        const candidate = (state.slot + offset) % state.length;
        if (moves[candidate] === null) { slot = candidate; break; }
      }
      return { ...state, moves, slot, cursor: -1, challenge: null };
    }
    case 'slot':
      return state.phase === 'edit' && validIndex(action.index, state.length) ? { ...state, slot: action.index, cursor: -1, challenge: null } : state;
    case 'length': {
      if (state.phase !== 'edit' || (action.value !== 2 && action.value !== 3)) return state;
      const moves: MotionMoves = action.value === 2 ? [state.moves[0], state.moves[1]] : [state.moves[0], state.moves[1], state.moves[2] ?? null];
      return { ...state, length: action.value, moves, slot: Math.min(state.slot, action.value - 1), cursor: -1, challenge: null };
    }
    case 'play':
      return (state.phase === 'edit' || state.phase === 'finished') && complete(state) ? { ...state, moves: copyMoves(state.moves), phase: 'playing', cursor: 0, challenge: null } : state;
    case 'pause':
      return state.phase === 'playing' ? { ...state, phase: 'paused' } : state;
    case 'resume':
      return state.phase === 'paused' ? { ...state, phase: 'playing' } : state;
    case 'replay':
      return state.phase === 'paused' ? { ...state, phase: 'playing', cursor: 0 } : state;
    case 'tick':
      if (state.phase !== 'playing') return state;
      return state.cursor + 1 < state.length * 2 ? { ...state, cursor: state.cursor + 1 } : { ...state, phase: 'finished' };
    case 'step':
      if (!(state.phase === 'edit' || state.phase === 'paused' || state.phase === 'finished') || !complete(state)) return state;
      if (state.phase === 'finished') return { ...state, phase: 'paused', cursor: 0 };
      return state.cursor + 1 < state.length * 2 ? { ...state, moves: copyMoves(state.moves), phase: 'paused', cursor: state.cursor + 1 } : { ...state, phase: 'finished' };
    case 'challenge': {
      if (!(state.phase === 'edit' || state.phase === 'paused' || state.phase === 'finished') || !complete(state) || !validIndex(action.gap, state.length)) return state;
      const moves = state.moves.filter(isMove);
      return { ...state, phase: 'challenge', cursor: -1, challenge: { moves, gap: action.gap, status: 'open', picked: null, hint: false } };
    }
    case 'answer': {
      if (state.phase !== 'challenge' || !state.challenge || !isMove(action.move)) return state;
      const right = action.move === state.challenge.moves[state.challenge.gap];
      return { ...state, phase: right ? 'challenge-result' : 'challenge', challenge: { ...state.challenge, status: right ? 'right' : 'wrong', picked: action.move } };
    }
    case 'hint':
      return state.phase === 'challenge' && state.challenge ? { ...state, challenge: { ...state.challenge, hint: true } } : state;
    case 'skip':
      return state.phase === 'challenge' && state.challenge ? { ...state, phase: 'challenge-result', challenge: { ...state.challenge, status: 'skipped' } } : state;
    case 'edit':
      return ['paused', 'finished', 'challenge', 'challenge-result'].includes(state.phase) ? { ...state, phase: 'edit', cursor: -1, challenge: null } : state;
    case 'swap':
      return ['edit', 'finished', 'challenge-result'].includes(state.phase) ? { ...state, phase: 'edit', leader: other(state.leader), cursor: -1, challenge: null } : state;
    default:
      return state;
  }
}
