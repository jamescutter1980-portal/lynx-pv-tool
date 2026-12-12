import { describe, expect, it } from 'vitest';
import { MAP_MAX_ZOOM, openingZoom, outlineAfterDoubleClick, rasterSources, shouldCloseOutline, type TileConfig } from './tiles';

const tiles: TileConfig = {
  basemap: {
    available: true,
    url: 'https://example.test/wp-json/lynx-pv-tool/v1/tiles/basemap/{z}/{x}/{y}?exp=1&sig=abc',
    attribution: 'Contains OS data © Crown copyright and database right 2026',
    minZoom: 7,
    maxZoom: 16,
  },
  imagery: {
    available: true,
    url: 'https://example.test/wp-json/lynx-pv-tool/v1/tiles/imagery/{z}/{x}/{y}?exp=1&sig=abc',
    attribution: 'Esri, Vantor, Earthstar Geographics, and the GIS User Community',
    maxZoom: 19,
  },
  expiresAt: 1,
};

describe('map tiles', () => {
  it('builds raster sources with the zoom limits and leaves an unavailable layer out', () => {
    const sources = rasterSources(tiles);
    expect(sources.map((source) => source.id)).toEqual(['basemap', 'imagery']);
    expect(sources[0].tileSize).toBe(256);
    expect(sources[0].minzoom).toBe(7);
    expect(sources[0].maxzoom).toBe(16);
    expect(sources[1].maxzoom).toBe(19);
    expect(sources[0].tiles[0]).toContain('{z}/{x}/{y}');
    const streetOnly = rasterSources({ ...tiles, imagery: { ...tiles.imagery, available: false, url: '' } });
    expect(streetOnly.map((source) => source.id)).toEqual(['basemap']);
    expect(rasterSources({ ...tiles, basemap: { ...tiles.basemap, available: false, url: '' }, imagery: { ...tiles.imagery, available: false, url: '' } })).toEqual([]);
    expect(rasterSources(null)).toEqual([]);
    expect(MAP_MAX_ZOOM).toBe(21);
  });

  it('opens at 19 with aerial, 18 with a street map, and 16 with neither', () => {
    expect(openingZoom(tiles)).toBe(19);
    expect(openingZoom({ ...tiles, imagery: { ...tiles.imagery, available: false, url: '' } })).toBe(18);
    expect(openingZoom(null)).toBe(16);
  });

  it('closes an outline on the first point or a double click, and not before three points', () => {
    expect(shouldCloseOutline({ x: 8, y: 0 }, { x: 0, y: 0 }, 2)).toBe(false);
    expect(shouldCloseOutline({ x: 9, y: 0 }, { x: 0, y: 0 }, 3)).toBe(true);
    expect(shouldCloseOutline({ x: 11, y: 0 }, { x: 0, y: 0 }, 3)).toBe(false);
    expect(outlineAfterDoubleClick(2)).toEqual({ drop: 1, closed: false });
    expect(outlineAfterDoubleClick(4)).toEqual({ drop: 1, closed: true });
    expect(outlineAfterDoubleClick(0)).toEqual({ drop: 0, closed: false });
  });
});
