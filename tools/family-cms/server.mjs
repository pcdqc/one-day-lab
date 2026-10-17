import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { loadFamily } from "../../scripts/family-content.mjs";
const root = fileURLToPath(new URL("../../", import.meta.url));
const routes = {
  "/": ["tools/family-cms/index.html", "text/html; charset=utf-8"],
  "/app.js": ["tools/family-cms/app.js", "text/javascript; charset=utf-8"],
  "/review-queue.mjs": ["tools/family-cms/review-queue.mjs", "text/javascript; charset=utf-8"],
  "/story-editor.mjs": ["tools/family-cms/story-editor.mjs", "text/javascript; charset=utf-8"],
  "/coverage.mjs": ["tools/family-cms/coverage.mjs", "text/javascript; charset=utf-8"],
  "/changes-view.mjs": ["tools/family-cms/changes-view.mjs", "text/javascript; charset=utf-8"],
  "/family-changes.mjs": ["scripts/family-changes.mjs", "text/javascript; charset=utf-8"],
  "/family-changes-budget.mjs": ["scripts/family-changes-budget.mjs", "text/javascript; charset=utf-8"],
  "/style.css": ["tools/family-cms/style.css", "text/css; charset=utf-8"],
  "/packages/family/src/story.mjs": ["packages/family/src/story.mjs", "text/javascript; charset=utf-8"],
  "/schema.mjs": [
    "scripts/family-schema.mjs",
    "text/javascript; charset=utf-8",
  ],
  "/family-schema.mjs": ["scripts/family-schema.mjs", "text/javascript; charset=utf-8"],
  "/family-library.mjs": ["scripts/family-library.mjs", "text/javascript; charset=utf-8"],
  "/library.json": ["content/family/library.json", "application/json; charset=utf-8"],
};
export function makeServer() {
  return createServer(async (req, res) => {
    const host = req.headers.host ?? "";
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) {
      res.writeHead(403);
      res.end("Local access only");
      return;
    }
    const path = new URL(req.url, "http://127.0.0.1").pathname;
    const projected = path === "/catalog.json" || path === "/sources.json";
    const route = routes[path];
    if (req.method !== "GET" || (!route && !projected)) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    try {
      const body = projected ? JSON.stringify(loadFamily()[path === "/catalog.json" ? "catalog" : "sources"]) : await readFile(root + route[0]);
      res.writeHead(200, {
        "Content-Type": projected ? "application/json; charset=utf-8" : route[1],
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      });
      res.end(body);
    } catch {
      res.writeHead(500);
      res.end("Unable to read local content");
    }
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.FAMILY_CMS_PORT ?? 4177);
  if (!Number.isInteger(port) || port < 1024 || port > 65535)
    throw Error("Invalid port");
  makeServer().listen(port, "127.0.0.1", () =>
    console.log(
      `Family CMS: http://127.0.0.1:${port} (local drafts; export JSON then validate/import with CLI)`,
    ),
  );
}
