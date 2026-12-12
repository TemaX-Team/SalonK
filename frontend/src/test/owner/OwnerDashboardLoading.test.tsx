import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import OwnerDashboard from '@/pages/owner/dashboard/OwnerDashboard';

// Pretend the owner translations have not finished loading yet.
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, ready: false }),
}));

describe('Owner dashboard while translations load', () => {
  it('shows an empty busy page instead of untranslated text', () => {
    render(<OwnerDashboard />);

    expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });
});