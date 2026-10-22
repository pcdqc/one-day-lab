import { childBudget, readFamilySnapshot, readStateChecked, familyClearEpoch, patchState } from '../../lib/family.ts';
import { createSnackAudio, type SnackAudio } from '../../../../packages/family/snack-audio.ts';
import { reactionForTaste, reactionPose, reactionSoundForPress, SNACK_BEAT_MS, type SnackPhraseKey, type SnackReaction } from '../../../../packages/family/snack-reactions.ts';
import { createSnackShop, reduceSnackShop, snackShopView, type SnackShopState, type SnackShopAction, type SnackFood } from '../../../../packages/family/snack-shop.ts';
import { projectSnackDrag, projectSnackScoop, type SnackRect, type SnackDragProjection } from '../../../../packages/family/snack-drag.ts';

const foods = [{ id: 'apple', name: '苹果', icon: '🍎' }, { id: 'strawberry', name: '草莓', icon: '🍓' }] as const;
type Cue = '' | 'make' | 'serve' | 'taste' | 'press' | 'feed';
type HelpTab = 'basics' | 'skewer' | 'mash';
type Contact = '' | 'skewer' | 'mash';
function quietCue(key: number) {
  return { key, kind: '' as Cue, bite: '', index: -1, look: 0, reaction: null as SnackReaction | null, contact: '' as Contact, leftStyle: '', rightStyle: '', cheekStyle: '', bodyStyle: '' };
}
function reactionStyle(reaction: SnackReaction | null, part: 'left' | 'right' | 'cheek' | 'body'): string {
  if (!reaction) return '';
  return `animation-name:${reaction.foods.map(food => `snack-rx-${food === 'apple' ? 'a' : 's'}-${part}`).join(',')};`
    + `animation-duration:${reaction.foods.map(() => `${SNACK_BEAT_MS}ms`).join(',')};`
    + `animation-delay:${reaction.foods.map((_, i) => `${i * SNACK_BEAT_MS}ms`).join(',')};`
    + `animation-fill-mode:${reaction.foods.map((_, i) => i === reaction.foods.length - 1 ? 'forwards' : 'none').join(',')};`
    + 'animation-iteration-count:1;animation-timing-function:ease-in-out;';
}
type Finger = { id: number; x: number; y: number };
type DragSession = {
  kind: 'skewer' | 'mash'; loaded: boolean;
  token: number; show: number; clear: number; finger: Finger; latest: Finger;
  origin: { x: number; y: number }; moved: boolean;
  geometry: { scene: SnackRect; object: SnackRect; fruit: SnackRect; mouth: SnackRect; liquid?: SnackRect } | null;
};
type DragProjection = SnackDragProjection & { loaded?: boolean };
const restingDrag = () => ({ dragX: 0, dragY: 0, followX: 0, followY: 0, dragging: false, scoopLoaded: false, scoopLabel: '' });
function finger(e?: WechatMiniprogram.TouchEvent, end = false): Finger | null {
  const contacts = end ? e?.changedTouches : e?.touches;
  if (!Array.isArray(contacts) || contacts.length !== 1 || (end && (!Array.isArray(e?.touches) || e.touches.length))) return null;
  const p = contacts[0];
  return p && Number.isInteger(p.identifier) && Number.isFinite(p.clientX) && Number.isFinite(p.clientY)
    ? { id: p.identifier, x: p.clientX, y: p.clientY } : null;
}
function board(shop: SnackShopState) {
  const picture = snackShopView(shop), response = reactionForTaste(shop);
  const label = shop.method === 'skewer' ? '水果串' : '果泥杯';
  const making = shop.phase === 'making';
  const pattern = picture.patternLabel ? `，花纹从左到右：${picture.patternLabel}` : '';
  const makingPattern = picture.makingColors.map(band => band.food === 'apple' ? '苹果圈纹' : '草莓籽纹').join('、');
  return { shop, ...picture, label, reactionPose: reactionPose(shop) ?? 'neutral', reactionLabel: response?.label ?? '', editing: shop.phase === 'editing', making,
    canTaste: shop.phase === 'served', draggable: shop.phase === 'served', finished: shop.phase === 'finished',
    cupDisplayPercent: picture.fillPercent, scoopTop: -3 + 111 * (1 - picture.fillPercent / 100),
    hint: shop.phase === 'editing' ? (picture.total ? '串起来，还是压一压？' : '放点水果，做给兔子尝尝。')
      : making ? '先压哪颗，就先演哪个小动作。'
      : shop.phase === 'ready' ? '做好啦，送给兔子吧。'
      : shop.phase === 'served' ? (shop.method === 'skewer' ? '举起水果串，送到兔子嘴边。' : '从杯里舀一勺，送到兔子嘴边。')
      : '换个顺序，会怎样？',
    rabbitLabel: (picture.moustacheSize ? `兔子嘴边有${picture.moustacheSize === 1 ? '' : picture.moustacheSize === 2 ? '展开的' : '翘起的'}花纹小胡子${pattern}`
      : making ? '兔子扶着制作碗' : shop.phase === 'served' ? (shop.method === 'skewer' ? '兔子拿着水果串' : '兔子托着果泥杯')
      : shop.phase === 'finished' ? '兔子吃完了，留下空容器' : '兔子等着尝点心') + (response ? `，${response.label}` : ''),
    objectLabel: making ? `制作碗，${picture.total}份水果，已压${shop.pressedIndices.length}份${makingPattern ? '，已压花纹从左到右：' + makingPattern : ''}`
      : shop.method === 'skewer' ? (picture.remainingCount ? `水果串，剩${picture.remainingCount}份，下一口${picture.remaining[0].name}` : '空签，水果吃完了')
      : (picture.remainingCount ? `果泥杯，剩${picture.remainingCount}口，共${picture.total}口` : '空杯，果泥吃完了') + pattern };
}

