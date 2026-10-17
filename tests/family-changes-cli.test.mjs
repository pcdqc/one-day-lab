import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync, truncateSync, symlinkSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
const cwd = dirname(dirname(fileURLToPath(import.meta.url))), original = JSON.parse(readFileSync(join(cwd, "content/family/library.json"), "utf8"));
const invoke = (args) => spawnSync("npm", ["run", "--silent", "family:changes", "--", ...args], { cwd, encoding: "utf8", timeout: 15e3, maxBuffer: 10 * 1024 * 1024 });
test("实际silent npm入口：有差异和无差异完整JSON、控制转义、无文件副作用", () => {
  const dir = mkdtempSync(join(tmpdir(), "family-changes-cli-"));
  try {
    const before = join(dir, "before.json"), after = join(dir, "after.json");
    const a = structuredClone(original);
    a.extra = "终端\x1B‮⁦";
    writeFileSync(before, JSON.stringify(original));
    writeFileSync(after, JSON.stringify(a));
    const bytes = [readFileSync(before), readFileSync(after)];
    let result = invoke(["--before", before, "--after", after]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    let report = JSON.parse(result.stdout);
    assert.equal(report.sameSnapshot, false);
    assert.equal(report.rootChanges.find((f) => f.field === "extra").after, a.extra);
    assert.equal(/[\u001b\u009b\u202e\u2066]/.test(result.stdout), false);
    assert.ok(result.stdout.endsWith("\n"));
    result = invoke(["--before", before, "--after", before]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).sameSnapshot, true);
    assert.deepEqual([readFileSync(before), readFileSync(after)], bytes);
    assert.deepEqual(readdirSync(dir).sort(), ["after.json", "before.json"]);
    symlinkSync(before, join(dir, "link.json"));
    result = invoke(["--before", join(dir, "link.json"), "--after", before]);
    assert.equal(result.status, 0, result.stderr);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("实际入口拒绝参数/URL/目录/大小/坏JSON/坏库/预算，stdout始终空且错误不泄露诱饵", () => {
  const dir = mkdtempSync(join(tmpdir(), "family-changes-errors-"));
  try {
    const good = join(dir, "good.json"), bad = join(dir, "private-input.json"), huge = join(dir, "huge.json"), invalid = join(dir, "invalid.json"), limit = join(dir, "limit.json");
    writeFileSync(good, JSON.stringify(original));
    writeFileSync(bad, '{"恶意诱饵机密":');
    writeFileSync(huge, "");
    truncateSync(huge, 32 * 1024 * 1024 + 1);
    const a = structuredClone(original);
    a.knowledge[0].id = "恶意诱饵机密";
    writeFileSync(invalid, JSON.stringify(a));
    writeFileSync(limit, JSON.stringify({ sources: new Array(513).fill({ id: "诱饵" }) }));
    const cases = [[], ["--before", good], ["--before", good, "--before", good, "--after", good], ["--unknown", good], ["--help", "--before", good], ["--before", "https://example.invalid/机密", "--after", good], ["--before", dir, "--after", good], ["--before", huge, "--after", good], ["--before", bad, "--after", good], ["--before", invalid, "--after", good], ["--before", good, "--after", limit]];
    for (const args of cases) {
      const result = invoke(args);
      assert.equal(result.status, 2, result.stderr);
      assert.equal(result.stdout, "");
      assert.equal(result.stderr.includes(dir), false);
      assert.equal(result.stderr.includes("诱饵"), false);
      assert.equal(result.stderr.includes("机密"), false);
      assert.equal(result.stderr.includes(" at "), false);
    }
    const capacity = invoke(["--before", good, "--after", limit]);
    assert.equal(capacity.stderr, "COMPARE_LIMIT after sources 512：超出比较容量\n");
    const help = invoke(["--help"]);
    assert.equal(help.status, 0);
    assert.equal(help.stderr, "");
    assert.match(help.stdout, /--silent/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("import CLI不运行、不输出和不读取快照", () => {
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", "await import('./scripts/family-changes-cli.mjs')"], { cwd, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "");
  assert.equal(result.stderr, "");
});
