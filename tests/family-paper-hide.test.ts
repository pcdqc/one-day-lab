import assert from 'node:assert/strict';
import test from 'node:test';
import { BOOK_SIZE, CURTAIN_RECT, FOX_PARTS, FOX_SIZE, HIDE_SIZE, bookRect, createHide, foxRect, hideFrame, hitHide, reduceHide, resolveHideWind, hideDropAction, hideSceneTargets, hideSceneTargetAt, hideTuckRect, hideTuckRim, WIND_BAND } from '../packages/family/paper-hide.ts';
import type { HideAction, HideState } from '../packages/family/paper-hide.ts';
import { drawHide } from '../miniprogram/src/subpackages/paper-fox/hide/scene.ts';
const legacyHide = () => reduceHide(createHide(), { type: 'move', object: 'book', x: 62, y: 184 });
const play = (...actions: HideAction[]) => actions.reduce(reduceHide, legacyHide());
const inside = () => play({ type: 'book' }, { type: 'tuck' });
const move = (state: HideState, object: 'book' | 'fox', x: number, y: number) => reduceHide(state, { type: 'move', object, x, y });

test('持书时desk狐仍在帘后，inside狐在手中书前；绘制层与实际可见命中相符', () => {
  function order(state: HideState) {
    let fill = '', stroke = ''; const calls: string[] = [];
    const ctx = new Proxy({}, { set(_target, key, value) { if (key === 'fillStyle') fill = String(value); if (key === 'strokeStyle') stroke = String(value); return true; },
      get(_target, key) { return () => { if (key === 'fill' || key === 'fillRect') calls.push(fill); if (key === 'stroke') calls.push(stroke); }; } }) as CanvasRenderingContext2D;
    drawHide(ctx, state, 'fox');
    return { fox: calls.indexOf('#db914b'), curtain: calls.indexOf('#a38b6e'), book: calls.indexOf('#244654'), windMark: calls.indexOf('#648b85') };
  }
  const desk = reduceHide(reduceHide(move(createHide(), 'fox', 272, 170), { type: 'curtain' }), { type: 'visit' });
  const a = order(desk); assert.ok(a.fox >= 0 && a.fox < a.curtain && a.curtain < a.book);
  assert.ok(a.windMark >= 0 && a.windMark < a.book, '背景窗的风向标也不能浮到手中书上');
  assert.equal(hitHide(desk, { x: 300, y: 200 }), 'curtain');
  const restored = order(reduceHide(desk, { type: 'restore' }));
  assert.ok(restored.fox < restored.book && restored.book < restored.curtain);
  let tucked = reduceHide(move(createHide(), 'book', 200, 200), { type: 'book' });
  tucked = reduceHide(reduceHide(reduceHide(tucked, { type: 'tuck' }), { type: 'curtain' }), { type: 'visit' });
  const b = order(tucked); assert.ok(b.curtain < b.book && b.book < b.fox);
  assert.ok(b.windMark < b.book);
  assert.equal(hitHide(tucked, { x: 300, y: 165 }), 'fox');
});

test('落帘的环与帘身不被后面的夹口穿透，未遮挡夹口仍可用', () => {
  const open = reduceHide(move(createHide(), 'book', 200, 200), { type: 'book' });
  const closedCurtain = reduceHide(open, { type: 'curtain' });
  assert.equal(hideSceneTargetAt(closedCurtain, { x: 314, y: 261 }, 'fox')?.id, 'curtain');
  assert.equal(hideSceneTargetAt(closedCurtain, { x: 314, y: 240 }, 'fox'), null);
  assert.equal(hitHide(closedCurtain, { x: 314, y: 240 }), 'curtain');
  assert.equal(hideSceneTargetAt(closedCurtain, { x: 277, y: 240 }, 'fox')?.id, 'tuck');
  assert.equal(hideSceneTargetAt(open, { x: 314, y: 261 }, 'fox')?.id, 'tuck');
  assert.equal(hideDropAction(closedCurtain, 'fox', { x: 314, y: 261 }, { x: 40, y: 38 })?.type, 'move', '拖入被帘挡住的夹口也不能偷偷夹入');
});

