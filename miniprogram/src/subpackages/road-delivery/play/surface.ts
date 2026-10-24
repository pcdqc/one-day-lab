import type { Road } from '../../../../../packages/family/road-delivery.ts';

// World-space paper finish shared by Canvas roads and exported SVG previews.
// The outer edge, driving surface and ports retain their original dimensions.
export const roadSurfaceLayers = [[38, '#ad9c7b'], [36, '#fff7e4'], [32, '#d7cbb2'], [30, '#91a4b4'], [27, '#9aabb9']] as const;
const ports = { N: [50, 0], E: [100, 50], S: [50, 100], W: [0, 50] } as const;
export const roadSurfacePaths: Record<Road, string> = {
  NS: 'M50 0L50 100', EW: 'M100 50L0 50', NE: 'M50 0Q50 50 100 50',
  ES: 'M100 50Q50 50 50 100', SW: 'M50 100Q50 50 0 50', WN: 'M0 50Q50 50 50 0',
};
export const roadSurfaceGrain = Object.fromEntries((Object.keys(roadSurfacePaths) as Road[]).map(road => {
  const [a, b] = [...road].map(d => ports[d as keyof typeof ports]), straight = road === 'NS' || road === 'EW';
  const grain = Array.from({ length: 12 }, (_, i) => {
    const t = (i + .5) / 12, u = 1 - t, offset = (i * 7) % 19 - 9;
    const dx = straight ? b[0] - a[0] : 2 * u * (50 - a[0]) + 2 * t * (b[0] - 50);
    const dy = straight ? b[1] - a[1] : 2 * u * (50 - a[1]) + 2 * t * (b[1] - 50), length = Math.hypot(dx, dy);
    return {
      x: (straight ? u * a[0] + t * b[0] : u * u * a[0] + 2 * u * t * 50 + t * t * b[0]) - dy / length * offset,
      y: (straight ? u * a[1] + t * b[1] : u * u * a[1] + 2 * u * t * 50 + t * t * b[1]) + dx / length * offset,
      radius: .45 + i % 3 * .12, color: i % 2 ? '#aebbc5' : '#879eaf',
    };
  });
  return [road, grain];
})) as Record<Road, Array<{ x: number; y: number; radius: number; color: string }>>;

export function roadSurfaceSvg(road: Road): string {
  const path = roadSurfacePaths[road];
  const layers = roadSurfaceLayers.map(([width, color]) => `<path d="${path}" fill="none" stroke="${color}" stroke-width="${width}"/>`).join('');
  const grain = roadSurfaceGrain[road].map(p => `<circle cx="${p.x.toFixed(4)}" cy="${p.y.toFixed(4)}" r="${p.radius}" fill="${p.color}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 100 100"><g stroke-linecap="butt" stroke-linejoin="round">${layers}${grain}<path d="${path}" fill="none" stroke="#f7f4e9" stroke-width="2.5" stroke-dasharray="9 9"/></g></svg>\n`;
}
