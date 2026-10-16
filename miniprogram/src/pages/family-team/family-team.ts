import { catalog, readState, childBudget, addSticker, goHome } from "../../lib/family.ts";
const missions = [
  { id: "snack", title: "分点心", icon: "🍎", detail: "孩子分一分，大人跟着学", tasks: ["c1", "c2"] },
  { id: "motion", title: "动作火车", icon: "🚂", detail: "孩子接火车，大人出动作", tasks: ["c3", "c4"] },
  { id: "find", title: "找一找", icon: "🏡", detail: "一起找形状，分享小发现", tasks: ["c5", "c6"] },
];
function taskAt(mission: typeof missions[number], index: number) {
  return catalog.coop.find(task => task.id === mission.tasks[index])!;
}
function optionsFor(task: typeof catalog.coop[number]) {
  return task.options.map((label, index) => ({
    label, index,
    picture: task.id === "c1" && /^[1-5]$/.test(label) ? "🍎".repeat(Number(label)) : "",
  }));
}
Page({
  _timer: null as ReturnType<typeof setInterval> | null,
  data: {
    missions, mission: missions[0], view: "menu", index: 0, rest: false,
    task: taskAt(missions[0], 0), options: optionsFor(taskAt(missions[0], 0)),
    feedback: "", correct: false,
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
    this.scene({ mission, task, options: optionsFor(task), index: 0, view: "handoff", correct: false, feedback: "" });
    childBudget(true);
  },
  start() {
    this.clock();
    if (this.data.rest || this.data.view !== "handoff") return;
    this.scene({ view: "play" });
  },
  choose(e: WechatMiniprogram.TouchEvent) {
    this.clock();
    if (this.data.correct || this.data.rest || this.data.view !== "play") return;
    const index = Number(e.currentTarget.dataset.index);
    if (!Number.isInteger(index) || index < 0 || index >= this.data.task.options.length) return;
    const correct = index === this.data.task.answer;
    this.setData({ correct, feedback: correct ? this.data.task.feedback : "一起看看上面的参照，再试一次。也可以换个活动。" });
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
    this.scene({ index, task, options: optionsFor(task), correct: false, feedback: "", view: "handoff" });
  },
  menu() {
    this.clock();
    childBudget(false);
    this.scene({ view: "menu", correct: false, feedback: "" });
  },
  home() { childBudget(false); goHome(); },
});
