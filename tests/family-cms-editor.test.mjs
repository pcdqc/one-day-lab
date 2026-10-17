import test from 'node:test';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as libraryApi from '../scripts/family-library.mjs';
import * as reviewApi from '../tools/family-cms/review-queue.mjs';
import * as coverageApi from '../tools/family-cms/coverage.mjs';
import * as storyApi from '../tools/family-cms/story-editor.mjs';
import * as changesApi from '../scripts/family-changes.mjs';
import * as changesViewApi from '../tools/family-cms/changes-view.mjs';
const canonical=JSON.parse(readFileSync(new URL('../content/family/library.json',import.meta.url)));
// In-memory DOM data model: exercises real event handlers, not browser rendering.
class Element {
 constructor(tag){this.tagName=tag;this.children=[];this.value='';this.dataset={};this.disabled=false;this.textContent='';}
 set value(value){this._value=this.tagName==='textarea'?String(value).replace(/\r\n?/g,'\n'):value;}
 get value(){return this._value;}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=[...nodes];}
 before(){} focus(){this.focused=true;} scrollIntoView(){}
 setAttribute(name,value){this[name]=value;}
 click(){this.onclick?.();}
 querySelector(selector){return this.all().find(x=>x.tagName===selector)??null;}
 all(){return this.children.flatMap(x=>typeof x==='object'?[x,...x.all()]:[]);}
}
async function cms() {
 const ids=new Map();
 const $=s=>{if(!ids.has(s))ids.set(s,new Element(s));return ids.get(s);};
 $('#editor').append($('#fields'),$('#complex'));
 const confirmCalls=[], blobs=[];let accept=true,finishFetch;
 const pending=new Promise(resolve=>{finishFetch=()=>resolve({ok:true,json:async()=>structuredClone(canonical)});});
 const context=vm.createContext({
  document:{querySelector:$,createElement:t=>new Element(t),querySelectorAll:s=>s==='[data-support]'?$('#complex').all().filter(x=>x.dataset.support!==undefined):[]},
  FormData:class{constructor(form){this.form=form;}get(name){return this.form.all().find(x=>x.name===name&&!x.disabled)?.value??null;}},
  fetch:()=>pending,structuredClone,Blob,URL:{createObjectURL:b=>{blobs.push(b);return 'blob:vm';},revokeObjectURL(){}},
  setTimeout(){},crypto:{randomUUID:()=> '12345678-0000-0000-0000-000000000000'},
  confirm:message=>{confirmCalls.push(message);return accept;},window:{addEventListener(){}},
 });
 const code=readFileSync(new URL('../tools/family-cms/app.js',import.meta.url),'utf8').replace(/^import .*;\n/gm,'');
 Object.assign(context,libraryApi,reviewApi,coverageApi,storyApi,changesApi,changesViewApi);
 const state=vm.runInContext(code+'\n({openRow,ready,state:()=>({library,kind,selected,draftRow,dirty,unexported,storyCursor,storyEpoch,comparisonBase,comparisonBaseOrigin,changeEpoch,changeReport})})',context);
 return {$,state:state.state,open:state.openRow,finish:async()=>{finishFetch();await state.ready;},confirmCalls,setConfirm:v=>{accept=v;},blobs};
}
const fileEvent = text => ({target:{files:[{size:1000,text}],value:'draft.json'}});
function edited(note) { const draft=structuredClone(canonical); draft.books[0].notes+=note; return draft; }
async function exported(h) { h.$('#export').onclick(); return JSON.parse(await h.blobs.at(-1).text()); }

