import test from 'node:test';import assert from 'node:assert/strict';
import {packageLayout,packageSizes,PACKAGE_BUDGETS} from '../scripts/package-layout.mjs';
test('正常分包路由明确归属，拒绝越界、重复、重叠与独立分包',()=>{
 const layout=packageLayout({pages:['pages/home/home'],subPackages:[{root:'subpackages/theatre',pages:['play/play']}],tabBar:{list:[{pagePath:'pages/home/home'}]}});
 assert.deepEqual(layout.map(p=>p.routes),[['pages/home/home'],['subpackages/theatre/play/play']]);
 for(const subs of [[{root:'../escape',pages:['p/p']}],[{root:'sub',pages:['../p']}],[{root:'sub',pages:['p','p']}],[{root:'sub',pages:['p'],independent:true}],[{root:'sub',pages:['p']},{root:'sub/inner',pages:['p']}],[{root:'pages',pages:['x']}]])assert.throws(()=>packageLayout({pages:['pages/home/home'],subPackages:subs}));
 assert.throws(()=>packageLayout({pages:['p'],subPackages:[],tabBar:{list:[{pagePath:'elsewhere'}]}}));
});
test('主包、单分包、总量独立预算，不再用主包限额误挡总量',()=>{
 const layout=packageLayout({pages:['main'],subPackages:[{root:'sub',pages:['p']} ]});
 const report=packageSizes([{path:'main.js',bytes:1400000},{path:'sub/p.js',bytes:1000000}],layout);
 assert.equal(report.total,2400000);assert.ok(report.total>PACKAGE_BUDGETS.main);assert.equal(report.packages[1].bytes,1000000);
 assert.throws(()=>packageSizes([{path:'main.js',bytes:PACKAGE_BUDGETS.main+1}],layout));
 assert.throws(()=>packageSizes([{path:'sub/p.js',bytes:PACKAGE_BUDGETS.subpackage+1}],layout));
 const many=packageLayout({pages:['m'],subPackages:[{root:'a',pages:['p']},{root:'b',pages:['p']},{root:'c',pages:['p']}]});
 assert.throws(()=>packageSizes([{path:'m.js',bytes:1400000},{path:'a/p.js',bytes:1400000},{path:'b/p.js',bytes:1400000},{path:'c/p.js',bytes:1400000}],many));
});
