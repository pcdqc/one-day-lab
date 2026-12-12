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
import { bundleMiniProgram } from "./mini-bundle.mjs";
import { checkFamily, generateFamily, requireFamilyApproval } from "./family-content.mjs";
import { packageLayout, packageSizes } from "./package-layout.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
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
const reviewed = production ? requireFamilyApproval() : false;
generateFamily();

const leanPages = [
  "pages/family-home/family-home",
  "pages/family-mine/family-mine",
  "pages/family-adult/family-adult",
  "pages/family-team/family-team",
  "pages/family-evidence/family-evidence",
];

const baseApp = JSON.parse(readFileSync(join(source, "app.json"), "utf8"));
const leanApp = {
  pages: leanPages,
  window: baseApp.window,
  style: baseApp.style,
  sitemapLocation: baseApp.sitemapLocation,
  tabBar: baseApp.tabBar,
  subPackages: [],
};

const layout = packageLayout(leanApp);
for (const route of leanPages) {
  for (const ext of [".ts", ".wxml", ".wxss"]) {
    statSync(join(source, route + ext));
  }
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

// Write lean app.json & app.wxss
writeFileSync(join(outDir, "app.json"), JSON.stringify(leanApp, null, 2) + "\n");
cpSync(join(source, "app.wxss"), join(outDir, "app.wxss"));

// Copy required static assets (tabBar icons + mood-radio illustrations + family-audio)
const staticAssets = [
  "assets/home.png",
  "assets/home-active.png",
  "assets/mine.png",
  "assets/mine-active.png",
  "assets/family-audio/melody.wav",
  "assets/family-audio/clap.wav",
  "assets/family-audio/wave.wav",
  "assets/family-audio/palms.wav",
  "assets/family-audio/rights.json",
  "assets/mood-radio/radio-shell.png",
  "assets/mood-radio/radio-knob.png",
  "assets/mood-radio/radio-goodnight.png",
  "assets/mood-radio/sky-sun.png",
  "assets/mood-radio/sky-cloud.png",
  "assets/mood-radio/sky-rain.png",
  "assets/mood-radio/sky-wind.png",
  "assets/mood-radio/scene-home.png",
  "assets/mood-radio/scene-out.png",
  "assets/mood-radio/scene-friend.png",
  "assets/mood-radio/home-book.png",
  "assets/mood-radio/home-toys.png",
  "assets/mood-radio/rights.json",
];
for (const rel of staticAssets) {
  const srcFile = join(source, rel);
  const dstFile = join(outDir, rel);
  mkdirSync(dirname(dstFile), { recursive: true });
  cpSync(srcFile, dstFile);
}

// Copy WXML / WXSS / JSON for the 5 lean pages
for (const route of leanPages) {
  for (const ext of [".wxml", ".wxss", ".json"]) {
    const srcFile = join(source, route + ext);
    if (!existsSync(srcFile)) continue;
    const dstFile = join(outDir, route + ext);
    mkdirSync(dirname(dstFile), { recursive: true });
    cpSync(srcFile, dstFile);
  }
}

// Bundle JS with __LEAN_LAUNCH__ = true
const define = {
  __EVENTS_ENDPOINT__: '""',
  __FAMILY_REVIEWED__: JSON.stringify(reviewed),
  __LEAN_LAUNCH__: "true",
};
const main = await bundleMiniProgram({
  entryPoints: [
    join(source, "app.ts"),
    ...leanPages.map((route) => join(source, route + ".ts")),
    join(source, "lib/family-runtime.ts"),
  ],
  outbase: source,
  outdir: outDir,
  define,
});
for (const file of main.files) {
  mkdirSync(dirname(file.path), { recursive: true });
  writeFileSync(file.path, file.contents);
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
  mode: production ? "v0.2.0-lean-production" : "v0.2.0-lean-draft",
  leanLaunch: true,
  reviewed,
  pages: leanPages,
  subPackages: [],
  totalBytes: report.total,
  mainLimit: report.packages[0].limit,
  remainingBytes: report.packages[0].remaining,
  fileCount: entries.length,
  distHash: createHash("sha256").update(JSON.stringify(entries)).digest("hex"),
  files: entries,
};

const manifestPath = join(dirname(outDir), "v020-lean-manifest.json");
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(
  `v0.2.0 lean ${production ? "production" : "draft"} built: ${entries.length} files, ${report.total} / ${report.packages[0].limit} bytes (remaining ${report.packages[0].remaining} bytes), 0 game subpackages`,
);
console.log(`distHash: ${manifest.distHash}`);