test('持书在帘前，夹入的狐按真实书页压边可见与可点，背景帘不抢点', () => {
  let state = reduceHide(move(createHide(), 'book', 200, 200), { type: 'book' });
  state = reduceHide(reduceHide(reduceHide(state, { type: 'tuck' }), { type: 'curtain' }), { type: 'visit' });
  assert.equal(hideFrame(state).occluders.length, 1);
  assert.equal(hitHide(state, { x: 300, y: 165 }), 'fox');
  assert.equal(hideSceneTargetAt(state, { x: 300, y: 165 }, 'fox'), null);
  assert.equal(hitHide(state, { x: 328, y: 113 }), 'book');
  assert.equal(hideSceneTargetAt(state, { x: 328, y: 113 }, 'fox'), null);
  assert.equal(hideSceneTargetAt(state, { x: 338, y: 261 }, 'fox')?.id, 'curtain');
  const closedBook = reduceHide(state, { type: 'book' });
  assert.equal(hitHide(closedBook, { x: 300, y: 165 }), 'book');
  assert.equal(hitHide(closedBook, { x: 340, y: 190 }), 'fox', '书外尾巴在背景帘前');
});

test('固定几何导出给绘制端，所有顶点都在狐狸局部矩形内', () => {
  assert.deepEqual(HIDE_SIZE, { width: 360, height: 360 });
  assert.deepEqual(BOOK_SIZE, { width: 132, height: 116 });
  assert.deepEqual(FOX_SIZE, { width: 80, height: 76 });
  assert.deepEqual(CURTAIN_RECT, { x: 280, y: 108, width: 68, height: 166 });
  assert.deepEqual(new Set(FOX_PARTS.map(p => p.part)), new Set(['ears', 'body', 'tail']));
  for (const part of FOX_PARTS) for (const point of part.points) assert.ok(point.x >= 0 && point.x <= 80 && point.y >= 0 && point.y <= 76);
  const state = legacyHide();
  assert.deepEqual(hideFrame(state).bookRect, bookRect(state));
  assert.deepEqual(hideFrame(state).foxRect, foxRect(state));
  assert.deepEqual(hideFrame(state).visible, { ears: true, body: true, tail: true });
  assert.match(hideFrame(state).description, /整只/);
});

test('狐狸不会自动吸进书；明确放入后移动书携带，桌上狐狸不跟随', () => {
  const state = legacyHide();
  const near = move(state, 'fox', 70, 190);
  assert.equal(near.fox.place, 'desk');
  const movedDeskBook = move(near, 'book', 100, 160);
  assert.deepEqual(movedDeskBook.fox, near.fox);
  assert.equal(reduceHide(state, { type: 'tuck' }), state);
  const tucked = inside();
  assert.deepEqual(tucked.fox, { x: 127, y: 226, place: 'inside' });
  assert.equal(reduceHide(tucked, { type: 'tuck' }), tucked);
  const carried = move(tucked, 'book', 100, 160);
  assert.deepEqual(carried.fox, { x: 165, y: 202, place: 'inside' });
  assert.equal(hideFrame(tucked).canTuck, false);
});

test('书遮住桌面狐狸；夹入开书只压小段，合书遮住主体', () => {
  const desk = move(legacyHide(), 'fox', 100, 195);
  assert.equal(hideFrame(desk).occluders.length, 2);
  assert.deepEqual(hideFrame(reduceHide(desk, { type: 'book' })).visible, hideFrame(desk).visible);
  const tucked = inside();
  assert.equal(hideFrame(tucked).occluders.length, 2);
  assert.deepEqual(hideFrame(tucked).occluders[0], hideTuckRim(tucked));
  const closed = reduceHide(tucked, { type: 'book' });
  assert.equal(hideFrame(closed).occluders.length, 2);
  assert.deepEqual(hideFrame(closed).visible, { ears: false, body: false, tail: true });
  assert.match(hideFrame(closed).description, /只露出尾巴/);
});

