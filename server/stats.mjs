import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const dataDir = process.env.DATA_DIR ?? join(process.cwd(), "data");
const rows = new Map();
for (const file of (existsSync(dataDir) ? readdirSync(dataDir) : []).filter((name) => /^events-\d{4}-\d{2}-\d{2}\.ndjson$/.test(name))) {
  const day = file.slice(7, 17);
  for (const line of readFileSync(join(dataDir, file), "utf8").split("\n").filter(Boolean)) {
    const event = JSON.parse(line);
    const key = `${day}\t${event.scenarioId}\t${event.event}${event.stage ? `:${event.stage}` : ""}`;
    rows.set(key, (rows.get(key) ?? 0) + 1);
  }
}
process.stdout.write("日期\t情境\t事件\t次数\n");
for (const [key, count] of [...rows].sort(([a], [b]) => a.localeCompare(b))) process.stdout.write(`${key}\t${count}\n`);
