import { Box } from '@mui/material';

import { PageHeader } from '@/ui';

import type { ReactNode } from 'react';

export interface AnalysisViewProps {
  eyebrow: string;
  title: string;
  description: string;
  /** Period selects (compare) or the range select (other tabs), right of the title. */
  periods: ReactNode;
  /** The view switch (`SegmentedTabs`). */
  tabs: ReactNode;
  /** The active view. */
  children: ReactNode;
}

/** The analysis frame (mockup `analysis-compare.webp`): title with the periods on the right, view tabs, the active view. Props only. */
export default function AnalysisView({ eyebrow, title, description, periods, tabs, children }: AnalysisViewProps) {
  return (
    <Box>
      <PageHeader eyebrow={eyebrow} title={title} description={description} actions={periods} />
      {tabs}
      <Box sx={{ mt: 2.5 }}>{children}</Box>
    </Box>
  );
}
