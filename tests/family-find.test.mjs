import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { build } from "esbuild";

const bundle = build({
  entryPoints: [new URL("../miniprogram/src/pages/family-team/family-team.ts", import.meta.url).pathname],
  bundle: true, platform: "browser", format: "cjs", write: false,
  define: { __FAMILY_REVIEWED__: "false" },
});
const event = data => ({ currentTarget: { dataset: data } });
const key = "family-play:v1";
async function harness() {
  let now = 1_800_000_000_000, page, timerId = 0;
  const storage = new Map([[key, { playReady: true, limit: 5, budget: { used: 0, active: null, restUntil: 0 } }]]);
  const timers = new Map(), navigation = [];
  const wx = {
    getStorageSync: k => structuredClone(storage.get(k)),
    setStorageSync: (k, value) => storage.set(k, structuredClone(value)),
    pageScrollTo: () => {}, showToast: () => {},
    reLaunch: ({ url }) => navigation.push(url),
  };
  vm.runInNewContext((await bundle).outputFiles[0].text, {
    wx,
    Date: class extends Date { static now() { return now; } },
    setInterval: fn => { timers.set(++timerId, fn); return timerId; },
    clearInterval: id => timers.delete(id),
    Page: p => { page = { ...p, data: structuredClone(p.data), setData(values, complete) {
      Object.assign(this.data, values); complete?.();
    } }; },
  });
  page.onShow();
  return { page, storage, timers, navigation, advance: ms => { now += ms; } };
}
function enter(page) { page.select(event({ id: "find" })); page.start(); }
function reach(page, phase) {
  enter(page);
  if (phase === "pick") return;
  page.pickFind(event({ id: "circle" }));
  if (phase === "search") return;
  page.showFind();
  if (phase === "confirm") return;
  page.confirmFind(event({ outcome: "found" }));
}
const actions = {
  pickFind: p => p.pickFind(event({ id: "triangle" })),
  changeFind: p => p.changeFind(),
  swapFind: p => p.swapFind(),
  showFind: p => p.showFind(),
  confirmFound: p => p.confirmFind(event({ outcome: "found" })),
  confirmSkip: p => p.confirmFind(event({ outcome: "skip" })),
  choose: p => p.choose(event({ index: 0 })),
  next: p => p.next(),
  select: p => p.select(event({ id: "find" })),
  start: p => p.start(),
};

test("找形状需选图、线下指找、家庭确认；双轮交换角色且重复确认不重复记贴纸", async () => {
  const { page: p, storage } = await harness();
  assert.deepEqual(Array.from(p.data.missions, m => m.id), ["snack", "motion", "find"]);
  p.select(event({ id: "find" }));
  assert.equal(p.data.task.id, "c5");
  for (const action of ["pickFind", "showFind", "confirmFound", "confirmSkip", "choose", "next", "swapFind", "changeFind"]) actions[action](p);
  assert.equal(p.data.view, "handoff"); assert.equal(p.data.findTarget, null);
  p.start();
  for (const id of [undefined, null, "", "missing", 0]) p.pickFind(event({ id }));
  p.showFind(); p.confirmFind(event({ outcome: "skip" })); p.choose(event({ index: 0 })); p.next();
  assert.equal(p.data.findPhase, "pick"); assert.equal(p.data.correct, false);
  p.pickFind(event({ id: "square" }));
  assert.equal(p.data.findSelector, "孩子"); assert.equal(p.data.findSeeker, "大人");
  p.confirmFind(event({ outcome: "found" })); p.next();
  assert.equal(p.data.findPhase, "search", "指找前不可直接确认找到");
  p.pickFind(event({ id: "triangle" }));
  assert.equal(p.data.findTarget.id, "square", "找寻中不能被残留选形状事件改目标");
  p.showFind(); p.showFind();
  p.confirmFind(event({ outcome: "invalid" }));
  assert.equal(p.data.findPhase, "confirm");
  p.confirmFind(event({ outcome: "found" }));
  const report = JSON.stringify(p.data);
  p.confirmFind(event({ outcome: "found" })); p.confirmFind(event({ outcome: "skip" })); p.showFind();
  assert.equal(JSON.stringify(p.data), report, "确认幂等，重复事件不能改写结果");
  assert.equal(storage.get(key).stickers.length, 0);
  p.next(); p.next();
  assert.equal(p.data.view, "handoff"); assert.equal(p.data.task.id, "c6");
  assert.equal(p.data.findSelector, "大人"); assert.equal(p.data.findSeeker, "孩子");
  assert.equal(p.data.findPhase, "pick"); assert.equal(p.data.findTarget, null);
  p.start(); p.pickFind(event({ id: "rectangle" })); p.showFind(); p.confirmFind(event({ outcome: "found" }));
  p.next(); p.next(); p.confirmFind(event({ outcome: "found" }));
  assert.equal(p.data.view, "done");
  assert.deepEqual(storage.get(key).stickers, ["team"]);
  assert.equal(storage.get(key).budget.active, null);
  enter(p); p.pickFind(event({ id: "triangle" })); p.confirmFind(event({ outcome: "skip" })); p.next();
  p.start(); p.pickFind(event({ id: "circle" })); p.confirmFind(event({ outcome: "skip" })); p.next();
  assert.equal(p.data.view, "done"); assert.deepEqual(storage.get(key).stickers, ["team"]);
  p.onUnload();
});

