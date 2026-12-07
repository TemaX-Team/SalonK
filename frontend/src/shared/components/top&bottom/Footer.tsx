import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import logo from '@/assets/logo-figma-small.png';
import clockIcon from '@/assets/icons/clock.svg';
import facebookIcon from '@/assets/icons/facebook.svg';
import instagramIcon from '@/assets/icons/instagram.svg';
import mailIcon from '@/assets/icons/mail.svg';
import mapPinIcon from '@/assets/icons/map-pin.svg';
import phoneIcon from '@/assets/icons/phone.svg';
import './Footer.css';

/** Salon social accounts (linked from https://kelly-sue.com/). */
const INSTAGRAM_URL = 'https://www.instagram.com/kelly_suemakeup/';
const FACEBOOK_URL = 'https://www.facebook.com/Kellysuemakeup/';

/**
 * Site footer, laid out like the Figma "Footer" component (brand, address,
 * contact, hours, social links, copyright). It also keeps the row of tabs that
 * US-12.1 requires ("a navbar and a footer to navigate through tabs", D8),
 * which the Figma footer does not show (approved addition).
 * Address and phone: system document, business information.
 */
export function Footer() {
  const { t } = useTranslation(['footer', 'navbar']);

  const links: { label: string; href?: string; to?: string }[] = [
    { label: t('navbar:Home'), to: '/' },
    { label: t('navbar:Services'), to: '/services' },
    { label: t('navbar:Book'), href: '#booking' },
    { label: t('navbar:Events'), href: '#events' },
    { label: t('navbar:Gallery'), href: '#gallery' },
    { label: t('navbar:Contact'), href: '#contact' },
  ];

  return (
    <footer className="site-footer">
      <div className="site-footer__columns">
        <div className="site-footer__brand">
          <Link to="/" className="site-footer__logo">
            <img src={logo} alt={t('footer:logoAlt')} width={104} height={55} />
          </Link>
          <p className="site-footer__tagline">{t('footer:tagline')}</p>
        </div>

        <div className="site-footer__column">
          <h2 className="site-footer__title">{t('footer:visit')}</h2>
          <address className="site-footer__address">
            <p className="site-footer__line">
              <img src={mapPinIcon} alt="" width={20} height={20} />
              <span>1966 Boul. le Corbusier</span>
            </p>
            <p className="site-footer__line site-footer__line--indent">
              <span>Laval, QC H7S 2K1</span>
            </p>
          </address>
        </div>

        <div className="site-footer__column">
          <h2 className="site-footer__title">{t('footer:contact')}</h2>
          <p className="site-footer__line">
            <img src={phoneIcon} alt="" width={20} height={20} />
            <a href="tel:+14506884008">(450) 688-4008</a>
          </p>
          <p className="site-footer__line">
            <img src={mailIcon} alt="" width={20} height={20} />
            <a href="mailto:info@kelly-sue.com">info@kelly-sue.com</a>
          </p>
        </div>

        <div className="site-footer__column">
          <h2 className="site-footer__title">{t('footer:hours')}</h2>
          <p className="site-footer__line">
            <img src={clockIcon} alt="" width={20} height={20} />
            <span>{t('footer:hoursWeekdays')}</span>
          </p>
          <p className="site-footer__line site-footer__line--indent">
            <span>{t('footer:hoursSaturday')}</span>
          </p>
        </div>

        <div className="site-footer__column">
          <h2 className="site-footer__title">{t('footer:follow')}</h2>
          <div className="site-footer__social">
            <a
              href={INSTAGRAM_URL}
              aria-label="Instagram"
              target="_blank"
              rel="noreferrer"
            >
              <img src={instagramIcon} alt="" width={24} height={24} />
            </a>
            <a
              href={FACEBOOK_URL}
              aria-label="Facebook"
              target="_blank"
              rel="noreferrer"
            >
              <img src={facebookIcon} alt="" width={24} height={24} />
            </a>
          </div>
        </div>
      </div>

      <div className="site-footer__divider" />

      {/* Tabs and copyright share one row to keep the footer compact (PR #10 review). */}
      <div className="site-footer__bottom">
        <nav
          className="site-footer__nav"
          aria-label={t('footer:navigationLabel')}
        >
          <ul>
            {links.map(link => (
              <li key={link.to ?? link.href}>
                {link.to ? (
                  <Link to={link.to}>{link.label}</Link>
                ) : (
                  <a href={link.href}>{link.label}</a>
                )}
              </li>
            ))}
          </ul>
        </nav>

        <p className="site-footer__copyright">
          {t('footer:copyright', { year: new Date().getFullYear() })}
        </p>
      </div>
    </footer>
  );
}
