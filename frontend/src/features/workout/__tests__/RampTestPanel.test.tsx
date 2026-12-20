import { ThemeProvider } from '@mui/material/styles';
import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import theme from '@/theme/theme';

import RampTestPanel from '../RampTestPanel';

const mutate = vi.fn();
vi.mock('@/features/profile/useProfile', () => ({
  useUpdateProfile: () => ({ mutate, isPending: false, isSuccess: false, isError: false }),
}));

const renderPanel = (props: Parameters<typeof RampTestPanel>[0]) => render(<ThemeProvider theme={theme}><RampTestPanel {...props} /></ThemeProvider>);

describe('RampTestPanel', () => {
  it('suggests the FTP and saves it to the profile only on request', () => {
    renderPanel({ result: { bestMinuteWatts: 320, ftpWatts: 240 }, currentFtp: 230 });
    expect(screen.getByText(/Najlepsza minuta 320 W × 0,75. Obecne FTP w profilu: 230 W/)).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Ustaw 240 W jako FTP' }));
    expect(mutate).toHaveBeenCalledWith({ ftpWatts: 240 });
  });

  it('explains a test too short for a result', () => {
    renderPanel({ result: null, currentFtp: 230 });
    expect(screen.getByText(/Za krótki test/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