test('压页边随书抬起，实际挡住小段狐身且不泄露闭书或取出后的狐狸', () => {
  const tucked = inside(), rim = hideTuckRim(tucked), point = { x: rim.x + 24, y: rim.y + 2 };
  assert.deepEqual(rim, { x: 138, y: 285, width: 40, height: 4 });
  assert.equal(hitHide(tucked, point), 'book', '纸边处不能穿透抓狐');
  assert.equal(hitHide(tucked, { ...point, y: point.y - 7 }), 'fox', '纸边上方仍可抓可见狐身');
  assert.deepEqual(hideFrame(tucked).visible, { ears: true, body: true, tail: true });
  assert.doesNotMatch(hideFrame(tucked).description, /整只/);
  const raised = reduceHide(tucked, { type: 'visit' });
  assert.deepEqual(hideTuckRim(raised), { ...rim, y: rim.y - 110 });
  assert.equal(hitHide(raised, { ...point, y: point.y - 110 }), 'book');
  const taken = move(tucked, 'fox', 220, 240);
  assert.deepEqual(hideFrame(taken).occluders[0], bookRect(taken));
  assert.deepEqual(hideFrame(reduceHide(tucked, { type: 'book' })).occluders[0], bookRect(tucked));
});

test('尾巴愿望用抬书前证据；耳朵身体也露出时不能误报成功', () => {
  const visible = reduceHide(legacyHide(), { type: 'visit' });
  assert.equal(visible.visit?.wishMet, false);
  const closed = reduceHide(inside(), { type: 'book' });
  const visited = reduceHide(closed, { type: 'visit' });
  assert.equal(visited.visit?.wishMet, true);
  assert.equal(visited.visit?.before, hideFrame(closed).description);
  assert.equal(visited.visit?.after, hideFrame(visited).description);
  assert.equal(visited.visit?.travels, true);
  assert.equal(bookRect(visited).y, closed.book.y - 110);
  assert.equal(foxRect(visited).y, closed.fox.y - 110);
  assert.equal(reduceHide(visited, { type: 'visit' }), visited);
});

test('完全隐藏时奶奶诚实说没看见，仍可抬书；留桌和跟书的愿望依据归属', () => {
  const hidden = move(legacyHide(), 'fox', 80, 195);
  assert.deepEqual(hideFrame(hidden).visible, { ears: false, body: false, tail: false });
  const visited = reduceHide(hidden, { type: 'visit' });
  assert.match(visited.feedback, /没看见狐狸，先抬书看看/);
  assert.match(visited.visit!.after, /整只/);
  assert.equal(visited.visit?.wishMet, false);
  for (const [state, wish, expected] of [[hidden, 'stay', true], [hidden, 'travel', false], [inside(), 'travel', true], [inside(), 'stay', false]] as const) {
    const wished = reduceHide(state, { type: 'wish', wish });
    assert.deepEqual(wished.book, state.book);
    assert.deepEqual(wished.fox, state.fox);
    assert.equal(reduceHide(wished, { type: 'visit' }).visit?.wishMet, expected);
  }
});

test('三种狐狸移动：桌上移动、书页取出、抬书时按当前世界坐标取出；放回不吸回', () => {
  const desk = move(legacyHide(), 'fox', 150, 200);
  assert.deepEqual(desk.fox, { x: 150, y: 200, place: 'desk' });
  const taken = move(inside(), 'fox', 150, 200);
  assert.deepEqual(taken.fox, desk.fox);
  const raised = reduceHide(inside(), { type: 'visit' });
  const actual = foxRect(raised);
  const out = move(raised, 'fox', actual.x + 4, actual.y + 20);
  assert.deepEqual(out.fox, { x: actual.x + 4, y: actual.y + 20, place: 'desk' });
  assert.equal(out.holding, true);
  assert.equal(out.visit, null);
  assert.equal(move(out, 'book', 180, 210), out);
  assert.equal(reduceHide(out, { type: 'tuck' }), out);
  const restored = reduceHide(out, { type: 'restore' });
  assert.equal(restored.holding, false);
  assert.deepEqual(restored.fox, out.fox);
  assert.equal(foxRect(restored).y, foxRect(out).y);
  const stillInside = reduceHide(raised, { type: 'restore' });
  assert.equal(foxRect(stillInside).y, raised.fox.y);
});

