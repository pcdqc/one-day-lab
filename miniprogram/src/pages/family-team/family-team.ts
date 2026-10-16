import {
  catalog,
  readState,
  childBudget,
  addSticker,
  reviewed,
  goHome,
} from "../../lib/family.ts";
Page({
  _timer: null as ReturnType<typeof setInterval> | null,
  data: {
    reviewed,
    index: 0,
    started: false,
    done: false,
    rest: false,
    task: catalog.coop[0],
    feedback: "",
    correct: false,
  },
  onShow() {
    if (!readState().ready || readState().age !== "preschool") {
      wx.reLaunch({ url: "/pages/family-home/family-home?gate=1" });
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
  onUnload() {
    this.onHide();
  },
  clock() {
    const b = childBudget(
      this.data.started && !this.data.done && !this.data.rest,
    );
    this.setData({ rest: b.restUntil > Date.now() });
  },
  start() {
    this.clock();
    if (this.data.rest) return;
    this.setData({ started: true });
    childBudget(true);
  },
  choose(e: WechatMiniprogram.TouchEvent) {
    if (this.data.correct || this.data.rest || !this.data.started) return;
    const correct =
      Number(e.currentTarget.dataset.index) === this.data.task.answer;
    this.setData({
      correct,
      feedback: correct ? this.data.task.feedback : "一起看看参照，再试一次。",
    });
  },
  next() {
    if (this.data.rest || this.data.done || !this.data.correct) return;
    const index = this.data.index + 1;
    if (index >= catalog.coop.length) {
      addSticker("team");
      childBudget(false);
      this.setData({ done: true });
      return;
    }
    this.setData({
      index,
      task: catalog.coop[index],
      correct: false,
      feedback: "",
      started: false,
    });
    childBudget(false);
  },
  home() {
    goHome();
  },
});
