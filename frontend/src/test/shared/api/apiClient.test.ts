
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { apiClient } from '@/shared/api/apiClient';
import { getApiAccessToken } from '@/auth/accessToken';

vi.mock('@/auth/accessToken', () => ({
  getApiAccessToken: vi.fn(),
}));

const mockedGetToken = vi.mocked(getApiAccessToken);

function mockFetch(
  body: unknown = { success: true },
  status = 200,
) {
  const response = new Response(
    status === 204 ? null : JSON.stringify(body),
    {
      status,
      headers: {
        'Content-Type': 'application/json',
      },
    },
  );

  const fetchMock = vi.fn().mockResolvedValue(response);

  vi.stubGlobal('fetch', fetchMock);

  return fetchMock;
}

function requestOptions(fetchMock: ReturnType<typeof mockFetch>) {
  return fetchMock.mock.calls[0][1] as RequestInit;
}

describe('apiClient', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockedGetToken.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('HTTP methods', () => {
    it('sends GET requests', async () => {
      const fetchMock = mockFetch({ id: 1 });

      const result = await apiClient.get<{ id: number }>(
        '/api/v1/services',
      );

      expect(result).toEqual({ id: 1 });
      expect(fetchMock).toHaveBeenCalledOnce();

      expect(fetchMock.mock.calls[0][0])
        .toBe('/api/v1/services');

      expect(requestOptions(fetchMock).method).toBe('GET');
      expect(requestOptions(fetchMock).body).toBeUndefined();
    });

    it('sends POST requests with JSON bodies', async () => {
      const fetchMock = mockFetch({ id: 2 });
      const body = { name: 'New reservation' };

      const result = await apiClient.post(
        '/api/v1/reservations',
        body,
      );

      expect(result).toEqual({ id: 2 });
      expect(requestOptions(fetchMock).method).toBe('POST');
      expect(requestOptions(fetchMock).body)
        .toBe(JSON.stringify(body));
    });

    it('sends PUT requests', async () => {
      const fetchMock = mockFetch();
      const body = { name: 'Updated reservation' };

      await apiClient.put('/api/v1/reservations/1', body);

      expect(requestOptions(fetchMock).method).toBe('PUT');
      expect(requestOptions(fetchMock).body)
        .toBe(JSON.stringify(body));
    });

    it('sends PATCH requests', async () => {
      const fetchMock = mockFetch();
      const body = { status: 'Cancelled' };

      await apiClient.patch('/api/v1/reservations/1', body);

      expect(requestOptions(fetchMock).method).toBe('PATCH');
      expect(requestOptions(fetchMock).body)
        .toBe(JSON.stringify(body));
    });

    it('sends DELETE requests without a body', async () => {
      const fetchMock = mockFetch(null, 204);

      const result = await apiClient.delete(
        '/api/v1/reservations/1',
      );

      expect(requestOptions(fetchMock).method).toBe('DELETE');
      expect(requestOptions(fetchMock).body).toBeUndefined();
      expect(result).toBeUndefined();
    });

    it('allows POST without a body', async () => {
      const fetchMock = mockFetch();

      await apiClient.post('/api/v1/action');

      expect(requestOptions(fetchMock).body).toBeUndefined();
    });
  });

  describe('Authentication', () => {
    it('automatically attaches the Auth0 token', async () => {
      mockedGetToken.mockResolvedValue('auth0-test-token');

      const fetchMock = mockFetch();

      await apiClient.get('/api/v1/private');

      const headers = requestOptions(fetchMock).headers as Headers;

      expect(headers.get('Authorization'))
        .toBe('Bearer auth0-test-token');

      expect(mockedGetToken).toHaveBeenCalledOnce();
    });

    it('uses an explicitly supplied token', async () => {
      mockedGetToken.mockResolvedValue('automatic-token');

      const fetchMock = mockFetch();

      await apiClient.get('/api/v1/private', {
        token: 'explicit-token',
      });

      const headers = requestOptions(fetchMock).headers as Headers;

      expect(headers.get('Authorization'))
        .toBe('Bearer explicit-token');

      expect(mockedGetToken).not.toHaveBeenCalled();
    });

    it('does not attach Authorization when signed out', async () => {
      mockedGetToken.mockResolvedValue(null);

      const fetchMock = mockFetch();

      await apiClient.get('/api/v1/public');

      const headers = requestOptions(fetchMock).headers as Headers;

      expect(headers.has('Authorization')).toBe(false);
    });

    it('does not attach Authorization for an empty token', async () => {
      const fetchMock = mockFetch();

      await apiClient.get('/api/v1/public', {
        token: '',
      });

      const headers = requestOptions(fetchMock).headers as Headers;

      expect(headers.has('Authorization')).toBe(false);
      expect(mockedGetToken).not.toHaveBeenCalled();
    });
  });

  describe('Headers and request options', () => {
    it('always requests JSON responses', async () => {
      const fetchMock = mockFetch();

      await apiClient.get('/api/v1/services');

      const headers = requestOptions(fetchMock).headers as Headers;

      expect(headers.get('Accept'))
        .toBe('application/json');
    });

    it('sets Content-Type for JSON request bodies', async () => {
      const fetchMock = mockFetch();

      await apiClient.post('/api/v1/services', {
        name: 'Makeup',
      });

      const headers = requestOptions(fetchMock).headers as Headers;

      expect(headers.get('Content-Type'))
        .toBe('application/json');
    });

    it('does not add Content-Type without a body', async () => {
      const fetchMock = mockFetch();

      await apiClient.get('/api/v1/services');

      const headers = requestOptions(fetchMock).headers as Headers;

      expect(headers.has('Content-Type')).toBe(false);
    });

    it('preserves custom headers', async () => {
      const fetchMock = mockFetch();

      await apiClient.get('/api/v1/services', {
        headers: {
          'X-Test-Header': 'salonk',
        },
      });

      const headers = requestOptions(fetchMock).headers as Headers;

      expect(headers.get('X-Test-Header')).toBe('salonk');
      expect(headers.get('Accept')).toBe('application/json');
    });

    it('passes AbortSignal to fetch', async () => {
      const controller = new AbortController();
      const fetchMock = mockFetch();

      await apiClient.get('/api/v1/schedule', {
        signal: controller.signal,
      });

      expect(requestOptions(fetchMock).signal)
        .toBe(controller.signal);
    });

    it('disables HTTP caching', async () => {
      const fetchMock = mockFetch();

      await apiClient.get('/api/v1/schedule');

      expect(requestOptions(fetchMock).cache)
        .toBe('no-store');
    });
  });

  describe('Responses and errors', () => {
    it('returns parsed JSON', async () => {
      mockFetch({
        resources: [
          { resourceId: 1, resourceType: 'Chair' },
          { resourceId: 2, resourceType: 'Bed' },
        ],
      });

      const result = await apiClient.get<{
        resources: { resourceId: number; resourceType: string }[];
      }>('/api/v1/schedule');

      expect(result.resources).toHaveLength(2);
      expect(result.resources[0].resourceType).toBe('Chair');
    });

    it('handles HTTP 204 without parsing JSON', async () => {
      mockFetch(null, 204);

      await expect(
        apiClient.delete('/api/v1/reservations/1'),
      ).resolves.toBeUndefined();
    });

    it.each([400, 401, 403, 404, 500])(
    'throws ApiError for HTTP %i',
    async (status) => {
        mockFetch({ message: 'Request failed' }, status);

        await expect(
        apiClient.get('/api/v1/private'),
        ).rejects.toMatchObject({
        name: 'ApiError',
        status,
        message: `HTTP_${status}`,
        responseBody: expect.stringContaining('Request failed'),
        });
    },
    );

    it('propagates network failures', async () => {
      const fetchMock = vi.fn().mockRejectedValue(
        new TypeError('Failed to fetch'),
      );

      vi.stubGlobal('fetch', fetchMock);

      await expect(
        apiClient.get('/api/v1/services'),
      ).rejects.toThrow('Failed to fetch');
    });

    it.each([
      'api/v1/services',
      '//example.com/api/v1/services',
      '',
    ])('rejects invalid endpoint "%s"', async (endpoint) => {
      const fetchMock = mockFetch();

      await expect(
        apiClient.get(endpoint),
      ).rejects.toThrow(
        'API endpoint must start with a single /',
      );

      expect(fetchMock).not.toHaveBeenCalled();
    });
  });
});
