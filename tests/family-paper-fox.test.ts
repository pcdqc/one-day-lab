import assert from 'node:assert/strict';
import test from 'node:test';
import { createPaperFox, getPaperFoxFrame, PAPER_FOX_METADATA, PAPER_FOX_NOTES, reducePaperFox } from '../packages/family/paper-fox.ts';
import type { PaperFoxAction, PaperFoxState, PaperFoxVariant } from '../packages/family/paper-fox.ts';

const variants: readonly PaperFoxVariant[] = ['under', 'inside'];
const actions: readonly PaperFoxAction[] = [
  { type: 'book-open', open: true }, { type: 'book-open', open: false },
  { type: 'book-raise', raised: true }, { type: 'book-raise', raised: false },
  { type: 'window', open: true }, { type: 'window', open: false },
  { type: 'curtain', open: true }, { type: 'curtain', open: false },
  { type: 'touch-tail' }, { type: 'take' },
];
function expose(variant: PaperFoxVariant): PaperFoxAction {
  return variant === 'under' ? { type: 'book-raise', raised: true } : { type: 'book-open', open: true };
}
function cover(variant: PaperFoxVariant): PaperFoxAction {
  return variant === 'under' ? { type: 'book-raise', raised: false } : { type: 'book-open', open: false };
}
function play(variant: PaperFoxVariant, sequence: readonly PaperFoxAction[]): PaperFoxState {
  return sequence.reduce(reducePaperFox, createPaperFox(variant));
}

test('纸条只改变下／里的物件归属；新原创内容保持草稿', () => {
  assert.match(PAPER_FOX_NOTES.under, /压在蓝书下/);
  assert.match(PAPER_FOX_NOTES.inside, /夹在蓝书里/);
  assert.equal(PAPER_FOX_METADATA.status, 'draft');
  assert.equal(PAPER_FOX_METADATA.contentVersion, 'paper-fox-r1');
  assert.match(PAPER_FOX_METADATA.rights, /原创/);
  for (const variant of variants) {
    const state = createPaperFox(variant);
    assert.deepEqual([state.bookOpen, state.bookRaised, state.windowOpen, state.curtainOpen, state.fox], [false, false, true, false, 'home']);
    assert.equal(getPaperFoxFrame(state).foxVisible, false);
    assert.equal(getPaperFoxFrame(state).complete, false);
  }
});

for (const variant of variants) {
  test(`${variant}：先关窗再露出，直接拿到手`, () => {
    const visible = play(variant, [{ type: 'window', open: false }, expose(variant)]);
    assert.equal(visible.fox, 'home');
    assert.equal(getPaperFoxFrame(visible).foxVisible, true);
    const held = reducePaperFox(visible, { type: 'take' });
    assert.equal(held.fox, 'hand');
    assert.deepEqual(getPaperFoxFrame(held), { covered: false, foxVisible: true, foxAnchor: 'hand', complete: true });
  });

  test(`${variant}：开窗露出立即吹到帘脚，掀帘后开窗也能拿`, () => {
    const caught = play(variant, [expose(variant)]);
    assert.equal(caught.fox, 'curtain');
    assert.equal(caught.windowOpen, true);
    assert.match(caught.feedback, /风.*吹到窗边/);
    assert.deepEqual(getPaperFoxFrame(caught), { covered: true, foxVisible: false, foxAnchor: 'curtain', complete: false });
    const touched = reducePaperFox(caught, { type: 'touch-tail' });
    assert.equal(touched.feedback, '尾巴挂在帘脚，掀开看看');
    assert.equal(touched.fox, 'curtain');
    assert.equal(getPaperFoxFrame(reducePaperFox(touched, { type: 'take' })).complete, false);
    const visible = reducePaperFox(touched, { type: 'curtain', open: true });
    assert.equal(getPaperFoxFrame(visible).foxVisible, true);
    assert.equal(reducePaperFox(visible, { type: 'touch-tail' }).fox, 'curtain');
    assert.equal(reducePaperFox(visible, { type: 'take' }).fox, 'hand');
  });

  test(`${variant}：重新遮盖后开窗不吹，再露出才吹；仍暴露时开窗会吹`, () => {
    const visible = play(variant, [{ type: 'window', open: false }, expose(variant)]);
    const covered = reducePaperFox(visible, cover(variant));
    assert.equal(getPaperFoxFrame(covered).covered, true);
    const windyCovered = reducePaperFox(covered, { type: 'window', open: true });
    assert.equal(windyCovered.fox, 'home');
    assert.equal(reducePaperFox(windyCovered, expose(variant)).fox, 'curtain');
    assert.equal(reducePaperFox(visible, { type: 'window', open: true }).fox, 'curtain');
  });

  test(`${variant}：尾巴可见不等于能拿，触摸不给完成`, () => {
    const initial = createPaperFox(variant);
    const touched = reducePaperFox(initial, { type: 'touch-tail' });
    assert.equal(touched.feedback, variant === 'under' ? '还被书压着' : '还夹在书里');
    assert.equal(touched.fox, 'home');
    assert.equal(getPaperFoxFrame(reducePaperFox(initial, { type: 'take' })).complete, false);
    assert.equal(reducePaperFox(touched, { type: 'touch-tail' }), touched);
  });

  test(`${variant}：帘边不会被合书放书传回，拿到手后吸收所有旧操作`, () => {
    const caught = play(variant, [expose(variant)]);
    const movedBook = [
      { type: 'book-open', open: true }, { type: 'book-open', open: false },
      { type: 'book-raise', raised: true }, { type: 'book-raise', raised: false },
      { type: 'window', open: false }, { type: 'window', open: true },
    ] satisfies PaperFoxAction[];
    let state = caught;
    for (const action of movedBook) {
      state = reducePaperFox(state, action);
      assert.equal(state.fox, 'curtain');
      assert.equal(getPaperFoxFrame(state).foxAnchor, 'curtain');
    }
    const held = reducePaperFox(reducePaperFox(state, { type: 'curtain', open: true }), { type: 'take' });
    for (const action of actions) assert.equal(reducePaperFox(held, action), held);
  });

  test(`${variant}：物件重复设置保持引用，动作不改动输入`, () => {
    const initial = Object.freeze(createPaperFox(variant));
    const original = { ...initial };
    for (const action of [
      { type: 'book-open', open: false }, { type: 'book-raise', raised: false },
      { type: 'window', open: true }, { type: 'curtain', open: false },
    ] satisfies PaperFoxAction[]) assert.equal(reducePaperFox(initial, action), initial);
    const changed = reducePaperFox(initial, { type: 'window', open: false });
    assert.notEqual(changed, initial);
    assert.deepEqual(initial, original);
    assert.equal(changed.windowOpen, false);
    assert.deepEqual([changed.bookOpen, changed.bookRaised, changed.curtainOpen], [false, false, false]);
  });
}

