import { useEffect, useRef } from 'react';
import { useAuth0 } from '@auth0/auth0-react';

const ACCOUNT_TYPE_CLAIM =
    'https://salonk.app/account_type';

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

                const response = await fetch('/api/registration', {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                });

                if (response.status === 201) {
                    console.info('SalonK account created.');
                } else if (response.status === 409) {
                    console.warn('SalonK registration conflict.');
                } else {
                    throw new Error(
                        `Registration failed: HTTP ${response.status}`
                    );
                }
            } catch (error) {
                processedUser.current = null;

                console.error(
                    'SalonK registration failed:',
                    error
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