test('CMS启动读取晚到不覆盖已导入草稿或清除未导出状态',async()=>{
 const h=await cms(), draft=edited(' 启动竞态测试');
 h.$('#new').onclick(); h.$('#export').onclick(); assert.equal(h.blobs.length,0);
 await h.$('#import').onchange(fileEvent(async()=>JSON.stringify(draft)));
 const status=h.$('#status').textContent;
 await h.finish();
 assert.equal(h.state().library.books[0].notes,draft.books[0].notes);
 assert.equal(h.state().unexported,true); assert.equal(h.$('#status').textContent,status);
 assert.equal(h.confirmCalls.length,1);
 assert.equal(h.$('#age').children.length,canonical.ages.length+1);
 assert.equal((await exported(h)).books[0].notes,draft.books[0].notes);
});
test('CMS拒绝或取消启动期导入不阻止初始载入',async()=>{
 for(const mode of ['invalid','cancel']) {
  const h=await cms(); if(mode==='cancel')h.setConfirm(false);
  await h.$('#import').onchange(fileEvent(async()=>mode==='invalid'?'{}':JSON.stringify(edited(' 不应保存'))));
  await h.finish(); assert.equal(h.state().library.books[0].notes,canonical.books[0].notes);
  assert.equal(h.state().unexported,false);
 }
});
test('CMS连续选文件时只处理最后一次，旧读取成功或失败均不覆盖新结果',async()=>{
 for(const outcome of ['valid','invalid','reject']) {
  const h=await cms(); await h.finish();
  let resolve,reject;const old=new Promise((yes,no)=>{resolve=yes;reject=no;});
  const pending=h.$('#import').onchange(fileEvent(()=>old));
  const draft=edited(' 最后所选文件');
  await h.$('#import').onchange(fileEvent(async()=>JSON.stringify(draft)));
  const status=h.$('#status').textContent;
  if(outcome==='reject')reject(Error('旧读取失败'));else resolve(outcome==='valid'?JSON.stringify(edited(' 过时文件')):'{}');
  await pending;
  assert.equal(h.state().library.books[0].notes,draft.books[0].notes);
  assert.equal(h.$('#status').textContent,status);assert.equal(h.confirmCalls.length,1);
 }
});
test('CMS题目主题来自关联知识，筛选分页及清空不遗漏题目',async()=>{
 const h=await cms();await h.finish();h.$('#kind').value='questions';h.$('#kind').onchange();
 for(const topic of new Set(canonical.knowledge.map(k=>k.topic))) {
  h.$('#topic').value=topic;h.$('#topic').oninput();
  const expected=canonical.questions.filter(q=>canonical.knowledge.find(k=>k.id===q.knowledgeId).topic.includes(topic)).map(q=>q.id);
  const actual=[];
  do { actual.push(...h.$('#list').children.map(b=>b.textContent.split(' · ')[0])); if(h.$('#next').disabled)break;h.$('#next').onclick(); } while(true);
  assert.deepEqual(actual,expected,topic);
 }
 h.$('#topic').value='';h.$('#topic').oninput();assert.equal(h.$('#count').textContent,`${canonical.questions.length} / ${canonical.questions.length} 条`);
});
const fieldValue=(h,name,value)=>{h.$('#fields').all().find(x=>x.name===name).value=value;h.$('#editor').oninput();};
const save=h=>h.$('#editor').onsubmit({preventDefault(){}});
test('CMS改主张会失效旧核对记录，备注不影响，复核须另行明确保存',async()=>{
 const h=await cms();await h.finish();const before=canonical.knowledge[0];
 h.open('knowledge',before);fieldValue(h,'note',(before.note??'')+' 编辑备注');save(h);
 assert.equal(h.state().library.knowledge[0].verification,'source-checked');
 fieldValue(h,'claim',before.claim+' 本轮修改措辞。');save(h);
 let row=h.state().library.knowledge[0];
 assert.equal(row.verification,'needs-review');assert.equal(row.checkedBy,'');assert.equal(row.checkedAt,'');
 assert.equal(h.$('#fields').all().find(x=>x.name==='verification').value,'needs-review');
 assert.ok(reviewApi.questionReviewQueue(h.state().library).filter(q=>q.knowledgeId===row.id).every(q=>q.needsKnowledgeVerification));
 fieldValue(h,'verification','source-checked');fieldValue(h,'checkedBy','明确重新核对的测试记录');fieldValue(h,'checkedAt','2026-10-17');save(h);
 row=h.state().library.knowledge[0];assert.equal(row.verification,'source-checked');
 assert.equal((await exported(h)).knowledge[0].checkedBy,'明确重新核对的测试记录');
});
test('CMS修改来源使直接及依赖它的知识待核对，日期与书目备注不失效',async()=>{
 const h=await cms();await h.finish();
 const draft=structuredClone(canonical);
 const original=draft.sources[0],dependent=draft.sources.find(s=>s.id!==original.id);
 dependent.dependsOn=[original.id];
 const direct=draft.knowledge[0],indirect=draft.knowledge.find(k=>k.id!==direct.id);
 direct.supports=[{...direct.supports[0],sourceId:original.id}];
 indirect.supports=[{...indirect.supports[0],sourceId:dependent.id}];
 await h.$('#import').onchange(fileEvent(async()=>JSON.stringify(draft)));
 h.open('sources',h.state().library.sources[0]);fieldValue(h,'checkedAt','2026-10-18');save(h);
 assert.equal(h.state().library.knowledge.find(k=>k.id===direct.id).verification,'source-checked');
 fieldValue(h,'boundary',original.boundary+' 修改来源适用范围。');save(h);
 for(const id of [direct.id,indirect.id])assert.equal(h.state().library.knowledge.find(k=>k.id===id).verification,'needs-review');
 const untouched=draft.knowledge.find(k=>!k.supports.some(s=>[original.id,dependent.id].includes(s.sourceId)));
 if(untouched)assert.equal(h.state().library.knowledge.find(k=>k.id===untouched.id).verification,untouched.verification);
 const book=h.state().library.books[0];h.open('books',book);fieldValue(h,'notes',book.notes+' 编辑备注');save(h);
 assert.deepEqual(libraryApi.validateLibrary(await exported(h)),[]);
});

test('CMS整库导入导出保留剧情有限状态，普通编辑不丢变体，非法状态保留原草稿',async()=>{
 const h=await cms();await h.finish();
 await h.$('#import').onchange(fileEvent(async()=>JSON.stringify(canonical)));
 assert.deepEqual((await exported(h)).stories,canonical.stories);
 h.open('books',h.state().library.books[0]);fieldValue(h,'notes',canonical.books[0].notes+' CMS往返夹具');save(h);
 const before=await exported(h);assert.deepEqual(before.stories,canonical.stories);
 const invalid=structuredClone(before);invalid.stories.find(s=>s.id==='truck').rounds[2].variants[0].when='invalid';
 await h.$('#import').onchange(fileEvent(async()=>JSON.stringify(invalid)));
 assert.deepEqual((await exported(h)).stories,canonical.stories);
 assert.equal(h.state().library.books[0].notes,before.books[0].notes);
});

