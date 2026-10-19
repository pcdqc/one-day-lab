/** 两位客人按订单共同搭造型；不推进游戏、计时或发声。 */
import { cafeBeats } from './cafe-play.ts';
import type { CafeShape } from './cafe-play.ts';
import type { Counts, Orders } from './kitchen.ts';

export type CafeDuetResult = 'friend' | 'kite' | 'shelter' | 'solo-round' | 'solo-roof';
export interface CafeDuetScene {
  readonly index: number;
  readonly rabbit: CafeShape | null;
  readonly bear: CafeShape | null;
  readonly result: CafeDuetResult;
}
export interface CafeDuetFrame {
  readonly index: number;
  readonly scene: CafeDuetScene;
  readonly step: 'take' | 'join';
}

function validCounts(counts: Counts): boolean {
  if (!counts || typeof counts !== 'object') return false;
  const { apple, strawberry } = counts;
  return Number.isInteger(apple) && Number.isInteger(strawberry) && apple >= 0 && strawberry >= 0
    && apple + strawberry >= 1 && apple + strawberry <= 3;
}

function result(rabbit: CafeShape | null, bear: CafeShape | null): CafeDuetResult {
  if (rabbit === null || bear === null) return (rabbit ?? bear) === 'round' ? 'solo-round' : 'solo-roof';
  if (rabbit !== bear) return 'shelter';
  return rabbit === 'round' ? 'friend' : 'kite';
}

export function cafeDuetScenes(orders: Orders): readonly CafeDuetScene[] {
  if (!orders || !validCounts(orders.rabbit) || !validCounts(orders.bear)) return [];
  const rabbitBeats = cafeBeats(orders.rabbit);
  const bearBeats = cafeBeats(orders.bear);
  return Array.from({ length: Math.max(rabbitBeats.length, bearBeats.length) }, (_, index) => {
    const rabbit = rabbitBeats[index]?.shape ?? null;
    const bear = bearBeats[index]?.shape ?? null;
    return { index, rabbit, bear, result: result(rabbit, bear) };
  });
}

export function cafeDuetFrames(orders: Orders): readonly CafeDuetFrame[] {
  return cafeDuetScenes(orders).flatMap(scene => [
    { index: scene.index * 2, scene, step: 'take' as const },
    { index: scene.index * 2 + 1, scene, step: 'join' as const },
  ]);
}
