import {
  catalog,
  readState,
  patchState,
  grantAdult,
  reviewed,
} from "../../lib/family.ts";
import {
  parseInvite,
} from "../../../../packages/family/src/index.ts";
Page({
  data: {
    reviewed,
    mode: "role",
    gate: false,
    state: readState(),
    message: "",
    challenge: "",
    destination: "adult",
  },
  onLoad(q: Record<string, string | undefined> = {}) {
    const invite = parseInvite(q.challenge, catalog.version);
    const destination = invite || q.destination === "kids" ? "kids" : q.destination === "team" ? "team" : "adult";
    this.setData({
      challenge: invite ? q.challenge! : "",
      destination,
      gate: q.gate === "1",
      mode: destination !== "adult" && (q.prepare === "1" || q.gate === "1")
        ? "prepare" : q.gate === "1" ? "gate" : "role",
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
    if (!patchState({ ready: true })) return;
    this.setData({ mode: "role", gate: false });
    wx.navigateTo({ url: "/pages/family-adult/family-adult" });
  },
  large() {
    if (patchState({ large: !readState().large })) this.onShow();
  },
  onHide() {
    this.setData({ mode: "role", message: "", challenge: "", destination: "adult" });
  },
  kids() {
    this.preparePlay("kids");
  },
  team() {
    this.preparePlay("team");
  },
  preparePlay(destination: "kids" | "team") {
    this.setData({ destination, challenge: "" });
    if (readState().playReady) this.openPlay();
    else this.setData({ mode: "prepare" }, () => wx.pageScrollTo({ scrollTop: 0, duration: 0 }));
  },
  confirmPlay() {
    if (!["kids", "team"].includes(this.data.destination)) return;
    if (patchState({ playReady: true })) this.openPlay();
  },
  openPlay() {
    const destination = this.data.destination;
    if (!["kids", "team"].includes(destination)) return;
    const challenge = destination === "kids" && this.data.challenge
      ? "?challenge=" + this.data.challenge : "";
    wx.navigateTo({ url: `/pages/family-${destination}/family-${destination}${challenge}` });
  },
  back() {
    this.setData({ mode: "role", message: "", destination: "adult", challenge: "" });
  },
  onShareAppMessage() {
    return {
      title: "一起长大：大人练回应，孩子动手玩",
      path: "/pages/family-home/family-home",
    };
  },
});
