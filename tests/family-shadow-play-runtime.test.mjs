import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { build } from 'esbuild';
const key = 'family-play:v1';
const runtimeBundle = await build({ entryPoints: ['miniprogram/src/lib/family.ts'], bundle: true, write: false, format: 'cjs', platform: 'browser', define: { __FAMILY_REVIEWED__: 'false' } });
const pageBundle = await build({ entryPoints: ['miniprogram/src/subpackages/shadow-play/play/play.ts'], bundle: true, write: false, format: 'cjs', platform: 'browser', plugins: [{ name: 'actual-main-facade', setup(b) { b.onResolve({ filter: /family-runtime\.ts$/ }, () => ({ path: 'actual-runtime', external: true })); } }] });
function harness({ read = false, stored } = {}) {
  let now = 1000, definition, writes = 0;
  const storage = new Map(), fault = { read, write: false }, navigation = [], callbacks = [];
  if (stored !== undefined) storage.set(key, structuredClone(stored));
  class Clock extends Date { static now() { return now; } }
  const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
  const wx = { env: { USER_DATA_PATH: '/synthetic' }, getFileSystemManager: () => ({ accessSync() { throw Error('Missing'); } }),
    getStorageSync(k) { if (fault.read) throw Error('Synthetic read failure'); return structuredClone(storage.get(k)); },
    setStorageSync(k, v) { if (fault.write) throw Error('Synthetic write failure'); writes++; storage.set(k, structuredClone(v)); },
    removeStorageSync(k) { storage.delete(k); }, showToast() {}, reLaunch(o) { navigation.push(o); },
    getSystemInfoSync: () => ({ windowWidth: 320, windowHeight: 504, screenHeight: 568, statusBarHeight: 20, pixelRatio: 1 }),
    createSelectorQuery() { let selector, callback; const q = { select(s) { selector = s; return q; }, fields() { return q; }, boundingClientRect(c) { callback = c; return q; }, exec(c) {
      callbacks.push(() => selector === '#shadowRail' ? callback({ left: 12, top: 300, width: 296, height: 48 }) : c([{ node: { getContext: () => ctx }, width: 296, height: 148 }])); return q;
    } }; return q; } };
  const runtimeModule = { exports: {} };
  vm.runInNewContext(runtimeBundle.outputFiles[0].text, { wx, Date: Clock, module: runtimeModule, exports: runtimeModule.exports });
  const api = runtimeModule.exports, pageModule = { exports: {} };
  vm.runInNewContext(pageBundle.outputFiles[0].text, { wx, Date: Clock, module: pageModule, exports: pageModule.exports, require(n) { assert.equal(n, 'actual-runtime'); return api; }, Page(p) { definition = p; }, setInterval: () => 1, clearInterval() {} });
  const p = { ...definition, data: structuredClone(definition.data), setData(patch) { Object.assign(this.data, patch); } };
  p.onLoad(); p.onShow();
  const event = (data = {}) => ({ currentTarget: { dataset: { token: p.data.token, ...data } } });
  return { p, api, storage, fault, navigation, callbacks, event, advance(n) { now += n; }, writes: () => writes,
    enter() { p.prepare(event()); }, action(action) { p.action(event({ action })); } };
}
test('影子实际runtime：冷启动读取失败零写入/不准备，恢复不覆盖偏好与真实休息', () => {
  const stored = { large: true, limit: 5, budget: { used: 300000, active: null, restUntil: 61000 }, stories: { keep: 'synthetic' } };
  const h = harness({ read: true, stored }); h.enter();
  assert.equal(h.p.data.view, 'pending'); assert.equal(h.api.shadowPlayPrepared(), false); assert.equal(h.writes(), 0);
  assert.deepEqual(h.storage.get(key), stored);
  h.fault.read = false; h.p.retryRead(h.event()); assert.equal(h.p.data.view, 'rest'); assert.equal(h.p.data.large, true);
  assert.equal(h.storage.get(key).budget.restUntil, 61000);
  h.advance(60000); h.p.tick(); assert.equal(h.p.data.view, 'prepare'); h.enter(); assert.equal(h.p.data.view, 'play');
});
test('影子实际runtime：故障只结算可信活动，保留关卡历史，不补算pending间隔', () => {
  const h = harness(); h.enter(); h.action('right');
  const before = JSON.stringify([h.p._state, h.p._history, h.p._levels]), old = h.event({ action: 'right' });
  h.advance(3000); h.fault.read = true; const writes = h.writes(); h.p.action(old);
  assert.equal(h.p.data.view, 'pending'); assert.equal(h.writes(), writes); assert.equal(h.api.shadowPlayPrepared(), true);
  h.advance(10000); h.p.tick(); h.callbacks.splice(0).forEach(f => f());
  assert.equal(JSON.stringify([h.p._state, h.p._history, h.p._levels]), before); assert.equal(h.p._ctx, null);
  h.fault.read = false; h.p.retryRead(h.event()); assert.equal(h.p.data.view, 'play');
  assert.equal(h.storage.get(key).budget.used, 3000); h.p.action(old); assert.equal(JSON.stringify([h.p._state, h.p._history, h.p._levels]), before);
  h.advance(2000); h.p.onHide(); assert.equal(h.storage.get(key).budget.used, 5000);
});
test('影子实际runtime：无效数据与预算冲突阻断且不覆盖外部记录', () => {
  const invalid = harness({ stored: false }); assert.equal(invalid.p.data.view, 'pending'); assert.equal(invalid.writes(), 0);
  const h = harness(); h.enter(); h.advance(1000); h.fault.read = true; h.p.tick();
  const changed = structuredClone(h.storage.get(key)); changed.budget.used += 1234; h.storage.set(key, changed);
  h.fault.read = false; const writes = h.writes(); h.p.retryRead(h.event());
  assert.equal(h.p.data.view, 'pending'); assert.match(h.p.data.readError, /核对/); assert.equal(h.writes(), writes); assert.deepEqual(h.storage.get(key), changed);
});
test('影子实际runtime：写失败显示未保存且预算连续；清除epoch作废进度', () => {
  const h = harness(); h.enter(); h.fault.write = true; h.advance(2000); h.action('right');
  assert.equal(h.p.data.view, 'play'); assert.equal(h.p.data.persisted, false); assert.equal(h.p._state.boards[0].x, .25);
  h.fault.write = false; h.advance(1000); h.p.tick(); assert.equal(h.storage.get(key).budget.used, 3000); assert.equal(h.p.data.persisted, true);
  assert.equal(h.api.clearFamily(), true); h.p.tick(); assert.equal(h.p._state, null); assert.equal(h.p.data.view, 'prepare');
});
test('影子实际runtime：读取未知期间退出失败可重试，故障不清正式状态', () => {
  const h = harness(); h.enter(); h.action('right'); const before = JSON.stringify(h.p._state);
  h.fault.read = true; h.p.tick(); h.p.home(h.event()); h.navigation[0].fail();
  assert.equal(h.p.data.view, 'pending'); assert.equal(h.p._leaving, false); assert.match(h.p.data.exitError, /没退出成功/);
  assert.equal(JSON.stringify(h.p._state), before); h.p.home(h.event()); assert.equal(h.navigation.length, 2);
});
