import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { bundleMiniProgram } from '../scripts/mini-bundle.mjs';

// All pages in this fixture share the actual production bundle's module cache.
async function motionEditSessionFixture() {
 const outdir=join(tmpdir(),'family-motion-edit-session-test'),bundle=await bundleMiniProgram({entryPoints:['app',...routes].map(p=>join(source,p+'.ts')),outbase:source,outdir,define:{__FAMILY_REVIEWED__:'false',__EVENTS_ENDPOINT__:'""'}});
 assert.equal(Object.values(bundle.metafile.outputs).filter(o=>Object.keys(o.inputs).some(p=>p.endsWith('miniprogram/src/lib/family.ts'))).length,1);
 const files=new Map(bundle.files.map(f=>[f.path,f.contents])),cache=new Map(),defs=new Map(),storage=new Map(),timers=new Map(),renders=[],navigation=[],audios=[],audioOptions=[],interruptions=new Set();let definition,now=1000,next=0,writes=0,scrolls=0;
 class ClockDate extends Date{static now(){return now;}}
 const wx={env:{USER_DATA_PATH:'/mock'},canIUse:()=>false,getFileSystemManager:()=>({accessSync(){throw Error('None');}}),getStorageSync:k=>structuredClone(storage.get(k)),setStorageSync(k,v){writes++;storage.set(k,structuredClone(v));},removeStorageSync:k=>storage.delete(k),showToast(){},showModal:o=>o.success({confirm:true}),pageScrollTo(){scrolls++;},navigateTo:o=>navigation.push(o.url),reLaunch:o=>navigation.push(o.url),navigateBack:()=>navigation.push('back'),onAudioInterruptionBegin:f=>interruptions.add(f),offAudioInterruptionBegin:f=>interruptions.delete(f),setInnerAudioOption:o=>audioOptions.push(o),createInnerAudioContext(){const a={src:'',loop:false,autoplay:false,obeyMuteSwitch:true,volume:0,plays:0,destroyed:false,play(){this.plays++;},stop(){},destroy(){this.destroyed=true;},onError(f){this.error=f;}};audios.push(a);return a;},request(){throw Error('No network');}};
 const context=vm.createContext({wx,Date:ClockDate,App(){},Page:p=>definition=p,setInterval:fn=>{const id=++next;timers.set(id,fn);return id;},clearInterval:id=>timers.delete(id)});
 function load(file){if(cache.has(file))return cache.get(file).exports;assert.ok(files.has(file));const m={exports:{}};cache.set(file,m);vm.runInContext('(function(require,module,exports){'+files.get(file)+'\n})',context)(s=>{assert.ok(s.startsWith('.'));return load(resolve(dirname(file),s));},m,m.exports);return m.exports;}
 function page(name){if(!defs.has(name)){definition=null;load(join(outdir,'pages/family-'+name+'/family-'+name+'.js'));assert.ok(definition);defs.set(name,definition);}const p={...defs.get(name),data:structuredClone(defs.get(name).data)};p.setData=(v,done)=>{Object.assign(p.data,v);if(done)renders.push(done);};return p;}
 const flush=()=>{while(renders.length)renders.shift()();},prepare=()=>{const h=page('home');h.onLoad();h.kids();h.confirmPlay();flush();},event=(p,action,extra={})=>({currentTarget:{dataset:{motionToken:p.data.motionToken,action,...extra}}}),act=(p,action,extra={})=>{flush();p.motionAction(event(p,action,extra));},snack=(p,action,extra={})=>{flush();p.snackAction({currentTarget:{dataset:{snackToken:p.data.snackToken,action,...extra}}});};
 const team=()=>{const p=page('team');p.onLoad({activity:'motion'});p.onShow();act(p,'pick',{move:'wave'});act(p,'pick',{move:'clap'});return p;};
 const clear=()=>{const p=page('mine');p.onShow();p.clear();};
 const freshSnack=()=>{prepare();const p=page('snack-shop');p.onLoad();p.onShow();flush();p.soundAction({currentTarget:{dataset:{snackToken:p.data.snackToken,enabled:'off'}}});snack(p,'add',{food:'apple'});snack(p,'add',{food:'strawberry'});snack(p,'make',{method:'mash'});snack(p,'press',{index:0,food:'apple'});snack(p,'press',{index:1,food:'strawberry'});snack(p,'serve');snack(p,'taste');flush();return p;};
 return{wx,page,flush,prepare,team,clear,freshSnack,event,act,snack,timers,renders,storage,navigation,audios,audioOptions,interruptions,counts:()=>({writes,scrolls}),time:n=>{now=n;}};
}
function kidsEvent(page, data = {}) {
  return { currentTarget: { dataset: { taskToken: page.data.taskToken, taskIndex: page.data.index, taskId: page.data.task?.id, ...data } } };
}
const root = fileURLToPath(new URL('..', import.meta.url));
const source = join(root, 'miniprogram/src');
const publication = JSON.parse(readFileSync(join(source, 'lib/family-publication.json'), 'utf8'));
const routes = JSON.parse(readFileSync(join(source, 'app.json'), 'utf8')).pages;

