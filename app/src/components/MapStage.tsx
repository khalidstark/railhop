import { useEffect, useRef, useState } from 'react';
import maplibregl, { type GeoJSONSource, type Map as MLMap } from 'maplibre-gl';
import { useNavigate } from 'react-router';
import { api } from '../api';
import { addBaseLayers, createMap, labelLanguage } from '../lib/basemap';
import { CBD_ID, GIU_ID } from '../lib/data';
import { along, bbox, sliceTo, type LngLat } from '../lib/geo';
import { useMapScene } from '../state/mapScene';
import { useUI } from '../state/ui';
import { useSim } from '../state/useSim';
import { planCbdToGiu } from '../sim/planner';
import type { PointState } from '../sim/types';

const BIKE_SVG =
  '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6h2l3 11.5M5.5 17.5 9 9h7l-4 8.5"/></svg>';

const pinColor = (s: PointState) => (s.available === 0 ? '#9AA9B6' : '#16B8A6');

/** The pilot corridor (Stadium → CBD) for the opening overview. */
const CORRIDOR: [[number, number], [number, number]] = [
  [31.31, 29.99],
  [31.78, 30.075],
];
let introDone = false;

const empty = { type: 'FeatureCollection' as const, features: [] as GeoJSON.Feature[] };
const line = (coords: LngLat[], props: Record<string, unknown> = {}): GeoJSON.Feature => ({ type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: coords } });

