
import type { CSSProperties } from 'react';

import type {
    ResourceSchedule,
    ResourceOccupancy,
    ScheduleView,
} from '../helpers/resourceScheduleTypes';

import {
    formatDate,
    formatTime,
    occupancyPosition,
} from '../helpers/resourceScheduleUtils';

import { useAuth } from '@/auth/AuthContext';
import { ROLES } from '@/auth/roles';

interface ResourceCalendarProps {
    dates: string[];
    resources: ResourceSchedule[];
    locale: string;
    view: ScheduleView;
    onReservationClick?: (
        event: ResourceOccupancy,
        resource: ResourceSchedule
    ) => void;
}

const START_HOUR = 9;
const END_HOUR = 18;

const HOURS = Array.from(
    { length: END_HOUR - START_HOUR + 1 },
    (_, i) => i + START_HOUR,
);

export default function ResourceCalendar({
    dates,
    resources,
    locale,
    view,
    onReservationClick,
}: ResourceCalendarProps) {
    const { role, isAuthenticated } = useAuth();

    const isOwner =
        isAuthenticated && role === ROLES.Owner;

    const french = locale.startsWith('fr');

    const chairLabel = french ? 'Chaise' : 'Chair';
    const bedLabel = french ? 'Lit' : 'Bed';

    const reservedLabel =
        french ? 'Réservé' : 'Reserved';

    const appointmentLabel =
        french ? 'Rendez-vous' : 'Appointment';

    const reservationLabel =
        french ? 'Réservation' : 'Reservation';

    const unavailableLabel =
        french ? 'Indisponible' : 'Unavailable';

    return (
        <div className={`resource-calendar resource-calendar--${view}`}>
            <div className="resource-calendar-scroll">
                <div className="resource-calendar-layout">

                    <div
                        className="resource-calendar-hours"
                        aria-hidden="true"
                    >
                        <div className="resource-calendar-heading-spacer" />

                        <div className="resource-calendar-hour-track">
                            {HOURS.map((hour, index) => (
                                <span
                                    key={hour}
                                    className="resource-calendar-hour-label"
                                    style={{
                                        top: `${(index / (END_HOUR - START_HOUR)) * 100
                                            }%`,
                                    }}
                                >
                                    {String(hour).padStart(2, '0')}:00
                                </span>
                            ))}
                        </div>
                    </div>

                    <div
                        className="resource-calendar-days"
                        style={{
                            '--calendar-days': dates.length,
                        } as CSSProperties}
                    >
                        {dates.map(date => (
                            <section
                                className="resource-calendar-day"
                                key={date}
                                aria-label={formatDate(date, locale)}
                            >
                                <h2 className="resource-calendar-date">
                                    {formatDate(date, locale)}
                                </h2>

                                <div className="resource-calendar-track">
                                    {HOURS.slice(0, -1).map((hour, index) => (
                                        <div
                                            key={hour}
                                            className="resource-calendar-grid-line"
                                            style={{
                                                top: `${(index / (END_HOUR - START_HOUR)) * 100
                                                    }%`,
                                            }}
                                            aria-hidden="true"
                                        />
                                    ))}

                                    {resources.map((resource, resourceIndex) => {
                                        const count = Math.max(resources.length, 1);

                                        const left =
                                            `${(resourceIndex / count) * 100}%`;

                                        const width = `${100 / count}%`;

                                        const label =
                                            resource.resourceType === 'Chair'
                                                ? chairLabel
                                                : bedLabel;

                                        const compactLabel = label.charAt(0);

                                        const unavailableIndicator =
                                            resource.availabilityStatus === 'Unavailable'
                                                ? (
                                                    <div
                                                        key={`unavailable-${resource.resourceId}`}
                                                        className="resource-calendar-unavailable"
                                                        style={{
                                                            left,
                                                            width,
                                                            pointerEvents: 'none',
                                                            zIndex: 1,
                                                        }}
                                                        title={`${label} #${resource.resourceId}: ${unavailableLabel}`}
                                                    >
                                                        <span className="resource-unavailable-full">
                                                            {label} #{resource.resourceId} · {unavailableLabel}
                                                        </span>

                                                        <span
                                                            className="resource-unavailable-compact"
                                                            aria-hidden="true"
                                                        >
                                                            {compactLabel}
                                                        </span>
                                                    </div>
                                                )
                                                : null;

                                        return [
                                            unavailableIndicator,

                                            ...resource.occupancies.map((event, index) => {
                                                const position = occupancyPosition(
                                                    event.startTime,
                                                    event.endTime,
                                                    date,
                                                    START_HOUR,
                                                    END_HOUR,
                                                );

                                                if (!position) return null;

                                                const source =
                                                    event.source === 'Appointment'
                                                        ? appointmentLabel
                                                        : reservationLabel;

                                                const time =
                                                    `${formatTime(event.startTime, locale)} – ` +
                                                    `${formatTime(event.endTime, locale)}`;

                                                const isClickable =
                                                    event.source === 'Reservation' &&
                                                    (event.isMine === true || isOwner);

                                                const EventElement =
                                                    isClickable ? 'button' : 'div';

                                                const fullLabel =
                                                    event.isMine
                                                        ? french
                                                            ? 'Ma réservation'
                                                            : 'My reservation'
                                                        : `${label} · ${reservedLabel}`;

                                                const eventDescription =
                                                    `${label} #${resource.resourceId} · ` +
                                                    `${source} #${event.referenceId} · ${time}`;

                                                return (
                                                    <EventElement
                                                        key={`${resource.resourceId}-${event.source}-${event.referenceId}-${index}`}
                                                        className={[
                                                            'resource-calendar-event',
                                                            `resource-calendar-event--${resource.resourceType.toLowerCase()}`,
                                                            isClickable
                                                                ? 'resource-calendar-event--clickable'
                                                                : '',
                                                            event.isMine
                                                                ? 'resource-calendar-event--mine'
                                                                : '',
                                                        ].filter(Boolean).join(' ')}
                                                        style={{
                                                            ...position,
                                                            left: `calc(${left} + 3px)`,
                                                            width: `calc(${width} - 6px)`,
                                                        }}
                                                        title={eventDescription}
                                                        aria-label={`${fullLabel} · ${eventDescription}`}
                                                        type={isClickable ? 'button' : undefined}
                                                        onClick={
                                                            isClickable
                                                                ? () =>
                                                                    onReservationClick?.(
                                                                        event,
                                                                        resource,
                                                                    )
                                                                : undefined
                                                        }
                                                    >
                                                        <div className="resource-event-full">
                                                            <strong>
                                                                {fullLabel}
                                                            </strong>

                                                            <span>{time}</span>

                                                            <small>{source}</small>
                                                        </div>

                                                        <div
                                                            className="resource-event-compact"
                                                            aria-hidden="true"
                                                        >
                                                            {compactLabel}
                                                        </div>
                                                    </EventElement>
                                                );
                                            }),
                                        ];
                                    })}
                                </div>
                            </section>
                        ))}
                    </div>
                </div>
            </div>

            {resources.length === 0 && (
                <p
                    className="resource-calendar-empty"
                    role="status"
                >
                    {french
                        ? 'Aucune ressource trouvée.'
                        : 'No resources found.'}
                </p>
            )}
        </div>
    );
}
