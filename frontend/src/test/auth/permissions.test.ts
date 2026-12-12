import { describe, it, expect } from 'vitest';
import { hasPermission } from '@/auth/permissions';
import { resolveRole } from '@/auth/AuthContext';
import { ROLES, isRole } from '@/auth/roles';

describe('hasPermission', () => {
  it('lets a client view their own schedule', () => {
    expect(hasPermission(ROLES.Client, 'viewOwnSchedule')).toBe(true);
  });

  it('denies a client Owner-only features', () => {
    expect(hasPermission(ROLES.Client, 'viewSalonSchedule')).toBe(false);
  });

  it('denies the client schedule to Owner and Artist', () => {
    expect(hasPermission(ROLES.Owner, 'viewOwnSchedule')).toBe(false);
    expect(hasPermission(ROLES.Artist, 'viewOwnSchedule')).toBe(false);
  });

  it('denies everything when signed out', () => {
    expect(hasPermission(null, 'viewOwnSchedule')).toBe(false);
  });

    it('lets only the Owner view the owner dashboard', () => {
    expect(hasPermission(ROLES.Owner, 'viewOwnerDashboard')).toBe(true);
    expect(hasPermission(ROLES.Artist, 'viewOwnerDashboard')).toBe(false);
    expect(hasPermission(ROLES.Client, 'viewOwnerDashboard')).toBe(false);
    expect(hasPermission(null, 'viewOwnerDashboard')).toBe(false);
  });
});

describe('resolveRole', () => {
  it('treats a signed-in user without a role as a Client', () => {
    expect(resolveRole(true, undefined)).toBe(ROLES.Client);
  });

  it('uses the account type chosen at registration', () => {
    expect(resolveRole(true, 'artist')).toBe(ROLES.Artist);
    expect(resolveRole(true, 'client')).toBe(ROLES.Client);
  });

  it('accepts role names in any case', () => {
    expect(resolveRole(true, 'Owner')).toBe(ROLES.Owner);
    expect(resolveRole(true, ' ARTIST ')).toBe(ROLES.Artist);
  });

  it('ignores unknown values', () => {
    expect(resolveRole(true, 'Admin')).toBe(ROLES.Client);
    expect(resolveRole(true, 42)).toBe(ROLES.Client);
  });

  it('returns no role when signed out', () => {
    expect(resolveRole(false, 'Owner')).toBeNull();
  });
});

describe('isRole', () => {
  it('accepts only the three SalonK roles', () => {
    expect(isRole('Client')).toBe(true);
    expect(isRole('Admin')).toBe(false);
    expect(isRole(1)).toBe(false);
  });
});
