import { LanguageSwitcher } from '@/shared/components/language/LanguageSwitcher'
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useTranslation } from 'react-i18next';

vi.mock('react-i18next', () => ({
  useTranslation: vi.fn(),
}));

const changeLanguageMock = vi.fn();

function mockLanguage(language: string) {
  vi.mocked(useTranslation).mockReturnValue({
      i18n: {
          language,
          changeLanguage: changeLanguageMock,
      },
  } as unknown as ReturnType<typeof useTranslation>);
}

describe('LanguageSwitcher', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLanguage('en');
  });

  it('renders both language buttons', () => {
    render(<LanguageSwitcher />);

    expect(screen.getByRole('button', { name: 'EN' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'FR' })).toBeInTheDocument();
  });

  it('highlights EN when English is active', () => {
    mockLanguage('en');

    render(<LanguageSwitcher />);

    expect(screen.getByRole('button', { name: 'EN' }))
      .toHaveClass('btn-primary');

    expect(screen.getByRole('button', { name: 'FR' }))
      .toHaveClass('btn-outline-secondary');
  });

  it('highlights FR when French is active', () => {
    mockLanguage('fr');

    render(<LanguageSwitcher />);

    expect(screen.getByRole('button', { name: 'FR' }))
      .toHaveClass('btn-primary');

    expect(screen.getByRole('button', { name: 'EN' }))
      .toHaveClass('btn-outline-secondary');
  });

  it('supports regional English language codes', () => {
    mockLanguage('en-US');

    render(<LanguageSwitcher />);

    expect(screen.getByRole('button', { name: 'EN' }))
      .toHaveClass('btn-primary');
  });

  it('supports regional French language codes', () => {
    mockLanguage('fr-CA');

    render(<LanguageSwitcher />);

    expect(screen.getByRole('button', { name: 'FR' }))
      .toHaveClass('btn-primary');
  });

  it('changes the language to English when EN is clicked', async () => {
    const user = userEvent.setup();

    render(<LanguageSwitcher />);

    await user.click(screen.getByRole('button', { name: 'EN' }));

    expect(changeLanguageMock).toHaveBeenCalledWith('en');
  });

  it('changes the language to French when FR is clicked', async () => {
    const user = userEvent.setup();

    render(<LanguageSwitcher />);

    await user.click(screen.getByRole('button', { name: 'FR' }));

    expect(changeLanguageMock).toHaveBeenCalledWith('fr');
  });
});
