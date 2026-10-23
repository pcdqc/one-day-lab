import { shadowTargetGlyph } from './presentation.ts';
import { shadowCells, shadowLevel, shadowProjection, type ShadowState } from '../../../../../packages/family/shadow-play.ts';

export function drawShadow(ctx: CanvasRenderingContext2D, state: ShadowState, width: number, height: number, paths = false, large = false) {
  ctx.clearRect(0, 0, width, height);
  const x = (v: number) => (v + 4) * width / 8, y = (v: number) => (v + 2) * height / 4;
  for (const cell of shadowCells(state)) {
    const [a, b, c, d] = cell.box, left = x(a), top = y(c), w = x(b) - left, h = y(d) - top;
    ctx.fillStyle = cell.lit === 0 ? '#263d49' : cell.lit === 1 && state.lamps.length === 2 ? '#9ab7c2' : '#dcebf0';
    ctx.fillRect(left, top, w, h);
    ctx.save(); ctx.beginPath(); ctx.rect(left, top, w, h); ctx.clip();
    ctx.strokeStyle = cell.lit === 0 ? '#657c86' : '#64818e'; ctx.lineWidth = 1;
    const gap = cell.lit === 0 ? 6 : 14;
    if (cell.lit < state.lamps.length) for (let k = left - h; k < left + w + h; k += gap) {
      ctx.beginPath(); ctx.moveTo(k, top); ctx.lineTo(k + h, top + h); ctx.stroke();
    }
    ctx.restore();
  }
  if (paths) for (const r of shadowProjection(state)) {
    const [a, b, c, d] = r.box;
    ctx.save(); ctx.strokeStyle = r.lamp === 'R' ? '#365e4d' : '#a8612d'; ctx.lineWidth = 2;
    ctx.setLineDash(r.lamp === 'R' ? [9, 4] : [3, 4]); ctx.strokeRect(x(a), y(c), x(b) - x(a), y(d) - y(c));
    ctx.font = `${large ? 22 : 18}px system-ui, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = '#263d49'; ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 3;
    const labelX = Math.max(3, Math.min(width - 26, x(a) + 3)), labelY = Math.max(3, Math.min(height - 26, y(c) + 3));
    ctx.strokeText(r.lamp, labelX, labelY); ctx.fillText(r.lamp, labelX, labelY); ctx.restore();
  }
  for (const t of shadowLevel(state).targets) {
    const [a, b, c, d] = t.box;
    ctx.strokeStyle = '#a8612d'; ctx.lineWidth = 2; ctx.strokeRect(x(a), y(c), x(b) - x(a), y(d) - y(c));
    const label = shadowTargetGlyph(state.level, t);
    if (!label) continue;
    ctx.font = `${large ? 22 : 18}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 3;
    ctx.strokeText(label, x((a + b) / 2), y((c + d) / 2)); ctx.fillStyle = '#263d49'; ctx.fillText(label, x((a + b) / 2), y((c + d) / 2));
  }
}
