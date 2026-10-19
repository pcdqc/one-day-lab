/** 小店订单的假装造型与真实收到姿态；不推进游戏或表演。 */
import type { CafeState } from './cafe.ts';
import type { Counts, GuestId } from './kitchen.ts';

export type CafeTrick = 'round' | 'roof' | 'round-roof';
export interface CafeGuestPlay {
  readonly guest: GuestId;
  readonly trick: CafeTrick | null;
  readonly title: string;
  readonly symbols: readonly ('round' | 'roof')[];
  readonly posture: 'idle' | 'selected' | 'retry' | 'received';
  readonly canPerform: boolean;
}

export function cafeTrick(counts: Counts): CafeTrick | null {
  if (counts.apple > 0) return counts.strawberry > 0 ? 'round-roof' : 'round';
  return counts.strawberry > 0 ? 'roof' : null;
}

export function cafePlay(state: CafeState): Readonly<Record<GuestId, CafeGuestPlay>> {
  const receiving = state.phase === 'cook' || state.phase === 'served';
  const project = (guest: GuestId): CafeGuestPlay => {
    const trick = cafeTrick(state.orders[guest]);
    const received = receiving && state.receipts[guest] === 'received';
    const retry = receiving && state.receipts[guest] === 'retry';
    return {
      guest,
      trick,
      title: trick === 'round' ? '圆圆滚球' : trick === 'roof' ? '尖尖小屋' : trick === 'round-roof' ? '变个造型' : '',
      symbols: trick === 'round' ? ['round'] : trick === 'roof' ? ['roof'] : trick === 'round-roof' ? ['round', 'roof'] : [],
      posture: received ? 'received' : retry ? 'retry' : state.selected === guest ? 'selected' : 'idle',
      canPerform: received,
    };
  };
  return { rabbit: project('rabbit'), bear: project('bear') };
}
