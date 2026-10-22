import {
  readFamilySnapshot, readStateChecked,
  childBudget,
  addSticker,
  catalog,
  reviewed,
  goHome,
  saveGarden, familyClearEpoch,
} from "../../lib/family.ts";
import {
  GAMES,
  makeTasks,
  parseInvite,
  formatInvite,
  type Game,
  type Task,
} from "../../../../packages/family/src/index.ts";
import { createKitchen, reduceKitchen, kitchenFeedback, type Counts, type KitchenState, type KitchenAction, type GuestId } from "../../../../packages/family/kitchen.ts";
import { availableDecorations, normalizeGarden, reduceGarden, type DecorationId, type GardenLayout } from "../../../../packages/family/decorate.ts";
const decorations: Record<DecorationId, { icon: string; name: string }> = {
  sprout: { icon: "🌱", name: "小芽" }, tree: { icon: "🌳", name: "小树" }, sun: { icon: "☀", name: "太阳" },
  kitchen: { icon: "🍎", name: "苹果贴纸" }, train: { icon: "🚂", name: "火车贴纸" },
  garden: { icon: "🌼", name: "小花贴纸" }, team: { icon: "🤝", name: "合作贴纸" },
};
function gardenBoard(layout: GardenLayout, tool: DecorationId | "take", earned: readonly string[], undo = false) {
  const selected = tool === "take" ? { icon: "↶", name: "取回" } : decorations[tool];
  return { gardenLayout: layout, gardenTool: tool, gardenToolIcon: selected.icon,
    gardenPalette: availableDecorations(earned).map(id => ({ id, ...decorations[id] })), gardenCanUndo: undo,
    gardenCells: layout.map((id, index) => ({ index, icon: id ? decorations[id].icon : "＋",
      label: `第${index + 1}块，${id ? decorations[id].name : "空地"}，${tool === "take" ? "点此取回" : "放入" + selected.name}` })),
  };
}
const names = {
  kitchen: "数量小厨房",
  train: "规律小火车",
  garden: "图字小花园",
};
// In-page scenes share the native scroll offset. Reset after the new view renders.
const scrollStart = () => wx.pageScrollTo({ scrollTop: 0, duration: 0 });
const kitchenFoods = [{ id: "apple", icon: "🍎", name: "苹果" }, { id: "strawberry", icon: "🍓", name: "草莓" }] as const;
const kitchenFriends = [{ id: "rabbit", name: "兔子" }, { id: "bear", name: "小熊" }] as const;
type KitchenResponseKind = "" | "select" | "add" | "remove" | "retry" | "received" | "cheer";
function kitchenResponse(run = 0, kind: KitchenResponseKind = "", guest: GuestId | "" = "", snack = "") {
  return [{ run, kind, guest, snack }];
}
function foodPictures(counts: Counts) {
  return kitchenFoods.flatMap(food => Array.from({ length: counts[food.id] }, (_, index) => ({ id: `${food.id}-${index}`, food: food.id, icon: food.icon, name: food.name })));
}
function kitchenBoard(kitchen: KitchenState | null) {
  const feedback = kitchen ? kitchenFeedback(kitchen) : null;
  const selected = kitchenFriends.find(friend => friend.id === kitchen?.selected);
  const change = kitchen?.orderChanged ? kitchen.task.changedOrder : null;
  const from = change && kitchenFoods.find(food => kitchen!.task.orders[change.guest][food.id] > change.order[food.id]);
  const to = change && kitchenFoods.find(food => kitchen!.task.orders[change.guest][food.id] < change.order[food.id]);
  return {
    kitchen, kitchenNoticeSuccess: false, kitchenResponses: kitchenResponse(),
    kitchenGuests: kitchen && feedback ? kitchenFriends.map(friend => ({
      ...friend, selected: kitchen.selected === friend.id, checked: kitchen.receipts[friend.id] !== "editing",
      received: kitchen.receipts[friend.id] === "received", matched: kitchen.receipts[friend.id] === "received",
      order: foodPictures(feedback.orders[friend.id]), plate: foodPictures(kitchen.plates[friend.id]),
      missing: foodPictures(feedback.guests[friend.id].missing), extra: foodPictures(feedback.guests[friend.id].extra),
      changed: kitchen.orderChanged && change?.guest === friend.id,
    })) : [],
    kitchenSelectedName: selected?.name ?? "",
    kitchenCanSend: !!kitchen && !!selected && kitchen.phase === "edit" && kitchen.receipts[selected.id] !== "received",
    kitchenCanAdd: !!kitchen && !!selected && kitchen.phase === "edit" && kitchen.plates[selected.id].apple + kitchen.plates[selected.id].strawberry < 4,
    kitchenCanChange: kitchen?.task.level === 3 && !kitchen.orderChanged && kitchen.phase === "edit",
    kitchenChange: change && from && to ? { guest: change.guest, name: kitchenFriends.find(friend => friend.id === change.guest)!.name, from: from.icon, to: to.icon } : null,
  };
}
function kitchenDemoFrames() {
  let state = createKitchen({ rules: 2, level: 1, orders: { rabbit: { apple: 2, strawberry: 0 }, bear: { apple: 0, strawberry: 1 } }, changedOrder: null })!;
  const actions: (KitchenAction | null)[] = [null,
    { type: "select", guest: "rabbit" }, { type: "add", guest: "rabbit", food: "apple" },
    { type: "add", guest: "rabbit", food: "strawberry" }, { type: "remove", guest: "rabbit", food: "strawberry" },
    { type: "add", guest: "rabbit", food: "apple" }, { type: "serveGuest", guest: "rabbit" },
    { type: "select", guest: "bear" }, { type: "add", guest: "bear", food: "strawberry" },
    { type: "serveGuest", guest: "bear" }, null, null];
  const lines = ["先看两张小订单", "点兔子的盘子", "放一个苹果", "这份草莓放错了，点它拿回来", "拿回草莓，盘子保留", "兔子的摆好了，点送给兔子", "兔子收到了，再选另一位", "换到小熊的盘子", "点送给小熊", "送到了，一起开点心会", "点兔子，让它先打招呼", "小熊跟着挥手，你也来试试"];
  return actions.map((action, index) => {
    if (action) state = reduceKitchen(state, action);
    const board = kitchenBoard(state);
    return { guests: board.kitchenGuests, line: lines[index], send: index === 5 || index === 8, served: state.phase === "served",
      button: board.kitchenSelectedName ? `🍽 送给${board.kitchenSelectedName} →` : state.phase === "served" ? "✓ 两位朋友收到了" : state.receipts.rabbit === "received" ? "✓ 兔子收到了" : "先选一个盘子" };
  });
}
const kitchenDemo = kitchenDemoFrames();
Page({
  _kitchenResponseRun: 0,
  _timer: null as ReturnType<typeof setInterval> | null,
  _demoTimer: null as ReturnType<typeof setInterval> | null,
  _makerTimer: null as ReturnType<typeof setInterval> | null,
  _visible: false,
  _clockRun: 0,
  _makerRun: 0,
  _demoRun: 0,
  _taskEpoch: 0,
  _gardenEpoch: 0,
  _gardenClearEpoch: 0,
  _gardenLoaded: false,
  _gardenPrevious: null as GardenLayout | null,
  data: { storageUnavailable: false, storageToken: 0, rewardPending: false,
    reviewed,
    view: "menu",
    game: "kitchen" as Game,
    name: names.kitchen,
    level: 1,
    seed: 1,
    tasks: [] as Task[],
    task: null as Task | null,
    taskToken: 0,
    index: 0,
    count: 0,
    plate: [] as string[],
    kitchenRules: 1 as 1 | 2,
    kitchenFoods, ...kitchenBoard(null),
    kitchenDemoGuests: kitchenDemo[0].guests, kitchenDemoLine: "", kitchenDemoButton: "", kitchenDemoSend: false, kitchenDemoServed: false, kitchenDemoFrame: 0, kitchenDemoRun: 0,
    correct: false,
    hint: false,
    demo: false,
    demoStep: 0,
    demoCount: 0,
    demoPlate: [] as string[],
    demoFinished: false,
    picked: "",
    feedback: "",
    stickers: [] as string[],
    ...gardenBoard(normalizeGarden(undefined, []), "sprout", []),
    gardenToken: 0, gardenUnsaved: false,
    invite: null as ReturnType<typeof parseInvite>,
    inviteMessage: "",
    shareReady: false,
    makerPattern: [] as string[],
    makerGroups: [] as string[][],
    makerCount: 0,
    makerPlaying: false,
  },
  _shown: false, _shownEpoch: -1, _storageToken: 0,
  rotateStorageToken() { ++this._storageToken; if (this.data.storageUnavailable) this.setData({ storageToken: this._storageToken }); },
  permission() {
    const result = readStateChecked();
    if (!result.ok) { this.storageFailed(); return null; }
    return result;
  },
  snapshot(active = false) {
    const permission = this.permission(); if (!permission) return null;
    if (!permission.state.playReady) { this._visible = false; this.pausePage(); return null; }
    const result = readFamilySnapshot(active);
    if (!result.ok) { this.storageFailed(); return null; }
    if (!result.state.playReady) { this._visible = false; this.pausePage(); return null; }
    return result;
  },
  storageFailed() {
    if (this.data.storageUnavailable) return;
    this.rotateStorageToken(); this.setData({ storageUnavailable: true, storageToken: this._storageToken }); this._visible = false; this._clockRun++;
    if (this._timer) clearInterval(this._timer); this._timer = null;
    this.stopMaker(); this.closeDemo(); this.clearKitchenResponse(); this.invalidateGarden(); this.setData({ taskToken: ++this._taskEpoch });
  },
  retryStorage(e?: WechatMiniprogram.TouchEvent) {
    const token = e?.currentTarget?.dataset?.storageToken;
    if (!this._shown || this._shownEpoch !== familyClearEpoch() || !this.data.storageUnavailable
      || (token !== this.data.storageToken && token !== String(this.data.storageToken))) return;
    this.rotateStorageToken(); this.resumeStorage();
  },
  retryReward() { if (!this._visible || !this.clock() || !this.data.rewardPending) return; this.task(); },
  onLoad(q: Record<string, string | undefined> = {}) {
    const invite = parseInvite(q.challenge, catalog.version);
    this.setData({
      invite,
      inviteMessage: q.challenge
        ? invite
          ? "收到同题邀请，准备好了再开始。"
          : "这张邀请已失效，可以选一个普通游戏。"
        : "",
    });
  },
  prepareEntry() {
    const i = this.data.invite;
    const code = i ? formatInvite(i, catalog.version) : null;
    const challenge = code ? `&challenge=${code}` : "";
    wx.reLaunch({ url: "/pages/family-home/family-home?prepare=1&destination=kids" + challenge });
  },
  onShow() {
    this._shown = true; this._shownEpoch = familyClearEpoch(); this.rotateStorageToken(); this.resumeStorage();
  },
  resumeStorage() {
    if (!this._shown || this._shownEpoch !== familyClearEpoch()) return;
    this._visible = false;
    this.syncGardenClear();
    const permission = this.permission(); if (!permission) return;
    const s = permission.state; this.setData({ storageUnavailable: false });
    if (!s.playReady) {
      this.prepareEntry();
      return;
    }
    const snapshot = this.snapshot(false); if (!snapshot) return;
    this._visible = true;
    this.setData({ stickers: snapshot.state.stickers, taskToken: ++this._taskEpoch });
    this.invalidateGarden();
    if (!this.clock()) return;
    if (!this._timer) {
      const run = this._clockRun;
      this._timer = setInterval(() => {
        if (this._visible && run === this._clockRun) this.clock();
      }, 1000);
    }
  },
  onHide() {
    this._shown = false; this.rotateStorageToken(); this.pausePage();
  },
  pausePage() {
    const wasVisible = this._visible;
    this._visible = false;
    this._clockRun++;
    this.invalidateGarden();
    this.stopMaker();
    this.closeDemo();
    // Account for the final foreground interval before preserving the scene.
    if (wasVisible && this._gardenClearEpoch === familyClearEpoch()) {
      const snapshot = this.snapshot(false);
      if (snapshot && snapshot.budget.restUntil > Date.now()) this.showView("rest");
    }
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
  },
  onUnload() {
    this.onHide();
    if (this.data.task?.kitchen) this.setData({ hint: false });
  },
  clock() {
    if (!this._shown || !this._visible) return false;
    if (this._gardenClearEpoch !== familyClearEpoch()) { this._visible = false; this.pausePage(); this.syncGardenClear(); return false; }
    const snapshot = this.snapshot(this._visible && ["game", "maker", "decorate"].includes(this.data.view)); if (!snapshot) return false;
    if (!snapshot.state.playReady || snapshot.epoch !== this._gardenClearEpoch) { this.resumeStorage(); return false; }
    const b = snapshot.budget;
    if (b.restUntil > Date.now()) {
      this.stopMaker();
      this.closeDemo();
      this.showView("rest");
    }
    else if (this.data.view === "rest") this.showView("menu");
    return true;
  },
  active(view: "game" | "maker") {
    if (!this._visible) return false;
    if (!this.clock()) return false;
    return this._visible && this.data.view === view;
  },
  taskEvent(e?: WechatMiniprogram.TouchEvent) {
    if (!this.active("game")) return false;
    const { task, tasks, index, game, taskToken } = this.data;
    const d = e?.currentTarget?.dataset;
    return !!task && task.game === game && tasks[index]?.id === task.id &&
      tasks[index]?.game === game && !!d &&
      (d.taskToken === taskToken || d.taskToken === String(taskToken)) &&
      (d.taskIndex === index || d.taskIndex === String(index)) && d.taskId === task.id;
  },
  showView(view: "menu" | "rest") {
    if (this.data.view !== view) { this.clearKitchenResponse(); this.invalidateGarden(); this.setData({ view, ...(this.data.task?.kitchen ? { hint: false } : {}) }, scrollStart); }
  },
  invalidateGarden() { this.setData({ gardenToken: ++this._gardenEpoch }); },
  syncGardenClear() {
    const epoch = familyClearEpoch();
    if (epoch === this._gardenClearEpoch) return false;
    this._gardenClearEpoch = epoch; this._gardenLoaded = false; this._gardenPrevious = null;
    this.setData({ ...gardenBoard(normalizeGarden(undefined, []), "sprout", []), gardenUnsaved: false, rewardPending: false });
    this.invalidateGarden(); return true;
  },
  gardenAction(e?: WechatMiniprogram.TouchEvent) {
    if (!this._visible) return;
    if (this._gardenClearEpoch !== familyClearEpoch()) {
      this._visible = false; this.pausePage(); this.syncGardenClear();
      const permission = this.permission();
      if (permission && !permission.state.playReady) this.prepareEntry();
      return;
    }
    if (!this.clock()) return;
    if (this.syncGardenClear()) { this.resumeStorage(); return; }
    const d = e?.currentTarget?.dataset;
    if (!d || (d.gardenToken !== this.data.gardenToken && d.gardenToken !== String(this.data.gardenToken))) return;
    const action = d.action;
    if (action === "open" && ["menu", "done"].includes(this.data.view)) {
      this.stopMaker(); this.closeDemo();
      const snapshot = this.snapshot(true); if (!snapshot) return;
      const s = snapshot.state;
      if (!this._gardenLoaded) {
        this._gardenPrevious = null; this._gardenLoaded = true;
        this.setData({ ...gardenBoard(s.gardenLayout, "sprout", s.stickers), gardenUnsaved: false });
      } else this.setData(gardenBoard(this.data.gardenLayout, this.data.gardenTool, s.stickers, !!this._gardenPrevious));
      this.invalidateGarden(); this.setData({ view: "decorate", shareReady: false, stickers: s.stickers }, scrollStart);
      return;
    }
    if (this.data.view !== "decorate") return;
    if (action === "menu" || action === "home") {
      this.invalidateGarden(); this.stopMaker(); this.closeDemo(); childBudget(false);
      if (action === "menu") this.setData({ view: "menu" }, scrollStart);
      else { this.pausePage(); goHome(); }
      return;
    }
    if (action === "retry") {
      if (this.data.gardenUnsaved) this.setData({ gardenUnsaved: !saveGarden(this.data.gardenLayout) });
      return;
    }
    if (action === "tool") {
      const tool = d.tool;
      if ((tool !== "take" && !this.data.gardenPalette.some(item => item.id === tool)) || tool === this.data.gardenTool) return;
      this.setData(gardenBoard(this.data.gardenLayout, tool, this.data.stickers, !!this._gardenPrevious));
      this.invalidateGarden(); return;
    }
    let layout: GardenLayout;
    if (action === "undo") {
      if (!this._gardenPrevious) return;
      layout = this._gardenPrevious; this._gardenPrevious = null;
    } else if (action === "place") {
      const index = typeof d.gardenIndex === "number" ? d.gardenIndex : typeof d.gardenIndex === "string" && /^[0-8]$/.test(d.gardenIndex) ? Number(d.gardenIndex) : NaN;
      layout = reduceGarden(this.data.gardenLayout, { type: "place", index, decoration: this.data.gardenTool === "take" ? null : this.data.gardenTool }, this.data.gardenPalette.map(item => item.id));
      if (layout === this.data.gardenLayout) return;
      this._gardenPrevious = this.data.gardenLayout;
    } else return;
    this.setData(gardenBoard(layout, this.data.gardenTool, this.data.stickers, !!this._gardenPrevious));
    this.invalidateGarden(); this.setData({ gardenUnsaved: !saveGarden(layout) });
  },
  selectLevel(e: WechatMiniprogram.TouchEvent) {
    if (!this._visible || this.data.view !== "menu" || !this.clock()) return;
    const n = Number(e.currentTarget.dataset.value);
    if ([1, 2, 3].includes(n)) this.setData({ level: n });
  },
  openMotion() {
    if (!this._visible || this.data.view !== "menu") return;
    if (!this.clock()) return;
    if (this.data.view !== "menu") return;
    this.pausePage(); if (this.data.storageUnavailable) return;
    const run = this._clockRun;
    const restore = () => {
      if (this._clockRun === run && !this._visible) this.resumeStorage();
    };
    try {
      wx.navigateTo({ url: "/pages/family-team/family-team?activity=motion", fail: restore });
    } catch { restore(); }
  },
  openCafe() {
    if (!this._visible || this.data.view !== "menu") return;
    if (!this.clock()) return;
    if (this.syncGardenClear()) { this.resumeStorage(); return; } if (this.data.view !== "menu") return;
    this.pausePage(); if (this.data.storageUnavailable) return; const run = this._clockRun;
    const restore = () => { if (this._clockRun === run && !this._visible) this.resumeStorage(); };
    try { wx.navigateTo({ url: "/pages/family-cafe/family-cafe", fail: restore }); } catch { restore(); }
  },
  openSnackShop() {
    if (!this._visible || this.data.view !== "menu") return;
    const clear = this._gardenClearEpoch;
    const invalidate = () => {
      this._visible = false; ++this._clockRun;
      if (this._timer) clearInterval(this._timer); this._timer = null;
      this.stopMaker(); this.closeDemo(); this.invalidateGarden();
    };
    if (clear !== familyClearEpoch()) { invalidate(); return; }
    const snapshot = this.snapshot(false); if (!snapshot) return;
    if (clear !== snapshot.epoch || !snapshot.state.playReady) { invalidate(); return; }
    if (!this.clock()) return; if (this.data.view !== "menu") return;
    this.pausePage(); if (this.data.storageUnavailable) return; const run = this._clockRun;
    const restore = () => {
      if (!this._shown || this._shownEpoch !== familyClearEpoch() || run !== this._clockRun || this._visible) return;
      if (clear !== familyClearEpoch()) { invalidate(); return; }
      const snapshot = this.snapshot(false); if (!snapshot) return;
      if (clear !== snapshot.epoch || !snapshot.state.playReady) { invalidate(); return; }
      this.resumeStorage();
    };
    try { wx.navigateTo({ url: "/pages/family-snack-shop/family-snack-shop", fail: restore }); } catch { restore(); }
  },
  start(e: WechatMiniprogram.TouchEvent) {
    const game = e.currentTarget.dataset.game as Game;
    if (!GAMES.includes(game)) return;
    this.begin(game, this.data.level, 1 + Math.floor(Math.random() * 99999999), game === "kitchen" ? 2 : 1);
  },
  invited() {
    if (this.data.invite) {
      const { game, level, seed, kitchenRules } = this.data.invite;
      this.begin(game, level, seed, kitchenRules ?? 1);
    }
  },
  begin(game: Game, level: number, seed: number, kitchenRules: 1 | 2 = 1) {
    if (!this._visible || !this.clock()) return;
    if (this.data.view === "decorate") { this.clock(); return; }
    if (!GAMES.includes(game) || (game === "kitchen" && kitchenRules !== 1 && kitchenRules !== 2)) return;
    const tasks = makeTasks(game, level, seed, kitchenRules);
    if (tasks.length !== 5) return;
    this.invalidateGarden();
    this.stopMaker();
    const snapshot = this.snapshot(true); if (!snapshot) return;
    if (!snapshot.state.playReady) { this.resumeStorage(); return; }
    if (snapshot.budget.restUntil > Date.now()) {
      this.showView("rest");
      return;
    }
    this.setData({
      game,
      level,
      seed, rewardPending: false,
      kitchenRules: game === "kitchen" ? kitchenRules : 1,
      name: game === "kitchen" && kitchenRules === 2 ? "兔熊小厨房" : names[game],
      tasks,
      index: 0,
      view: "game",
      shareReady: false,
    });
    this.task();

  },
  task() {
    this.closeDemo();
    const task = this.data.tasks[this.data.index];
    if (!task) {
      this.setData({ rewardPending: true });
      const snapshot = this.snapshot(false); if (!snapshot) return;
      if (!snapshot.state.playReady) { this.resumeStorage(); return; }
      if (snapshot.budget.restUntil > Date.now()) {
        this.showView("rest");
        return;
      }
      if (!addSticker(this.data.game)) { this.setData({ feedback: "这一轮玩好了，贴纸未保存，请重试。" }); this.snapshot(false); return; }
      const saved = this.snapshot(false); if (!saved) return;
      this.setData({ view: "done", rewardPending: false, stickers: saved.state.stickers }, scrollStart);
      return;
    }
    const kitchen = task.kitchen ? createKitchen(task.kitchen) : null;
    if (this.data.game === "kitchen" && this.data.kitchenRules === 2 && !kitchen) {
      childBudget(false); this.showView("menu"); return;
    }
    this.setData({
      task,
      count: 0,
      plate: [],
      correct: false,
      hint: false,
      demo: false,
      picked: "",
      feedback: "",
      ...kitchenBoard(kitchen),
    }, scrollStart);
  },
  add(e?: WechatMiniprogram.TouchEvent) {
    if (
      !this.taskEvent(e) ||
      !!this.data.task?.kitchen ||
      this.data.demo ||
      this.data.correct ||
      this.data.game !== "kitchen" ||
      this.data.task?.game !== "kitchen" ||
      this.data.count >= 10
    )
      return;
    const count = this.data.count + 1;
    this.setData({
      count,
      plate: Array(count).fill(this.data.task?.symbol ?? "🍎"),
      feedback: "",
    });
  },
  remove(e?: WechatMiniprogram.TouchEvent) {
    if (!this.taskEvent(e) || !!this.data.task?.kitchen ||
      this.data.demo || this.data.correct || this.data.game !== "kitchen" ||
      this.data.task?.game !== "kitchen" || this.data.count <= 0)
      return;
    const count = this.data.count - 1;
    this.setData({
      count,
      plate: this.data.plate.slice(0, count),
      feedback: "",
    });
  },
  serve(e?: WechatMiniprogram.TouchEvent) {
    if (!this.taskEvent(e) || !!this.data.task?.kitchen ||
      this.data.demo || this.data.correct || this.data.game !== "kitchen" ||
      this.data.task?.game !== "kitchen")
      return;
    const correct = this.data.count === this.data.task.target;
    this.setData({
      correct,
      hint: !correct,
      feedback: correct
        ? "送到了！每位朋友一份。"
        : "对着小圆点数一数，可以放入，也可以取回。",
    });
  },
  choose(e: WechatMiniprogram.TouchEvent) {
    if (!this.taskEvent(e) ||
      this.data.demo || this.data.correct || !this.data.task ||
      (this.data.game !== "train" && this.data.game !== "garden") ||
      this.data.task.game !== this.data.game)
      return;
    const value = e?.currentTarget?.dataset?.value;
    if (typeof value !== "string" || !this.data.task.options.includes(value)) return;
    const correct = value === this.data.task.answer;
    this.setData({
      correct,
      picked: value,
      hint: !correct,
      feedback: correct
        ? this.data.game === "garden" ? "找到啦，种下一朵花！" : "接上了，小火车可以出发了！"
        : this.data.game === "garden" ? "对照上面的字，再试试。" : "再看看上面的参照，换一个试试。",
    });
  },
  kitchenAction(e: WechatMiniprogram.TouchEvent) {
    if (!this.taskEvent(e) || this.data.kitchenRules !== 2 || !this.data.task?.kitchen || !this.data.kitchen) return;
    const data = e.currentTarget.dataset, action = data.action;
    if (this.data.demo) {
      if (data.demoRun !== this.data.kitchenDemoRun && data.demoRun !== String(this.data.kitchenDemoRun)) return;
      if (action === "close-demo") this.closeDemo();
      if (action === "replay-demo") this.openKitchenDemo();
      return;
    }
    if (action === "menu") { this.menu(); return; }
    if (action === "home") { this.home(); return; }
    const state = this.data.kitchen;
    if (action === "cheer") {
      const guest = kitchenFriends.find(friend => friend.id === data.guest);
      if (state.phase !== "served" || !guest) return;
      this.setData({ kitchenResponses: kitchenResponse(++this._kitchenResponseRun, "cheer", guest.id), taskToken: ++this._taskEpoch });
      return;
    }
    if (state.phase === "served") return;
    if (action === "help") { this.setData({ hint: !this.data.hint }); return; }
    if (action === "demo") { this.openKitchenDemo(); return; }
    let event: KitchenAction;
    if (action === "select" || action === "takeBack" || action === "serveGuest" || action === "add" || action === "remove") {
      const friend = kitchenFriends.find(friend => friend.id === data.guest);
      if (!friend) return;
      if (action === "select" || action === "takeBack" || action === "serveGuest") event = { type: action, guest: friend.id };
      else {
        const food = kitchenFoods.find(food => food.id === data.food);
        if (!food) return;
        event = { type: action, guest: friend.id, food: food.id };
      }
    } else if (action === "changeOrder") event = { type: action };
    else return;
    const next = reduceKitchen(state, event);
    if (next === state) return;
    const boundary = next.selected !== state.selected || next.orderChanged !== state.orderChanged || next.phase !== state.phase || event.type === "serveGuest" || event.type === "takeBack";
    const recipient = event.type === "serveGuest" ? kitchenFriends.find(friend => friend.id === event.guest)!.name : "";
    const kind: KitchenResponseKind = event.type === "serveGuest" ? next.receipts[event.guest] === "received" ? "received" : "retry" : event.type === "select" || event.type === "add" || event.type === "remove" ? event.type : "";
    const responseGuest = "guest" in event ? event.guest : "";
    const snack = event.type === "add" ? `${event.food}-${next.plates[event.guest][event.food] - 1}` : "";
    this.setData({ ...kitchenBoard(next), taskToken: boundary ? ++this._taskEpoch : this._taskEpoch,
      kitchenResponses: kitchenResponse(++this._kitchenResponseRun, kind, responseGuest, snack),
      kitchenNoticeSuccess: event.type === "serveGuest" && next.receipts[event.guest] === "received",
      correct: next.phase === "served", hint: next.phase === "served" ? false : this.data.hint,
      feedback: event.type === "serveGuest" ? next.phase === "served" ? "送到啦，两位朋友都收到了！" : next.receipts[event.guest] === "received" ? `送到啦，${recipient}收到了。再选另一位。` : `看看${recipient}的小订单，拿回来改一改也可以。` : "",
    });
  },
  clearKitchenResponse() {
    if (this.data.kitchenResponses[0].kind) this.setData({ kitchenResponses: kitchenResponse(++this._kitchenResponseRun) });
  },
  showKitchenDemoFrame(index: number) {
    const frame = kitchenDemo[index];
    if (frame) this.setData({ kitchenDemoFrame: index, kitchenDemoGuests: frame.guests, kitchenDemoLine: frame.line, kitchenDemoButton: frame.button, kitchenDemoSend: frame.send, kitchenDemoServed: frame.served });
  },
  openKitchenDemo() {
    if (!this.active("game") || this.data.correct || !this.data.task?.kitchen || !this.data.kitchen) return;
    this.closeDemo();
    const run = this._demoRun, token = this.data.taskToken, taskId = this.data.task.id, taskIndex = this.data.index;
    this.setData({ demo: true, demoFinished: false, kitchenDemoRun: run });
    this.showKitchenDemoFrame(0);
    this._demoTimer = setInterval(() => {
      if (run !== this._demoRun || !this._visible || !this.data.demo || this.data.demoFinished) return;
      if (!this.active("game") || run !== this._demoRun || this.data.taskToken !== token || this.data.task?.id !== taskId || this.data.index !== taskIndex) return;
      const next = this.data.kitchenDemoFrame + 1;
      if (next >= kitchenDemo.length) {
        if (this._demoTimer) clearInterval(this._demoTimer);
        this._demoTimer = null;
        this.setData({ demoFinished: true });
        return;
      }
      this.showKitchenDemoFrame(next);
    }, 900);
  },
  help() {
    if (!this.active("game") || this.data.demo || this.data.correct || this.data.task?.kitchen) return;
    this.setData({ hint: true });
  },
  openMaker() {
    if (!this._visible || !this.clock()) return;
    if (this.data.view === "decorate") { this.clock(); return; }
    this.invalidateGarden();
    this.stopMaker();
    this.closeDemo();
    const snapshot = this.snapshot(true); if (!snapshot) return;
    if (!snapshot.state.playReady) { this.resumeStorage(); return; }
    if (snapshot.budget.restUntil > Date.now()) {
      this.showView("rest");
      return;
    }
    this.setData({ view: "maker", makerPattern: [], makerGroups: [], makerCount: 0, shareReady: false }, scrollStart);

  },
  makerAdd(e: WechatMiniprogram.TouchEvent) {
    const value = e.currentTarget.dataset.value;
    if (!this.active("maker") || this.data.demo ||
      !["●", "▲", "■"].includes(value) || this.data.makerPattern.length >= 3) return;
    this.stopMaker();
    this.setData({ makerPattern: [...this.data.makerPattern, value], makerGroups: [], makerCount: 0 });
  },
  makerUndo() {
    if (!this.active("maker") || this.data.demo || !this.data.makerPattern.length) return;
    this.stopMaker();
    this.setData({ makerPattern: this.data.makerPattern.slice(0, -1), makerGroups: [], makerCount: 0 });
  },
  makerReset() {
    if (!this.active("maker") || this.data.demo) return;
    this.stopMaker();
    this.setData({ makerPattern: [], makerGroups: [], makerCount: 0 });
  },
  runMaker() {
    if (!this.active("maker") || this.data.demo || this.data.makerPattern.length < 2) return;
    this.stopMaker();
    this.setData({ makerCount: 0, makerGroups: [], makerPlaying: true });
    // A cancelled callback must not append to a later run or edited pattern.
    const run = this._makerRun;
    this._makerTimer = setInterval(() => {
      if (run === this._makerRun) this.advanceMaker();
    }, 650);
  },
  advanceMaker() {
    if (!this.active("maker") || !this.data.makerPlaying || this.data.demo) return;
    const pattern = this.data.makerPattern;
    const count = Math.min(this.data.makerCount + 1, pattern.length * 3);
    const groups = Array.from({ length: Math.ceil(count / pattern.length) }, (_, i) =>
      pattern.slice(0, Math.min(pattern.length, count - i * pattern.length)));
    this.setData({ makerCount: count, makerGroups: groups });
    if (count === pattern.length * 3) this.stopMaker();
  },
  stopMaker() {
    this._makerRun++;
    if (this._makerTimer) clearInterval(this._makerTimer);
    this._makerTimer = null;
    this.setData({ makerPlaying: false });
  },
  // Demonstrate on a separate stage: never change the child's answer or reward.
  demo() {
    if (!this._visible) return;
    if (!this.clock()) return;
    if (this.data.view === "game" && this.data.task?.kitchen) return;
    if (this.data.view === "maker") {
      this.stopMaker();
      this.closeDemo();
      this.setData({ demo: true, demoStep: 0, demoFinished: false });
      const run = this._demoRun;
      this._demoTimer = setInterval(() => { if (run === this._demoRun) this.advanceDemo(); }, 900);
      return;
    }
    if (this.data.view !== "game" || this.data.correct || !this.data.task) return;
    this.closeDemo();
    this.setData({ demo: true, demoStep: 0, demoCount: 0, demoPlate: [], demoFinished: false });
    const run = this._demoRun;
    this._demoTimer = setInterval(() => { if (run === this._demoRun) this.advanceDemo(); }, 900);
  },
  advanceDemo() {
    if (!this._visible) return;
    if (!this.clock()) return;
    if (this.data.view === "game" && this.data.task?.kitchen) return;
    if (this.data.demo && this.data.view === "maker") {
      const step = Math.min(this.data.demoStep + 1, 3);
      this.setData({ demoStep: step, demoFinished: step === 3 });
      if (step === 3 && this._demoTimer) {
        clearInterval(this._demoTimer);
        this._demoTimer = null;
      }
      return;
    }
    if (!this.data.demo || this.data.view !== "game" || !this.data.task) return;
    const task = this.data.task;
    const last = task.game === "kitchen" ? task.target + 1 : 2;
    const step = Math.min(this.data.demoStep + 1, last);
    const count = task.game === "kitchen" ? Math.min(step, task.target) : 0;
    this.setData({
      demoStep: step,
      demoCount: count,
      demoPlate: Array(count).fill(task.symbol),
      demoFinished: step === last,
    });
    if (step === last && this._demoTimer) {
      clearInterval(this._demoTimer);
      this._demoTimer = null;
    }
  },
  closeDemo(e?: WechatMiniprogram.TouchEvent) {
    if (e && this.data.view === "game" && this.data.task?.kitchen) return;
    this._demoRun++;
    this.clearKitchenResponse();
    if (this._demoTimer) clearInterval(this._demoTimer);
    this._demoTimer = null;
    this.setData({ demo: false, taskToken: ++this._taskEpoch });
  },
  holdDemo() {},
  next(e?: WechatMiniprogram.TouchEvent) {
    if (!this.taskEvent(e) ||
      this.data.demo || !this.data.correct || (this.data.task?.kitchen && this.data.kitchen?.phase !== "served")) return;
    this.setData({ index: this.data.index + 1 });
    this.task();
  },
  menu(e?: WechatMiniprogram.TouchEvent) {
    if (!this._visible || !this.clock()) return;
    if (this.data.view === "decorate") { this.clock(); return; }
    if (e && this.data.view === "game" && this.data.task?.kitchen) return;
    this.stopMaker();
    this.closeDemo();
    childBudget(false);
    this.showView("menu");
    if (!this.clock()) return;
  },
  home(e?: WechatMiniprogram.TouchEvent) {
    if (!this._visible) return;
    if (this.data.view === "decorate") { this.clock(); return; }
    if (e && this.data.view === "game" && this.data.task?.kitchen) return;
    if (this.data.task?.kitchen) this.setData({ hint: false });
    this.pausePage();
    goHome();
  },
  parent() {
    if (!this._visible) return;
    if (this.data.task?.kitchen) this.setData({ hint: false });
    this.pausePage();
    wx.reLaunch({ url: "/pages/family-home/family-home?gate=1" });
  },
  share() {
    if (!this._visible || !this.clock() || this.data.view !== "done") return;
    this.setData({ shareReady: true });
  },
  onShareAppMessage() {
    if (this.data.view === "maker" || this.data.view === "decorate") return { title: "一起长大 · 家庭游戏屋", path: "/pages/family-home/family-home" };
    const { game, level, seed } = this.data;
    const code = formatInvite(game === "kitchen" && this.data.kitchenRules === 2 ? { game: "kitchen", level, seed, kitchenRules: 2 } : { game, level, seed }, catalog.version);
    if (!code) return { title: "一起长大 · 家庭游戏屋", path: "/pages/family-home/family-home" };
    return {
      title: `一起玩${names[game]}，试试同一组小挑战`,
      path: `/pages/family-kids/family-kids?challenge=${code}`,
    };
  },
});
