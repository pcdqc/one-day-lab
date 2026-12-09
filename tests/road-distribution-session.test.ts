import { test } from "node:test";
import assert from "node:assert/strict";
import { roadSession } from "../distribution/road/session.ts";

test("真实预算跨单款入口、写入故障和冷启动，原家庭字段保留", () => {
  let t = 200,
    fail = false;
  let record: Record<string, unknown> = {
    limit: 5,
    favorites: ["original"],
    opaque: { x: 1 },
    budget: { used: 299800, active: null, restUntil: 0 },
  };
  const store = {
    read: () => structuredClone(record),
    write: (next: Record<string, unknown>) => {
      if (fail) throw Error();
      record = structuredClone(next);
    },
  };
  const session = roadSession(store, () => t);
  assert.equal(session.readFamilySnapshot(true).ok, true);
  t += 200;
  fail = true;
  assert.equal(session.readFamilySnapshot(false).ok, false);
  fail = false;
  const retry = session.readFamilySnapshot(true);
  assert.ok(retry.ok);
  assert.equal(retry.budget.restUntil, t + 600000);
  const cold = roadSession(store, () => t);
  const during = cold.readFamilySnapshot(true);
  assert.ok(during.ok);
  assert.equal(during.budget.active, null);
  t += 600001;
  const resumed = cold.readFamilySnapshot(true);
  assert.ok(resumed.ok);
  assert.equal(resumed.budget.active, t);
  assert.deepEqual(record.favorites, ["original"]);
  assert.deepEqual(record.opaque, { x: 1 });
});
test("读取故障暂停结算，损坏的有效字段不能建立新预算", () => {
  let t = 0,
    deny = false;
  let value: unknown = null;
  const session = roadSession(
    {
      read() {
        if (deny) throw Error();
        return value;
      },
      write(v) {
        value = structuredClone(v);
      },
    },
    () => t,
  );
  assert.ok(session.readFamilySnapshot(true).ok);
  t += 150;
  deny = true;
  assert.equal(session.readStateChecked().ok, false);
  t += 10000;
  deny = false;
  const resumed = session.readFamilySnapshot(true);
  assert.ok(resumed.ok);
  assert.equal(resumed.budget.used, 150);
  value = { budget: { used: "wrong" } };
  assert.equal(session.readFamilySnapshot(true).ok, false);
  value = null;
  assert.equal(session.readFamilySnapshot(true).ok, false);
});

test("网页被销毁后依据上次持久活动期限恢复，过期休息不重新计时", () => {
  let t = 1000;
  const seed = {
    limit: 5,
    budget: { used: 299500, active: 1000, restUntil: 0 },
  };
  let value: Record<string, unknown> = structuredClone(seed);
  const store = {
    read: () => structuredClone(value),
    write: (v: Record<string, unknown>) => {
      value = structuredClone(v);
    },
  };
  t += 500;
  const next = roadSession(store, () => t, {
    recoverInterrupted: true,
  }).readFamilySnapshot(false);
  assert.ok(next.ok);
  assert.equal(next.budget.restUntil, 601500);
  value = structuredClone(seed);
  t = 601501;
  const late = roadSession(store, () => t, {
    recoverInterrupted: true,
  }).readFamilySnapshot(false);
  assert.ok(late.ok);
  assert.deepEqual(late.budget, { used: 0, active: null, restUntil: 0 });
});
