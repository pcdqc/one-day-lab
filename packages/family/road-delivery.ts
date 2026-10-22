// Original offline draft. A road edit cannot move the car or the unique
// umbrella. Only a committed step can visit a house and transfer ownership.
import { ROAD_LEVELS, type RoadLevel } from './road-delivery-levels.ts';
export { ROAD_LEVELS, type RoadLevel };
export type Direction = 'N' | 'E' | 'S' | 'W';
export type Road = 'NS' | 'EW' | 'NE' | 'ES' | 'SW' | 'WN';
export type Pad = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J' | 'K' | 'L' | 'M';
export type Owner = 'rabbit' | 'grandma' | 'car';
export type RoadStatus = 'ready' | 'moving' | 'paused' | 'pickup' | 'empty' | 'gap' | 'loop' | 'complete';
export type RoadState = {
  level: number; mission: 1 | 2; tiles: Partial<Record<Pad, Road | null>>; owner: Owner;
  car: { x: number; y: number; entry: Direction; edge: Direction | null };
  running: boolean; status: RoadStatus; revision: number; seen: string[]; feedback: string;
};
export type RoadAction = { type: 'place'; pad: Pad; road: Road } | { type: 'move'; from: Pad; to: Pad }
  | { type: 'rotate'; pad: Pad } | { type: 'remove'; pad: Pad } | { type: 'run' | 'pause' | 'step' | 'restart' | 'next' };
export const ROAD_PADS: ReadonlyArray<{ id: Pad; x: number; y: number; name: string }> = [
  { id: 'A', x: 2, y: 0, name: '上中' }, { id: 'B', x: 4, y: 0, name: '右上' },
  { id: 'C', x: 0, y: 2, name: '左下' }, { id: 'D', x: 2, y: 2, name: '下中' }, { id: 'E', x: 4, y: 2, name: '右下' },
];
export const ROAD_METADATA = { status: 'draft', contentVersion: 'road-delivery-r2-six-levels', age: '8–9岁中文短文读者，可共读',
  notice: '原创模拟游戏，不是真实家庭日程；不代表学习效果。内容、权利、适龄真人签收待完成。' } as const;
