import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { build } from "esbuild";
import { join } from "node:path";
const root = new URL("..", import.meta.url).pathname;
const version = JSON.parse(readFileSync(new URL("../content/family/catalog.json", import.meta.url))).version;
function harness() {
  const storage = new Map(),
    navigation = [];
  let current;
  let timerId = 0;
  const timers = new Map();
  const rendered = [];
  const viewport = { top: 0, resets: 0, selector: "" };
  const render = () => { while (rendered.length) rendered.shift()(); };
  const wx = {
    getStorageSync: (k) => storage.get(k),
    setStorageSync: (k, v) => storage.set(k, structuredClone(v)),
    removeStorageSync: (k) => storage.delete(k),
    navigateTo: ({ url }) => navigation.push(url),
    navigateBack: () => navigation.push("back"),
    reLaunch: ({ url }) => navigation.push(url),
    showToast: () => {},
    showModal: ({ success }) => success?.({ confirm: true }),
    setClipboardData: () => {},
    pageScrollTo: ({ scrollTop, selector }) => { if (scrollTop !== undefined) viewport.top = scrollTop; viewport.selector = selector ?? ""; viewport.resets++; },
    request: () => {
      throw Error("Must remain offline");
    },
  };
  const event = (d) => ({ currentTarget: { dataset: d } });
  async function page(n) {
    const file = join(root, `miniprogram/src/pages/family-${n}/family-${n}.ts`);
    const result = await build({
      entryPoints: [file],
      bundle: true,
      platform: "browser",
      format: "cjs",
      write: false,
      define: { __FAMILY_REVIEWED__: "false" },
    });
    vm.runInNewContext(result.outputFiles[0].text, {
      wx,
      Page: (p) => {
        current = {
          ...p,
          data: structuredClone(p.data),
          setData(v, complete) {
            Object.assign(this.data, v);
            if (complete) rendered.push(complete);
          },
        };
      },
      setInterval: (fn) => { const id = ++timerId; timers.set(id, fn); return id; },
      clearInterval: (id) => timers.delete(id),
      Date,
    });
    return current;
  }
  return { page, storage, navigation, event, timers, viewport, render };
}

test("儿童游戏切换场景后从顶部开始，提示和重试保留当前视野", async () => {
  const { page, storage, event, viewport, render } = harness();
  const home = await page("home");
  home.onLoad(); home.adult(); home.save(); home.kids(); home.confirmPlay();
  const kids = await page("kids");
  kids.onLoad(); kids.onShow(); render();
  for (const game of ["kitchen", "train", "garden"]) {
    viewport.top = 360;
    kids.begin(game, 3, 17);
    assert.equal(viewport.top, 360, "等待新场景完成渲染再归位");
    render(); assert.equal(viewport.top, 0, "从菜单进入任何游戏均看到题目开头");
    for (let i = 0; i < 5; i++) {
      viewport.top = 180;
      kids.help(); kids.demo(); kids.advanceDemo(); kids.closeDemo();
      if (game === "kitchen") kids.serve();
      else kids.choose(event({ value: kids.data.task.options.find(o => o !== kids.data.task.answer) }));
      render(); assert.equal(viewport.top, 180, "提示、示范和错误反馈不抢滚动位置");
      if (game === "kitchen") {
        while (kids.data.count < kids.data.task.target) kids.add();
        kids.serve();
      } else kids.choose(event({ value: kids.data.task.answer }));
      render(); assert.equal(viewport.top, 180, "成功反馈仍停留在当前操作处");
      kids.next(); render(); assert.equal(viewport.top, 0, "下一题或完成页回到顶部");
    }
    assert.equal(kids.data.view, "done");
    viewport.top = 220;
    kids.menu(); render(); assert.equal(viewport.top, 0, "返回菜单可见导航及难度选择");
  }
  kids.begin("garden", 1, 17); render(); viewport.top = 190;
  const state = storage.get("family-play:v1");
  state.budget = { used: 600000, active: null, restUntil: Date.now() + 600000 };
  storage.set("family-play:v1", state);
  kids.clock(); render();
  assert.equal(kids.data.view, "rest"); assert.equal(viewport.top, 0);
  const resets = viewport.resets;
  viewport.top = 40; kids.clock(); render();
  assert.equal(viewport.resets, resets, "休息计时不反复重置视野");
  assert.equal(viewport.top, 40);
  state.budget = { used: 0, active: null, restUntil: 0 };
  storage.set("family-play:v1", state);
  kids.clock(); render();
  assert.equal(kids.data.view, "menu"); assert.equal(viewport.top, 0);
  kids.onHide();
});

