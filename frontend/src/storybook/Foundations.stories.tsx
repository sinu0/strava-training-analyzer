import { Box, Stack, Typography } from '@mui/material';
import { ThemeProvider, type Theme, type TypographyVariant } from '@mui/material/styles';
import { useMemo, type ReactNode } from 'react';

import { createAppTheme, getAppThemeTokens, type AppColorMode, type AppThemeTokens } from '@/theme/theme';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The design tokens of the app, rendered live from `getThemeTokens(mode)` and `createAppTheme(mode)`
 * in `src/theme/theme.ts` — light and dark side by side. Nothing on this page is copied: change a
 * token and the page changes with it.
 *
 * **How to change the look**
 * - Colours, radii, spacing, typography, shadows, motion, glass, chart/zone/map colours →
 *   `getThemeTokens(mode)` in `src/theme/theme.ts`.
 * - Look and structure of a UI part → its file in `src/ui/*` (screens import it from `@/ui`).
 * - Raw MUI components (Button, Chip, Tabs, Slider…) → `components` overrides in `createAppTheme()`
 *   (see *Foundations/MUI overrides*).
 * - In components read tokens with `useTokens()` / `getAppThemeTokens(theme)`, never `theme.tokens.x`,
 *   and never type a `#hex` or `rgba(` outside `src/theme` (the ESLint guard rejects it).
 */
const meta = {
  title: 'Foundations/Tokens',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Renders `content` once per colour mode, each under its own real app theme. */
function BothModes({ content }: { content: (theme: Theme, tokens: AppThemeTokens) => ReactNode }) {
  const themes = useMemo(() => (['light', 'dark'] as AppColorMode[]).map((mode) => createAppTheme(mode)), []);
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' } }}>
      {themes.map((theme) => (
        <ThemeProvider key={theme.palette.mode} theme={theme}>
          <Box sx={{ bgcolor: 'background.default', color: 'text.primary', p: 3, minWidth: 0 }}>
            <Typography variant="overline" component="p" sx={{ color: 'text.secondary', mb: 2 }}>{theme.palette.mode}</Typography>
            {content(theme, getAppThemeTokens(theme))}
          </Box>
        </ThemeProvider>
      ))}
    </Box>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box sx={{ mb: 3 }}>
      <Typography variant="subtitle1" component="p" sx={{ mb: 1 }}>{title}</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 1.5 }}>{children}</Box>
    </Box>
  );
}

/** A colour (or gradient) sample with its token path and value. */
function Swatch({ name, value }: { name: string; value: string }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Box sx={{ height: 44, borderRadius: 2, background: value, border: '1px solid', borderColor: 'divider' }} />
      <Typography variant="caption" component="p" sx={{ fontWeight: 700, mt: 0.5 }} noWrap title={name}>{name}</Typography>
      <Typography variant="caption" component="p" sx={{ color: 'text.secondary', wordBreak: 'break-all' }}>{value}</Typography>
    </Box>
  );
}

function swatches(prefix: string, record: Record<string, string> | readonly string[]) {
  return Object.entries(record).map(([key, value]) => <Swatch key={key} name={`${prefix}.${key}`} value={value} />);
}

export const Palette: Story = {
  render: () => (
    <BothModes content={(theme, tokens) => {
      const { palette } = theme;
      return (
        <>
          <Group title="Roles (theme.palette)">
            {(['primary', 'secondary', 'success', 'warning', 'error', 'info'] as const).flatMap((role) => [
              <Swatch key={role} name={`${role}.main`} value={palette[role].main} />,
              <Swatch key={`${role}-c`} name={`${role}.contrastText`} value={palette[role].contrastText} />,
            ])}
          </Group>
          <Group title="Text, background, divider">
            <Swatch name="text.primary" value={palette.text.primary} />
            <Swatch name="text.secondary" value={palette.text.secondary} />
            <Swatch name="background.default" value={palette.background.default} />
            <Swatch name="background.paper" value={palette.background.paper} />
            <Swatch name="divider" value={palette.divider} />
          </Group>
          <Group title="Surfaces (tokens)">
            {(['canvas', 'surfaceElevated', 'surfaceMuted', 'surfaceSubtle', 'surfaceBorder', 'surfaceStrongBorder', 'iconBubble', 'trackBg', 'hoverOverlay', 'activeOverlay'] as const)
              .map((key) => <Swatch key={key} name={key} value={tokens[key]} />)}
          </Group>
          <Group title="Accent ink (tokens.action)">{swatches('action', tokens.action)}</Group>
          <Group title="Raw status (tokens.status)">{swatches('status', tokens.status)}</Group>
          <Group title="Gradients">{swatches('gradients', tokens.gradients)}</Group>
        </>
      );
    }} />
  ),
};

