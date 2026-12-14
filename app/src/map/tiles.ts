export interface TileLayerConfig {
  available: boolean;
  url: string;
  attribution: string;
  minZoom?: number;
  maxZoom?: number;
}

export interface TileConfig {
  basemap: TileLayerConfig;
  imagery: TileLayerConfig;
  expiresAt: number;
}

export interface RasterSourceSpec {
  id: 'basemap' | 'imagery';
  tiles: string[];
  tileSize: 256;
  minzoom?: number;
  maxzoom: number;
  attribution: string;
}

/** Sources MapLibre should add. An unavailable layer is omitted, so the canvas stays empty. */
export function rasterSources(tiles: TileConfig | null | undefined): RasterSourceSpec[] {
  if (!tiles) return [];
  const sources: RasterSourceSpec[] = [];
  if (tiles.basemap?.available && tiles.basemap.url) {
    sources.push({
      id: 'basemap',
      tiles: [tiles.basemap.url],
      tileSize: 256,
      minzoom: tiles.basemap.minZoom ?? 7,
      maxzoom: tiles.basemap.maxZoom ?? 16,
      attribution: tiles.basemap.attribution,
    });
  }
  if (tiles.imagery?.available && tiles.imagery.url) {
    sources.push({
      id: 'imagery',
      tiles: [tiles.imagery.url],
      tileSize: 256,
      maxzoom: tiles.imagery.maxZoom ?? 19,
      attribution: tiles.imagery.attribution,
    });
  }
  return sources;
}

/** Aerial opens at 19. A street map alone opens at 18. No tiles keeps today's 16. */
export function openingZoom(tiles: TileConfig | null | undefined): number {
  if (tiles?.imagery?.available && tiles.imagery.url) return 19;
  if (tiles?.basemap?.available && tiles.basemap.url) return 18;
  return 16;
}

export const MAP_MAX_ZOOM = 21;

/** A click on the first point closes an outline once three points exist. */
export function shouldCloseOutline(
  click: { x: number; y: number },
  first: { x: number; y: number },
  pointCount: number,
  pixels = 10,
): boolean {
  if (pointCount < 3) return false;
  const dx = click.x - first.x;
  const dy = click.y - first.y;
  return Math.hypot(dx, dy) <= pixels;
}

/**
 * A double click has already added its first click as a point.
 * Drop that point, then close when three or more remain.
 */
export function outlineAfterDoubleClick(pointCount: number): { drop: number; closed: boolean } {
  const drop = pointCount > 0 ? 1 : 0;
  return { drop, closed: pointCount - drop >= 3 };
}
