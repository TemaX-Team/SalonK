import i18next, { type i18n as I18n } from 'i18next';
import { initReactI18next } from 'react-i18next';
import enAuth from '../../public/locale/en/auth.json';
import enClient from '../../public/locale/en/client.json';
import enFooter from '../../public/locale/en/footer.json';
import enNavbar from '../../public/locale/en/navbar.json';
import enServices from '../../public/locale/en/services.json';
import frAuth from '../../public/locale/fr/auth.json';
import frClient from '../../public/locale/fr/client.json';
import frFooter from '../../public/locale/fr/footer.json';
import frNavbar from '../../public/locale/fr/navbar.json';
import frServices from '../../public/locale/fr/services.json';

/**
 * Real i18next instance backed by the app's own translation files, so tests
 * exercise the actual French/English copy (US-12.5: French is displayed first).
 */
export async function createTestI18n(language = 'fr'): Promise<I18n> {
  const instance = i18next.createInstance();

  await instance.use(initReactI18next).init({
    lng: language,
    fallbackLng: 'fr',
    ns: ['services', 'navbar', 'footer', 'client', 'auth'],
    defaultNS: 'services',
    resources: {
      fr: { services: frServices, navbar: frNavbar, footer: frFooter, client: frClient, auth: frAuth },
      en: { services: enServices, navbar: enNavbar, footer: enFooter, client: enClient, auth: enAuth },
    },
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  });

  return instance;
}
