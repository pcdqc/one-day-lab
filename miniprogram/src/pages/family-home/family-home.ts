import {
  catalog,
  readState, readStateChecked, readFamilySnapshot,
  patchState,
  grantAdult,
  reviewed,
  leanLaunch,
  idiomPressUrl,
  knowledgeAtlasUrl,
  readKnowledgeCounts,
  familyClearEpoch, paperFoxPrepared, preparePaperFox, paperHidePrepared, preparePaperHide,
} from "../../lib/family.ts";
import {
  parseInvite,
} from "../../../../packages/family/src/index.ts";
Page({
  _theatreEpoch: -1, _theatreVisible: false,
  _foxNavigation: 0, _foxNavigating: false,
  data: {
    reviewed,
    leanLaunch,
    storageUnavailable: false, readToken: 0,
    mode: "role",
    gate: false,
    state: readState(),
    knowledge: readKnowledgeCounts(),
    message: "",
    challenge: "",
    destination: "adult",
    activity: "" as "" | "motion" | "radio",
  },
  _readShown: false, _readEpoch: -1, _readSerial: 0,
  rotateReadToken() { ++this._readSerial; if (this.data.storageUnavailable) this.setData({ readToken: this._readSerial }); },
  readPending() { this.rotateReadToken(); this.setData({ storageUnavailable: true, readToken: this._readSerial }); },
  retryRead(e?: WechatMiniprogram.TouchEvent) {
    const token = e?.currentTarget?.dataset?.readToken;
    if (!this._readShown || this._readEpoch !== familyClearEpoch() || !this.data.storageUnavailable
      || (token !== this.data.readToken && token !== String(this.data.readToken))) return;
    this.rotateReadToken(); this.retryStorage();
  },
  onLoad(q: Record<string, string | undefined> = {}) {
    const invite = parseInvite(q.challenge, catalog.version);
    const destination = invite || q.destination === "kids" ? "kids" : q.destination === "team" ? "team" : "adult";
    const requested = destination === "team" && (q.activity === "motion" || q.activity === "radio") ? q.activity : "";
    const snap = requested ? readFamilySnapshot(false) : null;
    const activity = snap?.ok && snap.budget.restUntil <= Date.now() ? requested : "";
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
    this._readShown = true; this._readEpoch = familyClearEpoch(); this.rotateReadToken();
    ++this._foxNavigation; this._foxNavigating = false;
    this._theatreEpoch=familyClearEpoch();this._theatreVisible=true;
    this.retryStorage();
  },
  retryStorage() {
    const result = this.data.activity ? readFamilySnapshot(false) : readStateChecked();
    if (!result.ok) { this.readPending(); return false; }
    this.setData({ state: result.state, knowledge: readKnowledgeCounts(), storageUnavailable: false });
    if (this.data.activity && result.state.budget.restUntil > Date.now()) this.setData({ activity: "" });
    return true;
  },
  adult() {
    this.setData({ destination: "adult", challenge: "", activity: "" });
    this.unlock();
  },
  unlock() {
    if (!grantAdult()) return;
    if (!patchState({ ready: true })) return;
    this.setData({ mode: "role", gate: false });
    wx.navigateTo({ url: "/pages/family-adult/family-adult" });
  },
  large() {
    if (patchState(latest => ({ large: !latest.large }))) this.retryStorage();
  },
  onUnload() { this.onHide(); },
  onHide() {
    this._readShown = false; this.rotateReadToken();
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
  road() {
    if (!this._theatreVisible || this.data.mode !== 'role' || this._foxNavigating || this._theatreEpoch !== familyClearEpoch()) return;
    const epoch = this._theatreEpoch, request = ++this._foxNavigation;
    this._foxNavigating = true;
    wx.navigateTo({ url: '/subpackages/road-delivery/play/play', fail: () => {
      if (this._theatreVisible && epoch === familyClearEpoch() && request === this._foxNavigation) {
        this._foxNavigating = false;
        wx.showToast({ title: '送伞暂未打开，首次进入请联网重试', icon: 'none' });
      }
    } });
  },
  shadowPlay() {
    if (!this._theatreVisible || this.data.mode !== 'role' || this._foxNavigating || this._theatreEpoch !== familyClearEpoch()) return;
    const epoch = this._theatreEpoch, request = ++this._foxNavigation;
    this._foxNavigating = true;
    wx.navigateTo({ url: '/subpackages/shadow-play/play/play', fail: () => {
      if (this._theatreVisible && epoch === familyClearEpoch() && request === this._foxNavigation) {
        this._foxNavigating = false;
        wx.showToast({ title: '影子暂未打开，首次进入请联网重试', icon: 'none' });
      }
    } });
  },
  printShop() {
    if (!this._theatreVisible || this.data.mode !== 'role' || this._foxNavigating || this._theatreEpoch !== familyClearEpoch()) return;
    const epoch = this._theatreEpoch, request = ++this._foxNavigation;
    this._foxNavigating = true;
    wx.navigateTo({ url: '/subpackages/print-shop/play/play', fail: () => {
      if (this._theatreVisible && epoch === familyClearEpoch() && request === this._foxNavigation) {
        this._foxNavigating = false;
        wx.showToast({ title: '印书铺暂未打开，首次进入请联网重试', icon: 'none' });
      }
    } });
  },
  packingBox() {
    if (!this._theatreVisible || this.data.mode !== 'role' || this._foxNavigating || this._theatreEpoch !== familyClearEpoch()) return;
    const epoch = this._theatreEpoch, request = ++this._foxNavigation;
    this._foxNavigating = true;
    wx.navigateTo({ url: '/subpackages/packing-box/play/play', fail: () => {
      if (this._theatreVisible && epoch === familyClearEpoch() && request === this._foxNavigation) {
        this._foxNavigating = false;
        wx.showToast({ title: '出发箱暂未打开，首次进入请联网重试', icon: 'none' });
      }
    } });
  },
  balanceWorkshop() {
    if (!this._theatreVisible || this.data.mode !== 'role' || this._foxNavigating || this._theatreEpoch !== familyClearEpoch()) return;
    const epoch = this._theatreEpoch, request = ++this._foxNavigation;
    this._foxNavigating = true;
    wx.navigateTo({ url: '/subpackages/balance-workshop/play/play', fail: () => {
      if (this._theatreVisible && epoch === familyClearEpoch() && request === this._foxNavigation) {
        this._foxNavigating = false;
        wx.showToast({ title: '平衡台暂未打开，首次进入请联网重试', icon: 'none' });
      }
    } });
  },
  waterShare() {
    if (!this._theatreVisible || this.data.mode !== 'role' || this._foxNavigating || this._theatreEpoch !== familyClearEpoch()) return;
    const epoch = this._theatreEpoch, request = ++this._foxNavigation;
    this._foxNavigating = true;
    wx.navigateTo({ url: '/subpackages/water-share/play/play', fail: () => {
      if (this._theatreVisible && epoch === familyClearEpoch() && request === this._foxNavigation) {
        this._foxNavigating = false;
        wx.showToast({ title: '分水站暂未打开，首次进入请联网重试', icon: 'none' });
      }
    } });
  },
  paperHide() {
    if (!this._theatreVisible || this.data.mode !== 'role' || this._foxNavigating || this._theatreEpoch !== familyClearEpoch()) return;
    if (!paperHidePrepared()) { this.setData({ mode: 'hide-prepare' }); return; }
    this.openPaperHide();
  },
  confirmPaperHide() {
    if (!this._theatreVisible || this._foxNavigating || this.data.mode !== 'hide-prepare' || !preparePaperHide(this._theatreEpoch)) return;
    this.openPaperHide();
  },
  openPaperHide() {
    const epoch = this._theatreEpoch;
    if (!this._theatreVisible || this._foxNavigating || epoch !== familyClearEpoch() || !paperHidePrepared()) return;
    this._foxNavigating = true; const request = ++this._foxNavigation;
    wx.navigateTo({ url: '/subpackages/paper-fox/hide/hide', fail: () => {
      if (this._theatreVisible && epoch === familyClearEpoch() && request === this._foxNavigation) {
        this._foxNavigating = false;
        wx.showToast({ title: '捉迷藏暂未打开，首次进入请联网重试', icon: 'none' });
      }
    } });
  },
  paperFox() {
    if (!this._theatreVisible || this.data.mode !== 'role' || this._foxNavigating || this._theatreEpoch !== familyClearEpoch()) return;
    if (!paperFoxPrepared()) { this.setData({ mode: "fox-prepare" }); return; }
    this.openPaperFox();
  },
  confirmPaperFox() {
    if (!this._theatreVisible || this._foxNavigating || this.data.mode !== "fox-prepare" || !preparePaperFox(this._theatreEpoch)) return;
    this.openPaperFox();
  },
  openPaperFox() {
    const epoch = this._theatreEpoch;
    if (!this._theatreVisible || this._foxNavigating || epoch !== familyClearEpoch() || !paperFoxPrepared()) return;
    this._foxNavigating = true; const request = ++this._foxNavigation;
    wx.navigateTo({ url: "/subpackages/paper-fox/play/play", fail: () => {
      if (this._theatreVisible && epoch === familyClearEpoch() && request === this._foxNavigation) {
        this._foxNavigating = false;
        wx.showToast({ title: "小侦探暂未打开，首次进入请联网重试", icon: "none" });
      }
    } });
  },
  kids() {
    this.preparePlay("kids");
  },
  team() {
    this.preparePlay("team");
  },
  radio() {
    this.preparePlay("team", "radio");
  },
  idiomPress() {
    wx.navigateTo({
      url: idiomPressUrl,
      fail: (err) => {
        console.error("idiomPress navigateTo failed:", err);
        wx.showToast({ title: "印坊暂未打开，请重试", icon: "none" });
      },
    });
  },
  knowledgeAtlas() {
    wx.navigateTo({
      url: knowledgeAtlasUrl,
      fail: (err) => {
        console.error("knowledgeAtlas navigateTo failed:", err);
        wx.showToast({ title: "图鉴暂未打开，请重试", icon: "none" });
      },
    });
  },
  playSolitaire() {
    wx.navigateTo({
      url: "/subpackages/play-lab/solitaire/solitaire",
      fail: (err) => {
        console.error("playSolitaire navigateTo failed:", err);
        wx.showToast({ title: "成语火车暂未打开，请重试", icon: "none" });
      },
    });
  },
  playLever() {
    wx.navigateTo({
      url: "/subpackages/play-lab/lever/lever",
      fail: (err) => {
        console.error("playLever navigateTo failed:", err);
        wx.showToast({ title: "杠杆天平暂未打开，请重试", icon: "none" });
      },
    });
  },
  playShadow() {
    wx.navigateTo({
      url: "/subpackages/play-lab/shadow/shadow",
      fail: (err) => {
        console.error("playShadow navigateTo failed:", err);
        wx.showToast({ title: "光影剧场暂未打开，请重试", icon: "none" });
      },
    });
  },
  preparePlay(destination: "kids" | "team", activity: "" | "motion" | "radio" = "") {
    this.setData({ destination, challenge: "", activity });
    const result = readStateChecked();
    if (!result.ok) { this.readPending(); return; }
    this.setData({ storageUnavailable: false });
    if (result.state.playReady) this.openPlay();
    else this.setData({ mode: "prepare" }, () => wx.pageScrollTo({ scrollTop: 0, duration: 0 }));
  },
  confirmPlay() {
    if (!["kids", "team"].includes(this.data.destination)) return;
    if (patchState({ playReady: true })) this.openPlay();
  },
  openPlay() {
    const destination = this.data.destination;
    if (!["kids", "team"].includes(destination)) return;
    const result = readFamilySnapshot(false);
    if (!result.ok) { this.readPending(); return; }
    this.setData({ storageUnavailable: false });
    if (!result.state.playReady) { this.setData({ mode: "prepare" }); return; }
    if (this.data.activity && result.budget.restUntil > Date.now()) this.setData({ activity: "" });
    const query = destination === "kids" && this.data.challenge
      ? "?challenge=" + this.data.challenge
      : destination === "team" && (this.data.activity === "motion" || this.data.activity === "radio")
        ? "?activity=" + this.data.activity
        : "";
    wx.navigateTo({ url: `/pages/family-${destination}/family-${destination}${query}` });
  },
  back() {
    this.setData({ mode: "role", message: "", destination: "adult", challenge: "", activity: "" });
  },
  onShareAppMessage() {
    return {
      title: leanLaunch ? "一起长大：低刺激蒙氏灵感亲子木玩与 2,060 张知识星图" : "一起长大：大人练回应，孩子动手玩",
      path: "/pages/family-home/family-home",
    };
  },
});
