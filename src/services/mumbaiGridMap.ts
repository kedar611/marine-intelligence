import L from 'leaflet';
import type { OceanGridCell, OptimizedRoute } from '../types/marine';

export function cellBounds({ lat, lon }: OceanGridCell) {
  const halfCell = 0.05;
  return L.latLngBounds([lat - halfCell, lon - halfCell], [lat + halfCell, lon + halfCell]);
}

export function drawSampleRoute(layer: L.LayerGroup, { waypoints }: OptimizedRoute, caution: boolean) {
  const color = caution ? '#b45309' : '#047857';
  const options = { pane: 'sample-route', interactive: false, lineCap: 'round' } as const;
  L.polyline(waypoints, { ...options, color: '#fff', weight: 7 }).addTo(layer);
  L.polyline(waypoints, { ...options, className: 'sample-route-line', color, weight: 4, dashArray: '8, 6' }).addTo(layer);
  waypoints.forEach((point, index) => {
    const dotColor = index === 0 ? '#0284c7' : index === waypoints.length - 1 ? color : '#f59e0b';
    L.circleMarker(point, { ...options, radius: 4, color: '#fff', weight: 2, fillColor: dotColor, fillOpacity: 1 }).addTo(layer);
  });
}
