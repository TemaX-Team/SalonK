import { useCallback, useMemo, type ReactNode } from 'react';
import { useAuth0 } from '@auth0/auth0-react';
import { AuthContext, resolveRole, type AuthState } from './AuthContext';
import { setAccessTokenProvider } from './accessToken';

/**
 * Account type chosen at registration ("client" or "artist"), added to the
 * user by Auth0 (STM-SLK-12). Missing means Client.
 */
export const ACCOUNT_TYPE_CLAIM = 'https://salonk.app/account_type';

/** Feeds the Auth0 login into AuthContext, so RequireRole and Can know the user's role. */
export function Auth0AuthBridge({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated, user, getAccessTokenSilently } =
    useAuth0();

  const getAccessToken = useCallback(async (): Promise<string | null> => {
    if (!isAuthenticated) {
      return null;
    }
    try {
      return (await getAccessTokenSilently()) ?? null;
    } catch {
      return null;
    }
  }, [isAuthenticated, getAccessTokenSilently]);

  // Set during render (not in an effect) so pages rendered below already
  // get the token on their first request. Setting it again is harmless.
  setAccessTokenProvider(getAccessToken);

  const value = useMemo<AuthState>(() => {
    const claim: unknown = user?.[ACCOUNT_TYPE_CLAIM];
    const accountType: unknown = Array.isArray(claim) ? claim[0] : claim;

    return {
      isLoading,
      isAuthenticated,
      role: resolveRole(isAuthenticated, accountType),
      getAccessToken,
    };
  }, [isLoading, isAuthenticated, user, getAccessToken]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
