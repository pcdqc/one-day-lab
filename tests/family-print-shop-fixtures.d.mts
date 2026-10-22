import type { PrintLevel } from '../packages/family/print-shop.ts';
interface FrozenLayer { color: string; pixels: string[] }
interface FrozenWitness {
  name: string; level: PrintLevel; actions: unknown[][];
  trace: Array<{initial?: Record<string,unknown>; state?: Record<string,unknown>; changed?: boolean}>;
  finalSheet: FrozenLayer[]; accepted: Record<string,FrozenLayer[]>;
}
export const PRINT_RESEARCH: { revision: string; modelRevision: string; glyphMasks: Record<string,string[]>; witnesses: FrozenWitness[] };
