import { useCallback, useEffect, useState } from 'react';

/** Fullscreen of the whole page (media and band together); `toggle` must run from a click. */
export function useFullscreen() {
  const [active, setActive] = useState(() => document.fullscreenElement != null);
  useEffect(() => {
    const sync = () => setActive(document.fullscreenElement != null);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  // the summary after the ride must not open fullscreen
  useEffect(() => () => { if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined); }, []);
  const toggle = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  }, []);
  return { active, onToggle: toggle };
}
