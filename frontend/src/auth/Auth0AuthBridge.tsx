import { useCallback, useMemo, type ReactNode } from 'react';
import { useAuth0 } from '@auth0/auth0-react';
import { AuthContext, resolveRole, type AuthState } from './AuthContext';

/**
 * Custom Auth0 claim that will hold the role once Owner/Artist accounts exist.
 * Until then it is missing, and resolveRole() makes every signed-in user a Client.
 */
export const ROLE_CLAIM = 'https://salonk/roles';

/** Feeds the Auth0 login into AuthContext, so RequireRole and Can know the user's role. */
export function Auth0AuthBridge({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated, user, getAccessTokenSilently } =
    useAuth0();

  const getAccessToken = useCallback(async (): Promise<string | null> => {
    if (!isAuthenticated) {
      return null;
    }
    try {
      return await getAccessTokenSilently();
    } catch {
      return null;
    }
  }, [isAuthenticated, getAccessTokenSilently]);

  const value = useMemo<AuthState>(() => {
    const claim: unknown = user?.[ROLE_CLAIM];
    const roleClaim: unknown = Array.isArray(claim) ? claim[0] : claim;

    return {
      isLoading,
      isAuthenticated,
      role: resolveRole(isAuthenticated, roleClaim),
      getAccessToken,
    };
  }, [isLoading, isAuthenticated, user, getAccessToken]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
