import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import Modal from 'react-bootstrap/Modal';
import '@/pages/client-management/owner/pages/OwnerClients.css';

interface ProfileSummary {
  id: string;
  name: string;
  email?: string | null;
  phoneNumber?: string | null;
  isFlagged?: boolean;
  /** SLK-64: shows a "pending" badge in the list (artists the owner hasn't approved). */
  pending?: boolean;
}

/** SLK-64: what renderExtra can do, e.g. refresh the list after changing a status. */
export interface ProfileExtraActions {
  refreshList: () => void;
}

interface ManagedProfile extends ProfileSummary {
  notes?: string | null;
}

export interface ProfileForm {
  name: string;
  email: string;
  phoneNumber: string | null;
  notes: string | null;
}

interface OwnerProfileManagementProps<Profile extends ManagedProfile> {
  kind: 'client' | 'artist';
  ready: boolean;
  isFrench: boolean;
  translate: (key: string, options?: { defaultValue: string }) => string;
  searchProfiles: (
    search: string,
    signal: AbortSignal
  ) => Promise<ProfileSummary[]>;
  getProfile: (id: string, signal: AbortSignal) => Promise<Profile>;
  updateProfile: (id: string, form: ProfileForm) => Promise<Profile>;
  renderExtra?: (profile: Profile, actions: ProfileExtraActions) => ReactNode;

  renderListBadge?: (profile: ProfileSummary) => ReactNode;
}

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

function createForm(profile: ManagedProfile): ProfileForm {
  const phone = (profile.phoneNumber ?? '').replace(/[\s().-]/g, '');

  return {
    name: profile.name,
    email: profile.email ?? '',
    phoneNumber: /^\+?1[0-9]{10}$/.test(phone) ? phone.slice(-10) : phone,
    notes: profile.notes ?? '',
  };
}

type ProfileField = keyof ProfileForm;
type ValidationErrors = Partial<Record<ProfileField, boolean>>;

const validationFields: ProfileField[] = [
  'name',
  'email',
  'phoneNumber',
  'notes',
];

