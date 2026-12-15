import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import clockIcon from '@/assets/icons/clock-muted.svg';
import { waiverTitle } from '@/pages/client-management/waiver/waiversApi';
import { formatPrice } from '@/shared/utils/formatPrice';
import {
  createService,
  getOwnerServices,
  reactivateService,
  serviceDescription,
  serviceName,
  type SalonService,
} from '../servicesApi';
import DeactivateServiceDialog from './DeactivateServiceDialog';
import EditServiceModal from './EditServiceModal';
import OwnerServiceForm from './OwnerServiceForm';
import { EMPTY_SERVICE_FORM, toNewService, type ServiceFormValues } from './serviceForm';
import { useWaiverOptions } from './useWaiverOptions';
import '../services.css';
import './OwnerServices.css';

type LoadState = 'loading' | 'loaded' | 'error';

const NEW_SERVICE_TITLE_ID = 'new-service-title';

const editButtonId = (serviceId: number) => `service-${serviceId}-edit`;
const deactivateButtonId = (serviceId: number) => `service-${serviceId}-deactivate`;
const reactivateButtonId = (serviceId: number) => `service-${serviceId}-reactivate`;
const nameId = (serviceId: number) => `service-${serviceId}-name`;

/**
 * Add Service: the Owner sees the salon's services and adds new ones.
 * New services are active, so they appear in the public catalogue at once.
 * Assign waiver to service: a service can require waivers from the Waivers page.
 * OWN-SLK-75: the Owner edits a service in a window, deactivates it after seeing
 * the appointments that use it (they are kept), and reactivates it. Deactivated
 * services stay on this page, marked as such; clients no longer see them.
 */
