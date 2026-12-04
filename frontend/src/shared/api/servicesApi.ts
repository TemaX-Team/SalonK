/**
 * A salon service as returned by ServiceController (Table 4-4, Figure 5-11).
 * Name and description come in French and English (approved bilingual change);
 * descriptions are optional.
 */
export interface SalonService {
  serviceId: number;
  nameFr: string;
  nameEn: string;
  descriptionFr: string | null;
  descriptionEn: string | null;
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

/**
 * Base URL of the versioned SalonK API (Routing/ApiRoutes.cs). Defaults to
 * /api/v1 on the same origin, which nginx forwards to the backend.
 */
function apiBaseUrl(): string {
  const configured: string | undefined = import.meta.env.VITE_API_BASE_URL;
  return (configured || '/api/v1').replace(/\/+$/, '');
}

function request(path: string): Promise<Response> {
  return fetch(`${apiBaseUrl()}${path}`, {
    headers: { Accept: 'application/json' },
  });
}

/** Get All Services: GET /api/v1/services. */
export async function getServices(): Promise<SalonService[]> {
  const response = await request('/services');

  if (!response.ok) {
    throw new Error(`Failed to load services (HTTP ${response.status}).`);
  }

  return (await response.json()) as SalonService[];
}

/** Get Service Details: GET /api/v1/services/{serviceId}. */
export async function getServiceDetails(
  serviceId: string
): Promise<SalonService> {
  const response = await request(
    `/services/${encodeURIComponent(serviceId)}`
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

function isFrench(language: string): boolean {
  return language.toLowerCase().startsWith('fr');
}

/** The service name in the current language (French first, US-12.5). */
export function serviceName(service: SalonService, language: string): string {
  return isFrench(language) ? service.nameFr : service.nameEn;
}

/** The service description in the current language, or null when it has none. */
export function serviceDescription(
  service: SalonService,
  language: string
): string | null {
  return isFrench(language) ? service.descriptionFr : service.descriptionEn;
}
