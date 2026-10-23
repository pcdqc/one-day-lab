import { readState, readStateChecked, readFamilySnapshot, childBudget, familyClearEpoch, shadowPlayPrepared, prepareShadowPlay } from '../../../lib/family-runtime.ts';
import { createShadow, shadowLevel, shadowAxis, shadowObject, shadowStep, reduceShadow, shadowResults, shadowSolved, shadowProjection, shadowCells, shadowExtent, SHADOW_LEVELS, SHADOW_METADATA, type ShadowState } from '../../../../../packages/family/shadow-play.ts';
import { drawShadow } from './scene.ts';
import { SHADOW_TASKS, shadowName, shadowFeedback, shadowTargetSummary, shadowTargetGlyph, shadowLevelLabel } from './presentation.ts';
type Touch = { identifier: number; clientX?: number; clientY?: number; x?: number; y?: number };
type Input = { currentTarget: { dataset: Record<string, unknown> }; touches?: Touch[]; changedTouches?: Touch[] };
type Rect = { left: number; top: number; width: number; height: number };
type Gesture = { id: number; session: number; object: string; startX: number; startY: number; from: number; direction: 'pending' | 'horizontal'; value: number };
type Saved = { state: ShadowState; history: ShadowState[]; ever: boolean };
type WindowInfo = Pick<WechatMiniprogram.SystemInfo, 'windowHeight' | 'windowWidth' | 'screenHeight' | 'statusBarHeight' | 'safeArea'> & { screenTop?: number };
Page({
  _trusted: false, _epoch: -1, _session: 0, _visible: false, _leaving: false, _leaveRequest: 0, _canvasGen: 0, _railGen: 0,
  _state: null as ShadowState | null, _levels: {} as Record<number, Saved>, _history: [] as ShadowState[], _ever: false,
  _gesture: null as Gesture | null, _preview: null as ShadowState | null, _ignoreTapUntil: 0,
  _clockGen: 0, _clock: null as ReturnType<typeof setInterval> | null,
  _canvas: null as WechatMiniprogram.Canvas | null, _ctx: null as CanvasRenderingContext2D | null, _rail: null as Rect | null,
  data: { readError: '', exitError: '', persisted: true, view: 'prepare', token: 0, large: false, safe: 0, width: 296, height: 148, tools: false, about: false, canvasError: false,
    selected: 'A', motion: true, paths: false, previewing: false, dragging: false, restSeconds: 0, level: 1, title: '', lockText: '', tasks: [] as string[], feedback: [] as string[],
    handles: [] as Array<{id: string; name: string; left: number; selected: boolean; lamp: boolean; glyphWidth: number; glyphHeight: number}>, selectedName: '', position: '', blockedNote: '', depth: '', canDepth: false, canRotate: false, canLeft: false, canRight: false,
    solved: false, canUndo: false, targets: [] as Array<{id: string; label: string; countsText: string; status: string; ok: boolean}>, targetRects: [] as Array<{id: string; style: string; glyph: string}>, cells: [] as Array<{id: string; style: string; lit: number}>,
    sourceRects: [] as Array<{id: string; style: string; lamp: string}>, sourceDetails: [] as string[], levels: [] as Array<{id: number; title: string; ever: boolean; current: boolean}>, metadata: SHADOW_METADATA },
  onLoad() { this._epoch = familyClearEpoch(); },
  alive() { return this._visible && !this._leaving && this._epoch === familyClearEpoch(); },
  valid(e: Input) { return this.alive() && String(e.currentTarget.dataset.token) === String(this._session); },
  playable() { return this._trusted && this.alive() && this.data.view === 'play' && shadowPlayPrepared() && this._state !== null; },
  dimensions() {
    const api = wx as typeof wx & { getWindowInfo?: () => WindowInfo };
    const i: WindowInfo = api.getWindowInfo ? api.getWindowInfo() : wx.getSystemInfoSync();
    const top = i.screenTop ?? (i.statusBarHeight || 0) + 44;
    const safe = Math.max(0, Math.min(34, Math.min(i.screenHeight, top + i.windowHeight) - (i.safeArea?.bottom ?? i.screenHeight)));
    const width = Math.max(240, Math.min((i.windowWidth || 320) - 24, 400));
    return { safe, width, height: width / 2, large: readState().large };
  },
  stopClock() { ++this._clockGen; if (this._clock !== null) clearInterval(this._clock); this._clock = null; },
  startClock() {
    if (!this.alive()) return;
    const generation = ++this._clockGen;
    this._clock = setInterval(() => { if (generation === this._clockGen && this.alive()) this.tick(); }, 1000);
  },
  observe() {
    if (!this.playable()) return false;
    const checked = readStateChecked();
    if (!checked.ok || checked.epoch !== this._epoch) { this.unavailable(checked.ok ? 'conflict' : checked.reason); return false; }
    if (checked.state.budget.restUntil > Date.now()) {
      this.releaseCanvas(); this.invalidate(); this.setData({ view: 'rest', tools: false, restSeconds: Math.ceil((checked.state.budget.restUntil - Date.now()) / 1000) }); return false;
    }
    return true;
  },
  cancelGesture() { this._gesture = null; this._preview = null; this.setData({ previewing: false, dragging: false }); },
  invalidate() { this.cancelGesture(); ++this._session; this.setData({ token: this._session }); },
  releaseCanvas() { ++this._canvasGen; this._canvas = null; this._ctx = null; this._rail = null; this.cancelGesture(); },
  clearGames() { this._state = null; this._levels = {}; this._history = []; this._ever = false; },
  onShow() {
    this.stopClock(); this.releaseCanvas(); this._visible = true; this._leaving = false; ++this._leaveRequest;
    if (this._epoch !== familyClearEpoch()) this.clearGames();
    this._epoch = familyClearEpoch();
    this.invalidate(); this.setData({ ...this.dimensions(), tools: false, about: false, canvasError: false, selected: this._state?.level === 3 ? 'L' : 'A', view: this._state ? 'play' : 'prepare' });
    this.tick(); this.paint(); this.initCanvas(); this.startClock();
  },
  onReady() { this.initCanvas(); },
  onHide() {
    const settle = this.alive() && this._state !== null && shadowPlayPrepared();
    this._trusted = false; this._visible = false; ++this._leaveRequest; this.invalidate(); this.stopClock(); this.releaseCanvas();
    if (settle) childBudget(false);
  },
  onUnload() { this.onHide(); this.clearGames(); },
  onResize() { if (!this.alive()) return; this.tick(); this.releaseCanvas(); this.invalidate(); this.setData(this.dimensions()); this.paint(); this.initCanvas(); },
  onPageScroll() {
    if (!this.playable() || this.data.tools) return;
    if (this._gesture) { this.cancelGesture(); this.paint(); }
    this._rail = null; this.measureRail();
  },
  unavailable(reason: string) {
    this._trusted = false;
    if (this.data.view !== 'pending') { this.releaseCanvas(); this.invalidate(); }
    this.setData({ view: 'pending', tools: false, readError: reason === 'conflict' ? '家里的设置暂时无法核对，请重试' : '暂时无法读取家里的设置，请重试' });
  },
  tick() {
    if (this._visible && !this._leaving && this._epoch !== familyClearEpoch()) {
      this._trusted = false; this.clearGames(); this.releaseCanvas(); this._epoch = familyClearEpoch(); this.invalidate(); this.setData({ view: 'prepare', tools: false }); return;
    }
    if (!this.alive()) { this._trusted = false; this.stopClock(); this.releaseCanvas(); return; }
    let snapshot = readFamilySnapshot(this._state !== null && shadowPlayPrepared() && this.data.view === 'play');
    if (!snapshot.ok || snapshot.epoch !== this._epoch) { this.unavailable(snapshot.ok ? 'conflict' : snapshot.reason); return; }
    const prepared = shadowPlayPrepared();
    if (prepared && snapshot.budget.restUntil <= Date.now() && this.data.view !== 'play') {
      snapshot = readFamilySnapshot(true);
      if (!snapshot.ok || snapshot.epoch !== this._epoch) { this.unavailable(snapshot.ok ? 'conflict' : snapshot.reason); return; }
    }
    this._trusted = true;
    if (!prepared && this._state) { this.clearGames(); this.releaseCanvas(); this.invalidate(); }
    if (prepared && !this._state) this._state = createShadow();
    const restSeconds = Math.max(0, Math.ceil((snapshot.budget.restUntil - Date.now()) / 1000));
    const view = restSeconds > 0 ? 'rest' : this._state ? 'play' : 'prepare', changed = this.data.view !== view;
    if (changed) { this.releaseCanvas(); this.invalidate(); }
    this.setData({ view, restSeconds, large: snapshot.state.large, persisted: snapshot.persisted, readError: '', ...(changed ? { tools: false } : {}) });
    if (changed && view === 'play') { this.paint(); this.initCanvas(); }
  },
  retryRead(e: Input) { if (!this.valid(e)) return; this.tick(); },
  prepare(e: Input) {
    if (!this.valid(e)) return; this.tick();
    if (!this._trusted || this.data.view !== 'prepare') return;
    if (!prepareShadowPlay(this._epoch)) { this.unavailable('read'); return; }
    this.clearGames(); this._state = createShadow(); this.invalidate(); this.setData({ view: 'play', selected: 'A' }); this.tick(); this.paint(); this.initCanvas();
  },
  paint(notice?: string[]) {
    const s = this._preview || this._state; if (!s) return;
    const official = this._state!, definition = shadowLevel(s), a = shadowAxis(s, this.data.selected, 'x'), object = shadowObject(s, this.data.selected);
    const selected = a && object ? this.data.selected : definition.axes[0].object;
    const targetStyle = (box: number[]) => `left:${(box[0] + 4) * 12.5}%;top:${(box[2] + 2) * 25}%;width:${(box[1] - box[0]) * 12.5}%;height:${(box[3] - box[2]) * 25}%;`;
    const axis = shadowAxis(s, selected, 'x')!, item = shadowObject(s, selected)!;
    const handles = definition.axes.filter(a => a.key === 'x').map(a => {
      const o = shadowObject(s, a.object)!, lamp = !s.boards.some(b => b.id === o.id), [w, h] = lamp ? [1, 1] : shadowExtent(o), scale = 18 / Math.max(w, h);
      return { id: o.id, name: shadowName(s, o.id), selected: o.id === selected, lamp, glyphWidth: w * scale, glyphHeight: h * scale, left: 24 + (o.x - a.values[0]) / (a.values[a.values.length - 1] - a.values[0]) * (this.data.width - 48) };
    });
    const solved = shadowSolved(official);
    this._ever ||= solved;
    const sourceDetails = s.lamps.flatMap(l => shadowResults({ ...s, lamps: [l] }).map(t => `${t.id}：${shadowName(s, l.id)}${t.counts.length > 1 ? '部分照到' : t.counts[0] ? '照得到' : '照不到'}`));
    this.setData({ level: s.level, title: shadowLevelLabel(s), tasks: SHADOW_TASKS[s.level - 1], selected, selectedName: shadowName(s, selected), handles,
      position: `横轨第${axis.values.indexOf(item.x) + 1}格，共${axis.values.length}格`, depth: s.boards[0].z === 2 ? '近灯' : s.boards[0].z === 4 ? '近幕' : '中间',
      lockText: s.level === 3 ? '订钉固定：整块挡板。挪小灯。' : s.level === 2 || s.level === 6 ? '订钉固定：灯、板的方向。' : s.level === 5 ? '订钉固定：灯、板的前后槽。' : '订钉固定：灯、板的前后和方向。',
      canDepth: Boolean(shadowAxis(s, selected, 'z')), canRotate: Boolean(shadowAxis(s, selected, 'r')),
      canLeft: shadowStep(official, selected, -1) !== official, canRight: shadowStep(official, selected, 1) !== official,
      blockedNote: [-1, 1].filter(d => shadowStep(official, selected, d) === official).map(d => `${d < 0 ? '左' : '右'}边${axis.values.indexOf(shadowObject(official, selected)!.x) === (d < 0 ? 0 : axis.values.length - 1) ? '已到轨道尽头' : '碰到另一块板'}`).join('；'),
      solved, canUndo: this._history.length > 0, previewing: this._preview !== null,
      feedback: notice || (this._preview ? ['试摆，还没有放下', '松手放下，移出横轨取消'] : shadowFeedback(s)),
      targets: shadowTargetSummary(s), sourceDetails,
      targetRects: definition.targets.map(t => ({ id: t.id, style: targetStyle(t.box), glyph: shadowTargetGlyph(s.level, t) })),
      cells: shadowCells(s).map((c, i) => ({ id: String(i), style: targetStyle(c.box), lit: c.lit === 1 && s.lamps.length === 1 ? 2 : c.lit })),
      sourceRects: shadowProjection(s).map((r, i) => ({ id: String(i), style: targetStyle(r.box), lamp: r.lamp })),
      levels: SHADOW_LEVELS.map((l, i) => ({ id: i + 1, title: l.title, ever: i + 1 === s.level ? this._ever : Boolean(this._levels[i + 1]?.ever), current: i + 1 === s.level })), token: this._session });
    this.draw();
  },
  canvasFailed() { this.releaseCanvas(); this.invalidate(); this.setData({ canvasError: true }); this.paint(['影幕绘制失败', '可以用下方按钮继续']); this.measureRail(); },
  measureRail() {
    const session = this._session, epoch = this._epoch, generation = this._canvasGen, railGeneration = ++this._railGen;
    try { wx.createSelectorQuery().select('#shadowRail').boundingClientRect((value: unknown) => {
      if (!this.playable() || this.data.tools || session !== this._session || epoch !== this._epoch || generation !== this._canvasGen || railGeneration !== this._railGen) return;
      if (!this.observe()) return;
      const r = value as Rect; this._rail = r?.width > 0 ? r : null;
    }).exec(); } catch { this._rail = null; }
  },
  initCanvas() {
    if (!this.playable() || this.data.tools) return;
    if (this._ctx || this.data.canvasError) { this.measureRail(); return; }
    const generation = ++this._canvasGen, epoch = this._epoch, session = this._session;
    try { wx.createSelectorQuery().select('#shadowCanvas').fields({ node: true, size: true }).exec((values: Array<{node?: WechatMiniprogram.Canvas; width: number; height: number}>) => {
      if (!this.playable() || this.data.tools || generation !== this._canvasGen || epoch !== this._epoch || session !== this._session) return;
      if (!this.observe()) return;
      try {
        const value = values?.[0], canvas = value?.node; if (!canvas || !value.width || !value.height) throw Error('No canvas');
        const context = canvas.getContext('2d') as CanvasRenderingContext2D; if (!context) throw Error('No context');
        const dpr = Math.min(3, wx.getSystemInfoSync().pixelRatio || 1); canvas.width = Math.round(value.width * dpr); canvas.height = Math.round(value.height * dpr);
        context.scale(canvas.width / this.data.width, canvas.height / this.data.height); this._canvas = canvas; this._ctx = context; this.draw(); this.measureRail();
      } catch { this.canvasFailed(); }
    }); } catch { this.canvasFailed(); }
  },
  draw() {
    if (!this.playable() || this.data.tools || !this._ctx || this.data.canvasError) return;
    try { drawShadow(this._ctx, this._preview || this._state!, this.data.width, this.data.height, this.data.paths, this.data.large); } catch { this.canvasFailed(); }
  },
  commit(next: ShadowState) {
    const old = this._state; if (!old || next === old) { this.paint(['已经到边上或碰到另一块板', '物件留在原位，换个方向挪']); return; }
    this._history = [...this._history.slice(-19), old]; this._state = next; this.invalidate(); this.paint(); this.initCanvas();
  },
  select(e: Input) {
    if (!this.valid(e) || Date.now() < this._ignoreTapUntil) return; this.tick();
    if (!this.valid(e) || !this.playable() || this.data.tools) return;
    const id = String(e.currentTarget.dataset.object);
    if (!shadowAxis(this._state!, id, 'x')) { this.paint(['这件物件在本关固定', this._state!.level === 3 ? '挪小灯，让影子移动' : '挪下方有把手的挡板']); return; }
    this.invalidate(); this.setData({ selected: id }); this.paint(); this.initCanvas();
  },
  changeLevel(id: number, reset = false) {
    if (!this.playable() || !Number.isInteger(id) || id < 1 || id > 6) return;
    const s = this._state!; this._levels[s.level] = { state: s, history: this._history, ever: this._ever };
    const saved = reset ? undefined : this._levels[id]; this.releaseCanvas(); this.invalidate();
    this._state = saved?.state || createShadow(id); this._history = saved?.history || []; this._ever = saved?.ever || false;
    this.setData({ selected: id === 3 ? 'L' : 'A', tools: false, about: false, canvasError: false }); this.paint(); this.initCanvas();
  },
  chooseLevel(e: Input) { if (!this.valid(e)) return; this.tick(); if (this.valid(e) && this.playable() && this.data.tools) this.changeLevel(Number(e.currentTarget.dataset.level)); },
  action(e: Input) {
    if (!this.valid(e)) return; this.tick(); if (!this.valid(e) || !this.playable()) return;
    const action = e.currentTarget.dataset.action, s = this._state!, id = this.data.selected;
    if (action === 'tools') { this.releaseCanvas(); this.invalidate(); this.setData({ tools: !this.data.tools, about: false }); this.paint(); if (!this.data.tools) this.initCanvas(); return; }
    if (action === 'about' && this.data.tools) { this.invalidate(); this.setData({ about: !this.data.about }); this.paint(); return; }
    if (action === 'motion') { this.invalidate(); this.setData({ motion: !this.data.motion }); this.paint(); this.initCanvas(); return; }
    if (action === 'paths') { this.invalidate(); this.setData({ paths: !this.data.paths }); this.paint(); this.initCanvas(); return; }
    if (action === 'retry-canvas') { this.releaseCanvas(); this.invalidate(); this.setData({ canvasError: false }); this.paint(); this.initCanvas(); return; }
    if (action === 'undo') { const previous = this._history[this._history.length - 1]; if (!previous) { this.paint(['还没挪动过', '先挪物件，再撤销']); return; } this._history = this._history.slice(0, -1); this._state = previous; this.invalidate(); this.paint(); this.initCanvas(); return; }
    if (action === 'reset' && this.data.tools) { this.changeLevel(s.level, true); return; }
    if (this.data.tools) return;
    if (action === 'next' && shadowSolved(s) && s.level < 6) { this.changeLevel(s.level + 1); return; }
    if (action === 'left' || action === 'right') this.commit(shadowStep(s, id, action === 'left' ? -1 : 1));
    else if (action === 'depth') {
      const value = Number(e.currentTarget.dataset.value);
      if (shadowObject(s, id)?.z === value) { this.paint([`${shadowName(s, id)}已经在这个槽`, '换一个前后槽再试']); return; }
      this.commit(reduceShadow(s, { object: id, key: 'z', value }));
    }
    else if (action === 'rotate') this.commit(reduceShadow(s, { object: id, key: 'r', value: shadowObject(s, id)?.r === 90 ? 0 : 90 }));
  },
  point(t: Touch) {
    const r = this._rail; if (!r) return null;
    const x = typeof t.clientX === 'number' ? t.clientX - r.left : t.x, y = typeof t.clientY === 'number' ? t.clientY - r.top : t.y;
    return typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
  },
  touchStart(e: Input) {
    if (!this.valid(e)) return; this.tick(); if (!this.valid(e) || !this.playable() || this.data.tools) return;
    const interrupted = this._gesture !== null;
    this.cancelGesture(); this.paint(interrupted ? ['没放下，物件还在原位', '可以重新拖动或用按钮挪'] : undefined);
    if (e.touches?.length !== 1) return;
    const object = String(e.currentTarget.dataset.object), s = this._state!, a = shadowAxis(s, object, 'x'), o = shadowObject(s, object), p = this.point(e.touches[0]);
    if (!a || !o || !p) return;
    this.setData({ selected: object }); this.paint();
    this._gesture = { id: e.touches[0].identifier, session: this._session, object, startX: p.x, startY: p.y, from: o.x, value: o.x, direction: 'pending' };
  },
  touchMove(e: Input) {
    if (!this.valid(e)) return;
    const g = this._gesture;
    if (!g || !this.playable() || this.data.tools || g.session !== this._session) return;
    if (!this.observe()) return;
    if (e.touches?.length !== 1 || e.touches[0].identifier !== g.id) { this.cancelGesture(); this.paint(['没放下，物件还在原位', '可以重新拖动或用按钮挪']); return; }
    const p = this.point(e.touches[0]); if (!p) return;
    const dx = p.x - g.startX, dy = p.y - g.startY;
    if (g.direction === 'pending') {
      if (Math.abs(dy) >= 8 && Math.abs(dy) >= Math.abs(dx)) { this.cancelGesture(); this.paint(); return; }
      if (Math.abs(dx) < 8) return; g.direction = 'horizontal'; this.setData({ dragging: true });
    }
    if (p.y < -24 || p.y > 72) { this.touchCancel(); return; }
    const value = this.dragValue(g, p);
    g.value = value; this._preview = reduceShadow(this._state!, { object: g.object, key: 'x', value });
    this.paint(this._preview === this._state && value !== g.from ? ['碰到另一块板或到边上了', '松手不会改变物件'] : undefined);
  },
  dragValue(g: Gesture, p: { x: number; y: number }) {
    const a = shadowAxis(this._state!, g.object, 'x')!, span = a.values[a.values.length - 1] - a.values[0];
    const wanted = g.from + (p.x - g.startX) / (this.data.width - 48) * span;
    return p.x < 0 || p.x > this._rail!.width || wanted < a.values[0] || wanted > a.values[a.values.length - 1] ? NaN : [...a.values].sort((a, b) => {
      const difference = Math.abs(a - wanted) - Math.abs(b - wanted);
      return Math.abs(difference) > 1e-9 ? difference : Math.abs(a - g.from) - Math.abs(b - g.from);
    })[0];
  },
  touchEnd(e: Input) {
    if (!this.valid(e)) return;
    const g = this._gesture;
    if (!g || g.session !== this._session || !this.playable()) return;
    this.tick(); if (!this.valid(e)) return;
    if (!g || !this.playable() || g.session !== this._session || this.data.tools) { this.cancelGesture(); this.paint(); return; }
    const touch = e.changedTouches?.find(t => t.identifier === g.id), p = touch && this.point(touch);
    this.cancelGesture(); this._ignoreTapUntil = Date.now() + 350;
    if (!p || e.touches?.length || p.y < -24 || p.y > 72) { this.paint(['没放下，物件还在原位', '可以重新拖动或用按钮挪']); return; }
    if (g.direction === 'horizontal') this.commit(reduceShadow(this._state!, { object: g.object, key: 'x', value: this.dragValue(g, p) })); else this.paint();
  },
  touchCancel(e?: Input) {
    if ((e && !this.valid(e)) || !this.playable()) return;
    this.cancelGesture(); this._ignoreTapUntil = Date.now() + 350; this.paint(['没放下，物件还在原位', '可以重新拖动或用按钮挪']);
  },
  home(e: Input) {
    if (!this.valid(e)) return;
    const epoch = this._epoch, request = ++this._leaveRequest, settle = this._state !== null && shadowPlayPrepared();
    this._leaving = true; this.setData({ exitError: '' }); this.stopClock(); this.releaseCanvas(); this.invalidate(); if (settle) childBudget(false);
    wx.reLaunch({ url: '/pages/family-home/family-home', fail: () => {
      if (!this._visible || !this._leaving || request !== this._leaveRequest || epoch !== this._epoch || epoch !== familyClearEpoch()) return;
      this._leaving = false; this.invalidate(); this.setData({ exitError: '没退出成功，可以再试退出' }); this.tick(); this.paint(['没退出成功', '可以继续，也可以再退出']); this.initCanvas(); this.startClock();
    } });
  },
});
