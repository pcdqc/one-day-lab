import { problemPaths } from "./problem-paths.ts";
import { readAvatar } from "../../lib/avatar.ts";
import {
  catalog,
  readState,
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
  type StoryRun,
  type Story,
  type Card,
} from "../../../../packages/family/src/index.ts";
// Page-local event generation, never persisted or used as a person identifier.
let storySessionSerial = 0;
Page({
  storyVisible: false,
  data: {
    reviewed,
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
    toolUnits: [] as (Unit & { saved: boolean; ageLabel: string })[],
    missed: [] as string[],
    quiz: [] as Unit[],
    quizOrigin: "home",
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
  onLoad(q: Record<string, string | undefined> = {}) {
    if (q.favorites === "1") this.setData({ view: "tools", onlyFavorites: true, allFavoriteAges: true });
  },
  onShow() {
    if (!needAdult()) { this.storyVisible = false; return; }
    this.storyVisible = true;
    this.setData({ storySession: ++storySessionSerial });
    const s = readState();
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
  onHide() { this.storyVisible = false; },
  onUnload() { this.storyVisible = false; },
  toggleLarge() {
    if (patchState({ large: !readState().large })) this.onShow();
  },
  avatarError() { this.setData({ avatar: "" }); },
  home() {
    this.setData({ view: "home", expanded: "", pending: "", storySession: ++storySessionSerial }, () => wx.pageScrollTo({ scrollTop: 0, duration: 0 }));
  },
  back() {
    if ((this.data.view === "quiz" || this.data.view === "quiz-end") && this.data.quizOrigin === "tools") {
      this.setData({ view: "tools" }, () => wx.pageScrollTo({ scrollTop: 0, duration: 0 }));
      this.filterTools();
    } else this.home();
  },
  exit() {
    this.storyVisible = false;
    goHome();
  },
  changeAge(e: WechatMiniprogram.PickerChange) {
    const age = catalog.ages[Number(e.detail.value)];
    if (age) {
      patchState({ age: age.id });
      this.setData({ topic: "全部主题", onlyFavorites: false, allFavoriteAges: false, problemId: "", problemTitle: "", searchQuery: "", toolLimit: 12 });
      this.home();
      this.onShow();
    }
  },
  tools() {
    this.setData({ view: "tools" });
    this.filterTools();
  },
  openProblem(e: WechatMiniprogram.TouchEvent) {
    if (this.data.view !== "home") return;
    const problem = problemPaths.find(p => p.id === e.currentTarget.dataset.id && p.age === this.data.age);
    if (!problem || !this.data.problems.some(p => p.id === problem.id)) return;
    this.setData({ view: "tools", problemId: problem.id, topic: "全部主题",
      searchQuery: "", onlyFavorites: false, allFavoriteAges: false, expanded: "" },
      () => wx.pageScrollTo({ scrollTop: 0, duration: 0 }));
    this.filterTools(true);
  },
  allTools() {
    this.setData({ problemId: "", problemTitle: "", topic: "全部主题", searchQuery: "",
      onlyFavorites: false, allFavoriteAges: false, expanded: "", view: "tools" },
      () => wx.pageScrollTo({ scrollTop: 0, duration: 0 }));
    this.filterTools(true);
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
      terms.every(term => [u.title, u.question, u.topic, u.claim, u.action].join(" ").toLowerCase().includes(term)),
    );
    const toolLimit = reset ? 12 : this.data.toolLimit;
    this.setData({
      problemId: problem?.id ?? "",
      problemTitle: problem?.title ?? "",
      topics,
      topic,
      toolCount: matches.length,
      toolLimit,
      expanded: matches.slice(0, toolLimit).some(u => u.id === this.data.expanded) ? this.data.expanded : "",
      topicIndex: Math.max(0, topics.indexOf(topic)),
      toolUnits: matches.slice(0, toolLimit)
        .map((u) => ({ ...u, saved: favorites.includes(u.id), ageLabel: catalog.ages.find(a => a.id === u.age)?.label ?? "" })),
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
    const id = e.currentTarget.dataset.id;
    const u = this.data.toolUnits.find((u) => u.id === id);
    if (u)
      this.setData({
        expanded: this.data.expanded === id ? "" : id,
      });
  },
  favorite(e: WechatMiniprogram.TouchEvent) {
    const id = e.currentTarget.dataset.id;
    if (!catalog.units.some((u) => u.id === id)) return;
    const f = readState().favorites;
    patchState({
      favorites: f.includes(id) ? f.filter((x) => x !== id) : [...f, id],
    });
    this.onShow();
  },
  evidence(e: WechatMiniprogram.TouchEvent) {
    const { unit, story } = e.currentTarget.dataset;
    if (unit && catalog.units.some(u => u.id === unit))
      wx.navigateTo({ url: "/pages/family-evidence/family-evidence?unit=" + encodeURIComponent(unit) });
    else if (story && catalog.stories.some(s => s.id === story))
      wx.navigateTo({ url: "/pages/family-evidence/family-evidence?story=" + encodeURIComponent(story) });
  },
  quiz() {
    const quiz = shuffled(this.data.units, Date.now()).slice(0, 4);
    this.setData({ view: "quiz", quizOrigin: "home", quiz, qi: 0, firstRight: 0, missed: [] });
    this.question();
  },
  practiceUnit(e: WechatMiniprogram.TouchEvent) {
    const unit = this.data.toolUnits.find(u => u.id === e.currentTarget.dataset.id);
    if (!unit) return;
    this.setData({ view: "quiz", quizOrigin: "tools", quiz: [unit], qi: 0, firstRight: 0, missed: [] });
    this.question();
  },
  question() {
    const q = this.data.quiz[this.data.qi];
    if (!q) {
      this.setData({ view: "quiz-end" }, () => wx.pageScrollTo({ scrollTop: 0, duration: 0 }));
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
    }, () => wx.pageScrollTo({ scrollTop: 0, duration: 0 }));
  },
  answer(e: WechatMiniprogram.TouchEvent) {
    if (this.data.view !== "quiz" || this.data.correct || !this.data.question) return;
    const id = e.currentTarget.dataset.id;
    const o = this.data.question.options.find((o) => o.id === id);
    if (!o) return;
    const correct = id === this.data.question.answer;
    this.setData({
      missed:
        !correct && !this.data.missed.includes(this.data.question.id)
          ? [...this.data.missed, this.data.question.id]
          : this.data.missed,
      picked: id,
      pickedText: o.text,
      feedback: o.feedback,
      correct,
      firstRight:
        this.data.firstRight + (!this.data.attempted && correct ? 1 : 0),
      attempted: true,
    }, () => wx.pageScrollTo({ selector: "#quiz-feedback", duration: 0 }));
  },
  retryQuestion() {
    if (this.data.view !== "quiz" || !this.data.picked || this.data.correct) return;
    wx.pageScrollTo({ selector: "#quiz-options", duration: 0 });
  },
  nextQuestion() {
    if (this.data.view !== "quiz" || !this.data.attempted) return;
    this.setData({ qi: this.data.qi + 1 });
    this.question();
  },
  openStory(e: WechatMiniprogram.TouchEvent) {
    const story = this.data.stories.find(
      (s) => s.id === e.currentTarget.dataset.id,
    );
    if (!story) return;
    const saved = readState().stories[story.id];
    const restored = restoreStory(story, catalog.version, saved);
    if (saved && !restored)
      wx.showToast({ title: "旧草稿进度无法恢复，这局重新开始", icon: "none" });
    const run = restored ?? startStory(story, catalog.version);
    this.setData({
      story,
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
    return this.storyVisible && view === "story" && !!run &&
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
      const s = readState();
      patchState({ stories: { ...s.stories, [run.storyId]: run } });
      this.setData({
        run,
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
    const run = startStory(this.data.story, catalog.version);
    patchState({ stories: { ...readState().stories, [run.storyId]: run } });
    this.setData({ run, view: "story", storySession: ++storySessionSerial });
    this.scene();
  },
  team() {
    wx.navigateTo({ url: "/pages/family-team/family-team" });
  },
});
