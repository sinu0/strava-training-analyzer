import { useTheme, type Theme } from '@mui/material/styles';
import { useCallback, useEffect, useRef, useState } from 'react';

import { toneColor, type Tone } from '@/ui';

/** What the floating window shows: the numbers a rider glances at while browsing another app. */
export interface HudData {
  power: string;
  powerTone: Tone | undefined;
  /** "cel 273 W · w celu", null without a target. */
  target: string | null;
  targetTone: Tone | undefined;
  heartRate: string;
  countdown: string;
  step: string;
}

export interface FloatingHudControl {
  supported: boolean;
  active: boolean;
  error: string | null;
  toggle(): Promise<void>;
}

const WIDTH = 640;
const HEIGHT = 220;

/** Paints the HUD: power big on the left with the target under it, heart rate, step countdown and name on the right. */
export function drawHud(ctx: CanvasRenderingContext2D, data: HudData, theme: Theme) {
  const font = theme.typography.fontFamily ?? 'sans-serif';
  ctx.fillStyle = theme.palette.background.default;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = toneColor(theme, data.powerTone ?? 'neutral');
  ctx.font = `800 112px ${font}`;
  ctx.fillText(data.power, 24, 120);
  const powerWidth = ctx.measureText(data.power).width;
  ctx.fillStyle = theme.palette.text.secondary;
  ctx.font = `600 36px ${font}`;
  ctx.fillText('W', 36 + powerWidth, 120);
  if (data.target) {
    ctx.fillStyle = toneColor(theme, data.targetTone ?? 'neutral');
    ctx.font = `600 34px ${font}`;
    ctx.fillText(data.target, 24, 180, 360);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = toneColor(theme, 'error');
  ctx.font = `700 64px ${font}`;
  ctx.fillText(`♥ ${data.heartRate}`, WIDTH - 24, 84);
  ctx.fillStyle = theme.palette.text.primary;
  ctx.font = `700 56px ${font}`;
  ctx.fillText(data.countdown, WIDTH - 24, 150);
  ctx.fillStyle = theme.palette.text.secondary;
  ctx.font = `500 28px ${font}`;
  ctx.fillText(data.step, WIDTH - 24, 196, 240);
  ctx.textAlign = 'left';
}

type PipVideo = HTMLVideoElement & { requestPictureInPicture(): Promise<unknown> };

export const floatingHudSupported = () =>
  typeof document !== 'undefined' && document.pictureInPictureEnabled === true
  && typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;

/**
 * A system picture-in-picture window with the HUD, so the ride numbers float over any other app (the YouTube app,
 * Netflix, a browser). Browsers allow PiP only for video, so the HUD is drawn on a canvas streamed into a muted video.
 * shortcut: no live test on Android Chrome yet (frames are pushed with requestFrame for a hidden page), keep the in-app media mode as the fallback until a ride confirms it.
 */
type CanvasTrack = MediaStreamTrack & { requestFrame?: () => void };

export function useFloatingHud(data: HudData): FloatingHudControl {
  const theme = useTheme();
  const [active, setActive] = useState(false);
  const parts = useRef<{ canvas: HTMLCanvasElement; video: PipVideo; track: CanvasTrack | null } | null>(null);
  const key = JSON.stringify(data);

  const paint = useCallback((value: HudData) => {
    const ctx = parts.current?.canvas.getContext('2d');
    if (!ctx) return;
    drawHud(ctx, value, theme);
    // push the frame by hand: a hidden page (rider in the YouTube app) does not render, so automatic capture would freeze
    parts.current?.track?.requestFrame?.();
  }, [theme]);

  // repaint on every new value, each paint pushes one frame into the stream
  useEffect(() => { if (active) paint(JSON.parse(key) as HudData); }, [active, key, paint]);

  useEffect(() => () => {
    const video = parts.current?.video;
    (video?.srcObject as MediaStream | null)?.getTracks?.().forEach((track) => track.stop());
    // leaving the player closes the window too: it would freeze on the last numbers
    if (video && document.pictureInPictureElement === video) void document.exitPictureInPicture().catch(() => undefined);
  }, []);

  const [error, setError] = useState<string | null>(null);

  const open = useCallback(async () => {
    if (active) {
      await document.exitPictureInPicture().catch(() => undefined);
      return;
    }
    if (!parts.current) {
      const canvas = document.createElement('canvas');
      canvas.width = WIDTH;
      canvas.height = HEIGHT;
      const video = document.createElement('video') as PipVideo;
      video.muted = true;
      video.playsInline = true;
      video.addEventListener('leavepictureinpicture', () => setActive(false));
      video.addEventListener('enterpictureinpicture', () => setActive(true));
      // frame rate 0: frames only on requestFrame(), see paint()
      const stream = canvas.captureStream(0);
      parts.current = { canvas, video, track: (stream.getVideoTracks()[0] as CanvasTrack | undefined) ?? null };
      video.srcObject = stream;
      paint(JSON.parse(key) as HudData);
    }
    const { video } = parts.current;
    paint(JSON.parse(key) as HudData);
    await video.play();
    await video.requestPictureInPicture();
  }, [active, key, paint]);

  const toggle = useCallback(async () => {
    setError(null);
    await open().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : String(reason)));
  }, [open]);

  return { supported: floatingHudSupported(), active, error, toggle };
}
