import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { build } from "esbuild";

const bundles = new Map(["kids", "team"].map(name => [name, build({
  entryPoints: [new URL(`../miniprogram/src/pages/family-${name}/family-${name}.ts`, import.meta.url).pathname],
  bundle: true, platform: "browser", format: "cjs", write: false,
  define: { __FAMILY_REVIEWED__: "false" },
})]));
function kidsEvent(page, data = {}) {
  return { currentTarget: { dataset: { taskToken: page.data.taskToken, taskIndex: page.data.index, taskId: page.data.task?.id, ...data } } };
}
const event = data => ({ currentTarget: { dataset: data } });
const key = "family-play:v1";
async function harness(name = "kids") {
  let now = 1_800_000_000_000, page, timerId = 0;
  const storage = new Map([[key, { playReady: true, limit: 5, budget: { used: 0, active: null, restUntil: 0 } }]]);
  const timers = new Map(), navigation = [];
  const wx = {
    getStorageSync: k => structuredClone(storage.get(k)),
    setStorageSync: (k, value) => storage.set(k, structuredClone(value)),
    pageScrollTo: () => {}, showToast: () => {},
    reLaunch: ({ url }) => navigation.push(url),
  };
  async function load(name) {
  vm.runInNewContext((await bundles.get(name)).outputFiles[0].text, {
    wx,
    Date: class extends Date { static now() { return now; } },
    setInterval: fn => { timers.set(++timerId, fn); return timerId; },
    clearInterval: id => timers.delete(id),
    Page: p => { page = { ...p, data: structuredClone(p.data), setData(values, complete) {
      Object.assign(this.data, values); complete?.();
    } }; },
  });
  page.onShow();
  return page;
  }
  const initial = await load(name);
  return { page: initial, load, storage, timers, navigation, advance: ms => { now += ms; } };
}
function answer(p) {
  if (p.data.game === "kitchen") {
    const missing = p.data.task.target - p.data.count;
    for (let n = 0; n < missing; n++) p.add(kidsEvent(p));
    p.serve(kidsEvent(p));
  } else p.choose(kidsEvent(p,{ value: p.data.task.answer }));
  assert.equal(p.data.correct, true, "正常作答必须完成当前任务");
}
test("儿童最后一题在计时回调之间到期时先休息，不提交或发贴纸", async () => {
  for (const game of ["kitchen", "train", "garden"]) {
    const { page: p, storage, advance } = await harness();
    p.begin(game, 1, 17);
    for (let i = 0; i < 4; i++) { answer(p); p.next(kidsEvent(p)); }
    answer(p); advance(299500); p.clock(); advance(600); p.next(kidsEvent(p));
    assert.equal(p.data.view, "rest", game);
    assert.equal(p.data.index, 4);
    assert.deepEqual(storage.get(key).stickers, []);
    advance(600001); p.clock(); assert.equal(p.data.view, "menu");
    p.next(kidsEvent(p)); assert.deepEqual(storage.get(key).stickers, []);
    p.begin(game, 1, 17); assert.equal(p.data.index, 0);
  }
});
test("儿童隐藏时到期立即切休息，后台休息结束后不能恢复旧反馈", async () => {
  for (const mode of ["game", "maker"]) {
    const { page: p, storage, advance } = await harness();
    if (mode === "game") { p.begin("garden", 1, 17); answer(p); }
    else { p.openMaker(); p.makerAdd(event({ value: "●" })); }
    advance(299500); p.clock(); advance(600); p.onHide();
    assert.equal(p.data.view, "rest");
    advance(600001); p.onShow(); p.next(kidsEvent(p));
    assert.equal(p.data.view, "menu");
    assert.deepEqual(storage.get(key).stickers, []);
  }
});
test("儿童后台事件不改现场，迟到时钟不恢复计时也不暂停其他页面", async () => {
  for (const mode of ["game", "maker"]) {
    const { page: p, storage, timers, advance } = await harness();
    if (mode === "game") p.begin("kitchen", 1, 17);
    else { p.openMaker(); p.makerAdd(event({ value: "●" })); p.makerAdd(event({ value: "▲" })); }
    const pending = timers.get(p._timer);
    advance(1000); p.onHide();
    const before = JSON.stringify(p.data);
    p.add(kidsEvent(p)); p.remove(kidsEvent(p)); p.serve(kidsEvent(p)); p.choose(kidsEvent(p,{ value: "anything" })); p.help(); p.next(kidsEvent(p));
    p.makerAdd(event({ value: "■" })); p.makerUndo(); p.makerReset(); p.runMaker(); p.demo();
    p.advanceDemo(); p.begin("garden", 1, 17); p.openMaker(); p.menu(); pending();
    assert.equal(JSON.stringify(p.data), before);
    assert.equal(storage.get(key).budget.active, null);
    advance(300000); p.onShow(); assert.equal(p.data.view, mode);
    assert.equal(storage.get(key).budget.used, 1000);
    const currentTimer = p._timer;
    advance(200); pending();
    assert.equal(storage.get(key).budget.used, 1000, "旧代次回调不能在重新显示后执行");
    timers.get(currentTimer)(); assert.equal(storage.get(key).budget.used, 1200);
    p.onHide();
    const other = storage.get(key); other.budget.active = 42; storage.set(key, other);
    pending(); p.add(kidsEvent(p));
    assert.equal(storage.get(key).budget.active, 42, "隐藏页不得停止另一个页面的计时");
  }
});
test("儿童作答、提示和搭建操作本身触发预算守卫", async () => {
  for (const action of [p=>p.add(kidsEvent(p)), p=>p.remove(kidsEvent(p)), p=>p.serve(kidsEvent(p)), p=>p.choose(kidsEvent(p,{ value:"x" })), p=>p.help(), p=>p.demo()]) {
    const { page:p, storage, advance } = await harness(); p.begin("kitchen",1,17); p.add(kidsEvent(p));
    advance(300001); action(p); assert.equal(p.data.view,"rest"); assert.deepEqual(storage.get(key).stickers,[]);
  }
  for (const action of [p=>p.makerAdd(event({value:"■"})),p=>p.makerUndo(),p=>p.makerReset(),p=>p.runMaker(),p=>p.demo()]) {
    const {page:p,advance}=await harness(); p.openMaker(); p.makerAdd(event({value:"●"})); p.makerAdd(event({value:"▲"}));
    advance(300001); action(p); assert.equal(p.data.view,"rest");
  }
});
test("合作点心、选择和动作流程拒绝后台事件，返回后仍可完成", async () => {
  for (const phase of ["snack", "choice", "motion"]) {
    const { page:p, storage, timers, advance } = await harness("team");
    p.select(event({id:phase==="snack"?"snack":"motion"})); p.start();
    if (phase === "snack") p.moveSnack(event({index:0,action:"give"}));
    if (phase === "motion") {
      p.choose(event({index:p.data.task.answer})); p.next(); p.start();
      p.motionAction(event({action:"pick",move:"clap",motionToken:p.data.motionToken})); p.motionAction(event({action:"pick",move:"wave",motionToken:p.data.motionToken}));
    }
    const pending=timers.get(p._timer); advance(1000); p.onHide();
    const before=JSON.stringify(p.data);
    p.choose(event({index:p.data.task.answer})); p.moveSnack(event({index:0,action:"take"}));
    p.checkSnack(); p.resetSnack(); p.hintSnack();
    for(const action of ['pick','play','pause','step','challenge','answer','confirm','complete','end','sound','demo'])p.motionAction(event({action,move:'palms',motionToken:p.data.motionToken}));
    p.next(); pending();
    assert.equal(JSON.stringify(p.data),before,phase);
    assert.equal(storage.get(key).budget.active,null);
    const other=storage.get(key); other.budget.active=42; storage.set(key,other);
    pending(); p.choose(event({index:0})); p.motionAction(event({action:'confirm',motionToken:p.data.motionToken}));
    assert.equal(storage.get(key).budget.active,42);
    other.budget.active=null; storage.set(key,other);
    p.onShow();
    if (phase === "motion") { p.motionAction(event({action:'confirm',motionToken:p.data.motionToken})); p.motionAction(event({action:'complete',motionToken:p.data.motionToken})); assert.equal(p.data.view,"done"); }
    else if (phase === "choice") { p.choose(event({index:p.data.task.answer})); assert.equal(p.data.correct,true); }
    else { p.moveSnack(event({index:0,action:"take"})); assert.equal(p.data.plates[0].count,0); }
  }
});

test("旧页重复隐藏、卸载或退出不干扰新页的预算与导航", async () => {
  for (const [oldName,newName] of [["kids","team"],["team","kids"]]) {
    for (const action of ["onHide","onUnload","home",...(oldName==="kids"?["parent"]:[])]) {
      const {page:old,load,storage,navigation,advance}=await harness(oldName);
      const start = p => { if(p.begin) p.begin("kitchen",1,17); else { p.select(event({id:"snack"}));p.start(); } };
      start(old); advance(1000); old.onHide();
      const current=await load(newName); start(current); advance(200);
      const before=JSON.stringify(storage.get(key).budget);
      old[action]();
      assert.equal(JSON.stringify(storage.get(key).budget),before,`${oldName}/${action}`);
      assert.equal(navigation.length,0);
      advance(800); current.clock();
      assert.equal(storage.get(key).budget.used,2000);
      current.home(); assert.equal(navigation.length,1,"前台正常退出仍可用");
      assert.equal(storage.get(key).budget.active,null);
    }
  }
});