const target = (storyId, roundIndex, when = null) => ({ storyId, roundIndex, when });
const storyOf = (h, id = 'truck') => h.state().library.stories.find(s => s.id === id);
const control = (h, name) => h.$('#complex').all().find(x => x.name === name);
const sceneName = field => `story-scene-${field}`;
const cardName = (id, field) => `story-card-${id}-${field}`;
function textEdit(h, name, value) { const input = control(h, name); assert.ok(input, name); input.value = value; input.oninput(); h.$('#editor').oninput(); }
function round(h, index) { const select = control(h, 'story-round'); select.value = String(index); select.onchange(); }
function variant(h, when) { const select = control(h, 'story-variant'); select.value = when; select.onchange(); }
function errors(h) { return h.$('#complex').all().filter(x => x.tagName === 'button' && x.textContent.includes(' → ')); }
function viewText(h) { return h.$('#complex').all().map(x => x.textContent).join('\n'); }
const plain = value => JSON.parse(JSON.stringify(value));

test('剧情补丁逐一覆盖34目标的510文本，深比较隔离其他字段，保留原始字符串', () => {
 let targets = 0, edits = 0;
 for (const story of canonical.stories) for (const t of storyApi.storyTargets(story)) {
  targets++;
  const content = storyApi.storyContent(story, t);
  const fields = [...storyApi.sceneFields.map(field => ({field})), ...content.options.flatMap(c => storyApi.cardFields.map(field => ({field,cardId:c.id})))];
  for (const {field,cardId} of fields) {
   const expected = structuredClone(story), expectedContent = storyApi.storyContent(expected,t);
   const value = `  原始 ${field} 文案\n `;
   if (cardId === undefined) expectedContent[field] = value;
   else expectedContent.options.find(c => c.id === cardId)[field] = value;
   const patch = cardId === undefined ? {[field]:value} : {options:[{id:cardId,[field]:value}]};
   const before = JSON.stringify(story), result = storyApi.patchStoryText(story,t,patch);
   assert.deepEqual(result,expected);assert.equal(JSON.stringify(story),before);edits++;
  }
 }
 assert.equal(targets,34);assert.equal(edits,510);
 const legacy = structuredClone(canonical.stories.find(s => s.id === 'shoes'));
 legacy.rounds.forEach((r,i) => r.options.forEach(c => c.id=`r${i}-${c.id}`));
 const t = target('shoes',2), before = structuredClone(legacy);
 const result = storyApi.patchStoryText(legacy,t,{options:[{id:legacy.rounds[2].options[0].id,feedback:'仅本回合'}]});
 before.rounds[2].options[0].feedback='仅本回合';assert.deepEqual(result,before);
 const truck = canonical.stories.find(s=>s.id==='truck'), valid = target('truck',2,'shared');
 for (const patch of [{cost:1},{scene:2},{scene:null},{options:[{id:'guide',setPlayPlan:'shared'}]},{options:[{id:'guide',progress:2}]},{options:[{id:'missing',feedback:'错误'}]},{options:[{id:'guide'},{id:'guide'}]}]) assert.throws(()=>storyApi.patchStoryText(truck,valid,patch));
 for(const bad of [target('missing',2,'shared'),target('truck',2),target('truck',2,'unknown'),target('truck',0,'shared'),target('truck',4),{...valid,extra:true}]) assert.throws(()=>storyApi.patchStoryText(truck,bad,{scene:'错误'}));
 const ambiguous=structuredClone(truck);ambiguous.rounds[2].variants[1].when='shared';assert.throws(()=>storyApi.storyTargets(ambiguous));
 const future=structuredClone(truck);future.rounds[0].newRule=true;assert.throws(()=>storyApi.storyTargets(future));
});

