import { trialSummary } from '../../../../packages/family/theatre-trial.ts';
import { DEFAULT_HOUSE_NAME, emptyPlayLabStats, type PlayLabStats } from '../../../../packages/family/profile-sync.ts';
import { readAvatar, saveAvatar, clearAvatar } from "../../lib/avatar.ts";
import { catalog, leanLaunch, knowledgeAtlasUrl, readKnowledgeCounts, readState, patchState, grantAdult, clearFamily, familyClearEpoch, readStateChecked, toggleTheatreTrial, theatreTrialEvent, readTheatreTrial, confirmTheatreIntegrity } from "../../lib/family.ts";
import { exportFamilyTransferCode, importFamilyTransferCode, readPlayLabStats, readProfileMeta, saveHouseName } from "../../lib/profile-store.ts";
import { type Age, type Role } from "../../../../packages/family/src/index.ts";

Page({
  _trialEpoch: -1, _trialVisible: false,
  data: {
    leanLaunch,
    storageUnavailable: false, readToken: 0,
    trial: trialSummary(readTheatreTrial()), trialToken: 0,
    state: readState(), avatar: "", avatarSupported: false,
    houseName: DEFAULT_HOUSE_NAME,
    renaming: false,
    houseNameDraft: DEFAULT_HOUSE_NAME,
    playLab: emptyPlayLabStats(0) as PlayLabStats,
    exportedPreview: "",
    exportedHint: "",
    importing: false,
    importDraft: "",
    importError: "",
    importSuccess: "",
    ages: catalog.ages,
    roles: [{ id: "parent", name: "爸爸 / 妈妈" }, { id: "grandparent", name: "爷爷奶奶 / 外公外婆" }, { id: "caregiver", name: "其他照护者" }],
    favorites: 0, stickers: 0, stories: 0, knowledgeLit: 0, knowledgeTotal: 2060,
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
  onShow() {
    this._readShown = true; this._readEpoch = familyClearEpoch(); this.rotateReadToken(); this.refreshStorage();
  },
  refreshStorage() {
    this._trialEpoch = familyClearEpoch(); this._trialVisible = true;
    this.retryStorage();
  },
  retryStorage() {
    const checked = readStateChecked();
    if (!checked.ok) { this.readPending(); this.setData({ trialToken: this.data.trialToken + 1 }); return false; }
    // Do not create records just to display a disabled/missing observation window.
    if (checked.state.theatreTrial.enabled) {
      const d = new Date(), date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      theatreTrialEvent({ type: "observe", date }, this._trialEpoch);
    }
    const latest = readStateChecked();
    if (!latest.ok) { this.readPending(); this.setData({ trialToken: this.data.trialToken + 1 }); return false; }
    const state = latest.state;
    const kc = readKnowledgeCounts();
    const meta = readProfileMeta();
    const playLab = readPlayLabStats();
    this.setData({
      storageUnavailable: false,
      trial: trialSummary(state.theatreTrial),
      trialToken: this.data.trialToken + 1,
      state,
      avatar: readAvatar(),
      avatarSupported: !!wx.canIUse?.("button.open-type.chooseAvatar"),
      houseName: meta.houseName,
      houseNameDraft: meta.houseName,
      playLab,
      favorites: state.favorites.length,
      stickers: state.stickers.length,
      stories: Object.keys(state.stories).filter(id => catalog.stories.some(s => s.id === id)).length,
      knowledgeLit: kc.lit,
      knowledgeTotal: kc.total,
    });
    return true;
  },
  learning() {
    if (!patchState({ ready: true })) return;
    if (!grantAdult()) return;
    wx.navigateTo({ url: "/pages/family-adult/family-adult" });
  },
  openAtlas() {
    wx.navigateTo({ url: knowledgeAtlasUrl });
  },
  openSolitaire() {
    wx.navigateTo({ url: "/subpackages/play-lab/solitaire/solitaire", fail: () => wx.showToast({ title: "请稍后重试", icon: "none" }) });
  },
  openLever() {
    wx.navigateTo({ url: "/subpackages/play-lab/lever/lever", fail: () => wx.showToast({ title: "请稍后重试", icon: "none" }) });
  },
  openShadow() {
    wx.navigateTo({ url: "/subpackages/play-lab/shadow/shadow", fail: () => wx.showToast({ title: "请稍后重试", icon: "none" }) });
  },
  favorites() {
    if (!patchState({ ready: true })) return;
    if (!grantAdult()) return;
    wx.navigateTo({ url: "/pages/family-adult/family-adult?favorites=1" });
  },
  startRename() {
    this.setData({ renaming: !this.data.renaming, houseNameDraft: this.data.houseName });
  },
  onHouseNameInput(e: WechatMiniprogram.Input) {
    this.setData({ houseNameDraft: String(e.detail?.value ?? "") });
  },
  confirmRename() {
    const res = saveHouseName(this.data.houseNameDraft);
    if (!res.ok) {
      wx.showToast({ title: "保存失败，请重试", icon: "none" });
      return;
    }
    this.setData({ renaming: false, houseName: res.meta.houseName, houseNameDraft: res.meta.houseName });
    wx.showToast({ title: "小屋名称已保存在本机", icon: "none" });
  },
  cancelRename() {
    this.setData({ renaming: false, houseNameDraft: this.data.houseName });
  },
  copyTransferCode() {
    const code = exportFamilyTransferCode(this.data.state);
    const preview = code.length > 34 ? `${code.slice(0, 20)}…${code.slice(-10)}` : code;
    const hint = `已包含「${this.data.houseName}」· ${this.data.knowledgeLit} 张星卡 · ${this.data.playLab.trainTickets} 张车票 · 杠杆第 ${this.data.playLab.leverMaxLevel} 关 · 光影第 ${this.data.playLab.shadowMaxLevel} 幕`;
    this.setData({ exportedPreview: preview, exportedHint: hint, importing: false, importError: "", importSuccess: "" });
    try {
      wx.setClipboardData({
        data: code,
        success: () => wx.showToast({ title: "迁移码已复制，可发给自己备存", icon: "none" }),
        fail: () => wx.showToast({ title: "迁移码已生成", icon: "none" }),
      });
    } catch {
      wx.showToast({ title: "迁移码已生成", icon: "none" });
    }
  },
  closeExportPreview() {
    this.setData({ exportedPreview: "", exportedHint: "" });
  },
  toggleImportBox() {
    const importing = !this.data.importing;
    this.setData({ importing, exportedPreview: "", exportedHint: "", importError: "", importSuccess: "" });
  },
  onImportInput(e: WechatMiniprogram.TextareaInput) {
    this.setData({ importDraft: String(e.detail?.value ?? ""), importError: "" });
  },
  pasteFromClipboard() {
    try {
      wx.getClipboardData({
        success: (res) => {
          const text = String(res?.data ?? "").trim();
          if (!text) {
            this.setData({ importError: "剪贴板为空，请先复制迁移码。" });
            return;
          }
          this.setData({ importDraft: text, importError: "" });
        },
        fail: () => this.setData({ importError: "请长按上方输入框手动粘贴迁移码。" }),
      });
    } catch {
      this.setData({ importError: "请长按上方输入框手动粘贴迁移码。" });
    }
  },
  applyImportCode() {
    const res = importFamilyTransferCode(this.data.importDraft, readState, patchState);
    if (!res.ok) {
      this.setData({ importError: res.reason, importSuccess: "" });
      return;
    }
    this.retryStorage();
    this.setData({
      importing: false,
      importDraft: "",
      importError: "",
      importSuccess: `已与本机无损合并「${res.houseName}」：星卡 ${res.litCount} 张 · 车票 ${res.trainTickets} 张`,
    });
    wx.showToast({ title: "进度已合并恢复！", icon: "none" });
  },
  chooseRole(e: WechatMiniprogram.TouchEvent) {
    const role = e.currentTarget.dataset.id as Role;
    if (!["parent", "grandparent", "caregiver"].includes(role)) return;
    if (patchState({ role })) this.retryStorage();
  },
  chooseAvatar(e: { detail: { avatarUrl?: string } }) {
    if (saveAvatar(e.detail.avatarUrl)) this.refreshStorage();
  },
  avatarError() {
    this.setData({ avatar: "" });
  },
  removeAvatar() {
    if (clearAvatar()) this.refreshStorage();
  },
  chooseAge(e: WechatMiniprogram.TouchEvent) {
    const age = e.currentTarget.dataset.id as Age;
    if (!catalog.ages.some((a) => a.id === age)) return;
    if (patchState({ age })) this.retryStorage();
  },
  large() {
    if (patchState(latest => ({ large: !latest.large }))) this.retryStorage();
  },
  limit(e: WechatMiniprogram.TouchEvent) {
    const limit = Number(e.currentTarget.dataset.value);
    if ([5, 10, 15].includes(limit) && patchState({ limit })) this.retryStorage();
  },

  onHide() { this._readShown = false; this.rotateReadToken(); this._trialVisible = false; },
  onUnload() { this.onHide(); },
  trialActionOk(e: WechatMiniprogram.TouchEvent) { return !this.data.storageUnavailable && this._trialVisible && this._trialEpoch === familyClearEpoch() && String(e.currentTarget.dataset.token) === String(this.data.trialToken); },
  toggleTrial(e: WechatMiniprogram.TouchEvent) {
    if (!this.trialActionOk(e)) return;
    if (toggleTheatreTrial(this._trialEpoch)) this.retryStorage();
  },
  integrityTrial(e: WechatMiniprogram.TouchEvent) {
    if (!this.trialActionOk(e) || !['yes', 'no'].includes(e.currentTarget.dataset.id)) return;
    if (confirmTheatreIntegrity(e.currentTarget.dataset.id === 'yes', this._trialEpoch)) this.retryStorage();
  },
  clear() {
    wx.showModal({
      title: "清除本机亲子记录？",
      content:
        "将移除本机小屋名称、头像文件、角色与声音偏好、年龄段、收藏、星图点亮记录与新游戏进度、休息计时。不影响其他应用，也不会删除旧一日实验室记录。",
      success: (r) => {
        if (r.confirm && clearFamily()) {
          this.rotateReadToken();
          this.setData({ renaming: false, exportedPreview: "", exportedHint: "", importing: false, importDraft: "", importError: "", importSuccess: "" });
          if (this._readShown) {
            this._readEpoch = familyClearEpoch();
            this.refreshStorage();
          }
        }
      },
    });
  },
});
