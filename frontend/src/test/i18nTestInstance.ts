import i18next, { type i18n as I18n } from 'i18next';
import { initReactI18next } from 'react-i18next';

import enArtist from '../../public/locale/en/artist.json';
import enAuth from '../../public/locale/en/auth.json';
import enClient from '../../public/locale/en/client.json';
import enAvailability from '../../public/locale/en/availability.json';
import enFooter from '../../public/locale/en/footer.json';
import enNavbar from '../../public/locale/en/navbar.json';
import enOwner from '../../public/locale/en/owner.json';
import enReservation from '../../public/locale/en/reservation.json';
import enSchedule from '../../public/locale/en/schedule.json';
import enServices from '../../public/locale/en/services.json';
import enGallery from '../../public/locale/en/gallery.json';
import enHome from '../../public/locale/en/home.json';

import frArtist from '../../public/locale/fr/artist.json';
import frAuth from '../../public/locale/fr/auth.json';
import frClient from '../../public/locale/fr/client.json';
import frAvailability from '../../public/locale/fr/availability.json';
import frFooter from '../../public/locale/fr/footer.json';
import frNavbar from '../../public/locale/fr/navbar.json';
import frOwner from '../../public/locale/fr/owner.json';
import frReservation from '../../public/locale/fr/reservation.json';
import frSchedule from '../../public/locale/fr/schedule.json';
import frServices from '../../public/locale/fr/services.json';
import frGallery from '../../public/locale/fr/gallery.json';
import frHome from '../../public/locale/fr/home.json';

/**
 * Real i18next instance backed by the app's own translation files, so tests
 * exercise the actual French/English copy (US-12.5: French is displayed first).
 */
export async function createTestI18n(language = 'fr'): Promise<I18n> {
    const instance = i18next.createInstance();

    await instance.use(initReactI18next).init({
        lng: language,
        fallbackLng: 'fr',
        ns: [
            'services',
            'navbar',
            'footer',
            'client',
            'auth',
            'schedule',
            'owner',
            'reservation',
            'availability',
            'gallery',
            'home',
            'artist',
        ],
        defaultNS: 'services',
        resources: {
            fr: {
                services: frServices,
                navbar: frNavbar,
                footer: frFooter,
                client: frClient,
                auth: frAuth,
                schedule: frSchedule,
                owner: frOwner,
                reservation: frReservation,
                availability: frAvailability,
                gallery: frGallery,
                home: frHome,
                artist: frArtist,
            },
            en: {
                services: enServices,
                navbar: enNavbar,
                footer: enFooter,
                client: enClient,
                auth: enAuth,
                schedule: enSchedule,
                owner: enOwner,
                reservation: enReservation,
                availability: enAvailability,
                gallery: enGallery,
                home: enHome,
                artist: enArtist,
            },
        },
        interpolation: { escapeValue: false },
        react: { useSuspense: false },
    });

    return instance;
}