test('纯诊断按原始长度与schema定位边界，不将文本语义当校验结果', () => {
 for(const id of ['shoes','truck']) {
  const story=structuredClone(canonical.stories.find(s=>s.id===id)),t=target(id,0),content=storyApi.storyContent(story,t);
  const maxLabel=id==='truck'?12:30;
  content.options[0].label='字'.repeat(maxLabel);assert.deepEqual(storyApi.diagnoseStoryText(story),[]);
  content.options[0].label+=' ';assert.ok(storyApi.diagnoseStoryText(story).some(e=>e.field==='label'&&e.cardId===content.options[0].id));
  content.options[0].label=' ';content.options[0].feedback='字'.repeat(500);
  assert.ok(!storyApi.diagnoseStoryText(story).some(e=>e.field==='feedback'));
  content.options[0].feedback+=' ';assert.ok(storyApi.diagnoseStoryText(story).some(e=>e.field==='feedback'));
  content.lowSpaceFeedback=undefined; // A future unknown field is refused, never silently normalized.
  assert.throws(()=>storyApi.diagnoseStoryText(story));delete content.lowSpaceFeedback;
  if(id==='truck') {content.scene='场';content.openScene='字'.repeat(58);assert.ok(!storyApi.diagnoseStoryText(story).some(e=>e.field==='openScene'));content.openScene+=' ';assert.ok(storyApi.diagnoseStoryText(story).some(e=>e.field==='openScene'));}
  else {content.scene='字'.repeat(80);content.openScene='字'.repeat(500);assert.ok(!storyApi.diagnoseStoryText(story).some(e=>['scene','openScene'].includes(e.field)));content.scene+=' ';content.openScene+=' ';assert.equal(storyApi.diagnoseStoryText(story).filter(e=>['scene','openScene'].includes(e.field)).length,2);}
 }
 const draft=structuredClone(canonical), truck=draft.stories.find(s=>s.id==='truck');
 truck.rounds[2].variants[0].options.find(c=>c.id==='guide').feedback='这次两人仍按共同运料继续。';
 assert.deepEqual(libraryApi.validateLibrary(draft),[]);assert.deepEqual(storyApi.diagnoseStoryText(truck),[]);
 assert.equal(truck.rounds[2].variants[0].options.find(c=>c.id==='guide').setPlayPlan,'turns');
});

test('剧情同故事跨分支保留草稿、只保存文本，取消回到最后页面保存并保留其他未导出修改',async()=>{
 const h=await cms();await h.finish();
 h.open('books',h.state().library.books[0]);fieldValue(h,'notes',canonical.books[0].notes+' 已保存备注');save(h);
 const before=plain(h.state().library);
 h.open('stories',storyOf(h));round(h,2);
 const shared='  共同分支反馈  ',turns='轮流分支反馈';
 textEdit(h,cardName('guide','feedback'),shared);variant(h,'turns');textEdit(h,cardName('guide','feedback'),turns);variant(h,'shared');
 assert.equal(control(h,cardName('guide','feedback')).value,shared);
 assert.match(viewText(h),/未保存/);assert.equal(h.confirmCalls.length,0);
 assert.equal(h.state().dirty,true);h.$('#export').onclick();assert.equal(h.blobs.length,0);
 assert.deepEqual(plain(h.state().library),before);
 save(h);const expected=structuredClone(before),truck=expected.stories.find(s=>s.id==='truck');
 truck.rounds[2].variants[0].options.find(c=>c.id==='guide').feedback=shared;
 truck.rounds[2].variants[1].options.find(c=>c.id==='guide').feedback=turns;
 assert.deepEqual(plain(h.state().library),expected);assert.equal(h.state().dirty,false);assert.equal(h.state().unexported,true);
 assert.deepEqual(plain(h.state().storyCursor),target('truck',2,'shared'));
 textEdit(h,cardName('guide','feedback'),'不保存的共同分支');variant(h,'turns');textEdit(h,cardName('guide','feedback'),'不保存的轮流分支');
 h.setConfirm(false);h.$('#story-cancel').onclick();assert.equal(h.state().dirty,true);assert.equal(control(h,cardName('guide','feedback')).value,'不保存的轮流分支');
 h.setConfirm(true);h.$('#story-cancel').onclick();assert.equal(h.state().dirty,false);assert.equal(h.state().unexported,true);
 assert.equal(control(h,cardName('guide','feedback')).value,turns);assert.deepEqual(plain(h.state().library),expected);
 assert.deepEqual(plain(h.state().draftRow),truck);assert.equal(h.state().storyCursor.when,'turns');
});

test('拒绝换故事、类别及关联链接保留游标与输入；故事过滤和新增隔离后恢复原五类',async()=>{
 const h=await cms();await h.finish();h.$('#topic').value='无匹配';h.$('#stage').value='done';
 h.$('#kind').value='stories';h.$('#kind').onchange();
 assert.equal(h.$('#topic').value,'');assert.equal(h.$('#stage').value,'');
 for(const id of ['#new','#topic-filter','#stage-filter'])assert.equal(h.$(id).hidden,true);
 assert.equal(h.$('#list').children.length,8);h.$('#new').onclick();assert.equal(h.state().selected,'');
 h.$('#age').value=canonical.stories[0].age;h.$('#age').oninput();assert.equal(h.$('#list').children.length,canonical.stories.filter(s=>s.age===canonical.stories[0].age).length);
 h.open('stories',storyOf(h));round(h,2);variant(h,'turns');textEdit(h,cardName('help','feedback'),'尚未保存的输入');h.setConfirm(false);
 const confirmations=h.confirmCalls.length;h.open('stories',storyOf(h,'shoes'));h.$('#kind').value='questions';h.$('#kind').onchange();h.$('#links').children[0].onclick();assert.equal(h.confirmCalls.length,confirmations+3);
 assert.equal(h.state().kind,'stories');assert.equal(h.$('#kind').value,'stories');assert.equal(h.state().selected,'truck');
 assert.deepEqual(plain(h.state().storyCursor),target('truck',2,'turns'));assert.equal(control(h,cardName('help','feedback')).value,'尚未保存的输入');
 h.setConfirm(true);const linked=h.state().draftRow.unitIds[0];h.$('#links').children[0].onclick();assert.equal(h.state().kind,'knowledge');assert.equal(h.state().selected,linked);
 for(const type of ['books','knowledge','scenarios','questions','sources']) {
  h.$('#kind').value=type;h.$('#kind').onchange();for(const id of ['#new','#topic-filter','#stage-filter'])assert.equal(h.$(id).hidden,false);
  assert.equal(h.state().storyCursor,null);h.open(type,h.state().library[type][0]);assert.equal(h.$('#story-cancel').hidden,true);save(h);assert.deepEqual(libraryApi.validateLibrary(h.state().library),[]);
 }
});

