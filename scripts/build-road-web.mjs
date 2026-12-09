import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import path from "node:path";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const images = {};
for (const name of [
  "toy-environment.jpg",
  ...[
    "rabbit",
    "grandma",
    "rabbit-house",
    "grandma-house",
    "terrain",
    "piece",
    "garden",
    "sign",
    "truck",
  ].map((x) => "toy-" + x + ".png"),
]) {
  const bytes = await readFile(
    "miniprogram/src/subpackages/road-delivery/assets/" + name,
  );
  images[name] =
    "data:image/" +
    (name.endsWith(".jpg") ? "jpeg" : "png") +
    ";base64," +
    bytes.toString("base64");
}
const js = await build({
  entryPoints: ["distribution/road/web/play.ts"],
  bundle: true,
  write: false,
  format: "iife",
  target: "es2020",
  charset: "utf8",
  minify: true,
  metafile: true,
  define: { ROAD_IMAGES: JSON.stringify(images) },
});
const inputs = Object.keys(js.metafile.inputs);
const allowed = new Set([
  "<define:ROAD_IMAGES>",
  "distribution/road/web/play.ts",
  "distribution/road/session.ts",
  "packages/family/src/budget.ts",
  "packages/family/road-delivery.ts",
  "packages/family/road-delivery-levels.ts",
  ...["scene", "art", "surface"].map(
    (x) => "miniprogram/src/subpackages/road-delivery/play/" + x + ".ts",
  ),
]);
if (inputs.some((p) => !allowed.has(p)))
  throw Error(
    "Unexpected browser dependency: " +
      inputs.filter((p) => !allowed.has(p)).join(", "),
  );
const template = await readFile("distribution/road/web/index.html", "utf8");
const html = template.replace("/*ROAD_SCRIPT*/", () =>
  js.outputFiles[0].text.replace(/<\/script/gi, "<\\/script"),
);
const sha256 = createHash("sha256").update(html).digest("hex");
const dir = path.resolve(
  "artifacts/gamehouse-neon-distribution-20261203",
  "web-" + sha256.slice(0, 12),
);
await mkdir(dir, { recursive: true });
const file = path.join(dir, "index.html");
try {
  await writeFile(file, html, { flag: "wx" });
} catch (error) {
  if (error.code !== "EEXIST" || (await readFile(file, "utf8")) !== html)
    throw error;
}
console.log(file);
