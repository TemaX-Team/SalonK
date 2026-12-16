import { describe, it, expect } from 'vitest';

import { hasPermission } from '@/auth/permissions';
import { ROLES } from '@/auth/roles';

describe('Client profile permissions', () => {
    it('allows clients to edit their own profile', () => {
        expect(
            hasPermission(ROLES.Client, 'editOwnProfile')
        ).toBe(true);
    });

    it('does not grant the client profile permission to owners', () => {
        expect(
            hasPermission(ROLES.Owner, 'editOwnProfile')
        ).toBe(false);
    });

    it('does not grant the client profile permission to artists', () => {
        expect(
            hasPermission(ROLES.Artist, 'editOwnProfile')
        ).toBe(false);
    });

    it('does not grant the permission to anonymous users', () => {
        expect(
            hasPermission(null, 'editOwnProfile')
        ).toBe(false);
    });

    it('does not grant the permission to undefined roles', () => {
        expect(
            hasPermission(undefined, 'editOwnProfile')
        ).toBe(false);
    });
});