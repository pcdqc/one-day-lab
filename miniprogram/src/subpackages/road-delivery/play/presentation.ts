import { ROAD_TASKS, roadAt, roadPad, roadKind, type RoadState, type Road, type Pad, type Direction } from '../../../../../packages/family/road-delivery.ts';

export type RoadNotice = '' | 'invalid' | 'locked' | 'cancelled';
export type RoadChoice = { active: boolean; material: Road | null; selected: Pad | null };
export type RoadRecovery = 'station' | 'edit' | 'connected';
const delta: Record<Direction, [number, number]> = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const opposite: Record<Direction, Direction> = { N: 'S', E: 'W', S: 'N', W: 'E' };

// A local connection observation, not a route planner or a state transition.
export function roadRecovery(s: RoadState): RoadRecovery {
  const road = roadAt(s, s.car.x, s.car.y);
  if (!road?.includes(s.car.entry)) return 'station';
  const exit = [...road].find(d => d !== s.car.entry) as Direction;
  const [dx, dy] = delta[exit], x = s.car.x + dx, y = s.car.y + dy;
  if (roadAt(s, x, y)?.includes(opposite[exit])) return 'connected';
  return roadPad(x, y, s) ? 'edit' : 'station';
}
const taskParts = {
  1: ['先到', '小兔家', '取伞，', '再送给', '奶奶。'],
  2: ['奶奶', '用完了，', '先到', '奶奶家', '取伞，', '再还给', '小兔。'],
};
export function roadTaskParts(mission: 1 | 2): string[] {
  const parts = taskParts[mission];
  return parts.join('') === ROAD_TASKS[mission] ? [...parts] : [ROAD_TASKS[mission]];
}
export function roadFeedback(s: RoadState, tried: boolean, choice: RoadChoice, notice: RoadNotice): [string, string] {
  if (notice === 'invalid') return ['这里不能这样放。', '用空槽，或先收回路块。'];
  if (notice === 'locked') return ['车下的路暂时不能改。', '回站重试后，再改这里。'];
  if (notice === 'cancelled') return ['没有放下。', '道路和材料留在原处。'];
  const selectedRoad = choice.selected ? s.tiles[choice.selected] : null;
  const object = choice.material ? `待放：${roadKind(choice.material) === 'curve' ? '弯路' : '直路'}`
    : selectedRoad ? `已选：棋盘${roadKind(selectedRoad) === 'curve' ? '弯路' : '直路'}` : '选中：空纸槽';
  const active = choice.active && !s.running && s.status !== 'complete';
  if (s.status === 'gap') {
    const recovery = roadRecovery(s), retry = s.owner === 'car' ? '还伞重试，道路保留。' : '回站重试，道路保留。';
    if (active) return [object, recovery === 'station' ? retry : recovery === 'edit' ? '前方可改路，再继续。' : '眼前已接通，可继续。'];
    return recovery === 'station' ? ['这里不能原地改通。', retry]
      : recovery === 'edit' ? ['前方的路没接好。', '改好后，可以继续。'] : ['眼前的路接上了。', '可以继续试走。'];
  }
  if (active) return [object, !tried && s.mission === 1 ? '先试走，停下还能搬。'
    : choice.material ? '可旋转，再点空槽放下。' : selectedRoad ? '可旋转、搬动或收回。' : '先选材料，再放到这里。'];
  if (s.status === 'complete') return s.mission === 1 ? ['奶奶接到伞了。', '路留着，再送回来？'] : ['小兔接回伞了。', '两份委托都送到了！'];
  if (s.status === 'pickup') return ['伞装好了，车停稳了。', '已铺的路还能搬用。'];
  if (s.status === 'empty') return s.mission === 1 ? ['奶奶看见了空车。', '伞还在小兔手里。'] : ['小兔看见了空车。', '伞还在奶奶手里。'];
  if (s.status === 'loop') return ['这条路又绕回来了。', '可以改路，或回站重试。'];
  if (s.running) return [s.owner === 'car' ? '伞在车斗里。' : '空车沿道路试走。', '随时可以暂停。'];
  if (s.status === 'paused') return ['车停稳了。', '可改路，再继续试走。'];
  if (s.feedback.startsWith('车回站了，伞放回')) return [`伞放回${s.mission === 1 ? '小兔' : '奶奶'}手里。`, '车已回站，道路保留。'];
  if (s.feedback.startsWith('车回站了')) return ['车已回站。', '道路和材料都保留。'];
  if (!tried && s.mission === 1) return ['先接一段，让车试走。', '停下后，还能搬路。'];
  if (s.mission === 2 && s.feedback.startsWith('伞在奶奶手里')) return ['伞在奶奶手里。', '原路留着，这回先去哪？'];
  return ['路摆好了。', '试试小车会走到哪里。'];
}