test('抬书时仍可翻页、换愿望、掀帘，编辑清理旧证据且不恢复快照', () => {
  const raised = reduceHide(inside(), { type: 'visit' });
  for (const action of [{ type: 'book' }, { type: 'curtain' }, { type: 'wish', wish: 'stay' }] satisfies HideAction[]) {
    const next = reduceHide(raised, action);
    assert.equal(next.visit, null);
    assert.equal(next.holding, true);
  }
  const closed = reduceHide(raised, { type: 'book' });
  const restored = reduceHide(closed, { type: 'restore' });
  assert.equal(restored.book.open, false);
  assert.equal(restored.visit, null);
});

test('帘子实际挡住狐狸，触摸不穿过帘子或书；开放时仅顶条可触', () => {
  const atCurtain = move(legacyHide(), 'fox', 268, 140);
  assert.equal(hitHide(atCurtain, { x: 330, y: 200 }), 'fox');
  const closed = reduceHide(atCurtain, { type: 'curtain' });
  assert.equal(hitHide(closed, { x: 330, y: 200 }), 'curtain');
  assert.equal(hideFrame(closed).visible.tail, false);
  assert.equal(hitHide(atCurtain, { x: 300, y: 115 }), 'curtain');
  const hidden = move(legacyHide(), 'fox', 80, 195);
  assert.equal(hitHide(hidden, { x: 110, y: 220 }), 'book');
  const tail = reduceHide(inside(), { type: 'book' });
  assert.equal(hitHide(tail, { x: 203, y: 280 }), 'fox');
  assert.equal(hitHide(tail, { x: 160, y: 270 }), 'book');
  assert.equal(hitHide(tail, { x: 350, y: 350 }), null);
});

test('耳、身体、尾分别遮挡，同一采样几何描述不把多部位说成只露尾', () => {
  const earsOnly = move(move(legacyHide(), 'book', 12, 180), 'fox', 20, 145);
  assert.equal(hideFrame(earsOnly).visible.ears, true);
  assert.match(hideFrame(earsOnly).description, /耳朵/);
  assert.doesNotMatch(hideFrame(earsOnly).description, /只露出尾巴/);
  const bodyTail = move(move(legacyHide(), 'book', 12, 145), 'fox', 20, 230);
  assert.equal(hideFrame(bodyTail).visible.ears, false);
  assert.equal(hideFrame(bodyTail).visible.body, true);
  assert.equal(hideFrame(bodyTail).visible.tail, true);
  assert.match(hideFrame(bodyTail).description, /身体和尾巴/);
});

test('坐标边界、无效动作与不可变输入', () => {
  const state = legacyHide(); const snapshot = JSON.stringify(state);
  assert.deepEqual(move(state, 'book', -100, 999).book, { x: 12, y: 230, open: false });
  assert.deepEqual(move(state, 'fox', -100, 999).fox, { x: 8, y: 280, place: 'desk' });
  assert.deepEqual(move(state, 'fox', 999, -100).fox, { x: 272, y: 132, place: 'desk' });
  for (const value of [NaN, Infinity, -Infinity]) {
    assert.equal(move(state, 'fox', value, 150), state);
    assert.equal(move(state, 'book', 100, value), state);
    assert.equal(hitHide(state, { x: value, y: 150 }), null);
  }
  assert.equal(reduceHide(state, { type: 'unknown' } as unknown as HideAction), state);
  assert.equal(reduceHide(state, { type: 'wish', wish: 'unknown' } as unknown as HideAction), state);
  assert.equal(JSON.stringify(state), snapshot);
  assert.ok(Object.isFrozen(state) && Object.isFrozen(state.book) && Object.isFrozen(state.fox));
});