function reduced() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** One persistent MapLibre map behind every passenger screen; screens set the "scene". */
export function MapStage() {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const markers = useRef<Record<string, { m: maplibregl.Marker; el: HTMLDivElement; last: string }>>({});
  const youMarker = useRef<maplibregl.Marker | null>(null);
  const bikeMarker = useRef<maplibregl.Marker | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const scene = useMapScene((s) => s.scene);
  const selectedPoint = useMapScene((s) => s.selectedPoint);
  const lang = useUI((s) => s.lang);
  const snap = useSim(1000);
  const nav = useNavigate();
  const lastSceneKey = useRef('');
  const rideCam = useRef<{ padding: maplibregl.PaddingOptions } | null>(null);
  const introTimer = useRef<number | null>(null);

  // init
  useEffect(() => {
    if (!ref.current || mapRef.current) return;
    const map = createMap(ref.current);
    mapRef.current = map;
    if (import.meta.env.DEV) (window as unknown as { __rhMap: MLMap }).__rhMap = map;
    map.on('load', () => {
      addBaseLayers(map, api.data);
      map.addSource('rh-routes', { type: 'geojson', data: empty });
      map.addSource('rh-closure', { type: 'geojson', data: empty });
      map.addSource('rh-progress', { type: 'geojson', data: empty });
      map.addLayer({ id: 'rh-route-casing', type: 'line', source: 'rh-routes', filter: ['==', ['get', 'sel'], true], paint: { 'line-color': '#ffffff', 'line-width': 10, 'line-opacity': 0.95 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
      const routePaint = {
        'line-color': ['match', ['get', 'mode'], 'walk', '#102A43', 'bike', '#16B8A6', 'car', '#4C85E8', 'old', '#9AA9B6', 'preview', '#16B8A6', '#16B8A6'],
        'line-width': ['case', ['==', ['get', 'sel'], true], 6, 3],
        'line-opacity': ['case', ['==', ['get', 'sel'], true], 1, 0.55],
      } as const;
      map.addLayer({ id: 'rh-route', type: 'line', source: 'rh-routes', filter: ['!', ['in', ['get', 'mode'], ['literal', ['walk', 'old', 'preview']]]], paint: routePaint as never, layout: { 'line-cap': 'round', 'line-join': 'round' } });
      map.addLayer({ id: 'rh-route-dashed', type: 'line', source: 'rh-routes', filter: ['in', ['get', 'mode'], ['literal', ['walk', 'old', 'preview']]], paint: { ...(routePaint as object), 'line-dasharray': [0.8, 1.6] } as never, layout: { 'line-join': 'round' } });
      map.addLayer({ id: 'rh-closure', type: 'line', source: 'rh-closure', paint: { 'line-color': '#D64545', 'line-width': 7, 'line-opacity': 0.9 }, layout: { 'line-cap': 'round' } });
      map.addLayer({ id: 'rh-closure-x', type: 'line', source: 'rh-closure', paint: { 'line-color': '#ffffff', 'line-width': 2, 'line-dasharray': [1, 2] } });
      map.addLayer({ id: 'rh-progress', type: 'line', source: 'rh-progress', paint: { 'line-color': '#0E8F81', 'line-width': 7 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
      labelLanguage(map, useUI.getState().lang);
      setLoaded(true);
    });
    map.on('zoom', () => setZoomed(map.getZoom() >= 12.2));
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (loaded && mapRef.current) labelLanguage(mapRef.current, lang);
  }, [lang, loaded]);

  // point markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    const showAll = scene.kind === 'home' || scene.kind === 'point';
    const keep = new Set<string>(showAll ? api.data.points.map((p) => p.id) : scene.kind === 'mission' ? [GIU_ID, CBD_ID] : [CBD_ID, GIU_ID]);
    for (const p of api.data.points) {
      const st = snap.points[p.id];
      const sel = (scene.kind === 'point' && scene.id === p.id) || selectedPoint === p.id;
      const small = !zoomed && !sel && p.id !== CBD_ID && p.id !== GIU_ID;
      const key = `${st.available}|${st.status}|${sel}|${small}`;
      let rec = markers.current[p.id];
      if (!keep.has(p.id)) {
        if (rec) rec.el.style.display = 'none';
        continue;
      }
      if (!rec) {
        const el = document.createElement('div');
        el.className = 'rh-marker';
        el.setAttribute('role', 'button');
        el.setAttribute('tabindex', '0');
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          nav(`/point/${p.id}`);
        });
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') nav(`/point/${p.id}`);
        });
        const m = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(p.lngLat).addTo(map);
        rec = markers.current[p.id] = { m, el, last: '' };
      }
      rec.el.style.display = '';
      if (rec.last !== key) {
        if (!p.pilot) {
          // not in the pilot yet: a small grey "coming soon" dot
          rec.el.innerHTML = '<div class="rh-soon"></div>';
          rec.el.setAttribute('aria-label', `${p.station}: coming soon`);
          rec.el.title = 'Coming soon';
          rec.el.style.zIndex = '0';
          rec.last = key;
          continue;
        }
        const changed = rec.last && rec.last.split('|')[0] !== String(st.available);
        rec.el.innerHTML = `<div class="rh-pin ${small ? 'small' : ''} ${sel ? 'sel' : ''} ${changed ? 'rh-flash' : ''} ${p.id === CBD_ID ? 'rh-pulse' : ''}" style="--pin:${pinColor(st)}"><span class="dot">${BIKE_SVG}</span><span class="n tnum">${st.available}</span></div>`;
        rec.el.setAttribute('aria-label', `${p.station} ${p.kind}: ${st.available} bikes available (simulated)`);
        rec.el.style.zIndex = sel ? '5' : p.id === CBD_ID || p.id === GIU_ID ? '3' : '1';
        rec.last = key;
      }
    }
  }, [snap, loaded, scene, zoomed, selectedPoint, nav]);

  // "you are here" (demo start at CBD station; no GPS)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    if (!youMarker.current) {
      const el = document.createElement('div');
      el.innerHTML = '<div style="position:relative;width:18px;height:18px;color:#4C85E8" class="pulse-ring"><div style="position:absolute;inset:0;border-radius:999px;background:#4C85E8;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.3)"></div></div>';
      el.setAttribute('aria-label', 'Demo start: CBD monorail station');
      const st = api.data.stations.find((s) => s.id === 'S132')!;
      youMarker.current = new maplibregl.Marker({ element: el }).setLngLat(st.lngLat).addTo(map);
    }
    youMarker.current.getElement().style.display = scene.kind === 'ride' ? 'none' : '';
  }, [loaded, scene.kind]);

  // scene geometry + camera
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    const routes = map.getSource('rh-routes') as GeoJSONSource;
    const closure = map.getSource('rh-closure') as GeoJSONSource;
    const progress = map.getSource('rh-progress') as GeoJSONSource;
    const d = api.data;
    const sceneKey = JSON.stringify({ k: scene.kind, id: 'id' in scene ? scene.id : '', c: snap.conditions, t: 'tripId' in scene ? scene.tripId : '' });
    const first = sceneKey !== lastSceneKey.current;
    lastSceneKey.current = sceneKey;
    const dur = reduced() ? 0 : 1400;
    const H = map.getContainer().clientHeight || window.innerHeight;
    const Wd = map.getContainer().clientWidth || window.innerWidth;
    const desk = Wd >= 768;
    const side = Wd >= 1280 ? 600 : 580;
    const rtl = useUI.getState().lang === 'ar';
    /** Phone: content sheet at the bottom. Desktop: content panel at the start side. */
    const pad = (top: number, bottomFrac: number, sidePad: number) =>
      desk
        ? { top: 70, bottom: 60, left: rtl ? 60 : side + 20, right: rtl ? side + 20 : 60 }
        : { top, bottom: Math.round(H * bottomFrac), left: sidePad, right: sidePad };

    if (first && introTimer.current && scene.kind !== 'home') {
      clearTimeout(introTimer.current);
      introTimer.current = null;
    }
    if (scene.kind !== 'ride' && bikeMarker.current) {
      bikeMarker.current.remove();
      bikeMarker.current = null;
    }

    if (scene.kind === 'home') {
      routes.setData({ type: 'FeatureCollection', features: [line(d.routes['CBD-GIU-bike'].coords, { mode: 'preview', sel: false })] });
      closure.setData(empty);
      progress.setData(empty);
      if (first) {
        const b = bbox([...d.routes['CBD-GIU-bike'].coords, d.pointById[CBD_ID].lngLat, d.pointById[GIU_ID].lngLat]);
        const toTrip = (duration: number) => map.fitBounds(b, { padding: pad(190, 0.46, 40), pitch: 50, bearing: -18, duration, maxZoom: 15.4 });
        if (!introDone && !reduced()) {
          // first visit: show the whole pilot along the line, then glide to the demo trip
          introDone = true;
          map.fitBounds(CORRIDOR, { padding: pad(190, 0.46, 24), pitch: 20, bearing: 0, duration: 0 });
          introTimer.current = window.setTimeout(() => toTrip(3200), 2600);
        } else toTrip(dur);
      }
    } else if (scene.kind === 'routes') {
      const opts = planCbdToGiu(d, snap);
      const feats: GeoJSON.Feature[] = [];
      for (const o of opts) {
        if (!o.available && o.id === 'bike') feats.push(line(o.route.coords, { mode: 'old', sel: false }));
        else feats.push(line(o.route.coords, { mode: o.id, sel: o.id === scene.selected }));
      }
      // draw selected last
      feats.sort((a, b) => Number(a.properties!.sel) - Number(b.properties!.sel));
      if (snap.conditions.closure) feats.unshift(line(d.routes['CBD-GIU-bike'].coords, { mode: 'old', sel: false }));
      routes.setData({ type: 'FeatureCollection', features: feats });
      closure.setData(snap.conditions.closure ? { type: 'FeatureCollection', features: [line(d.routes['CBD-GIU-closure'].coords)] } : empty);
      progress.setData(empty);
      if (first) {
        const b = bbox([...d.routes['CBD-GIU-bike'].coords, ...d.routes['CBD-GIU-bike-detour'].coords]);
        map.fitBounds(b, { padding: pad(80, 0.575, 36), pitch: 35, bearing: 0, duration: dur, maxZoom: 15.5 });
      }
    } else if (scene.kind === 'point') {
      routes.setData(empty);
      closure.setData(empty);
      progress.setData(empty);
      const p = d.pointById[scene.id];
      if (first && p) map.easeTo({ center: p.lngLat, zoom: 16, pitch: 55, bearing: 25, duration: dur, padding: pad(60, 0.6, 0) });
    } else if (scene.kind === 'mission') {
      const m = snap.missions.find((x) => x.id === scene.missionId);
      if (m) {
        const r = d.routes[m.routeId];
        routes.setData({ type: 'FeatureCollection', features: [line(r.coords, { mode: 'bike', sel: true })] });
        closure.setData(empty);
        progress.setData(empty);
        if (first) map.fitBounds(bbox(r.coords), { padding: pad(80, 0.56, 40), pitch: 35, bearing: 0, duration: dur });
      }
    } else if (scene.kind === 'ride') {
      const trip = snap.trips.find((t) => t.id === scene.tripId);
      if (!trip) return;
      const r = d.routes[trip.routeId];
      if (first) {
        routes.setData({ type: 'FeatureCollection', features: [line(r.coords, { mode: 'bike', sel: false })] });
        closure.setData(snap.conditions.closure ? { type: 'FeatureCollection', features: [line(d.routes['CBD-GIU-closure'].coords)] } : empty);
        rideCam.current = { padding: desk ? pad(0, 0, 0) : { top: 200, bottom: Math.round(H * 0.28), left: 0, right: 0 } };
      }
    }
  }, [scene, snap, loaded]);

  // Ride: smooth follow camera + bike marker driven every frame from the demo clock
  const rideTripId = scene.kind === 'ride' ? scene.tripId : null;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded || !rideTripId) return;
    const trip = api.snapshot().trips.find((t) => t.id === rideTripId);
    if (!trip) return;
    const r = api.data.routes[trip.routeId];
    const total = r.lengthM;
    const progress = map.getSource('rh-progress') as GeoJSONSource;
    const el = document.createElement('div');
    el.innerHTML = `<div class="rh-ride-dot"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6h2l3 11.5M5.5 17.5 9 9h7l-4 8.5"/></svg></div>`;
    el.setAttribute('aria-label', 'Your bike');
    const startPos = along(r.coords, r.cum, 0);
    const marker = new maplibregl.Marker({ element: el }).setLngLat(startPos.p).addTo(map);
    bikeMarker.current = marker;
    let bearing = startPos.bearing;
    let raf = 0;
    let frame = 0;
    const red = reduced();
    map.jumpTo({ center: startPos.p, zoom: 16.4, pitch: 60, bearing, padding: rideCam.current?.padding });
    const tick = () => {
      const dist = Math.min(total, ((api.now() - trip.startedAt) / 1000) * (15 / 3.6));
      // look a little ahead so the camera turns before the corner
      const pos = along(r.coords, r.cum, dist);
      const ahead = along(r.coords, r.cum, Math.min(total, dist + 60));
      const target = dist < total - 5 ? ahead.bearing : bearing;
      let diff = ((target - bearing + 540) % 360) - 180;
      bearing = (bearing + diff * 0.04 + 360) % 360;
      marker.setLngLat(pos.p);
      if (!red && !map.isMoving()) map.jumpTo({ center: pos.p, bearing });
      if (frame++ % 6 === 0) progress.setData({ type: 'FeatureCollection', features: [line(sliceTo(r.coords, r.cum, dist))] });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      marker.remove();
      bikeMarker.current = null;
      progress.setData(empty);
    };
  }, [rideTripId, loaded]);

  return (
    <div className="absolute inset-0" dir="ltr">
      <div ref={ref} className="h-full w-full" data-coach="map" aria-label="Map of the East Nile Monorail corridor with RAILHOP bike points" role="region" />
      {!loaded && (
        <div className="absolute inset-0 grid place-items-center bg-cloud">
          <div className="flex flex-col items-center gap-3">
            <div className="skeleton h-3 w-40" />
            <div className="skeleton h-3 w-28" />
          </div>
        </div>
      )}
    </div>
  );
}
