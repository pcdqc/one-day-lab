import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { bundleMiniProgram } from '../scripts/mini-bundle.mjs';
import { ROAD_PADS, roadPads, roadLevel } from '../packages/family/road-delivery.ts';

const source = path.resolve('miniprogram/src');
const app = JSON.parse(fs.readFileSync(path.join(source, 'app.json'), 'utf8'));
const outdir = path.join(os.tmpdir(), 'family-road-delivery-actual-bundle');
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
      entryPoints: [path.join(source, 'subpackages/road-delivery/play/play.ts')],
      outbase: path.join(source, 'subpackages/road-delivery'), outdir: path.join(outdir, 'subpackages/road-delivery'), define,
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
const templates = Object.fromEntries(['home', 'mine', 'road'].map(name => [name, readTemplate(path.join(source,
  name === 'road' ? 'subpackages/road-delivery/play/play.wxml' : `pages/family-${name}/family-${name}.wxml`))]));
function value(raw, scope) {
  if (typeof raw !== 'string') return raw;
  const whole = raw.match(/^{{([\s\S]*)}}$/);
  if (whole) return vm.runInNewContext('(' + whole[1] + ')', { ...scope });
  return raw.replace(/{{([\s\S]*?)}}/g, (_, expression) => String(vm.runInNewContext('(' + expression + ')', { ...scope })));
}
function buttons(nodes, scope, result = [], includeDisabled = false, observed = []) {
  let chain = false, matched = false;
  for (const node of nodes) {
    const a = node.attrs;
    if (node.name === 'template' && a.name) continue;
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
      observed.push({ node, scope: local });
      if (node.name === 'template' && a.is) {
        const template = templates.road.find(n => n.name === 'template' && n.attrs.name === a.is);
        assert.ok(template, '真实模板定义必须存在');
        const data = vm.runInNewContext('({' + a.data.slice(2, -2) + '})', { ...local });
        buttons(template.children, { ...local, ...data }, result, includeDisabled, observed); return;
      }
      if (node.name === 'button' && a.bindtap && (includeDisabled || !value(a.disabled, local))) {
        const dataset = Object.fromEntries(Object.entries(a).filter(([key]) => key.startsWith('data-')).map(([key, raw]) => [key.slice(5), value(raw, local)]));
        result.push({ handler: a.bindtap, event: { currentTarget: { dataset } } });
      }
      buttons(node.children, local, result, includeDisabled, observed);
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
  const navigation = [], toasts = [], fault = { write: false, query: false, delay: false, layout: false };
  const measures = [], rootMeasures = [], rootRect = {}, layouts = [], rafs = new Map(); let draws = 0;
  const viewport = { windowHeight: 504, windowWidth: 320 };
  const rect = { left: 40, top: 100, width: 240, height: 192 };
  const tray = { left: 10, top: 340, width: 300, height: 48 };
  const ctx = new Proxy({}, { get: (_, key) => key === 'measureText' ? () => ({ width: 30 }) : () => { draws++; if (fault.draw) throw Error('Mock draw failure'); }, set: () => true });
  const images = [];
  const canvas = { createImage: () => { const image = {}; images.push(image); return image; }, getContext: () => ctx, requestAnimationFrame: fn => { const n = ++id; rafs.set(n, fn); return n; }, cancelAnimationFrame: n => rafs.delete(n) };
  function deliver(fn) { if (fault.delay) measures.push(fn); else fn(); }

  let definition, now = new Date(2026, 9, 21, 10).getTime(), id = 0, writes = 0;
  class ClockDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const forbidden = () => { throw Error('Network forbidden'); };
  const wx = {
    getWindowInfo: () => ({ pixelRatio: 2, ...viewport }),
    getSystemInfoSync: () => ({ pixelRatio: 2, ...viewport }),
    createSelectorQuery() {
      if (fault.query) throw Error('Mock canvas unavailable');
      let callback, init = false, root = false;
      const query = { select(selector) { assert.ok(['.rd','#roadCanvas','#roadMaterials'].includes(selector)); root=selector==='.rd'; return query; }, fields() { init = true; return query; }, boundingClientRect(fn) { callback = fn; return query; }, exec(fn) {
        if(root){const run=()=>fn([fault.rootMissing?null:{width:viewport.windowWidth,height:viewport.windowHeight,...rootRect}]);if(fault.rootDelay)rootMeasures.push(run);else run();}
        else deliver(() => { if (init) fn([{ ...rect, node: canvas }, { ...tray }]); else callback({ ...rect }); });
      } };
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
    const file = name === 'road' ? path.join(outdir, 'subpackages/road-delivery/play/play.js') : path.join(outdir, `pages/family-${name}/family-${name}.js`);
    if (!definitions.has(file)) { definition = null; load(file); assert.ok(definition); definitions.set(file, definition); }
    const def = definitions.get(file), p = { ...def, data: structuredClone(def.data), template: name };
    p.setData = (patch, done) => { Object.assign(p.data, patch); if(done){if(fault.layout)layouts.push(done);else done();} };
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
  const act = (p, action) => { tap(p, 'action', action); flush(p); };
  function enter() {
    const home = page('home'); tap(home, 'road');
    assert.equal(navigation.at(-1).url, '/subpackages/road-delivery/play/play');
    home.onHide(); const p = page('road');
    if (p.data.view === 'prepare') tap(p, 'prepare'); return p;
  }
  function touch(p, phase, points, changed = points, kind = null, relative = false) {
    const node = renderedRoad(p).map(entry=>entry.node).find(n => kind ? n.name === 'button' && n.attrs['data-kind'] === kind : n.name === 'canvas');
    const attr = { start:'bindtouchstart',move:'catchtouchmove',end:'bindtouchend',cancel:'bindtouchcancel' }[phase];
    assert.ok(node.attrs[attr]);
    const logicalHeight = roadLevel(p._game || 1).height * 100;
    const point = ([x,y,identifier=1]) => relative ? {x:x*rect.width/500,y:y*rect.height/logicalHeight,identifier} : {clientX:rect.left+x*rect.width/500,clientY:rect.top+y*rect.height/logicalHeight,identifier};
    p[node.attrs[attr]]({currentTarget:{dataset:{token:value(node.attrs['data-token'],p.data),...(kind?{kind}:{})}},touches:points.map(point),changedTouches:changed.map(point)});
  }
  function pad(p,id) {
    const q=roadPads(p._game).find(q=>q.id===id);
    if(p.data.tools||p.data.canvasError||p.data.scrollTap) tap(p,'cell',{pad:id});
    else {const at=[q.x*100+50,q.y*100+50];touch(p,'start',[at]);touch(p,'end',[],[at]);}
  }
  function place(p,id,road) {
    tap(p,'material',{kind:['NS','EW'].includes(road)?'straight':'curve'});
    for(let n=0;p.data.material!==road&&n<4;n++)act(p,'rotate');
    pad(p,id);assert.equal(p._game.tiles[id],road);
  }
  function pump(p) {
    for(let i=0;i<80&&(timeouts.size||rafs.size);i++) {
      flush(p); const pending=[...timeouts.values()];timeouts.clear();now+=400;for(const callback of pending)callback();
    }
    flush(p);assert.equal(timeouts.size,0,'自动行进必须停下');
  }
  function first(p) {
    place(p,'D','SW');place(p,'C','NE');act(p,'run');pump(p);
    assert.equal(p._game.status,'pickup');pad(p,'C');pad(p,'B');act(p,'rotate');act(p,'rotate');act(p,'run');pump(p);
    assert.equal(p._game.status,'complete');
  }
  return {main,sub,load,facade,api,storage,intervals,timeouts,navigation,toasts,fault,page,credential,tap,act,flush,enter,touch,pad,place,pump,first,rect,tray,viewport,measures,rootMeasures,rootRect,layouts,rafs,canvas,images,wx,
    advance:milliseconds=>{now+=milliseconds;},pulse:()=>{for(const tick of [...intervals.values()])tick();},writes:()=>writes};
}

function restartThroughVisibleUI(h,p) {
  const wasTools=p.data.tools;
  if(!p.data.mustRetry && !wasTools)h.act(p,'tools');
  h.act(p,'restart');
  if(!wasTools && p.data.tools)h.act(p,'tools');
}

// Deterministic actual-bundle mock; not native rendering or human evidence.
test('首页/直达用独立准备，共享唯一runtime，冷启与清除使旧事件失效', async () => {
  const h=await harness(); h.api.preparePaperHide(h.api.familyClearEpoch());
  assert.equal(h.api.roadPrepared(),false);const p=h.page('road');assert.equal(p.data.view,'prepare');
  h.tap(p,'prepare');assert.equal(p.data.view,'play');assert.equal(h.api.roadPrepared(),true);
  const stale=h.credential(p,'action','run'); h.tap(h.page('mine'),'clear');
  const writes=h.writes();p.action(stale);assert.equal(h.writes(),writes);assert.equal(h.api.roadPrepared(),false);
  p.onHide();assert.equal(h.writes(),writes);p.onShow();assert.equal(p.data.view,'prepare');
  const cold=await harness();assert.equal(cold.api.roadPrepared(),false);
  assert.ok(!Object.keys(h.sub.metafile.inputs).some(i=>i.includes('miniprogram/src/lib/')));
});
test('各游戏共用真实runtime但准备互不复用，旧epoch与冷启失效且准备不写记录', async () => {
  const h = await harness(), epoch = h.api.familyClearEpoch(), writes = h.writes();
  assert.equal(h.api.prepareShadowPlay(epoch - 1), false);
  assert.equal(h.api.preparePrintShop(epoch - 1), false);
  assert.equal(h.api.prepareBalance(epoch - 1), false);
  assert.equal(h.api.prepareWaterShare(epoch - 1), false);
  assert.equal(h.api.preparePacking(epoch - 1), false);
  assert.equal(h.api.prepareShadowPlay(epoch), true);
  assert.equal(h.api.shadowPlayPrepared(), true);
  assert.equal(h.api.printShopPrepared(), false);
  assert.equal(h.api.roadPrepared(), false);
  assert.equal(h.api.balancePrepared(), false);
  assert.equal(h.api.preparePrintShop(epoch), true);
  assert.equal(h.api.balancePrepared(), false);
  assert.equal(h.api.prepareBalance(epoch), true);
  assert.equal(h.api.balancePrepared(), true);
  assert.equal(h.api.waterSharePrepared(), false);
  assert.equal(h.api.prepareWaterShare(epoch), true);
  assert.equal(h.api.packingPrepared(), false);
  assert.equal(h.api.preparePacking(epoch), true);
  assert.equal(h.api.packingPrepared(), true);
  assert.equal(h.api.waterSharePrepared(), true);
  assert.equal(h.api.prepareRoad(epoch), true);
  assert.equal(h.writes(), writes, 'session-only preparation must not save records');
  const cold = await harness();
  for (const name of ['roadPrepared', 'shadowPlayPrepared', 'printShopPrepared', 'balancePrepared', 'waterSharePrepared', 'packingPrepared']) assert.equal(cold.api[name](), false);
  h.tap(h.page('mine'), 'clear'); // simulated storage only; never native records
  for (const name of ['roadPrepared', 'shadowPlayPrepared', 'printShopPrepared', 'balancePrepared', 'waterSharePrepared', 'packingPrepared']) assert.equal(h.api[name](), false);
  assert.equal(h.api.prepareShadowPlay(epoch), false);
  assert.equal(h.api.preparePrintShop(epoch), false);
  assert.equal(h.api.prepareBalance(epoch), false);
  assert.equal(h.api.prepareWaterShare(epoch), false);
  assert.equal(h.api.preparePacking(epoch), false);
});
test('真实模板点选完成两份，取伞稳定停车；中央归还保留入向', async () => {
  const h=await harness(),p=h.enter();h.first(p);
  h.act(p,'next');const inherited=plain(p._game.tiles);h.act(p,'run');h.pump(p);
  assert.equal(p._game.status,'gap');assert.deepEqual(plain(p._game.tiles),inherited);assert.equal(p._game.owner,'grandma');restartThroughVisibleUI(h,p);
  h.pad(p,'D');h.act(p,'remove');h.place(p,'D','NS');h.pad(p,'A');h.act(p,'remove');h.place(p,'A','ES');
  h.act(p,'run');h.pump(p);assert.equal(p._game.status,'pickup');assert.equal(p._game.car.entry,'N');assert.equal(p._game.owner,'car');
  const car=plain(p._game.car);h.pad(p,'A');h.pad(p,'C');h.act(p,'rotate');h.act(p,'rotate');h.act(p,'rotate');
  h.pad(p,'B');h.pad(p,'E');h.act(p,'rotate');h.pad(p,'D');h.act(p,'rotate');
  assert.deepEqual(plain(p._game.tiles),{A:null,B:null,C:'NE',D:'EW',E:'WN'});
  assert.deepEqual(plain(p._game.car),car);h.act(p,'run');h.pump(p);assert.equal(p._game.status,'complete');assert.equal(p._game.owner,'rabbit');
});
test('按钮地图完整可玩，关闭动效仍取伞停车，不依赖Canvas', async () => {
  const h=await harness(),p=h.enter();h.act(p,'tools');h.act(p,'motion');h.first(p);
  assert.equal(p._game.owner,'grandma');assert.equal(p.data.canvasError,false);assert.equal(h.rafs.size,0);
});
test('Canvas初始化及绘制失败自动切按钮地图，完成取送与退出', async () => {
  for(const fault of ['query','draw']) {
    const h=await harness();h.fault[fault]=true;const p=h.enter();assert.equal(p.data.canvasError,true);
    h.first(p);h.tap(p,'home');assert.equal(h.navigation.at(-1).kind,'reLaunch');assert.equal(h.timeouts.size,0);assert.equal(h.rafs.size,0);
  }
});
test('拖动与点选同规则：有效搬路、越界、取消、多指与库存守恒', async () => {
  const h=await harness(),p=h.enter();h.place(p,'D','SW');h.place(p,'C','NE');
  const before=plain(p._game);
  h.touch(p,'start',[[50,250]]);h.touch(p,'move',[[450,50]]);h.touch(p,'cancel',[]);assert.deepEqual(plain(p._game),before);
  h.touch(p,'start',[[50,250]]);h.touch(p,'move',[[450,50],[470,50,2]]);h.touch(p,'end',[],[[450,50]]);assert.deepEqual(plain(p._game),before);
  h.touch(p,'start',[[50,250]]);h.touch(p,'end',[],[[-10,250]]);assert.deepEqual(plain(p._game),before);
  h.touch(p,'start',[[50,250]]);h.touch(p,'move',[[450,50]]);h.touch(p,'end',[],[[450,50]]);
  assert.equal(p._game.tiles.C,null);assert.equal(p._game.tiles.B,'NE');assert.equal(p.data.stock.curve,0);
});
test('库存原生相对xy快触及材料拖入/拖回，松手前无提交', async () => {
  const h=await harness(),p=h.enter();
  const stockAt=[50,550];h.touch(p,'start',[stockAt],undefined,'curve');h.touch(p,'move',[[50,250]],undefined,'curve');
  assert.equal(p._game.tiles.C,null);h.touch(p,'end',[],[[50,250]],'curve');assert.equal(p._game.tiles.C,'NE');
  h.touch(p,'start',[[50,250]],undefined,null,true);h.touch(p,'end',[],[[450,50]],null,true);assert.equal(p._game.tiles.B,'NE');
  h.touch(p,'start',[[450,50]]);h.touch(p,'move',[stockAt]);h.touch(p,'end',[],[stockAt]);assert.equal(p._game.tiles.B,null);assert.equal(p.data.stock.curve,2);
});
test('暂停/后台取消驱动与旧RAF，保留车辆伞和路网；返回不自动行进', async () => {
  const h=await harness(),p=h.enter();h.place(p,'D','SW');h.place(p,'C','NE');h.act(p,'run');
  const [step]=h.timeouts.values();h.timeouts.clear();step();const old=[...h.rafs.values()];
  p.onHide();const state=plain(p._game),writes=h.writes();for(const callback of old)callback(9999);
  assert.deepEqual(plain(p._game),state);assert.equal(h.writes(),writes);assert.equal(h.timeouts.size,0);assert.equal(h.rafs.size,0);
  p.onShow();assert.deepEqual(plain(p._game.car),state.car);assert.equal(p._game.owner,state.owner);assert.equal(p._game.running,false);assert.equal(h.timeouts.size,0);
});
test('取伞后模拟休息自然到期保留所有者，不自动继续；未触及真实记录', async () => {
  const h=await harness(),p=h.enter();h.place(p,'D','SW');h.place(p,'C','NE');h.act(p,'run');h.pump(p);
  assert.equal(p._game.status,'pickup');const car=plain(p._game.car);h.advance(11*60000);h.pulse();assert.equal(p.data.view,'rest');
  assert.equal(p._game.owner,'car');h.advance(10*60000);h.pulse();assert.equal(p.data.view,'play');assert.equal(p._game.owner,'car');assert.deepEqual(plain(p._game.car),car);assert.equal(p._game.running,false);
});
test('延迟Canvas回调/旧token/退出失败/epoch不复活或多写旧局', async () => {
  const h=await harness(),p=h.enter();h.fault.delay=true;p.onResize();const callback=h.measures.shift();
  const old=h.credential(p,'action','run');h.tap(p,'home');const navigation=h.navigation.at(-1);callback();assert.equal(p._canvas,null);
  navigation.fail();assert.equal(p._leaving,false);assert.equal(p._game.running,false);assert.equal(p.data.view,'play');
  h.tap(h.page('mine'),'clear');const writes=h.writes();navigation.fail();p.action(old);for(const f of h.measures.splice(0))f();assert.equal(h.writes(),writes);assert.equal(p._canvas,null);
});
test('模拟六种窗口/字号容量：触点≥48且总高度可容纳，仅是布局算式', async () => {
  const h=await harness();
  for(const [w,height] of [[320,504],[375,603],[430,838]])for(const large of [false,true]) {
    h.viewport.windowWidth=w;h.viewport.windowHeight=height;const p=h.enter();p.setData({large});
    assert.ok(p.data.width/5>=48);assert.ok(p.data.width*.8+256+p.data.safe<=height);p.onHide();
  }
});
test('原生导航下安全区只补窗口实际重叠：包含、已扣除及部分扣除', async () => {
  for (const modern of [true,false]) {
    const h=await harness();if(!modern)delete h.wx.getWindowInfo;
    Object.assign(h.viewport,{windowWidth:430,screenHeight:932,statusBarHeight:50,screenTop:94,safeArea:{bottom:898}});
    const p=h.enter();
    for(const [height,expected] of [[838,34],[804,0],[820,16]]) {
      h.viewport.windowHeight=height;p.onResize();assert.equal(p.data.safe,expected);
      assert.ok(p.data.width*.8+264+p.data.safe<=height);assert.ok(p.data.width/5>=48);
    }
    delete h.viewport.safeArea;p.onResize();assert.equal(p.data.safe,0);p.onHide();
  }
});
test('准备页退出失败后投影新token，仍可确认开始而不是死页', async () => {
  const h=await harness(),p=h.page('road');h.tap(p,'home');h.navigation.at(-1).fail();
  assert.equal(p.data.view,'prepare');h.tap(p,'prepare');assert.equal(p.data.view,'play');assert.ok(p._game);
});
test('慢Canvas初始化期间点选材料仍安装最新画面，后续可摆路', async () => {
  const h=await harness();h.fault.delay=true;const p=h.enter();assert.equal(p._canvas,null);
  h.tap(p,'material',{kind:'curve'});for(const callback of h.measures.splice(0))callback();
  assert.ok(p._canvas,'非布局选择不能丢弃仍有效的Canvas初始化');h.pad(p,'D');assert.equal(p._game.tiles.D,'NE');
});
test('新取伞清旧选择，停车后主动选择可见；断口保留恢复能力，回站保留还伞事实', async () => {
  const h=await harness(),p=h.enter();
  h.tap(p,'material',{kind:'curve'});
  for(const road of ['NE','ES','SW','WN']) {assert.equal(p.data.previewCurve,road);h.act(p,'rotate');}
  h.tap(p,'material',{kind:'straight'});assert.equal(p.data.previewStraight,'NS');h.act(p,'rotate');assert.equal(p.data.previewStraight,'EW');
  h.place(p,'D','SW');h.place(p,'C','NE');h.act(p,'run');h.pump(p);assert.equal(p._game.status,'pickup');
  assert.match(p.data.feedback,/伞装好了/);assert.equal(p.data.selected,null);h.pad(p,'C');assert.match(p.data.feedback,/已选：棋盘弯路/);h.tap(p,'material',{kind:'straight'});assert.match(p.data.feedback,/待放：直路/);
  restartThroughVisibleUI(h,p);assert.match(p.data.feedback,/伞放回小兔/);assert.equal(p._game.owner,'rabbit');
  h.act(p,'run');h.pump(p);h.pad(p,'A');h.act(p,'remove');h.act(p,'run');h.pump(p);assert.equal(p._game.status,'gap');
  h.pad(p,'C');assert.match(p.data.feedback,/前方可改路/);p.onHide();
});
test('紧凑与宽裕组预算含反馈/材料/动作高度，resize拒绝旧测量且更新托盘', async () => {
  const h=await harness();
  for(const [w,height,safe] of [[320,504,0],[375,603,0],[430,838,34]]) {
    Object.assign(h.viewport,{windowWidth:w,windowHeight:height,screenHeight:height+94,screenTop:94,safeArea:{bottom:height+94-safe}});
    const p=h.enter(),budget=p.data.layoutBudget;
    assert.ok(p.data.width/5>=48);assert.ok(p.data.height+budget+p.data.safe<=height+.001);
    h.fault.delay=true;p.onResize();const stale=h.measures.splice(0);const oldCanvas=p._canvas;
    h.rect.left+=20;h.tray.top+=30;p.onResize();for(const f of stale)f();assert.equal(p._canvas,oldCanvas);
    for(const f of h.measures.splice(0))f();assert.equal(p._rect.left,h.rect.left);assert.equal(p._trayRect.top,h.tray.top);
    h.fault.delay=false;p.onHide();
  }
});
test('材料预览的六个实际模板地址均在构建会发布的分包资源目录', () => {
  const root=app.subPackages.find(p=>p.root==='subpackages/road-delivery' && p.pages.includes('play/play')).root;
  const template=fs.readFileSync(path.join(source,root,'play/play.wxml'),'utf8');
  const urls=[...template.matchAll(/src="([^"]*road-\{\{[^}]+\}\}\.svg)"/g)].map(m=>m[1]);assert.equal(urls.length,3);
  for(const url of urls)for(const road of ['NS','EW','NE','ES','SW','WN']) {
    const file=path.resolve(source,root,'play',url.replace(/\{\{[^}]+\}\}/g,road));
    assert.ok(path.relative(source,file).startsWith(root+'/assets/'),'subpackage只发布根assets，不发布页面私有assets');
    const svg=fs.readFileSync(file,'utf8');assert.match(svg,/<svg/);assert.doesNotMatch(svg,/<script|<foreignObject|(?:href|src)\s*=/i);
  }
});
test('选中已铺路与旋转后的材料形状预览同步，不回落默认方向', async () => {
  const h=await harness(),p=h.enter();h.place(p,'D','SW');assert.equal(p.data.previewCurve,'SW');
  h.act(p,'rotate');assert.equal(p.data.previewCurve,'WN');
  h.pad(p,'A');assert.equal(p.data.previewStraight,'EW');h.act(p,'rotate');assert.equal(p.data.previewStraight,'NS');
  h.tap(p,'material',{kind:'curve'});assert.equal(p.data.previewCurve,'NE');p.onHide();
});
test('材料卡当前朝向按点放和拖放一致提交，包括已旋转待放与已铺路选择', async () => {
  for(const selected of [false,true])for(const drag of [false,true]) {
    const h=await harness(),p=h.enter();
    if(selected)h.place(p,'D','WN');else {h.tap(p,'material',{kind:'curve'});h.act(p,'rotate');}
    const expected=p.data.previewCurve,target=selected?'B':'D',q=ROAD_PADS.find(q=>q.id===target),at=[q.x*100+50,q.y*100+50];
    if(drag) {h.touch(p,'start',[[450,480]],undefined,'curve');h.touch(p,'move',[at]);h.touch(p,'end',[],[at]);}
    else {h.tap(p,'material',{kind:'curve'});h.pad(p,target);}
    assert.equal(p._game.tiles[target],expected,`selected=${selected}/drag=${drag}`);p.onHide();
  }
});

// New presentation contract; the same real WXML credentials drive these paths.
test('首次规则跨摆旋与后台保留，只有接受试走才消失；新局重新出现', async () => {
  const h=await harness(),p=h.enter();assert.match(p.data.feedback,/先接一段/);
  h.place(p,'D','SW');assert.match(p.data.feedback,/先试走，停下还能搬/);h.act(p,'rotate');assert.match(p.data.feedback,/先试走，停下还能搬/);
  p.onHide();p.onShow();assert.equal(p._hasTried,false);assert.match(p.data.feedback,/先接一段/);
  h.advance(11*60000);h.pulse();assert.equal(p.data.view,'rest');h.advance(10*60000);h.pulse();assert.match(p.data.feedback,/先接一段/);
  h.act(p,'run');h.pump(p);assert.equal(p._hasTried,true);assert.doesNotMatch(p.data.feedback,/先接一段|先试走，停下还能搬/);
  restartThroughVisibleUI(h,p);p.onHide();p.onShow();assert.equal(p._hasTried,true);assert.doesNotMatch(p.data.feedback,/先接一段/);
  p.onUnload();const next=h.page('road');assert.equal(next._hasTried,false);assert.match(next.data.feedback,/先接一段/);next.onHide();
});
test('真实模板对空槽禁用旋转收回，收回清选；车下路不能误选其他路', async () => {
  const h=await harness(),p=h.enter();h.pad(p,'C');
  for(const action of ['rotate','remove'])assert.ok(!buttons(templates.road,p.data).some(b=>b.handler==='action'&&b.event.currentTarget.dataset.action===action));
  h.pad(p,'A');h.act(p,'remove');assert.equal(p.data.selected,null);assert.equal(p.data.canRotate,false);assert.equal(p.data.canRemove,false);
  h.place(p,'D','SW');h.act(p,'run');const step=[...h.timeouts.values()][0];h.timeouts.clear();step();h.flush(p);h.act(p,'run');
  assert.equal(p._game.car.y,2);h.pad(p,'D');assert.equal(p.data.selected,null);assert.equal(p.data.canRotate,false);assert.match(p.data.feedback,/车下的路暂时不能改/);p.onHide();
});
test('断口即时给可执行恢复，零库存仍可搬修，修后提示眼前已接通', async () => {
  const h=await harness(),p=h.enter();h.place(p,'D','SW');h.place(p,'B','NE');h.act(p,'run');h.pump(p);
  assert.equal(p._game.status,'gap');assert.equal(p.data.stock.curve,0);assert.match(p.data.feedback,/前方的路没接好/);
  h.pad(p,'B');h.pad(p,'C');assert.equal(p._game.tiles.C,'NE');assert.match(p.data.feedback,/眼前已接通/);
  h.act(p,'run');h.pump(p);assert.equal(p._game.status,'pickup');assert.match(p.data.feedback,/伞装好了/);
  assert.equal(p.data.retryLabel,'还伞重试');assert.match(p.data.retryDescription,/伞还给小兔，道路保留/);
  h.pad(p,'C');h.pad(p,'B');h.act(p,'rotate');h.act(p,'rotate');h.act(p,'rotate'); // B WN: enter W, exit N outside; C is behind the car.
  h.act(p,'run');h.pump(p);assert.equal(p._game.status,'gap');assert.match(p.data.feedback,/不能原地改通/);assert.match(p.data.feedback,/还伞重试，道路保留/);
  const tiles=plain(p._game.tiles);restartThroughVisibleUI(h,p);assert.equal(p._game.owner,'rabbit');assert.deepEqual(plain(p._game.tiles),tiles);assert.match(p.data.feedback,/伞放回小兔/);assert.equal(p.data.retryLabel,'回站重试');p.onHide();
});
test('两份任务按语义片段逐字保留，归还承接不改所有者；大字按钮宽度稳定', async () => {
  const h=await harness(),p=h.enter();assert.equal(p.data.taskParts.join(''),p.data.task);h.first(p);assert.match(p.data.feedback,/路留着，再送回来/);
  h.act(p,'next');assert.equal(p._game.owner,'grandma');assert.equal(p.data.taskParts.join(''),p.data.task);assert.match(p.data.taskParts.join(''),/奶奶用完了/);
  const task=renderedRoad(p).find(e=>e.node.attrs.class==='rd-task');assert.equal(value(task.node.attrs['aria-label'],task.scope),p.data.task);
  assert.ok((240-16-10)/4>=48);assert.ok((240-16-10)/2-14>=4*22);p.onHide();
});
test('材料拖动取消后再旋转仍明确待放对象，未放材料不离库', async () => {
  const h=await harness(),p=h.enter();h.touch(p,'start',[[450,480]],undefined,'curve');h.touch(p,'move',[[150,150]]);h.touch(p,'end',[],[[150,150]]);
  assert.equal(p.data.stock.curve,2);assert.match(p.data.feedback,/没有放下/);h.act(p,'rotate');assert.match(p.data.feedback,/待放：弯路/);assert.match(p.data.feedback,/先试走，停下还能搬/);p.onHide();
});
test('路块与同方向材料拖到车底均清选并说明回站，不能把未提交落点当选中', async () => {
  for(const material of [false,true]) {
    const h=await harness(),p=h.enter();h.place(p,'D','NS');h.act(p,'run');
    const step=[...h.timeouts.values()][0];h.timeouts.clear();step();h.flush(p);h.act(p,'run');assert.equal(p._game.car.y,2);
    h.pad(p,'A');if(material){h.act(p,'remove');h.tap(p,'material',{kind:'straight'});h.touch(p,'start',[[450,480]],undefined,'straight');}
    else h.touch(p,'start',[[250,50]]);
    const before=plain(p._game),at=[250,250];h.touch(p,'move',[at]);h.touch(p,'end',[],[at]);
    assert.deepEqual(plain(p._game),before);assert.equal(p.data.selected,null);assert.equal(p.data.material,null);assert.match(p.data.feedback,/车下的路暂时不能改/);assert.match(p.data.feedback,/回站重试/);p.onHide();
  }
});

test('实际station断口禁用继续而主强调重试，修好edit下一步恢复继续与正常反馈色', async () => {
  const h=await harness(),p=h.enter();h.place(p,'D','NS');h.pad(p,'A');h.act(p,'rotate');h.act(p,'run');h.pump(p);
  assert.equal(p.data.mustRetry,true);assert.ok(!buttons(templates.road,p.data).some(b=>b.handler==='action'&&b.event.currentTarget.dataset.action==='run'));
  assert.equal(buttons(templates.road,p.data).filter(b=>b.event.currentTarget.dataset.action==='restart').length,1);
  restartThroughVisibleUI(h,p);assert.equal(p.data.mustRetry,false);h.pad(p,'A');h.act(p,'rotate');h.pad(p,'D');h.act(p,'remove');h.place(p,'D','SW');h.place(p,'B','NE');h.act(p,'run');h.pump(p);
  assert.equal(p.data.mustRetry,false);assert.equal(p.data.feedbackStatus,'gap');h.pad(p,'B');h.pad(p,'C');assert.equal(p.data.feedbackStatus,'ready');assert.equal(p.data.mustRetry,false);assert.match(p.data.feedback,/眼前已接通/);p.onHide();
});

function chooseTown(h,p,id) {
  if(!p.data.tools)h.act(p,'tools');
  h.act(p,'levels');h.tap(p,'pickLevel',{level:id});h.tap(p,'confirmLevel');
}
function replayTown(h,p,actions) {
  for(const a of actions) {
    if(a.type==='step')continue;
    if(a.type==='place')h.place(p,a.pad,a.road);
    else if(a.type==='remove'||a.type==='rotate'){h.pad(p,a.pad);h.act(p,a.type);}
    else {h.act(p,a.type);if(a.type==='run')h.pump(p);}
  }
}
const townCertificates=JSON.parse(fs.readFileSync('docs/parent-child/road-delivery-six-levels-certificates-20261022.json','utf8'));

test('六关待选与生效分离，取消不换图，带伞切走再回来保留原位与道路',async()=>{
  const h=await harness(),p=h.enter();h.place(p,'D','SW');h.place(p,'C','NE');h.act(p,'run');h.pump(p);
  assert.equal(p._game.status,'pickup');const original=plain(p._game),old=h.credential(p,'action','run');
  h.act(p,'tools');h.act(p,'levels');h.tap(p,'pickLevel',{level:5});
  assert.equal(p._game.level,1);assert.equal(p.data.pendingLevel,5);assert.deepEqual(plain(p._game),original);
  h.act(p,'help');assert.equal(p.data.pendingLevel,0);assert.deepEqual(plain(p._game),original);
  h.act(p,'levels');h.tap(p,'pickLevel',{level:5});const confirm=h.credential(p,'confirmLevel');
  p.confirmLevel(confirm);p.confirmLevel(confirm);assert.equal(p._game.level,5);assert.equal(p.data.rows.length,5);
  p.action(old);assert.equal(p._game.running,false);h.place(p,'G','NS');const fifth=plain(p._game);
  chooseTown(h,p,1);assert.deepEqual(plain(p._game),original);assert.equal(p._game.owner,'car');
  chooseTown(h,p,5);assert.deepEqual(plain(p._game),fifth);
  p.onHide();p.onShow();assert.deepEqual(plain(p._game),fifth);p.onUnload();
  assert.equal(Object.keys(p._levels).length,0);const next=h.page('road');assert.equal(next._game.level,1);next.onHide();
});

test('六图三视口标准大字容量同源，最小五行不强行撑破，切关旧测量不能装回画布',async()=>{
  for(const [width,windowHeight]of [[320,504],[375,603],[430,838]])for(const large of [false,true]) {
    const h=await harness();Object.assign(h.viewport,{windowWidth:width,windowHeight});const p=h.enter();p.setData({large});
    for(let id=1;id<=6;id++) {
      chooseTown(h,p,id);assert.equal(p.data.fits,true);assert.ok(p.data.width/5>=48);
      assert.equal(p.data.rows.length,roadLevel(id).height);assert.ok(p.data.height+p.data.layoutBudget+p.data.safe<=windowHeight+.001);
      assert.equal(p.data.taskParts.join(''),p.data.task);assert.equal(p.data.levelStock.curve,roadLevel(id).stock.curve);
    }
    h.fault.delay=true;p.onResize();const stale=h.measures.splice(0);chooseTown(h,p,1);const current=h.measures.splice(0);
    for(const f of stale)f();assert.equal(p._canvas,null);for(const f of current)f();assert.equal(p._canvas,h.canvas);
    h.fault.delay=false;h.viewport.windowHeight=503;chooseTown(h,p,6);assert.equal(p.data.fixedFits,false);assert.equal(p.data.scrollTap,true);assert.equal(p.data.fits,true);
    assert.ok(buttons(templates.road,p.data).some(b=>b.handler==='action'&&b.event.currentTarget.dataset.action==='run'));p.onHide();
  }
});

test('模板完成第六关两份仅记1/6；其他关仍可继续，重玩与回站不混淆',async()=>{
  const h=await harness(),p=h.enter();chooseTown(h,p,6);const cert=townCertificates.levels[5];
  replayTown(h,p,cert.missions[0].certificates[0].actions);assert.equal(p._game.status,'complete');
  assert.equal(p.data.levelCards[5].status,'待归还');assert.equal(p.data.completedCount,0);
  h.act(p,'next');const second=cert.continuation.find(c=>c.firstStrategy===0&&c.secondStrategy===1).certificate;
  replayTown(h,p,second.actions);assert.equal(p._game.status,'complete');assert.equal(p._game.owner,'rabbit');
  assert.equal(p.data.completedCount,1);assert.equal(p.data.levelCards[0].status,'进行中');assert.equal(p.data.levelCards[1].status,'未开始');
  assert.ok(buttons(templates.road,p.data).some(b=>b.event.currentTarget.dataset.action==='levels'));
  chooseTown(h,p,1);h.place(p,'D','NS');const first=plain(p._game);chooseTown(h,p,6);
  h.act(p,'tools');h.act(p,'reset-level');assert.equal(p._game.mission,1);assert.equal(p._game.status,'ready');
  assert.equal(p.data.completedCount,0);chooseTown(h,p,1);assert.deepEqual(plain(p._game),first);
  restartThroughVisibleUI(h,p);assert.deepEqual(plain(p._game.tiles),first.tiles);p.onHide();
});


function renderedRoad(p) { const observed=[];buttons(templates.road,p.data,[],true,observed);return observed; }
test('R2双条件边界与独立尺寸预算，四五行及安全区不挤压48px触点',async()=>{
 for(const [width,available,safe,enabled]of [[359,804,0,false],[360,602,0,false],[360,603,0,true],[375,603,0,true],[430,804,34,true]]){
  const h=await harness();Object.assign(h.viewport,{windowWidth:width,windowHeight:available+safe,screenTop:94,screenHeight:available+safe+94,safeArea:{bottom:available+94}});const p=h.enter();
  for(const id of [1,5]){chooseTown(h,p,id);assert.equal(p.data.redesign,enabled);assert.ok(p.data.width/5>=48);
   if(enabled){const g=Math.min(1,(available-603)/201),five=id===5;
    const expected=[64+16*g,(five?56:64)+16*g,56+8*g,(five?64:80)+48*g,(five?52:56)+32*g,(five?16:20)+8*g];
    assert.deepEqual([p.data.headerHeight,p.data.taskHeight,p.data.feedbackHeight,p.data.materialsHeight,p.data.dockHeight,p.data.layoutGaps],expected);
    assert.ok(p.data.height+expected.reduce((a,b)=>a+b,0)<=available+.001);
    assert.equal(p.data.height,p.data.width/5*roadLevel(id).height);assert.ok(p.data.toolIcon+2+28+2<=p.data.dockHeight);
    assert.ok(60+2<=p.data.materialsHeight);assert.ok(p.data.materialFace+2<=p.data.materialsHeight);
   }
  }p.onHide();
 }
});
test('R2真实模板中完成摘要只替换材料一次，普通帮助保留底栏、关卡面板隐藏底栏',async()=>{
 const h=await harness();Object.assign(h.viewport,{windowWidth:375,windowHeight:603});h.storage.set(KEY,{large:true});const p=h.enter();
 const count=c=>renderedRoad(p).filter(({node})=>node.name==='view'&&String(node.attrs.class||'').split(' ').includes(c)).length;
 assert.equal(count('rd-materials'),1);assert.equal(count('rd-completion'),0);h.first(p);
 assert.equal(count('rd-materials'),0);assert.equal(count('rd-completion'),1);assert.equal(count('rd-dock'),1);
 h.act(p,'tools');assert.equal(count('rd-completion'),1);assert.equal(count('rd-dock'),1);
 h.act(p,'levels');for(const c of ['rd-feedback','rd-materials','rd-completion','rd-dock'])assert.equal(count(c),0);
 h.act(p,'help');assert.equal(count('rd-completion'),1);h.act(p,'tools');h.act(p,'next');
 assert.equal(count('rd-completion'),0);assert.equal(count('rd-materials'),1);assert.equal(p._game.mission,2);
 chooseTown(h,p,5);assert.equal(p.data.headerHeight,64);assert.equal(p.data.height,295);p.onHide();
});
test('R2尺寸提交后才测量，新旧布局回调错序不能把旧矩形用于拖放',async()=>{
 const h=await harness();Object.assign(h.viewport,{windowWidth:375,windowHeight:603});const p=h.enter();h.place(p,'D','SW');const saved=plain(p._game);
 h.touch(p,'start',[[250,250]]);assert.ok(p._gesture);h.fault.layout=true;p.onResize();assert.equal(p._gesture,null);assert.equal(p._rect,null);const old=h.layouts.splice(0);
 Object.assign(h.viewport,{windowWidth:430,windowHeight:804});h.rect.left=77;h.rect.top=201;h.rect.width=414;h.rect.height=331.2;h.tray.top=600;h.tray.height=128;p.onResize();const fresh=h.layouts.splice(0);
 for(const cb of old)cb();assert.equal(p._rect,null);h.touch(p,'start',[[250,250]]);assert.equal(p._gesture,null);assert.deepEqual(plain(p._game),saved);
 h.fault.layout=false;for(const cb of fresh)cb();assert.equal(p._rect.left,77);assert.equal(p._trayRect.top,600);
 h.touch(p,'start',[[250,250]]);h.touch(p,'move',[[450,50]]);h.touch(p,'end',[],[[450,50]]);assert.equal(p._game.tiles.D,null);assert.equal(p._game.tiles.B,'SW');
 p.onHide();
});
test('原生API555与根603不一致时按根排版，安全区仍用屏幕坐标且只扣一次',async()=>{
 for(const [width,apiHeight,rootHeight,safe,screenTop,screenHeight]of [[375,555,603,0,112,667],[430,790,838,34,142,932],[375,603,603,0,64,667]]){
  const h=await harness();Object.assign(h.viewport,{windowWidth:width,screenWidth:width,windowHeight:apiHeight,screenTop,screenHeight,safeArea:{bottom:screenHeight-safe}});Object.assign(h.rootRect,{width,height:rootHeight});const p=h.enter();
  assert.equal(p.data.redesign,true);assert.equal(p.data.safe,safe);assert.ok(p.data.height+p.data.layoutBudget+safe<=rootHeight+.001);assert.equal(p._layoutSize.height,rootHeight);
  if(width===375){assert.equal(p.data.height,263);chooseTown(h,p,5);assert.equal(p.data.height,295);}
  const saved=plain(p._game),writes=h.writes();p.onReady();assert.equal(h.writes(),writes);assert.deepEqual(plain(p._game),saved);
  h.act(p,'tools');h.act(p,'tools');assert.equal(p._layoutSize.height,rootHeight);assert.ok(p._canvas);p.onHide();assert.equal(p._layoutSize,null);
 }
});
test('缺失非法根测量有界回退API，仍初始化Canvas而非等待重试',async()=>{
 for(const bad of [null,{width:375,height:0},{width:375,height:NaN},{width:900,height:603},{width:375,height:900}]){
  const h=await harness();Object.assign(h.viewport,{windowWidth:375,windowHeight:555,screenWidth:375,screenHeight:667,screenTop:112,safeArea:{bottom:667}});if(bad)Object.assign(h.rootRect,bad);else h.fault.rootMissing=true;
  const p=h.enter();assert.equal(p.data.redesign,false);assert.equal(p._layoutSize,null);assert.ok(p._canvas);assert.equal(h.rootMeasures.length,0);assert.equal(h.layouts.length,0);p.onHide();
 }
 const h=await harness();h.fault.query=true;const p=h.enter();assert.equal(p.data.canvasError,true);assert.equal(p._layoutSize,null);assert.ok(buttons(templates.road,p.data).some(b=>b.handler==='cell'));p.onHide();
});
test('根测量与布局提交双重代际守卫，旧窗口/隐藏/view回调不能重新绑定',async()=>{
 const h=await harness();Object.assign(h.viewport,{windowWidth:375,windowHeight:555,screenWidth:430,screenHeight:932});Object.assign(h.rootRect,{width:375,height:603});h.fault.rootDelay=true;const p=h.enter();const first=h.rootMeasures.splice(0);
 Object.assign(h.viewport,{windowWidth:430,windowHeight:790});Object.assign(h.rootRect,{width:430,height:838});p.onResize();const fresh=h.rootMeasures.splice(0);
 for(const f of first)f();assert.equal(p._layoutSize,null);assert.equal(p._canvas,null);
 const writes=h.writes();h.fault.layout=true;for(const f of fresh)f();assert.equal(p._layoutSize.height,838);assert.equal(p._canvas,null);const late=h.layouts.splice(0);p.onHide();for(const f of late)f();assert.equal(p._layoutSize,null);assert.equal(p._canvas,null);
 // onHide may settle time; only late measurement callbacks must remain read-only.
 const hiddenWrites=h.writes();for(const f of [...first,...fresh,...late])f();assert.equal(h.writes(),hiddenWrites);assert.ok(hiddenWrites>=writes);
 h.fault.layout=false;h.fault.rootDelay=false;p.onShow();assert.equal(p._layoutSize.height,838);assert.ok(p._canvas);
 h.fault.rootDelay=true;p.onReady();const changing=h.rootMeasures.splice(0);h.viewport.windowHeight=600;
 for(const f of changing)f();assert.equal(p._layoutSize,null);assert.equal(p.data.redesign,false);assert.ok(p._canvas);p.onHide();
});
test('短窗口自动scrollTap：边界容量、安全区及两种字号仍有48格和可见底部操作',async()=>{
 for(const available of [430,455,456,480,503,504])for(const safe of [0,20])for(const large of [false,true]) {
  const h=await harness();h.storage.set(KEY,{large});Object.assign(h.viewport,{windowWidth:320,windowHeight:available+safe,screenTop:94,screenHeight:available+safe+94,safeArea:{bottom:available+94}});const p=h.enter();
  for(const id of [1,5,6]) {
   chooseTown(h,p,id);const fixed=available>=(roadLevel(id).height===5?504:456);assert.equal(p.data.fixedFits,fixed);assert.equal(p.data.scrollTap,!fixed);assert.equal(p.data.fits,true);assert.equal(p.data.safe,safe);assert.equal(p.data.large,large);
   assert.equal(p.data.taskParts.join(''),p.data.task);assert.ok(buttons(templates.road,p.data).some(b=>b.handler==='material'));assert.ok(buttons(templates.road,p.data).some(b=>b.event.currentTarget.dataset.action==='run'));
   if(!fixed) {
    assert.equal(p.data.width,240);assert.equal(p.data.height,roadLevel(id).height*48);assert.equal(p.data.materialsHeight,48);assert.equal(p.data.dockHeight,48);assert.equal(p.data.scrollViewport,available-152);assert.equal(p._canvas,null);assert.equal(48+p.data.scrollViewport+48+48+8+safe,available+safe);
    const nodes=renderedRoad(p);assert.equal(nodes.filter(n=>n.node.name==='canvas').length,0);assert.ok(nodes.some(n=>n.node.name==='scroll-view'&&value(n.node.attrs.class,n.scope)?.includes('rd-scroll-body')));
    for(const {node}of nodes)assert.equal(node.attrs.catchtouchmove,undefined,'no drag capture installed in short mode');
    assert.equal(nodes.filter(n=>n.node.name==='button'&&n.node.attrs.bindtap==='cell').length,roadPads(p._game).length);
   }
  }p.onHide();
 }
});
test('短窗口L5/L6两份使用真实可见按钮完成，停点反馈滚动仅由事件触发',async()=>{
 for(const id of [5,6]) {
  const h=await harness();h.storage.set(KEY,{large:true});Object.assign(h.viewport,{windowWidth:320,windowHeight:480});const p=h.enter();chooseTown(h,p,id);assert.equal(p.data.scrollTap,true);assert.equal(p._canvas,null);assert.match(p.data.scrollTarget,/rd-task-start/);
  const entry=p.data.scrollTarget;p.paint();h.advance(1);h.pulse();assert.equal(p.data.scrollTarget,entry,'paint and seconds never steal scroll position');
  const cert=townCertificates.levels[id-1];replayTown(h,p,cert.missions[0].certificates[0].actions);assert.equal(p._game.status,'complete');assert.equal(p._game.owner,'grandma');assert.match(p.data.scrollTarget,/rd-map-result/);assert.equal(p.data.motion,true,'short mode never overwrites motion preference');
  const completed=renderedRoad(p);assert.equal(completed.filter(n=>value(n.node.attrs.class,n.scope)?.split(' ').includes('rd-dock')).length,1);assert.equal(completed.filter(n=>value(n.node.attrs.class,n.scope)?.split(' ').includes('rd-completion')).length,1);assert.equal(completed.filter(n=>value(n.node.attrs.class,n.scope)==='rd-materials').length,0);assert.equal(value(completed.find(n=>value(n.node.attrs.class,n.scope)==='rd-scroll-body').node.attrs.style,p.data),`height:${p.data.scrollViewport+48}px`);
  const target=p.data.scrollTarget;p.paint();h.pulse();assert.equal(p.data.scrollTarget,target);h.act(p,'next');assert.match(p.data.scrollTarget,/rd-task-start/);
  replayTown(h,p,cert.continuation.find(c=>c.firstStrategy===0&&c.secondStrategy===1).certificate.actions);assert.equal(p._game.status,'complete');assert.equal(p._game.owner,'rabbit');assert.equal(p.data.completedCount,1);assert.equal(p._canvas,null);p.onHide();
 }
});
test('带正式局面短长模式往返使旧手势/测量失效，帮助选关与真正休息仍保留',async()=>{
 const h=await harness();Object.assign(h.viewport,{windowWidth:375,windowHeight:650});const p=h.enter();h.place(p,'D','SW');const original=plain(p._game);h.fault.delay=true;p.onResize();const oldMeasures=h.measures.splice(0),old=h.credential(p,'action','run');
 h.viewport.windowHeight=430;p.onResize();assert.equal(p.data.scrollTap,true);assert.equal(p._canvas,null);for(const callback of oldMeasures)callback();p.action(old);assert.deepEqual(plain(p._game),original);assert.equal(p._gesture,null);assert.equal(p._rect,null);
 h.fault.delay=false;h.act(p,'tools');assert.ok(buttons(templates.road,p.data).some(b=>b.handler==='cell'));h.act(p,'levels');assert.ok(!buttons(templates.road,p.data).some(b=>b.handler==='material'));h.act(p,'help');h.act(p,'tools');assert.equal(p.data.scrollTap,true);
 p.onHide();p.onShow();assert.deepEqual(plain(p._game),original);assert.equal(p.data.scrollTap,true);h.viewport.windowHeight=650;p.onResize();assert.equal(p.data.scrollTap,false);assert.equal(p._canvas,h.canvas);assert.deepEqual(plain(p._game),original);
 h.viewport.windowHeight=430;p.onResize();h.advance(600001);p.tick();assert.equal(p.data.view,'rest');assert.deepEqual(plain(p._game),original);p.onHide();
});


test('滚动反馈只来自输入和关键停点，普通步进/秒tick不抢滚动，迟到滚动回调拒旧',async()=>{
 const h=await harness();Object.assign(h.viewport,{windowWidth:320,windowHeight:480});const p=h.enter();chooseTown(h,p,5);
 h.place(p,'G','NS');h.act(p,'run');const before=p.data.scrollTarget;const timer=[...h.timeouts.values()][0];assert.ok(timer);h.timeouts.clear();timer();assert.equal(p._game.running,true);assert.equal(p.data.scrollTarget,before,'ordinary moving step never resets scroll');
 h.act(p,'run');assert.equal(p._game.running,false);restartThroughVisibleUI(h,p);h.fault.layout=true;h.tap(p,'material',{kind:'curve'});const late=h.layouts.splice(0);assert.ok(late.length);
 h.viewport.windowHeight=650;p.onResize();const target=p.data.scrollTarget,writes=h.writes();for(const callback of late)callback();assert.equal(p.data.scrollTarget,target);assert.equal(h.writes(),writes);
 h.fault.layout=false;h.viewport.windowHeight=480;p.onResize();assert.equal(p.data.scrollTap,true);const untouched=plain(p._game);p.touchStart({currentTarget:{dataset:{token:p._session,kind:'curve'}},touches:[{identifier:1,x:50,y:50}],changedTouches:[]});assert.equal(p._gesture,null);assert.deepEqual(plain(p._game),untouched);p.onHide();
});
test('240宽仍保留48格点按模式，长中文允许自然换行而不以固定两行裁切',async()=>{
 const h=await harness();h.storage.set(KEY,{large:true});Object.assign(h.viewport,{windowWidth:240,windowHeight:480});const p=h.enter();chooseTown(h,p,6);assert.equal(p.data.scrollTap,true);assert.equal(p.data.width,240);assert.equal(p.data.height,240);assert.ok(buttons(templates.road,p.data).some(b=>b.event.currentTarget.dataset.action==='run'));
 const css=fs.readFileSync(path.join(source,'subpackages/road-delivery/play/play.wxss'),'utf8');assert.match(css,/rd-scroll-body\{display:block;flex:0 0 auto;min-height:0/);assert.match(css,/rd-scroll-tap \.rd-feedback\{height:auto;min-height:56px/);assert.match(css,/rd-scroll-tap \.rd-feedback-copy>text\{white-space:normal/);
 assert.ok((240-16-10)/4>=48);assert.ok((240-24)/2>=28+44+24+6+4+2,'two 22px characters plus preview/count fit material control');p.onHide();
});


test('短模式断口修路/带伞重试/锁格拒绝沿原按钮条件',async()=>{
 const h=await harness();Object.assign(h.viewport,{windowWidth:320,windowHeight:430});const p=h.enter();chooseTown(h,p,5);h.act(p,'run');h.pump(p);assert.equal(p._game.status,'gap');assert.equal(p.data.mustRetry,false);assert.match(p.data.scrollTarget,/rd-map-result/);
 h.place(p,'G','NS');assert.equal(p.data.feedbackStatus,'ready');h.act(p,'run');const step=[...h.timeouts.values()][0];h.timeouts.clear();step();h.flush(p);h.act(p,'run');const locked=plain(p._game);h.pad(p,'G');assert.equal(p.data.selected,null);assert.deepEqual(plain(p._game),locked);assert.match(p.data.feedback,/车下的路/);restartThroughVisibleUI(h,p);assert.deepEqual(plain(p._game.tiles),locked.tiles);
 const cert=townCertificates.levels[4].missions[0].certificates[0].actions;h.act(p,'tools');h.act(p,'reset-level');let picked=false;
 for(const action of cert){if(action.type==='step')continue;if(action.type==='place')h.place(p,action.pad,action.road);else if(action.type==='remove'||action.type==='rotate'){h.pad(p,action.pad);h.act(p,action.type);}else{h.act(p,action.type);if(action.type==='run')h.pump(p);}if(p._game.status==='pickup'){picked=true;break;}}
 assert.equal(picked,true);assert.equal(p._game.owner,'car');const roads=plain(p._game.tiles);restartThroughVisibleUI(h,p);assert.equal(p._game.owner,'rabbit');assert.deepEqual(plain(p._game.tiles),roads);assert.match(p.data.scrollTarget,/rd-map-result/);p.onHide();
});

test('三动作底栏保留运行暂停，工具重试唯一可达且选关无动作',async()=>{
 const h=await harness(),p=h.enter();
 const actions=()=>buttons(templates.road,p.data,[],true).filter(b=>b.handler==='action').map(b=>b.event.currentTarget.dataset.action);
 assert.deepEqual(actions(),['tools','rotate','remove','run']);
 h.act(p,'run');assert.equal(p._game.running,true);h.act(p,'run');assert.equal(p._game.running,false);
 h.act(p,'tools');assert.equal(actions().filter(a=>a==='restart').length,1);
 const desc=renderedRoad(p).find(e=>e.node.attrs.class==='rd-retry-help');assert.ok(desc);
 h.act(p,'restart');assert.match(p.data.feedback,/车已回站/);assert.equal(p.data.tools,true);
 h.act(p,'levels');assert.ok(!actions().some(a=>['run','restart','rotate','remove'].includes(a)));p.onHide();
});


test('素材在行车中加载只登记就绪，不取消 RAF 或丢失下一步；释放后拒绝旧回调', async () => {
 const h=await harness(),p=h.enter(), images=[...h.images];
 h.tap(p,'action','run'); const drive=[...h.timeouts.values()];h.timeouts.clear();for(const callback of drive)callback();
 assert.equal(p.data.busy,true); const rafs=[...h.rafs.keys()], generation=p._drawGen, game=plain(p._game);
 for(const image of images) image.onload();
 assert.deepEqual([...h.rafs.keys()],rafs); assert.equal(p._drawGen,generation); assert.deepEqual(plain(p._game),game);
 assert.equal(p._art,null); assert.ok(p._pendingArt);
 h.pump(p); assert.ok(!p.data.busy); assert.ok(p._art || p._pendingArt);
 const stale=h.images.map(i=>i.onload);p.onHide(); const stopped=p._drawGen;
 for(const callback of stale) callback();
 assert.equal(p._drawGen,stopped);assert.equal(p._art,null);assert.equal(p._pendingArt,null);assert.equal(p._canvas,null);
});
test('单素材错误仍可试走，旧画布素材完成不替换新画布资源',async()=>{
 const h=await harness(),p=h.enter(),old=h.images.map(i=>i.onload);
 p.onResize();const fresh=h.images.slice(old.length);
 for(const callback of old)callback();assert.equal(p._art,null);
 fresh[0].onerror();for(const image of fresh.slice(1))image.onload();
 assert.equal(p.data.canvasError,false);assert.ok(p._art.grandma);assert.equal(p._art.rabbit,undefined);
 h.act(p,'run');h.pump(p);assert.notEqual(p._game.status,'ready');p.onHide();
});


test('真实取伞交接进行中素材就绪不切换握点，交接结束后再启用且只完成一次',async()=>{
 const h=await harness(),p=h.enter();h.place(p,'D','SW');h.place(p,'C','NE');h.tap(p,'action','run');
 for(let n=0;n<20&&p._game.owner==='rabbit';n++){
  const pending=[...h.timeouts.values()];h.timeouts.clear();for(const callback of pending)callback();
  if(p._game.owner==='car')break;h.flush(p);
 }
 assert.equal(p._game.owner,'car');assert.equal(p._game.status,'pickup');assert.equal(p.data.busy,true);
 const frames=[...h.rafs.keys()],draw=p._drawGen,game=plain(p._game);
 for(const image of h.images)image.onload();
 assert.deepEqual([...h.rafs.keys()],frames);assert.equal(p._drawGen,draw);assert.equal(p._art,null);assert.ok(p._pendingArt);assert.deepEqual(plain(p._game),game);
 h.flush(p);assert.ok(p._art);assert.equal(p._pendingArt,null);assert.deepEqual(plain(p._game),game);assert.equal(h.timeouts.size,0);p.onHide();
});


test('240/300短标题与301宽标题同源显示真实持伞人，resize不改关卡与所有者',async()=>{
 const h=await harness();Object.assign(h.viewport,{windowWidth:240,windowHeight:536});const p=h.enter();p.setData({large:true});
 const check=(owner,short,full)=>{assert.equal(p._game.owner,owner);assert.equal(p.data.ownerShortText,short);assert.equal(p.data.ownerText,full);};
 assert.equal(p.data.narrowHeader,true);check('rabbit','小兔持伞','伞在小兔手里');
 h.place(p,'D','SW');h.place(p,'C','NE');h.act(p,'run');h.pump(p);check('car','车载伞','伞在车斗里');
 const saved=plain(p._game);for(const width of [300,301,375,240]){h.viewport.windowWidth=width;p.onResize();h.flush(p);assert.equal(p.data.narrowHeader,width<=300);assert.deepEqual(plain(p._game),saved);check('car','车载伞','伞在车斗里');}
 h.pad(p,'C');h.pad(p,'B');h.act(p,'rotate');h.act(p,'rotate');h.act(p,'run');h.pump(p);check('grandma','奶奶持伞','伞在奶奶手里');
 h.act(p,'tools');assert.equal(p.data.narrowHeader,true);check('grandma','奶奶持伞','伞在奶奶手里');p.onHide();
});

test('R5真实模板仅在R2且品牌有空间时显示艺术标题，旧布局与非游戏视图回退', async()=>{
 for(const [width,height]of [[240,600],[300,600],[301,600],[359,804],[360,602],[360,603],[375,603],[430,804]])for(const large of [false,true]){
  const h=await harness();Object.assign(h.viewport,{windowWidth:width,windowHeight:height});h.storage.set(KEY,{large});const p=h.enter();
  const visible=c=>renderedRoad(p).some(({node})=>String(node.attrs.class||'').split(' ').includes(c));
  const expected=width>=360&&height>=603;
  assert.equal(visible('rd-brand-row'),expected,`${width}×${height} / large=${large}`);
  assert.equal(visible('rd-level-short'),width<=300);assert.equal(visible('rd-brand'),!expected&&width>300);
  if(expected){p.setData({brandArt:false});assert.equal(visible('rd-brand-row'),false);assert.equal(visible('rd-brand'),true);p.setData({brandArt:true});}
  for(const view of ['prepare','rest']){p.setData({view});assert.equal(visible('rd-brand-row'),false);}
  p.onHide();
 }
});

test('安静休息真实模板移除环境和秒数，状态来自当前局，退出仍走原token路径',async()=>{
 const h=await harness(),p=h.enter();h.place(p,'D','SW');const saved=plain(p._game);h.advance(11*60000);h.pulse();
 assert.equal(p.data.view,'rest');assert.equal(p.data.restHasGame,true);assert.ok(p.data.restSeconds>0);
 const visible=c=>renderedRoad(p).some(({node})=>String(node.attrs.class||'').split(' ').includes(c));
 assert.equal(visible('rd-environment'),false);assert.equal(visible('rd-rest-current'),true);assert.equal(visible('rd-rest-no-game'),false);
 assert.doesNotMatch(fs.readFileSync(path.join(source,'subpackages/road-delivery/play/play.wxml'),'utf8'),/restSeconds/);
 const exits=buttons(templates.road,p.data).filter(b=>b.handler==='home');assert.equal(exits.length,2);for(const e of exits)assert.equal(e.event.currentTarget.dataset.token,p.data.token);
 assert.deepEqual(plain(p._game),saved);h.advance(10*60000);h.pulse();assert.equal(p.data.view,'play');assert.equal(visible('rd-environment'),true);assert.equal(visible('rd-rest-current'),false);assert.deepEqual(plain(p._game),saved);
 h.advance(11*60000);h.pulse();h.tap(p,'home');p.onUnload();
 // A cold app starts without the in-memory preparation flag but retains its real rest deadline.
 const cold=await harness();cold.advance(32*60000);cold.storage.set(KEY,structuredClone(h.storage.get(KEY)));const fresh=cold.enter();assert.equal(fresh.data.view,'rest');assert.equal(fresh.data.restHasGame,false);
 assert.ok(renderedRoad(fresh).some(({node})=>node.attrs.class==='rd-rest-state rd-rest-no-game'));fresh.onHide();
});
