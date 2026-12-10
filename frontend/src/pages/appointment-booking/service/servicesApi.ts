
import { apiClient, ApiError } from '@/shared/api/apiClient';

export interface SalonService {
  serviceId: number;
  nameFr: string;
  nameEn: string;
  descriptionFr: string | null;
  descriptionEn: string | null;
  duration: number;
  price: number;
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
