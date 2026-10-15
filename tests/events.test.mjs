import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createEventServer, validateEvent } from "../server/events.mjs";

test("anonymous event service stores only allowlisted fields", async () => {
  const dataDir = mkdtempSync(join(tmpdir(), "one-day-events-"));
  const server = createEventServer({ dataDir, now: () => Date.UTC(2026, 9, 13) });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}`;
  try {
    const accepted = await fetch(`${url}/events`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ event: "scenario_start", scenarioId: "global-explorer", contentVersion: 1 })
    });
    assert.equal(accepted.status, 204);
    const rejected = await fetch(`${url}/events`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ event: "scenario_start", scenarioId: "global-explorer", contentVersion: 1, email: "private@example.com" })
    });
    assert.equal(rejected.status, 400);
    const text = readFileSync(join(dataDir, "events-2026-10-13.ndjson"), "utf8");
    assert.equal(text.trim().split("\n").length, 1);
    assert.ok(!text.includes("private@example.com"));
    assert.ok(!text.includes("127.0.0.1"));
    assert.equal((await fetch(`${url}/health`)).status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test("event schema rejects unknown or identifying fields", () => {
  assert.equal(validateEvent({ event: "run_complete", scenarioId: "abc", contentVersion: 1 }), true);
  assert.equal(validateEvent({ event: "run_complete", scenarioId: "abc", contentVersion: 1, openid: "x" }), false);
  assert.equal(validateEvent({ event: "checkpoint_complete", scenarioId: "abc", contentVersion: 1 }), false);
});
