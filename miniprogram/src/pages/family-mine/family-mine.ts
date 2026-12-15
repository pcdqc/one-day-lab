import { trialSummary } from '../../../../packages/family/theatre-trial.ts';
import { readAvatar, saveAvatar, clearAvatar } from "../../lib/avatar.ts";
import { catalog, leanLaunch, knowledgeAtlasUrl, readKnowledgeCounts, readState, patchState, grantAdult, clearFamily, familyClearEpoch, readStateChecked, toggleTheatreTrial, theatreTrialEvent, readTheatreTrial, confirmTheatreIntegrity } from "../../lib/family.ts";
import { type Age, type Role } from "../../../../packages/family/src/index.ts";
Page({
  _trialEpoch: -1, _trialVisible: false,
  data: {
    leanLaunch,
    storageUnavailable: false, readToken: 0,
    trial: trialSummary(readTheatreTrial()), trialToken:0,
    state: readState(), avatar: "", avatarSupported: false,
    ages: catalog.ages,
    roles: [{id:"parent",name:"爸爸 / 妈妈"},{id:"grandparent",name:"爷爷奶奶 / 外公外婆"},{id:"caregiver",name:"其他照护者"}],
    favorites: 0, stickers: 0, stories: 0, knowledgeLit: 0, knowledgeTotal: 48,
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
    this._trialEpoch=familyClearEpoch();this._trialVisible=true;
    this.retryStorage();
  },
  retryStorage() {
    const checked = readStateChecked();
    if (!checked.ok) { this.readPending(); this.setData({ trialToken: this.data.trialToken+1 }); return false; }
    // Do not create records just to display a disabled/missing observation window.
    if (checked.state.theatreTrial.enabled) {
      const d=new Date(),date=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
      theatreTrialEvent({type:"observe",date},this._trialEpoch);
    }
    const latest = readStateChecked();
    if (!latest.ok) { this.readPending(); this.setData({ trialToken: this.data.trialToken+1 }); return false; }
    const state = latest.state;
    const kc = readKnowledgeCounts();
    this.setData({ storageUnavailable: false, trial: trialSummary(state.theatreTrial), trialToken: this.data.trialToken+1,
      state, avatar: readAvatar(), avatarSupported: !!wx.canIUse?.("button.open-type.chooseAvatar"),
      favorites: state.favorites.length, stickers: state.stickers.length,
      stories: Object.keys(state.stories).filter(id => catalog.stories.some(s => s.id === id)).length,
      knowledgeLit: kc.lit, knowledgeTotal: kc.total });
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
  favorites() {
    if (!patchState({ ready: true })) return;
    if (!grantAdult()) return;
    wx.navigateTo({ url: "/pages/family-adult/family-adult?favorites=1" });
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

  onHide(){this._readShown=false;this.rotateReadToken();this._trialVisible=false;},
  onUnload(){this.onHide();},
  trialActionOk(e:WechatMiniprogram.TouchEvent){return !this.data.storageUnavailable&&this._trialVisible&&this._trialEpoch===familyClearEpoch()&&String(e.currentTarget.dataset.token)===String(this.data.trialToken);},
  toggleTrial(e:WechatMiniprogram.TouchEvent){
    if(!this.trialActionOk(e))return;
    if (toggleTheatreTrial(this._trialEpoch)) this.retryStorage();
  },
  integrityTrial(e:WechatMiniprogram.TouchEvent){
    if(!this.trialActionOk(e)||!['yes','no'].includes(e.currentTarget.dataset.id))return;
    if (confirmTheatreIntegrity(e.currentTarget.dataset.id==='yes',this._trialEpoch)) this.retryStorage();
  },
  clear() {
    wx.showModal({
      title: "清除本机亲子记录？",
      content:
        "将移除本机头像文件、角色与声音偏好、年龄段、游戏准备确认、收藏、情境进度、贴纸、小花园摆放、戏班准备与试玩记录、休息计时。不影响其他应用，也不会删除旧一日实验室记录。",
      success: (r) => {
        if (r.confirm && clearFamily()) {
          this.rotateReadToken();
          if (this._readShown) {
            this._readEpoch = familyClearEpoch();
            this.refreshStorage();
          }
        }
      },
    });
  },
});
