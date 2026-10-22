import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { build } from "esbuild";

function quizEvent(page, data = {}) {
  return { currentTarget: { dataset: { quizToken: page.data.quizToken, quizIndex: page.data.qi, quizId: page.data.question?.id, ...data } } };
}
const root = new URL("..", import.meta.url).pathname;
const pilots = [
  { id: "recall", knowledgeId: "k29", title: "复述卡住，两种情况", items: [
    { questionId: "q-guided-blank", condition: "读懂了，却不知从哪里复述", action: "给一个具体问题，让孩子自己回想。" },
    { questionId: "q-guided-words", condition: "关键词的意思还没懂", action: "先解释关键词，再让孩子试说一句。" },
  ], summary: "先分清是想不起来，还是词义没懂，再决定怎样帮。" },
  { id: "example", knowledgeId: "k30", title: "解题练习，两种情况", items: [
    { questionId: "q-example-start", condition: "刚学解法，看懂却不会起步", action: "看懂一个例题，紧接着自己试一道。" },
    { questionId: "q-example-fade", condition: "已能独立完成并解释同类题", action: "逐渐减少示范，遇到新困难再帮一小步。" },
  ], summary: "支持随当前困难调整：不会起步时给示范，熟练后留出独立尝试。" },
];
const event = dataset => ({ currentTarget: { dataset } });
const key = "family-play:v1";
const control = (page, extra = {}) => event({ token: page.data.contrastToken, index: page.data.contrastIndex, ...extra });
const unitId = question => "runtime-" + question;
async function harness({ age = "junior", favorites = false, runtimeIds = true, mutate = () => {} } = {}) {
  const publication = JSON.parse(readFileSync(root + "/miniprogram/src/lib/family-publication.json", "utf8"));
  publication.catalog.contrastPilots = structuredClone(pilots);
  // Runtime IDs deliberately differ from question IDs: page must use actual projection mapping.
  for (const u of publication.catalog.units) if (runtimeIds && ["k29", "k30"].includes(u.knowledgeId)) u.id = unitId(u.questionId);
  mutate(publication.catalog);
  const storage = new Map([[key, { age, adultUntil: Date.now() + 600000,
    favorites: favorites ? pilots.flatMap(p => p.items.map(i => unitId(i.questionId))) : [] }]]);
  const navigation = [], toasts = [], scrolls = [], callbacks = [];
  const faults = { navigate: false, save: false };
  let page;
  const result = await build({
    entryPoints: [root + "/miniprogram/src/pages/family-adult/family-adult.ts"], bundle: true,
    platform: "browser", format: "cjs", write: false, define: { __FAMILY_REVIEWED__: "false" },
    plugins: [{ name: "contrast-fixture", setup(b) {
      b.onLoad({ filter: /family-publication\.json$/ }, () => ({ contents: JSON.stringify(publication), loader: "json" }));
    } }],
  });
  vm.runInNewContext(result.outputFiles[0].text, {
    Date,
    wx: {
      getStorageSync: k => structuredClone(storage.get(k)),
      setStorageSync: (k, value) => { if (faults.save) throw Error("full"); storage.set(k, structuredClone(value)); },
      reLaunch: ({ url }) => navigation.push(url),
      navigateTo: ({ url, fail }) => { if (faults.navigate) fail?.(); else navigation.push(url); },
      pageScrollTo: values => scrolls.push(values), showToast: values => toasts.push(values.title),
    },
    Page: definition => { page = { ...definition, data: structuredClone(definition.data),
      setData(values, complete) { Object.assign(this.data, values); if (complete) callbacks.push(complete); },
    }; },
  });
  page.onLoad(favorites ? { favorites: "1" } : {}); page.onShow();
  const render = () => { while (callbacks.length) callbacks.shift()(); };
  function entry(group = "recall", second = false) {
    const questionId = pilots.find(p => p.id === group).items[second ? 1 : 0].questionId;
    const id = unitId(questionId);
    if (page.data.view !== "tools") page.tools();
    page.expand(event({ id }));
    return event({ token: page.data.contrastEntryToken, group, unit: id });
  }
  const start = (group, second) => { page.contrastStart(entry(group, second)); };
  const pick = correct => {
    const unit = page.contrastRun.units[page.contrastRun.index];
    const id = correct ? unit.answer : unit.options.find(o => o.id !== unit.answer).id;
    page.contrastChoose(control(page, { id })); return id;
  };
  return { page, storage, navigation, toasts, faults, scrolls, render, entry, start, pick, publication };
}
function unchanged(page, action) {
  const before = JSON.stringify({ data: page.data, run: page.contrastRun });
  action(); assert.equal(JSON.stringify({ data: page.data, run: page.contrastRun }), before);
}
function assertOnlyCurrent(page, pilot, unit, attempted) {
  assert.equal(page.data.contrastSummaryText, ""); assert.equal(page.data.contrastSummary.length, 0);
  assert.equal(page.data.contrastQuestion.question, unit.question);
  assert.deepEqual(Object.keys(page.data.contrastQuestion).sort(), ["id", "question"]);
  for (const option of page.data.contrastOptions) assert.deepEqual(Object.keys(option).sort(), ["id", "text"]);
  assert.equal(!!page.data.contrastFeedback, attempted);
  const rendered = JSON.stringify(Object.fromEntries(Object.entries(page.data).filter(([k]) => k.startsWith("contrast"))));
  for (const item of pilot.items) {
    assert.ok(!rendered.includes(item.condition)); assert.ok(!rendered.includes(item.action));
  }
  assert.ok(!rendered.includes(pilot.summary));
}

