import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { bundleMiniProgram } from '../scripts/mini-bundle.mjs';

const source = path.resolve('miniprogram/src');
const app = JSON.parse(fs.readFileSync(path.join(source, 'app.json'), 'utf8'));
const outdir = path.join(os.tmpdir(), 'family-paper-hide-actual-bundle');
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
      entryPoints: [path.join(source, 'subpackages/paper-fox/hide/hide.ts')],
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
const templates = Object.fromEntries(['home', 'mine', 'hide'].map(name => [name, readTemplate(path.join(source,
  name === 'hide' ? 'subpackages/paper-fox/hide/hide.wxml' : `pages/family-${name}/family-${name}.wxml`))]));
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
  const navigation = [], toasts = [], fault = { write: false, query: false, delay: false };
  const measures = [], rafs = new Map(); let draws = 0;
  const viewport = { windowHeight: 600 };
  const rect = { left: 50, top: 200, width: 360, height: 360 };
  const ctx = new Proxy({}, { get: (_, key) => key === 'measureText' ? () => ({ width: 30 }) : () => { draws++; }, set: () => true });
  const canvas = { getContext: () => ctx, requestAnimationFrame: fn => { const n = ++id; rafs.set(n, fn); return n; }, cancelAnimationFrame: n => rafs.delete(n) };
  function deliver(fn) { if (fault.delay) measures.push(fn); else fn(); }

  let definition, now = new Date(2026, 9, 21, 10).getTime(), id = 0, writes = 0;
  class ClockDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const forbidden = () => { throw Error('Network forbidden'); };
  const wx = {
    getSystemInfoSync: () => ({ pixelRatio: 2, windowHeight: viewport.windowHeight }),
    createSelectorQuery() {
      if (fault.query) throw Error('Mock canvas unavailable');
      let callback, init = false;
      const query = { select(selector) { assert.equal(selector, '#hideCanvas'); return query; }, fields() { init = true; return query; }, boundingClientRect(fn) { callback = fn; return query; }, exec(fn) { deliver(() => { if (init) fn([{ ...rect, node: canvas }]); else callback({ ...rect }); }); } };
      return query;
    },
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
    const file = name === 'hide' ? path.join(outdir, 'subpackages/paper-fox/hide/hide.js') : path.join(outdir, `pages/family-${name}/family-${name}.js`);
    if (!definitions.has(file)) { definition = null; load(file); assert.ok(definition); definitions.set(file, definition); }
    const def = definitions.get(file), p = { ...def, data: structuredClone(def.data), template: name };
    p.setData = (patch, done) => { Object.assign(p.data, patch); done?.(); };
    p.onLoad?.(); p.onShow?.(); return p;
  }
  function credential(p, handler, match) {
    const found = buttons(templates[p.template], p.data).find(b => b.handler === handler && (match === undefined || (typeof match === 'string' ? b.event.currentTarget.dataset.action === match : Object.entries(match).every(([key, v]) => b.event.currentTarget.dataset[key] === v))));
    assert.ok(found, `当前WXML必须存在可用按钮 ${p.template}:${handler}:${JSON.stringify(match) ?? ''}`);
    return structuredClone(found.event);
  }
  const tap = (p, handler, action) => p[handler](credential(p, handler, action));
  const openTools = p => { if (!p.data.tools) tap(p, 'action', 'tools'); };
  const act = (p, action) => { if (['book', 'curtain', 'tuck', 'fine'].includes(action)) openTools(p); tap(p, 'action', action); };
  function enter() {
    const home = page('home'); tap(home, 'paperHide');
    if (home.data.mode === 'hide-prepare') tap(home, 'confirmPaperHide');
    assert.equal(navigation.at(-1).url, '/subpackages/paper-fox/hide/hide');
    home.onHide(); return page('hide');
  }
  const select = (p, object) => { openTools(p); tap(p, 'select', { object }); };
  const wish = (p, wish) => tap(p, 'wish', { wish });
  const nudge = (p, direction) => tap(p, 'nudge', { direction });
  function touch(p, phase, points, changed = points) {
    const find = nodes => nodes.flatMap(node => [node, ...find(node.children)]);
    const node = find(templates.hide).find(node => node.name === 'canvas');
    const attr = { start: 'bindtouchstart', move: 'catchtouchmove', end: 'bindtouchend', cancel: 'bindtouchcancel' }[phase];
    assert.ok(node.attrs[attr], '真实Canvas必须绑定触摸事件');
    const point = ([x, y, identifier = 1]) => ({ clientX: rect.left + x, clientY: rect.top + y, identifier });
    p[node.attrs[attr]]({ currentTarget: { dataset: { token: value(node.attrs['data-token'], p.data) } }, touches: points.map(point), changedTouches: changed.map(point) });
  }
  function drag(p, start, end) { touch(p, 'start', [start]); touch(p, 'move', [end]); touch(p, 'end', [], [end]); }
  function tucked(p) { select(p, 'fox'); act(p, 'book'); act(p, 'tuck'); }
  return { main, sub, cache, load, facade, api, storage, intervals, timeouts, navigation, toasts, fault, page, credential, tap, act, enter, select, wish, nudge, touch, drag, tucked, rect, viewport, measures, rafs, canvas, draws: () => draws,
    advance: milliseconds => { now += milliseconds; }, now: () => now, writes: () => writes,
    pulse: () => { for (const tick of [...intervals.values()]) tick(); },
  };
}

