import { readFamilySnapshot, readStateChecked, childBudget, familyClearEpoch, packingPrepared, preparePacking } from '../../../lib/family-runtime.ts';
import { PACKING_LEVELS, PACKING_NAMES, PACKING_SHAPES, PACKING_MISSIONS, createPacking, packingLevel, packingAt, packingSize, packingSweep, packingStep, packingLegal, packingComplete, type PackingState, type PackingId, type PackingMission, type PackingPosition } from '../../../../../packages/family/packing-box.ts';
import { drawPacking } from './scene.ts';
type Input = { currentTarget: { dataset: Record<string, unknown> }; touches?: Touch[]; changedTouches?: Touch[] };
type Touch = { identifier: number; clientX?: number; clientY?: number; x?: number; y?: number };
type Rect = { left: number; top: number; width: number; height: number };
type Gesture = { id: number; token: number; session: number; epoch: number; piece: PackingId; rotation: 0 | 1; rect: Rect };
type Request = { page: number; generation: number; id: number; owner: number | null; epoch: number };
type Cell = { key: string; x: number; y: number; id: string; name: string; label: string; selected: boolean; preview: boolean; };
type Tile = { id: PackingId; name: string; left: number; top: number; width: number; height: number; color: string; selected: boolean; sprite: string };
type Ghost = { id: PackingId; name: string; left: number; top: number; width: number; height: number; sprite: string };
type FeedbackRect = { left: number; top: number; width: number; height: number };
const artRoot = '/subpackages/packing-box/assets/window-corner/';
// Rotation follows the model's rigid rectangle, never the PNG's alpha bounds.
function spriteStyle(width: number, height: number, rotated: number) {
  return rotated ? `width:${height}px;height:${width}px;left:${(width-height)/2}px;top:${(height-width)/2}px;transform:rotate(90deg)` : 'width:100%;height:100%;left:0;top:0';
}
let pageSequence = 0;
Page({
  _page: 0, _epoch: -1, _visible: false, _destroyed: false, _session: null as number | null, _sessionSequence: 0,
  _states: {} as Record<number, PackingState>, _current: 1, _token: 0,
  _clock: null as ReturnType<typeof setInterval> | null, _clockGeneration: 0, _epochInvalid: false,
  _navGeneration: 0, _requestSequence: 0, _request: null as Request | null,
  _gesture: null as Gesture | null, _rect: null as Rect | null, _geometry: 0, _measureGeneration: 0,
  _canvas: null as WechatMiniprogram.Canvas | null, _ctx: null as CanvasRenderingContext2D | null,
  _ignoreTapUntil: 0, _rotation: 0 as 0 | 1, _notice: '', _readIssue: '', _navigationIssue: '',
  data: { view: 'pending', token: 0, large: false, restSeconds: 0, width: 296, height: 222, cellSize: 74, fits: true, safe: 0, narrow: false, rim: 16, artRoot, artPage: 0, artEpoch: -1, artFailures: {} as Record<string, boolean>,
    frameParts: [] as Array<{ id: string; style: string }>, selectedRect: null as FeedbackRect | null, sweepBand: null as FeedbackRect | null, blockerLine: null as FeedbackRect | null,
    navBusy: false, notice: '', readIssue: '', canvasError: false, canvasReady: false, native: false, dragArmed: false, scrollTarget: '',
    panel: '', pendingLevel: 0, pendingName: '', selected: '' as PackingId | '', selection: '点物件，再点箱内格位。',
    level: 1, levelName: '', task: '', mode: 'packing', hasPreview: false, previewValid: false,
    canRotate: false, canStow: false, canUndo: false, canStart: false, canTake: false, canDrag: false,
    reason: '', controlHint: '', workFeedback: '', selectedName: '', initialHint: '', rotateReason: '', stowReason: '', undoReason: '', dragReason: '', startReason: '', showStatus: false, complete: false, completion: '', mission: 'pack' as PackingMission, missionName: '',
    trialDone: false, removed: '', status: '', nextLevel: 0, allPacked: false,
    tiles: [] as Tile[], previewTile: null as Ghost | null,
    rows: [] as Array<{ key: string; cells: Cell[] }>, pieces: [] as Array<{ id: PackingId; name: string; status: string; selected: boolean; disabled: boolean; shapeWidth: number; shapeHeight: number }>,
    missions: [] as Array<{ id: PackingMission; name: string; status: string; selected: boolean }>,
    levels: [] as Array<{ id: number; name: string; status: string; selected: boolean; current: boolean }>,
  },
  onLoad() { this._page = ++pageSequence; this._epoch = familyClearEpoch(); this.setData({ artPage: this._page, artEpoch: this._epoch }); },
  bump() { ++this._token; this.setData({ token: this._token }); },
  invalidateNavigation() { ++this._navGeneration; this._request = null; this.setData({ navBusy: false }); },
  stopClock() { ++this._clockGeneration; if (this._clock !== null) clearInterval(this._clock); this._clock = null; },
  startClock() {
    if (!this._visible || this._destroyed || this._epochInvalid || this._clock !== null) return;
    const generation = ++this._clockGeneration, epoch = this._epoch;
    this._clock = setInterval(() => {
      if (!this._visible || this._destroyed || generation !== this._clockGeneration) return;
      if (epoch !== this._epoch || !this.epochCurrent()) return;
      if (this.sync()) this.draw();
    }, 1000);
  },
  releaseCanvas() { ++this._geometry; ++this._measureGeneration; this._canvas = null; this._ctx = null; this._rect = null; this.setData({ canvasReady: false }); },
  cancelTransient(message = '') {
    this._gesture = null;
    const s = this._states[this._current];
    if (s?.preview) this._states[this._current] = packingStep(s, { op: 'cancel' }).state;
    this.setData({ dragArmed: false }); this.bump();
    if (message) this._notice = message;
  },
  clearSession() {
    this._states = {}; this._session = null; this._current = 1; this._rotation = 0;
    this.invalidateNavigation(); this.releaseCanvas(); this._gesture = null;
    this._notice = ''; this._navigationIssue = ''; this.setData({ selected: '', panel: '', pendingLevel: 0, dragArmed: false, rows: [], tiles: [], previewTile: null, pieces: [], missions: [], levels: [], removed: '', status: '', complete: false, completion: '', hasPreview: false }); this.bump();
  },
  newSession() {
    this.invalidateNavigation(); this._session = ++this._sessionSequence;
    this._states = Object.fromEntries(PACKING_LEVELS.map(l => [l.id, createPacking(l.id)])); this._current = 1;
    this.setData({ selected: '', panel: '', pendingLevel: 0, mission: 'pack', canvasError: false }); this.bump();
  },
  dimensions() {
    const api = wx as typeof wx & { getWindowInfo?: () => WechatMiniprogram.SystemInfo & { screenTop?: number } };
    const i = (api.getWindowInfo ? api.getWindowInfo() : wx.getSystemInfoSync()) as WechatMiniprogram.SystemInfo & { screenTop?: number };
    const l = packingLevel(this._current), narrow = i.windowWidth <= 300, rim = narrow ? 8 : 16;
    const width = Math.min(l.board[1] === 2 ? 270 : 336, Math.max(0, i.windowWidth - (narrow ? 24 : 40)));
    const top = i.screenTop ?? ((i.statusBarHeight || 0) + 44), bottom = i.screenHeight || i.windowHeight;
    const safe = Math.max(0, Math.min(34, Math.min(bottom, top + i.windowHeight) - (i.safeArea?.bottom ?? bottom)));
    return { width, height: width / l.board[0] * l.board[1], cellSize: width / l.board[0], fits: width / l.board[0] >= 48, safe, narrow, rim };
  },
  artError(e: Input) {
    const d = e?.currentTarget?.dataset, key = String(d?.asset || '');
    if (this._destroyed || String(d?.page) !== String(this._page) || String(d?.epoch) !== String(this._epoch) || this._epoch !== familyClearEpoch()) return;
    if (!['mat', 'tube', 'box', 'book', 'cup', 'ball', 'floor', 'frame', 'room'].includes(key) || this.data.artFailures[key]) return;
    // Decoration may fail or arrive while hidden. It owns no input token, model,
    // clock, navigation, Canvas acknowledgement or subsequent page's assets.
    this.setData({ artFailures: { ...this.data.artFailures, [key]: true } });
  },
  epochCurrent() {
    if (!this._visible || this._destroyed) return false;
    const epoch = familyClearEpoch();
    if (this._epoch !== epoch) {
      // Discard only this old Page's state. No snapshot/settlement in the new epoch.
      this.clearSession(); this.stopClock(); this._epoch = epoch; this._epochInvalid = true;
      this._readIssue = '会话已变化，请重试或退出。'; this.setData({ view: 'pending' }); this.render(); return false;
    }
    return !this._epochInvalid;
  },
  coordinatePermit() {
    if (!this._visible || this._destroyed || this.data.view !== 'play' || !this.epochCurrent()) return false;
    if (this._session === null || !packingPrepared()) {
      this.clearSession(); this.stopClock(); this.setData({ view: 'prepare' }); this.render(); return false;
    }
    const checked = readStateChecked();
    if (checked.epoch !== this._epoch || familyClearEpoch() !== this._epoch) {
      if (this.epochCurrent()) this.pendingRead('conflict'); return false;
    }
    if (!checked.ok) { this.pendingRead(checked.reason); return false; }
    if (checked.state.budget.restUntil > Date.now()) {
      this.cancelTransient(); this.releaseCanvas(); this.setData({ view: 'rest', restSeconds: Math.ceil((checked.state.budget.restUntil - Date.now()) / 1000) }); this.render(); return false;
    }
    return true;
  },
  sync(starting = false): boolean {
    if (!this.epochCurrent()) return false;
    try {
      const epoch = this._epoch;
      const prepared = packingPrepared();
      const snapshot = readFamilySnapshot(prepared && (starting || (this._session !== null && this.data.view === 'play')));
      if (snapshot.epoch !== epoch || familyClearEpoch() !== epoch) {
        if (this.epochCurrent()) this.pendingRead('conflict'); return false;
      }
      if (!snapshot.ok) { this.pendingRead(snapshot.reason); return false; }
      const prefs = snapshot.state, budget = snapshot.budget;
      this._readIssue = '';
      if (this._session !== null && !prepared) this.clearSession();
      if (prepared && this._session === null) this.newSession();
      const restSeconds = Math.max(0, Math.ceil((budget.restUntil - Date.now()) / 1000));
      const view = !prepared ? 'prepare' : restSeconds > 0 ? 'rest' : 'play';
      // A real start/recovery obtains its own complete trusted snapshot. Pure
      // coordinate/paint callbacks never start or settle the activity clock.
      if (view === 'play' && budget.active === null && !starting) return this.sync(true);
      const preferenceChanged = this.data.large !== prefs.large, presentationChanged = view !== this.data.view || preferenceChanged;
      if (presentationChanged) { this.cancelTransient(); this.releaseCanvas(); }
      this.setData({ view, large: prefs.large, restSeconds, ...this.dimensions() }); this.render();
      if (presentationChanged && view === 'play') this.initCanvas();
      return true;
    } catch {
      this.pendingRead('read'); return false;
    }
  },
  pendingRead(reason: 'read' | 'invalid' | 'conflict') {
    this._readIssue = reason === 'invalid' ? '游戏记录暂时无法识别，请重试。' : reason === 'conflict' ? '游戏记录正在变化，请重试。' : '暂时读不到游戏记录，请重试。';
    // Unknown is not a revoked preparation/session, and does not own navigation.
    this.cancelTransient(); this.releaseCanvas(); this.setData({ view: 'pending' }); this.render();
  },
  onShow() {
    this.stopClock(); this._visible = true; this._destroyed = false;
    if (this._epoch !== familyClearEpoch()) { this.clearSession(); this._epoch = familyClearEpoch(); }
    this._epochInvalid = false;
    this.cancelTransient(); this.invalidateNavigation(); this.releaseCanvas(); this.setData({ view: 'pending' });
    this.sync(); this.initCanvas(); this.startClock();
  },
  onReady() { this.initCanvas(); },
  onHide() {
    const settle = this._visible && !this._destroyed && !this._epochInvalid && this._session !== null && this._epoch === familyClearEpoch() && packingPrepared();
    if (this._visible) this.epochCurrent();
    this._visible = false; this.cancelTransient(); this.invalidateNavigation(); this.stopClock(); this.releaseCanvas();
    if (settle) { try { childBudget(false); } catch { /* shared read failure is handled onShow */ } }
  },
  onUnload() { this.onHide(); this.clearSession(); this._destroyed = true; },
  onResize() {
    if (!this.epochCurrent()) return;
    this.cancelTransient('窗口变了，未确认的试摆已取消。'); this.releaseCanvas();
    const checked = readStateChecked();
    if (checked.epoch !== this._epoch || familyClearEpoch() !== this._epoch) { this.epochCurrent(); return; }
    if (!checked.ok) { this.pendingRead(checked.reason); return; }
    this.setData({ large: checked.state.large }); this.render(); this.initCanvas();
  },
  scroll(e?: Input) {
    if (!this._visible || this._destroyed || (e && String(e.currentTarget?.dataset?.token) !== String(this._token)) || !this.epochCurrent()) return;
    // Viewport-relative geometry must be measured again after native scrolling.
    if (this._gesture) { this.cancelTransient('滚动已取消拖动，物件留在原位。'); this.render(); this.draw(); }
    this._rect = null; ++this._measureGeneration;
    if (this.data.dragArmed) this.measureDrag();
  },
  valid(e: Input, play = false) {
    const token = e?.currentTarget?.dataset?.token;
    if (!this._visible || this._destroyed || this.data.navBusy || String(token) !== String(this._token) || !this.epochCurrent()) return false;
    const trusted = this.sync();
    return trusted && this._visible && !this._destroyed && String(token) === String(this._token)
      && !this.data.navBusy && (!play || (this.data.view === 'play' && this._session !== null));
  },
  prepare(e: Input) {
    if (!this.valid(e) || this.data.view !== 'prepare' || this.data.restSeconds > 0) return;
    this._navigationIssue = '';
    const epoch = this._epoch;
    try {
      if (!preparePacking(epoch)) { this._notice = '准备状态已变化，请重新确认。'; this.sync(); return; }
      this._notice = ''; this._navigationIssue = ''; this.sync(); this.initCanvas(); this.startClock();
    } catch { this._notice = '准备未完成，请重试。'; this.render(); }
  },
  render() {
    const s = this._states[this._current];
    const notice = this._navigationIssue || (this.data.view === 'pending' ? '' : this._notice);
    if (!s || this._session === null) { this.setData({ notice, readIssue: this._readIssue, token: this._token }); return; }
    const l = packingLevel(s.level), selected = this.data.selected || null, preview = s.preview;
    const allPacked = Object.values(s.layout).every(Boolean), complete = packingComplete(s);
    const previewValid = Boolean(preview && packingLegal(l, { ...s.layout, [preview.id]: preview.at }));
    const editable = s.mode === 'packing', knownSelection = selected && l.pieces.includes(selected);
    let reason = '';
    if (preview && !previewValid) {
      const [w, h] = packingSize(preview.id, preview.at);
      reason = preview.at[0] < 0 || preview.at[1] < 0 || preview.at[0] + w > l.board[0] || preview.at[1] + h > l.board[1]
        ? '试摆超出箱边，还没有放下。' : '试摆碰到其他物件，还没有放下。';
    } else if (preview) reason = '这是试摆，还没有放下。';
    else if (!allPacked && editable) reason = '还有物件在桌面，全部装好后才能检查或试拿。';
    else if (s.trial?.done) reason = '这一份已试好。返回装箱会按这次装法放回全部物件。';
    let mission = this.data.mission;
    if (!l.missions.includes(mission)) mission = l.missions[0];
    if (s.trial) mission = s.trial.mission;
    const rows = Array.from({ length: l.board[1] }, (_, y) => ({ key: String(y), cells: Array.from({ length: l.board[0] }, (_, x): Cell => {
      const id = packingAt(s, x, y), pp = preview, size = pp ? packingSize(pp.id, pp.at) : null;
      const ghost = Boolean(pp && size && x >= pp.at[0] && x < pp.at[0] + size[0] && y >= pp.at[1] && y < pp.at[1] + size[1]);
      return { key: `${x},${y}`, x, y, id: id || '', name: id ? PACKING_NAMES[id] : '', selected: Boolean(id && id === selected), preview: ghost,
        label: `从左第${x + 1}格，从后第${y + 1}格，${id ? PACKING_NAMES[id] : '空格'}${ghost ? '，试摆覆盖' : ''}；${selected && editable ? '点选为试摆左后角' : '点选物件'}` };
    }) }));
    const dimensions = this.dimensions(), cellSize = dimensions.cellSize, colors: Record<PackingId, string> = { mat: '#d9e4ce', tube: '#cde1e5', box: '#edddbf', book: '#e9ced0', cup: '#e4e0f1', ball: '#f3df9e' };
    const tiles = l.pieces.flatMap(id => { const p = s.layout[id]; if (!p) return []; const [w,h] = packingSize(id,p); return [{ id, name: PACKING_NAMES[id], left:p[0]*cellSize+4, top:p[1]*cellSize+4, width:w*cellSize-8, height:h*cellSize-8, color:colors[id], selected:id===selected, sprite:spriteStyle(w*cellSize-8,h*cellSize-8,p[2]) }]; });
    const previewTile = preview ? (() => { const [w,h] = packingSize(preview.id,preview.at); return {id:preview.id,name:PACKING_NAMES[preview.id],left:preview.at[0]*cellSize+3,top:preview.at[1]*cellSize+3,width:w*cellSize-6,height:h*cellSize-6,sprite:spriteStyle(w*cellSize-6,h*cellSize-6,preview.at[2])}; })() : null;
    let selectedRect: FeedbackRect | null = null, sweepBand: FeedbackRect | null = null, blockerLine: FeedbackRect | null = null;
    if (selected && s.layout[selected]) {
      const p = s.layout[selected]!, [w,h] = packingSize(selected,p);
      selectedRect = { left:p[0]*cellSize+2,top:p[1]*cellSize+2,width:w*cellSize-4,height:h*cellSize-4 };
      if (s.mode === 'trial') {
        const sweep = packingSweep(s,selected), front = (p[1]+h)*cellSize;
        const depth = (sweep.distance === null ? l.board[1]-p[1]-h : sweep.distance)*cellSize;
        if (depth > 0) sweepBand = {left:p[0]*cellSize+3,top:front,width:w*cellSize-6,height:depth};
        if (sweep.distance !== null) blockerLine = {left:p[0]*cellSize+4,top:front+sweep.distance*cellSize-2.5,width:w*cellSize-8,height:5};
      }
    }
    const frameParts = Array.from({length:9},(_,n) => {
      const x = n%3, y = Math.floor(n/3), r = dimensions.rim;
      return {id:`${y}${x}`,style:`left:${x===0?-r:x===1?0:dimensions.width}px;top:${y===0?-r:y===1?0:dimensions.height}px;width:${x===1?dimensions.width:r}px;height:${y===1?dimensions.height:r}px`};
    }).filter(p => s.mode !== 'trial' || !p.id.startsWith('2'));
    const pieces = l.pieces.map(id => ({ id, name: PACKING_NAMES[id], selected: id === selected,
      shapeWidth: packingSize(id, s.layout[id] || s.trial?.snapshot[id] || [0, 0, 0])[0], shapeHeight: packingSize(id, s.layout[id] || s.trial?.snapshot[id] || [0, 0, 0])[1],
      status: s.layout[id] ? '箱内' : s.trial?.removed.includes(id) ? '已取出' : '桌面',
      disabled: Boolean(s.mode === 'trial' && (!s.layout[id] || s.trial?.done)) }));
    const canRotate = Boolean(editable && knownSelection && PACKING_SHAPES[selected!][0] !== PACKING_SHAPES[selected!][1]);
    const controlHint = editable ? (!selected ? '先选物件，才能转向或收回。' : !s.layout[selected] ? `${PACKING_NAMES[selected]}已在桌面，不必收回。` : !canRotate ? `${PACKING_NAMES[selected]}是正方形套托，无须转向。` : '') + (!s.history.length ? '还没有可撤销的摆放。' : '') : '试拿中不能重新摆放；返回装箱后才能换委托或调整。';
    const selection = selected ? `选中：${PACKING_NAMES[selected]}。${editable ? '点格位试摆，确认后才放下。' : '点“拿出选中物件”试拿。'}` : editable ? '点物件，再点箱内格位。' : '点箱内物件，再点“拿出选中物件”。';
    this.setData({ ...dimensions, artPage: this._page, artEpoch: this._epoch, frameParts, selectedRect, sweepBand, blockerLine, token: this._token, notice, readIssue: this._readIssue, level: s.level, levelName: l.name, task: l.task,
      mode: s.mode, hasPreview: Boolean(preview), previewValid, rows, tiles, previewTile, pieces, reason, controlHint, selection,
      workFeedback: preview ? reason : this._navigationIssue || this._notice, selectedName: selected ? PACKING_NAMES[selected] : '',
      initialHint: editable ? (allPacked ? '可合盖检查或试拿，也可点物件调整。' : '先点一件物件，再点箱内格位。') : '点要拿的物件，再试拿。',
      rotateReason: !selected ? '先选物件' : !canRotate ? '正方形无须转向' : this.data.dragArmed ? '先结束拖动' : '',
      stowReason: preview ? '先确认或取消试摆' : selected && !s.layout[selected] ? '已在桌面' : !selected ? '先选物件' : this.data.dragArmed ? '先结束拖动' : '',
      undoReason: preview ? '先确认或取消试摆' : !s.history.length ? '还没有已提交的摆放' : this.data.dragArmed ? '先结束拖动' : '',
      dragReason: preview ? '先确认或取消试摆' : !selected ? '先选物件' : !dimensions.fits ? '窗口太窄，请用点按' : '',
      startReason: preview ? '先确认或取消试摆' : !allPacked ? '还有物件在桌面' : this.data.dragArmed ? '先结束拖动' : !dimensions.fits ? '窗口太窄，请扩大后继续' : '',
      showStatus: complete || s.everComplete || s.mode === 'trial' || Object.keys(s.passes).length > 0,
      canRotate, canStow: Boolean(editable && knownSelection && s.layout[selected!] && !preview), canUndo: editable && !preview && s.history.length > 0,
      canStart: editable && !preview && allPacked, canTake: Boolean(s.mode === 'trial' && !s.trial?.done && knownSelection && s.layout[selected!]),
      canDrag: Boolean(editable && knownSelection && dimensions.fits && !preview),
      mission, missionName: PACKING_MISSIONS[mission], trialDone: Boolean(s.trial?.done), allPacked,
      removed: s.trial?.removed.map(k => PACKING_NAMES[k]).join('、') || '还没取出物件',
      status: complete ? '当前装法已完成本关' : s.everComplete ? '本次曾完成；当前已改，需重试' : '当前装法还没完成本关',
      complete, completion: complete ? (s.level < 6 ? '本关已完成，可以继续下一关或再换一种装法。' : '两份都已用同一装法试好。可以换关或退出。') : '', nextLevel: s.level < 6 ? s.level + 1 : 0,
      missions: l.missions.map(id => ({ id, name: PACKING_MISSIONS[id], status: s.passes[id] === s.revision ? '已试好' : '待试', selected: mission === id })),
      levels: PACKING_LEVELS.map(def => { const state = this._states[def.id]; return { id: def.id, name: def.name, current: s.level === def.id, selected: this.data.pendingLevel === def.id,
        status: packingComplete(state) ? '当前完成' : state.everComplete ? '曾完成，需重试' : '待完成' }; }),
      pendingName: PACKING_LEVELS.find(def => def.id === this.data.pendingLevel)?.name || '',
    });
  },
  apply(action: unknown) {
    const s = this._states[this._current]; if (!s) return;
    this._navigationIssue = '';
    const r = packingStep(s, action); this._states[this._current] = r.state;
    const op = (action as { op: string }).op;
    const pieceId = (action as { id?: PackingId }).id;
    const stowName = op === 'stow' && pieceId && packingLevel(s.level).pieces.includes(pieceId) ? PACKING_NAMES[pieceId] : '';
    const editedMessage = stowName ? `${stowName}已收回桌面。` : '已放好。';
    const messages: Record<string, string> = { edited: editedMessage + (Object.keys(s.passes).length ? '装法改变，原来的试拿结果需要重试。' : ''), unchanged: stowName ? `${stowName}已在桌面，位置没变。` : '位置和朝向没变，试拿结果保留。', undone: '已撤销摆放。这是新装法，需要重新试拿。',
      'preview-valid': '这是试摆，还没有放下。', 'preview-invalid': '这里放不下，原物件留在原位。', cancelled: '已取消试摆，正式位置保留。', 'blocked-placement': '这里放不下，请换格位或取消。',
      'missing-items': '还有物件在桌面，先把它们装进箱。', started: '盖已合上。从正面箱口抽取，不能上提或横移。', taken: '已拿出。接着选择要拿的物件。',
      'must-keep-others': '这份只拿垫，其余五件必须留在原位。', 'book-cup-first': '这份要先拿书和杯，再拿其余四件。',
      'restored-snapshot': '已按这次装法放回全部物件。', reset: '本关已回到初态，当前试拿结果已清。', unavailable: '当前步骤不能这样操作，请查看操作条件。', 'invalid-input': '没有识别这个操作，物件保留。', 'invalid-state': '当前局面校验失败，请重新玩本关。', 'already-out': '这件已经取出，不能再拿一次。' };
    if (r.result.startsWith('blocked:') && this.data.selected) {
      const sweep = packingSweep(s, this.data.selected);
      this._notice = `${sweep.nearest.map(k => PACKING_NAMES[k]).join('和')}挡在${PACKING_NAMES[this.data.selected]}前面。${sweep.distance === 0 ? '已经贴住，没有移动。' : '沿通道取出仍会碰到。'}`;
    } else if (r.result === 'passed') {
      this._notice = op === 'checkPack' ? '全部装好了，箱盖可以合上。' : r.state.trial?.mission === 'matOnly' ? '垫拿到了，其余五件留在原位。' : r.state.trial?.mission === 'book' ? '书拿到了。' : '书和杯先拿，其余四件也都拿到了。';
    } else this._notice = messages[r.result] || r.result;
    if (['start', 'return', 'reset', 'undo', 'stow'].includes(op) || (op === 'take' && ['taken', 'passed'].includes(r.result))) this.setData({ selected: '' });
    this.bump(); this.render(); this.draw();
    if (r.result === 'passed' && packingComplete(r.state)) this.setData({ scrollTarget: '' }, () => this.setData({ scrollTarget: 'packingResult' }));
  },
  select(e: Input) {
    if (!this.valid(e, true) || this.data.panel || Date.now() < this._ignoreTapUntil || this.data.dragArmed) return;
    const id = e.currentTarget.dataset.id as PackingId, s = this._states[this._current];
    if (!packingLevel(s.level).pieces.includes(id) || (s.mode === 'trial' && (!s.layout[id] || s.trial?.done))) return;
    this.cancelTransient(); this.setData({ selected: id, scrollTarget: '' }); this.setData({ scrollTarget: 'boxFocus' }); this._rotation = s.layout[id]?.[2] || 0; this._notice = ''; this._navigationIssue = ''; this.bump(); this.render(); this.draw();
  },
  cell(e: Input) {
    if (!this.valid(e, true) || this.data.panel || this.data.dragArmed || Date.now() < this._ignoreTapUntil) return;
    const x = Number(e.currentTarget.dataset.x), y = Number(e.currentTarget.dataset.y), s = this._states[this._current], l = packingLevel(s.level);
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= l.board[0] || y >= l.board[1]) return;
    if (!this.data.selected || s.mode === 'trial') {
      const id = packingAt(s, x, y); if (id) this.select({ currentTarget: { dataset: { token: this._token, id } } }); return;
    }
    this.apply({ op: 'preview', id: this.data.selected, at: [x, y, this._rotation] });
  },
  chooseMission(e: Input) {
    if (!this.valid(e, true) || this.data.panel) return;
    const s = this._states[this._current], mission = e.currentTarget.dataset.mission as PackingMission;
    if (s.mode !== 'packing' || s.preview || !packingLevel(s.level).missions.includes(mission)) return;
    this.cancelTransient(); this.setData({ mission, selected: '' }); this._notice = ''; this.bump(); this.render(); this.draw();
  },
  action(e: Input) {
    if (!this.valid(e, true)) return;
    const action = e.currentTarget.dataset.action, s = this._states[this._current];
    if (action === 'tools' || action === 'levels' || action === 'reset-panel') {
      this.cancelTransient('未确认的试摆已取消，正式局面保留。'); this.releaseCanvas();
      this.setData({ panel: action === 'levels' ? 'levels' : action === 'reset-panel' ? 'reset' : 'help', pendingLevel: 0 }); this.render(); return;
    }
    if (action === 'close') { this.cancelTransient(); this.setData({ panel: '', pendingLevel: 0 }); this.render(); this.initCanvas(); return; }
    if (action === 'reset-confirm') { if (this.data.panel !== 'reset') return; this.setData({ panel: '', selected: '' }); this.apply({ op: 'reset' }); this.releaseCanvas(); this.initCanvas(); return; }
    if (this.data.panel) return;
    if (action === 'native') { this.cancelTransient(); this.releaseCanvas(); this.setData({ native: !this.data.native }); this.render(); this.initCanvas(); return; }
    if (action === 'retry-canvas') { this.cancelTransient(); this.setData({ canvasError: false, native: false }); this.releaseCanvas(); this.render(); this.initCanvas(); return; }
    if (action === 'cancel' || action === 'clear-selection') {
      this.cancelTransient('已取消，正式位置保留。'); if (action === 'clear-selection') this.setData({ selected: '' }); this.render(); this.draw(); return;
    }
    if (action === 'drag') { this.armDrag(); return; }
    if (action === 'rotate') {
      const id = this.data.selected;
      if (!id || !this.data.canRotate) return;
      this._rotation = this._rotation ? 0 : 1;
      const p = s.preview?.at || s.layout[id] || [0, 0, 0]; this.apply({ op: 'preview', id, at: [p[0], p[1], this._rotation] }); return;
    }
    if (action === 'next' && packingComplete(s) && s.level < 6) { this.changeLevel(s.level + 1); return; }
    if (['commit', 'undo', 'return', 'checkPack'].includes(String(action))) { this.apply({ op: action }); return; }
    if (action === 'stow' || action === 'take') { if (this.data.selected) this.apply({ op: action, id: this.data.selected }); return; }
    if (action === 'start') this.apply({ op: 'start', mission: this.data.mission });
  },
  pickLevel(e: Input) {
    if (!this.valid(e, true) || this.data.panel !== 'levels') return;
    const id = Number(e.currentTarget.dataset.level);
    if (!PACKING_LEVELS.some(l => l.id === id)) return;
    this.setData({ pendingLevel: id }); this.bump(); this.render();
  },
  confirmLevel(e: Input) { if (this.valid(e, true) && this.data.panel === 'levels' && this.data.pendingLevel) this.changeLevel(this.data.pendingLevel); },
  changeLevel(id: number) {
    if (!PACKING_LEVELS.some(l => l.id === id) || !this._states[id]) return;
    this.cancelTransient(); this.releaseCanvas(); this._current = id; this._rotation = 0; this._notice = '';
    this.setData({ selected: '', panel: '', pendingLevel: 0, mission: packingLevel(id).missions[0], scrollTarget: 'boxFocus' });
    this.bump(); this.render(); this.initCanvas();
  },
  retry(e: Input) {
    if (!this._visible || this._destroyed || this.data.navBusy || String(e.currentTarget?.dataset?.token) !== String(this._token)) return;
    if (this._epoch !== familyClearEpoch()) { this.epochCurrent(); return; }
    this._epochInvalid = false; this.sync(); this.initCanvas(); this.startClock();
  },
  home(e: Input) {
    if (!this._visible || this._destroyed || this.data.navBusy || String(e.currentTarget?.dataset?.token) !== String(this._token)) return;
    if (this._epoch !== familyClearEpoch()) { this.epochCurrent(); return; }
    const entryEpoch = this._epoch;
    // Navigation remains available during unknown reads; epoch is reliable memory.
    if (!this._epochInvalid) this.sync();
    if (!this._visible || this._destroyed || this._epoch < 0 || this._epoch !== entryEpoch || familyClearEpoch() !== entryEpoch) return;
    this.cancelTransient();
    const r: Request = { page: this._page, generation: this._navGeneration, id: ++this._requestSequence, owner: this._session, epoch: this._epoch };
    this._request = r; this._notice = ''; this._navigationIssue = ''; this.setData({ navBusy: true }); this.render();
    const current = () => this._visible && !this._destroyed && this._request === r && r.page === this._page
      && r.generation === this._navGeneration && r.epoch === this._epoch && r.epoch === familyClearEpoch() && r.owner === this._session;
    try {
      wx.reLaunch({ url: '/pages/family-home/family-home', success: () => { if (current()) this.onUnload(); }, fail: () => {
        // A current prepare request has owner=null; prepared=false never swallows its failure.
        if (!current()) return;
        this.sync(); if (!current()) return;
        this._request = null; this._navigationIssue = '未退出，可重试。'; this.setData({ navBusy: false }); this.bump(); this.render(); this.initCanvas();
      } });
    } catch {
      if (!current()) return;
      this.sync(); if (!current()) return;
      this._request = null; this._navigationIssue = '未退出，可重试。'; this.setData({ navBusy: false }); this.bump(); this.render(); this.initCanvas();
    }
  },
  canvasFailed() {
    this.cancelTransient('画面暂不可用，已切换点按格位，物件保留。'); this.releaseCanvas(); this.setData({ canvasError: true }); this.render();
  },
  initCanvas() {
    if (!this._visible || this.data.view !== 'play' || this.data.panel || this.data.native || this.data.canvasError || !this.data.fits) return;
    if (!this.coordinatePermit()) return;
    const gen = ++this._geometry, session = this._session, epoch = this._epoch;
    try {
      wx.createSelectorQuery().select('#packingCanvas').fields({ node: true, size: true }).exec((results: Array<{ node?: WechatMiniprogram.Canvas; width: number; height: number }>) => {
        if (!this._visible || this._destroyed || gen !== this._geometry || session !== this._session) return;
        if (epoch !== this._epoch || epoch !== familyClearEpoch()) { this.epochCurrent(); return; }
        if (!this.coordinatePermit() || gen !== this._geometry || session !== this._session) return;
        if (this.data.view !== 'play' || this.data.panel || this.data.native || this.data.canvasError) return;
        const r = results?.[0];
        try {
          if (!r?.node || !r.width || !r.height) throw Error('Canvas not ready');
          const ctx = r.node.getContext('2d') as CanvasRenderingContext2D; if (!ctx) throw Error('No context');
          const dpr = Math.min(3, wx.getSystemInfoSync().pixelRatio || 1); r.node.width = Math.round(r.width * dpr); r.node.height = Math.round(r.height * dpr);
          ctx.scale(dpr, dpr); this._canvas = r.node; this._ctx = ctx; this.setData({ canvasReady: true }); this.draw();
        } catch { this.canvasFailed(); }
      });
    } catch { this.canvasFailed(); }
  },
  draw() {
    if (!this._visible || this.data.view !== 'play' || this.data.panel || this.data.native || this.data.canvasError || !this._ctx) return;
    if (!this.coordinatePermit()) return;
    const s = this._states[this._current]; if (!s) return;
    try { drawPacking(this._ctx, s, { width: this.data.width, large: this.data.large, selected: this.data.selected || null, art: true }); }
    catch { this.canvasFailed(); }
  },
  armDrag() {
    if (!this.data.canDrag || !this.data.selected) return;
    this.cancelTransient(); this.releaseCanvas();
    this.setData({ dragArmed: true, scrollTarget: '' }); this.setData({ scrollTarget: 'boxFocus' });
    this._notice = '拖动已开启。在箱内按住拖动，松手只试摆；也可取消。'; this.render(); this.initCanvas();
    this.measureDrag();
  },
  measureDrag() {
    if (!this._visible || !this.data.dragArmed || !this.coordinatePermit()) return;
    const gen = ++this._measureGeneration, session = this._session, epoch = this._epoch;
    try { wx.createSelectorQuery().select('#packingBoard').boundingClientRect((r: Rect) => {
      if (!this._visible || gen !== this._measureGeneration || session !== this._session || !this.data.dragArmed) return;
      if (epoch !== this._epoch || epoch !== familyClearEpoch()) { this.epochCurrent(); return; }
      if (!this.coordinatePermit() || gen !== this._measureGeneration || session !== this._session) return;
      const api = wx as typeof wx & { getWindowInfo?: () => WechatMiniprogram.SystemInfo };
      const info = api.getWindowInfo ? api.getWindowInfo() : wx.getSystemInfoSync();
      if (!r || r.width <= 0 || r.top < 48 || r.top + r.height + 56 > info.windowHeight - this.data.safe) {
        this.cancelTransient('当前窗口放不下完整拖动区，请用点按格位。'); this.render(); return;
      }
      this._rect = { ...r };
    }).exec(); } catch { this.cancelTransient('暂时不能定位拖动区，请用点按格位。'); this.render(); }
  },
  point(t: Touch | undefined) { const x = t?.clientX ?? t?.x, y = t?.clientY ?? t?.y; return typeof x === 'number' && Number.isFinite(x) && typeof y === 'number' && Number.isFinite(y) ? { x, y } : null; },
  touchStart(e: Input) {
    if (!this._visible || this._destroyed || String(e.currentTarget?.dataset?.token) !== String(this._token) || !this.epochCurrent()) return;
    if (this._gesture && e.touches?.length !== 1) { this.cancelTransient('多指操作已取消，物件留在原位。'); this.render(); this.draw(); return; }
    if (!this.valid(e, true) || !this.data.dragArmed || !this.data.selected || !this._rect || e.touches?.length !== 1) return;
    const t = e.touches[0], p = this.point(t), rect = this._rect;
    if (!p || p.x < rect.left || p.y < rect.top || p.x >= rect.left + rect.width || p.y >= rect.top + rect.height) return;
    this._gesture = { id: t.identifier, token: this._token, session: this._session!, epoch: this._epoch, piece: this.data.selected, rotation: this._rotation, rect: { ...rect } };
  },
  dragPoint(t: Touch | undefined, g: Gesture) {
    const p = this.point(t), l = packingLevel(this._current); if (!p) return null;
    const x = Math.floor((p.x - g.rect.left) / (g.rect.width / l.board[0])), y = Math.floor((p.y - g.rect.top) / (g.rect.height / l.board[1]));
    return x >= 0 && y >= 0 && x < l.board[0] && y < l.board[1] ? [x, y, g.rotation] as PackingPosition : null;
  },
  gestureValid(g: Gesture) { return this._visible && !this._destroyed && this.data.view === 'play' && this._session === g.session && this._epoch === g.epoch && familyClearEpoch() === g.epoch && packingPrepared() && this._token === g.token; },
  touchMove(e: Input) {
    const g = this._gesture; if (!g || String(e.currentTarget?.dataset?.token) !== String(g.token)) return;
    if (e.touches?.length && !e.touches.some(t => t.identifier === g.id)) return;
    if (!this.epochCurrent() || !this.gestureValid(g) || !this.coordinatePermit()) return;
    if (e.touches?.length !== 1 || e.touches[0].identifier !== g.id) { this.cancelTransient('拖动已取消，物件留在原位。'); this.render(); this.draw(); return; }
    const p = this.dragPoint(e.touches[0], g), s = this._states[this._current];
    this._states[this._current] = packingStep(s, p ? { op: 'preview', id: g.piece, at: p } : { op: 'cancel' }).state;
    this.render(); this.draw();
  },
  touchEnd(e: Input) {
    const g = this._gesture; if (!g || String(e.currentTarget?.dataset?.token) !== String(g.token)) return;
    if (e.changedTouches?.length && !e.changedTouches.some(t => t.identifier === g.id)) return;
    if (!this.epochCurrent() || !this.gestureValid(g)) return;
    if (e.touches?.length || e.changedTouches?.length !== 1 || e.changedTouches[0].identifier !== g.id) {
      this.cancelTransient('拖动已取消，物件留在原位。'); this.render(); this.draw(); return;
    }
    this.sync(); if (this._gesture !== g || !this.gestureValid(g)) return;
    const p = this.dragPoint(e.changedTouches[0], g); this._gesture = null; this._ignoreTapUntil = Date.now() + 400;
    this.setData({ dragArmed: false });
    // Final changedTouches is authoritative, even if no final move event arrived.
    if (p) this.apply({ op: 'preview', id: g.piece, at: p });
    else { this.cancelTransient('松手在箱外，已取消试摆。'); this.render(); this.draw(); }
  },
  touchCancel(e: Input) {
    const g = this._gesture; if (!g || String(e.currentTarget?.dataset?.token) !== String(g.token)) return;
    if (e.changedTouches?.length && !e.changedTouches.some(t => t.identifier === g.id)) return;
    if (!this.epochCurrent() || !this.gestureValid(g) || !this.coordinatePermit()) return;
    this.cancelTransient('拖动已取消，物件留在原位。'); this.render(); this.draw();
  },
});
