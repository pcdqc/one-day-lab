import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  startStory,
  resolveStoryRound,
  playCard,
  availableCards,
  restoreStory,
  storyEnding,
  makeTasks,
  parseInvite,
  tickBudget,
  GAMES,
  type Story,
  type StoryRun,
} from "../packages/family/src/index.ts";
const catalog = JSON.parse(
  readFileSync(
    new URL("../miniprogram/src/lib/family-publication.json", import.meta.url),
    "utf8",
  ),
).catalog;
test("family stories have reachable tradeoffs, four-step termination and replay-safe saves", () => {
  for (const story of catalog.stories as Story[]) {
    const ends: StoryRun[] = [];
    function explore(run: StoryRun) {
      if (run.turn === 4) {
        ends.push(run);
        assert.equal(run.log.length, 4);
        assert.throws(() => playCard(story, run, "help"));
        return;
      }
      const choices = availableCards(story, run);
      assert.ok(choices.length >= 2);
      for (const c of choices) {
        const next = playCard(story, run, c.id);
        assert.notEqual(next, run);
        assert.equal(next.turn, run.turn + 1);
        explore(next);
      }
    }
    const initial = startStory(story, catalog.version);
    explore(initial);
    assert.equal(ends.length, 24);
    assert.ok(new Set(ends.map((e) => storyEnding(e).title)).size >= 2);
    const fastest = ends.reduce((a, b) => (a.time > b.time ? a : b));
    const mostSpace = ends.reduce((a, b) => (a.space > b.space ? a : b));
    assert.ok(fastest.time > mostSpace.time);
    assert.ok(fastest.space < mostSpace.space);
    const saved = { ...ends[0], space: 999, progress: 999 };
    assert.deepEqual(restoreStory(story, catalog.version, saved), ends[0]);
    assert.equal(restoreStory(story, catalog.version + 1, saved), null);
    let finalListen = initial;
    for (const id of ["help", "guide", "help"]) finalListen = playCard(story, finalListen, id);
    assert.equal(playCard(story, finalListen, "listen").progress, finalListen.progress + 1);
    assert.equal(
      playCard(story, { ...finalListen, time: 2 }, "listen").progress,
      finalListen.progress,
    );
    const lowSpace = { ...initial, space: 0 };
    assert.equal(playCard(story, lowSpace, "help").progress, 1);
    assert.equal(playCard(story, initial, "help").progress, 2);
  }
});
test("child puzzles have deterministic solvable tasks, varied patterns and strict invitations", () => {
  for (const g of GAMES)
    for (const level of [1, 2, 3])
      for (const seed of [1, 17, 999]) {
        const tasks = makeTasks(g, level, seed);
        assert.deepEqual(tasks, makeTasks(g, level, seed));
        assert.equal(tasks.length, 5);
        for (const t of tasks) {
          if (g === "kitchen") {
            assert.ok(t.target >= 1 && t.target <= 10);
            assert.equal(t.visual.length, t.target);
          } else {
            assert.equal(t.options.filter((o) => o === t.answer).length, 1);
            assert.equal(new Set(t.options).size, 3);
            if (g === "garden") assert.equal(t.reference, t.answer);
          }
        }
      }
  assert.ok(new Set(makeTasks("train", 1, 17).map((t) => t.answer)).size > 1);
  assert.deepEqual(parseInvite("1.kitchen.2.17", 1), {
    game: "kitchen",
    level: 2,
    seed: 17,
  });
  for (const raw of [
    "2.kitchen.2.17",
    "1.unknown.1.1",
    "1.kitchen.0.1",
    "1.kitchen.1.-1",
    "1.kitchen.1.0",
    "1.kitchen.1.1&name=x",
    "1.garden.1.1000000000",
  ])
    assert.equal(parseInvite(raw, 1), null);
});
test("child rest budget survives page changes, pauses in background and ends after rest", () => {
  let b = { used: 0, active: 1000, restUntil: 0 };
  b = tickBudget(b, 6000, 10_000) as typeof b;
  assert.equal(b.used, 5000);
  const paused = { ...b, active: null };
  assert.equal(tickBudget(paused, 100000, 10_000).used, 5000);
  const resumed = { ...paused, active: 100000 };
  const blocked = tickBudget(resumed, 106000, 10_000);
  assert.equal(blocked.used, 10_000);
  assert.equal(blocked.active, null);
  assert.equal(blocked.restUntil, 706000);
  assert.equal(tickBudget(blocked, 107000, 10_000).restUntil, 706000);
  assert.deepEqual(tickBudget(blocked, 706000, 10_000), {
    used: 0,
    active: null,
    restUntil: 0,
  });
});

test("story resume uses stable card IDs when edited labels collide and rejects ambiguous legacy saves", () => {
  const story = structuredClone(
    catalog.stories.find((s: Story) => s.id === "shoes"),
  ) as Story;
  const listen = resolveStoryRound(story, startStory(story, catalog.version)).options.find((c) => c.id === "listen")!;
  const help = resolveStoryRound(story, startStory(story, catalog.version)).options.find((c) => c.id === "help")!;
  help.label = listen.label;
  const chosen = playCard(story, startStory(story, catalog.version), "help");
  assert.equal(chosen.log[0].cardId, "help");
  assert.deepEqual(restoreStory(story, catalog.version, chosen), chosen);
  const legacy = structuredClone(chosen) as any;
  delete legacy.log[0].cardId;
  assert.equal(restoreStory(story, catalog.version, legacy), null);
});
