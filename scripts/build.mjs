import { cpSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("..", import.meta.url));
const source = join(root, "miniprogram", "src");
const output = join(root, "miniprogram", "dist");
const eventsEndpoint = process.env.EVENTS_ENDPOINT ?? "";
if (eventsEndpoint && !/^https:\/\/[^/]+$/.test(eventsEndpoint)) throw new Error("EVENTS_ENDPOINT must be an HTTPS origin without a path");
const walk = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  const path = join(directory, entry.name);
  return entry.isDirectory() ? walk(path) : [path];
});
rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });
const files = walk(source);
for (const file of files.filter((path) => !path.endsWith(".ts"))) {
  const target = join(output, file.slice(source.length + 1));
  mkdirSync(dirname(target), { recursive: true });
  cpSync(file, target);
}
await build({
  entryPoints: files.filter((path) => path.endsWith(".ts") && (path.endsWith("app.ts") || path.includes(`${join("pages", "")}`))),
  outbase: source,
  outdir: output,
  bundle: true,
  format: "cjs",
  platform: "browser",
  target: "es2018",
  minify: false,
  define: { __EVENTS_ENDPOINT__: JSON.stringify(eventsEndpoint) },
  logLevel: "info"
});
