import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build, transform } from "esbuild";
import { checkFamily, generateFamily, releaseErrors } from "./family-content.mjs";
import { bundleMiniProgram } from "./mini-bundle.mjs";
import { packageLayout, packageSizes } from "./package-layout.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
process.chdir(root);
const source = join(root, "miniprogram", "src");
const production = process.argv.includes("--production");
const outArgIdx = process.argv.indexOf("--out");
const outDir = resolve(
  root,
  outArgIdx !== -1 && process.argv[outArgIdx + 1]
    ? process.argv[outArgIdx + 1]
    : "artifacts/v020-lean-20261212/dist",
);

checkFamily();
let reviewed = false;
if (production) {
  const approvalPath = join(root, "content/family-approval.local.json");
  const approval = existsSync(approvalPath) ? JSON.parse(readFileSync(approvalPath, "utf8")) : null;
  const errs = releaseErrors(approval);
  if (errs.length) throw Error(errs.join("\n"));
  reviewed = true;
}
generateFamily();

// Map every lean page cleanly under pages/ (0 subpackages, 100% offline on first launch).
const routeMap = [
  { dst: "pages/family-home/family-home", src: "pages/family-home/family-home" },
  { dst: "pages/family-mine/family-mine", src: "pages/family-mine/family-mine" },
  { dst: "pages/family-adult/family-adult", src: "pages/family-adult/family-adult" },
  { dst: "pages/family-team/family-team", src: "pages/family-team/family-team" },
  { dst: "pages/family-evidence/family-evidence", src: "pages/family-evidence/family-evidence" },
  { dst: "pages/family-idiom/family-idiom", src: "subpackages/idiom-press/play/play" },
  { dst: "pages/family-atlas/family-atlas", src: "subpackages/idiom-press/atlas/atlas" },
];
const leanPages = routeMap.map((r) => r.dst);

const baseApp = JSON.parse(readFileSync(join(source, "app.json"), "utf8"));
const leanSubPackages = [
  { root: "subpackages/play-lab", pages: ["solitaire/solitaire", "lever/lever", "shadow/shadow"] },
];
const leanApp = {
  pages: leanPages,
  window: baseApp.window,
  style: baseApp.style,
  sitemapLocation: baseApp.sitemapLocation,
  tabBar: baseApp.tabBar,
  subPackages: leanSubPackages,
};

