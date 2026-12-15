import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createService,
  getServiceDetails,
  getServices,
  RESOURCE_TYPES,
  ServiceNotFoundError,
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
});