test("family pages complete caregiver, child and cooperative paths offline without leaking profile in shares", async () => {
  const { page, storage, navigation, event } = harness();
  const home = await page("home");
  home.onLoad();
  home.kids();
  assert.equal(home.data.mode, "prepare");
  home.confirmPlay();
  assert.match(navigation.at(-1), /family-kids/);
  home.adult();
  home.chooseRole(event({ id: "grandparent" }));
  home.chooseAge(event({ id: "preschool" }));
  home.save();
  assert.match(navigation.at(-1), /family-adult/);
  assert.equal(storage.get("family-play:v1").large, true);
  const adult = await page("adult");
  adult.onShow();
  assert.equal(adult.data.units.length, 4);
  adult.quiz();
  for (let i = 0; i < 4; i++) {
    const q = adult.data.question;
    adult.answer(event({ id: q.options.find((o) => o.id !== q.answer).id }));
    assert.equal(adult.data.correct, false);
    adult.answer(event({ id: q.answer }));
    adult.nextQuestion();
  }
  assert.equal(adult.data.view, "quiz-end");
  assert.equal(adult.data.firstRight, 0);
  adult.home();
  adult.openStory(event({ id: "blocks" }));
  adult.card(event({ id: adult.data.cards[0].id }));
  const turn = adult.data.run.turn;
  adult.card(event({ id: adult.data.cards[0].id }));
  assert.equal(
    adult.data.run.turn,
    turn,
    "double click cannot skip the feedback",
  );
  const resumed = await page("adult");
  resumed.onShow();
  resumed.openStory(event({ id: "blocks" }));
  assert.equal(resumed.data.run.turn, 1);
  for (let i = 1; i < 4; i++) {
    resumed.card(event({ id: resumed.data.cards[0].id }));
    resumed.nextScene();
  }
  assert.equal(resumed.data.view, "story-end");
  assert.equal(resumed.data.run.log.length, 4);
  for (const game of ["kitchen", "train", "garden"]) {
    const kids = await page("kids");
    kids.onLoad();
    kids.onShow();
    kids.begin(game, 1, 17);
    for (let i = 0; i < 5; i++) {
      const t = kids.data.task;
      kids.help();
      assert.equal(kids.data.hint, true);
      kids.demo();
      assert.equal(kids.data.demo, true);
      kids.closeDemo();
      if (game === "kitchen") {
        kids.serve();
        assert.equal(kids.data.correct, false);
        for (let n = 0; n < t.target; n++) kids.add();
        kids.serve();
      } else {
        kids.choose(event({ value: t.options.find((o) => o !== t.answer) }));
        assert.equal(kids.data.hint, true);
        kids.choose(event({ value: t.answer }));
      }
      assert.equal(kids.data.correct, true);
      kids.next();
    }
    assert.equal(kids.data.view, "done");
    const share = kids.onShareAppMessage();
    assert.match(share.path, new RegExp(`${version}\\.${game}\\.1\\.17$`));
    assert.doesNotMatch(
      share.path,
      /grandparent|preschool|score|name|favorites/,
    );
    kids.onHide();
  }
  const team = await page("team");
  team.onShow();
  for (let i = 0; i < 6; i++) {
    assert.equal(team.data.started, false);
    team.start();
    team.choose(event({ index: team.data.task.answer }));
    team.next();
  }
  assert.equal(team.data.done, true);
  team.onHide();
  const s = storage.get("family-play:v1");
  s.budget = { used: 600000, active: null, restUntil: Date.now() + 600000 };
  storage.set("family-play:v1", s);
  const rested = await page("kids");
  rested.onLoad();
  rested.onShow();
  assert.equal(rested.data.view, "rest");
  rested.start(event({ game: "kitchen" }));
  assert.equal(rested.data.view, "rest");
  rested.onHide();
  home.clear();
  assert.equal(storage.has("family-play:v1"), false);
  const invited = await page("kids");
  invited.onLoad({ challenge: `${version}.train.2.17` });
  invited.onShow();
  assert.match(navigation.at(-1), new RegExp(`prepare=1&destination=kids&challenge=${version}\\.train\\.2\\.17$`));
  const setup = await page("home");
  setup.onLoad({ gate: "1", challenge: `${version}.train.2.17` });
  setup.confirmPlay();
  assert.match(
    navigation.at(-1),
    new RegExp(`family-kids/family-kids\\?challenge=${version}\\.train\\.2\\.17$`),
  );
});


