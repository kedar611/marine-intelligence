import { useLocale } from '../i18n/LocaleProvider';
import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  OceanGridCell,
  OptimizedRoute,
  VesselTrack,
} from '../types/marine';
import {
  SHIPPING_LANE_POLYGON,
  RESTRICTED_ZONE_POLYGON,
  HARBOR_START_LOCATION
} from '../data/mockOceanGrid';
import { RotateCcw, Globe2, Hand, Route } from 'lucide-react';
import { PFZModelService, SafetyModelService } from '../services/aiModelsService';
import { addOfflineCoastline, STREET_MAP } from '../services/mapBackgrounds';
import { useMapTouch } from '../services/useMapTouch';
import type { Translate } from '../i18n/messages';

interface OceanMapProps {
  gridCells: OceanGridCell[];
  selectedCell: OceanGridCell;
  onSelectCell: (cell: OceanGridCell) => void;
  sampleRoute?: { path: OptimizedRoute | null; caution: boolean; rationale: string };
  vessels: VesselTrack[];
  initialLayer?: MapLayer;
  isOffline?: boolean;
  isSosActive?: boolean;
  isInsideDeviceFrame?: boolean;
}

type BasemapType = 'street' | 'satellite' | 'ocean_bathy';
type MapLayer = 'pfz' | 'safety' | 'sst' | 'waves';

const DEMO_BOUNDS = L.latLngBounds([
  [HARBOR_START_LOCATION.lat, HARBOR_START_LOCATION.lon],
  ...SHIPPING_LANE_POLYGON,
  ...RESTRICTED_ZONE_POLYGON,
]);

const MAP_FIT = { paddingTopLeft: L.point(20, 24), paddingBottomRight: L.point(48, 24), maxZoom: 10, animate: false };

function cellBounds({ lat, lon }: OceanGridCell) {
  const halfCell = 0.05;
  return L.latLngBounds([lat - halfCell, lon - halfCell], [lat + halfCell, lon + halfCell]);
}

function overviewBounds(cells: OceanGridCell[]) {
  const bounds = L.latLngBounds(DEMO_BOUNDS.getSouthWest(), DEMO_BOUNDS.getNorthEast());
  cells.forEach((cell) => bounds.extend(cellBounds(cell)));
  return bounds;
}

const LEGENDS: Record<MapLayer, Array<[string, string]>> = {
  pfz: [['#10b981', 'High PFZ'], ['#f59e0b', 'Moderate'], ['#64748b', 'Low'], ['#ef4444', 'Restricted']],
  safety: [['#10b981', 'Safe'], ['#f59e0b', 'Caution'], ['#ef4444', 'Unsafe']],
  sst: [['#10b981', '≤ 29°C'], ['#f97316', '> 29°C']],
  waves: [['#0284c7', '≤ 1.2 m'], ['#f59e0b', '1.2–2.0 m'], ['#ef4444', '> 2.0 m']],
};

const BASEMAP_TILES: Record<BasemapType, { url: string; attribution: string; maxZoom: number }> = {
  street: STREET_MAP,
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri, Maxar, Earthstar Geographics',
    maxZoom: 18,
  },
  ocean_bathy: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri, GEBCO, NOAA, National Geographic',
    maxZoom: 16,
  },
};

function cellAppearance(cell: OceanGridCell, layer: MapLayer, tr: Translate) {
  switch (layer) {
    case 'pfz': {
      const pfz = PFZModelService.evaluatePFZ(cell);
      if (cell.restrictedZone) return { color: '#ef4444', label: tr("Restricted") };
      const color = pfz.category === 'HIGH' ? '#10b981' : pfz.category === 'MODERATE' ? '#f59e0b' : '#64748b';
      return { color, label: tr("PFZ: {0}%", pfz.suitabilityScore) };
    }
    case 'safety': {
      const { status } = SafetyModelService.evaluateSafety(cell);
      const color = status === 'UNSAFE' ? '#ef4444' : status === 'MODERATE' ? '#f59e0b' : '#10b981';
      return { color, label: tr(status) };
    }
    case 'sst':
      return { color: cell.sst <= 29 ? '#10b981' : '#f97316', label: tr("SST: {0}°C", cell.sst) };
    case 'waves': {
      const color = cell.waveHeight > 2 ? '#ef4444' : cell.waveHeight > 1.2 ? '#f59e0b' : '#0284c7';
      return { color, label: tr("{0} m", cell.waveHeight) };
    }
  }
}