// Canvas below is a deterministic mock. These checks do not claim native rendering,
// native hit testing, screen-reader behavior, or WeChat device acceptance.
test('新准备独立于旧狐许可，同一bundle facade共享内存；清除和冷启失效', async () => {
  const h = await harness();
  assert.equal(Object.values(h.main.metafile.outputs).filter(o => Object.keys(o.inputs).some(i => i.endsWith('/lib/family.ts'))).length, 1);
  assert.ok(!Object.keys(h.sub.metafile.inputs).some(i => i.includes('miniprogram/src/lib/')));
  assert.equal(h.load(h.facade), h.api);
  h.api.preparePaperFox(h.api.familyClearEpoch());
  assert.equal(h.api.paperHidePrepared(), false);
  const direct = h.page('hide'); assert.equal(direct.data.view, 'prepare'); direct.onHide();
  const home = h.page('home'); const writes = h.writes(); h.tap(home, 'paperHide');
  assert.equal(home.data.mode, 'hide-prepare'); h.tap(home, 'confirmPaperHide');
  assert.equal(h.api.paperHidePrepared(), true); assert.equal(h.writes(), writes);
  assert.equal(h.navigation.at(-1).url, '/subpackages/paper-fox/hide/hide');
  const cold = await harness(); for (const [key, record] of h.storage) cold.storage.set(key, structuredClone(record));
  assert.equal(cold.api.paperHidePrepared(), false); assert.equal(cold.page('hide').data.view, 'prepare');
  h.tap(h.page('mine'), 'clear'); assert.equal(h.api.paperHidePrepared(), false); assert.equal(h.storage.has(KEY), false);
});

test('新游戏只共享预算，不持久化准备或污染theatreTrial和已有汇总', async () => {
  const h = await harness(), epoch = h.api.familyClearEpoch();
  h.api.setTheatreTrial(true, epoch);
  h.api.theatreTrialEvent({ type: 'roundStart', date: '2026-10-21', round: 1 }, epoch);
  const original = plain(h.api.readState()), trial = plain(h.api.readTheatreTrial());
  const p = h.enter(); h.tucked(p); h.act(p, 'visit'); h.act(p, 'restore'); h.wish(p, 'stay'); p.onHide();
  const omitBudget = ({ budget, ...record }) => record;
  assert.deepEqual(omitBudget(plain(h.storage.get(KEY))), omitBudget(original));
  assert.deepEqual(plain(h.api.readTheatreTrial()), trial);
});

