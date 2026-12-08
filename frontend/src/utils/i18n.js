
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import HttpApi from 'i18next-http-backend';

void i18n
  .use(HttpApi)
  .use(initReactI18next)
  .init({
    fallbackLng: 'fr',
    lng: 'fr',

    ns: ['common', 'home', 'services', 'users', 'schedule', 'auth', 'client'],
    defaultNS: 'common',

    backend: {
      loadPath: '/locale/{{lng}}/{{ns}}.json',
    },

    interpolation: {
      escapeValue: false,
    },

    react: {
      useSuspense: false,
    },
  })
  .catch(err => console.error('Failed to initialize i18n:', err));

export default i18n;