test('尾巴愿望允许书下与书里两种布置，不把多解锁成固定路线', () => {
  const under = move(legacyHide(), 'fox', 139, 200);
  const tucked = reduceHide(inside(), { type: 'book' });
  for (const state of [under, tucked]) {
    assert.deepEqual(hideFrame(state).visible, { ears: false, body: false, tail: true });
    assert.equal(reduceHide(state, { type: 'visit' }).visit?.wishMet, true);
  }
  assert.equal(reduceHide(under, { type: 'visit' }).visit?.travels, false);
  assert.equal(reduceHide(tucked, { type: 'visit' }).visit?.travels, true);
});

test('绘制多边形的内部样点与可见标记、触摸共用同一遮挡关系', () => {
  const polygonContains = (x: number, y: number, points: readonly { x: number; y: number }[]) => {
    let value = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const a = points[i]!; const b = points[j]!;
      if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) value = !value;
    }
    return value;
  };
  const states = [legacyHide(), move(legacyHide(), 'fox', 268, 132), inside(), reduceHide(inside(), { type: 'book' }), move(legacyHide(), 'fox', 80, 195), reduceHide(move(legacyHide(), 'fox', 268, 140), { type: 'curtain' })];
  for (const state of states) {
    const frame = hideFrame(state);
    const seen = { ears: false, body: false, tail: false };
    for (let y = 0.5; y < 76; y++) for (let x = 0.5; x < 80; x++) {
      const parts = FOX_PARTS.filter(part => polygonContains(x, y, part.points));
      assert.ok(parts.length <= 1, '彩色部位内部不能重叠');
      if (!parts.length) continue;
      const world = { x: x + frame.foxRect.x, y: y + frame.foxRect.y };
      const blocked = frame.occluders.some(rect => world.x >= rect.x && world.x <= rect.x + rect.width && world.y >= rect.y && world.y <= rect.y + rect.height);
      if (!blocked) {
        seen[parts[0]!.part] = true;
        // 帘子的开放顶条也属于可操作物件；其余露出像素应能点中狐狸。
        if (!(state.curtainOpen && world.x >= 280 && world.x <= 348 && world.y >= 108 && world.y <= 136)) assert.equal(hitHide(state, world), 'fox');
      } else assert.notEqual(hitHide(state, world), 'fox');
    }
    assert.deepEqual(frame.visible, seen);
  }
});


test('开放折帘28像素与绘制一致，遮挡跨过折帘的耳朵内部样点', () => {
  const state = move(legacyHide(), 'fox', 268, 132);
  const frame = hideFrame(state);
  assert.ok(frame.occluders.some(rect => rect.x === 280 && rect.y === 108 && rect.width === 68 && rect.height === 28));
  // 右耳顶端在折帘下面；稍低的同一只耳已越过折帘底边。
  assert.equal(hitHide(state, { x: 306, y: 133 }), 'curtain');
  assert.equal(hitHide(state, { x: 306, y: 143 }), 'fox');
  assert.equal(frame.visible.ears, true);
  assert.match(frame.description, /耳朵/);
  assert.doesNotMatch(frame.description, /整只/);
  const closed = reduceHide(state, { type: 'curtain' });
  assert.equal(hitHide(closed, { x: 306, y: 143 }), 'curtain');
});

const windAt = (bx: number, by: number, fx: number, fy: number) => move(move(createHide(), 'book', bx, by), 'fox', fx, fy);

