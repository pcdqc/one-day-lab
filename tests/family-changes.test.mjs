import {runInNewContext} from "node:vm";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compareLibraries, serializeComparison, COMPARE_LIMITS } from "../scripts/family-changes.mjs";
import { counter, inspectJSON, reportBuilder, safeStringify } from "../scripts/family-changes-budget.mjs";
import { validateLibrary, resetChangedSourceChecks } from "../scripts/family-library.mjs";
const original = JSON.parse(readFileSync(new URL("../content/family/library.json", import.meta.url), "utf8"));
const copy = () => structuredClone(original);
const freeze = (v) => {
  if (v && typeof v === "object") {
    for (const x of Object.values(v)) freeze(x);
    Object.freeze(v);
  }
  return v;
};
const limit = (fn, name) => assert.throws(fn, (e) => e.code === "COMPARE_LIMIT" && e.limit === name && e.maximum === COMPARE_LIMITS[name]);
function chain(count) {
  const lib = copy(), source = lib.sources[0];
  lib.sources = Array.from({ length: count }, (_, i) => ({ ...structuredClone(source), id: `source-${i}`, dependsOn: i ? [`source-${i - 1}`] : [] }));
  for (const k of lib.knowledge) for (const s of k.supports) s.sourceId = `source-${count - 1}`;
  for (const s of lib.stories) s.sourceIds = [`source-${count - 1}`];
  return lib;
}
test("确定性、键排序、深冻结、完整字段和输出隔离", () => {
  const before = freeze(copy()), after = copy();
  after.revision++;
  after.books[0].notes += " 中文 空白\n";
  after.extra = JSON.parse('{"__proto__":{"polluted":true},"optional":null}');
  const r = compareLibraries(before, freeze(after));
  assert.equal(r.sameSnapshot, false);
  assert.equal(r.projection.changed, false);
  assert.equal(r.collections.books.rows.length, 1);
  assert.ok(r.rootChanges.some((f) => f.field === "extra"));
  assert.equal({}.polluted, void 0);
  const str = serializeComparison(r);
  assert.equal(str, serializeComparison(compareLibraries(before, after)));
  r.collections.books.rows[0].fields[0].after = "改报告";
  assert.notEqual(after.books[0].notes, "改报告");
  const reversed = (v) => Array.isArray(v) ? v.map(reversed) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, reversed(x)])) : v;
  assert.equal(compareLibraries(before, reversed(before)).sameSnapshot, true);
  assert.equal(compareLibraries(before, before).sameSnapshot, true);
});
test("集合顺序、可选缺失与真实投影边界", () => {
  let a = copy();
  a.questions.reverse();
  assert.ok(compareLibraries(original, a).collections.questions.order);
  a = copy();
  a.knowledge[0].boundary += " 知识边界";
  let r = compareLibraries(original, a);
  assert.equal(r.projection.collections.units.rows.length, 0);
  const c = r.questionContexts.find((c2) => c2.after?.knowledgeId === a.knowledge[0].id);
  assert.equal(c.after.knowledgeBoundary, a.knowledge[0].boundary);
  assert.equal(c.after.unitBoundary, c.before.unitBoundary);
  a = copy();
  a.questions[0].boundary += " 题目边界";
  r = compareLibraries(original, a);
  assert.ok(r.projection.collections.units.rows.length);
  a = copy();
  a.sources[0].boundary += " 来源边界";
  r = compareLibraries(original, a);
  assert.ok(r.projection.collections.sources.rows.length);
  assert.equal(r.projection.collections.units.rows.length, 0);
  a = copy();
  a.knowledge[0].note = "";
  a.knowledge[0].extraOptional = null;
  r = compareLibraries(original, a);
  for (const f of r.collections.knowledge.rows[0]?.fields ?? []) assert.equal(f.afterPresent, Object.hasOwn(a.knowledge[0], f.field));
});
test("日期变更关联导航与reset分离，重新核对状态保留", () => {
  const a = copy();
  const id = a.knowledge[0].supports[0].sourceId;
  a.sources.find((s) => s.id === id).checkedAt = "2026-10-16";
  let r = compareLibraries(original, a);
  assert.equal(r.impact.sourceChanges.length, 1);
  assert.equal(r.impact.resetRelativeToBase.length, 0);
  assert.ok(r.impact.sourceChanges[0].after.knowledgeIds.includes(a.knowledge[0].id));
  a.sources.find((s) => s.id === id).boundary += " 改";
  a.knowledge[0].verification = "source-checked";
  a.knowledge[0].checkedBy = "夹具核对者";
  a.knowledge[0].checkedAt = "2026-10-16";
  r = compareLibraries(original, freeze(a));
  assert.deepEqual(r.impact.resetRelativeToBase, [...resetChangedSourceChecks(structuredClone(a), copy())].sort());
  assert.equal(r.impact.knowledgeStates.find((s) => s.id === a.knowledge[0].id).verification, "source-checked");
  assert.equal(a.knowledge[0].verification, "source-checked");
});
test("独立前后依赖图、菱形环、limits/contradicts及删除历史", () => {
  const b = chain(4);
  b.sources[2].dependsOn = ["source-0"];
  b.sources[3].dependsOn = ["source-1", "source-2"];
  b.sources[0].dependsOn = ["source-3"];
  for (const relation of ["limits", "contradicts"]) b.knowledge[0].supports.push({ ...b.knowledge[0].supports[0], sourceId: "source-0", relationship: relation });
  assert.deepEqual(validateLibrary(b), []);
  const a = structuredClone(b);
  a.sources[0].title += "改";
  const r = compareLibraries(b, a);
  assert.deepEqual(r.impact.sourceChanges[0].before.sourceIds, ["source-0", "source-1", "source-2", "source-3"]);
  assert.ok(r.impact.sourceChanges[0].before.storyIds.length);
  const x = chain(3), y = structuredClone(x);
  y.sources[1].dependsOn = [];
  y.sources[0].title += "改";
  const d = compareLibraries(x, y);
  assert.deepEqual(d.impact.sourceChanges.find((s) => s.id === "source-0").after.sourceIds, ["source-0"]);
  const removed = structuredClone(x);
  removed.sources.shift();
  removed.sources[0].dependsOn = [];
  const rr = compareLibraries(x, removed).impact.sourceChanges.find((s) => s.id === "source-0");
  assert.equal(rr.kind, "removed");
  assert.deepEqual(rr.after.sourceIds, []);
  assert.ok(rr.before.knowledgeIds.length);
  const invalid = structuredClone(x);
  invalid.sources.pop();
  assert.throws(() => compareLibraries(x, invalid), (e) => e.code === "INVALID_LIBRARY" && e.side === "after");
});
test("畸形和非JSON结构安全拒绝；来源长度优先于getter/校验", () => {
  for (const value of [void 0, NaN, /* @__PURE__ */ new Date(), { x: void 0 }]) assert.throws(() => compareLibraries(value, original), (e) => e.code === "INVALID_LIBRARY");
  const cycle = {};
  cycle.self = cycle;
  assert.throws(() => compareLibraries(cycle, original), (e) => e.code === "INVALID_LIBRARY");
  let accessed = false;
  const huge = { sources: new Array(1e4) };
  Object.defineProperty(huge, "knowledge", { get() {
    accessed = true;
    throw Error("不可访问");
  }, enumerable: true });
  limit(() => compareLibraries(huge, original), "sources");
  assert.equal(accessed, false);
  const accessor = {};
  Object.defineProperty(accessor, "x", { get() {
    accessed = true;
  }, enumerable: true });
  assert.throws(() => compareLibraries(accessor, original), (e) => e.code === "INVALID_LIBRARY");
  assert.equal(accessed, false);
});
test("计数器等于上限可用，下一项拒绝；节点、深度、字符串边界", () => {
  for (const [name, max] of Object.entries(COMPARE_LIMITS)) {
    const c = counter(name, max);
    c.take(max);
    assert.equal(c.used, max);
    limit(() => c.take(), name);
  }
  const n = counter("nodes", 3);
  inspectJSON([null, null], { nodes: n });
  assert.equal(n.used, 3);
  assert.throws(() => inspectJSON([null, null, null], { nodes: counter("nodes", 3) }), (e) => e.code === "COMPARE_LIMIT");
  const s = counter("strings", 3);
  inspectJSON({ a: "bc" }, { strings: s });
  assert.equal(s.used, 3);
  let deep = null;
  for (let i = 0; i < 64; i++) deep = [deep];
  inspectJSON(deep);
  limit(() => inspectJSON([deep]), "depth");
});
test("安全JSON计量涵盖控制字符/补充字符/孤立代理项及缩进", () => {
  const value = { x: ["\x1B‮⁦中文😀\uD800", "\n	"] };
  const b = reportBuilder();
  b.add(b.root, "x", value.x, 0);
  const output = serializeComparison(b.root);
  assert.deepEqual(JSON.parse(output), value);
  assert.equal(/[\u001b\u009b\u202e\u2066]/.test(output), false);
  assert.equal(output, safeStringify(value));
});
test("有效夹具提前拒绝种子、累计结果与累计工作上限", () => {
  let b = chain(129), a = structuredClone(b);
  for (const s of a.sources) s.title += "改";
  limit(() => compareLibraries(b, a), "seeds");
  b = chain(512);
  a = structuredClone(b);
  for (const s of a.sources.slice(0, 128)) s.title += "改";
  limit(() => compareLibraries(b, a), "results");
  b = chain(128);
  for (let i = 0; i < 128; i++) b.sources[i].dependsOn = Array.from({ length: Math.min(i, 55) }, (_, j) => `source-${i - j - 1}`);
  a = structuredClone(b);
  for (const s of a.sources) s.title += "改";
  assert.deepEqual(validateLibrary(b), []);
  limit(() => compareLibraries(b, a), "work");
  assert.equal(compareLibraries(original, original).sameSnapshot, true);
});
test("报告节点与输出字节在复制巨大前后值之前拒绝", () => {
  let b = copy(), a = copy();
  b.extra = new Array(14e4).fill(null);
  a.extra = new Array(14e4).fill(false);
  limit(() => compareLibraries(b, a), "reportNodes");
  b = copy();
  a = copy();
  b.extra = "".repeat(75e4);
  a.extra = "".repeat(75e4);
  limit(() => compareLibraries(b, a), "outputBytes");
});
test("单侧关联/节点/字符串与投影重复supports预检", () => {
  const a = copy();
  a.sources[0].dependsOn = new Array(COMPARE_LIMITS.associations + 1).fill(a.sources[1].id);
  limit(() => compareLibraries(a, original), "associations");
  const n = copy();
  n.extra = new Array(COMPARE_LIMITS.nodes).fill(null);
  limit(() => compareLibraries(n, original), "nodes");
  const s = copy();
  s.extra = "中".repeat(COMPARE_LIMITS.strings);
  limit(() => compareLibraries(s, original), "strings");
  const projected = copy();
  const k = projected.knowledge[0];
  k.supports = Array.from({ length: 100 }, () => ({ ...k.supports[0], summary: "中".repeat(500), boundary: "中".repeat(500) }));
  for (let i = 0; i < 120; i++) projected.questions.push({ ...structuredClone(projected.questions[0]), id: `added-${i}`, runtimeId: `added-${i}`, prompt: `额外夹具题目${i}` });
  limit(() => compareLibraries(projected, original), "strings");
});

