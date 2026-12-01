import { useLocale } from '../i18n/LocaleProvider';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Hand, LocateFixed } from 'lucide-react';
import L from 'leaflet';
import { UserLocation } from '../services/liveForecast';
import { addOfflineCoastline, STREET_MAP } from '../services/mapBackgrounds';
import { useMapTouch } from '../services/useMapTouch';
import { INITIAL_OCEAN_GRID } from '../data/mockOceanGrid';
import { RouteOptimizationService, SafetyModelService } from '../services/aiModelsService';
import { staysOffMappedLand } from '../services/coastlineRoute';
import type { MultiPolygon, Polygon } from 'geojson';
import { cellBounds, drawSampleRoute } from '../services/mumbaiGridMap';
import type { OceanGridCell } from '../types/marine';
import { GridCellPicker, SampleRouteStatus } from './SampleGridControls';

interface LiveLocationMapProps {
  location: UserLocation;
  marinePoint: { latitude: number; longitude: number } | null;
  locationLabel?: string;
  showMumbaiStreetMap: boolean;
  isOffline: boolean;
  routeWeather: 'available' | 'rough' | 'unavailable';
  onUseLocation: () => void;
  locating: boolean;
}

const MUMBAI_VIEW = L.latLngBounds([18.92, 72.82], [19.05, 72.90]);
INITIAL_OCEAN_GRID.forEach((cell) => MUMBAI_VIEW.extend(cellBounds(cell)));
const MUMBAI_AREA = MUMBAI_VIEW.pad(0.3);

