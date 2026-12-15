import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { OWNER_ACTIONS } from './ownerActions';
import { Can } from '@/auth/Can';

import ResourceAvailabilityModal from
    '@/pages/artist-resource-rental/reservation/modals/ResourceAvailabilityModal';

import { getResourceSchedule } from
    '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi';

import {
    scheduleRange,
    today,
} from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleUtils';

import type {
    ResourceSchedule,
    ResourceAvailabilityStatus,
} from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleTypes';

import './OwnerLayout.css';

export default function OwnerLayout() {
    const { t } = useTranslation('owner');

    const { t: reservationT } =
        useTranslation('reservation');

    const [menuOpen, setMenuOpen] = useState(false);

    const [resources, setResources] =
        useState<ResourceSchedule[]>([]);

    const [modalOpen, setModalOpen] =
        useState(false);

    const [loading, setLoading] =
        useState(false);

    const [error, setError] =
        useState(false);

    async function openResourceAvailability() {
        if (loading) return;

        setLoading(true);
        setError(false);

        try {
            const { start, end } =
                scheduleRange(today(), 'day');

            const data = await getResourceSchedule(
                start,
                end,
            );

            setResources(data);
            setModalOpen(true);
        } catch {
            setError(true);
        } finally {
            setLoading(false);
        }
    }

    function handleResourceUpdated(
        resourceId: number,
        status: ResourceAvailabilityStatus,
    ) {
        setResources(previous =>
            previous.map(resource =>
                resource.resourceId === resourceId
                    ? {
                        ...resource,
                        availabilityStatus: status,
                    }
                    : resource,
            ),
        );
    }

    return (
        <div className="owner-layout">
            <aside className="owner-sidebar">
                <button
                    type="button"
                    className="owner-sidebar-toggle"
                    aria-expanded={menuOpen}
                    aria-controls="owner-sidebar-nav"
                    onClick={() =>
                        setMenuOpen(previous => !previous)
                    }
                >
                    <span aria-hidden="true">☰</span>
                    {t('SidebarLabel')}
                </button>

                <nav
                    id="owner-sidebar-nav"
                    className={menuOpen ? 'is-open' : undefined}
                    aria-label={t('SidebarLabel')}
                >
                    <ul>
                        {OWNER_ACTIONS.map(action => (
                            <li key={action.to}>
                                <NavLink
                                    to={action.to}
                                    end={'end' in action}
                                    onClick={() => setMenuOpen(false)}
                                >
                                    {t(action.key)}
                                </NavLink>
                            </li>
                        ))}

                        <Can permission="manageResourceAvailability">
                            <li>
                                <button
                                    type="button"
                                    className={[
                                        'owner-sidebar-action',
                                        modalOpen ? 'is-active' : '',
                                    ].filter(Boolean).join(' ')}
                                    aria-haspopup="dialog"
                                    aria-expanded={modalOpen}
                                    disabled={loading}
                                    onClick={openResourceAvailability}
                                >
                                    {loading
                                        ? reservationT('schedule.loading')
                                        : reservationT('availability.manage')}
                                </button>

                                {error && (
                                    <p
                                        className="owner-sidebar-error"
                                        role="alert"
                                    >
                                        {reservationT(
                                            'schedule.errors.loadFailed',
                                        )}
                                    </p>
                                )}
                            </li>
                        </Can>
                    </ul>
                </nav>
            </aside>

            <div className="owner-content">
                <Outlet />
            </div>

            <Can permission="manageResourceAvailability">
                {modalOpen && (
                    <ResourceAvailabilityModal
                        resources={resources}
                        onClose={() => setModalOpen(false)}
                        onUpdated={handleResourceUpdated}
                    />
                )}
            </Can>
        </div>
    );
}