import { apiClient } from '@/shared/api/apiClient';

import type {
    ResourceSchedule,
    ResourceType,
    ResourceAvailabilityStatus,
    ResourceOccupancy,
    ReservationDetails,
    ReservationStatus,
    CreateReservationRequest,
    AddReservationNoteRequest,
    ReservationResponse,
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
        `/api/v1/reservations/schedule?${query.toString()}`,
        { signal, token },
    );

    return normalizeResourceSchedule(response);
}

export async function getReservationDetails(
    reservationId: number,
    signal?: AbortSignal,
): Promise<ReservationDetails> {
    return apiClient.get<ReservationDetails>(
        `/api/v1/reservations/${reservationId}`,
        { signal },
    );
}

interface ReservationApiResponse {
    reservationId: number;
    resourceId: number;
    resourceType: number | string;
    startTime: string;
    endTime: string;
    status: number | string;
    message: string;
}

function parseReservationStatus(
    value: number | string,
): ReservationStatus {
    switch (value) {
        case 0:
        case 'Active':
            return 'Active';

        case 1:
        case 'CheckedOut':
            return 'CheckedOut';

        case 2:
        case 'Cancelled':
            return 'Cancelled';

        default:
            throw new Error(`Unknown reservation status: ${value}`);
    }
}

function normalizeReservationResponse(
    response: ReservationApiResponse,
): ReservationResponse {
    return {
        ...response,
        resourceType: parseResourceType(response.resourceType),
        status: parseReservationStatus(response.status),
    };
}

export async function makeReservation(
    artistId: number,
    request: CreateReservationRequest,
    signal?: AbortSignal,
): Promise<ReservationResponse> {
    const response = await apiClient.post<ReservationApiResponse>(
        `/api/v1/reservations/${artistId}`,
        {
            startTime: request.startTime,
            durationMinutes: request.durationMinutes,
            resourceType: request.resourceType === 'Chair' ? 0 : 1,
        },
        { signal },
    );

    return normalizeReservationResponse(response);
}

export async function addReservationNote(
    artistId: number,
    reservationId: number,
    request: AddReservationNoteRequest,
    signal?: AbortSignal,
): Promise<ReservationResponse> {
    const response = await apiClient.put<ReservationApiResponse>(
        `/api/v1/reservations/${artistId}/${reservationId}/note`,
        request,
        { signal },
    );

    return normalizeReservationResponse(response);
}

interface CurrentArtistResponse {
    artistId: number;
}

export async function getCurrentArtist(
    signal?: AbortSignal,
): Promise<CurrentArtistResponse> {
    return apiClient.get<CurrentArtistResponse>(
        '/api/v1/artists/me',
        { signal },
    );
}

export interface ArtistSelection {
    artistId: number;
    name: string;
}

export async function getArtists(
    signal?: AbortSignal,
): Promise<ArtistSelection[]> {
    return apiClient.get<ArtistSelection[]>(
        '/api/v1/artists/authorized',
        { signal },
    );
}

export async function updateResourceAvailability(
    resourceId: number,
    availabilityStatus: ResourceAvailabilityStatus,
): Promise<void> {
    await apiClient.patch<void>(
        `/api/v1/resource/${resourceId}/availability`,
        {
            availabilityStatus:
                availabilityStatus === 'Available' ? 0 : 1,
        },
    );
}
export async function createResource(
    resourceType: ResourceType,
): Promise<void> {
    await apiClient.post<void>(
        '/api/v1/resource',
        {
            resourceType:
                resourceType === 'Chair' ? 0 : 1,
        },
    );
}