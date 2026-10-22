/** 原创摆物场景；同一组多边形用于绘制、遮挡和触摸，不依赖平台或时钟。 */
export type HidePoint = { readonly x: number; readonly y: number };
export type HideObject = 'book' | 'fox' | 'curtain';
export type HideWish = 'tail' | 'stay' | 'travel';
export type Rect = HidePoint & { readonly width: number; readonly height: number };
export interface HideState {
  readonly book: HidePoint & { readonly open: boolean };
  readonly fox: HidePoint & { readonly place: 'desk' | 'inside' };
  readonly curtainOpen: boolean;
  readonly wish: HideWish;
  readonly holding: boolean;
  readonly feedback: string;
  readonly visit: null | { readonly before: string; readonly after: string; readonly travels: boolean; readonly wishMet: boolean };
}
export type HideAction =
  | { readonly type: 'move'; readonly object: 'book' | 'fox'; readonly x: number; readonly y: number }
  | { readonly type: 'book' | 'tuck' | 'curtain' | 'visit' | 'restore' | 'wind' }
  | { readonly type: 'wish'; readonly wish: HideWish };
export const HIDE_SIZE = Object.freeze({ width: 360, height: 360 });
export const BOOK_SIZE = Object.freeze({ width: 132, height: 116 });
export const FOX_SIZE = Object.freeze({ width: 80, height: 76 });
export const CURTAIN_RECT: Rect = Object.freeze({ x: 280, y: 108, width: 68, height: 166 });
type Part = 'ears' | 'body' | 'tail';
function polygon(part: Part, points: readonly (readonly [number, number])[]) {
  return Object.freeze({ part, points: Object.freeze(points.map(([x, y]) => Object.freeze({ x, y }))) });
}
/** 耳、身体、尾巴只有边界相接；渲染端直接使用这些局部坐标。 */
export const FOX_PARTS = Object.freeze([
  polygon('ears', [[12, 0], [25, 18], [5, 18]]),
  polygon('ears', [[38, 0], [50, 18], [30, 18]]),
  polygon('body', [[5, 18], [50, 18], [50, 45], [30, 62], [8, 45]]),
  polygon('body', [[8, 45], [30, 62], [50, 45], [55, 74], [16, 74]]),
  polygon('tail', [[55, 50], [80, 40], [75, 65], [55, 73]]),
]);
function inRect(point: HidePoint, rect: Rect): boolean {
  return point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;
}
function inPolygon(point: HidePoint, points: readonly HidePoint[]): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i]!; const b = points[j]!;
    if ((a.y > point.y) !== (b.y > point.y) && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
// 固定一像素中心采样，只构造一次。每个可见样点对应实际绘制多边形内部。
const SAMPLES = FOX_PARTS.flatMap(({ part, points }) => {
  const samples: { part: Part; x: number; y: number }[] = [];
  for (let y = 0.5; y < FOX_SIZE.height; y++) for (let x = 0.5; x < FOX_SIZE.width; x++) {
    if (inPolygon({ x, y }, points)) samples.push({ part, x, y });
  }
  return samples;
});
function freeze(state: HideState): HideState {
  return Object.freeze({ ...state, book: Object.freeze({ ...state.book }), fox: Object.freeze({ ...state.fox }), visit: state.visit ? Object.freeze({ ...state.visit }) : null });
}
export function createHide(): HideState {
  return freeze({ book: { x: 24, y: 145, open: false }, fox: { x: 222, y: 244, place: 'desk' }, curtainOpen: true, wish: 'tail', holding: false, feedback: '把狐狸藏一藏，再请奶奶来看。', visit: null });
}
export function bookRect(state: HideState): Rect {
  return { x: state.book.x, y: state.book.y - (state.holding ? 110 : 0), ...BOOK_SIZE };
}
export function foxRect(state: HideState): Rect {
  return { x: state.fox.x, y: state.fox.y - (state.holding && state.fox.place === 'inside' ? 110 : 0), ...FOX_SIZE };
}
/** 右页下缘实际压住一小段狐身；绘制、可见性和命中共用。 */
export function hideTuckRim(state: HideState): Rect {
  const book = bookRect(state);
  return { x: book.x + 76, y: book.y + 101, width: 40, height: 4 };
}
function occluders(state: HideState): readonly Rect[] {
  return [state.fox.place === 'desk' || !state.book.open ? bookRect(state) : hideTuckRim(state),
    ...(!state.holding || state.fox.place === 'desk' ? [hideCurtainRect(state)] : [])];
}
export function hideCurtainRect(state: HideState): Rect {
  return state.curtainOpen ? { ...CURTAIN_RECT, height: 28 } : CURTAIN_RECT;
}
function visibleSamples(state: HideState, blockers: readonly Rect[]) {
  const fox = foxRect(state);
  return SAMPLES.map(sample => ({ part: sample.part, x: sample.x + fox.x, y: sample.y + fox.y })).filter(point => !blockers.some(rect => inRect(point, rect)));
}
export function hideFrame(state: HideState) {
  const blockers = occluders(state);
  const samples = visibleSamples(state, blockers);
  const visible = { ears: samples.some(p => p.part === 'ears'), body: samples.some(p => p.part === 'body'), tail: samples.some(p => p.part === 'tail') };
  const parts = [visible.ears ? '耳朵' : '', visible.body ? '身体' : '', visible.tail ? '尾巴' : ''].filter(Boolean);
  const description = samples.length === 0 ? '狐狸全藏住了，什么也没看见。' : samples.length === SAMPLES.length ? '整只狐狸都看见了。' : parts.length === 1 ? `只露出${parts[0]}。` : `露出${parts.join('和')}。`;
  return { bookRect: bookRect(state), foxRect: foxRect(state), occluders: blockers, visible, description, canTuck: state.book.open && !state.holding && state.fox.place !== 'inside' };
}
export function hitHide(state: HideState, point: HidePoint): HideObject | null {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  const curtain = hideCurtainRect(state);
  if (!state.holding && inRect(point, curtain)) return 'curtain';
  const blockers = occluders(state);
  if (!blockers.some(rect => inRect(point, rect)) && visibleSamples(state, blockers).some(sample => Math.hypot(sample.x - point.x, sample.y - point.y) <= 5)) return 'fox';
  if (inRect(point, bookRect(state))) return 'book';
  return inRect(point, curtain) ? 'curtain' : null;
}
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
function edit(state: HideState, patch: Partial<HideState>, feedback: string): HideState {
  return freeze({ ...state, ...patch, feedback, visit: null });
}
export function reduceHide(state: HideState, action: HideAction): HideState {
  switch (action.type) {
    case 'wind': return resolveHideWind(state).next;
    case 'move': {
      if (!Number.isFinite(action.x) || !Number.isFinite(action.y)) return state;
      if (action.object === 'book') {
        if (state.holding) return state;
        const x = clamp(action.x, 12, 200); const y = clamp(action.y, 145, 230);
        if (x === state.book.x && y === state.book.y) return state;
        const fox = state.fox.place === 'inside' ? { ...state.fox, x: state.fox.x + x - state.book.x, y: state.fox.y + y - state.book.y } : state.fox;
        return edit(state, { book: { ...state.book, x, y }, fox }, '蓝书换了位置。');
      }
      if (action.object !== 'fox') return state;
      // 坐标是拖动后的世界坐标；取出时不再加书的偏移或抬书偏移。
      const x = clamp(action.x, 8, 272); const y = clamp(action.y, 132, 280);
      if (state.fox.place === 'desk' && x === state.fox.x && y === state.fox.y) return state;
      return edit(state, { fox: { x, y, place: 'desk' } }, '狐狸放在桌上了。');
    }
    case 'book': return edit(state, { book: { ...state.book, open: !state.book.open } }, state.book.open ? '蓝书合上了。' : '蓝书翻开了。');
    case 'tuck':
      if (!hideFrame(state).canTuck) return state;
      return edit(state, { fox: { x: state.book.x + 65, y: state.book.y + 42, place: 'inside' } }, '狐狸放进书页了。');
    case 'curtain': return edit(state, { curtainOpen: !state.curtainOpen }, state.curtainOpen ? '帘子合上了。' : '帘子掀开了。');
    case 'wish':
      if (!['tail', 'stay', 'travel'].includes(action.wish) || state.wish === action.wish) return state;
      return edit(state, { wish: action.wish }, '愿望换好了，桌上的布置可以接着用。');
    case 'restore':
      if (!state.holding && !state.visit) return state;
      return edit(state, { holding: false }, '蓝书放回桌上了。');
    case 'visit': {
      if (state.holding) return state;
      const before = hideFrame(state);
      const raised = { ...state, holding: true };
      const after = hideFrame(raised);
      const travels = state.fox.place === 'inside';
      const wishMet = state.wish === 'tail' ? before.visible.tail && !before.visible.ears && !before.visible.body : state.wish === 'travel' ? travels : !travels;
      const visit = { before: before.description, after: after.description, travels, wishMet };
      const invitation = !before.visible.ears && !before.visible.body && !before.visible.tail ? '奶奶：没看见狐狸，先抬书看看。' : `奶奶：${before.description}我把书抬起来看看。`;
      return freeze({ ...raised, visit, feedback: `${invitation}${after.description}${travels ? '狐狸跟书走了。' : '狐狸留在桌上。'}${wishMet ? '这次的愿望实现了。' : '还可以换个摆法，再请我来看。'}` });
    }
    default: return state;
  }
}

export const WIND_BAND: Rect = Object.freeze({ x: 8, y: 210, width: 340, height: 64 });
export type HideWindReason = 'unavailable' | 'curtain' | 'tucked' | 'pressed' | 'outside' | 'sheltered' | 'moved' | 'edge';
export interface HideWindLine { readonly from: HidePoint; readonly to: HidePoint }
export interface HideWindEffect {
  readonly reason: HideWindReason;
  readonly from: HidePoint;
  readonly to: HidePoint;
  readonly path: readonly HidePoint[];
  readonly band: Rect;
  readonly lines: readonly HideWindLine[];
  readonly message: string;
  readonly checks: number;
}
const WIND_MESSAGES: Readonly<Record<HideWindReason, string>> = Object.freeze({
  unavailable: '放回书后试风。', curtain: '帘子挡住了风，狐狸没动。', tucked: '狐狸夹在书页里，风吹不动。',
  pressed: '书压住了狐狸，风吹不动。', outside: '风从旁边经过，没碰到狐狸。', sheltered: '书挡住了风，狐狸在背风处。',
  moved: '风把狐狸向左吹了一段。', edge: '这里已经靠住了，狐狸没动。',
});
function touchesBook(fox: HidePoint, book: Rect): boolean {
  return SAMPLES.some(p => inRect({ x: p.x + fox.x, y: p.y + fox.y }, book));
}
function windExposure(fox: HidePoint, book: Rect): 'outside' | 'sheltered' | 'exposed' {
  let inBand = false;
  for (const sample of SAMPLES) {
    const p = { x: sample.x + fox.x, y: sample.y + fox.y };
    if (!inRect(p, WIND_BAND)) continue;
    inBand = true;
    if (!(p.y >= book.y && p.y <= book.y + book.height && p.x < book.x && book.x <= 348)) return 'exposed';
  }
  return inBand ? 'sheltered' : 'outside';
}
/** 同一风带和书矩形决定可视风线；不按狐狸包围盒伪造遮挡。 */
function windLines(state: HideState): readonly HideWindLine[] {
  const book = bookRect(state);
  return Object.freeze([214, 234, 254, 274].map(y => {
    const x = !state.curtainOpen ? 348 : !state.holding && y >= book.y && y <= book.y + book.height ? Math.min(348, book.x + book.width) : WIND_BAND.x;
    return Object.freeze({ from: Object.freeze({ x: 348, y }), to: Object.freeze({ x, y }) });
  }));
}
/** 单次有界风：先判真实轮廓压力，再沿水平路径检查每个候选，至多72次。 */
export function resolveHideWind(state: HideState): Readonly<{ next: HideState; effect: HideWindEffect }> {
  const from = Object.freeze({ x: state.fox.x, y: state.fox.y });
  const path: HidePoint[] = [from];
  const book = bookRect(state);
  let reason: HideWindReason;
  let checks = 0;
  if (state.holding) reason = 'unavailable';
  else if (!state.curtainOpen) reason = 'curtain';
  else if (state.fox.place === 'inside') reason = 'tucked';
  else if (touchesBook(from, book)) reason = 'pressed';
  else {
    const exposure = windExposure(from, book);
    if (exposure !== 'exposed') reason = exposure;
    else {
      const distance = Math.min(72, Math.max(0, from.x - 8));
      for (let step = 1; step <= Math.ceil(distance); step++) {
        const candidate = Object.freeze({ x: from.x - Math.min(step, distance), y: from.y });
        checks++;
        if (touchesBook(candidate, book)) break;
        path.push(candidate);
        if (windExposure(candidate, book) === 'sheltered') break;
      }
      reason = path.length > 1 ? 'moved' : 'edge';
    }
  }
  const to = path[path.length - 1]!;
  const effect: HideWindEffect = Object.freeze({ reason, from, to, path: Object.freeze(path), band: WIND_BAND, lines: windLines(state), message: WIND_MESSAGES[reason], checks });
  const next = reason === 'unavailable' ? state : edit(state, { fox: { ...state.fox, x: to.x, y: to.y } }, effect.message);
  return Object.freeze({ next, effect });
}

export type HideSceneTargetId = 'book' | 'tuck' | 'curtain' | 'grandma' | 'invite' | 'wind';
export interface HideSceneTarget {
  readonly id: HideSceneTargetId;
  readonly rect: Rect;
  readonly action: HideAction;
  readonly label: string;
  readonly enabled: boolean;
}
/** 书局部夹口；只有明确拖动松手与辅助夹入动作会建立inside。 */
export function hideTuckRect(state: HideState): Rect {
  const book = bookRect(state);
  return { x: book.x + 76, y: book.y + 34, width: 40, height: 52 };
}
/** 人物最终位置与脸部触点共享，手臂动画只在两姿态之间插值。 */
export function hideGrandmaX(state: HideState): number {
  return state.holding ? state.book.x <= 110 ? state.book.x + 158 : state.book.x - 25 : 177;
}
export function hideSceneTargets(state: HideState): readonly HideSceneTarget[] {
  const book = bookRect(state);
  const target = (id: HideSceneTargetId, rect: Rect, action: HideAction, label: string, enabled = true): HideSceneTarget => Object.freeze({ id, rect: Object.freeze(rect), action: Object.freeze(action), label, enabled });
  return Object.freeze([
    target('book', { x: book.x + 8, y: book.y + 8, width: 30, height: 28 }, { type: 'book' }, state.book.open ? '合上书' : '翻开书'),
    ...(hideFrame(state).canTuck ? [target('tuck', hideTuckRect(state), { type: 'tuck' }, '夹入书页')] : []),
    target('curtain', { x: CURTAIN_RECT.x, y: CURTAIN_RECT.y + (state.curtainOpen ? 28 : CURTAIN_RECT.height) - 28, width: CURTAIN_RECT.width, height: 28 }, { type: 'curtain' }, state.curtainOpen ? '放下帘子' : '掀开帘子'),
    target('grandma', { x: hideGrandmaX(state) - 24, y: 25, width: 48, height: 64 }, { type: state.holding ? 'restore' : 'visit' }, state.holding ? '放回书' : '请奶奶来看'),
    ...(!state.holding ? [target('invite', { x: 156, y: 111, width: 44, height: 15 }, { type: 'visit' }, '请奶奶来看')] : []),
    target('wind', { x: 253, y: 26, width: 82, height: 75 }, { type: 'wind' }, state.holding ? '放回书后试风' : '试风', !state.holding),
  ]);
}
/** Actions only exist on their visible layer; a covered page cannot intercept the curtain. */
export function hideSceneTargetAt(state: HideState, point: HidePoint, selected: HideObject): HideSceneTarget | null {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  const hit = hitHide(state, point);
  return hideSceneTargets(state).find(target => {
    if (!target.enabled || target.id === 'tuck' && selected !== 'fox' || !inRect(point, target.rect)) return false;
    if (!state.holding && inRect(point, hideCurtainRect(state))) return target.id === 'curtain';
    if (state.holding && (hit === 'book' || hit === 'fox')) return hit === 'book' && target.id === 'book';
    return true;
  }) ?? null;
}
export function hideDropAction(state: HideState, object: HideObject, point: HidePoint, offset: HidePoint): HideAction | null {
  if (![point.x, point.y, offset.x, offset.y].every(Number.isFinite) || !inRect(point, { x: 0, y: 0, ...HIDE_SIZE })) return null;
  if (object === 'curtain') return { type: 'curtain' };
  if (object !== 'fox' && object !== 'book' || object === 'book' && state.holding) return null;
  const x = point.x - offset.x, y = point.y - offset.y;
  if (object === 'fox' && hideSceneTargetAt(state, { x: x + FOX_SIZE.width / 2, y: y + FOX_SIZE.height / 2 }, 'fox')?.id === 'tuck') return { type: 'tuck' };
  return { type: 'move', object, x, y };
}
