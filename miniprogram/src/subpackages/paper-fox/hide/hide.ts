import { readState, childBudget, familyClearEpoch, paperHidePrepared, preparePaperHide } from '../../../lib/family-runtime.ts';
import { createHide, reduceHide, hideFrame, hitHide, bookRect, foxRect, type HideState, type HideObject, type HidePoint, type HideAction, type HideWish } from '../../../../../packages/family/paper-hide.ts';
import { drawHide } from './scene.ts';

type Touch = { identifier: number; x?: number; y?: number; clientX?: number; clientY?: number };
type TouchInput = { currentTarget: { dataset: Record<string, unknown> }; touches: Touch[]; changedTouches: Touch[] };
type CanvasRect = { left: number; top: number; width: number; height: number };
type Gesture = { id: number; session: number; object: HideObject | null; start: HidePoint; offset: HidePoint; moved: boolean };
const wishes: Record<HideWish, string> = { tail: '留条尾巴，让奶奶找。', stay: '书带走，狐狸留桌上。', travel: '狐狸跟着书去奶奶家。' };
Page({
  _epoch: -1, _session: 0, _visible: false, _leaving: false, _leaveRequest: 0,
  _game: null as HideState | null, _preview: null as HideState | null,
  _clock: null as ReturnType<typeof setInterval> | null,
  _canvas: null as WechatMiniprogram.Canvas | null, _ctx: null as CanvasRenderingContext2D | null,
  _rect: null as CanvasRect | null, _canvasGen: 0, _drawGen: 0, _raf: null as number | null,
  _gesture: null as Gesture | null, _pendingTouch: null as TouchInput | null,
  data: { view: 'prepare', token: 0, large: false, restSeconds: 0, game: null as HideState | null,
    wishText: '', description: '', feedback: '', selected: 'fox' as HideObject, canTuck: false,
    canvasError: false, motion: true, tools: false, fine: false, sceneHeight: 296,
    resultId: 0, resultAnchor: '',
  },
  onLoad() { this._epoch = familyClearEpoch(); },
  alive() { return this._visible && !this._leaving && this._epoch === familyClearEpoch(); },
  valid(e: { currentTarget: { dataset: Record<string, unknown> } }) { return this.alive() && String(e.currentTarget.dataset.token) === String(this._session); },
  stopClock() { if (this._clock !== null) clearInterval(this._clock); this._clock = null; },
  stopDraw() { ++this._drawGen; if (this._raf !== null && this._canvas) this._canvas.cancelAnimationFrame(this._raf); this._raf = null; },
  cancelGesture() { this._gesture = null; this._pendingTouch = null; this._preview = null; this.stopDraw(); },
  releaseCanvas() { this.cancelGesture(); ++this._canvasGen; this._canvas = null; this._ctx = null; this._rect = null; },
  onShow() {
    this.stopClock(); this.releaseCanvas(); this._visible = true; this._leaving = false; ++this._session; ++this._leaveRequest;
    const epoch = familyClearEpoch();
    if (epoch !== this._epoch) this._game = null;
    this._epoch = epoch;
    if (!paperHidePrepared()) this._game = null;
    else if (!this._game) this._game = createHide();
    const windowHeight = wx.getSystemInfoSync().windowHeight || 600;
    const sceneHeight = Math.max(160, Math.min(290, Math.round(windowHeight * 0.4)));
    this.setData({ sceneHeight, large: readState().large, token: this._session, view: this._game ? 'play' : 'prepare', game: this._game, canvasError: false });
    this.tick(); this.paint();
    if (this.alive()) this._clock = setInterval(() => this.tick(), 1000);
    if (this.data.view === 'play') this.initCanvas();
  },
  onReady() { if (this.alive() && this.data.view === 'play') this.initCanvas(); },
  onResize() {
    if (!this.alive()) return;
    this.releaseCanvas(); ++this._session; const canvasGen = this._canvasGen;
    const windowHeight = wx.getSystemInfoSync().windowHeight || 600;
    const sceneHeight = Math.max(160, Math.min(290, Math.round(windowHeight * 0.4)));
    this.setData({ sceneHeight }, () => {
      if (this.alive() && canvasGen === this._canvasGen && this.data.view === 'play') this.initCanvas();
    });
    this.paint();
  },
  onHide() {
    const settle = this.alive() && this._game !== null && paperHidePrepared();
    this._visible = false; ++this._session; ++this._leaveRequest; this.stopClock(); this.releaseCanvas();
    if (settle) childBudget(false);
  },
  onUnload() { this.onHide(); this._game = null; },
  tick() {
    if (!this.alive()) { this.stopClock(); this.releaseCanvas(); return; }
    if (this._game && !paperHidePrepared()) { this._game = null; this.releaseCanvas(); ++this._session; this.setData({ view: 'prepare', game: null, token: this._session }); }
    const budget = childBudget(this._game !== null && this.data.view === 'play');
    const restSeconds = Math.max(0, Math.ceil((budget.restUntil - Date.now()) / 1000));
    if (restSeconds > 0) {
      if (this.data.view !== 'rest') { this.releaseCanvas(); ++this._session; }
      this.setData({ view: 'rest', restSeconds, token: this._session });
    } else if (this.data.view === 'rest') {
      ++this._session; this.setData({ view: this._game ? 'play' : 'prepare', restSeconds: 0, token: this._session });
      this.paint(); if (this._game) this.initCanvas();
    }
  },
  prepare(e: WechatMiniprogram.TouchEvent) {
    if (!this.valid(e) || this.data.view !== 'prepare' || !preparePaperHide(this._epoch)) return;
    this.tick(); if ((this.data.view as string) === 'rest') return;
    this._game = createHide(); ++this._session; this.setData({ view: 'play', token: this._session }, () => { if (this.alive() && this.data.view === 'play') this.initCanvas(); });
    this.tick(); this.paint();
  },
  paint() {
    const s = this._game;
    if (!s) { this.setData({ token: this._session }); return; }
    const f = hideFrame(s);
    this.setData({ game: s, wishText: wishes[s.wish], description: f.description, feedback: s.feedback, canTuck: f.canTuck, token: this._session });
  },
  canvasFailed() {
    this.releaseCanvas();
    this.setData({ canvasError: true, tools: true, fine: true });
  },
  initCanvas() {
    if (!this.alive() || this.data.view !== 'play') return;
    const gen = ++this._canvasGen, epoch = this._epoch;
    try {
      wx.createSelectorQuery().select('#hideCanvas').fields({ node: true, size: true, rect: true }).exec((result: Array<CanvasRect & { node?: WechatMiniprogram.Canvas }>) => {
        if (!this.alive() || gen !== this._canvasGen || epoch !== this._epoch || this.data.view !== 'play') return;
        const r = result?.[0], canvas = r?.node;
        if (!canvas || !r.width || !r.height) { this.canvasFailed(); return; }
        try {
          const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
          if (!ctx) throw Error('No canvas context');
          const dpr = Math.min(3, wx.getSystemInfoSync().pixelRatio || 1);
          canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
          const side = Math.min(r.width, r.height);
          ctx.scale(canvas.width / r.width, canvas.height / r.height);
          ctx.translate((r.width - side) / 2, 0); ctx.scale(side / 360, side / 360);
          this.stopDraw(); this._canvas = canvas; this._ctx = ctx; this._rect = r;
          this.setData({ canvasError: false }); this.draw();
        } catch { this.canvasFailed(); }
      });
    } catch { this.canvasFailed(); }
  },
  draw(previous: HideState | null = null) {
    this.stopDraw();
    const canvas = this._canvas, ctx = this._ctx, state = this._preview || this._game;
    if (!canvas || !ctx || !state || !this.alive() || this.data.view !== 'play') return;
    const gen = this._drawGen, session = this._session;
    const render = (p: number) => {
      try { drawHide(ctx, state, this.data.selected, previous, p); return true; }
      catch { this.canvasFailed(); return false; }
    };
    // A bounded visual interpolation never advances game rules or budget.
    if (!previous || !this.data.motion || !canvas.requestAnimationFrame) { render(1); return; }
    let first: number | null = null;
    const frame = (time: number) => {
      if (!this.alive() || gen !== this._drawGen || session !== this._session || canvas !== this._canvas || this.data.view !== 'play') return;
      first ??= time; const p = Math.min(1, (time - first) / 220); if (!render(1 - Math.pow(1 - p, 3))) return;
      if (p < 1) this._raf = canvas.requestAnimationFrame(frame); else this._raf = null;
    };
    this._raf = canvas.requestAnimationFrame(frame);
  },
  commit(action: HideAction) {
    if (!this.alive() || this.data.view !== 'play' || !this._game || !paperHidePrepared()) return;
    this.tick(); if (this.data.view !== 'play' || !this.alive()) return;
    this.cancelGesture(); const previous = this._game, next = reduceHide(previous, action);
    if (next === previous) { this.draw(); return; }
    this._game = next; ++this._session; this.paint();
    // Jump only for a new observation, never on clock ticks or ordinary paint.
    if (action.type === 'visit' && next.visit) {
      const session = this._session;
      // The conditional result must exist in the native view before scrolling to it.
      this.setData({ resultId: session, resultAnchor: '' }, () => {
        if (this.alive() && this._session === session && this._game === next && this.data.view === 'play') {
          this.setData({ resultAnchor: `hs-result-${session}` });
        }
      });
    } else this.setData({ resultAnchor: '' });
    this.draw(action.type === 'visit' || action.type === 'restore' ? previous : null);
  },
  select(e: WechatMiniprogram.TouchEvent) {
    if (!this.valid(e) || this.data.view !== 'play' || !this._game || !paperHidePrepared()) return;
    const object = e.currentTarget.dataset.object;
    if (!['fox', 'book', 'curtain'].includes(object)) return;
    this.tick(); if (this.data.view !== 'play') return;
    this.cancelGesture(); ++this._session; this.setData({ selected: object, fine: false, token: this._session }); this.draw();
  },
  action(e: WechatMiniprogram.TouchEvent) {
    if (!this.valid(e) || this.data.view !== 'play' || !this._game || !paperHidePrepared()) return;
    const type = e.currentTarget.dataset.action;
    if (['book', 'curtain', 'tuck', 'visit', 'restore'].includes(type)) this.commit({ type } as HideAction);
    else if (type === 'motion' || type === 'fine' || type === 'tools') {
      this.tick(); if (this.data.view !== 'play') return;
      this.cancelGesture(); ++this._session;
      this.setData(type === 'motion' ? { motion: !this.data.motion, token: this._session } : type === 'tools' ? { tools: !this.data.tools, token: this._session } : { fine: !this.data.fine, token: this._session }); this.draw();
    }
  },
  wish(e: WechatMiniprogram.TouchEvent) {
    if (!this.valid(e) || this.data.view !== 'play') return;
    const wish = e.currentTarget.dataset.wish;
    if (['tail', 'stay', 'travel'].includes(wish)) this.commit({ type: 'wish', wish });
  },
  nudge(e: WechatMiniprogram.TouchEvent) {
    if (!this.valid(e) || this.data.view !== 'play' || !this._game || !this.data.fine || this.data.selected === 'curtain') return;
    const delta: Record<string, HidePoint> = { left: { x: -12, y: 0 }, right: { x: 12, y: 0 }, up: { x: 0, y: -12 }, down: { x: 0, y: 12 } };
    const d = delta[e.currentTarget.dataset.direction]; if (!d) return;
    const object = this.data.selected, r = object === 'fox' ? foxRect(this._game) : bookRect(this._game);
    this.commit({ type: 'move', object, x: r.x + d.x, y: r.y + d.y });
  },
  point(t: Touch, rect: CanvasRect): HidePoint | null {
    const x = typeof t.x === 'number' ? t.x : typeof t.clientX === 'number' ? t.clientX - rect.left : NaN;
    const y = typeof t.y === 'number' ? t.y : typeof t.clientY === 'number' ? t.clientY - rect.top : NaN;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !rect.width || !rect.height) return null;
    const side = Math.min(rect.width, rect.height), inset = (rect.width - side) / 2;
    if (x < inset || x > inset + side || y < 0 || y > side) return null;
    return { x: (x - inset) * 360 / side, y: y * 360 / side };
  },
  touchStart(e: TouchInput) {
    if (!this.valid(e) || this.data.view !== 'play' || !this._game || !this._canvas || !paperHidePrepared()) return;
    if (e.touches?.length !== 1) { this.cancelGesture(); this.draw(); return; }
    this.tick(); if (this.data.view !== 'play') return;
    this.cancelGesture();
    const seed = e, session = this._session; this._pendingTouch = seed;
    // Re-measure on every start: scroll-view can move the canvas after init.
    const begin = (r: unknown) => {
      if (!this.alive() || session !== this._session || this._pendingTouch !== seed || this.data.view !== 'play' || !this._game) return;
      this._pendingTouch = null;
      const rect = r as CanvasRect; if (!rect || !rect.width || !rect.height) return;
      const t = seed.touches[0], p = this.point(t, rect);
      if (!p) return;
      this._rect = rect;
      const object = hitHide(this._game, p);
      if (object) { ++this._session; this.setData({ selected: object, token: this._session }); }
      const box = object === 'fox' ? foxRect(this._game) : bookRect(this._game);
      this._gesture = { id: t.identifier, session: this._session, object, start: p, offset: { x: p.x - box.x, y: p.y - box.y }, moved: false };
      this.draw();
    };
    // Canvas-native x/y already track the rendered canvas through scrolling.
    // A fast gesture must not wait for an asynchronous rect query.
    if (typeof e.touches[0].x === 'number' && typeof e.touches[0].y === 'number' && this._rect) begin(this._rect);
    else {
      try { wx.createSelectorQuery().select('#hideCanvas').boundingClientRect(begin).exec(); }
      catch { this.cancelGesture(); }
    }
  },
  touchMove(e: TouchInput) {
    if (this.alive() && e.touches?.length !== 1) { this.cancelGesture(); this.draw(); return; }
    const g = this._gesture;
    if (!g || !this.alive() || g.session !== this._session || this.data.view !== 'play' || !paperHidePrepared() || !this._game || !this._rect) return;
    if (e.touches?.length !== 1 || e.touches[0].identifier !== g.id) { this.cancelGesture(); this.draw(); return; }
    const p = this.point(e.touches[0], this._rect); if (!p || !g.object || g.object === 'curtain') return;
    if (Math.hypot(p.x - g.start.x, p.y - g.start.y) < 4 && !g.moved) return;
    g.moved = true;
    this._preview = reduceHide(this._game, { type: 'move', object: g.object, x: p.x - g.offset.x, y: p.y - g.offset.y }); this.draw();
  },
  touchEnd(e: TouchInput) {
    this._pendingTouch = null;
    const g = this._gesture;
    if (!g || !this.alive() || g.session !== this._session || this.data.view !== 'play' || !this._game || !paperHidePrepared() || !this._rect) { this.cancelGesture(); return; }
    const t = e.changedTouches?.find(t => t.identifier === g.id), p = t && this.point(t, this._rect);
    if (!p || e.touches?.length) { this.cancelGesture(); this.draw(); return; }
    g.moved ||= Math.hypot(p.x - g.start.x, p.y - g.start.y) >= 4;
    if (g.moved && g.object && g.object !== 'curtain') this.commit({ type: 'move', object: g.object, x: p.x - g.offset.x, y: p.y - g.offset.y });
    else if (g.object === 'curtain') this.commit({ type: 'curtain' });
    else if (!g.object && this.data.selected !== 'curtain') this.commit({ type: 'move', object: this.data.selected, x: p.x - (this.data.selected === 'fox' ? 40 : 66), y: p.y - (this.data.selected === 'fox' ? 38 : 58) });
    this.cancelGesture(); this.draw();
  },
  touchCancel() { this.cancelGesture(); this.draw(); },
  home(e: WechatMiniprogram.TouchEvent) {
    if (!this.valid(e)) return;
    const epoch = this._epoch, request = ++this._leaveRequest, settle = this._game !== null && paperHidePrepared();
    this._leaving = true; ++this._session; this.stopClock(); this.releaseCanvas();
    if (settle) childBudget(false);
    wx.reLaunch({ url: '/pages/family-home/family-home', fail: () => {
      if (!this._visible || !this._leaving || request !== this._leaveRequest || epoch !== this._epoch || epoch !== familyClearEpoch()) return;
      this._leaving = false; ++this._session; this.tick(); this.paint(); if (this.data.view === 'play') this.initCanvas();
      if (this._clock === null) this._clock = setInterval(() => this.tick(), 1000);
    } });
  },
});
