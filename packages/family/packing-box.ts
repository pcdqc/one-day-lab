/** Original draft screen toy: rigid rectangular trays, one layer, full-width +y exit. */
export type PackingId = 'mat' | 'tube' | 'box' | 'book' | 'cup' | 'ball';
export type PackingMission = 'pack' | 'book' | 'bookCup' | 'matOnly';
export type PackingPosition = [number, number, 0 | 1];
export type PackingLayout = Partial<Record<PackingId, PackingPosition | null>>;
export interface PackingLevel { id: number; name: string; board: [number, number]; pieces: PackingId[]; initial: PackingLayout; missions: PackingMission[]; task: string; }
export interface PackingTrial { mission: PackingMission; snapshot: PackingLayout; revision: number; removed: PackingId[]; done: boolean; }
export interface PackingState {
  level: number; layout: PackingLayout; revision: number; mode: 'packing' | 'trial';
  preview: { id: PackingId; at: PackingPosition } | null; trial: PackingTrial | null;
  passes: Partial<Record<PackingMission, number>>; everComplete: boolean; history: PackingLayout[];
}
export type PackingAction = { op: 'preview'; id: PackingId; at: PackingPosition } | { op: 'stow' | 'take'; id: PackingId }
  | { op: 'start'; mission: PackingMission } | { op: 'commit' | 'cancel' | 'undo' | 'checkPack' | 'return' | 'reset' };
