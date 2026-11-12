import { getContrastRatio } from '@mui/material/styles';
import { describe, expect, it } from 'vitest';

import defaultTheme, { createAppTheme, getThemeTokens } from '@/theme/theme';

// light-mode expectations below; the app default is dark (mockups are dark only)
const theme = createAppTheme('light');

describe('theme', () => {
  it('uses the dark reference palette as the default', () => {
    expect(defaultTheme.palette.mode).toBe('dark');
    expect(defaultTheme.tokens.mode).toBe('dark');
  });

  it('uses an accessible action orange without changing the visual brand accent', () => {
    const light = createAppTheme('light');

    expect(light.palette.mode).toBe('light');
    expect(light.palette.primary.main).toBe('#D93F00');
    expect(light.palette.primary.contrastText).toBe('#FFFFFF');
    expect(light.tokens.brand.strava).toBe('#FC4C02');
    expect(light.palette.secondary.main).toBe('#08758D');
    expect(light.tokens.action.primary).toBe(light.palette.primary.main);
    expect(light.tokens.action.secondary).toBe(light.palette.secondary.main);
    expect(light.tokens.action.success).toBe(light.palette.success.main);
    expect(light.tokens.action.info).toBe(light.palette.info.main);
    expect(light.palette.background.default).toBe('#FBF6F1');
    expect(light.palette.background.paper).toBe('#FFFFFF');
    expect(light.palette.text.secondary).toBe('#57626F');
    expect(light.tokens.mode).toBe('light');
  });

  it('matches the sheet surfaces: 14 px panels, 10 px buttons, 38 px controls', () => {
    expect(theme.shape.borderRadius).toBe(8);
    expect(theme.tokens.cardShadow).toBe('0 24px 56px rgba(90, 60, 40, 0.10)');

    const button = theme.components?.MuiButton?.styleOverrides?.root as { borderRadius?: number; minHeight?: number };
    expect(button.borderRadius).toBe(10);
    expect(button.minHeight).toBe(38);
  });

  it('fills the primary button with a gradient that keeps the button ink readable', () => {
    for (const mode of ['light', 'dark'] as const) {
      const { gradients, action } = getThemeTokens(mode);
      const stops = [...gradients.action.matchAll(/rgb\([^)]*\)|#[0-9A-F]{6}/gi)].map((m) => m[0]);
      expect(stops).toHaveLength(2);
      for (const stop of stops) expect(getContrastRatio(stop, action.primaryContrast)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('exposes reference surface tokens for icon bubbles, tracks, and search pills', () => {
    const dark = createAppTheme('dark');

    expect(theme.tokens.iconBubble).toBe('#FCEFE6');
    expect(theme.tokens.trackBg).toBe('#EDE4DC');
    expect(theme.tokens.searchPill).toBe('#FFFFFF');
    expect(dark.tokens.iconBubble).not.toBe(theme.tokens.iconBubble);
    expect(dark.tokens.trackBg).not.toBe(theme.tokens.trackBg);
    expect(dark.tokens.searchPill).not.toBe(theme.tokens.searchPill);
  });

  it('centralizes component proportions for cards, controls and overlays', () => {
    expect(theme.tokens.radius.panel).toBe(14);
    expect(theme.tokens.radius.control).toBe(10);
    expect(theme.tokens.control.md).toBe(38);
    expect(theme.tokens.control.lg).toBe(48);

    expect(theme.components?.MuiIconButton?.styleOverrides?.root).toBeDefined();
    expect(theme.components?.MuiToggleButton?.styleOverrides?.root).toBeDefined();
    expect(theme.components?.MuiDialog?.styleOverrides?.paper).toBeDefined();
    expect(theme.components?.MuiMenu?.styleOverrides?.paper).toBeDefined();
    expect(theme.components?.MuiTableCell?.styleOverrides?.head).toBeDefined();
    expect(theme.components?.MuiLinearProgress?.styleOverrides?.root).toBeDefined();
  });

  it('exposes a complete visual rhythm for type, spacing, icons and motion', () => {
    // sheet weights 400/600/700 render one step up in Manrope
    expect(theme.tokens.type.weight.regular).toBe(500);
    expect(theme.tokens.type.weight.heading).toBe(700);
    expect(theme.tokens.type.weight.display).toBe(800);
    expect(theme.tokens.space.card).toEqual({ xs: '20px', sm: '24px', md: '28px' });
    expect(theme.tokens.icon.md).toBe(20);
    expect(theme.tokens.icon.lg).toBe(24);
    expect(theme.tokens.motion.fast).toContain('cubic-bezier');
    expect(theme.tokens.focusRing).toContain('0 0 0 3px');
  });

  it('self-hosts the reference typeface and enables stable numeric alignment', () => {
    expect(theme.typography.fontFamily).toContain('Manrope Variable');
    expect(theme.typography.h4?.fontWeight).toBe(theme.tokens.type.weight.heading);
    expect(theme.typography.body2?.fontWeight).toBe(theme.tokens.type.weight.regular);
    expect(theme.typography.button?.fontWeight).toBe(theme.tokens.type.weight.label);
  });

  it('styles the remaining shared control families through MUI', () => {
    expect(theme.components?.MuiAutocomplete?.styleOverrides?.root).toBeDefined();
    expect(theme.components?.MuiMenuItem?.styleOverrides?.root).toBeDefined();
    expect(theme.components?.MuiAccordion?.styleOverrides?.root).toBeDefined();
    expect(theme.components?.MuiAccordionSummary?.styleOverrides?.root).toBeDefined();
    expect(theme.components?.MuiSlider?.styleOverrides?.root).toBeDefined();
    expect(theme.components?.MuiSnackbarContent?.styleOverrides?.root).toBeDefined();
  });

  it('overlaps Leaflet raster tiles globally so fractional scaling cannot reveal seams', () => {
    const baselineStyles = theme.components?.MuiCssBaseline?.styleOverrides as Record<string, unknown>;

    expect(baselineStyles['.leaflet-tile']).toEqual({
      width: '257px !important',
      height: '257px !important',
      mixBlendMode: 'normal !important',
    });
  });

  it('exposes semantic surface, status, chart, sport, and weather token groups', () => {
    expect(theme.tokens.status.success).toBe('#2E9E5B');
    expect(theme.tokens.status.info).toBe('#2687D9');
    expect(theme.palette.success.main).toBe(theme.tokens.action.success);
    expect(theme.palette.info.main).toBe(theme.tokens.action.info);
    expect(theme.tokens.chart.primary).toBe(theme.tokens.brand.strava);
    expect(theme.palette.primary.main).toBe(theme.tokens.action.primary);
    expect(theme.tokens.chart.secondary).toBe(theme.tokens.status.secondary);
    expect(theme.palette.secondary.main).toBe(theme.tokens.action.secondary);
    expect(theme.tokens.chart.pmc.CTL).toBe(theme.tokens.status.info);
    expect(theme.tokens.sport.cycling).toBe(theme.tokens.chart.primary);
    expect(theme.tokens.weather.metric.temperature).toBe(theme.tokens.chart.primary);
    expect(theme.tokens.surfaceElevated).toBe(theme.palette.background.paper);
  });

  it('changes surfaces and chart neutrals between modes while retaining accessible text', () => {
    const dark = createAppTheme('dark');

    expect(dark.tokens.canvas).not.toBe(theme.tokens.canvas);
    expect(dark.tokens.chart.grid).not.toBe(theme.tokens.chart.grid);
    expect(dark.palette.text.primary).not.toBe(theme.palette.text.primary);
    expect(dark.tokens.cardShadow).not.toBe(theme.tokens.cardShadow);
  });

  it('fixes the type scale to the sheet; only h1/h2 step down on phones', () => {
    const t = defaultTheme.typography;
    const px = (rem: unknown) => parseFloat(String(rem)) * 16;
    expect([t.h1, t.h2, t.h3, t.h4, t.body1, t.body2, t.caption].map((v) => px(v.fontSize))).toEqual([48, 32, 24, 18, 16, 14, 12]);
    expect(Object.keys(t.h1).some((k) => k.startsWith('@media'))).toBe(true);
    expect(Object.keys(t.h3).some((k) => k.startsWith('@media'))).toBe(false);
    for (const variant of ['display', 'hero', 'eyebrow', 'unit'] as const) expect(t[variant]).toBeDefined();
  });

  it('takes the dark canvas, surfaces, border, text and accent from the sheet hex', () => {
    const d = defaultTheme.tokens;
    expect([d.canvas, d.surfaceElevated, d.surfaceMuted, d.surfaceBorder]).toEqual(['#0B1118', '#111A23', '#1A2530', '#2A3542']);
    expect([defaultTheme.palette.text.primary, defaultTheme.palette.text.secondary]).toEqual(['#F6F8FA', '#A7B1BE']);
    expect([d.action.primary, d.action.primarySoft, d.onAccent]).toEqual(['#FF7A3D', '#FFB48A', '#0B1118']);
    expect([d.tone.success.fill, d.tone.info.fill, d.tone.warning.fill, d.tone.error.fill]).toEqual(['#22C55E', '#3B82F6', '#F59E0B', '#EF4444']);
  });

  it('keeps every status ink at AA on the dark canvas, surface and surface+', () => {
    const d = defaultTheme.tokens;
    for (const bg of [d.canvas, d.surfaceElevated, d.surfaceMuted]) {
      for (const { ink } of Object.values(d.tone)) expect(getContrastRatio(ink, bg)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(d.action.primaryInk, bg)).toBeGreaterThanOrEqual(4.5);
    }
    expect(getContrastRatio(d.onAccent, d.action.primary)).toBeGreaterThanOrEqual(4.5);
  });

  it('offers an italic display face and a soft accent in both modes', () => {
    for (const mode of ['light', 'dark'] as const) {
      const tokens = getThemeTokens(mode);
      expect(tokens.type.display).toMatchObject({ fontStyle: 'italic', fontWeight: 800 });
      expect(tokens.type.display.fontFamily).toContain('Plus Jakarta Sans Variable');
      expect(tokens.action.primarySoft).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it.each(['light', 'dark'] as const)('keeps small muted and accent text at AA on %s surfaces', (mode) => {
    const t = createAppTheme(mode);
    for (const bg of [t.tokens.canvas, t.tokens.surfaceMuted, t.tokens.surfaceElevated, ...(mode === 'light' ? [t.tokens.trackBg] : [])]) {
      expect(getContrastRatio(t.palette.text.secondary, bg)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(t.tokens.action.primaryInk, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