test("找不到也能继续，换目标或换人清除本轮报告，换任务与回家不携带旧目标", async () => {
  const { page: p, storage, timers, navigation } = await harness();
  enter(p); p.swapFind();
  assert.equal(p.data.findSelector, "大人");
  for (const phase of ["search", "confirm", "result"]) {
    p.pickFind(event({ id: "circle" }));
    if (phase !== "search") p.showFind();
    if (phase === "result") p.confirmFind(event({ outcome: "skip" }));
    p.changeFind(); p.next(); p.confirmFind(event({ outcome: "found" }));
    assert.equal(p.data.findSelector, "大人"); assert.equal(p.data.findPhase, "pick");
    assert.equal(p.data.findTarget, null); assert.equal(p.data.correct, false); assert.equal(p.data.feedback, "");
  }
  for (const phase of ["search", "confirm", "result"]) {
    p.pickFind(event({ id: "square" }));
    if (phase !== "search") p.showFind();
    if (phase === "result") p.confirmFind(event({ outcome: "found" }));
    const previousSeeker = p.data.findSeeker;
    p.swapFind(); p.next();
    assert.equal(p.data.findSelector, previousSeeker); assert.equal(p.data.findPhase, "pick");
    assert.equal(p.data.findTarget, null); assert.equal(p.data.correct, false); assert.equal(p.data.feedback, "");
  }
  p.pickFind(event({ id: "triangle" })); p.confirmFind(event({ outcome: "skip" }));
  assert.equal(p.data.findFound, false); assert.match(p.data.feedback, /没找到/);
  const previousSeeker = p.data.findSeeker;
  p.next(); p.start(); assert.equal(p.data.findSelector, previousSeeker);
  p.pickFind(event({ id: "circle" })); p.menu();
  assert.equal(p.data.findTarget, null); assert.equal(storage.get(key).budget.active, null);
  p.select(event({ id: "motion" })); p.start();
  for (const action of ["pickFind", "showFind", "confirmFound", "confirmSkip", "swapFind", "changeFind"]) actions[action](p);
  assert.equal(p.data.correct, false); assert.equal(p.data.task.id, "c3");
  enter(p); p.pickFind(event({ id: "square" })); p.home();
  assert.equal(p.data.findTarget, null); assert.equal(timers.size, 0);
  assert.equal(storage.get(key).budget.active, null); assert.equal(navigation.length, 1);
  actions.pickFind(p); actions.select(p); actions.next(p);
  assert.equal(p.data.view, "menu"); assert.equal(storage.get(key).stickers.length, 0);
});

