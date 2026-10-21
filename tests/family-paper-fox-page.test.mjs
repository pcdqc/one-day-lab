import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { bundleMiniProgram } from '../scripts/mini-bundle.mjs';

const source = path.resolve('miniprogram/src');
const app = JSON.parse(fs.readFileSync(path.join(source, 'app.json'), 'utf8'));
const outdir = path.join(os.tmpdir(), 'family-paper-fox-actual-bundle');
const KEY = 'family-play:v1';
const plain = value => JSON.parse(JSON.stringify(value));
let built;
function bundles() {
  return built ??= (async () => {
    const define = { __EVENTS_ENDPOINT__: '""', __FAMILY_REVIEWED__: 'false' };
    const main = await bundleMiniProgram({
      entryPoints: [path.join(source, 'app.ts'), ...app.pages.map(p => path.join(source, p + '.ts')), path.join(source, 'lib/family-runtime.ts')],
      outbase: source, outdir, define,
    });
    const sub = await bundleMiniProgram({
      entryPoints: [path.join(source, 'subpackages/paper-fox/play/play.ts')],
      outbase: path.join(source, 'subpackages/paper-fox'), outdir: path.join(outdir, 'subpackages/paper-fox'), define,
      bridge: { source: path.join(source, 'lib/family-runtime.ts'), target: path.join(outdir, 'lib/family-runtime.js'), mainLib: path.join(source, 'lib'), mainOutputs: new Set(main.files.map(f => f.path)) },
    });
    return { main, sub };
  })();
}

