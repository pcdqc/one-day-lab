/** 小店的安全显示投影；真实订单和表演规则仍由原始状态负责。 */
import { cafeFeedback, type CafeState } from './cafe.ts';
import { cafePlay, type CafeGuestPlay, type CafeShape, type CafeTrick } from './cafe-play.ts';
import type { Counts, GuestId } from './kitchen.ts';

export type CafeMode = 'picture' | 'mystery';
export type CafePurpose = 'request' | 'result';
export type CafeRevealed = Readonly<Record<GuestId, boolean>>;
export interface CafeCurrent { readonly guest: GuestId; readonly purpose: CafePurpose; readonly index: number }
export interface CafeGuestView {
  readonly answerVisible: boolean;
  readonly order: Counts | null;
  readonly play: CafeGuestPlay;
  readonly missing: Counts;
  readonly extra: Counts;
  readonly canRequest: boolean;
  readonly canReveal: boolean;
  readonly displayTrick: CafeTrick | 'none';
  readonly currentShape: CafeShape | null;
  readonly currentLabel: string;
}

const zero = (): Counts => ({ apple: 0, strawberry: 0 });
const receiving = (state: CafeState): boolean => state.phase === 'cook' || state.phase === 'served';

export function cafePerformanceAllowed(state: CafeState, mode: CafeMode, guest: GuestId, purpose: CafePurpose): boolean {
  if (guest !== 'rabbit' && guest !== 'bear') return false;
  const received = receiving(state) && state.receipts[guest] === 'received';
  if (purpose === 'result') return received;
  if (purpose !== 'request' || mode !== 'mystery' || state.phase !== 'cook' || received) return false;
  const counts = state.orders[guest];
  return Number.isInteger(counts.apple) && counts.apple >= 0
    && Number.isInteger(counts.strawberry) && counts.strawberry >= 0
    && counts.apple + counts.strawberry >= 1 && counts.apple + counts.strawberry <= 3;
}

export function cafeView(state: CafeState, mode: CafeMode, revealed: CafeRevealed, current?: CafeCurrent | null): Readonly<Record<GuestId, CafeGuestView>> {
  const plays = cafePlay(state);
  const feedback = cafeFeedback(state);
  const project = (guest: GuestId): CafeGuestView => {
    const original = plays[guest];
    const answerVisible = mode === 'picture' || state.phase === 'order'
      || (receiving(state) && (revealed[guest] || original.canPerform));
    const beat = current?.guest === guest && cafePerformanceAllowed(state, mode, guest, current.purpose)
      && Number.isInteger(current.index) && current.index >= 0 && current.index < original.beats.length
      ? original.beats[current.index] : null;
    return {
      answerVisible,
      order: answerVisible ? { ...state.orders[guest] } : null,
      play: answerVisible ? original : { ...original, trick: null, title: '', symbols: [], beats: [] },
      missing: answerVisible ? feedback.guests[guest].missing : zero(),
      extra: answerVisible ? feedback.guests[guest].extra : zero(),
      canRequest: cafePerformanceAllowed(state, mode, guest, 'request'),
      canReveal: mode === 'mystery' && state.phase === 'cook' && !revealed[guest] && !original.canPerform,
      displayTrick: beat?.shape ?? (original.canPerform && answerVisible ? original.trick ?? 'none' : 'none'),
      currentShape: beat?.shape ?? null,
      currentLabel: beat && current ? (answerVisible
        ? `第${current.index + 1}/${original.beats.length}拍，${beat.shape === 'round' ? '圆圆' : '尖尖'}`
        : `第${current.index + 1}拍，${beat.shape === 'round' ? '圆圆' : '尖尖'}`) : '',
    };
  };
  return { rabbit: project('rabbit'), bear: project('bear') };
}
