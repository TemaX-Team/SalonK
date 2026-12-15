
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  apiClient,
  ApiError,
} from '@/shared/api/apiClient';

import {
  makeReservation,
  addReservationNote,
  getCurrentArtist,
} from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleApi';

import type {
  CreateReservationRequest,
} from '@/pages/artist-resource-rental/reservation/helpers/resourceScheduleTypes';

vi.mock('@/shared/api/apiClient', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/shared/api/apiClient')>();

  return {
    ...actual,
    apiClient: {
      ...actual.apiClient,
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
    },
  };
});

const mockedGet = vi.mocked(apiClient.get);
const mockedPost = vi.mocked(apiClient.post);
const mockedPut = vi.mocked(apiClient.put);

const START_TIME = '2027-01-15T14:00:00.000Z';
const END_TIME = '2027-01-15T15:00:00.000Z';

const ARTIST_ID = 2;
const RESERVATION_ID = 10;

const request: CreateReservationRequest = {
  startTime: START_TIME,
  durationMinutes: 60,
  resourceType: 'Chair',
};

const response = {
  reservationId: RESERVATION_ID,
  resourceId: 1,
  resourceType: 0,
  startTime: START_TIME,
  endTime: END_TIME,
  status: 0,
  message: 'Reservation created',
};

describe('Make Reservation API', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe('getCurrentArtist', () => {
    it('retrieves the authenticated artist ID', async () => {
      mockedGet.mockResolvedValue({
        artistId: ARTIST_ID,
      });

      const result = await getCurrentArtist();

      expect(mockedGet).toHaveBeenCalledWith(
        '/api/v1/artists/me',
        { signal: undefined },
      );

      expect(result).toEqual({
        artistId: ARTIST_ID,
      });
    });

    it('forwards the abort signal', async () => {
      const controller = new AbortController();

      mockedGet.mockResolvedValue({
        artistId: ARTIST_ID,
      });

      await getCurrentArtist(controller.signal);

      expect(mockedGet).toHaveBeenCalledWith(
        '/api/v1/artists/me',
        { signal: controller.signal },
      );
    });

    it.each([
      [401, 'UNAUTHENTICATED'],
      [403, 'ARTIST_NOT_AUTHORIZED'],
      [404, 'ARTIST_NOT_FOUND'],
    ])(
      'propagates HTTP %i errors',
      async (status, code) => {
        const error = new ApiError(
          status,
          JSON.stringify({ code }),
        );

        mockedGet.mockRejectedValue(error);

        await expect(
          getCurrentArtist(),
        ).rejects.toBe(error);
      },
    );

    it('propagates unexpected network errors', async () => {
      const error = new Error('Network failed');

      mockedGet.mockRejectedValue(error);

      await expect(
        getCurrentArtist(),
      ).rejects.toBe(error);
    });
  });

  describe('makeReservation', () => {
    it('successfully creates a chair reservation', async () => {
      mockedPost.mockResolvedValue(response);

      const result = await makeReservation(
        ARTIST_ID,
        request,
      );

      expect(mockedPost).toHaveBeenCalledWith(
        `/api/v1/reservations/${ARTIST_ID}`,
        {
          startTime: START_TIME,
          durationMinutes: 60,
          resourceType: 0,
        },
        { signal: undefined },
      );

      expect(result).toEqual({
        ...response,
        resourceType: 'Chair',
        status: 'Active',
      });
    });

    it('successfully creates a bed reservation', async () => {
      mockedPost.mockResolvedValue({
        ...response,
        resourceId: 2,
        resourceType: 1,
      });

      const result = await makeReservation(
        ARTIST_ID,
        {
          ...request,
          resourceType: 'Bed',
        },
      );

      expect(mockedPost).toHaveBeenCalledWith(
        `/api/v1/reservations/${ARTIST_ID}`,
        {
          startTime: START_TIME,
          durationMinutes: 60,
          resourceType: 1,
        },
        { signal: undefined },
      );

      expect(result.resourceType).toBe('Bed');
      expect(result.resourceId).toBe(2);
    });

    it('preserves the selected UTC timestamp and duration', async () => {
      const startTime = '2027-07-15T13:15:00.000Z';

      mockedPost.mockResolvedValue({
        ...response,
        startTime,
        endTime: '2027-07-15T14:00:00.000Z',
      });

      await makeReservation(ARTIST_ID, {
        ...request,
        startTime,
        durationMinutes: 45,
      });

      expect(mockedPost).toHaveBeenCalledWith(
        `/api/v1/reservations/${ARTIST_ID}`,
        {
          startTime,
          durationMinutes: 45,
          resourceType: 0,
        },
        { signal: undefined },
      );
    });

    it('forwards the abort signal', async () => {
      const controller = new AbortController();

      mockedPost.mockResolvedValue(response);

      await makeReservation(
        ARTIST_ID,
        request,
        controller.signal,
      );

      expect(mockedPost).toHaveBeenCalledWith(
        `/api/v1/reservations/${ARTIST_ID}`,
        {
          startTime: START_TIME,
          durationMinutes: 60,
          resourceType: 0,
        },
        { signal: controller.signal },
      );
    });

    it.each([
      [0, 'Chair'],
      ['Chair', 'Chair'],
      [1, 'Bed'],
      ['Bed', 'Bed'],
    ])(
      'normalizes resource type %s to %s',
      async (value, expected) => {
        mockedPost.mockResolvedValue({
          ...response,
          resourceType: value,
        });

        const result = await makeReservation(
          ARTIST_ID,
          request,
        );

        expect(result.resourceType).toBe(expected);
      },
    );

    it.each([
      [0, 'Active'],
      ['Active', 'Active'],
      [1, 'CheckedOut'],
      ['CheckedOut', 'CheckedOut'],
      [2, 'Cancelled'],
      ['Cancelled', 'Cancelled'],
    ])(
      'normalizes reservation status %s to %s',
      async (value, expected) => {
        mockedPost.mockResolvedValue({
          ...response,
          status: value,
        });

        const result = await makeReservation(
          ARTIST_ID,
          request,
        );

        expect(result.status).toBe(expected);
      },
    );

    it.each([99, 'Unknown'])(
      'rejects unknown resource type %s',
      async (value) => {
        mockedPost.mockResolvedValue({
          ...response,
          resourceType: value,
        });

        await expect(
          makeReservation(ARTIST_ID, request),
        ).rejects.toThrow(
          `Unknown resource type: ${value}`,
        );
      },
    );

    it.each([99, 'Unknown'])(
      'rejects unknown reservation status %s',
      async (value) => {
        mockedPost.mockResolvedValue({
          ...response,
          status: value,
        });

        await expect(
          makeReservation(ARTIST_ID, request),
        ).rejects.toThrow(
          `Unknown reservation status: ${value}`,
        );
      },
    );

    it.each([
      [400, 'INVALID_START_TIME'],
      [400, 'INVALID_START_TIME_INCREMENT'],
      [400, 'INVALID_DURATION'],
      [400, 'RESERVATION_IN_PAST'],
      [400, 'INVALID_RESOURCE_TYPE'],
      [401, 'UNAUTHENTICATED'],
      [403, 'ARTIST_NOT_AUTHORIZED'],
      [403, 'ARTIST_ACCESS_DENIED'],
      [404, 'ARTIST_NOT_FOUND'],
      [409, 'NO_AVAILABLE_RESOURCES'],
      [409, 'RESERVATION_CONFLICT'],
    ])(
      'propagates HTTP %i with code %s',
      async (status, code) => {
        const error = new ApiError(
          status,
          JSON.stringify({ code }),
        );

        mockedPost.mockRejectedValue(error);

        await expect(
          makeReservation(ARTIST_ID, request),
        ).rejects.toBe(error);
      },
    );

    it('propagates unexpected network failures', async () => {
      const error = new Error('Network failed');

      mockedPost.mockRejectedValue(error);

      await expect(
        makeReservation(ARTIST_ID, request),
      ).rejects.toBe(error);
    });
  });

  describe('addReservationNote', () => {
    const noteRequest = {
      note: 'Please prepare the resource before arrival.',
    };

    it('successfully saves a reservation note', async () => {
      mockedPut.mockResolvedValue({
        ...response,
        message: 'Note saved',
      });

      const result = await addReservationNote(
        ARTIST_ID,
        RESERVATION_ID,
        noteRequest,
      );

      expect(mockedPut).toHaveBeenCalledWith(
        `/api/v1/reservations/${ARTIST_ID}/${RESERVATION_ID}/note`,
        noteRequest,
        { signal: undefined },
      );

      expect(result).toEqual({
        ...response,
        resourceType: 'Chair',
        status: 'Active',
        message: 'Note saved',
      });
    });

    it('normalizes the reservation response', async () => {
      mockedPut.mockResolvedValue({
        ...response,
        resourceType: 1,
        status: 'Active',
      });

      const result = await addReservationNote(
        ARTIST_ID,
        RESERVATION_ID,
        noteRequest,
      );

      expect(result.resourceType).toBe('Bed');
      expect(result.status).toBe('Active');
    });

    it('forwards the abort signal', async () => {
      const controller = new AbortController();

      mockedPut.mockResolvedValue(response);

      await addReservationNote(
        ARTIST_ID,
        RESERVATION_ID,
        noteRequest,
        controller.signal,
      );

      expect(mockedPut).toHaveBeenCalledWith(
        `/api/v1/reservations/${ARTIST_ID}/${RESERVATION_ID}/note`,
        noteRequest,
        { signal: controller.signal },
      );
    });

    it('preserves a note containing 300 characters', async () => {
      const maximumNote = {
        note: 'a'.repeat(300),
      };

      mockedPut.mockResolvedValue(response);

      await addReservationNote(
        ARTIST_ID,
        RESERVATION_ID,
        maximumNote,
      );

      expect(mockedPut).toHaveBeenCalledWith(
        `/api/v1/reservations/${ARTIST_ID}/${RESERVATION_ID}/note`,
        maximumNote,
        { signal: undefined },
      );
    });

    it('rejects an invalid reservation response', async () => {
      mockedPut.mockResolvedValue({
        ...response,
        status: 99,
      });

      await expect(
        addReservationNote(
          ARTIST_ID,
          RESERVATION_ID,
          noteRequest,
        ),
      ).rejects.toThrow(
        'Unknown reservation status: 99',
      );
    });

    it.each([
      [400, 'INVALID_NOTE'],
      [400, 'NOTE_TOO_LONG'],
      [401, 'UNAUTHENTICATED'],
      [403, 'ARTIST_NOT_AUTHORIZED'],
      [403, 'RESERVATION_ACCESS_DENIED'],
      [404, 'ARTIST_NOT_FOUND'],
      [404, 'RESERVATION_NOT_FOUND'],
      [404, 'RESOURCE_NOT_FOUND'],
    ])(
      'propagates HTTP %i with code %s',
      async (status, code) => {
        const error = new ApiError(
          status,
          JSON.stringify({ code }),
        );

        mockedPut.mockRejectedValue(error);

        await expect(
          addReservationNote(
            ARTIST_ID,
            RESERVATION_ID,
            noteRequest,
          ),
        ).rejects.toBe(error);
      },
    );

    it('propagates unexpected network failures', async () => {
      const error = new Error('Network failed');

      mockedPut.mockRejectedValue(error);

      await expect(
        addReservationNote(
          ARTIST_ID,
          RESERVATION_ID,
          noteRequest,
        ),
      ).rejects.toBe(error);
    });
  });
});
