import test from 'node:test';
import assert from 'node:assert/strict';
import { createShadow, reduceShadow, shadowStep, shadowResults, shadowSolved, shadowLevel, shadowProjection, shadowCells, SHADOW_LEVELS } from '../packages/family/shadow-play.ts';
import { checkShadowDesign, SHADOW_CATALOG } from '../scripts/shadow-play-design-check.mjs';
import { shadowFeedback } from '../miniprogram/src/subpackages/shadow-play/play/presentation.ts';
import { drawShadow } from '../miniprogram/src/subpackages/shadow-play/play/scene.ts';
const design = checkShadowDesign();
const stateAt = (n, row) => ({ level: n, boards: SHADOW_LEVELS[n - 1].boards.map(b => ({ ...row.objects[b.id] })), lamps: SHADOW_LEVELS[n - 1].lamps.map(l => ({ ...row.objects[l.id] })) });

test('影子六关正式数据与获批目录一致，148合法/112可达，独立射线逐目标核所有状态', () => {
  assert.deepEqual(SHADOW_LEVELS, SHADOW_CATALOG.levels.map(({ traces, ...level }) => level));
  assert.equal(design.reduce((n, l) => n + l.states.length, 0), 148);
  assert.equal(design.reduce((n, l) => n + l.reachable, 0), 112);
  assert.deepEqual(design.map(l => l.reachableSolutions), [3, 3, 3, 4, 3, 3]);
  for (const [i, level] of design.entries()) for (const row of level.states) {
    const s = stateAt(i + 1, row);
    assert.deepEqual(shadowResults(s), row.targets, `${level.id}/${row.values}`); assert.equal(shadowSolved(s), row.ok);
  }
});
test('影子24条正式动作证书逐步与独立oracle相等，反例后原位恢复', () => {
  for (const [i, level] of design.entries()) for (const name of ['main', 'alternate', 'counterexample', 'recovery']) {
    const rows = level.traces[name]; let s = stateAt(i + 1, rows[0]);
    for (const [j, action] of SHADOW_CATALOG.levels[i].traces[name].entries()) {
      const axis = shadowLevel(s).axes.find(a => a.object === action.object && a.key === action.key);
      const object = [...s.boards, ...s.lamps].find(o => o.id === action.object);
      const value = axis.values[axis.values.indexOf(object[action.key]) + action.direction];
      const before = structuredClone(s); s = reduceShadow(s, { object: action.object, key: action.key, value });
      assert.deepEqual(before, stateAt(i + 1, rows[j])); assert.deepEqual(s, stateAt(i + 1, rows[j + 1]));
    }
    assert.equal(shadowSolved(s), name !== 'counterexample');
  }
});
test('影子拒绝锁定轴/非离散值/非有限值/未知对象且不改输入', () => {
  for (let n = 1; n <= 6; n++) {
    const s = createShadow(n), before = structuredClone(s);
    for (const action of [{ object: 'A', key: 'y', value: 1 }, { object: '__proto__', key: 'x', value: 1 }, { object: 'A', key: 'x', value: .123 }, { object: 'A', key: 'x', value: NaN }, { object: 'A', key: 'x', value: Infinity }, { object: 'A', key: 'z', value: 0 }]) assert.equal(reduceShadow(s, action), s);
    assert.deepEqual(s, before);
  }
  assert.equal(createShadow(99).level, 1);
  const fixed = createShadow(3); assert.equal(shadowStep(fixed, 'A', 1), fixed); assert.notEqual(shadowStep(fixed, 'L', 1), fixed);
});
test('影子双板不能穿越，碰撞整次拒绝；接边合法且撤回可逆', () => {
  const s = createShadow(4);
  assert.equal(reduceShadow(s, { object: 'A', key: 'x', value: 1.25 }), s);
  const touch = shadowStep(s, 'A', 1); assert.equal(touch.boards[0].x, -.25);
  assert.equal(shadowStep(touch, 'A', 1), touch);
  assert.deepEqual(shadowStep(touch, 'A', -1), s);
});
test('影子每灯的多板遮挡取并集，两盏共同暗区取交集；高度和方向不能省略', () => {
  let s = createShadow(4); s = shadowStep(shadowStep(s, 'A', -1), 'B', 1); assert.ok(shadowSolved(s));
  const two = design[5].traces.counterexample.at(-1), c6 = stateAt(6, two);
  assert.deepEqual(shadowResults(c6)[0].counts, [1]); assert.equal(shadowSolved(c6), false);
  assert.ok(c6.lamps.some(l => shadowResults({ ...c6, lamps: [l] })[0].counts.every(n => n === 0)), '只看任一灯影会误报暗牌');
  assert.equal(shadowSolved(createShadow(2)), false, '只看横向覆盖会漏掉高牌上下');
  assert.equal(shadowSolved(createShadow(5)), false); assert.ok(shadowSolved(reduceShadow(createShadow(5), { object: 'A', key: 'r', value: 90 })));
});
test('影子绘制与分区不改规则状态，标准/大字画字实际为18/22 CSS px', () => {
  for (const width of [296, 351, 400]) for (const large of [false, true]) for (const n of [1, 4, 5, 6]) {
    const s = createShadow(n), before = structuredClone(s), fonts = []; let font = '';
    const ctx = new Proxy({}, { set(_t, k, v) { if (k === 'font') font = v; return true; }, get(_t, k) { if (k === 'fillText') return () => fonts.push(parseFloat(font)); return () => {}; } });
    drawShadow(ctx, s, width, width / 2, true, large); assert.ok(fonts.length); assert.ok(fonts.every(f => f === (large ? 22 : 18)));
    assert.deepEqual(s, before); assert.ok(shadowCells(s).every(c => c.box[0] >= -4 && c.box[1] <= 4)); assert.equal(shadowProjection(s).length, s.boards.length * s.lamps.length);
  }
});
test('影子知识对照：平移不补高度/不代替旋转，动灯动板反向，C6两解来源数不同', () => {
  for (const value of shadowLevel(2).axes[0].values) assert.equal(shadowSolved(reduceShadow(createShadow(2), { object: 'A', key: 'x', value })), false);
  const board = shadowProjection(shadowStep(createShadow(1), 'A', 1))[0].box;
  const lamp = shadowProjection(shadowStep(createShadow(3), 'L', 1))[0].box;
  assert.ok((board[0] + board[1]) / 2 > 0); assert.ok((lamp[0] + lamp[1]) / 2 < 0);
  const badGap = stateAt(4, design[3].traces.counterexample.at(-1));
  assert.equal(shadowResults(badGap).find(t => t.id === '中窗').ok, false);
  for (const value of shadowLevel(5).axes[0].values) assert.equal(shadowSolved(reduceShadow(createShadow(5), { object: 'A', key: 'x', value })), false);
  const near = stateAt(6, design[5].traces.main.at(-1)), middle = stateAt(6, design[5].traces.alternate.at(-1));
  assert.deepEqual(shadowResults(near).map(t => t.counts), [[0], [1], [1]]);
  assert.deepEqual(shadowResults(middle).map(t => t.counts), [[0], [2], [2]]);
});