test('首页真实入口重复和迟到失败跨隐藏、新导航、清除隔离', async () => {
  const h = await harness(), home = h.page('home'); h.tap(home, 'paperHide');
  const confirm = h.credential(home, 'confirmPaperHide'); home.confirmPaperHide(confirm); home.confirmPaperHide(confirm);
  assert.equal(h.navigation.length, 1); const first = h.navigation[0];
  home.onHide(); home.onShow(); h.tap(home, 'paperHide'); const second = h.navigation.at(-1);
  const toasts = h.toasts.length; first.fail(); assert.equal(home._foxNavigating, true); assert.equal(h.toasts.length, toasts);
  h.tap(home, 'paperHide'); assert.equal(h.navigation.length, 2);
  second.fail(); assert.equal(home._foxNavigating, false);
  h.tap(home, 'paperHide'); const third = h.navigation.at(-1); home.onHide(); const count = h.toasts.length; third.fail(); assert.equal(h.toasts.length, count);
  home.onShow(); h.tap(home, 'paperHide'); const fourth = h.navigation.at(-1); h.tap(h.page('mine'), 'clear');
  const writes = h.writes(); fourth.fail(); home.confirmPaperHide(confirm); assert.equal(h.writes(), writes); assert.equal(h.api.paperHidePrepared(), false);
});

test('真实按钮夹入、选择不取出、抬书取出和放回不恢复快照，换愿望不重置世界', async () => {
  const h = await harness(), p = h.enter(); h.tucked(p);
  const inside = plain(p._game); h.select(p, 'book'); h.select(p, 'fox'); assert.deepEqual(plain(p._game), inside);
  h.wish(p, 'travel'); assert.deepEqual(plain(p._game.fox), inside.fox); h.act(p, 'visit');
  assert.equal(p._game.holding, true); assert.equal(p._game.visit.travels, true);
  h.act(p, 'fine'); h.nudge(p, 'down');
  assert.equal(p._game.fox.place, 'desk'); assert.equal(p._game.fox.y, Math.max(132, inside.fox.y - 110 + 12));
  const fox = plain(p._game.fox); h.act(p, 'restore'); assert.deepEqual(plain(p._game.fox), fox);
  h.wish(p, 'stay'); h.act(p, 'visit'); assert.equal(p._game.visit.wishMet, true);
});

test('native微调、点选后放置、真实拖动以同一世界目标取出狐狸', async () => {
  const results = [];
  for (const method of ['nudge', 'place', 'drag']) {
    const h = await harness(), p = h.enter(); h.tucked(p); h.act(p, 'visit');
    if (method === 'nudge') { h.act(p, 'fine'); for (let n = 0; n < 8; n++) h.nudge(p, 'right'); }
    if (method === 'place') { h.touch(p, 'start', [[263, 170]]); h.touch(p, 'end', [], [[263, 170]]); }
    if (method === 'drag') h.drag(p, [157, 150], [253, 166]);
    results.push(plain(p._game.fox));
  }
  assert.deepEqual(results[0], { x: 223, y: 132, place: 'desk' });
  assert.deepEqual(results[1], results[0]); assert.deepEqual(results[2], results[0]);
});

test('触摸使用动态测量而非初始化旧rect；拖动只在end提交且取消、多指不提交', async () => {
  const h = await harness(), p = h.enter(); h.rect.top = 500;
  const original = p._game; h.touch(p, 'start', [[250, 270]]); h.touch(p, 'move', [[226, 258]]);
  assert.equal(p._game, original); assert.ok(p._preview); h.touch(p, 'end', [], [[226, 258]]);
  assert.deepEqual(plain(p._game.fox), { x: 198, y: 232, place: 'desk' });
  for (const boundary of ['cancel', 'multi']) {
    const scene = p._game; h.touch(p, 'start', [[225, 258]]); h.touch(p, 'move', [[210, 248]]);
    if (boundary === 'cancel') h.touch(p, 'cancel', []); else h.touch(p, 'move', [[210, 248], [220, 250, 2]]);
    h.touch(p, 'end', [], [[210, 248]]); assert.equal(p._game, scene); assert.equal(p._preview, null);
  }
});

test('晚测量、旧RAF在hide、clear、rest、unload后不能提交、绘图或写预算', async () => {
  for (const boundary of ['hide', 'clear', 'rest', 'unload']) {
    const h = await harness(), p = h.enter(); h.act(p, 'visit'); const raf = [...h.rafs.values()][0]; assert.ok(raf);
    h.fault.delay = true; h.touch(p, 'start', [[250, 270]]); assert.equal(h.measures.length, 1);
    const scene = p._game;
    if (boundary === 'hide') p.onHide();
    if (boundary === 'unload') p.onUnload();
    if (boundary === 'clear') h.tap(h.page('mine'), 'clear');
    if (boundary === 'rest') { h.advance(600001); p.tick(); assert.equal(p.data.view, 'rest'); }
    const writes = h.writes(), draws = h.draws(); h.measures.shift()(); raf(100); h.touch(p, 'move', [[230, 250]]); h.touch(p, 'end', [], [[230, 250]]);
    assert.equal(h.draws(), draws); assert.equal(h.writes(), writes);
    assert.equal(p._game, boundary === 'unload' ? null : scene);
  }
});

