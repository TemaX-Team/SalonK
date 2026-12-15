import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createService,
  deactivateService,
  getActiveAppointments,
  getOwnerServices,
  getServiceDetails,
  getServices,
  reactivateService,
  ServiceNotFoundError,
  updateService,
  RESOURCE_TYPES,
  type NewService,
  type SalonService,
} from '@/pages/appointment-booking/service/servicesApi';

// API Client (Figure 4-3) calling ServiceController (Table 4-4), under the team's
// versioned prefix /api/v1 (Routing/ApiRoutes.cs, approved departure).

const makeup: SalonService = {
  serviceId: 1,
  nameFr: 'Maquillage complet',
  nameEn: 'Full makeup',
  descriptionFr: 'Maquillage pour toute occasion',
  descriptionEn: 'Makeup for any occasion',
  duration: 60,
  price: 45,
};

function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('servicesApi', () => {
  it('A1: getServices requests GET /api/v1/services and returns the services', async () => {
    const fetchMock = mockFetch(200, [makeup]);

    await expect(getServices()).resolves.toEqual([makeup]);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/services');
  });

  it('A2: uses the configured API base URL, which includes the version', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.salonk.test/api/v1/');
    const fetchMock = mockFetch(200, []);

    await getServices();

    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://api.salonk.test/api/v1/services'
    );
  });

  it('A3: getServiceDetails requests GET /api/v1/services/{serviceId}', async () => {
    const fetchMock = mockFetch(200, makeup);

    await expect(getServiceDetails('1')).resolves.toEqual(makeup);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/services/1');
  });

  it('A4: getServiceDetails rejects with ServiceNotFoundError on 404', async () => {
    mockFetch(404, {});

    await expect(getServiceDetails('99')).rejects.toBeInstanceOf(
      ServiceNotFoundError
    );
  });

  it('A5: getServiceDetails rejects with a generic error on other failures', async () => {
    mockFetch(500, {});

    const failure = getServiceDetails('1');

    await expect(failure).rejects.toBeInstanceOf(Error);
    await expect(failure).rejects.not.toBeInstanceOf(ServiceNotFoundError);
  });

  it('A6: getServices rejects when the API fails', async () => {
    mockFetch(500, {});

    await expect(getServices()).rejects.toBeInstanceOf(Error);
  });

  it('A7: createService sends POST /api/v1/services with the new service and returns it', async () => {
    const request: NewService = {
      nameFr: 'Maquillage complet',
      nameEn: 'Full makeup',
      descriptionFr: null,
      descriptionEn: 'Makeup for any occasion',
      duration: 60,
      price: 45,
      resourcesNeeded: [RESOURCE_TYPES.Chair],
      waiverIds: [4, 7],
    };
    const fetchMock = mockFetch(201, makeup);

    await expect(createService(request)).resolves.toEqual(makeup);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/services');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual(request);
  });

  it('A8: createService rejects with a generic error when the API refuses it', async () => {
    mockFetch(400, { errors: { NameEn: ['Required'] } });

    await expect(
      createService({
        nameFr: 'X',
        nameEn: '',
        descriptionFr: null,
        descriptionEn: null,
        duration: 60,
        price: 45,
        resourcesNeeded: [],
        waiverIds: [],
      })
    ).rejects.toThrow('Failed to create service (HTTP 400).');
  });

  it('A9: createService passes on errors that are not API errors', async () => {
    const offline = new TypeError('Failed to fetch');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(offline));

    await expect(
      createService({
        nameFr: 'X',
        nameEn: 'X',
        descriptionFr: null,
        descriptionEn: null,
        duration: 60,
        price: 45,
        resourcesNeeded: [],
        waiverIds: [],
      })
    ).rejects.toBe(offline);
  });

  // OWN-SLK-75 Edit and deactivate a service (Owner only).
  const edit: NewService = {
    nameFr: 'Maquillage soirée',
    nameEn: 'Evening makeup',
    descriptionFr: null,
    descriptionEn: null,
    duration: 75,
    price: 60,
    resourcesNeeded: [RESOURCE_TYPES.Chair],
    waiverIds: [3],
  };

  it('A10: getOwnerServices requests GET /api/v1/services/manage, deactivated services included', async () => {
    const retired = { ...makeup, serviceId: 2, active: false };
    const fetchMock = mockFetch(200, [{ ...makeup, active: true }, retired]);

    await expect(getOwnerServices()).resolves.toEqual([{ ...makeup, active: true }, retired]);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/services/manage');
  });

  it('A11: getOwnerServices rejects with a generic error when the API refuses it', async () => {
    mockFetch(403, {});

    await expect(getOwnerServices()).rejects.toThrow('Failed to load services (HTTP 403).');
  });

  it('A12: updateService sends PUT /api/v1/services/{id} with the new information and returns it', async () => {
    const updated = { ...makeup, nameFr: 'Maquillage soirée' };
    const fetchMock = mockFetch(200, updated);

    await expect(updateService(1, edit)).resolves.toEqual(updated);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/services/1');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body)).toEqual(edit);
  });

  it('A13: updateService says when the service no longer exists, and refuses other errors', async () => {
    mockFetch(404, {});
    await expect(updateService(9, edit)).rejects.toBeInstanceOf(ServiceNotFoundError);

    mockFetch(400, { errors: { WaiverIds: ['Unknown or retired waiver.'] } });
    await expect(updateService(1, edit)).rejects.toThrow('Failed to update service 1 (HTTP 400).');
  });

  it('A14: deactivateService and reactivateService send POST to their action', async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(new Response(null, { status: 204 })));
    vi.stubGlobal('fetch', fetchMock);

    await expect(deactivateService(4)).resolves.toBeUndefined();
    await expect(reactivateService(4)).resolves.toBeUndefined();

    expect(fetchMock.mock.calls.map(([url, init]) => [url, init.method])).toEqual([
      ['/api/v1/services/4/deactivate', 'POST'],
      ['/api/v1/services/4/reactivate', 'POST'],
    ]);
  });

  it('A15: deactivateService and reactivateService say when the service no longer exists', async () => {
    mockFetch(404, {});
    await expect(deactivateService(9)).rejects.toBeInstanceOf(ServiceNotFoundError);

    mockFetch(404, {});
    await expect(reactivateService(9)).rejects.toBeInstanceOf(ServiceNotFoundError);

    mockFetch(500, {});
    await expect(deactivateService(9)).rejects.toThrow('Failed to deactivate service 9 (HTTP 500).');

    mockFetch(500, {});
    await expect(reactivateService(9)).rejects.toThrow('Failed to reactivate service 9 (HTTP 500).');
  });

  it('A16: getActiveAppointments requests GET /api/v1/services/{id}/active-appointments', async () => {
    const appointment = {
      appointmentId: 31,
      startTime: '2026-12-21T15:00:00+00:00',
      endTime: '2026-12-21T16:30:00+00:00',
      clientName: 'Maria Garcia',
      services: [{ serviceId: 1, nameFr: 'Maquillage complet', nameEn: 'Full makeup' }],
    };
    const fetchMock = mockFetch(200, [appointment]);

    await expect(getActiveAppointments(1)).resolves.toEqual([appointment]);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/services/1/active-appointments');
  });

  it('A17: getActiveAppointments says when the service no longer exists, and refuses other errors', async () => {
    mockFetch(404, {});
    await expect(getActiveAppointments(9)).rejects.toBeInstanceOf(ServiceNotFoundError);

    mockFetch(500, {});
    await expect(getActiveAppointments(9)).rejects.toThrow(
      'Failed to load the appointments of service 9 (HTTP 500).'
    );
  });

  it('A18: the Owner actions pass on errors that are not API errors', async () => {
    const offline = new TypeError('Failed to fetch');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(offline));

    await expect(getOwnerServices()).rejects.toBe(offline);
    await expect(updateService(1, edit)).rejects.toBe(offline);
    await expect(deactivateService(1)).rejects.toBe(offline);
    await expect(reactivateService(1)).rejects.toBe(offline);
    await expect(getActiveAppointments(1)).rejects.toBe(offline);
  });
});