test('SH-1全部148合法状态提示真实性与四个错误轴反例/逆向', () => {
  for (const [i, level] of design.entries()) for (const row of level.states) {
    const s = stateAt(i + 1, row), before = JSON.stringify(s), feedback = shadowFeedback(s), text = feedback.join('；');
    assert.equal(JSON.stringify(s), before);
    if (text.includes('影子够高')) {
      assert.equal(s.level, 2); const target = shadowLevel(s).targets[0], b = s.boards[0];
      assert.ok(3 * b.h / b.z >= target.box[3] && -3 * b.h / b.z <= target.box[2]);
      assert.equal(shadowSolved(s), false); assert.match(text, /挪方板对齐/);
    }
    if (text.includes('高度还不够')) { assert.equal(s.level, 2); assert.ok(6 * s.boards[0].h / s.boards[0].z < 2.5); }
    if (text.includes('方向对')) { assert.equal(s.level, 5); assert.equal(s.boards[0].r, 90); assert.equal(shadowSolved(s), false); }
    if (s.level === 6 && !shadowSolved(s)) assert.doesNotMatch(text, /还可以试试各|两窗现在各有/);
  }
  for (const x of [-.5, .5]) {
    const c2 = reduceShadow(reduceShadow(createShadow(2), {object:'A',key:'x',value:x}), {object:'A',key:'z',value:2});
    assert.match(shadowFeedback(c2)[1], /够高.*挪方板/); assert.doesNotMatch(shadowFeedback(c2)[1], /换.*槽/);
    for (const z of [3,4]) assert.match(shadowFeedback(reduceShadow(c2,{object:'A',key:'z',value:z}))[1], /高度还不够/);
    const c5 = reduceShadow(reduceShadow(createShadow(5), {object:'A',key:'x',value:x}), {object:'A',key:'r',value:90});
    assert.match(shadowFeedback(c5)[1], /方向对.*挪长板/); assert.doesNotMatch(shadowFeedback(c5)[1], /转一下/);
    assert.match(shadowFeedback(reduceShadow(c5,{object:'A',key:'r',value:0}))[1], /转一下/);
  }
});
test('SH-3比较只从当前合格目标盏数派生，三个深度双向真实性', () => {
  for (const z of [2,3,4,3,2]) {
    const s = reduceShadow(reduceShadow(createShadow(6),{object:'A',key:'x',value:0}),{object:'A',key:'z',value:z});
    const n=z===2?1:2; assert.equal(shadowSolved(s),true);
    assert.deepEqual(shadowResults(s).map(t=>t.counts),[[0],[n],[n]]);
    assert.deepEqual(shadowFeedback(s),['中牌两盏都照不到',`两窗现在各有${n}盏照到`,`还可以试试各${n===1?2:1}盏，中牌仍留暗`]);
    assert.doesNotMatch(shadowFeedback(s).join(''), /完成比较|双倍|亮度/);
  }
});