test('实际共用构建只包含一份题库，并在同步模块加载器中完成离线页面往返', async () => {
  const outdir = join(tmpdir(), 'family-bundle-test-output');
  const result = await bundleMiniProgram({
    entryPoints: ['app', ...routes].map(p => join(source, p + '.ts')),
    outbase: source, outdir,
    define: { __FAMILY_REVIEWED__: 'false', __EVENTS_ENDPOINT__: '""' },
  });
  for (const input of ['miniprogram/src/lib/family-publication.json']) {
    const copies = Object.values(result.metafile.outputs).filter(o =>
      Object.keys(o.inputs).some(p => p.endsWith(input)));
    assert.equal(copies.length, 1, `${input} 在所有页面中只占一份`);
  }
  const files = new Map(result.files.map(f => [f.path, f.contents]));
  const cache = new Map(), storage = new Map(), navigation = [];
  let definition, app;
  const wx = {
    env: { USER_DATA_PATH: '/local' },
    getFileSystemManager: () => ({ accessSync() { throw Error('Missing'); } }),
    canIUse: () => false,
    getStorageSync: k => storage.get(k),
    setStorageSync: (k, v) => storage.set(k, structuredClone(v)),
    removeStorageSync: k => storage.delete(k),
    navigateTo: ({ url }) => navigation.push(url),
    reLaunch: ({ url }) => navigation.push(url),
    navigateBack: () => navigation.push('back'),
    pageScrollTo() {}, showToast() {},
    request() { throw Error('Network must not be used'); },
  };
  const context = vm.createContext({ wx, Date,
    App(value) { app = value; },
    Page(value) { definition = value; },
    setInterval() { return 1; }, clearInterval() {},
  });
  function load(path) {
    if (cache.has(path)) return cache.get(path).exports;
    assert.ok(files.has(path), `模块依赖必须在包内: ${relative(outdir, path)}`);
    const mod = { exports: {} };
    cache.set(path, mod);
    const execute = vm.runInContext(`(function(require,module,exports){${files.get(path)}\n})`, context);
    execute(spec => {
      assert.ok(spec.startsWith('.'), '只加载相对路径');
      return load(resolve(dirname(path), spec));
    }, mod, mod.exports);
    return mod.exports;
  }
  function page(name) {
    definition = null;
    load(join(outdir, `pages/family-${name}/family-${name}.js`));
    assert.ok(definition, `注册页面 ${name}`);
    const p = { ...definition, data: structuredClone(definition.data) };
    p.setData = (value, complete) => { Object.assign(p.data, value); complete?.(); };
    return p;
  }
  load(join(outdir, 'app.js'));
  const home = page('home'); home.onLoad(); home.onShow(); home.adult();
  assert.match(navigation.at(-1), /family-adult/);
  const adult = page('adult'); adult.onLoad(); adult.onShow(); adult.quiz();
  const question = adult.data.question;
  assert.ok(question?.options.length);
  adult.answer({ currentTarget: { dataset: { id: question.answer, quizToken: adult.data.quizToken, quizIndex: adult.data.qi, quizId: question.id } } });
  assert.equal(adult.data.correct, true);
  const evidence = page('evidence'); evidence.onLoad({ unit: question.id }); evidence.onShow();
  assert.equal(evidence.data.units[0].answerText, adult.data.answerText);
  assert.ok(evidence.data.units[0].sources.length);
  for (const unit of publication.catalog.units) {
    evidence.onLoad({ unit: unit.id });
    const actual = evidence.data.units[0];
    for (const field of ['title', 'question', 'claim', 'action', 'boundary', 'locator', 'evidence', 'options', 'supports'])
      assert.equal(JSON.stringify(actual[field]), JSON.stringify(unit[field]), `${unit.id} ${field}中文与依据语义保留`);
    assert.deepEqual(Array.from(actual.sources, s => s.id), unit.supports.map(s => s.sourceId));
    for (const card of actual.sources) {
      const original = publication.sources.find(s => s.id === card.id);
      assert.equal(card.title, original.title); assert.equal(card.url, original.url); assert.equal(card.boundary, original.boundary);
    }
  }
  evidence.back(); assert.equal(navigation.at(-1), 'back');
  assert.equal(adult.data.question.id, question.id);
  // Exercise the actual split CommonJS output, not a separately bundled page fixture.
  const event = dataset => ({ currentTarget: { dataset } });
  adult.changeAge({ detail: { value: 4 } }); adult.allTools();
  adult.searchTools({ detail: { value: '复述' } });
  const entry = adult.data.toolUnits.find(u => u.questionId === 'q-guided-blank');
  assert.ok(entry); adult.expand(event({ id: entry.id }));
  adult.contrastStart(event({ token: adult.data.contrastEntryToken, group: 'recall', unit: entry.id }));
  const control = extra => event({ token: adult.data.contrastToken, index: adult.data.contrastIndex, ...extra });
  for (let index = 0; index < 2; index++) {
    assert.equal(adult.data.view, 'contrast'); assert.equal(adult.data.contrastIndex, index);
    adult.contrastChoose(control({ id: adult.data.contrastOptions[0].id }));
    assert.ok(adult.data.contrastFeedback.boundary);
    adult.contrastNext(control());
  }
  assert.equal(adult.data.view, 'contrast-end'); assert.equal(adult.data.contrastSummary.length, 2);
  const summaryUnit = adult.data.contrastSummary[1].unitId;
  adult.contrastEvidence(control({ unit: summaryUnit }));
  assert.match(navigation.at(-1), new RegExp('unit=' + summaryUnit + '$'));
  adult.onHide(); evidence.onLoad({ unit: summaryUnit }); evidence.onShow();
  assert.equal(evidence.data.units[0].boundary, adult.data.contrastSummary[1].boundary);
  evidence.back(); adult.onShow(); assert.equal(adult.data.view, 'contrast-end');
  adult.contrastBack(control()); assert.equal(adult.data.view, 'tools');
  const mine = page('mine'); mine.onShow();
  assert.equal(mine.data.state.age, adult.data.age);
  adult.home();
  const story = adult.data.stories[0]; adult.openStory(event({ id: story.id }));
  for (let turn = 0; turn < 4; turn++) {
    const card = adult.data.cards[0];
    const storyControl = () => event({ id: card.id, session: adult.data.storySession, turn: adult.data.storyTurn });
    adult.card(storyControl()); adult.nextScene(storyControl());
  }
  assert.equal(adult.data.view, 'story-end');
  const completed = JSON.stringify(adult.data.run);
  adult.home(); adult.openStory(event({ id: story.id }));
  assert.equal(adult.data.view, 'story-end'); assert.equal(JSON.stringify(adult.data.run), completed, '实际包剧情重放保持');
  home.kids(); home.confirmPlay();
  const kids = page('kids'); kids.onLoad(); kids.onShow(); kids.begin('train', 1, 17);
  assert.equal(kids.data.task.game, 'train');
  assert.equal(kids.data.task.gapIndex, 4);
  kids.choose(kidsEvent(kids,{value:kids.data.task.answer})); kids.next(kidsEvent(kids));
  assert.equal(kids.data.task.gapIndex, 3);
  assert.equal(kids.data.task.visual.length, 5);
  assert.equal(kids.data.task.visual[3], '');
  kids.help(); kids.demo(); kids.closeDemo();
  kids.choose(kidsEvent(kids,{value:kids.data.task.answer}));
  assert.equal(kids.data.correct, true);
  const challenge = kids.onShareAppMessage().path.split('challenge=')[1];
  assert.equal(challenge, `${publication.catalog.version}.train.1.17`);
  kids.onLoad({ challenge }); assert.equal(kids.data.invite.seed, 17);
  kids.onLoad({ challenge: `${publication.catalog.version - 1}.train.1.17` });
  assert.equal(kids.data.invite, null); assert.match(kids.data.inviteMessage, /已失效/);
  kids.menu(); kids.openMotion();
  assert.equal(navigation.at(-1),'/pages/family-team/family-team?activity=motion');assert.equal(kids._visible,false);
  const team = page('team');team.onLoad(Object.fromEntries(new URL(navigation.at(-1),'https://test.invalid').searchParams));team.onShow();
  assert.equal(team.data.mission.id,'motion');assert.equal(team.data.task.id,'c4');assert.equal(team.data.view,'play');assert.equal(team.data.motion.phase,'edit');assert.deepEqual(Array.from(team.data.motion.moves),[null,null]);assert.equal(team._motionTimer,null);assert.equal(team._demoTimer,null);assert.equal(team.data.correct,false);assert.equal(team._pendingMotion,false);
  team.menu();team.select({ currentTarget: { dataset: { id: 'snack' } } }); team.start();
  for (let index = 0; index < 3; index++) team.moveSnack({ currentTarget: { dataset: { index, action: 'give' } } });
  team.checkSnack();
  assert.equal(team.data.correct, true);
  const motionEvent = id => ({currentTarget:{dataset:{id}}});
  team.select(motionEvent('motion')); team.start();
  team.choose({currentTarget:{dataset:{index:team.data.task.answer}}}); team.next(); team.start();
  const move=(action,data={})=>team.motionAction({currentTarget:{dataset:{action,motionToken:team.data.motionToken,...data}}});
  move('pick',{move:'clap'});move('pick',{move:'wave'});move('play');
  assert.equal(team.data.motionCurrent.id,'clap');move('pause');move('step');
  assert.equal(team.data.motionCurrent.id,'wave');move('slot',{index:1});move('pick',{move:'palms'});
  assert.equal(team.data.motion.phase,'edit');assert.deepEqual(Array.from(team.data.motion.moves),['clap','palms']);assert.equal(team._motionTimer,null);
  move('play');assert.equal(team.data.motion.cursor,0);assert.equal(team.data.motionCurrent.id,'clap');move('pause');move('step');assert.equal(team.data.motionCurrent.id,'palms');move('confirm');
  assert.equal(team.data.correct,true);
  team.onHide(); const cafe=page('cafe');cafe.onLoad();cafe.onShow();
  const cafeAct=(action,extra={})=>cafe.cafeAction(event({action,cafeToken:cafe.data.cafeToken,...extra}));
  cafeAct('begin');for(const guest of ['rabbit','bear']){cafeAct('select',{guest});cafeAct('add',{guest,food:'apple'});}cafeAct('commit');assert.equal(cafe.data.cafe.phase,'handoff');cafeAct('start');
  for(const guest of ['rabbit','bear']){cafeAct('select',{guest});cafeAct('add',{guest,food:'apple'});cafeAct('serveGuest',{guest});}assert.equal(cafe.data.cafe.phase,'served');cafeAct('swap');assert.equal(cafe.data.cafe.orderer,'family');assert.equal(cafe.data.cafe.plates.rabbit.apple,0);cafe.onUnload();
  const snack=page('snack-shop');snack.onLoad();snack.onShow();
  const snackAct=(action,extra={})=>snack.snackAction(event({action,snackToken:snack.data.snackToken,...extra}));
  snackAct('add',{food:'apple'});snackAct('make',{method:'mash'});snackAct('press',{index:0,food:'apple'});snackAct('serve');snackAct('taste');
  assert.equal(snack.data.shop.phase,'finished');assert.equal(snack.data.fillPercent,0);snack.onUnload();
  app.onHide();
  assert.equal(storage.get('family-play:v1').adultUntil, 0);
  assert.equal(storage.get('family-play:v1').budget.active, null);
  // Files are executed once per cache, including when the app and multiple pages
  // share them; the test never falls back to Node or a network module loader.
  assert.equal(cache.size, files.size);
});