export function LiveLocationMap({
  location, marinePoint, locationLabel, showMumbaiStreetMap, isOffline, routeWeather, onUseLocation, locating,
}: LiveLocationMapProps) {
  const { tr } = useLocale();
  const markerLabel = locationLabel ?? tr("Your location");
  const container = useRef<HTMLDivElement>(null);
  const activeMap = useRef<L.Map | null>(null);
  const center = useRef<(() => void) | null>(null);
  const [coastlineError, setCoastlineError] = useState(false);
  const [coastline, setCoastline] = useState<MultiPolygon | Polygon | null>(null);
  const [streetStatus, setStreetStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const { map, setMap, moveMap, toggleMoveMap } = useMapTouch();
  const [chosenCell, setChosenCell] = useState<OceanGridCell | null>(null);
  const showMumbaiGrid = showMumbaiStreetMap || MUMBAI_AREA.contains([location.latitude, location.longitude]);
  const selectedCell = showMumbaiGrid ? chosenCell : null;
  const decision = useMemo(() => {
    if (!selectedCell || showMumbaiStreetMap) return null;
    const status = SafetyModelService.evaluateSafety(selectedCell).status;
    const caution = status === 'MODERATE';
    if (status === 'UNSAFE') return { path: null, caution, rationale: tr("Departure blocked in this scenario") };
    if (location.accuracy > 500) return { path: null, caution, rationale: tr("Update your location for a more accurate route start.") };
    if (routeWeather === 'rough') return { path: null, caution, rationale: tr("The model shows elevated wind or waves. Check official local warnings.") };
    if (routeWeather !== 'available') return { path: null, caution, rationale: tr("A recent local wind and wave forecast is required.") };
    if (!coastline) return { path: null, caution, rationale: tr("Coastline unavailable") };
    const path = RouteOptimizationService.calculateLocationRoute([location.latitude, location.longitude], selectedCell,
      (points) => staysOffMappedLand(points, coastline), tr);
    return { path, caution, rationale: path ? '' : tr("No sample water route avoids the mapped land and hazards.") };
  }, [selectedCell, showMumbaiStreetMap, location, routeWeather, coastline, tr]);
  const route = decision?.path;
  const caution = decision?.caution ?? false;
  const marineLat = marinePoint?.latitude;
  const marineLon = marinePoint?.longitude;

  useEffect(() => {
    if (!container.current) return;
    const point: L.LatLngTuple = [location.latitude, location.longitude];
    const useStreetTiles = showMumbaiStreetMap && !isOffline;
    const map = L.map(container.current, { minZoom: 2, maxZoom: useStreetTiles ? 19 : 13, scrollWheelZoom: false, zoomControl: false, zoomSnap: 0.5 })
      .setView(point, 9);
    activeMap.current = map;
    setMap(map);
    map.attributionControl?.setPrefix(false);
    L.control.zoom({ zoomInTitle: tr("Zoom in"), zoomOutTitle: tr("Zoom out") }).addTo(map);
    setCoastlineError(false);
    setStreetStatus('loading');
    // The location view uses only the local coastline. Street tiles show the public Mumbai map.
    const pane = map.createPane('coastline');
    pane.style.zIndex = '180';
    map.createPane('sample-route').style.zIndex = '410';
    const removeBackground = addOfflineCoastline(map, () => setCoastlineError(true), 'coastline', tr, setCoastline);
    if (useStreetTiles) {
      const tiles = L.tileLayer(STREET_MAP.url, {
        maxZoom: STREET_MAP.maxZoom,
        attribution: STREET_MAP.attribution,
        referrerPolicy: 'strict-origin-when-cross-origin',
      });
      let loaded = 0;
      tiles.on('loading', () => { loaded = 0; setStreetStatus('loading'); });
      tiles.on('tileload', () => { loaded++; });
      tiles.on('load', () => setStreetStatus(loaded ? 'ready' : 'unavailable'));
      tiles.addTo(map);
    }

    const accuracy = L.circle(point, {
      radius: location.accuracy,
      color: '#2563eb',
      fillOpacity: 0.12,
      weight: 1,
      interactive: false,
    }).addTo(map);
    L.circleMarker(point, { radius: 7, color: '#fff', weight: 2, fillColor: '#2563eb', fillOpacity: 1 })
      .bindTooltip(markerLabel).addTo(map);
    const bounds = accuracy.getBounds();
    if (showMumbaiGrid) bounds.extend(MUMBAI_VIEW);
    if (marineLat !== undefined && marineLon !== undefined) {
      const forecastPoint: L.LatLngTuple = [marineLat, marineLon];
      L.circleMarker(forecastPoint, { radius: 6, color: '#fff', weight: 2, fillColor: '#0f766e', fillOpacity: 1 })
        .bindTooltip(tr("Marine forecast point")).addTo(map);
      bounds.extend(forecastPoint);
    }
    const fit = () => map.fitBounds(bounds, { padding: [26, 26], maxZoom: showMumbaiStreetMap ? 11 : 10, animate: false });
    center.current = fit;
    fit();
    let firstResize = true;
    const observer = new ResizeObserver(() => {
      map.invalidateSize({ pan: false });
      if (firstResize) { firstResize = false; fit(); }
    });
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      center.current = null;
      activeMap.current = null;
      removeBackground();
      map.remove();
    };
  }, [location, markerLabel, tr, marineLat, marineLon, showMumbaiStreetMap, showMumbaiGrid, isOffline, setMap]);

  useEffect(() => {
    if (!map || map !== activeMap.current || !showMumbaiGrid) return;
    const layer = L.layerGroup().addTo(map);
    INITIAL_OCEAN_GRID.forEach((cell) => {
      const selected = selectedCell === cell;
      const color = selected ? '#0369a1' : '#6d28d9';
      const select = () => setChosenCell(cell);
      L.rectangle(cellBounds(cell), {
        className: 'marine-grid-cell',
        color, weight: selected ? 3 : 2, fillOpacity: selected ? 0.32 : 0.18,
      }).on('click', select).addTo(layer);
      const label = document.createElement('span');
      label.textContent = cell.cellId;
      const marker = L.marker([cell.lat, cell.lon], {
        icon: L.divIcon({ className: 'live-grid-label', html: label, iconSize: [27, 24], iconAnchor: [14, 12] }),
        title: tr("Cell {0}", cell.cellId), zIndexOffset: selected ? 100 : 0,
      }).on('click', select).addTo(layer);
      const target = marker.getElement();
      target?.setAttribute('aria-label', tr("Cell {0}", cell.cellId));
      target?.setAttribute('aria-pressed', String(selected));
      target?.setAttribute('data-live-cell', cell.cellId);
      target?.addEventListener('keydown', (event) => {
        if (event.key === ' ') { event.preventDefault(); select(); }
      });
    });
    if (route) {
      drawSampleRoute(layer, route, caution);
      const bounds = L.latLngBounds(route.waypoints);
      const start = map.latLngToContainerPoint(bounds.getSouthWest());
      const end = map.latLngToContainerPoint(bounds.getNorthEast());
      if (!map.getBounds().contains(bounds) || start.distanceTo(end) < 80) {
        map.fitBounds(bounds, { paddingTopLeft: [28, 90], paddingBottomRight: [44, 40], maxZoom: 12, animate: false });
      }
    }
    return () => { layer.remove(); };
  }, [map, showMumbaiGrid, selectedCell, route, caution, tr]);

  const background = showMumbaiStreetMap && !isOffline
    ? streetStatus === 'ready' ? tr("Street map") : streetStatus === 'loading' ? tr("Loading street map…") : tr("Coastline fallback")
    : isOffline ? tr("Offline coastline") : tr("Local coastline");

  return (
    <div>
      {showMumbaiGrid && (
        <div className="mb-2.5">
          <GridCellPicker cells={INITIAL_OCEAN_GRID} selected={selectedCell?.cellId} onSelect={setChosenCell} />
        </div>
      )}
      <div className="relative">
        <div ref={container} aria-label={tr("Location and marine forecast point")} className="ocean-map map-height relative z-0 w-full rounded-xl md:min-h-[26rem]" />
        <div className="absolute right-2 top-2 z-10 flex max-w-[calc(100%-4.25rem)] flex-wrap justify-end gap-1.5">
          <button type="button" onClick={toggleMoveMap} aria-pressed={moveMap}
            className="map-drag-toggle touch-target hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 shadow-sm aria-pressed:bg-sky-700 aria-pressed:text-white">
            <Hand className="h-4 w-4 shrink-0" /> {tr("Move map")}
          </button>
          <button type="button" onClick={() => center.current?.()}
            className="touch-target inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 shadow-sm">
            <LocateFixed className="h-4 w-4 shrink-0" /> {tr("Recenter")}</button>
        </div>
      </div>
      {selectedCell && showMumbaiStreetMap && (
        <div role="status" className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          <p>{tr("Use your device location to start a sample route.")}</p>
          <button type="button" onClick={onUseLocation} disabled={locating || isOffline}
            className="touch-target rounded-lg border border-sky-300 px-2.5 py-1.5 font-bold dark:border-sky-800">
            {locating ? tr("Finding location…") : tr("Use my location")}
          </button>
        </div>
      )}
      {selectedCell && decision && (
        <div className="mt-2 overflow-hidden rounded-lg">
          <SampleRouteStatus cellId={selectedCell.cellId} route={decision} />
          {route && <p className="px-3 pt-1.5 text-xs">{tr("Sample route from your location. Use official nautical charts and warnings.")}</p>}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
        <span><span className="text-blue-600 dark:text-blue-400" aria-hidden="true">●</span> {markerLabel}</span>
        {marinePoint && <span><span className="text-teal-700 dark:text-teal-400" aria-hidden="true">●</span> {tr("Ocean model point")}</span>}
        <span className="sm:ml-auto" role="status">{coastlineError && streetStatus !== 'ready' ? tr("Coastline unavailable") : background}</span>
      </div>
    </div>
  );
}
