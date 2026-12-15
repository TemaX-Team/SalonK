import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import arrowRightIcon from '@/assets/icons/arrow-right.svg';
import clockIcon from '@/assets/icons/clock-muted.svg';
import {
  getServiceDetails,
  serviceDescription,
  serviceName,
  ServiceNotFoundError,
  type SalonService,
} from './servicesApi';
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

  // Assign waiver to service: the client learns before booking which waivers to sign.
  const waivers = state.status === 'loaded' ? state.service.waivers ?? [] : [];
  const waiverTitles = waivers
    .map(waiver => (i18n.language.toLowerCase().startsWith('fr') ? waiver.titleFr : waiver.titleEn))
    .join(', ');

  // No Figma screen exists for service details; it reuses the Figma Page Hero
  // and the Service Card styling so it matches the services page. Layout per the
  // PR #10 review: the way back first, then a picture placeholder beside the details.
  return (
    <main className="services-page service-details">
      <div className="service-details__back">
        <Link to="/services" className="button-outline">
          <img src={arrowRightIcon} alt="" width={18} height={18} />
          {t('backToServices')}
        </Link>
      </div>

      {(state.status === 'loading' || state.status === 'error') && (
        <section className="page-hero">
          <p className="page-hero__overline">{t('overline')}</p>
          {state.status === 'loading' ? (
            <p role="status" className="page-hero__subtitle">
              {t('detailsLoading')}
            </p>
          ) : (
            <p
              role="alert"
              className="page-hero__subtitle services-message--error"
            >
              {t('detailsError')}
            </p>
          )}
        </section>
      )}

      {state.status === 'notFound' && (
        <section className="page-hero">
          <p className="page-hero__overline">{t('overline')}</p>
          <h1 className="page-hero__title">{t('notFoundTitle')}</h1>
          <p className="page-hero__subtitle">{t('notFound')}</p>
        </section>
      )}

      {state.status === 'loaded' && (
        <section className="page-hero service-details__layout">
          {/* Room for the service's photo, like the service cards; photos come
              with adding and editing services (US-12.2, US-12.4). */}
          <div
            className="service-details__picture"
            data-testid="service-picture-placeholder"
            aria-hidden="true"
          />
          <div className="service-details__body">
            <p className="page-hero__overline">{t('overline')}</p>
            <h1 className="page-hero__title">
              {serviceName(state.service, i18n.language)}
            </h1>
            {description && (
              <p className="page-hero__subtitle">{description}</p>
            )}
            <dl className="service-details__facts">
              <div>
                <dt>{t('price')}</dt>
                <dd className="service-details__price">
                  {formatPrice(state.service.price, i18n.language)}
                </dd>
              </div>
              <div>
                <dt>{t('duration')}</dt>
                <dd className="service-details__duration">
                  <img src={clockIcon} alt="" width={18} height={18} />
                  {t('durationMinutes', { count: state.service.duration })}
                </dd>
              </div>
            </dl>
            {waivers.length > 0 && (
              <div
                role="note"
                className="service-details__waiver"
                aria-labelledby="service-waiver-title"
              >
                <p id="service-waiver-title" className="service-details__waiver-title">
                  {t('waiverTitle', { count: waivers.length })}
                </p>
                <p className="service-details__waiver-text">
                  {t('waiverNotice', { count: waivers.length, titles: waiverTitles })}
                </p>
              </div>
            )}
            {/* Only an available service can be booked (D5); booking is US-1.3. */}
            <Link
              to={`/book?serviceId=${state.service.serviceId}`}
              className="button-primary page-hero__action"
            >
              {t('bookAppointment')}
              <img src={arrowRightIcon} alt="" width={24} height={24} />
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}
