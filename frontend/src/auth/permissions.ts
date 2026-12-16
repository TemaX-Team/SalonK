import { ROLES, type Role } from './roles';

/**
 * Which roles may use each feature in the UI. This only decides what is shown;
 * the backend enforces the real rules. Add an entry for each restricted feature.
 */
export const PERMISSIONS = {
  viewOwnSchedule: [ROLES.Client],
  editOwnProfile: [ROLES.Client],
  viewSalonSchedule: [ROLES.Owner],
  viewResourceSchedule: [ROLES.Artist, ROLES.Owner],
  manageClientProfiles: [ROLES.Owner],
  manageArtistProfiles: [ROLES.Owner],
  viewOwnerDashboard: [ROLES.Owner],
  manageResourceAvailability: [ROLES.Owner],
  makeReservation: [ROLES.Artist, ROLES.Owner],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function hasPermission(
  role: Role | null | undefined,
  permission: Permission
): boolean {
  if (!role) {
    return false;
  }

  return (PERMISSIONS[permission] as readonly Role[]).includes(role);
}
