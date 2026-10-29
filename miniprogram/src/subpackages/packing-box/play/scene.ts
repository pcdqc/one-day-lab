import { packingLevel, packingSize, packingLegal, packingSweep, PACKING_NAMES, type PackingId, type PackingState } from '../../../../../packages/family/packing-box.ts';
const fills: Record<PackingId, string> = { mat: '#d9e4ce', tube: '#cde1e5', box: '#edddbf', book: '#e9ced0', cup: '#e4e0f1', ball: '#f3df9e' };
export function drawPacking(ctx: CanvasRenderingContext2D, s: PackingState, options: { width: number; large: boolean; selected: PackingId | null; art?: boolean }) {
  const l = packingLevel(s.level), cell = options.width / l.board[0], height = cell * l.board[1];
  ctx.clearRect(0, 0, options.width, height);
  if (!options.art) { ctx.fillStyle = '#fffaf0'; ctx.fillRect(0, 0, options.width, height); }
  ctx.strokeStyle = '#c7cbb9'; ctx.lineWidth = 1;
  for (let x = 1; x < l.board[0]; x++) { ctx.beginPath(); ctx.moveTo(x * cell, 0); ctx.lineTo(x * cell, height); ctx.stroke(); }
  for (let y = 1; y < l.board[1]; y++) { ctx.beginPath(); ctx.moveTo(0, y * cell); ctx.lineTo(options.width, y * cell); ctx.stroke(); }
  if (options.selected && s.mode === 'trial' && s.layout[options.selected]) {
    const p = s.layout[options.selected]!, [w, h] = packingSize(options.selected, p), sweep = packingSweep(s, options.selected);
    const depth = sweep.distance === null ? l.board[1] - p[1] - h : sweep.distance;
    ctx.fillStyle = '#ffe7a1b8'; ctx.fillRect(p[0] * cell + 3, (p[1] + h) * cell, w * cell - 6, depth * cell);
    if (sweep.distance !== null) {
      const y = (p[1] + h + sweep.distance) * cell;
      ctx.strokeStyle = '#a8612d'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(p[0] * cell + 5, y); ctx.lineTo((p[0] + w) * cell - 5, y); ctx.stroke();
    }
  }
  for (const id of l.pieces) {
    const p = s.layout[id]; if (!p) continue;
    const [w, h] = packingSize(id, p), x = p[0] * cell + 4, y = p[1] * cell + 4;
    ctx.fillStyle = fills[id]; ctx.fillRect(x, y, w * cell - 8, h * cell - 8);
    ctx.strokeStyle = id === options.selected ? '#a8612d' : '#304b42'; ctx.lineWidth = id === options.selected ? 4 : 2;
    ctx.strokeRect(x, y, w * cell - 8, h * cell - 8);
    ctx.fillStyle = '#304b42'; ctx.font = `${options.large ? 22 : 18}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(PACKING_NAMES[id], (p[0] + w / 2) * cell, (p[1] + h / 2) * cell);
    // A seam on each tray makes rectangular occupancy distinct from the drawn object.
    ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 8, y + 8); ctx.lineTo(x + Math.min(w * cell - 24, 26), y + 8); ctx.stroke();
  }
  if (s.preview) {
    const { id, at: p } = s.preview, [w, h] = packingSize(id, p);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, options.width, height); ctx.clip();
    ctx.strokeStyle = '#a8612d'; ctx.lineWidth = 4; ctx.setLineDash([7, 4]);
    ctx.fillStyle = packingLegal(l, { ...s.layout, [id]: p }) ? 'rgba(55,117,138,0.18)' : 'rgba(168,97,45,0.22)';
    ctx.fillRect(p[0] * cell + 3, p[1] * cell + 3, w * cell - 6, h * cell - 6);
    ctx.strokeRect(p[0] * cell + 3, p[1] * cell + 3, w * cell - 6, h * cell - 6); ctx.restore();
  }
}
