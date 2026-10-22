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
export function roadCarPoint(s: RoadState): Point { return onRoad(s, s.car.edge ? 1 : .5); }
function vehicle(s: RoadState, previous: RoadState | null, p: number) {
  const changed = previous && (previous.car.x !== s.car.x || previous.car.y !== s.car.y);
  let point = roadCarPoint(s), tangent = { x: 1, y: 0 };
  if (previous && changed && p < 1) {
    if (p < .5 && !previous.car.edge) point = onRoad(previous, .5 + p);
    else point = onRoad(s, previous.car.edge ? p * .5 : (p - .5));
    const after = previous.car.edge ? onRoad(s, Math.min(.5, p * .5 + .01)) : p < .49 ? onRoad(previous, .51 + p) : onRoad(s, Math.min(.5, Math.max(0, p - .49)));
    tangent = { x: after.x - point.x, y: after.y - point.y };
  } else {
    if (previous && !changed && s.car.edge && p < 1) point = onRoad(s, .5 + .5 * p);
    const a = onRoad(s, s.car.edge ? .98 : .49), b = onRoad(s, s.car.edge ? 1 : .51);
    tangent = { x: b.x - a.x, y: b.y - a.y };
  }
  return { ...point, angle: Math.atan2(tangent.y, tangent.x) };
}
function ownerPoint(owner: Owner, car: { x: number; y: number; angle: number }): Point {
  return owner === 'car' ? { x: car.x - Math.cos(car.angle) * 9, y: car.y - Math.sin(car.angle) * 9 }
    : owner === 'rabbit' ? { x: 27, y: 143 } : { x: 473, y: 143 };
}
export type RoadPresentation = { previous?: RoadState | null; progress?: number; selected?: Pad | null;
  ghost?: { road: Road; x: number; y: number } | null; large?: boolean; width?: number };
