import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, relative } from "node:path";
import { createHash } from "node:crypto";
import { validateFamily } from "./family-schema.mjs";
import { projectLibrary, validateLibrary } from "./family-library.mjs";
import { importLibrary } from "./family-import.mjs";
export const root = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
export function loadFamily() {
  return projectLibrary(loadLibrary());
}
export function loadLibrary() {
  return read("content/family/library.json");
}
export function checkFamily() {
  const libraryErrors = validateLibrary(loadLibrary());
  if (libraryErrors.length) throw Error(libraryErrors.join("\n"));
  const { catalog, sources } = loadFamily();
  const errors = validateFamily(catalog, sources);
  if (errors.length) throw Error(errors.join("\n"));
  return catalog;
}
export function generateFamily() {
  checkFamily();
  const path = join(root, "miniprogram/src/lib/family-publication.json");
  const body = JSON.stringify(loadFamily(), null, 2) + "\n";
  mkdirSync(join(root, "miniprogram/src/lib"), { recursive: true });
  if (!existsSync(path) || readFileSync(path, "utf8") !== body) writeFileSync(path, body);
}
const walk = (p) =>
  existsSync(p)
    ? readdirSync(p, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(join(p, e.name)) : [join(p, e.name)],
      )
    : [];
export function manifest() {
  const paths = [
    "content/family/library.json",
    "packages/family",
    "miniprogram/src/lib/family.ts",
    "miniprogram/src/lib/avatar.ts",
    "miniprogram/src/lib/family-runtime.ts",
    "miniprogram/src/subpackages",
    "resources/gamehouse",
    "scripts/package-layout.mjs",
    "miniprogram/src/assets",
    ...readdirSync(join(root, "miniprogram/src/pages"))
      .filter((n) => n.startsWith("family-"))
      .map((n) => `miniprogram/src/pages/${n}`),
    "miniprogram/src/app.json",
    "miniprogram/src/app.ts",
    "miniprogram/src/app.wxss",
    "scripts/build.mjs",
    "scripts/generate-family-audio.mjs",
    "scripts/generate-snack-audio.mjs",
    "scripts/mini-bundle.mjs",
    "scripts/family-content.mjs",
    "scripts/family-schema.mjs",
    "scripts/family-library.mjs",
    "scripts/family-import.mjs",
    "scripts/family-review.mjs",
    "scripts/family-changes.mjs",
    "scripts/family-changes-budget.mjs",
    "scripts/family-changes-cli.mjs",
    "tools/family-cms",
    "package.json",
    "package-lock.json",
  ];
  const files = paths
    .flatMap((p) => {
      const abs = join(root, p);
      if (!existsSync(abs)) throw Error(`Missing manifest input: ${p}`);
      try {
        readFileSync(abs);
        return [abs];
      } catch {
        return walk(abs);
      }
    })
    .sort();
  const entries = files.map((p) => ({
    path: relative(root, p),
    sha256: createHash("sha256").update(readFileSync(p)).digest("hex"),
  }));
  return {
    version: loadFamily().catalog.version,
    hash: createHash("sha256").update(JSON.stringify(entries)).digest("hex"),
    files: entries,
  };
}
export function releaseErrors(
  approval,
  packet = manifest(),
  editor = loadFamily().catalog.editor,
  now = Date.now(),
) {
  const e = [];
  if (!approval || typeof approval !== "object")
    return ["缺少亲子内容独立真人签收"];
  if (approval.hash !== packet.hash || approval.version !== packet.version)
    e.push("亲子内容、来源或规则已变化，旧签收失效");
  if (
    typeof approval.reviewer !== "string" ||
    !approval.reviewer.trim() ||
    approval.reviewer.trim().toLowerCase() === editor.trim().toLowerCase()
  )
    e.push("需要与编辑者不同的具名真人审核人");
  const t = Date.parse(approval.reviewedAt);
  if (
    !Number.isFinite(t) ||
    t > now ||
    new Date(t).toISOString() !== approval.reviewedAt
  )
    e.push("签收时间无效");
  if (
    approval.sourcesChecked !== true ||
    approval.rightsChecked !== true ||
    approval.ageSafetyChecked !== true
  )
    e.push("来源、权利和适龄边界未签收");
  return e;
}
export function appIdErrors(appId) {
  return typeof appId === "string" && /^wx[0-9a-f]{16}$/.test(appId)
    ? []
    : ["需要有效的非游客 AppID（仅在本机配置）"];
}
export function requireFamilyApproval() {
  checkFamily();
  const path = join(root, "content/family-approval.local.json");
  const a = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
  const approvalErrors = releaseErrors(a);
  if (approvalErrors.length) throw Error(approvalErrors.join("\n"));
  const e = appIdErrors(read("project.config.json").appid);
  if (e.length) throw Error(e.join("\n"));
  return true;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const cmd = process.argv[2];
  if (cmd === "generate") {
    generateFamily();
    console.log("Generated offline family publication from canonical library");
  } else if (cmd === "check") {
    const c = checkFamily();
    console.log(
      `family draft v${c.version}: ${c.units.length} units, ${c.stories.length} stories, ${c.coop.length} cooperative tasks`,
    );
  } else if (cmd === "packet") {
    checkFamily();
    console.log(
      JSON.stringify(
        {
          ...manifest(),
          reviewer: "",
          reviewedAt: "",
          sourcesChecked: false,
          rightsChecked: false,
          ageSafetyChecked: false,
        },
        null,
        2,
      ),
    );
  } else if (cmd === "release") {
    requireFamilyApproval();
    console.log("亲子内容精确签收通过；平台类目与真机体验仍需独立核验");
  } else if (cmd === "import") {
    const f = process.argv[3];
    if (!f) throw Error("Provide draft JSON path");
    const imported = importLibrary(f, join(root, "content/family/library.json"));
    console.log(
      "Imported new draft; previous signature is invalid. Review git diff before commit.",
    );
    console.log(`来源待复核 ${imported.knowledge.filter(k => k.verification !== 'source-checked').length} 条；修改已有知识或来源会清除旧核对记录。请重载本次仓库修订，复核后单独更新核对记录。`);
  } else throw Error("Use check|generate|packet|release|import");
}
