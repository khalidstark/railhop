import maplibregl, { type Map as MLMap, type StyleSpecification } from 'maplibre-gl';
import type { AppData } from './data';

export const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
/** Bounds of the corridor building tiles we ship (z14 tile rectangle) — avoids requesting missing tiles. */
export const BUILDING_BOUNDS: [number, number, number, number] = [31.28916, 29.95503, 31.81631, 30.10702];
export const CORRIDOR_BOUNDS: [[number, number], [number, number]] = [
  [31.305, 29.985],
  [31.785, 30.08],
];

let rtlSet = false;
function ensureRtl() {
  if (rtlSet) return;
  rtlSet = true;
  try {
    maplibregl.setRTLTextPlugin(`${import.meta.env.BASE_URL}vendor/mapbox-gl-rtl-text.js`, true).catch(() => {});
  } catch {
    /* already set */
  }
}

export function labelLanguage(map: MLMap, lang: 'en' | 'ar') {
  const style = map.getStyle();
  if (!style) return;
  const field =
    lang === 'ar'
      ? ['coalesce', ['get', 'name:ar'], ['get', 'name']]
      : ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']];
  for (const l of style.layers) {
    if (l.type !== 'symbol' || l.id.startsWith('rh-')) continue;
    const tf = (l.layout as Record<string, unknown> | undefined)?.['text-field'];
    if (!tf || (l as { source?: string }).source !== 'openmaptiles') continue;
    if (l.id.startsWith('highway-shield') || l.id.startsWith('road_shield')) continue;
    try {
      map.setLayoutProperty(l.id, 'text-field', field as never);
    } catch {
      /* ignore */
    }
  }
}

export function firstSymbolId(map: MLMap): string | undefined {
  return map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
}

/** Adds 3D buildings (GlobalBuildingAtlas tiles shipped with the app) and the monorail line. */
export function addBaseLayers(map: MLMap, data: AppData) {
  const before = firstSymbolId(map);
  const origin = window.location.origin;
  if (map.getLayer('building')) map.setLayoutProperty('building', 'visibility', 'none');
  // Road-shield layers filter on a numeric field that is null for most Cairo roads (console noise); not needed here.
  for (const l of map.getStyle().layers) if (/shield/.test(l.id)) map.removeLayer(l.id);
  // Lighter, cleaner map: fewer labels (keep towns, cities and major roads)
  for (const id of ['highway-name-path', 'highway-name-minor', 'label_other', 'label_village', 'label_state', 'waterway_line_label', 'water_name_point_label', 'water_name_line_label', 'airport', 'label_country_1', 'label_country_2', 'label_country_3', 'aeroway-taxiway', 'aeroway-runway', 'aeroway-runway-casing', 'boundary_3', 'boundary_disputed'])
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none');
  map.addSource('rh-buildings', {
    type: 'vector',
    tiles: [`${origin}${import.meta.env.BASE_URL}tiles/buildings/{z}/{x}/{y}.pbf`],
    minzoom: 12,
    maxzoom: 14,
    bounds: BUILDING_BOUNDS,
    attribution: 'Buildings: GlobalBuildingAtlas (TUM), heights estimated',
  });
  map.addLayer(
    {
      id: 'rh-buildings-3d',
      type: 'fill-extrusion',
      source: 'rh-buildings',
      'source-layer': 'buildings',
      minzoom: 13,
      paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'h'], 3], 3, '#dfe6ee', 15, '#c9d5e1', 40, '#a9bccf'],
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 14.2, ['coalesce', ['get', 'h'], 3]],
        'fill-extrusion-opacity': 0.82,
      },
    },
    before,
  );

  map.addSource('rh-monorail', {
    type: 'geojson',
    data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: data.monorail.coords } },
  });
  map.addLayer({ id: 'rh-monorail-casing', type: 'line', source: 'rh-monorail', paint: { 'line-color': '#ffffff', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 4, 15, 9] }, layout: { 'line-cap': 'round', 'line-join': 'round' } }, before);
  map.addLayer({ id: 'rh-monorail', type: 'line', source: 'rh-monorail', paint: { 'line-color': '#102A43', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 2, 15, 5] }, layout: { 'line-cap': 'round', 'line-join': 'round' } }, before);
  map.addLayer({ id: 'rh-monorail-dash', type: 'line', source: 'rh-monorail', paint: { 'line-color': '#16B8A6', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.8, 15, 2], 'line-dasharray': [2, 3] } }, before);

  map.addSource('rh-stations', {
    type: 'geojson',
    data: {
      type: 'FeatureCollection',
      features: data.stations.map((s) => ({ type: 'Feature', properties: { name: s.name }, geometry: { type: 'Point', coordinates: s.lngLat } })),
    },
  });
  map.addLayer({
    id: 'rh-stations',
    type: 'circle',
    source: 'rh-stations',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 3, 15, 7],
      'circle-color': '#ffffff',
      'circle-stroke-color': '#102A43',
      'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 9, 1.5, 15, 3],
    },
  });
}

export function createMap(container: HTMLElement, opts: { interactive?: boolean } = {}) {
  ensureRtl();
  const map = new maplibregl.Map({
    container,
    style: STYLE_URL as string | StyleSpecification,
    bounds: CORRIDOR_BOUNDS,
    fitBoundsOptions: { padding: 30 },
    attributionControl: { compact: true },
    interactive: opts.interactive ?? true,
    maxPitch: 65,
    dragRotate: true,
    pitchWithRotate: true,
    fadeDuration: 150,
  });
  map.on('error', (e) => {
    // tile/network hiccups are expected offline; keep the console clean
    const msg = (e as { error?: Error }).error?.message ?? '';
    if (msg.includes('Failed to fetch') || msg.includes('AbortError')) return;
    console.warn('map:', msg);
  });
  return map;
}