export const ChartColours: Story = {
  render: () => (
    <BothModes content={(_, tokens) => {
      const { chart } = tokens;
      return (
        <>
          <Group title="Series and axes">
            {(['primary', 'secondary', 'tertiary', 'grid', 'tick', 'tooltip', 'tooltipText', 'surface'] as const)
              .map((key) => <Swatch key={key} name={`chart.${key}`} value={chart[key]} />)}
          </Group>
          <Group title="PMC (CTL / ATL / TSB)">{swatches('chart.pmc', chart.pmc)}</Group>
          <Group title="Training effect benefit">{swatches('chart.benefit', chart.benefit)}</Group>
          <Group title="Lap intensity">{swatches('chart.intensity', chart.intensity)}</Group>
          <Group title="Load status">{swatches('chart.load', chart.load)}</Group>
          <Group title="Calendar heatmap">{swatches('chart.heatmap', chart.heatmap)}</Group>
          <Group title="Map series">{swatches('map.series', tokens.map.series)}</Group>
          <Group title="Sport">{swatches('sport', tokens.sport)}</Group>
        </>
      );
    }} />
  ),
};

export const TrainingZones: Story = {
  render: () => (
    <BothModes content={(_, tokens) => (
      <>
        <Group title="Power / HR zones (chart.zone)">{swatches('chart.zone', tokens.chart.zone)}</Group>
        <Stack direction="row" sx={{ height: 18, borderRadius: `${tokens.radius.pill}px`, overflow: 'hidden' }} aria-hidden>
          {Object.entries(tokens.chart.zone).map(([zone, color]) => <Box key={zone} sx={{ flex: 1, bgcolor: color }} />)}
        </Stack>
      </>
    )} />
  ),
};

const TYPE_VARIANTS: TypographyVariant[] = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'subtitle1', 'subtitle2', 'body1', 'body2', 'button', 'caption', 'overline'];

export const TypographyScale: Story = {
  render: () => (
    <BothModes content={(theme, tokens) => (
      <>
        <Stack spacing={2} sx={{ mb: 3 }}>
          {TYPE_VARIANTS.map((variant) => {
            const style = theme.typography[variant];
            return (
              <Box key={variant} sx={{ minWidth: 0 }}>
                <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
                  {variant} · {String(style.fontSize)} · {String(style.fontWeight)}
                </Typography>
                {/* Specimens are not document headings, so they render as paragraphs. */}
                <Typography variant={variant} component="p">Threshold 2×20 · 231 W NP</Typography>
              </Box>
            );
          })}
        </Stack>
        <Group title="Display italic (tokens.type.display over h1–h3 sizes)">
          {(['h1', 'h2', 'h3'] as const).map((variant, index) => (
            <Typography key={variant} variant={variant} component="p" sx={tokens.type.display}>
              {['Dzisiaj', 'Ustaw dostępność', '78%'][index]}
            </Typography>
          ))}
          <Typography component="p" sx={{ ...tokens.type.display, fontWeight: 400 }}>Zażółć gęślą jaźń · Brak oceny</Typography>
        </Group>
        <Group title="Sheet step → variant">
          {[['H1 48/700', 'h1'], ['H2 32/700', 'h3'], ['H3 24/700', 'h4'], ['H4 18/600', 'h5'], ['Body 16/400', 'body1'], ['Body S 14/400', 'body2'], ['Caption 12/600', 'caption']].map(([sheet, variant]) => (
            <Typography key={sheet} variant="body2" component="p">{sheet} → {variant}</Typography>
          ))}
        </Group>
        <Group title="Font weights (tokens.type.weight)">
          {Object.entries(tokens.type.weight).map(([name, weight]) => (
            <Typography key={name} component="p" sx={{ fontWeight: weight }}>{name} · {weight}</Typography>
          ))}
        </Group>
        <Group title="Tracking (tokens.type.tracking)">
          {Object.entries(tokens.type.tracking).map(([name, spacing]) => (
            <Typography key={name} component="p" sx={{ letterSpacing: spacing }}>{name} · {spacing}</Typography>
          ))}
        </Group>
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{theme.typography.fontFamily}</Typography>
      </>
    )} />
  ),
};

function Bar({ name, px }: { name: string; px: string }) {
  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
      <Typography variant="caption" component="p" sx={{ width: 150, flexShrink: 0 }}>{name}</Typography>
      <Box sx={{ width: px, height: 12, bgcolor: 'primary.main', borderRadius: 1 }} />
      <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{px}</Typography>
    </Stack>
  );
}

