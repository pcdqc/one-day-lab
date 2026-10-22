import { readFamilySnapshot, readStateChecked, patchState, familyClearEpoch } from '../../lib/family.ts';
import { createCafe, reduceCafe, cafeFeedback, type CafeState, type CafeAction, type CafeRole } from '../../../../packages/family/cafe.ts';
import { cafeView, cafePerformanceAllowed, type CafeMode, type CafePurpose, type CafeRevealed, type CafeCurrent } from '../../../../packages/family/cafe-view.ts';
import { cafeDuetFrames, cafeDuetDraftScenes, type CafeDuetFrame } from '../../../../packages/family/cafe-duet.ts';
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
interface GuestPerformance extends CafeCurrent { kind: 'guest'; run: number; beats: readonly CafeBeat[]; startedAt: number; observedAt: number }
interface DuetPerformance { kind: 'duet'; run: number; frames: readonly CafeDuetFrame[]; index: number; startedAt: number; observedAt: number; workEpoch: number }
type Performance = GuestPerformance | DuetPerformance;
interface DuetResult { workEpoch: number; frame: CafeDuetFrame }
interface DuetTarget { guest: GuestId; food: FoodId; workEpoch: number }
const duetAllowed = (cafe: CafeState) => cafe.phase === 'order' || (cafe.phase === 'served' && cafe.receipts.rabbit === 'received' && cafe.receipts.bear === 'received');
function duetPicture(frame: CafeDuetFrame | null, playing = false, run = 0) {
  const names = { friend: '圆圆小伙伴', kite: '菱形风筝', shelter: '屋顶下的球', 'solo-round': '伙伴的圆圆', 'solo-roof': '伙伴的尖尖' };
  return { duetFrame: frame, duetPlaying: playing, duetCaption: frame ? frame.step === 'take' ? '各拿下一份' : names[frame.scene.result] : '每位点1–3份，试试一起搭什么',
    duetNodes: frame ? [{ key: run + '-' + frame.index, step: frame.step, result: frame.scene.result,
      parts: friends.flatMap(g => frame.scene[g.id] ? [{ guest: g.id, shape: frame.scene[g.id]!, name: g.name }] : []) }] : [] };
}
function duetEditor(cafe: CafeState, index: number, target: DuetTarget | null) {
  const scenes = cafeDuetDraftScenes(cafe.orders), sceneIndex = Math.max(0, Math.min(index, scenes.length - 1)), scene = scenes[sceneIndex];
  return { duetSceneIndex: sceneIndex, duetDrafts: scenes.map(s => ({ ...s, ...duetPicture({ index: s.index * 2 + 1, step: 'join', scene: s }) })),
    duetSources: friends.map(g => {
      const shape = scene?.[g.id], food = shape === 'round' ? 'apple' : shape === 'roof' ? 'strawberry' : '';
      return { ...g, food, snack: foods.find(f => f.id === food), count: cafe.orders[g.id].apple + cafe.orders[g.id].strawberry,
        chosen: target?.guest === g.id && target.food === food, adding: !target && cafe.selected === g.id };
    }) };
}
const emptyRevealed = (): Record<GuestId, boolean> => ({ rabbit: false, bear: false });
function board(cafe: CafeState, cues: Cues = emptyCues(), performance: Performance | null = null, mode: CafeMode = 'picture', revealed: CafeRevealed = emptyRevealed()) {
  const f = cafeFeedback(cafe), selected = friends.find(g => g.id === cafe.selected), editing = cafe.phase === 'order';
  const views = cafeView(cafe, mode, revealed, performance?.kind === 'guest' ? performance : null), chef = cafe.orderer === 'child' ? 'family' : 'child';
  return { ...duetPicture(null), cafe, mode, revealed, cues, performance, duetAvailable: duetAllowed(cafe), ordererName: roleName(cafe.orderer), chefName: roleName(chef), selectedName: selected?.name ?? '',
    ready: f.ready, canAdd: !!selected && (editing || cafe.phase === 'cook') && cafe.receipts[selected.id] !== 'received'
      && (editing ? cafe.orders : cafe.plates)[selected.id].apple + (editing ? cafe.orders : cafe.plates)[selected.id].strawberry < (editing ? 3 : 4),
    canSend: cafe.phase === 'cook' && !!selected && cafe.receipts[selected.id] !== 'received',
    guests: friends.map(g => {
      const v = views[g.id], received = v.play.canPerform, retry = cafe.receipts[g.id] === 'retry', performing = v.currentShape !== null;
      return { ...g, ...v, performing, performIndex: performing ? performance!.index : -1, canAct: v.canRequest || v.play.canPerform,
        cues: cues[g.id], freshKey: cues[g.id][0].kind === 'add' ? cues[g.id][0].snackKey : '', selected: cafe.selected === g.id, received, retry,
        order: v.order ? pictures(v.order) : [], work: pictures((editing ? cafe.orders : cafe.plates)[g.id]), missing: pictures(v.missing), extra: pictures(v.extra),
        showDifference: cafe.phase === 'cook' && !received && v.answerVisible && (retry || (mode === 'picture' ? cafe.help : revealed[g.id])),
        showRetry: cafe.phase === 'cook' && !received && retry && !v.answerVisible };
    }),
  };
}
const guideExamples = [
  { id: 'one', label: '一份', counts: { apple: 1, strawberry: 0 } },
  { id: 'two', label: '多一份，多一拍', counts: { apple: 1, strawberry: 1 } },
].map(example => ({ id: example.id, label: example.label, foods: pictures(example.counts), beats: cafeBeats(example.counts) }));
interface DemoStep {
  action?: CafeAction;
  stage: string;
  focus: 'order' | 'handoff' | 'dish' | 'food' | 'serve' | 'perform' | 'reveal' | 'none';
  reveal?: GuestId;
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
      performance = { kind: 'guest', run: index + 1, purpose: 'result', guest: step.guest, beats, index: step.beat, startedAt: 0, observedAt: 0 };
      cues[step.guest] = [{ run: index + 1, kind: 'perform', snackKey: '' }];
    }
    return { ...board(state, cues, performance), stage: step.stage, focus: step.focus, guest: step.guest ?? '', food: step.food ?? '', prompt: step.prompt ?? '', line: step.line };
  });
}
const demonstration = demoFrames();
function mysteryDemoFrames() {
  let state = createCafe(), revealed = emptyRevealed();
  for (const action of [
    { type: 'add', guest: 'rabbit', food: 'apple' }, { type: 'add', guest: 'rabbit', food: 'strawberry' },
    { type: 'select', guest: 'bear' }, { type: 'add', guest: 'bear', food: 'strawberry' }, { type: 'select', guest: 'rabbit' },
  ] as const) state = reduceCafe(state, action);
  const steps: DemoStep[] = [
    { stage: '① 编秘密订单', focus: 'order', line: '示例订单已放好，马上藏起来' },
    { action: { type: 'commit' }, stage: '② 藏好交给伙伴', focus: 'handoff', line: '藏好订单，主动交给家人' },
    { action: { type: 'start' }, stage: '③ 看表演来猜', focus: 'none', line: '家人接好，先看看客人怎么演' },
    { stage: '③ 看表演来猜', focus: 'perform', guest: 'rabbit', beat: 0, prompt: '☝ 点兔子演', line: '点兔子，第一拍圆圆' },
    { stage: '③ 看表演来猜', focus: 'perform', guest: 'rabbit', beat: 1, line: '第二拍尖尖，不用再点' },
    { stage: '③ 看表演来猜', focus: 'none', line: '演完了，订单还藏着，猜猜看' },
    { action: { type: 'select', guest: 'rabbit' }, stage: '④ 装盘试一试', focus: 'dish', guest: 'rabbit', prompt: '☝ 点这个盘子', line: '先选兔子的盘子' },
    { action: { type: 'add', guest: 'rabbit', food: 'apple' }, stage: '④ 装盘试一试', focus: 'food', guest: 'rabbit', food: 'apple', line: '先试一个苹果' },
    { action: { type: 'serveGuest', guest: 'rabbit' }, stage: '④ 装盘试一试', focus: 'serve', guest: 'rabbit', prompt: '☝ 送给兔子', line: '还没猜中，可以再看表演' },
    { stage: '③ 再看一遍', focus: 'perform', guest: 'rabbit', beat: 0, prompt: '☝ 再点兔子', line: '再点兔子看，先圆圆' },
    { stage: '③ 再看一遍', focus: 'perform', guest: 'rabbit', beat: 1, line: '再尖尖，想一想怎么改' },
    { stage: '④ 改一改再送', focus: 'none', line: '演完啦，盘里可以继续改' },
    { action: { type: 'add', guest: 'rabbit', food: 'strawberry' }, stage: '④ 改一改再送', focus: 'food', guest: 'rabbit', food: 'strawberry', line: '加一个草莓，再试试' },
    { action: { type: 'serveGuest', guest: 'rabbit' }, stage: '④ 改一改再送', focus: 'serve', guest: 'rabbit', prompt: '☝ 送给兔子', line: '兔子收到啦，揭开看看这一单' },
    { reveal: 'bear', stage: '也能直接看订单', focus: 'reveal', guest: 'bear', prompt: '☝ 揭开这单', line: '不想猜也可以，只揭开小熊这单' },
    { action: { type: 'select', guest: 'bear' }, stage: '④ 装盘试一试', focus: 'dish', guest: 'bear', prompt: '☝ 点这个盘子', line: '选小熊的盘子' },
    { action: { type: 'add', guest: 'bear', food: 'strawberry' }, stage: '④ 装盘试一试', focus: 'food', guest: 'bear', food: 'strawberry', line: '照揭开的订单放草莓' },
    { action: { type: 'serveGuest', guest: 'bear' }, stage: '这一桌送到啦', focus: 'serve', guest: 'bear', prompt: '☝ 送给小熊', line: '两位都收到了，不会自动开演' },
    { action: { type: 'swap' }, stage: '换家人编秘密订单', focus: 'none', line: '换人点单，盘子清空，订单留着改' },
    { stage: '轮到你们', focus: 'none', line: '换一份，再藏好让伙伴猜' },
  ];
  return steps.map((step, index) => {
    if (step.action) {
      state = reduceCafe(state, step.action);
      if (step.action.type === 'commit' || step.action.type === 'swap') revealed = emptyRevealed();
      if (step.action.type === 'serveGuest' && state.receipts[step.action.guest] === 'received') revealed = { ...revealed, [step.action.guest]: true };
    }
    if (step.reveal) revealed = { ...revealed, [step.reveal]: true };
    const cues = emptyCues(); let performance: Performance | null = null;
    if (step.guest && step.beat !== undefined) {
      performance = { kind: 'guest', run: index + 1, purpose: 'request', guest: step.guest, beats: cafePlay(state)[step.guest].beats, index: step.beat, startedAt: 0, observedAt: 0 };
      cues[step.guest] = [{ run: index + 1, kind: 'perform', snackKey: '' }];
    }
    return { ...board(state, cues, performance, 'mystery', revealed), stage: step.stage, focus: step.focus, guest: step.guest ?? '', food: step.food ?? '', prompt: step.prompt ?? '', line: step.line };
  });
}
const mysteryDemonstration = mysteryDemoFrames();
function duetDemoFrames() {
  let cafe = createCafe();
  for (const guest of ['rabbit', 'bear'] as const) { cafe = reduceCafe(cafe, { type: 'select', guest }); cafe = reduceCafe(cafe, { type: 'add', guest, food: 'apple' }); }
  const stages = ['两位各一份苹果，看这桌草图', '各拿一个圆', '合成圆圆小伙伴', '点小熊的这一份', '选草莓，直接换掉苹果', '主动演这一桌，各拿下一份', '合成屋顶下的球', '交给家人接着改', '轮到家人改一处'];
  return stages.map((stage, index) => {
    if (index === 4) cafe = reduceCafe(cafe, { type: 'replace', guest: 'bear', from: 'apple', to: 'strawberry' });
    if (index === 7) cafe = reduceCafe(cafe, { type: 'role', role: 'family' });
    const actual = [1, 2, 5, 6].includes(index), frame = cafeDuetFrames(cafe.orders)[index === 1 || index === 5 ? 0 : 1];
    return { ...board(cafe), ...duetPicture(frame), ...(!actual ? { duetFrame: null } : {}), draft: !actual, picked: index === 3, stage, focus: 'none' as const, guest: '', food: '', prompt: '', line: stage };
  });
}
const duetDemonstration = duetDemoFrames();
const creationExamples = [
  { rabbit: { apple: 1, strawberry: 0 }, bear: { apple: 1, strawberry: 0 } },
  { rabbit: { apple: 1, strawberry: 0 }, bear: { apple: 0, strawberry: 1 } },
  { rabbit: { apple: 0, strawberry: 1 }, bear: { apple: 0, strawberry: 1 } },
].map((orders, index) => ({ id: index, ...duetPicture(cafeDuetFrames(orders)[1]),
  rabbit: pictures(orders.rabbit)[0], bear: pictures(orders.bear)[0] }));
