import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from 'react-bootstrap/Modal';
import { ownerClientApi } from './ownerClientApi';

import type {
  OwnerClientSummary,
  OwnerClientProfile,
  UpdateClientProfile,
} from './ownerClientTypes';

import './OwnerClients.css';

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia('(max-width: 768px)').matches,
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 768px)');

    const handleChange = (event: MediaQueryListEvent) => {
      setIsMobile(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);

    return () => {
      mediaQuery.removeEventListener('change', handleChange);
    };
  }, []);

  return isMobile;
}

function createForm(profile: OwnerClientProfile): UpdateClientProfile {
  return {
    fullName: profile.fullName,
    email: profile.email ?? '',
    phoneNumber: (profile.phoneNumber ?? '').replace(/[\s().-]/g, ''),
    notes: profile.notes ?? '',
  };
}

export default function OwnerClients() {
  const { t, i18n, ready } = useTranslation(['client', 'schedule']);

  const isMobile = useIsMobile();

  const [clients, setClients] = useState<OwnerClientSummary[]>([]);
  const [search, setSearch] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [profile, setProfile] = useState<OwnerClientProfile | null>(null);

  const [form, setForm] = useState<UpdateClientProfile | null>(null);

  const [loadingClients, setLoadingClients] = useState(true);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  const [listError, setListError] = useState(false);
  const [profileError, setProfileError] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [refreshKey, setRefreshKey] = useState(0);
  const [profileRefreshKey, setProfileRefreshKey] = useState(0);

  const isFrench = i18n.language.startsWith('fr');
  const locale = isFrench ? 'fr-CA' : 'en-CA';

  // Search and retrieve clients.
  useEffect(() => {
    const controller = new AbortController();

    setLoadingClients(true);
    setListError(false);

    const timeout = window.setTimeout(() => {
      ownerClientApi
        .searchClients(search, controller.signal)
        .then(result => {
          if (!controller.signal.aborted) {
            setClients(result);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setClients([]);
            setListError(true);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setLoadingClients(false);
          }
        });
    }, 250);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [search, refreshKey]);

  // Retrieve the selected client's complete profile.
  useEffect(() => {
    if (!selectedId) return;

    const controller = new AbortController();

    setLoadingProfile(true);
    setProfileError(false);
    setSaveError(false);
    setSaveSuccess(false);
    setProfile(null);
    setForm(null);
    setEditing(false);

    ownerClientApi
      .getClientProfile(selectedId, controller.signal)
      .then(result => {
        if (!controller.signal.aborted) {
          setProfile(result);
          setForm(createForm(result));
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setProfileError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingProfile(false);
        }
      });

    return () => controller.abort();
  }, [selectedId, profileRefreshKey]);

  function selectClient(clientId: string) {
    if (saving || clientId === selectedId) return;

    if (editing && !window.confirm(t('ownerClients.discardChanges'))) {
      return;
    }

    setProfile(null);
    setForm(null);
    setEditing(false);
    setLoadingProfile(true);
    setProfileError(false);
    setSelectedId(clientId);
  }

  // Close the mobile profile without losing search results.
  function closeProfile() {
    if (saving) return;

    if (editing && !window.confirm(t('ownerClients.discardChanges'))) {
      return;
    }

    setSelectedId(null);
    setProfile(null);
    setForm(null);
    setEditing(false);
    setLoadingProfile(false);
    setProfileError(false);
    setSaveError(false);
    setSaveSuccess(false);
  }

  function updateField(field: keyof UpdateClientProfile, value: string) {
    setForm(previous => (previous ? { ...previous, [field]: value } : null));

    setSaveSuccess(false);
    setSaveError(false);
  }

  function cancelEditing() {
    if (profile) {
      setForm(createForm(profile));
    }

    setEditing(false);
    setSaveError(false);
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault();

    if (!selectedId || !form || saving || !editing) return;

    setSaving(true);
    setSaveError(false);
    setSaveSuccess(false);

    try {
      const result = await ownerClientApi.updateClientProfile(selectedId, {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phoneNumber: form.phoneNumber?.trim() || null,
        notes: form.notes?.trim() || null,
      });

      setProfile(result);
      setForm(createForm(result));
      setEditing(false);
      setSaveSuccess(true);

      setRefreshKey(previous => previous + 1);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }

  function formatDate(value: string) {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'America/Toronto',
    }).format(new Date(value));
  }

  // Shared profile content for desktop and mobile.
  function renderProfile() {
    return (
      <section
        className="owner-clients-panel"
        aria-labelledby="client-profile-title"
        aria-busy={loadingProfile || saving}
      >
        <div className="owner-client-profile-header">
          <h2 id="client-profile-title">
            {profile?.fullName || t('ownerClients.profile')}
          </h2>

          {profile && !editing && (
            <button
              type="button"
              className="owner-clients-secondary"
              onClick={() => {
                setEditing(true);
                setSaveSuccess(false);
              }}
            >
              {t('ownerClients.edit')}
            </button>
          )}
        </div>

        {!selectedId ? (
          <p role="status">{t('ownerClients.selectClient')}</p>
        ) : loadingProfile ? (
          <p role="status">{t('ownerClients.loadingProfile')}</p>
        ) : profileError ? (
          <div role="alert">
            <p>{t('ownerClients.profileError')}</p>

            <button
              type="button"
              className="owner-clients-secondary"
              onClick={() =>
                setProfileRefreshKey(previous => previous + 1)
              }
            >
              {t('ownerClients.retry')}
            </button>
          </div>
        ) : profile && form ? (
          <>
            {saveSuccess && (
              <p role="status" className="owner-clients-success">
                {t('ownerClients.saveSuccess')}
              </p>
            )}

            {saveError && (
              <p role="alert" className="owner-clients-error">
                {t('ownerClients.saveError')}
              </p>
            )}

            <form onSubmit={saveProfile}>
              <fieldset disabled={saving}>
                <legend>{t('ownerClients.contactInformation')}</legend>

                <label htmlFor="client-full-name">
                  {t('ownerClients.fullName')}
                </label>

                <input
                  id="client-full-name"
                  className="owner-clients-input"
                  value={form.fullName}
                  readOnly={!editing}
                  required
                  maxLength={150}
                  onChange={event =>
                    updateField('fullName', event.target.value)
                  }
                />

                <label htmlFor="client-email">
                  {t('ownerClients.email')}
                </label>

                <input
                  id="client-email"
                  type="email"
                  className="owner-clients-input"
                  value={form.email}
                  readOnly={!editing}
                  required
                  maxLength={254}
                  onChange={event =>
                    updateField('email', event.target.value)
                  }
                />

                <label htmlFor="client-phone">
                  {t('ownerClients.phone')}
                </label>

                <input
                  id="client-phone"
                  type="tel"
                  className="owner-clients-input"
                  value={form.phoneNumber ?? ''}
                  readOnly={!editing}
                  maxLength={16}
                  pattern="[+]?[0-9]{7,15}"
                  aria-describedby={
                    editing ? 'client-phone-help' : undefined
                  }
                  onChange={event =>
                    updateField('phoneNumber', event.target.value)
                  }
                />

                {editing && (
                  <small id="client-phone-help">
                    {t('ownerClients.phoneHelp')}
                  </small>
                )}
              </fieldset>

              <fieldset disabled={saving}>
                <legend>{t('ownerClients.notes')}</legend>

                <label htmlFor="client-notes">
                  {t('ownerClients.privateNotes')}
                </label>

                <textarea
                  id="client-notes"
                  className="owner-clients-input"
                  rows={5}
                  value={form.notes ?? ''}
                  readOnly={!editing}
                  maxLength={2000}
                  onChange={event =>
                    updateField('notes', event.target.value)
                  }
                />
              </fieldset>

              {editing && (
                <div className="owner-clients-actions">
                  <button
                    type="submit"
                    className="owner-clients-primary"
                    disabled={saving}
                  >
                    {saving
                      ? t('ownerClients.saving')
                      : t('ownerClients.save')}
                  </button>

                  <button
                    type="button"
                    className="owner-clients-secondary"
                    disabled={saving}
                    onClick={cancelEditing}
                  >
                    {t('ownerClients.cancel')}
                  </button>
                </div>
              )}
            </form>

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
        ) : null}
      </section>
    );
  }

  if (!ready) {
    return <main aria-busy="true" />;
  }

  return (
    <main className="owner-clients">
      <header className="owner-clients-header">
        <p className="owner-clients-eyebrow">
          {t('ownerClients.workspace')}
        </p>

        <h1>{t('ownerClients.title')}</h1>
      </header>

      <div className="owner-clients-layout">
        <section
          className="owner-clients-panel"
          aria-labelledby="client-list-title"
          aria-busy={loadingClients}
        >
          <h2 id="client-list-title">
            {t('ownerClients.clientList')}
          </h2>

          <label htmlFor="client-search">
            {t('ownerClients.search')}
          </label>

          <input
            id="client-search"
            type="search"
            className="owner-clients-input"
            placeholder={t('ownerClients.searchPlaceholder')}
            value={search}
            onChange={event => setSearch(event.target.value)}
          />

          {loadingClients ? (
            <p role="status">
              {t('ownerClients.loadingClients')}
            </p>
          ) : listError ? (
            <div role="alert">
              <p>{t('ownerClients.listError')}</p>

              <button
                type="button"
                className="owner-clients-secondary"
                onClick={() =>
                  setRefreshKey(previous => previous + 1)
                }
              >
                {t('ownerClients.retry')}
              </button>
            </div>
          ) : clients.length === 0 ? (
            <p role="status">{t('ownerClients.noClients')}</p>
          ) : (
            <ul className="owner-clients-list">
              {clients.map(client => (
                <li key={client.clientId}>
                  <button
                    type="button"
                    className={
                      'owner-client-item' +
                      (selectedId === client.clientId ? ' selected' : '')
                    }
                    aria-pressed={selectedId === client.clientId}
                    aria-haspopup={isMobile ? 'dialog' : undefined}
                    disabled={saving}
                    onClick={() => selectClient(client.clientId)}
                  >
                    <strong>{client.fullName}</strong>

                    <span>
                      {client.email || t('ownerClients.notProvided')}
                    </span>

                    <span>{client.phoneNumber}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Desktop: display the profile beside the client list. */}
        {!isMobile && renderProfile()}
      </div>

      {/* Mobile: display the profile in a full-screen modal. */}
      {isMobile && (
        <Modal
          show={selectedId !== null}
          onHide={closeProfile}
          fullscreen
          backdrop="static"
          keyboard={!saving}
          className="owner-client-mobile-modal"
          aria-labelledby="mobile-profile-title"
        >
          <Modal.Header>
            <Modal.Title id="mobile-profile-title">
              <button
                type="button"
                className="owner-client-back-button"
                onClick={closeProfile}
                disabled={saving}
              >
                <span aria-hidden="true">←</span>
                {t('ownerClients.backToClients')}
              </button>
            </Modal.Title>
          </Modal.Header>

          <Modal.Body className="owner-clients owner-client-modal-body">
            {renderProfile()}
          </Modal.Body>
        </Modal>
      )}
    </main>
  );
}