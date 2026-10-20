import {
  catalog,
  readState,
  patchState,
  grantAdult,
  reviewed,
  childBudget, familyClearEpoch,
} from "../../lib/family.ts";
import {
  parseInvite,
} from "../../../../packages/family/src/index.ts";
Page({
  _theatreEpoch: -1, _theatreVisible: false,
  data: {
    reviewed,
    mode: "role",
    gate: false,
    state: readState(),
    message: "",
    challenge: "",
    destination: "adult",
    activity: "" as "" | "motion",
  },
  onLoad(q: Record<string, string | undefined> = {}) {
    const invite = parseInvite(q.challenge, catalog.version);
    const destination = invite || q.destination === "kids" ? "kids" : q.destination === "team" ? "team" : "adult";
    const activity = destination === "team" && q.activity === "motion" && childBudget(false).restUntil <= Date.now() ? "motion" : "";
    this.setData({
      challenge: invite ? q.challenge! : "",
      destination,
      activity,
      gate: q.gate === "1",
      mode: destination !== "adult" && (q.prepare === "1" || q.gate === "1")
        ? "prepare" : q.gate === "1" ? "gate" : "role",
    });
  },
  onShow() {
    this._theatreEpoch=familyClearEpoch();this._theatreVisible=true;
    if (this.data.activity === "motion" && childBudget(false).restUntil > Date.now()) this.setData({ activity: "" });
    this.setData({ state: readState() });
  },
  adult() {
    this.setData({ destination: "adult", challenge: "", activity: "" });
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
    this._theatreVisible=false;
    this.setData({ mode: "role", message: "", challenge: "", destination: "adult", activity: "" });
  },
  theatre() {
    const epoch=this._theatreEpoch;
    if(!this._theatreVisible||epoch!==familyClearEpoch())return;
    wx.navigateTo({url:'/subpackages/theatre/play/play',fail:()=>{
      if(this._theatreVisible&&epoch===familyClearEpoch())wx.showToast({title:'戏班暂未打开，首次进入请联网重试',icon:'none'});
    }});
  },
  kids() {
    this.preparePlay("kids");
  },
  team() {
    this.preparePlay("team");
  },
  preparePlay(destination: "kids" | "team") {
    this.setData({ destination, challenge: "", activity: "" });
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
    if (this.data.activity === "motion" && childBudget(false).restUntil > Date.now()) this.setData({ activity: "" });
    const query = destination === "kids" && this.data.challenge
      ? "?challenge=" + this.data.challenge : destination === "team" && this.data.activity === "motion" ? "?activity=motion" : "";
    wx.navigateTo({ url: `/pages/family-${destination}/family-${destination}${query}` });
  },
  back() {
    this.setData({ mode: "role", message: "", destination: "adult", challenge: "", activity: "" });
  },
  onShareAppMessage() {
    return {
      title: "一起长大：大人练回应，孩子动手玩",
      path: "/pages/family-home/family-home",
    };
  },
});