test('构建拒绝动态加载或外部运行时模块，避免把内容误当离线资源', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'family-bundle-fixture-'));
  try {
    writeFileSync(join(dir, 'app.js'), 'import("./late.js").then(x => x.go());');
    writeFileSync(join(dir, 'late.js'), 'export function go() { return 1; }');
    await assert.rejects(bundleMiniProgram({
      entryPoints: [join(dir, 'app.js')], outbase: dir, outdir: join(dir, 'out'), define: {},
    }), /packaged, synchronous/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('实际共用模块在写失败时跨花园和共玩累计休息，清除使旧作品失效',async()=>{
  const outdir=join(tmpdir(),'family-garden-failed-storage-bundle');
  const result=await bundleMiniProgram({entryPoints:['app',...routes].map(p=>join(source,p+'.ts')),outbase:source,outdir,define:{__FAMILY_REVIEWED__:'false',__EVENTS_ENDPOINT__:'""'}});
  assert.equal(Object.values(result.metafile.outputs).filter(o=>Object.keys(o.inputs).some(p=>p.endsWith('miniprogram/src/lib/family.ts'))).length,1,'预算/clearEpoch只有一个共享模块实例');
  const files=new Map(result.files.map(f=>[f.path,f.contents])),cache=new Map(),definitions=new Map(),storage=new Map(),navigation=[],timers=new Map();let definition,app,now=1000,nextTimer=0;
  const faults={write:false,remove:false};class ClockDate extends Date{static now(){return now;}}
  const wx={env:{USER_DATA_PATH:'/local'},getFileSystemManager:()=>({accessSync(){throw Error('Missing');}}),canIUse:()=>false,
    getStorageSync:k=>structuredClone(storage.get(k)),setStorageSync(k,v){if(faults.write)throw Error('Full');storage.set(k,structuredClone(v));},
    removeStorageSync(k){if(faults.remove&&k==='family-play:v1')throw Error('Busy');storage.delete(k);},showToast(){},showModal:({success})=>success({confirm:true}),
    pageScrollTo(){},navigateTo:({url})=>navigation.push(url),reLaunch:({url})=>navigation.push(url),onAudioInterruptionBegin(){},offAudioInterruptionBegin(){},request(){throw Error('Offline only');}};
  const context=vm.createContext({wx,Date:ClockDate,Page:p=>{definition=p;},App:p=>{app=p;},setInterval:fn=>{const id=++nextTimer;timers.set(id,fn);return id;},clearInterval:id=>timers.delete(id)});
  function load(p){if(cache.has(p))return cache.get(p).exports;assert.ok(files.has(p));const mod={exports:{}};cache.set(p,mod);vm.runInContext('(function(require,module,exports){'+files.get(p)+'\n})',context)(spec=>{assert.ok(spec.startsWith('.'));return load(resolve(dirname(p),spec));},mod,mod.exports);return mod.exports;}
  function page(name){if(!definitions.has(name)){definition=null;load(join(outdir,`pages/family-${name}/family-${name}.js`));assert.ok(definition);definitions.set(name,definition);}const p={...definitions.get(name),data:structuredClone(definitions.get(name).data)};p.setData=(v,done)=>{Object.assign(p.data,v);done?.();};return p;}
  const event=dataset=>({currentTarget:{dataset}}),garden=(p,action,extra={})=>p.gardenAction(event({gardenToken:p.data.gardenToken,action,...extra}));
  const key='family-play:v1';storage.set(key,{ready:true,playReady:true,age:'preschool',limit:5,budget:{used:0,active:null,restUntil:0}});load(join(outdir,'app.js'));
  const kids=page('kids');kids.onLoad();kids.onShow();garden(kids,'open');faults.write=true;garden(kids,'place',{gardenIndex:4});assert.equal(kids.data.gardenUnsaved,true);
  const staleTimer=timers.get(kids._timer);now+=120000;kids.clock();kids.onHide();const team=page('team');team.onShow();team.select(event({id:'find'}));team.start();
  staleTimer();kids.onHide();kids.onUnload();now+=180001;team.clock();assert.equal(team.data.rest,true,'首次写active失败也不能跨页重置已用时间');assert.equal(storage.get(key).gardenLayout[4],null,'失败作品未进入预算缓存');
  faults.write=false;const mine=page('mine');mine.onShow();mine.chooseRole(event({id:'caregiver'}));team.clock();assert.equal(storage.get(key).budget.used,300000);assert.ok(storage.get(key).budget.restUntil>now);assert.equal(storage.get(key).role,'caregiver');assert.equal(storage.get(key).gardenLayout[4],null);
  app.onHide();assert.equal(storage.get(key).budget.active,null);team.onHide();
  faults.remove=true;mine.clear();assert.equal(storage.has(key),true);kids.onShow();assert.equal(kids.data.gardenLayout[4],'sprout','清除失败不伪称删除草稿');assert.equal(kids.data.view,'rest');
  faults.remove=false;mine.clear();assert.equal(storage.has(key),false);kids.gardenAction(event({action:'place',gardenToken:kids.data.gardenToken,gardenIndex:0}));
  assert.deepEqual(Array.from(kids.data.gardenLayout),Array(9).fill(null));assert.equal(kids._gardenPrevious,null);assert.equal(kids.data.gardenUnsaved,false);assert.match(navigation.at(-1),/prepare=1&destination=kids/);assert.equal(storage.has(key),false,'清除后的旧页不回写旧草稿或默认预算');
  const home=page('home');home.onLoad();home.kids();home.confirmPlay();const fresh=page('kids');fresh.onLoad();fresh.onShow();garden(fresh,'open');assert.equal(fresh.data.view,'decorate');assert.deepEqual(Array.from(fresh.data.gardenLayout),Array(9).fill(null));assert.equal(storage.get(key).budget.used,0);fresh.onUnload();kids.onUnload();team.onUnload();
});

test('实际小店与儿童页共用写失败预算及clearEpoch，旧隐藏页不暂停新页也不复活订单',async()=>{
 const outdir=join(tmpdir(),'family-cafe-shared-budget-bundle'),result=await bundleMiniProgram({entryPoints:['app',...routes].map(p=>join(source,p+'.ts')),outbase:source,outdir,define:{__FAMILY_REVIEWED__:'false',__EVENTS_ENDPOINT__:'""'}});
 assert.equal(Object.values(result.metafile.outputs).filter(o=>Object.keys(o.inputs).some(p=>p.endsWith('miniprogram/src/lib/family.ts'))).length,1);
 const files=new Map(result.files.map(f=>[f.path,f.contents])),cache=new Map(),definitions=new Map(),storage=new Map(),navigation=[],timers=new Map();let definition,now=1000,nextTimer=0;
 const faults={write:false,remove:false};class ClockDate extends Date{static now(){return now;}}
 const wx={env:{USER_DATA_PATH:'/local'},getFileSystemManager:()=>({accessSync(){throw Error('Missing');}}),canIUse:()=>false,getStorageSync:k=>structuredClone(storage.get(k)),setStorageSync(k,v){if(faults.write)throw Error('Full');storage.set(k,structuredClone(v));},removeStorageSync(k){if(faults.remove&&k==='family-play:v1')throw Error('Busy');storage.delete(k);},showToast(){},showModal:({success})=>success({confirm:true}),pageScrollTo(){},navigateTo:({url})=>navigation.push(url),reLaunch:({url})=>navigation.push(url),request(){throw Error('Offline only');}};
 const context=vm.createContext({wx,Date:ClockDate,Page:p=>{definition=p;},App(){},setInterval:fn=>{const id=++nextTimer;timers.set(id,fn);return id;},clearInterval:id=>timers.delete(id)});
 function load(p){if(cache.has(p))return cache.get(p).exports;assert.ok(files.has(p));const mod={exports:{}};cache.set(p,mod);vm.runInContext('(function(require,module,exports){'+files.get(p)+'\n})',context)(spec=>{assert.ok(spec.startsWith('.'));return load(resolve(dirname(p),spec));},mod,mod.exports);return mod.exports;}
 function page(name){if(!definitions.has(name)){definition=null;load(join(outdir,`pages/family-${name}/family-${name}.js`));assert.ok(definition);definitions.set(name,definition);}const p={...definitions.get(name),data:structuredClone(definitions.get(name).data)};p.setData=(v,done)=>{Object.assign(p.data,v);done?.();};return p;}
 const event=dataset=>({currentTarget:{dataset}}),act=(p,action,extra={})=>p.cafeAction(event({action,cafeToken:p.data.cafeToken,demoRun:p.data.demoRun,demoControlEpoch:p.data.demoControlEpoch,performRun:p.data.performRun,...extra})),key='family-play:v1';storage.set(key,{ready:true,playReady:true,age:'preschool',limit:5,budget:{used:0,active:null,restUntil:0}});
 const kids=page('kids');kids.onLoad();kids.onShow();faults.write=true;kids.begin('train',1,17);const stale=timers.get(kids._timer);now+=120000;kids.clock();kids.onHide();const cafe=page('cafe');cafe.onLoad();cafe.onShow();act(cafe,'begin');act(cafe,'add',{guest:'rabbit',food:'apple'});stale();kids.onHide();kids.onUnload();now+=180001;cafe.clock();assert.equal(cafe.data.view,'rest');assert.equal(cafe.data.cafe.orders.rabbit.apple,0);assert.equal(storage.get(key).budget.used,0,'磁盘仍失败，不能用磁盘值冒充已累计');
 faults.write=false;const mine=page('mine');mine.onShow();mine.chooseRole(event({id:'caregiver'}));cafe.clock();assert.equal(storage.get(key).budget.used,300000);assert.ok(storage.get(key).budget.restUntil>now);assert.equal(storage.get(key).role,'caregiver');assert.deepEqual(storage.get(key).stickers,[]);
 now+=600001;cafe.onShow();assert.equal(cafe.data.view,'guide');act(cafe,'begin');act(cafe,'add',{guest:'rabbit',food:'strawberry'});cafe.onHide();faults.remove=true;mine.clear();cafe.onShow();assert.equal(cafe.data.cafe.orders.rabbit.strawberry,1,'删除失败保留内存订单');cafe.onHide();faults.remove=false;mine.clear();assert.equal(storage.has(key),false);cafe.onShow();assert.equal(cafe.data.view,'guide');assert.equal(cafe._visible,false);assert.equal(cafe.data.cafe.orders.rabbit.strawberry,0);assert.match(navigation.at(-1),/prepare=1&destination=kids/);assert.equal(storage.has(key),false,'旧页不回写清除后的订单或默认预算');
 const home=page('home');home.onLoad();home.kids();home.confirmPlay();const fresh=page('cafe');fresh.onLoad();fresh.onShow();now+=1500;fresh.clock();const budget=JSON.stringify(storage.get(key).budget);cafe.onHide();cafe.onUnload();cafe.clock();assert.equal(JSON.stringify(storage.get(key).budget),budget,'旧卸载及旧clock不暂停新页');assert.equal(storage.get(key).budget.used,1500);fresh.onUnload();
 // A separately bundled Page fixture has a separate clearEpoch. Exercise the
 // actual shared module/cache for clear -> reprepare -> first stale entry.
 for(const mode of ['picture','mystery'])for(const boundary of ['interaction','budget','perform','demo','demo-next','demo-play','demo-pause','hide','unload','navigateBack-fail','reLaunch-fail']){
  mine.clear();const prepare=page('home');prepare.onLoad();prepare.kids();prepare.confirmPlay();const old=page('cafe');old.onLoad();old.onShow();if(mode==='mystery')act(old,'mode',{mode});act(old,'begin');
  for(const guest of ['rabbit','bear']){act(old,'select',{guest});for(const food of mode==='mystery'&&guest==='rabbit'?['apple','strawberry']:['apple'])act(old,'add',{guest,food});}act(old,'commit');act(old,'start');
  if(mode==='mystery')act(old,'reveal',{guest:'bear'});else{act(old,'select',{guest:'rabbit'});act(old,'add',{guest:'rabbit',food:'apple'});act(old,'serveGuest',{guest:'rabbit'});}act(old,'perform',{guest:'rabbit',performRun:old.data.performRun});assert.equal(old.data.performance.purpose,mode==='mystery'?'request':'result');
  const stop=event({action:'stop-perform',guest:'rabbit',cafeToken:old.data.cafeToken,performRun:old.data.performRun}),performTick=timers.get(old._performTimer),budgetTick=timers.get(old._timer);let demoEvent;if(boundary.startsWith('demo')){act(old,'demo');if(boundary==='demo'||boundary==='demo-pause')act(old,'play-demo');demoEvent=event({action:boundary==='demo-next'?'next-demo':boundary==='demo-play'?'play-demo':'pause-demo',cafeToken:old.data.cafeToken,demoRun:old.data.demoRun,demoControlEpoch:old.data.demoControlEpoch});}const demoTick=timers.get(old._demoTimer);
  const originalBack=wx.navigateBack,originalLaunch=wx.reLaunch;let delayed;
  if(boundary==='navigateBack-fail'||boundary==='reLaunch-fail'){let backFail,launchFail;wx.navigateBack=o=>{backFail=o.fail;};wx.reLaunch=o=>{navigation.push(o.url);launchFail=o.fail;};old.exit();if(boundary==='reLaunch-fail')backFail();delayed=boundary==='navigateBack-fail'?backFail:launchFail;assert.equal(typeof delayed,'function');}
  mine.clear();const readyAgain=page('home');readyAgain.onLoad();readyAgain.kids();readyAgain.confirmPlay();assert.equal(storage.get(key).playReady,true);const freshPeer=page('cafe');freshPeer.onLoad();freshPeer.onShow();
  const before=JSON.stringify(storage.get(key)),nav=navigation.length,write=wx.setStorageSync;let writes=0;wx.setStorageSync=(...args)=>{writes++;return write(...args);};
  if(boundary==='interaction')old.cafeAction(stop);else if(boundary==='budget')budgetTick();else if(boundary==='perform')performTick();else if(boundary==='demo')demoTick();else if(boundary.startsWith('demo-'))old.cafeAction(demoEvent);else if(boundary==='hide')old.onHide();else if(boundary==='unload')old.onUnload();else delayed();
  assert.equal(writes,0,mode+'/'+boundary+'只清理，不抢先恢复预算');assert.equal(JSON.stringify(storage.get(key)),before);assert.equal(navigation.length,nav);assert.equal(old._visible,false);assert.equal(old.data.cafe.orders.rabbit.apple,0);assert.equal(old.data.mode,'picture');assert.deepEqual(JSON.parse(JSON.stringify(old.data.revealed)),{rabbit:false,bear:false});assert.equal(old.data.performance,null);assert.equal(timers.size,1,'只剩真实新页面预算timer');assert.equal(freshPeer._visible,true);
  old.cafeAction(stop);if(demoEvent)old.cafeAction(demoEvent);performTick();budgetTick();demoTick?.();delayed?.();old.onHide();assert.equal(writes,0);assert.equal(navigation.length,nav);wx.setStorageSync=write;wx.navigateBack=originalBack;wx.reLaunch=originalLaunch;freshPeer.onHide();freshPeer.onUnload();
  old.onShow();assert.equal(old._visible,true);assert.equal(old.data.view,'guide');assert.equal(old.data.mode,'picture');assert.equal(old.data.cafe.orders.rabbit.apple,0);assert.equal(old.data.performance,null);assert.equal(timers.size,1,'真实onShow才能开始新预算时钟');performTick();budgetTick();assert.equal(old.data.performance,null);old.onUnload();
 }
 // Joint playing/result/demo reuse the same real cache. Inert old callbacks may
 // return before clearing local data; they still cannot write, navigate or own budget.
 for(const mode of ['picture','mystery'])for(const state of ['playing','result','demo'])for(const boundary of ['interaction','budget','perform',...(state==='demo'?['demo']:[]),'hide','unload','navigateBack-fail','reLaunch-fail']){
  mine.clear();const ready=page('home');ready.onLoad();ready.kids();ready.confirmPlay();const old=page('cafe');old.onLoad();old.onShow();if(mode==='mystery')act(old,'mode',{mode});act(old,'begin');
  for(const guest of ['rabbit','bear']){act(old,'select',{guest});act(old,'add',{guest,food:'apple'});}act(old,'duet');act(old,'play-duet');assert.equal(old.data.performance.kind,'duet');const performTick=timers.get(old._performTimer),budgetTick=timers.get(old._timer);
  if(state==='result'){now+=900;performTick();now+=900;performTick();assert.equal(old.data.performance,null);assert.equal(old.data.duetFrame.step,'join');}
  if(state==='demo'){act(old,'demo');act(old,'play-demo');assert.equal(old.data.demoKind,'duet');}
  const interaction=event({action:state==='demo'?'pause-demo':state==='playing'?'stop-duet':'play-duet',cafeToken:old.data.cafeToken,performRun:old.data.performRun,demoRun:old.data.demoRun,demoControlEpoch:old.data.demoControlEpoch}),demoTick=timers.get(old._demoTimer);
  const originalBack=wx.navigateBack,originalLaunch=wx.reLaunch;let delayed;
  if(boundary==='navigateBack-fail'||boundary==='reLaunch-fail'){let backFail,launchFail;wx.navigateBack=o=>{backFail=o.fail;};wx.reLaunch=o=>{navigation.push(o.url);launchFail=o.fail;};old.exit();if(boundary==='reLaunch-fail')backFail();delayed=boundary==='navigateBack-fail'?backFail:launchFail;}
  mine.clear();const prep=page('home');prep.onLoad();prep.kids();prep.confirmPlay();const freshPeer=page('cafe');freshPeer.onLoad();freshPeer.onShow();const before=JSON.stringify(storage.get(key)),nav=navigation.length,write=wx.setStorageSync;let writes=0;wx.setStorageSync=(...args)=>{writes++;return write(...args);};
  if(boundary==='interaction')old.cafeAction(interaction);else if(boundary==='budget')budgetTick();else if(boundary==='perform')performTick();else if(boundary==='demo')demoTick();else if(boundary==='hide')old.onHide();else if(boundary==='unload')old.onUnload();else delayed();
  assert.equal(writes,0,mode+'/'+state+'/'+boundary);assert.equal(JSON.stringify(storage.get(key)),before);assert.equal(navigation.length,nav);assert.ok(timers.has(freshPeer._timer));assert.equal(timers.size,boundary==='perform'&&state!=='playing'?(state==='result'?2:3):1,'已停止的旧表演回调只返回，其他旧预算入口随后负责失效清理');assert.equal(freshPeer._visible,true);
  old.cafeAction(interaction);performTick();budgetTick();demoTick?.();delayed?.();old.onHide();old.onUnload();assert.equal(writes,0);assert.equal(JSON.stringify(storage.get(key)),before);assert.equal(navigation.length,nav);assert.equal(old.data.duetOpen,false);assert.equal(old.data.duetResult,null);assert.equal(timers.size,1);
  wx.setStorageSync=write;wx.navigateBack=originalBack;wx.reLaunch=originalLaunch;freshPeer.onUnload();old.onShow();assert.equal(old.data.duetOpen,false);assert.equal(old.data.duetResult,null);assert.equal(old.data.view,'guide');assert.equal(old.data.cafe.orders.rabbit.apple,0);old.onUnload();
 }

 // New direct editor events must observe the same shared clearEpoch before touching budget.
 for(const mode of ['picture','mystery'])for(const action of ['begin-create','pick-duet-part','replace','duet-scene','duet-add']){
  mine.clear();const ready=page('home');ready.onLoad();ready.kids();ready.confirmPlay();const old=page('cafe');old.onLoad();old.onShow();if(mode==='mystery')act(old,'mode',{mode});
  if(action!=='begin-create'){act(old,'begin-create');for(const guest of ['rabbit','bear']){act(old,'duet-add',{guest,workEpoch:old.data.duetWorkEpoch});act(old,'add',{guest,food:'apple'});act(old,'add',{guest,food:'apple'});}if(action==='replace')act(old,'pick-duet-part',{guest:'rabbit',food:'apple',sceneIndex:0,workEpoch:old.data.duetWorkEpoch});}
  const stale=event({action,guest:'rabbit',food:'apple',from:'apple',to:'strawberry',sceneIndex:action==='duet-scene'?1:0,workEpoch:old.data.duetWorkEpoch,cafeToken:old.data.cafeToken});
  mine.clear();const prep=page('home');prep.onLoad();prep.kids();prep.confirmPlay();const fresh=page('cafe');fresh.onLoad();fresh.onShow();const before=JSON.stringify(storage.get(key)),nav=navigation.length,write=wx.setStorageSync;let writes=0;wx.setStorageSync=(...args)=>{writes++;return write(...args);};
  old.cafeAction(stale);old.cafeAction(stale);assert.equal(writes,0,mode+'/'+action);assert.equal(JSON.stringify(storage.get(key)),before);assert.equal(navigation.length,nav);assert.equal(old._visible,false);assert.equal(old.data.duetOpen,false);assert.equal(old.data.duetTarget,null);assert.equal(old.data.duetDrafts.length,0);assert.equal(old.data.cafe.orders.rabbit.apple,0);assert.equal(timers.size,1);assert.ok(timers.has(fresh._timer));
  old.onHide();old.onUnload();assert.equal(writes,0);assert.equal(JSON.stringify(storage.get(key)),before);wx.setStorageSync=write;fresh.onUnload();
 }

 // Guide duet demo has no real duetOpen: its new entry and own callbacks still share clearEpoch.
 for(const mode of ['picture','mystery'])for(const boundary of ['entry','control','demo-clock','budget']){
  mine.clear();const ready=page('home');ready.onLoad();ready.kids();ready.confirmPlay();const old=page('cafe');old.onLoad();old.onShow();if(mode==='mystery')act(old,'mode',{mode});
  let interaction=event({action:'demo-create',cafeToken:old.data.cafeToken});if(boundary!=='entry'){act(old,'demo-create');assert.equal(old.data.demoKind,'duet');assert.equal(old.data.duetOpen,false);if(boundary==='demo-clock')act(old,'play-demo');interaction=event({action:'next-demo',cafeToken:old.data.cafeToken,demoRun:old.data.demoRun,demoControlEpoch:old.data.demoControlEpoch});}const demoTick=timers.get(old._demoTimer),budgetTick=timers.get(old._timer);
  mine.clear();const prep=page('home');prep.onLoad();prep.kids();prep.confirmPlay();const fresh=page('cafe');fresh.onLoad();fresh.onShow();const before=JSON.stringify(storage.get(key)),nav=navigation.length,write=wx.setStorageSync;let writes=0;wx.setStorageSync=(...args)=>{writes++;return write(...args);};
  if(boundary==='demo-clock')demoTick();else if(boundary==='budget')budgetTick();else old.cafeAction(interaction);
  assert.equal(writes,0,mode+'/'+boundary);assert.equal(JSON.stringify(storage.get(key)),before);assert.equal(navigation.length,nav);assert.equal(old._visible,false);assert.equal(old.data.demo,false);assert.equal(old.data.duetOpen,false);assert.equal(old.data.cafe.orders.rabbit.apple,0);assert.equal(timers.size,1);assert.ok(timers.has(fresh._timer));
  old.cafeAction(interaction);demoTick?.();budgetTick();old.onHide();old.onUnload();assert.equal(writes,0);assert.equal(JSON.stringify(storage.get(key)),before);wx.setStorageSync=write;fresh.onUnload();
 }

});

test('点心与旧页在真实共享缓存中清除再准备，首旧入口和失败回调不抢新页预算',async()=>{
 const outdir=join(tmpdir(),'family-snack-shop-cache'),result=await bundleMiniProgram({entryPoints:['app',...routes].map(p=>join(source,p+'.ts')),outbase:source,outdir,define:{__FAMILY_REVIEWED__:'false',__EVENTS_ENDPOINT__:'""'}});
 assert.equal(Object.values(result.metafile.outputs).filter(o=>Object.keys(o.inputs).some(p=>p.endsWith('miniprogram/src/lib/family.ts'))).length,1);
 const files=new Map(result.files.map(f=>[f.path,f.contents])),cache=new Map(),definitions=new Map(),storage=new Map(),navigation=[],timers=new Map(),renders=[];let definition,now=1000,timer=0,writes=0;
 class ClockDate extends Date{static now(){return now;}}
 const wx={env:{USER_DATA_PATH:'/local'},getFileSystemManager:()=>({accessSync(){throw Error('Missing');}}),canIUse:()=>false,getStorageSync:k=>structuredClone(storage.get(k)),setStorageSync(k,v){writes++;storage.set(k,structuredClone(v));},removeStorageSync:k=>storage.delete(k),showToast(){},showModal:({success})=>success({confirm:true}),pageScrollTo(){},navigateTo:({url})=>navigation.push(url),navigateBack:()=>navigation.push('back'),reLaunch:({url})=>navigation.push(url),request(){throw Error('Offline');}};
 const context=vm.createContext({wx,Date:ClockDate,Page:p=>{definition=p;},App(){},setInterval:fn=>{const id=++timer;timers.set(id,fn);return id;},clearInterval:id=>timers.delete(id)});
 function load(p){if(cache.has(p))return cache.get(p).exports;const mod={exports:{}};cache.set(p,mod);vm.runInContext('(function(require,module,exports){'+files.get(p)+'\n})',context)(spec=>load(resolve(dirname(p),spec)),mod,mod.exports);return mod.exports;}
 function page(name){if(!definitions.has(name)){definition=null;load(join(outdir,`pages/family-${name}/family-${name}.js`));assert.ok(definition);definitions.set(name,definition);}const p={...definitions.get(name),data:structuredClone(definitions.get(name).data)};p.setData=(v,done)=>{Object.assign(p.data,v);if(done)renders.push(done);};return p;}
 const flush=()=>{while(renders.length)renders.shift()();},event=d=>({currentTarget:{dataset:d}});
 const act=(p,action,extra={})=>{flush();p.snackAction(event({action,snackToken:p.data.snackToken,...extra}));};
 const prepare=()=>{const p=page('home');p.onLoad();p.kids();p.confirmPlay();};
 const mine=page('mine');
 const start=()=>{const p=page('snack-shop');p.onLoad();p.onShow();flush();return p;};
 for(const boundary of ['add','remove','make','serve','taste','remake','budget','hide','unload','back-fail','launch-fail','press','making-budget','making-hide','making-unload','making-render','making-back-fail','making-launch-fail','beard-taste','beard-remake','beard-render','beard-budget','beard-hide','beard-unload','beard-back-fail','beard-launch-fail']){
  mine.clear();prepare();const old=start();act(old,'add',{food:'apple'});act(old,'add',{food:'strawberry'});
  const making=boundary==='press'||boundary.startsWith('making-'),beard=boundary.startsWith('beard-'),kind=boundary.startsWith('making-')?boundary.slice(7):beard?boundary.slice(6):boundary;
  if(beard){act(old,'add',{food:'apple'});act(old,'make',{method:'mash'});act(old,'press',{index:1,food:'strawberry'});act(old,'press',{index:2,food:'apple'});act(old,'press',{index:0,food:'apple'});act(old,'serve');act(old,'taste');act(old,'taste');assert.equal(old.data.shop.phase,'served');assert.equal(old.data.moustacheSize,2);}
  else if(making){act(old,'make',{method:'mash'});act(old,'press',{index:0,food:'apple'});assert.equal(old.data.shop.phase,'making');}
  else{if(!['add','remove','make'].includes(boundary))act(old,'make',{method:'skewer'});if(!['add','remove','make','serve'].includes(boundary))act(old,'serve');}
  const stale=event({action:kind,snackToken:old.data.snackToken,food:making?'strawberry':'apple',index:making?1:0,method:'mash'}),tick=timers.get(old._timer),oldRender=kind==='render'?renders.pop():null;
  const back=wx.navigateBack,launch=wx.reLaunch;let delayed;
  if(kind==='back-fail'||kind==='launch-fail'){let failBack,failLaunch;wx.navigateBack=o=>{failBack=o.fail;};wx.reLaunch=o=>{navigation.push(o.url);failLaunch=o.fail;};act(old,'exit');if(kind==='launch-fail')failBack();delayed=kind==='back-fail'?failBack:failLaunch;}
  mine.clear();prepare();const fresh=start(),saved=JSON.stringify([...storage]),nav=navigation.length,write=writes;
  if(kind==='budget')tick();else if(kind==='hide')old.onHide();else if(kind==='unload')old.onUnload();else if(oldRender)oldRender();else if(delayed)delayed();else old.snackAction(stale);
  if(kind==='render'){assert.equal(old._renderedToken,0,'清除后的旧render不能确认旧身份');assert.equal(writes,write);assert.equal(navigation.length,nav);old.snackAction(event({action:'press',snackToken:old.data.snackToken,index:1,food:'strawberry'}));}
  flush();assert.equal(writes,write,boundary+'零额外写');assert.equal(JSON.stringify([...storage]),saved);assert.equal(navigation.length,nav);assert.equal(old._visible,false);assert.equal(old.data.total,0);assert.equal(old.data.moustacheSize,0);assert.equal(old.data.patternLabel,'');assert.equal(timers.size,1);assert.ok(timers.has(fresh._timer));
  old.snackAction(stale);tick();delayed?.();old.onHide();old.onUnload();flush();assert.equal(writes,write);assert.equal(navigation.length,nav);assert.equal(timers.size,1);wx.navigateBack=back;wx.reLaunch=launch;fresh.onUnload();
 }
 // Gesture callbacks share the real module cache with a freshly prepared peer.
 const measurements=[];wx.createSelectorQuery=()=>{const q={select(){return {boundingClientRect:()=>q};},exec(done){measurements.push(done);}};return q;};
 const dragEvent=(p,end=false)=>{const point={identifier:1,clientX:end?220:150,clientY:end?220:330};return {currentTarget:{dataset:{snackToken:p.data.snackToken}},touches:end?[]:[point],changedTouches:[point]};};
 const geometry=[{left:0,top:0,width:400,height:500},{left:100,top:300,width:200,height:60},{left:120,top:310,width:40,height:40},{left:180,top:180,width:80,height:80}];
 for(const method of ['skewer','mash'])for(const kind of ['start','move','end','cancel','query','render','hide','unload','back-fail','launch-fail']){
  mine.clear();prepare();const old=start();act(old,'add',{food:'strawberry'});act(old,'add',{food:'apple'});act(old,'make',{method});if(method==='mash'){act(old,'press',{index:1,food:'apple'});act(old,'press',{index:0,food:'strawberry'});}act(old,'serve');flush();
  const stale=dragEvent(old,kind==='end');let delayed,query,render;
  if(kind!=='start'){old.dragStart(dragEvent(old));if(kind==='render')render=renders.pop();else{flush();query=measurements.shift();assert.ok(query);if(kind!=='query')query(method==='mash'?[...geometry,{left:100,top:300,width:200,height:100}]:geometry);if(method==='mash'&&kind!=='query'){old.dragMove({...dragEvent(old),touches:[{identifier:1,clientX:220,clientY:220}]});assert.equal(old.data.scoopLoaded,true);}}}
  const back=wx.navigateBack,launch=wx.reLaunch;
  if(kind==='back-fail'||kind==='launch-fail'){let backFail,launchFail;wx.navigateBack=o=>{backFail=o.fail;};wx.reLaunch=o=>{navigation.push(o.url);launchFail=o.fail;};act(old,'exit');if(kind==='launch-fail')backFail();delayed=kind==='back-fail'?backFail:launchFail;}
  mine.clear();prepare();const fresh=start();act(fresh,'add',{food:'apple'});act(fresh,'make',{method});if(method==='mash')act(fresh,'press',{index:0,food:'apple'});act(fresh,'serve');flush();fresh.dragStart(dragEvent(fresh));flush();measurements.shift()(method==='mash'?[...geometry,{left:100,top:300,width:200,height:100}]:geometry);if(method==='mash'){fresh.dragMove({...dragEvent(fresh),touches:[{identifier:1,clientX:220,clientY:220}]});assert.equal(fresh.data.scoopLoaded,true);}const active=fresh._drag,freshData=JSON.stringify(fresh.data),saved=JSON.stringify([...storage]),write=writes,nav=navigation.length;
  if(kind==='query')query(method==='mash'?[...geometry,{left:100,top:300,width:200,height:100}]:geometry);else if(kind==='render')render();else if(kind==='hide')old.onHide();else if(kind==='unload')old.onUnload();else if(delayed)delayed();else old['drag'+kind[0].toUpperCase()+kind.slice(1)](stale);
  flush();assert.equal(writes,write,kind+'旧手势零写');assert.equal(navigation.length,nav);assert.equal(JSON.stringify([...storage]),saved);assert.strictEqual(fresh._drag,active);assert.equal(JSON.stringify(fresh.data),freshData);assert.equal(timers.size,1);assert.ok(timers.has(fresh._timer));
  old.onUnload();flush();assert.equal(writes,write);assert.equal(timers.size,1);wx.navigateBack=back;wx.reLaunch=launch;fresh.onUnload();assert.equal(measurements.length,0);
 }
 // Native sound callbacks must be the first old entry after clear, in this same cache.
 const snackAudios=[],snackOptions=[],snackInterruptions=new Set();
 wx.setInnerAudioOption=o=>snackOptions.push(o);wx.createInnerAudioContext=()=>{const a={src:'',loop:false,autoplay:false,obeyMuteSwitch:true,volume:1,plays:0,stops:0,destroyed:false,play(){this.plays++;},stop(){this.stops++;},destroy(){this.destroyed=true;},onError(fn){this.error=fn;}};snackAudios.push(a);return a;};
 wx.onAudioInterruptionBegin=fn=>snackInterruptions.add(fn);wx.offAudioInterruptionBegin=fn=>snackInterruptions.delete(fn);
 const sound=p=>{flush();p.soundAction(event({snackToken:p.data.snackToken,enabled:p.data.soundEnabled?'on':'off'}));};
 const mash=p=>{act(p,'add',{food:'apple'});act(p,'add',{food:'strawberry'});act(p,'make',{method:'mash'});act(p,'press',{index:1,food:'strawberry'});act(p,'press',{index:0,food:'apple'});act(p,'serve');};
 for(const kind of ['error','option','interruption'])for(const peer of ['unprepared','audio','scoop']){
  mine.clear();prepare();const old=start();mash(old);sound(old);act(old,'taste');flush();assert.equal(old.data.cues[0].reaction.key,'sa');assert.match(snackAudios.at(-1).src,/snack-audio\/sa.wav$/);
  const stale=kind==='error'?snackAudios.at(-1).error:kind==='option'?snackOptions.at(-1).fail:[...snackInterruptions][0];assert.equal(typeof stale,'function');
  mine.clear();let fresh=null;if(peer!=='unprepared'){prepare();fresh=start();mash(fresh);sound(fresh);act(fresh,'taste');flush();if(peer==='scoop'){fresh.dragStart(dragEvent(fresh));flush();measurements.shift()([...geometry,{left:100,top:300,width:200,height:50}]);fresh.dragMove({...dragEvent(fresh),touches:[{identifier:1,clientX:220,clientY:220}]});assert.equal(fresh.data.scoopLoaded,true);}}
  const saved=JSON.stringify([...storage]),write=writes,nav=navigation.length,snapshot=fresh?JSON.stringify(fresh.data):'',active=fresh?fresh._drag:null,audio=JSON.stringify(snackAudios.map(a=>[a.plays,a.stops,a.destroyed])),listeners=[...snackInterruptions].filter(fn=>fn!==old._audioInterruption);
  stale();flush();assert.equal(writes,write,kind+'旧声音首回调零预算写');assert.equal(navigation.length,nav);assert.equal(JSON.stringify([...storage]),saved);assert.equal(old._visible,false);assert.equal(old.data.total,0);assert.equal(old.data.reactionPose,'neutral');assert.equal(old.data.cues[0].reaction,null);
  if(fresh){assert.equal(JSON.stringify(fresh.data),snapshot);assert.strictEqual(fresh._drag,active);assert.equal(JSON.stringify(snackAudios.slice(-1).map(a=>[a.plays,a.stops,a.destroyed])),JSON.stringify(JSON.parse(audio).slice(-1)));assert.deepEqual([...snackInterruptions],listeners);assert.ok(timers.has(fresh._timer));}else assert.equal(storage.has('family-play:v1'),false);
  old.onUnload();flush();assert.equal(writes,write);fresh?.onUnload();assert.equal(snackInterruptions.size,0);
 }
 // Optional help shares the same real cache and must reject the very first stale callback.
 const helpAct=(p,action,extra={})=>{flush();p.helpAction(event({action,snackToken:p.data.snackToken,...extra}));};
 for(const kind of ['open','tab','close','render','budget','hide','unload','back-fail','launch-fail']){
  mine.clear();prepare();const old=start();act(old,'add',{food:'apple'});act(old,'make',{method:'mash'});act(old,'press',{index:0,food:'apple'});
  if(kind!=='open')helpAct(old,'help-open');
  const stale=event({action:kind==='open'?'help-open':kind==='tab'?'help-tab':'help-close',tab:'basics',snackToken:old.data.snackToken});
  const tick=timers.get(old._timer),render=kind==='render'?renders.pop():null;let delayed;
  const back=wx.navigateBack,launch=wx.reLaunch;
  if(kind==='back-fail'||kind==='launch-fail'){let backFail,launchFail;wx.navigateBack=o=>{backFail=o.fail;};wx.reLaunch=o=>{navigation.push(o.url);launchFail=o.fail;};act(old,'exit');if(kind==='launch-fail')backFail();delayed=kind==='back-fail'?backFail:launchFail;}
  mine.clear();prepare();const fresh=start();act(fresh,'add',{food:'strawberry'});helpAct(fresh,'help-open');flush();const freshData=JSON.stringify(fresh.data),saved=JSON.stringify([...storage]),write=writes,nav=navigation.length;
  if(render)render();else if(kind==='budget')tick();else if(kind==='hide')old.onHide();else if(kind==='unload')old.onUnload();else if(delayed)delayed();else old.helpAction(stale);
  flush();assert.equal(writes,write,kind+'旧说明首回调零写');assert.equal(navigation.length,nav);assert.equal(JSON.stringify([...storage]),saved);assert.equal(JSON.stringify(fresh.data),freshData);assert.equal(timers.size,1);assert.ok(timers.has(fresh._timer));
  old.helpAction(stale);tick();old.onHide();old.onUnload();flush();assert.equal(old.data.help,null);assert.equal(writes,write);assert.equal(navigation.length,nav);assert.equal(timers.size,1);wx.navigateBack=back;wx.reLaunch=launch;fresh.onUnload();
 }
 // The new kids entry itself, not an earlier cleanup call, must be first after clear.
 for(const boundary of ['first-entry','navigate-fail']){
  mine.clear();prepare();const old=page('kids');old.onLoad();old.onShow();flush();assert.equal(old.data.view,'menu');let delayed;
  const navigate=wx.navigateTo;if(boundary==='navigate-fail'){wx.navigateTo=o=>{delayed=o.fail;};old.openSnackShop();assert.equal(old._visible,false);}
  mine.clear();prepare();const fresh=start(),saved=JSON.stringify([...storage]),nav=navigation.length,write=writes;
  if(delayed)delayed();else old.openSnackShop();flush();assert.equal(writes,write);assert.equal(navigation.length,nav);assert.equal(JSON.stringify([...storage]),saved);assert.equal(old._visible,false);assert.equal(timers.size,1);assert.ok(timers.has(fresh._timer));
  old.openSnackShop();delayed?.();assert.equal(writes,write);assert.equal(navigation.length,nav);assert.equal(timers.size,1);wx.navigateTo=navigate;fresh.onUnload();old.onUnload();
 }
 // Existing cafe guards protect a new snack page as the fresh budget owner too.
 mine.clear();prepare();const old=page('cafe');old.onLoad();old.onShow();const cafeTick=timers.get(old._timer),staleCafe=event({action:'begin-create',cafeToken:old.data.cafeToken});
 mine.clear();prepare();const fresh=start(),saved=JSON.stringify([...storage]),write=writes,nav=navigation.length;
 old.cafeAction(staleCafe);cafeTick();old.onHide();old.onUnload();flush();assert.equal(writes,write);assert.equal(JSON.stringify([...storage]),saved);assert.equal(navigation.length,nav);assert.equal(timers.size,1);assert.ok(timers.has(fresh._timer));fresh.onUnload();
 assert.equal(timers.size,0);
});

test('实际共享cache清除再准备后，团队页旧事件首回调不写新页预算或声音，也不导航滚动',async()=>{
 for(const first of ['slot','resume','menu','home','budget','playTick','demoTick','hide','unload','error','option','interruption','scene']){
  const h=await motionEditSessionFixture();h.prepare();const old=h.team();h.act(old,'sound');
  if(first==='demoTick'){
   h.act(old,'options',{motionSource:'toggle',motionOptionsEpoch:old.data.motionOptionsEpoch});
   h.act(old,'demo',{motionSource:'options',motionOptionsEpoch:old.data.motionOptionsEpoch});
  }else h.act(old,'play');
  if(['slot','resume'].includes(first))h.act(old,'pause');
  const callbacks={slot:()=>old.motionAction(staleSlot),resume:()=>old.motionAction(staleResume),menu:()=>old.menu(),home:()=>old.home(),budget:h.timers.get(old._timer),playTick:h.timers.get(old._motionTimer),demoTick:h.timers.get(old._demoTimer),hide:()=>old.onHide(),unload:()=>old.onUnload(),error:h.audios.at(-1)?.error,option:h.audioOptions.at(-1)?.fail,interruption:[...h.interruptions][0]};
  const staleSlot=h.event(old,'slot',{index:1}),staleResume=h.event(old,'resume');
  if(first==='scene'){h.flush();old.scene({feedback:'待完成的旧场景'});callbacks.scene=h.renders.pop();}
  assert.equal(typeof callbacks[first],'function',first);
  h.clear();const fresh=h.freshSnack();h.time(5000);
  const saved=JSON.stringify([...h.storage]),data=JSON.stringify(fresh.data),counts=h.counts(),nav=[...h.navigation],audio=h.audios.at(-1),plays=audio.plays,listener=fresh._audioInterruption,timer=fresh._timer;
  assert.ok(plays>0);assert.equal(audio.destroyed,false);assert.ok(h.interruptions.has(listener));
  callbacks[first]();h.flush();old.onUnload();h.flush();
  assert.deepEqual(h.counts(),counts,first+'不能写新预算或滚动');assert.equal(JSON.stringify([...h.storage]),saved,first);assert.equal(JSON.stringify(fresh.data),data,first);assert.deepEqual(h.navigation,nav,first);
  assert.equal(audio.destroyed,false,first);assert.equal(audio.plays,plays,first);assert.ok(h.interruptions.has(listener),first);assert.ok(h.timers.has(timer),first);assert.equal(h.timers.size,1,first);fresh.onUnload();assert.equal(h.timers.size,0);
 }
});

test('实际共享cache同代后台及清除失败保作品，成功清除后真实重显接受新代次但不复活旧请求',async()=>{
 const h=await motionEditSessionFixture();h.prepare();const old=h.team();h.act(old,'play');h.act(old,'pause');old.onHide();old.onShow();h.flush();
 assert.equal(old.data.motion.phase,'paused');assert.deepEqual(Array.from(old.data.motion.moves),['wave','clap']);
 const remove=h.wx.removeStorageSync;h.wx.removeStorageSync=()=>{throw Error('存储不可写');};h.clear();h.wx.removeStorageSync=remove;old.onHide();old.onShow();h.flush();
 assert.equal(old.data.motion.phase,'paused');assert.deepEqual(Array.from(old.data.motion.moves),['wave','clap']);
 h.clear();h.prepare();old._pendingMotion=true;old.onShow();h.flush();assert.equal(old.data.view,'menu');assert.equal(old._pendingMotion,false);assert.deepEqual(Array.from(old.data.motion.moves),[null,null]);assert.equal(old._motionTimer,null);assert.equal(old._demoTimer,null);
 old.onUnload();assert.equal(h.timers.size,0);
 const next=h.team();h.clear();next._pendingMotion=true;const counts=h.counts();next.onShow();h.flush();assert.equal(next.data.view,'menu');assert.equal(next._pendingMotion,false);assert.equal(h.counts().writes,counts.writes);assert.equal(h.navigation.at(-1),'/pages/family-home/family-home?prepare=1&destination=team');next.onUnload();
});

test('实际共享cache原生音频工厂同步清除并打开新页后，旧播放不再安装计时器或侵入新音频',async()=>{
 const h=await motionEditSessionFixture();h.prepare();const old=h.team();h.act(old,'sound');const create=h.wx.createInnerAudioContext;let fresh,snapshot;
 h.wx.createInnerAudioContext=()=>{
  const obsolete=create();h.wx.createInnerAudioContext=create;h.clear();fresh=h.freshSnack();
  snapshot={storage:JSON.stringify([...h.storage]),data:JSON.stringify(fresh.data),counts:h.counts(),nav:[...h.navigation],audio:h.audios.at(-1),plays:h.audios.at(-1).plays};return obsolete;
 };
 h.act(old,'play');h.flush();assert.ok(fresh);assert.equal(old._visible,false);assert.equal(old._motionTimer,null);assert.equal(old._demoTimer,null);assert.equal(h.timers.size,1);assert.ok(h.timers.has(fresh._timer));
 assert.equal(JSON.stringify([...h.storage]),snapshot.storage);assert.equal(JSON.stringify(fresh.data),snapshot.data);assert.deepEqual(h.counts(),snapshot.counts);assert.deepEqual(h.navigation,snapshot.nav);assert.equal(snapshot.audio.destroyed,false);assert.equal(snapshot.audio.plays,snapshot.plays);assert.ok(h.audios[0].destroyed);old.onUnload();fresh.onUnload();assert.equal(h.timers.size,0);
});
