import { describe, expect, it } from 'vitest';
import { hasPermission } from '@/auth/permissions';
import { ROLES } from '@/auth/roles';

describe('Artist Management permissions', () => {
  it('allows the owner to manage artist profiles', () => {
    expect(hasPermission(ROLES.Owner, 'manageArtistProfiles')).toBe(true);
  });

  it('prevents artists from managing artist profiles', () => {
    expect(hasPermission(ROLES.Artist, 'manageArtistProfiles')).toBe(false);
  });

  it('prevents clients from managing artist profiles', () => {
    expect(hasPermission(ROLES.Client, 'manageArtistProfiles')).toBe(false);
  });
});
