import { render } from '@testing-library/react';
import { createRef } from 'react';
import { MapContainer } from 'react-leaflet';
import { describe, expect, it } from 'vitest';

import LeafletTeardownGuard from '@/components/common/LeafletTeardownGuard';

import type { Map as LeafletMap } from 'leaflet';

type ZoomInternals = LeafletMap & { _animatingZoom: boolean; _onZoomTransitionEnd: () => void };

describe('LeafletTeardownGuard', () => {
  it('turns the zoom-transition timer that fires after unmount into a no-op', () => {
    const ref = createRef<LeafletMap>();
    const { unmount } = render(
      <MapContainer ref={ref} center={[50.06, 19.94]} zoom={12} style={{ height: 200, width: 200 }}>
        <LeafletTeardownGuard />
      </MapContainer>,
    );
    const map = ref.current as ZoomInternals;
    map._animatingZoom = true; // an animated zoom is still running when the screen goes away

    unmount();

    // Leaflet's own uncancelled 250 ms timer calls this later; it used to throw `_leaflet_pos` of undefined
    expect(() => map._onZoomTransitionEnd()).not.toThrow();
  });
});
