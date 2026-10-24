import { hasPortrait, toyPortrait, type RoadArt } from './art.ts';
import { roadSurfaceLayers, roadSurfaceGrain } from './surface.ts';
import { roadAt, roadPad, roadLevel, type RoadState, type Road, type Direction, type Pad, type Owner } from '../../../../../packages/family/road-delivery.ts';
type Point = { x: number; y: number };
const ports: Record<Direction, Point> = { N: { x: 50, y: 0 }, E: { x: 100, y: 50 }, S: { x: 50, y: 100 }, W: { x: 0, y: 50 } };
const mix = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const clamp = (n: number) => Math.max(0, Math.min(1, n));
function track(road: Road, entry: Direction, t: number): Point {
  const a = ports[entry], b = ports[[...road].find(d => d !== entry) as Direction];
  if (road === 'NS' || road === 'EW') return mix(a, b, t);
  return { x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * 50 + t * t * b.x,
    y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * 50 + t * t * b.y };
}
function onRoad(s: RoadState, t: number): Point {
  const local = track(roadAt(s, s.car.x, s.car.y) || 'NS', s.car.entry, t);
  return { x: s.car.x * 100 + local.x, y: s.car.y * 100 + local.y };
}
// At a gap, the front bumper reaches the real exit while the body stays on paper.
const carStop = (s: RoadState) => s.car.edge ? .65 : .5;
export function roadCarPoint(s: RoadState): Point { return onRoad(s, carStop(s)); }
function vehicle(s: RoadState, previous: RoadState | null, p: number) {
  let roadState = s, t = carStop(s);
  if (previous && p < 1 && (previous.car.x !== s.car.x || previous.car.y !== s.car.y)) {
    const start = carStop(previous), remaining = 1 - start, distance = (remaining + .5) * p;
    if (distance < remaining) { roadState = previous; t = start + distance; }
    else t = distance - remaining;
  } else if (previous && p < 1) t = carStop(previous) + (carStop(s) - carStop(previous)) * p;
  const point = onRoad(roadState, t), a = onRoad(roadState, Math.max(0, t - .01)), b = onRoad(roadState, Math.min(1, t + .01));
  return { ...point, angle: Math.atan2(b.y - a.y, b.x - a.x) };
}
// All portrait art and its umbrella stay inside the non-road portrait cell.
function houseAnchor(s: RoadState, owner: 'rabbit' | 'grandma', spriteScale: number) {
  const level = roadLevel(s), [x, y] = level.portraits[owner], [doorX, doorY] = level[owner];
  const dx = Math.sign(doorX - x), dy = Math.sign(doorY - y);
  // A lower doorway puts the name above the portrait so its stepping stones
  // cannot read as punctuation attached to the name, including at 48px cells.
  const growth = clamp((spriteScale - .5) / .24);
  const portraitY = dy > 0 ? 75 - 10.5 * growth : dy < 0 && owner === 'grandma' ? 32 + 3.32 * growth : 31 + 4.32 * growth;
  return { x: x * 100 + 50, y: y * 100 + portraitY, labelY: y * 100 + (dy > 0 ? 24 - 10 * growth : 76), dx, dy };
}
// Vertical doorways change the gaze, not the safe side on which a hand can
// hold the complete folded umbrella clear of the face and rabbit ears.
function portraitGrip(anchor: { dx: number; dy: number }): Point {
  return { x: anchor.dx ? anchor.dx * 17 : 27, y: 5 + anchor.dy * 11 };
}
function ownerPoint(s: RoadState, owner: Owner, car: { x: number; y: number; angle: number }, spriteScale: number, art?: RoadArt | null, font = 0, cell = 0): Point {
  if (owner === 'car') { const grip = art?.car ? 11.25 : 9; return { x: car.x - Math.cos(car.angle) * grip, y: car.y - Math.sin(car.angle) * grip }; }
  if (hasPortrait(art, owner)) return toyPortrait(s, owner, font, cell).grip;
  const anchor = houseAnchor(s, owner, spriteScale), grip = portraitGrip(anchor);
  // The arm is painted inside courtyard's spriteScale × 1.2 transform.
  // Both folded and open umbrella shafts pass through their local origin.
  return { x: anchor.x + spriteScale * 1.2 * grip.x, y: anchor.y + spriteScale * 1.2 * grip.y };
}
export type RoadPresentation = { art?: RoadArt | null; suppressGapMarker?: boolean; previous?: RoadState | null; progress?: number; selected?: Pad | null;
  ghost?: { road: Road; x: number; y: number } | null; large?: boolean; width?: number };
