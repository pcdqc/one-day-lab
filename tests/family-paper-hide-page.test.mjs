import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { bundleMiniProgram } from '../scripts/mini-bundle.mjs';
import { hideSceneTargets, hideTuckRect } from '../packages/family/paper-hide.ts';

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
function buttons(nodes, scope, result = [], includeDisabled = false) {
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
      if (node.name === 'button' && a.bindtap && (includeDisabled || !value(a.disabled, local))) {
        const dataset = Object.fromEntries(Object.entries(a).filter(([key]) => key.startsWith('data-')).map(([key, raw]) => [key.slice(5), value(raw, local)]));
        result.push({ handler: a.bindtap, event: { currentTarget: { dataset } } });
      }
      buttons(node.children, local, result, includeDisabled);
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
  function flush(p) {
    for (let n = 0; rafs.size && n < 8; n++) {
      const pending = [...rafs.values()]; rafs.clear();
      for (const callback of pending) callback(n * 1000);
    }
    assert.equal(rafs.size, 0, '呈现必须有界完成');
    assert.equal(p.data.busy, false);
  }
  const openTools = p => { if (!p.data.tools) tap(p, 'action', 'tools'); };
  const act = (p, action) => { if (['book', 'curtain', 'tuck', 'fine'].includes(action)) openTools(p); tap(p, 'action', action); flush(p); };
  function enter() {
    const home = page('home'); tap(home, 'paperHide');
    if (home.data.mode === 'hide-prepare') tap(home, 'confirmPaperHide');
    assert.equal(navigation.at(-1).url, '/subpackages/paper-fox/hide/hide');
    home.onHide(); return page('hide');
  }
  const select = (p, object) => { openTools(p); tap(p, 'select', { object }); };
  const wish = (p, wish) => { openTools(p); tap(p, 'wish', { wish }); flush(p); };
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
  return { main, sub, cache, load, facade, api, storage, intervals, timeouts, navigation, toasts, fault, page, credential, tap, act, flush, openTools, enter, select, wish, nudge, touch, drag, tucked, rect, viewport, measures, rafs, canvas, draws: () => draws,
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
    if (method === 'place') { h.touch(p, 'start', [[225, 170]]); h.touch(p, 'end', [], [[225, 170]]); }
    if (method === 'drag') h.drag(p, [119, 105], [215, 121]);
    results.push(plain(p._game.fox));
  }
  assert.deepEqual(results[0], { x: 185, y: 132, place: 'desk' });
  assert.deepEqual(results[1], results[0]); assert.deepEqual(results[2], results[0]);
});

test('布局resize后使用新rect；拖动只在end提交且取消、多指不提交', async () => {
  const h = await harness(), p = h.enter(); h.rect.top = 500; p.onResize();
  const original = p._game; h.touch(p, 'start', [[250, 270]]); h.touch(p, 'move', [[226, 258]]);
  assert.equal(p._game, original); assert.ok(p._preview); h.touch(p, 'end', [], [[226, 258]]);
  assert.deepEqual(plain(p._game.fox), { x: 198, y: 232, place: 'desk' });
  for (const boundary of ['cancel', 'multi']) {
    const scene = p._game; h.touch(p, 'start', [[225, 258]]); h.touch(p, 'move', [[210, 248]]);
    if (boundary === 'cancel') h.touch(p, 'cancel', []); else h.touch(p, 'move', [[210, 248], [220, 250, 2]]);
    h.touch(p, 'end', [], [[210, 248]]); assert.equal(p._game, scene); assert.equal(p._preview, null);
  }
});

