import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import {
  getServiceDetails,
  serviceDescription,
  serviceName,
  ServiceNotFoundError,
  type SalonService,
} from '@/shared/api/servicesApi';
import { formatPrice } from '@/shared/utils/formatPrice';
import './services.css';

type DetailsState =
  | { status: 'loading' }
  | { status: 'notFound' }
  | { status: 'error' }
  | { status: 'loaded'; service: SalonService };

/**
 * US-12.1: "clients can select a service to view more details". A service that
 * is unknown or unavailable is reported as such and offers no way to book it
 * ("unavailable services cannot be booked", decision D5).
 */
export default function ServiceDetailsPage() {
  const { serviceId = '' } = useParams();
  const { t, i18n } = useTranslation('services');
  const [state, setState] = useState<DetailsState>({ status: 'loading' });

  useEffect(() => {
    let ignore = false;

    getServiceDetails(serviceId)
      .then(service => {
        if (!ignore) setState({ status: 'loaded', service });
      })
      .catch((error: unknown) => {
        if (ignore) return;
        setState({
          status: error instanceof ServiceNotFoundError ? 'notFound' : 'error',
        });
      });

    return () => {
      ignore = true;
    };
  }, [serviceId]);

  const description =
    state.status === 'loaded'
      ? serviceDescription(state.service, i18n.language)
      : null;

  return (
    <main className="services-page service-details">
      {state.status === 'loading' && (
        <p role="status">{t('detailsLoading')}</p>
      )}

      {state.status === 'error' && <p role="alert">{t('detailsError')}</p>}

      {state.status === 'notFound' && (
        <>
          <h1>{t('notFoundTitle')}</h1>
          <p>{t('notFound')}</p>
        </>
      )}

      {state.status === 'loaded' && (
        <>
          <h1>{serviceName(state.service, i18n.language)}</h1>
          {description && <p>{description}</p>}
          <dl>
            <dt>{t('price')}</dt>
            <dd>{formatPrice(state.service.price, i18n.language)}</dd>
            <dt>{t('duration')}</dt>
            <dd>{t('durationMinutes', { count: state.service.duration })}</dd>
          </dl>
        </>
      )}

      <p>
        <Link to="/services">{t('backToServices')}</Link>
      </p>
    </main>
  );
}
