import { roadLevel, type RoadState } from '../../../../../packages/family/road-delivery.ts';
export const ROAD_ART_FILES = { rabbit: 'toy-rabbit.png', grandma: 'toy-grandma.png', rabbitHouse: 'toy-rabbit-house.png', grandmaHouse: 'toy-grandma-house.png', grass: 'toy-terrain.png', piece: 'toy-piece.png', garden: 'toy-garden.png', sign: 'toy-sign.png', car: 'toy-truck.png' } as const;
export type RoadArt = Partial<Record<keyof typeof ROAD_ART_FILES, CanvasImageSource>>;
// Loading is presentation-only. One settlement publishes the usable groups;
// disposal also protects callbacks already queued by the native runtime.
export function loadRoadArt(canvas: WechatMiniprogram.Canvas, valid: () => boolean, ready: (art: RoadArt) => void): () => void {
  const images: WechatMiniprogram.Image[] = [], art: RoadArt = {};
  let live = true, remaining = Object.keys(ROAD_ART_FILES).length;
  const settled = new Set<string>();
  for (const key of Object.keys(ROAD_ART_FILES) as Array<keyof RoadArt>) {
    const finish = (image?: WechatMiniprogram.Image) => {
      if (!live || settled.has(key)) return;
      settled.add(key);
      if (image) art[key] = image as unknown as CanvasImageSource;
      if (--remaining === 0 && valid()) ready(art);
    };
    try {
      const image = canvas.createImage(); images.push(image);
      image.onload = () => finish(image); image.onerror = () => finish();
      image.src = `/subpackages/road-delivery/assets/${ROAD_ART_FILES[key]}`;
    } catch { finish(); }
  }
  return () => { live = false; for (const image of images) { image.onload = () => {}; image.onerror = () => {}; } images.length = 0; };
}
export function hasPortrait(art: RoadArt | null | undefined, owner: 'rabbit' | 'grandma') { return Boolean(art?.[owner] && art?.[owner === 'rabbit' ? 'rabbitHouse' : 'grandmaHouse']); }
// Geometry and artwork are a single contract; the same grip drives the umbrella.
export function toyPortrait(s: RoadState, owner: 'rabbit' | 'grandma', font: number) {
  const l = roadLevel(s), [x,y] = l.portraits[owner], [doorX,doorY] = l[owner];
  const dx = Math.sign(doorX-x), dy = Math.sign(doorY-y), side = dx < 0 ? -1 : 1;
  const top = dy > 0 ? font + 6 : 4, bottom = dy > 0 ? 96 : 100 - font - 6;
  const height = bottom-top, bodyHeight = height*.94, bodyWidth = bodyHeight*(owner==='rabbit'?.68:.7);
  const grip = owner==='rabbit' ? [.915,.587] : [.903,.598];
  return { x:x*100, y:y*100, side, dx, dy, labelY:y*100+(dy>0?font/2+2:100-font/2-2),
    house: {x:50-height*208/214/2,y:top,width:height*208/214,height}, body: {x:50-bodyWidth/2,y:bottom-bodyHeight,width:bodyWidth,height:bodyHeight},
    grip: {x:x*100+50+side*(grip[0]-.5)*bodyWidth,y:y*100+bottom-bodyHeight+grip[1]*bodyHeight} };
}