test("两组都按固定顺序映射runtime ID；只在当前阶段揭示，首次都错也可到完整总结", async () => {
  for (const pilot of pilots) {
    const h = await harness({ age: pilot.id === "recall" ? "junior" : "teen" });
    const { page: p } = h; const before = JSON.stringify([...h.storage]);
    h.start(pilot.id, true);
    assert.equal(p.data.view, "contrast"); assert.equal(p.data.contrastIndex, 0);
    assert.equal(p.data.contrastAgeLabel, pilot.id === "recall" ? "9–12岁情境" : "12–18岁情境");
    const units = p.contrastRun.units;
    for (let i = 0; i < 2; i++) {
      assert.equal(p.data.contrastIndex, i); assertOnlyCurrent(p, pilot, units[i], false);
      unchanged(p, () => p.contrastNext(control(p)));
      h.pick(false); assertOnlyCurrent(p, pilot, units[i], true);
      assert.equal(p.data.contrastFeedback.boundary, units[i].boundary);
      p.contrastNext(control(p));
    }
    assert.equal(p.data.view, "contrast-end"); assert.equal(p.data.contrastSummaryText, pilot.summary);
    assert.equal(p.data.contrastQuestion, null); assert.equal(p.data.contrastOptions.length, 0);
    for (let i = 0; i < 2; i++) {
      const summary = p.data.contrastSummary[i];
      assert.equal(summary.condition, pilot.items[i].condition); assert.equal(summary.action, pilot.items[i].action);
      assert.equal(summary.boundary, units[i].boundary); assert.ok(summary.firstText); assert.equal(summary.currentText, "");
      p.contrastEvidence(control(p, { unit: units[i].id }));
      assert.equal(h.navigation.at(-1), "/pages/family-evidence/family-evidence?unit=" + encodeURIComponent(units[i].id));
    }
    assert.equal(JSON.stringify([...h.storage]), before, "练习记录不得持久化");
  }
});

test("首次与重选独立，正确也可重选，重选未作答不能继续", async () => {
  const h = await harness(); const p = h.page; h.start("recall");
  const firstWrong = h.pick(false), staleNext = control(p);
  p.contrastRetry(control(p)); assert.equal(p.data.contrastFeedback, null);
  unchanged(p, () => p.contrastNext(control(p))); unchanged(p, () => p.contrastNext(staleNext));
  const firstRight = h.pick(true); assert.notEqual(firstWrong, firstRight);
  assert.equal(p.contrastRun.records[0].firstPick, firstWrong); assert.equal(p.contrastRun.records[0].firstCorrect, false);
  assert.equal(p.contrastRun.records[0].currentPick, firstRight);
  p.contrastNext(control(p)); const secondRight = h.pick(true);
  p.contrastRetry(control(p)); const secondWrong = h.pick(false);
  assert.equal(p.contrastRun.records[1].firstPick, secondRight); assert.equal(p.contrastRun.records[1].firstCorrect, true);
  assert.equal(p.contrastRun.records[1].currentPick, secondWrong);
  p.contrastNext(control(p)); assert.ok(p.data.contrastSummary.every(i => i.currentText));
  const old = control(p); p.contrastRestart(old);
  assert.equal(p.data.contrastIndex, 0); assert.ok(p.contrastRun.records.every(r => r.firstPick === undefined));
  unchanged(p, () => p.contrastRestart(old));
});