export function drawRoad(ctx: CanvasRenderingContext2D, s: RoadState, presentation: RoadPresentation = {}) {
  const previous = presentation.previous || null, p = presentation.progress ?? 1;
  const transfer = previous && previous.owner !== s.owner;
  const car = vehicle(s, previous, transfer ? clamp(p / .65) : p);
  ctx.clearRect(0, 0, 500, 400); ctx.fillStyle = '#eee5cd'; ctx.fillRect(0, 0, 500, 400);
  // Stable paper grain; no random per-frame texture or unlicensed assets.
  ctx.strokeStyle = '#e2d9bd'; ctx.lineWidth = 1;
  for (let y = 12; y < 400; y += 28) { ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(492, y + 4); ctx.stroke(); }
  function tile(x: number, y: number, road: Road, editable: boolean) {
    const entry = road[0] as Direction, exit = [...road].find(d => d !== entry) as Direction;
    ctx.save(); ctx.translate(x * 100, y * 100);
    const a = ports[entry], b = ports[exit];
    function path() { ctx.beginPath(); ctx.moveTo(a.x, a.y); if (road === 'NS' || road === 'EW') ctx.lineTo(b.x, b.y); else ctx.quadraticCurveTo(50, 50, b.x, b.y); }
    ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    ctx.save(); ctx.translate(0, 4); path(); ctx.strokeStyle = editable ? '#b8a88b' : '#d1c6aa'; ctx.lineWidth = 36; ctx.stroke(); ctx.restore();
    path(); ctx.strokeStyle = editable ? '#fffbec' : '#e4deca'; ctx.lineWidth = 34; ctx.stroke();
    path(); ctx.strokeStyle = editable ? '#758f80' : '#a2ae99'; ctx.lineWidth = 24; ctx.stroke();
    path(); ctx.strokeStyle = editable ? '#e7ecd5' : '#d2dbc1'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]); ctx.stroke(); ctx.setLineDash([]);
    for (const port of [a, b]) { ctx.beginPath(); ctx.arc(port.x, port.y, 3, 0, Math.PI * 2); ctx.fillStyle = '#f5e8bc'; ctx.fill(); }
    ctx.restore();
  }
  for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) {
    const pad = roadPad(x, y), road = roadAt(s, x, y);
    if (pad) {
      ctx.fillStyle = '#dacdb2'; ctx.fillRect(x * 100 + 7, y * 100 + 10, 86, 83);
      ctx.fillStyle = '#f4ecd6'; ctx.fillRect(x * 100 + 7, y * 100 + 7, 86, 83);
      ctx.strokeStyle = presentation.selected === pad.id ? '#b96d35' : '#c5b494'; ctx.lineWidth = presentation.selected === pad.id ? 4 : 1.5;
      ctx.setLineDash(presentation.selected === pad.id ? [] : [5, 4]); ctx.strokeRect(x * 100 + 7, y * 100 + 7, 86, 83); ctx.setLineDash([]);
    } else if (!road) {
      ctx.fillStyle = '#bac8a1'; ctx.beginPath(); ctx.ellipse(x * 100 + 48, y * 100 + 48, 15, 8, -.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8eaa8c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x * 100 + 48, y * 100 + 49); ctx.lineTo(x * 100 + 51, y * 100 + 33); ctx.stroke();
    }
    if (road) tile(x, y, road, Boolean(pad));
  }
  function person(x: number, rabbit: boolean) {
    ctx.save(); ctx.translate(x, 139);
    ctx.fillStyle = '#b8aa8e'; ctx.beginPath(); ctx.ellipse(1, 30, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = rabbit ? '#cf946b' : '#b3b5cc'; ctx.beginPath(); ctx.moveTo(-13, 27); ctx.lineTo(-9, 4); ctx.lineTo(9, 4); ctx.lineTo(14, 27); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rabbit ? '#fff9e6' : '#f3d2ae';
    if (rabbit) for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * 6, -19, 4, 13, side * .1, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.fillStyle = '#d6d5c9'; ctx.beginPath(); ctx.arc(0, -7, 15, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#f3d2ae'; }
    ctx.beginPath(); ctx.ellipse(0, -6, 12, 13, 0, 0, Math.PI * 2); ctx.fill();
    const gaze = Math.max(-1.5, Math.min(1.5, (car.x - x) / 100));
    ctx.fillStyle = '#3c5149'; for (const eye of [-5, 5]) { ctx.beginPath(); ctx.arc(eye + gaze, -7, 1.8, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = '#755c53'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -3, 4, .25, 2.8); ctx.stroke();
    ctx.restore();
  }
  person(18, true); person(482, false);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#354e45';
  ctx.font = `${(presentation.large ? 22 : 18) * 500 / (presentation.width || 240)}px sans-serif`;
  ctx.fillText('小兔', 50, 188); ctx.fillText('奶奶', 450, 188);
  ctx.fillStyle = '#d1b48d'; ctx.fillRect(287, 327, 106, 46); ctx.fillStyle = '#465e53';
  ctx.fillText('车站', 340, 350);
  ctx.strokeStyle = '#a99370'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(287, 350); ctx.lineTo(271, 350); ctx.stroke();
  // Wheels and body follow the same road curve used by the printed seams.
  ctx.save(); ctx.translate(car.x, car.y); ctx.rotate(car.angle);
  ctx.fillStyle = '#44564e'; ctx.fillRect(-13, -15, 9, 6); ctx.fillRect(8, -15, 9, 6); ctx.fillRect(-13, 9, 9, 6); ctx.fillRect(8, 9, 9, 6);
  ctx.fillStyle = '#376d80'; ctx.fillRect(-20, -11, 41, 22); ctx.fillStyle = '#b9d6ce'; ctx.fillRect(7, -8, 9, 16);
  ctx.fillStyle = '#e4ceb0'; ctx.fillRect(-17, -8, 20, 16); ctx.strokeStyle = '#f1e6c9'; ctx.lineWidth = 2; ctx.strokeRect(-17, -8, 20, 16);
  ctx.restore();
  const finalUmbrella = ownerPoint(s.owner, car);
  const umbrella = transfer ? mix(ownerPoint(previous.owner, car), finalUmbrella, clamp((p - .65) / .35)) : finalUmbrella;
  ctx.save(); ctx.translate(umbrella.x, umbrella.y);
  ctx.strokeStyle = '#7e5843'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, 15); ctx.quadraticCurveTo(0, 21, 6, 17); ctx.stroke();
  ctx.fillStyle = '#cc7a46'; ctx.strokeStyle = '#8e5a3e'; ctx.lineWidth = 1.5;
  const open = s.status === 'complete' && s.mission === 1 && (!transfer || p > .9);
  ctx.beginPath();
  if (open) { ctx.moveTo(-25, 0); ctx.quadraticCurveTo(-19, -32, 0, -32); ctx.quadraticCurveTo(19, -32, 25, 0); ctx.quadraticCurveTo(12, -7, 0, 0); ctx.quadraticCurveTo(-12, -7, -25, 0); }
  else { ctx.moveTo(0, -19); ctx.lineTo(8, 7); ctx.lineTo(-6, 7); ctx.closePath(); }
  ctx.fill(); ctx.stroke(); ctx.restore();
  if (s.car.edge && s.status === 'gap') {
    const port = ports[s.car.edge], x = s.car.x * 100 + port.x, y = s.car.y * 100 + port.y;
    ctx.strokeStyle = '#b46d47'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.stroke();
  }
  if (presentation.ghost) {
    const g = presentation.ghost; ctx.save(); ctx.globalAlpha = .6; ctx.translate(g.x - 50, g.y - 50); tile(0, 0, g.road, true); ctx.restore();
  }
}