test("示范使用当前任务且不代答；重播、退出、后台与休息会清理计时器", async () => {
  const { page, storage, event, timers } = harness();
  const home = await page("home");
  home.onLoad(); home.adult(); home.save(); home.kids(); home.confirmPlay();
  for (const game of ["kitchen", "train", "garden"]) {
    const kids = await page("kids");
    kids.onLoad(); kids.onShow(); kids.begin(game, 3, 17);
    if (game === "kitchen") kids.add();
    const before = { count: kids.data.count, plate: [...kids.data.plate], index: kids.data.index };
    const stickers = JSON.stringify(storage.get("family-play:v1").stickers);
    kids.demo();
    const firstTimer = kids._demoTimer;
    kids.demo();
    assert.equal(timers.has(firstTimer), false, "重播不积累计时器");
    const demoTimer = kids._demoTimer;
    for (let n = 0; n < 12 && timers.has(demoTimer); n++) timers.get(demoTimer)();
    assert.equal(kids.data.demoFinished, true);
    assert.equal(timers.has(demoTimer), false, "示范结束自动停止");
    assert.equal(kids.data.correct, false);
    assert.equal(kids.data.count, before.count);
    assert.deepEqual([...kids.data.plate], before.plate);
    assert.equal(kids.data.index, before.index);
    assert.equal(JSON.stringify(storage.get("family-play:v1").stickers), stickers);
    kids.serve(); kids.add(); kids.choose(event({value:kids.data.task.answer})); kids.next();
    assert.equal(kids.data.correct, false, "示范中不接受底层游戏操作");
    assert.equal(kids.data.count, before.count);
    kids.closeDemo();
    if (game === "kitchen") {
      while (kids.data.count < kids.data.task.target) kids.add();
      kids.serve();
    } else kids.choose(event({value:kids.data.task.answer}));
    assert.equal(kids.data.correct, true, "关闭示范后可以自行完成");
    kids.next();
    kids.demo(); const hiddenTimer = kids._demoTimer;
    kids.onHide();
    assert.equal(kids.data.demo, false);
    assert.equal(timers.has(hiddenTimer), false);
    kids.onShow(); kids.demo(); const menuTimer = kids._demoTimer;
    kids.menu(); assert.equal(timers.has(menuTimer), false);
    kids.begin(game, 3, 17); kids.demo(); const restTimer = kids._demoTimer;
    const state = storage.get("family-play:v1");
    state.budget = { used: 600000, active: null, restUntil: Date.now() + 600000 };
    storage.set("family-play:v1", state); kids.clock();
    assert.equal(kids.data.view, "rest");
    assert.equal(kids.data.demo, false);
    assert.equal(timers.has(restTimer), false);
    kids.onUnload();
    state.budget = { used: 0, active: null, restUntil: 0 };
    storage.set("family-play:v1", state);
  }
  assert.equal(timers.size, 0);
});

