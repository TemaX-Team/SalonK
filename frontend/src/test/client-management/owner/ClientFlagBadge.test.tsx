import { describe, it, expect, vi } from 'vitest';

import { render, screen } from '@testing-library/react';

import ClientFlagBadge from '@/pages/client-management/owner/components/ClientFlagBadge';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

describe('ClientFlagBadge - SLK-47', () => {
  it('does not display a badge for an unflagged client', () => {
    const { container } = render(<ClientFlagBadge isFlagged={false} />);

    expect(container).toBeEmptyDOMElement();
  });

  it('displays a badge for a flagged client', () => {
    render(<ClientFlagBadge isFlagged={true} />);

    expect(screen.getByText('flagged')).toBeInTheDocument();
  });

  it('displays the flag description', () => {
    render(<ClientFlagBadge isFlagged={true} />);

    expect(screen.getByTitle('description')).toBeInTheDocument();
  });

  it('hides the decorative icon from assistive technology', () => {
    render(<ClientFlagBadge isFlagged={true} />);

    expect(screen.getByText('⚑')).toHaveAttribute('aria-hidden', 'true');
  });

  it('updates when a client becomes flagged', () => {
    const { rerender } = render(<ClientFlagBadge isFlagged={false} />);

    expect(screen.queryByText('flagged')).not.toBeInTheDocument();

    rerender(<ClientFlagBadge isFlagged={true} />);

    expect(screen.getByText('flagged')).toBeInTheDocument();
  });
});
