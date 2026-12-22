import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import ErrorBoundary from '@/components/common/ErrorBoundary';

function Screen({ broken }: { broken: boolean }) {
  if (broken) throw new Error('Failed to fetch dynamically imported module');
  return <p>ekran</p>;
}

describe('ErrorBoundary', () => {
  afterEach(() => vi.restoreAllMocks());

  it('explains a broken screen without technical text and recovers on another path', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(<ErrorBoundary resetKey="/a"><Screen broken /></ErrorBoundary>);
    expect(screen.getByText('Coś poszło nie tak. Spróbuj odświeżyć stronę.')).toBeDefined();
    expect(screen.queryByText(/dynamically imported/)).toBeNull();

    rerender(<ErrorBoundary resetKey="/b"><Screen broken={false} /></ErrorBoundary>);
    expect(screen.getByText('ekran')).toBeDefined();
  });
});