export const Spacing: Story = {
  render: () => (
    <BothModes content={(theme, tokens) => (
      <Stack spacing={3}>
        <Stack spacing={1}>
          <Typography variant="subtitle1" component="p">theme.spacing(n) — sx units</Typography>
          {[0.5, 1, 1.5, 2, 3, 4, 6, 8].map((step) => <Bar key={step} name={`${step}`} px={theme.spacing(step)} />)}
        </Stack>
        <Stack spacing={1}>
          <Typography variant="subtitle1" component="p">tokens.space (responsive by breakpoint)</Typography>
          {Object.entries(tokens.space).map(([name, value]) => (
            typeof value === 'string'
              ? <Bar key={name} name={name} px={value} />
              : Object.entries(value).map(([bp, px]) => <Bar key={`${name}-${bp}`} name={`${name}.${bp}`} px={px} />)
          ))}
        </Stack>
        <Stack spacing={1}>
          <Typography variant="subtitle1" component="p">Control and icon sizes</Typography>
          {Object.entries(tokens.control).map(([name, px]) => <Bar key={name} name={`control.${name}`} px={`${px}px`} />)}
          {Object.entries(tokens.icon).map(([name, px]) => <Bar key={name} name={`icon.${name}`} px={`${px}px`} />)}
        </Stack>
      </Stack>
    )} />
  ),
};

export const Radii: Story = {
  render: () => (
    <BothModes content={(_, tokens) => (
      <Stack direction="row" useFlexGap sx={{ gap: 2, flexWrap: 'wrap' }}>
        {Object.entries(tokens.radius).map(([name, radius]) => (
          <Box key={name} sx={{ textAlign: 'center' }}>
            <Box sx={{ width: 96, height: 64, bgcolor: 'background.paper', border: '1px solid', borderColor: tokens.surfaceStrongBorder, borderRadius: `${radius}px` }} />
            <Typography variant="caption" component="p">{name} · {radius}px</Typography>
          </Box>
        ))}
      </Stack>
    )} />
  ),
};

export const ShadowsAndElevation: Story = {
  render: () => (
    <BothModes content={(_, tokens) => (
      <Stack direction="row" useFlexGap sx={{ gap: 3, flexWrap: 'wrap', p: 1 }}>
        {([
          ['cardShadow', tokens.cardShadow],
          ['cardShadowHover', tokens.cardShadowHover],
          ['glow.accent', tokens.glow.accent],
          ['glow.success', tokens.glow.success],
          ['focusRing', tokens.focusRing],
          ['media.actionShadow', tokens.media.actionShadow],
        ] as const).map(([name, shadow]) => (
          <Box key={name} sx={{ width: 150 }}>
            <Box sx={{ height: 72, bgcolor: 'background.paper', borderRadius: `${tokens.radius.panel}px`, boxShadow: shadow }} />
            <Typography variant="caption" component="p" sx={{ mt: 1, fontWeight: 700 }}>{name}</Typography>
            <Typography variant="caption" component="p" sx={{ color: 'text.secondary', wordBreak: 'break-all' }}>{shadow}</Typography>
          </Box>
        ))}
      </Stack>
    )} />
  ),
};

export const GlassAndMotion: Story = {
  render: () => (
    <BothModes content={(_, tokens) => (
      <Stack spacing={3}>
        <Box sx={{ p: 3, borderRadius: `${tokens.radius.card}px`, background: `${tokens.heroScrim}, ${tokens.media.backdrop}`, display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          {(['bg', 'bgStrong'] as const).map((key) => (
            <Box key={key} sx={{ px: 2, py: 1.5, borderRadius: `${tokens.radius.control}px`, bgcolor: tokens.glass[key], border: `1px solid ${tokens.glass.border}`, backdropFilter: tokens.glass.blur, color: tokens.media.ink }}>
              <Typography variant="caption" component="p" sx={{ color: 'inherit', fontWeight: 700 }}>glass.{key}</Typography>
              <Typography variant="caption" component="p" sx={{ color: tokens.media.inkMuted }}>{tokens.glass[key]} · {tokens.glass.blur}</Typography>
            </Box>
          ))}
        </Box>
        <Group title="Media ink (over photography)">{swatches('media', { ink: tokens.media.ink, inkMuted: tokens.media.inkMuted, inkQuiet: tokens.media.inkQuiet, actionBg: tokens.media.actionBg, backdrop: tokens.media.backdrop })}</Group>
        <Stack spacing={1}>
          <Typography variant="subtitle1" component="p">Motion (hover the bars)</Typography>
          {Object.entries(tokens.motion).map(([name, timing]) => (
            <Box key={name} sx={{ '&:hover > div': { width: '100%' } }}>
              <Typography variant="caption" component="p">motion.{name} · {timing}</Typography>
              <Box sx={{ width: '20%', height: 10, bgcolor: 'secondary.main', borderRadius: 1, transition: `width ${timing}` }} />
            </Box>
          ))}
        </Stack>
      </Stack>
    )} />
  ),
};