test("严格代次、索引、阶段和视图拒绝双击、旧第一题、后台、重开与普通路径旧事件", async () => {
  const h = await harness(); const p = h.page; const launch = h.entry(); p.contrastStart(launch);
  unchanged(p, () => p.contrastStart(launch));
  unchanged(p, () => p.contrastChoose(event({ id: "a" })));
  unchanged(p, () => p.contrastChoose(control(p, { index: 1, id: "a" })));
  unchanged(p, () => p.contrastChoose(control(p, { token: String(p.data.contrastToken), id: "a" })));
  const first = control(p, { id: "a" }); p.contrastChoose(first); unchanged(p, () => p.contrastChoose(first));
  const retry = control(p), next = control(p); p.contrastNext(next);
  unchanged(p, () => p.contrastNext(next)); unchanged(p, () => p.contrastRetry(retry)); unchanged(p, () => p.contrastChoose(first));
  const hidden = control(p, { id: "a" }); p.onHide(); unchanged(p, () => p.contrastChoose(hidden));
  unchanged(p, () => p.contrastToggleLarge(hidden)); unchanged(p, () => p.toggleLarge());
  unchanged(p, () => p.favorite(event({ id: unitId("q-guided-blank") })));
  p.onShow(); unchanged(p, () => p.contrastChoose(hidden)); h.pick(false);
  const exit = control(p); p.contrastBack(exit); assert.equal(p.contrastRun, null);
  h.start(); unchanged(p, () => p.contrastBack(exit)); unchanged(p, () => p.contrastChoose(first));
  const old = control(p, { id: "a" }); p.quiz(); assert.equal(p.contrastRun, null);
  unchanged(p, () => p.contrastChoose(old)); assert.equal(p.data.qi, 0); assert.equal(p.data.firstRight, 0);
});

test("来源/字号/收藏与hide-show保留run、选项、首次记录；失败可重试，旧滚动回调失效", async () => {
  const h = await harness(); const p = h.page; h.start();
  const run = p.contrastRun, options = JSON.stringify(p.data.contrastOptions); h.pick(false);
  const records = JSON.stringify(run.records); const beforeNavigation = h.navigation.length;
  unchanged(p, () => p.contrastEvidence(control(p, { unit: run.units[1].id })));
  p.evidence(event({ unit: run.units[1].id })); assert.equal(h.navigation.length, beforeNavigation);
  h.faults.navigate = true; p.contrastEvidence(control(p, { unit: run.units[0].id }));
  assert.match(h.toasts.at(-1), /请重试/); assert.equal(p.contrastRun, run);
  h.faults.navigate = false; p.contrastEvidence(control(p, { unit: run.units[0].id }));
  p.onHide(); h.render(); assert.equal(h.scrolls.length, 0, "hide前排队滚动不得执行");
  p.onShow(); const oldFont = control(p); p.contrastToggleLarge(oldFont); unchanged(p, () => p.contrastToggleLarge(oldFont)); p.favorite(event({ id: run.units[0].id }));
  assert.equal(p.contrastRun, run); assert.equal(JSON.stringify(p.data.contrastOptions), options);
  assert.equal(JSON.stringify(run.records), records); assert.equal(p.data.contrastPhase, "feedback");
  p.contrastRetry(control(p)); h.render(); assert.equal(h.scrolls.at(-1).selector, "#contrast-options");
  h.pick(true); p.contrastNext(control(p)); h.render();
  assert.equal(h.scrolls.at(-1).scrollTop, 0, "新题只允许最新代次滚动");
  h.pick(false); p.contrastNext(control(p)); const summary = JSON.stringify(p.data.contrastSummary);
  p.onHide(); p.onShow(); assert.equal(JSON.stringify(p.data.contrastSummary), summary);
  assert.equal(p.data.view, "contrast-end"); p.onUnload(); assert.equal(p.contrastRun, null);
  unchanged(p, () => p.contrastBack(control(p)));
});

