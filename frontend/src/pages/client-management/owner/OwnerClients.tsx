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
    () => window.matchMedia('(max-width: 768px)').matches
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
  const phone = (profile.phoneNumber ?? '').replace(/[\s().-]/g, '');

  return {
    fullName: profile.fullName,
    email: profile.email ?? '',
    phoneNumber: /^\+?1[0-9]{10}$/.test(phone) ? phone.slice(-10) : phone,
    notes: profile.notes ?? '',
  };
}

type ProfileField = keyof UpdateClientProfile;
type ValidationErrors = Partial<Record<ProfileField, boolean>>;

const validationFields: ProfileField[] = [
  'fullName',
  'email',
  'phoneNumber',
  'notes',
];

const fieldIds: Record<ProfileField, string> = {
  fullName: 'client-full-name',
  email: 'client-email',
  phoneNumber: 'client-phone',
  notes: 'client-notes',
};

function isValidField(field: ProfileField, value: string): boolean {
  const trimmed = value.trim();

  switch (field) {
    case 'fullName':
      return (
        trimmed.length <= 150 &&
        /\p{L}/u.test(trimmed) &&
        /^[\p{L}\p{M} .'’·\p{Pd}]+$/u.test(trimmed)
      );
    case 'email':
      return (
        trimmed.length <= 254 &&
        /^[a-z0-9!#$%&'*+\/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+\/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(
          trimmed
        )
      );
    case 'phoneNumber':
      return trimmed === '' || /^[0-9]{10}$/.test(trimmed);
    case 'notes':
      return value.length <= 2000;
  }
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
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>(
    {}
  );
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [refreshKey, setRefreshKey] = useState(0);
  const [profileRefreshKey, setProfileRefreshKey] = useState(0);

  const isFrench = i18n.language.startsWith('fr');
  const locale = isFrench ? 'fr-CA' : 'en-CA';

  const validationMessages: Record<ProfileField, string> = {
    fullName: t('ownerClients.invalidName', {
      defaultValue: isFrench
        ? 'Entrez un nom valide, sans chiffres ni symboles non autorisés.'
        : 'Enter a valid name without numbers or unsupported symbols.',
    }),
    email: t('ownerClients.invalidEmail', {
      defaultValue: isFrench
        ? 'Entrez une adresse courriel valide (ex. : nom@exemple.ca).'
        : 'Enter a valid email address (e.g. name@example.ca).',
    }),
    phoneNumber: t('ownerClients.invalidPhone', {
      defaultValue: isFrench
        ? 'Entrez exactement 10 chiffres ou laissez ce champ vide.'
        : 'Enter exactly 10 digits or leave this field empty.',
    }),
    notes: t('ownerClients.invalidNotes', {
      defaultValue: isFrench
        ? 'Les notes ne doivent pas dépasser 2 000 caractères.'
        : 'Notes cannot exceed 2,000 characters.',
    }),
  };

  function renderFieldError(field: ProfileField) {
    if (!editing || !validationErrors[field]) return null;

    return (
      <p
        id={`${fieldIds[field]}-error`}
        role="alert"
        style={{ color: '#992929', marginTop: '-8px', marginBottom: '12px' }}
      >
        {validationMessages[field]}
      </p>
    );
  }

  function fieldValidationProps(field: ProfileField) {
    const invalid = editing && Boolean(validationErrors[field]);
    const describedBy = [
      field === 'phoneNumber' && editing ? 'client-phone-help' : '',
      invalid ? `${fieldIds[field]}-error` : '',
    ]
      .filter(Boolean)
      .join(' ');

    return {
      'aria-invalid': invalid || undefined,
      'aria-describedby': describedBy || undefined,
      style: invalid
        ? { borderColor: '#992929', borderWidth: '2px' }
        : undefined,
    };
  }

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
    setValidationErrors({});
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
    setValidationErrors({});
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
    setValidationErrors({});
    setSaveSuccess(false);
  }

  function updateField(field: keyof UpdateClientProfile, value: string) {
    if (field === 'phoneNumber') {
      const digits = value.replace(/[^0-9]/g, '');
      value = digits.slice(0, 10);
    }

    setForm(previous => (previous ? { ...previous, [field]: value } : null));

    setValidationErrors(previous => ({
      ...previous,
      [field]:
        previous[field] && !isValidField(field, value) ? true : undefined,
    }));

    setSaveSuccess(false);
    setSaveError(false);
  }

  function cancelEditing() {
    if (profile) {
      setForm(createForm(profile));
    }

    setEditing(false);
    setSaveError(false);
    setValidationErrors({});
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedId || !form || saving || !editing) return;

    const errors: ValidationErrors = {};

    for (const field of validationFields) {
      if (!isValidField(field, form[field] ?? '')) {
        errors[field] = true;
      }
    }

    setValidationErrors(errors);
    setSaveError(false);
    setSaveSuccess(false);

    const firstInvalid = validationFields.find(field => errors[field]);
    if (firstInvalid) {
      event.currentTarget
        .querySelector<HTMLElement>(`#${fieldIds[firstInvalid]}`)
        ?.focus();
      return;
    }

    setSaving(true);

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
                setValidationErrors({});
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
              onClick={() => setProfileRefreshKey(previous => previous + 1)}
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

            <form noValidate onSubmit={saveProfile}>
              <fieldset disabled={saving}>
                <legend>{t('ownerClients.contactInformation')}</legend>

                <label htmlFor="client-full-name">
                  {t('ownerClients.fullName')}
                </label>

                <input
                  id="client-full-name"
                  {...fieldValidationProps('fullName')}
                  className="owner-clients-input"
                  value={form.fullName}
                  readOnly={!editing}
                  required
                  maxLength={150}
                  onChange={event =>
                    updateField('fullName', event.target.value)
                  }
                />
                {renderFieldError('fullName')}

                <label htmlFor="client-email">{t('ownerClients.email')}</label>

                <input
                  id="client-email"
                  {...fieldValidationProps('email')}
                  type="email"
                  className="owner-clients-input"
                  value={form.email}
                  readOnly={!editing}
                  required
                  maxLength={254}
                  onChange={event => updateField('email', event.target.value)}
                />
                {renderFieldError('email')}

                <label htmlFor="client-phone">{t('ownerClients.phone')}</label>

                <input
                  id="client-phone"
                  {...fieldValidationProps('phoneNumber')}
                  type="tel"
                  inputMode="numeric"
                  className="owner-clients-input"
                  value={form.phoneNumber ?? ''}
                  readOnly={!editing}
                  pattern="[0-9]{10}"
                  onChange={event =>
                    updateField('phoneNumber', event.target.value)
                  }
                  onPaste={event => {
                    if (!editing || saving) return;
                    event.preventDefault();
                    const digits = event.clipboardData
                      .getData('text')
                      .replace(/[^0-9]/g, '');
                    if (!digits) return;
                    const pasted = /^1[0-9]{10}$/.test(digits)
                      ? digits.slice(1)
                      : digits;
                    const input = event.currentTarget;
                    const start = input.selectionStart ?? input.value.length;
                    const end = input.selectionEnd ?? start;
                    updateField(
                      'phoneNumber',
                      input.value.slice(0, start) +
                        pasted +
                        input.value.slice(end)
                    );
                  }}
                />
                {renderFieldError('phoneNumber')}

                {editing && (
                  <small id="client-phone-help">
                    {t('ownerClients.phoneHelpTenDigits', {
                      defaultValue: isFrench
                        ? 'Entrez 10 chiffres sans indicatif de pays, ou laissez ce champ vide.'
                        : 'Enter 10 digits without a country code, or leave blank.',
                    })}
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
                  {...fieldValidationProps('notes')}
                  className="owner-clients-input"
                  rows={5}
                  value={form.notes ?? ''}
                  readOnly={!editing}
                  maxLength={2000}
                  onChange={event => updateField('notes', event.target.value)}
                />
                {renderFieldError('notes')}
              </fieldset>

              {editing && (
                <div className="owner-clients-actions">
                  <button
                    type="submit"
                    className="owner-clients-primary"
                    disabled={saving}
                  >
                    {saving ? t('ownerClients.saving') : t('ownerClients.save')}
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
        <p className="owner-clients-eyebrow">{t('ownerClients.workspace')}</p>

        <h1>{t('ownerClients.title')}</h1>
      </header>

      <div className="owner-clients-layout">
        <section
          className="owner-clients-panel"
          aria-labelledby="client-list-title"
          aria-busy={loadingClients}
        >
          <h2 id="client-list-title">{t('ownerClients.clientList')}</h2>

          <label htmlFor="client-search">{t('ownerClients.search')}</label>

          <input
            id="client-search"
            type="search"
            className="owner-clients-input"
            placeholder={t('ownerClients.searchPlaceholder')}
            value={search}
            onChange={event => setSearch(event.target.value)}
          />

          {loadingClients ? (
            <p role="status">{t('ownerClients.loadingClients')}</p>
          ) : listError ? (
            <div role="alert">
              <p>{t('ownerClients.listError')}</p>

              <button
                type="button"
                className="owner-clients-secondary"
                onClick={() => setRefreshKey(previous => previous + 1)}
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

                    <span>{client.email || t('ownerClients.notProvided')}</span>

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
