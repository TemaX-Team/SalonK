import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import './Footer.css';

/**
 * Site footer (US-12.1: "There is a navbar and a footer to navigate through
 * tabs"). It offers the same tabs as the navbar (decision D8).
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
      <nav aria-label={t('footer:navigationLabel')}>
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
    </footer>
  );
}
