import { Box, Stack, Typography } from '@mui/material';

import { useTokens } from '@/ui';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Direction mockups for the dashboard redesign, generated in ChatGPT from the current Showcase screen.
 * Prompt and process: `docs/design/redesign/README.md`. Pick one, then the screen gets rebuilt from `@/ui`.
 */
const meta = {
  title: 'Design/Redesign proposals',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function Mockup({ file, title, note }: { file: string; title: string; note: string }) {
  const tokens = useTokens();
  return (
    <Box sx={{ bgcolor: tokens.canvas, minHeight: '100vh', p: { xs: 2, md: 4 } }}>
      <Stack spacing={0.5} sx={{ mb: 2 }}>
        <Typography variant="h5" component="h1">{title}</Typography>
        <Typography variant="body2" color="text.secondary">{note}</Typography>
      </Stack>
      <Box component="img" src={`redesign/${file}`} alt={title} sx={{ width: '100%', maxWidth: 1600, display: 'block', borderRadius: 2 }} />
    </Box>
  );
}

export const Current: Story = {
  render: () => <Mockup file="current-dashboard.webp" title="Current" note="Showcase → Dashboard today: hero photo, equal rounded cards, icon on every number." />,
};

export const Variant1: Story = {
  name: 'Variant 1 — Calm instrument',
  render: () => <Mockup file="variant-1.webp" title="Variant 1 — Calm instrument" note="Sidebar, headline verdict for the day, readiness/TSB/ATL/CTL strip, workout profile as the centrepiece, orange accent." />,
};

export const Variant2: Story = {
  name: 'Variant 2 — Readiness gauge',
  render: () => <Mockup file="variant-2.webp" title="Variant 2 — Readiness gauge" note="Same skeleton, lime accent, readiness gauge, week plan as day tiles, last ride with route." />,
};

export const Variant3: Story = {
  name: 'Variant 3 — Editorial',
  render: () => <Mockup file="variant-3.webp" title="Variant 3 — Editorial" note="Brand campaign look: italic condensed display type, athlete photo, angled orange accents, same data blocks." />,
};

// Round 2: input was the real Today page (`/`, dark, real data with its gaps), not the Showcase.
export const TodayCurrent: Story = {
  name: 'Today — current (real data)',
  render: () => <Mockup file="today-real-desktop.webp" title="Today — current" note="Real Today page: check-in form on top, warning bar, photo hero, empty-state cards." />,
};

export const TodayVariant1: Story = {
  name: 'Today — Variant 1 — Compact grid',
  render: () => <Mockup file="today-variant-1.webp" title="Today — Variant 1 — Compact grid" note="Whole page above the fold: recommendation + training state on top, compact check-in table, four calm empty-state tiles." />,
};

export const TodayVariant2: Story = {
  name: 'Today — Variant 2 — Rail + gauge',
  render: () => <Mockup file="today-variant-2.webp" title="Today — Variant 2 — Rail + gauge" note="Icon rail, readiness gauge that honestly says “Brak oceny”, check-in beside the recommendation, training state as one strip." />,
};

export const TodayVariant3: Story = {
  name: 'Today — Variant 3 — Editorial',
  render: () => <Mockup file="today-variant-3.webp" title="Today — Variant 3 — Editorial" note="Photo hero with italic display headline, segmented check-in, same modules below." />,
};

export const TodayMix: Story = {
  name: 'Today — Mix 1 + 2',
  render: () => <Mockup file="today-mix-1-2.webp" title="Today — Mix 1 + 2" note="One axis instead of a tile mosaic: gauge + recommendation + check-in on top, training state on an elevation-profile band, last ride left and a divided list of status rows right." />,
};

// Round 3: the chosen direction (Mix 1 + 2) applied to the other screens. Same ChatGPT chat, real screenshots attached.
export const DirTodayFull: Story = {
  name: 'Direction — Today, full data',
  render: () => <Mockup file="today-full.webp" title="Direction — Today, full data" note="Readiness 78 %, check-in summary, recommended workout with profile and “Uruchom na trenażerze”, CTL/ATL/TSB, weather window. (Mockup fell back to the full sidebar — keep the icon rail.)" />,
};

export const DirTodayMobile: Story = {
  name: 'Direction — Today, phone',
  render: () => <Mockup file="today-mobile.webp" title="Direction — Today, phone" note="Above the fold: gauge + recommendation; scrolled: last ride, recovery/load pair, next workout, weather; bottom tab bar." />,
};

export const DirCalendar: Story = {
  name: 'Direction — Plan: calendar',
  render: () => <Mockup file="plan-calendar.webp" title="Direction — Plan: calendar" note="Week load in the header, month grid with session bars, this-week list, selected-day detail, training-rhythm band with the next two weeks’ goals." />,
};

export const DirLibrary: Story = {
  name: 'Direction — Plan: library',
  render: () => <Mockup file="plan-library.webp" title="Direction — Plan: library" note="Type filter column, list rows with power-profile thumbnails, detail panel with full profile and “Zaplanuj w planie” / “Uruchom na trenażerze”." />,
};

export const DirScenario: Story = {
  name: 'Direction — Plan: load scenario',
  render: () => <Mockup file="plan-scenario.webp" title="Direction — Plan: load scenario" note="CTL/ATL/TSB forecast to a target start, verdict line, per-week cards, conclusions. Numbers in the mockup are not consistent — illustrative only." />,
};

export const DirPlayer: Story = {
  name: 'Direction — Workout player',
  render: () => <Mockup file="workout-player.webp" title="Direction — Workout player" note="Full screen, no app chrome: huge power/HR/cadence, current step with countdown and progress, step list, ERG/Opór/Wolna, profile with position marker, transport controls." />,
};

export const DirTodayLight: Story = {
  name: 'Direction — Today, light theme',
  render: () => <Mockup file="today-light.webp" title="Direction — Today, light theme" note="Same character on warm paper, same orange accent; icon rail." />,
};

export const DirActivity: Story = {
  name: 'Direction — Ride detail',
  render: () => <Mockup file="activity-detail.webp" title="Direction — Ride detail" note="Key-number strip, map + overlaid power/HR/elevation chart with cursor, summary verdict, power zones, metric cards with sparklines, same-route comparison, top segments." />,
};

export const DirAnalysis: Story = {
  name: 'Direction — Analysis: compare periods',
  render: () => <Mockup file="analysis-compare.webp" title="Direction — Analysis: compare periods" note="Period A/B pickers in the header, CTL/ATL of both periods, key-difference rows with delta chips, overlaid power curves, key-duration table, conclusions." />,
};

export const DirComponents: Story = {
  name: 'Direction — Component sheet',
  render: () => <Mockup file="components-sheet.webp" title="Direction — Component sheet" note="Icon rail states, readiness gauge (value / no score), elevation band, status list row, buttons, tabs, chips, check-in scale, search, select, power-profile thumbnail, type scale, palette with roles." />,
};
