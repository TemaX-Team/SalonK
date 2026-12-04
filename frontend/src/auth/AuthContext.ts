import { createContext, useContext } from 'react';
import { ROLES, isRole, type Role } from './roles';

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
 * Team rule for now: anyone who is signed in is a Client unless their account
 * carries another role. Matches DefaultClientRoleTransformation on the backend.
 */
export function resolveRole(
  isAuthenticated: boolean,
  roleClaim: unknown
): Role | null {
  if (!isAuthenticated) {
    return null;
  }

  return isRole(roleClaim) ? roleClaim : ROLES.Client;
}
