import { readAvatar, saveAvatar, clearAvatar } from "../../lib/avatar.ts";
import { catalog, readState, patchState, grantAdult, clearFamily } from "../../lib/family.ts";
import { type Age, type Role } from "../../../../packages/family/src/index.ts";
Page({
  data: {
    state: readState(), avatar: "", avatarSupported: false,
    ages: catalog.ages,
    roles: [{id:"parent",name:"爸爸 / 妈妈"},{id:"grandparent",name:"爷爷奶奶 / 外公外婆"},{id:"caregiver",name:"其他照护者"}],
    favorites: 0, stickers: 0, stories: 0,
  },
  onShow() {
    const state = readState();
    this.setData({ state, avatar: readAvatar(), avatarSupported: !!wx.canIUse?.("button.open-type.chooseAvatar"),
      favorites: state.favorites.length, stickers: state.stickers.length,
      stories: Object.keys(state.stories).filter(id => catalog.stories.some(s => s.id === id)).length });
  },
  learning() {
    if (!patchState({ ready: true })) return;
    grantAdult();
    wx.navigateTo({ url: "/pages/family-adult/family-adult" });
  },
  favorites() {
    if (!patchState({ ready: true })) return;
    grantAdult();
    wx.navigateTo({ url: "/pages/family-adult/family-adult?favorites=1" });
  },
  chooseRole(e: WechatMiniprogram.TouchEvent) {
    const role = e.currentTarget.dataset.id as Role;
    if (!["parent", "grandparent", "caregiver"].includes(role)) return;
    patchState({ role });
    this.onShow();
  },
  chooseAvatar(e: { detail: { avatarUrl?: string } }) {
    if (saveAvatar(e.detail.avatarUrl)) this.onShow();
  },
  avatarError() {
    this.setData({ avatar: "" });
  },
  removeAvatar() {
    if (clearAvatar()) this.onShow();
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

  clear() {
    wx.showModal({
      title: "清除本机亲子记录？",
      content:
        "将移除本机头像文件、角色与声音偏好、年龄段、游戏准备确认、收藏、情境进度、贴纸、小花园摆放与休息计时。不影响其他应用，也不会删除旧一日实验室记录。",
      success: (r) => {
        if (r.confirm && clearFamily()) {
          this.onShow();
        }
      },
    });
  },
});
