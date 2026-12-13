
import { apiClient } from '@/shared/api/apiClient';

import type {
  ResourceSchedule,
  ResourceType,
  ResourceAvailabilityStatus,
  ResourceOccupancy,
  ReservationDetails,
} from './resourceScheduleTypes';

interface ResourceScheduleResponse {
  resourceId: number;
  resourceType: number | string;
  availabilityStatus: number | string;
  occupancies: ResourceOccupancy[];
}

function parseResourceType(
  value: number | string,
): ResourceType {
  switch (value) {
    case 0:
    case 'Chair':
      return 'Chair';

    case 1:
    case 'Bed':
      return 'Bed';

    default:
      throw new Error(`Unknown resource type: ${value}`);
  }
}

function parseAvailabilityStatus(
  value: number | string,
): ResourceAvailabilityStatus {
  switch (value) {
    case 0:
    case 'Available':
      return 'Available';

    case 1:
    case 'Unavailable':
      return 'Unavailable';

    default:
      throw new Error(
        `Unknown availability status: ${value}`,
      );
  }
}

export function normalizeResourceSchedule(
  response: ResourceScheduleResponse[],
): ResourceSchedule[] {
  return response.map((resource) => ({
    resourceId: resource.resourceId,
    resourceType: parseResourceType(resource.resourceType),
    availabilityStatus: parseAvailabilityStatus(
      resource.availabilityStatus,
    ),
    occupancies: resource.occupancies,
  }));
}

export async function getResourceSchedule(
  start: string,
  end: string,
  signal?: AbortSignal,
  token?: string,
): Promise<ResourceSchedule[]> {
  const query = new URLSearchParams({
    start,
    end,
  });

  const response = await apiClient.get<
    ResourceScheduleResponse[]
  >(
    `/api/v1/reservation/schedule?${query.toString()}`,
    { signal, token },
  );

  return normalizeResourceSchedule(response);
}

export async function getReservationDetails(
  reservationId: number,
  signal?: AbortSignal,
): Promise<ReservationDetails> {
  return apiClient.get<ReservationDetails>(
    `/api/v1/reservation/${reservationId}`,
    { signal },
  );
}
