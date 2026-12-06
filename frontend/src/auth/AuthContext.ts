import { createContext, useContext } from 'react';
import { ROLES, type Role } from './roles';

/**
 * What the rest of the app needs to know about the signed-in user.
 * The login provider (Auth0) fills this in; see docs/SLK-65-auth0-hookup.md.
 */
export interface AuthState {
  isLoading: boolean;
  isAuthenticated: boolean;
  role: Role | null;
  /** Access token for API calls, or null when signed out. */
  getAccessToken: () => Promise<string | null>;
}

export const signedOut: AuthState = {
  isLoading: false,
  isAuthenticated: false,
  role: null,
  getAccessToken: () => Promise.resolve(null),
};

export const AuthContext = createContext<AuthState>(signedOut);

/** Current user. Without a provider, everyone is treated as signed out. */
export function useAuth(): AuthState {
  return useContext(AuthContext);
}

/**
 * The signed-in user's role, from the account type chosen at registration
 * ("client" or "artist") or an explicit role name. Anyone signed in without
 * either is a Client. Matches AccountTypeRoleTransformation on the backend.
 */
export function resolveRole(
  isAuthenticated: boolean,
  accountType: unknown
): Role | null {
  if (!isAuthenticated) {
    return null;
  }

  if (typeof accountType === 'string') {
    const match = Object.values(ROLES).find(
      role => role.toLowerCase() === accountType.trim().toLowerCase()
    );
    if (match) {
      return match;
    }
  }

  return ROLES.Client;
}