const scroll = () => wx.pageScrollTo({ scrollTop: 0, duration: 0 });
Page({
  _visible: false, _clockRun: 0, _epoch: 0, _clearEpoch: 0, _demoRun: 0, _cueRun: 0,
  _timer: null as ReturnType<typeof setInterval> | null,
  _demoTimer: null as ReturnType<typeof setInterval> | null,
  _demoControlEpoch: 0, _demoClockRun: 0, _demoObservedAt: 0,
  _performRun: 0, _performSoundRun: 0, _audioOptionEpoch: 0, _configuredAudioRun: -1,
  _performTimer: null as ReturnType<typeof setInterval> | null,
  _audio: null as MotionAudio | null, _audioInterruption: null as (() => void) | null,
  data: { storageUnavailable: false, storageToken: 0, view: 'guide' as 'guide' | 'play' | 'rest', ...board(createCafe()), foods, guideExamples, creationExamples, demoTotal: demonstration.length, roles: [{ id: 'child', name: '孩子' }, { id: 'family', name: '家人' }], cafeToken: 0, notice: '',
    performRun: 0, soundEnabled: false, soundMessage: '', duetOpen: false, duetWorkEpoch: 0, duetResult: null as DuetResult | null,
    duetPresentation: 'draft' as 'draft' | 'actual', duetTarget: null as DuetTarget | null, ...duetEditor(createCafe(), 0, null), demoKind: 'shop' as 'shop' | 'duet',
    demo: false, demoPlaying: false, demoControlEpoch: 0, demoFinished: false, demoFrame: 0, demoRun: 0, demoBoard: demonstration[0] },
  _shown: false, _shownEpoch: -1, _storageToken: 0,
  rotateStorageToken() { ++this._storageToken; if (this.data.storageUnavailable) this.setData({ storageToken: this._storageToken }); },
  permission() {
    const result = readStateChecked();
    if (!result.ok) { this.storageFailed(); return null; }
    return result;
  },
  snapshot(active = false) {
    const permission = this.permission(); if (!permission) return null;
    if (!permission.state.playReady) { this.invalidateCafe(); return null; }
    const result = readFamilySnapshot(active);
    if (!result.ok) { this.storageFailed(); return null; }
    if (!result.state.playReady) { this.invalidateCafe(); return null; }
    return result;
  },
  storageFailed() {
    if (this.data.storageUnavailable) return;
    this.rotateStorageToken(); this.setData({ storageUnavailable: true, storageToken: this._storageToken }); this._visible = false; this._clockRun++;
    if (this._timer) clearInterval(this._timer); this._timer = null;
    this.stopDemo(); this._audio?.setEnabled(false); this.setData({ cafeToken: ++this._epoch });
  },
  retryStorage(e?: WechatMiniprogram.TouchEvent) {
    const token = e?.currentTarget?.dataset?.storageToken;
    if (!this._shown || this._shownEpoch !== familyClearEpoch() || !this.data.storageUnavailable
      || (token !== this.data.storageToken && token !== String(this.data.storageToken))) return;
    this.rotateStorageToken(); this.resumeStorage();
  },
  onLoad() { this._clearEpoch = familyClearEpoch(); },
  onShow() {
    this._shown = true; this._shownEpoch = familyClearEpoch(); this.rotateStorageToken(); this.resumeStorage();
  },
  resumeStorage() {
    if (!this._shown || this._shownEpoch !== familyClearEpoch()) return;
    this._visible = false; this._clockRun++; this.stopDemo();
    if (this._timer) clearInterval(this._timer); this._timer = null;
    if (this._clearEpoch !== familyClearEpoch()) {
      this.clearDuet(true); this._clearEpoch = familyClearEpoch(); this.setData({ ...board(createCafe()), view: 'guide', notice: '' });
    }
    const permission = this.permission(); if (!permission) return;
    this.setData({ storageUnavailable: false });
    const state = permission.state;
    if (!state.playReady) {
      this.clearDuet(true); this.setData({ ...board(createCafe()), view: 'guide', notice: '' });
      wx.reLaunch({ url: '/pages/family-home/family-home?prepare=1&destination=kids' }); return;
    }
    const snapshot = this.snapshot(false); if (!snapshot) return;
    this.setData({ soundEnabled: snapshot.state.soundEnabled, soundMessage: '' });
    this.setupAudio(); this._audio?.setEnabled(snapshot.state.soundEnabled);
    this._visible = true; this.setData({ cafeToken: ++this._epoch }); this.clock();
    if (!this._visible) return;
    const run = this._clockRun;
    this._timer = setInterval(() => { if (this._visible && run === this._clockRun) this.clock(); }, 1000);
  },
  onHide() {
    this._shown = false; this.rotateStorageToken(); this.pausePage();
  },
  pausePage() {
    const visible = this._visible; this._visible = false; this._clockRun++; this.stopDemo();
    this.setData({ cafeToken: ++this._epoch }); if (visible) this.clock(true);
    if (this._timer) clearInterval(this._timer); this._timer = null;
  },
  onUnload() { this.onHide(); this.clearDuet(true); this._audio?.destroy(); this._audio = null; this.setData({ ...board(createCafe()), view: 'guide', notice: '' }); },
  clock(settleHidden = false) {
    if (!this._visible && !settleHidden) return;
    if (!this.validSession(settleHidden)) { this.invalidateCafe(); return; }
    const snapshot = this.snapshot(this._visible && this.data.view !== 'rest'); if (!snapshot) return false;
    if (snapshot.epoch !== this._clearEpoch || !snapshot.state.playReady) { this.invalidateCafe(); return false; }
    const budget = snapshot.budget;
    if (budget.restUntil > Date.now()) {
      if (this.data.view !== 'rest') { this.stopDemo(); this.clearDuet(true); this.setData({ ...board(createCafe()), view: 'rest', notice: '', cafeToken: ++this._epoch }, scroll); }
    } else if (this.data.view === 'rest') {
      this.setData({ ...board(createCafe()), view: 'guide', notice: '', cafeToken: ++this._epoch }, scroll);
      if (this._visible && !this.snapshot(true)) return false;
    }
    return true;
  },
  validSession(settleHidden = false) { if ((!this._shown || !this._visible) && !settleHidden) return false; if (this._clearEpoch !== familyClearEpoch()) return false; const snapshot = this.snapshot(this._visible && this.data.view !== 'rest'); return !!snapshot && !this.data.storageUnavailable && this._clearEpoch === snapshot.epoch && snapshot.state.playReady; },
  invalidateCafe() {
    if (this.data.storageUnavailable && this._clearEpoch === familyClearEpoch()) return;
    this._visible = false; this._clockRun++; this.stopDemo(); this.clearDuet(true);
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
    const cues = active?.kind === 'guest' ? { ...this.data.cues, [active.guest]: [{ run: 0, kind: '' as const, snackKey: '' }] } : this.data.cues;
    this.setData({ ...this.playerBoard(this.data.cafe, cues), performRun: this._performRun, ...(rotateToken ? { cafeToken: ++this._epoch } : {}) });
  },
  clearDuet(close = false) {
    if (this.data.performance?.kind === 'duet') this.stopPerformance();
    this.setData({ duetWorkEpoch: this.data.duetWorkEpoch + 1, duetResult: null, duetTarget: null, duetPresentation: 'draft', ...duetPicture(null),
      ...(close ? { duetOpen: false, duetLabel: '', ...duetEditor(createCafe(), 0, null) } : {}) });
  },
  startPerformance(guest: GuestId, purpose: CafePurpose) {
    const play = cafePlay(this.data.cafe)[guest];
    if (!this._visible || this.data.view !== 'play' || this.data.demo || this.data.duetOpen || !cafePerformanceAllowed(this.data.cafe, this.data.mode, guest, purpose)) return;
    this.stopPerformance(); const now = Date.now();
    this.beginPerformance({ kind: 'guest', run: ++this._performRun, purpose, guest, beats: play.beats.map(beat => ({ ...beat })), index: 0, startedAt: now, observedAt: now },
      purpose === 'request' ? '跟着看圆圆和尖尖，再选盘子试一试。' : friends.find(g => g.id === guest)!.name + '照着这一单演，点客人可以停。');
  },
  startDuet() {
    if (!this._visible || this.data.view !== 'play' || this.data.demo || !this.data.duetOpen || !duetAllowed(this.data.cafe)) return;
    const frames = cafeDuetFrames(this.data.cafe.orders); if (!frames.length) return;
    this.stopPerformance(); this.setData({ duetPresentation: 'actual', duetTarget: null }); const now = Date.now();
    this.beginPerformance({ kind: 'duet', run: ++this._performRun, frames: frames.map(f => ({ ...f, scene: { ...f.scene } })), index: 0, startedAt: now, observedAt: now, workEpoch: this.data.duetWorkEpoch }, '各拿下一份，看看一起搭什么。');
  },
  beginPerformance(performance: Performance, notice: string) {
    const run = performance.run, show = this._clockRun;
    const next = performance.kind === 'guest' ? this.cuedBoard(this.data.cafe, performance.guest, 'perform', '', performance) : this.playerBoard(this.data.cafe, this.data.cues, performance);
    this.setData({ ...next, ...(performance.kind === 'duet' ? { duetResult: { workEpoch: performance.workEpoch, frame: performance.frames[0] } } : {}), performRun: run, cafeToken: ++this._epoch, notice, soundMessage: '' });
    this._performTimer = setInterval(() => this.performTick(run), 900);
    this._performSoundRun = this.data.soundEnabled ? run : 0;
    this._audioInterruption = () => {
      if (!this._visible || show !== this._clockRun || run !== this._performRun || this.data.performance?.run !== run) return;
      this.stopPerformance(true); this.setData({ soundMessage: '表演停啦，主动点开演可以从头再演。' });
    };
    try { if (typeof wx.onAudioInterruptionBegin === 'function') wx.onAudioInterruptionBegin(this._audioInterruption); }
    catch { this.failPerformanceSound(run); }
    if (run !== this._performRun || this.data.performance?.run !== run) return;
    this._audio?.setEnabled(this.data.soundEnabled);
    if (this._performSoundRun === run) { this._audio?.start(run); this.performanceSound(performance); }
  },
  performanceSound(performance: Performance) {
    if (this._performSoundRun !== performance.run) return;
    if (performance.kind === 'guest') this._audio?.beat(performance.beats[performance.index].shape === 'round' ? 'wave' : 'clap', performance.run);
    else {
      const frame = performance.frames[performance.index]; if (frame.step !== 'join') return;
      const result = frame.scene.result;
      this._audio?.beat(result === 'shelter' ? 'palms' : result === 'kite' || result === 'solo-roof' ? 'clap' : 'wave', performance.run);
    }
  },
  performTick(run: number) {
    if (!this._visible || run !== this._performRun || this.data.performance?.run !== run) return;
    if (!this.validSession()) { this.invalidateCafe(); return; }
    this.clock(); const active = this.data.performance;
    if (!this._visible || !active || run !== this._performRun || this.data.view !== 'play' || this.data.demo) return;
    const allowed = active.kind === 'guest' ? cafePerformanceAllowed(this.data.cafe, this.data.mode, active.guest, active.purpose) : this.data.duetOpen && duetAllowed(this.data.cafe) && active.workEpoch === this.data.duetWorkEpoch;
    if (!allowed) { this.stopPerformance(); return; }
    const now = Date.now(), elapsed = now - active.startedAt, expected = Math.floor(elapsed / 900), length = active.kind === 'guest' ? active.beats.length : active.frames.length;
    if (now < active.observedAt || elapsed >= length * 900 || expected > active.index + 1) { this.stopPerformance(); return; }
    if (expected === active.index) { this.setData({ performance: { ...active, observedAt: now } }); return; }
    if (expected !== active.index + 1) { this.stopPerformance(); return; }
    const performance = { ...active, index: expected, observedAt: now };
    const next = performance.kind === 'guest' ? this.cuedBoard(this.data.cafe, performance.guest, 'perform', '', performance) : this.playerBoard(this.data.cafe, this.data.cues, performance);
    this.setData({ ...next, ...(performance.kind === 'duet' ? { duetResult: { workEpoch: performance.workEpoch, frame: performance.frames[expected] } } : {}) });
    this.performanceSound(performance);
  },
  cafeAction(e?: WechatMiniprogram.TouchEvent) {
    const retry = e?.currentTarget?.dataset;
    if (retry?.action === 'retry-storage') {
      if (this.data.storageUnavailable && (retry.cafeToken === this.data.cafeToken || retry.cafeToken === String(this.data.cafeToken))) this.retryStorage(e);
      return;
    }
    if (!this._visible) return;
    if (!this.validSession()) { this.invalidateCafe(); return; }
    this.clock(); if (!this._visible) return; const d = e?.currentTarget?.dataset;
    if (!d || (d.cafeToken !== this.data.cafeToken && d.cafeToken !== String(this.data.cafeToken))) return;
    const type = d.action;
    if (this.data.demo) {
      if (d.demoRun !== this.data.demoRun && d.demoRun !== String(this.data.demoRun)) return;
      if (type === 'close-demo') { this.stopDemo(); return; }
      if (d.demoControlEpoch !== this.data.demoControlEpoch && d.demoControlEpoch !== String(this.data.demoControlEpoch)) return;
      if (type === 'replay-demo') this.openDemo();
      if (type === 'next-demo') this.nextDemo();
      if (type === 'play-demo') this.playDemo();
      if (type === 'pause-demo') this.pauseDemo();
      return;
    }
    if (type === 'exit') { this.exit(); return; }
    if (this.data.view === 'rest') return;
    if (type === 'sound') {
      const soundEnabled = !this.data.soundEnabled;
      if (!soundEnabled) { this._performSoundRun = 0; ++this._audioOptionEpoch; }
      this._audio?.setEnabled(soundEnabled); const saved = patchState({ soundEnabled });
      this.setData({ soundEnabled, soundMessage: saved ? soundEnabled ? '游戏屋共用的本机声音设置；下次主动开演时有声音。' : '声音已关，继续看图也能玩。' : '本次声音设置已生效，下次可能需重新设置。' });
      return;
    }
    if (type === 'demo') { this.openDemo(); return; }
    if (type === 'demo-create') { if (this.data.view === 'guide') this.openDemo('duet'); return; }
    if (type === 'mode') {
      if (this.data.view !== 'guide' || (d.mode !== 'picture' && d.mode !== 'mystery') || d.mode === this.data.mode) return;
      this.stopDemo(); this.setData({ ...board(this.data.cafe, emptyCues(), null, d.mode), notice: '', cafeToken: ++this._epoch }); return;
    }
    if (type === 'begin' || type === 'begin-create') {
      if (this.data.view === 'guide') { this.setData({ view: 'play', duetOpen: type === 'begin-create', duetPresentation: 'draft', notice: '', cafeToken: ++this._epoch }); this.setData(this.playerBoard(this.data.cafe), scroll); } return;
    }
    if (this.data.view !== 'play' && !(type === 'role' && this.data.view === 'guide')) return;
    if (type === 'duet') {
      if (this.data.view !== 'play' || !duetAllowed(this.data.cafe)) return;
      this.stopPerformance(); this.clearDuet(); this.setData({ duetOpen: !this.data.duetOpen, cafeToken: ++this._epoch, notice: '' }); this.setData(this.playerBoard(this.data.cafe), scroll); return;
    }
    if (type === 'duet-add') {
      if (!this.data.duetOpen || this.data.cafe.phase !== 'order' || (d.guest !== 'rabbit' && d.guest !== 'bear') || (d.workEpoch !== this.data.duetWorkEpoch && d.workEpoch !== String(this.data.duetWorkEpoch))) return;
      this.stopPerformance(); this.setData({ duetPresentation: 'draft', duetTarget: null, cafeToken: ++this._epoch, notice: '' });
      this.setData(this.playerBoard(reduceCafe(this.data.cafe, { type: 'select', guest: d.guest }))); return;
    }
    if (type === 'duet-scene' || type === 'pick-duet-part' || type === 'replace') {
      if (!this.data.duetOpen || this.data.cafe.phase !== 'order' || (d.workEpoch !== this.data.duetWorkEpoch && d.workEpoch !== String(this.data.duetWorkEpoch))) return;
      const scenes = cafeDuetDraftScenes(this.data.cafe.orders);
      const index = scenes.findIndex(s => d.sceneIndex === s.index || d.sceneIndex === String(s.index));
      const currentIndex = this.data.duetPresentation === 'actual' ? this.data.duetFrame?.scene.index : this.data.duetSceneIndex;
      if (index < 0 || (type !== 'duet-scene' && index !== currentIndex)) return;
      if (type === 'duet-scene') {
        this.stopPerformance(); this.setData({ duetPresentation: 'draft', duetSceneIndex: index, duetTarget: null, cafeToken: ++this._epoch, notice: '' }); this.setData(this.playerBoard(this.data.cafe)); return;
      }
      if (d.guest !== 'rabbit' && d.guest !== 'bear') return;
      const guest: GuestId = d.guest, food = scenes[index][guest] === 'round' ? 'apple' : scenes[index][guest] === 'roof' ? 'strawberry' : '';
      if (!food || this.data.cafe.orders[guest][food] < 1) return;
      if (type === 'pick-duet-part') {
        if (d.food !== food) return;
        this.stopPerformance(); this.setData({ duetPresentation: 'draft', duetSceneIndex: index, duetTarget: { guest, food, workEpoch: this.data.duetWorkEpoch }, cafeToken: ++this._epoch, notice: '' }); this.setData(this.playerBoard(this.data.cafe)); return;
      }
      const target = this.data.duetTarget;
      if (!target || target.workEpoch !== this.data.duetWorkEpoch || target.guest !== guest || target.food !== food || d.from !== food || (d.to !== 'apple' && d.to !== 'strawberry')) return;
      const next = reduceCafe(this.data.cafe, { type: 'replace', guest, from: food, to: d.to }); if (next === this.data.cafe) return;
      this.clearDuet(); this.setData({ ...this.playerBoard(next), cafeToken: ++this._epoch, notice: '' }); return;
    }
    if (type === 'play-duet' || type === 'stop-duet') {
      if (this.data.view !== 'play' || !this.data.duetOpen || !duetAllowed(this.data.cafe) || (d.performRun !== this.data.performRun && d.performRun !== String(this.data.performRun))) return;
      if (type === 'play-duet') this.startDuet();
      else if (this.data.performance?.kind === 'duet') this.stopPerformance(true);
      return;
    }
    if (type === 'reveal') {
      if (this.data.view !== 'play' || (d.guest !== 'rabbit' && d.guest !== 'bear')) return;
      const guest: GuestId = d.guest;
      if (!cafeView(this.data.cafe, this.data.mode, this.data.revealed)[guest].canReveal) return;
      if (this.data.performance?.kind === 'guest' && this.data.performance.purpose === 'request' && this.data.performance.guest === guest) this.stopPerformance();
      const revealed = { ...this.data.revealed, [guest]: true };
      this.setData({ ...this.playerBoard(this.data.cafe, this.data.cues, this.data.performance, revealed), notice: friends.find(g => g.id === guest)!.name + '的订单揭开啦，可以照图继续做。', cafeToken: ++this._epoch }); return;
    }
    if (type === 'perform' || type === 'stop-perform') {
      if (this.data.view !== 'play' || (d.guest !== 'rabbit' && d.guest !== 'bear')) return;
      if (d.performRun !== this.data.performRun && d.performRun !== String(this.data.performRun)) return;
      const guest: GuestId = d.guest, play = cafePlay(this.data.cafe)[guest];
      if (type === 'stop-perform') {
        if (this.data.performance?.kind === 'guest' && this.data.performance.guest === guest && this.data.performance.run === this.data.performRun) this.stopPerformance(true);
        return;
      }
      const purpose: CafePurpose = play.canPerform ? 'result' : 'request';
      if (!cafePerformanceAllowed(this.data.cafe, this.data.mode, guest, purpose)) return;
      this.startPerformance(guest, purpose);
      return;
    }
    if (type === 'help' && this.data.mode !== 'picture') return;
    let action: CafeAction;
    if (type === 'role') {
      if (d.role !== 'child' && d.role !== 'family') return; action = { type, role: d.role };
    } else if (type === 'select' || type === 'serveGuest' || type === 'takeBack' || type === 'add' || type === 'remove') {
      if (d.guest !== 'rabbit' && d.guest !== 'bear') return; const guest: GuestId = d.guest;
      if (type === 'add' || type === 'remove') { if (d.food !== 'apple' && d.food !== 'strawberry') return; const food: FoodId = d.food; action = { type, guest, food }; }
      else action = { type, guest };
    } else if (type === 'commit' || type === 'start' || type === 'editOrder' || type === 'swap' || type === 'help') action = { type };
    else return;
    const previous = this.data.cafe, next = reduceCafe(previous, action), active = this.data.performance;
    if (active?.kind === 'guest' && active.purpose === 'request' && 'guest' in action && action.guest === active.guest) {
      const legalServe = type === 'serveGuest' && previous.phase === 'cook' && previous.selected === action.guest && previous.receipts[action.guest] !== 'received';
      if (legalServe || (previous !== next && (type === 'select' || type === 'add' || type === 'remove'))) this.stopPerformance();
    }
    if (previous === next) {
      if (this.data.mode === 'mystery' && type === 'serveGuest' && 'guest' in action && previous.phase === 'cook' && previous.selected === action.guest && previous.receipts[action.guest] !== 'received') {
        this.setData({ notice: this.data.revealed[action.guest] ? '看看这一单还差什么，盘里的点心可以改。' : '这盘再试试，可以再看表演或揭开这单。', cafeToken: ++this._epoch });
      }
      return;
    }
    if ((previous.phase === 'order' && ['add', 'remove', 'role'].includes(type)) || ['commit', 'start', 'editOrder', 'swap'].includes(type)) this.clearDuet(type === 'commit' || type === 'start');
    if (type === 'select' && previous.phase === 'order' && this.data.duetOpen) { this.stopPerformance(); this.setData({ duetTarget: null, duetPresentation: 'draft' }); }
    const revealed = ['commit', 'editOrder', 'swap'].includes(type) ? emptyRevealed() : { ...this.data.revealed };
    if (type === 'serveGuest' && 'guest' in action && next.receipts[action.guest] === 'received' && this.data.mode === 'mystery') revealed[action.guest] = true;
    if (['commit', 'start', 'editOrder', 'swap'].includes(type) || (type === 'takeBack' && 'guest' in action && this.data.performance?.kind === 'guest' && action.guest === this.data.performance.guest)) this.stopPerformance();
    const boundary = type !== 'add' && type !== 'remove';
    const name = 'guest' in action ? friends.find(g => g.id === action.guest)!.name : '';
    const notice = type === 'serveGuest' && 'guest' in action
      ? next.receipts[action.guest] === 'received' ? `${name}收到啦${next.phase === 'served' ? '，这一桌送到了！' : '，再看看另一位。'}` : this.data.mode === 'mystery' && !revealed[action.guest] ? '这盘再试试，可以再看表演或揭开这单。' : `看看${name}还差什么，盘里的点心可以改。` : '';
    let nextBoard = this.playerBoard(next, this.data.cues, this.data.performance, revealed);
    if (type === 'commit' || type === 'start' || type === 'editOrder' || type === 'swap') nextBoard = this.playerBoard(next, emptyCues(), null, revealed);
    else if ('guest' in action) {
      const guest = action.guest;
      if (type === 'takeBack') nextBoard = this.playerBoard(next, { ...this.data.cues, [guest]: [{ run: 0, kind: '', snackKey: '' }] }, this.data.performance, revealed);
      else if (type === 'serveGuest') nextBoard = this.cuedBoard(next, guest, next.receipts[guest] === 'received' ? 'received' : 'retry', '', undefined, revealed);
      else if (type === 'select' || type === 'add' || type === 'remove') {
        const key = type === 'add' && 'food' in action ? action.food + ((next.phase === 'order' ? next.orders : next.plates)[guest][action.food] - 1) : '';
        nextBoard = this.cuedBoard(next, guest, type, key, undefined, revealed);
      }
    }
    this.setData({ ...nextBoard, notice, cafeToken: boundary ? ++this._epoch : this._epoch }, previous.phase !== next.phase ? scroll : undefined);
  },
  playerBoard(cafe: CafeState, cues: Cues = emptyCues(), performance: Performance | null = null, revealed?: CafeRevealed) {
    const frame = this.data.duetOpen && duetAllowed(cafe) ? performance?.kind === 'duet' && performance.workEpoch === this.data.duetWorkEpoch ? performance.frames[performance.index] : this.data.duetResult?.workEpoch === this.data.duetWorkEpoch ? this.data.duetResult.frame : null : null;
    const visible = this.data.duetOpen && duetAllowed(cafe), editing = visible && cafe.phase === 'order';
    const draft = editing && this.data.duetPresentation === 'draft';
    const editor = duetEditor(cafe, !draft && frame ? frame.scene.index : this.data.duetSceneIndex, this.data.duetTarget);
    const preview = draft ? editor.duetDrafts[editor.duetSceneIndex] : null;
    return { ...board(cafe, cues, performance, this.data.mode, revealed ?? this.data.revealed), ...duetPicture(frame, performance?.kind === 'duet', performance?.run ?? this._performRun),
      ...(editing ? editor : duetEditor(createCafe(), 0, null)),
      ...(draft ? { duetFrame: null, duetPlaying: false, duetNodes: preview?.duetNodes ?? [], duetCaption: preview?.duetCaption ?? '给两位选水果，看看会搭什么' } : {}),
      duetLabel: visible ? draft ? '这桌草图' : performance?.kind === 'duet' ? '正在搭' : '刚才演到' : '' };
  },
  cuedBoard(cafe: CafeState, guest: GuestId, kind: CueKind, snackKey = '', performance?: Performance | null, revealed?: CafeRevealed) {
    const cues: Cues = { ...this.data.cues, [guest]: [{ run: ++this._cueRun, kind, snackKey }] };
    return this.playerBoard(cafe, cues, performance === undefined ? this.data.performance : performance, revealed);
  },
  clearDemoClock() {
    ++this._demoClockRun;
    if (this._demoTimer) clearInterval(this._demoTimer); this._demoTimer = null;
  },
  openDemo(requested?: 'duet') {
    if (!this._visible || this.data.view === 'rest' || (requested && this.data.view !== 'guide')) return;
    const kind = this.data.demo ? this.data.demoKind : requested ?? (this.data.duetOpen ? 'duet' : 'shop');
    this.stopDemo(); const run = ++this._demoRun, frames = kind === 'duet' ? duetDemonstration : this.data.mode === 'mystery' ? mysteryDemonstration : demonstration;
    this.setData({ demoKind: kind, demo: true, demoPlaying: false, demoFinished: false, demoFrame: 0, demoRun: run, demoControlEpoch: ++this._demoControlEpoch, demoTotal: frames.length, demoBoard: frames[0], cafeToken: ++this._epoch });
  },
  nextDemo() {
    if (!this._visible || !this.data.demo || this.data.demoPlaying || this.data.demoFinished || this.data.view === 'rest') return;
    this.clearDemoClock(); const frames = this.data.demoKind === 'duet' ? duetDemonstration : this.data.mode === 'mystery' ? mysteryDemonstration : demonstration;
    const next = Math.min(this.data.demoFrame + 1, frames.length - 1);
    this.setData({ demoFrame: next, demoBoard: frames[next], demoFinished: next === frames.length - 1, demoControlEpoch: ++this._demoControlEpoch });
  },
  pauseDemo() {
    if (!this._visible || !this.data.demo || !this.data.demoPlaying || this.data.demoFinished || this.data.view === 'rest') return;
    this.clearDemoClock();
    this.setData({ demoPlaying: false, demoFinished: this.data.demoFrame === this.data.demoTotal - 1, demoControlEpoch: ++this._demoControlEpoch });
  },
  playDemo() {
    if (!this._visible || !this.data.demo || this.data.demoPlaying || this.data.demoFinished || this.data.view === 'rest') return;
    this.clearDemoClock(); const run = this._demoRun, clock = this._demoClockRun, show = this._clockRun;
    const frames = this.data.demoKind === 'duet' ? duetDemonstration : this.data.mode === 'mystery' ? mysteryDemonstration : demonstration;
    let lastSampleAt = Date.now(); this._demoObservedAt = lastSampleAt;
    this.setData({ demoPlaying: true, demoControlEpoch: ++this._demoControlEpoch });
    const current = () => this._visible && run === this._demoRun && clock === this._demoClockRun && show === this._clockRun && this.data.demo && this.data.demoPlaying;
    this._demoTimer = setInterval(() => {
      if (!current()) return; this.clock();
      if (!current() || this.data.view === 'rest') return;
      const now = Date.now(); if (now < lastSampleAt) { this.pauseDemo(); return; } lastSampleAt = now;
      if (now - this._demoObservedAt < 900) return;
      this._demoObservedAt = now; const next = this.data.demoFrame + 1;
      if (next >= frames.length) { this.clearDemoClock(); this.setData({ demoFinished: true, demoPlaying: false }); return; }
      this.setData({ demoFrame: next, demoBoard: frames[next] });
    }, 900);
  },
  stopDemo() {
    this.stopPerformance(); this.clearDemoClock(); this._demoRun++;
    this.setData({ ...this.playerBoard(this.data.cafe), demo: false, demoPlaying: false, demoFinished: false, demoControlEpoch: ++this._demoControlEpoch, cafeToken: ++this._epoch });
  },
  holdDemo() {},
  exit() {
    this.pausePage(); const run = this._clockRun, clear = this._clearEpoch;
    const current = () => {
      if (clear !== familyClearEpoch() || clear !== this._clearEpoch) { this.invalidateCafe(); return false; }
      if (!this._shown || this._shownEpoch !== familyClearEpoch() || run !== this._clockRun || this._visible) return false;
      if (clear !== familyClearEpoch() || clear !== this._clearEpoch || !this.validSession(true)) { this.invalidateCafe(); return false; }
      return true;
    };
    const restore = () => { if (current()) this.resumeStorage(); };
    const home = () => { if (!current()) return; try { wx.reLaunch({ url: '/pages/family-home/family-home', fail: restore }); } catch { restore(); } };
    try { wx.navigateBack({ fail: home }); } catch { home(); }
  },
  onShareAppMessage() { return { title: '一起长大 · 家庭游戏屋', path: '/pages/family-home/family-home' }; },
});
