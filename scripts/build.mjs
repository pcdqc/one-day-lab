import {
  cpSync,
  mkdirSync,
  readdirSync,
  rmSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { bundleMiniProgram } from "./mini-bundle.mjs";

import { checkFamily, requireFamilyApproval, generateFamily } from "./family-content.mjs";
checkFamily();
const production = process.argv.includes("--production");
const reviewed = production ? requireFamilyApproval() : false;
generateFamily();
const root = fileURLToPath(new URL("..", import.meta.url));
const source = join(root, "miniprogram", "src");
const output = join(root, "miniprogram", "dist");
const eventsEndpoint = process.env.EVENTS_ENDPOINT ?? "";
if (eventsEndpoint && !/^https:\/\/[^/]+$/.test(eventsEndpoint))
  throw new Error("EVENTS_ENDPOINT must be an HTTPS origin without a path");
const walk = (directory) =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });
const routes = JSON.parse(readFileSync(join(source, "app.json"), "utf8")).pages;
const files = walk(source).filter((file) => {
  const relative = file.slice(source.length + 1);
  return (
    !relative.startsWith("pages/") ||
    routes.some((route) => relative.startsWith(route + "."))
  );
});
const audioDirectory = join(source, "assets/family-audio");
const audioFiles = walk(audioDirectory);
const audioNames = new Set(["melody.wav", "clap.wav", "wave.wav", "palms.wav", "rights.json"]);
if (audioFiles.length !== audioNames.size || audioFiles.some(file => !audioNames.has(file.slice(audioDirectory.length + 1))))
  throw Error("Family audio assets must match the reviewed four WAVs and rights record");
const audioBytes = audioFiles.filter(file => file.endsWith(".wav")).reduce((total, file) => total + statSync(file).size, 0);
if (audioBytes > 128 * 1024) throw Error(`Family audio ${audioBytes} bytes exceeds 128 KiB budget`);
const snackDirectory = join(source, "assets/snack-audio");
const snackNames = new Set(["a", "s", "aa", "as", "sa", "ss", "aaa", "aas", "asa", "ass", "saa", "sas", "ssa", "sss"].map(key => key + ".wav"));
snackNames.add("rights.json");
const snackFiles = walk(snackDirectory);
if (snackFiles.length !== snackNames.size || snackFiles.some(file => !snackNames.has(file.slice(snackDirectory.length + 1))))
  throw Error("Snack audio assets must match the reviewed fourteen phrases and rights record");
const snackBytes = snackFiles.filter(file => file.endsWith(".wav")).reduce((total, file) => total + statSync(file).size, 0);
if (snackBytes > 192 * 1024 || snackBytes + audioBytes > 320 * 1024)
  throw Error(`Snack audio ${snackBytes} bytes exceeds the 192 KiB/combined 320 KiB budgets`);
for (const file of files.filter((path) => !path.endsWith(".ts") && path !== join(source, "lib/family-publication.json"))) {
  const target = join(output, file.slice(source.length + 1));
  mkdirSync(dirname(target), { recursive: true });
  cpSync(file, target);
}
const bundled = await bundleMiniProgram({
  entryPoints: files.filter(
    (path) =>
      path.endsWith(".ts") &&
      (path.endsWith("app.ts") || path.includes(`${join("pages", "")}`)),
  ),
  outbase: source,
  outdir: output,
  define: {
    __EVENTS_ENDPOINT__: JSON.stringify(eventsEndpoint),
    __FAMILY_REVIEWED__: JSON.stringify(reviewed),
  },
});
for (const file of bundled.files) {
  mkdirSync(dirname(file.path), { recursive: true });
  writeFileSync(file.path, file.contents);
}

const bytes = walk(output).reduce((sum, file) => sum + statSync(file).size, 0);
if (bytes > 1.5 * 1024 * 1024)
  throw Error(`Family package ${bytes} bytes exceeds 1.5 MiB project budget`);
console.log(
  `Family ${production ? "production" : "draft"} package: ${bytes} bytes`,
);
