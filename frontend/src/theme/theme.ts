import { createTheme, darken, lighten, type Theme, type TypographyStyle } from '@mui/material/styles';

export type AppColorMode = 'light' | 'dark';

/** Text face; the display italic (`tokens.type.display`) comes from a second family, see `theme/fonts.ts`. */
const TEXT_FONT = '"Manrope Variable", Manrope, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const DISPLAY_FONT = `"Plus Jakarta Sans Variable", ${TEXT_FONT}`;
const PHONE = '@media (max-width:599.95px)';

const STATUS = {
  accent: '#FC4C02',
  success: '#2E9E5B',
  successLight: '#46B978',
  warning: '#C98516',
  warningStrong: '#A96808',
  error: '#D84444',
  info: '#2687D9',
  neutral: '#788596',
  muted: '#596575',
  secondary: '#16A6C8',
  highlight: '#8A62D4',
  sunny: '#E6A500',
  brand: '#FC4C02',
  garmin: '#00A7C7',
} as const;

/**
 * Values that describe a surface rather than a product feature belong here.
 * Components should read them from `theme.tokens`, never duplicate a dark hex.
 */
export const getThemeTokens = (mode: AppColorMode) => {
  const isLight = mode === 'light';
  // dark values are the component sheet hex (docs/design/redesign/components-sheet.webp, "Paleta kolorów")
  const canvas = isLight ? '#FBF6F1' : '#0B1118';
  const elevated = isLight ? '#FFFFFF' : '#111A23';
  const muted = isLight ? '#F6EEE7' : '#1A2530';
  const ink = isLight ? '#111827' : '#F6F8FA';
  const quietInk = isLight ? '#57626F' : '#A7B1BE';
  const border = isLight ? 'rgba(62, 43, 26, 0.08)' : '#2A3542';
  const fastMotion = '160ms cubic-bezier(0.2, 0, 0, 1)';
  const standardMotion = '220ms cubic-bezier(0.2, 0, 0, 1)';
  const action = {
    primary: isLight ? '#D93F00' : '#FF7A3D',
    /** Accent used for small text (eyebrows, links) where it must reach 4.5:1 on the canvas. */
    primaryInk: isLight ? '#B23600' : '#FF7A3D',
    /** Light accent (sheet "Akcent (jasny)"): gradient ends, highlights, tag text. */
    primarySoft: isLight ? '#FF9F66' : '#FFB48A',
    primaryContrast: isLight ? '#FFFFFF' : '#0B1118',
    secondary: isLight ? '#08758D' : '#54D0EB',
    secondaryContrast: '#0B1118',
    // status text (ink); the sheet hex fills are in `tone` below
    success: isLight ? '#237A49' : '#4ADE80',
    warning: isLight ? '#7F4C00' : '#FBBF24',
    error: isLight ? '#B93333' : '#F87171',
    info: isLight ? '#176BAD' : '#60A5FA',
    statusContrast: isLight ? '#FFFFFF' : '#0B1118',
  } as const;
  /** Status colours in two tiers: `fill` (sheet hex: bars, dots, chip borders, icons, chart fills) and `ink` (text, AA on every surface). */
  const tone = {
    success: { fill: isLight ? STATUS.success : '#22C55E', ink: action.success },
    info: { fill: isLight ? STATUS.info : '#3B82F6', ink: action.info },
    warning: { fill: isLight ? STATUS.warning : '#F59E0B', ink: action.warning },
    error: { fill: isLight ? STATUS.error : '#EF4444', ink: action.error },
  } as const;

  return {
    mode,
    tone,
    /** `Panel` surfaces, sampled from the sheets: section panel, nested inset box, accent band, divider. */
    panel: isLight ? {
      bg: elevated,
      border,
      shadow: '0 24px 56px rgba(90, 60, 40, 0.10)',
      heroGlow: 'radial-gradient(circle at 100% 0%, rgba(252,76,2,0.10), transparent 46%)',
      inset: muted,
      insetBorder: border,
      band: elevated,
      bandBorder: 'rgba(217,63,0,0.55)',
      bandGlow: '0 10px 28px rgba(217,63,0,0.12)',
      divider: border,
    } : {
      bg: 'linear-gradient(180deg, #14202C 0%, #0F1B25 45%, #0D1822 100%)',
      border: '#333F4B',
      shadow: '0 0 0 1px rgba(0,0,0,0.35), 0 14px 34px rgba(0,0,0,0.30)',
      heroGlow: 'radial-gradient(circle at 100% 0%, rgba(255,122,61,0.14), transparent 46%)',
      inset: 'linear-gradient(180deg, #16212D 0%, #111C28 55%, #0E1925 100%)',
      insetBorder: '#3D4855',
      band: '#1B2029',
      bandBorder: 'rgba(255,122,61,0.78)',
      bandGlow: 'inset 0 0 22px rgba(255,122,61,0.16), 0 0 18px rgba(255,122,61,0.10)',
      divider: '#26323E',
    },
    surfaceBorder: border,
    surfaceSubtle: isLight ? 'rgba(17, 24, 39, 0.03)' : 'rgba(255,255,255,0.025)',
    surfaceStrongBorder: isLight ? 'rgba(26, 43, 62, 0.18)' : 'rgba(91, 108, 129, 0.78)',
    hoverOverlay: isLight ? 'rgba(17, 24, 39, 0.045)' : 'rgba(255,255,255,0.045)',
    activeOverlay: 'rgba(252,76,2,0.11)',
    surfaceElevated: elevated,
    surfaceMuted: muted,
    canvas,
    topBar: isLight ? 'rgba(251,246,241,0.88)' : 'rgba(8,16,24,0.82)',
    iconBubble: isLight ? '#FCEFE6' : 'rgba(255,255,255,0.05)',
    /** Frosted surfaces placed over photography (hero pills, floating stats). */
    glass: {
      bg: 'rgba(255,255,255,0.18)',
      bgStrong: 'rgba(255,255,255,0.26)',
      border: 'rgba(255,255,255,0.25)',
      blur: 'blur(12px)',
    },
    /** Coloured light around accent elements (brand mark, active nav, live status). */
    glow: {
      accent: '0 10px 28px rgba(252,76,2,0.26)',
      accentIcon: 'drop-shadow(0 0 8px rgba(255,107,53,0.32))',
      success: '0 0 10px rgba(63,185,80,0.55)',
    },
    /** Soft shadow under floating weather/map icons. */
    iconShadow: 'drop-shadow(0 5px 10px rgba(15, 23, 42, 0.22))',
    /** Dark floating toolbar used over content in edit modes (same in both modes). */
    inverse: { bg: 'rgba(17,24,39,0.94)', ink: '#FFFFFF' },
    /** Ink placed on the solid accent (brand gradient, solid pills). */
    onAccent: isLight ? '#FFFFFF' : '#0B1118',
    /** Ink for content that sits on photography or a dark scrim, in both modes. */
    media: {
      ink: '#FFFFFF',
      inkMuted: 'rgba(255,255,255,0.78)',
      inkQuiet: 'rgba(255,255,255,0.66)',
      actionBg: '#FFFFFF',
      actionInk: '#111827',
      actionShadow: '0 14px 30px rgba(5,10,16,0.35)',
      inkDisabled: 'rgba(255,255,255,0.3)',
      surface: 'rgba(255,255,255,0.04)',
      /** Dark backdrops for lightboxes, stories and controls laid over images. */
      backdrop: 'rgba(4,8,12,0.98)',
      control: 'rgba(0,0,0,0.38)',
      controlHover: 'rgba(0,0,0,0.55)',
      controlDisabled: 'rgba(0,0,0,0.2)',
      hairline: 'rgba(255,255,255,0.12)',
      pageDot: 'rgba(255,255,255,0.16)',
      fadeBottom: 'linear-gradient(180deg, rgba(6,12,18,0) 0%, rgba(6,12,18,0.88) 100%)',
      fadeBottomStrong: 'linear-gradient(180deg, rgba(4,8,12,0) 0%, rgba(4,8,12,0.94) 52%, rgba(4,8,12,0.98) 100%)',
      thumbnailBg: '#0D1117',
      dialogShadow: '0 24px 80px rgba(0,0,0,0.6)',
      /** Full-bleed backgrounds of the season story slides. */
      storyGradients: [
        'linear-gradient(135deg, #1565C0 0%, #E65100 100%)',
        'linear-gradient(135deg, #4A148C 0%, #1A237E 100%)',
        'linear-gradient(135deg, #1B5E20 0%, #F57F17 100%)',
        'linear-gradient(135deg, #BF360C 0%, #880E4F 100%)',
      ],
    },
    trackBg: isLight ? '#EDE4DC' : 'rgba(255,255,255,0.08)',
    searchPill: elevated,
    radius: {
      control: 10,
      panel: 14,
      card: 14,
      inset: 12,
      hero: 30,
      pill: 999,
    },
    space: {
      card: { xs: '20px', sm: '24px', md: '28px' },
      section: { xs: '24px', sm: '28px', md: '36px' },
      page: { xs: '16px', sm: '24px', md: '32px', xl: '40px' },
      cluster: '12px',
      inline: '8px',
    },
    // sheet "Przyciski": buttons and icon actions are 38 px tall
    control: {
      sm: 32,
      md: 38,
      /** search field, select */
      input: 40,
      lg: 48,
    },
    icon: {
      xs: 14,
      sm: 18,
      md: 20,
      lg: 24,
      xl: 28,
    },
    type: {
      /** Italic bold display for screen titles and hero values; apply over an `h1`–`h3` size. */
      display: { fontFamily: DISPLAY_FONT, fontStyle: 'italic', fontWeight: 800, letterSpacing: '-0.03em' },
      // Manrope renders a step lighter than the sheet's face, so each sheet weight maps one step up (400→500, 600→700, 700→800)
      weight: {
        regular: 500,
        medium: 600,
        label: 700,
        heading: 700,
        display: 800,
        /** Large numeric readouts stay lighter than headings, as in the reference dashboard. */
        metric: 560,
      },
      tracking: {
        tight: '-0.03em',
        heading: '-0.02em',
        label: '0.01em',
        eyebrow: '0.075em',
      },
    },
    motion: {
      fast: fastMotion,
      standard: standardMotion,
    },
    pageGlow: isLight
      ? 'radial-gradient(circle at 88% 4%, rgba(252,76,2,0.06), transparent 26%), radial-gradient(circle at 48% 94%, rgba(22,166,200,0.045), transparent 30%)'
      : 'radial-gradient(circle at 88% 4%, rgba(252,76,2,0.09), transparent 25%), radial-gradient(circle at 48% 94%, rgba(22,166,200,0.05), transparent 30%)',
    heroScrim: isLight
      ? 'linear-gradient(90deg, rgba(8,16,24,0.78) 0%, rgba(8,16,24,0.38) 56%, rgba(8,16,24,0.12) 100%)'
      : 'linear-gradient(90deg, rgba(5,10,16,0.86) 0%, rgba(5,10,16,0.48) 57%, rgba(5,10,16,0.18) 100%)',
    cardShadow: isLight ? '0 24px 56px rgba(90, 60, 40, 0.10)' : '0 12px 34px rgba(0,0,0,0.18)',
    cardShadowHover: isLight ? '0 32px 68px rgba(90, 60, 40, 0.15)' : '0 20px 48px rgba(0,0,0,0.28)',
    transition: `all ${standardMotion}`,
    focusRing: `0 0 0 3px ${isLight ? 'rgba(252,76,2,0.20)' : 'rgba(255,128,81,0.28)'}`,
    status: STATUS,
    podium: {
      gold: isLight ? '#A96808' : '#FFD166',
      silver: isLight ? '#657184' : '#CBD5E1',
      bronze: isLight ? '#9A4F24' : '#E09A62',
    },
    action,
    chart: {
      primary: isLight ? '#FC4C02' : '#FF7A3D',
      secondary: '#16A6C8',
      tertiary: '#2687D9',
      grid: isLight ? '#D9E2EC' : '#2A3848',
      tooltip: elevated,
      tooltipText: ink,
      tick: quietInk,
      surface: muted,
      // sheet 2 "Strefy mocy": two blues, yellow, orange, red
      zone: {
        Z1: '#4FAEFA', Z2: '#1E9BFF', Z3: '#FEC200', Z4: '#FD742E',
        Z5: '#F94F4B', Z6: '#9A61E4', Z7: '#DB4A9A',
      },
      pmc: { CTL: '#2687D9', ATL: '#D84444', TSB: '#2E9E5B' },
      /** Primary physiological benefit of a session (training effect). */
      benefit: {
        RECOVERY: STATUS.success, ENDURANCE: STATUS.info, TEMPO: STATUS.warning, THRESHOLD: STATUS.accent,
        VO2MAX: STATUS.error, ANAEROBIC: '#DB4A9A', SPRINT: STATUS.highlight,
      },
      /** Activity-calendar intensity levels, from empty day to the heaviest. */
      heatmap: isLight
        ? ['#EBEDF0', '#9BE9A8', '#40C463', '#30A14E', '#216E39']
        : ['#1E2936', '#0E4429', '#006D32', '#26A641', '#39D353'],
      /** Lap intensity classes. */
      intensity: { VO2: STATUS.error, THRESHOLD: STATUS.warning, ENDURANCE: STATUS.info, RECOVERY: STATUS.success, UNKNOWN: STATUS.neutral },
      load: {
        OPTIMAL: '#2E9E5B', UNDER: '#C98516', OVER: '#A96808', DANGER: '#D84444',
        INSUFFICIENT: '#788596', NO_DATA: '#596575', FUTURE: '#2687D9', CTL: '#8A62D4',
      },
    },
    /** Route drawings, previews and interactive maps. */
    map: {
      route: isLight ? '#FC4C02' : '#FF8051',
      road: isLight ? '#DCE3E9' : '#2A3948',
      canvas: isLight ? '#F7F9FB' : 'rgba(8,13,19,0.65)',
      canvasGlow: isLight
        ? 'radial-gradient(circle at 66% 40%, rgba(22,166,200,0.10), transparent 52%), linear-gradient(145deg, #FFFFFF, #EEF3F6)'
        : 'radial-gradient(circle at 50% 50%, rgba(22,166,200,0.12), transparent 64%)',
      halo: isLight ? '#FFFFFF' : '#071018',
      endpoint: '#FFFFFF',
      inactive: '#8B949E',
      highlight: '#FF6B35',
      /** Low → mid → high gradient for metric-coloured tracks (speed, power, HR). */
      heat: { low: '#3B82F6', mid: '#FF6B35', high: '#D90429' },
      overlayBg: 'rgba(8,12,18,0.76)',
      overlayBorder: 'rgba(255,255,255,0.12)',
      /** Route planner specifics. */
      waypointStart: '#2E7D32',
      waypointEnd: '#C62828',
      pathShadow: '#0F172A',
      pathHighlight: '#FF6B6B',
      alternative: '#3B82F6',
      /** Colours for comparing several routes or efforts on one map. */
      series: ['#FF6B35', '#31C4F3', '#8B5CF6', '#22C55E'],
      context: '#64748B',
      location: { active: '#FF6B35', inactive: '#58A6FF', route: '#FF8051' },
      densityStops: [
        { stop: 0, color: '#1A237E' },
        { stop: 0.35, color: STATUS.accent },
        { stop: 0.7, color: '#FF2020' },
        { stop: 1, color: '#FF1744' },
      ],
    },
    /** `ReadinessGauge` arc (sheet 1 "Wskaźnik gotowości"): deep orange → accent → amber over a slate track. */
    gauge: { track: isLight ? '#E6DDD5' : '#334252', from: '#EE5A0A', mid: action.primary, to: '#FFAE3C' },
    /** Health signals. */
    health: { hrv: '#39D353', bodyBattery: '#FFA657' },
    profileHero: `linear-gradient(135deg, ${canvas} 0%, #152131 50%, #0B2036 100%)`,
    sport: { cycling: '#FC4C02', running: '#2E9E5B', swimming: '#2687D9', walking: '#C98516', strength: '#C98516', default: '#C98516' },
    weather: {
      score: { excellent: '#22A65A', good: '#C98516', poor: '#D84444', severe: '#252B34' },
      metric: { temperature: '#FC4C02', wind: '#2687D9', precipitation: '#16A6C8', sun: '#E6A500' },
      icon: { sunny: '#E6A500', cloud: '#788596', rain: '#2687D9', snow: '#2687D9', storm: '#D84444' },
    },
    brand: {
      strava: '#FC4C02', stravaLight: '#FF8051', stravaHover: '#D93F00', stravaHoverLight: '#F26A37',
      garmin: '#00A7C7', garminHover: '#008BA7', ai: '#8A62D4', aiDark: '#6F46C1', aiHover: '#7450BE', aiHoverDark: '#5D35A7',
    },
    gradients: {
      strava: 'linear-gradient(135deg, #FC4C02 0%, #FF8051 100%)',
      stravaHover: 'linear-gradient(135deg, #D93F00 0%, #F26A37 100%)',
      ai: 'linear-gradient(135deg, #8A62D4 0%, #6F46C1 100%)',
      aiHover: 'linear-gradient(135deg, #7450BE 0%, #5D35A7 100%)',
      /** Primary button fill: a subtle sweep away from `action.primary` that only raises ink contrast. */
      action: isLight
        ? `linear-gradient(135deg, ${action.primary} 0%, ${darken(action.primary, 0.12)} 100%)`
        : `linear-gradient(180deg, ${lighten(action.primary, 0.06)} 0%, ${action.primary} 100%)`,
      actionHover: isLight
        ? `linear-gradient(135deg, ${darken(action.primary, 0.08)} 0%, ${darken(action.primary, 0.2)} 100%)`
        : `linear-gradient(180deg, ${lighten(action.primary, 0.16)} 0%, ${lighten(action.primary, 0.08)} 100%)`,
    },
  } as const;
};

