import {
  BOUNDARY_EPS_M,
  DEG_TO_RAD,
  EARTH_RADIUS_WGS84_M,
  EPSILON,
  FULL_TURN_DEG,
  HALF_TURN_DEG,
  MIN_VERTEX_COUNT,
  ONE,
  PI,
  RAD_TO_DEG,
  TWO,
  ZERO,
} from './math';

export type LonLat = [number, number];

export function normaliseRing(ring: LonLat[]): LonLat[] {
  if (ring.length === ZERO) {
    return [];
  }
  const copy = ring.map((pair) => [pair[ZERO], pair[ONE]] as LonLat);
  const first = copy[ZERO];
  const last = copy[copy.length - ONE];
  if (first && last && first[ZERO] === last[ZERO] && first[ONE] === last[ONE]) {
    copy.pop();
  }
  return copy;
}

export function compassToPvgis(compassDeg: number): number {
  let aspect = compassDeg - HALF_TURN_DEG;
  while (aspect <= -HALF_TURN_DEG) {
    aspect += FULL_TURN_DEG;
  }
  while (aspect > HALF_TURN_DEG) {
    aspect -= FULL_TURN_DEG;
  }
  return aspect;
}

export function pvgisToCompass(aspectDeg: number): number {
  let compass = aspectDeg + HALF_TURN_DEG;
  while (compass < ZERO) {
    compass += FULL_TURN_DEG;
  }
  while (compass >= FULL_TURN_DEG) {
    compass -= FULL_TURN_DEG;
  }
  return compass;
}

/** Geodesic polygon area on the WGS84 sphere. Same spherical excess form as turf.area. */
export function planAreaM2(ring: LonLat[]): number {
  const open = normaliseRing(ring);
  if (open.length < MIN_VERTEX_COUNT) {
    return ZERO;
  }
  const closed = [...open, open[ZERO]];
  let area = ZERO;
  const length = closed.length;
  for (let i = ZERO; i < length; i += ONE) {
    let lower = i;
    let middle = i + ONE;
    let upper = i + TWO;
    if (i === length - TWO) {
      lower = length - TWO;
      middle = length - ONE;
      upper = ZERO;
    } else if (i === length - ONE) {
      lower = length - ONE;
      middle = ZERO;
      upper = ONE;
    }
    const p1 = closed[lower];
    const p2 = closed[middle];
    const p3 = closed[upper];
    area += (p3[ZERO] * DEG_TO_RAD - p1[ZERO] * DEG_TO_RAD) * Math.sin(p2[ONE] * DEG_TO_RAD);
  }
  return Math.abs((area * EARTH_RADIUS_WGS84_M * EARTH_RADIUS_WGS84_M) / TWO);
}

export function slopeAreaM2(planM2: number, pitchDeg: number): number | null {
  const radians = pitchDeg * DEG_TO_RAD;
  const cosine = Math.cos(radians);
  if (cosine <= EPSILON) {
    return null;
  }
  return planM2 / cosine;
}

function orient(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
  const value = (by - ay) * (cx - bx) - (bx - ax) * (cy - by);
  if (Math.abs(value) <= EPSILON) {
    return ZERO;
  }
  return value > ZERO ? ONE : -ONE;
}

function segmentsIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
): boolean {
  const o1 = orient(ax, ay, bx, by, cx, cy);
  const o2 = orient(ax, ay, bx, by, dx, dy);
  const o3 = orient(cx, cy, dx, dy, ax, ay);
  const o4 = orient(cx, cy, dx, dy, bx, by);
  return o1 !== o2 && o3 !== o4;
}

export function ringSelfIntersects(ring: LonLat[]): boolean {
  const open = normaliseRing(ring);
  const count = open.length;
  if (count < MIN_VERTEX_COUNT) {
    return false;
  }
  const local = toLocalRing(open);
  for (let i = ZERO; i < count; i += ONE) {
    const a = local[i];
    const b = local[(i + ONE) % count];
    for (let j = i + ONE; j < count; j += ONE) {
      if (Math.abs(i - j) <= ONE) {
        continue;
      }
      if (i === ZERO && j === count - ONE) {
        continue;
      }
      const c = local[j];
      const d = local[(j + ONE) % count];
      if (segmentsIntersect(a[ZERO], a[ONE], b[ZERO], b[ONE], c[ZERO], c[ONE], d[ZERO], d[ONE])) {
        return true;
      }
    }
  }
  return false;
}

export function toLocalMetres(lon: number, lat: number, lon0: number, lat0: number): [number, number] {
  const x = (lon - lon0) * DEG_TO_RAD * EARTH_RADIUS_WGS84_M * Math.cos(lat0 * DEG_TO_RAD);
  const y = (lat - lat0) * DEG_TO_RAD * EARTH_RADIUS_WGS84_M;
  return [x, y];
}

