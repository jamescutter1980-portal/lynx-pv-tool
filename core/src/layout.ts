import {
  BOUNDARY_EPS_M,
  DEG_TO_RAD,
  EPSILON,
  CELL_HEIGHT_INDEX,
  MIN_VERTEX_COUNT,
  MM_PER_M,
  ONE,
  TWO,
  W_PER_KW,
  ZERO,
} from './math';
import { fromLocalMetres, normaliseRing, pointInRing, ringCentroid, toLocalMetres, type LonLat } from './geometry';

export interface ModuleSize {
  widthM: number;
  heightM: number;
  wattPeak: number;
  gapXM: number;
  gapYM: number;
}

export interface LayoutResult {
  status: 'ok' | 'module_unconfigured' | 'no_geometry' | 'too_large' | 'self_intersection';
  count: number | null;
  kwp: number | null;
  orientation: 'portrait' | 'landscape' | null;
  gapsLabel: 'none' | 'configured';
  polygons: LonLat[][];
}

function rotate(x: number, y: number, rad: number): [number, number] {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [x * c - y * s, x * s + y * c];
}

function pack(
  rotated: Array<[number, number]>,
  holes: Array<Array<[number, number]>>,
  width: number,
  height: number,
  gapX: number,
  gapY: number,
  guard: number,
): { count: number; cells: Array<[number, number, number, number]>; tooLarge: boolean } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of rotated) {
    minX = Math.min(minX, point[ZERO]);
    minY = Math.min(minY, point[ONE]);
    maxX = Math.max(maxX, point[ZERO]);
    maxY = Math.max(maxY, point[ONE]);
  }
  const pitchX = width + gapX;
  const pitchY = height + gapY;
  if (pitchX <= EPSILON || pitchY <= EPSILON) {
    return { count: ZERO, cells: [], tooLarge: false };
  }
  const columns = Math.ceil((maxX - minX) / pitchX);
  const rows = Math.ceil((maxY - minY) / pitchY);
  if (columns * rows > guard) {
    return { count: ZERO, cells: [], tooLarge: true };
  }
  const cells: Array<[number, number, number, number]> = [];
  let count = ZERO;
  for (let y = minY; y + height <= maxY + BOUNDARY_EPS_M; y += pitchY) {
    for (let x = minX; x + width <= maxX + BOUNDARY_EPS_M; x += pitchX) {
      const corners: Array<[number, number]> = [
        [x, y],
        [x + width, y],
        [x + width, y + height],
        [x, y + height],
      ];
      const inside = corners.every((corner) => {
        if (!pointInRing(corner[ZERO], corner[ONE], rotated)) {
          return false;
        }
        return holes.every((hole) => !pointInRing(corner[ZERO], corner[ONE], hole));
      });
      if (inside) {
        count += ONE;
        cells.push([x, y, width, height]);
      }
    }
  }
  return { count, cells, tooLarge: false };
}

export function layoutModules(
  ring: LonLat[] | null,
  exclusions: LonLat[][],
  facingDeg: number,
  module: ModuleSize | null,
  guardCells: number,
): LayoutResult {
  if (!module || module.wattPeak <= ZERO || module.widthM <= ZERO || module.heightM <= ZERO) {
    return { status: 'module_unconfigured', count: null, kwp: null, orientation: null, gapsLabel: 'none', polygons: [] };
  }
  const open = ring ? normaliseRing(ring) : [];
  if (open.length < MIN_VERTEX_COUNT) {
    return { status: 'no_geometry', count: null, kwp: null, orientation: null, gapsLabel: 'none', polygons: [] };
  }
  const origin = ringCentroid(open);
  if (!origin) {
    return { status: 'no_geometry', count: null, kwp: null, orientation: null, gapsLabel: 'none', polygons: [] };
  }
  const local = open.map((point) => toLocalMetres(point[ZERO], point[ONE], origin[ZERO], origin[ONE]));
  const holeLocal = exclusions.map((hole) => {
    const normalised = normaliseRing(hole);
    return normalised.map((point) => toLocalMetres(point[ZERO], point[ONE], origin[ZERO], origin[ONE]));
  });
  const rad = -facingDeg * DEG_TO_RAD;
  const rotated = local.map((point) => rotate(point[ZERO], point[ONE], rad));
  const holes = holeLocal.map((hole) => hole.map((point) => rotate(point[ZERO], point[ONE], rad)));
  const gapsLabel = module.gapXM === ZERO && module.gapYM === ZERO ? 'none' : 'configured';
  const portrait = pack(rotated, holes, module.widthM, module.heightM, module.gapXM, module.gapYM, guardCells);
  const landscape = pack(rotated, holes, module.heightM, module.widthM, module.gapYM, module.gapXM, guardCells);
  if (portrait.tooLarge && landscape.tooLarge) {
    return { status: 'too_large', count: null, kwp: null, orientation: null, gapsLabel, polygons: [] };
  }
  const useLandscape = landscape.count > portrait.count;
  const chosen = useLandscape ? landscape : portrait;
  const polygons = chosen.cells.map((cell) => {
    const originX = cell[ZERO];
    const originY = cell[ONE];
    const cellWidth = cell[TWO];
    const cellHeight = cell[CELL_HEIGHT_INDEX];
    const corners: Array<[number, number]> = [
      [originX, originY],
      [originX + cellWidth, originY],
      [originX + cellWidth, originY + cellHeight],
      [originX, originY + cellHeight],
    ];
    return corners.map((corner) => {
      const unrotated = rotate(corner[ZERO], corner[ONE], -rad);
      return fromLocalMetres(unrotated[ZERO], unrotated[ONE], origin[ZERO], origin[ONE]);
    });
  });
  const count = chosen.count;
  return {
    status: 'ok',
    count,
    kwp: (count * module.wattPeak) / W_PER_KW,
    orientation: useLandscape ? 'landscape' : 'portrait',
    gapsLabel,
    polygons,
  };
}

export function moduleFromAssumptions(widthMm: number | null, heightMm: number | null, wattPeak: number | null, gapXMm: number | null, gapYMm: number | null): ModuleSize | null {
  if (widthMm === null || heightMm === null || wattPeak === null) {
    return null;
  }
  return {
    widthM: widthMm / MM_PER_M,
    heightM: heightMm / MM_PER_M,
    wattPeak,
    gapXM: gapXMm === null ? ZERO : gapXMm / MM_PER_M,
    gapYM: gapYMm === null ? ZERO : gapYMm / MM_PER_M,
  };
}
