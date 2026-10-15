import assert from "node:assert/strict";
import { join } from "node:path";
import test from "node:test";
import vm from "node:vm";
import { build } from "esbuild";

const root = new URL("..", import.meta.url).pathname;

test("mini-program pages support start, restore, finish and save without network or login", async () => {
  const storage = new Map();
  const navigation = [];
  let copied = "";
  let clearPrompt = "";
  let currentPage;
  const wx = {
    getStorageSync: (key) => storage.get(key),
    setStorageSync: (key, value) => storage.set(key, value),
    removeStorageSync: (key) => storage.delete(key),
    getStorageInfoSync: () => ({ keys: [...storage.keys()] }),
    redirectTo: ({ url }) => navigation.push(url),
    navigateTo: ({ url }) => navigation.push(url),
    showModal: ({ content, complete, success }) => { if (content?.includes("移除")) clearPrompt = content; complete?.(); success?.({ confirm: true }); },
    showToast: () => {},
    setClipboardData: ({ data, success }) => { copied = data; success?.(); },
    request: () => { throw new Error("No network request expected"); }
  };
  async function page(name) {
    const result = await build({
      entryPoints: [join(root, "miniprogram", "src", "pages", name, `${name}.ts`)],
      bundle: true, format: "cjs", platform: "browser", write: false,
      define: { __EVENTS_ENDPOINT__: '""' }
    });
    vm.runInNewContext(result.outputFiles[0].text, {
      Page(config) { currentPage = { ...config, setData(values) { Object.assign(this.data, values); } }; }, wx
    });
    return currentPage;
  }
  const home = await page("index");
  home.onShow();
  home.openLesson();
  assert.equal(navigation.at(-1), "/pages/lesson/lesson");
  let lessonPage = await page("lesson");
  lessonPage.onLoad();
  assert.equal(lessonPage.data.stage, 1, "home opens directly on the first decision");
  lessonPage.chooseLead({ currentTarget: { dataset: { id: "original" } } });
  assert.match(lessonPage.data.reveal, /下周一/);
  lessonPage = await page("lesson");
  lessonPage.onLoad();
  assert.equal(lessonPage.data.stage, 2, "lead choice resumes after leaving");
  lessonPage.chooseResponse({ currentTarget: { dataset: { id: "uncertain" } } });
  assert.match(lessonPage.data.outcome.result, /周六照常/);
  const senderRun = storage.get("one-day-lab:lesson-run");
  const share = lessonPage.onShareAppMessage();
  assert.equal(share.path, "/pages/lesson/lesson?challenge=2.original.uncertain");
  assert.doesNotMatch(share.path, /note|plan|startedAt|阿岚/);
  storage.delete("one-day-lab:lesson-run");
  const receiver = await page("lesson");
  receiver.onLoad({ challenge: "2.original.uncertain" });
  assert.equal(receiver.data.stage, 1);
  assert.equal(receiver.data.inviteHeadline, "大家等到的不是保证，而是依据");
  receiver.chooseLead({ currentTarget: { dataset: { id: "organizer" } } });
  assert.equal(receiver.data.stage, 2, "invitee cannot see comparison before deciding");
  receiver.chooseResponse({ currentTarget: { dataset: { id: "silence" } } });
  assert.equal(receiver.data.stage, 3);
  assert.equal(receiver.data.samePath, false);
  assert.equal(receiver.data.inviteLeadLabel, "找场地方的原始公告");
  receiver.nextTransfer();
  receiver.chooseTransfer({ currentTarget: { dataset: { id: "source" } } });
  assert.equal(receiver.data.stage, 4, "invitee stays on transfer feedback after answering");
  assert.equal(receiver.data.transferCorrect, true);
  storage.delete("one-day-lab:lesson-run");
  const invalidInvite = await page("lesson");
  invalidInvite.onLoad({ challenge: "2.original.unknown" });
  assert.equal(invalidInvite.data.invite, null);
  storage.set("one-day-lab:lesson-run", senderRun);
  lessonPage.nextTransfer();
  lessonPage.chooseTransfer({ currentTarget: { dataset: { id: "friend" } } });
  assert.equal(lessonPage.data.transferCorrect, false);
  lessonPage.chooseTransfer({ currentTarget: { dataset: { id: "source" } } });
  assert.equal(lessonPage.data.transferCorrect, true);
  const returningInvite = await page("lesson");
  returningInvite.onLoad({ challenge: "2.organizer.silence" });
  assert.equal(returningInvite.data.stage, 3, "completed users see the new comparison on return");
  assert.equal(returningInvite.data.inviteHeadline, "你避免了误报，也留下了空白");
  returningInvite.nextTransfer();
  assert.equal(returningInvite.data.stage, 4);
  returningInvite.chooseTransfer({ currentTarget: { dataset: { id: "source" } } });
  assert.equal(returningInvite.data.stage, 4, "reopened comparison can return to practice");
  lessonPage.goPractice();
  assert.equal(navigation.at(-1), "/pages/experiment/experiment");
  const experiment = await page("experiment");
  experiment.onShow();
  experiment.savePlan();
  experiment.checkIn({ currentTarget: { dataset: { status: "no-opportunity" } } });
  assert.equal(experiment.data.summary.noOpportunity, 1);
  experiment.checkIn({ currentTarget: { dataset: { status: "did" } } });
  assert.equal(experiment.data.summary.opportunities, 1);
  assert.equal(experiment.data.summary.noOpportunity, 0, "same-day check-in can be corrected");
  experiment.setNote({ detail: { value: "先看日期，没急着转发" } });
  experiment.saveNote();
  assert.equal(experiment.data.notes[0].note, "先看日期，没急着转发");
  const oldPlan = { ...storage.get("one-day-lab:practice-plan") };
  delete oldPlan.pausedDays;
  storage.set("one-day-lab:practice-plan", oldPlan);
  experiment.onShow();
  assert.equal(experiment.data.plan.action, oldPlan.action, "older local draft plans migrate without losing text");
  const dateText = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const eightDaysAgo = new Date(); eightDaysAgo.setDate(eightDaysAgo.getDate() - 8);
  const sevenDaysAgo = new Date(); sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  storage.set("one-day-lab:practice-plan", { ...storage.get("one-day-lab:practice-plan"),
    startedOn: dateText(eightDaysAgo), pausedOn: dateText(sevenDaysAgo), paused: true, pausedDays: 0 });
  experiment.onShow();
  assert.equal(experiment.data.summary.complete, false);
  experiment.pause();
  assert.equal(experiment.data.plan.paused, false);
  assert.equal(experiment.data.summary.complete, false, "resume after a calendar week preserves remaining active days");
  assert.equal(home.data.cards[0].id, "global-explorer");
  home.setInterest({ currentTarget: { dataset: { value: "create" } } });
  assert.equal(home.data.cards[0].id, "patient-creator");
  assert.equal(home.data.cards[0].recommended, true);
  assert.equal(storage.get("one-day-lab:interest"), "create");
  const oldState = { time: 8, energy: 6, cash: 5, knowledge: 2, optionality: 4, creation: 1 };
  storage.set("one-day-lab:run:patient-creator", { scenarioId: "patient-creator", contentVersion: 3,
    currentNodeId: "morning", steps: [], state: oldState, initialState: oldState,
    profile: { time: "standard", budget: "standard" }, startedAt: 1 });
  const creatorIntro = await page("intro");
  creatorIntro.onLoad({ id: "patient-creator" });
  assert.equal(creatorIntro.data.hasProgress, false, "v3 creator progress must not resume against v4 content");
  assert.equal(creatorIntro.data.hasCompleted, false);
  assert.equal(creatorIntro.data.sources[0].url, "https://www.bilibili.com/list/19577966?bvid=BV1DK4y147Kf&oid=883659666");
  storage.delete("one-day-lab:run:patient-creator");
  const intro = await page("intro");
  intro.onLoad({ id: "global-explorer" });
  assert.equal(intro.data.hasProgress, false);
  intro.setTime({ currentTarget: { dataset: { value: "short" } } });
  intro.start();
  assert.equal(navigation.at(-1), "/pages/play/play?id=global-explorer");
  let play = await page("play");
  play.onLoad({ id: "global-explorer" });
  assert.equal(play.data.progress, "1 / 4");
  play.select({ currentTarget: { dataset: { id: "ship" } } });
  assert.equal(play.data.progress, "2 / 4");
  // Recreate the page as if the user exited and returned.
  play = await page("play");
  play.onLoad({ id: "global-explorer" });
  assert.equal(play.data.progress, "2 / 4");
  for (let i = 0; i < 3; i++) {
    const choice = play.data.choices.find((item) => !item.disabled);
    assert.ok(choice);
    play.select({ currentTarget: { dataset: { id: choice.id } } });
  }
  assert.equal(navigation.at(-1), "/pages/recap/recap?id=global-explorer");
  const finishedHome = await page("index");
  finishedHome.onShow();
  assert.equal(finishedHome.data.cards.find((card) => card.id === "global-explorer").actionLabel, "查看复盘 →");
  finishedHome.open({ currentTarget: { dataset: { id: "global-explorer" } } });
  assert.equal(navigation.at(-1), "/pages/intro/intro?id=global-explorer");
  const finishedIntro = await page("intro");
  finishedIntro.onLoad({ id: "global-explorer" });
  assert.equal(finishedIntro.data.hasProgress, false);
  assert.equal(finishedIntro.data.hasCompleted, true);
  finishedIntro.viewRecap();
  assert.equal(navigation.at(-1), "/pages/recap/recap?id=global-explorer");
  const recap = await page("recap");
  recap.onLoad({ id: "global-explorer" });
  assert.equal(recap.data.decisions.length, 4);
  assert.ok(recap.data.decisions.every((decision) => decision.sources.length > 0));
  assert.match(recap.data.action, /明天/);
  assert.ok(recap.data.alternativeChoice);
  assert.notEqual(recap.data.alternativeAction, recap.data.action);
  recap.save();
  const actions = storage.get("one-day-lab:actions");
  assert.equal(actions.length, 1);
  assert.equal(actions[0].text, recap.data.action);
  assert.equal(actions[0].contentVersion, 2);
  recap.rate({ currentTarget: { dataset: { value: "helpful" } } });
  assert.equal(recap.data.feedback, "helpful");
  assert.equal(storage.get("one-day-lab:feedback:global-explorer").rating, "helpful");
  recap.copyFeedback();
  assert.match(copied, /global-explorer v2/);
  assert.match(copied, /评价：有帮助/);
  const recapAgain = await page("recap");
  recapAgain.onLoad({ id: "global-explorer" });
  assert.equal(recapAgain.data.saved, true);
  assert.equal(recapAgain.data.feedback, "helpful");
  recapAgain.rate({ currentTarget: { dataset: { value: "unclear" } } });
  assert.equal(recapAgain.data.feedback, "unclear");
  assert.equal(storage.get("one-day-lab:feedback:global-explorer").rating, "unclear");
  const runKey = "one-day-lab:run:global-explorer";
  const originalRun = storage.get(runKey);
  storage.set(runKey, { ...originalRun, state: { ...originalRun.state, energy: originalRun.state.energy + 1 } });
  const oldRecap = await page("recap");
  oldRecap.onLoad({ id: "global-explorer" });
  assert.equal(oldRecap.data.action, recap.data.action);
  assert.equal(oldRecap.data.alternativeChoice, "");
  assert.match(oldRecap.data.alternativeUnavailableReason, /原复盘仍可查看/);
  oldRecap.restart();
  assert.equal(navigation.at(-1), "/pages/intro/intro?id=global-explorer");
  storage.set(runKey, originalRun);
  const mine = await page("my");
  mine.onShow();
  assert.equal(mine.data.actions.length, 1);
  assert.ok(mine.data.plan);
  mine.clear();
  assert.match(clearPrompt, /主题兴趣/);
  assert.match(clearPrompt, /复盘评价/);
  assert.match(clearPrompt, /统计授权/);
  assert.equal(storage.size, 0);
});
