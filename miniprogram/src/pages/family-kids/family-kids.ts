import {
  readState,
  childBudget,
  addSticker,
  catalog,
  reviewed,
  goHome,
} from "../../lib/family.ts";
import {
  GAMES,
  makeTasks,
  parseInvite,
  type Game,
  type Task,
} from "../../../../packages/family/src/index.ts";
const names = {
  kitchen: "数量小厨房",
  train: "规律小火车",
  garden: "图字小花园",
};
// In-page scenes share the native scroll offset. Reset after the new view renders.
const scrollStart = () => wx.pageScrollTo({ scrollTop: 0, duration: 0 });
Page({
  _timer: null as ReturnType<typeof setInterval> | null,
  _demoTimer: null as ReturnType<typeof setInterval> | null,
  _makerTimer: null as ReturnType<typeof setInterval> | null,
  _visible: false,
  _clockRun: 0,
  _makerRun: 0,
  _demoRun: 0,
  _taskEpoch: 0,
  data: {
    reviewed,
    view: "menu",
    game: "kitchen" as Game,
    name: names.kitchen,
    level: 1,
    seed: 1,
    tasks: [] as Task[],
    task: null as Task | null,
    taskToken: 0,
    index: 0,
    count: 0,
    plate: [] as string[],
    correct: false,
    hint: false,
    demo: false,
    demoStep: 0,
    demoCount: 0,
    demoPlate: [] as string[],
    demoFinished: false,
    picked: "",
    feedback: "",
    stickers: [] as string[],
    invite: null as ReturnType<typeof parseInvite>,
    inviteMessage: "",
    shareReady: false,
    makerPattern: [] as string[],
    makerGroups: [] as string[][],
    makerCount: 0,
    makerPlaying: false,
  },
  onLoad(q: Record<string, string | undefined> = {}) {
    const invite = parseInvite(q.challenge, catalog.version);
    this.setData({
      invite,
      inviteMessage: q.challenge
        ? invite
          ? "收到同题邀请，准备好了再开始。"
          : "这张邀请已失效，可以选一个普通游戏。"
        : "",
    });
  },
  onShow() {
    this._visible = false;
    const s = readState();
    if (!s.playReady) {
      const i = this.data.invite;
      const challenge = i
        ? `&challenge=${catalog.version}.${i.game}.${i.level}.${i.seed}`
        : "";
      wx.reLaunch({ url: "/pages/family-home/family-home?prepare=1&destination=kids" + challenge });
      return;
    }
    this._visible = true;
    this.setData({ stickers: s.stickers, taskToken: ++this._taskEpoch });
    this.clock();
    if (!this._timer) {
      const run = this._clockRun;
      this._timer = setInterval(() => {
        if (this._visible && run === this._clockRun) this.clock();
      }, 1000);
    }
  },
  onHide() {
    const wasVisible = this._visible;
    this._visible = false;
    this._clockRun++;
    this.stopMaker();
    this.closeDemo();
    // Account for the final foreground interval before preserving the scene.
    if (wasVisible) this.clock();
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
  },
  onUnload() {
    this.onHide();
  },
  clock() {
    const b = childBudget(this._visible && (this.data.view === "game" || this.data.view === "maker"));
    if (b.restUntil > Date.now()) {
      this.stopMaker();
      this.closeDemo();
      this.showView("rest");
    }
    else if (this.data.view === "rest") this.showView("menu");
  },
  active(view: "game" | "maker") {
    if (!this._visible) return false;
    this.clock();
    return this.data.view === view;
  },
  taskEvent(e?: WechatMiniprogram.TouchEvent) {
    if (!this.active("game")) return false;
    const { task, tasks, index, game, taskToken } = this.data;
    const d = e?.currentTarget?.dataset;
    return !!task && task.game === game && tasks[index]?.id === task.id &&
      tasks[index]?.game === game && !!d &&
      (d.taskToken === taskToken || d.taskToken === String(taskToken)) &&
      (d.taskIndex === index || d.taskIndex === String(index)) && d.taskId === task.id;
  },
  showView(view: "menu" | "rest") {
    if (this.data.view !== view) this.setData({ view }, scrollStart);
  },
  selectLevel(e: WechatMiniprogram.TouchEvent) {
    if (!this._visible || this.data.view !== "menu") return;
    const n = Number(e.currentTarget.dataset.value);
    if ([1, 2, 3].includes(n)) this.setData({ level: n });
  },
  start(e: WechatMiniprogram.TouchEvent) {
    const game = e.currentTarget.dataset.game as Game;
    if (!GAMES.includes(game)) return;
    this.begin(game, this.data.level, 1 + Math.floor(Math.random() * 99999999));
  },
  invited() {
    if (this.data.invite) {
      const { game, level, seed } = this.data.invite;
      this.begin(game, level, seed);
    }
  },
  begin(game: Game, level: number, seed: number) {
    if (!this._visible) return;
    this.stopMaker();
    if (childBudget(false).restUntil > Date.now()) {
      this.showView("rest");
      return;
    }
    this.setData({
      game,
      level,
      seed,
      name: names[game],
      tasks: makeTasks(game, level, seed),
      index: 0,
      view: "game",
      shareReady: false,
    });
    this.task();
    childBudget(true);
  },
  task() {
    this.closeDemo();
    const task = this.data.tasks[this.data.index];
    if (!task) {
      if (childBudget(false).restUntil > Date.now()) {
        this.showView("rest");
        return;
      }
      addSticker(this.data.game);
      this.setData({ view: "done", stickers: readState().stickers }, scrollStart);
      return;
    }
    this.setData({
      task,
      count: 0,
      plate: [],
      correct: false,
      hint: false,
      demo: false,
      picked: "",
      feedback: "",
    }, scrollStart);
  },
  add(e?: WechatMiniprogram.TouchEvent) {
    if (
      !this.taskEvent(e) ||
      this.data.demo ||
      this.data.correct ||
      this.data.game !== "kitchen" ||
      this.data.task?.game !== "kitchen" ||
      this.data.count >= 10
    )
      return;
    const count = this.data.count + 1;
    this.setData({
      count,
      plate: Array(count).fill(this.data.task?.symbol ?? "🍎"),
      feedback: "",
    });
  },
  remove(e?: WechatMiniprogram.TouchEvent) {
    if (!this.taskEvent(e) ||
      this.data.demo || this.data.correct || this.data.game !== "kitchen" ||
      this.data.task?.game !== "kitchen" || this.data.count <= 0)
      return;
    const count = this.data.count - 1;
    this.setData({
      count,
      plate: this.data.plate.slice(0, count),
      feedback: "",
    });
  },
  serve(e?: WechatMiniprogram.TouchEvent) {
    if (!this.taskEvent(e) ||
      this.data.demo || this.data.correct || this.data.game !== "kitchen" ||
      this.data.task?.game !== "kitchen")
      return;
    const correct = this.data.count === this.data.task.target;
    this.setData({
      correct,
      hint: !correct,
      feedback: correct
        ? "送到了！每位朋友一份。"
        : "对着小圆点数一数，可以放入，也可以取回。",
    });
  },
  choose(e: WechatMiniprogram.TouchEvent) {
    if (!this.taskEvent(e) ||
      this.data.demo || this.data.correct || !this.data.task ||
      (this.data.game !== "train" && this.data.game !== "garden") ||
      this.data.task.game !== this.data.game)
      return;
    const value = e?.currentTarget?.dataset?.value;
    if (typeof value !== "string" || !this.data.task.options.includes(value)) return;
    const correct = value === this.data.task.answer;
    this.setData({
      correct,
      picked: value,
      hint: !correct,
      feedback: correct
        ? this.data.game === "garden" ? "找到啦，种下一朵花！" : "接上了，小火车可以出发了！"
        : this.data.game === "garden" ? "对照上面的字，再试试。" : "再看看上面的参照，换一个试试。",
    });
  },
  help() {
    if (!this.active("game") || this.data.demo || this.data.correct) return;
    this.setData({ hint: true });
  },
  openMaker() {
    if (!this._visible) return;
    this.stopMaker();
    this.closeDemo();
    if (childBudget(false).restUntil > Date.now()) {
      this.showView("rest");
      return;
    }
    this.setData({ view: "maker", makerPattern: [], makerGroups: [], makerCount: 0, shareReady: false }, scrollStart);
    childBudget(true);
  },
  makerAdd(e: WechatMiniprogram.TouchEvent) {
    const value = e.currentTarget.dataset.value;
    if (!this.active("maker") || this.data.demo ||
      !["●", "▲", "■"].includes(value) || this.data.makerPattern.length >= 3) return;
    this.stopMaker();
    this.setData({ makerPattern: [...this.data.makerPattern, value], makerGroups: [], makerCount: 0 });
  },
  makerUndo() {
    if (!this.active("maker") || this.data.demo || !this.data.makerPattern.length) return;
    this.stopMaker();
    this.setData({ makerPattern: this.data.makerPattern.slice(0, -1), makerGroups: [], makerCount: 0 });
  },
  makerReset() {
    if (!this.active("maker") || this.data.demo) return;
    this.stopMaker();
    this.setData({ makerPattern: [], makerGroups: [], makerCount: 0 });
  },
  runMaker() {
    if (!this.active("maker") || this.data.demo || this.data.makerPattern.length < 2) return;
    this.stopMaker();
    this.setData({ makerCount: 0, makerGroups: [], makerPlaying: true });
    // A cancelled callback must not append to a later run or edited pattern.
    const run = this._makerRun;
    this._makerTimer = setInterval(() => {
      if (run === this._makerRun) this.advanceMaker();
    }, 650);
  },
  advanceMaker() {
    if (!this.active("maker") || !this.data.makerPlaying || this.data.demo) return;
    const pattern = this.data.makerPattern;
    const count = Math.min(this.data.makerCount + 1, pattern.length * 3);
    const groups = Array.from({ length: Math.ceil(count / pattern.length) }, (_, i) =>
      pattern.slice(0, Math.min(pattern.length, count - i * pattern.length)));
    this.setData({ makerCount: count, makerGroups: groups });
    if (count === pattern.length * 3) this.stopMaker();
  },
  stopMaker() {
    this._makerRun++;
    if (this._makerTimer) clearInterval(this._makerTimer);
    this._makerTimer = null;
    this.setData({ makerPlaying: false });
  },
  // Demonstrate on a separate stage: never change the child's answer or reward.
  demo() {
    if (!this._visible) return;
    this.clock();
    if (this.data.view === "maker") {
      this.stopMaker();
      this.closeDemo();
      this.setData({ demo: true, demoStep: 0, demoFinished: false });
      const run = this._demoRun;
      this._demoTimer = setInterval(() => { if (run === this._demoRun) this.advanceDemo(); }, 900);
      return;
    }
    if (this.data.view !== "game" || this.data.correct || !this.data.task) return;
    this.closeDemo();
    this.setData({ demo: true, demoStep: 0, demoCount: 0, demoPlate: [], demoFinished: false });
    const run = this._demoRun;
    this._demoTimer = setInterval(() => { if (run === this._demoRun) this.advanceDemo(); }, 900);
  },
  advanceDemo() {
    if (!this._visible) return;
    this.clock();
    if (this.data.demo && this.data.view === "maker") {
      const step = Math.min(this.data.demoStep + 1, 3);
      this.setData({ demoStep: step, demoFinished: step === 3 });
      if (step === 3 && this._demoTimer) {
        clearInterval(this._demoTimer);
        this._demoTimer = null;
      }
      return;
    }
    if (!this.data.demo || this.data.view !== "game" || !this.data.task) return;
    const task = this.data.task;
    const last = task.game === "kitchen" ? task.target + 1 : 2;
    const step = Math.min(this.data.demoStep + 1, last);
    const count = task.game === "kitchen" ? Math.min(step, task.target) : 0;
    this.setData({
      demoStep: step,
      demoCount: count,
      demoPlate: Array(count).fill(task.symbol),
      demoFinished: step === last,
    });
    if (step === last && this._demoTimer) {
      clearInterval(this._demoTimer);
      this._demoTimer = null;
    }
  },
  closeDemo() {
    this._demoRun++;
    if (this._demoTimer) clearInterval(this._demoTimer);
    this._demoTimer = null;
    this.setData({ demo: false, taskToken: ++this._taskEpoch });
  },
  holdDemo() {},
  next(e?: WechatMiniprogram.TouchEvent) {
    if (!this.taskEvent(e) ||
      this.data.demo || !this.data.correct) return;
    this.setData({ index: this.data.index + 1 });
    this.task();
  },
  menu() {
    if (!this._visible) return;
    this.stopMaker();
    this.closeDemo();
    childBudget(false);
    this.showView("menu");
    this.clock();
  },
  home() {
    if (!this._visible) return;
    this.onHide();
    goHome();
  },
  parent() {
    if (!this._visible) return;
    this.onHide();
    wx.reLaunch({ url: "/pages/family-home/family-home?gate=1" });
  },
  share() {
    if (this.data.view !== "done") return;
    this.setData({ shareReady: true });
  },
  onShareAppMessage() {
    if (this.data.view === "maker") return { title: "一起长大 · 家庭游戏屋", path: "/pages/family-home/family-home" };
    const { game, level, seed } = this.data;
    return {
      title: `一起玩${names[game]}，试试同一组小挑战`,
      path: `/pages/family-kids/family-kids?challenge=${catalog.version}.${game}.${level}.${seed}`,
    };
  },
});
