import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { build } from 'esbuild';
import { bundleMiniProgram } from '../scripts/mini-bundle.mjs';
import { shadowSolved } from '../packages/family/shadow-play.ts';
import { checkShadowDesign } from '../scripts/shadow-play-design-check.mjs';

const base = 'miniprogram/src/subpackages/shadow-play/play/play';
const template = fs.readFileSync(base + '.wxml', 'utf8');
for (const expression of template.matchAll(/{{([\s\S]*?)}}/g)) assert.doesNotMatch(expression[1], /&(?:amp|lt|gt|quot);/, 'WXML表达式实体不能被mock解码掩盖；官方WCC不接受这种表达式');
// Read credentials from the actual visible/enabled WXML. This models template
// state only; it does not emulate native layout, hit-testing or scrolling.
function parseTemplate(text) {
  const root = { children: [] }, stack = [root];
  for (const match of text.matchAll(/<(\/)?([a-z][a-z-]*)([^>]*?)(\/?)>/g)) {
    if (match[1]) { assert.equal(stack.pop().name, match[2]); continue; }
    const attrs = Object.fromEntries([...match[3].matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map(m => [m[1], m[2] ?? true]));
    const node = { name: match[2], attrs, children: [] }; stack.at(-1).children.push(node); if (!match[4]) stack.push(node);
  }
  assert.equal(stack.length, 1); return root.children;
}
const templateNodes = parseTemplate(template);
function value(raw, scope) {
  if (typeof raw !== 'string') return raw;
  const whole = raw.match(/^{{([\s\S]*)}}$/);
  if (whole) return vm.runInNewContext('(' + whole[1] + ')', { ...scope });
  return raw.replace(/{{([\s\S]*?)}}/g, (_, expression) => String(vm.runInNewContext('(' + expression + ')', { ...scope })));
}
function visibleButtons(nodes, scope, includeDisabled = false, result = []) {
  let chain = false, matched = false;
  for (const node of nodes) {
    const a = node.attrs; let visible = true;
    if ('wx:if' in a) { chain = true; matched = visible = Boolean(value(a['wx:if'], scope)); }
    else if ('wx:elif' in a) { assert.ok(chain); visible = !matched && Boolean(value(a['wx:elif'], scope)); matched ||= visible; }
    else if ('wx:else' in a) { assert.ok(chain); visible = !matched; matched = true; }
    else { chain = false; matched = false; }
    if (!visible) continue;
    const render = local => {
      const disabled = Boolean(value(a.disabled, local));
      if (node.name === 'button' && a.bindtap && (!disabled || includeDisabled)) result.push({ handler: a.bindtap, disabled,
        dataset: Object.fromEntries(Object.entries(a).filter(([key]) => key.startsWith('data-')).map(([key, v]) => [key.slice(5), value(v, local)])) });
      visibleButtons(node.children, local, includeDisabled, result);
    };
    if ('wx:for' in a) value(a['wx:for'], scope).forEach((item, index) => render({ ...scope, item, index })); else render(scope);
  }
  return result;
}
const bundle = await build({ entryPoints: [base + '.ts'], bundle: true, write: false, format: 'cjs', platform: 'browser', target: 'es2018', plugins: [{ name: 'simulated-main-runtime', setup(b) { b.onResolve({ filter: /family-runtime\.ts$/ }, () => ({ path: 'shadow-runtime', external: true })); } }] });
function harness({ delayed = false, drawFault = false, queryFault = false, large = false, readFault = false } = {}) {
  let definition, epoch = 0, prepared = false, restUntil = 0, now = 100000, id = 0;
  const pending = [], intervals = new Map(), navigation = [], budgetCalls = [];
  const rect = { left: 12, top: 300, width: 296, height: 48 };
  const viewport = { windowWidth: 320, windowHeight: 504, screenHeight: 568, screenTop: 64, statusBarHeight: 20, pixelRatio: 2, safeArea: { bottom: 568 } };
  const fault = { delayed, drawFault, queryFault, read: readFault, reason: 'read', persisted: true, failActive: false, failPrepare: false };
  const ctx = new Proxy({}, { get: () => () => { if (fault.drawFault) throw Error('simulated draw failure'); }, set: () => true });
  const canvas = { getContext: () => ctx };
  const runtime = { readStateChecked() { return fault.read ? { ok: false, epoch, reason: fault.reason } : { ok: true, epoch, state: { large, budget: { restUntil } } }; }, readFamilySnapshot(active) { budgetCalls.push(active); if (fault.read || (active && fault.failActive)) return { ok: false, epoch, reason: fault.reason }; return { ok: true, epoch, state: { large }, budget: { restUntil }, persisted: fault.persisted }; }, readState: () => ({ large }), childBudget(active) { budgetCalls.push(active); return fault.read ? null : { restUntil }; }, familyClearEpoch: () => epoch, shadowPlayPrepared: () => prepared,
    prepareShadowPlay(e) { if (fault.read || fault.failPrepare || e !== epoch || restUntil > now) return false; prepared = true; return true; } };
  const forbidden = () => { throw Error('No network permitted'); };
  const wx = { getWindowInfo: () => viewport, getSystemInfoSync: () => viewport, reLaunch: options => navigation.push(options), request: forbidden, downloadFile: forbidden, uploadFile: forbidden, connectSocket: forbidden,
    createSelectorQuery() {
      if (fault.queryFault) throw Error('simulated query failure');
      let selector, callback;
      const q = { select(s) { selector = s; return q; }, fields() { return q; }, boundingClientRect(fn) { callback = fn; return q; }, exec(fn) {
        const selected = selector, deliver = () => selected === '#shadowRail' ? callback?.({ ...rect }) : fn?.([{ node: canvas, width: viewport.windowWidth - 24, height: (viewport.windowWidth - 24) / 2 }]);
        if (fault.delayed) pending.push(deliver); else deliver(); return q;
      } }; return q;
    } };
  class Clock extends Date { static now() { return now; } }
  const module = { exports: {} };
  vm.runInNewContext(bundle.outputFiles[0].text, { Page: p => { definition = p; }, wx, module, exports: module.exports, require(name) { assert.equal(name, 'shadow-runtime'); return runtime; }, Date: Clock,
    setInterval(fn) { const i = ++id; intervals.set(i, fn); return i; }, clearInterval(i) { intervals.delete(i); } });
  const p = { ...definition, data: structuredClone(definition.data) };
  p.setData = (patch, done) => { Object.assign(p.data, patch); done?.(); }; p.onLoad(); p.onShow();
  const event = (data = {}) => ({ currentTarget: { dataset: { token: p.data.token, ...data } } });
  const buttons = includeDisabled => visibleButtons(templateNodes, p.data, includeDisabled);
  const tap = (action, data = {}) => {
    const button = buttons(false).find(b => b.handler === 'action' && b.dataset.action === action && Object.entries(data).every(([k, v]) => String(b.dataset[k]) === String(v)));
    assert.ok(button, action + ' must be visible/enabled in actual WXML'); p.action({ currentTarget: { dataset: structuredClone(button.dataset) } });
  };
  const enter = () => p.prepare(event());
  const touch = (phase, points, changed = points, object = p.data.selected) => p[phase]({ ...event({ object }), touches: points.map(([x, y, identifier = 1]) => ({ clientX: x + rect.left, clientY: y + rect.top, identifier })), changedTouches: changed.map(([x, y, identifier = 1]) => ({ clientX: x + rect.left, clientY: y + rect.top, identifier })) });
  return { p, tap, buttons, event, enter, touch, fault, pending, intervals, navigation, budgetCalls, viewport, runtime, setLarge(v) { large = v; },
    advance(ms) { now += ms; }, scroll(delta) { rect.top += delta; p.onPageScroll(); }, expire() { restUntil = now + 5000; }, clearEpoch() { epoch++; prepared = false; }, unprepare() { prepared = false; } };
}

test('影子Page准备后直接第一关，连续动作拒绝旧token；失去当前解不继承合格值', () => {
  const h = harness(), { p } = h; assert.equal(p.data.view, 'prepare'); h.enter(); assert.equal(p._state.level, 1);
  const old = h.event({ action: 'right' }); p.action(old); const x = p._state.boards[0].x; p.action(old); assert.equal(p._state.boards[0].x, x);
  h.tap('right'); h.tap('right'); assert.equal(p.data.solved, true); assert.equal(shadowSolved(p._state), true);
  for (let n = 0; n < 4; n++) h.tap('left'); assert.equal(p.data.solved, false); assert.equal(p._ever, true);
});
test('影子Page六关纯按钮证书，选关保存状态、撤销20步、重摆只改本关', () => {
  const h = harness(); h.enter();
  for (let n = 0; n < 4; n++) h.tap('right'); h.tap('next'); assert.equal(h.p.data.level, 2); h.tap('depth', { value: 2 }); assert.ok(h.p.data.solved);
  h.tap('next'); for (let n = 0; n < 4; n++) h.tap('right'); assert.ok(h.p.data.solved);
  h.tap('next'); h.tap('left'); h.p.select(h.event({ object: 'B' })); h.tap('right'); assert.ok(h.p.data.solved);
  h.tap('next'); h.tap('rotate'); assert.ok(h.p.data.solved);
  h.tap('next'); h.tap('left'); h.tap('left'); assert.ok(h.p.data.solved);
  h.tap('tools'); h.p.chooseLevel(h.event({ level: 1 })); assert.equal(h.p._state.boards[0].x, 1);
  for (let n = 0; n < 30; n++) h.tap(n % 2 ? 'right' : 'left'); assert.equal(h.p._history.length, 20);
  h.tap('tools'); h.tap('undo'); h.tap('reset'); assert.equal(h.p._state.boards[0].x, 0); assert.equal(h.p._history.length, 0);
  h.tap('tools'); h.p.chooseLevel(h.event({ level: 6 })); assert.equal(h.p.data.solved, true);
});
test('影子Page试摆与正式状态分离，取消、纵向滚动、第二指均不提交', () => {
  const h = harness(); h.enter(); const start = JSON.stringify(h.p._state), from = h.p.data.handles[0].left;
  h.touch('touchStart', [[from, 24]]); h.touch('touchMove', [[from + 83, 24]]); assert.equal(h.p.data.previewing, true); assert.equal(JSON.stringify(h.p._state), start); assert.equal(h.p._history.length, 0);
  assert.equal(h.p.data.dragging, true); assert.equal(h.p.data.solved, false); assert.equal(h.p._ever, false, '试摆达标不能记完成');
  h.touch('touchCancel', []); assert.equal(JSON.stringify(h.p._state), start); assert.equal(h.p.data.previewing, false);
  h.touch('touchStart', [[from, 24]]); h.touch('touchMove', [[from + 1, 40]]); assert.equal(h.p._gesture, null); assert.equal(JSON.stringify(h.p._state), start);
  h.touch('touchStart', [[from, 24]]); h.touch('touchMove', [[from + 40, 24], [from, 24, 2]]); assert.equal(h.p._gesture, null); assert.equal(JSON.stringify(h.p._state), start);
  h.touch('touchStart', [[from, 24]]); h.touch('touchMove', [[from + 83, 24]]); h.touch('touchEnd', [], [[from + 83, 24]]); assert.equal(h.p._state.boards[0].x, 1); assert.equal(h.p._history.length, 1);
  const before = h.p.data.token; h.p.select(h.event({ object: 'A' })); assert.equal(h.p.data.token, before, '合成tap被吞掉');
});
test('影子Page纵滑仍可滚页，确认横拖后才锁滚动；滚动刷新坐标并拒绝旧测量', () => {
  const h = harness(); h.enter(); const from = h.p.data.handles[0].left;
  h.touch('touchStart', [[from, 24]]); assert.equal(h.p.data.dragging, false);
  h.touch('touchMove', [[from, 40]]); assert.equal(h.p.data.dragging, false);
  h.scroll(-90); assert.equal(h.p._rail.top, 210);
  h.touch('touchStart', [[from, 24]]); h.touch('touchMove', [[from + 83, 24]]); assert.equal(h.p.data.dragging, true);
  h.scroll(-10); assert.equal(h.p.data.dragging, false); assert.equal(h.p._state.boards[0].x, 0);
  h.touch('touchStart', [[from, 24]]); h.touch('touchMove', [[from + 83, 24]]); h.touch('touchEnd', [], [[from + 83, 24]]); assert.equal(h.p._state.boards[0].x, 1); assert.equal(h.p.data.dragging, false);
  h.fault.delayed = true; h.scroll(-10); const old = h.pending.splice(0); h.scroll(-30); const latest = h.pending.splice(0);
  h.fault.delayed = false; latest.forEach(fn => fn()); const top = h.p._rail.top; old.forEach(fn => fn()); assert.equal(h.p._rail.top, top);
  assert.ok(template.startsWith('<page-meta page-style="{{dragging?'));
});
test('影子Page旧token的move/end/cancel不能污染或取消新关复用同一触摸ID的手势', () => {
  const h = harness(); h.enter(); const old = h.event({ object: 'A' });
  h.tap('tools'); h.p.chooseLevel(h.event({ level: 3 })); const from = h.p.data.handles[0].left;
  h.touch('touchStart', [[from, 24]]); const current = h.p._gesture;
  const late = { ...old, touches: [{ clientX: from + 95, clientY: 324, identifier: 1 }], changedTouches: [{ clientX: from + 95, clientY: 324, identifier: 1 }] };
  h.p.touchMove(late); assert.equal(h.p._preview, null); assert.equal(h.p._gesture, current);
  h.p.touchEnd({ ...late, touches: [] }); assert.equal(h.p._state.lamps[0].x, 0); assert.equal(h.p._gesture, current);
  h.p.touchCancel(late); assert.equal(h.p._gesture, current);
  h.touch('touchMove', [[from + 99.2, 24]]); h.touch('touchEnd', [], [[from + 99.2, 24]]); assert.equal(h.p._state.lamps[0].x, 2);
});
test('影子Page拖动撞板不跳过，越界/离轨不提交，半格回起点一侧', () => {
  const h = harness(); h.enter(); h.tap('tools'); h.p.chooseLevel(h.event({ level: 4 }));
  const from = h.p.data.handles[0].left, before = JSON.stringify(h.p._state);
  h.touch('touchStart', [[from, 24]]); h.touch('touchMove', [[from + 160, 24]]); h.touch('touchEnd', [], [[from + 160, 24]]); assert.equal(JSON.stringify(h.p._state), before);
  h.tap('tools'); h.p.chooseLevel(h.event({ level: 1 })); const center = h.p.data.handles[0].left;
  h.touch('touchStart', [[center, 24]]); h.touch('touchMove', [[center + 200, 24]]); h.touch('touchEnd', [], [[center + 200, 24]]); assert.equal(h.p._state.boards[0].x, 0);
  h.touch('touchStart', [[center, 24]]); h.touch('touchMove', [[center + 60, 80]]); h.touch('touchEnd', [], [[center + 60, 80]]); assert.equal(h.p._state.boards[0].x, 0);
  const half = (h.p.data.width - 48) / 3 * .125;
  h.touch('touchStart', [[center, 24]]); h.touch('touchMove', [[center + half, 24]]); h.touch('touchEnd', [], [[center + half, 24]]); assert.equal(h.p._state.boards[0].x, 0);
});
test('影子Page后台/切关/resize旧测量与手势失效，Canvas错误按钮可继续并恢复', () => {
  const h = harness({ delayed: true }); h.enter(); h.tap('right');
  const oldQueries = h.pending.splice(0); h.tap('tools'); h.p.chooseLevel(h.event({ level: 3 })); h.fault.delayed = false; for (const fn of oldQueries) fn();
  assert.equal(h.p._ctx, null); h.p.onResize(); assert.ok(h.p._ctx); assert.equal(h.p.data.selected, 'L');
  h.fault.drawFault = true; h.tap('right'); assert.equal(h.p.data.canvasError, true); assert.equal(h.p._ctx, null);
  h.tap('right'); assert.equal(h.p._state.lamps[0].x, 1); h.fault.drawFault = false; h.tap('retry-canvas'); assert.equal(h.p.data.canvasError, false); assert.ok(h.p._ctx);
  const s = JSON.stringify(h.p._state); h.p.onHide(); assert.equal(h.intervals.size, 0); h.p.onShow(); assert.equal(JSON.stringify(h.p._state), s);
});
test('影子Page预算面板仍计时，真实守卫进入休息并取消预览，epoch/准备失效清内存', () => {
  const h = harness(); h.enter(); h.tap('tools'); h.p.tick(); assert.equal(h.budgetCalls.at(-1), true);
  h.tap('tools'); const from = h.p.data.handles[0].left; h.touch('touchStart', [[from, 24]]); h.touch('touchMove', [[from + 80, 24]]);
  h.expire(); h.tap('right'); assert.equal(h.p.data.view, 'rest'); assert.equal(h.p._state.boards[0].x, 0); assert.equal(h.p._preview, null);
  h.advance(6000); h.p.tick(); assert.equal(h.p.data.view, 'play'); h.tap('right'); h.clearEpoch(); h.p.tick(); assert.equal(h.p._state, null); assert.equal(h.p.data.view, 'prepare');
  h.enter(); h.unprepare(); h.p.tick(); assert.equal(h.p._state, null); assert.equal(h.p._history.length, 0);
});
test('影子Page退出失败仅当前请求恢复并重新查预算；后台旧失败不能复活', () => {
  const h = harness(); h.enter(); h.p.home(h.event()); assert.equal(h.p._leaving, true); assert.equal(h.intervals.size, 0);
  h.navigation.at(-1).fail(); assert.equal(h.p._leaving, false); assert.equal(h.p.data.feedback[0], '没退出成功'); assert.equal(h.intervals.size, 1);
  h.navigation.at(-1).fail(); assert.equal(h.intervals.size, 1, '重复导航失败回调不能创建第二个时钟');
  h.p.home(h.event()); const stale = h.navigation.at(-1).fail; h.p.onHide(); stale(); assert.equal(h.intervals.size, 0); assert.equal(h.p._visible, false);
});
test('影子PageCanvas从开始不可用时，六关仍能逐关由等价按钮完成', () => {
  const h = harness({ queryFault: true }); h.enter(); assert.equal(h.p.data.canvasError, true);
  for (let n = 0; n < 4; n++) h.tap('right'); assert.ok(h.p.data.solved); h.tap('next');
  h.tap('depth', { value: 2 }); assert.ok(h.p.data.solved); h.tap('next');
  for (let n = 0; n < 4; n++) h.tap('right'); assert.ok(h.p.data.solved); h.tap('next');
  h.tap('left'); h.p.select(h.event({ object: 'B' })); h.tap('right'); assert.ok(h.p.data.solved); h.tap('next');
  h.tap('rotate'); assert.ok(h.p.data.solved); h.tap('next');
  h.tap('left'); h.tap('left'); assert.ok(h.p.data.solved); assert.equal(h.p.data.canvasError, true); assert.ok(h.p.data.cells.length);
});
test('影子Page长板形状跟随旋转，当前槽不可重复提交，边界/碰板禁用有原因', () => {
  const h = harness(); h.enter(); h.tap('tools'); h.p.chooseLevel(h.event({ level: 5 }));
  assert.ok(h.p.data.handles[0].glyphHeight > h.p.data.handles[0].glyphWidth); h.tap('rotate');
  assert.ok(h.p.data.handles[0].glyphWidth > h.p.data.handles[0].glyphHeight);
  h.tap('tools'); h.p.chooseLevel(h.event({ level: 2 }));
  assert.equal(h.buttons(true).find(b => b.dataset.action === 'depth' && Number(b.dataset.value) === 3).disabled, true);
  assert.throws(() => h.tap('depth', { value: 3 }), /visible\/enabled/); assert.equal(h.p._history.length, 0);
  h.p.action(h.event({ action: 'depth', value: 3 })); assert.equal(h.p.data.feedback[0], '方板已经在这个槽'); assert.equal(h.p._history.length, 0);
  h.tap('tools'); h.p.chooseLevel(h.event({ level: 4 })); h.tap('right');
  assert.equal(h.p.data.canRight, false); assert.match(h.p.data.blockedNote, /右边碰到另一块板/);
  h.tap('tools'); h.p.chooseLevel(h.event({ level: 1 })); for (let i = 0; i < 6; i++) h.tap('right');
  assert.equal(h.p.data.canRight, false); assert.match(h.p.data.blockedNote, /右边已到轨道尽头/);
});
test('影子Page三视口及大字的C4所有合法摆法把手不重叠，C6Canvas/降级共用来源数图例', () => {
  const h = harness(); h.enter(); h.tap('tools'); h.p.chooseLevel(h.event({ level: 4 }));
  for (const width of [320, 375, 430]) for (const large of [false, true]) {
    h.viewport.windowWidth = width; h.setLarge(large); h.p.onResize();
    for (const row of checkShadowDesign()[3].states) {
      h.p._state = { level: 4, boards: ['A', 'B'].map(id => ({ ...row.objects[id] })), lamps: [{ ...row.objects.L }] }; h.p.paint();
      const [a, b] = h.p.data.handles; assert.ok(Math.abs(a.left - b.left) >= 48);
      assert.ok(h.p.data.handles.every(item => item.left >= 24 && item.left <= h.p.data.width - 24));
    }
  }
  h.tap('tools'); h.p.chooseLevel(h.event({ level: 6 })); h.tap('left'); h.tap('left');
  assert.deepEqual(Object.fromEntries(h.p.data.targets.map(t => [t.id, t.countsText])), { 中牌: '0盏', 左窗: '1盏', 右窗: '1盏' });
  const before = JSON.stringify(h.p.data.targets); h.p.data.canvasError = true; h.p.paint(); assert.equal(JSON.stringify(h.p.data.targets), before);
  h.tap('depth', { value: 3 }); assert.deepEqual(Object.fromEntries(h.p.data.targets.map(t => [t.id, t.countsText])), { 中牌: '0盏', 左窗: '2盏', 右窗: '2盏' });
  assert.ok(template.includes('class="sp-target-summary"')); assert.ok(template.includes('{{item.countsText}}'));
});
test('影子Page三视口尺寸/安全区模拟，模板暴露等价按钮与48px样式；独立正常分包闭包', async () => {
  const h = harness(); h.enter();
  for (const [width, height] of [[320, 504], [375, 603], [430, 868]]) for (const large of [false, true]) {
    h.viewport.windowWidth = width; h.viewport.windowHeight = height; h.setLarge(large); h.p.onResize();
    assert.equal(h.p.data.width, Math.min(width - 24, 400)); assert.equal(h.p.data.large, large);
  }
  h.fault.queryFault = true; h.p.onResize(); assert.equal(h.p.data.canvasError, true); h.tap('right'); assert.equal(h.p._state.boards[0].x, .25);
  for (const name of ['left', 'right', 'depth', 'rotate', 'retry-canvas', 'next']) assert.ok(template.includes(`data-action="${name}"`));
  assert.ok(template.includes('sp-fallback')); assert.ok(!template.includes('catchtouchmove'));
  const css = fs.readFileSync(base + '.wxss', 'utf8'); assert.ok(css.includes('min-height:48px')); assert.ok(css.includes('font-size:22px'));
  const outdir = path.resolve('artifacts/shadow-play-20261022/integration/subpackages/shadow-play'), source = path.resolve('miniprogram/src');
  const bundled = await bundleMiniProgram({ entryPoints: [path.resolve(base + '.ts')], outbase: path.resolve('miniprogram/src/subpackages/shadow-play'), outdir,
    bridge: { source: path.join(source, 'lib/family-runtime.ts'), target: path.join(outdir, '../../lib/family-runtime.js'), mainLib: path.join(source, 'lib'), mainOutputs: new Set([path.resolve(outdir, '../../lib/family-runtime.js')]) } });
  assert.ok(bundled.files.length); assert.ok(!Object.keys(bundled.metafile.inputs).some(p => p.startsWith('miniprogram/src/lib/')));
  assert.ok(bundled.files.reduce((n, f) => n + Buffer.byteLength(f.contents), 0) < 96 * 1024);
});

test('影子六关目标检查按空间排序，C5为上下列表，Canvas/降级顺序相同', () => {
  const h = harness(); h.enter();
  const orders = [['左窗','右牌'],['高牌','右窗'],['左牌','右窗'],['左牌','中窗','右牌'],['横牌','下窗'],['左窗','中牌','右窗']];
  for (let level = 1; level <= 6; level++) {
    h.tap('tools'); h.p.chooseLevel(h.event({ level }));
    assert.deepEqual([...h.p.data.targets.map(t => t.id)], orders[level - 1]);
    const normal = JSON.stringify(h.p.data.targets); h.p.data.canvasError = true; h.p.paint();
    assert.equal(JSON.stringify(h.p.data.targets), normal);
    assert.ok(h.p.data.targets.every(t => t.status === (t.ok ? '已符合' : '待调整')));
  }
  assert.ok(template.indexOf('class="sp-target-summary"') > template.indexOf('class="sp-actions"'));
  assert.ok(template.includes('class="sp-summary-row"'));
});

for (const drawFault of [false, true]) {
  test(`影子第二指touchStart取消后正式画面恢复且end不提交（fallback=${drawFault}）`, () => {
    const h = harness({ drawFault }); h.enter(); const { p } = h;
    const snapshot = () => JSON.stringify([p.data.handles, p.data.cells, p.data.sourceRects, p.data.targets, p.data.position]);
    const original = snapshot(), state = JSON.stringify(p._state), from = p.data.handles[0].left;
    let draws = 0; const draw = p.draw; p.draw = function () { draws++; return draw.call(this); };
    h.touch('touchStart', [[from, 24]]); h.touch('touchMove', [[from + 83, 24]]);
    assert.notEqual(snapshot(), original); assert.equal(p.data.previewing, true);
    const priorDraws = draws;
    h.touch('touchStart', [[from + 83, 24], [from, 24, 2]]);
    assert.equal(snapshot(), original); assert.ok(draws > priorDraws);
    assert.equal(p._preview, null); assert.equal(p._gesture, null);
    assert.equal(p.data.previewing, false); assert.equal(p.data.dragging, false);
    assert.equal(p.data.feedback[0], '没放下，物件还在原位');
    h.touch('touchEnd', [], [[from + 83, 24]]);
    assert.equal(JSON.stringify(p._state), state); assert.equal(p._history.length, 0); assert.equal(snapshot(), original);
  });
  test(`影子松手最终坐标重算吸附和整条路径校验（fallback=${drawFault}）`, () => {
    const h = harness({ drawFault }); h.enter(); const { p } = h;
    let from = p.data.handles[0].left;
    h.touch('touchStart', [[from, 24]]); h.touch('touchMove', [[from + 30, 24]]);
    assert.equal(p._preview.boards[0].x, .25);
    h.touch('touchEnd', [], [[from + 33, 24]]);
    assert.equal(p._state.boards[0].x, .5); assert.equal(p._history.length, 1);
    for (const end of [[400, 24], [from + 50, 80]]) {
      const before = JSON.stringify(p._state), history = p._history.length;
      from = p.data.handles[0].left;
      h.touch('touchStart', [[from, 24]]); h.touch('touchMove', [[from + 30, 24]]);
      h.touch('touchEnd', [], [end]);
      assert.equal(JSON.stringify(p._state), before); assert.equal(p._history.length, history); assert.equal(p.data.previewing, false);
    }
    h.tap('tools'); p.chooseLevel(h.event({ level: 4 }));
    from = p.data.handles[0].left; const before = JSON.stringify(p._state);
    h.touch('touchStart', [[from, 24]]); h.touch('touchMove', [[from + 20, 24]]);
    assert.notEqual(JSON.stringify(p._preview), before, '最后move仍合法');
    h.touch('touchEnd', [], [[from + 80, 24]]);
    assert.equal(JSON.stringify(p._state), before); assert.equal(p._history.length, 0);
    assert.equal(p.data.previewing, false); assert.equal(p.data.dragging, false);
  });
}

for (const reason of ['read', 'invalid', 'conflict']) {
  test(`影子共享快照${reason}失败保留各关正式状态，拒绝动作/旧回调并重试恢复`, () => {
    const h = harness(); h.enter(); h.tap('right'); h.tap('tools'); h.p.chooseLevel(h.event({ level: 4 })); h.tap('left');
    const { p } = h, before = JSON.stringify([p._state, p._history, p._levels]), old = h.event({ action: 'right' });
    const from = p.data.handles[0].left; h.touch('touchStart', [[from, 24]]); h.touch('touchMove', [[from - 20, 24]]);
    h.fault.delayed = true; p.measureRail(); const callbacks = h.pending.splice(0);
    h.fault.reason = reason; h.fault.read = true; p.action(old);
    assert.equal(p.data.view, 'pending'); assert.equal(p.playable(), false); assert.equal(p._preview, null); assert.equal(p._ctx, null);
    assert.equal(p.data.dragging, false); assert.match(p.data.readError, /重试/);
    assert.equal(JSON.stringify([p._state, p._history, p._levels]), before);
    p.action(h.event({ action: 'undo' })); p.prepare(h.event()); callbacks.forEach(fn => fn());
    assert.equal(p._rail, null); assert.equal(JSON.stringify([p._state, p._history, p._levels]), before);
    p.onHide(); p.onShow(); assert.equal(p.data.view, 'pending'); assert.equal(JSON.stringify([p._state, p._history, p._levels]), before);
    h.fault.read = false; h.fault.delayed = false; p.retryRead(h.event());
    assert.equal(p.data.view, 'play'); assert.equal(p.playable(), true); assert.equal(h.budgetCalls.at(-1), true);
    p.action(old); assert.equal(JSON.stringify([p._state, p._history, p._levels]), before);
    h.tap('tools'); h.tap('undo'); assert.equal(p._history.length, 0);
  });
}
test('影子冷启动读取失败不准备、不伪造休息，仍能退出及失败重试', () => {
  const h = harness({ readFault: true }), { p } = h;
  assert.equal(p.data.view, 'pending'); assert.equal(p._state, null); assert.equal(p.data.restSeconds, 0);
  h.enter(); assert.equal(h.runtime.shadowPlayPrepared(), false);
  p.home(h.event()); h.navigation.at(-1).fail();
  assert.equal(p._leaving, false); assert.equal(p.data.view, 'pending'); assert.match(p.data.exitError, /没退出成功/); assert.match(p.data.readError, /读取/);
  p.home(h.event()); assert.equal(h.navigation.length, 2); h.navigation.at(-1).fail();
  h.fault.read = false; p.retryRead(h.event()); assert.equal(p.data.view, 'prepare'); h.enter(); assert.equal(p.data.view, 'play');
});
test('影子恢复以新快照裁决真实休息/准备/epoch，第二次活动读取失败不放行', () => {
  const h = harness(); h.enter(); h.tap('right'); const { p } = h, before = JSON.stringify(p._state);
  h.fault.read = true; p.tick(); h.expire(); h.fault.read = false; p.retryRead(h.event());
  assert.equal(p.data.view, 'rest'); assert.equal(JSON.stringify(p._state), before);
  h.advance(6000); h.fault.failActive = true; p.tick(); assert.equal(p.data.view, 'pending'); assert.equal(JSON.stringify(p._state), before);
  h.fault.failActive = false; p.retryRead(h.event()); assert.equal(p.data.view, 'play'); assert.equal(JSON.stringify(p._state), before);
  h.fault.read = true; h.unprepare(); p.tick(); assert.equal(JSON.stringify(p._state), before);
  h.fault.read = false; p.retryRead(h.event()); assert.equal(p.data.view, 'prepare'); assert.equal(p._state, null);
  h.enter(); h.tap('right'); h.fault.read = true; h.clearEpoch(); p.tick();
  assert.equal(p.data.view, 'prepare'); assert.equal(p._state, null); assert.equal(p._history.length, 0);
  h.fault.read = false; p.retryRead(h.event()); assert.equal(p.data.view, 'prepare');
});
test('影子读取可信但保存失败允许同进程玩法且不显示保存成功', () => {
  const h = harness(); h.enter(); h.fault.persisted = false; h.tap('right');
  assert.equal(h.p._state.boards[0].x, .25); assert.equal(h.p.data.persisted, false);
  assert.ok(template.includes('本次保存未成功')); h.fault.persisted = true; h.p.tick(); assert.equal(h.p.data.persisted, true);
});

test('影子手势提交和异步画布回调各自检测最新读取失败', () => {
  const h = harness(); h.enter(); const { p } = h, from = p.data.handles[0].left;
  h.touch('touchStart', [[from, 24]]); h.touch('touchMove', [[from + 83, 24]]);
  h.fault.read = true; h.touch('touchEnd', [], [[from + 83, 24]]);
  assert.equal(p.data.view, 'pending'); assert.equal(p._state.boards[0].x, 0); assert.equal(p._history.length, 0);
  h.fault.read = false; p.retryRead(h.event()); h.fault.delayed = true; p.onResize(); const callbacks = h.pending.splice(0);
  h.fault.read = true; callbacks.forEach(fn => fn());
  assert.equal(p.data.view, 'pending'); assert.equal(p._ctx, null); assert.equal(p._rail, null);
});

test('影子准备操作自身读取失败也有可见重试且不授予准备', () => {
  const h = harness(); h.fault.failPrepare = true; h.enter();
  assert.equal(h.p.data.view, 'pending'); assert.equal(h.runtime.shadowPlayPrepared(), false); assert.equal(h.p._state, null);
  h.fault.failPrepare = false; h.p.retryRead(h.event()); assert.equal(h.p.data.view, 'prepare'); h.enter(); assert.equal(h.p.data.view, 'play');
});

test('SH-3 Page正式/试摆/曾完成分离，双向换槽、undo及重摆不新增完成戳', () => {
  const h = harness(); h.enter(); h.tap('tools'); h.p.chooseLevel(h.event({level:6})); const {p}=h;
  const from=p.data.handles[0].left;
  h.touch('touchStart',[[from,24]]); h.touch('touchMove',[[from-62,24]]);
  assert.equal(p.data.previewing,true); assert.equal(p._ever,false); assert.equal(p.data.solved,false);
  assert.doesNotMatch(p.data.feedback.join(''),/两窗现在各有|还可以试试各/);
  h.touch('touchCancel',[]); h.tap('left');h.tap('left');
  assert.equal(p.data.solved,true);assert.match(p.data.feedback.join(''),/各有1盏.*试试各2盏/);
  h.tap('depth',{value:3}); assert.match(p.data.feedback.join(''),/各有2盏.*试试各1盏/);
  h.tap('depth',{value:4}); assert.match(p.data.feedback.join(''),/各有2盏/);
  h.tap('tools');h.tap('undo');h.tap('tools'); assert.match(p.data.feedback.join(''),/各有2盏/);
  h.tap('depth',{value:2});assert.match(p.data.feedback.join(''),/各有1盏/);
  h.tap('right');assert.equal(p.data.solved,false);assert.equal(p._ever,true);assert.doesNotMatch(p.data.feedback.join(''),/两窗现在各有|还可以试试各/);
  h.tap('tools');h.tap('reset');assert.equal(p._ever,false);assert.equal(p._history.length,0);assert.doesNotMatch(p.data.feedback.join(''),/两窗现在各有|还可以试试各/);
});

test('SH2实际Page降级四窗无字且任务/列表/光学与尺寸投影保留', () => {
  const h=harness();h.enter();const {p}=h;
  const omitted=new Set(['4:中窗','5:下窗','6:左窗','6:右窗']);
  for(const level of [1,2,3,4,5,6]) {
    h.tap('tools');p.chooseLevel(h.event({level}));
    const before=JSON.stringify({tasks:p.data.tasks,targets:p.data.targets,cells:p.data.cells,sources:p.data.sourceRects,styles:p.data.targetRects.map(t=>t.style)});
    for(const t of p.data.targetRects) assert.equal(t.glyph,omitted.has(`${level}:${t.id}`)?'':t.id.includes('窗')?'窗':'牌');
    p.data.canvasError=true;p.paint();
    assert.equal(JSON.stringify({tasks:p.data.tasks,targets:p.data.targets,cells:p.data.cells,sources:p.data.sourceRects,styles:p.data.targetRects.map(t=>t.style)}),before);
    const glyphs=JSON.stringify(p.data.targetRects.map(t=>[t.id,t.glyph]));
    h.setLarge(true);h.viewport.windowWidth=375;p.onResize();
    assert.equal(JSON.stringify(p.data.targetRects.map(t=>[t.id,t.glyph])),glyphs);assert.equal(p.data.width,351);
  }
  assert.ok(template.includes('class="sp-target" style="{{item.style}}">{{item.glyph}}</view>'));
  assert.ok(template.includes('aria-label="{{item.label}}"'));assert.ok(template.includes('{{item.countsText}}'));
  assert.ok(!template.includes('sp-target-annotation'));
});
