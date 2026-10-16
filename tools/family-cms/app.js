import { validateFamily } from "/schema.mjs";
const $ = (s) => document.querySelector(s),
  status = $("#status");
let catalog,
  sources,
  selected = "",
  dirty = false,
  unexported = false;
const message = (text, error = false) => {
  status.textContent = text;
  status.className = error ? "error" : "";
};
function node(tag, text, className) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (className) e.className = className;
  return e;
}
function renderList() {
  const age = $("#age").value,
    q = $("#search").value.trim(),
    review = $("#review").value;
  const units = catalog.units.filter(
    (u) =>
      (!age || u.age === age) &&
      (!q || [u.title, u.claim, u.topic].some((t) => t.includes(q))) &&
      (!review ||
        (review === "noted"
          ? !!catalog.reviewNotes?.[u.id]
          : !catalog.reviewNotes?.[u.id])),
  );
  $("#list").replaceChildren();
  for (const u of units) {
    const b = node(
      "button",
      `${u.id} · ${u.title}`,
      u.id === selected ? "selected" : "",
    );
    b.onclick = () => {
      if (dirty && !confirm("尚有未保存编辑，放弃它并切换？")) return;
      open(u.id);
    };
    $("#list").append(b);
  }
  $("#count").textContent =
    `${units.length} / ${catalog.units.length} 条 · 全部为草稿`;
}
function field(labelText, name, value, type = "text") {
  const label = node("label", labelText),
    input = node(type === "textarea" ? "textarea" : "input");
  input.name = name;
  input.value = value;
  input.required = true;
  if (type !== "textarea") input.type = type;
  label.append(input);
  return label;
}
function open(id) {
  selected = id;
  const u = catalog.units.find((u) => u.id === id);
  $("#empty").hidden = true;
  $("#editor").hidden = false;
  $("#itemTitle").textContent = u.title;
  $("#meta").textContent =
    `${u.id} / v${u.version} · ${catalog.ages.find((a) => a.id === u.age).label} · 编辑：${catalog.editor}`;
  for (const k of [
    "title",
    "topic",
    "claim",
    "action",
    "boundary",
    "question",
    "locator",
    "evidence",
  ])
    $("#editor").elements[k].value = u[k];
  $("#editor").elements.sourceIds.value = u.sourceIds.join(", ");
  $("#options").replaceChildren();
  for (const o of u.options) {
    const box = node("div", undefined, "option"),
      radio = node("label", "设为本题建议答案", "radio"),
      input = node("input");
    input.type = "radio";
    input.name = "answer";
    input.value = o.id;
    input.checked = o.id === u.answer;
    radio.prepend(input);
    box.append(
      radio,
      field(`选项 ${o.id}`, `text-${o.id}`, o.text),
      field("选后反馈", `feedback-${o.id}`, o.feedback, "textarea"),
    );
    $("#options").append(box);
  }
  $("#sources").replaceChildren();
  for (const s of sources.filter((s) => u.sourceIds.includes(s.id))) {
    const box = node("div", undefined, "source"),
      a = node("a", `${s.publisher} · ${s.title}`);
    a.href = s.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    box.append(a, node("div", s.locator), node("div", s.boundary));
    $("#sources").append(box);
  }
  $("#note").value = catalog.reviewNotes?.[id] ?? "";
  dirty = false;
  renderList();
}
$("#editor").oninput = () => {
  dirty = true;
};
$("#editor").onsubmit = (e) => {
  e.preventDefault();
  const original = catalog.units.find((u) => u.id === selected),
    u = structuredClone(original),
    form = new FormData(e.currentTarget);
  for (const k of [
    "title",
    "topic",
    "claim",
    "action",
    "boundary",
    "question",
    "locator",
    "evidence",
  ])
    u[k] = String(form.get(k)).trim();
  u.sourceIds = String(form.get("sourceIds"))
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  u.answer = String(form.get("answer"));
  for (const o of u.options) {
    o.text = String(form.get(`text-${o.id}`)).trim();
    o.feedback = String(form.get(`feedback-${o.id}`)).trim();
  }
  u.version++;
  const draft = structuredClone(catalog);
  draft.units = draft.units.map((item) => (item.id === u.id ? u : item));
  draft.reviewNotes = { ...draft.reviewNotes, [u.id]: $("#note").value.trim() };
  draft.status = "draft";
  draft.version++;
  const errors = validateFamily(draft, sources);
  if (errors.length) {
    message(errors.join("\n"), true);
    return;
  }
  catalog = draft;
  dirty = false;
  unexported = true;
  open(u.id);
  message("已保存到当前草稿。请导出后再导入仓库；任何旧发布签收都会失效。");
};
$("#export").onclick = () => {
  if (dirty) {
    message("请先保存当前编辑，再导出。", true);
    return;
  }
  const errors = validateFamily(catalog, sources);
  if (errors.length) {
    message(errors.join("\n"), true);
    return;
  }
  const blob = new Blob([JSON.stringify(catalog, null, 2) + "\n"], {
      type: "application/json",
    }),
    url = URL.createObjectURL(blob),
    a = node("a");
  a.href = url;
  a.download = `family-draft-v${catalog.version}.json`;
  a.click();
  unexported = false;
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  message(
    "草稿已导出。运行 npm run family:import -- 文件路径，经 Git diff 和独立审核后提交。",
  );
};
$("#import").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    if (file.size > 2 * 1024 * 1024) throw Error("文件超过2 MiB");
    const draft = JSON.parse(await file.text());
    const errors = validateFamily(draft, sources);
    if (errors.length) throw Error(errors.join("\n"));
    if (!confirm("导入会替换当前页面草稿，是否继续？")) return;
    catalog = draft;
    selected = "";
    dirty = false;
    $("#editor").hidden = true;
    $("#empty").hidden = false;
    renderList();
    message("已载入草稿，尚未写入仓库。");
  } catch (error) {
    message(`导入失败，原草稿保留：${error.message}`, true);
  } finally {
    e.target.value = "";
  }
};
for (const id of ["age", "search", "review"]) $("#" + id).oninput = renderList;
window.addEventListener("beforeunload", (e) => {
  if (dirty || unexported) {
    e.preventDefault();
    e.returnValue = "";
  }
});
try {
  [catalog, sources] = await Promise.all([
    fetch("/catalog.json").then((r) => r.json()),
    fetch("/sources.json").then((r) => r.json()),
  ]);
  const errors = validateFamily(catalog, sources);
  if (errors.length) throw Error(errors.join("\n"));
  for (const age of catalog.ages) {
    const o = node("option", `${age.label} · ${age.stage}`);
    o.value = age.id;
    $("#age").append(o);
  }
  renderList();
  message(
    `载入 ${catalog.units.length} 条知识、${catalog.stories.length} 个情境、${sources.length} 个来源。审核备注不会签收或发布内容。`,
  );
} catch (error) {
  message(`加载失败：${error.message}`, true);
}
