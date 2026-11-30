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
import { RotateCcw, Globe2 } from 'lucide-react';
import { PFZModelService, SafetyModelService } from '../services/aiModelsService';
import { addOfflineCoastline, STREET_MAP } from '../services/mapBackgrounds';

interface OceanMapProps {
  gridCells: OceanGridCell[];
  selectedCell: OceanGridCell;
  onSelectCell: (cell: OceanGridCell) => void;
  recommendedRoute?: OptimizedRoute;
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

export const InteractiveOceanMap: React.FC<OceanMapProps> = ({
  gridCells,
  selectedCell,
  onSelectCell,
  recommendedRoute,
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
  const [tileError, setTileError] = useState(false);

  // Initialize Leaflet Map
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;
    const map = L.map(container, { minZoom: 6, maxZoom: 19, zoomControl: false });
    map.attributionControl?.setPrefix(false);
    mapInstanceRef.current = map;
    markersLayerRef.current = L.layerGroup().addTo(map);
    const bounds = L.latLngBounds(DEMO_BOUNDS.getSouthWest(), DEMO_BOUNDS.getNorthEast());
    gridCellsRef.current.forEach((cell) => bounds.extend([cell.lat, cell.lon]));
    map.fitBounds(bounds, { paddingTopLeft: [20, 76], paddingBottomRight: [36, 30], maxZoom: 10 });
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer.observe(container);

    return () => {
      observer.disconnect();
      map.remove();
      markersLayerRef.current = null;
      mapInstanceRef.current = null;
    };
  }, []);

