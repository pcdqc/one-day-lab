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
Page({
  _timer: null as ReturnType<typeof setInterval> | null,
  data: {
    reviewed,
    view: "menu",
    game: "kitchen" as Game,
    name: names.kitchen,
    level: 1,
    seed: 1,
    tasks: [] as Task[],
    task: null as Task | null,
    index: 0,
    count: 0,
    plate: [] as string[],
    correct: false,
    hint: false,
    demo: false,
    demoText: "",
    feedback: "",
    stickers: [] as string[],
    invite: null as ReturnType<typeof parseInvite>,
    inviteMessage: "",
    shareReady: false,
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
    const s = readState();
    if (!s.ready || s.age !== "preschool") {
      const i = this.data.invite;
      const challenge = i
        ? `&challenge=${catalog.version}.${i.game}.${i.level}.${i.seed}`
        : "";
      wx.reLaunch({ url: "/pages/family-home/family-home?gate=1" + challenge });
      return;
    }
    this.setData({ stickers: s.stickers });
    this.clock();
    if (!this._timer) this._timer = setInterval(() => this.clock(), 1000);
  },
  onHide() {
    childBudget(false);
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
  },
  onUnload() {
    this.onHide();
  },
  clock() {
    const b = childBudget(this.data.view === "game");
    if (b.restUntil > Date.now()) this.setData({ view: "rest" });
    else if (this.data.view === "rest") this.setData({ view: "menu" });
  },
  selectLevel(e: WechatMiniprogram.TouchEvent) {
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
    if (childBudget(false).restUntil > Date.now()) {
      this.setData({ view: "rest" });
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
    const task = this.data.tasks[this.data.index];
    if (!task) {
      childBudget(false);
      addSticker(this.data.game);
      this.setData({ view: "done", stickers: readState().stickers });
      return;
    }
    this.setData({
      task,
      count: 0,
      plate: [],
      correct: false,
      hint: false,
      demo: false,
      feedback: "",
      demoText:
        task.game === "kitchen"
          ? `${Array(task.target).fill(task.symbol).join(" ")} → 🐻`
          : task.game === "train"
            ? `${task.visual.join(" ")} → ${task.answer}`
            : `${task.symbol} → ${task.reference} → ${task.answer}`,
    });
  },
  add() {
    if (
      this.data.view !== "game" ||
      this.data.correct ||
      this.data.game !== "kitchen" ||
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
  remove() {
    if (this.data.view !== "game" || this.data.correct || this.data.count <= 0)
      return;
    const count = this.data.count - 1;
    this.setData({
      count,
      plate: this.data.plate.slice(0, count),
      feedback: "",
    });
  },
  serve() {
    if (this.data.view !== "game" || this.data.correct || !this.data.task)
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
    if (this.data.view !== "game" || this.data.correct || !this.data.task)
      return;
    const correct = e.currentTarget.dataset.value === this.data.task.answer;
    this.setData({
      correct,
      hint: !correct,
      feedback: correct
        ? "接上了！看看你完成的地方。"
        : "再看看上面的参照，换一个试试。",
    });
  },
  help() {
    this.setData({ hint: true });
  },
  demo() {
    this.setData({ demo: !this.data.demo, hint: true });
  },
  next() {
    if (this.data.view !== "game" || !this.data.correct) return;
    this.setData({ index: this.data.index + 1 });
    this.task();
  },
  menu() {
    childBudget(false);
    this.setData({ view: "menu" });
    this.clock();
  },
  home() {
    childBudget(false);
    goHome();
  },
  parent() {
    childBudget(false);
    wx.reLaunch({ url: "/pages/family-home/family-home?gate=1" });
  },
  share() {
    this.setData({ shareReady: true });
  },
  onShareAppMessage() {
    const { game, level, seed } = this.data;
    return {
      title: `一起玩${names[game]}，试试同一组小挑战`,
      path: `/pages/family-kids/family-kids?challenge=${catalog.version}.${game}.${level}.${seed}`,
    };
  },
});
