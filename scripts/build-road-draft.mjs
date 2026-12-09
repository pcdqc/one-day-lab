import { createHash } from "node:crypto";
import {
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  rename,
  rm,
  readdir,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundleMiniProgram } from "./mini-bundle.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
process.chdir(root);
const drafts = path.resolve("artifacts/gamehouse-neon-distribution-20261203");
await mkdir(drafts, { recursive: true });
const staging = await mkdtemp(path.join(drafts, ".road-build-"));
const output = path.join(staging, "wechat");
const native = "miniprogram/src/subpackages/road-delivery";
const single = "distribution/road/wechat";
const road = "subpackages/road-delivery";
const home = "pages/family-home/family-home";
const assets = [
  "brand-umbrella.svg",
  ...["ES", "EW", "NE", "NS", "SW", "WN"].map((p) => "road-" + p + ".svg"),
  "toy-environment.jpg",
  ...[
    "garden",
    "grandma-avatar",
    "grandma-house",
    "grandma",
    "piece",
    "rabbit-avatar",
    "rabbit-house",
    "rabbit",
    "sign",
    "terrain",
    "truck",
  ].map((p) => "toy-" + p + ".png"),
];
const entries = [];
async function emit(name, bytes) {
  const target = path.join(output, name);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, bytes);
  entries.push({
    path: name,
    bytes: Buffer.byteLength(bytes),
    sha256: createHash("sha256").update(bytes).digest("hex"),
  });
}
try {
  const main = await bundleMiniProgram({
    entryPoints: ["app", "runtime", home].map((p) =>
      path.resolve(single, p + ".ts"),
    ),
    outbase: path.resolve(single),
    outdir: output,
    define: {},
  });
  const sub = await bundleMiniProgram({
    entryPoints: [path.resolve(native, "play/play.ts")],
    outbase: path.resolve(native),
    outdir: path.join(output, road),
    define: {},
    bridge: {
      source: path.resolve("miniprogram/src/lib/family-runtime.ts"),
      target: path.join(output, "runtime.js"),
      mainOutputs: new Set(main.files.map((f) => f.path)),
      mainLib: path.resolve("miniprogram/src/lib"),
    },
  });
  const allowed = new Set([
    "packages/family/road-delivery.ts",
    "packages/family/road-delivery-levels.ts",
    "packages/family/src/budget.ts",
    "distribution/road/session.ts",
    ...["app", "runtime", home].map((p) => single + "/" + p + ".ts"),
    ...["play", "art", "surface", "scene", "presentation"].map(
      (p) => native + "/play/" + p + ".ts",
    ),
  ]);
  const inputs = [
    ...Object.keys(main.metafile.inputs),
    ...Object.keys(sub.metafile.inputs),
  ].sort();
  for (const input of inputs)
    if (!allowed.has(input)) throw Error("Unexpected bundled input: " + input);
  for (const file of [...main.files, ...sub.files])
    await emit(path.relative(output, file.path), file.contents);
  for (const name of ["app.json", home + ".wxss", home + ".wxml"])
    await emit(name, await readFile(path.join(single, name)));
  for (const name of [
    "play/play.wxml",
    "play/play.wxss",
    "play/play.json",
    ...assets.map((a) => "assets/" + a),
  ])
    await emit(road + "/" + name, await readFile(path.join(native, name)));
  entries.sort((a, b) => a.path.localeCompare(b.path, "en"));
  const hash = createHash("sha256")
    .update(JSON.stringify(entries))
    .digest("hex");
  await writeFile(
    path.join(staging, "manifest.json"),
    JSON.stringify({ draft: true, hash, inputs, entries }, null, 2) + "\n",
  );
  const final = path.join(drafts, "wechat-" + hash.slice(0, 12));
  try {
    await rename(staging, final);
  } catch (error) {
    if (!["ENOTEMPTY", "EEXIST"].includes(error.code)) throw error;
    // Keep prior output immutable and refuse to reuse damaged or augmented packages.
    const paths = (
      await readdir(path.join(final, "wechat"), {
        recursive: true,
        withFileTypes: true,
      })
    ).filter((p) => !p.isDirectory());
    if (paths.length !== entries.length)
      throw Error("Existing draft contents differ");
    for (const entry of entries) {
      if (
        !(await readFile(path.join(final, "wechat", entry.path))).equals(
          await readFile(path.join(output, entry.path)),
        )
      )
        throw Error("Existing draft differs: " + entry.path);
    }
    if (
      !(await readFile(path.join(final, "manifest.json"))).equals(
        await readFile(path.join(staging, "manifest.json")),
      )
    )
      throw Error("Existing draft manifest differs");
  }
  console.log(final);
} finally {
  await rm(staging, { recursive: true, force: true });
}
