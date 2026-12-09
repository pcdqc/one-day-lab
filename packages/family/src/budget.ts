export interface Budget {
  used: number;
  active: number | null;
  restUntil: number;
}
export function tickBudget(b: Budget, now: number, limit: number): Budget {
  const used =
    Math.max(0, b.used) + (b.active === null ? 0 : Math.max(0, now - b.active));
  if (b.restUntil > 0 && now >= b.restUntil)
    return { used: 0, active: null, restUntil: 0 };
  if (used >= limit && b.restUntil === 0)
    return { used: limit, active: null, restUntil: now + 10 * 60_000 };
  return {
    used: Math.min(used, limit),
    active: b.active === null ? null : now,
    restUntil: b.restUntil,
  };
}
