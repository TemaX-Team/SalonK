import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { clientProfileApi } from './clientProfileApi';
import type { ClientProfile as Profile } from './clientProfileTypes';

import { isValidField } from '@/shared/components/profile-management/profileValidation';
import MyWaivers from '@/pages/client-management/waiver/client/MyWaivers';
import WaiversToSign from '@/pages/client-management/waiver/client/WaiversToSign';

import '@/pages/client-management/owner/pages/OwnerClients.css';
import './ClientProfile.css';

interface ProfileForm {
    name: string;
    email: string;
    phoneNumber: string;
}

type Field = keyof ProfileForm;
type ValidationErrors = Partial<Record<Field, boolean>>;

const fields: Field[] = ['name', 'email', 'phoneNumber'];

function createForm(profile: Profile): ProfileForm {
    const phone = (profile.phoneNumber ?? '').replace(/[\s().-]/g, '');

    return {
        name: profile.fullName,
        email: profile.email ?? '',
        phoneNumber: /^\+?1[0-9]{10}$/.test(phone)
            ? phone.slice(-10)
            : phone,
    };
}

export default function ClientProfile() {
    const { t, ready } = useTranslation('client', {
        keyPrefix: 'myProfile',
    });

    const [profile, setProfile] = useState<Profile | null>(null);
    const [form, setForm] = useState<ProfileForm | null>(null);

    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);

    const [loadError, setLoadError] = useState(false);
    const [saveError, setSaveError] = useState(false);
    const [saveSuccess, setSaveSuccess] = useState(false);

    const [errors, setErrors] = useState<ValidationErrors>({});
    const [refreshKey, setRefreshKey] = useState(0);
    // Fill out waiver: counts the waivers signed on this page, so "My waivers" lists them.
    const [waiversSigned, setWaiversSigned] = useState(0);

    useEffect(() => {
        const controller = new AbortController();

        setLoading(true);
        setLoadError(false);

        clientProfileApi
            .getMyProfile(controller.signal)
            .then(result => {
                if (!controller.signal.aborted) {
                    setProfile(result);
                    setForm(createForm(result));
                }
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setLoadError(true);
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => controller.abort();
    }, [refreshKey]);

    function updateField(field: Field, value: string) {
        setForm(previous =>
            previous ? { ...previous, [field]: value } : null
        );

        setErrors(previous => ({
            ...previous,
            [field]:
                previous[field] && !isValidField(field, value)
                    ? true
                    : undefined,
        }));

        setSaveError(false);
        setSaveSuccess(false);
    }

    function startEditing() {
        setEditing(true);
        setErrors({});
        setSaveError(false);
        setSaveSuccess(false);
    }

    function cancelEditing() {
        if (profile) {
            setForm(createForm(profile));
        }

        setEditing(false);
        setErrors({});
        setSaveError(false);
        setSaveSuccess(false);
    }

    async function saveProfile(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (!form || saving || !editing) return;

        const validationErrors: ValidationErrors = {};

        for (const field of fields) {
            if (!isValidField(field, form[field])) {
                validationErrors[field] = true;
            }
        }

        setErrors(validationErrors);
        setSaveError(false);
        setSaveSuccess(false);

        const firstInvalid = fields.find(
            field => validationErrors[field]
        );

        if (firstInvalid) {
            event.currentTarget
                .querySelector<HTMLElement>(
                    `#my-profile-${firstInvalid}`
                )
                ?.focus();

            return;
        }

        setSaving(true);

        try {
            const result = await clientProfileApi.updateMyProfile({
                fullName: form.name.trim(),
                email: form.email.trim(),
                phoneNumber: form.phoneNumber.trim() || null,
            });

            setProfile(result);
            setForm(createForm(result));
            setEditing(false);
            setSaveSuccess(true);
        } catch {
            setSaveError(true);
        } finally {
            setSaving(false);
        }
    }

    const validationMessages: Record<Field, string> = {
        name: t('invalidName'),
        email: t('invalidEmail'),
        phoneNumber: t('invalidPhone'),
    };

    function validationProps(field: Field) {
        const invalid = editing && Boolean(errors[field]);

        const describedBy = [
            field === 'phoneNumber' && editing
                ? 'my-profile-phone-help'
                : '',
            invalid ? `my-profile-${field}-error` : '',
        ]
            .filter(Boolean)
            .join(' ');

        return {
            'aria-invalid': invalid || undefined,
            'aria-describedby': describedBy || undefined,
        };
    }

    function renderFieldError(field: Field) {
        if (!editing || !errors[field]) return null;

        return (
            <p
                id={`my-profile-${field}-error`}
                className="client-profile-field-error"
                role="alert"
            >
                {validationMessages[field]}
            </p>
        );
    }

    if (!ready) {
        return <main aria-busy="true" />;
    }

    return (
        <main className="owner-clients client-profile">
            <header className="owner-clients-header">
                <h1>{t('title')}</h1>
                <p>{t('subtitle')}</p>
            </header>

            <section
                className="owner-clients-panel client-profile-panel"
                aria-labelledby="my-profile-title"
                aria-busy={loading || saving}
            >
                <div className="owner-client-profile-header">
                    <h2 id="my-profile-title">
                        {t('contactInformation')}
                    </h2>

                    {profile && !editing && !loading && !loadError && (
                        <button
                            type="button"
                            className="owner-clients-secondary"
                            onClick={startEditing}
                        >
                            {t('edit')}
                        </button>
                    )}
                </div>

                {loading ? (
                    <p role="status">{t('loading')}</p>
                ) : loadError ? (
                    <div role="alert">
                        <p>{t('loadError')}</p>

                        <button
                            type="button"
                            className="owner-clients-secondary"
                            onClick={() =>
                                setRefreshKey(previous => previous + 1)
                            }
                        >
                            {t('retry')}
                        </button>
                    </div>
                ) : profile && form ? (
                    <>
                        {saveSuccess && (
                            <p
                                role="status"
                                className="owner-clients-success"
                            >
                                {t('saveSuccess')}
                            </p>
                        )}

                        {saveError && (
                            <p
                                role="alert"
                                className="owner-clients-error"
                            >
                                {t('saveError')}
                            </p>
                        )}

                        <form noValidate onSubmit={saveProfile}>
                            <fieldset disabled={saving}>
                                <label htmlFor="my-profile-name">
                                    {t('fullName')}
                                </label>

                                <input
                                    id="my-profile-name"
                                    className="owner-clients-input"
                                    autoComplete="name"
                                    value={form.name}
                                    readOnly={!editing}
                                    required
                                    maxLength={150}
                                    {...validationProps('name')}
                                    onChange={event =>
                                        updateField('name', event.target.value)
                                    }
                                />

                                {renderFieldError('name')}

                                <label htmlFor="my-profile-email">
                                    {t('email')}
                                </label>

                                <input
                                    id="my-profile-email"
                                    type="email"
                                    className="owner-clients-input"
                                    autoComplete="email"
                                    value={form.email}
                                    readOnly={!editing}
                                    required
                                    maxLength={254}
                                    {...validationProps('email')}
                                    onChange={event =>
                                        updateField('email', event.target.value)
                                    }
                                />

                                {renderFieldError('email')}

                                <label htmlFor="my-profile-phoneNumber">
                                    {t('phone')}
                                </label>

                                <input
                                    id="my-profile-phoneNumber"
                                    type="tel"
                                    inputMode="numeric"
                                    autoComplete="tel-national"
                                    className="owner-clients-input"
                                    value={form.phoneNumber}
                                    readOnly={!editing}
                                    pattern="[0-9]{10}"
                                    {...validationProps('phoneNumber')}
                                    onChange={event =>
                                        updateField(
                                            'phoneNumber',
                                            event.target.value
                                        )
                                    }
                                />

                                {renderFieldError('phoneNumber')}

                                {editing && (
                                    <small id="my-profile-phone-help">
                                        {t('phoneHelp')}
                                    </small>
                                )}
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
                    </>
                ) : null}
            </section>

            {/* Fill out waiver: the waivers to sign before upcoming appointments (booked
                by the owner by phone), then the completed waivers saved to the profile. */}
            <WaiversToSign onSigned={() => setWaiversSigned(count => count + 1)} />
            <MyWaivers refreshKey={waiversSigned} />
        </main>
    );
}