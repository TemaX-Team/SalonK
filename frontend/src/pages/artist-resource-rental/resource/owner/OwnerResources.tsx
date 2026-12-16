
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
    getResourceSchedule,
    updateResourceAvailability,
} from '../../reservation/helpers/resourceScheduleApi';

import {
    scheduleRange,
    today,
} from '../../reservation/helpers/resourceScheduleUtils';

import type {
    ResourceSchedule,
    ResourceAvailabilityStatus,
} from '../../reservation/helpers/resourceScheduleTypes';

import AddResourceModal from './AddResourceModal';

import '@/pages/appointment-booking/service/services.css';
import './OwnerResources.css';

export default function OwnerResources() {
    const { t, ready } = useTranslation('reservation');

    const [resources, setResources] =
        useState<ResourceSchedule[]>([]);

    const [loading, setLoading] = useState(true);

    const [loadError, setLoadError] = useState(false);

    const [updateError, setUpdateError] = useState(false);

    const [savingId, setSavingId] =
        useState<number | null>(null);

    const [refreshKey, setRefreshKey] = useState(0);

    const [showAddModal, setShowAddModal] =
        useState(false);

    useEffect(() => {
        const controller = new AbortController();

        const { start, end } =
            scheduleRange(today(), 'day');

        setLoading(true);
        setLoadError(false);
        setUpdateError(false);

        getResourceSchedule(
            start,
            end,
            controller.signal,
        )
            .then(data => {
                if (!controller.signal.aborted) {
                    setResources(data);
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

    const availableCount = resources.filter(
        resource =>
            resource.availabilityStatus === 'Available',
    ).length;

    async function toggleAvailability(
        resource: ResourceSchedule,
    ) {
        if (savingId !== null || showAddModal) return;

        const nextStatus: ResourceAvailabilityStatus =
            resource.availabilityStatus === 'Available'
                ? 'Unavailable'
                : 'Available';

        setSavingId(resource.resourceId);
        setUpdateError(false);

        try {
            await updateResourceAvailability(
                resource.resourceId,
                nextStatus,
            );

            setResources(previous =>
                previous.map(item =>
                    item.resourceId === resource.resourceId
                        ? {
                            ...item,
                            availabilityStatus: nextStatus,
                        }
                        : item,
                ),
            );
        } catch {
            setUpdateError(true);
        } finally {
            setSavingId(null);
        }
    }

    function handleResourceCreated() {
        setShowAddModal(false);
        setRefreshKey(key => key + 1);
    }

    if (!ready) {
        return <main aria-busy="true" />;
    }

    return (
        <main className="services-page owner-resources">
            <section className="page-hero">
                <p className="page-hero__overline">
                    {t('availability.eyebrow')}
                </p>

                <h1 className="page-hero__title">
                    {t('availability.manage')}
                </h1>

                <p className="page-hero__subtitle">
                    {t('availability.description')}
                </p>
            </section>

            <div className="services-content owner-resources-content">
                {loading ? (
                    <p
                        className="services-message"
                        role="status"
                    >
                        {t('schedule.loading')}
                    </p>
                ) : loadError ? (
                    <div className="owner-resources-load-error">
                        <p
                            role="alert"
                            className="owner-resources-error"
                        >
                            {t('schedule.errors.loadFailed')}
                        </p>

                        <button
                            type="button"
                            className="owner-resources-refresh"
                            onClick={() =>
                                setRefreshKey(key => key + 1)
                            }
                        >
                            {t('booking.retry')}
                        </button>
                    </div>
                ) : (
                    <>
                        <div
                            className="owner-resources-summary"
                            aria-live="polite"
                        >
                            <div className="owner-resources-summary-available">
                                <span>
                                    {t('availability.available')}
                                </span>

                                <strong>{availableCount}</strong>
                            </div>

                            <div className="owner-resources-summary-unavailable">
                                <span>
                                    {t('availability.unavailable')}
                                </span>

                                <strong>
                                    {resources.length - availableCount}
                                </strong>
                            </div>
                        </div>

                        <section
                            className="owner-resources-panel"
                            aria-labelledby="owner-resources-title"
                        >
                            <header className="owner-resources-panel-header">
                                <h2 id="owner-resources-title">
                                    {t('schedule.filter.all')}
                                </h2>

                                <div className="owner-resources-header-actions">
                                    <button
                                        type="button"
                                        className="owner-resources-refresh"
                                        disabled={
                                            savingId !== null ||
                                            showAddModal
                                        }
                                        onClick={() =>
                                            setRefreshKey(key => key + 1)
                                        }
                                    >
                                        {t('schedule.navigation.refresh')}
                                    </button>

                                    <button
                                        type="button"
                                        className="add-resource-button"
                                        disabled={
                                            savingId !== null ||
                                            showAddModal
                                        }
                                        onClick={() =>
                                            setShowAddModal(true)
                                        }
                                    >
                                        <span aria-hidden="true">+</span>
                                        {' '}
                                        {t('addResource.title')}
                                    </button>
                                </div>
                            </header>

                            {updateError && (
                                <p
                                    role="alert"
                                    className="owner-resources-error"
                                >
                                    {t('availability.updateFailed')}
                                </p>
                            )}

                            {resources.length === 0 ? (
                                <p role="status">
                                    {t('availability.empty')}
                                </p>
                            ) : (
                                <ul className="owner-resources-list">
                                    {resources.map(resource => {
                                        const available =
                                            resource.availabilityStatus ===
                                            'Available';

                                        const name =
                                            `${t(`resources.${resource.resourceType}`)} ` +
                                            `#${resource.resourceId}`;

                                        return (
                                            <li
                                                key={resource.resourceId}
                                                className="owner-resources-item"
                                            >
                                                <div className="owner-resources-item-info">
                                                    <strong>{name}</strong>

                                                    <span
                                                        aria-live="polite"
                                                        className={
                                                            available
                                                                ? 'owner-resource-status-available'
                                                                : 'owner-resource-status-unavailable'
                                                        }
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
                                                        'owner-resource-switch',
                                                        available
                                                            ? 'is-available'
                                                            : '',
                                                    ].filter(Boolean).join(' ')}
                                                    disabled={
                                                        savingId !== null ||
                                                        showAddModal
                                                    }
                                                    onClick={() =>
                                                        void toggleAvailability(resource)
                                                    }
                                                />
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}

                            <p className="owner-resources-note">
                                {t('availability.existingReservations')}
                            </p>
                        </section>
                    </>
                )}
            </div>

            {showAddModal && (
                <AddResourceModal
                    onClose={() => setShowAddModal(false)}
                    onCreated={handleResourceCreated}
                />
            )}
        </main>
    );
}
