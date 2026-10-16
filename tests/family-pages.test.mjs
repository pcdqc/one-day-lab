import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { build } from "esbuild";
import { join } from "node:path";
const root = new URL("..", import.meta.url).pathname;
test("family pages complete caregiver, child and cooperative paths offline without leaking profile in shares", async () => {
  const storage = new Map(),
    navigation = [];
  let current;
  const wx = {
    getStorageSync: (k) => storage.get(k),
    setStorageSync: (k, v) => storage.set(k, structuredClone(v)),
    removeStorageSync: (k) => storage.delete(k),
    navigateTo: ({ url }) => navigation.push(url),
    reLaunch: ({ url }) => navigation.push(url),
    showToast: () => {},
    showModal: ({ success }) => success?.({ confirm: true }),
    setClipboardData: () => {},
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
          setData(v) {
            Object.assign(this.data, v);
          },
        };
      },
      setInterval: () => 1,
      clearInterval: () => {},
      Date,
    });
    return current;
  }
  const home = await page("home");
  home.onLoad();
  home.kids();
  assert.equal(home.data.mode, "gate");
  home.unlock();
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
      if (game === "garden")
        assert.equal(
          kids.data.demoText,
          t.symbol + " → " + t.reference + " → " + t.answer,
        );
      if (game === "train")
        assert.equal(kids.data.demoText, t.visual.join(" ") + " → " + t.answer);
      if (game === "kitchen")
        assert.equal(
          kids.data.demoText,
          Array(t.target).fill(t.symbol).join(" ") + " → 🐻",
        );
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
    assert.match(share.path, new RegExp(`1\\.${game}\\.1\\.17$`));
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
  invited.onLoad({ challenge: "1.train.2.17" });
  invited.onShow();
  assert.match(navigation.at(-1), /gate=1&challenge=1.train.2.17$/);
  const setup = await page("home");
  setup.onLoad({ gate: "1", challenge: "1.train.2.17" });
  setup.unlock();
  setup.save();
  assert.match(
    navigation.at(-1),
    /family-kids\/family-kids\?challenge=1.train.2.17$/,
  );
});
