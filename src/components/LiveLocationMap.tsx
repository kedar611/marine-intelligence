import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { UserLocation } from '../services/liveForecast';
import { addOfflineCoastline } from '../services/mapBackgrounds';

interface LiveLocationMapProps {
  location: UserLocation;
  marinePoint: { latitude: number; longitude: number } | null;
  locationLabel?: string;
}

export function LiveLocationMap({ location, marinePoint, locationLabel = 'Your location' }: LiveLocationMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const [coastlineError, setCoastlineError] = useState(false);
  const marineLat = marinePoint?.latitude;
  const marineLon = marinePoint?.longitude;

  useEffect(() => {
    if (!container.current) return;
    const point: L.LatLngTuple = [location.latitude, location.longitude];
    const map = L.map(container.current, { minZoom: 2, maxZoom: 13 }).setView(point, 11);
    map.attributionControl?.setPrefix(false);
    setCoastlineError(false);
    const removeBackground = addOfflineCoastline(map, () => setCoastlineError(true));

    const accuracy = L.circle(point, {
      radius: location.accuracy,
      color: '#2563eb',
      fillOpacity: 0.12,
      weight: 1,
      interactive: false,
    }).addTo(map);
    L.circleMarker(point, { radius: 7, color: '#fff', weight: 2, fillColor: '#2563eb', fillOpacity: 1 })
      .bindTooltip(locationLabel).addTo(map);
    const bounds = accuracy.getBounds();
    if (marineLat !== undefined && marineLon !== undefined) {
      const forecastPoint: L.LatLngTuple = [marineLat, marineLon];
      L.circleMarker(forecastPoint, { radius: 6, color: '#fff', weight: 2, fillColor: '#0f766e', fillOpacity: 1 })
        .bindTooltip('Marine forecast point').addTo(map);
      bounds.extend(forecastPoint);
    }
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 });
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      removeBackground();
      map.remove();
    };
  }, [location, locationLabel, marineLat, marineLon]);

  return (
    <div>
      <div ref={container} aria-label="Location and marine forecast point" className="ocean-map relative z-0 h-72 w-full rounded-2xl" />
      <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-300">
        <span><span className="text-blue-600 dark:text-blue-400" aria-hidden="true">●</span> {locationLabel}</span>
        {marinePoint && <span><span className="text-teal-700 dark:text-teal-400" aria-hidden="true">●</span> Marine forecast point</span>}
        {coastlineError && <span role="status">Coastline unavailable</span>}
      </div>
    </div>
  );
}