test("跨龄收藏不改偏好；外部偏好与门禁失效清局，切龄保存失败保留原练习", async () => {
  const h = await harness({ age: "preschool", favorites: true }); const p = h.page;
  h.start("example", true); assert.equal(p.data.contrastAgeLabel, "12–18岁情境");
  h.pick(true); p.onHide(); p.onShow(); assert.equal(p.data.view, "contrast");
  assert.equal(h.storage.get(key).age, "preschool");
  h.storage.set(key, { ...h.storage.get(key), age: "junior" }); p.onShow();
  assert.equal(p.data.view, "home"); assert.equal(p.contrastRun, null);
  p.allTools(); h.start("recall"); const beforeFailedAge = JSON.stringify(p.contrastRun); h.faults.save = true; p.changeAge({ detail: { value: 5 } });
  assert.equal(JSON.stringify(p.contrastRun), beforeFailedAge); assert.equal(p.data.view, "contrast"); assert.equal(p.data.age, "junior");
  h.faults.save = false; h.start("recall"); h.storage.set(key, { ...h.storage.get(key), adultUntil: 0 });
  p.onShow(); assert.equal(p.contrastRun, null); assert.equal(p.contrastVisible, false);
});

test("入口只接受当前可见工具箱范围与代次，返回完整保留筛选与展开，非法组可继续原单题", async () => {
  const h = await harness(); const p = h.page;
  p.tools(); p.searchTools({ detail: { value: "复述" } }); p.moreTools();
  const launch = h.entry(), scope = [p.data.searchQuery, p.data.topic, p.data.onlyFavorites, p.data.toolLimit, p.data.expanded];
  p.contrastStart(launch); assert.equal(p.data.view, "contrast"); p.contrastBack(control(p));
  assert.deepEqual([p.data.searchQuery, p.data.topic, p.data.onlyFavorites, p.data.toolLimit, p.data.expanded], scope);
  const stale = h.entry(); p.searchTools({ detail: { value: "无匹配情境" } }); unchanged(p, () => p.contrastStart(stale));
  p.clearSearch(); p.expand(event({ id: unitId("q-guided-blank") }));
  unchanged(p, () => p.contrastStart(event({ token: p.data.contrastEntryToken, group: "example", unit: unitId("q-example-start") })));
  for (const mutate of [
    c => c.units.push({ ...c.units.find(u => u.questionId === "q-guided-words"), id: "duplicate" }),
    c => { c.units.find(u => u.questionId === "q-guided-words").knowledgeId = "k30"; },
    c => { c.units.find(u => u.questionId === "q-guided-words").age = "teen"; },
    c => { delete c.units.find(u => u.questionId === "q-guided-words").questionId; },
    c => { c.contrastPilots[0].items.reverse(); },
    c => { c.contrastPilots[0].items = [null]; },
  ]) {
    const broken = await harness({ mutate }); const q = broken.page; broken.start();
    assert.equal(q.data.view, "tools"); assert.equal(q.contrastRun, null); assert.match(broken.toasts.at(-1), /仍可练原来的单题/);
    q.practiceUnit(event({ id: unitId("q-guided-blank") })); assert.equal(q.data.view, "quiz");
  }
});

