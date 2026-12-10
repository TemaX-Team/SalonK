import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { render, screen, cleanup } from '@testing-library/react';

import { MemoryRouter, Routes, Route } from 'react-router-dom';

import { useTranslation } from 'react-i18next';

import AppointmentDetails from '@/pages/appointment-booking/appointment/owner/AppointmentDetails';

import { getAppointmentDetails } from '@/pages/appointment-booking/appointment/owner/scheduleApi';

import type { AppointmentDetails as AppointmentDetailsData } from '@/pages/appointment-booking/appointment/owner/scheduleTypes';

vi.mock('react-i18next', () => ({
  useTranslation: vi.fn(),
}));

vi.mock('@/pages/appointment-booking/appointment/owner/scheduleApi', () => ({
  getAppointmentDetails: vi.fn(),
}));

const appointment: AppointmentDetailsData = {
  appointmentId: 'appointment-1',
  clientName: 'Sophie Tremblay',
  clientEmail: 'sophie@example.com',
  clientPhoneNumber: '514-555-0100',

  serviceNamesFr: ['Maquillage'],
  serviceNamesEn: ['Makeup'],

  startTime: '2026-12-01T09:00:00-05:00',
  endTime: '2026-12-01T10:00:00-05:00',

  status: 'Paid',
  durationMinutes: 60,
  totalPrice: 85,
  notes: 'Development appointment note',
};

function mockLanguage(language: string) {
  vi.mocked(useTranslation).mockReturnValue({
    t: (key: string) => key,
    i18n: {
      language,
    },
    ready: true,
  } as unknown as ReturnType<typeof useTranslation>);
}

function renderDetails() {
  return render(
    <MemoryRouter
      initialEntries={[
        '/owner/schedule/appointments/appointment-1?date=2026-12-01&view=week',
      ]}
    >
      <Routes>
        <Route
          path="/owner/schedule/appointments/:appointmentId"
          element={<AppointmentDetails />}
        />
      </Routes>
    </MemoryRouter>
  );
}

describe('AppointmentDetails', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mockLanguage('fr');

    vi.mocked(getAppointmentDetails).mockResolvedValue(appointment);
  });

  afterEach(() => {
    cleanup();
  });

  it('loads the correct saved appointment', async () => {
    renderDetails();

    expect(await screen.findByText('Sophie Tremblay')).toBeInTheDocument();

    expect(getAppointmentDetails).toHaveBeenCalledWith(
      'appointment-1',
      expect.any(AbortSignal)
    );
  });

  it('displays client contact information', async () => {
    renderDetails();

    expect(await screen.findByText('sophie@example.com')).toBeInTheDocument();

    expect(screen.getByText('514-555-0100')).toBeInTheDocument();
  });

  it('displays appointment duration and status', async () => {
    renderDetails();

    await screen.findByText('Sophie Tremblay');

    expect(screen.getByText('60 minutes')).toBeInTheDocument();

    expect(screen.getByText('statuses.Paid')).toBeInTheDocument();
  });

  it('displays the saved appointment price', async () => {
    renderDetails();

    await screen.findByText('Sophie Tremblay');

    expect(screen.getByText(/85,00/)).toBeInTheDocument();
  });

  it('displays the appointment notes', async () => {
    renderDetails();

    expect(
      await screen.findByText('Development appointment note')
    ).toBeInTheDocument();
  });

  it('displays a message when notes are missing', async () => {
    vi.mocked(getAppointmentDetails).mockResolvedValue({
      ...appointment,
      notes: null,
    });

    renderDetails();

    expect(await screen.findByText('noNotes')).toBeInTheDocument();
  });

  it('displays English service names', async () => {
    mockLanguage('en');

    renderDetails();

    expect(await screen.findByText('Makeup')).toBeInTheDocument();
  });

  it('preserves the schedule date and view when returning', async () => {
    renderDetails();

    const link = await screen.findByRole('link', {
      name: /backToSchedule/,
    });

    expect(link).toHaveAttribute(
      'href',
      '/owner/schedule?date=2026-12-01&view=week'
    );
  });

  it('displays a not found message', async () => {
    vi.mocked(getAppointmentDetails).mockRejectedValue(new Error('HTTP_404'));

    renderDetails();

    expect(await screen.findByRole('alert')).toHaveTextContent('notFound');
  });

  it('displays an unauthorized message', async () => {
    vi.mocked(getAppointmentDetails).mockRejectedValue(new Error('HTTP_403'));

    renderDetails();

    expect(await screen.findByRole('alert')).toHaveTextContent('unauthorized');
  });

  it('displays a general error when the API fails', async () => {
    vi.mocked(getAppointmentDetails).mockRejectedValue(new Error('HTTP_500'));

    renderDetails();

    expect(await screen.findByRole('alert')).toHaveTextContent('error');
  });
});
