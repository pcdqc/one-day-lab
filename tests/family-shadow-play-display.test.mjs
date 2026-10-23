import test from 'node:test';
import assert from 'node:assert/strict';
import { createShadow, SHADOW_LEVELS, shadowProjection, shadowCells } from '../packages/family/shadow-play.ts';
import { shadowTargetGlyph } from '../miniprogram/src/subpackages/shadow-play/play/presentation.ts';
import { drawShadow } from '../miniprogram/src/subpackages/shadow-play/play/scene.ts';
const omitted = new Set(['4:中窗','5:下窗','6:左窗','6:右窗']);
test('SH2仅四个固定窄窗空字，所有其余标签保持原分支', () => {
  const empty=[];
  SHADOW_LEVELS.forEach((l,i)=>l.targets.forEach(t=>{
    const glyph=shadowTargetGlyph(i+1,t);
    assert.equal(glyph,omitted.has(`${i+1}:${t.id}`)?'':t.allowedLit[0]===0?'牌':'窗');
    if(!glyph)empty.push(`${i+1}:${t.id}`);
  }));
  assert.deepEqual(new Set(empty),omitted);
});
test('SH2 Canvas框和光学绘制坐标不变，只删四字及描边，保留L/R和其余字', () => {
  for(const level of [4,5,6])for(const [width,large] of [[296,true],[351,false],[400,true]]) {
    const s=createShadow(level),height=width/2,calls=[];
    const ctx=new Proxy({}, {get:(_,name)=>(...args)=>calls.push([name,...args]),set:()=>true});
    drawShadow(ctx,s,width,height,true,large);
    const rectangle=box=>[(box[0]+4)*width/8,(box[2]+2)*height/4,(box[1]-box[0])*width/8,(box[3]-box[2])*height/4];
    assert.deepEqual(calls.filter(c=>c[0]==='strokeRect').map(c=>c.slice(1)),[...shadowProjection(s).map(r=>rectangle(r.box)),...SHADOW_LEVELS[level-1].targets.map(t=>rectangle(t.box))]);
    assert.deepEqual(calls.filter(c=>c[0]==='fillRect').map(c=>c.slice(1)),shadowCells(s).map(c=>rectangle(c.box)));
    const expected=[...shadowProjection(s).map(p=>p.lamp),...SHADOW_LEVELS[level-1].targets.filter(t=>!omitted.has(`${level}:${t.id}`)).map(t=>t.allowedLit[0]===0?'牌':'窗')];
    assert.deepEqual(calls.filter(c=>c[0]==='fillText').map(c=>c[1]),expected);
    assert.deepEqual(calls.filter(c=>c[0]==='strokeText').map(c=>c[1]),expected);
  }
});
