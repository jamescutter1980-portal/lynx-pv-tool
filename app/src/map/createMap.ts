import { MAP_MAX_ZOOM, openingZoom, rasterSources, shouldCloseOutline, type TileConfig } from './tiles';

export interface MapHandle {
  remove: () => void;
  setPin: (lat: number, lon: number) => void;
  setVertices: (vertices: Array<[number, number]>, closed?: boolean) => void;
  setTiles: (tiles: TileConfig) => void;
  pan: (x: number, y: number) => void;
  zoom: (delta: number) => void;
  center: () => { lon: number; lat: number };
  showImagery: (on: boolean) => void;
}

type MapLibreMap = {
  remove: () => void;
  getSource: (id: string) => { setData?: (value: unknown) => void; setTiles?: (tiles: string[]) => void } | undefined;
  addSource: (id: string, source: Record<string, unknown>) => void;
  addLayer: (layer: Record<string, unknown>) => void;
  setLayoutProperty: (id: string, name: string, value: string) => void;
  on: (event: string, handler: (event: Record<string, unknown>) => void) => void;
  project: (lngLat: [number, number]) => { x: number; y: number };
  setCenter: (center: [number, number]) => void;
  panBy: (offset: [number, number], options: { duration: number }) => void;
  zoomTo: (zoom: number, options: { duration: number }) => void;
  getZoom: () => number;
  getCenter: () => { lng: number; lat: number };
  setMaxZoom: (zoom: number) => void;
  doubleClickZoom: { disable: () => void };
  getCanvas: () => HTMLElement;
  addControl: (control: unknown) => void;
};

export async function mountMap(
  container: HTMLElement,
  options: {
    lat: number;
    lon: number;
    styleUrl: string;
    tiles?: TileConfig | null;
    vertices: Array<[number, number]>;
    closed?: boolean;
    onAdd?: (lon: number, lat: number) => void;
    onClose?: () => void;
    onTilesForbidden?: () => void;
  },
): Promise<MapHandle> {
  const maplibre = await import('maplibre-gl');
  await import('maplibre-gl/dist/maplibre-gl.css');
  const sources = rasterSources(options.tiles);
  const useTiles = sources.length > 0;
  const style = useTiles
    ? {
        version: 8 as const,
        sources: Object.fromEntries(sources.map((source) => [source.id, {
          type: 'raster',
          tiles: source.tiles,
          tileSize: source.tileSize,
          minzoom: source.minzoom,
          maxzoom: source.maxzoom,
          attribution: source.attribution,
        }])),
        layers: [
          { id: 'background', type: 'background' as const, paint: { 'background-color': '#F2F2F2' } },
          ...sources.map((source) => ({
            id: source.id,
            type: 'raster' as const,
            source: source.id,
            layout: { visibility: source.id === 'imagery' ? 'none' : 'visible' },
          })),
        ],
      }
    : options.styleUrl !== ''
      ? options.styleUrl
      : {
          version: 8 as const,
          sources: {},
          layers: [{ id: 'background', type: 'background' as const, paint: { 'background-color': '#F2F2F2' } }],
        };
  const map = new maplibre.Map({
    container,
    style: style as never,
    center: [options.lon, options.lat],
    zoom: useTiles ? openingZoom(options.tiles) : 16,
    maxZoom: MAP_MAX_ZOOM,
    attributionControl: useTiles ? {} : false,
  }) as unknown as MapLibreMap;
  map.doubleClickZoom.disable();
  map.getCanvas().style.cursor = 'crosshair';
  const pin = new maplibre.Marker({ color: '#3C3C3B' }).setLngLat([options.lon, options.lat]).addTo(map as unknown as never);
  let vertices = options.vertices.slice();
  let closed = options.closed === true;
  const sync = (next: Array<[number, number]>, isClosed = closed) => {
    vertices = next;
    closed = isClosed;
    const line = {
      type: 'FeatureCollection' as const,
      features: next.length > 0 && !isClosed
        ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: next } }]
        : [],
    };
    const polygon = {
      type: 'FeatureCollection' as const,
      features: isClosed && next.length >= 3
        ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [[...next, next[0]]] } }]
        : [],
    };
    (map.getSource('outline-open') as { setData?: (value: unknown) => void } | undefined)?.setData?.(line);
    (map.getSource('outline') as { setData?: (value: unknown) => void } | undefined)?.setData?.(polygon);
  };
  const addOutline = () => {
    map.addSource('outline-open', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addSource('outline', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({
      id: 'outline-open',
      type: 'line',
      source: 'outline-open',
      paint: { 'line-color': '#3C3C3B', 'line-width': 2, 'line-dasharray': [2, 2] },
    });
    map.addLayer({
      id: 'outline-fill',
      type: 'fill',
      source: 'outline',
      paint: { 'fill-color': '#52D11E', 'fill-opacity': 0.15 },
    });
    map.addLayer({
      id: 'outline-line',
      type: 'line',
      source: 'outline',
      paint: { 'line-color': '#3C3C3B', 'line-width': 2 },
    });
    sync(vertices, closed);
  };
  map.on('load', addOutline);
  let pendingClick = 0;
  map.on('click', (event) => {
    if (closed) return;
    const point = event.point as { x: number; y: number } | undefined;
    const lngLat = event.lngLat as { lng: number; lat: number } | undefined;
    if (!point || !lngLat) return;
    if (vertices.length >= 3) {
      const first = map.project(vertices[0]);
      if (shouldCloseOutline(point, first, vertices.length)) {
        window.clearTimeout(pendingClick);
        closed = true;
        sync(vertices, true);
        options.onClose?.();
        return;
      }
    }
    window.clearTimeout(pendingClick);
    const lon = lngLat.lng;
    const lat = lngLat.lat;
    pendingClick = window.setTimeout(() => options.onAdd?.(lon, lat), 220);
  });
  map.on('dblclick', (event) => {
    const original = event.originalEvent as { preventDefault?: () => void } | undefined;
    original?.preventDefault?.();
    window.clearTimeout(pendingClick);
    if (!closed && vertices.length >= 3) {
      closed = true;
      sync(vertices, true);
      options.onClose?.();
    }
  });
  map.on('error', (event) => {
    const status = (event.error as { status?: number } | undefined)?.status;
    if (status === 403) options.onTilesForbidden?.();
  });
  return {
    remove: () => map.remove(),
    setPin: (lat, lon) => {
      pin.setLngLat([lon, lat]);
      map.setCenter([lon, lat]);
    },
    setVertices: (next, isClosed = false) => sync(next, isClosed),
    setTiles: (tiles) => {
      for (const source of rasterSources(tiles)) {
        map.getSource(source.id)?.setTiles?.(source.tiles);
      }
    },
    pan: (x, y) => map.panBy([x, y], { duration: 0 }),
    zoom: (delta) => map.zoomTo(Math.min(MAP_MAX_ZOOM, map.getZoom() + delta), { duration: 0 }),
    center: () => {
      const center = map.getCenter();
      return { lon: center.lng, lat: center.lat };
    },
    showImagery: (on) => {
      if (!map.getSource('imagery')) return;
      map.setLayoutProperty('imagery', 'visibility', on ? 'visible' : 'none');
    },
  };
}