test('两个隐藏分支的同名反馈错误均定位且保留所有输入，整库错误仍阻止保存',async()=>{
 const h=await cms();await h.finish();h.open('stories',storyOf(h));round(h,2);textEdit(h,cardName('guide','feedback'),'');
 round(h,3);variant(h,'turns');textEdit(h,cardName('guide','lowTimeFeedback'),'   ');round(h,0);textEdit(h,cardName('listen','feedback'),'当前可见修改');
 const before=plain(h.state().library);save(h);
 assert.deepEqual(plain(h.state().library),before);assert.equal(h.state().dirty,true);
 assert.equal(errors(h).length,2);assert.match(errors(h)[0].textContent,/第 3 轮.*shared.*guide.*普通反馈/);assert.match(errors(h)[1].textContent,/第 4 轮.*turns.*guide.*低余裕反馈/);
 errors(h)[0].onclick();assert.equal(control(h,cardName('guide','feedback')).value,'');assert.equal(control(h,cardName('guide','feedback'))['aria-invalid'],'true');assert.equal(control(h,cardName('guide','feedback')).focused,true);
 textEdit(h,cardName('guide','feedback'),'补全共同分支');errors(h)[1].onclick();assert.equal(control(h,cardName('guide','lowTimeFeedback')).value,'   ');textEdit(h,cardName('guide','lowTimeFeedback'),'补全轮流分支');
 round(h,0);assert.equal(control(h,cardName('listen','feedback')).value,'当前可见修改');save(h);assert.equal(h.state().dirty,false);assert.equal(errors(h).length,0);
 // Simulate an unrelated structural error in the page library, without inventing a field target.
 h.state().library.sources[0].url='invalid-url';textEdit(h,cardName('listen','feedback'),'全库错误不得绕过');const invalidBefore=plain(h.state().library);save(h);
 assert.deepEqual(plain(h.state().library),invalidBefore);assert.equal(h.state().dirty,true);assert.equal(errors(h).length,0);assert.match(h.$('#status').textContent,/来源|URL|网址/);
});

test('旧编辑回调在分支重绘、取消重开和同ID整库替换后失效；失败/取消导入不失效',async()=>{
 const h=await cms();await h.finish();h.open('stories',storyOf(h));round(h,2);
 function capture() {
  const input=control(h,cardName('guide','feedback')),r=control(h,'story-round'),v=control(h,'story-variant');
  return {input:()=>{input.value='旧回调不可写入';input.oninput();},round:()=>{r.value='0';r.onchange();},variant:()=>{v.value='turns';v.onchange();},save:h.$('#editor').onsubmit,cancel:h.$('#story-cancel').onclick};
 }
 const staleBranch=capture();variant(h,'turns');
 const staleCancel=capture();textEdit(h,cardName('guide','feedback'),'稍后放弃');h.$('#story-cancel').onclick();
 const staleOpen=capture();h.open('stories',storyOf(h));round(h,2);
 const oldImport=capture(),oldList=h.$('#list').children.find(b=>b.textContent.startsWith('truck ·')).onclick,oldLink=h.$('#links').children[0].onclick;const imported=structuredClone(canonical);imported.stories.find(s=>s.id==='truck').rounds[2].variants[0].options.find(c=>c.id==='guide').feedback='导入的新同ID剧情';
 await h.$('#import').onchange(fileEvent(async()=>JSON.stringify(imported)));assert.equal(h.state().storyCursor,null);h.open('stories',storyOf(h));round(h,2);
 const stateBefore=plain(h.state());for(const callbacks of [staleBranch,staleCancel,staleOpen,oldImport])for(const [name,fn] of Object.entries(callbacks))fn(name==='save'?{preventDefault(){}}:undefined);
 oldList();oldLink();assert.deepEqual(plain(h.state()),stateBefore);assert.equal(control(h,cardName('guide','feedback')).value,'导入的新同ID剧情');
 const valid=control(h,cardName('guide','feedback')),epoch=h.state().storyEpoch;
 textEdit(h,cardName('guide','feedback'),'导入失败时保留的草稿');await h.$('#import').onchange(fileEvent(async()=>'{invalid'));
 assert.equal(h.state().storyEpoch,epoch);assert.equal(h.state().dirty,true);
 h.setConfirm(false);await h.$('#import').onchange(fileEvent(async()=>JSON.stringify(canonical)));assert.equal(h.state().storyEpoch,epoch);
 valid.value='旧编辑仍有效';valid.oninput();save(h);assert.equal(storyOf(h).rounds[2].variants[0].options.find(c=>c.id==='guide').feedback,'旧编辑仍有效');
 const out=await exported(h);await h.$('#import').onchange(fileEvent(async()=>JSON.stringify(out))); // canceled replacement also retains the saved story
 assert.deepEqual(plain(h.state().library),out);
 h.setConfirm(true);await h.$('#import').onchange(fileEvent(async()=>JSON.stringify(out)));assert.deepEqual((await exported(h)).stories,out.stories);
});

