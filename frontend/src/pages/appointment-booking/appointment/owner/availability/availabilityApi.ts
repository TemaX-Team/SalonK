import { apiClient, ApiError } from '@/shared/api/apiClient';

/** SLK-34: a blocked date or date range (dates are YYYY-MM-DD, salon time). */
export interface BlockedPeriod {
  blockedPeriodId: number;
  startDate: string;
  endDate: string;
  reason: string | null;
}

/** An appointment that falls in a period the owner wants to block. */
export interface OverlappingAppointment {
  appointmentId: string;
  clientName: string;
  serviceNamesFr: string[];
  serviceNamesEn: string[];
  startTime: string;
  endTime: string;
  status: string;
}

/** What the owner sends (CreateBlockedPeriodDTO). No end date blocks one day. */
export interface NewBlockedPeriod {
  startDate: string;
  endDate: string | null;
  reason: string | null;
  confirmOverlap: boolean;
}

export interface CreatedBlockedPeriod extends BlockedPeriod {
  overlappingAppointments: OverlappingAppointment[];
}

/** Error codes from BlockedPeriodErrorCodes, plus 'invalid' (400) and 'failed' (anything else). */
export type BlockPeriodError =
  | 'BLOCKED_PERIOD_IN_PAST'
  | 'BLOCKED_PERIOD_ALREADY_BLOCKED'
  | 'invalid'
  | 'failed';

export type BlockPeriodResult =
  | { kind: 'created'; period: CreatedBlockedPeriod }
  | { kind: 'overlap'; appointments: OverlappingAppointment[] }
  | { kind: 'error'; code: BlockPeriodError };

const BLOCKED_PERIODS_PATH = '/api/v1/blocked-periods';

function parseBody(error: ApiError): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(error.responseBody);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** The blocked periods that have not ended yet, earliest first (Owner only). */
export async function getBlockedPeriods(): Promise<BlockedPeriod[]> {
  try {
    return await apiClient.get<BlockedPeriod[]>(BLOCKED_PERIODS_PATH);
  } catch (error) {
    if (error instanceof ApiError) {
      throw new Error(`Failed to load blocked periods (HTTP ${error.status}).`);
    }
    throw error;
  }
}

/**
 * Blocks a period. Appointments in the period come back as 'overlap' and nothing
 * is stored until the owner sends the same period with confirmOverlap: true.
 */
export async function blockPeriod(period: NewBlockedPeriod): Promise<BlockPeriodResult> {
  try {
    const created = await apiClient.post<CreatedBlockedPeriod>(BLOCKED_PERIODS_PATH, period);
    return { kind: 'created', period: created };
  } catch (error) {
    if (!(error instanceof ApiError)) {
      throw error;
    }

    const body = parseBody(error);
    const code = body.code;

    if (error.status === 409 && code === 'APPOINTMENTS_OVERLAP') {
      const appointments = Array.isArray(body.overlappingAppointments)
        ? (body.overlappingAppointments as OverlappingAppointment[])
        : [];
      return { kind: 'overlap', appointments };
    }

    if (code === 'BLOCKED_PERIOD_IN_PAST' || code === 'BLOCKED_PERIOD_ALREADY_BLOCKED') {
      return { kind: 'error', code };
    }

    return { kind: 'error', code: error.status === 400 ? 'invalid' : 'failed' };
  }
}

/** Removes a blocked period. A period that is already gone counts as removed. */
export async function removeBlockedPeriod(blockedPeriodId: number): Promise<void> {
  try {
    await apiClient.delete<void>(`${BLOCKED_PERIODS_PATH}/${blockedPeriodId}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return;
    }
    if (error instanceof ApiError) {
      throw new Error(`Failed to remove blocked period (HTTP ${error.status}).`);
    }
    throw error;
  }
}