test('书下锚在桌面，翻封面不露出；书里锚在整书，抬书不露出，翻开才露出', () => {
  const under = play('under', [{ type: 'window', open: false }, { type: 'book-open', open: true }]);
  assert.deepEqual(getPaperFoxFrame(under), { covered: true, foxVisible: false, foxAnchor: 'desk', complete: false });
  const raisedUnder = reducePaperFox(under, { type: 'book-raise', raised: true });
  assert.equal(getPaperFoxFrame(raisedUnder).foxAnchor, 'desk');
  assert.equal(getPaperFoxFrame(raisedUnder).foxVisible, true);
  const inside = play('inside', [{ type: 'window', open: false }, { type: 'book-raise', raised: true }]);
  assert.deepEqual(getPaperFoxFrame(inside), { covered: true, foxVisible: false, foxAnchor: 'book', complete: false });
  const openInside = reducePaperFox(inside, { type: 'book-open', open: true });
  assert.equal(getPaperFoxFrame(openInside).foxAnchor, 'book');
  assert.equal(getPaperFoxFrame(openInside).foxVisible, true);
});

test('同一完整探索顺序可以通两版，不强造必须换策略', () => {
  const sequence: readonly PaperFoxAction[] = [
    { type: 'book-open', open: true }, { type: 'book-raise', raised: true },
    { type: 'curtain', open: true }, { type: 'take' },
  ];
  for (const variant of variants) assert.equal(play(variant, sequence).fox, 'hand');
});

test('有界动作图：没有开窗暴露而停留原位、隐形拿取或倒退归位', () => {
  for (const variant of variants) {
    const queue = [createPaperFox(variant)];
    const seen = new Set<string>();
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const state = Object.freeze(queue[cursor]!);
      // 反馈不影响行动，合并相同物件布置，避免因文案形成重复节点。
      const key = JSON.stringify([state.bookOpen, state.bookRaised, state.windowOpen, state.curtainOpen, state.fox]);
      if (seen.has(key)) continue;
      seen.add(key);
      assert.ok(seen.size <= 48, '有限场景不能长出额外进度或隐藏状态');
      const frame = getPaperFoxFrame(state);
      assert.ok(!(state.fox === 'home' && !frame.covered && state.windowOpen));
      assert.equal(frame.complete, state.fox === 'hand');
      for (const action of actions) {
        const next = reducePaperFox(state, action);
        if (!frame.foxVisible) assert.notEqual(next.fox, 'hand');
        if (state.fox === 'curtain') assert.notEqual(next.fox, 'home');
        if (state.fox === 'hand') assert.equal(next, state);
        if (next.fox === 'hand' && state.fox !== 'hand') assert.equal(action.type, 'take');
        queue.push(next);
      }
    }
    assert.ok(seen.size > 10, '实际探索到多种物件布置');
  }
});
