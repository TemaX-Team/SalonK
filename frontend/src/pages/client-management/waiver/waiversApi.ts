import { apiClient, ApiError } from '@/shared/api/apiClient';

/** A waiver with its current version (WaiverResponseDTO). Dates are ISO strings. */
export interface Waiver {
  waiverId: number;
  active: boolean;
  versionNumber: number;
  titleFr: string;
  titleEn: string;
  bodyFr: string;
  bodyEn: string;
  /** When the waiver was first added. */
  createdAt: string;
  /** When its current version was saved. */
  updatedAt: string;
}

/** One saved version of a waiver, as shown in its history (WaiverVersionResponseDTO). */
export interface WaiverVersion {
  waiverVersionId: number;
  waiverId: number;
  versionNumber: number;
  titleFr: string;
  titleEn: string;
  bodyFr: string;
  bodyEn: string;
  createdAt: string;
}

/** What the Owner sends to add a waiver or save its next version (CreateWaiverDTO). */
export interface NewWaiver {
  titleFr: string;
  titleEn: string;
  bodyFr: string;
  bodyEn: string;
}

/** The API refused an edit because the text is the same as the current version. */
export class WaiverUnchangedError extends Error {
  constructor() {
    super('The text is the same as the current version.');
    this.name = 'WaiverUnchangedError';
  }
}

const WAIVERS_PATH = '/api/v1/waivers';

async function readableErrors<T>(call: () => Promise<T>, message: string): Promise<T> {
  try {
    return await call();
  } catch (error) {
    if (error instanceof ApiError) {
      throw new Error(`${message} (HTTP ${error.status}).`);
    }

    throw error;
  }
}

/** Every waiver with its current version (Owner only). */
export function getWaivers(): Promise<Waiver[]> {
  return readableErrors(
    () => apiClient.get<Waiver[]>(WAIVERS_PATH),
    'Failed to load waivers',
  );
}

/** A waiver's history: every version, newest first (Owner only). */
export function getWaiverVersions(waiverId: number): Promise<WaiverVersion[]> {
  return readableErrors(
    () => apiClient.get<WaiverVersion[]>(`${WAIVERS_PATH}/${waiverId}/versions`),
    'Failed to load the waiver history',
  );
}

/** Adds a waiver; its text is saved as version 1 (Owner only). */
export function createWaiver(waiver: NewWaiver): Promise<Waiver> {
  return readableErrors(
    () => apiClient.post<Waiver>(WAIVERS_PATH, waiver),
    'Failed to create waiver',
  );
}

function isUnchangedError(error: ApiError): boolean {
  if (error.status !== 400) return false;

  try {
    const body = JSON.parse(error.responseBody) as { errors?: Record<string, unknown> };
    return Boolean(body.errors && 'waiver' in body.errors);
  } catch {
    return false;
  }
}

/**
 * Edits a waiver by saving its next version; earlier versions stay unchanged
 * (Owner only). Rejects with WaiverUnchangedError when nothing was changed.
 */
export async function createWaiverVersion(waiverId: number, waiver: NewWaiver): Promise<Waiver> {
  try {
    return await apiClient.post<Waiver>(`${WAIVERS_PATH}/${waiverId}/versions`, waiver);
  } catch (error) {
    if (error instanceof ApiError) {
      if (isUnchangedError(error)) throw new WaiverUnchangedError();
      throw new Error(`Failed to save the waiver version (HTTP ${error.status}).`);
    }

    throw error;
  }
}

function isFrench(language: string): boolean {
  return language.toLowerCase().startsWith('fr');
}

type WaiverText = Pick<Waiver, 'titleFr' | 'titleEn' | 'bodyFr' | 'bodyEn'>;

export function waiverTitle(waiver: Pick<WaiverText, 'titleFr' | 'titleEn'>, language: string): string {
  return isFrench(language) ? waiver.titleFr : waiver.titleEn;
}

export function waiverBody(waiver: Pick<WaiverText, 'bodyFr' | 'bodyEn'>, language: string): string {
  return isFrench(language) ? waiver.bodyFr : waiver.bodyEn;
}
