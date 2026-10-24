import { readStateChecked, readFamilySnapshot, childBudget, familyClearEpoch, roadPrepared, prepareRoad } from '../../../lib/family-runtime.ts';
import { createRoad, reduceRoad, roadStock, roadAt, roadPad, roadPads, roadLevel, roadHouse, roadLocked, ROAD_LEVELS, ROAD_TASKS, ROAD_METADATA, type RoadState, type Road, type Pad, type RoadAction } from '../../../../../packages/family/road-delivery.ts';
import { drawRoad } from './scene.ts';
import { loadRoadArt, type RoadArt } from './art.ts';
import { roadFeedback, roadTaskParts, roadRecovery, type RoadNotice } from './presentation.ts';
type Touch = { identifier: number; x?: number; y?: number; clientX?: number; clientY?: number };
type Input = { currentTarget: { dataset: Record<string, unknown> }; touches?: Touch[]; changedTouches?: Touch[] };
type Rect = { left: number; top: number; width: number; height: number };
type Gesture = { id: number; session: number; start: { x: number; y: number }; from: Pad | null; road: Road | null; moved: boolean };
type WindowInfo = Pick<WechatMiniprogram.SystemInfo, 'windowHeight' | 'windowWidth' | 'screenWidth' | 'screenHeight' | 'statusBarHeight' | 'safeArea'> & { screenTop?: number };
const windowKey = (i: WindowInfo) => [i.windowWidth, i.windowHeight, i.screenWidth, i.screenHeight, i.screenTop, i.statusBarHeight, i.safeArea?.bottom].join(':');
const glyph: Record<Road, string> = { NS: '┃', EW: '━', NE: '┗', ES: '┏', SW: '┓', WN: '┛' };
const ports: Record<Road, string> = { NS: '上下', EW: '左右', NE: '上右', ES: '右下', SW: '下左', WN: '左上' };
Page({
  _epoch: -1, _session: 0, _visible: false, _leaving: false, _leaveRequest: 0,
  _game: null as RoadState | null, _notice: '' as RoadNotice, _choiceActive: false, _hasTried: false, _ignoreTapUntil: 0,
  _levels: {} as Record<number, { game: RoadState; tried: boolean }>,
  _clock: null as ReturnType<typeof setInterval> | null, _timer: null as ReturnType<typeof setTimeout> | null,
  _art: null as RoadArt | null, _pendingArt: null as RoadArt | null, _disposeArt: null as (() => void) | null,
  _canvas: null as WechatMiniprogram.Canvas | null, _ctx: null as CanvasRenderingContext2D | null,
  _rect: null as Rect | null, _trayRect: null as Rect | null, _canvasGen: 0, _drawGen: 0, _scrollRequest: 0, _raf: null as number | null,
  _gesture: null as Gesture | null, _ghost: null as { road: Road; x: number; y: number } | null,
  _layoutGen: 0, _layoutWindow: '', _layoutSize: null as { width: number; height: number } | null,
  data: { view: 'prepare', large: false, roomy: false, redesign: false, brandArt: false, headerHeight: 48, taskHeight: 56, feedbackHeight: 56, avatarSize: 48, materialFace: 30, toolIcon: 18, token: 0, restSeconds: 0, restHasGame: false, width: 240, height: 192, safe: 0, fits: true, fixedFits: true, scrollTap: false, scrollViewport: 0, scrollTarget: '', scrollAnchor: 0, materialsHeight: 48, dockHeight: 48, layoutGaps: 8, layoutBudget: 264, tools: false, panel: 'help', canvasError: false,
    pendingLevel: 0, pendingName: '', pendingDecision: '', pendingStarted: false, levelName: '', levelIntro: '', levelStock: { curve: 2, straight: 2 }, completedCount: 0,
    levelCards: [] as Array<{ id: number; name: string; status: string; current: boolean; started: boolean; selected: boolean; decision: string }>,
    motion: true, busy: false, game: null as RoadState | null, selected: null as Pad | null, material: null as Road | null,
    stock: { curve: 2, straight: 1 }, task: ROAD_TASKS[1], taskParts: roadTaskParts(1), feedback: '', feedbackLines: [] as string[], ownerText: '', ownerShortText: '', narrowHeader: false, canRotate: false, canRemove: false, mustRetry: false, feedbackStatus: 'ready', retryLabel: '回站重试', retryDescription: '', rows: [] as Array<{key: string; cells: Array<Record<string, unknown>>}>,
    selection: '', materialGlyph: '', previewStraight: 'NS', previewCurve: 'NE', metadata: ROAD_METADATA },
  onLoad() { this._epoch = familyClearEpoch(); },
  alive() { return this._visible && !this._leaving && this._epoch === familyClearEpoch(); },
  valid(e: Input) { return this.alive() && String(e.currentTarget.dataset.token) === String(this._session); },
  stopClock() { if (this._clock !== null) clearInterval(this._clock); this._clock = null; },
  stopDraw() { ++this._drawGen; if (this._raf !== null && this._canvas) this._canvas.cancelAnimationFrame(this._raf); this._raf = null; if (this.data.busy) this.setData({ busy: false }); },
  stopDrive() { if (this._timer !== null) clearTimeout(this._timer); this._timer = null; this.stopDraw(); },
  cancelGesture() { this._gesture = null; this._ghost = null; },
  releaseCanvas() { this.stopDrive(); this.cancelGesture(); ++this._canvasGen; this._disposeArt?.(); this._disposeArt = null; this._art = null; this._pendingArt = null; this._canvas = null; this._ctx = null; this._rect = null; this._trayRect = null; },
  dimensions() {
    const api = wx as typeof wx & { getWindowInfo?: () => WindowInfo };
    const i: WindowInfo = api.getWindowInfo ? api.getWindowInfo() : wx.getSystemInfoSync(), h = i.windowHeight || 504;
    if (this._layoutSize && this._layoutWindow !== windowKey(i)) this.clearLayout();
    // screenTop and safeArea.bottom are screen coordinates. Legacy fallback is
    // for this page's standard native 44px navigation bar, never a custom bar.
    const top = i.screenTop ?? (i.statusBarHeight ?? 0) + 44;
    const bottom = i.screenHeight ?? h;
    const safe = Math.max(0, Math.min(34, Math.min(bottom, top + h) - (i.safeArea?.bottom ?? bottom)));
    const windowWidth = this._layoutSize?.width ?? (i.windowWidth || 320);
    const available = (this._layoutSize?.height ?? h) - safe, u = Math.max(0, Math.min(1, (available - 504) / 200));
    const rows = roadLevel(this._game || 1).height, budget = 264 + 40 * u;
    // Only the approved roomy layout changes. Short/narrow windows retain
    // their established fixed/scrolling contract and minimum 48px cells.
    if (windowWidth >= 360 && available >= 603) {
      const grow = Math.max(0, Math.min(1, (available - 603) / 201)), five = rows === 5;
      const headerHeight = 64 + 16 * grow, taskHeight = (five ? 56 : 64) + 16 * grow, feedbackHeight = 56 + 8 * grow;
      const materialsHeight = (five ? 64 : 80) + 48 * grow, dockHeight = (five ? 52 : 56) + 32 * grow, layoutGaps = (five ? 16 : 20) + 8 * grow;
      const layoutBudget = headerHeight + taskHeight + feedbackHeight + materialsHeight + dockHeight + layoutGaps;
      const side = Math.min((windowWidth - 16) / 5, (available - layoutBudget) / rows);
      if (side >= 48) return { redesign: true, brandArt: windowWidth - 16 - (this.data.large ? 120 : 104) - 8 >= 178, headerHeight, taskHeight, feedbackHeight, materialsHeight, dockHeight, layoutGaps, layoutBudget,
        avatarSize: 48 + 16 * grow, materialFace: Math.min(materialsHeight - 18, 58 + 28 * grow), toolIcon: Math.min(28, 18 + (dockHeight - 52) * 10 / 36),
        width: side * 5, height: side * rows, safe, roomy: true, narrowHeader: false, fixedFits: true, scrollTap: false, fits: true, scrollViewport: 0 };
    }
    const cell = Math.max(0, Math.min((windowWidth - 16) / 5, (available - budget) / rows));
    const fixedFits = cell >= 48, scrollTap = !fixedFits && windowWidth >= 240;
    const side = scrollTap ? 48 : cell;
    return { redesign: false, brandArt: false, headerHeight: 48, taskHeight: 56, feedbackHeight: 56, avatarSize: 48, materialFace: 30, toolIcon: 18,
      width: side * 5, height: side * rows, safe, roomy: !scrollTap && u > 0, narrowHeader: windowWidth <= 300,
      fixedFits, scrollTap, fits: fixedFits || scrollTap, scrollViewport: Math.max(1, available - 152),
      materialsHeight: scrollTap ? 48 : 48 + 16 * u, dockHeight: scrollTap ? 48 : 48 + 8 * u,
      layoutGaps: scrollTap ? 8 : 8 + 16 * u, layoutBudget: scrollTap ? 152 : budget };

  },
  clearLayout() { ++this._layoutGen; this._layoutSize = null; this._layoutWindow = ''; },
  measureLayout() {
    this.clearLayout();
    if (!this.alive() || this.data.view === 'pending') return;
    const gen = this._layoutGen, epoch = this._epoch, view = this.data.view;
    if (this._game) this._game = reduceRoad(this._game, { type: 'pause' });
    this.releaseCanvas(); ++this._session; this.paint();
    const current = () => this.alive() && gen === this._layoutGen && epoch === this._epoch && view === this.data.view;
    const readable = () => {
      if (!current()) return false;
      const checked = readStateChecked();
      if (!checked.ok) { this.readUnavailable(); return false; }
      return checked.epoch === epoch;
    };
    let settled = false, measuredWindow = '';
    const finish = (rect?: { width: number; height: number } | null) => {
      if (settled || !readable()) return; settled = true;
      const api = wx as typeof wx & { getWindowInfo?: () => WindowInfo };
      const i = api.getWindowInfo ? api.getWindowInfo() : wx.getSystemInfoSync();
      if (measuredWindow === windowKey(i) && rect && Number.isFinite(rect.width) && Number.isFinite(rect.height) && rect.width > 0 && rect.height > 0
        && rect.width <= (i.screenWidth || i.windowWidth || 320) && rect.height <= (i.screenHeight || i.windowHeight || 504)) {
        this._layoutSize = { width: rect.width, height: rect.height };
        this._layoutWindow = windowKey(i);
      }
      this.setData({ ...this.dimensions(), token: this._session }, () => {
        if (!readable()) return;
        this.initCanvas(); this.focusRoad('start');
      });
    };
    // The fixed 100vh border-box is independent of map/material dimensions.
    // Missing/invalid measurement falls back once; it never adds a guessed bar height.
    this.setData({ token: this._session }, () => {
      if (!readable()) return;
      try {
        const api = wx as typeof wx & { getWindowInfo?: () => WindowInfo };
        measuredWindow = windowKey(api.getWindowInfo ? api.getWindowInfo() : wx.getSystemInfoSync());
        wx.createSelectorQuery().select('.rd').boundingClientRect().exec((result: Array<Rect | null>) => finish(result?.[0]));
      }
      catch { finish(); }
    });
  },
  focusRoad(where: 'start' | 'result') {
    if (!this.alive() || !this.data.scrollTap || this.data.tools || this.data.view !== 'play') return;
    const request = ++this._scrollRequest, session = this._session, epoch = this._epoch;
    this.setData({ scrollTarget: '', scrollAnchor: request }, () => {
      if (!this.alive() || request !== this._scrollRequest || session !== this._session || epoch !== this._epoch || !this.data.scrollTap || this.data.tools || this.data.view !== 'play') return;
      const checked = readStateChecked();
      if (!checked.ok) { this.readUnavailable(); return; }
      if (checked.epoch === epoch) this.setData({ scrollTarget: (where === 'start' ? 'rd-task-start-' : 'rd-map-result-') + request });
    });
  },
  onShow() {
    this.clearLayout();
    this.stopClock(); this.releaseCanvas(); this._visible = true; this._leaving = false; this._notice = ''; this._choiceActive = false; ++this._session; ++this._leaveRequest;
    if (this._epoch !== familyClearEpoch()) { this._game = null; this._levels = {}; }
    this._epoch = familyClearEpoch();
    this.setData({ ...this.dimensions(), view: this._game ? 'play' : 'prepare', tools: false, panel: 'help', pendingLevel: 0, canvasError: false, selected: null, material: null, token: this._session });
    this.tick(); this.paint(); this.measureLayout(); this.focusRoad('start');
    if (this.alive()) this._clock = setInterval(() => this.tick(), 1000);
  },
  onReady() { this.measureLayout(); },
  onResize() {
    if (!this.alive()) return;
    this.clearLayout();
    if (this._game) this._game = reduceRoad(this._game, { type: 'pause' });
    this.releaseCanvas(); ++this._session; this.setData({ ...this.dimensions(), token: this._session }); this.paint(); this.measureLayout(); this.focusRoad('start');
  },
  onHide() {
    this.clearLayout();
    const settle = this.alive() && this._game !== null && roadPrepared();
    if (this._game) this._game = reduceRoad(this._game, { type: 'pause' });
    this._visible = false; ++this._session; ++this._leaveRequest; this.stopClock(); this.releaseCanvas();
    if (settle) childBudget(false);
  },
  onUnload() { this.onHide(); this._game = null; this._levels = {}; },
  readUnavailable() {
    if (this.data.view !== 'pending') { if (this._game) this._game = reduceRoad(this._game, { type: 'pause' }); this.releaseCanvas(); this._choiceActive = false; this.setData({ selected: null, material: null, pendingLevel: 0 }); ++this._session; }
    this.setData({ view: 'pending', token: this._session });
  },
  tick(): boolean {
    if (!this.alive()) { this.stopClock(); this.releaseCanvas(); return false; }
    const snapshot = readFamilySnapshot(this._game !== null && roadPrepared());
    if (!snapshot.ok) { this.readUnavailable(); return false; }
    this.setData({ large: snapshot.state.large });
    if (this._game && !roadPrepared()) { this.releaseCanvas(); this._game = null; this._levels = {}; ++this._session; this.setData({ view: 'prepare', game: null, token: this._session }); }
    if (!this._game && roadPrepared()) { this._hasTried = false; this._game = createRoad(); return this.tick(); }
    const budget = snapshot.budget;
    const restSeconds = Math.max(0, Math.ceil((budget.restUntil - Date.now()) / 1000));
    if (restSeconds > 0) {
      if (this.data.view !== 'rest') {
        if (this._game) this._game = reduceRoad(this._game, { type: 'pause' });
        this.releaseCanvas(); this._choiceActive = false; this._notice = ''; this.setData({ selected: null, material: null }); ++this._session;
      }
      this.setData({ view: 'rest', restSeconds, restHasGame: this._game !== null, token: this._session });
    } else if (this.data.view === 'rest' || this.data.view === 'pending' || (this.data.view === 'prepare' && this._game)) {
      ++this._session; this.setData({ view: this._game ? 'play' : 'prepare', restSeconds: 0, token: this._session }); this.paint(); this.measureLayout();
    }
    return this.data.view !== 'pending';
  },
  retryRead(e: WechatMiniprogram.TouchEvent) { if (!this.valid(e)) return; this.tick(); this.paint(); this.initCanvas(); },
  prepare(e: Input) {
    if (!this.valid(e) || this.data.view !== 'prepare') return;
    if (!this.tick() || this.data.view !== 'prepare') return;
    if (!prepareRoad(this._epoch)) { this.readUnavailable(); return; }
    this._hasTried = false; this._choiceActive = false; this._notice = ''; this._levels = {}; this._game = createRoad(); ++this._session; this.setData({ ...this.dimensions(), view: 'play', token: this._session }); this.tick(); this.paint(); this.measureLayout(); this.focusRoad('start');
  },
  paint() {
    const s = this._game; if (!s) { this.setData({ token: this._session }); return; }
    const l = roadLevel(s), pads = roadPads(s);
    const rows = Array.from({ length: l.height }, (_, y) => ({ key: String(y), cells: Array.from({ length: 5 }, (_, x) => {
      const pad = roadPad(x, y, s), road = roadAt(s, x, y), who = roadHouse(s, x, y), house = who === 'rabbit' ? '小兔' : who === 'grandma' ? '奶奶' : '';
      const car = s.car.x === x && s.car.y === y;
      const portrait = l.portraits.rabbit[0] === x && l.portraits.rabbit[1] === y ? '小兔'
        : l.portraits.grandma[0] === x && l.portraits.grandma[1] === y ? '奶奶' : '';
      const station = l.station.position[0] === x && l.station.position[1] === y;
      const sign = l.stationSign[0] === x && l.stationSign[1] === y;
      return { key: `${x},${y}`, pad: pad?.id || '', road: road || '', car, portrait: portrait === '小兔' ? 'rabbit' : portrait === '奶奶' ? 'grandma' : '', place: house ? '门口' : portrait || (sign ? '车站' : ''),
        selected: pad?.id === this.data.selected, label: pad ? `${pad.name}纸槽，${road ? ports[road] + '相连' : '空'}${car ? '，小车占用' : ''}`
          : `${house ? house + '门口，' : portrait ? portrait + '，' : station || sign ? '车站，' : ''}${road ? ports[road] + '固定路' : '草地'}${car ? '，小车在这里' : ''}` };
    }) }));
    const pad = pads.find(p => p.id === this.data.selected), material = this.data.material;
    const selectedRoad = pad && s.tiles[pad.id], preview = material || selectedRoad;
    const feedbackLines = roadFeedback(s, this._hasTried, { active: this._choiceActive, material, selected: this.data.selected }, this._notice);
    const editable = !s.running && s.status !== 'complete';
    const source = s.mission === 1 ? '小兔' : '奶奶';
    const levelCards = ROAD_LEVELS.map(def => {
      const current = def.id === s.level, state = current ? s : this._levels[def.id]?.game;
      return { id: def.id, name: def.name, decision: def.decision, current, selected: this.data.pendingLevel === def.id, started: Boolean(state),
        status: !state ? '未开始' : state.mission === 2 && state.status === 'complete' ? '两份完成' : state.mission === 2 || state.status === 'complete' ? '待归还' : '进行中' };
    });
    const pending = levelCards.find(c => c.id === this.data.pendingLevel);
    this.setData({ game: s, levelName: l.name, levelIntro: l.decision, levelStock: l.stock, levelCards, completedCount: levelCards.filter(c => c.status === '两份完成').length,
      pendingName: pending?.name || '', pendingDecision: pending?.decision || '', pendingStarted: Boolean(pending?.started),
      mustRetry: s.status === 'gap' && roadRecovery(s) === 'station', feedbackStatus: s.status === 'gap' && roadRecovery(s) === 'connected' ? 'ready' : s.status, stock: roadStock(s), task: ROAD_TASKS[s.mission], taskParts: roadTaskParts(s.mission), feedbackLines, feedback: feedbackLines.join(' '),
      canRotate: editable && Boolean(material || (selectedRoad && pad && !roadLocked(s, pad.id))),
      canRemove: editable && Boolean(selectedRoad && pad && !roadLocked(s, pad.id)),
      retryLabel: s.owner === 'car' ? '还伞重试' : '回站重试',
      retryDescription: s.owner === 'car' ? `车回站，伞还给${source}，道路保留` : '车回站重试，道路和材料保留',
      ownerText: s.owner === 'car' ? '伞在车斗里' : `伞在${s.owner === 'rabbit' ? '小兔' : '奶奶'}手里`,
      ownerShortText: s.owner === 'car' ? '车载伞' : `${s.owner === 'rabbit' ? '小兔' : '奶奶'}持伞`, rows,
      selection: material ? `${material === 'NS' || material === 'EW' ? '直路' : '弯路'}：${ports[material]}相连` : pad ? `${pad.name}：${selectedRoad ? ports[selectedRoad] + '相连' : '空纸槽'}` : '点材料，再点空纸槽',
      materialGlyph: material ? glyph[material] : '', previewStraight: preview === 'NS' || preview === 'EW' ? preview : 'NS',
      previewCurve: preview && preview !== 'NS' && preview !== 'EW' ? preview : 'NE', token: this._session });
  },
  canvasFailed() {
    if (this._game) this._game = reduceRoad(this._game, { type: 'pause' });
    this.releaseCanvas(); ++this._session; this.setData({ canvasError: true, token: this._session }); this.paint();
  },
  canvasReadAvailable() {
    if (!this.alive() || this.data.view !== 'play' || this.data.scrollTap) return false;
    // Binding/measurement only refreshes presentation. Formal actions and
    // timer advances still require a complete snapshot in tick().
    const result = readStateChecked();
    if (!result.ok) { this.readUnavailable(); return false; }
    return result.epoch === this._epoch;
  },
  initCanvas() {
    if (!this.alive() || this.data.view !== 'play' || this.data.tools || this.data.canvasError || !this.data.fits || this.data.scrollTap) return;
    const gen = ++this._canvasGen, epoch = this._epoch;
    this.cancelGesture(); this._rect = null; this._trayRect = null;
    // Wait for preceding template/layout changes before reading either rect.
    this.setData({ width: this.data.width, height: this.data.height }, () => {
    if (!this.alive() || gen !== this._canvasGen || epoch !== this._epoch || this.data.view !== 'play' || this.data.tools || this.data.canvasError || this.data.scrollTap) return;
    if (!this.canvasReadAvailable() || gen !== this._canvasGen) return;
    try {
      wx.createSelectorQuery().select('#roadCanvas').fields({ node: true, size: true, rect: true }).select('#roadMaterials').boundingClientRect().exec((result: Array<Rect & { node?: WechatMiniprogram.Canvas }>) => {
        if (!this.alive() || gen !== this._canvasGen || epoch !== this._epoch || this.data.view !== 'play' || this.data.tools || this.data.canvasError) return;
        if (!this.canvasReadAvailable() || this.data.view !== 'play' || gen !== this._canvasGen) return;
        const r = result?.[0], canvas = r?.node;
        if (!canvas || !r.width || !r.height) { this.canvasFailed(); return; }
        try {
          const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
          if (!ctx) throw Error('No canvas context');
          const dpr = Math.min(3, wx.getSystemInfoSync().pixelRatio || 1);
          canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
          ctx.scale(canvas.width / 500, canvas.height / (roadLevel(this._game || 1).height * 100));
          this.stopDraw(); this._disposeArt?.(); this._art = null; this._pendingArt = null; this._canvas = canvas; this._ctx = ctx; this._rect = r; this._trayRect = result[1] || null; this.draw();
          const current = () => this.alive() && gen === this._canvasGen && epoch === this._epoch && canvas === this._canvas && this.data.view === 'play' && !this.data.tools && !this.data.scrollTap && !this.data.canvasError;
          this._disposeArt = loadRoadArt(canvas, current, art => {
            if (!current()) return;
            this._pendingArt = art;
            if (!this.data.busy && !this._game?.running) this.draw();
          });
        } catch { this.canvasFailed(); }
      });
    } catch { this.canvasFailed(); }
    });
  },
  draw(previous: RoadState | null = null, done?: () => void) {
    this.stopDraw();
    const s = this._game, canvas = this._canvas, ctx = this._ctx;
    if (!s || !this.alive() || this.data.view !== 'play') return;
    if (!canvas || !ctx || this.data.canvasError || this.data.tools || this.data.scrollTap) { done?.(); return; }
    if (this._pendingArt && !s.running) { this._art = this._pendingArt; this._pendingArt = null; }
    // Pin the entire art/geometry set for this animation, including both owners.
    const art = this._art, gen = this._drawGen, session = this._session;
    const render = (progress: number) => {
      try { drawRoad(ctx, s, { art, previous, progress, selected: this.data.selected, ghost: this._ghost, large: this.data.large, width: this.data.width, suppressGapMarker: s.status === 'gap' && roadRecovery(s) === 'connected' }); return true; }
      catch { this.canvasFailed(); return false; }
    };
    if (!previous || !this.data.motion || !canvas.requestAnimationFrame) { if (render(1)) done?.(); return; }
    this.setData({ busy: true }); let first: number | null = null;
    const duration = previous.owner !== s.owner ? 520 : 280;
    const frame = (time: number) => {
      if (!this.alive() || gen !== this._drawGen || session !== this._session || canvas !== this._canvas || this.data.view !== 'play') return;
      if (!this.canvasReadAvailable() || gen !== this._drawGen || session !== this._session) return;
      first ??= time; const progress = Math.min(1, Math.max(0, (time - first) / duration));
      if (!render(progress)) return;
      if (progress < 1) this._raf = canvas.requestAnimationFrame(frame);
      else { this._raf = null; this.setData({ busy: false }); done?.();
        if (this._pendingArt && !this._game?.running && this.alive() && canvas === this._canvas && gen === this._drawGen) this.draw();
      }
    };
    this._raf = canvas.requestAnimationFrame(frame);
  },
  schedule() {
    if (!this.alive() || !this._game?.running || this.data.view !== 'play') return;
    const session = this._session;
    this._timer = setTimeout(() => { this._timer = null; if (this.alive() && session === this._session) this.advance(); }, this.data.motion ? 100 : 180);
  },
  advance() {
    if (!this.alive() || !this._game?.running || !roadPrepared() || this.data.view !== 'play') return;
    this.tick(); if (!this.alive() || this.data.view !== 'play' || !this._game?.running) return;
    const previous = this._game; this._game = reduceRoad(previous, { type: 'step' }); this._choiceActive = false; this._notice = ''; ++this._session; this.paint(); this.draw(previous, () => this.schedule());
    if (!this._game.running) this.focusRoad('result');
  },
  commit(action: RoadAction) {
    if (!this.alive() || !this._game || !roadPrepared() || this.data.view !== 'play') return;
    this.tick(); if (this.data.view !== 'play') return;
    const previous = this._game, next = reduceRoad(previous, action);
    this.cancelGesture(); this._notice = ''; this._choiceActive = false;
    if (next === previous) {
      const locked = action.type === 'move' ? roadLocked(previous, action.from) || roadLocked(previous, action.to)
        : (action.type === 'place' || action.type === 'remove' || action.type === 'rotate') && roadLocked(previous, action.pad);
      this._notice = locked ? 'locked' : 'invalid';
      if (locked) this.setData({ selected: null, material: null });
      this.paint(); this.draw(); this.focusRoad('result'); return;
    }
    if (action.type === 'place' || action.type === 'move' || action.type === 'rotate') {
      this._choiceActive = true; this.setData({ selected: action.type === 'move' ? action.to : action.pad, material: null });
    } else {
      this.setData({ selected: null, material: null });
      if (action.type === 'run' && next.running) this._hasTried = true;
    }
    this.stopDrive(); this._game = next; ++this._session; this.paint(); this.draw();
    this.focusRoad(action.type === 'next' ? 'start' : 'result');
    if (next.running) this.schedule();
  },
  material(e: Input) {
    if (!this.valid(e) || Date.now() < this._ignoreTapUntil || this.data.view !== 'play' || this._game?.running || this.data.busy || this._game?.status === 'complete') return;
    const kind = e.currentTarget.dataset.kind;
    if (kind !== 'curve' && kind !== 'straight') return;
    if (!this._game || roadStock(this._game)[kind] <= 0) return;
    this.tick(); if (this.data.view !== 'play') return;
    const road = (kind === 'curve' ? this.data.previewCurve : this.data.previewStraight) as Road;
    this.cancelGesture(); ++this._session; this.setData({ material: road, selected: null, token: this._session });
    this._notice = ''; this._choiceActive = true; this.paint(); this.draw(); this.focusRoad('result');
  },
  choose(pad: Pad) {
    const s = this._game; if (!s || s.running || s.status === 'complete' || this.data.busy || !roadPads(s).some(p => p.id === pad)) return;
    if (roadLocked(s, pad)) { this._notice = 'locked'; this._choiceActive = false; this.setData({ selected: null, material: null }); this.paint(); this.draw(); this.focusRoad('result'); return; }
    if (this.data.material && !s.tiles[pad]) {
      this.commit({ type: 'place', pad, road: this.data.material });
    } else if (this.data.selected && this.data.selected !== pad && s.tiles[this.data.selected] && !s.tiles[pad]) {
      this.commit({ type: 'move', from: this.data.selected, to: pad });
    } else { ++this._session; this.setData({ selected: pad, material: null, token: this._session }); this._notice = ''; this._choiceActive = true; this.focusRoad('result'); }
    this.paint(); this.draw();
  },
  cell(e: Input) { if (this.valid(e) && this.data.view === 'play') { this.tick(); if (this.data.view === 'play') this.choose(e.currentTarget.dataset.pad as Pad); } },
  pickLevel(e: Input) {
    if (!this.valid(e)) return;
    this.tick();
    const id = Number(e.currentTarget.dataset.level);
    if (this.data.view !== 'play' || !this.data.tools || this.data.panel !== 'levels' || !ROAD_LEVELS.some(l => l.id === id)) return;
    ++this._session; this.setData({ pendingLevel: id, token: this._session }); this.paint();
  },
  confirmLevel(e: Input) {
    if (!this.valid(e)) return;
    this.tick();
    if (this.data.view !== 'play' || !this.data.tools || this.data.panel !== 'levels') return;
    this.changeLevel(this.data.pendingLevel);
  },
  changeLevel(id: number, reset = false) {
    if (!this.tick() || this.data.view !== 'play') return;
    if (!this.alive() || !this._game || !roadPrepared() || this.data.view !== 'play' || !ROAD_LEVELS.some(l => l.id === id)) return;
    this.releaseCanvas();
    const current = reduceRoad(this._game, { type: 'pause' });
    this._levels[current.level] = { game: current, tried: this._hasTried };
    const saved = reset ? undefined : this._levels[id];
    this._game = saved ? reduceRoad(saved.game, { type: 'pause' }) : createRoad(id);
    this._hasTried = saved?.tried || false; this._choiceActive = false; this._notice = ''; this._ignoreTapUntil = 0;
    ++this._session;
    this.setData({ ...this.dimensions(), tools: false, panel: 'help', pendingLevel: 0, canvasError: false, selected: null, material: null, token: this._session });
    this.paint(); this.initCanvas(); this.focusRoad('start');
  },
  action(e: Input) {
    if (!this.valid(e)) return;
    this.tick(); if (this.data.view !== 'play' || !this._game) return;
    const action = e.currentTarget.dataset.action;
    if (action === 'tools') {
      this._game = reduceRoad(this._game, { type: 'pause' });
      this.releaseCanvas(); this._notice = ''; this._choiceActive = false; ++this._session; this.setData({ tools: !this.data.tools, panel: 'help', pendingLevel: 0, token: this._session }); this.paint(); if (!this.data.tools) { this.initCanvas(); this.focusRoad('result'); } return;
    }
    if (action === 'levels') {
      this._game = reduceRoad(this._game, { type: 'pause' }); this.releaseCanvas();
      this._notice = ''; this._choiceActive = false; ++this._session;
      this.setData({ tools: true, panel: 'levels', pendingLevel: this._game.level, token: this._session }); this.paint(); return;
    }
    if (action === 'help' && this.data.tools) { ++this._session; this.setData({ panel: 'help', pendingLevel: 0, token: this._session }); this.paint(); return; }
    if (action === 'reset-level' && this.data.tools && this.data.panel === 'help') { this.changeLevel(this._game.level, true); return; }
    if (action === 'next-level' && this._game.status === 'complete' && this._game.mission === 2 && !this.data.busy && this._game.level < 6) { this.changeLevel(this._game.level + 1); return; }
    if (action === 'motion') { this.cancelGesture(); this.stopDrive(); ++this._session; this.setData({ motion: !this.data.motion, token: this._session }); this.draw(); if (this._game.running) this.schedule(); return; }
    if (action === 'run' && this._game.running) { this.commit({ type: 'pause' }); return; }
    if (this.data.busy || (action === 'rotate' && !this.data.canRotate) || (action === 'remove' && !this.data.canRemove)) return;
    if (action === 'run' && this.data.mustRetry) return;
    if (action === 'run' || action === 'restart' || action === 'next') this.commit({ type: action });
    else if (action === 'rotate' && this.data.material) {
      const cycle: Record<Road, Road> = { NS: 'EW', EW: 'NS', NE: 'ES', ES: 'SW', SW: 'WN', WN: 'NE' };
      ++this._session; this._notice = ''; this._choiceActive = true; this.setData({ material: cycle[this.data.material], token: this._session }); this.paint(); this.draw(); this.focusRoad('result');
    } else if ((action === 'rotate' || action === 'remove') && this.data.selected) this.commit({ type: action, pad: this.data.selected });
  },
  point(t: Touch) {
    const r = this._rect; if (!r) return null;
    const x = typeof t.clientX === 'number' ? t.clientX - r.left : t.x;
    const y = typeof t.clientY === 'number' ? t.clientY - r.top : t.y;
    return typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y) ? { x: x * 500 / r.width, y: y * roadLevel(this._game || 1).height * 100 / r.height } : null;
  },
  touchStart(e: Input) {
    if (this.data.scrollTap) return;
    if (!this.valid(e) || this.data.view !== 'play' || !this._game || !roadPrepared() || this._game.running || this.data.busy || this._game.status === 'complete') return;
    this.cancelGesture(); if (e.touches?.length !== 1) { this.draw(); return; }
    if (!this.canvasReadAvailable()) return;
    const t = e.touches[0], p = this.point(t); if (!p) return;
    const kind = e.currentTarget.dataset.kind;
    let from: Pad | null = null, road: Road | null = null;
    if (kind === 'curve' || kind === 'straight') {
      if (roadStock(this._game)[kind] <= 0) return;
      road = (kind === 'curve' ? this.data.previewCurve : this.data.previewStraight) as Road; this.setData({ material: road, selected: null });
    } else {
      const pad = roadPad(Math.floor(p.x / 100), Math.floor(p.y / 100), this._game);
      if (pad && this._game.tiles[pad.id] && !roadLocked(this._game, pad.id)) { from = pad.id; road = this._game.tiles[pad.id] || null; }
    }
    this._gesture = { id: t.identifier, session: this._session, start: p, from, road, moved: false };
  },
  touchMove(e: Input) {
    if (this.data.scrollTap) return;
    if (!this.valid(e)) return;
    const g = this._gesture;
    if (!g || !this.alive() || g.session !== this._session || this.data.view !== 'play') return;
    if (e.touches?.length !== 1 || e.touches[0].identifier !== g.id) { this.cancelGesture(); this.draw(); return; }
    if (!this.canvasReadAvailable() || g.session !== this._session) return;
    const p = this.point(e.touches[0]); if (!p) return;
    g.moved ||= Math.hypot(p.x - g.start.x, p.y - g.start.y) >= 8;
    if (g.moved && g.road) { this._ghost = { road: g.road, ...p }; this.draw(); }
  },
  touchEnd(e: Input) {
    if (this.data.scrollTap) return;
    if (!this.valid(e)) return;
    const g = this._gesture;
    if (!g || !this.alive() || g.session !== this._session || this.data.view !== 'play' || !this._game || !roadPrepared()) { this.cancelGesture(); return; }
    if (!this.canvasReadAvailable() || g.session !== this._session) return;
    const t = e.changedTouches?.find(t => t.identifier === g.id), p = t && this.point(t);
    this.cancelGesture(); if (!p || e.touches?.length) { this.draw(); return; }
    g.moved ||= Math.hypot(p.x - g.start.x, p.y - g.start.y) >= 8;
    const pad = p.x >= 0 && p.x < 500 && p.y >= 0 && p.y < roadLevel(this._game).height * 100 ? roadPad(Math.floor(p.x / 100), Math.floor(p.y / 100), this._game) : null;
    if (!g.moved) { if (pad) this.choose(pad.id); this.paint(); this.draw(); return; }
    this._ignoreTapUntil = Date.now() + 250;
    if (g.from && this._trayRect && t && typeof t.clientX === 'number' && typeof t.clientY === 'number' && t.clientX >= this._trayRect.left && t.clientX <= this._trayRect.left + this._trayRect.width && t.clientY >= this._trayRect.top && t.clientY <= this._trayRect.top + this._trayRect.height) this.commit({ type: 'remove', pad: g.from });
    else if (pad && g.road) {
      this.commit(g.from ? { type: 'move', from: g.from, to: pad.id } : { type: 'place', pad: pad.id, road: g.road });
    } else this._notice = 'cancelled';
    this.paint(); this.draw();
  },
  touchCancel(e?: Input) { if (e && !this.valid(e)) return; this.cancelGesture(); this.draw(); },
  home(e: Input) {
    if (!this.valid(e)) return;
    const epoch = this._epoch, request = ++this._leaveRequest, settle = this._game !== null && roadPrepared();
    if (this._game) this._game = reduceRoad(this._game, { type: 'pause' });
    this._leaving = true; ++this._session; this.stopClock(); this.releaseCanvas(); if (settle) childBudget(false);
    wx.reLaunch({ url: '/pages/family-home/family-home', fail: () => {
      if (!this._visible || !this._leaving || request !== this._leaveRequest || epoch !== this._epoch || epoch !== familyClearEpoch()) return;
      this._leaving = false; ++this._session; this.tick(); this.paint(); this.initCanvas(); if (this._clock === null) this._clock = setInterval(() => this.tick(), 1000);
    } });
  },
});
