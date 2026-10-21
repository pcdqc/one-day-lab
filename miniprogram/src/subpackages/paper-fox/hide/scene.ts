import { FOX_PARTS, bookRect, foxRect, CURTAIN_RECT, type HideState, type HideObject } from '../../../../../packages/family/paper-hide.ts';

// Every fox silhouette is the rule engine's polygon, including its occlusion.
export function drawHide(ctx: CanvasRenderingContext2D, state: HideState, selected: HideObject, previous: HideState | null = null, progress = 1) {
  ctx.clearRect(0, 0, 360, 360);
  ctx.fillStyle = '#e8eee3'; ctx.fillRect(0, 0, 360, 360);
  ctx.fillStyle = '#c6d6cd'; ctx.fillRect(247, 20, 94, 87);
  ctx.fillStyle = '#f7ecd0'; ctx.fillRect(253, 26, 82, 75);
  ctx.fillStyle = '#b8cecd'; ctx.fillRect(259, 32, 70, 63);
  ctx.fillStyle = '#f6efda'; ctx.beginPath(); ctx.arc(310, 45, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#758d83'; ctx.fillRect(292, 26, 4, 75); ctx.fillRect(253, 63, 82, 4);
  ctx.fillStyle = '#e1c8a2'; ctx.fillRect(0, 132, 360, 228);
  ctx.fillStyle = '#b59b76'; ctx.fillRect(0, 132, 360, 7);
  ctx.strokeStyle = '#cfb38a'; ctx.lineWidth = 1;
  for (let y = 175; y < 360; y += 49) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(360, y - 7); ctx.stroke(); }
  person(ctx, 58, 69, false, state.holding);
  person(ctx, 177, 69, true, state.holding);
  ctx.fillStyle = '#536c5e'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('小满', 58, 124); ctx.fillText(state.holding ? '奶奶拿起了书' : '奶奶等你邀请', 177, 124);
  const currentBook = bookRect(state), currentFox = foxRect(state);
  const oldBook = previous ? bookRect(previous) : currentBook, oldFox = previous ? foxRect(previous) : currentFox;
  const mix = (a: number, b: number) => a + (b - a) * progress;
  const book = { ...currentBook, x: mix(oldBook.x, currentBook.x), y: mix(oldBook.y, currentBook.y) };
  const fox = { ...currentFox, x: mix(oldFox.x, currentFox.x), y: mix(oldFox.y, currentFox.y) };
  ctx.fillStyle = 'rgba(83,60,32,.15)'; ctx.beginPath(); ctx.ellipse(book.x + 66, state.book.y + 113, state.holding ? 53 : 70, state.holding ? 5 : 9, 0, 0, Math.PI * 2); ctx.fill();
  const drawFox = () => {
    ctx.save(); ctx.translate(fox.x, fox.y);
    for (const shape of FOX_PARTS) {
      ctx.fillStyle = shape.part === 'tail' ? '#be733f' : shape.part === 'ears' ? '#bb7046' : '#d9904f';
      ctx.beginPath(); shape.points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.fill();
    }
    // Decorative detail remains inside the same silhouette.
    ctx.fillStyle = '#fff1d0'; ctx.beginPath(); ctx.moveTo(8, 32); ctx.lineTo(30, 43); ctx.lineTo(49, 32); ctx.lineTo(30, 59); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#423d32'; for (const x of [17, 39]) { ctx.beginPath(); ctx.arc(x, 29, 2.3, 0, Math.PI * 2); ctx.fill(); }
    ctx.beginPath(); ctx.arc(29, 43, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff1d0'; ctx.beginPath(); ctx.moveTo(72, 44); ctx.lineTo(79, 41); ctx.lineTo(75, 57); ctx.lineTo(69, 56); ctx.closePath(); ctx.fill();
    ctx.restore();
  };
  if (state.fox.place === 'desk') drawFox();
  ctx.fillStyle = '#3c637a'; ctx.fillRect(book.x, book.y, 132, 116);
  ctx.strokeStyle = '#284e66'; ctx.lineWidth = 2; ctx.strokeRect(book.x + 1, book.y + 1, 130, 114);
  if (state.book.open) {
    ctx.fillStyle = '#f8f0d7'; ctx.fillRect(book.x + 5, book.y + 5, 122, 106);
    ctx.fillStyle = '#d6c7a5'; ctx.fillRect(book.x + 64, book.y + 5, 2, 106);
    ctx.strokeStyle = '#d6c7a5'; ctx.lineWidth = 1;
    for (let y = 27; y < 100; y += 16) { ctx.beginPath(); ctx.moveTo(book.x + 15, book.y + y); ctx.lineTo(book.x + 54, book.y + y); ctx.moveTo(book.x + 76, book.y + y); ctx.lineTo(book.x + 116, book.y + y); ctx.stroke(); }
  } else {
    ctx.strokeStyle = '#90a8b4'; ctx.lineWidth = 1; ctx.strokeRect(book.x + 9, book.y + 8, 114, 99);
    ctx.fillStyle = '#f6e6be'; ctx.textAlign = 'center'; ctx.font = '17px sans-serif'; ctx.fillText('小故事', book.x + 67, book.y + 57);
    ctx.fillStyle = '#bdcfcd'; ctx.fillRect(book.x + 16, book.y + 15, 3, 86);
  }
  if (state.fox.place === 'inside' && state.book.open) {
    drawFox();
    ctx.strokeStyle = '#a18e6c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(book.x + 68, book.y + 7); ctx.lineTo(book.x + 68, book.y + 103); ctx.stroke();
  } else if (state.fox.place === 'inside') {
    // Render only the parts outside the cover, rather than painting a whole fox on top.
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 360, 360); ctx.rect(book.x, book.y, 132, 116); ctx.clip('evenodd'); drawFox(); ctx.restore();
  }
  const c = CURTAIN_RECT;
  ctx.fillStyle = '#9d7356'; ctx.fillRect(c.x - 4, c.y - 5, c.width + 8, 5);
  ctx.fillStyle = '#bb9574'; ctx.fillRect(c.x, c.y, c.width, state.curtainOpen ? 28 : c.height);
  ctx.strokeStyle = '#a67d5e'; ctx.lineWidth = 2;
  for (let x = c.x + 9; x < c.x + c.width; x += 16) { ctx.beginPath(); ctx.moveTo(x, c.y); ctx.lineTo(x - 3, c.y + (state.curtainOpen ? 28 : c.height)); ctx.stroke(); }
  // Selection marks do not reveal a hidden fox's silhouette.
  const rect = selected === 'book' ? book : selected === 'fox' ? fox : { ...c, height: state.curtainOpen ? 28 : c.height };
  if (selected !== 'fox') { ctx.strokeStyle = '#668773'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.strokeRect(rect.x - 4, rect.y - 4, rect.width + 8, rect.height + 8); ctx.setLineDash([]); }
}
function person(ctx: CanvasRenderingContext2D, x: number, y: number, grandma: boolean, holding: boolean) {
  ctx.fillStyle = grandma ? '#c1bbb0' : '#4b493e'; ctx.beginPath(); ctx.arc(x, y - 17, grandma ? 20 : 18, Math.PI, Math.PI * 2); ctx.fill();
  if (grandma) { ctx.beginPath(); ctx.arc(x - 17, y - 24, 9, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#e4bf91'; ctx.beginPath(); ctx.ellipse(x, y - 11, 15, 18, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = grandma ? '#957966' : '#879c75'; ctx.beginPath(); ctx.moveTo(x - 21, y + 39); ctx.lineTo(x - 14, y + 9); ctx.quadraticCurveTo(x, y + 2, x + 14, y + 9); ctx.lineTo(x + 21, y + 39); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#443e33'; for (const dx of [-5, 5]) { ctx.beginPath(); ctx.arc(x + dx, y - 12, 1.4, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = '#a06f4d'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y - 6, 5, 0.2, 2.9); ctx.stroke();
  if (grandma) { ctx.strokeStyle = '#79736b'; ctx.lineWidth = 1; for (const dx of [-6, 6]) { ctx.beginPath(); ctx.arc(x + dx, y - 12, 5, 0, Math.PI * 2); ctx.stroke(); } }
  ctx.strokeStyle = '#e4bf91'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + 12, y + 17); ctx.lineTo(x + (grandma && holding ? 31 : 23), y + (grandma && holding ? 4 : 33)); ctx.stroke();
}
