
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { NavBar } from '@/shared/components/top&bottom/Navbar';

vi.mock('react-i18next', () => ({
  useTranslation: vi.fn(),
}));

const changeLanguageMock = vi.fn();

function mockLanguage(language: string) {
  vi.mocked(useTranslation).mockReturnValue({
      t: (key: string) => key,
      i18n: {
          language,
          changeLanguage: changeLanguageMock,
      },
  } as unknown as ReturnType<typeof useTranslation>);
}

function renderNavBar() {
  return render(
    <MemoryRouter>
      <NavBar />
    </MemoryRouter>
  );
}

describe('NavBar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLanguage('en');
  });

  it('renders the SalonK logo', () => {
    renderNavBar();

    expect(screen.getByRole('img', { name: 'SalonK' }))
      .toBeInTheDocument();
  });

  it('renders all navigation links', () => {
    renderNavBar();

    const links = [
      'Home',
      'Services',
      'Book',
      'Events',
      'Gallery',
      'Contact',
    ];

    links.forEach((label) => {
      expect(screen.getByRole('link', { name: label }))
        .toBeInTheDocument();
    });
  });

  it('renders the correct navigation destinations', () => {
    renderNavBar();

    expect(screen.getByRole('link', { name: 'Home' }))
      .toHaveAttribute('href', '#home');

    // US-12.1: the Services tab navigates to the services page (decision D4).
    expect(screen.getByRole('link', { name: 'Services' }))
      .toHaveAttribute('href', '/services');

    expect(screen.getByRole('link', { name: 'Book' }))
      .toHaveAttribute('href', '#booking');

    expect(screen.getByRole('link', { name: 'Events' }))
      .toHaveAttribute('href', '#events');

    expect(screen.getByRole('link', { name: 'Gallery' }))
      .toHaveAttribute('href', '#gallery');

    expect(screen.getByRole('link', { name: 'Contact' }))
      .toHaveAttribute('href', '#contact');
  });

  it('renders the sign-in link', () => {
    renderNavBar();

    expect(screen.getByRole('link', { name: 'Signin' }))
      .toHaveAttribute('href', '/login');
  });

  it('highlights EN when English is active', () => {
    mockLanguage('en');

    renderNavBar();

    expect(screen.getByRole('button', { name: 'EN' }))
      .toHaveClass('active');

    expect(screen.getByRole('button', { name: 'FR' }))
      .not.toHaveClass('active');
  });

  it('highlights FR when French is active', () => {
    mockLanguage('fr');

    renderNavBar();

    expect(screen.getByRole('button', { name: 'FR' }))
      .toHaveClass('active');

    expect(screen.getByRole('button', { name: 'EN' }))
      .not.toHaveClass('active');
  });

  it('changes the language to English when EN is clicked', async () => {
    const user = userEvent.setup();

    renderNavBar();

    await user.click(screen.getByRole('button', { name: 'EN' }));

    expect(changeLanguageMock).toHaveBeenCalledWith('en');
  });

  it('changes the language to French when FR is clicked', async () => {
    const user = userEvent.setup();

    renderNavBar();

    await user.click(screen.getByRole('button', { name: 'FR' }));

    expect(changeLanguageMock).toHaveBeenCalledWith('fr');
  });
});
