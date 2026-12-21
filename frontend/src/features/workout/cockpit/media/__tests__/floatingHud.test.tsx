import { ThemeProvider } from '@mui/material/styles';
import { act, renderHook } from '@testing-library/react';
import { type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import theme from '@/theme/theme';

import { useFloatingHud, type HudData } from '../floatingHud';

const data: HudData = {
  power: '271', powerTone: 'success', target: 'cel 273 W · w celu', targetTone: 'success', heartRate: '156', countdown: '5:48', step: 'Próg 1',
};
const wrapper = ({ children }: { children: ReactNode }) => <ThemeProvider theme={theme}>{children}</ThemeProvider>;

describe('floating HUD (picture-in-picture)', () => {
  const fillText = vi.fn();
  const requestPip = vi.fn(async () => undefined);
  const requestFrame = vi.fn();
  const stop = vi.fn();

  beforeEach(() => {
    Object.defineProperty(document, 'pictureInPictureEnabled', { configurable: true, value: true });
    const ctx = { fillRect: vi.fn(), fillText, measureText: () => ({ width: 100 }) };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    Object.defineProperty(HTMLCanvasElement.prototype, 'captureStream', { configurable: true, value: () => { const track = { requestFrame, stop }; return { getVideoTracks: () => [track], getTracks: () => [track] }; } });
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    Object.defineProperty(HTMLVideoElement.prototype, 'requestPictureInPicture', { configurable: true, value: requestPip });
    Object.defineProperty(HTMLMediaElement.prototype, 'srcObject', { configurable: true, writable: true, value: null });
  });
  afterEach(() => { vi.restoreAllMocks(); fillText.mockClear(); requestPip.mockClear(); requestFrame.mockClear(); });

  it('draws the numbers and opens the system floating window', async () => {
    const { result } = renderHook(() => useFloatingHud(data), { wrapper });
    expect(result.current.supported).toBe(true);
    await act(() => result.current.toggle());
    expect(requestPip).toHaveBeenCalledTimes(1);
    // frames are pushed by hand, so a hidden page keeps the window up to date
    expect(requestFrame).toHaveBeenCalled();
    const texts = fillText.mock.calls.map((call) => call[0] as string);
    expect(texts).toEqual(expect.arrayContaining(['271', 'cel 273 W · w celu', '♥ 156', '5:48', 'Próg 1']));
    expect(result.current.error).toBeNull();
  });

  it('reports a refused window instead of failing silently', async () => {
    requestPip.mockRejectedValueOnce(new Error('NotAllowedError'));
    const { result } = renderHook(() => useFloatingHud(data), { wrapper });
    await act(() => result.current.toggle());
    expect(result.current.error).toBe('NotAllowedError');
  });

  it('stops the stream tracks when the player unmounts', async () => {
    const { result, unmount } = renderHook(() => useFloatingHud(data), { wrapper });
    await act(() => result.current.toggle());
    unmount();
    expect(stop).toHaveBeenCalled();
  });
});