export function fromLocalMetres(x: number, y: number, lon0: number, lat0: number): LonLat {
  const lat = lat0 + (y / EARTH_RADIUS_WGS84_M) * RAD_TO_DEG;
  const cos = Math.cos(lat0 * DEG_TO_RAD);
  const lon = cos === ZERO ? lon0 : lon0 + (x / (EARTH_RADIUS_WGS84_M * cos)) * RAD_TO_DEG;
  return [lon, lat];
}

export function ringCentroid(ring: LonLat[]): LonLat | null {
  const open = normaliseRing(ring);
  if (open.length === ZERO) {
    return null;
  }
  let lon = ZERO;
  let lat = ZERO;
  for (const point of open) {
    lon += point[ZERO];
    lat += point[ONE];
  }
  return [lon / open.length, lat / open.length];
}

export function toLocalRing(ring: LonLat[], origin?: LonLat): Array<[number, number]> {
  const open = normaliseRing(ring);
  const centre = origin ?? ringCentroid(open);
  if (!centre) {
    return [];
  }
  return open.map((point) => toLocalMetres(point[ZERO], point[ONE], centre[ZERO], centre[ONE]));
}

export function onSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  eps = BOUNDARY_EPS_M,
): boolean {
  const cross = (bx - ax) * (py - ay) - (by - ay) * (px - ax);
  if (Math.abs(cross) > eps) {
    return false;
  }
  const dot = (px - ax) * (bx - ax) + (py - ay) * (by - ay);
  if (dot < -eps) {
    return false;
  }
  const len2 = (bx - ax) * (bx - ax) + (by - ay) * (by - ay);
  return dot <= len2 + eps;
}

export function pointInRing(x: number, y: number, ring: Array<[number, number]>): boolean {
  const count = ring.length;
  if (count < MIN_VERTEX_COUNT) {
    return false;
  }
  for (let i = ZERO; i < count; i += ONE) {
    const a = ring[i];
    const b = ring[(i + ONE) % count];
    if (onSegment(x, y, a[ZERO], a[ONE], b[ZERO], b[ONE])) {
      return true;
    }
  }
  let inside = false;
  for (let i = ZERO, j = count - ONE; i < count; j = i, i += ONE) {
    const yi = ring[i][ONE];
    const yj = ring[j][ONE];
    const xi = ring[i][ZERO];
    const xj = ring[j][ZERO];
    const intersects = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersects) {
      inside = !inside;
    }
  }
  return inside;
}

export function longestEdgeBearing(ring: LonLat[]): number | null {
  const open = normaliseRing(ring);
  if (open.length < TWO) {
    return null;
  }
  const local = toLocalRing(open);
  let best = -ONE;
  let bearing = ZERO;
  for (let i = ZERO; i < local.length; i += ONE) {
    const a = local[i];
    const b = local[(i + ONE) % local.length];
    const dx = b[ZERO] - a[ZERO];
    const dy = b[ONE] - a[ONE];
    const len = Math.hypot(dx, dy);
    if (len > best) {
      best = len;
      const degrees = Math.atan2(dx, dy) * RAD_TO_DEG;
      bearing = degrees < ZERO ? degrees + FULL_TURN_DEG : degrees;
    }
  }
  return best < ZERO ? null : bearing;
}

export function ukContains(lat: number, lon: number, box: { latMin: number; latMax: number; lonMin: number; lonMax: number }): boolean {
  return lat >= box.latMin && lat <= box.latMax && lon >= box.lonMin && lon <= box.lonMax;
}

export interface AreaResult {
  planM2: number;
  slopeM2: number | null;
  usableM2: number | null;
  allowance: 'none' | 'applied' | 'unconfirmed';
  selfIntersects: boolean;
}

/**
 * Setbacks stay at zero while the Lynx design allowance is null.
 * The caller must label that path "no design allowance applied yet".
 * A positive setback is applied only when Matt has supplied one. If the
 * inset cannot be trusted, usable area stays null rather than a guessed figure.
 */
export function describeArea(ring: LonLat[] | null, typedAreaM2: number | null, pitchDeg: number, edgeSetbackM: number | null): AreaResult {
  const selfIntersects = ring ? ringSelfIntersects(ring) : false;
  const plan = ring && !selfIntersects ? planAreaM2(ring) : typedAreaM2;
  if (plan === null || plan === undefined || !Number.isFinite(plan)) {
    return { planM2: ZERO, slopeM2: null, usableM2: null, allowance: 'unconfirmed', selfIntersects };
  }
  const slope = slopeAreaM2(plan, pitchDeg);
  if (edgeSetbackM === null) {
    return {
      planM2: plan,
      slopeM2: slope,
      usableM2: null,
      allowance: 'none',
      selfIntersects,
    };
  }
  if (edgeSetbackM === ZERO) {
    return {
      planM2: plan,
      slopeM2: slope,
      usableM2: slope,
      allowance: 'none',
      selfIntersects,
    };
  }
  return {
    planM2: plan,
    slopeM2: slope,
    usableM2: null,
    allowance: 'unconfirmed',
    selfIntersects,
  };
}
