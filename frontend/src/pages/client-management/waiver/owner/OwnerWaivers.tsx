import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  createWaiver,
  createWaiverVersion,
  getWaivers,
  getWaiverVersions,
  waiverBody,
  waiverTitle,
  WaiverUnchangedError,
  type Waiver,
  type WaiverVersion,
} from '../waiversApi';
import {
  EMPTY_WAIVER_FORM,
  fromWaiver,
  isSameAsWaiver,
  toNewWaiver,
  validateWaiverForm,
  WAIVER_FIELD_LIMITS,
  type WaiverFormErrors,
  type WaiverFormField,
  type WaiverFormValues,
} from './waiverForm';
// Same hero band, form and buttons as the owner's Services page.
import '@/pages/appointment-booking/service/services.css';
import '@/pages/appointment-booking/service/owner/OwnerServices.css';
import './OwnerWaivers.css';

type LoadState = 'loading' | 'loaded' | 'error';

type FormState = { mode: 'closed' } | { mode: 'add' } | { mode: 'edit'; waiver: Waiver };

type SaveError = 'failed' | 'unchanged';

type History =
  | { state: 'loading' }
  | { state: 'error' }
  | { state: 'loaded'; versions: WaiverVersion[] };

const fieldId = (field: WaiverFormField) => `waiver-${field}`;

/**
 * The Owner's waivers. Waivers are immutable: adding one saves version 1, and
 * editing one saves its next version while every earlier version stays in its
 * history, so what a client signed always stays on record. Services can then
 * require these waivers (Assign waiver to service).
 */
