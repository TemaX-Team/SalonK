
import type { Page } from '@playwright/test';

export const scheduleUrl =
    '/owner/schedule?date=2026-12-01&view=day';

export const appointments = [
    {
        appointmentId: 'appointment-1',
        clientName: 'Sophie Tremblay',
        clientEmail: 'sophie@example.com',
        serviceNames: ['Maquillage'],
        serviceNamesFr: ['Maquillage'],
        serviceNamesEn: ['Makeup'],
        startTime: '2026-12-01T09:00:00-05:00',
        endTime: '2026-12-01T10:00:00-05:00',
        status: 'Confirmed',
    },
    {
        appointmentId: 'appointment-2',
        clientName: 'Emma Gagnon',
        clientEmail: 'emma@example.com',
        serviceNames: ['Manucure'],
        serviceNamesFr: ['Manucure'],
        serviceNamesEn: ['Manicure'],
        startTime: '2026-12-01T10:30:00-05:00',
        endTime: '2026-12-01T11:15:00-05:00',
        status: 'Pending',
    },
    {
        appointmentId: 'appointment-3',
        clientName: 'Olivia Roy',
        clientEmail: 'olivia@example.com',
        serviceNames: ['Coiffure'],
        serviceNamesFr: ['Coiffure'],
        serviceNamesEn: ['Hairstyling'],
        startTime: '2026-12-01T13:00:00-05:00',
        endTime: '2026-12-01T13:45:00-05:00',
        status: 'Cancelled',
    },
];

export const appointmentDetails = {
    ...appointments[0],
    clientPhoneNumber: '514-555-0100',
    assignedArtistName: null,
    durationMinutes: 60,
    totalPrice: 85,
    notes: 'Integration test appointment',
};

export const timeSlots = [
    {
        startTime: '2026-12-01T09:00:00-05:00',
        endTime: '2026-12-01T09:15:00-05:00',
        isAvailable: false,
        unavailabilityReason: 'BOOKED',
    },
    {
        startTime: '2026-12-01T12:00:00-05:00',
        endTime: '2026-12-01T12:15:00-05:00',
        isAvailable: true,
        unavailabilityReason: null,
    },
    {
        startTime: '2026-12-01T17:00:00-05:00',
        endTime: '2026-12-01T17:15:00-05:00',
        isAvailable: false,
        unavailabilityReason: 'BLOCKED',
    },
];

export async function mockScheduleApi(page: Page) {
    let currentAppointments = appointments.map(
        appointment => ({ ...appointment }),
    );

    await page.route(
        /\/api\/v[12]\/schedule(?:\?.*)?$/,
        async route => {
            const url = new URL(route.request().url());

            const date =
                url.searchParams.get('date') ?? '2026-12-01';

            const view = url.searchParams.get('view');

            const isWeek = view === 'week';

            const selectedDate = new Date(
                `${date}T12:00:00Z`,
            );

            const monday = new Date(selectedDate);

            monday.setUTCDate(
                monday.getUTCDate() -
                ((monday.getUTCDay() + 6) % 7),
            );

            const sunday = new Date(monday);

            sunday.setUTCDate(sunday.getUTCDate() + 6);

            const startDate = isWeek
                ? monday.toISOString().slice(0, 10)
                : date;

            const endDate = isWeek
                ? sunday.toISOString().slice(0, 10)
                : date;

            const filteredAppointments =
                currentAppointments.filter(appointment => {
                    const appointmentDate =
                        appointment.startTime.slice(0, 10);

                    return (
                        appointmentDate >= startDate &&
                        appointmentDate <= endDate
                    );
                });

            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                json: {
                    startDate,
                    endDate,
                    timeZone: 'America/Toronto',
                    appointments: filteredAppointments,
                    timeSlots: timeSlots.filter(slot => {
                        const slotDate =
                            slot.startTime.slice(0, 10);

                        return (
                            slotDate >= startDate &&
                            slotDate <= endDate
                        );
                    }),
                },
            });
        },
    );

    await page.route(
        /\/api\/v[12]\/schedule\/appointments\/[^/?]+(?:\?.*)?$/,
        async route => {
            const url = new URL(route.request().url());

            const id = url.pathname.split('/').pop();

            if (id !== appointmentDetails.appointmentId) {
                await route.fulfill({
                    status: 404,
                    json: {
                        code: 'APPOINTMENT_NOT_FOUND',
                    },
                });

                return;
            }

            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                json: appointmentDetails,
            });
        },
    );

    return {
        setAppointments(
            updatedAppointments: typeof appointments,
        ) {
            currentAppointments = updatedAppointments;
        },
    };
}
