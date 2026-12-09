import { readStateChecked, setLarge } from "../../runtime.ts";
Page({
  data: { large: false, available: false, message: "" },
  onShow() {
    this.refresh();
  },
  refresh() {
    const r = readStateChecked();
    this.setData({
      available: r.ok,
      large: r.ok && r.state.large,
      message: r.ok ? "" : "暂时读不到本机设置，请重试。",
    });
  },
  toggle() {
    if (setLarge(!this.data.large)) this.refresh();
    else this.setData({ message: "字号未保存，请重试。" });
  },
  play() {
    if (!this.data.available) return;
    wx.navigateTo({
      url: "/subpackages/road-delivery/play/play",
      fail: () => this.setData({ message: "暂时打不开游戏，请重试。" }),
    });
  },
});
