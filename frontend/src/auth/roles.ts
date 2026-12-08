export const ROLES = {
  Owner: 'Owner',
  Artist: 'Artist',
  Client: 'Client',
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export function isRole(value: unknown): value is Role {
  return (
    typeof value === 'string' &&
    (Object.values(ROLES) as string[]).includes(value)
  );
}
