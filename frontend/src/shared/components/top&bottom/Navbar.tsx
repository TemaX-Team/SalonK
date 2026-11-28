import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import logo from '@/assets/logo.png';
import './Navbar.css';

export function NavBar() {
  const { t, i18n } = useTranslation('navbar');

  const changeLanguage = (lng: string): void => {
    void i18n.changeLanguage(lng);
  };

  const currentLang = i18n.language || 'en';

  const navLinks = [
    { label: t('Home'), href: '#home' },
    { label: t('Services'), href: '#services' },
    { label: t('Book'), href: '#booking' },
    { label: t('Events'), href: '#events' },
    { label: t('Gallery'), href: '#gallery' },
    { label: t('Contact'), href: '#contact' },
  ];

  return (
    <header className="navbar-container">
      <nav className="salonk-navbar">
        <Link to="/" className="navbar-logo">
          <img src={logo} alt="SalonK" />
        </Link>

        <div className="navbar-links">
          {navLinks.map((link) => (
            <a key={link.label} href={link.href}>
              {link.label}
            </a>
          ))}
        </div>

        <div className="navbar-actions">
          <div className="language-switcher">
            <button
              type="button"
              className={currentLang.startsWith('en') ? 'active' : ''}
              onClick={() => changeLanguage('en')}
            >
              EN
            </button>

            <button
              type="button"
              className={currentLang.startsWith('fr') ? 'active' : ''}
              onClick={() => changeLanguage('fr')}
            >
              FR
            </button>
          </div>

          <Link to="/login" className="signin-button">
            <span>{t('Signin')}</span>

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
              <path d="M5 21a7 7 0 0 1 14 0" />
            </svg>
          </Link>
        </div>
      </nav>
    </header>
  );
}