import { problemPaths } from "./problem-paths.ts";
import { readAvatar } from "../../lib/avatar.ts";
import {
  catalog,
  readStateChecked, familyClearEpoch,
  patchState,
  needAdult,
  reviewed,
  goHome,
} from "../../lib/family.ts";
import {
  shuffled,
  startStory,
  resolveStoryRound,
  restoreStory,
  availableCards,
  playCard,
  storyEnding,
  type Unit,
  type ContrastPilot,
  type StoryRun,
  type Story,
  type Card,
} from "../../../../packages/family/src/index.ts";
// Search the visible editorial labels only for their explicit same-age questions.
// Kept outside Units so search metadata never enters practice or persisted content.
const problemSearchTitles = new Map<string, string>();
for (const problem of problemPaths) {
  for (const id of problem.unitIds) {
    const key = `${problem.age}:${id}`;
    problemSearchTitles.set(key, [problemSearchTitles.get(key) ?? "", problem.title].join(" "));
  }
}
// Page-local event generation, never persisted or used as a person identifier.
let storySessionSerial = 0;
type ContrastRecord = { firstPick?: string; firstCorrect?: boolean; currentPick?: string };
type ContrastRun = {
  pilot: ContrastPilot; units: [Unit, Unit]; launchAgePreference: string;
  index: 0 | 1; phase: "choosing" | "feedback" | "summary";
  records: [ContrastRecord, ContrastRecord]; options: Unit["options"];
};
type ContrastSummary = {
  unitId: string; condition: string; action: string; boundary: string;
  firstText: string; currentText: string; answerText: string;
};
// Fixed pilot references are deliberate; never infer a pair from a knowledge ID.
const contrastContracts = [
  { id: "recall", knowledgeId: "k29", age: "junior", questions: ["q-guided-blank", "q-guided-words"] },
  { id: "example", knowledgeId: "k30", age: "teen", questions: ["q-example-start", "q-example-fade"] },
];
function resolveContrast(id: string) {
  const contract = contrastContracts.find(c => c.id === id);
  const pilots = Array.isArray(catalog.contrastPilots) ? catalog.contrastPilots.filter(p => p && p.id === id) : [];
  if (!contract || pilots?.length !== 1) return null;
  const pilot = pilots[0];
  if (pilot.knowledgeId !== contract.knowledgeId || !Array.isArray(pilot.items) || pilot.items.length !== 2 || pilot.items.some(i => !i || typeof i !== "object") ||
      ![pilot.title, pilot.summary, ...pilot.items.flatMap(i => [i.condition, i.action])].every(t => typeof t === "string" && t.trim())) return null;
  const units = pilot.items.map((item, index) => {
    if (item.questionId !== contract.questions[index]) return null;
    const matches = catalog.units.filter(u => u.questionId === item.questionId);
    if (matches.length !== 1 || matches[0].knowledgeId !== pilot.knowledgeId || matches[0].age !== contract.age) return null;
    const unit = matches[0];
    if (!unit.scenarioId || !unit.boundary || unit.options.length !== 3 ||
        new Set(unit.options.map(o => o.id)).size !== 3 || !unit.options.some(o => o.id === unit.answer)) return null;
    return unit;
  });
  return units[0] && units[1] ? { pilot, units: units as [Unit, Unit] } : null;
}
Page({
  storageEpoch: -1,
  storyVisible: false,
  contrastVisible: false,
  contrastEpoch: 0,
  scrollEpoch: 0,
  quizEpoch: 0,
  quizLaunchAge: "",
  contrastRun: null as ContrastRun | null,
  data: {
    reviewed,
    storageUnavailable: false, readToken: 0,
    storyUnsaved: false,
    contrastEntryToken: 0,
    contrastToken: 0,
    contrastIndex: 0,
    contrastTitle: "",
    contrastAgeLabel: "",
    contrastPhase: "",
    contrastQuestion: null as { id: string; question: string } | null,
    contrastOptions: [] as { id: string; text: string }[],
    contrastFeedback: null as { correct: boolean; picked: string; pickedText: string; feedback: string; answerText: string; answerReason: string; boundary: string } | null,
    contrastSummary: [] as ContrastSummary[],
    contrastSummaryText: "",
    large: false,
    avatar: "",
    age: "preschool",
    ageLabel: "",
    ageIndex: 0,
    topicIndex: 0,
    view: "home",
    units: [] as Unit[],
    stories: [] as Story[],
    expanded: "",
    favorites: [] as string[],
    topics: ["全部主题"],
    topic: "全部主题",
    onlyFavorites: false,
    allFavoriteAges: false,
    problemId: "",
    problemTitle: "",
    problems: [] as { id: string; title: string; count: number }[],
    searchQuery: "",
    toolLimit: 12,
    toolCount: 0,
    toolUnits: [] as (Unit & { saved: boolean; ageLabel: string; contrastId: string; contrastFromSecond: boolean; methodAnswer: string })[],
    missed: [] as string[],
    quiz: [] as Unit[],
    reviewItems: [] as { id: string; title: string; question: string; answerText: string; boundary: string; ageLabel: string }[],
    quizOrigin: "home",
    quizToken: 0,
    qi: 0,
    question: null as Unit | null,
    options: [] as Unit["options"],
    picked: "",
    pickedText: "",
    feedback: "",
    correct: false,
    firstRight: 0,
    attempted: false,
    answerText: "",
    answerReason: "",
    story: null as Story | null,
    run: null as StoryRun | null,
    scene: "",
    storySession: 0,
    storyTurn: 0,
    cards: [] as Card[],
    pending: "",
    ending: { title: "", text: "" },
    ages: catalog.ages,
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
  onLoad(q: Record<string, string | undefined> = {}) {
    if (q.favorites === "1") this.setData({ view: "tools", onlyFavorites: true, allFavoriteAges: true });
  },
  onShow() {
    this._readShown = true; this._readEpoch = familyClearEpoch(); this.rotateReadToken(); this.retryStorage();
  },
  retryStorage() {
    const s = this.trustedState();
    if (!s) return;
    this.storageEpoch = familyClearEpoch();
    this.storyVisible = true;
    this.setData({ storySession: ++storySessionSerial });
    if (["quiz", "quiz-end"].includes(this.data.view)) {
      if (s.age !== this.quizLaunchAge) { this.clearQuiz(); this.setData({ view: "home" }); }
      else this.setData({ quizToken: ++this.quizEpoch });
    }
    if (this.contrastRun && s.age !== this.contrastRun.launchAgePreference) {
      this.clearContrast(); this.setData({ view: "home" });
    }
    this.contrastVisible = true;
    if (this.contrastRun) this.setData({ contrastToken: ++this.contrastEpoch });
    this.setData({
      large: s.large,
      avatar: readAvatar(),
      age: s.age,
      ageIndex: Math.max(0, catalog.ages.findIndex(a => a.id === s.age)),
      ageLabel: catalog.ages.find((a) => a.id === s.age)?.label ?? "",
      units: catalog.units.filter((u) => u.age === s.age),
      stories: catalog.stories.filter((st) => st.age === s.age),
      favorites: s.favorites,
      problems: problemPaths.filter(p => p.age === s.age).map(p => ({
        id: p.id, title: p.title,
        count: catalog.units.filter(u => u.age === s.age && p.unitIds.includes(u.id)).length,
      })).filter(p => p.count > 0),
    });
    this.filterTools();
  },
  storagePending() {
    this.readPending();
    this.storyVisible = false; this.contrastVisible = false; this.scrollEpoch++;
    this.setData({ storageUnavailable: true, quizToken: ++this.quizEpoch,
      contrastToken: ++this.contrastEpoch, storySession: ++storySessionSerial });
  },
  trustedState() {
    const checked = readStateChecked();
    if (!checked.ok) { this.storagePending(); return null; }
    if (!needAdult(checked)) {
      this.storyVisible = false; this.contrastVisible = false;
      this.clearContrast(); this.clearQuiz();
      if (["quiz", "quiz-end", "contrast", "contrast-end"].includes(this.data.view)) this.setData({ view: "home" });
      return null;
    }
    if (this.storageEpoch >= 0 && this.storageEpoch !== checked.epoch) {
      this.clearContrast(); this.clearQuiz();
      this.setData({ run: null, story: null, storyUnsaved: false, view: "home", pending: "" });
      this.storageEpoch = checked.epoch;
      this.storyVisible = false; this.contrastVisible = false;
      return null;
    }
    this.setData({ storageUnavailable: false });
    return checked.state;
  },
  retryStorySave() {
    if (!this.storyVisible || !this.data.storyUnsaved || !this.data.run || !this.trustedState()) return;
    const run = this.data.run;
    if (patchState(latest => ({ stories: { ...latest.stories, [run.storyId]: run } }))) this.setData({ storyUnsaved: false });
  },
  onHide() {
    this._readShown = false; this.rotateReadToken();
    this.storyVisible = false; this.contrastVisible = false; this.scrollEpoch++;
    this.setData({ quizToken: ++this.quizEpoch });
    this.setData({ contrastToken: ++this.contrastEpoch, contrastEntryToken: this.contrastEpoch });
  },
  onUnload() { this._readShown = false; this.rotateReadToken(); this.storyVisible = false; this.contrastVisible = false; this.clearContrast(); this.clearQuiz(); },
  toggleLarge() {
    if (this.contrastRun && !this.contrastVisible) return;
    if (patchState(latest => ({ large: !latest.large }))) this.retryStorage();
  },
  avatarError() { this.setData({ avatar: "" }); },
  home() {
    this.clearContrast(); this.clearQuiz();
    this.setData({ view: "home", expanded: "", pending: "", storySession: ++storySessionSerial }, this.guardScroll("home"));
  },
  back() {
    this.clearContrast();
    if ((this.data.view === "quiz" || this.data.view === "quiz-end") && this.data.quizOrigin === "tools") {
      this.clearQuiz();
      this.setData({ view: "tools" }, this.guardScroll("tools"));
      this.filterTools();
    } else this.home();
  },
  exit() {
    this.clearQuiz();
    this.clearContrast(); this.contrastVisible = false;
    this.storyVisible = false;
    goHome();
  },
  changeAge(e: WechatMiniprogram.PickerChange) {
    const age = catalog.ages[Number(e.detail.value)];
    if (age) {
      if (!patchState({ age: age.id })) return;
      this.setData({ topic: "全部主题", onlyFavorites: false, allFavoriteAges: false, problemId: "", problemTitle: "", searchQuery: "", toolLimit: 12 });
      this.home();
      this.retryStorage();
    }
  },
  tools() {
    this.clearContrast();
    this.setData({ view: "tools" });
    this.filterTools();
  },
  openProblem(e: WechatMiniprogram.TouchEvent) {
    if (this.data.view !== "home") return;
    const problem = problemPaths.find(p => p.id === e.currentTarget.dataset.id && p.age === this.data.age);
    if (!problem || !this.data.problems.some(p => p.id === problem.id)) return;
    this.setData({ view: "tools", problemId: problem.id, topic: "全部主题",
      searchQuery: "", onlyFavorites: false, allFavoriteAges: false, expanded: "" },
      this.guardScroll("tools"));
    this.filterTools(true);
  },
  allTools() {
    this.clearContrast();
    this.setData({ problemId: "", problemTitle: "", topic: "全部主题", searchQuery: "",
      onlyFavorites: false, allFavoriteAges: false, expanded: "", view: "tools" },
      this.guardScroll("tools"));
    this.filterTools(true);
  },
  resetEmptyTools() {
    if (!this.storyVisible || this.data.view !== "tools" || this.data.toolCount !== 0 || !this.data.units.length) return;
    this.allTools();
  },
  filterTools(reset = false) {
    const { onlyFavorites, favorites } = this.data;
    const units = this.data.allFavoriteAges && onlyFavorites ? catalog.units : this.data.units;
    const problem = problemPaths.find(p => p.id === this.data.problemId && p.age === this.data.age);
    const scoped = problem ? units.filter(u => u.age === problem.age && problem.unitIds.includes(u.id)) : units;
    const topics = ["全部主题", ...new Set(scoped.map((u) => u.topic))];
    const topic = topics.includes(this.data.topic) ? this.data.topic : "全部主题";
    const terms = this.data.searchQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches = scoped.filter(u =>
      (topic === "全部主题" || u.topic === topic) &&
      (!onlyFavorites || favorites.includes(u.id)) &&
      terms.every(term => [u.title, u.question, u.topic, u.claim, u.action, problemSearchTitles.get(`${u.age}:${u.id}`) ?? ""].join(" ").toLowerCase().includes(term)),
    );
    const toolLimit = reset ? 12 : this.data.toolLimit;
    this.setData({
      problemId: problem?.id ?? "",
      problemTitle: problem?.title ?? "",
      topics,
      topic,
      contrastEntryToken: this.contrastRun ? this.data.contrastEntryToken : ++this.contrastEpoch,
      toolCount: matches.length,
      toolLimit,
      expanded: matches.slice(0, toolLimit).some(u => u.id === this.data.expanded) ? this.data.expanded : "",
      topicIndex: Math.max(0, topics.indexOf(topic)),
      toolUnits: matches.slice(0, toolLimit)
        .map((u) => {
          const contract = contrastContracts.find(c => c.questions.includes(u.questionId ?? "") && c.knowledgeId === u.knowledgeId);
          const pilot = contract && Array.isArray(catalog.contrastPilots) && catalog.contrastPilots.find(p => p && p.id === contract.id);
          return { ...u, saved: favorites.includes(u.id), ageLabel: catalog.ages.find(a => a.id === u.age)?.label ?? "",
            contrastId: pilot ? pilot.id : "", contrastFromSecond: !!contract && contract.questions[1] === u.questionId,
            methodAnswer: u.options.find(o => o.id === u.answer)?.text ?? "" };
        }),
    });
  },
  searchTools(e: WechatMiniprogram.Input) {
    this.setData({ searchQuery: String(e.detail.value ?? "").slice(0, 40) });
    this.filterTools(true);
  },
  clearSearch() {
    this.setData({ searchQuery: "" });
    this.filterTools(true);
  },
  moreTools() {
    if (this.data.toolUnits.length >= this.data.toolCount) return;
    this.setData({ toolLimit: this.data.toolLimit + 12 });
    this.filterTools();
  },
  filterTopic(e: WechatMiniprogram.PickerChange) {
    this.setData({
      topic: this.data.topics[Number(e.detail.value)] ?? "全部主题",
    });
    this.filterTools(true);
  },
  filterFavorites() {
    this.setData({ onlyFavorites: !this.data.onlyFavorites, topic: "全部主题" });
    this.filterTools(true);
  },
  expand(e: WechatMiniprogram.TouchEvent) {
    if (this.data.view !== "tools") return;
    const id = e.currentTarget.dataset.id;
    const u = this.data.toolUnits.find((u) => u.id === id);
    if (u)
      this.setData({
        expanded: this.data.expanded === id ? "" : id,
        contrastEntryToken: ++this.contrastEpoch,
      });
  },
  favorite(e: WechatMiniprogram.TouchEvent) {
    if (this.contrastRun && !this.contrastVisible) return;
    const id = e.currentTarget.dataset.id;
    if (!catalog.units.some((u) => u.id === id)) return;
    if (patchState(latest => ({ favorites: latest.favorites.includes(id) ? latest.favorites.filter(x => x !== id) : [...latest.favorites, id] }))) this.retryStorage();
  },
  evidence(e: WechatMiniprogram.TouchEvent) {
    if (this.data.view === "quiz") { this.quizEvidence(e); return; }
    if (this.data.view === "contrast" || this.data.view === "contrast-end") return;
    const { unit, story } = e.currentTarget.dataset;
    if (unit && catalog.units.some(u => u.id === unit))
      wx.navigateTo({ url: "/pages/family-evidence/family-evidence?unit=" + encodeURIComponent(unit) });
    else if (story && catalog.stories.some(s => s.id === story))
      wx.navigateTo({ url: "/pages/family-evidence/family-evidence?story=" + encodeURIComponent(story) });
  },
  reviewEvidence(e: WechatMiniprogram.TouchEvent) {
    if (!this.storyVisible || this.data.view !== "quiz-end" ||
        !this.data.reviewItems.some(item => item.id === e.currentTarget.dataset.unit)) return;
    this.evidence(e);
  },
  quiz() {
    const state = this.trustedState(); if (!state) return;
    this.clearContrast(); this.clearQuiz();
    this.quizLaunchAge = state.age;
    const quiz = shuffled(this.data.units, Date.now()).slice(0, 4);
    this.setData({ view: "quiz", quizOrigin: "home", quiz, reviewItems: [], qi: 0, firstRight: 0, missed: [] });
    this.question();
  },
  practiceUnit(e: WechatMiniprogram.TouchEvent) {
    if (!this.storyVisible || !["tools", "contrast", "contrast-end"].includes(this.data.view)) return;
    const id = e.currentTarget.dataset.id;
    if (!this.data.toolUnits.some(u => u.id === id && u.methodAnswer)) return;
    const unit = catalog.units.find(u => u.id === id);
    if (!unit || !unit.options.some(option => option.id === unit.answer)) return;
    const state = this.trustedState(); if (!state) return;
    this.clearContrast(); this.clearQuiz();
    this.quizLaunchAge = state.age;
    this.setData({ view: "quiz", quizOrigin: "tools", quiz: [unit], reviewItems: [], qi: 0, firstRight: 0, missed: [] });
    this.question();
  },
  question() {
    if (this.data.view !== "quiz") return;
    this.setData({ quizToken: ++this.quizEpoch });
    const q = this.data.quiz[this.data.qi];
    if (!q) {
      const reviewItems = this.data.quiz.map(unit => ({
        id: unit.id, title: unit.title, question: unit.question, boundary: unit.boundary,
        answerText: unit.options.find(option => option.id === unit.answer)?.text ?? "",
        ageLabel: catalog.ages.find(age => age.id === unit.age)?.label ?? "",
      }));
      this.setData({ view: "quiz-end", reviewItems }, this.guardScroll("quiz-end"));
      return;
    }
    this.setData({
      question: q,
      options: shuffled(q.options, Date.now() + this.data.qi),
      picked: "",
      pickedText: "",
      feedback: "",
      correct: false,
      attempted: false,
      answerText: q.options.find(o => o.id === q.answer)?.text ?? "",
      answerReason: q.options.find(o => o.id === q.answer)?.feedback ?? "",
    }, this.guardScroll("quiz"));
  },
  clearQuiz() {
    this.quizLaunchAge = ""; this.scrollEpoch++;
    this.setData({ quizToken: ++this.quizEpoch, quiz: [], reviewItems: [], quizOrigin: "home",
      qi: 0, question: null, options: [], picked: "", pickedText: "", feedback: "", correct: false,
      attempted: false, firstRight: 0, missed: [], answerText: "", answerReason: "" });
  },
  quizEvent(e: WechatMiniprogram.TouchEvent) {
    const d = e?.currentTarget?.dataset;
    const { question, qi, quiz, quizToken, view } = this.data;
    return this.storyVisible && !!this.trustedState() && view === "quiz" && !!question && quiz[qi]?.id === question.id &&
      !!d && String(d.quizToken) === String(quizToken) && String(d.quizIndex) === String(qi) && d.quizId === question.id;
  },
  quizEvidence(e: WechatMiniprogram.TouchEvent) {
    const id = this.data.question?.id;
    if (!this.quizEvent(e) || !this.data.picked || !id || e.currentTarget.dataset.unit !== id) return;
    wx.navigateTo({ url: "/pages/family-evidence/family-evidence?unit=" + encodeURIComponent(id) });
  },
  answer(e: WechatMiniprogram.TouchEvent) {
    if (!this.quizEvent(e) || this.data.correct || !this.data.question) return;
    const id = e.currentTarget.dataset.id;
    const o = this.data.question.options.find((o) => o.id === id);
    if (!o) return;
    const correct = id === this.data.question.answer;
    this.setData({
      missed:
        !correct && !this.data.missed.includes(this.data.question.id)
          ? [...this.data.missed, this.data.question.id]
          : this.data.missed,
      quizToken: ++this.quizEpoch,
      picked: id,
      pickedText: o.text,
      feedback: o.feedback,
      correct,
      firstRight:
        this.data.firstRight + (!this.data.attempted && correct ? 1 : 0),
      attempted: true,
    }, this.guardScroll("quiz", "#quiz-feedback"));
  },
  retryQuestion(e: WechatMiniprogram.TouchEvent) {
    if (!this.quizEvent(e) || !this.data.picked || this.data.correct) return;
    wx.pageScrollTo({ selector: "#quiz-options", duration: 0 });
  },
  nextQuestion(e: WechatMiniprogram.TouchEvent) {
    if (!this.quizEvent(e) || !this.data.attempted) return;
    this.setData({ qi: this.data.qi + 1 });
    this.question();
  },
  openStory(e: WechatMiniprogram.TouchEvent) {
    const story = this.data.stories.find(
      (s) => s.id === e.currentTarget.dataset.id,
    );
    if (!story) return;
    const state = this.trustedState(); if (!state) return;
    this.clearContrast();
    const saved = state.stories[story.id];
    const restored = restoreStory(story, catalog.version, saved);
    if (saved && !restored)
      wx.showToast({ title: "旧草稿进度无法恢复，这局重新开始", icon: "none" });
    const run = restored ?? startStory(story, catalog.version);
    this.setData({
      story,
      storyUnsaved: false,
      run,
      storySession: ++storySessionSerial,
      view: "story",
      pending: "",
    });
    this.scene();
  },
  scene() {
    const { story, run } = this.data;
    if (!story || !run) return;
    if (run.turn >= 4) {
      this.setData({ view: "story-end", ending: storyEnding(run) });
      return;
    }
    const r = resolveStoryRound(story, run);
    this.setData({
      scene:
        r.scene +
        (run.turn > 0
          ? " " + (run.space >= 3 ? r.openScene : r.tightScene)
          : ""),
      storyTurn: run.turn,
      cards: availableCards(story, run),
      pending: "",
    });
  },
  storyEvent(e: WechatMiniprogram.TouchEvent, feedback: boolean) {
    const { run, view, storySession, storyTurn, pending } = this.data;
    return this.storyVisible && !!this.trustedState() && view === "story" && !!run &&
      Number(e.currentTarget.dataset.session) === storySession &&
      Number(e.currentTarget.dataset.turn) === storyTurn &&
      Boolean(pending) === feedback && run.turn === storyTurn + (feedback ? 1 : 0);
  },
  card(e: WechatMiniprogram.TouchEvent) {
    if (!this.storyEvent(e, false) || !this.data.story || !this.data.run) return;
    try {
      const run = playCard(
        this.data.story,
        this.data.run,
        e.currentTarget.dataset.id,
      );
      const saved = patchState(latest => ({ stories: { ...latest.stories, [run.storyId]: run } }));
      this.setData({
        run, storyUnsaved: !saved,
        pending: run.log[run.log.length - 1]?.feedback ?? "",
      });
    } catch {
      wx.showToast({ title: "请选当前可用的回应", icon: "none" });
    }
  },
  nextScene(e: WechatMiniprogram.TouchEvent) {
    if (!this.storyEvent(e, true)) return;
    this.scene();
  },
  restart() {
    if (!this.storyVisible || this.data.view !== "story-end" || !this.data.story) return;
    if (!this.trustedState()) return;
    const run = startStory(this.data.story, catalog.version);
    const saved = patchState(latest => ({ stories: { ...latest.stories, [run.storyId]: run } }));
    this.setData({ run, storyUnsaved: !saved, view: "story", storySession: ++storySessionSerial });
    this.scene();
  },
  guardScroll(view: string, selector?: string) {
    const token = ++this.scrollEpoch;
    return () => {
      if (!this.storyVisible || this.scrollEpoch !== token || this.data.view !== view) return;
      wx.pageScrollTo(selector ? { selector, duration: 0 } : { scrollTop: 0, duration: 0 });
    };
  },
  clearContrast() {
    this.scrollEpoch++;
    this.contrastRun = null;
    const token = ++this.contrastEpoch;
    this.setData({ contrastToken: token, contrastEntryToken: token, contrastIndex: 0,
      contrastTitle: "", contrastAgeLabel: "", contrastPhase: "", contrastQuestion: null,
      contrastOptions: [], contrastFeedback: null, contrastSummary: [], contrastSummaryText: "" });
  },
  contrastEvent(e: WechatMiniprogram.TouchEvent, phase?: ContrastRun["phase"]) {
    const run = this.contrastRun, { token, index } = e.currentTarget.dataset;
    return this.contrastVisible && !!this.trustedState() && !!run && Number.isInteger(token) && token === this.contrastEpoch && token === this.data.contrastToken &&
      Number.isInteger(index) && index === run.index && index === this.data.contrastIndex &&
      this.data.view === (run.phase === "summary" ? "contrast-end" : "contrast") &&
      (!phase || run.phase === phase);
  },
  contrastRender(scroll: "top" | "options" | "feedback" = "top") {
    const run = this.contrastRun;
    if (!run) return;
    const unit = run.units[run.index], record = run.records[run.index];
    const picked = unit.options.find(o => o.id === record.currentPick);
    const answer = unit.options.find(o => o.id === unit.answer)!;
    this.scrollEpoch++;
    const token = ++this.contrastEpoch, view = run.phase === "summary" ? "contrast-end" : "contrast";
    const summary = run.phase === "summary";
    this.setData({ view, contrastToken: token, contrastIndex: run.index, contrastTitle: run.pilot.title,
      contrastAgeLabel: (catalog.ages.find(a => a.id === unit.age)?.label ?? "") + "情境",
      contrastPhase: run.phase,
      contrastQuestion: summary ? null : { id: unit.id, question: unit.question },
      contrastOptions: summary ? [] : run.options.map(o => ({ id: o.id, text: o.text })),
      contrastFeedback: run.phase === "feedback" && picked ? {
        correct: picked.id === unit.answer, picked: picked.id, pickedText: picked.text, feedback: picked.feedback,
        answerText: answer.text, answerReason: answer.feedback, boundary: unit.boundary,
      } : null,
      contrastSummary: summary ? run.units.map((u, i) => {
        const r = run.records[i];
        return { unitId: u.id, condition: run.pilot.items[i].condition, action: run.pilot.items[i].action,
          boundary: u.boundary, firstText: u.options.find(o => o.id === r.firstPick)?.text ?? "",
          currentText: r.currentPick !== r.firstPick ? u.options.find(o => o.id === r.currentPick)?.text ?? "" : "",
          answerText: u.options.find(o => o.id === u.answer)?.text ?? "" };
      }) : [], contrastSummaryText: summary ? run.pilot.summary : "",
    }, () => {
      if (!this.contrastVisible || !this.contrastRun || this.data.contrastToken !== token || this.data.view !== view) return;
      wx.pageScrollTo(scroll === "top" ? { scrollTop: 0, duration: 0 } : { selector: "#contrast-" + scroll, duration: 0 });
    });
  },
  contrastStart(e: WechatMiniprogram.TouchEvent) {
    const { token, unit, group } = e.currentTarget.dataset;
    if (!this.contrastVisible || this.data.view !== "tools" || !Number.isInteger(token) || token !== this.contrastEpoch || token !== this.data.contrastEntryToken) return;
    const entry = this.data.toolUnits.find(u => u.id === unit && u.contrastId === group);
    if (!entry || (!this.data.problemId && this.data.expanded !== unit)) return;
    const resolved = resolveContrast(group);
    if (!resolved || !resolved.units.some(u => u.id === unit)) {
      wx.showToast({ title: "这组练习暂不可用，仍可练原来的单题", icon: "none" }); return;
    }
    const state = this.trustedState(); if (!state) return;
    this.clearContrast();
    this.contrastRun = { ...resolved, launchAgePreference: state.age, index: 0, phase: "choosing",
      records: [{}, {}], options: shuffled(resolved.units[0].options, Date.now()) };
    this.contrastRender();
  },
  contrastToggleLarge(e: WechatMiniprogram.TouchEvent) {
    if (!this.contrastEvent(e)) return;
    this.toggleLarge();
  },
  contrastChoose(e: WechatMiniprogram.TouchEvent) {
    if (!this.contrastEvent(e, "choosing")) return;
    const run = this.contrastRun!, unit = run.units[run.index], id = e.currentTarget.dataset.id;
    if (!unit.options.some(o => o.id === id)) return;
    const record = run.records[run.index];
    if (record.firstPick === undefined) { record.firstPick = id; record.firstCorrect = id === unit.answer; }
    record.currentPick = id; run.phase = "feedback"; this.contrastRender("feedback");
  },
  contrastRetry(e: WechatMiniprogram.TouchEvent) {
    if (!this.contrastEvent(e, "feedback")) return;
    this.contrastRun!.phase = "choosing"; this.contrastRender("options");
  },
  contrastNext(e: WechatMiniprogram.TouchEvent) {
    if (!this.contrastEvent(e, "feedback")) return;
    const run = this.contrastRun!;
    if (run.index === 0) {
      run.index = 1; run.phase = "choosing"; run.options = shuffled(run.units[1].options, Date.now() + 1);
    } else {
      if (!run.records.every(r => r.firstPick !== undefined)) return;
      run.phase = "summary";
    }
    this.contrastRender();
  },
  contrastRestart(e: WechatMiniprogram.TouchEvent) {
    if (!this.contrastEvent(e, "summary")) return;
    const { pilot, units, launchAgePreference } = this.contrastRun!;
    this.clearContrast();
    this.contrastRun = { pilot, units, launchAgePreference, index: 0, phase: "choosing", records: [{}, {}], options: shuffled(units[0].options, Date.now()) };
    this.contrastRender();
  },
  contrastBack(e: WechatMiniprogram.TouchEvent) {
    if (!this.contrastEvent(e)) return;
    this.clearContrast(); this.setData({ view: "tools" }); this.filterTools();
  },
  contrastEvidence(e: WechatMiniprogram.TouchEvent) {
    if (!this.contrastEvent(e)) return;
    const run = this.contrastRun!, id = e.currentTarget.dataset.unit;
    const allowed = run.phase === "summary" ? run.units : run.phase === "feedback" ? [run.units[run.index]] : [];
    if (!allowed.some(u => u.id === id)) return;
    const token = this.data.contrastToken;
    const fail = () => {
      if (this.contrastRun === run && this.contrastVisible && this.data.contrastToken === token)
        wx.showToast({ title: "依据暂未打开，请重试", icon: "none" });
    };
    try { wx.navigateTo({ url: "/pages/family-evidence/family-evidence?unit=" + encodeURIComponent(id), fail }); }
    catch { fail(); }
  },
  team() {
    this.clearContrast();
    wx.navigateTo({ url: "/pages/family-team/family-team" });
  },
});
