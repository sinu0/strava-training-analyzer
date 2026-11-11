import { useEffect } from 'react';
import { useMap } from 'react-leaflet';

/**
 * Put inside every `MapContainer`. Leaflet 1.9 ends each animated zoom with an uncancelled 250 ms
 * timer; when the map is removed first (leaving the screen mid-zoom), that timer throws
 * `_leaflet_pos` of undefined. Children unmount before MapContainer removes the map, so clearing
 * the flag the timer checks here turns it into a no-op.
 */
export default function LeafletTeardownGuard() {
  const map = useMap();
  useEffect(() => () => {
    // map.remove() already stops pan animations; only the zoom timer outlives it
    (map as unknown as { _animatingZoom: boolean })._animatingZoom = false;
  }, [map]);
  return null;
}
