import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { it, expect, vi } from 'vitest';

import ProfileGallery from '../features/profile/components/ProfileGallery';

vi.mock('@/hooks/useSummaries', () => ({
  useActivitiesWithPhotos: () => ({ data: [] }),
}));

it('shows empty state when no photos', () => {
  render(
    <MemoryRouter>
      <ProfileGallery />
    </MemoryRouter>
  );

  expect(screen.getByText('Brak zdjęć do wyświetlenia')).toBeDefined();
});