Page({
  _visible: false, _clearEpoch: 0, _showRun: 0, _epoch: 0, _renderedToken: 0,
  _timer: null as ReturnType<typeof setInterval> | null,
  _drag: null as DragSession | null,
  _audio: null as SnackAudio | null, _audioInterruption: null as (() => void) | null,
  _soundRun: 0, _soundActive: 0, _audioOptionEpoch: 0,
  data: { storageUnavailable: false, storageToken: 0, view: 'play' as 'play' | 'rest', help: null as HelpTab | null, soundEnabled: false, soundMessage: '', ...board(createSnackShop()), ...restingDrag(), foods, snackToken: 0, cues: [quietCue(0)] },
  _shown: false, _shownEpoch: -1, _storageToken: 0,
  rotateStorageToken() { ++this._storageToken; if (this.data.storageUnavailable) this.setData({ storageToken: this._storageToken }); },
  permission() {
    const result = readStateChecked();
    if (!result.ok) { this.storageFailed(); return null; }
    return result;
  },
  snapshot(active = false) {
    const permission = this.permission(); if (!permission) return null;
    if (!permission.state.playReady) { this.invalidate(); return null; }
    const result = readFamilySnapshot(active);
    if (!result.ok) { this.storageFailed(); return null; }
    if (!result.state.playReady) { this.invalidate(); return null; }
    return result;
  },
  storageFailed() {
    if (this.data.storageUnavailable) return;
    this.rotateStorageToken(); this.setData({ storageUnavailable: true, storageToken: this._storageToken }); this._visible = false; this._showRun++;
    if (this._timer) clearInterval(this._timer); this._timer = null;
    this.stopSound(); this._drag = null; this._renderedToken = 0; this.setData({ ...restingDrag(), snackToken: ++this._epoch, cues: [quietCue(this._epoch)] });
  },
  retryStorage(e?: WechatMiniprogram.TouchEvent) {
    const token = e?.currentTarget?.dataset?.storageToken;
    if (!this._shown || this._shownEpoch !== familyClearEpoch() || !this.data.storageUnavailable
      || (token !== this.data.storageToken && token !== String(this.data.storageToken))) return;
    this.rotateStorageToken(); this.resumeStorage();
  },
  onLoad() { this._clearEpoch = familyClearEpoch(); },
  validSession(settleHidden = false) { if ((!this._shown || !this._visible) && !settleHidden) return false; if (this._clearEpoch !== familyClearEpoch()) return false; const snapshot = this.snapshot(this._visible && this.data.view === 'play'); return !!snapshot && !this.data.storageUnavailable && this._clearEpoch === snapshot.epoch && snapshot.state.playReady; },
  stopClock() { if (this._timer) clearInterval(this._timer); this._timer = null; },
  stopSound() {
    this._soundActive = 0; ++this._soundRun; ++this._audioOptionEpoch;
    const listener = this._audioInterruption; this._audioInterruption = null;
    try { if (listener && typeof wx.offAudioInterruptionBegin === 'function') wx.offAudioInterruptionBegin(listener); } catch { /* Sound is optional. */ }
    this._audio?.stop();
  },
  soundCurrent(run: number, show: number, clear: number) {
    if (this._clearEpoch !== familyClearEpoch()) { this.invalidate(); return false; }
    if (!this._shown || !this._visible || this.data.view !== 'play' || this.data.help || !this.data.soundEnabled
      || run !== this._soundActive || show !== this._showRun || clear !== this._clearEpoch) return false;
    if (!this.validSession()) { this.invalidate(); return false; }
    return true;
  },
  failSound(run: number, show: number, clear: number, option?: number) {
    if (!this.soundCurrent(run, show, clear) || (option !== undefined && option !== this._audioOptionEpoch)) return;
    this.stopSound(); this.setData({ soundMessage: '声音暂不可用，可以继续看图玩。' });
  },
  playSound(phrase: SnackPhraseKey) {
    if (!this._shown || !this._visible) return;
    this.stopSound();
    if (!this.validSession()) { this.invalidate(); return; }
    if (!this._visible || this.data.view !== 'play' || this.data.help || !this.data.soundEnabled) return;
    const run = ++this._soundRun, show = this._showRun, clear = this._clearEpoch;
    this._soundActive = run;
    this.setData({ soundMessage: '' });
    this._audio ??= createSnackAudio({
      createContext: () => {
        const ownRun = this._soundActive, ownShow = this._showRun, ownClear = this._clearEpoch;
        if (!this.soundCurrent(ownRun, ownShow, ownClear)) throw Error('Sound session ended');
        const option = ++this._audioOptionEpoch;
        if (typeof wx.setInnerAudioOption === 'function') wx.setInnerAudioOption({ obeyMuteSwitch: true,
          fail: () => this.failSound(ownRun, ownShow, ownClear, option) });
        if (!this.soundCurrent(ownRun, ownShow, ownClear) || option !== this._audioOptionEpoch) throw Error('Sound option unavailable');
        const context = wx.createInnerAudioContext();
        if (!this.soundCurrent(ownRun, ownShow, ownClear)) {
          try { context.stop(); } catch { /* Stale native result. */ }
          try { context.destroy(); } catch { /* Stale native result. */ }
          throw Error('Sound session ended');
        }
        return context;
      }, onFailure: failed => this.failSound(failed, this._showRun, this._clearEpoch),
    });
    const listener = () => {
      if (!this.soundCurrent(run, show, clear) || this._audioInterruption !== listener) return;
      this.stopSound(); this.setData({ soundMessage: '声音中断了，可以继续看图玩。' });
    };
    this._audioInterruption = listener;
    try { if (typeof wx.onAudioInterruptionBegin === 'function') wx.onAudioInterruptionBegin(listener); }
    catch { this.failSound(run, show, clear); }
    if (!this.soundCurrent(run, show, clear)) return;
    this._audio.setEnabled(true); this._audio.play(phrase, run);
  },
  soundAction(e?: WechatMiniprogram.TouchEvent) {
    if (!this._visible) return;
    const d = e?.currentTarget?.dataset, token = this.data.snackToken;
    if (!d || this._renderedToken !== token || (d.snackToken !== token && d.snackToken !== String(token))
      || d.enabled !== (this.data.soundEnabled ? 'on' : 'off') || this.data.help || this.data.view !== 'play') return;
    if (!this.validSession()) { this.invalidate(); return; }
    this.clock();
    if (!this._visible || this.data.view !== 'play' || this.data.snackToken !== token) return;
    const soundEnabled = !this.data.soundEnabled; this.stopSound(); this._audio?.setEnabled(soundEnabled);
    const saved = patchState({ soundEnabled });
    this.setData({ soundEnabled, soundMessage: saved ? soundEnabled ? '游戏屋共用本机设置；压水果、尝一口时有声音。' : '声音已关，继续看图也能玩。' : '本次声音设置已生效，下次可能需重新设置。' });
  },
  invalidate() {
    if (this.data.storageUnavailable && this._clearEpoch === familyClearEpoch()) return;
    this.stopSound(); this._audio?.setEnabled(false);
    this._drag = null;
    this._visible = false; ++this._showRun; this.stopClock(); this._renderedToken = 0;
    this.setData({ ...board(createSnackShop()), ...restingDrag(), view: 'play', help: null, soundEnabled: false, soundMessage: '', snackToken: ++this._epoch, cues: [quietCue(this._epoch)] });
  },
  publish(shop: SnackShopState, cue: Cue = '', index = -1, position = restingDrag(), source: 'tap' | 'drag' = 'tap') {
    this.stopSound();
    this._drag = null;
    const token = ++this._epoch, show = this._showRun, clear = this._clearEpoch;
    this._renderedToken = 0;
    const bite = cue === 'taste' && shop.method === 'skewer' ? foods.find(f => f.id === shop.recipe[shop.consumed - 1])!.icon : '';
    const look = cue === 'press' && shop.phase === 'making' ? index * 2 - (shop.recipe.length - 1) : 0;
    const reaction = cue === 'taste' || cue === 'feed' ? reactionForTaste(shop) : null;
    const contact: Contact = reaction && source === 'tap' ? shop.method! : '';
    this.setData({ ...board(shop), ...position, snackToken: token, cues: [{ ...quietCue(token), kind: cue, bite, index, look, reaction, contact,
      leftStyle: reactionStyle(reaction, 'left'), rightStyle: reactionStyle(reaction, 'right'), cheekStyle: reactionStyle(reaction, 'cheek'), bodyStyle: reactionStyle(reaction, 'body') }] }, () => {
      if (!this._visible || show !== this._showRun || clear !== this._clearEpoch || token !== this.data.snackToken) return;
      if (!this.checkedSession()) { this.invalidate(); return; }
      this._renderedToken = token;
    });
  },
  onShow() {
    this._shown = true; this._shownEpoch = familyClearEpoch(); this.rotateStorageToken(); this.resumeStorage();
  },
  resumeStorage() {
    if (!this._shown || this._shownEpoch !== familyClearEpoch()) return;
    this.stopSound();
    this._visible = false; ++this._showRun; this.stopClock();
    const permission = this.permission(); if (!permission) return;
    this.setData({ storageUnavailable: false, help: null, soundMessage: '' });
    if (this._clearEpoch !== familyClearEpoch()) { this._clearEpoch = familyClearEpoch(); this.setData({ ...board(createSnackShop()), view: 'play' }); }
    if (!permission.state.playReady) {
      this.invalidate(); wx.reLaunch({ url: '/pages/family-home/family-home?prepare=1&destination=kids' }); return;
    }
    const snapshot = this.snapshot(false); if (!snapshot) return;
    this.setData({ soundEnabled: snapshot.state.soundEnabled });
    this._visible = true; this.publish(this.data.shop); this.clock();
    if (!this._visible) return;
    const show = this._showRun;
    this._timer = setInterval(() => { if (this._visible && show === this._showRun) this.clock(); }, 1000);
  },
  onHide() {
    this._shown = false; this.rotateStorageToken(); this.pausePage();
  },
  pausePage() {
    this.stopSound();
    this._drag = null;
    const wasVisible = this._visible;
    this._visible = false; ++this._showRun; this.stopClock(); this._renderedToken = 0;
    if (this._clearEpoch !== familyClearEpoch()) { this.invalidate(); return; }
    if (wasVisible) childBudget(false);
    this.setData({ ...restingDrag(), cupDisplayPercent: this.data.fillPercent, help: null, snackToken: ++this._epoch, cues: [quietCue(this._epoch)] });
  },
  onUnload() { this.onHide(); this.invalidate(); this._audio?.destroy(); this._audio = null; },
  clock() {
    if (!this._visible) return;
    if (!this.validSession()) { this.invalidate(); return; }
    const snapshot = this.snapshot(this.data.view === 'play'); if (!snapshot) return;
    if (snapshot.epoch !== this._clearEpoch || !snapshot.state.playReady) { this.invalidate(); return; }
    const budget = snapshot.budget;
    if (budget.restUntil > Date.now()) {
      if (this.data.view !== 'rest') { this.setData({ view: 'rest', help: null }); this.publish(createSnackShop()); }
    } else if (this.data.view === 'rest') {
      this.setData({ view: 'play' }); this.publish(createSnackShop()); if (!this.snapshot(true)) return;
    }
  },
  checkedSession() {
    if (this._clearEpoch !== familyClearEpoch()) return null;
    const permission = this.permission();
    return permission && !this.data.storageUnavailable && permission.epoch === this._clearEpoch && permission.state.playReady ? permission : null;
  },
  dragPermission() {
    const permission = this.checkedSession();
    if (!permission) { this.invalidate(); return false; }
    if (permission.state.budget.restUntil > Date.now()) {
      this.stopSound(); this._drag = null; this._renderedToken = 0;
      this.setData({ ...board(createSnackShop()), ...restingDrag(), view: 'rest', help: null, snackToken: ++this._epoch, cues: [quietCue(this._epoch)] });
      return false;
    }
    return true;
  },
  dragCurrent(g: DragSession, e?: WechatMiniprogram.TouchEvent) {
    if (this._drag !== g || !this._visible) return false;
    if (!this.dragPermission()) return false;
    const token = e?.currentTarget?.dataset?.snackToken;
    return !this.data.help && g.show === this._showRun && g.clear === this._clearEpoch && g.token === this.data.snackToken
      && this._renderedToken === g.token && this.data.view === 'play' && this.data.draggable
      && g.kind === this.data.shop.method
      && (!e || token === g.token || token === String(g.token));
  },
  dragEvent(e?: WechatMiniprogram.TouchEvent) {
    if (!this._visible) return null;
    const g = this._drag;
    return g && e && this.dragCurrent(g, e) ? g : null;
  },
  projectDrag(g: DragSession, point: Finger): DragProjection | null {
    if (!g.geometry) return null;
    const { scene, object, fruit, mouth } = g.geometry;
    const delta = { x: point.x - g.finger.x, y: point.y - g.finger.y };
    const p: DragProjection | null = g.kind === 'mash'
      ? projectSnackScoop(scene, object, fruit, mouth, g.geometry.liquid!, g.origin, delta, g.loaded)
      : projectSnackDrag(scene, object, fruit, mouth, g.origin, delta);
    if (p) g.moved ||= Math.hypot(p.offsetX - g.origin.x, p.offsetY - g.origin.y) > 8;
    if (p && g.kind === 'mash') g.loaded = p.loaded === true;
    return p;
  },
  showDrag(p: DragProjection) {
    const loaded = p.loaded === true, remaining = this.data.remainingCount;
    this.setData({ dragX: p.offsetX, dragY: p.offsetY, followX: p.followX, followY: p.followY, dragging: true,
      scoopLoaded: loaded, cupDisplayPercent: (remaining - (loaded ? 1 : 0)) / this.data.total * 100,
      scoopLabel: loaded ? `${remaining === 1 ? '杯中暂空' : `杯中剩${remaining - 1}口`}，勺里1口，共剩${remaining}口，花纹从左到右：${this.data.patternLabel}` : '' });
  },
  finishDrag(g: DragSession, position: DragProjection | null = null, settle = false) {
    if (!this.dragCurrent(g)) return;
    this._drag = null;
    // Only a current physical end settles budget; late measurement/move never writes it.
    if (settle) this.clock();
    if (!this._visible || !this.dragPermission() || this.data.view !== 'play' || !this.data.draggable
      || this.data.snackToken !== g.token || this._renderedToken !== g.token) return;
    const shop = this.data.shop;
    const next = position?.inMouth && (g.kind === 'mash' ? g.loaded : g.moved) ? reduceSnackShop(shop, { type: 'taste' }) : shop;
    const parked = g.kind === 'skewer' && next === shop && position ? { ...restingDrag(), dragX: position.offsetX, dragY: position.offsetY,
      followX: position.followX, followY: position.followY } : restingDrag();
    // A terminal publishes a new token even outside the mouth, isolating the next gesture.
    this.publish(next, next === shop ? '' : g.kind === 'mash' ? 'feed' : 'taste', -1, parked, 'drag');
    const reaction = next !== shop ? reactionForTaste(next) : null;
    if (reaction) this.playSound(reaction.key);
  },
  dragStart(e?: WechatMiniprogram.TouchEvent) {
    if (!this._visible) return;
    if (!this.validSession()) { this.invalidate(); return; }
    const token = this.data.snackToken, d = e?.currentTarget?.dataset;
    if (!d || (d.snackToken !== token && d.snackToken !== String(token)) || this._renderedToken !== token
      || this.data.view !== 'play' || this.data.help || !this.data.draggable) return;
    if (this._drag) { this.finishDrag(this._drag); return; }
    const point = finger(e);
    if (!point) return;
    this.clock();
    if (!this._visible || !this.data.draggable || this.data.view !== 'play' || this.data.snackToken !== token) return;
    this.stopSound();
    const g: DragSession = { kind: this.data.shop.method as 'skewer' | 'mash', loaded: false, token, show: this._showRun, clear: this._clearEpoch, finger: point, latest: point,
      origin: { x: this.data.dragX, y: this.data.dragY }, moved: false, geometry: null };
    this._drag = g;
    // Settle the finite receive animation before measuring the object on screen.
    this.setData({ dragging: true, cues: [quietCue(this.data.cues[0].key)] }, () => {
      if (!this.dragCurrent(g)) return;
      try {
        const q = wx.createSelectorQuery();
        const selectors = g.kind === 'mash'
          ? ['.snack-scene', '.snack-scoop', '.snack-scoop-head', '.snack-mouth-target', '.snack-cup-content']
          : ['.snack-scene', '.snack-drag-surface', '.snack-on-stick', '.snack-mouth-target'];
        for (const selector of selectors) q.select(selector).boundingClientRect();
        q.exec(results => {
          if (!this.dragCurrent(g)) return;
          if (!Array.isArray(results) || results.length !== selectors.length) { this.finishDrag(g); return; }
          g.geometry = { scene: results[0], object: results[1], fruit: results[2], mouth: results[3], liquid: results[4] };
          if (g.kind === 'mash' && !this.projectDrag(g, g.finger)) { this.finishDrag(g); return; }
          const p = this.projectDrag(g, g.latest);
          if (p) this.showDrag(p); else this.finishDrag(g);
        });
      } catch { this.finishDrag(g); }
    });
  },
  dragMove(e?: WechatMiniprogram.TouchEvent) {
    const g = this.dragEvent(e);
    if (!g) return;
    const p = finger(e);
    if (!p || p.id !== g.finger.id) { this.finishDrag(g); return; }
    g.latest = p;
    if (g.geometry) { const position = this.projectDrag(g, p); if (position) this.showDrag(position); else this.finishDrag(g); }
  },
  dragEnd(e?: WechatMiniprogram.TouchEvent) {
    const g = this.dragEvent(e);
    if (!g) return;
    const p = finger(e, true);
    this.finishDrag(g, p && p.id === g.finger.id ? this.projectDrag(g, p) : null, true);
  },
  dragCancel(e?: WechatMiniprogram.TouchEvent) {
    const g = this.dragEvent(e);
    if (g) this.finishDrag(g);
  },
  helpAction(e?: WechatMiniprogram.TouchEvent) {
    if (!this._visible) return;
    if (!this.validSession()) { this.invalidate(); return; }
    const d = e?.currentTarget?.dataset, token = this.data.snackToken;
    if (!d || this._renderedToken !== token || (d.snackToken !== token && d.snackToken !== String(token))
      || this.data.view !== 'play' || this._drag || this.data.dragging) return;
    let help: HelpTab | null;
    if (d.action === 'help-open' && !this.data.help) help = this.data.editing ? 'basics' : this.data.shop.method === 'mash' ? 'mash' : 'skewer';
    else if (d.action === 'help-close' && this.data.help) help = null;
    else if (d.action === 'help-tab' && this.data.help && (d.tab === 'basics' || d.tab === 'skewer' || d.tab === 'mash') && d.tab !== this.data.help) help = d.tab;
    else return;
    this.clock();
    if (!this._visible || !this.validSession() || this.data.view !== 'play' || this.data.snackToken !== token || this._renderedToken !== token) return;
    const position = { ...restingDrag(), dragX: this.data.dragX, dragY: this.data.dragY,
      followX: this.data.followX, followY: this.data.followY, dragging: false };
    this.setData({ help });
    this.publish(this.data.shop, '', -1, position);
  },
  snackAction(e?: WechatMiniprogram.TouchEvent) {
    if (!this._visible) return;
    if (!this.validSession()) { this.invalidate(); return; }
    if (this.data.help && e?.currentTarget?.dataset?.action !== 'exit') return;
    this.clock();
    if (!this._visible) return;
    const d = e?.currentTarget?.dataset, token = this.data.snackToken;
    if (!d || this._renderedToken !== token || (d.snackToken !== token && d.snackToken !== String(token))) return;
    if (d.action === 'taste' && (this._drag || this.data.dragging)) return;
    if (d.action === 'exit') { this.exit(); return; }
    if (this.data.view !== 'play') return;
    let action: SnackShopAction;
    if (d.action === 'add' && (d.food === 'apple' || d.food === 'strawberry')) action = { type: 'add', food: d.food as SnackFood };
    else if (d.action === 'remove' || d.action === 'press') {
      const index = typeof d.index === 'number' ? d.index : typeof d.index === 'string' && /^[0-2]$/.test(d.index) ? Number(d.index) : NaN;
      const food = this.data.shop.recipe[index];
      if (!Number.isInteger(index) || index < 0 || index >= this.data.shop.recipe.length || food !== d.food) return;
      action = d.action === 'press' ? { type: 'press', index, food } : { type: 'remove', index };
    } else if (d.action === 'make' && (d.method === 'skewer' || d.method === 'mash')) action = { type: 'make', method: d.method };
    else if (d.action === 'serve' || d.action === 'taste' || d.action === 'remake') action = { type: d.action };
    else return;
    const next = reduceSnackShop(this.data.shop, action);
    if (next === this.data.shop) return;
    this.publish(next, action.type === 'make' || action.type === 'serve' || action.type === 'taste' || action.type === 'press' ? action.type : '', action.type === 'press' ? action.index : -1);
    if (action.type === 'press') this.playSound(reactionSoundForPress(action.food));
    else if (action.type === 'taste') { const reaction = reactionForTaste(next); if (reaction) this.playSound(reaction.key); }
  },
  exit() {
    this.pausePage(); const show = this._showRun, clear = this._clearEpoch;
    const current = () => {
      if (clear !== familyClearEpoch() || clear !== this._clearEpoch) { this.invalidate(); return false; }
      if (!this._shown || this._shownEpoch !== familyClearEpoch() || show !== this._showRun || this._visible) return false;
      if (clear !== this._clearEpoch || !this.checkedSession()) { this.invalidate(); return false; }
      return true;
    };
    const restore = () => { if (current()) this.resumeStorage(); };
    const home = () => { if (!current()) return; try { wx.reLaunch({ url: '/pages/family-home/family-home', fail: restore }); } catch { restore(); } };
    try { wx.navigateBack({ fail: home }); } catch { home(); }
  },
  onShareAppMessage() { return { title: '一起长大 · 家庭游戏屋', path: '/pages/family-home/family-home' }; },
});
