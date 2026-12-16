import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { SALON_TIME_ZONE } from '@/pages/appointment-booking/appointment/owner/availability/availabilityForm';
import {
  deactivateService,
  getActiveAppointments,
  serviceName,
  type SalonService,
  type ServiceAppointment,
} from '../servicesApi';
import OwnerServiceDialog from './OwnerServiceDialog';

interface DeactivateServiceDialogProps {
  service: SalonService;
  onCancel: () => void;
  /** Called once deactivated, with how many active appointments still use the service. */
  onDeactivated: (activeAppointments: number) => void;
}

type AppointmentsState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; appointments: ServiceAppointment[] };

const TITLE_ID = 'deactivate-service-title';
const INTRO_ID = 'deactivate-service-intro';

/** "lundi 21 décembre 2026, 10 h 00 – 11 h 30", in salon time. */
function formatWhen(appointment: ServiceAppointment, language: string): string {
  const day = new Intl.DateTimeFormat(language, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: SALON_TIME_ZONE,
  });
  const time = new Intl.DateTimeFormat(language, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: SALON_TIME_ZONE,
  });
  const start = new Date(appointment.startTime);

  return `${day.format(start)}, ${time.format(start)} – ${time.format(new Date(appointment.endTime))}`;
}

/**
 * OWN-SLK-75 Deactivate service: before the Owner confirms, the window lists the
 * active appointments that use the service. They are kept, not cancelled. The
 * service can only be deactivated once that list has loaded, so the Owner never
 * deactivates without seeing it.
 */
export default function DeactivateServiceDialog({
  service,
  onCancel,
  onDeactivated,
}: DeactivateServiceDialogProps) {
  const { t, i18n } = useTranslation('owner');
  const language = i18n.language;
  const [state, setState] = useState<AppointmentsState>({ status: 'loading' });
  const [deactivating, setDeactivating] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;

    getActiveAppointments(service.serviceId)
      .then(appointments => {
        if (current) setState({ status: 'loaded', appointments });
      })
      .catch(() => {
        if (current) setState({ status: 'error' });
      });

    return () => {
      current = false;
    };
  }, [service.serviceId]);

  async function deactivate(appointments: ServiceAppointment[]) {
    setDeactivating(true);
    setFailed(false);
    try {
      await deactivateService(service.serviceId);
      onDeactivated(appointments.length);
    } catch {
      setFailed(true);
      setDeactivating(false);
    }
  }

  function renderAppointments() {
    if (state.status === 'loading') {
      return <p>{t('serviceManagement.appointmentsLoading')}</p>;
    }

    if (state.status === 'error') {
      return (
        <p role="alert" className="owner-services-error">
          {t('serviceManagement.appointmentsLoadError')}
        </p>
      );
    }

    if (state.appointments.length === 0) {
      return <p>{t('serviceManagement.noActiveAppointments')}</p>;
    }

    return (
      <>
        <p id="deactivate-service-appointments">
          {t('serviceManagement.activeAppointments', { count: state.appointments.length })}
        </p>
        <ul className="owner-services-appointments" aria-labelledby="deactivate-service-appointments">
          {state.appointments.map(appointment => (
            <li key={appointment.appointmentId}>
              <Link to={`/owner/schedule/appointments/${appointment.appointmentId}`}>
                {formatWhen(appointment, language)}
              </Link>
              <span>{appointment.clientName}</span>
              <span>
                {appointment.services.map(included => serviceName(included, language)).join(', ')}
              </span>
            </li>
          ))}
        </ul>
      </>
    );
  }

  return (
    <OwnerServiceDialog
      titleId={TITLE_ID}
      describedBy={INTRO_ID}
      closable={!deactivating}
      onClose={onCancel}
      focusDialog
      className="owner-services-dialog--narrow"
    >
      <h2 id={TITLE_ID}>
        {t('serviceManagement.deactivateTitle', { name: serviceName(service, language) })}
      </h2>
      <p id={INTRO_ID}>{t('serviceManagement.deactivateIntro')}</p>

      {renderAppointments()}

      {failed && (
        <p role="alert" className="owner-services-error">
          {t('serviceManagement.deactivateError')}
        </p>
      )}

      <div className="owner-services-actions">
        {state.status === 'loaded' && (
          <button
            type="button"
            className="owner-services-primary"
            disabled={deactivating}
            onClick={() => deactivate(state.appointments)}
          >
            {deactivating
              ? t('serviceManagement.deactivating')
              : t('serviceManagement.confirmDeactivate')}
          </button>
        )}
        <button
          type="button"
          className="owner-services-secondary"
          disabled={deactivating}
          onClick={onCancel}
        >
          {t('serviceManagement.cancel')}
        </button>
      </div>
    </OwnerServiceDialog>
  );
}