export type AppThemeTokens = ReturnType<typeof getThemeTokens>;

/**
 * Returns application tokens even when a component is embedded under MUI's
 * bare default theme (for example in isolated tests or external previews).
 */
export function getAppThemeTokens(theme: Theme): AppThemeTokens {
  const candidate = (theme as Theme & { tokens?: AppThemeTokens }).tokens;
  return candidate ?? getThemeTokens(theme.palette.mode === 'dark' ? 'dark' : 'light');
}

export function createAppTheme(mode: AppColorMode = 'dark', loadingLabel = 'Loading…'): Theme {
  const tokens = getThemeTokens(mode);
  const isLight = mode === 'light';
  const actionAccent = tokens.action.primary;
  const actionContrast = tokens.action.primaryContrast;
  const textPrimary = isLight ? '#111827' : '#F6F8FA';
  const theme = createTheme({
    palette: {
      mode,
      primary: { main: actionAccent, contrastText: actionContrast },
      secondary: { main: tokens.action.secondary, contrastText: tokens.action.secondaryContrast },
      background: { default: tokens.canvas, paper: tokens.surfaceElevated },
      text: { primary: textPrimary, secondary: tokens.chart.tick },
      divider: tokens.surfaceBorder,
      success: { main: tokens.action.success, light: STATUS.successLight, contrastText: tokens.action.statusContrast },
      warning: { main: tokens.action.warning, dark: STATUS.warningStrong, contrastText: tokens.action.statusContrast },
      error: { main: tokens.action.error, contrastText: tokens.action.statusContrast },
      info: { main: tokens.action.info, contrastText: tokens.action.statusContrast },
    },
    typography: {
      fontFamily: TEXT_FONT,
      allVariants: { fontVariantNumeric: 'tabular-nums', textRendering: 'optimizeLegibility' },
      // sheet "Typografia": fixed sizes; only h1/h2 step down on phones
      h1: { fontWeight: tokens.type.weight.display, fontSize: '3rem', letterSpacing: tokens.type.tracking.heading, lineHeight: 1.1, [PHONE]: { fontSize: '2.25rem' } },
      h2: { fontWeight: tokens.type.weight.display, fontSize: '2rem', letterSpacing: tokens.type.tracking.heading, lineHeight: 1.2, [PHONE]: { fontSize: '1.625rem' } },
      h3: { fontWeight: tokens.type.weight.display, fontSize: '1.5rem', letterSpacing: '-0.01em', lineHeight: 1.25 },
      h4: { fontWeight: tokens.type.weight.heading, fontSize: '1.125rem', letterSpacing: '-0.005em', lineHeight: 1.35 },
      h5: { fontWeight: tokens.type.weight.heading, fontSize: 'clamp(1.08rem, 1rem + 0.38vw, 1.3rem)', letterSpacing: '-0.012em', lineHeight: 1.3 },
      h6: { fontWeight: tokens.type.weight.heading, fontSize: '1rem', letterSpacing: '-0.008em', lineHeight: 1.4 },
      subtitle1: { fontWeight: tokens.type.weight.label, lineHeight: 1.48 },
      subtitle2: { fontWeight: tokens.type.weight.label, fontSize: '0.78rem', letterSpacing: tokens.type.tracking.label, lineHeight: 1.4 },
      body1: { fontWeight: tokens.type.weight.regular, fontSize: '1rem', lineHeight: 1.5 },
      body2: { fontWeight: tokens.type.weight.regular, fontSize: '0.875rem', lineHeight: 1.45 },
      button: { fontWeight: tokens.type.weight.label, fontSize: '0.875rem', letterSpacing: 0, lineHeight: 1.35, textTransform: 'none' },
      caption: { fontWeight: tokens.type.weight.label, fontSize: '0.75rem', lineHeight: 1.4, letterSpacing: '0.01em' },
      overline: { fontWeight: tokens.type.weight.label, fontSize: '0.7rem', lineHeight: 1.6, letterSpacing: tokens.type.tracking.eyebrow },
      // screens pick one of these instead of setting sizes
      display: { ...tokens.type.display, fontSize: '3.5rem', lineHeight: 1.05, [PHONE]: { fontSize: '2.5rem' } },
      hero: { ...tokens.type.display, fontSize: '3.25rem', lineHeight: 1 },
      // italic name in lists and tiles (history rows, workout tile)
      displaySmall: { ...tokens.type.display, fontSize: '1.375rem', lineHeight: 1.25 },
      eyebrow: { fontWeight: tokens.type.weight.label, fontSize: '0.75rem', lineHeight: 1.4, letterSpacing: '0.18em', textTransform: 'uppercase' },
      unit: { fontFamily: TEXT_FONT, fontSize: '0.6em', fontStyle: 'normal', fontWeight: tokens.type.weight.label, letterSpacing: 0 },
    },
    // MUI multiplies numeric `sx.borderRadius` values by this base unit.
    // Keep the standard 8px scale so local values such as `borderRadius: 3`
    // resolve to the intended 24px, while the named tokens below continue to
    // define the exact radii for shared surfaces and controls.
    shape: { borderRadius: 8 },
    components: {
      // spinners and bars without their own aria-label are loading indicators; give them a name
      MuiCircularProgress: { defaultProps: { 'aria-label': loadingLabel } },
      // h5/h6/subtitles are visual sizes, not outline levels: real headings use h1–h4 or `component`
      MuiTypography: { defaultProps: { variantMapping: { h5: 'p', h6: 'p', subtitle1: 'p', subtitle2: 'p', display: 'p', displaySmall: 'p', hero: 'p', eyebrow: 'p', unit: 'span' } } },
      MuiCssBaseline: {
        styleOverrides: {
          html: { colorScheme: mode },
          body: {
            backgroundColor: tokens.canvas,
            backgroundImage: tokens.pageGlow,
            backgroundAttachment: 'fixed',
            scrollbarColor: `${tokens.surfaceStrongBorder} ${tokens.canvas}`,
            scrollPaddingBottom: 'calc(88px + env(safe-area-inset-bottom))',
            WebkitFontSmoothing: 'antialiased',
            MozOsxFontSmoothing: 'grayscale',
          },
          'button, input, textarea, select': { font: 'inherit' },
          ':focus-visible': { outline: `2px solid ${tokens.chart.primary}`, outlineOffset: 3 },
          // recharts makes the chart svg focusable; a mouse drag left the browser's grey ring around it
          '.recharts-surface:focus:not(:focus-visible)': { outline: 'none' },
          '::selection': { backgroundColor: 'rgba(252,76,2,0.28)', color: '#FFFFFF' },
          '.leaflet-tile': {
            width: '257px !important',
            height: '257px !important',
            mixBlendMode: 'normal !important',
          },
          '.recharts-wrapper': {
            fontFamily: 'inherit',
            '& .recharts-cartesian-grid-horizontal line': {
              stroke: tokens.chart.grid,
              strokeDasharray: '2 5',
            },
            '& .recharts-cartesian-grid-vertical line': { stroke: 'transparent' },
            '& .recharts-cartesian-axis-line, & .recharts-cartesian-axis-tick-line': { stroke: 'transparent' },
            '& .recharts-cartesian-axis-tick-value': {
              fill: `${tokens.chart.tick} !important`,
              fontSize: '11px',
              fontWeight: tokens.type.weight.medium,
            },
            '& .recharts-legend-item-text': {
              color: `${tokens.chart.tick} !important`,
              fontSize: '12px',
              fontWeight: tokens.type.weight.label,
            },
            '& .recharts-default-tooltip': {
              backgroundColor: `${tokens.surfaceElevated} !important`,
              border: `1px solid ${tokens.surfaceBorder} !important`,
              borderRadius: '16px !important',
              boxShadow: `${tokens.cardShadow} !important`,
              padding: '11px 13px !important',
            },
          },
          '@keyframes sectionFadeInUp': {
            from: { transform: 'translateY(8px)' }, to: { transform: 'translateY(0)' },
          },
          '@media (prefers-reduced-motion: reduce)': {
            '*, *::before, *::after': {
              animationDuration: '0.01ms !important', animationIterationCount: '1 !important', scrollBehavior: 'auto !important', transitionDuration: '0.01ms !important',
            },
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            border: `1px solid ${tokens.surfaceBorder}`,
            borderRadius: tokens.radius.card,
            boxShadow: tokens.cardShadow,
            transition: tokens.transition,
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            borderRadius: tokens.radius.panel,
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: tokens.radius.control,
            textTransform: 'none',
            fontWeight: tokens.type.weight.label,
            minHeight: tokens.control.md,
            paddingLeft: 18,
            paddingRight: 18,
            whiteSpace: 'nowrap',
            transition: tokens.transition,
            '&.Mui-disabled': { opacity: 0.46 },
            variants: [
              // Sheet "Główny": filled orange with a subtle gradient; the image is dropped when disabled.
              {
                props: { variant: 'contained', color: 'primary' },
                style: {
                  backgroundImage: tokens.gradients.action,
                  '&:hover': { backgroundImage: tokens.gradients.actionHover },
                  '&.Mui-disabled': { backgroundImage: 'none' },
                },
              },
              // Sheet "Drugorzędny": neutral outline — orange stays reserved for the one primary action.
              { props: { variant: 'outlined', color: 'primary' }, style: { color: textPrimary, backgroundColor: tokens.surfaceSubtle } },
            ],
          },
          sizeSmall: { minHeight: tokens.control.sm, paddingLeft: 12, paddingRight: 12, fontSize: '0.8125rem' },
          sizeLarge: { minHeight: tokens.control.lg, paddingLeft: 24, paddingRight: 24 },
          contained: {
            boxShadow: isLight ? '0 10px 22px rgba(252,76,2,0.22)' : '0 6px 18px rgba(255,122,61,0.18)',
            '&:hover': { boxShadow: isLight ? '0 14px 28px rgba(252,76,2,0.30)' : '0 8px 22px rgba(255,122,61,0.26)' },
          },
          outlined: {
            borderColor: tokens.surfaceStrongBorder,
            '&:hover': { borderColor: tokens.chart.primary, backgroundColor: tokens.activeOverlay },
          },
          // text buttons are inline links ("Szczegóły →" in a panel header)
          text: { minHeight: tokens.control.sm, paddingLeft: 6, paddingRight: 6, '&:hover': { backgroundColor: tokens.hoverOverlay } },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            width: tokens.control.md,
            height: tokens.control.md,
            borderRadius: '50%',
            transition: tokens.transition,
            '&:hover': { backgroundColor: tokens.hoverOverlay },
            '&:focus-visible': { boxShadow: tokens.focusRing },
            '&.Mui-disabled': { opacity: 0.42 },
            '& .MuiSvgIcon-root': { fontSize: tokens.icon.lg },
          },
          sizeSmall: {
            width: tokens.control.sm,
            height: tokens.control.sm,
            '& .MuiSvgIcon-root': { fontSize: tokens.icon.sm },
          },
          sizeLarge: {
            width: tokens.control.lg,
            height: tokens.control.lg,
            '& .MuiSvgIcon-root': { fontSize: tokens.icon.lg },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { height: 28, borderRadius: tokens.radius.pill, fontWeight: tokens.type.weight.label, letterSpacing: tokens.type.tracking.label },
          sizeSmall: { height: 28, fontSize: '0.72rem' },
        },
      },
      MuiInputBase: {
        styleOverrides: {
          root: { fontWeight: tokens.type.weight.medium },
          input: {
            '&::placeholder': { color: tokens.chart.tick, opacity: 0.82 },
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            backgroundColor: tokens.surfaceSubtle,
            borderRadius: tokens.radius.control,
            minHeight: 48,
            transition: tokens.transition,
            '& .MuiOutlinedInput-notchedOutline': { borderColor: tokens.surfaceBorder },
            '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: tokens.surfaceStrongBorder },
            '&.Mui-focused': {
              backgroundColor: tokens.surfaceElevated,
              boxShadow: tokens.focusRing,
              '& .MuiOutlinedInput-notchedOutline': { borderColor: tokens.chart.primary, borderWidth: 2 },
            },
            '&.Mui-disabled': { backgroundColor: tokens.surfaceSubtle, opacity: 0.62 },
            '&.MuiInputBase-sizeSmall': { minHeight: 40 },
          },
          input: { paddingTop: 12, paddingBottom: 12, fontWeight: 500 },
          sizeSmall: { paddingTop: 8, paddingBottom: 8 },
        },
      },
      MuiInputLabel: {
        styleOverrides: {
          root: { color: tokens.chart.tick, fontWeight: 600 },
          shrink: { fontWeight: 700 },
        },
      },
      MuiFormHelperText: {
        styleOverrides: { root: { marginLeft: 4, marginTop: 6, fontWeight: 500, lineHeight: 1.4 } },
      },
      MuiCheckbox: {
        styleOverrides: {
          root: {
            padding: 8,
            color: tokens.chart.tick,
            '&.Mui-checked, &.MuiCheckbox-indeterminate': { color: tokens.chart.primary },
          },
        },
      },
      MuiRadio: {
        styleOverrides: {
          root: {
            padding: 8,
            color: tokens.chart.tick,
            '&.Mui-checked': { color: tokens.chart.primary },
          },
        },
      },
      MuiSwitch: {
        styleOverrides: {
          root: { width: 44, height: 28, padding: 2 },
          switchBase: {
            padding: 6,
            '&.Mui-checked': {
              color: '#FFFFFF',
              transform: 'translateX(16px)',
              '& + .MuiSwitch-track': { backgroundColor: tokens.chart.primary, opacity: 1 },
            },
            '&.Mui-disabled + .MuiSwitch-track': { opacity: 0.34 },
          },
          thumb: { width: 16, height: 16, boxShadow: '0 2px 5px rgba(16,24,40,0.24)' },
          track: { borderRadius: tokens.radius.pill, backgroundColor: tokens.trackBg, opacity: 1 },
        },
      },
      MuiFormControlLabel: {
        styleOverrides: { label: { fontSize: '0.9rem', fontWeight: tokens.type.weight.medium, color: tokens.chart.tooltipText } },
      },
      MuiFormLabel: {
        styleOverrides: { root: { fontWeight: tokens.type.weight.label, color: tokens.chart.tick } },
      },
      MuiSelect: {
        styleOverrides: { icon: { color: tokens.chart.tick } },
      },
      MuiAutocomplete: {
        styleOverrides: {
          root: {
            '& .MuiOutlinedInput-root': { paddingTop: 4, paddingBottom: 4 },
            '& .MuiAutocomplete-tag': { margin: 3 },
          },
          popper: { marginTop: 6 },
          paper: {
            border: `1px solid ${tokens.surfaceBorder}`,
            borderRadius: tokens.radius.panel,
            boxShadow: tokens.cardShadowHover,
          },
          option: {
            minHeight: 44,
            margin: '2px 6px',
            borderRadius: 12,
            fontWeight: tokens.type.weight.medium,
            '&[aria-selected="true"]': { backgroundColor: tokens.activeOverlay },
          },
        },
      },
      MuiToggleButtonGroup: {
        styleOverrides: {
          root: {
            padding: 4,
            border: 0,
            borderRadius: tokens.radius.pill,
            backgroundColor: tokens.trackBg,
            '& .MuiToggleButtonGroup-grouped': { border: 0, borderRadius: `${tokens.radius.pill}px !important`, margin: 0 },
          },
        },
      },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            minHeight: tokens.control.sm,
            border: 0,
            borderRadius: `${tokens.radius.pill}px !important`,
            color: tokens.chart.tick,
            fontWeight: tokens.type.weight.label,
            paddingLeft: 14,
            paddingRight: 14,
            textTransform: 'none',
            '&.Mui-selected': {
              color: actionContrast,
              backgroundColor: actionAccent,
              boxShadow: '0 6px 14px rgba(252,76,2,0.22)',
              '&:hover': { backgroundColor: isLight ? '#C23800' : '#FF966F' },
            },
            '&:hover': { backgroundColor: tokens.hoverOverlay },
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: tokens.type.weight.label,
            letterSpacing: 0,
            minHeight: 44,
            paddingLeft: 18,
            paddingRight: 18,
            color: tokens.chart.tick,
            '&.Mui-selected': { color: actionAccent },
            '&.Mui-disabled': { opacity: 0.45 },
          },
        },
      },
      MuiTabs: { styleOverrides: { indicator: { height: 3, borderRadius: '3px 3px 0 0' } } },
      MuiAppBar: { styleOverrides: { root: { backgroundImage: 'none', boxShadow: 'none' } } },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            borderRadius: 10,
            fontSize: '0.78rem',
            fontWeight: tokens.type.weight.medium,
            padding: '7px 10px',
            backgroundColor: isLight ? '#202936' : '#EAF0F7',
            color: isLight ? '#FFFFFF' : '#111827',
            boxShadow: '0 10px 24px rgba(16,24,40,0.18)',
          },
          arrow: { color: isLight ? '#202936' : '#EAF0F7' },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            marginTop: 6,
            padding: 6,
            border: `1px solid ${tokens.surfaceBorder}`,
            borderRadius: tokens.radius.panel,
            boxShadow: tokens.cardShadowHover,
          },
        },
      },
      MuiPopover: {
        styleOverrides: {
          paper: {
            border: `1px solid ${tokens.surfaceBorder}`,
            borderRadius: tokens.radius.panel,
            boxShadow: tokens.cardShadowHover,
          },
        },
      },
      MuiMenuItem: {
        styleOverrides: {
          root: {
            minHeight: 44,
            margin: '2px 6px',
            padding: '10px 12px',
            borderRadius: 12,
            fontWeight: tokens.type.weight.medium,
            transition: `background-color ${tokens.motion.fast}`,
            '&:hover': { backgroundColor: tokens.hoverOverlay },
            '&.Mui-selected': { backgroundColor: tokens.activeOverlay },
          },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            minHeight: 44,
            borderRadius: 12,
            transition: tokens.transition,
            '&:hover': { backgroundColor: tokens.hoverOverlay },
            '&.Mui-selected': { backgroundColor: tokens.activeOverlay },
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            border: `1px solid ${tokens.surfaceBorder}`,
            borderRadius: tokens.radius.card,
            boxShadow: tokens.cardShadowHover,
            backgroundImage: 'none',
          },
        },
      },
      MuiDialogTitle: { styleOverrides: { root: { padding: '24px 24px 12px', fontWeight: 800, letterSpacing: '-0.02em' } } },
      MuiDialogContent: {
        styleOverrides: {
          root: { padding: '16px 24px 24px' },
          dividers: { borderColor: tokens.surfaceBorder },
        },
      },
      MuiDialogActions: { styleOverrides: { root: { padding: '12px 24px 20px', gap: 8, flexWrap: 'wrap' } } },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            backgroundImage: 'none',
            borderColor: tokens.surfaceBorder,
            boxShadow: isLight ? '8px 0 32px rgba(49,56,90,0.08)' : '8px 0 32px rgba(0,0,0,0.22)',
          },
        },
      },
      MuiBackdrop: {
        styleOverrides: { root: { backgroundColor: isLight ? 'rgba(17,24,39,0.28)' : 'rgba(0,0,0,0.58)', backdropFilter: 'blur(3px)' } },
      },
      MuiAccordion: {
        styleOverrides: {
          root: {
            overflow: 'hidden',
            border: `1px solid ${tokens.surfaceBorder}`,
            borderRadius: `${tokens.radius.panel}px !important`,
            backgroundColor: tokens.surfaceElevated,
            boxShadow: 'none',
            '&::before': { display: 'none' },
            '&.Mui-expanded': { margin: 0 },
          },
        },
      },
      MuiAccordionSummary: {
        styleOverrides: {
          root: {
            minHeight: 56,
            paddingLeft: 20,
            paddingRight: 20,
            '&.Mui-expanded': { minHeight: 56 },
          },
          content: {
            margin: '16px 0',
            '&.Mui-expanded': { margin: '16px 0' },
          },
        },
      },
      MuiAccordionDetails: {
        styleOverrides: { root: { padding: '4px 20px 20px' } },
      },
      MuiTableContainer: {
        styleOverrides: {
          root: {
            border: `1px solid ${tokens.surfaceBorder}`,
            borderRadius: tokens.radius.panel,
            backgroundColor: tokens.surfaceElevated,
          },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: { borderColor: tokens.surfaceBorder, padding: '13px 16px' },
          head: {
            backgroundColor: tokens.surfaceMuted,
            color: tokens.chart.tick,
            fontSize: '0.72rem',
            fontWeight: 800,
            letterSpacing: '0.055em',
            textTransform: 'uppercase',
          },
          sizeSmall: { padding: '10px 12px' },
        },
      },
      MuiTableRow: {
        styleOverrides: {
          root: {
            '&.MuiTableRow-hover:hover': { backgroundColor: tokens.hoverOverlay },
            '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: tokens.activeOverlay },
          },
        },
      },
      MuiLinearProgress: {
        defaultProps: { 'aria-label': loadingLabel },
        styleOverrides: {
          root: { height: 8, borderRadius: tokens.radius.pill, backgroundColor: tokens.trackBg },
          bar: { borderRadius: tokens.radius.pill },
        },
      },
      MuiSlider: {
        styleOverrides: {
          root: { height: 6, padding: '16px 0' },
          rail: { opacity: 1, backgroundColor: tokens.trackBg },
          track: { border: 0 },
          thumb: {
            width: 18,
            height: 18,
            boxShadow: isLight ? '0 4px 12px rgba(49,56,90,0.18)' : '0 4px 12px rgba(0,0,0,0.32)',
            '&:focus-visible, &:hover': { boxShadow: tokens.focusRing },
          },
        },
      },
      MuiAlert: {
        styleOverrides: {
          root: { borderRadius: tokens.radius.control, alignItems: 'center', fontWeight: 600 },
          message: { padding: '7px 0' },
        },
      },
      MuiSkeleton: { styleOverrides: { root: { backgroundColor: tokens.surfaceMuted, borderRadius: 8 } } },
      MuiSnackbarContent: {
        styleOverrides: {
          root: {
            borderRadius: tokens.radius.control,
            backgroundColor: isLight ? '#202936' : '#EAF0F7',
            color: isLight ? '#FFFFFF' : '#111827',
            boxShadow: tokens.cardShadowHover,
            fontWeight: tokens.type.weight.medium,
          },
        },
      },
      MuiFab: {
        styleOverrides: {
          root: {
            width: 52,
            height: 52,
            minHeight: 52,
            boxShadow: tokens.cardShadow,
            '&:hover': { boxShadow: tokens.cardShadowHover },
          },
        },
      },
      MuiPaginationItem: {
        styleOverrides: {
          root: {
            // history mockup: outlined circles, the current page filled in the accent
            minWidth: tokens.control.md,
            height: tokens.control.md,
            borderRadius: '50%',
            fontWeight: 700,
            border: `1px solid ${tokens.surfaceStrongBorder}`,
            '&.Mui-selected': { backgroundColor: tokens.action.primary, color: tokens.action.primaryContrast, borderColor: tokens.action.primary },
            '&.Mui-selected:hover': { backgroundColor: tokens.action.primary },
            '&.MuiPaginationItem-ellipsis': { border: 0 },
          },
        },
      },
      MuiBottomNavigationAction: { styleOverrides: { root: { minWidth: 44, minHeight: 44, fontWeight: 700 } } },
    },
  });

  return { ...theme, tokens } as Theme;
}

/** Backwards-compatible palette for non-react helpers. Matches the app default mode. */
export const tokens = getThemeTokens('dark');

declare module '@mui/material/styles' {
  interface Theme { tokens: AppThemeTokens; }
  interface ThemeOptions { tokens?: AppThemeTokens; }
  interface TypographyVariants { display: TypographyStyle; displaySmall: TypographyStyle; hero: TypographyStyle; eyebrow: TypographyStyle; unit: TypographyStyle; }
  interface TypographyVariantsOptions { display?: TypographyStyle; displaySmall?: TypographyStyle; hero?: TypographyStyle; eyebrow?: TypographyStyle; unit?: TypographyStyle; }
}

declare module '@mui/material/Typography' {
  interface TypographyPropsVariantOverrides { display: true; displaySmall: true; hero: true; eyebrow: true; unit: true; }
}

export default createAppTheme();
