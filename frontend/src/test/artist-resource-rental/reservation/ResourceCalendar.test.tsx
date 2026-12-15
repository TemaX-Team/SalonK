
import { describe, expect, it, vi } from 'vitest';
import {
  render,
  screen,
  fireEvent,
} from '@testing-library/react';
import ResourceCalendar from '@/pages/artist-resource-rental/reservation/components/ResourceCalendar';
import type { ResourceSchedule } from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleTypes';
import { AuthContext, signedOut } from '@/auth/AuthContext';
import { ROLES } from '@/auth/roles';

const resources: ResourceSchedule[] = [
  {
    resourceId: 1,
    resourceType: 'Chair',
    availabilityStatus: 'Available',
    occupancies: [{
      referenceId: 10,
      source: 'Reservation',
      startTime: '2026-12-08T14:00:00Z',
      endTime: '2026-12-08T15:00:00Z',
      isMine: true,
    }],
  },
  {
    resourceId: 2,
    resourceType: 'Bed',
    availabilityStatus: 'Available',
    occupancies: [{
      referenceId: 20,
      source: 'Reservation',
      startTime: '2026-12-08T16:00:00Z',
      endTime: '2026-12-08T17:00:00Z',
      isMine: false,
    }],
  },
];

describe('ResourceCalendar', () => {
  it('displays Chair and Bed reservations', () => {
    const { container } = render(
      <ResourceCalendar
        dates={['2026-12-08']}
        resources={resources}
        locale="en-CA"
        view="day"
      />,
    );

    expect(
      container.querySelectorAll('.resource-calendar-event'),
    ).toHaveLength(2);
  });

  it('highlights only my reservation', () => {
    const { container } = render(
      <ResourceCalendar
        dates={['2026-12-08']}
        resources={resources}
        locale="en-CA"
        view="day"
      />,
    );

    const owned = container.querySelectorAll(
      '.resource-calendar-event--mine',
    );

    expect(owned).toHaveLength(1);
    expect(owned[0]).toHaveTextContent('My reservation');

    expect(
      container.querySelectorAll(
        '.resource-calendar-event--bed.resource-calendar-event--mine',
      ),
    ).toHaveLength(0);
  });

  it('translates ownership labels to French', () => {
    render(
      <ResourceCalendar
        dates={['2026-12-08']}
        resources={resources}
        locale="fr-CA"
        view="day"
      />,
    );

    expect(screen.getByText('Ma réservation')).toBeInTheDocument();
  });

  it('shows unavailable resources without reservation events', () => {
    const unavailable: ResourceSchedule[] = [{
      resourceId: 3,
      resourceType: 'Bed',
      availabilityStatus: 'Unavailable',
      occupancies: [],
    }];

    const { container } = render(
      <ResourceCalendar
        dates={['2026-12-08']}
        resources={unavailable}
        locale="en-CA"
        view="day"
      />,
    );

    expect(container.querySelector('.resource-calendar-unavailable'))
      .toHaveTextContent('Unavailable');

    expect(container.querySelector('.resource-calendar-event'))
      .not.toBeInTheDocument();
  });

  it('shows a message when no resources exist', () => {
    render(
      <ResourceCalendar
        dates={['2026-12-08']}
        resources={[]}
        locale="en-CA"
        view="day"
      />,
    );

    expect(screen.getByRole('status'))
      .toHaveTextContent('No resources found.');
  });

  it('does not display reservations outside business hours', () => {
    const outside: ResourceSchedule[] = [{
      ...resources[0],
      occupancies: [{
        referenceId: 30,
        source: 'Reservation',
        startTime: '2026-12-08T02:00:00Z',
        endTime: '2026-12-08T03:00:00Z',
      }],
    }];

    const { container } = render(
      <ResourceCalendar
        dates={['2026-12-08']}
        resources={outside}
        locale="en-CA"
        view="day"
      />,
    );

    expect(container.querySelector('.resource-calendar-event'))
      .not.toBeInTheDocument();
  });

  it('supports a seven-day calendar', () => {
    const { container } = render(
      <ResourceCalendar
        dates={[
          '2026-12-07', '2026-12-08', '2026-12-09',
          '2026-12-10', '2026-12-11', '2026-12-12',
          '2026-12-13',
        ]}
        resources={resources}
        locale="en-CA"
        view="week"
      />,
    );

    expect(
      container.querySelectorAll('.resource-calendar-day'),
    ).toHaveLength(7);
  });


  it('opens only the signed-in artist reservation', () => {
    const onReservationClick = vi.fn();

    render(
      <ResourceCalendar
        dates={['2026-12-08']}
        resources={resources}
        locale="en-CA"
        view="day"
        onReservationClick={onReservationClick}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: /my reservation/i,
      }),
    );

    expect(onReservationClick).toHaveBeenCalledTimes(1);

    expect(onReservationClick).toHaveBeenCalledWith(
      resources[0].occupancies[0],
      resources[0],
    );
  });

  it('does not allow opening other reservations or appointments', () => {
    const onReservationClick = vi.fn();

    const testResources: ResourceSchedule[] = [
      ...resources,
      {
        resourceId: 3,
        resourceType: 'Chair',
        availabilityStatus: 'Available',
        occupancies: [{
          referenceId: 30,
          source: 'Appointment',
          startTime: '2026-12-08T17:00:00Z',
          endTime: '2026-12-08T18:00:00Z',
          isMine: false,
        }],
      },
    ];

    const { container } = render(
      <ResourceCalendar
        dates={['2026-12-08']}
        resources={testResources}
        locale="en-CA"
        view="day"
        onReservationClick={onReservationClick}
      />,
    );

    const nonClickableEvents = container.querySelectorAll(
      '.resource-calendar-event:not(.resource-calendar-event--mine)',
    );

    expect(nonClickableEvents).toHaveLength(2);

    nonClickableEvents.forEach(event => {
      expect(event.tagName).toBe('DIV');
      fireEvent.click(event);
    });

    expect(onReservationClick).not.toHaveBeenCalled();

    expect(screen.getAllByRole('button')).toHaveLength(1);
  });


  it('allows the owner to open all artist reservations', () => {
    const onReservationClick = vi.fn();

    render(
      <AuthContext.Provider
        value={{
          ...signedOut,
          isAuthenticated: true,
          role: ROLES.Owner,
        }}
      >
        <ResourceCalendar
          dates={['2026-12-08']}
          resources={resources}
          locale="en-CA"
          view="day"
          onReservationClick={onReservationClick}
        />
      </AuthContext.Provider>,
    );

    const reservations = screen.getAllByRole('button');

    expect(reservations).toHaveLength(2);

    fireEvent.click(reservations[0]);
    fireEvent.click(reservations[1]);

    expect(onReservationClick).toHaveBeenCalledTimes(2);

    expect(onReservationClick).toHaveBeenNthCalledWith(
      1,
      resources[0].occupancies[0],
      resources[0],
    );

    expect(onReservationClick).toHaveBeenNthCalledWith(
      2,
      resources[1].occupancies[0],
      resources[1],
    );
  });


  it('does not allow the owner to open client appointments', () => {
    const onReservationClick = vi.fn();

    const testResources: ResourceSchedule[] = [
      {
        resourceId: 3,
        resourceType: 'Chair',
        availabilityStatus: 'Available',
        occupancies: [{
          referenceId: 30,
          source: 'Appointment',
          startTime: '2026-12-08T15:00:00Z',
          endTime: '2026-12-08T16:00:00Z',
          isMine: false,
        }],
      },
    ];

    const { container } = render(
      <AuthContext.Provider
        value={{
          ...signedOut,
          isAuthenticated: true,
          role: ROLES.Owner,
        }}
      >
        <ResourceCalendar
          dates={['2026-12-08']}
          resources={testResources}
          locale="en-CA"
          view="day"
          onReservationClick={onReservationClick}
        />
      </AuthContext.Provider>,
    );

    const appointment = container.querySelector(
      '.resource-calendar-event',
    );

    expect(appointment).toBeInTheDocument();
    expect(appointment?.tagName).toBe('DIV');

    fireEvent.click(appointment!);

    expect(onReservationClick).not.toHaveBeenCalled();
    expect(screen.queryByRole('button'))
      .not.toBeInTheDocument();
  });


});
