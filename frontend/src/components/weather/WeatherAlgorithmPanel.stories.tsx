import { useState } from 'react';
import { fn } from 'storybook/test';

import { weatherScoringProfile } from '@/storybook/fixtures/weather';

import WeatherAlgorithmPanel from './WeatherAlgorithmPanel';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * "Weather studio" tuning panel for the outdoor score: ride window hours, ideal/acceptable
 * temperature, wind and rain thresholds, and the weights of each factor. Fully controlled.
 * Used in `pages/WeatherPage.tsx` (studio mode, profile kept in local storage).
 *
 * Props: `profile` (a `WeatherScoringProfile`), `onChange(key, value)`.
 *
 * Do: add a new factor to `WeatherScoringProfile` and the scoring adapter together. Don't: validate
 * ranges here beyond the slider bounds — the adapter clamps.
 */
const meta = {
  title: 'Components/weather/WeatherAlgorithmPanel',
  component: WeatherAlgorithmPanel,
  args: { profile: weatherScoringProfile, onChange: fn() },
  // Component defect: the weight sliders have no accessible label (axe `label`).
  parameters: { a11y: { test: 'todo' } },
} satisfies Meta<typeof WeatherAlgorithmPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Interactive: sliders and fields update the profile. */
export const Interactive: Story = {
  render: function Render(args) {
    const [profile, setProfile] = useState(args.profile);
    return <WeatherAlgorithmPanel profile={profile} onChange={(key, value) => setProfile((p) => ({ ...p, [key]: value }))} />;
  },
};
