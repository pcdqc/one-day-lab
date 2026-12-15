import { newRadio, radioAction, skies, places } from "./mood-radio.ts";
import { reviewed, catalog, knowledgeAtlasUrl, readFamilySnapshot, readStateChecked, patchState, childBudget, addSticker, goHome, familyClearEpoch } from "../../lib/family.ts";
import { createMotion, reduceMotion, motionFrame, motionActor, type MotionState, type MotionAction, type MoveId } from "../../../../packages/family/motion.ts";
import { createMotionAudio, type MotionAudio } from "../../../../packages/family/motion-audio.ts";
const missions = [
  { id: "snack", title: "分点心", icon: "🍎", detail: "孩子分一分，大人跟着学", tasks: ["c1", "c2"] },
  { id: "motion", title: "动作火车", icon: "🚂", detail: "编动作、听节拍，再补一节", tasks: ["c3", "c4"] },
  { id: "find", title: "找一找", icon: "🏡", detail: "你选我找，再交换角色", tasks: ["c5", "c6"] },
];
function taskAt(mission: typeof missions[number], index: number) {
  return catalog.coop.find(task => task.id === mission.tasks[index])!;
}
function optionsFor(task: typeof catalog.coop[number]) {
  return task.options.map((label, index) => ({ label, index }));
}
function snackBoard(task: typeof catalog.coop[number]) {
  const total = task.id === "c1" ? Number(task.options[task.answer]) : 0;
  return {
    plates: ["🐻", "🐰", "🐱", "🐼", "🦊"].slice(0, total).map((face, id) => ({ id, face, count: 0, apples: "" })),
    remaining: total, basket: "🍎".repeat(total), snackHint: false,
  };
}
const motionChoices = [
  { id: "clap", icon: "👏", label: "拍拍手" },
  { id: "wave", icon: "👋", label: "挥挥手" },
  { id: "palms", icon: "🤲", label: "摊开手" },
];
function moveCard(id: MoveId | null) { return motionChoices.find(move => move.id === id) ?? null; }
function motionBoard(motion: MotionState = createMotion()) {
  const frame = motionFrame(motion);
  const position = ["playing", "paused", "finished"].includes(motion.phase) ? motion.cursor : -1;
  const current = moveCard(frame[position]?.move ?? null);
  const selected = moveCard(motion.moves[motion.slot]);
  const gapIndex = motion.challenge?.gap ?? -1;
  const restored = motion.challenge?.status === "right";
  const skipped = motion.challenge?.status === "skipped";
  const recovered = restored ? moveCard(frame[motion.length + gapIndex]?.move ?? null) : null;
  const stage = motion.phase === "edit"
    ? { kind: "edit", icon: selected?.icon ?? "＋", label: `第${motion.slot + 1}节 · ${selected?.label ?? "选个动作"}` }
    : motion.challenge
      ? { kind: restored ? "restored" : skipped ? "skipped" : "gap", icon: recovered?.icon ?? "？", label: restored ? `第${gapIndex + 1}节补回了 · ${recovered?.label}` : skipped ? "这轮先过，缺口留在这里" : `补回第二组第${gapIndex + 1}节` }
      : motion.phase === "finished"
        ? { kind: "arrived", icon: "🚉", label: "你们的动作火车到站啦" }
        : { kind: "beat", icon: current?.icon ?? "＋", label: `第${position + 1}/${motion.length * 2}拍 · ${current?.label ?? "看车厢"}` };
  const pose: MoveId | 'neutral' = motion.phase === 'edit' ? motion.moves[motion.slot] ?? 'neutral'
    : motion.challenge ? restored ? frame[motion.length + gapIndex]?.move ?? 'neutral' : 'neutral'
    : motion.phase === 'finished' ? 'neutral' : frame[position]?.move ?? 'neutral';
  return {
    motion,
    motionReady: motion.moves.every(move => move !== null),
    motionSlots: motion.moves.map((id, index) => ({ index, icon: moveCard(id)?.icon ?? "＋", label: moveCard(id)?.label ?? "还没选动作", actor: motionActor(motion, index) === "adult" ? "大人" : "孩子" })),
    motionGroups: [0, 1].map(group => ({ index: group, beats: frame.filter(beat => beat.group === group).map(beat => ({ ...beat, icon: moveCard(beat.move)?.icon ?? "？", label: moveCard(beat.move)?.label ?? "缺一节" })) })),
    motionStage: { ...stage, pose, position, gapIndex, pulse: motion.phase === "playing" && position >= 0 ? position % 2 === 0 ? "a" : "b" : "" },
    motionCurrent: motion.cursor >= 0 ? moveCard(frame[motion.cursor]?.move ?? null) : null,
    motionActor: motionActor(motion, motion.slot) === "adult" ? "大人" : "孩子",
    motionChallengeMessage: motion.challenge?.status === "wrong" ? "看看第一组同一节，再选一次。" : motion.challenge?.status === "right" ? "补回来了！这只是屏幕上的小挑战。" : motion.challenge?.status === "skipped" ? "这轮先过，换人再编也可以。" : "第二组少了一节，选哪个动作？",
  };
}
const demoFrames = [
  { line: "大人先点一个动作", icons: "＋　＋", move: null },
  { line: "再交给孩子选", icons: "👋　＋", move: null },
  { line: "第1拍 · 挥挥手", icons: "👋", move: "wave" },
  { line: "第2拍 · 拍拍手", icons: "👏", move: "clap" },
  { line: "第3拍 · 挥挥手", icons: "👋", move: "wave" },
  { line: "第4拍 · 拍拍手", icons: "👏", move: "clap" },
  { line: "对照第一组，补回空的一节", icons: "👋 👏　👋 ？", move: null },
  { line: "选拍拍手，补回来了", icons: "👋 👏　👋 👏", move: null },
  // Keep the completed pattern visible for two 900ms frames.
  { line: "选拍拍手，补回来了", icons: "👋 👏　👋 👏", move: null },
] as const;
function integer(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) ? value : typeof value === "string" && /^(0|[1-9][0-9]*)$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : NaN;
}
const findShapes = [
  { id: "circle", icon: "○", label: "圆形" },
  { id: "square", icon: "□", label: "正方形" },
  { id: "triangle", icon: "△", label: "三角形" },
  { id: "rectangle", icon: "▭", label: "长方形" },
];
type FindRole = "孩子" | "大人";
type FindPhase = "pick" | "search" | "confirm" | "result";
function findBoard(selector: FindRole = "孩子") {
  return {
    findSelector: selector,
    findSeeker: selector === "孩子" ? "大人" as const : "孩子" as const,
    findPhase: "pick" as FindPhase,
    findTarget: null as typeof findShapes[number] | null,
    findFound: false,
  };
}
Page({
  _pendingMotion: false,
  _pendingRadio: false,
  _timer: null as ReturnType<typeof setInterval> | null,
  _visible: false,
  _clockRun: 0,
  _clearEpoch: familyClearEpoch(),
  _motionToken: 0,
  _motionOptionsEpoch: 0,
  _playEpoch: 0,
  _demoEpoch: 0,
  _motionTimer: null as ReturnType<typeof setInterval> | null,
  _demoTimer: null as ReturnType<typeof setInterval> | null,
  _audio: null as MotionAudio | null,
  _audioInterruption: null as (() => void) | null,
  _challengeCount: 0,
  _configuredAudioRun: -1,
  _audioOptionEpoch: 0,
  data: { reviewed, radio: newRadio(), radioToken: 0, radioLarge: false, skies, places, storageUnavailable: false, storageToken: 0, rewardPending: false,
    missions, mission: missions[0], view: "menu", index: 0, rest: false,
    task: taskAt(missions[0], 0), options: optionsFor(taskAt(missions[0], 0)),
    feedback: "", correct: false,
    ...snackBoard(taskAt(missions[0], 0)),
    motionChoices, ...motionBoard(),
    motionToken: 0, motionOptionsOpen: false, motionOptionsEpoch: 0,
    soundEnabled: false, soundMessage: "", motionDemo: false,
    motionDemoFrame: 0, motionDemoLine: "", motionDemoIcons: "",
    findShapes, ...findBoard(),
  },
  countsPlayTime() {
    return this.data.view === "radio" ? this.data.radio.phase !== "end" : ["handoff", "play"].includes(this.data.view);
  },
  openSkyKnowledge() {
    const map: Record<string, string> = {
      sun: "sci-shadow-length",
      cloud: "idiom-bo-yun-jian-ri",
      rain: "sci-cloud-to-rain",
      wind: "sci-how-wind-blows",
    };
    const id = map[this.data.radio.skyId] ?? "emo-weather-name";
    wx.navigateTo({ url: `${knowledgeAtlasUrl}?id=${encodeURIComponent(id)}` });
  },
  playRadioCue(kind: "tune" | "onair" | "echo") {
    if (!this._visible || !this.data.soundEnabled || !this._audio) return;
    const run = ++this._playEpoch;
    try {
      this._audio.setEnabled(true);
      this._audio.start(run);
      const move: MoveId = kind === "echo" ? "palms" : kind === "onair" ? "clap" : "wave";
      this._audio.beat(move, run);
    } catch { /* audio cue is purely optional */ }
  },
  radioTap(e: WechatMiniprogram.TouchEvent) {
    const { token, action, choice } = e.currentTarget.dataset;
    if (!this._visible || !this.clock() || this.data.rest || String(token) !== String(this.data.radioToken)) return;
    if (action === "open" && this.data.view === "menu" && !this.data.rewardPending) {
      this.scene({ view: "radio", radio: newRadio(), radioToken: this.data.radioToken + 1 });
    } else if (this.data.view === "radio") {
      if (action === "sound") {
        const soundEnabled = !this.data.soundEnabled;
        this._audio?.setEnabled(soundEnabled);
        this.setData({ soundEnabled });
        patchState({ soundEnabled });
        if (soundEnabled) this.playRadioCue("tune");
        return;
      }
      if (action === "leave" || (action === "finish" && this.data.radio.phase === "end")) {
        this.scene({ view: "menu", radio: newRadio(), radioToken: this.data.radioToken + 1 });
        if (action === "finish") wx.reLaunch({ url: "/pages/family-home/family-home" });
      } else {
        const next = radioAction(this.data.radio, action, choice);
        if (!next) return;
        if (action === "tune" || action === "sky" || action === "shuffle") this.playRadioCue("tune");
        else if (action === "tell") this.playRadioCue("onair");
        else if (action === "echo" || action === "heard") this.playRadioCue("echo");
        if (next.phase === this.data.radio.phase) this.setData({ radio: next });
        else this.scene({ radio: next, radioToken: this.data.radioToken + 1 });
      }
    } else return;
    this.clock();
  },
  validSession(settleHidden = false) { if ((!this._shown || !this._visible) && !settleHidden) return false; if (this._clearEpoch !== familyClearEpoch()) return false; const snapshot = this.snapshot(this._visible && this.countsPlayTime() && !this.data.rest); return !!snapshot && !this.data.storageUnavailable && this._clearEpoch === snapshot.epoch && snapshot.state.playReady; },
  invalidateTeam() {
    if (this.data.storageUnavailable && this._clearEpoch === familyClearEpoch()) return;
    this._visible = false; ++this._clockRun;
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
    this.haltMotion(); this.removeAudioListener(); this._audio?.setEnabled(false);
    this._pendingMotion = false; this._pendingRadio = false; this._challengeCount = 0; this._configuredAudioRun = -1; ++this._audioOptionEpoch;
    const task = taskAt(missions[0], 0);
    this.setData({ radio: newRadio(), radioToken: this.data.radioToken + 1, rewardPending: false, mission: missions[0], task, index: 0, options: optionsFor(task), view: "menu", rest: false,
      ...snackBoard(task), ...motionBoard(), ...findBoard(), correct: false, feedback: "", soundEnabled: false, soundMessage: "" });
  },
  scene(values: Record<string, unknown>) {
    this.haltMotion();
    const show = this._clockRun, clear = this._clearEpoch, token = this.data.motionToken;
    this.setData(values, () => {
      if (this._visible && show === this._clockRun && clear === this._clearEpoch && token === this.data.motionToken && this.validSession())
        wx.pageScrollTo({ scrollTop: 0, duration: 0 });
    });
  },
  _shown: false, _shownEpoch: -1, _storageToken: 0,
  rotateStorageToken() { ++this._storageToken; if (this.data.storageUnavailable) this.setData({ storageToken: this._storageToken }); },
  permission() {
    const result = readStateChecked();
    if (!result.ok) { this.storageFailed(); return null; }
    return result;
  },
  snapshot(active = false) {
    const permission = this.permission(); if (!permission) return null;
    if (!permission.state.playReady) { this.invalidateTeam(); return null; }
    const result = readFamilySnapshot(active);
    if (!result.ok) { this.storageFailed(); return null; }
    if (!result.state.playReady) { this.invalidateTeam(); return null; }
    return result;
  },
  storageFailed() {
    if (this.data.storageUnavailable) return;
    this.rotateStorageToken(); this.setData({ radioToken: this.data.radioToken + 1, storageUnavailable: true, storageToken: this._storageToken }); this._visible = false; this._clockRun++;
    if (this._timer) clearInterval(this._timer); this._timer = null;
    this.haltMotion(); this.removeAudioListener(); this._audio?.setEnabled(false);
  },
  retryStorage(e?: WechatMiniprogram.TouchEvent) {
    const token = e?.currentTarget?.dataset?.storageToken;
    if (!this._shown || this._shownEpoch !== familyClearEpoch() || !this.data.storageUnavailable
      || (token !== this.data.storageToken && token !== String(this.data.storageToken))) return;
    this.rotateStorageToken(); this.resumeStorage();
  },
  retryReward() {
    if (!this._visible || !this.data.rewardPending || !this.clock() || this.data.rest) return;
    if (!addSticker("team")) { this.setData({ feedback: "贴纸未保存，请重试。" }); this.snapshot(false); return; }
    childBudget(false); this.scene({ view: "done", rewardPending: false, ...motionBoard() });
  },
  onLoad(q: Record<string, string | undefined> = {}) {
    this._clearEpoch = familyClearEpoch();
    this._pendingMotion = q.activity === "motion";
    this._pendingRadio = q.activity === "radio";
  },
  onShow() {
    this._shown = true; this._shownEpoch = familyClearEpoch(); this.rotateStorageToken(); this.resumeStorage();
  },
  resumeStorage() {
    if (!this._shown || this._shownEpoch !== familyClearEpoch()) return;
    if (this._clearEpoch !== familyClearEpoch()) { this.invalidateTeam(); this._clearEpoch = familyClearEpoch(); }
    this.haltMotion();
    this.removeAudioListener();
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
    this._clockRun++;
    this._visible = false;
    const permission = this.permission(); if (!permission) return;
    this.setData({ storageUnavailable: false });
    const state = permission.state;
    if (!state.playReady) {
      const pendingMotion = this._pendingMotion;
      const pendingRadio = this._pendingRadio;
      this.invalidateTeam();
      const notResting = permission.state.budget.restUntil <= Date.now();
      const activity = notResting ? (pendingMotion ? "&activity=motion" : pendingRadio ? "&activity=radio" : "") : "";
      wx.reLaunch({ url: "/pages/family-home/family-home?prepare=1&destination=team" + activity });
      return;
    }
    const snapshot = this.snapshot(false); if (!snapshot) return;
    const soundEnabled = snapshot.state.soundEnabled;
    this.setData({ radioLarge: snapshot.state.large, soundEnabled, soundMessage: "" }); this._audio?.setEnabled(soundEnabled);
    this._audio ??= createMotionAudio({
      createContext: () => {
        if (!this._visible) throw Error("Inactive team audio");
        if (!this.validSession()) { this.invalidateTeam(); throw Error("Inactive team audio"); }
        const run = this._playEpoch;
        if (run !== this._configuredAudioRun && typeof wx.setInnerAudioOption === "function") {
          this._configuredAudioRun = run;
          const optionEpoch = ++this._audioOptionEpoch;
          wx.setInnerAudioOption({ obeyMuteSwitch: true, fail: () => {
            if (!this._visible || run !== this._playEpoch || optionEpoch !== this._audioOptionEpoch || !this.data.soundEnabled) return;
            if (!this.validSession()) { this.invalidateTeam(); return; }
            this._audio?.stop();
            this.setData({ soundMessage: "声音暂不可用，可以继续看图玩。" });
          } });
        }
        const context = wx.createInnerAudioContext();
        if (!this._visible || run !== this._playEpoch || !this.validSession()) {
          try { context.stop(); } catch { /* obsolete native context */ }
          try { context.destroy(); } catch { /* obsolete native context */ }
          if (this._visible && !this.validSession()) this.invalidateTeam();
          throw Error("Obsolete team audio");
        }
        return context;
      },
      onFailure: run => {
        if (!this._visible || run !== this._playEpoch) return;
        if (!this.validSession()) { this.invalidateTeam(); return; }
        if (!this.data.rest) this.setData({ soundMessage: "声音暂不可用，可以继续看图玩。" });
      },
    });
    this._audio.setEnabled(soundEnabled);
    this._visible = true;
    const showRun = this._clockRun;
    this._audioInterruption = () => {
      if (!this._visible || showRun !== this._clockRun) return;
      if (!this.validSession()) { this.invalidateTeam(); return; }
      this.haltMotion();
      this.setData({ soundMessage: "播放暂停，准备好再点播放。" });
    };
    try {
      if (typeof wx.onAudioInterruptionBegin === "function") wx.onAudioInterruptionBegin(this._audioInterruption);
    } catch { this.setData({ soundMessage: "声音中断提示不可用，可随时关声音。" }); }
    const pendingMotion = this._pendingMotion;
    const pendingRadio = this._pendingRadio;
    this._pendingMotion = false;
    this._pendingRadio = false;
    if (!this.clock()) return;
    if (pendingMotion && !this.data.rest && this.data.view === "menu") this.selectMission("motion", "motion-edit");
    else if (pendingRadio && !this.data.rest && this.data.view === "menu" && !this.data.rewardPending) {
      this.scene({ view: "radio", radio: newRadio(), radioToken: this.data.radioToken + 1 });
      this.clock();
    }
    if (!this._timer) {
      const run = this._clockRun;
      this._timer = setInterval(() => {
        if (this._visible && run === this._clockRun) this.clock();
      }, 1000);
    }
  },
  onHide() {
    this._shown = false; this.setData({ radioToken: this.data.radioToken + 1 }); this.rotateStorageToken(); this.pausePage();
  },
  pausePage() {
    const wasVisible = this._visible;
    this._visible = false;
    this._clockRun++;
    this.haltMotion();
    this.removeAudioListener();
    // Hiding can itself exhaust the budget. Clear the scene now so an entire
    // rest period spent in the background cannot leave an old report alive.
    if (wasVisible) this.clock(true);
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
  },
  onUnload() { this.onHide(); this._audio?.destroy(); this._audio = null; },
  clock(settleHidden = false): boolean {
    if (!this._visible && !settleHidden) return false;
    if (this._clearEpoch !== familyClearEpoch()) { this.invalidateTeam(); return false; }
    const snapshot = this.snapshot(this._visible && this.countsPlayTime() && !this.data.rest); if (!snapshot) return false;
    if (this._clearEpoch !== snapshot.epoch || !snapshot.state.playReady) { this.invalidateTeam(); return false; }
    const b = snapshot.budget;
    const rest = b.restUntil > Date.now();
    if (rest !== this.data.rest) {
      this.scene({ rest, view: "menu", radio: newRadio(), radioToken: this.data.radioToken + 1, ...motionBoard(), ...findBoard(), correct: false, feedback: "" });
    }
    if (!this.validSession(settleHidden)) { this.invalidateTeam(); return false; }
    return true;
  },
  select(e: WechatMiniprogram.TouchEvent) {
    this.selectMission(e.currentTarget.dataset.id);
  },
  selectMission(id: unknown, entry: "handoff" | "motion-edit" = "handoff") {
    if (!this._visible) return;
    if (!this.clock()) return;
    if (this.data.rest) return;
    if (this.data.view === "radio") return;
    const mission = missions.find(item => item.id === id);
    if (!mission || (entry !== "handoff" && entry !== "motion-edit")) return;
    const direct = entry === "motion-edit";
    if (direct && (mission.id !== "motion" || this.data.view !== "menu")) return;
    const index = direct ? 1 : 0, task = taskAt(mission, index);
    this.scene({ rewardPending: false, mission, task, options: optionsFor(task), ...snackBoard(task), ...motionBoard(), ...findBoard(), index, view: direct ? "play" : "handoff", correct: false, feedback: "" });
    if (!this.validSession()) { this.invalidateTeam(); return; }
    if (!this.snapshot(true)) return;
  },
  start() {
    if (!this._visible) return;
    if (!this.clock()) return;
    if (this.data.rest || this.data.view !== "handoff") return;
    this.scene({ view: "play" });
  },
  choose(e: WechatMiniprogram.TouchEvent) {
    if (!this._visible) return;
    if (!this.clock()) return;
    if (this.data.correct || this.data.rest || this.data.view !== "play" || ["c1", "c4", "c5", "c6"].includes(this.data.task.id)) return;
    const index = Number(e.currentTarget.dataset.index);
    if (!Number.isInteger(index) || index < 0 || index >= this.data.task.options.length) return;
    const correct = index === this.data.task.answer;
    this.setData({ correct, feedback: correct ? this.data.task.feedback : "一起看看上面的参照，再试一次。也可以换个活动。" });
  },
  snackActive() {
    if (!this._visible) return false;
    if (!this.clock()) return false;
    return !this.data.rest && this.data.view === "play" && this.data.task.id === "c1";
  },
  moveSnack(e: WechatMiniprogram.TouchEvent) {
    if (!this.snackActive() || this.data.correct) return;
    const { index: raw, action } = e.currentTarget.dataset;
    const index = typeof raw === "number" || (typeof raw === "string" && /^\d+$/.test(raw)) ? Number(raw) : NaN;
    if (!Number.isInteger(index) || index < 0 || index >= this.data.plates.length || !["give", "take"].includes(action)) return;
    const plate = this.data.plates[index];
    if (action === "give" && !this.data.remaining) {
      this.setData({ feedback: "篮子空了。可以先点 − 取回一份。" });
      return;
    }
    if (action === "take" && !plate.count) return;
    const delta = action === "give" ? 1 : -1;
    const plates = this.data.plates.map(p => p.id === index ? { ...p, count: p.count + delta, apples: "🍎".repeat(p.count + delta) } : p);
    const remaining = this.data.remaining - delta;
    this.setData({ plates, remaining, basket: "🍎".repeat(remaining), feedback: "" });
  },
  checkSnack() {
    if (!this.snackActive() || this.data.correct) return;
    const correct = this.data.plates.every(p => p.count === 1) && this.data.remaining === 0;
    this.setData({ correct, feedback: correct ? "每位朋友一份，大家都有啦！" : this.data.remaining ? "还有苹果，看看谁的盘子空着。" : "多的取回，分给空盘子。" });
  },
  hintSnack() {
    if (!this.snackActive() || this.data.correct) return;
    this.setData({ snackHint: !this.data.snackHint });
  },
  resetSnack() {
    if (!this.snackActive()) return;
    this.setData({ ...snackBoard(this.data.task), correct: false, feedback: "" });
  },
  removeAudioListener() {
    const listener = this._audioInterruption;
    this._audioInterruption = null;
    try { if (listener && typeof wx.offAudioInterruptionBegin === "function") wx.offAudioInterruptionBegin(listener); } catch { /* playback is stopped independently */ }
  },
  motionUpdate(motion: MotionState, rotateToken = true) {
    this.setData({ ...motionBoard(motion), motionToken: rotateToken ? ++this._motionToken : this._motionToken });
  },
  haltMotion() {
    ++this._playEpoch;
    ++this._demoEpoch;
    if (this._motionTimer) clearInterval(this._motionTimer);
    if (this._demoTimer) clearInterval(this._demoTimer);
    this._motionTimer = this._demoTimer = null;
    this._audio?.stop();
    const motion = reduceMotion(this.data.motion, { type: "pause" });
    this.setData({ ...motionBoard(motion), motionDemo: false, motionToken: ++this._motionToken,
      motionOptionsOpen: false, motionOptionsEpoch: ++this._motionOptionsEpoch });
  },
  motionActive() {
    if (!this._visible) return false;
    if (!this.clock()) return false;
    return !this.data.rest && this.data.view === "play" && this.data.task.id === "c4";
  },
  playMotion() {
    const run = ++this._playEpoch;
    if (this._motionTimer) clearInterval(this._motionTimer);
    this._audio?.setEnabled(this.data.soundEnabled);
    this._audio?.start(run);
    if (!this._visible || run !== this._playEpoch || !this.validSession()) return;
    const first = this.data.motionCurrent;
    if (first) this._audio?.beat(first.id as MoveId, run);
    if (!this._visible || run !== this._playEpoch || !this.validSession()) return;
    this._motionTimer = setInterval(() => {
      if (run !== this._playEpoch || !this._visible || this.data.motionDemo) return;
      if (!this.motionActive() || this.data.correct || run !== this._playEpoch || this.data.motion.phase !== "playing") return;
      const motion = reduceMotion(this.data.motion, { type: "tick" });
      // A beat redraw keeps the same run's pause/mute/exit controls valid.
      this.motionUpdate(motion, false);
      if (motion.phase !== "playing") {
        this.haltMotion();
      } else if (this.data.motionCurrent) this._audio?.beat(this.data.motionCurrent.id as MoveId, run);
    }, 900);
  },
  openMotionDemo() {
    this.haltMotion();
    const epoch = ++this._demoEpoch, run = ++this._playEpoch;
    this.setData({ motionDemo: true, motionDemoFrame: 0, motionDemoLine: demoFrames[0].line, motionDemoIcons: demoFrames[0].icons });
    this._audio?.setEnabled(this.data.soundEnabled);
    this._audio?.start(run);
    if (!this._visible || run !== this._playEpoch || !this.validSession()) return;
    this._demoTimer = setInterval(() => {
      if (epoch !== this._demoEpoch || run !== this._playEpoch || !this._visible || !this.data.motionDemo) return;
      if (!this.motionActive() || epoch !== this._demoEpoch || this.data.correct) return;
      const index = this.data.motionDemoFrame + 1;
      if (index >= demoFrames.length) { this.haltMotion(); return; }
      const frame = demoFrames[index];
      this.setData({ motionDemoFrame: index, motionDemoLine: frame.line, motionDemoIcons: frame.icons });
      if (frame.move) this._audio?.beat(frame.move, run);
    }, 900);
  },
  holdMotionDemo() {},
  motionAction(e: WechatMiniprogram.TouchEvent) {
    if (!this._visible) return;
    if (!this.clock()) return;
    const data = e.currentTarget.dataset;
    if (this.data.rest || integer(data.motionToken) !== this.data.motionToken || this.data.mission.id !== "motion") return;
    const action = data.action;
    if (action === "direct" && this.data.task.id === "c3" && this.countsPlayTime()) {
      const task = taskAt(missions[1], 1);
      this.scene({ task, index: 1, options: optionsFor(task), ...motionBoard(), view: "play", correct: false, feedback: "" });
      return;
    }
    if (!this.motionActive()) return;
    // Disclosure has its own identity: opening it must not invalidate live
    // pause/mute/exit controls or stop audio. Hidden controls need both identities.
    const phase = this.data.motion.phase;
    const panelActions: Record<MotionState["phase"], readonly string[]> = {
      edit: this.data.motionReady ? ["length", "swap", "demo", "challenge", "step"] : ["length", "swap", "demo"],
      playing: [], paused: ["replay", "challenge", "demo"],
      finished: ["step", "demo"], challenge: ["edit", "demo"], "challenge-result": ["edit", "demo"],
    };
    if (action === "options") {
      if (this.data.correct || this.data.motionDemo || phase === "playing" || data.motionSource !== "toggle"
        || integer(data.motionOptionsEpoch) !== this.data.motionOptionsEpoch) return;
      this.setData({ motionOptionsOpen: !this.data.motionOptionsOpen, motionOptionsEpoch: ++this._motionOptionsEpoch });
      return;
    }
    if (data.motionSource === "options") {
      if (this.data.correct || this.data.motionDemo || !this.data.motionOptionsOpen
        || integer(data.motionOptionsEpoch) !== this.data.motionOptionsEpoch || !panelActions[phase].includes(action)) return;
    } else {
      if (data.motionSource !== undefined) return;
      const mainActions: Record<MotionState["phase"], readonly string[]> = {
        edit: ["pick", "slot", "play"], playing: ["pause"], paused: ["resume", "step", "slot"],
        finished: ["challenge", "swap", "slot"], challenge: ["answer", "hint", "skip"], "challenge-result": ["swap"],
      };
      const allowed = this.data.correct ? ["reset", "complete"] : mainActions[phase];
      if (!["sound", "end", "confirm", "close-demo"].includes(action) && !allowed.includes(action)) return;
    }
    if (action === "sound") {
      const soundEnabled = !this.data.soundEnabled;
      if (!soundEnabled) ++this._audioOptionEpoch;
      this._audio?.setEnabled(soundEnabled);
      if (!this._visible || !this.validSession()) { this.invalidateTeam(); return; }
      this.setData({ soundEnabled, soundMessage: soundEnabled ? "下次点播放时有声音。" : "声音已关，继续看图也能玩。" });
      if (!patchState({ soundEnabled })) this.setData({ soundMessage: "本次声音设置已生效，但未保存，可重试。" });
      return;
    }
    if (action === "close-demo" && this.data.motionDemo) { this.haltMotion(); return; }
    if (this.data.motionDemo) return;
    if (action === "end") { this.menu(); return; }
    if (this.data.correct) {
      if (action === "reset") { this.haltMotion(); this.setData({ ...motionBoard(), correct: false, feedback: "" }); }
      if (action === "complete") this.next(e);
      return;
    }
    if (action === "demo") { this.openMotionDemo(); return; }
    if (action === "confirm") {
      if (!this.data.motionReady) return;
      this.haltMotion();
      this.setData({ correct: true, feedback: this.data.task.feedback });
      return;
    }
    const state = this.data.motion;
    let event: MotionAction;
    if (action === "pick" || action === "answer") {
      const move = motionChoices.find(item => item.id === data.move)?.id as MoveId | undefined;
      if (!move) return;
      event = { type: action, move };
    } else if (action === "slot") {
      const index = integer(data.index);
      if (index < 0 || index >= state.length || !Number.isInteger(index)) return;
      const editable = state.phase === "paused" || state.phase === "finished" ? reduceMotion(state, { type: "edit" }) : state;
      const motion = reduceMotion(editable, { type: "slot", index });
      if (motion === state) return;
      this.haltMotion(); this.motionUpdate(motion);
      return;
    } else if (action === "length") {
      const value = integer(data.value);
      if (value !== 2 && value !== 3) return;
      event = { type: "length", value };
    } else if (action === "challenge") event = { type: "challenge", gap: this._challengeCount % state.length };
    else if (["play", "pause", "resume", "replay", "step", "hint", "skip", "edit", "swap"].includes(action))
      event = { type: action as "play" | "pause" | "resume" | "replay" | "step" | "hint" | "skip" | "edit" | "swap" };
    else return;
    const motion = reduceMotion(state, event);
    if (motion === state) return;
    this.haltMotion();
    this.motionUpdate(motion);
    if (event.type === "challenge") this._challengeCount++;
    if (motion.phase === "playing") this.playMotion();
  },
  findActive(phases: FindPhase[]) {
    if (!this._visible) return false;
    if (!this.clock()) return false;
    return !this.data.rest && this.data.view === "play"
      && this.data.mission.id === "find" && ["c5", "c6"].includes(this.data.task.id)
      && phases.includes(this.data.findPhase);
  },
  pickFind(e: WechatMiniprogram.TouchEvent) {
    if (!this.findActive(["pick"])) return;
    const findTarget = findShapes.find(shape => shape.id === e.currentTarget.dataset.id);
    if (!findTarget) return;
    this.scene({ findTarget, findPhase: "search", correct: false, feedback: "" });
  },
  changeFind() {
    if (!this.findActive(["search", "confirm", "result"])) return;
    this.scene({ ...findBoard(this.data.findSelector), correct: false, feedback: "" });
  },
  swapFind() {
    if (!this.findActive(["pick", "search", "confirm", "result"])) return;
    this.scene({ ...findBoard(this.data.findSeeker), correct: false, feedback: "" });
  },
  showFind() {
    if (!this.findActive(["search"]) || !this.data.findTarget) return;
    this.scene({ findPhase: "confirm" });
  },
  confirmFind(e: WechatMiniprogram.TouchEvent) {
    const found = e.currentTarget.dataset.outcome === "found";
    if (!found && e.currentTarget.dataset.outcome !== "skip") return;
    if (!this.findActive(found ? ["confirm"] : ["search", "confirm"]) || !this.data.findTarget) return;
    // This records the family's report, never a claim of sensing an offline action.
    this.scene({
      findPhase: "result", findFound: found, correct: true,
      feedback: found ? "你们确认找到了一个像的形状。" : "没找到也没关系，这轮先到这里。",
    });
  },
  next(e?: WechatMiniprogram.TouchEvent) {
    if (!this._visible) return;
    if (!this.clock()) return;
    if (this.data.rest || this.data.view !== "play" || !this.data.correct) return;
    if (this.data.task.id === "c4" && (!e || integer(e.currentTarget.dataset.motionToken) !== this.data.motionToken || this.data.motionDemo)) return;
    if (this.data.mission.id === "find" && this.data.findPhase !== "result") return;
    const index = this.data.index + 1;
    if (index >= this.data.mission.tasks.length) {
      if (!addSticker("team")) { this.setData({ rewardPending: true, feedback: "这一轮玩好了，贴纸未保存，请重试。" }); this.snapshot(false); return; }
      childBudget(false);
      this.scene({ view: "done", rewardPending: false, ...motionBoard() });
      return;
    }
    const task = taskAt(this.data.mission, index);
    this.scene({ index, task, options: optionsFor(task), ...snackBoard(task), ...motionBoard(), ...findBoard(this.data.findSeeker), correct: false, feedback: "", view: "handoff" });
  },
  menu() {
    if (this.data.view === "radio" || !this._visible) return;
    if (!this.clock()) return;
    childBudget(false);
    this.scene({ view: "menu", ...motionBoard(), ...findBoard(), correct: false, feedback: "" });
  },
  home() {
    if (this.data.view === "radio" || !this._visible) return;
    if (!this.validSession()) { this.invalidateTeam(); return; }
    this.pausePage();
    // The current exit is internally paused, while the framework still shows it.
    if (!this._shown || this._shownEpoch !== familyClearEpoch() || !this.validSession(true)) { this.invalidateTeam(); return; }
    this.setData({ view: "menu", ...motionBoard(), ...findBoard(), correct: false, feedback: "" });
    goHome();
  },
});
