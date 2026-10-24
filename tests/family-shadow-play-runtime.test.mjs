import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { build } from 'esbuild';
const key = 'family-play:v1';
const runtimeBundle = await build({ entryPoints: ['miniprogram/src/lib/family.ts'], bundle: true, write: false, format: 'cjs', platform: 'browser', define: { __FAMILY_REVIEWED__: 'false' } });
const pageBundle = await build({ entryPoints: ['miniprogram/src/subpackages/shadow-play/play/play.ts'], bundle: true, write: false, format: 'cjs', platform: 'browser', plugins: [{ name: 'actual-main-facade', setup(b) { b.onResolve({ filter: /family-runtime\.ts$/ }, () => ({ path: 'actual-runtime', external: true })); } }] });
function harness({ read = false, stored } = {}) {
  let now = 1000, definition, writes = 0;
  const storage = new Map(), fault = { read, write: false }, navigation = [], callbacks = [], timers = [];
  if (stored !== undefined) storage.set(key, structuredClone(stored));
  class Clock extends Date { static now() { return now; } }
  const wx = { env: { USER_DATA_PATH: '/synthetic' }, getFileSystemManager: () => ({ accessSync() { throw Error('Missing'); } }),
    getStorageSync(k) { if (fault.read) throw Error('Synthetic read failure'); return structuredClone(storage.get(k)); },
    setStorageSync(k, v) { if (fault.write) throw Error('Synthetic write failure'); writes++; storage.set(k, structuredClone(v)); },
    removeStorageSync(k) { storage.delete(k); }, showToast() {}, reLaunch(o) { navigation.push(o); },
    getSystemInfoSync: () => ({ windowWidth: 320, windowHeight: 504, screenHeight: 568, statusBarHeight: 20, pixelRatio: 1 }),
    createSelectorQuery() { let selected; const selectors=[]; const q = { select(s) { selected={s};selectors.push(selected);return q; }, selectAll(s) { return q.select(s); }, boundingClientRect(c) { selected.callback=c;return q; }, exec(c) {
      callbacks.push(() => { for(const item of selectors){assert.ok(['#shadowRail','#shadowRail .sp-handle'].includes(item.s));item.callback(item.s==='#shadowRail'?{left:16,top:300,width:288,height:80}:p.data.handles.map(h=>({left:16+h.left-24,top:312,width:48,height:56})));}c?.(); }); return q;
    } }; return q; } };
  const runtimeModule = { exports: {} };
  vm.runInNewContext(runtimeBundle.outputFiles[0].text, { wx, Date: Clock, module: runtimeModule, exports: runtimeModule.exports });
  const api = runtimeModule.exports, pageModule = { exports: {} };
  vm.runInNewContext(pageBundle.outputFiles[0].text, { wx, Date: Clock, module: pageModule, exports: pageModule.exports, require(n) { assert.equal(n, 'actual-runtime'); return api; }, Page(p) { definition = p; }, setInterval: fn => { timers.push(fn); return timers.length; }, clearInterval() {} });
  const p = { ...definition, data: structuredClone(definition.data), setData(patch, done) { Object.assign(this.data, patch); done?.(); } };
  p.onLoad(); p.onShow();
  const event = (data = {}) => ({ currentTarget: { dataset: { token: p.data.token, ...data } } });
  return { p, api, storage, fault, navigation, callbacks, timers, event, advance(n) { now += n; }, writes: () => writes,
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
  assert.equal(JSON.stringify([h.p._state, h.p._history, h.p._levels]), before); assert.equal(h.p._rail, null);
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
test('影子v4：旧测量/输入在clear后零写，不影响新会话预算', () => {
  const h = harness(); h.enter(); const old = h.callbacks.splice(0), event = h.event({ action: 'right' });
  h.p.onHide(); assert.equal(h.api.clearFamily(), true); const count = h.writes();
  h.advance(1); old.forEach(f => f()); h.p.action(event); h.p.retryRead(event); h.p.onHide();
  assert.equal(h.writes(), count); assert.equal(h.storage.has(key), false);
  h.p.onShow(); h.enter(); h.advance(2000); const before = JSON.stringify(h.storage.get(key).budget), writes = h.writes();
  old.forEach(f => f()); h.p.action(event);
  assert.equal(h.writes(), writes); assert.equal(JSON.stringify(h.storage.get(key).budget), before);
});
test('影子v4：60move与10measure跨毫秒零预算写，正式end和timer仍结算', () => {
  const h = harness(); h.enter(); while (h.callbacks.length) h.callbacks.shift()();
  const from = h.p.data.handles[0].left;
  const touch = x => ({ ...h.event({ object: 'A' }), touches: [{ identifier: 1, x, y: 24 }], changedTouches: [] });
  h.p.touchStart(touch(from)); const before = JSON.stringify(h.p._state), writes = h.writes(), budget = JSON.stringify(h.storage.get(key).budget);
  for (let n = 0; n < 60; n++) { h.advance(1); h.p.touchMove(touch(from + 20 + n / 100)); }
  for (let n = 0; n < 10; n++) { h.advance(1); h.p.measureRail(); while (h.callbacks.length) h.callbacks.shift()(); }
  assert.equal(h.writes(), writes); assert.equal(JSON.stringify(h.storage.get(key).budget), budget); assert.equal(JSON.stringify(h.p._state), before);
  h.p.touchEnd({ ...h.event(), touches: [], changedTouches: [{ identifier: 1, x: from + 33, y: 24 }] });
  assert.equal(h.p._state.boards[0].x, .5); assert.equal(h.storage.get(key).budget.used, 70);
  h.advance(1000); h.p.tick(); assert.equal(h.storage.get(key).budget.used, 1070);
});
test('影子v4：只读move发现故障暂停，隐藏后retry不能复活，恢复不补算', () => {
  const h = harness(); h.enter(); while (h.callbacks.length) h.callbacks.shift()();
  const from = h.p.data.handles[0].left, touch = { ...h.event({ object: 'A' }), touches: [{ identifier: 1, x: from, y: 24 }] };
  h.p.touchStart(touch); h.advance(3000); h.fault.read = true; h.p.touchMove(touch);
  assert.equal(h.p.data.view, 'pending'); assert.equal(h.p._preview, null);
  const retry = h.event(); h.p.onHide(); h.advance(10000); h.fault.read = false; const writes = h.writes(); h.p.retryRead(retry);
  assert.equal(h.p._visible, false); assert.equal(h.writes(), writes);
  h.p.onShow(); assert.equal(h.p.data.view, 'play'); assert.equal(h.storage.get(key).budget.used, 3000);
});

test('影子v4：旧定时器与退出失败回调在替换会话前拒绝，当前定时器仍计时', () => {
  const h = harness(); h.enter(); const timer = h.timers[0]; h.p.home(h.event()); const fail = h.navigation[0].fail;
  h.p.onHide(); h.api.clearFamily(); h.p.onShow(); h.enter(); h.advance(2000);
  const writes = h.writes(), budget = JSON.stringify(h.storage.get(key).budget);
  timer(); fail(); assert.equal(h.writes(), writes); assert.equal(JSON.stringify(h.storage.get(key).budget), budget);
  h.timers.at(-1)(); assert.equal(h.storage.get(key).budget.used, 2000);
});