export const ROAD_TASKS = { 1: '先到小兔家取伞，再送给奶奶。', 2: '奶奶用完了，先到奶奶家取伞，再还给小兔。' };
const roads: Road[] = ['NS', 'EW', 'NE', 'ES', 'SW', 'WN'];
const delta: Record<Direction, [number, number]> = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const opposite: Record<Direction, Direction> = { N: 'S', E: 'W', S: 'N', W: 'E' };
const clockwise: Record<Road, Road> = { NS: 'EW', EW: 'NS', NE: 'ES', ES: 'SW', SW: 'WN', WN: 'NE' };
export const roadKind = (road: Road): 'curve' | 'straight' => road === 'NS' || road === 'EW' ? 'straight' : 'curve';
export function roadLevel(s: RoadState | number = 1): RoadLevel {
  return ROAD_LEVELS.find(l => l.id === (typeof s === 'number' ? s : s.level)) || ROAD_LEVELS[0];
}
export function roadPads(s: RoadState | number = 1): Array<{ id: Pad; x: number; y: number; name: string }> {
  const l = roadLevel(s);
  return Object.entries(l.pads).map(([id, [x, y]]) => ({ id: id as Pad, x, y,
    name: l.id === 1 || l.id === 2 ? ROAD_PADS.find(p => p.id === id)?.name || `第${y + 1}行${x + 1}列` : `第${y + 1}行${x + 1}列` }));
}
export const roadPad = (x: number, y: number, s: RoadState | number = 1) => roadPads(s).find(p => p.x === x && p.y === y);
export function roadHouse(s: RoadState, x: number, y: number): Exclude<Owner, 'car'> | null {
  const l = roadLevel(s);
  return l.rabbit[0] === x && l.rabbit[1] === y ? 'rabbit' : l.grandma[0] === x && l.grandma[1] === y ? 'grandma' : null;
}
export function roadAt(s: RoadState, x: number, y: number): Road | null {
  const pad = roadPad(x, y, s), fixed = roadLevel(s).fixed;
  return pad ? s.tiles[pad.id] || null : Object.prototype.hasOwnProperty.call(fixed, `${x},${y}`) ? fixed[`${x},${y}`] : null;
}
export function roadStock(s: RoadState) {
  const stock = { ...roadLevel(s).stock };
  for (const road of Object.values(s.tiles)) if (road) stock[roadKind(road)]--;
  return stock;
}
export const roadLocked = (s: RoadState, pad: Pad) => roadPads(s).some(p => p.id === pad && p.x === s.car.x && p.y === s.car.y);
const source = (s: RoadState): Owner => s.mission === 1 ? 'rabbit' : 'grandma';
const recipient = (s: RoadState): Owner => s.mission === 1 ? 'grandma' : 'rabbit';
const label = (owner: Owner) => owner === 'rabbit' ? '小兔' : owner === 'grandma' ? '奶奶' : '车斗';
const stationCar = (l: RoadLevel): RoadState['car'] => ({ x: l.station.position[0], y: l.station.position[1], entry: l.station.entry, edge: null });
export function createRoad(level = 1): RoadState {
  const l = roadLevel(level);
  return { level: l.id, mission: 1, tiles: Object.fromEntries(roadPads(l.id).map(p => [p.id, l.initial[p.id] || null])), owner: 'rabbit',
    car: stationCar(l), running: false, status: 'ready', revision: 0, seen: [],
    feedback: '选一块路，再点纸槽放下；点旋转改变方向。' };
}
function edit(s: RoadState, tiles: RoadState['tiles']): RoadState {
  return { ...s, tiles, revision: s.revision + 1, seen: [], feedback: '路摆好了，试试小车会走到哪里。' };
}
export function reduceRoad(s: RoadState, action: RoadAction): RoadState {
  if (action.type === 'next') {
    if (s.mission !== 1 || s.status !== 'complete' || s.owner !== 'grandma') return s;
    return { ...s, mission: 2, car: stationCar(roadLevel(s)), running: false, status: 'ready', seen: [],
      feedback: '伞在奶奶手里。原来的路留着，这回先去谁家？' };
  }
  if (s.status === 'complete') return s;
  if (action.type === 'pause') return s.running ? { ...s, running: false, status: 'paused', feedback: '车停稳了。改路后可以继续，也可以回站重试。' } : s;
  if (action.type === 'restart') return { ...s, car: stationCar(roadLevel(s)), owner: source(s), running: false, status: 'ready', seen: [],
    feedback: s.owner === 'car' ? `车回站了，伞放回${label(source(s))}手里；道路保留。` : '车回站了，道路与材料保留。' };
  if (action.type === 'run') return s.running ? s : { ...s, running: true, status: 'moving', feedback: s.owner === 'car' ? '伞在车斗里，小车沿接好的路前进。' : '空车出发，沿接好的路试走。' };
  if (action.type === 'step') {
    if (!s.running) return s;
    const road = roadAt(s, s.car.x, s.car.y);
    if (!road?.includes(s.car.entry)) return { ...s, running: false, status: 'gap', feedback: '车底的路没有接好，回站后再试。' };
    const exit = [...road].find(d => d !== s.car.entry) as Direction, [dx, dy] = delta[exit];
    const x = s.car.x + dx, y = s.car.y + dy, entry = opposite[exit], next = roadAt(s, x, y);
    if (!next?.includes(entry)) return { ...s, car: { ...s.car, edge: exit }, running: false, status: 'gap', feedback: '小车停在断口。接上前方的路，再继续。' };
    const pose = `${s.revision}:${x},${y}:${entry}:${s.owner}`;
    if (s.seen.includes(pose)) return { ...s, running: false, status: 'loop', feedback: '这条路绕回来了。停下改路，或回站换个走法。' };
    const n: RoadState = { ...s, car: { x, y, entry, edge: null }, seen: [...s.seen, pose] };
    const house = roadHouse(s, x, y);
    if (house === source(s) && s.owner === house) return { ...n, owner: 'car', running: false, status: 'pickup', feedback: `从${label(house)}手里取到伞了。车停稳了，再接送达的路。` };
    if (house === recipient(s)) {
      if (s.owner === 'car') return { ...n, owner: house, running: false, status: 'complete', feedback: s.mission === 1 ? '奶奶接到伞，撑开了！要接归还委托吗？' : '小兔接回伞。两份委托都送到了！' };
      return { ...n, running: false, status: 'empty', feedback: `${label(house)}看见空车：伞还在${label(source(s))}手里。` };
    }
    return n;
  }
  if (s.running) return s;
  const validPad = (pad: Pad) => roadPads(s).some(p => p.id === pad) && !roadLocked(s, pad);
  if (action.type === 'move') {
    if (!validPad(action.from) || !validPad(action.to) || action.from === action.to || !s.tiles[action.from] || s.tiles[action.to]) return s;
    return edit(s, { ...s.tiles, [action.to]: s.tiles[action.from], [action.from]: null });
  }
  if (action.type === 'place' || action.type === 'remove' || action.type === 'rotate') {
    if (!validPad(action.pad)) return s;
    const old = s.tiles[action.pad];
    if (action.type === 'remove') return old ? edit(s, { ...s.tiles, [action.pad]: null }) : s;
    if (action.type === 'rotate') return old ? edit(s, { ...s.tiles, [action.pad]: clockwise[old] }) : s;
    if (old || !roads.includes(action.road) || roadStock(s)[roadKind(action.road)] <= 0) return s;
    return edit(s, { ...s.tiles, [action.pad]: action.road });
  }
  return s;
}