test("点击准备支持所有入口，知识年龄不再锁住游戏，取消和旧状态迁移正确", async () => {
  for (const destination of ["kids", "team"]) {
    const { page, storage, navigation, event } = harness();
    const home = await page("home"); home.onLoad(); home[destination]();
    assert.equal(home.data.mode, "prepare");
    home.confirmPlay();
    assert.match(navigation.at(-1), new RegExp(`family-${destination}/family-${destination}$`));
    for (const age of ["baby", "toddler", "preschool", "primary", "junior", "teen", "adult"]) {
      home.adult(); home.chooseAge(event({ id: age })); home.save();
      home.back(); home[destination]();
      assert.match(navigation.at(-1), new RegExp(`family-${destination}$`));
      const game = await page(destination); game.onLoad?.();
      const count = navigation.length; game.onShow();
      assert.equal(navigation.length, count, "浏览其他年龄不再触发游戏门"); game.onHide();
    }
    assert.equal(storage.get("family-play:v1").age, "adult", "游戏不修改大人知识年龄");
  }
  for (const raw of [
    { ready: true, age: "preschool", expected: true },
    { ready: true, age: "invalid", expected: false },
    { ready: true, age: "baby", expected: false },
    { ready: true, age: "preschool", playReady: false, expected: false },
    { ready: true, age: "preschool", playReady: true, expected: true },
    ...[null, "false", 0, {}, undefined].map(playReady => ({
      ready: true, age: "preschool", playReady, expected: false,
    })),
  ]) {
    for (const kind of ["kids", "team"]) {
    const { page, storage, navigation } = harness();
    storage.set("family-play:v1", raw);
    const game = await page(kind); game.onLoad?.(); game.onShow();
    assert.equal(navigation.length === 0, raw.expected, `${kind}: ${String(raw.playReady)}`);
    game.onHide();
    if (!raw.expected) assert.notEqual(storage.get("family-play:v1").playReady, true);
    }
  }
  const { page, storage, navigation } = harness();
  for (const kind of ["kids", "team"]) {
    const target = await page(kind); target.onLoad?.(); target.onShow();
    assert.match(navigation.at(-1), new RegExp(`prepare=1&destination=${kind}$`));
  }
  const home = await page("home");
  home.onLoad({ prepare: "1", destination: "kids", challenge: `${version}.train.2.17` });
  const budget = { used: 600000, active: null, restUntil: Date.now() + 600000 };
  storage.set("family-play:v1", { budget });
  home.confirmPlay();
  assert.match(navigation.at(-1), new RegExp(`challenge=${version}\\.train\\.2\\.17$`));
  assert.deepEqual(storage.get("family-play:v1").budget, budget);
  const rested = await page("kids"); rested.onLoad(); rested.onShow();
  assert.equal(rested.data.view, "rest"); rested.onHide();
  home.back(); home.adult(); home.save();
  assert.match(navigation.at(-1), /family-adult$/);
  home.onLoad({ prepare: "1", destination: "kids", challenge: "invalid" });
  home.confirmPlay(); assert.doesNotMatch(navigation.at(-1), /challenge=/);
});

test("知识答案明确，内部依据往返保留答案及剧情，错误资料可返回", async () => {
  const { page, navigation, event, viewport, render } = harness();
  const home = await page("home"); home.onLoad(); home.adult(); home.save();
  const adult = await page("adult"); adult.onShow(); adult.quiz();
  adult.answer(event({id:adult.data.question.options.find(o => o.id !== adult.data.question.answer).id}));
  render(); assert.equal(viewport.selector, "#quiz-feedback", "答题后显示答案开头");
  const snapshot = structuredClone(adult.data);
  const answer = adult.data.question.options.find(o => o.id === adult.data.question.answer);
  assert.equal(adult.data.answerText, answer.text); assert.equal(adult.data.answerReason, answer.feedback);
  adult.evidence(event({unit:adult.data.question.id})); assert.match(navigation.at(-1), /family-evidence.*unit=/);
  const evidence = await page("evidence"); evidence.onLoad({unit:adult.data.question.id}); evidence.onShow();
  assert.equal(evidence.data.units[0].answerText, answer.text);
  assert.equal(evidence.data.units[0].claim, adult.data.question.claim);
  assert.deepEqual([...evidence.data.units[0].sources.map(s=>s.id)].sort(), [...adult.data.question.sourceIds].sort());
  evidence.back(); adult.onShow();
  for (const key of ["qi", "picked", "correct", "feedback", "question"]) assert.deepEqual(structuredClone(adult.data[key]), snapshot[key]);
  adult.home(); adult.openStory(event({id:"blocks"})); adult.card(event({id:adult.data.cards[0].id}));
  const run = structuredClone(adult.data.run), feedback = adult.data.pending;
  adult.evidence(event({story:adult.data.story.id}));
  evidence.onLoad({story:adult.data.story.id}); evidence.onShow();
  assert.equal(evidence.data.story, true);
  assert.deepEqual([...evidence.data.units.map(u=>u.id)], [...adult.data.story.unitIds]);
  evidence.back(); adult.onShow(); assert.deepEqual(structuredClone(adult.data.run), run); assert.equal(adult.data.pending, feedback);
  evidence.onLoad({unit:"missing"}); assert.equal(evidence.data.units.length, 0); evidence.back();
  assert.equal(navigation.at(-1), "back");
});