test('新局第一阵风完整向左72，帘关同坐标不动，纯规则与wind action同结果', () => {
  const state = createHide(), original = JSON.stringify(state), result = resolveHideWind(state);
  assert.deepEqual(state.book, { x: 24, y: 145, open: false });
  assert.deepEqual(state.fox, { x: 222, y: 244, place: 'desk' });
  assert.equal(result.effect.reason, 'moved'); assert.deepEqual(result.effect.to, { x: 150, y: 244 });
  assert.equal(result.effect.path.length, 73); assert.equal(result.effect.checks, 72);
  assert.deepEqual(result.next, reduceHide(state, { type: 'wind' }));
  assert.deepEqual(resolveHideWind(state), result, '同输入得到完全相同路径和风线');
  assert.equal(JSON.stringify(state), original);
  const closed = reduceHide(state, { type: 'curtain' }), stopped = resolveHideWind(closed);
  assert.equal(stopped.effect.reason, 'curtain'); assert.deepEqual(stopped.next.fox, state.fox);
  assert.equal(stopped.effect.checks, 0);
  assert.ok(Object.isFrozen(result.effect) && Object.isFrozen(result.effect.path) && Object.isFrozen(result.effect.path[0]!));
});

test('压住、背风、夹入分别推导，翻书不改变desk压力，移书立即解除压力', () => {
  const pressed = windAt(62, 184, 100, 210);
  assert.equal(resolveHideWind(pressed).effect.reason, 'pressed');
  assert.equal(resolveHideWind(reduceHide(pressed, { type: 'book' })).effect.reason, 'pressed');
  assert.equal(resolveHideWind(move(pressed, 'book', 200, 145)).effect.reason, 'moved');
  const sheltered = windAt(190, 160, 20, 210);
  assert.equal(resolveHideWind(sheltered).effect.reason, 'sheltered');
  assert.deepEqual(resolveHideWind(sheltered).next.fox, sheltered.fox);
  const tucked = inside();
  for (const state of [tucked, reduceHide(tucked, { type: 'book' })]) {
    assert.equal(resolveHideWind(state).effect.reason, 'tucked');
    assert.deepEqual(resolveHideWind(state).next.fox, state.fox);
  }
  const underVisit = reduceHide(resolveHideWind(pressed).next, { type: 'visit' });
  const insideVisit = reduceHide(resolveHideWind(tucked).next, { type: 'visit' });
  assert.equal(underVisit.visit?.travels, false); assert.equal(insideVisit.visit?.travels, true);
  const unavailable = resolveHideWind(insideVisit);
  assert.equal(unavailable.effect.reason, 'unavailable'); assert.equal(unavailable.next, insideVisit);
  assert.equal(unavailable.effect.path.length, 1); assert.equal(unavailable.effect.checks, 0);
});

test('风带闭区间使用轮廓样点；包围盒空角和最高最低行不得假接触', () => {
  assert.deepEqual(WIND_BAND, { x: 8, y: 210, width: 340, height: 64 });
  // 固定多边形内部采样最低y=1.5，最高y=73.5。
  assert.equal(resolveHideWind(windAt(24, 145, 222, 136)).effect.reason, 'outside');
  assert.notEqual(resolveHideWind(windAt(24, 145, 222, 136.5)).effect.reason, 'outside');
  assert.notEqual(resolveHideWind(windAt(24, 145, 222, 272.5)).effect.reason, 'outside');
  assert.equal(resolveHideWind(windAt(24, 145, 222, 273)).effect.reason, 'outside');
  const blankCorner = windAt(62, 184, 194, 184);
  assert.equal(blankCorner.fox.x, blankCorner.book.x + BOOK_SIZE.width, '包围盒边界与书接触');
  assert.equal(resolveHideWind(blankCorner).effect.reason, 'moved', '实际轮廓与书仍有空隙');
  assert.deepEqual(resolveHideWind(blankCorner).effect.to, { x: 189, y: 184 });
});

