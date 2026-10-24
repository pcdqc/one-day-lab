import {writeFileSync} from 'node:fs';
import {roadSurfacePaths,roadSurfaceSvg} from '../miniprogram/src/subpackages/road-delivery/play/surface.ts';
for (const road of Object.keys(roadSurfacePaths)) {
  writeFileSync(new URL(`../miniprogram/src/subpackages/road-delivery/assets/road-${road}.svg`,import.meta.url),roadSurfaceSvg(road));
}
