import { readStateChecked, readFamilySnapshot, childBudget, familyClearEpoch, paperHidePrepared, preparePaperHide } from '../../../lib/family-runtime.ts';
import { createHide, reduceHide, hideFrame, hitHide, bookRect, foxRect, resolveHideWind, hideSceneTargetAt, hideDropAction, type HideState, type HideObject, type HidePoint, type HideAction, type HideWish, type HideWindEffect } from '../../../../../packages/family/paper-hide.ts';
import { drawHide, type HidePresentation } from './scene.ts';

type Touch = { identifier: number; x?: number; y?: number; clientX?: number; clientY?: number };
type TouchInput = { currentTarget: { dataset: Record<string, unknown> }; touches: Touch[]; changedTouches: Touch[] };
type CanvasRect = { left: number; top: number; width: number; height: number };
type Gesture = { id: number; session: number; object: HideObject | null; action: HideAction | null; start: HidePoint; offset: HidePoint; moved: boolean };
const windLines: Record<HideWindEffect['reason'], string> = { unavailable: '先放回书，再试试风。', curtain: '帘子挡住风了。', tucked: '页边夹住狐狸，吹不动。', pressed: '书压住了狐狸，吹不动。', outside: '狐狸在风吹不到的地方。', sheltered: '书挡住风，狐狸没动。', moved: '风推着狐狸挪了位置。', edge: '狐狸已经靠住了。' };
const wishes: Record<HideWish, string> = { tail: '留条尾巴，让奶奶找。', stay: '书带走，狐狸留桌上。', travel: '狐狸跟着书去奶奶家。' };
Page({
  _epoch: -1, _session: 0, _visible: false, _leaving: false, _leaveRequest: 0,
  _effect: null as HideWindEffect | null,
  _intro: true, _visitWind: null as 'pressed' | 'tucked' | null,
  _game: null as HideState | null, _preview: null as HideState | null,
  _clock: null as ReturnType<typeof setInterval> | null,
  _canvas: null as WechatMiniprogram.Canvas | null, _ctx: null as CanvasRenderingContext2D | null,
  _rect: null as CanvasRect | null, _canvasGen: 0, _drawGen: 0, _raf: null as number | null,
  _gesture: null as Gesture | null, _pendingTouch: null as TouchInput | null,
  data: { view: 'prepare', token: 0, large: false, restSeconds: 0, game: null as HideState | null,
    wishText: '', description: '', feedback: '', selected: 'fox' as HideObject, canTuck: false,
    canvasError: false, motion: true, tools: false, fine: false, sceneHeight: 296,
    stageLine: '这次你来藏。', busy: false, contextAction: 'book', contextLabel: '翻书',
  },
  onLoad() { this._epoch = familyClearEpoch(); },
  alive() { return this._visible && !this._leaving && this._epoch === familyClearEpoch(); },
  valid(e: { currentTarget: { dataset: Record<string, unknown> } }) { return this.alive() && String(e.currentTarget.dataset.token) === String(this._session); },
  stopClock() { if (this._clock !== null) clearInterval(this._clock); this._clock = null; },
  stopDraw() { ++this._drawGen; if (this._raf !== null && this._canvas) this._canvas.cancelAnimationFrame(this._raf); this._raf = null; if (this.data.busy) this.setData({ busy: false }); },
  cancelGesture() { this._gesture = null; this._pendingTouch = null; this._preview = null; },
  releaseCanvas() { this.cancelGesture(); this.stopDraw(); ++this._canvasGen; this._canvas = null; this._ctx = null; this._rect = null; },
  onShow() {
    this.stopClock(); this.releaseCanvas(); this._visible = true; this._leaving = false; ++this._session; ++this._leaveRequest;
    const epoch = familyClearEpoch();
    if (epoch !== this._epoch) { this._game = null; this._effect = null; this._visitWind = null; }
    this._epoch = epoch;
    const sceneHeight = this.sceneHeight();
    const canvasGen = this._canvasGen;
    this.setData({ sceneHeight, token: this._session, view: this._game ? 'play' : 'prepare', game: this._game, canvasError: false }, () => {
      if (this.alive() && canvasGen === this._canvasGen && this.data.view === 'play' && !this.data.canvasError) this.initCanvas();
    });
    this.tick(); this.paint();
    if (this.alive()) this._clock = setInterval(() => this.tick(), 1000);
  },
  sceneHeight() {
    const info = wx.getSystemInfoSync(), height = info.windowHeight || 600;
    const safe = Math.max(0, (info.screenHeight || height) - (info.safeArea?.bottom ?? info.screenHeight ?? height));
    return this.data.tools ? Math.max(130, Math.min(240, Math.round(height * .34))) : Math.max(160, height - 48 - 76 - 64 - safe);
  },
  onReady() { if (this.alive() && this.data.view === 'play' && !this.data.canvasError) this.initCanvas(); },
  onResize() {
    if (!this.alive()) return;
    this.releaseCanvas(); ++this._session; const canvasGen = this._canvasGen;
    const sceneHeight = this.sceneHeight();
    this.setData({ sceneHeight }, () => {
      if (this.alive() && canvasGen === this._canvasGen && this.data.view === 'play' && !this.data.canvasError) this.initCanvas();
    });
    this.paint();
  },
  onHide() {
    const settle = this.alive() && this._game !== null && paperHidePrepared();
    this._visible = false; ++this._session; ++this._leaveRequest; this.stopClock(); this.releaseCanvas();
    if (settle) childBudget(false);
  },
  onUnload() { this.onHide(); this._game = null; this._effect = null; },
  readUnavailable() {
    if (this.data.view !== 'pending') { this.releaseCanvas(); ++this._session; }
    this.setData({ view: 'pending', token: this._session });
  },
  tick(): boolean {
    if (!this.alive()) { this.stopClock(); this.releaseCanvas(); return false; }
    const snapshot = readFamilySnapshot(this._game !== null && paperHidePrepared());
    if (!snapshot.ok) { this.readUnavailable(); return false; }
    this.setData({ large: snapshot.state.large });
    if (this._game && !paperHidePrepared()) { this.releaseCanvas(); this._game = null; this._effect = null; ++this._session; this.setData({ view: 'prepare', game: null, token: this._session }); }
    if (!this._game && paperHidePrepared()) { this._game = createHide(); this._intro = true; this._visitWind = null; return this.tick(); }
    const budget = snapshot.budget;
    const restSeconds = Math.max(0, Math.ceil((budget.restUntil - Date.now()) / 1000));
    if (restSeconds > 0) {
      if (this.data.view !== 'rest') { this.releaseCanvas(); ++this._session; }
      this.setData({ view: 'rest', restSeconds, token: this._session });
    } else if (this.data.view === 'rest' || this.data.view === 'pending' || (this.data.view === 'prepare' && this._game)) {
      ++this._session; this.setData({ view: this._game ? 'play' : 'prepare', restSeconds: 0, token: this._session });
      this.paint(); if (this._game) this.initCanvas();
    }
    return this.data.view !== 'pending';
  },
  retryRead(e: WechatMiniprogram.TouchEvent) { if (!this.valid(e)) return; this.tick(); this.paint(); this.initCanvas(); },
  prepare(e: WechatMiniprogram.TouchEvent) {
    if (!this.valid(e) || this.data.view !== 'prepare' || !this.tick() || this.data.view !== 'prepare') return;
    if (!preparePaperHide(this._epoch)) { this.readUnavailable(); return; }
    if (!this.tick() || (this.data.view as string) === 'rest') return;
    this._game = createHide(); this._intro = true; this._visitWind = null; ++this._session; this.setData({ view: 'play', token: this._session }, () => { if (this.alive() && this.data.view === 'play' && !this.data.canvasError) this.initCanvas(); });
    this.tick(); this.paint();
  },
  paint() {
    const s = this._game;
    if (!s) { this.setData({ token: this._session }); return; }
    const f = hideFrame(s);
    const contextAction = this.data.selected === 'curtain' ? 'curtain' : this.data.selected === 'fox' && f.canTuck ? 'tuck' : 'book';
    const contextLabel = contextAction === 'curtain' ? (s.curtainOpen ? '放帘' : '掀帘') : contextAction === 'tuck' ? '夹入' : s.book.open ? '合书' : '翻书';
    const reason = this._effect?.reason;
    const stageLine = this._intro ? this.data.canvasError ? '先翻书，再试试夹入。' : '拖一拖狐狸，找个藏身处。'
      : reason === 'pressed' ? '书压住了，风吹不动。\n拿书时，它会跟走吗？'
      : reason === 'tucked' ? '页边夹住了，风吹不动。\n拿书时，它会跟走吗？'
      : reason ? windLines[reason]
      : s.visit ? s.visit.travels ? '夹住会跟书一起走。\n只用书压住呢？'
        : this._visitWind === 'pressed' ? '狐狸留在桌上了。\n试试夹进书页？' : '奶奶：狐狸还留在桌上呢。'
      : s.feedback;
    this.setData({ game: s, wishText: wishes[s.wish], description: f.description, feedback: s.feedback, stageLine, contextAction, contextLabel, canTuck: f.canTuck, token: this._session });
  },
  canvasFailed() {
    this.releaseCanvas();
    this.setData({ canvasError: true, tools: true, fine: true, busy: false, sceneHeight: this.sceneHeight() });
    this.paint();
  },
  canvasReadAvailable() {
    if (!this.alive() || this.data.view !== 'play') return false;
    // Binding/measurement only refreshes presentation. Formal actions and
    // timer advances still require a complete snapshot in tick().
    const result = readStateChecked();
    if (!result.ok) { this.readUnavailable(); return false; }
    return result.epoch === this._epoch;
  },
  initCanvas() {
    if (!this.alive() || this.data.view !== 'play') return;
    const gen = ++this._canvasGen, epoch = this._epoch;
    try {
      wx.createSelectorQuery().select('#hideCanvas').fields({ node: true, size: true, rect: true }).exec((result: Array<CanvasRect & { node?: WechatMiniprogram.Canvas }>) => {
        if (!this.alive() || gen !== this._canvasGen || epoch !== this._epoch || this.data.view !== 'play') return;
        if (!this.canvasReadAvailable() || this.data.view !== 'play' || gen !== this._canvasGen) return;
        const r = result?.[0], canvas = r?.node;
        if (!canvas || !r.width || !r.height) { this.canvasFailed(); return; }
        try {
          const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
          if (!ctx) throw Error('No canvas context');
          const dpr = Math.min(3, wx.getSystemInfoSync().pixelRatio || 1);
          canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
          const side = Math.min(r.width, r.height);
          ctx.scale(canvas.width / r.width, canvas.height / r.height);
          ctx.translate((r.width - side) / 2, (r.height - side) / 2); ctx.scale(side / 360, side / 360);
          this.stopDraw(); this._canvas = canvas; this._ctx = ctx; this._rect = r;
          this.setData({ canvasError: false }); this.draw();
        } catch { this.canvasFailed(); }
      });
    } catch { this.canvasFailed(); }
  },
  draw(previous: HideState | null = null, kind: HidePresentation['kind'] = null) {
    this.stopDraw();
    const canvas = this._canvas, ctx = this._ctx, state = this._preview || this._game;
    if (!canvas || !ctx || !state || !this.alive() || this.data.view !== 'play') return;
    const gen = this._drawGen, session = this._session;
    const render = (progress: number) => {
      try { drawHide(ctx, state, this.data.selected, { previous, kind, progress, effect: this._effect, large: this.data.large, intro: this._intro && !this._preview }); return true; }
      catch { this.canvasFailed(); return false; }
    };
    const duration = kind === 'book' ? 320 : kind === 'tuck' ? 360 : 900;
    if (!previous || !kind || kind === 'move' || !this.data.motion || !canvas.requestAnimationFrame || this.data.tools) { render(1); return; }
    this.setData({ busy: true });
    let first: number | null = null;
    const frame = (time: number) => {
      if (!this.alive() || gen !== this._drawGen || session !== this._session || canvas !== this._canvas || this.data.view !== 'play') return;
      if (!this.canvasReadAvailable() || gen !== this._drawGen || session !== this._session) return;
      first ??= time; const progress = Math.min(1, Math.max(0, (time - first) / duration));
      if (!render(progress)) return;
      if (progress < 1) this._raf = canvas.requestAnimationFrame(frame);
      else { this._raf = null; this.setData({ busy: false }); }
    };
    this._raf = canvas.requestAnimationFrame(frame);
  },
  commit(action: HideAction) {
    if (!this.alive() || this.data.view !== 'play' || !this._game || !paperHidePrepared() || this.data.busy) return;
    this.tick(); if (this.data.view !== 'play' || !this.alive()) return;
    this.cancelGesture(); const previous = this._game;
    const visitWind = action.type === 'visit' && (this._effect?.reason === 'pressed' || this._effect?.reason === 'tucked') ? this._effect.reason : null;
    let next: HideState;
    if (action.type === 'wind') {
      const resolved = resolveHideWind(previous); next = resolved.next; this._effect = resolved.effect;
      if (resolved.effect.reason === 'unavailable') { this.paint(); this.draw(); return; }
    } else { next = reduceHide(previous, action); if (next !== previous) this._effect = null; }
    if (next === previous && action.type !== 'wind') { this.draw(); return; }
    if (action.type !== 'wish') this._intro = false;
    this._visitWind = visitWind;
    this._game = next; ++this._session; this.paint();
    this.draw(previous, action.type === 'wish' ? null : action.type);
  },
  select(e: WechatMiniprogram.TouchEvent) {
    if (!this.valid(e) || this.data.view !== 'play' || !this._game || !paperHidePrepared() || this.data.busy) return;
    const object = e.currentTarget.dataset.object;
    if (!['fox', 'book', 'curtain'].includes(object)) return;
    this.tick(); if (this.data.view !== 'play') return;
    this.cancelGesture(); ++this._session; this.setData({ selected: object, fine: false, token: this._session }); this.paint(); this.draw();
  },
  action(e: WechatMiniprogram.TouchEvent) {
    if (!this.valid(e) || this.data.view !== 'play' || !this._game || !paperHidePrepared()) return;
    const type = e.currentTarget.dataset.action;
    if (type === 'motion') {
      this.tick(); if (this.data.view !== 'play') return;
      this.cancelGesture(); ++this._session; this.setData({ motion: !this.data.motion, token: this._session }); this.paint(); this.draw(); return;
    }
    if (this.data.busy) return;
    if (['book', 'curtain', 'tuck', 'visit', 'restore', 'wind'].includes(type)) this.commit({ type } as HideAction);
    else if (type === 'tools' || type === 'fine') {
      this.tick(); if (this.data.view !== 'play') return;
      this.cancelGesture(); ++this._session;
      if (type === 'fine') { this.setData({ fine: !this.data.fine, token: this._session }); this.draw(); }
      else {
        this.releaseCanvas(); const gen = this._canvasGen;
        this.setData({ tools: !this.data.tools, token: this._session });
        this.setData({ sceneHeight: this.sceneHeight() }, () => {
          if (this.alive() && gen === this._canvasGen && this.data.view === 'play' && !this.data.canvasError) this.initCanvas();
        });
        this.paint();
      }
    }
  },
  wish(e: WechatMiniprogram.TouchEvent) {
    if (!this.valid(e) || this.data.view !== 'play' || this.data.busy) return;
    const wish = e.currentTarget.dataset.wish;
    if (['tail', 'stay', 'travel'].includes(wish)) this.commit({ type: 'wish', wish });
  },
  nudge(e: WechatMiniprogram.TouchEvent) {
    if (!this.valid(e) || this.data.view !== 'play' || !this._game || !this.data.fine || this.data.selected === 'curtain' || this.data.busy) return;
    const delta: Record<string, HidePoint> = { left: { x: -12, y: 0 }, right: { x: 12, y: 0 }, up: { x: 0, y: -12 }, down: { x: 0, y: 12 } };
    const d = delta[e.currentTarget.dataset.direction]; if (!d) return;
    const object = this.data.selected, r = object === 'fox' ? foxRect(this._game) : bookRect(this._game);
    this.commit({ type: 'move', object, x: r.x + d.x, y: r.y + d.y });
  },
  point(t: Touch, rect: CanvasRect): HidePoint | null {
    const x = typeof t.x === 'number' ? t.x : typeof t.clientX === 'number' ? t.clientX - rect.left : NaN;
    const y = typeof t.y === 'number' ? t.y : typeof t.clientY === 'number' ? t.clientY - rect.top : NaN;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !rect.width || !rect.height) return null;
    const side = Math.min(rect.width, rect.height), inset = (rect.width - side) / 2, top = (rect.height - side) / 2;
    if (x < inset || x > inset + side || y < top || y > top + side) return null;
    return { x: (x - inset) * 360 / side, y: (y - top) * 360 / side };
  },
  touchStart(e: TouchInput) {
    if (!this.valid(e) || this.data.view !== 'play' || !this._game || !this._canvas || !paperHidePrepared() || this.data.busy) return;
    if (e.touches?.length !== 1) { this.cancelGesture(); this.draw(); return; }
    if (!this.canvasReadAvailable()) return;
    this.cancelGesture();
    const seed = e, session = this._session; this._pendingTouch = seed;
    // The stage is outside every scroll-view and speech has a fixed height.
    // Its generation's post-layout rect is valid until release/resize/tools.
    const begin = (r: unknown) => {
      if (!this.alive() || session !== this._session || this._pendingTouch !== seed || this.data.view !== 'play' || !this._game) return;
      if (!this.canvasReadAvailable() || this.data.view !== 'play' || session !== this._session) return;
      this._pendingTouch = null;
      const rect = r as CanvasRect; if (!rect || !rect.width || !rect.height) return;
      const t = seed.touches[0], p = this.point(t, rect);
      if (!p) return;
      this._rect = rect;
      const target = hideSceneTargetAt(this._game, p, this.data.selected);
      const object = target ? null : hitHide(this._game, p);
      if (object) { ++this._session; this.setData({ selected: object, token: this._session }); }
      const box = object === 'fox' ? foxRect(this._game) : bookRect(this._game);
      this._gesture = { id: t.identifier, session: this._session, object, action: target?.action || null, start: p, offset: { x: p.x - box.x, y: p.y - box.y }, moved: false };
      this.paint(); this.draw();
    };
    // Client-only short taps must also begin before touchEnd; a fresh async
    // query would otherwise cancel them before its callback arrives.
    if (this._rect) begin(this._rect);
    else {
      try { wx.createSelectorQuery().select('#hideCanvas').boundingClientRect(begin).exec(); }
      catch { this.cancelGesture(); }
    }
  },
  touchMove(e: TouchInput) {
    if (!this.valid(e)) return;
    if (this.data.busy) return;
    if (this.alive() && e.touches?.length !== 1) { this.cancelGesture(); this.draw(); return; }
    const g = this._gesture;
    if (!g || !this.alive() || g.session !== this._session || this.data.view !== 'play' || !paperHidePrepared() || !this._game || !this._rect) return;
    if (e.touches?.length !== 1 || e.touches[0].identifier !== g.id) { this.cancelGesture(); this.draw(); return; }
    if (!this.canvasReadAvailable() || g.session !== this._session) return;
    const p = this.point(e.touches[0], this._rect); if (!p) return;
    if (g.action) { g.moved ||= Math.hypot(p.x - g.start.x, p.y - g.start.y) >= 4; return; }
    if (!g.object || g.object === 'curtain') return;
    if (Math.hypot(p.x - g.start.x, p.y - g.start.y) < 4 && !g.moved) return;
    g.moved = true;
    this._preview = reduceHide(this._game, { type: 'move', object: g.object, x: p.x - g.offset.x, y: p.y - g.offset.y }); this.draw();
  },
  touchEnd(e: TouchInput) {
    if (!this.valid(e)) return;
    this._pendingTouch = null;
    const g = this._gesture;
    if (!g || !this.alive() || g.session !== this._session || this.data.view !== 'play' || !this._game || !paperHidePrepared() || !this._rect) { this.cancelGesture(); return; }
    if (!this.canvasReadAvailable() || g.session !== this._session) return;
    const t = e.changedTouches?.find(t => t.identifier === g.id), p = t && this.point(t, this._rect);
    if (!p || e.touches?.length) { this.cancelGesture(); this.draw(); return; }
    g.moved ||= Math.hypot(p.x - g.start.x, p.y - g.start.y) >= 4;
    if (g.action) { if (!g.moved || g.action.type === 'curtain') this.commit(g.action); }
    else if (g.moved && g.object) {
      const action = hideDropAction(this._game, g.object, p, g.offset); if (action) this.commit(action);
    } else if (g.object === 'curtain') this.commit({ type: 'curtain' });
    else if (!g.object && this.data.selected !== 'curtain') this.commit({ type: 'move', object: this.data.selected, x: p.x - (this.data.selected === 'fox' ? 40 : 66), y: p.y - (this.data.selected === 'fox' ? 38 : 58) });
    if (!this.data.busy) { this.cancelGesture(); this.draw(); }
  },
  touchCancel(e?: TouchInput) { if (e && !this.valid(e)) return; this.cancelGesture(); if (!this.data.busy) this.draw(); },
  home(e: WechatMiniprogram.TouchEvent) {
    if (!this.valid(e)) return;
    const epoch = this._epoch, request = ++this._leaveRequest, settle = this._game !== null && paperHidePrepared();
    this._leaving = true; ++this._session; this.stopClock(); this.releaseCanvas();
    if (settle) childBudget(false);
    wx.reLaunch({ url: '/pages/family-home/family-home', fail: () => {
      if (!this._visible || !this._leaving || request !== this._leaveRequest || epoch !== this._epoch || epoch !== familyClearEpoch()) return;
      this._leaving = false; ++this._session; this.tick(); this.paint(); if (this.data.view === 'play' && !this.data.canvasError) this.initCanvas();
      if (this._clock === null) this._clock = setInterval(() => this.tick(), 1000);
    } });
  },
});
