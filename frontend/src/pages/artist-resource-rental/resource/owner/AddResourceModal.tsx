import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import {
    createResource,
} from '../../reservation/helpers/resourceScheduleApi';

import type {
    ResourceType,
} from '../../reservation/helpers/resourceScheduleTypes';

interface AddResourceModalProps {
    onClose: () => void;
    onCreated: () => void;
}

export default function AddResourceModal({
    onClose,
    onCreated,
}: AddResourceModalProps) {
    const { t } = useTranslation('reservation');

    const dialogRef = useRef<HTMLDialogElement>(null);

    const [resourceType, setResourceType] =
        useState<ResourceType>('Chair');

    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(false);

    useEffect(() => {
        const dialog = dialogRef.current;

        dialog?.showModal();

        return () => {
            dialog?.close();
        };
    }, []);

    async function handleSubmit(
        event: FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault();

        if (saving) return;

        setSaving(true);
        setError(false);

        try {
            await createResource(resourceType);
        } catch {
            setError(true);
            setSaving(false);
            return;
        }

        onCreated();
    }

    return (
        <dialog
            ref={dialogRef}
            className="add-resource-modal"
            aria-labelledby="add-resource-title"
            onCancel={event => {
                event.preventDefault();

                if (!saving) {
                    onClose();
                }
            }}
        >
            <form onSubmit={handleSubmit}>
                <header className="add-resource-header">
                    <h2 id="add-resource-title">
                        {t('addResource.title')}
                    </h2>

                    <button
                        type="button"
                        className="add-resource-close"
                        aria-label={t('booking.close')}
                        disabled={saving}
                        onClick={onClose}
                    >
                        ×
                    </button>
                </header>

                <p className="add-resource-description">
                    {t('addResource.description')}
                </p>

                <fieldset
                    className="add-resource-options"
                    disabled={saving}
                >
                    <legend>
                        {t('addResource.type')}
                    </legend>

                    {(['Chair', 'Bed'] as const).map(type => (
                        <label
                            key={type}
                            className={[
                                'add-resource-option',
                                resourceType === type
                                    ? 'is-selected'
                                    : '',
                            ].filter(Boolean).join(' ')}
                        >
                            <input
                                type="radio"
                                name="resourceType"
                                value={type}
                                checked={resourceType === type}
                                onChange={() =>
                                    setResourceType(type)
                                }
                            />

                            {t(`resources.${type}`)}
                        </label>
                    ))}
                </fieldset>

                <p className="add-resource-note">
                    {t('addResource.defaultAvailability')}
                </p>

                {error && (
                    <p
                        role="alert"
                        className="owner-resources-error"
                    >
                        {t('addResource.error')}
                    </p>
                )}

                <footer className="add-resource-actions">
                    <button
                        type="button"
                        className="owner-resources-refresh"
                        disabled={saving}
                        onClick={onClose}
                    >
                        {t('booking.cancel')}
                    </button>

                    <button
                        type="submit"
                        className="add-resource-button"
                        disabled={saving}
                    >
                        {saving
                            ? t('addResource.saving')
                            : t('addResource.submit')}
                    </button>
                </footer>
            </form>
        </dialog>
    );
}