test('晚测量与旧RAF分别在hide、clear、rest、unload后不能提交、绘图或写预算', async () => {
  for (const phase of ['raf', 'measure']) for (const boundary of ['hide', 'clear', 'rest', 'unload']) {
    const h = await harness(), p = h.enter(); let raf, measurement;
    if (phase === 'raf') { h.tap(p, 'action', 'visit'); raf = [...h.rafs.values()][0]; assert.ok(raf); assert.equal(p.data.busy, true); }
    else { h.fault.delay = true; p._rect = null; h.touch(p, 'start', [[250, 270]]); assert.equal(h.measures.length, 1); measurement = h.measures.shift(); }
    const scene = p._game;
    if (boundary === 'hide') p.onHide();
    if (boundary === 'unload') p.onUnload();
    if (boundary === 'clear') h.tap(h.page('mine'), 'clear');
    if (boundary === 'rest') { h.advance(600001); p.tick(); assert.equal(p.data.view, 'rest'); }
    const writes = h.writes(), draws = h.draws(); measurement?.(); raf?.(100);
    h.touch(p, 'move', [[230, 250]]); h.touch(p, 'end', [], [[230, 250]]);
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
  newInit(); assert.ok(h.draws() > draws); p._rect = null;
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
  const h = await harness(), p = h.enter(); h.fault.delay = true; p._rect = null;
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
  assert.equal(p.data.sceneHeight, 412, '默认600px窗口保留原生头、话语和动作条空间');
  assert.equal(p._rect.height, h.rect.height, '保留真实测量高度，不再强写为Canvas宽度');
  h.rect.left = 777; h.rect.top = -450; h.fault.delay = true;
  nativeTouch(p, 'start', [[125, 225]]);
  nativeTouch(p, 'end', [], [[113, 219]]);
  assert.deepEqual(plain(p._game.fox), { x: 198, y: 232, place: 'desk' });
  assert.equal(h.measures.length, 0, '滚动不要求通过异步left/top重测才能处理相对坐标');
});

test('原生xy路径保留第二指、取消、旧token、后台的交互守卫', async () => {
  const h = await harness(), p = h.enter();
  const stale = nativeTouchCredential(p, 'start', [[250, 270]]);
  h.act(p, 'book'); h.fault.delay = true; const scene = p._game, writes = h.writes();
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

test('clientXY after resize uses the new post-layout rect and the same letterbox', async () => {
  const h = await harness(); h.rect.height = 200;
  const p = h.enter(); h.rect.left = 90; h.rect.top = -120; h.fault.delay = true;
  p.onResize(); assert.equal(p._canvas, null); h.measures.shift()();
  h.touch(p, 'start', [[220, 150]]);
  assert.deepEqual(plain(p._gesture.start), { x: 252, y: 270 });
  h.touch(p, 'end', [], [[200, 140]]);
  assert.deepEqual(plain(p._game.fox), { x: 186, y: 226, place: 'desk' });
  assert.equal(h.measures.length, 0);
});

test('非滚动场景仅clientXY的快速点页角及点选放置不等待测量回调', async () => {
  const h = await harness(), p = h.enter(); h.fault.delay = true;
  h.touch(p, 'start', [[43, 161]]); h.touch(p, 'end', [], [[43, 161]]); h.flush(p);
  assert.equal(p._game.book.open, true, '短触摸在异步查询返回前结束也要翻书');
  h.touch(p, 'start', [[90, 203]]); h.touch(p, 'end', [], [[90, 203]]);
  assert.equal(p.data.selected, 'book');
  h.touch(p, 'start', [[220, 320]]); h.touch(p, 'end', [], [[220, 320]]);
  assert.deepEqual(plain(p._game.book), { x: 154, y: 230, open: true });
  assert.equal(h.measures.length, 0, '固定非滚动画布使用本代初始化后的真实rect');
});

test('窗口700缩到400时舞台512缩到212，只在布局callback完成后初始化Canvas', async () => {
  const h = await harness(); h.viewport.windowHeight = 700;
  const p = h.enter(); assert.equal(p.data.sceneHeight, 512);
  const callbacks = [], set = p.setData;
  p.setData = (patch, done) => { set(patch); if (done) callbacks.push(done); };
  h.fault.delay = true; h.viewport.windowHeight = 400;
  const writes = h.writes(), draws = h.draws(), scene = p._game;
  p.onResize();
  assert.equal(p.data.sceneHeight, 212); assert.equal(callbacks.length, 1);
  assert.equal(h.measures.length, 0, '布局尚未确认时不能查询旧尺寸');
  assert.equal(p._canvas, null); assert.equal(h.draws(), draws); assert.equal(h.writes(), writes);
  h.rect.height = 212; callbacks.shift()();
  assert.equal(h.measures.length, 1, '布局callback才发起节点查询');
  assert.equal(h.draws(), draws);
  h.measures.shift()();
  assert.ok(p._canvas); assert.equal(p._rect.height, 212); assert.ok(h.draws() > draws);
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
      assert.equal(p.data.sceneHeight, 512); h.rect.height = 512;
      callbacks.shift()(); assert.equal(h.measures.length, 1);
      h.measures.shift()(); assert.ok(h.draws() > draws); assert.equal(p._rect.height, 512);
      assert.equal(h.writes(), writes);
    }
  }
});

test('resize布局等待期间翻书、选择或换愿望不作废Canvas初始化，恢复后绘制最新状态', async () => {
  for (const action of ['book', 'select', 'wish']) {
    const h = await harness(), p = h.enter(); h.openTools(p);
    const callbacks = [], set = p.setData;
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
    h.rect.height = 212; h.measures.shift()();
    assert.ok(p._canvas); assert.equal(p.data.canvasError, false); assert.ok(h.draws() > draws);
    assert.equal(rendered.at(-1).game, latest); assert.equal(rendered.at(-1).selected, selected);
    assert.equal(p._game, latest); assert.equal(h.writes(), writes);
    if (action === 'book') {
      assert.equal(latest.book.open, true);
      assert.ok(calls.some(call => call[0] === 'moveTo' && call[1] === latest.book.x + 76 && call[2] === latest.book.y + 34), '实际绘制已翻开的书页');
    }
    if (action === 'select') assert.ok(calls.some(call => call[0] === 'moveTo' && call[1] === latest.book.x - 3 && call[2] === latest.book.y + 9), '实际绘制最新蓝书选择标记');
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

test('新主流程无滚动锚点，tick与paint不发送滚动，短话保持真实拿书关系', async () => {
  const h = await harness(), p = h.enter(), updates = [], set = p.setData;
  p.setData = (patch, done) => { updates.push(patch); set(patch, done); };
  assert.equal(p.data.tools, false); h.act(p, 'visit');
  assert.equal(p._game.visit.before, '整只狐狸都看见了。'); assert.equal(p._game.visit.travels, false);
  assert.match(p.data.stageLine, /留在桌上/); p.tick(); p.paint();
  assert.ok(updates.every(patch => !Object.keys(patch).some(key => /scroll|Anchor|resultId/.test(key))));
  assert.ok(!('resultAnchor' in p.data));
  const template = fs.readFileSync(path.join(source, 'subpackages/paper-fox/hide/hide.wxml'), 'utf8');
  assert.doesNotMatch(template, /scroll-into-view|scroll-top|hs-result-/);
  h.act(p, 'restore'); h.tucked(p); h.wish(p, 'travel'); h.act(p, 'visit');
  assert.equal(p._game.visit.travels, true); assert.equal(p._game.visit.wishMet, true); assert.match(p.data.stageLine, /一起走/);
});

test('Canvas不可用时原生摆放和微调直接展开，仍能完成留桌与随书两种结果', async () => {
  const h = await harness(); h.fault.query = true; const p = h.enter();
  assert.equal(p.data.canvasError, true); assert.equal(p.data.tools, true); assert.equal(p.data.fine, true);
  assert.match(p.data.stageLine, /先翻书.*夹入/); assert.doesNotMatch(p.data.stageLine, /拖/);
  h.nudge(p, 'left'); h.wish(p, 'stay'); h.act(p, 'visit');
  assert.equal(p._game.visit.wishMet, true); h.act(p, 'restore');
  h.tucked(p); h.wish(p, 'travel'); h.act(p, 'visit');
  assert.equal(p._game.visit.wishMet, true);
});

test('晚tools布局callback跨隐藏、清除、休息、新resize和新tools布局不能复活旧Canvas', async () => {
  for (const boundary of ['hide', 'clear', 'rest', 'resize', 'tools', 'unload']) {
    const h = await harness(), p = h.enter(), callbacks = [], set = p.setData;
    p.setData = (patch, done) => { set(patch); if (done) callbacks.push(done); };
    h.tap(p, 'action', 'tools'); assert.equal(callbacks.length, 1); const old = callbacks.shift();
    if (boundary === 'hide') p.onHide();
    if (boundary === 'unload') p.onUnload();
    if (boundary === 'clear') h.tap(h.page('mine'), 'clear');
    if (boundary === 'rest') { h.advance(600001); p.tick(); }
    if (boundary === 'resize') p.onResize();
    if (boundary === 'tools') h.tap(p, 'action', 'tools');
    const draws = h.draws(), writes = h.writes(), scene = p._game; old();
    assert.equal(h.draws(), draws); assert.equal(h.writes(), writes); assert.equal(p._game, scene); assert.equal(p._canvas, null);
  }
});

const worldTouch = (h, p, phase, points, changed = points) => {
  const side = Math.min(h.rect.width, h.rect.height), left = (h.rect.width - side) / 2, top = (h.rect.height - side) / 2;
  const convert = ([x, y, id = 1]) => [left + x * side / 360, top + y * side / 360, id];
  nativeTouch(p, phase, points.map(convert), changed.map(convert));
};
function sceneTap(h, p, id, settle = true) {
  const target = hideSceneTargets(p._game).find(t => t.id === id && t.enabled);
  assert.ok(target, '真实共享场景目标可用：' + id);
  const point = [target.rect.x + target.rect.width / 2, target.rect.y + target.rect.height / 2];
  worldTouch(h, p, 'start', [point]); worldTouch(h, p, 'end', [], [point]);
  if (settle) h.flush(p);
}
function rejectedButton(p, handler, match) {
  const node = buttons(templates.hide, p.data, [], true).find(b => b.handler === handler && Object.entries(match).every(([key, v]) => b.event.currentTarget.dataset[key] === v));
  assert.ok(node, '拒绝路径仍须来自当前真实模板节点');
  return structuredClone(node.event);
}

test('奶奶脸触点跟随抬书姿态，且不抢走抬起书上可见狐狸的拖动', async () => {
  const h = await harness(), p = h.enter();
  p.commit({ type: 'move', object: 'book', x: 110, y: 145 }); h.flush(p);
  h.act(p, 'visit');
  worldTouch(h, p, 'start', [[268, 62]]); worldTouch(h, p, 'end', [], [[268, 62]]); h.flush(p);
  assert.equal(p._game.holding, false, '点击实际挪位后的脸放回书');
  assert.deepEqual(JSON.parse(JSON.stringify(p._game.fox)), { x: 222, y: 244, place: 'desk' });
  p.commit({ type: 'move', object: 'book', x: 100, y: 145 }); h.flush(p);
  h.tucked(p); h.act(p, 'visit');
  worldTouch(h, p, 'start', [[190, 106]]);
  assert.equal(p._gesture.object, 'fox'); assert.equal(p._gesture.action, null);
  worldTouch(h, p, 'move', [[210, 160]]); worldTouch(h, p, 'end', [], [[210, 160]]); h.flush(p);
  assert.equal(p._game.holding, true, '拖狐不能意外放回书');
  assert.equal(p._game.fox.place, 'desk');
});

test('主动作条真实原生48CSS按钮常驻且无overlay依赖，默认无滚动控制台', async () => {
  const h = await harness(), p = h.enter();
  // Walk the parsed template without treating native layout as an emulated device.
  const walk = list => list.flatMap(node => [node, ...walk(node.children)]);
  const dock = walk(templates.hide).find(node => node.attrs.class === 'hs-dock');
  assert.equal(dock.name, 'view'); assert.equal(dock.children.filter(node => node.name === 'button').length, 3);
  assert.deepEqual(buttons(dock.children, p.data).map(b => b.event.currentTarget.dataset.action), ['book', 'wind', 'visit']);
  assert.equal(p.data.tools, false); assert.ok(!buttons(templates.hide, p.data).some(b => b.handler === 'select'));
  const css = fs.readFileSync(path.join(source, 'subpackages/paper-fox/hide/hide.wxss'), 'utf8');
  assert.match(css, /\.hs-dock>button\{[^}]*min-height:48px/);
  assert.match(css, /\.hs button\{[^}]*min-height:48px/);
  assert.ok(!dock.children.some(node => node.name === 'cover-view'), '核心路径使用Canvas外原生按钮');
});

test('试风移动和不移动均提交一次effect反馈，RAF不改规则不写额外记录', async () => {
  for (const stopped of [false, true]) {
    const h = await harness(), p = h.enter(); if (stopped) sceneTap(h, p, 'curtain');
    const before = plain(h.storage.get(KEY)), initial = p._game;
    h.tap(p, 'action', 'wind');
    assert.equal(p.data.busy, true); assert.ok(p._effect); assert.equal(p._effect.reason, stopped ? 'curtain' : 'moved');
    assert.equal(p._game.fox.x, stopped ? 222 : 150); assert.equal(p._game.fox.place, 'desk');
    assert.notEqual(p._game, initial); assert.ok(p.data.stageLine);
    const committed = p._game, effect = p._effect, writes = h.writes(), token = p.data.token;
    h.flush(p);
    assert.equal(p._game, committed); assert.equal(p._effect, effect); assert.equal(p.data.token, token); assert.equal(h.writes(), writes);
    const omitBudget = ({ budget, ...rest }) => rest;
    assert.deepEqual(omitBudget(plain(h.storage.get(KEY))), omitBudget(before));
    assert.ok(!Object.keys(h.storage.get(KEY)).some(key => /wind|effect|attempt/i.test(key)));
    sceneTap(h, p, 'book'); assert.equal(p._effect, null, '下一次有效非风动作清除旧风提示');
  }
});

test('busy禁用物件并拒绝当前凭据；关动效立即静态终态，旧RAF不能复活', async () => {
  const h = await harness(), p = h.enter(); h.tap(p, 'action', 'wind');
  const oldRAF = [...h.rafs.values()][0], scene = p._game; assert.equal(p.data.busy, true);
  assert.ok(!buttons(templates.hide, p.data).some(b => b.handler === 'action' && ['book', 'wind', 'visit', 'tools'].includes(b.event.currentTarget.dataset.action)));
  p.action(rejectedButton(p, 'action', { action: 'book' }));
  worldTouch(h, p, 'start', [[250, 270]]); worldTouch(h, p, 'end', [], [[200, 240]]);
  assert.equal(p._game, scene); assert.equal(p._gesture, null); assert.equal(p.data.tools, false);
  assert.equal(p.data.busy, true); assert.equal(h.rafs.size, 1, '被拒绝的触摸结束不能取消呈现');
  h.tap(p, 'action', 'motion'); assert.equal(p.data.motion, false); assert.equal(p.data.busy, false);
  assert.equal(p._game, scene); assert.equal(p._game.fox.x, 150);
  const draws = h.draws(), writes = h.writes(); oldRAF(1000);
  assert.equal(h.draws(), draws); assert.equal(h.writes(), writes);
  h.tap(p, 'action', 'visit'); assert.equal(p.data.busy, false); assert.equal(p._game.holding, true);
});

test('风翻页拿书忙时的end/cancel和多指序列均不取消RAF，仍正常绘出提交终态', async () => {
  for (const action of ['wind', 'book', 'visit']) for (const input of ['end', 'cancel', 'multi']) {
    const h = await harness(), p = h.enter(); h.tap(p, 'action', action);
    const committed = p._game, first = [...h.rafs.values()][0]; assert.ok(first);
    h.rafs.clear(); first(0);
    const pending = [...h.rafs.keys()], draws = h.draws();
    worldTouch(h, p, 'start', [[250, 270]]);
    if (input === 'multi') worldTouch(h, p, 'move', [[240, 250], [245, 255, 2]]);
    if (input === 'cancel') worldTouch(h, p, 'cancel', []);
    worldTouch(h, p, 'end', [], [[240, 250]]);
    assert.equal(p.data.busy, true, action + '/' + input);
    assert.deepEqual([...h.rafs.keys()], pending); assert.equal(h.draws(), draws);
    assert.equal(p._game, committed); h.flush(p);
    assert.ok(h.draws() > draws, '最终帧实际继续绘制'); assert.equal(p._game, committed);
  }
});

test('真实场景帘环与帘身遵守前景命中，与原生开帘按钮一致', async () => {
  for (const point of [[314, 261], [314, 240]]) {
    const h = await harness(), p = h.enter();
    p.commit({ type: 'move', object: 'book', x: 200, y: 200 }); h.flush(p);
    h.act(p, 'book'); h.select(p, 'curtain'); h.act(p, 'curtain'); h.select(p, 'fox');
    worldTouch(h, p, 'start', [point]); worldTouch(h, p, 'end', [], [point]); h.flush(p);
    assert.equal(p._game.curtainOpen, true); assert.equal(p._game.fox.place, 'desk');
  }
});

test('首行动提示选中不消失，有效动作后消失，后台不重播，新的局重新提示', async () => {
  const h = await harness(), p = h.enter(); const intro = p.data.stageLine;
  assert.match(intro, /拖一拖狐狸/); h.select(p, 'book'); assert.equal(p.data.stageLine, intro);
  h.act(p, 'book'); assert.doesNotMatch(p.data.stageLine, /拖一拖/);
  p.onHide(); p.onShow(); assert.doesNotMatch(p.data.stageLine, /拖一拖/);
  p.onUnload(); const next = h.enter(); assert.match(next.data.stageLine, /拖一拖狐狸/);
});

test('同局仅换压住与夹入：风后可预测，揭晓后邀请另一固定方式，旧原因不跨新布局归因', async () => {
  const h = await harness(), p = h.enter(); h.act(p, 'book');
  p.commit({ type: 'move', object: 'book', x: 62, y: 184 }); h.flush(p);
  p.commit({ type: 'move', object: 'fox', x: 100, y: 210 }); h.flush(p);
  const book = plain(p._game.book), curtain = p._game.curtainOpen;
  h.tap(p, 'action', 'wind'); h.flush(p); assert.match(p.data.stageLine, /书压住.*风吹不动/); assert.match(p.data.stageLine, /会跟走吗/);
  h.tap(p, 'action', 'visit'); h.flush(p); assert.match(p.data.stageLine, /留在桌上/); assert.match(p.data.stageLine, /夹进书页/);
  h.tap(p, 'action', 'restore'); h.flush(p); h.act(p, 'tuck');
  h.tap(p, 'action', 'wind'); h.flush(p); assert.match(p.data.stageLine, /页边夹住/); assert.match(p.data.stageLine, /会跟走吗/);
  h.tap(p, 'action', 'visit'); h.flush(p); assert.match(p.data.stageLine, /一起走/); assert.match(p.data.stageLine, /只用书压住/);
  assert.deepEqual(plain(p._game.book), book); assert.equal(p._game.curtainOpen, curtain);
  h.tap(p, 'action', 'restore'); h.flush(p);
  p.commit({ type: 'move', object: 'fox', x: 100, y: 210 }); h.flush(p);
  h.tap(p, 'action', 'wind'); h.flush(p);
  p.commit({ type: 'move', object: 'book', x: 12, y: 145 }); h.flush(p);
  h.tap(p, 'action', 'visit'); h.flush(p);
  assert.doesNotMatch(p.data.stageLine, /夹进书页|压住/, '布局改动后不能借旧风原因归因');
});

test('Canvas共享目标可直接翻页夹入拉帘试风邀请放回，与辅助动作完全等价', async () => {
  const direct = await harness(), p = direct.enter();
  sceneTap(direct, p, 'book'); assert.equal(p._game.book.open, true);
  sceneTap(direct, p, 'tuck'); assert.equal(p._game.fox.place, 'inside');
  sceneTap(direct, p, 'curtain'); assert.equal(p._game.curtainOpen, false);
  sceneTap(direct, p, 'wind'); assert.equal(p._effect.reason, 'curtain');
  sceneTap(direct, p, 'grandma'); assert.equal(p._game.holding, true); assert.equal(p._game.visit.travels, true);
  sceneTap(direct, p, 'grandma'); assert.equal(p._game.holding, false);
  assert.equal(p.data.tools, false, '整条直接路径不展开面板');
  const assist = await harness(), q = assist.enter(); assist.tucked(q); assist.select(q, 'curtain'); assist.act(q, 'curtain'); assist.act(q, 'wind'); assist.act(q, 'visit'); assist.act(q, 'restore');
  assert.deepEqual(plain(p._game), plain(q._game));
});

test('拖动中心松手进入共享夹口才tuck，经过夹口后取消或松到外边不吸附', async () => {
  for (const kind of ['drop', 'cancel', 'past']) {
    const h = await harness(), p = h.enter(); sceneTap(h, p, 'book');
    const slot = hideTuckRect(p._game), center = [slot.x + 20, slot.y + 26];
    const start = [250, 270], offset = [28, 26], end = [center[0] - 40 + offset[0], center[1] - 38 + offset[1]];
    worldTouch(h, p, 'start', [start]); worldTouch(h, p, 'move', [end]);
    assert.equal(p._game.fox.place, 'desk', 'preview不能预先建立inside');
    if (kind === 'cancel') worldTouch(h, p, 'cancel', []);
    else worldTouch(h, p, 'end', [], [kind === 'past' ? [220, 270] : end]);
    h.flush(p); assert.equal(p._game.fox.place, kind === 'drop' ? 'inside' : 'desk');
  }
});

test('风、翻页、拿书动画跨hide、rest、clear、resize、unload阻止旧RAF且不重放规则', async () => {
  for (const action of ['wind', 'book', 'visit']) for (const boundary of ['hide', 'rest', 'clear', 'resize', 'unload']) {
    const h = await harness(), p = h.enter(); h.tap(p, 'action', action);
    const old = [...h.rafs.values()][0], committed = p._game; assert.ok(old); assert.equal(p.data.busy, true);
    if (boundary === 'hide') p.onHide();
    if (boundary === 'unload') p.onUnload();
    if (boundary === 'clear') h.tap(h.page('mine'), 'clear');
    if (boundary === 'rest') { h.advance(600001); p.tick(); }
    if (boundary === 'resize') p.onResize();
    const draws = h.draws(), writes = h.writes(); old(0); old(1000);
    assert.equal(h.draws(), draws); assert.equal(h.writes(), writes);
    assert.equal(p._game, boundary === 'unload' ? null : committed);
    if (boundary === 'hide') { p.onShow(); assert.equal(p._game, committed); assert.equal(p.data.busy, false); }
  }
});

test('上下居中留白拒绝native与client触摸，中心换算及工具舞台尺寸符合真实布局', async () => {
  const h = await harness(); h.rect.width = 200; h.rect.height = 360;
  const p = h.enter(), scene = p._game;
  for (const y of [0, 40, 79, 281, 320, 360]) {
    nativeTouch(p, 'start', [[100, y]]); nativeTouch(p, 'end', [], [[100, y]]);
    h.touch(p, 'start', [[100, y]]); h.touch(p, 'end', [], [[100, y]]);
    assert.equal(p._game, scene); assert.equal(p._gesture, null);
  }
  nativeTouch(p, 'start', [[100, 180]]); assert.deepEqual(plain(p._gesture.start), { x: 180, y: 180 }); nativeTouch(p, 'cancel', []);
  h.act(p, 'tools'); assert.equal(p.data.sceneHeight, 204);
  h.act(p, 'tools'); assert.equal(p.data.sceneHeight, 412);
});

test('busy期间退出立即生效，当前导航失败恢复静态终态且旧RAF不复活', async () => {
  const h = await harness(), p = h.enter(); h.tap(p, 'action', 'wind');
  const old = [...h.rafs.values()][0], committed = p._game; assert.equal(p.data.busy, true);
  h.tap(p, 'home'); assert.equal(p._leaving, true); assert.equal(h.intervals.size, 0); assert.equal(p.data.busy, false);
  const nav = h.navigation.at(-1), writes = h.writes(), draws = h.draws(); old(0); old(1000);
  assert.equal(h.writes(), writes); assert.equal(h.draws(), draws);
  nav.fail(); assert.equal(p._leaving, false); assert.equal(p.data.busy, false); assert.equal(p._game, committed);
  assert.equal(p._game.fox.x, 150); assert.equal(h.intervals.size, 1);
});
