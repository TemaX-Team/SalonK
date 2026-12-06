import { render, waitFor, cleanup } from '@testing-library/react';
import { useAuth0 } from '@auth0/auth0-react';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import RegistrationHandler from '@/shared/components/Auth/RegistrationHandler';

vi.mock('@auth0/auth0-react', () => ({
    useAuth0: vi.fn(),
}));

const ACCOUNT_TYPE_CLAIM =
    'https://salonk.app/account_type';

const mockGetAccessTokenSilently = vi.fn();
const mockFetch = vi.fn();

function mockUser(
    accountType = 'client',
    options: {
        isAuthenticated?: boolean;
        isLoading?: boolean;
        userId?: string | null;
    } = {}
) {
    const {
        isAuthenticated = true,
        isLoading = false,
        userId = 'auth0|test-user',
    } = options;

    vi.mocked(useAuth0).mockReturnValue({
        isAuthenticated,
        isLoading,
        user: {
            sub: userId ?? undefined,
            [ACCOUNT_TYPE_CLAIM]: accountType,
        },
        getAccessTokenSilently: mockGetAccessTokenSilently,
    } as ReturnType<typeof useAuth0>);
}

describe('RegistrationHandler', () => {
    beforeEach(() => {
        vi.resetAllMocks();

        vi.stubGlobal('fetch', mockFetch);

        mockGetAccessTokenSilently.mockResolvedValue(
            'test-access-token'
        );

        mockFetch.mockResolvedValue({
            status: 201,
            ok: true,
        });

        vi.spyOn(console, 'info').mockImplementation(() => { });
        vi.spyOn(console, 'warn').mockImplementation(() => { });
        vi.spyOn(console, 'error').mockImplementation(() => { });
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('does not register an unauthenticated user', () => {
        mockUser('client', {
            isAuthenticated: false,
        });

        render(<RegistrationHandler />);

        expect(mockGetAccessTokenSilently).not.toHaveBeenCalled();
        expect(mockFetch).not.toHaveBeenCalled();
    });

    it('does not register while authentication is loading', () => {
        mockUser('client', {
            isLoading: true,
        });

        render(<RegistrationHandler />);

        expect(mockGetAccessTokenSilently).not.toHaveBeenCalled();
        expect(mockFetch).not.toHaveBeenCalled();
    });

    it('registers an authenticated client', async () => {
        mockUser('client');

        render(<RegistrationHandler />);

        await waitFor(() => {
            expect(mockFetch).toHaveBeenCalledTimes(1);
        });

        expect(mockFetch).toHaveBeenCalledWith(
            '/api/registration',
            {
                method: 'POST',
                headers: {
                    Authorization: 'Bearer test-access-token',
                },
            }
        );
    });

    it('registers an authenticated artist', async () => {
        mockUser('artist');

        render(<RegistrationHandler />);

        await waitFor(() => {
            expect(mockFetch).toHaveBeenCalledTimes(1);
        });

        expect(mockFetch).toHaveBeenCalledWith(
            '/api/registration',
            {
                method: 'POST',
                headers: {
                    Authorization: 'Bearer test-access-token',
                },
            }
        );
    });

    it.each(['owner', 'admin', 'unknown', ''])(
        'does not register an unsupported account type: %s',
        (accountType) => {
            mockUser(accountType);

            render(<RegistrationHandler />);

            expect(mockGetAccessTokenSilently)
                .not.toHaveBeenCalled();

            expect(mockFetch).not.toHaveBeenCalled();
        }
    );

    it('does not register a user without a subject claim', () => {
        mockUser('client', {
            userId: null,
        });

        render(<RegistrationHandler />);

        expect(mockFetch).not.toHaveBeenCalled();
    });

    it('includes the Auth0 access token in the request', async () => {
        mockUser('client');

        mockGetAccessTokenSilently.mockResolvedValue(
            'custom-access-token'
        );

        render(<RegistrationHandler />);

        await waitFor(() => {
            expect(mockFetch).toHaveBeenCalledWith(
                '/api/registration',
                {
                    method: 'POST',
                    headers: {
                        Authorization:
                            'Bearer custom-access-token',
                    },
                }
            );
        });
    });

    it('does not send duplicate requests when re-rendered', async () => {
        mockUser('client');

        const { rerender } = render(
            <RegistrationHandler />
        );

        await waitFor(() => {
            expect(console.info).toHaveBeenCalledWith(
                'SalonK account created.'
            );
        });

        mockUser('client');

        rerender(<RegistrationHandler />);

        expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('handles successful account creation', async () => {
        mockUser('client');

        render(<RegistrationHandler />);

        await waitFor(() => {
            expect(console.info).toHaveBeenCalledWith(
                'SalonK account created.'
            );
        });

        expect(console.error).not.toHaveBeenCalled();
    });

    it('handles registration conflicts', async () => {
        mockUser('client');

        mockFetch.mockResolvedValue({
            status: 409,
            ok: false,
        });

        render(<RegistrationHandler />);

        await waitFor(() => {
            expect(console.warn).toHaveBeenCalledWith(
                'SalonK registration conflict.'
            );
        });

        expect(console.error).not.toHaveBeenCalled();
    });

    it('handles a failed API request', async () => {
        mockUser('client');

        mockFetch.mockRejectedValue(
            new Error('Network error')
        );

        render(<RegistrationHandler />);

        await waitFor(() => {
            expect(console.error).toHaveBeenCalledWith(
                'SalonK registration failed:',
                expect.any(Error)
            );
        });
    });

    it('handles an access token retrieval failure', async () => {
        mockUser('client');

        mockGetAccessTokenSilently.mockRejectedValue(
            new Error('Token retrieval failed')
        );

        render(<RegistrationHandler />);

        await waitFor(() => {
            expect(console.error).toHaveBeenCalledWith(
                'SalonK registration failed:',
                expect.any(Error)
            );
        });

        expect(mockFetch).not.toHaveBeenCalled();
    });

    it.each([400, 401, 403, 404, 500])(
        'handles HTTP %s errors',
        async (status) => {
            mockUser('client');

            mockFetch.mockResolvedValue({
                status,
                ok: false,
            });

            render(<RegistrationHandler />);

            await waitFor(() => {
                expect(console.error).toHaveBeenCalledWith(
                    'SalonK registration failed:',
                    expect.objectContaining({
                        message:
                            `Registration failed: HTTP ${status}`,
                    })
                );
            });
        }
    );

    it('allows registration for a different user after logout', async () => {
        mockUser('client');

        const { rerender } = render(
            <RegistrationHandler />
        );

        await waitFor(() => {
            expect(console.info).toHaveBeenCalledTimes(1);
        });

        mockUser('client', {
            isAuthenticated: false,
        });

        rerender(<RegistrationHandler />);

        mockUser('artist', {
            userId: 'auth0|different-user',
        });

        rerender(<RegistrationHandler />);

        await waitFor(() => {
            expect(mockFetch).toHaveBeenCalledTimes(2);
        });
    });
});