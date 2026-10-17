import { startStory, resolveStoryRound, availableCards, playCard } from "../packages/family/src/story.mjs";

// This is a fixed two-pilot contract, not a configurable course registry.
const CONTRAST_CONTRACT = [
  { id: "recall", knowledgeId: "k29", age: "junior", questions: ["q-guided-blank", "q-guided-words"] },
  { id: "example", knowledgeId: "k30", age: "teen", questions: ["q-example-start", "q-example-fade"] },
];
export function validateContrastPilots(pilots, resolveQuestions) {
  const errors = [], fail = (ok, label) => { if (!ok) errors.push(`条件对照试点：${label}`); };
  const object = v => v !== null && typeof v === "object" && !Array.isArray(v);
  const keys = (v, allowed) => object(v) && Object.keys(v).length === allowed.length && Object.keys(v).every(k => allowed.includes(k));
  const text = (v, max) => typeof v === "string" && !!v.trim() && v.length <= max;
  fail(Array.isArray(pilots) && pilots.length === 2, "必须为固定两组");
  if (!Array.isArray(pilots) || pilots.length !== 2) return errors;
  for (const [index, pilot] of pilots.entries()) {
    const expected = CONTRAST_CONTRACT[index];
    fail(keys(pilot, ["id", "knowledgeId", "title", "items", "summary"]), "组字段无效");
    if (!object(pilot)) continue;
    fail(pilot.id === expected.id && pilot.knowledgeId === expected.knowledgeId, "组标识、知识或顺序无效");
    fail(text(pilot.title, 24) && text(pilot.summary, 100), "标题或总结无效");
    fail(Array.isArray(pilot.items) && pilot.items.length === 2, "每组必须为固定两题");
    if (!Array.isArray(pilot.items) || pilot.items.length !== 2) continue;
    for (const [itemIndex, item] of pilot.items.entries()) {
      fail(keys(item, ["questionId", "condition", "action"]), "题项字段无效");
      if (!object(item)) continue;
      fail(item.questionId === expected.questions[itemIndex], "题目或顺序无效");
      fail(text(item.condition, 36) && text(item.action, 60), "条件或建议无效");
      const matches = resolveQuestions(item.questionId);
      fail(Array.isArray(matches) && matches.length === 1 && matches[0]?.knowledgeId === expected.knowledgeId && matches[0]?.age === expected.age && text(matches[0]?.scenarioId, 50),
        "题目引用必须唯一且知识、年龄匹配");
    }
  }
  return errors;
}