test("找形状各阶段后台暂停保留现场，后台事件不能推进或恢复计时", async () => {
  for (const phase of ["pick", "search", "confirm", "result"]) {
    const { page: p, storage, timers, advance } = await harness();
    reach(p, phase); advance(1000);
    const pending = timers.get(p._timer);
    p.onHide();
    const before = JSON.stringify(p.data), used = storage.get(key).budget.used;
    assert.equal(used, 1000); assert.equal(timers.size, 0);
    advance(600_000);
    for (const action of Object.values(actions)) action(p);
    pending();
    assert.equal(JSON.stringify(p.data), before, phase);
    assert.equal(storage.get(key).budget.active, null); assert.equal(storage.get(key).budget.used, used);
    p.onShow(); p.onShow();
    assert.ok(p.data.motionToken > JSON.parse(before).motionToken, "前台重新生成动作事件身份");
    assert.ok(p.data.motionOptionsEpoch > JSON.parse(before).motionOptionsEpoch, "前台重新生成面板事件身份");
    assert.equal(p.data.motionOptionsOpen,false);
    assert.equal(JSON.stringify({...p.data,motionToken:JSON.parse(before).motionToken,motionOptionsEpoch:JSON.parse(before).motionOptionsEpoch}), before); assert.equal(timers.size, 1);
    assert.notEqual(storage.get(key).budget.active, null);
    advance(1000); p.clock(); assert.equal(storage.get(key).budget.used, 2000);
    p.onUnload(); assert.equal(timers.size, 0); assert.equal(storage.get(key).budget.active, null);
  }
});

test("找形状所有阶段与边界操作结算休息预算，休息清掉旧确认且重进不可绕过", async () => {
  for (const phase of ["pick", "search", "confirm", "result"]) {
    for (const [name, action] of Object.entries({ ...actions, menu: p => p.menu() })) {
      const { page: p, storage, advance } = await harness();
      reach(p, phase); advance(300_000);
      action(p);
      assert.equal(p.data.rest, true, `${phase}/${name}`);
      assert.equal(p.data.view, "menu"); assert.equal(p.data.findTarget, null);
      assert.equal(p.data.correct, false); assert.equal(p.data.findPhase, "pick");
      assert.equal(storage.get(key).budget.active, null); assert.equal(storage.get(key).stickers.length, 0);
      for (const retry of Object.values(actions)) retry(p);
      p.onHide(); p.onShow();
      assert.equal(p.data.rest, true); assert.equal(p.data.findTarget, null);
      advance(600_001); p.clock();
      assert.equal(p.data.rest, false); assert.equal(p.data.view, "menu");
      enter(p); assert.equal(p.data.index, 0); assert.equal(p.data.findPhase, "pick");
      p.onUnload();
    }
  }
});

test("换目标、换角色、换活动和重进累计已用预算；未准备不能开始找形状", async () => {
  const { page: p, storage, advance } = await harness();
  enter(p); advance(60_000); p.pickFind(event({ id: "circle" }));
  advance(60_000); p.changeFind(); advance(60_000); p.swapFind();
  advance(60_000); p.menu();
  assert.equal(storage.get(key).budget.used, 240_000);
  advance(60_000); enter(p); advance(60_000); p.pickFind(event({ id: "circle" }));
  assert.equal(p.data.rest, true); assert.equal(storage.get(key).stickers.length, 0);
  p.onUnload();
  storage.set(key, { playReady: false }); p.onShow(); enter(p);
  assert.equal(p.data.view, "menu"); assert.equal(p._timer, null);
});

