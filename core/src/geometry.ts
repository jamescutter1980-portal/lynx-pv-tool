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

export interface InsetOutcome {
  status: 'applied' | 'collapsed' | 'unchanged';
  ring: LonLat[];
  areaM2: number;
}

function signedLocalArea(local: Array<[number, number]>): number {
  let sum = ZERO;
  const count = local.length;
  for (let index = ZERO; index < count; index += ONE) {
    const current = local[index];
    const next = local[(index + ONE) % count];
    sum += current[ZERO] * next[ONE] - next[ZERO] * current[ONE];
  }
  return sum / TWO;
}

function lineCross(ax: number, ay: number, bx: number, by: number): number {
  return ax * by - ay * bx;
}

function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared <= EPSILON) {
    return Math.hypot(px - ax, py - ay);
  }
  const raw = ((px - ax) * dx + (py - ay) * dy) / lengthSquared;
  const t = Math.max(ZERO, Math.min(ONE, raw));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function dedupeLocal(points: Array<[number, number]>): Array<[number, number]> {
  const kept: Array<[number, number]> = [];
  for (const point of points) {
    const previous = kept[kept.length - ONE];
    if (!previous || Math.hypot(point[ZERO] - previous[ZERO], point[ONE] - previous[ONE]) > BOUNDARY_EPS_M) {
      kept.push(point);
    }
  }
  if (kept.length > ONE) {
    const first = kept[ZERO];
    const last = kept[kept.length - ONE];
    if (Math.hypot(first[ZERO] - last[ZERO], first[ONE] - last[ONE]) <= BOUNDARY_EPS_M) {
      kept.pop();
    }
  }
  return kept;
}

/**
 * Move every edge inward by setbackM. A convex corner uses the meeting point of
 * the offset edges. A concave corner whose meeting point falls outside the
 * outline is bevelled, still setbackM from both edges. A result that crosses
 * itself or has no area has collapsed.
 */
export function insetPolygon(ring: LonLat[], setbackM: number): InsetOutcome {
  const open = normaliseRing(ring);
  const gross = planAreaM2(open);
  if (!Number.isFinite(setbackM) || setbackM <= ZERO) {
    return { status: 'unchanged', ring: open, areaM2: gross };
  }
  if (open.length < MIN_VERTEX_COUNT) {
    return { status: 'collapsed', ring: [], areaM2: ZERO };
  }
  const origin = ringCentroid(open);
  if (!origin) {
    return { status: 'collapsed', ring: [], areaM2: ZERO };
  }
  let local = toLocalRing(open, origin);
  if (signedLocalArea(local) < ZERO) {
    local = local.slice().reverse();
  }
  const count = local.length;
  const offset: Array<{ start: [number, number]; end: [number, number]; dir: [number, number] }> = [];
  for (let index = ZERO; index < count; index += ONE) {
    const start = local[index];
    const end = local[(index + ONE) % count];
    const dx = end[ZERO] - start[ZERO];
    const dy = end[ONE] - start[ONE];
    const length = Math.hypot(dx, dy);
    if (length <= EPSILON) {
      return { status: 'collapsed', ring: [], areaM2: ZERO };
    }
    const inwardX = -dy / length;
    const inwardY = dx / length;
    offset.push({
      start: [start[ZERO] + inwardX * setbackM, start[ONE] + inwardY * setbackM],
      end: [end[ZERO] + inwardX * setbackM, end[ONE] + inwardY * setbackM],
      dir: [dx / length, dy / length],
    });
  }
  const nextLocal: Array<[number, number]> = [];
  for (let index = ZERO; index < count; index += ONE) {
    const previous = offset[(index + count - ONE) % count];
    const current = offset[index];
    const cross = lineCross(previous.dir[ZERO], previous.dir[ONE], current.dir[ZERO], current.dir[ONE]);
    let point: [number, number] | null = null;
    if (Math.abs(cross) > EPSILON) {
      const qx = current.start[ZERO] - previous.start[ZERO];
      const qy = current.start[ONE] - previous.start[ONE];
      const t = lineCross(qx, qy, current.dir[ZERO], current.dir[ONE]) / cross;
      point = [previous.start[ZERO] + previous.dir[ZERO] * t, previous.start[ONE] + previous.dir[ONE] * t];
    }
    if (point && pointInRing(point[ZERO], point[ONE], local)) {
      nextLocal.push(point);
    } else {
      nextLocal.push(previous.end);
      nextLocal.push(current.start);
    }
  }
  const unique = dedupeLocal(nextLocal);
  if (unique.length < MIN_VERTEX_COUNT || signedLocalArea(unique) <= EPSILON) {
    return { status: 'collapsed', ring: [], areaM2: ZERO };
  }
  const inset = unique.map((point) => fromLocalMetres(point[ZERO], point[ONE], origin[ZERO], origin[ONE]));
  if (ringSelfIntersects(inset)) {
    return { status: 'collapsed', ring: [], areaM2: ZERO };
  }
  const area = planAreaM2(inset);
  if (!Number.isFinite(area) || area <= EPSILON || area >= gross) {
    return { status: 'collapsed', ring: [], areaM2: ZERO };
  }
  const clear = unique.every((point) => {
    let nearest = Number.POSITIVE_INFINITY;
    for (let index = ZERO; index < count; index += ONE) {
      const start = local[index];
      const end = local[(index + ONE) % count];
      nearest = Math.min(nearest, distanceToSegment(point[ZERO], point[ONE], start[ZERO], start[ONE], end[ZERO], end[ONE]));
    }
    return nearest + BOUNDARY_EPS_M >= setbackM;
  });
  if (!clear) {
    return { status: 'collapsed', ring: [], areaM2: ZERO };
  }
  return { status: 'applied', ring: inset, areaM2: area };
}

/**
 * A traced outline is inset by the setback. A typed area has no shape, so it
 * is not reduced. A collapsed inset does not invent a smaller area.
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
  if (ring && !selfIntersects) {
    const inset = insetPolygon(ring, edgeSetbackM);
    if (inset.status === 'applied') {
      return {
        planM2: plan,
        slopeM2: slope,
        usableM2: inset.areaM2,
        allowance: 'applied',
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
  return {
    planM2: plan,
    slopeM2: slope,
    usableM2: null,
    allowance: 'none',
    selfIntersects,
  };
}
