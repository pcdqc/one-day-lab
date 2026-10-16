import { catalog, readState, childBudget, addSticker, goHome } from "../../lib/family.ts";
const missions = [
  { id: "snack", title: "分点心", icon: "🍎", detail: "孩子分一分，大人跟着学", tasks: ["c1", "c2"] },
  { id: "motion", title: "动作火车", icon: "🚂", detail: "孩子接火车，一起编动作", tasks: ["c3", "c4"] },
  { id: "find", title: "找一找", icon: "🏡", detail: "一起找形状，分享小发现", tasks: ["c5", "c6"] },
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
function motionBoard() {
  return {
    motionMoves: [] as typeof motionChoices,
    motionPattern: [] as (typeof motionChoices[number] & { position: number })[],
    motionStep: -1,
    motionCurrent: null as typeof motionChoices[number] | null,
  };
}
Page({
  _timer: null as ReturnType<typeof setInterval> | null,
  data: {
    missions, mission: missions[0], view: "menu", index: 0, rest: false,
    task: taskAt(missions[0], 0), options: optionsFor(taskAt(missions[0], 0)),
    feedback: "", correct: false,
    ...snackBoard(taskAt(missions[0], 0)),
    motionChoices, ...motionBoard(),
  },
  scene(values: Record<string, unknown>) {
    this.setData(values, () => wx.pageScrollTo({ scrollTop: 0, duration: 0 }));
  },
  onShow() {
    if (!readState().playReady) {
      wx.reLaunch({ url: "/pages/family-home/family-home?prepare=1&destination=team" });
      return;
    }
    this.clock();
    if (!this._timer) this._timer = setInterval(() => this.clock(), 1000);
  },
  onHide() {
    childBudget(false);
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
  },
  onUnload() { this.onHide(); },
  clock() {
    const b = childBudget(["handoff", "play"].includes(this.data.view) && !this.data.rest);
    const rest = b.restUntil > Date.now();
    if (rest !== this.data.rest) {
      this.scene({ rest, view: "menu", correct: false, feedback: "" });
    }
  },
  select(e: WechatMiniprogram.TouchEvent) {
    this.clock();
    if (this.data.rest) return;
    const mission = missions.find(item => item.id === e.currentTarget.dataset.id);
    if (!mission) return;
    const task = taskAt(mission, 0);
    this.scene({ mission, task, options: optionsFor(task), ...snackBoard(task), ...motionBoard(), index: 0, view: "handoff", correct: false, feedback: "" });
    childBudget(true);
  },
  start() {
    this.clock();
    if (this.data.rest || this.data.view !== "handoff") return;
    this.scene({ view: "play" });
  },
  choose(e: WechatMiniprogram.TouchEvent) {
    this.clock();
    if (this.data.correct || this.data.rest || this.data.view !== "play" || ["c1", "c4"].includes(this.data.task.id)) return;
    const index = Number(e.currentTarget.dataset.index);
    if (!Number.isInteger(index) || index < 0 || index >= this.data.task.options.length) return;
    const correct = index === this.data.task.answer;
    this.setData({ correct, feedback: correct ? this.data.task.feedback : "一起看看上面的参照，再试一次。也可以换个活动。" });
  },
  snackActive() {
    this.clock();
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
  motionActive() {
    this.clock();
    return !this.data.rest && this.data.view === "play" && this.data.task.id === "c4";
  },
  pickMotion(e: WechatMiniprogram.TouchEvent) {
    if (!this.motionActive() || this.data.correct || this.data.motionMoves.length >= 2) return;
    const choice = motionChoices.find(item => item.id === e.currentTarget.dataset.id);
    if (!choice) return;
    const motionMoves = [...this.data.motionMoves, choice];
    const motionPattern = motionMoves.length === 2 ? [...motionMoves, ...motionMoves].map((move, position) => ({ ...move, position })) : [];
    this.setData({ motionMoves, motionPattern, feedback: "" });
  },
  undoMotion() {
    if (!this.motionActive() || this.data.correct || !this.data.motionMoves.length) return;
    this.setData({ motionMoves: this.data.motionMoves.slice(0, -1), motionPattern: [], motionStep: -1, motionCurrent: null });
  },
  resetMotion() {
    if (!this.motionActive()) return;
    this.setData({ ...motionBoard(), correct: false, feedback: "" });
  },
  startMotion() {
    if (!this.motionActive() || this.data.correct || this.data.motionMoves.length !== 2) return;
    this.setData({ motionStep: 0, motionCurrent: this.data.motionPattern[0] });
  },
  stepMotion() {
    if (!this.motionActive() || this.data.correct || this.data.motionStep < 0 || this.data.motionStep >= 4) return;
    const motionStep = this.data.motionStep + 1;
    this.setData({ motionStep, motionCurrent: this.data.motionPattern[motionStep] ?? null });
  },
  finishMotion() {
    if (!this.motionActive() || this.data.correct || this.data.motionMoves.length !== 2) return;
    this.setData({ correct: true, feedback: this.data.task.feedback });
  },
  next() {
    this.clock();
    if (this.data.rest || this.data.view !== "play" || !this.data.correct) return;
    const index = this.data.index + 1;
    if (index >= this.data.mission.tasks.length) {
      addSticker("team");
      childBudget(false);
      this.scene({ view: "done" });
      return;
    }
    const task = taskAt(this.data.mission, index);
    this.scene({ index, task, options: optionsFor(task), ...snackBoard(task), ...motionBoard(), correct: false, feedback: "", view: "handoff" });
  },
  menu() {
    this.clock();
    childBudget(false);
    this.scene({ view: "menu", correct: false, feedback: "" });
  },
  home() { childBudget(false); goHome(); },
});
