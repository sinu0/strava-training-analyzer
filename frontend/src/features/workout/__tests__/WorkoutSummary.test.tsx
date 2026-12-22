import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { completedExecution } from '@/storybook/fixtures/workout';
import theme from '@/theme/theme';

import WorkoutSummary from '../WorkoutSummary';

describe('WorkoutSummary', () => {
  it('says in words that the ride is not scored yet', () => {
    render(<ThemeProvider theme={theme}><WorkoutSummary execution={{ ...completedExecution, complianceStatus: 'UNKNOWN', complianceScore: null }}
      ride={null} fitDownloadUrl={null} recordingState="none" saving={false} onSave={vi.fn()} /></ThemeProvider>);
    expect(screen.getByText('Jeszcze bez oceny')).toBeDefined();
    expect(screen.queryByText('UNKNOWN')).toBeNull();
  });
});