test('手势已产生preview后hide、clear、rest、unload均不得迟到提交', async () => {
  for (const boundary of ['hide', 'clear', 'rest', 'unload']) {
    const h = await harness(), p = h.enter(), scene = p._game;
    h.touch(p, 'start', [[250, 270]]); h.touch(p, 'move', [[225, 250]]); assert.ok(p._preview);
    if (boundary === 'hide') p.onHide();
    if (boundary === 'unload') p.onUnload();
    if (boundary === 'clear') h.tap(h.page('mine'), 'clear');
    if (boundary === 'rest') { h.advance(600001); p.tick(); }
    const writes = h.writes(); h.touch(p, 'end', [], [[225, 250]]);
    assert.equal(p._game, boundary === 'unload' ? null : scene); assert.equal(h.writes(), writes);
  }
});

test('延迟初始化和手势测量跨resize或手指结束后不得复活旧交互', async () => {
  const h = await harness(); h.fault.delay = true; const p = h.enter(); const oldInit = h.measures.shift();
  p.onResize(); const newInit = h.measures.shift(); const draws = h.draws(); oldInit(); assert.equal(h.draws(), draws);
  newInit(); assert.ok(h.draws() > draws);
  h.touch(p, 'start', [[250, 270]]); h.touch(p, 'end', [], [[250, 270]]); const scene = p._game;
  h.measures.shift()(); assert.equal(p._gesture, null); assert.equal(p._game, scene);
});

test('共享预算写失败仍累计；冷启已有休息保留，Canvas失败仍可按钮完成愿望', async () => {
  const h = await harness(); h.storage.set(KEY, { ...plain(h.api.readState()), limit: 5 }); h.fault.query = true;
  const p = h.enter(); assert.equal(p.data.canvasError, true); h.tucked(p); h.wish(p, 'travel'); h.act(p, 'visit');
  assert.equal(p._game.visit.wishMet, true); h.act(p, 'restore'); h.act(p, 'fine'); h.nudge(p, 'down'); assert.equal(p._game.fox.place, 'desk');
  h.advance(120000); h.fault.write = true; p.tick(); h.tap(p, 'home'); p.onHide(); h.fault.write = false;
  const next = h.enter(); assert.equal(h.storage.get(KEY).budget.used, 120000);
  h.advance(180001); next.tick(); assert.equal(next.data.view, 'rest');
  const record = structuredClone(h.storage.get(KEY)); const cold = await harness(); cold.storage.set(KEY, record);
  const direct = cold.page('hide'); assert.equal(direct.data.view, 'rest'); assert.equal(cold.api.paperHidePrepared(), false);
  assert.equal(cold.storage.get(KEY).budget.restUntil, record.budget.restUntil);
});

test('旧token与退出失败跨hide/show、新退出和clear不得解除新生命周期', async () => {
  const h = await harness(), p = h.enter(); h.act(p, 'tools'); const stale = h.credential(p, 'action', 'book'); h.act(p, 'book');
  const scene = p._game, writes = h.writes(); p.action(stale); assert.equal(p._game, scene); assert.equal(h.writes(), writes);
  h.tap(p, 'home'); const first = h.navigation.at(-1); p.onHide(); p.onShow(); h.tap(p, 'home'); const second = h.navigation.at(-1);
  const count = h.writes(); first.fail(); assert.equal(p._leaving, true); assert.equal(h.intervals.size, 0); assert.equal(h.writes(), count);
  second.fail(); assert.equal(p._leaving, false); assert.equal(h.intervals.size, 1);
  h.tap(p, 'home'); const third = h.navigation.at(-1); h.tap(h.page('mine'), 'clear'); const cleared = h.writes();
  third.fail(); p.action(stale); p.onHide(); assert.equal(h.writes(), cleared); assert.equal(h.storage.has(KEY), false);
});

