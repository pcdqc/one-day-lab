/** 原创纸偶戏；闭集规则不依赖平台、时钟或存储。 */
export type TheatreChapterId = 'first' | 'core' | 'return';
export type TheatreEvent = 'give' | 'return' | 'drop' | 'dock' | 'tie';
export type TheatreLocation = 'willow' | 'bridge' | 'dock';
export type TheatreMethod = 'boat' | 'shore';
export type TheatrePhase = 'planning' | 'predicting' | 'rehearsing' | 'search' | 'complete';
export interface TheatreClue { readonly id: string; readonly text: string }
export interface TheatreChapter {
  readonly id: TheatreChapterId;
  readonly title: string;
  readonly clues: readonly TheatreClue[];
  /** 道具盘顺序故意不按故事发生顺序。 */
  readonly events: readonly TheatreEvent[];
  readonly metadata: { readonly status: 'draft'; readonly contentVersion: 'theatre-r2'; readonly sourceId: 'R14'; readonly sourceUrl: string; readonly rights: string };
  readonly originalCard: { readonly title: string; readonly meaning: string; readonly adaptation: string };
}
export interface TheatreStage {
  readonly boat: 'river' | 'dock';
  readonly holder: 'ahe' | 'aqing' | null;
  readonly droppedAt: TheatreLocation | null;
  readonly redRope: boolean;
}
export interface TheatreFeedback { readonly clueId: string | null; readonly message: string; readonly eventIndex?: number }
export interface TheatreState {
  readonly chapter: TheatreChapterId;
  readonly phase: TheatrePhase;
  readonly plan: readonly TheatreEvent[];
  readonly frame: number;
  readonly stage: TheatreStage;
  readonly paused: boolean;
  readonly feedback: TheatreFeedback | null;
  readonly location: TheatreLocation | null;
  readonly method: TheatreMethod | null;
}
export type TheatreAction =
  | { readonly type: 'append'; readonly event: TheatreEvent }
  | { readonly type: 'remove'; readonly index: number }
  | { readonly type: 'move'; readonly from: number; readonly to: number }
  | { readonly type: 'select-location'; readonly location: TheatreLocation }
  | { readonly type: 'select-method'; readonly method: TheatreMethod }
  | { readonly type: 'rehearse' | 'watch' | 'advance' | 'pause' | 'resume' | 'edit' | 'search' | 'restart' | 'another-method' };

function freeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}
export const THEATRE_EVENTS = freeze({
  give: '阿禾把木剑交给阿青', return: '阿青把木剑归还阿禾', drop: '木剑落进布海', dock: '船到码头', tie: '给船系红绳',
});
/** 同一前提下只改阿青的一句原创台词；地点仍须玩家推理。 */
export const THEATRE_DIRECTOR_LINES = freeze({
  core: '我接过木剑，之后木剑才落下。',
  return: '我接过木剑，又还给阿禾，之后木剑才落下。',
});
export interface TheatreComparison {
  readonly chapter: 'core' | 'return';
  readonly line: string;
  readonly beforeDrop: TheatreStage;
  readonly droppedAt: TheatreLocation;
}
const metadata: TheatreChapter['metadata'] = {
  status: 'draft', contentVersion: 'theatre-r2', sourceId: 'R14',
  sourceUrl: 'https://dict.idioms.moe.edu.tw/idiomView.jsp?ID=43&webMd=2',
  rights: '原创舞台改编与中文证词，非原典复现；人物、交接、归还、红绳与寻找方案均为本作虚构。',
};
const originalCard = {
  title: '原故事：刻舟求剑',
  meaning: '剑落下后，船还在走。船上的记号会跟船移动，不能一直指着剑落下的地方。找东西时，要留意哪些位置已经变了。事情变了，办法也要跟着调整。',
  adaptation: '原故事是在船上刻记号。本戏换成纸偶与布海，还加入交接木剑和到码头后系红绳；这些不是原故事的情节。只在纸上演，不到真实水边找物。',
};
const riverClue = { id: 'river', text: '落剑那一拍，船尾阿禾对着柳树，船头阿青对着石桥。两人一直没有换位置。' };
const travelClue = { id: 'travel', text: '木剑先落进布海，船后来才到码头。木剑留在落下的格子，不会跟船走。' };
const ropeClue = { id: 'rope', text: '船到码头以后，我们才给船系红绳。' };
export const THEATRE_CHAPTERS: readonly TheatreChapter[] = freeze([
  { id: 'first', title: '初探：阿禾的木剑', events: ['dock', 'drop'], metadata, originalCard,
    clues: [{ id: 'holder', text: '这次只有阿禾在船尾，木剑一直拿在阿禾手里，直到它落下。' }, { id: 'river', text: '落剑那一拍，阿禾站的船尾对着柳树，船头对着石桥。阿禾没有换位置。' }, travelClue] },
  { id: 'core', title: '开演：木剑失踪记', events: ['tie', 'drop', 'give', 'dock'], metadata, originalCard,
    clues: [{ id: 'handoff', text: '阿禾说：我先把木剑交给船头的阿青，之后木剑才落进布海。' }, riverClue, travelClue, ropeClue] },
  { id: 'return', title: '再演：归还的一拍', events: ['drop', 'tie', 'return', 'dock', 'give'], metadata, originalCard,
    clues: [{ id: 'handoff', text: '阿禾先把木剑交给阿青。' }, { id: 'return', text: '阿青说：接到木剑后，我又把它归还阿禾；归还以后，木剑才落下。' }, riverClue, travelClue, ropeClue] },
]);
function chapterFor(id: unknown): TheatreChapter | undefined {
  return THEATRE_CHAPTERS.find(chapter => chapter.id === id);
}
function initialStage(): TheatreStage { return { boat: 'river', holder: 'ahe', droppedAt: null, redRope: false }; }
/** 非闭集章节输入显式拒绝，不回退成可能误玩的章节。 */
export function createTheatre(chapter: TheatreChapterId = 'first'): TheatreState {
  if (!chapterFor(chapter)) throw new RangeError('未知戏班章节');
  return freeze({ chapter, phase: 'planning', plan: [], frame: 0, stage: initialStage(), paused: false, feedback: null, location: null, method: null });
}
function indexIn(value: unknown, length: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < length;
}
function changed(state: TheatreState, patch: Partial<TheatreState>): TheatreState { return freeze({ ...state, ...patch }); }
function planFeedback(state: TheatreState): TheatreFeedback | null {
  const chapter = chapterFor(state.chapter)!;
  if (state.plan.length !== chapter.events.length || new Set(state.plan).size !== state.plan.length || state.plan.some(event => !chapter.events.includes(event))) {
    return { clueId: null, message: '请把本场的每张事件放一次，再主动开演。' };
  }
  // 按最早发生的冲突事件定位；不把完整答案排序写进反馈。
  const seen = new Set<TheatreEvent>();
  for (const [eventIndex, event] of state.plan.entries()) {
    let clueId: string | null = null;
    if (event === 'return' && !seen.has('give')) clueId = 'return';
    if (event === 'drop' && state.chapter !== 'first' && !seen.has(state.chapter === 'return' ? 'return' : 'give')) clueId = state.chapter === 'return' ? 'return' : 'handoff';
    if (event === 'dock' && !seen.has('drop')) clueId = 'travel';
    if (event === 'tie' && !seen.has('dock')) clueId = 'rope';
    if (clueId) return { clueId, eventIndex, message: '这一拍与这句证词的先后关系不同。保留时间带，挪一挪再试。' };
    seen.add(event);
  }
  return null;
}
function stageAfter(stage: TheatreStage, event: TheatreEvent): TheatreStage {
  switch (event) {
    case 'give': return { ...stage, holder: 'aqing' };
    case 'return': return { ...stage, holder: 'ahe' };
    case 'drop': return { ...stage, holder: null, droppedAt: stage.holder === 'aqing' ? 'bridge' : 'willow' };
    case 'dock': return { ...stage, boat: 'dock' };
    case 'tie': return { ...stage, redRope: true };
  }
}
/** 非法动作返回原状态；输入与所有输出都可冻结，无副作用。 */
export function reduceTheatre(state: TheatreState, action: TheatreAction): TheatreState {
  if (!action || typeof action !== 'object' || Array.isArray(action) || Object.getPrototypeOf(action) !== Object.prototype || !Object.prototype.hasOwnProperty.call(action, 'type')) return state;
  const chapter = chapterFor(state.chapter);
  if (!chapter) return state;
  switch (action.type) {
    case 'restart': return createTheatre(state.chapter);
    case 'another-method':
      if (state.paused || state.phase !== 'complete') return state;
      return changed(state, { phase: 'search', method: null, feedback: null });
    case 'pause': return state.paused ? state : changed(state, { paused: true });
    case 'resume': return !state.paused ? state : changed(state, { paused: false });
    case 'edit':
      if (state.paused || state.phase === 'complete') return state;
      return changed(state, { phase: 'planning', frame: 0, stage: initialStage(), location: null, method: null, feedback: null });
    case 'append':
      if (state.paused || state.phase !== 'planning' || !Object.prototype.hasOwnProperty.call(action, 'event') || !chapter.events.includes(action.event) || state.plan.includes(action.event)) return state;
      return changed(state, { plan: [...state.plan, action.event], feedback: null });
    case 'remove':
      if (state.paused || state.phase !== 'planning' || !indexIn(action.index, state.plan.length)) return state;
      return changed(state, { plan: state.plan.filter((_, index) => index !== action.index), feedback: null });
    case 'move': {
      if (state.paused || state.phase !== 'planning' || !indexIn(action.from, state.plan.length) || !indexIn(action.to, state.plan.length) || action.from === action.to) return state;
      const plan = [...state.plan];
      const event = plan.splice(action.from, 1)[0]!;
      plan.splice(action.to, 0, event);
      return changed(state, { plan, feedback: null });
    }
    case 'rehearse': {
      if (state.paused || state.phase !== 'planning') return state;
      const feedback = planFeedback(state);
      return feedback ? changed(state, { feedback }) : changed(state, { phase: 'predicting', frame: 0, stage: initialStage(), feedback: null, location: null, method: null });
    }
    case 'watch':
      if (state.paused || state.phase !== 'predicting') return state;
      if (!state.location) return changed(state, { feedback: { clueId: null, message: '先猜木剑会落在哪一格，再主动看一遍。' } });
      return changed(state, { phase: 'rehearsing', frame: 0, stage: initialStage(), paused: false, method: null, feedback: null });
    case 'advance': {
      if (state.paused || state.phase !== 'rehearsing' || planFeedback(state) || !indexIn(state.frame, state.plan.length)) return state;
      const frame = state.frame + 1;
      return changed(state, { frame, stage: stageAfter(state.stage, state.plan[state.frame]!), phase: frame === state.plan.length ? 'search' : 'rehearsing' });
    }
    case 'select-location':
      if (state.paused || !['predicting', 'search'].includes(state.phase) || !Object.prototype.hasOwnProperty.call(action, 'location') || !['willow', 'bridge', 'dock'].includes(action.location)) return state;
      return changed(state, { location: action.location, feedback: null });
    case 'select-method':
      if (state.paused || state.phase !== 'search' || !Object.prototype.hasOwnProperty.call(action, 'method') || !['boat', 'shore'].includes(action.method)) return state;
      return changed(state, { method: action.method, feedback: null });
    case 'search':
      if (state.paused || state.phase !== 'search') return state;
      if (!state.location || !state.method) return changed(state, { feedback: { clueId: null, message: '先选一个布海地点，再选船返回提钩或岸上纸偶接力。' } });
      if (state.location !== state.stage.droppedAt) return changed(state, { feedback: { clueId: 'river', message: '这里还没有找到。回看落剑那一拍，木剑没有跟船移动；可以原地换地点或方案。' } });
      return changed(state, { phase: 'complete', feedback: { clueId: null, message: state.method === 'boat' ? '船返回原格，用纸提钩找到了木剑。谢幕！' : '岸上纸偶接力，在原格找到了木剑。谢幕！' } });
    default: return state;
  }
}
/** 完成寻找前隐藏落点；内部舞台保留真实落点，用于核对主动寻找。 */
export function getTheatreFrame(state: TheatreState) {
  return freeze({ frame: state.frame, event: state.frame > 0 ? state.plan[state.frame - 1] ?? null : null,
    stage: { ...state.stage, droppedAt: state.phase === 'complete' ? state.stage.droppedAt : null }, ahePosition: 'stern' as const, aqingPosition: 'bow' as const,
    canWatch: state.phase === 'predicting' && state.location !== null && !state.paused,
    canAdvance: state.phase === 'rehearsing' && !state.paused,
    canEdit: state.phase !== 'complete' && !state.paused,
    canSearch: state.phase === 'search' && !state.paused,
    feedback: state.feedback,
  });
}
/** 只揭示已合法找回的作品；重放事实，不能用找回后的持剑人代替历史。 */
export function getTheatreComparison(state: TheatreState): TheatreComparison | null {
  if (!state || !['core', 'return'].includes(state.chapter) || state.phase !== 'complete'
    || state.frame !== state.plan.length || !['boat', 'shore'].includes(state.method!) || planFeedback(state)) return null;
  let stage = initialStage();
  let beforeDrop: TheatreStage | null = null;
  for (const event of state.plan) {
    if (event === 'drop') beforeDrop = stage;
    stage = stageAfter(stage, event);
  }
  if (!beforeDrop || !stage.droppedAt || state.location !== stage.droppedAt
    || stage.boat !== state.stage.boat || stage.holder !== state.stage.holder
    || stage.droppedAt !== state.stage.droppedAt || stage.redRope !== state.stage.redRope) return null;
  const chapter = state.chapter as 'core' | 'return';
  return freeze({ chapter, line: THEATRE_DIRECTOR_LINES[chapter], beforeDrop, droppedAt: stage.droppedAt });
}