test('旧布局遇书停在189而非穿书，路径不改变y或desk归属，不越左边界', () => {
  const old = resolveHideWind(windAt(62, 184, 222, 244));
  assert.deepEqual(old.effect.to, { x: 189, y: 244 }); assert.equal(old.effect.checks, 34);
  for (let i = 0; i < old.effect.path.length; i++) {
    const point = old.effect.path[i]!;
    assert.equal(point.y, 244); assert.ok(point.x >= 8);
    if (i > 0) assert.equal(old.effect.path[i - 1]!.x - point.x, 1);
    const placed = move(windAt(62, 184, 222, 244), 'fox', point.x, point.y);
    assert.notEqual(resolveHideWind(placed).effect.reason, 'pressed', '每个已接受路径节点都没有真轮廓压力');
  }
  assert.equal(old.next.fox.place, 'desk');
  const edge = resolveHideWind(windAt(200, 145, 8, 244));
  assert.equal(edge.effect.reason, 'edge'); assert.deepEqual(edge.effect.to, { x: 8, y: 244 });
  assert.match(edge.effect.message, /靠住/); assert.doesNotMatch(edge.effect.message, /吹走/);
  const fraction = resolveHideWind(windAt(200, 145, 8.3, 244));
  assert.equal(fraction.effect.reason, 'moved'); assert.equal(fraction.effect.to.x, 8);
  assert.equal(fraction.effect.checks, 1);
});

test('风路径的候选数量有界且不引入历史，重复风只继续当前几何', () => {
  for (const [x, y] of [[272, 244], [100.2, 220], [8.1, 244], [200, 132], [180, 280]]) {
    const state = windAt(24, 145, x!, y!), { effect, next } = resolveHideWind(state);
    assert.ok(effect.checks <= 73 && effect.path.length <= 73);
    assert.ok(effect.from.x - effect.to.x <= 72 && effect.from.x >= effect.to.x);
    assert.deepEqual(Object.keys(next).sort(), Object.keys(state).sort(), '风不加入持久历史字段');
    assert.equal(next.fox.y, state.fox.y); assert.equal(next.fox.place, 'desk');
    assert.ok(next.fox.x >= 8); assert.deepEqual(next.book, state.book);
  }
  const first = resolveHideWind(createHide()); const second = resolveHideWind(first.next);
  assert.equal(second.effect.from.x, first.next.fox.x);
  assert.equal(second.next.visit, null);
});

test('共享风线从348向左，帘关止于348，书只截断同高度线段', () => {
  const state = windAt(62, 184, 222, 244), lines = resolveHideWind(state).effect.lines;
  assert.deepEqual(lines.map(line => line.from), [214, 234, 254, 274].map(y => ({ x: 348, y })));
  assert.ok(lines.every(line => line.to.x === 194 && line.to.y === line.from.y));
  const mixed = resolveHideWind(createHide()).effect.lines;
  assert.deepEqual(mixed.map(line => line.to.x), [156, 156, 156, 8]);
  const curtain = resolveHideWind(reduceHide(state, { type: 'curtain' })).effect.lines;
  assert.ok(curtain.every(line => line.to.x === 348));
  assert.ok(lines.every(line => line.to.x <= line.from.x));
});

test('场景目标统一书角、夹口、帘沿、奶奶和窗的可见动作与几何', () => {
  const initial = createHide(), targets = hideSceneTargets(initial);
  assert.deepEqual(targets.map(t => t.id), ['book', 'curtain', 'grandma', 'invite', 'wind']);
  assert.deepEqual(targets.find(t => t.id === 'book')!.rect, { x: 32, y: 153, width: 30, height: 28 });
  assert.deepEqual(targets.find(t => t.id === 'wind')!.rect, { x: 253, y: 26, width: 82, height: 75 });
  assert.deepEqual(targets.find(t => t.id === 'grandma')!.action, { type: 'visit' });
  const open = reduceHide(initial, { type: 'book' });
  assert.deepEqual(hideTuckRect(open), { x: 100, y: 179, width: 40, height: 52 });
  assert.deepEqual(hideSceneTargets(open).find(t => t.id === 'tuck')!.rect, hideTuckRect(open));
  const raised = reduceHide(open, { type: 'visit' }), raisedTargets = hideSceneTargets(raised);
  assert.equal(raisedTargets.find(t => t.id === 'wind')!.enabled, false);
  assert.deepEqual(raisedTargets.find(t => t.id === 'grandma')!.action, { type: 'restore' });
  assert.ok(!raisedTargets.some(t => t.id === 'tuck'));
  assert.deepEqual(hideSceneTargets(reduceHide(initial, { type: 'curtain' })).find(t => t.id === 'curtain')!.rect, { x: 280, y: 246, width: 68, height: 28 });
  assert.ok(Object.isFrozen(targets) && targets.every(t => Object.isFrozen(t) && Object.isFrozen(t.rect) && Object.isFrozen(t.action)));
});