export default function OwnerServices() {
  const { t, i18n, ready } = useTranslation('owner');
  const [services, setServices] = useState<SalonService[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SalonService | null>(null);
  const [deactivating, setDeactivating] = useState<SalonService | null>(null);
  const [reactivatingId, setReactivatingId] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Where focus goes once the list shows the change (a card's button).
  const [focusTarget, setFocusTarget] = useState<string | null>(null);
  const waivers = useWaiverOptions();

  useEffect(() => {
    let active = true;

    getOwnerServices()
      .then(loaded => {
        if (active) {
          setServices(loaded);
          setLoadState('loaded');
        }
      })
      .catch(() => {
        if (active) setLoadState('error');
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!focusTarget) return;
    document.getElementById(focusTarget)?.focus();
    setFocusTarget(null);
  }, [focusTarget]);

  if (!ready) {
    return <main aria-busy="true" />;
  }

  const language = i18n.language;

  function announce(message: string) {
    setErrorMessage(null);
    setStatusMessage(message);
  }

  function replaceService(changed: SalonService) {
    setServices(previous =>
      previous.map(service => (service.serviceId === changed.serviceId ? changed : service))
    );
  }

  function openForm() {
    setStatusMessage(null);
    setFormOpen(true);
  }

  async function addService(values: ServiceFormValues) {
    const created = await createService(toNewService(values));
    setServices(previous => [...previous, created]);
    setLoadState('loaded');
    announce(t('serviceManagement.created', { name: serviceName(created, language) }));
    setFormOpen(false);
  }

  function closeEdit() {
    if (editing) setFocusTarget(editButtonId(editing.serviceId));
    setEditing(null);
  }

  function edited(saved: SalonService) {
    // The edit never changes whether the service is active.
    replaceService({ ...saved, active: editing?.active ?? saved.active });
    announce(t('serviceManagement.updated', { name: serviceName(saved, language) }));
    setFocusTarget(editButtonId(saved.serviceId));
    setEditing(null);
  }

  function closeDeactivate() {
    if (deactivating) setFocusTarget(deactivateButtonId(deactivating.serviceId));
    setDeactivating(null);
  }

  function deactivated(activeAppointments: number) {
    if (!deactivating) return;
    const name = serviceName(deactivating, language);
    replaceService({ ...deactivating, active: false });
    announce(
      activeAppointments === 0
        ? t('serviceManagement.deactivated', { name })
        : t('serviceManagement.deactivatedWithAppointments', { name, count: activeAppointments })
    );
    setFocusTarget(reactivateButtonId(deactivating.serviceId));
    setDeactivating(null);
  }

  async function reactivate(service: SalonService) {
    const name = serviceName(service, language);
    setReactivatingId(service.serviceId);
    try {
      await reactivateService(service.serviceId);
      replaceService({ ...service, active: true });
      announce(t('serviceManagement.reactivated', { name }));
      setFocusTarget(deactivateButtonId(service.serviceId));
    } catch {
      setStatusMessage(null);
      setErrorMessage(t('serviceManagement.reactivateError', { name }));
    } finally {
      setReactivatingId(null);
    }
  }

  function renderCard(service: SalonService) {
    const description = serviceDescription(service, language);
    const inactive = service.active === false;

    return (
      <li
        key={service.serviceId}
        className={`service-card owner-service-card${inactive ? ' owner-service-card--inactive' : ''}`}
      >
        <div className="service-card__image" aria-hidden="true" />
        <div className="service-card__body">
          {inactive && (
            <p className="owner-service-card__badge">{t('serviceManagement.deactivatedBadge')}</p>
          )}
          <h3 id={nameId(service.serviceId)} className="service-card__name">
            {serviceName(service, language)}
          </h3>
          {description && <p className="service-card__description">{description}</p>}
          {service.waivers && service.waivers.length > 0 && (
            <p className="owner-service-card__waivers">
              {t('serviceManagement.requiredWaivers', {
                titles: service.waivers.map(waiver => waiverTitle(waiver, language)).join(', '),
              })}
            </p>
          )}
          <div className="service-card__meta">
            <span className="service-card__duration">
              <img src={clockIcon} alt="" width={18} height={18} />
              {t('serviceManagement.durationMinutes', { count: service.duration })}
            </span>
            <p className="service-card__price">{formatPrice(service.price, language)}</p>
          </div>
          <div className="owner-services-actions owner-service-card__actions">
            <button
              id={editButtonId(service.serviceId)}
              type="button"
              className="owner-services-secondary"
              aria-describedby={nameId(service.serviceId)}
              onClick={() => setEditing(service)}
            >
              {t('serviceManagement.edit')}
            </button>
            {inactive ? (
              <button
                id={reactivateButtonId(service.serviceId)}
                type="button"
                className="owner-services-secondary"
                aria-describedby={nameId(service.serviceId)}
                disabled={reactivatingId === service.serviceId}
                onClick={() => reactivate(service)}
              >
                {t('serviceManagement.reactivate')}
              </button>
            ) : (
              <button
                id={deactivateButtonId(service.serviceId)}
                type="button"
                className="owner-services-secondary"
                aria-describedby={nameId(service.serviceId)}
                onClick={() => setDeactivating(service)}
              >
                {t('serviceManagement.deactivate')}
              </button>
            )}
          </div>
        </div>
      </li>
    );
  }

  // Same hero band and service cards as the public Services page (services.css).
  return (
    <main className="services-page owner-services">
      <section className="page-hero">
        <p className="page-hero__overline">{t('serviceManagement.workspace')}</p>
        <h1 className="page-hero__title">{t('serviceManagement.title')}</h1>
        <p className="page-hero__subtitle">{t('serviceManagement.intro')}</p>
        {!formOpen && (
          <button type="button" className="button-primary page-hero__action" onClick={openForm}>
            {t('serviceManagement.add')}
          </button>
        )}
      </section>

      <div className="services-content">
        {statusMessage && (
          <p role="status" className="owner-services-success">
            {statusMessage}
          </p>
        )}

        {errorMessage && (
          <p role="alert" className="owner-services-error">
            {errorMessage}
          </p>
        )}

        {formOpen && (
          <section className="owner-services-form-card" aria-labelledby={NEW_SERVICE_TITLE_ID}>
            <h2 id={NEW_SERVICE_TITLE_ID}>{t('serviceManagement.formTitle')}</h2>
            <OwnerServiceForm
              idPrefix="new-service"
              labelledBy={NEW_SERVICE_TITLE_ID}
              initialValues={EMPTY_SERVICE_FORM}
              waivers={waivers}
              submitLabel={t('serviceManagement.save')}
              errorMessage={t('serviceManagement.createError')}
              onSubmit={addService}
              onCancel={() => setFormOpen(false)}
            />
          </section>
        )}

        <h2 id="owner-services-list-title" className="owner-services-list-title">
          {t('serviceManagement.listTitle')}
        </h2>

        {loadState === 'loading' && (
          <p role="status" className="services-message">
            {t('serviceManagement.loading')}
          </p>
        )}

        {loadState === 'error' && (
          <p role="alert" className="services-message services-message--error">
            {t('serviceManagement.loadError')}
          </p>
        )}

        {loadState === 'loaded' && services.length === 0 && (
          <p className="services-message">{t('serviceManagement.empty')}</p>
        )}

        {services.length > 0 && (
          <ul className="services-grid" aria-labelledby="owner-services-list-title">
            {services.map(renderCard)}
          </ul>
        )}
      </div>

      {editing && (
        <EditServiceModal
          service={editing}
          waivers={waivers}
          onCancel={closeEdit}
          onSaved={edited}
        />
      )}

      {deactivating && (
        <DeactivateServiceDialog
          service={deactivating}
          onCancel={closeDeactivate}
          onDeactivated={deactivated}
        />
      )}
    </main>
  );
}
