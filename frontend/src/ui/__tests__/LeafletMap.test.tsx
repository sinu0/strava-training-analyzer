import { render } from '@testing-library/react';
import { Marker } from 'react-leaflet';
import { describe, expect, it } from 'vitest';

import LeafletMap from '../LeafletMap';

describe('LeafletMap', () => {
  it('renders the base tiles, its children and the attribution', () => {
    const { container } = render(
      <div style={{ height: 200, width: 200 }}>
        <LeafletMap center={[50.06, 19.94]} zoom={12} tile="standard"><Marker position={[50.06, 19.94]} /></LeafletMap>
      </div>,
    );
    expect(container.querySelector('.leaflet-tile-pane')).not.toBeNull();
    expect(container.querySelector('.leaflet-marker-icon')).not.toBeNull();
    expect(container.querySelector('.leaflet-control-attribution')?.textContent).toContain('OpenStreetMap');
  });
});