function isValidField(field: ProfileField, value: string): boolean {
  const trimmed = value.trim();

  switch (field) {
    case 'name':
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

export default function OwnerProfileManagement<Profile extends ManagedProfile>({
  kind,
  ready,
  isFrench,
  translate: t,
  searchProfiles,
  getProfile,
  updateProfile,
  renderExtra,
  renderListBadge,
}: OwnerProfileManagementProps<Profile>) {
  const isMobile = useIsMobile();

  const [profiles, setProfiles] = useState<ProfileSummary[]>([]);
  const [search, setSearch] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [profile, setProfile] = useState<Profile | null>(null);

  const [form, setForm] = useState<ProfileForm | null>(null);

  const [loadingProfiles, setLoadingProfiles] = useState(true);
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

  const fieldIds: Record<ProfileField, string> = {
    name: `${kind}-full-name`,
    email: `${kind}-email`,
    phoneNumber: `${kind}-phone`,
    notes: `${kind}-notes`,
  };

  const validationMessages: Record<ProfileField, string> = {
    name: t('invalidName', {
      defaultValue: isFrench
        ? 'Entrez un nom valide, sans chiffres ni symboles non autorisés.'
        : 'Enter a valid name without numbers or unsupported symbols.',
    }),
    email: t('invalidEmail', {
      defaultValue: isFrench
        ? 'Entrez une adresse courriel valide (ex. : nom@exemple.ca).'
        : 'Enter a valid email address (e.g. name@example.ca).',
    }),
    phoneNumber: t('invalidPhone', {
      defaultValue: isFrench
        ? 'Entrez exactement 10 chiffres ou laissez ce champ vide.'
        : 'Enter exactly 10 digits or leave this field empty.',
    }),
    notes: t('invalidNotes', {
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
      field === 'phoneNumber' && editing ? `${kind}-phone-help` : '',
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

  // Search and retrieve profiles.
  useEffect(() => {
    const controller = new AbortController();

    setLoadingProfiles(true);
    setListError(false);

    const timeout = window.setTimeout(() => {
      searchProfiles(search, controller.signal)
        .then(result => {
          if (!controller.signal.aborted) {
            setProfiles(result);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setProfiles([]);
            setListError(true);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setLoadingProfiles(false);
          }
        });
    }, 250);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [search, refreshKey, searchProfiles]);

  // Retrieve the selected complete profile.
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

    getProfile(selectedId, controller.signal)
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
  }, [selectedId, profileRefreshKey, getProfile]);

  function selectProfile(profileId: string) {
    if (saving || profileId === selectedId) return;

    if (editing && !window.confirm(t('discardChanges'))) {
      return;
    }

    setProfile(null);
    setForm(null);
    setEditing(false);
    setLoadingProfile(true);
    setProfileError(false);
    setValidationErrors({});
    setSelectedId(profileId);
  }

  // Close the mobile profile without losing search results.
  function closeProfile() {
    if (saving) return;

    if (editing && !window.confirm(t('discardChanges'))) {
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

  function updateField(field: keyof ProfileForm, value: string) {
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
      const result = await updateProfile(selectedId, {
        name: form.name.trim(),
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

  // Shared profile content for desktop and mobile.
  function renderProfile() {
    return (
      <section
        className="owner-clients-panel"
        aria-labelledby={`${kind}-profile-title`}
        aria-busy={loadingProfile || saving}
      >
        <div className="owner-client-profile-header">
          <h2 id={`${kind}-profile-title`}>{profile?.name || t('profile')}</h2>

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
              {t('edit')}
            </button>
          )}
        </div>

        {!selectedId ? (
          <p role="status">{t('selectProfile')}</p>
        ) : loadingProfile ? (
          <p role="status">{t('loadingProfile')}</p>
        ) : profileError ? (
          <div role="alert">
            <p>{t('profileError')}</p>

            <button
              type="button"
              className="owner-clients-secondary"
              onClick={() => setProfileRefreshKey(previous => previous + 1)}
            >
              {t('retry')}
            </button>
          </div>
        ) : profile && form ? (
          <>
            {saveSuccess && (
              <p role="status" className="owner-clients-success">
                {t('saveSuccess')}
              </p>
            )}

            {saveError && (
              <p role="alert" className="owner-clients-error">
                {t('saveError')}
              </p>
            )}

            <form noValidate onSubmit={saveProfile}>
              <fieldset disabled={saving}>
                <legend>{t('contactInformation')}</legend>

                <label htmlFor={`${kind}-full-name`}>{t('name')}</label>

                <input
                  id={`${kind}-full-name`}
                  {...fieldValidationProps('name')}
                  className="owner-clients-input"
                  value={form.name}
                  readOnly={!editing}
                  required
                  maxLength={150}
                  onChange={event => updateField('name', event.target.value)}
                />
                {renderFieldError('name')}

                <label htmlFor={`${kind}-email`}>{t('email')}</label>

                <input
                  id={`${kind}-email`}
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

                <label htmlFor={`${kind}-phone`}>{t('phone')}</label>

                <input
                  id={`${kind}-phone`}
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
                  <small id={`${kind}-phone-help`}>
                    {t('phoneHelpTenDigits', {
                      defaultValue: isFrench
                        ? 'Entrez 10 chiffres sans indicatif de pays, ou laissez ce champ vide.'
                        : 'Enter 10 digits without a country code, or leave blank.',
                    })}
                  </small>
                )}
              </fieldset>

              <fieldset disabled={saving}>
                <legend>{t('notes')}</legend>

                <label htmlFor={`${kind}-notes`}>{t('privateNotes')}</label>

                <textarea
                  id={`${kind}-notes`}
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
                    {saving ? t('saving') : t('save')}
                  </button>

                  <button
                    type="button"
                    className="owner-clients-secondary"
                    disabled={saving}
                    onClick={cancelEditing}
                  >
                    {t('cancel')}
                  </button>
                </div>
              )}
            </form>
            {renderExtra?.(profile, {
              refreshList: () => setRefreshKey(previous => previous + 1),
            })}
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
        <p className="owner-clients-eyebrow">{t('workspace')}</p>

        <h1>{t('title')}</h1>
      </header>

      <div className="owner-clients-layout">
        <section
          className="owner-clients-panel"
          aria-labelledby={`${kind}-list-title`}
          aria-busy={loadingProfiles}
        >
          <h2 id={`${kind}-list-title`}>{t('profileList')}</h2>

          <label htmlFor={`${kind}-search`}>{t('search')}</label>

          <input
            id={`${kind}-search`}
            type="search"
            className="owner-clients-input"
            placeholder={t('searchPlaceholder')}
            value={search}
            onChange={event => setSearch(event.target.value)}
          />

          {loadingProfiles ? (
            <p role="status">{t('loadingProfiles')}</p>
          ) : listError ? (
            <div role="alert">
              <p>{t('listError')}</p>

              <button
                type="button"
                className="owner-clients-secondary"
                onClick={() => setRefreshKey(previous => previous + 1)}
              >
                {t('retry')}
              </button>
            </div>
          ) : profiles.length === 0 ? (
            <p role="status">{t('noProfiles')}</p>
          ) : (
            <ul className="owner-clients-list">
              {profiles.map(entry => (
                <li key={entry.id}>
                  <button
                    type="button"
                    className={
                      'owner-client-item' +
                      (selectedId === entry.id ? ' selected' : '')
                    }
                    aria-pressed={selectedId === entry.id}
                    aria-haspopup={isMobile ? 'dialog' : undefined}
                    disabled={saving}
                    onClick={() => selectProfile(entry.id)}
                  >
                    <strong>{entry.name}</strong>
                    {renderListBadge?.(entry)}

                    {entry.pending && (
                      <span className="owner-profile-pending-badge">
                        {t('pendingBadge')}
                      </span>
                    )}

                    <span>{entry.email || t('notProvided')}</span>

                    <span>{entry.phoneNumber}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Desktop: display the profile beside the profile list. */}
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
                {t('backToList')}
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
