import type { MockupCrop } from './crops';
import type { Decorator } from '@storybook/react-vite';


export type CompareMode = 'off' | 'side' | 'overlay';

/** Crops at render time: a w×h window over the full image, so no image file is ever cut. */
function Crop({ src, rect: [x, y, w, h] }: MockupCrop) {
  return (
    <div data-mockup-crop style={{ position: 'relative', flex: 'none', width: w, height: h, overflow: 'hidden' }}>
      <img src={src} alt="" aria-hidden style={{ position: 'absolute', left: -x, top: -y, maxWidth: 'none' }} />
    </div>
  );
}

/**
 * Storybook-only compare mode (toolbar `compare`): `side` puts the sheet crop next to the live UI, `overlay` lays it
 * over the live UI at half opacity. Only the image fades, so axe still checks the real UI.
 */
export const withMockup: Decorator = (Story, { parameters, globals }) => {
  const mockup = parameters.mockup as MockupCrop | undefined;
  const mode = (globals.compare ?? 'off') as CompareMode;
  if (!mockup || mode === 'off') return <Story />;
  const [, , w, h] = mockup.rect;
  if (mode === 'side') {
    return (
      <div data-compare="side" style={{ display: 'flex', width: 'max-content', gap: 24, alignItems: 'flex-start' }}>
        <Crop {...mockup} />
        <div style={{ flex: 'none', width: w, minHeight: h }}><Story /></div>
      </div>
    );
  }
  return (
    <div data-compare="overlay" style={{ position: 'relative', width: w, minHeight: h }}>
      <Story />
      <div style={{ position: 'absolute', top: 0, left: 0, opacity: 0.5, pointerEvents: 'none' }}><Crop {...mockup} /></div>
    </div>
  );
};
