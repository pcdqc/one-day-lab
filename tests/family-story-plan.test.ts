import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { startStory, resolveStoryRound, availableCards, playCard, restoreStory, storyEnding,
  type Story, type StoryRun } from "../packages/family/src/index.ts";
const library = JSON.parse(readFileSync(new URL("../content/family/library.json", import.meta.url), "utf8"));
const baseline = JSON.parse(readFileSync(new URL("./fixtures/family-story-v27.json", import.meta.url), "utf8"));
const truck: Story = library.stories.find((s: Story) => s.id === "truck");
const hash = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");

test("八局每个合法前缀重放可信；除已审窗边收尾句外七局保持基线，八局分值不变", () => {
  let prefixes = 0;
  for (const story of library.stories as Story[]) {
    const behavior: unknown[] = [], numbers: unknown[] = [];
    const previous = baseline.stories.find((s: { id: string }) => s.id === story.id);
    function visit(run: StoryRun) {
      prefixes++;
      const cards = availableCards(story, run);
      const round = run.turn < 4 ? structuredClone(resolveStoryRound(story, run)) : undefined;
      if (story.id === "window" && run.turn === 3) {
        assert.equal(round!.scene, "这次互动到了收尾的时候，他转过身。");
        // Normalize only this reviewed text delta to keep the original full
        // behavior baseline checking every other field and every legal path.
        round!.scene = "你还想陪他玩，他却转过身。";
      }
      behavior.push({ run: { ...run, version: 0 }, round, cards, ending: run.turn === 4 ? storyEnding(run) : null });
      numbers.push({ path: run.log.map(x => x.cardId), turn: run.turn, time: run.time,
        space: run.space, progress: run.progress, last: run.last });
      assert.deepEqual(restoreStory(story, library.contentVersion, run), run);
      const corrupt = { ...run, turn: 99, time: -10, space: 999, progress: 999,
        last: "help", playPlan: "not-a-plan", log: run.log.map(x => ({ ...x, label: "伪造", feedback: "伪造" })) };
      assert.deepEqual(restoreStory(story, library.contentVersion, corrupt), run);
      assert.equal(restoreStory(story, library.contentVersion + 1, run), null);
      if (run.turn < 4) assert.ok(cards.length >= 2);
      for (const c of cards) visit(playCard(story, run, c.id));
    }
    visit(startStory(story, library.contentVersion));
    assert.equal(numbers.length, previous.prefixCount);
    assert.equal(hash(numbers), previous.numbersHash, `${story.id} 分值/冷却轨迹不变`);
    if (story.id !== "truck") {
      const originalText = structuredClone(story);
      if (story.id === "window") {
        const finalRound = originalText.rounds[3];
        assert.ok("scene" in finalRound);
        finalRound.scene = "你还想陪他玩，他却转过身。";
      }
      assert.equal(hash(originalText), previous.contentHash, `${story.id} 除已审单句外内容不变`);
      assert.equal(hash(behavior), previous.behaviorHash, `${story.id} 全部前缀行为不变`);
    }
  }
  assert.equal(prefixes, 368);
});

test("小卡车保持与双向改约：动作、反馈、第四幕均读取实际约定", () => {
  for (const [path, initialPlan, finalPlan] of [
    [["guide", "listen", "help", "listen"], "shared", "shared"],
    [["guide", "help", "listen", "help"], "turns", "turns"],
    [["guide", "listen", "guide", "help"], "shared", "turns"],
    [["guide", "help", "guide", "help"], "turns", "shared"],
  ] as const) {
    let run = startStory(truck, library.contentVersion);
    assert.equal(run.playPlan, undefined);
    for (let i = 0; i < 4; i++) {
      const round = resolveStoryRound(truck, run);
      if (i === 2) {
        assert.equal(run.playPlan, initialPlan);
        assert.match(round.scene, initialPlan === "shared" ? /共同运料/ : /轮流使用/);
        if (path[i] === "guide") assert.match(round.options.find(c => c.id === "guide")!.label,
          finalPlan === "shared" ? /分工/ : /一人一趟/);
      }
      if (i === 3) {
        assert.equal(run.playPlan, finalPlan);
        assert.match(round.scene, finalPlan === "shared" ? /共同运料.*分工/ : /轮流使用.*接过/);
      }
      run = playCard(truck, run, path[i]);
      if (i === 1 || (i === 2 && path[i] === "guide")) assert.match(run.log.at(-1)!.feedback, /愿意/);
    }
  }
  // This is a real reachable low-time override, not a forged run.
  let run = startStory(truck, library.contentVersion);
  for (const id of ["guide", "listen", "guide"]) run = playCard(truck, run, id);
  assert.equal(run.time, 2);
  const progress = run.progress;
  run = playCard(truck, run, "listen");
  assert.equal(run.progress, progress);
  assert.equal(run.playPlan, "turns");
  assert.match(run.log.at(-1)!.feedback, /轮流使用.*交车/);
  assert.doesNotMatch(run.log.at(-1)!.feedback, /共同运料|调整计划/);
});

test("缺失/未知约定不回落默认幕，恢复只接受合法牌序列", () => {
  const initial = startStory(truck, library.contentVersion);
  assert.throws(() => resolveStoryRound(truck, { ...initial, turn: 2 }), /约定/);
  assert.throws(() => resolveStoryRound(truck, { ...initial, turn: 2, playPlan: "wrong" as any }), /约定/);
  assert.throws(() => resolveStoryRound(truck, { ...initial, storyId: "door" }), /回合/);
  for (const log of [null, [null], [{cardId:"missing"}], [{cardId:"help"},{cardId:"help"}], Array(5).fill({cardId:"guide"})])
    assert.equal(restoreStory(truck, library.contentVersion, { ...initial, log }), null);
  const malformed = structuredClone(truck);
  const r = malformed.rounds[2];
  if ("variants" in r) r.variants.push(r.variants[0]);
  assert.throws(() => resolveStoryRound(malformed, { ...initial, turn: 2, playPlan: "shared" }), /唯一/);
});
