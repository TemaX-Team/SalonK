
import { useAuth0 } from '@auth0/auth0-react';

export type AccountRole = 'client' | 'artist' | 'owner';

const ACCOUNT_TYPE_CLAIM = 'https://salonk.app/account_type';

export function useAccountRole() {
  const { user, isAuthenticated, isLoading } = useAuth0();

  const accountType = user?.[ACCOUNT_TYPE_CLAIM];

  const role: AccountRole | null =
    isAuthenticated &&
    (accountType === 'client' ||
      accountType === 'artist' ||
      accountType === 'owner')
      ? accountType
      : null;

  return {
    role,
    isLoading,
    isAuthenticated,
    isClient: role === 'client',
    isArtist: role === 'artist',
    isOwner: role === 'owner',
  };
}
