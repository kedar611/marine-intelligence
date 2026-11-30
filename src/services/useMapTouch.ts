import { useEffect, useState } from 'react';
import type { Map } from 'leaflet';

export function useMapTouch() {
  const [map, setMap] = useState<Map | null>(null);
  const [moveMap, setMoveMap] = useState(false);

  useEffect(() => {
    if (!map) return;
    const touch = window.matchMedia('(pointer: coarse)');
    const update = () => {
      if (touch.matches && !moveMap) {
        map.dragging.disable();
        map.touchZoom.disable();
      } else {
        map.dragging.enable();
        if (touch.matches) map.touchZoom.enable();
      }
    };
    update();
    touch.addEventListener('change', update);
    return () => touch.removeEventListener('change', update);
  }, [map, moveMap]);

  return { map, setMap, moveMap, toggleMoveMap: () => setMoveMap((enabled) => !enabled) };
}
