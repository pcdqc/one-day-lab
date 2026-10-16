import {
  catalog,
  readState,
  patchState,
  grantAdult,
  clearFamily,
  reviewed,
} from "../../lib/family.ts";
import {
  parseInvite,
  type Age,
  type Role,
} from "../../../../packages/family/src/index.ts";
Page({
  data: {
    reviewed,
    mode: "role",
    gate: false,
    roles: [
      { id: "parent", name: "爸爸 / 妈妈" },
      { id: "grandparent", name: "爷爷奶奶 / 外公外婆" },
      { id: "caregiver", name: "其他照护者" },
    ],
    ages: catalog.ages,
    state: readState(),
    message: "",
    challenge: "",
    destination: "adult",
  },
  onLoad(q: Record<string, string | undefined> = {}) {
    const invite = parseInvite(q.challenge, catalog.version);
    this.setData({
      challenge: invite ? q.challenge! : "",
      destination: invite || q.destination === "kids" ? "kids" : q.destination === "team" ? "team" : "adult",
      gate: q.gate === "1",
      mode: q.gate === "1" ? "gate" : "role",
    });
  },
  onShow() {
    this.setData({ state: readState() });
  },
  adult() {
    this.setData({ destination: "adult", challenge: "" });
    this.unlock();
  },
  unlock() {
    grantAdult();
    this.setData({ mode: "setup", gate: false });
  },
  chooseRole(e: WechatMiniprogram.TouchEvent) {
    const role = e.currentTarget.dataset.id as Role;
    if (!["parent", "grandparent", "caregiver"].includes(role)) return;
    patchState({ role, large: role === "grandparent" });
    this.onShow();
  },
  chooseAge(e: WechatMiniprogram.TouchEvent) {
    const age = e.currentTarget.dataset.id as Age;
    if (!catalog.ages.some((a) => a.id === age)) return;
    patchState({ age });
    this.onShow();
  },
  large() {
    patchState({ large: !readState().large });
    this.onShow();
  },
  limit(e: WechatMiniprogram.TouchEvent) {
    const limit = Number(e.currentTarget.dataset.value);
    if ([5, 10, 15].includes(limit)) patchState({ limit });
    this.onShow();
  },
  save() {
    if (!patchState({ ready: true })) return;
    grantAdult();
    if (readState().age === "preschool" && this.data.destination !== "adult") {
      const destination = this.data.destination === "team" ? "team" : "kids";
      const challenge = destination === "kids" && this.data.challenge
        ? "?challenge=" + this.data.challenge : "";
      wx.navigateTo({ url: `/pages/family-${destination}/family-${destination}${challenge}` });
      return;
    }
    wx.navigateTo({ url: "/pages/family-adult/family-adult" });
  },
  kids() {
    this.setData({ destination: "kids" });
    const s = readState();
    if (!s.ready) {
      this.setData({ mode: "gate", message: "第一次玩，请大人选择适龄活动。" });
      return;
    }
    if (s.age !== "preschool") {
      this.setData({
        message:
          "儿童屏幕游戏首版适合 3–6 岁。其他年龄请先由大人查看活动建议。",
        mode: "gate",
      });
      return;
    }
    wx.navigateTo({ url: "/pages/family-kids/family-kids" });
  },
  team() {
    this.setData({ destination: "team", challenge: "" });
    if (!readState().ready || readState().age !== "preschool") {
      this.setData({
        mode: "gate",
        message: "亲子小队首版面向 3–6 岁，请大人先选择年龄。",
      });
      return;
    }
    wx.navigateTo({ url: "/pages/family-team/family-team" });
  },
  back() {
    this.setData({ mode: "role", message: "", destination: "adult", challenge: "" });
  },
  clear() {
    wx.showModal({
      title: "清除本机亲子记录？",
      content:
        "将移除角色偏好、年龄段、收藏、情境进度、贴纸与休息计时。不影响其他应用，也不会删除旧一日实验室记录。",
      success: (r) => {
        if (r.confirm && clearFamily()) {
          this.onShow();
          this.setData({ mode: "role" });
        }
      },
    });
  },
  onShareAppMessage() {
    return {
      title: "一起长大：大人练回应，孩子动手玩",
      path: "/pages/family-home/family-home",
    };
  },
});