test('夹口drop只在松手中心进入明确夹口且可夹入时提交，普通move与经过不吸附', () => {
  const open = reduceHide(createHide(), { type: 'book' }), slot = hideTuckRect(open);
  const center = { x: slot.x + 20, y: slot.y + 26 }, offset = { x: 40, y: 38 };
  const action = hideDropAction(open, 'fox', center, offset);
  assert.deepEqual(action, { type: 'tuck' });
  const tucked = reduceHide(open, action!); assert.equal(tucked.fox.place, 'inside');
  assert.deepEqual(tucked.fox, { x: open.book.x + 65, y: open.book.y + 42, place: 'inside' });
  const normalMove = reduceHide(open, { type: 'move', object: 'fox', x: center.x - 40, y: center.y - 38 });
  assert.equal(normalMove.fox.place, 'desk');
  for (const point of [{ x: slot.x - 0.01, y: center.y }, { x: slot.x + 40.01, y: center.y }, { x: center.x, y: slot.y - 0.01 }, { x: center.x, y: slot.y + 52.01 }]) {
    assert.equal(hideDropAction(open, 'fox', point, offset)?.type, 'move');
  }
  for (const point of [{ x: slot.x, y: slot.y }, { x: slot.x + 40, y: slot.y + 52 }]) assert.equal(hideDropAction(open, 'fox', point, offset)?.type, 'tuck', '夹口闭区间边界可落入');
  assert.equal(hideDropAction(createHide(), 'fox', center, offset)?.type, 'move');
  assert.equal(hideDropAction(reduceHide(open, { type: 'visit' }), 'fox', center, offset)?.type, 'move');
  assert.equal(hideDropAction(tucked, 'fox', center, offset)?.type, 'move', '已有inside不重复吸附，移动就是取出');
  assert.equal(hideDropAction(open, 'book', center, offset)?.type, 'move');
});

test('drop按真实拖动offset计算中心，拒绝越界和非有限输入；书拿起不可移，恢复不吸回', () => {
  const open = reduceHide(createHide(), { type: 'book' }), slot = hideTuckRect(open);
  const point = { x: slot.x + 5, y: slot.y + 5 };
  assert.equal(hideDropAction(open, 'fox', point, { x: 40, y: 38 })?.type, 'tuck');
  assert.equal(hideDropAction(open, 'fox', point, { x: 0, y: 0 })?.type, 'move', '手指落在夹口不代表狐狸中心也在夹口');
  for (const invalid of [{ x: -1, y: 100 }, { x: 361, y: 100 }, { x: 100, y: -1 }, { x: 100, y: 361 }, { x: NaN, y: 100 }, { x: 100, y: Infinity }]) assert.equal(hideDropAction(open, 'fox', invalid, { x: 40, y: 38 }), null);
  assert.equal(hideDropAction(open, 'fox', point, { x: Infinity, y: 0 }), null);
  const raised = reduceHide(reduceHide(open, { type: 'tuck' }), { type: 'visit' });
  assert.equal(hideDropAction(raised, 'book', point, { x: 0, y: 0 }), null);
  const takenAction = hideDropAction(raised, 'fox', { x: 200, y: 200 }, { x: 40, y: 38 });
  const taken = reduceHide(raised, takenAction!); const restored = reduceHide(taken, { type: 'restore' });
  assert.equal(taken.fox.place, 'desk'); assert.deepEqual(restored.fox, taken.fox);
  assert.deepEqual(hideDropAction(open, 'curtain', { x: 300, y: 130 }, { x: 0, y: 0 }), { type: 'curtain' });
});
