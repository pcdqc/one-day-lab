import { createServer } from "node:http";
import { appendFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

const ALLOWED_EVENTS = new Set(["scenario_start", "checkpoint_complete", "run_complete", "action_saved"]);
const ALLOWED_STAGES = new Set(["morning", "noon", "evening", "night"]);
const MAX_BODY_BYTES = 2048;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 60;

export function validateEvent(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return false;
  const keys = Object.keys(body);
  if (keys.some((key) => !["event", "scenarioId", "contentVersion", "stage"].includes(key))) return false;
  if (!ALLOWED_EVENTS.has(body.event)) return false;
  if (typeof body.scenarioId !== "string" || !/^[a-z0-9-]{1,60}$/.test(body.scenarioId)) return false;
  if (!Number.isInteger(body.contentVersion) || body.contentVersion < 1 || body.contentVersion > 10000) return false;
  if (body.event === "checkpoint_complete") return ALLOWED_STAGES.has(body.stage);
  return body.stage === undefined;
}

export function createEventServer({ dataDir = join(process.cwd(), "data"), now = () => Date.now() } = {}) {
  const counters = new Map();
  return createServer(async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    if (request.url === "/health" && request.method === "GET") {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ ok: true }));
      return;
    }
    if (request.url !== "/events" || request.method !== "POST") { response.writeHead(404); response.end(); return; }
    if (!request.headers["content-type"]?.startsWith("application/json")) { response.writeHead(415); response.end(); return; }
    const peer = request.socket.remoteAddress ?? "unknown";
    const timestamp = now();
    if (counters.size > 10000) for (const [address, value] of counters) if (timestamp - value.started >= RATE_WINDOW_MS) counters.delete(address);
    const count = counters.get(peer);
    const next = !count || timestamp - count.started >= RATE_WINDOW_MS ? { started: timestamp, count: 1 } : { started: count.started, count: count.count + 1 };
    counters.set(peer, next);
    if (next.count > RATE_LIMIT) { response.writeHead(429); response.end(); return; }
    if (Number(request.headers["content-length"] ?? 0) > MAX_BODY_BYTES) { response.writeHead(413); response.end(); return; }
    let raw = "";
    try {
      for await (const chunk of request) {
        raw += chunk;
        if (Buffer.byteLength(raw) > MAX_BODY_BYTES) { response.writeHead(413); response.end(); return; }
      }
      let body;
      try { body = JSON.parse(raw); } catch { response.writeHead(400); response.end(); return; }
      if (!validateEvent(body)) { response.writeHead(400); response.end(); return; }
      const day = new Date(timestamp).toISOString().slice(0, 10);
      await mkdir(dataDir, { recursive: true });
      // No account, IP, user agent, free text, or stable device identifier is written.
      await appendFile(join(dataDir, `events-${day}.ndjson`), `${JSON.stringify({ at: timestamp, ...body })}\n`, { flag: "a", mode: 0o600 });
      response.writeHead(204); response.end();
    } catch {
      if (!response.headersSent) response.writeHead(500);
      response.end();
    }
  });
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const port = Number(process.env.PORT ?? 8787);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  createEventServer().listen(port, "127.0.0.1", () => process.stdout.write(`Event service listening on 127.0.0.1:${port}\n`));
}
