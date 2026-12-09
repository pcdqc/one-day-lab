import { tickBudget, type Budget } from "../../packages/family/src/budget.ts";

type RecordData = Record<string, unknown>;
type Store = { read(): unknown; write(value: RecordData): void };
const empty = (): Budget => ({ used: 0, active: null, restUntil: 0 });
const time = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
function validBudget(value: unknown): value is Budget {
  if (!value || typeof value !== "object") return false;
  const b = value as Partial<Budget>;
  return (
    time(b.used) && time(b.restUntil) && (b.active === null || time(b.active))
  );
}
const equal = (a: Budget, b: Budget) =>
  a.used === b.used && a.active === b.active && a.restUntil === b.restUntil;

// Only the budget and text preference belong to this adapter. Preserve the hosting
// family's record, including fields from newer versions, on every write.
export function roadSession(
  store: Store,
  now = Date.now,
  options: { recoverInterrupted?: boolean } = {},
) {
  let seen = false,
    started = false,
    prepared = false;
  let pending: { base: Budget; next: Budget } | null = null;
  let last: { budget: Budget; limit: number } | null = null;
  const failed = { ok: false as const, epoch: 0 };
  function pauseAtFault() {
    if (last && !pending && started && last.budget.active !== null) {
      const next = tickBudget(last.budget, now(), last.limit * 60000);
      pending = { base: last.budget, next: { ...next, active: null } };
    }
    return failed;
  }
  function read() {
    try {
      const value = store.read();
      const missing = value === null || value === undefined || value === "";
      if (missing && seen) return pauseAtFault();
      if (!missing && (typeof value !== "object" || Array.isArray(value)))
        return pauseAtFault();
      const record: RecordData = missing ? {} : (value as RecordData);
      if ("budget" in record && !validBudget(record.budget))
        return pauseAtFault();
      const budget = validBudget(record.budget) ? record.budget : empty();
      const limit =
        record.limit === 5 || record.limit === 15 ? record.limit : 10;
      if (
        record.limit !== undefined &&
        record.limit !== 5 &&
        record.limit !== 10 &&
        record.limit !== 15
      )
        return pauseAtFault();
      if (pending && !equal(pending.base, budget)) return failed;
      if (!missing) seen = true;
      return {
        ok: true as const,
        epoch: 0,
        record,
        budget,
        limit,
        state: { large: record.large === true },
      };
    } catch {
      return pauseAtFault();
    }
  }
  function snapshot(active: boolean) {
    const r = read();
    if (!r.ok) return failed;
    const stamp = now();
    const prior = pending?.next ?? r.budget;
    const limitMs = r.limit * 60000;
    let next: Budget;
    if (
      !started &&
      options.recoverInterrupted &&
      prior.active !== null &&
      !prior.restUntil
    ) {
      // A destroyed browser page cannot hold its lock or retry a failed final
      // write. Its last durable active timestamp still bounds the next break.
      const due = prior.active + Math.max(0, limitMs - prior.used);
      const atDue = tickBudget(prior, Math.min(stamp, due), limitMs);
      next = stamp > due ? tickBudget(atDue, stamp, limitMs) : atDue;
    } else {
      next = tickBudget(
        started ? prior : { ...prior, active: null },
        stamp,
        limitMs,
      );
    }
    started = true;
    next.active = active && !next.restUntil ? stamp : null;
    try {
      store.write({ ...r.record, budget: next });
      seen = true;
      pending = null;
      last = { budget: next, limit: r.limit };
      return {
        ok: true as const,
        epoch: 0,
        state: r.state,
        budget: next,
        persisted: true,
      };
    } catch {
      pending = { base: r.budget, next: { ...next, active: null } };
      return failed;
    }
  }
  function setLarge(large: boolean) {
    const settled = snapshot(false);
    if (!settled.ok) return false;
    const r = read();
    if (!r.ok) return false;
    try {
      store.write({ ...r.record, large });
      return true;
    } catch {
      return false;
    }
  }
  return {
    readStateChecked: read,
    readFamilySnapshot: snapshot,
    childBudget: snapshot,
    setLarge,
    familyClearEpoch: () => 0,
    roadPrepared: () => prepared,
    prepareRoad: (epoch: number) => {
      prepared = epoch === 0 && read().ok;
      return prepared;
    },
  };
}