function paper(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number) {
  ctx.beginPath(); ctx.moveTo(x + radius, y); ctx.lineTo(x + w - radius, y); ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius); ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius); ctx.quadraticCurveTo(x, y, x + radius, y); ctx.closePath();
}
export function drawRoad(ctx: CanvasRenderingContext2D, s: RoadState, presentation: RoadPresentation = {}) {
  const art = presentation.art;
  const level = roadLevel(s), height = level.height * 100;
  const font = (presentation.large ? 22 : 18) * 500 / (presentation.width || 240);
  const cell = (presentation.width || 240) / 5;
  // More space between the fixed-size Chinese labels and road edges on wide
  // boards lets the paper characters retain their face and clothing details.
  const desiredScale = .5 + .24 * clamp(((presentation.width || 240) - 240) / 160);
  // The house/portrait occupies 45 units above and 37 below its anchor.
  const spriteScale = Math.min(desiredScale, (76 - font / 2 - 4) / (45 + 37));
  const previous = presentation.previous && roadLevel(presentation.previous).id === level.id ? presentation.previous : null, p = clamp(presentation.progress ?? 1);
  const transfer = previous && previous.owner !== s.owner;
  const car = vehicle(s, previous, transfer ? clamp(p / .65) : p);
  ctx.clearRect(0, 0, 500, height); ctx.fillStyle = '#749a59'; ctx.fillRect(0, 0, 500, height);
  paper(ctx, 3, 3, 494, height - 6, 11); ctx.fillStyle = '#9cbb71'; ctx.fill(); ctx.strokeStyle = '#bed2b0'; ctx.lineWidth = 2; ctx.stroke();
  function tile(x: number, y: number, road: Road, editable: boolean) {
    const entry = road[0] as Direction, exit = [...road].find(d => d !== entry) as Direction;
    ctx.save(); ctx.translate(x * 100, y * 100);
    const a = ports[entry], b = ports[exit];
    function path() { ctx.beginPath(); ctx.moveTo(a.x, a.y); if (road === 'NS' || road === 'EW') ctx.lineTo(b.x, b.y); else ctx.quadraticCurveTo(50, 50, b.x, b.y); }
    ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    // Fixed and movable roads share one material; their bases express ownership.
    // Concentric strokes retain the same ports at each tile edge.
    for (const [width, color] of roadSurfaceLayers) { path(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); }
    for (const dot of roadSurfaceGrain[road]) {
      ctx.beginPath(); ctx.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2); ctx.fillStyle = dot.color; ctx.fill();
    }
    path(); ctx.strokeStyle = '#f7f4e9'; ctx.lineWidth = 2.5; ctx.setLineDash([9, 9]); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }
  function piece(x: number, y: number, road: Road | null, selected: boolean) {
    const ox = x * 100, oy = y * 100;
    if (road) {
      paper(ctx, ox + 4, oy + (selected ? 10 : 8), 92, 89, 7); ctx.fillStyle = selected ? '#91b8c9' : '#b7ccbd'; ctx.fill();
      paper(ctx, ox + 4, oy + 3, 92, 90, 7); ctx.fillStyle = '#fff3d8'; ctx.fill(); ctx.strokeStyle = selected ? '#d79f25' : '#d2c29b'; ctx.lineWidth = selected ? 3 : 1.5; ctx.stroke();
      if (selected) { paper(ctx, ox + 9, oy + 8, 82, 80, 4); ctx.strokeStyle = '#63a7c3'; ctx.lineWidth = 1.5; ctx.stroke(); }
      ctx.strokeStyle = selected ? '#26789b' : '#a0b7bf'; ctx.lineWidth = 1.5;
      for (let n = 0; n < 3; n++) { ctx.beginPath(); ctx.moveTo(ox + 77 + n * 5, oy + 12); ctx.lineTo(ox + 73 + n * 5, oy + 18); ctx.stroke(); }
      if (art?.piece) { ctx.drawImage(art.piece,ox+3,oy+1,94,96); if(selected){paper(ctx,ox+4,oy+3,92,91,7);ctx.strokeStyle='#e0aa28';ctx.lineWidth=3;ctx.stroke();} }
      tile(x, y, road, true);
    } else {
      paper(ctx, ox + 5, oy + 5, 90, 89, 6); ctx.fillStyle = '#cadccb'; ctx.fill();
      paper(ctx, ox + 7, oy + 8, 86, 83, 5); ctx.fillStyle = '#98b96b'; ctx.fill();
      if(art?.grass)ctx.drawImage(art.grass,ox+3,oy+1,94,96);
      ctx.strokeStyle = selected ? '#ffd555' : '#f1f6d2'; ctx.lineWidth = selected ? 3 : 2;
      ctx.setLineDash([6, 5]); paper(ctx, ox + 9, oy + 10, 82, 79, 5); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  for (let y = 0; y < level.height; y++) for (let x = 0; x < 5; x++) {
    const ox=x*100, oy=y*100;
    if (art?.grass) { ctx.save();ctx.globalAlpha=.88;ctx.drawImage(art.grass,ox,oy,100,100);ctx.restore(); }
    else { paper(ctx,ox+2,oy+7,96,92,12); ctx.fillStyle='#627e47'; ctx.fill();
      paper(ctx,ox+2,oy+1,96,93,12); ctx.fillStyle='#a9c87d'; ctx.fill();ctx.strokeStyle='#d9e5ad'; ctx.lineWidth=2; ctx.stroke(); }
    const pad = roadPad(x, y, s), road = roadAt(s, x, y);
    if (pad) piece(x, y, road, presentation.selected === pad.id);
    else if (road) tile(x, y, road, false);
    else if (!Object.values(level.portraits).some(([px, py]) => px === x && py === y) && !(level.stationSign[0] === x && level.stationSign[1] === y)) {
      if(art?.garden){ctx.drawImage(art.garden,ox+10,oy+27,80,54);continue;}
      ctx.fillStyle = '#c0cca7'; ctx.beginPath(); ctx.ellipse(x * 100 + 45, y * 100 + 47, 10, 6, -.5, 0, Math.PI * 2); ctx.ellipse(x * 100 + 55, y * 100 + 43, 10, 5, -.8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#9eaf87'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x * 100 + 48, y * 100 + 51); ctx.lineTo(x * 100 + 54, y * 100 + 36); ctx.stroke();
    }
  }
  function courtyard(owner: 'rabbit' | 'grandma') {
    const rabbit = owner === 'rabbit', anchor = houseAnchor(s, owner, spriteScale), [px, py] = level.portraits[owner];
    const x = 0, grip = portraitGrip(anchor);
    // Two tiny stepping stones point at the real doorway without adding a road port.
    ctx.fillStyle = '#ab9572';
    const doorwayAngle = Math.atan2(anchor.dy,anchor.dx);
    for (const distance of anchor.dy > 0 ? [30, 40] : [32, 42]) {
      ctx.beginPath(); ctx.ellipse(px * 100 + 50 + anchor.dx * distance + (anchor.dy > 0 ? 34 : anchor.dy < 0 ? distance === 32 ? 32 : 24 : 0), py * 100 + 50 + anchor.dy * distance, 4.2, 2.8, doorwayAngle, 0, Math.PI * 2); ctx.fill();
    }
    // Vertical doorways leave the roof/ears and name clear via a side path.
    // A short perpendicular doorstep, well below the 26-unit vehicle lane.
    ctx.save(); ctx.translate(px*100+50+anchor.dx*47+(anchor.dy > 0 ? 34 : anchor.dy < 0 ? 12 : 0),py*100+50+anchor.dy*47); ctx.rotate(doorwayAngle);
    ctx.fillStyle = '#967b57'; ctx.fillRect(-1.5,-7,3,14); ctx.restore();
    if (hasPortrait(art, owner)) {
      const a = toyPortrait(s,owner,font,cell), h=a.house, b=a.body;
      ctx.drawImage(art![rabbit?'rabbitHouse':'grandmaHouse']!,a.x+h.x,a.y+h.y,h.width,h.height);
      ctx.save(); ctx.translate(a.x+50,a.y+b.y); ctx.scale(a.side,1);
      ctx.drawImage(art![owner]!, -b.width/2,0,b.width,b.height); ctx.restore();
      return;
    }
    ctx.save(); ctx.translate(anchor.x, anchor.y); ctx.scale(spriteScale, spriteScale); ctx.translate(0, -124);
    paper(ctx, x - 39, 105, 78, 56, 5); ctx.fillStyle = '#d3bea0'; ctx.fill();
    paper(ctx, x - 37, 101, 74, 56, 4); ctx.fillStyle = rabbit ? '#ead4ae' : '#d1d9c7'; ctx.fill();
    ctx.fillStyle = rabbit ? '#b9805b' : '#78958b'; ctx.beginPath(); ctx.moveTo(x - 44, 105); ctx.lineTo(x - 3, 79); ctx.lineTo(x + 42, 105); ctx.lineTo(x + 40, 112); ctx.lineTo(x - 42, 112); ctx.closePath(); ctx.fill();
    paper(ctx, x - 22, 116, 44, 42, 14); ctx.fillStyle = rabbit ? '#c3a583' : '#aabbab'; ctx.fill();
    ctx.save(); ctx.translate(x, 124); ctx.scale(1.2, 1.2);
    ctx.fillStyle = '#baa98c'; ctx.beginPath(); ctx.ellipse(0, 28, 21, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = rabbit ? '#b67c59' : '#858fa9'; ctx.beginPath(); ctx.moveTo(-15, 27); ctx.lineTo(-10, 3); ctx.quadraticCurveTo(0, -2, 10, 3); ctx.lineTo(15, 27); ctx.closePath(); ctx.fill();
    if (!rabbit) { ctx.fillStyle = '#f0ead6'; ctx.beginPath(); ctx.moveTo(-7, 8); ctx.lineTo(7, 8); ctx.lineTo(10, 25); ctx.lineTo(-10, 25); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = rabbit ? '#b67c59' : '#858fa9'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo((anchor.dx || 1) * 9, 7 + anchor.dy * 3); ctx.lineTo(grip.x, grip.y); ctx.stroke();
    ctx.fillStyle = rabbit ? '#fff9e8' : '#f3d0ab';
    if (rabbit) for (const side of [-1,1]) { ctx.beginPath(); ctx.ellipse(side * 6, -24, 4.5, 13, side * .12, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.fillStyle = '#d3d1c8'; ctx.beginPath(); ctx.arc(0, -9, 16, 0, Math.PI * 2); ctx.arc(8, -21, 6, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#f3d0ab'; }
    ctx.beginPath(); ctx.ellipse(0, -7, 12, 13, 0, 0, Math.PI * 2); ctx.fill();
    if (rabbit) { ctx.fillStyle = '#e9bea3'; for (const side of [-1,1]) { ctx.beginPath(); ctx.ellipse(side * 6, -24, 1.8, 8, side * .12, 0, Math.PI * 2); ctx.fill(); } }
    const gaze = anchor.dx; ctx.fillStyle = '#344b42';
    for (const eye of [-4.5,4.5]) { ctx.beginPath(); ctx.arc(eye + gaze, -8 + anchor.dy, 1.7, 0, Math.PI * 2); ctx.fill(); }
    if (!rabbit) { ctx.strokeStyle = '#777568'; ctx.lineWidth = 1.3; for (const eye of [-5,5]) { ctx.beginPath(); ctx.arc(eye, -8, 4, 0, Math.PI * 2); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(-1,-8); ctx.lineTo(1,-8); ctx.stroke(); }
    ctx.fillStyle = '#dcab8d'; for (const side of [-1,1]) { ctx.beginPath(); ctx.ellipse(side * 8,-3,2.5,1.5,0,0,Math.PI*2); ctx.fill(); }
    ctx.strokeStyle = '#8b6756'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -3, 4, .2, 2.9); ctx.stroke();
    ctx.restore(); ctx.restore();
  }
  courtyard('rabbit'); courtyard('grandma');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `${font}px sans-serif`; ctx.fillStyle = '#3d594a';
  for (const owner of ['rabbit', 'grandma'] as const) {
    const portrait = hasPortrait(art,owner) ? toyPortrait(s,owner,font,cell) : null;
    const anchor = portrait ? {x:portrait.x+50,labelY:portrait.labelY} : houseAnchor(s,owner,spriteScale);
    if(portrait){paper(ctx,anchor.x-portrait.labelWidth/2,anchor.labelY-portrait.labelHeight/2,portrait.labelWidth,portrait.labelHeight,portrait.labelRadius);ctx.fillStyle='#fff3d8';ctx.fill();ctx.fillStyle='#294b43';}
    ctx.fillText(owner === 'rabbit' ? '小兔' : '奶奶', anchor.x, anchor.labelY);
  }
  const [sx, sy] = level.stationSign, [stationX, stationY] = level.station.position;
  const signWidth = Math.min(94,Math.max(56,font*2+8)), signHeight = Math.min(54,Math.max(35,font+10));
  paper(ctx, sx*100+50-signWidth/2+1, sy*100+47-signHeight/2+3, signWidth, signHeight, 4); ctx.fillStyle = '#cfc3a8'; ctx.fill();
  paper(ctx, sx*100+50-signWidth/2, sy*100+47-signHeight/2, signWidth, signHeight, 4); ctx.fillStyle = '#e5dcc4'; ctx.fill(); ctx.strokeStyle = '#bfb092'; ctx.lineWidth = 1.5; ctx.stroke();
  if(art?.sign && font<28){const w=(font*2+8)/.72,h=w*196/180;ctx.drawImage(art.sign,sx*100+50-w/2,sy*100+47-h*.51,w,h);}
  ctx.fillStyle = '#4f6753'; ctx.fillText('车站', sx * 100 + 50, sy * 100 + 47);
  ctx.strokeStyle = '#af946b'; ctx.lineWidth = 2; ctx.beginPath();
  const signDx = Math.sign(stationX - sx), signDy = Math.sign(stationY - sy);
  ctx.moveTo(sx * 100 + 50 + signDx * signWidth/2, sy * 100 + 47 + signDy * signHeight/2);
  ctx.lineTo(sx * 100 + 50 + signDx * 49, sy * 100 + 47 + signDy * 28); ctx.stroke();
  ctx.save(); ctx.translate(car.x,car.y); ctx.rotate(car.angle);
  if(art?.car) ctx.drawImage(art.car,-28.75,-15.3125,60,30.625);
  else {
  ctx.fillStyle = '#3b4b45'; for (const x of [-14,12]) { paper(ctx,x,-16,8,7,2); ctx.fill(); paper(ctx,x,9,8,7,2); ctx.fill(); }
  paper(ctx,-23,-12,48,24,4); ctx.fillStyle = '#d95d46'; ctx.fill(); ctx.strokeStyle = '#245368'; ctx.lineWidth = 1.5; ctx.stroke();
  paper(ctx,7,-10,15,20,3); ctx.fillStyle = '#ed8a6c'; ctx.fill(); ctx.fillStyle = '#d6e7dd'; ctx.fillRect(11,-7,7,14);
  ctx.fillStyle = '#e9d9ba'; ctx.fillRect(-19,-8,22,16); ctx.strokeStyle = '#fff5da'; ctx.lineWidth = 2; ctx.strokeRect(-19,-8,22,16); ctx.fillStyle = '#fff3bf'; ctx.fillRect(23,-8,2,4); ctx.fillRect(23,4,2,4);
  }
  ctx.restore();
  const finalUmbrella = ownerPoint(s,s.owner,car,spriteScale,art,font,cell), umbrella = transfer ? mix(ownerPoint(s,previous.owner,car,spriteScale,art,font,cell),finalUmbrella,clamp((p-.65)/.35)) : finalUmbrella;
  const open = s.status === 'complete' && s.mission === 1 && (!transfer || p>.9);
  // Open outwards from the holding hand, leaving the face visible. Vertical
  // doorways need more lateral clearance than a hand already beside the face.
  const holder = s.owner === 'car' ? null : houseAnchor(s,s.owner,spriteScale);
  const side = holder && holder.dx < 0 ? -1 : 1;
  const toyOwner = s.owner !== 'car' && hasPortrait(art,s.owner);
  const canopy = toyOwner ? 16 : holder?.dx ? 20 : 16, radius = toyOwner ? 14 : holder?.dx ? 20 : 14;
  ctx.save(); ctx.translate(umbrella.x,umbrella.y); ctx.scale(toyOwner ? .6 : .8,toyOwner ? .6 : .8);
  ctx.strokeStyle = '#79533c'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath();
  if (open) {
    // This complete slanted shaft passes through the hand at local (0,0).
    const hookY = 22 * 6 / canopy;
    ctx.moveTo(side * canopy,-22); ctx.lineTo(-side * 6,hookY);
    if (holder?.dx) ctx.quadraticCurveTo(-side * 12,hookY+5,-side * 14,hookY-1);
    else ctx.quadraticCurveTo(0,hookY+5,4,hookY-1);
  } else { ctx.moveTo(0,-17); ctx.lineTo(0,10); ctx.quadraticCurveTo(0,16,7,12); }
  ctx.stroke(); ctx.fillStyle = toyOwner ? '#e45543' : '#cf7441'; ctx.strokeStyle = '#975932'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  if(open){
    const cx = side * canopy;
    ctx.moveTo(cx-radius,-7); ctx.quadraticCurveTo(cx-radius*.78,-33,cx,-33);
    ctx.quadraticCurveTo(cx+radius*.78,-33,cx+radius,-7);
    ctx.quadraticCurveTo(cx+radius*.5,-13,cx,-7); ctx.quadraticCurveTo(cx-radius*.5,-13,cx-radius,-7);
  }else{ctx.moveTo(0,-24);ctx.lineTo(9,7);ctx.lineTo(-7,7);ctx.closePath();}
  ctx.fill();ctx.stroke();ctx.restore();
  if(s.car.edge && s.status==='gap' && !presentation.suppressGapMarker) { const port=ports[s.car.edge],x=s.car.x*100+port.x,y=s.car.y*100+port.y;ctx.strokeStyle='#ac6637';ctx.lineWidth=4;ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.stroke(); }
  if(presentation.ghost){const g=presentation.ghost;ctx.save();ctx.globalAlpha=.7;ctx.translate(g.x-50,g.y-50);piece(0,0,g.road,false);ctx.restore();}
}
