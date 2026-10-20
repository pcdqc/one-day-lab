import { createHash } from "node:crypto";
import {
  cpSync,
  mkdirSync,
  readdirSync,
  rmSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { packageLayout, packageSizes } from "./package-layout.mjs";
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
const app = JSON.parse(readFileSync(join(source, "app.json"), "utf8"));
const layout = packageLayout(app);
const routes = layout.flatMap(p => p.routes);
for (const route of routes) for (const ext of [".ts", ".wxml", ".wxss"]) statSync(join(source, route + ext));
const files = walk(source).filter(file => {
  const name = relative(source, file);
  const owner = layout.find(p => p.root && name.startsWith(p.root + "/"));
  if (owner) return owner.routes.some(route => name.startsWith(route + ".")) || name.startsWith(owner.root + "/assets/");
  return !name.startsWith("pages/") || app.pages.some(route => name.startsWith(route + "."));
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
const define = { __EVENTS_ENDPOINT__: JSON.stringify(eventsEndpoint), __FAMILY_REVIEWED__: JSON.stringify(reviewed) };
const main = await bundleMiniProgram({ entryPoints: [join(source, 'app.ts'), ...app.pages.map(route => join(source, route + '.ts')), join(source, 'lib/family-runtime.ts')], outbase: source, outdir: output, define });
const mainOutputs = new Set(main.files.map(f => resolve(f.path)));
const allBundles = [main];
for (const p of layout.filter(p => p.root)) allBundles.push(await bundleMiniProgram({
  entryPoints: p.routes.map(route => join(source, route + '.ts')), outbase: join(source, p.root), outdir: join(output, p.root), define,
  bridge: { source: join(source, 'lib/family-runtime.ts'), target: join(output, 'lib/family-runtime.js'), mainLib: join(source, 'lib'), mainOutputs },
}));
for (const bundled of allBundles) for (const file of bundled.files) {
  mkdirSync(dirname(file.path), { recursive: true }); writeFileSync(file.path, file.contents);
}
const resourceRoot = join(root, 'resources/gamehouse/theatre-r1');
const resourceManifest = JSON.parse(readFileSync(join(resourceRoot, 'manifest.json'), 'utf8'));
if (resourceManifest.packageRoot !== 'subpackages/theatre' || resourceManifest.remote.enabled !== false || resourceManifest.remote.baseUrl !== null) throw Error('Remote assets are not configured');
for (const asset of resourceManifest.files) {
  if (!/^[a-z0-9-]+\.svg$/.test(asset.path) || asset.type !== 'image/svg+xml') throw Error('Unexpected published asset');
  const bytes = readFileSync(join(resourceRoot, asset.path));
  if (bytes.length !== asset.bytes || createHash('sha256').update(bytes).digest('hex') !== asset.sha256 || /<script|<foreignObject|\bon[a-z]+\s*=|(?:href|src)\s*=/i.test(bytes.toString())) throw Error('Asset integrity/type check failed');
  const target = join(output, resourceManifest.packageRoot, 'assets', asset.path); mkdirSync(dirname(target), { recursive: true }); writeFileSync(target, bytes);
}
const report = packageSizes(walk(output).map(file => ({ path: relative(output, file), bytes: statSync(file).size })), layout);
for (const p of report.packages) console.log(`Family package ${p.root || 'main'}: ${p.bytes} / ${p.limit} bytes; remaining ${p.remaining}`);
console.log(`Family ${production ? 'production' : 'draft'} package total: ${report.total} / ${report.totalLimit} bytes`);
