import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getServiceDetails,
  getServices,
  ServiceNotFoundError,
  type SalonService,
} from '@/shared/api/servicesApi';

// API Client (Figure 4-3) calling ServiceController (Table 4-4).

const makeup: SalonService = {
  serviceId: 1,
  name: 'Maquillage complet',
  description: 'Maquillage pour toute occasion',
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
  it('A1: getServices requests GET /api/services and returns the services', async () => {
    const fetchMock = mockFetch(200, [makeup]);

    await expect(getServices()).resolves.toEqual([makeup]);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/services');
  });

  it('A2: prefixes requests with the configured API base URL', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.salonk.test/');
    const fetchMock = mockFetch(200, []);

    await getServices();

    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://api.salonk.test/api/services'
    );
  });

  it('A3: getServiceDetails requests GET /api/services/{serviceId}', async () => {
    const fetchMock = mockFetch(200, makeup);

    await expect(getServiceDetails('1')).resolves.toEqual(makeup);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/services/1');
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
});