export const PACKING_NAMES: Record<PackingId, string> = { mat: '垫', tube: '筒', box: '盒', book: '书', cup: '杯', ball: '球' };
export const PACKING_SHAPES: Record<PackingId, [number, number]> = { mat: [2, 2], tube: [1, 3], box: [1, 2], book: [1, 1], cup: [1, 1], ball: [1, 1] };
export const PACKING_MISSIONS: Record<PackingMission, string> = { pack: '全部装好', book: '拿出书', bookCup: '先书杯', matOnly: '只拿垫' };
const ids: PackingId[] = ['mat', 'tube', 'box', 'book', 'cup', 'ball'];
const A: PackingLayout = { mat: [0, 0, 0], tube: [3, 0, 0], box: [2, 0, 0], book: [0, 2, 0], cup: [1, 2, 0], ball: [2, 2, 0] };
const C: PackingLayout = { mat: [0, 1, 0], tube: [0, 0, 1], box: [3, 0, 0], book: [2, 1, 0], cup: [3, 2, 0], ball: [2, 2, 0] };
export const PACKING_LEVELS: PackingLevel[] = [
  { id: 1, name: '合上小箱', board: [3, 2], pieces: ['mat', 'book', 'cup'], initial: { mat: null, book: null, cup: null }, missions: ['pack'], task: '把垫、书、杯都装进箱。' },
  { id: 2, name: '长筒转个身', board: [4, 2], pieces: ['tube', 'box', 'book', 'cup'], initial: { tube: null, box: [0, 1, 1], book: [2, 1, 0], cup: [3, 1, 0] }, missions: ['pack'], task: '四件都装好，再合盖。可以留一格空。' },
  { id: 3, name: '装满不等于拿到', board: [4, 3], pieces: [...ids], initial: C, missions: ['book'], task: '把书拿出来。可以自己先拿挡路物。' },
  { id: 4, name: '先读书再野餐', board: [4, 3], pieces: [...ids], initial: C, missions: ['bookCup'], task: '先拿书和杯，再拿其余四件。' },
  { id: 5, name: '下雨先铺垫', board: [4, 3], pieces: [...ids], initial: A, missions: ['matOnly'], task: '只拿垫。其余五件留在原位。' },
  { id: 6, name: '两份都拿得到', board: [4, 3], pieces: [...ids], initial: A, missions: ['bookCup', 'matOnly'], task: '同一装法，分别试“先书杯”和“只拿垫”。' },
];
// Definitions cannot be changed through a state alias or exported catalogue reference.
for (const def of PACKING_LEVELS) {
  for (const p of Object.values(def.initial)) if (p) Object.freeze(p);
  Object.freeze(def.initial); Object.freeze(def.board); Object.freeze(def.pieces); Object.freeze(def.missions); Object.freeze(def);
}
Object.freeze(PACKING_LEVELS);
for (const size of Object.values(PACKING_SHAPES)) Object.freeze(size);
Object.freeze(PACKING_SHAPES); Object.freeze(PACKING_NAMES); Object.freeze(PACKING_MISSIONS);
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const object = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
export function packingLevel(id: number): PackingLevel { return PACKING_LEVELS.find(l => l.id === id) || PACKING_LEVELS[0]; }
export function createPacking(id = 1): PackingState {
  const l = packingLevel(id);
  return { level: l.id, layout: clone(l.initial), revision: 0, mode: 'packing', preview: null, trial: null, passes: {}, everComplete: false, history: [] };
}
export function packingSize(id: PackingId, p: PackingPosition): [number, number] {
  const [w, h] = PACKING_SHAPES[id]; return p[2] ? [h, w] : [w, h];
}
function position(id: PackingId, p: unknown): p is PackingPosition {
  return Array.isArray(p) && p.length === 3 && p.every(Number.isSafeInteger) && (p[2] === 0 || p[2] === 1)
    && (PACKING_SHAPES[id][0] !== PACKING_SHAPES[id][1] || p[2] === 0);
}
export function packingLegal(level: PackingLevel, layout: unknown): layout is PackingLayout {
  if (!object(layout) || Object.keys(layout).length !== level.pieces.length || !level.pieces.every(k => Object.prototype.hasOwnProperty.call(layout, k))) return false;
  const used = new Set<number>();
  for (const id of level.pieces) {
    const p = layout[id]; if (p === null) continue;
    if (!position(id, p)) return false;
    const [w, h] = packingSize(id, p);
    if (p[0] < 0 || p[1] < 0 || p[0] + w > level.board[0] || p[1] + h > level.board[1]) return false;
    for (let y = p[1]; y < p[1] + h; y++) for (let x = p[0]; x < p[0] + w; x++) {
      const cell = y * level.board[0] + x; if (used.has(cell)) return false; used.add(cell);
    }
  }
  return true;
}
export function packingAt(s: PackingState, x: number, y: number): PackingId | null {
  return packingLevel(s.level).pieces.find(k => { const p = s.layout[k]; if (!p) return false; const [w, h] = packingSize(k, p); return x >= p[0] && x < p[0] + w && y >= p[1] && y < p[1] + h; }) || null;
}
export function packingSweep(s: Pick<PackingState, 'level' | 'layout'>, id: PackingId) {
  const p = s.layout[id]; if (!p) return { blockers: [] as PackingId[], nearest: [] as PackingId[], distance: null as number | null };
  const [w, h] = packingSize(id, p), hits: Array<{ id: PackingId; distance: number }> = [];
  for (const k of packingLevel(s.level).pieces) {
    const q = s.layout[k]; if (k === id || !q) continue;
    const [ww] = packingSize(k, q);
    if (Math.max(p[0], q[0]) < Math.min(p[0] + w, q[0] + ww) && q[1] >= p[1] + h) hits.push({ id: k, distance: q[1] - p[1] - h });
  }
  const distance = hits.length ? Math.min(...hits.map(h => h.distance)) : null;
  return { blockers: hits.map(h => h.id).sort(), nearest: hits.filter(h => h.distance === distance).map(h => h.id).sort(), distance };
}
export function packingComplete(s: PackingState): boolean { return packingLevel(s.level).missions.every(m => s.passes[m] === s.revision); }
export function packingValid(s: unknown): s is PackingState {
  if (!object(s) || !PACKING_LEVELS.some(l => l.id === s.level)) return false;
  const l = packingLevel(s.level as number), layout = s.layout;
  if (!packingLegal(l, layout) || !Number.isSafeInteger(s.revision) || ((s.revision as number) < 0 || (s.revision as number) >= Number.MAX_SAFE_INTEGER) || typeof s.everComplete !== 'boolean'
    || !object(s.passes) || Object.entries(s.passes).some(([m, n]) => !l.missions.includes(m as PackingMission) || n !== s.revision)
    || !Array.isArray(s.history) || !s.history.every(h => packingLegal(l, h))) return false;
  if (s.preview !== null && (!object(s.preview) || !l.pieces.includes(s.preview.id as PackingId) || !position(s.preview.id as PackingId, s.preview.at))) return false;
  if (s.mode === 'packing') return s.trial === null;
  if (s.mode !== 'trial' || s.preview !== null || !object(s.trial)) return false;
  const tr = s.trial;
  if (!l.missions.includes(tr.mission as PackingMission) || tr.mission === 'pack' || tr.revision !== s.revision || typeof tr.done !== 'boolean'
    || !packingLegal(l, tr.snapshot) || Object.values(tr.snapshot).some(p => p === null) || !Array.isArray(tr.removed)
    || new Set(tr.removed).size !== tr.removed.length || tr.removed.some(k => !l.pieces.includes(k as PackingId))) return false;
  const current = clone(tr.snapshot);
  for (const [i, k] of (tr.removed as PackingId[]).entries()) {
    if ((tr.mission === 'matOnly' && k !== 'mat') || (tr.mission === 'bookCup' && i < 2 && k !== 'book' && k !== 'cup')
      || (tr.mission === 'book' && (tr.removed as PackingId[]).slice(0, i).includes('book'))
      || packingSweep({ level: l.id, layout: current }, k).blockers.length) return false;
    current[k] = null;
  }
  const done = tr.mission === 'book' ? tr.removed.includes('book') : tr.mission === 'matOnly' ? tr.removed.length === 1 : tr.removed.length === l.pieces.length;
  return done === tr.done && l.pieces.every(k => JSON.stringify(current[k]) === JSON.stringify(layout[k]));
}
export interface PackingResult { state: PackingState; result: string; }
export function packingStep(s: PackingState, action: unknown): PackingResult {
  const unchanged = (result: string): PackingResult => ({ state: s, result });
  if (!packingValid(s)) return unchanged('invalid-state');
  if (!object(action) || typeof action.op !== 'string') return unchanged('invalid-input');
  const a = action, l = packingLevel(s.level), k = a.id as PackingId;
  const t = clone(s), result = (r: string): PackingResult => ({ state: t, result: r });
  const mark = (m: PackingMission) => { t.passes[m] = t.revision; if (packingComplete(t)) t.everComplete = true; };
  const edit = (layout: PackingLayout) => {
    t.preview = null;
    if (JSON.stringify(layout) === JSON.stringify(s.layout)) return result('unchanged');
    t.history.push(clone(s.layout)); t.layout = layout; t.revision++; t.passes = {}; return result('edited');
  };
  switch (a.op) {
    case 'preview':
      if (s.mode !== 'packing' || !l.pieces.includes(k)) return unchanged('unavailable');
      if (!position(k, a.at)) return unchanged('invalid-input');
      t.preview = { id: k, at: [...a.at] };
      return result(packingLegal(l, { ...s.layout, [k]: a.at }) ? 'preview-valid' : 'preview-invalid');
    case 'cancel': t.preview = null; return result('cancelled');
    case 'commit':
      if (s.mode !== 'packing' || !s.preview) return unchanged('unavailable');
      if (!packingLegal(l, { ...s.layout, [s.preview.id]: s.preview.at })) return unchanged('blocked-placement');
      return edit({ ...s.layout, [s.preview.id]: [...s.preview.at] });
    case 'stow':
      if (s.mode !== 'packing' || s.preview || !l.pieces.includes(k)) return unchanged('unavailable');
      return edit({ ...s.layout, [k]: null });
    case 'undo':
      if (s.mode !== 'packing' || s.preview || !s.history.length) return unchanged('unavailable');
      t.layout = t.history.pop()!; t.revision++; t.passes = {}; return result('undone');
    case 'checkPack':
      if (s.mode !== 'packing' || s.preview || l.missions[0] !== 'pack') return unchanged('unavailable');
      if (Object.values(s.layout).includes(null)) return unchanged('missing-items');
      mark('pack'); return result('passed');
    case 'start':
      if (s.mode !== 'packing' || s.preview || a.mission === 'pack' || !l.missions.includes(a.mission as PackingMission)) return unchanged('unavailable');
      if (Object.values(s.layout).includes(null)) return unchanged('missing-items');
      t.mode = 'trial'; t.trial = { mission: a.mission as PackingMission, snapshot: clone(s.layout), revision: s.revision, removed: [], done: false };
      return result('started');
    case 'take': {
      if (s.mode !== 'trial' || !s.trial || s.trial.done || !l.pieces.includes(k)) return unchanged('unavailable');
      if (!s.layout[k]) return unchanged('already-out');
      const m = s.trial.mission;
      if (m === 'matOnly' && k !== 'mat') return unchanged('must-keep-others');
      if (m === 'bookCup' && s.trial.removed.length < 2 && k !== 'book' && k !== 'cup') return unchanged('book-cup-first');
      const bs = packingSweep(s, k).blockers;
      if (bs.length) return unchanged('blocked:' + bs.join(','));
      t.layout[k] = null; t.trial!.removed.push(k);
      if ((m === 'book' && k === 'book') || m === 'matOnly' || t.trial!.removed.length === l.pieces.length) {
        t.trial!.done = true; mark(m); return result('passed');
      }
      return result('taken');
    }
    case 'return':
      if (s.mode !== 'trial' || !s.trial) return unchanged('unavailable');
      t.layout = clone(s.trial.snapshot); t.mode = 'packing'; t.trial = null; return result('restored-snapshot');
    case 'reset': { const fresh = createPacking(s.level); fresh.revision = s.revision + 1; fresh.everComplete = s.everComplete; return { state: fresh, result: 'reset' }; }
    default: return unchanged('invalid-input');
  }
}