// Only template button credentials drive successful interactions. This small
// reader handles the if/elif/else and for constructs used in these real pages;
// it does not emulate layout, native hit testing or prove accessibility.
function readTemplate(file) {
  const root = { children: [] }, stack = [root];
  const text = fs.readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  for (const token of text.matchAll(/<\/?[\w-]+(?:[^>"']|"[^"]*"|'[^']*')*>/g)) {
    const tag = token[0], [, closing, name] = tag.match(/^<(\/?)([\w-]+)/);
    if (closing) {
      assert.equal(stack.pop().name, name, '模板标签配对');
      continue;
    }
    const attrs = {};
    for (const attr of tag.slice(name.length + 1).matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g)) attrs[attr[1]] = attr[2] ?? attr[3] ?? true;
    const node = { name, attrs, children: [] };
    stack.at(-1).children.push(node);
    if (!tag.endsWith('/>')) stack.push(node);
  }
  assert.equal(stack.length, 1, '模板完整闭合');
  return root.children;
}
const templates = Object.fromEntries(['home', 'mine', 'fox'].map(name => [name, readTemplate(path.join(source,
  name === 'fox' ? 'subpackages/paper-fox/play/play.wxml' : `pages/family-${name}/family-${name}.wxml`))]));
function value(raw, scope) {
  if (typeof raw !== 'string') return raw;
  const whole = raw.match(/^{{([\s\S]*)}}$/);
  if (whole) return vm.runInNewContext('(' + whole[1] + ')', { ...scope });
  return raw.replace(/{{([\s\S]*?)}}/g, (_, expression) => String(vm.runInNewContext('(' + expression + ')', { ...scope })));
}
function buttons(nodes, scope, result = []) {
  let chain = false, matched = false;
  for (const node of nodes) {
    const a = node.attrs;
    let visible = true;
    if ('wx:if' in a) { chain = true; matched = visible = Boolean(value(a['wx:if'], scope)); }
    else if ('wx:elif' in a) {
      assert.ok(chain, 'elif 必须接在条件分支后');
      visible = !matched && Boolean(value(a['wx:elif'], scope)); matched ||= visible;
    } else if ('wx:else' in a) {
      assert.ok(chain, 'else 必须接在条件分支后'); visible = !matched; matched = true;
    } else { chain = false; matched = false; }
    if (!visible || ('hidden' in a && value(a.hidden, scope))) continue;
    const render = local => {
      if (node.name === 'button' && a.bindtap && !value(a.disabled, local)) {
        const dataset = Object.fromEntries(Object.entries(a).filter(([key]) => key.startsWith('data-')).map(([key, raw]) => [key.slice(5), value(raw, local)]));
        result.push({ handler: a.bindtap, event: { currentTarget: { dataset } } });
      }
      buttons(node.children, local, result);
    };
    if ('wx:for' in a) {
      const items = value(a['wx:for'], scope);
      assert.ok(Array.isArray(items));
      items.forEach((item, index) => render({ ...scope, [a['wx:for-item'] ?? 'item']: item, [a['wx:for-index'] ?? 'index']: index }));
    } else render(scope);
  }
  return result;
}

async function harness() {
  const { main, sub } = await bundles();
  const files = new Map([...main.files, ...sub.files].map(f => [f.path, f.contents]));
  const cache = new Map(), definitions = new Map(), storage = new Map(), intervals = new Map(), timeouts = new Map();
  const navigation = [], toasts = [], fault = { write: false };
  let definition, now = new Date(2026, 9, 21, 10).getTime(), id = 0, writes = 0;
  class ClockDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const forbidden = () => { throw Error('Network forbidden'); };
  const wx = {
    env: { USER_DATA_PATH: '/mock' }, canIUse: () => false,
    getFileSystemManager: () => ({ accessSync() { throw Error('No mock avatar'); } }),
    getStorageSync: key => structuredClone(storage.get(key)),
    setStorageSync(key, data) { writes++; if (fault.write) throw Error('Mock storage full'); storage.set(key, structuredClone(data)); },
    removeStorageSync: key => storage.delete(key),
    showToast: o => toasts.push(o.title), showModal: o => o.success({ confirm: true }), pageScrollTo() {},
    navigateTo: o => navigation.push({ ...o, kind: 'navigateTo' }), reLaunch: o => navigation.push({ ...o, kind: 'reLaunch' }), navigateBack() {},
    onAudioInterruptionBegin() {}, offAudioInterruptionBegin() {}, request: forbidden, downloadFile: forbidden, uploadFile: forbidden, connectSocket: forbidden,
  };
  const context = vm.createContext({
    wx, Date: ClockDate, App() {}, Page: p => { definition = p; }, fetch: forbidden,
    setInterval: f => { const n = ++id; intervals.set(n, f); return n; }, clearInterval: n => intervals.delete(n),
    setTimeout: f => { const n = ++id; timeouts.set(n, f); return n; }, clearTimeout: n => timeouts.delete(n),
  });
  function load(file) {
    if (cache.has(file)) return cache.get(file).exports;
    assert.ok(files.has(file), '只能加载真实打包闭包内的文件：' + file);
    const module = { exports: {} }; cache.set(file, module);
    vm.runInContext('(function(require,module,exports){' + files.get(file) + '\n})', context)(specifier => {
      assert.ok(specifier.startsWith('.'), '禁止外部模块');
      return load(path.resolve(path.dirname(file), specifier));
    }, module, module.exports);
    return module.exports;
  }
  const facade = path.join(outdir, 'lib/family-runtime.js'), api = load(facade);
  function page(name) {
    const file = name === 'fox' ? path.join(outdir, 'subpackages/paper-fox/play/play.js') : path.join(outdir, `pages/family-${name}/family-${name}.js`);
    if (!definitions.has(file)) { definition = null; load(file); assert.ok(definition); definitions.set(file, definition); }
    const def = definitions.get(file), p = { ...def, data: structuredClone(def.data), template: name };
    p.setData = (patch, done) => { Object.assign(p.data, patch); done?.(); };
    p.onLoad?.(); p.onShow?.(); return p;
  }
  function credential(p, handler, action) {
    const found = buttons(templates[p.template], p.data).find(b => b.handler === handler && (action === undefined || b.event.currentTarget.dataset.action === action));
    assert.ok(found, `当前WXML必须存在可用按钮 ${p.template}:${handler}:${action ?? ''}`);
    return structuredClone(found.event);
  }
  const tap = (p, handler, action) => p[handler](credential(p, handler, action));
  const act = (p, action) => tap(p, 'action', action);
  function enter() {
    const home = page('home'); tap(home, 'paperFox');
    if (home.data.mode === 'fox-prepare') tap(home, 'confirmPaperFox');
    assert.equal(navigation.at(-1).url, '/subpackages/paper-fox/play/play');
    home.onHide(); return page('fox');
  }
  function solve(p, wind = false) {
    if (!wind) act(p, 'window');
    act(p, p.data.game.variant === 'under' ? 'raise-book' : 'open-book');
    if (wind) act(p, 'curtain');
    act(p, 'fox'); assert.equal(p.data.complete, true);
  }
  return { main, sub, cache, load, facade, api, storage, intervals, timeouts, navigation, toasts, fault, page, credential, tap, act, enter, solve,
    advance: milliseconds => { now += milliseconds; }, now: () => now, writes: () => writes,
    pulse: () => { for (const tick of [...intervals.values()]) tick(); },
  };
}

test('真实主包和纸狐狸分包仅共享一个facade，首页一次确认后直接进入且不持久化准备字段', async () => {
  const h = await harness(), home = h.page('home'), stateKeys = Object.keys(h.api.readState()).sort();
  assert.equal(Object.values(h.main.metafile.outputs).filter(o => Object.keys(o.inputs).some(i => i.endsWith('/lib/family.ts'))).length, 1);
  assert.ok(!Object.keys(h.sub.metafile.inputs).some(i => i.includes('miniprogram/src/lib/')));
  assert.equal(h.load(h.facade), h.api);
  assert.equal(h.api.paperFoxPrepared(), false);
  const before = h.writes(); h.tap(home, 'paperFox');
  assert.equal(home.data.mode, 'fox-prepare'); assert.equal(h.navigation.length, 0);
  h.tap(home, 'confirmPaperFox');
  assert.equal(h.writes(), before, '准备只改变同一runtime的内存');
  assert.equal(h.api.paperFoxPrepared(), true);
  const p = h.page('fox');
  assert.equal(p.data.view, 'play'); assert.equal(p.data.game.variant, 'under');
  assert.deepEqual(Object.keys(h.storage.get(KEY)).sort(), stateKeys);
  assert.equal(h.credential(p, 'action', 'raise-book').currentTarget.dataset.token, p.data.token);
});

test('真实可见按钮可走关窗直接拿与吹到帘脚后掀帘拿，两条路线均真实完成', async () => {
  for (const wind of [false, true]) {
    const h = await harness(), p = h.enter();
    if (!wind) h.act(p, 'window');
    h.act(p, 'raise-book');
    assert.equal(p.data.game.fox, wind ? 'curtain' : 'home');
    assert.equal(p.data.foxVisible, !wind);
    assert.equal(p.data.flightPath, wind ? 'desk' : '');
    if (wind) { h.act(p, 'fox'); assert.equal(p.data.complete, false); h.act(p, 'curtain'); }
    h.act(p, 'fox'); assert.equal(p.data.complete, true); assert.equal(p.data.foxAnchor, 'hand');
    assert.ok(buttons(templates.fox, p.data).some(b => b.handler === 'another'));
    assert.ok(!buttons(templates.fox, p.data).some(b => b.handler === 'action'));
    assert.equal(h.timeouts.size, 0, '规则不依赖动画timer');
  }
});

test('完成后自愿换纸条才进书里版，整书抬起时狐狸锚点同移，翻开才暴露', async () => {
  const h = await harness(), p = h.enter(); h.solve(p); h.tap(p, 'another');
  assert.equal(p.data.game.variant, 'inside'); assert.equal(p.data.foxAnchor, 'book');
  assert.equal(p.data.game.windowOpen, true); assert.equal(p.data.complete, false);
  h.act(p, 'window'); const before = { book: p.data.bookTop, fox: p.data.foxTop };
  h.act(p, 'raise-book');
  assert.equal(p.data.foxAnchor, 'book'); assert.equal(p.data.foxVisible, false);
  assert.ok(p.data.bookTop < before.book); assert.equal(p.data.foxTop - before.fox, p.data.bookTop - before.book);
  h.act(p, 'fox'); assert.equal(p.data.complete, false); assert.match(p.data.feedback, /还夹在书里/);
  h.act(p, 'open-book'); assert.equal(p.data.foxVisible, true); h.act(p, 'fox'); assert.equal(p.data.complete, true);
});

test('不可见的尾巴不能完成，旧token及尚未显示的换纸条不能穿透', async () => {
  const h = await harness(), p = h.enter();
  h.act(p, 'fox'); assert.equal(p.data.complete, false); assert.match(p.data.feedback, /还被书压着/);
  const stale = h.credential(p, 'action', 'window'); h.act(p, 'open-book');
  const game = p._game, writes = h.writes(); p.action(stale);
  assert.equal(p._game, game); assert.equal(h.writes(), writes);
  assert.ok(!buttons(templates.fox, p.data).some(b => b.handler === 'another'));
  p.another({ currentTarget: { dataset: { token: p.data.token } } });
  assert.equal(p._game, game); assert.equal(h.writes(), writes);
});

test('到期前捕获的操作先结算休息，倒计时内不能穿透，自然恢复保留场景', async () => {
  const h = await harness(), p = h.enter(); h.act(p, 'open-book');
  const old = h.credential(p, 'action', 'raise-book'), scene = p._game;
  h.advance(10 * 60000 + 1); p.action(old);
  assert.equal(p.data.view, 'rest'); assert.equal(p._game, scene);
  assert.ok(!buttons(templates.fox, p.data).some(b => b.handler === 'action'));
  h.advance(5 * 60000); p.action({ currentTarget: { dataset: { token: p.data.token, action: 'raise-book' } } });
  p.another({ currentTarget: { dataset: { token: p.data.token } } }); assert.equal(p._game, scene);
  h.advance(5 * 60000 + 1); h.pulse();
  assert.equal(p.data.view, 'play'); assert.equal(p._game, scene); assert.equal(p.data.game.bookOpen, true);
  p.action(old); assert.equal(p._game, scene);
  h.act(p, 'raise-book'); assert.equal(p.data.game.fox, 'curtain');
});

test('后台停止clock并拒绝旧事件，回前台保留物件而不计后台时间', async () => {
  const h = await harness(), p = h.enter(); h.act(p, 'window'); h.act(p, 'raise-book');
  const scene = p._game, old = h.credential(p, 'action', 'fox'), tick = [...h.intervals.values()][0];
  h.advance(1000); p.onHide(); assert.equal(h.intervals.size, 0);
  const writes = h.writes(), used = h.storage.get(KEY).budget.used, nav = h.navigation.length;
  h.advance(3 * 60000); p.action(old); p.home(old); tick();
  assert.equal(h.writes(), writes); assert.equal(h.navigation.length, nav); assert.equal(p._game, scene);
  p.onShow(); assert.equal(p._game, scene); assert.equal(p.data.view, 'play'); assert.equal(h.intervals.size, 1);
  assert.equal(h.storage.get(KEY).budget.used, used); p.action(old); assert.equal(p._game, scene);
  h.act(p, 'fox'); assert.equal(p.data.complete, true);
});

test('清除后旧事件、timer、退出迟到failure和hide零写，不复活准备或侵入新页', async () => {
  const h = await harness(), p = h.enter(), old = h.credential(p, 'action', 'raise-book'), tick = [...h.intervals.values()][0];
  h.tap(p, 'home'); const exit = h.navigation.at(-1);
  h.tap(h.page('mine'), 'clear'); assert.equal(h.api.paperFoxPrepared(), false); assert.equal(h.storage.has(KEY), false);
  const writes = h.writes(), nav = h.navigation.length;
  p.action(old); p.prepare(old); p.another(old); tick(); p.onHide(); exit.fail(); p.home(old);
  assert.equal(h.writes(), writes); assert.equal(h.storage.has(KEY), false); assert.equal(h.navigation.length, nav);
  assert.equal(h.api.paperFoxPrepared(), false);
  const fresh = h.enter(), game = fresh._game, freshWrites = h.writes();
  p.action(old); tick(); p.onHide(); exit.fail();
  assert.equal(h.writes(), freshWrites); assert.equal(fresh._game, game); assert.equal(fresh.data.view, 'play');
});

test('退出导航失败保留场景并恢复clock，hide后迟到failure不能写预算', async () => {
  const h = await harness(), p = h.enter(); h.act(p, 'window'); h.act(p, 'open-book');
  const scene = p._game; h.advance(1000); h.tap(p, 'home');
  assert.equal(h.intervals.size, 0); const failed = h.navigation.at(-1); assert.equal(failed.kind, 'reLaunch');
  failed.fail(); assert.equal(p._game, scene); assert.equal(p._leaving, false); assert.equal(h.intervals.size, 1);
  h.tap(p, 'home'); const hiddenFailure = h.navigation.at(-1); p.onHide();
  const writes = h.writes(); hiddenFailure.fail();
  assert.equal(h.writes(), writes); assert.equal(h.intervals.size, 0); assert.equal(p._game, scene);
});

test('上次退出的旧failure跨hide/show和新请求不能解除离开状态或复开预算clock', async () => {
  const h = await harness(), p = h.enter(); h.tap(p, 'home'); const first = h.navigation.at(-1);
  p.onHide(); p.onShow(); h.tap(p, 'home'); const second = h.navigation.at(-1);
  const writes = h.writes(); assert.equal(p._leaving, true); assert.equal(h.intervals.size, 0);
  first.fail(); assert.equal(p._leaving, true); assert.equal(h.intervals.size, 0); assert.equal(h.writes(), writes);
  second.fail(); assert.equal(p._leaving, false); assert.equal(h.intervals.size, 1);
  const settled = h.writes(); first.fail(); assert.equal(h.writes(), settled); assert.equal(h.intervals.size, 1);
});

test('存储写失败沿共享failedBudget继续计时，返回首页和重新进入不能重置休息', async () => {
  const h = await harness(); h.storage.set(KEY, { ...plain(h.api.readState()), limit: 5 });
  const p = h.enter(); h.advance(120000); h.fault.write = true; p.tick();
  assert.equal(h.storage.get(KEY).budget.used, 0, '磁盘仍是失败前的预算');
  h.tap(p, 'home'); p.onHide(); h.fault.write = false;
  const next = h.enter(); assert.equal(h.storage.get(KEY).budget.used, 120000, '同一runtime沿用未成功持久化的预算');
  h.advance(180001); next.tick(); assert.equal(next.data.view, 'rest');
  assert.equal(h.storage.get(KEY).budget.used, 300000); assert.ok(h.storage.get(KEY).budget.restUntil > h.now());
});

test('新游戏不改已有戏班开启记录或游戏汇总，冷runtime不继承准备grant', async () => {
  const h = await harness(), epoch = h.api.familyClearEpoch();
  h.api.setTheatreTrial(true, epoch);
  h.api.theatreTrialEvent({ type: 'roundStart', date: '2026-10-21', round: 1 }, epoch);
  h.api.theatreTrialEvent({ type: 'roundAction', date: '2026-10-21', round: 1, kind: 'rehearsal' }, epoch);
  h.api.theatreTrialEvent({ type: 'roundComplete', date: '2026-10-21', round: 1 }, epoch);
  const trial = plain(h.api.readTheatreTrial()), original = plain(h.api.readState());
  assert.equal(trial.enabled, true); assert.equal(trial.completed, 1);
  const p = h.enter(); h.solve(p, true); h.tap(p, 'another'); h.solve(p); p.onHide();
  assert.deepEqual(plain(h.api.readTheatreTrial()), trial);
  const record = plain(h.storage.get(KEY)), withoutBudget = ({ budget, ...rest }) => rest;
  assert.deepEqual(withoutBudget(record), withoutBudget(original), '仅共享预算允许持久变化，不新增游戏汇总');
  const cold = await harness(); cold.storage.set(KEY, structuredClone(record));
  const writes = cold.writes(); assert.equal(cold.api.paperFoxPrepared(), false);
  const home = cold.page('home'); cold.tap(home, 'paperFox'); assert.equal(home.data.mode, 'fox-prepare');
  assert.equal(cold.writes(), writes); assert.deepEqual(plain(cold.api.readTheatreTrial()), trial);
  assert.equal(cold.page('fox').data.view, 'prepare', '直接打开分包也不得沿用冷启动前grant');
});

test('首页双点击只导航一次，旧导航failure不影响新请求、隐藏页或已清除状态', async () => {
  const h = await harness(), home = h.page('home'); h.tap(home, 'paperFox');
  const confirm = h.credential(home, 'confirmPaperFox'); home.confirmPaperFox(confirm); home.confirmPaperFox(confirm);
  assert.equal(h.navigation.length, 1); const first = h.navigation[0];
  home.onHide(); home.onShow(); h.tap(home, 'paperFox'); assert.equal(h.navigation.length, 2);
  const second = h.navigation[1], toasts = h.toasts.length;
  first.fail(); assert.equal(h.toasts.length, toasts); assert.equal(home._foxNavigating, true);
  home.paperFox(); assert.equal(h.navigation.length, 2);
  second.fail(); assert.equal(home._foxNavigating, false); assert.equal(h.toasts.length, toasts + 1);
  h.tap(home, 'paperFox'); const third = h.navigation.at(-1); home.onHide();
  const hiddenToasts = h.toasts.length; third.fail(); assert.equal(h.toasts.length, hiddenToasts);
  home.onShow(); h.tap(home, 'paperFox'); const fourth = h.navigation.at(-1); h.tap(h.page('mine'), 'clear');
  const writes = h.writes(), clearedToasts = h.toasts.length; fourth.fail(); home.confirmPaperFox(confirm);
  assert.equal(h.writes(), writes); assert.equal(h.toasts.length, clearedToasts); assert.equal(h.api.paperFoxPrepared(), false);
});

test('主动换纸条才滚回新线索，普通动作和预算刷新不抢走手动滚动位置', async () => {
  const h = await harness(), p = h.enter(); h.solve(p, true);
  const oldRound = p.data.roundId, updates = [], set = p.setData;
  p.setData = (patch, done) => { updates.push(patch); set(patch, done); };
  h.tap(p, 'another');
  assert.equal(p.data.game.variant, 'inside');
  assert.notEqual(p.data.roundId, oldRound);
  assert.ok(updates.some(patch => patch.scrollTop === 1));
  assert.ok(updates.some(patch => patch.scrollTop === 0));
  const scroller = templates.fox[0].children.find(node => node.name === 'scroll-view');
  assert.equal(scroller.attrs['scroll-top'], '{{scrollTop}}');
  updates.length = 0; h.advance(1000); p.tick(); h.act(p, 'window'); p.tick();
  assert.ok(updates.every(patch => !Object.hasOwn(patch, 'scrollTop')), 'clock/action paints must not pull the reader back up');
});

test('换纸条的迟到滚动确认不能干扰后台或清除后的页面', async () => {
  for (const boundary of ['hide', 'clear']) {
    const h = await harness(), p = h.enter(); h.solve(p, true);
    const callbacks = [], updates = [], set = p.setData;
    p.setData = (patch, done) => { updates.push(patch); set(patch); if (done) callbacks.push(done); };
    h.tap(p, 'another'); assert.equal(callbacks.length, 1);
    if (boundary === 'hide') p.onHide(); else h.tap(h.page('mine'), 'clear');
    const count = updates.length, writes = h.writes(); callbacks[0]();
    assert.equal(updates.length, count); assert.equal(h.writes(), writes);
  }
});
