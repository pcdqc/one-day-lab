import test from 'node:test';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as libraryApi from '../scripts/family-library.mjs';
import * as reviewApi from '../tools/family-cms/review-queue.mjs';
import * as coverageApi from '../tools/family-cms/coverage.mjs';
const canonical=JSON.parse(readFileSync(new URL('../content/family/library.json',import.meta.url)));
// In-memory DOM data model: exercises real event handlers, not browser rendering.
class Element {
 constructor(tag){this.tagName=tag;this.children=[];this.value='';this.dataset={};this.disabled=false;this.textContent='';}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=[...nodes];}
 before(){} focus(){} scrollIntoView(){}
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
 Object.assign(context,libraryApi,reviewApi,coverageApi);
 const state=vm.runInContext(code+'\n({openRow,ready,state:()=>({library,kind,selected,draftRow,dirty,unexported})})',context);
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