export const InteractiveOceanMap: React.FC<OceanMapProps> = ({
  gridCells,
  selectedCell,
  onSelectCell,
  sampleRoute,
  vessels,
  initialLayer = 'pfz',
  isOffline = false,
  isSosActive = false,
  isInsideDeviceFrame = false,
}) => {
  const { tr } = useLocale();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const gridCellsRef = useRef(gridCells);

  const [basemap, setBasemap] = useState<BasemapType>('street');
  const [mapLayer, setMapLayer] = useState<MapLayer>(initialLayer);
  const [showShippingLanes, setShowShippingLanes] = useState(true);
  const [showRestrictedZones, setShowRestrictedZones] = useState(true);
  const [showVessels, setShowVessels] = useState(true);
  const [showBasemapMenu, setShowBasemapMenu] = useState(false);
  const [coastlineError, setCoastlineError] = useState(false);
  const [tileError, setTileError] = useState(false);
  const { setMap, moveMap, toggleMoveMap } = useMapTouch();
  const showRoutes = sampleRoute !== undefined;
  const recommendedRoute = sampleRoute?.path;
  const routeColor = sampleRoute?.caution ? '#b45309' : '#047857';

  // Initialize Leaflet Map
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;
    const map = L.map(container, { minZoom: 6, maxZoom: 19, zoomControl: false, zoomSnap: 0.5 });
    map.createPane('coastline').style.zIndex = '180';
    map.createPane('sample-route').style.zIndex = '410';
    setMap(map);
    map.attributionControl?.setPrefix(false);
    mapInstanceRef.current = map;
    markersLayerRef.current = L.layerGroup().addTo(map);
    map.fitBounds(overviewBounds(gridCellsRef.current), MAP_FIT);

    return () => {
      map.remove();
      markersLayerRef.current = null;
      mapInstanceRef.current = null;
    };
  }, [setMap]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    setCoastlineError(false);
    return addOfflineCoastline(map, () => setCoastlineError(true), 'coastline', tr);
  }, [tr]);

  // Draw online tiles above the bundled coastline.
  useEffect(() => {
    const map = mapInstanceRef.current;
    setTileError(false);
    if (!map || isOffline) return;
    const tileCfg = BASEMAP_TILES[basemap];
    const tiles = L.tileLayer(tileCfg.url, {
      maxNativeZoom: tileCfg.maxZoom,
      maxZoom: 19,
      referrerPolicy: 'strict-origin-when-cross-origin',
      attribution: tileCfg.attribution,
    });
    tiles.on('tileerror', () => setTileError(true));
    tiles.addTo(map);
    return () => { tiles.remove(); };
  }, [basemap, isOffline]);

  useEffect(() => {
    gridCellsRef.current = gridCells;
  }, [gridCells]);

  // Render Overlays (Grid Cells, Polygons, Safe Routes, Vessels, SOS Beacon)
  useEffect(() => {
    if (!mapInstanceRef.current || !markersLayerRef.current) return;
    const focusedCell = mapContainerRef.current?.contains(document.activeElement)
      ? (document.activeElement as HTMLElement).dataset.oceanCell
      : undefined;
    markersLayerRef.current.clearLayers();

    // 1. Shipping Corridor Polygon
    if (showShippingLanes) {
      const shippingPoly = L.polygon(SHIPPING_LANE_POLYGON, {
        color: '#f59e0b',
        weight: 2,
        dashArray: '6, 6',
        fillColor: '#f59e0b',
        fillOpacity: 0.18,
      });
      shippingPoly.bindTooltip(tr("Demo shipping corridor"), {
        direction: 'center',
        className: 'bg-amber-950 text-amber-200 text-xs px-2 py-1 rounded-lg border border-amber-500 font-bold',
        permanent: false,
      });
      markersLayerRef.current.addLayer(shippingPoly);
    }

    // 2. Naval Restricted Zone Polygon
    if (showRestrictedZones) {
      const restrictedPoly = L.polygon(RESTRICTED_ZONE_POLYGON, {
        color: '#ef4444',
        weight: 2,
        dashArray: '6, 6',
        fillColor: '#ef4444',
        fillOpacity: 0.25,
      });
      restrictedPoly.bindTooltip(tr("Demo restricted zone"), {
        direction: 'center',
        className: 'bg-red-950 text-red-200 text-xs px-2 py-1 rounded-lg border border-red-500 font-bold',
        permanent: false,
      });
      markersLayerRef.current.addLayer(restrictedPoly);
    }

    // 3. Recommended Navigation Safe Route
    if (recommendedRoute && recommendedRoute.waypoints.length > 0) {
      const routeCoords = recommendedRoute.waypoints;
      const routeOptions = { pane: 'sample-route', interactive: false, lineCap: 'round' } as const;
      markersLayerRef.current.addLayer(L.polyline(routeCoords, { ...routeOptions, color: '#fff', weight: 7 }));
      const routeLine = L.polyline(routeCoords, {
        ...routeOptions, className: 'sample-route-line', color: routeColor, weight: 4, dashArray: '8, 6',
      });
      markersLayerRef.current.addLayer(routeLine);

      // Route Waypoint Dots
      routeCoords.forEach(([lat, lon], idx) => {
        const isStart = idx === 0;
        const isEnd = idx === routeCoords.length - 1;
        const dotColor = isStart ? '#0284c7' : isEnd ? routeColor : '#f59e0b';
        const dotIcon = L.divIcon({
          className: "custom-waypoint",
          html: `<div style="background:${dotColor}; width:12px; height:12px; border-radius:50%; border:2px solid #ffffff; box-shadow:0 0 6px rgba(0,0,0,0.4);"></div>`,
          iconSize: [12, 12],
          iconAnchor: [6, 6],
        });
        const marker = L.marker([lat, lon], { icon: dotIcon, interactive: false, keyboard: false });
        markersLayerRef.current?.addLayer(marker);
      });
    }

    // 4. Harbor Starting Location
    const harborIcon = L.divIcon({
      className: "harbor-marker",
      html: `
        <div class="map-harbor-badge mx-auto flex w-fit items-center gap-1 px-2 py-1 bg-sky-700 text-white rounded-xl shadow-lg border border-sky-400 text-[11px] font-extrabold whitespace-nowrap">
          <span>⚓</span>
          <span class="map-marker-label">${tr("Sassoon Docks")}</span>
        </div>
      `,
      iconSize: [110, 26],
      iconAnchor: [55, 13],
    });
    const harborMarker = L.marker([HARBOR_START_LOCATION.lat, HARBOR_START_LOCATION.lon], {
      icon: harborIcon, title: tr("Sassoon Docks"),
    }).bindTooltip(tr("Sassoon Docks"));
    markersLayerRef.current.addLayer(harborMarker);

    // 5. Ocean Grid Cells (Interactive Hotspots)
    gridCells.forEach((cell) => {
      const isSelected = selectedCell.cellId === cell.cellId;

      const { color: badgeColor, label: labelText } = cellAppearance(cell, mapLayer, tr);
      const cellIcon = L.divIcon({
        className: "custom-cell-marker",
        html: `
          <div class="relative cursor-pointer transition-transform hover:scale-110 flex flex-col items-center">
            ${isSelected ? `<div class="map-marker-label absolute -top-6 px-2 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-extrabold shadow-md border border-white whitespace-nowrap animate-bounce">${tr("Selected")}</div>` : ''}
            <div class="map-cell-dot" style="background:${badgeColor}; width:${isSelected ? '36px' : '30px'}; height:${isSelected ? '36px' : '30px'}; border-radius:50%; border:2.5px solid #ffffff; box-shadow:0 0 12px ${badgeColor}; display:flex; align-items:center; justify-content:center; color:#ffffff; font-size:11px; font-weight:800;">
              <span data-cell-id></span>
            </div>
            <div class="map-marker-label mt-1 px-1.5 py-0.5 bg-white/95 text-slate-900 rounded-md text-[9px] font-extrabold shadow border border-slate-300 whitespace-nowrap">
              <span data-cell-value></span>
            </div>
          </div>
        `,
        iconSize: [60, 55],
        iconAnchor: [30, isSelected ? 18 : 15],
      });

      const cellMarker = L.marker([cell.lat, cell.lon], {
        icon: cellIcon, title: tr("Cell {0}: {1}", cell.cellId, labelText), zIndexOffset: isSelected ? 100 : 0,
      });
      cellMarker.on('add', () => {
        const element = cellMarker.getElement();
        if (!element) return;
        element.dataset.oceanCell = cell.cellId;
        element.setAttribute("aria-label", tr("Cell {0}: {1}", cell.cellId, labelText));
        element.setAttribute("aria-pressed", String(isSelected));
        element.querySelector("[data-cell-id]")!.textContent = cell.cellId;
        element.querySelector("[data-cell-value]")!.textContent = labelText;
        element.addEventListener('keydown', (event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          event.stopPropagation();
          onSelectCell(cell);
        });
        if (focusedCell === cell.cellId) element.focus({ preventScroll: true });
      });
      cellMarker.on('click', () => onSelectCell(cell));

      const gridSquare = L.rectangle(cellBounds(cell), {
        className: 'marine-grid-cell',
        color: isSelected ? '#0369a1' : badgeColor,
        weight: isSelected ? 2 : 1,
        fillColor: badgeColor,
        fillOpacity: isSelected ? 0.35 : 0.18,
      });
      gridSquare.on('click', () => onSelectCell(cell));

      markersLayerRef.current?.addLayer(gridSquare);
      markersLayerRef.current?.addLayer(cellMarker);
    });

    // 6. AIS Vessels
    if (showVessels) {
      vessels.forEach((vessel) => {
        const isUserBoat = vessel.id === 'V-01';
        const isCoastGuard = vessel.type === 'COAST_GUARD';
        const boatColor = isUserBoat ? '#10b981' : isCoastGuard ? '#f59e0b' : '#0284c7';
        const boatIcon = L.divIcon({
          className: "custom-boat-marker",
          html: `
            <div class="flex flex-col items-center cursor-pointer">
            <div class="map-boat-symbol" style="transform:rotate(${Number(vessel.heading)}deg); color:${boatColor}; filter:drop-shadow(0 2px 4px rgba(0,0,0,0.5)); font-size:16px;">
                ▲
              </div>
              <div class="map-marker-label px-1 py-0.2 bg-slate-900/90 text-white rounded text-[8px] font-bold shadow border border-slate-600 whitespace-nowrap">
                <span data-vessel-name></span>
              </div>
            </div>
          `,
          iconSize: [50, 30],
          iconAnchor: [25, 15],
        });
        const vesselTooltip = document.createElement('span');
        vesselTooltip.textContent = tr(vessel.name);
        const vesselMarker = L.marker([vessel.lat, vessel.lon], {
          icon: boatIcon, title: vesselTooltip.textContent,
        }).bindTooltip(vesselTooltip);
        vesselMarker.on('add', () => {
          vesselMarker.getElement()!.querySelector("[data-vessel-name]")!.textContent = tr(vessel.name);
        });
        markersLayerRef.current?.addLayer(vesselMarker);
      });
    }

    // 7. SOS drill marker
    if (isSosActive) {
      const userBoat = vessels.find((v) => v.id === 'V-01') || { lat: selectedCell.lat, lon: selectedCell.lon };
      const sosIcon = L.divIcon({
        className: "sos-beacon-marker",
        html: `
          <div class="relative flex items-center justify-center">
            <div class="absolute w-20 h-20 rounded-full bg-red-500 opacity-60 animate-ping"></div>
            <div class="absolute w-12 h-12 rounded-full bg-red-600 opacity-80 animate-pulse"></div>
            <div class="w-8 h-8 rounded-full bg-red-600 border-2 border-white flex items-center justify-center text-white text-[10px] font-black shadow-2xl animate-pulse">
              SOS
            </div>
            <div class="absolute -top-7 px-2 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-extrabold shadow-xl border border-white whitespace-nowrap animate-pulse">
              ${tr("SOS drill")}
            </div>
          </div>
        `,
        iconSize: [80, 80],
        iconAnchor: [40, 40],
      });
      const sosMarker = L.marker([userBoat.lat, userBoat.lon], { icon: sosIcon, interactive: false, keyboard: false });
      markersLayerRef.current?.addLayer(sosMarker);
    }
  }, [gridCells, selectedCell, onSelectCell, recommendedRoute, routeColor, vessels, showShippingLanes, showRestrictedZones, showVessels, mapLayer, isSosActive, tr]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const container = mapContainerRef.current;
    if (!map || !container) return;

    const selectedBounds = showRoutes ? cellBounds(selectedCell) : null;
    if (selectedBounds) recommendedRoute?.waypoints.forEach((point) => selectedBounds.extend(point));

    const fitSelection = () => {
      if (selectedBounds && !map.getBounds().contains(selectedBounds)) map.fitBounds(selectedBounds, MAP_FIT);
    };
    const observer = new ResizeObserver(() => {
      map.invalidateSize({ pan: false });
      fitSelection();
    });
    observer.observe(container);
    fitSelection();
    return () => observer.disconnect();
  }, [recommendedRoute, selectedCell, showRoutes]);

  const handleRecenter = () => {
    const bounds = overviewBounds(gridCells);
    recommendedRoute?.waypoints.forEach((point) => bounds.extend(point));
    mapInstanceRef.current?.fitBounds(bounds, MAP_FIT);
  };

  const handleZoomIn = () => {
    mapInstanceRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    mapInstanceRef.current?.zoomOut();
  };

  return (
    <div className="map-panel relative w-full min-w-0 rounded-3xl border border-slate-300 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-2 sm:px-3">
        {/* Layer Filter Selector */}
        <div className="map-layers grid w-full min-w-0 grid-cols-2 gap-1 rounded-2xl border border-slate-200 p-1 text-xs font-semibold dark:border-slate-700">
          <button
            onClick={() => setMapLayer('pfz')}
            aria-pressed={mapLayer === 'pfz'}
            className={`touch-target min-w-0 break-words rounded-xl px-2.5 py-1 transition-colors ${
              mapLayer === 'pfz'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >{tr("🐟 Fish PFZ")}</button>
          <button
            onClick={() => setMapLayer('safety')}
            aria-pressed={mapLayer === 'safety'}
            className={`touch-target min-w-0 break-words rounded-xl px-2.5 py-1 transition-colors ${
              mapLayer === 'safety'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >{tr("🛡️ Sea Safety")}</button>
          <button
            onClick={() => setMapLayer('sst')}
            aria-pressed={mapLayer === 'sst'}
            className={`touch-target min-w-0 break-words rounded-xl px-2.5 py-1 transition-colors ${
              mapLayer === 'sst'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >{tr("🌡️ SST Fronts")}</button>
          <button
            onClick={() => setMapLayer('waves')}
            aria-pressed={mapLayer === 'waves'}
            className={`touch-target min-w-0 break-words rounded-xl px-2.5 py-1 transition-colors ${
              mapLayer === 'waves'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >{tr("🌊 Waves")}</button>
        </div>

        {/* Basemap Switcher & Overlays */}
        <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-1.5">
          <button type="button" onClick={toggleMoveMap} aria-pressed={moveMap}
            className="map-drag-toggle touch-target hidden min-w-0 items-center gap-1.5 rounded-xl border border-slate-300 px-2 py-1.5 text-xs font-bold aria-pressed:bg-sky-700 aria-pressed:text-white dark:border-slate-700">
            <Hand className="h-4 w-4 shrink-0" /> {tr("Move map")}
          </button>
          {/* Basemap Switcher Menu Button */}
          <div>
            <button
              onClick={() => setShowBasemapMenu(!showBasemapMenu)}
              className="touch-target flex items-center justify-center gap-1 rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs font-extrabold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              aria-expanded={showBasemapMenu}
              aria-label={tr("Map background and overlays")}
            >
              <Globe2 className="w-3.5 h-3.5 text-sky-600" />
              <span className="hidden sm:inline">
                {basemap === 'street' ? tr("🗺️ Street") : basemap === 'satellite' ? tr("🛰️ Satellite") : tr("🌊 Ocean")}
              </span>
            </button>

            {/* Dropdown Menu */}
            {showBasemapMenu && (
              <div className="map-background-menu absolute right-2 z-20 mt-1 w-60 max-w-[calc(100%-1rem)] space-y-1 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 text-xs shadow-2xl dark:border-slate-800 dark:bg-slate-900">
                <button
                  onClick={() => { setBasemap('street'); setShowBasemapMenu(false); }}
                  disabled={isOffline}
                  className={`touch-target w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-2 ${basemap === 'street' ? 'bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100'}`}
                >
                  <span>🗺️</span>
                  <span>{tr("Street map (OpenStreetMap)")}</span>
                </button>
                <button
                  onClick={() => { setBasemap('satellite'); setShowBasemapMenu(false); }}
                  disabled={isOffline}
                  className={`touch-target w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-2 ${basemap === 'satellite' ? 'bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100'}`}
                >
                  <span>🛰️</span>
                  <span>{tr("Satellite View")}</span>
                </button>
                <button
                  onClick={() => { setBasemap('ocean_bathy'); setShowBasemapMenu(false); }}
                  disabled={isOffline}
                  className={`touch-target w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-2 ${basemap === 'ocean_bathy' ? 'bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100'}`}
                >
                  <span>🌊</span>
                  <span>{tr("Ocean & Bathymetry")}</span>
                </button>
                <div className="border-t border-slate-200 dark:border-slate-700 px-2 py-1 space-y-2">
                  <label className="touch-target flex items-center gap-2"><input type="checkbox" checked={showShippingLanes} onChange={(e) => setShowShippingLanes(e.target.checked)} /> {tr("Shipping corridor")}</label>
                  <label className="touch-target flex items-center gap-2"><input type="checkbox" checked={showRestrictedZones} onChange={(e) => setShowRestrictedZones(e.target.checked)} /> {tr("Restricted zone")}</label>
                  <label className="touch-target flex items-center gap-2"><input type="checkbox" checked={showVessels} onChange={(e) => setShowVessels(e.target.checked)} /> {tr("Sample vessels")}</label>
                </div>
              </div>
            )}
          </div>

          {/* Recenter Button */}
          <button
            onClick={handleRecenter}
            className="touch-target grid place-items-center rounded-xl border border-slate-300 p-1.5 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            title={tr("Recenter map")}
            aria-label={tr("Recenter map")}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showRoutes && (
        <div role="group" aria-label={tr("Grid cell")} className="grid grid-cols-4 gap-1.5 px-2 pb-2 sm:flex sm:flex-wrap sm:items-center sm:px-3">
          <span className="col-span-4 text-xs font-bold">{tr("Grid cell")}</span>
          {[...gridCells].sort((a, b) => a.cellId.localeCompare(b.cellId)).map((cell) => (
            <button key={cell.cellId} type="button" onClick={() => onSelectCell(cell)}
              aria-pressed={selectedCell.cellId === cell.cellId} aria-label={tr("Cell {0}", cell.cellId)}
              className="touch-target min-w-9 rounded-lg border border-slate-300 px-2 py-1 text-xs font-extrabold aria-pressed:border-sky-700 aria-pressed:bg-sky-700 aria-pressed:text-white dark:border-slate-700">
              {cell.cellId}
            </button>
          ))}
        </div>
      )}

      <div className="relative">
        <div ref={mapContainerRef} aria-label={tr("Sample marine conditions map")}
          className={`ocean-map map-height relative z-0 w-full ${isInsideDeviceFrame ? '' : 'lg:min-h-[32rem]'}`} />
        <div className="absolute right-3 top-3 z-10 flex flex-col gap-1">
          <button type="button" onClick={handleZoomIn}
            className="touch-target grid h-8 w-8 place-items-center rounded-xl border border-slate-300 bg-white text-sm font-extrabold text-slate-900 shadow-md"
            aria-label={tr("Zoom in")}>+</button>
          <button type="button" onClick={handleZoomOut}
            className="touch-target grid h-8 w-8 place-items-center rounded-xl border border-slate-300 bg-white text-sm font-extrabold text-slate-900 shadow-md"
            aria-label={tr("Zoom out")}>−</button>
        </div>
      </div>

      {sampleRoute && (
        <div role="status" className={`flex items-start gap-2 border-t px-3 py-2.5 text-xs ${
          recommendedRoute && !sampleRoute.caution
            ? 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100'
            : 'border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100'
        }`}>
          <Route className="h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-bold">{recommendedRoute?.name ?? tr("No sample route to Cell {0}", selectedCell.cellId)}</p>
            {recommendedRoute && (
              <p>
                {tr("{0} km · {1} min outbound", recommendedRoute.distanceKm, recommendedRoute.estimatedTimeMinutes)}
                {sampleRoute.caution && <> · {tr("Caution")}</>}
              </p>
            )}
            {!recommendedRoute && <p className="mt-0.5">{sampleRoute.rationale}</p>}
          </div>
        </div>
      )}

      {/* Map Footer Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-3 py-2 text-xs dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-extrabold text-slate-800 dark:text-slate-200">
          <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-emerald-500"></span>
          <span>{tr("Selected: Cell {0}", selectedCell.cellId)}</span>
          <span className="text-xs text-sky-700 dark:text-sky-300">{cellAppearance(selectedCell, mapLayer, tr).label}</span>
          <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">({tr(selectedCell.name)})</span>
        </div>

        {isSosActive ? (
          <div className="flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-extrabold animate-pulse">
            <span>{tr("SOS drill active")}</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-semibold text-slate-600 dark:text-slate-400">
            {LEGENDS[mapLayer].map(([color, label]) => (
              <span key={label} className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                <span>{tr(label)}</span>
              </span>
            ))}
          </div>
        )}
        {(isOffline || tileError) && (
          <p role="status" className="w-full text-[11px] text-slate-600 dark:text-slate-300">
            {isOffline
              ? coastlineError ? tr("Offline overlays · coastline unavailable") : tr("Offline map · approximate coastline")
              : tr("Some background tiles are unavailable")}
          </p>
        )}
      </div>
    </div>
  );
};