const layout = packageLayout(leanApp);
for (const r of routeMap) {
  for (const ext of [".ts", ".wxml", ".wxss"]) {
    statSync(join(source, r.src + ext));
  }
}
for (const p of layout.filter((g) => g.root)) {
  for (const route of p.routes) {
    for (const ext of [".ts", ".wxml", ".wxss"]) {
      statSync(join(source, route + ext));
    }
  }
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

writeFileSync(join(outDir, "app.json"), JSON.stringify(leanApp, null, 2) + "\n");
cpSync(join(source, "app.wxss"), join(outDir, "app.wxss"));

// Copy required static assets (tabBar + mood-radio + idiom-press + family-audio)
const assetCopies = [
  ["assets/home.png", "assets/home.png"],
  ["assets/home-active.png", "assets/home-active.png"],
  ["assets/mine.png", "assets/mine.png"],
  ["assets/mine-active.png", "assets/mine-active.png"],
  ["assets/family-audio/melody.wav", "assets/family-audio/melody.wav"],
  ["assets/family-audio/clap.wav", "assets/family-audio/clap.wav"],
  ["assets/family-audio/wave.wav", "assets/family-audio/wave.wav"],
  ["assets/family-audio/palms.wav", "assets/family-audio/palms.wav"],
  ["assets/family-audio/rights.json", "assets/family-audio/rights.json"],
  ["assets/mood-radio/radio-shell.png", "assets/mood-radio/radio-shell.png"],
  ["assets/mood-radio/radio-knob.png", "assets/mood-radio/radio-knob.png"],
  ["assets/mood-radio/radio-goodnight.png", "assets/mood-radio/radio-goodnight.png"],
  ["assets/mood-radio/sky-sun.png", "assets/mood-radio/sky-sun.png"],
  ["assets/mood-radio/sky-cloud.png", "assets/mood-radio/sky-cloud.png"],
  ["assets/mood-radio/sky-rain.png", "assets/mood-radio/sky-rain.png"],
  ["assets/mood-radio/sky-wind.png", "assets/mood-radio/sky-wind.png"],
  ["assets/mood-radio/scene-home.png", "assets/mood-radio/scene-home.png"],
  ["assets/mood-radio/scene-out.png", "assets/mood-radio/scene-out.png"],
  ["assets/mood-radio/scene-friend.png", "assets/mood-radio/scene-friend.png"],
  ["assets/mood-radio/home-book.png", "assets/mood-radio/home-book.png"],
  ["assets/mood-radio/home-toys.png", "assets/mood-radio/home-toys.png"],
  ["assets/mood-radio/home-idiom.png", "assets/mood-radio/home-idiom.png"],
  ["assets/mood-radio/home-atlas.png", "assets/mood-radio/home-atlas.png"],
  ["assets/mood-radio/home-train.png", "assets/mood-radio/home-train.png"],
  ["assets/mood-radio/home-lever.png", "assets/mood-radio/home-lever.png"],
  ["assets/mood-radio/home-shadow.png", "assets/mood-radio/home-shadow.png"],
  ["assets/mood-radio/rights.json", "assets/mood-radio/rights.json"],
  ["subpackages/idiom-press/assets/seal-set.png", "assets/idiom-press/seal-set.png"],
  ["subpackages/idiom-press/assets/atlas-compass.png", "assets/idiom-press/atlas-compass.png"],
  ["subpackages/idiom-press/assets/inkpad.png", "assets/idiom-press/inkpad.png"],
  ["subpackages/idiom-press/assets/hall-science.png", "assets/idiom-press/hall-science.png"],
  ["subpackages/idiom-press/assets/hall-culture.png", "assets/idiom-press/hall-culture.png"],
  ["subpackages/idiom-press/assets/stamp-mascot.png", "assets/idiom-press/stamp-mascot.png"],
  ["subpackages/idiom-press/assets/rights.json", "assets/idiom-press/rights.json"],
];
for (const [srcRel, dstRel] of assetCopies) {
  const srcFile = join(source, srcRel);
  const dstFile = join(outDir, dstRel);
  mkdirSync(dirname(dstFile), { recursive: true });
  cpSync(srcFile, dstFile);
}

// Copy WXML / WXSS / JSON for all 7 lean main pages (rewriting idiom-press asset prefix cleanly)
for (const r of routeMap) {
  for (const ext of [".wxml", ".wxss", ".json"]) {
    const srcFile = join(source, r.src + ext);
    if (!existsSync(srcFile)) continue;
    const dstFile = join(outDir, r.dst + ext);
    mkdirSync(dirname(dstFile), { recursive: true });
    if (ext === ".wxml" && r.src.startsWith("subpackages/idiom-press/")) {
      const content = readFileSync(srcFile, "utf8").replaceAll("/subpackages/idiom-press/assets/", "/assets/idiom-press/");
      writeFileSync(dstFile, content, "utf8");
    } else {
      cpSync(srcFile, dstFile);
    }
  }
}

// Bundle all 7 entry points + app + family-runtime directly into main package under pages/
const define = {
  __EVENTS_ENDPOINT__: '""',
  __FAMILY_REVIEWED__: JSON.stringify(reviewed),
  __LEAN_LAUNCH__: "true",
};
const entryPoints = {
  app: join(source, "app.ts"),
  "lib/family-runtime": join(source, "lib/family-runtime.ts"),
  ...Object.fromEntries(routeMap.map((r) => [r.dst, join(source, r.src + ".ts")])),
};

const result = await build({
  entryPoints,
  outdir: outDir,
  define,
  bundle: true,
  splitting: true,
  format: "esm",
  chunkNames: "shared/[name]-[hash]",
  platform: "browser",
  target: "es2018",
  charset: "utf8",
  minify: true,
  write: false,
  logLevel: "silent",
});

for (const file of result.outputFiles) {
  const converted = await transform(file.text, {
    format: "cjs",
    target: "es2018",
    charset: "utf8",
    minify: true,
    sourcefile: file.path,
  });
  mkdirSync(dirname(file.path), { recursive: true });
  writeFileSync(file.path, converted.code);
}

// Copy templates/assets and bundle subpackages (play-lab) cleanly via approved main facade bridge
const mainOutputs = new Set(result.outputFiles.map((f) => resolve(f.path)));
for (const p of layout.filter((g) => g.root)) {
  for (const route of p.routes) {
    for (const ext of [".wxml", ".wxss", ".json"]) {
      const srcFile = join(source, route + ext);
      if (!existsSync(srcFile)) continue;
      const dstFile = join(outDir, route + ext);
      mkdirSync(dirname(dstFile), { recursive: true });
      cpSync(srcFile, dstFile);
    }
  }
  const subAssetsDir = join(source, p.root, "assets");
  if (existsSync(subAssetsDir)) {
    cpSync(subAssetsDir, join(outDir, p.root, "assets"), { recursive: true });
  }
  const bundled = await bundleMiniProgram({
    entryPoints: p.routes.map((route) => join(source, route + ".ts")),
    outbase: join(source, p.root),
    outdir: join(outDir, p.root),
    define,
    bridge: {
      source: join(source, "lib/family-runtime.ts"),
      target: join(outDir, "lib/family-runtime.js"),
      mainLib: join(source, "lib"),
      mainOutputs,
    },
  });
  for (const file of bundled.files) {
    mkdirSync(dirname(file.path), { recursive: true });
    writeFileSync(file.path, file.contents);
  }
}

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const p = join(dir, entry.name);
    return entry.isDirectory() ? walk(p) : [p];
  });

const allFiles = walk(outDir).sort();
const entries = allFiles.map((abs) => {
  const bytes = readFileSync(abs);
  return {
    path: relative(outDir, abs),
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
});

const report = packageSizes(
  entries.map((e) => ({ path: e.path, bytes: e.bytes })),
  layout,
);
const manifest = {
  mode: production ? "v1.0.0-lean-production" : "v1.0.0-lean-draft",
  leanLaunch: true,
  reviewed,
  pages: leanPages,
  subPackages: leanSubPackages,
  packages: report.packages,
  totalBytes: report.total,
  mainLimit: report.packages[0].limit,
  remainingBytes: report.packages[0].remaining,
  fileCount: entries.length,
  distHash: createHash("sha256").update(JSON.stringify(entries)).digest("hex"),
  files: entries,
};
writeFileSync(
  join(outDir, "..", "lean-manifest.json"),
  JSON.stringify(manifest, null, 2) + "\n",
);
for (const pkg of report.packages) {
  console.log(
    `v0.6.0 lean package ${pkg.root || "main"}: ${pkg.bytes} / ${pkg.limit} bytes (remaining ${pkg.remaining} bytes)`,
  );
}
console.log(
  `v0.6.0 lean ${production ? "production" : "draft"} built: ${entries.length} files, total ${report.total} / ${report.totalLimit} bytes, ${leanSubPackages.length} subpackage(s)`,
);
console.log(`distHash: ${manifest.distHash}`);
