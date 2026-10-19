import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { transformSync } from "esbuild";
import { createKitchen } from "../packages/family/kitchen.ts";
import {
  startStory,
  resolveStoryRound,
  playCard,
  availableCards,
  restoreStory,
  storyEnding,
  makeTasks,
  parseInvite,
  formatInvite,
  tickBudget,
  GAMES,
  type Game,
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

test("新厨房显式k2而旧三游戏45组完整对象及三参默认保持", () => {
  const fixture = JSON.parse(readFileSync(new URL("./fixtures/family-legacy-puzzles-v58.json", import.meta.url), "utf8"));
  assert.equal(fixture.baseCommit, "795168790a2cc70b3221ae34763333577e862961");
  assert.equal(fixture.rows.length, 45);
  for (const row of fixture.rows as { game: Game; level: number; seed: number; sha256: string }[]) {
    const old = makeTasks(row.game, row.level, row.seed);
    assert.equal(createHash("sha256").update(JSON.stringify(old)).digest("hex"), row.sha256);
    assert.deepEqual(makeTasks(row.game, row.level, row.seed, 1), old);
    if (row.game !== "kitchen") assert.deepEqual(makeTasks(row.game, row.level, row.seed, 2), old);
    else {
      const tasks = makeTasks("kitchen", row.level, row.seed, 2);
      assert.equal(tasks.length, 5);
      for (const [index, task] of tasks.entries()) {
        assert.equal(task.id, `k${index}`); assert.equal(task.game, "kitchen");
        assert.equal(task.target, 0); assert.equal(task.answer, ""); assert.deepEqual(task.visual, []);
        assert.ok(createKitchen(task.kitchen)); assert.equal(task.kitchen?.level, row.level);
      }
    }
  }
  assert.deepEqual(makeTasks("kitchen", 1, 17, 3 as never), []);
});

test("新旧邀请严格往返，真实旧解析源码拒绝k2，非厨房不带新后缀", () => {
  const fixture = JSON.parse(readFileSync(new URL("./fixtures/family-legacy-invite-v58.json", import.meta.url), "utf8"));
  assert.equal(fixture.baseCommit, "795168790a2cc70b3221ae34763333577e862961");
  assert.equal(Buffer.byteLength(fixture.source), 409);
  const legacy = { exports: {} as { parseInvite: (value: unknown, version: number) => unknown } };
  runInNewContext(transformSync(fixture.source, { loader: "ts", format: "cjs", target: "es2020" }).code, { module: legacy });
  for (const version of [1, 58, 999]) for (const level of [1, 2, 3]) for (const seed of [1, 17, 999999999]) {
    for (const game of GAMES) {
      const invite = { game, level, seed }, code = `${version}.${game}.${level}.${seed}`;
      assert.equal(formatInvite(invite, version), code); assert.deepEqual(parseInvite(code, version), invite);
      assert.equal(JSON.stringify(legacy.exports.parseInvite(code, version)), JSON.stringify(invite));
    }
    const invite = { game: "kitchen" as const, level, seed, kitchenRules: 2 as const }, code = `${version}.kitchen.${level}.${seed}.k2`;
    assert.equal(formatInvite(invite, version), code); assert.deepEqual(parseInvite(code, version), invite);
    assert.equal(legacy.exports.parseInvite(code, version), null);
  }
  for (const raw of ["58.train.1.17.k2", "58.garden.1.17.k2", "58.kitchen.1.17.k1", "58.kitchen.1.17.k3", "58.kitchen.1.17.k2.k2", "58.kitchen.1.17.K2", "57.kitchen.1.17.k2", "58.kitchen.1.0.k2", "58.kitchen.1.1000000000.k2", "58.kitchen.1.17.k2&x=y"]) assert.equal(parseInvite(raw, 58), null, raw);
  for (const invite of [null, [], {}, { game: "train", level: 1, seed: 17, kitchenRules: 2 }, { game: "kitchen", level: 1, seed: 17, kitchenRules: 1 }, { game: "kitchen", level: 1, seed: 17, kitchenRules: null }, { game: "kitchen", level: "1", seed: 17 }, { game: "kitchen", level: 1, seed: "17" }, { game: "kitchen", level: 1, seed: NaN }, { game: "kitchen", level: 1, seed: 1.5 }, { game: "__proto__", level: 1, seed: 17 }]) assert.equal(formatInvite(invite as never, 58), null);
  for (const version of [0, -1, NaN, Infinity, 1.5]) assert.equal(formatInvite({ game: "kitchen", level: 1, seed: 17 }, version), null);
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
test("火车固定五题覆盖各相位，独立有限组族中只有一个可填形状", () => {
  const shapes = ["●", "▲", "■"], families: string[][] = [];
  for (const a of shapes) for (const b of shapes) if (a !== b) {
    families.push([a, b], [a, a, b], [a, b, a], [b, a, a]);
    for (const c of shapes) if (c !== a && c !== b) families.push([a, b, c]);
  }
  assert.equal(families.length, 30);
  for (const level of [1, 2, 3]) for (const seed of [...Array.from({ length: 64 }, (_, i) => i + 1), 99999999, 999999999]) {
    const tasks = makeTasks("train", level, seed), p = level === 1 ? 2 : 3;
    assert.deepEqual(tasks, makeTasks("train", level, seed));
    assert.deepEqual(tasks.map(t => t.gapIndex), level === 1 ? [4, 3, 2, 3, 4] : [6, 4, 5, 3, 5]);
    const phases = new Set<number>();
    for (const task of tasks) {
      const gap = task.gapIndex;
      assert.ok(typeof gap === "number" && Number.isInteger(gap));
      assert.ok(gap >= p && gap <= 2 * p);
      assert.equal(task.visual.length, 2 * p + 1);
      assert.equal(task.visual.filter(value => value === "").length, 1);
      assert.equal(task.visual[gap], "");
      assert.ok(task.visual.slice(0, p).every(value => shapes.includes(value)));
      assert.equal(task.options.filter(value => value === task.answer).length, 1);
      assert.equal(new Set(task.options).size, 3);
      // Enumerate completions against independent repeating families, not the generator's gap formula.
      const completions = shapes.filter(candidate => families.some(family => task.visual.every((value, slot) =>
        (slot === gap ? candidate : value) === family[slot % family.length])));
      assert.deepEqual(completions, [task.answer]);
      phases.add(gap % p);
    }
    assert.equal(phases.size, p);
    assert.equal(tasks.filter(t => t.answer !== t.visual[0]).length, level === 3 ? 3 : 2);
  }
  const expected = [
    ["●▲●▲?", "■●■?■", "▲■?■▲", "●▲●?●", "■●■●?"],
    ["●●▲●●▲?", "■■●■?●■", "▲▲■▲▲?▲", "●●▲?●▲●", "■■●■■?■"],
    ["●▲■●▲■?", "■●▲■?▲■", "▲■●▲■?▲", "●▲■?▲■●", "■●▲■●?■"],
  ];
  for (const level of [1, 2, 3]) assert.deepEqual(makeTasks("train", level, 17).map(t => t.visual.map(value => value || "?").join("")), expected[level - 1]);
});

test("v37基线夹具锁定其他游戏完整对象及火车形状和选项随机顺序", () => {
  const fixture = JSON.parse(readFileSync(new URL("./fixtures/family-train-v37.json", import.meta.url), "utf8")) as {
    baseline: string; cases: { game: Game; level: number; seed: number; sha256: string }[];
  };
  assert.equal(fixture.baseline, "fa12f9ca33a5ea015556843b59a84f7187c23e8e");
  for (const sample of fixture.cases) {
    const tasks = makeTasks(sample.game, sample.level, sample.seed);
    const compared = sample.game === "train" ? tasks.map(t => ({ group: t.visual.slice(0, sample.level === 1 ? 2 : 3), options: t.options })) : tasks;
    assert.equal(createHash("sha256").update(JSON.stringify(compared)).digest("hex"), sample.sha256, `${sample.game}/${sample.level}/${sample.seed}`);
    if (sample.game !== "train") assert.ok(tasks.every(t => !Object.prototype.hasOwnProperty.call(t, "gapIndex")));
  }
});

test("生成器新版本同题严格隔离旧版，现有四段邀请协议不变", () => {
  const oldVersion = 37, nextVersion = 38;
  for (const level of [1, 2, 3]) for (const seed of [1, 999999999]) {
    const code = `${nextVersion}.train.${level}.${seed}`;
    assert.deepEqual(parseInvite(code, nextVersion), { game: "train", level, seed });
    assert.equal(parseInvite(code, oldVersion), null);
    assert.equal(parseInvite(`${oldVersion}.train.${level}.${seed}`, nextVersion), null);
  }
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
