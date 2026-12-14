import { describe, expect, it } from 'vitest';
import { OWNER_ACTIONS } from '@/pages/owner/ownerActions';

describe('Owner dashboard management navigation', () => {
  it('includes Client Management in the sidebar', () => {
    expect(OWNER_ACTIONS).toContainEqual(
      expect.objectContaining({
        to: '/owner/clients',
        key: 'ClientManagement',
      })
    );
  });

  it('includes Artist Management in the sidebar', () => {
    expect(OWNER_ACTIONS).toContainEqual(
      expect.objectContaining({
        to: '/owner/artists',
        key: 'ArtistManagement',
      })
    );
  });
});
