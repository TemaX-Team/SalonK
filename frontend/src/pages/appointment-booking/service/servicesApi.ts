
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
  /** The chairs/beds the service needs (OWN-SLK-75: the Owner edits them). */
  resourcesNeeded?: ResourceType[];
  /** False once the Owner deactivated it; clients only ever see active services. */
  active?: boolean;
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

/** A service's name in French and English. */
export interface ServiceName {
  serviceId: number;
  nameFr: string;
  nameEn: string;
}

/**
 * OWN-SLK-75: an active appointment (booked, not over yet) that uses a service,
 * shown to the Owner before deactivating it. Deactivating keeps it.
 */
export interface ServiceAppointment {
  appointmentId: number;
  startTime: string;
  endTime: string;
  clientName: string;
  services: ServiceName[];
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

/**
 * OWN-SLK-75: the Owner's list of services, deactivated ones included.
 */
export async function getOwnerServices(): Promise<SalonService[]> {
  try {
    return await apiClient.get<SalonService[]>('/api/v1/services/manage');
  } catch (error) {
    if (error instanceof ApiError) {
      throw new Error(`Failed to load services (HTTP ${error.status}).`);
    }

    throw error;
  }
}

/**
 * Runs an Owner action on one service: a 404 becomes ServiceNotFoundError, and
 * any other API error a generic one naming what failed.
 */
async function onService<T>(
  serviceId: number,
  failure: string,
  action: () => Promise<T>,
): Promise<T> {
  try {
    return await action();
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 404) {
        throw new ServiceNotFoundError(String(serviceId));
      }

      throw new Error(`Failed to ${failure} (HTTP ${error.status}).`);
    }

    throw error;
  }
}

/**
 * OWN-SLK-75 Edit service: replace a service's information (Owner only),
 * with the same rules as Add Service.
 */
export function updateService(
  serviceId: number,
  service: NewService,
): Promise<SalonService> {
  return onService(serviceId, `update service ${serviceId}`, () =>
    apiClient.put<SalonService>(`/api/v1/services/${serviceId}`, service),
  );
}

/**
 * OWN-SLK-75 Deactivate service: clients can no longer see or book it. It is
 * not deleted, and its appointments are kept.
 */
export function deactivateService(serviceId: number): Promise<void> {
  return onService(serviceId, `deactivate service ${serviceId}`, () =>
    apiClient.post<void>(`/api/v1/services/${serviceId}/deactivate`),
  );
}

/** OWN-SLK-75 Reactivate service: clients can see and book it again. */
export function reactivateService(serviceId: number): Promise<void> {
  return onService(serviceId, `reactivate service ${serviceId}`, () =>
    apiClient.post<void>(`/api/v1/services/${serviceId}/reactivate`),
  );
}

/** OWN-SLK-75: the active appointments that use a service, earliest first. */
export function getActiveAppointments(
  serviceId: number,
): Promise<ServiceAppointment[]> {
  return onService(serviceId, `load the appointments of service ${serviceId}`, () =>
    apiClient.get<ServiceAppointment[]>(
      `/api/v1/services/${serviceId}/active-appointments`,
    ),
  );
}

function isFrench(language: string): boolean {
  return language.toLowerCase().startsWith('fr');
}

export function serviceName(
  service: Pick<SalonService, 'nameFr' | 'nameEn'>,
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
