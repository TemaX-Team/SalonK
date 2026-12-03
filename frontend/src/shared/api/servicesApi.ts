/** A salon service as returned by ServiceController (Table 4-4, Figure 5-11). */
export interface SalonService {
  serviceId: number;
  name: string;
  description: string;
  /** Duration in minutes. */
  duration: number;
  price: number;
}

/** The service does not exist or is not available (decision D5: HTTP 404). */
export class ServiceNotFoundError extends Error {
  constructor(serviceId: string) {
    super(`Service ${serviceId} is not available.`);
    this.name = 'ServiceNotFoundError';
  }
}

/** Base URL of the SalonK API; empty when served from the same origin. */
function apiBaseUrl(): string {
  const configured: string | undefined = import.meta.env.VITE_API_BASE_URL;
  return (configured ?? '').replace(/\/+$/, '');
}

function request(path: string): Promise<Response> {
  return fetch(`${apiBaseUrl()}${path}`, {
    headers: { Accept: 'application/json' },
  });
}

/** Get All Services: GET /api/services. */
export async function getServices(): Promise<SalonService[]> {
  const response = await request('/api/services');

  if (!response.ok) {
    throw new Error(`Failed to load services (HTTP ${response.status}).`);
  }

  return (await response.json()) as SalonService[];
}

/** Get Service Details: GET /api/services/{serviceId}. */
export async function getServiceDetails(
  serviceId: string
): Promise<SalonService> {
  const response = await request(
    `/api/services/${encodeURIComponent(serviceId)}`
  );

  if (response.status === 404) {
    throw new ServiceNotFoundError(serviceId);
  }

  if (!response.ok) {
    throw new Error(
      `Failed to load service ${serviceId} (HTTP ${response.status}).`
    );
  }

  return (await response.json()) as SalonService;
}
