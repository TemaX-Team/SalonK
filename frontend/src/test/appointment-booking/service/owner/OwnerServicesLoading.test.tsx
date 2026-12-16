import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import OwnerServices from '@/pages/appointment-booking/service/owner/OwnerServices';

// Pretend the owner translations have not finished loading yet.
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' }, ready: false }),
}));

vi.mock('@/pages/appointment-booking/service/servicesApi', async importOriginal => {
  const actual =
    await importOriginal<typeof import('@/pages/appointment-booking/service/servicesApi')>();
  return { ...actual, getOwnerServices: vi.fn().mockResolvedValue([]) };
});

describe('Owner services while translations load', () => {
  it('shows an empty busy page instead of untranslated text', () => {
    render(<OwnerServices />);

    expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });
});