export function validateFamily(data, sources) {
  const errors = [];
  const fail = (ok, msg) => {
    if (!ok) errors.push(msg);
  };
  const text = (v, max = 500) =>
    typeof v === "string" && v.trim().length > 0 && v.length <= max;
  if (!data || typeof data !== "object" || Array.isArray(data))
    return ["题库必须是对象"];
  fail(Number.isInteger(data.version) && data.version > 0, "缺少有效版本");
  fail(data.status === "draft", "源题库必须保持 draft；生产审核读取独立签收");
  fail(text(data.editor, 80), "缺少编辑者");
  fail(text(data.rights), "缺少原创权利说明");
  const ages = [
    "baby",
    "toddler",
    "preschool",
    "primary",
    "junior",
    "teen",
    "adult",
  ];
  fail(
    Array.isArray(data.ages) &&
      data.ages.length === 7 &&
      ages.every((id) =>
        data.ages.some((a) => a && a.id === id && text(a.label) && text(a.stage)),
      ),
    "年龄导航不完整",
  );
  if (!Array.isArray(sources) || !sources.length)
    return [...errors, "缺少来源"];
  const sourceIds = new Set();
  for (const s of sources) {
    if (!s || typeof s !== "object") {
      errors.push("来源格式错误");
      continue;
    }
    fail(text(s.id, 50) && !sourceIds.has(s.id), "重复或无效来源ID");
    sourceIds.add(s.id);
    for (const k of [
      "title",
      "publisher",
      "evidence",
      "locator",
      "boundary",
      "checkedAt",
      "access",
    ])
      fail(text(s[k]), `来源 ${s.id} 缺少 ${k}`);
    try {
      const u = new URL(s.url);
      fail(
        u.protocol === "https:" && !u.username && !u.password,
        `来源 ${s.id} 需HTTPS网址`,
      );
    } catch {
      errors.push(`来源 ${s.id} URL无效`);
    }
  }
  const refs = (ids, label) =>
    fail(
      Array.isArray(ids) &&
        ids.length > 0 &&
        ids.every((x) => sourceIds.has(x)),
      `${label} 来源引用无效`,
    );
  if (!Array.isArray(data.units) || data.units.length < 1)
    return [...errors, "缺少知识单元"];
  if (Object.hasOwn(data, "contrastPilots")) {
    const byQuestion = new Map();
    for (const unit of data.units) {
      if (!unit || typeof unit !== "object") continue;
      const matches = byQuestion.get(unit.questionId) ?? [];
      matches.push(unit);
      byQuestion.set(unit.questionId, matches);
    }
    errors.push(...validateContrastPilots(data.contrastPilots, id => byQuestion.get(id) ?? []));
  }
  const ids = new Set();
  for (const u of data.units) {
    if (!u || typeof u !== "object") {
      errors.push("知识格式错误");
      continue;
    }
    fail(text(u.id, 50) && !ids.has(u.id), `重复或无效知识ID ${u.id}`);
    ids.add(u.id);
    fail(Number.isInteger(u.version) && u.version > 0, `${u.id} 版本无效`);
    fail(ages.includes(u.age), `${u.id} 年龄无效`);
    for (const k of [
      "topic",
      "title",
      "claim",
      "action",
      "boundary",
      "locator",
      "evidence",
      "question",
    ])
      fail(text(u[k]), `${u.id} 缺少 ${k}`);
    refs(u.sourceIds, u.id);
    const opts = u.options;
    fail(
      Array.isArray(opts) &&
        opts.length === 3 &&
        new Set(opts.map((o) => o?.id)).size === 3,
      `${u.id} 需要三个独立选项`,
    );
    if (Array.isArray(opts)) {
      for (const o of opts)
        fail(
          o && text(o.id, 20) && text(o.text, 120) && text(o.feedback),
          `${u.id} 选项格式无效`,
        );
      fail(
        opts.filter((o) => o?.id === u.answer).length === 1,
        `${u.id} 需唯一答案`,
      );
    }
  }
  fail(
    ages.every((a) => data.units.some((u) => u?.age === a)),
    "每个年龄至少一条知识",
  );
  if (!Array.isArray(data.stories) || data.stories.length === 0)
    return [...errors, "缺少情境"];
  const stories = new Set();
  for (const s of data.stories) {
    if (!s || typeof s !== "object") {
      errors.push("情境格式错误");
      continue;
    }
    fail(text(s.id, 40) && !stories.has(s.id), "情境ID重复或无效");
    stories.add(s.id);
    fail(ages.includes(s.age) && text(s.title) && text(s.goal), "情境字段无效");
    refs(s.sourceIds, s.id);
    fail(
      Array.isArray(s.unitIds) &&
        s.unitIds.length > 0 &&
        s.unitIds.every((x) => ids.has(x)),
      `${s.id} 知识引用无效`,
    );
    fail(
      Array.isArray(s.rounds) && s.rounds.length === 4,
      `${s.id} 需要四回合`,
    );
    const storyErrorStart = errors.length;
    const object = x => x && typeof x === "object" && !Array.isArray(x);
    const keys = (x, allowed) => object(x) && Object.keys(x).every(k => allowed.includes(k));
    fail(keys(s, ["id", "age", "title", "goal", "unitIds", "sourceIds", "rounds", "playPlanValues"]), `${s.id} 未知剧情字段`);
    const declared = Object.hasOwn(s, "playPlanValues");
    if (declared) fail(Array.isArray(s.playPlanValues) && s.playPlanValues.length === 2 &&
      new Set(s.playPlanValues).size === 2 && s.playPlanValues.every(v => ["shared", "turns"].includes(v)), `${s.id} 约定声明无效`);
    const validPlan = v => declared && Array.isArray(s.playPlanValues) && s.playPlanValues.includes(v) && ["shared", "turns"].includes(v);
    const identities = new Map(), styles = new Map();
    for (const r of Array.isArray(s.rounds) ? s.rounds : []) {
      if (!object(r)) { errors.push(`${s.id} 回合无效`); continue; }
      const conditional = Object.hasOwn(r, "variants");
      if (conditional) {
        fail(keys(r, ["variants"]), `${s.id} 变体回合不可混用默认字段`);
        fail(declared && Array.isArray(r.variants) && r.variants.length === 2, `${s.id} 变体需完整有限约定`);
        if (Array.isArray(r.variants)) fail(new Set(r.variants.map(v => v?.when)).size === r.variants.length, `${s.id} 变体条件重复`);
      }
      const variants = conditional ? (Array.isArray(r.variants) ? r.variants : []) : [r];
      let roundNumbers;
      for (const v of variants) {
        fail(keys(v, ["scene", "openScene", "tightScene", "options", ...(conditional ? ["when"] : [])]), `${s.id} 回合含未知字段`);
        if (!object(v)) continue;
        if (conditional) fail(validPlan(v.when), `${s.id} 变体条件引用无效`);
        fail(text(v.scene, 80) && text(v.openScene) && text(v.tightScene), `${s.id} 缺少场景线索`);
        if (declared) fail([v.openScene, v.tightScene].every(t => typeof t === "string" &&
          typeof v.scene === "string" && (v.scene + " " + t).length <= 60), `${s.id} 可见剧情超过60字`);
        const options = Array.isArray(v.options) ? v.options : [];
        fail(options.length === 3 && new Set(options.map(c => c?.style)).size === 3 &&
          new Set(options.map(c => c?.id)).size === 3, `${s.id} 每回合三种独立策略`);
        for (const c of options) {
          fail(keys(c, ["id", "style", "label", "cost", "space", "progress", "feedback", "lowSpaceFeedback", "lowTimeFeedback", "setPlayPlan"]), `${s.id} 卡牌含未知字段`);
          if (!object(c)) continue;
          fail(["listen", "guide", "help"].includes(c.style) && text(c.id, 20) && text(c.label, declared ? 12 : 30), `${s.id} 卡牌无效`);
          if (declared && identities.has(c.id)) fail(identities.get(c.id) === c.style, `${s.id} 卡牌ID与风格映射不稳定`);
          if (declared && styles.has(c.style)) fail(styles.get(c.style) === c.id, `${s.id} 风格的卡牌ID不稳定`);
          identities.set(c.id, c.style);
          styles.set(c.style, c.id);
          fail(Number.isInteger(c.cost) && c.cost >= 1 && c.cost <= 3 &&
            Number.isInteger(c.space) && Math.abs(c.space) <= 2 &&
            Number.isInteger(c.progress) && c.progress >= 0 && c.progress <= 2, `${s.id} 转移超出规则`);
          if (Object.hasOwn(c, "setPlayPlan")) fail(validPlan(c.setPlayPlan), `${s.id} 约定赋值引用无效`);
          for (const k of ["feedback", "lowSpaceFeedback", "lowTimeFeedback"]) fail(text(c[k]), `${s.id} 缺少反馈`);
        }
        const numbers = JSON.stringify(options.map(c => [c?.id, c?.style, c?.cost, c?.space, c?.progress]).sort());
        if (roundNumbers !== undefined) fail(numbers === roundNumbers, `${s.id} 变体卡牌标识或分值不一致`);
        roundNumbers = numbers;
      }
    }
    // Run the same resolver/transitions as the app, only after structural validation.
    if (errors.length === storyErrorStart && Array.isArray(s.rounds) && s.rounds.length === 4) {
      try {
        const visit = run => {
          if (run.turn === 4) return;
          resolveStoryRound(s, run);
          const cards = availableCards(s, run);
          if (cards.length < 2) throw Error("可用回应不足两张");
          for (const card of cards) visit(playCard(s, run, card.id));
        };
        visit(startStory(s, data.version));
      } catch (e) { errors.push(`${s.id} 可达路径无效：${e.message}`); }
    }
  }

  fail(Array.isArray(data.coop) && data.coop.length === 6, "合作需六个任务");
  const coids = new Set();
  for (const c of Array.isArray(data.coop) ? data.coop : []) {
    if (!c || typeof c !== "object") {
      errors.push("合作格式错误");
      continue;
    }
    fail(text(c.id) && !coids.has(c.id), "合作ID无效");
    coids.add(c.id);
    for (const k of ["turn", "title", "visual", "question", "feedback"])
      fail(text(c[k]), "合作字段缺失");
    fail(
      typeof c.offline === "boolean" &&
        Array.isArray(c.options) &&
        c.options.length > 0 &&
        c.options.every((x) => text(x)) &&
        Number.isInteger(c.answer) &&
        c.answer >= 0 &&
        c.answer < c.options.length,
      "合作答案无效",
    );
    if (c.id === "c1") fail(c.offline === false && /^[1-5]$/.test(c.options?.[c.answer] ?? ""), "分点心需1–5份屏幕分配任务");
    if (c.id === "c4") fail(c.offline === true && c.options?.length === 1 && c.answer === 0, "动作合作需单项现实体验确认");
    if (["c5", "c6"].includes(c.id)) fail(c.offline === true && c.options?.length === 1 && c.answer === 0, "找一找需单项家庭自述确认，不能改为屏幕评分");
  }
  for (const id of ["c1", "c2", "c3", "c4", "c5", "c6"])
    fail(coids.has(id), `合作活动缺少固定任务 ${id}`);
  return errors;
}