test("报告预留按真实缩进及末尾换行精确边界计量", () => {
 const exact = reportBuilder({byteMaximum:14,nodeMaximum:2});exact.add(exact.root,"x","",0);assert.equal(Buffer.byteLength(serializeComparison(exact.root)),14);
 assert.throws(()=>reportBuilder({byteMaximum:13}).add({},"x","",0),e=>e.code==="COMPARE_LIMIT"&&e.limit==="outputBytes");
 assert.throws(()=>exact.add(exact.root,"y",null,0),e=>e.code==="COMPARE_LIMIT"&&e.limit==="reportNodes");
 for(const value of [{a:["\u009b","😀",null,false],b:{c:"\ud800"}},[],{},"中",-1.25]){const bytes=counter("outputBytes",Infinity);inspectJSON(value,{bytes});bytes.take();assert.equal(bytes.used,Buffer.byteLength(safeStringify(value)));}
});

test("畸形内层数组统一固定诊断且不暴露输入片段",()=>{for(const mutate of [x=>x.questions=[null],x=>x.knowledge=[null],x=>x.stories=[null],x=>x.ages=null]){const bad=copy();mutate(bad);assert.throws(()=>compareLibraries(original,bad),e=>e.code==="INVALID_LIBRARY"&&e.side==="after"&&e.diagnostics.length<=20);}});