test('无变化保存含先改再还原不制造或吞掉unexported，不trim未修改字段',async()=>{
 for(const pending of [false,true]) {
  const h=await cms();await h.finish();
  if(pending){h.open('books',h.state().library.books[0]);fieldValue(h,'notes',canonical.books[0].notes+' 尚未导出');save(h);}
  const before=plain(h.state().library);h.open('stories',storyOf(h));round(h,2);
  save(h);assert.equal(h.state().unexported,pending);
  const input=control(h,cardName('guide','feedback')),old=input.value;textEdit(h,input.name,old+' 改动');assert.equal(h.state().dirty,true);textEdit(h,input.name,old);save(h);
  assert.equal(h.state().dirty,false);assert.equal(h.state().unexported,pending);assert.deepEqual(plain(h.state().library),before);
 }
 const h=await cms();await h.finish();const incoming=structuredClone(canonical);incoming.stories.find(s=>s.id==='shoes').rounds[0].options[0].feedback='  原始首尾空白\r\n下一行\r第三行  ';
 await h.$('#import').onchange(fileEvent(async()=>JSON.stringify(incoming)));await exported(h);h.open('stories',storyOf(h,'shoes'));assert.equal(control(h,cardName('listen','feedback')).value.includes('\r'),false);save(h);
 assert.equal(h.state().unexported,false);assert.deepEqual(plain(h.state().library),incoming);
});

test('只读规则与反馈适用范围展示，未知新结构只读保留',async()=>{
 const h=await cms();await h.finish();h.open('stories',storyOf(h));
 assert.match(viewText(h),/第1轮在游戏中不显示/);round(h,2);
 const text=viewText(h);assert.match(text,/正在编辑：第 3 轮 → 共同运料/);assert.match(text,/本牌执行后约定：轮流使用/);assert.match(text,/不改约定/);assert.match(text,/help 且出牌前空间≤1/);assert.match(text,/listen 且出牌前余裕≤2/);assert.match(text,/当前风格不会调用/);assert.match(text,/结构有效不等于文案语义一致/);
 assert.equal(h.$('#complex').all().filter(x=>x.tagName==='textarea').length,15);
 assert.ok(!h.$('#complex').all().some(x=>['cost','space','progress','id','setPlayPlan','version'].includes(x.name)));
 const future=structuredClone(storyOf(h));future.rounds[0].unknownRule=true;h.open('stories',future);
 assert.equal(h.$('#save').hidden,true);assert.match(viewText(h),/仅供查看/);assert.equal(h.state().draftRow.rounds[0].unknownRule,true);save(h);assert.equal(storyOf(h).rounds[0].unknownRule,undefined);
});


test('旧错误定位链接在同ID整库替换后失效，当前关联导航不会打开旧库快照',async()=>{
 const h=await cms();await h.finish();h.open('stories',storyOf(h));round(h,2);textEdit(h,cardName('guide','feedback'),'');save(h);
 const oldError=errors(h)[0].onclick,oldSubmit=h.$('#editor').onsubmit,oldCancel=h.$('#story-cancel').onclick,oldLink=h.$('#links').children[0].onclick;
 const incoming=structuredClone(canonical),knowledgeId=storyOf(h).unitIds[0];incoming.knowledge.find(k=>k.id===knowledgeId).note='新库中的关联记录';
 await h.$('#import').onchange(fileEvent(async()=>JSON.stringify(incoming)));h.open('stories',storyOf(h));round(h,3);variant(h,'turns');
 textEdit(h,cardName('guide','feedback'),'新编辑仍保留');const before=plain(h.state());
 oldError();oldSubmit({preventDefault(){}});oldCancel();oldLink();assert.deepEqual(plain(h.state()),before);
 save(h);h.$('#links').children[0].onclick();assert.equal(h.state().kind,'knowledge');assert.equal(h.state().draftRow.note,'新库中的关联记录');
 fieldValue(h,'note','基于新库继续编辑');save(h);assert.equal(storyOf(h).rounds[3].variants.find(v=>v.when==='turns').options.find(c=>c.id==='guide').feedback,'新编辑仍保留');
});

