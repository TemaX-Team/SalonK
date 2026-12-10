
import { useEffect, useRef } from 'react';
import { useAuth0 } from '@auth0/auth0-react';

import {
  apiClient,
  ApiError,
} from '@/shared/api/apiClient';

const ACCOUNT_TYPE_CLAIM =
  'https://salonk.app/account_type';

interface RegistrationResponse {
  message: string;
  accountType: string;
}

export default function RegistrationHandler() {
  const {
    isAuthenticated,
    isLoading,
    user,
    getAccessTokenSilently,
  } = useAuth0();

  const processedUser = useRef<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      processedUser.current = null;
      return;
    }

    const accountType = user?.[ACCOUNT_TYPE_CLAIM];
    const userId = user?.sub;

    if (
      isLoading ||
      !userId ||
      processedUser.current === userId ||
      (accountType !== 'client' &&
        accountType !== 'artist')
    ) {
      return;
    }

    processedUser.current = userId;

    async function registerAccount() {
      try {
        const token = await getAccessTokenSilently();

        await apiClient.post<RegistrationResponse>(
          '/api/registration',
          undefined,
          { token },
        );

        console.info('SalonK account created.');
      } catch (error) {
        if (error instanceof ApiError) {
          if (error.status === 409) {
            console.warn('SalonK registration conflict.');
            return;
          }

          error = new Error(
            `Registration failed: HTTP ${error.status}`,
          );
        }

        processedUser.current = null;

        console.error(
          'SalonK registration failed:',
          error,
        );
      }
    }

    void registerAccount();
  }, [
    isAuthenticated,
    isLoading,
    user,
    getAccessTokenSilently,
  ]);

  return null;
}
