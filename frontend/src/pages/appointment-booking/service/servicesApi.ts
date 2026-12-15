
import { apiClient, ApiError } from '@/shared/api/apiClient';

export interface SalonService {
  serviceId: number;
  nameFr: string;
  nameEn: string;
  descriptionFr: string | null;
  descriptionEn: string | null;
  duration: number;
  price: number;
  /** The waivers a client must sign for this service, named by their current version. */
  waivers?: ServiceWaiver[];
}

export interface ServiceWaiver {
  waiverId: number;
  titleFr: string;
  titleEn: string;
}

/** Resource types a service can need, as the API numbers them (ResourceType). */
export const RESOURCE_TYPES = {
  Chair: 0,
  Bed: 1,
} as const;

export type ResourceType = (typeof RESOURCE_TYPES)[keyof typeof RESOURCE_TYPES];

/** Add Service: what the Owner sends to create a service (CreateServiceDTO). */
export interface NewService {
  nameFr: string;
  nameEn: string;
  descriptionFr: string | null;
  descriptionEn: string | null;
  duration: number;
  price: number;
  resourcesNeeded: ResourceType[];
  /** Assign waiver to service: the waivers a client must sign. */
  waiverIds: number[];
}

export class ServiceNotFoundError extends Error {
  constructor(serviceId: string) {
    super(`Service ${serviceId} is not available.`);
    this.name = 'ServiceNotFoundError';
  }
}

/**
 * Retrieve all available salon services.
 */
export async function getServices(): Promise<SalonService[]> {
  try {
    return await apiClient.get<SalonService[]>(
      '/api/v1/services',
    );
  } catch (error) {
    if (error instanceof ApiError) {
      throw new Error(
        `Failed to load services (HTTP ${error.status}).`,
      );
    }

    throw error;
  }
}

/**
 * Retrieve details for one available service.
 */
export async function getServiceDetails(
  serviceId: string,
): Promise<SalonService> {
  try {
    return await apiClient.get<SalonService>(
      `/api/v1/services/${encodeURIComponent(serviceId)}`,
    );
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 404) {
        throw new ServiceNotFoundError(serviceId);
      }

      throw new Error(
        `Failed to load service ${serviceId} (HTTP ${error.status}).`,
      );
    }

    throw error;
  }
}

/**
 * Add Service: create a new service (Owner only). The new service is active.
 */
export async function createService(
  service: NewService,
): Promise<SalonService> {
  try {
    return await apiClient.post<SalonService>(
      '/api/v1/services',
      service,
    );
  } catch (error) {
    if (error instanceof ApiError) {
      throw new Error(
        `Failed to create service (HTTP ${error.status}).`,
      );
    }

    throw error;
  }
}

function isFrench(language: string): boolean {
  return language.toLowerCase().startsWith('fr');
}

export function serviceName(
  service: SalonService,
  language: string,
): string {
  return isFrench(language)
    ? service.nameFr
    : service.nameEn;
}

export function serviceDescription(
  service: SalonService,
  language: string,
): string | null {
  return isFrench(language)
    ? service.descriptionFr
    : service.descriptionEn;
}
