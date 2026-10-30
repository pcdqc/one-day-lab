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
function visibleButtons(nodes, scope, includeDisabled = false, result = [], inspect = null) {
  let chain = false, matched = false;
  for (const node of nodes) {
    const a = node.attrs; let visible = true;
    if ('wx:if' in a) { chain = true; matched = visible = Boolean(value(a['wx:if'], scope)); }
    else if ('wx:elif' in a) { assert.ok(chain); visible = !matched && Boolean(value(a['wx:elif'], scope)); matched ||= visible; }
    else if ('wx:else' in a) { assert.ok(chain); visible = !matched; matched = true; }
    else { chain = false; matched = false; }
    if (!visible) continue;
    const render = local => {
      inspect?.({name:node.name,attrs:Object.fromEntries(Object.entries(a).map(([key,v])=>[key,value(v,local)]))});
      const disabled = Boolean(value(a.disabled, local));
      if (node.name === 'button' && a.bindtap && (!disabled || includeDisabled)) result.push({ handler: a.bindtap, disabled,
        dataset: Object.fromEntries(Object.entries(a).filter(([key]) => key.startsWith('data-')).map(([key, v]) => [key.slice(5), value(v, local)])) });
      visibleButtons(node.children, local, includeDisabled, result, inspect);
    };
    if ('wx:for' in a) value(a['wx:for'], scope).forEach((item, index) => render({ ...scope, item, index })); else render(scope);
  }
  return result;
}
const bundle = await build({ entryPoints: [base + '.ts'], bundle: true, write: false, format: 'cjs', platform: 'browser', target: 'es2018', plugins: [{ name: 'simulated-main-runtime', setup(b) { b.onResolve({ filter: /family-runtime\.ts$/ }, () => ({ path: 'shadow-runtime', external: true })); } }] });
function harness({ delayed = false, artFault = false, queryFault = false, large = false, readFault = false } = {}) {
  let definition, epoch = 0, prepared = false, restUntil = 0, now = 100000, id = 0;
  const pending = [], intervals = new Map(), navigation = [], budgetCalls = [];
  const rect = { left: 16, top: 300, width: 288, height: 80 };
  const viewport = { windowWidth: 320, windowHeight: 504, screenHeight: 568, screenTop: 64, statusBarHeight: 20, pixelRatio: 2, safeArea: { bottom: 568 } };
  const fault = { delayed, queryFault, read: readFault, reason: 'read', persisted: true, failActive: false, failPrepare: false };
  const runtime = { readStateChecked() { fault.onRead?.(); return fault.read ? { ok: false, epoch, reason: fault.reason } : { ok: true, epoch, state: { large, budget: { restUntil } } }; }, readFamilySnapshot(active) { budgetCalls.push(active); if (fault.read || (active && fault.failActive)) return { ok: false, epoch, reason: fault.reason }; return { ok: true, epoch, state: { large }, budget: { restUntil }, persisted: fault.persisted }; }, readState: () => ({ large }), childBudget(active) { budgetCalls.push(active); return fault.read ? null : { restUntil }; }, familyClearEpoch: () => epoch, shadowPlayPrepared: () => prepared,
    prepareShadowPlay(e) { if (fault.read || fault.failPrepare || e !== epoch || restUntil > now) return false; prepared = true; return true; } };
  const forbidden = () => { throw Error('No network permitted'); };
  const wx = { getWindowInfo: () => viewport, getSystemInfoSync: () => viewport, reLaunch: options => navigation.push(options), request: forbidden, downloadFile: forbidden, uploadFile: forbidden, connectSocket: forbidden,
    createSelectorQuery() {
      if (fault.queryFault) throw Error('simulated query failure');
      const selectors=[];let selected;
      const q={select(s){selected={s};selectors.push(selected);return q;},selectAll(s){selected={s};selectors.push(selected);return q;},boundingClientRect(fn){selected.callback=fn;return q;},exec(fn){
        const deliver=()=>{rect.width=fault.railWidth??Math.min(viewport.windowWidth-32,552);for(const item of selectors){assert.ok(['#shadowRail','#shadowRail .sp-handle'].includes(item.s));item.callback(item.s==='#shadowRail'?{...rect}:p.data.handles.map(h=>({left:rect.left+h.left-24,top:rect.top+12,width:fault.smallHandle?47:48,height:56})));}fn?.();};
        if(fault.delayed)pending.push(deliver);else deliver();return q;
      }};return q;
    } };
  class Clock extends Date { static now() { return now; } }
  const module = { exports: {} };
  vm.runInNewContext(bundle.outputFiles[0].text, { Page: p => { definition = p; }, wx, module, exports: module.exports, require(name) { assert.equal(name, 'shadow-runtime'); return runtime; }, Date: Clock,
    setInterval(fn) { const i = ++id; intervals.set(i, fn); return i; }, clearInterval(i) { intervals.delete(i); } });
  const p = { ...definition, data: structuredClone(definition.data) };
  p.setData = (patch, done) => { Object.assign(p.data, patch); done?.(); }; p.onLoad(); p.onShow(); if(artFault)p.artFailed();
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
  h.touch('touchStart', [[center, 24]]); h.touch('touchMove', [[center + 60, 108]]); h.touch('touchEnd', [], [[center + 60, 108]]); assert.equal(h.p._state.boards[0].x, 0);
  const half = (h.p.data.width - 48) / 3 * .125;
  h.touch('touchStart', [[center, 24]]); h.touch('touchMove', [[center + half, 24]]); h.touch('touchEnd', [], [[center + half, 24]]); assert.equal(h.p._state.boards[0].x, 0);
});
test('影子Page后台/切关/resize旧测量与手势失效，横轨测量错误按钮可继续并恢复', () => {
  const h = harness({ delayed: true }); h.enter(); h.tap('right');
  const oldQueries = h.pending.splice(0); h.tap('tools'); h.p.chooseLevel(h.event({ level: 3 })); h.fault.delayed = false; for (const fn of oldQueries) fn();
  assert.equal(h.p._rail, null); h.p.onResize(); assert.ok(h.p._rail); assert.equal(h.p.data.selected, 'L');
  h.fault.queryFault = true; h.tap('right'); assert.equal(h.p.data.railError, true); assert.equal(h.p._rail, null);
  h.tap('right'); assert.equal(h.p._state.lamps[0].x, 1); h.fault.queryFault = false; h.tap('retry-rail'); assert.equal(h.p.data.railError, false); assert.ok(h.p._rail);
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
test('影子Page横轨从开始不可测时，六关仍能逐关由等价按钮完成', () => {
  const h = harness({ queryFault: true }); h.enter(); assert.equal(h.p.data.railError, true);
  for (let n = 0; n < 4; n++) h.tap('right'); assert.ok(h.p.data.solved); h.tap('next');
  h.tap('depth', { value: 2 }); assert.ok(h.p.data.solved); h.tap('next');
  for (let n = 0; n < 4; n++) h.tap('right'); assert.ok(h.p.data.solved); h.tap('next');
  h.tap('left'); h.p.select(h.event({ object: 'B' })); h.tap('right'); assert.ok(h.p.data.solved); h.tap('next');
  h.tap('rotate'); assert.ok(h.p.data.solved); h.tap('next');
  h.tap('left'); h.tap('left'); assert.ok(h.p.data.solved); assert.equal(h.p.data.railError, true); assert.ok(h.p.data.cells.length);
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
test('影子Page三视口及大字的C4所有合法摆法把手不重叠，C6普通幕面/素材失败共用来源数图例', () => {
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
  const before = JSON.stringify(h.p.data.targets); h.p.data.railError = true; h.p.paint(); assert.equal(JSON.stringify(h.p.data.targets), before);
  h.tap('depth', { value: 3 }); assert.deepEqual(Object.fromEntries(h.p.data.targets.map(t => [t.id, t.countsText])), { 中牌: '0盏', 左窗: '2盏', 右窗: '2盏' });
  assert.ok(template.includes('class="sp-target-summary"')); assert.ok(template.includes('{{item.countsText}}'));
});
test('影子Page三视口尺寸/安全区模拟，模板暴露等价按钮与48px样式；独立正常分包闭包', async () => {
  const h = harness(); h.enter();
  for (const [width, height] of [[320, 504], [375, 603], [430, 868]]) for (const large of [false, true]) {
    h.viewport.windowWidth = width; h.viewport.windowHeight = height; h.setLarge(large); h.p.onResize();
    assert.equal(h.p.data.width, Math.min(width - 32, 552)); assert.equal(h.p.data.large, large);
  }
  h.fault.queryFault = true; h.p.onResize(); assert.equal(h.p.data.railError, true); h.tap('right'); assert.equal(h.p._state.boards[0].x, .25);
  for (const name of ['left', 'right', 'depth', 'rotate', 'retry-rail', 'next']) assert.ok(template.includes(`data-action="${name}"`));
  assert.ok(template.includes('sp-native-scene'));assert.ok(!template.includes('<canvas')); assert.ok(!template.includes('catchtouchmove'));
  const css = fs.readFileSync(base + '.wxss', 'utf8'); assert.ok(css.includes('min-height:48px')); assert.ok(css.includes('font-size:22px'));
  const outdir = path.resolve('artifacts/shadow-play-20261022/integration/subpackages/shadow-play'), source = path.resolve('miniprogram/src');
  const bundled = await bundleMiniProgram({ entryPoints: [path.resolve(base + '.ts')], outbase: path.resolve('miniprogram/src/subpackages/shadow-play'), outdir,
    bridge: { source: path.join(source, 'lib/family-runtime.ts'), target: path.join(outdir, '../../lib/family-runtime.js'), mainLib: path.join(source, 'lib'), mainOutputs: new Set([path.resolve(outdir, '../../lib/family-runtime.js')]) } });
  assert.ok(bundled.files.length); assert.ok(!Object.keys(bundled.metafile.inputs).some(p => p.startsWith('miniprogram/src/lib/')));
  assert.ok(bundled.files.reduce((n, f) => n + Buffer.byteLength(f.contents), 0) < 96 * 1024);
});

test('影子六关目标检查按空间排序，C5为上下列表，普通幕面/素材失败顺序相同', () => {
  const h = harness(); h.enter();
  const orders = [['左窗','右牌'],['高牌','右窗'],['左牌','右窗'],['左牌','中窗','右牌'],['横牌','下窗'],['左窗','中牌','右窗']];
  for (let level = 1; level <= 6; level++) {
    h.tap('tools'); h.p.chooseLevel(h.event({ level }));
    assert.deepEqual([...h.p.data.targets.map(t => t.id)], orders[level - 1]);
    const normal = JSON.stringify(h.p.data.targets); h.p.data.railError = true; h.p.paint();
    assert.equal(JSON.stringify(h.p.data.targets), normal);
    assert.ok(h.p.data.targets.every(t => t.status === (t.ok ? '已符合' : '待调整')));
  }
  assert.ok(template.indexOf('class="sp-target-summary"') > template.indexOf('class="sp-actions"'));
  assert.ok(template.includes('class="sp-summary-row"'));
});

for (const artFault of [false, true]) {
  test(`影子第二指touchStart取消后正式画面恢复且end不提交（fallback=${artFault}）`, () => {
    const h = harness({ artFault }); h.enter(); const { p } = h;
    const snapshot = () => JSON.stringify([p.data.handles, p.data.cells, p.data.sourceRects, p.data.targets, p.data.position]);
    const original = snapshot(), state = JSON.stringify(p._state), from = p.data.handles[0].left;
    let draws = 0; const paint = p.paint; p.paint = function (...args) { draws++; return paint.apply(this,args); };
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
  test(`影子松手最终坐标重算吸附和整条路径校验（fallback=${artFault}）`, () => {
    const h = harness({ artFault }); h.enter(); const { p } = h;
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
    assert.equal(p.data.view, 'pending'); assert.equal(p.playable(), false); assert.equal(p._preview, null); assert.equal(p._rail, null);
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

test('影子手势提交和异步横轨回调各自检测最新读取失败', () => {
  const h = harness(); h.enter(); const { p } = h, from = p.data.handles[0].left;
  h.touch('touchStart', [[from, 24]]); h.touch('touchMove', [[from + 83, 24]]);
  h.fault.read = true; h.touch('touchEnd', [], [[from + 83, 24]]);
  assert.equal(p.data.view, 'pending'); assert.equal(p._state.boards[0].x, 0); assert.equal(p._history.length, 0);
  h.fault.read = false; p.retryRead(h.event()); h.fault.delayed = true; p.onResize(); const callbacks = h.pending.splice(0);
  h.fault.read = true; callbacks.forEach(fn => fn());
  assert.equal(p.data.view, 'pending'); assert.equal(p._rail, null); assert.equal(p._rail, null);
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

test('影子普通幕面不把文字塞进小目标框，素材失败保持几何和目标检查',()=>{
 const h=harness();h.enter();const {p}=h;
 for(const level of [1,2,3,4,5,6]){
  h.tap('tools');p.chooseLevel(h.event({level}));
  const snapshot=()=>JSON.stringify([p.data.tasks,p.data.targets,p.data.cells,p.data.sourceRects,p.data.targetRects]);
  const before=snapshot();p.artFailed();assert.equal(snapshot(),before);assert.equal(p.data.artError,true);
  assert.ok(p.data.targetRects.every(t=>typeof t.window==='boolean'));
  h.setLarge(true);h.viewport.windowWidth=375;p.onResize();assert.equal(snapshot(),before);assert.equal(p.data.width,343);assert.equal(p.data.plotWidth,311);assert.equal(p.data.plotHeight,155.5);
 }
 assert.ok(!template.includes('{{item.glyph}}'));assert.ok(template.includes('aria-label="{{item.label}}"'));assert.ok(template.includes('{{item.countsText}}'));
});


test('影子窄屏双板保持48px把手；实际测量不足时拒绝拖动但按钮可用',()=>{
 const h=harness({large:true});h.viewport.windowWidth=240;h.p.onResize();h.enter();h.tap('tools');h.p.chooseLevel(h.event({level:4}));
 const {p}=h;assert.equal(p.data.width,208);assert.equal(p.data.plotWidth,176);assert.equal(p._handleRects.length,2);
 assert.ok(p._handleRects.every(r=>r.width>=48&&r.height>=48));
 const boxes=[...p._handleRects].sort((a,b)=>a.left-b.left);assert.ok(boxes[0].left+48<=boxes[1].left);
 h.fault.smallHandle=true;p.onPageScroll();assert.equal(p.data.railError,true);assert.equal(p._rail,null);
 h.touch('touchStart',[[p.data.handles[0].left,24]]);assert.equal(p._gesture,null);
 const before=p._state.boards[0].x;h.tap('left');assert.ok(p._state.boards[0].x<before);
 h.fault.smallHandle=false;h.tap('retry-rail');assert.equal(p.data.railError,false);assert.ok(p._rail);
});

test('影子测量回调拒绝窗口漂移以及读取期间失效的会话',()=>{
 for(const drift of ['window','session','epoch']){
  const h=harness();h.enter();h.fault.delayed=true;h.p.onPageScroll();const work=h.pending.splice(0);
  if(drift==='window')h.viewport.windowHeight-=30;
  else h.fault.onRead=()=>{h.fault.onRead=null;if(drift==='session')h.p.invalidate();else h.clearEpoch();};
  work.forEach(fn=>fn());assert.equal(h.p._rail,null,drift);assert.equal(h.p._gesture,null);
 }
});

test('影子实测轨道宽度须等待渲染确认后重新测量；过期确认不恢复触摸',()=>{
 for(const invalidate of [false,true]){
  const h=harness();h.enter();const {p}=h,ack=[];p.setData=(patch,done)=>{Object.assign(p.data,patch);if(done)ack.push(done);};
  h.fault.railWidth=260;p.onPageScroll();assert.equal(p.data.width,260);assert.equal(p._rail,null);assert.equal(ack.length,1);
  if(invalidate)p.onHide();ack.splice(0).forEach(fn=>fn());
  if(invalidate){assert.equal(p._rail,null);continue;}
  assert.equal(p._rail.width,260);const from=p.data.handles[0].left;
  h.touch('touchStart',[[from,60]]);h.touch('touchMove',[[from+(260-48)/3,60]]);h.touch('touchEnd',[],[[from+(260-48)/3,80]]);
  assert.equal(p._state.boards[0].x,1,'80px横轨下沿仍在允许放下范围');
 }
});

test('影子试摆的目标和逐灯说明一起切换标签，正式完成及撤销保持不变',()=>{
 const h=harness();h.enter();h.tap('tools');h.p.chooseLevel(h.event({level:6}));const {p}=h;
 assert.ok(p.data.targets.every(t=>t.label.startsWith('当前摆法')));assert.ok(p.data.sourceDetails.every(t=>t.startsWith('当前摆法')));
 const official=JSON.stringify(p._state),from=p.data.handles[0].left;
 h.touch('touchStart',[[from,24]]);h.touch('touchMove',[[from-62,24]]);
 assert.ok(p.data.targets.every(t=>t.label.startsWith('试摆')));assert.ok(p.data.sourceDetails.every(t=>t.startsWith('试摆')));
 assert.equal(JSON.stringify(p._state),official);assert.equal(p._history.length,0);assert.equal(p._ever,false);assert.equal(p.data.solved,false);
 h.touch('touchCancel',[]);assert.ok(p.data.targets.every(t=>t.label.startsWith('当前摆法')));assert.ok(p.data.sourceDetails.every(t=>t.startsWith('当前摆法')));
});

test('影子未开始的休息与读取失败不宣称保留灯板，休息没有可见倒计时',()=>{
 const h=harness();h.expire();h.p.tick();assert.equal(h.p.data.view,'rest');assert.equal(h.p.data.hasGame,false);
 assert.ok(h.buttons().every(b=>b.handler!=='select'&&b.handler!=='action'),'静态休息不提供幕内操作');
 h.fault.read=true;h.p.tick();assert.equal(h.p.data.view,'pending');assert.equal(h.p.data.hasGame,false);
 assert.doesNotMatch(template,/{{restSeconds}}/);assert.match(template,/hasGame\?'已经放好的灯和板都留着/);
});


// Actual template bindings only; this does not simulate CSS boxes or native hits.
function theatreNodes(p) {
 const nodes=[];visibleButtons(templateNodes,p.data,true,[],node=>nodes.push(node));return nodes;
}
const hasClass=(node,name)=>String(node.attrs.class||'').split(/\s+/).includes(name);
const styleNumber=(node,key)=>Number(node.attrs.style.match(new RegExp('(?:^|;)'+key+':([0-9.]+)px'))[1]);
test('影子剧场包装在幕轨宽度交界两侧容纳真实横轨，固定物件不生成把手',()=>{
 const h=harness({large:true});h.enter();h.tap('tools');h.p.chooseLevel(h.event({level:4}));
 for(const width of [240,320,375,451,452,453,584,800]){
  h.viewport.windowWidth=width;h.p.onResize();const nodes=theatreNodes(h.p);
  const one=name=>{const found=nodes.filter(n=>hasClass(n,name));assert.equal(found.length,1);return found[0];};
  const frame=styleNumber(one('sp-stage'),'width'),rail=styleNumber(nodes.find(n=>n.attrs.id==='shadowRail'),'width');
  const wrap=styleNumber(one('sp-theatre'),'width');
  assert.equal(frame,Math.min(width-16,420));assert.equal(rail,Math.min(width-32,552));
  assert.equal(wrap,Math.max(frame,rail));assert.ok(wrap<=Math.min(width-16,568));
  assert.deepEqual(h.buttons().filter(b=>b.handler==='select').map(b=>b.dataset.object),['A','B']);
 }
 h.tap('tools');h.p.chooseLevel(h.event({level:3}));
 assert.deepEqual(h.buttons().filter(b=>b.handler==='select').map(b=>b.dataset.object),['L']);
 assert.equal(theatreNodes(h.p).filter(n=>hasClass(n,'sp-glyph-lamp')).length,1);
 assert.equal(theatreNodes(h.p).filter(n=>hasClass(n,'sp-glyph-board')).length,0);
});
test('影子实际板形随转板互换；装饰失败卸下框轨图片但保留真实控制与幕面',()=>{
 const h=harness();h.enter();h.tap('tools');h.p.chooseLevel(h.event({level:5}));const {p}=h;
 const glyph=()=>theatreNodes(p).find(n=>hasClass(n,'sp-glyph-board'));
 const before=glyph();assert.ok(styleNumber(before,'height')>styleNumber(before,'width'));
 h.tap('rotate');const after=glyph();assert.equal(styleNumber(after,'width'),styleNumber(before,'height'));assert.equal(styleNumber(after,'height'),styleNumber(before,'width'));
 const scene=JSON.stringify([p.data.cells,p.data.targets,p.data.sourceRects]),buttons=h.buttons();
 assert.equal(theatreNodes(p).filter(n=>n.name==='image').length,11);
 p.artFailed();assert.equal(theatreNodes(p).filter(n=>n.name==='image').length,0);
 assert.equal(JSON.stringify([p.data.cells,p.data.targets,p.data.sourceRects]),scene);
 assert.deepEqual(h.buttons(),buttons);assert.equal(theatreNodes(p).filter(n=>hasClass(n,'sp-art-note')).length,1);
 const x=p._state.boards[0].x;h.tap('right');assert.ok(p._state.boards[0].x>x);
});
