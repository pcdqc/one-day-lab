import { validateLibrary, projectLibrary, publicationIdentity, resetChangedSourceChecks } from "./family-library.mjs";
import { COMPARE_LIMITS, comparisonError, counter, inspectJSON, sorted, cloneJSON, reportBuilder } from "./family-changes-budget.mjs";
import { serializeComparison } from "./family-changes-budget.mjs";
const kinds = ["books", "sources", "knowledge", "scenarios", "questions", "stories", "coop"];
const own = (v, k) => Object.prototype.hasOwnProperty.call(v, k);
const equal = (a, b) => {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  const ak = sorted(Object.keys(a)), bk = sorted(Object.keys(b));
  return ak.length === bk.length && ak.every((k, i) => k === bk[i] && equal(a[k], b[k]));
};
// Reject structural size before legacy validation, projection, identity, or reset can allocate.
function preflight(lib, side) {
  if (lib && typeof lib === "object") {
    const descriptor = Object.getOwnPropertyDescriptor(lib, "sources");
    if (descriptor && "value" in descriptor && Array.isArray(descriptor.value) && descriptor.value.length > COMPARE_LIMITS.sources) throw comparisonError("COMPARE_LIMIT", { limit: "sources", maximum: COMPARE_LIMITS.sources, side });
    let total = 0;
    for (const k of kinds) {
      const p = Object.getOwnPropertyDescriptor(lib, k);
      if (p && "value" in p && Array.isArray(p.value)) {
        total += p.value.length;
        if (total > COMPARE_LIMITS.entries) throw comparisonError("COMPARE_LIMIT", { limit: "entries", maximum: COMPARE_LIMITS.entries, side });
      }
    }
  }
  inspectJSON(lib, { side });
  const associations = counter("associations", COMPARE_LIMITS.associations, side);
  for (const [kind, fields2] of [["sources", ["dependsOn"]], ["knowledge", ["supports"]], ["scenarios", ["knowledgeIds"]], ["stories", ["sourceIds", "unitIds"]], ["questions", ["knowledgeId", "scenarioId"]]]) for (const row of Array.isArray(lib?.[kind]) ? lib[kind] : []) for (const field of fields2) {
    const v = row?.[field];
    if (Array.isArray(v)) associations.take(v.length);
    else if (own(row ?? {}, field)) associations.take();
  }
  for (const pilot of Array.isArray(lib?.contrastPilots) ? lib.contrastPilots : []) {
    if (own(pilot ?? {}, "knowledgeId")) associations.take();
    for (const item of Array.isArray(pilot?.items) ? pilot.items : [])
      if (own(item ?? {}, "questionId")) associations.take();
  }
  if (!kinds.every((k) => Array.isArray(lib?.[k]))) return;
  // Measure projected duplication without materializing the projected collection or locator strings.
  const nodes = counter("nodes", COMPARE_LIMITS.nodes, side), strings = counter("strings", COMPARE_LIMITS.strings, side);
  const measure = (v, depth = 0) => inspectJSON(v, { side, nodes, strings, depth, maxDepth: Infinity });
  const km = new Map(lib.knowledge.filter((k) => k && typeof k === "object").map((k) => [k.id, k]));
  measure({ catalog: { version: lib.contentVersion, status: "draft", editor: lib.editor, rights: lib.rights, ages: lib.ages, units: [], stories: [], coop: lib.coop, ...(own(lib, "contrastPilots") ? { contrastPilots: lib.contrastPilots } : {}) }, sources: lib.sources });
  for (const q of lib.questions) {
    const k = km.get(q?.knowledgeId);
    if (!k || !Array.isArray(k.supports)) continue;
    let length = 0;
    for (const s of k.supports) {
      if (typeof s?.sourceId !== "string" || typeof s?.locator !== "string") continue;
      length += s.sourceId.length + 2 + s.locator.length + 1;
      if (length > COMPARE_LIMITS.strings) throw comparisonError("COMPARE_LIMIT", { limit: "strings", maximum: COMPARE_LIMITS.strings, side });
    }
    const good = k.supports.every((s) => s && typeof s.sourceId === "string" && typeof s.locator === "string");
    if (!good) continue;
    strings.take(Math.max(0, length - 1));
    const unit = { id: q.runtimeId, version: q.version, age: q.age, topic: k.topic, title: q.title, claim: k.claim, action: k.action, boundary: q.boundary, sourceIds: [...new Set(k.supports.map((s) => s.sourceId))], locator: "", evidence: k.evidence, question: q.prompt, options: q.options, answer: q.answer, supports: k.supports, knowledgeId: k.id, questionId: q.id, scenarioId: q.scenarioId };
    if (Object.values(unit).every((v) => v !== void 0)) measure(unit, 4);
  }
  const runtime = /* @__PURE__ */ new Map();
  for (const q of lib.questions) if (!runtime.has(q.knowledgeId) || q.runtimeId === q.knowledgeId) runtime.set(q.knowledgeId, q.runtimeId);
  for (const story of lib.stories) if (story && Array.isArray(story.unitIds)) measure({ ...story, unitIds: story.unitIds.map((id) => runtime.get(id) ?? id) }, 4);
}
function checkedPreflight(lib, side) {
  try { preflight(lib, side); } catch (error) {
    if (error?.code === "COMPARE_LIMIT") throw error;
    throw comparisonError("INVALID_LIBRARY", {side, diagnostics:["内容库结构无效"], diagnosticCount:1});
  }
}
function validate(lib, side) {
  try {
    const errors = validateLibrary(lib);
    if (errors.length) throw comparisonError("INVALID_LIBRARY", { side, diagnostics: errors.slice(0, 20).map(() => "内容库校验失败"), diagnosticCount: errors.length });
  } catch (e) {
    if (e.code === "INVALID_LIBRARY") throw e;
    throw comparisonError("INVALID_LIBRARY", { side, diagnostics: ["内容库校验失败"], diagnosticCount: 1 });
  }
}
function fields(builder, parent, depth, a, b, omit = [], key = "fields") {
  const arr = builder.add(parent, key, [], depth);
  for (const field of sorted(/* @__PURE__ */ new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]))) {
    if (omit.includes(field) || own(a ?? {}, field) && own(b ?? {}, field) && equal(a[field], b[field])) continue;
    const change = { field, beforePresent: own(a ?? {}, field), afterPresent: own(b ?? {}, field) };
    const f = builder.add(arr, arr.length, change, depth + 1);
    if (change.beforePresent) builder.add(f, "before", a[field], depth + 2);
    if (change.afterPresent) builder.add(f, "after", b[field], depth + 2);
  }
  return arr;
}
function diff(builder, parent, key, depth, a, b, { unit = false } = {}) {
  const result = builder.add(parent, key, { rows: [] }, depth), rows = result.rows;
  const am = new Map(a.map((r) => [r.id, r])), bm = new Map(b.map((r) => [r.id, r]));
  for (const id of sorted(/* @__PURE__ */ new Set([...am.keys(), ...bm.keys()]))) {
    const aa = am.get(id), bb = bm.get(id);
    if (equal(aa, bb)) continue;
    const row = builder.add(rows, rows.length, { id, kind: !aa ? "added" : !bb ? "removed" : "modified" }, depth + 2);
    if (unit) builder.add(row, "questionId", (bb ?? aa).questionId, depth + 3);
    fields(builder, row, depth + 3, aa, bb);
  }
  const ai = a.map((r) => r.id), bi = b.map((r) => r.id);
  if (!equal(ai, bi)) builder.add(result, "order", { before: ai, after: bi }, depth + 1);
  return result;
}
function indexes(lib, work) {
  const maps = Object.fromEntries(kinds.map((k) => [k, /* @__PURE__ */ new Map()])), dep = /* @__PURE__ */ new Map(), sk = /* @__PURE__ */ new Map(), ss = /* @__PURE__ */ new Map(), kq = /* @__PURE__ */ new Map(), ks = /* @__PURE__ */ new Map();
  const put = (m, key, id) => {
    work.take();
    if (!m.has(key)) m.set(key, []);
    m.get(key).push(id);
  };
  for (const kind of kinds) for (const row of lib[kind]) {
    work.take();
    maps[kind].set(row.id, row);
    if (kind === "sources") for (const id of row.dependsOn ?? []) put(dep, id, row.id);
    if (kind === "knowledge") for (const s of row.supports) put(sk, s.sourceId, row.id);
    if (kind === "stories") {
      for (const id of row.sourceIds) put(ss, id, row.id);
      for (const id of row.unitIds) put(ks, id, row.id);
    }
    if (kind === "questions") {
      put(kq, row.knowledgeId, row.id);
      work.take();
    }
    if (kind === "scenarios") for (const id of row.knowledgeIds) work.take();
  }
  for (const m of [dep, sk, ss, kq, ks]) for (const list of m.values()) list.sort();
  return { maps, dep, sk, ss, kq, ks };
}
function reach(id, index, work, results) {
  const sets = { sourceIds: /* @__PURE__ */ new Set(), knowledgeIds: /* @__PURE__ */ new Set(), questionIds: /* @__PURE__ */ new Set(), storyIds: /* @__PURE__ */ new Set() };
  const add = (key, id2) => {
    if (!sets[key].has(id2)) {
      results.take();
      sets[key].add(id2);
    }
  };
  const queue = [];
  if (index.maps.sources.has(id)) {
    work.check();
    add("sourceIds", id);
    queue.push(id);
  }
  const queued = new Set(queue);
  while (queue.length) {
    work.take();
    const s = queue.shift();
    for (const next of index.dep.get(s) ?? []) {
      work.take();
      if (!queued.has(next)) {
        work.check();
        add("sourceIds", next);
        queued.add(next);
        queue.push(next);
      }
    }
    for (const k of index.sk.get(s) ?? []) {
      work.take();
      add("knowledgeIds", k);
    }
    for (const story of index.ss.get(s) ?? []) {
      work.take();
      add("storyIds", story);
    }
  }
  for (const k of sorted(sets.knowledgeIds)) {
    for (const q of index.kq.get(k) ?? []) {
      work.take();
      add("questionIds", q);
    }
    for (const s of index.ks.get(k) ?? []) {
      work.take();
      add("storyIds", s);
    }
  }
  return Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, sorted(v)]));
}
function context(id, index, projection) {
  const q = index.maps.questions.get(id);
  if (!q) return;
  const k = index.maps.knowledge.get(q.knowledgeId), s = index.maps.scenarios.get(q.scenarioId);
  return { questionId: id, runtimeId: q.runtimeId, title: q.title, knowledgeId: k.id, knowledgeBoundary: k.boundary, scenarioId: s.id, scenarioConstraints: s.constraints, questionBoundary: q.boundary, unitBoundary: projection.catalog.units.find((u) => u.questionId === id).boundary, supports: k.supports, sources: sorted(new Set(k.supports.map((s2) => s2.sourceId))).map((id2) => {
    const source = index.maps.sources.get(id2);
    return Object.fromEntries(["id", "title", "evidence", "access", "locator", "boundary", "dependsOn"].filter((f) => own(source, f)).map((f) => [f, source[f]]));
  }) };
}
function compareLibraries(before, after) {
  checkedPreflight(before, "before");
  checkedPreflight(after, "after");
  validate(before, "before");
  validate(after, "after");
  const builder = reportBuilder(), report = builder.root, add = (k, v) => builder.add(report, k, v, 0);
  add("schemaVersion", 1);
  add("before", Object.fromEntries(["schemaVersion", "revision", "contentVersion"].map((k) => [k, before[k]])));
  add("after", Object.fromEntries(["schemaVersion", "revision", "contentVersion"].map((k) => [k, after[k]])));
  add("sameSnapshot", equal(before, after));
  add("notice", "仅比较所给两个快照；不是manifest签收包，不验证它们来自同一版本链");
  fields(builder, report, 0, before, after, kinds, "rootChanges");
  const collections = add("collections", {});
  for (const k of kinds) diff(builder, collections, k, 1, before[k], after[k]);
  const bp = projectLibrary(before), ap = projectLibrary(after), projection = add("projection", { changed: publicationIdentity(before) !== publicationIdentity(after), collections: {} });
  fields(builder, projection, 1, bp.catalog, ap.catalog, ["units", "stories", "coop"], "metadataChanges");
  for (const k of ["units", "stories", "coop", "sources"]) diff(builder, projection.collections, k, 2, k === "sources" ? bp.sources : bp.catalog[k], k === "sources" ? ap.sources : ap.catalog[k], { unit: k === "units" });
  const seeds = collections.sources.rows;
  counter("seeds", COMPARE_LIMITS.seeds).take(seeds.length);
  const work = counter("work", COMPARE_LIMITS.work), results = counter("results", COMPARE_LIMITS.results), bi = indexes(before, work), ai = indexes(after, work), impact = add("impact", { sourceChanges: [], resetRelativeToBase: [], knowledgeStates: [], currentNeedsReviewCount: after.knowledge.filter((k) => k.verification === "needs-review").length });
  const related = /* @__PURE__ */ new Set(), questionIds = /* @__PURE__ */ new Set();
  for (const seed of seeds) {
    const b = reach(seed.id, bi, work, results), a = reach(seed.id, ai, work, results);
    builder.add(impact.sourceChanges, impact.sourceChanges.length, { id: seed.id, kind: seed.kind, fields: seed.fields.map((f) => f.field), before: b, after: a }, 2);
    for (const side of [b, a]) {
      for (const id of side.knowledgeIds) related.add(id);
      for (const id of side.questionIds) questionIds.add(id);
    }
  }
  const reset = sorted(resetChangedSourceChecks(cloneJSON(after), cloneJSON(before)));
  for (const id of reset) {
    builder.add(impact.resetRelativeToBase, impact.resetRelativeToBase.length, id, 2);
    related.add(id);
  }
  for (const row of collections.knowledge.rows) related.add(row.id);
  for (const id of sorted(related)) {
    const k = ai.maps.knowledge.get(id);
    builder.add(impact.knowledgeStates, impact.knowledgeStates.length, { id, status: !k ? "removed" : !bi.maps.knowledge.has(id) ? "added" : "existing", ...k ? Object.fromEntries(["verification", "checkedBy", "checkedAt"].filter((f) => own(k, f)).map((f) => [f, k[f]])) : {} }, 2);
  }
  const changedK = new Set(collections.knowledge.rows.map((r) => r.id)), changedS = new Set(collections.scenarios.rows.map((r) => r.id));
  for (const row of collections.questions.rows) questionIds.add(row.id);
  for (const row of projection.collections.units.rows) questionIds.add(row.questionId);
  for (const lib of [before, after]) for (const q of lib.questions) if (changedK.has(q.knowledgeId) || changedS.has(q.scenarioId)) questionIds.add(q.id);
  const contexts = add("questionContexts", []);
  for (const id of sorted(questionIds)) {
    const c = builder.add(contexts, contexts.length, { id }, 1);
    for (const [side, index, p] of [["before", bi, bp], ["after", ai, ap]]) {
      const value = context(id, index, p);
      if (value) builder.add(c, side, value, 2);
    }
  }
  return report;
}
export {
  COMPARE_LIMITS,
  compareLibraries,
  serializeComparison
};
