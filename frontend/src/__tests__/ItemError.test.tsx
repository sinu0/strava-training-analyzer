import { fireEvent, render, screen } from '@testing-library/react';
import { AxiosError, type AxiosResponse } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import ItemError from '@/components/common/ItemError';

const show = (status: number, onRetry = vi.fn()) => {
  const error = new AxiosError('x', undefined, undefined, undefined, { status } as AxiosResponse);
  render(<MemoryRouter initialEntries={['/x']}><Routes>
    <Route path="/x" element={<ItemError error={error} missingTitle="Nie znaleziono jazdy" backTo="/lista" backLabel="Historia" onRetry={onRetry} />} />
    <Route path="/lista" element={<p>lista</p>} />
  </Routes></MemoryRouter>);
  return onRetry;
};

describe('ItemError', () => {
  it('leads back from an item that is gone', () => {
    show(404);
    expect(screen.getByText('Nie znaleziono jazdy')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Historia' }));
    expect(screen.getByText('lista')).toBeDefined();
  });

  it('does not call an item missing when the server failed', () => {
    const onRetry = show(503);
    expect(screen.queryByText('Nie znaleziono jazdy')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Spróbuj ponownie' }));
    expect(onRetry).toHaveBeenCalled();
  });
});
