import assert from "node:assert/strict";
import { join } from "node:path";
import test from "node:test";
import vm from "node:vm";
import { build } from "esbuild";

const root = new URL("..", import.meta.url).pathname;

test("mini-program pages support start, restore, finish and save without network or login", async () => {
  const storage = new Map();
  const navigation = [];
  let currentPage;
  const wx = {
    getStorageSync: (key) => storage.get(key),
    setStorageSync: (key, value) => storage.set(key, value),
    removeStorageSync: (key) => storage.delete(key),
    getStorageInfoSync: () => ({ keys: [...storage.keys()] }),
    redirectTo: ({ url }) => navigation.push(url),
    navigateTo: ({ url }) => navigation.push(url),
    showModal: ({ complete, success }) => { complete?.(); success?.({ confirm: true }); },
    showToast: () => {},
    setClipboardData: () => {},
    request: () => { throw new Error("No network request expected"); }
  };
  async function page(name) {
    const result = await build({
      entryPoints: [join(root, "miniprogram", "src", "pages", name, `${name}.ts`)],
      bundle: true, format: "cjs", platform: "browser", write: false,
      define: { __EVENTS_ENDPOINT__: '""' }
    });
    vm.runInNewContext(result.outputFiles[0].text, {
      Page(config) { currentPage = { ...config, setData(values) { Object.assign(this.data, values); } }; }, wx
    });
    return currentPage;
  }
  const intro = await page("intro");
  intro.onLoad({ id: "global-explorer" });
  assert.equal(intro.data.hasProgress, false);
  intro.setTime({ currentTarget: { dataset: { value: "short" } } });
  intro.start();
  assert.equal(navigation.at(-1), "/pages/play/play?id=global-explorer");
  let play = await page("play");
  play.onLoad({ id: "global-explorer" });
  assert.equal(play.data.progress, "1 / 4");
  play.select({ currentTarget: { dataset: { id: "ship" } } });
  assert.equal(play.data.progress, "2 / 4");
  // Recreate the page as if the user exited and returned.
  play = await page("play");
  play.onLoad({ id: "global-explorer" });
  assert.equal(play.data.progress, "2 / 4");
  for (let i = 0; i < 3; i++) {
    const choice = play.data.choices.find((item) => !item.disabled);
    assert.ok(choice);
    play.select({ currentTarget: { dataset: { id: choice.id } } });
  }
  assert.equal(navigation.at(-1), "/pages/recap/recap?id=global-explorer");
  const recap = await page("recap");
  recap.onLoad({ id: "global-explorer" });
  assert.equal(recap.data.decisions.length, 4);
  assert.ok(recap.data.decisions.every((decision) => decision.sources.length > 0));
  recap.save();
  const actions = storage.get("one-day-lab:actions");
  assert.equal(actions.length, 1);
  assert.match(actions[0].text, /明天/);
  const mine = await page("my");
  mine.onShow();
  assert.equal(mine.data.actions.length, 1);
  mine.clear();
  assert.equal(storage.size, 0);
});
