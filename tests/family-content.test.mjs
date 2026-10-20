import test from "node:test";
import assert from "node:assert/strict";
import { validateFamily } from "../scripts/family-schema.mjs";
import {
  loadFamily,
  loadLibrary,
  manifest,
  releaseErrors,
  requireFamilyApproval,
  appIdErrors,
} from "../scripts/family-content.mjs";
import { makeServer } from "../tools/family-cms/server.mjs";
import { once } from "node:events";
import { request } from "node:http";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
const { catalog, sources } = loadFamily();
test("all age groups, answers and source references validate; malformed CMS data is rejected", () => {
  assert.deepEqual(validateFamily(catalog, sources), []);
  assert.equal(catalog.units.length, loadLibrary().questions.length);
  assert.equal(catalog.stories.length, 8);
  for (const mutate of [
    (c) => (c.units[0].sourceIds = ["missing"]),
    (c) => (c.units[0].answer = "unknown"),
    (c) => (c.units[0].options[1].id = "a"),
    (c) => (c.units[1].id = c.units[0].id),
    (c) => (c.stories[0].rounds[0].options = null),
    (c) => (c.coop[0].answer = 9),
    (c) => (c.coop[0].options[c.coop[0].answer] = "99"),
    (c) => (c.coop[0].offline = true),
    (c) => (c.coop.find(t=>t.id==='c4').offline = false),
    (c) => (c.coop.find(t=>t.id==='c4').options.push('评分')),
    (c) => (c.coop.find(t=>t.id==='c5').offline = false),
    (c) => (c.coop.find(t=>t.id==='c6').options.push('评分')),
    (c) => (c.coop[0].id = "renamed"),
    (c) => (c.status = "approved"),
  ]) {
    const c = structuredClone(catalog);
    mutate(c);
    assert.ok(validateFamily(c, sources).length);
  }
  const bad = structuredClone(sources);
  bad[0].url = "javascript:alert(1)";
  assert.ok(validateFamily(catalog, bad).length);
  assert.ok(validateFamily(null, sources).length);
});
test("family approval covers dependencies and cannot inherit legacy approvals or environment flags", () => {
  assert.ok(appIdErrors("touristappid").length);
  assert.ok(appIdErrors("wxinvalid").length);
  assert.deepEqual(appIdErrors("wx0000000000000000"), []);
  const packet = manifest();
  for (const path of [
    "content/family/library.json",
    "scripts/family-library.mjs",
    "scripts/family-import.mjs",
    "scripts/family-changes.mjs",
    "scripts/family-changes-budget.mjs",
    "scripts/family-changes-cli.mjs",
    "tools/family-cms/app.js",
    "tools/family-cms/story-editor.mjs",
    "tools/family-cms/changes-view.mjs",
    "packages/family/src/index.ts",
    "packages/family/src/story.mjs",
    "packages/family/src/story.d.mts",
    "scripts/build.mjs",
    "scripts/mini-bundle.mjs",
    "miniprogram/src/lib/avatar.ts",
    "miniprogram/src/assets/home.png",
    "miniprogram/src/pages/family-kids/family-kids.wxml",
    "packages/family/motion.ts",
    "packages/family/kitchen.ts",
    "packages/family/motion-audio.ts",
    "scripts/generate-family-audio.mjs",
    "scripts/generate-snack-audio.mjs",
    "packages/family/snack-reactions.ts",
    "packages/family/snack-audio.ts",
    ...["a", "s", "aa", "as", "sa", "ss", "aaa", "aas", "asa", "ass", "saa", "sas", "ssa", "sss"].map(key => "miniprogram/src/assets/snack-audio/" + key + ".wav"),
    "miniprogram/src/assets/snack-audio/rights.json",
    ...["melody.wav", "clap.wav", "wave.wav", "palms.wav", "rights.json"].map(name => "miniprogram/src/assets/family-audio/" + name),
  ])
    assert.ok(packet.files.some((f) => f.path === path));
  const approval = {
    hash: packet.hash,
    version: packet.version,
    reviewer: "Independent test fixture only",
    reviewedAt: new Date(Date.now() - 1000).toISOString(),
    sourcesChecked: true,
    rightsChecked: true,
    ageSafetyChecked: true,
  };
  assert.deepEqual(releaseErrors(approval, packet), []);
  // Replay the real manifest with only one source read altered in memory.
  // This proves future module/rights-only edits invalidate approval without touching disk.
  const source = readFileSync(new URL('../scripts/family-content.mjs', import.meta.url), 'utf8');
  const manifestBody = source.slice(source.indexOf('export function manifest()'), source.indexOf('export function releaseErrors(')).replace('export function manifest()', 'function manifest()');
  const repoRoot = fileURLToPath(new URL('..', import.meta.url));
  const walk = directory => readdirSync(directory, {withFileTypes:true}).flatMap(entry => entry.isDirectory() ? walk(join(directory,entry.name)) : [join(directory,entry.name)]);
  const replay = new Function('root','join','relative','walk','existsSync','readFileSync','readdirSync','createHash','loadFamily',manifestBody+'\nreturn manifest();');
  assert.deepEqual(replay(repoRoot,join,relative,walk,existsSync,readFileSync,readdirSync,createHash,loadFamily),packet);
  for(const path of ['packages/family/kitchen.ts','packages/family/motion.ts','packages/family/motion-audio.ts','scripts/generate-family-audio.mjs','scripts/generate-snack-audio.mjs','packages/family/snack-reactions.ts','packages/family/snack-audio.ts',...['a','s','aa','as','sa','ss','aaa','aas','asa','ass','saa','sas','ssa','sss'].map(key=>'miniprogram/src/assets/snack-audio/'+key+'.wav'),'miniprogram/src/assets/snack-audio/rights.json',...['melody.wav','clap.wav','wave.wav','palms.wav','rights.json'].map(name=>'miniprogram/src/assets/family-audio/'+name)]){
    const changed = replay(repoRoot,join,relative,walk,existsSync,(file,...args)=>file===join(repoRoot,path)?Buffer.concat([readFileSync(file),Buffer.from('\n')]):readFileSync(file,...args),readdirSync,createHash,loadFamily);
    assert.notEqual(changed.hash,packet.hash,path);
    assert.equal(changed.files.filter((entry,index)=>entry.sha256!==packet.files[index].sha256).length,1,path);
    assert.ok(releaseErrors(approval,changed).some(error=>error.includes('旧签收失效')));
  }
  assert.ok(releaseErrors({ ...approval, reviewer: "Codex" }, packet).length);
  assert.ok(releaseErrors({ ...approval, hash: "stale" }, packet).length);
  assert.ok(
    releaseErrors({ ...approval, reviewedAt: "2026-02-31" }, packet).length,
  );
  assert.ok(releaseErrors({ scenarios: [] }, packet).length);
  assert.throws(() => requireFamilyApproval(), /签收/);
  const build = readFileSync(
    new URL("../scripts/build.mjs", import.meta.url),
    "utf8",
  );
  assert.match(build, /production \? requireFamilyApproval\(\)/);
});
test("CMS serves only local allowlisted files and has no remote mutation API", async () => {
  const server = makeServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    const res = await fetch(url + "/catalog.json");
    assert.equal(res.status, 200);
    assert.equal((await res.json()).units.length, loadLibrary().questions.length);
    assert.equal((await (await fetch(url + "/library.json")).json()).schemaVersion, 1);
    assert.ok(
      res.headers.get("content-security-policy").includes("script-src 'self'"),
    );
    const schemaText = await (await fetch(url + "/family-schema.mjs")).text();
    const dependency = schemaText.match(/from "([^"]+story.mjs)"/)?.[1];
    assert.ok(dependency, "CMS校验须读取与运行时同一纯规则");
    const rules = await fetch(new URL(dependency, url + "/family-schema.mjs"));
    assert.equal(rules.status, 200);
    assert.match(rules.headers.get("content-type"), /javascript/);
    assert.equal(await rules.text(), readFileSync(new URL("../packages/family/src/story.mjs", import.meta.url), "utf8"));
    const editor = await fetch(url + "/story-editor.mjs");
    assert.equal(editor.status, 200);
    assert.match(editor.headers.get("content-type"), /javascript/);
    assert.equal(await editor.text(), readFileSync(new URL("../tools/family-cms/story-editor.mjs", import.meta.url), "utf8"));
    assert.equal((await fetch(url + "/story-editor.mjs", { method: "POST", body: "{}" })).status, 404);
    for (const [route, path] of [['/family-changes.mjs', 'scripts/family-changes.mjs'], ['/family-changes-budget.mjs', 'scripts/family-changes-budget.mjs'], ['/changes-view.mjs', 'tools/family-cms/changes-view.mjs']]) {
      const module = await fetch(url + route);
      assert.equal(module.status, 200);
      assert.match(module.headers.get('content-type'), /javascript/);
      assert.equal(module.headers.get('cache-control'), 'no-store');
      assert.equal(await module.text(), readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
      assert.equal((await fetch(url + route, {method: 'POST', body: '{}'})).status, 404);
    }
    assert.equal((await fetch(url + '/family-changes-cli.mjs')).status, 404);
    assert.equal((await fetch(url + "/project.config.json")).status, 404);
    assert.equal(
      (await fetch(url + "/catalog.json", { method: "POST", body: "{}" }))
        .status,
      404,
    );
    const forbidden = await new Promise((resolve, reject) => {
      const req = request(
        url + "/",
        { headers: { Host: "evil.test" } },
        (res) => {
          res.resume();
          resolve(res.statusCode);
        },
      );
      req.on("error", reject);
      req.end();
    });
    assert.equal(forbidden, 403);
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
});
