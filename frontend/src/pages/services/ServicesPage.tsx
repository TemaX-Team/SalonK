import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import arrowRightIcon from '@/assets/icons/arrow-right.svg';
import clockIcon from '@/assets/icons/clock-muted.svg';
import {
  getServices,
  serviceDescription,
  serviceName,
  type SalonService,
} from '@/shared/api/servicesApi';
import { formatPrice } from '@/shared/utils/formatPrice';
import './services.css';

type CatalogueState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; services: SalonService[] };

/**
 * US-12.1 Browse Services (Table 8-12): every available service with its
 * name, description and price; each card opens the service's details.
 * Service names and descriptions follow the FR/EN toggle (US-12.5).
 * Layout: Figma "Services" page (Page Hero) and "Service Card" component,
 * without the booking select control and waiver badge (booking is out of
 * scope; the waiver icon is deferred to US-11.2, decision D1).
 */
export default function ServicesPage() {
  const { t, i18n } = useTranslation('services');
  const [state, setState] = useState<CatalogueState>({ status: 'loading' });

  useEffect(() => {
    let ignore = false;

    getServices()
      .then(services => {
        if (!ignore) setState({ status: 'loaded', services });
      })
      .catch(() => {
        if (!ignore) setState({ status: 'error' });
      });

    return () => {
      ignore = true;
    };
  }, []);

  return (
    <main className="services-page">
      <section className="page-hero">
        <p className="page-hero__overline">{t('overline')}</p>
        <h1 id="services-title" className="page-hero__title">
          {t('title')}
        </h1>
        <p className="page-hero__subtitle">{t('subtitle')}</p>
        <Link to="/book" className="button-primary page-hero__action">
          {t('bookAppointment')}
          <img src={arrowRightIcon} alt="" width={24} height={24} />
        </Link>
      </section>

      <div className="services-content">
        {state.status === 'loading' && (
          <p role="status" className="services-message">
            {t('loading')}
          </p>
        )}

        {state.status === 'error' && (
          <p role="alert" className="services-message services-message--error">
            {t('error')}
          </p>
        )}

        {state.status === 'loaded' && state.services.length === 0 && (
          <p className="services-message">{t('empty')}</p>
        )}

        {state.status === 'loaded' && state.services.length > 0 && (
          <ul className="services-grid" aria-labelledby="services-title">
            {state.services.map(service => {
              const description = serviceDescription(service, i18n.language);

              return (
                <li key={service.serviceId} className="service-card">
                  <div className="service-card__image" aria-hidden="true" />
                  <div className="service-card__body">
                    <h2 className="service-card__name">
                      <Link to={`/services/${service.serviceId}`}>
                        {serviceName(service, i18n.language)}
                      </Link>
                    </h2>
                    {description && (
                      <p className="service-card__description">{description}</p>
                    )}
                    <div className="service-card__meta">
                      <span className="service-card__duration">
                        <img src={clockIcon} alt="" width={18} height={18} />
                        {t('durationMinutes', { count: service.duration })}
                      </span>
                      <p className="service-card__price">
                        {formatPrice(service.price, i18n.language)}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
