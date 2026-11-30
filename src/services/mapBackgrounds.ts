import L from 'leaflet';
import { english, type Translate } from '../i18n/messages';
import landUrl from '../assets/offline-land.geojson?url';

export const STREET_MAP = {
  url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19,
};

export function addOfflineCoastline(map: L.Map, onError?: () => void, pane?: string, tr: Translate = english) {
  const controller = new AbortController();
  const layer = L.geoJSON(undefined, {
    attribution: `<a href="https://www.naturalearthdata.com/">Natural Earth</a> · ${tr("Approximate coastline")}`,
    pane,
    style: {
      className: 'offline-land',
      weight: 1,
      fillOpacity: 0.85,
    },
    interactive: false,
  }).addTo(map);

  fetch(landUrl, { signal: controller.signal })
    .then((response) => {
      if (!response.ok) throw new Error('Coastline data is unavailable');
      return response.json();
    })
    .then((geometry) => {
      if (!controller.signal.aborted) {
        layer.addData(geometry);
        layer.bringToBack();
      }
    })
    .catch(() => { if (!controller.signal.aborted) onError?.(); });

  return () => {
    controller.abort();
    layer.remove();
  };
}
