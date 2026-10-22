import { roadAt, roadPad, ROAD_PADS, type RoadState, type Road, type Direction, type Pad, type Owner } from '../../../../../packages/family/road-delivery.ts';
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
function ownerPoint(owner: Owner, car: { x: number; y: number; angle: number }): Point {
  return owner === 'car' ? { x: car.x - Math.cos(car.angle) * 9, y: car.y - Math.sin(car.angle) * 9 }
    : owner === 'rabbit' ? { x: 165, y: 130 } : { x: 335, y: 130 };
}
export type RoadPresentation = { suppressGapMarker?: boolean; previous?: RoadState | null; progress?: number; selected?: Pad | null;
  ghost?: { road: Road; x: number; y: number } | null; large?: boolean; width?: number };
function paper(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number) {
  ctx.beginPath(); ctx.moveTo(x + radius, y); ctx.lineTo(x + w - radius, y); ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius); ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius); ctx.quadraticCurveTo(x, y, x + radius, y); ctx.closePath();
}
export function drawRoad(ctx: CanvasRenderingContext2D, s: RoadState, presentation: RoadPresentation = {}) {
  const previous = presentation.previous || null, p = presentation.progress ?? 1;
  const transfer = previous && previous.owner !== s.owner;
  const car = vehicle(s, previous, transfer ? clamp(p / .65) : p);
  ctx.clearRect(0, 0, 500, 400); ctx.fillStyle = '#e7dcc1'; ctx.fillRect(0, 0, 500, 400);
  paper(ctx, 3, 3, 494, 394, 11); ctx.fillStyle = '#eee5cf'; ctx.fill(); ctx.strokeStyle = '#d3c4a3'; ctx.lineWidth = 2; ctx.stroke();
  // Sparse, stable fibres; the board has no decorative square grid.
  ctx.strokeStyle = '#e5dcc6'; ctx.lineWidth = 1;
  for (let y = 18; y < 390; y += 58) { ctx.beginPath(); ctx.moveTo(12, y); ctx.lineTo(488, y + 3); ctx.stroke(); }
  function tile(x: number, y: number, road: Road, editable: boolean) {
    const entry = road[0] as Direction, exit = [...road].find(d => d !== entry) as Direction;
    ctx.save(); ctx.translate(x * 100, y * 100);
    const a = ports[entry], b = ports[exit];
    function path() { ctx.beginPath(); ctx.moveTo(a.x, a.y); if (road === 'NS' || road === 'EW') ctx.lineTo(b.x, b.y); else ctx.quadraticCurveTo(50, 50, b.x, b.y); }
    ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    path(); ctx.strokeStyle = editable ? '#fffdf2' : '#d8ddc7'; ctx.lineWidth = editable ? 37 : 34; ctx.stroke();
    path(); ctx.strokeStyle = editable ? '#5d7d70' : '#98aa97'; ctx.lineWidth = 26; ctx.stroke();
    path(); ctx.strokeStyle = editable ? '#e9efda' : '#dbe4cf'; ctx.lineWidth = 2; ctx.setLineDash([7, 7]); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }
  function piece(x: number, y: number, road: Road | null, selected: boolean) {
    const ox = x * 100, oy = y * 100;
    if (road) {
      paper(ctx, ox + 4, oy + (selected ? 10 : 8), 92, 89, 7); ctx.fillStyle = selected ? '#b89a71' : '#c8b898'; ctx.fill();
      paper(ctx, ox + 4, oy + 3, 92, 90, 7); ctx.fillStyle = '#fff9e9'; ctx.fill(); ctx.strokeStyle = selected ? '#9d5b27' : '#c4b394'; ctx.lineWidth = selected ? 3 : 1.5; ctx.stroke();
      if (selected) { paper(ctx, ox + 9, oy + 8, 82, 80, 4); ctx.strokeStyle = '#c68b45'; ctx.lineWidth = 1.5; ctx.stroke(); }
      ctx.strokeStyle = selected ? '#9d5b27' : '#b6a17f'; ctx.lineWidth = 1.5;
      for (let n = 0; n < 3; n++) { ctx.beginPath(); ctx.moveTo(ox + 77 + n * 5, oy + 12); ctx.lineTo(ox + 73 + n * 5, oy + 18); ctx.stroke(); }
      tile(x, y, road, true);
    } else {
      paper(ctx, ox + 5, oy + 5, 90, 89, 6); ctx.fillStyle = '#d9ceb3'; ctx.fill();
      paper(ctx, ox + 7, oy + 8, 86, 83, 5); ctx.fillStyle = '#e7ddc4'; ctx.fill();
      ctx.strokeStyle = selected ? '#9d5b27' : '#b8a483'; ctx.lineWidth = selected ? 3 : 2;
      for (const [dx, dy, sx, sy] of [[12,13,1,1],[88,13,-1,1],[12,86,1,-1],[88,86,-1,-1]]) {
        ctx.beginPath(); ctx.moveTo(ox + dx + sx * 12, oy + dy); ctx.lineTo(ox + dx, oy + dy); ctx.lineTo(ox + dx, oy + dy + sy * 12); ctx.stroke();
      }
    }
  }
  for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) {
    const pad = roadPad(x, y), road = roadAt(s, x, y);
    if (pad) piece(x, y, road, presentation.selected === pad.id);
    else if (road) tile(x, y, road, false);
    else if (y !== 1) {
      ctx.fillStyle = '#c0cca7'; ctx.beginPath(); ctx.ellipse(x * 100 + 45, y * 100 + 47, 10, 6, -.5, 0, Math.PI * 2); ctx.ellipse(x * 100 + 55, y * 100 + 43, 10, 5, -.8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#9eaf87'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x * 100 + 48, y * 100 + 51); ctx.lineTo(x * 100 + 54, y * 100 + 36); ctx.stroke();
    }
  }
  function courtyard(x: number, rabbit: boolean) {
    const hand = rabbit ? 1 : -1;
    // Foot stones are separate dots, never a vehicle-sized road or a new port.
    ctx.fillStyle = '#d3c5a8'; for (const dx of [48,65]) { ctx.beginPath(); ctx.ellipse(x - hand * dx, 151, 4, 2.5, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#bca17b'; paper(ctx, x - hand * 71 - 3, 130, 6, 29, 2); ctx.fill();
    paper(ctx, x - 39, 105, 78, 56, 5); ctx.fillStyle = '#d3bea0'; ctx.fill();
    paper(ctx, x - 37, 101, 74, 56, 4); ctx.fillStyle = rabbit ? '#ead4ae' : '#d1d9c7'; ctx.fill();
    ctx.fillStyle = rabbit ? '#b9805b' : '#78958b'; ctx.beginPath(); ctx.moveTo(x - 44, 105); ctx.lineTo(x - 3, 79); ctx.lineTo(x + 42, 105); ctx.lineTo(x + 40, 112); ctx.lineTo(x - 42, 112); ctx.closePath(); ctx.fill();
    paper(ctx, x - 22, 116, 44, 42, 14); ctx.fillStyle = rabbit ? '#c3a583' : '#aabbab'; ctx.fill();
    ctx.save(); ctx.translate(x, 124); ctx.scale(1.2, 1.2);
    ctx.fillStyle = '#baa98c'; ctx.beginPath(); ctx.ellipse(0, 29, 21, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = rabbit ? '#b67c59' : '#858fa9'; ctx.beginPath(); ctx.moveTo(-15, 27); ctx.lineTo(-10, 3); ctx.quadraticCurveTo(0, -2, 10, 3); ctx.lineTo(15, 27); ctx.closePath(); ctx.fill();
    if (!rabbit) { ctx.fillStyle = '#f0ead6'; ctx.beginPath(); ctx.moveTo(-7, 8); ctx.lineTo(7, 8); ctx.lineTo(10, 25); ctx.lineTo(-10, 25); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = rabbit ? '#b67c59' : '#858fa9'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(hand * 9, 7); ctx.lineTo(hand * 17, 5); ctx.stroke();
    ctx.fillStyle = rabbit ? '#fff9e8' : '#f3d0ab';
    if (rabbit) for (const side of [-1,1]) { ctx.beginPath(); ctx.ellipse(side * 6, -24, 4.5, 13, side * .12, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.fillStyle = '#d3d1c8'; ctx.beginPath(); ctx.arc(0, -9, 16, 0, Math.PI * 2); ctx.arc(8, -21, 6, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#f3d0ab'; }
    ctx.beginPath(); ctx.ellipse(0, -7, 12, 13, 0, 0, Math.PI * 2); ctx.fill();
    if (rabbit) { ctx.fillStyle = '#e9bea3'; for (const side of [-1,1]) { ctx.beginPath(); ctx.ellipse(side * 6, -24, 1.8, 8, side * .12, 0, Math.PI * 2); ctx.fill(); } }
    const gaze = Math.max(-1, Math.min(1, (car.x - x) / 120)); ctx.fillStyle = '#344b42';
    for (const eye of [-4.5,4.5]) { ctx.beginPath(); ctx.arc(eye + gaze, -8, 1.7, 0, Math.PI * 2); ctx.fill(); }
    if (!rabbit) { ctx.strokeStyle = '#777568'; ctx.lineWidth = 1.3; for (const eye of [-5,5]) { ctx.beginPath(); ctx.arc(eye, -8, 4, 0, Math.PI * 2); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(-1,-8); ctx.lineTo(1,-8); ctx.stroke(); }
    ctx.fillStyle = '#dcab8d'; for (const side of [-1,1]) { ctx.beginPath(); ctx.ellipse(side * 8,-3,2.5,1.5,0,0,Math.PI*2); ctx.fill(); }
    ctx.strokeStyle = '#8b6756'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -3, 4, .2, 2.9); ctx.stroke();
    ctx.restore();
  }
  courtyard(145, true); courtyard(355, false);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const font = (presentation.large ? 22 : 18) * 500 / (presentation.width || 240);
  ctx.font = `${font}px sans-serif`; ctx.fillStyle = '#3d594a'; ctx.fillText('小兔',145,185); ctx.fillText('奶奶',355,185);
  paper(ctx, 289, 329, 112, 44, 4); ctx.fillStyle = '#c8aa7c'; ctx.fill(); paper(ctx, 286, 325, 112, 44, 4); ctx.fillStyle = '#ebd7ae'; ctx.fill(); ctx.strokeStyle = '#bc9b6d'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#4f6753'; ctx.fillText('车站',342,347); ctx.strokeStyle = '#af946b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(286,347); ctx.lineTo(272,347); ctx.stroke();
  ctx.save(); ctx.translate(car.x,car.y); ctx.rotate(car.angle);
  ctx.fillStyle = '#3b4b45'; for (const x of [-14,12]) { paper(ctx,x,-16,8,7,2); ctx.fill(); paper(ctx,x,9,8,7,2); ctx.fill(); }
  paper(ctx,-23,-12,48,24,4); ctx.fillStyle = '#37758a'; ctx.fill(); ctx.strokeStyle = '#245368'; ctx.lineWidth = 1.5; ctx.stroke();
  paper(ctx,7,-10,15,20,3); ctx.fillStyle = '#5e9bad'; ctx.fill(); ctx.fillStyle = '#d6e7dd'; ctx.fillRect(11,-7,7,14);
  ctx.fillStyle = '#e9d9ba'; ctx.fillRect(-19,-8,22,16); ctx.strokeStyle = '#fff5da'; ctx.lineWidth = 2; ctx.strokeRect(-19,-8,22,16); ctx.fillStyle = '#fff3bf'; ctx.fillRect(23,-8,2,4); ctx.fillRect(23,4,2,4); ctx.restore();
  const finalUmbrella = ownerPoint(s.owner,car), umbrella = transfer ? mix(ownerPoint(previous.owner,car),finalUmbrella,clamp((p-.65)/.35)) : finalUmbrella;
  const open = s.status === 'complete' && s.mission === 1 && (!transfer || p>.9), canopy = open ? -20 : 0;
  ctx.save(); ctx.translate(umbrella.x,umbrella.y); ctx.strokeStyle = '#79533c'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(canopy,-17);
  if (open) { ctx.lineTo(10,8.5); ctx.quadraticCurveTo(17,14,20,6); }
  else { ctx.lineTo(0,15); ctx.quadraticCurveTo(0,22,7,17); } ctx.stroke();
  ctx.fillStyle = '#cf7441'; ctx.strokeStyle = '#975932'; ctx.lineWidth = 1.5;
  ctx.beginPath(); if(open){ctx.moveTo(canopy-27,0);ctx.quadraticCurveTo(canopy-21,-33,canopy,-33);ctx.quadraticCurveTo(canopy+21,-33,canopy+27,0);ctx.quadraticCurveTo(canopy+13,-7,canopy,0);ctx.quadraticCurveTo(canopy-13,-7,canopy-27,0);}else{ctx.moveTo(0,-24);ctx.lineTo(9,7);ctx.lineTo(-7,7);ctx.closePath();}ctx.fill();ctx.stroke();ctx.restore();
  if(s.car.edge && s.status==='gap' && !presentation.suppressGapMarker) { const port=ports[s.car.edge],x=s.car.x*100+port.x,y=s.car.y*100+port.y;ctx.strokeStyle='#ac6637';ctx.lineWidth=4;ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.stroke(); }
  if(presentation.ghost){const g=presentation.ghost;ctx.save();ctx.globalAlpha=.7;ctx.translate(g.x-50,g.y-50);piece(0,0,g.road,false);ctx.restore();}
}
