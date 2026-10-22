import { readStateChecked, readFamilySnapshot, childBudget, familyClearEpoch, paperFoxPrepared, preparePaperFox } from '../../../lib/family-runtime.ts';
import { createPaperFox, reducePaperFox, getPaperFoxFrame, PAPER_FOX_NOTES, type PaperFoxState, type PaperFoxAction } from '../../../../../packages/family/paper-fox.ts';

Page({
  _epoch: -1, _session: 0, _visible: false, _leaving: false, _leaveRequest: 0,
  _game: null as PaperFoxState | null,
  _clock: null as ReturnType<typeof setInterval> | null,
  data: { view: 'prepare', large: false, token: 0, restSeconds: 0,
    game: null as PaperFoxState | null, note: '', foxVisible: false, complete: false,
    foxAnchor: 'desk', foxTop: 187, bookTop: 125, feedback: '', flightPath: '', roundId: 0, scrollTop: 0,
  },
  onLoad() { this._epoch = familyClearEpoch(); },
  alive() { return this._visible && !this._leaving && this._epoch === familyClearEpoch(); },
  valid(e: WechatMiniprogram.TouchEvent) { return this.alive() && String(e.currentTarget.dataset.token) === String(this._session); },
  stopClock() { if (this._clock !== null) clearInterval(this._clock); this._clock = null; },
  focusNewNote() {
    const roundId = this.data.roundId + 1;
    const session = this._session;
    // Manual scrolling does not update the bound scroll-top value. Force a
    // distinct value, then return to zero after native rendering confirms it.
    this.setData({ roundId, scrollTop: 1 }, () => {
      if (!this.alive() || session !== this._session || this.data.roundId !== roundId || this.data.view !== 'play') return;
      const checked = readStateChecked();
      if (!checked.ok) { this.readUnavailable(); return; }
      if (checked.epoch === this._epoch) this.setData({ scrollTop: 0 });
    });
  },
  onShow() {
    this.stopClock(); this._visible = true; this._leaving = false; ++this._session; ++this._leaveRequest;
    const epoch = familyClearEpoch();
    if (epoch !== this._epoch) { this._game = null; this.setData({ game: null, view: 'prepare' }); }
    this._epoch = epoch;
    this.setData({ token: this._session, flightPath: '' });
    this.tick();
    if (this.alive()) this._clock = setInterval(() => this.tick(), 1000);
    this.paint();
  },
  onHide() {
    const settle = this.alive() && this._game !== null;
    this._visible = false; ++this._session; ++this._leaveRequest; this.stopClock();
    this.setData({ flightPath: '' });
    if (settle) childBudget(false);
  },
  onUnload() { this.onHide(); this._game = null; },
  readUnavailable() {
    if (this.data.view !== 'pending') ++this._session;
    this.setData({ view: 'pending', token: this._session, flightPath: '' });
  },
  tick(): boolean {
    if (!this.alive()) { this.stopClock(); return false; }
    const snapshot = readFamilySnapshot(this._game !== null && paperFoxPrepared());
    if (!snapshot.ok) { this.readUnavailable(); return false; }
    this.setData({ large: snapshot.state.large });
    if (this._game && !paperFoxPrepared()) {
      this._game = null; ++this._session; this.setData({ game: null, view: 'prepare', token: this._session });
    }
    if (!this._game && paperFoxPrepared()) { this._game = createPaperFox('under'); const allowed = this.tick(); if (allowed && this.data.view === 'play') this.focusNewNote(); return allowed; }
    const budget = snapshot.budget;
    const restSeconds = Math.max(0, Math.ceil((budget.restUntil - Date.now()) / 1000));
    if (restSeconds > 0) {
      if (this.data.view !== 'rest') ++this._session;
      this.setData({ view: 'rest', restSeconds, token: this._session, flightPath: '' });
    } else if (this.data.view === 'rest' || this.data.view === 'pending' || (this.data.view === 'prepare' && this._game)) {
      ++this._session;
      this.setData({ view: this._game ? 'play' : 'prepare', restSeconds: 0, token: this._session });
    }
    if (this._game) this.paint();
    return this.data.view !== 'pending';
  },
  retryRead(e: WechatMiniprogram.TouchEvent) { if (this.valid(e)) { this.tick(); this.paint(); } },
  prepare(e: WechatMiniprogram.TouchEvent) {
    if (!this.valid(e) || this.data.view !== 'prepare' || !this.tick() || this.data.view !== 'prepare') return;
    if (!preparePaperFox(this._epoch)) { this.readUnavailable(); return; }
    if (!this.tick() || (this.data.view as string) === 'rest') return;
    this._game = createPaperFox('under'); ++this._session;
    this.setData({ view: 'play', token: this._session }); this.tick(); this.paint(); this.focusNewNote();
  },
  action(e: WechatMiniprogram.TouchEvent) {
    if (!this.valid(e) || this.data.view !== 'play' || !this._game || !paperFoxPrepared()) return;
    const id = e.currentTarget.dataset.action;
    if (!['open-book', 'raise-book', 'window', 'curtain', 'fox'].includes(id)) return;
    this.tick(); if (this.data.view !== 'play' || !this.alive()) return;
    let action: PaperFoxAction;
    switch (id) {
      case 'open-book': action = { type: 'book-open', open: !this._game.bookOpen }; break;
      case 'raise-book': action = { type: 'book-raise', raised: !this._game.bookRaised }; break;
      case 'window': action = { type: 'window', open: !this._game.windowOpen }; break;
      case 'curtain': action = { type: 'curtain', open: !this._game.curtainOpen }; break;
      case 'fox': action = { type: getPaperFoxFrame(this._game).foxVisible ? 'take' : 'touch-tail' }; break;
      default: return;
    }
    const next = reducePaperFox(this._game, action);
    if (next === this._game) return;
    const flightPath = this._game.fox === 'home' && next.fox === 'curtain'
      ? this._game.variant === 'under' ? 'desk' : this._game.bookRaised ? 'book-high' : 'book-low' : '';
    this.setData({ flightPath });
    this._game = next; ++this._session; this.paint();
  },
  another(e: WechatMiniprogram.TouchEvent) {
    if (!this.valid(e) || this.data.view !== 'play' || this._game?.fox !== 'hand' || !paperFoxPrepared()) return;
    this.tick(); if (this.data.view !== 'play' || !this.alive()) return;
    this._game = createPaperFox(this._game.variant === 'under' ? 'inside' : 'under');
    ++this._session; this.setData({ flightPath: '' }); this.paint(); this.focusNewNote();
  },
  paint() {
    const game = this._game; if (!game) return;
    const frame = getPaperFoxFrame(game), bookTop = game.bookRaised ? 55 : 125;
    this.setData({ game, note: PAPER_FOX_NOTES[game.variant], foxVisible: frame.foxVisible,
      complete: frame.complete, foxAnchor: frame.foxAnchor, bookTop,
      foxTop: frame.foxAnchor === 'book' ? bookTop + 62 : frame.foxAnchor === 'curtain' ? 208 : 187,
      feedback: game.feedback || '桌上的东西都可以动一动。', token: this._session });
  },
  home(e: WechatMiniprogram.TouchEvent) {
    if (!this.valid(e)) return;
    const epoch = this._epoch, settle = this._game !== null;
    const request = ++this._leaveRequest;
    this._leaving = true; ++this._session; this.stopClock();
    if (settle) childBudget(false);
    // A failed navigation retains the scene, but only in this same live
    // epoch. A late failure after hide/clear must never write a budget.
    wx.reLaunch({ url: '/pages/family-home/family-home', fail: () => {
      if (!this._visible || !this._leaving || request !== this._leaveRequest || this._epoch !== epoch || epoch !== familyClearEpoch()) return;
      this._leaving = false; ++this._session; this.tick(); this.paint();
      if (this._clock === null) this._clock = setInterval(() => this.tick(), 1000);
    } });
  },
});