test("跨realm JSON普通对象有效，自定义原型及class仍拒绝",()=>{const other=runInNewContext("JSON.parse(input)",{input:JSON.stringify(original)});assert.equal(compareLibraries(original,other).sameSnapshot,true);for(const value of [new(class Custom{})(),Object.create({custom:true}),new Date()])assert.throws(()=>compareLibraries(value,original),e=>e.code==="INVALID_LIBRARY");});

test('复杂rounds作为完整字段，以及新增知识不自动重置/批准',()=>{
 const after=copy();after.stories[0].rounds[0].scene+=' 原创夹具补充。';
 let r=compareLibraries(original,after);const field=r.collections.stories.rows[0].fields.find(f=>f.field==='rounds');assert.deepEqual(field.before,original.stories[0].rounds);assert.deepEqual(field.after,after.stories[0].rounds);
 const added={...structuredClone(original.knowledge[0]),id:'new-knowledge-fixture',claim:'这是新增原创夹具主张，用于验证新增状态',verification:'needs-review',checkedBy:'',checkedAt:''};after.knowledge.push(added);r=compareLibraries(original,after);assert.equal(r.collections.knowledge.rows.find(x=>x.id===added.id).kind,'added');assert.equal(r.impact.resetRelativeToBase.includes(added.id),false);assert.equal(r.impact.knowledgeStates.find(x=>x.id===added.id).status,'added');
 const before=copy();before.extraOptional=null;const without=copy();r=compareLibraries(before,without);const missing=r.rootChanges.find(f=>f.field==='extraOptional');assert.equal(missing.beforePresent,true);assert.equal(missing.afterPresent,false);assert.equal(Object.hasOwn(missing,'after'),false);
});

