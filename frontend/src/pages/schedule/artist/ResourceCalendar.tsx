
import type {
  ResourceSchedule,
  ResourceOccupancy,
} from './resourceScheduleTypes';

import {
  formatDate,
  formatTime,
  toUtc,
} from './resourceScheduleUtils';

interface ResourceCalendarProps {
  date: string;
  resources: ResourceSchedule[];
  locale: string;
}

interface CalendarInterval {
  startTime: string;
  endTime: string;
  source: ResourceOccupancy['source'] | 'Available';
  referenceId?: number;
}

function getIntervals(
  date: string,
  occupancies: ResourceOccupancy[],
): CalendarInterval[] {
  const dayStart = toUtc(date, 9).getTime();
  const dayEnd = toUtc(date, 18).getTime();

  const events = occupancies
    .map((item) => ({
      ...item,
      start: Math.max(Date.parse(item.startTime), dayStart),
      end: Math.min(Date.parse(item.endTime), dayEnd),
    }))
    .filter((item) => item.end > item.start)
    .sort((a, b) => a.start - b.start);

  const result: CalendarInterval[] = [];
  let cursor = dayStart;

  for (const event of events) {
    if (event.start > cursor) {
      result.push({
        source: 'Available',
        startTime: new Date(cursor).toISOString(),
        endTime: new Date(event.start).toISOString(),
      });
    }

    result.push({
      source: event.source,
      referenceId: event.referenceId,
      startTime: new Date(event.start).toISOString(),
      endTime: new Date(event.end).toISOString(),
    });

    cursor = Math.max(cursor, event.end);
  }

  if (cursor < dayEnd) {
    result.push({
      source: 'Available',
      startTime: new Date(cursor).toISOString(),
      endTime: new Date(dayEnd).toISOString(),
    });
  }

  return result;
}

export default function ResourceCalendar({
  date,
  resources,
  locale,
}: ResourceCalendarProps) {
  const french = locale.startsWith('fr');

  function sourceLabel(source: CalendarInterval['source']) {
    if (source === 'Appointment') {
      return french ? 'Rendez-vous' : 'Owner appointment';
    }

    if (source === 'Reservation') {
      return french ? 'Réservation artiste' : 'Artist reservation';
    }

    return french ? 'Disponible' : 'Available';
  }

  return (
    <section
      className="resource-calendar"
      aria-label={formatDate(date, locale)}
    >
      <h2 className="resource-calendar-date">
        {formatDate(date, locale)}
      </h2>

      {resources.length === 0 ? (
        <p role="status">
          {french
            ? 'Aucune ressource disponible.'
            : 'No resources found.'}
        </p>
      ) : (
        <div className="resource-calendar-grid">
          {resources.map((resource) => {
            const intervals =
              resource.availabilityStatus === 'Unavailable'
                ? []
                : getIntervals(date, resource.occupancies);

            return (
              <section
                key={resource.resourceId}
                className="resource-calendar-column"
                aria-label={`${resource.resourceType} ${resource.resourceId}`}
              >
                <h3 className="resource-calendar-resource">
                  {resource.resourceType === 'Chair'
                    ? french ? 'Chaise' : 'Chair'
                    : french ? 'Lit' : 'Bed'}
                  {' #'}
                  {resource.resourceId}
                </h3>

                {resource.availabilityStatus === 'Unavailable' ? (
                  <p className="resource-calendar-unavailable">
                    {french
                      ? 'Ressource indisponible'
                      : 'Resource unavailable'}
                  </p>
                ) : (
                  <ol className="resource-calendar-intervals">
                    {intervals.map((interval, index) => (
                      <li
                        key={`${interval.source}-${interval.referenceId ?? 'free'}-${index}`}
                        className={
                          'resource-calendar-event ' +
                          `resource-calendar-${interval.source.toLowerCase()}`
                        }
                      >
                        <strong>
                          {sourceLabel(interval.source)}
                        </strong>

                        <span>
                          {formatTime(interval.startTime, locale)}
                          {' – '}
                          {formatTime(interval.endTime, locale)}
                        </span>

                        {interval.referenceId !== undefined && (
                          <small>
                            {interval.source === 'Appointment'
                              ? 'Appointment'
                              : 'Reservation'}
                            {' #'}
                            {interval.referenceId}
                          </small>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}
