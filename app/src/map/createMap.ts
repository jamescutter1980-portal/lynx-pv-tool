export interface MapHandle {
  remove: () => void;
  setPin: (lat: number, lon: number) => void;
  setVertices: (vertices: Array<[number, number]>) => void;
  pan: (x: number, y: number) => void;
  zoom: (delta: number) => void;
  center: () => { lon: number; lat: number };
}

export async function mountMap(
  container: HTMLElement,
  options: {
    lat: number;
    lon: number;
    styleUrl: string;
    vertices: Array<[number, number]>;
    onClick?: (lon: number, lat: number) => void;
  },
): Promise<MapHandle> {
  const maplibre = await import('maplibre-gl');
  await import('maplibre-gl/dist/maplibre-gl.css');
  const style =
    options.styleUrl !== ''
      ? options.styleUrl
      : {
          version: 8 as const,
          sources: {},
          layers: [{ id: 'background', type: 'background' as const, paint: { 'background-color': '#F2F2F2' } }],
        };
  const map = new maplibre.Map({
    container,
    style,
    center: [options.lon, options.lat],
    zoom: 16,
    attributionControl: false,
  });
  const pin = new maplibre.Marker({ color: '#3C3C3B' }).setLngLat([options.lon, options.lat]).addTo(map);
  const sync = (vertices: Array<[number, number]>) => {
    const data = {
      type: 'FeatureCollection' as const,
      features:
        vertices.length >= 3
          ? [
              {
                type: 'Feature' as const,
                properties: {},
                geometry: { type: 'Polygon' as const, coordinates: [[...vertices, vertices[0]]] },
              },
            ]
          : [],
    };
    const source = map.getSource('outline') as unknown as { setData: (value: unknown) => void } | undefined;
    source?.setData(data);
  };
  map.on('load', () => {
    map.addSource('outline', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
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
    sync(options.vertices);
  });
  map.on('click', (event: { lngLat: { lng: number; lat: number } }) => {
    options.onClick?.(event.lngLat.lng, event.lngLat.lat);
  });
  return {
    remove: () => map.remove(),
    setPin: (lat, lon) => {
      pin.setLngLat([lon, lat]);
      map.setCenter([lon, lat]);
    },
    setVertices: sync,
    pan: (x, y) => map.panBy([x, y], { duration: 0 }),
    zoom: (delta) => map.zoomTo(map.getZoom() + delta, { duration: 0 }),
    center: () => {
      const center = map.getCenter();
      return { lon: center.lng, lat: center.lat };
    },
  };
}