test('万来源合法链首先命中sources；重复长来源上下文命中输出预算',()=>{
 const tenThousand=chain(10000);limit(()=>compareLibraries(tenThousand,original),'sources');
 const before=chain(30);for(const source of before.sources)for(const field of ['title','evidence','access','locator','boundary'])source[field]='中'.repeat(500);
 const supports=before.sources.map(source=>({sourceId:source.id,relationship:'supports',locator:'页',summary:'摘要',boundary:'边界'}));for(const k of before.knowledge)k.supports=structuredClone(supports);
 assert.deepEqual(validateLibrary(before),[]);const after=structuredClone(before);after.sources[0].title='新'+after.sources[0].title.slice(1);limit(()=>compareLibraries(before,after),'outputBytes');
});

function contrastPilots() {
  return [
    { id: 'recall', knowledgeId: 'k29', title: '复述对照', items: [
      { questionId: 'q-guided-blank', condition: '回想卡住', action: '给具体问题' },
      { questionId: 'q-guided-words', condition: '词义不懂', action: '解释关键词' }], summary: '按当前困难提供支持' },
    { id: 'example', knowledgeId: 'k30', title: '解题对照', items: [
      { questionId: 'q-example-start', condition: '不会起步', action: '先看例题再试' },
      { questionId: 'q-example-fade', condition: '已能独立解释', action: '逐渐减少示范' }], summary: '按当前困难调整示范' },
  ];
}
import { projectLibrary } from '../scripts/family-library.mjs';
test('条件对照按完整根字段与投影元数据展示，不虚增题目或重置记录', () => {
  const before = copy();
  delete before.contrastPilots;
  const after = structuredClone(before);
  after.contrastPilots = contrastPilots();
  const report = compareLibraries(before, after);
  const root = report.rootChanges.find(f => f.field === 'contrastPilots');
  const metadata = report.projection.metadataChanges.find(f => f.field === 'contrastPilots');
  assert.equal(root.beforePresent, false);
  assert.deepEqual(root.after, after.contrastPilots);
  assert.deepEqual(metadata.after, after.contrastPilots);
  assert.equal(report.collections.questions.rows.length, 0);
  assert.equal(report.projection.collections.units.rows.length, 0);
  assert.deepEqual(report.impact.resetRelativeToBase, []);
  const changed = structuredClone(after);
  changed.contrastPilots[0].summary += '再检查';
  const summary = compareLibraries(after, changed);
  assert.deepEqual(summary.rootChanges.map(f => f.field), ['contrastPilots']);
  assert.deepEqual(summary.projection.metadataChanges.map(f => f.field), ['contrastPilots']);
  assert.equal(summary.projection.collections.units.rows.length, 0);
});
test('条件对照预检精确计入投影全部字段及六条关联，畸形大items先限预算', () => {
  // Observe the existing private preflight without exporting a new production API.
  const source = readFileSync(new URL('../scripts/family-changes.mjs', import.meta.url), 'utf8');
  const body = source.slice(source.indexOf('function preflight('), source.indexOf('function checkedPreflight('));
  const recorded = [];
  const preflight = runInNewContext(`(${body})`, {
    COMPARE_LIMITS, inspectJSON,
    kinds: ['books', 'sources', 'knowledge', 'scenarios', 'questions', 'stories', 'coop'],
    own: (v, k) => Object.hasOwn(v, k),
    comparisonError: (code, fields) => Object.assign(Error(code), { code, ...fields }),
    counter: (name, max, side) => { const c = counter(name, max, side); recorded.push({ name, c }); return c; },
  });
  const before = copy();
  delete before.contrastPilots;
  preflight(before, 'before');
  const baselineAssociations = recorded.find(x => x.name === 'associations').c.used;
  recorded.length = 0;
  const after = structuredClone(before);
  after.contrastPilots = contrastPilots();
  preflight(after, 'after');
  assert.equal(recorded.find(x => x.name === 'associations').c.used, baselineAssociations + 6);
  const nodes = counter('nodes', COMPARE_LIMITS.nodes), strings = counter('strings', COMPARE_LIMITS.strings);
  inspectJSON(projectLibrary(after), { nodes, strings });
  assert.equal(recorded.find(x => x.name === 'nodes').c.used, nodes.used);
  assert.equal(recorded.find(x => x.name === 'strings').c.used, strings.used);
  after.contrastPilots[0].items = Array.from({ length: COMPARE_LIMITS.associations }, () => ({ questionId: 'x' }));
  limit(() => compareLibraries(after, before), 'associations');
  const huge = structuredClone(before);
  huge.contrastPilots = [{ summary: '中'.repeat(COMPARE_LIMITS.strings) }];
  limit(() => compareLibraries(huge, before), 'strings');
});
