// Caregiver-selected images stay in two app-owned local slots. Never fetch URLs.
const KEY = "family-avatar:v1";
function paths() {
  const root = wx.env?.USER_DATA_PATH;
  return root ? [0, 1].map(n => `${root}/family-caregiver-avatar-${n}.png`) : [];
}
function selection(): number | undefined {
  const value = wx.getStorageSync(KEY);
  return value === 0 || value === 1 ? value : undefined;
}
function clean(keep?: number): boolean {
  try {
    const fs = wx.getFileSystemManager();
    for (const [i, path] of paths().entries()) {
      if (i === keep) continue;
      let exists = true;
      try { fs.accessSync(path); } catch { exists = false; }
      if (exists) fs.unlinkSync(path);
    }
    return true;
  } catch { return false; }
}
export function readAvatar(): string {
  try {
    const index = selection();
    clean(index);
    const path = index === undefined ? "" : paths()[index];
    if (!path) return "";
    wx.getFileSystemManager().accessSync(path);
    return path;
  } catch { return ""; }
}
export function saveAvatar(source: unknown): boolean {
  if (typeof source !== "string" || !source) return false;
  let next: number | undefined;
  try {
    const fs = wx.getFileSystemManager();
    const slots = paths();
    if (slots.length !== 2 || slots.includes(source)) throw Error("Invalid selection");
    const info = fs.statSync(source, false) as WechatMiniprogram.Stats;
    if (!info.isFile() || info.size <= 0 || info.size > 5 * 1024 * 1024) throw Error("Invalid image size");
    next = selection() === 0 ? 1 : 0;
    fs.copyFileSync(source, slots[next]);
    wx.setStorageSync(KEY, next);
  } catch {
    // Keep the previous selection if copying or storing the new one failed.
    try { clean(selection()); } catch { /* Retry cleanup on next visit. */ }
    wx.showToast({ title: "头像未保存，可重试或使用默认头像", icon: "none" });
    return false;
  }
  if (!clean(next)) wx.showToast({ title: "新头像已保存，旧文件待下次清理", icon: "none" });
  return true;
}
export function clearAvatar(): boolean {
  try {
    if (!clean()) throw Error("Cleanup failed");
    wx.removeStorageSync(KEY);
    return true;
  } catch {
    wx.showToast({ title: "头像清除未完成，请重试", icon: "none" });
    return false;
  }
}