  // Update Basemap Tiles
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    setTileError(false);
    if (isOffline) return addOfflineCoastline(map, () => setTileError(true), undefined, tr);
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
  }, [basemap, isOffline, tr]);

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
      const routeCoords = recommendedRoute.waypoints.map(([lat, lon]) => [lat, lon] as [number, number]);
      const routeLine = L.polyline(routeCoords, {
        color: '#10b981',
        weight: 4,
        dashArray: '8, 6',
        lineCap: 'round',
        lineJoin: 'round',
      });
      markersLayerRef.current.addLayer(routeLine);

      // Route Waypoint Dots
      routeCoords.forEach(([lat, lon], idx) => {
        const isStart = idx === 0;
        const isEnd = idx === routeCoords.length - 1;
        const dotColor = isStart ? '#0284c7' : isEnd ? '#10b981' : '#f59e0b';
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
        <div class="flex items-center space-x-1 px-2 py-1 bg-sky-700 text-white rounded-xl shadow-lg border border-sky-400 text-[11px] font-extrabold whitespace-nowrap">
          <span>⚓</span>
          <span>${tr("Sassoon Docks")}</span>
        </div>
      `,
      iconSize: [110, 26],
      iconAnchor: [55, 13],
    });
    const harborMarker = L.marker([HARBOR_START_LOCATION.lat, HARBOR_START_LOCATION.lon], { icon: harborIcon, interactive: false, keyboard: false });
    markersLayerRef.current.addLayer(harborMarker);

    // 5. Ocean Grid Cells (Interactive Hotspots)
    gridCells.forEach((cell) => {
      const isSelected = selectedCell.cellId === cell.cellId;

      let badgeColor = '#10b981';
      let labelText = tr("{0} mg/m³", cell.chlorophyll);

      if (mapLayer === 'pfz') {
        const pfz = PFZModelService.evaluatePFZ(cell);
        badgeColor = cell.restrictedZone ? '#ef4444' : pfz.category === 'HIGH' ? '#10b981' : pfz.category === 'MODERATE' ? '#f59e0b' : '#64748b';
        labelText = cell.restrictedZone ? tr("Restricted") : tr("PFZ: {0}%", pfz.suitabilityScore);
      } else if (mapLayer === 'safety') {
        const { status } = SafetyModelService.evaluateSafety(cell);
        badgeColor = status === 'UNSAFE' ? '#ef4444' : status === 'MODERATE' ? '#f59e0b' : '#10b981';
        labelText = tr(status);
      } else if (mapLayer === 'sst') {
        badgeColor = cell.sst <= 29.0 ? '#10b981' : '#f97316';
        labelText = tr("SST: {0}°C", cell.sst);
      } else if (mapLayer === 'waves') {
        badgeColor = cell.waveHeight > 2.0 ? '#ef4444' : cell.waveHeight > 1.2 ? '#f59e0b' : '#0284c7';
        labelText = `${cell.waveHeight}m`;
      }

      const cellIcon = L.divIcon({
        className: "custom-cell-marker",
        html: `
          <div class="relative cursor-pointer transition-transform hover:scale-110 flex flex-col items-center">
            ${isSelected ? `<div class="absolute -top-6 px-2 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-extrabold shadow-md border border-white whitespace-nowrap animate-bounce">${tr("Selected")}</div>` : ''}
            <div style="background:${badgeColor}; width:${isSelected ? '36px' : '30px'}; height:${isSelected ? '36px' : '30px'}; border-radius:50%; border:2.5px solid #ffffff; box-shadow:0 0 12px ${badgeColor}; display:flex; align-items:center; justify-content:center; color:#ffffff; font-size:11px; font-weight:800;">
              <span data-cell-id></span>
            </div>
            <div class="mt-1 px-1.5 py-0.5 bg-white/95 text-slate-900 rounded-md text-[9px] font-extrabold shadow border border-slate-300 whitespace-nowrap">
              <span data-cell-value></span>
            </div>
          </div>
        `,
        iconSize: [60, 55],
        iconAnchor: [30, 27],
      });

      const cellMarker = L.marker([cell.lat, cell.lon], { icon: cellIcon, title: tr("Cell {0}: {1}", cell.cellId, labelText) });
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

      // Hotspot Halo Circle
      const haloCircle = L.circle([cell.lat, cell.lon], {
        radius: isSelected ? 4500 : 3500,
        color: badgeColor,
        weight: isSelected ? 2 : 1,
        fillColor: badgeColor,
        fillOpacity: isSelected ? 0.35 : 0.18,
      });
      haloCircle.on('click', () => onSelectCell(cell));

      markersLayerRef.current?.addLayer(haloCircle);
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
            <div style="transform:rotate(${Number(vessel.heading)}deg); color:${boatColor}; filter:drop-shadow(0 2px 4px rgba(0,0,0,0.5)); font-size:16px;">
                ▲
              </div>
              <div class="px-1 py-0.2 bg-slate-900/90 text-white rounded text-[8px] font-bold shadow border border-slate-600 whitespace-nowrap">
                <span data-vessel-name></span>
              </div>
            </div>
          `,
          iconSize: [50, 30],
          iconAnchor: [25, 15],
        });
        const vesselMarker = L.marker([vessel.lat, vessel.lon], { icon: boatIcon, interactive: false, keyboard: false });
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
  }, [gridCells, selectedCell, onSelectCell, recommendedRoute, vessels, showShippingLanes, showRestrictedZones, showVessels, mapLayer, isSosActive, tr]);

  const handleRecenter = () => {
    const bounds = L.latLngBounds(DEMO_BOUNDS.getSouthWest(), DEMO_BOUNDS.getNorthEast());
    gridCells.forEach((cell) => bounds.extend([cell.lat, cell.lon]));
    mapInstanceRef.current?.fitBounds(bounds, { paddingTopLeft: [20, 76], paddingBottomRight: [36, 30], maxZoom: 10 });
  };

  const handleZoomIn = () => {
    mapInstanceRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    mapInstanceRef.current?.zoomOut();
  };

  return (
    <div className={`relative w-full ${isInsideDeviceFrame ? 'h-[380px]' : 'h-[500px] lg:h-[620px]'} bg-slate-900 rounded-3xl border border-slate-300 dark:border-slate-700 overflow-hidden shadow-lg flex flex-col`}>
      {/* Top Floating Controls Bar */}
      <div className="absolute top-3 left-3 right-3 z-[400] flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {/* Layer Filter Selector */}
        <div className="pointer-events-auto flex items-center space-x-1 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-1 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-md text-xs font-semibold overflow-x-auto no-scrollbar">
          <button
            onClick={() => setMapLayer('pfz')}
            aria-pressed={mapLayer === 'pfz'}
            className={`px-2.5 py-1 rounded-xl transition-all whitespace-nowrap ${
              mapLayer === 'pfz'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >{tr("🐟 Fish PFZ")}</button>
          <button
            onClick={() => setMapLayer('safety')}
            aria-pressed={mapLayer === 'safety'}
            className={`px-2.5 py-1 rounded-xl transition-all whitespace-nowrap ${
              mapLayer === 'safety'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >{tr("🛡️ Sea Safety")}</button>
          <button
            onClick={() => setMapLayer('sst')}
            aria-pressed={mapLayer === 'sst'}
            className={`px-2.5 py-1 rounded-xl transition-all whitespace-nowrap ${
              mapLayer === 'sst'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >{tr("🌡️ SST Fronts")}</button>
          <button
            onClick={() => setMapLayer('waves')}
            aria-pressed={mapLayer === 'waves'}
            className={`px-2.5 py-1 rounded-xl transition-all whitespace-nowrap ${
              mapLayer === 'waves'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >{tr("🌊 Waves")}</button>
        </div>

        {/* Basemap Switcher & Overlays */}
        <div className="pointer-events-auto flex items-center space-x-1.5 ml-auto">
          {/* Basemap Switcher Menu Button */}
          <div className="relative">
            <button
              onClick={() => setShowBasemapMenu(!showBasemapMenu)}
              className="flex items-center space-x-1 px-2.5 py-1.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 font-extrabold text-xs shadow-md hover:bg-slate-50 transition-all"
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
              <div className="absolute right-0 top-9 w-48 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-1.5 z-[450] animate-fadeIn space-y-1 text-xs">
                <button
                  onClick={() => { setBasemap('street'); setShowBasemapMenu(false); }}
                  disabled={isOffline}
                  className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-2 ${basemap === 'street' ? 'bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100'}`}
                >
                  <span>🗺️</span>
                  <span>{tr("Street map (OpenStreetMap)")}</span>
                </button>
                <button
                  onClick={() => { setBasemap('satellite'); setShowBasemapMenu(false); }}
                  disabled={isOffline}
                  className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-2 ${basemap === 'satellite' ? 'bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100'}`}
                >
                  <span>🛰️</span>
                  <span>{tr("Satellite View")}</span>
                </button>
                <button
                  onClick={() => { setBasemap('ocean_bathy'); setShowBasemapMenu(false); }}
                  disabled={isOffline}
                  className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-2 ${basemap === 'ocean_bathy' ? 'bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100'}`}
                >
                  <span>🌊</span>
                  <span>{tr("Ocean & Bathymetry")}</span>
                </button>
                <div className="border-t border-slate-200 dark:border-slate-700 px-2 py-1 space-y-2">
                  <label className="flex items-center gap-2"><input type="checkbox" checked={showShippingLanes} onChange={(e) => setShowShippingLanes(e.target.checked)} /> {tr("Shipping corridor")}</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={showRestrictedZones} onChange={(e) => setShowRestrictedZones(e.target.checked)} /> {tr("Restricted zone")}</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={showVessels} onChange={(e) => setShowVessels(e.target.checked)} /> {tr("Sample vessels")}</label>
                </div>
              </div>
            )}
          </div>

          {/* Recenter Button */}
          <button
            onClick={handleRecenter}
            className="p-1.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 shadow-md hover:bg-slate-50 transition-all"
            title={tr("Recenter map")}
            aria-label={tr("Recenter map")}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Real Leaflet Map Container */}
      <div ref={mapContainerRef} aria-label={tr("Sample marine conditions map")} className="ocean-map w-full flex-1 min-h-0 z-0" />
      {(isOffline || tileError) && (
        <p role="status" className="absolute left-3 bottom-20 z-10 max-w-[230px] rounded-lg bg-slate-900/90 text-white px-2.5 py-1.5 text-[11px]">
          {isOffline
            ? tileError ? tr("Offline overlays · coastline unavailable") : tr("Offline map · approximate coastline")
            : tr("Some background tiles are unavailable")}
        </p>
      )}

      {/* Floating Zoom Controls (Bottom Right) */}
      <div className="absolute bottom-24 right-3 z-[400] flex flex-col space-y-1">
        <button
          onClick={handleZoomIn}
          className="w-8 h-8 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-extrabold text-sm shadow-md flex items-center justify-center hover:bg-slate-100 active:scale-95"
          aria-label={tr("Zoom in")}
        >
          +
        </button>
        <button
          onClick={handleZoomOut}
          className="w-8 h-8 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-extrabold text-sm shadow-md flex items-center justify-center hover:bg-slate-100 active:scale-95"
          aria-label={tr("Zoom out")}
        >
          -
        </button>
      </div>

      {/* Map Footer Status Bar */}
      <div className="bg-white/98 dark:bg-slate-900/98 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs z-[400]">
        <div className="flex items-center space-x-2 text-slate-800 dark:text-slate-200 font-extrabold">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
          <span>{tr("Selected: Cell {0}", selectedCell.cellId)}</span>
          <span className="text-slate-500 font-normal text-[11px] hidden sm:inline">({tr(selectedCell.name)})</span>
        </div>

        {isSosActive ? (
          <div className="flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-extrabold animate-pulse">
            <span>{tr("SOS drill active")}</span>
          </div>
        ) : (
          <div className="flex items-center space-x-3 text-[10px] text-slate-600 dark:text-slate-400 font-semibold">
            {LEGENDS[mapLayer].map(([color, label]) => (
              <span key={label} className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                <span>{tr(label)}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