function expandChanges(h) {
 h.$('#changes').open=true; h.$('#changes').ontoggle();
 function visit(parent) { for (const child of parent.children) { if (child.tagName==='details') { child.open=true;child.ontoggle?.(); } if(child.children)visit(child); } }
 visit(h.$('#changes-body'));
 return h.$('#changes-body').all();
}
const changeText=h=>h.$('#changes-body').all().map(n=>n.textContent).join('\n');
test('变化基线取首次接受的库，迟到启动、取消及无效导入不替换；成功再导入累积比较',async()=>{
 const h=await cms();assert.match(h.$('#changes-notice').textContent,/未保存表单/);assert.equal(h.state().comparisonBase,null);
 const first=edited(' 首次文件');await h.$('#import').onchange(fileEvent(async()=>JSON.stringify(first)));
 const base=h.state().comparisonBase,report=h.state().changeReport,epoch=h.state().changeEpoch;
 assert.notEqual(base,h.state().library);assert.equal(report.sameSnapshot,true);assert.match(h.state().comparisonBaseOrigin,/首次导入/);
 await h.finish();assert.equal(h.state().comparisonBase,base);assert.equal(h.state().changeReport,report);
 h.setConfirm(false);await h.$('#import').onchange(fileEvent(async()=>JSON.stringify(canonical)));
 h.setConfirm(true);await h.$('#import').onchange(fileEvent(async()=>'{'));
 assert.equal(h.state().changeEpoch,epoch);assert.equal(h.state().changeReport,report);
 await h.$('#import').onchange(fileEvent(async()=>JSON.stringify(canonical)));
 assert.equal(h.state().comparisonBase,base);assert.equal(h.state().changeEpoch,epoch+1);
 assert.equal(h.state().changeReport.sameSnapshot,false);assert.match(h.$('#changes-summary').textContent,/整库替换/);
 assert.equal(h.state().changeReport.collections.books.rows[0].fields.find(f=>f.field==='notes').before,first.books[0].notes);
 const report2=h.state().changeReport;await exported(h);assert.equal(h.state().changeReport,report2);assert.equal(h.state().unexported,false);
 const fresh=await cms();await fresh.finish();assert.equal(fresh.state().changeReport.sameSnapshot,true);
});
test('变化面板只看已保存值，展开不收集表单、不改变筛选和焦点；字段纯文本且完整',async()=>{
 const h=await cms();await h.finish();const base=h.state().comparisonBase;
 const evil='<img src=x onerror="alert(1)">\n完整原文';
 h.open('books',h.state().library.books[0]);fieldValue(h,'notes',canonical.books[0].notes+evil);save(h);
 const saved=h.state().changeReport;assert.equal(saved.projection.changed,false);
 fieldValue(h,'notes','尚未保存，不能读入报告');h.$('#search').value='保留过滤';
 const draft=plain(h.state().draftRow),state=h.state(),focused=h.$('#itemTitle').focused;
 const nodes=expandChanges(h);
 assert.equal(h.state().changeReport,saved);assert.equal(h.state().comparisonBase,base);assert.deepEqual(plain(h.state().draftRow),draft);
 assert.equal(h.state().dirty,true);assert.equal(h.state().unexported,state.unexported);assert.equal(h.$('#search').value,'保留过滤');assert.equal(h.$('#itemTitle').focused,focused);
 assert.match(h.$('#changes-notice').textContent,/有未保存输入/);assert.ok(nodes.some(n=>n.tagName==='pre'&&n.textContent.endsWith(evil)));
 assert.equal(nodes.some(n=>n.tagName==='img'||n.tagName==='script'),false);assert.doesNotMatch(changeText(h),/尚未保存，不能读入报告/);
 assert.equal(h.$('#fields').all().find(n=>n.name==='notes').value,'尚未保存，不能读入报告');
});
test('变化导航沿用未保存确认，旧按钮和旧延迟展开回调在整库替换后无效',async()=>{
 const h=await cms();await h.finish();const k=h.state().library.knowledge[0];
 h.open('knowledge',k);fieldValue(h,'boundary',k.boundary+' 本轮边界修改。');save(h);
 h.$('#changes').open=true;h.$('#changes').ontoggle();
 const oldLazy=h.$('#changes-body').children.find(n=>n.tagName==='details');
 const nodes=expandChanges(h),button=nodes.find(n=>n.tagName==='button'&&n.textContent===`查看当前知识：${k.id}`);assert.ok(button);
 h.open('books',h.state().library.books[0]);fieldValue(h,'notes','保留草稿');h.setConfirm(false);
 const before=h.state();button.onclick();assert.equal(h.state().draftRow,before.draftRow);assert.equal(h.state().kind,'books');assert.equal(h.state().dirty,true);
 h.setConfirm(true);button.onclick();assert.equal(h.state().selected,k.id);assert.equal(h.state().dirty,false);
 await h.$('#import').onchange(fileEvent(async()=>JSON.stringify(canonical)));h.open('books',h.state().library.books[0]);
 const replaced=h.state(),childCount=oldLazy.children.length;button.onclick();oldLazy.open=true;oldLazy.ontoggle();
 assert.equal(h.state().draftRow,replaced.draftRow);assert.equal(oldLazy.children.length,childCount);
});
test('剧情输入、切分支及取消不更新已保存比较；保存成功才增加代次',async()=>{
 const h=await cms();await h.finish();h.open('books',h.state().library.books[0]);fieldValue(h,'notes',canonical.books[0].notes+' 保留变化');save(h);
 const epoch=h.state().changeEpoch,report=h.state().changeReport;h.open('stories',storyOf(h));
 textEdit(h,sceneName('scene'),'供模型回归的新场景文字');round(h,1);expandChanges(h);
 assert.equal(h.state().changeReport,report);assert.equal(h.state().changeEpoch,epoch);assert.match(h.$('#changes-notice').textContent,/有未保存/);
 h.$('#story-cancel').onclick();assert.equal(h.state().changeReport,report);assert.equal(h.state().dirty,false);
 textEdit(h,sceneName('scene'),'已保存的剧情场景变化');save(h);
 assert.equal(h.state().changeEpoch,epoch+1);assert.equal(h.state().changeReport.collections.stories.rows.length,1);
 assert.equal(h.state().changeReport.collections.books.rows.length,1);
 const saved=h.state().changeReport; textEdit(h,sceneName('scene'),'');save(h);
 assert.equal(h.state().changeReport,saved);assert.equal(h.state().changeEpoch,epoch+1);assert.equal(h.state().dirty,true);
});
test('比较容量失败独立于成功导入保存，清除旧报告但保留基线、完整导出和编辑能力',async()=>{
 const h=await cms();await h.finish();h.open('books',h.state().library.books[0]);fieldValue(h,'notes',canonical.books[0].notes+' 先前变化');save(h);
 const button=expandChanges(h).find(n=>n.tagName==='button'),base=h.state().comparisonBase;
 const large=structuredClone(canonical);
 while(large.sources.length<=changesApi.COMPARE_LIMITS.sources)large.sources.push({...large.sources[0],id:`capacity-source-${large.sources.length}`});
 assert.deepEqual(libraryApi.validateLibrary(large),[]);
 await h.$('#import').onchange(fileEvent(async()=>JSON.stringify(large)));
 assert.equal(h.state().changeReport,null);assert.equal(h.state().comparisonBase,base);assert.equal(h.state().dirty,false);assert.equal(h.state().unexported,true);
 assert.match(h.$('#status').textContent,/整库已载入/);assert.match(h.$('#changes-summary').textContent,/无法比较/);assert.match(changeText(h),/超出比较容量/);
 assert.equal(h.$('#changes-body').all().some(n=>n.tagName==='button'),false);button.onclick();assert.equal(h.state().selected,'');
 h.open('books',h.state().library.books[0]);fieldValue(h,'notes',large.books[0].notes+' 超限后仍可保存');save(h);
 assert.equal(h.state().dirty,false);assert.match(h.$('#status').textContent,/已保存到页面草稿/);assert.equal(h.state().changeReport,null);
 const result=await exported(h);assert.equal(result.sources.length,large.sources.length);assert.match(result.books[0].notes,/超限后仍可保存/);assert.equal(h.state().comparisonBase,base);
 await h.$('#import').onchange(fileEvent(async()=>JSON.stringify(canonical)));assert.equal(h.state().changeReport.sameSnapshot,true);
});

