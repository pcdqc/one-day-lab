import assert from 'node:assert/strict';
import test from 'node:test';
import { BOOK_SIZE, CURTAIN_RECT, FOX_PARTS, FOX_SIZE, HIDE_SIZE, bookRect, createHide, foxRect, hideFrame, hitHide, reduceHide } from '../packages/family/paper-hide.ts';
import type { HideAction, HideState } from '../packages/family/paper-hide.ts';
const play = (...actions: HideAction[]) => actions.reduce(reduceHide, createHide());
const inside = () => play({ type: 'book' }, { type: 'tuck' });
const move = (state: HideState, object: 'book' | 'fox', x: number, y: number) => reduceHide(state, { type: 'move', object, x, y });

test('固定几何导出给绘制端，所有顶点都在狐狸局部矩形内', () => {
  assert.deepEqual(HIDE_SIZE, { width: 360, height: 360 });
  assert.deepEqual(BOOK_SIZE, { width: 132, height: 116 });
  assert.deepEqual(FOX_SIZE, { width: 80, height: 76 });
  assert.deepEqual(CURTAIN_RECT, { x: 280, y: 108, width: 68, height: 166 });
  assert.deepEqual(new Set(FOX_PARTS.map(p => p.part)), new Set(['ears', 'body', 'tail']));
  for (const part of FOX_PARTS) for (const point of part.points) assert.ok(point.x >= 0 && point.x <= 80 && point.y >= 0 && point.y <= 76);
  const state = createHide();
  assert.deepEqual(hideFrame(state).bookRect, bookRect(state));
  assert.deepEqual(hideFrame(state).foxRect, foxRect(state));
  assert.deepEqual(hideFrame(state).visible, { ears: true, body: true, tail: true });
  assert.match(hideFrame(state).description, /整只/);
});

test('狐狸不会自动吸进书；明确放入后移动书携带，桌上狐狸不跟随', () => {
  const state = createHide();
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

test('书在桌面始终遮住桌面狐狸；夹在书页上只有合书才遮', () => {
  const desk = move(createHide(), 'fox', 100, 195);
  assert.equal(hideFrame(desk).occluders.length, 2);
  assert.deepEqual(hideFrame(reduceHide(desk, { type: 'book' })).visible, hideFrame(desk).visible);
  const tucked = inside();
  assert.equal(hideFrame(tucked).occluders.length, 1);
  const closed = reduceHide(tucked, { type: 'book' });
  assert.equal(hideFrame(closed).occluders.length, 2);
  assert.deepEqual(hideFrame(closed).visible, { ears: false, body: false, tail: true });
  assert.match(hideFrame(closed).description, /只露出尾巴/);
});

test('尾巴愿望用抬书前证据；耳朵身体也露出时不能误报成功', () => {
  const visible = reduceHide(createHide(), { type: 'visit' });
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
  const hidden = move(createHide(), 'fox', 80, 195);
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
  const desk = move(createHide(), 'fox', 150, 200);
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
  const atCurtain = move(createHide(), 'fox', 268, 140);
  assert.equal(hitHide(atCurtain, { x: 330, y: 200 }), 'fox');
  const closed = reduceHide(atCurtain, { type: 'curtain' });
  assert.equal(hitHide(closed, { x: 330, y: 200 }), 'curtain');
  assert.equal(hideFrame(closed).visible.tail, false);
  assert.equal(hitHide(atCurtain, { x: 300, y: 115 }), 'curtain');
  const hidden = move(createHide(), 'fox', 80, 195);
  assert.equal(hitHide(hidden, { x: 110, y: 220 }), 'book');
  const tail = reduceHide(inside(), { type: 'book' });
  assert.equal(hitHide(tail, { x: 203, y: 280 }), 'fox');
  assert.equal(hitHide(tail, { x: 160, y: 270 }), 'book');
  assert.equal(hitHide(tail, { x: 350, y: 350 }), null);
});

test('耳、身体、尾分别遮挡，同一采样几何描述不把多部位说成只露尾', () => {
  const earsOnly = move(move(createHide(), 'book', 12, 180), 'fox', 20, 145);
  assert.equal(hideFrame(earsOnly).visible.ears, true);
  assert.match(hideFrame(earsOnly).description, /耳朵/);
  assert.doesNotMatch(hideFrame(earsOnly).description, /只露出尾巴/);
  const bodyTail = move(move(createHide(), 'book', 12, 145), 'fox', 20, 230);
  assert.equal(hideFrame(bodyTail).visible.ears, false);
  assert.equal(hideFrame(bodyTail).visible.body, true);
  assert.equal(hideFrame(bodyTail).visible.tail, true);
  assert.match(hideFrame(bodyTail).description, /身体和尾巴/);
});

test('坐标边界、无效动作与不可变输入', () => {
  const state = createHide(); const snapshot = JSON.stringify(state);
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
  const under = move(createHide(), 'fox', 139, 200);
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
  const states = [createHide(), move(createHide(), 'fox', 268, 132), inside(), reduceHide(inside(), { type: 'book' }), move(createHide(), 'fox', 80, 195), reduceHide(move(createHide(), 'fox', 268, 140), { type: 'curtain' })];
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
  const state = move(createHide(), 'fox', 268, 132);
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