test('测量等待中出现多指不得晚创建手势', async () => {
  const h = await harness(), p = h.enter(); h.fault.delay = true;
  h.touch(p, 'start', [[250, 270]]); h.touch(p, 'move', [[250, 270], [260, 280, 2]]);
  h.measures.shift()(); assert.equal(p._gesture, null, '第二触点使等待中的测量作废');
});

test('已有preview遇第二触点不得提交', async () => {
  const h = await harness(), p = h.enter(), scene = p._game;
  h.touch(p, 'start', [[250, 270]]); h.touch(p, 'move', [[230, 250]]); assert.ok(p._preview);
  h.touch(p, 'start', [[230, 250], [260, 280, 2]]); h.touch(p, 'end', [], [[230, 250]]);
  assert.equal(p._game, scene, '多指触摸应取消已有preview');
});

// Native Canvas x/y are already relative to the canvas, unlike clientX/Y.
// Capture the actual template handler and token; no synthetic button can grant play.
function nativeTouchCredential(p, phase, points, changed = points) {
  const find = nodes => nodes.flatMap(node => [node, ...find(node.children)]);
  const node = find(templates.hide).find(node => node.name === 'canvas');
  const attr = { start: 'bindtouchstart', move: 'catchtouchmove', end: 'bindtouchend', cancel: 'bindtouchcancel' }[phase];
  assert.ok(node.attrs[attr], '真实Canvas必须绑定原生相对坐标事件');
  const point = ([x, y, identifier = 1]) => ({ x, y, identifier });
  return { handler: node.attrs[attr], event: { currentTarget: { dataset: { token: value(node.attrs['data-token'], p.data) } }, touches: points.map(point), changedTouches: changed.map(point) } };
}
function nativeTouch(p, phase, points, changed = points) {
  const { handler, event } = nativeTouchCredential(p, phase, points, changed);
  p[handler](event);
}

test('原生相对xy快速start/end无move且测量延迟时仍准确提交拖动', async () => {
  const h = await harness(), p = h.enter(), scene = p._game;
  h.fault.delay = true;
  nativeTouch(p, 'start', [[250, 270]]);
  assert.ok(p._gesture, '相对坐标开始不等待异步测量');
  assert.equal(h.measures.length, 0);
  assert.equal(p._game, scene);
  nativeTouch(p, 'end', [], [[226, 258]]);
  assert.deepEqual(plain(p._game.fox), { x: 198, y: 232, place: 'desk' });
  assert.equal(p._preview, null); assert.equal(p._gesture, null);
});

test('原生xy滚动后不依赖旧left/top，固定舞台高度不覆盖实际测量', async () => {
  const h = await harness(); h.rect.width = 180;
  const p = h.enter();
  assert.equal(p.data.sceneHeight, 240, '默认600px窗口按40%收缩舞台');
  assert.equal(p._rect.height, h.rect.height, '保留真实测量高度，不再强写为Canvas宽度');
  h.rect.left = 777; h.rect.top = -450; h.fault.delay = true;
  nativeTouch(p, 'start', [[125, 135]]);
  nativeTouch(p, 'end', [], [[113, 129]]);
  assert.deepEqual(plain(p._game.fox), { x: 198, y: 232, place: 'desk' });
  assert.equal(h.measures.length, 0, '滚动不要求通过异步left/top重测才能处理相对坐标');
});

test('原生xy路径保留第二指、取消、旧token、后台的交互守卫', async () => {
  const h = await harness(), p = h.enter(); h.fault.delay = true;
  const stale = nativeTouchCredential(p, 'start', [[250, 270]]);
  h.act(p, 'book'); const scene = p._game, writes = h.writes();
  p[stale.handler](stale.event); nativeTouch(p, 'end', [], [[226, 258]]);
  assert.equal(p._game, scene); assert.equal(h.writes(), writes);
  nativeTouch(p, 'start', [[250, 270]]); nativeTouch(p, 'move', [[226, 258]]); assert.ok(p._preview);
  nativeTouch(p, 'start', [[226, 258], [260, 280, 2]]); nativeTouch(p, 'end', [], [[226, 258]]);
  assert.equal(p._game, scene); assert.equal(p._gesture, null);
  nativeTouch(p, 'start', [[250, 270]]); nativeTouch(p, 'cancel', []); nativeTouch(p, 'end', [], [[226, 258]]);
  assert.equal(p._game, scene);
  nativeTouch(p, 'start', [[250, 270]]); p.onHide(); const hiddenWrites = h.writes();
  nativeTouch(p, 'end', [], [[226, 258]]);
  assert.equal(p._game, scene); assert.equal(h.writes(), hiddenWrites);
});

