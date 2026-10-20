export interface SnackRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface SnackDragProjection {
  offsetX: number;
  offsetY: number;
  followX: number;
  followY: number;
  inMouth: boolean;
}

function validRect(value: unknown): value is SnackRect {
  if (!value || typeof value !== 'object') return false;
  const rect = value as SnackRect;
  return Number.isFinite(rect.left) && Number.isFinite(rect.top)
    && Number.isFinite(rect.width) && rect.width > 0
    && Number.isFinite(rect.height) && rect.height > 0
    && Number.isFinite(rect.left + rect.width)
    && Number.isFinite(rect.top + rect.height);
}

function validPoint(value: unknown): value is { x: number; y: number } {
  if (!value || typeof value !== 'object') return false;
  const point = value as { x: number; y: number };
  return Number.isFinite(point.x) && Number.isFinite(point.y);
}

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

export function projectSnackDrag(
  scene: SnackRect,
  object: SnackRect,
  fruit: SnackRect,
  mouth: SnackRect,
  origin: { x: number; y: number },
  delta: { x: number; y: number },
): SnackDragProjection | null {
  if (![scene, object, fruit, mouth].every(validRect)
    || !validPoint(origin) || !validPoint(delta)) return null;
  if (object.width > scene.width || object.height > scene.height) return null;

  // The measured object and fruit already include the parked origin offset.
  const dx = clamp(delta.x, scene.left - object.left,
    scene.left + scene.width - (object.left + object.width));
  const dy = clamp(delta.y, scene.top - object.top,
    scene.top + scene.height - (object.top + object.height));
  const offsetX = origin.x + dx;
  const offsetY = origin.y + dy;
  const fruitX = fruit.left + fruit.width / 2 + dx;
  const fruitY = fruit.top + fruit.height / 2 + dy;
  const mouthX = mouth.left + mouth.width / 2;
  const mouthY = mouth.top + mouth.height / 2;
  const followX = clamp((fruitX - mouthX) / (scene.width / 2), -1, 1);
  const followY = clamp((mouthY - fruitY) / (scene.height / 2), -1, 1);
  if (![dx, dy, offsetX, offsetY, fruitX, fruitY, followX, followY].every(Number.isFinite)) return null;

  return {
    offsetX,
    offsetY,
    followX,
    followY,
    inMouth: fruitX >= mouth.left && fruitX <= mouth.left + mouth.width
      && fruitY >= mouth.top && fruitY <= mouth.top + mouth.height,
  };
}

export function projectSnackScoop(
  scene: SnackRect,
  object: SnackRect,
  spoonHead: SnackRect,
  mouth: SnackRect,
  liquid: SnackRect,
  origin: { x: number; y: number },
  delta: { x: number; y: number },
  loaded: boolean,
): (SnackDragProjection & { loaded: boolean }) | null {
  if (!validRect(liquid) || typeof loaded !== 'boolean') return null;
  const projection = projectSnackDrag(scene, object, spoonHead, mouth, origin, delta);
  if (!projection) return null;

  const headX = spoonHead.left + spoonHead.width / 2;
  const headY = spoonHead.top + spoonHead.height / 2;
  const inLiquid = (x: number, y: number) => x >= liquid.left && x <= liquid.left + liquid.width
    && y >= liquid.top && y <= liquid.top + liquid.height;
  if (!inLiquid(headX, headY)) return null;

  const dx = projection.offsetX - origin.x;
  const dy = projection.offsetY - origin.y;
  return {
    ...projection,
    loaded: loaded || (Math.hypot(dx, dy) > 8 && !inLiquid(headX + dx, headY + dy)),
  };
}
