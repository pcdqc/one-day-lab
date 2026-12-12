import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { build } from "esbuild";
import { join } from "node:path";
function kidsEvent(page, data = {}) {
  return { currentTarget: { dataset: { taskToken: page.data.taskToken, taskIndex: page.data.index, taskId: page.data.task?.id, ...data } } };
}
function quizEvent(page, data = {}) {
  return { currentTarget: { dataset: { quizToken: page.data.quizToken, quizIndex: page.data.qi, quizId: page.data.question?.id, ...data } } };
}
function motionEvent(page, data = {}) {
  return { currentTarget: { dataset: { motionToken: page.data.motionToken, ...data } } };
}
function motionDo(page, action, data = {}) {
  const find = () => visibleTeamButtons(page).find(b => b.handler === 'motionAction' && b.dataset.action === action
    && Object.entries(data).every(([k,v]) => String(b.dataset[k]) === String(v)));
  let button = find();
  if (!button && action !== 'options') {
    const toggle = visibleTeamButtons(page).find(b => b.dataset.action === 'options');
    if (toggle && !page.data.motionOptionsOpen) { page.motionAction({currentTarget:{dataset:toggle.dataset}}); button = find(); }
  }
  // Negative handler probes remain possible, but do not invent panel credentials.
  page.motionAction(button ? {currentTarget:{dataset:button.dataset}} : motionEvent(page, {action,...data}));
}
const pageTemplates=new Map();
// Evaluate only the template subset used by these source files, in memory.
// This tests bindings and condition/loop scope, not native layout or rendering.
function templateElements(page, pageName) {
  if (!pageTemplates.has(pageName)) {
    const template={children:[]},stack=[template];
    const xml=readFileSync(join(root,`miniprogram/src/pages/family-${pageName}/family-${pageName}.wxml`),'utf8');let offset=0;
    const text=s=>{if(s)stack.at(-1).children.push({name:'#text',value:s});};
    for(const match of xml.matchAll(/{{[\s\S]*?}}|<\/?[A-Za-z][\w-]*(?=[\s/>])(?:[^>"']|"[^"]*"|'[^']*')*>/g)) {
      const tag=match[0];text(xml.slice(offset,match.index));offset=match.index+tag.length;
      if(tag.startsWith('{{')){text(tag);continue;}
      const name=tag.match(/^<\/?([\w-]+)/)[1];
      if(tag.startsWith('</')){assert.equal(stack.pop()?.name,name);continue;}
      const attrs=Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));
      if(/\bwx:else(?=[\s/>])/.test(tag))attrs['wx:else']=true;
      const node={name,attrs,children:[]};stack.at(-1).children.push(node);
      assert.ok(name!=='button'||!stack.some(n=>n.name==='button'),'按钮不能嵌套');
      if(!tag.endsWith('/>'))stack.push(node);
    }
    text(xml.slice(offset));
    assert.equal(stack.length,1);
    pageTemplates.set(pageName,template);
  }
  const value=(text,scope)=>typeof text==='string'&&text.startsWith('{{')&&text.endsWith('}}')
    ? Function('scope','with(scope){return ('+text.slice(2,-2)+')}')(scope) : text;
  const interpolate=(text,scope)=>text.replace(/{{[\s\S]*?}}/g,s=>String(value(s,scope)??''));
  function walk(nodes,scope) {
    let matched=false;const result=[];
    for(const node of nodes) {
      if(node.name==='#text'){result.push({name:'#text',text:interpolate(node.value,scope),children:[]});continue;}
      const a=node.attrs;
      if('wx:if'in a) { matched=!!value(a['wx:if'],scope);if(!matched)continue; }
      else if('wx:elif'in a) { if(matched)continue;matched=!!value(a['wx:elif'],scope);if(!matched)continue; }
      else if('wx:else'in a) { if(matched)continue;matched=true; }
      else matched=false;
      const rows=a['wx:for']?value(a['wx:for'],scope):[null];
      for(let i=0;i<rows.length;i++) {
        const local=a['wx:for']?{...scope,[a['wx:for-index']??'index']:i,[a['wx:for-item']??'item']:rows[i]}:scope;
        const dataset={};for(const [key,text]of Object.entries(a))if(key.startsWith('data-'))dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=value(text,local);
        const children=walk(node.children,local);
        result.push({name:node.name,handler:value(a.catchtap??a.bindtap,local),dataset,disabled:!!value(a.disabled,local),attrs:a,
          className:interpolate(a.class??'',local),ariaLabel:interpolate(a['aria-label']??'',local),style:interpolate(a.style??'',local),touchHandlers:Object.fromEntries(['start','move','end','cancel'].map(k=>[k,interpolate(a['catchtouch'+k]??'',local)])),text:children.map(n=>n.text).join(''),children});
      }
    }
    return result;
  }
  const flatten=nodes=>nodes.flatMap(n=>[n,...flatten(n.children)]);
  return flatten(walk(pageTemplates.get(pageName).children,page.data));
}
function visibleTeamButtons(page) {
  const buttons=templateElements(page,'team').filter(n=>n.name==='button');
  return page.data.motionDemo?buttons.filter(b=>b.dataset.action==='close-demo'):buttons;
}
function kitchenEvent(page, data = {}) { return kidsEvent(page, { demoRun: page.data.kitchenDemoRun, ...data }); }
function kitchenDo(page, action, data = {}) { page.kitchenAction(kitchenEvent(page, { action, ...data })); }
function gardenEvent(page,data={}){return {currentTarget:{dataset:{gardenToken:page.data.gardenToken,...data}}};}
function gardenDo(page,action,data={}){page.gardenAction(gardenEvent(page,{action,...data}));}
function fillKitchen(page) {
  for (const guest of [...page.data.kitchenGuests]) {
    for (const snack of guest.plate) kitchenDo(page, 'remove', { guest: guest.id, food: snack.food });
    kitchenDo(page, 'select', { guest: guest.id });
    for (const snack of guest.order) kitchenDo(page, 'add', { guest: guest.id, food: snack.food });
  }
}
function serveKitchen(page) {
  for (const guest of ['rabbit','bear']) if (page.data.kitchen.receipts[guest] !== 'received') {
    kitchenDo(page,'select',{guest});kitchenDo(page,'serveGuest',{guest});
  }
}
const root = new URL("..", import.meta.url).pathname;
function snackDo(h, page, action, extra = {}) {
  h.render();
  const button=templateElements(page,'snack-shop').find(n=>n.name==='button' && n.dataset.action===action && Object.entries(extra).every(([k,v])=>String(n.dataset[k])===String(v)));
  assert.ok(button&&!button.disabled,`${action} 必须取自当前已渲染的可用按钮`);
  page[button.handler]({currentTarget:{dataset:button.dataset}});
  return {currentTarget:{dataset:button.dataset}};
}
function finishSnackMash(h, page) {
  while(page.data.shop.phase==='making'){
    h.render();
    const button=templateElements(page,'snack-shop').find(n=>n.name==='button'&&n.dataset.action==='press');
    assert.ok(button&&!button.disabled,'制作中必须有可操作的未压水果');
    page.snackAction({currentTarget:{dataset:button.dataset}});
  }
}
const version = JSON.parse(readFileSync(new URL("../miniprogram/src/lib/family-publication.json", import.meta.url))).catalog.version;
function storyEvent(page, id) {
  return { currentTarget: { dataset: { id, session: page.data.storySession, turn: page.data.storyTurn } } };
}
function completeCoop(team, event) {
  if (team.data.task.id === "c1") {
    for (const p of team.data.plates) team.moveSnack(event({ index: p.id, action: "give" }));
    team.checkSnack();
  } else if (team.data.task.id === "c4") {
    motionDo(team,"pick",{move:"clap"}); motionDo(team,"pick",{move:"wave"}); motionDo(team,"confirm");
  } else if (["c5", "c6"].includes(team.data.task.id)) {
    team.pickFind(event({id:"square"})); team.showFind(); team.confirmFind(event({outcome:"found"}));
  } else team.choose(event({ index: team.data.task.answer }));
}
function harness(extraUnits = [], contentVersion) {
  const storage = new Map(),
    navigation = [];
  let current;
  let timerId = 0;
  const timers = new Map();
  const rendered = [];
  const viewport = { top: 0, resets: 0, selector: "" };
  const render = () => { while (rendered.length) rendered.shift()(); };
  const files = new Map();
  const faults = { copy: false, save: false, unlink: false };
  const audios = [], audioOptions = [], interruptions = new Set();
  const fs = {
    accessSync(path) { if (!files.has(path)) throw Error("Missing"); },
    statSync(path) { this.accessSync(path); return { size: files.get(path), isFile: () => true }; },
    copyFileSync(from, to) { if (faults.copy) throw Error("Full"); this.accessSync(from); files.set(to, files.get(from)); },
    unlinkSync(path) { if (faults.unlink) throw Error("Busy"); files.delete(path); },
  };
  const wx = {
    setInnerAudioOption: option => { audioOptions.push(option); if (faults.audioOption) option.fail(); },
    createInnerAudioContext: () => {
      if (faults.audio) throw Error("Audio unavailable");
      const context = { src: "", autoplay: false, loop: false, obeyMuteSwitch: true, volume: 1, plays: 0, stops: 0, destroyed: false,
        play() { this.plays++; }, stop() { this.stops++; }, destroy() { this.destroyed = true; }, onError(fn) { this.error = fn; } };
      audios.push(context); return context;
    },
    onAudioInterruptionBegin: listener => interruptions.add(listener),
    offAudioInterruptionBegin: listener => interruptions.delete(listener),
    env: { USER_DATA_PATH: "/local" },
    getFileSystemManager: () => fs,
    canIUse: () => true,
    getStorageSync: (k) => storage.get(k),
    setStorageSync: (k, v) => { if (faults.save) throw Error("Storage full"); storage.set(k, structuredClone(v)); },
    removeStorageSync: (k) => storage.delete(k),
    navigateTo: ({ url }) => navigation.push(url),
    navigateBack: () => navigation.push("back"),
    reLaunch: ({ url }) => navigation.push(url),
    showToast: () => {},
    showModal: ({ success }) => success?.({ confirm: true }),
    setClipboardData: () => {},
    pageScrollTo: ({ scrollTop, selector }) => { if (scrollTop !== undefined) viewport.top = scrollTop; viewport.selector = selector ?? ""; viewport.resets++; },
    request: () => {
      throw Error("Must remain offline");
    },
  };
  const event = (d) => ({ currentTarget: { dataset: d } });
  // One VM and one family module per mini-program runtime. Page bundles keep
  // their own lexical scope while all imports resolve to this cached instance.
  const publicationPlugins = extraUnits.length || contentVersion !== undefined ? [{ name: "test-only-expanded-publication", setup(b) {
    b.onLoad({ filter: /family-publication\.json$/ }, ({ path }) => {
      const publication = JSON.parse(readFileSync(path, "utf8"));
      if (contentVersion !== undefined) publication.catalog.version = contentVersion;
      publication.catalog.units.push(...extraUnits.map(id => ({ ...publication.catalog.units[0], id })));
      return { contents: JSON.stringify(publication), loader: "json" };
    });
  } }] : [];
  let family;
  const context = vm.createContext({
    wx,
    Page: (p) => {
      current = {
        ...p,
        data: structuredClone(p.data),
        setData(v, complete) {
          Object.assign(this.data, v);
          if (complete) rendered.push(complete);
        },
      };
    },
    setInterval: (fn) => { const id = ++timerId; timers.set(id, fn); return id; },
    clearInterval: (id) => timers.delete(id),
    Date,
  });
  function evaluate(code) {
    const module = { exports: {} };
    vm.runInContext('(function(require,module,exports){' + code + '\n})', context)(specifier => {
      assert.equal(specifier, 'shared:family', 'Only the shared family runtime may be external');
      assert.ok(family, 'Shared runtime must be initialized before Page evaluation');
      return family;
    }, module, module.exports);
    return module.exports;
  }
  let familyReady;
  async function sharedFamily() {
    familyReady ??= (async () => {
      const result = await build({
        entryPoints: [join(root, 'miniprogram/src/lib/family.ts')], bundle: true,
        platform: 'browser', format: 'cjs', write: false,
        define: { __FAMILY_REVIEWED__: 'false' }, plugins: publicationPlugins,
      });
      family = evaluate(result.outputFiles[0].text);
    })();
    await familyReady;
  }
  async function page(n) {
    await sharedFamily();
    const file = join(root, `miniprogram/src/pages/family-${n}/family-${n}.ts`);
    const result = await build({
      entryPoints: [file], bundle: true, platform: 'browser', format: 'cjs', write: false,
      define: { __FAMILY_REVIEWED__: 'false' },
      plugins: [...publicationPlugins, { name: 'shared-family-runtime', setup(b) {
        b.onResolve({ filter: /(?:^|\/)family\.ts$/ }, () => ({ path: 'shared:family', external: true }));
      } }],
    });
    evaluate(result.outputFiles[0].text);
    return current;
  }
  return { page, storage, navigation, event, timers, viewport, render, files, faults, audios, audioOptions, interruptions, wx };
}

test("儿童游戏切换场景后从顶部开始，提示和重试保留当前视野", async () => {
  const { page, storage, event, viewport, render } = harness();
  const home = await page("home");
  home.onLoad(); home.adult();  home.kids(); home.confirmPlay();
  const kids = await page("kids");
  kids.onLoad(); kids.onShow(); render();
  for (const game of ["kitchen", "train", "garden"]) {
    viewport.top = 360;
    kids.begin(game, 3, 17);
    assert.equal(viewport.top, 360, "等待新场景完成渲染再归位");
    render(); assert.equal(viewport.top, 0, "从菜单进入任何游戏均看到题目开头");
    for (let i = 0; i < 5; i++) {
      viewport.top = 180;
      kids.help(); kids.demo(); kids.advanceDemo(); kids.closeDemo();
      if (game === "kitchen") kids.serve(kidsEvent(kids));
      else kids.choose(kidsEvent(kids,{ value: kids.data.task.options.find(o => o !== kids.data.task.answer) }));
      render(); assert.equal(viewport.top, 180, "提示、示范和错误反馈不抢滚动位置");
      if (game === "kitchen") {
        while (kids.data.count < kids.data.task.target) kids.add(kidsEvent(kids));
        kids.serve(kidsEvent(kids));
      } else kids.choose(kidsEvent(kids,{ value: kids.data.task.answer }));
      render(); assert.equal(viewport.top, 180, "成功反馈仍停留在当前操作处");
      kids.next(kidsEvent(kids)); render(); assert.equal(viewport.top, 0, "下一题或完成页回到顶部");
    }
    assert.equal(kids.data.view, "done");
    viewport.top = 220;
    kids.menu(); render(); assert.equal(viewport.top, 0, "返回菜单可见导航及难度选择");
  }
  kids.begin("garden", 1, 17); render(); viewport.top = 190;
  const state = storage.get("family-play:v1");
  state.budget = { used: 600000, active: null, restUntil: Date.now() + 600000 };
  storage.set("family-play:v1", state);
  kids.clock(); render();
  assert.equal(kids.data.view, "rest"); assert.equal(viewport.top, 0);
  const resets = viewport.resets;
  viewport.top = 40; kids.clock(); render();
  assert.equal(viewport.resets, resets, "休息计时不反复重置视野");
  assert.equal(viewport.top, 40);
  state.budget = { used: 0, active: null, restUntil: 0 };
  storage.set("family-play:v1", state);
  kids.clock(); render();
  assert.equal(kids.data.view, "menu"); assert.equal(viewport.top, 0);
  kids.onHide();
});

test("family pages complete caregiver, child and cooperative paths offline without leaking profile in shares", async () => {
  const { page, storage, navigation, event } = harness();
  const home = await page("home");
  home.onLoad();
  home.kids();
  assert.equal(home.data.mode, "prepare");
  home.confirmPlay();
  assert.match(navigation.at(-1), /family-kids/);
  home.adult();
  const mine = await page("mine"); mine.onShow();
  mine.chooseRole(event({ id: "grandparent" }));
  assert.equal(home.data.state.large, false, "角色选择不覆盖字号");
  home.large();
  mine.chooseAge(event({ id: "preschool" }));

  assert.match(navigation.at(-1), /family-adult/);
  assert.equal(storage.get("family-play:v1").large, true);
  const adult = await page("adult");
  adult.onShow();
  assert.equal(adult.data.ageIndex,2,"选择器打开时定位到当前3–6岁，而不是第一项");
  const library = JSON.parse(readFileSync(join(root, "content/family/library.json")));
  assert.deepEqual(Array.from(adult.data.units, u => u.id).sort(),
    library.questions.filter(q => q.age === "preschool").map(q => q.runtimeId).sort(), "分龄工具箱展示该年龄的全部题目");
  adult.quiz();
  assert.equal(adult.data.quiz.length, 4, "内容增长不改变每次四题的练习长度");
  for (let i = 0; i < 4; i++) {
    const q = adult.data.question;
    adult.answer(quizEvent(adult, { id: q.options.find((o) => o.id !== q.answer).id }));
    assert.equal(adult.data.correct, false);
    adult.answer(quizEvent(adult, { id: q.answer }));
    adult.nextQuestion(quizEvent(adult));
  }
  assert.equal(adult.data.view, "quiz-end");
  assert.equal(adult.data.firstRight, 0);
  adult.home();
  adult.openStory(event({ id: "blocks" }));
  adult.card(storyEvent(adult, adult.data.cards[0].id));
  const turn = adult.data.run.turn;
  adult.card(storyEvent(adult, adult.data.cards[0].id));
  assert.equal(
    adult.data.run.turn,
    turn,
    "double click cannot skip the feedback",
  );
  const resumed = await page("adult");
  resumed.onShow();
  resumed.openStory(event({ id: "blocks" }));
  assert.equal(resumed.data.run.turn, 1);
  for (let i = 1; i < 4; i++) {
    resumed.card(storyEvent(resumed, resumed.data.cards[0].id));
    resumed.nextScene(storyEvent(resumed));
  }
  assert.equal(resumed.data.view, "story-end");
  assert.equal(resumed.data.run.log.length, 4);
  for (const game of ["kitchen", "train", "garden"]) {
    const kids = await page("kids");
    kids.onLoad();
    kids.onShow();
    kids.begin(game, 1, 17);
    for (let i = 0; i < 5; i++) {
      const t = kids.data.task;
      kids.help();
      assert.equal(kids.data.hint, true);
      kids.demo();
      assert.equal(kids.data.demo, true);
      kids.closeDemo();
      if (game === "kitchen") {
        kids.serve(kidsEvent(kids));
        assert.equal(kids.data.correct, false);
        for (let n = 0; n < t.target; n++) kids.add(kidsEvent(kids));
        kids.serve(kidsEvent(kids));
      } else {
        kids.choose(kidsEvent(kids,{ value: t.options.find((o) => o !== t.answer) }));
        assert.equal(kids.data.hint, true);
        kids.choose(kidsEvent(kids,{ value: t.answer }));
      }
      assert.equal(kids.data.correct, true);
      kids.next(kidsEvent(kids));
    }
    assert.equal(kids.data.view, "done");
    const share = kids.onShareAppMessage();
    assert.match(share.path, new RegExp(`${version}\\.${game}\\.1\\.17$`));
    assert.doesNotMatch(
      share.path,
      /grandparent|preschool|score|name|favorites/,
    );
    kids.onHide();
  }
  const team = await page("team");
  team.onShow();
  for (const mission of team.data.missions) {
    team.select(event({ id: mission.id }));
    for (let i = 0; i < 2; i++) {
      assert.equal(team.data.view, "handoff");
      team.start();
      completeCoop(team, event);
      team.next(motionEvent(team));
    }
    assert.equal(team.data.view, "done");
  }
  team.onHide();
  const s = storage.get("family-play:v1");
  s.budget = { used: 600000, active: null, restUntil: Date.now() + 600000 };
  storage.set("family-play:v1", s);
  const rested = await page("kids");
  rested.onLoad();
  rested.onShow();
  assert.equal(rested.data.view, "rest");
  rested.start(event({ game: "kitchen" }));
  assert.equal(rested.data.view, "rest");
  rested.onHide();
  mine.clear();
  assert.equal(storage.has("family-play:v1"), false);
  const invited = await page("kids");
  invited.onLoad({ challenge: `${version}.train.2.17` });
  invited.onShow();
  assert.match(navigation.at(-1), new RegExp(`prepare=1&destination=kids&challenge=${version}\\.train\\.2\\.17$`));
  const setup = await page("home");
  setup.onLoad({ gate: "1", challenge: `${version}.train.2.17` });
  setup.confirmPlay();
  assert.match(
    navigation.at(-1),
    new RegExp(`family-kids/family-kids\\?challenge=${version}\\.train\\.2\\.17$`),
  );
});


test("示范使用当前任务且不代答；重播、退出、后台与休息会清理计时器", async () => {
  const { page, storage, event, timers } = harness();
  const home = await page("home");
  home.onLoad(); home.adult();  home.kids(); home.confirmPlay();
  for (const game of ["kitchen", "train", "garden"]) {
    const kids = await page("kids");
    kids.onLoad(); kids.onShow(); kids.begin(game, 3, 17);
    if (game === "kitchen") kids.add(kidsEvent(kids));
    const before = { count: kids.data.count, plate: [...kids.data.plate], index: kids.data.index };
    const stickers = JSON.stringify(storage.get("family-play:v1").stickers);
    kids.demo();
    const firstTimer = kids._demoTimer;
    kids.demo();
    assert.equal(timers.has(firstTimer), false, "重播不积累计时器");
    const demoTimer = kids._demoTimer;
    for (let n = 0; n < 12 && timers.has(demoTimer); n++) timers.get(demoTimer)();
    assert.equal(kids.data.demoFinished, true);
    assert.equal(timers.has(demoTimer), false, "示范结束自动停止");
    assert.equal(kids.data.correct, false);
    assert.equal(kids.data.count, before.count);
    assert.deepEqual([...kids.data.plate], before.plate);
    assert.equal(kids.data.index, before.index);
    assert.equal(JSON.stringify(storage.get("family-play:v1").stickers), stickers);
    kids.serve(kidsEvent(kids)); kids.add(kidsEvent(kids)); kids.choose(kidsEvent(kids,{value:kids.data.task.answer})); kids.next(kidsEvent(kids));
    assert.equal(kids.data.correct, false, "示范中不接受底层游戏操作");
    assert.equal(kids.data.count, before.count);
    kids.closeDemo();
    if (game === "kitchen") {
      while (kids.data.count < kids.data.task.target) kids.add(kidsEvent(kids));
      kids.serve(kidsEvent(kids));
    } else kids.choose(kidsEvent(kids,{value:kids.data.task.answer}));
    assert.equal(kids.data.correct, true, "关闭示范后可以自行完成");
    kids.next(kidsEvent(kids));
    kids.demo(); const hiddenTimer = kids._demoTimer;
    kids.onHide();
    assert.equal(kids.data.demo, false);
    assert.equal(timers.has(hiddenTimer), false);
    kids.onShow(); kids.demo(); const menuTimer = kids._demoTimer;
    kids.menu(); assert.equal(timers.has(menuTimer), false);
    kids.begin(game, 3, 17); kids.demo(); const restTimer = kids._demoTimer;
    const state = storage.get("family-play:v1");
    state.budget = { used: 600000, active: null, restUntil: Date.now() + 600000 };
    storage.set("family-play:v1", state); kids.clock();
    assert.equal(kids.data.view, "rest");
    assert.equal(kids.data.demo, false);
    assert.equal(timers.has(restTimer), false);
    kids.onUnload();
    state.budget = { used: 0, active: null, restUntil: 0 };
    storage.set("family-play:v1", state);
  }
  assert.equal(timers.size, 0);
});

test("火车三难度的试接选择在帮助、示范与后台保持，换选和下一题仍走原判定", async () => {
  const { page, storage, event, timers } = harness();
  const home = await page("home");
  home.onLoad(); home.kids(); home.confirmPlay();
  const kids = await page("kids");
  kids.onLoad(); kids.onShow();
  for (const level of [1, 2, 3]) {
    kids.begin("train", level, 17);
    for (let index = 0; index < 5; index++) {
      assert.equal(kids.data.picked, "");
      assert.equal(kids.data.correct, false);
      assert.equal(kids.data.task.gapIndex, (level === 1 ? [4, 3, 2, 3, 4] : [6, 4, 5, 3, 5])[index]);
      assert.equal(kids.data.task.visual[kids.data.task.gapIndex], "");
      assert.equal(kids.data.task.visual.length, level === 1 ? 5 : 7);
      const task = JSON.stringify(kids.data.task);
      const stickers = JSON.stringify(storage.get("family-play:v1").stickers);
      const wrong = kids.data.task.options.filter(value => value !== kids.data.task.answer);
      kids.choose(kidsEvent(kids,{ value: wrong[0] }));
      assert.equal(kids.data.picked, wrong[0]);
      assert.equal(kids.data.correct, false);
      kids.help();
      assert.equal(kids.data.picked, wrong[0]);
      kids.next(kidsEvent(kids));
      assert.equal(kids.data.index, index, "错选不推进");
      {
        kids.demo(); const old = timers.get(kids._demoTimer);
        old(); kids.demo(); old();
        assert.equal(kids.data.demoStep, 0);
        const tick = timers.get(kids._demoTimer);
        tick(); tick();
        kids.choose(kidsEvent(kids,{ value: kids.data.task.answer }));
        assert.equal(kids.data.picked, wrong[0], "示范及底层点击不覆盖孩子的尝试");
        assert.equal(kids.data.correct, false);
        kids.closeDemo(); old();
        assert.equal(kids.data.picked, wrong[0]);
        kids.onHide();
        kids.choose(kidsEvent(kids,{ value: kids.data.task.answer }));
        kids.onShow();
        assert.equal(kids.data.picked, wrong[0], "未到休息的前后台往返保留尝试");
        assert.equal(kids.data.correct, false);
      }
      kids.choose(kidsEvent(kids,{ value: wrong[1] }));
      assert.equal(kids.data.picked, wrong[1]);
      assert.equal(kids.data.correct, false);
      assert.equal(JSON.stringify(kids.data.task), task, "尝试不改变参照、选项或答案");
      assert.equal(JSON.stringify(storage.get("family-play:v1").stickers), stickers);
      kids.choose(kidsEvent(kids,{ value: kids.data.task.answer }));
      assert.equal(kids.data.picked, kids.data.task.answer);
      assert.equal(kids.data.correct, true);
      kids.choose(kidsEvent(kids,{ value: wrong[0] }));
      assert.equal(kids.data.picked, kids.data.task.answer, "成功后仍锁定原结果");
      kids.next(kidsEvent(kids));
    }
    assert.equal(kids.data.view, "done");
    assert.deepEqual(storage.get("family-play:v1").stickers, ["train"]);
    kids.menu(); kids.begin("train", level, 17);
    kids.choose(kidsEvent(kids,{ value: kids.data.task.options.find(value => value !== kids.data.task.answer) }));
    kids.menu(); kids.begin("kitchen", level, 17);
    assert.equal(kids.data.picked, "");
    kids.menu(); kids.begin("garden", level, 17);
    assert.equal(kids.data.picked, "");
    kids.menu(); kids.begin("train", level, 17);
    assert.equal(kids.data.index, 0); assert.equal(kids.data.picked, "");
  }
  kids.home(); kids.onUnload();
  assert.equal(timers.size, 0);
});

test("新内容版本火车同题经过首次准备和再次分享保持全题，旧版邀请明确失效", async () => {
  const nextVersion = 38, oldVersion = 37;
  const query = url => Object.fromEntries(new URL(url, "https://test.invalid").searchParams);
  for (const level of [1, 2, 3]) {
    const sender = harness([], nextVersion), receiver = harness([], nextVersion);
    const home = await sender.page("home"); home.onLoad(); home.kids(); home.confirmPlay();
    const first = await sender.page("kids"); first.onLoad(); first.onShow(); first.begin("train", level, 17);
    for (let i = 0; i < 5; i++) { first.choose(kidsEvent(first,{ value: first.data.task.answer })); first.next(kidsEvent(first)); }
    assert.equal(first.data.view,"done");
    const invite = first.onShareAppMessage().path;
    assert.equal(invite, `/pages/family-kids/family-kids?challenge=${nextVersion}.train.${level}.17`);
    first.onHide();
    const waiting = await receiver.page("kids"); waiting.onLoad(query(invite)); waiting.onShow();
    const preparation = query(receiver.navigation.at(-1));
    assert.equal(preparation.challenge, `${nextVersion}.train.${level}.17`);
    const setup = await receiver.page("home"); setup.onLoad(preparation); setup.confirmPlay();
    const forwarded = query(receiver.navigation.at(-1));
    assert.equal(forwarded.challenge, preparation.challenge);
    const second = await receiver.page("kids"); second.onLoad(forwarded); second.onShow(); second.invited();
    assert.equal(JSON.stringify(second.data.tasks), JSON.stringify(first.data.tasks));
    for (let i = 0; i < 5; i++) { second.choose(kidsEvent(second,{ value: second.data.task.answer })); second.next(kidsEvent(second)); }
    assert.equal(second.data.view,"done");
    assert.equal(second.onShareAppMessage().path, invite); second.onHide();
    const expired = await receiver.page("kids"); expired.onLoad({ challenge: `${oldVersion}.train.${level}.17` }); expired.onShow();
    assert.equal(expired.data.invite, null); assert.match(expired.data.inviteMessage, /已失效/);
    expired.start(receiver.event({ game: "train" })); assert.equal(expired.data.view, "game"); expired.onHide();
    // The parser contract is unchanged; this does not execute a legacy generator or prove external delivery history.
    const older = harness([], oldVersion), oldPage = await older.page("kids"); oldPage.onLoad(query(invite));
    assert.equal(oldPage.data.invite, null); assert.match(oldPage.data.inviteMessage, /已失效/);
  }
});

test("点击准备支持所有入口，知识年龄不再锁住游戏，取消和旧状态迁移正确", async () => {
  for (const destination of ["kids", "team"]) {
    const { page, storage, navigation, event } = harness();
    const home = await page("home"); home.onLoad(); home[destination]();
    assert.equal(home.data.mode, "prepare");
    home.confirmPlay();
    assert.match(navigation.at(-1), new RegExp(`family-${destination}/family-${destination}$`));
    for (const age of ["baby", "toddler", "preschool", "primary", "junior", "teen", "adult"]) {
      const mine = await page("mine"); mine.onShow(); mine.chooseAge(event({ id: age }));
      home.back(); home[destination]();
      assert.match(navigation.at(-1), new RegExp(`family-${destination}$`));
      const game = await page(destination); game.onLoad?.();
      const count = navigation.length; game.onShow();
      assert.equal(navigation.length, count, "浏览其他年龄不再触发游戏门"); game.onHide();
    }
    assert.equal(storage.get("family-play:v1").age, "adult", "游戏不修改大人知识年龄");
  }
  for (const raw of [
    { ready: true, age: "preschool", expected: true },
    { ready: true, age: "invalid", expected: false },
    { ready: true, age: "baby", expected: false },
    { ready: true, age: "preschool", playReady: false, expected: false },
    { ready: true, age: "preschool", playReady: true, expected: true },
    ...[null, "false", 0, {}, undefined].map(playReady => ({
      ready: true, age: "preschool", playReady, expected: false,
    })),
  ]) {
    for (const kind of ["kids", "team"]) {
    const { page, storage, navigation } = harness();
    storage.set("family-play:v1", raw);
    const game = await page(kind); game.onLoad?.(); game.onShow();
    assert.equal(navigation.length === 0, raw.expected, `${kind}: ${String(raw.playReady)}`);
    game.onHide();
    if (!raw.expected) assert.notEqual(storage.get("family-play:v1").playReady, true);
    }
  }
  const { page, storage, navigation } = harness();
  for (const kind of ["kids", "team"]) {
    const target = await page(kind); target.onLoad?.(); target.onShow();
    assert.match(navigation.at(-1), new RegExp(`prepare=1&destination=${kind}$`));
  }
  const home = await page("home");
  home.onLoad({ prepare: "1", destination: "kids", challenge: `${version}.train.2.17` });
  const budget = { used: 600000, active: null, restUntil: Date.now() + 600000 };
  storage.set("family-play:v1", { budget });
  home.confirmPlay();
  assert.match(navigation.at(-1), new RegExp(`challenge=${version}\\.train\\.2\\.17$`));
  assert.deepEqual(storage.get("family-play:v1").budget, budget);
  const rested = await page("kids"); rested.onLoad(); rested.onShow();
  assert.equal(rested.data.view, "rest"); rested.onHide();
  home.back(); home.adult();
  assert.match(navigation.at(-1), /family-adult$/);
  home.onLoad({ prepare: "1", destination: "kids", challenge: "invalid" });
  home.confirmPlay(); assert.doesNotMatch(navigation.at(-1), /challenge=/);
});

test("知识答案明确，内部依据往返保留答案及剧情，错误资料可返回", async () => {
  const { page, navigation, event, viewport, render } = harness();
  const home = await page("home"); home.onLoad(); home.adult();
  const adult = await page("adult"); adult.onShow(); adult.quiz();
  adult.answer(quizEvent(adult, {id:adult.data.question.options.find(o => o.id !== adult.data.question.answer).id}));
  render(); assert.equal(viewport.selector, "#quiz-feedback", "答题后显示答案开头");
  const snapshot = structuredClone(adult.data);
  const answer = adult.data.question.options.find(o => o.id === adult.data.question.answer);
  assert.equal(adult.data.answerText, answer.text); assert.equal(adult.data.answerReason, answer.feedback);
  adult.quizEvidence(quizEvent(adult,{unit:adult.data.question.id})); assert.match(navigation.at(-1), /family-evidence.*unit=/);
  const evidence = await page("evidence"); evidence.onLoad({unit:adult.data.question.id}); evidence.onShow();
  assert.equal(evidence.data.units[0].answerText, answer.text);
  assert.equal(evidence.data.units[0].claim, adult.data.question.claim);
  assert.deepEqual([...evidence.data.units[0].sources.map(s=>s.id)].sort(), [...adult.data.question.sourceIds].sort());
  evidence.back(); adult.onShow();
  for (const key of ["qi", "picked", "pickedText", "correct", "feedback", "question"]) assert.deepEqual(structuredClone(adult.data[key]), snapshot[key]);
  adult.home(); adult.openStory(event({id:"blocks"})); adult.card(storyEvent(adult,adult.data.cards[0].id));
  const run = structuredClone(adult.data.run), feedback = adult.data.pending;
  adult.evidence(event({story:adult.data.story.id}));
  evidence.onLoad({story:adult.data.story.id}); evidence.onShow();
  assert.equal(evidence.data.story, true);
  assert.deepEqual([...evidence.data.units.map(u=>u.id)], [...adult.data.story.unitIds]);
  evidence.back(); adult.onShow(); assert.deepEqual(structuredClone(adult.data.run), run); assert.equal(adult.data.pending, feedback);
  evidence.onLoad({unit:"missing"}); assert.equal(evidence.data.units.length, 0); evidence.back();
  assert.equal(navigation.at(-1), "back");
});


test("依据例题和出处分别按条目展开，往返保持，重新载入收起且所有边界常显", async () => {
  const { page, event } = harness();
  const home = await page("home"); home.onLoad(); home.adult();
  const evidence = await page("evidence"); evidence.onLoad({story:"door"}); evidence.onShow();
  const before = structuredClone(evidence.data.units);
  const unit = evidence.data.units[0], source = unit.sources[0];
  assert.ok(before.filter(u => u.sources.some(s => s.id === source.id)).length > 1, "用例必须含跨题共享来源");
  assert.ok(source.claimLocator && source.access && source.locator);
  assert.ok(before.every(u => u.sources.every(s => !s.expanded)));
  assert.ok(before.every(u => !u.answerExpanded));
  evidence.toggleAnswer(event({token:evidence.data.token,unit:unit.id})); evidence.onShow();
  for (const u of evidence.data.units) assert.equal(u.answerExpanded, u.id === unit.id);
  evidence.toggleAnswer(event({token:evidence.data.token,unit:"missing"}));
  assert.equal(evidence.data.units[0].answerExpanded, true);
  assert.ok(evidence.data.units.every(u => u.sources.every(s => !s.expanded)), "展开答案不展开出处");
  evidence.toggleAnswer(event({token:evidence.data.token,unit:unit.id}));
  assert.deepEqual(structuredClone(evidence.data.units), before, "收起例题不修改正文");
  evidence.toggleSource(event({token:evidence.data.token,unit:unit.id, source:source.id})); evidence.onShow();
  for (const u of evidence.data.units) for (const s of u.sources) {
    assert.equal(s.expanded, u.id === unit.id && s.id === source.id, "相同来源在另一情境中不跟着展开");
  }
  const expanded = structuredClone(evidence.data.units);
  evidence.toggleSource(event({token:evidence.data.token,unit:"missing", source:source.id}));
  evidence.toggleSource(event({token:evidence.data.token,unit:unit.id, source:"missing"}));
  assert.deepEqual(structuredClone(evidence.data.units), expanded);
  evidence.toggleSource(event({token:evidence.data.token,unit:unit.id, source:source.id}));
  assert.deepEqual(structuredClone(evidence.data.units), before, "展开收起不改正文与边界");
  evidence.toggleSource(event({token:evidence.data.token,unit:unit.id, source:source.id}));
  evidence.toggleAnswer(event({token:evidence.data.token,unit:unit.id}));
  evidence.onLoad({unit:unit.id});
  assert.equal(evidence.data.units[0].answerExpanded, false);
  assert.ok(evidence.data.units[0].sources.every(s => !s.expanded));
  const template = readFileSync(join(root, "miniprogram/src/pages/family-evidence/family-evidence.wxml"), "utf8");
  const detail = template.match(/<view wx:if="\{\{source.expanded\}\}"[\s\S]*?<\/view>\s*<\/view>/)?.[0];
  const answerDetail = template.match(/<view wx:if="\{\{unit.answerExpanded\}\}"[^\n]+/)?.[0];
  assert.ok(answerDetail);
  assert.ok(detail, "出处详情有独立展开容器");
  for (const field of ["unit.boundary", "source.claimBoundary", "source.boundary"]) {
    assert.ok(template.includes(`{{${field}}}`));
    assert.ok(!detail.includes(`{{${field}}}`), `${field}不能折叠`);
    assert.ok(!answerDetail.includes(`{{${field}}}`), `${field}不受例题开关影响`);
  }
});

test("照护者头像只在本机保存，替换/重启/缺失/失败/移除可恢复且字号独立", async () => {
  const { page, storage, files, faults, event } = harness();
  const mine = await page("mine"); mine.onShow();
  assert.equal(mine.data.avatar, "");
  mine.large(); assert.equal(mine.data.state.large, true);
  mine.chooseRole(event({ id: "parent" }));
  assert.equal(mine.data.state.large, true, "换照护者不覆盖字号偏好");
  mine.chooseAvatar({ detail: {} }); assert.equal(files.size, 0, "取消没有文件或头像写入");
  files.set("/temp/a", 42); files.set("/temp/b", 64);
  mine.chooseAvatar({ detail: { avatarUrl: "/temp/a" } });
  const first = mine.data.avatar; assert.match(first, /^\/local\/family-caregiver-avatar-/);
  const again = await page("mine"); again.onShow();
  assert.equal(again.data.avatar, first, "重建页面后读取持久文件");
  faults.copy = true;
  mine.chooseAvatar({ detail: { avatarUrl: "/temp/b" } }); assert.equal(mine.data.avatar, first);
  faults.copy = false; faults.save = true;
  mine.chooseAvatar({ detail: { avatarUrl: "/temp/b" } });
  assert.equal(files.has(first), true); assert.equal([...files.keys()].filter(k => k.startsWith("/local/")).length, 1);
  faults.save = false;
  mine.chooseAvatar({ detail: { avatarUrl: "/temp/b" } });
  const second = mine.data.avatar; assert.notEqual(second, first); assert.equal(files.has(first), false);
  mine.learning(); const adult = await page("adult"); adult.onShow(); assert.equal(adult.data.avatar, second);
  adult.toggleLarge(); assert.equal(adult.data.large, false);
  mine.onShow(); assert.equal(mine.data.state.large, false);
  files.delete(second); mine.onShow(); assert.equal(mine.data.avatar, "", "丢失文件使用默认头像");
  mine.chooseAvatar({ detail: { avatarUrl: "https://example.com/portrait.png" } });
  assert.equal(mine.data.avatar, "", "不下载外链图片");
  mine.chooseAvatar({ detail: { avatarUrl: "/temp/a" } });
  faults.unlink = true; mine.removeAvatar(); assert.notEqual(mine.data.avatar, "");
  faults.unlink = false; mine.removeAvatar(); assert.equal(mine.data.avatar, "");
  assert.equal([...files.keys()].filter(k => k.startsWith("/local/")).length, 0);
  mine.chooseAvatar({ detail: { avatarUrl: "/temp/a" } });
  files.set("/local/unrelated.png", 11);
  mine.clear(); assert.equal(mine.data.avatar, "");
  assert.equal(storage.has("family-avatar:v1"), false); assert.equal(storage.has("family-play:v1"), false);
  assert.equal(files.has("/local/unrelated.png"), true, "仅清理头像拥有的文件");
  assert.equal([...files.keys()].filter(k => k.includes("family-caregiver-avatar")).length, 0);
});


test("首页直接学习、底部我的独立设置、切页取消邀请、收藏直达", async () => {
  const { page, storage, navigation } = harness();
  const home = await page("home"); home.onLoad(); home.onShow(); home.adult();
  assert.match(navigation.at(-1), /family-adult$/);
  assert.equal(home.data.mode, "role", "不再进入强制设置向导");
  const mine = await page("mine"); mine.onShow();
  assert.equal(mine.data.state.ready, true);
  home.onLoad({ prepare: "1", destination: "kids", challenge: `${version}.train.2.17` });
  home.onHide(); home.onShow();
  assert.equal(home.data.mode, "role"); assert.equal(home.data.challenge, "");
  home.kids(); home.confirmPlay(); assert.doesNotMatch(navigation.at(-1), /challenge=/);
  storage.set("family-play:v1", { ...storage.get("family-play:v1"), favorites: ["k01"] });
  mine.onShow(); assert.equal(mine.data.favorites, 1); mine.favorites();
  assert.match(navigation.at(-1), /favorites=1$/);
  const adult = await page("adult"); adult.onLoad({ favorites: "1" }); adult.onShow();
  assert.equal(adult.data.view, "tools"); assert.equal(adult.data.onlyFavorites, true);
  assert.equal(adult.data.toolUnits[0].id, "k01", "我的收藏能读取其他年龄的收藏");
  const app = JSON.parse(readFileSync(join(root, "miniprogram/src/app.json")));
  assert.deepEqual(app.tabBar.list.map(t => t.text), ["首页", "我的"]);
  assert.equal(app.tabBar.list.some(t => t.pagePath.includes("kids")), false);
});

test('扩库后收藏不再截断到28条，旧收藏、去重和无效ID过滤同时保留', async () => {
  const extra = Array.from({length: 10}, (_, i) => `fixture-extra-${i}`);
  const {page,storage}=harness(extra);
  const publication=JSON.parse(readFileSync(new URL('../miniprogram/src/lib/family-publication.json',import.meta.url)));
  const ids=[...publication.catalog.units.map(u=>u.id),...extra];
  storage.set('family-play:v1',{favorites:[...ids,ids[0],'unknown'],age:'preschool'});
  const mine=await page('mine');mine.onShow();
  assert.equal(mine.data.favorites,ids.length);
  assert.deepEqual(Array.from(mine.data.state.favorites),ids);
});

test("工具箱能练指定情境，错选/依据往返保留题目，返回保留全龄收藏筛选", async () => {
  const {page, storage, event, navigation, render, viewport} = harness();
  const home=await page('home'); home.onLoad(); home.adult();
  const state=storage.get('family-play:v1');
  state.age='preschool'; state.favorites=['q-guided-blank','q-example-start'];
  storage.set('family-play:v1',state);
  const adult=await page('adult'); adult.onLoad({favorites:'1'}); adult.onShow();
  assert.equal(adult.data.toolUnits.length,2);
  adult.practiceUnit(event({id:'unknown'})); assert.equal(adult.data.view,'tools');
  adult.practiceUnit(event({id:'q-guided-blank'})); render();
  assert.equal(adult.data.quiz.length,1); assert.equal(adult.data.question.id,'q-guided-blank');
  assert.equal(adult.data.age,'preschool','跨年龄收藏练习不暗改用户偏好');
  adult.answer(quizEvent(adult, {id:'b'})); render();
  assert.equal(adult.data.correct,false); assert.equal(adult.data.attempted,true);
  adult.retryQuestion(quizEvent(adult)); assert.equal(viewport.selector,"#quiz-options"); assert.equal(adult.data.qi,0);
  adult.quizEvidence(quizEvent(adult,{unit:'q-guided-blank'})); assert.match(navigation.at(-1),/unit=q-guided-blank/);
  adult.onShow(); assert.equal(adult.data.picked,'b'); assert.equal(adult.data.question.id,'q-guided-blank');
  adult.answer(quizEvent(adult, {id:'a'})); adult.nextQuestion(quizEvent(adult)); render();
  assert.equal(adult.data.view,'quiz-end'); assert.equal(adult.data.firstRight,0);
  assert.equal(adult.data.reviewItems[0].id,'q-guided-blank');
  assert.equal(adult.data.reviewItems[0].ageLabel,adult.data.ages.find(a=>a.id==='junior').label,'跨龄收藏回顾按原题标年龄');
  adult.back(); render(); assert.equal(adult.data.view,'tools'); assert.equal(adult.data.onlyFavorites,true);
  assert.equal(adult.data.allFavoriteAges,true); assert.equal(adult.data.toolUnits.length,2);
  adult.practiceUnit(event({id:'q-example-start'})); assert.deepEqual(JSON.parse(JSON.stringify(adult.data.reviewItems)),[],'指定单题也清空旧回顾'); adult.back(); render();
  assert.equal(adult.data.view,'tools','未答题也能退出');
  adult.home(); adult.quiz(); render();
  assert.equal(adult.data.quizOrigin,'home'); assert.equal(adult.data.quiz.length,4);
  assert.ok(adult.data.quiz.every(q=>q.age==='preschool'));
  adult.back(); assert.equal(adult.data.view,'home'); assert.equal(viewport.top,0);
});

test("错选后可继续或重选，退出后迟到操作无效", async () => {
  const {page,event,render,viewport}=harness();
  const home=await page('home');home.onLoad();home.adult();
  const adult=await page('adult');adult.onShow();adult.quiz();render();
  adult.nextQuestion(quizEvent(adult));assert.equal(adult.data.qi,0);
  const first=adult.data.question;
  const wrong=first.options.find(o=>o.id!==first.answer);
  adult.answer(quizEvent(adult, {id:wrong.id}));render();
  assert.equal(adult.data.pickedText,wrong.text);
  adult.retryQuestion(quizEvent(adult));assert.equal(viewport.selector,'#quiz-options');
  assert.equal(adult.data.attempted,true);assert.equal(adult.data.firstRight,0);
  adult.nextQuestion(quizEvent(adult));render();assert.equal(adult.data.qi,1);assert.equal(adult.data.pickedText,'');
  adult.nextQuestion(quizEvent(adult));assert.equal(adult.data.qi,1,'连续继续不跳过未答题');
  adult.answer(quizEvent(adult, {id:adult.data.question.options.find(o=>o.id!==adult.data.question.answer).id}));
  adult.answer(quizEvent(adult, {id:adult.data.question.answer}));assert.equal(adult.data.firstRight,0);
  adult.nextQuestion(quizEvent(adult));assert.equal(adult.data.qi,2);
  adult.answer(quizEvent(adult, {id:adult.data.question.answer}));assert.equal(adult.data.firstRight,1);
  adult.back();const snapshot=structuredClone(adult.data);
  adult.nextQuestion(quizEvent(adult));adult.retryQuestion(quizEvent(adult));adult.answer(quizEvent(adult, {id:'a'}));
  assert.deepEqual(structuredClone(adult.data),snapshot);
  const markup=readFileSync(join(root,'miniprogram/src/pages/family-adult/family-adult.wxml'),'utf8');
  assert.match(markup,/wx:if="{{picked}}" class="primary"[^>]*bindtap="nextQuestion"/);
  assert.match(markup,/你的选择：{{pickedText}}/);assert.match(markup,/bindtap="retryQuestion"/);
});

test("练习回顾保留同一知识三种条件的原建议，依据往返和新轮清空正确", async () => {
  const {page,event,render,navigation}=harness();
  const home=await page('home');home.onLoad();home.adult();
  const adult=await page('adult');adult.onShow();adult.changeAge({detail:{value:3}});
  const expected={
    'quantity-larger-unknown':'小林比8张多3张，8＋3＝11张',
    'quantity-smaller-unknown':'小林比11张少3张，11－3＝8张',
    'quantity-difference-unknown':'先对应8张，多出3张，11－8＝3张',
  };
  adult.data.units=adult.data.units.filter(u=>Object.hasOwn(expected,u.id));
  assert.equal(adult.data.units.length,3);
  assert.ok(adult.data.units.every(u=>u.knowledgeId==='k16'));
  adult.quiz();render();const original=JSON.parse(JSON.stringify(adult.data.quiz));
  for(let index=0;index<3;index++){
    const unit=adult.data.question;
    assert.deepEqual(JSON.parse(JSON.stringify(unit)),original[index],'答题中原Unit保持');
    assert.deepEqual(JSON.parse(JSON.stringify(adult.data.reviewItems??[])),[],'未完成前不带入回顾列表');
    if(index<2)adult.answer(quizEvent(adult, {id:unit.options.find(o=>o.id!==unit.answer).id}));
    if(index!==1)adult.answer(quizEvent(adult, {id:unit.answer}));
    adult.nextQuestion(quizEvent(adult));render();
  }
  assert.equal(adult.data.view,'quiz-end');assert.equal(adult.data.firstRight,1);assert.equal(adult.data.missed.length,2);
  assert.ok(Array.isArray(adult.data.reviewItems),'结束回顾应有独立的逐题内容');
  assert.equal(adult.data.reviewItems.length,3);
  assert.equal(new Set(adult.data.reviewItems.map(item=>item.answerText)).size,3,'同一知识不能以相同通用action替代不同原答案');
  assert.deepEqual(JSON.parse(JSON.stringify(adult.data.quiz)),original,'原队列不混入回顾派生字段');
  const review=JSON.parse(JSON.stringify(adult.data.reviewItems));
  for(let index=0;index<3;index++){
    const item=adult.data.reviewItems[index],unit=original[index];
    assert.equal(item.id,unit.id);assert.equal(item.title,unit.title);assert.equal(item.question,unit.question);
    assert.equal(item.answerText,expected[unit.id]);assert.equal(item.boundary,unit.boundary);
    assert.equal(item.ageLabel,adult.data.ages.find(a=>a.id===unit.age).label);
    assert.notEqual(item.answerText,unit.action);
    const before=navigation.length;
    adult.reviewEvidence(event({unit:'unknown'}));adult.reviewEvidence(event({unit:'q-guided-blank'}));
    assert.equal(navigation.length,before,'回顾范围外的依据请求拒绝');
    adult.reviewEvidence(event({unit:item.id}));assert.match(navigation.at(-1),new RegExp('unit='+item.id+'$'));
    adult.onHide();const hidden=navigation.length;adult.reviewEvidence(event({unit:item.id}));assert.equal(navigation.length,hidden);
    const evidence=await page('evidence');evidence.onLoad({unit:item.id});evidence.onShow();
    assert.equal(evidence.data.units[0].question,unit.question);evidence.back();adult.onShow();
    adult.toggleLarge();render();assert.equal(adult.data.view,'quiz-end');
    assert.deepEqual(JSON.parse(JSON.stringify(adult.data.reviewItems)),review);
  }
  adult.back();const left=navigation.length;adult.reviewEvidence(event({unit:review[0].id}));assert.equal(navigation.length,left);
  adult.quiz();assert.deepEqual(JSON.parse(JSON.stringify(adult.data.reviewItems)),[],'新轮清除上一轮建议');
  assert.ok(adult.data.quiz.every(u=>!Object.hasOwn(u,'answerText')&&!Object.hasOwn(u,'methodAnswer')));
  const markup=readFileSync(join(root,'miniprogram/src/pages/family-adult/family-adult.wxml'),'utf8');
  const recap=markup.split(`<block wx:elif="{{view==='quiz-end'}}">`)[1].split(`<block wx:elif="{{view==='story'}}">`)[0];
  for(const field of ['reviewItems','item.ageLabel','item.question','item.answerText','item.boundary'])assert.ok(recap.includes('{{'+field+'}}'));
  assert.doesNotMatch(recap,/item.action/);assert.match(recap,/bindtap="reviewEvidence"/);
});

test("练习回顾缺失原答案时明确不可用，仍保留情境边界和依据", async () => {
  const {page,event,render,navigation}=harness();const home=await page('home');home.onLoad();home.adult();
  const adult=await page('adult');adult.onShow();adult.changeAge({detail:{value:3}});
  const unit=adult.data.units.find(u=>u.id==='k16');assert.ok(unit.action);
  adult.data.units=[{...unit,answer:'not-an-option'}]; // Test-only in-memory damage, never changes the library.
  adult.quiz();adult.answer(quizEvent(adult, {id:adult.data.question.options[0].id}));adult.nextQuestion(quizEvent(adult));render();
  assert.equal(adult.data.view,'quiz-end');assert.ok(Array.isArray(adult.data.reviewItems));
  const item=adult.data.reviewItems[0];assert.equal(item.answerText,'');assert.equal(item.question,unit.question);assert.equal(item.boundary,unit.boundary);
  adult.reviewEvidence(event({unit:unit.id}));assert.match(navigation.at(-1),/unit=k16$/);
  const markup=readFileSync(join(root,'miniprogram/src/pages/family-adult/family-adult.wxml'),'utf8');
  const recap=markup.split(`<block wx:elif="{{view==='quiz-end'}}">`)[1].split(`<block wx:elif="{{view==='story'}}">`)[0];
  assert.match(recap,/wx:if="{{item.answerText}}"/);assert.match(recap,/wx:else[^>]*>本题建议暂不可用，请查看依据。/);assert.doesNotMatch(recap,/item.action/);
});

test("自由搭建可编辑重复单位，有限开车且旧回调不会改写新作品", async () => {
  const { page, event, storage, timers, viewport, render } = harness();
  const home = await page("home"); home.onLoad(); home.kids(); home.confirmPlay();
  const kids = await page("kids"); kids.onLoad(); kids.onShow();
  kids.begin("train", 2, 17);
  const invite = kids.onShareAppMessage().path;
  kids.setData({view:"done",shareReady:true}); viewport.top=500;
  kids.openMaker(); render();
  assert.equal(viewport.top,0); assert.equal(kids.data.shareReady,false);
  assert.doesNotMatch(kids.onShareAppMessage().path,/challenge/);
  kids.makerAdd(event({value:"invalid"})); kids.runMaker();
  assert.equal(kids.data.makerPattern.length,0); assert.equal(kids._makerTimer,null);
  kids.makerAdd(event({value:"●"})); kids.runMaker(); assert.equal(kids._makerTimer,null);
  kids.makerAdd(event({value:"▲"})); kids.runMaker();
  const first = timers.get(kids._makerTimer);
  first(); assert.deepEqual(JSON.parse(JSON.stringify(kids.data.makerGroups)),[["●"]]);
  kids.stopMaker();
  assert.deepEqual(Array.from(kids.data.makerPattern),["●","▲"],"中途停止仍保留完整单位供静态显示");
  kids.makerAdd(event({value:"■"}));
  assert.equal(kids.data.makerPlaying,false); assert.equal(kids.data.makerGroups.length,0);
  kids.runMaker(); const second=timers.get(kids._makerTimer);
  first(); assert.equal(kids.data.makerCount,0,"已取消回调不污染后来运行");
  for(let n=0;n<9;n++)second();
  assert.deepEqual(JSON.parse(JSON.stringify(kids.data.makerGroups)),Array(3).fill(["●","▲","■"]));
  assert.equal(kids._makerTimer,null); assert.equal(kids.data.makerPlaying,false);
  second(); assert.equal(kids.data.makerCount,9);
  kids.makerAdd(event({value:"●"})); assert.equal(kids.data.makerPattern.length,3);
  kids.makerUndo(); assert.deepEqual(Array.from(kids.data.makerPattern),["●","▲"]);
  kids.runMaker(); const two=timers.get(kids._makerTimer);
  for(let n=0;n<6;n++)two();
  assert.deepEqual(JSON.parse(JSON.stringify(kids.data.makerGroups)),Array(3).fill(["●","▲"]));
  assert.deepEqual(storage.get("family-play:v1").stickers,[],"自由搭建不增加奖励或能力评分");
  kids.makerReset(); assert.equal(kids.data.makerPattern.length,0); assert.equal(kids.data.makerGroups.length,0);
  kids.menu(); kids.begin("train",2,17); assert.equal(kids.onShareAppMessage().path,invite);
  kids.onUnload(); assert.equal(timers.size,0);
});

test("搭建示范不代答，后台停动画，编辑和静态观察均受累计休息约束", async () => {
  const { page,event,storage,timers }=harness();
  const home=await page("home"); home.onLoad(); home.kids(); home.confirmPlay();
  const kids=await page("kids"); kids.onLoad(); kids.onShow(); kids.openMaker();
  kids.makerAdd(event({value:"●"})); kids.makerAdd(event({value:"●"}));
  kids.runMaker(); const old=timers.get(kids._makerTimer);
  kids.demo(); assert.equal(kids._makerTimer,null);
  kids.makerReset(); kids.makerUndo(); kids.makerAdd(event({value:"▲"}));
  assert.deepEqual(Array.from(kids.data.makerPattern),["●","●"],"示范浮层不接受底层编辑");
  const demo=timers.get(kids._demoTimer); for(let n=0;n<3;n++)demo();
  assert.equal(kids.data.demoFinished,true); assert.equal(kids._demoTimer,null);
  assert.deepEqual(Array.from(kids.data.makerPattern),["●","●"]);
  old(); assert.equal(kids.data.makerCount,0);
  kids.closeDemo(); kids.demo(); demo();
  assert.equal(kids.data.demoStep,0,"已取消示范回调不会推进重播");
  kids.closeDemo(); kids.runMaker(); const hidden=timers.get(kids._makerTimer); hidden();
  kids.onHide(); assert.equal(timers.size,0); hidden(); assert.equal(kids.data.makerCount,1);
  kids.onShow(); assert.equal(kids.data.makerPlaying,false); assert.equal(kids._makerTimer,null);
  assert.notEqual(storage.get("family-play:v1").budget.active,null,"静态观察也计入活动时间");
  kids.runMaker(); const pending=timers.get(kids._makerTimer); kids.demo();
  const s=storage.get("family-play:v1"); s.limit=5; s.budget={used:299999,active:Date.now()-2000,restUntil:0}; storage.set("family-play:v1",s);
  kids.clock(); assert.equal(kids.data.view,"rest"); assert.equal(kids.data.demo,false);
  assert.equal(kids._makerTimer,null); assert.equal(kids._demoTimer,null);
  pending(); kids.openMaker(); kids.runMaker(); assert.equal(kids.data.view,"rest");
  kids.menu(); assert.equal(kids.data.view,"rest");
  kids.onHide(); kids.onShow(); assert.equal(kids.data.view,"rest");
  kids.onUnload(); assert.equal(timers.size,0);
});


test("共读主题选择保持当前值且确认原年龄不会跳回婴儿组", async () => {
  const {page,event}=harness();
  const home=await page("home"); home.onLoad(); home.adult();
  const adult=await page("adult"); adult.onShow();
  adult.changeAge({detail:{value:2}});
  adult.changeAge({detail:{value:adult.data.ageIndex}});
  assert.equal(adult.data.age,"preschool");
  adult.tools();
  adult.filterTopic({detail:{value:adult.data.topics.indexOf("亲子共读")}});
  assert.equal(adult.data.topics[adult.data.topicIndex],"亲子共读");
  assert.equal(adult.data.toolUnits.length,8);
  adult.practiceUnit(event({id:"q-reading-silent"})); adult.back();
  assert.equal(adult.data.topics[adult.data.topicIndex],"亲子共读");
  adult.filterFavorites(); assert.equal(adult.data.topicIndex,0);
  adult.changeAge({detail:{value:3}}); assert.equal(adult.data.ageIndex,3);
});

test("合作活动可直接选择，错误后换活动清空状态，双步骤角色及去重记录正确", async () => {
  const {page,event,storage,viewport,render}=harness();
  const home=await page("home"); home.onLoad(); home.kids(); home.confirmPlay();
  const team=await page("team"); team.onShow();
  assert.equal(team.data.view,"menu");
  team.start(); team.next(motionEvent(team)); team.select(event({id:"missing"}));
  assert.equal(team.data.view,"menu");
  for(const [id,ids,roles] of [["find",["c5","c6"],["一起","一起"]],["motion",["c3","c4"],["孩子","大人"]],["snack",["c1","c2"],["孩子","大人"]],["snack",["c1","c2"],["孩子","大人"]]]) {
    viewport.top=300; team.select(event({id})); render();
    assert.equal(viewport.top,0);
    for(let step=0;step<2;step++) {
      assert.equal(team.data.view,"handoff");
      assert.equal(team.data.task.id,ids[step]); assert.equal(team.data.task.turn,roles[step]);
      assert.equal(team.data.correct,false); assert.equal(team.data.feedback,"");
      team.choose(event({index:team.data.task.answer})); team.next(motionEvent(team));
      assert.equal(team.data.view,"handoff","交接页不能代答或跳步");
      team.start();
      team.choose(event({index:-1})); team.choose(event({index:999}));
      assert.equal(team.data.correct,false);
      completeCoop(team,event);
      assert.equal(team.data.correct,true);
      team.next(motionEvent(team)); team.next(motionEvent(team));
    }
    assert.equal(team.data.view,"done");
    assert.equal(storage.get("family-play:v1").budget.active,null);
  }
  assert.equal(storage.get("family-play:v1").stickers.filter(s=>s==="team").length,1);
  team.select(event({id:"snack"})); team.start(); team.checkSnack();
  assert.equal(team.data.correct,false); assert.ok(team.data.feedback);
  team.menu(); assert.equal(storage.get("family-play:v1").budget.active,null);
  team.select(event({id:"motion"}));
  assert.equal(team.data.task.id,"c3"); assert.equal(team.data.feedback,"");
  assert.equal(team.data.index,0); team.onUnload();
});

test("合作交接与反馈计时，换活动及边界点击不能绕过休息，后台暂停", async () => {
  for(const action of ["start","choose","next","select","menu","moveSnack","checkSnack","hintSnack","resetSnack","motionAction"]) {
    const {page,event,storage,timers,render,viewport}=harness();
    const home=await page("home"); home.onLoad(); home.kids(); home.confirmPlay();
    const team=await page("team"); team.onShow(); team.select(event({id:"snack"}));
    assert.notEqual(storage.get("family-play:v1").budget.active,null);
    if(action!=="start") { team.start(); completeCoop(team,event); }
    assert.notEqual(storage.get("family-play:v1").budget.active,null,"正确反馈仍计时");
    const s=storage.get("family-play:v1"); s.limit=5; s.budget={used:299999,active:Date.now()-2000,restUntil:0}; storage.set("family-play:v1",s);
    viewport.top=300;
    team[action](event({id:"find",index:1,action:"give"})); render();
    assert.equal(team.data.rest,true,action); assert.equal(viewport.top,0);
    team.select(event({id:"motion"})); team.start(); team.next(motionEvent(team));
    assert.equal(team.data.rest,true); assert.equal(storage.get("family-play:v1").stickers.length,0);
    team.onHide(); assert.equal(timers.size,0); assert.equal(storage.get("family-play:v1").budget.active,null);
    team.onShow(); assert.equal(team.data.rest,true);
    const rested=storage.get("family-play:v1"); rested.budget={used:0,active:null,restUntil:Date.now()-1}; storage.set("family-play:v1",rested);
    team.clock(); assert.equal(team.data.rest,false); assert.equal(team.data.view,"menu");
    team.select(event({id:"find"})); team.onHide();
    assert.equal(storage.get("family-play:v1").budget.active,null);
    team.onShow(); assert.notEqual(storage.get("family-play:v1").budget.active,null);
    team.home(); assert.equal(storage.get("family-play:v1").budget.active,null);
    team.onUnload(); assert.equal(timers.size,0);
  }
});

test("合作分点心保留数量、允许取回重试，提示不代答且不能绕过交接", async () => {
  const {page,event,storage,render,viewport}=harness();
  const home=await page("home"); home.onLoad(); home.kids(); home.confirmPlay();
  const team=await page("team"); team.onShow(); team.select(event({id:"snack"}));
  const counts=()=>Array.from(team.data.plates,p=>p.count);
  const conserved=()=>assert.equal(team.data.remaining+counts().reduce((a,b)=>a+b,0),3);
  const move=(index,action="give")=>{team.moveSnack(event({index,action})); conserved();};
  move(0); team.checkSnack(); team.hintSnack(); team.resetSnack();
  assert.deepEqual(counts(),[0,0,0]); assert.equal(team.data.snackHint,false);
  team.start(); render(); viewport.top=90;
  team.choose(event({index:1})); team.next(motionEvent(team));
  assert.equal(team.data.correct,false,"旧数量答案不能跳过分配操作");
  for(const index of [-1,3,0.5,"",null,undefined,"0x0"]) move(index);
  move(0,"invalid"); move(0,"take"); assert.deepEqual(counts(),[0,0,0]);
  team.checkSnack(); assert.match(team.data.feedback,/还有苹果/);
  move("0"); move(0); move(1); assert.deepEqual(counts(),[2,1,0]);
  move(2); assert.match(team.data.feedback,/篮子空/); assert.deepEqual(counts(),[2,1,0]);
  team.checkSnack(); assert.equal(team.data.correct,false); assert.match(team.data.feedback,/空盘子/);
  team.hintSnack(); assert.equal(team.data.snackHint,true); assert.deepEqual(counts(),[2,1,0]);
  team.hintSnack(); assert.equal(team.data.snackHint,false);
  move(0,"take"); assert.equal(team.data.remaining,1); assert.equal(team.data.feedback,"");
  move(2); team.checkSnack(); assert.equal(team.data.correct,true); assert.deepEqual(counts(),[1,1,1]);
  move(0,"take"); assert.deepEqual(counts(),[1,1,1],"成功后交接前不改答案");
  assert.equal(storage.get("family-play:v1").stickers.length,0,"一步不代表合作已完成");
  render(); assert.equal(viewport.top,90,"操作和反馈不抢滚动位置");
  team.resetSnack(); assert.equal(team.data.correct,false); assert.deepEqual(counts(),[0,0,0]); conserved();
  move(2); team.onHide(); team.onShow(); assert.deepEqual(counts(),[0,0,1],"前后台保留分配");
  team.menu(); team.select(event({id:"snack"})); assert.deepEqual(counts(),[0,0,0]);
  team.start(); completeCoop(team,event); team.next(motionEvent(team)); assert.equal(team.data.task.id,"c2");
  assert.deepEqual(counts(),[]); team.resetSnack(); assert.equal(team.data.view,"handoff");
  team.start(); team.choose(event({index:0})); team.next(motionEvent(team)); assert.equal(team.data.view,"done");
  assert.deepEqual(Array.from(storage.get("family-play:v1").stickers),["team"]);
  team.select(event({id:"motion"})); team.start(); team.moveSnack(event({index:0,action:"give"})); team.checkSnack();
  assert.equal(team.data.correct,false); assert.equal(team.data.task.id,"c3"); team.onUnload();
});

test("工具箱搜索覆盖未展开条目，组合筛选可恢复且不保存搜索词", async () => {
  const teenCount=JSON.parse(readFileSync(new URL('../content/family/library.json',import.meta.url))).questions.filter(q=>q.age==='teen').length;
  const {page,storage,event,render,viewport}=harness();
  const home=await page('home');home.onLoad();home.adult();
  const state=storage.get('family-play:v1');state.age='teen';state.favorites=['k01','q-teen-pause'];storage.set('family-play:v1',state);
  const adult=await page('adult');adult.onShow();adult.tools();
  assert.equal(adult.data.toolUnits.length,12);
  assert.equal(adult.data.toolCount,teenCount);
  assert.ok(!adult.data.toolUnits.some(u=>u.id==='q-teen-pause'),'目标初始未渲染');
  const before=JSON.stringify([...storage]);
  adult.searchTools({detail:{value:'  关系   压力  '}});
  assert.deepEqual(Array.from(adult.data.toolUnits,u=>u.id),['q-teen-pause']);
  assert.equal(adult.data.toolCount,1);
  adult.practiceUnit(event({id:'q-teen-pause'}));render();
  assert.equal(adult.data.question.id,'q-teen-pause');
  adult.back();adult.onShow();render();
  assert.equal(adult.data.searchQuery,'  关系   压力  ');
  assert.equal(adult.data.toolCount,1);
  adult.filterTopic({detail:{value:adult.data.topics.indexOf('学习方法')}});
  assert.equal(adult.data.toolCount,0);
  adult.practiceUnit(event({id:'q-teen-pause'}));assert.equal(adult.data.view,'tools');
  adult.clearSearch();assert.equal(adult.data.topic,'学习方法');assert.ok(adult.data.toolCount>0);
  adult.filterTopic({detail:{value:0}});
  adult.searchTools({detail:{value:'不存在的关键词'}});assert.equal(adult.data.toolCount,0);
  adult.clearSearch();assert.equal(adult.data.toolUnits.length,12);
  while(adult.data.toolUnits.length<teenCount){
    const previous=adult.data.toolUnits.length;adult.moreTools();
    assert.ok(adult.data.toolUnits.length>previous,'分页必须推进');
  }
  assert.equal(adult.data.toolUnits.length,teenCount);
  const limit=adult.data.toolLimit;adult.moreTools();assert.equal(adult.data.toolLimit,limit);
  adult.onShow();assert.equal(adult.data.toolUnits.length,teenCount);
  adult.filterFavorites();assert.deepEqual(Array.from(adult.data.toolUnits,u=>u.id),['q-teen-pause']);
  assert.equal(adult.data.toolLimit,12);
  adult.searchTools({detail:{value:'z'.repeat(80)}});assert.equal(adult.data.searchQuery.length,40);

  const markup=readFileSync(join(root,'miniprogram/src/pages/family-adult/family-adult.wxml'),'utf8');
  const emptyBlock=markup.split('class="tool-empty"')[1].split('<view wx:for="{{toolUnits}}"')[0];
  const recovery=emptyBlock.match(/bindtap="([^"]+)"/)?.[1];assert.equal(recovery,'resetEmptyTools');
  assert.ok(emptyBlock.includes('wx:if="{{units.length}}"'));assert.ok(emptyBlock.includes('{{ageLabel}}'));assert.ok(emptyBlock.includes('收藏会保留'));
  // Favorite toggling intentionally resets the topic: establish it before choosing a topic.
  adult.filterTopic({detail:{value:adult.data.topics.indexOf('学习方法')}});
  assert.equal(adult.data.onlyFavorites,true);assert.equal(adult.data.toolCount,0);
  adult.clearSearch();assert.equal(adult.data.toolCount,0,'仅清词仍保留主题和收藏；空结果恢复是单独的显式操作');
  adult.onHide();const hidden=JSON.stringify(adult.data);adult[recovery]();assert.equal(JSON.stringify(adult.data),hidden,'隐藏后旧空状态事件无效');
  adult.onShow();render();viewport.top=280;const previousLarge=adult.data.large;
  adult[recovery]();assert.equal(viewport.top,280,'等待恢复后的列表完成渲染');render();assert.equal(viewport.top,0);
  assert.equal(adult.data.view,'tools');assert.equal(adult.data.age,'teen');assert.equal(adult.data.large,previousLarge);
  assert.equal(adult.data.searchQuery,'');assert.equal(adult.data.topic,'全部主题');assert.equal(adult.data.topicIndex,0);
  assert.equal(adult.data.onlyFavorites,false);assert.equal(adult.data.allFavoriteAges,false);
  assert.equal(adult.data.problemId,'');assert.equal(adult.data.problemTitle,'');assert.equal(adult.data.expanded,'');
  assert.equal(adult.data.toolLimit,12);assert.equal(adult.data.toolCount,teenCount);
  assert.deepEqual(Array.from(adult.data.toolUnits,u=>u.id),Array.from(adult.data.units.slice(0,12),u=>u.id));
  adult.moreTools();assert.deepEqual(Array.from(adult.data.toolUnits,u=>u.id),Array.from(adult.data.units.slice(0,24),u=>u.id),'恢复后第二页仍按原顺序追加');
  while(adult.data.toolUnits.length<teenCount){
    const previous=adult.data.toolUnits.length;adult.moreTools();
    assert.ok(adult.data.toolUnits.length>previous,'恢复后的后续分页必须推进');
  }
  assert.deepEqual(Array.from(adult.data.toolUnits,u=>u.id),Array.from(adult.data.units,u=>u.id),'恢复后原顺序及分页继续有效');
  adult.searchTools({detail:{value:'关系 压力'}});const nonempty=JSON.stringify(adult.data);adult[recovery]();assert.equal(JSON.stringify(adult.data),nonempty,'旧恢复事件不能清掉新的非空检索');
  adult.practiceUnit(event({id:'q-teen-pause'}));const quiz=JSON.stringify(adult.data);adult[recovery]();assert.equal(JSON.stringify(adult.data),quiz,'旧空状态事件不能退出练习');
  adult.back();adult.clearSearch();
  assert.equal(JSON.stringify([...storage]),before,'搜索、筛选和分页不写本机记录');
  const fresh=await page('adult');fresh.onLoad({favorites:'1'});fresh.onShow();
  assert.equal(fresh.data.searchQuery,'');
  fresh.searchTools({detail:{value:'目光'}});assert.deepEqual(Array.from(fresh.data.toolUnits,u=>u.id),['k01']);

  fresh.searchTools({detail:{value:'不存在的收藏关键词'}});assert.equal(fresh.data.toolCount,0);assert.equal(fresh.data.allFavoriteAges,true);
  fresh[recovery]();render();assert.equal(fresh.data.age,'teen');assert.equal(fresh.data.allFavoriteAges,false);assert.equal(fresh.data.onlyFavorites,false);
  assert.equal(fresh.data.toolCount,teenCount);assert.ok(fresh.data.toolUnits.every(u=>u.age==='teen'),'全龄收藏的恢复明确回当前偏好年龄');
  assert.deepEqual(Array.from(fresh.data.favorites),['k01','q-teen-pause']);assert.equal(JSON.stringify([...storage]),before,'恢复不删其他年龄的实际收藏，也不写页面筛选');
  fresh.changeAge({detail:{value:5}});fresh.tools();
  assert.equal(fresh.data.allFavoriteAges,false);assert.equal(fresh.data.searchQuery,'');
  fresh.filterFavorites();assert.deepEqual(Array.from(fresh.data.toolUnits,u=>u.id),['q-teen-pause']);
});

test("工具箱按需追加不重复且收藏更新保留搜索和当前展开", async () => {
  const extra=Array.from({length:30},(_,i)=>`fixture-tool-${i}`);
  const {page,storage,event}=harness(extra);
  const home=await page('home');home.onLoad();home.adult();
  const state=storage.get('family-play:v1');state.age='baby';storage.set('family-play:v1',state);
  const adult=await page('adult');adult.onShow();adult.tools();
  adult.searchTools({detail:{value:'目光'}});
  assert.equal(adult.data.toolCount,31);
  assert.equal(adult.data.toolUnits.length,12);
  adult.moreTools();assert.equal(adult.data.toolUnits.length,24);
  const target=adult.data.toolUnits[20].id;adult.expand(event({id:target}));
  adult.favorite(event({id:target}));
  assert.equal(adult.data.searchQuery,'目光');assert.equal(adult.data.expanded,target);
  assert.equal(adult.data.toolUnits.length,24);assert.equal(adult.data.toolUnits[20].saved,true);
  adult.moreTools();assert.equal(adult.data.toolUnits.length,31);
  assert.equal(new Set(adult.data.toolUnits.map(u=>u.id)).size,31);
  adult.searchTools({detail:{value:'不匹配'}});assert.equal(adult.data.expanded,'');
  assert.equal(adult.data.toolLimit,12);
});


test("问题入口覆盖七年龄且只指向同龄现有情境，不依赖搜索或先答题", async () => {
  const {problemPaths}=await import('../miniprogram/src/pages/family-adult/problem-paths.ts');
  const baseline=JSON.parse(readFileSync(new URL('./fixtures/problem-paths-v50.json',import.meta.url)));
  const oldIds=new Set(baseline.paths.map(p=>p.id));
  assert.deepEqual(problemPaths.filter(p=>oldIds.has(p.id)),baseline.paths,'原28项入口对象和相对顺序保持');
  assert.equal(problemPaths.length,42);
  assert.deepEqual(problemPaths.find(p=>p.id==='toddler-toy-selection'),{id:'toddler-toy-selection',age:'toddler',title:'玩具要一次全摆出来吗',unitIds:['toy-select-fewer','toy-select-keep','toy-select-request']});
  assert.deepEqual(problemPaths.find(p=>p.id==='primary-time'),{id:'primary-time',age:'primary',title:'小时和分钟，该怎么算',unitIds:['time-convert','time-elapsed','time-start']});
  assert.deepEqual(problemPaths.find(p=>p.id==='primary-calendar'),{id:'primary-calendar',age:'primary',title:'日历天数，该怎样算',unitIds:['calendar-month-weeks','calendar-leap-next','calendar-month-rollover','calendar-february-unknown']});
  assert.deepEqual(problemPaths.find(p=>p.id==='primary-capacity'),{id:'primary-capacity',age:'primary',title:'升和毫升，水量该怎么看',unitIds:['capacity-actual-compare','capacity-maximum-unknown','capacity-target-gap','capacity-equal-cups']});
  assert.deepEqual(problemPaths.find(p=>p.id==='adult-survey'),{id:'adult-survey',age:'adult',title:'问卷结果，能代表谁',unitIds:['survey-volunteer','survey-frame','survey-complete']});
  assert.deepEqual(problemPaths.find(p=>p.id==='teen-draw-rule'),{id:'teen-draw-rule',age:'teen',title:'再抽一次，机会会变吗',unitIds:['draw-replace','draw-remove','draw-exhausted','draw-rule-unknown']});
  assert.equal(new Set(problemPaths.flatMap(p=>p.unitIds)).size,118,'显式映射的可访问题去重计数，不把导航本身计作新增题');
  assert.deepEqual(problemPaths.find(p=>p.id==='baby-feeding'),{id:'baby-feeding',age:'baby',title:'吃饭有信号，怎样回应',unitIds:['feeding-pause-cue','feeding-ask-more','feeding-video-distraction']});
  assert.deepEqual(problemPaths.find(p=>p.id==='junior-mean'),{id:'junior-mean',age:'junior',title:'平均数怎么算、能说明什么',unitIds:['mean-zero-record','mean-missing-record','mean-unequal-groups','mean-actual-values']});
  const publication=JSON.parse(readFileSync(new URL('../miniprogram/src/lib/family-publication.json',import.meta.url)));
  const {page,storage,event,render,navigation}=harness();
  const home=await page('home');home.onLoad();home.adult();
  assert.equal(new Set(problemPaths.map(p=>p.id)).size,problemPaths.length);
  const adult=await page('adult');adult.onShow();
  for(let i=0;i<adult.data.ages.length;i++){
    adult.changeAge({detail:{value:i}});render();
    assert.equal(adult.data.problems.length,({baby:4,toddler:5,preschool:4,primary:8,junior:6,teen:6,adult:9})[adult.data.age]);
    for(const problem of problemPaths.filter(p=>p.age===adult.data.age)){
      assert.equal(new Set(problem.unitIds).size,problem.unitIds.length);
      for(const id of problem.unitIds)assert.ok(publication.catalog.units.some(u=>u.id===id&&u.age===problem.age),`${problem.id}/${id} 必须存在且同龄`);
      const before=JSON.stringify([...storage]);
      adult.openProblem(event({id:problem.id}));render();
      assert.equal(adult.data.view,'tools');assert.equal(adult.data.problemTitle,problem.title);
      assert.deepEqual(Array.from(adult.data.toolUnits,u=>u.id).sort(),[...problem.unitIds].sort());
      assert.ok(adult.data.toolUnits.every(u=>u.action&&u.boundary));
      assert.equal(adult.data.question,null,'查方法无需开始测验');
      const unit=adult.data.toolUnits[0];adult.evidence(event({unit:unit.id}));
      assert.equal(navigation.at(-1),'/pages/family-evidence/family-evidence?unit='+encodeURIComponent(unit.id));
      adult.onShow();assert.equal(adult.data.problemId,problem.id);
      assert.equal(JSON.stringify([...storage]),before,'问题查找不保存搜索或个人数据');
      adult.home();
    }
  }
});

test("可见问题标题可检索七年龄的显式题集，未映射题不继承入口别名", async () => {
  const {problemPaths}=await import('../miniprogram/src/pages/family-adult/problem-paths.ts');
  const publication=JSON.parse(readFileSync(new URL('../miniprogram/src/lib/family-publication.json',import.meta.url)));
  const {page,storage}=harness();const home=await page('home');home.onLoad();home.adult();
  const adult=await page('adult');adult.onShow();
  for(let age=0;age<adult.data.ages.length;age++){
    adult.changeAge({detail:{value:age}});adult.allTools();
    const before=JSON.stringify([...storage]);
    for(const problem of problemPaths){
      adult.searchTools({detail:{value:problem.title}});
      const expected=publication.catalog.units.filter(u=>u.age===adult.data.age &&
        ((u.age===problem.age && problem.unitIds.includes(u.id)) ||
        [u.title,u.question,u.topic,u.claim,u.action].some(text=>text.toLowerCase().includes(problem.title.toLowerCase()))));
      assert.deepEqual(Array.from(adult.data.toolUnits,u=>u.id),expected.map(u=>u.id),`${adult.data.age}/${problem.id}`);
      assert.equal(adult.data.toolCount,expected.length);
      assert.equal(adult.data.problemId,'','标题检索不暗中切换入口范围');
    }
    adult.clearSearch();
    assert.equal(adult.data.toolCount,publication.catalog.units.filter(u=>u.age===adult.data.age).length);
    assert.equal(JSON.stringify([...storage]),before,'标题检索和清空不落存储');
  }
  adult.changeAge({detail:{value:0}});adult.allTools();
  const ids=['feeding-pause-cue','feeding-ask-more','feeding-video-distraction'];
  for(const query of ['吃饭','吃饭有信号，怎样回应','  吃饭   信号  ','进食']){
    adult.searchTools({detail:{value:query}});
    assert.deepEqual(Array.from(adult.data.toolUnits,u=>u.id),ids);
  }
  for(const query of ['吃饭 不存在的词','喂饭','清盘']){
    adult.searchTools({detail:{value:query}});assert.equal(adult.data.toolCount,0,'不承诺同义词、答案字段或OR匹配');
  }
  adult.data.units=[{...publication.catalog.units.find(u=>u.id===ids[0]),age:'teen'}];
  adult.searchTools({detail:{value:'吃饭'}});assert.equal(adult.data.toolCount,0,'仅内存错龄同ID不能继承baby入口标题');
  adult.onShow();adult.searchTools({detail:{value:'吃饭'}});assert.equal(adult.data.toolCount,3);
  adult.onUnload();
});

test("入口标题检索保留主题收藏范围、原顺序分页和展开可见性", async () => {
  const {problemPaths}=await import('../miniprogram/src/pages/family-adult/problem-paths.ts');
  const publication=JSON.parse(readFileSync(new URL('../miniprogram/src/lib/family-publication.json',import.meta.url)));
  const {page,storage,event}=harness();const home=await page('home');home.onLoad();home.adult();
  const state=storage.get('family-play:v1');state.age='baby';state.favorites=['feeding-ask-more','q-guided-words'];storage.set('family-play:v1',state);
  const adult=await page('adult');adult.onShow();adult.allTools();
  const before=JSON.stringify([...storage]);
  adult.searchTools({detail:{value:'吃饭'}});adult.expand(event({id:'feeding-pause-cue'}));
  assert.equal(adult.data.expanded,'feeding-pause-cue');
  const otherTopic=adult.data.topics.findIndex(t=>t!=='全部主题' && t!=='进食互动');assert.ok(otherTopic>0);
  adult.filterTopic({detail:{value:otherTopic}});assert.equal(adult.data.toolCount,0);assert.equal(adult.data.expanded,'');
  adult.filterTopic({detail:{value:0}});assert.equal(adult.data.toolCount,3);
  adult.filterFavorites();assert.deepEqual(Array.from(adult.data.toolUnits,u=>u.id),['feeding-ask-more']);
  adult.clearSearch();assert.deepEqual(Array.from(adult.data.toolUnits,u=>u.id),['feeding-ask-more']);
  adult.home();adult.openProblem(event({id:'baby-talk'}));adult.searchTools({detail:{value:'吃饭'}});
  assert.equal(adult.data.toolCount,0);assert.equal(adult.data.problemId,'baby-talk','别名不扩大显式入口范围（Page方法核查）');
  adult.clearSearch();assert.deepEqual(Array.from(adult.data.toolUnits,u=>u.id),['k01','k02']);
  assert.equal(JSON.stringify([...storage]),before);
  const fresh=await page('adult');fresh.onLoad({favorites:'1'});fresh.onShow();fresh.searchTools({detail:{value:'复习时想不起来'}});
  assert.deepEqual(Array.from(fresh.data.toolUnits,u=>u.id),['q-guided-words']);assert.equal(fresh.data.age,'baby');
  assert.equal(fresh.data.toolUnits[0].age,'junior','全龄收藏按题自身年龄关联标题');
  fresh.searchTools({detail:{value:'吃饭'}});assert.deepEqual(Array.from(fresh.data.toolUnits,u=>u.id),['feeding-ask-more']);
  const all=storage.get('family-play:v1');all.favorites=publication.catalog.units.map(u=>u.id);storage.set('family-play:v1',all);fresh.onShow();
  const allBefore=JSON.stringify([...storage]);fresh.searchTools({detail:{value:'怎么'}});
  const mapped=new Set(problemPaths.filter(p=>p.title.includes('怎么')).flatMap(p=>p.unitIds.map(id=>`${p.age}:${id}`)));
  const expected=publication.catalog.units.filter(u=>mapped.has(`${u.age}:${u.id}`) || [u.title,u.question,u.topic,u.claim,u.action].some(t=>t.includes('怎么'))).map(u=>u.id);
  assert.ok(expected.length>24,'真实标题/内容集合覆盖至少三页，不靠重复假题');
  assert.equal(fresh.data.toolCount,expected.length);
  assert.deepEqual(Array.from(fresh.data.toolUnits,u=>u.id),expected.slice(0,12));
  fresh.moreTools();assert.deepEqual(Array.from(fresh.data.toolUnits,u=>u.id),expected.slice(0,24));
  fresh.expand(event({id:expected[20]}));fresh.onShow();assert.equal(fresh.data.expanded,expected[20]);
  while(fresh.data.toolUnits.length<expected.length){const n=fresh.data.toolUnits.length;fresh.moreTools();assert.ok(fresh.data.toolUnits.length>n);}
  assert.deepEqual(Array.from(fresh.data.toolUnits,u=>u.id),expected);assert.equal(new Set(expected).size,expected.length);
  const limit=fresh.data.toolLimit;fresh.moreTools();assert.equal(fresh.data.toolLimit,limit);
  fresh.searchTools({detail:{value:'不存在的词'}});assert.equal(fresh.data.expanded,'');assert.equal(fresh.data.toolLimit,12);
  fresh.searchTools({detail:{value:'a'.repeat(80)}});assert.equal(fresh.data.searchQuery.length,40);
  assert.equal(JSON.stringify([...storage]),allBefore);
  adult.onUnload();fresh.onUnload();
});

test("从可见入口标题搜索查方法和练习保留原题及依据往返状态", async () => {
  const publication=JSON.parse(readFileSync(new URL('../miniprogram/src/lib/family-publication.json',import.meta.url)));
  const {page,event,storage,navigation,render}=harness();const home=await page('home');home.onLoad();home.adult();
  const adult=await page('adult');adult.onShow();adult.changeAge({detail:{value:0}});adult.allTools();
  const query='吃饭有信号，怎样回应';adult.searchTools({detail:{value:query}});render();
  const before=JSON.stringify([...storage]);
  for(const id of ['feeding-pause-cue','feeding-ask-more','feeding-video-distraction']){
    const original=publication.catalog.units.find(u=>u.id===id);adult.expand(event({id}));render();
    const card=adult.data.toolUnits.find(u=>u.id===id);
    assert.equal(card.methodAnswer,original.options.find(o=>o.id===original.answer).text);
    assert.equal(card.question,original.question);assert.equal(card.boundary,original.boundary);
    assert.deepEqual(Object.keys(card).sort(),[...Object.keys(original),'saved','ageLabel','contrastId','contrastFromSecond','methodAnswer'].sort(),'卡片不携带检索派生字段');
    adult.evidence(event({unit:id}));assert.match(navigation.at(-1),new RegExp('unit='+id+'$'));adult.onHide();
    const evidence=await page('evidence');evidence.onLoad({unit:id});evidence.onShow();
    assert.equal(evidence.data.units[0].claim,original.claim);assert.equal(evidence.data.units[0].action,original.action);evidence.back();adult.onShow();
    assert.equal(adult.data.searchQuery,query);assert.equal(adult.data.expanded,id);
    assert.equal(JSON.stringify([...storage]),before,'查询/展开/依据往返不写记录');
    adult.practiceUnit(event({id}));assert.deepEqual(JSON.parse(JSON.stringify(adult.data.question)),original);
    assert.deepEqual(JSON.parse(JSON.stringify(adult.data.quiz)),[original],'队列保留原始Unit，无索引或展示字段');
    adult.answer(quizEvent(adult, {id:original.answer}));adult.nextQuestion(quizEvent(adult));render();
    assert.equal(adult.data.reviewItems[0].answerText,card.methodAnswer);assert.equal(adult.data.reviewItems[0].boundary,original.boundary);
    adult.back();render();assert.equal(adult.data.searchQuery,query);assert.equal(adult.data.expanded,id);
    adult.expand(event({id}));
  }
  adult.toggleLarge();assert.equal(adult.data.searchQuery,query);assert.equal(adult.data.toolCount,3);
  adult.onUnload();
});

test("搜索展开方法对应各题建议，包含未直达题且往返保留筛选", async () => {
  const publication=JSON.parse(readFileSync(new URL('../miniprogram/src/lib/family-publication.json',import.meta.url)));
  const {problemPaths}=await import('../miniprogram/src/pages/family-adult/problem-paths.ts');
  assert.ok(!problemPaths.some(p=>p.unitIds.includes('q-graph-size')),'实际覆盖一条未被问题导航直达的题');
  const {page,event,render,navigation}=harness();const home=await page('home');home.onLoad();home.adult();
  const adult=await page('adult');adult.onShow();
  for(const[age,query,pairs]of[
    [4,'关键词',[['q-guided-blank','先给一个具体问题，再让他自己回想'],['q-guided-words','先解释关键词，再让他试说一句']]],
    [3,'小林',[['quantity-larger-unknown','小林比8张多3张，8＋3＝11张'],['quantity-smaller-unknown','小林比11张少3张，11－3＝8张'],['quantity-difference-unknown','先对应8张，多出3张，11－8＝3张']]],
    [2,'大图',[['q-graph-size','球更多；先数图，再用同样大小图卡重摆']]],
  ]){
    adult.changeAge({detail:{value:age}});adult.allTools();adult.searchTools({detail:{value:query}});render();
    assert.equal(adult.data.problemId,'');
    for(const[id,answer]of pairs){
      const original=publication.catalog.units.find(u=>u.id===id);assert.ok(original);
      adult.expand(event({id}));render();assert.equal(adult.data.expanded,id);
      const card=adult.data.toolUnits.find(u=>u.id===id);assert.ok(card);
      assert.equal(card.methodAnswer,answer);assert.notEqual(card.methodAnswer,card.action);
      assert.equal(card.question,original.question);assert.equal(card.boundary,original.boundary);
      assert.equal(adult.data.view,'tools','查方法不自动进入本题测验');
      adult.evidence(event({unit:id}));assert.match(navigation.at(-1),new RegExp('unit='+id+'$'));
      adult.onHide();const evidence=await page('evidence');evidence.onLoad({unit:id});evidence.onShow();
      assert.equal(evidence.data.units[0].action,original.action,'通用行动在依据页完整保留');
      assert.equal(evidence.data.units[0].claim,original.claim);evidence.back();adult.onShow();
      assert.equal(adult.data.searchQuery,query);assert.equal(adult.data.expanded,id);
      adult.practiceUnit(event({id}));assert.equal(adult.data.view,'quiz');
      assert.deepEqual(JSON.parse(JSON.stringify(adult.data.question)),original);
      assert.ok(adult.data.quiz.every(u=>!Object.hasOwn(u,'methodAnswer')));
      adult.answer(quizEvent(adult, {id:original.answer}));adult.nextQuestion(quizEvent(adult));render();
      assert.equal(adult.data.reviewItems[0].answerText,answer,'搜索建议与原题回顾一致');
      adult.back();adult.toggleLarge();render();assert.equal(adult.data.problemId,'');
      assert.equal(adult.data.searchQuery,query);assert.equal(adult.data.expanded,id);
      assert.equal(adult.data.toolUnits.find(u=>u.id===id).methodAnswer,answer);
      adult.expand(event({id}));assert.equal(adult.data.expanded,'');
    }
    adult.searchTools({detail:{value:'没有这个搜索结果'}});assert.equal(adult.data.toolCount,0);
    adult.clearSearch();assert.ok(adult.data.toolCount>0);
  }
  const markup=readFileSync(join(root,'miniprogram/src/pages/family-adult/family-adult.wxml'),'utf8');
  const detail=markup.split('class="tool-detail">')[1].split('</block>')[0];
  assert.match(detail,/情境示例：{{item.question}}/);assert.match(detail,/本题建议：{{item.methodAnswer}}/);
  assert.match(detail,/class="boundary">{{item.boundary}}/);assert.match(detail,/证据：{{item.evidence}}/);
  assert.doesNotMatch(detail,/item.action|item.claim/);
});

test("搜索展开方法的跨龄收藏和练习入口保持可见范围", async () => {
  const {page,event,storage,render}=harness();const home=await page('home');home.onLoad();home.adult();
  const state=storage.get('family-play:v1');state.age='preschool';state.favorites=['q-guided-words','q-graph-size'];storage.set('family-play:v1',state);
  const adult=await page('adult');adult.onLoad({favorites:'1'});adult.onShow();assert.equal(adult.data.toolUnits.length,2);
  for(const id of ['q-guided-words','q-graph-size']){
    adult.expand(event({id}));const card=adult.data.toolUnits.find(u=>u.id===id);
    assert.equal(card.ageLabel,adult.data.ages.find(a=>a.id===card.age).label);
    adult.practiceUnit(event({id}));assert.equal(adult.data.question.id,id);adult.back();render();
    assert.equal(adult.data.allFavoriteAges,true);assert.equal(adult.data.onlyFavorites,true);assert.equal(adult.data.age,'preschool');
    adult.onHide();const hidden=JSON.stringify(adult.data);adult.practiceUnit(event({id}));assert.equal(JSON.stringify(adult.data),hidden,'隐藏后的练题请求无效');adult.onShow();
  }
  adult.favorite(event({id:'q-guided-words'}));const filtered=JSON.stringify(adult.data);
  adult.practiceUnit(event({id:'q-guided-words'}));assert.equal(JSON.stringify(adult.data),filtered,'已从可见收藏移出的题不能沿旧事件练习');
  adult.home();const left=JSON.stringify(adult.data);adult.practiceUnit(event({id:'q-graph-size'}));assert.equal(JSON.stringify(adult.data),left,'离开工具箱后旧练习事件无效');
});

test("搜索展开方法缺少原答案时可查依据但不进入练习", async () => {
  const {page,event,render,navigation}=harness();const home=await page('home');home.onLoad();home.adult();
  const adult=await page('adult');adult.onShow();adult.changeAge({detail:{value:4}});
  adult.data.units=adult.data.units.map(u=>u.id==='q-guided-words'?{...u,answer:'missing'}:u);
  adult.allTools();adult.searchTools({detail:{value:'关键词'}});adult.expand(event({id:'q-guided-words'}));render();
  const card=adult.data.toolUnits.find(u=>u.id==='q-guided-words');assert.equal(card.methodAnswer,'');assert.ok(card.action&&card.boundary);
  const before=JSON.stringify(adult.data);adult.practiceUnit(event({id:card.id}));assert.equal(JSON.stringify(adult.data),before,'无建议的当前卡不能练习');
  adult.evidence(event({unit:card.id}));assert.match(navigation.at(-1),/unit=q-guided-words$/);
  const markup=readFileSync(join(root,'miniprogram/src/pages/family-adult/family-adult.wxml'),'utf8');
  const detail=markup.split('class="tool-detail">')[1].split('</block>')[0];
  assert.match(detail,/本题建议暂不可用，请查看依据或返回。/);assert.doesNotMatch(detail,/item.action/);
  assert.match(markup,/<button wx:if="{{item.methodAnswer}}" class="tool-practice"/);
  assert.match(markup,/<view wx:else class="tool-practice"/);
});

test("直接方法卡按同一知识的不同条件显示本题建议，往返仍对应原情境", async () => {
  const publication=JSON.parse(readFileSync(new URL('../miniprogram/src/lib/family-publication.json',import.meta.url)));
  const {page,event,render,navigation}=harness();
  const home=await page('home');home.onLoad();home.adult();
  const adult=await page('adult');adult.onShow();
  for(const [age,problem,pairs] of [
    [1,'toddler-toy-selection',[['toy-select-fewer','一起留下现在想玩的部分，收好暂时不用的，再看看怎么玩。'],['toy-select-keep','先保留停车桥正在用的材料，不为凑数量拆掉玩法。'],['toy-select-request','帮他取出想用的车，再一起调整当前摆放。']]],
    [3,'primary-time',[['time-convert','1小时20分钟＝60＋20＝80分钟'],['time-elapsed','到10:00有15分，再加10分，共25分钟'],['time-start','10:35开始；25分到11:00，再15分到11:15']]],
    [3,'primary-calendar',[['calendar-month-weeks','不能；这张2月卡是4周，4月还多2天'],['calendar-leap-next','2月29日，二月还没结束'],['calendar-month-rollover','5月1日，进入下个月第一天'],['calendar-february-unknown','不能；还需要年份或平闰信息']]],
    [3,'primary-capacity',[['capacity-actual-compare','甲瓶现在多150 mL。'],['capacity-maximum-unknown','还需知道两瓶实际装了多少，容量标签本身不能确定。'],['capacity-target-gap','还差650 mL。'],['capacity-equal-cups','5杯。']]],
    [6,'adult-survey',[['survey-volunteer','20户回复中18户选周六；其余80户还不知道'],['survey-frame','名单只覆盖10户，其余70户没有进入这次问卷'],['survey-complete','这30户的本次记录中，21户选了室内']]],
    [0,'baby-feeding',[['feeding-pause-cue','先停下送入口的动作，观察需要，不催清盘'],['feeding-ask-more','关注还想吃的信号，可继续提供，并留意变化'],['feeding-video-distraction','先收起分心视频，关注信号，不靠吸引张嘴追喂']]],
    [3,'primary-peer-harm',[['bullying-clarify','单独听孩子说，了解以前是否发生、是否担心再来，再与老师核实'],['bullying-protect','说明不是他的错，联系老师商量保护办法，并继续跟进']]],
    [3,'primary-quantity',[['quantity-larger-unknown','小林比8张多3张，8＋3＝11张'],['quantity-smaller-unknown','小林比11张少3张，11－3＝8张'],['quantity-difference-unknown','先对应8张，多出3张，11－8＝3张']]],
    [4,'junior-study',[['q-guided-blank','先给一个具体问题，再让他自己回想'],['q-guided-words','先解释关键词，再让他试说一句']]],
    [4,'junior-ratio',[['ratio-scale-groups','蓝8张、黄12张，两种都按4组算'],['ratio-additive-check','不一样；4张蓝纸应配6张黄纸'],['ratio-limited-groups','3组，蓝用6张、黄用9张，余下留着']]],
    [4,'junior-mean',[['mean-zero-record','（0＋4＋8）÷3＝4张'],['mean-missing-record','不够，第三盒未知，不能直接定三盒平均'],['mean-unequal-groups','（2×4＋3×9）÷5＝7张'],['mean-actual-values','不对，平均是5张，各盒仍是2、3、10张']]],
    [4,'junior-area-perimeter',[['area-same-border','乙更大，25平方厘米比24平方厘米大'],['perimeter-same-area','乙更长，22厘米比20厘米长'],['area-insufficient','不能；6×4与8×3面积相同，周长却不同']]],
    [5,'teen-study',[['q-example-start','看懂一个例题，紧接着独立试一道'],['q-example-fade','逐渐减少示范，先让他自己完成']]],
    [5,'teen-login-code',[['auth-code-request','不发码，先停下；需核实时另找已确认渠道'],['auth-code-own-login','按已确认的登录流程自己填，不转给别人']]],
    [5,'teen-apology',[['parent-apology-own','说清是自己收的、刚才错怪了孩子，并道歉'],['parent-apology-act','先查自己放书的位置，再询问孩子是否见过']]],
    [5,'teen-draw-rule',[['draw-replace','2/5，放回后仍有2张星卡、共5张'],['draw-remove','2/4＝1/2，剩2张星卡、共4张'],['draw-exhausted','0/4＝0，剩下4张都是圆卡'],['draw-rule-unknown','不能确定；先问第一张圆卡是否放回']]],
    [6,'adult-percent',[['percent-share-count','甲占比高，但乙选拼图的实际人数更多'],['percent-missing-total','甲的占比较高；人数谁多，要再知道两场总人数']]],
    [6,'adult-sharing',[['adult-share-group','先让本人看拟分享内容和群组对象，未获同意就不发个人细节'],['adult-share-scope','按原约定只给姨妈；要转亲友群，先另问本人']]],
  ]){
    adult.changeAge({detail:{value:age}});adult.openProblem(event({id:problem}));render();
    const before=Array.from(adult.data.toolUnits,u=>[u.id,u.methodAnswer]);
    const cards=pairs.map(([id,text])=>{
      const card=adult.data.toolUnits.find(u=>u.id===id),original=publication.catalog.units.find(u=>u.id===id);
      assert.ok(card);assert.equal(card.methodAnswer,text);
      assert.equal(card.question,original.question);assert.equal(card.boundary,original.boundary);
      assert.notEqual(card.methodAnswer,card.action,'本题建议不再用通用action冒充');
      return card;
    });
    assert.ok(cards.every(card=>card.knowledgeId===cards[0].knowledgeId));assert.equal(new Set(cards.map(card=>card.methodAnswer)).size,cards.length);
    assert.equal(adult.data.view,'tools');
    const outsiders=[
      publication.catalog.units.find(u=>u.age===adult.data.age&&!adult.data.toolUnits.some(card=>card.id===u.id)),
      publication.catalog.units.find(u=>u.age!==adult.data.age),
    ];
    for(const card of cards){
      for(const outsider of outsiders){
        assert.ok(outsider);
        const state=JSON.stringify(adult.data);adult.practiceUnit(event({id:outsider.id}));
        assert.equal(JSON.stringify(adult.data),state,'同龄范围外题或跨龄题不得改变当前方法页/队列');
      }
      adult.evidence(event({unit:card.id}));assert.equal(navigation.at(-1),'/pages/family-evidence/family-evidence?unit='+card.id);
      adult.onShow();assert.equal(adult.data.problemId,problem);
      adult.practiceUnit(event({id:card.id}));assert.equal(adult.data.question.id,card.id);
      assert.deepEqual(JSON.parse(JSON.stringify(adult.data.question)),publication.catalog.units.find(u=>u.id===card.id),'练习仍取完整原Unit');
      assert.equal(Object.hasOwn(adult.data.quiz[0],'methodAnswer'),false,'练题队列只取原始题，不携带方法卡派生建议');
      assert.equal(Object.hasOwn(adult.data.question,'methodAnswer'),false,'当前题不携带方法卡派生建议');
      adult.back();adult.toggleLarge();render();
      assert.equal(adult.data.problemId,problem);assert.deepEqual(Array.from(adult.data.toolUnits,u=>[u.id,u.methodAnswer]),before);
    }
    adult.home();adult.changeAge({detail:{value:(age+1)%adult.data.ages.length}});render();
    const state=JSON.stringify(adult.data);adult.openProblem(event({id:problem}));
    assert.equal(JSON.stringify(adult.data),state,'切龄后旧入口事件不得打开其他年龄的问题');
  }
  const markup=readFileSync(join(root,'miniprogram/src/pages/family-adult/family-adult.wxml'),'utf8');
  const direct=markup.split('<view wx:if="{{problemId}}" class="problem-method">')[1].split('<block wx:else>')[0];
  assert.match(direct,/情境示例：\{\{item.question\}\}/);assert.match(direct,/本题建议：\{\{item.methodAnswer\}\}/);
  assert.match(direct,/class="boundary">\{\{item.boundary\}\}/);assert.doesNotMatch(direct,/item.action/);
});

test("直接方法卡找不到答案时明确不可用，不以通用方法回退", async () => {
  const {page,event,render}=harness();const home=await page('home');home.onLoad();home.adult();
  const adult=await page('adult');adult.onShow();adult.changeAge({detail:{value:4}});
  adult.data.units=adult.data.units.map(u=>u.id==='q-guided-words'?{...u,answer:'missing'}:u);
  adult.openProblem(event({id:'junior-study'}));render();
  const card=adult.data.toolUnits.find(u=>u.id==='q-guided-words');assert.equal(card.methodAnswer,'');assert.ok(card.action);
  assert.ok(adult.data.toolUnits.find(u=>u.id==='q-guided-blank').methodAnswer);
  const markup=readFileSync(join(root,'miniprogram/src/pages/family-adult/family-adult.wxml'),'utf8');
  const direct=markup.split('<view wx:if="{{problemId}}" class="problem-method">')[1].split('<block wx:else>')[0];
  assert.match(direct,/<view wx:else class="body">本题建议暂不可用，请查看依据或返回。<\/view>/);
  assert.match(direct,/<button wx:if="\{\{item.methodAnswer\}\}"[^>]+bindtap="practiceUnit"/);
  assert.doesNotMatch(direct,/item.action/);assert.equal(adult.data.view,'tools');
});

test("问题导航清掉旧筛选，方法/练习返回保留范围，全部和切年龄可恢复", async () => {
  const {page,storage,event,render}=harness();
  const home=await page('home');home.onLoad();home.adult();
  const adult=await page('adult');adult.onLoad({favorites:'1'});adult.onShow();
  adult.searchTools({detail:{value:'不存在'}});adult.home();
  adult.openProblem(event({id:'toddler-out'}));assert.equal(adult.data.view,'home','拒绝其他年龄入口');
  adult.openProblem(event({id:'unknown'}));assert.equal(adult.data.view,'home');
  adult.openProblem(event({id:'preschool-turns'}));render();
  assert.equal(adult.data.onlyFavorites,false);assert.equal(adult.data.allFavoriteAges,false);
  assert.equal(adult.data.searchQuery,'');assert.equal(adult.data.topic,'全部主题');
  const ids=Array.from(adult.data.toolUnits,u=>u.id);
  adult.practiceUnit(event({id:'k01'}));assert.equal(adult.data.view,'tools','范围外题不能进入');
  adult.practiceUnit(event({id:ids[0]}));adult.back();adult.onShow();render();
  assert.equal(adult.data.problemId,'preschool-turns');assert.deepEqual(Array.from(adult.data.toolUnits,u=>u.id),ids);
  adult.favorite(event({id:ids[0]}));adult.toggleLarge();
  assert.equal(adult.data.problemId,'preschool-turns');assert.ok(adult.data.toolUnits[0].saved);
  adult.allTools();render();assert.equal(adult.data.problemId,'');assert.equal(adult.data.problemTitle,'');
  assert.ok(adult.data.toolCount>ids.length);assert.equal(adult.data.toolLimit,12);
  adult.home();adult.openProblem(event({id:'preschool-reading'}));
  adult.changeAge({detail:{value:1}});render();assert.equal(adult.data.problemId,'');
  assert.equal(adult.data.view,'home');assert.equal(adult.data.problems[0].id,'toddler-out');
  const fresh=await page('adult');fresh.onLoad({favorites:'1'});fresh.onShow();
  assert.equal(fresh.data.problemId,'');assert.equal(fresh.data.allFavoriteAges,true);
  assert.ok(fresh.data.toolUnits.some(u=>u.id===ids[0]),'新收藏入口仍跨年龄');
});

test("剧情收尾尊重宝宝停止信号，完成台词不被分数结局否定", async () => {
  for (const [id, age, path] of [
    ["window", 0, ["listen", "guide", "listen", "help"]],
    ["truck", 2, ["listen", "guide", "listen", "guide"]],
    ["homework", 3, ["listen", "guide", "listen", "guide"]],
  ]) {
    const { page, event } = harness();
    const home = await page("home"); home.onLoad(); home.adult();
    const adult = await page("adult"); adult.onShow();
    adult.changeAge({ detail: { value: age } });
    adult.openStory(event({ id }));
    for (let i = 0; i < path.length; i++) {
      if (id === "window" && i === 3) {
        assert.match(adult.data.scene, /转过身/);
        assert.doesNotMatch(adult.data.scene, /愿意多说|接着商量/);
      }
      adult.card(storyEvent(adult,path[i]));
      if (id === "window" && i === 3) assert.match(adult.data.pending, /结束了游戏/);
      adult.nextScene(storyEvent(adult));
    }
    assert.equal(adult.data.view, "story-end");
    assert.doesNotMatch(adult.data.ending.text, /没全做完/);
    const resumed = await page("adult"); resumed.onShow(); resumed.openStory(event({ id }));
    assert.equal(resumed.data.view, "story-end");
    assert.equal(resumed.data.ending.text, adult.data.ending.text);
  }
});

test("小卡车页面解析真实约定、改约及低余裕反馈，退出恢复不重复执行", async () => {
  for (const [path, plan] of [
    [["guide","listen","help","listen"],"shared"],
    [["guide","help","listen","help"],"turns"],
    [["guide","listen","guide","help"],"turns"],
    [["guide","help","guide","help"],"shared"],
    [["guide","listen","guide","listen"],"turns"],
  ]) {
    const {page,event,storage}=harness();
    const home=await page('home');home.onLoad();home.adult();
    const adult=await page('adult');adult.onShow();adult.openStory(event({id:'truck'}));
    for(let i=0;i<4;i++) {
      if(i===2) {
        const before=JSON.stringify(adult.data.run), old=storyEvent(adult,path[i]);
        adult.home();adult.openStory(event({id:'truck'}));
        adult.card(old);assert.equal(JSON.stringify(adult.data.run),before,'重进后旧事件无效');
        assert.match(adult.data.scene,adult.data.run.playPlan==='shared'?/共同运料/:/轮流使用/);
      }
      if(i===3) {
        assert.equal(adult.data.run.playPlan,plan);
        assert.match(adult.data.scene,plan==='shared'?/共同运料.*分工/:/轮流使用.*接过/);
      }
      const selected=adult.data.cards.find(c=>c.id===path[i]);assert.ok(selected);
      adult.card(storyEvent(adult,path[i]));
      assert.equal(adult.data.run.log.at(-1).label,selected.label);
      assert.equal(adult.data.run.log.at(-1).feedback,adult.data.pending);
      if(i===1) {
        assert.match(adult.data.pending,/愿意/);
        const state=storage.get('family-play:v1');state.stories.truck.playPlan='forged';
        const before=JSON.stringify(adult.data.run),old=storyEvent(adult);
        adult.home();adult.openStory(event({id:'truck'}));
        assert.equal(JSON.stringify(adult.data.run),before,'恢复忽略伪造约定，重放合法日志');
        assert.equal(adult.data.pending,'','沿用反馈退出后进入下一幕的行为');
        adult.nextScene(old);assert.equal(JSON.stringify(adult.data.run),before);
      } else adult.nextScene(storyEvent(adult));
    }
    assert.equal(adult.data.view,'story-end');assert.equal(adult.data.run.log.length,4);
    assert.match(adult.data.run.log.at(-1).feedback,plan==='shared'?/共同运料/:/轮流使用|交车/);
    const old=storyEvent(adult,'guide');adult.restart();adult.card(old);
    assert.equal(adult.data.run.turn,0);assert.equal(adult.data.run.playPlan,undefined);
    adult.home();const state=storage.get('family-play:v1');state.stories.truck.version--;
    adult.openStory(event({id:'truck'}));assert.equal(adult.data.run.turn,0);
  }
});

test("剧情事件校验本局、回合、视图与阶段：跨回合同ID、重复、离开、后台和重开均不可越过反馈", async () => {
  const {page,event}=harness();const home=await page('home');home.onLoad();home.adult();
  const adult=await page('adult');adult.onShow();adult.openStory(event({id:'truck'}));
  const unchanged=action=>{const before=JSON.stringify(adult.data);action();assert.equal(JSON.stringify(adult.data),before);};
  unchanged(()=>adult.card(event({id:'guide'})));
  unchanged(()=>adult.nextScene(storyEvent(adult)));
  const first=storyEvent(adult,'guide');adult.card(first);
  unchanged(()=>adult.card(first));
  const firstNext=storyEvent(adult);adult.nextScene(firstNext);
  unchanged(()=>adult.nextScene(firstNext));
  const oldHelp=storyEvent(adult,'help');
  adult.card(storyEvent(adult,'listen'));const secondNext=storyEvent(adult);adult.nextScene(secondNext);
  assert.ok(adult.data.cards.some(c=>c.id==='help'),'旧ID在第三轮也可用，必须靠事件身份拒绝');
  unchanged(()=>adult.card(oldHelp));
  adult.card(storyEvent(adult,'help'));
  unchanged(()=>adult.nextScene(secondNext));
  const staleContinue=storyEvent(adult);adult.home();
  unchanged(()=>adult.card(oldHelp));unchanged(()=>adult.nextScene(staleContinue));
  adult.openStory(event({id:'truck'}));
  unchanged(()=>adult.nextScene(staleContinue));
  const hidden=storyEvent(adult,'guide');adult.onHide();unchanged(()=>adult.card(hidden));
  adult.onShow();unchanged(()=>adult.card(hidden));
  const valid=storyEvent(adult,'guide');adult.card(valid);const lastNext=storyEvent(adult);adult.nextScene(lastNext);
  assert.equal(adult.data.view,'story-end');unchanged(()=>adult.card(valid));
  adult.restart();unchanged(()=>adult.nextScene(lastNext));unchanged(()=>adult.card(first));
  const unloaded=storyEvent(adult,'guide');adult.onUnload();unchanged(()=>adult.card(unloaded));
  const markup=readFileSync(join(root,'miniprogram/src/pages/family-adult/family-adult.wxml'),'utf8');
  for(const handler of ['card','nextScene']) {
    const tag=markup.match(new RegExp('<button[^>]*bindtap="'+handler+'"[^>]*>'))?.[0];assert.ok(tag);
    assert.match(tag,/data-session="{{storySession}}"/);assert.match(tag,/data-turn="{{storyTurn}}"/);
  }
});

test("厨房旧送出事件不能在火车或花园判对、前进或发贴纸", async () => {
  const {page,event,storage}=harness();
  const home=await page("home");home.onLoad();home.kids();home.confirmPlay();
  const kids=await page("kids");kids.onLoad();kids.onShow();
  for(const game of ["train","garden"]) {
    kids.begin("kitchen",1,17);
    const oldServe=kids.serve.bind(kids,kidsEvent(kids)),oldAdd=kids.add.bind(kids,kidsEvent(kids)),oldRemove=kids.remove.bind(kids,kidsEvent(kids));
    kids.menu();kids.begin(game,1,17);
    const before=JSON.stringify(kids.data),stickers=JSON.stringify(storage.get("family-play:v1").stickers);
    oldServe();oldAdd();oldRemove();kids.next(kidsEvent(kids));
    assert.equal(JSON.stringify(kids.data),before,game);
    assert.equal(JSON.stringify(storage.get("family-play:v1").stickers),stickers);
    const wrong=kids.data.task.options.find(value=>value!==kids.data.task.answer);
    kids.choose(kidsEvent(kids,{value:wrong}));assert.equal(kids.data.correct,false);assert.equal(kids.data.picked,wrong);
    kids.choose(kidsEvent(kids,{value:kids.data.task.answer}));assert.equal(kids.data.correct,true);
    assert.doesNotMatch(kids.data.feedback,/送到了|朋友一份/);
    kids.next(kidsEvent(kids));assert.equal(kids.data.index,1);assert.equal(kids.data.correct,false);
  }
  kids.onUnload();
});

test("儿童仅接受当前选择游戏的当前选项，厨房仍逐个增减并送出", async () => {
  const {page,event}=harness();
  const home=await page("home");home.onLoad();home.kids();home.confirmPlay();
  const kids=await page("kids");kids.onLoad();kids.onShow();
  const invalid=()=>[undefined,{},event({}),kidsEvent(kids,{value:42}),kidsEvent(kids,{value:null}),kidsEvent(kids,{value:{}}),kidsEvent(kids,{value:"不在当前选项里"})];
  for(const game of ["kitchen","train","garden"]) {
    kids.begin(game,3,17);
    const before=JSON.stringify(kids.data);
    for(const input of invalid())kids.choose(input);
    if(game==="kitchen")kids.choose(kidsEvent(kids,{value:kids.data.task.answer}));
    assert.equal(JSON.stringify(kids.data),before,game);
    if(game==="kitchen") {
      kids.remove(kidsEvent(kids));assert.equal(kids.data.count,0);
      for(let i=0;i<11;i++)kids.add(kidsEvent(kids));assert.equal(kids.data.count,10);assert.equal(kids.data.plate.length,10);
      while(kids.data.count>kids.data.task.target)kids.remove(kidsEvent(kids));
      assert.equal(kids.data.correct,false,"达到数量仍须主动送出");
      kids.serve(kidsEvent(kids));assert.equal(kids.data.correct,true);assert.equal(kids.data.count,kids.data.task.target);
    } else {
      const wrong=kids.data.task.options.find(value=>value!==kids.data.task.answer);
      kids.choose(kidsEvent(kids,{value:wrong}));assert.equal(kids.data.correct,false);assert.equal(kids.data.hint,true);
      const retry=JSON.stringify(kids.data);for(const input of invalid())kids.choose(input);assert.equal(JSON.stringify(kids.data),retry);
      kids.choose(kidsEvent(kids,{value:kids.data.task.answer}));assert.equal(kids.data.correct,true);
    }
    const correct=JSON.stringify(kids.data);kids.add(kidsEvent(kids));kids.remove(kidsEvent(kids));kids.serve(kidsEvent(kids));kids.choose(kidsEvent(kids,{value:kids.data.task.answer}));
    assert.equal(JSON.stringify(kids.data),correct,"成功后旧控件不能改写结果");
  }
  kids.onUnload();
});

test("儿童控件拒绝不匹配任务且无效路由仍先执行到期休息", async () => {
  const {page,event,storage}=harness();
  const home=await page("home");home.onLoad();home.kids();home.confirmPlay();
  const kids=await page("kids");kids.onLoad();kids.onShow();
  for(const game of ["kitchen","train","garden"]) {
    kids.begin(game,1,17);
    if(game==="kitchen"){kids.add(kidsEvent(kids));kids.add(kidsEvent(kids));}
    const task=kids.data.task;
    kids.setData({task:{...task,game:game==="kitchen"?"garden":"kitchen"}});
    const mismatched=JSON.stringify(kids.data);
    kids.add(kidsEvent(kids));kids.remove(kidsEvent(kids));kids.serve(kidsEvent(kids));kids.choose(kidsEvent(kids,{value:task.answer}));
    assert.equal(JSON.stringify(kids.data),mismatched,game);
  }
  for(const game of ["train","garden"]) {
    kids.begin(game,1,17);
    const state=storage.get("family-play:v1");state.budget={used:1e7,active:null,restUntil:0};storage.set("family-play:v1",state);
    kids.serve(kidsEvent(kids));assert.equal(kids.data.view,"rest");assert.equal(kids.data.correct,false);
    state.budget={used:0,active:null,restUntil:0};storage.set("family-play:v1",state);kids.clock();
  }
  kids.onUnload();
});


test("普通练习只接受当前题当前代次，延迟点击和隐藏事件不改记录", async () => {
  for (const origin of ["home", "tools"]) {
    const h = harness(); const {page,event,render,navigation,storage} = h;
    const home=await page("home");home.onLoad();home.adult();
    const adult=await page("adult");adult.onShow();
    if(origin==="tools") { adult.allTools();adult.practiceUnit(event({id:adult.data.toolUnits[0].id})); }
    else adult.quiz();
    render();
    const capture=()=>JSON.stringify({data:adult.data,epoch:adult.quizEpoch,launchAge:adult.quizLaunchAge,navigation,storage:[...storage]});
    const unchanged=action=>{const before=capture();action();assert.equal(capture(),before);};
    const first=adult.data.question;
    const firstEvent=quizEvent(adult,{id:first.options.find(o=>o.id!==first.answer).id});
    const queuedCorrect=quizEvent(adult,{id:first.answer});
    for(const bad of [undefined,event({id:first.answer}),quizEvent(adult,{quizToken:undefined}),quizEvent(adult,{quizIndex:null}),
      quizEvent(adult,{quizId:"not-current"}),quizEvent(adult,{quizIndex:adult.data.qi+1}),quizEvent(adult,{quizToken:adult.data.quizToken-1}),
      quizEvent(adult,{id:"not-an-option"})]) unchanged(()=>adult.answer(bad));
    unchanged(()=>adult.nextQuestion(quizEvent(adult)));unchanged(()=>adult.retryQuestion(quizEvent(adult)));
    unchanged(()=>adult.quizEvidence(quizEvent(adult,{unit:first.id})));
    adult.answer(firstEvent);render();assert.equal(adult.data.attempted,true);assert.equal(adult.data.firstRight,0);
    unchanged(()=>adult.answer(queuedCorrect));unchanged(()=>adult.answer(firstEvent));
    const oldContinue=quizEvent(adult);adult.retryQuestion(quizEvent(adult));assert.equal(h.viewport.selector,"#quiz-options");
    assert.equal(adult.data.picked,firstEvent.currentTarget.dataset.id,"重选只滚动，不清首次记录和答案反馈");
    // A new choice uses the newly rendered feedback generation, as WXML does.
    adult.answer(quizEvent(adult,{id:first.answer}));render();assert.equal(adult.data.correct,true);assert.equal(adult.data.firstRight,0);
    unchanged(()=>adult.nextQuestion(oldContinue));unchanged(()=>adult.answer(quizEvent(adult,{id:first.answer})));
    const validContinue=quizEvent(adult);adult.nextQuestion(validContinue);render();
    if(origin==="home") {
      assert.equal(adult.data.qi,1);assert.equal(adult.data.attempted,false);
      unchanged(()=>adult.answer(firstEvent));unchanged(()=>adult.nextQuestion(validContinue));
      adult.answer(quizEvent(adult,{id:adult.data.question.options.find(o=>o.id!==adult.data.question.answer).id}));render();
      const beforeHide=quizEvent(adult,{id:adult.data.question.answer,unit:adult.data.question.id});
      adult.onHide();render();
      for(const action of [()=>adult.answer(beforeHide),()=>adult.nextQuestion(beforeHide),()=>adult.retryQuestion(beforeHide),
        ()=>adult.quizEvidence(beforeHide),()=>adult.evidence(beforeHide)]) unchanged(action);
      adult.onShow();render();unchanged(()=>adult.answer(beforeHide));unchanged(()=>adult.nextQuestion(beforeHide));
      const current=quizEvent(adult);for(const key of ["quizToken","quizIndex"])current.currentTarget.dataset[key]=String(current.currentTarget.dataset[key]);
      adult.nextQuestion(current);render();assert.equal(adult.data.qi,2);assert.equal(adult.data.attempted,false);
      unchanged(()=>adult.answer(firstEvent));
    } else {
      assert.equal(adult.data.view,"quiz-end");unchanged(()=>adult.nextQuestion(validContinue));unchanged(()=>adult.answer(firstEvent));
    }
    const markup=readFileSync(join(root,"miniprogram/src/pages/family-adult/family-adult.wxml"),"utf8");
    const quiz=markup.split('<block wx:elif="{{view===\'quiz\'}}">')[1].split('<block wx:elif="{{view===\'quiz-end\'}}">')[0];
    for(const handler of ["answer","nextQuestion","retryQuestion","quizEvidence"]){
      const button=quiz.match(new RegExp('<button[^>]*bindtap="'+handler+'"[^>]*>'))?.[0];assert.ok(button,handler);
      for(const [key,value] of [["quiz-token","quizToken"],["quiz-index","qi"],["quiz-id","question.id"]])assert.ok(button.includes('data-'+key+'="{{'+value+'}}"'));
    }
    assert.doesNotMatch(quiz,/bindtap="evidence"/);
  }
});

test("普通练习往返保留本轮，偏好变更和退出清空，旧单题不能进入新轮", async () => {
  const {page,event,storage,navigation,render}=harness();const home=await page("home");home.onLoad();home.adult();
  const state=storage.get("family-play:v1");state.age="preschool";state.favorites=["q-guided-blank","q-example-start"];storage.set("family-play:v1",state);
  const adult=await page("adult");adult.onLoad({favorites:"1"});adult.onShow();adult.practiceUnit(event({id:"q-guided-blank"}));render();
  assert.equal(adult.data.question.age,"junior");assert.equal(adult.quizLaunchAge,"preschool");
  const original=JSON.stringify(adult.data.quiz);const beforeAnswer=quizEvent(adult,{id:adult.data.question.answer});
  adult.answer(quizEvent(adult,{id:adult.data.question.options.find(o=>o.id!==adult.data.question.answer).id}));render();
  const keep=()=>JSON.stringify(Object.fromEntries(["quiz","question","options","qi","picked","pickedText","correct","feedback","firstRight","attempted","missed","answerText","answerReason","reviewItems","quizOrigin"].map(k=>[k,adult.data[k]])));
  const answered=keep();const token=adult.data.quizToken;
  const evidenceEvent=quizEvent(adult,{unit:adult.data.question.id});adult.quizEvidence(evidenceEvent);assert.match(navigation.at(-1),/unit=q-guided-blank$/);
  const count=navigation.length;adult.quizEvidence(quizEvent(adult,{unit:"q-example-start"}));assert.equal(navigation.length,count);
  adult.onHide();adult.quizEvidence(evidenceEvent);assert.equal(navigation.length,count);
  const evidence=await page("evidence");evidence.onLoad({unit:"q-guided-blank"});evidence.onShow();assert.equal(evidence.data.units[0].question,adult.data.question.question);evidence.back();adult.onShow();render();
  assert.equal(keep(),answered);assert.ok(adult.data.quizToken>token);
  adult.toggleLarge();render();assert.equal(keep(),answered);assert.equal(adult.data.view,"quiz");
  const changed=storage.get("family-play:v1");changed.favorites.push("k1");storage.set("family-play:v1",changed);adult.onShow();render();assert.equal(keep(),answered);
  const rejected=keep();adult.answer(beforeAnswer);assert.equal(keep(),rejected);
  adult.answer(quizEvent(adult,{id:adult.data.question.answer}));adult.nextQuestion(quizEvent(adult));render();
  assert.equal(adult.data.view,"quiz-end");assert.equal(adult.data.firstRight,0);assert.equal(adult.data.reviewItems[0].id,"q-guided-blank");
  const finished=keep();adult.onHide();adult.onShow();adult.toggleLarge();render();assert.equal(keep(),finished);
  adult.back();render();assert.equal(adult.data.view,"tools");assert.equal(adult.data.onlyFavorites,true);assert.equal(adult.data.allFavoriteAges,true);
  function cleared(){assert.equal(adult.data.quiz.length,0);assert.equal(adult.data.reviewItems.length,0);assert.equal(adult.data.question,null);assert.equal(adult.data.firstRight,0);assert.equal(adult.data.picked,"");assert.equal(adult.quizLaunchAge,"");}
  cleared();adult.practiceUnit(event({id:"q-guided-blank"}));render();assert.equal(JSON.stringify(adult.data.quiz),original);
  const fresh=JSON.stringify(adult.data);adult.answer(beforeAnswer);assert.equal(JSON.stringify(adult.data),fresh,"同ID新一轮拒绝旧代次");
  adult.answer(quizEvent(adult,{id:adult.data.question.answer}));assert.equal(adult.data.firstRight,1);
  const old=quizEvent(adult);adult.onHide();const pref=storage.get("family-play:v1");pref.age="teen";storage.set("family-play:v1",pref);adult.onShow();render();
  assert.equal(adult.data.view,"home");assert.equal(adult.data.age,"teen");cleared();
  const changedAge=JSON.stringify(adult.data);adult.nextQuestion(old);assert.equal(JSON.stringify(adult.data),changedAge);
  adult.quiz();adult.answer(quizEvent(adult,{id:adult.data.question.answer}));adult.home();cleared();
  adult.quiz();const unload=quizEvent(adult,{id:adult.data.question.answer});adult.onUnload();cleared();const unloaded=JSON.stringify(adult.data);adult.answer(unload);adult.nextQuestion(unload);adult.quizEvidence(unload);assert.equal(JSON.stringify(adult.data),unloaded);
  adult.onShow();adult.quiz();adult.exit();cleared();assert.match(navigation.at(-1),/family-home/);
});


test("儿童作答事件仅对应当前任务，跨题新轮与后台旧点击不代答", async () => {
  const {page,storage,event}=harness();
  const home=await page("home");home.onLoad();home.kids();home.confirmPlay();
  const kids=await page("kids");kids.onLoad();kids.onShow();
  const unchanged=fn=>{const before=JSON.stringify(kids.data),stickers=JSON.stringify(storage.get("family-play:v1").stickers);fn();assert.equal(JSON.stringify(kids.data),before);assert.equal(JSON.stringify(storage.get("family-play:v1").stickers),stickers);};
  for(const game of ["train","garden"]) {
    kids.begin(game,1,17);
    const nextAnswer=kids.data.tasks[1].answer;
    assert.ok(kids.data.task.options.includes(nextAnswer),"旧按钮确实是当题可见选项");
    const staleChoice=kidsEvent(kids,{value:nextAnswer});
    kids.choose(kidsEvent(kids,{value:kids.data.task.answer}));
    const staleNext=kidsEvent(kids);
    kids.next(staleNext);assert.equal(kids.data.index,1);assert.equal(kids.data.correct,false);
    unchanged(()=>{kids.choose(staleChoice);kids.next(staleNext);});
    for(const input of [undefined,{},event({}),event({taskToken:kids.data.taskToken,value:kids.data.task.answer}),
      kidsEvent(kids,{taskId:"not-this-task",value:kids.data.task.answer}),
      kidsEvent(kids,{taskIndex:0,value:kids.data.task.answer}),
      kidsEvent(kids,{taskToken:kids.data.taskToken-1,value:kids.data.task.answer}),
      kidsEvent(kids,{taskToken:[kids.data.taskToken],value:kids.data.task.answer}),
      kidsEvent(kids,{taskIndex:true,value:kids.data.task.answer})]) unchanged(()=>kids.choose(input));
    const wrong=kids.data.task.options.find(v=>v!==kids.data.task.answer);
    kids.choose(kidsEvent(kids,{taskToken:String(kids.data.taskToken),taskIndex:String(kids.data.index),value:wrong}));
    assert.equal(kids.data.picked,wrong);assert.equal(kids.data.correct,false);
    kids.help();const fields=()=>{const copy={...kids.data};delete copy.taskToken;delete copy.gardenToken;return JSON.stringify(copy);};
    const kept=fields(),hidden=kidsEvent(kids,{value:kids.data.task.answer}),token=kids.data.taskToken,gardenToken=kids.data.gardenToken;
    kids.onHide();unchanged(()=>kids.choose(hidden));kids.onShow();
    assert.equal(fields(),kept);assert.notEqual(kids.data.taskToken,token);assert.notEqual(kids.data.gardenToken,gardenToken);
    unchanged(()=>kids.choose(hidden));
    kids.choose(kidsEvent(kids,{value:kids.data.task.answer}));assert.equal(kids.data.correct,true);
    unchanged(()=>{kids.choose(staleChoice);kids.next(staleNext);});
    kids.next(kidsEvent(kids));assert.equal(kids.data.index,2);
    kids.begin(game,1,17);const oldRound=kidsEvent(kids,{value:kids.data.task.answer}),sameId=kids.data.task.id;
    kids.menu();kids.begin(game,1,17);assert.equal(kids.data.task.id,sameId);
    unchanged(()=>{kids.choose(oldRound);kids.next(oldRound);});
    for(let i=0;i<5;i++){kids.choose(kidsEvent(kids,{value:kids.data.task.answer}));assert.equal(kids.data.correct,true);kids.next(kidsEvent(kids));}
    assert.equal(kids.data.view,"done");assert.equal(storage.get("family-play:v1").stickers.filter(s=>s===game).length,1);
    unchanged(()=>{kids.next(kidsEvent(kids));kids.choose(oldRound);});
  }
  const old=kidsEvent(kids,{value:kids.data.task.answer});kids.onUnload();
  unchanged(()=>{kids.choose(old);kids.next(old);});
  const wxml=readFileSync(new URL("../miniprogram/src/pages/family-kids/family-kids.wxml",import.meta.url),"utf8");
  const tags=[...wxml.matchAll(/<button\b[^>]*\bbindtap="(add|remove|serve|choose|next)"[^>]*>/g)];
  assert.equal(tags.length,6);assert.equal(tags.filter(m=>m[1]==="choose").length,2);
  for(const [tag] of tags){assert.match(tag,/data-task-token="{{taskToken}}"/);assert.match(tag,/data-task-index="{{index}}"/);assert.match(tag,/data-task-id="{{task.id}}"/);}
});

test("厨房数量与下一题拒绝旧任务及示范前事件，非法输入仍触发休息", async () => {
  const {page,storage,event}=harness();
  const home=await page("home");home.onLoad();home.kids();home.confirmPlay();
  const kids=await page("kids");kids.onLoad();kids.onShow();kids.begin("kitchen",1,17);
  const actions=["add","remove","serve","choose","next"];
  const unchanged=fn=>{const before=JSON.stringify(kids.data),stickers=JSON.stringify(storage.get("family-play:v1").stickers);fn();assert.equal(JSON.stringify(kids.data),before);assert.equal(JSON.stringify(storage.get("family-play:v1").stickers),stickers);};
  const first=kidsEvent(kids);
  kids.add(first);kids.add(first);assert.equal(kids.data.count,2);
  kids.remove(first);assert.equal(kids.data.count,1);assert.equal(kids.data.correct,false);
  while(kids.data.count<kids.data.task.target)kids.add(first);
  while(kids.data.count>kids.data.task.target)kids.remove(first);
  kids.serve(first);assert.equal(kids.data.correct,true);kids.next(kidsEvent(kids));assert.equal(kids.data.count,0);
  unchanged(()=>{for(const name of actions)kids[name](first);});
  const beforeDemo=kidsEvent(kids);kids.demo();const duringDemo=kidsEvent(kids);
  unchanged(()=>{for(const name of actions){kids[name](beforeDemo);kids[name](duringDemo);}});
  kids.closeDemo();
  unchanged(()=>{for(const name of actions){kids[name](beforeDemo);kids[name](duringDemo);}});
  kids.add(kidsEvent(kids));const hidden=kidsEvent(kids),count=kids.data.count,plate=JSON.stringify(kids.data.plate);
  kids.onHide();unchanged(()=>{for(const name of actions)kids[name](hidden);});kids.onShow();
  assert.equal(kids.data.count,count);assert.equal(JSON.stringify(kids.data.plate),plate);
  unchanged(()=>{for(const name of actions)kids[name](hidden);});
  for(const input of [undefined,{},event({}),kidsEvent(kids,{taskId:"k0"}),kidsEvent(kids,{taskIndex:99}),kidsEvent(kids,{taskToken:-1}),kidsEvent(kids,{taskToken:null}),kidsEvent(kids,{taskIndex:[]})])
    unchanged(()=>{for(const name of actions)kids[name](input);});
  while(kids.data.count>0)kids.remove(kidsEvent(kids));kids.serve(kidsEvent(kids));assert.equal(kids.data.correct,false);assert.equal(kids.data.hint,true);
  while(kids.data.count<kids.data.task.target)kids.add(kidsEvent(kids));
  assert.equal(kids.data.correct,false);kids.serve(kidsEvent(kids));assert.equal(kids.data.correct,true);kids.next(kidsEvent(kids));
  const state=storage.get("family-play:v1");state.budget={used:1e7,active:null,restUntil:0};storage.set("family-play:v1",state);
  kids.add(event({}));assert.equal(kids.data.view,"rest");assert.equal(kids.data.correct,false);
  state.budget={used:0,active:null,restUntil:0};storage.set("family-play:v1",state);kids.clock();kids.openMaker();
  unchanged(()=>{for(const name of actions)kids[name](kidsEvent(kids));});
  kids.onUnload();
});


test("儿童六处按钮按实际WXML循环作用域传任务字段，三游戏五题可完成", async () => {
  const {page,storage,event}=harness();
  const home=await page("home");home.onLoad();home.kids();home.confirmPlay();
  const kids=await page("kids");kids.onLoad();kids.onShow();
  const xml=readFileSync(new URL("../miniprogram/src/pages/family-kids/family-kids.wxml",import.meta.url),"utf8");
  const tags=[...xml.matchAll(/<button\b[^>]*\bbindtap="(add|remove|serve|choose|next)"[^>]*>/g)];
  const get=(scope,path)=>path.split(".").reduce((value,key)=>value?.[key],scope);
  function button(name,position=0) {
    const choices=tags.filter(t=>t[1]===name);
    const tag=choices[name==="choose"&&kids.data.game==="garden"?1:0]?.[0];
    assert.ok(tag,name);
    const scope={...kids.data},loop=tag.match(/wx:for="{{([\w.]+)}}"/);
    if(loop) {
      const rows=get(scope,loop[1]);assert.ok(Array.isArray(rows));
      scope[tag.match(/wx:for-index="([^"]+)"/)?.[1]??"index"]=position;
      scope[tag.match(/wx:for-item="([^"]+)"/)?.[1]??"item"]=rows[position];
    }
    const dataset={};
    for(const [attribute,key]of [["task-token","taskToken"],["task-index","taskIndex"],["task-id","taskId"],["value","value"]]) {
      const binding=tag.match(new RegExp('data-'+attribute+'="{{([\\w.]+)}}"'));
      if(attribute!=="value")assert.ok(binding,attribute);
      if(binding)dataset[key]=get(scope,binding[1]);
    }
    assert.equal(dataset.taskToken,kids.data.taskToken,name);
    assert.equal(dataset.taskIndex,kids.data.index,name+"不得把循环位置当成任务序号");
    assert.equal(dataset.taskId,kids.data.task.id,name);
    return event(dataset);
  }
  for(const game of ["kitchen","train","garden"]) {
    kids.begin(game,1,17);
    for(let turn=0;turn<5;turn++) {
      if(game==="kitchen") {
        kids.add(button("add"));kids.add(button("add"));
        for(const position of [1,0]){const count=kids.data.count;kids.remove(button("remove",position));assert.equal(kids.data.count,count-1);}
        const target=kids.data.task.target;for(let n=0;n<target;n++)kids.add(button("add"));
        assert.equal(kids.data.correct,false);kids.serve(button("serve"));
      } else {
        for(let position=0;position<kids.data.task.options.length;position++)button("choose",position);
        const wrong=kids.data.task.options.findIndex(v=>v!==kids.data.task.answer);
        kids.choose(button("choose",wrong));assert.equal(kids.data.correct,false);
        kids.choose(button("choose",kids.data.task.options.indexOf(kids.data.task.answer)));
      }
      assert.equal(kids.data.correct,true);kids.next(button("next"));
      assert.equal(kids.data.index,turn+1);
    }
    assert.equal(kids.data.view,"done");assert.equal(storage.get("family-play:v1").stickers.filter(s=>s===game).length,1);
  }
  kids.onUnload();
});

test("动作音乐火车创作、有限播放、补格和现实自述相互独立，旧事件不能作用新阶段", async () => {
  const {page,event,storage,timers,audios}=harness();
  const home=await page('home');home.onLoad();home.kids();home.confirmPlay();
  const team=await page('team');team.onShow();team.select(event({id:'motion'}));
  motionDo(team,'pick',{move:'wave'});assert.equal(team.data.motion.moves[0],null,'交接不能编动作');
  motionDo(team,'direct');assert.equal(team.data.task.id,'c4');assert.equal(team.data.view,'play');
  motionDo(team,'play');assert.equal(team.data.motion.phase,'edit');assert.equal(team._motionTimer,null);
  motionDo(team,'length',{value:3});
  for(const move of ['wave','clap','palms'])motionDo(team,'pick',{move});
  assert.deepEqual(Array.from(team.data.motionSlots,s=>s.actor),['大人','孩子','大人']);
  const oldPick=motionEvent(team,{action:'pick',move:'clap'});
  motionDo(team,'play');assert.equal(team.data.motion.cursor,0);assert.equal(audios.length,0,'默认静音');
  const oldTick=timers.get(team._motionTimer);assert.equal(typeof oldTick,'function');
  oldTick();assert.equal(team.data.motion.cursor,1);
  motionDo(team,'pause');assert.equal(team.data.motion.phase,'paused');
  const frozen=JSON.stringify(team.data.motion);oldTick();team.motionAction(oldPick);assert.equal(JSON.stringify(team.data.motion),frozen);
  motionDo(team,'sound');assert.equal(audios.length,0,'开声音不自动播放');
  motionDo(team,'resume');assert.equal(team.data.motion.cursor,1);assert.ok(audios.length>=2);
  const tick=timers.get(team._motionTimer);for(let i=0;i<5;i++)tick();
  assert.equal(team.data.motion.phase,'finished');assert.equal(team.data.motion.cursor,5);assert.equal(team._motionTimer,null);
  assert.ok(audios.every(a=>a.destroyed));assert.equal(team.data.correct,false);
  motionDo(team,'challenge');const {gap,moves}=team.data.motion.challenge;
  const oldAnswer=motionEvent(team,{action:'answer',move:moves[gap]});
  motionDo(team,'answer',{move:team.data.motionChoices.find(m=>m.id!==moves[gap]).id});
  assert.equal(team.data.motion.challenge.status,'wrong');motionDo(team,'hint');
  assert.equal(team.data.motion.challenge.hint,true);assert.equal(team.data.motionGroups[1].beats[gap].move,null);
  assert.equal(new Set(team.data.motionGroups.map(group=>group.index)).size,2,'两组车厢有实际稳定key，不能把数组下标误当item属性');
  motionDo(team,'answer',{move:moves[gap]});assert.equal(team.data.motion.challenge.status,'right');
  assert.equal(team.data.correct,false);assert.deepEqual(storage.get('family-play:v1').stickers,[]);
  motionDo(team,'swap');assert.equal(team.data.motion.leader,'child');assert.equal(team.data.motion.challenge,null);
  const changed=JSON.stringify(team.data.motion);team.motionAction(oldAnswer);assert.equal(JSON.stringify(team.data.motion),changed);
  motionDo(team,'slot',{index:1});motionDo(team,'pick',{move:'wave'});
  assert.deepEqual(Array.from(team.data.motion.moves),['wave','wave','palms']);
  motionDo(team,'challenge');motionDo(team,'skip');assert.equal(team.data.correct,false);
  motionDo(team,'confirm');assert.equal(team.data.correct,true);assert.deepEqual(storage.get('family-play:v1').stickers,[]);
  team.next();assert.equal(team.data.view,'play','无身份的旧next不能替代新确认页按钮');
  motionDo(team,'complete');assert.equal(team.data.view,'done');assert.deepEqual(storage.get('family-play:v1').stickers,['team']);
  team.onUnload();assert.equal(timers.size,0);
});

test("动作演示独立8100ms且不自动恢复，所有阶段预算临界后台都清理旧事件和声音", async () => {
  const originalNow=Date.now;let now=originalNow();Date.now=()=>now;
  try {
    for(const phase of ['edit','playing','paused','finished','challenge','challenge-result','demo']){
      const {page,event,storage,timers,audios}=harness();
      const home=await page('home');home.onLoad();home.kids();home.confirmPlay();
      const team=await page('team');team.onShow();team.select(event({id:'motion'}));motionDo(team,'direct');
      motionDo(team,'pick',{move:'clap'});motionDo(team,'pick',{move:'wave'});motionDo(team,'sound');
      if(['playing','paused','finished','demo'].includes(phase))motionDo(team,'play');
      if(phase==='paused')motionDo(team,'pause');
      if(phase==='finished'){const tick=timers.get(team._motionTimer);for(let i=0;i<4;i++)tick();}
      if(['challenge','challenge-result'].includes(phase)){motionDo(team,'challenge');if(phase==='challenge-result')motionDo(team,'skip');}
      if(phase==='demo'){
        const before=JSON.stringify(team.data.motion.moves);motionDo(team,'pause');motionDo(team,'demo');
        const demo=timers.get(team._demoTimer);for(let i=0;i<9;i++)demo();
        assert.equal(team.data.motionDemo,false);assert.equal(team.data.motion.phase,'paused');
        assert.equal(JSON.stringify(team.data.motion.moves),before);assert.equal(team.data.correct,false);
        motionDo(team,'demo');
      }
      const callbacks=[...timers.values()],oldConfirm=motionEvent(team,{action:'confirm'}),oldSound=motionEvent(team,{action:'sound'});
      const state=storage.get('family-play:v1');state.limit=5;state.budget={used:299999,active:now-2,restUntil:0};storage.set('family-play:v1',state);
      team.onHide();assert.equal(team.data.rest,true,phase);assert.equal(team.data.view,'menu');assert.equal(timers.size,0);
      assert.ok(audios.every(a=>a.destroyed));const count=audios.length;
      now+=600001;team.onShow();assert.equal(team.data.rest,false);assert.equal(team.data.view,'menu');
      for(const callback of callbacks)callback();team.motionAction(oldConfirm);team.motionAction(oldSound);
      assert.equal(team.data.view,'menu');assert.equal(team.data.correct,false);assert.equal(audios.length,count);
      assert.deepEqual(storage.get('family-play:v1').stickers,[]);
      team.onHide();const kids=await page('kids');kids.onShow();
      const budget=JSON.stringify(storage.get('family-play:v1').budget);team.onUnload();
      assert.equal(JSON.stringify(storage.get('family-play:v1').budget),budget,'重复卸载不改其他页面预算');kids.onUnload();
    }
  } finally {Date.now=originalNow;}
});

test("声音布尔偏好兼容旧脏存储、写入失败与清除，声音错误和中断不伪造完成", async () => {
  for(const value of [undefined,false,'true',1,{},[],null,true]){
    const {page,event,storage,audios,faults,interruptions}=harness();
    const home=await page('home');home.onLoad();home.kids();home.confirmPlay();
    storage.set('family-play:v1',{...storage.get('family-play:v1'),soundEnabled:value});
    const team=await page('team');team.onShow();assert.equal(team.data.soundEnabled,value===true);
    team.select(event({id:'motion'}));motionDo(team,'direct');motionDo(team,'pick',{move:'clap'});motionDo(team,'pick',{move:'wave'});
    if(value!==true){faults.save=true;motionDo(team,'sound');assert.equal(team.data.soundEnabled,true);faults.save=false;}
    motionDo(team,'play');assert.ok(audios.length>=2);
    const oldInterrupt=[...interruptions][0];oldInterrupt();assert.equal(team.data.motion.phase,'paused');assert.ok(audios.every(a=>a.destroyed));
    team.onHide();team.onShow();const before=JSON.stringify(team.data.motion);oldInterrupt();assert.equal(JSON.stringify(team.data.motion),before);
    if(!team.data.soundEnabled)motionDo(team,'sound');faults.audio=true;motionDo(team,'resume');
    assert.equal(team.data.motion.phase,'playing');assert.match(team.data.soundMessage,/声音暂不可用/);assert.equal(team.data.correct,false);
    team.onUnload();const mine=await page('mine');mine.onShow();mine.clear();
    assert.equal(storage.has('family-play:v1'),false);team.onShow();assert.equal(team.data.soundEnabled,false);team.onUnload();
  }
  const xml=readFileSync(join(root,'miniprogram/src/pages/family-team/family-team.wxml'),'utf8');
  const tags=[...xml.matchAll(/<button\b[^>]*bindtap="motionAction"[^>]*>/g)];assert.ok(tags.length>20);
  for(const [tag]of tags){assert.ok(tag.includes('data-motion-token="{{motionToken}}"'));assert.ok(tag.includes('data-action="'));}
});

test("全局音频静音选项按run设置，旧失败无效，当前失败只静音不阻断有限播放",async()=>{
  const {page,event,timers,audios,audioOptions,faults}=harness();
  const home=await page('home');home.onLoad();home.kids();home.confirmPlay();
  const team=await page('team');team.onShow();team.select(event({id:'motion'}));motionDo(team,'direct');
  motionDo(team,'pick',{move:'wave'});motionDo(team,'pick',{move:'clap'});motionDo(team,'sound');motionDo(team,'play');
  assert.equal(audioOptions.length,1);assert.equal(audioOptions[0].obeyMuteSwitch,true);
  const oldFail=audioOptions[0].fail;motionDo(team,'pause');motionDo(team,'resume');
  const live=audios.filter(a=>!a.destroyed);oldFail();assert.ok(live.every(a=>!a.destroyed));assert.equal(team.data.motion.phase,'playing');
  audioOptions.at(-1).fail();assert.ok(audios.every(a=>a.destroyed));assert.equal(team.data.motion.phase,'playing');
  const tick=timers.get(team._motionTimer);for(let n=0;n<4;n++)tick();assert.equal(team.data.motion.phase,'finished');assert.equal(team.data.correct,false);
  faults.audioOption=true;motionDo(team,'swap');motionDo(team,'play');assert.match(team.data.soundMessage,/声音暂不可用/);
  assert.ok(audios.every(a=>a.destroyed));assert.equal(team.data.motion.phase,'playing');team.onUnload();
});

test("同一播放和演示帧更新不吞暂停静音退出，换run后旧控制仍失效",async()=>{
  for(const action of ['pause','sound','end','close-demo']){
    const {page,event,timers,audios,storage}=harness();
    const home=await page('home');home.onLoad();home.kids();home.confirmPlay();
    const team=await page('team');team.onShow();team.select(event({id:'motion'}));motionDo(team,'direct');
    motionDo(team,'pick',{move:'wave'});motionDo(team,'pick',{move:'clap'});motionDo(team,'sound');motionDo(team,'play');
    if(action==='close-demo'){motionDo(team,'pause');motionDo(team,'demo');}
    const held=motionEvent(team,{action}),token=team.data.motionToken;
    timers.get(action==='close-demo'?team._demoTimer:team._motionTimer)();
    assert.equal(team.data.motionToken,token,'同一持续上下文保持暂停/退出控制身份');
    team.motionAction(held);
    if(action==='pause'||action==='close-demo'){assert.equal(team.data.motion.phase,'paused');assert.equal(team.data.motionDemo,false);}
    if(action==='sound'){assert.equal(team.data.soundEnabled,false);assert.equal(team.data.motion.phase,'playing');}
    if(action==='end')assert.equal(team.data.view,'menu');
    assert.ok(audios.every(a=>a.destroyed),action);assert.deepEqual(storage.get('family-play:v1').stickers,[]);
    if(action==='end'){team.select(event({id:'motion'}));motionDo(team,'direct');motionDo(team,'pick',{move:'clap'});motionDo(team,'pick',{move:'wave'});}
    if(action==='pause'||action==='close-demo')motionDo(team,'resume');
    if(action==='sound'){motionDo(team,'pause');motionDo(team,'sound');motionDo(team,'resume');}
    if(action==='close-demo'){motionDo(team,'pause');motionDo(team,'demo');}
    const before=JSON.stringify(team.data.motion),sounds=audios.length,demo=team.data.motionDemo;
    team.motionAction(held);assert.equal(JSON.stringify(team.data.motion),before);assert.equal(team.data.motionDemo,demo);assert.equal(audios.length,sounds,'新run不接受旧控件');
    team.onUnload();assert.equal(timers.size,0);assert.ok(audios.every(a=>a.destroyed));
  }
});

test("动作示范按两次选取四拍缺格结果停留8100ms，结果完整保持1800ms",async()=>{
  const {page,event,timers,storage}=harness();
  const home=await page('home');home.onLoad();home.kids();home.confirmPlay();
  const team=await page('team');team.onShow();team.select(event({id:'motion'}));motionDo(team,'direct');
  motionDo(team,'pick',{move:'palms'});motionDo(team,'pick',{move:'clap'});
  const work=JSON.stringify(team.data.motion);
  motionDo(team,'demo');
  const tick=timers.get(team._demoTimer),frames=[team.data.motionDemoLine];
  for(let elapsed=900;elapsed<=7200;elapsed+=900){tick();assert.equal(team.data.motionDemo,true);frames.push(team.data.motionDemoLine);}
  assert.match(frames[0],/大人/);assert.match(frames[1],/孩子/);
  for(let beat=1;beat<=4;beat++)assert.match(frames[beat+1],new RegExp('第'+beat+'拍'));
  assert.match(frames[6],/补回/);assert.match(frames[7],/补回来了/);assert.equal(frames[8],frames[7]);
  assert.equal(JSON.stringify(team.data.motion),work);assert.equal(team.data.correct,false);
  tick();assert.equal(team.data.motionDemo,false);assert.equal(team._demoTimer,null);
  assert.deepEqual(storage.get('family-play:v1').stickers,[]);team.onUnload();
});

test("动作火车实际模板聚焦各阶段操作，旧玩法经可见入口保留且交接仍可退出",async()=>{
  const {page,event,timers,storage}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();
  const team=await page('team');team.onShow();team.select(event({id:'motion'}));
  team.start();team.choose(event({index:team.data.task.answer}));team.next();
  assert.equal(team.data.view,'handoff');assert.equal(team.data.task.id,'c4');
  const exit=visibleTeamButtons(team).find(b=>b.handler==='menu');assert.ok(exit);team.menu({currentTarget:{dataset:exit.dataset}});assert.equal(team.data.view,'menu');
  team.select(event({id:'motion'}));motionDo(team,'direct');
  const actions=()=>visibleTeamButtons(team).map(b=>b.dataset.action);
  function check(count,expected){const slots=['paused','finished'].includes(team.data.motion.phase)?Array(team.data.motion.length).fill('slot'):[];assert.equal(actions().length,count+slots.length,team.data.motion.phase);assert.deepEqual(actions().sort(),[...expected,...slots].sort());assert.equal(actions().filter(a=>a==='end').length,1);}
  const edit=['end','sound','slot','slot','pick','pick','pick','play','options'];check(9,edit);
  assert.equal(visibleTeamButtons(team).find(b=>b.dataset.action==='play').disabled,true);
  motionDo(team,'options');assert.equal(actions().length,13);motionDo(team,'length',{value:3});assert.equal(team.data.motionOptionsOpen,false);check(10,[...edit,'slot']);
  for(const move of ['clap','clap','wave'])motionDo(team,'pick',{move});check(11,[...edit,'slot','confirm']);
  motionDo(team,'options');assert.equal(actions().length,17);motionDo(team,'swap');assert.equal(team.data.motion.leader,'child');assert.deepEqual(Array.from(team.data.motion.moves),['clap','clap','wave']);
  motionDo(team,'step');check(6,['end','sound','resume','step','options','confirm']);
  motionDo(team,'options');assert.equal(actions().length,12);motionDo(team,'replay');check(4,['end','sound','pause','confirm']);
  motionDo(team,'pause');motionDo(team,'step');motionDo(team,'resume');const tick=timers.get(team._motionTimer);for(let i=0;i<6;i++)tick();
  check(6,['end','sound','challenge','swap','options','confirm']);assert.ok(visibleTeamButtons(team).find(b=>b.dataset.action==='challenge').attrs.class.includes('primary'));
  motionDo(team,'options');assert.equal(actions().length,11);motionDo(team,'slot',{index:0});motionDo(team,'challenge');
  check(9,['end','sound','answer','answer','answer','hint','skip','options','confirm']);motionDo(team,'options');assert.equal(actions().length,11);
  motionDo(team,'hint');motionDo(team,'skip');check(5,['end','sound','swap','options','confirm']);motionDo(team,'options');assert.equal(actions().length,7);
  motionDo(team,'demo');assert.deepEqual(actions(),['close-demo']);motionDo(team,'close-demo');assert.equal(team.data.motion.phase,'challenge-result');
  assert.equal(team.data.correct,false);assert.deepEqual(storage.get('family-play:v1').stickers,[]);
  motionDo(team,'confirm');check(4,['end','sound','complete','reset']);motionDo(team,'reset');assert.equal(team.data.correct,false);
  motionDo(team,'length',{value:2});motionDo(team,'pick',{move:'palms'});motionDo(team,'pick',{move:'palms'});check(10,[...edit,'confirm']);
  motionDo(team,'confirm');motionDo(team,'complete');assert.deepEqual(storage.get('family-play:v1').stickers,['team']);team.onUnload();
});

test("动作作品舞台逐拍对应两组车厢，相同动作交替落拍且暂停后台示范保持静态",async()=>{
  for(const moves of [['wave','clap'],['clap','clap'],['wave','clap','palms'],['palms','palms','palms']]){
    const {page,event,timers,audios,storage}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();
    const team=await page('team');team.onShow();team.select(event({id:'motion'}));motionDo(team,'direct');
    const nodes=c=>templateElements(team,'team').filter(n=>n.className?.split(/\s+/).includes(c));
    if(moves.length===3)motionDo(team,'length',{value:3});
    assert.equal(nodes('motion-workshop').length,1);assert.equal(nodes('motion-work-group').length,1);
    assert.ok(visibleTeamButtons(team).filter(b=>b.dataset.action==='slot').every(b=>b.ariaLabel.includes('还没选动作')));
    for(const move of moves)motionDo(team,'pick',{move});
    assert.deepEqual(Array.from(team.data.motionSlots,s=>s.label),moves.map(id=>team.data.motionChoices.find(c=>c.id===id).label));
    assert.ok(visibleTeamButtons(team).filter(b=>b.dataset.action==='slot').every(b=>!b.ariaLabel.includes('还没选动作')));
    assert.equal(nodes('motion-stage-icon')[0].attrs['wx:key'],undefined,'大图不按拍号重建');
    motionDo(team,'play');
    for(let pos=0;pos<moves.length*2;pos++){
      const card=team.data.motionChoices.find(c=>c.id===moves[pos%moves.length]);
      assert.equal(team.data.motionStage.position,pos);assert.equal(team.data.motionStage.icon,card.icon);
      assert.equal(team.data.motionStage.pose,card.id);assert.equal(nodes('motion-pose-'+card.id).length,1);
      const actor=nodes('motion-bunny')[0];assert.ok(actor);assert.equal(actor.attrs['wx:if'],undefined);assert.equal(actor.attrs['wx:key'],undefined);
      const parts=nodes('motion-bunny-arm');assert.equal(parts.length,2);assert.ok(parts.every(n=>!n.handler&&!n.attrs['wx:if']&&!n.attrs['wx:key']));assert.equal(nodes('motion-bunny-swing').length,2);
      assert.equal(nodes('motion-bunny-marker')[0].text,'');assert.equal(nodes('motion-stage-icon')[0].attrs['aria-hidden'],'true');
      assert.equal(team.data.motionStage.label,`第${pos+1}/${moves.length*2}拍 · ${card.label}`);
      const pulse=pos%2===0?'a':'b';assert.equal(team.data.motionStage.pulse,pulse);assert.equal(nodes('motion-pulse-'+pulse).length,1);
      assert.equal(nodes('motion-workshop').length,1);assert.equal(nodes('motion-work-group').length,2);
      const active=nodes('motion-current');assert.equal(active.length,1);assert.match(active[0].ariaLabel,new RegExp(`第${Math.floor(pos/moves.length)+1}组，第${pos%moves.length+1}节，${card.label}`));
      assert.ok(nodes('motion-car').every(n=>n.attrs['wx:key']==='position'&&!n.handler));
      timers.get(team._motionTimer)();
    }
    assert.equal(team.data.motion.phase,'finished');assert.equal(team.data.motionStage.kind,'arrived');assert.equal(team.data.motionStage.pose,'neutral');assert.equal(nodes('motion-bunny-marker')[0].text,'🚉');assert.equal(team.data.motionStage.pulse,'');assert.equal(nodes('motion-current').length,1);
    motionDo(team,'swap');motionDo(team,'play');const heldPause=motionEvent(team,{action:'pause'});timers.get(team._motionTimer)();team.motionAction(heldPause);
    assert.equal(team.data.motion.phase,'paused');assert.equal(team.data.motionStage.pose,moves[1]);assert.equal(nodes('motion-pulse-a').length+nodes('motion-pulse-b').length,0);
    motionDo(team,'step');assert.equal(team.data.motionStage.position,2);assert.equal(team.data.motionStage.pose,moves[2%moves.length]);assert.equal(team.data.motionStage.pulse,'');
    motionDo(team,'resume');assert.equal(team.data.motionStage.pulse,'a');team.onHide();team.onShow();
    assert.equal(team.data.motion.phase,'paused');assert.equal(team.data.motionStage.pulse,'');assert.equal(team._motionTimer,null);
    motionDo(team,'demo');assert.equal(team.data.motionDemo,true);assert.equal(nodes('motion-pulse-a').length+nodes('motion-pulse-b').length,0);motionDo(team,'close-demo');
    motionDo(team,'confirm');assert.equal(nodes('motion-workshop').length,0);assert.deepEqual(storage.get('family-play:v1').stickers,[]);assert.equal(audios.length,0);team.onUnload();
  }
});

test("动作作品舞台补格仅正确后恢复第二组，错选提示跳过不在大图或缺口泄露答案",async()=>{
  for(const moves of [['wave','clap'],['wave','clap','palms']])for(const outcome of ['right','skipped']){
    const {page,event,storage,audios}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();
    const team=await page('team');team.onShow();team.select(event({id:'motion'}));motionDo(team,'direct');if(moves.length===3)motionDo(team,'length',{value:3});for(const move of moves)motionDo(team,'pick',{move});
    const nodes=c=>templateElements(team,'team').filter(n=>n.className?.split(/\s+/).includes(c));
    for(let gap=0;gap<moves.length;gap++){
      motionDo(team,'challenge');assert.equal(team.data.motion.challenge.gap,gap);
      const hidden=()=>{assert.equal(team.data.motionStage.pose,'neutral');assert.equal(nodes('motion-pose-neutral').length,1);assert.equal(nodes('motion-bunny-marker')[0].text,'？');assert.equal(team.data.motionStage.icon,'？');assert.equal(team.data.motionStage.position,-1);assert.equal(team.data.motionGroups[1].beats[gap].move,null);assert.equal(nodes('motion-gap').length,1);assert.equal(nodes('motion-current').length,0);assert.equal(nodes('motion-stage-icon')[0].text.trim(),'？');assert.deepEqual(Array.from(team.data.motionGroups[0].beats,b=>b.move),moves);};
      hidden();assert.equal(nodes('motion-reference').length,0);
      const wrong=team.data.motionChoices.find(c=>c.id!==moves[gap]).id;motionDo(team,'answer',{move:wrong});assert.equal(team.data.motion.challenge.status,'wrong');hidden();
      motionDo(team,'hint');hidden();assert.equal(nodes('motion-reference').length,1);assert.match(nodes('motion-reference')[0].text,/看这里/);
      if(outcome==='right'){
        motionDo(team,'answer',{move:moves[gap]});assert.equal(team.data.motionStage.pose,moves[gap]);assert.equal(nodes('motion-pose-'+moves[gap]).length,1);assert.equal(nodes('motion-bunny-marker')[0].text,'');assert.equal(team.data.motionStage.kind,'restored');assert.equal(team.data.motionGroups[1].beats[gap].move,moves[gap]);assert.equal(nodes('motion-gap').length,0);
        const restored=nodes('motion-car').filter(n=>n.ariaLabel.includes('补回了'));assert.equal(restored.length,1);assert.match(restored[0].ariaLabel,new RegExp(`第2组，第${gap+1}节`));assert.match(restored[0].text,/补回了/);
      }else{motionDo(team,'skip');assert.equal(team.data.motionStage.kind,'skipped');hidden();assert.equal(nodes('motion-car').filter(n=>n.ariaLabel.includes('补回了')).length,0);}
      assert.equal(team.data.motionStage.pulse,'');assert.equal(team.data.correct,false);assert.deepEqual(storage.get('family-play:v1').stickers,[]);assert.equal(audios.length,0);motionDo(team,'swap');assert.deepEqual(Array.from(team.data.motion.moves),moves);
    }
    team.onUnload();
  }
});

test('小兔编辑预览跟随当前槽，改一节只改变该位置两组演出，换人保留作品且不加时钟或声音',async()=>{
 const {page,event,timers,audios,storage}=harness(),home=await page('home');home.onLoad();home.kids();home.confirmPlay();const p=await page('team');p.onShow();p.select(event({id:'motion'}));motionDo(p,'direct');motionDo(p,'length',{value:3});
 const pose=()=>p.data.motionStage.pose,actor=()=>templateElements(p,'team').find(n=>n.className?.split(' ').includes('motion-bunny'));
 assert.equal(pose(),'neutral');assert.equal(p.data.motionStage.icon,'＋');
 for(const move of ['clap','wave']){motionDo(p,'pick',{move});assert.equal(pose(),'neutral','自动转到下一空槽应预览空位，不缓存刚选动作');assert.equal(p.data.motionStage.pulse,'');}
 motionDo(p,'pick',{move:'palms'});assert.equal(pose(),'palms');assert.match(p.data.motionStage.label,/摊开手/);
 motionDo(p,'slot',{index:0});assert.equal(pose(),'clap');motionDo(p,'slot',{index:1});assert.equal(pose(),'wave');motionDo(p,'pick',{move:'clap'});assert.equal(pose(),'clap');assert.deepEqual(Array.from(p.data.motion.moves),['clap','clap','palms']);
 assert.equal(actor().children.filter(n=>n.className?.split(' ').includes('motion-bunny-arm')).length,2);assert.equal(timers.size,1);assert.equal(audios.length,0);motionDo(p,'play');const tick=timers.get(p._motionTimer),token=p.data.motionToken,run=p._playEpoch,frames=[];
 for(let i=0;i<6;i++){frames.push(pose());assert.equal(p.data.motionToken,token);assert.equal(p._playEpoch,run);assert.equal(timers.size,2);tick();}
 assert.deepEqual(frames,['clap','clap','palms','clap','clap','palms']);assert.equal(p.data.motion.phase,'finished');assert.equal(pose(),'neutral');assert.equal(timers.size,1);
 motionDo(p,'swap');assert.equal(p.data.motion.leader,'child');assert.deepEqual(Array.from(p.data.motion.moves),['clap','clap','palms']);assert.equal(pose(),'clap');assert.equal(p.data.correct,false);assert.deepEqual(storage.get('family-play:v1').stickers,[]);assert.equal(audios.length,0);p.onUnload();
});

test("玩法面板独立代次拒绝收起重开旧操作，核心控制不因开合失效",async()=>{
  const {page,event,storage,audios}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();
  const team=await page('team');team.onShow();team.select(event({id:'motion'}));motionDo(team,'direct');
  motionDo(team,'pick',{move:'clap'});motionDo(team,'pick',{move:'wave'});
  const capture=action=>({currentTarget:{dataset:{...visibleTeamButtons(team).find(b=>b.dataset.action===action).dataset}}});
  const token=team.data.motionToken,run=team._playEpoch,work=JSON.stringify(team.data.motion),sound=capture('sound'),confirm=capture('confirm'),end=capture('end'),toggle=capture('options');
  team.motionAction(toggle);const oldLength=capture('length'),oldDemo=capture('demo');
  for(const missing of [{action:'length',value:3},{action:'demo'},{action:'edit'},{action:'replay'},{action:'challenge'},{action:'step'},{action:'swap'},
    {action:'length',value:3,motionSource:'options'},{action:'sound',motionSource:'options',motionOptionsEpoch:team.data.motionOptionsEpoch},
    {action:'options',motionOptionsEpoch:team.data.motionOptionsEpoch}])team.motionAction(motionEvent(team,missing));
  assert.equal(team.data.soundEnabled,false);assert.equal(team.data.motion.length,2);assert.equal(team.data.motionDemo,false);
  motionDo(team,'options');team.motionAction(toggle);assert.equal(team.data.motionOptionsOpen,false,'旧toggle不能重新打开');
  team.motionAction(oldLength);team.motionAction(oldDemo);motionDo(team,'options');team.motionAction(oldLength);team.motionAction(oldDemo);
  assert.equal(team.data.motion.length,2);assert.equal(team.data.motionDemo,false);assert.equal(JSON.stringify(team.data.motion),work);
  assert.equal(team.data.motionToken,token);assert.equal(team._playEpoch,run);assert.equal(audios.length,0);assert.equal(team.data.correct,false);
  team.motionAction(sound);assert.equal(team.data.soundEnabled,true);assert.equal(team.data.motionOptionsOpen,true);
  team.motionAction(confirm);assert.equal(team.data.correct,true);assert.equal(team.data.motionOptionsOpen,false);assert.deepEqual(storage.get('family-play:v1').stickers,[]);
  motionDo(team,'reset');for(const move of ['wave','wave'])motionDo(team,'pick',{move});
  const exit=capture('end');motionDo(team,'options');motionDo(team,'options');team.motionAction(exit);assert.equal(team.data.view,'menu');
  team.motionAction(end);assert.equal(team.data.view,'menu');team.onUnload();
});

test("玩法面板旧操作跨作品、后台和预算休息失效，不能污染重开作品",async()=>{
  const originalNow=Date.now;let now=originalNow();Date.now=()=>now;
  try{for(const boundary of ['pick','hide','rest']){
    const {page,event,storage}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const team=await page('team');team.onShow();team.select(event({id:'motion'}));motionDo(team,'direct');
    motionDo(team,'options');const old=visibleTeamButtons(team).filter(b=>['length','swap','demo'].includes(b.dataset.action)).map(b=>({currentTarget:{dataset:{...b.dataset}}}));
    if(boundary==='pick')motionDo(team,'pick',{move:'wave'});
    if(boundary==='hide'){team.onHide();team.onShow();}
    if(boundary==='rest'){const state=storage.get('family-play:v1');state.limit=5;state.budget={used:300000,active:null,restUntil:0};storage.set('family-play:v1',state);team.motionAction(old[0]);assert.equal(team.data.rest,true);now+=600001;team.clock();team.select(event({id:'motion'}));motionDo(team,'direct');}
    assert.equal(team.data.motionOptionsOpen,false);motionDo(team,'options');const before=JSON.stringify(team.data.motion);for(const stale of old)team.motionAction(stale);
    assert.equal(JSON.stringify(team.data.motion),before);assert.equal(team.data.motionDemo,false);assert.equal(team.data.correct,false);assert.deepEqual(storage.get('family-play:v1').stickers,[]);team.onUnload();
  }}finally{Date.now=originalNow;}
});
test("双客人普通入口、连续点按、选盘隔离和改单保持作品，旧单盘处理器不能误完成",async()=>{
  const {page,event,storage}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();
  const kids=await page('kids');kids.onLoad();kids.onShow();kids.start(event({game:'kitchen'}));
  assert.equal(kids.data.kitchenRules,2);assert.equal(kids.data.kitchenGuests.length,2);assert.ok(kids.data.task.kitchen);
  kids.begin('kitchen',3,17,2);
  const empty=JSON.stringify(kids.data.kitchen);kitchenDo(kids,'add',{guest:'rabbit',food:'apple'});assert.equal(JSON.stringify(kids.data.kitchen),empty);
  kids.add(kidsEvent(kids));kids.remove(kidsEvent(kids));kids.serve(kidsEvent(kids));kids.help();kids.demo();
  assert.equal(JSON.stringify(kids.data.kitchen),empty);assert.equal(kids.data.correct,false);assert.equal(kids.data.demo,false);
  kitchenDo(kids,'select',{guest:'rabbit'});const token=kids.data.taskToken,rapid=kitchenEvent(kids,{action:'add',guest:'rabbit',food:'apple'});
  kids.kitchenAction(rapid);kids.kitchenAction(rapid);assert.equal(kids.data.kitchen.plates.rabbit.apple,2);assert.equal(kids.data.taskToken,token);
  kitchenDo(kids,'serveGuest',{guest:'rabbit'});assert.equal(kids.data.correct,false);assert.equal(kids.data.kitchen.receipts.rabbit,'retry');
  const plate=JSON.stringify(kids.data.kitchen.plates);kitchenDo(kids,'select',{guest:'bear'});assert.equal(kids.data.kitchen.receipts.rabbit,'retry');
  kids.kitchenAction(rapid);assert.equal(JSON.stringify(kids.data.kitchen.plates),plate,'切盘后旧点击不能误放');
  const take=kitchenEvent(kids,{action:'remove',guest:'rabbit',food:'apple'});kids.kitchenAction(take);kids.kitchenAction(take);
  assert.equal(kids.data.kitchen.plates.rabbit.apple,0);assert.equal(kids.data.kitchen.selected,'bear');assert.equal(kids.data.kitchen.receipts.rabbit,'editing');
  kitchenDo(kids,'add',{guest:'bear',food:'strawberry'});
  const beforeChange=JSON.stringify(kids.data.kitchen.plates),oldAdd=kitchenEvent(kids,{action:'add',guest:'bear',food:'apple'});
  kitchenDo(kids,'changeOrder');assert.equal(kids.data.kitchen.orderChanged,true);assert.equal(JSON.stringify(kids.data.kitchen.plates),beforeChange);
  assert.ok(kids.data.kitchenChange);kids.kitchenAction(oldAdd);assert.equal(JSON.stringify(kids.data.kitchen.plates),beforeChange);
  const changed=JSON.stringify(kids.data.kitchen);kitchenDo(kids,'changeOrder');assert.equal(JSON.stringify(kids.data.kitchen),changed);
  fillKitchen(kids);assert.equal(kids.data.correct,false);assert.equal(kids.data.kitchen.phase,'edit');kids.next(kidsEvent(kids));assert.equal(kids.data.index,0);
  const beforeServe=kitchenEvent(kids,{action:'remove',guest:'rabbit',food:'apple'});serveKitchen(kids);assert.equal(kids.data.correct,true);assert.equal(kids.data.kitchen.phase,'served');
  assert.ok(kids.data.kitchenGuests.every(guest=>guest.matched));const served=JSON.stringify(kids.data.kitchen);kids.kitchenAction(beforeServe);assert.equal(JSON.stringify(kids.data.kitchen),served);
  const next=kidsEvent(kids);kids.next(next);assert.equal(kids.data.index,1);kids.next(next);assert.equal(kids.data.index,1);assert.deepEqual(storage.get('family-play:v1').stickers,[]);
  for(const invalid of [null,{},event({}),kitchenEvent(kids,{action:'add',guest:'__proto__',food:'apple'}),kitchenEvent(kids,{action:'add',guest:'rabbit',food:{}})]){const snapshot=JSON.stringify(kids.data.kitchen);kids.kitchenAction(invalid);assert.equal(JSON.stringify(kids.data.kitchen),snapshot);}
  kids.onUnload();
});

test("双客人10.8秒示范独立逐帧，帧前按钮有效且重播与后台隔离旧回调",async()=>{
  const {page,event,timers,storage}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();
  const kids=await page('kids');kids.onLoad();kids.onShow();kids.begin('kitchen',3,17,2);fillKitchen(kids);
  const pending=kids.data.kitchen.task.changedOrder.guest,first=pending==='rabbit'?'bear':'rabbit';kitchenDo(kids,'select',{guest:first});kitchenDo(kids,'serveGuest',{guest:first});kitchenDo(kids,'select',{guest:pending});kitchenDo(kids,'changeOrder');
  const pendingPlate=[...kids.data.kitchenGuests.find(g=>g.id===pending).plate];for(const snack of pendingPlate)kitchenDo(kids,'remove',{guest:pending,food:snack.food});kitchenDo(kids,'serveGuest',{guest:pending});kitchenDo(kids,'help');assert.equal(kids.data.kitchen.receipts[first],'received');assert.equal(kids.data.kitchen.receipts[pending],'retry');
  const work=()=>JSON.stringify({kitchen:kids.data.kitchen,index:kids.data.index,correct:kids.data.correct,hint:kids.data.hint,feedback:kids.data.feedback}),original=work();
  kitchenDo(kids,'demo');let tick=timers.get(kids._demoTimer);const heldClose=kitchenEvent(kids,{action:'close-demo'}),token=kids.data.taskToken;
  tick();assert.equal(kids.data.taskToken,token);kids.kitchenAction(heldClose);assert.equal(kids.data.demo,false);assert.equal(work(),original);
  kitchenDo(kids,'demo');const oldTick=timers.get(kids._demoTimer),heldReplay=kitchenEvent(kids,{action:'replay-demo'});oldTick();kids.kitchenAction(heldReplay);
  assert.equal(kids.data.kitchenDemoFrame,0);assert.equal(timers.size,2);const newRun=kids.data.kitchenDemoRun;
  oldTick();kids.kitchenAction(heldReplay);kids.kitchenAction(heldClose);assert.equal(kids.data.kitchenDemoFrame,0);assert.equal(kids.data.kitchenDemoRun,newRun);
  const close=kitchenEvent(kids,{action:'close-demo'});tick=timers.get(kids._demoTimer);
  const counts=[[0,0],[0,0],[1,0],[2,0],[1,0],[2,0],[2,0],[2,0],[2,1],[2,1],[2,1],[2,1]];
  for(let frame=0;frame<12;frame++){
    if(frame)tick();assert.equal(kids.data.kitchenDemoFrame,frame);assert.equal(kids.data.demo,true);assert.equal(kids.data.demoFinished,false);
    assert.deepEqual(Array.from(kids.data.kitchenDemoGuests,g=>g.plate.length),counts[frame]);assert.equal(work(),original);
    if(frame===3)assert.ok(kids.data.kitchenDemoGuests[0].plate.some(food=>food.food==='strawberry'));
    if(frame===4)assert.ok(kids.data.kitchenDemoGuests[0].plate.every(food=>food.food==='apple'));
    assert.equal(kids.data.kitchenDemoSend,frame===5||frame===8);assert.deepEqual(Array.from(kids.data.kitchenDemoGuests,g=>g.received),[frame>=6,frame>=9]);
    assert.equal(kids.data.kitchenDemoServed,frame>=9);
  }
  assert.ok(kids._demoTimer,'9900ms末帧还须保持900ms');tick();assert.equal(kids._demoTimer,null);assert.equal(kids.data.demoFinished,true);assert.equal(kids.data.demo,true);assert.equal(work(),original);
  kids.kitchenAction(close);assert.equal(kids.data.demo,false);assert.equal(work(),original);assert.deepEqual(storage.get('family-play:v1').stickers,[]);
  kitchenDo(kids,'demo');const hiddenTick=timers.get(kids._demoTimer),hidden=kitchenEvent(kids,{action:'replay-demo'});kids.onHide();assert.equal(timers.size,0);kids.onShow();hiddenTick();kids.kitchenAction(hidden);assert.equal(kids.data.demo,false);assert.equal(work(),original);kids.onUnload();
});

test("双客人新旧邀请经首次准备、重分享及跨游戏保持明确规则，非法格式回普通入口",async()=>{
  for(const suffix of ['', '.k2']){
    const h=harness(),home=await h.page('home');home.onLoad();home.kids();home.confirmPlay();
    const first=await h.page('kids');first.onLoad({challenge:`${version}.kitchen.2.17${suffix}`});first.onShow();first.invited();
    assert.equal(first.data.kitchenRules,suffix?2:1);const tasks=JSON.stringify(first.data.tasks),invite=first.onShareAppMessage().path;assert.ok(invite.endsWith(`.17${suffix}`));first.onUnload();
    const receiver=harness(),second=await receiver.page('kids');second.onLoad({challenge:invite.split('challenge=')[1]});second.onShow();
    assert.ok(receiver.navigation.at(-1).endsWith(`.17${suffix}`));const query=new URLSearchParams(receiver.navigation.at(-1).split('?')[1]);
    const prepare=await receiver.page('home');prepare.onLoad(Object.fromEntries(query));prepare.confirmPlay();assert.ok(receiver.navigation.at(-1).endsWith(`.17${suffix}`));
    const ready=await receiver.page('kids');ready.onLoad({challenge:query.get('challenge')});ready.onShow();ready.invited();assert.equal(JSON.stringify(ready.data.tasks),tasks);assert.equal(ready.onShareAppMessage().path,invite);
    for(const game of ['train','garden']){ready.menu();ready.begin(game,1,17,2);assert.equal(ready.data.kitchenRules,1);assert.equal(ready.onShareAppMessage().path,`/pages/family-kids/family-kids?challenge=${version}.${game}.1.17`);}
    ready.menu();ready.begin('kitchen',1,17,3);assert.equal(ready.data.view,'menu','非法规则不能空列表领奖');
    ready.begin('kitchen',1,0,2);assert.equal(ready.onShareAppMessage().path,'/pages/family-home/family-home');ready.onUnload();
    const freshReceiver=harness();const invalid=await freshReceiver.page('kids');invalid.onLoad({challenge:`${version}.train.1.17.k2`});assert.equal(invalid.data.invite,null);invalid.onShow();assert.ok(!freshReceiver.navigation.at(-1).includes('challenge='));invalid.onUnload();
  }
});

test("双客人所有前台阶段及第五题预算临界先休息，跨完整休息旧事件不补发贴纸",async()=>{
  const oldNow=Date.now;let now=oldNow();Date.now=()=>now;
  try{
    for(const phase of ['edit','checked','matched','partial','changed','demo','demo-finished','served']){
      const {page,event,storage,timers}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();
      const kids=await page('kids');kids.onLoad();kids.onShow();kids.begin('kitchen',3,17,2);
      if(phase==='checked'){kitchenDo(kids,'select',{guest:'rabbit'});kitchenDo(kids,'serveGuest',{guest:'rabbit'});}
      if(['matched','partial','served'].includes(phase))fillKitchen(kids);if(phase==='partial'){kitchenDo(kids,'select',{guest:'rabbit'});kitchenDo(kids,'serveGuest',{guest:'rabbit'});assert.equal(kids.data.kitchen.receipts.rabbit,'received');}
      if(phase==='served')serveKitchen(kids);
      if(phase==='changed')kitchenDo(kids,'changeOrder');
      if(phase.startsWith('demo')){kitchenDo(kids,'demo');if(phase==='demo-finished'){const tick=timers.get(kids._demoTimer);for(let i=0;i<12;i++)tick();}}
      const old=kitchenEvent(kids,{action:'add',guest:'rabbit',food:'apple'}),next=kidsEvent(kids),callbacks=[...timers.values()];
      const state=storage.get('family-play:v1');state.limit=5;state.budget={used:299999,active:now-2,restUntil:0};storage.set('family-play:v1',state);
      kids.kitchenAction(event({}));assert.equal(kids.data.view,'rest',phase);assert.equal(kids.data.demo,false);assert.equal(kids._demoTimer,null);
      kids.onHide();now+=600001;kids.onShow();assert.equal(kids.data.view,'menu');
      for(const callback of callbacks)callback();kids.kitchenAction(old);kids.next(next);assert.equal(kids.data.view,'menu');assert.deepEqual(storage.get('family-play:v1').stickers,[]);
      kids.onHide();const other=await page('kids');other.onShow();other.begin('train',1,17);const budget=JSON.stringify(storage.get('family-play:v1').budget);kids.onUnload();assert.equal(JSON.stringify(storage.get('family-play:v1').budget),budget);other.onUnload();
    }
    const {page,storage}=harness(),home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();kids.begin('kitchen',1,17,2);
    for(let i=0;i<5;i++){fillKitchen(kids);serveKitchen(kids);assert.equal(kids.data.correct,true);if(i<4)kids.next(kidsEvent(kids));}
    const last=kidsEvent(kids),state=storage.get('family-play:v1');state.limit=5;state.budget={used:300000,active:null,restUntil:0};storage.set('family-play:v1',state);kids.next(last);assert.equal(kids.data.view,'rest');assert.deepEqual(storage.get('family-play:v1').stickers,[]);
    now+=600001;kids.clock();kids.next(last);assert.equal(kids.data.view,'menu');assert.deepEqual(storage.get('family-play:v1').stickers,[]);kids.onUnload();
  }finally{Date.now=oldNow;}
});

test("双客人按钮按真实嵌套WXML作用域送食物与客人身份，五单仅发一次原贴纸",async()=>{
  const {page,event,storage}=harness(),home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();kids.begin('kitchen',2,17,2);
  const xml=readFileSync(new URL('../miniprogram/src/pages/family-kids/family-kids.wxml',import.meta.url),'utf8'),stack=[],buttons=[];
  for(const [tag]of xml.matchAll(/{{[\s\S]*?}}|<\/?[A-Za-z][\w-]*(?=[\s/>])(?:[^>"']|"[^"]*"|'[^']*')*>/g)){
    if(tag.startsWith('{{'))continue;
    const name=tag.match(/^<\/?([\w-]+)/)[1];if(tag.startsWith('</')){assert.equal(stack.pop()?.name,name);continue;}
    const attrs=Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]])),node={name,attrs};
    if(name==='button'){assert.ok(!stack.some(n=>n.name==='button'),'按钮不嵌套');if(['kitchenAction','next'].includes(attrs.catchtap??attrs.bindtap))buttons.push({node,parents:[...stack]});}
    if(!tag.endsWith('/>'))stack.push(node);
  }
  assert.equal(stack.length,0);const controls=buttons.filter(b=>(b.node.attrs.catchtap??b.node.attrs.bindtap)==='kitchenAction');assert.ok(controls.length>=10);
  for(const {node,parents}of controls){for(const key of ['task-token','task-index','task-id'])assert.ok(node.attrs['data-'+key]);for(const loop of [...parents,node].filter(n=>n.attrs['wx:for']))assert.ok(loop.attrs['wx:for-index']&&loop.attrs['wx:for-index']!=='index');}
  const get=(scope,path)=>path.split('.').reduce((v,k)=>v?.[k],scope);
  function button(action,positions={}){
    const entry=buttons.find(b=>action==='next'?b.node.attrs.bindtap==='next':(b.node.attrs['data-action']===action || action==='select' && b.node.attrs['data-action']?.includes("'select'")));assert.ok(entry,action);const scope={...kids.data};
    for(const node of [...entry.parents,entry.node])if(node.attrs['wx:for']){const rows=get(scope,node.attrs['wx:for'].slice(2,-2)),key=node.attrs['wx:for-index']??'index',position=positions[key]??0;assert.ok(Array.isArray(rows));scope[key]=position;scope[node.attrs['wx:for-item']??'item']=rows[position];}
    const dataset={};for(const [key,value]of Object.entries(entry.node.attrs))if(key.startsWith('data-'))dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=value.startsWith('{{')?vm.runInNewContext(value.slice(2,-2),scope):value;
    assert.equal(dataset.taskIndex,kids.data.index);assert.equal(dataset.taskId,kids.data.task.id);assert.equal(dataset.taskToken,kids.data.taskToken);return event(dataset);
  }
  for(let turn=0;turn<5;turn++){
    for(let guestIndex=0;guestIndex<2;guestIndex++){
      kids.kitchenAction(button('select',{guestIndex}));
      for(const snack of [...kids.data.kitchenGuests[guestIndex].order])kids.kitchenAction(button('add',{foodIndex:kids.data.kitchenFoods.findIndex(food=>food.id===snack.food)}));
      const before=kids.data.kitchenGuests[guestIndex].plate.length;kids.kitchenAction(button('remove',{guestIndex,snackIndex:before-1}));assert.equal(kids.data.kitchenGuests[guestIndex].plate.length,before-1);
      const snack=kids.data.kitchenGuests[guestIndex].order.at(-1);kids.kitchenAction(button('add',{foodIndex:kids.data.kitchenFoods.findIndex(food=>food.id===snack.food)}));kids.kitchenAction(button('serveGuest'));assert.equal(kids.data.kitchen.receipts[kids.data.kitchenGuests[guestIndex].id],'received');assert.equal(kids.data.correct,guestIndex===1);
    }
    assert.equal(kids.data.correct,true);const next=button('next');kids.next(next);kids.next(next);assert.equal(kids.data.index,turn+1);
  }
  assert.equal(kids.data.view,'done');assert.equal(storage.get('family-play:v1').stickers.filter(s=>s==='kitchen').length,1);kids.onUnload();
});

test("厨房图示帮助可开关，分客人随装盘改单更新，摆齐仍需主动送出",async()=>{
  const {page,event,storage}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();kids.begin('kitchen',3,17,2);
  const authority=()=>JSON.stringify({kitchen:kids.data.kitchen,index:kids.data.index,token:kids.data.taskToken,correct:kids.data.correct,feedback:kids.data.feedback,stickers:storage.get('family-play:v1').stickers});
  const original=authority();assert.equal(kids.data.hint,false);kitchenDo(kids,'help');assert.equal(kids.data.hint,true);assert.equal(authority(),original);
  const rapidHelp=kitchenEvent(kids,{action:'help'});kids.kitchenAction(rapidHelp);assert.equal(kids.data.hint,false);kids.kitchenAction(rapidHelp);assert.equal(kids.data.hint,true);assert.equal(authority(),original);
  function check(){
    const state=kids.data.kitchen,orders=state.orderChanged?{...state.task.orders,[state.task.changedOrder.guest]:state.task.changedOrder.order}:state.task.orders;
    for(const guest of kids.data.kitchenGuests)for(const [field,sign]of [['missing',1],['extra',-1]]){
      const expected=['apple','strawberry'].flatMap(food=>Array(Math.max(0,sign*(orders[guest.id][food]-state.plates[guest.id][food]))).fill(food));
      assert.deepEqual(Array.from(guest[field],f=>f.food),expected,guest.id+' '+field);
    }assert.equal(kids.data.hint,true);
  }
  check();kitchenDo(kids,'select',{guest:'rabbit'});for(let i=0;i<4;i++){kitchenDo(kids,'add',{guest:'rabbit',food:'strawberry'});check();}
  assert.ok(kids.data.kitchenGuests[0].extra.length);kitchenDo(kids,'serveGuest',{guest:'rabbit'});assert.equal(kids.data.kitchen.receipts.rabbit,'retry');check();
  kitchenDo(kids,'select',{guest:'bear'});check();kitchenDo(kids,'remove',{guest:'rabbit',food:'strawberry'});assert.equal(kids.data.kitchen.selected,'bear');assert.equal(kids.data.kitchen.receipts.rabbit,'editing');check();
  kitchenDo(kids,'changeOrder');assert.equal(kids.data.kitchen.orderChanged,true);check();fillKitchen(kids);check();
  assert.ok(kids.data.kitchenGuests.every(g=>!g.missing.length&&!g.extra.length));assert.equal(kids.data.correct,false);assert.equal(kids.data.kitchen.phase,'edit');kids.next(kidsEvent(kids));assert.equal(kids.data.index,0);assert.deepEqual(storage.get('family-play:v1').stickers,[]);
  const filled=authority();kitchenDo(kids,'help');assert.equal(kids.data.hint,false);assert.equal(authority(),filled);kitchenDo(kids,'help');serveKitchen(kids);assert.equal(kids.data.correct,true);assert.equal(kids.data.hint,false);assert.deepEqual(storage.get('family-play:v1').stickers,[]);
  kids.next(kidsEvent(kids));assert.equal(kids.data.index,1);assert.equal(kids.data.hint,false);kids.onUnload();
});

test("厨房图示帮助按实际模板显示水果，关闭后核对结果保留，已送到无取回暗示",async()=>{
  const {page,event}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();kids.begin('kitchen',2,17,2);
  const nodes=()=>templateElements(kids,'kids'),regions=cls=>nodes().filter(n=>n.className?.split(' ').includes(cls));
  const click=action=>{const b=nodes().find(n=>n.name==='button'&&n.dataset.action===action);assert.ok(b,action);kids.kitchenAction(event(b.dataset));};
  assert.equal(regions('k2-plate-result').length,0);assert.match(nodes().find(n=>n.dataset?.action==='help').text,/开启帮助/);click('help');
  assert.equal(regions('k2-picture-help').length,2);assert.match(nodes().find(n=>n.dataset?.action==='help').text,/关闭帮助/);
  for(const [i,region]of regions('k2-picture-help').entries()){
    const guest=kids.data.kitchenGuests[i];assert.match(region.text,/图示帮助/);assert.match(region.text,/放入/);
    for(const icon of ['🍎','🍓'])assert.equal(region.text.split(icon).length-1,guest.missing.filter(f=>f.icon===icon).length);
  }
  kitchenDo(kids,'select',{guest:'rabbit'});for(let i=0;i<4;i++)kitchenDo(kids,'add',{guest:'rabbit',food:'apple'});
  assert.match(regions('k2-picture-help')[0].text,/取回/);click('serveGuest');assert.equal(regions('k2-picture-help').length,1);
  assert.equal(regions('k2-result-label').filter(n=>n.text==='核对结果').length,1);click('help');assert.equal(kids.data.hint,false);assert.match(nodes().find(n=>n.dataset?.action==='help').text,/开启帮助/);
  assert.equal(regions('k2-plate-result').length,1);assert.equal(regions('k2-picture-help').length,0);
  kitchenDo(kids,'remove',{guest:'rabbit',food:'apple'});assert.equal(regions('k2-plate-result').length,0);
  click('help');fillKitchen(kids);assert.equal(regions('k2-picture-help').length,2);for(const n of regions('k2-picture-help')){assert.match(n.text,/等你送出/);assert.ok(!n.text.includes('✓'));}
  serveKitchen(kids);assert.equal(regions('k2-picture-help').length,0);for(const n of regions('k2-received-plate')){assert.ok(n.text.includes('✓ 已送到'));assert.equal(n.disabled,true);}
  const sent=regions('k2-snack');assert.deepEqual(sent.map(n=>n.ariaLabel).sort(),[...kids.data.kitchenGuests].flatMap(g=>[...g.plate].map(f=>`已送给${g.name}的${f.name}`)).sort());
  for(const n of sent){assert.equal(n.name,'text');assert.equal(n.handler,undefined);assert.ok(!n.text.includes('↶'));assert.ok(!n.ariaLabel.includes('取回'));}kids.onUnload();
});

test("厨房帮助在示范后台保持静态，退出休息清除，旧帮助事件无效",async()=>{
  const originalNow=Date.now;let now=originalNow();Date.now=()=>now;
  try{for(const boundary of ['menu','home','parent','unload','rest']){
    const {page,event,storage,timers}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();kids.begin('kitchen',3,17,2);kitchenDo(kids,'help');
    const oldHelp=kitchenEvent(kids,{action:'help'}),work=JSON.stringify(kids.data.kitchen);kitchenDo(kids,'demo');const tick=timers.get(kids._demoTimer);
    for(let frame=1;frame<=10;frame++)tick();assert.equal(kids.data.kitchenDemoServed,true);assert.match(kids.data.kitchenDemoLine,/兔子.*打招呼/);assert.equal(kids.data.hint,true);assert.equal(JSON.stringify(kids.data.kitchen),work);
    kitchenDo(kids,'close-demo');assert.equal(kids.data.hint,true);kids.kitchenAction(oldHelp);assert.equal(kids.data.hint,true);
    const beforeHide=kitchenEvent(kids,{action:'help'});kids.onHide();assert.equal(kids.data.hint,true);kids.onShow();kids.kitchenAction(beforeHide);assert.equal(kids.data.hint,true);assert.equal(kids.data.demo,false);
    const beforeExit=kitchenEvent(kids,{action:'help'});
    if(boundary==='rest'){const state=storage.get('family-play:v1');state.limit=5;state.budget={used:300000,active:null,restUntil:0};storage.set('family-play:v1',state);kids.kitchenAction(beforeExit);assert.equal(kids.data.view,'rest');}
    else if(boundary==='unload')kids.onUnload();else if(boundary==='parent')kids.parent();else kitchenDo(kids,boundary);
    assert.equal(kids.data.hint,false,boundary);kids.kitchenAction(beforeExit);assert.equal(kids.data.hint,false);assert.deepEqual(storage.get('family-play:v1').stickers,[]);kids.onUnload();
  }}finally{Date.now=originalNow;}
});

test('贴纸小花园零奖励可摆九格，真实模板可选材覆盖取回和仅撤回一步',async()=>{
  const {page,event,storage}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();
  const nodes=()=>templateElements(kids,'kids');
  const tap=(action,data={})=>{const b=nodes().find(n=>n.handler==='gardenAction'&&n.dataset.action===action&&Object.entries(data).every(([k,v])=>String(n.dataset[k])===String(v)));assert.ok(b,action);kids.gardenAction(event(b.dataset));};
  tap('open');assert.equal(kids.data.view,'decorate');assert.deepEqual(Array.from(kids.data.gardenPalette,m=>m.id),['sprout','tree','sun']);assert.equal(nodes().filter(n=>n.dataset?.action==='place').length,9);
  tap('tool',{tool:'tree'});for(let i=0;i<9;i++)tap('place',{gardenIndex:i});assert.deepEqual(Array.from(kids.data.gardenLayout),Array(9).fill('tree'));assert.deepEqual(storage.get('family-play:v1').stickers,[]);
  const previous=kids._gardenPrevious;tap('place',{gardenIndex:8});assert.equal(kids._gardenPrevious,previous,'无变化不擦除撤回');tap('tool',{tool:'sun'});tap('place',{gardenIndex:4});assert.equal(kids.data.gardenLayout[4],'sun');
  tap('undo');assert.equal(kids.data.gardenLayout[4],'tree');assert.equal(kids.data.gardenCanUndo,false);assert.equal(nodes().find(n=>n.dataset?.action==='undo').disabled,true);
  tap('tool',{tool:'take'});tap('place',{gardenIndex:0});assert.equal(kids.data.gardenLayout[0],null);tap('undo');assert.equal(kids.data.gardenLayout[0],'tree');
  for(const b of nodes().filter(n=>n.dataset?.action==='place'))assert.match(b.ariaLabel,/小树/);
  assert.equal(kids.onShareAppMessage().path,'/pages/family-home/family-home');tap('menu');tap('open');assert.deepEqual(Array.from(kids.data.gardenLayout),Array(9).fill('tree'));kids.onUnload();
});

test('花园失败草稿在同页菜单后台保留，预算和偏好恢复不代保存，重试才保存',async()=>{
  const {page,event,storage,faults}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();gardenDo(kids,'open');
  faults.save=true;gardenDo(kids,'place',{gardenIndex:4});assert.equal(kids.data.gardenLayout[4],'sprout');assert.equal(kids.data.gardenUnsaved,true);assert.equal(storage.get('family-play:v1').gardenLayout[4],null);
  gardenDo(kids,'menu');gardenDo(kids,'open');kids.onHide();kids.onShow();assert.equal(kids.data.gardenLayout[4],'sprout');assert.equal(kids.data.gardenUnsaved,true);
  faults.save=false;kids.clock();const mine=await page('mine');mine.onShow();mine.chooseRole(event({id:'grandparent'}));assert.equal(storage.get('family-play:v1').gardenLayout[4],null);assert.equal(kids.data.gardenUnsaved,true);
  assert.ok(templateElements(kids,'kids').some(n=>n.dataset?.action==='retry'));gardenDo(kids,'retry');assert.equal(kids.data.gardenUnsaved,false);assert.equal(storage.get('family-play:v1').gardenLayout[4],'sprout');assert.equal(storage.get('family-play:v1').role,'grandparent');
  const next=await page('kids');kids.onHide();next.onLoad();next.onShow();gardenDo(next,'open');assert.equal(next.data.gardenLayout[4],'sprout');next.onUnload();kids.onUnload();
});

test('花园拒绝旧菜单完成页入口和旧摆放控件，旧入口到期也不能覆盖休息',async()=>{
  const originalNow=Date.now;let now=originalNow();Date.now=()=>now;
  try{for(const source of ['menu','done']){
    const {page,event,storage,navigation,faults}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad({challenge:`${version}.train.1.17`});kids.onShow();
    if(source==='done'){kids.begin('garden',1,17);for(let i=0;i<5;i++){kids.choose(kidsEvent(kids,{value:kids.data.task.answer}));kids.next(kidsEvent(kids));}}
    const oldEntries=[()=>kids.start(event({game:'kitchen'})),()=>kids.invited(),()=>kids.begin('train',1,17),()=>kids.openMaker(),()=>kids.menu(event({})),()=>kids.home(event({}))];
    gardenDo(kids,'open');faults.save=source==='menu';gardenDo(kids,'place',{gardenIndex:0});const before=JSON.stringify({layout:kids.data.gardenLayout,view:kids.data.view,tasks:kids.data.tasks,seed:kids.data.seed,index:kids.data.index}),nav=navigation.length;
    for(const call of oldEntries){call();assert.equal(JSON.stringify({layout:kids.data.gardenLayout,view:kids.data.view,tasks:kids.data.tasks,seed:kids.data.seed,index:kids.data.index}),before);assert.equal(navigation.length,nav);}
    const old=gardenEvent(kids,{action:'place',gardenIndex:1});gardenDo(kids,'tool',{tool:'sun'});kids.gardenAction(old);assert.equal(kids.data.gardenLayout[1],null);gardenDo(kids,'place',{gardenIndex:1});kids.gardenAction(old);assert.equal(kids.data.gardenLayout[1],'sun');
    for(const invalid of [null,{},event({}),gardenEvent(kids,{action:'place',gardenIndex:9}),gardenEvent(kids,{action:'place',gardenIndex:[]}),gardenEvent(kids,{action:'tool',tool:'kitchen'}),gardenEvent(kids,{action:'__proto__'})]){const layout=JSON.stringify(kids.data.gardenLayout);kids.gardenAction(invalid);assert.equal(JSON.stringify(kids.data.gardenLayout),layout);}
    now+=600001;oldEntries[0]();assert.equal(kids.data.view,'rest');const saved=JSON.stringify(storage.get('family-play:v1').gardenLayout);kids.gardenAction(old);assert.equal(JSON.stringify(storage.get('family-play:v1').gardenLayout),saved);
    kids.onHide();now+=600001;kids.onShow();assert.equal(kids.data.view,'menu');kids.gardenAction(old);assert.equal(kids.data.view,'menu');gardenDo(kids,'open');assert.equal(kids.data.gardenLayout[0],'sprout');assert.equal(kids.data.gardenUnsaved,source==='menu');kids.onUnload();
  }}finally{Date.now=originalNow;}
});

test('已有奖励成为可重复材料，花园不修改原题组邀请或奖励并保留失败撤回',async()=>{
  const {page,event,storage,faults}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const raw=storage.get('family-play:v1');raw.stickers=['kitchen','train','garden','team'];storage.set('family-play:v1',raw);
  const kids=await page('kids');kids.onLoad();kids.onShow();kids.begin('kitchen',3,17,2);const tasks=JSON.stringify(kids.data.tasks),share=kids.onShareAppMessage().path;for(let i=0;i<5;i++){fillKitchen(kids);serveKitchen(kids);kids.next(kidsEvent(kids));}
  assert.equal(kids.data.view,'done');gardenDo(kids,'open');assert.equal(kids.data.shareReady,false);assert.deepEqual(Array.from(kids.data.gardenPalette,m=>m.id),['sprout','tree','sun','kitchen','train','garden','team']);gardenDo(kids,'tool',{tool:'train'});gardenDo(kids,'place',{gardenIndex:0});gardenDo(kids,'place',{gardenIndex:1});
  faults.save=true;gardenDo(kids,'tool',{tool:'take'});gardenDo(kids,'place',{gardenIndex:0});gardenDo(kids,'undo');assert.equal(kids.data.gardenLayout[0],'train');assert.equal(kids.data.gardenUnsaved,true);assert.equal(kids.data.gardenCanUndo,false);
  faults.save=false;gardenDo(kids,'retry');assert.deepEqual(storage.get('family-play:v1').stickers,['kitchen','train','garden','team']);assert.equal(JSON.stringify(kids.data.tasks),tasks);assert.ok(share.endsWith('.17.k2'));gardenDo(kids,'menu');assert.equal(kids.onShareAppMessage().path,share);kids.onUnload();
});


test('花园材料与取回的真实无障碍名称包含当前选中状态',async()=>{
  const {page,event,storage}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();
  const raw=storage.get('family-play:v1');raw.stickers=['kitchen','train','garden','team'];storage.set('family-play:v1',raw);
  const kids=await page('kids');kids.onLoad();kids.onShow();gardenDo(kids,'open');
  const nodes=()=>templateElements(kids,'kids').filter(n=>n.handler==='gardenAction'&&n.dataset.action==='tool');
  const names={sprout:'小芽',tree:'小树',sun:'太阳',kitchen:'苹果贴纸',train:'火车贴纸',garden:'小花贴纸',team:'合作贴纸',take:'取回工具'};
  const assertLabels=selected=>{for(const b of nodes())assert.equal(b.ariaLabel,(b.dataset.tool===selected?'已选，':'选择')+names[b.dataset.tool]);};
  assertLabels('sprout');
  for(const tool of ['tree','sun','kitchen','train','garden','team','take','sprout']){
    const b=nodes().find(n=>n.dataset.tool===tool);assert.ok(b);kids.gardenAction(event(b.dataset));assertLabels(tool);
  }
  kids.onUnload();
});


test('逐客送餐真实按钮绑定当前客人，独立收到可撤回，旧核对与增减事件不能越界',async()=>{
  for(const first of ['rabbit','bear']){
    const {page,event,storage}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();kids.begin('kitchen',2,17,2);
    const nodes=()=>templateElements(kids,'kids');
    const button=(action,guest)=>{const b=nodes().find(n=>n.name==='button'&&n.handler==='kitchenAction'&&n.dataset.action===action&&(guest===undefined||n.dataset.guest===guest));assert.ok(b,action+' '+guest);return b;};
    const click=(action,guest)=>{const b=button(action,guest);assert.equal(b.disabled,false);kids.kitchenAction(event(b.dataset));};
    assert.equal(button('serveGuest').disabled,true);fillKitchen(kids);assert.equal(kids.data.correct,false);
    click('select',first);const name=kids.data.kitchenGuests.find(g=>g.id===first).name;assert.match(button('serveGuest',first).text,new RegExp(name));
    const oldAdd=kitchenEvent(kids,{action:'add',guest:first,food:'apple'}),oldRemove=kitchenEvent(kids,{action:'remove',guest:first,food:kids.data.kitchenGuests.find(g=>g.id===first).order[0].food}),oldServe=event(button('serveGuest').dataset);
    click('serveGuest',first);assert.equal(kids.data.kitchen.receipts[first],'received');assert.equal(kids.data.correct,false);
    const notice=()=>nodes().find(n=>n.className?.split(' ').includes('feedback'));assert.ok(notice().text.startsWith('✓'));assert.ok(notice().className.split(' ').includes('success'));assert.equal(kids.data.kitchen.selected,null);assert.equal(button('serveGuest').disabled,true);assert.ok(!nodes().some(n=>n.handler==='next'));
    const kept=JSON.stringify(kids.data.kitchen);for(const old of [oldAdd,oldRemove,oldServe])kids.kitchenAction(old);assert.equal(JSON.stringify(kids.data.kitchen),kept);
    const servedPlate=nodes().find(n=>n.className?.split(' ').includes('k2-received-plate')&&n.dataset.guest===first);assert.ok(servedPlate);const sentSnacks=servedPlate.children.find(n=>n.className?.includes('k2-food-zone')).children.filter(n=>n.className?.split(' ').includes('k2-snack'));assert.ok(sentSnacks.length);for(const n of sentSnacks){assert.equal(n.name,'text');assert.equal(n.handler,undefined);assert.ok(!n.text.includes('↶'));assert.ok(n.ariaLabel.startsWith('已送给'));}
    const other=first==='rabbit'?'bear':'rabbit';click('select',other);kitchenDo(kids,'add',{guest:other,food:'apple'});
    const failedAdd=kitchenEvent(kids,{action:'add',guest:other,food:'strawberry'}),failedRemove=kitchenEvent(kids,{action:'remove',guest:other,food:'apple'});click('serveGuest',other);assert.equal(kids.data.kitchen.receipts[other],'retry');assert.equal(kids.data.kitchen.receipts[first],'received');assert.ok(notice().text.startsWith('↻'));assert.ok(!notice().className.split(' ').includes('success'));
    const retried=JSON.stringify(kids.data.kitchen);kids.kitchenAction(failedAdd);kids.kitchenAction(failedRemove);assert.equal(JSON.stringify(kids.data.kitchen),retried);
    const rapidRemove=kitchenEvent(kids,{action:'remove',guest:other,food:'apple'}),rapidAdd=kitchenEvent(kids,{action:'add',guest:other,food:'apple'}),token=kids.data.taskToken;
    kids.kitchenAction(rapidRemove);kids.kitchenAction(rapidAdd);kids.kitchenAction(rapidRemove);assert.equal(kids.data.taskToken,token);assert.equal(kids.data.kitchen.receipts[other],'editing');assert.equal(kids.data.kitchen.receipts[first],'received');
    const plates=JSON.stringify(kids.data.kitchen.plates),recall=event(button('takeBack',first).dataset);click('takeBack',first);assert.equal(kids.data.kitchen.receipts[first],'editing');assert.equal(kids.data.kitchen.selected,first);assert.equal(JSON.stringify(kids.data.kitchen.plates),plates);assert.equal(kids.data.correct,false);
    click('serveGuest',first);kids.kitchenAction(recall);assert.equal(kids.data.kitchen.receipts[first],'received');click('select',other);click('serveGuest',other);assert.equal(kids.data.correct,true);assert.equal(kids.data.kitchen.phase,'served');
    const final=JSON.stringify(kids.data.kitchen);for(const action of ['takeBack','serveGuest','select','serve'])kitchenDo(kids,action,{guest:first});assert.equal(JSON.stringify(kids.data.kitchen),final);assert.deepEqual(storage.get('family-play:v1').stickers,[]);kids.onUnload();
  }
});

test('逐客改单仅失效目标，保留另一人的收到或重试以及选中和两盘作品',async()=>{
  for(const targetReceived of [false,true]){
    const {page,event}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();kids.begin('kitchen',3,17,2);fillKitchen(kids);
    const target=kids.data.kitchen.task.changedOrder.guest,other=target==='rabbit'?'bear':'rabbit',first=targetReceived?target:other,pending=targetReceived?other:target;
    kitchenDo(kids,'select',{guest:first});kitchenDo(kids,'serveGuest',{guest:first});assert.equal(kids.data.kitchen.receipts[first],'received');
    kitchenDo(kids,'select',{guest:pending});kitchenDo(kids,'remove',{guest:pending,food:kids.data.kitchenGuests.find(g=>g.id===pending).order[0].food});kitchenDo(kids,'serveGuest',{guest:pending});assert.equal(kids.data.kitchen.receipts[pending],'retry');
    const plates=JSON.stringify(kids.data.kitchen.plates),oldSend=kitchenEvent(kids,{action:'serveGuest',guest:pending}),oldRecall=kitchenEvent(kids,{action:'takeBack',guest:first}),otherReceipt=kids.data.kitchen.receipts[other];
    kitchenDo(kids,'changeOrder');assert.equal(kids.data.kitchen.receipts[target],'editing');assert.equal(kids.data.kitchen.receipts[other],otherReceipt);assert.equal(kids.data.kitchen.selected,pending);assert.equal(JSON.stringify(kids.data.kitchen.plates),plates);assert.equal(kids.data.correct,false);
    const after=JSON.stringify(kids.data.kitchen);kids.kitchenAction(oldSend);kids.kitchenAction(oldRecall);kitchenDo(kids,'serve',{guest:pending});kids.serve(kidsEvent(kids));assert.equal(JSON.stringify(kids.data.kitchen),after);
    const targetCard=templateElements(kids,'kids').find(n=>n.className?.split(' ').includes('k2-card')&&n.text.includes(kids.data.kitchenGuests.find(g=>g.id===target).name));assert.ok(targetCard);assert.ok(!targetCard.text.includes('✓ 已送到'));assert.ok(targetCard.text.includes('新订单'));kids.onUnload();
  }
});

// Source-template probes below exercise real bindings, not native layout or animation timing.
function kitchenNodes(page,cls){return templateElements(page,'kids').filter(n=>n.className?.split(' ').includes(cls));}
function kitchenTap(page,event,action,guest){const b=templateElements(page,'kids').find(n=>n.name==='button'&&n.handler==='kitchenAction'&&n.dataset.action===action&&(guest===undefined||n.dataset.guest===guest));assert.ok(b,action);assert.equal(b.disabled,false);page.kitchenAction(event(b.dataset));return b;}

test('点心会回应只指向当前操作和新增食物，摆齐未送不就座，取回改单仅撤回目标',async()=>{
 for(const first of ['rabbit','bear']){
  const {page,event}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();kids.begin('kitchen',3,17,2);
  assert.equal(kitchenNodes(kids,'k2-seated').length,0);assert.equal(kitchenNodes(kids,'k2-guest-button').length,0);
  kitchenDo(kids,'select',{guest:first});assert.equal(kids.data.kitchenResponses[0].kind,'select');
  const a=kids.data.kitchenGuests.find(g=>g.id===first).order[0].food;
  kitchenDo(kids,'add',{guest:first,food:a});const run=kids.data.kitchenResponses[0].run;
  let fresh=kitchenNodes(kids,'k2-fresh');assert.equal(fresh.length,1);assert.equal(fresh[0].dataset.guest,first);assert.equal(fresh[0].dataset.food,a);
  kitchenDo(kids,'add',{guest:first,food:a});assert.ok(kids.data.kitchenResponses[0].run>run);assert.equal(kids.data.kitchenResponses[0].snack,a+'-1');assert.equal(kitchenNodes(kids,'k2-fresh').length,1);
  kitchenDo(kids,'remove',{guest:first,food:a});assert.equal(kids.data.kitchenResponses[0].kind,'remove');assert.equal(kitchenNodes(kids,'k2-fresh').length,0);
  fillKitchen(kids);assert.equal(kitchenNodes(kids,'k2-seated').length,0);assert.equal(kitchenNodes(kids,'k2-party').length,0);assert.equal(kitchenNodes(kids,'k2-guest-button').length,0);
  kitchenTap(kids,event,'select',first);kitchenTap(kids,event,'serveGuest',first);assert.equal(kitchenNodes(kids,'k2-seated').length,1);assert.equal(kitchenNodes(kids,'k2-party').length,0);assert.equal(kids.data.kitchenResponses[0].kind,'received');
  const other=first==='rabbit'?'bear':'rabbit';kitchenTap(kids,event,'select',other);assert.equal(kitchenNodes(kids,'k2-response-received').length,0,'另一位收到动作不重演');
  kitchenTap(kids,event,'takeBack',first);assert.equal(kitchenNodes(kids,'k2-seated').length,0);assert.equal(kids.data.kitchenResponses[0].kind,'');kitchenTap(kids,event,'serveGuest',first);
  const target=kids.data.kitchen.task.changedOrder.guest;if(target===first){kitchenDo(kids,'changeOrder');assert.equal(kitchenNodes(kids,'k2-seated').length,0);}else{kitchenDo(kids,'changeOrder');assert.equal(kitchenNodes(kids,'k2-seated').length,1);}
  assert.equal(kids.data.kitchenResponses[0].kind,'');kids.onUnload();
 }
});

test('点心会两个原角色可换先手重复招呼，旧点击拒绝且不改作品成绩和存储',async()=>{
 const {page,event,storage,timers}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();kids.begin('kitchen',2,17,2);
 const idle=JSON.stringify(kids.data.kitchenResponses);kitchenDo(kids,'cheer',{guest:'rabbit'});assert.equal(JSON.stringify(kids.data.kitchenResponses),idle);
 fillKitchen(kids);serveKitchen(kids);assert.equal(kitchenNodes(kids,'k2-party').length,1);assert.equal(kitchenNodes(kids,'k2-seated').length,2);
 const buttons=kitchenNodes(kids,'k2-guest-button');assert.equal(buttons.length,2);assert.deepEqual(buttons.map(n=>n.ariaLabel),['让兔子带头打招呼','让小熊带头打招呼']);assert.ok(buttons.every(n=>n.text.includes('点我')));
 const foodCount=Object.values(kids.data.kitchen.plates).reduce((s,p)=>s+p.apple+p.strawberry,0);assert.equal(kitchenNodes(kids,'k2-snack').length,foodCount);
 const stable=()=>JSON.stringify({work:kids.data.kitchen,tasks:kids.data.tasks,index:kids.data.index,correct:kids.data.correct,hint:kids.data.hint,feedback:kids.data.feedback,storage:Object.fromEntries(Object.entries(storage.get('family-play:v1')).filter(([key])=>key!=='budget')),timers:timers.size,share:kids.onShareAppMessage().path});const before=stable();
 let previousRun=0;for(const guest of ['rabbit','rabbit','bear','rabbit']){
  const button=kitchenTap(kids,event,'cheer',guest),cue=kids.data.kitchenResponses[0];assert.equal(cue.kind,'cheer');assert.equal(cue.guest,guest);assert.ok(cue.run>previousRun);previousRun=cue.run;
  assert.equal(kitchenNodes(kids,'k2-cheer-leader').length,1);assert.equal(kitchenNodes(kids,'k2-cheer-follow').length,1);assert.ok(kitchenNodes(kids,'k2-instruction')[0].text.includes(guest==='rabbit'?'兔子 → 小熊':'小熊 → 兔子'));
  const current=JSON.stringify(kids.data.kitchenResponses);kids.kitchenAction(event(button.dataset));assert.equal(JSON.stringify(kids.data.kitchenResponses),current);assert.equal(stable(),before);
 }
 const keep=JSON.stringify(kids.data.kitchenResponses);for(const input of [undefined,event({action:'cheer',guest:'rabbit'}),kitchenEvent(kids,{action:'cheer',guest:'__proto__'}),kitchenEvent(kids,{action:'cheer',guest:{}})])kids.kitchenAction(input);assert.equal(JSON.stringify(kids.data.kitchenResponses),keep);
 kids.next(kidsEvent(kids));assert.equal(kids.data.index,1);assert.equal(kids.data.kitchenResponses[0].kind,'');assert.equal(kitchenNodes(kids,'k2-guest-button').length,0);assert.deepEqual(storage.get('family-play:v1').stickers,[]);kids.onUnload();
});

test('点心会临时回应在后台退出休息清空，旧招呼不能跨可见性或新题复活',async()=>{
 for(const boundary of ['hide','menu','rest','unload','next']){
  const {page,event,storage}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();kids.begin('kitchen',1,17,2);fillKitchen(kids);serveKitchen(kids);kitchenTap(kids,event,'cheer','bear');
  const old=kitchenEvent(kids,{action:'cheer',guest:'rabbit'}),work=JSON.stringify(kids.data.kitchen);
  if(boundary==='hide'){kids.onHide();kids.onShow();assert.equal(JSON.stringify(kids.data.kitchen),work);}
  else if(boundary==='unload')kids.onUnload();else if(boundary==='next')kids.next(kidsEvent(kids));
  else if(boundary==='rest'){const s=storage.get('family-play:v1');s.limit=5;s.budget={used:300000,active:null,restUntil:0};storage.set('family-play:v1',s);kids.kitchenAction(old);assert.equal(kids.data.view,'rest');}
  else kitchenDo(kids,'menu');
  assert.equal(kids.data.kitchenResponses[0].kind,'',boundary);const after=JSON.stringify(kids.data.kitchenResponses);kids.kitchenAction(old);assert.equal(JSON.stringify(kids.data.kitchenResponses),after);assert.equal(kitchenNodes(kids,'k2-cheer-leader').length,0);assert.deepEqual(storage.get('family-play:v1').stickers,[]);kids.onUnload();
 }
});

test('点心会独立示范按帧就座与招呼，部分送达玩家不会被示范代玩',async()=>{
 const {page,event,timers,storage}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();kids.begin('kitchen',1,17,2);fillKitchen(kids);kitchenDo(kids,'select',{guest:'bear'});kitchenDo(kids,'serveGuest',{guest:'bear'});const work=JSON.stringify(kids.data.kitchen);
 kitchenDo(kids,'demo');assert.equal(kids.data.kitchenResponses[0].kind,'');const tick=timers.get(kids._demoTimer);
 const demo=()=>kitchenNodes(kids,'k2-demo-tables')[0];
 for(let f=1;f<=11;f++){tick();assert.equal(kids.data.kitchenDemoFrame,f);assert.equal(kids.data.kitchenDemoGuests.filter(g=>g.received).length,f<6?0:f<9?1:2);assert.equal(demo().className.split(' ').includes('k2-party'),f>=9);assert.equal(kitchenNodes(kids,'k2-demo-leader').length,f===10?1:0);assert.equal(kitchenNodes(kids,'k2-demo-follow').length,f===11?1:0);assert.equal(JSON.stringify(kids.data.kitchen),work);assert.equal(kids.data.correct,false);}
 tick();assert.equal(kids.data.demoFinished,true);assert.equal(kids._demoTimer,null);assert.deepEqual(storage.get('family-play:v1').stickers,[]);kitchenDo(kids,'close-demo');assert.equal(JSON.stringify(kids.data.kitchen),work);assert.equal(kids.data.kitchenResponses[0].kind,'');assert.equal(kitchenNodes(kids,'k2-seated').length,1);kids.onUnload();
});

test('点心会动画中可直接下一桌，五题仍一次贴纸且旧招呼无旁路',async()=>{
 const {page,event,storage}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();kids.begin('kitchen',3,17,2);let old;
 for(let i=0;i<5;i++){fillKitchen(kids);serveKitchen(kids);kitchenTap(kids,event,'cheer',i%2?'bear':'rabbit');old=kitchenEvent(kids,{action:'cheer',guest:'rabbit'});const b=templateElements(kids,'kids').find(n=>n.handler==='next');assert.ok(b&&!b.disabled);kids.next(event(b.dataset));assert.equal(kids.data.index,i+1);assert.equal(kids.data.kitchenResponses[0].kind,'');kids.kitchenAction(old);assert.equal(kids.data.kitchenResponses[0].kind,'');}
 assert.equal(kids.data.view,'done');assert.deepEqual(storage.get('family-play:v1').stickers,['kitchen']);kids.kitchenAction(old);kids.next(kidsEvent(kids));assert.deepEqual(storage.get('family-play:v1').stickers,['kitchen']);kids.onUnload();
});

test('点心会打招呼和静态观察继续计入活动预算，到期清回应且不发奖励',async()=>{
 const originalNow=Date.now;let now=originalNow();Date.now=()=>now;
 try{const {page,event,storage}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();kids.begin('kitchen',1,17,2);fillKitchen(kids);serveKitchen(kids);
 const before=storage.get('family-play:v1').budget.used;now+=1500;kitchenTap(kids,event,'cheer','rabbit');assert.equal(storage.get('family-play:v1').budget.used,before+1500);
 const old=kitchenEvent(kids,{action:'cheer',guest:'bear'});now+=600001;kids.kitchenAction(old);assert.equal(kids.data.view,'rest');assert.equal(kids.data.kitchenResponses[0].kind,'');assert.deepEqual(storage.get('family-play:v1').stickers,[]);kids.onUnload();
 }finally{Date.now=originalNow;}
});

test('微信WXSS兼容：减少动态规则保留且所有选择器使用明确节点或类',()=>{
 const css=readFileSync(join(root,'miniprogram/src/pages/family-kids/family-kids.wxss'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
 assert.match(css,/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
 for(const [,selector]of css.matchAll(/([^{}]+)\{/g))for(const part of selector.trim().split(/[\s>+~,]+/))assert.ok(!part.startsWith('*'),'官方编译器拒绝通配选择器：'+selector.trim());
 for(const cls of ['k2-ear','k2-face','k2-hand','k2-fresh'])assert.ok(css.slice(css.lastIndexOf('@media')).includes('.'+cls));
});

test('微信WXSS减少动态层叠实际压过全部角色和新增食物动画',()=>{
 const css=readFileSync(join(root,'miniprogram/src/pages/family-kids/family-kids.wxss'),'utf8').replace(/\/\*[\s\S]*?\*\//g,''),media=css.lastIndexOf('@media (prefers-reduced-motion: reduce)');assert.ok(media>=0);
 const rules=[...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap((m,index)=>{const declaration=m[2].match(/(?:^|;)\s*animation\s*:\s*([^;]+)/);return declaration?m[1].trim().split(',').map(selector=>({selector:selector.trim(),value:declaration[1].replace(/\s*!important\s*$/,'').trim(),important:/!important/.test(declaration[1]),specificity:(selector.match(/\.[\w-]+/g)||[]).length,index,reduced:m.index>=media})):[];});
 const matches=(selector,tree)=>{const parts=selector.split(/\s+/);let i=tree.length-1;for(let p=parts.length-1;p>=0;p--){const classes=[...parts[p].matchAll(/\.([\w-]+)/g)].map(m=>m[1]);if(!classes.length)return false;while(i>=0&&!classes.every(c=>tree[i].includes(c)))i--;if(i<0)return false;i--;}return true;};
 const base=['k2-game'],card=['k2-card'];const fixtures=[];
 for(const kind of ['add','received','cheer-leader','cheer-follow','retry','select','remove'])for(const animal of ['rabbit','bear'])for(const node of [['k2-ear'],['k2-face'],['k2-hand','hand-right'],['k2-hand','hand-left']])fixtures.push([base,[...card,kind.startsWith('cheer')?'k2-'+kind:'k2-response-'+kind],['k2-character',animal],node]);
 fixtures.push([base,card,['k2-snack','k2-fresh']],[base,[...card,'k2-demo-leader'],['k2-character','rabbit'],['k2-ear']],[base,[...card,'k2-demo-follow'],['k2-character','bear'],['k2-hand','hand-right']]);
 let animated=0;for(const tree of fixtures){const cascade=reduced=>rules.filter(r=>(reduced||!r.reduced)&&matches(r.selector,tree)).sort((a,b)=>Number(a.important)-Number(b.important)||a.specificity-b.specificity||a.index-b.index).at(-1)?.value;const normal=cascade(false);if(normal&&normal!=='none'){animated++;assert.equal(cascade(true),'none',tree.map(n=>n.join('.')).join(' > '));}}
 assert.ok(animated>=12,'覆盖真实普通模式存在的角色、示范和食物动画');
});

const playEntryQuery=url=>Object.fromEntries(new URL(url,'https://test.invalid').searchParams);
function motionEntryButton(kids){const buttons=templateElements(kids,'kids').filter(n=>n.handler==='openMotion');assert.equal(buttons.length,1);return buttons[0];}

test('儿童动作入口按真实菜单和URL直达空白编排，说明自愿且导航不播放或领奖',async()=>{
 for(const enabled of [false,true]){
  const {page,event,storage,navigation,timers,audios}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const state=storage.get('family-play:v1');state.soundEnabled=enabled;state.age='adult';storage.set('family-play:v1',state);
  const kids=await page('kids');kids.onLoad();kids.onShow();const b=motionEntryButton(kids);assert.match(b.text,/动作火车.*和家人/);kids[b.handler](event(b.dataset));assert.equal(navigation.at(-1),'/pages/family-team/family-team?activity=motion');assert.equal(kids._visible,false);assert.equal(kids._timer,null);assert.equal(timers.size,0);
  const team=await page('team');team.onLoad(playEntryQuery(navigation.at(-1)));team.onShow();assert.equal(team.data.view,'play');assert.equal(team.data.mission.id,'motion');assert.equal(team.data.task.id,'c4');assert.equal(team.data.index,1);assert.equal(team.data.motion.phase,'edit');assert.deepEqual(Array.from(team.data.motion.moves),[null,null]);assert.equal(team._pendingMotion,false);assert.equal(team.data.soundEnabled,enabled);assert.equal(audios.length,0);assert.equal(team._motionTimer,null);assert.equal(team._demoTimer,null);assert.equal(timers.size,1);assert.equal(team.data.correct,false);assert.deepEqual(storage.get('family-play:v1').stickers,[]);
  const buttons=visibleTeamButtons(team);assert.equal(buttons.filter(n=>n.dataset.action==='slot').length,2);assert.equal(buttons.filter(n=>n.dataset.action==='pick').length,3);assert.equal(buttons.find(n=>n.dataset.action==='play').disabled,true);assert.equal(buttons.some(n=>n.dataset.action==='direct'),false);assert.ok(buttons.find(n=>n.dataset.action==='end'));assert.ok(buttons.find(n=>n.dataset.action==='sound'));assert.match(buttons.find(n=>n.dataset.action==='options').text,/玩法与示范/);assert.equal(team.data.motionOptionsOpen,false);assert.equal(team.data.motionDemo,false);
  const work=JSON.stringify(team.data.motion);motionDo(team,'options');motionDo(team,'demo');assert.equal(team.data.motionDemo,true);assert.equal(JSON.stringify(team.data.motion),work);assert.deepEqual(storage.get('family-play:v1').stickers,[]);motionDo(team,'close-demo');assert.equal(team.data.motionDemo,false);assert.equal(team.data.motion.phase,'edit');assert.equal(JSON.stringify(team.data.motion),work);assert.equal(timers.size,1);assert.ok(audios.every(a=>a.destroyed));assert.equal(storage.get('family-play:v1').age,'adult');
  motionDo(team,'pick',{move:'clap'});motionDo(team,'pick',{move:'wave'});assert.equal(team.data.correct,false);motionDo(team,'confirm');assert.deepEqual(storage.get('family-play:v1').stickers,[]);motionDo(team,'complete');assert.equal(team.data.view,'done');assert.deepEqual(storage.get('family-play:v1').stickers,['team']);team.onUnload();kids.onUnload();
 }
});

test('动作入口首次准备完整往返且保存失败不导航，不绕过成人确认',async()=>{
 const {page,event,storage,navigation,timers,audios,faults}=harness();const first=await page('team');first.onLoad({activity:'motion'});first.onShow();assert.equal(first._pendingMotion,false);assert.equal(first._visible,false);assert.equal(timers.size,0);assert.equal(audios.length,0);assert.match(navigation.at(-1),/prepare=1&destination=team&activity=motion$/);assert.notEqual(storage.get('family-play:v1')?.playReady,true);
 const home=await page('home');home.onLoad(playEntryQuery(navigation.at(-1)));home.onShow();assert.equal(home.data.mode,'prepare');assert.equal(home.data.activity,'motion');const count=navigation.length;faults.save=true;home.confirmPlay();assert.equal(navigation.length,count);assert.notEqual(storage.get('family-play:v1')?.playReady,true);
 faults.save=false;home.confirmPlay();assert.equal(navigation.at(-1),'/pages/family-team/family-team?activity=motion');const query=playEntryQuery(navigation.at(-1));home.onHide();assert.equal(home.data.activity,'');const next=await page('team');next.onLoad(query);next.onShow();assert.equal(next.data.view,'play');assert.equal(next.data.task.id,'c4');assert.deepEqual(Array.from(next.data.motion.moves),[null,null]);assert.equal(next.data.mission.id,'motion');assert.equal(audios.length,0);next.onUnload();first.onUnload();
});

test('动作入口白名单和首页清理保持旧邀请优先，取消或切普通入口不串动作',async()=>{
 for(const activity of ['MOTION',' motion','find','motion&x=1',['motion'],{id:'motion'},null,undefined]){
  const {page,navigation}=harness();const home=await page('home');home.onLoad({prepare:'1',destination:'team',activity});assert.equal(home.data.activity,'');home.confirmPlay();assert.equal(navigation.at(-1),'/pages/family-team/family-team');const team=await page('team');team.onLoad({activity});team.onShow();assert.equal(team.data.view,'menu');team.onUnload();
 }
 for(const action of ['back','adult','kids','team','onHide']){
  const {page,navigation}=harness();const home=await page('home');home.onLoad({prepare:'1',destination:'team',activity:'motion'});assert.equal(home.data.activity,'motion');home[action]();assert.equal(home.data.activity,'',action);home.confirmPlay();assert.ok(!navigation.some(url=>url.includes('activity=')),action);
 }
 const {page,navigation}=harness();const code=`${version}.train.2.17`,home=await page('home');home.onLoad({prepare:'1',destination:'team',activity:'motion',challenge:code});assert.equal(home.data.destination,'kids');assert.equal(home.data.activity,'');home.confirmPlay();assert.equal(navigation.at(-1),'/pages/family-kids/family-kids?challenge='+code);
 const kids=await page('kids');kids.onLoad(playEntryQuery(navigation.at(-1)));kids.onShow();assert.equal(kids.data.invite.game,'train');assert.equal(kids.data.invite.level,2);assert.equal(kids.data.invite.seed,17);kids.onUnload();
});

test('动作入口不能携带请求跨过首次准备中的休息期，确认时到期也丢弃',async()=>{
 const originalNow=Date.now;let now=originalNow();Date.now=()=>now;
 try{for(const route of ['team-unready','home-direct','ready-team','expires-at-confirm']){
  const {page,storage,navigation,audios}=harness();storage.set('family-play:v1',{playReady:route==='ready-team',budget:route==='expires-at-confirm'?{used:0,active:null,restUntil:0}:{used:600000,active:null,restUntil:now+10000}});
  let team;
  if(route==='ready-team'){team=await page('team');team.onLoad({activity:'motion'});team.onShow();assert.equal(team.data.rest,true);assert.equal(team._pendingMotion,false);team.onHide();now+=600001;team.onShow();assert.equal(team.data.view,'menu');assert.equal(team.data.rest,false);}
  else{
   let query={prepare:'1',destination:'team',activity:'motion'};
   if(route==='team-unready'){const first=await page('team');first.onLoad({activity:'motion'});first.onShow();assert.ok(!navigation.at(-1).includes('activity='));query=playEntryQuery(navigation.at(-1));first.onUnload();}
   const home=await page('home');home.onLoad(query);home.onShow();
   if(route==='expires-at-confirm'){assert.equal(home.data.activity,'motion');const s=storage.get('family-play:v1');s.budget={used:600000,active:null,restUntil:0};storage.set('family-play:v1',s);}
   else{assert.equal(home.data.activity,'');now+=600001;}
   home.confirmPlay();assert.equal(navigation.at(-1),'/pages/family-team/family-team');team=await page('team');team.onLoad(playEntryQuery(navigation.at(-1)));team.onShow();assert.equal(team.data.view,'menu');assert.notEqual(team.data.mission.id,'motion');
   if(route==='expires-at-confirm'){assert.equal(team.data.rest,true);team.onHide();now+=600001;team.onShow();assert.equal(team.data.view,'menu');assert.equal(team.data.rest,false);}
  }
  assert.equal(audios.length,0);assert.equal(team._motionTimer,null);assert.equal(team._demoTimer,null);team.onUnload();
 }}finally{Date.now=originalNow;}
});

test('动作入口一次消费，后台回来保留作品和暂停状态，普通合作与热身不变',async()=>{
 const {page,event,storage,audios}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const raw=storage.get('family-play:v1');raw.soundEnabled=true;storage.set('family-play:v1',raw);
 const team=await page('team');team.onLoad({activity:'motion'});team.onShow();assert.equal(team.data.task.id,'c4');motionDo(team,'pick',{move:'wave'});motionDo(team,'pick',{move:'clap'});motionDo(team,'play');assert.equal(team.data.motion.phase,'playing');assert.ok(audios.length>0);team.onHide();const work=JSON.stringify(team.data.motion.moves),audioCount=audios.length;assert.equal(team.data.motion.phase,'paused');team.onShow();assert.equal(team.data.task.id,'c4');assert.equal(JSON.stringify(team.data.motion.moves),work);assert.equal(team.data.motion.phase,'paused');assert.equal(audios.length,audioCount);assert.ok(audios.every(a=>a.destroyed));assert.equal(team._motionTimer,null);assert.deepEqual(storage.get('family-play:v1').stickers,[]);
 team.menu();team.onHide();team.onShow();assert.equal(team.data.view,'menu');team.select(event({id:'motion'}));team.start();assert.equal(team.data.task.id,'c3');assert.equal(team.data.view,'play');team.menu();team.select(event({id:'snack'}));assert.equal(team.data.mission.id,'snack');team.onUnload();
});

test('直达动作空白半成品与填满后台保持，旧面板失效且pending非菜单不覆盖作品',async()=>{
 for(const moves of [[],['wave'],['wave','clap']]){const {page,event,timers,audios,storage}=harness(),home=await page('home');home.onLoad();home.kids();home.confirmPlay();const p=await page('team');p.onLoad({activity:'motion'});p.onShow();for(const move of moves)motionDo(p,'pick',{move});const work=JSON.stringify(p.data.motion);
  motionDo(p,'options');const old=event(visibleTeamButtons(p).find(n=>n.dataset.action==='length'&&n.dataset.value==='3').dataset);p.onHide();p.onShow();assert.equal(p.data.view,'play');assert.equal(p.data.task.id,'c4');assert.equal(JSON.stringify(p.data.motion),work);assert.equal(p.data.motionOptionsOpen,false);p.motionAction(old);assert.equal(JSON.stringify(p.data.motion),work);
  // Fault probe: even an outstanding initial intent must be consumed, never applied over work.
  p._pendingMotion=true;p.onHide();p.onShow();assert.equal(p._pendingMotion,false);assert.equal(JSON.stringify(p.data.motion),work);assert.equal(p.data.view,'play');p.onHide();p.onShow();assert.equal(JSON.stringify(p.data.motion),work);assert.equal(p._motionTimer,null);assert.equal(p._demoTimer,null);assert.equal(audios.length,0);assert.equal(timers.size,1);assert.deepEqual(storage.get('family-play:v1').stickers,[]);p.onUnload();
 }
});

test('动作内部直达模式只限可见菜单的motion，手动dataset不能改变普通热身路径',async()=>{
 const {page,event,storage}=harness(),home=await page('home');home.onLoad();home.kids();home.confirmPlay();const p=await page('team');p.onShow();const initial=JSON.stringify({mission:p.data.mission,view:p.data.view,task:p.data.task,motion:p.data.motion});
 for(const [id,entry]of [['snack','motion-edit'],['find','motion-edit'],['motion','invalid']]){p.selectMission(id,entry);assert.equal(JSON.stringify({mission:p.data.mission,view:p.data.view,task:p.data.task,motion:p.data.motion}),initial);}
 p.onHide();p.selectMission('motion','motion-edit');assert.equal(p.data.view,'menu');p.onShow();const state=storage.get('family-play:v1');state.budget={used:300000,active:null,restUntil:Date.now()+60000};storage.set('family-play:v1',state);p.selectMission('motion','motion-edit');assert.equal(p.data.rest,true);assert.equal(p.data.view,'menu');
 state.budget={used:0,active:null,restUntil:0};storage.set('family-play:v1',state);p.clock();assert.equal(p.data.rest,false);p.select(event({id:'motion',entry:'motion-edit'}));assert.equal(p.data.task.id,'c3');assert.equal(p.data.view,'handoff');const normal=JSON.stringify(p.data.motion);p.selectMission('motion','motion-edit');assert.equal(p.data.task.id,'c3');assert.equal(p.data.view,'handoff');assert.equal(JSON.stringify(p.data.motion),normal);
 const direct=visibleTeamButtons(p).find(n=>n.dataset.action==='direct');assert.ok(direct);p.motionAction(event(direct.dataset));assert.equal(p.data.task.id,'c4');assert.equal(p.data.motion.phase,'edit');p.menu();p.select(event({id:'motion'}));p.start();assert.equal(p.data.task.id,'c3');assert.equal(p.data.view,'play');p.onUnload();
});

test('儿童动作导航仅菜单可用，预算到期拒绝且往返不替花园保存失败草稿',async()=>{
 const {page,event,storage,navigation,faults,timers}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();
 assert.deepEqual(templateElements(kids,'kids').filter(n=>n.handler==='start').map(n=>n.dataset.game),['kitchen','train','garden']);assert.ok(templateElements(kids,'kids').find(n=>n.handler==='openMaker').text.includes('编一列形状火车'));assert.ok(templateElements(kids,'kids').some(n=>n.text.includes('兔熊小厨房 / 规律小火车的难度')));
 kids.begin('train',1,17);let count=navigation.length;kids.openMotion();assert.equal(navigation.length,count);kids.menu();kids.onHide();kids.openMotion();assert.equal(navigation.length,count);kids.onShow();
 const saved=JSON.stringify(storage.get('family-play:v1').gardenLayout);gardenDo(kids,'open');faults.save=true;gardenDo(kids,'place',{gardenIndex:0});assert.equal(kids.data.gardenUnsaved,true);gardenDo(kids,'menu');faults.save=false;const draft=JSON.stringify(kids.data.gardenLayout);kids.openMotion();assert.equal(timers.size,0);assert.equal(JSON.stringify(storage.get('family-play:v1').gardenLayout),saved);assert.equal(kids.data.gardenUnsaved,true);kids.onHide();
 const team=await page('team');team.onLoad(playEntryQuery(navigation.at(-1)));team.onShow();team.onHide();kids.onShow();assert.equal(JSON.stringify(kids.data.gardenLayout),draft);assert.equal(kids.data.gardenUnsaved,true);assert.equal(JSON.stringify(storage.get('family-play:v1').gardenLayout),saved);
 const s=storage.get('family-play:v1');s.budget={used:600000,active:null,restUntil:0};storage.set('family-play:v1',s);count=navigation.length;kids.openMotion();assert.equal(kids.data.view,'rest');assert.equal(navigation.length,count);team.onUnload();kids.onUnload();
});

test('动作入口导航失败恢复菜单和预算，保留草稿，旧失败回调不复活已离开页',async()=>{
 const originalNow=Date.now;let now=originalNow();Date.now=()=>now;
 try{
  const {page,event,storage,navigation,timers,faults,wx}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();const saved=JSON.stringify(storage.get('family-play:v1').gardenLayout);
  gardenDo(kids,'open');faults.save=true;gardenDo(kids,'place',{gardenIndex:0});gardenDo(kids,'menu');faults.save=false;const draft=JSON.stringify(kids.data.gardenLayout),attempts=[];wx.navigateTo=options=>attempts.push(options);
  kids.openMotion();assert.equal(kids._visible,false);assert.equal(timers.size,0);attempts[0].fail?.();assert.equal(kids._visible,true);assert.equal(timers.size,1);assert.equal(kids.data.gardenUnsaved,true);assert.equal(JSON.stringify(kids.data.gardenLayout),draft);assert.equal(JSON.stringify(storage.get('family-play:v1').gardenLayout),saved);kids.selectLevel(event({value:3}));assert.equal(kids.data.level,3);
  kids.openMotion();assert.equal(attempts.length,2);attempts[0].fail?.();assert.equal(kids._visible,false,'旧回调不能恢复新跳转中的页面');assert.equal(timers.size,0);attempts[1].fail?.();assert.equal(kids._visible,true);assert.equal(timers.size,1);
  kids.start(event({game:'train'}));const used=storage.get('family-play:v1').budget.used;now+=1500;timers.get(kids._timer)();assert.equal(storage.get('family-play:v1').budget.used,used+1500);assert.equal(kids.data.view,'game');kids.menu();wx.navigateTo=()=>{throw Error('Local navigation unavailable');};assert.doesNotThrow(()=>kids.openMotion());assert.equal(kids._visible,true);assert.equal(timers.size,1);
  wx.navigateTo=options=>attempts.push(options);kids.openMotion();const stale=attempts.at(-1);kids.onHide();stale.fail?.();assert.equal(kids._visible,false);assert.equal(timers.size,0);kids.onShow();kids.openMotion();const unloaded=attempts.at(-1);kids.onUnload();unloaded.fail?.();assert.equal(kids._visible,false);assert.equal(timers.size,0);assert.equal(JSON.stringify(storage.get('family-play:v1').gardenLayout),saved);
 }finally{Date.now=originalNow;}
});

test('直接盘子：真实空盘和盘沿是选盘触点，水果独立取回且不切换另一盘',async()=>{
 const {page,event,storage}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();kids.begin('kitchen',2,17,2);
 const nodes=()=>templateElements(kids,'kids'),cls=c=>nodes().filter(n=>n.className?.split(' ').includes(c));
 const plate=g=>{const b=cls('k2-plate-select').find(n=>n.dataset.guest===g);assert.ok(b,'盘内有原生选盘触点');assert.equal(b.name,'button');assert.equal(b.handler,'kitchenAction');assert.equal(b.attrs.catchtap,'kitchenAction');assert.equal(b.dataset.action,'select');return b;};
 assert.equal(cls('k2-select').length,0,'删除盘外选盘行');assert.equal(cls('k2-dish').length,2);assert.equal(cls('k2-plate-select').length,2);
 for(const guest of ['rabbit','bear']){const b=plate(guest);assert.ok(b.className.includes('k2-dish'));assert.ok(b.ariaLabel.includes(kids.data.kitchenGuests.find(g=>g.id===guest).name));}
 const stale=event(plate('rabbit').dataset);kids.kitchenAction(stale);assert.equal(kids.data.kitchen.selected,'rabbit');const current=event(plate('rabbit').dataset),token=kids.data.taskToken;kids.kitchenAction(current);assert.equal(kids.data.taskToken,token,'同盘选择无操作');
 kitchenDo(kids,'add',{guest:'rabbit',food:'apple'});assert.equal(plate('rabbit').className.includes('k2-dish'),false,'有水果时用盘内盘沿');
 const dish=cls('k2-dish').find(n=>n.children.some(c=>c.dataset?.guest==='rabbit'));assert.ok(dish);assert.equal(dish.name,'view');assert.equal(dish.handler,undefined,'盘框不接收冒泡动作');assert.ok(dish.children.some(n=>n.className?.includes('k2-food-zone')));assert.ok(dish.children.some(n=>n.dataset.action==='select'));
 kids.kitchenAction(event(plate('bear').dataset));const before=kids.data.taskToken,remove=nodes().find(n=>n.name==='button'&&n.dataset.action==='remove'&&n.dataset.guest==='rabbit');assert.ok(remove);assert.equal(remove.attrs.catchtap,'kitchenAction');kids.kitchenAction(event(remove.dataset));assert.equal(kids.data.kitchen.selected,'bear');assert.equal(kids.data.kitchen.plates.rabbit.apple,0);assert.equal(kids.data.taskToken,before);assert.ok(plate('rabbit').className.includes('k2-dish'),'取回最后一份恢复完整空盘');
 kids.kitchenAction(stale);assert.equal(kids.data.kitchen.selected,'bear','旧盘选择不能跨选中身份');fillKitchen(kids);assert.equal(kids.data.correct,false);assert.equal(nodes().some(n=>n.handler==='next'),false);assert.deepEqual(storage.get('family-play:v1').stickers,[]);kids.onUnload();
});

test('直接盘子：收到后整盘拿回保留食物，静态水果没有取回事件，完成盘锁定',async()=>{
 for(const first of ['rabbit','bear']){
  const {page,event,storage}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();kids.begin('kitchen',2,17,2);fillKitchen(kids);
  const nodes=()=>templateElements(kids,'kids'),plate=g=>nodes().find(n=>n.name==='button'&&n.className?.split(' ').includes('k2-received-plate')&&n.dataset.guest===g);
  kitchenTap(kids,event,'select',first);kitchenTap(kids,event,'serveGuest',first);let p=plate(first);assert.ok(p,'收到盘本身是拿回触点');assert.equal(p.dataset.action,'takeBack');assert.equal(p.disabled,false);assert.match(p.text,/拿回整盘/);assert.equal(p.attrs.catchtap,'kitchenAction');
  const staticFruit=p.children.find(n=>n.className?.includes('k2-food-zone')).children.filter(n=>n.className?.includes('k2-snack'));assert.ok(staticFruit.length);assert.ok(staticFruit.every(n=>n.name==='text'&&!n.handler&&!n.dataset.action&&n.ariaLabel.startsWith('已送给')));assert.equal(nodes().filter(n=>n.name==='button'&&n.dataset.action==='remove'&&n.dataset.guest===first).length,0);
  const recall=event(p.dataset),counts=JSON.stringify(kids.data.kitchen.plates);kids.kitchenAction(recall);assert.equal(JSON.stringify(kids.data.kitchen.plates),counts);assert.equal(kids.data.kitchen.selected,first);assert.equal(kids.data.kitchen.receipts[first],'editing');assert.equal(kids.data.correct,false);const after=JSON.stringify(kids.data.kitchen);kids.kitchenAction(recall);assert.equal(JSON.stringify(kids.data.kitchen),after);
  kitchenTap(kids,event,'serveGuest',first);const other=first==='rabbit'?'bear':'rabbit';kitchenTap(kids,event,'select',other);kitchenTap(kids,event,'serveGuest',other);assert.equal(kids.data.correct,true);for(const guest of [first,other]){p=plate(guest);assert.ok(p&&p.disabled);assert.match(p.text,/已送到/);assert.ok(!p.text.includes('拿回'));kids.kitchenAction(event(p.dataset));}assert.equal(kids.data.kitchen.phase,'served');assert.deepEqual(storage.get('family-play:v1').stickers,[]);kids.onUnload();
 }
});

test('直接盘子：独立示范的选盘提示位于盘内，不改变玩家，覆盖层拒绝旧盘事件',async()=>{
 const {page,event,timers}=harness();const home=await page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await page('kids');kids.onLoad();kids.onShow();kids.begin('kitchen',1,17,2);
 const select=templateElements(kids,'kids').find(n=>n.name==='button'&&n.className?.split(' ').includes('k2-plate-select'));assert.ok(select);const old=event(select.dataset),work=JSON.stringify(kids.data.kitchen);kitchenDo(kids,'demo');const tick=timers.get(kids._demoTimer);
 for(let frame=0;frame<12;frame++){
  const demo=templateElements(kids,'kids').filter(n=>n.className?.split(' ').includes('k2-demo-tables'))[0];assert.ok(demo);const flatten=n=>[n,...n.children.flatMap(flatten)],dishes=flatten(demo).filter(n=>n.className?.split(' ').includes('k2-dish'));assert.equal(dishes.length,2);assert.ok(dishes.every(d=>flatten(d).some(n=>n.className?.split(' ').includes('k2-demo-select'))),'示范选盘提示在盘内');
  kids.kitchenAction(old);assert.equal(JSON.stringify(kids.data.kitchen),work);if(frame<11)tick();
 }
 assert.ok(kids._demoTimer);tick();assert.equal(kids._demoTimer,null);assert.equal(kids.data.demoFinished,true);kitchenDo(kids,'close-demo');assert.equal(JSON.stringify(kids.data.kitchen),work);kids.onHide();kids.onShow();kids.kitchenAction(old);assert.equal(JSON.stringify(kids.data.kitchen),work);kids.onUnload();
});

test('直接盘子：选中边框层叠同时覆盖整盘按钮与有水果盘框',()=>{
 const css=readFileSync(join(root,'miniprogram/src/pages/family-kids/family-kids.wxss'),'utf8').replace(/\/\*[\s\S]*?\*\//g,''),rules=[];
 for(const [order,m] of [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].entries())for(const selector of m[1].trim().split(',')){
  if(/[:@]/.test(selector))continue;const declarations=[...m[2].matchAll(/(?:^|;)\s*(border(?:-color)?)\s*:\s*([^;]+)/g)];
  for(const d of declarations){const color=d[2].match(/#[\da-fA-F]+\b|\btransparent\b/);if(color)rules.push({selector:selector.trim(),color:color[0],specificity:(selector.match(/\.[\w-]+/g)||[]).length*100+(selector.match(/(?:^|\s)[a-z][\w-]*/g)||[]).length,order});}
 }
 const matches=(selector,tree)=>{const parts=selector.split(/\s+/),match=(part,node)=>{const tag=part.match(/^[a-z][\w-]*/)?.[0];return (!tag||tag===node.tag)&&[...part.matchAll(/\.([\w-]+)/g)].every(m=>node.classes.includes(m[1]));};let i=tree.length-1;if(!match(parts.pop(),tree[i--]))return false;for(const part of parts.reverse()){while(i>=0&&!match(part,tree[i]))i--;if(i<0)return false;i--;}return true;};
 for(const tag of ['button','view']){const tree=[{tag:'view',classes:['family','k2-game']},{tag:'view',classes:['k2-card','k2-selected']},{tag,classes:['k2-dish',...(tag==='button'?['k2-plate-select']:[])]}];const winner=rules.filter(r=>matches(r.selector,tree)).sort((a,b)=>a.specificity-b.specificity||a.order-b.order).at(-1);assert.equal(winner?.color,'#b64b27',tag+'选中盘边框');}
});

function cafeNodes(p){return templateElements(p,'cafe');}
function cafeButton(p,action,fields={}){const b=cafeNodes(p).find(n=>n.name==='button'&&n.handler==='cafeAction'&&n.dataset.action===action&&(!p.data.demo||n.dataset.demoRun===p.data.demoRun)&&Object.entries(fields).every(([k,v])=>n.dataset[k]===v));assert.ok(b,'cafe按钮 '+action+' '+JSON.stringify(fields));return b;}
function cafeDo(p,action,fields={}){const b=cafeButton(p,action,fields);assert.equal(b.disabled,false,action);p.cafeAction({currentTarget:{dataset:b.dataset}});return b;}
async function preparedCafe(h=harness()) { const home=await h.page('home');home.onLoad();home.kids();home.confirmPlay();const cafe=await h.page('cafe');cafe.onLoad();cafe.onShow();return {...h,cafe}; }
function cafeOrders(p){for(const guest of ['rabbit','bear']){cafeDo(p,p.data.duetOpen?'duet-add':'select',{guest});cafeDo(p,'add',{food:'apple'});}}
function cafeMainPieces(p){return cafeFlatten(cafeNodes(p).find(n=>cafeHas(n,'cafe-duet-canvas')).children).filter(n=>cafeHas(n,'cafe-duet-piece'));}
function cafeDraftRemove(p,guest,food){cafeDo(p,'pick-duet-part',{guest,food});cafeDo(p,'remove',{guest,food});}
function cafeCook(p){for(const g of [...p.data.guests]){if(g.received)continue;cafeDo(p,'select',{guest:g.id});for(const f of g.order)cafeDo(p,'add',{food:f.id});cafeDo(p,'serveGuest',{guest:g.id});}}

test('轮流小店从真实菜单进入，可同单主动交接，逐客收到后换人或同人重编，无奖励分享订单',async()=>{
 const h=harness(),home=await h.page('home');home.onLoad();home.kids();home.confirmPlay();const kids=await h.page('kids');kids.onLoad();kids.onShow();const entry=templateElements(kids,'kids').find(n=>n.handler==='openCafe');assert.ok(entry&&entry.text.includes('两个人'));kids.openCafe();assert.equal(kids._visible,false);assert.equal(h.navigation.at(-1),'/pages/family-cafe/family-cafe');
 const p=await h.page('cafe');p.onLoad({orders:'forged',role:'family',seed:'123'});p.onShow();assert.equal(p.data.view,'guide');assert.equal(p.data.cafe.orderer,'child');const share=()=>assert.deepEqual(JSON.parse(JSON.stringify(p.onShareAppMessage())),{title:'一起长大 · 家庭游戏屋',path:'/pages/family-home/family-home'});share();cafeDo(p,'role',{role:'family'});cafeDo(p,'begin');assert.equal(p.data.cafe.selected,'rabbit');assert.equal(cafeButton(p,'commit').disabled,true);
 cafeOrders(p);assert.equal(p.data.cafe.phase,'order');assert.equal(cafeButton(p,'commit').disabled,false);const oldAdd={currentTarget:{dataset:cafeButton(p,'add',{food:'apple'}).dataset}};cafeDo(p,'commit');assert.equal(p.data.cafe.phase,'handoff');assert.equal(p.data.cafe.plates.rabbit.apple,0);p.cafeAction(oldAdd);assert.equal(p.data.cafe.plates.bear.apple,0);share();cafeDo(p,'start');cafeDo(p,'select',{guest:'rabbit'});cafeDo(p,'add',{food:'apple'});assert.equal(p.data.cafe.receipts.rabbit,'editing');cafeDo(p,'serveGuest',{guest:'rabbit'});assert.equal(p.data.cafe.phase,'cook');assert.equal(p.data.cafe.receipts.bear,'editing');assert.equal(cafeButton(p,'serveGuest').disabled,true);share();
 const recall=cafeDo(p,'takeBack',{guest:'rabbit'});assert.equal(p.data.cafe.plates.rabbit.apple,1);assert.equal(p.data.cafe.receipts.rabbit,'editing');p.cafeAction({currentTarget:{dataset:recall.dataset}});assert.equal(p.data.cafe.plates.rabbit.apple,1);cafeDo(p,'serveGuest',{guest:'rabbit'});cafeDo(p,'select',{guest:'bear'});cafeDo(p,'add',{food:'apple'});cafeDo(p,'serveGuest',{guest:'bear'});assert.equal(p.data.cafe.phase,'served');assert.ok(cafeNodes(p).filter(n=>n.className?.split(' ').includes('cafe-received-dish')).every(n=>n.disabled));share();
 const orders=JSON.stringify(p.data.cafe.orders),oldSwap=cafeDo(p,'swap');assert.equal(p.data.cafe.orderer,'child');assert.equal(p.data.cafe.phase,'order');assert.equal(JSON.stringify(p.data.cafe.orders),orders);assert.equal(p.data.cafe.plates.rabbit.apple,0);p.cafeAction({currentTarget:{dataset:oldSwap.dataset}});assert.equal(p.data.cafe.orderer,'child');cafeDo(p,'remove',{guest:'rabbit',food:'apple'});cafeDo(p,'add',{food:'strawberry'});cafeDo(p,'commit');cafeDo(p,'start');cafeCook(p);cafeDo(p,'editOrder');assert.equal(p.data.cafe.orderer,'child');assert.equal(p.data.cafe.orders.rabbit.strawberry,1);assert.equal(p.data.cafe.plates.rabbit.strawberry,0);assert.deepEqual(h.storage.get('family-play:v1').stickers,[]);share();p.onUnload();
});

test('轮流小店错送后同token连续增减不丢点击，未选订单取回不换客，盘满与图示不代送',async()=>{
 const {cafe:p,event,storage}=await preparedCafe();cafeDo(p,'begin');cafeDo(p,'add',{food:'apple'});cafeDo(p,'select',{guest:'bear'});cafeDo(p,'add',{food:'strawberry'});const selected=p.data.cafe.selected;cafeDo(p,'remove',{guest:'rabbit',food:'apple'});assert.equal(p.data.cafe.selected,selected);cafeDo(p,'select',{guest:'rabbit'});for(let i=0;i<3;i++)cafeDo(p,'add',{food:'apple'});assert.equal(cafeButton(p,'add',{food:'apple'}).disabled,true);cafeDo(p,'commit');cafeDo(p,'start');cafeDo(p,'select',{guest:'rabbit'});cafeDo(p,'serveGuest',{guest:'rabbit'});assert.equal(p.data.cafe.receipts.rabbit,'retry');const token=p.data.cafeToken,add=event(cafeButton(p,'add',{food:'apple'}).dataset);p.cafeAction(add);p.cafeAction(add);assert.equal(p.data.cafeToken,token);assert.equal(p.data.cafe.plates.rabbit.apple,2);assert.equal(p.data.cafe.receipts.rabbit,'editing');cafeDo(p,'serveGuest',{guest:'rabbit'});assert.equal(p.data.cafe.receipts.rabbit,'retry');const retryToken=p.data.cafeToken,remove=event(cafeButton(p,'remove',{guest:'rabbit',food:'apple'}).dataset);p.cafeAction(remove);p.cafeAction(remove);assert.equal(p.data.cafeToken,retryToken);assert.equal(p.data.cafe.plates.rabbit.apple,0);
 cafeDo(p,'help');assert.equal(p.data.cafe.help,true);assert.ok(cafeNodes(p).some(n=>n.className?.includes('cafe-difference')));assert.equal(p.data.cafe.phase,'cook');assert.equal(p.data.cafe.receipts.rabbit,'editing');for(let i=0;i<4;i++)cafeDo(p,'add',{food:'apple'});assert.equal(cafeButton(p,'add',{food:'apple'}).disabled,true);assert.equal(p.data.cafe.plates.rabbit.apple,4);cafeDo(p,'editOrder');assert.equal(p.data.cafe.orders.rabbit.apple,3);assert.equal(p.data.cafe.plates.rabbit.apple,0);assert.equal(p.data.cafe.help,false);assert.deepEqual(storage.get('family-play:v1').stickers,[]);p.onUnload();
});

test('轮流小店图示由实际配方派生，角色开始和示范保持主动且不预填玩家',async()=>{
 const {cafe:p,audios,storage}=await preparedCafe();assert.deepEqual(JSON.parse(JSON.stringify(p.data.guideExamples.map(e=>({foods:e.foods.map(f=>f.id),shapes:e.beats.map(b=>b.shape)})))),[{foods:['apple'],shapes:['round']},{foods:['apple','strawberry'],shapes:['round','roof']}]);
 const rows=cafeNodes(p).filter(n=>n.className?.split(' ').includes('cafe-guide-example'));assert.equal(rows.length,2);assert.ok(rows[1].text.includes('多一份，多一拍'));assert.ok(cafeNodes(p).some(n=>n.className?.split(' ').includes('cafe-guide-steps')&&n.text.includes('交给伙伴装送')&&n.text.includes('点客人演')));
 assert.equal(p.data.demo,false);assert.equal(audios.length,0);assert.equal(p.data.cafe.orders.rabbit.apple,0);cafeDo(p,'role',{role:'family'});assert.match(cafeButton(p,'begin').text,/家人来点单/);cafeDo(p,'begin');assert.equal(p.data.cafe.orderer,'family');assert.equal(p.data.cafe.phase,'order');assert.equal(p.data.cafe.orders.bear.strawberry,0);assert.deepEqual(storage.get('family-play:v1').stickers,[]);p.onUnload();
});

test('轮流小店独立16帧完整示范逐拍对应，送到不自演且全阶段隔离玩家',async()=>{
 const original=Date.now;let now=1800000000000;Date.now=()=>now;
 try{for(const phase of ['guide','order','handoff','cook','served']){
  const {cafe:p,timers,event,storage,audios,interruptions}=await preparedCafe();cafeDo(p,'sound');if(phase!=='guide'){cafeDo(p,'begin');cafeOrders(p);if(phase!=='order'){cafeDo(p,'commit');if(phase!=='handoff'){cafeDo(p,'start');if(phase==='served')cafeCook(p);else cafeDo(p,'help');}}}
  const work=JSON.stringify(p.data.cafe),oldPlayer=event(cafeNodes(p).find(n=>n.name==='button'&&n.dataset.action==='exit').dataset);cafeDo(p,'demo');assert.equal(p.data.demoPlaying,false);assert.equal(p._demoTimer,null);cafeDo(p,'play-demo');const tick=timers.get(p._demoTimer),close=event(cafeButton(p,'close-demo').dataset),oldReplay=event(cafeButton(p,'replay-demo').dataset);assert.equal(p.data.demoTotal,16);assert.equal(p._performTimer,null);
  for(let f=0;f<16;f++){
   if(f){now+=900;tick();}assert.equal(p.data.demoFrame,f);assert.equal(p.data.demoFinished,false);assert.equal(JSON.stringify(p.data.cafe),work);assert.equal(p.data.performance,null);assert.equal(p.data.soundEnabled,true);assert.equal(audios.length,0);assert.equal(interruptions.size,0);p.cafeAction(oldPlayer);assert.equal(p.data.demo,true);
   const d=p.data.demoBoard;assert.equal(d.cafe.orders.rabbit.apple,1);assert.equal(d.cafe.orders.rabbit.strawberry,f?1:0);assert.equal(d.cafe.orders.bear.apple,0);assert.equal(d.cafe.orders.bear.strawberry,1);assert.equal(d.cafe.orderer,'child');assert.equal(d.cafe.phase,f<2?'order':f===2?'handoff':f<13?'cook':'served');
   assert.equal(d.cafe.plates.rabbit.apple,f>=5?1:0);assert.equal(d.cafe.plates.rabbit.strawberry,f>=6?1:0);assert.equal(d.cafe.plates.bear.strawberry,f>=12?1:0);assert.equal(d.cafe.receipts.rabbit,f>=7?'received':'editing');assert.equal(d.cafe.receipts.bear,f>=13?'received':'editing');
   const active=f===8||f===9?'rabbit':f===14?'bear':null;
   for(const guest of d.guests){assert.equal(guest.performing,guest.id===active);assert.equal(guest.performIndex,guest.id===active?(f===9?1:0):-1);assert.equal(guest.cues[0].kind,guest.id===active?'perform':'');if(guest.id===active)assert.equal(guest.displayTrick,f===8?'round':'roof');}
   const panel=cafeNodes(p).find(n=>n.className?.split(' ').includes('cafe-demo-panel')),flatten=nodes=>nodes.flatMap(n=>[n,...flatten(n.children)]),nodes=flatten(panel.children);assert.ok(panel.text.includes('示例订单已放好'));assert.equal(nodes.filter(n=>n.name==='button').length,4);assert.ok(nodes.filter(n=>n.name==='button').every(n=>['close-demo','pause-demo','next-demo','replay-demo'].includes(n.dataset.action)));
   const hasClass=(n,c)=>n.className?.split(' ').includes(c),orders=nodes.filter(n=>hasClass(n,'cafe-demo-order')),plates=nodes.filter(n=>hasClass(n,'cafe-demo-plate')),supply=nodes.find(n=>hasClass(n,'cafe-demo-supply')),serve=nodes.filter(n=>hasClass(n,'cafe-demo-action-strip'));
   assert.ok(orders.every(n=>!n.text.includes('☝')),'订单仅展示结果，添加手势不在订单内');assert.equal(plates.filter(n=>n.text.includes('☝')).length,f===4||f===11?1:0,'盘内手指只选盘，不添加或送出');
   assert.equal(!!supply,[1,5,6,12].includes(f));if(supply)assert.ok(supply.text.includes('☝ '+(f===5?'苹果':'草莓')),'添加只指向食物栏');assert.equal(serve.length,f===7||f===13?1:0);if(serve.length){assert.match(serve[0].text,/示范操作.*☝ 送给/);assert.ok(!nodes.find(n=>hasClass(n,'cafe-demo-guests')).text.includes('☝ 送给'),'送出条在盘外');}
   const controls=panel.children.find(n=>hasClass(n,'cafe-demo-controls')),content=panel.children.find(n=>hasClass(n,'cafe-demo-content'));assert.ok(controls&&content);assert.equal(flatten(controls.children).filter(n=>n.name==='button').length,4);assert.ok(flatten(content.children).every(n=>n.name!=='button'),'关闭重播在滚动内容外');
   assert.equal(nodes.filter(n=>n.className?.split(' ').includes('cafe-cue-perform')).length,active?1:0);assert.equal(nodes.filter(n=>n.className?.split(' ').includes('cafe-beat-current')).length,active?1:0);
   if(f===1){assert.equal(d.focus,'order');assert.equal(d.guest,'rabbit');assert.match(d.line,/多一拍/);}if(f===7||f===13)assert.match(d.line,/还没开演/);if(f===8||f===14)assert.match(d.prompt,/☝ 点/);if(f===9)assert.equal(d.prompt,'');
   if(f===5||f===6||f===12)assert.equal(d.food,f===5?'apple':'strawberry');
  }
  assert.ok(p._demoTimer);now+=900;tick();assert.equal(p._demoTimer,null);assert.equal(p.data.demoFinished,true);assert.equal(p.data.demoFrame,15);assert.equal(audios.length,0);assert.equal(JSON.stringify(p.data.cafe),work);p.cafeAction(close);assert.equal(p.data.demo,false);assert.equal(JSON.stringify(p.data.cafe),work);
  cafeDo(p,'demo');assert.equal(p.data.demoPlaying,false);assert.equal(p._demoTimer,null);cafeDo(p,'play-demo');const run=p.data.demoRun,stale=timers.get(p._demoTimer);p.cafeAction(oldReplay);assert.equal(p.data.demoRun,run);cafeDo(p,'replay-demo');assert.ok(p.data.demoRun>run);stale();assert.equal(p.data.demoFrame,0);p.onHide();p.onShow();tick();assert.equal(p.data.demo,false);assert.equal(JSON.stringify(p.data.cafe),work);assert.deepEqual(storage.get('family-play:v1').stickers,[]);p.onUnload();assert.equal(timers.size,0);
 }}finally{Date.now=original;}
});

test('轮流小店所有前台阶段累计1500ms，到期先休息清局，后台跨休息与旧事件不复活',async()=>{
 const original=Date.now;let now=1800000000000;Date.now=()=>now;
 try{for(const phase of ['guide','order','handoff','cook','served','demo','demo-auto','demo-paused']){
  const {cafe:p,storage,timers,event}=await preparedCafe();if(!['guide','demo','demo-auto','demo-paused'].includes(phase)){cafeDo(p,'begin');cafeOrders(p);if(phase!=='order'){cafeDo(p,'commit');if(phase!=='handoff'){cafeDo(p,'start');if(phase==='served')cafeCook(p);}}}if(phase.startsWith('demo')){cafeDo(p,'demo');if(phase!=='demo')cafeDo(p,'play-demo');if(phase==='demo-paused')cafeDo(p,'pause-demo');}
  const before=storage.get('family-play:v1').budget.used,callback=timers.get(p._timer),old=event(cafeNodes(p).find(n=>n.name==='button'&&n.dataset.action==='exit').dataset);now+=1500;p.clock();assert.equal(storage.get('family-play:v1').budget.used,before+1500,phase);const state=storage.get('family-play:v1');state.limit=5;state.budget.used=299500;storage.set('family-play:v1',state);now+=600;p.onHide();assert.equal(p.data.view,'rest',phase);assert.equal(p.data.cafe.orders.rabbit.apple,0);assert.equal(p.data.demo,false);assert.equal(timers.size,0);now+=600001;p.onShow();assert.equal(p.data.view,'guide');callback();p.cafeAction(old);assert.equal(p.data.view,'guide');assert.equal(p.data.cafe.orders.rabbit.apple,0);assert.deepEqual(storage.get('family-play:v1').stickers,[]);p.onUnload();
 }}finally{Date.now=original;}
});

test('轮流小店拒绝无准备与传入订单，清除后旧页不恢复作品，清除失败保留',async()=>{
 const h=harness(),p=await h.page('cafe');p.onLoad({orders:'x',role:'family'});p.onShow();assert.equal(p._visible,false);assert.match(h.navigation.at(-1),/prepare=1&destination=kids/);assert.equal(p.data.cafe.orderer,'child');p.cafeAction(h.event({action:'begin',cafeToken:p.data.cafeToken}));assert.equal(p.data.view,'guide');p.onUnload();
 const {cafe:q,page,storage}=await preparedCafe();cafeDo(q,'begin');cafeOrders(q);q.onHide();const mine=await page('mine');mine.onShow();mine.clear();assert.equal(storage.has('family-play:v1'),false);q.onShow();assert.equal(q.data.cafe.orders.rabbit.apple,0);assert.equal(q.data.view,'guide');assert.equal(q._visible,false);q.onUnload();
});

test('轮流小店退出两级导航失败或抛异常可恢复，重复和过期回调不唤醒页面',async()=>{
 for(const mode of ['fail','throw']){const h=await preparedCafe(),p=h.cafe;cafeDo(p,'begin');cafeOrders(p);const work=JSON.stringify(p.data.cafe);let back,home;h.wx.navigateBack=o=>{back=o;if(mode==='throw')throw Error('back');};h.wx.reLaunch=o=>{home=o;if(mode==='throw')throw Error('home');};cafeDo(p,'exit');if(mode==='fail'){assert.equal(p._visible,false);back.fail();assert.equal(p._visible,false);home.fail();}assert.equal(p._visible,true);assert.equal(JSON.stringify(p.data.cafe),work);assert.equal(h.timers.size,1);const token=p.data.cafeToken;back.fail();home?.fail();assert.equal(p.data.cafeToken,token);p.onHide();back.fail();home?.fail();assert.equal(p._visible,false);p.onUnload();}
});

test('轮流小店入口失败恢复菜单和失败花园草稿，旧导航回调不唤醒页面',async()=>{
 const h=harness(),home=await h.page('home');home.onLoad();home.kids();home.confirmPlay();const p=await h.page('kids');p.onLoad();p.onShow();p.gardenAction(h.event({action:'open',gardenToken:p.data.gardenToken}));h.faults.save=true;p.gardenAction(h.event({action:'place',gardenToken:p.data.gardenToken,gardenIndex:0}));assert.equal(p.data.gardenUnsaved,true);p.gardenAction(h.event({action:'menu',gardenToken:p.data.gardenToken}));h.faults.save=false;const work=JSON.stringify(p.data.gardenLayout);let nav;h.wx.navigateTo=o=>{nav=o;};p.openCafe();assert.equal(p._visible,false);nav.fail();assert.equal(p._visible,true);assert.equal(p.data.view,'menu');assert.equal(JSON.stringify(p.data.gardenLayout),work);assert.equal(p.data.gardenUnsaved,true);const token=p.data.taskToken;nav.fail();assert.equal(p.data.taskToken,token);p.onHide();nav.fail();assert.equal(p._visible,false);p.onUnload();
});

test('轮流小店真实模板全部操作有身份且无嵌套，订单与盘子的选中边框均有效',()=>{
 const xml=readFileSync(join(root,'miniprogram/src/pages/family-cafe/family-cafe.wxml'),'utf8');const buttons=[...xml.matchAll(/<button\b[^>]*>/g)].map(m=>m[0]);assert.ok(buttons.length>15);for(const b of buttons){assert.ok(b.includes('catchtap="cafeAction"'));assert.ok(b.includes('data-cafe-token="{{cafeToken}}"'));}
 const css=readFileSync(join(root,'miniprogram/src/pages/family-cafe/family-cafe.wxss'),'utf8'),rules=[];for(const[order,m]of[...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].entries())for(const selector of m[1].trim().split(',')){if(/[:@]/.test(selector))continue;for(const d of m[2].matchAll(/(?:^|;)\s*border(?:-color)?\s*:\s*([^;]+)/g)){const color=d[1].match(/#[\da-fA-F]+\b|\btransparent\b/);if(color)rules.push({selector:selector.trim(),color:color[0],specificity:(selector.match(/\.[\w-]+/g)||[]).length*100+(selector.match(/(?:^|\s)[a-z][\w-]*/g)||[]).length,order});}}
 const match=(part,node)=>{const tag=part.match(/^[a-z][\w-]*/)?.[0];return(!tag||tag===node.tag)&&[...part.matchAll(/\.([\w-]+)/g)].every(m=>node.classes.includes(m[1]));};const matches=(selector,tree)=>{const parts=selector.split(/\s+/);let i=tree.length-1;if(!match(parts.pop(),tree[i--]))return false;for(const p of parts.reverse()){while(i>=0&&!match(p,tree[i]))i--;if(i<0)return false;i--;}return true;};
 for(const ordering of[false,true])for(const tag of['button','view']){const tree=[{tag:'view',classes:['family','cafe-page']},{tag:'view',classes:['cafe-table',...(ordering?['cafe-order-table']:[])]},{tag:'view',classes:['cafe-guest','cafe-selected']},{tag,classes:['cafe-dish','cafe-pick']}];assert.equal(rules.filter(r=>matches(r.selector,tree)).sort((a,b)=>a.specificity-b.specificity||a.order-b.order).at(-1)?.color,'#a94324');}
});

test('轮流小店休息结束回说明立即恢复预算，首段1500ms不漏算',async()=>{
 const original=Date.now;let now=1800000000000;Date.now=()=>now;
 try{const{cafe:p,storage}=await preparedCafe();const s=storage.get('family-play:v1');s.limit=5;s.budget={used:300000,active:null,restUntil:now+600000};storage.set('family-play:v1',s);p.clock();assert.equal(p.data.view,'rest');now+=600001;p.onShow();assert.equal(p.data.view,'guide');const before=storage.get('family-play:v1').budget.used;now+=1500;p.clock();assert.equal(storage.get('family-play:v1').budget.used,before+1500);p.onUnload();}finally{Date.now=original;}
});

test('小把戏真实模板：空单不预告，纯品与混合随自己的点单变化，同单同样可玩',async()=>{
 const {cafe:p}=await preparedCafe();assert.equal(cafeNodes(p).filter(n=>n.dataset?.action==='perform').length,0);cafeDo(p,'begin');
 const guest=id=>p.data.guests.find(g=>g.id===id),cards=()=>cafeNodes(p).filter(n=>n.className?.split(' ').includes('cafe-trick-card'));
 assert.equal(guest('rabbit').play.trick,null);assert.ok(cards().every(n=>n.text.includes('编个造型')));
 cafeDo(p,'add',{food:'apple'});assert.equal(guest('rabbit').play.trick,'round');assert.equal(guest('bear').play.trick,null);assert.ok(cards()[0].text.includes('圆圆滚球'));
 cafeDo(p,'add',{food:'apple'});assert.equal(guest('rabbit').play.trick,'round');cafeDo(p,'add',{food:'strawberry'});assert.equal(guest('rabbit').play.trick,'round-roof');assert.deepEqual(Array.from(guest('rabbit').play.symbols),['round','roof']);assert.deepEqual(Array.from(guest('rabbit').play.beats,b=>b.shape),['round','round','roof']);assert.ok(cards()[0].text.includes('共3拍'));
 cafeDo(p,'select',{guest:'bear'});cafeDo(p,'add',{food:'strawberry'});assert.equal(guest('bear').play.trick,'roof');assert.ok(cards()[1].text.includes('尖尖小屋'));
 cafeDo(p,'remove',{guest:'rabbit',food:'strawberry'});cafeDo(p,'remove',{guest:'rabbit',food:'apple'});cafeDo(p,'remove',{guest:'rabbit',food:'apple'});assert.equal(guest('rabbit').play.trick,null);cafeDo(p,'select',{guest:'rabbit'});cafeDo(p,'add',{food:'strawberry'});assert.equal(guest('rabbit').play.trick,guest('bear').play.trick);assert.equal(cafeButton(p,'commit').disabled,false);assert.equal(cafeNodes(p).filter(n=>n.dataset?.action==='perform').length,0);p.onUnload();
});

test('小把戏真实按钮：摆对未送不能演，收到单客主动演且旧点击拒绝，可立即换人',async()=>{
 const {cafe:p,event,storage,timers}=await preparedCafe();cafeDo(p,'begin');cafeOrders(p);cafeDo(p,'commit');cafeDo(p,'start');cafeDo(p,'select',{guest:'rabbit'});cafeDo(p,'add',{food:'apple'});
 let before=JSON.stringify(p.data);p.cafeAction(event({action:'perform',guest:'rabbit',cafeToken:p.data.cafeToken}));assert.equal(JSON.stringify(p.data),before,'匹配不是收到');cafeDo(p,'serveGuest',{guest:'rabbit'});
 const button=cafeButton(p,'perform',{guest:'rabbit'});assert.equal(button.ariaLabel,'点兔子演1拍圆圆滚球');assert.ok(button.text.includes('点我演'));assert.equal(cafeNodes(p).filter(n=>n.dataset?.action==='perform').length,1);
 const work=JSON.stringify(p.data.cafe),other=JSON.stringify(p.data.cues.bear),old=event(button.dataset),token=p.data.cafeToken;const timerCount=timers.size;p.cafeAction(old);assert.ok(p.data.cafeToken>token);assert.equal(p.data.cues.rabbit[0].kind,'perform');assert.equal(JSON.stringify(p.data.cafe),work);assert.equal(JSON.stringify(p.data.cues.bear),other);assert.equal(timers.size,timerCount+1,'只有一个新增表演时钟');
 before=JSON.stringify(p.data);p.cafeAction(old);p.cafeAction(event({action:'perform',guest:'fox',cafeToken:p.data.cafeToken}));p.cafeAction(event({action:'perform',guest:'bear',cafeToken:p.data.cafeToken}));assert.equal(JSON.stringify(p.data),before);
 const run=p.data.cues.rabbit[0].run;cafeDo(p,'stop-perform',{guest:'rabbit'});assert.equal(p._performTimer,null);cafeDo(p,'perform',{guest:'rabbit'});assert.ok(p.data.cues.rabbit[0].run>run);assert.equal(JSON.stringify(p.data.cafe),work);const rabbitCue=JSON.stringify(p.data.cues.rabbit);
 cafeDo(p,'select',{guest:'bear'});cafeDo(p,'add',{food:'apple'});assert.equal(JSON.stringify(p.data.cues.rabbit),rabbitCue);cafeDo(p,'serveGuest',{guest:'bear'});assert.equal(p.data.cafe.phase,'served');assert.equal(cafeNodes(p).filter(n=>['perform','stop-perform'].includes(n.dataset?.action)).length,2);
 cafeDo(p,'perform',{guest:'bear'});const stale=event(cafeButton(p,'perform',{guest:'rabbit'}).dataset);cafeDo(p,'swap');assert.equal(p.data.cafe.orderer,'family');assert.equal(p.data.cafe.phase,'order');assert.ok(Object.values(p.data.cues).every(a=>a[0].kind===''));p.cafeAction(stale);assert.ok(Object.values(p.data.cues).every(a=>a[0].kind===''));assert.deepEqual(storage.get('family-play:v1').stickers,[]);p.onUnload();
});

test('小把戏临时回应只影响目标和新增一份，连续增减不丢点击，拿回只清本客',async()=>{
 const {cafe:p,event}=await preparedCafe();cafeDo(p,'begin');const token=p.data.cafeToken,add=event(cafeButton(p,'add',{food:'apple'}).dataset);p.cafeAction(add);p.cafeAction(add);assert.equal(p.data.cafeToken,token);assert.equal(p.data.cafe.orders.rabbit.apple,2);assert.equal(p.data.guests[0].freshKey,'apple1');
 const fresh=cafeNodes(p).filter(n=>n.name==='button'&&n.className?.split(' ').includes('cafe-fresh'));assert.equal(fresh.length,1);assert.equal(fresh[0].dataset.guest,'rabbit');const rabbitCue=JSON.stringify(p.data.cues.rabbit);
 cafeDo(p,'select',{guest:'bear'});cafeDo(p,'add',{food:'apple'});assert.equal(JSON.stringify(p.data.cues.rabbit),rabbitCue);cafeDo(p,'commit');cafeDo(p,'start');assert.ok(Object.values(p.data.cues).every(a=>a[0].kind===''));
 cafeDo(p,'select',{guest:'rabbit'});cafeDo(p,'serveGuest',{guest:'rabbit'});assert.equal(p.data.cues.rabbit[0].kind,'retry');const retryToken=p.data.cafeToken,again=event(cafeButton(p,'add',{food:'apple'}).dataset);p.cafeAction(again);p.cafeAction(again);assert.equal(p.data.cafeToken,retryToken);assert.equal(p.data.cafe.plates.rabbit.apple,2);assert.equal(p.data.guests[0].freshKey,'apple1');cafeDo(p,'serveGuest',{guest:'rabbit'});cafeDo(p,'perform',{guest:'rabbit'});
 cafeDo(p,'select',{guest:'bear'});const other=JSON.stringify(p.data.cues.bear),counts=JSON.stringify(p.data.cafe.plates);cafeDo(p,'takeBack',{guest:'rabbit'});assert.equal(JSON.stringify(p.data.cafe.plates),counts);assert.equal(p.data.cues.rabbit[0].kind,'');assert.equal(JSON.stringify(p.data.cues.bear),other);assert.equal(cafeNodes(p).filter(n=>n.dataset?.action==='perform').length,0);
 cafeDo(p,'remove',{guest:'rabbit',food:'apple'});assert.equal(p.data.cues.rabbit[0].kind,'remove');assert.equal(p.data.guests[0].freshKey,'');const run=p.data.cues.rabbit[0].run;p.cafeAction(event({action:'add',guest:'bear',food:'bad',cafeToken:p.data.cafeToken}));assert.equal(p.data.cues.rabbit[0].run,run);p.onUnload();
});

test('小把戏后台与示范只恢复静态造型，动态key从不包含交互节点',async()=>{
 const {cafe:p,event,timers}=await preparedCafe();cafeDo(p,'begin');cafeOrders(p);cafeDo(p,'commit');cafeDo(p,'start');cafeCook(p);cafeDo(p,'perform',{guest:'rabbit'});
 const work=JSON.stringify(p.data.cafe),old=event(cafeButton(p,'stop-perform',{guest:'rabbit'}).dataset);const flat=n=>[n,...n.children.flatMap(flat)];const keyed=cafeNodes(p).filter(n=>n.attrs?.['wx:key']==='run');assert.equal(keyed.length,2);for(const n of keyed)assert.ok(flat(n).every(child=>child.name!=='button'&&!child.handler),'仅角色非交互子节点可重建');
 p.onHide();assert.equal(timers.size,0);assert.ok(Object.values(p.data.cues).every(a=>a[0].kind===''));p.onShow();assert.equal(JSON.stringify(p.data.cafe),work);assert.ok(p.data.guests.every(g=>g.play.canPerform&&g.play.trick==='round'));p.cafeAction(old);assert.ok(Object.values(p.data.cues).every(a=>a[0].kind===''));
 cafeDo(p,'perform',{guest:'bear'});cafeDo(p,'demo');assert.ok(Object.values(p.data.cues).every(a=>a[0].kind===''));for(let f=1;f<=8;f++)cafeDo(p,'next-demo');assert.equal(p.data.demoBoard.guests[0].received,true);assert.equal(p.data.demoBoard.guests[0].play.title,'变个造型');assert.equal(p.data.demoBoard.guests[0].performIndex,0);assert.ok(cafeNodes(p).some(n=>n.className?.split(' ').includes('cafe-demo-trick')&&n.text.includes('现在')));assert.equal(JSON.stringify(p.data.cafe),work);cafeDo(p,'close-demo');assert.ok(Object.values(p.data.cues).every(a=>a[0].kind===''));assert.equal(JSON.stringify(p.data.cafe),work);p.onUnload();
});

test('小把戏观察继续计预算，到期清演出与作品，清除后旧按钮不能复活',async()=>{
 const original=Date.now;let now=1800000000000;Date.now=()=>now;
 try{const {cafe:p,storage,event,page}=await preparedCafe();cafeDo(p,'begin');cafeOrders(p);cafeDo(p,'commit');cafeDo(p,'start');cafeCook(p);cafeDo(p,'perform',{guest:'rabbit'});const before=storage.get('family-play:v1').budget.used;now+=1500;p.clock();assert.equal(storage.get('family-play:v1').budget.used,before+1500);
 const old=event(cafeButton(p,'stop-perform',{guest:'rabbit'}).dataset),s=storage.get('family-play:v1');s.limit=5;s.budget.used=299500;storage.set('family-play:v1',s);now+=600;p.cafeAction(old);assert.equal(p.data.view,'rest');assert.equal(p.data.cafe.orders.rabbit.apple,0);assert.ok(Object.values(p.data.cues).every(a=>a[0].kind===''));now+=600001;p.onShow();assert.equal(p.data.view,'guide');p.cafeAction(old);assert.equal(p.data.view,'guide');
 cafeDo(p,'begin');cafeOrders(p);cafeDo(p,'commit');cafeDo(p,'start');cafeCook(p);const stale=event(cafeButton(p,'perform',{guest:'bear'}).dataset);p.onHide();const mine=await page('mine');mine.onShow();mine.clear();p.onShow();p.cafeAction(stale);assert.equal(p._visible,false);assert.equal(p.data.cafe.orders.rabbit.apple,0);assert.ok(Object.values(p.data.cues).every(a=>a[0].kind===''));p.onUnload();
 }finally{Date.now=original;}
});

test('小把戏CSS使用有限局部动画，混合先圆后尖且减少动态保留静态结果',()=>{
 const css=readFileSync(join(root,'miniprogram/src/pages/family-cafe/family-cafe.wxss'),'utf8'),animations=[...css.matchAll(/animation:\s*([^;]+);/g)].map(m=>m[1]);assert.ok(animations.length>10);
 for(const animation of animations){if(animation==='none !important')continue;assert.ok(!animation.includes('infinite'));const m=animation.match(/\s([.\d]+)s\s/);assert.ok(m,animation);assert.ok(+m[1]<=1.2);assert.match(animation,/\s1$/);}
 assert.ok(css.includes('@keyframes cafe-first-round { 0%,45% { opacity: 1; } 50%,100% { opacity: 0; } }'));assert.ok(css.includes('@keyframes cafe-then-roof { 0%,45% { opacity: 0; } 50%,100% { opacity: 1; } }'));
 const reduced=css.slice(css.lastIndexOf('@media'));for(const name of ['cafe-face','cafe-ear','cafe-hand','cafe-prop','cafe-fresh'])assert.ok(reduced.includes('.'+name));assert.ok(reduced.includes('animation: none !important'));assert.ok(css.includes('.cafe-trick-round-roof .cafe-prop-roof { opacity: 1; }'));
 const page=readFileSync(join(root,'miniprogram/src/pages/family-cafe/family-cafe.ts'),'utf8');assert.equal([...page.matchAll(/setInterval\(/g)].length,3,'预算、独立示范和唯一表演时钟');assert.ok(!/setTimeout\(|animationend|requestAnimationFrame/.test(page));
});

function cafeRecipe(p,rabbit,bear=['apple']) {
 cafeDo(p,'begin');for(const [guest,recipe]of [['rabbit',rabbit],['bear',bear]]){cafeDo(p,'select',{guest});for(const food of recipe)cafeDo(p,'add',{food});}cafeDo(p,'commit');cafeDo(p,'start');
}
const cafeRhythmRecipes=[['apple'],['apple','apple'],['apple','apple','apple'],['strawberry'],['strawberry','strawberry'],['strawberry','strawberry','strawberry'],['apple','strawberry'],['apple','apple','strawberry'],['apple','strawberry','strawberry']];

test('小店每份一拍：九种订单完整预告与实际拍声一一对应，正常末拍900ms后结束',async()=>{
 const original=Date.now;let now=1000;Date.now=()=>now;
 try{for(const recipe of cafeRhythmRecipes){
  const {cafe:p,timers,audios,event}=await preparedCafe();cafeRecipe(p,recipe);cafeCook(p);assert.equal(audios.length,0);cafeDo(p,'sound');assert.equal(audios.length,0);
  const work=JSON.stringify(p.data.cafe),shapes=recipe.map(f=>f==='apple'?'round':'roof');assert.deepEqual(Array.from(p.data.guests[0].play.beats,b=>b.shape),shapes);
  const start=now;cafeDo(p,'perform',{guest:'rabbit'});const tick=timers.get(p._performTimer),token=p.data.cafeToken,oldStop=event(cafeButton(p,'stop-perform',{guest:'rabbit'}).dataset);let cue=-1;
  for(let index=0;index<recipe.length;index++){
   assert.equal(p.data.performance.index,index);assert.equal(p.data.guests[0].displayTrick,shapes[index]);assert.equal(p.data.guests[0].performIndex,index);assert.ok(p.data.cues.rabbit[0].run>cue);cue=p.data.cues.rabbit[0].run;
   const current=cafeNodes(p).filter(n=>n.className?.split(' ').includes('cafe-beat-current'));assert.equal(current.length,1);assert.match(current[0].ariaLabel,new RegExp('第'+(index+1)+'拍'));assert.ok(current[0].text.includes('现在'));
   assert.equal(audios.length,index+1);assert.equal(audios.at(-1).src,'/assets/family-audio/'+(shapes[index]==='round'?'wave':'clap')+'.wav');assert.equal(audios.at(-1).loop,false);assert.equal(audios.filter(a=>!a.destroyed).length,1);assert.equal(JSON.stringify(p.data.cafe),work);
   now=start+(index+1)*900;tick();
  }
  assert.equal(p.data.performance,null);assert.equal(p._performTimer,null);assert.equal(p.data.cafeToken,token,'自然结束不吞其他操作');assert.ok(audios.every(a=>a.destroyed));assert.equal(cafeNodes(p).filter(n=>n.className?.split(' ').includes('cafe-beat-current')).length,0);p.cafeAction(oldStop);assert.equal(p.data.performance,null);p.onUnload();
 }}finally{Date.now=original;}
});

test('小店单表演run保留另一客连续编辑和送餐，当前拿回停止，自然结束仍接受原增减事件',async()=>{
 const original=Date.now;let now=10000;Date.now=()=>now;
 try{for(const mode of ['edit','serve','takeBack']){
  const {cafe:p,timers,event}=await preparedCafe();cafeRecipe(p,['apple','apple','strawberry'],['apple','apple']);cafeDo(p,'select',{guest:'rabbit'});for(const food of ['apple','apple','strawberry'])cafeDo(p,'add',{food});cafeDo(p,'serveGuest',{guest:'rabbit'});cafeDo(p,'perform',{guest:'rabbit'});const run=p.data.performance.run,tick=timers.get(p._performTimer),start=now,order=JSON.stringify(p.data.cafe.orders);
  if(mode==='takeBack'){const plates=JSON.stringify(p.data.cafe.plates);cafeDo(p,'takeBack',{guest:'rabbit'});assert.equal(p.data.performance,null);assert.equal(JSON.stringify(p.data.cafe.plates),plates);assert.equal(p.data.cafe.receipts.rabbit,'editing');tick();assert.equal(p.data.performance,null);}
  else{
   cafeDo(p,'select',{guest:'bear'});const held=event(cafeButton(p,'add',{food:'apple'}).dataset),token=p.data.cafeToken;p.cafeAction(held);const bearCue=JSON.stringify(p.data.cues.bear);now=start+900;tick();assert.equal(JSON.stringify(p.data.cues.bear),bearCue,'拍点不重演另一客');p.cafeAction(held);assert.equal(p.data.cafe.plates.bear.apple,2);assert.equal(p.data.cafeToken,token);assert.equal(p.data.performance.run,run);
   if(mode==='serve'){cafeDo(p,'help');cafeDo(p,'serveGuest',{guest:'bear'});assert.equal(p.data.cafe.phase,'served');assert.equal(p.data.performance.run,run);assert.equal(timers.size,2);const oldOther=event(cafeButton(p,'perform',{guest:'bear'}).dataset);now=start+1800;tick();now=start+2700;tick();p.cafeAction(oldOther);assert.equal(p.data.performance,null,'自然结束后旧表演epoch失效');}
   else{now=start+1800;tick();now=start+2700;tick();p.cafeAction(held);assert.equal(p.data.cafe.plates.bear.apple,3,'自然结束不换食物token');assert.equal(p.data.cafeToken,token);}
  }
  assert.equal(JSON.stringify(p.data.cafe.orders),order);p.onUnload();
 }}finally{Date.now=original;}
});

test('小店停演重演切客与旧监听隔离，后台和示范不自动续播，只有一个表演时钟',async()=>{
 const original=Date.now;let now=20000;Date.now=()=>now;
 try{
  const {cafe:p,timers,audios,interruptions,event}=await preparedCafe();cafeRecipe(p,['apple','apple','strawberry'],['strawberry','strawberry']);cafeCook(p);cafeDo(p,'sound');const work=JSON.stringify(p.data.cafe);cafeDo(p,'perform',{guest:'rabbit'});const oldTick=timers.get(p._performTimer),oldStop=event(cafeButton(p,'stop-perform',{guest:'rabbit'}).dataset),oldListener=[...interruptions][0];now+=900;oldTick();p.cafeAction(oldStop);assert.equal(p.data.performance,null);assert.ok(audios.every(a=>a.destroyed));
  cafeDo(p,'perform',{guest:'rabbit'});const run=p.data.performance.run;p.cafeAction(oldStop);oldTick();oldListener();assert.equal(p.data.performance.run,run);assert.equal(timers.size,2);
  cafeDo(p,'perform',{guest:'bear'});assert.equal(p.data.performance.guest,'bear');assert.equal(p.data.cues.rabbit[0].kind,'');assert.equal(timers.size,2);oldListener();assert.equal(p.data.performance.guest,'bear');[...interruptions][0]();assert.equal(p.data.performance,null);assert.equal(interruptions.size,0);assert.ok(audios.every(a=>a.destroyed));
  cafeDo(p,'perform',{guest:'rabbit'});const count=audios.length;cafeDo(p,'demo');cafeDo(p,'play-demo');assert.equal(p.data.performance,null);assert.equal(p._performTimer,null);const demoTick=timers.get(p._demoTimer);demoTick();assert.equal(audios.length,count);cafeDo(p,'close-demo');assert.equal(p.data.performance,null);
  cafeDo(p,'perform',{guest:'bear'});const held=timers.get(p._performTimer),audioCount=audios.length;p.onHide();p.onShow();held();assert.equal(p.data.performance,null);assert.equal(p._performTimer,null);assert.equal(audios.length,audioCount);assert.equal(JSON.stringify(p.data.cafe),work);p.onUnload();held();assert.equal(timers.size,0);assert.equal(interruptions.size,0);
 }finally{Date.now=original;}
});

test('小店迟到只显示当前下一拍且不补发，提前重复不推进，观察到时间倒退立即停',async()=>{
 const original=Date.now;let now=30000;Date.now=()=>now;
 try{for(const scenario of [
  {n:2,t:[1000,1800],i:[1,null]}, {n:2,t:[1000,1900],i:[1,null]}, {n:2,t:[1900],i:[null]}, {n:3,t:[1900],i:[null]},
  {n:3,t:[100,899,900,900,1800,2700],i:[0,0,1,1,2,null]}, {n:3,t:[900,850],i:[1,null]},
 ]){
  const {cafe:p,timers,audios}=await preparedCafe();cafeRecipe(p,Array(scenario.n).fill('apple'));cafeCook(p);cafeDo(p,'sound');cafeDo(p,'perform',{guest:'rabbit'});const tick=timers.get(p._performTimer),start=now;let effects=1,prev=0;
  scenario.t.forEach((elapsed,k)=>{now=start+elapsed;tick();assert.equal(p.data.performance?.index??null,scenario.i[k]);if(scenario.i[k]!==null&&scenario.i[k]>prev){effects++;prev=scenario.i[k];}assert.equal(audios.length,effects);});assert.equal(p.data.performance,null);tick();assert.equal(audios.length,effects);p.onUnload();
 }}finally{Date.now=original;}
});

test('小店清除或撤销准备后所有旧预算入口只清理，不重建存储或由旧timer导航',async()=>{
 for(const mode of ['picture','mystery'])for(const invalidation of ['clear','revoke'])for(const boundary of ['budget','perform','demo','hide','unload','interaction']){
  const h=await preparedCafe(),{cafe:p,timers,storage,page,navigation,audios,event}=h;if(mode==='mystery')cafeDo(p,'mode',{mode});cafeRecipe(p,['apple','apple','strawberry']);if(mode==='picture')cafeCook(p);else cafeDo(p,'reveal',{guest:'bear'});cafeDo(p,'sound');cafeDo(p,'perform',{guest:'rabbit'});const budgetTick=timers.get(p._timer),performTick=timers.get(p._performTimer),stop=event(cafeButton(p,'stop-perform',{guest:'rabbit'}).dataset);if(boundary==='demo'){cafeDo(p,'demo');cafeDo(p,'play-demo');}const demoTick=timers.get(p._demoTimer);
  if(invalidation==='clear'){const mine=await page('mine');mine.onShow();mine.clear();}else storage.set('family-play:v1',{...storage.get('family-play:v1'),playReady:false});const expected=JSON.stringify(storage.get('family-play:v1')),nav=navigation.length;
  if(boundary==='budget')budgetTick();else if(boundary==='perform')performTick();else if(boundary==='demo')demoTick();else if(boundary==='hide')p.onHide();else if(boundary==='interaction')p.cafeAction(stop);else p.onUnload();
  assert.equal(JSON.stringify(storage.get('family-play:v1')),expected);assert.equal(p._visible,false);assert.equal(p.data.view,'guide');assert.equal(p.data.cafe.orders.rabbit.apple,0);assert.equal(p.data.performance,null);assert.equal(timers.size,0);assert.ok(audios.every(a=>a.destroyed));assert.equal(navigation.length,nav);
  budgetTick();performTick();demoTick?.();p.cafeAction(stop);p.onHide();p.onUnload();assert.equal(JSON.stringify(storage.get('family-play:v1')),expected,'重复旧回调仍不写回');assert.equal(navigation.length,nav);
 }
});

test('小店下一拍前预算到期先休息清表演，旧回调不再发图或声音',async()=>{
 const original=Date.now;let now=40000;Date.now=()=>now;
 try{const {cafe:p,timers,storage,audios}=await preparedCafe();cafeRecipe(p,['apple','apple','strawberry']);cafeCook(p);cafeDo(p,'sound');cafeDo(p,'perform',{guest:'rabbit'});const tick=timers.get(p._performTimer),count=audios.length,s=storage.get('family-play:v1');s.limit=5;s.budget.used=299500;storage.set('family-play:v1',s);now+=600;tick();assert.equal(p.data.view,'rest');assert.equal(p.data.performance,null);assert.equal(p.data.cafe.orders.rabbit.apple,0);assert.equal(audios.length,count);assert.ok(audios.every(a=>a.destroyed));tick();assert.equal(audios.length,count);p.onUnload();}finally{Date.now=original;}
});

test('小店共享声音偏好开关不自动发声，静音后本run不恢复，写失败仅本次生效',async()=>{
 const original=Date.now;let now=50000;Date.now=()=>now;
 try{const {cafe:p,timers,audios,storage,faults}=await preparedCafe();assert.equal(p.data.soundEnabled,false);cafeRecipe(p,['apple','apple','strawberry']);cafeCook(p);faults.save=true;cafeDo(p,'sound');assert.equal(p.data.soundEnabled,true);assert.equal(storage.get('family-play:v1').soundEnabled,false);assert.match(p.data.soundMessage,/本次声音设置已生效/);assert.equal(audios.length,0);faults.save=false;cafeDo(p,'perform',{guest:'rabbit'});assert.equal(audios.length,1);const tick=timers.get(p._performTimer);cafeDo(p,'sound');assert.ok(audios.every(a=>a.destroyed));cafeDo(p,'sound');now+=900;tick();assert.equal(audios.length,1,'本run不能半途重开声音');cafeDo(p,'stop-perform',{guest:'rabbit'});cafeDo(p,'perform',{guest:'rabbit'});assert.equal(audios.length,2);p.onHide();p.onShow();assert.equal(p.data.soundEnabled,true);assert.equal(p.data.performance,null);p.onUnload();}finally{Date.now=original;}
});

test('小店音频与选项失败本run静音到结束，下次主动重试且旧错误不干扰新run',async()=>{
 const original=Date.now;let now=60000;Date.now=()=>now;
 try{for(const failure of ['audio','audioOption','context-error']){
  const {cafe:p,timers,audios,audioOptions,faults}=await preparedCafe();cafeRecipe(p,['apple','apple','strawberry']);cafeCook(p);cafeDo(p,'sound');if(failure!=='context-error')faults[failure]=true;cafeDo(p,'perform',{guest:'rabbit'});const tick=timers.get(p._performTimer),oldError=audios.at(-1)?.error,oldFail=audioOptions.at(-1)?.fail;if(failure==='context-error')oldError();assert.match(p.data.soundMessage,/声音暂不可用/);assert.ok(p.data.performance);const count=audios.length;now+=900;tick();assert.equal(audios.length,count);assert.equal(p.data.performance.index,1);
  faults.audio=faults.audioOption=false;cafeDo(p,'stop-perform',{guest:'rabbit'});cafeDo(p,'perform',{guest:'rabbit'});const run=p.data.performance.run,live=audios.at(-1);assert.ok(!live.destroyed);oldError?.();oldFail?.();assert.equal(p.data.performance.run,run);assert.equal(live.destroyed,false);p.onUnload();assert.ok(audios.every(a=>a.destroyed));
 }}finally{Date.now=original;}
});

const cafeHas=(node,name)=>node.className?.split(' ').includes(name);
const cafeFlatten=nodes=>nodes.flatMap(n=>[n,...cafeFlatten(n.children)]);
function cafeGuestView(p,guest){const card=cafeNodes(p).filter(n=>cafeHas(n,'cafe-guest'))[guest==='rabbit'?0:1];return cafeFlatten(card.children);}
function assertCafeSecret(p,guest,current=null){
 const g=p.data.guests.find(g=>g.id===guest),nodes=cafeGuestView(p,guest);assert.equal(g.answerVisible,false);assert.equal(g.order.length,0);assert.equal(g.play.beats.length,0);assert.equal(g.play.title,'');assert.equal(g.missing.length,0);assert.equal(g.extra.length,0);
 assert.equal(nodes.filter(n=>cafeHas(n,'cafe-order')||cafeHas(n,'cafe-beat')).length,0);const text=nodes.map(n=>n.text+' '+n.ariaLabel).join(' ');assert.doesNotMatch(text,/共\d拍|第\d\/\d拍|圆圆滚球|尖尖小屋|变个造型|摆好了，等你送出/);
 assert.equal(g.currentShape,current);assert.equal(g.displayTrick,current??'none');assert.equal(nodes.filter(n=>n.className?.includes('cafe-trick-round')||n.className?.includes('cafe-trick-roof')).length,current?1:0);if(current)assert.doesNotMatch(g.currentLabel,/\//);else assert.equal(g.currentLabel,'');
}

test('秘密订单九配方双角色在交接和待猜界面完全同形，不由文本ARIA或静态造型透露答案',async()=>{
 for(const role of ['child','family']){let handoff,cook;for(const recipe of cafeRhythmRecipes){
  const {cafe:p,event}=await preparedCafe();assert.equal(p.data.mode,'picture');cafeDo(p,'mode',{mode:'mystery'});if(role==='family')cafeDo(p,'role',{role});const oldMode=event(cafeButton(p,'mode',{mode:'picture'}).dataset);cafeDo(p,'begin');for(const [guest,foods]of [['rabbit',recipe],['bear',[...recipe].reverse()]]){cafeDo(p,'select',{guest});for(const food of foods)cafeDo(p,'add',{food});}cafeDo(p,'commit');for(const guest of ['rabbit','bear'])assertCafeSecret(p,guest);
  const fingerprint=()=>JSON.stringify(cafeNodes(p).map(n=>({tag:n.name,text:n.text,aria:n.ariaLabel,className:n.className})));const h=fingerprint();if(handoff)assert.equal(h,handoff);else handoff=h;cafeDo(p,'start');for(const guest of ['rabbit','bear']){assertCafeSecret(p,guest);assert.equal(cafeButton(p,'perform',{guest}).ariaLabel,'点'+(guest==='rabbit'?'兔子':'小熊')+'演给我看');}const c=fingerprint();if(cook)assert.equal(c,cook);else cook=c;
  p.cafeAction(oldMode);assert.equal(p.data.mode,'mystery');p.cafeAction(event({action:'help',cafeToken:p.data.cafeToken}));assert.equal(p.data.cafe.help,false);p.onUnload();
 }}
});

test('秘密订单九配方request只显示当前一拍并复用有限轻音，末拍后中性且不改原单',async()=>{
 const original=Date.now;let now=1000;Date.now=()=>now;
 try{for(const recipe of cafeRhythmRecipes){const {cafe:p,timers,audios,event}=await preparedCafe();cafeDo(p,'mode',{mode:'mystery'});cafeRecipe(p,recipe);cafeDo(p,'sound');const work=JSON.stringify(p.data.cafe);cafeDo(p,'perform',{guest:'rabbit'});assert.equal(p.data.performance.purpose,'request');const tick=timers.get(p._performTimer),start=now,token=p.data.cafeToken,oldStop=event(cafeButton(p,'stop-perform',{guest:'rabbit'}).dataset);
  for(let i=0;i<recipe.length;i++){const shape=recipe[i]==='apple'?'round':'roof';assertCafeSecret(p,'rabbit',shape);assertCafeSecret(p,'bear');assert.equal(p.data.guests[0].currentLabel,'第'+(i+1)+'拍，'+(shape==='round'?'圆圆':'尖尖'));assert.equal(audios.length,i+1);assert.equal(audios.at(-1).src,'/assets/family-audio/'+(shape==='round'?'wave':'clap')+'.wav');assert.equal(audios.at(-1).loop,false);assert.equal(JSON.stringify(p.data.cafe),work);now=start+(i+1)*900;tick();}
  assert.equal(p.data.performance,null);assert.equal(p.data.cafeToken,token);assert.equal(p._performTimer,null);assertCafeSecret(p,'rabbit');p.cafeAction(oldStop);assert.equal(p.data.performance,null);assert.ok(audios.every(a=>a.destroyed));assert.equal(timers.size,1);p.onUnload();
 }}finally{Date.now=original;}
});

test('秘密订单同客有效编辑停request但保留连续食物token，无变化与非法送出不打断',async()=>{
 const {cafe:p,timers,event}=await preparedCafe();cafeDo(p,'mode',{mode:'mystery'});cafeRecipe(p,['apple','strawberry'],['strawberry']);cafeDo(p,'select',{guest:'rabbit'});cafeDo(p,'perform',{guest:'rabbit'});const run=p.data.performance.run;cafeDo(p,'select',{guest:'rabbit'});assert.equal(p.data.performance.run,run);const add=event(cafeButton(p,'add',{food:'apple'}).dataset),token=p.data.cafeToken,oldTick=timers.get(p._performTimer);p.cafeAction(add);assert.equal(p.data.performance,null);assert.equal(p.data.cafeToken,token);p.cafeAction(add);assert.equal(p.data.cafe.plates.rabbit.apple,2);assert.equal(p.data.cafeToken,token);oldTick();assert.equal(p.data.performance,null);
 cafeDo(p,'perform',{guest:'rabbit'});cafeDo(p,'remove',{guest:'rabbit',food:'apple'});assert.equal(p.data.performance,null);cafeDo(p,'select',{guest:'bear'});cafeDo(p,'perform',{guest:'rabbit'});const active=p.data.performance.run;p.cafeAction(event({action:'serveGuest',guest:'rabbit',cafeToken:p.data.cafeToken}));assert.equal(p.data.performance.run,active,'未选目标的伪造送出不能打断');cafeDo(p,'select',{guest:'rabbit'});assert.equal(p.data.performance,null,'有效选择同客盘会离开观察');p.onUnload();
});

test('秘密订单重复同retry送出也停request，正确只揭本客，拿回不重新藏，request/result切换只有一个run',async()=>{
 const {cafe:p,timers,event}=await preparedCafe();cafeDo(p,'mode',{mode:'mystery'});cafeRecipe(p,['apple','strawberry'],['strawberry']);cafeDo(p,'select',{guest:'rabbit'});cafeDo(p,'add',{food:'apple'});cafeDo(p,'serveGuest',{guest:'rabbit'});assert.equal(p.data.cafe.receipts.rabbit,'retry');assertCafeSecret(p,'rabbit');assert.match(p.data.notice,/再看表演或揭开/);cafeDo(p,'perform',{guest:'rabbit'});const tick=timers.get(p._performTimer),work=JSON.stringify(p.data.cafe),serveToken=p.data.cafeToken,queuedReveal=event(cafeButton(p,'reveal',{guest:'rabbit'}).dataset),queuedAdd=event(cafeButton(p,'add',{food:'apple'}).dataset);cafeDo(p,'serveGuest',{guest:'rabbit'});assert.notEqual(p.data.cafeToken,serveToken,'重复错送也是新交互边界');p.cafeAction(queuedReveal);p.cafeAction(queuedAdd);assert.equal(p.data.revealed.rabbit,false);assert.equal(JSON.stringify(p.data.cafe),work);assert.equal(JSON.stringify(p.data.cafe),work);assert.equal(p.data.performance,null);assert.equal(timers.size,1);tick();assertCafeSecret(p,'rabbit');const noRunToken=p.data.cafeToken,queuedIdleAdd=event(cafeButton(p,'add',{food:'apple'}).dataset);cafeDo(p,'serveGuest',{guest:'rabbit'});assert.notEqual(p.data.cafeToken,noRunToken,'没有播放器时合法重复错送也失效旧按钮');p.cafeAction(queuedIdleAdd);assert.equal(JSON.stringify(p.data.cafe),work);
 cafeDo(p,'perform',{guest:'rabbit'});const oldStop=event(cafeButton(p,'stop-perform',{guest:'rabbit'}).dataset);cafeDo(p,'add',{food:'strawberry'});assert.equal(p.data.performance,null);cafeDo(p,'serveGuest',{guest:'rabbit'});assert.equal(p.data.revealed.rabbit,true);assert.equal(p.data.revealed.bear,false);assert.equal(p.data.performance,null);assert.equal(p.data.guests[0].order.length,2);assertCafeSecret(p,'bear');cafeDo(p,'perform',{guest:'rabbit'});assert.equal(p.data.performance.purpose,'result');p.cafeAction(oldStop);assert.equal(p.data.performance.purpose,'result');cafeDo(p,'perform',{guest:'bear'});assert.equal(p.data.performance.purpose,'request');assert.equal(p.data.performance.guest,'bear');assert.equal(timers.size,2);
 cafeDo(p,'takeBack',{guest:'rabbit'});assert.equal(p.data.performance.guest,'bear','拿回另一客不打断');assert.equal(p.data.revealed.rabbit,true);assert.equal(p.data.guests[0].answerVisible,true);cafeDo(p,'perform',{guest:'rabbit'});assert.equal(p.data.performance.purpose,'request');cafeDo(p,'serveGuest',{guest:'rabbit'});assert.equal(p.data.performance,null);p.onUnload();
 const {cafe:q,event:eventQ}=await preparedCafe();cafeDo(q,'mode',{mode:'mystery'});cafeRecipe(q,['apple','strawberry'],['strawberry']);cafeDo(q,'select',{guest:'bear'});cafeDo(q,'add',{food:'strawberry'});cafeDo(q,'serveGuest',{guest:'bear'});cafeDo(q,'perform',{guest:'bear'});const otherRun=q.data.performance.run;
 cafeDo(q,'select',{guest:'rabbit'});cafeDo(q,'add',{food:'apple'});cafeDo(q,'serveGuest',{guest:'rabbit'});const otherToken=q.data.cafeToken,heldReveal=eventQ(cafeButton(q,'reveal',{guest:'rabbit'}).dataset),heldAdd=eventQ(cafeButton(q,'add',{food:'strawberry'}).dataset);cafeDo(q,'serveGuest',{guest:'rabbit'});assert.notEqual(q.data.cafeToken,otherToken);assert.equal(q.data.performance.run,otherRun,'重复错送另一客不打断当前result');q.cafeAction(heldReveal);q.cafeAction(heldAdd);assert.equal(q.data.revealed.rabbit,false);assert.equal(q.data.cafe.plates.rabbit.strawberry,0);cafeDo(q,'add',{food:'strawberry'});assert.equal(q.data.cafe.plates.rabbit.strawberry,1,'新按钮仍可编辑');assert.equal(q.data.performance.run,otherRun);q.onUnload();
});

test('秘密订单自愿逐客揭单不可收回，揭另一客保留表演，换人重编清提示且拒绝旧按钮',async()=>{
 const {cafe:p,event}=await preparedCafe();cafeDo(p,'mode',{mode:'mystery'});cafeRecipe(p,['apple','strawberry'],['strawberry']);cafeDo(p,'perform',{guest:'rabbit'});const run=p.data.performance.run,oldReveal=event(cafeButton(p,'reveal',{guest:'rabbit'}).dataset);cafeDo(p,'reveal',{guest:'bear'});assert.equal(p.data.performance.run,run);assert.equal(p.data.revealed.bear,true);assertCafeSecret(p,'rabbit','round');cafeDo(p,'reveal',{guest:'rabbit'});assert.equal(p.data.performance,null);assert.equal(p.data.revealed.rabbit,true);assert.ok(!cafeNodes(p).some(n=>n.name==='button'&&n.dataset.action==='reveal'));p.cafeAction(oldReveal);assert.equal(p.data.revealed.rabbit,true);cafeCook(p);cafeDo(p,'swap');assert.equal(p.data.mode,'mystery');assert.deepEqual(JSON.parse(JSON.stringify(p.data.revealed)),{rabbit:false,bear:false});cafeDo(p,'commit');cafeDo(p,'start');p.cafeAction(oldReveal);assertCafeSecret(p,'rabbit');assertCafeSecret(p,'bear');p.onUnload();
});

test('秘密订单hide与有效导航失败保留模式揭单但不续播，休息与unload清局恢复默认',async()=>{
 const original=Date.now;let now=10000;Date.now=()=>now;
 try{for(const boundary of ['hide','exit-fail','rest','unload']){const {cafe:p,timers,storage,wx}=await preparedCafe();cafeDo(p,'mode',{mode:'mystery'});cafeRecipe(p,['apple','strawberry']);cafeDo(p,'reveal',{guest:'bear'});cafeDo(p,'perform',{guest:'rabbit'});const tick=timers.get(p._performTimer),work=JSON.stringify(p.data.cafe);
  if(boundary==='hide'){p.onHide();p.onShow();}else if(boundary==='exit-fail'){wx.navigateBack=options=>options.fail();wx.reLaunch=options=>options.fail();cafeDo(p,'exit');}else if(boundary==='rest'){const state=storage.get('family-play:v1');state.limit=5;state.budget.used=299500;storage.set('family-play:v1',state);now+=600;tick();}else p.onUnload();
  tick();assert.equal(p.data.performance,null);if(boundary==='hide'||boundary==='exit-fail'){assert.equal(p.data.mode,'mystery');assert.equal(p.data.revealed.bear,true);assert.equal(JSON.stringify(p.data.cafe),work);assert.equal(timers.size,1);}else{assert.equal(p.data.mode,'picture');assert.equal(p.data.revealed.bear,false);assert.equal(p.data.cafe.orders.rabbit.apple,0);}p.onUnload();assert.equal(timers.size,0);
 }}finally{Date.now=original;}
});

test('秘密订单request沿用墙钟漏拍停止与音频失败旧回调隔离，不补拍或自动续声',async()=>{
 const original=Date.now;let now=20000;Date.now=()=>now;
 try{for(const scenario of ['early-late','missed','audio','audioOption','context-error','interrupt']){const {cafe:p,timers,audios,audioOptions,interruptions,faults}=await preparedCafe();cafeDo(p,'mode',{mode:'mystery'});cafeRecipe(p,['apple','apple','strawberry']);cafeDo(p,'sound');if(scenario==='audio'||scenario==='audioOption')faults[scenario]=true;cafeDo(p,'perform',{guest:'rabbit'});const start=now,tick=timers.get(p._performTimer),error=audios.at(-1)?.error,optionFail=audioOptions.at(-1)?.fail,listener=[...interruptions][0];
  if(scenario==='early-late'){now=start+100;tick();assert.equal(p.data.performance.index,0);now=start+1000;tick();assert.equal(p.data.performance.index,1);now=start+850;tick();assert.equal(p.data.performance,null);}else if(scenario==='missed'){now=start+1900;tick();assert.equal(p.data.performance,null);assert.equal(audios.length,1);}else if(scenario==='interrupt'){listener();assert.equal(p.data.performance,null);}else{if(scenario==='context-error')error();const n=audios.length;now=start+900;tick();assert.equal(p.data.performance.index,1);assert.equal(audios.length,n);assert.match(p.data.soundMessage,/声音暂不可用/);}
  if(p.data.performance)cafeDo(p,'stop-perform',{guest:'rabbit'});faults.audio=false;faults.audioOption=false;cafeDo(p,'perform',{guest:'rabbit'});const run=p.data.performance.run;error?.();optionFail?.();listener?.();assert.equal(p.data.performance.run,run);assert.equal(timers.size,2);p.onUnload();
 }}finally{Date.now=original;}
});

test('秘密订单20帧示范按当前模式遮罩表演和逐客揭晓，全阶段隔离玩家且静音',async()=>{
 const original=Date.now;let now=30000;Date.now=()=>now;
 try{for(const phase of ['guide','order','handoff','cook','served']){const {cafe:p,timers,audios,interruptions,event}=await preparedCafe();cafeDo(p,'mode',{mode:'mystery'});cafeDo(p,'sound');if(phase!=='guide'){cafeDo(p,'role',{role:'family'});cafeDo(p,'begin');cafeOrders(p);if(phase!=='order'){cafeDo(p,'commit');if(phase!=='handoff'){cafeDo(p,'start');if(phase==='served')cafeCook(p);else{cafeDo(p,'reveal',{guest:'bear'});cafeDo(p,'perform',{guest:'rabbit'});}}}}
  const snapshot=JSON.stringify({cafe:p.data.cafe,mode:p.data.mode,revealed:p.data.revealed}),count=audios.length;cafeDo(p,'demo');assert.equal(p.data.demoPlaying,false);assert.equal(p._demoTimer,null);cafeDo(p,'play-demo');const tick=timers.get(p._demoTimer),oldReplay=event(cafeButton(p,'replay-demo').dataset);assert.equal(p.data.performance,null);assert.equal(p._performTimer,null);assert.equal(p.data.demoTotal,20);assert.equal(interruptions.size,0);assert.ok(audios.every(a=>a.destroyed));
  for(let frame=0;frame<20;frame++){if(frame){now+=900;tick();}const d=p.data.demoBoard;assert.equal(p.data.demoFrame,frame);assert.equal(p.data.demoFinished,false);assert.equal(d.mode,'mystery');assert.equal(audios.length,count);assert.equal(interruptions.size,0);assert.equal(JSON.stringify({cafe:p.data.cafe,mode:p.data.mode,revealed:p.data.revealed}),snapshot);const author=frame===0||frame>=18;assert.equal(d.guests[0].answerVisible,author||frame>=13);assert.equal(d.guests[1].answerVisible,author||frame>=14);const active=[3,4,9,10].includes(frame);assert.equal(d.guests[0].performing,active);assert.equal(d.guests[0].displayTrick,active?(frame===3||frame===9?'round':'roof'):frame>=13&&frame<18?'round-roof':'none');assert.equal(d.guests[1].performing,false);
   const panel=cafeNodes(p).find(n=>cafeHas(n,'cafe-demo-panel')),nodes=cafeFlatten(panel.children);assert.equal(nodes.filter(n=>n.name==='button').length,4);assert.equal(nodes.filter(n=>cafeHas(n,'cafe-demo-order')).length,author?2:frame>=14?2:frame>=13?1:0);if(frame>0&&frame<13){assert.equal(d.guests[0].play.beats.length,0);assert.equal(d.guests[0].order.length,0);}if(active)assert.doesNotMatch(d.guests[0].currentLabel,/\//);if(frame===8){assert.equal(d.guests[0].showRetry,true);assert.equal(d.guests[0].missing.length,0);}if(frame===14)assert.equal(nodes.filter(n=>cafeHas(n,'cafe-demo-reveal')&&n.text.includes('☝')).length,1);if(frame===18)assert.equal(d.cafe.orderer,'family');}
  now+=900;tick();assert.equal(p.data.demoFinished,true);assert.equal(p._demoTimer,null);cafeDo(p,'close-demo');assert.equal(JSON.stringify({cafe:p.data.cafe,mode:p.data.mode,revealed:p.data.revealed}),snapshot);cafeDo(p,'demo');assert.equal(p.data.demoPlaying,false);assert.equal(p._demoTimer,null);cafeDo(p,'play-demo');const stale=timers.get(p._demoTimer),run=p.data.demoRun;p.cafeAction(oldReplay);assert.equal(p.data.demoRun,run);cafeDo(p,'replay-demo');stale();assert.equal(p.data.demoFrame,0);assert.equal(p.data.demoTotal,20);p.onHide();p.onShow();tick();assert.equal(p.data.demo,false);assert.equal(p.data.mode,'mystery');assert.equal(JSON.stringify({cafe:p.data.cafe,mode:p.data.mode,revealed:p.data.revealed}),snapshot);p.onUnload();assert.equal(timers.size,0);
 }}finally{Date.now=original;}
});

test('小店示范手动两模式五阶段逐步停留，旧下一步不连跳且全程只用预算时钟',async()=>{
 const original=Date.now;let now=1800000000000;Date.now=()=>now;
 try{for(const mode of ['picture','mystery'])for(const phase of ['guide','order','handoff','cook','served']){
  const {cafe:p,timers,storage,event,audios}=await preparedCafe();if(mode==='mystery')cafeDo(p,'mode',{mode});cafeDo(p,'sound');if(phase!=='guide'){cafeDo(p,'begin');cafeOrders(p);if(phase!=='order'){cafeDo(p,'commit');if(phase!=='handoff'){cafeDo(p,'start');if(phase==='served')cafeCook(p);else if(mode==='mystery')cafeDo(p,'reveal',{guest:'bear'});}}}
  const work=JSON.stringify({cafe:p.data.cafe,mode:p.data.mode,revealed:p.data.revealed}),audioCount=audios.length;cafeDo(p,'demo');const close=event(cafeButton(p,'close-demo').dataset),total=mode==='picture'?16:20;assert.equal(p.data.demoTotal,total);assert.equal(p.data.demoFrame,0);assert.equal(p.data.demoPlaying,false);assert.equal(p._demoTimer,null);assert.equal(timers.size,1);
  const used=storage.get('family-play:v1').budget.used;now+=1200;timers.get(p._timer)();assert.equal(p.data.demoFrame,0);assert.equal(storage.get('family-play:v1').budget.used,used+1200);
  for(let frame=1;frame<total;frame++){const held=event(cafeButton(p,'next-demo').dataset);cafeDo(p,'next-demo');p.cafeAction(held);assert.equal(p.data.demoFrame,frame);assert.equal(p.data.demoPlaying,false);assert.equal(p.data.demoFinished,frame===total-1);assert.equal(p.data.demoBoard.mode,mode);assert.equal(p._demoTimer,null);assert.equal(timers.size,1);assert.equal(audios.length,audioCount);assert.equal(JSON.stringify({cafe:p.data.cafe,mode:p.data.mode,revealed:p.data.revealed}),work);assert.ok(cafeNodes(p).some(n=>cafeHas(n,'cafe-demo-static')));if(mode==='mystery'&&frame<13)assert.equal(p.data.demoBoard.guests[0].order.length,0);}
  const panel=cafeNodes(p).find(n=>cafeHas(n,'cafe-demo-panel'));assert.deepEqual(cafeFlatten(panel.children).filter(n=>n.name==='button').map(n=>n.dataset.action),['close-demo','replay-demo']);p.cafeAction(close);assert.equal(p.data.demo,false,'关闭不依赖已变化的控制epoch');assert.equal(JSON.stringify({cafe:p.data.cafe,mode:p.data.mode,revealed:p.data.revealed}),work);p.onUnload();assert.equal(timers.size,0);
 }}finally{Date.now=original;}
});

test('小店示范连看暂停沿用当前帧900ms，早到小幅倒退转静态，旧时钟和控制不复活',async()=>{
 const original=Date.now;let now=1800000000000;Date.now=()=>now;
 try{for(const mode of ['picture','mystery']){
  const {cafe:p,timers,event,audios}=await preparedCafe();if(mode==='mystery')cafeDo(p,'mode',{mode});cafeDo(p,'sound');cafeDo(p,'demo');const base=now;cafeDo(p,'play-demo');const rolled=timers.get(p._demoTimer);now=base+100;rolled();assert.equal(p.data.demoFrame,0);now=base+50;rolled();assert.equal(p.data.demoFrame,0);assert.equal(p.data.demoPlaying,false);assert.equal(p._demoTimer,null);assert.equal(timers.size,1);rolled();assert.equal(p.data.demoPlaying,false);
  const target=mode==='picture'?8:3;while(p.data.demoFrame<target)cafeDo(p,'next-demo');assert.equal(p.data.demoBoard.guests[0].currentShape,'round');assert.ok(cafeNodes(p).some(n=>cafeHas(n,'cafe-demo-static')));
  const heldPlay=event(cafeButton(p,'play-demo').dataset);cafeDo(p,'play-demo');const firstId=p._demoTimer,first=timers.get(firstId),pause=event(cafeButton(p,'pause-demo').dataset);assert.equal(cafeButton(p,'next-demo').disabled,true);p.cafeAction(heldPlay);assert.equal(p._demoTimer,firstId);assert.equal(timers.size,2);assert.ok(!cafeNodes(p).some(n=>cafeHas(n,'cafe-demo-static')));
  now+=900;first();assert.equal(p.data.demoFrame,target+1);assert.equal(p.data.demoBoard.guests[0].currentShape,'roof');p.cafeAction(pause);assert.equal(p.data.demoPlaying,false,'自动先走一拍仍可接受捕获的暂停');assert.equal(p._demoTimer,null);assert.ok(cafeNodes(p).some(n=>cafeHas(n,'cafe-demo-static')));first();assert.equal(p.data.demoFrame,target+1);
  const resumeAt=now;cafeDo(p,'play-demo');const secondId=p._demoTimer,second=timers.get(secondId);p.cafeAction(pause);assert.equal(p.data.demoPlaying,true,'旧暂停不得停新段');first();assert.equal(p.data.demoFrame,target+1);now=resumeAt+899;second();assert.equal(p.data.demoFrame,target+1);now++;second();assert.equal(p.data.demoFrame,target+2);second();assert.equal(p.data.demoFrame,target+2);now+=4000;second();assert.equal(p.data.demoFrame,target+3,'迟到只前进一帧');assert.equal(timers.size,2);cafeDo(p,'pause-demo');
  while(p.data.demoFrame<p.data.demoTotal-2)cafeDo(p,'next-demo');cafeDo(p,'play-demo');const last=timers.get(p._demoTimer);now+=900;last();assert.equal(p.data.demoFrame,p.data.demoTotal-1);assert.equal(p.data.demoFinished,false);cafeDo(p,'pause-demo');assert.equal(p.data.demoFinished,true,'自动末帧主动暂停转静态完成');assert.equal(p._demoTimer,null);assert.equal(timers.size,1);last();assert.equal(p.data.demoFinished,true);assert.equal(audios.length,0);p.onUnload();
 }}finally{Date.now=original;}
});

test('小店示范关闭跨控制有效，从头看回静态首帧并拒绝旧会话和旧控制',async()=>{
 const original=Date.now;let now=1800000000000;Date.now=()=>now;
 try{for(const mode of ['picture','mystery']){
  const {cafe:p,timers,event}=await preparedCafe();if(mode==='mystery')cafeDo(p,'mode',{mode});cafeDo(p,'demo');const close=event(cafeButton(p,'close-demo').dataset),next=event(cafeButton(p,'next-demo').dataset),play=event(cafeButton(p,'play-demo').dataset),replay=event(cafeButton(p,'replay-demo').dataset);
  cafeDo(p,'next-demo');const stopped=JSON.stringify(p.data.demoBoard);for(const old of [next,play,replay])p.cafeAction(old);assert.equal(JSON.stringify(p.data.demoBoard),stopped);assert.equal(p.data.demoFrame,1);assert.equal(p._demoTimer,null);cafeDo(p,'play-demo');const tick=timers.get(p._demoTimer),heldPause=event(cafeButton(p,'pause-demo').dataset);cafeDo(p,'pause-demo');p.cafeAction(close);assert.equal(p.data.demo,false,'关闭跨下一步/播放/暂停仍有效');
  cafeDo(p,'demo');const currentRun=p.data.demoRun,currentClose=event(cafeButton(p,'close-demo').dataset),currentPlay=event(cafeButton(p,'play-demo').dataset);cafeDo(p,'play-demo');const oldTick=timers.get(p._demoTimer),oldReplay=event(cafeButton(p,'replay-demo').dataset);cafeDo(p,'replay-demo');assert.notEqual(p.data.demoRun,currentRun);const newRun=p.data.demoRun;assert.equal(p.data.demoFrame,0);assert.equal(p.data.demoPlaying,false);assert.equal(p._demoTimer,null);assert.equal(timers.size,1);
  for(const old of [close,next,play,replay,heldPause,currentClose,currentPlay,oldReplay])p.cafeAction(old);now+=1000;tick();oldTick();assert.equal(p.data.demoRun,newRun);assert.equal(p.data.demo,true);assert.equal(p.data.demoFrame,0);assert.equal(p._demoTimer,null);const stringNext=event(Object.fromEntries(Object.entries(cafeButton(p,'next-demo').dataset).map(([k,v])=>[k,typeof v==='number'?String(v):v])));p.cafeAction(stringNext);assert.equal(p.data.demoFrame,1);p.onHide();p.onShow();oldTick();assert.equal(p.data.demo,false);assert.equal(p.data.demoPlaying,false);assert.equal(timers.size,1);p.onUnload();
 }}finally{Date.now=original;}
});

test('小店共同舞台不用装送即可搭作品，改单真正换对象，换先手接编后可回原店铺',async()=>{
 const original=Date.now;let now=1000;Date.now=()=>now;
 try{const {cafe:p,timers,audios}=await preparedCafe();cafeDo(p,'begin');cafeDo(p,'duet');assert.equal(cafeButton(p,'play-duet').disabled,true);cafeOrders(p);const recipe=JSON.stringify(p.data.cafe.orders);cafeDo(p,'play-duet');assert.equal(p.data.performance.kind,'duet');assert.equal(p.data.duetFrame.step,'take');assert.equal(cafeMainPieces(p).length,2);assert.equal(cafeNodes(p).filter(n=>n.className?.split(' ').includes('cafe-friend')).length,0,'新舞台替换独立角色');let tick=timers.get(p._performTimer);now+=900;tick();assert.equal(p.data.duetFrame.scene.result,'friend');assert.ok(cafeNodes(p).some(n=>n.className?.includes('cafe-duet-face')));now+=900;tick();assert.equal(p.data.performance,null);assert.equal(p.data.duetFrame.step,'join');assert.equal(p.data.duetCaption,'圆圆小伙伴');assert.equal(JSON.stringify(p.data.cafe.orders),recipe);assert.equal(p.data.cafe.phase,'order');assert.equal(timers.size,1);assert.equal(audios.length,0);
 cafeDraftRemove(p,'bear','apple');assert.equal(p.data.duetResult,null);assert.equal(p.data.duetFrame,null);cafeDo(p,'add',{food:'strawberry'});cafeDo(p,'play-duet');tick=timers.get(p._performTimer);now+=900;tick();assert.equal(p.data.duetCaption,'屋顶下的球');assert.equal(p.data.duetFrame.scene.rabbit,'round');assert.equal(p.data.duetFrame.scene.bear,'roof');
 cafeDraftRemove(p,'rabbit','apple');assert.equal(p.data.performance,null);assert.equal(p.data.duetResult,null);tick();assert.equal(p.data.duetFrame,null);cafeDo(p,'duet-add',{guest:'rabbit'});cafeDo(p,'add',{food:'strawberry'});cafeDo(p,'play-duet');tick=timers.get(p._performTimer);now+=900;tick();assert.equal(p.data.duetCaption,'菱形风筝');assert.ok(cafeNodes(p).some(n=>n.className?.includes('cafe-duet-string')));
 const orders=JSON.stringify(p.data.cafe.orders);cafeDo(p,'role',{role:'family'});assert.equal(p.data.duetResult,null);assert.equal(p.data.cafe.orderer,'family');assert.equal(JSON.stringify(p.data.cafe.orders),orders);cafeDo(p,'duet');assert.equal(p.data.duetOpen,false);assert.equal(cafeNodes(p).filter(n=>n.className?.split(' ').includes('cafe-friend')).length,2);cafeDo(p,'commit');cafeDo(p,'start');cafeCook(p);assert.equal(p.data.cafe.phase,'served');cafeDo(p,'duet');cafeDo(p,'play-duet');cafeDo(p,'editOrder');assert.equal(p.data.duetOpen,true);assert.equal(p.data.cafe.phase,'order');assert.equal(JSON.stringify(p.data.cafe.orders),orders);assert.equal(p.data.cafe.plates.rabbit.strawberry,0);assert.equal(p.data.duetResult,null);p.onUnload();
 }finally{Date.now=original;}
});

test('小店共同舞台六帧真实对象与单客尾段，不重复短单，每次合成只发一个原轻音',async()=>{
 const original=Date.now;let now=10000;Date.now=()=>now;
 try{for(const mode of ['picture','mystery']){const {cafe:p,timers,audios}=await preparedCafe();if(mode==='mystery')cafeDo(p,'mode',{mode});cafeDo(p,'begin');for(const [guest,foods]of [['rabbit',['apple','apple','strawberry']],['bear',['strawberry']]]){cafeDo(p,'select',{guest});for(const food of foods)cafeDo(p,'add',{food});}cafeDo(p,'duet');cafeDo(p,'sound');cafeDo(p,'play-duet');const start=now,tick=timers.get(p._performTimer),work=JSON.stringify(p.data.cafe),expected=[['take','shelter','round','roof'],['join','shelter','round','roof'],['take','solo-round','round',null],['join','solo-round','round',null],['take','solo-roof','roof',null],['join','solo-roof','roof',null]];let sounds=0;
 for(let i=0;i<6;i++){if(i){now=start+i*900;tick();}const f=p.data.duetFrame;assert.deepEqual([f.step,f.scene.result,f.scene.rabbit,f.scene.bear],expected[i]);const pieces=cafeMainPieces(p);assert.equal(pieces.length,i<2?2:1);assert.ok(pieces.some(n=>n.ariaLabel==='兔子的'+(f.scene.rabbit==='round'?'圆圆':'尖尖')));if(i%2){sounds++;assert.equal(audios.at(-1).src,'/assets/family-audio/'+['palms','wave','clap'][Math.floor(i/2)]+'.wav');}assert.equal(audios.length,sounds);assert.ok(audios.filter(a=>!a.destroyed).length<=1);assert.equal(JSON.stringify(p.data.cafe),work);assert.equal(timers.size,2);}
 now=start+5400;tick();assert.equal(p.data.performance,null);assert.equal(p.data.duetCaption,'伙伴的尖尖');assert.ok(audios.every(a=>a.destroyed));assert.equal(timers.size,1);p.onUnload();}}
 finally{Date.now=original;}
});

test('小店共同舞台时钟早到倒退漏帧按原期限停止，只保留实际帧且不补造合成',async()=>{
 const original=Date.now;let now=20000;Date.now=()=>now;
 try{for(const times of [[100,50],[1900],[1000,1800],[100,899,900,1800]]){const {cafe:p,timers,audios}=await preparedCafe();cafeDo(p,'begin');cafeOrders(p);cafeDo(p,'duet');cafeDo(p,'sound');cafeDo(p,'play-duet');const tick=timers.get(p._performTimer),start=now;let actual=0;for(const elapsed of times){now=start+elapsed;tick();if(p.data.performance)actual=p.data.performance.index;}assert.equal(p.data.performance,null);assert.equal(p.data.duetFrame.index,actual);assert.equal(p.data.duetFrame.step,actual?'join':'take');assert.equal(audios.length,actual?1:0);tick();assert.equal(p.data.duetFrame.index,actual);p.onUnload();}}
 finally{Date.now=original;}
});

test('小店共同舞台新旧run与声音中断隔离，静态后台不续播，改单不吞连续增减',async()=>{
 const original=Date.now;let now=30000;Date.now=()=>now;
 try{const {cafe:p,timers,audios,event,interruptions}=await preparedCafe();cafeDo(p,'begin');cafeOrders(p);cafeDo(p,'duet');cafeDo(p,'sound');cafeDo(p,'play-duet');const oldTick=timers.get(p._performTimer),oldStop=event(cafeButton(p,'stop-duet').dataset),oldListener=[...interruptions][0];now+=900;oldTick();const oldError=audios.at(-1).error;cafeDo(p,'stop-duet');assert.equal(p.data.duetFrame.step,'join');cafeDo(p,'play-duet');const run=p.data.performRun,tick=timers.get(p._performTimer);p.cafeAction(oldStop);oldTick();oldListener();oldError();assert.equal(p.data.performRun,run);assert.equal(p.data.performance.kind,'duet');assert.equal(timers.size,2);
 cafeDo(p,'sound');cafeDo(p,'sound');const sounds=audios.length;now+=900;tick();assert.equal(audios.length,sounds,'同run重新开声音不插声');[...interruptions][0]();assert.equal(p.data.performance,null);assert.equal(p.data.duetFrame.step,'join');const stored=JSON.stringify(p.data.cafe);p.onHide();p.onShow();tick();assert.equal(p.data.performance,null);assert.equal(p.data.duetFrame.step,'join');assert.equal(JSON.stringify(p.data.cafe),stored);
 cafeDo(p,'play-duet');const held=event(cafeButton(p,'add',{food:'apple'}).dataset),token=p.data.cafeToken;p.cafeAction(held);p.cafeAction(held);assert.equal(p.data.cafe.orders.bear.apple,3);assert.equal(p.data.cafeToken,token);assert.equal(p.data.performance,null);assert.equal(p.data.duetFrame,null);p.onUnload();assert.equal(p.data.duetOpen,false);assert.equal(p.data.duetResult,null);
 }finally{Date.now=original;}
});

test('小店共同舞台提交立即清快照和新ARIA，交接装盘伪造事件无效，原秘密单保持隐藏',async()=>{
 const original=Date.now;let now=40000;Date.now=()=>now;
 try{for(const mode of ['picture','mystery']){const {cafe:p,timers,event}=await preparedCafe();if(mode==='mystery')cafeDo(p,'mode',{mode});cafeDo(p,'begin');cafeOrders(p);cafeDo(p,'duet');cafeDo(p,'play-duet');const tick=timers.get(p._performTimer);now+=900;tick();cafeDo(p,'commit');assert.equal(p.data.duetOpen,false);assert.equal(p.data.duetResult,null);assert.equal(p.data.duetFrame,null);assert.equal(p.data.duetNodes.length,0);assert.equal(cafeNodes(p).filter(n=>n.className?.includes('cafe-duet-stage')).length,0);
 for(const phase of ['handoff','cook']){assert.equal(p.data.cafe.phase,phase);for(const action of ['duet','play-duet','stop-duet'])p.cafeAction(event({action,cafeToken:p.data.cafeToken,performRun:p.data.performRun}));assert.equal(p.data.duetOpen,false);assert.equal(p.data.performance,null);tick();assert.equal(p.data.duetResult,null);if(mode==='mystery')assert.ok(p.data.guests.every(g=>!g.answerVisible&&g.play.beats.length===0));if(phase==='handoff')cafeDo(p,'start');}p.onUnload();}}
 finally{Date.now=original;}
});

test('小店共同舞台九帧独立示范完整改一份再演和换人，静音且不改玩家作品',async()=>{
 const {cafe:p,timers,audios}=await preparedCafe();cafeDo(p,'mode',{mode:'mystery'});cafeDo(p,'begin');cafeOrders(p);cafeDo(p,'duet');cafeDo(p,'sound');const player=JSON.stringify(p.data.cafe);cafeDo(p,'demo');assert.equal(p.data.demoKind,'duet');assert.equal(p.data.demoTotal,9);assert.equal(p.data.demoPlaying,false);assert.equal(p._demoTimer,null);assert.equal(p._performTimer,null);
 const shapes=[null,'take','join',null,null,'take','join',null,null];for(let i=0;i<9;i++){if(i)cafeDo(p,'next-demo');assert.equal(p.data.demoFrame,i);assert.equal(p.data.demoBoard.duetFrame?.step??null,shapes[i]);if(i===2)assert.equal(p.data.demoBoard.duetFrame.scene.result,'friend');if(i===3){assert.equal(p.data.demoBoard.cafe.orders.bear.apple,1);assert.equal(p.data.demoBoard.picked,true);}if(i===3||i===4){const panel=cafeNodes(p).find(n=>cafeHas(n,'cafe-demo-replace'));assert.ok(panel);const n=cafeFlatten(panel.children);assert.equal(n.filter(x=>x.name==='button').length,0);assert.equal(n.filter(x=>cafeHas(x,'cafe-demo-option')).length,2);assert.equal(cafeNodes(p).filter(x=>cafeHas(x,'cafe-duet-demo-orders')).length,0);if(i===3){const source=n.find(x=>cafeHas(x,'cafe-source')&&cafeHas(x,'cafe-demo-target'));assert.match(source.text,/苹果/);assert.equal(n.filter(x=>cafeHas(x,'cafe-demo-option')&&x.text.includes('☝')).length,0);}else{const choice=n.find(x=>cafeHas(x,'cafe-demo-option')&&cafeHas(x,'cafe-demo-target'));assert.match(choice.text,/草莓/);assert.match(choice.text,/选这里/);assert.equal(n.filter(x=>cafeHas(x,'cafe-source')&&x.text.includes('☝')).length,0);}}if(![1,2,5,6].includes(i))assert.equal(p.data.demoBoard.draft,true);if(i>=4)assert.equal(p.data.demoBoard.cafe.orders.bear.strawberry,1);if(i===6)assert.equal(p.data.demoBoard.duetFrame.scene.result,'shelter');if(i>=7)assert.equal(p.data.demoBoard.ordererName,'家人');assert.equal(JSON.stringify(p.data.cafe),player);assert.equal(audios.length,0);assert.equal(timers.size,1);assert.equal(cafeNodes(p).filter(n=>n.name==='button'&&n.dataset.demoRun===p.data.demoRun).length,i===8?2:4);}
 cafeDo(p,'replay-demo');assert.equal(p.data.demoKind,'duet');assert.equal(p.data.demoFrame,0);cafeDo(p,'close-demo');assert.equal(p.data.duetOpen,true);assert.equal(JSON.stringify(p.data.cafe),player);p.onUnload();
});

test('小店共同舞台下一合成前休息清除与撤销准备优先，音频失败静音到底且旧错误不伤新run',async()=>{
 const original=Date.now;let now=50000;Date.now=()=>now;
 try{for(const reason of ['rest','clear','revoke']){const {cafe:p,timers,storage,page,audios}=await preparedCafe();cafeDo(p,'begin');cafeOrders(p);cafeDo(p,'duet');cafeDo(p,'sound');cafeDo(p,'play-duet');const tick=timers.get(p._performTimer);if(reason==='rest'){const state=storage.get('family-play:v1');state.limit=5;state.budget.used=299500;storage.set('family-play:v1',state);}else if(reason==='clear'){const mine=await page('mine');mine.onShow();mine.clear();}else storage.set('family-play:v1',{...storage.get('family-play:v1'),playReady:false});const before=JSON.stringify(storage.get('family-play:v1'));now+=900;tick();assert.equal(p.data.performance,null);assert.equal(p.data.duetOpen,false);assert.equal(p.data.duetResult,null);assert.equal(p.data.duetFrame,null);assert.equal(audios.length,0);if(reason==='rest')assert.equal(p.data.view,'rest');else assert.equal(JSON.stringify(storage.get('family-play:v1')),before);tick();p.onUnload();}
 for(const failure of ['audio','audioOption','context-error']){const {cafe:p,timers,audios,audioOptions,faults}=await preparedCafe();cafeDo(p,'begin');for(const guest of ['rabbit','bear']){cafeDo(p,'select',{guest});cafeDo(p,'add',{food:'apple'});cafeDo(p,'add',{food:'strawberry'});}cafeDo(p,'duet');cafeDo(p,'sound');if(failure!=='context-error')faults[failure]=true;cafeDo(p,'play-duet');const tick=timers.get(p._performTimer);now+=900;tick();const error=audios.at(-1)?.error,optionFail=audioOptions.at(-1)?.fail;if(failure==='context-error')error();assert.match(p.data.soundMessage,/声音暂不可用/);assert.equal(p.data.performance.index,1);const count=audios.length;now+=900;tick();now+=900;tick();assert.equal(audios.length,count);assert.equal(p.data.duetFrame.scene.result,'kite');cafeDo(p,'stop-duet');faults.audio=false;faults.audioOption=false;cafeDo(p,'play-duet');const run=p.data.performRun;error?.();optionFail?.();assert.equal(p.data.performRun,run);assert.equal(p.data.performance.kind,'duet');p.onUnload();}}
 finally{Date.now=original;}
});

test('小店共同与单客切换唯一播放器，九帧连看沿新示范kind运行且保留真实静态作品',async()=>{
 const original=Date.now;let now=60000;Date.now=()=>now;
 try{const {cafe:p,timers,audios,event,interruptions}=await preparedCafe();cafeRecipe(p,['apple','apple','strawberry'],['strawberry']);cafeCook(p);cafeDo(p,'sound');cafeDo(p,'perform',{guest:'rabbit'});const guestTick=timers.get(p._performTimer),guestError=audios.at(-1).error,guestListener=[...interruptions][0],guestStop=event(cafeButton(p,'stop-perform',{guest:'rabbit'}).dataset);cafeDo(p,'duet');assert.equal(p.data.performance,null);cafeDo(p,'play-duet');const duetTick=timers.get(p._performTimer),duetRun=p.data.performRun;guestTick();guestError();guestListener();p.cafeAction(guestStop);assert.equal(p.data.performRun,duetRun);assert.equal(p.data.performance.kind,'duet');assert.equal(timers.size,2);now+=900;duetTick();const duetError=audios.at(-1).error;cafeDo(p,'duet');cafeDo(p,'perform',{guest:'bear'});const bearRun=p.data.performRun;duetTick();duetError();assert.equal(p.data.performRun,bearRun);assert.equal(p.data.performance.kind,'guest');assert.equal(p.data.performance.guest,'bear');assert.equal(timers.size,2);
 cafeDo(p,'duet');cafeDo(p,'play-duet');const tick=timers.get(p._performTimer);now+=900;tick();const actualFrame=JSON.stringify(p.data.duetFrame),orders=JSON.stringify(p.data.cafe),audioCount=audios.length;cafeDo(p,'demo');assert.equal(p.data.demoKind,'duet');cafeDo(p,'play-demo');const dt=timers.get(p._demoTimer);for(let i=1;i<9;i++){now+=900;dt();assert.equal(p.data.demoFrame,i);assert.equal(JSON.stringify(p.data.cafe),orders);assert.equal(audios.length,audioCount);assert.equal(p._performTimer,null);if(i===2||i===6)assert.ok(cafeNodes(p).some(n=>n.className?.split(' ').includes('cafe-duet-moving')));}now+=900;dt();assert.equal(p.data.demoFinished,true);assert.equal(p._demoTimer,null);cafeDo(p,'close-demo');assert.equal(JSON.stringify(p.data.duetFrame),actualFrame);assert.equal(JSON.stringify(p.data.cafe),orders);assert.equal(p.data.performance,null);assert.equal(timers.size,1);p.onUnload();
 }finally{Date.now=original;}
});

test('小店直接创作入口真实空桌、点来源原子换份即时变草图，家人接改再演后仍可原装送',async()=>{
 const original=Date.now;let now=90000;Date.now=()=>now;
 try{const {cafe:p,timers,audios,storage}=await preparedCafe();assert.equal(cafeNodes(p).find(n=>n.name==='button'&&cafeHas(n,'primary')).dataset.action,'begin-create');cafeDo(p,'begin-create');assert.equal(p.data.duetOpen,true);assert.equal(p.data.cafe.orders.rabbit.apple,0);assert.equal(p.data.duetLabel,'这桌草图');assert.equal(p.data.duetDrafts.length,0);assert.equal(cafeNodes(p).filter(n=>cafeHas(n,'cafe-table')).length,0,'替换旧重复编辑卡');assert.equal(cafeNodes(p).filter(n=>cafeHas(n,'cafe-source')).length,2);
 cafeDo(p,'add',{food:'apple'});assert.equal(cafeMainPieces(p).length,1);assert.equal(p.data.duetDrafts[0].bear,null);assert.equal(cafeButton(p,'play-duet').disabled,true);cafeDo(p,'duet-add',{guest:'bear'});cafeDo(p,'add',{food:'apple'});assert.equal(p.data.duetCaption,'圆圆小伙伴');assert.equal(p.data.duetFrame,null);assert.equal(p.data.duetResult,null);assert.equal(p._performTimer,null);assert.equal(audios.length,0);
 cafeDo(p,'pick-duet-part',{guest:'bear'});assert.equal(cafeButton(p,'replace',{to:'apple'}).disabled,true);const before=p.data.cafe.orders.bear.apple+p.data.cafe.orders.bear.strawberry;cafeDo(p,'replace',{to:'strawberry'});assert.equal(p.data.cafe.orders.bear.apple,0);assert.equal(p.data.cafe.orders.bear.strawberry,1);assert.equal(p.data.cafe.orders.bear.apple+p.data.cafe.orders.bear.strawberry,before);assert.equal(p.data.duetCaption,'屋顶下的球');assert.equal(p.data.duetLabel,'这桌草图');assert.equal(p.data.duetResult,null);assert.equal(p._performTimer,null);assert.equal(timers.size,1);assert.ok(cafeMainPieces(p).some(n=>cafeHas(n,'cafe-duet-shape-roof')));
 cafeDo(p,'play-duet');let tick=timers.get(p._performTimer);now+=900;tick();assert.equal(p.data.duetFrame.scene.result,'shelter');cafeDo(p,'role',{role:'family'});assert.equal(p.data.performance,null);assert.equal(p.data.duetLabel,'这桌草图');assert.equal(p.data.cafe.orders.bear.strawberry,1);cafeDo(p,'pick-duet-part',{guest:'rabbit'});cafeDo(p,'replace',{to:'strawberry'});assert.equal(p.data.duetCaption,'菱形风筝');assert.ok(cafeNodes(p).some(n=>cafeHas(n,'cafe-duet-string')));cafeDo(p,'play-duet');tick=timers.get(p._performTimer);now+=900;tick();assert.equal(p.data.duetFrame.scene.result,'kite');
 cafeDo(p,'duet');cafeDo(p,'commit');cafeDo(p,'start');cafeCook(p);assert.equal(p.data.cafe.phase,'served');assert.deepEqual(storage.get('family-play:v1').stickers,[]);assert.equal(audios.length,0);p.onUnload();
 }finally{Date.now=original;}
});

test('小店选份和换份有作品与当前场身份，同种仍有余份也拒绝旧替换，空尾段无假来源',async()=>{
 const {cafe:p,event}=await preparedCafe();cafeDo(p,'begin-create');cafeDo(p,'add',{food:'apple'});cafeDo(p,'add',{food:'apple'});cafeDo(p,'duet-add',{guest:'bear'});cafeDo(p,'add',{food:'apple'});
 const oldPick=event(cafeButton(p,'pick-duet-part',{guest:'rabbit'}).dataset);cafeDo(p,'pick-duet-part',{guest:'rabbit'});const replace=event(cafeButton(p,'replace',{to:'strawberry'}).dataset);p.cafeAction(replace);assert.deepEqual(JSON.parse(JSON.stringify(p.data.cafe.orders.rabbit)),{apple:1,strawberry:1});const work=JSON.stringify(p.data.cafe),epoch=p.data.duetWorkEpoch;p.cafeAction(replace);p.cafeAction(oldPick);assert.equal(JSON.stringify(p.data.cafe),work);assert.equal(p.data.duetTarget,null);assert.equal(p.data.duetWorkEpoch,epoch);assert.equal(p.data.duetDrafts[0].result,'friend');assert.equal(p.data.duetDrafts[1].result,'solo-roof','固定先苹果后草莓，替换重算所有场');
 const scene=event(cafeButton(p,'duet-scene',{sceneIndex:1}).dataset);p.cafeAction(scene);assert.equal(p.data.duetSceneIndex,1);assert.equal(cafeNodes(p).filter(n=>n.name==='button'&&n.dataset.action==='pick-duet-part'&&n.dataset.guest==='bear').length,0);p.cafeAction(event({action:'pick-duet-part',guest:'bear',food:'apple',sceneIndex:1,workEpoch:p.data.duetWorkEpoch,cafeToken:p.data.cafeToken}));assert.equal(p.data.duetTarget,null);cafeDo(p,'pick-duet-part',{guest:'rabbit',food:'strawberry'});p.cafeAction(scene);assert.equal(p.data.duetTarget.food,'strawberry','旧场按钮不得清新选择');cafeDo(p,'replace',{to:'apple'});assert.equal(p.data.cafe.orders.rabbit.apple,2);assert.equal(p.data.duetTarget,null);
 cafeDo(p,'pick-duet-part',{guest:'rabbit'});cafeDo(p,'duet-add',{guest:'bear'});assert.equal(p.data.duetTarget,null);cafeDo(p,'add',{food:'apple'});assert.equal(p.data.cafe.orders.bear.apple,2);cafeDo(p,'add',{food:'apple'});assert.match(cafeNodes(p).find(n=>cafeHas(n,'cafe-note')).text,/点上面的一份，可以替换或取回/);const total=p.data.cafe.orders.bear.apple;cafeDo(p,'pick-duet-part',{guest:'bear'});assert.equal(p.data.cafe.orders.bear.apple,total);assert.ok(cafeButton(p,'remove',{guest:'bear'}));p.onUnload();
});

test('小店草图与真实帧分离，take停住后台和示范不补造join，播放中选份换掉后旧回调无效',async()=>{
 const original=Date.now;let now=100000;Date.now=()=>now;
 try{const {cafe:p,timers,audios,event,interruptions}=await preparedCafe();cafeDo(p,'begin-create');cafeOrders(p);cafeDo(p,'sound');cafeDo(p,'play-duet');const tick=timers.get(p._performTimer),stop=event(cafeButton(p,'stop-duet').dataset);assert.equal(p.data.duetFrame.step,'take');cafeDo(p,'stop-duet');const actual=JSON.stringify(p.data.duetFrame);assert.equal(p.data.duetPresentation,'actual');assert.equal(p.data.duetLabel,'刚才演到');assert.ok(cafeNodes(p).find(n=>cafeHas(n,'cafe-duet-object')).className.includes('cafe-duet-take'));p.onHide();p.onShow();tick();assert.equal(JSON.stringify(p.data.duetFrame),actual);assert.equal(p.data.duetPresentation,'actual');
 cafeDo(p,'demo');assert.equal(p.data.demoBoard.draft,true);cafeDo(p,'next-demo');cafeDo(p,'close-demo');assert.equal(JSON.stringify(p.data.duetFrame),actual);assert.equal(p.data.duetPresentation,'actual');assert.equal(p._performTimer,null);
 cafeDo(p,'play-duet');const oldTick=timers.get(p._performTimer),listener=[...interruptions][0];now+=900;oldTick();const error=audios.at(-1).error;cafeDo(p,'pick-duet-part',{guest:'bear'});assert.equal(p.data.performance,null);assert.equal(p.data.duetPresentation,'draft');cafeDo(p,'replace',{to:'strawberry'});assert.equal(p.data.duetResult,null);cafeDo(p,'play-duet');const run=p.data.performRun;p.cafeAction(stop);tick();oldTick();listener();error();assert.equal(p.data.performRun,run);assert.equal(p.data.performance.kind,'duet');assert.equal(p.data.duetFrame.step,'take');assert.equal(timers.size,2);p.onUnload();
 }finally{Date.now=original;}
});

test('小店新草图来源场选择在秘密单交接装盘全清，伪造新编辑不改作品或揭答案',async()=>{
 const {cafe:p,event}=await preparedCafe();cafeDo(p,'mode',{mode:'mystery'});cafeDo(p,'begin-create');cafeOrders(p);cafeDo(p,'pick-duet-part',{guest:'rabbit'});const old=event(cafeButton(p,'replace',{to:'strawberry'}).dataset);cafeDo(p,'commit');assert.equal(p.data.duetTarget,null);assert.equal(p.data.duetDrafts.length,0);assert.equal(p.data.duetSources.every(s=>!s.food&&s.count===0),true);assert.equal(p.data.duetLabel,'');
 for(const phase of ['handoff','cook']){const before=JSON.stringify(p.data.cafe);for(const action of ['begin-create','pick-duet-part','replace','duet-scene','duet-add'])p.cafeAction(event({action,guest:'rabbit',food:'apple',from:'apple',to:'strawberry',sceneIndex:0,workEpoch:p.data.duetWorkEpoch,cafeToken:p.data.cafeToken}));p.cafeAction(old);assert.equal(JSON.stringify(p.data.cafe),before);assert.equal(p.data.duetOpen,false);assert.equal(cafeNodes(p).filter(n=>cafeHas(n,'cafe-source')||cafeHas(n,'cafe-mini-canvas')).length,0);assert.ok(p.data.guests.every(g=>!g.answerVisible&&g.order.length===0));if(phase==='handoff')cafeDo(p,'start');}p.onUnload();
});

test('小店首次创作说明与九步示范匹配，三图只作示例，重播不退旧点单且关闭仍需主动开始',async()=>{
 const original=Date.now;let now=110000;Date.now=()=>now;
 try{for(const mode of ['picture','mystery']){const {cafe:p,timers,audios,wx,render}=await preparedCafe();render();const scrolls=[];wx.pageScrollTo=options=>scrolls.push(options);cafeDo(p,'mode',{mode:'mystery'});render();cafeDo(p,'mode',{mode:'picture'});render();if(mode==='mystery'){cafeDo(p,'mode',{mode});render();}assert.deepEqual(scrolls,[],'说明页切换模式必须原地更新');const nodes=cafeNodes(p),main=nodes.find(n=>cafeHas(n,'cafe-create-guide')),legacy=nodes.find(n=>cafeHas(n,'cafe-shop-guide'));assert.ok(main&&legacy);assert.ok(nodes.indexOf(main)<nodes.indexOf(legacy));assert.deepEqual(cafeFlatten(main.children).filter(n=>n.name==='button').map(n=>n.dataset.action),['begin-create','demo-create']);assert.ok(cafeFlatten(legacy.children).some(n=>n.dataset?.action==='demo'&&n.text.includes('点单示范')));
 const cards=cafeFlatten(main.children).filter(n=>cafeHas(n,'cafe-creation-example'));assert.equal(cards.length,3);assert.deepEqual(JSON.parse(JSON.stringify(p.data.creationExamples.map(e=>[e.rabbit.id,e.bear.id,e.duetNodes[0].result]))),[['apple','apple','friend'],['apple','strawberry','shelter'],['strawberry','strawberry','kite']]);assert.ok(cards.every(n=>n.name==='view'&&!n.handler&&n.ariaLabel.startsWith('示例：')));assert.deepEqual(cards.map(n=>cafeFlatten(n.children).filter(x=>cafeHas(x,'cafe-duet-piece')).length),[2,2,2]);assert.equal(p.data.cafe.orders.rabbit.apple,0);
 cafeDo(p,'sound');const snapshot=JSON.stringify({cafe:p.data.cafe,view:p.data.view,mode:p.data.mode,duetOpen:p.data.duetOpen,presentation:p.data.duetPresentation,result:p.data.duetResult});cafeDo(p,'demo-create');assert.equal(p.data.demoKind,'duet');assert.equal(p.data.demoTotal,9);assert.equal(p.data.demoPlaying,false);assert.equal(p.data.duetOpen,false);assert.equal(p._performTimer,null);assert.equal(timers.size,1);
 for(let frame=1;frame<9;frame++){cafeDo(p,'next-demo');assert.equal(p.data.demoFrame,frame);assert.equal(p.data.demoKind,'duet');assert.equal(JSON.stringify({cafe:p.data.cafe,view:p.data.view,mode:p.data.mode,duetOpen:p.data.duetOpen,presentation:p.data.duetPresentation,result:p.data.duetResult}),snapshot);assert.equal(audios.length,0);}
 cafeDo(p,'replay-demo');assert.equal(p.data.demoTotal,9);assert.equal(p.data.demoFrame,0);cafeDo(p,'play-demo');const stale=timers.get(p._demoTimer);now+=900;stale();assert.equal(p.data.demoFrame,1);cafeDo(p,'replay-demo');stale();assert.equal(p.data.demoKind,'duet');assert.equal(p.data.demoFrame,0);assert.equal(p.data.demoPlaying,false);cafeDo(p,'close-demo');assert.equal(p.data.view,'guide');assert.equal(p.data.duetOpen,false);assert.equal(p.data.cafe.orders.rabbit.apple,0);assert.equal(p._performTimer,null);assert.equal(audios.length,0);cafeDo(p,'begin-create');render();assert.deepEqual(JSON.parse(JSON.stringify(scrolls)),[{scrollTop:0,duration:0}],'主动开始真实玩法才回顶');assert.equal(p.data.duetOpen,true);assert.equal(p.data.cafe.orders.rabbit.apple,0);p.onUnload();}
 }finally{Date.now=original;}
});

test('小店首次创作示范入口只在guide，覆盖层不切kind且旧入口跨阶段无效，后台与预算不复活',async()=>{
 const original=Date.now;let now=120000;Date.now=()=>now;
 try{for(const mode of ['picture','mystery'])for(const stage of ['order','handoff','cook','served']){const {cafe:p,event,timers}=await preparedCafe();if(mode==='mystery')cafeDo(p,'mode',{mode});const old=event(cafeButton(p,'demo-create').dataset);cafeDo(p,'begin');cafeOrders(p);if(stage!=='order'){cafeDo(p,'commit');if(stage!=='handoff'){cafeDo(p,'start');if(stage==='served'){if(mode==='mystery'){for(const guest of ['rabbit','bear']){cafeDo(p,'select',{guest});cafeDo(p,'add',{food:'apple'});cafeDo(p,'serveGuest',{guest});}}else cafeCook(p);}}}const snapshot=JSON.stringify(p.data.cafe);p.cafeAction(old);p.cafeAction(event({action:'demo-create',cafeToken:p.data.cafeToken}));p.openDemo('duet');assert.equal(p.data.demo,false);assert.equal(p.data.cafe.phase,stage);assert.equal(JSON.stringify(p.data.cafe),snapshot);assert.equal(timers.size,1);p.onUnload();}
 for(const mode of ['picture','mystery']){const {cafe:p,timers,event,storage}=await preparedCafe();if(mode==='mystery')cafeDo(p,'mode',{mode});cafeDo(p,'demo');assert.equal(p.data.demoKind,'shop');assert.equal(p.data.demoTotal,mode==='picture'?16:20);cafeDo(p,'next-demo');const run=p.data.demoRun;p.cafeAction(event({action:'demo-create',cafeToken:p.data.cafeToken,demoRun:run,demoControlEpoch:p.data.demoControlEpoch}));assert.equal(p.data.demoKind,'shop');assert.equal(p.data.demoFrame,1);assert.equal(p.data.demoRun,run);cafeDo(p,'close-demo');cafeDo(p,'demo-create');cafeDo(p,'play-demo');const stale=timers.get(p._demoTimer);p.onHide();p.onShow();stale();assert.equal(p.data.demo,false);assert.equal(p.data.view,'guide');assert.equal(p.data.duetOpen,false);cafeDo(p,'demo-create');cafeDo(p,'play-demo');const tick=timers.get(p._demoTimer),state=storage.get('family-play:v1');state.limit=5;state.budget.used=299500;storage.set('family-play:v1',state);now+=600;tick();assert.equal(p.data.view,'rest');assert.equal(p.data.demo,false);assert.equal(p._demoTimer,null);tick();assert.equal(p.data.cafe.orders.rabbit.apple,0);p.onUnload();}
 }finally{Date.now=original;}
});

test('水果点心店从真实入口制作两种物件，逐口使用后留下空签或空杯',async()=>{
 const h=harness(),home=await h.page('home');home.onLoad();home.kids();home.confirmPlay();
 const kids=await h.page('kids');kids.onLoad();kids.onShow();h.render();
 const buttons=templateElements(kids,'kids').filter(n=>n.name==='button'&&n.className?.includes('game-door'));
 assert.deepEqual(buttons.filter(n=>n.className?.includes('play-feature')).map(n=>n.handler),['openSnackShop','openMotion']);
 assert.equal(buttons.find(n=>n.handler==='openCafe').className.includes('play-explore'),true);
 kids.openSnackShop();assert.equal(h.navigation.at(-1),'/pages/family-snack-shop/family-snack-shop');assert.equal(kids._visible,false);
 const p=await h.page('snack-shop');p.onLoad();p.onShow();h.render();assert.equal(p.data.shop.phase,'editing');assert.equal(p.data.total,0);
 assert.ok(templateElements(p,'snack-shop').filter(n=>n.dataset?.action==='make').every(n=>n.disabled));
 snackDo(h,p,'add',{food:'strawberry'});snackDo(h,p,'add',{food:'apple'});
 assert.deepEqual(Array.from(p.data.recipe,x=>x.food),['strawberry','apple']);
 snackDo(h,p,'make',{method:'skewer'});assert.equal(p.data.shop.phase,'ready');assert.equal(p.data.canTaste,false);
 snackDo(h,p,'serve');h.render();assert.equal(p.data.shop.phase,'served');assert.ok(templateElements(p,'snack-shop').some(n=>n.className?.includes('snack-product-held')));
 const oldTaste=snackDo(h,p,'taste');assert.equal(p.data.remainingCount,1);assert.deepEqual(Array.from(p.data.remaining,x=>x.food),['apple']);assert.equal(p.data.cues[0].bite,'🍓');
 p.snackAction(oldTaste);assert.equal(p.data.shop.consumed,1,'未刷新连续旧事件不能多吃');h.render();p.snackAction(oldTaste);assert.equal(p.data.shop.consumed,1,'刷新后旧dataset仍无效');
 assert.ok(templateElements(p,'snack-shop').some(n=>n.className==='snack-contact-shadow'&&n.text==='🍓'));
 snackDo(h,p,'taste');h.render();assert.equal(p.data.shop.phase,'finished');assert.equal(p.data.remaining.length,0);assert.match(p.data.objectLabel,/空签/);
 assert.equal(templateElements(p,'snack-shop').filter(n=>n.className?.includes('snack-on-stick')).length,0);
 snackDo(h,p,'remake');assert.deepEqual(Array.from(p.data.shop.recipe),['strawberry','apple']);assert.equal(p.data.shop.consumed,0);
 snackDo(h,p,'make',{method:'mash'});finishSnackMash(h,p);snackDo(h,p,'serve');snackDo(h,p,'taste');h.render();
 assert.equal(p.data.fillPercent,50);assert.equal(p.data.mashColors.length,2,'混合配色不冒充逐颗取食');
 assert.ok(templateElements(p,'snack-shop').some(n=>n.className==='snack-scoop'));assert.ok(templateElements(p,'snack-shop').some(n=>n.className?.split(' ').includes('snack-contact-mash')));
 snackDo(h,p,'taste');h.render();assert.equal(p.data.fillPercent,0);assert.equal(p.data.shop.phase,'finished');assert.match(p.data.objectLabel,/空杯/);
 assert.ok(templateElements(p,'snack-shop').some(n=>n.className==='snack-cup'));
 assert.equal(h.audios.length,0);assert.equal(h.timers.size,1,'只有本页预算时钟，无表演或自动进食时钟');
 assert.deepEqual(JSON.parse(JSON.stringify(p.onShareAppMessage())),{title:'一起长大 · 家庭游戏屋',path:'/pages/family-home/family-home'});
 p.onUnload();assert.equal(h.timers.size,0);
});

test('点心连续柜台用真实成品递出，两做法一或三份自然接续且操作架不进入手势舞台',async()=>{
 for(const method of ['skewer','mash'])for(const total of [1,3]){
  const h=harness(),home=await h.page('home');home.onLoad();home.kids();home.confirmPlay();
  const p=await h.page('snack-shop');p.onLoad();p.onShow();
  const all=()=>templateElements(p,'snack-shop'),has=(n,c)=>n.className?.split(' ').includes(c),flat=nodes=>nodes.flatMap(n=>[n,...flat(n.children)]);
  const cabinet=()=>{
   const nodes=all(),find=c=>nodes.filter(n=>has(n,c));assert.equal(find('snack-cabinet').length,1);assert.equal(find('snack-scene').length,1);assert.equal(find('snack-rack').length,1);
   const stage=find('snack-scene')[0],rack=find('snack-rack')[0],counter=find('snack-cabinet')[0];
   assert.ok(counter.children.includes(stage)&&counter.children.includes(rack),'手势舞台与操作架是同一柜台的两个并列区域');
   assert.ok(!flat(stage.children).includes(rack),'测量框不能含工具区');
   const editing=p.data.shop.phase==='editing',serve=nodes.filter(n=>n.dataset?.action==='serve');
   assert.equal(flat(rack.children).filter(n=>n.dataset?.action==='add'||n.dataset?.action==='make').length,editing?4:0);
   assert.equal(find('snack-rack-group').length,editing?2:0);assert.equal(serve.length,p.data.shop.phase==='ready'?1:0);
   if(serve.length){const b=serve[0];assert.equal(b.name,'button');assert.ok(has(b,'snack-serve-product'));assert.ok(flat(stage.children).includes(b));assert.equal(flat(b.children).filter(n=>n.name==='button').length,0);assert.ok(flat(b.children).every(n=>!n.handler&&Object.values(n.touchHandlers??{}).every(x=>!x)));assert.match(b.ariaLabel,/送给兔子/);assert.ok(b.text.includes('送给兔子'));assert.equal(nodes.filter(n=>n.dataset?.action==='taste').length,0);}
   assert.equal(h.timers.size,1);assert.equal(h.audios.length,0);return nodes;
  };
  h.render();cabinet();for(const food of ['apple','strawberry','apple'].slice(0,total))snackDo(h,p,'add',{food});cabinet();
  snackDo(h,p,'make',{method});if(method==='mash'){cabinet();for(const index of total===1?[0]:[1,2,0]){snackDo(h,p,'press',{index,food:p.data.shop.recipe[index]});cabinet();}}
  const future=all().find(n=>n.dataset?.action==='serve');p.snackAction({currentTarget:{dataset:future.dataset}});assert.equal(p.data.shop.phase,'ready','成品未完成render不能递出');h.render();
  const ready=cabinet(),art=ready.find(n=>has(n,'snack-ready-art'));
  if(method==='skewer')assert.deepEqual(flat(art.children).filter(n=>has(n,'snack-on-stick')).map(n=>n.text),Array.from(p.data.recipe,x=>x.icon));
  else assert.deepEqual(flat(art.children).filter(n=>has(n,'snack-pattern-band')).map(n=>n.className.match(/snack-band-(apple|strawberry)/)[1]),Array.from(p.data.mashColors,b=>b.food));
  const work=JSON.stringify(p.data.shop);snackDo(h,p,'help-open');assert.equal(all().filter(n=>has(n,'snack-cabinet')).length,0);snackDo(h,p,'help-close');assert.equal(JSON.stringify(p.data.shop),work);p.onHide();p.onShow();h.render();cabinet();assert.equal(JSON.stringify(p.data.shop),work);
  const old=snackDo(h,p,'serve');h.render();cabinet();assert.equal(p.data.shop.phase,'served');assert.equal(p.data.shop.consumed,0);p.snackAction(old);assert.equal(p.data.shop.consumed,0);assert.equal(p.data.shop.phase,'served');
  for(let i=0;i<total;i++){snackDo(h,p,'taste');h.render();cabinet();assert.equal(p.data.shop.consumed,i+1);}
  assert.equal(p.data.shop.phase,'finished');assert.ok(cabinet().some(n=>n.dataset?.action==='remake'&&has(n,'primary')));snackDo(h,p,'remake');cabinet();assert.equal(p.data.shop.recipe.length,total);assert.equal(p.data.shop.consumed,0);assert.equal(p.data.shop.pressedIndices.length,0);p.onUnload();
 }
});

test('点心编辑上限及渲染确认拒绝未来身份和过期删除，后台保持已实际消耗状态',async()=>{
 const h=harness(),home=await h.page('home');home.onLoad();home.kids();home.confirmPlay();const p=await h.page('snack-shop');p.onLoad();p.onShow();
 const future=templateElements(p,'snack-shop').find(n=>n.dataset?.action==='add');p.snackAction({currentTarget:{dataset:future.dataset}});assert.equal(p.data.total,0,'初始setData未完成不能用逻辑层未来dataset操作');
 snackDo(h,p,'add',{food:'apple'});h.render();const oldRemove=templateElements(p,'snack-shop').find(n=>n.dataset?.action==='remove');
 snackDo(h,p,'add',{food:'strawberry'});snackDo(h,p,'add',{food:'apple'});h.render();assert.equal(p.data.total,3);assert.ok(templateElements(p,'snack-shop').filter(n=>n.dataset?.action==='add').every(n=>n.disabled));
 p.snackAction({currentTarget:{dataset:oldRemove.dataset}});assert.equal(p.data.total,3);
 snackDo(h,p,'remove',{index:1});assert.deepEqual(Array.from(p.data.shop.recipe),['apple','apple']);
 snackDo(h,p,'make',{method:'mash'});finishSnackMash(h,p);h.render();assert.equal(templateElements(p,'snack-shop').filter(n=>n.dataset?.action==='add').length,0);
 for(const stage of ['ready','served','finished']){
  if(stage==='served')snackDo(h,p,'serve');if(stage==='finished'){snackDo(h,p,'taste');snackDo(h,p,'taste');}
  const state=JSON.stringify(p.data.shop);p.onHide();h.render();assert.equal(p.data.cues[0].kind,'');assert.equal(h.timers.size,0);p.onShow();h.render();assert.equal(JSON.stringify(p.data.shop),state);assert.equal(p.data.cues[0].bite,'');assert.equal(h.timers.size,1);
 }
 snackDo(h,p,'remake');snackDo(h,p,'make',{method:'skewer'});snackDo(h,p,'serve');const stale=snackDo(h,p,'taste');
 const half=JSON.stringify(p.data.shop);p.onHide();p.onShow();h.render();assert.equal(JSON.stringify(p.data.shop),half);p.snackAction(stale);assert.equal(JSON.stringify(p.data.shop),half);
 snackDo(h,p,'remake');p.snackAction(stale);assert.equal(p.data.shop.phase,'editing');assert.equal(p.data.shop.consumed,0);
 const markup=readFileSync(join(root,'miniprogram/src/pages/family-snack-shop/family-snack-shop.wxml'),'utf8');assert.doesNotMatch(markup,/animationend|bindtouch|longpress/);assert.equal((markup.match(/catchtouch(start|move|end|cancel)=/g)??[]).length,8,'串和勺各四种手势，实际只挂当前物件');
 const css=readFileSync(join(root,'miniprogram/src/pages/family-snack-shop/family-snack-shop.wxss'),'utf8');assert.match(css,/prefers-reduced-motion/);assert.match(css,/snack-bite[^}]*forwards/);
 p.onUnload();
});

test('点心页旧渲染回调与退出失败不复活隐藏页，休息清作品且只主动操作推进',async()=>{
 const h=harness(),home=await h.page('home');home.onLoad();home.kids();home.confirmPlay();const p=await h.page('snack-shop');p.onLoad();p.onShow();
 p.onHide();h.render();assert.equal(p._renderedToken,0,'旧渲染完成不确认隐藏页面');p.onShow();h.render();
 snackDo(h,p,'add',{food:'apple'});snackDo(h,p,'make',{method:'skewer'});snackDo(h,p,'serve');
 let back,launch;h.wx.navigateBack=o=>{back=o;};h.wx.reLaunch=o=>{launch=o;};snackDo(h,p,'exit');assert.equal(p._visible,false);back.fail();launch.fail();assert.equal(p._visible,true);h.render();assert.equal(p.data.shop.phase,'served');
 const restored=p.data.snackToken;launch.fail();assert.equal(p.data.snackToken,restored,'重复旧失败不再恢复');p.onHide();launch.fail();assert.equal(p._visible,false);
 p.onShow();h.render();const state=h.storage.get('family-play:v1');state.budget={used:300000,active:null,restUntil:Date.now()+60000};h.storage.set('family-play:v1',state);p.clock();h.render();assert.equal(p.data.view,'rest');assert.equal(p.data.total,0);
 const before=JSON.stringify(p.data.shop);p.snackAction({currentTarget:{dataset:{action:'taste',snackToken:p.data.snackToken}}});assert.equal(JSON.stringify(p.data.shop),before);assert.equal(h.audios.length,0);
 p.onUnload();
});

test('点碗中具体水果只压这一份，半成品可恢复且最后一份前没有送出或吃完',async()=>{
 const h=harness(),home=await h.page('home');home.onLoad();home.kids();home.confirmPlay();const p=await h.page('snack-shop');p.onLoad();p.onShow();
 for(const food of ['strawberry','apple','strawberry'])snackDo(h,p,'add',{food});snackDo(h,p,'make',{method:'mash'});h.render();
 assert.equal(p.data.shop.phase,'making');assert.equal(p.data.makingPercent,0);assert.equal(p.data.makingColors.length,0);
 const whole=()=>templateElements(p,'snack-shop').filter(n=>n.name==='button'&&n.dataset.action==='press');
 const assertMaking=()=>{const tree=templateElements(p,'snack-shop');assert.ok(tree.some(n=>n.className==='snack-mash-bowl'));assert.ok(!tree.some(n=>n.dataset?.action==='serve'||n.dataset?.action==='taste'));assert.ok(!tree.some(n=>n.className==='snack-spoon'||n.className==='snack-finished'||n.className?.includes('snack-product ')));assert.doesNotMatch(tree.map(n=>n.text).join(''),/剩\d+口|吃完啦/);};
 assertMaking();assert.equal(whole().length,3);
 const oldApple=snackDo(h,p,'press',{index:1,food:'apple'});assert.deepEqual(Array.from(p.data.shop.pressedIndices),[1]);assert.deepEqual(Array.from(p.data.makingColors,c=>c.food),['apple']);
 p.snackAction(oldApple);assert.equal(p.data.shop.pressedIndices.length,1,'未渲染的重复旧苹果不能多压');h.render();p.snackAction(oldApple);assert.equal(p.data.shop.pressedIndices.length,1);
 assert.deepEqual(whole().map(n=>n.dataset.food),['strawberry','strawberry']);assert.deepEqual(whole().map(n=>n.dataset.index),[0,2]);assertMaking();
 assert.ok(templateElements(p,'snack-shop').some(n=>n.className?.includes('snack-mash-pulp')&&n.ariaLabel==='第2份苹果，已压好'));
 const half=JSON.stringify(p.data.shop);p.onHide();h.render();p.onShow();h.render();assert.equal(JSON.stringify(p.data.shop),half);assert.equal(p.data.cues[0].kind,'');assertMaking();
 const afterShow=p.data.snackToken;p.snackAction(oldApple);assert.equal(p.data.snackToken,afterShow);
 let back,launch;const navBack=h.wx.navigateBack,reLaunch=h.wx.reLaunch;h.wx.navigateBack=o=>{back=o;};h.wx.reLaunch=o=>{launch=o;};snackDo(h,p,'exit');back.fail();launch.fail();h.render();assert.equal(JSON.stringify(p.data.shop),half,'制作中两层退出均失败时恢复并保留已压份');h.wx.navigateBack=navBack;h.wx.reLaunch=reLaunch;
 snackDo(h,p,'press',{index:2,food:'strawberry'});h.render();assert.equal(p.data.shop.phase,'making');assert.equal(whole().length,1);assertMaking();
 snackDo(h,p,'press',{index:0,food:'strawberry'});h.render();assert.equal(p.data.shop.phase,'ready');assert.deepEqual(Array.from(p.data.shop.recipe),['strawberry','apple','strawberry']);assert.equal(p.data.fillPercent,100);
 assert.equal(whole().length,0);assert.ok(templateElements(p,'snack-shop').some(n=>n.dataset?.action==='serve'));
 snackDo(h,p,'serve');snackDo(h,p,'taste');h.render();assert.equal(p.data.remainingCount,2);
 snackDo(h,p,'remake');snackDo(h,p,'make',{method:'mash'});snackDo(h,p,'press',{index:0,food:'strawberry'});snackDo(h,p,'remake');assert.equal(p.data.shop.pressedIndices.length,0);assert.deepEqual(Array.from(p.data.shop.recipe),['strawberry','apple','strawberry']);
 snackDo(h,p,'make',{method:'skewer'});h.render();assert.equal(p.data.shop.phase,'ready');p.snackAction(oldApple);assert.equal(p.data.shop.phase,'ready');assert.equal(p.data.shop.pressedIndices.length,0);
 const css=readFileSync(join(root,'miniprogram/src/pages/family-snack-shop/family-snack-shop.wxss'),'utf8');assert.match(css,/snack-pulp\{/);assert.match(css,/snack-phase-making \.snack-arm/);assert.match(css,/prefers-reduced-motion/);
 assert.equal(h.audios.length,0);assert.equal(h.timers.size,1);p.onUnload();
});

test('点心花纹从压制保留到杯勺与两翼胡子，换压序能改变作品而不重排配料',async()=>{
 const h=harness(),home=await h.page('home');home.onLoad();home.kids();home.confirmPlay();const p=await h.page('snack-shop');p.onLoad();p.onShow();
 const nodes=()=>templateElements(p,'snack-shop');
 const region=cls=>nodes().find(n=>n.className?.split(' ').includes(cls));
 const bands=n=>n.children.filter(x=>x.className?.split(' ').includes('snack-pattern-band'));
 const foods=n=>bands(n).map(x=>x.className.match(/snack-band-(apple|strawberry)/)[1]);
 const pattern=['strawberry','apple','apple'];
 for(const food of ['apple','strawberry','apple'])snackDo(h,p,'add',{food});snackDo(h,p,'make',{method:'mash'});
 snackDo(h,p,'press',{index:1,food:'strawberry'});h.render();assert.deepEqual(foods(region('snack-mash-mixture')),['strawberry']);
 snackDo(h,p,'press',{index:0,food:'apple'});h.render();assert.deepEqual(foods(region('snack-mash-mixture')),['strawberry','apple']);
 snackDo(h,p,'press',{index:2,food:'apple'});h.render();
 assert.deepEqual(foods(region('snack-cup-content')),pattern);assert.equal(region('snack-moustache'),undefined);
 assert.match(p.data.objectLabel,/花纹从左到右：草莓籽纹、苹果圈纹、苹果圈纹/);
 snackDo(h,p,'serve');h.render();assert.equal(region('snack-moustache'),undefined,'未尝不能提前长胡子');
 for(let consumed=1;consumed<=3;consumed++){
  snackDo(h,p,'taste');h.render();assert.equal(p.data.moustacheSize,consumed);assert.equal(p.data.remainingCount,3-consumed);
  assert.deepEqual(foods(region('snack-cup-content')),pattern,'杯量下降而不删某种配料纹带');
  assert.deepEqual(foods(region('snack-contact-mash')),pattern,'轻点到嘴的接触影保完整混合花纹');
  const wings=region('snack-moustache').children.filter(n=>n.className?.includes('snack-moustache-wing'));assert.equal(wings.length,2);
  for(const wing of wings){assert.deepEqual(foods(wing),pattern,'两翼各自从左到右，不能镜像倒序');for(const band of bands(wing))assert.equal(band.children.filter(n=>n.className==='snack-pattern-mark').length,1);}
  assert.match(region('snack-rabbit').ariaLabel,/花纹小胡子，花纹从左到右：草莓籽纹、苹果圈纹、苹果圈纹/);
 }
 assert.equal(p.data.shop.phase,'finished');assert.match(p.data.objectLabel,/空杯/);assert.ok(region('snack-moustache'));
 snackDo(h,p,'remake');h.render();assert.equal(region('snack-moustache'),undefined);assert.deepEqual(Array.from(p.data.shop.recipe),['apple','strawberry','apple']);
 snackDo(h,p,'make',{method:'mash'});for(const [index,food]of ['apple','strawberry','apple'].entries())snackDo(h,p,'press',{index,food});h.render();
 assert.deepEqual(foods(region('snack-cup-content')),['apple','strawberry','apple']);assert.equal(p.data.moustacheSize,0);
 assert.equal(h.audios.length,0);assert.equal(h.timers.size,1);p.onUnload();
});

test('点心胡子后台保持静态，重做清除且未渲染与旧尝事件不能添回，休息清作品',async()=>{
 const h=harness(),home=await h.page('home');home.onLoad();home.kids();home.confirmPlay();const p=await h.page('snack-shop');p.onLoad();p.onShow();
 for(const food of ['apple','strawberry'])snackDo(h,p,'add',{food});snackDo(h,p,'make',{method:'mash'});snackDo(h,p,'press',{index:1,food:'strawberry'});snackDo(h,p,'press',{index:0,food:'apple'});snackDo(h,p,'serve');
 const oldTaste=snackDo(h,p,'taste'),state=JSON.stringify(p.data.shop);p.onHide();p.onShow();h.render();
 assert.equal(JSON.stringify(p.data.shop),state);assert.equal(p.data.moustacheSize,1);assert.equal(p.data.cues[0].kind,'');
 let tree=templateElements(p,'snack-shop');assert.ok(tree.some(n=>n.className==='snack-moustache snack-moustache-1'));assert.ok(!tree.some(n=>n.className==='snack-spoonful'));
 p.snackAction(oldTaste);assert.equal(JSON.stringify(p.data.shop),state);assert.equal(p.data.moustacheSize,1);
 snackDo(h,p,'remake');assert.equal(p.data.moustacheSize,0);assert.equal(p.data.patternLabel,'');
 const future=templateElements(p,'snack-shop').find(n=>n.dataset?.action==='make'&&n.dataset.method==='mash');p.snackAction({currentTarget:{dataset:future.dataset}});assert.equal(p.data.shop.phase,'editing','逻辑新按钮未渲染时仍拒绝');
 h.render();p.snackAction(oldTaste);assert.equal(p.data.moustacheSize,0);assert.equal(p.data.shop.phase,'editing');
 snackDo(h,p,'make',{method:'mash'});finishSnackMash(h,p);snackDo(h,p,'serve');snackDo(h,p,'taste');h.render();assert.equal(p.data.moustacheSize,1);
 const saved=h.storage.get('family-play:v1');saved.budget={used:300000,active:null,restUntil:Date.now()+60000};h.storage.set('family-play:v1',saved);p.clock();h.render();
 assert.equal(p.data.view,'rest');assert.equal(p.data.total,0);assert.equal(p.data.moustacheSize,0);assert.equal(p.data.patternLabel,'');assert.ok(!templateElements(p,'snack-shop').some(n=>n.className?.includes('snack-moustache')));
 const css=readFileSync(join(root,'miniprogram/src/pages/family-snack-shop/family-snack-shop.wxss'),'utf8');assert.match(css,/snack-band-apple>\.snack-pattern-mark\{[^}]*border:[^}]*solid/);assert.match(css,/snack-band-strawberry>\.snack-pattern-mark\{[^}]*box-shadow/);assert.match(css,/snack-cup-content\{[^}]*flex-direction:row/);assert.match(css,/prefers-reduced-motion:reduce/);
 assert.equal(h.audios.length,0);assert.equal(h.timers.size,1);p.onUnload();
});

async function preparedSnackDrag() {
 const h=harness(),home=await h.page('home');home.onLoad();home.kids();home.confirmPlay();const p=await h.page('snack-shop');p.onLoad();p.onShow();
 for(const food of ['strawberry','apple','strawberry'])snackDo(h,p,'add',{food});snackDo(h,p,'make',{method:'skewer'});snackDo(h,p,'serve');h.render();
 const queries=[];h.wx.createSelectorQuery=()=>{const selectors=[],q={select(s){selectors.push(s);return {boundingClientRect:()=>q};},exec(done){queries.push({selectors,done});}};return q;};
 const surface=()=>templateElements(p,'snack-shop').find(n=>n.className?.split(' ').includes('snack-drag-surface'));
 const event=(kind,x=150,y=330,id=1,extra={})=>{h.render();const n=surface();assert.ok(n);assert.equal(n.touchHandlers[kind],'drag'+kind[0].toUpperCase()+kind.slice(1));assert.equal(n.handler,undefined,'拖动面不能绑定tap消费');const point={identifier:id,clientX:x,clientY:y};return {currentTarget:{dataset:n.dataset},touches:kind==='end'||kind==='cancel'?[]:[point],changedTouches:[point],...extra};};
 const act=(kind,...args)=>{const e=event(kind,...args);p['drag'+kind[0].toUpperCase()+kind.slice(1)](e);return e;};
 const measure=()=>{h.render();const q=queries.shift();assert.ok(q);assert.deepEqual(q.selectors,['.snack-scene','.snack-drag-surface','.snack-on-stick','.snack-mouth-target']);const x=p.data.dragX,y=p.data.dragY;q.done([{left:0,top:0,width:400,height:500},{left:100+x,top:300+y,width:200,height:60},{left:120+x,top:310+y,width:40,height:40},{left:180,top:180,width:80,height:80}]);return q;};
 return {...h,p,queries,surface,event,act,measure};
}

test('举水果串左右上移驱动头眼手，外区松手停留，再从当前位置送到嘴边只吃首颗',async()=>{
 const h=await preparedSnackDrag(),{p}=h,token=p.data.snackToken,key=p.data.cues[0].key;
 h.act('start');h.measure();h.act('move',100,330);assert.equal(p.data.dragX,-50);assert.ok(p.data.followX<0);assert.equal(p.data.snackToken,token);assert.equal(p.data.cues[0].key,key);
 h.act('move',250,330);assert.equal(p.data.dragX,100);assert.ok(p.data.followX>0);h.act('move',150,180);assert.equal(p.data.dragY,-150);assert.ok(p.data.followY>0);
 let nodes=templateElements(p,'snack-shop');for(const cls of ['snack-head','snack-eye-left','snack-arm-left','snack-arm-right'])assert.match(nodes.find(n=>n.className?.split(' ').includes(cls)).style,/transform:/);assert.match(h.surface().style,/translate\(0px,-150px\)/);
 h.act('move',100,330);const old=h.act('end',100,330);h.render();assert.equal(p.data.dragX,-50);assert.equal(p.data.shop.consumed,0);assert.equal(p.data.dragging,false);assert.ok(p.data.snackToken>token);
 h.act('start',100,330);h.measure();const fresh=p._drag;p.dragEnd(old);p.dragCancel(old);assert.strictEqual(p._drag,fresh,'上一手势同id旧结束不能清新手势');
 h.act('move',230,220);assert.equal(p.data.dragX,80);h.act('end',230,220);h.render();assert.equal(p.data.shop.consumed,1);assert.equal(p.data.cues[0].bite,'🍓');assert.deepEqual(Array.from(p.data.remaining,x=>x.food),['apple','strawberry']);assert.equal(p.data.dragX,0);assert.equal(p.data.followX,0);
 assert.ok(templateElements(p,'snack-shop').some(n=>n.name==='button'&&n.className==='snack-taste'&&n.dataset.action==='taste'));
 snackDo(h,p,'taste');assert.equal(p.data.cues[0].bite,'🍎');snackDo(h,p,'taste');h.render();assert.equal(p.data.shop.phase,'finished');assert.equal(h.surface(),undefined);assert.match(p.data.objectLabel,/空签/);assert.equal(p.data.remaining.length,0);assert.equal(h.audios.length,0);assert.equal(h.timers.size,1);p.onUnload();
});

test('举串查询前松手、重复end、取消和多指不吃，旧查询与未来身份不能侵入后续手势',async()=>{
 const h=await preparedSnackDrag(),{p}=h;
 const start=h.act('start');h.render();const oldQuery=h.queries.shift();assert.ok(oldQuery);const oldEnd=h.act('end',230,220);assert.equal(p.data.shop.consumed,0);h.render();
 h.act('start');h.measure();const fresh=p._drag,token=p.data.snackToken;oldQuery.done([null,null,null,null]);p.dragStart(start);p.dragEnd(oldEnd);assert.strictEqual(p._drag,fresh);assert.equal(p.data.snackToken,token);
 h.act('cancel');assert.equal(p._drag,null);assert.equal(p.data.shop.consumed,0);assert.equal(p.data.dragX,0);
 h.act('start');h.measure();const multi=h.event('move');multi.touches.push({identifier:2,clientX:151,clientY:331});p.dragMove(multi);assert.equal(p._drag,null);assert.equal(p.data.shop.consumed,0);
 h.act('start');h.measure();h.act('move',230,220);const end=h.act('end',230,220);assert.equal(p.data.shop.consumed,1);p.dragEnd(end);h.render();p.dragEnd(end);assert.equal(p.data.shop.consumed,1);
 snackDo(h,p,'remake');snackDo(h,p,'make',{method:'skewer'});snackDo(h,p,'serve');const future=templateElements(p,'snack-shop').find(n=>n.className?.includes('snack-drag-surface'));p.dragStart({...start,currentTarget:{dataset:future.dataset}});assert.equal(p._drag,null,'setData未确认不能开始未来身份手势');h.render();p.dragEnd(end);assert.equal(p.data.shop.consumed,0);
 h.act('start');h.render();h.queries.shift().done([null,null,null,null]);assert.equal(p._drag,null);assert.equal(p.data.shop.consumed,0);snackDo(h,p,'taste');assert.equal(p.data.shop.consumed,1,'测量失败仍可轻点尝');p.onUnload();
});

test('举串后台和重做回手边，旧测量/取消零影响，休息清作品且不补吃',async()=>{
 const h=await preparedSnackDrag(),{p}=h;h.act('start');h.measure();h.act('move',100,330);h.act('end',100,330);assert.equal(p.data.dragX,-50);
 h.act('start',100,330);h.render();const query=h.queries.shift(),cancel=h.event('cancel',100,330),saved=JSON.stringify(p.data.shop);p.onHide();p.onShow();h.render();query.done([null,null,null,null]);p.dragCancel(cancel);assert.equal(JSON.stringify(p.data.shop),saved);assert.equal(p.data.dragX,0);assert.equal(p.data.followY,0);assert.equal(p.data.cues[0].kind,'');
 h.act('start');h.measure();h.act('move',230,220);snackDo(h,p,'remake');assert.equal(p._drag,null);assert.equal(p.data.dragX,0);assert.equal(p.data.shop.phase,'editing');assert.deepEqual(Array.from(p.data.shop.recipe),['strawberry','apple','strawberry']);
 snackDo(h,p,'make',{method:'skewer'});snackDo(h,p,'serve');h.act('start');h.measure();const end=h.event('end',230,220),state=h.storage.get('family-play:v1');state.budget={used:300000,active:null,restUntil:Date.now()+60000};h.storage.set('family-play:v1',state);p.dragEnd(end);h.render();assert.equal(p.data.view,'rest');assert.equal(p.data.total,0);assert.equal(p.data.dragX,0);assert.equal(p._drag,null);p.dragEnd(end);assert.equal(p.data.total,0);
 const css=readFileSync(join(root,'miniprogram/src/pages/family-snack-shop/family-snack-shop.wxss'),'utf8');assert.match(css,/snack-dragging \.snack-product\{animation:none\}/);assert.match(css,/prefers-reduced-motion:reduce/);
 const combined=readFileSync(join(root,'miniprogram/src/app.wxss'),'utf8')+'\n'+css,rules=[];
 for(const m of combined.matchAll(/([^{}]+)\{([^{}]*)\}/g)){const selector=m[1].trim();if(!['.family button','.snack-cup','.snack-page .snack-cup'].includes(selector))continue;const specificity=(selector.match(/\./g)||[]).length*100+(selector.endsWith('button')?1:0);for(const d of m[2].matchAll(/(?:^|;)\s*([\w-]+)\s*:\s*([^;]+)/g))rules.push({key:d[1],value:d[2],specificity,order:rules.length});}
 const effective={};for(const r of rules.sort((a,b)=>a.specificity-b.specificity||a.order-b.order))effective[r.key]=r.value;
 assert.equal(effective.border,'7rpx solid #a77b68','杯改成原生button后不能被全局button的border:0覆盖');assert.equal(effective['border-radius'],'12rpx 12rpx 32rpx 32rpx');p.onUnload();
});

const snackHas=(n,c)=>n.className?.split(' ').includes(c);
const snackFlatten=nodes=>nodes.flatMap(n=>[n,...snackFlatten(n.children)]);
const snackSnapshot=p=>JSON.stringify({shop:p.data.shop,dragX:p.data.dragX,dragY:p.data.dragY,followX:p.data.followX,followY:p.data.followY});

test('点心图卡可直接切三种物件说明，接触路径与松手前后及花纹均来自真实只读模板',async()=>{
 const h=await preparedSnackDrag(),{p}=h;snackDo(h,p,'remake');h.render();
 assert.equal(p.data.help,null);assert.ok(templateElements(p,'snack-shop').some(n=>n.dataset?.action==='add'));
 const before=snackSnapshot(p);snackDo(h,p,'help-open');h.render();assert.equal(p.data.help,'basics');
 const nodes=()=>templateElements(p,'snack-shop'),scene=c=>nodes().find(n=>snackHas(n,c));
 const panel=()=>nodes().find(n=>snackHas(n,'snack-help'));
 const illustration=c=>snackFlatten(scene(c).children);
 const fruits=c=>illustration(c).filter(n=>snackHas(n,'guide-fruit')).map(n=>n.className.match(/guide-food-(\w+)/)[1]);
 const patterns=n=>snackFlatten(n.children).filter(x=>snackHas(x,'snack-pattern-band')).map(x=>x.className.match(/snack-band-(\w+)/)[1]);
 function assertPanel(){
  const all=nodes(),controls=snackFlatten(panel().children).filter(n=>n.name==='button');
  assert.deepEqual(controls.map(n=>n.dataset.action),['help-tab','help-tab','help-tab','help-close']);
  assert.ok(controls.every(n=>n.handler==='helpAction'));assert.equal(all.filter(n=>n.name==='scroll-view').length,1);
  assert.equal(all.filter(n=>snackHas(n,'snack-scene')||snackHas(n,'snack-drag-surface')||snackHas(n,'snack-on-stick')||snackHas(n,'snack-mouth-target')).length,0);
  const scenes=all.filter(n=>snackHas(n,'guide-scene'));assert.equal(scenes.length,3);assert.ok(scenes.every(n=>n.ariaLabel.startsWith('图示：')&&n.children.find(x=>x.name==='view').attrs['aria-hidden']==='true'));
  for(const scene of scenes){const key=scene.className.split(' ').find(c=>c!=='guide-scene');assert.ok(key.startsWith('guide-scene-'));assert.equal(all.filter(n=>snackHas(n,key)).length,1,'场景语义类只匹配外框，不得把内部物件的定位高度施加到外框');}
  assert.equal(all.filter(n=>n.handler==='snackAction').length,1,'说明里只有顶部原返回能走业务入口');
  assert.equal(snackSnapshot(p),before);assert.equal(h.timers.size,1);assert.equal(h.audios.length,0);
 }
 assertPanel();assert.equal(illustration('guide-scene-place').filter(n=>snackHas(n,'guide-slot')).length,3);
 assert.equal(illustration('guide-scene-place').filter(n=>snackHas(n,'guide-contact')).length,1);
 assert.deepEqual(fruits('guide-scene-tools'),['apple','strawberry']);assert.deepEqual(fruits('guide-scene-send'),['apple','strawberry','apple','strawberry']);
 snackDo(h,p,'help-tab',{tab:'skewer'});h.render();assertPanel();
 assert.deepEqual(fruits('guide-scene-hold'),['apple','strawberry']);assert.deepEqual(fruits('guide-scene-move'),['apple','strawberry']);assert.deepEqual(fruits('guide-scene-release'),['strawberry']);
 assert.equal(illustration('guide-scene-hold').filter(n=>snackHas(n,'guide-contact')).length,1);assert.equal(illustration('guide-scene-move').filter(n=>snackHas(n,'guide-contact')).length,1);assert.equal(illustration('guide-scene-release').filter(n=>snackHas(n,'guide-contact')).length,0);
 assert.ok(illustration('guide-scene-release').find(n=>snackHas(n,'guide-released')));assert.ok(illustration('guide-scene-move').find(n=>snackHas(n,'guide-mouth-ring')));
 const css=readFileSync(join(root,'miniprogram/src/pages/family-snack-shop/family-snack-shop.wxss'),'utf8');
 const rule=c=>css.match(new RegExp('\\.'+c+'\\{([^}]+)\\}'))?.[1];
 const num=(c,key)=>Number(rule(c).match(new RegExp('(?:^|;)'+key+':(-?[\\d.]+)rpx'))[1]);
 const first={x:num('guide-aim','left')+num('guide-fruit','width')/2,y:num('guide-aim','top')+num('guide-fruit','height')/2};
 const ring={x:num('guide-mouth-ring','left'),y:num('guide-mouth-ring','top'),w:num('guide-mouth-ring','width'),h:num('guide-mouth-ring','height')};
 assert.ok(first.x>ring.x&&first.x<ring.x+ring.w&&first.y>ring.y&&first.y<ring.y+ring.h);
 const angle=Number(rule('guide-lift-path').match(/rotate\((-?[\d.]+)deg\)/)[1])*Math.PI/180;
 assert.ok(Math.hypot(num('guide-lift-path','left')+num('guide-lift-path','width')*Math.cos(angle)-first.x,num('guide-lift-path','top')+num('guide-lift-path','width')*Math.sin(angle)-first.y)<3,'路径终点落在第一颗水果中心');
 assert.equal(num('guide-grip','left')+num('guide-contact','left')+num('guide-contact','width')/2,32);assert.equal(num('guide-grip','top')+num('guide-contact','top')+num('guide-contact','height')/2,32);
 assert.match(rule('snack-help-page'),/height:100vh/);assert.match(rule('snack-help'),/min-height:0/);assert.match(rule('snack-help-scroll'),/height:0/);assert.match(rule('snack-help-footer'),/flex:none/);
 snackDo(h,p,'help-tab',{tab:'mash'});h.render();assertPanel();
 const examples=illustration('guide-scene-press').filter(n=>snackHas(n,'guide-press-example'));assert.equal(examples.length,2);
 assert.deepEqual(examples.map(patterns),[['strawberry'],['strawberry','apple']]);assert.ok(examples.every(n=>snackFlatten(n.children).some(x=>snackHas(x,'guide-contact'))));
 for(const c of ['guide-scene-cup-send','guide-scene-sip'])for(const n of illustration(c).filter(n=>snackHas(n,'snack-cup-content')))assert.deepEqual(patterns(n),['strawberry','apple']);
 assert.equal(illustration('guide-scene-sip').find(n=>snackHas(n,'snack-cup-content')).style,'height:50%');
 const wings=illustration('guide-scene-sip').filter(n=>snackHas(n,'snack-moustache-wing'));assert.equal(wings.length,2);assert.ok(wings.every(n=>JSON.stringify(patterns(n))==='["strawberry","apple"]'));
 const token=p.data.snackToken;snackDo(h,p,'help-tab',{tab:'mash'});assert.equal(p.data.snackToken,token,'同卡不能推进');
 p.helpAction({currentTarget:{dataset:{action:'help-tab',tab:'bad',snackToken:token}}});assert.equal(p.data.snackToken,token);
 snackDo(h,p,'help-close');h.render();assert.equal(p.data.help,null);assert.equal(snackSnapshot(p),before);p.onUnload();
});

test('点心五阶段可随时看图且逐字段保作品，隐藏关闭、两层退出失败和休息不复活说明',async()=>{
 const h=await preparedSnackDrag(),{p}=h;snackDo(h,p,'remake');
 const roundtrip=expected=>{const before=snackSnapshot(p);snackDo(h,p,'help-open');assert.equal(p.data.help,expected);for(const tab of ['mash','basics','skewer'])snackDo(h,p,'help-tab',{tab});snackDo(h,p,'help-close');assert.equal(snackSnapshot(p),before);assert.equal(p.data.cues[0].kind,'');assert.equal(h.timers.size,1);};
 roundtrip('basics');snackDo(h,p,'make',{method:'mash'});snackDo(h,p,'press',{index:1,food:'apple'});roundtrip('mash');
 finishSnackMash(h,p);roundtrip('mash');snackDo(h,p,'serve');snackDo(h,p,'taste');roundtrip('mash');snackDo(h,p,'taste');snackDo(h,p,'taste');assert.equal(p.data.shop.phase,'finished');roundtrip('mash');
 const before=JSON.stringify(p.data.shop);snackDo(h,p,'help-open');p.onHide();assert.equal(p.data.help,null);p.onShow();h.render();assert.equal(p.data.help,null);assert.equal(JSON.stringify(p.data.shop),before);assert.equal(p.data.cues[0].kind,'');
 snackDo(h,p,'help-open');let back,launch;h.wx.navigateBack=o=>{back=o;};h.wx.reLaunch=o=>{launch=o;};snackDo(h,p,'exit');back.fail();launch.fail();h.render();assert.equal(p.data.help,null);assert.equal(JSON.stringify(p.data.shop),before);
 snackDo(h,p,'help-open');const old=snackDo(h,p,'help-tab',{tab:'basics'}),state=h.storage.get('family-play:v1');state.budget={used:300000,active:null,restUntil:Date.now()+60000};h.storage.set('family-play:v1',state);h.timers.get(p._timer)();h.render();assert.equal(p.data.view,'rest');assert.equal(p.data.help,null);assert.equal(p.data.total,0);p.helpAction(old);assert.equal(p.data.help,null);assert.equal(templateElements(p,'snack-shop').filter(n=>n.dataset?.action==='help-open').length,0);p.onUnload();
});

test('点心说明拒绝半个手势与未来身份，保留停放坐标，旧查询与结束回调不侵入重开的图卡或新手势',async()=>{
 const h=await preparedSnackDrag(),{p}=h;
 h.render();const open={currentTarget:{dataset:templateElements(p,'snack-shop').find(n=>n.dataset?.action==='help-open').dataset}};
 const start=h.act('start'),oldEnd=h.event('end',230,220),oldCancel=h.event('cancel');
 assert.equal(templateElements(p,'snack-shop').find(n=>n.dataset?.action==='help-open').disabled,true);p.helpAction(open);assert.equal(p.data.help,null);h.measure();h.act('move',100,330);h.act('end',100,330);h.render();assert.equal(p.data.dragX,-50);
 const before=snackSnapshot(p),staleOpen=snackDo(h,p,'help-open');
 const future={currentTarget:{dataset:templateElements(p,'snack-shop').find(n=>n.dataset?.tab==='mash').dataset}};p.helpAction(future);assert.equal(p.data.help,'skewer','未渲染确认的未来控件不能切卡');h.render();
 for(const action of ['taste','remake','add','make','serve','press'])p.snackAction({currentTarget:{dataset:{action,snackToken:p.data.snackToken,food:'apple',index:1,method:'mash'}}});
 p.dragStart({...start,currentTarget:{dataset:{snackToken:p.data.snackToken}}});p.dragEnd(oldEnd);p.dragCancel(oldCancel);assert.equal(p._drag,null);assert.equal(snackSnapshot(p),before);
 const staleTab=snackDo(h,p,'help-tab',{tab:'basics'}),staleClose=snackDo(h,p,'help-close');h.render();p.helpAction(staleTab);p.helpAction(staleClose);p.helpAction(staleOpen);assert.equal(p.data.help,null);assert.equal(snackSnapshot(p),before);
 // A pending query from a canceled gesture cannot become a help illustration measurement.
 h.act('start');h.render();const query=h.queries.shift();assert.ok(query);h.act('cancel');snackDo(h,p,'help-open');h.render();query.done([{left:0,top:0,width:400,height:500},{left:100,top:300,width:200,height:60},{left:120,top:310,width:40,height:40},{left:180,top:180,width:80,height:80}]);p.dragEnd(oldEnd);assert.equal(p.data.help,'skewer');assert.equal(p.data.shop.consumed,0);
 snackDo(h,p,'help-close');h.act('start');h.measure();const active=p._drag;const snapshot=snackSnapshot(p);p.helpAction(staleClose);p.helpAction(staleTab);p.dragEnd(oldEnd);assert.strictEqual(p._drag,active);assert.equal(snackSnapshot(p),snapshot);p.onUnload();
});

async function preparedSnackScoop(total=3) {
 const h=await preparedSnackDrag(),{p}=h;snackDo(h,p,'remake');
 while(p.data.total>total)snackDo(h,p,'remove',{index:p.data.total-1,food:p.data.shop.recipe.at(-1)});
 snackDo(h,p,'make',{method:'mash'});
 for(const index of (total===3?[1,0,2]:Array.from({length:total},(_,i)=>total-1-i)))snackDo(h,p,'press',{index,food:p.data.shop.recipe[index]});
 snackDo(h,p,'serve');h.render();
 const dock=()=>100*(1-p.data.fillPercent/100);
 const surface=()=>templateElements(p,'snack-shop').find(n=>snackHas(n,'snack-scoop'));
 const event=(kind,x=230,y=360+dock(),id=1,extra={})=>{h.render();const n=surface();assert.ok(n);assert.equal(n.touchHandlers[kind],'drag'+kind[0].toUpperCase()+kind.slice(1));assert.equal(n.handler,undefined);const point={identifier:id,clientX:x,clientY:y};return {currentTarget:{dataset:n.dataset},touches:kind==='end'||kind==='cancel'?[]:[point],changedTouches:[point],...extra};};
 const act=(kind,...args)=>{const e=event(kind,...args);p['drag'+kind[0].toUpperCase()+kind.slice(1)](e);return e;};
 const geometry=()=>{const d=dock();return [{left:0,top:0,width:400,height:500},{left:180,top:300+d,width:100,height:80},{left:200,top:310+d,width:40,height:20},{left:180,top:180,width:80,height:80},{left:160,top:310+d,width:120,height:100*p.data.fillPercent/100}];};
 const measure=()=>{h.render();const q=h.queries.shift();assert.ok(q);assert.deepEqual(q.selectors,['.snack-scene','.snack-scoop','.snack-scoop-head','.snack-mouth-target','.snack-cup-content']);q.done(geometry());return q;};
 return {...h,dock,surface,event,act,geometry,measure};
}

test('亲手舀勺从杯到勺再到嘴，外放还杯，1到3口花纹和胡子严格对应实际消费',async()=>{
 for(const total of [1,2,3]){
  const h=await preparedSnackScoop(total),{p}=h,nodes=()=>templateElements(p,'snack-shop');
  const region=cls=>nodes().find(n=>snackHas(n,cls)),bands=n=>n.children.filter(n=>snackHas(n,'snack-pattern-band')).map(n=>n.className.match(/snack-band-(apple|strawberry)/)[1]);
  const pattern=Array.from(p.data.mashColors,b=>b.food),shop=p.data.shop,token=p.data.snackToken,key=p.data.cues[0].key;
  assert.equal(nodes().filter(n=>snackHas(n,'snack-spoon')).length,0,'只有独立空勺，不叠旧装饰勺');
  h.act('start');h.measure();const saved=JSON.stringify([...h.storage]);h.act('move',235,360+h.dock());assert.equal(p.data.scoopLoaded,false);assert.equal(p.data.cupDisplayPercent,100);
  h.act('move',300,360+h.dock());assert.equal(p.data.scoopLoaded,true);assert.strictEqual(p.data.shop,shop);assert.equal(p.data.moustacheSize,0);
  assert.equal(p.data.snackToken,token);assert.equal(p.data.cues[0].key,key);assert.equal(JSON.stringify([...h.storage]),saved,'移动不写预算或存储');
  assert.ok(Math.abs(p.data.cupDisplayPercent-(total-1)/total*100)<1e-10);assert.deepEqual(bands(region('snack-scoop-fill')),pattern);
  assert.match(h.surface().ariaLabel,new RegExp('勺里1口，共剩'+total+'口'));assert.equal(region('snack-cup').disabled,true);
  const taste={currentTarget:{dataset:region('snack-cup').dataset}};p.snackAction(taste);assert.strictEqual(p.data.shop,shop,'活动手势杯入口不能提前吃');
  p.helpAction({currentTarget:{dataset:{action:'help-open',snackToken:p.data.snackToken}}});assert.equal(p.data.help,null);
  h.act('move');assert.equal(p.data.scoopLoaded,true,'回杯内不重复装也不丢当前口');
  const outside=h.act('end',300,360+h.dock());h.render();assert.equal(p.data.shop.consumed,0);assert.equal(p.data.scoopLoaded,false);assert.equal(p.data.cupDisplayPercent,100);assert.equal(p.data.dragX,0);
  assert.ok(p.data.snackToken>token);p.dragEnd(outside);assert.equal(p.data.shop.consumed,0);
  for(let consumed=1;consumed<=total;consumed++){
   const before=p.data.shop;h.act('start');h.measure();const end=h.act('end',230,260);h.render();
   assert.equal(p.data.shop.consumed,consumed);assert.notStrictEqual(p.data.shop,before);assert.equal(p.data.cues[0].kind,'feed');assert.equal(p.data.moustacheSize,consumed);assert.equal(p.data.scoopLoaded,false);
   assert.equal(p.data.cupDisplayPercent,p.data.fillPercent);assert.deepEqual(bands(region('snack-cup-content')),pattern);p.dragEnd(end);assert.equal(p.data.shop.consumed,consumed);
   for(const wing of nodes().filter(n=>snackHas(n,'snack-moustache-wing')))assert.deepEqual(bands(wing),pattern);
  }
  assert.equal(p.data.shop.phase,'finished');assert.equal(h.surface(),undefined);assert.match(p.data.objectLabel,/空杯/);assert.equal(nodes().filter(n=>snackHas(n,'snack-spoon')).length,0,'杯空后不重新出现装饰勺');assert.equal(h.timers.size,1);assert.equal(h.audios.length,0);p.onUnload();
 }
});

test('舀勺的未完成测量、取消多指和旧查询不消费，结束坐标优先且轻点后仍能拿勺',async()=>{
 const h=await preparedSnackScoop(),{p}=h,unchanged=()=>{assert.equal(p.data.shop.consumed,0);assert.equal(p.data.scoopLoaded,false);assert.equal(p.data.cupDisplayPercent,100);assert.equal(p._drag,null);};
 h.act('start');h.render();const query=h.queries.shift(),early=h.act('end',230,260);unchanged();query.done(h.geometry());p.dragEnd(early);unchanged();
 h.act('start');h.measure();h.act('move',230,260);assert.equal(p.data.scoopLoaded,true);h.act('cancel');unchanged();
 h.act('start');h.measure();h.act('move',230,260);h.act('move',230,260,1,{touches:[{identifier:1,clientX:230,clientY:260},{identifier:2,clientX:240,clientY:260}]});unchanged();
 h.act('start');h.measure();h.act('end',230,260,2);unchanged();
 h.act('start');h.measure();h.act('move',NaN,260);unchanged();
 h.act('start');h.render();const old=h.queries.shift();h.act('cancel');h.act('start');h.measure();const current=p._drag,token=p.data.snackToken;old.done(h.geometry());p.dragEnd(early);assert.strictEqual(p._drag,current);assert.equal(p.data.snackToken,token);h.act('cancel');unchanged();
 h.act('start');h.render();const invalid=h.queries.shift(),bad=h.geometry();bad[4]=null;invalid.done(bad);unchanged();
 h.act('start');h.measure();h.act('move',230,260);h.act('end',300,360);unchanged();
 snackDo(h,p,'taste');h.render();assert.equal(p.data.shop.consumed,1);assert.ok(h.surface(),'轻点后的有限动画不移除可再拿的勺');assert.equal(templateElements(p,'snack-shop').filter(n=>snackHas(n,'snack-spoon')).length,0);
 h.act('start');h.measure();assert.equal(p.data.scoopLoaded,false);h.act('end',230,260);assert.equal(p.data.shop.consumed,2);assert.equal(h.timers.size,1);assert.equal(h.audios.length,0);p.onUnload();
});

test('已舀起的一口后台还杯，重做或休息清临时物件，旧勺事件和未来渲染身份不生效',async()=>{
 const h=await preparedSnackScoop(),{p}=h;
 h.act('start');h.measure();h.act('move',230,260);const oldEnd=h.event('end',230,260),before=JSON.stringify(p.data.shop);assert.equal(p.data.scoopLoaded,true);
 p.onHide();assert.equal(p.data.scoopLoaded,false);assert.equal(p.data.cupDisplayPercent,100);p.onShow();h.render();p.dragEnd(oldEnd);assert.equal(JSON.stringify(p.data.shop),before);assert.equal(p.data.scoopLoaded,false);
 h.act('start');h.measure();h.act('move',230,260);snackDo(h,p,'remake');assert.equal(p.data.shop.phase,'editing');assert.equal(p.data.scoopLoaded,false);assert.equal(p._drag,null);
 snackDo(h,p,'make',{method:'mash'});finishSnackMash(h,p);snackDo(h,p,'serve');
 const future=templateElements(p,'snack-shop').find(n=>snackHas(n,'snack-scoop'));p.dragStart({...oldEnd,touches:[{identifier:1,clientX:230,clientY:360}],currentTarget:{dataset:future.dataset}});assert.equal(p._drag,null,'未setData确认的未来身份拒绝');h.render();
 h.act('start');h.measure();h.act('move',230,260);const end=h.event('end',230,260),state=h.storage.get('family-play:v1');state.budget={used:300000,active:null,restUntil:Date.now()+60000};h.storage.set('family-play:v1',state);p.dragEnd(end);h.render();
 assert.equal(p.data.view,'rest');assert.equal(p.data.total,0);assert.equal(p.data.scoopLoaded,false);assert.equal(p._drag,null);p.dragEnd(end);assert.equal(p.data.total,0);assert.equal(h.surface(),undefined);p.onUnload();
});

function snackSound(h,p){h.render();const n=templateElements(p,'snack-shop').find(n=>n.handler==='soundAction');assert.ok(n&&!n.disabled);const e={currentTarget:{dataset:n.dataset}};p.soundAction(e);return e;}

test('点心短音默认关闭且开关不试音，实际两果压制含末份才响对应音，旧控件不重播',async()=>{
 const h=await preparedSnackScoop(),{p}=h;assert.equal(p.data.soundEnabled,false);assert.equal(h.audios.length,0);
 const token=p.data.snackToken,off=snackSound(h,p);assert.equal(p.data.snackToken,token);assert.equal(h.audios.length,0);assert.equal(p.data.soundEnabled,true);p.soundAction(off);assert.equal(p.data.soundEnabled,true,'旧enabled不能重复翻转');
 snackDo(h,p,'remake');snackDo(h,p,'make',{method:'mash'});assert.equal(h.audios.length,0);
 const first=snackDo(h,p,'press',{index:1,food:'apple'});assert.match(h.audios.at(-1).src,/snack-audio\/a.wav$/);assert.equal(h.audios.at(-1).plays,1);
 p.snackAction(first);assert.equal(h.audios.length,1);snackDo(h,p,'press',{index:0,food:'strawberry'});assert.match(h.audios.at(-1).src,/snack-audio\/s.wav$/);
 snackDo(h,p,'press',{index:2,food:'strawberry'});assert.equal(p.data.shop.phase,'ready');assert.equal(h.audios.length,3);assert.match(h.audios.at(-1).src,/snack-audio\/s.wav$/,'最后一份也按实际food');
 assert.equal(h.audios.filter(a=>!a.destroyed).length,1);assert.ok(h.audios.every(a=>!a.autoplay&&!a.loop&&a.obeyMuteSwitch));assert.equal(h.audioOptions.length,3);assert.ok(h.audioOptions.every(o=>o.obeyMuteSwitch));
 snackDo(h,p,'serve');assert.ok(h.audios.every(a=>a.destroyed));const count=h.audios.length;snackDo(h,p,'help-open');assert.equal(templateElements(p,'snack-shop').filter(n=>n.handler==='soundAction').length,0);snackDo(h,p,'help-close');p.onHide();p.onShow();h.render();assert.equal(h.audios.length,count,'说明/恢复不续播');assert.equal(h.timers.size,1);p.onUnload();assert.equal(h.interruptions.size,0);
});

test('四种尝入口只在消费一口时发短音，满勺静音切换保会话，外放取消和移动无声',async()=>{
 for(const kind of ['cup','scoop','skewer-tap','skewer-drag']){
  const h=kind.startsWith('skewer')?await preparedSnackDrag():await preparedSnackScoop(),{p}=h;snackSound(h,p);assert.equal(h.audios.length,0);
  if(kind==='scoop'){
   h.act('start');h.measure();h.act('move',230,260);const g=p._drag,snapshot=snackSnapshot(p),token=p.data.snackToken;assert.equal(p.data.scoopLoaded,true);assert.equal(h.audios.length,0);
   snackSound(h,p);assert.strictEqual(p._drag,g);assert.equal(snackSnapshot(p),snapshot);assert.equal(p.data.snackToken,token);snackSound(h,p);assert.strictEqual(p._drag,g);assert.equal(h.audios.length,0);
   h.act('end',300,360);assert.equal(p.data.shop.consumed,0);assert.equal(h.audios.length,0);h.act('start');h.measure();h.act('cancel');assert.equal(h.audios.length,0);
   h.act('start');h.measure();h.act('end',230,260);
  }else if(kind==='skewer-drag'){h.act('start');h.measure();h.act('end',230,220);}else snackDo(h,p,'taste');
  assert.equal(p.data.shop.consumed,1,kind);assert.equal(p.data.cues[0].reaction.key,kind.startsWith('skewer')?'s':'ass');assert.equal(p.data.cues[0].contact,kind==='cup'?'mash':kind==='skewer-tap'?'skewer':'');assert.equal(templateElements(p,'snack-shop').filter(n=>snackHas(n,'snack-contact-shadow')).length,kind==='cup'||kind==='skewer-tap'?1:0);assert.equal(h.audios.length,1,kind);assert.equal(h.audios[0].src,'/assets/snack-audio/'+(kind.startsWith('skewer')?'s':'ass')+'.wav');assert.equal(h.audios[0].plays,1);
  const stale=h.audios[0].error,option=h.audioOptions[0].fail,interruption=[...h.interruptions][0];snackDo(h,p,'taste');const live=h.audios.at(-1);stale();option();interruption();assert.equal(live.destroyed,false,'前一音回调不能停当前音');
  snackSound(h,p);assert.ok(h.audios.every(a=>a.destroyed));assert.equal(p.data.shop.consumed,2);assert.equal(h.timers.size,1);p.onUnload();
 }
});

test('短音偏好沿用且保存失败诚实提示，同步设置或原生异常不回滚已吃的一口',async()=>{
 const h=await preparedSnackScoop(),{p}=h;h.faults.save=true;snackSound(h,p);assert.equal(p.data.soundEnabled,true);assert.match(p.data.soundMessage,/本次.*下次/);assert.equal(h.audios.length,0);h.faults.save=false;
 snackDo(h,p,'taste');assert.equal(h.audios.length,1);p.onHide();const saved=h.storage.get('family-play:v1');saved.soundEnabled=true;h.storage.set('family-play:v1',saved);p.onShow();h.render();assert.equal(p.data.soundEnabled,true);assert.equal(h.audios.length,1);p.onUnload();
 for(const fault of ['option','factory','onError','play','stop','destroy','listener']){
  const t=await preparedSnackScoop(),q=t.p;snackSound(t,q);const create=t.wx.createInnerAudioContext,listen=t.wx.onAudioInterruptionBegin;
  if(fault==='option')t.faults.audioOption=true;
  else if(fault==='factory')t.faults.audio=true;
  else if(fault==='listener')t.wx.onAudioInterruptionBegin=()=>{throw Error('Listener');};
  else t.wx.createInnerAudioContext=()=>{const a=create();a[fault]=()=>{a.error?.();throw Error(fault);};return a;};
  assert.doesNotThrow(()=>snackDo(t,q,'taste'));assert.equal(q.data.shop.consumed,1);
  if(fault==='option')assert.equal(t.audios.length,0,'同步option失败不调用工厂');
  t.faults.audioOption=false;t.faults.audio=false;t.wx.createInnerAudioContext=create;t.wx.onAudioInterruptionBegin=listen;
  assert.doesNotThrow(()=>snackDo(t,q,'taste'));assert.equal(q.data.shop.consumed,2);
  assert.equal(t.audios.at(-1).plays,1,'旧清理异常不逃出handler，下一次合法主动操作仍可重试');
  assert.doesNotThrow(()=>q.onUnload());assert.equal(t.interruptions.size,0);
 }
});

test('短音工厂重入隐藏、当前中断和旧失败不改作品，过期与未来开关不触预算',async()=>{
 const h=await preparedSnackScoop(),{p}=h;snackSound(h,p);const create=h.wx.createInnerAudioContext;h.wx.createInnerAudioContext=()=>{const a=create();p.onHide();return a;};
 snackDo(h,p,'taste');assert.equal(p.data.shop.consumed,1);assert.equal(h.audios[0].plays,0);assert.equal(h.audios[0].destroyed,true);h.wx.createInnerAudioContext=create;p.onShow();h.render();
 snackDo(h,p,'taste');const snapshot=JSON.stringify(p.data.shop),interrupt=[...h.interruptions][0];interrupt();assert.equal(JSON.stringify(p.data.shop),snapshot);assert.match(p.data.soundMessage,/中断/);assert.ok(h.audios.every(a=>a.destroyed));
 const old=snackSound(h,p);p.onHide();p.onShow();const future=templateElements(p,'snack-shop').find(n=>n.handler==='soundAction'),saved=JSON.stringify([...h.storage]);p.soundAction({currentTarget:{dataset:future.dataset}});p.soundAction(old);assert.equal(p.data.soundEnabled,false);assert.equal(JSON.stringify([...h.storage]),saved,'未render或过期控件在clock前拒绝');h.render();p.onUnload();
});

test('点心实际制作顺序成为单颗或整勺的声画，重做改压序同时改变花纹与乐句',async()=>{
 const h=harness(),home=await h.page('home');home.onLoad();home.kids();home.confirmPlay();const p=await h.page('snack-shop');p.onLoad();p.onShow();
 for(const food of ['apple','strawberry','apple'])snackDo(h,p,'add',{food});snackSound(h,p);snackDo(h,p,'make',{method:'skewer'});snackDo(h,p,'serve');
 for(const [i,key] of ['a','s','a'].entries()){
  const old=snackDo(h,p,'taste');assert.equal(p.data.cues[0].reaction.key,key);assert.equal(p.data.cues[0].reaction.durationMs,320);assert.equal(p.data.cues[0].contact,'skewer');assert.equal(p.data.reactionPose,key==='a'?'apple':'strawberry');
  assert.equal(p.data.remainingCount,2-i);assert.equal(h.audios.at(-1).src,`/assets/snack-audio/${key}.wav`);assert.equal(h.audios.filter(a=>!a.destroyed).length,1);
  p.snackAction(old);assert.equal(p.data.shop.consumed,i+1);h.render();p.snackAction(old);assert.equal(p.data.shop.consumed,i+1);
 }
 for(const [order,key] of [[[1,0,2],'saa'],[[0,1,2],'asa']]){
  snackDo(h,p,'remake');assert.equal(p.data.reactionPose,'neutral');assert.equal(p.data.cues[0].reaction,null);snackDo(h,p,'make',{method:'mash'});
  for(const index of order){snackDo(h,p,'press',{index,food:p.data.shop.recipe[index]});assert.equal(h.audios.at(-1).src,`/assets/snack-audio/${p.data.shop.recipe[index]==='apple'?'a':'s'}.wav`);}
  snackDo(h,p,'serve');const pattern=Array.from(p.data.mashColors,b=>b.food);
  for(let consumed=1;consumed<=3;consumed++){
   snackDo(h,p,'taste');h.render();const cue=p.data.cues[0];assert.equal(cue.reaction.key,key);assert.equal(cue.reaction.durationMs,960);assert.deepEqual(Array.from(cue.reaction.foods),pattern);assert.equal(p.data.moustacheSize,consumed);assert.equal(p.data.remainingCount,3-consumed);
   assert.equal(h.audios.at(-1).src,`/assets/snack-audio/${key}.wav`);assert.match(cue.leftStyle,/animation-delay:0ms,320ms,640ms;/);assert.match(cue.leftStyle,/animation-fill-mode:none,none,forwards;/);
   const nodes=templateElements(p,'snack-shop');assert.equal(nodes.filter(n=>snackHas(n,'snack-contact-shadow')).length,1);assert.equal(nodes.filter(n=>snackHas(n,'snack-bite')||snackHas(n,'snack-spoonful')||snackHas(n,'snack-spoon')).length,0,'嘴边影替代二次飞入，不叠装饰勺');
   const bands=nodes.filter(n=>snackHas(n,'snack-moustache-wing'));assert.equal(bands.length,2);for(const wing of bands)assert.deepEqual(wing.children.filter(n=>snackHas(n,'snack-pattern-band')).map(n=>n.className.match(/snack-band-(apple|strawberry)/)[1]),pattern);
  }
 }
 assert.equal(h.timers.size,1);p.onUnload();assert.equal(h.timers.size,0);
});

test('点心三颗相同水果仍演三拍，身体内层和耳颊承载表演而不改变手势测量节点',async()=>{
 const h=harness(),home=await h.page('home');home.onLoad();home.kids();home.confirmPlay();const p=await h.page('snack-shop');p.onLoad();p.onShow();
 for(let i=0;i<3;i++)snackDo(h,p,'add',{food:'apple'});snackDo(h,p,'make',{method:'mash'});finishSnackMash(h,p);snackDo(h,p,'serve');snackDo(h,p,'taste');h.render();
 assert.equal(p.data.cues[0].reaction.key,'aaa');const nodes=templateElements(p,'snack-shop'),animated=nodes.filter(n=>n.style?.includes('animation-name:'));
 assert.equal(animated.length,5);assert.ok(animated.every(n=>snackHas(n,'snack-reaction-ear')||snackHas(n,'snack-reaction-cheek')||snackHas(n,'snack-body-ink')));assert.ok(animated.every(n=>n.style.includes('320ms,320ms,320ms')&&n.style.includes('0ms,320ms,640ms')));
 for(const cls of ['snack-scene','snack-head','snack-eye-left','snack-arm-left','snack-mouth-target','snack-scoop','snack-scoop-head','snack-cup-content'])assert.ok(nodes.filter(n=>snackHas(n,cls)).every(n=>!n.style?.includes('animation-name:')),cls+'不承载表演动画');
 const cssSource=readFileSync(join(root,'miniprogram/src/pages/family-snack-shop/family-snack-shop.wxss'),'utf8');
 // Resolve class/descendant animation rules on the actual rendered ancestry, outside reduced-motion media.
 let ordinary='',cursor=0;for(const media of cssSource.matchAll(/@media[^{}]*\{/g)){if(media.index<cursor)continue;ordinary+=cssSource.slice(cursor,media.index);let end=media.index+media[0].length,depth=1;for(;depth&&end<cssSource.length;end++){if(cssSource[end]==='{')depth++;else if(cssSource[end]==='}')depth--;}cursor=end;}ordinary+=cssSource.slice(cursor);
 const rules=[...ordinary.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(m=>m[1].split(',').map(selector=>({selector:selector.trim(),body:m[2]}))).filter(r=>!/[>@:%+~\[]/.test(r.selector));
 const rootNode=nodes.find(n=>snackHas(n,'snack-page'));
 const ancestry=(node,target,chain=[])=>node===target?[...chain,node]:node.children.map(child=>ancestry(child,target,[...chain,node])).find(Boolean);
 const matches=(selector,chain)=>{const parts=selector.split(/\s+/),match=(part,n)=>{const tag=part.match(/^[a-z][\w-]*/)?.[0];return(!tag||tag===n.name)&&[...part.matchAll(/\.([\w-]+)/g)].every(m=>snackHas(n,m[1]));};let i=chain.length-1;if(!match(parts.pop(),chain[i--]))return false;for(const part of parts.reverse()){while(i>=0&&!match(part,chain[i]))i--;if(i<0)return false;i--;}return true;};
 for(const cls of ['snack-scene','snack-head','snack-eye-left','snack-arm-left','snack-mouth-target','snack-scoop','snack-scoop-head','snack-cup-content'])for(const node of nodes.filter(n=>snackHas(n,cls)))for(const rule of rules.filter(r=>matches(r.selector,ancestry(rootNode,node))))for(const animation of rule.body.matchAll(/(?:^|;)\s*animation(?:-name)?\s*:\s*([^;]+)/g))assert.match(animation[1],/^none(?:\s|!|$)/,cls+'不能被'+rule.selector+'自动移动');
 const css=readFileSync(join(root,'miniprogram/src/pages/family-snack-shop/family-snack-shop.wxss'),'utf8');assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.snack-reaction-ear,\.snack-reaction-cheek,\.snack-body-ink\{animation:none!important\}\.snack-contact-shadow\{display:none\}\}/);assert.match(css,/snack-pose-apple \.snack-ear-left\{transform:rotate\(-3deg\)/);assert.match(css,/snack-pose-strawberry \.snack-ear-left\{transform:rotate\(-34deg\)/);
 for(const tab of ['skewer','mash']){snackDo(h,p,'help-open');if(p.data.help!==tab)snackDo(h,p,'help-tab',{tab});assert.equal(templateElements(p,'snack-shop').filter(n=>snackHas(n,'snack-guide-rabbit')).length,2);snackDo(h,p,'help-close');}
 assert.equal(h.timers.size,1);p.onUnload();
});

test('点心表演可立刻拿勺或下一口，帮助后台恢复只保静态末态，休息清空且旧声画不重演',async()=>{
 const h=await preparedSnackScoop(),{p}=h;snackSound(h,p);snackDo(h,p,'taste');h.render();assert.equal(p.data.cues[0].reaction.key,'ass');const oldAudio=h.audios.at(-1),oldError=oldAudio.error,oldOption=h.audioOptions.at(-1).fail,oldInterruption=[...h.interruptions][0],token=p.data.snackToken,key=p.data.cues[0].key;
 h.act('start');assert.equal(p.data.snackToken,token);assert.equal(p.data.cues[0].key,key);assert.equal(p.data.cues[0].reaction,null);assert.equal(p.data.cues[0].contact,'');assert.equal(p.data.reactionPose,'strawberry');assert.ok(oldAudio.destroyed);h.measure();h.act('cancel');
 snackDo(h,p,'taste');const live=h.audios.at(-1);oldError();oldOption();oldInterruption();assert.equal(live.destroyed,false);assert.equal(p.data.shop.consumed,2);const snapshot=JSON.stringify(p.data.shop),count=h.audios.length;
 snackDo(h,p,'help-open');assert.equal(p.data.cues[0].reaction,null);assert.equal(p.data.reactionPose,'strawberry');assert.ok(live.destroyed);snackDo(h,p,'help-close');assert.equal(JSON.stringify(p.data.shop),snapshot);assert.equal(h.audios.length,count);assert.equal(p.data.cues[0].reaction,null);
 p.onHide();p.onShow();h.render();assert.equal(JSON.stringify(p.data.shop),snapshot);assert.equal(p.data.reactionPose,'strawberry');assert.equal(p.data.cues[0].reaction,null);assert.equal(h.audios.length,count);
 snackDo(h,p,'taste');assert.equal(p.data.shop.phase,'finished');assert.equal(p.data.cues[0].reaction.key,'ass');const saved=h.storage.get('family-play:v1');saved.budget={used:300000,active:null,restUntil:Date.now()+60000};h.storage.set('family-play:v1',saved);p.clock();h.render();assert.equal(p.data.view,'rest');assert.equal(p.data.reactionPose,'neutral');assert.equal(p.data.cues[0].reaction,null);assert.ok(h.audios.every(a=>a.destroyed));assert.equal(h.timers.size,1);p.onUnload();
});

test('动作火车暂停或到站可直接改第一组任一节，保整列与先选者后主动从头播放',async()=>{
 const original=Date.now;Date.now=()=>2000000;
 try{for(const phase of ['paused','finished'])for(const length of [2,3])for(const leader of ['adult','child'])for(let index=0;index<length;index++){
  const h=harness(),home=await h.page('home');home.onLoad();home.kids();home.confirmPlay();const p=await h.page('team');p.onLoad({activity:'motion'});p.onShow();
  if(length===3)motionDo(p,'length',{value:3});if(leader==='child')motionDo(p,'swap');const moves=['wave','clap','palms'].slice(0,length);for(const move of moves)motionDo(p,'pick',{move});
  motionDo(p,'sound');motionDo(p,'play');const oldTick=h.timers.get(p._motionTimer);if(phase==='paused'){oldTick();motionDo(p,'pause');}else for(let i=0;i<length*2;i++)oldTick();assert.equal(p.data.motion.phase,phase);
  const nodes=()=>templateElements(p,'team'),buttons=()=>visibleTeamButtons(p);assert.equal(buttons().filter(b=>b.dataset.action==='slot').length,length);assert.equal(nodes().filter(n=>n.className?.split(' ').includes('slot-selected')).length,0);
  const oldSlot={currentTarget:{dataset:buttons().find(b=>b.dataset.action==='slot'&&b.dataset.index===index).dataset}},snapshot=JSON.stringify(p.data.motion),token=p.data.motionToken;
  for(const bad of [-1,length,NaN,Infinity,'01','1.0',undefined]){p.motionAction(motionEvent(p,{action:'slot',index:bad}));assert.equal(JSON.stringify(p.data.motion),snapshot);assert.equal(p.data.motionToken,token);}
  const audioCount=h.audios.length;motionDo(p,'slot',{index});assert.equal(p.data.motion.phase,'edit');assert.equal(p.data.motion.slot,index);assert.equal(p.data.motion.cursor,-1);assert.equal(p.data.motion.leader,leader);assert.deepEqual(Array.from(p.data.motion.moves),moves);assert.equal(p._motionTimer,null);assert.equal(h.audios.length,audioCount);assert.ok(h.audios.every(a=>a.destroyed));
  assert.equal(nodes().filter(n=>n.className?.split(' ').includes('motion-work-group')).length,2);assert.equal(nodes().filter(n=>n.className?.split(' ').includes('slot-selected')).length,1);assert.equal(nodes().filter(n=>n.className?.split(' ').includes('motion-car-mark')&&n.text==='正在改').length,1);assert.equal(nodes().filter(n=>n.className?.split(' ').includes('motion-car')).length,length);assert.ok(nodes().filter(n=>n.className?.split(' ').includes('motion-car')).every(n=>!n.handler));
  const altered=moves[index]==='palms'?'wave':'palms';motionDo(p,'pick',{move:altered});const expected=moves.map((move,i)=>i===index?altered:move);assert.equal(p.data.motionStage.pose,altered);assert.equal(p.data.motion.slot,index);assert.deepEqual(Array.from(p.data.motion.moves),expected);
  p.motionAction(oldSlot);oldTick();assert.deepEqual(Array.from(p.data.motion.moves),expected);assert.equal(p.data.motion.phase,'edit');assert.equal(h.audios.length,audioCount);
  motionDo(p,'play');const tick=h.timers.get(p._motionTimer);for(let pos=0;pos<length*2;pos++){assert.equal(p.data.motion.cursor,pos);assert.equal(p.data.motionCurrent.id,expected[pos%length]);assert.equal(p.data.motionStage.pose,expected[pos%length]);tick();}assert.equal(p.data.motion.phase,'finished');assert.deepEqual(h.storage.get('family-play:v1').stickers,[]);p.onUnload();assert.equal(h.timers.size,0);
 }}finally{Date.now=original;}
});

test('动作车厢快捷编辑不侵入挑战或示范确认，跳过仍留问号，只有明确退出后才能改',async()=>{
 const h=harness(),home=await h.page('home');home.onLoad();home.kids();home.confirmPlay();const p=await h.page('team');p.onLoad({activity:'motion'});p.onShow();motionDo(p,'length',{value:3});const moves=['wave','clap','palms'];for(const move of moves)motionDo(p,'pick',{move});
 const blocked=()=>{const before=JSON.stringify(p.data.motion),token=p.data.motionToken;assert.equal(visibleTeamButtons(p).filter(b=>b.dataset.action==='slot').length,0);for(let i=0;i<3;i++)p.motionAction(motionEvent(p,{action:'slot',index:i}));assert.equal(JSON.stringify(p.data.motion),before);assert.equal(p.data.motionToken,token);};
 for(const result of ['skipped','right'])for(let gap=0;gap<3;gap++){
  motionDo(p,'challenge');assert.equal(p.data.motion.challenge.gap,gap);blocked();assert.equal(p.data.motionStage.pose,'neutral');motionDo(p,'answer',{move:moves.find(m=>m!==moves[gap])});blocked();motionDo(p,'hint');blocked();
  const old=motionEvent(p,{action:'answer',move:moves[gap]});if(result==='right')motionDo(p,'answer',{move:moves[gap]});else motionDo(p,'skip');blocked();assert.equal(p.data.motionStage.pose,result==='right'?moves[gap]:'neutral');assert.equal(p.data.motionGroups[1].beats[gap].move,result==='right'?moves[gap]:null);
  motionDo(p,'edit');assert.equal(p.data.motion.phase,'edit');assert.equal(p.data.motion.challenge,null);p.motionAction(old);assert.equal(p.data.motion.phase,'edit');assert.deepEqual(Array.from(p.data.motion.moves),moves);
 }
 motionDo(p,'demo');blocked();motionDo(p,'close-demo');motionDo(p,'confirm');blocked();assert.deepEqual(h.storage.get('family-play:v1').stickers,[]);p.onUnload();
});

test('动作车厢同代后台保暂停作品，直接编辑后再后台仍保所改位置且不自动播放',async()=>{
 const h=harness(),home=await h.page('home');home.onLoad();home.kids();home.confirmPlay();const p=await h.page('team');p.onLoad({activity:'motion'});p.onShow();for(const move of ['wave','clap'])motionDo(p,'pick',{move});motionDo(p,'play');motionDo(p,'pause');p.onHide();p.onShow();assert.deepEqual(Array.from(p.data.motion.moves),['wave','clap']);assert.equal(p.data.motion.phase,'paused');
 motionDo(p,'slot',{index:1});motionDo(p,'pick',{move:'palms'});p.onHide();p.onShow();assert.equal(p.data.motion.phase,'edit');assert.equal(p.data.motion.slot,1);assert.deepEqual(Array.from(p.data.motion.moves),['wave','palms']);assert.equal(p._motionTimer,null);assert.equal(h.audios.length,0);p.onUnload();
});

test("心情小电台通过首页及共玩页的实际模板按钮完成提问、复述、澄清和换人", async () => {
  const { page, render, viewport } = harness();
  const home = await page("home");
  home.onLoad();
  const entry = templateElements(home, "home").find(b => b.handler === "team");
  assert.ok(entry);
  home.team(); home.confirmPlay();
  const team = await page("team"); team.onShow();
  function button(action, choice) {
    return visibleTeamButtons(team).find(b => b.handler === "radioTap" && b.dataset.action === action
      && (choice === undefined || b.dataset.choice === choice));
  }
  function tap(action, choice) {
    const b = button(action, choice);
    assert.ok(b && !b.disabled, action);
    team.radioTap({ currentTarget: { dataset: b.dataset } });
    render();
  }
  tap("open"); tap("begin");
  assert.equal(button("tell").disabled, true);
  assert.ok(templateElements(team, "team").some(n => n.className?.split(" ").includes("radio-cards-places")));
  viewport.top = 130;
  tap("sky", "小雨"); tap("place", "在家时");
  assert.equal(viewport.top, 130);
  tap("tell");
  const tellText = templateElements(team, "team").map(n => n.text).join("");
  assert.match(tellText, /🌧️ 小雨/);
  assert.match(tellText, /🏠 在家时/);
  tap("listen");
  assert.match(templateElements(team, "team").map(n => n.text).join(""), /在家时像「小雨」一样/);
  for (const action of ["check", "again", "listen", "check", "heard", "begin", "skip"]) tap(action);
  assert.equal(team.data.radio.phase, "end");
  assert.equal(button("skip"), undefined);
  tap("finish"); team.onUnload();
});

test("首页心情小电台入口一步直达电台首屏，未准备时回首页确认后直入", async () => {
  const { page, render, navigation, storage } = harness();
  const home = await page("home");
  home.onLoad(); home.onShow();
  const radioEntry = templateElements(home, "home").find(b => b.handler === "radio");
  assert.ok(radioEntry, "首页应有心情小电台直达入口");
  home.radio(); render();
  assert.equal(home.data.mode, "prepare");
  assert.equal(home.data.activity, "radio");
  home.confirmPlay();
  assert.equal(navigation.at(-1), "/pages/family-team/family-team?activity=radio");
  const team = await page("team");
  team.onLoad({ activity: "radio" }); team.onShow(); render();
  assert.equal(team.data.view, "radio");
  assert.equal(team.data.radio.phase, "intro");
  team.onUnload();
  // 未准备直进 activity=radio 时重定向回首页并保留 activity=radio
  const saved = storage.get("family-play:v1");
  storage.set("family-play:v1", { ...saved, playReady: false });
  const team2 = await page("team");
  team2.onLoad({ activity: "radio" }); team2.onShow();
  assert.equal(navigation.at(-1), "/pages/family-home/family-home?prepare=1&destination=team&activity=radio");
  team2.onUnload();
});

test("心情小电台v2：木质旋钮调频、36张信号卡切换、暖光回波与晚安收播零隐私落库", async () => {
  const { page, render, storage } = harness();
  const home = await page("home");
  home.onLoad(); home.radio(); home.confirmPlay();
  const team = await page("team");
  team.onLoad({ activity: "radio" }); team.onShow(); render();
  function tapRadio(action, choice) {
    team.radioTap({ currentTarget: { dataset: { action, choice, token: team.data.radioToken } } });
    render();
  }
  tapRadio("begin");
  // Rotary knob cycles weather channels with updated FM freq & knob angle
  tapRadio("tune");
  assert.equal(team.data.radio.sky, "晴天");
  assert.equal(team.data.radio.freq, "88.6");
  tapRadio("tune");
  assert.equal(team.data.radio.sky, "多云");
  assert.equal(team.data.radio.freq, "92.4");
  assert.equal(team.data.radio.skyImg, "/assets/mood-radio/sky-cloud.png");
  tapRadio("place", "和伙伴一起");
  tapRadio("tell");
  const card1 = team.data.radio.signalCard;
  assert.ok(card1.includes("多云"));
  tapRadio("shuffle");
  const card2 = team.data.radio.signalCard;
  assert.notEqual(card2, card1);
  tapRadio("shuffle");
  const card3 = team.data.radio.signalCard;
  assert.notEqual(card3, card2);
  tapRadio("shuffle");
  assert.equal(team.data.radio.signalCard, card1);
  // Listener sends warm echo ripple before confirming
  tapRadio("listen");
  assert.equal(team.data.radio.echoSent, false);
  tapRadio("echo");
  assert.equal(team.data.radio.echoSent, true);
  assert.equal(team.data.radio.echoWave, 1);
  assert.match(templateElements(team, "team").map(n => n.text).join(""), /暖光回波已送达/);
  tapRadio("check"); tapRadio("heard");
  assert.equal(team.data.radio.phase, "swap");
  assert.equal(team.data.radio.completedCount, 1);
  tapRadio("skip");
  assert.equal(team.data.radio.phase, "end");
  const restOneText = templateElements(team, "team").map(n => n.text).join("");
  assert.match(restOneText, /今天的小电台收播啦/);
  assert.match(restOneText, /今日小电台收播/);
  assert.doesNotMatch(restOneText, /今日两轮播报完成|两份心情都收到了暖光回波/);
  assert.doesNotMatch(JSON.stringify([...storage]), /多云|和伙伴一起|小动物|暖光回波/);
  team.onUnload();
});
