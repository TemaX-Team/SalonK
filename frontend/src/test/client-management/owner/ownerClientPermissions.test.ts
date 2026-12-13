import { describe, it, expect } from 'vitest';
import { hasPermission } from '@/auth/permissions';
import { ROLES } from '@/auth/roles';

describe('SLK-45 client management permissions', () => {
  it('allows the owner to manage client profiles', () => {
    expect(hasPermission(ROLES.Owner, 'manageClientProfiles')).toBe(true);
  });

  it('denies artists access to client management', () => {
    expect(hasPermission(ROLES.Artist, 'manageClientProfiles')).toBe(false);
  });

  it('denies clients access to client management', () => {
    expect(hasPermission(ROLES.Client, 'manageClientProfiles')).toBe(false);
  });

  it('denies unauthenticated users', () => {
    expect(hasPermission(null, 'manageClientProfiles')).toBe(false);
  });

  it('denies users with an undefined role', () => {
    expect(hasPermission(undefined, 'manageClientProfiles')).toBe(false);
  });
});