test("普通离开程序路径清私有局；原quiz首次计数和错选继续保持独立", async () => {
  for (const leave of [p => p.home(), p => p.back(), p => p.tools(), p => p.allTools(), p => p.exit(), p => p.quiz(),
    p => p.practiceUnit(event({ id: unitId("q-guided-blank") })), p => p.openStory(event({ id: "weekend" })), p => p.team()]) {
    const h = await harness(); const p = h.page; h.start(); h.pick(false); leave(p); assert.equal(p.contrastRun, null);
    assert.equal(p.data.contrastQuestion, null); assert.equal(p.data.contrastSummary.length, 0);
  }
  const h = await harness(); const p = h.page; p.tools(); p.practiceUnit(event({ id: unitId("q-guided-blank") }));
  const wrong = p.data.question.options.find(o => o.id !== p.data.question.answer).id;
  p.answer(quizEvent(p, { id: wrong })); p.nextQuestion(quizEvent(p)); assert.equal(p.data.view, "quiz-end"); assert.equal(p.data.firstRight, 0);
});

test("实际问题导航方法可直接进入第二卡对应组，仍从首题开始并保留问题范围", async () => {
  for (const [age, problem, group] of [["junior", "junior-study", "recall"], ["teen", "teen-study", "example"]]) {
    const h = await harness({ age, runtimeIds: false }); const p = h.page;
    p.openProblem(event({ id: problem }));
    const entry = p.data.toolUnits.find(u => u.contrastId === group && u.contrastFromSecond);
    assert.ok(entry); assert.equal(p.data.expanded, "");
    p.contrastStart(event({ token: p.data.contrastEntryToken, group, unit: entry.id }));
    assert.equal(p.data.view, "contrast"); assert.equal(p.data.contrastQuestion.id, pilots.find(g => g.id === group).items[0].questionId);
    p.contrastBack(control(p)); assert.equal(p.data.problemId, problem); assert.equal(p.data.expanded, "");
  }
});

test("普通页面旧setData滚动回调不能滚动新试点，隐藏后也不执行", async () => {
  const h = await harness(); const p = h.page;
  p.home(); p.allTools(); p.practiceUnit(event({ id: unitId("q-guided-blank") }));
  p.answer(quizEvent(p, { id: p.data.question.answer })); p.nextQuestion(quizEvent(p)); p.back();
  h.start(); p.onHide(); h.render(); assert.equal(h.scrolls.length, 0);
  p.onShow(); p.contrastBack(control(p)); p.home(); p.allTools();
  h.start(); h.render(); assert.equal(h.scrolls.length, 1);
  assert.equal(h.scrolls[0].scrollTop, 0, "只执行新试点的最新滚动");
});

test("静态模板：全部试点按钮显式守卫，入口只在方法内，反馈/边界/依据/总结分阶段", () => {
  const markup = readFileSync(root + "/miniprogram/src/pages/family-adult/family-adult.wxml", "utf8");
  for (const tag of markup.matchAll(/<button[^>]*bindtap="(contrast\w+)"[^>]*>/g)) {
    assert.match(tag[0], /data-token="{{contrast(?:EntryToken|Token)}}"/);
    if (tag[1] !== "contrastStart") assert.match(tag[0], /data-index="{{contrastIndex}}"/);
    else { assert.match(tag[0], /data-group="{{item.contrastId}}"/); assert.match(tag[0], /data-unit="{{item.id}}"/); }
  }
  assert.match(markup, /bindtap="{{\(view==='contrast'\|\|view==='contrast-end'\)\?'contrastBack'/);
  assert.match(markup, /data-token="{{contrastToken}}" data-index="{{contrastIndex}}" bindtap="{{\(view==='contrast'\|\|view==='contrast-end'\)\?'contrastToggleLarge'/);
  assert.equal((markup.match(/bindtap="contrastStart"/g) ?? []).length, 2);
  assert.match(markup, /class="problem-method"[\s\S]*bindtap="contrastStart"/);
  assert.match(markup, /wx:if="{{expanded===item.id}}"[\s\S]*bindtap="contrastStart"/);
  const practice = markup.split("view==='contrast'}}")[1].split("view==='contrast-end'}}")[0];
  assert.doesNotMatch(practice, /contrastSummary|item\.condition|item\.action/);
  assert.match(practice, /contrastPhase==='feedback'/); assert.match(practice, /contrastFeedback.boundary/);
  assert.match(markup, /item.currentText/); assert.match(markup, /item.boundary/);
  assert.match(markup, /这是给定情境下的编辑建议，不保证现实中的反应或学习结果。/);
  assert.doesNotMatch(markup, /掌握率/);
});
