/**
 * Lets plain API modules (not React components) attach the signed-in user's
 * Auth0 token. Auth0AuthBridge registers the provider; until then, and when
 * signed out, there is no token.
 */
export type AccessTokenProvider = () => Promise<string | null>;

let provider: AccessTokenProvider = () => Promise.resolve(null);

export function setAccessTokenProvider(next: AccessTokenProvider): void {
  provider = next;
}

export function getApiAccessToken(): Promise<string | null> {
  return provider();
}
