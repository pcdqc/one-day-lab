import { childBudget, readState, patchState, familyClearEpoch } from '../../lib/family.ts';
import { createCafe, reduceCafe, cafeFeedback, type CafeState, type CafeAction, type CafeRole } from '../../../../packages/family/cafe.ts';
import { cafePlay, cafeBeats, type CafeBeat } from '../../../../packages/family/cafe-play.ts';
import { createMotionAudio, type MotionAudio } from '../../../../packages/family/motion-audio.ts';
import type { Counts, GuestId, FoodId } from '../../../../packages/family/kitchen.ts';
const friends = [{ id: 'rabbit', name: '兔子', icon: '🐰' }, { id: 'bear', name: '小熊', icon: '🐻' }] as const;
const foods = [{ id: 'apple', name: '苹果', icon: '🍎' }, { id: 'strawberry', name: '草莓', icon: '🍓' }] as const;
const roleName = (role: CafeRole) => role === 'child' ? '孩子' : '家人';
const pictures = (counts: Counts) => foods.flatMap(food => Array.from({ length: counts[food.id] }, (_, index) => ({ ...food, key: food.id + index })));
type CueKind = '' | 'select' | 'add' | 'remove' | 'retry' | 'received' | 'perform';
interface Cue { run: number; kind: CueKind; snackKey: string }
type Cues = Record<GuestId, Cue[]>;
const emptyCues = (): Cues => ({ rabbit: [{ run: 0, kind: '', snackKey: '' }], bear: [{ run: 0, kind: '', snackKey: '' }] });
interface Performance { run: number; guest: GuestId; beats: readonly CafeBeat[]; index: number; startedAt: number; observedAt: number }
function board(cafe: CafeState, cues: Cues = emptyCues(), performance: Performance | null = null) {
  const f = cafeFeedback(cafe), selected = friends.find(g => g.id === cafe.selected), editing = cafe.phase === 'order';
  const play = cafePlay(cafe);
  const chef = cafe.orderer === 'child' ? 'family' : 'child';
  return { cafe, cues, performance, ordererName: roleName(cafe.orderer), chefName: roleName(chef), selectedName: selected?.name ?? '',
    ready: f.ready, canAdd: !!selected && (editing || cafe.phase === 'cook') && cafe.receipts[selected.id] !== 'received'
      && (editing ? cafe.orders : cafe.plates)[selected.id].apple + (editing ? cafe.orders : cafe.plates)[selected.id].strawberry < (editing ? 3 : 4),
    canSend: cafe.phase === 'cook' && !!selected && cafe.receipts[selected.id] !== 'received',
    guests: friends.map(g => ({ ...g, play: play[g.id], performing: performance?.guest === g.id, performIndex: performance?.guest === g.id ? performance.index : -1,
      displayTrick: performance?.guest === g.id ? performance.beats[performance.index].shape : play[g.id].trick,
      cues: cues[g.id], freshKey: cues[g.id][0].kind === 'add' ? cues[g.id][0].snackKey : '', selected: cafe.selected === g.id, received: cafe.receipts[g.id] === 'received', retry: cafe.receipts[g.id] === 'retry',
      order: pictures(cafe.orders[g.id]), work: pictures((editing ? cafe.orders : cafe.plates)[g.id]), missing: pictures(f.guests[g.id].missing), extra: pictures(f.guests[g.id].extra) })),
  };
}
const guideExamples = [
  { id: 'one', label: '一份', counts: { apple: 1, strawberry: 0 } },
  { id: 'two', label: '多一份，多一拍', counts: { apple: 1, strawberry: 1 } },
].map(example => ({ id: example.id, label: example.label, foods: pictures(example.counts), beats: cafeBeats(example.counts) }));
interface DemoStep {
  action?: CafeAction;
  stage: string;
  focus: 'order' | 'handoff' | 'dish' | 'food' | 'serve' | 'perform' | 'none';
  guest?: GuestId;
  food?: FoodId;
  beat?: number;
  prompt?: string;
  line: string;
}
function demoFrames() {
  let state = createCafe();
  for (const action of [
    { type: 'add', guest: 'rabbit', food: 'apple' }, { type: 'select', guest: 'bear' },
    { type: 'add', guest: 'bear', food: 'strawberry' }, { type: 'select', guest: 'rabbit' },
  ] as const) state = reduceCafe(state, action);
  const steps: DemoStep[] = [
    { stage: '① 改订单', focus: 'order', line: '示例订单已放好：兔子苹果，小熊草莓' },
    { action: { type: 'add', guest: 'rabbit', food: 'strawberry' }, stage: '① 改订单', focus: 'order', guest: 'rabbit', food: 'strawberry', prompt: '☝ 加一份草莓', line: '兔子加草莓，表演多一拍' },
    { action: { type: 'commit' }, stage: '② 交给伙伴', focus: 'handoff', line: '点好了，把手机交给家人' },
    { action: { type: 'start' }, stage: '③ 装盘送出', focus: 'handoff', line: '家人接好手机，开始装盘' },
    { action: { type: 'select', guest: 'rabbit' }, stage: '③ 装盘送出', focus: 'dish', guest: 'rabbit', prompt: '☝ 点这个盘子', line: '先点兔子的盘子' },
    { action: { type: 'add', guest: 'rabbit', food: 'apple' }, stage: '③ 装盘送出', focus: 'food', guest: 'rabbit', food: 'apple', prompt: '☝ 放苹果', line: '照订单，放一个苹果' },
    { action: { type: 'add', guest: 'rabbit', food: 'strawberry' }, stage: '③ 装盘送出', focus: 'food', guest: 'rabbit', food: 'strawberry', prompt: '☝ 放草莓', line: '再放一个草莓' },
    { action: { type: 'serveGuest', guest: 'rabbit' }, stage: '③ 装盘送出', focus: 'serve', guest: 'rabbit', prompt: '☝ 送给兔子', line: '点送出，兔子收到了，还没开演' },
    { stage: '④ 点客人演', focus: 'perform', guest: 'rabbit', beat: 0, prompt: '☝ 点兔子演', line: '点兔子，第一拍圆圆' },
    { stage: '④ 点客人演', focus: 'perform', guest: 'rabbit', beat: 1, line: '跟着看，第二拍尖尖' },
    { stage: '④ 点客人演', focus: 'none', line: '两拍演完啦，随时可以再点' },
    { action: { type: 'select', guest: 'bear' }, stage: '③ 装盘送出', focus: 'dish', guest: 'bear', prompt: '☝ 点这个盘子', line: '再点小熊的盘子' },
    { action: { type: 'add', guest: 'bear', food: 'strawberry' }, stage: '③ 装盘送出', focus: 'food', guest: 'bear', food: 'strawberry', prompt: '☝ 放草莓', line: '给小熊放一个草莓' },
    { action: { type: 'serveGuest', guest: 'bear' }, stage: '③ 装盘送出', focus: 'serve', guest: 'bear', prompt: '☝ 送给小熊', line: '小熊也收到了，还没开演' },
    { stage: '④ 点客人演', focus: 'perform', guest: 'bear', beat: 0, prompt: '☝ 点小熊演', line: '点小熊，只演一拍尖尖' },
    { stage: '轮到你们', focus: 'none', line: '换人改一份，再点客人演' },
  ];
  return steps.map((step, index) => {
    if (step.action) state = reduceCafe(state, step.action);
    const cues = emptyCues();
    let performance: Performance | null = null;
    if (step.guest && step.beat !== undefined) {
      const beats = cafePlay(state)[step.guest].beats;
      performance = { run: index + 1, guest: step.guest, beats, index: step.beat, startedAt: 0, observedAt: 0 };
      cues[step.guest] = [{ run: index + 1, kind: 'perform', snackKey: '' }];
    }
    return { ...board(state, cues, performance), stage: step.stage, focus: step.focus, guest: step.guest ?? '', food: step.food ?? '', prompt: step.prompt ?? '', line: step.line };
  });
}
const demonstration = demoFrames();
const scroll = () => wx.pageScrollTo({ scrollTop: 0, duration: 0 });
Page({
  _visible: false, _clockRun: 0, _epoch: 0, _clearEpoch: 0, _demoRun: 0, _cueRun: 0,
  _timer: null as ReturnType<typeof setInterval> | null,
  _demoTimer: null as ReturnType<typeof setInterval> | null,
  _performRun: 0, _performSoundRun: 0, _audioOptionEpoch: 0, _configuredAudioRun: -1,
  _performTimer: null as ReturnType<typeof setInterval> | null,
  _audio: null as MotionAudio | null, _audioInterruption: null as (() => void) | null,
  data: { view: 'guide' as 'guide' | 'play' | 'rest', ...board(createCafe()), foods, guideExamples, demoTotal: demonstration.length, roles: [{ id: 'child', name: '孩子' }, { id: 'family', name: '家人' }], cafeToken: 0, notice: '',
    performRun: 0, soundEnabled: false, soundMessage: '',
    demo: false, demoFinished: false, demoFrame: 0, demoRun: 0, demoBoard: demonstration[0] },
  onLoad() { this._clearEpoch = familyClearEpoch(); },
  onShow() {
    this._visible = false; this._clockRun++; this.stopDemo();
    if (this._timer) clearInterval(this._timer); this._timer = null;
    if (this._clearEpoch !== familyClearEpoch()) {
      this._clearEpoch = familyClearEpoch(); this.setData({ ...board(createCafe()), view: 'guide', notice: '' });
    }
    const state = readState(); this.setData({ soundEnabled: state.soundEnabled, soundMessage: '' });
    if (!state.playReady) {
      this.setData({ ...board(createCafe()), view: 'guide', notice: '' });
      wx.reLaunch({ url: '/pages/family-home/family-home?prepare=1&destination=kids' }); return;
    }
    this.setupAudio(); this._audio?.setEnabled(state.soundEnabled);
    this._visible = true; this.setData({ cafeToken: ++this._epoch }); this.clock();
    if (!this._visible) return;
    const run = this._clockRun;
    this._timer = setInterval(() => { if (this._visible && run === this._clockRun) this.clock(); }, 1000);
  },
  onHide() {
    const visible = this._visible; this._visible = false; this._clockRun++; this.stopDemo();
    this.setData({ cafeToken: ++this._epoch }); if (visible) this.clock(true);
    if (this._timer) clearInterval(this._timer); this._timer = null;
  },
  onUnload() { this.onHide(); this._audio?.destroy(); this._audio = null; this.setData({ ...board(createCafe()), view: 'guide', notice: '' }); },
  clock(settleHidden = false) {
    if (!this._visible && !settleHidden) return;
    if (this._clearEpoch !== familyClearEpoch() || !readState().playReady) { this.invalidateCafe(); return; }
    const budget = childBudget(this._visible && this.data.view !== 'rest');
    if (budget.restUntil > Date.now()) {
      if (this.data.view !== 'rest') { this.stopDemo(); this.setData({ ...board(createCafe()), view: 'rest', notice: '', cafeToken: ++this._epoch }, scroll); }
    } else if (this.data.view === 'rest') {
      this.setData({ ...board(createCafe()), view: 'guide', notice: '', cafeToken: ++this._epoch }, scroll);
      if (this._visible) childBudget(true);
    }
  },
  invalidateCafe() {
    this._visible = false; this._clockRun++; this.stopDemo();
    if (this._timer) clearInterval(this._timer); this._timer = null;
    this.setData({ ...board(createCafe()), view: 'guide', notice: '', soundEnabled: false, soundMessage: '', cafeToken: ++this._epoch });
  },
  setupAudio() {
    this._audio ??= createMotionAudio({ backgroundMelody: false,
      createContext: () => {
        const run = this._performRun, show = this._clockRun;
        if (run !== this._configuredAudioRun && typeof wx.setInnerAudioOption === 'function') {
          this._configuredAudioRun = run; const optionEpoch = ++this._audioOptionEpoch;
          wx.setInnerAudioOption({ obeyMuteSwitch: true, fail: () => {
            if (show === this._clockRun && optionEpoch === this._audioOptionEpoch) this.failPerformanceSound(run);
          } });
        }
        return wx.createInnerAudioContext();
      },
      onFailure: run => this.failPerformanceSound(run),
    });
  },
  failPerformanceSound(run: number) {
    if (!this._visible || this.data.performance?.run !== run || this._performSoundRun !== run || !this.data.soundEnabled) return;
    this._performSoundRun = 0; ++this._audioOptionEpoch; this._audio?.stop();
    this.setData({ soundMessage: '声音暂不可用，可以继续看图玩。' });
  },
  stopPerformance(rotateToken = false) {
    const active = this.data.performance;
    ++this._performRun; this._performSoundRun = 0; ++this._audioOptionEpoch;
    if (this._performTimer) clearInterval(this._performTimer); this._performTimer = null;
    const listener = this._audioInterruption; this._audioInterruption = null;
    try { if (listener && typeof wx.offAudioInterruptionBegin === 'function') wx.offAudioInterruptionBegin(listener); } catch { /* run was invalidated first */ }
    this._audio?.stop();
    const cues = active ? { ...this.data.cues, [active.guest]: [{ run: 0, kind: '' as const, snackKey: '' }] } : this.data.cues;
    this.setData({ ...board(this.data.cafe, cues), performRun: this._performRun, ...(rotateToken ? { cafeToken: ++this._epoch } : {}) });
  },
  startPerformance(guest: GuestId) {
    const play = cafePlay(this.data.cafe)[guest];
    if (!this._visible || this.data.view !== 'play' || this.data.demo || !play.canPerform) return;
    this.stopPerformance();
    const run = ++this._performRun, now = Date.now(), show = this._clockRun;
    const performance: Performance = { run, guest, beats: play.beats.map(beat => ({ ...beat })), index: 0, startedAt: now, observedAt: now };
    this.setData({ ...this.cuedBoard(this.data.cafe, guest, 'perform', '', performance), performRun: run, cafeToken: ++this._epoch,
      notice: `${friends.find(g => g.id === guest)!.name}照着这一单演，点客人可以停。`, soundMessage: '' });
    this._performTimer = setInterval(() => this.performTick(run), 900);
    this._performSoundRun = this.data.soundEnabled ? run : 0;
    this._audioInterruption = () => {
      if (!this._visible || show !== this._clockRun || run !== this._performRun || this.data.performance?.run !== run) return;
      this.stopPerformance(true); this.setData({ soundMessage: '表演停啦，点客人从头再演。' });
    };
    try { if (typeof wx.onAudioInterruptionBegin === 'function') wx.onAudioInterruptionBegin(this._audioInterruption); }
    catch { this.failPerformanceSound(run); }
    if (run !== this._performRun || this.data.performance?.run !== run) return;
    this._audio?.setEnabled(this.data.soundEnabled);
    if (this._performSoundRun === run) {
      this._audio?.start(run);
      if (this._performSoundRun === run) this._audio?.beat(performance.beats[0].shape === 'round' ? 'wave' : 'clap', run);
    }
  },
  performTick(run: number) {
    if (!this._visible || run !== this._performRun || this.data.performance?.run !== run) return;
    if (this._clearEpoch !== familyClearEpoch() || !readState().playReady) { this.invalidateCafe(); return; }
    this.clock(); const active = this.data.performance;
    if (!this._visible || !active || run !== this._performRun || this.data.view !== 'play' || this.data.demo) return;
    if (!cafePlay(this.data.cafe)[active.guest].canPerform) { this.stopPerformance(); return; }
    const now = Date.now(), elapsed = now - active.startedAt, expected = Math.floor(elapsed / 900);
    if (now < active.observedAt || elapsed >= active.beats.length * 900 || expected > active.index + 1) { this.stopPerformance(); return; }
    if (expected === active.index) { this.setData({ performance: { ...active, observedAt: now } }); return; }
    if (expected !== active.index + 1) { this.stopPerformance(); return; }
    const performance = { ...active, index: expected, observedAt: now };
    this.setData(this.cuedBoard(this.data.cafe, active.guest, 'perform', '', performance));
    if (this._performSoundRun === run) this._audio?.beat(performance.beats[expected].shape === 'round' ? 'wave' : 'clap', run);
  },
  cafeAction(e?: WechatMiniprogram.TouchEvent) {
    if (!this._visible) return;
    if (this._clearEpoch !== familyClearEpoch() || !readState().playReady) { this.invalidateCafe(); return; }
    this.clock(); if (!this._visible) return; const d = e?.currentTarget?.dataset;
    if (!d || (d.cafeToken !== this.data.cafeToken && d.cafeToken !== String(this.data.cafeToken))) return;
    const type = d.action;
    if (this.data.demo) {
      if (d.demoRun !== this.data.demoRun && d.demoRun !== String(this.data.demoRun)) return;
      if (type === 'close-demo') this.stopDemo();
      if (type === 'replay-demo') this.openDemo();
      return;
    }
    if (type === 'exit') { this.exit(); return; }
    if (this.data.view === 'rest') return;
    if (type === 'sound') {
      const soundEnabled = !this.data.soundEnabled;
      if (!soundEnabled) { this._performSoundRun = 0; ++this._audioOptionEpoch; }
      this._audio?.setEnabled(soundEnabled); const saved = patchState({ soundEnabled });
      this.setData({ soundEnabled, soundMessage: saved ? soundEnabled ? '游戏屋共用的本机声音设置；下次点客人表演时有声音。' : '声音已关，继续看图也能玩。' : '本次声音设置已生效，下次可能需重新设置。' });
      return;
    }
    if (type === 'demo') { this.openDemo(); return; }
    if (type === 'begin') { if (this.data.view === 'guide') this.setData({ view: 'play', notice: '', cafeToken: ++this._epoch }, scroll); return; }
    if (this.data.view !== 'play' && !(type === 'role' && this.data.view === 'guide')) return;
    if (type === 'perform' || type === 'stop-perform') {
      if (this.data.view !== 'play' || (d.guest !== 'rabbit' && d.guest !== 'bear')) return;
      if (d.performRun !== this.data.performRun && d.performRun !== String(this.data.performRun)) return;
      const guest: GuestId = d.guest, play = cafePlay(this.data.cafe)[guest];
      if (type === 'stop-perform') {
        if (this.data.performance?.guest === guest && this.data.performance.run === this.data.performRun) this.stopPerformance(true);
        return;
      }
      if (!play.canPerform) return;
      this.startPerformance(guest);
      return;
    }
    let action: CafeAction;
    if (type === 'role') {
      if (d.role !== 'child' && d.role !== 'family') return; action = { type, role: d.role };
    } else if (type === 'select' || type === 'serveGuest' || type === 'takeBack' || type === 'add' || type === 'remove') {
      if (d.guest !== 'rabbit' && d.guest !== 'bear') return; const guest: GuestId = d.guest;
      if (type === 'add' || type === 'remove') { if (d.food !== 'apple' && d.food !== 'strawberry') return; const food: FoodId = d.food; action = { type, guest, food }; }
      else action = { type, guest };
    } else if (type === 'commit' || type === 'start' || type === 'editOrder' || type === 'swap' || type === 'help') action = { type };
    else return;
    const previous = this.data.cafe, next = reduceCafe(previous, action); if (previous === next) return;
    if (['commit', 'start', 'editOrder', 'swap'].includes(type) || (type === 'takeBack' && 'guest' in action && action.guest === this.data.performance?.guest)) this.stopPerformance();
    const boundary = type !== 'add' && type !== 'remove';
    const name = 'guest' in action ? friends.find(g => g.id === action.guest)!.name : '';
    const notice = type === 'serveGuest' && 'guest' in action
      ? next.receipts[action.guest] === 'received' ? `${name}收到啦${next.phase === 'served' ? '，这一桌送到了！' : '，再看看另一位。'}` : `看看${name}还差什么，盘里的点心可以改。` : '';
    let nextBoard = board(next, this.data.cues, this.data.performance);
    if (type === 'commit' || type === 'start' || type === 'editOrder' || type === 'swap') nextBoard = board(next);
    else if ('guest' in action) {
      const guest = action.guest;
      if (type === 'takeBack') nextBoard = board(next, { ...this.data.cues, [guest]: [{ run: 0, kind: '', snackKey: '' }] }, this.data.performance);
      else if (type === 'serveGuest') nextBoard = this.cuedBoard(next, guest, next.receipts[guest] === 'received' ? 'received' : 'retry');
      else if (type === 'select' || type === 'add' || type === 'remove') {
        const key = type === 'add' && 'food' in action ? action.food + ((next.phase === 'order' ? next.orders : next.plates)[guest][action.food] - 1) : '';
        nextBoard = this.cuedBoard(next, guest, type, key);
      }
    }
    this.setData({ ...nextBoard, notice, cafeToken: boundary ? ++this._epoch : this._epoch }, previous.phase !== next.phase ? scroll : undefined);
  },
  cuedBoard(cafe: CafeState, guest: GuestId, kind: CueKind, snackKey = '', performance?: Performance | null) {
    const cues: Cues = { ...this.data.cues, [guest]: [{ run: ++this._cueRun, kind, snackKey }] };
    return board(cafe, cues, performance === undefined ? this.data.performance : performance);
  },
  openDemo() {
    if (!this._visible || this.data.view === 'rest') return;
    this.stopDemo(); const run = ++this._demoRun;
    this.setData({ demo: true, demoFinished: false, demoFrame: 0, demoRun: run, demoBoard: demonstration[0], cafeToken: ++this._epoch });
    this._demoTimer = setInterval(() => {
      if (!this._visible || run !== this._demoRun || !this.data.demo) return; this.clock();
      if (run !== this._demoRun || !this.data.demo || this.data.view === 'rest') return;
      const next = this.data.demoFrame + 1;
      if (next >= demonstration.length) { if (this._demoTimer) clearInterval(this._demoTimer); this._demoTimer = null; this.setData({ demoFinished: true }); return; }
      this.setData({ demoFrame: next, demoBoard: demonstration[next] });
    }, 900);
  },
  stopDemo() {
    this.stopPerformance();
    this._demoRun++; if (this._demoTimer) clearInterval(this._demoTimer); this._demoTimer = null;
    this.setData({ ...board(this.data.cafe), demo: false, demoFinished: false, cafeToken: ++this._epoch });
  },
  holdDemo() {},
  exit() {
    this.onHide(); const run = this._clockRun, current = () => run === this._clockRun && !this._visible;
    const restore = () => { if (current()) this.onShow(); };
    const home = () => { if (!current()) return; try { wx.reLaunch({ url: '/pages/family-home/family-home', fail: restore }); } catch { restore(); } };
    try { wx.navigateBack({ fail: home }); } catch { home(); }
  },
  onShareAppMessage() { return { title: '一起长大 · 家庭游戏屋', path: '/pages/family-home/family-home' }; },
});
