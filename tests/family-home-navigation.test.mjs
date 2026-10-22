import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {build} from 'esbuild';
import {loadFamily} from '../scripts/family-content.mjs';
const bundled=await build({entryPoints:['miniprogram/src/pages/family-home/family-home.ts'],bundle:true,format:'cjs',platform:'browser',target:'es2018',write:false,define:{__FAMILY_REVIEWED__:'false'},plugins:[{name:'canonical-publication-in-memory',setup(b){b.onResolve({filter:/family-publication\.json$/},()=>({path:'publication',namespace:'canonical'}));b.onLoad({filter:/.*/,namespace:'canonical'},()=>({contents:JSON.stringify(loadFamily()),loader:'json'}));}}]});
function harness(){
 let definition;const storage=new Map(),navigation=[],toasts=[];
 const wx={env:{USER_DATA_PATH:'/mock'},getStorageSync:k=>structuredClone(storage.get(k)),setStorageSync:(k,v)=>storage.set(k,structuredClone(v)),getFileSystemManager:()=>({accessSync(){throw Error('no avatar');}}),navigateTo:o=>navigation.push(o),showToast:o=>toasts.push(o)};
 const ctx=vm.createContext({wx,Page:p=>{definition=p;},console});vm.runInContext(bundled.outputFiles[0].text,ctx);
 const p={...definition,data:structuredClone(definition.data)};p.setData=patch=>Object.assign(p.data,patch);p.onLoad();p.onShow();return{p,navigation,toasts};
}
test('control: two direct packingBox taps dispatch once',()=>{
 const h=harness();h.p.packingBox();h.p.packingBox();assert.equal(h.navigation.length,1);
});
test('切字号只刷新偏好，保留待完成导航所有权、失败反馈及重试',()=>{
 const h=harness();h.p.packingBox();const request=h.p._foxNavigation;
 h.p.large();assert.equal(h.p.data.state.large,true);assert.equal(h.p._foxNavigation,request);assert.equal(h.p._foxNavigating,true);
 h.p.packingBox();assert.equal(h.navigation.length,1);
 h.navigation[0].fail();assert.equal(h.p._foxNavigating,false);assert.equal(h.toasts.length,1);
 h.p.packingBox();assert.equal(h.navigation.length,2);const retry=h.p._foxNavigation;
 h.navigation[0].fail();assert.equal(h.p._foxNavigation,retry);assert.equal(h.p._foxNavigating,true);assert.equal(h.toasts.length,1);
 h.p.onHide();h.p.onShow();assert.equal(h.p._foxNavigating,false);assert.equal(h.p.data.state.large,true);
 h.navigation[1].fail();assert.equal(h.toasts.length,1);
});
