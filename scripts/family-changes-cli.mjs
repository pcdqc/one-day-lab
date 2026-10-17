import { open } from "node:fs/promises";
import { constants } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { compareLibraries, serializeComparison } from "./family-changes.mjs";
const MAX_FILE = 32 * 1024 * 1024;
const failure = (code, side) => Object.assign(new Error(code), { code, ...side ? { side } : {} });
async function readSnapshot(path, side) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith("//")) throw failure("ARGUMENT", side);
  let handle;
  try {
    handle = await open(resolve(path), constants.O_RDONLY | constants.O_NONBLOCK);
    const stat = await handle.stat();
    if (!stat.isFile()) throw failure("READ", side);
    if (stat.size > MAX_FILE) throw failure("FILE_SIZE", side);
    const chunks = [];
    let total = 0;
    while (true) {
      const remaining = MAX_FILE + 1 - total;
      const buffer = Buffer.alloc(Math.min(65536, remaining));
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, null);
      if (!bytesRead) break;
      total += bytesRead;
      if (total > MAX_FILE) throw failure("FILE_SIZE", side);
      chunks.push(buffer.subarray(0, bytesRead));
    }
    try {
      return JSON.parse(Buffer.concat(chunks, total).toString("utf8"));
    } catch {
      throw failure("PARSE", side);
    }
  } catch (e) {
    if (["READ", "FILE_SIZE", "PARSE"].includes(e.code)) throw e;
    throw failure("READ", side);
  } finally {
    await handle?.close();
  }
}
async function run(args, { stdout = process.stdout, stderr = process.stderr } = {}) {
  try {
    if (args.length === 1 && args[0] === "--help") {
      stdout.write("用法：npm run --silent family:changes -- --before <本地JSON文件> --after <本地JSON文件>\n仅比较所给快照，不验证版本链，不修改文件。\n");
      return 0;
    }
    const paths = {};
    for (let i = 0; i < args.length; i += 2) {
      const arg = args[i];
      if (!["--before", "--after"].includes(arg) || !args[i + 1] || args[i + 1].startsWith("--") || paths[arg]) throw failure("ARGUMENT");
      paths[arg] = args[i + 1];
    }
    if (!paths["--before"] || !paths["--after"]) throw failure("ARGUMENT");
    const before = await readSnapshot(paths["--before"], "before"), after = await readSnapshot(paths["--after"], "after");
    const output = serializeComparison(compareLibraries(before, after));
    stdout.write(output);
    return 0;
  } catch (e) {
    const known = ["ARGUMENT", "READ", "FILE_SIZE", "PARSE", "INVALID_LIBRARY", "COMPARE_LIMIT"];
    const code = known.includes(e.code) ? e.code : "COMPARE_FAILED";
    const side = ["before", "after"].includes(e.side) ? ` ${e.side}` : "";
    const messages = { ARGUMENT: "参数无效，请使用 --help", READ: "无法读取本地普通文件", FILE_SIZE: "文件超过32 MiB", PARSE: "JSON解析失败", INVALID_LIBRARY: "内容库校验失败", COMPARE_LIMIT: "超出比较容量", COMPARE_FAILED: "无法完成比较" };
    const limit = code === "COMPARE_LIMIT" ? ` ${e.limit} ${e.maximum}` : "";
    stderr.write(`${code}${side}${limit}：${messages[code]}
`);
    return 2;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exitCode = await run(process.argv.slice(2));
export {
  run
};
