import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { updateResourceAvailability } from
    '../helpers/resourceScheduleApi';

import type {
    ResourceSchedule,
    ResourceAvailabilityStatus,
} from '../helpers/resourceScheduleTypes';

import './ResourceAvailabilityModal.css';

interface Props {
    resources: ResourceSchedule[];
    onClose: () => void;
    onUpdated: (
        resourceId: number,
        status: ResourceAvailabilityStatus,
    ) => void;
}

export default function ResourceAvailabilityModal({
    resources,
    onClose,
    onUpdated,
}: Props) {
    const { t } = useTranslation('reservation');

    const dialogRef = useRef<HTMLDialogElement>(null);

    const [savingId, setSavingId] =
        useState<number | null>(null);

    const [error, setError] = useState(false);

    useEffect(() => {
        const dialog = dialogRef.current;

        if (dialog && !dialog.open) {
            dialog.showModal();
        }

        return () => {
            if (dialog?.open) {
                dialog.close();
            }
        };
    }, []);

    const availableCount = resources.filter(
        resource =>
            resource.availabilityStatus === 'Available',
    ).length;

    async function toggleAvailability(
        resource: ResourceSchedule,
    ) {
        if (savingId !== null) return;

        const nextStatus: ResourceAvailabilityStatus =
            resource.availabilityStatus === 'Available'
                ? 'Unavailable'
                : 'Available';

        setSavingId(resource.resourceId);
        setError(false);

        try {
            await updateResourceAvailability(
                resource.resourceId,
                nextStatus,
            );

            onUpdated(resource.resourceId, nextStatus);
        } catch {
            setError(true);
        } finally {
            setSavingId(null);
        }
    }

    return (
        <dialog
            ref={dialogRef}
            className="resource-availability-modal"
            aria-labelledby="resource-availability-title"
            onCancel={event => {
                event.preventDefault();

                if (savingId === null) {
                    onClose();
                }
            }}
        >
            <header className="resource-availability-header">
                <div>
                    <p className="resource-availability-eyebrow">
                        {t('availability.eyebrow')}
                    </p>

                    <h2 id="resource-availability-title">
                        {t('availability.title')}
                    </h2>
                </div>

                <button
                    type="button"
                    className="resource-availability-close"
                    aria-label={t('actions.close')}
                    disabled={savingId !== null}
                    onClick={onClose}
                >
                    ×
                </button>
            </header>

            <p className="resource-availability-description">
                {t('availability.description')}
            </p>

            <div className="resource-availability-summary">
                <div className="availability-summary-available">
                    <span>{t('availability.available')}</span>
                    <strong>{availableCount}</strong>
                </div>

                <div className="availability-summary-unavailable">
                    <span>{t('availability.unavailable')}</span>

                    <strong>
                        {resources.length - availableCount}
                    </strong>
                </div>
            </div>

            {error && (
                <p
                    role="alert"
                    className="resource-availability-error"
                >
                    {t('availability.updateFailed')}
                </p>
            )}

            <ul className="resource-availability-list">
                {resources.map(resource => {
                    const available =
                        resource.availabilityStatus === 'Available';

                    const name =
                        `${t(`resources.${resource.resourceType}`)} ` +
                        `#${resource.resourceId}`;

                    return (
                        <li
                            key={resource.resourceId}
                            className="resource-availability-item"
                        >
                            <div>
                                <strong>{name}</strong>

                                <span
                                    className={
                                        available
                                            ? 'resource-status-available'
                                            : 'resource-status-unavailable'
                                    }
                                    aria-live="polite"
                                >
                                    {savingId === resource.resourceId
                                        ? t('availability.saving')
                                        : t(
                                            available
                                                ? 'availability.available'
                                                : 'availability.unavailable',
                                        )}
                                </span>
                            </div>

                            <button
                                type="button"
                                role="switch"
                                aria-checked={available}
                                aria-label={t(
                                    'availability.resourceSwitch',
                                    { resource: name },
                                )}
                                className={[
                                    'resource-availability-switch',
                                    available ? 'is-available' : '',
                                ].join(' ')}
                                disabled={savingId !== null}
                                onClick={() =>
                                    toggleAvailability(resource)
                                }
                            />
                        </li>
                    );
                })}
            </ul>

            {resources.length === 0 && (
                <p role="status">
                    {t('availability.empty')}
                </p>
            )}

            <footer className="resource-availability-footer">
                <p>{t('availability.existingReservations')}</p>

                <button
                    type="button"
                    disabled={savingId !== null}
                    onClick={onClose}
                >
                    {t('actions.close')}
                </button>
            </footer>
        </dialog>
    );
}