test("切后台的结算触发休息后立即清场，跨完整休息期返回不恢复旧报告", async () => {
  for (const phase of ["pick", "search", "confirm", "result"]) {
    const { page: p, storage, advance } = await harness();
    reach(p, "result"); p.next(); p.start();
    if (phase !== "pick") p.pickFind(event({ id: "square" }));
    if (["confirm", "result"].includes(phase)) p.showFind();
    if (phase === "result") p.confirmFind(event({ outcome: "found" }));
    advance(299_000); p.clock(); advance(1000); p.onHide();
    assert.ok(storage.get(key).budget.restUntil > 0);
    assert.equal(p.data.rest, true, phase);
    assert.equal(p.data.view, "menu"); assert.equal(p.data.findTarget, null);
    assert.equal(p.data.correct, false); assert.equal(p.data.findPhase, "pick");
    advance(600_001); p.onShow(); p.next();
    assert.equal(p.data.rest, false); assert.equal(p.data.view, "menu");
    assert.deepEqual(storage.get(key).stickers, []);
    enter(p); assert.equal(p.data.task.id, "c5"); assert.equal(p.data.findTarget, null);
    p.onUnload();
  }
});

function tapRadio(page, action, choice, token = page.data.radioToken) {
  page.radioTap(event({ action, choice, token }));
}

test("电台的十二组卡片由讲述者解释，听众复述后由讲述者确认，换人再来", async () => {
  const { page, storage, navigation } = await harness();
  for (const sky of page.data.skies) for (const place of page.data.places) {
    tapRadio(page, "open");
    for (const second of [false, true]) {
      assert.equal(page.data.radio.second, second);
      tapRadio(page, "begin");
      tapRadio(page, "sky", "未定义卡");
      tapRadio(page, "place", place.label);
      tapRadio(page, "tell");
      assert.equal(page.data.radio.phase, "pick");
      tapRadio(page, "sky", sky.label);
      tapRadio(page, "tell");
      assert.equal(page.data.radio.skyIcon, sky.icon);
      assert.equal(page.data.radio.placeIcon, place.icon);
      assert.equal(page.data.radio.prompt, place.prompt);
      for (const action of ["listen", "check", "again", "listen", "check"]) tapRadio(page, action);
      const token = page.data.radioToken;
      tapRadio(page, "heard", undefined, token);
      tapRadio(page, "skip", undefined, token);
      assert.equal(page.data.radio.phase, second ? "end" : "swap");
      assert.equal(page.data.radio.sky, "");
      assert.equal(page.data.radio.skyIcon, "");
      assert.equal(page.data.radio.place, "");
      assert.equal(page.data.radio.placeIcon, "");
    }
    tapRadio(page, "finish");
    assert.equal(navigation.at(-1), "/pages/family-home/family-home");
    assert.equal(page.data.view, "menu");
    assert.doesNotMatch(JSON.stringify([...storage]), /晴天|多云|小雨|起风|在家时|出门时|和伙伴一起/);
    assert.deepEqual(storage.get(key).stickers, []);
  }
  page.onUnload();
});

test("电台可跳过或退出，切后台、准备权限和休息边界均阻止过期操作", async () => {
  const { page, storage, advance } = await harness();
  tapRadio(page, "open"); tapRadio(page, "skip"); tapRadio(page, "skip");
  assert.equal(page.data.radio.phase, "end");
  tapRadio(page, "finish"); tapRadio(page, "open"); tapRadio(page, "begin");
  tapRadio(page, "sky", "晴天");
  const token = page.data.radioToken;
  advance(5_000); page.onHide(); tapRadio(page, "skip");
  advance(60_000); page.onShow(); tapRadio(page, "skip", undefined, token);
  assert.equal(page.data.radio.sky, "晴天");
  assert.equal(storage.get(key).budget.used, 5_000);
  tapRadio(page, "leave"); assert.equal(page.data.radio.sky, "");
  tapRadio(page, "open"); advance(295_000); tapRadio(page, "begin");
  assert.equal(page.data.rest, true); assert.equal(page.data.view, "menu");
  tapRadio(page, "open"); assert.equal(page.data.view, "menu");
  advance(600_001); page.clock(); tapRadio(page, "open");
  storage.set(key, { ...storage.get(key), playReady: false });
  tapRadio(page, "begin"); assert.equal(page.data.view, "menu");
  page.onUnload();
});