test('非方形360x200 Canvas左右留白80，中心xy点映射到180x180世界坐标', async () => {
  const h = await harness(); h.rect.height = 200;
  const p = h.enter();
  nativeTouch(p, 'start', [[180, 100]]);
  assert.deepEqual(plain(p._gesture.start), { x: 180, y: 180 });
  nativeTouch(p, 'end', [], [[180, 100]]);
  assert.deepEqual(plain(p._game.fox), { x: 140, y: 142, place: 'desk' });
});

test('非方形Canvas左右留白拒绝native和client点选及越界拖动提交', async () => {
  const h = await harness(); h.rect.height = 200;
  const p = h.enter(), scene = p._game;
  for (const x of [0, 40, 79, 281, 320, 360]) {
    nativeTouch(p, 'start', [[x, 100]]); nativeTouch(p, 'end', [], [[x, 100]]);
    assert.equal(p._game, scene); assert.equal(p._gesture, null);
    h.touch(p, 'start', [[x, 100]]); h.touch(p, 'end', [], [[x, 100]]);
    assert.equal(p._game, scene); assert.equal(p._gesture, null);
  }
  nativeTouch(p, 'start', [[220, 150]]); nativeTouch(p, 'end', [], [[40, 140]]);
  assert.equal(p._game, scene, '有效区域开始后在留白结束不能误放置');
});

test('非方形Canvas原生快速drag无move沿letterbox换算提交，不等待重测', async () => {
  const h = await harness(); h.rect.height = 200;
  const p = h.enter(); h.fault.delay = true;
  nativeTouch(p, 'start', [[220, 150]]);
  assert.deepEqual(plain(p._gesture.start), { x: 252, y: 270 });
  nativeTouch(p, 'end', [], [[200, 140]]);
  assert.deepEqual(plain(p._game.fox), { x: 186, y: 226, place: 'desk' });
  assert.equal(h.measures.length, 0);
});

test('非方形Canvas clientXY使用滚动后fresh rect并减相同左右inset', async () => {
  const h = await harness(); h.rect.height = 200;
  const p = h.enter(); h.rect.left = 90; h.rect.top = -120; h.fault.delay = true;
  h.touch(p, 'start', [[220, 150]]);
  assert.equal(p._gesture, null); assert.equal(h.measures.length, 1);
  h.measures.shift()(); assert.deepEqual(plain(p._gesture.start), { x: 252, y: 270 });
  h.touch(p, 'end', [], [[200, 140]]);
  assert.deepEqual(plain(p._game.fox), { x: 186, y: 226, place: 'desk' });
});

test('窗口700缩到400时舞台280缩到160，只在布局callback完成后初始化Canvas', async () => {
  const h = await harness(); h.viewport.windowHeight = 700;
  const p = h.enter(); assert.equal(p.data.sceneHeight, 280);
  const callbacks = [], set = p.setData;
  p.setData = (patch, done) => { set(patch); if (done) callbacks.push(done); };
  h.fault.delay = true; h.viewport.windowHeight = 400;
  const writes = h.writes(), draws = h.draws(), scene = p._game;
  p.onResize();
  assert.equal(p.data.sceneHeight, 160); assert.equal(callbacks.length, 1);
  assert.equal(h.measures.length, 0, '布局尚未确认时不能查询旧尺寸');
  assert.equal(p._canvas, null); assert.equal(h.draws(), draws); assert.equal(h.writes(), writes);
  h.rect.height = 160; callbacks.shift()();
  assert.equal(h.measures.length, 1, '布局callback才发起节点查询');
  assert.equal(h.draws(), draws);
  h.measures.shift()();
  assert.ok(p._canvas); assert.equal(p._rect.height, 160); assert.ok(h.draws() > draws);
  assert.equal(p._game, scene); assert.equal(h.writes(), writes);
});

