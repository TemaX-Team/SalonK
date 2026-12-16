import { useTranslation } from 'react-i18next';
import OwnerProfileManagement from '@/shared/components/profile-management/OwnerProfileManagement';
import type { ProfileForm } from '@/shared/components/profile-management/OwnerProfileManagement';
import { ownerClientApi } from '../helpers/ownerClientApi';
import type {
  OwnerClientSummary,
  OwnerClientProfile,
  UpdateClientProfile,
} from '../helpers/ownerClientTypes';
import ClientReportsSection from '../components/ClientReportsSection';
import ClientFlagBadge from '../components/ClientFlagBadge';

function normalizeProfile<T extends OwnerClientSummary | OwnerClientProfile>(
  profile: T
) {
  return {
    ...profile,
    id: profile.clientId,
    name: profile.fullName,
  };
}

async function searchProfiles(search: string, signal: AbortSignal) {
  const results = await ownerClientApi.searchClients(search, signal);
  return results.map(normalizeProfile);
}

async function getProfile(id: string, signal: AbortSignal) {
  return normalizeProfile(await ownerClientApi.getClientProfile(id, signal));
}

async function updateProfile(id: string, form: ProfileForm) {
  const payload: UpdateClientProfile = {
    fullName: form.name,
    email: form.email,
    phoneNumber: form.phoneNumber,
    notes: form.notes,
  };

  return normalizeProfile(
    await ownerClientApi.updateClientProfile(id, payload)
  );
}

const clientKeys: Record<string, string> = {
  name: 'fullName',
  selectProfile: 'selectClient',
  profileList: 'clientList',
  loadingProfiles: 'loadingClients',
  noProfiles: 'noClients',
  backToList: 'backToClients',
};

export default function OwnerClients() {
  const { t, i18n, ready } = useTranslation(['client', 'schedule']);

  const isFrench = i18n.language.startsWith('fr');

  function formatDate(value: string) {
    return new Intl.DateTimeFormat(isFrench ? 'fr-CA' : 'en-CA', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'America/Toronto',
    }).format(new Date(value));
  }

  return (
    <OwnerProfileManagement
      kind="client"
      ready={ready}
      isFrench={isFrench}
      translate={(key, options) =>
        options
          ? t(`ownerClients.${clientKeys[key] ?? key}`, options)
          : t(`ownerClients.${clientKeys[key] ?? key}`)
      }
      searchProfiles={searchProfiles}
      getProfile={getProfile}
      updateProfile={updateProfile}
      renderListBadge={entry => (
        <ClientFlagBadge isFlagged={entry.isFlagged === true} />
      )}
      renderExtra={(profile, { refreshList }) => (
        <>
          <ClientReportsSection
            key={profile.clientId}
            clientId={profile.clientId}
            clientName={profile.fullName}
            onReportCreated={refreshList}
          />

          <section
            className="owner-client-history"
            aria-labelledby="appointment-history-title"
          >
            <h3 id="appointment-history-title">
              {t('ownerClients.appointmentHistory')}
            </h3>

            {profile.appointmentHistory.length === 0 ? (
              <p>{t('ownerClients.noAppointments')}</p>
            ) : (
              <ul className="owner-client-appointments">
                {profile.appointmentHistory.map(appointment => (
                  <li key={appointment.appointmentId}>
                    <strong>
                      {(isFrench
                        ? appointment.serviceNamesFr
                        : appointment.serviceNamesEn
                      ).join(', ')}
                    </strong>

                    <span>{formatDate(appointment.startTime)}</span>

                    <span className="owner-appointment-status">
                      {t(`schedule:statuses.${appointment.status}`, {
                        defaultValue: appointment.status,
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    />
  );
}
