import { shadowResults, shadowLevel, shadowProjection, type ShadowState, type ShadowTarget } from '../../../../../packages/family/shadow-play.ts';
export const SHADOW_TASKS = [
  ['挪方板，让右牌暗下来', '左窗留亮'], ['让高牌暗下来', '右窗留亮'], ['挪小灯，让左牌暗下来', '右窗留亮'],
  ['两边纸牌暗下来', '中窗留亮'], ['横牌暗下来', '下窗留亮'], ['中牌两盏都照不到', '两窗至少一盏照到'],
];
export function shadowName(s: ShadowState, id: string) {
  if (id === 'L') return s.lamps.length === 2 ? '左灯' : '小灯';
  if (id === 'R') return '右灯';
  return s.boards.length === 2 ? id === 'A' ? '甲板' : '乙板' : s.level === 5 ? '长板' : '方板';
}
export function shadowFeedback(s: ShadowState): string[] {
  const results = shadowResults(s), failed = results.find(t => !t.ok);
  if (!failed) {
    if (s.level === 6) {
      const windows = results.filter(t => t.allowedLit[0] !== 0);
      const count = windows[0]?.counts[0];
      if ((count === 1 || count === 2) && windows.every(t => t.counts.length === 1 && t.counts[0] === count)) {
        return ['中牌两盏都照不到', `两窗现在各有${count}盏照到`, `还可以试试各${count === 1 ? 2 : 1}盏，中牌仍留暗`];
      }
    }
    return ['纸牌暗了，窗还留亮', '都摆好了，也能换个摆法'];
  }
  const dark = failed.allowedLit[0] === 0;
  const problem = dark ? `${failed.id}${failed.counts.includes(0) ? '还有部分亮着' : '还亮着'}` : `${failed.id}${failed.counts.includes(0) ? '被挡住了' : '还没留亮'}`;
  if (!dark && (s.level === 2 || s.level === 5)) return [problem, `挪${shadowName(s, s.boards[0].id)}，让${failed.id}留亮`];
  const target = shadowLevel(s).targets.find(t => t.id === failed.id)!;
  const tallEnough = shadowProjection(s).some(p => p.box[2] <= target.box[2] && p.box[3] >= target.box[3]);
  const suggestion = s.level === 2 ? tallEnough ? '影子够高了，再挪方板对齐' : '影子高度还不够，换个前后槽再看' : s.level === 3 ? '板固定，试着挪小灯' : s.level === 4 ? '两块板之间要留空' : s.level === 5 ? s.boards[0].r === 90 ? '方向对了，再挪长板对齐' : '转一下长板再看' : s.level === 6 ? '看看是哪盏灯还照得到' : '挪方板，影子也会跟着走';
  return [problem, suggestion];
}
export function shadowTargetLabel(t: ReturnType<typeof shadowResults>[number]) {
  return `${t.id}：${t.ok ? t.allowedLit[0] === 0 ? '全暗' : '留亮' : t.allowedLit[0] === 0 ? '仍有光' : '部分被挡'}（${t.counts.join('或')}盏照到）`;
}
export function shadowTargetSummary(s: ShadowState) {
  const results = shadowResults(s);
  return shadowLevel(s).targets.map((target, index) => ({ target, index }))
    .sort((a, b) => (a.target.box[0] + a.target.box[1]) - (b.target.box[0] + b.target.box[1])
      || (a.target.box[2] + a.target.box[3]) - (b.target.box[2] + b.target.box[3]) || a.index - b.index)
    .map(({ target }) => {
      const result = results.find(r => r.id === target.id)!;
      return { id: result.id, label: shadowTargetLabel(result), countsText: `${result.counts.join('/')}盏`,
        status: result.ok ? '已符合' : '待调整', ok: result.ok };
    });
}
export function shadowLevelLabel(s: ShadowState) { return `第${s.level}关 ${shadowLevel(s).title}`; }

export function shadowTargetGlyph(level: number, target: Pick<ShadowTarget, 'id' | 'allowedLit'>): string {
  if ((level === 4 && target.id === '中窗') || (level === 5 && target.id === '下窗')
    || (level === 6 && (target.id === '左窗' || target.id === '右窗'))) return '';
  return target.allowedLit[0] === 0 ? '牌' : '窗';
}
