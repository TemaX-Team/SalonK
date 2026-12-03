import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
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
 * name, description and price; each name opens the service's details.
 * Service names and descriptions follow the FR/EN toggle (US-12.5).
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
      <h1 id="services-title">{t('title')}</h1>

      {state.status === 'loading' && <p role="status">{t('loading')}</p>}

      {state.status === 'error' && <p role="alert">{t('error')}</p>}

      {state.status === 'loaded' && state.services.length === 0 && (
        <p>{t('empty')}</p>
      )}

      {state.status === 'loaded' && state.services.length > 0 && (
        <ul className="services-list" aria-labelledby="services-title">
          {state.services.map(service => {
            const description = serviceDescription(service, i18n.language);

            return (
              <li key={service.serviceId} className="service-card">
                <h2>
                  <Link to={`/services/${service.serviceId}`}>
                    {serviceName(service, i18n.language)}
                  </Link>
                </h2>
                {description && <p>{description}</p>}
                <p className="service-price">
                  {formatPrice(service.price, i18n.language)}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
