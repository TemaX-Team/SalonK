import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router-dom';
import logo from '@/assets/logo.png';
import './Navbar.css';

export function NavBar() {
  const { t, i18n } = useTranslation('navbar');
  const [menuOpen, setMenuOpen] = useState(false);

  const changeLanguage = (lng: string): void => {
    void i18n.changeLanguage(lng);
  };

  const closeMenu = (): void => {
    setMenuOpen(false);
  };

  const currentLang =
    i18n.resolvedLanguage || i18n.language || 'en';

  const navLinks: { label: string; href?: string; to?: string }[] = [
    { label: t('Home'), href: '#home' },
    { label: t('Services'), to: '/services' },
    { label: t('Book'), href: '#booking' },
    { label: t('Events'), href: '#events' },
    { label: t('Gallery'), href: '#gallery' },
    { label: t('Contact'), href: '#contact' },
  ];

  return (
    <header className="navbar-container">
      <nav className="salonk-navbar">

        {/* Logo */}
        <Link
          to="/"
          className="navbar-logo"
          onClick={closeMenu}
        >
          <img src={logo} alt="SalonK" />
        </Link>

        {/* Navigation links */}
        <div
          className={`navbar-links ${menuOpen ? 'open' : ''}`}
          id="navbar-links"
        >
          {navLinks.map((link) =>
            link.to ? (
              // NavLink marks the current page (aria-current="page", Figma active tab).
              <NavLink key={link.to} to={link.to} onClick={closeMenu}>
                {link.label}
              </NavLink>
            ) : (
              <a
                key={link.href}
                href={link.href}
                onClick={closeMenu}
              >
                {link.label}
              </a>
            )
          )}
        </div>

        {/* Language switcher */}
        <div className="language-switcher">
          <button
            type="button"
            className={
              currentLang.startsWith('en') ? 'active' : ''
            }
            aria-pressed={currentLang.startsWith('en')}
            onClick={() => changeLanguage('en')}
          >
            EN
          </button>

          <button
            type="button"
            className={
              currentLang.startsWith('fr') ? 'active' : ''
            }
            aria-pressed={currentLang.startsWith('fr')}
            onClick={() => changeLanguage('fr')}
          >
            FR
          </button>
        </div>

        {/* Sign-in button */}
        <div
          className={`navbar-actions ${menuOpen ? 'open' : ''}`}
          id="navbar-actions"
        >
          <Link
            to="/login"
            className="signin-button"
            onClick={closeMenu}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
            </svg>

            <span>{t('Signin')}</span>
          </Link>
        </div>

        {/* Hamburger button */}
        <button
          type="button"
          className={`hamburger-button ${menuOpen ? 'active' : ''}`}
          onClick={() => setMenuOpen((previous) => !previous)}
          aria-label={
            menuOpen
              ? 'Close navigation menu'
              : 'Open navigation menu'
          }
          aria-expanded={menuOpen}
          aria-controls="navbar-links navbar-actions"
        >
          <span />
          <span />
          <span />
        </button>

      </nav>
    </header>
  );
}