test('条件对照只读区呈现完整边界，安全文本、dirty取消与过时引用保护，保存往返不丢编排',async()=>{
 const html=readFileSync(new URL('../tools/family-cms/index.html',import.meta.url),'utf8');
 assert.match(html, /<details id="contrast-pilots" class="summary">/);
 const h=await cms();await h.finish();
 const draft=structuredClone(canonical);
 assert.equal(draft.contrastPilots?.length,2);
 const body=h.$('#contrast-pilots-body');
 const texts=()=>body.all().map(x=>x.textContent).join('\n');
 for(const pilot of draft.contrastPilots){
  assert.ok(texts().includes(pilot.summary));
  for(const item of pilot.items)assert.ok(texts().includes(draft.questions.find(q=>q.id===item.questionId).boundary));
 }
 assert.ok(texts().includes('原知识核对不代表新总结通过'));
 assert.equal(body.all().some(x=>['input','textarea','select'].includes(x.tagName)),false);
 const oldLink=body.all().find(x=>x.tagName==='button'&&x.textContent.includes('q-guided-blank'));
 h.open('books',h.state().library.books[0]);fieldValue(h,'notes',draft.books[0].notes+' 对照往返');
 h.setConfirm(false);oldLink.click();assert.equal(h.state().kind,'books');assert.equal(h.state().dirty,true);
 h.setConfirm(true);save(h);
 const saved=await exported(h);assert.deepEqual(saved.contrastPilots,draft.contrastPilots);
 const next=structuredClone(saved);next.contrastPilots[0].title='<img onerror=alert(1)>';
 await h.$('#import').onchange(fileEvent(async()=>JSON.stringify(next)));
 assert.ok(texts().includes('<img onerror=alert(1)>'));
 assert.equal(body.all().some(x=>x.tagName==='img'),false);
 h.open('books',h.state().library.books[0]);oldLink.click();assert.equal(h.state().kind,'books','旧库引用无效');
 body.all().find(x=>x.tagName==='button'&&x.textContent.includes('q-guided-blank')).click();
 assert.equal(h.state().selected,'q-guided-blank','新库引用仍可导航');
 assert.deepEqual((await exported(h)).contrastPilots,next.contrastPilots);
});

test('历史无条件对照字段在CMS显示尚无试点，导出仍无该字段',async()=>{
 const h=await cms();await h.finish();const draft=structuredClone(canonical);delete draft.contrastPilots;
 await h.$('#import').onchange(fileEvent(async()=>JSON.stringify(draft)));
 assert.ok(h.$('#contrast-pilots-body').all().some(x=>x.textContent==='尚无试点'));
 assert.equal(Object.hasOwn(await exported(h),'contrastPilots'),false);
});