export default function OwnerWaivers() {
  const { t, i18n, ready } = useTranslation('owner');
  const [waivers, setWaivers] = useState<Waiver[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [form, setForm] = useState<FormState>({ mode: 'closed' });
  const [values, setValues] = useState<WaiverFormValues>(EMPTY_WAIVER_FORM);
  const [errors, setErrors] = useState<WaiverFormErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<SaveError | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [histories, setHistories] = useState<Record<number, History>>({});
  const [openHistories, setOpenHistories] = useState<number[]>([]);

  useEffect(() => {
    let active = true;

    getWaivers()
      .then(loaded => {
        if (active) {
          setWaivers(loaded);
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

  // The form opens at the top of the page, so move there (the button that opened it may be far below).
  useEffect(() => {
    if (form.mode !== 'closed') document.getElementById(fieldId('titleFr'))?.focus();
  }, [form]);

  if (!ready) {
    return <main aria-busy="true" />;
  }

  const language = i18n.language;
  const formatDate = (iso: string) =>
    new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(iso));

  function openForm(next: FormState) {
    setStatusMessage(null);
    setValues(next.mode === 'edit' ? fromWaiver(next.waiver) : EMPTY_WAIVER_FORM);
    setErrors({});
    setSaveError(null);
    setForm(next);
  }

  function closeForm() {
    setForm({ mode: 'closed' });
    setValues(EMPTY_WAIVER_FORM);
    setErrors({});
    setSaveError(null);
  }

  function updateField(field: WaiverFormField, text: string) {
    setValues(previous => ({ ...previous, [field]: text }));
    setErrors(previous => {
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  function showSaved(saved: Waiver) {
    setWaivers(previous =>
      previous.some(waiver => waiver.waiverId === saved.waiverId)
        ? previous.map(waiver => (waiver.waiverId === saved.waiverId ? saved : waiver))
        : [...previous, saved]
    );
    setLoadState('loaded');
    // The history now has one more version: load it again next time it is opened.
    setOpenHistories(previous => previous.filter(id => id !== saved.waiverId));
    setHistories(previous => {
      const next = { ...previous };
      delete next[saved.waiverId];
      return next;
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.mode === 'closed') return;

    const found = validateWaiverForm(values);
    setErrors(found);
    setSaveError(null);

    const firstInvalid = WAIVER_FIELD_LIMITS.find(([field]) => found[field]);
    if (firstInvalid) {
      document.getElementById(fieldId(firstInvalid[0]))?.focus();
      return;
    }

    if (form.mode === 'edit' && isSameAsWaiver(values, form.waiver)) {
      setSaveError('unchanged');
      return;
    }

    setSaving(true);
    try {
      if (form.mode === 'edit') {
        const saved = await createWaiverVersion(form.waiver.waiverId, toNewWaiver(values));
        showSaved(saved);
        setStatusMessage(
          t('waiverManagement.versionCreated', {
            version: saved.versionNumber,
            title: waiverTitle(saved, language),
          })
        );
      } else {
        const saved = await createWaiver(toNewWaiver(values));
        showSaved(saved);
        setStatusMessage(t('waiverManagement.created', { title: waiverTitle(saved, language) }));
      }
      closeForm();
    } catch (error) {
      setSaveError(error instanceof WaiverUnchangedError ? 'unchanged' : 'failed');
    } finally {
      setSaving(false);
    }
  }

  async function toggleHistory(waiverId: number) {
    if (openHistories.includes(waiverId)) {
      setOpenHistories(previous => previous.filter(id => id !== waiverId));
      return;
    }

    setOpenHistories(previous => [...previous, waiverId]);
    if (histories[waiverId]?.state === 'loaded') return;

    setHistories(previous => ({ ...previous, [waiverId]: { state: 'loading' } }));
    try {
      const versions = await getWaiverVersions(waiverId);
      setHistories(previous => ({ ...previous, [waiverId]: { state: 'loaded', versions } }));
    } catch {
      setHistories(previous => ({ ...previous, [waiverId]: { state: 'error' } }));
    }
  }

  function renderField(field: WaiverFormField, max: number, multiline: boolean) {
    const id = fieldId(field);
    const error = errors[field];
    const message = error ? t(`waiverManagement.errors.${error}`, { max }) : null;
    const shared = {
      id,
      name: field,
      value: values[field],
      required: true,
      className: 'owner-services-input',
      'aria-invalid': message ? true : undefined,
      'aria-describedby': message ? `${id}-error` : undefined,
    };

    return (
      <div className="owner-services-field" key={field}>
        <label htmlFor={id}>
          {t(`waiverManagement.${field}`)}
          <span className="owner-services-required" aria-hidden="true">
            {' *'}
          </span>
        </label>
        {multiline ? (
          <textarea {...shared} rows={8} onChange={event => updateField(field, event.target.value)} />
        ) : (
          <input {...shared} type="text" onChange={event => updateField(field, event.target.value)} />
        )}
        {message && (
          <p id={`${id}-error`} className="owner-services-field-error">
            {message}
          </p>
        )}
      </div>
    );
  }

  function renderHistory(waiver: Waiver) {
    const history = histories[waiver.waiverId];
    const titleId = `waiver-history-title-${waiver.waiverId}`;

    if (!history || history.state === 'loading') {
      return <p className="owner-waiver-history__message">{t('waiverManagement.historyLoading')}</p>;
    }

    if (history.state === 'error') {
      return (
        <p className="owner-waiver-history__message owner-waiver-history__message--error">
          {t('waiverManagement.historyError')}
        </p>
      );
    }

    return (
      <>
        <h4 id={titleId} className="owner-waiver-history__title">
          {t('waiverManagement.historyTitle')}
        </h4>
        <ul className="owner-waiver-history__list" aria-labelledby={titleId}>
          {history.versions.map(version => (
            <li key={version.waiverVersionId}>
              <details>
                <summary>
                  {t(
                    version.versionNumber === waiver.versionNumber
                      ? 'waiverManagement.historyCurrentVersion'
                      : 'waiverManagement.historyVersion',
                    { version: version.versionNumber, date: formatDate(version.createdAt) }
                  )}
                </summary>
                <p className="owner-waiver-history__version-title">{waiverTitle(version, language)}</p>
                <p className="owner-waiver-history__body">{waiverBody(version, language)}</p>
              </details>
            </li>
          ))}
        </ul>
      </>
    );
  }

  const formTitle =
    form.mode === 'edit'
      ? t('waiverManagement.editTitle', { title: waiverTitle(form.waiver, language) })
      : t('waiverManagement.formTitle');

  const [titleFr, titleEn, bodyFr, bodyEn] = WAIVER_FIELD_LIMITS;

  return (
    <main className="services-page owner-services owner-waivers">
      <section className="page-hero">
        <p className="page-hero__overline">{t('waiverManagement.workspace')}</p>
        <h1 className="page-hero__title">{t('waiverManagement.title')}</h1>
        <p className="page-hero__subtitle">{t('waiverManagement.intro')}</p>
        {form.mode === 'closed' && (
          <button
            type="button"
            className="button-primary page-hero__action"
            onClick={() => openForm({ mode: 'add' })}
          >
            {t('waiverManagement.add')}
          </button>
        )}
      </section>

      <div className="services-content">
        {statusMessage && (
          <p role="status" className="owner-services-success">
            {statusMessage}
          </p>
        )}

        {form.mode !== 'closed' && (
          <section className="owner-services-form-card" aria-labelledby="waiver-form-title">
            <h2 id="waiver-form-title">{formTitle}</h2>
            <p className="owner-services-hint">{t('waiverManagement.requiredHint')}</p>
            {saveError && (
              <p role="alert" className="owner-services-error">
                {t(saveError === 'unchanged' ? 'waiverManagement.unchanged' : 'waiverManagement.saveError')}
              </p>
            )}

            <form
              noValidate
              aria-labelledby="waiver-form-title"
              aria-describedby="waiver-form-note"
              onSubmit={submit}
            >
              <p id="waiver-form-note" className="owner-waiver-note">
                {form.mode === 'edit'
                  ? t('waiverManagement.editNote', {
                      next: form.waiver.versionNumber + 1,
                      current: form.waiver.versionNumber,
                    })
                  : t('waiverManagement.newNote')}
              </p>

              <div className="owner-services-pair">
                {renderField(titleFr[0], titleFr[1], false)}
                {renderField(titleEn[0], titleEn[1], false)}
              </div>
              {renderField(bodyFr[0], bodyFr[1], true)}
              {renderField(bodyEn[0], bodyEn[1], true)}

              <div className="owner-services-actions">
                <button type="submit" className="owner-services-primary" disabled={saving}>
                  {saving
                    ? t('waiverManagement.saving')
                    : form.mode === 'edit'
                      ? t('waiverManagement.saveVersion', { next: form.waiver.versionNumber + 1 })
                      : t('waiverManagement.save')}
                </button>
                <button
                  type="button"
                  className="owner-services-secondary"
                  onClick={closeForm}
                  disabled={saving}
                >
                  {t('waiverManagement.cancel')}
                </button>
              </div>
            </form>
          </section>
        )}

        <h2 id="owner-waivers-list-title" className="owner-services-list-title">
          {t('waiverManagement.listTitle')}
        </h2>

        {loadState === 'loading' && (
          <p role="status" className="services-message">
            {t('waiverManagement.loading')}
          </p>
        )}

        {loadState === 'error' && (
          <p role="alert" className="services-message services-message--error">
            {t('waiverManagement.loadError')}
          </p>
        )}

        {loadState === 'loaded' && waivers.length === 0 && (
          <p className="services-message">{t('waiverManagement.empty')}</p>
        )}

        {waivers.length > 0 && (
          <ul className="owner-waivers-list" aria-labelledby="owner-waivers-list-title">
            {waivers.map(waiver => {
              const historyOpen = openHistories.includes(waiver.waiverId);
              const historyId = `waiver-history-${waiver.waiverId}`;

              return (
                <li key={waiver.waiverId} className="owner-waiver-card">
                  <h3 className="owner-waiver-card__title">{waiverTitle(waiver, language)}</h3>
                  <p className="owner-waiver-card__version">
                    {t('waiverManagement.versionLine', {
                      version: waiver.versionNumber,
                      date: formatDate(waiver.updatedAt),
                    })}
                  </p>
                  <p className="owner-waiver-card__body">{waiverBody(waiver, language)}</p>
                  <div className="owner-waiver-card__actions">
                    <button
                      type="button"
                      className="owner-services-secondary"
                      onClick={() => openForm({ mode: 'edit', waiver })}
                    >
                      {t('waiverManagement.edit')}
                    </button>
                    <button
                      type="button"
                      className="owner-services-secondary"
                      aria-expanded={historyOpen}
                      aria-controls={historyId}
                      onClick={() => toggleHistory(waiver.waiverId)}
                    >
                      {t('waiverManagement.history')}
                    </button>
                  </div>
                  <div id={historyId} className="owner-waiver-history" hidden={!historyOpen}>
                    {historyOpen && renderHistory(waiver)}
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
