import { FOX_PARTS, bookRect, foxRect, CURTAIN_RECT, hideSceneTargets, hideGrandmaX, hideTuckRim, type HideState, type HideObject, type HideWindEffect, type Rect } from '../../../../../packages/family/paper-hide.ts';

export interface HidePresentation {
  readonly previous?: HideState | null;
  readonly kind?: 'move' | 'book' | 'tuck' | 'wind' | 'visit' | 'restore' | 'curtain' | null;
  readonly progress?: number;
  readonly effect?: HideWindEffect | null;
  readonly large?: boolean;
  readonly intro?: boolean;
}
const C = { wall: '#cbd7c6', wallLight: '#e3e8d7', ink: '#384e49', cream: '#f4ead0', paper: '#fff7df', blue: '#355d70', blueLight: '#608492', blueDark: '#244654', amber: '#db914b', skin: '#e9bd91', sleeve: '#9b766d' };
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
function poly(ctx: CanvasRenderingContext2D, points: readonly (readonly [number, number])[], fill: string) {
  ctx.fillStyle = fill; ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill();
}
function line(ctx: CanvasRenderingContext2D, points: readonly (readonly [number, number])[], color: string, width = 1) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
}
function oval(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}
function text(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, size = 11, color = C.ink) {
  ctx.fillStyle = color; ctx.font = `${size}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(value, x, y);
}

/** A 360-unit paper stage. Presentation is bounded, readonly and never advances rules. */
export function drawHide(ctx: CanvasRenderingContext2D, state: HideState, selected: HideObject, presentation: HidePresentation = {}) {
  const p = clamp(presentation.progress ?? 1), previous = presentation.previous;
  const kind = presentation.kind, beforeBook = previous ? bookRect(previous) : bookRect(state), finalBook = bookRect(state);
  const lift = kind === 'visit' ? smooth((p - .32) / .58) : kind === 'restore' ? smooth(p / .66) : smooth(p);
  const book = { ...finalBook, x: mix(beforeBook.x, finalBook.x, lift), y: mix(beforeBook.y, finalBook.y, lift) };
  const finalFox = foxRect(state), oldFox = previous ? foxRect(previous) : finalFox;
  let fox = { ...finalFox, x: mix(oldFox.x, finalFox.x, kind === 'tuck' ? smooth(p) : lift), y: mix(oldFox.y, finalFox.y, kind === 'tuck' ? smooth(p) : lift) };
  if (kind === 'wind' && presentation.effect?.path.length) {
    const path = presentation.effect.path, index = smooth((p - .16) / .68) * (path.length - 1), a = path[Math.floor(index)]!, b = path[Math.min(path.length - 1, Math.ceil(index))]!;
    fox = { ...fox, x: mix(a.x, b.x, index % 1), y: mix(a.y, b.y, index % 1) };
  }
  const contact = kind === 'visit' ? smooth(p / .32) : kind === 'restore' ? 1 - smooth((p - .66) / .34) : state.holding ? 1 : 0;
  const holdingHeadX = hideGrandmaX({ ...state, holding: true });
  const headX = mix(177, holdingHeadX, kind === 'restore' ? contact : kind === 'visit' ? smooth(p / .32) : state.holding ? 1 : 0);

  ctx.clearRect(0, 0, 360, 360); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  background(ctx);
  child(ctx);
  grandma(ctx, headX, book, contact, false);
  // A single paper tabletop plane keeps the hit geometry undistorted.
  ctx.fillStyle = '#e4ccaa'; ctx.fillRect(0, 132, 360, 228);
  ctx.fillStyle = '#f0ddbc'; ctx.fillRect(0, 139, 360, 217);
  poly(ctx, [[0,139],[360,139],[360,161],[0,151]], '#f5e4c7');
  line(ctx, [[0,133],[360,133]], '#a99074', 2);
  line(ctx, [[0,141],[360,141]], '#fff0d4', 2);
  // Broad, fixed fibres: no random per-frame noise or fake interactive objects.
  for (const [x, y, length] of [[12,174,42],[205,170,29],[23,302,35],[113,331,54],[254,330,39],[172,286,25]]) line(ctx, [[x!,y!],[x!+length!,y!-1]], '#e7cfab', .8);
  grandma(ctx, headX, book, contact, true);
  if (presentation.effect) wind(ctx, presentation.effect, kind === 'wind' ? p : 1);
  oval(ctx, book.x + 69, state.book.y + 113, 65 - contact * 12, 6 + contact * 2, 'rgba(76,62,45,.12)');
  const drawFox = () => paperFox(ctx, fox);
  if (state.fox.place === 'desk' || kind === 'tuck' && p < 1) drawFox();
  // A loose fox stays on the desk behind the curtain; only the held book and its contents come forward.
  if (state.holding) curtain(ctx, state, previous, kind === 'curtain' ? p : 1);
  if (state.holding) targets(ctx, state, book, presentation.large === true, false);
  paperBook(ctx, book, state, presentation, p);
  if (state.fox.place === 'inside') {
    if (state.book.open) {
      if (kind !== 'tuck' || p >= 1) drawFox();
      else { ctx.save(); ctx.beginPath(); ctx.rect(book.x, book.y, book.width, book.height); ctx.clip(); drawFox(); ctx.restore(); }
      const rim = hideTuckRim(state), rx = rim.x + book.x - finalBook.x, ry = rim.y + book.y - finalBook.y;
      ctx.save(); ctx.beginPath(); ctx.rect(rx, ry, rim.width, rim.height); ctx.clip();
      ctx.fillStyle = '#fff4d6'; ctx.fillRect(rx, ry, rim.width, rim.height);
      line(ctx, [[rx,ry+.5],[rx+rim.width,ry+.5]], '#b9a582', 1);
      line(ctx, [[rx,ry+rim.height-1],[rx+rim.width,ry+rim.height-1]], '#e1cfaa', 1);
      ctx.restore();
    } else {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 360, 360); ctx.rect(book.x, book.y, book.width, book.height); ctx.clip('evenodd'); drawFox(); ctx.restore();
    }
  }
  if (state.fox.place === 'desk' && presentation.effect?.reason === 'pressed') {
    line(ctx, [[book.x+book.width-12,book.y+book.height-3],[book.x+book.width-2,book.y+book.height-3]], '#77674e', 1.5);
  }
  hands(ctx, book, headX, contact);
  targets(ctx, state, book, presentation.large === true, true);
  // A quiet corner mark selects the book without inventing a fox outline through occlusion.
  if (selected === 'book') {
    const x = book.x - 3, y = book.y - 3;
    line(ctx, [[x,y+12],[x,y],[x+12,y]], '#56765e', 2);
    line(ctx, [[x+138,y+106],[x+138,y+122],[x+124,y+122]], '#56765e', 2);
  }
  if (presentation.intro) {
    ctx.fillStyle = '#fff5dc'; ctx.fillRect(fox.x+11, fox.y-24, 58, 18);
    text(ctx, '拖一拖', fox.x+40, fox.y-11, presentation.large ? 13 : 11);
  }
  if (!state.holding) curtain(ctx, state, previous, kind === 'curtain' ? p : 1);
  if (!state.holding) targets(ctx, state, book, presentation.large === true, false);
  ctx.fillStyle = '#c5a17d'; ctx.fillRect(0, 356, 360, 4);
  ctx.fillStyle = '#f8e9cc'; ctx.fillRect(0, 356, 360, 1);
  line(ctx, [[0,358],[360,358]], '#a38367', 1);
}
function background(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = C.wall; ctx.fillRect(0,0,360,360);
  poly(ctx, [[0,0],[239,0],[216,132],[0,132]], '#d8dfcd');
  line(ctx, [[16,12],[16,118]], '#e7ebdb', 1);
  line(ctx, [[22,12],[22,118]], '#c5d0be', .6);
  // Recess, bevel, sash, and a fixed open slit. Wind always enters from this right side.
  ctx.fillStyle = '#aebfb0'; ctx.fillRect(242,14,108,116);
  ctx.fillStyle = '#f7efd7'; ctx.fillRect(246,17,101,109);
  ctx.fillStyle = '#c2d6d5'; ctx.fillRect(253,26,82,75);
  poly(ctx, [[253,76],[278,54],[294,69],[315,46],[335,67],[335,101],[253,101]], '#adc5bd');
  oval(ctx,316,40,10,10,'#f8edc6');
  poly(ctx, [[257,30],[273,30],[257,57]], '#e5eeE3');
  ctx.fillStyle = '#eee2c4'; ctx.fillRect(290,26,5,75); ctx.fillRect(253,63,82,5);
  ctx.fillStyle = '#6d8c84'; ctx.fillRect(333,26,4,75);
  line(ctx, [[338,29],[338,99]], '#e9f0dd', 2);
  ctx.fillStyle = '#d0b58e'; ctx.fillRect(242,105,108,7);
  ctx.fillStyle = '#f9eac9'; ctx.fillRect(241,103,110,3);
  line(ctx, [[341,72],[346,69],[343,75]], '#6e938b', 1.4);
}
function child(ctx: CanvasRenderingContext2D) {
  poly(ctx, [[20,132],[26,105],[38,96],[62,98],[76,132]], '#78927c');
  poly(ctx, [[36,102],[47,118],[59,102],[58,132],[35,132]], '#9eb197');
  oval(ctx,48,77,20,24,'rgba(60,62,44,.12)');
  oval(ctx,47,74,20,23,'#eac393');
  poly(ctx, [[26,73],[25,56],[34,45],[53,44],[67,55],[68,75],[59,63],[48,62],[38,67]], '#414e44');
  poly(ctx, [[28,56],[38,47],[54,47],[61,53],[40,52]], '#61705c');
  oval(ctx,39,76,1.5,1.7,C.ink); oval(ctx,56,76,1.5,1.7,C.ink);
  line(ctx, [[43,86],[48,88],[53,85]], '#ac7354', 1.1);
  oval(ctx,34,83,4,2,'#dfa382'); oval(ctx,61,83,4,2,'#dfa382');
  // Small folded pointing hand guides attention toward the table, without a label.
  line(ctx, [[65,112],[78,123],[86,133]], '#597663', 12);
  line(ctx, [[78,124],[91,133]], C.skin, 7);
  line(ctx, [[90,133],[102,137]], C.skin, 4);
}
function grandma(ctx: CanvasRenderingContext2D, x: number, book: Rect, contact: number, arms: boolean) {
  if (arms) {
    for (const side of [-1,1]) {
      const sx=x+side*24, sy=111, tx=mix(x+side*30,side<0?book.x+3:book.x+129,contact), ty=mix(146,book.y+65,contact);
      const ex=mix(sx,tx,.48)+side*12, ey=Math.max(128, mix(sy,ty,.58)+17);
      line(ctx, [[sx,sy],[ex,ey],[tx,ty]], '#85645e', 18);
      line(ctx, [[sx-2,sy-2],[ex-2,ey-2],[tx-2,ty-2]], '#ae8c7e', 12);
      line(ctx, [[ex-3,ey-3],[ex+4,ey+2]], '#c4a293', 1);
      oval(ctx,tx,ty,7,10,C.skin);
    }
    return;
  }
  poly(ctx, [[x-34,137],[x-28,104],[x-15,93],[x+16,93],[x+30,106],[x+36,137]], C.sleeve);
  poly(ctx, [[x-16,96],[x,112],[x+16,96],[x+20,137],[x-21,137]], '#b79582');
  line(ctx, [[x-16,98],[x-7,110],[x-11,131]], '#d2b49a', 1.3);
  for (const y of [115,125]) oval(ctx,x+4,y,1.4,1.4,'#735b52');
  oval(ctx,x-18,46,11,12,'#adb3a8');
  oval(ctx,x,62,24,29,'rgba(65,73,57,.12)');
  oval(ctx,x,57,23,27,'#e7bd94');
  poly(ctx, [[x-24,61],[x-24,42],[x-16,29],[x,25],[x+18,32],[x+24,47],[x+22,61],[x+14,47],[x,44],[x-12,49]], '#b6bdb1');
  line(ctx, [[x-17,39],[x-6,32],[x+6,32]], '#d8dcd0', 2);
  for (const dx of [-9,9]) { ctx.strokeStyle='#5d7068'; ctx.lineWidth=1.1; ctx.beginPath(); ctx.ellipse(x+dx,61,7,6,0,0,Math.PI*2); ctx.stroke(); oval(ctx,x+dx+1,62,1.5,1.5,C.ink); }
  line(ctx, [[x-2,61],[x+2,61]], '#5d7068', 1);
  line(ctx, [[x-6,75],[x,78],[x+6,74]], '#a86f51', 1.2);
  oval(ctx,x-16,70,3.4,2,'#dda388'); oval(ctx,x+16,70,3.4,2,'#dda388');
}
function hands(ctx: CanvasRenderingContext2D, book: Rect, headX: number, contact: number) {
  if (contact <= 0) return;
  // Front fingers stay within the existing book occluder; the palms/arms are behind.
  ctx.save(); ctx.beginPath(); ctx.rect(book.x,book.y,book.width,book.height); ctx.clip();
  for (const side of [-1,1]) {
    const x=mix(headX+side*30,side<0?book.x+3:book.x+129,contact), y=mix(146,book.y+65,contact);
    oval(ctx,x,y,6,10,C.skin);
    for (const dy of [-5,0,5]) line(ctx, [[x,y+dy],[x-side*5,y+dy+1]], '#bd8f6c', .7);
    line(ctx, [[x-side*2,y-8],[x-side*7,y-12],[x-side*8,y-7]], C.skin, 4);
  }
  ctx.restore();
}
function paperFox(ctx: CanvasRenderingContext2D, fox: Rect) {
  ctx.save(); ctx.translate(fox.x,fox.y);
  for (const shape of FOX_PARTS) {
    ctx.beginPath(); shape.points.forEach((pt,i)=>i?ctx.lineTo(pt.x,pt.y):ctx.moveTo(pt.x,pt.y)); ctx.closePath();
    ctx.fillStyle=shape.part==='tail'?'#bc743e':shape.part==='ears'?'#c47d43':C.amber; ctx.fill();
    ctx.save(); ctx.clip();
    if (shape.part==='ears') { poly(ctx, [[12,5],[20,17],[9,17]], '#edb56f'); poly(ctx, [[38,5],[45,17],[35,17]], '#edb56f'); }
    if (shape.part==='body') {
      poly(ctx, [[5,18],[29,30],[50,18],[30,62]], '#eda856');
      poly(ctx, [[8,32],[29,43],[49,32],[30,59]], '#fff1cd');
      poly(ctx, [[30,62],[50,45],[55,74],[38,74]], '#c47b3c');
      poly(ctx, [[16,73],[27,65],[35,73]], '#f2b768');
      for (const x of [17,39]) oval(ctx,x,29,2,2.2,'#3c453c');
      poly(ctx, [[26,40],[33,40],[29,45]], '#41473d');
      line(ctx, [[29,46],[29,50]], '#c99561', .7);
    }
    if (shape.part==='tail') { poly(ctx, [[72,43],[80,40],[75,65],[67,66]], '#f8e9bd'); line(ctx, [[56,69],[76,49]], '#e3a264', 1); }
    line(ctx, shape.points.map(pt=>[pt.x,pt.y] as const), 'rgba(107,68,30,.26)', 1.3);
    ctx.restore();
  }
  ctx.restore();
}
function paperBook(ctx: CanvasRenderingContext2D, b: Rect, state: HideState, presentation: HidePresentation, p: number) {
  const x=b.x,y=b.y;
  ctx.fillStyle=C.blueDark; ctx.fillRect(x,y,132,116);
  ctx.fillStyle=C.blue; ctx.fillRect(x+1,y+1,130,111);
  ctx.fillStyle='#e4d4ae'; ctx.fillRect(x+7,y+108,121,5);
  line(ctx, [[x+9,y+110],[x+126,y+110]], '#ad9d7e', .6);
  line(ctx, [[x+9,y+112],[x+126,y+112]], '#fbefd1', .8);
  const turning = presentation.kind==='book' && presentation.previous && p<1;
  if (state.book.open || turning) {
    poly(ctx, [[x+5,y+5],[x+62,y+6],[x+65,y+11],[x+65,y+107],[x+58,y+105],[x+5,y+108]], '#f4e8c7');
    poly(ctx, [[x+66,y+11],[x+72,y+6],[x+127,y+5],[x+127,y+108],[x+73,y+105],[x+66,y+108]], '#fff4d6');
    poly(ctx, [[x+59,y+7],[x+65,y+11],[x+66,y+108],[x+59,y+105]], '#d9c49b');
    line(ctx, [[x+66,y+11],[x+66,y+107]], '#aa9878', 1.2);
    // Sparse illustrated spread, rather than rows of pretend writing.
    poly(ctx, [[x+15,y+54],[x+29,y+35],[x+42,y+55]], '#c7cfa7');
    poly(ctx, [[x+30,y+55],[x+43,y+43],[x+54,y+55]], '#a9bea1');
    oval(ctx,x+21,y+27,6,6,'#e8c17b');
    for (const [yy,len] of [[70,35],[77,29],[84,36]]) line(ctx, [[x+16,y+yy!],[x+16+len!,y+yy!]], '#d1c29f', 1.2);
    line(ctx, [[x+79,y+21],[x+113,y+21]], '#dfcda7', 1);
    // Visible receiving slit belongs to the shared tuck target; its rim stays on paper.
    line(ctx, [[x+76,y+34],[x+76,y+86],[x+116,y+86]], '#ccb58e', 1);
    poly(ctx, [[x+116,y+34],[x+116,y+43],[x+107,y+34]], '#e8d5ae');
    line(ctx, [[x+107,y+34],[x+116,y+43]], '#c4ad87', .7);
    line(ctx, [[x+125,y+95],[x+115,y+105],[x+125,y+105]], '#b7a381', 1);
  }
  if (!state.book.open && !turning) cover(ctx,x,y,132);
  if (turning) {
    const phase=state.book.open?p:1-p, width=132*(1-smooth(phase));
    if (width>1) { cover(ctx,x,y,width); poly(ctx, [[x+width,y+1],[x+width+Math.sin(phase*Math.PI)*9,y+9],[x+width+Math.sin(phase*Math.PI)*9,y+105],[x+width,y+112]], '#b5c6c1'); }
  }
}
function cover(ctx: CanvasRenderingContext2D, x: number, y: number, width: number) {
  ctx.save(); ctx.beginPath(); ctx.rect(x,y,width,112); ctx.clip();
  ctx.fillStyle=C.blue; ctx.fillRect(x,y,132,112);
  poly(ctx, [[x,y],[x+10,y+2],[x+10,y+111],[x,y+112]], '#294c5c');
  line(ctx, [[x+13,y+5],[x+13,y+105]], '#8fa6a7', 1);
  ctx.strokeStyle='#9bb3af'; ctx.lineWidth=.7; ctx.strokeRect(x+20,y+13,98,84);
  poly(ctx, [[x+53,y+66],[x+67,y+40],[x+84,y+66]], '#a9c2b1');
  poly(ctx, [[x+70,y+66],[x+82,y+50],[x+99,y+66]], '#719787');
  oval(ctx,x+48,y+38,7,7,'#e6c38a');
  line(ctx, [[x+42,y+80],[x+96,y+80]], '#b0c2b5', 1);
  poly(ctx, [[x+109,y+3],[x+128,y+3],[x+128,y+22]], '#b8c8bc');
  line(ctx, [[x+109,y+3],[x+128,y+22]], '#e1e4d0', 1);
  ctx.restore();
}
function curtain(ctx: CanvasRenderingContext2D, state: HideState, previous: HideState | null | undefined, p: number) {
  const c=CURTAIN_RECT, h=mix(previous?.curtainOpen===false?c.height:28,state.curtainOpen?28:c.height,smooth(p));
  ctx.fillStyle='#8d8069'; ctx.fillRect(c.x-5,c.y-7,c.width+10,4);
  ctx.fillStyle='#a38b6e'; ctx.fillRect(c.x,c.y,c.width,h);
  for (let i=0;i<4;i++) {
    const x=c.x+i*17;
    poly(ctx, [[x,c.y],[x+9,c.y],[x+13,c.y+h],[x,c.y+h]], i%2?'#d1b78b':'#d9c196');
    poly(ctx, [[x+9,c.y],[x+17,c.y],[x+17,c.y+h],[x+13,c.y+h]], '#b59b76');
    line(ctx, [[x+2,c.y+2],[x+2,c.y+h-3]], '#e8d6af', .7);
  }
  line(ctx, [[c.x,c.y+h-3],[c.x+c.width,c.y+h-3]], '#8f785b', 1.2);
  const ringY=c.y+h-13;
  ctx.strokeStyle='#f8e7bc'; ctx.lineWidth=2; ctx.beginPath(); ctx.ellipse(c.x+34,ringY,5,6,0,0,Math.PI*2); ctx.stroke();
  line(ctx, [[c.x+34,ringY-7],[c.x+34,ringY-11]], '#816c53', 1.3);
}
function wind(ctx: CanvasRenderingContext2D, effect: HideWindEffect, p: number) {
  const animated=p<1, strength=animated?Math.sin(clamp(p)*Math.PI)*.65+.2:.28;
  ctx.save(); ctx.strokeStyle=`rgba(92,132,130,${strength})`; ctx.lineWidth=1.6;
  for (let i=0;i<effect.lines.length;i++) {
    const segment=effect.lines[i]!, end=segment.to.x, start=segment.from.x;
    if (start-end<2) { line(ctx, [[start+2,segment.from.y-3],[start+5,segment.from.y],[start+2,segment.from.y+3]], '#8ba5a0', 1); continue; }
    const span=start-end, shown=animated?Math.max(8,span*clamp(p/.28)):Math.min(40,span), right=animated?start:start-2, left=Math.max(end,right-shown);
    ctx.beginPath(); ctx.moveTo(right,segment.from.y); ctx.lineTo(left,segment.to.y); ctx.stroke();
    if (right-left>12) { ctx.beginPath(); ctx.moveTo(left+5,segment.to.y-3); ctx.lineTo(left,segment.to.y); ctx.lineTo(left+5,segment.to.y+3); ctx.stroke(); }
  }
  ctx.restore();
}
function targets(ctx: CanvasRenderingContext2D, state: HideState, book: Rect, large: boolean, onBook: boolean) {
  const targets=hideSceneTargets(state);
  for (const target of targets) {
    if ((target.id === 'book' || target.id === 'tuck') !== onBook) continue;
    if (target.id==='book') {
      // Page-corner symbol follows animated geometry, not the final state's location.
      const base=bookRect(state), x=target.rect.x+book.x-base.x, y=target.rect.y+book.y-base.y;
      line(ctx, [[x+4,y+5],[x+15,y+5],[x+15,y+16]], state.book.open?'#b59b71':'#d3ddca', 1.5);
      line(ctx, [[x+11,y+13],[x+15,y+17],[x+19,y+13]], state.book.open?'#b59b71':'#d3ddca', 1.3);
    } else if(target.id==='tuck') {
      // This target is on the book's actual local (76,34,40,52) receiving area.
      const base=bookRect(state), x=target.rect.x+target.rect.width/2+book.x-base.x, y=target.rect.y+target.rect.height/2+book.y-base.y;
      line(ctx, [[x,y-9],[x,y+6],[x-4,y+2],[x,y+6],[x+4,y+2]], '#9c9e7a', 1.3);
    } else if(target.id==='wind') {
      // Tiny cut-paper airflow mark, with the accessible action in the native strip.
      line(ctx, [[304,86],[320,86],[324,82],[321,79]], '#648b85', 1.5);
      line(ctx, [[308,92],[325,92]], '#648b85', 1.3);
    } else if(target.id==='grandma' && !state.holding) {
      // An invitation tab remains within the shared grandma target, above the table.
      poly(ctx, [[158,111],[197,111],[200,125],[156,125]], '#f4e9cc');
      line(ctx, [[160,126],[196,126]], '#b8b999', .8);
      text(ctx,'来看',178,122,large?12:11);
    }
  }
}