test('resize使旧测量失效；晚布局callback跨hide、clear或新resize不绘图不写预算', async () => {
  for (const boundary of ['hide', 'clear', 'resize']) {
    const h = await harness(), p = h.enter(); h.fault.delay = true;
    p.initCanvas(); assert.equal(h.measures.length, 1); const oldMeasure = h.measures.shift();
    const callbacks = [], set = p.setData;
    p.setData = (patch, done) => { set(patch); if (done) callbacks.push(done); };
    h.viewport.windowHeight = 400; p.onResize(); assert.equal(callbacks.length, 1);
    const staleLayout = callbacks.shift();
    if (boundary === 'hide') p.onHide();
    if (boundary === 'clear') h.tap(h.page('mine'), 'clear');
    if (boundary === 'resize') { h.viewport.windowHeight = 700; p.onResize(); assert.equal(callbacks.length, 1); }
    const writes = h.writes(), draws = h.draws();
    staleLayout(); oldMeasure();
    assert.equal(h.measures.length, 0, `${boundary}后旧布局callback不得发起查询`);
    assert.equal(h.draws(), draws); assert.equal(h.writes(), writes); assert.equal(p._canvas, null);
    if (boundary === 'resize') {
      assert.equal(p.data.sceneHeight, 280); h.rect.height = 280;
      callbacks.shift()(); assert.equal(h.measures.length, 1);
      h.measures.shift()(); assert.ok(h.draws() > draws); assert.equal(p._rect.height, 280);
      assert.equal(h.writes(), writes);
    }
  }
});

test('resize布局等待期间翻书、选择或换愿望不作废Canvas初始化，恢复后绘制最新状态', async () => {
  for (const action of ['book', 'select', 'wish']) {
    const h = await harness(), p = h.enter(), callbacks = [], set = p.setData;
    p.setData = (patch, done) => { set(patch); if (done) callbacks.push(done); };
    const calls = [], originalContext = h.canvas.getContext();
    h.canvas.getContext = () => new Proxy(originalContext, {
      get(target, key) {
        const member = target[key];
        return typeof member === 'function' ? (...args) => { calls.push([key, ...args]); return member(...args); } : member;
      },
      set(target, key, value) { target[key] = value; return true; },
    });
    const rendered = [], draw = p.draw;
    p.draw = function (...args) {
      if (this._ctx && this._canvas) rendered.push({ game: this._game, selected: this.data.selected });
      return draw.apply(this, args);
    };
    h.fault.delay = true; h.viewport.windowHeight = 400; p.onResize();
    const resizeSession = p._session, canvasGeneration = p._canvasGen;
    assert.equal(callbacks.length, 1); assert.equal(p._canvas, null); assert.equal(h.measures.length, 0);
    if (action === 'book') h.act(p, 'book');
    if (action === 'select') h.select(p, 'book');
    if (action === 'wish') h.wish(p, 'stay');
    assert.ok(p._session > resizeSession, `${action}确实改变交互session`);
    assert.equal(p._canvasGen, canvasGeneration, '普通操作没有替换Canvas生命周期');
    const latest = p._game, selected = p.data.selected, writes = h.writes(), draws = h.draws();
    callbacks.shift()(); assert.equal(h.measures.length, 1, `${action}不能让布局callback永久丢失`);
    h.rect.height = 160; h.measures.shift()();
    assert.ok(p._canvas); assert.equal(p.data.canvasError, false); assert.ok(h.draws() > draws);
    assert.equal(rendered.at(-1).game, latest); assert.equal(rendered.at(-1).selected, selected);
    assert.equal(p._game, latest); assert.equal(h.writes(), writes);
    if (action === 'book') {
      assert.equal(latest.book.open, true);
      assert.ok(calls.some(call => call[0] === 'fillRect' && call[1] === latest.book.x + 5 && call[2] === latest.book.y + 5 && call[3] === 122 && call[4] === 106), '实际绘制已翻开的书页');
    }
    if (action === 'select') assert.ok(calls.some(call => call[0] === 'strokeRect' && call[1] === latest.book.x - 4 && call[2] === latest.book.y - 4 && call[3] === 140 && call[4] === 124), '实际绘制最新蓝书选择标记');
    if (action === 'wish') assert.equal(rendered.at(-1).game.wish, 'stay');
  }
});


