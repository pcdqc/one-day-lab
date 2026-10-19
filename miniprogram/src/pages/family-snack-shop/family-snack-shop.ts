import { childBudget, readState, familyClearEpoch } from '../../lib/family.ts';
import { createSnackShop, reduceSnackShop, snackShopView, type SnackShopState, type SnackShopAction, type SnackFood } from '../../../../packages/family/snack-shop.ts';

const foods = [{ id: 'apple', name: '苹果', icon: '🍎' }, { id: 'strawberry', name: '草莓', icon: '🍓' }] as const;
type Cue = '' | 'make' | 'serve' | 'taste' | 'press';
function board(shop: SnackShopState) {
  const picture = snackShopView(shop);
  const label = shop.method === 'skewer' ? '水果串' : '果泥杯';
  const making = shop.phase === 'making';
  const pattern = picture.patternLabel ? `，花纹从左到右：${picture.patternLabel}` : '';
  const makingPattern = picture.makingColors.map(band => band.food === 'apple' ? '苹果圈纹' : '草莓籽纹').join('、');
  return { shop, ...picture, label, editing: shop.phase === 'editing', making,
    canTaste: shop.phase === 'served', finished: shop.phase === 'finished',
    hint: shop.phase === 'editing' ? (picture.total ? '串起来，还是压一压？' : '放点水果，做给兔子尝尝。')
      : making ? '先压哪颗，花纹就从左边开始。'
      : shop.phase === 'ready' ? '做好啦，送给兔子吧。'
      : shop.phase === 'served' ? (picture.moustacheSize ? '咦，花胡子！再点杯子尝一口。' : '点兔子手里的点心，尝一口。')
      : shop.method === 'mash' ? '换个压的顺序，看看新花纹？' : '吃完啦！换个做法再试试？',
    rabbitLabel: picture.moustacheSize ? `兔子嘴边有${picture.moustacheSize === 1 ? '' : picture.moustacheSize === 2 ? '展开的' : '翘起的'}花纹小胡子${pattern}`
      : making ? '兔子扶着制作碗' : shop.phase === 'served' ? (shop.method === 'skewer' ? '兔子拿着水果串' : '兔子托着果泥杯')
      : shop.phase === 'finished' ? '兔子吃完了，留下空容器' : '兔子等着尝点心',
    objectLabel: making ? `制作碗，${picture.total}份水果，已压${shop.pressedIndices.length}份${makingPattern ? '，已压花纹从左到右：' + makingPattern : ''}`
      : shop.method === 'skewer' ? (picture.remainingCount ? `水果串，剩${picture.remainingCount}份，下一口${picture.remaining[0].name}` : '空签，水果吃完了')
      : (picture.remainingCount ? `果泥杯，剩${picture.remainingCount}口，共${picture.total}口` : '空杯，果泥吃完了') + pattern };
}

Page({
  _visible: false, _clearEpoch: 0, _showRun: 0, _epoch: 0, _renderedToken: 0,
  _timer: null as ReturnType<typeof setInterval> | null,
  data: { view: 'play' as 'play' | 'rest', ...board(createSnackShop()), foods, snackToken: 0, cues: [{ key: 0, kind: '' as Cue, bite: '', index: -1, look: 0 }] },
  onLoad() { this._clearEpoch = familyClearEpoch(); },
  validSession() { return this._clearEpoch === familyClearEpoch() && readState().playReady; },
  stopClock() { if (this._timer) clearInterval(this._timer); this._timer = null; },
  invalidate() {
    this._visible = false; ++this._showRun; this.stopClock(); this._renderedToken = 0;
    this.setData({ ...board(createSnackShop()), view: 'play', snackToken: ++this._epoch, cues: [{ key: this._epoch, kind: '' as Cue, bite: '', index: -1, look: 0 }] });
  },
  publish(shop: SnackShopState, cue: Cue = '', index = -1) {
    const token = ++this._epoch, show = this._showRun, clear = this._clearEpoch;
    this._renderedToken = 0;
    const bite = cue === 'taste' && shop.method === 'skewer' ? foods.find(f => f.id === shop.recipe[shop.consumed - 1])!.icon : '';
    const look = cue === 'press' && shop.phase === 'making' ? index * 2 - (shop.recipe.length - 1) : 0;
    this.setData({ ...board(shop), snackToken: token, cues: [{ key: token, kind: cue, bite, index, look }] }, () => {
      if (this._visible && show === this._showRun && clear === this._clearEpoch && this.validSession() && token === this.data.snackToken)
        this._renderedToken = token;
    });
  },
  onShow() {
    this._visible = false; ++this._showRun; this.stopClock();
    if (this._clearEpoch !== familyClearEpoch()) { this._clearEpoch = familyClearEpoch(); this.setData({ ...board(createSnackShop()), view: 'play' }); }
    if (!readState().playReady) {
      this.invalidate(); wx.reLaunch({ url: '/pages/family-home/family-home?prepare=1&destination=kids' }); return;
    }
    this._visible = true; this.publish(this.data.shop); this.clock();
    if (!this._visible) return;
    const show = this._showRun;
    this._timer = setInterval(() => { if (this._visible && show === this._showRun) this.clock(); }, 1000);
  },
  onHide() {
    const wasVisible = this._visible;
    this._visible = false; ++this._showRun; this.stopClock(); this._renderedToken = 0;
    if (!this.validSession()) { this.invalidate(); return; }
    if (wasVisible) childBudget(false);
    this.setData({ snackToken: ++this._epoch, cues: [{ key: this._epoch, kind: '' as Cue, bite: '', index: -1, look: 0 }] });
  },
  onUnload() { this.onHide(); this.invalidate(); },
  clock() {
    if (!this._visible) return;
    if (!this.validSession()) { this.invalidate(); return; }
    const budget = childBudget(this.data.view === 'play');
    if (budget.restUntil > Date.now()) {
      if (this.data.view !== 'rest') { this.setData({ view: 'rest' }); this.publish(createSnackShop()); }
    } else if (this.data.view === 'rest') {
      this.setData({ view: 'play' }); this.publish(createSnackShop()); childBudget(true);
    }
  },
  snackAction(e?: WechatMiniprogram.TouchEvent) {
    if (!this._visible) return;
    if (!this.validSession()) { this.invalidate(); return; }
    this.clock();
    if (!this._visible) return;
    const d = e?.currentTarget?.dataset, token = this.data.snackToken;
    if (!d || this._renderedToken !== token || (d.snackToken !== token && d.snackToken !== String(token))) return;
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
  },
  exit() {
    this.onHide(); const show = this._showRun, clear = this._clearEpoch;
    const current = () => {
      if (show !== this._showRun || this._visible) return false;
      if (clear !== this._clearEpoch || !this.validSession()) { this.invalidate(); return false; }
      return true;
    };
    const restore = () => { if (current()) this.onShow(); };
    const home = () => { if (!current()) return; try { wx.reLaunch({ url: '/pages/family-home/family-home', fail: restore }); } catch { restore(); } };
    try { wx.navigateBack({ fail: home }); } catch { home(); }
  },
  onShareAppMessage() { return { title: '一起长大 · 家庭游戏屋', path: '/pages/family-home/family-home' }; },
});
