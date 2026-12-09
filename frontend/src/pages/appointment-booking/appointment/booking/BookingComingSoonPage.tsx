import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import sparkleIcon from '@/assets/icons/sparkle.svg';
import '@/pages/appointment-booking/service/services.css';

/**
 * Temporary target of the "Book appointment" buttons on Browse Services
 * (approved departure). Booking itself is US-1.3 (Sprint 2), which will replace
 * this page and read the selected service from ?serviceId=.
 * Layout: Figma Page Hero and Placeholder Block ("Page coming soon").
 */
export default function BookingComingSoonPage() {
  const { t } = useTranslation('services');

  return (
    <main className="services-page">
      <section className="page-hero">
        <p className="page-hero__overline">{t('overline')}</p>
        <h1 className="page-hero__title">{t('booking.title')}</h1>
        <p className="page-hero__subtitle">{t('booking.subtitle')}</p>
      </section>

      <div className="services-content">
        <section className="placeholder-block">
          <img src={sparkleIcon} alt="" width={40} height={40} />
          <h2 className="placeholder-block__title">
            {t('booking.comingSoonTitle')}
          </h2>
          <p className="placeholder-block__text">{t('booking.comingSoon')}</p>
          <p className="placeholder-block__text">
            {t('booking.callUs')} <a href="tel:+14506884008">(450) 688-4008</a>
          </p>
          <Link to="/services" className="button-outline">
            {t('backToServices')}
          </Link>
        </section>
      </div>
    </main>
  );
}