test('首局折叠摆放不隐藏主动作；展开、邀请、放回保持按钮路径，休息时无主动作', async () => {
  const h = await harness(), p = h.enter();
  assert.equal(p.data.tools, false);
  assert.ok(!buttons(templates.hide, p.data).some(b => b.handler === 'select'));
  h.act(p, 'tools'); h.tucked(p); h.wish(p, 'travel'); h.act(p, 'visit');
  assert.equal(p.data.tools, true, '邀请后保留已展开的摆放区');
  assert.equal(p._game.visit.travels, true); h.act(p, 'restore');
  assert.equal(p.data.tools, true); assert.equal(p._game.holding, false);
  const stale = h.credential(p, 'action', 'visit');
  h.advance(600001); p.tick(); assert.equal(p.data.view, 'rest');
  assert.ok(!buttons(templates.hide, p.data).some(b => b.handler === 'action'));
  const scene = p._game; p.action(stale); assert.equal(p._game, scene);
});

test('结果锚点仅新邀请变更，tick与paint不拉回滚动；结果使用真实前后关系', async () => {
  const h = await harness(), p = h.enter();
  h.act(p, 'visit'); const first = p.data.resultAnchor;
  assert.ok(first); assert.equal(first, `hs-result-${p.data.resultId}`);
  assert.equal(p.data.game.visit.before, '整只狐狸都看见了。');
  assert.equal(p.data.game.visit.travels, false);
  const anchorWrites = [], set = p.setData;
  p.setData = (patch, done) => { if ('resultAnchor' in patch) anchorWrites.push(patch.resultAnchor); set(patch, done); };
  p.tick(); p.paint(); assert.deepEqual(anchorWrites, [], '周期刷新不能重发滚动锚点');
  h.act(p, 'restore'); assert.equal(p.data.resultAnchor, '');
  h.tucked(p); h.wish(p, 'travel'); h.act(p, 'visit');
  assert.notEqual(p.data.resultAnchor, first); assert.equal(p.data.game.visit.travels, true);
  assert.equal(p.data.game.visit.wishMet, true);
});

test('Canvas不可用时原生摆放和微调直接展开，仍能完成留桌与随书两种结果', async () => {
  const h = await harness(); h.fault.query = true; const p = h.enter();
  assert.equal(p.data.canvasError, true); assert.equal(p.data.tools, true); assert.equal(p.data.fine, true);
  h.nudge(p, 'left'); h.wish(p, 'stay'); h.act(p, 'visit');
  assert.equal(p._game.visit.wishMet, true); h.act(p, 'restore');
  h.tucked(p); h.wish(p, 'travel'); h.act(p, 'visit');
  assert.equal(p._game.visit.wishMet, true);
});

test('原生结果节点渲染完成后才定位，晚callback跨普通动作和生命周期不得抢滚动', async () => {
  for (const boundary of ['none', 'tools', 'restore', 'wish', 'hide', 'clear', 'rest', 'resize']) {
    const h = await harness(), p = h.enter(), callbacks = [], set = p.setData, anchors = [];
    p.setData = (patch, done) => { if (patch.resultAnchor) anchors.push(patch.resultAnchor); set(patch); if (done) callbacks.push(done); };
    h.act(p, 'visit'); assert.equal(callbacks.length, 1); assert.equal(p.data.resultAnchor, '');
    const layoutDone = callbacks.shift();
    if (boundary === 'tools') h.act(p, 'tools');
    if (boundary === 'restore') h.act(p, 'restore');
    if (boundary === 'wish') h.wish(p, 'stay');
    if (boundary === 'hide') p.onHide();
    if (boundary === 'clear') h.tap(h.page('mine'), 'clear');
    if (boundary === 'rest') { h.advance(600001); p.tick(); }
    if (boundary === 'resize') p.onResize();
    const scene = p._game, writes = h.writes(); layoutDone();
    assert.equal(anchors.length, boundary === 'none' ? 1 : 0, `${boundary}晚布局callback不应抢滚动`);
    assert.equal(p._game, scene); assert.equal(h.writes(), writes);
    if (boundary === 'none') { p.paint(); p.tick(); assert.equal(anchors.length, 1, '时钟不重复定位'); }
  }
});
